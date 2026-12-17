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
await new Promise((r) => server.listen(8400, '127.0.0.1', r))

const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--disable-dev-shm-usage', '--font-render-hinting=none'] })
const p = await b.newPage()
const errs = []
p.on('pageerror', (e) => errs.push('PAGEERR ' + e.message))
p.on('console', (m) => { if (m.type() === 'error') errs.push('CONSOLE ' + m.text().slice(0, 160)) })
await p.evaluateOnNewDocument(() => { window.print = () => {} })
const wait = (ms) => new Promise((r) => setTimeout(r, ms))

await p.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: false, hasTouch: true })
await p.goto('http://127.0.0.1:8400/', { waitUntil: 'networkidle0' })
await wait(500)
await p.evaluate(() => document.querySelectorAll('.demo button')[0].click())
await wait(250)
await p.evaluate(() => document.querySelector('button[type=submit]').click())
await wait(4200)

const routes = ['dashboard', 'pos', 'products', 'inventory', 'purchases', 'suppliers', 'customers', 'installments', 'repairs', 'accounts', 'expenses', 'reports', 'users', 'audit', 'settings']
const widths = [360, 390, 430]
const report = []
for (const w of widths) {
  await p.setViewport({ width: w, height: 844, deviceScaleFactor: 2, isMobile: false, hasTouch: true })
  for (const r of routes) {
    await p.evaluate((rt) => { location.hash = '#/' + rt }, r)
    await wait(420)
    const info = await p.evaluate(() => {
      const de = document.documentElement
      const over = Array.from(document.querySelectorAll('*')).filter((el) => {
        const rect = el.getBoundingClientRect()
        return rect.width > 0 && rect.right > window.innerWidth + 2 && getComputedStyle(el).position !== 'fixed'
      }).slice(0, 3).map((el) => el.className || el.tagName)
      return { sw: de.scrollWidth, iw: window.innerWidth, over }
    })
    if (info.sw > info.iw + 1) report.push({ w, r, scroll: info.sw, iw: info.iw, over: info.over })
  }
}
console.log('OVERFLOW ISSUES', JSON.stringify(report.slice(0, 8)), 'count', report.length)

// 390 screenshots of every screen
await p.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: false, hasTouch: true })
for (const r of routes) {
  await p.evaluate((rt) => { location.hash = '#/' + rt }, r)
  await wait(550)
  await p.screenshot({ path: '/downloads/M-' + r + '.png' })
}

// POS sheet: add item, check collapsed bar + open sheet
await p.evaluate(() => { location.hash = '#/pos' })
await wait(600)
await p.evaluate(() => {
  const d = JSON.parse(localStorage.getItem('iphonehome.erp.db.v3'))
  const v = d.variants.find((x) => d.products.find((pp) => pp.id === x.productId).trackImei && x.stock > 0)
  const inp = document.querySelector('.scan input')
  const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set
  setter.call(inp, v.barcode)
  inp.dispatchEvent(new Event('input', { bubbles: true }))
  inp.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
})
await wait(800)
await p.screenshot({ path: '/downloads/M-pos-sheet-open.png' })
const sheetInfo = await p.evaluate(() => {
  const bill = document.querySelector('.bill')
  const foot = document.querySelector('.sheet-foot')
  const r = bill?.getBoundingClientRect()
  return { open: bill?.classList.contains('open'), top: Math.round(r?.top || 0), footVisible: !!foot && foot.getBoundingClientRect().bottom <= window.innerHeight + 1 }
})
console.log('SHEET', JSON.stringify(sheetInfo))
// collapse
await p.evaluate(() => document.querySelector('.sheet-head').click())
await wait(500)
await p.screenshot({ path: '/downloads/M-pos-sheet-closed.png' })
const collapsed = await p.evaluate(() => {
  const bill = document.querySelector('.bill')
  const head = document.querySelector('.sheet-head').getBoundingClientRect()
  return { open: bill?.classList.contains('open'), headTop: Math.round(head.top), innerH: window.innerHeight }
})
console.log('COLLAPSED', JSON.stringify(collapsed))

// PWA checks
const pwa = await p.evaluate(async () => {
  const link = document.querySelector('link[rel=manifest]')
  const href = link ? link.href : null
  let manifest = null
  if (href) { try { manifest = await (await fetch(href)).json() } catch (e) { manifest = 'ERR' } }
  const reg = navigator.serviceWorker ? await navigator.serviceWorker.getRegistration() : null
  return { href, name: manifest && manifest.name, display: manifest && manifest.display, icons: manifest && manifest.icons.length, sw: !!reg, swScope: reg && reg.scope }
})
console.log('PWA', JSON.stringify(pwa))
console.log('ERRS', JSON.stringify(errs.slice(0, 8)))
await b.close()
server.close()
