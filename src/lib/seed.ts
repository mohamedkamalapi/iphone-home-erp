import type { DB, ModuleKey, Perm, Role, RoleDef, User, Product, Variant, Sale, SaleItem, PaymentLine, PayMethod, Repair, RepairStatus, InstallmentPlan, Installment } from './types'
import { uid, mulberry, addDays, startOfDay, round2, nowISO, addMonths } from './format'
import { makeEAN } from './barcode'
import { postSale, postPurchase, postExpense, audit, postSupplierPayment, postRepairDelivery } from './posting'

const MODULES: ModuleKey[] = ['dashboard', 'pos', 'products', 'inventory', 'suppliers', 'purchases', 'customers', 'installments', 'repairs', 'accounts', 'expenses', 'reports', 'settings', 'users', 'audit']
const P = (v: boolean, c: boolean, e: boolean, d: boolean, x: boolean): Perm => ({ v, c, e, d, x })

function matrix(level: Record<ModuleKey, Partial<Perm>>, base: Partial<Perm>): Record<ModuleKey, Perm> {
  const out = {} as Record<ModuleKey, Perm>
  MODULES.forEach((m) => {
    const b = { v: false, c: false, e: false, d: false, x: false, ...base, ...(level[m] || {}) }
    out[m] = b as Perm
  })
  return out
}

export const ROLE_DEFS: Record<Role, RoleDef> = {
  owner: {
    key: 'owner', name: 'صاحب المحل', discountLimit: 100, priceEdit: true, refund: true,
    perms: matrix({}, { v: true, c: true, e: true, d: true, x: true }),
  },
  manager: {
    key: 'manager', name: 'مدير', discountLimit: 25, priceEdit: true, refund: true,
    perms: matrix(
      { users: { v: true }, audit: { v: true, x: true }, settings: { v: true, e: true }, reports: { v: true, x: true } },
      { v: true, c: true, e: true, d: true, x: true }
    ),
  },
  cashier: {
    key: 'cashier', name: 'كاشير', discountLimit: 10, priceEdit: false, refund: false,
    perms: matrix(
      {
        dashboard: { v: true }, pos: { v: true, c: true }, products: { v: true }, inventory: { v: true },
        customers: { v: true, c: true }, installments: { v: true }, repairs: { v: true, c: true },
      },
      { v: false, c: false, e: false, d: false, x: false }
    ),
  },
  technician: {
    key: 'technician', name: 'فني صيانة', discountLimit: 0, priceEdit: false, refund: false,
    perms: matrix(
      { dashboard: { v: true }, products: { v: true }, inventory: { v: true }, customers: { v: true, c: true }, repairs: { v: true, c: true, e: true } },
      { v: false, c: false, e: false, d: false, x: false }
    ),
  },
  accountant: {
    key: 'accountant', name: 'محاسب', discountLimit: 0, priceEdit: false, refund: false,
    perms: matrix(
      {
        dashboard: { v: true }, accounts: { v: true, c: true, e: true, d: true, x: true },
        expenses: { v: true, c: true, e: true, d: true, x: true }, reports: { v: true, x: true },
        customers: { v: true }, installments: { v: true, c: true }, suppliers: { v: true },
        purchases: { v: true }, settings: { v: true }, audit: { v: true, x: true },
      },
      { v: false, c: false, e: false, d: false, x: false }
    ),
  },
}

const USERS: User[] = [
  { id: 'u-owner', name: 'أحمد رجب', email: 'ahmed@iphonehome.eg', password: 'owner123', role: 'owner', phone: '0100 123 4567', active: true, branchId: 'b-1', createdAt: nowISO() },
  { id: 'u-manager', name: 'منى عبد الله', email: 'mona@iphonehome.eg', password: 'manager123', role: 'manager', phone: '0101 222 3344', active: true, branchId: 'b-1', createdAt: nowISO() },
  { id: 'u-cashier', name: 'كريم سيد', email: 'kareem@iphonehome.eg', password: 'cashier123', role: 'cashier', phone: '0112 345 6789', active: true, branchId: 'b-1', createdAt: nowISO() },
  { id: 'u-tech', name: 'طارق فتحي', email: 'tarek@iphonehome.eg', password: 'tech123', role: 'technician', phone: '0128 998 7766', active: true, branchId: 'b-1', createdAt: nowISO() },
  { id: 'u-acc', name: 'هالة منير', email: 'hala@iphonehome.eg', password: 'acc123', role: 'accountant', phone: '0106 445 5667', active: true, branchId: 'b-1', createdAt: nowISO() },
]

