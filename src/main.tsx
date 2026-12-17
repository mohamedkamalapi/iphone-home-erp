import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import './styles.css'

ReactDOM.createRoot(document.getElementById('root')!).render(<App />)

// PWA: drop any older service worker, then register the current one.
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
  window.addEventListener('load', async () => {
    try {
      const regs = await navigator.serviceWorker.getRegistrations()
      for (const r of regs) {
        const url = (r.active && r.active.scriptURL) || (r.waiting && r.waiting.scriptURL) || (r.installing && r.installing.scriptURL) || ''
        if (url.indexOf('sw-pwa.js') === -1) await r.unregister()
      }
      const reg = await navigator.serviceWorker.register(new URL('sw-pwa.js?v=6', document.baseURI).href, { updateViaCache: 'none' })
      reg.update().catch(() => {})
    } catch (e) {
      console.warn('sw registration failed', e)
    }
  })
}
