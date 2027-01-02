-- The owner's own texts and pictures: website settings, home page, information pages and banners. Only adds.
-- Works with the code from before it, and the code works without it: the shop then shows what is written in the code.

-- One row for each part. A text that is not there is the one in the code (packages/shared/src/site.ts). Everything in it is public.
create table public.site (
  part text primary key check (part in ('business', 'home')),
  content jsonb not null default '{}' check (jsonb_typeof(content) = 'object')
);

create table public.pages (
  slug text primary key check (slug in ('about', 'contact', 'delivery', 'returns', 'privacy', 'terms', 'faq')),
  title text not null check (title <> ''),
  body text not null default '', -- the plain words
  rich jsonb, -- the same with formatting, see packages/shared/src/rich.ts
  meta_description text not null default '',
  published boolean not null default false,
  updated_at timestamptz not null default now(),
  -- A blank such as [delivery time] is never in the shop.
  constraint no_blanks check (not published or concat_ws(' ', title, body, meta_description) !~ '\[[^\]]*\]')
);

create table public.banners (
  id bigint generated always as identity primary key,
  title text not null check (title <> ''),
  text text not null default '',
  link text not null default '',
  button text not null default '',
  image_wide text not null default '',
  image_tall text not null default '', -- for phones; empty: the wide one
  image_alt text not null default '',
  active boolean not null default false,
  starts_on date, -- the first and the last day, both included, in the UK
  ends_on date,
  position integer not null default 1,
  constraint days_in_order check (ends_on >= starts_on)
);

do $$ declare t text; begin
  foreach t in array array['site', 'pages', 'banners'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from public, anon, authenticated, service_role', t);
    execute format('grant select on public.%I to anon, authenticated', t);
    execute format('grant select, insert, update, delete on public.%I to service_role', t);
  end loop;
end $$;
-- The public cannot read a draft, nor a banner that is off or not in its days.
create policy "read all" on public.site for select to anon, authenticated using (true);
create policy "read published" on public.pages for select to anon, authenticated using (published);
create policy "read what is on" on public.banners for select to anon, authenticated using (active
  and (starts_on is null or starts_on <= (now() at time zone 'Europe/London')::date)
  and (ends_on is null or ends_on >= (now() at time zone 'Europe/London')::date));

/* Everything that the shop needs on every page, in one question. The rules above decide what is in it. */
create function public.shop_site() returns jsonb language sql stable security invoker set search_path = '' as $$
  select jsonb_build_object(
    'business', coalesce((select s.content from public.site s where s.part = 'business'), '{}'),
    'home', coalesce((select s.content from public.site s where s.part = 'home'), '{}'),
    'collection', (select c.name from public.collections c join public.site s on s.part = 'home' and s.content ->> 'featured_collection' = c.id::text),
    'pages', coalesce((select jsonb_agg(jsonb_build_object('slug', p.slug, 'title', p.title)) from public.pages p), '[]'),
    'banner', (select to_jsonb(b) - array['active', 'starts_on', 'ends_on', 'position'] from public.banners b order by b.position, b.id limit 1))
$$;
revoke execute on function public.shop_site() from public, anon, authenticated;
grant execute on function public.shop_site() to anon, authenticated, service_role;
