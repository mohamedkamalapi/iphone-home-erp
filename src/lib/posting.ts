import type { DB, Sale, Purchase, Expense, Repair, JournalEntry, Transaction, PayMethod } from './types'
import { uid, nowISO, round2 } from './format'

const je = (db: DB, at: string, ref: string, memo: string, lines: JournalEntry['lines']) => {
  db.journal.push({ id: uid('je'), at, ref, memo, lines })
}

const tx = (db: DB, t: Omit<Transaction, 'id'>) => {
  db.transactions.push({ id: uid('tx'), ...t })
}

export const cashAccount = (db: DB) => db.accounts.find((a) => a.type === 'cash') || db.accounts[0]
export const methodAccount = (db: DB, method: PayMethod, accountId?: string) => {
  if (accountId) return db.accounts.find((a) => a.id === accountId) || cashAccount(db)
  if (method === 'bank' || method === 'instapay' || method === 'card') {
    return db.accounts.find((a) => a.type === 'bank') || cashAccount(db)
  }
  if (method === 'wallet') return db.accounts.find((a) => a.type === 'wallet') || cashAccount(db)
  return cashAccount(db)
}

export function audit(db: DB, userId: string, action: string, entity: string, entityId: string, detail: string) {
  db.audit.unshift({ id: uid('au'), at: nowISO(), userId, action, entity, entityId, detail })
  if (db.audit.length > 500) db.audit.length = 500
}

export function addMovement(
  db: DB, variantId: string, type: 'in' | 'out' | 'adjust' | 'return_in' | 'return_out' | 'transfer',
  qty: number, ref: string, userId: string, note = ''
) {
  const v = db.variants.find((x) => x.id === variantId)
  if (!v) return
  db.movements.unshift({
    id: uid('mv'), at: nowISO(), variantId, productId: v.productId, type, qty,
    ref, note, branchId: v.branchId, userId,
  })
}

/** Sales: stock out, cash/bank in, double-entry journal (revenue, tax, COGS). */
export function postSale(db: DB, sale: Sale) {
  sale.items.forEach((it) => {
    const v = db.variants.find((x) => x.id === it.variantId)
    if (v) v.stock = round2(v.stock - it.qty)
    addMovement(db, it.variantId, 'out', it.qty, sale.no, sale.userId)
    if (it.imei) {
      const u = db.imeis.find((x) => x.imei === it.imei)
      if (u) { u.status = 'sold'; u.saleId = sale.id }
    }
  })

  sale.payments.forEach((p) => {
    if (p.method === 'installment') return
    const acc = methodAccount(db, p.method, p.accountId)
    tx(db, {
      at: sale.at, accountId: acc.id, direction: 'in', amount: p.amount,
      category: 'مبيعات', ref: sale.no, note: 'تحصيل فاتورة بيع', userId: sale.userId,
    })
  })

  const net = round2(sale.subtotal - sale.lineDiscount - sale.invoiceDiscount)
  const cogs = round2(sale.items.reduce((a, i) => a + i.cost * i.qty, 0))
  const paidTotal = round2(sale.payments.reduce((a, p) => a + p.amount, 0))
  je(db, sale.at, sale.no, 'فاتورة بيع', [
    { account: 'الخزنة / البنوك', debit: paidTotal, credit: 0 },
    { account: 'عملاء (تقسيط)', debit: round2(sale.total - paidTotal), credit: 0 },
    { account: 'إيرادات المبيعات', debit: 0, credit: net },
    { account: 'ضريبة القيمة المضافة', debit: 0, credit: sale.tax },
    { account: 'تكلفة المبيعات', debit: cogs, credit: 0 },
    { account: 'المخزون', debit: 0, credit: cogs },
  ])
  audit(db, sale.userId, 'create', 'sale', sale.id, `فاتورة بيع ${sale.no} بقيمة ${sale.total}`)
}

