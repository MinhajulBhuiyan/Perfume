-- Changing many products at once, imports with an undo, and a history of every stock number. Only adds.
-- Works with the code from before it, and the code works without it. Only the secret key (the panel) may use what is added here.

-- 1. The stock history --------------------------------------------------------------------------------
-- One row each time the number on the shelf changes, whoever changes it. Starts empty: what came before is not known.
create table public.stock_history (
  id bigint generated always as identity primary key,
  size_id bigint not null references public.sizes (id) on delete cascade,
  at timestamptz not null default now(),
  old integer, -- empty: not counted
  new integer,
  why text not null check (why in ('panel', 'order', 'bulk', 'import', 'undo')),
  ref bigint -- the order, or the change below
);
create index stock_history_size on public.stock_history (size_id, id);

/* The database writes it itself, so no change can be missed. Whoever changes stock says why in "app.stock_why". */
create function public.keep_stock_history() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.stock_history (size_id, old, new, why, ref)
  values (new.id, case when tg_op = 'UPDATE' then old.stock end, new.stock,
    coalesce(nullif(current_setting('app.stock_why', true), ''), 'panel'), nullif(current_setting('app.stock_ref', true), '')::bigint);
  return null;
end $$;
create trigger stock_history_new after insert on public.sizes for each row when (new.stock is not null) execute function public.keep_stock_history();
create trigger stock_history after update on public.sizes for each row when (old.stock is distinct from new.stock) execute function public.keep_stock_history();

/* As in 0010, and it now also says that the stock changed for an order. */
create or replace function public.move_order_stock(the_orders bigint[], goal text) returns void language plpgsql security definer set search_path = '' as $$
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

  perform set_config('app.stock_why', 'order', true), set_config('app.stock_ref', case when cardinality(the_orders) = 1 then the_orders[1]::text else '' end, true);
  update public.sizes z set
    reserved = z.reserved + d.reserved,
    stock = z.stock + d.stock -- empty stays empty: not counted
  from (select i.size_id,
          sum(case when goal = 'reserved' then i.qty else 0 end - case when i.stock_state = 'reserved' then i.qty else 0 end) as reserved,
          sum(case when i.stock_state = 'sent' then i.qty else 0 end - case when goal = 'sent' then i.qty else 0 end) as stock
        from public.order_items i where i.order_id = any (the_orders) and i.stock_state <> goal group by i.size_id) d
  where z.id = d.size_id;
  perform set_config('app.stock_why', '', true), set_config('app.stock_ref', '', true);
  update public.order_items i set stock_state = goal where i.order_id = any (the_orders) and i.stock_state <> goal;
end $$;

-- 2. Changes to many products, with what was there before -----------------------------------------------
create table public.changes (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  kind text not null check (kind in ('bulk', 'import')),
  file text not null default '', -- the name of the spreadsheet
  products integer not null,
  items integer not null,
  undone_at timestamptz
);
create table public.change_items (
  id bigint generated always as identity primary key,
  change_id bigint not null references public.changes (id) on delete cascade,
  product_id text not null,
  size_id bigint, -- empty: about the product, not one of its sizes
  name text not null, -- as it was then: the product can be renamed or deleted
  size text not null default '',
  field text not null,
  old jsonb not null,
  new jsonb not null,
  undone boolean, -- empty: no undo yet; false: the undo left it alone, because it changed after this
  check ((size_id is not null) = (field in ('stock', 'price', 'low_stock_limit'))),
  check (field in ('stock', 'price', 'low_stock_limit', 'visible', 'type_id', 'gender', 'main_family_id', 'origin_country_id', 'concentration_id', 'longevity_id',
    'top_notes', 'heart_notes', 'base_notes', 'sillage', 'projection', 'seasons', 'occasions', 'description'))
);
create index change_items_change on public.change_items (change_id, id);

