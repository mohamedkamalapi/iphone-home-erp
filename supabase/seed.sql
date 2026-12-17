-- seed.sql — roles, settings, branches, catalog, accounts, demo master data
-- Run after the migrations:  supabase db reset  (or paste in SQL editor)

insert into roles(key, name, permissions, discount_limit, price_edit, refund) values
('owner','صاحب المحل','{"dashboard":{"v":true,"c":true,"e":true,"d":true,"x":true},"pos":{"v":true,"c":true,"e":true,"d":true,"x":true},"products":{"v":true,"c":true,"e":true,"d":true,"x":true},"inventory":{"v":true,"c":true,"e":true,"d":true,"x":true},"purchases":{"v":true,"c":true,"e":true,"d":true,"x":true},"suppliers":{"v":true,"c":true,"e":true,"d":true,"x":true},"customers":{"v":true,"c":true,"e":true,"d":true,"x":true},"installments":{"v":true,"c":true,"e":true,"d":true,"x":true},"repairs":{"v":true,"c":true,"e":true,"d":true,"x":true},"accounts":{"v":true,"c":true,"e":true,"d":true,"x":true},"expenses":{"v":true,"c":true,"e":true,"d":true,"x":true},"reports":{"v":true,"c":true,"e":true,"d":true,"x":true},"settings":{"v":true,"c":true,"e":true,"d":true,"x":true},"users":{"v":true,"c":true,"e":true,"d":true,"x":true},"audit":{"v":true,"c":true,"e":true,"d":true,"x":true}}',100,true,true),
('manager','مدير','{"dashboard":{"v":true,"c":true,"e":true,"d":true,"x":true},"pos":{"v":true,"c":true,"e":true,"x":true},"products":{"v":true,"c":true,"e":true,"d":true,"x":true},"inventory":{"v":true,"c":true,"e":true,"x":true},"purchases":{"v":true,"c":true,"e":true,"x":true},"suppliers":{"v":true,"c":true,"e":true,"x":true},"customers":{"v":true,"c":true,"e":true,"d":true,"x":true},"installments":{"v":true,"c":true,"e":true,"x":true},"repairs":{"v":true,"c":true,"e":true,"x":true},"accounts":{"v":true,"c":true,"e":true,"x":true},"expenses":{"v":true,"c":true,"e":true,"d":true,"x":true},"reports":{"v":true,"x":true},"settings":{"v":true,"e":true},"users":{"v":true},"audit":{"v":true,"x":true}}',25,true,true),
('cashier','كاشير','{"dashboard":{"v":true},"pos":{"v":true,"c":true},"products":{"v":true},"inventory":{"v":true},"customers":{"v":true,"c":true},"installments":{"v":true},"repairs":{"v":true,"c":true}}',10,false,false),
('technician','فني صيانة','{"dashboard":{"v":true},"products":{"v":true},"inventory":{"v":true},"customers":{"v":true,"c":true},"repairs":{"v":true,"c":true,"e":true}}',0,false,false),
('accountant','محاسب','{"dashboard":{"v":true},"accounts":{"v":true,"c":true,"e":true,"d":true,"x":true},"expenses":{"v":true,"c":true,"e":true,"d":true,"x":true},"reports":{"v":true,"x":true},"customers":{"v":true},"installments":{"v":true,"c":true},"suppliers":{"v":true},"purchases":{"v":true},"settings":{"v":true},"audit":{"v":true,"x":true}}',0,false,false)
on conflict (key) do update set name = excluded.name, permissions = excluded.permissions;

insert into settings(store_name, legal_name, address, phone1, phone2, tax_no, currency, tax_rate, tax_enabled, receipt_footer)
values ('آيفون هوم','آيفون هوم للهواتف المحمولة','١٢ شارع الجمهورية، وسط البلد، القاهرة','0100 123 4567','02 2575 8899','٢٤٥-٨٨٩-١٢٣','EGP',14,false,'شكرًا لتعاملكم مع آيفون هوم — الضمان لا يشمل الكسر أو السوائل')
on conflict (id) do nothing;

insert into branches(name, address, phone, is_main) values ('الفرع الرئيسي','١٢ شارع الجمهورية، وسط البلد، القاهرة','02 2575 8899', true)
on conflict do nothing;
insert into branches(name, address, phone) values ('فرع مدينة نصر','٨٨ عباس العقاد، مدينة نصر، القاهرة','02 2261 4433')
on conflict do nothing;

insert into categories(name, icon) values
('هواتف محمولة','phone'),('واقيات شاشة','shield'),('جرابات وكفرات','case'),('شواحن وأدابترات','bolt'),
('كابلات','cable'),('باور بانك','battery'),('سماعات وصوتيات','headphones'),('ساعات ذكية','watch'),
('ميموري وتخزين','chip'),('حوامل وستاندات','stand'),('قطع غيار','wrench'),('خدمات صيانة','tool')
on conflict do nothing;

