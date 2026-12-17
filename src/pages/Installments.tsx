import React, { useMemo, useState } from 'react'
import { useStore } from '../state/store'
import { Bar, Card, Empty, Field, Modal, PageHead, Tag } from '../components/ui'
import { Icon } from '../components/icons'
import { fmtDate, money, money0, num, nowISO, round2, search } from '../lib/format'
import { planPaid, planProgress, planRemaining, customerBalance, installmentDue } from '../lib/queries'
import { postInstallmentPayment } from '../lib/posting'
import { qrSVG } from '../lib/qr'
import { exportCSV } from '../lib/export'
import type { InstallmentPlan } from '../lib/types'

export default function Installments() {
  const { db, commit, user, toast } = useStore()
  const [q, setQ] = useState('')
  const [open, setOpen] = useState<InstallmentPlan | null>(null)
  const [collect, setCollect] = useState<{ id: string; amount: number } | null>(null)
  const [contract, setContract] = useState<InstallmentPlan | null>(null)

  const rows = useMemo(() => db.plans.filter((p) => {
    const cu = db.customers.find((c) => c.id === p.customerId)
    return search([p.no, cu?.name, cu?.phone], q)
  }).slice().reverse(), [db, q])

  const overdueCount = db.installments.filter((i) => i.paid < i.amount && new Date(i.dueDate) < new Date()).length
  const totalRemaining = round2(db.plans.reduce((a, p) => a + planRemaining(db, p.id), 0))

  const doCollect = () => {
    if (!collect) return
    commit((d) => postInstallmentPayment(d, collect.id, collect.amount, d.accounts.find((a) => a.type === 'cash')!.id, user!.id))
    toast('تم تحصيل القسط')
    setCollect(null)
  }

  const remind = (plan: InstallmentPlan) => {
    const cu = db.customers.find((c) => c.id === plan.customerId)
    const due = db.installments.filter((i) => i.planId === plan.id && i.paid < i.amount)[0]
    const msg = `${db.settings.storeName}: تذكير بموعد قسط عقد ${plan.no} — المبلغ ${due ? due.amount : planRemaining(db, plan.id)} ${db.settings.currency}${due ? ' بتاريخ ' + fmtDate(due.dueDate) : ''}. شكرًا لتعاملكم معنا.`
    window.open('https://wa.me/2' + (cu?.phone || '').replace(/\D/g, '') + '?text=' + encodeURIComponent(msg), '_blank')
  }

  return (
    <>
      <PageHead title="التقسيط" sub={`${db.plans.length} عقد · متبقي ${money0(totalRemaining)} · ${overdueCount} قسط متأخر`}>
        <input className="inp" style={{ width: 220 }} placeholder="بحث بالعميل أو رقم العقد" value={q} onChange={(e) => setQ(e.target.value)} />
        <button className="btn" onClick={() => exportCSV('installments', [['العقد', 'العميل', 'الإجمالي', 'المقدم', 'الشهور', 'المدفوع', 'المتبقي', 'الحالة'],
          ...db.plans.map((p) => [p.no, db.customers.find((c) => c.id === p.customerId)?.name || '', p.total, p.downPayment, p.months, planPaid(db, p.id), planRemaining(db, p.id), planRemaining(db, p.id) > 0 ? 'جاري' : 'مسدد'])])}>
          <Icon name="download" size={14} /> تصدير
        </button>
      </PageHead>

      <div className="grid kpis" style={{ marginBottom: 12 }}>
        <div className="card kpi"><small>إجمالي التعاقدات</small><b>{money0(db.plans.reduce((a, p) => a + p.total, 0))}</b></div>
        <div className="card kpi"><small>المحصل</small><b className="up">{money0(db.plans.reduce((a, p) => a + planPaid(db, p.id), 0))}</b></div>
        <div className="card kpi"><small>المتبقي</small><b className="down">{money0(totalRemaining)}</b></div>
        <div className="card kpi"><small>أقساط متأخرة</small><b className={overdueCount ? 'down' : 'up'}>{overdueCount}</b></div>
      </div>

      <Card>
        <div className="tbl-wrap">
          <table className="tbl">
            <thead><tr><th>العقد</th><th>العميل</th><th>التاريخ</th><th>الإجمالي</th><th>المقدم</th><th>الشهور</th><th>التقدم</th><th className="end">المتبقي</th><th></th></tr></thead>
            <tbody>
              {rows.map((p) => {
                const cu = db.customers.find((c) => c.id === p.customerId)
                const rem = planRemaining(db, p.id)
                const prog = planProgress(db, p)
                return (
                  <tr key={p.id}>
                    <td className="mono">{p.no}</td>
                    <td>{cu?.name}</td>
                    <td>{fmtDate(p.startDate)}</td>
                    <td className="num">{money0(p.total)}</td>
                    <td className="num">{money0(p.downPayment)}</td>
                    <td>{p.months}</td>
                    <td style={{ minWidth: 110 }}><Bar value={prog} tone={prog === 100 ? 'var(--gr)' : 'var(--bl)'} /><span className="mut" style={{ fontSize: 10.5 }}>{prog}%</span></td>
                    <td className={'end num ' + (rem > 0 ? 'down' : 'up')}>{money0(rem)}</td>
                    <td>
                      <div style={{ display: 'flex', gap: 4 }}>
                        <button className="btn btn-sm" onClick={() => setOpen(p)}>الجدول</button>
                        <button className="btn btn-ico btn-sm" title="عقد مطبوع" onClick={() => setContract(p)}><Icon name="print" size={13} /></button>
                        <button className="btn btn-ico btn-sm" title="تذكير واتساب" onClick={() => remind(p)}><Icon name="bell" size={13} /></button>
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
        {!rows.length && <Empty title="مفيش عقود تقسيط" hint="تقدر تعمل عقد من نقطة البيع عند اختيار «تقسيط»" />}
      </Card>

      {open && (
        <Modal title={'جدول أقساط ' + open.no} onClose={() => setOpen(null)} wide footer={
          <button className="btn" onClick={() => setOpen(null)}>إغلاق</button>
        }>
          <div className="row"><span className="mut">العميل</span><span>{db.customers.find((c) => c.id === open.customerId)?.name}</span></div>
          <div className="row"><span className="mut">الإجمالي / المقدم</span><span>{money0(open.total)} / {money0(open.downPayment)}</span></div>
          <div className="tbl-wrap" style={{ marginTop: 8 }}>
            <table className="tbl">
              <thead><tr><th>#</th><th>الاستحقاق</th><th className="end">المبلغ</th><th className="end">المدفوع</th><th>الحالة</th><th></th></tr></thead>
              <tbody>
                {db.installments.filter((i) => i.planId === open.id).map((i) => {
                  const late = i.paid < i.amount && new Date(i.dueDate) < new Date()
                  return (
                    <tr key={i.id}>
                      <td>{i.no}</td>
                      <td>{fmtDate(i.dueDate)}</td>
                      <td className="end num">{money0(i.amount)}</td>
                      <td className="end num up">{money0(i.paid)}</td>
                      <td><Tag tone={i.paid >= i.amount ? 'gr' : late ? 'rd' : 'or'}>{i.paid >= i.amount ? 'مدفوع' : late ? 'متأخر' : 'مستحق'}</Tag></td>
                      <td>{i.paid < i.amount && <button className="btn btn-sm btn-g" onClick={() => setCollect({ id: i.id, amount: installmentDue(i) })}>تحصيل</button>}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </Modal>
      )}

      {collect && (
        <Modal title="تحصيل قسط" onClose={() => setCollect(null)} footer={
          <>
            <button className="btn btn-g" onClick={doCollect}>تأكيد التحصيل</button>
            <button className="btn" onClick={() => setCollect(null)}>إلغاء</button>
          </>
        }>
          <Field label="المبلغ المحصل"><input className="inp num" type="number" value={collect.amount} onChange={(e) => setCollect({ ...collect, amount: Number(e.target.value) })} /></Field>
        </Modal>
      )}

      {contract && (
        <Modal title="عقد تقسيط" onClose={() => setContract(null)} wide footer={
          <>
            <button className="btn btn-p" onClick={() => window.print()}><Icon name="print" size={15} /> طباعة العقد</button>
            <button className="btn" onClick={() => setContract(null)}>إغلاق</button>
          </>
        }>
          <Contract plan={contract} qr={qrSVG('https://iphonehome.eg/contract/' + contract.no, { size: 90 })} />
        </Modal>
      )}
    </>
  )
}

function Contract({ plan, qr }: { plan: InstallmentPlan; qr: string }) {
  const { db } = useStore()
  const cu = db.customers.find((c) => c.id === plan.customerId)
  const insts = db.installments.filter((i) => i.planId === plan.id)
  return (
    <div style={{ background: '#fff', color: '#111', padding: 22, borderRadius: 12 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <div>
          <h3 style={{ margin: 0 }}>{db.settings.storeName}</h3>
          <div style={{ fontSize: 11, color: '#555' }}>{db.settings.address}</div>
          <div style={{ fontSize: 11, color: '#555' }}>{db.settings.phone1} · {db.settings.phone2}</div>
        </div>
        <div dangerouslySetInnerHTML={{ __html: qr }} />
      </div>
      <h4 style={{ textAlign: 'center', margin: '14px 0' }}>عقد بيع بالتقسيط رقم {plan.no}</h4>
      <div style={{ fontSize: 12.5, lineHeight: 2 }}>
        <div>العميل: <b>{cu?.name}</b> — تليفون {cu?.phone} — الرقم القومي {cu?.nationalId || '—'}</div>
        <div>العنوان: {cu?.address || '—'}</div>
        <div>قيمة البيع: <b>{money(plan.total, db.settings.currency)}</b> — المقدم: {money0(plan.downPayment)} — عدد الأقساط: {plan.months} شهري</div>
        <div>تاريخ التعاقد: {fmtDate(plan.createdAt)}</div>
      </div>
      <table style={{ width: '100%', borderCollapse: 'collapse', marginTop: 12, fontSize: 11.5 }}>
        <thead><tr style={{ background: '#f1f1f1' }}><th style={{ border: '1px solid #ddd', padding: 5 }}>#</th><th style={{ border: '1px solid #ddd', padding: 5 }}>الاستحقاق</th><th style={{ border: '1px solid #ddd', padding: 5 }}>المبلغ</th></tr></thead>
        <tbody>
          {insts.map((i) => (
            <tr key={i.id}><td style={{ border: '1px solid #ddd', padding: 5 }}>{i.no}</td><td style={{ border: '1px solid #ddd', padding: 5 }}>{fmtDate(i.dueDate)}</td><td style={{ border: '1px solid #ddd', padding: 5 }}>{num(i.amount, 2)}</td></tr>
          ))}
        </tbody>
      </table>
      <div style={{ fontSize: 10.5, color: '#555', marginTop: 10 }}>
        يقر العميل باستلامه الجهاز بحالة جيدة وبموافقته على سداد الأقساط في المواعيد المذكورة، وفي حالة التأخر عن السداد يحق للمحل اتخاذ الإجراءات القانونية.
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 26, fontSize: 11.5 }}>
        <span>توقيع العميل: ................................</span>
        <span>توقيع المحل: ................................</span>
      </div>
    </div>
  )
}
