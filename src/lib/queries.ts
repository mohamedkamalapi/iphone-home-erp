import type { DB, Sale, Repair, Installment, InstallmentPlan } from './types'
import { inRange, sum, round2, daysBetween, nowISO, dayKey } from './format'

export const accountBalance = (db: DB, id: string) => {
  const acc = db.accounts.find((a) => a.id === id)
  if (!acc) return 0
  const t = db.transactions.filter((x) => x.accountId === id)
  return round2(acc.opening + sum(t.filter((x) => x.direction === 'in'), (x) => x.amount) - sum(t.filter((x) => x.direction === 'out'), (x) => x.amount))
}
export const totalCash = (db: DB) => round2(sum(db.accounts.filter((a) => a.type === 'cash'), (a) => accountBalance(db, a.id)))
export const totalBanks = (db: DB) => round2(sum(db.accounts.filter((a) => a.type !== 'cash'), (a) => accountBalance(db, a.id)))

export const variantName = (db: DB, variantId: string) => {
  const v = db.variants.find((x) => x.id === variantId)
  if (!v) return '—'
  const p = db.products.find((x) => x.id === v.productId)
  return (p?.name || '') + (v.label && v.label !== 'افتراضي' ? ' · ' + v.label : '')
}
export const productOf = (db: DB, variantId: string) => {
  const v = db.variants.find((x) => x.id === variantId)
  return db.products.find((p) => p.id === v?.productId)
}
export const stockOfProduct = (db: DB, productId: string) =>
  sum(db.variants.filter((v) => v.productId === productId), (v) => v.stock)

export const supplierBalance = (db: DB, supplierId: string) => {
  const s = db.suppliers.find((x) => x.id === supplierId)
  if (!s) return 0
  const purchases = sum(db.purchases.filter((p) => p.supplierId === supplierId), (p) => p.total - p.paid)
  const pays = sum(db.supplierPayments.filter((p) => p.supplierId === supplierId), (p) => p.amount)
  const rets = sum(db.purchaseReturns.filter((p) => p.supplierId === supplierId), (p) => p.total)
  return round2(s.openingBalance + purchases - pays - rets)
}
export const customerBalance = (db: DB, customerId: string) => {
  const plans = db.plans.filter((p) => p.customerId === customerId)
  const remaining = sum(
    db.installments.filter((i) => plans.some((p) => p.id === i.planId)),
    (i) => i.amount - i.paid
  )
  return round2(remaining)
}
export const totalReceivables = (db: DB) => round2(sum(db.customers, (c) => customerBalance(db, c.id)))
export const totalPayables = (db: DB) => round2(sum(db.suppliers, (s) => supplierBalance(db, s.id)))

export const salesIn = (db: DB, start: Date, end: Date) =>
  db.sales.filter((s) => s.status === 'completed' && inRange(s.at, start, end))
export const expensesIn = (db: DB, start: Date, end: Date) =>
  db.expenses.filter((e) => inRange(e.at, start, end))
export const purchasesIn = (db: DB, start: Date, end: Date) =>
  db.purchases.filter((p) => inRange(p.at, start, end))

export function kpis(db: DB, start: Date, end: Date) {
  const sales = salesIn(db, start, end)
  const exps = expensesIn(db, start, end)
  const revenue = round2(sum(sales, (s) => s.total))
  const cogs = round2(sum(sales, (s) => sum(s.items, (i) => i.cost * i.qty)))
  const expenses = round2(sum(exps, (e) => e.amount))
  const items = sum(sales, (s) => sum(s.items, (i) => i.qty))
  const repairsDone = db.repairs.filter((r) => r.status === 'delivered' && inRange(r.deliveredAt || r.at, start, end))
  const repairRevenue = round2(sum(repairsDone, (r) => r.estimate + r.labor))
  const grossProfit = round2(revenue - cogs)
  return {
    revenue, cogs, grossProfit, expenses,
    netProfit: round2(grossProfit - expenses),
    items, sales, exps, repairsDone, repairRevenue,
    invoiceCount: sales.length,
    avgTicket: sales.length ? round2(revenue / sales.length) : 0,
  }
}

export const salesSeries = (db: DB, start: Date, end: Date) => {
  const days: { key: string; label: string; sales: number; expenses: number }[] = []
  const cur = new Date(start)
  while (cur < end) {
    const next = new Date(cur.getTime() + 86400000)
    const sales = sum(salesIn(db, cur, next), (s) => s.total)
    const expenses = sum(expensesIn(db, cur, next), (e) => e.amount)
    days.push({ key: dayKey(cur.toISOString()), label: String(new Date(cur).getDate()), sales, expenses })
    cur.setDate(cur.getDate() + 1)
  }
  return days
}

