/**
 * Layanan berita untuk aplikasi Kawan Jalan.
 * Mengambil judul berita terbaru per ruas tol dari RSS Google News,
 * lalu mengembalikannya sebagai JSON yang bisa dibaca aplikasi.
 *
 * Cara pasang: lihat README.md bagian "Berita langsung".
 */

// [nama ruas, kata kunci pencarian]
// Nama ruas dicocokkan aplikasi dengan nama ruas di data/tol.json: semua kata (4 huruf ke atas) harus ada di nama ruas itu.
// Hapus baris ruas yang tidak pernah Anda lewati supaya layanan lebih cepat.
const RUAS = [
  ['Jakarta–Cikampek', 'tol "jakarta cikampek" OR japek OR "layang mbz"'],
  ['Cipali', 'tol cipali'],
  ['Palikanci', 'tol palikanci OR "palimanan kanci"'],
  ['Kanci–Pejagan', 'tol "kanci pejagan"'],
  ['Pejagan–Pemalang', 'tol "pejagan pemalang"'],
  ['Pemalang–Batang', 'tol "pemalang batang"'],
  ['Batang–Semarang', 'tol "batang semarang" OR kalikangkung'],
  ['Semarang–Solo', 'tol "semarang solo"'],
  ['Solo–Yogyakarta', 'tol "jogja solo" OR "solo jogja" OR "solo yogyakarta"'],
  ['Solo–Ngawi', 'tol "solo ngawi"'],
  ['Ngawi–Kertosono', 'tol "ngawi kertosono"'],
  ['Kertosono–Mojokerto', 'tol "kertosono mojokerto" OR "jombang mojokerto"'],
  ['Surabaya–Mojokerto', 'tol "surabaya mojokerto" OR sumo'],
  ['Surabaya–Gempol', 'tol "surabaya gempol" OR "tol porong"'],
  ['Pandaan–Malang', 'tol "pandaan malang"'],
  ['Pasuruan–Probolinggo', 'tol "pasuruan probolinggo" OR "gempol pasuruan"'],
  ['Cipularang', 'tol cipularang'],
  ['Padaleunyi', 'tol padaleunyi OR purbaleunyi'],
  ['Cisumdawu', 'tol cisumdawu'],
  ['Jagorawi', 'tol jagorawi'],
  ['Bocimi', 'tol bocimi'],
  ['JORR', 'tol jorr OR "lingkar luar jakarta"'],
  ['Dalam Kota', 'tol "dalam kota" jakarta'],
  ['Jakarta–Tangerang', 'tol "jakarta tangerang"'],
  ['Tangerang–Merak', 'tol "tangerang merak"'],
  ['Trans Jawa', 'tol "trans jawa" contraflow OR "one way" OR macet OR kecelakaan']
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
