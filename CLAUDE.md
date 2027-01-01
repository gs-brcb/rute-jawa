# Catatan untuk Claude

Balas pemilik proyek dalam Bahasa Indonesia. Teks di aplikasi juga Bahasa Indonesia.

## Apa ini

PWA "Rute Trans Jawa": pendamping perjalanan mobil lewat tol Jakarta–Cirebon–Semarang–Solo–Yogyakarta, dua arah. Proyek pribadi, satu pemakai. Terbit lewat GitHub Pages dari branch `main`:
<https://gs-brcb.github.io/rute-jawa/>

Push ke `main` langsung mengubah aplikasi yang terpasang di HP. Jangan push tanpa diminta.

## Struktur

- `index.html`: seluruh aplikasi (HTML, CSS, dan skrip dalam satu file, tanpa langkah build).
- `sw.js`: service worker. Naikkan versi `rute-jawa-vN` di baris atas setiap kali file aplikasi berubah.
- `manifest.webmanifest`, `icon-*.png`: supaya bisa dipasang.
- `leaflet/`: Leaflet 1.9.4, disalin apa adanya. Jangan diubah.
- `berita/Code.gs`: layanan berita Google Apps Script, dipasang terpisah oleh pemilik. Tidak ikut terbit sebagai bagian aplikasi.
- `uji/uji.py`: uji otomatis dengan Playwright dan GPS tiruan.

Di dalam skrip `index.html`: `PL` daftar kota, `RA` rest area per arah (`1` ke timur, `-1` ke Jakarta), `R` garis cadangan kasar, `build()` menyusun jadwal, `tick()` memperbarui tampilan mode mengemudi, `loadRoute()` mengambil garis rute, `loadNews()` mengambil berita, `side()` mengisi mode pendamping.

## Keadaan sekarang (1 Januari 2027, sore)

Terbukti di HP pemilik (Android, Chrome, dipasang ke layar utama), versi `rute-jawa-v2` yang terbit:

- Peta OpenStreetMap tampil, garis rute tampil, titik posisi GPS terbaca, panel berita tampil.
- Layar penuh dan landscape: HP berputar sendiri (`screen.orientation.lock` berhasil, walau putar-otomatis HP mati). Menu melaporkan "Layar penuh aktif. Landscape terkunci." Putaran CSS (`#drive.rot`) tidak terpakai.
- Layar tetap menyala: HP didiamkan 2,5 menit dengan batas mati layar 2 menit, layar tetap hidup.

Ditemukan salah di HP, sudah diperbaiki di kode tetapi belum terbit (belum di-push) dan belum diuji di HP:

- Garis rute OSRM keluar tol di Pejagan lalu lewat Purwokerto–Kebumen (523 km). Sekarang `loadRoute()` memakai rest area sebagai titik lewat; hasilnya 560 km dan lewat Pemalang, Semarang, Salatiga. Simpanan di HP pindah ke kunci `rute2-…`, simpanan lama dihapus.
- Panel berita paling sempit (pembatas 75%) mendorong tombol keluar layar kalau teks beritanya panjang. Sebabnya baris grid `#drive` ikut tinggi isi; sekarang `grid-template-rows:minmax(0,1fr)`.
- Posisi jauh dari rute (lebih dari 30 km) dulu tampil seolah 550 m dari tujuan. Sekarang diperlakukan seperti belum ada GPS.

Orientasi (sudah dibuat, belum terbit saat catatan ini ditulis):

- Centang menu "Kunci layar ke landscape" (`S.rot`, bawaan menyala) menentukan `lockO()`: menyala berarti `screen.orientation.lock('landscape')` dengan putaran CSS sebagai cadangan; mati berarti kunci dilepas dan layar ikut posisi HP.
- Tanpa kunci dan saat HP tegak, mode peta + berita memakai kelas `#drive.port`: peta di atas, berita di bawah, pembatas digeser naik-turun. Terbukti di HP lewat salinan lokal (`adb reverse` ke server lokal, dibuka di tab Chrome).
- Kunci landscape dilepas saat layar penuh berakhir (`fullscreenchange`), karena di Chrome HP kunci sempat tertahan setelah layar penuh ditutup dialog izin.
- Belum terbukti: layar benar-benar berputar saat HP diputar. Putar-otomatis HP mati, dan `settings put` ditolak HP (WRITE_SETTINGS), jadi harus dicoba pemilik dengan memutar HP.

