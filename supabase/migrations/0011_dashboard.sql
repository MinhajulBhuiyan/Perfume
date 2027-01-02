-- The dashboard (Section 2, part 2E). Only adds: one index and one function that reads. It works everything out here and gives one
-- short answer. It never reads the cost price or the supplier.

create index orders_created on public.orders (created_at);

/*
  The numbers of the dashboard. The days are days in the UK, and both are included.
  A sale is an order that is Paid, Processing, Shipped or Delivered now. It belongs to the day on which it was placed.
  sales: the perfumes after discount, without delivery. revenue: with delivery.
  Stock, products, customers and the newest orders are always those of now.
*/
create function public.dashboard(from_day date, to_day date) returns jsonb language sql stable security invoker set search_path = '' as $$
  with placed as materialized (
    select o.id, o.status, o.subtotal, o.discount, o.total, o.status in ('Paid', 'Processing', 'Shipped', 'Delivered') as sale
    from public.orders o
    where o.created_at >= from_day::timestamp at time zone 'Europe/London' and o.created_at < (to_day + 1)::timestamp at time zone 'Europe/London'
  ),
  sold as materialized (
    -- The name, brand and region of today; those of the order when the product is deleted. A discount is shared out over the lines.
    select coalesce(p.id, i.name) as product, coalesce(p.name, i.name) as name, coalesce(case when p.id is null then i.brand else b.name end, '') as brand, coalesce(r.name, '') as region,
      i.qty, i.line_total * (1 - o.discount / o.subtotal) as money
    from placed o
    join public.order_items i on i.order_id = o.id
    left join public.products p on p.id = i.product_id
    left join public.brands b on b.id = p.brand_id
    left join public.countries c on c.id = coalesce(p.origin_country_id, b.country_id) -- as in the shop
    left join public.regions r on r.id = c.region_id
    where o.sale
  )
  select jsonb_build_object(
    'orders', t.orders, 'paid_orders', t.paid, 'sales', t.sales, 'revenue', t.revenue, 'average', round(t.revenue / nullif(t.paid, 0), 2),
    'statuses', (select coalesce(jsonb_object_agg(x.status, x.n), '{}') from (select p.status, count(*) as n from placed p group by 1) x),
    'best_products', (select coalesce(jsonb_agg(x order by x.qty desc, x.money desc, x.name), '[]') from (
      select min(s.name) as name, sum(s.qty) as qty, round(sum(s.money), 2) as money from sold s group by s.product order by 2 desc, 3 desc, 1 limit 5) x),
    'best_brands', (select coalesce(jsonb_agg(x order by x.qty desc, x.money desc, x.name), '[]') from (
      select s.brand as name, sum(s.qty) as qty, round(sum(s.money), 2) as money from sold s group by 1 order by 2 desc, 3 desc, 1 limit 5) x),
    'best_regions', (select coalesce(jsonb_agg(x order by x.qty desc, x.money desc, x.name), '[]') from (
      select s.region as name, sum(s.qty) as qty, round(sum(s.money), 2) as money from sold s group by 1 order by 2 desc, 3 desc, 1 limit 5) x),
    'customers', (select count(*) from public.customers),
    'products', (select count(*) from public.products),
    'active_products', (select count(*) from public.shop_products),
    'stock', (select jsonb_build_object('out', count(*) filter (where v.level = 'out'), 'low', count(*) filter (where v.level = 'low'),
      'uncounted', count(*) filter (where v.stock is null and not v.discontinued)) from public.inventory v), -- the rule of the Inventory page
    'recent_orders', (select coalesce(jsonb_agg(x order by x.id desc), '[]') from (
      select o.id, o.number, o.status, o.created_at, o.name, o.total from public.orders o order by o.id desc limit 5) x),
    'recent_customers', (select coalesce(jsonb_agg(x order by x.last_order_at desc, x.id), '[]') from (
      select c.id, c.name, c.email, c.last_order_at from public.customers c order by c.last_order_at desc, c.id limit 5) x))
  from (select count(*) as orders, count(*) filter (where p.sale) as paid, coalesce(sum(p.subtotal - p.discount) filter (where p.sale), 0) as sales,
      coalesce(sum(p.total) filter (where p.sale), 0) as revenue from placed p) t
$$;
revoke execute on function public.dashboard(date, date) from public, anon, authenticated;
grant execute on function public.dashboard(date, date) to service_role;
