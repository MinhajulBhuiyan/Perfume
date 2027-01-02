-- Payment by card (Stripe) and invoices. Only adds columns, tables and functions, and replaces functions of 0010 and 0012 to 0014.
-- Money is only ever counted from what Stripe says: the functions of part 5 are for the secret key, and the secret key is only in the operator panel.

-- 1. Settings -------------------------------------------------------------------------------------------
-- The trading name, address, email and phone stay in Website settings (table site).
alter table public.shop_settings
  add column legal_name text not null default '' check (length(legal_name) <= 150),
  add column company_number text not null default '' check (length(company_number) <= 30),
  add column vat_on boolean not null default false,
  add column vat_number text not null default '' check (length(vat_number) <= 30),
  add column max_ml integer not null default 150 check (max_ml between 1 and 1000), -- the largest bottle that can be sent
  add column max_bottles integer not null default 8 check (max_bottles between 1 and 500), -- in one order: quantity x bottles in the pack
  add column next_invoice integer not null default 1 check (next_invoice > 0),
  -- A draft. Everything that only the owner knows is a [blank], and checkout stays closed until no blank is left.
  add column invoice_terms text not null check (length(invoice_terms) <= 2000) default
'Your right to cancel: you can cancel your order up to 14 days after you receive it. [Your rule for perfumes that were opened: ask a legal adviser]
How to return: write to us first, then send the items to [return address]. [Who pays for sending them back]
Refunds: [When and how you pay the money back]
Questions: use the email address or phone number above.',
  add constraint vat_complete check (not vat_on or (vat_rate is not null and vat_number <> '')),
  -- Stripe keeps its payment page open for at least 30 minutes and at most a day. It closes 10 minutes before the bottles are given back.
  add constraint hold_for_payment check (hold_minutes between 45 and 1440);

-- 2. What an order keeps about its payment --------------------------------------------------------------
alter table public.orders
  add column billing jsonb, -- { name, address1, address2, town, county, postcode }. Empty: the same as the delivery address
  add column terms_accepted_at timestamptz,
  add column paid_at timestamptz,
  add column payment_method text not null default '', -- such as "Visa ending 4242"
  add column payment_page text not null default '' check (length(payment_page) <= 200), -- Stripe's number of the page where it is paid
  add column payment_id text unique, -- Stripe's number of the payment
  add column refunded numeric(10, 2) not null default 0 check (refunded >= 0 and refunded <= total),
  add column refunded_at timestamptz,
  add column attention text not null default ''; -- something about the payment that the owner must look at

-- Each message of Stripe counts once.
create table public.payment_events (
  id text primary key, -- Stripe's number of the message
  order_id bigint references public.orders (id),
  what text not null,
  at timestamptz not null default now()
);

create table public.invoices (
  id bigint generated always as identity primary key,
  number text not null unique,
  order_id bigint not null unique references public.orders (id),
  issued_at timestamptz not null,
  data jsonb not null, -- everything on it, as it was when the payment arrived
  email_state text not null default 'waiting' check (email_state in ('waiting', 'sending', 'sent', 'failed')),
  email_error text not null default '',
  email_at timestamptz -- the last try
);
/* An invoice never changes and is never deleted. Only what happened to its email is written down. */
create function public.keep_invoice() returns trigger language plpgsql set search_path = '' as $$
begin
  if tg_op = 'UPDATE' and (new.id, new.number, new.order_id, new.issued_at, new.data) is not distinct from (old.id, old.number, old.order_id, old.issued_at, old.data) then
    return new;
  end if;
  raise exception 'An invoice cannot be changed or deleted.';
end $$;
create trigger keep_invoice before update or delete on public.invoices for each row execute function public.keep_invoice();

alter table public.payment_events enable row level security; -- and no rule at all: nobody but the panel
alter table public.invoices enable row level security;
revoke all on public.payment_events, public.invoices from public, anon, authenticated, service_role;
grant select on public.payment_events, public.invoices to service_role;
grant update (email_state, email_error, email_at) on public.invoices to service_role;

