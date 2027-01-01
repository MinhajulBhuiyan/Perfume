-- For the panel's product form and inventory page. Removes nothing. Only the secret key (the panel) may use what is added here.

/* Everything the form shows for one product, with the private cost details of each size. */
create function public.product_form(product_id text) returns jsonb language sql stable security invoker set search_path = '' as $$
  select to_jsonb(p) || jsonb_build_object(
    'publish_at', to_char(p.publish_at at time zone 'Europe/London', 'YYYY-MM-DD"T"HH24:MI'), -- the form shows UK time
    'categories', coalesce((select jsonb_agg(x.category_id) from public.product_categories x where x.product_id = p.id), '[]'),
    'collections', coalesce((select jsonb_agg(x.collection_id) from public.product_collections x where x.product_id = p.id), '[]'),
    'seasons', coalesce((select jsonb_agg(x.season_id) from public.product_seasons x where x.product_id = p.id), '[]'),
    'occasions', coalesce((select jsonb_agg(x.occasion_id) from public.product_occasions x where x.product_id = p.id), '[]'),
    'markets', coalesce((select jsonb_agg(x.market_id) from public.product_markets x where x.product_id = p.id), '[]'),
    'sizes', coalesce((select jsonb_agg(to_jsonb(s) || jsonb_build_object('cost_price', c.cost_price, 'supplier', c.supplier, 'purchase_info', c.purchase_info) order by s.ml, s.units)
                       from public.sizes s left join public.size_private c on c.size_id = s.id where s.product_id = p.id), '[]'))
  from public.products p where p.id = product_form.product_id;
$$;

/*
  Saves the form: all of it or nothing. Only what is named in "changes" is written; everything else stays as it is.
  changes: { fields: {column: value}, categories|collections|seasons|occasions|markets: [ids], removed: [size ids],
             sizes: [{ id (null: a new size), fields: {column: value}, private: {column: value} }] }
*/
create function public.save_product_form(the_id text, is_new boolean, changes jsonb) returns void language plpgsql security invoker set search_path = '' as $$
declare
  fields jsonb := coalesce(changes -> 'fields', '{}');
  sizes jsonb := coalesce(changes -> 'sizes', '[]');
  size jsonb;
  the_size bigint;
  link record;
  ids bigint[];
  bad text;
  size_count integer;
