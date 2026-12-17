export const uid = (p = 'id') =>
  p + '-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8)

let seq = 0
export const nextNo = (db: { counters: Record<string, number> }, key: string, pad = 4) => {
  db.counters[key] = (db.counters[key] || 0) + 1
  return String(db.counters[key]).padStart(pad, '0')
}

/** deterministic pseudo random so the demo data never changes between reloads */
export function mulberry(seed: number) {
  let a = seed >>> 0
  return function () {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export const money = (n: number, cur = 'ج.م') =>
  (Math.round((n || 0) * 100) / 100).toLocaleString('en-US', { maximumFractionDigits: 2 }) + ' ' + cur
export const money0 = (n: number, cur = 'ج.م') =>
  Math.round(n || 0).toLocaleString('en-US') + ' ' + cur
export const num = (n: number, d = 0) =>
  (n || 0).toLocaleString('en-US', { maximumFractionDigits: d })
export const pct = (n: number) => (Math.round((n || 0) * 10) / 10).toLocaleString('en-US') + '%'

const AR = 'ar-EG-u-nu-latn'
export const fmtDate = (iso: string) =>
  new Date(iso).toLocaleDateString(AR, { day: '2-digit', month: '2-digit', year: 'numeric' })
export const fmtDateLong = (iso: string) =>
  new Date(iso).toLocaleDateString(AR, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
export const fmtTime = (iso: string) =>
  new Date(iso).toLocaleTimeString(AR, { hour: '2-digit', minute: '2-digit', hour12: true })
export const fmtDT = (iso: string) => fmtDate(iso) + ' · ' + fmtTime(iso)

export const nowISO = () => new Date().toISOString()
export const startOfDay = (d: Date) => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x }
export const addDays = (d: Date, n: number) => { const x = new Date(d); x.setDate(x.getDate() + n); return x }
export const addMonths = (d: Date, n: number) => { const x = new Date(d); x.setMonth(x.getMonth() + n); return x }
export const daysAgo = (n: number) => startOfDay(addDays(new Date(), -n))
export const daysBetween = (a: string | Date, b: string | Date) =>
  Math.round((startOfDay(new Date(b)).getTime() - startOfDay(new Date(a)).getTime()) / 86400000)

export function rangeOf(kind: 'today' | 'week' | 'month' | 'custom' | 'year', from?: string, to?: string) {
  const now = new Date()
  let start = startOfDay(now)
  if (kind === 'week') start = daysAgo(6)
  if (kind === 'month') start = startOfDay(new Date(now.getFullYear(), now.getMonth(), 1))
  if (kind === 'year') start = startOfDay(new Date(now.getFullYear(), 0, 1))
  if (kind === 'custom' && from) start = startOfDay(new Date(from))
  const end = kind === 'custom' && to ? startOfDay(addDays(new Date(to), 1)) : addDays(startOfDay(now), 1)
  return { start, end }
}
export const inRange = (iso: string, start: Date, end: Date) => {
  const t = new Date(iso).getTime()
  return t >= start.getTime() && t < end.getTime()
}
export const dayKey = (iso: string) => new Date(iso).toISOString().slice(0, 10)
export const sum = <T,>(arr: T[], f: (x: T) => number) => arr.reduce((a, b) => a + (f(b) || 0), 0)
export const clamp = (n: number, a: number, b: number) => Math.max(a, Math.min(b, n))
export const groupBy = <T,>(arr: T[], f: (x: T) => string) => {
  const out: Record<string, T[]> = {}
  arr.forEach((x) => { const k = f(x); (out[k] = out[k] || []).push(x) })
  return out
}
export const round2 = (n: number) => Math.round((n || 0) * 100) / 100
export const monthKey = (iso: string) => new Date(iso).toISOString().slice(0, 7)
export const isToday = (iso: string) => dayKey(iso) === dayKey(nowISO())
export const timeAgo = (iso: string) => {
  const m = Math.round((Date.now() - new Date(iso).getTime()) / 60000)
  if (m < 1) return 'الآن'
  if (m < 60) return 'من ' + m + ' دقيقة'
  const h = Math.round(m / 60)
  if (h < 24) return 'من ' + h + ' ساعة'
  return 'من ' + Math.round(h / 24) + ' يوم'
}
export const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)
export const search = (hay: (string | undefined | null)[], q: string) => {
  const t = q.trim().toLowerCase()
  if (!t) return true
  return hay.some((h) => (h || '').toString().toLowerCase().includes(t))
}
