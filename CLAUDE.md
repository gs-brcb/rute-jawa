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

## Keadaan sekarang (1 Januari 2027, malam)

Yang terbit: `rute-jawa-v6`. Yang terakhir diuji di HP pemilik (Android 16, Xiaomi, Chrome, dipasang ke layar utama): `rute-jawa-v5`.

Terbukti di HP:

- Peta OpenStreetMap, titik posisi GPS, dan panel berita tampil.
- Garis rute mengikuti tol: 560 km lewat rest area KM 166A, KM 379A Batang, dan KM 456A Salatiga. `loadRoute()` memakai rest area sebagai titik lewat; tanpa itu OSRM keluar tol di Pejagan dan lewat Purwokerto (523 km). Simpanan rute di HP memakai kunci `rute2-…`.
- Layar penuh dan kunci landscape lewat "Mulai berkendara" (`screen.orientation.lock` berhasil walau putar-otomatis HP mati).
- Layar tetap menyala: HP didiamkan 2,5 menit dengan batas mati layar 2 menit, layar tetap hidup.
- Kunci landscape dimatikan lewat centang menu "Kunci layar ke landscape" (`S.rot`, `lockO()`): layar ikut posisi HP. Miring: peta kiri, berita kanan. Tegak: kelas `#drive.port`, peta di atas, berita di bawah. Perlu putar-otomatis HP menyala.
- Mode pendamping di layar terpisah dengan Google Maps yang sedang bernavigasi: jendela PWA 384×367, tampilan ringkas menampilkan empat kartu cuaca Open-Meteo sekaligus.

Belum terbukti:

- Lalu lintas TomTom dengan kunci asli. Baru diuji dengan jawaban tiruan. Pemilik belum mengisi kunci.
- Layanan berita Apps Script dan RSS Google News. Pemilik belum memasangnya.
- Perjalanan sungguhan. Yang sudah ada baru simulasi posisi tiruan (lihat di bawah).

Simulasi berkendara di HP (1 Januari 2027 malam): posisi tiruan digerakkan 6 km di Tol Cipali menuju rest area KM 166A dengan 100 km/jam, Google Maps bernavigasi di separuh layar, PWA mode pendamping di separuh lainnya. PWA dan Maps menunjukkan kecepatan dan sisa jarak yang sama (98–100 km/j, 4,7 km), jam tiba PWA tepat, dan saat tiba PWA berganti ke "Istirahat. Berikutnya KM 379A Batang". Layar terpisah miring (kiri-kanan) juga tampil rapi.

Cara mengulang simulasi: aplikasi Fake GPS pemilik harus sedang aktif (penyedia lokasi `gps` dan `network` berstatus tiruan). Lalu `adb shell appops set com.android.shell android:mock_location allow` dan kirim posisi tiap detik dengan `adb shell cmd location providers set-test-provider-location gps --location LAT,LNG` (sama untuk `network`), paling aman dari skrip yang dijalankan di HP dengan `nohup`. Sesudahnya kembalikan posisi semula dan setel appops ke `default`. Jangan memakai layanan `.Tasker` milik Fake GPS (`ENGAGE`): umpan posisinya berhenti setelah beberapa perintah.

Dua kekurangan dari simulasi itu sudah diperbaiki di `rute-jawa-v6`, tetapi belum diuji ulang di HP:

- Kecepatan sesekali tertulis 0 km/j saat posisi tidak membawa kecepatan dan dua posisi datang berjarak kurang dari 0,5 detik. Sekarang kecepatan dihitung dari titik acuan yang lebih lama dan nilai terakhir dipertahankan.
- Perhentian berikutnya berganti 250 m sebelum mobil berhenti. Sekarang berganti setelah mobil berhenti di perhentian itu (`arrived`) atau sudah lewat 250 m.

Catatan dari pengujian di HP:

- PWA di latar belakang tidak bisa mengambil data (semua `fetch` gagal) sampai tampil lagi.
- Kunci landscape dilepas saat layar penuh berakhir (`fullscreenchange`), karena di Chrome HP kunci sempat tertahan.
- Posisi lebih dari 30 km dari rute diperlakukan seperti belum ada GPS; semua angka dihitung dari titik awal.

## Mode pendamping

Untuk dua aplikasi berdampingan: Google Maps untuk navigasi, PWA ini untuk informasi, tanpa peta. Masuk lewat tombol "Mode pendamping" di halaman awal atau "Tampilan: pendamping" di menu (`S.mode==='side'`, elemen `#side`). Mode ini tidak meminta layar penuh, tidak mengunci landscape, dan tidak memutar tampilan, supaya bisa dipakai di layar terpisah Android.

- `side()` dipanggil di akhir `tick()`; menyalin teks perhentian berikutnya dari HUD, lalu mengisi cuaca, lalu lintas, berita, dan daftar perhentian.
- Cuaca: `loadWx()` ke Open-Meteo untuk titik `CUACA_KM` di depan, satu permintaan untuk semua titik, diambil lagi tiap 30 menit atau 10 km. Nilai yang ditampilkan adalah jam perkiraan lewat (`eta()`, termasuk istirahat terjadwal). Koordinat dibulatkan dua desimal.
- Lalu lintas: `loadTf()` ke TomTom Flow Segment Data untuk titik `LALIN_KM`, hanya kalau `S.tt` terisi dan garis rute sesuai jalan. Diambil lagi tiap 5 menit atau 5 km. Paket gratis 20.000 permintaan per bulan.
- Berita: `ahead()` menyaring 100 km ke depan menurut kilometer tol.
- Jendela setinggi 520 px ke bawah memakai tampilan ringkas (`@container (max-height:520px)`).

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

Layar terpisah bisa diatur dari komputer dengan `adb shell wm shell SoScSplitScreen moveToSoScSplitStage <nomorTugas> <0|1>` (0 atas, 1 bawah). Sambungan USB ke HP ini kadang putus-nyambung; perintah pendek lebih aman.

Di HP ini (Xiaomi) `adb shell input tap` ditolak selama "USB debugging (Security settings)" di Opsi Pengembang mati. Ketukan di dalam halaman PWA bisa dikirim lewat protokol DevTools (`Input.dispatchTouchEvent`).

Setelah perintah `adb forward`, `http://localhost:9222/json` di komputer menampilkan tab Chrome di HP, dan pesan galat PWA bisa dibaca lewat protokol DevTools.

Minta izin pemilik sebelum mengetuk apa pun di luar PWA ini. HP itu HP pribadi.
