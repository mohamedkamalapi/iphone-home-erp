import React, { useMemo, useState } from 'react'
import { useStore } from '../state/store'
import { Card, Empty, Field, Modal, PageHead, Seg, Tag } from '../components/ui'
import { Icon } from '../components/icons'
import { fmtDT, money, money0, num, nowISO, round2, uid, search } from '../lib/format'
import { accountBalance, totalCash, totalBanks } from '../lib/queries'
import { audit, postExpense, postManualEntry } from '../lib/posting'
import { exportCSV } from '../lib/export'

export default function Accounts() {
  const { db, commit, user, toast, can } = useStore()
  const [tab, setTab] = useState<'accounts' | 'ledger' | 'journal' | 'shifts'>('accounts')
  const [q, setQ] = useState('')
  const [transfer, setTransfer] = useState<{ from: string; to: string; amount: number; note: string } | null>(null)
  const [newAcc, setNewAcc] = useState<{ name: string; type: 'cash' | 'bank' | 'wallet'; opening: number; provider: string } | null>(null)
  const [entry, setEntry] = useState<{ direction: 'in' | 'out'; accountId: string; amount: number; category: string; note: string; at: string } | null>(null)
  const [exp, setExp] = useState<{ categoryId: string; amount: number; accountId: string; note: string; at: string } | null>(null)

  const txs = useMemo(() => db.transactions
    .filter((t) => search([t.category, t.ref, t.note, db.accounts.find((a) => a.id === t.accountId)?.name], q))
    .slice().reverse().slice(0, 250), [db, q])

  const doTransfer = () => {
    if (!transfer || transfer.amount <= 0) { toast('اكتب مبلغ صحيح', 'err'); return }
    commit((d) => {
      d.transactions.push({ id: uid('tx'), at: nowISO(), accountId: transfer.from, direction: 'out', amount: transfer.amount, category: 'تحويل داخلي', ref: 'TRF', note: transfer.note, userId: user!.id })
      d.transactions.push({ id: uid('tx'), at: nowISO(), accountId: transfer.to, direction: 'in', amount: transfer.amount, category: 'تحويل داخلي', ref: 'TRF', note: transfer.note, userId: user!.id })
      audit(d, user!.id, 'transfer', 'account', transfer.from, `تحويل ${transfer.amount} بين الحسابات`)
    })
    toast('تم التحويل بين الحسابات')
    setTransfer(null)
  }

  const addAccount = () => {
    if (!newAcc?.name.trim()) { toast('اكتب اسم الحساب', 'err'); return }
    commit((d) => {
      d.accounts.push({ id: uid('ac'), name: newAcc.name, type: newAcc.type, opening: Number(newAcc.opening) || 0, provider: newAcc.provider || undefined })
    })
    toast('تم إضافة الحساب')
    setNewAcc(null)
  }

  const CATS = ['إيراد آخر', 'رأس مال / إيداع', 'تحصيل من عميل', 'سداد لمورد', 'إيجار', 'كهرباء ومياه', 'مرتبات', 'مصاريف نقل', 'سلفة', 'أخرى']

  const saveEntry = () => {
    if (!entry || !(entry.amount > 0)) { toast('اكتب مبلغ صحيح', 'err'); return }
    const at = entry.at ? new Date(entry.at).toISOString() : nowISO()
    commit((d) => {
      postManualEntry(d, { at, accountId: entry.accountId, direction: entry.direction, amount: Number(entry.amount), category: entry.category || 'أخرى', note: entry.note, userId: user!.id })
    })
    toast(entry.direction === 'in' ? 'تم تسجيل حركة واردة (دائن)' : 'تم تسجيل حركة صادرة (مدين)')
    setEntry(null)
  }

  const saveExp = () => {
    if (!exp || !(exp.amount > 0)) { toast('اكتب مبلغ صحيح', 'err'); return }
    const e = { id: uid('ex'), at: exp.at ? new Date(exp.at).toISOString() : nowISO(), categoryId: exp.categoryId, amount: Number(exp.amount), accountId: exp.accountId, note: exp.note, userId: user!.id }
    commit((d) => { d.expenses.push(e); postExpense(d, e) })
    toast('تم تسجيل المصروف')
    setExp(null)
  }

  const total = totalCash(db) + totalBanks(db)

  return (
    <>
      <PageHead title="الحسابات والخزنة" sub={`إجمالي الأرصدة ${money0(total)} · ${db.accounts.length} حساب · ${db.journal.length} قيد يومية`}>
        <Seg value={tab} onChange={setTab} options={[
          { v: 'accounts', l: 'الحسابات' }, { v: 'ledger', l: 'الحركة المالية' }, { v: 'journal', l: 'قيود اليومية' }, { v: 'shifts', l: 'الورديات' },
        ]} />
        {can('accounts', 'c') && <button className="btn btn-p" onClick={() => setTransfer({ from: db.accounts[0]?.id, to: db.accounts[1]?.id, amount: 0, note: '' })}><Icon name="transfer" size={15} /> تحويل</button>}
      </PageHead>

      {can('accounts', 'c') && (
        <div className="qbar">
          <button className="qbtn in" onClick={() => setEntry({ direction: 'in', accountId: db.accounts[0]?.id, amount: 0, category: 'إيراد آخر', note: '', at: '' })}>
            <Icon name="down" size={17} />وارد (دائن)
          </button>
          <button className="qbtn out" onClick={() => setEntry({ direction: 'out', accountId: db.accounts[0]?.id, amount: 0, category: 'سداد لمورد', note: '', at: '' })}>
            <Icon name="up" size={17} />صادر (مدين)
          </button>
          <button className="qbtn exp" onClick={() => setExp({ categoryId: db.expenseCategories[0]?.id || '', amount: 0, accountId: db.accounts[0]?.id, note: '', at: '' })}>
            <Icon name="expenses" size={17} />مصروف
          </button>
        </div>
      )}

      {tab === 'accounts' && (
        <>
          <div className="grid kpis" style={{ marginBottom: 12 }}>
            {db.accounts.map((a) => (
              <div className="card kpi" key={a.id}>
                <small>{a.name} · {a.type === 'cash' ? 'خزنة' : a.type === 'bank' ? 'بنك' : 'محفظة'}</small>
                <b className={accountBalance(db, a.id) < 0 ? 'down' : ''}>{money0(accountBalance(db, a.id))}</b>
                <div className="d mut">رصيد افتتاحي {money0(a.opening)}{a.provider ? ' · ' + a.provider : ''}</div>
              </div>
            ))}
            {can('accounts', 'c') && (
              <button className="card kpi" style={{ display: 'grid', placeItems: 'center', cursor: 'pointer', borderStyle: 'dashed' }}
                onClick={() => setNewAcc({ name: '', type: 'bank', opening: 0, provider: '' })}>
                <Icon name="plus" size={22} /><small>حساب جديد</small>
              </button>
            )}
          </div>
          <Card title="آخر الحركات المالية">
            <div className="tbl-wrap">
              <table className="tbl">
                <thead><tr><th>التاريخ</th><th>الحساب</th><th>البيان</th><th>المرجع</th><th className="end">وارد</th><th className="end">صادر</th></tr></thead>
                <tbody>
                  {db.transactions.slice(-12).reverse().map((t) => (
                    <tr key={t.id}>
                      <td>{fmtDT(t.at)}</td>
                      <td>{db.accounts.find((a) => a.id === t.accountId)?.name}</td>
                      <td>{t.category}</td>
                      <td className="mono mut">{t.ref}</td>
                      <td className="end num up">{t.direction === 'in' ? money0(t.amount) : '—'}</td>
                      <td className="end num down">{t.direction === 'out' ? money0(t.amount) : '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </>
      )}

      {tab === 'ledger' && (
        <Card>
          <div style={{ display: 'flex', gap: 8, marginBottom: 10 }}>
            <input className="inp" style={{ width: 240 }} placeholder="بحث في الحركات" value={q} onChange={(e) => setQ(e.target.value)} />
            <button className="btn btn-sm" onClick={() => exportCSV('transactions', [['التاريخ', 'الحساب', 'البيان', 'المرجع', 'وارد', 'صادر'], ...txs.map((t) => [fmtDT(t.at), db.accounts.find((a) => a.id === t.accountId)?.name || '', t.category, t.ref, t.direction === 'in' ? t.amount : '', t.direction === 'out' ? t.amount : ''])])}>
              <Icon name="download" size={14} /> CSV
            </button>
          </div>
          <div className="tbl-wrap" style={{ maxHeight: 560 }}>
            <table className="tbl">
              <thead><tr><th>التاريخ</th><th>الحساب</th><th>البيان</th><th>المرجع</th><th>ملاحظة</th><th className="end">وارد</th><th className="end">صادر</th></tr></thead>
              <tbody>
                {txs.map((t) => (
                  <tr key={t.id}>
                    <td>{fmtDT(t.at)}</td>
                    <td>{db.accounts.find((a) => a.id === t.accountId)?.name}</td>
                    <td>{t.category}</td>
                    <td className="mono mut">{t.ref}</td>
                    <td className="mut">{t.note || '—'}</td>
                    <td className="end num up">{t.direction === 'in' ? money0(t.amount) : ''}</td>
                    <td className="end num down">{t.direction === 'out' ? money0(t.amount) : ''}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {!txs.length && <Empty title="مفيش حركات" />}
        </Card>
      )}

      {tab === 'journal' && (
        <Card title="قيود اليومية (مزدوجة)" extra={<span className="pill">كل حركة لها طرفين: مدين = دائن</span>}>
          <div className="jelist">
            {db.journal.slice(-60).reverse().map((j) => (
              <div className="jeitem" key={j.id}>
                <div className="jehead">
                  <b>{j.memo}</b>
                  <span className="mut mono je-meta" dir="ltr">{j.ref} · {fmtDT(j.at).replace(/[\u200e\u200f]/g, "")}</span>
                </div>
                {j.lines.map((l, i) => (
                  <div className="jeline" key={j.id + i}>
                    <span className="jeacc">{l.account}</span>
                    <span className="jevals">
                      {l.debit ? <span className="up">مدين {money0(l.debit)}</span> : null}
                      {l.credit ? <span className="down">دائن {money0(l.credit)}</span> : null}
                    </span>
                  </div>
                ))}
              </div>
            ))}
          </div>
          {!db.journal.length && <Empty title="مفيش قيود لسه" />}
        </Card>
      )}

      {tab === 'shifts' && (
        <Card title="الورديات">
          <div className="tbl-wrap">
            <table className="tbl">
              <thead><tr><th>الموظف</th><th>الفتح</th><th>الإغلاق</th><th className="end">رصيد البداية</th><th className="end">المتوقع</th><th className="end">الفعلي</th><th className="end">الفرق</th><th>الحالة</th></tr></thead>
              <tbody>
                {db.shifts.slice().reverse().map((s) => (
                  <tr key={s.id}>
                    <td>{db.users.find((u) => u.id === s.userId)?.name}</td>
                    <td>{fmtDT(s.openedAt)}</td>
                    <td>{s.closedAt ? fmtDT(s.closedAt) : '—'}</td>
                    <td className="end num">{money0(s.openingCash)}</td>
                    <td className="end num">{s.expectedCash != null ? money0(s.expectedCash) : '—'}</td>
                    <td className="end num">{s.closingCash != null ? money0(s.closingCash) : '—'}</td>
                    <td className={'end num ' + ((s.variance || 0) < 0 ? 'down' : 'up')}>{s.variance != null ? money0(s.variance) : '—'}</td>
                    <td><Tag tone={s.closedAt ? '' : 'gr'}>{s.closedAt ? 'مغلقة' : 'مفتوحة'}</Tag></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {transfer && (
        <Modal title="تحويل بين الحسابات" onClose={() => setTransfer(null)} footer={
          <>
            <button className="btn btn-p" onClick={doTransfer}>تحويل</button>
            <button className="btn" onClick={() => setTransfer(null)}>إلغاء</button>
          </>
        }>
          <div className="form">
            <Field label="من حساب">
              <select className="sel" value={transfer.from} onChange={(e) => setTransfer({ ...transfer, from: e.target.value })}>
                {db.accounts.map((a) => <option key={a.id} value={a.id}>{a.name} — {money0(accountBalance(db, a.id))}</option>)}
              </select>
            </Field>
            <Field label="إلى حساب">
              <select className="sel" value={transfer.to} onChange={(e) => setTransfer({ ...transfer, to: e.target.value })}>
                {db.accounts.map((a) => <option key={a.id} value={a.id}>{a.name} — {money0(accountBalance(db, a.id))}</option>)}
              </select>
            </Field>
            <Field label="المبلغ"><input className="inp num" type="number" value={transfer.amount} onChange={(e) => setTransfer({ ...transfer, amount: Number(e.target.value) })} /></Field>
            <Field label="ملاحظة"><input className="inp" value={transfer.note} onChange={(e) => setTransfer({ ...transfer, note: e.target.value })} /></Field>
          </div>
        </Modal>
      )}

      {newAcc && (
        <Modal title="حساب جديد" onClose={() => setNewAcc(null)} footer={
          <>
            <button className="btn btn-p" onClick={addAccount}>حفظ</button>
            <button className="btn" onClick={() => setNewAcc(null)}>إلغاء</button>
          </>
        }>
          <div className="form">
            <Field label="اسم الحساب"><input className="inp" value={newAcc.name} onChange={(e) => setNewAcc({ ...newAcc, name: e.target.value })} placeholder="بنك مصر / فودافون كاش" /></Field>
            <Field label="النوع">
              <select className="sel" value={newAcc.type} onChange={(e) => setNewAcc({ ...newAcc, type: e.target.value as any })}>
                <option value="cash">خزنة</option><option value="bank">بنك</option><option value="wallet">محفظة</option>
              </select>
            </Field>
            <Field label="رصيد افتتاحي"><input className="inp num" type="number" value={newAcc.opening} onChange={(e) => setNewAcc({ ...newAcc, opening: Number(e.target.value) })} /></Field>
            <Field label="الجهة"><input className="inp" value={newAcc.provider} onChange={(e) => setNewAcc({ ...newAcc, provider: e.target.value })} /></Field>
          </div>
        </Modal>
      )}

      {entry && (
        <Modal title={entry.direction === 'in' ? 'تسجيل حركة واردة (دائن)' : 'تسجيل حركة صادرة (مدين)'} onClose={() => setEntry(null)} footer={
          <>
            <button className="btn btn-p" onClick={saveEntry}>حفظ الحركة</button>
            <button className="btn" onClick={() => setEntry(null)}>إلغاء</button>
          </>
        }>
          <div className="form">
            <Field label="الحساب">
              <select className="sel" value={entry.accountId} onChange={(e) => setEntry({ ...entry, accountId: e.target.value })}>
                {db.accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
              </select>
            </Field>
            <Field label="المبلغ"><input className="inp num" type="number" inputMode="decimal" value={entry.amount || ''} onChange={(e) => setEntry({ ...entry, amount: Number(e.target.value) })} /></Field>
            <Field label="البيان / التصنيف">
              <select className="sel" value={entry.category} onChange={(e) => setEntry({ ...entry, category: e.target.value })}>
                {CATS.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </Field>
            <Field label="التاريخ"><input className="inp" type="date" value={entry.at} onChange={(e) => setEntry({ ...entry, at: e.target.value })} /></Field>
            <Field label="ملاحظة" full><input className="inp" placeholder="تفاصيل الحركة" value={entry.note} onChange={(e) => setEntry({ ...entry, note: e.target.value })} /></Field>
          </div>
        </Modal>
      )}

      {exp && (
        <Modal title="تسجيل مصروف" onClose={() => setExp(null)} footer={
          <>
            <button className="btn btn-p" onClick={saveExp}>حفظ المصروف</button>
            <button className="btn" onClick={() => setExp(null)}>إلغاء</button>
          </>
        }>
          <div className="form">
            <Field label="بند المصروف">
              <select className="sel" value={exp.categoryId} onChange={(e) => setExp({ ...exp, categoryId: e.target.value })}>
                {db.expenseCategories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </Field>
            <Field label="المبلغ"><input className="inp num" type="number" inputMode="decimal" value={exp.amount || ''} onChange={(e) => setExp({ ...exp, amount: Number(e.target.value) })} /></Field>
            <Field label="من حساب">
              <select className="sel" value={exp.accountId} onChange={(e) => setExp({ ...exp, accountId: e.target.value })}>
                {db.accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
              </select>
            </Field>
            <Field label="التاريخ"><input className="inp" type="date" value={exp.at} onChange={(e) => setExp({ ...exp, at: e.target.value })} /></Field>
            <Field label="ملاحظة" full><input className="inp" value={exp.note} onChange={(e) => setExp({ ...exp, note: e.target.value })} /></Field>
          </div>
        </Modal>
      )}
    </>
  )
}
