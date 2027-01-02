-- Google: the title and description of a brand's page, and a switch for the whole shop. Only adds.
-- Works with the code from before it, and the code works without it.

alter table public.brands add column seo_title text not null default '', add column meta_description text not null default '';

-- Off: every page of the shop asks search engines not to show it.
alter table public.shop_settings add column google_open boolean not null default false;

-- As before, and also whether search engines may show the shop.
create or replace function public.shop_checkout() returns jsonb language sql stable security definer set search_path = '' as $$
  select case when s.checkout_open and m.methods is not null
    then jsonb_build_object('open', true, 'methods', m.methods, 'hold_minutes', s.hold_minutes, 'vat_rate', s.vat_rate)
    else '{"open": false}' end || jsonb_build_object('accounts', s.accounts_open, 'google', s.google_open)
  from public.shop_settings s, (
    select jsonb_agg(jsonb_build_object('id', d.id, 'name', d.name, 'note', d.note, 'price', d.price, 'free_over', d.free_over) order by d.position, d.id) as methods
    from public.delivery_methods d where d.active) m
$$;

-- As before, with the two new texts at the end.
create or replace view public.shop_brands with (security_invoker = true) as
select b.name, b.slug, b.logo, b.description, b.history, b.founded_year, b.website, coalesce(t.name, '') as type,
  coalesce(c.name, '') as country, coalesce(i.name, '') as city, x.total,
  b.cover_image, b.heritage, b.rich, b.featured, coalesce(r.name, '') as region, b.seo_title, b.meta_description
from (select s.brand_slug, count(*)::int as total from public.shop_products s where s.listed group by 1) x
join public.brands b on b.slug = x.brand_slug
left join public.brand_types t on t.id = b.brand_type_id
left join public.countries c on c.id = b.country_id
left join public.cities i on i.id = b.city_id
left join public.regions r on r.id = c.region_id;