-- 3. When checkout may be open ----------------------------------------------------------------------------
/* What is still missing, in words for the owner. */
create function public.checkout_missing(s public.shop_settings) returns text[] language sql stable set search_path = '' as $$
  select array_remove(array[
    case when btrim(s.legal_name) = '' then 'the legal name of the business' end,
    case when coalesce(btrim(b.content ->> 'address'), '') = '' then 'the address of the business' end,
    case when coalesce(btrim(b.content ->> 'email'), '') = '' then 'the contact email' end,
    case when btrim(s.invoice_terms) = '' then 'the terms on the invoice' when s.invoice_terms ~ '\[[^\]]*\]' then 'the blanks between [ ] in the terms on the invoice' end,
    case when not exists (select 1 from public.pages p where p.slug = 'terms' and p.published) then 'the Terms page, published' end,
    case when not exists (select 1 from public.pages p where p.slug = 'returns' and p.published) then 'the Returns page, published' end], null)
  from (select 1) one left join public.site b on b.part = 'business'
$$;

create or replace function public.check_checkout() returns trigger language plpgsql security definer set search_path = '' as $$
declare missing text[];
begin
  if not old.checkout_open then
    if not exists (select 1 from public.delivery_methods d where d.active) then
      raise exception 'Add a delivery method with a price, and make it active, before you open checkout.';
    end if;
    if new.last_cancel_run is null or new.last_cancel_run < now() - interval '15 minutes' then
      raise exception 'The automatic cancellation of unpaid orders is not running, so checkout cannot be opened. Wait five minutes and try again.';
    end if;
  elsif (new.legal_name, new.invoice_terms) is not distinct from (old.legal_name, old.invoice_terms) then
    return new; -- such as the timer, which must never be stopped
  end if;
  missing := public.checkout_missing(new);
  if missing <> '{}' then
    raise exception '%', case when old.checkout_open then 'Not saved: checkout is on and needs ' else 'Checkout cannot be opened yet. Still missing: ' end || array_to_string(missing, ', ') || '.';
  end if;
  return new;
end $$;
drop trigger check_checkout on public.shop_settings;
create trigger check_checkout before update on public.shop_settings for each row when (new.checkout_open) execute function public.check_checkout();

/* While checkout is on, what it needs cannot be emptied or unpublished. */
create function public.keep_checkout_needs() returns trigger language plpgsql security definer set search_path = '' as $$
declare missing text[];
begin
  select public.checkout_missing(s) into missing from public.shop_settings s where s.checkout_open;
  if missing <> '{}' then
    raise exception 'Not saved: checkout is on and needs %. Turn checkout off first.', array_to_string(missing, ', ');
  end if;
  return null;
end $$;
create trigger keep_checkout_needs after insert or update or delete on public.site for each row execute function public.keep_checkout_needs();
create trigger keep_checkout_needs after update or delete on public.pages for each row execute function public.keep_checkout_needs();

create or replace function public.checkout_state() returns jsonb language sql stable security invoker set search_path = '' as $$
  select to_jsonb(s) || jsonb_build_object(
      'running', coalesce(s.last_cancel_run > now() - interval '15 minutes', false),
      'for_sale', c.for_sale, 'uncounted', c.uncounted, 'too_large', c.too_large, 'missing', to_jsonb(public.checkout_missing(s)),
      'methods', coalesce((select jsonb_agg(to_jsonb(d) order by d.position, d.id) from public.delivery_methods d), '[]'))
  from public.shop_settings s cross join lateral (
    select count(*) as for_sale, count(*) filter (where z.stock is null) as uncounted, count(*) filter (where z.ml > s.max_ml or z.units > s.max_bottles) as too_large
    from public.sizes z join public.products p on p.id = z.product_id left join public.brands b on b.id = p.brand_id
    where z.active and not z.discontinued and p.visible and b.active is not false) c
$$;

/* Saves the page "Business and invoices": all of it or nothing. site: the details that the website shows too. */
create function public.save_business(site jsonb, settings jsonb) returns void language plpgsql security invoker set search_path = '' as $$
begin
  insert into public.site as s (part, content) values ('business', save_business.site)
  on conflict (part) do update set content = (s.content - array['name', 'address', 'email', 'phone']) || excluded.content;
  update public.shop_settings s set
    legal_name = settings ->> 'legal_name', company_number = settings ->> 'company_number',
    vat_on = (settings ->> 'vat_on')::boolean, vat_number = settings ->> 'vat_number', vat_rate = (settings ->> 'vat_rate')::numeric,
    invoice_terms = settings ->> 'invoice_terms', max_ml = (settings ->> 'max_ml')::integer, max_bottles = (settings ->> 'max_bottles')::integer
  where s.only_row;
end $$;

