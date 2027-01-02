-- What the new front of the shop needs. Only adds: the code from before it does not notice, and the new code works without it.
-- NOT ON THE LIVE DATABASE YET. It grows with each part of the redesign and goes live once, when all parts are done.

-- Part 1: the offer bar and the trust strip, in one row of public.site with part 'top'.
alter table public.site drop constraint if exists site_part_check;
alter table public.site add constraint site_part_check check (part in ('business', 'home', 'top', 'popup'));

-- Part 2: the slider, the tabs, the adverts and the round pictures of the home page. Their texts and pictures are in the row 'home'.
alter table public.banners add column if not exists label text not null default ''; -- small words above the heading

/*
  As in 0014, with 'top' and 'popup', and with every banner that is on today, for the slider. 'banner' stays for the code from before.
  The rules of 0014 decide which banners the public can read, and a rule in part 4 decides it for the popup.
*/
create or replace function public.shop_site() returns jsonb language sql stable security invoker set search_path = '' as $$
  select jsonb_build_object(
    'business', coalesce((select s.content from public.site s where s.part = 'business'), '{}'),
    'home', coalesce((select s.content from public.site s where s.part = 'home'), '{}'),
    'top', coalesce((select s.content from public.site s where s.part = 'top'), '{}'),
    'popup', coalesce((select s.content from public.site s where s.part = 'popup'), '{}'),
    'collection', (select c.name from public.collections c join public.site s on s.part = 'home' and s.content ->> 'featured_collection' = c.id::text),
    'pages', coalesce((select jsonb_agg(jsonb_build_object('slug', p.slug, 'title', p.title)) from public.pages p), '[]'),
    'banner', (select to_jsonb(b) - array['active', 'starts_on', 'ends_on', 'position'] from public.banners b order by b.position, b.id limit 1),
    'banners', coalesce((select jsonb_agg(to_jsonb(b) - array['active', 'starts_on', 'ends_on', 'position'] order by b.position, b.id)
      from (select * from public.banners x order by x.position, x.id limit 6) b), '[]'))
$$;

/* What is on sale now, newest first. Only a size that can be bought counts. A sale price is always lower than the price: a rule of the table. */
create or replace function public.shop_sale() returns jsonb language sql stable security invoker set search_path = '' as $$
  select coalesce(jsonb_agg(s.id order by s.added_order desc, s.id), '[]') from public.shop_products s
  where s.listed and exists (select 1 from jsonb_to_recordset(s.sizes) z (was numeric, discontinued boolean) where z.was is not null and not z.discontinued)
$$;

/*
  The products that sold most in paid orders of the last 90 days, the most bottles or packs first. An order that was cancelled,
  returned or refunded does not count. The public learns only which products and in what order: no numbers and nothing of an order.
*/
create or replace function public.shop_best() returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(x.product_id order by x.sold desc, x.product_id), '[]') from (
    select i.product_id, sum(i.qty) as sold from public.order_items i join public.orders o on o.id = i.order_id
    where i.product_id is not null and o.paid_at > now() - interval '90 days' and o.status in ('Paid', 'Processing', 'Shipped', 'Delivered')
    group by i.product_id order by 2 desc, 1 limit 24) x
$$;
revoke execute on function public.shop_sale(), public.shop_best() from public, anon, authenticated;
grant execute on function public.shop_sale(), public.shop_best() to anon, authenticated, service_role;

