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

Di dalam skrip `index.html`: `PL` daftar kota, `RA` rest area per arah (`1` ke timur, `-1` ke Jakarta), `R` garis cadangan kasar, `build()` menyusun jadwal, `tick()` memperbarui tampilan mode mengemudi, `loadRoute()` mengambil garis rute, `loadNews()` mengambil berita.

## Keadaan sekarang (1 Januari 2027)

Sudah terbukti di HP pemilik (Android, Chrome, dipasang ke layar utama):

- Peta OpenStreetMap tampil, garis rute tampil, titik posisi GPS terbaca, panel berita tampil.

Belum terbukti di HP:

- Layar berputar sendiri ke landscape. Pada percobaan pertama HP tidak berputar, jadi aplikasi memutar tampilannya dengan CSS (`#drive.rot`). Dalam keadaan itu peta tidak bisa digeser dengan jari. Menu punya tombol "Layar penuh dan landscape" yang melaporkan hasil `requestFullscreen` dan `screen.orientation.lock`; baca laporan itu dulu sebelum menebak penyebabnya.
- Layar tetap menyala (`navigator.wakeLock`).
- Garis rute dari server OSRM benar-benar mengikuti jalan tol, bukan jalan biasa.
- Layanan berita Apps Script dan RSS Google News. Pemilik belum memasangnya.
- Perbaikan tampilan panel sempit (commit kedua) baru diuji di simulasi.

## Yang diminta pemilik berikutnya: mode pendamping

Pemilik ingin memakai dua aplikasi berdampingan: Google Maps untuk navigasi, PWA ini untuk informasi. PWA tidak perlu peta di mode itu. Isinya, berdasarkan posisi sekarang dan beberapa km ke depan:

1. Berita di ruas depan. Sumbernya sudah ada (`loadNews()`), tinggal disaring menurut posisi.
2. Cuaca di posisi sekarang dan di sekitar 25, 50, dan 100 km ke depan, pada jam mobil diperkirakan lewat di sana. Rencana sumber: Open-Meteo (gratis untuk pemakaian nonkomersial, tanpa kunci API, wajib mencantumkan sumber).
3. Kecepatan lalu lintas di beberapa titik ke depan. Rencana sumber: TomTom Traffic, aktif hanya kalau pemilik menempel kunci API di pengaturan. Tanpa kunci, bagian ini disembunyikan.
4. Rest area berikutnya, sisa jarak, dan perkiraan tiba (sudah ada di `tick()`).

Syarat: PWA harus tetap terlihat di layar (layar terpisah Android), karena GPS di browser berhenti saat aplikasi tertutup penuh.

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
python3 uji/uji.py
```

Uji itu menjalankan server lokal, memalsukan GPS, server rute, dan layanan berita, lalu mencetak isi layar di beberapa titik rute. Gambar peta diblokir di uji, jadi peta kosong di tangkapan layarnya.

Di HP lewat `adb` (USB debugging harus menyala dan sudah diizinkan di HP):

```
adb devices
adb exec-out screencap -p > layar.png
adb shell input tap X Y
adb shell am start -a android.intent.action.VIEW -d "https://gs-brcb.github.io/rute-jawa/"
adb forward tcp:9222 localabstract:chrome_devtools_remote
```

Setelah perintah terakhir, `http://localhost:9222/json` di komputer menampilkan tab Chrome di HP, dan pesan galat PWA bisa dibaca lewat protokol DevTools.

Minta izin pemilik sebelum mengetuk apa pun di luar PWA ini. HP itu HP pribadi.
