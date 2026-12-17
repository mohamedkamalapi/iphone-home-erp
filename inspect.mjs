import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import puppeteer from 'puppeteer-core'
const ROOT='/tmp/pos3/dist'; const MIME={'.html':'text/html','.js':'text/javascript','.css':'text/css','.woff2':'font/woff2','.png':'image/png','.webmanifest':'application/manifest+json'}
const server=http.createServer((req,res)=>{let p=decodeURIComponent(req.url.split('?')[0]);if(p==='/')p='/index.html';const f=path.join(ROOT,p);if(!fs.existsSync(f)||fs.statSync(f).isDirectory()){res.writeHead(404);return res.end('nf')}res.writeHead(200,{'content-type':MIME[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(res)})
await new Promise(r=>server.listen(8700,'127.0.0.1',r))
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--disable-dev-shm-usage']})
const p=await b.newPage(); await p.setCacheEnabled(false)
const wait=ms=>new Promise(r=>setTimeout(r,ms))
await p.setViewport({width:390,height:844,deviceScaleFactor:2})
await p.goto('http://127.0.0.1:8700/',{waitUntil:'networkidle0'}); await wait(400)
await p.evaluate(()=>document.querySelectorAll('.demo button')[0].click()); await wait(200)
await p.evaluate(()=>document.querySelector('button[type=submit]').click()); await wait(3500)
await p.evaluate(()=>{location.hash='#/dashboard'}); await wait(1200)
const out = await p.evaluate(()=>{
  const iw=window.innerWidth; const res=[]
  document.querySelectorAll('.main *').forEach(el=>{
    const cs=getComputedStyle(el); if(cs.position==='fixed'||cs.display==='none') return
    const r=el.getBoundingClientRect(); if(r.width<4) return
    if(r.left<-2||r.right>iw+2){
      res.push({cls:(el.className||'').toString().slice(0,30),tag:el.tagName,txt:(el.textContent||'').trim().slice(0,25),l:Math.round(r.left),rr:Math.round(r.right),w:Math.round(r.width),pos:cs.position})
    }
  })
  return {iw, list:res.slice(0,12)}
})
console.log(JSON.stringify(out,null,1))
await b.close(); server.close()
