import React, { useMemo, useState } from 'react'
import { useStore } from '../state/store'
import { Card, Empty, PageHead, Seg, Tag } from '../components/ui'
import { Icon } from '../components/icons'
import { fmtDate, money0, num, rangeOf, round2, sum, dayKey } from '../lib/format'
import { accountBalance, customerBalance, inventoryValue, kpis, lowStock, paymentSplit, supplierBalance, variantName, methodLabel, statusLabel } from '../lib/queries'
import { exportCSV, exportXLSX } from '../lib/export'

type Rep = { id: string; name: string }
const REPORTS: Rep[] = [
  { id: 'sales', name: 'تقرير المبيعات اليومي' },
  { id: 'byProduct', name: 'المبيعات حسب المنتج' },
  { id: 'byCategory', name: 'المبيعات حسب القسم' },
  { id: 'byCashier', name: 'أداء الموظفين (كاشير)' },
  { id: 'byPayment', name: 'المبيعات حسب طريقة الدفع' },
  { id: 'pl', name: 'الأرباح والخسائر' },
  { id: 'inventory', name: 'تقييم المخزون' },
  { id: 'lowstock', name: 'النواقص' },
  { id: 'suppliers', name: 'أرصدة الموردين' },
  { id: 'customers', name: 'أرصدة العملاء' },
  { id: 'aging', name: 'أعمار الأقساط' },
  { id: 'repairs', name: 'تقرير الصيانة' },
  { id: 'cashflow', name: 'التدفق النقدي' },
  { id: 'expenses', name: 'المصروفات حسب البند' },
]

