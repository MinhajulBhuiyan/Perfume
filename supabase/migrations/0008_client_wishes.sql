-- Part 1, the client's extra wishes: formatted stories, places, more filters, a wider search, similar perfumes.
-- Only adds. Everything that the shop and panel online read before this keeps its name and its answers.

-- 1. Formatted text -----------------------------------------------------------------------------------
-- rich: {column: document} for the texts that have formatting. The column itself keeps the same words as plain text,
-- so whatever does not know "rich" still shows them. See packages/shared/src/rich.ts.
alter table public.products add column rich jsonb not null default '{}' check (jsonb_typeof(rich) = 'object');
alter table public.brands add column rich jsonb not null default '{}' check (jsonb_typeof(rich) = 'object');
grant select (rich) on public.products to anon, authenticated;

/* When only the plain words of a text are changed, its old formatted version no longer fits and is dropped. */
create function public.keep_rich() returns trigger language plpgsql set search_path = '' as $$
declare
  k text;
begin
  for k in select jsonb_object_keys(new.rich) loop
    if to_jsonb(new) ->> k is distinct from to_jsonb(old) ->> k and new.rich -> k is not distinct from old.rich -> k then
      new.rich := new.rich - k;
    end if;
  end loop;
  return new;
end $$;
create trigger keep_rich before update on public.products for each row when (new.rich <> '{}') execute function public.keep_rich();
create trigger keep_rich before update on public.brands for each row when (new.rich <> '{}') execute function public.keep_rich();

-- 2. Regions in the panel -----------------------------------------------------------------------------
create unique index continents_name_any_case on public.continents (lower(name));
create unique index regions_name_any_case on public.regions (lower(name));
create or replace view public.item_usage with (security_invoker = true) as
select list, item_id, what, count(distinct user_id)::int as count from (
  select 'brands' as list, p.brand_id as item_id, 'product' as what, p.id as user_id from public.products p
  union all select 'product_types', p.type_id, 'product', p.id from public.products p
  union all select 'families', p.main_family_id, 'product', p.id from public.products p
  union all select 'families', p.second_family_id, 'product', p.id from public.products p
  union all select 'families', f.parent_id, 'family', f.id::text from public.families f
  union all select 'notes', pn.note_id, 'product', pn.product_id from public.product_notes pn
  union all select 'collections', pc.collection_id, 'product', pc.product_id from public.product_collections pc
  union all select 'countries', p.origin_country_id, 'product', p.id from public.products p
  union all select 'countries', p.made_in_country_id, 'product', p.id from public.products p
  union all select 'countries', b.country_id, 'brand', b.id::text from public.brands b
  union all select 'countries', c.country_id, 'city', c.id::text from public.cities c
  union all select 'regions', c.region_id, 'country', c.id::text from public.countries c
  union all select 'cities', p.origin_city_id, 'product', p.id from public.products p
  union all select 'cities', p.made_in_city_id, 'product', p.id from public.products p
  union all select 'cities', b.city_id, 'brand', b.id::text from public.brands b
) used where item_id is not null group by 1, 2, 3;

-- 3. The shop's products ------------------------------------------------------------------------------
create or replace view public.shop_products with (security_invoker = true) as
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
  concat_ws(' ', p.name, b.name, array_to_string(p.top_notes || p.heart_notes || p.base_notes, ' ')) as search,
  -- New. Where it is from: its own country, or else its brand's. (An inactive place cannot be read with the public key.)
  coalesce(pl.name, '') as country, coalesce(rg.name, '') as region, p.rich,
  lower(concat_ws(' ', p.name, b.name, pl.name, rg.name, f.name, f2.name, array_to_string(p.top_notes || p.heart_notes || p.base_notes, ' '))) as search_main,
  lower(' ' || regexp_replace(p.description, '[^[:alnum:]]+', ' ', 'g')) as search_text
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
left join public.countries pl on pl.id = coalesce(p.origin_country_id, b.country_id)
left join public.regions rg on rg.id = pl.region_id
left join lateral (
  select jsonb_agg(jsonb_build_object('ml', s.ml, 'units', s.units, 'price', coalesce(s.sale_price, s.price), 'was', case when s.sale_price is not null then s.price end,
      'stock', s.available, 'backorder', s.backorder, 'discontinued', s.discontinued, 'image', s.image, 'weight', s.weight_g) order by s.ml, s.units) as sizes,
    min(coalesce(s.sale_price, s.price)) filter (where not s.discontinued) as from_price
  from public.sizes s where s.product_id = p.id and s.active
) z on true
where p.visible and (p.publish_at is null or p.publish_at <= now())
  and b.active is not false -- an inactive brand hides its products
  -- This shop sells in the UK. No market named: sold everywhere.
  and (not exists (select 1 from public.product_markets m where m.product_id = p.id)
    or exists (select 1 from public.product_markets m join public.markets k on k.id = m.market_id where m.product_id = p.id and k.name = 'United Kingdom'));

-- 4. Finding products ----------------------------------------------------------------------------------
-- As before, and also f: { countries: [], regions: [], concentrations: [], seasons: [], occasions: [], find: [words in small letters] }.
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
    and (not f ?| array['ml', 'max', 'stock'] or exists (
      select 1 from pg_catalog.jsonb_to_recordset(s.sizes) z (ml integer, price numeric, stock integer, discontinued boolean)
      where not z.discontinued
        and (not f ? 'ml' or skip = 'ml' or z.ml in (select pg_catalog.jsonb_array_elements_text(f -> 'ml')::integer))
        and (not f ? 'max' or skip = 'max' or z.price <= (f ->> 'max')::numeric)
        and (not f ? 'stock' or skip = 'stock' or z.stock is null or z.stock > 0)))
