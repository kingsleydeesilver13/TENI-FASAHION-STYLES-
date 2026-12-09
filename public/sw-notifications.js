/* eslint-disable no-restricted-globals */
// Teni Fashion Styles (TFS) lightweight background notification service worker module

const TFS_META_CACHE = 'tfs-notif-meta-v1';
const TFS_LAST_SEEN_KEY = '/__tfs_last_seen_notif__';

async function getLastSeenNotificationId() {
  try {
    const cache = await caches.open(TFS_META_CACHE);
    const res = await cache.match(TFS_LAST_SEEN_KEY);
    if (!res) return null;
    return (await res.text()).trim() || null;
  } catch {
    return null;
  }
}

async function setLastSeenNotificationId(id) {
  if (!id) return;
  try {
    const cache = await caches.open(TFS_META_CACHE);
    await cache.put(
      TFS_LAST_SEEN_KEY,
      new Response(String(id), { headers: { 'Content-Type': 'text/plain' } })
    );
  } catch {
    // Ignore cache write failures
  }
}

async function displayTfsNotification(payload) {
  if (!payload || !payload.title) return;
  const title = String(payload.title).slice(0, 100);
  const body = String(payload.body || 'Tap to view the latest from Teni Fashion Styles.').slice(0, 260);
  const url = typeof payload.url === 'string' && payload.url.startsWith('/') ? payload.url : '/#shop';
  const tag = payload.id ? `tfs-${payload.id}` : 'tfs-drop-alert';

  if (payload.id) {
    await setLastSeenNotificationId(payload.id);
  }

  return self.registration.showNotification(title, {
    body,
    icon: '/pwa-192x192.png',
    badge: '/pwa-192x192.png',
    tag,
    renotify: true,
    vibrate: [120, 60, 120],
    data: { url, id: payload.id || null },
  });
}

async function checkLatestServerNotification() {
  try {
    const res = await fetch('/api/notifications/latest', { cache: 'no-store' });
    if (!res.ok) return;
    const data = await res.json();
    const latest = data && data.notification;
    if (!latest || !latest.id) return;

    const lastSeen = await getLastSeenNotificationId();
    if (lastSeen === latest.id) return;

    await displayTfsNotification(latest);
  } catch {
    // Offline or transient network error; try again on next background sync
  }
}

self.addEventListener('push', (event) => {
  let payload = null;
  try {
    payload = event.data ? event.data.json() : null;
  } catch {
    payload = event.data ? { title: 'Teni Fashion Styles', body: event.data.text() } : null;
  }
  event.waitUntil(
    payload ? displayTfsNotification(payload) : checkLatestServerNotification()
  );
});

self.addEventListener('periodicsync', (event) => {
  if (event.tag === 'tfs-drop-sync') {
    event.waitUntil(checkLatestServerNotification());
  }
});

self.addEventListener('sync', (event) => {
  if (event.tag === 'tfs-drop-sync') {
    event.waitUntil(checkLatestServerNotification());
  }
});

self.addEventListener('message', (event) => {
  const msg = event.data || {};
  if (msg.type === 'SHOW_NOTIFICATION' && msg.notification) {
    event.waitUntil(displayTfsNotification(msg.notification));
  } else if (msg.type === 'CHECK_NOTIFICATIONS') {
    event.waitUntil(checkLatestServerNotification());
  } else if (msg.type === 'MARK_SEEN' && msg.id) {
    event.waitUntil(setLastSeenNotificationId(msg.id));
  }
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const targetUrl = (event.notification.data && event.notification.data.url) || '/#shop';

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if ('focus' in client) {
          client.focus();
          if ('navigate' in client) {
            return client.navigate(targetUrl).catch(() => client);
          }
          return client;
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl);
      }
      return undefined;
    })
  );
});
