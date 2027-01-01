// Service worker do Santuário: permite instalar como aplicativo e
// guarda em cache SÓ os arquivos de /assets/ (nome com hash, imutável:
// index-XXXX.js/css). HTML e o resto vêm sempre da rede — index velho
// apontando pra bundle apagado travava o jogo na tela de loading.
// Sem isso, o bundle (~11 MB) rebaixava a cada abertura no celular.
const ASSET_CACHE = 'santuario-assets-v1';
self.addEventListener('install', (e) => {
  e.waitUntil(self.skipWaiting());
});
self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((ks) => Promise.all(ks.filter((k) => k !== ASSET_CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
      .then(() => self.clients.matchAll({ type: 'window' }))
      .then((cs) => cs.forEach((c) => { try { c.navigate(c.url); } catch (_) {} }))
  );
});
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== self.location.origin || !url.pathname.startsWith('/assets/')) {
    return; // rede, sem cache (jogo em tempo real)
  }
  e.respondWith(
    caches.open(ASSET_CACHE).then((cache) =>
      cache.match(e.request).then((hit) => {
        if (hit) return hit;
        return fetch(e.request).then((res) => {
          if (res.ok) cache.put(e.request, res.clone());
          return res;
        });
      })
    )
  );
});

// Toque na notificação: volta/foca a sala (ou abre se não houver aba).
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const target = new URL(e.notification.data?.url || '/', self.location.origin).href;
  e.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clients) => {
      for (const client of clients) {
        if (new URL(client.url).origin === self.location.origin) {
          if (client.url !== target && 'navigate' in client) client.navigate(target).catch(() => {});
          return client.focus();
        }
      }
      return self.clients.openWindow(target);
    })
  );
});
