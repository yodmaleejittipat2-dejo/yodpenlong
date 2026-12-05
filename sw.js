// Offline cache (cache-first for app files) + web push notifications.
const C = 'ypl-v2';
self.addEventListener('install', e => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== C).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.open(C).then(async c => {
    const hit = await c.match(e.request);
    const net = fetch(e.request).then(r => { if (r.ok) c.put(e.request, r.clone()); return r; }).catch(() => hit);
    return hit || net;
  }));
});

// ---- push (sent by tools/send_push.mjs through Firebase Cloud Messaging, data-only) ----
self.addEventListener('push', e => {
  let p = {}; try { p = e.data.json(); } catch { }
  const d = p.data || p.notification || {};
  const n = { id: d.nid, type: d.type, title: d.title || 'สมาคมหยอดเป็นลง', body: d.body || '', link: d.link || '#inbox' };
  e.waitUntil((async () => {
    const wins = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const focused = wins.find(w => w.focused || w.visibilityState === 'visible');
    if (focused) { focused.postMessage({ type: 'push', n }); return; } // the open app plays "ตีแบดกัน" itself
    await self.registration.showNotification(n.title, {
      body: n.body, icon: './icons/icon-192.png', badge: './icons/icon-192.png', tag: n.id || undefined,
      data: { link: n.link }, vibrate: [120, 80, 120], renotify: true,
    });
  })());
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const link = e.notification.data?.link || '#inbox';
  e.waitUntil((async () => {
    const wins = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const base = self.registration.scope;
    for (const w of wins) { if (w.url.startsWith(base)) { await w.focus(); w.navigate(base + link).catch(() => { }); return; } }
    await self.clients.openWindow(base + link);
  })());
});
