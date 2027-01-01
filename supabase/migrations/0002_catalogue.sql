-- The full product catalogue: places, brand details, editable lists, and the optional product and size fields.
-- Only adds. Nothing that exists is removed.

-- New tables are private until a line below opens them.
alter default privileges in schema public revoke all on tables from anon, authenticated;

-- Fills an empty slug from the name: "Saudi Arabia" becomes "saudi-arabia".
create function public.set_slug() returns trigger language plpgsql set search_path = '' as $$
declare
  base text := trim(both '-' from regexp_replace(lower(new.name), '[^a-z0-9]+', '-', 'g'));
  taken boolean;
begin
  if coalesce(new.slug, '') = '' then
    execute format('select exists (select 1 from %I.%I where slug = $1)', tg_table_schema, tg_table_name) into taken using base;
    new.slug := case when base = '' then 'item-' || new.id when taken then base || '-' || new.id else base end;
  end if;
  return new;
end $$;

-- 1. Places ------------------------------------------------------------------------------------------
create table public.continents (
  id bigint generated always as identity primary key,
  name text not null unique check (name <> ''),
  slug text not null unique,
  image text not null default '',
  description text not null default '',
  cultural_description text not null default '',
  active boolean not null default true
);
create table public.regions (
  like public.continents including defaults including constraints including identity,
  continent_id bigint not null references public.continents (id),
  primary key (id), unique (name), unique (slug)
);
create table public.countries (
  like public.continents including defaults including constraints including identity,
  region_id bigint not null references public.regions (id),
  code text unique check (code ~ '^[A-Z]{2}$'),
  primary key (id), unique (name), unique (slug)
);
create table public.cities (
  like public.continents including defaults including constraints including identity,
  country_id bigint not null references public.countries (id),
  primary key (id), unique (slug), unique (country_id, name), unique (id, country_id)
);

-- Where products are sold. Separate from where a brand is from, and from where a product is made.
create table public.markets (
  id bigint generated always as identity primary key,
  name text not null unique check (name <> ''),
  slug text not null unique,
  currency text not null check (currency ~ '^[A-Z]{3}$'),
  active boolean not null default true
);

-- 2. Editable lists ----------------------------------------------------------------------------------
create table public.product_types (
  id bigint generated always as identity primary key,
  name text not null unique check (name <> ''),
  slug text not null unique,
  position integer not null default 0,
  active boolean not null default true
);
create table public.brand_types (like public.product_types including all);
create table public.genders (like public.product_types including all);
create table public.seasons (like public.product_types including all);
create table public.occasions (like public.product_types including all);
create table public.concentrations (like public.product_types including all);
create table public.longevities (like public.product_types including all);

create table public.families (
  like public.product_types including all,
  parent_id bigint references public.families (id) check (parent_id <> id), -- set for a subcategory
  description text not null default '',
  image text not null default ''
);
create table public.collections (
  like public.product_types including all,
  description text not null default '',
  image text not null default ''
);
create table public.notes (
  like public.product_types including all,
  category text not null default '',
  description text not null default '',
  image text not null default ''
);
create unique index notes_name_any_case on public.notes (lower(name));

-- 3. Brands ------------------------------------------------------------------------------------------
alter table public.brands
  add column slug text unique,
  add column logo text not null default '',
  add column cover_image text not null default '',
  add column country_id bigint references public.countries (id),
  add column city_id bigint,
  add column brand_type_id bigint references public.brand_types (id),
  add column description text not null default '',
  add column history text not null default '',
  add column heritage text not null default '',
  add column founded_year integer check (founded_year between 1000 and 2100),
  add column website text not null default '' check (website = '' or website ~ '^https?://'),
  add column active boolean not null default true,
  add column featured boolean not null default false,
  add check (city_id is null or country_id is not null),
  add foreign key (city_id, country_id) references public.cities (id, country_id); -- the city must be in that country

do $$
declare t text;
begin
  foreach t in array array['continents', 'regions', 'countries', 'cities', 'markets', 'product_types', 'brand_types', 'genders', 'seasons',
                           'occasions', 'concentrations', 'longevities', 'families', 'collections', 'notes', 'brands'] loop
    execute format('create trigger set_slug before insert or update on public.%I for each row execute function public.set_slug()', t);
  end loop;
