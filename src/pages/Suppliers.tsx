import React, { useMemo, useState } from 'react'
import { useStore } from '../state/store'
import { Card, Empty, Field, Modal, PageHead, Tag } from '../components/ui'
import { Icon } from '../components/icons'
import { fmtDate, money, money0, round2, nowISO, uid, search } from '../lib/format'
import { supplierBalance } from '../lib/queries'
import { postSupplierPayment, audit } from '../lib/posting'
import { exportCSV } from '../lib/export'
import type { Supplier } from '../lib/types'

export default function Suppliers() {
  const { db, commit, user, toast, can } = useStore()
  const [q, setQ] = useState('')
  const [edit, setEdit] = useState<Partial<Supplier> | null>(null)
  const [payFor, setPayFor] = useState<Supplier | null>(null)
  const [amount, setAmount] = useState(0)
  const [accountId, setAccountId] = useState('ac-cash')
  const [statement, setStatement] = useState<Supplier | null>(null)

  const rows = useMemo(() => db.suppliers.filter((s) => search([s.name, s.phone, s.company], q)), [db, q])
  const totalDue = round2(db.suppliers.reduce((a, s) => a + supplierBalance(db, s.id), 0))

  const save = () => {
    if (!edit?.name?.trim()) { toast('اكتب اسم المورد', 'err'); return }
    commit((d) => {
      if (edit.id) {
        const s = d.suppliers.find((x) => x.id === edit.id)!
        Object.assign(s, edit)
        audit(d, user!.id, 'update', 'supplier', s.id, 'تعديل مورد ' + s.name)
      } else {
        const s: Supplier = {
          id: uid('sp'), name: edit.name!, phone: edit.phone || '', company: edit.company, address: edit.address,
          terms: Number(edit.terms) || 0, openingBalance: Number(edit.openingBalance) || 0, note: edit.note,
        }
        d.suppliers.push(s)
        audit(d, user!.id, 'create', 'supplier', s.id, 'إضافة مورد ' + s.name)
      }
    })
    toast('تم الحفظ')
    setEdit(null)
  }

  const pay = () => {
    if (!payFor || amount <= 0) { toast('اكتب مبلغ صحيح', 'err'); return }
    commit((d) => {
      d.supplierPayments.push({ id: uid('spp'), at: nowISO(), supplierId: payFor.id, amount, accountId, note: 'سداد من شاشة الموردين', userId: user!.id })
      postSupplierPayment(d, payFor.id, amount, accountId, user!.id, 'سداد مورد')
    })
    toast('تم تسجيل الدفعة')
    setPayFor(null); setAmount(0)
  }

  return (
    <>
      <PageHead title="الموردين" sub={`${db.suppliers.length} مورد · إجمالي مستحق ${money0(totalDue)}`}>
        <input className="inp" style={{ width: 220 }} placeholder="بحث بالاسم أو التليفون" value={q} onChange={(e) => setQ(e.target.value)} />
        {can('suppliers', 'c') && <button className="btn btn-p" onClick={() => setEdit({ name: '', phone: '', terms: 30, openingBalance: 0 })}><Icon name="plus" size={15} /> مورد جديد</button>}
      </PageHead>

      <Card>
        <div className="tbl-wrap">
          <table className="tbl">
            <thead><tr><th>المورد</th><th>الشركة</th><th>التليفون</th><th>مدة الآجل</th><th>آخر تعامل</th><th className="end">المستحق</th><th></th></tr></thead>
            <tbody>
              {rows.map((s) => {
                const bal = supplierBalance(db, s.id)
                const last = db.purchases.filter((p) => p.supplierId === s.id).slice(-1)[0]
                return (
                  <tr key={s.id}>
                    <td><b>{s.name}</b></td>
                    <td className="mut">{s.company || '—'}</td>
                    <td className="mono">{s.phone}</td>
                    <td>{s.terms} يوم</td>
                    <td className="mut">{last ? fmtDate(last.at) : '—'}</td>
                    <td className={'end num ' + (bal > 0 ? 'down' : 'up')}>{money0(bal)}</td>
                    <td>
                      <div style={{ display: 'flex', gap: 4 }}>
                        <button className="btn btn-sm" onClick={() => { setPayFor(s); setAmount(Math.max(0, bal)) }}>سداد</button>
                        <button className="btn btn-ico btn-sm" title="كشف حساب" onClick={() => setStatement(s)}><Icon name="eye" size={13} /></button>
                        {can('suppliers', 'e') && <button className="btn btn-ico btn-sm" title="تعديل" onClick={() => setEdit(s)}><Icon name="edit" size={13} /></button>}
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
        {!rows.length && <Empty title="مفيش موردين" />}
      </Card>

      {edit && (
        <Modal title={edit.id ? 'تعديل مورد' : 'مورد جديد'} onClose={() => setEdit(null)} footer={
          <>
            <button className="btn btn-p" onClick={save}>حفظ</button>
            <button className="btn" onClick={() => setEdit(null)}>إلغاء</button>
          </>
        }>
          <div className="form">
            <Field label="اسم المورد"><input className="inp" value={edit.name || ''} onChange={(e) => setEdit({ ...edit, name: e.target.value })} /></Field>
            <Field label="الشركة"><input className="inp" value={edit.company || ''} onChange={(e) => setEdit({ ...edit, company: e.target.value })} /></Field>
            <Field label="التليفون"><input className="inp" value={edit.phone || ''} onChange={(e) => setEdit({ ...edit, phone: e.target.value })} /></Field>
            <Field label="مدة الآجل (يوم)"><input className="inp num" type="number" value={edit.terms || 0} onChange={(e) => setEdit({ ...edit, terms: Number(e.target.value) })} /></Field>
            <Field label="العنوان" full><input className="inp" value={edit.address || ''} onChange={(e) => setEdit({ ...edit, address: e.target.value })} /></Field>
            <Field label="رصيد افتتاحي"><input className="inp num" type="number" value={edit.openingBalance || 0} onChange={(e) => setEdit({ ...edit, openingBalance: Number(e.target.value) })} /></Field>
          </div>
        </Modal>
      )}

      {payFor && (
        <Modal title={'سداد للمورد: ' + payFor.name} onClose={() => setPayFor(null)} footer={
          <>
            <button className="btn btn-g" onClick={pay}>تأكيد الدفع</button>
            <button className="btn" onClick={() => setPayFor(null)}>إلغاء</button>
          </>
        }>
          <div className="row"><span className="mut">المستحق الحالي</span><b>{money0(supplierBalance(db, payFor.id))}</b></div>
          <div className="form" style={{ marginTop: 10 }}>
            <Field label="المبلغ"><input className="inp num" type="number" value={amount} onChange={(e) => setAmount(Number(e.target.value))} /></Field>
            <Field label="من حساب">
              <select className="sel" value={accountId} onChange={(e) => setAccountId(e.target.value)}>
                {db.accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
              </select>
            </Field>
          </div>
        </Modal>
      )}

      {statement && (
        <Modal title={'كشف حساب: ' + statement.name} onClose={() => setStatement(null)} wide footer={
          <button className="btn" onClick={() => exportCSV('supplier-' + statement.name, [
            ['التاريخ', 'النوع', 'المرجع', 'مدين', 'دائن'],
            ...db.purchases.filter((p) => p.supplierId === statement.id).map((p) => [fmtDate(p.at), 'فاتورة مشتريات', p.no, p.total, p.paid]),
            ...db.supplierPayments.filter((p) => p.supplierId === statement.id).map((p) => [fmtDate(p.at), 'دفعة', p.id, 0, p.amount]),
          ])}><Icon name="download" size={14} /> تصدير CSV</button>
        }>
          <div className="tbl-wrap">
            <table className="tbl">
              <thead><tr><th>التاريخ</th><th>البيان</th><th>المرجع</th><th className="end">مدين (علينا)</th><th className="end">دائن (دفعنا)</th></tr></thead>
              <tbody>
                {statement.openingBalance > 0 && (
                  <tr><td>—</td><td>رصيد افتتاحي</td><td>—</td><td className="end num">{money0(statement.openingBalance)}</td><td className="end">—</td></tr>
                )}
                {db.purchases.filter((p) => p.supplierId === statement.id).map((p) => (
                  <tr key={p.id}><td>{fmtDate(p.at)}</td><td>فاتورة مشتريات</td><td className="mono">{p.no}</td><td className="end num">{money0(p.total)}</td><td className="end num up">{money0(p.paid)}</td></tr>
                ))}
                {db.supplierPayments.filter((p) => p.supplierId === statement.id).map((p) => (
                  <tr key={p.id}><td>{fmtDate(p.at)}</td><td>دفعة سداد</td><td className="mono">{db.accounts.find((a) => a.id === p.accountId)?.name}</td><td className="end">—</td><td className="end num up">{money0(p.amount)}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="tot big"><span>الرصيد المستحق</span><span>{money(supplierBalance(db, statement.id))}</span></div>
        </Modal>
      )}
    </>
  )
}
