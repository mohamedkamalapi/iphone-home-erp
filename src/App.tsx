import React, { useEffect, useState } from 'react'
import { StoreProvider, useStore } from './state/store'
import { Icon, AppleLogo } from './components/icons'
import { Toasts } from './components/ui'
import NicePickers from './components/NicePickers'
import Login from './pages/Login'
import Dashboard from './pages/Dashboard'
import POS from './pages/POS'
import Products from './pages/Products'
import Inventory from './pages/Inventory'
import Purchases from './pages/Purchases'
import Suppliers from './pages/Suppliers'
import Customers from './pages/Customers'
import Installments from './pages/Installments'
import Repairs from './pages/Repairs'
import Accounts from './pages/Accounts'
import Expenses from './pages/Expenses'
import Reports from './pages/Reports'
import Settings from './pages/Settings'
import Users from './pages/Users'
import Audit from './pages/Audit'
import type { ModuleKey } from './lib/types'

export const ROUTES: { key: string; label: string; icon: string; mod: ModuleKey; group: string }[] = [
  { key: 'dashboard', label: 'لوحة التحكم', icon: 'dashboard', mod: 'dashboard', group: 'الرئيسية' },
  { key: 'pos', label: 'نقطة البيع', icon: 'pos', mod: 'pos', group: 'الرئيسية' },
  { key: 'products', label: 'المنتجات', icon: 'products', mod: 'products', group: 'المخزون' },
  { key: 'inventory', label: 'المخزون والحركات', icon: 'inventory', mod: 'inventory', group: 'المخزون' },
  { key: 'purchases', label: 'المشتريات', icon: 'purchases', mod: 'purchases', group: 'المخزون' },
  { key: 'suppliers', label: 'الموردين', icon: 'suppliers', mod: 'suppliers', group: 'المخزون' },
  { key: 'customers', label: 'العملاء', icon: 'customers', mod: 'customers', group: 'المبيعات' },
  { key: 'installments', label: 'التقسيط', icon: 'installments', mod: 'installments', group: 'المبيعات' },
  { key: 'repairs', label: 'الصيانة', icon: 'repairs', mod: 'repairs', group: 'الورشة' },
  { key: 'accounts', label: 'الحسابات والخزنة', icon: 'accounts', mod: 'accounts', group: 'المالية' },
  { key: 'expenses', label: 'المصروفات والمرتبات', icon: 'expenses', mod: 'expenses', group: 'المالية' },
  { key: 'reports', label: 'التقارير', icon: 'reports', mod: 'reports', group: 'المالية' },
  { key: 'users', label: 'المستخدمين والصلاحيات', icon: 'users', mod: 'users', group: 'النظام' },
  { key: 'audit', label: 'سجل الحركات', icon: 'audit', mod: 'audit', group: 'النظام' },
  { key: 'settings', label: 'الإعدادات', icon: 'settings', mod: 'settings', group: 'النظام' },
]

const PAGES: Record<string, React.ComponentType<any>> = {
  dashboard: Dashboard, pos: POS, products: Products, inventory: Inventory, purchases: Purchases,
  suppliers: Suppliers, customers: Customers, installments: Installments, repairs: Repairs,
  accounts: Accounts, expenses: Expenses, reports: Reports, settings: Settings, users: Users, audit: Audit,
}