end $$;
update public.brands set slug = null; -- the trigger fills it in
alter table public.brands alter column slug set not null;

-- 4. Products ----------------------------------------------------------------------------------------
-- Already there: tagline = short description, description = full description, how_to_wear = how to use,
-- visible = published (false is a draft), added_order = newest first.
alter table public.products
  add column sku text not null default '',
  add column barcode text not null default '',
  add column type_id bigint references public.product_types (id),
  add column highlights text[] not null default '{}',
  add column video_url text not null default '',
  add column publish_at timestamptz, -- empty: as soon as it is published
  add column featured boolean not null default false,
  add column new_arrival boolean not null default false,
  add column popular boolean not null default false,
  add column recommended boolean not null default false,
  -- Origin. The continent and region follow from the country.
  add column origin_country_id bigint references public.countries (id),
  add column origin_city_id bigint,
  add column made_in_country_id bigint references public.countries (id),
  add column made_in_city_id bigint,
  add column heritage text not null default '',
  add column cultural_background text not null default '',
  add column style text not null default '' check (style in ('', 'traditional', 'modern')),
  add column origin_story text not null default '',
  add column regional_characteristics text not null default '',
  -- Classification
  add column main_family_id bigint references public.families (id),
  add column second_family_id bigint references public.families (id),
  add column gender_id bigint references public.genders (id),
  add column scent_profile text not null default '',
  add column character text not null default '',
  add column dominant_scent text not null default '',
  add column intensity text not null default '',
  add column warm_fresh text not null default '' check (warm_fresh in ('', 'warm', 'fresh', 'both')),
  add column sweet_dry text not null default '' check (sweet_dry in ('', 'sweet', 'dry', 'both')),
  add column light_heavy text not null default '' check (light_heavy in ('', 'light', 'heavy', 'both')),
  add column day_night text not null default '' check (day_night in ('', 'day', 'night', 'both')),
  -- Specifications
  add column concentration_id bigint references public.concentrations (id),
  add column longevity_id bigint references public.longevities (id),
  add column strength text not null default '',
  add column sillage text not null default '',
  add column projection text not null default '',
  add column alcohol_content text not null default '',
  add column alcohol_free boolean, -- empty: not known
  add column natural_synthetic text not null default '' check (natural_synthetic in ('', 'natural', 'synthetic', 'mixed')),
  add column ingredients text not null default '',
  add column batch_info text not null default '',
  add column packaging text not null default '',
  -- Story
  add column story text not null default '',
  add column inspiration text not null default '',
  add column scent_journey text not null default '',
  add column why_special text not null default '',
  add column pairings text not null default '',
  add column story_images text[] not null default '{}',
  -- Search engines. Structured product data is made from the fields above.
  add column seo_title text not null default '',
  add column meta_description text not null default '',
  add column keywords text not null default '',
  add column social_image text not null default '',
  add column canonical_url text not null default '',
  add check (origin_city_id is null or origin_country_id is not null),
  add check (made_in_city_id is null or made_in_country_id is not null),
  add foreign key (origin_city_id, origin_country_id) references public.cities (id, country_id),
  add foreign key (made_in_city_id, made_in_country_id) references public.cities (id, country_id);

create table public.product_notes (
  product_id text not null references public.products (id) on delete cascade,
  note_id bigint not null references public.notes (id),
  layer text not null check (layer in ('top', 'heart', 'base')),
  position integer not null default 0,
  primary key (product_id, layer, note_id)
);
create table public.product_seasons (
  product_id text not null references public.products (id) on delete cascade,
  season_id bigint not null references public.seasons (id),
  primary key (product_id, season_id)
);
create table public.product_occasions (
  product_id text not null references public.products (id) on delete cascade,
  occasion_id bigint not null references public.occasions (id),
  primary key (product_id, occasion_id)
);
create table public.product_collections (
  product_id text not null references public.products (id) on delete cascade,
  collection_id bigint not null references public.collections (id),
  primary key (product_id, collection_id)
);
-- No rows for a product means it is sold in every active market.
create table public.product_markets (
  product_id text not null references public.products (id) on delete cascade,
  market_id bigint not null references public.markets (id),
  primary key (product_id, market_id)
);

