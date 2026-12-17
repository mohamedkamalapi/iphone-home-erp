export type Role = 'owner' | 'manager' | 'cashier' | 'technician' | 'accountant'
export type ModuleKey =
  | 'dashboard' | 'pos' | 'products' | 'inventory' | 'suppliers' | 'purchases'
  | 'customers' | 'installments' | 'repairs' | 'accounts' | 'expenses'
  | 'reports' | 'settings' | 'users' | 'audit'

export interface Perm {
  v: boolean; c: boolean; e: boolean; d: boolean; x: boolean
}
export interface RoleDef {
  key: Role
  name: string
  perms: Record<ModuleKey, Perm>
  discountLimit: number // percent
  priceEdit: boolean
  refund: boolean
}

export interface User {
  id: string
  name: string
  email: string
  password: string
  role: Role
  phone?: string
  active: boolean
  branchId: string
  createdAt: string
}

export interface Branch { id: string; name: string; address: string; phone: string }

export interface Category { id: string; name: string; parentId?: string | null; icon?: string }
export interface Brand { id: string; name: string }

export interface Product {
  id: string
  sku: string
  name: string
  brandId: string
  categoryId: string
  model: string
  condition: 'new' | 'used' | 'openbox'
  warrantyMonths: number
  minStock: number
  supplierId?: string
  trackImei: boolean
  active: boolean
  createdAt: string
  image?: string
}

export interface Variant {
  id: string
  productId: string
  label: string // e.g. "256GB / تيتانيوم طبيعي"
  storage?: string
  color?: string
  barcode: string
  cost: number
  price: number
  wholesale: number
  stock: number
  branchId: string
}

export type MovementType = 'in' | 'out' | 'adjust' | 'return_in' | 'return_out' | 'transfer'
export interface StockMovement {
  id: string
  at: string
  variantId: string
  productId: string
  type: MovementType
  qty: number
  ref: string
  note?: string
  branchId: string
  userId: string
}

export interface ImeiUnit {
  id: string
  variantId: string
  imei: string
  status: 'in_stock' | 'sold' | 'returned' | 'defect'
  saleId?: string
  purchaseId?: string
  warrantyMonths: number
  at: string
}

export interface Supplier {
  id: string
  name: string
  phone: string
  company?: string
  address?: string
  terms: number // credit days
  openingBalance: number
  note?: string
}

export interface PurchaseItem { variantId: string; productId: string; name: string; qty: number; cost: number; barcode: string; imeis?: string[] }
export interface Purchase {
  id: string
  no: string
  at: string
  supplierId: string
  items: PurchaseItem[]
  subtotal: number
  discount: number
  total: number
  paid: number
  dueDate?: string
  status: 'paid' | 'partial' | 'credit'
  note?: string
  attachment?: string
  branchId: string
  userId: string
}

export interface SupplierPayment { id: string; at: string; supplierId: string; amount: number; accountId: string; note?: string; userId: string }
export interface PurchaseReturn { id: string; at: string; purchaseId: string; supplierId: string; items: PurchaseItem[]; total: number; note?: string; userId: string }

export interface Customer {
  id: string
  name: string
  phone: string
  nationalId?: string
  address?: string
  note?: string
  createdAt: string
}

export type PayMethod = 'cash' | 'bank' | 'instapay' | 'card' | 'wallet' | 'installment'
export interface PaymentLine { method: PayMethod; amount: number; accountId?: string; ref?: string }

export interface SaleItem {
  variantId: string
  productId: string
  name: string
  qty: number
  price: number
  listPrice: number
  cost: number
  discount: number
  imei?: string
  reason?: string
}
export interface Sale {
  id: string
  no: string
  at: string
  userId: string
  customerId?: string
  items: SaleItem[]
  subtotal: number
  lineDiscount: number
  invoiceDiscount: number
  discountType: 'amount' | 'percent'
  taxRate: number
  tax: number
  total: number
  paid: number
  change: number
  payments: PaymentLine[]
  notes?: string
  shiftId?: string
  status: 'completed' | 'refunded' | 'held'
  planId?: string
  branchId: string
}

export interface InstallmentPlan {
  id: string
  no: string
  customerId: string
  saleId?: string
  total: number
  downPayment: number
  months: number
  startDate: string
  createdAt: string
  note?: string
}
export interface Installment {
  id: string
  planId: string
  no: number
  dueDate: string
  amount: number
  paid: number
  paidAt?: string
  accountId?: string
}

export type RepairStatus = 'waiting' | 'received' | 'progress' | 'ready' | 'delivered' | 'cancelled' | 'unrepairable'
export interface RepairPart { variantId: string; name: string; qty: number; cost: number }
export interface Repair {
  id: string
  no: string
  at: string
  customerId: string
  device: string
  model: string
  imei?: string
  issue: string
  condition?: string
  estimate: number
  labor: number
  deposit: number
  technicianId?: string
  status: RepairStatus
  parts: RepairPart[]
  notes?: string
  deliveredAt?: string
  token: string
  paidAmount: number
  branchId: string
}

export type AccountType = 'cash' | 'bank' | 'wallet'
export interface Account { id: string; name: string; type: AccountType; opening: number; provider?: string }

export interface Transaction {
  id: string
  at: string
  accountId: string
  direction: 'in' | 'out'
  amount: number
  category: string
  ref: string
  note?: string
  userId: string
}

export interface ExpenseCategory { id: string; name: string; recurring: boolean }
export interface Expense {
  id: string
  at: string
  categoryId: string
  amount: number
  accountId: string
  note?: string
  userId: string
  recurringDay?: number
}

export interface Employee { id: string; name: string; phone: string; role: Role; salary: number; hiredAt: string; active: boolean }
export interface Salary { id: string; at: string; employeeId: string; amount: number; advance: number; accountId: string; note?: string }

export interface Shift {
  id: string
  userId: string
  openedAt: string
  closedAt?: string
  openingCash: number
  closingCash?: number
  expectedCash?: number
  variance?: number
  note?: string
}

export interface JournalLine { account: string; debit: number; credit: number }
export interface JournalEntry { id: string; at: string; ref: string; memo: string; lines: JournalLine[] }

export interface AuditLog { id: string; at: string; userId: string; action: string; entity: string; entityId: string; detail: string }

export interface Settings {
  storeName: string
  legalName: string
  address: string
  phone1: string
  phone2: string
  taxNo: string
  currency: string
  taxRate: number
  taxEnabled: boolean
  theme: 'dark' | 'light' | 'auto'
  lang: 'ar' | 'en'
  labelSize: '50x30' | '40x25'
  receiptFooter: string
  logoDataUrl?: string
  lowStockDefault: number
  barcodePrefix: string
}

export interface DB {
  version: number
  users: User[]
  roles: Record<Role, RoleDef>
  branches: Branch[]
  categories: Category[]
  brands: Brand[]
  products: Product[]
  variants: Variant[]
  movements: StockMovement[]
  imeis: ImeiUnit[]
  suppliers: Supplier[]
  purchases: Purchase[]
  supplierPayments: SupplierPayment[]
  purchaseReturns: PurchaseReturn[]
  customers: Customer[]
  sales: Sale[]
  plans: InstallmentPlan[]
  installments: Installment[]
  repairs: Repair[]
  accounts: Account[]
  transactions: Transaction[]
  expenseCategories: ExpenseCategory[]
  expenses: Expense[]
  employees: Employee[]
  salaries: Salary[]
  shifts: Shift[]
  journal: JournalEntry[]
  audit: AuditLog[]
  settings: Settings
  counters: Record<string, number>
}
