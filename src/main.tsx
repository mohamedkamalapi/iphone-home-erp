import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import { captureInstallPrompt } from './lib/install'
import './styles.css'

captureInstallPrompt()
ReactDOM.createRoot(document.getElementById('root')!).render(<App />)

// PWA: drop any older service worker, then register the current one.
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
  window.addEventListener('load', async () => {
    const hadController = !!navigator.serviceWorker.controller
    try {
      const regs = await navigator.serviceWorker.getRegistrations()
      for (const r of regs) {
        const url = (r.active && r.active.scriptURL) || (r.waiting && r.waiting.scriptURL) || (r.installing && r.installing.scriptURL) || ''
        if (url.indexOf('sw-pwa.js') === -1) await r.unregister()
      }
      const reg = await navigator.serviceWorker.register(new URL('sw-pwa.js?v=17', document.baseURI).href, { updateViaCache: 'none' })
      reg.update().catch(() => {})
      const activate = (w: ServiceWorker | null) => { if (w) w.postMessage('SKIP_WAITING') }
      activate(reg.waiting)
      reg.addEventListener('updatefound', () => {
        const nw = reg.installing
        if (nw) nw.addEventListener('statechange', () => { if (nw.state === 'installed') activate(nw) })
      })
      let reloaded = false
      if (!hadController) return
      navigator.serviceWorker.addEventListener('controllerchange', () => {
        if (reloaded) return
        reloaded = true
        if (sessionStorage.getItem('ih-erp-reloaded') !== '1') {
          sessionStorage.setItem('ih-erp-reloaded', '1')
          location.reload()
        }
      })
    } catch (e) {
      console.warn('sw registration failed', e)
    }
  })
}