/* What is stored now. "gender" is the shop's category For Him, For Her or Unisex; lists are given as sorted ids. */
create function public.bulk_now(p public.products, s public.sizes, field text) returns jsonb language sql stable set search_path = '' as $$
  select coalesce(case field
    when 'stock' then to_jsonb(s.stock)
    when 'price' then to_jsonb(s.price)
    when 'low_stock_limit' then to_jsonb(s.low_stock_limit)
    when 'visible' then to_jsonb(p.visible)
    when 'type_id' then to_jsonb(p.type_id)
    when 'main_family_id' then to_jsonb(p.main_family_id)
    when 'origin_country_id' then to_jsonb(p.origin_country_id)
    when 'concentration_id' then to_jsonb(p.concentration_id)
    when 'longevity_id' then to_jsonb(p.longevity_id)
    when 'top_notes' then to_jsonb(p.top_notes)
    when 'heart_notes' then to_jsonb(p.heart_notes)
    when 'base_notes' then to_jsonb(p.base_notes)
    when 'sillage' then to_jsonb(p.sillage)
    when 'projection' then to_jsonb(p.projection)
    when 'description' then to_jsonb(p.description)
    when 'gender' then (select jsonb_agg(c.id order by c.id) from public.product_categories x join public.categories c on c.id = x.category_id
                        where x.product_id = p.id and c.name in ('For Him', 'For Her', 'Unisex'))
    when 'seasons' then (select jsonb_agg(x.season_id order by x.season_id) from public.product_seasons x where x.product_id = p.id)
    when 'occasions' then (select jsonb_agg(x.occasion_id order by x.occasion_id) from public.product_occasions x where x.product_id = p.id)
  end, case when field in ('gender', 'seasons', 'occasions') then '[]' else 'null' end::jsonb)
$$;