type PhoneDef = [string, string, number, string[], string[]]
const PHONES: PhoneDef[] = [
  ['آيفون 18 برو ماكس', 'Apple', 118000, ['256GB', '512GB', '1TB'], ['تيتانيوم طبيعي', 'تيتانيوم أسود']],
  ['آيفون 18 برو', 'Apple', 105000, ['256GB', '512GB'], ['تيتانيوم طبيعي', 'تيتانيوم أزرق']],
  ['آيفون 18', 'Apple', 88000, ['128GB', '256GB'], ['أسود', 'وردي']],
  ['آيفون 18 إير', 'Apple', 92000, ['256GB', '512GB'], ['فضي', 'أزرق فاتح']],
  ['آيفون 17 برو ماكس', 'Apple', 99000, ['256GB', '512GB'], ['تيتانيوم صحراوي', 'تيتانيوم أسود']],
  ['آيفون 17 برو', 'Apple', 88000, ['256GB', '512GB'], ['تيتانيوم أزرق', 'تيتانيوم أبيض']],
  ['آيفون 17 إير', 'Apple', 78000, ['256GB'], ['ذهبي', 'أسود']],
  ['آيفون 17', 'Apple', 72000, ['128GB', '256GB'], ['أسود', 'أزرق']],
  ['آيفون 16 برو ماكس', 'Apple', 82000, ['256GB', '512GB'], ['تيتانيوم طبيعي', 'تيتانيوم أسود']],
  ['آيفون 16 برو', 'Apple', 72000, ['128GB', '256GB'], ['تيتانيوم أبيض', 'تيتانيوم طبيعي']],
  ['آيفون 16 بلس', 'Apple', 66000, ['128GB', '256GB'], ['أزرق فاتح', 'وردي']],
  ['آيفون 16', 'Apple', 60000, ['128GB', '256GB'], ['أسود', 'أخضر']],
  ['آيفون 15 برو ماكس', 'Apple', 68000, ['256GB', '512GB'], ['تيتانيوم أزرق', 'تيتانيوم طبيعي']],
  ['آيفون 15 برو', 'Apple', 58000, ['128GB', '256GB'], ['تيتانيوم أسود', 'تيتانيوم أزرق']],
  ['آيفون 15', 'Apple', 50000, ['128GB', '256GB'], ['أسود', 'أصفر']],
  ['آيفون 14 برو ماكس', 'Apple', 55000, ['128GB', '256GB'], ['بنفسجي داكن', 'ذهبي']],
  ['آيفون 14 برو', 'Apple', 48000, ['128GB'], ['أسود', 'فضي']],
  ['آيفون 14 بلس', 'Apple', 42000, ['128GB'], ['أزرق', 'بنفسجي']],
  ['آيفون 14', 'Apple', 38000, ['128GB'], ['أزرق', 'أبيض']],
  ['آيفون 13 برو ماكس', 'Apple', 42000, ['128GB', '256GB'], ['أزرق سيرّا', 'جرافيت']],
  ['آيفون 13', 'Apple', 32000, ['128GB'], ['أسود', 'وردي']],
  ['جالاكسي S26 ألترا', 'Samsung', 92000, ['256GB', '512GB'], ['أسود تيتانيوم', 'رمادي']],
  ['جالاكسي S26 بلس', 'Samsung', 72000, ['256GB'], ['أسود', 'أزرق']],
  ['جالاكسي S26', 'Samsung', 62000, ['128GB', '256GB'], ['أسود', 'أخضر']],
  ['جالاكسي S25 ألترا', 'Samsung', 78000, ['256GB', '512GB'], ['أسود تيتانيوم', 'فضي']],
  ['جالاكسي S25 بلس', 'Samsung', 62000, ['256GB'], ['أزرق', 'أسود']],
  ['جالاكسي S24 ألترا', 'Samsung', 62000, ['256GB'], ['أسود', 'بنفسجي']],
  ['جالاكسي S23 ألترا', 'Samsung', 48000, ['256GB'], ['أسود', 'أخضر']],
  ['جالاكسي Z فولد 7', 'Samsung', 105000, ['256GB', '512GB'], ['أزرق', 'أسود']],
  ['جالاكسي Z فولد 6', 'Samsung', 88000, ['256GB'], ['أسود', 'فضي']],
  ['جالاكسي Z فليب 7', 'Samsung', 58000, ['256GB'], ['أصفر', 'أسود']],
  ['جالاكسي Z فليب 6', 'Samsung', 46000, ['256GB'], ['أزرق', 'وردي']],
  ['شاومي 15 ألترا', 'Xiaomi', 62000, ['256GB', '512GB'], ['أسود', 'أبيض']],
  ['شاومي 14T برو', 'Xiaomi', 34000, ['256GB'], ['أسود', 'أزرق']],
  ['هونر ماجيك 7 برو', 'Honor', 58000, ['256GB'], ['أسود', 'أخضر']],
  ['أوبو فايند X8 برو', 'Oppo', 55000, ['256GB'], ['أسود', 'بيج']],
]