-- 4. What the shop may do -----------------------------------------------------------------------------------
/* As before, and also how much can be sent in one parcel. The VAT only when it is on. */
create or replace function public.shop_checkout() returns jsonb language sql stable security definer set search_path = '' as $$
  select case when s.checkout_open and m.methods is not null
    then jsonb_build_object('open', true, 'methods', m.methods, 'hold_minutes', s.hold_minutes, 'vat_rate', case when s.vat_on then s.vat_rate end,
      'max_ml', s.max_ml, 'max_bottles', s.max_bottles)
    else '{"open": false}' end || jsonb_build_object('accounts', s.accounts_open, 'google', s.google_open)
  from public.shop_settings s, (
    select jsonb_agg(jsonb_build_object('id', d.id, 'name', d.name, 'note', d.note, 'price', d.price, 'free_over', d.free_over) order by d.position, d.id) as methods
    from public.delivery_methods d where d.active) m
$$;

/*
  As in 0010, and now also: the terms must be accepted, a billing address of its own, and the parcel limits.
  o: { attempt, visitor, name, email, phone, address1, address2, town, county, postcode, delivery, total, terms, lines: [{ slug, ml, units, qty }],
       billing: { name, address1, address2, town, county, postcode } or nothing when it is the same }
  Gives { key } or what is wrong: { closed }, { errors: { field: words } }, { bag: [words] } or { total } when the customer saw another total.
*/
create or replace function public.place_order(o jsonb) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  s public.shop_settings;
  way public.delivery_methods;
  errors jsonb := '{}';
  bag jsonb := '[]';
  the_key uuid;
  the_order bigint;
  the_customer bigint;
  the_email text := lower(btrim(o ->> 'email'));
  the_phone text := regexp_replace(coalesce(o ->> 'phone', ''), '[^0-9+]', '', 'g');
  the_postcode text := public.uk_postcode(o ->> 'postcode');
  the_visitor text := nullif(o ->> 'visitor', '');
  bill jsonb := case when jsonb_typeof(o -> 'billing') = 'object' then o -> 'billing' end;
  place record;
  wanted jsonb;
  item_count bigint;
  bottle_count bigint;
  fewest bigint;
  field record;
  line record;
  waiting integer;
  today integer;
  items_cost numeric;
  delivery_cost numeric;
  the_total numeric;
  the_vat numeric;
