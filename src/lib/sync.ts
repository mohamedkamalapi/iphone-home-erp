import { fmtTime } from './format'

/** نسخة التطبيق الظاهرة في الواجهة */
export const APP_VERSION = '2.3'

export const SAVED_KEY = 'iphonehome.erp.savedAt'

export type SyncState = 'synced' | 'syncing' | 'local' | 'offline'

/** هل الجهاز داخل على السيرفر السحابي دلوقتي؟ */
let linked = false
export function setCloudLinked(v: boolean) { linked = v }

export function cloudConfigured(): boolean {
  try {
    const env = (import.meta as any).env || {}
    if (env.VITE_SUPABASE_URL || linked) return true
    return !!localStorage.getItem('iphonehome.erp.cloud.url')
  } catch { return false }
}

export function syncState(online: boolean, queued: number): SyncState {
  if (!online) return 'offline'
  if (queued > 0) return 'syncing'
  return cloudConfigured() ? 'synced' : 'local'
}

export const SYNC_LABEL: Record<SyncState, string> = {
  synced: 'متزامن',
  syncing: 'جاري المزامنة',
  local: 'محلي',
  offline: 'محلي',
}

/** آخر حفظ للبيانات على الجهاز */
export function lastSavedText(lastSaved: string | null): string {
  if (!lastSaved) return 'لسه مفيش حفظ'
  return 'آخر حفظ ' + fmtTime(lastSaved)
}
