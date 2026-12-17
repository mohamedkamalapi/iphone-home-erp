import React, { createContext, useContext, useEffect, useMemo, useRef, useState, useCallback } from 'react'
import type { DB, ModuleKey, Role, User } from '../lib/types'
import { buildSeed } from '../lib/seed'
import { nowISO } from '../lib/format'
import { SAVED_KEY } from '../lib/sync'

const DB_KEY = 'iphonehome.erp.db.v3'
const SESSION_KEY = 'iphonehome.erp.session'
const QUEUE_KEY = 'iphonehome.erp.queue'

export type ToastKind = 'ok' | 'err' | 'info'
export interface ToastItem { id: number; kind: ToastKind; text: string }

interface Ctx {
  db: DB
  tick: number
  user: User | null
  toasts: ToastItem[]
  online: boolean
  queued: number
  commit: (fn: (d: DB) => void) => void
  login: (email: string, password: string) => { ok: boolean; error?: string }
  logout: () => void
  toast: (text: string, kind?: ToastKind) => void
  can: (m: ModuleKey, a?: 'v' | 'c' | 'e' | 'd' | 'x') => boolean
  role: Role | null
  lastSaved: string | null
  resetDemo: () => void
  exportJSON: () => string
  importJSON: (raw: string) => boolean
}

const StoreCtx = createContext<Ctx>(null as any)
export const useStore = () => useContext(StoreCtx)

