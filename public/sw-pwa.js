/* build 14 - 2026-12-18 */
const CACHE = 'iphonehome-erp-v14'
const CORE = ['./', './index.html', './manifest-v2.webmanifest', './icon-192-v2.png', './icon-512-v2.png']

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(CORE)).catch(() => {}).then(() => self.skipWaiting()))
})

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    const keys = await caches.keys()
    await Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))
    await self.clients.claim()
  })())
})

self.addEventListener('message', (e) => { if (e.data === 'SKIP_WAITING') self.skipWaiting() })

self.addEventListener('fetch', (e) => {
  const req = e.request
  if (req.method !== 'GET') return
  const url = new URL(req.url)
  if (url.origin !== location.origin) return

  if (req.mode === 'navigate') {
    e.respondWith((async () => {
      try {
        const fresh = await fetch(req, { cache: 'no-store' })
        const c = await caches.open(CACHE)
        c.put('./index.html', fresh.clone()).catch(() => {})
        return fresh
      } catch (err) {
        return (await caches.match('./index.html')) || Response.error()
      }
    })())
    return
  }

  e.respondWith((async () => {
    const hit = await caches.match(req)
    if (hit) {
      fetch(req).then((res) => { if (res.ok) caches.open(CACHE).then((c) => c.put(req, res.clone())) }).catch(() => {})
      return hit
    }
    try {
      const res = await fetch(req)
      if (res.ok) { const c = await caches.open(CACHE); c.put(req, res.clone()).catch(() => {}) }
      return res
    } catch (err) {
      return (await caches.match('./index.html')) || Response.error()
    }
  })())
})
