import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import type { DB } from './types'

/* ------------------------------------------------------------------
   Cloud layer — Supabase (project glasby-prints, tables ih_* only).
   The prints-warehouse tables on the same project are never touched.
   The anon key is public by design (it ships inside the built site);
   every table is protected by row-level security.
------------------------------------------------------------------- */

const ENV = ((import.meta as any).env || {}) as Record<string, string>
const DEFAULT_URL = 'https://gdpqfoqtqlbxbufsedke.supabase.co'
const DEFAULT_KEY =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImdkcHFmb3F0cWxieGJ1ZnNlZGtlIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTc4NTY4MDUsImV4cCI6MjExMzQzMjgwNX0.cOFNw_W6MZ-oFLeJyNFBSgU2eLuDO-ylP9DEvmRaYJ4'

export const SUPABASE_URL = ENV.VITE_SUPABASE_URL || DEFAULT_URL
export const SUPABASE_KEY = ENV.VITE_SUPABASE_ANON_KEY || DEFAULT_KEY
export const cloudOn = !!(SUPABASE_URL && SUPABASE_KEY)

let _client: SupabaseClient | null = null
export function sb(): SupabaseClient | null {
  if (!cloudOn) return null
  if (!_client) {
    _client = createClient(SUPABASE_URL, SUPABASE_KEY, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false, storageKey: 'iphonehome.erp.auth' },
    })
  }
  return _client
}

/** every collection of the local DB that is mirrored to the server */
export const COLLS = [
  'users', 'roles', 'branches', 'categories', 'brands', 'products', 'variants',
  'movements', 'imeis', 'suppliers', 'purchases', 'supplierPayments', 'purchaseReturns',
  'customers', 'sales', 'plans', 'installments', 'repairs', 'accounts', 'transactions',
  'expenseCategories', 'expenses', 'employees', 'salaries', 'shifts', 'journal', 'audit',
  'settings', 'counters',
] as const
export type Coll = (typeof COLLS)[number]

export type LoginResult = { ok: boolean; error?: string }

export async function signIn(email: string, password: string): Promise<LoginResult> {
  const c = sb()
  if (!c) return { ok: false, error: 'مفيش اتصال بالسيرفر' }
  const { error } = await c.auth.signInWithPassword({ email: email.trim(), password })
  if (!error) return { ok: true }
  const msg = String(error.message || '')
  if (/invalid login|invalid credentials|email not confirmed/i.test(msg)) {
    return { ok: false, error: /not confirmed/i.test(msg) ? 'الحساب محتاج تأكيد البريد' : 'البريد أو كلمة المرور غير صحيحة' }
  }
  if (/fetch|network|failed to fetch/i.test(msg)) return { ok: false, error: 'مفيش نت — حاول تاني' }
  return { ok: false, error: msg }
}

export async function signOut(): Promise<void> {
  try { await sb()?.auth.signOut() } catch { /* ignore */ }
}

export async function currentSession() {
  const c = sb()
  if (!c) return null
  try {
    const { data } = await c.auth.getSession()
    return data.session || null
  } catch { return null }
}

/** the shop this account already belongs to, or null for a brand-new account */
export async function myShop(): Promise<string | null> {
  const c = sb()
  if (!c) return null
  const { data, error } = await c.rpc('ih_my_shop')
  if (error) { console.warn('ih_my_shop', error.message); return null }
  return (data as string) || null
}

/** the shop this account belongs to; a brand-new account gets its own empty shop */
export async function ensureShop(name?: string): Promise<string | null> {
  const c = sb()
  if (!c) return null
  const { data, error } = await c.rpc('ih_bootstrap', { p_name: name || null })
  if (error) { console.warn('ih_bootstrap', error.message); return null }
  return (data as string) || null
}

export async function pull(shop: string): Promise<Record<string, any>> {
  const c = sb()
  if (!c) return {}
  const { data, error } = await c.from('ih_docs').select('coll,data').eq('shop_id', shop)
  if (error) { console.warn('pull', error.message); return {} }
  const out: Record<string, any> = {}
  for (const row of data || []) out[(row as any).coll] = (row as any).data
  return out
}

export async function push(shop: string, coll: string, data: any): Promise<boolean> {
  const c = sb()
  if (!c) return false
  const { error } = await c
    .from('ih_docs')
    .upsert({ shop_id: shop, coll, data, updated_at: new Date().toISOString() }, { onConflict: 'shop_id,coll' })
  if (error) { console.warn('push', coll, error.message); return false }
  return true
}

/** live updates from other devices */
export function subscribe(shop: string, onRow: (coll: string, data: any) => void): () => void {
  const c = sb()
  if (!c) return () => {}
  const ch = c
    .channel('ih-docs-' + shop)
    .on('postgres_changes' as any, { event: '*', schema: 'public', table: 'ih_docs', filter: 'shop_id=eq.' + shop }, (payload: any) => {
      const row = payload.new || {}
      if (row.coll) onRow(row.coll, row.data)
    })
    .subscribe()
  return () => { try { c.removeChannel(ch) } catch { /* ignore */ } }
}

/** employees' passwords stay on the device; the server copy never carries them */
export function stripPasswords(db: DB): DB {
  return { ...db, users: db.users.map((u) => ({ ...u, password: '' })) } as DB
}