begin
  -- The same press of the button, sent again: the order that is already there.
  perform pg_advisory_xact_lock(1, hashtext(o ->> 'attempt'));
  select x.key into the_key from public.orders x where x.attempt = (o ->> 'attempt')::uuid;
  if found then
    return jsonb_build_object('key', the_key);
  end if;

  select * into s from public.shop_settings;
  if not s.checkout_open then
    return '{"closed": true}';
  end if;
  the_vat := case when s.vat_on then s.vat_rate end;

  -- The delivery address, and the billing address when it is another one. The errors of that one start with "billing_".
  for place in select * from (values ('', o), ('billing_', bill)) v (prefix, value) where v.value is not null loop
    for field in select * from (values ('name', 'Enter your full name.', 100), ('address1', 'Enter your house number and street.', 120), ('town', 'Enter your town or city.', 80),
        ('address2', null, 120), ('county', null, 80)) v (key, missing, most) loop
      if field.missing is not null and coalesce(btrim(place.value ->> field.key), '') = '' then
        errors := errors || jsonb_build_object(place.prefix || field.key, field.missing);
      elsif length(place.value ->> field.key) > field.most then
        errors := errors || jsonb_build_object(place.prefix || field.key, format('At most %s letters.', field.most));
      end if;
    end loop;
  end loop;
  if the_email is null or length(the_email) > 200 or the_email !~ '^[^\s@]+@[^\s@]+\.[^\s@]{2,}$' then
    errors := errors || '{"email": "Enter your email address, such as name@example.com."}';
  end if;
  if the_phone !~ '^\+?[0-9]{10,15}$' then
    errors := errors || '{"phone": "Enter a phone number of at least 10 digits."}';
  end if;
  if the_postcode is null then
    errors := errors || '{"postcode": "Enter a full UK postcode, such as SW1A 1AA."}';
  elsif substring(the_postcode from '^[A-Z]+') = any (s.not_delivered) then
    errors := errors || '{"postcode": "Sorry, we do not deliver to this postcode."}';
  end if;
  if bill is not null and public.uk_postcode(bill ->> 'postcode') is null then
    errors := errors || '{"billing_postcode": "Enter a full UK postcode, such as SW1A 1AA."}';
  end if;
  select * into way from public.delivery_methods d where d.active and d.id::text = o ->> 'delivery';
  if not found then
    errors := errors || '{"delivery": "Choose how you want it delivered."}';
  end if;
  if (o ->> 'terms') is distinct from 'true' then
    errors := errors || '{"terms": "Please accept the Terms and Returns policy to order."}';
  end if;
  if errors <> '{}' then
    return jsonb_build_object('errors', errors);
  end if;

  -- Each size once.
  select jsonb_agg(l), sum(l.qty), sum(l.qty * l.units), min(l.qty) into wanted, item_count, bottle_count, fewest
  from (select x.slug, x.ml, coalesce(x.units, 1) as units, sum(x.qty) as qty
        from jsonb_to_recordset(o -> 'lines') x (slug text, ml integer, units integer, qty integer) where x.qty is not null group by 1, 2, 3) l;
  if wanted is null or fewest < 1 then
    return '{"bag": ["Your bag is empty."]}';
  end if;
  if item_count > s.max_items then
    return jsonb_build_object('bag', jsonb_build_array(format('One order can have at most %s items. Please take some out of your bag.', s.max_items)));
  end if;
  if bottle_count > s.max_bottles then
    return jsonb_build_object('bag', jsonb_build_array(format('One order can have at most %s bottles, and your bag has %s. Each bottle in a pack counts. Please take some out of your bag.', s.max_bottles, bottle_count)));
  end if;

  -- One person cannot hold a lot of stock with orders that are never paid. Orders of the same person wait for each other here.
  if the_visitor is not null then
    perform pg_advisory_xact_lock(2, hashtext(the_visitor));
  end if;
  perform pg_advisory_xact_lock(3, hashtext(the_email));
  perform pg_advisory_xact_lock(4, hashtext(right(the_phone, 10)));
  select count(*) filter (where x.status = 'Awaiting payment'), count(*) into waiting, today
  from public.orders x where (x.status = 'Awaiting payment' or x.status = 'Cancelled' and x.created_at > now() - interval '1 day')
    and (x.email = the_email or right(x.phone, 10) = right(the_phone, 10));
  if waiting < s.max_unpaid and today < 3 * s.max_unpaid and the_visitor is not null then
    -- A home or office can share one internet address, so twice as many.
    select count(*) filter (where x.status = 'Awaiting payment') / 2, count(*) / 2 into waiting, today
    from public.orders x where x.visitor = the_visitor and (x.status = 'Awaiting payment' or x.status = 'Cancelled' and x.created_at > now() - interval '1 day');
  end if;
  if waiting >= s.max_unpaid then
    return jsonb_build_object('errors', jsonb_build_object('form', 'You already have orders that are not paid yet. Please pay for those first, or wait until they are cancelled.'));
  elsif today >= 3 * s.max_unpaid then
    return jsonb_build_object('errors', jsonb_build_object('form', 'You have had too many unpaid orders today. Please try again tomorrow.'));
  end if;

  -- From here on, nobody else can take these bottles until this order is saved.
  perform 1 from public.sizes z where z.id in (
    select z2.id from jsonb_to_recordset(wanted) w (slug text, ml integer, units integer, qty integer) join public.products p on p.slug = w.slug join public.sizes z2 on z2.product_id = p.id and z2.ml = w.ml and z2.units = w.units)
    order by z.id for update;
  for line in
    select w.qty, w.ml, coalesce(p.name, 'A perfume') || ' (' || case when w.units > 1 then w.units || ' × ' else '' end || w.ml || ' ml)' as label,
      p.id as product, z.id as size, z.discontinued, z.stock, z.available, z.backorder
    from jsonb_to_recordset(wanted) w (slug text, ml integer, units integer, qty integer) left join public.shop_products p on p.slug = w.slug left join public.sizes z on z.product_id = p.id and z.ml = w.ml and z.units = w.units and z.active
    order by 3 loop
    if line.size is null or line.discontinued then
      bag := bag || to_jsonb(line.label || ' is not for sale any more.');
    elsif line.ml > s.max_ml then
      bag := bag || to_jsonb(format('%s is too large to send: bottles can be at most %s ml.', line.label, s.max_ml));
    elsif line.stock is null then
      bag := bag || to_jsonb(line.label || ' cannot be ordered online yet.');
    elsif line.available < line.qty and not line.backorder then
      bag := bag || to_jsonb(case when line.available = 0 then line.label || ' is out of stock.' else 'Only ' || line.available || ' of ' || line.label || ' left.' end);
    end if;
  end loop;
  if bag <> '[]' then
    return jsonb_build_object('bag', bag);
  end if;

  select sum(coalesce(z.sale_price, z.price) * w.qty) into items_cost
  from jsonb_to_recordset(wanted) w (slug text, ml integer, units integer, qty integer) join public.products p on p.slug = w.slug join public.sizes z on z.product_id = p.id and z.ml = w.ml and z.units = w.units;
  delivery_cost := case when items_cost >= way.free_over then 0 else way.price end;
  the_total := items_cost + delivery_cost;
  if the_total is distinct from (o ->> 'total')::numeric then
    return jsonb_build_object('total', the_total);
  end if;

  insert into public.customers as c (email, name, phone) values (the_email, btrim(o ->> 'name'), the_phone)
  on conflict (email) do update set name = excluded.name, phone = excluded.phone, last_order_at = now() returning c.id into the_customer;
  insert into public.orders (attempt, pay_before, customer_id, name, email, phone, address1, address2, town, county, postcode, billing, terms_accepted_at,
    delivery_method_id, delivery_name, subtotal, delivery_price, total, vat_rate, vat_included, visitor)
  values ((o ->> 'attempt')::uuid, now() + make_interval(mins => s.hold_minutes), the_customer, btrim(o ->> 'name'), the_email, the_phone,
    btrim(o ->> 'address1'), coalesce(btrim(o ->> 'address2'), ''), btrim(o ->> 'town'), coalesce(btrim(o ->> 'county'), ''), the_postcode,
    case when bill is not null then jsonb_build_object('name', btrim(bill ->> 'name'), 'address1', btrim(bill ->> 'address1'), 'address2', coalesce(btrim(bill ->> 'address2'), ''),
      'town', btrim(bill ->> 'town'), 'county', coalesce(btrim(bill ->> 'county'), ''), 'postcode', public.uk_postcode(bill ->> 'postcode')) end, now(),
    way.id, way.name, items_cost, delivery_cost, the_total, the_vat, round(the_total * the_vat / (100 + the_vat), 2), the_visitor)
  returning id, key into the_order, the_key;
  insert into public.order_items (order_id, size_id, product_id, name, brand, ml, units, sku, image, price, qty)
  select the_order, z.id, p.id, p.name, coalesce(b.name, ''), z.ml, z.units, z.sku, coalesce(nullif(z.image, ''), p.image), coalesce(z.sale_price, z.price), w.qty
  from jsonb_to_recordset(wanted) w (slug text, ml integer, units integer, qty integer) join public.products p on p.slug = w.slug join public.sizes z on z.product_id = p.id and z.ml = w.ml and z.units = w.units
  left join public.brands b on b.id = p.brand_id order by p.name, z.ml;
  perform public.move_order_stock(array[the_order], 'reserved');
  insert into public.order_events (order_id, status, who) values (the_order, 'Awaiting payment', 'customer');
  return jsonb_build_object('key', the_key);
