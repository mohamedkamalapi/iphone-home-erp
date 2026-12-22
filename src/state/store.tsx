import React, { createContext, useContext, useEffect, useMemo, useRef, useState, useCallback } from 'react'
import type { DB, ModuleKey, Role, User } from '../lib/types'
import { buildSeed } from '../lib/seed'
import { nowISO } from '../lib/format'
import { SAVED_KEY, setCloudLinked } from '../lib/sync'
import { COLLS, cloudOn, currentSession, ensureShop, myShop, pull, push, signIn, signOut, stripPasswords, subscribe } from '../lib/cloud'

const DB_KEY = 'iphonehome.erp.db.v3'
const SESSION_KEY = 'iphonehome.erp.session'
const QUEUE_KEY = 'iphonehome.erp.queue'

export type ToastKind = 'ok' | 'err' | 'info'
export interface ToastItem { id: number; kind: ToastKind; text: string }
export type CloudState = 'off' | 'connecting' | 'on' | 'offline'

interface Ctx {
  db: DB
  tick: number
  user: User | null
  toasts: ToastItem[]
  online: boolean
  queued: number
  cloud: CloudState
  commit: (fn: (d: DB) => void) => void
  login: (email: string, password: string) => Promise<{ ok: boolean; error?: string }>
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
  const dbRef = useRef<DB>(db)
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
  const [cloud, setCloud] = useState<CloudState>(cloudOn ? 'connecting' : 'off')
  const [lastSaved, setLastSaved] = useState<string | null>(() => {
    try { return localStorage.getItem(SAVED_KEY) } catch { return null }
  })
  const [queued, setQueued] = useState<number>(() => {
    try { return JSON.parse(localStorage.getItem(QUEUE_KEY) || '[]').length } catch { return 0 }
  })
  const saveTimer = useRef<any>(null)
  const shopRef = useRef<string | null>(null)
  const pushedRef = useRef<Record<string, string>>({})
  const unsubRef = useRef<null | (() => void)>(null)

  /* ---------- cloud: push changed collections ---------- */
  const syncUp = useCallback(async (snap: DB) => {
    const shop = shopRef.current
    if (!cloudOn || !shop) return
    const clean = stripPasswords(snap)
    for (const coll of COLLS) {
      const data = (clean as any)[coll]
      if (data === undefined) continue
      const json = JSON.stringify(data)
      if (pushedRef.current[coll] === json) continue
      if (await push(shop, coll, data)) pushedRef.current[coll] = json
    }
  }, [])

  /* ---------- cloud: take the server copy ---------- */
  const mergeRemote = useCallback((remote: Record<string, any>): DB => {
    const prev = dbRef.current
    const next: any = { ...prev }
    let changed = false
    for (const coll of Object.keys(remote)) {
      if (!(coll in prev)) continue
      let data = remote[coll]
      if (coll === 'users' && Array.isArray(data)) {
        // keep the passwords this device already knows
        data = data.map((u: any) => ({ ...u, password: (prev.users.find((x) => x.id === u.id)?.password) || '' }))
      }
      const json = JSON.stringify(data)
      if (pushedRef.current[coll] === json) continue
      next[coll] = data
      pushedRef.current[coll] = json
      changed = true
    }
    if (!changed) return prev
    dbRef.current = next
    setDb(next)
    setTick((t) => t + 1)
    try {
      localStorage.setItem(DB_KEY, JSON.stringify(next))
      const at = new Date().toISOString()
      localStorage.setItem(SAVED_KEY, at)
      setLastSaved(at)
    } catch {}
    return next
  }, [])

  const startLive = useCallback((shop: string) => {
    if (unsubRef.current) return
    unsubRef.current = subscribe(shop, (coll, data) => {
      if (pushedRef.current[coll] === JSON.stringify(data)) return
      mergeRemote({ [coll]: data })
    })
  }, [mergeRemote])

  const scheduleSave = useCallback((next: DB) => {
    clearTimeout(saveTimer.current)
    saveTimer.current = setTimeout(() => {
      try {
        localStorage.setItem(DB_KEY, JSON.stringify(next))
        const at = new Date().toISOString()
        localStorage.setItem(SAVED_KEY, at)
        setLastSaved(at)
      } catch (e) { console.warn('save failed', e) }
      void syncUp(next)
    }, 250)
  }, [syncUp])

  const commit = useCallback((fn: (d: DB) => void) => {
    const cur = dbRef.current
    fn(cur)
    dbRef.current = cur
    setDb(cur)
    setTick((t) => t + 1)
    scheduleSave(cur)
  }, [scheduleSave])

