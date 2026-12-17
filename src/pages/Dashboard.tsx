import React, { useMemo, useState } from 'react'
import { useStore } from '../state/store'
import { Card, Kpi, PageHead, Seg, Tag, Empty, Bar } from '../components/ui'
import { LineChart, Donut, HBars, Heatmap } from '../components/charts'
import { Icon } from '../components/icons'
import { rangeOf, money0, money, num, fmtDate, fmtTime, round2 } from '../lib/format'
import {
  kpis, salesSeries, byCategory, topProducts, paymentSplit, hourlySales, lowStock,
  overdueInstallments, totalReceivables, totalPayables, pendingRepairs, totalCash, totalBanks, methodLabel, customerBalance, supplierBalance,
} from '../lib/queries'
import { go } from '../App'

type Kind = 'today' | 'week' | 'month' | 'custom'

export default function Dashboard() {
  const { db } = useStore()
  const [kind, setKind] = useState<Kind>('month')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')

  const { start, end } = rangeOf(kind, from, to)
  const k = useMemo(() => kpis(db, start, end), [db, start, end])
  const prevStart = new Date(start.getTime() - (end.getTime() - start.getTime()))
  const prev = useMemo(() => kpis(db, prevStart, start), [db, prevStart, start])
  const series = useMemo(() => salesSeries(db, start, end), [db, start, end])
  const cats = useMemo(() => byCategory(db, start, end), [db, start, end])
  const tops = useMemo(() => topProducts(db, start, end), [db, start, end])
  const pays = useMemo(() => paymentSplit(db, start, end), [db, start, end])
  const hours = useMemo(() => hourlySales(db, start, end), [db, start, end])
  const low = useMemo(() => lowStock(db), [db])
  const overdue = useMemo(() => overdueInstallments(db), [db])
  const repairs = useMemo(() => pendingRepairs(db), [db])
  const recent = useMemo(() => db.sales.slice(-6).reverse(), [db])

  const delta = (a: number, b: number) => {
    if (!b) return a ? '+100%' : '—'
    const d = ((a - b) / b) * 100
    return (d >= 0 ? '+' : '') + Math.round(d) + '%'
  }
  const suppliersDue = db.purchases.filter((p) => p.status !== 'paid').sort((a, b) => new Date(a.dueDate || '').getTime() - new Date(b.dueDate || '').getTime()).slice(0, 5)

  return (
    <>
      <PageHead title="لوحة التحكم" sub={`${db.settings.storeName} · ${db.branches[0].name} · ${fmtDate(new Date().toISOString())}`}>
        <Seg<Kind> value={kind} onChange={setKind} options={[
          { v: 'today', l: 'اليوم' }, { v: 'week', l: 'أسبوع' }, { v: 'month', l: 'شهر' }, { v: 'custom', l: 'مخصص' },
        ]} />
        {kind === 'custom' && (
          <div style={{ display: 'flex', gap: 6 }}>
            <input className="inp" type="date" style={{ width: 140, height: 34 }} value={from} onChange={(e) => setFrom(e.target.value)} />
            <input className="inp" type="date" style={{ width: 140, height: 34 }} value={to} onChange={(e) => setTo(e.target.value)} />
          </div>
        )}
        <button className="btn btn-p" onClick={() => go('pos')}><Icon name="scan" size={15} /> بيع جديد</button>
      </PageHead>

      <div className="grid kpis" style={{ marginBottom: 12 }}>
        <Kpi label="الإيرادات" value={money0(k.revenue)} delta={<span className={k.revenue >= prev.revenue ? 'up' : 'down'}>{delta(k.revenue, prev.revenue)} عن الفترة السابقة</span>} icon="reports" />
        <Kpi label="صافي الربح" value={money0(k.netProfit)} tone={k.netProfit >= 0 ? '' : 'down'}
          delta={<span className={k.netProfit >= prev.netProfit ? 'up' : 'down'}>{delta(k.netProfit, prev.netProfit)} · ربح إجمالي {money0(k.grossProfit)}</span>} icon="up" />
        <Kpi label="القطع المبيعة" value={num(k.items)} delta={`${num(k.invoiceCount)} فاتورة · متوسط ${money0(k.avgTicket)}`} icon="tag" />
        <Kpi label="المصروفات" value={money0(k.expenses)} delta={<span className="down">{delta(k.expenses, prev.expenses)} عن الفترة السابقة</span>} icon="expenses" />
        <Kpi label="الكاش في الخزنة" value={money0(totalCash(db))} delta={`${db.accounts.length} حسابات · إجمالي ${money0(totalCash(db) + totalBanks(db))}`} icon="cash" />
        <Kpi label="مستحق على العملاء" value={money0(totalReceivables(db))} delta={`${db.plans.length} عقد تقسيط`} icon="customers" />
        <Kpi label="مستحق للموردين" value={money0(totalPayables(db))} delta={`${db.suppliers.length} مورد`} icon="suppliers" />
        <Kpi label="صيانة معلقة" value={num(repairs.length)} delta={`${db.repairs.filter(r => r.status === 'ready').length} جاهز للتسليم`} icon="repairs" />
      </div>

      <div className="split" style={{ marginBottom: 12 }}>
        <Card title="المبيعات والمصاريف" extra={<span className="pill">آخر {series.length} يوم</span>}>
          <LineChart data={series} />
          <div className="legend">
            <span><i style={{ background: '#0A84FF' }} />مبيعات</span>
            <span><i style={{ background: '#FF9F0A' }} />مصاريف</span>
          </div>
        </Card>
        <Card title="المبيعات حسب القسم">
          {cats.length ? <Donut items={cats} /> : <Empty title="مفيش مبيعات في الفترة دي" />}
        </Card>
      </div>

      <div className="split2" style={{ marginBottom: 12 }}>
        <Card title="الأكثر مبيعًا">
          {tops.length ? <HBars items={tops.map((t) => ({ name: t.name, qty: t.qty, total: t.total }))} /> : <Empty title="مفيش بيانات" />}
        </Card>
        <Card title="طرق الدفع">
          {pays.length ? (
            <div style={{ display: 'grid', gap: 8 }}>
              {pays.map((p) => (
                <div key={p.method}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11.5, marginBottom: 3 }}>
                    <span>{methodLabel(p.method)}</span><span className="mut">{money0(p.value)}</span>
                  </div>
                  <Bar value={(p.value / Math.max(1, pays[0].value)) * 100} tone={p.method === 'cash' ? 'var(--gr)' : 'var(--bl)'} />
                </div>
              ))}
            </div>
          ) : <Empty title="مفيش مدفوعات" />}
          <div className="hr" />
          <div className="mut" style={{ fontSize: 11.5, marginBottom: 6 }}>مبيعات على مدار اليوم</div>
          <Heatmap hours={hours} />
        </Card>
      </div>

      <div className="split2" style={{ marginBottom: 12 }}>
        <Card title="تنبيهات المخزون" extra={<button className="btn btn-sm" onClick={() => go('products')}>المنتجات</button>}>
          {low.length ? low.slice(0, 6).map(({ p, qty }) => (
            <div className="row" key={p.id}>
              <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: '62%' }}>{p.name}</span>
              <Tag tone={qty === 0 ? 'rd' : 'or'}>{qty === 0 ? 'خلص' : qty + ' متبقي'}</Tag>
            </div>
          )) : <Empty title="المخزون كويس" hint="مفيش منتجات تحت الحد الأدنى" />}
        </Card>
        <Card title="أقساط متأخرة" extra={<button className="btn btn-sm" onClick={() => go('installments')}>التقسيط</button>}>
          {overdue.length ? overdue.slice(0, 6).map(({ i, plan, days }) => {
            const cu = db.customers.find((c) => c.id === plan?.customerId)
            return (
              <div className="row" key={i.id}>
                <span>{cu?.name || '—'} <span className="mut">· قسط {i.no}</span></span>
                <span style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                  <span className="mut">{money0(i.amount - i.paid)}</span>
                  <Tag tone="rd">{days} يوم</Tag>
                </span>
              </div>
            )
          }) : <Empty title="مفيش أقساط متأخرة" hint="كل الأقساط في موعدها" />}
        </Card>
      </div>

      <div className="split2" style={{ marginBottom: 12 }}>
        <Card title="موردين مستحق دفعهم" extra={<button className="btn btn-sm" onClick={() => go('suppliers')}>الموردين</button>}>
          {suppliersDue.length ? suppliersDue.map((p) => {
            const s = db.suppliers.find((x) => x.id === p.supplierId)
            return (
              <div className="row" key={p.id}>
                <span>{s?.name || '—'} <span className="mut">· {p.no}</span></span>
                <span style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                  <span className="mut">{money0(p.total - p.paid)}</span>
                  <Tag tone={new Date(p.dueDate || '') < new Date() ? 'rd' : 'or'}>{p.dueDate ? fmtDate(p.dueDate) : '—'}</Tag>
                </span>
              </div>
            )
          }) : <Empty title="مفيش مستحقات" />}
        </Card>
        <Card title="صيانة في انتظار الاستلام" extra={<button className="btn btn-sm" onClick={() => go('repairs')}>الصيانة</button>}>
          {repairs.slice(0, 6).map((r) => {
            const cu = db.customers.find((c) => c.id === r.customerId)
            return (
              <div className="row" key={r.id}>
                <span>{r.device} <span className="mut">· {cu?.name}</span></span>
                <Tag tone={r.status === 'ready' ? 'gr' : r.status === 'progress' ? 'or' : ''}>{r.no}</Tag>
              </div>
            )
          })}
          {!repairs.length && <Empty title="مفيش أجهزة في الورشة" />}
        </Card>
      </div>

      <Card title="آخر الفواتير" extra={<span className="pill">إجمالي {num(db.sales.length)} فاتورة</span>}>
        <div className="tbl-wrap">
          <table className="tbl">
            <thead><tr><th>الفاتورة</th><th>الوقت</th><th>العميل</th><th>القطع</th><th>الدفع</th><th className="end">الإجمالي</th></tr></thead>
            <tbody>
              {recent.map((s) => {
                const cu = db.customers.find((c) => c.id === s.customerId)
                return (
                  <tr key={s.id}>
                    <td className="mono">{s.no}</td>
                    <td>{fmtDate(s.at)} · {fmtTime(s.at)}</td>
                    <td>{cu?.name || 'عميل نقدي'}</td>
                    <td>{num(s.items.reduce((a, i) => a + i.qty, 0))}</td>
                    <td><Tag tone={s.payments[0]?.method === 'installment' ? 'pu' : s.payments[0]?.method === 'cash' ? 'gr' : 'bl'}>{methodLabel(s.payments[0]?.method || 'cash')}</Tag></td>
                    <td className="end num">{money(s.total, db.settings.currency)}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </Card>
    </>
  )
}