end $$;

/* As before, with the billing address, the payment and the number of the invoice. */
create or replace function public.order_seen(the_key uuid) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('number', o.number, 'status', o.status, 'created_at', o.created_at, 'pay_before', o.pay_before,
    'name', o.name, 'email', o.email, 'phone', o.phone, 'address', jsonb_build_array(o.address1, o.address2, o.town, o.county, o.postcode),
    'billing', case when o.billing is not null then jsonb_build_array(o.billing ->> 'name', o.billing ->> 'address1', o.billing ->> 'address2', o.billing ->> 'town', o.billing ->> 'county', o.billing ->> 'postcode') end,
    'delivery_name', o.delivery_name, 'subtotal', o.subtotal, 'discount', o.discount, 'delivery_price', o.delivery_price, 'total', o.total,
    'vat_rate', o.vat_rate, 'vat_included', o.vat_included, 'tracking_number', o.tracking_number,
    'paid_at', o.paid_at, 'payment_method', o.payment_method, 'refunded', o.refunded, 'refunded_at', o.refunded_at,
    'invoice', (select v.number from public.invoices v where v.order_id = o.id),
    'items', (select jsonb_agg(jsonb_build_object('name', i.name, 'brand', i.brand, 'ml', i.ml, 'units', i.units, 'image', i.image, 'price', i.price, 'qty', i.qty) order by i.id)
              from public.order_items i where i.order_id = o.id))
  from public.orders o where o.key = the_key