-- Part 3: the Sale page, and the sale price in Bulk edit and in the spreadsheet.
/* As in 0008, and now also f.sale: only products with a size that is on sale. That same size has to fit the size, price and stock that were asked for. */
create or replace function public.shop_find(f jsonb, skip text default '') returns setof public.shop_products language sql stable security invoker as $$
  select s.* from public.shop_products s
  where (case when f ? 'slugs' then s.slug in (select pg_catalog.jsonb_array_elements_text(f -> 'slugs')) else s.listed end)
    and (not f ? 'words' or s.search ilike all (array(select pg_catalog.jsonb_array_elements_text(f -> 'words'))))
    and (not f ? 'brand' or skip = 'brand' or s.brand = f ->> 'brand')
    and (not f ? 'category' or skip = 'category' or (f ->> 'category') = any (s.categories))
    and (not f ? 'families' or skip = 'families' or s.families && array(select pg_catalog.jsonb_array_elements_text(f -> 'families')))
    and (not f ? 'types' or skip = 'types' or s.type in (select pg_catalog.jsonb_array_elements_text(f -> 'types')))
    and (not f ? 'notes' or skip = 'notes' or (s.top_notes || s.heart_notes || s.base_notes) && array(select pg_catalog.jsonb_array_elements_text(f -> 'notes')))
    and (not f ? 'collections' or skip = 'collections' or s.collections && array(select pg_catalog.jsonb_array_elements_text(f -> 'collections')))
    and (not f ? 'countries' or s.country in (select pg_catalog.jsonb_array_elements_text(f -> 'countries')))
    and (not f ? 'regions' or s.region in (select pg_catalog.jsonb_array_elements_text(f -> 'regions')))
    and (not f ? 'concentrations' or s.concentration in (select pg_catalog.jsonb_array_elements_text(f -> 'concentrations')))
    and (not f ? 'seasons' or s.seasons && array(select pg_catalog.jsonb_array_elements_text(f -> 'seasons')))
    and (not f ? 'occasions' or s.occasions && array(select pg_catalog.jsonb_array_elements_text(f -> 'occasions')))
    -- Every word: anywhere in the name, brand, place, family or notes, or at the start of a word in the description.
    and (not f ? 'find' or not exists (select 1 from pg_catalog.jsonb_array_elements_text(f -> 'find') w
      where position(w in s.search_main) = 0 and position(' ' || w in s.search_text) = 0))
    and (not f ? 'has_family' or s.family <> '')
    and (not f ? 'recommended' or s.recommended)
    and (not f ? 'exclude' or s.slug <> f ->> 'exclude')
    -- One and the same size has to fit the size, the price and the stock that were asked for.
    and (not f ?| array['ml', 'max', 'stock', 'sale'] or exists (
      select 1 from pg_catalog.jsonb_to_recordset(s.sizes) z (ml integer, price numeric, was numeric, stock integer, discontinued boolean)
      where not z.discontinued
        and (not f ? 'sale' or z.was is not null)
        and (not f ? 'ml' or skip = 'ml' or z.ml in (select pg_catalog.jsonb_array_elements_text(f -> 'ml')::integer))
        and (not f ? 'max' or skip = 'max' or z.price <= (f ->> 'max')::numeric)
        and (not f ? 'stock' or skip = 'stock' or z.stock is null or z.stock > 0)))
$$;