insert into categories(name, parent_id, icon)
select 'آيفون', id, 'apple' from categories where name = 'هواتف محمولة'
on conflict do nothing;
insert into categories(name, parent_id, icon)
select 'سامسونج', id, 'phone' from categories where name = 'هواتف محمولة'
on conflict do nothing;

insert into brands(name) values ('Apple'),('Samsung'),('Xiaomi'),('Oppo'),('Honor'),('Anker'),('JBL'),('أخرى')
on conflict do nothing;

insert into accounts(name, type, provider, opening) values
('خزنة المحل','cash',null,185000),
('بنك CIB','bank','CIB',240000),
('انستاباي','wallet','InstaPay',62000),
('فودافون كاش','wallet','Vodafone Cash',28000)
on conflict do nothing;

insert into expense_categories(name, recurring) values
('إيجار',true),('مياه',true),('كهرباء',true),('تكييف',false),('إنترنت',true),('صيانة المحل',false),
('مرتبات',true),('تسويق',false),('انتقالات',false),('مستلزمات',false),('أخرى',false)
on conflict do nothing;

insert into customers(name, phone, national_id, address) values
('محمد كمال','01001112233','28901234501234','المعادي، القاهرة'),
('سارة إبراهيم','01112223344','29005678901234','مدينة نصر، القاهرة'),
('أحمد حسن','01223334455','28809876543210','الدقي، الجيزة'),
('نور الدين مصطفى','01054445566','29112233445566','شبرا، القاهرة'),
('هند سعيد','01145556677',null,'المنصورة')
on conflict do nothing;

insert into suppliers(name, company, phone, address, terms_days, opening_balance) values
('شركة النيل للتوزيع','النيل موبايل','01005551122','الجيزة',30,0),
('أحمد المصري','المصري للإكسسوارات','01117778899','العتبة',15,12500),
('تريد لاين','TradeLine','01023334455','مدينة نصر',45,0),
('مؤسسة الشرق للأجهزة','الشرق','01094442211','الإسكندرية',30,8000)
on conflict do nothing;

-- sample phones (variants get an auto barcode from next_barcode())
with p as (
  insert into products(name, brand_id, category_id, model, track_imei, warranty_months, min_stock)
  select 'آيفون 18 برو ماكس', b.id, c.id, 'iPhone 18 Pro Max', true, 12, 2
  from brands b, categories c where b.name = 'Apple' and c.name = 'آيفون'
  returning id
)
insert into product_variants(product_id, label, storage, color, barcode, cost, price, stock)
select p.id, v.label, v.storage, v.color, next_barcode('20'), v.cost, v.price, v.stock
from p, (values ('256GB / تيتانيوم طبيعي','256GB','تيتانيوم طبيعي',103840,118000,4),
                ('512GB / تيتانيوم أسود','512GB','تيتانيوم أسود',118000,134400,2)) as v(label, storage, color, cost, price, stock);

with p as (
  insert into products(name, brand_id, category_id, model, track_imei, warranty_months, min_stock)
  select 'جالاكسي S26 ألترا', b.id, c.id, 'Galaxy S26 Ultra', true, 12, 2
  from brands b, categories c where b.name = 'Samsung' and c.name = 'سامسونج'
  returning id
)
insert into product_variants(product_id, label, storage, color, barcode, cost, price, stock)
select p.id, v.label, v.storage, v.color, next_barcode('20'), v.cost, v.price, v.stock
from p, (values ('256GB / أسود تيتانيوم','256GB','أسود تيتانيوم',80960,92000,3)) as v(label, storage, color, cost, price, stock);

with p as (
  insert into products(name, brand_id, category_id, model, track_imei, warranty_months, min_stock)
  select 'واقي شاشة تمبرد جلاس شفاف — آيفون 18 برو ماكس', b.id, c.id, 'Screen Protector', false, 3, 5
  from brands b, categories c where b.name = 'أخرى' and c.name = 'واقيات شاشة'
  returning id
)
insert into product_variants(product_id, label, barcode, cost, price, stock)
select p.id, 'افتراضي', next_barcode('20'), 90, 250, 40 from p;

insert into employees(name, phone, role, salary, hired_at) values
('كريم سيد','01123456789','cashier',8000, current_date - 400),
('طارق فتحي','01289987766','technician',9500, current_date - 300),
('منى عبد الله','01012223344','manager',14000, current_date - 600),
('هالة منير','01064455667','accountant',10000, current_date - 200)
on conflict do nothing;
