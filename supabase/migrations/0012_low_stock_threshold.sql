-- Phase 4: the store owner decides when a product counts as "running low".
-- Used by the dashboard, the Inventory page, the products filter and "Only N left" on the product page.
alter table public.store_settings
  add column low_stock_threshold integer not null default 5 check (low_stock_threshold between 0 and 10000);
