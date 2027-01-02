-- Checkout and orders (Section 2, part 2A). Only adds; nothing that the shop online reads is changed or removed.
-- Customers and orders are closed to the public. With the public key the shop can only run the three functions of part 5.

-- 1. Settings and delivery methods --------------------------------------------------------------------
create table public.shop_settings (
  only_row boolean primary key default true check (only_row),
  checkout_open boolean not null default false,
  hold_minutes integer not null default 60 check (hold_minutes between 15 and 10080), -- how long bottles are kept for an order that is not paid
  max_unpaid integer not null default 2 check (max_unpaid between 1 and 20), -- orders that one customer can have waiting for payment
  max_items integer not null default 20 check (max_items between 1 and 500), -- items in one order
  not_delivered text[] not null default '{JE,GY,IM}', -- first letters of the postcodes we do not deliver to: Jersey, Guernsey, Isle of Man
  vat_rate numeric(5, 2) check (vat_rate > 0 and vat_rate <= 100), -- empty: no VAT line. The price is always the final price
  last_cancel_run timestamptz -- when the unpaid orders were last looked through
);
insert into public.shop_settings default values;

create table public.delivery_methods (
  id bigint generated always as identity primary key,
  name text not null check (name <> ''),
  note text not null default '', -- such as "2 to 3 working days"
  price numeric(8, 2) check (price >= 0), -- empty until the owner enters it
  free_over numeric(8, 2) check (free_over > 0), -- free when the items cost this much or more
  active boolean not null default false,
  position integer not null default 1,
  check (price is not null or not active)
);

-- 2. Customers and orders -----------------------------------------------------------------------------
-- One row for each email address. Accounts (2C) can be linked to it later.
create table public.customers (
  id bigint generated always as identity primary key,
  email text not null unique check (email = lower(email)),
  name text not null, -- as in the newest order
  phone text not null,
  created_at timestamptz not null default now(),
  last_order_at timestamptz not null default now(),
  search text generated always as (lower(name || ' ' || email || ' ' || phone)) stored
);
create index customers_newest on public.customers (last_order_at desc, id);

create table public.orders (
  id bigint generated always as identity (start with 1001) primary key,
  number text generated always as ('SP-' || id::text) stored,
  key uuid not null unique default gen_random_uuid(), -- the customer's own link; cannot be guessed
  attempt uuid not null unique, -- one press of the button is one order, also when it is sent twice
  status text not null default 'Awaiting payment'
    check (status in ('Awaiting payment', 'Paid', 'Processing', 'Shipped', 'Delivered', 'Cancelled', 'Returned', 'Refunded')),
  pay_before timestamptz,
  customer_id bigint not null references public.customers (id),
  -- As they were when the order was placed.
  name text not null, email text not null, phone text not null,
  address1 text not null, address2 text not null default '', town text not null, county text not null default '', postcode text not null,
  country text not null default 'GB',
  delivery_method_id bigint references public.delivery_methods (id) on delete set null,
  delivery_name text not null,
  currency text not null default 'GBP',
  subtotal numeric(10, 2) not null check (subtotal > 0),
  discount numeric(10, 2) not null default 0 check (discount >= 0), -- for 2D
  delivery_price numeric(10, 2) not null check (delivery_price >= 0),
  total numeric(10, 2) not null check (total = subtotal - discount + delivery_price and total >= 0),
  vat_rate numeric(5, 2),
  vat_included numeric(10, 2), -- the part of the total that is VAT
  tracking_number text not null default '',
  notes text not null default '', -- only for the owner
  visitor text, -- a scrambled internet address, to stop one person from holding a lot of stock; removed after two days
  created_at timestamptz not null default now(),
  search text generated always as (lower('sp-' || id::text || ' ' || name || ' ' || email || ' ' || phone || ' ' || postcode || ' ' || tracking_number)) stored
);
create index orders_status on public.orders (status, id desc);
create index orders_customer on public.orders (customer_id, id desc);
create index orders_unpaid on public.orders (pay_before) where status = 'Awaiting payment';
create index orders_visitor on public.orders (visitor) where visitor is not null;