$$;

/* Keeps which payment page belongs to an order that is not paid, and gives it. The first one counts. This never makes an order Paid. */
create function public.payment_page(the_key uuid, page text default '') returns text language plpgsql security definer set search_path = '' as $$
declare kept text;
begin
  select o.payment_page into kept from public.orders o where o.key = the_key for update;
  if kept = '' and page ~ '^cs_[A-Za-z0-9_]{10,150}$' then
    update public.orders o set payment_page = page where o.key = the_key and o.status = 'Awaiting payment' returning o.payment_page into kept;
  end if;
  return coalesce(kept, '');
end $$;

/* The customer comes back without paying. An order that is paid, or that is not there, stays as it is. Says what the order is now. */
create function public.give_up_order(the_key uuid) returns text language plpgsql security definer set search_path = '' as $$
declare o public.orders;
begin
  select * into o from public.orders x where x.key = the_key for update;
  if o.status = 'Awaiting payment' then
    perform public.move_order_stock(array[o.id], 'none');
    update public.orders x set status = 'Cancelled', pay_before = null where x.id = o.id;
    insert into public.order_events (order_id, status, who) values (o.id, 'Cancelled', 'customer');
    return 'Cancelled';
  end if;
  return o.status;
end $$;

/* The invoice of one order, as it was made, and what was paid back since. */
create function public.invoice_of(the_order bigint) returns jsonb language sql stable set search_path = '' as $$
  select v.data || jsonb_build_object('number', v.number, 'issued_at', v.issued_at, 'refunded', o.refunded, 'refunded_at', o.refunded_at)
  from public.invoices v join public.orders o on o.id = v.order_id where v.order_id = the_order
$$;
/* For who has the secret link of the order. */
create function public.invoice_seen(the_key uuid) returns jsonb language sql stable security definer set search_path = '' as $$
  select public.invoice_of(o.id) from public.orders o where o.key = the_key
$$;
/* For the customer who is logged in. */
create function public.my_invoice(the_number text) returns jsonb language sql stable security definer set search_path = '' as $$
  select public.invoice_of(o.id) from public.account_orders() o where o.number = the_number
$$;

-- 5. What Stripe says. Only for the secret key -------------------------------------------------------------------
/* Everything on the invoice, as it is now. */
create function public.invoice_data(the_order bigint, site_address text) returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object(
    'order', o.number,
    'seller', jsonb_build_object('legal_name', s.legal_name, 'trading_name', coalesce(nullif(b.content ->> 'name', ''), 'Sporshiya'), -- the name in packages/shared/src/site.ts
      'address', coalesce(b.content ->> 'address', ''), 'email', coalesce(b.content ->> 'email', ''), 'phone', coalesce(b.content ->> 'phone', ''),
      'company_number', s.company_number, 'vat_number', case when o.vat_rate is not null then s.vat_number else '' end),
    'customer', jsonb_build_object('name', o.name, 'email', o.email, 'phone', o.phone),
    'delivery', to_jsonb(array_remove(array[o.name, o.address1, o.address2, o.town, o.county, o.postcode], '')),
    'billing', case when o.billing is null then to_jsonb(array_remove(array[o.name, o.address1, o.address2, o.town, o.county, o.postcode], ''))
      else to_jsonb(array_remove(array[o.billing ->> 'name', o.billing ->> 'address1', o.billing ->> 'address2', o.billing ->> 'town', o.billing ->> 'county', o.billing ->> 'postcode'], '')) end,
    'items', (select jsonb_agg(jsonb_build_object('name', i.name, 'brand', i.brand, 'size', case when i.units > 1 then i.units || ' × ' else '' end || i.ml || ' ml', 'qty', i.qty, 'price', i.price, 'total', i.line_total) order by i.id)
              from public.order_items i where i.order_id = o.id),
    'subtotal', o.subtotal, 'discount', o.discount, 'delivery_name', o.delivery_name, 'delivery_price', o.delivery_price, 'total', o.total,
    'paid', o.total, 'paid_at', o.paid_at, 'method', o.payment_method,
    'vat', case when o.vat_rate is not null then jsonb_build_object('rate', o.vat_rate, 'net', o.total - o.vat_included, 'amount', o.vat_included) end,
    'terms', s.invoice_terms, 'terms_link', site_address || '/terms', 'returns_link', site_address || '/returns')
  from public.orders o cross join public.shop_settings s left join public.site b on b.part = 'business' where o.id = the_order
