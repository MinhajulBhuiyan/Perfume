-- The same numbers beside the filters as in 0006, but the catalogue is read once instead of once for each filter.
-- With several customers at once the old way was too much work for the database. Changes no data.

/* The choices each filter still has with the other filters on, each with its number of products. f: as in shop_find. */
create or replace function public.shop_facets(f jsonb) returns jsonb language sql stable security invoker as $$
  with p as materialized (
    select s.brand, s.categories, s.families, s.type, s.collections, s.top_notes || s.heart_notes || s.base_notes as notes, z.*,
      -- Which filters does the product pass?
      (not f ? 'brand' or s.brand = f ->> 'brand') as by_brand,
      (not f ? 'category' or (f ->> 'category') = any (s.categories)) as by_category,
      (not f ? 'families' or s.families && array(select jsonb_array_elements_text(f -> 'families'))) as by_family,
      (not f ? 'types' or s.type = any (array(select jsonb_array_elements_text(f -> 'types')))) as by_type,
      (not f ? 'notes' or (s.top_notes || s.heart_notes || s.base_notes) && array(select jsonb_array_elements_text(f -> 'notes'))) as by_note,
      (not f ? 'collections' or s.collections && array(select jsonb_array_elements_text(f -> 'collections'))) as by_collection
    from public.shop_products s
    cross join lateral (
      -- One and the same size has to fit the size, the price and the stock that were asked for.
      select coalesce(bool_or(o.by_ml and o.by_max and o.by_stock), false) as by_size,
        array_agg(distinct o.ml) filter (where o.by_max and o.by_stock) as mls,
        min(o.price) filter (where o.by_ml and o.by_stock) as cheapest,
        coalesce(bool_or(o.by_ml and o.by_max and o.in_stock), false) as in_stock
      from (
        select x.ml, x.price, x.stock is null or x.stock > 0 as in_stock,
          (not f ? 'ml' or x.ml = any (array(select jsonb_array_elements_text(f -> 'ml')::integer))) as by_ml,
          (not f ? 'max' or x.price <= (f ->> 'max')::numeric) as by_max,
          (not f ? 'stock' or x.stock is null or x.stock > 0) as by_stock
        from jsonb_to_recordset(s.sizes) x (ml integer, price numeric, stock integer, discontinued boolean)
        where not x.discontinued
      ) o
    ) z
    where s.listed and (not f ? 'words' or s.search ilike all (array(select jsonb_array_elements_text(f -> 'words'))))
  )
  select jsonb_build_object(
    'brands', (select coalesce(jsonb_agg(jsonb_build_object('name', x.name, 'count', x.n) order by x.name), '[]') from (
      select p.brand as name, count(*) as n from p
      where p.brand <> '' and by_category and by_family and by_type and by_note and by_collection and by_size group by 1) x),
    'categories', (select coalesce(jsonb_agg(jsonb_build_object('name', x.name, 'count', x.n) order by c.position, x.name), '[]') from (
      select v.name, count(*) as n from p cross join lateral unnest(p.categories) v (name)
      where by_brand and by_family and by_type and by_note and by_collection and by_size group by 1) x join public.categories c on c.name = x.name),
    'families', (select coalesce(jsonb_agg(jsonb_build_object('name', x.name, 'count', x.n) order by x.n desc, x.name), '[]') from (
      select v.name, count(*) as n from p cross join lateral unnest(p.families) v (name)
      where by_brand and by_category and by_type and by_note and by_collection and by_size group by 1) x),
    'types', (select coalesce(jsonb_agg(jsonb_build_object('name', x.name, 'count', x.n) order by x.n desc, x.name), '[]') from (
      select p.type as name, count(*) as n from p
      where p.type <> '' and by_brand and by_category and by_family and by_note and by_collection and by_size group by 1) x),
    'notes', (select coalesce(jsonb_agg(jsonb_build_object('name', x.name, 'count', x.n) order by x.n desc, x.name), '[]') from (
      select v.name, count(*) as n from p cross join lateral (select distinct unnest(p.notes)) v (name)
      where by_brand and by_category and by_family and by_type and by_collection and by_size group by 1) x),
    'collections', (select coalesce(jsonb_agg(jsonb_build_object('name', x.name, 'count', x.n, 'description', c.description, 'image', c.image) order by c.position, x.name), '[]') from (
      select v.name, count(*) as n from p cross join lateral unnest(p.collections) v (name)
      where by_brand and by_category and by_family and by_type and by_note and by_size group by 1) x join public.collections c on c.name = x.name),
    'ml', (select coalesce(jsonb_agg(jsonb_build_object('name', x.ml::text, 'count', x.n) order by x.ml), '[]') from (
      select v.ml, count(*) as n from p cross join lateral unnest(p.mls) v (ml)
      where by_brand and by_category and by_family and by_type and by_note and by_collection group by 1) x),
    'max', (select coalesce(jsonb_agg(jsonb_build_object('name', x.m::text, 'count', x.n) order by x.m), '[]') from (
      select m, count(*) as n from unnest(array[10, 20, 30]) m join p on p.cheapest <= m
      where by_brand and by_category and by_family and by_type and by_note and by_collection group by 1) x),
    'stock', (select count(*) from p where p.in_stock and by_brand and by_category and by_family and by_type and by_note and by_collection))
$$;
