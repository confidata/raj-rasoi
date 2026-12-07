-- Drop duplicate / redundant single-column indexes that are already covered
-- by composite indexes (faster INSERT/UPDATE writes and smaller WAL/disk).

drop index if exists customers_rest_phone_idx;
drop index if exists orders_restaurant_id_idx;
drop index if exists orders_table_session_id_idx;
drop index if exists waiter_requests_branch_id_idx;
drop index if exists table_sessions_table_id_idx;
drop index if exists menu_items_restaurant_id_idx;