export function refundSale(db: DB, saleId: string, userId: string) {
  const sale = db.sales.find((s) => s.id === saleId)
  if (!sale || sale.status === 'refunded') return
  sale.status = 'refunded'
  sale.items.forEach((it) => {
    const v = db.variants.find((x) => x.id === it.variantId)
    if (v) v.stock = round2(v.stock + it.qty)
    addMovement(db, it.variantId, 'return_in', it.qty, 'مرتجع ' + sale.no, userId)
    if (it.imei) {
      const u = db.imeis.find((x) => x.imei === it.imei)
      if (u) { u.status = 'returned'; u.saleId = undefined }
    }
  })
  sale.payments.forEach((p) => {
    if (p.method === 'installment') return
    const acc = methodAccount(db, p.method, p.accountId)
    tx(db, { at: nowISO(), accountId: acc.id, direction: 'out', amount: p.amount, category: 'مرتجعات', ref: sale.no, note: 'مرتجع بيع', userId })
  })
  je(db, nowISO(), sale.no, 'مرتجع بيع', [
    { account: 'إيرادات المبيعات', debit: sale.total, credit: 0 },
    { account: 'الخزنة / البنوك', debit: 0, credit: sale.paid },
    { account: 'المخزون', debit: round2(sale.items.reduce((a, i) => a + i.cost * i.qty, 0)), credit: 0 },
    { account: 'تكلفة المبيعات', debit: 0, credit: round2(sale.items.reduce((a, i) => a + i.cost * i.qty, 0)) },
  ])
  audit(db, userId, 'refund', 'sale', sale.id, `مرتجع فاتورة ${sale.no}`)
}

/** Purchases: stock in, barcodes and IMEI units created, supplier credit tracked. */
export function postPurchase(db: DB, p: Purchase, accountId?: string) {
  p.items.forEach((it) => {
    const v = db.variants.find((x) => x.id === it.variantId)
    if (v) { v.stock = round2(v.stock + it.qty); v.cost = it.cost }
    addMovement(db, it.variantId, 'in', it.qty, p.no, p.userId)
    if (it.imeis && it.imeis.length) {
      it.imeis.forEach((imei) => {
        if (!db.imeis.some((x) => x.imei === imei)) {
          const prod = db.products.find((x) => x.id === it.productId)
          db.imeis.push({
            id: uid('im'), variantId: it.variantId, imei, status: 'in_stock',
            purchaseId: p.id, warrantyMonths: prod?.warrantyMonths || 12, at: p.at,
          })
        }
      })
    }
  })
  if (p.paid > 0) {
    const acc = (accountId && db.accounts.find((a) => a.id === accountId)) || cashAccount(db)
    tx(db, { at: p.at, accountId: acc.id, direction: 'out', amount: p.paid, category: 'مشتريات', ref: p.no, note: 'دفعة لمورد', userId: p.userId })
  }
  const remaining = round2(p.total - p.paid)
  je(db, p.at, p.no, 'فاتورة مشتريات', [
    { account: 'المخزون', debit: p.total, credit: 0 },
    { account: 'الخزنة / البنوك', debit: 0, credit: p.paid },
    { account: 'موردون', debit: 0, credit: remaining },
  ])
  audit(db, p.userId, 'create', 'purchase', p.id, `فاتورة مشتريات ${p.no} من مورد`)
}

export function postSupplierPayment(db: DB, supplierId: string, amount: number, accountId: string, userId: string, note = '') {
  tx(db, { at: nowISO(), accountId, direction: 'out', amount, category: 'دفعات موردين', ref: supplierId, note, userId })
  je(db, nowISO(), supplierId, 'سداد مورد', [
    { account: 'موردون', debit: amount, credit: 0 },
    { account: 'الخزنة / البنوك', debit: 0, credit: amount },
  ])
}

export function postExpense(db: DB, e: Expense) {
  const catName = db.expenseCategories.find((c) => c.id === e.categoryId)?.name || 'أخرى'
  tx(db, { at: e.at, accountId: e.accountId, direction: 'out', amount: e.amount, category: 'مصروف: ' + catName, ref: 'EXP-' + e.id.split('-').pop(), note: e.note || '', userId: e.userId })
  je(db, e.at, 'EXP-' + e.id.split('-').pop(), 'مصروف ' + catName, [
    { account: 'مصروفات تشغيلية', debit: e.amount, credit: 0 },
    { account: 'الخزنة / البنوك', debit: 0, credit: e.amount },
  ])
  audit(db, e.userId, 'create', 'expense', e.id, 'مصروف بقيمة ' + e.amount)
}

