-- What the shop may read, and its filters. Removes no data.

-- What is left to sell: the stock without what is reserved for orders. Empty: in stock, not counted.
alter table public.sizes add column available integer generated always as (case when stock is null then null else greatest(stock - reserved, 0) end) stored;

-- 1. Only these columns are open to the public. SKU, barcode, batch, tax, stock limits and the supplier's product id are not.
-- A column that is added later stays closed until it is named here.
revoke select on public.products, public.sizes from anon, authenticated;
grant select (id, slug, name, tagline, description, top_notes, heart_notes, base_notes, how_to_wear, image, notes_image, photos, visible, publish_at,
  best_seller, added_order, brand_id, type_id, main_family_id, second_family_id, highlights, video_url, featured, new_arrival, popular, recommended,
  origin_country_id, origin_city_id, made_in_country_id, made_in_city_id, heritage, cultural_background, style, origin_story, regional_characteristics,
  scent_profile, character, dominant_scent, intensity, warm_fresh, sweet_dry, light_heavy, day_night, concentration_id, longevity_id, strength, sillage,
  projection, alcohol_content, alcohol_free, natural_synthetic, ingredients, packaging, story, inspiration, scent_journey, why_special, pairings,
  story_images, seo_title, meta_description, keywords, social_image, canonical_url) on public.products to anon, authenticated;
grant select (id, product_id, ml, units, price, sale_price, available, backorder, discontinued, active, image, weight_g) on public.sizes to anon, authenticated;

-- A size that is switched off, or of a product that is not published yet, is closed too. (The rule on products applies inside.)
drop policy "read sizes of visible products" on public.sizes;
create policy "read sizes of published products" on public.sizes for select to anon, authenticated
  using (active and exists (select 1 from public.products p where p.id = product_id));

revoke all on public.product_list from anon, authenticated; -- for the panel only from now on
drop view public.brand_list, public.category_list; -- the shop uses the views below

-- 2. The shop's products -----------------------------------------------------------------------------
-- listed: has a size for sale. Others are not in lists or search, but their page still opens.
create view public.shop_products with (security_invoker = true) as
select p.id, p.slug, p.name, p.tagline, p.description, p.top_notes, p.heart_notes, p.base_notes, p.how_to_wear, p.image, p.notes_image, p.photos, p.visible,
  p.best_seller, p.added_order, p.highlights, p.video_url, p.featured, p.new_arrival, p.popular, p.recommended,
  p.heritage, p.cultural_background, p.style, p.origin_story, p.regional_characteristics,
  p.scent_profile, p.character, p.dominant_scent, p.intensity, p.warm_fresh, p.sweet_dry, p.light_heavy, p.day_night,
  p.strength, p.sillage, p.projection, p.alcohol_content, p.alcohol_free, p.natural_synthetic, p.ingredients, p.packaging,
  p.story, p.inspiration, p.scent_journey, p.why_special, p.pairings, p.story_images,
  p.seo_title, p.meta_description, p.keywords, p.social_image, p.canonical_url,
  coalesce(b.name, '') as brand, coalesce(b.slug, '') as brand_slug,
  coalesce(f.name, '') as family, coalesce(f2.name, '') as second_family, array_remove(array[f.name, f2.name], null) as families,
  coalesce(t.name, '') as type, coalesce(co.name, '') as concentration, coalesce(lo.name, '') as longevity,
  concat_ws(', ', oci.name, oco.name) as origin, concat_ws(', ', mci.name, mco.name) as made_in,
  array(select c.name from public.product_categories x join public.categories c on c.id = x.category_id where x.product_id = p.id order by c.position, c.name) as categories,
  array(select c.name from public.product_collections x join public.collections c on c.id = x.collection_id where x.product_id = p.id order by c.position, c.name) as collections,
  array(select c.name from public.product_seasons x join public.seasons c on c.id = x.season_id where x.product_id = p.id order by c.position, c.name) as seasons,
  array(select c.name from public.product_occasions x join public.occasions c on c.id = x.occasion_id where x.product_id = p.id order by c.position, c.name) as occasions,
  coalesce(z.sizes, '[]') as sizes, z.from_price, z.from_price is not null as listed,
  concat_ws(' ', p.name, b.name, array_to_string(p.top_notes || p.heart_notes || p.base_notes, ' ')) as search