const PROTECTOR_MODELS = ['آيفون 18 برو ماكس', 'آيفون 17 برو ماكس', 'آيفون 16 برو ماكس', 'آيفون 15 برو ماكس', 'آيفون 14 برو ماكس', 'آيفون 13', 'جالاكسي S26 ألترا', 'جالاكسي S25 ألترا', 'شاومي 15 ألترا', 'هونر ماجيك 7 برو']
const PROTECTOR_TYPES: [string, number, number][] = [
  ['تمبرد جلاس شفاف', 250, 90], ['برايفسي مضاد للتجسس', 350, 130], ['HD كلير', 200, 70], ['مات مضاد للبصمات', 220, 80],
]
const CASE_MODELS = ['آيفون 18 برو ماكس', 'آيفون 17 برو ماكس', 'آيفون 16 برو ماكس', 'آيفون 15', 'جالاكسي S26 ألترا', 'جالاكسي S25 ألترا', 'شاومي 15 ألترا', 'آيفون 13']
const CASE_TYPES: [string, number, number][] = [
  ['سيليكون', 350, 150], ['شفاف ماج‑سيف', 450, 200], ['جلد طبيعي', 750, 380], ['أرمور مقاوم للصدمات', 550, 240],
]
const CHARGERS: [string, number, number][] = [
  ['أدابتر 20W USB-C', 950, 480], ['أدابتر 25W', 750, 380], ['أدابتر 30W', 1100, 560], ['أدابتر 45W', 1500, 800],
  ['أدابتر 65W GaN', 2200, 1250], ['شاحن ماج‑سيف لاسلكي', 2800, 1600], ['ستاند شحن 3 في 1', 3500, 2100],
  ['كابل USB-C to USB-C 1م', 450, 180], ['كابل USB-C to Lightning', 650, 300], ['كابل USB-A to USB-C', 250, 90],
  ['كابل USB-A to Lightning', 300, 110], ['كابل مجدول 2م', 400, 160], ['شاحن سيارة 30W', 600, 280],
]
const AUDIO: [string, number, number][] = [
  ['إيربودز برو 3', 12500, 9800], ['إيربودز 4', 8500, 6600], ['سماعة أنكر ساوندكور', 2500, 1600],
  ['سماعة JBL بلوتوث', 4200, 3000], ['مكبر صوت بلوتوث', 3000, 2000],
]
const POWER: [string, number, number][] = [
  ['باور بانك 10000mAh', 1200, 700], ['باور بانك 20000mAh', 1800, 1100], ['باور بانك ماج‑سيف 5000', 2200, 1400],
]
const WATCH: [string, number, number][] = [
  ['سوار أبل ووتش سيليكون', 450, 180], ['سوار ستانلس ستيل', 900, 450], ['شاحن أبل ووتش', 1200, 650],
]
const MEMORY: [string, number, number][] = [
  ['ميموري كارد 64GB', 350, 180], ['ميموري كارد 128GB', 600, 320], ['فلاشة OTG 64GB', 500, 260], ['أداة فتح SIM', 50, 10],
]
const HOLDERS: [string, number, number][] = [
  ['حامل موبايل للسيارة مغناطيسي', 550, 250], ['ستاند مكتبي للموبايل', 400, 160],
]
const PARTS: [string, number, number][] = [
  ['شاشة آيفون 11 أصلية', 4500, 3200], ['شاشة آيفون 12 أصلية', 6500, 4800], ['بطارية آيفون 13', 2200, 1500],
  ['بطارية آيفون 14', 2600, 1800], ['ظهر زجاج آيفون 14', 1500, 800], ['ظهر زجاج آيفون 15', 1900, 1000],
  ['بورت شحن آيفون 13', 1200, 600], ['بطارية سامسونج S23', 1800, 1000],
]
const SERVICES: [string, number][] = [
  ['تغيير شاشة (مصنعية)', 500], ['تغيير بطارية (مصنعية)', 350], ['تنظيف وتشخيص', 150], ['سوفت وير / فورمات', 250],
]

function imeiGen(rnd: () => number) {
  let s = ''
  for (let i = 0; i < 15; i++) s += Math.floor(rnd() * 10)
  return s
}

