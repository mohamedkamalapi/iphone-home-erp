import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import puppeteer from 'puppeteer-core'
const ROOT='/tmp/pos3/dist'; const MIME={'.html':'text/html','.js':'text/javascript','.css':'text/css','.woff2':'font/woff2','.png':'image/png','.webmanifest':'application/manifest+json'}
const server=http.createServer((q,r)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(p==='/')p='/index.html';const f=path.join(ROOT,p);if(!fs.existsSync(f)||fs.statSync(f).isDirectory()){r.writeHead(404);return r.end('nf')}r.writeHead(200,{'content-type':MIME[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(r)})
await new Promise(r=>server.listen(8803,'127.0.0.1',r))
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--disable-dev-shm-usage']})
const p=await b.newPage(); await p.setCacheEnabled(false)
const errs=[]; p.on('pageerror',e=>errs.push(e.message)); p.on('console',m=>{if(m.type()==='error')errs.push(m.text().slice(0,120))})
const wait=ms=>new Promise(r=>setTimeout(r,ms))
await p.setViewport({width:390,height:844,deviceScaleFactor:2,isMobile:true,hasTouch:true})
await p.goto('http://127.0.0.1:8803/',{waitUntil:'networkidle0'}); await wait(500)
await p.evaluate(()=>document.querySelectorAll('.demo button')[0].click()); await wait(200)
await p.evaluate(()=>document.querySelector('button[type=submit]').click()); await wait(3000)
await p.evaluate(()=>{const k='iphonehome.erp.db.v3';const d=JSON.parse(localStorage.getItem(k));d.settings.theme='light';localStorage.setItem(k,JSON.stringify(d));})
await p.reload({waitUntil:'networkidle0'}); await wait(1200)
console.log('THEME', await p.evaluate(()=>document.documentElement.getAttribute('data-theme')))
const chk = await p.evaluate(()=>{
  const side=document.querySelector('.side'); const dr=document.querySelector('.drawer');
  const sideDisp=side?getComputedStyle(side).display:'none';
  const strays=[];
  document.querySelectorAll('body *').forEach(el=>{ if(el.children.length) return; const t=(el.textContent||'').trim(); if(t==='v1.0'||t==='محلي'){ const r=el.getBoundingClientRect(); if(r.width>0) strays.push({t,top:Math.round(r.top),left:Math.round(r.left)}) } })
  return {sideDisp, drawer:!!dr, strays}
})
console.log('CLOSED', JSON.stringify(chk))
await p.evaluate(()=>{location.hash='#/customers'}); await wait(1200)
await p.screenshot({path:'/downloads/LT-customers.png'})
const tab = await p.evaluate(()=>{const on=document.querySelector('.tabbar .on'); const other=document.querySelector('.tabbar a:not(.on)'); return {onText:on?on.textContent.trim():null,onColor:on?getComputedStyle(on).color:null,otherColor:other?getComputedStyle(other).color:null}})
console.log('TAB_CUSTOMERS', JSON.stringify(tab))
await p.evaluate(()=>{location.hash='#/dashboard'}); await wait(1000)
console.log('TAB_DASH', JSON.stringify(await p.evaluate(()=>{const on=document.querySelector('.tabbar .on'); return {onText:on?on.textContent.trim():null,onColor:on?getComputedStyle(on).color:null,bg:on?getComputedStyle(on).backgroundColor:null}})))
await p.screenshot({path:'/downloads/LT-dashboard.png'})
await p.evaluate(()=>document.querySelector('.mtop-btn').click()); await wait(700)
await p.screenshot({path:'/downloads/LT-drawer.png'})
await p.evaluate(()=>document.querySelector('.dscrim').click()); await wait(500)
await p.setViewport({width:1280,height:900,deviceScaleFactor:1}); await wait(600)
await p.screenshot({path:'/downloads/LT-desktop.png'})
console.log('ERRS', JSON.stringify(errs.slice(0,5)))
await b.close(); server.close()
