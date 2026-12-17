import puppeteer from 'puppeteer-core'

const URL = 'https://mohamedkamalapi.github.io/iphone-home-erp/'
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--disable-dev-shm-usage', '--font-render-hinting=none'] })
const p = await b.newPage()
const errs = []
p.on('pageerror', (e) => errs.push(e.message))
p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text().slice(0, 120)) })
await p.setCacheEnabled(false)
await p.evaluateOnNewDocument(() => { window.print = () => {} })
const wait = (ms) => new Promise((r) => setTimeout(r, ms))

await p.setViewport({ width: 390, height: 844, deviceScaleFactor: 2 })
await p.goto(URL + '?v=m1', { waitUntil: 'networkidle0' })
await wait(700)
await p.screenshot({ path: '/downloads/PH-login.png' })
await p.evaluate(() => document.querySelectorAll('.demo button')[0].click()); await wait(250)
await p.evaluate(() => document.querySelector('button[type=submit]').click()); await wait(4000)

const routes = ['dashboard', 'pos', 'products', 'inventory', 'purchases', 'suppliers', 'customers', 'installments', 'repairs', 'accounts', 'expenses', 'reports', 'users', 'audit', 'settings']
for (const r of routes) {
  await p.evaluate((rt) => { location.hash = '#/' + rt }, r)
  await wait(650)
  await p.screenshot({ path: '/downloads/PH-' + r + '.png' })
}

// POS sheet states
await p.evaluate(() => { location.hash = '#/pos' }); await wait(700)
await p.screenshot({ path: '/downloads/PH-pos-closed.png' })
await p.evaluate(() => {
  const d = JSON.parse(localStorage.getItem('iphonehome.erp.db.v3'))
  const v = d.variants.find((x) => d.products.find((pp) => pp.id === x.productId).trackImei && x.stock > 0)
  const inp = document.querySelector('.scan input')
  const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set
  setter.call(inp, v.barcode)
  inp.dispatchEvent(new Event('input', { bubbles: true }))
  inp.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
})
await wait(900)
await p.screenshot({ path: '/downloads/PH-pos-open.png' })

// overflow audit on the live site at 3 widths
const bad = []
for (const w of [360, 390, 430]) {
  await p.setViewport({ width: w, height: 844, deviceScaleFactor: 2 })
  for (const r of routes) {
    await p.evaluate((rt) => { location.hash = '#/' + rt }, r)
    await wait(380)
    const res = await p.evaluate(() => {
      const iw = window.innerWidth
      let n = 0
      document.querySelectorAll('.main *').forEach((el) => {
        const cs = getComputedStyle(el)
        if (cs.position === 'fixed' || cs.display === 'none') return
        const rect = el.getBoundingClientRect()
        if (rect.width < 4) return
        if ((rect.right > iw + 2 || rect.left < -2) && !el.closest('.kan') && !el.closest('.chips')) n++
      })
      return { sw: document.documentElement.scrollWidth, iw, n }
    })
    if (res.sw > res.iw + 1 || res.n > 0) bad.push({ w, r, ...res })
  }
}
console.log('LIVE_ISSUES', bad.length, JSON.stringify(bad.slice(0, 5)))

const pwa = await p.evaluate(async () => {
  const href = document.querySelector('link[rel=manifest]')?.href
  const m = href ? await (await fetch(href)).json() : null
  const reg = navigator.serviceWorker ? await navigator.serviceWorker.getRegistration() : null
  return { name: m?.name, display: m?.display, start: m?.start_url, icons: m?.icons?.length, sw: !!reg, scope: reg?.scope }
})
console.log('PWA', JSON.stringify(pwa))
console.log('ERRS', JSON.stringify(errs.slice(0, 6)))
await b.close()
