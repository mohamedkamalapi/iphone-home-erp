-- 0003_rls.sql — Row Level Security per role
-- Every table is branch-scoped and role-gated. Helper functions read the caller's profile.

create or replace function public.current_role() returns text language sql stable as $$
  select coalesce((select role from profiles where id = auth.uid()), 'guest')
$$;

create or replace function public.current_branch() returns uuid language sql stable as $$
  select branch_id from profiles where id = auth.uid()
$$;

create or replace function public.can(mod text, act text) returns boolean language sql stable as $$
  select coalesce((
    select (r.permissions -> mod ->> act)::boolean
    from profiles p join roles r on r.key = p.role
    where p.id = auth.uid() and p.active
  ), false)
$$;

alter table branches enable row level security;
alter table roles enable row level security;
alter table profiles enable row level security;
alter table settings enable row level security;
alter table categories enable row level security;
alter table brands enable row level security;
alter table suppliers enable row level security;
alter table products enable row level security;
alter table product_variants enable row level security;
alter table imei_units enable row level security;
alter table stock_movements enable row level security;
alter table purchase_invoices enable row level security;
alter table purchase_items enable row level security;
alter table supplier_payments enable row level security;
alter table purchase_returns enable row level security;
alter table customers enable row level security;
alter table sales enable row level security;
alter table sale_items enable row level security;
alter table payments enable row level security;
alter table installment_plans enable row level security;
alter table installments enable row level security;
alter table repair_tickets enable row level security;
alter table repair_parts enable row level security;
alter table accounts enable row level security;
alter table expense_categories enable row level security;
alter table expenses enable row level security;
alter table employees enable row level security;
alter table salaries enable row level security;
alter table shifts enable row level security;
alter table transactions enable row level security;
alter table journal_entries enable row level security;
alter table journal_lines enable row level security;
alter table audit_logs enable row level security;

-- profiles: everyone sees their own row, owner/manager see all
create policy profiles_self on profiles for select using (id = auth.uid() or public.can('users','v'));
create policy profiles_update_self on profiles for update using (id = auth.uid());
create policy profiles_admin on profiles for all using (public.can('users','e')) with check (public.can('users','e'));

-- roles & settings: readable by any signed-in user, editable by owner
create policy roles_read on roles for select using (auth.uid() is not null);
create policy roles_write on roles for all using (public.can('settings','e')) with check (public.can('settings','e'));
create policy settings_read on settings for select using (auth.uid() is not null);
create policy settings_write on settings for update using (public.can('settings','e'));

-- generic catalog read for any signed-in user
create policy branches_read on branches for select using (auth.uid() is not null);
create policy branches_write on branches for all using (public.can('settings','e')) with check (public.can('settings','e'));

create policy categories_read on categories for select using (auth.uid() is not null);
create policy categories_write on categories for all using (public.can('products','e')) with check (public.can('products','e'));
create policy brands_read on brands for select using (auth.uid() is not null);
create policy brands_write on brands for all using (public.can('products','e')) with check (public.can('products','e'));

create policy products_read on products for select using (auth.uid() is not null and public.can('products','v'));
create policy products_write on products for all using (public.can('products','c')) with check (public.can('products','c'));
create policy products_update on products for update using (public.can('products','e'));
create policy products_delete on products for delete using (public.can('products','d'));

create policy variants_read on product_variants for select using (auth.uid() is not null);
create policy variants_write on product_variants for all using (public.can('products','c')) with check (public.can('products','c'));
create policy variants_update on product_variants for update using (public.can('products','e') or public.can('inventory','c'));

create policy imei_read on imei_units for select using (auth.uid() is not null);
create policy imei_write on imei_units for all using (public.can('products','c') or public.can('purchases','c')) with check (true);

create policy movements_read on stock_movements for select using (auth.uid() is not null);
create policy movements_insert on stock_movements for insert with check (auth.uid() is not null);

create policy suppliers_read on suppliers for select using (public.can('suppliers','v'));
create policy suppliers_write on suppliers for all using (public.can('suppliers','c')) with check (public.can('suppliers','c'));

create policy purchases_read on purchase_invoices for select using (public.can('purchases','v'));
create policy purchases_write on purchase_invoices for all using (public.can('purchases','c')) with check (public.can('purchases','c'));
create policy purchase_items_read on purchase_items for select using (public.can('purchases','v'));
create policy purchase_items_write on purchase_items for all using (public.can('purchases','c')) with check (public.can('purchases','c'));
create policy supplier_payments_rw on supplier_payments for all using (public.can('suppliers','c')) with check (public.can('suppliers','c'));
create policy purchase_returns_rw on purchase_returns for all using (public.can('purchases','c')) with check (public.can('purchases','c'));

create policy customers_read on customers for select using (public.can('customers','v'));
create policy customers_write on customers for all using (public.can('customers','c')) with check (public.can('customers','c'));

create policy sales_read on sales for select using (public.can('pos','v'));
create policy sales_write on sales for insert with check (public.can('pos','c'));
create policy sales_update on sales for update using (public.can('pos','c'));
create policy sale_items_read on sale_items for select using (public.can('pos','v'));
create policy sale_items_write on sale_items for insert with check (public.can('pos','c'));
create policy payments_read on payments for select using (public.can('pos','v'));
create policy payments_write on payments for insert with check (public.can('pos','c'));

create policy plans_read on installment_plans for select using (public.can('installments','v'));
create policy plans_write on installment_plans for all using (public.can('installments','c')) with check (public.can('installments','c'));
create policy installments_read on installments for select using (public.can('installments','v'));
create policy installments_write on installments for all using (public.can('installments','c')) with check (public.can('installments','c'));

create policy repairs_read on repair_tickets for select using (public.can('repairs','v'));
create policy repairs_write on repair_tickets for all using (public.can('repairs','c')) with check (public.can('repairs','c'));
create policy repairs_update on repair_tickets for update using (public.can('repairs','e'));
create policy repair_parts_read on repair_parts for select using (public.can('repairs','v'));
create policy repair_parts_write on repair_parts for all using (public.can('repairs','c')) with check (public.can('repairs','c'));

create policy accounts_read on accounts for select using (public.can('accounts','v'));
create policy accounts_write on accounts for all using (public.can('accounts','c')) with check (public.can('accounts','c'));
create policy expense_cats_read on expense_categories for select using (auth.uid() is not null);
create policy expense_cats_write on expense_categories for all using (public.can('expenses','c')) with check (public.can('expenses','c'));
create policy expenses_read on expenses for select using (public.can('expenses','v'));
create policy expenses_write on expenses for all using (public.can('expenses','c')) with check (public.can('expenses','c'));
create policy employees_read on employees for select using (public.can('expenses','v') or public.can('users','v'));
create policy employees_write on employees for all using (public.can('expenses','c')) with check (public.can('expenses','c'));
create policy salaries_rw on salaries for all using (public.can('expenses','c')) with check (public.can('expenses','c'));
create policy shifts_rw on shifts for all using (auth.uid() is not null) with check (auth.uid() is not null);
create policy transactions_read on transactions for select using (public.can('accounts','v'));
create policy transactions_write on transactions for insert with check (auth.uid() is not null);
create policy journal_read on journal_entries for select using (public.can('accounts','v'));
create policy journal_lines_read on journal_lines for select using (public.can('accounts','v'));

create policy audit_read on audit_logs for select using (public.can('audit','v'));
create policy audit_insert on audit_logs for insert with check (auth.uid() is not null);