  const toast = useCallback((text: string, kind: ToastKind = 'ok') => {
    const id = Date.now() + Math.random()
    setToasts((t) => [...t, { id, kind, text }])
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3200)
  }, [])

  /* ---------- sign in (server account = the shop) ---------- */
  const login = useCallback(async (email: string, password: string) => {
    let base = dbRef.current
    if (cloudOn) {
      const r = await signIn(email, password)
      if (!r.ok) return { ok: false, error: r.error }
      const before = await myShop()
      const shop = before || (await ensureShop())
      if (!shop) return { ok: false, error: 'مش قادر أوصل لقاعدة البيانات — حاول تاني' }
      shopRef.current = shop
      if (before) {
        const remote = await pull(shop)
        if (Object.keys(remote).length) base = mergeRemote(remote)
        else await syncUp(base)
      } else {
        // حساب جديد خالص: محله بيبدأ فاضي ببيانات الديمو، مش ببيانات جهاز حد تاني
        const fresh = buildSeed()
        try { localStorage.setItem(DB_KEY, JSON.stringify(fresh)) } catch {}
        dbRef.current = fresh
        setDb(fresh)
        setTick((t) => t + 1)
        base = fresh
        await syncUp(fresh)
      }
      setCloud('on')
      setCloudLinked(true)
      startLive(shop)
    }
    const target = email.trim().toLowerCase()
    let u = base.users.find((x) => x.email.toLowerCase() === target)
    if (!u && cloudOn) u = base.users.find((x) => x.role === 'owner') || base.users[0]
    if (!u) return { ok: false, error: 'البريد أو كلمة المرور غير صحيحة' }
    if (!cloudOn && u.password !== password) return { ok: false, error: 'البريد أو كلمة المرور غير صحيحة' }
    if (!u.active) return { ok: false, error: 'هذا الحساب موقوف' }
    setUser(u)
    localStorage.setItem(SESSION_KEY, u.id)
    commit((d) => {
      d.audit.unshift({ id: 'au-' + Date.now(), at: nowISO(), userId: u!.id, action: 'login', entity: 'auth', entityId: u!.id, detail: 'تسجيل دخول' })
    })
    return { ok: true }
  }, [commit, mergeRemote, startLive, syncUp])

  const logout = useCallback(() => {
    setUser(null)
    localStorage.removeItem(SESSION_KEY)
    void signOut()
  }, [])

  const role = user?.role || null
  const can = useCallback((m: ModuleKey, a: 'v' | 'c' | 'e' | 'd' | 'x' = 'v') => {
    if (!role) return false
    const p = db.roles[role]?.perms?.[m]
    return !!(p && (p as any)[a])
  }, [db, role])

  /* ---------- resume an existing server session on load ---------- */
  useEffect(() => {
    if (!cloudOn) return
    let alive = true
    ;(async () => {
      const s = await currentSession()
      if (!alive) return
      if (!s) { setCloud('offline'); setCloudLinked(false); return }
      const before = await myShop()
      const shop = before || (await ensureShop())
      if (!alive) return
      if (!shop) { setCloud('offline'); setCloudLinked(false); return }
      shopRef.current = shop
      if (before) {
        const remote = await pull(shop)
        if (!alive) return
        if (Object.keys(remote).length === 0) await syncUp(dbRef.current)
        else mergeRemote(remote)
      } else {
        const fresh = buildSeed()
        try { localStorage.setItem(DB_KEY, JSON.stringify(fresh)) } catch {}
        dbRef.current = fresh
        setDb(fresh)
        setTick((t) => t + 1)
        await syncUp(fresh)
      }
      setCloud('on')
      setCloudLinked(true)
      startLive(shop)
    })()
    return () => { alive = false }
  }, [mergeRemote, startLive, syncUp])

  useEffect(() => () => { unsubRef.current?.() }, [])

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
      void syncUp(dbRef.current)
    }
    const down = () => { setOnline(false); toast('انقطع الاتصال — الفواتير تُحفظ محليًا وتتزامن تلقائيًا', 'info') }
    window.addEventListener('online', up)
    window.addEventListener('offline', down)
    return () => { window.removeEventListener('online', up); window.removeEventListener('offline', down) }
  }, [toast, syncUp])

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
    dbRef.current = fresh
    setDb(fresh)
    setTick((t) => t + 1)
    void syncUp(fresh)
    toast('تمت إعادة تعيين بيانات الديمو', 'ok')
  }, [toast, syncUp])

  const exportJSON = useCallback(() => JSON.stringify(dbRef.current, null, 2), [])

  const importJSON = useCallback((raw: string) => {
    try {
      const parsed = JSON.parse(raw) as DB
      if (!parsed.variants || !parsed.settings) return false
      localStorage.setItem(DB_KEY, JSON.stringify(parsed))
      dbRef.current = parsed
      setDb(parsed)
      setTick((t) => t + 1)
      void syncUp(parsed)
      toast('تم استيراد النسخة الاحتياطية', 'ok')
      return true
    } catch { return false }
  }, [toast, syncUp])

  const value = useMemo<Ctx>(() => ({
    db, tick, user, toasts, online, queued, cloud, lastSaved, commit, login, logout, toast, can, role, resetDemo, exportJSON, importJSON,
  }), [db, tick, user, toasts, online, queued, cloud, lastSaved, commit, login, logout, toast, can, role, resetDemo, exportJSON, importJSON])

  return <StoreCtx.Provider value={value}>{children}</StoreCtx.Provider>
}