export function buildSeed(): DB {
  const rnd = mulberry(20261212)
  const now = new Date()
  const today = startOfDay(now)

  const db: DB = {
    version: 3,
    users: USERS.map((u) => ({ ...u })),
    roles: ROLE_DEFS,
    branches: [
      { id: 'b-1', name: 'الفرع الرئيسي', address: '١٢ شارع الجمهورية، وسط البلد، القاهرة', phone: '02 2575 8899' },
      { id: 'b-2', name: 'فرع مدينة نصر', address: '٨٨ عباس العقاد، مدينة نصر، القاهرة', phone: '02 2261 4433' },
    ],
    categories: [
      { id: 'c-phones', name: 'هواتف محمولة', icon: 'phone' },
      { id: 'c-iphone', name: 'آيفون', parentId: 'c-phones', icon: 'apple' },
      { id: 'c-samsung', name: 'سامسونج', parentId: 'c-phones', icon: 'phone' },
      { id: 'c-xiaomi', name: 'شاومي', parentId: 'c-phones', icon: 'phone' },
      { id: 'c-oppo', name: 'أوبو', parentId: 'c-phones', icon: 'phone' },
      { id: 'c-honor', name: 'هونر', parentId: 'c-phones', icon: 'phone' },
      { id: 'c-protectors', name: 'واقيات شاشة', icon: 'shield' },
      { id: 'c-cases', name: 'جرابات وكفرات', icon: 'case' },
      { id: 'c-chargers', name: 'شواحن وأدابترات', icon: 'bolt' },
      { id: 'c-cables', name: 'كابلات', icon: 'cable' },
      { id: 'c-power', name: 'باور بانك', icon: 'battery' },
      { id: 'c-audio', name: 'سماعات وصوتيات', icon: 'headphones' },
      { id: 'c-watches', name: 'ساعات ذكية', icon: 'watch' },
      { id: 'c-memory', name: 'ميموري وتخزين', icon: 'chip' },
      { id: 'c-holders', name: 'حوامل وستاندات', icon: 'stand' },
      { id: 'c-parts', name: 'قطع غيار', icon: 'wrench' },
      { id: 'c-services', name: 'خدمات صيانة', icon: 'tool' },
    ],
    brands: [
      { id: 'br-apple', name: 'Apple' }, { id: 'br-samsung', name: 'Samsung' }, { id: 'br-xiaomi', name: 'Xiaomi' },
      { id: 'br-oppo', name: 'Oppo' }, { id: 'br-honor', name: 'Honor' }, { id: 'br-anker', name: 'Anker' },
      { id: 'br-jbl', name: 'JBL' }, { id: 'br-generic', name: 'أخرى' },
    ],
    products: [], variants: [], movements: [], imeis: [],
    suppliers: [], purchases: [], supplierPayments: [], purchaseReturns: [],
    customers: [], sales: [], plans: [], installments: [], repairs: [],
    accounts: [], transactions: [], expenseCategories: [], expenses: [],
    employees: [], salaries: [], shifts: [], journal: [], audit: [],
    settings: {
      storeName: 'آيفون هوم',
      legalName: 'آيفون هوم للهواتف المحمولة',
      address: '١٢ شارع الجمهورية، وسط البلد، القاهرة',
      phone1: '0100 123 4567',
      phone2: '02 2575 8899',
      taxNo: '٢٤٥-٨٨٩-١٢٣',
      currency: 'ج.م',
      taxRate: 14,
      taxEnabled: false,
      theme: 'light',
      lang: 'ar',
      labelSize: '50x30',
      receiptFooter: 'شكرًا لتعاملكم مع آيفون هوم — الضمان لا يشمل الكسر أو السوائل',
      lowStockDefault: 2,
      barcodePrefix: '20',
    },
    counters: { sale: 0, purchase: 0, repair: 0, plan: 0, saleR: 0 },
  }

  let barcodeSeq = 1000000000
  const newBarcode = () => {
    barcodeSeq += 137 + Math.floor(rnd() * 61)
    const base = ('20' + String(barcodeSeq)).slice(0, 12)
    return makeEAN(base)
  }

  const addProduct = (opts: {
    name: string; brandId: string; categoryId: string; model: string; trackImei: boolean
    warranty?: number; minStock?: number; supplierId?: string
    variants: { label: string; storage?: string; color?: string; price: number; cost: number; stock: number }[]
  }) => {
    const p: Product = {
      id: uid('pr'), sku: 'SKU-' + String(db.products.length + 1001), name: opts.name,
      brandId: opts.brandId, categoryId: opts.categoryId, model: opts.model,
      condition: 'new', warrantyMonths: opts.warranty ?? 12, minStock: opts.minStock ?? 2,
      supplierId: opts.supplierId, trackImei: opts.trackImei, active: true, createdAt: nowISO(),
    }
    db.products.push(p)
    opts.variants.forEach((v) => {
      const variant: Variant = {
        id: uid('vr'), productId: p.id, label: v.label, storage: v.storage, color: v.color,
        barcode: newBarcode(), cost: round2(v.cost), price: round2(v.price),
        wholesale: round2(v.price * 0.95), stock: v.stock, branchId: 'b-1',
      }
      db.variants.push(variant)
      db.movements.push({
        id: uid('mv'), at: addDays(today, -60).toISOString(), variantId: variant.id, productId: p.id,
        type: 'in', qty: v.stock, ref: 'رصيد افتتاحي', branchId: 'b-1', userId: 'u-owner',
      })
      if (opts.trackImei) {
        for (let i = 0; i < v.stock; i++) {
          db.imeis.push({ id: uid('im'), variantId: variant.id, imei: imeiGen(rnd), status: 'in_stock', warrantyMonths: opts.warranty ?? 12, at: addDays(today, -60).toISOString() })
        }
      }
    })
    return p
  }

  // ---------- phones ----------
  PHONES.forEach(([model, brand, base, storages, colors]) => {
    const brandId = brand === 'Apple' ? 'br-apple' : brand === 'Samsung' ? 'br-samsung' : brand === 'Xiaomi' ? 'br-xiaomi' : brand === 'Honor' ? 'br-honor' : 'br-oppo'
    const catId = brand === 'Apple' ? 'c-iphone' : brand === 'Samsung' ? 'c-samsung' : brand === 'Xiaomi' ? 'c-xiaomi' : brand === 'Honor' ? 'c-honor' : 'c-oppo'
    const variants: { label: string; storage: string; color: string; price: number; cost: number; stock: number }[] = []
    storages.forEach((st, si) => {
      const mult = st === '128GB' ? 1 : st === '256GB' ? 1.12 : st === '512GB' ? 1.28 : 1.45
      colors.slice(0, 2).forEach((color) => {
        const price = round2(base * mult)
        variants.push({
          label: st + ' / ' + color, storage: st, color, price,
          cost: round2(price * (0.86 + rnd() * 0.04)),
          stock: 1 + Math.floor(rnd() * (si === 0 ? 4 : 2)),
        })
      })
    })
    addProduct({ name: model, brandId, categoryId: catId, model, trackImei: true, warranty: 12, minStock: 2, variants })
  })

  // ---------- accessories ----------
  const single = (name: string, brandId: string, categoryId: string, price: number, cost: number, stock: number, minStock = 3) =>
    addProduct({ name, brandId, categoryId, model: name, trackImei: false, warranty: 3, minStock, variants: [{ label: 'افتراضي', price, cost, stock }] })

  PROTECTOR_MODELS.forEach((m) => {
    PROTECTOR_TYPES.forEach(([t, price, cost]) => {
      single('واقي شاشة ' + t + ' — ' + m, 'br-generic', 'c-protectors', price, cost, 6 + Math.floor(rnd() * 30), 5)
    })
  })
  CASE_MODELS.forEach((m) => {
    CASE_TYPES.forEach(([t, price, cost]) => {
      single('جراب ' + t + ' — ' + m, 'br-generic', 'c-cases', price, cost, 4 + Math.floor(rnd() * 22), 4)
    })
  })
  CHARGERS.forEach(([n, price, cost]) => {
    const cat = n.includes('كابل') ? 'c-cables' : 'c-chargers'
    single(n, n.includes('أدابتر') ? 'br-apple' : 'br-anker', cat, price, cost, 8 + Math.floor(rnd() * 40), 5)
  })
  AUDIO.forEach(([n, price, cost]) => single(n, n.includes('إيربودز') ? 'br-apple' : n.includes('JBL') ? 'br-jbl' : 'br-anker', 'c-audio', price, cost, 3 + Math.floor(rnd() * 12), 3))
  POWER.forEach(([n, price, cost]) => single(n, 'br-anker', 'c-power', price, cost, 5 + Math.floor(rnd() * 15), 3))
  WATCH.forEach(([n, price, cost]) => single(n, 'br-apple', 'c-watches', price, cost, 4 + Math.floor(rnd() * 12), 3))
  MEMORY.forEach(([n, price, cost]) => single(n, 'br-generic', 'c-memory', price, cost, 10 + Math.floor(rnd() * 40), 5))
  HOLDERS.forEach(([n, price, cost]) => single(n, 'br-generic', 'c-holders', price, cost, 6 + Math.floor(rnd() * 18), 3))
  PARTS.forEach(([n, price, cost]) => single(n, 'br-generic', 'c-parts', price, cost, 3 + Math.floor(rnd() * 8), 2))
  SERVICES.forEach(([n, price]) => single(n, 'br-generic', 'c-services', price, 0, 999, 0))

  // ---------- accounts & finance ----------
  db.accounts = [
    { id: 'ac-cash', name: 'خزنة المحل', type: 'cash', opening: 25000 },
    { id: 'ac-cib', name: 'بنك CIB', type: 'bank', opening: 120000, provider: 'CIB' },
    { id: 'ac-instapay', name: 'انستاباي', type: 'wallet', opening: 15000, provider: 'InstaPay' },
    { id: 'ac-vodafone', name: 'فودافون كاش', type: 'wallet', opening: 8000, provider: 'Vodafone Cash' },
  ]
  db.expenseCategories = [
    { id: 'ec-rent', name: 'إيجار', recurring: true }, { id: 'ec-water', name: 'مياه', recurring: true },
    { id: 'ec-elec', name: 'كهرباء', recurring: true }, { id: 'ec-ac', name: 'تكييف', recurring: false },
    { id: 'ec-net', name: 'إنترنت', recurring: true }, { id: 'ec-maint', name: 'صيانة المحل', recurring: false },
    { id: 'ec-sal', name: 'مرتبات', recurring: true }, { id: 'ec-mkt', name: 'تسويق', recurring: false },
    { id: 'ec-trans', name: 'انتقالات', recurring: false }, { id: 'ec-supp', name: 'مستلزمات', recurring: false },
    { id: 'ec-other', name: 'أخرى', recurring: false },
  ]
  db.employees = [
    { id: 'em-1', name: 'كريم سيد', phone: '0112 345 6789', role: 'cashier', salary: 8000, hiredAt: addDays(today, -400).toISOString(), active: true },
    { id: 'em-2', name: 'طارق فتحي', phone: '0128 998 7766', role: 'technician', salary: 9500, hiredAt: addDays(today, -300).toISOString(), active: true },
    { id: 'em-3', name: 'منى عبد الله', phone: '0101 222 3344', role: 'manager', salary: 14000, hiredAt: addDays(today, -600).toISOString(), active: true },
    { id: 'em-4', name: 'هالة منير', phone: '0106 445 5667', role: 'accountant', salary: 10000, hiredAt: addDays(today, -200).toISOString(), active: true },
  ]

  // ---------- suppliers ----------
  db.suppliers = [
    { id: 'sp-1', name: 'شركة النيل للتوزيع', phone: '0100 555 1122', company: 'النيل موبايل', address: 'الجيزة', terms: 30, openingBalance: 0 },
    { id: 'sp-2', name: 'أحمد المصري', phone: '0111 777 8899', company: 'المصري للإكسسوارات', address: 'العتبة', terms: 15, openingBalance: 12500 },
    { id: 'sp-3', name: 'تريد لاين', phone: '0102 333 4455', company: 'TradeLine', address: 'مدينة نصر', terms: 45, openingBalance: 0 },
    { id: 'sp-4', name: 'مؤسسة الشرق للأجهزة', phone: '0109 444 2211', company: 'الشرق', address: 'الإسكندرية', terms: 30, openingBalance: 8000 },
    { id: 'sp-5', name: 'أكсессوار بلس', phone: '0122 888 9900', company: 'Accessory Plus', address: 'المهندسين', terms: 0, openingBalance: 0 },
  ]

  // ---------- customers ----------
  const customers = [
    ['محمد كمال', '0100 111 2233', '٢٨٩٠١٢٣٤٥٠١٢٣٤', 'المعادي، القاهرة'],
    ['سارة إبراهيم', '0111 222 3344', '٢٩٠٠٥٦٧٨٩٠١٢٣٤', 'مدينة نصر، القاهرة'],
    ['أحمد حسن', '0122 333 4455', '٢٨٨٠٩٨٧٦٥٤٣٢١٠', 'الدقي، الجيزة'],
    ['نور الدين مصطفى', '0105 444 5566', '٢٩١١٢٢٣٣٤٤٥٥٦٦', 'شبرا، القاهرة'],
    ['هند سعيد', '0114 555 6677', '', 'المنصورة'],
    ['خالد عبد العزيز', '0128 666 7788', '٢٨٧٧٦٦٥٥٤٤٣٣٢٢', 'الإسكندرية'],
    ['ياسمين فؤاد', '0109 777 8899', '', 'التجمع الخامس'],
  ]
  db.customers = customers.map(([name, phone, nationalId, address]) => ({
    id: uid('cu'), name, phone, nationalId, address, createdAt: addDays(today, -Math.floor(rnd() * 200)).toISOString(),
  }))

  // ---------- purchase invoices ----------
  const suppliersPhones = db.variants.filter((v) => db.products.find((p) => p.id === v.productId)?.trackImei).slice(0, 40)
  const mkPurchase = (supplierId: string, daysAgoN: number, paidRatio: number, picks: Variant[]) => {
    const items = picks.map((v) => {
      const prod = db.products.find((p) => p.id === v.productId)!
      const qty = 1 + Math.floor(rnd() * 3)
      const imeis = prod.trackImei ? Array.from({ length: qty }, () => imeiGen(rnd)) : undefined
      return { variantId: v.id, productId: v.productId, name: prod.name + ' · ' + v.label, qty, cost: v.cost, barcode: v.barcode, imeis }
    })
    const subtotal = round2(items.reduce((a, i) => a + i.cost * i.qty, 0))
    const discount = Math.round(subtotal * 0.01)
    const total = round2(subtotal - discount)
    const at = addDays(today, -daysAgoN).toISOString()
    const paid = round2(total * paidRatio)
    const p = {
      id: uid('pu'), no: 'PUR-' + String(++db.counters.purchase).padStart(4, '0'), at,
      supplierId, items, subtotal, discount, total, paid,
      dueDate: addDays(new Date(at), 30).toISOString(),
      status: (paid >= total ? 'paid' : paid > 0 ? 'partial' : 'credit') as 'paid' | 'partial' | 'credit',
      branchId: 'b-1', userId: 'u-manager', note: 'توريد أجهزة',
    }
    db.purchases.push(p as any)
    postPurchase(db, p as any, 'ac-cib')
  }
  mkPurchase('sp-1', 22, 1, suppliersPhones.slice(0, 3))
  mkPurchase('sp-3', 12, 0.5, suppliersPhones.slice(3, 6))
  mkPurchase('sp-4', 6, 0, suppliersPhones.slice(6, 8))
  mkPurchase('sp-2', 3, 1, db.variants.filter((v) => db.categories.find((c) => c.id === db.products.find((p) => p.id === v.productId)?.categoryId)?.name === 'جرابات وكفرات').slice(0, 5))
  postSupplierPayment(db, 'sp-1', 40000, 'ac-cib', 'u-acc', 'دفعة أولى')
  postSupplierPayment(db, 'sp-3', 25000, 'ac-cib', 'u-acc', 'سداد جزئي')

  // ---------- sales ----------
  const sellable = () => db.variants.filter((v) => v.stock > 0 && v.price > 0)
  const accessorVariants = db.variants.filter((v) => !db.products.find((p) => p.id === v.productId)?.trackImei)
  const phoneVariants = db.variants.filter((v) => db.products.find((p) => p.id === v.productId)?.trackImei)

  const methods: PayMethod[] = ['cash', 'cash', 'cash', 'bank', 'instapay', 'card', 'wallet']
  for (let n = 0; n < 46; n++) {
    const daysBack = Math.floor(Math.pow(rnd(), 1.4) * 38)
    const date = addDays(today, -daysBack)
    date.setHours(10 + Math.floor(rnd() * 11), Math.floor(rnd() * 59), 0, 0)
    const items: SaleItem[] = []
    const isPhoneSale = rnd() < 0.42
    if (isPhoneSale) {
      const pv = phoneVariants[Math.floor(rnd() * phoneVariants.length)]
      if (pv && pv.stock > 0) {
        const prod = db.products.find((p) => p.id === pv.productId)!
        const unit = db.imeis.find((i) => i.variantId === pv.id && i.status === 'in_stock')
        const disc = rnd() < 0.25 ? Math.round(pv.price * 0.03) : 0
        items.push({
          variantId: pv.id, productId: pv.productId, name: prod.name + ' · ' + pv.label, qty: 1,
          price: pv.price - disc, listPrice: pv.price, cost: pv.cost, discount: disc,
          imei: unit?.imei, reason: disc ? 'خصم عميل' : '',
        })
      }
    }
    const extra = Math.floor(rnd() * 3)
    for (let e = 0; e < extra; e++) {
      const av = accessorVariants[Math.floor(rnd() * accessorVariants.length)]
      if (!av || av.stock <= 0) continue
      if (items.some((i) => i.variantId === av.id)) continue
      const prod = db.products.find((p) => p.id === av.productId)!
      const qty = 1 + Math.floor(rnd() * 2)
      items.push({ variantId: av.id, productId: av.productId, name: prod.name, qty, price: av.price, listPrice: av.price, cost: av.cost, discount: 0 })
    }
    if (!items.length) continue
    const subtotal = round2(items.reduce((a, i) => a + i.price * i.qty, 0))
    const lineDiscount = round2(items.reduce((a, i) => a + i.discount * i.qty, 0))
    const invoiceDiscount = rnd() < 0.18 ? Math.round(subtotal * 0.02) : 0
    const total = round2(subtotal - invoiceDiscount)
    const method = methods[Math.floor(rnd() * methods.length)]
    const withCustomer = isPhoneSale && rnd() < 0.45
    const customer = withCustomer ? db.customers[Math.floor(rnd() * db.customers.length)] : undefined
    const isInstallment = isPhoneSale && rnd() < 0.22
    const downPayment = isInstallment ? round2(total * 0.3) : 0
    const payments: PaymentLine[] = isInstallment
      ? [{ method: 'installment', amount: downPayment }]
      : [{ method, amount: total, accountId: method === 'bank' || method === 'card' ? 'ac-cib' : method === 'instapay' ? 'ac-instapay' : method === 'wallet' ? 'ac-vodafone' : 'ac-cash' }]
    const sale: Sale = {
      id: uid('sa'), no: 'INV-' + String(++db.counters.sale).padStart(5, '0'), at: date.toISOString(),
      userId: rnd() < 0.5 ? 'u-cashier' : 'u-owner',
      customerId: customer?.id, items, subtotal, lineDiscount, invoiceDiscount,
      discountType: 'amount', taxRate: 0, tax: 0, total,
      paid: round2(payments.reduce((a, p) => a + p.amount, 0)), change: 0,
      payments, status: 'completed', branchId: 'b-1',
      notes: isInstallment ? 'فاتورة تقسيط' : '',
    }
    db.sales.push(sale)
    postSale(db, sale)

    if (isInstallment && customer) {
      const months = rnd() < 0.5 ? 6 : 12
      const plan: InstallmentPlan = {
        id: uid('pl'), no: 'INS-' + String(++db.counters.plan).padStart(4, '0'), customerId: customer.id,
        saleId: sale.id, total, downPayment, months, startDate: date.toISOString(), createdAt: date.toISOString(),
        note: 'تقسيط ' + items[0].name,
      }
      db.plans.push(plan)
      sale.planId = plan.id
      const financed = round2(total - downPayment)
      const per = round2(financed / months)
      for (let m = 1; m <= months; m++) {
        const due = addMonths(date, m)
        const inst: Installment = {
          id: uid('in'), planId: plan.id, no: m, dueDate: due.toISOString(),
          amount: m === months ? round2(financed - per * (months - 1)) : per, paid: 0,
        }
        db.installments.push(inst)
      }
      const planInsts = db.installments.filter((i) => i.planId === plan.id)
      const paidCount = Math.min(planInsts.length, Math.max(0, Math.floor((38 - daysBack) / 30)))
      planInsts.slice(0, paidCount).forEach((i) => { i.paid = i.amount; i.paidAt = i.dueDate; i.accountId = 'ac-cash' })
    }
  }

  // ---------- expenses ----------
  const exp = (catId: string, amount: number, daysBack: number, note: string, acc = 'ac-cash') => {
    const e = {
      id: uid('ex'), at: addDays(today, -daysBack).toISOString(), categoryId: catId, amount,
      accountId: acc, note, userId: 'u-acc',
    }
    db.expenses.push(e)
    postExpense(db, e)
  }
  exp('ec-rent', 15000, 32, 'إيجار شهر نوفمبر')
  exp('ec-rent', 15000, 2, 'إيجار شهر ديسمبر')
  exp('ec-elec', 3200, 20, 'فاتورة كهرباء')
  exp('ec-water', 480, 18, 'فاتورة مياه')
  exp('ec-net', 650, 15, 'باقة إنترنت المحل')
  exp('ec-mkt', 2500, 11, 'إعلانات فيسبوك')
  exp('ec-trans', 900, 9, 'انتقالات توريد')
  exp('ec-supp', 1800, 7, 'أكياس وتغليف وفواتير طباعة')
  exp('ec-ac', 1200, 5, 'صيانة تكييف')
  exp('ec-maint', 700, 4, 'إصلاح باب المحل')
  exp('ec-sal', 41500, 3, 'مرتبات الشهر', 'ac-cib')
  db.salaries = db.employees.map((em, i) => ({
    id: uid('sl'), at: addDays(today, -3).toISOString(), employeeId: em.id, amount: em.salary,
    advance: i === 0 ? 1000 : 0, accountId: 'ac-cib', note: 'مرتب شهر نوفمبر',
  }))

  // ---------- repairs ----------
  const parts = db.variants.filter((v) => db.categories.find((c) => c.id === db.products.find((p) => p.id === v.productId)?.categoryId)?.name === 'قطع غيار')
  const repairsSeed: [string, string, string, string, RepairStatus, number, number, number, number][] = [
    ['محمد كمال', 'آيفون 13', '355612345678901', 'الشاشة مكسورة بعد سقوط', 'delivered', 3200, 400, 200, 34],
    ['سارة إبراهيم', 'آيفون 14 برو', '355698765432101', 'البطارية بتنزل بسرعة', 'ready', 1800, 300, 100, 4],
    ['أحمد حسن', 'جالاكسي S23 ألترا', '355677788899900', 'شاشة بتفصل أحيانًا', 'progress', 4500, 500, 0, 3],
    ['نور الدين مصطفى', 'آيفون 12', '355655544433322', 'مش بيفتح خالص', 'received', 1200, 250, 0, 2],
    ['هند سعيد', 'آيفون 15', '355611122233344', 'الكاميرا مش واضحة', 'waiting', 900, 200, 0, 1],
    ['خالد عبد العزيز', 'شاومي 14T برو', '355699988877766', 'منفذ الشحن بايظ', 'progress', 700, 200, 0, 2],
    ['ياسمين فؤاد', 'آيفون 14', '355633344455566', 'ظهر زجاج مكسور', 'delivered', 1500, 350, 0, 18],
    ['محمد كمال', 'آيفون 11', '355622233344455', 'صوت السماعة واطي', 'waiting', 400, 150, 0, 0],
    ['سارة إبراهيم', 'أبل ووتش', '355644455566677', 'الساعة مش بتشحن', 'unrepairable', 0, 0, 0, 9],
  ]
  repairsSeed.forEach(([custName, device, imei, issue, status, estimate, labor, deposit, daysBack], idx) => {
    const cust = db.customers.find((c) => c.name === custName)!
    const at = addDays(today, -daysBack)
    const usedParts = idx % 3 === 0 && parts[idx]
      ? [{ variantId: parts[idx].id, name: db.products.find((p) => p.id === parts[idx].productId)?.name || '', qty: 1, cost: parts[idx].cost }]
      : []
    const r: Repair = {
      id: uid('rp'), no: 'REP-' + String(++db.counters.repair).padStart(4, '0'), at: at.toISOString(),
      customerId: cust.id, device, model: device, imei, issue,
      condition: 'الجهاز بحالة جيدة ظاهريًا', estimate, labor, deposit,
      technicianId: 'u-tech', status, parts: usedParts,
      token: 'IH' + Math.floor(rnd() * 900000 + 100000),
      paidAmount: status === 'delivered' ? estimate + labor : deposit,
      deliveredAt: status === 'delivered' ? addDays(at, 1).toISOString() : undefined,
      branchId: 'b-1',
    }
    db.repairs.push(r)
  })
  db.repairs.filter((r) => r.status === 'delivered').forEach((r) => postRepairDelivery(db, r, 'u-tech'))

  // ---------- shifts ----------
  db.shifts = [
    { id: uid('sh'), userId: 'u-cashier', openedAt: addDays(today, -1).toISOString(), closedAt: addDays(today, -1).toISOString(), openingCash: 2000, closingCash: 18450, expectedCash: 18200, variance: 250, note: 'وردية أمس' },
    { id: uid('sh'), userId: 'u-owner', openedAt: addDays(today, -2).toISOString(), closedAt: addDays(today, -2).toISOString(), openingCash: 2000, closingCash: 14300, expectedCash: 14400, variance: -100, note: '' },
    { id: uid('sh'), userId: 'u-cashier', openedAt: new Date(today.getTime() + 9 * 3600000).toISOString(), openingCash: 2000 },
  ]

  // ---------- audit ----------
  audit(db, 'u-owner', 'login', 'auth', 'u-owner', 'تسجيل دخول من المتصفح')
  audit(db, 'u-manager', 'update', 'product', db.products[0].id, 'تعديل سعر ' + db.products[0].name)
  audit(db, 'u-cashier', 'discount', 'sale', db.sales[0]?.id || '', 'خصم 3% على فاتورة بيع')
  audit(db, 'u-acc', 'create', 'expense', db.expenses[0]?.id || '', 'تسجيل مصروف إيجار')

  // set opening balances so every account ends with a believable balance instead of a negative one
  const targets: Record<string, number> = { 'ac-cash': 185000, 'ac-cib': 240000, 'ac-instapay': 62000, 'ac-vodafone': 28000 }
  db.accounts.forEach((a) => {
    const inn = db.transactions.filter((t) => t.accountId === a.id && t.direction === 'in').reduce((x, t) => x + t.amount, 0)
    const out = db.transactions.filter((t) => t.accountId === a.id && t.direction === 'out').reduce((x, t) => x + t.amount, 0)
    const target = targets[a.id] || 20000
    a.opening = Math.max(0, round2(target - (inn - out)))
  })

  return db
}
