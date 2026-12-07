-- Production Security Hardening & Missing FK Indexes
-- 1. Hide restaurant_tables.table_pin from anon (prevent reading PINs via Data API).
-- 2. Revoke public/anon/authenticated EXECUTE on SECURITY DEFINER RPC increment_coupon_usage.
-- 3. Add explicit WITH CHECK clauses to all UPDATE policies missing them.
-- 4. Add missing foreign-key indexes for join/delete performance.

-- 1. Column-level protection on restaurant_tables.table_pin
revoke select on restaurant_tables from anon;
grant select (id, branch_id, label, status, pin_required, created_at, updated_at)
  on restaurant_tables to anon;

-- 2. Lock down SECURITY DEFINER RPC
revoke all on function increment_coupon_usage(uuid) from public, anon, authenticated;
grant execute on function increment_coupon_usage(uuid) to service_role;

-- 3. Add explicit WITH CHECK clauses to UPDATE policies
drop policy if exists "profiles_update_own" on profiles;
create policy "profiles_update_own" on profiles for update
  using (id = auth.uid())
  with check (id = auth.uid());

drop policy if exists "templates_platform_admin_update" on templates;
create policy "templates_platform_admin_update" on templates for update
  using (is_platform_admin())
  with check (is_platform_admin());

drop policy if exists "restaurant_themes_member_update" on restaurant_themes;
create policy "restaurant_themes_member_update" on restaurant_themes for update
  using (is_restaurant_member(restaurant_id) or is_platform_admin())
  with check (is_restaurant_member(restaurant_id) or is_platform_admin());

drop policy if exists "subscription_plans_platform_admin_update" on subscription_plans;
create policy "subscription_plans_platform_admin_update" on subscription_plans for update
  using (is_platform_admin())
  with check (is_platform_admin());

drop policy if exists "subscriptions_platform_admin_update" on subscriptions;
create policy "subscriptions_platform_admin_update" on subscriptions for update
  using (is_platform_admin())
  with check (is_platform_admin());

drop policy if exists "menu_images_manager_update" on storage.objects;
create policy "menu_images_manager_update" on storage.objects for update
  using (
    bucket_id in ('menu-images', 'restaurant-branding')
    and owns_storage_object_restaurant(name)
  )
  with check (
    bucket_id in ('menu-images', 'restaurant-branding')
    and owns_storage_object_restaurant(name)
  );

-- 4. Missing foreign-key indexes
create index if not exists coupons_offer_id_idx on coupons (offer_id);
create index if not exists feedback_order_id_idx on feedback (order_id);
create index if not exists order_items_item_id_idx on order_items (item_id);
create index if not exists orders_customer_id_idx on orders (customer_id);
create index if not exists orders_coupon_id_idx on orders (coupon_id);
create index if not exists payments_order_id_idx on payments (order_id);
create index if not exists waiter_requests_table_id_idx on waiter_requests (table_id);