-- Old addresses of renamed products, so old links can forward to the new one.
create table public.old_slugs (
  slug text primary key,
  product_id text not null references public.products (id) on delete cascade
);
create function public.keep_old_slug() returns trigger language plpgsql set search_path = '' as $$
begin
  delete from public.old_slugs where slug = new.slug;
  insert into public.old_slugs (slug, product_id) values (old.slug, new.id) on conflict (slug) do update set product_id = excluded.product_id;
  return null;
end $$;
create trigger keep_old_slug after update of slug on public.products
  for each row when (old.slug is distinct from new.slug) execute function public.keep_old_slug();

-- 5. Sizes -------------------------------------------------------------------------------------------
-- stock: empty means "in stock, not counted", so track_inventory follows from it.
alter table public.sizes
  add column id bigint generated always as identity unique, -- orders will point to this
  add column sku text not null default '',
  add column barcode text not null default '',
  add column sale_price numeric(8, 2) check (sale_price > 0),
  add column currency text not null default 'GBP' check (currency ~ '^[A-Z]{3}$'),
  add column tax_setting text not null default '',
  add column track_inventory boolean generated always as (stock is not null) stored,
  add column reserved integer not null default 0 check (reserved >= 0),
  add column low_stock_limit integer check (low_stock_limit >= 0),
  add column weight_g integer check (weight_g > 0),
  add column image text not null default '',
  add column active boolean not null default true,
  add column backorder boolean not null default false,
  add column discontinued boolean not null default false,
  add column stock_status text generated always as (
    case when discontinued then 'Discontinued'
         when stock is null then 'In Stock'
         when stock - reserved <= 0 then 'Out of Stock'
         when stock - reserved <= low_stock_limit then 'Low Stock'
         else 'In Stock' end) stored,
  add check (sale_price < price);
create unique index sizes_sku on public.sizes (sku) where sku <> '';

-- What the shop paid. No public access at all: no grants and no rules for the public keys.
create table public.size_private (
  size_id bigint primary key references public.sizes (id) on delete cascade,
  cost_price numeric(8, 2) check (cost_price >= 0),
  supplier text not null default '',
  purchase_info text not null default ''
);

-- 6. Keep the new tables in step with the fields the panel and shop use today ------------------------
create function public.sync_family() returns trigger language plpgsql set search_path = '' as $$
begin
  new.main_family_id := (select f.id from public.families f where f.name = new.family);
  return new;
end $$;
create trigger sync_family_new before insert on public.products for each row when (new.family <> '') execute function public.sync_family();
create trigger sync_family before update of family on public.products
  for each row when (old.family is distinct from new.family) execute function public.sync_family();

create function public.sync_notes() returns trigger language plpgsql set search_path = '' as $$
begin
  insert into public.notes (name)
  select distinct on (lower(n)) n from unnest(new.top_notes || new.heart_notes || new.base_notes) n
  where n <> '' and not exists (select 1 from public.notes x where lower(x.name) = lower(n))
  on conflict do nothing;
  delete from public.product_notes where product_id = new.id;
  insert into public.product_notes (product_id, note_id, layer, position)
  select new.id, x.id, l.layer, n.position
  from (values ('top', new.top_notes), ('heart', new.heart_notes), ('base', new.base_notes)) l (layer, list)
  cross join lateral unnest(l.list) with ordinality n (name, position)
  join public.notes x on lower(x.name) = lower(n.name)
  on conflict do nothing;
  return null;
end $$;
create trigger sync_notes_new after insert on public.products for each row execute function public.sync_notes();
create trigger sync_notes after update of top_notes, heart_notes, base_notes on public.products
  for each row when ((old.top_notes, old.heart_notes, old.base_notes) is distinct from (new.top_notes, new.heart_notes, new.base_notes))
  execute function public.sync_notes();

-- Saving no longer deletes and re-creates sizes, so a size keeps its SKU, cost, supplier and id.
create or replace function public.save_product(product jsonb, is_new boolean)
returns void language plpgsql security invoker set search_path = '' as $$
declare
  r public.products := jsonb_populate_record(null::public.products, product);
  brand text := nullif(trim(product ->> 'brand'), '');
  cats text[] := array(select jsonb_array_elements_text(coalesce(product -> 'categories', '[]')));