export const byCategory = (db: DB, start: Date, end: Date) => {
  const map: Record<string, number> = {}
  salesIn(db, start, end).forEach((s) =>
    s.items.forEach((i) => {
      const p = db.products.find((x) => x.id === i.productId)
      const c = db.categories.find((x) => x.id === p?.categoryId)
      const k = c?.name || 'أخرى'
      map[k] = (map[k] || 0) + i.price * i.qty
    })
  )
  return Object.entries(map).map(([name, value]) => ({ name, value: round2(value) })).sort((a, b) => b.value - a.value)
}

export const topProducts = (db: DB, start: Date, end: Date, limit = 6) => {
  const map: Record<string, { name: string; qty: number; total: number }> = {}
  salesIn(db, start, end).forEach((s) =>
    s.items.forEach((i) => {
      const p = db.products.find((x) => x.id === i.productId)
      const k = i.productId
      if (!map[k]) map[k] = { name: p?.name || i.name, qty: 0, total: 0 }
      map[k].qty += i.qty
      map[k].total += i.price * i.qty
    })
  )
  return Object.values(map).sort((a, b) => b.qty - a.qty).slice(0, limit)
}

export const paymentSplit = (db: DB, start: Date, end: Date) => {
  const map: Record<string, number> = {}
  salesIn(db, start, end).forEach((s) =>
    s.payments.forEach((p) => { map[p.method] = (map[p.method] || 0) + p.amount })
  )
  return Object.entries(map).map(([k, v]) => ({ method: k, value: round2(v) })).sort((a, b) => b.value - a.value)
}

export const hourlySales = (db: DB, start: Date, end: Date) => {
  const arr = new Array(24).fill(0)
  salesIn(db, start, end).forEach((s) => { arr[new Date(s.at).getHours()] += s.total })
  return arr.map((v) => round2(v))
}

export const lowStock = (db: DB) =>
  db.products
    .filter((p) => p.active)
    .map((p) => ({ p, qty: stockOfProduct(db, p.id) }))
    .filter((x) => x.qty <= (x.p.minStock || 2))
    .sort((a, b) => a.qty - b.qty)

export const inventoryValue = (db: DB) =>
  round2(sum(db.variants, (v) => v.stock * v.cost))

export const overdueInstallments = (db: DB) =>
  db.installments
    .filter((i) => i.paid < i.amount && new Date(i.dueDate) < new Date(nowISO()))
    .map((i) => ({ i, plan: db.plans.find((p) => p.id === i.planId), days: daysBetween(i.dueDate, nowISO()) }))
    .sort((a, b) => b.days - a.days)

export const upcomingInstallments = (db: DB, days = 14) =>
  db.installments
    .filter((i) => i.paid < i.amount && new Date(i.dueDate) >= new Date(nowISO()) &&
      daysBetween(nowISO(), i.dueDate) <= days)
    .sort((a, b) => new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime())

export const pendingRepairs = (db: DB) =>
  db.repairs.filter((r) => !['delivered', 'cancelled'].includes(r.status))

export const planOf = (db: DB, planId: string) => db.plans.find((p) => p.id === planId)
export const planPaid = (db: DB, planId: string) =>
  round2(sum(db.installments.filter((i) => i.planId === planId), (i) => i.paid))
export const planRemaining = (db: DB, planId: string) =>
  round2(sum(db.installments.filter((i) => i.planId === planId), (i) => i.amount - i.paid))
export const planProgress = (db: DB, plan: InstallmentPlan) => {
  const total = sum(db.installments.filter((i) => i.planId === plan.id), (i) => i.amount) || 1
  return Math.round((planPaid(db, plan.id) / total) * 100)
}
export const repairPartsCost = (r: Repair) => round2(sum(r.parts, (p) => p.cost * p.qty))
export const repairTotal = (r: Repair) => round2(r.estimate + r.labor)

export const methodLabel = (m: string) =>
  ({ cash: 'كاش', bank: 'تحويل بنكي', instapay: 'انستاباي', card: 'فيزا / ماستر', wallet: 'محفظة إلكترونية', installment: 'تقسيط' } as Record<string, string>)[m] || m

export const statusLabel = (s: string) =>
  ({
    waiting: 'في الانتظار', received: 'تم الاستلام', progress: 'جاري الإصلاح', ready: 'جاهز للتسليم',
    delivered: 'تم التسليم', cancelled: 'ملغي', unrepairable: 'غير قابل للإصلاح',
  } as Record<string, string>)[s] || s

export const statusTone = (s: string) =>
  ({ waiting: '', received: 'bl', progress: 'or', ready: 'gr', delivered: 'pu', cancelled: 'rd', unrepairable: 'rd' } as Record<string, string>)[s] || ''

export const lastNDays = (n: number) => {
  const end = new Date(); end.setHours(23, 59, 59, 999)
  const start = new Date(); start.setHours(0, 0, 0, 0); start.setDate(start.getDate() - (n - 1))
  return { start, end }
}
export const saleItemsCount = (s: Sale) => sum(s.items, (i) => i.qty)
export const installmentDue = (i: Installment) => round2(i.amount - i.paid)
