import puppeteer from 'puppeteer-core'
const B='http://127.0.0.1:4173/'
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--disable-dev-shm-usage']})
const p=await b.newPage(); await p.setCacheEnabled(false)
const errs=[]; p.on('pageerror',e=>errs.push(e.message)); p.on('console',m=>{if(m.type()==='error')errs.push(m.text().slice(0,120))})
const wait=ms=>new Promise(r=>setTimeout(r,ms))
await p.setViewport({width:390,height:844,deviceScaleFactor:2,isMobile:true,hasTouch:true})
await p.goto(B,{waitUntil:'domcontentloaded'})
console.log('FRESH_THEME_AT_DCL', await p.evaluate(()=>document.documentElement.getAttribute('data-theme')))
await wait(900)
await p.evaluate(()=>document.querySelectorAll('.demo button')[0].click()); await wait(200)
await p.evaluate(()=>document.querySelector('button[type=submit]').click()); await wait(3500)
console.log('AFTER_SEED_THEME', await p.evaluate(()=>document.documentElement.getAttribute('data-theme')))
await p.evaluate(()=>{const k='iphonehome.erp.db.v3';const d=JSON.parse(localStorage.getItem(k));d.settings.theme='dark';localStorage.setItem(k,JSON.stringify(d));})
await p.reload({waitUntil:'domcontentloaded'})
console.log('DARK_AT_DCL', await p.evaluate(()=>document.documentElement.getAttribute('data-theme')))
await p.evaluate(()=>{const k='iphonehome.erp.db.v3';const d=JSON.parse(localStorage.getItem(k));d.settings.theme='light';localStorage.setItem(k,JSON.stringify(d));})
await p.reload({waitUntil:'domcontentloaded'})
console.log('LIGHT_AT_DCL', await p.evaluate(()=>document.documentElement.getAttribute('data-theme')))
await wait(2200)
await p.evaluate(()=>{location.hash='#/accounts'}); await wait(1200)
const st=await p.evaluate(()=>{
  const g=(el,pr)=>el?getComputedStyle(el)[pr]:null
  const seg=document.querySelector('.seg'), on=document.querySelector('.seg button.on'), off=[...document.querySelectorAll('.seg button')].find(x=>!x.classList.contains('on'))
  const tb=document.querySelector('.tabbar'), ta=document.querySelector('.tabbar .on'), toff=[...document.querySelectorAll('.tabbar a,.tabbar button')].find(x=>!x.classList.contains('on'))
  return {segBg:g(seg,'backgroundColor'),onBg:g(on,'backgroundColor'),offBg:g(off,'backgroundColor'),offColor:g(off,'color'),
    tabOn:g(ta,'backgroundColor'),tabOff:g(toff,'backgroundColor'),tabOffColor:g(toff,'color'),
    bodyBg:g(document.body,'backgroundColor'), meta:document.querySelector('meta[name=theme-color]')?.content}
})
console.log('STYLES', JSON.stringify(st))
await p.screenshot({path:'/downloads/Y-tabs.png'})
await p.reload({waitUntil:'networkidle0'}); await wait(1800)
console.log('AFTER_REFRESH_THEME', await p.evaluate(()=>document.documentElement.getAttribute('data-theme')))
await p.screenshot({path:'/downloads/Y-refresh.png'})
console.log('ERRS', JSON.stringify(errs.slice(0,4)))
await b.close()