/* As in 0009, and now also f.sale: only products and sizes that are on sale count. */
create or replace function public.shop_facets(f jsonb) returns jsonb language sql stable security invoker as $$
  with p as materialized (
    select s.brand, s.categories, s.families, s.type, s.collections, s.country, s.region, s.concentration, s.seasons, s.occasions,
      s.top_notes || s.heart_notes || s.base_notes as notes, z.mls, z.cheapest, z.in_stock,
      -- The filters that the product does not pass. It counts for a choice when only that choice's own filter is in the way.
      array_remove(array[
        case when f ? 'brand' and s.brand <> f ->> 'brand' then 'brand' end,
        case when f ? 'category' and not (f ->> 'category') = any (s.categories) then 'category' end,
        case when f ? 'families' and not s.families && array(select jsonb_array_elements_text(f -> 'families')) then 'family' end,
        case when f ? 'types' and not s.type = any (array(select jsonb_array_elements_text(f -> 'types'))) then 'type' end,
        case when f ? 'notes' and not (s.top_notes || s.heart_notes || s.base_notes) && array(select jsonb_array_elements_text(f -> 'notes')) then 'note' end,
        case when f ? 'collections' and not s.collections && array(select jsonb_array_elements_text(f -> 'collections')) then 'collection' end,
        case when f ? 'countries' and not s.country = any (array(select jsonb_array_elements_text(f -> 'countries'))) then 'country' end,
        case when f ? 'regions' and not s.region = any (array(select jsonb_array_elements_text(f -> 'regions'))) then 'region' end,
        case when f ? 'concentrations' and not s.concentration = any (array(select jsonb_array_elements_text(f -> 'concentrations'))) then 'concentration' end,
        case when f ? 'seasons' and not s.seasons && array(select jsonb_array_elements_text(f -> 'seasons')) then 'season' end,
        case when f ? 'occasions' and not s.occasions && array(select jsonb_array_elements_text(f -> 'occasions')) then 'occasion' end,
        case when not z.by_size then 'size' end
      ], null) as failed
    from public.shop_products s
    cross join lateral (
      -- One and the same size has to fit the size, the price and the stock that were asked for.
      select count(*) > 0 as listed, coalesce(bool_or(o.by_ml and o.by_max and o.by_stock), false) as by_size,
        array_agg(distinct o.ml) filter (where o.by_max and o.by_stock) as mls,
        min(o.price) filter (where o.by_ml and o.by_stock) as cheapest,
        coalesce(bool_or(o.by_ml and o.by_max and o.in_stock), false) as in_stock
      from (
        select x.ml, x.price, x.stock is null or x.stock > 0 as in_stock,
          (not f ? 'ml' or x.ml = any (array(select jsonb_array_elements_text(f -> 'ml')::integer))) as by_ml,
          (not f ? 'max' or x.price <= (f ->> 'max')::numeric) as by_max,
          (not f ? 'stock' or x.stock is null or x.stock > 0) as by_stock
        from (select i.ml, coalesce(i.sale_price, i.price) as price, i.available as stock from public.sizes i where i.product_id = s.id and i.active and not i.discontinued and (not f ? 'sale' or i.sale_price is not null)) x
      ) o
    ) z
    where z.listed and (not f ? 'words' or s.search ilike all (array(select jsonb_array_elements_text(f -> 'words'))))
      and (not f ? 'find' or not exists (select 1 from jsonb_array_elements_text(f -> 'find') w
        where position(w in s.search_main) = 0 and position(' ' || w in s.search_text) = 0))
  )
  select jsonb_build_object(
    'brands', (select coalesce(jsonb_agg(jsonb_build_object('name', x.name, 'count', x.n) order by x.name), '[]') from (
      select p.brand as name, count(*) as n from p where p.brand <> '' and failed <@ '{brand}' group by 1) x),
    'categories', (select coalesce(jsonb_agg(jsonb_build_object('name', x.name, 'count', x.n) order by c.position, x.name), '[]') from (
      select v.name, count(*) as n from p cross join lateral unnest(p.categories) v (name) where failed <@ '{category}' group by 1) x join public.categories c on c.name = x.name),
    'families', (select coalesce(jsonb_agg(jsonb_build_object('name', x.name, 'count', x.n) order by x.n desc, x.name), '[]') from (
      select v.name, count(*) as n from p cross join lateral unnest(p.families) v (name) where failed <@ '{family}' group by 1) x),
    'types', (select coalesce(jsonb_agg(jsonb_build_object('name', x.name, 'count', x.n) order by x.n desc, x.name), '[]') from (
      select p.type as name, count(*) as n from p where p.type <> '' and failed <@ '{type}' group by 1) x),
    'notes', (select coalesce(jsonb_agg(jsonb_build_object('name', x.name, 'count', x.n) order by x.n desc, x.name), '[]') from (
      select v.name, count(*) as n from p cross join lateral (select distinct unnest(p.notes)) v (name) where failed <@ '{note}' group by 1) x),
    'countries', (select coalesce(jsonb_agg(jsonb_build_object('name', x.name, 'count', x.n) order by x.name), '[]') from (
      select p.country as name, count(*) as n from p where p.country <> '' and failed <@ '{country}' group by 1) x),
    'regions', (select coalesce(jsonb_agg(jsonb_build_object('name', x.name, 'count', x.n) order by x.name), '[]') from (
      select p.region as name, count(*) as n from p where p.region <> '' and failed <@ '{region}' group by 1) x),
    'concentrations', (select coalesce(jsonb_agg(jsonb_build_object('name', x.name, 'count', x.n) order by c.position, x.name), '[]') from (
      select p.concentration as name, count(*) as n from p where p.concentration <> '' and failed <@ '{concentration}' group by 1) x join public.concentrations c on c.name = x.name),
    'seasons', (select coalesce(jsonb_agg(jsonb_build_object('name', x.name, 'count', x.n) order by c.position, x.name), '[]') from (
      select v.name, count(*) as n from p cross join lateral unnest(p.seasons) v (name) where failed <@ '{season}' group by 1) x join public.seasons c on c.name = x.name),
    'occasions', (select coalesce(jsonb_agg(jsonb_build_object('name', x.name, 'count', x.n) order by c.position, x.name), '[]') from (
      select v.name, count(*) as n from p cross join lateral unnest(p.occasions) v (name) where failed <@ '{occasion}' group by 1) x join public.occasions c on c.name = x.name),
    'collections', (select coalesce(jsonb_agg(jsonb_build_object('name', x.name, 'count', x.n, 'description', c.description, 'image', c.image) order by c.position, x.name), '[]') from (
      select v.name, count(*) as n from p cross join lateral unnest(p.collections) v (name) where failed <@ '{collection}' group by 1) x join public.collections c on c.name = x.name),
    'ml', (select coalesce(jsonb_agg(jsonb_build_object('name', x.ml::text, 'count', x.n) order by x.ml), '[]') from (
      select v.ml, count(*) as n from p cross join lateral unnest(p.mls) v (ml) where failed <@ '{size}' group by 1) x),
    'max', (select coalesce(jsonb_agg(jsonb_build_object('name', x.m::text, 'count', x.n) order by x.m), '[]') from (
      select m, count(*) as n from unnest(array[10, 20, 30]) m join p on p.cheapest <= m where failed <@ '{size}' group by 1) x),
    'stock', (select count(*) from p where p.in_stock and failed <@ '{size}'))
$$;