create table public.order_items (
  id bigint generated always as identity primary key,
  order_id bigint not null references public.orders (id) on delete cascade,
  size_id bigint references public.sizes (id) on delete set null,
  product_id text references public.products (id) on delete set null on update cascade,
  -- As they were when the order was placed.
  name text not null, brand text not null default '', ml integer not null, units integer not null, sku text not null default '', image text not null default '',
  price numeric(8, 2) not null check (price > 0),
  qty integer not null check (qty > 0),
  line_total numeric(10, 2) generated always as (price * qty) stored,
  /*
    Where the bottles of this line are. The stock changes only when this changes, in the same step, so never twice.
    none: not held (cancelled, or put back on the shelf); reserved: on the shelf, kept for this order; sent: gone from the shelf
  */
  stock_state text not null default 'none' check (stock_state in ('none', 'reserved', 'sent'))
);
create index order_items_order on public.order_items (order_id);
create index order_items_size on public.order_items (size_id) where stock_state = 'reserved';

create table public.order_events (
  id bigint generated always as identity primary key,
  order_id bigint not null references public.orders (id) on delete cascade,
  at timestamptz not null default now(),
  status text not null,
  who text not null check (who in ('customer', 'owner', 'time', 'payment'))
);
create index order_events_order on public.order_events (order_id, id);

do $$ declare t text; begin
  foreach t in array array['shop_settings', 'delivery_methods', 'customers', 'orders', 'order_items', 'order_events'] loop
    execute format('alter table public.%I enable row level security', t); -- and no rule at all: nobody but the panel
    execute format('revoke all on public.%I from public, anon, authenticated', t);
    execute format('revoke all on public.%I from service_role', t);
    execute format('grant select on public.%I to service_role', t);
  end loop;
end $$;
-- The panel cannot change what was ordered, or a status without the stock: that goes through set_order_status.
grant update on public.shop_settings to service_role;
grant insert, update, delete on public.delivery_methods to service_role;
grant update (tracking_number, notes) on public.orders to service_role;

-- 3. The stock rule -----------------------------------------------------------------------------------
-- "stock" is what is on the shelf; "reserved" is the part of it that is kept for orders. What is left to sell is the rest.

/* Brings the bottles of these orders to where they should be. The only place that changes stock for orders. */
create function public.move_order_stock(the_orders bigint[], goal text) returns void language plpgsql security definer set search_path = '' as $$
declare short record;
begin
  -- Always in the same order, so that two orders never wait for each other.
  perform 1 from public.sizes z where z.id in (select i.size_id from public.order_items i where i.order_id = any (the_orders) and i.stock_state <> goal)
    order by z.id for update;

  select i.name, i.ml, z.stock, z.stock - z.reserved as free into short
  from (select i.size_id, min(i.name) as name, min(i.ml) as ml, sum(i.qty) as qty, sum(i.qty) filter (where i.stock_state = 'none') as new
        from public.order_items i where i.order_id = any (the_orders) and i.stock_state <> goal group by i.size_id) i
  join public.sizes z on z.id = i.size_id
  where z.stock is not null and case goal when 'sent' then z.stock < i.qty when 'reserved' then not z.backorder and z.stock - z.reserved < i.new else false end
  limit 1;
  if found and goal = 'sent' then
    raise exception 'Inventory says % of % (% ml) on the shelf. Correct that number first, then try again.', short.stock, short.name, short.ml;
  elsif found then
    raise exception 'There is not enough stock of % (% ml): % left.', short.name, short.ml, greatest(short.free, 0);
  end if;

  update public.sizes z set
    reserved = z.reserved + d.reserved,
    stock = z.stock + d.stock -- empty stays empty: not counted
  from (select i.size_id,
          sum(case when goal = 'reserved' then i.qty else 0 end - case when i.stock_state = 'reserved' then i.qty else 0 end) as reserved,
          sum(case when i.stock_state = 'sent' then i.qty else 0 end - case when goal = 'sent' then i.qty else 0 end) as stock
        from public.order_items i where i.order_id = any (the_orders) and i.stock_state <> goal group by i.size_id) d
  where z.id = d.size_id;
  update public.order_items i set stock_state = goal where i.order_id = any (the_orders) and i.stock_state <> goal;
end $$;

