// Service worker: menyimpan aplikasi dan gambar peta yang pernah dilihat supaya tetap tampil saat sinyal hilang.
// Naikkan angka versi setiap kali file aplikasi diubah.
const V = 'rute-jawa-v3', PETA = 'rute-jawa-peta';
const SHELL = ['./', 'index.html', 'manifest.webmanifest', 'leaflet/leaflet.js', 'leaflet/leaflet.css', 'icon-192.png', 'icon-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(V).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(k => Promise.all(k.filter(x => x !== V && x !== PETA).map(x => caches.delete(x))))
    .then(() => self.clients.claim()));
});

const trim = async c => {
  const k = await c.keys();
  if (k.length > 1500) for (const x of k.slice(0, k.length - 1200)) c.delete(x);
};

self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET') return;

  // Gambar peta: pakai simpanan dulu, unduh kalau belum ada.
  if (u.hostname.endsWith('tile.openstreetmap.org')) {
    e.respondWith(caches.open(PETA).then(async c => {
      const hit = await c.match(r);
      if (hit) return hit;
      const net = await fetch(r);
      if (net.ok) { c.put(r, net.clone()); trim(c); }
      return net;
    }));
    return;
  }

  // File aplikasi dan huruf: ambil versi terbaru, pakai simpanan kalau offline.
  if (u.origin === location.origin || u.hostname.startsWith('fonts.g')) {
    e.respondWith(fetch(r).then(net => {
      if (net.ok) { const cp = net.clone(); caches.open(V).then(c => c.put(r, cp)); }
      return net;
    }).catch(() => caches.match(r, { ignoreSearch: u.origin === location.origin })
      .then(hit => hit || Response.error())));
  }
});
