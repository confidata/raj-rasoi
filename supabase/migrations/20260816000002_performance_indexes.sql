-- Composite performance indexes for long-term scale (100,000+ orders/rows).

create index if not exists orders_rest_created_idx
  on orders (restaurant_id, created_at desc);

create index if not exists orders_session_status_idx
  on orders (table_session_id, status);

create index if not exists bills_rest_status_created_idx
  on bills (restaurant_id, status, created_at desc);

create index if not exists bills_rest_closed_idx
  on bills (restaurant_id, closed_at desc)
  where status = 'paid';

create index if not exists waiter_requests_branch_created_idx
  on waiter_requests (branch_id, created_at desc);

create index if not exists table_sessions_table_opened_idx
  on table_sessions (table_id, opened_at desc);

create index if not exists menu_items_rest_sort_idx
  on menu_items (restaurant_id, sort_order);

create index if not exists customers_rest_phone_idx
  on customers (restaurant_id, phone);