/* What an order can become next. sent: its bottles have left the shelf. */
create function public.order_next(status text, sent boolean) returns text[] language sql immutable set search_path = '' as $$
  select case status
    when 'Awaiting payment' then array['Paid', 'Cancelled']
    when 'Paid' then array['Processing', 'Shipped', 'Cancelled', 'Refunded', 'Awaiting payment']
    when 'Processing' then array['Shipped', 'Cancelled', 'Refunded', 'Paid']
    when 'Shipped' then array['Delivered', 'Returned', 'Refunded', 'Processing']
    when 'Delivered' then array['Returned', 'Refunded', 'Shipped']
    when 'Cancelled' then array['Refunded', 'Paid', 'Awaiting payment']
    when 'Returned' then array['Refunded', 'Delivered']
    when 'Refunded' then case when sent then array['Returned'] else '{}' end
    else '{}' end
$$;

/* Changes a status, and the stock with it. seen: the status on the owner's screen. restock: returned bottles go back on the shelf. */
create function public.set_order_status(the_order bigint, seen text, new_status text, restock boolean default false) returns void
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
    raise exception 'An order that is "%" cannot become "%".', o.status, new_status;
  end if;
  goal := case
    when new_status in ('Awaiting payment', 'Paid', 'Processing') then 'reserved'
    when new_status in ('Shipped', 'Delivered') then 'sent'
    when new_status = 'Cancelled' then 'none'
    when new_status = 'Returned' and restock then 'none'
    when new_status = 'Refunded' and not sent then 'none' end; -- no goal: the bottles stay where they are
  if goal is not null then
    perform public.move_order_stock(array[o.id], goal);
  end if;
  update public.orders x set status = new_status,
    pay_before = case when new_status = 'Awaiting payment' then now() + make_interval(mins => (select s.hold_minutes from public.shop_settings s)) end
  where x.id = o.id;
  insert into public.order_events (order_id, status, who) values (o.id, new_status, 'owner');
end $$;

/* Cancels the orders that were not paid in time and gives their bottles back. Runs every five minutes: see part 6. */
create function public.cancel_unpaid() returns integer language plpgsql security definer set search_path = '' as $$
declare late bigint[];
begin
  select array_agg(l.id) into late from (
    select o.id from public.orders o where o.status = 'Awaiting payment' and o.pay_before < now() order by o.pay_before limit 100 for update skip locked) l;
  if late is not null then
    perform public.move_order_stock(late, 'none');
    update public.orders o set status = 'Cancelled', pay_before = null where o.id = any (late);
    insert into public.order_events (order_id, status, who) select unnest(late), 'Cancelled', 'time';
  end if;
  update public.orders o set visitor = null where o.visitor is not null and o.created_at < now() - interval '2 days';
  update public.shop_settings s set last_cancel_run = now();
  return coalesce(cardinality(late), 0);
end $$;

/* A size that is kept for an order cannot be deleted, nor its product. */
create function public.keep_reserved() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from public.order_items i where i.size_id = old.id and i.stock_state = 'reserved') then
    raise exception 'This product is in an order that is not sent yet, so it cannot be deleted. Hide it, or switch the size off.';
  end if;
  return old;
end $$;
create trigger keep_reserved before delete on public.sizes for each row execute function public.keep_reserved();

-- 4. The switch ---------------------------------------------------------------------------------------
create function public.check_checkout() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.delivery_methods d where d.active) then
    raise exception 'Add a delivery method with a price, and make it active, before you open checkout.';
  end if;
  if new.last_cancel_run is null or new.last_cancel_run < now() - interval '15 minutes' then
    raise exception 'The automatic cancellation of unpaid orders is not running, so checkout cannot be opened. Wait five minutes and try again.';
  end if;
  return new;
end $$;
create trigger check_checkout before update on public.shop_settings for each row
  when (new.checkout_open and not old.checkout_open) execute function public.check_checkout();

/* Everything the panel's checkout page shows. uncounted: sizes for sale without a stock number, which cannot be ordered. */
create function public.checkout_state() returns jsonb language sql stable security invoker set search_path = '' as $$
  select to_jsonb(s) || jsonb_build_object(
      'running', coalesce(s.last_cancel_run > now() - interval '15 minutes', false),
      'for_sale', c.for_sale, 'uncounted', c.uncounted,
      'methods', coalesce((select jsonb_agg(to_jsonb(d) order by d.position, d.id) from public.delivery_methods d), '[]'))
  from public.shop_settings s, (
    select count(*) as for_sale, count(*) filter (where z.stock is null) as uncounted
    from public.sizes z join public.products p on p.id = z.product_id left join public.brands b on b.id = p.brand_id
    where z.active and not z.discontinued and p.visible and b.active is not false) c
