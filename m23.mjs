import puppeteer from 'puppeteer-core'
const URL='https://mohamedkamalapi.github.io/iphone-home-erp/'
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--disable-dev-shm-usage']})
const p=await b.newPage(); await p.setCacheEnabled(false)
const errs=[]; p.on('pageerror',e=>errs.push(e.message)); p.on('console',m=>{if(m.type()==='error')errs.push(m.text().slice(0,120))})
const wait=ms=>new Promise(r=>setTimeout(r,ms))
await p.setViewport({width:390,height:844,deviceScaleFactor:2,isMobile:true,hasTouch:true})
await p.goto(URL,{waitUntil:'networkidle0'}); await wait(1200)
await p.evaluate(()=>document.querySelectorAll('.demo button')[0].click()); await wait(250)
await p.evaluate(()=>document.querySelector('button[type=submit]').click()); await wait(4500)
await p.evaluate(()=>{const k='iphonehome.erp.db.v3';const d=JSON.parse(localStorage.getItem(k));d.settings.theme='light';localStorage.setItem(k,JSON.stringify(d));})
await p.reload({waitUntil:'networkidle0'}); await wait(2000)
console.log('LIVE', JSON.stringify(await p.evaluate(()=>{
  const segs=[...document.querySelectorAll('.seg')].map(s=>{const r=s.getBoundingClientRect();const bs=[...s.querySelectorAll('button')].map(x=>Math.round(x.getBoundingClientRect().width));return {w:Math.round(r.width),bs}})
  const c=document.querySelector('.card:not(.hero)')
  return {ver:document.querySelector('.mtop-meta')?.textContent, segs, cardBg:getComputedStyle(c).backgroundColor, bodyBg:getComputedStyle(document.body).backgroundColor}
})))
await p.screenshot({path:'/downloads/W3-dash-live.png'})
await p.evaluate(()=>{location.hash='#/products'}); await wait(1600)
await p.screenshot({path:'/downloads/W3-products-live.png'})
console.log('ERRS', JSON.stringify(errs.slice(0,3)))
await b.close()
