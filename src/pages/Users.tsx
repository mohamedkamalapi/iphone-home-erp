import React, { useState } from 'react'
import { useStore } from '../state/store'
import { Card, Field, Modal, PageHead, Tag } from '../components/ui'
import { Icon } from '../components/icons'
import { nowISO, uid } from '../lib/format'
import { audit } from '../lib/posting'
import type { ModuleKey, Role, User } from '../lib/types'

const MODS: { k: ModuleKey; n: string }[] = [
  { k: 'dashboard', n: 'لوحة التحكم' }, { k: 'pos', n: 'نقطة البيع' }, { k: 'products', n: 'المنتجات' },
  { k: 'inventory', n: 'المخزون' }, { k: 'purchases', n: 'المشتريات' }, { k: 'suppliers', n: 'الموردين' },
  { k: 'customers', n: 'العملاء' }, { k: 'installments', n: 'التقسيط' }, { k: 'repairs', n: 'الصيانة' },
  { k: 'accounts', n: 'الحسابات' }, { k: 'expenses', n: 'المصروفات' }, { k: 'reports', n: 'التقارير' },
  { k: 'settings', n: 'الإعدادات' }, { k: 'users', n: 'المستخدمين' }, { k: 'audit', n: 'سجل الحركات' },
]
const ROLES: Role[] = ['owner', 'manager', 'cashier', 'technician', 'accountant']

