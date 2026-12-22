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

/**
 * accepted  = the browser's install sheet opened and the user took it
 * dismissed = the browser's sheet was closed / never shown  -> caller shows the steps
 * steps     = this browser has no install prompt at all    -> caller shows the steps
 * installed = already running as an installed app
 */
export async function triggerInstall(): Promise<'accepted' | 'dismissed' | 'steps' | 'installed'> {
  if (isStandalone()) return 'installed'
  const ev: any = deferred
  if (ev) {
    let outcome: string = 'dismissed'
    try {
      ev.prompt()
      // some browsers never resolve userChoice (the sheet is suppressed) -> never hang
      const choice: any = await Promise.race([
        (ev.userChoice || Promise.resolve(null)).catch(() => null),
        new Promise((res) => setTimeout(() => res(null), 1500)),
      ])
      outcome = (choice && choice.outcome) || 'dismissed'
    } catch { outcome = 'dismissed' }
    deferred = null
    return outcome === 'accepted' ? 'accepted' : 'dismissed'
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

/** هل إحنا جوه متصفح تطبيق (واتساب/فيسبوك/انستجرام) اللي مش بيعمل تثبيت؟ */
export function isInAppBrowser(): boolean {
  const ua = navigator.userAgent || ''
  return /FBAN|FBAV|Instagram|WhatsApp|Twitter|Line\//i.test(ua)
}

export function isAndroid(): boolean {
  return /android/i.test(navigator.userAgent || '')
}

export function isDesktop(): boolean {
  const ua = navigator.userAgent || ''
  return !/android|iphone|ipad|ipod|mobile/i.test(ua)
}

/** الخطوات الصح حسب الجهاز — بتظهر لما المتصفح ميديش رسالة تثبيت */
export function installSteps(): { kind: 'ios' | 'android' | 'desktop' | 'other'; steps: string[]; note: string } {
  if (isIOS()) {
    return {
      kind: 'ios',
      steps: [
        'افتح اللينك في Safari (مش من جوه واتساب أو كروم).',
        'دوس زرار المشاركة تحت في النص (المربع اللي فيه سهم لفوق).',
        'انزل في القايمة واختار «إضافة إلى الشاشة الرئيسية».',
        'اكتب الاسم اللي يعجبك ودوس «إضافة» — الأيقونة هتظهر على الشاشة.',
      ],
      note: 'لازم Safari، لأن كروم على الآيفون مش بيعمل الإضافة دي.',
    }
  }
  if (isAndroid()) {
    return {
      kind: 'android',
      steps: [
        'من كروم، دوس على النقط التلاتة ⋮ فوق على اليمين.',
        'اختار «تثبيت التطبيق» أو «إضافة إلى الشاشة الرئيسية».',
        'دوس «تثبيت» — الأيقونة هتظهر مع تطبيقاتك.',
      ],
      note: 'لو مش لاقي الاختيار، اتأكد إن اللينك مفتوح في كروم مش جوه واتساب.',
    }
  }
  if (isDesktop()) {
    return {
      kind: 'desktop',
      steps: [
        'دوس على أيقونة التثبيت (شكل شاشة صغيرة أو +) في شريط العنوان فوق.',
        'أو من قايمة المتصفح ⋮ اختار «تثبيت iPhone Home».',
        'دوس «تثبيت» — التطبيق هيفتح في نافذة لوحده.',
      ],
      note: 'على الآيفون الخطوات مختلفة: افتح اللينك في Safari ثم مشاركة ← إضافة إلى الشاشة الرئيسية.',
    }
  }
  return {
    kind: 'other',
    steps: ['من قايمة المتصفح اختار «إضافة إلى الشاشة الرئيسية» أو «تثبيت».'],
    note: '',
  }
}
