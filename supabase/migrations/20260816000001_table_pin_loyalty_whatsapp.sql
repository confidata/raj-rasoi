-- Table PIN security, Loyalty Stamp settings, and WhatsApp Review URL.

alter table restaurant_tables
  add column if not exists table_pin text not null default lpad(floor(random() * 9000 + 1000)::text, 4, '0'),
  add column if not exists pin_required boolean not null default true;

-- Parcel / takeaway orders don't require a table PIN by default.
update restaurant_tables
set pin_required = false
where lower(label) = 'parcel';

alter table restaurants
  add column if not exists google_review_url text,
  add column if not exists loyalty_stamps_required integer not null default 5,
  add column if not exists loyalty_reward_text text not null default '₹100 Off on your next order',
  add column if not exists loyalty_min_order integer not null default 200;

alter table table_sessions
  add column if not exists customer_id uuid references customers (id) on delete set null;
