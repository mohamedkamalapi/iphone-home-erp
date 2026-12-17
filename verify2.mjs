import puppeteer from 'puppeteer-core'
const B='https://mohamedkamalapi.github.io/iphone-home-erp/'
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--disable-dev-shm-usage']})
const p=await b.newPage(); await p.setCacheEnabled(false)
const wait=ms=>new Promise(r=>setTimeout(r,ms))
await p.setViewport({width:390,height:844,deviceScaleFactor:2})
await p.goto(B+'?t='+Date.now(),{waitUntil:'networkidle0'}); await wait(2500)
const info = await p.evaluate(async ()=>{
  const regs = await navigator.serviceWorker.getRegistrations()
  const keys = await caches.keys()
  const man = document.querySelector('link[rel=manifest]')?.href
  const j = man ? await (await fetch(man)).json() : null
  const iconStatus = []
  for (const ic of (j?.icons||[])) {
    try { const r = await fetch(new URL(ic.src, man)); iconStatus.push(ic.src+':'+r.status) } catch(e){ iconStatus.push(ic.src+':ERR') }
  }
  return { regs: regs.map(r=>({scope:r.scope, active:r.active?.scriptURL})), caches: keys, manifest: man, icons: iconStatus, display: j?.display }
})
console.log(JSON.stringify(info,null,1))
await wait(500)
await p.screenshot({path:'/downloads/PH2-login-check.png'})
await b.close()
