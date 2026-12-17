import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
import puppeteer from 'puppeteer-core'

const ROOT = '/tmp/pos3/dist'
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.png': 'image/png', '.webmanifest': 'application/manifest+json', '.json': 'application/json' }
const server = http.createServer((req, res) => {
  let p = decodeURIComponent(req.url.split('?')[0])
  if (p === '/') p = '/index.html'
  const f = path.join(ROOT, p)
  if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end('nf') }
  res.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' })
  fs.createReadStream(f).pipe(res)
})
await new Promise((r) => server.listen(8300, '127.0.0.1', r))

const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--disable-dev-shm-usage', '--font-render-hinting=none'] })
const p = await b.newPage()
const errs = []
p.on('pageerror', (e) => errs.push('PAGEERR ' + e.message))
p.on('console', (m) => { if (m.type() === 'error') errs.push('CONSOLE ' + m.text().slice(0, 160)) })
await p.setViewport({ width: 1440, height: 900, deviceScaleFactor: 1 })
await p.evaluateOnNewDocument(() => { window.print = () => { window.__printed = (window.__printed || 0) + 1 } })
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const log = (...a) => console.log(...a)

await p.goto('http://127.0.0.1:8300/', { waitUntil: 'networkidle0' })
await wait(400)
await p.evaluate(() => document.querySelectorAll('.demo button')[0].click())
await wait(250)
await p.evaluate(() => document.querySelector('button[type=submit]').click())
await wait(4200)

// ---------- POS flow ----------
await p.evaluate(() => { location.hash = '#/pos' })
await wait(600)
const barcode = await p.evaluate(() => {
  const d = JSON.parse(localStorage.getItem('iphonehome.erp.db.v3'))
  const v = d.variants.find((x) => d.products.find((pp) => pp.id === x.productId).trackImei && x.stock > 0)
  return v.barcode
})
log('SCAN BARCODE', barcode)
await p.evaluate((bc) => {
  const inp = document.querySelector('.scan input')
  const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set
  setter.call(inp, bc)
  inp.dispatchEvent(new Event('input', { bubbles: true }))
  inp.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
}, barcode)
await wait(600)
const cartInfo = await p.evaluate(() => ({
  lines: document.querySelectorAll('.line').length,
  total: document.querySelector('.tot.big')?.innerText || '',
}))
log('CART', JSON.stringify(cartInfo))
await p.screenshot({ path: '/downloads/N3-pos-cart.png' })

// F2 -> pay modal
await p.keyboard.press('F2')
await wait(500)
const payOpen = await p.evaluate(() => !!document.querySelector('.pays'))
log('PAY MODAL', payOpen)
await p.evaluate(() => {
  const btns = Array.from(document.querySelectorAll('.modal .btn-g'))
  const btn = btns.find((b) => b.textContent.includes('تأكيد الدفع'))
  btn && btn.click()
})
await wait(900)
const receiptShown = await p.evaluate(() => !!document.querySelector('.receipt'))
log('RECEIPT', receiptShown)
await p.screenshot({ path: '/downloads/N3-pos-receipt.png' })
await p.evaluate(() => { const b = Array.from(document.querySelectorAll('.modal button')).find((x) => x.textContent.trim() === 'إغلاق'); b && b.click() })
await wait(400)

// ---------- new product ----------
await p.evaluate(() => { location.hash = '#/products' })
await wait(700)
await p.evaluate(() => { const b = Array.from(document.querySelectorAll('.top .btn')).find((x) => x.textContent.includes('منتج جديد')); b.click() })
await wait(500)
await p.evaluate(() => {
  const set = (el, v) => { const s = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set; s.call(el, v); el.dispatchEvent(new Event('input', { bubbles: true })) }
  const inputs = document.querySelectorAll('.modal .inp')
  set(inputs[0], 'آيفون 18 برو ماكس — نسخة تجريبية')
  set(inputs[1], 'iPhone 18 Pro Max')
  const variantRow = document.querySelectorAll('.modal input')
  const rowInputs = Array.from(document.querySelectorAll('.modal div')).filter((d) => d.style.display === 'grid')[0]?.querySelectorAll('input')
  set(rowInputs[0], '256GB / تيتانيوم')
  set(rowInputs[3], '95000')
  set(rowInputs[4], '118000')
  set(rowInputs[5], '3')
})
await wait(300)
await p.evaluate(() => { const b = Array.from(document.querySelectorAll('.modal .btn')).find((x) => x.textContent.includes('حفظ وتوليد')); b.click() })
await wait(800)
const newProd = await p.evaluate(() => {
  const d = JSON.parse(localStorage.getItem('iphonehome.erp.db.v3'))
  const pr = d.products.find((x) => x.name.includes('نسخة تجريبية'))
  const v = pr ? d.variants.find((x) => x.productId === pr.id) : null
  return { found: !!pr, barcode: v?.barcode, stock: v?.stock }
})
log('NEW PRODUCT', JSON.stringify(newProd))
await p.screenshot({ path: '/downloads/N3-products-new.png' })

