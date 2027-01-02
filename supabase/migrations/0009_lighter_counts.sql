-- The same numbers beside the filters as in 0008, with less work: the sizes are read directly, not packed into a list and unpacked again.
-- Changes no data.

/* The choices each filter still has with the other filters on, each with its number of products. f: as in shop_find. */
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
        from (select i.ml, coalesce(i.sale_price, i.price) as price, i.available as stock from public.sizes i where i.product_id = s.id and i.active and not i.discontinued) x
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