$$;


/*
  What the shop's lists show, with a rank: the lowest first.
  f.find: how well it matches, with f.q the whole text that was typed. f.like: only products with the same family or at least
  two of the same notes as the product with this slug, the most alike first.
*/
create function public.shop_list(f jsonb) returns table (
  id text, slug text, name text, tagline text, description text, top_notes text[], heart_notes text[], base_notes text[], how_to_wear text,
  image text, notes_image text, photos text[], visible boolean, best_seller boolean, added_order bigint, new_arrival boolean, popular boolean,
  brand text, family text, second_family text, categories text[], sizes jsonb, featured boolean, from_price numeric, rank integer
) language sql stable security invoker as $$
  select
    s.id, s.slug, s.name, s.tagline, s.description, s.top_notes, s.heart_notes, s.base_notes, s.how_to_wear, s.image, s.notes_image, s.photos,
    s.visible, s.best_seller, s.added_order, s.new_arrival, s.popular, s.brand, s.family, s.second_family, s.categories, s.sizes, s.featured,
    s.from_price,
    (case
      when f ? 'like' then -(3 * (s.family = o.family and s.family <> '')::integer + same.families + same.notes)
      when not f ? 'find' then 0
      when lower(s.brand) = f ->> 'q' or position(f ->> 'q' in lower(s.name)) = 1 or position(f ->> 'q' in lower(s.brand || ' ' || s.name)) = 1 then 0
      when not exists (select 1 from jsonb_array_elements_text(f -> 'find') w where position(w in lower(s.brand || ' ' || s.name)) = 0) then 1
      when not exists (select 1 from jsonb_array_elements_text(f -> 'find') w where position(w in s.search_main) = 0) then 2
      else 3
    end)::integer
  from public.shop_find(f) s
  left join (select x.family, x.families, x.top_notes || x.heart_notes || x.base_notes as notes from public.shop_products x where x.slug = f ->> 'like') o on true
  left join lateral (
    select (select count(*) from unnest(s.families) v where v = any (o.families)) as families,
      (select count(distinct v) from unnest(s.top_notes || s.heart_notes || s.base_notes) v where v = any (o.notes)) as notes
    where f ? 'like'
  ) same on true
  where not f ? 'like' or (s.slug <> f ->> 'like' and (same.families > 0 or same.notes > 1))
$$;

/* The choices each filter still has with the other filters on, each with its number of products. */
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

-- 5. Help while searching --------------------------------------------------------------------------------
/* Brands, families, notes and places with a word that starts with these letters, and how many products each has. q: small letters. */
create function public.shop_suggest(q text) returns table (kind text, name text, slug text, count integer) language sql stable security invoker as $$
  with p as materialized (
    select s.brand, s.brand_slug, s.families, s.country, s.region, s.top_notes || s.heart_notes || s.base_notes as notes from public.shop_products s where s.listed
  )
  select t.kind, t.name, t.slug, count(*)::integer from (
    select 'brand' as kind, p.brand as name, p.brand_slug as slug from p
    union all select 'family', v, '' from p cross join lateral unnest(p.families) v
    union all select 'note', v, '' from p cross join lateral (select distinct unnest(p.notes)) n (v)
    union all select 'country', p.country, '' from p
    union all select 'region', p.region, '' from p
  ) t
  where position(' ' || q in ' ' || lower(t.name)) > 0
  group by 1, 2, 3
  order by position(q in lower(t.name)) <> 1, 4 desc, 2
  limit 8
$$;

create extension if not exists pg_trgm with schema extensions;
/* For a search without results: the words in the shop that are spelled most like each of these words. */
create function public.shop_close(words text[]) returns table (word text, found text, score real) language sql stable security invoker as $$
  with v as materialized (
    select distinct x as found from public.shop_products s cross join lateral regexp_split_to_table(s.search_main, '[^[:alnum:]]+') x
    where s.listed and length(x) > 2 and x !~ '^[0-9]'
  )
  select w, c.found, c.score from unnest(words) w
  cross join lateral (
    select v.found, extensions.similarity(v.found, w) as score from v where extensions.similarity(v.found, w) >= 0.3 order by 2 desc, 1 limit 3
  ) c
$$;

-- 6. Brands ------------------------------------------------------------------------------------------------
create or replace view public.shop_brands with (security_invoker = true) as
select b.name, b.slug, b.logo, b.description, b.history, b.founded_year, b.website, coalesce(t.name, '') as type,
  coalesce(c.name, '') as country, coalesce(i.name, '') as city, x.total,
  b.cover_image, b.heritage, b.rich, b.featured, coalesce(r.name, '') as region
from (select s.brand_slug, count(*)::int as total from public.shop_products s where s.listed group by 1) x
join public.brands b on b.slug = x.brand_slug
left join public.brand_types t on t.id = b.brand_type_id
left join public.countries c on c.id = b.country_id
left join public.cities i on i.id = b.city_id
left join public.regions r on r.id = c.region_id;

revoke execute on function public.keep_rich(), public.shop_list(jsonb), public.shop_suggest(text), public.shop_close(text[]) from public, anon, authenticated;
grant execute on function public.shop_list(jsonb), public.shop_suggest(text), public.shop_close(text[]) to anon, authenticated, service_role;
