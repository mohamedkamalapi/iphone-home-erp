import puppeteer from 'puppeteer-core'
const b = await puppeteer.launch({ executablePath:'/usr/bin/google-chrome', headless:'new', args:['--no-sandbox','--disable-dev-shm-usage'] })
const p = await b.newPage(); await p.setCacheEnabled(false)
const errs=[]; p.on('pageerror',e=>errs.push(e.message)); p.on('console',m=>{if(m.type()==='error')errs.push(m.text().slice(0,100))})
const wait=ms=>new Promise(r=>setTimeout(r,ms))
await p.setViewport({width:1440,height:900})
await p.goto('https://mohamedkamalapi.github.io/iphone-home-erp/',{waitUntil:'networkidle0'}); await wait(800)
await p.evaluate(()=>document.querySelectorAll('.demo button')[0].click()); await wait(250)
await p.evaluate(()=>document.querySelector('button[type=submit]').click()); await wait(4000)
const info = await p.evaluate(()=>({
  icons: Array.from(document.querySelectorAll('link[rel*=icon]')).map(l=>l.getAttribute('href')),
  apple: Array.from(document.querySelectorAll('link[rel=apple-touch-icon]')).map(l=>l.getAttribute('href')),
  manifest: document.querySelector('link[rel=manifest]')?.getAttribute('href'),
  h1: document.querySelector('.main h1')?.textContent
}))
console.log(JSON.stringify(info), 'ERRS', JSON.stringify(errs.slice(0,4)))
await b.close()
