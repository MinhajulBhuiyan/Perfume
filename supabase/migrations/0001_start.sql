-- Sporshiya database. Safe to run again.

create table if not exists public.products (
  id text primary key check (id ~ '^[a-z0-9-]{1,60}$'),
  slug text not null unique check (slug ~ '^[a-z0-9-]{1,60}$'),
  name text not null,
  family text not null check (family in ('Oud', 'Floral', 'Woody', 'Fresh')),
  tagline text not null,
  description text not null,
  top_notes text[] not null,
  heart_notes text[] not null,
  base_notes text[] not null,
  how_to_wear text not null,
  image text not null,
  notes_image text not null default '',
  visible boolean not null default true,
  best_seller boolean not null default false,
  own_photo boolean not null default false,
  added_order integer not null default 0 check (added_order >= 0)
);

create table if not exists public.sizes (
  product_id text not null references public.products (id) on delete cascade,
  ml integer not null check (ml between 1 and 1000),
  price numeric(8, 2) not null check (price > 0),
  stock integer not null check (stock >= 0),
  primary key (product_id, ml)
);

-- Real catalogue: brands, categories, optional scent details, packs and unknown stock counts.
create table if not exists public.brands (
  id bigint generated always as identity primary key,
  name text not null unique
);
create table if not exists public.categories (
  id bigint generated always as identity primary key,
  name text not null unique
);

alter table public.products add column if not exists brand_id bigint references public.brands (id);
alter table public.products add column if not exists source_id bigint unique; -- the product's id on the website it came from
alter table public.products add column if not exists photos text[] not null default '{}'; -- extra pictures
alter table public.products alter column family set default '';
alter table public.products alter column tagline set default '';
alter table public.products alter column description set default '';
alter table public.products alter column how_to_wear set default '';
alter table public.products alter column top_notes set default '{}';
alter table public.products alter column heart_notes set default '{}';
alter table public.products alter column base_notes set default '{}';
alter table public.products drop constraint if exists products_family_check;
alter table public.products add constraint products_family_check check (family in ('', 'Oud', 'Floral', 'Woody', 'Fresh'));
alter table public.products drop constraint if exists products_id_check;
alter table public.products add constraint products_id_check check (id ~ '^[a-z0-9-]{1,200}$');
alter table public.products drop constraint if exists products_slug_check;
alter table public.products add constraint products_slug_check check (slug ~ '^[a-z0-9-]{1,200}$');

create table if not exists public.product_categories (
  product_id text not null references public.products (id) on delete cascade,
  category_id bigint not null references public.categories (id) on delete cascade,
  primary key (product_id, category_id)
);

-- units: bottles in one pack. stock: empty means "in stock, number not known"; 0 means out of stock.
alter table public.sizes add column if not exists units integer not null default 1 check (units between 1 and 1000);
alter table public.sizes alter column stock drop not null;
alter table public.sizes drop constraint if exists sizes_pkey;
alter table public.sizes add primary key (product_id, ml, units);

-- The publishable key can only read visible products. The secret key (operator panel) can do everything.
alter table public.products enable row level security;
alter table public.sizes enable row level security;

drop policy if exists "read visible products" on public.products;
create policy "read visible products" on public.products for select to anon, authenticated using (visible);

drop policy if exists "read sizes of visible products" on public.sizes;
create policy "read sizes of visible products" on public.sizes for select to anon, authenticated
  using (exists (select 1 from public.products p where p.id = product_id and p.visible));

alter table public.brands enable row level security;
alter table public.categories enable row level security;
alter table public.product_categories enable row level security;
drop policy if exists "read brands" on public.brands;
create policy "read brands" on public.brands for select to anon, authenticated using (true);
drop policy if exists "read categories" on public.categories;
create policy "read categories" on public.categories for select to anon, authenticated using (true);
drop policy if exists "read categories of visible products" on public.product_categories;
create policy "read categories of visible products" on public.product_categories for select to anon, authenticated
  using (exists (select 1 from public.products p where p.id = product_id and p.visible));

grant select on public.products, public.sizes, public.brands, public.categories, public.product_categories to anon, authenticated;
grant select, insert, update, delete on public.products, public.sizes, public.brands, public.categories, public.product_categories to service_role;

-- Saves a product with its brand, sizes and categories together, or not at all.
create or replace function public.save_product(product jsonb, is_new boolean)
returns void language plpgsql security invoker set search_path = '' as $$
declare
  r public.products := jsonb_populate_record(null::public.products, product);
  brand text := nullif(trim(product ->> 'brand'), '');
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

  delete from public.sizes where product_id = r.id;
  insert into public.sizes (product_id, ml, units, price, stock)
  select r.id, s.ml, coalesce(s.units, 1), s.price, s.stock
  from jsonb_to_recordset(product -> 'sizes') as s (ml integer, units integer, price numeric, stock integer);

  delete from public.product_categories where product_id = r.id;
  insert into public.categories (name)
  select jsonb_array_elements_text(coalesce(product -> 'categories', '[]')) on conflict (name) do nothing;
  insert into public.product_categories (product_id, category_id)
  select r.id, c.id from public.categories c
  where c.name in (select jsonb_array_elements_text(coalesce(product -> 'categories', '[]')));
end $$;

revoke execute on function public.save_product(jsonb, boolean) from public, anon, authenticated;
grant execute on function public.save_product(jsonb, boolean) to service_role;

-- One row per product with everything a page needs, so the database can filter, search and page.
-- security_invoker: the access rules above still apply.
create or replace view public.product_list with (security_invoker = true) as
select p.*,
  coalesce(b.name, '') as brand,
  coalesce((select array_agg(c.name) from public.product_categories pc join public.categories c on c.id = pc.category_id
            where pc.product_id = p.id), '{}') as categories,
  (select jsonb_agg(jsonb_build_object('ml', s.ml, 'units', s.units, 'price', s.price, 'stock', s.stock) order by s.ml, s.units)
   from public.sizes s where s.product_id = p.id) as sizes,
  (select s.price from public.sizes s where s.product_id = p.id order by s.ml, s.units limit 1) as from_price,
  concat_ws(' ', p.name, b.name, p.family, p.tagline, array_to_string(p.top_notes, ' '),
            array_to_string(p.heart_notes, ' '), array_to_string(p.base_notes, ' ')) as search
from public.products p
left join public.brands b on b.id = p.brand_id;

create or replace view public.brand_list with (security_invoker = true) as
select b.name from public.brands b
where exists (select 1 from public.products p where p.brand_id = b.id and p.visible);

grant select on public.product_list, public.brand_list to anon, authenticated, service_role;

-- Photos uploaded in the operator panel.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('product-photos', 'product-photos', true, 5242880, array['image/webp', 'image/jpeg', 'image/png', 'image/gif'])
on conflict (id) do update set allowed_mime_types = excluded.allowed_mime_types;
