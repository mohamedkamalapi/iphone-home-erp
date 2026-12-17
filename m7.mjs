import puppeteer from 'puppeteer-core'
const URL='https://mohamedkamalapi.github.io/iphone-home-erp/'
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--disable-dev-shm-usage']})
const p=await b.newPage(); await p.setCacheEnabled(false)
const errs=[]; p.on('pageerror',e=>errs.push(e.message)); p.on('console',m=>{if(m.type()==='error')errs.push(m.text().slice(0,120))})
const wait=ms=>new Promise(r=>setTimeout(r,ms))
await p.setViewport({width:390,height:844,deviceScaleFactor:2,isMobile:true,hasTouch:true})
await p.goto(URL,{waitUntil:'networkidle0'}); await wait(800)
await p.evaluate(()=>document.querySelectorAll('.demo button')[0].click()); await wait(200)
await p.evaluate(()=>document.querySelector('button[type=submit]').click()); await wait(3500)
await p.evaluate(()=>{const k='iphonehome.erp.db.v3';const d=JSON.parse(localStorage.getItem(k));d.settings.theme='light';localStorage.setItem(k,JSON.stringify(d));})
await p.reload({waitUntil:'networkidle0'}); await wait(1500)
console.log('THEME', await p.evaluate(()=>document.documentElement.getAttribute('data-theme')))
await p.evaluate(()=>{location.hash='#/customers'}); await wait(1200)
console.log('CLOSED', JSON.stringify(await p.evaluate(()=>{
  const side=document.querySelector('.side');
  const strays=[];
  document.querySelectorAll('body *').forEach(el=>{ if(el.children.length) return; const t=(el.textContent||'').trim(); if(t==='v1.0'||t==='محلي'||t==='لسه مفيش حفظ'){const r=el.getBoundingClientRect(); if(r.width>0) strays.push({t,top:Math.round(r.top)})} });
  const on=document.querySelector('.tabbar .on');
  return {side:side?getComputedStyle(side).display:null, drawer:!!document.querySelector('.drawer'), strays, activeTab:on?on.textContent.trim():null, activeColor:on?getComputedStyle(on).color:null}
})))
await p.screenshot({path:'/downloads/LT2-customers.png'})
await p.evaluate(()=>{location.hash='#/dashboard'}); await wait(1100)
console.log('DASH', JSON.stringify(await p.evaluate(()=>{const on=document.querySelector('.tabbar .on'); return {activeTab:on?on.textContent.trim():null,color:on?getComputedStyle(on).color:null}})))
await p.screenshot({path:'/downloads/LT2-dashboard.png'})
await p.evaluate(()=>{location.hash='#/pos'}); await wait(1100)
await p.screenshot({path:'/downloads/LT2-pos.png'})
await p.evaluate(()=>document.querySelector('.mtop-btn').click()); await wait(800)
await p.screenshot({path:'/downloads/LT2-drawer.png'})
await p.evaluate(()=>document.querySelector('.dscrim').click()); await wait(600)
await p.evaluate(()=>{location.hash='#/reports'}); await wait(1100)
await p.screenshot({path:'/downloads/LT2-reports.png'})
for (const w of [360,390,430]) {
  await p.setViewport({width:w,height:800,deviceScaleFactor:2,isMobile:true,hasTouch:true}); await wait(500)
  console.log('AUDIT'+w, JSON.stringify(await p.evaluate(()=>{const bad=[];document.querySelectorAll('body *').forEach(el=>{const r=el.getBoundingClientRect(); if(r.width>0&&(r.right>window.innerWidth+1||r.left<-1)) bad.push(el.className&&typeof el.className==='string'?el.className.split(' ')[0]:el.tagName)}); return {sw:document.documentElement.scrollWidth,iw:window.innerWidth,bad:[...new Set(bad)].slice(0,5)}})))
}
console.log('ERRS', JSON.stringify(errs.slice(0,4)))
await b.close()
