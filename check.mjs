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
await new Promise((r) => server.listen(8500, '127.0.0.1', r))
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--disable-dev-shm-usage'] })
const p = await b.newPage()
await p.setViewport({ width: 390, height: 844, deviceScaleFactor: 2 })
await p.setCacheEnabled(false)
await p.goto('http://127.0.0.1:8500/', { waitUntil: 'networkidle0' })
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
await wait(400)
await p.evaluate(() => document.querySelectorAll('.demo button')[0].click()); await wait(200)
await p.evaluate(() => document.querySelector('button[type=submit]').click()); await wait(3500)
await p.evaluate(() => { location.hash = '#/products' }); await wait(900)
const info = await p.evaluate(() => {
  const kids = Array.from(document.querySelectorAll('.actions > *')).map((el) => {
    const r = el.getBoundingClientRect()
    return { cls: el.className, tag: el.tagName, l: Math.round(r.left), r: Math.round(r.right), t: Math.round(r.top), w: Math.round(r.width) }
  })
  const tw = document.querySelector('.tbl')?.getBoundingClientRect().width
  return { kids, iw: window.innerWidth, tw: tw && Math.round(tw) }
})
console.log(JSON.stringify(info, null, 1))
await p.screenshot({ path: '/downloads/MOB-products.png' })
await p.evaluate(() => { location.hash = '#/dashboard' }); await wait(800)
await p.screenshot({ path: '/downloads/MOB-dashboard.png' })
await b.close(); server.close()
