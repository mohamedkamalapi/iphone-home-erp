import React, { useMemo, useState } from 'react'
import { useStore } from '../state/store'
import { Card, Empty, PageHead, Tag } from '../components/ui'
import { Icon } from '../components/icons'
import { fmtDT, search } from '../lib/format'
import { exportCSV } from '../lib/export'

const ACTION_LABEL: Record<string, string> = {
  login: 'تسجيل دخول', create: 'إضافة', update: 'تعديل', delete: 'حذف', discount: 'خصم',
  refund: 'مرتجع', adjust: 'تعديل مخزون', stock_count: 'جرد', transfer: 'تحويل', status: 'تغيير حالة',
  deliver: 'تسليم صيانة', collect: 'تحصيل قسط', permissions: 'تعديل صلاحيات', shift_close: 'إغلاق وردية',
}
const ENTITY_LABEL: Record<string, string> = {
  auth: 'دخول', product: 'منتج', sale: 'فاتورة', purchase: 'مشتريات', expense: 'مصروف', customer: 'عميل',
  supplier: 'مورد', repair: 'صيانة', installment: 'قسط', inventory: 'مخزون', account: 'حساب', role: 'صلاحيات',
  settings: 'إعدادات', user: 'مستخدم', shift: 'وردية',
}

export default function Audit() {
  const { db } = useStore()
  const [q, setQ] = useState('')
  const [act, setAct] = useState('all')

  const rows = useMemo(() => db.audit
    .filter((a) => (act === 'all' ? true : a.action === act))
    .filter((a) => search([a.detail, a.entity, db.users.find((u) => u.id === a.userId)?.name], q))
    .slice(0, 400), [db, q, act])

  return (
    <>
      <PageHead title="سجل الحركات" sub={`${db.audit.length} حركة مسجلة · كل حركة حساسة بتتسجل باسم المستخدم والوقت`}>
        <input className="inp" style={{ width: 230 }} placeholder="بحث في السجل" value={q} onChange={(e) => setQ(e.target.value)} />
        <select className="sel" style={{ width: 160 }} value={act} onChange={(e) => setAct(e.target.value)}>
          <option value="all">كل الحركات</option>
          {Object.entries(ACTION_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
        <button className="btn" onClick={() => exportCSV('audit-log', [['التاريخ', 'المستخدم', 'الحركة', 'الكيان', 'التفاصيل'], ...rows.map((a) => [fmtDT(a.at), db.users.find((u) => u.id === a.userId)?.name || a.userId, ACTION_LABEL[a.action] || a.action, ENTITY_LABEL[a.entity] || a.entity, a.detail])])}>
          <Icon name="download" size={14} /> تصدير
        </button>
      </PageHead>

      <Card>
        <div className="tbl-wrap" style={{ maxHeight: 620 }}>
          <table className="tbl">
            <thead><tr><th>الوقت</th><th>المستخدم</th><th>الحركة</th><th>على</th><th>التفاصيل</th></tr></thead>
            <tbody>
              {rows.map((a) => (
                <tr key={a.id}>
                  <td>{fmtDT(a.at)}</td>
                  <td>{db.users.find((u) => u.id === a.userId)?.name || a.userId}</td>
                  <td><Tag tone={a.action === 'delete' || a.action === 'refund' ? 'rd' : a.action === 'create' ? 'gr' : 'bl'}>{ACTION_LABEL[a.action] || a.action}</Tag></td>
                  <td>{ENTITY_LABEL[a.entity] || a.entity}</td>
                  <td className="mut">{a.detail}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!rows.length && <Empty title="مفيش حركات مطابقة" />}
      </Card>
    </>
  )
}
