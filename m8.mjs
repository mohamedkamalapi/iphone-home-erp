import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import puppeteer from 'puppeteer-core'
const ROOT='/tmp/pos3/dist'; const MIME={'.html':'text/html','.js':'text/javascript','.css':'text/css','.woff2':'font/woff2','.png':'image/png','.webmanifest':'application/manifest+json'}
const server=http.createServer((q,r)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(p==='/')p='/index.html';const f=path.join(ROOT,p);if(!fs.existsSync(f)||fs.statSync(f).isDirectory()){r.writeHead(404);return r.end('nf')}r.writeHead(200,{'content-type':MIME[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(r)})
await new Promise(r=>server.listen(8804,'127.0.0.1',r))
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--disable-dev-shm-usage']})
const p=await b.newPage(); await p.setCacheEnabled(false)
const errs=[]; p.on('pageerror',e=>errs.push(e.message)); p.on('console',m=>{if(m.type()==='error')errs.push(m.text().slice(0,120))})
const wait=ms=>new Promise(r=>setTimeout(r,ms))
await p.setViewport({width:390,height:844,deviceScaleFactor:2,isMobile:true,hasTouch:true})
await p.goto('http://127.0.0.1:8804/',{waitUntil:'networkidle0'}); await wait(500)
await p.evaluate(()=>document.querySelectorAll('.demo button')[0].click()); await wait(200)
await p.evaluate(()=>document.querySelector('button[type=submit]').click()); await wait(3000)
await p.evaluate(()=>{const k='iphonehome.erp.db.v3';const d=JSON.parse(localStorage.getItem(k));d.settings.theme='light';localStorage.setItem(k,JSON.stringify(d));})
await p.reload({waitUntil:'networkidle0'}); await wait(1200)
await p.evaluate(()=>{location.hash='#/customers'}); await wait(1000)
console.log('CUST', JSON.stringify(await p.evaluate(()=>{
  const h1=document.querySelector('.top h1');
  const on=document.querySelector('.tabbar .on');
  const mtopB=document.querySelector('.mtop').getBoundingClientRect().bottom;
  const dividers=[];
  document.querySelectorAll('.main *').forEach(el=>{const cs=getComputedStyle(el); const r=el.getBoundingClientRect(); if(r.top<220 && r.height<=3 && (cs.borderBottomWidth!=='0px'||cs.backgroundColor!=='rgba(0, 0, 0, 0)')) dividers.push({cls:String(el.className),tag:el.tagName,top:Math.round(r.top),h:Math.round(r.height)})})
  return {h1Display: h1?getComputedStyle(h1).display:null,
    title: document.querySelector('.mtop-title')?.textContent, titleSize: getComputedStyle(document.querySelector('.mtop-title')).fontSize,
    store: document.querySelector('.mtop-store')?.textContent.trim(),
    activeTab: on?.textContent.trim(), activeBg: on?getComputedStyle(on).backgroundColor:null, activeColor: on?getComputedStyle(on).color:null,
    mtopBottom: Math.round(mtopB), dividers: dividers.slice(0,4)}
})))
await p.screenshot({path:'/downloads/N-customers.png'})
await p.evaluate(()=>{location.hash='#/dashboard'}); await wait(900)
await p.screenshot({path:'/downloads/N-dashboard.png'})
await p.evaluate(()=>{location.hash='#/pos'}); await wait(900)
await p.screenshot({path:'/downloads/N-pos.png'})
await p.evaluate(()=>document.querySelector('.mtop-btn').click()); await wait(700)
await p.screenshot({path:'/downloads/N-drawer.png'})
console.log('VER', await p.evaluate(()=>document.querySelector('.drawer .vbadge')?.textContent))
console.log('ERRS', JSON.stringify(errs.slice(0,4)))
await b.close(); server.close()