// ---------- purchase invoice ----------
await p.evaluate(() => { location.hash = '#/purchases' })
await wait(700)
await p.evaluate(() => { const b = Array.from(document.querySelectorAll('.top .btn')).find((x) => x.textContent.includes('فاتورة مشتريات')); b.click() })
await wait(500)
await p.evaluate(() => {
  const rows = Array.from(document.querySelectorAll('.modal .row'))
  rows[0].click(); rows[1].click()
})
await wait(500)
await p.evaluate(() => { const b = Array.from(document.querySelectorAll('.modal .btn')).find((x) => x.textContent.includes('حفظ الفاتورة')); b.click() })
await wait(900)
const labelsShown = await p.evaluate(() => document.querySelectorAll('.lbl').length)
log('PURCHASE LABELS', labelsShown)
await p.screenshot({ path: '/downloads/N3-purchase-labels.png' })
await p.evaluate(() => { const b = Array.from(document.querySelectorAll('.modal button')).find((x) => x.textContent.trim() === 'إغلاق'); b && b.click() })
await wait(300)

// ---------- repair ticket ----------
await p.evaluate(() => { location.hash = '#/repairs' })
await wait(700)
await p.evaluate(() => { const b = Array.from(document.querySelectorAll('.top .btn')).find((x) => x.textContent.includes('تذكرة جديدة')); b.click() })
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
  set(inputs[3], 'خدوش بسيطة')
  set(inputs[4], '2200')
  set(inputs[5], '400')
})
await wait(300)
await p.evaluate(() => { const b = Array.from(document.querySelectorAll('.modal .btn')).find((x) => x.textContent.includes('حفظ وطباعة')); b.click() })
await wait(900)
const ticket = await p.evaluate(() => !!document.querySelector('.qrbox svg'))
log('REPAIR TICKET QR', ticket)
await p.screenshot({ path: '/downloads/N3-repair-ticket.png' })
await p.evaluate(() => { const b = Array.from(document.querySelectorAll('.modal button')).find((x) => x.textContent.trim() === 'إغلاق'); b && b.click() })
await wait(300)

// ---------- installments collect ----------
await p.evaluate(() => { location.hash = '#/installments' })
await wait(700)
await p.evaluate(() => { const b = Array.from(document.querySelectorAll('.tbl .btn')).find((x) => x.textContent.includes('الجدول')); b && b.click() })
await wait(600)
await p.evaluate(() => { const b = Array.from(document.querySelectorAll('.modal .btn')).find((x) => x.textContent.includes('تحصيل')); b && b.click() })
await wait(500)
await p.evaluate(() => { const b = Array.from(document.querySelectorAll('.modal .btn')).find((x) => x.textContent.includes('تأكيد التحصيل')); b && b.click() })
await wait(700)
const collected = await p.evaluate(() => document.querySelectorAll('.toast').length > 0)
log('INSTALLMENT COLLECTED', collected)
await p.screenshot({ path: '/downloads/N3-installments.png' })

// ---------- final full screenshot pass ----------
const routes = ['dashboard', 'pos', 'products', 'inventory', 'purchases', 'suppliers', 'customers', 'installments', 'repairs', 'accounts', 'expenses', 'reports', 'users', 'audit', 'settings']
for (const r of routes) {
  await p.evaluate((rt) => { location.hash = '#/' + rt }, r)
  await wait(500)
  await p.screenshot({ path: '/downloads/N3-' + r + '.png' })
}
// light theme
await p.evaluate(() => {
  const d = JSON.parse(localStorage.getItem('iphonehome.erp.db.v3'))
  d.settings.theme = 'light'
  localStorage.setItem('iphonehome.erp.db.v3', JSON.stringify(d))
})
await p.reload({ waitUntil: 'networkidle0' })
await wait(1500)
await p.evaluate(() => { location.hash = '#/dashboard' })
await wait(800)
await p.screenshot({ path: '/downloads/N3-light.png' })
// mobile
await p.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true })
await wait(500)
await p.evaluate(() => { location.hash = '#/dashboard' })
await wait(700)
await p.screenshot({ path: '/downloads/N3-mobile.png' })
await p.evaluate(() => { location.hash = '#/pos' })
await wait(700)
await p.screenshot({ path: '/downloads/N3-mobile-pos.png' })

log('ERRS', JSON.stringify(errs.slice(0, 10)))
await b.close()
server.close()
