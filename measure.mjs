import puppeteer from 'puppeteer-core'
const b = await puppeteer.launch({ executablePath:'/usr/bin/google-chrome', headless:'new', args:['--no-sandbox','--disable-dev-shm-usage'] })
const p = await b.newPage(); await p.setCacheEnabled(false)
const wait = ms => new Promise(r=>setTimeout(r,ms))
await p.setViewport({ width:390, height:844, deviceScaleFactor:2 })
await p.goto('https://mohamedkamalapi.github.io/iphone-home-erp/',{waitUntil:'networkidle0'}); await wait(600)
await p.evaluate(()=>document.querySelectorAll('.demo button')[0].click()); await wait(200)
await p.evaluate(()=>document.querySelector('button[type=submit]').click()); await wait(3800)
const m = await p.evaluate(()=>{
  const t=document.querySelector('.tabbar').getBoundingClientRect()
  return {ih:window.innerHeight, tabTop:Math.round(t.top), tabBottom:Math.round(t.bottom), tabH:Math.round(t.height), docH:document.documentElement.clientHeight}
})
console.log('TABBAR', JSON.stringify(m))
await p.evaluate(()=>{location.hash='#/pos'}); await wait(800)
const m2 = await p.evaluate(()=>{
  const bill=document.querySelector('.bill').getBoundingClientRect()
  const head=document.querySelector('.sheet-head').getBoundingClientRect()
  return {ih:window.innerHeight, billTop:Math.round(bill.top), billBottom:Math.round(bill.bottom), headTop:Math.round(head.top)}
})
console.log('SHEET_COLLAPSED', JSON.stringify(m2))
await b.close()