from public.products p
left join public.brands b on b.id = p.brand_id
left join public.families f on f.id = p.main_family_id
left join public.families f2 on f2.id = p.second_family_id
left join public.product_types t on t.id = p.type_id
left join public.concentrations co on co.id = p.concentration_id
left join public.longevities lo on lo.id = p.longevity_id
left join public.countries oco on oco.id = p.origin_country_id
left join public.cities oci on oci.id = p.origin_city_id
left join public.countries mco on mco.id = p.made_in_country_id
left join public.cities mci on mci.id = p.made_in_city_id
left join lateral (
  select jsonb_agg(jsonb_build_object('ml', s.ml, 'units', s.units, 'price', coalesce(s.sale_price, s.price), 'was', case when s.sale_price is not null then s.price end,
      'stock', s.available, 'backorder', s.backorder, 'discontinued', s.discontinued, 'image', s.image, 'weight', s.weight_g) order by s.ml, s.units) as sizes,
    min(coalesce(s.sale_price, s.price)) filter (where not s.discontinued) as from_price
  from public.sizes s where s.product_id = p.id and s.active
) z on true
where p.visible and (p.publish_at is null or p.publish_at <= now())
  -- This shop sells in the UK. No market named: sold everywhere.
  and (not exists (select 1 from public.product_markets m where m.product_id = p.id)
    or exists (select 1 from public.product_markets m join public.markets k on k.id = m.market_id where m.product_id = p.id and k.name = 'United Kingdom'));

-- 3. Finding products --------------------------------------------------------------------------------
/*
  f: { words: [patterns], brand, category, families: [], types: [], notes: [], collections: [], ml: [], max, stock: true, has_family: true,
       recommended: true, slugs: [], exclude }. Several choices of one kind: any of them.
  skip: the name of one filter to leave out, to count its other choices.
  Short, and without settings of its own, so that the database can merge it into the query around it.
*/
create function public.shop_find(f jsonb, skip text default '') returns setof public.shop_products language sql stable security invoker as $$
  select s.* from public.shop_products s
  where (case when f ? 'slugs' then s.slug in (select pg_catalog.jsonb_array_elements_text(f -> 'slugs')) else s.listed end)
    and (not f ? 'words' or s.search ilike all (array(select pg_catalog.jsonb_array_elements_text(f -> 'words'))))
    and (not f ? 'brand' or skip = 'brand' or s.brand = f ->> 'brand')
    and (not f ? 'category' or skip = 'category' or (f ->> 'category') = any (s.categories))
    and (not f ? 'families' or skip = 'families' or s.families && array(select pg_catalog.jsonb_array_elements_text(f -> 'families')))
    and (not f ? 'types' or skip = 'types' or s.type in (select pg_catalog.jsonb_array_elements_text(f -> 'types')))
    and (not f ? 'notes' or skip = 'notes' or (s.top_notes || s.heart_notes || s.base_notes) && array(select pg_catalog.jsonb_array_elements_text(f -> 'notes')))
    and (not f ? 'collections' or skip = 'collections' or s.collections && array(select pg_catalog.jsonb_array_elements_text(f -> 'collections')))
    and (not f ? 'has_family' or s.family <> '')
    and (not f ? 'recommended' or s.recommended)
    and (not f ? 'exclude' or s.slug <> f ->> 'exclude')
    -- One and the same size has to fit the size, the price and the stock that were asked for.
    and (not f ?| array['ml', 'max', 'stock'] or exists (
      select 1 from pg_catalog.jsonb_to_recordset(s.sizes) z (ml integer, price numeric, stock integer, discontinued boolean)
      where not z.discontinued
        and (not f ? 'ml' or skip = 'ml' or z.ml in (select pg_catalog.jsonb_array_elements_text(f -> 'ml')::integer))
        and (not f ? 'max' or skip = 'max' or z.price <= (f ->> 'max')::numeric)
        and (not f ? 'stock' or skip = 'stock' or z.stock is null or z.stock > 0)))
$$;

