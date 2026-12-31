// Service worker mínimo: permite instalar o Santuário como aplicativo.
// NÃO guarda HTML/JS em cache: index velho apontava pra bundle apagado
// e o jogo travava na tela de loading. Rede sempre; limpa caches antigos.
self.addEventListener('install', (e) => {
  e.waitUntil(self.skipWaiting());
});
self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((ks) => Promise.all(ks.map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
      .then(() => self.clients.matchAll({ type: 'window' }))
      .then((cs) => cs.forEach((c) => { try { c.navigate(c.url); } catch (_) {} }))
  );
});
self.addEventListener('fetch', () => {
  // Sem cache: tudo vem da rede (jogo em tempo real).
});
