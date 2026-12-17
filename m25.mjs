import puppeteer from 'puppeteer-core'
const URL='https://mohamedkamalapi.github.io/iphone-home-erp/'
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--disable-dev-shm-usage']})
const p=await b.newPage(); await p.setCacheEnabled(false)
const errs=[]; p.on('pageerror',e=>errs.push(e.message)); p.on('console',m=>{if(m.type()==='error')errs.push(m.text().slice(0,120))})
const wait=ms=>new Promise(r=>setTimeout(r,ms))
await p.setViewport({width:390,height:844,deviceScaleFactor:2,isMobile:true,hasTouch:true})
await p.goto(URL,{waitUntil:'networkidle0'}); await wait(1200)
await p.evaluate(()=>document.querySelectorAll('.demo button')[0].click()); await wait(250)
await p.evaluate(()=>document.querySelector('button[type=submit]').click()); await wait(4500)
await p.evaluate(()=>{const k='iphonehome.erp.db.v3';const d=JSON.parse(localStorage.getItem(k));d.settings.theme='light';localStorage.setItem(k,JSON.stringify(d));})
await p.reload({waitUntil:'networkidle0'}); await wait(2200)
console.log('MEASURE', JSON.stringify(await p.evaluate(()=>{
  const g=(el,pr)=>el?getComputedStyle(el)[pr]:null
  const kpi=document.querySelector('.kpi:not(.hero)')
  const seg=document.querySelector('.seg'), on=document.querySelector('.seg button.on'), off=[...document.querySelectorAll('.seg button')].find(x=>!x.classList.contains('on'))
  const tOn=document.querySelector('.tabbar .on'), tOff=[...document.querySelectorAll('.tabbar a,.tabbar button')].find(x=>!x.classList.contains('on'))
  return {ver:document.querySelector('.mtop-meta')?.textContent, theme:document.documentElement.getAttribute('data-theme'),
    pageBg:g(document.body,'backgroundColor'), cardBg:g(kpi,'backgroundColor'), cardBorder:g(kpi,'borderColor'),
    segBg:g(seg,'backgroundColor'), segOn:g(on,'backgroundColor'), segOff:g(off,'backgroundColor'),
    tabOn:g(tOn,'backgroundColor'), tabOff:g(tOff,'backgroundColor'), tabbar:g(document.querySelector('.tabbar'),'backgroundImage')?.slice(0,44)}
})))
await p.screenshot({path:'/downloads/X9-dash-live.png'})
await p.evaluate(()=>{location.hash='#/accounts'}); await wait(1500); await p.screenshot({path:'/downloads/X9-accounts-live.png'})
console.log('ERRS', JSON.stringify(errs.slice(0,3)))
await b.close()