function loadDB(): DB {
  try {
    const raw = localStorage.getItem(DB_KEY)
    if (raw) {
      const parsed = JSON.parse(raw) as DB
      if (parsed && parsed.version === 3 && parsed.variants?.length) return parsed
    }
  } catch (e) { /* corrupted store -> reseed */ }
  const fresh = buildSeed()
  try { localStorage.setItem(DB_KEY, JSON.stringify(fresh)) } catch (e) {}
  return fresh
}

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [db, setDb] = useState<DB>(() => loadDB())
  const [tick, setTick] = useState(0)
  const [user, setUser] = useState<User | null>(() => {
    try {
      const id = localStorage.getItem(SESSION_KEY)
      if (!id) return null
      const raw = localStorage.getItem(DB_KEY)
      const d = raw ? (JSON.parse(raw) as DB) : null
      return d?.users.find((u) => u.id === id) || null
    } catch { return null }
  })
  const [toasts, setToasts] = useState<ToastItem[]>([])
  const [online, setOnline] = useState(navigator.onLine)
  const [lastSaved, setLastSaved] = useState<string | null>(() => {
    try { return localStorage.getItem(SAVED_KEY) } catch { return null }
  })
  const [queued, setQueued] = useState<number>(() => {
    try { return JSON.parse(localStorage.getItem(QUEUE_KEY) || '[]').length } catch { return 0 }
  })
  const saveTimer = useRef<any>(null)

  const scheduleSave = useCallback((next: DB) => {
    clearTimeout(saveTimer.current)
    saveTimer.current = setTimeout(() => {
      try {
        localStorage.setItem(DB_KEY, JSON.stringify(next))
        const at = new Date().toISOString()
        localStorage.setItem(SAVED_KEY, at)
        setLastSaved(at)
      } catch (e) { console.warn('save failed', e) }
    }, 250)
  }, [])

  const commit = useCallback((fn: (d: DB) => void) => {
    fn(db)
    setDb(db)
    setTick((t) => t + 1)
    scheduleSave(db)
  }, [db, scheduleSave])

  const toast = useCallback((text: string, kind: ToastKind = 'ok') => {
    const id = Date.now() + Math.random()
    setToasts((t) => [...t, { id, kind, text }])
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3200)
  }, [])

  const login = useCallback((email: string, password: string) => {
    const u = db.users.find((x) => x.email.toLowerCase() === email.trim().toLowerCase() && x.password === password)
    if (!u) return { ok: false, error: 'البريد أو كلمة المرور غير صحيحة' }
    if (!u.active) return { ok: false, error: 'هذا الحساب موقوف' }
    setUser(u)
    localStorage.setItem(SESSION_KEY, u.id)
    commit((d) => {
      d.audit.unshift({ id: 'au-' + Date.now(), at: nowISO(), userId: u.id, action: 'login', entity: 'auth', entityId: u.id, detail: 'تسجيل دخول' })
    })
    return { ok: true }
  }, [db, commit])

  const logout = useCallback(() => {
    setUser(null)
    localStorage.removeItem(SESSION_KEY)
  }, [])

  const role = user?.role || null
  const can = useCallback((m: ModuleKey, a: 'v' | 'c' | 'e' | 'd' | 'x' = 'v') => {
    if (!role) return false
    const p = db.roles[role]?.perms?.[m]
    return !!(p && (p as any)[a])
  }, [db, role])

  // theme
  useEffect(() => {
    const apply = () => {
      const t = db.settings.theme
      const dark = t === 'dark' || (t === 'auto' && window.matchMedia('(prefers-color-scheme: dark)').matches)
      const resolved = dark ? 'dark' : 'light'
      document.documentElement.setAttribute('data-theme', resolved)
      try {
        localStorage.setItem('iphonehome.erp.theme', resolved)
        // keep the stored db in sync instantly so the next reload paints the right theme
        const raw = localStorage.getItem(DB_KEY)
        if (raw) {
          const d = JSON.parse(raw)
          if (d && d.settings && d.settings.theme !== t) {
            d.settings.theme = t
            localStorage.setItem(DB_KEY, JSON.stringify(d))
          }
        }
      } catch {}
      const meta = document.querySelector('meta[name="theme-color"]')
      if (meta) meta.setAttribute('content', dark ? '#0B0B0D' : '#EDEEF2')
    }
    apply()
    const mq = window.matchMedia('(prefers-color-scheme: dark)')
    mq.addEventListener?.('change', apply)
    return () => mq.removeEventListener?.('change', apply)
  }, [db.settings.theme])

  // online / offline queue
  useEffect(() => {
    const up = () => {
      setOnline(true)
      try {
        const q = JSON.parse(localStorage.getItem(QUEUE_KEY) || '[]')
        if (q.length) {
          localStorage.setItem(QUEUE_KEY, '[]')
          setQueued(0)
          toast(`تمت مزامنة ${q.length} فاتورة كانت محفوظة أثناء انقطاع النت`, 'ok')
        }
      } catch {}
    }
    const down = () => { setOnline(false); toast('انقطع الاتصال — الفواتير تُحفظ محليًا وتتزامن تلقائيًا', 'info') }
    window.addEventListener('online', up)
    window.addEventListener('offline', down)
    return () => { window.removeEventListener('online', up); window.removeEventListener('offline', down) }
  }, [toast])

  useEffect(() => {
    if (!navigator.onLine) {
      try {
        const q = JSON.parse(localStorage.getItem(QUEUE_KEY) || '[]')
        q.push({ at: nowISO() })
        localStorage.setItem(QUEUE_KEY, JSON.stringify(q))
        setQueued(q.length)
      } catch {}
    }
  }, [tick])

  const resetDemo = useCallback(() => {
    const fresh = buildSeed()
    try { localStorage.setItem(DB_KEY, JSON.stringify(fresh)) } catch {}
    setDb(fresh)
    setTick((t) => t + 1)
    toast('تمت إعادة تعيين بيانات الديمو', 'ok')
  }, [toast])

  const exportJSON = useCallback(() => JSON.stringify(db, null, 2), [db])

  const importJSON = useCallback((raw: string) => {
    try {
      const parsed = JSON.parse(raw) as DB
      if (!parsed.variants || !parsed.settings) return false
      localStorage.setItem(DB_KEY, JSON.stringify(parsed))
      setDb(parsed)
      setTick((t) => t + 1)
      toast('تم استيراد النسخة الاحتياطية', 'ok')
      return true
    } catch { return false }
  }, [toast])

  const value = useMemo<Ctx>(() => ({
    db, tick, user, toasts, online, queued, lastSaved, commit, login, logout, toast, can, role, resetDemo, exportJSON, importJSON,
  }), [db, tick, user, toasts, online, queued, lastSaved, commit, login, logout, toast, can, role, resetDemo, exportJSON, importJSON])

  return <StoreCtx.Provider value={value}>{children}</StoreCtx.Provider>
}