export function postRepairDelivery(db: DB, r: Repair, userId: string) {
  const partsCost = round2(r.parts.reduce((a, p) => a + p.cost * p.qty, 0))
  const revenue = round2(r.labor + r.estimate + partsCost * 0)
  r.parts.forEach((p) => {
    const v = db.variants.find((x) => x.id === p.variantId)
    if (v) v.stock = round2(v.stock - p.qty)
    addMovement(db, p.variantId, 'out', p.qty, 'صيانة ' + r.no, userId)
  })
  const due = round2(r.estimate + r.labor - r.deposit)
  const acc = cashAccount(db)
  if (due > 0) tx(db, { at: nowISO(), accountId: acc.id, direction: 'in', amount: due, category: 'صيانة', ref: r.no, note: 'تحصيل صيانة', userId })
  je(db, nowISO(), r.no, 'تسليم صيانة', [
    { account: 'الخزنة / البنوك', debit: Math.max(due, 0), credit: 0 },
    { account: 'إيرادات الصيانة', debit: 0, credit: round2(r.estimate + r.labor) },
    { account: 'تكلفة قطع الغيار', debit: partsCost, credit: 0 },
    { account: 'المخزون', debit: 0, credit: partsCost },
  ])
  audit(db, userId, 'deliver', 'repair', r.id, `تسليم تذكرة صيانة ${r.no}`)
}

export function postInstallmentPayment(db: DB, installmentId: string, amount: number, accountId: string, userId: string) {
  const ins = db.installments.find((i) => i.id === installmentId)
  if (!ins) return
  ins.paid = round2(ins.paid + amount)
  ins.paidAt = nowISO()
  ins.accountId = accountId
  const planNo = db.plans.find((p) => p.id === ins.planId)?.no || ins.planId
  tx(db, { at: nowISO(), accountId, direction: 'in', amount, category: 'أقساط', ref: planNo, note: 'تحصيل قسط رقم ' + ins.no, userId })
  je(db, nowISO(), planNo, 'تحصيل قسط', [
    { account: 'الخزنة / البنوك', debit: amount, credit: 0 },
    { account: 'عملاء (تقسيط)', debit: 0, credit: amount },
  ])
  audit(db, userId, 'collect', 'installment', ins.id, 'تحصيل قسط بقيمة ' + amount)
}

/** تسجيل حركة يدوية: وارد (دائن) أو صادر (مدين) — بترحّل حركة على الحساب وقيد يومية مزدوج */
export function postManualEntry(db: DB, o: { at: string; accountId: string; direction: 'in' | 'out'; amount: number; category: string; note?: string; userId: string }) {
  const ref = (o.direction === 'in' ? 'RCV-' : 'PAY-') + Math.random().toString(36).slice(2, 7).toUpperCase()
  tx(db, { at: o.at, accountId: o.accountId, direction: o.direction, amount: o.amount, category: o.category, ref, note: o.note || '', userId: o.userId })
  je(db, o.at, ref, o.category + (o.note ? ' — ' + o.note : ''), o.direction === 'in'
    ? [{ account: 'الخزنة / البنوك', debit: o.amount, credit: 0 }, { account: 'إيرادات أخرى', debit: 0, credit: o.amount }]
    : [{ account: 'مصروفات ومسحوبات', debit: o.amount, credit: 0 }, { account: 'الخزنة / البنوك', debit: 0, credit: o.amount }])
  const acc = db.accounts.find((a) => a.id === o.accountId)
  audit(db, o.userId, 'create', 'transaction', ref, `${o.direction === 'in' ? 'وارد' : 'صادر'} ${o.amount} — ${acc ? acc.name : ''}`)
  return ref
}