export default function Reports() {
  const { db } = useStore()
  const [kind, setKind] = useState<'month' | 'week' | 'today' | 'year'>('month')
  const [rep, setRep] = useState('sales')
  const { start, end } = rangeOf(kind)
  const sales = db.sales.filter((s) => s.status === 'completed' && new Date(s.at) >= start && new Date(s.at) < end)
  const exps = db.expenses.filter((e) => new Date(e.at) >= start && new Date(e.at) < end)
  const k = kpis(db, start, end)

  const build = (): { title: string; head: string[]; rows: (string | number)[][]; totals?: (string | number)[]; note?: string } => {
    switch (rep) {
      case 'sales': {
        const byDay: Record<string, { inv: number; items: number; total: number; disc: number }> = {}
        sales.forEach((s) => {
          const key = dayKey(s.at)
          byDay[key] = byDay[key] || { inv: 0, items: 0, total: 0, disc: 0 }
          byDay[key].inv++
          byDay[key].items += s.items.reduce((a, i) => a + i.qty, 0)
          byDay[key].total += s.total
          byDay[key].disc += s.lineDiscount + s.invoiceDiscount
        })
        const rows = Object.entries(byDay).sort().map(([d, v]) => [fmtDate(d), v.inv, v.items, money0(v.disc), money0(v.total)])
        return { title: 'تقرير المبيعات اليومي', head: ['اليوم', 'عدد الفواتير', 'القطع', 'الخصومات', 'الإجمالي'], rows, totals: ['الإجمالي', sum(Object.values(byDay), (v) => v.inv), sum(Object.values(byDay), (v) => v.items), money0(sum(Object.values(byDay), (v) => v.disc)), money0(sum(Object.values(byDay), (v) => v.total))] }
      }
      case 'byProduct': {
        const m: Record<string, { name: string; qty: number; total: number; profit: number }> = {}
        sales.forEach((s) => s.items.forEach((i) => {
          m[i.productId] = m[i.productId] || { name: db.products.find((p) => p.id === i.productId)?.name || i.name, qty: 0, total: 0, profit: 0 }
          m[i.productId].qty += i.qty
          m[i.productId].total += i.price * i.qty
          m[i.productId].profit += (i.price - i.cost) * i.qty
        }))
        const rows = Object.values(m).sort((a, b) => b.total - a.total).map((v) => [v.name, v.qty, money0(v.total), money0(v.profit)])
        return { title: 'المبيعات حسب المنتج', head: ['المنتج', 'الكمية', 'قيمة البيع', 'الربح'], rows, totals: ['الإجمالي', sum(Object.values(m), (v) => v.qty), money0(sum(Object.values(m), (v) => v.total)), money0(sum(Object.values(m), (v) => v.profit))] }
      }
      case 'byCategory': {
        const m: Record<string, { name: string; qty: number; total: number }> = {}
        sales.forEach((s) => s.items.forEach((i) => {
          const p = db.products.find((x) => x.id === i.productId)
          const name = db.categories.find((c) => c.id === p?.categoryId)?.name || 'أخرى'
          m[name] = m[name] || { name, qty: 0, total: 0 }
          m[name].qty += i.qty
          m[name].total += i.price * i.qty
        }))
        return { title: 'المبيعات حسب القسم', head: ['القسم', 'الكمية', 'القيمة'], rows: Object.values(m).sort((a, b) => b.total - a.total).map((v) => [v.name, v.qty, money0(v.total)]), totals: ['الإجمالي', sum(Object.values(m), (v) => v.qty), money0(sum(Object.values(m), (v) => v.total))] }
      }
      case 'byCashier': {
        const m: Record<string, { name: string; inv: number; total: number; items: number }> = {}
        sales.forEach((s) => {
          const name = db.users.find((u) => u.id === s.userId)?.name || '—'
          m[name] = m[name] || { name, inv: 0, total: 0, items: 0 }
          m[name].inv++; m[name].total += s.total; m[name].items += s.items.reduce((a, i) => a + i.qty, 0)
        })
        return { title: 'أداء الموظفين', head: ['الموظف', 'الفواتير', 'القطع', 'المبيعات', 'متوسط الفاتورة'], rows: Object.values(m).map((v) => [v.name, v.inv, v.items, money0(v.total), money0(v.total / v.inv)]) }
      }
      case 'byPayment': {
        const p = paymentSplit(db, start, end)
        return { title: 'المبيعات حسب طريقة الدفع', head: ['طريقة الدفع', 'القيمة', 'النسبة'], rows: p.map((x) => [methodLabel(x.method), money0(x.value), Math.round((x.value / Math.max(1, sum(p, (y) => y.value))) * 100) + '%']), totals: ['الإجمالي', money0(sum(p, (x) => x.value)), '100%'] }
      }
      case 'pl': {
        const expByCat: Record<string, number> = {}
        exps.forEach((e) => {
          const name = db.expenseCategories.find((c) => c.id === e.categoryId)?.name || 'أخرى'
          expByCat[name] = (expByCat[name] || 0) + e.amount
        })
        const rows: (string | number)[][] = [
          ['الإيرادات (مبيعات)', '', money0(k.revenue)],
          ['تكلفة المبيعات (COGS)', '', money0(k.cogs)],
          ['الربح الإجمالي', '', money0(k.grossProfit)],
          ...Object.entries(expByCat).map(([n, v]) => ['مصروف: ' + n, '', money0(v)]),
          ['إجمالي المصروفات', '', money0(k.expenses)],
          ['صافي الربح', '', money0(k.netProfit)],
        ]
        return { title: 'الأرباح والخسائر', head: ['البيان', 'ملاحظة', 'القيمة'], rows, note: 'صافي الربح = الإيرادات − تكلفة المبيعات − المصروفات' }
      }
      case 'inventory': {
        const rows = db.variants.slice(0, 300).map((v) => [variantName(db, v.id), v.barcode, v.stock, money0(v.cost), money0(v.stock * v.cost), money0(v.stock * v.price)])
        return { title: 'تقييم المخزون', head: ['الصنف', 'الباركود', 'الكمية', 'التكلفة', 'قيمة التكلفة', 'قيمة البيع'], rows, totals: ['الإجمالي', '', '', '', money0(inventoryValue(db)), money0(sum(db.variants, (v) => v.stock * v.price))] }
      }
      case 'lowstock': {
        const rows = lowStock(db).map(({ p, qty }) => [p.name, db.categories.find((c) => c.id === p.categoryId)?.name || '', qty, p.minStock])
        return { title: 'النواقص', head: ['المنتج', 'القسم', 'المتاح', 'حد التنبيه'], rows }
      }
      case 'suppliers': {
        const rows = db.suppliers.map((s) => [s.name, s.phone, s.terms + ' يوم', money0(supplierBalance(db, s.id))])
        return { title: 'أرصدة الموردين', head: ['المورد', 'التليفون', 'الآجل', 'المستحق'], rows, totals: ['الإجمالي', '', '', money0(sum(db.suppliers, (s) => supplierBalance(db, s.id)))] }
      }
      case 'customers': {
        const rows = db.customers.map((c) => [c.name, c.phone, db.sales.filter((s) => s.customerId === c.id).length, money0(customerBalance(db, c.id))])
        return { title: 'أرصدة العملاء', head: ['العميل', 'التليفون', 'الفواتير', 'المستحق'], rows, totals: ['الإجمالي', '', '', money0(sum(db.customers, (c) => customerBalance(db, c.id)))] }
      }
      case 'aging': {
        const buckets = { 'غير مستحق': 0, '1-30 يوم': 0, '31-60 يوم': 0, 'أكثر من 60': 0 }
        db.installments.filter((i) => i.paid < i.amount).forEach((i) => {
          const days = Math.round((Date.now() - new Date(i.dueDate).getTime()) / 86400000)
          const amt = i.amount - i.paid
          if (days <= 0) buckets['غير مستحق'] += amt
          else if (days <= 30) buckets['1-30 يوم'] += amt
          else if (days <= 60) buckets['31-60 يوم'] += amt
          else buckets['أكثر من 60'] += amt
        })
        return { title: 'أعمار الأقساط', head: ['الفئة', 'القيمة'], rows: Object.entries(buckets).map(([k2, v]) => [k2, money0(v)]), totals: ['الإجمالي', money0(sum(Object.values(buckets), (v) => v))] }
      }
      case 'repairs': {
        const list = db.repairs.filter((r) => new Date(r.at) >= start && new Date(r.at) < end)
        const rows = list.map((r) => [r.no, db.customers.find((c) => c.id === r.customerId)?.name || '', r.device, statusLabel(r.status), money0(r.estimate + r.labor)])
        return { title: 'تقرير الصيانة', head: ['التذكرة', 'العميل', 'الجهاز', 'الحالة', 'القيمة'], rows, totals: ['الإجمالي', '', '', list.length + ' تذكرة', money0(sum(list, (r) => r.estimate + r.labor))] }
      }
      case 'cashflow': {
        const txs = db.transactions.filter((t) => new Date(t.at) >= start && new Date(t.at) < end)
        const inflow = round2(sum(txs.filter((t) => t.direction === 'in'), (t) => t.amount))
        const outflow = round2(sum(txs.filter((t) => t.direction === 'out'), (t) => t.amount))
        return { title: 'التدفق النقدي', head: ['البيان', 'القيمة'], rows: [['الداخل (تحصيلات)', money0(inflow)], ['الخارج (مدفوعات)', money0(outflow)], ['الصافي', money0(inflow - outflow)]], note: `أرصدة الحسابات الحالية: ${db.accounts.map((a) => a.name + ' ' + money0(accountBalance(db, a.id))).join(' · ')}` }
      }
      case 'expenses': {
        const m: Record<string, number> = {}
        exps.forEach((e) => {
          const name = db.expenseCategories.find((c) => c.id === e.categoryId)?.name || 'أخرى'
          m[name] = (m[name] || 0) + e.amount
        })
        return { title: 'المصروفات حسب البند', head: ['البند', 'القيمة'], rows: Object.entries(m).sort((a, b) => b[1] - a[1]).map(([n, v]) => [n, money0(v)]), totals: ['الإجمالي', money0(sum(Object.values(m), (v) => v))] }
      }
      default:
        return { title: '', head: [], rows: [] }
    }
  }

  const data = useMemo(build, [db, rep, kind])

  return (
    <>
      <PageHead title="التقارير" sub={`${data.title} · ${fmtDate(start.toISOString())} — ${fmtDate(new Date(end.getTime() - 86400000).toISOString())}`}>
        <Seg value={kind} onChange={setKind} options={[{ v: 'today', l: 'اليوم' }, { v: 'week', l: 'أسبوع' }, { v: 'month', l: 'شهر' }, { v: 'year', l: 'سنة' }]} />
        <button className="btn" onClick={() => window.print()}><Icon name="print" size={15} /> PDF / طباعة</button>
        <button className="btn" onClick={() => exportXLSX(data.title, [data.head, ...data.rows])}><Icon name="download" size={15} /> Excel</button>
        <button className="btn" onClick={() => exportCSV(data.title, [data.head, ...data.rows])}><Icon name="download" size={15} /> CSV</button>
      </PageHead>

      <div className="split2" style={{ marginBottom: 12 }}>
        <Card title="اختر التقرير">
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {REPORTS.map((r) => (
              <button key={r.id} className={'chip ' + (rep === r.id ? 'on' : '')} onClick={() => setRep(r.id)}>{r.name}</button>
            ))}
          </div>
        </Card>
        <Card title="ملخص الفترة">
          <div className="row"><span className="mut">الإيرادات</span><b>{money0(k.revenue)}</b></div>
          <div className="row"><span className="mut">تكلفة المبيعات</span><span>{money0(k.cogs)}</span></div>
          <div className="row"><span className="mut">الربح الإجمالي</span><span className="up">{money0(k.grossProfit)}</span></div>
          <div className="row"><span className="mut">المصروفات</span><span className="down">{money0(k.expenses)}</span></div>
          <div className="row"><span className="mut">صافي الربح</span><b className={k.netProfit >= 0 ? 'up' : 'down'}>{money0(k.netProfit)}</b></div>
        </Card>
      </div>

      <Card title={data.title} extra={<Tag tone="bl">{num(data.rows.length)} صف</Tag>}>
        {data.rows.length ? (
          <div className="tbl-wrap" style={{ maxHeight: 620 }}>
            <table className="tbl">
              <thead><tr>{data.head.map((h, i) => <th key={i} className={i === 0 ? '' : 'end'}>{h}</th>)}</tr></thead>
              <tbody>
                {data.rows.map((r, ri) => (
                  <tr key={ri}>{r.map((c, ci) => <td key={ci} className={ci === 0 ? '' : 'end num'}>{c}</td>)}</tr>
                ))}
                {data.totals && (
                  <tr style={{ background: 'rgba(10,132,255,.10)', fontWeight: 800 }}>
                    {data.totals.map((c, ci) => <td key={ci} className={ci === 0 ? '' : 'end num'}>{c}</td>)}
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        ) : <Empty title="مفيش بيانات في الفترة دي" hint="غيّر الفترة أو نوع التقرير" />}
        {data.note && <div className="mut" style={{ fontSize: 11.5, marginTop: 8 }}>{data.note}</div>}
      </Card>
    </>
  )
}
