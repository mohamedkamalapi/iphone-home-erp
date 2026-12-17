import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import puppeteer from 'puppeteer-core'
const ROOT='/tmp/pos3/dist'; const MIME={'.html':'text/html','.js':'text/javascript','.css':'text/css','.woff2':'font/woff2','.png':'image/png','.webmanifest':'application/manifest+json'}
const server=http.createServer((q,r)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(p==='/')p='/index.html';const f=path.join(ROOT,p);if(!fs.existsSync(f)||fs.statSync(f).isDirectory()){r.writeHead(404);return r.end('nf')}r.writeHead(200,{'content-type':MIME[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(r)})
await new Promise(r=>server.listen(8805,'127.0.0.1',r))
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--disable-dev-shm-usage']})
const p=await b.newPage(); await p.setCacheEnabled(false)
const errs=[]; p.on('pageerror',e=>errs.push(e.message)); p.on('console',m=>{if(m.type()==='error')errs.push(m.text().slice(0,120))})
const wait=ms=>new Promise(r=>setTimeout(r,ms))
await p.setViewport({width:390,height:844,deviceScaleFactor:2,isMobile:true,hasTouch:true})
await p.goto('http://127.0.0.1:8805/',{waitUntil:'networkidle0'}); await wait(600)
await p.evaluate(()=>document.querySelectorAll('.demo button')[0].click()); await wait(200)
await p.evaluate(()=>document.querySelector('button[type=submit]').click()); await wait(3500)
await p.evaluate(()=>{location.hash='#/dashboard'}); await wait(1200)
console.log('DASH', JSON.stringify(await p.evaluate(()=>{
  const meta=document.querySelector('.mtop-meta')?.textContent;
  const kpis=document.querySelector('.kpis'); const hdr=document.querySelector('.mtop');
  const on=document.querySelector('.tabbar .on'); const segOn=document.querySelector('.seg button.on');
  return {meta, kpiTop:kpis?Math.round(kpis.getBoundingClientRect().top):null, hdrBottom:Math.round(hdr.getBoundingClientRect().bottom),
    tabBg:on?getComputedStyle(on).backgroundColor:null, tabColor:on?getComputedStyle(on).color:null,
    segBg:segOn?getComputedStyle(segOn).backgroundColor:null, segColor:segOn?getComputedStyle(segOn).color:null}
})))
await p.screenshot({path:'/downloads/Q-dash-dark.png'})
await p.evaluate(()=>{const k='iphonehome.erp.db.v3';const d=JSON.parse(localStorage.getItem(k));d.settings.theme='light';localStorage.setItem(k,JSON.stringify(d));})
await p.reload({waitUntil:'networkidle0'}); await wait(1500)
await p.evaluate(()=>{location.hash='#/dashboard'}); await wait(1100)
console.log('LIGHT', JSON.stringify(await p.evaluate(()=>{const on=document.querySelector('.tabbar .on'); const segOn=document.querySelector('.seg button.on'); return {meta:document.querySelector('.mtop-meta')?.textContent, tabBg:on?getComputedStyle(on).backgroundColor:null, tabColor:on?getComputedStyle(on).color:null, segBg:segOn?getComputedStyle(segOn).backgroundColor:null}})))
await p.screenshot({path:'/downloads/Q-dash-light.png'})
await p.evaluate(()=>{location.hash='#/products'}); await wait(1100)
await p.screenshot({path:'/downloads/Q-products-light.png'})
for (const w of [360,390,430]) {
  await p.setViewport({width:w,height:800,deviceScaleFactor:2,isMobile:true,hasTouch:true}); await wait(500)
  console.log('AUDIT'+w, JSON.stringify(await p.evaluate(()=>{const bad=[];document.querySelectorAll('body *').forEach(el=>{const r=el.getBoundingClientRect(); if(r.width>0&&(r.right>window.innerWidth+1||r.left<-1)) bad.push(String(el.className).split(' ')[0]||el.tagName)}); return {sw:document.documentElement.scrollWidth,iw:window.innerWidth,bad:[...new Set(bad)].slice(0,4)}})))
}
console.log('ERRS', JSON.stringify(errs.slice(0,4)))
await b.close(); server.close()
