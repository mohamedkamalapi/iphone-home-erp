-- iPhone Home ERP — schema (Supabase / Postgres)
-- 0001_schema.sql : tables, keys, constraints, soft deletes, branch scoping

create extension if not exists "pgcrypto";

-- ---------- helpers ----------
create or replace function public.touch_updated_at() returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end $$;

-- ---------- org ----------
create table if not exists branches (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  address text,
  phone text,
  is_main boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table if not exists roles (
  key text primary key,                -- owner | manager | cashier | technician | accountant
  name text not null,
  permissions jsonb not null default '{}'::jsonb,
  discount_limit numeric(5,2) not null default 0,
  price_edit boolean not null default false,
  refund boolean not null default false
);

create table if not exists profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null,
  email text,
  phone text,
  role text not null references roles(key) default 'cashier',
  branch_id uuid references branches(id),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists settings (
  id boolean primary key default true check (id),
  store_name text not null default 'iPhone Home',
  legal_name text,
  address text,
  phone1 text,
  phone2 text,
  tax_no text,
  currency text not null default 'EGP',
  tax_rate numeric(5,2) not null default 14,
  tax_enabled boolean not null default false,
  logo_url text,
  label_size text not null default '50x30',
  receipt_footer text,
  barcode_prefix text not null default '20',
  theme text not null default 'dark',
  lang text not null default 'ar',
  updated_at timestamptz not null default now()
);

-- ---------- catalog ----------
create table if not exists categories (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  parent_id uuid references categories(id),
  icon text,
  created_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table if not exists brands (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  created_at timestamptz not null default now()
);

create table if not exists suppliers (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  company text,
  phone text,
  address text,
  terms_days int not null default 0,
  opening_balance numeric(14,2) not null default 0,
  note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table if not exists products (
  id uuid primary key default gen_random_uuid(),
  sku text unique,
  name text not null,
  brand_id uuid references brands(id),
  category_id uuid references categories(id),
  model text,
  condition text not null default 'new' check (condition in ('new','used','openbox')),
  warranty_months int not null default 12,
  min_stock int not null default 2,
  supplier_id uuid references suppliers(id),
  track_imei boolean not null default false,
  image_url text,
  active boolean not null default true,
  branch_id uuid references branches(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table if not exists product_variants (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references products(id) on delete cascade,
  label text not null default 'افتراضي',
  storage text,
  color text,
  barcode text not null unique,
  cost numeric(14,2) not null default 0,
  price numeric(14,2) not null default 0,
  wholesale numeric(14,2) not null default 0,
  stock numeric(14,2) not null default 0,
  branch_id uuid references branches(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table if not exists imei_units (
  id uuid primary key default gen_random_uuid(),
  variant_id uuid not null references product_variants(id) on delete cascade,
  imei text not null unique,
  status text not null default 'in_stock' check (status in ('in_stock','sold','returned','defect')),
  sale_id uuid,
  purchase_id uuid,
  warranty_months int not null default 12,
  created_at timestamptz not null default now()
);

create table if not exists stock_movements (
  id uuid primary key default gen_random_uuid(),
  variant_id uuid not null references product_variants(id) on delete cascade,
  product_id uuid references products(id),
  type text not null check (type in ('in','out','adjust','return_in','return_out','transfer')),
  qty numeric(14,2) not null,
  ref text,
  note text,
  branch_id uuid references branches(id),
  user_id uuid references profiles(id),
  created_at timestamptz not null default now()
);

-- ---------- purchasing ----------
create table if not exists purchase_invoices (
  id uuid primary key default gen_random_uuid(),
  no text not null unique,
  supplier_id uuid not null references suppliers(id),
  subtotal numeric(14,2) not null default 0,
  discount numeric(14,2) not null default 0,
  total numeric(14,2) not null default 0,
  paid numeric(14,2) not null default 0,
  due_date date,
  status text not null default 'credit' check (status in ('paid','partial','credit')),
  attachment_url text,
  note text,
  branch_id uuid references branches(id),
  user_id uuid references profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table if not exists purchase_items (
  id uuid primary key default gen_random_uuid(),
  purchase_id uuid not null references purchase_invoices(id) on delete cascade,
  variant_id uuid references product_variants(id),
  name text not null,
  qty numeric(14,2) not null,
  cost numeric(14,2) not null,
  barcode text
);

create table if not exists supplier_payments (
  id uuid primary key default gen_random_uuid(),
  supplier_id uuid not null references suppliers(id),
  account_id uuid,
  amount numeric(14,2) not null,
  note text,
  user_id uuid references profiles(id),
  created_at timestamptz not null default now()
);

create table if not exists purchase_returns (
  id uuid primary key default gen_random_uuid(),
  purchase_id uuid references purchase_invoices(id),
  supplier_id uuid not null references suppliers(id),
  total numeric(14,2) not null default 0,
  note text,
  user_id uuid references profiles(id),
  created_at timestamptz not null default now()
);

-- ---------- customers & sales ----------
create table if not exists customers (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  phone text,
  national_id text,
  address text,
  note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table if not exists sales (
  id uuid primary key default gen_random_uuid(),
  no text not null unique,
  customer_id uuid references customers(id),
  subtotal numeric(14,2) not null default 0,
  line_discount numeric(14,2) not null default 0,
  invoice_discount numeric(14,2) not null default 0,
  discount_type text not null default 'amount' check (discount_type in ('amount','percent')),
  tax_rate numeric(5,2) not null default 0,
  tax numeric(14,2) not null default 0,
  total numeric(14,2) not null default 0,
  paid numeric(14,2) not null default 0,
  change numeric(14,2) not null default 0,
  status text not null default 'completed' check (status in ('completed','refunded','held')),
  shift_id uuid,
  notes text,
  branch_id uuid references branches(id),
  user_id uuid references profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table if not exists sale_items (
  id uuid primary key default gen_random_uuid(),
  sale_id uuid not null references sales(id) on delete cascade,
  variant_id uuid references product_variants(id),
  name text not null,
  qty numeric(14,2) not null,
  price numeric(14,2) not null,
  list_price numeric(14,2) not null,
  cost numeric(14,2) not null,
  discount numeric(14,2) not null default 0,
  imei text,
  reason text
);

create table if not exists payments (
  id uuid primary key default gen_random_uuid(),
  sale_id uuid references sales(id) on delete cascade,
  method text not null check (method in ('cash','bank','instapay','card','wallet','installment')),
  amount numeric(14,2) not null,
  account_id uuid,
  ref text,
  created_at timestamptz not null default now()
);

create table if not exists installment_plans (
  id uuid primary key default gen_random_uuid(),
  no text not null unique,
  customer_id uuid not null references customers(id),
  sale_id uuid references sales(id),
  total numeric(14,2) not null,
  down_payment numeric(14,2) not null default 0,
  months int not null,
  start_date date not null default current_date,
  status text not null default 'active' check (status in ('active','settled','late','cancelled')),
  note text,
  created_at timestamptz not null default now()
);

create table if not exists installments (
  id uuid primary key default gen_random_uuid(),
  plan_id uuid not null references installment_plans(id) on delete cascade,
  no int not null,
  due_date date not null,
  amount numeric(14,2) not null,
  paid numeric(14,2) not null default 0,
  paid_at timestamptz,
  account_id uuid
);

-- ---------- repairs ----------
create table if not exists repair_tickets (
  id uuid primary key default gen_random_uuid(),
  no text not null unique,
  customer_id uuid not null references customers(id),
  device text not null,
  model text,
  imei text,
  issue text,
  condition text,
  estimate numeric(14,2) not null default 0,
  labor numeric(14,2) not null default 0,
  deposit numeric(14,2) not null default 0,
  technician_id uuid references profiles(id),
  status text not null default 'received'
    check (status in ('waiting','received','progress','ready','delivered','cancelled','unrepairable')),
  token text unique,
  notes text,
  delivered_at timestamptz,
  branch_id uuid references branches(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table if not exists repair_parts (
  id uuid primary key default gen_random_uuid(),
  ticket_id uuid not null references repair_tickets(id) on delete cascade,
  variant_id uuid references product_variants(id),
  name text not null,
  qty numeric(14,2) not null default 1,
  cost numeric(14,2) not null default 0
);

-- ---------- finance ----------
create table if not exists accounts (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  type text not null check (type in ('cash','bank','wallet')),
  provider text,
  opening numeric(14,2) not null default 0,
  branch_id uuid references branches(id),
  created_at timestamptz not null default now()
);

create table if not exists expense_categories (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  recurring boolean not null default false
);

create table if not exists expenses (
  id uuid primary key default gen_random_uuid(),
  category_id uuid references expense_categories(id),
  account_id uuid references accounts(id),
  amount numeric(14,2) not null,
  note text,
  user_id uuid references profiles(id),
  branch_id uuid references branches(id),
  created_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table if not exists employees (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  phone text,
  role text references roles(key),
  salary numeric(14,2) not null default 0,
  hired_at date,
  active boolean not null default true
);

create table if not exists salaries (
  id uuid primary key default gen_random_uuid(),
  employee_id uuid not null references employees(id),
  amount numeric(14,2) not null,
  advance numeric(14,2) not null default 0,
  account_id uuid references accounts(id),
  note text,
  created_at timestamptz not null default now()
);

create table if not exists shifts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references profiles(id),
  opened_at timestamptz not null default now(),
  closed_at timestamptz,
  opening_cash numeric(14,2) not null default 0,
  closing_cash numeric(14,2),
  expected_cash numeric(14,2),
  variance numeric(14,2),
  note text
);

create table if not exists transactions (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references accounts(id),
  direction text not null check (direction in ('in','out')),
  amount numeric(14,2) not null,
  category text,
  ref text,
  note text,
  user_id uuid references profiles(id),
  created_at timestamptz not null default now()
);

create table if not exists journal_entries (
  id uuid primary key default gen_random_uuid(),
  ref text,
  memo text,
  created_at timestamptz not null default now()
);

create table if not exists journal_lines (
  id uuid primary key default gen_random_uuid(),
  entry_id uuid not null references journal_entries(id) on delete cascade,
  account text not null,
  debit numeric(14,2) not null default 0,
  credit numeric(14,2) not null default 0
);

create table if not exists audit_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references profiles(id),
  action text not null,
  entity text,
  entity_id text,
  detail text,
  created_at timestamptz not null default now()
);

-- updated_at triggers
do $$
declare t text;
begin
  foreach t in array array['branches','profiles','suppliers','products','product_variants','purchase_invoices','customers','sales','repair_tickets']
  loop
    execute format('drop trigger if exists trg_touch_%1$s on %1$s', t);
    execute format('create trigger trg_touch_%1$s before update on %1$s for each row execute function public.touch_updated_at()', t);
  end loop;
end $$;
