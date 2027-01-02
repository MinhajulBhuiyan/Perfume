-- Customer accounts (Section 2, part 2C). Only adds. Supabase Auth keeps the email addresses, passwords and logins; here is what the
-- shop keeps about a customer, and the functions of a customer who is logged in. All of it is off until the owner switches it on.

-- 1. The switch ---------------------------------------------------------------------------------------
alter table public.shop_settings add column accounts_open boolean not null default false;

-- As before, and also whether there are accounts.
create or replace function public.shop_checkout() returns jsonb language sql stable security definer set search_path = '' as $$
  select case when s.checkout_open and m.methods is not null
    then jsonb_build_object('open', true, 'methods', m.methods, 'hold_minutes', s.hold_minutes, 'vat_rate', s.vat_rate)
    else '{"open": false}' end || jsonb_build_object('accounts', s.accounts_open)
  from public.shop_settings s, (
    select jsonb_agg(jsonb_build_object('id', d.id, 'name', d.name, 'note', d.note, 'price', d.price, 'free_over', d.free_over) order by d.position, d.id) as methods
    from public.delivery_methods d where d.active) m
$$;

-- 2. Accounts and addresses ---------------------------------------------------------------------------
create table public.accounts (
  user_id uuid primary key references auth.users (id) on delete cascade,
  name text not null default '',
  phone text not null default '',
  created_at timestamptz not null default now()
);
create table public.addresses (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.accounts (user_id) on delete cascade,
  name text not null, address1 text not null, address2 text not null default '', town text not null, county text not null default '', postcode text not null,
  usual boolean not null default false, -- filled in at checkout
  created_at timestamptz not null default now()
);
create index addresses_user on public.addresses (user_id);
create unique index addresses_usual on public.addresses (user_id) where usual;

-- Who was logged in when the order was placed. Empty for a guest.
alter table public.orders add column account uuid references auth.users (id) on delete set null;
create index orders_account on public.orders (account, id desc) where account is not null;

-- Attempts to log in and to get an email, so that they can be limited. who: scrambled. Kept for one day.
create table public.account_tries (kind text not null, who text not null, at timestamptz not null default now());
create index account_tries_who on public.account_tries (who, kind, at);
create index account_tries_at on public.account_tries (at);

do $$ declare t text; begin
  foreach t in array array['accounts', 'addresses', 'account_tries'] loop
    execute format('alter table public.%I enable row level security', t); -- and no rule: only through the functions below
    execute format('revoke all on public.%I from public, anon, authenticated, service_role', t);
  end loop;
end $$;

/* Every new login gets its row here. While accounts are off, nobody can register, also not straight at Supabase. */
create function public.new_account() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.shop_settings s where s.accounts_open) then
    raise exception 'Accounts are not open.';
  end if;
  insert into public.accounts (user_id, name) values (new.id, left(btrim(coalesce(new.raw_user_meta_data ->> 'name', '')), 100));
  return new;
end $$;
create trigger new_account after insert on auth.users for each row execute function public.new_account();

-- 3. Who is asking ------------------------------------------------------------------------------------
/*
  The customer who is logged in, or nothing. Only with a confirmed email address, and only while this login is not ended:
  logging out and a new password count at once.
*/
create function public.account_now() returns uuid language sql stable security definer set search_path = '' as $$
  select u.id from auth.users u
  where u.id = auth.uid() and u.email_confirmed_at is not null and u.deleted_at is null and (u.banned_until is null or u.banned_until < now())
    and exists (select 1 from auth.sessions s where s.user_id = u.id
      and s.id::text = nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'session_id')
    and exists (select 1 from public.shop_settings s where s.accounts_open)
$$;

/* An order belongs to the account that places it. */
create function public.order_account() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  new.account := public.account_now();
  return new;
end $$;
create trigger order_account before insert on public.orders for each row execute function public.order_account();

/*
  The orders that the customer may see: their own, and the guest orders with their email address. They have proved that the address is
  theirs, see account_now. An order of another account is never among them, whatever address it has.
*/
create function public.account_orders() returns setof public.orders language sql stable security definer set search_path = '' as $$
  select o.* from public.orders o where o.account = public.account_now()
  union all
  select o.* from public.orders o where o.account is null and o.customer_id = (
    select c.id from public.customers c join auth.users u on lower(u.email) = c.email where u.id = public.account_now())