begin
  if brand is not null then
    insert into public.brands (name) values (brand) on conflict (name) do nothing;
    select b.id into r.brand_id from public.brands b where b.name = brand;
  end if;

  if is_new then
    insert into public.products (id, slug, name, family, tagline, description, top_notes, heart_notes, base_notes,
      how_to_wear, image, notes_image, visible, best_seller, own_photo, added_order, brand_id, source_id, photos)
    values (r.id, r.slug, r.name, r.family, r.tagline, r.description, r.top_notes, r.heart_notes, r.base_notes,
      r.how_to_wear, r.image, r.notes_image, r.visible, r.best_seller, r.own_photo, r.added_order, r.brand_id,
      r.source_id, coalesce(r.photos, '{}'));
  else
    update public.products set
      slug = r.slug, name = r.name, family = r.family, tagline = r.tagline, description = r.description,
      top_notes = r.top_notes, heart_notes = r.heart_notes, base_notes = r.base_notes,
      how_to_wear = r.how_to_wear, image = r.image, notes_image = r.notes_image, visible = r.visible,
      best_seller = r.best_seller, own_photo = r.own_photo, added_order = r.added_order,
      brand_id = r.brand_id, photos = coalesce(r.photos, '{}')
    where id = r.id;
    if not found then
      raise exception 'This product is no longer in the database.';
    end if;
  end if;

  delete from public.sizes z where z.product_id = r.id and not exists (
    select 1 from jsonb_to_recordset(product -> 'sizes') as s (ml integer, units integer)
    where s.ml = z.ml and coalesce(s.units, 1) = z.units);
  insert into public.sizes (product_id, ml, units, price, stock)
  select r.id, s.ml, coalesce(s.units, 1), s.price, s.stock
  from jsonb_to_recordset(product -> 'sizes') as s (ml integer, units integer, price numeric, stock integer)
  on conflict (product_id, ml, units) do update set price = excluded.price, stock = excluded.stock;

  delete from public.product_categories where product_id = r.id;
  insert into public.categories (name) select unnest(cats) on conflict (name) do nothing;
  insert into public.product_categories (product_id, category_id)
  select r.id, c.id from public.categories c where c.name = any (cats);

  update public.products p set gender_id = (
    select case when count(*) = 1 then min(g.id) end from public.genders g
    where g.name = any (array_replace(array_replace(cats, 'For Him', 'Men'), 'For Her', 'Women')))
  where p.id = r.id;
end $$;

-- 7. Starting lists ----------------------------------------------------------------------------------
insert into public.continents (name) values ('Asia');
insert into public.regions (name, continent_id) select 'Middle East', id from public.continents where name = 'Asia';
insert into public.countries (name, code, region_id)
select v.name, v.code, r.id from public.regions r, (values ('Saudi Arabia', 'SA'), ('United Arab Emirates', 'AE')) v (name, code) where r.name = 'Middle East';
insert into public.cities (name, country_id)
select v.name, c.id from public.countries c, (values ('Dubai'), ('Abu Dhabi')) v (name) where c.code = 'AE';
insert into public.markets (name, currency) values ('United Kingdom', 'GBP');

do $$
declare
  lists jsonb := '{
    "product_types": ["Eau de Parfum", "Eau de Toilette", "Extrait de Parfum", "Parfum", "Perfume Oil", "Attar", "Oud Oil", "Body Spray", "Hair Mist", "Gift Set", "Discovery Set", "Air Freshener", "Incense", "Other"],
    "brand_types": ["Luxury Designer", "Niche", "Independent Perfume House", "Arabian", "Traditional", "Artisan", "Commercial", "Other"],
    "families": ["Oud", "Woody", "Oriental", "Amber", "Floral", "Fresh", "Citrus", "Fruity", "Gourmand", "Aromatic", "Leather", "Musky", "Spicy", "Aquatic", "Green", "Powdery", "Smoky"],
    "genders": ["Men", "Women", "Unisex"],
    "seasons": ["Spring", "Summer", "Autumn", "Winter", "All Seasons"],
    "occasions": ["Everyday", "Office", "Formal", "Weddings", "Parties", "Romantic", "Special Occasions", "Evening"],
    "concentrations": ["Eau Fraiche", "Cologne", "Toilette", "Parfum", "Eau de Parfum", "Extrait", "Pure Perfume Oil", "Attar"],
    "longevities": ["Under 2 hours", "2-4 hours", "4-6 hours", "6-8 hours", "8-12 hours", "12+ hours"]
  }';
  t text;