begin
  if is_new then
    insert into public.products (id, slug, name, image, added_order)
    values (the_id, the_id, fields ->> 'name', fields ->> 'image', (select coalesce(max(p.added_order), 0) + 1 from public.products p));
  else
    perform 1 from public.products p where p.id = the_id for update;
    if not found then
      raise exception 'This product is no longer in the database.';
    end if;
  end if;

  select k into bad from jsonb_object_keys(fields) k
  where k in ('id', 'slug', 'source_id', 'added_order', 'gender_id') or not exists (
    select 1 from pg_catalog.pg_attribute a where a.attrelid = 'public.products'::regclass and a.attname = k and a.attnum > 0 and not a.attisdropped) limit 1;
  if bad is not null then
    raise exception 'The field "%" cannot be changed.', bad;
  end if;
  select n into bad from (values (fields -> 'top_notes'), (fields -> 'heart_notes'), (fields -> 'base_notes')) v (list)
  cross join lateral jsonb_array_elements_text(coalesce(v.list, '[]')) n where public.item_id('notes', n) is null limit 1;
  if bad is not null then
    raise exception 'The note "%" is not in the list.', bad;
  end if;
  if fields ->> 'publish_at' is not null then
    fields := jsonb_set(fields, '{publish_at}', to_jsonb((fields ->> 'publish_at')::timestamp at time zone 'Europe/London'));
  end if;
  if fields <> '{}' then
    execute (select format('update public.products p set %s from jsonb_populate_record(null::public.products, $1) r where p.id = $2', string_agg(format('%I = r.%I', k, k), ', '))
             from jsonb_object_keys(fields) k) using fields, the_id;
  end if;

  for link in select * from (values ('categories', 'category_id'), ('collections', 'collection_id'), ('seasons', 'season_id'),
                                    ('occasions', 'occasion_id'), ('markets', 'market_id')) v (list, col) loop
    continue when not changes ? link.list;
    ids := array(select jsonb_array_elements_text(changes -> link.list)::bigint);
    execute format('delete from public.%I where product_id = $1 and %I <> all ($2)', 'product_' || link.list, link.col) using the_id, ids;
    execute format('insert into public.%I (product_id, %I) select $1, unnest($2) on conflict do nothing', 'product_' || link.list, link.col) using the_id, ids;
  end loop;
  if changes ? 'categories' then -- "For Him" alone is for men, and so on
    update public.products p set gender_id = (
      select case when count(*) = 1 then min(g.id) end from public.product_categories pc
      join public.categories c on c.id = pc.category_id
      join public.genders g on g.name = case c.name when 'For Him' then 'Men' when 'For Her' then 'Women' else c.name end
      where pc.product_id = the_id)
    where p.id = the_id;
  end if;

  delete from public.sizes s where s.product_id = the_id and s.id in (select jsonb_array_elements_text(coalesce(changes -> 'removed', '[]'))::bigint);
  -- Two sizes can swap places: those that get another ml or pack number first step aside.
  update public.sizes s set ml = 1000, units = 1000 - m.n
  from (select (x ->> 'id')::bigint as id, row_number() over () as n from jsonb_array_elements(sizes) x
        where x ->> 'id' is not null and x -> 'fields' ? 'ml' and x -> 'fields' ? 'units') m
  where s.id = m.id and s.product_id = the_id;
  for size in select x from jsonb_array_elements(sizes) x order by x ->> 'id' is null loop
    fields := coalesce(size -> 'fields', '{}');
    select k into bad from jsonb_object_keys(fields) k where k not in ('ml', 'units', 'price', 'sale_price', 'stock', 'low_stock_limit', 'sku', 'barcode',
      'weight_g', 'tax_setting', 'image', 'active', 'backorder', 'discontinued') limit 1;
    if bad is not null then
      raise exception 'The field "%" cannot be changed.', bad;
    end if;
    the_size := (size ->> 'id')::bigint;
    if the_size is null then
      insert into public.sizes (product_id, ml, units, price)
      values (the_id, (fields ->> 'ml')::integer, (fields ->> 'units')::integer, (fields ->> 'price')::numeric) returning id into the_size;
    elsif not exists (select 1 from public.sizes s where s.id = the_size and s.product_id = the_id) then
      raise exception 'One of the sizes was removed in the meantime. Reload the page and try again.';
    end if;
    if fields <> '{}' then
      execute (select format('update public.sizes s set %s from jsonb_populate_record(null::public.sizes, $1) r where s.id = $2', string_agg(format('%I = r.%I', k, k), ', '))
               from jsonb_object_keys(fields) k) using fields, the_size;
    end if;
    if size ? 'private' then
      insert into public.size_private (size_id) values (the_size) on conflict do nothing;
      update public.size_private c set
        cost_price = case when size -> 'private' ? 'cost_price' then (size -> 'private' ->> 'cost_price')::numeric else c.cost_price end,
        supplier = coalesce(size -> 'private' ->> 'supplier', c.supplier),
        purchase_info = coalesce(size -> 'private' ->> 'purchase_info', c.purchase_info)
      where c.size_id = the_size;
    end if;
  end loop;

  select count(*) into size_count from public.sizes s where s.product_id = the_id;
  if size_count not between 1 and 6 then
    raise exception 'A product needs between 1 and 6 sizes.';
  end if;
end $$;

-- Every size with its stock. level: low is at or below the size's own limit, or below 5 when it has none.
create view public.inventory with (security_invoker = true) as
select s.id, s.product_id, p.name, coalesce(b.name, '') as brand, p.image, p.visible, s.ml, s.units, s.sku, s.stock, s.reserved, s.low_stock_limit, s.discontinued,
  case when s.stock is null then 'in' when s.stock - s.reserved <= 0 then 'out' when s.stock - s.reserved <= coalesce(s.low_stock_limit, 4) then 'low' else 'in' end as level,
  concat_ws(' ', p.name, b.name, s.sku, s.barcode) as search
from public.sizes s join public.products p on p.id = s.product_id left join public.brands b on b.id = p.brand_id;

revoke all on public.inventory from public, anon, authenticated;
grant select on public.inventory to service_role;
revoke execute on function public.product_form(text), public.save_product_form(text, boolean, jsonb) from public, anon, authenticated;
grant execute on function public.product_form(text), public.save_product_form(text, boolean, jsonb) to service_role;