$$;

-- 4. What a logged in customer can do. Each function starts from account_now, never from what the browser says. ------------------
create function public.my_account() returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('email', u.email, 'name', a.name, 'phone', a.phone,
    'addresses', (select coalesce(jsonb_agg(jsonb_build_object('id', d.id, 'name', d.name, 'address1', d.address1, 'address2', d.address2, 'town', d.town,
        'county', d.county, 'postcode', d.postcode, 'usual', d.usual) order by d.usual desc, d.id), '[]') from public.addresses d where d.user_id = a.user_id))
  from public.accounts a join auth.users u on u.id = a.user_id where a.user_id = public.account_now()
$$;

create function public.my_orders(page integer default 1) returns jsonb language sql stable security definer set search_path = '' as $$
  with mine as materialized (select o.id, o.number, o.status, o.created_at, o.total from public.account_orders() o)
  select jsonb_build_object('total', (select count(*) from mine), 'orders', (
    select coalesce(jsonb_agg(to_jsonb(x) - 'id' order by x.id desc), '[]') from (
      select m.*, (select sum(i.qty) from public.order_items i where i.order_id = m.id) as items
      from mine m order by m.id desc limit 20 offset 20 * (greatest(1, least(page, 1000)) - 1)) x))
$$;

/* One order, as on the page with the secret link, and the day of each step. */
create function public.my_order(the_number text) returns jsonb language sql stable security definer set search_path = '' as $$
  select public.order_seen(o.key) || jsonb_build_object('steps',
    (select coalesce(jsonb_agg(jsonb_build_object('status', e.status, 'at', e.at) order by e.id), '[]') from public.order_events e where e.order_id = o.id))
  from public.account_orders() o where o.number = the_number
$$;

