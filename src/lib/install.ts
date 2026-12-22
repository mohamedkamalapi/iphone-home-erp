/* Add-to-home-screen helpers: Chrome/Android gives a real install prompt,
   iPhone has none, so we show the Safari steps instead. */

let deferred: any = null

export function captureInstallPrompt() {
  if (typeof window === 'undefined') return
  window.addEventListener('beforeinstallprompt', (e: any) => {
    e.preventDefault()
    deferred = e
    try { window.dispatchEvent(new Event('ih-install-ready')) } catch {}
  })
  window.addEventListener('appinstalled', () => { deferred = null })
}

export function promptAvailable(): boolean { return !!deferred }

export function isStandalone(): boolean {
  try {
    return window.matchMedia('(display-mode: standalone)').matches || (navigator as any).standalone === true
  } catch { return false }
}

export function isIOS(): boolean {
  const ua = navigator.userAgent || ''
  return /iphone|ipad|ipod/i.test(ua) || (/Macintosh/.test(ua) && 'ontouchend' in document)
}

/** 'prompted' = the browser's own install sheet opened, 'steps' = show the Safari steps */
export async function triggerInstall(): Promise<'prompted' | 'steps' | 'installed'> {
  if (isStandalone()) return 'installed'
  if (deferred) {
    try {
      deferred.prompt()
      await deferred.userChoice.catch(() => null)
    } catch {}
    deferred = null
    return 'prompted'
  }
  return 'steps'
}

export const DISMISS_KEY = 'iphonehome.erp.install.dismissed'
export const DISMISS_DAYS = 14

export function installDismissed(): boolean {
  try {
    const at = Number(localStorage.getItem(DISMISS_KEY) || 0)
    return !!at && Date.now() - at < DISMISS_DAYS * 86400000
  } catch { return false }
}

export function dismissInstall() {
  try { localStorage.setItem(DISMISS_KEY, String(Date.now())) } catch {}
}