$$;

/*
  Stripe took the money: the order is Paid and gets its invoice, in one step. The same message, or another message about the same payment, does nothing.
  p: { key, payment, amount (in pence), currency, method, at, site }
  Gives { order, result: paid, repeat, unknown or wrong }.
*/
create function public.pay_order(the_event text, p jsonb) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  o public.orders;
  the_number integer;
  warning text := '';
begin
  insert into public.payment_events (id, what) values (the_event, 'paid') on conflict do nothing;
  if not found then
    return '{"result": "repeat"}';
  end if;
  select * into o from public.orders x where x.key = (p ->> 'key')::uuid for update;
  if not found then
    return '{"result": "unknown"}';
  end if;
  update public.payment_events e set order_id = o.id where e.id = the_event;
  if o.paid_at is not null then
    if o.payment_id is distinct from p ->> 'payment' then -- should never happen: an order has one payment page
      update public.orders x set attention = format('Paid twice. Refund the payment %s in Stripe.', p ->> 'payment') where x.id = o.id;
    end if;
    return jsonb_build_object('order', o.id, 'result', 'repeat');
  end if;
  if (p ->> 'amount')::numeric <> o.total * 100 or lower(p ->> 'currency') <> lower(o.currency) then
    update public.orders x set attention = format('Stripe took %s %s, but the order is %s %s. It is not marked as Paid. Look at the payment %s in Stripe.',
      round((p ->> 'amount')::numeric / 100, 2), upper(p ->> 'currency'), o.total, o.currency, p ->> 'payment') where x.id = o.id;
    return jsonb_build_object('order', o.id, 'result', 'wrong');
  end if;

  if o.status = 'Cancelled' then -- the money came after the bottles were given back
    begin
      perform public.move_order_stock(array[o.id], 'reserved');
      warning := 'The payment came after this order was cancelled. The bottles are reserved again, so you can send it.';
    exception when raise_exception then
      warning := 'The payment came after this order was cancelled, and there is not enough stock any more. Refund it in Stripe, or get new stock before you send it.';
    end;
  end if;
  update public.orders x set status = 'Paid', pay_before = null, paid_at = (p ->> 'at')::timestamptz, payment_method = left(p ->> 'method', 80), payment_id = p ->> 'payment', attention = warning
  where x.id = o.id;
  insert into public.order_events (order_id, status, who) values (o.id, 'Paid', 'payment');

  -- One after another, so that no number is skipped or used twice.
  update public.shop_settings s set next_invoice = s.next_invoice + 1 where s.only_row returning s.next_invoice - 1 into the_number;
  insert into public.invoices (number, order_id, issued_at, data)
  values ('INV-' || case when the_number < 100000 then lpad(the_number::text, 5, '0') else the_number::text end, o.id, now(), public.invoice_data(o.id, p ->> 'site'));
  return jsonb_build_object('order', o.id, 'result', 'paid');
end $$;

/* The payment page closed without a payment. */
create function public.expire_order(the_event text, the_key uuid) returns void language plpgsql security definer set search_path = '' as $$
declare o public.orders;
begin
  insert into public.payment_events (id, what) values (the_event, 'expired') on conflict do nothing;
  select * into o from public.orders x where x.key = the_key for update;
  if found and o.status = 'Awaiting payment' then
    update public.payment_events e set order_id = o.id where e.id = the_event;
    perform public.move_order_stock(array[o.id], 'none');
    update public.orders x set status = 'Cancelled', pay_before = null where x.id = o.id;
    insert into public.order_events (order_id, status, who) values (o.id, 'Cancelled', 'payment');
  end if;
end $$;

/*
  How much of a payment is paid back now, in pence, as Stripe says it. Everything: the order is Refunded, and bottles that are still on the shelf can be sold again.
  A part: the order keeps its status. Gives false while the payment itself is not known yet, so that Stripe sends the message again later.
  A payment that is not the one of the order, such as a second one or a wrong amount, changes nothing.
*/
create function public.refund_order(the_event text, the_key uuid, the_payment text, pence bigint, the_time timestamptz) returns boolean language plpgsql security definer set search_path = '' as $$
declare
  o public.orders;
  back numeric := round(pence / 100.0, 2);