function useHash() {
  const [hash, setHash] = useState(() => (location.hash || '#/dashboard').replace(/^#\/?/, '') || 'dashboard')
  useEffect(() => {
    const h = () => setHash((location.hash || '#/dashboard').replace(/^#\/?/, '') || 'dashboard')
    window.addEventListener('hashchange', h)
    return () => window.removeEventListener('hashchange', h)
  }, [])
  return hash
}

export const go = (key: string) => { location.hash = '#/' + key; window.scrollTo({ top: 0 }) }


/** On phones every table becomes a card list: copy each header into its cells as data-label. */
function useTableLabels(dep: unknown) {
  useEffect(() => {
    const apply = () => {
      document.querySelectorAll('table.tbl').forEach((t) => {
        const heads = Array.from(t.querySelectorAll('thead th')).map((th) => (th.textContent || '').trim())
        t.querySelectorAll('tbody tr').forEach((tr) => {
          Array.from(tr.querySelectorAll('td')).forEach((td, i) => {
            if (!td.getAttribute('data-label') && heads[i]) td.setAttribute('data-label', heads[i])
          })
        })
      })
    }
    apply()
    const id = window.setTimeout(apply, 250)
    return () => window.clearTimeout(id)
  }, [dep])
}

function Shell() {
  const { user, db, toasts, logout, can, online, role, queued } = useStore()
  const route = useHash()
  const { tick } = useStore()
  useTableLabels(route + ':' + tick)

  if (!user) return <Login />

  const current = ROUTES.find((r) => r.key === route) || ROUTES[0]
  const allowed = can(current.mod)
  const Page = PAGES[current.key] || Dashboard
  const groups = Array.from(new Set(ROUTES.map((r) => r.group)))
  const tabs = ['dashboard', 'pos', 'products', 'repairs', 'reports']

  return (
    <div className="app">
      <aside className="side">
        <div className="brand">
          <div className="logo"><AppleLogo size={22} /></div>
          <div>
            <b>{db.settings.storeName}</b>
            <small>نظام إدارة المحل</small>
          </div>
        </div>
        <nav className="nav">
          {groups.map((g) => (
            <React.Fragment key={g}>
              <div className="grp">{g}</div>
              {ROUTES.filter((r) => r.group === g).map((r) => {
                const ok = can(r.mod)
                return (
                  <a key={r.key} href={'#/' + r.key} className={route === r.key ? 'on' : ''}
                    style={{ opacity: ok ? 1 : 0.35, pointerEvents: ok ? 'auto' : 'none' }}
                    title={ok ? r.label : 'لا تملك صلاحية لهذا القسم'}>
                    <Icon name={r.icon} size={17} />{r.label}
                  </a>
                )
              })}
            </React.Fragment>
          ))}
        </nav>
        <div className="hr" />
        <div className="row" style={{ borderBottom: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <div className="logo" style={{ width: 30, height: 30, borderRadius: 10, display: 'grid', placeItems: 'center', background: 'var(--s3)' }}>
              <Icon name="user" size={15} />
            </div>
            <div style={{ lineHeight: 1.25 }}>
              <div style={{ fontSize: 12.5, fontWeight: 700 }}>{user.name}</div>
              <div className="mut" style={{ fontSize: 10.5 }}>{db.roles[role!]?.name}</div>
            </div>
          </div>
          <button className="btn btn-ico btn-sm" onClick={logout} title="خروج"><Icon name="logout" size={15} /></button>
        </div>
      </aside>

      <main className="main">
        {!online && (
          <div className="card" style={{ marginBottom: 12, borderColor: 'rgba(255,159,10,.45)', background: 'rgba(255,159,10,.08)' }}>
            <div style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: 12.5 }}>
              <Icon name="alert" size={16} /> وضع عدم الاتصال — الفواتير تُحفظ محليًا{queued ? ` (${queued} في الانتظار)` : ''} وتتزامن أول ما النت يرجع.
            </div>
          </div>
        )}
        {allowed ? <Page /> : (
          <div className="card" style={{ marginTop: 40 }}>
            <div className="empty">
              <Icon name="lock" size={30} />
              <b>مش مسموح لك بالدخول على «{current.label}»</b>
              <span>تواصل مع صاحب المحل لتعديل صلاحياتك من شاشة المستخدمين.</span>
            </div>
          </div>
        )}
      </main>

      <nav className="tabbar">
        {tabs.map((k) => {
          const r = ROUTES.find((x) => x.key === k)!
          return (
            <a key={k} href={'#/' + k} className={route === k ? 'on' : ''}>
              <Icon name={r.icon} size={20} />{r.label.split(' ')[0]}
            </a>
          )
        })}
        <a href="#/settings" className={route === 'settings' ? 'on' : ''}><Icon name="settings" size={20} />المزيد</a>
      </nav>

      <Toasts items={toasts} />
      <NicePickers />
    </div>
  )
}

export default function App() {
  return (
    <StoreProvider>
      <Shell />
    </StoreProvider>
  )
}
