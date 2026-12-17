import puppeteer from 'puppeteer-core'
const B='http://127.0.0.1:4173/'
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--disable-dev-shm-usage']})
const p=await b.newPage(); await p.setCacheEnabled(false)
const errs=[]; p.on('pageerror',e=>errs.push(e.message)); p.on('console',m=>{if(m.type()==='error')errs.push(m.text().slice(0,120))})
const wait=ms=>new Promise(r=>setTimeout(r,ms))
const measure=async(tag)=>console.log(tag, JSON.stringify(await p.evaluate(()=>{
  const out=[]
  document.querySelectorAll('.seg').forEach(s=>{
    const r=s.getBoundingClientRect()
    const bs=[...s.querySelectorAll('button')].map(x=>Math.round(x.getBoundingClientRect().width))
    out.push({w:Math.round(r.width), n:bs.length, bs, sum:bs.reduce((a,b)=>a+b,0), scroll:s.scrollWidth>s.clientWidth+1})
  })
  return out
})))
await p.setViewport({width:390,height:844,deviceScaleFactor:2,isMobile:true,hasTouch:true})
await p.goto(B,{waitUntil:'networkidle0'}); await wait(900)
await p.evaluate(()=>document.querySelectorAll('.demo button')[0].click()); await wait(200)
await p.evaluate(()=>document.querySelector('button[type=submit]').click()); await wait(4000)
await p.evaluate(()=>{const k='iphonehome.erp.db.v3';const d=JSON.parse(localStorage.getItem(k));d.settings.theme='light';localStorage.setItem(k,JSON.stringify(d));})
await p.reload({waitUntil:'networkidle0'}); await wait(1800)
await measure('DASH')
await p.screenshot({path:'/downloads/V-seg-dash.png'})
await p.evaluate(()=>{location.hash='#/accounts'}); await wait(1300)
await measure('ACC')
await p.screenshot({path:'/downloads/V-seg-acc.png'})
for (const w of [360,390,430]) { await p.setViewport({width:w,height:800,deviceScaleFactor:2,isMobile:true,hasTouch:true}); await wait(400)
  console.log('AUDIT'+w, JSON.stringify(await p.evaluate(()=>({sw:document.documentElement.scrollWidth,iw:window.innerWidth})))) }
console.log('ERRS', JSON.stringify(errs.slice(0,3)))
await b.close()
