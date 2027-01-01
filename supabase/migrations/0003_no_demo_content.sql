-- Removes the eight invented sample products, and reads families and categories from their own tables.

delete from public.products where source_id is null and id in
  ('amber-vigil', 'rose-hour', 'cedar-letter', 'salt-meridian', 'velvet-oud', 'jasmine-atlas', 'fig-and-smoke', 'first-frost');
-- Notes that only the samples used.
delete from public.notes n where n.name in ('Ambergris accord', 'Ash wood', 'Clean musk', 'Fig leaf', 'Fig milk', 'Guaiac wood', 'Lime')
  and not exists (select 1 from public.product_notes pn where pn.note_id = n.id);

-- The order categories are shown in.
alter table public.categories add column position integer not null default 0;
update public.categories c set position = v.position
from (values ('For Him', 1), ('For Her', 2), ('Unisex', 3), ('Mini', 4)) v (name, position) where c.name = v.name;

-- The families that are big words in the home page's oval section, in this order. Empty: not there.
alter table public.families add column orvel_position integer;
update public.families f set orvel_position = v.position
from (values ('Oud', 1), ('Floral', 2), ('Woody', 3), ('Fresh', 4)) v (name, position) where f.name = v.name;

-- products.family (one of four fixed words) is replaced by main_family_id, and own_photo marked sample pictures.
drop view public.product_list;
drop trigger sync_family on public.products;
drop trigger sync_family_new on public.products;
drop function public.sync_family();
alter table public.products drop column family, drop column own_photo;

create view public.product_list with (security_invoker = true) as
select p.*,
  coalesce(b.name, '') as brand,
  coalesce(f.name, '') as family,
  coalesce(f2.name, '') as second_family,
  array_remove(array[f.name, f2.name], null) as families,
  coalesce((select array_agg(c.name order by c.position, c.name) from public.product_categories pc join public.categories c on c.id = pc.category_id
            where pc.product_id = p.id), '{}') as categories,
  (select jsonb_agg(jsonb_build_object('ml', s.ml, 'units', s.units, 'price', s.price, 'stock', s.stock) order by s.ml, s.units)
   from public.sizes s where s.product_id = p.id) as sizes,
  (select s.price from public.sizes s where s.product_id = p.id order by s.ml, s.units limit 1) as from_price,
  concat_ws(' ', p.name, b.name, f.name, f2.name, p.tagline, array_to_string(p.top_notes, ' '),
            array_to_string(p.heart_notes, ' '), array_to_string(p.base_notes, ' ')) as search
from public.products p
left join public.brands b on b.id = p.brand_id
left join public.families f on f.id = p.main_family_id
left join public.families f2 on f2.id = p.second_family_id;

-- Categories with at least one product to show.
create view public.category_list with (security_invoker = true) as
select c.name, c.position from public.categories c
where exists (select 1 from public.product_categories pc join public.products p on p.id = pc.product_id where pc.category_id = c.id and p.visible);

revoke all on public.product_list, public.category_list from anon, authenticated;
grant select on public.product_list, public.category_list to anon, authenticated, service_role;

create or replace function public.save_product(product jsonb, is_new boolean)
returns void language plpgsql security invoker set search_path = '' as $$
declare
  r public.products := jsonb_populate_record(null::public.products, product);
  brand text := nullif(trim(product ->> 'brand'), '');
  family text := nullif(trim(product ->> 'family'), '');
  cats text[] := array(select jsonb_array_elements_text(coalesce(product -> 'categories', '[]')));
begin
  if brand is not null then
    insert into public.brands (name) values (brand) on conflict (name) do nothing;
    select b.id into r.brand_id from public.brands b where b.name = brand;
  end if;
  if family is not null then
    select f.id into r.main_family_id from public.families f where f.name = family;
    if not found then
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