begin
  select * into o from public.orders x where x.key = the_key for update;
  if not found then
    return true;
  elsif o.payment_id is distinct from the_payment then
    return o.paid_at is not null or o.attention <> '';
  end if;
  insert into public.payment_events (id, order_id, what) values (the_event, o.id, 'refund') on conflict do nothing;
  if back = o.refunded then
    return true;
  end if;
  update public.orders x set refunded = least(back, x.total), refunded_at = case when back > 0 then the_time end,
    attention = case when back < o.refunded then 'A refund did not work. Look at this payment in Stripe.' else x.attention end
  where x.id = o.id;
  if back >= o.total and o.status <> 'Refunded' then
    if not exists (select 1 from public.order_items i where i.order_id = o.id and i.stock_state = 'sent') then
      perform public.move_order_stock(array[o.id], 'none');
    end if;
    update public.orders x set status = 'Refunded' where x.id = o.id;
    insert into public.order_events (order_id, status, who) values (o.id, 'Refunded', 'payment');
  end if;
  return true;
end $$;

-- 6. What the owner may do with a status ---------------------------------------------------------------------
/* Paid and Refunded are not here: only Stripe says that. A paid order is stopped with a refund in Stripe. */
create or replace function public.order_next(status text, sent boolean) returns text[] language sql immutable set search_path = '' as $$
  select case status
    when 'Awaiting payment' then array['Cancelled']
    when 'Paid' then array['Processing', 'Shipped']
    when 'Processing' then array['Shipped']
    when 'Shipped' then array['Delivered', 'Returned', 'Processing']
    when 'Delivered' then array['Returned', 'Shipped']
    when 'Returned' then array['Delivered']
    when 'Refunded' then case when sent then array['Returned'] else '{}' end
    else '{}' end
$$;

/* As in 0010. An order whose money went back stays Refunded when its bottles come back too. */
create or replace function public.set_order_status(the_order bigint, seen text, new_status text, restock boolean default false) returns void
language plpgsql security definer set search_path = '' as $$
declare
  o public.orders;
  sent boolean;
  goal text;
begin
  select * into o from public.orders x where x.id = the_order for update;
  if not found then
    raise exception 'This order is not in the database.';
  end if;
  if o.status <> seen then -- also when a button is pressed twice
    raise exception 'The status is already "%". The newest status is shown now.', o.status;
  end if;
  sent := exists (select 1 from public.order_items i where i.order_id = o.id and i.stock_state = 'sent');
  if not new_status = any (public.order_next(o.status, sent)) then
    raise exception 'An order that is "%" cannot become "%" here.', o.status, new_status;
  end if;
  goal := case
    when new_status = 'Processing' then 'reserved'
    when new_status in ('Shipped', 'Delivered') then 'sent'
    when new_status = 'Cancelled' then 'none'
    when new_status = 'Returned' and restock then 'none' end; -- no goal: the bottles stay where they are
  if goal is not null then
    perform public.move_order_stock(array[o.id], goal);
  end if;
  update public.orders x set status = case when o.status = 'Refunded' then 'Refunded' else new_status end, pay_before = null where x.id = o.id;
  insert into public.order_events (order_id, status, who) values (o.id, new_status, 'owner');
end $$;

-- 7. Who may do what -----------------------------------------------------------------------------------------
revoke execute on function public.keep_invoice(), public.keep_checkout_needs(), public.checkout_missing(public.shop_settings), public.save_business(jsonb, jsonb), public.give_up_order(uuid), public.payment_page(uuid, text),
  public.invoice_of(bigint), public.invoice_seen(uuid), public.my_invoice(text), public.invoice_data(bigint, text), public.pay_order(text, jsonb), public.expire_order(text, uuid),
  public.refund_order(text, uuid, text, bigint, timestamptz) from public, anon, authenticated, service_role;
grant execute on function public.checkout_missing(public.shop_settings), public.save_business(jsonb, jsonb), public.invoice_of(bigint),
  public.pay_order(text, jsonb), public.expire_order(text, uuid), public.refund_order(text, uuid, text, bigint, timestamptz) to service_role;
grant execute on function public.give_up_order(uuid), public.payment_page(uuid, text), public.invoice_seen(uuid), public.my_invoice(text) to anon, authenticated, service_role;
