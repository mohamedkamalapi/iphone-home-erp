import puppeteer from 'puppeteer-core'
import fs from 'node:fs'

const APPLE = "M16.36 12.9c.02 2.5 2.2 3.34 2.23 3.36-.02.06-.35 1.2-1.16 2.37-.7 1.02-1.43 2.03-2.58 2.05-1.13.02-1.49-.67-2.78-.67-1.29 0-1.69.65-2.76.69-1.11.04-1.95-1.09-2.66-2.1-1.44-2.09-2.55-5.9-1.06-8.48.74-1.28 2.06-2.09 3.49-2.11 1.09-.02 2.11.73 2.78.73.66 0 1.9-.9 3.2-.77.55.02 2.09.22 3.08 1.66-.08.05-1.84 1.07-1.78 3.27M14.2 3.9c.59-.71 1.01-1.7.9-2.69-.87.04-1.92.58-2.53 1.29-.55.63-1.03 1.64-.9 2.61.97.08 1.95-.5 2.53-1.21"

// bbox of the glyph in the 24x24 grid
const BBOX = { x0: 3.55, x1: 20.6, y0: 1.15, y1: 22.75 }

function svg(size, { rounded = true, glyphRatio = 0.60, fullBleed = false } = {}) {
  const radius = rounded ? Math.round(size * 0.2237) : 0   // iOS squircle-ish 22.37%
  const gw = BBOX.x1 - BBOX.x0, gh = BBOX.y1 - BBOX.y0
  const s = (size * glyphRatio) / gh
  const cx = (BBOX.x0 + BBOX.x1) / 2, cy = (BBOX.y0 + BBOX.y1) / 2
  const tx = size / 2 - cx * s, ty = size / 2 - cy * s
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#2C2C2E"/><stop offset="0.55" stop-color="#1C1C1E"/><stop offset="1" stop-color="#0B0B0D"/>
    </linearGradient>
    <linearGradient id="silver" x1="0.2" y1="0" x2="0.8" y2="1">
      <stop offset="0" stop-color="#FFFFFF"/><stop offset="0.45" stop-color="#E6E6EB"/>
      <stop offset="0.72" stop-color="#B9B9C0"/><stop offset="1" stop-color="#D8D8DE"/>
    </linearGradient>
    <radialGradient id="glow" cx="0.5" cy="0.42" r="0.62">
      <stop offset="0" stop-color="#FFFFFF" stop-opacity="0.10"/><stop offset="1" stop-color="#FFFFFF" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect x="0" y="0" width="${size}" height="${size}" rx="${radius}" ry="${radius}" fill="url(#bg)"/>
  <rect x="0" y="0" width="${size}" height="${size}" rx="${radius}" ry="${radius}" fill="url(#glow)"/>
  <g transform="translate(${tx.toFixed(3)} ${ty.toFixed(3)}) scale(${s.toFixed(4)})">
    <path d="${APPLE}" fill="url(#silver)"/>
  </g>
</svg>`
}

const jobs = [
  { file: '/tmp/pos3/public/icon-192.png', size: 192, opts: { glyphRatio: 0.58 } },
  { file: '/tmp/pos3/public/icon-512.png', size: 512, opts: { glyphRatio: 0.58 } },
  { file: '/tmp/pos3/public/apple-touch-icon-180.png', size: 180, opts: { rounded: false, glyphRatio: 0.54 } },
  { file: '/tmp/pos3/public/icon-maskable-512.png', size: 512, opts: { rounded: false, glyphRatio: 0.46 } },
  { file: '/tmp/pos3/public/favicon-32.png', size: 32, opts: { glyphRatio: 0.62 } },
  { file: '/tmp/pos3/public/favicon-48.png', size: 48, opts: { glyphRatio: 0.62 } },
]

const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--disable-dev-shm-usage', '--force-device-scale-factor=1'] })
const p = await b.newPage()
for (const j of jobs) {
  await p.setViewport({ width: j.size, height: j.size, deviceScaleFactor: 1 })
  await p.setContent(`<html><body style="margin:0;background:transparent">${svg(j.size, j.opts)}</body></html>`, { waitUntil: 'load' })
  await p.screenshot({ path: j.file, omitBackground: true, clip: { x: 0, y: 0, width: j.size, height: j.size } })
  console.log(j.file, j.size, fs.statSync(j.file).size)
}
// preview sheet: icon on a home-screen style background
await p.setViewport({ width: 720, height: 420, deviceScaleFactor: 2 })
const big = svg(512, { glyphRatio: 0.58 })
const mask = svg(512, { rounded: false, glyphRatio: 0.46 })
await p.setContent(`<html><body style="margin:0;background:#0b0b0d;font-family:sans-serif;display:flex;gap:28px;align-items:center;justify-content:center;height:420px">
<div style="text-align:center"><img src="data:image/svg+xml;base64,${Buffer.from(big).toString('base64')}" width="150" height="150"><div style="color:#98989D;font-size:12px;margin-top:8px">icon 512 (rounded)</div></div>
<div style="text-align:center"><img src="data:image/svg+xml;base64,${Buffer.from(mask).toString('base64')}" width="150" height="150" style="border-radius:50%;overflow:hidden"><div style="color:#98989D;font-size:12px;margin-top:8px">maskable (circle crop)</div></div>
<div style="text-align:center"><img src="data:image/svg+xml;base64,${Buffer.from(big).toString('base64')}" width="46" height="46"><div style="color:#98989D;font-size:12px;margin-top:8px">192 preview</div></div>
</body></html>`, { waitUntil: 'load' })
await p.screenshot({ path: '/downloads/ICON-preview.png' })
await b.close()
