/* Loaded into the app's service worker (see workbox.importScripts in vite.config.ts).
   Shows น้องลูป's reminders sent by the push-due function, opens the item when tapped,
   and handles the buttons on the notification (Android Chrome shows at most 2; iPhone shows none,
   so "วันนี้ไม่ต้อง" is also in the app). */
const ACTIONS = { taken: 'หยิบแล้ว ✓', snooze: 'อีก 10 นาที' }
self.addEventListener('push', (event) => {
  let d = {}
  try { d = event.data ? event.data.json() : {} } catch (e) { d = { title: 'Looply Tap', body: event.data ? event.data.text() : '' } }
  const title = d.title || 'Looply Tap'
  const signed = d.api && d.sig && Array.isArray(d.items) && d.items.length
  event.waitUntil(self.registration.showNotification(title, {
    body: d.body || '',
    icon: '/icons/icon-192.png',
    badge: '/icons/icon-192.png',
    tag: d.tag || 'looply',
    renotify: true,
    requireInteraction: !!signed,
    vibrate: [120, 80, 120],
    actions: signed ? Object.entries(ACTIONS).map(([action, t]) => ({ action, title: t })) : [],
    data: { item: d.item || null, items: d.items || [], api: d.api || null, exp: d.exp || 0, sig: d.sig || null },
  }))
})

async function tellApp(msg) {
  const all = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
  for (const c of all) if (new URL(c.url).origin === self.location.origin) c.postMessage(msg)
  return all
}

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const d = event.notification.data || {}
  const act = event.action
  if (act && d.api && d.sig) {
    event.waitUntil((async () => {
      let ok = false
      try {
        const r = await fetch(d.api, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ act, items: d.items, exp: d.exp, sig: d.sig }) })
        ok = r.ok
      } catch (e) { /* offline: open the app instead */ }
      if (ok) { await tellApp({ type: 'refresh', act }); return }
      return self.clients.openWindow('/?item=' + encodeURIComponent(d.item || 'check'))
    })())
    return
  }
  // a push about a lost item opens the chat with whoever found it (the app falls back to the item page)
  const item = d.item && String(event.notification.tag || '').startsWith('lost-') ? 'lost:' + d.item : d.item
  const url = item ? '/?item=' + encodeURIComponent(item) : '/'
  event.waitUntil((async () => {
    const all = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
    for (const c of all) {
      if (new URL(c.url).origin === self.location.origin) {
        c.postMessage({ type: 'open-item', item })
        return c.focus()
      }
    }
    return self.clients.openWindow(url)
  })())
})
