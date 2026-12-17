import puppeteer from 'puppeteer-core'
const B = 'https://mohamedkamalapi.github.io/iphone-home-erp'
const b = await puppeteer.launch({ executablePath:'/usr/bin/google-chrome', headless:'new', args:['--no-sandbox','--disable-dev-shm-usage'] })
const p = await b.newPage()
await p.setCacheEnabled(false)
await p.setViewport({ width: 900, height: 520, deviceScaleFactor: 2 })
await p.setContent(`<html><body style="margin:0;height:520px;background:linear-gradient(160deg,#1b2a3a,#0a0a0c 60%);font-family:'Segoe UI',sans-serif;display:flex;align-items:center;justify-content:center;gap:60px">
  <div style="text-align:center">
    <img src="${B}/icon-192.png" width="120" height="120" style="border-radius:27px;box-shadow:0 18px 40px rgba(0,0,0,.55)">
    <div style="color:#fff;font-size:13px;margin-top:10px">iPhone Home</div>
    <div style="color:#8b8b93;font-size:10px;margin-top:2px">أيقونة الشاشة الرئيسية (192)</div>
  </div>
  <div style="text-align:center">
    <img src="${B}/icon-512.png" width="190" height="190" style="border-radius:42px;box-shadow:0 22px 50px rgba(0,0,0,.6)">
    <div style="color:#8b8b93;font-size:11px;margin-top:10px">512×512</div>
  </div>
  <div style="text-align:center">
    <img src="${B}/icon-maskable-512.png" width="150" height="150" style="border-radius:50%;box-shadow:0 18px 40px rgba(0,0,0,.55)">
    <div style="color:#8b8b93;font-size:11px;margin-top:10px">maskable (قناع دائري)</div>
  </div>
  <div style="text-align:center">
    <img src="${B}/apple-touch-icon-180.png" width="96" height="96" style="border-radius:22px;box-shadow:0 14px 30px rgba(0,0,0,.5)">
    <div style="color:#8b8b93;font-size:11px;margin-top:10px">apple-touch 180</div>
  </div>
</body></html>`, { waitUntil: 'load' })
await new Promise(r=>setTimeout(r,600))
await p.screenshot({ path: '/downloads/ICON-live.png' })
await p.setViewport({ width: 520, height: 120, deviceScaleFactor: 2 })
await p.setContent(`<html><body style="margin:0;background:#1f1f22;display:flex;align-items:center;padding:0 16px;height:120px;font-family:sans-serif">
  <div style="display:flex;align-items:center;gap:10px;background:#2c2c2e;border-radius:10px 10px 0 0;padding:10px 16px;color:#e8e8ed;font-size:13px">
    <img src="${B}/favicon-32.png" width="18" height="18" style="border-radius:4px"> iPhone Home — نظام إدارة المحل
  </div></body></html>`, { waitUntil: 'load' })
await new Promise(r=>setTimeout(r,400))
await p.screenshot({ path: '/downloads/ICON-tab.png' })
console.log('ok')
await b.close()
