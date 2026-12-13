/* Loaded into the app's service worker (see workbox.importScripts in vite.config.ts).
   Shows น้องลูป's reminders sent by the push-due function, and opens the item when tapped. */
self.addEventListener('push', (event) => {
  let d = {}
  try { d = event.data ? event.data.json() : {} } catch (e) { d = { title: 'Looply Tap', body: event.data ? event.data.text() : '' } }
  const title = d.title || 'Looply Tap'
  event.waitUntil(self.registration.showNotification(title, {
    body: d.body || '',
    icon: '/icons/icon-192.png',
    badge: '/icons/icon-192.png',
    tag: d.tag || 'looply',
    renotify: true,
    vibrate: [120, 80, 120],
    data: { item: d.item || null },
  }))
})
self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const item = event.notification.data && event.notification.data.item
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