begin
  for t in select jsonb_object_keys(lists) loop
    execute format('insert into public.%I (name, position) select value, ordinality from jsonb_array_elements_text($1) with ordinality', t) using lists -> t;
  end loop;
end $$;

-- 8. Fill the new tables from what the products already say ------------------------------------------
update public.products p set main_family_id = f.id from public.families f where f.name = p.family;
insert into public.notes (name)
select distinct on (lower(n)) n from public.products p, unnest(p.top_notes || p.heart_notes || p.base_notes) n where n <> '' order by lower(n), n;
insert into public.product_notes (product_id, note_id, layer, position)
select p.id, x.id, l.layer, n.position
from public.products p
cross join lateral (values ('top', p.top_notes), ('heart', p.heart_notes), ('base', p.base_notes)) l (layer, list)
cross join lateral unnest(l.list) with ordinality n (name, position)
join public.notes x on lower(x.name) = lower(n.name)
on conflict do nothing;
update public.products p set gender_id = g.id
from public.product_categories pc
join public.categories c on c.id = pc.category_id
join public.genders g on g.name = case c.name when 'For Him' then 'Men' when 'For Her' then 'Women' when 'Unisex' then 'Unisex' end
where pc.product_id = p.id;

-- 9. Faster filters ----------------------------------------------------------------------------------
create index on public.products (brand_id);
create index on public.products (type_id);
create index on public.products (origin_country_id);
create index on public.products (main_family_id);
create index on public.products (second_family_id);
create index on public.products (gender_id);
create index on public.products (concentration_id);
create index on public.products (added_order desc);
create index on public.brands (country_id);
create index on public.product_categories (category_id);
create index on public.product_notes (note_id);
create index on public.product_seasons (season_id);
create index on public.product_occasions (occasion_id);
create index on public.product_collections (collection_id);

-- 10. Who can read what ------------------------------------------------------------------------------
-- The public keys: read only, and only what is active or belongs to a published product.
do $$
declare t text;
begin
  foreach t in array array['products', 'sizes', 'brands', 'categories', 'product_categories', 'product_list', 'brand_list'] loop
    execute format('revoke insert, update, delete, truncate, references, trigger on public.%I from anon, authenticated', t);
  end loop;

  foreach t in array array['continents', 'regions', 'countries', 'cities', 'markets', 'product_types', 'brand_types', 'genders', 'seasons',
                           'occasions', 'concentrations', 'longevities', 'families', 'collections', 'notes'] loop
    execute format('create policy "read active" on public.%I for select to anon, authenticated using (active)', t);
  end loop;
  foreach t in array array['product_notes', 'product_seasons', 'product_occasions', 'product_collections', 'product_markets', 'old_slugs'] loop
    execute format('create policy "read of published products" on public.%I for select to anon, authenticated
                    using (exists (select 1 from public.products p where p.id = product_id))', t); -- the rule on products applies inside
  end loop;
  foreach t in array array['continents', 'regions', 'countries', 'cities', 'markets', 'product_types', 'brand_types', 'genders', 'seasons',
                           'occasions', 'concentrations', 'longevities', 'families', 'collections', 'notes', 'product_notes', 'product_seasons',
                           'product_occasions', 'product_collections', 'product_markets', 'old_slugs'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select on public.%I to anon, authenticated', t);
    execute format('grant select, insert, update, delete on public.%I to service_role', t);
  end loop;
end $$;

alter table public.size_private enable row level security;
revoke all on public.size_private from public, anon, authenticated;
grant select, insert, update, delete on public.size_private to service_role;

drop policy "read visible products" on public.products;
create policy "read visible products" on public.products for select to anon, authenticated
  using (visible and (publish_at is null or publish_at <= now()));
