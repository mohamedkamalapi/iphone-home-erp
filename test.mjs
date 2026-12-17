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
p.on('console', (m) => { if (m.type() === 'error') errs.push('CONSOLE ' + m.text().slice(0, 200)) })
await p.setViewport({ width: 1440, height: 900, deviceScaleFactor: 1 })
await p.goto('http://127.0.0.1:8300/', { waitUntil: 'networkidle0' })
await new Promise((r) => setTimeout(r, 600))
const loginText = await p.evaluate(() => document.body.innerText.slice(0, 200))
console.log('LOGIN:', JSON.stringify(loginText))

// login as owner via demo button
await p.evaluate(() => {
  const btns = Array.from(document.querySelectorAll('.demo button'))
  ;btns[0].click()
})
await new Promise((r) => setTimeout(r, 300))
await p.evaluate(() => document.querySelector('button[type=submit]').click())
await new Promise((r) => setTimeout(r, 1200))
const shellText = await p.evaluate(() => document.querySelector('.side')?.innerText?.slice(0, 120) || 'NO SIDE')
console.log('SHELL:', JSON.stringify(shellText))

const routes = ['dashboard', 'pos', 'products', 'inventory', 'purchases', 'suppliers', 'customers', 'installments', 'repairs', 'accounts', 'expenses', 'reports', 'users', 'audit', 'settings']
const out = []
for (const r of routes) {
  await p.evaluate((rt) => { location.hash = '#/' + rt }, r)
  await new Promise((res) => setTimeout(res, 450))
  const info = await p.evaluate(() => ({
    len: (document.querySelector('.main')?.innerHTML || '').length,
    h1: document.querySelector('.main h1')?.textContent || '',
  }))
  out.push(r + ':' + info.h1 + ':' + info.len)
  await p.screenshot({ path: '/downloads/N3-' + r + '.png' })
}
console.log(JSON.stringify(out))
console.log('ERRS', JSON.stringify(errs.slice(0, 10)))
await b.close()
server.close()