alter table public.change_items drop constraint if exists change_items_check, drop constraint if exists change_items_field_check;
alter table public.change_items add constraint change_items_check check ((size_id is not null) = (field in ('stock', 'price', 'sale_price', 'low_stock_limit'))),
  add constraint change_items_field_check check (field in ('stock', 'price', 'sale_price', 'low_stock_limit', 'visible', 'type_id', 'gender', 'main_family_id', 'origin_country_id', 'concentration_id',
    'longevity_id', 'top_notes', 'heart_notes', 'base_notes', 'sillage', 'projection', 'seasons', 'occasions', 'description'));

/* These three as in 0015, and now also the sale price. Empty: no sale. That it is below the price is a rule of the table. */
create or replace function public.bulk_now(p public.products, s public.sizes, field text) returns jsonb language sql stable set search_path = '' as $$
  select coalesce(case field
    when 'stock' then to_jsonb(s.stock)
    when 'price' then to_jsonb(s.price)
    when 'sale_price' then to_jsonb(s.sale_price)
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

create or replace function public.bulk_fits(p public.products, s public.sizes, field text, val jsonb) returns boolean language sql stable set search_path = '' as $$
  select coalesce(case field
    when 'stock' then val = 'null' or (val #>> '{}')::integer between 0 and 100000
    when 'low_stock_limit' then val = 'null' or (val #>> '{}')::integer between 0 and 100000
    when 'price' then (val #>> '{}')::numeric > 0 and scale(trim_scale((val #>> '{}')::numeric)) <= 2 and (val #>> '{}')::numeric <= 10000
    when 'sale_price' then val = 'null' or (val #>> '{}')::numeric > 0 and scale(trim_scale((val #>> '{}')::numeric)) <= 2 and (val #>> '{}')::numeric <= 10000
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

create or replace function public.write_change(the_change bigint, back boolean) returns void language plpgsql security definer set search_path = '' as $$
declare
  link record;
begin
  -- A sale price stays below the price. An undo leaves both alone when putting them back would break that.
  if back then
    update public.change_items i set undone = false from public.sizes s
    where i.change_id = the_change and i.undone and i.field in ('price', 'sale_price') and s.id = i.size_id
      and coalesce((select (x.old #>> '{}')::numeric from public.change_items x where x.change_id = the_change and x.size_id = s.id and x.field = 'price' and x.undone), s.price)
        <= (case when exists (select 1 from public.change_items x where x.change_id = the_change and x.size_id = s.id and x.field = 'sale_price' and x.undone)
          then (select (x.old #>> '{}')::numeric from public.change_items x where x.change_id = the_change and x.size_id = s.id and x.field = 'sale_price') else s.sale_price end);
  end if;
  perform set_config('app.stock_why', case when back then 'undo' else (select c.kind from public.changes c where c.id = the_change) end, true),
          set_config('app.stock_ref', the_change::text, true);
  update public.sizes s set
    stock = case when x.v ? 'stock' then (x.v ->> 'stock')::integer else s.stock end,
    price = case when x.v ? 'price' then (x.v ->> 'price')::numeric else s.price end,
    sale_price = case when x.v ? 'sale_price' then (x.v ->> 'sale_price')::numeric else s.sale_price end,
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

-- Part 4: the popup, in the row 'popup' of public.site. As with a banner, the public can read it only while it is on and on its days, in UK time.
-- The days are kept as text, such as 2027-01-02, so they are compared as text: a wrong one can never stop the rest of the site.
alter policy "read all" on public.site using (part <> 'popup' or (content ->> 'popup_on' = 'yes'
  and coalesce(content ->> 'starts_on', '') <= to_char(now() at time zone 'Europe/London', 'YYYY-MM-DD')
  and coalesce(content ->> 'ends_on', '9999') >= to_char(now() at time zone 'Europe/London', 'YYYY-MM-DD')));

/* As in 0016, and what fits in one parcel also while checkout is closed: the lists say "Too large to send" then too. */
create or replace function public.shop_checkout() returns jsonb language sql stable security definer set search_path = '' as $$
  select case when s.checkout_open and m.methods is not null
    then jsonb_build_object('open', true, 'methods', m.methods, 'hold_minutes', s.hold_minutes, 'vat_rate', case when s.vat_on then s.vat_rate end,
      'max_ml', s.max_ml, 'max_bottles', s.max_bottles)
    else jsonb_build_object('open', false, 'max_ml', s.max_ml, 'max_bottles', s.max_bottles) end || jsonb_build_object('accounts', s.accounts_open, 'google', s.google_open)
  from public.shop_settings s, (
    select jsonb_agg(jsonb_build_object('id', d.id, 'name', d.name, 'note', d.note, 'price', d.price, 'free_over', d.free_over) order by d.position, d.id) as methods
    from public.delivery_methods d where d.active) m
$$;