/* Can this value be stored with the rest of the product as it is now? */
create function public.bulk_fits(p public.products, s public.sizes, field text, val jsonb) returns boolean language sql stable set search_path = '' as $$
  select coalesce(case field
    when 'stock' then val = 'null' or (val #>> '{}')::integer between 0 and 100000
    when 'low_stock_limit' then val = 'null' or (val #>> '{}')::integer between 0 and 100000
    when 'price' then (val #>> '{}')::numeric > 0 and scale(trim_scale((val #>> '{}')::numeric)) <= 2 and (val #>> '{}')::numeric <= 10000 and (s.sale_price is null or s.sale_price < (val #>> '{}')::numeric)
    when 'visible' then jsonb_typeof(val) = 'boolean'
    when 'type_id' then val = 'null' or exists (select 1 from public.product_types x where x.id = (val #>> '{}')::bigint)
    when 'concentration_id' then val = 'null' or exists (select 1 from public.concentrations x where x.id = (val #>> '{}')::bigint)
    when 'longevity_id' then val = 'null' or exists (select 1 from public.longevities x where x.id = (val #>> '{}')::bigint)
    when 'main_family_id' then case when val = 'null' then p.second_family_id is null
      else p.second_family_id is distinct from (val #>> '{}')::bigint and exists (select 1 from public.families x where x.id = (val #>> '{}')::bigint) end
    when 'origin_country_id' then p.origin_city_id is null and (val = 'null' or exists (select 1 from public.countries x where x.id = (val #>> '{}')::bigint))
    when 'gender' then not exists (select 1 from jsonb_array_elements_text(val) v where not exists (
      select 1 from public.categories x where x.id = v::bigint and x.name in ('For Him', 'For Her', 'Unisex')))
    when 'seasons' then not exists (select 1 from jsonb_array_elements_text(val) v where not exists (select 1 from public.seasons x where x.id = v::bigint))
    when 'occasions' then not exists (select 1 from jsonb_array_elements_text(val) v where not exists (select 1 from public.occasions x where x.id = v::bigint))
    when 'sillage' then length(val #>> '{}') <= 100
    when 'projection' then length(val #>> '{}') <= 100
    when 'description' then length(val #>> '{}') <= 2000
    else jsonb_array_length(val) <= 8 and not exists (select 1 from jsonb_array_elements_text(val) v where not exists (select 1 from public.notes x where x.name = v)) -- notes
  end, false)
$$;

/* Writes the new values of a change, or the old ones again. Called only by the two functions below. */
create function public.write_change(the_change bigint, back boolean) returns void language plpgsql security definer set search_path = '' as $$
declare
  link record;
begin
  perform set_config('app.stock_why', case when back then 'undo' else (select c.kind from public.changes c where c.id = the_change) end, true),
          set_config('app.stock_ref', the_change::text, true);
  update public.sizes s set
    stock = case when x.v ? 'stock' then (x.v ->> 'stock')::integer else s.stock end,
    price = case when x.v ? 'price' then (x.v ->> 'price')::numeric else s.price end,
    low_stock_limit = case when x.v ? 'low_stock_limit' then (x.v ->> 'low_stock_limit')::integer else s.low_stock_limit end
  from (select i.size_id, jsonb_object_agg(i.field, case when back then i.old else i.new end) as v from public.change_items i
        where i.change_id = the_change and i.size_id is not null and (not back or i.undone) group by 1) x
  where s.id = x.size_id;
  perform set_config('app.stock_why', '', true), set_config('app.stock_ref', '', true);

  update public.products p set
    visible = case when x.v ? 'visible' then (x.v ->> 'visible')::boolean else p.visible end,
    type_id = case when x.v ? 'type_id' then (x.v ->> 'type_id')::bigint else p.type_id end,
    main_family_id = case when x.v ? 'main_family_id' then (x.v ->> 'main_family_id')::bigint else p.main_family_id end,
    origin_country_id = case when x.v ? 'origin_country_id' then (x.v ->> 'origin_country_id')::bigint else p.origin_country_id end,
    concentration_id = case when x.v ? 'concentration_id' then (x.v ->> 'concentration_id')::bigint else p.concentration_id end,
    longevity_id = case when x.v ? 'longevity_id' then (x.v ->> 'longevity_id')::bigint else p.longevity_id end,
    top_notes = case when x.v ? 'top_notes' then array(select jsonb_array_elements_text(x.v -> 'top_notes')) else p.top_notes end,
    heart_notes = case when x.v ? 'heart_notes' then array(select jsonb_array_elements_text(x.v -> 'heart_notes')) else p.heart_notes end,
    base_notes = case when x.v ? 'base_notes' then array(select jsonb_array_elements_text(x.v -> 'base_notes')) else p.base_notes end,
    sillage = coalesce(x.v ->> 'sillage', p.sillage),
    projection = coalesce(x.v ->> 'projection', p.projection),
    description = coalesce(x.v ->> 'description', p.description)
  from (select i.product_id, jsonb_object_agg(i.field, case when back then i.old else i.new end) as v from public.change_items i
        where i.change_id = the_change and i.size_id is null and i.field not in ('gender', 'seasons', 'occasions') and (not back or i.undone) group by 1) x
  where p.id = x.product_id;

  for link in select * from (values ('gender', 'product_categories', 'category_id'), ('seasons', 'product_seasons', 'season_id'), ('occasions', 'product_occasions', 'occasion_id')) v (field, tab, col) loop
    -- Of the categories, only those that say who it is for: "Mini" stays.
    execute format('delete from public.%1$I x using public.change_items i where i.change_id = $1 and i.field = $2 and (not $3 or i.undone) and x.product_id = i.product_id
      and not (case when $3 then i.old else i.new end) @> to_jsonb(x.%2$I) %3$s', link.tab, link.col,
      case when link.field = 'gender' then 'and x.category_id in (select c.id from public.categories c where c.name in (''For Him'', ''For Her'', ''Unisex''))' else '' end) using the_change, link.field, back;
    execute format('insert into public.%1$I (product_id, %2$I) select i.product_id, v::bigint from public.change_items i
      cross join lateral jsonb_array_elements_text(case when $3 then i.old else i.new end) v
      where i.change_id = $1 and i.field = $2 and (not $3 or i.undone) on conflict do nothing', link.tab, link.col) using the_change, link.field, back;
  end loop;
  update public.products p set gender_id = ( -- the same rule as in the product form
    select case when count(*) = 1 then min(g.id) end from public.product_categories pc
    join public.categories c on c.id = pc.category_id
    join public.genders g on g.name = case c.name when 'For Him' then 'Men' when 'For Her' then 'Women' else c.name end
    where pc.product_id = p.id)
  where p.id in (select i.product_id from public.change_items i where i.change_id = the_change and i.field = 'gender' and (not back or i.undone));
end $$;

/* The products and sizes of a change, kept still until it is done. In a fixed order, so that it never waits in a circle with an order. */
create function public.lock_change(the_change bigint) returns void language plpgsql security definer set search_path = '' as $$
begin
  perform 1 from public.products p where p.id in (select i.product_id from public.change_items i where i.change_id = the_change) order by p.id for update;
  perform 1 from public.sizes s where s.id in (select i.size_id from public.change_items i where i.change_id = the_change) order by s.id for update;
end $$;

/*
  Saves many changes: all of them or nothing. Gives the number of the change. May take longer than the usual 8 seconds: Supabase reads that limit from here.
  items: [{ p: product, s: size or null, f: field, old: what the owner saw, new: the new value }]
*/
create function public.save_changes(the_kind text, the_file text, items jsonb) returns bigint language plpgsql security definer set search_path = '' set statement_timeout = '40s' as $$
declare
  the_change bigint;
  bad record;
begin
  insert into public.changes (kind, file, products, items)
  select the_kind, left(the_file, 200), count(distinct x ->> 'p'), count(*) from jsonb_array_elements(items) x returning id into the_change;
  insert into public.change_items (change_id, product_id, size_id, name, size, field, old, new)
  select the_change, x ->> 'p', (x ->> 's')::bigint, coalesce(p.name, ''), coalesce(case when s.units > 1 then s.units || ' × ' else '' end || s.ml || ' ml', ''), x ->> 'f', x -> 'old', x -> 'new'
  from jsonb_array_elements(items) with ordinality a (x, n)
  left join public.products p on p.id = x ->> 'p' left join public.sizes s on s.id = (x ->> 's')::bigint order by a.n;
  if not found then
    raise exception 'There is nothing to save.';
  end if;
  perform public.lock_change(the_change);

  select i.name, i.size, i.field into bad from public.change_items i
  left join public.products p on p.id = i.product_id left join public.sizes s on s.id = i.size_id and s.product_id = i.product_id
  where i.change_id = the_change and (p.id is null or (i.size_id is not null and s.id is null) or public.bulk_now(p, s, i.field) <> i.old) limit 1;
  if found then
    raise exception '% changed in the meantime. Nothing was saved. Check the changes again.', coalesce(nullif(bad.name, ''), 'A product');
  end if;
  select i.name, i.size, i.field into bad from public.change_items i
  join public.products p on p.id = i.product_id left join public.sizes s on s.id = i.size_id
  where i.change_id = the_change and not public.bulk_fits(p, s, i.field, i.new) limit 1;
  if found then
    raise exception 'A value for % cannot be stored. Nothing was saved. Check the changes again.', bad.name;
  end if;
  perform public.write_change(the_change, false);
  return the_change;
end $$;

/* Puts the old values back, but only where the new one is still there. Gives how many were put back and how many were left alone. */
create function public.undo_change(the_change bigint) returns jsonb language plpgsql security definer set search_path = '' set statement_timeout = '40s' as $$
begin
  perform 1 from public.changes c where c.id = the_change and c.undone_at is null for update;
  if not found then
    raise exception 'This change was already undone, or is not in the history.';
  end if;
  perform public.lock_change(the_change);
  update public.change_items i set undone = coalesce((
    select public.bulk_now(p, s, i.field) = i.new and public.bulk_fits(p, s, i.field, i.old)
      -- Bottles that are kept for an order stay on the shelf.
      and (i.field <> 'stock' or s.reserved = 0 or coalesce((i.old #>> '{}')::integer, 0) >= s.reserved)
    from public.products p left join public.sizes s on s.id = i.size_id and s.product_id = p.id
    where p.id = i.product_id and (i.size_id is null or s.id is not null)), false)
  where i.change_id = the_change;
  perform public.write_change(the_change, true);
  update public.changes c set undone_at = now() where c.id = the_change;
  return (select jsonb_build_object('back', count(*) filter (where i.undone), 'left', count(*) filter (where not i.undone)) from public.change_items i where i.change_id = the_change);
end $$;

-- 3. What the panel reads -------------------------------------------------------------------------------
-- One row for each size, with the details of its product. missing: what is not filled in. Never the cost price or supplier.
create view public.bulk_sizes with (security_invoker = true) as
select x.*, array_remove(array[
    case when x.stock is null and not x.discontinued then 'stock' end,
    case when x.image = '' then 'picture' end,
    case when x.description = '' then 'description' end,
    case when cardinality(x.top_notes) + cardinality(x.heart_notes) + cardinality(x.base_notes) = 0 then 'notes' end,
    case when x.type_id is null then 'type_id' end,
    case when x.gender = '[]' then 'gender' end,
    case when x.main_family_id is null then 'main_family_id' end,
    case when x.origin_country_id is null then 'origin_country_id' end,
    case when x.concentration_id is null then 'concentration_id' end,
    case when x.longevity_id is null then 'longevity_id' end,
    case when x.sillage = '' then 'sillage' end,
    case when x.projection = '' then 'projection' end,
    case when x.seasons = '[]' then 'seasons' end,
    case when x.occasions = '[]' then 'occasions' end], null) as missing
from (
  select s.id, s.product_id, p.name, coalesce(b.name, '') as brand, p.image, s.ml, s.units, s.price, s.sale_price, s.stock, s.reserved, s.low_stock_limit, s.discontinued,
    p.visible, p.type_id, p.main_family_id, p.second_family_id, p.origin_country_id, p.origin_city_id, p.concentration_id, p.longevity_id,
    p.top_notes, p.heart_notes, p.base_notes, p.sillage, p.projection, p.description,
    public.bulk_now(p, s, 'gender') as gender, public.bulk_now(p, s, 'seasons') as seasons, public.bulk_now(p, s, 'occasions') as occasions,
    concat_ws(' ', p.name, b.name, s.sku, s.barcode) as search
  from public.sizes s join public.products p on p.id = s.product_id left join public.brands b on b.id = p.brand_id) x;

/* How many products and sizes have each thing missing. */
create function public.missing_counts() returns jsonb language sql stable security invoker set search_path = '' as $$
  with b as materialized (select x.product_id, x.missing from public.bulk_sizes x)
  select jsonb_build_object('products', (select count(distinct b.product_id) from b), 'sizes', (select count(*) from b),
    'missing', coalesce((select jsonb_object_agg(m.what, jsonb_build_object('products', m.products, 'sizes', m.sizes)) from (
      select w as what, count(distinct b.product_id) as products, count(*) as sizes from b cross join lateral unnest(b.missing) w group by w) m), '{}'))
$$;

/* Every name that can be filled in. old: names from before a renaming or a merge, which still find their item. */
create function public.bulk_lists() returns jsonb language sql stable security invoker set search_path = '' as $$
  select jsonb_build_object(
    'type_id', (select coalesce(jsonb_agg(jsonb_build_object('id', x.id, 'name', x.name) order by x.position, x.name), '[]') from public.product_types x),
    'gender', (select coalesce(jsonb_agg(jsonb_build_object('id', x.id, 'name', case x.name when 'For Him' then 'Men' when 'For Her' then 'Women' else x.name end) order by x.position, x.name), '[]')
               from public.categories x where x.name in ('For Him', 'For Her', 'Unisex')),
    'main_family_id', (select coalesce(jsonb_agg(jsonb_build_object('id', x.id, 'name', x.name) order by x.position, x.name), '[]') from public.families x),
    'origin_country_id', (select coalesce(jsonb_agg(jsonb_build_object('id', x.id, 'name', x.name) order by x.name), '[]') from public.countries x),
    'concentration_id', (select coalesce(jsonb_agg(jsonb_build_object('id', x.id, 'name', x.name) order by x.position, x.name), '[]') from public.concentrations x),
    'longevity_id', (select coalesce(jsonb_agg(jsonb_build_object('id', x.id, 'name', x.name) order by x.position, x.name), '[]') from public.longevities x),
    'seasons', (select coalesce(jsonb_agg(jsonb_build_object('id', x.id, 'name', x.name) order by x.position, x.name), '[]') from public.seasons x),
    'occasions', (select coalesce(jsonb_agg(jsonb_build_object('id', x.id, 'name', x.name) order by x.position, x.name), '[]') from public.occasions x),
    'notes', (select coalesce(jsonb_agg(jsonb_build_object('id', x.id, 'name', x.name) order by x.name), '[]') from public.notes x),
    'brands', (select coalesce(jsonb_agg(x.name order by x.name), '[]') from public.brands x),
    'old', (select coalesce(jsonb_agg(jsonb_build_object('list', o.list, 'name', o.name, 'id', o.item_id)), '[]') from public.old_names o where o.list in ('families', 'notes', 'product_types')))
$$;

-- 4. Who may do what --------------------------------------------------------------------------------------
do $$ declare t text; begin
  foreach t in array array['stock_history', 'changes', 'change_items'] loop
    execute format('alter table public.%I enable row level security', t); -- and no rule at all: nobody but the panel
    execute format('revoke all on public.%I from public, anon, authenticated, service_role', t);
    execute format('grant select on public.%I to service_role', t); -- even the panel cannot rewrite the history
  end loop;
end $$;
revoke all on public.bulk_sizes from public, anon, authenticated;
grant select on public.bulk_sizes to service_role;
revoke execute on function public.keep_stock_history(), public.bulk_now(public.products, public.sizes, text), public.bulk_fits(public.products, public.sizes, text, jsonb), public.write_change(bigint, boolean),
  public.lock_change(bigint), public.save_changes(text, text, jsonb), public.undo_change(bigint), public.missing_counts(), public.bulk_lists() from public, anon, authenticated, service_role;
grant execute on function public.bulk_now(public.products, public.sizes, text), public.save_changes(text, text, jsonb), public.undo_change(bigint), public.missing_counts(), public.bulk_lists() to service_role;
