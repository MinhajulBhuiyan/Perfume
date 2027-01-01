-- For the panel's lists: safe renaming, merging two notes, and how many products use each item.
-- Removes nothing. Only the secret key (the panel) may use what is added here.

-- The same name in other capitals is the same item. (notes already has this rule.)
create unique index brands_name_any_case on public.brands (lower(name));
create unique index countries_name_any_case on public.countries (lower(name));
create unique index cities_name_any_case on public.cities (country_id, lower(name));
create unique index families_name_any_case on public.families (lower(name));
create unique index product_types_name_any_case on public.product_types (lower(name));
create unique index collections_name_any_case on public.collections (lower(name));

-- 1. Old names ---------------------------------------------------------------------------------------
-- Names that were renamed or merged away, and the item that has their place now. The import and the
-- product form look here, so an old name leads to the right item and is not added again.
create table public.old_names (
  list text not null check (list in ('brands', 'families', 'notes', 'product_types')),
  name text not null check (name = lower(name)),
  item_id bigint not null,
  primary key (list, name)
);
alter table public.old_names enable row level security;
revoke all on public.old_names from public, anon, authenticated;
grant select, insert, update, delete on public.old_names to service_role;

/* The item with this name, or the one that took its place. */
create function public.item_id(list text, item text) returns bigint language plpgsql stable set search_path = '' as $$
declare found_id bigint;
begin
  execute format('select id from public.%I where lower(name) = lower($1)', list) into found_id using item;
  return coalesce(found_id, (select o.item_id from public.old_names o where o.list = item_id.list and o.name = lower(item)));
end $$;

/* A product's notes with every old name replaced, each note once, in the same order. */
create function public.clean_notes(names text[]) returns text[] language sql stable set search_path = '' as $$
  select coalesce(array_agg(name order by place), '{}') from (
    select distinct on (lower(name)) name, place from (
      select coalesce(x.name, n.name) as name, n.place
      from unnest(names) with ordinality n (name, place)
      left join public.notes x on x.id = public.item_id('notes', n.name)
    ) all_names order by lower(name), place
  ) once;
$$;

create function public.clean_product_notes() returns trigger language plpgsql set search_path = '' as $$
begin
  new.top_notes := public.clean_notes(new.top_notes);
  new.heart_notes := public.clean_notes(new.heart_notes);
  new.base_notes := public.clean_notes(new.base_notes);
  return new;
end $$;
create trigger clean_notes_new before insert on public.products for each row execute function public.clean_product_notes();
create trigger clean_notes before update of top_notes, heart_notes, base_notes on public.products
  for each row when ((old.top_notes, old.heart_notes, old.base_notes) is distinct from (new.top_notes, new.heart_notes, new.base_notes))
  execute function public.clean_product_notes();

/* Remembers the old name after a renaming. Products also keep the names of their notes, so those follow. */
create function public.remember_name() returns trigger language plpgsql set search_path = '' as $$
begin
  if tg_op = 'DELETE' then
    delete from public.old_names o where o.list = tg_table_name and o.item_id = old.id;
    return null;
  end if;
  delete from public.old_names o where o.list = tg_table_name and o.name = lower(new.name); -- in use again
  if tg_op = 'UPDATE' then
    if lower(old.name) <> lower(new.name) then
      insert into public.old_names (list, name, item_id) values (tg_table_name, lower(old.name), new.id)
      on conflict (list, name) do update set item_id = excluded.item_id;
    end if;
    if tg_table_name = 'notes' and old.name <> new.name then
      update public.products p set top_notes = public.clean_notes(p.top_notes), heart_notes = public.clean_notes(p.heart_notes),
        base_notes = public.clean_notes(p.base_notes)
      where p.id in (select pn.product_id from public.product_notes pn where pn.note_id = new.id);
    end if;
  end if;
  return null;
end $$;
do $$
declare t text;
begin
  foreach t in array array['brands', 'families', 'notes', 'product_types'] loop
    execute format('create trigger remember_name after insert or delete or update of name on public.%I for each row execute function public.remember_name()', t);
  end loop;
end $$;

-- 2. Merging two notes -------------------------------------------------------------------------------
/* Every product with the wrong note gets the correct one, then the wrong note is removed. All or nothing. Returns how many products changed. */
create function public.merge_notes(wrong bigint, correct bigint) returns integer language plpgsql security invoker set search_path = '' as $$
declare
  bad public.notes;
  used_by text[];
