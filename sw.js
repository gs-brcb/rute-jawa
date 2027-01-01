// Service worker: menyimpan file aplikasi supaya tetap terbuka saat sinyal hilang.
// Naikkan angka versi setiap kali file aplikasi diubah.
const V = 'kawan-jalan-v10';
const SHELL = ['./', 'index.html', 'app.js', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png',
  'data/tol.json', 'data/kendaraan.json', 'leaflet/leaflet.js', 'leaflet/leaflet.css'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(V).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

// Hapus simpanan versi lama aplikasi ini saja. Gambar peta pemilih tempat tidak disimpan.
// Simpanan aplikasi lain di alamat yang sama tidak disentuh.
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(k => Promise.all(k.filter(x => x !== V && /^(rute-jawa-|kawan-jalan-)/.test(x)).map(x => caches.delete(x))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET') return;

  // File aplikasi dan huruf: ambil versi terbaru, pakai simpanan kalau offline.
  if ((u.origin === location.origin && u.pathname.startsWith(new URL('./', location).pathname)) || u.hostname.startsWith('fonts.g')) {
    e.respondWith(fetch(r).then(net => {
      if (net.ok) { const cp = net.clone(); caches.open(V).then(c => c.put(r, cp)); }
      return net;
    }).catch(() => caches.match(r, { ignoreSearch: u.origin === location.origin })
      .then(hit => hit || Response.error())));
  }
});
