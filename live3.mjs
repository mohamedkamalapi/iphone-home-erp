import puppeteer from 'puppeteer-core'

const URL = 'https://mohamedkamalapi.github.io/iphone-home-erp/'
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--disable-dev-shm-usage', '--font-render-hinting=none'] })
const p = await b.newPage()
const errs = []
p.on('pageerror', (e) => errs.push('PAGEERR ' + e.message))
p.on('console', (m) => { if (m.type() === 'error') errs.push('CONSOLE ' + m.text().slice(0, 160)) })
await p.setViewport({ width: 1440, height: 900, deviceScaleFactor: 1 })
await p.evaluateOnNewDocument(() => { window.print = () => {} })
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const log = (...a) => console.log(...a)

await p.goto(URL, { waitUntil: 'networkidle0' })
await wait(800)
log('LOGIN PAGE', JSON.stringify((await p.evaluate(() => document.body.innerText)).slice(0, 80)))
await p.screenshot({ path: '/downloads/E-login.png' })
await p.evaluate(() => document.querySelectorAll('.demo button')[0].click())
await wait(250)
await p.evaluate(() => document.querySelector('button[type=submit]').click())
await wait(4200)

// POS sale
await p.evaluate(() => { location.hash = '#/pos' })
await wait(700)
const barcode = await p.evaluate(() => {
  const d = JSON.parse(localStorage.getItem('iphonehome.erp.db.v3'))
  const v = d.variants.find((x) => d.products.find((pp) => pp.id === x.productId).trackImei && x.stock > 0)
  return v.barcode
})
await p.evaluate((bc) => {
  const inp = document.querySelector('.scan input')
  const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set
  setter.call(inp, bc)
  inp.dispatchEvent(new Event('input', { bubbles: true }))
  inp.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
}, barcode)
await wait(700)
// add an accessory too
await p.evaluate(() => { const c = document.querySelectorAll('.pcard')[12]; c && c.click() })
await wait(500)
await p.screenshot({ path: '/downloads/E-pos-cart.png' })
await p.keyboard.press('F2')
await wait(600)
await p.screenshot({ path: '/downloads/E-pos-pay.png' })
await p.evaluate(() => { const b2 = Array.from(document.querySelectorAll('.modal .btn-g')).find((x) => x.textContent.includes('تأكيد الدفع')); b2 && b2.click() })
await wait(900)
await p.screenshot({ path: '/downloads/E-pos-receipt.png' })
await p.evaluate(() => { const b2 = Array.from(document.querySelectorAll('.modal button')).find((x) => x.textContent.trim() === 'إغلاق'); b2 && b2.click() })
await wait(500)

// purchase labels
await p.evaluate(() => { location.hash = '#/purchases' })
await wait(700)
await p.evaluate(() => { const b2 = Array.from(document.querySelectorAll('.top .btn')).find((x) => x.textContent.includes('فاتورة مشتريات')); b2.click() })
await wait(600)
await p.evaluate(() => { const rows = Array.from(document.querySelectorAll('.modal .row')); rows[0].click(); rows[1].click() })
await wait(500)
await p.evaluate(() => { const b2 = Array.from(document.querySelectorAll('.modal .btn')).find((x) => x.textContent.includes('حفظ الفاتورة')); b2.click() })
await wait(900)
await p.screenshot({ path: '/downloads/E-labels.png' })
await p.evaluate(() => { const b2 = Array.from(document.querySelectorAll('.modal button')).find((x) => x.textContent.trim() === 'إغلاق'); b2 && b2.click() })
await wait(400)

