import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
import puppeteer from 'puppeteer-core'

const ROOT = '/tmp/pos3/dist'
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.png': 'image/png', '.webmanifest': 'application/manifest+json' }
const server = http.createServer((req, res) => {
  let p = decodeURIComponent(req.url.split('?')[0]); if (p === '/') p = '/index.html'
  const f = path.join(ROOT, p)
  if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end('nf') }
  res.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' })
  fs.createReadStream(f).pipe(res)
})
await new Promise((r) => server.listen(8600, '127.0.0.1', r))
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--disable-dev-shm-usage'] })
const p = await b.newPage()
const errs = []
p.on('pageerror', (e) => errs.push(e.message))
await p.setCacheEnabled(false)
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
await p.setViewport({ width: 390, height: 844, deviceScaleFactor: 2 })
await p.goto('http://127.0.0.1:8600/', { waitUntil: 'networkidle0' })
await wait(400)
await p.evaluate(() => document.querySelectorAll('.demo button')[0].click()); await wait(200)
await p.evaluate(() => document.querySelector('button[type=submit]').click()); await wait(3500)

const routes = ['dashboard', 'pos', 'products', 'inventory', 'purchases', 'suppliers', 'customers', 'installments', 'repairs', 'accounts', 'expenses', 'reports', 'users', 'audit', 'settings']
const bad = []
for (const w of [360, 390, 430]) {
  await p.setViewport({ width: w, height: 844, deviceScaleFactor: 2 })
  for (const r of routes) {
    await p.evaluate((rt) => { location.hash = '#/' + rt }, r)
    await wait(420)
    const res = await p.evaluate(() => {
      const iw = window.innerWidth
      const clipped = []
      document.querySelectorAll('.main *').forEach((el) => {
        const cs = getComputedStyle(el)
        if (cs.position === 'fixed' || cs.display === 'none' || cs.visibility === 'hidden') return
        const rect = el.getBoundingClientRect()
        if (rect.width < 4 || rect.height < 4) return
        if (rect.right > iw + 2 || rect.left < -2) {
          if (el.closest('.kan') || el.closest('.chips')) return
          clipped.push((el.className || el.tagName).toString().slice(0, 40) + ' ' + Math.round(rect.left) + '..' + Math.round(rect.right))
        }
      })
      return { sw: document.documentElement.scrollWidth, iw, clipped: clipped.slice(0, 4), n: clipped.length }
    })
    if (res.sw > res.iw + 1 || res.n > 0) bad.push({ w, r, ...res })
  }
}
console.log('ISSUES', bad.length)
console.log(JSON.stringify(bad.slice(0, 10), null, 1))
console.log('ERRS', errs.slice(0, 5))
await b.close(); server.close()