create function public.save_profile(the_name text, the_phone text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  me uuid := public.account_now();
  phone_digits text := regexp_replace(coalesce(the_phone, ''), '[^0-9+]', '', 'g');
  errors jsonb := '{}';
begin
  if me is null then
    return '{"out": true}';
  end if;
  if coalesce(btrim(the_name), '') = '' then
    errors := errors || '{"name": "Enter your full name."}';
  elsif length(the_name) > 100 then
    errors := errors || '{"name": "At most 100 letters."}';
  end if;
  if coalesce(btrim(the_phone), '') <> '' and phone_digits !~ '^\+?[0-9]{10,15}$' then
    errors := errors || '{"phone": "Enter a phone number of at least 10 digits, or leave it empty."}';
  end if;
  if errors <> '{}' then
    return jsonb_build_object('errors', errors);
  end if;
  update public.accounts a set name = btrim(the_name), phone = phone_digits where a.user_id = me;
  return '{}';
end $$;

/* Adds an address (the_id empty) or changes one. o: { name, address1, address2, town, county, postcode, usual } */
create function public.save_address(the_id bigint, o jsonb) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  me uuid := public.account_now();
  the_postcode text := public.uk_postcode(o ->> 'postcode');
  errors jsonb := '{}';
  field record;
  make_usual boolean;
begin
  if me is null then
    return '{"out": true}';
  end if;
  for field in select * from (values ('name', 'Enter the full name.', 100), ('address1', 'Enter the house number and street.', 120), ('town', 'Enter the town or city.', 80),
      ('address2', null, 120), ('county', null, 80)) v (key, missing, most) loop
    if field.missing is not null and coalesce(btrim(o ->> field.key), '') = '' then
      errors := errors || jsonb_build_object(field.key, field.missing);
    elsif length(o ->> field.key) > field.most then
      errors := errors || jsonb_build_object(field.key, format('At most %s letters.', field.most));
    end if;
  end loop;
  if the_postcode is null then
    errors := errors || '{"postcode": "Enter a full UK postcode, such as SW1A 1AA."}';
  elsif exists (select 1 from public.shop_settings s where substring(the_postcode from '^[A-Z]+') = any (s.not_delivered)) then
    errors := errors || '{"postcode": "Sorry, we do not deliver to this postcode."}';
  end if;
  if errors <> '{}' then
    return jsonb_build_object('errors', errors);
  end if;

  perform 1 from public.accounts a where a.user_id = me for update; -- two windows of one customer wait for each other
  if the_id is null and (select count(*) from public.addresses d where d.user_id = me) >= 20 then
    return '{"errors": {"form": "You can keep at most 20 addresses. Delete one first."}}';
  elsif the_id is not null and not exists (select 1 from public.addresses d where d.id = the_id and d.user_id = me) then
    return '{"errors": {"form": "This address is not in your account any more."}}';
  end if;
  -- One of them is always the usual one.
  make_usual := coalesce((o ->> 'usual')::boolean, false) or not exists (select 1 from public.addresses d where d.user_id = me and d.usual and d.id is distinct from the_id);
  if make_usual then
    update public.addresses d set usual = false where d.user_id = me and d.usual;
  end if;
  if the_id is null then
    insert into public.addresses (user_id, name, address1, address2, town, county, postcode, usual)
    values (me, btrim(o ->> 'name'), btrim(o ->> 'address1'), coalesce(btrim(o ->> 'address2'), ''), btrim(o ->> 'town'), coalesce(btrim(o ->> 'county'), ''), the_postcode, make_usual);
  else
    update public.addresses d set name = btrim(o ->> 'name'), address1 = btrim(o ->> 'address1'), address2 = coalesce(btrim(o ->> 'address2'), ''),
      town = btrim(o ->> 'town'), county = coalesce(btrim(o ->> 'county'), ''), postcode = the_postcode, usual = make_usual
    where d.id = the_id and d.user_id = me;
  end if;
  return '{}';
end $$;

create function public.remove_address(the_id bigint) returns jsonb language plpgsql security definer set search_path = '' as $$
declare me uuid := public.account_now();
begin
  if me is null then
    return '{"out": true}';
  end if;
  perform 1 from public.accounts a where a.user_id = me for update;
  delete from public.addresses d where d.id = the_id and d.user_id = me;
  if not exists (select 1 from public.addresses d where d.user_id = me and d.usual) then
    update public.addresses d set usual = true where d.id = (select max(x.id) from public.addresses x where x.user_id = me);
  end if;
  return '{}';
end $$;

/*
  May this be tried once more? It is counted, also when it works.
  login: one visitor with one email address; visitor: all logins of one visitor; email: emails asked for by one visitor; inbox: emails to one address.
*/
create function public.account_try(the_kind text, the_who text) returns boolean language plpgsql security definer set search_path = '' as $$
declare
  most integer := case the_kind when 'login' then 10 when 'visitor' then 40 when 'email' then 10 when 'inbox' then 3 end;
  since timestamptz := now() - case when the_kind in ('login', 'visitor') then interval '15 minutes' else interval '1 hour' end;
begin
  if most is null or the_who is null or length(the_who) not between 16 and 64 then
    return false;
  end if;
  perform pg_advisory_xact_lock(5, hashtext(the_kind || the_who));
  delete from public.account_tries t where t.at < now() - interval '1 day';
  if (select count(*) from public.account_tries t where t.who = the_who and t.kind = the_kind and t.at > since) >= most then
    return false;
  end if;
  insert into public.account_tries (kind, who) values (the_kind, the_who);
  return true;
end $$;

-- 5. Who may run them ---------------------------------------------------------------------------------
revoke execute on function public.new_account(), public.account_now(), public.order_account(), public.account_orders(), public.my_account(), public.my_orders(integer),
  public.my_order(text), public.save_profile(text, text), public.save_address(bigint, jsonb), public.remove_address(bigint), public.account_try(text, text)
  from public, anon, authenticated, service_role;
grant execute on function public.my_account(), public.my_orders(integer), public.my_order(text), public.save_profile(text, text), public.save_address(bigint, jsonb),
  public.remove_address(bigint) to authenticated;
grant execute on function public.account_try(text, text) to anon, authenticated;
