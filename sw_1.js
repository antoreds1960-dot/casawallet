/* CasaWallet — service worker
   - Offline: l'app si apre anche senza rete.
   - Aggiornamenti: la pagina viene sempre cercata prima in rete; la copia salvata serve solo se non c'è connessione.
   - Notifiche: un tocco sulla notifica riporta in primo piano l'app. */
const VERSIONE_CACHE = 'casawallet-v2';
const FILE_BASE = ['./', './index.html', './manifest.json', './icon-192.png', './icon-512.png'];

self.addEventListener('install', function (e) {
  e.waitUntil(
    caches.open(VERSIONE_CACHE)
      .then(function (c) { return c.addAll(FILE_BASE); })
      .then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (e) {
  e.waitUntil(
    caches.keys()
      .then(function (chiavi) { return Promise.all(chiavi.filter(function (k) { return k !== VERSIONE_CACHE; }).map(function (k) { return caches.delete(k); })); })
      .then(function () { return self.clients.claim(); })
  );
});

self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') return;
  var url = new URL(req.url);
  if (url.origin !== self.location.origin) return;     // solo file del proprio sito
  if (req.cache === 'no-store') return;                // es. controllo versione: va sempre in rete

  if (req.mode === 'navigate') {
    // La pagina: rete per prima (così gli aggiornamenti arrivano), copia salvata se offline
    e.respondWith(
      fetch(req).then(function (res) {
        if (res && res.ok && !url.search) { var copia = res.clone(); caches.open(VERSIONE_CACHE).then(function (c) { c.put('./index.html', copia); }); }
        return res;
      }).catch(function () {
        return caches.match('./index.html').then(function (r) { return r || caches.match('./'); });
      })
    );
    return;
  }
  // Icone, manifest: copia salvata per prima
  e.respondWith(
    caches.match(req).then(function (r) {
      return r || fetch(req).then(function (res) {
        if (res && res.ok && !url.search) { var copia = res.clone(); caches.open(VERSIONE_CACHE).then(function (c) { c.put(req, copia); }); }
        return res;
      });
    })
  );
});

self.addEventListener('notificationclick', function (e) {
  e.notification.close();
  e.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (lista) {
      for (var i = 0; i < lista.length; i++) { if ('focus' in lista[i]) return lista[i].focus(); }
      return self.clients.openWindow('./');
    })
  );
});