/* The choices each filter still has with the other filters on, each with its number of products. */
create function public.shop_facets(f jsonb) returns jsonb language sql stable security invoker as $$
  select pg_catalog.jsonb_build_object(
    'brands', (select coalesce(jsonb_agg(jsonb_build_object('name', x.name, 'count', x.n) order by x.name), '[]') from (
      select s.brand as name, count(*) as n from public.shop_find(f, 'brand') s where s.brand <> '' group by 1) x),
    'categories', (select coalesce(jsonb_agg(jsonb_build_object('name', x.name, 'count', x.n) order by c.position, x.name), '[]') from (
      select v.name, count(*) as n from public.shop_find(f, 'category') s cross join lateral unnest(s.categories) v (name) group by 1) x join public.categories c on c.name = x.name),
    'families', (select coalesce(jsonb_agg(jsonb_build_object('name', x.name, 'count', x.n) order by x.n desc, x.name), '[]') from (
      select v.name, count(*) as n from public.shop_find(f, 'families') s cross join lateral unnest(s.families) v (name) group by 1) x),
    'types', (select coalesce(jsonb_agg(jsonb_build_object('name', x.name, 'count', x.n) order by x.n desc, x.name), '[]') from (
      select s.type as name, count(*) as n from public.shop_find(f, 'types') s where s.type <> '' group by 1) x),
    'notes', (select coalesce(jsonb_agg(jsonb_build_object('name', x.name, 'count', x.n) order by x.n desc, x.name), '[]') from (
      select v.name, count(distinct s.id) as n from public.shop_find(f, 'notes') s cross join lateral unnest(s.top_notes || s.heart_notes || s.base_notes) v (name) group by 1) x),
    'collections', (select coalesce(jsonb_agg(jsonb_build_object('name', x.name, 'count', x.n, 'description', c.description, 'image', c.image) order by c.position, x.name), '[]') from (
      select v.name, count(*) as n from public.shop_find(f, 'collections') s cross join lateral unnest(s.collections) v (name) group by 1) x join public.collections c on c.name = x.name),
    'ml', (select coalesce(jsonb_agg(jsonb_build_object('name', x.ml::text, 'count', x.n) order by x.ml), '[]') from (
      select z.ml, count(distinct s.id) as n from public.shop_find(f, 'ml') s
      cross join lateral jsonb_to_recordset(s.sizes) z (ml integer, price numeric, stock integer, discontinued boolean)
      where not z.discontinued and (not f ? 'max' or z.price <= (f ->> 'max')::numeric) and (not f ? 'stock' or z.stock is null or z.stock > 0) group by 1) x),
    'max', (select coalesce(jsonb_agg(jsonb_build_object('name', x.m::text, 'count', x.n) order by x.m), '[]') from (
      select m, count(*) as n from unnest(array[10, 20, 30]) m cross join lateral public.shop_find(f || jsonb_build_object('max', m)) s group by 1) x),
    'stock', (select count(*) from public.shop_find(f || '{"stock": true}'::jsonb) s))
$$;

-- 4. Brands and categories with something to show ------------------------------------------------------
create view public.shop_brands with (security_invoker = true) as
select b.name, b.slug, b.logo, b.description, b.history, b.founded_year, b.website, coalesce(t.name, '') as type,
  coalesce(c.name, '') as country, coalesce(i.name, '') as city, x.total
from (select s.brand_slug, count(*)::int as total from public.shop_products s where s.listed group by 1) x
join public.brands b on b.slug = x.brand_slug
left join public.brand_types t on t.id = b.brand_type_id
left join public.countries c on c.id = b.country_id
left join public.cities i on i.id = b.city_id;

create view public.shop_categories with (security_invoker = true) as
select c.name, c.position from public.categories c where exists (select 1 from public.shop_products s where s.listed and c.name = any (s.categories));

revoke all on public.shop_products, public.shop_brands, public.shop_categories from public, anon, authenticated;
grant select on public.shop_products, public.shop_brands, public.shop_categories to anon, authenticated, service_role;
revoke execute on function public.shop_find(jsonb, text), public.shop_facets(jsonb) from public;
grant execute on function public.shop_find(jsonb, text), public.shop_facets(jsonb) to anon, authenticated, service_role;
