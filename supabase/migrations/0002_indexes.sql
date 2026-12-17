-- 0002_indexes.sql — hot lookups: barcode, IMEI, phone, dates

create extension if not exists pg_trgm;

create index if not exists idx_products_category on products(category_id) where deleted_at is null;
create index if not exists idx_products_brand on products(brand_id);
create index if not exists idx_products_name_trgm on products using gin (name gin_trgm_ops);
create index if not exists idx_variants_product on product_variants(product_id);
create index if not exists idx_variants_barcode on product_variants(barcode);
create index if not exists idx_imei on imei_units(imei);
create index if not exists idx_imei_variant_status on imei_units(variant_id, status);
create index if not exists idx_movements_variant_at on stock_movements(variant_id, created_at desc);
create index if not exists idx_sales_at on sales(created_at desc);
create index if not exists idx_sales_customer on sales(customer_id);
create index if not exists idx_sales_user on sales(user_id);
create index if not exists idx_sale_items_sale on sale_items(sale_id);
create index if not exists idx_sale_items_variant on sale_items(variant_id);
create index if not exists idx_customers_phone on customers(phone);
create index if not exists idx_customers_name_trgm on customers using gin (name gin_trgm_ops);
create index if not exists idx_suppliers_phone on suppliers(phone);
create index if not exists idx_purchases_supplier on purchase_invoices(supplier_id);
create index if not exists idx_purchases_at on purchase_invoices(created_at desc);
create index if not exists idx_installments_plan on installments(plan_id);
create index if not exists idx_installments_due on installments(due_date) where paid = 0;
create index if not exists idx_repairs_status on repair_tickets(status);
create index if not exists idx_repairs_customer on repair_tickets(customer_id);
create index if not exists idx_repairs_token on repair_tickets(token);
create index if not exists idx_transactions_account_at on transactions(account_id, created_at desc);
create index if not exists idx_expenses_at on expenses(created_at desc);
create index if not exists idx_audit_at on audit_logs(created_at desc);
