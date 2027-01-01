/**
 * Layanan berita untuk aplikasi Rute Trans Jawa.
 * Mengambil judul berita terbaru per ruas tol dari RSS Google News,
 * lalu mengembalikannya sebagai JSON yang bisa dibaca aplikasi.
 *
 * Cara pasang: lihat README.md bagian "Berita langsung".
 */

// [nama ruas, kata kunci pencarian, km awal, km akhir]
const RUAS = [
  ['Jakarta–Cikampek', 'tol "jakarta cikampek"', 0, 72],
  ['Cipali', 'tol cipali', 72, 188],
  ['Palikanci–Pejagan', 'tol palikanci OR "kanci pejagan"', 188, 248],
  ['Pejagan–Pemalang', 'tol "pejagan pemalang"', 248, 312],
  ['Pemalang–Batang', 'tol "pemalang batang"', 312, 345],
  ['Batang–Semarang', 'tol "batang semarang"', 345, 420],
  ['Semarang–Solo', 'tol "semarang solo"', 420, 495],
  ['Solo–Jogja', 'tol "jogja solo" OR "solo jogja"', 495, 570],
  ['Trans Jawa', 'tol "trans jawa" contraflow OR "one way" OR macet OR kecelakaan', 0, 570]
];
const UMUR = '1d';        // seberapa baru: 1d = 24 jam terakhir
const PER_RUAS = 8;       // maksimal berita per ruas
const SIMPAN_DETIK = 300; // hasil disimpan 5 menit supaya tidak membebani Google News

function doGet() {
  const cache = CacheService.getScriptCache();
  const hit = cache.get('berita');
  if (hit) return keluar(hit);

  const res = UrlFetchApp.fetchAll(RUAS.map(function (r) {
    return {
      url: 'https://news.google.com/rss/search?q=' + encodeURIComponent(r[1] + ' when:' + UMUR) + '&hl=id&gl=ID&ceid=ID:id',
      muteHttpExceptions: true
    };
  }));

  const items = [], sudah = {};
  res.forEach(function (r, i) {
    if (r.getResponseCode() !== 200) return;
    var ch;
    try { ch = XmlService.parse(r.getContentText()).getRootElement().getChild('channel'); } catch (e) { return; }
    if (!ch) return;
    ch.getChildren('item').slice(0, PER_RUAS).forEach(function (it) {
      const url = it.getChildText('link');
      if (!url || sudah[url]) return;
      sudah[url] = 1;
      const src = it.getChild('source');
      const sumber = src ? src.getText() : '';
      var judul = it.getChildText('title') || '';
      // Google News menulis "Judul - Nama Media"; nama medianya sudah ada di kolom sumber.
      if (sumber && judul.slice(-sumber.length - 3) === ' - ' + sumber) judul = judul.slice(0, -sumber.length - 3);
      const t = new Date(it.getChildText('pubDate'));
      items.push({
        ruas: RUAS[i][0], a: RUAS[i][2], b: RUAS[i][3],
        judul: judul, sumber: sumber,
        waktu: isNaN(t) ? '' : t.toISOString(),
        url: url
      });
    });
  });

  items.sort(function (x, y) { return x.waktu < y.waktu ? 1 : -1; });
  const json = JSON.stringify({ dicek: new Date().toISOString(), items: items.slice(0, 40) });
  try { cache.put('berita', json, SIMPAN_DETIK); } catch (e) {}
  return keluar(json);
}

function keluar(json) {
  return ContentService.createTextOutput(json).setMimeType(ContentService.MimeType.JSON);
}

// Jalankan fungsi ini dari editor untuk mencoba tanpa membuka aplikasi.
function coba() {
  Logger.log(doGet().getContent().slice(0, 1500));
}
