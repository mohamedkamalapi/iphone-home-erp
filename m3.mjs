import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import puppeteer from 'puppeteer-core'
const ROOT='/tmp/pos3/dist'; const MIME={'.html':'text/html','.js':'text/javascript','.css':'text/css','.woff2':'font/woff2','.png':'image/png','.webmanifest':'application/manifest+json'}
const server=http.createServer((q,r)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(p==='/')p='/index.html';const f=path.join(ROOT,p);if(!fs.existsSync(f)||fs.statSync(f).isDirectory()){r.writeHead(404);return r.end('nf')}r.writeHead(200,{'content-type':MIME[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(r)})
await new Promise(r=>server.listen(8801,'127.0.0.1',r))
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--disable-dev-shm-usage']})
const p=await b.newPage(); await p.setCacheEnabled(false)
const errs=[]; p.on('pageerror',e=>errs.push(e.message)); p.on('console',m=>{if(m.type()==='error')errs.push(m.text().slice(0,120))})
const wait=ms=>new Promise(r=>setTimeout(r,ms))
await p.setViewport({width:390,height:844,deviceScaleFactor:2,isMobile:true,hasTouch:true})
await p.goto('http://127.0.0.1:8801/',{waitUntil:'networkidle0'}); await wait(500)
await p.evaluate(()=>document.querySelectorAll('.demo button')[0].click()); await wait(200)
await p.evaluate(()=>document.querySelector('button[type=submit]').click()); await wait(4000)
await p.evaluate(()=>{location.hash='#/dashboard'}); await wait(900)
const top = await p.evaluate(()=>{const h=document.querySelector('.mtop'); if(!h) return null; const r=h.getBoundingClientRect(); return {top:Math.round(r.top),h:Math.round(r.height),menuBtn:!!document.querySelector('.mtop-btn'),store:(document.querySelector('.mtop b')||{}).textContent}})
console.log('TOPBAR', JSON.stringify(top))
await p.screenshot({path:'/downloads/M3-header.png'})
await p.evaluate(()=>document.querySelector('.mtop-btn').click()); await wait(600)
const d1 = await p.evaluate(()=>{const dr=document.querySelector('.drawer'); if(!dr) return {open:false}; const r=dr.getBoundingClientRect(); const items=Array.from(document.querySelectorAll('.dnav a')).map(a=>a.textContent.trim()); const on=document.querySelector('.dnav a.on'); return {open:true,right:Math.round(window.innerWidth-r.right),width:Math.round(r.width),count:items.length,items,active:on?on.textContent.trim():null,tabVisible:!!document.querySelector('.tabbar')}})
console.log('DRAWER', JSON.stringify(d1))
await p.screenshot({path:'/downloads/M3-drawer.png'})
// click suppliers inside drawer
await p.evaluate(()=>{const a=Array.from(document.querySelectorAll('.dnav a')).find(x=>x.textContent.includes('الموردين')); a.click()}); await wait(900)
const d2 = await p.evaluate(()=>({hash:location.hash,drawer:!!document.querySelector('.drawer')}))
console.log('NAV', JSON.stringify(d2))
await p.screenshot({path:'/downloads/M3-suppliers.png'})
// المزيد tab opens drawer
await p.evaluate(()=>{const btn=Array.from(document.querySelectorAll('.tabbar button'))[0]; btn.click()}); await wait(600)
const d3 = await p.evaluate(()=>{const on=document.querySelector('.dnav a.on'); return {drawer:!!document.querySelector('.drawer'),active:on?on.textContent.trim():null}})
console.log('MORE_TAB', JSON.stringify(d3))
// scrim click closes
await p.evaluate(()=>document.querySelector('.dscrim').click()); await wait(500)
console.log('SCRIM_CLOSE', await p.evaluate(()=>!document.querySelector('.drawer')))
// POS: bill under header
await p.evaluate(()=>{location.hash='#/pos'}); await wait(900)
const pos = await p.evaluate(()=>{const h=document.querySelector('.mtop').getBoundingClientRect(); const bill=document.querySelector('.bill').getBoundingClientRect(); const tab=document.querySelector('.tabbar').getBoundingClientRect(); return {hdrBottom:Math.round(h.bottom),billTop:Math.round(bill.top),tabTop:Math.round(tab.top)}})
console.log('POS', JSON.stringify(pos))
await p.screenshot({path:'/downloads/M3-pos.png'})
// overflow audit at 3 widths
for (const w of [360,390,430]) {
  await p.setViewport({width:w,height:800,deviceScaleFactor:2,isMobile:true,hasTouch:true}); await wait(500)
  const res = await p.evaluate(()=>{const bad=[];document.querySelectorAll('body *').forEach(el=>{const r=el.getBoundingClientRect(); if(r.width>0&&(r.right>window.innerWidth+1||r.left<-1)) bad.push((el.className&&typeof el.className==='string'?el.className.split(' ')[0]:el.tagName)+':'+Math.round(r.left)+'..'+Math.round(r.right))}); return {sw:document.documentElement.scrollWidth, iw:window.innerWidth, bad:bad.slice(0,6)}})
  console.log('AUDIT'+w, JSON.stringify(res))
  if (w===360) await p.screenshot({path:'/downloads/M3-360.png'})
}
console.log('ERRS', JSON.stringify(errs.slice(0,5)))
await b.close(); server.close()
