-- 0004_functions.sql — barcode generation, stock ledger trigger, journal posting,
-- sale/purchase posting functions and dashboard helpers.

-- ---------- barcode ----------
create sequence if not exists barcode_seq start 1000000001;

create or replace function public.next_barcode(prefix text default '20') returns text language plpgsql as $$
declare
  body text; s int := 0; i int; chk int;
begin
  body := prefix || lpad((nextval('barcode_seq'))::text, 10, '0');
  body := substr(body, 1, 12);
  for i in 1..12 loop
    s := s + (substr(body, i, 1))::int * case when i % 2 = 1 then 1 else 3 end;
  end loop;
  chk := (10 - (s % 10)) % 10;
  return body || chk::text;
end $$;

-- ---------- stock ledger ----------
create or replace function public.apply_stock_movement() returns trigger language plpgsql as $$
begin
  update product_variants
     set stock = stock + case when new.type in ('in','return_in') then new.qty
                              when new.type in ('out','return_out') then -new.qty
                              else new.qty end
   where id = new.variant_id;
  return new;
end $$;

drop trigger if exists trg_apply_stock on stock_movements;
create trigger trg_apply_stock after insert on stock_movements
for each row execute function public.apply_stock_movement();

-- keep IMEI status in sync with sales
create or replace function public.mark_imei_sold() returns trigger language plpgsql as $$
begin
  if new.imei is not null then
    update imei_units set status = 'sold', sale_id = new.sale_id where imei = new.imei;
  end if;
  return new;
end $$;

drop trigger if exists trg_imei_sold on sale_items;
create trigger trg_imei_sold after insert on sale_items
for each row execute function public.mark_imei_sold();

-- ---------- journal ----------
create or replace function public.post_journal(p_ref text, p_memo text, p_lines jsonb) returns uuid language plpgsql as $$
declare eid uuid;
begin
  insert into journal_entries(ref, memo) values (p_ref, p_memo) returning id into eid;
  insert into journal_lines(entry_id, account, debit, credit)
  select eid, x->>'account', coalesce((x->>'debit')::numeric, 0), coalesce((x->>'credit')::numeric, 0)
  from jsonb_array_elements(p_lines) x;
  return eid;
end $$;

-- ---------- sale posting ----------
create or replace function public.post_sale(p_sale uuid) returns void language plpgsql as $$
declare s sales; it sale_items; cogs numeric := 0; net numeric; paid numeric;
begin
  select * into s from sales where id = p_sale;

  for it in select * from sale_items where sale_id = p_sale loop
    insert into stock_movements(variant_id, product_id, type, qty, ref, user_id, branch_id)
    select it.variant_id, pv.product_id, 'out', it.qty, s.no, s.user_id, s.branch_id
    from product_variants pv where pv.id = it.variant_id;
    cogs := cogs + it.cost * it.qty;
  end loop;

  select coalesce(sum(amount), 0) into paid from payments where sale_id = p_sale and method <> 'installment';
  net := s.subtotal - s.line_discount - s.invoice_discount;

  perform public.post_journal(s.no, 'فاتورة بيع', jsonb_build_array(
    jsonb_build_object('account','الخزنة / البنوك','debit',paid,'credit',0),
    jsonb_build_object('account','عملاء (تقسيط)','debit',s.total - paid,'credit',0),
    jsonb_build_object('account','إيرادات المبيعات','debit',0,'credit',net),
    jsonb_build_object('account','ضريبة القيمة المضافة','debit',0,'credit',s.tax),
    jsonb_build_object('account','تكلفة المبيعات','debit',cogs,'credit',0),
    jsonb_build_object('account','المخزون','debit',0,'credit',cogs)
  ));
end $$;

-- ---------- purchase posting ----------
create or replace function public.post_purchase(p_id uuid) returns void language plpgsql as $$
declare p purchase_invoices; it purchase_items;
begin
  select * into p from purchase_invoices where id = p_id;
  for it in select * from purchase_items where purchase_id = p_id loop
    insert into stock_movements(variant_id, product_id, type, qty, ref, user_id, branch_id)
    select it.variant_id, pv.product_id, 'in', it.qty, p.no, p.user_id, p.branch_id
    from product_variants pv where pv.id = it.variant_id;
    update product_variants set cost = it.cost where id = it.variant_id;
  end loop;

  perform public.post_journal(p.no, 'فاتورة مشتريات', jsonb_build_array(
    jsonb_build_object('account','المخزون','debit',p.total,'credit',0),
    jsonb_build_object('account','الخزنة / البنوك','debit',0,'credit',p.paid),
    jsonb_build_object('account','موردون','debit',0,'credit',p.total - p.paid)
  ));
end $$;

-- ---------- installment schedule ----------
create or replace function public.build_installments(p_plan uuid) returns void language plpgsql as $$
declare pl installment_plans; per numeric; financed numeric; m int;
begin
  select * into pl from installment_plans where id = p_plan;
  delete from installments where plan_id = p_plan;
  financed := pl.total - pl.down_payment;
  per := round(financed / pl.months, 2);
  for m in 1..pl.months loop
    insert into installments(plan_id, no, due_date, amount)
    values (p_plan, m, (pl.start_date + (m || ' month')::interval)::date,
            case when m = pl.months then financed - per * (pl.months - 1) else per end);
  end loop;
end $$;

-- ---------- dashboard helpers ----------
create or replace function public.kpis(p_from timestamptz, p_to timestamptz)
returns table(revenue numeric, cogs numeric, expenses numeric, net_profit numeric, items numeric)
language sql stable as $$
  with s as (
    select coalesce(sum(total),0) rev, coalesce(sum(si.cost * si.qty),0) c
    from sales left join sale_items si on si.sale_id = sales.id
    where sales.status = 'completed' and sales.created_at >= p_from and sales.created_at < p_to
  ), e as (
    select coalesce(sum(amount),0) ex from expenses where created_at >= p_from and created_at < p_to
  )
  select s.rev, s.c, e.ex, s.rev - s.c - e.ex, 0 from s, e
$$;

create or replace function public.account_balance(p_account uuid) returns numeric language sql stable as $$
  select a.opening
       + coalesce((select sum(amount) from transactions where account_id = a.id and direction = 'in'), 0)
       - coalesce((select sum(amount) from transactions where account_id = a.id and direction = 'out'), 0)
  from accounts a where a.id = p_account
$$;

create or replace function public.customer_balance(p_customer uuid) returns numeric language sql stable as $$
  select coalesce(sum(i.amount - i.paid), 0)
  from installments i join installment_plans p on p.id = i.plan_id
  where p.customer_id = p_customer
$$;

create or replace function public.supplier_balance(p_supplier uuid) returns numeric language sql stable as $$
  select s.opening_balance
       + coalesce((select sum(total - paid) from purchase_invoices where supplier_id = s.id), 0)
       - coalesce((select sum(amount) from supplier_payments where supplier_id = s.id), 0)
  from suppliers s where s.id = p_supplier
$$;
