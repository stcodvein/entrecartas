/* Service Worker — Entre Cartas */

const CACHE_NAME = 'entre-cartas-v1';
const STATIC_ASSETS = [
  './',
  './index.html',
  './manifest.json'
];

// Instalação e cache básico da estrutura
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(STATIC_ASSETS))
  );
  self.skipWaiting();
});

// Limpeza de caches antigos
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      )
    )
  );
  self.clients.claim();
});

// Estratégia Network-First para manter cartas sempre atualizadas
self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;

  // Não interceptar chamadas de API ou imagens privadas do Supabase
  if (event.request.url.includes('supabase.co')) return;

  event.respondWith(
    fetch(event.request)
      .then((response) => {
        const clone = response.clone();
        caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone));
        return response;
      })
      .catch(() => caches.match(event.request))
  );
});

// Recebimento de notificação Web Push em segundo plano
self.addEventListener('push', (event) => {
  let payload = {
    title: 'Entre Cartas',
    body: 'Entre Cartas — Uma nova carta chegou para você.',
    url: './index.html'
  };

  if (event.data) {
    try {
      const data = event.data.json();
      payload.title = data.title || payload.title;
      payload.body = data.body || payload.body;
      payload.url = data.url || payload.url;
    } catch (_) {
      payload.body = event.data.text() || payload.body;
    }
  }

  const options = {
    body: payload.body,
    tag: 'entre-cartas-nova-correspondencia',
    renotify: true,
    vibrate: [120, 60, 120],
    data: { url: payload.url }
  };

  event.waitUntil(
    self.registration.showNotification(payload.title, options)
  );
});

// Abrir ou focar o site ao tocar na notificação no celular
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const targetUrl = new URL(event.notification.data?.url || './index.html', self.location.origin).href;

  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windowClients) => {
      for (const client of windowClients) {
        if (client.url.startsWith(self.location.origin) && 'focus' in client) {
          return client.focus();
        }
      }
      if (clients.openWindow) {
        return clients.openWindow(targetUrl);
      }
    })
  );
});
