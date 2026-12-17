import React, { useMemo, useState } from 'react'
import { useStore } from '../state/store'
import { Card, Empty, Field, Modal, PageHead, Tag } from '../components/ui'
import { Icon } from '../components/icons'
import { fmtDate, money, money0, num, nowISO, uid, search } from '../lib/format'
import { customerBalance, planRemaining } from '../lib/queries'
import { audit } from '../lib/posting'
import type { Customer } from '../lib/types'

export default function Customers() {
  const { db, commit, user, toast, can } = useStore()
  const [q, setQ] = useState('')
  const [edit, setEdit] = useState<Partial<Customer> | null>(null)
  const [view, setView] = useState<Customer | null>(null)

  const rows = useMemo(() => db.customers.filter((c) => search([c.name, c.phone, c.nationalId], q)), [db, q])

  const save = () => {
    if (!edit?.name?.trim() || !edit?.phone?.trim()) { toast('الاسم والتليفون مطلوبين', 'err'); return }
    commit((d) => {
      if (edit.id) {
        const c = d.customers.find((x) => x.id === edit.id)!
        Object.assign(c, edit)
        audit(d, user!.id, 'update', 'customer', c.id, 'تعديل عميل ' + c.name)
      } else {
        const c: Customer = {
          id: uid('cu'), name: edit.name!, phone: edit.phone!, nationalId: edit.nationalId,
          address: edit.address, note: edit.note, createdAt: nowISO(),
        }
        d.customers.push(c)
        audit(d, user!.id, 'create', 'customer', c.id, 'إضافة عميل ' + c.name)
      }
    })
    toast('تم الحفظ')
    setEdit(null)
  }

  const purchasesOf = (id: string) => db.sales.filter((s) => s.customerId === id && s.status === 'completed')
  const plansOf = (id: string) => db.plans.filter((p) => p.customerId === id)

  return (
    <>
      <PageHead title="العملاء" sub={`${db.customers.length} عميل · إجمالي مستحق ${money0(db.customers.reduce((a, c) => a + customerBalance(db, c.id), 0))}`}>
        <input className="inp" style={{ width: 230 }} placeholder="بحث بالاسم أو التليفون" value={q} onChange={(e) => setQ(e.target.value)} />
        {can('customers', 'c') && <button className="btn btn-p" onClick={() => setEdit({ name: '', phone: '' })}><Icon name="plus" size={15} /> عميل جديد</button>}
      </PageHead>

      <Card>
        <div className="tbl-wrap">
          <table className="tbl">
            <thead><tr><th>العميل</th><th>التليفون</th><th>الرقم القومي</th><th>العنوان</th><th>عدد الفواتير</th><th>عقود تقسيط</th><th className="end">المستحق</th><th></th></tr></thead>
            <tbody>
              {rows.map((c) => {
                const bal = customerBalance(db, c.id)
                return (
                  <tr key={c.id}>
                    <td><b>{c.name}</b></td>
                    <td className="mono">{c.phone}</td>
                    <td className="mono mut">{c.nationalId || '—'}</td>
                    <td className="mut">{c.address || '—'}</td>
                    <td>{purchasesOf(c.id).length}</td>
                    <td>{plansOf(c.id).length ? <Tag tone="pu">{plansOf(c.id).length}</Tag> : '—'}</td>
                    <td className={'end num ' + (bal > 0 ? 'down' : 'up')}>{money0(bal)}</td>
                    <td>
                      <div style={{ display: 'flex', gap: 4 }}>
                        <button className="btn btn-ico btn-sm" title="ملف العميل" onClick={() => setView(c)}><Icon name="eye" size={13} /></button>
                        {can('customers', 'e') && <button className="btn btn-ico btn-sm" title="تعديل" onClick={() => setEdit(c)}><Icon name="edit" size={13} /></button>}
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
        {!rows.length && <Empty title="مفيش عملاء" />}
      </Card>

      {edit && (
        <Modal title={edit.id ? 'تعديل عميل' : 'عميل جديد'} onClose={() => setEdit(null)} footer={
          <>
            <button className="btn btn-p" onClick={save}>حفظ</button>
            <button className="btn" onClick={() => setEdit(null)}>إلغاء</button>
          </>
        }>
          <div className="form">
            <Field label="الاسم"><input className="inp" value={edit.name || ''} onChange={(e) => setEdit({ ...edit, name: e.target.value })} /></Field>
            <Field label="التليفون"><input className="inp" value={edit.phone || ''} onChange={(e) => setEdit({ ...edit, phone: e.target.value })} /></Field>
            <Field label="الرقم القومي"><input className="inp" value={edit.nationalId || ''} onChange={(e) => setEdit({ ...edit, nationalId: e.target.value })} /></Field>
            <Field label="العنوان"><input className="inp" value={edit.address || ''} onChange={(e) => setEdit({ ...edit, address: e.target.value })} /></Field>
            <Field label="ملاحظات" full><input className="inp" value={edit.note || ''} onChange={(e) => setEdit({ ...edit, note: e.target.value })} /></Field>
          </div>
        </Modal>
      )}

      {view && (
        <Modal title={'ملف العميل: ' + view.name} onClose={() => setView(null)} wide>
          <div className="row"><span className="mut">التليفون</span><span className="mono">{view.phone}</span></div>
          <div className="row"><span className="mut">الرقم القومي</span><span className="mono">{view.nationalId || '—'}</span></div>
          <div className="row"><span className="mut">العنوان</span><span>{view.address || '—'}</span></div>
          <div className="row"><span className="mut">إجمالي المشتريات</span><b>{money0(purchasesOf(view.id).reduce((a, s) => a + s.total, 0))}</b></div>
          <div className="row"><span className="mut">المستحق</span><b className="down">{money0(customerBalance(db, view.id))}</b></div>

          <div className="hr" />
          <b style={{ fontSize: 12.5 }}>آخر المشتريات</b>
          <div className="tbl-wrap" style={{ marginTop: 6, maxHeight: 220 }}>
            <table className="tbl">
              <thead><tr><th>الفاتورة</th><th>التاريخ</th><th>القطع</th><th className="end">الإجمالي</th></tr></thead>
              <tbody>
                {purchasesOf(view.id).slice().reverse().slice(0, 12).map((s) => (
                  <tr key={s.id}><td className="mono">{s.no}</td><td>{fmtDate(s.at)}</td><td>{num(s.items.reduce((a, i) => a + i.qty, 0))}</td><td className="end num">{money0(s.total)}</td></tr>
                ))}
              </tbody>
            </table>
          </div>

          {plansOf(view.id).length > 0 && (
            <>
              <div className="hr" />
              <b style={{ fontSize: 12.5 }}>عقود التقسيط</b>
              {plansOf(view.id).map((p) => (
                <div className="row" key={p.id}>
                  <span>{p.no} · {p.months} شهر · {fmtDate(p.startDate)}</span>
                  <span style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                    <span className="mut">متبقي {money0(planRemaining(db, p.id))}</span>
                    <Tag tone={planRemaining(db, p.id) > 0 ? 'or' : 'gr'}>{planRemaining(db, p.id) > 0 ? 'جاري' : 'مسدد'}</Tag>
                  </span>
                </div>
              ))}
            </>
          )}
        </Modal>
      )}
    </>
  )
}
