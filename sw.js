/* self-destructing service worker: removes every old cache + registration, then unregisters itself */
self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    const keys = await caches.keys()
    await Promise.all(keys.map((k) => caches.delete(k)))
    await self.clients.claim()
    const clients = await self.clients.matchAll({ includeUncontrolled: true, type: 'window' })
    clients.forEach((c) => { try { c.postMessage({ type: 'SW_RESET' }) } catch (err) {} })
    await self.registration.unregister()
  })())
})
self.addEventListener('fetch', () => { /* pass everything through to the network */ })
