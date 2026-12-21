/* Service worker: aset statis cache-dulu + segarkan di latar; navigasi jaringan-dulu (cadangan offline). API GAS & config.js tidak pernah di-cache. Naikkan V tiap rilis. */
var V = 'amt-1.6.0';
self.addEventListener('install', function () { self.skipWaiting(); });
self.addEventListener('activate', function (e) { e.waitUntil(caches.keys().then(function (k) { return Promise.all(k.filter(function (x) { return x !== V; }).map(function (x) { return caches.delete(x); })); }).then(function () { return self.clients.claim(); })); });
self.addEventListener('fetch', function (e) {
  var r = e.request, u = new URL(r.url);
  if (r.method !== 'GET' || u.origin !== location.origin || /config\.js$/.test(u.pathname)) return;
  var simpan = function (x) { if (x && x.ok) { var c = x.clone(); caches.open(V).then(function (h) { h.put(r, c); }); } return x; };
  if (r.mode === 'navigate') { e.respondWith(fetch(r).then(simpan).catch(function () { return caches.match(r).then(function (h) { return h || caches.match('index.html'); }); })); return; }
  e.respondWith(caches.match(r).then(function (h) { var n = fetch(r).then(simpan).catch(function () { return h; }); return h || n; }));
});
