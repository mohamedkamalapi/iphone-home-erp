import puppeteer from 'puppeteer-core'
const B='http://127.0.0.1:4173/'
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--disable-dev-shm-usage']})
const p=await b.newPage(); await p.setCacheEnabled(false)
const errs=[]; p.on('pageerror',e=>errs.push(e.message)); p.on('console',m=>{if(m.type()==='error')errs.push(m.text().slice(0,120))})
const wait=ms=>new Promise(r=>setTimeout(r,ms))
await p.setViewport({width:390,height:844,deviceScaleFactor:2,isMobile:true,hasTouch:true})
await p.goto(B,{waitUntil:'networkidle0'}); await wait(900)
await p.evaluate(()=>document.querySelectorAll('.demo button')[0].click()); await wait(200)
await p.evaluate(()=>document.querySelector('button[type=submit]').click()); await wait(4000)
await p.evaluate(()=>{const k='iphonehome.erp.db.v3';const d=JSON.parse(localStorage.getItem(k));d.settings.theme='light';localStorage.setItem(k,JSON.stringify(d));})
await p.reload({waitUntil:'networkidle0'}); await wait(1800)
console.log('HERO', JSON.stringify(await p.evaluate(()=>{
  const hs=[...document.querySelectorAll('.kpi.hero')]
  return hs.map(h=>({label:h.querySelector('small')?.textContent, bg:getComputedStyle(h).backgroundImage.slice(0,60),
    tiles:[...h.querySelectorAll('.hero-tiles span')].map(s=>s.innerText.replace(/\n/g,'|')),
    tileBg:getComputedStyle(h.querySelector('.hero-tiles span')).backgroundColor}))
})))
await p.screenshot({path:'/downloads/Z-hero-light.png'})
for (const w of [360,390,430]) {
  await p.setViewport({width:w,height:800,deviceScaleFactor:2,isMobile:true,hasTouch:true}); await wait(400)
  console.log('AUDIT'+w, JSON.stringify(await p.evaluate(()=>{const bad=[];document.querySelectorAll('body *').forEach(el=>{const r=el.getBoundingClientRect(); if(r.width>0&&(r.right>window.innerWidth+1||r.left<-1)) bad.push(String(el.className).split(' ')[0]||el.tagName)}); return {sw:document.documentElement.scrollWidth,iw:window.innerWidth,bad:[...new Set(bad)].slice(0,4)}})))
}
console.log('ERRS', JSON.stringify(errs.slice(0,4)))
await b.close()