Belum terbukti:

- Layanan berita Apps Script dan RSS Google News. Pemilik belum memasangnya.
- Lalu lintas TomTom dengan kunci asli. Baru diuji dengan jawaban tiruan.

## Mode pendamping (sudah dibuat, belum terbit)

Untuk dua aplikasi berdampingan: Google Maps untuk navigasi, PWA ini untuk informasi, tanpa peta. Masuk lewat tombol "Mode pendamping" di halaman awal atau "Tampilan: pendamping" di menu (`S.mode==='side'`, elemen `#side`). Mode ini tidak meminta layar penuh, tidak mengunci landscape, dan tidak memutar tampilan, supaya bisa dipakai di layar terpisah Android.

- `side()` dipanggil di akhir `tick()`; menyalin teks perhentian berikutnya dari HUD, lalu mengisi cuaca, lalu lintas, berita, dan daftar perhentian.
- Cuaca: `loadWx()` ke Open-Meteo untuk titik `CUACA_KM` di depan, satu permintaan untuk semua titik, diambil lagi tiap 30 menit atau 10 km. Nilai yang ditampilkan adalah jam perkiraan lewat (`eta()`, termasuk istirahat terjadwal). Koordinat dibulatkan dua desimal.
- Lalu lintas: `loadTf()` ke TomTom Flow Segment Data untuk titik `LALIN_KM`, hanya kalau `S.tt` terisi dan garis rute sesuai jalan. Diambil lagi tiap 5 menit atau 5 km. Paket gratis 20.000 permintaan per bulan.
- Berita: `ahead()` menyaring 100 km ke depan menurut kilometer tol.
- Sudah diuji di komputer dengan `uji/uji.py` (jawaban tiruan) dan sekali dengan server OSRM dan Open-Meteo asli. Belum diuji di HP dan belum diuji di layar terpisah sungguhan.

GPS di browser berhenti saat aplikasi tertutup penuh, jadi PWA harus tetap terlihat.

## Batasan yang disengaja

- Tidak ada panduan belok. Tombol "Navigasi Google Maps" membuka Google Maps ke perhentian berikutnya.
- Peta menghadap utara. Leaflet tidak bisa memutar peta.
- Pilihan lokasi hanya lima kota di `PL`. Tarif tol lewat Solo belum didata (`toll:null`).
- Tarif tol, harga BBM, dan info rest area dicek 1 Januari 2027. Jangan mengubah angka tanpa sumber.

## Aturan pemakaian sumber luar

- `tile.openstreetmap.org`: hanya pemakaian ringan, atribusi wajib tampil, jangan mengunduh peta secara massal atau membuat fitur "unduh peta offline" dari server ini.
- `router.project-osrm.org`: server demo. Garis rute diunduh sekali per pasangan kota lalu disimpan di `localStorage`. Jangan memanggilnya berulang.
- Kunci API apa pun tidak boleh ditulis di kode, karena repositori ini publik. Simpan di `localStorage` lewat kolom pengaturan.

## Menguji

Di komputer:

```
pip install playwright && playwright install chromium
python3 uji/uji.py        # di Windows: python uji\uji.py
```

Uji itu menjalankan server lokal, memalsukan GPS, server rute, layanan berita, cuaca, dan lalu lintas, lalu mencetak isi layar di beberapa titik rute. Gambar peta diblokir di uji, jadi peta kosong di tangkapan layarnya.

Di HP lewat `adb` (USB debugging harus menyala dan sudah diizinkan di HP):

```
adb devices
adb exec-out screencap -p > layar.png
adb shell input tap X Y
adb shell am start -a android.intent.action.VIEW -d "https://gs-brcb.github.io/rute-jawa/"
adb forward tcp:9222 localabstract:chrome_devtools_remote
```

Di HP ini (Xiaomi) `adb shell input tap` ditolak selama "USB debugging (Security settings)" di Opsi Pengembang mati. Ketukan di dalam halaman PWA bisa dikirim lewat protokol DevTools (`Input.dispatchTouchEvent`).

Setelah perintah `adb forward`, `http://localhost:9222/json` di komputer menampilkan tab Chrome di HP, dan pesan galat PWA bisa dibaca lewat protokol DevTools.

Minta izin pemilik sebelum mengetuk apa pun di luar PWA ini. HP itu HP pribadi.
