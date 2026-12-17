import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import puppeteer from 'puppeteer-core'
const ROOT='/tmp/pos3/dist'; const MIME={'.html':'text/html','.js':'text/javascript','.css':'text/css','.woff2':'font/woff2','.png':'image/png','.webmanifest':'application/manifest+json'}
const server=http.createServer((q,r)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(p==='/')p='/index.html';const f=path.join(ROOT,p);if(!fs.existsSync(f)||fs.statSync(f).isDirectory()){r.writeHead(404);return r.end('nf')}r.writeHead(200,{'content-type':MIME[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(r)})
await new Promise(r=>server.listen(8802,'127.0.0.1',r))
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--disable-dev-shm-usage']})
const p=await b.newPage(); await p.setCacheEnabled(false)
const errs=[]; p.on('pageerror',e=>errs.push(e.message)); p.on('console',m=>{if(m.type()==='error')errs.push(m.text().slice(0,120))})
const wait=ms=>new Promise(r=>setTimeout(r,ms))
await p.setViewport({width:390,height:844,deviceScaleFactor:2,isMobile:true,hasTouch:true})
await p.goto('http://127.0.0.1:8802/',{waitUntil:'networkidle0'}); await wait(500)
await p.evaluate(()=>document.querySelectorAll('.demo button')[0].click()); await wait(200)
await p.evaluate(()=>document.querySelector('button[type=submit]').click()); await wait(3500)
await p.evaluate(()=>{location.hash='#/pos'}); await wait(1000)
await p.evaluate(()=>{const b=document.querySelector('.tabbar a'); b && b.click()}); await wait(800)
await p.evaluate(()=>{location.hash='#/dashboard'}); await wait(900)
await p.evaluate(()=>document.querySelector('.mtop-btn').click()); await wait(700)
const info = await p.evaluate(()=>{
  const chip=document.querySelector('.uchip'); const av=document.querySelector('.uav'); const sr=document.querySelector('.syncrow');
  const r=chip?chip.getBoundingClientRect():null
  return {chip:!!chip, initials:av?av.textContent:null, name:(document.querySelector('.umeta b')||{}).textContent, role:(document.querySelector('.umeta span')||{}).textContent,
    sync:sr?sr.textContent.trim():null, pill:(document.querySelector('.syncpill')||{}).className, chipH:r?Math.round(r.height):0, chipW:r?Math.round(r.width):0}
})
console.log('CHIP', JSON.stringify(info))
await p.screenshot({path:'/downloads/M4-drawer.png'})
await p.evaluate(()=>document.querySelector('.dscrim').click()); await wait(500)
await p.screenshot({path:'/downloads/M4-header.png'})
// desktop
await p.setViewport({width:1280,height:900,deviceScaleFactor:1})
await wait(700)
const d = await p.evaluate(()=>{const c=document.querySelector('.side .uchip'); const sr=document.querySelector('.side .syncrow'); return {chip:!!c, initials:document.querySelector('.side .uav')?.textContent, sync:sr?sr.textContent.trim():null}})
console.log('DESK', JSON.stringify(d))
await p.screenshot({path:'/downloads/M4-desktop.png'})
// overflow audit
for (const w of [360,390,430]) {
  await p.setViewport({width:w,height:800,deviceScaleFactor:2,isMobile:true,hasTouch:true}); await wait(400)
  const res = await p.evaluate(()=>{const bad=[];document.querySelectorAll('body *').forEach(el=>{const r=el.getBoundingClientRect(); if(r.width>0&&(r.right>window.innerWidth+1||r.left<-1)) bad.push((el.className&&typeof el.className==='string'?el.className.split(' ')[0]:el.tagName)+':'+Math.round(r.left)+'..'+Math.round(r.right))}); return {sw:document.documentElement.scrollWidth, iw:window.innerWidth, bad:bad.slice(0,5)}})
  console.log('AUDIT'+w, JSON.stringify(res))
}
console.log('ERRS', JSON.stringify(errs.slice(0,5)))
await b.close(); server.close()