$$;

-- 5. What the shop may do -----------------------------------------------------------------------------
-- A UK postcode, written the usual way. Empty: it is not one.
create function public.uk_postcode(typed text) returns text language sql immutable set search_path = '' as $$
  select case when p ~ '^[A-Z]{1,2}[0-9][A-Z0-9]?[0-9][A-Z]{2}$' and substring(p from '^[A-Z]+') = any (string_to_array(
    'AB AL B BA BB BD BH BL BN BR BS BT CA CB CF CH CM CO CR CT CV CW DA DD DE DG DH DL DN DT DY E EC EH EN EX FK FY G GL GU GY HA HD HG HP HR HS HU HX '
    'IG IM IP IV JE KA KT KW KY L LA LD LE LL LN LS LU M ME MK ML N NE NG NN NP NR NW OL OX PA PE PH PL PO PR RG RH RM S SA SE SG SK SL SM SN SO SP SR SS ST SW SY '
    'TA TD TF TN TQ TR TS TW UB W WA WC WD WF WN WR WS WV YO ZE', ' '))
    then left(p, -3) || ' ' || right(p, 3) end
  from (select upper(regexp_replace(typed, '[^A-Za-z0-9]', '', 'g')) as p) x
$$;

/* Is checkout open, and how can it be delivered? */
create function public.shop_checkout() returns jsonb language sql stable security definer set search_path = '' as $$
  select case when s.checkout_open and m.methods is not null
    then jsonb_build_object('open', true, 'methods', m.methods, 'hold_minutes', s.hold_minutes, 'vat_rate', s.vat_rate)
    else '{"open": false}' end
  from public.shop_settings s, (
    select jsonb_agg(jsonb_build_object('id', d.id, 'name', d.name, 'note', d.note, 'price', d.price, 'free_over', d.free_over) order by d.position, d.id) as methods
    from public.delivery_methods d where d.active) m
$$;

/*
  Places an order: all of it or nothing. Everything about money and stock is looked up here; what the browser says is not believed.
  o: { attempt, visitor, name, email, phone, address1, address2, town, county, postcode, delivery, total, lines: [{ slug, ml, units, qty }] }
  Gives { key } or what is wrong: { closed }, { errors: { field: words } }, { bag: [words] } or { total } when the customer saw another total.
*/
create function public.place_order(o jsonb) returns jsonb language plpgsql security definer set search_path = '' as $$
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
  wanted jsonb;
  item_count bigint;
  fewest bigint;
  field record;
  line record;
  waiting integer;
  today integer;
  items_cost numeric;
  delivery_cost numeric;
  the_total numeric;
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

  for field in select * from (values ('name', 'Enter your full name.', 100), ('address1', 'Enter your house number and street.', 120), ('town', 'Enter your town or city.', 80),
      ('address2', null, 120), ('county', null, 80)) v (key, missing, most) loop
    if field.missing is not null and coalesce(btrim(o ->> field.key), '') = '' then
      errors := errors || jsonb_build_object(field.key, field.missing);
    elsif length(o ->> field.key) > field.most then
      errors := errors || jsonb_build_object(field.key, format('At most %s letters.', field.most));
    end if;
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
  select * into way from public.delivery_methods d where d.active and d.id::text = o ->> 'delivery';
  if not found then
    errors := errors || '{"delivery": "Choose how you want it delivered."}';
  end if;
  if errors <> '{}' then
    return jsonb_build_object('errors', errors);
  end if;

  -- Each size once.
  select jsonb_agg(l), sum(l.qty), min(l.qty) into wanted, item_count, fewest
  from (select x.slug, x.ml, coalesce(x.units, 1) as units, sum(x.qty) as qty
        from jsonb_to_recordset(o -> 'lines') x (slug text, ml integer, units integer, qty integer) where x.qty is not null group by 1, 2, 3) l;
  if wanted is null or fewest < 1 then
    return '{"bag": ["Your bag is empty."]}';
  end if;
  if item_count > s.max_items then
    return jsonb_build_object('bag', jsonb_build_array(format('One order can have at most %s items. Please take some out of your bag.', s.max_items)));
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
    select w.qty, coalesce(p.name, 'A perfume') || ' (' || case when w.units > 1 then w.units || ' × ' else '' end || w.ml || ' ml)' as label,
      p.id as product, z.id as size, z.discontinued, z.stock, z.available, z.backorder
    from jsonb_to_recordset(wanted) w (slug text, ml integer, units integer, qty integer) left join public.shop_products p on p.slug = w.slug left join public.sizes z on z.product_id = p.id and z.ml = w.ml and z.units = w.units and z.active
    order by 2 loop
    if line.size is null or line.discontinued then
      bag := bag || to_jsonb(line.label || ' is not for sale any more.');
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
  insert into public.orders (attempt, pay_before, customer_id, name, email, phone, address1, address2, town, county, postcode,
    delivery_method_id, delivery_name, subtotal, delivery_price, total, vat_rate, vat_included, visitor)
  values ((o ->> 'attempt')::uuid, now() + make_interval(mins => s.hold_minutes), the_customer, btrim(o ->> 'name'), the_email, the_phone,
    btrim(o ->> 'address1'), coalesce(btrim(o ->> 'address2'), ''), btrim(o ->> 'town'), coalesce(btrim(o ->> 'county'), ''), the_postcode,
    way.id, way.name, items_cost, delivery_cost, the_total, s.vat_rate, round(the_total * s.vat_rate / (100 + s.vat_rate), 2), the_visitor)
  returning id, key into the_order, the_key;
  insert into public.order_items (order_id, size_id, product_id, name, brand, ml, units, sku, image, price, qty)
  select the_order, z.id, p.id, p.name, coalesce(b.name, ''), z.ml, z.units, z.sku, coalesce(nullif(z.image, ''), p.image), coalesce(z.sale_price, z.price), w.qty
  from jsonb_to_recordset(wanted) w (slug text, ml integer, units integer, qty integer) join public.products p on p.slug = w.slug join public.sizes z on z.product_id = p.id and z.ml = w.ml and z.units = w.units
  left join public.brands b on b.id = p.brand_id order by p.name, z.ml;
  perform public.move_order_stock(array[the_order], 'reserved');
  insert into public.order_events (order_id, status, who) values (the_order, 'Awaiting payment', 'customer');
  return jsonb_build_object('key', the_key);
