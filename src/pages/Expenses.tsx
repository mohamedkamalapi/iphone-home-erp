import React, { useMemo, useState } from 'react'
import { useStore } from '../state/store'
import { Card, Empty, Field, Modal, PageHead, Seg, Tag } from '../components/ui'
import { Icon } from '../components/icons'
import { fmtDate, money, money0, num, nowISO, round2, uid } from '../lib/format'
import { postExpense, audit } from '../lib/posting'
import { exportCSV } from '../lib/export'
import { groupBy } from '../lib/format'

export default function Expenses() {
  const { db, commit, user, toast, can } = useStore()
  const [tab, setTab] = useState<'expenses' | 'categories' | 'salaries'>('expenses')
  const [form, setForm] = useState<any | null>(null)
  const [cat, setCat] = useState({ name: '', recurring: false })
  const [salaryFor, setSalaryFor] = useState<any | null>(null)

  const byCat = useMemo(() => {
    const g = groupBy(db.expenses, (e) => db.expenseCategories.find((c) => c.id === e.categoryId)?.name || 'أخرى')
    return Object.entries(g).map(([name, items]) => ({ name, total: round2(items.reduce((a, e) => a + e.amount, 0)), count: items.length })).sort((a, b) => b.total - a.total)
  }, [db])

  const totalMonth = round2(db.expenses.filter((e) => new Date(e.at).getMonth() === new Date().getMonth()).reduce((a, e) => a + e.amount, 0))

  const saveExpense = () => {
    if (!form.amount || form.amount <= 0) { toast('اكتب مبلغ صحيح', 'err'); return }
    const e = {
      id: uid('ex'), at: form.at ? new Date(form.at).toISOString() : nowISO(), categoryId: form.categoryId,
      amount: Number(form.amount), accountId: form.accountId, note: form.note, userId: user!.id,
    }
    commit((d) => { d.expenses.push(e); postExpense(d, e) })
    toast('تم تسجيل المصروف')
    setForm(null)
  }

  const saveSalary = () => {
    if (!salaryFor?.amount) { toast('اكتب المبلغ', 'err'); return }
    commit((d) => {
      d.salaries.push({ id: uid('sl'), at: nowISO(), employeeId: salaryFor.employeeId, amount: Number(salaryFor.amount), advance: Number(salaryFor.advance) || 0, accountId: salaryFor.accountId, note: 'مرتب' })
      const e = {
        id: uid('ex'), at: nowISO(), categoryId: 'ec-sal', amount: Number(salaryFor.amount),
        accountId: salaryFor.accountId, note: 'مرتب ' + (d.employees.find((x) => x.id === salaryFor.employeeId)?.name || ''), userId: user!.id,
      }
      d.expenses.push(e)
      postExpense(d, e)
    })
    toast('تم صرف المرتب')
    setSalaryFor(null)
  }

  return (
    <>
      <PageHead title="المصروفات والمرتبات" sub={`${db.expenses.length} مصروف · الشهر الحالي ${money0(totalMonth)}`}>
        <Seg value={tab} onChange={setTab} options={[{ v: 'expenses', l: 'المصروفات' }, { v: 'categories', l: 'البنود' }, { v: 'salaries', l: 'المرتبات' }]} />
        {tab === 'expenses' && can('expenses', 'c') && (
          <button className="btn btn-p" onClick={() => setForm({ categoryId: 'ec-other', amount: 0, accountId: db.accounts[0].id, note: '', at: '' })}><Icon name="plus" size={15} /> مصروف جديد</button>
        )}
      </PageHead>

      {tab === 'expenses' && (
        <>
          <div className="grid kpis" style={{ marginBottom: 12 }}>
            {byCat.slice(0, 4).map((c) => (
              <div className="card kpi" key={c.name}><small>{c.name}</small><b>{money0(c.total)}</b><div className="d mut">{c.count} حركة</div></div>
            ))}
          </div>
          <Card extra={<button className="btn btn-sm" onClick={() => exportCSV('expenses', [['التاريخ', 'البند', 'المبلغ', 'الحساب', 'ملاحظة'], ...db.expenses.map((e) => [fmtDate(e.at), db.expenseCategories.find((c) => c.id === e.categoryId)?.name || '', e.amount, db.accounts.find((a) => a.id === e.accountId)?.name || '', e.note || ''])])}><Icon name="download" size={14} /> CSV</button>}>
            <div className="tbl-wrap" style={{ maxHeight: 560 }}>
              <table className="tbl">
                <thead><tr><th>التاريخ</th><th>البند</th><th>البيان</th><th>الحساب</th><th className="end">المبلغ</th></tr></thead>
                <tbody>
                  {db.expenses.slice().reverse().map((e) => (
                    <tr key={e.id}>
                      <td>{fmtDate(e.at)}</td>
                      <td><Tag tone={db.expenseCategories.find((c) => c.id === e.categoryId)?.recurring ? 'bl' : ''}>{db.expenseCategories.find((c) => c.id === e.categoryId)?.name}</Tag></td>
                      <td className="mut">{e.note}</td>
                      <td>{db.accounts.find((a) => a.id === e.accountId)?.name}</td>
                      <td className="end num down">{money0(e.amount)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {!db.expenses.length && <Empty title="مفيش مصروفات" />}
          </Card>
        </>
      )}

      {tab === 'categories' && (
        <div className="split2">
          <Card title="بنود المصروفات" extra={can('expenses', 'c') && (
            <button className="btn btn-sm" onClick={() => {
              if (!cat.name.trim()) return toast('اكتب اسم البند', 'err')
              commit((d) => d.expenseCategories.push({ id: uid('ec'), name: cat.name, recurring: cat.recurring }))
              setCat({ name: '', recurring: false })
              toast('تم إضافة البند')
            }}><Icon name="plus" size={13} /> إضافة</button>
          )}>
            <div className="form" style={{ marginBottom: 10 }}>
              <Field label="بند جديد"><input className="inp" value={cat.name} onChange={(e) => setCat({ ...cat, name: e.target.value })} /></Field>
              <Field label="متكرر شهريًا">
                <select className="sel" value={cat.recurring ? '1' : '0'} onChange={(e) => setCat({ ...cat, recurring: e.target.value === '1' })}>
                  <option value="0">لا</option><option value="1">نعم</option>
                </select>
              </Field>
            </div>
            {db.expenseCategories.map((c) => (
              <div className="row" key={c.id}>
                <span>{c.name}</span>
                <span style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                  <span className="mut">{money0(round2(db.expenses.filter((e) => e.categoryId === c.id).reduce((a, e) => a + e.amount, 0)))}</span>
                  {c.recurring && <Tag tone="bl">شهري</Tag>}
                </span>
              </div>
            ))}
          </Card>
          <Card title="تذكير المصروفات المتكررة">
            {db.expenseCategories.filter((c) => c.recurring).map((c) => {
              const last = db.expenses.filter((e) => e.categoryId === c.id).slice(-1)[0]
              const days = last ? Math.round((Date.now() - new Date(last.at).getTime()) / 86400000) : 99
              return (
                <div className="row" key={c.id}>
                  <span>{c.name}</span>
                  <Tag tone={days > 30 ? 'or' : 'gr'}>{last ? `آخر مرة من ${days} يوم` : 'لسه متسجلش'}</Tag>
                </div>
              )
            })}
            <div className="hr" />
            <div className="mut" style={{ fontSize: 11.5 }}>النظام ينبّهك هنا لو عدّى شهر على آخر تسجيل للبند المتكرر (إيجار، إنترنت، مرتبات).</div>
          </Card>
        </div>
      )}

      {tab === 'salaries' && (
        <div className="split2">
          <Card title="الموظفين">
            {db.employees.map((em) => (
              <div className="row" key={em.id}>
                <span>{em.name} <span className="mut">· {db.roles[em.role]?.name}</span></span>
                <span style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                  <b>{money0(em.salary)}</b>
                  {can('expenses', 'c') && <button className="btn btn-sm" onClick={() => setSalaryFor({ employeeId: em.id, amount: em.salary, advance: 0, accountId: db.accounts[0].id })}>صرف</button>}
                </span>
              </div>
            ))}
          </Card>
          <Card title="آخر المرتبات المصروفة">
            {db.salaries.slice().reverse().slice(0, 10).map((s) => (
              <div className="row" key={s.id}>
                <span>{db.employees.find((e) => e.id === s.employeeId)?.name} <span className="mut">· {fmtDate(s.at)}</span></span>
                <span style={{ display: 'flex', gap: 8 }}>
                  {s.advance > 0 && <Tag tone="or">سلفة {money0(s.advance)}</Tag>}
                  <b>{money0(s.amount)}</b>
                </span>
              </div>
            ))}
            {!db.salaries.length && <Empty title="مفيش مرتبات مصروفة" />}
          </Card>
        </div>
      )}

      {form && (
        <Modal title="مصروف جديد" onClose={() => setForm(null)} footer={
          <>
            <button className="btn btn-p" onClick={saveExpense}>حفظ المصروف</button>
            <button className="btn" onClick={() => setForm(null)}>إلغاء</button>
          </>
        }>
          <div className="form">
            <Field label="البند">
              <select className="sel" value={form.categoryId} onChange={(e) => setForm({ ...form, categoryId: e.target.value })}>
                {db.expenseCategories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </Field>
            <Field label="المبلغ"><input className="inp num" type="number" value={form.amount} onChange={(e) => setForm({ ...form, amount: Number(e.target.value) })} /></Field>
            <Field label="من حساب">
              <select className="sel" value={form.accountId} onChange={(e) => setForm({ ...form, accountId: e.target.value })}>
                {db.accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
              </select>
            </Field>
            <Field label="التاريخ"><input className="inp" type="date" value={form.at} onChange={(e) => setForm({ ...form, at: e.target.value })} /></Field>
            <Field label="ملاحظة" full><input className="inp" value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} /></Field>
          </div>
        </Modal>
      )}

      {salaryFor && (
        <Modal title="صرف مرتب" onClose={() => setSalaryFor(null)} footer={
          <>
            <button className="btn btn-g" onClick={saveSalary}>تأكيد الصرف</button>
            <button className="btn" onClick={() => setSalaryFor(null)}>إلغاء</button>
          </>
        }>
          <div className="form">
            <Field label="الموظف">
              <select className="sel" value={salaryFor.employeeId} onChange={(e) => setSalaryFor({ ...salaryFor, employeeId: e.target.value })}>
                {db.employees.map((em) => <option key={em.id} value={em.id}>{em.name} — {money0(em.salary)}</option>)}
              </select>
            </Field>
            <Field label="المبلغ"><input className="inp num" type="number" value={salaryFor.amount} onChange={(e) => setSalaryFor({ ...salaryFor, amount: Number(e.target.value) })} /></Field>
            <Field label="سلفة مخصومة"><input className="inp num" type="number" value={salaryFor.advance} onChange={(e) => setSalaryFor({ ...salaryFor, advance: Number(e.target.value) })} /></Field>
            <Field label="من حساب">
              <select className="sel" value={salaryFor.accountId} onChange={(e) => setSalaryFor({ ...salaryFor, accountId: e.target.value })}>
                {db.accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
              </select>
            </Field>
          </div>
        </Modal>
      )}
    </>
  )
}