export default function Users() {
  const { db, commit, user, toast, can } = useStore()
  const [edit, setEdit] = useState<Partial<User> | null>(null)
  const [roleTab, setRoleTab] = useState<Role>('cashier')

  const save = () => {
    if (!edit?.name?.trim() || !edit?.email?.trim()) { toast('الاسم والبريد مطلوبين', 'err'); return }
    if (!edit.id && (!edit.password || edit.password.length < 5)) { toast('كلمة المرور 5 حروف على الأقل', 'err'); return }
    commit((d) => {
      if (edit.id) {
        const u = d.users.find((x) => x.id === edit.id)!
        Object.assign(u, { name: edit.name, email: edit.email, role: edit.role, phone: edit.phone, active: edit.active })
        if (edit.password) u.password = edit.password
        audit(d, user!.id, 'update', 'user', u.id, 'تعديل مستخدم ' + u.name)
      } else {
        const u: User = {
          id: uid('u'), name: edit.name!, email: edit.email!, password: edit.password!, role: (edit.role as Role) || 'cashier',
          phone: edit.phone, active: true, branchId: 'b-1', createdAt: nowISO(),
        }
        d.users.push(u)
        audit(d, user!.id, 'create', 'user', u.id, 'إضافة مستخدم ' + u.name)
      }
    })
    toast('تم الحفظ')
    setEdit(null)
  }

  const toggle = (role: Role, mod: ModuleKey, key: 'v' | 'c' | 'e' | 'd' | 'x') => {
    commit((d) => {
      const p = d.roles[role].perms[mod]
      ;(p as any)[key] = !(p as any)[key]
      audit(d, user!.id, 'permissions', 'role', role, `تعديل صلاحية ${role} / ${mod} / ${key}`)
    })
  }

  if (!can('users')) {
    return <Card><div className="empty"><Icon name="lock" size={28} /><b>الصفحة دي لصاحب المحل والمدير بس</b></div></Card>
  }

  return (
    <>
      <PageHead title="المستخدمين والصلاحيات" sub={`${db.users.length} مستخدم · ${ROLES.length} دور · مصفوفة صلاحيات لكل موديول`}>
        <button className="btn btn-p" onClick={() => setEdit({ name: '', email: '', password: '', role: 'cashier', phone: '' })}><Icon name="plus" size={15} /> مستخدم جديد</button>
      </PageHead>

      <Card title="المستخدمين" style={{ marginBottom: 12 }}>
        <div className="tbl-wrap">
          <table className="tbl">
            <thead><tr><th>الاسم</th><th>البريد</th><th>الدور</th><th>التليفون</th><th>الحالة</th><th></th></tr></thead>
            <tbody>
              {db.users.map((u) => (
                <tr key={u.id}>
                  <td><b>{u.name}</b></td>
                  <td className="mono">{u.email}</td>
                  <td><Tag tone={u.role === 'owner' ? 'pu' : u.role === 'manager' ? 'bl' : ''}>{db.roles[u.role].name}</Tag></td>
                  <td className="mono mut">{u.phone || '—'}</td>
                  <td><Tag tone={u.active ? 'gr' : 'rd'}>{u.active ? 'نشط' : 'موقوف'}</Tag></td>
                  <td>
                    <button className="btn btn-ico btn-sm" onClick={() => setEdit(u)}><Icon name="edit" size={13} /></button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <Card title="مصفوفة الصلاحيات" extra={
        <div className="chips">
          {ROLES.map((r) => <button key={r} className={'chip ' + (roleTab === r ? 'on' : '')} onClick={() => setRoleTab(r)}>{db.roles[r].name}</button>)}
        </div>
      }>
        <div className="mut" style={{ fontSize: 12, marginBottom: 8 }}>
          الدور: <b>{db.roles[roleTab].name}</b> — حد الخصم {db.roles[roleTab].discountLimit}% · تعديل الأسعار {db.roles[roleTab].priceEdit ? 'مسموح' : 'ممنوع'} · المرتجعات {db.roles[roleTab].refund ? 'مسموحة' : 'ممنوعة'}
        </div>
        <div className="tbl-wrap">
          <table className="tbl">
            <thead><tr><th>الموديول</th><th>عرض</th><th>إضافة</th><th>تعديل</th><th>حذف</th><th>تصدير</th></tr></thead>
            <tbody>
              {MODS.map((m) => {
                const p = db.roles[roleTab].perms[m.k]
                return (
                  <tr key={m.k}>
                    <td>{m.n}</td>
                    {(['v', 'c', 'e', 'd', 'x'] as const).map((k) => (
                      <td key={k}>
                        <button className={'btn btn-sm ' + (p[k] ? 'btn-p' : '')} style={{ minWidth: 44 }} onClick={() => toggle(roleTab, m.k, k)}>
                          {p[k] ? '✓' : '—'}
                        </button>
                      </td>
                    ))}
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
        <div className="hr" />
        <div className="form">
          <Field label="حد الخصم للدور (%)">
            <input className="inp num" type="number" value={db.roles[roleTab].discountLimit}
              onChange={(e) => commit((d) => { d.roles[roleTab].discountLimit = Number(e.target.value) })} />
          </Field>
          <Field label="صلاحية تعديل السعر">
            <select className="sel" value={db.roles[roleTab].priceEdit ? '1' : '0'}
              onChange={(e) => commit((d) => { d.roles[roleTab].priceEdit = e.target.value === '1' })}>
              <option value="1">مسموح</option><option value="0">ممنوع</option>
            </select>
          </Field>
          <Field label="صلاحية المرتجعات">
            <select className="sel" value={db.roles[roleTab].refund ? '1' : '0'}
              onChange={(e) => commit((d) => { d.roles[roleTab].refund = e.target.value === '1' })}>
              <option value="1">مسموح</option><option value="0">ممنوع</option>
            </select>
          </Field>
        </div>
      </Card>

      {edit && (
        <Modal title={edit.id ? 'تعديل مستخدم' : 'مستخدم جديد'} onClose={() => setEdit(null)} footer={
          <>
            <button className="btn btn-p" onClick={save}>حفظ</button>
            <button className="btn" onClick={() => setEdit(null)}>إلغاء</button>
          </>
        }>
          <div className="form">
            <Field label="الاسم"><input className="inp" value={edit.name || ''} onChange={(e) => setEdit({ ...edit, name: e.target.value })} /></Field>
            <Field label="البريد الإلكتروني"><input className="inp" value={edit.email || ''} onChange={(e) => setEdit({ ...edit, email: e.target.value })} /></Field>
            <Field label="الدور">
              <select className="sel" value={edit.role || 'cashier'} onChange={(e) => setEdit({ ...edit, role: e.target.value as Role })}>
                {ROLES.map((r) => <option key={r} value={r}>{db.roles[r].name}</option>)}
              </select>
            </Field>
            <Field label="التليفون"><input className="inp" value={edit.phone || ''} onChange={(e) => setEdit({ ...edit, phone: e.target.value })} /></Field>
            <Field label={edit.id ? 'كلمة مرور جديدة (اتركها فاضية)' : 'كلمة المرور'}><input className="inp" type="password" value={edit.password || ''} onChange={(e) => setEdit({ ...edit, password: e.target.value })} /></Field>
            {edit.id && (
              <Field label="الحالة">
                <select className="sel" value={edit.active ? '1' : '0'} onChange={(e) => setEdit({ ...edit, active: e.target.value === '1' })}>
                  <option value="1">نشط</option><option value="0">موقوف</option>
                </select>
              </Field>
            )}
          </div>
        </Modal>
      )}
    </>
  )
}
