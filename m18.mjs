import puppeteer from 'puppeteer-core'
const URL='https://mohamedkamalapi.github.io/iphone-home-erp/'
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--disable-dev-shm-usage']})
const p=await b.newPage(); await p.setCacheEnabled(false)
const errs=[]; p.on('pageerror',e=>errs.push(e.message)); p.on('console',m=>{if(m.type()==='error')errs.push(m.text().slice(0,120))})
const wait=ms=>new Promise(r=>setTimeout(r,ms))
await p.setViewport({width:390,height:844,deviceScaleFactor:2,isMobile:true,hasTouch:true})
await p.goto(URL,{waitUntil:'domcontentloaded'})
console.log('FRESH_AT_DCL', await p.evaluate(()=>document.documentElement.getAttribute('data-theme')))
await wait(1200)
await p.evaluate(()=>document.querySelectorAll('.demo button')[0].click()); await wait(250)
await p.evaluate(()=>document.querySelector('button[type=submit]').click()); await wait(4500)
console.log('SEEDED_THEME', await p.evaluate(()=>document.documentElement.getAttribute('data-theme')))
// real user flow: change theme from Settings select
await p.evaluate(()=>{location.hash='#/settings'}); await wait(1200)
const found = await p.evaluate(()=>{
  const sels=[...document.querySelectorAll('select')]
  const s=sels.find(x=>[...x.options].some(o=>o.value==='light')&&[...x.options].some(o=>o.value==='dark'))
  if(!s) return 'no-select'
  s.value='dark'; s.dispatchEvent(new Event('change',{bubbles:true}))
  return 'ok'
})
console.log('SELECT', found); await wait(900)
console.log('AFTER_SWITCH_DARK', await p.evaluate(()=>document.documentElement.getAttribute('data-theme')))
await p.evaluate(()=>{
  const sels=[...document.querySelectorAll('select')]
  const s=sels.find(x=>[...x.options].some(o=>o.value==='light')&&[...x.options].some(o=>o.value==='dark'))
  s.value='light'; s.dispatchEvent(new Event('change',{bubbles:true}))
})
await wait(1200)
console.log('AFTER_SWITCH_LIGHT', await p.evaluate(()=>document.documentElement.getAttribute('data-theme')))
console.log('STORED', await p.evaluate(()=>{try{const d=JSON.parse(localStorage.getItem('iphonehome.erp.db.v3'));return d.settings.theme+'/'+localStorage.getItem('iphonehome.erp.theme')}catch(e){return 'err'}}))
// refresh twice: theme must stay light with no dark flash
for (const i of [1,2]) {
  await p.reload({waitUntil:'domcontentloaded'})
  console.log('REFRESH'+i+'_AT_DCL', await p.evaluate(()=>document.documentElement.getAttribute('data-theme')))
  await wait(1500)
}
await p.evaluate(()=>{location.hash='#/accounts'}); await wait(1400)
const st=await p.evaluate(()=>{
  const g=(el,pr)=>el?getComputedStyle(el)[pr]:null
  const seg=document.querySelector('.seg'), on=document.querySelector('.seg button.on'), off=[...document.querySelectorAll('.seg button')].find(x=>!x.classList.contains('on'))
  const ta=document.querySelector('.tabbar .on'), toff=[...document.querySelectorAll('.tabbar a,.tabbar button')].find(x=>!x.classList.contains('on'))
  return {theme:document.documentElement.getAttribute('data-theme'), segBg:g(seg,'backgroundColor'), onBg:g(on,'backgroundColor'),
    offBg:g(off,'backgroundColor'), tabOn:g(ta,'backgroundColor'), tabOff:g(toff,'backgroundColor'), bodyBg:g(document.body,'backgroundColor')}
})
console.log('LIVE_STYLES', JSON.stringify(st))
await p.screenshot({path:'/downloads/Y-tabs-live.png'})
await p.reload({waitUntil:'networkidle0'}); await wait(2200)
console.log('AFTER_REFRESH_THEME', await p.evaluate(()=>document.documentElement.getAttribute('data-theme')))
await p.screenshot({path:'/downloads/Y-refresh-live.png'})
console.log('ERRS', JSON.stringify(errs.slice(0,4)))
await b.close()