end $$;

/* One order, for the customer who has its link. Without the owner's notes and the SKU. */
create function public.order_seen(the_key uuid) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('number', o.number, 'status', o.status, 'created_at', o.created_at, 'pay_before', o.pay_before,
    'name', o.name, 'email', o.email, 'phone', o.phone, 'address', jsonb_build_array(o.address1, o.address2, o.town, o.county, o.postcode),
    'delivery_name', o.delivery_name, 'subtotal', o.subtotal, 'discount', o.discount, 'delivery_price', o.delivery_price, 'total', o.total,
    'vat_rate', o.vat_rate, 'vat_included', o.vat_included, 'tracking_number', o.tracking_number,
    'items', (select jsonb_agg(jsonb_build_object('name', i.name, 'brand', i.brand, 'ml', i.ml, 'units', i.units, 'image', i.image, 'price', i.price, 'qty', i.qty) order by i.id)
              from public.order_items i where i.order_id = o.id))
  from public.orders o where o.key = the_key
$$;

revoke execute on function public.move_order_stock(bigint[], text), public.order_next(text, boolean), public.set_order_status(bigint, text, text, boolean), public.cancel_unpaid(),
  public.keep_reserved(), public.check_checkout(), public.checkout_state(), public.uk_postcode(text), public.shop_checkout(), public.place_order(jsonb), public.order_seen(uuid)
  from public, anon, authenticated;
revoke execute on function public.move_order_stock(bigint[], text) from service_role;
grant execute on function public.order_next(text, boolean), public.set_order_status(bigint, text, text, boolean), public.cancel_unpaid(), public.checkout_state() to service_role;
grant execute on function public.shop_checkout(), public.place_order(jsonb), public.order_seen(uuid) to anon, authenticated, service_role;

-- 6. The clock ----------------------------------------------------------------------------------------
-- Supabase's own timer (pg_cron) runs inside the database. It also keeps a list of what it did; older than a week is removed.
do $$ begin
  if exists (select 1 from pg_catalog.pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_cron;
    perform cron.schedule('cancel unpaid orders', '*/5 * * * *', 'select public.cancel_unpaid()');
    perform cron.schedule('tidy the timer list', '17 3 * * *', $c$delete from cron.job_run_details where end_time < now() - interval '7 days'$c$);
  end if;
end $$;
