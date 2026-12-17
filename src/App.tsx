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
import { APP_VERSION, SYNC_LABEL, syncState, lastSavedText } from './lib/sync'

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

function UserChip(props: { name: string; role: string; onLogout?: () => void }) {
  const initials = (props.name || '').trim().split(/\s+/).slice(0, 2).map((w) => w[0]).join('')
  return (
    <div className="uchip">
      <div className="uav">{initials}</div>
      <div className="umeta">
        <b>{props.name}</b>
        <span>{props.role}</span>
      </div>
      {props.onLogout && (
        <button className="btn btn-ico btn-sm" onClick={props.onLogout} title="خروج" aria-label="خروج">
          <Icon name="logout" size={15} />
        </button>
      )}
    </div>
  )
}

function SyncBar(props: { online: boolean; queued: number; lastSaved: string | null }) {
  const st = syncState(props.online, props.queued)
  return (
    <div className="syncrow">
      <span className="vbadge">v{APP_VERSION}</span>
      <span className={'syncpill ' + st} title={lastSavedText(props.lastSaved)}>
        <i className={'sd ' + st} />
        {SYNC_LABEL[st]}
        {props.queued > 0 ? ' · ' + props.queued : ''}
      </span>
      <span className="synctime">{lastSavedText(props.lastSaved)}</span>
    </div>
  )
}

function MenuDrawer(props: {
  open: boolean; onClose: () => void; route: string
  groups: string[]; can: (m: ModuleKey) => boolean
  user: { name: string }; roleName: string; storeName: string; onLogout: () => void
  online: boolean; queued: number; lastSaved: string | null
}) {
  const { open, onClose, route, groups, can, user, roleName, storeName, onLogout, online, queued, lastSaved } = props
  const [dx, setDx] = useState(0)
  const startX = React.useRef(0)

  useEffect(() => {
    if (!open) return
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    return () => { document.body.style.overflow = prev; window.removeEventListener('keydown', onKey) }
  }, [open, onClose])

  if (!open) return null

  return (
    <div className="dwrap" role="dialog" aria-modal="true" aria-label="قائمة الأقسام">
      <div className="dscrim" onClick={onClose} />
      <aside
        className="drawer"
        style={dx ? { transform: `translateX(${dx}px)`, transition: 'none' } : undefined}
        onTouchStart={(e) => { startX.current = e.touches[0].clientX }}
        onTouchMove={(e) => {
          const d = e.touches[0].clientX - startX.current
          if (d > 0) setDx(d)
        }}
        onTouchEnd={() => { if (dx > 70) onClose(); setDx(0) }}
      >
        <div className="dhead">
          <div className="logo" style={{ width: 34, height: 34, borderRadius: 11, display: 'grid', placeItems: 'center', background: 'linear-gradient(180deg,var(--s3),var(--s2))', border: '1px solid var(--line)' }}>
            <AppleLogo size={19} />
          </div>
          <div style={{ lineHeight: 1.2 }}>
            <b style={{ fontSize: 13.5 }}>{storeName}</b>
            <small className="mut" style={{ display: 'block', fontSize: 10 }}>كل الأقسام</small>
          </div>
          <div style={{ flex: 1 }} />
          <button className="btn btn-ico btn-sm" onClick={onClose} aria-label="إغلاق القائمة"><Icon name="close" size={16} /></button>
        </div>

        <nav className="dnav">
          {groups.map((g) => (
            <React.Fragment key={g}>
              <div className="dgrp">{g}</div>
              {ROUTES.filter((r) => r.group === g).map((r) => {
                const ok = can(r.mod)
                return (
                  <a key={r.key} href={'#/' + r.key}
                    className={(route === r.key ? 'on' : '') + (ok ? '' : ' off')}
                    aria-current={route === r.key ? 'page' : undefined}
                    onClick={() => { if (ok) onClose() }}>
                    <Icon name={r.icon} size={18} />{r.label}
                    {route === r.key && <span style={{ flex: 1 }} />}
                    {route === r.key && <Icon name="check" size={15} />}
                  </a>
                )
              })}
            </React.Fragment>
          ))}
        </nav>

        <div className="dfoot">
          <SyncBar online={online} queued={queued} lastSaved={lastSaved} />
          <UserChip name={user.name} role={roleName} onLogout={onLogout} />
        </div>
      </aside>
    </div>
  )
}

function Shell() {
  const { user, db, toasts, logout, can, online, role, queued, lastSaved } = useStore()
  const route = useHash()
  const { tick } = useStore()
  const [menu, setMenu] = useState(false)
  useTableLabels(route + ':' + tick)

  useEffect(() => { setMenu(false) }, [route])

  if (!user) return <Login />

  const current = ROUTES.find((r) => r.key === route) || ROUTES[0]
  const allowed = can(current.mod)
  const Page = PAGES[current.key] || Dashboard
  const groups = Array.from(new Set(ROUTES.map((r) => r.group)))
  const tabs = ['dashboard', 'pos', 'products', 'repairs', 'reports']

  return (
    <div className="app">
      <header className="mtop">
        <button className="mtop-btn" onClick={() => setMenu(true)} aria-label="قائمة الأقسام" aria-expanded={menu}>
          <Icon name="menu" size={20} />
        </button>
        <div className="logo" style={{ width: 32, height: 32, borderRadius: 10, display: 'grid', placeItems: 'center', background: 'linear-gradient(180deg,var(--s3),var(--s2))', border: '1px solid var(--line)' }}>
          <AppleLogo size={18} />
        </div>
        <div style={{ lineHeight: 1.2, minWidth: 0 }}>
          <b style={{ display: 'block', fontSize: 13.5, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{db.settings.storeName}</b>
          <small className="mut" style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 10, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
            <i className={'sdot ' + syncState(online, queued)} />{current.label}
          </small>
        </div>
        <div style={{ flex: 1 }} />
        <button className="mtop-btn" onClick={() => go('pos')} aria-label="نقطة البيع"><Icon name="pos" size={19} /></button>
      </header>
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
        <SyncBar online={online} queued={queued} lastSaved={lastSaved} />
        <UserChip name={user.name} role={db.roles[role!]?.name || ''} onLogout={logout} />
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
        <button type="button" className={menu || !tabs.includes(route) ? 'on' : ''} onClick={() => setMenu(true)} aria-label="كل الأقسام">
          <Icon name="menu" size={20} />المزيد
        </button>
      </nav>

      <MenuDrawer open={menu} onClose={() => setMenu(false)} route={route} groups={groups}
        can={can} user={user} roleName={db.roles[role!]?.name || ''} storeName={db.settings.storeName}
        onLogout={logout} online={online} queued={queued} lastSaved={lastSaved} />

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