// repair ticket
await p.evaluate(() => { location.hash = '#/repairs' })
await wait(700)
await p.evaluate(() => { const b2 = Array.from(document.querySelectorAll('.top .btn')).find((x) => x.textContent.includes('تذكرة جديدة')); b2.click() })
await wait(500)
await p.evaluate(() => {
  const set = (el, v) => {
    const proto = el.tagName === 'TEXTAREA' ? window.HTMLTextAreaElement.prototype : window.HTMLInputElement.prototype
    Object.getOwnPropertyDescriptor(proto, 'value').set.call(el, v)
    el.dispatchEvent(new Event('input', { bubbles: true }))
  }
  const inputs = document.querySelectorAll('.modal .inp')
  const ta = document.querySelector('.modal .ta')
  set(inputs[0], 'آيفون 16 برو')
  set(inputs[1], 'iPhone 16 Pro')
  set(inputs[2], '355600112233445')
  set(ta, 'شاشة مكسورة وبطارية ضعيفة')
  set(inputs[3], 'خدوش بسيطة على الحافة')
  set(inputs[4], '2200')
  set(inputs[5], '400')
})
await wait(300)
await p.evaluate(() => { const b2 = Array.from(document.querySelectorAll('.modal .btn')).find((x) => x.textContent.includes('حفظ وطباعة')); b2.click() })
await wait(900)
await p.screenshot({ path: '/downloads/E-repair-ticket.png' })
await p.evaluate(() => { const b2 = Array.from(document.querySelectorAll('.modal button')).find((x) => x.textContent.trim() === 'إغلاق'); b2 && b2.click() })
await wait(500)

// installments collect
await p.evaluate(() => { location.hash = '#/installments' })
await wait(700)
await p.evaluate(() => { const b2 = Array.from(document.querySelectorAll('.tbl .btn')).find((x) => x.textContent.includes('الجدول')); b2 && b2.click() })
await wait(600)
await p.screenshot({ path: '/downloads/E-installment-schedule.png' })
await p.evaluate(() => { const b2 = Array.from(document.querySelectorAll('.modal .btn')).find((x) => x.textContent.includes('تحصيل')); b2 && b2.click() })
await wait(500)
await p.evaluate(() => { const b2 = Array.from(document.querySelectorAll('.modal .btn')).find((x) => x.textContent.includes('تأكيد التحصيل')); b2 && b2.click() })
await wait(1200)

// full screen pass
await wait(4200)
const routes = ['dashboard', 'pos', 'products', 'inventory', 'purchases', 'suppliers', 'customers', 'installments', 'repairs', 'accounts', 'expenses', 'reports', 'users', 'audit', 'settings']
for (const r of routes) {
  await p.evaluate((rt) => { location.hash = '#/' + rt }, r)
  await wait(700)
  await p.screenshot({ path: '/downloads/E-' + r + '.png' })
}
// reports: P&L
await p.evaluate(() => { location.hash = '#/reports' })
await wait(600)
await p.evaluate(() => { const c = Array.from(document.querySelectorAll('.chip')).find((x) => x.textContent.includes('الأرباح والخسائر')); c && c.click() })
await wait(700)
await p.screenshot({ path: '/downloads/E-reports-pl.png' })

// users permissions matrix
await p.evaluate(() => { location.hash = '#/users' })
await wait(700)
await p.screenshot({ path: '/downloads/E-users.png' })

// light theme
await p.evaluate(() => {
  const d = JSON.parse(localStorage.getItem('iphonehome.erp.db.v3'))
  d.settings.theme = 'light'
  localStorage.setItem('iphonehome.erp.db.v3', JSON.stringify(d))
})
await p.reload({ waitUntil: 'networkidle0' })
await wait(1600)
await p.evaluate(() => { location.hash = '#/dashboard' })
await wait(900)
await p.screenshot({ path: '/downloads/E-light.png' })

// back to dark + mobile
await p.evaluate(() => {
  const d = JSON.parse(localStorage.getItem('iphonehome.erp.db.v3'))
  d.settings.theme = 'dark'
  localStorage.setItem('iphonehome.erp.db.v3', JSON.stringify(d))
})
await p.reload({ waitUntil: 'networkidle0' })
await wait(1400)
await p.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true })
await p.evaluate(() => { location.hash = '#/dashboard' })
await wait(900)
await p.screenshot({ path: '/downloads/E-mobile-dashboard.png' })
await p.evaluate(() => { location.hash = '#/pos' })
await wait(800)
await p.screenshot({ path: '/downloads/E-mobile-pos.png' })

log('ERRS', JSON.stringify(errs.slice(0, 10)))
await b.close()