begin
  if wrong = correct then
    raise exception 'Choose two different notes.';
  end if;
  perform 1 from public.notes n where n.id in (wrong, correct) order by n.id for update;
  select * into bad from public.notes n where n.id = wrong;
  if bad.id is null or not exists (select 1 from public.notes n where n.id = correct) then
    raise exception 'One of these notes is no longer in the list.';
  end if;
  used_by := array(select distinct pn.product_id from public.product_notes pn where pn.note_id = wrong);

  -- Text that only the wrong note has is kept.
  update public.notes n set description = case when n.description = '' then bad.description else n.description end,
    category = case when n.category = '' then bad.category else n.category end,
    image = case when n.image = '' then bad.image else n.image end
  where n.id = correct;
  update public.old_names o set item_id = correct where o.list = 'notes' and o.item_id = wrong;
  delete from public.product_notes pn where pn.note_id = wrong; -- written again below, from the products' own lists
  delete from public.notes n where n.id = wrong;
  insert into public.old_names (list, name, item_id) values ('notes', lower(bad.name), correct);
  update public.products p set top_notes = public.clean_notes(p.top_notes), heart_notes = public.clean_notes(p.heart_notes),
    base_notes = public.clean_notes(p.base_notes)
  where p.id = any (used_by);
  return cardinality(used_by);
end $$;

-- 3. Countries ---------------------------------------------------------------------------------------
/* Adds (id null) or changes a country. A region or continent that is not there yet is added with it. */
create function public.save_country(id bigint, name text, code text, region text, continent text, description text)
returns void language plpgsql security invoker set search_path = '' as $$
declare
  the_region bigint := (select r.id from public.regions r where lower(r.name) = lower(save_country.region));
  the_continent bigint;
begin
  if the_region is null then
    if coalesce(region, '') = '' or coalesce(continent, '') = '' then
      raise exception 'A new region needs a continent.';
    end if;
    select c.id into the_continent from public.continents c where lower(c.name) = lower(save_country.continent);
    if the_continent is null then
      insert into public.continents (name) values (save_country.continent) returning continents.id into the_continent;
    end if;
    insert into public.regions (name, continent_id) values (save_country.region, the_continent) returning regions.id into the_region;
  end if;
  if save_country.id is null then
    insert into public.countries (name, code, region_id, description)
    values (save_country.name, nullif(save_country.code, ''), the_region, save_country.description);
  else
    update public.countries c set name = save_country.name, code = nullif(save_country.code, ''), region_id = the_region,
      description = save_country.description
    where c.id = save_country.id;
    if not found then
      raise exception 'This item is no longer in the list.';
    end if;
  end if;
end $$;

-- 4. What uses each item -----------------------------------------------------------------------------
create view public.item_usage with (security_invoker = true) as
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
  union all select 'cities', p.origin_city_id, 'product', p.id from public.products p
  union all select 'cities', p.made_in_city_id, 'product', p.id from public.products p
  union all select 'cities', b.city_id, 'brand', b.id::text from public.brands b
) used where item_id is not null group by 1, 2, 3;
revoke all on public.item_usage from public, anon, authenticated;
grant select on public.item_usage to service_role;

-- 5. Saving a product: a brand or family is found by its old name too ----------------------------------
create or replace function public.save_product(product jsonb, is_new boolean)
returns void language plpgsql security invoker set search_path = '' as $$
declare
  r public.products := jsonb_populate_record(null::public.products, product);
  brand text := nullif(trim(product ->> 'brand'), '');
  family text := nullif(trim(product ->> 'family'), '');
  cats text[] := array(select jsonb_array_elements_text(coalesce(product -> 'categories', '[]')));
begin
  if brand is not null then
    r.brand_id := public.item_id('brands', brand);
    if r.brand_id is null then
      insert into public.brands (name) values (brand) returning id into r.brand_id;
    end if;
  end if;
  if family is not null then
    r.main_family_id := public.item_id('families', family);
    if r.main_family_id is null then
      raise exception 'Invalid product: the family "%" is not in the list.', family;
    end if;
  end if;

  if is_new then
    insert into public.products (id, slug, name, main_family_id, tagline, description, top_notes, heart_notes, base_notes,
      how_to_wear, image, notes_image, visible, best_seller, added_order, brand_id, source_id, photos)
    values (r.id, r.slug, r.name, r.main_family_id, r.tagline, r.description, r.top_notes, r.heart_notes, r.base_notes,
      r.how_to_wear, r.image, r.notes_image, r.visible, r.best_seller, r.added_order, r.brand_id,
      r.source_id, coalesce(r.photos, '{}'));
  else
    update public.products p set
      slug = r.slug, name = r.name, main_family_id = r.main_family_id, second_family_id = nullif(p.second_family_id, r.main_family_id),
      tagline = r.tagline, description = r.description,
      top_notes = r.top_notes, heart_notes = r.heart_notes, base_notes = r.base_notes,
      how_to_wear = r.how_to_wear, image = r.image, notes_image = r.notes_image, visible = r.visible,
      best_seller = r.best_seller, added_order = r.added_order,
      brand_id = r.brand_id, photos = coalesce(r.photos, '{}')
    where p.id = r.id;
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

-- New functions are open to everyone until this is said.
revoke execute on function public.item_id(text, text), public.clean_notes(text[]), public.clean_product_notes(), public.remember_name(),
  public.merge_notes(bigint, bigint), public.save_country(bigint, text, text, text, text, text) from public, anon, authenticated;
grant execute on function public.item_id(text, text), public.clean_notes(text[]), public.merge_notes(bigint, bigint),
  public.save_country(bigint, text, text, text, text, text) to service_role;
