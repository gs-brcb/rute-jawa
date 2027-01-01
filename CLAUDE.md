# Catatan untuk Claude

Balas pemilik proyek dalam Bahasa Indonesia. Teks di aplikasi juga Bahasa Indonesia.

## Apa ini

PWA "Kawan Jalan" (dulu "Rute Trans Jawa"): pendamping perjalanan mobil lewat jalan tol di Pulau Jawa. Dipakai berdampingan dengan Google Maps di layar terpisah: Maps untuk arah jalan, aplikasi ini untuk perhentian berikutnya, rest area, gerbang tol, cuaca, lalu lintas, dan berita di depan. Proyek pribadi, satu pemakai. Terbit lewat GitHub Pages dari branch `main`:
<https://gs-brcb.github.io/rute-jawa/>

Nama repositori dan alamatnya tetap `rute-jawa` supaya aplikasi yang sudah terpasang di HP tidak putus. Kunci `localStorage` tetap `rute-jawa` (pengaturan dan profil) ditambah `kj-rencana` (rencana yang sudah dihitung).

Push ke `main` langsung mengubah aplikasi yang terpasang di HP. Jangan push tanpa diminta.

## Alur aplikasi (permintaan pemilik, 1–2 Januari 2027)

1. Pertama dibuka: wajib mengisi profil mobil (merek, model, tipe, tahun, bahan bakar). Konsumsi, tangki, baterai, dan colokan terisi dari `data/kendaraan.json` dan bisa diubah. Tanpa profil, bagian lain tersembunyi.
2. Rencanakan perjalanan: titik berangkat dari lokasi saat ini atau peta, tujuan dari peta atau pencarian nama.
3. "Cari rute tol": jalur lewat tol, ruas yang dilewati, dan perkiraan tarif.
4. Pilih rest area: semua rest area di sisi yang dilewati, dengan saran menurut jangkauan mobil, tanda SPBU dan SPKLU.
5. "Mulai perjalanan": layar perjalanan, ditambah rest area terdekat dan gerbang tol terdekat.
6. Tema gelap, terang, atau otomatis.

## Struktur

- `index.html`: halaman dan gaya. Tanpa langkah build.
- `app.js`: seluruh logika, dalam satu blok `{…}` (isinya tidak bisa dijangkau dari konsol atau `page.evaluate`).
- `data/tol.json`: ruas, titik (gerbang, barrier, simpang), tarif, sambungan antarruas, rest area.
- `data/kendaraan.json`: merek → model → tipe.
- `data/SUMBER-tol.md`, `data/SUMBER-kendaraan.md`: sumber data.
- `leaflet/`: Leaflet 1.9.4, disalin apa adanya. Jangan diubah. Dimuat hanya saat peta pemilih tempat dibuka.
- `sw.js`: service worker. Naikkan versi `kawan-jalan-vN` setiap kali file aplikasi atau data berubah.
- `manifest.webmanifest`, `icon-*.png`: supaya bisa dipasang.
- `berita/Code.gs`: layanan berita Google Apps Script, dipasang terpisah oleh pemilik.
- `uji/uji.py`: uji otomatis dengan Playwright, memakai data tiruan kecil. `uji/cek_data.py`: memeriksa data asli.

Di `app.js`:

- Keadaan: `S` (pengaturan, `S.mobil`, `S.rc` = awal, tujuan, dan perhentian pilihan `stops{id:menit}`), `PLAN` (hasil "Cari rute tol": garis rute, rest area dengan posisi `at`, `tol.seg`, `tol.gt`), `T`/`D` (jadwal).
- Jaringan tol: `siapGraf()` membuat simpul `ruas:titik`; `jalurTol(A,B)` Dijkstra dalam jam (jalan biasa `KEC_BIASA` ke gerbang, tol `KEC_TOL`); `segmen()` memecah jalur per ruas; `tarifSeg()` menghitung tarif; `raDiJalur()` memilih rest area di sisi yang benar.
- `rencanakan()`: memanggil OSRM dengan rest area sebagai titik lewat; titik lewat yang membuat rute memutar dibuang lalu dicoba lagi (paling banyak tiga kali); kalau server tak terjangkau, garis kasar lewat koordinat gerbang.
- Mobil: `penuh()`, `cadangan()`, `bisaIsi()`, `simulasi()` (sisa jangkauan di tiap perhentian), `saran()` (pilihan rest area yang disarankan).
- Layar: `render()` halaman rencana, `bukaProfil()`/`simpanProfil()`, `bukaPeta()` pemilih tempat, `tick()` kartu perhentian, `paint()` daftar, `loadWx()`, `loadTf()`, `loadNews()`, `gulir()`, `brief()`, `route()`.

## Bentuk data

`data/tol.json`:

- `ruas[]`: `id`, `n`, `sistem` (`terbuka` = tarif tetap, `tertutup` = menurut jarak), `tarif1` (golongan I ujung ke ujung, boleh `null`), `titik[]` berurutan menurut KM (`id`, `n`, `jenis` gerbang/barrier/simpang, `km`, `ll`), `tarif_antar[]` = `[idA, idB, rupiah]`.
- `sambung[]`: pasangan `"ruas:titik"` yang tersambung (simpang susun antarruas).
- `restarea[]`: `id`, `ruas` (id ruas), `n`, `km`, `sisi` (`A` = arah KM bertambah, `B` = arah KM berkurang), `ll`, `tipe`, `spbu`, `spklu[]` (`kw`, `unit`, `colokan[]`), `fas[]`, `catatan`.

`data/kendaraan.json`: `merek[].model[].varian[]` dengan `th` [awal, akhir], `bb` (bensin, solar, hybrid, phev, listrik), lalu `ron`/`cn`, `tangki`, `kml`, atau `kwh`, `whkm`, `dc`, `colokan`. `est: true` berarti konsumsi perkiraan.

Data dikumpulkan lewat riset web pada 1–2 Januari 2027, lalu digabung dengan skrip. Yang disesuaikan saat menggabung: Jalan Layang MBZ tidak dipakai untuk rute (sejajar Jakarta–Cikampek, tarif menyatu, tanpa rest area); KM titik yang kosong diisi dari titik tetangga (`km_kira`); rest area dipasangkan ke ruas menurut koordinat.

## Keputusan pemilik

- Nama aplikasi "Kawan Jalan". Fokusnya pendamping Google Maps.
- Peta hanya untuk memilih tempat saat merencanakan (diminta 1 Januari 2027, menggantikan keputusan sebelumnya yang menghapus peta seluruhnya). Layar perjalanan tetap tanpa peta. Jangan menambah peta di layar perjalanan tanpa diminta.
- Cakupan: tol di Pulau Jawa.
- Berita di layar perjalanan cukup 50 km ke depan.
- Daftar harus bergulir sendiri, karena pemilik tidak bisa menyentuh HP sambil menyetir.
- Rest area terdekat lebih penting daripada gerbang tol terdekat (2 Januari 2027): bagiannya paling atas di daftar, dan di jendela pendek satu baris rest area terdekat (`#sr1`) tetap tampil di kartu perhentian.
- Tombol bawah dinilai terlalu besar di jendela kecil: di jendela setinggi 300 px ke bawah tombol itu disembunyikan, dan bisa dimatikan juga untuk ukuran lain lewat centang "Tombol bawah" di Menu (`S.bar`). Saat tersembunyi, Menu dibuka dengan mengetuk kartu perhentian; Navigasi Google Maps dan Bacakan ada di dalam Menu.
- Tema gelap dan terang.

## Tampilan

Arah gaya "pekat dan datar": dasar `#000` (gelap) atau `#fff` (terang), permukaan satu tingkat di atasnya, tanpa garis tepi dan bayangan pada kartu; tombol utama berwarna kebalikan dasar (`--pb`/`--pt`), tombol lain abu. Warna hanya untuk data:

- Hijau `--ac` hanya pada garis perjalanan (di jadwal dan di `#strip`).
- Kuning `--wa` untuk yang perlu diwaspadai, merah `--ba` untuk yang berat.

Tema: `:root` gelap, `:root[data-tema=terang]` terang, dan `@media (prefers-color-scheme:light)` untuk pilihan otomatis. Skrip kecil di `<head>` memasang tema tersimpan sebelum halaman digambar.

Huruf Overpass dengan angka sama lebar (`.num`). Titik tengah "·" di Overpass tidak punya lebar; pakai "•". Sudut hanya tiga macam: 20 px (panel), 14 px (kartu dan kolom isian), dan bulat penuh (tombol). Jangan memakai gradien, bayangan, kaca buram, emoji, atau warna hijau pada tombol.

Layar perjalanan punya empat susunan lewat kueri kontainer pada `#drive`: tinggi; setinggi 520 px ke bawah (layar terpisah setengah-setengah, misalnya 384×367, empat kartu cuaca sebaris); setinggi 300 px ke bawah (sepertiga layar, misalnya 384×250: tanpa garis perjalanan dan tanpa tombol bawah, paling banyak dua butir per daftar); pendek tetapi lebar 640 px ke atas (HP miring, kartu perhentian dan tombol di kiri, daftar di kanan).

Susunan sepertiga layar dibuat 2 Januari 2027 karena pemilik mengeluh petunjuk Google Maps terlalu besar di layar setengah-setengah sampai mobil dan rutenya tertutup. Ukuran tulisan Maps tidak bisa diubah dari sini; jalan keluarnya memberi Maps dua pertiga layar.

## Keadaan sekarang (2 Januari 2027)

Yang terbit: `kawan-jalan-v11`. Versi `kawan-jalan-v7` (satu file, lima kota) tidak pernah terbit.

Terbukti di komputer: `uji/uji.py` lulus seluruhnya; dengan data asli dan server rute asli, rencana Jakarta–Yogyakarta dan Jakarta–Surabaya tersusun benar.

Terbukti di HP pemilik (Android 16, Xiaomi, Chrome) dengan GPS tiruan: profil dan rencana buatan pemilik (Pulo Gebang–Yogyakarta), layar tetap menyala, gulir otomatis, cuaca asli, hitungan posisi dan jam tiba, pergantian perhentian setelah berhenti di rest area, berdampingan dengan Google Maps yang sedang bernavigasi (jarak keduanya cocok), dan susunan sepertiga layar (jendela 441×232, Maps dua pertiga layar).

Belum terbukti di HP: peta pemilih, tema, tombol Bacakan, tombol Navigasi, lalu lintas TomTom dengan kunci asli, layanan berita, perjalanan sungguhan.

Pemilik mengubah lebar tampilan HP menjadi 441 dp (kerapatan 392) pada 2 Januari 2027 supaya petunjuk Google Maps lebih kecil; jendela layar terpisah sekarang sekitar 441×424 (setengah) atau 441×232 (sepertiga).

Catatan dari pengujian di HP:

- PWA di latar belakang tidak bisa mengambil data sampai tampil lagi.
- GPS di browser berhenti saat aplikasi tertutup penuh, jadi PWA harus tetap terlihat.
- Posisi lebih dari 30 km dari rute diperlakukan seperti belum ada GPS.
- Perbandingan layar terpisah bisa diatur dari komputer: `adb shell wm shell SoScSplitScreen snapSplitToNextRatio 1` memberi jendela atas dua pertiga layar, `0` mengembalikannya.
- `adb shell wm density` ditolak di HP ini (butuh WRITE_SECURE_SETTINGS).

## Cara kerja layar perjalanan

- Perhentian berikutnya baru berganti setelah mobil berhenti di sana (`arrived`, hanya kalau kecepatan benar-benar terukur, `G.vk`) atau sudah lewat 250 m.
- Kecepatan: kalau posisi tidak membawa kecepatan, dihitung dari titik acuan yang berjarak lebih dari 0,5 detik. Lompatan posisi (lebih dari 55 m/detik) tidak dianggap kecepatan.
- Cuaca: `loadWx()` ke Open-Meteo untuk titik `CUACA_KM` di depan, tiap 30 menit atau 10 km. Koordinat dibulatkan dua desimal.
- Lalu lintas: `loadTf()` ke TomTom untuk titik `LALIN_KM`, hanya kalau `S.tt` terisi dan garis rute sesuai jalan.
- Rest area terdekat (`#sra`) dan gerbang terdekat (`#sgt`) diambil dari `PLAN.ra` dan `PLAN.tol.gt` menurut posisi di garis rute.
- Berita: `ahead()` menyaring `BERITA_KM` ke depan; berita dicocokkan ke ruas lewat kata yang sama di nama ruas.
- Gulir otomatis: `gulir()` tiap `GULIR_MS`. Sentuhan menahan gulir 30 detik.
- Lanjut otomatis: `S.jalan` menyimpan waktu layar perjalanan dibuka; berlaku `LANJUT_JAM` (12 jam). Tombol Selesai dan tombol kembali menghapusnya.

## Batasan yang disengaja

- Tidak ada panduan belok. Tombol "Navigasi Google Maps" membuka Google Maps ke perhentian berikutnya.
- Tarif tol adalah perkiraan per ruas; tarif gabungan (klaster) tidak dihitung khusus. Ruas tanpa data tarif ditampilkan "belum terdata".
- Konsumsi mobil sebagian besar perkiraan; pemakai bisa mengubahnya di profil.
- Data dicek 1–2 Januari 2027. Jangan mengubah angka tanpa sumber, dan catat sumbernya di `data/SUMBER-*.md`.
- Jasa Marga tidak punya API publik. Lalu lintas Google (Routes API) tidak dipakai.

## Aturan pemakaian sumber luar

- `router.project-osrm.org`: server demo. Dipanggil hanya saat pemakai menekan "Cari rute tol"; hasilnya disimpan di `localStorage`. Jangan memanggilnya berulang.
- `nominatim.openstreetmap.org`: hanya saat pemakai menekan Cari atau memakai satu titik. Jangan mencari sambil mengetik.
- `tile.openstreetmap.org`: hanya di peta pemilih tempat, atribusi wajib tampil, tidak disimpan di service worker, jangan membuat fitur unduh peta.
- Atribusi OpenStreetMap tampil di bagian Pengaturan dan di peta.
- Kunci API apa pun tidak boleh ditulis di kode, karena repositori ini publik. Simpan di `localStorage` lewat kolom pengaturan.

## Menguji

Di komputer:

```
pip install playwright && playwright install chromium
python uji/uji.py         # alur aplikasi dengan data dan layanan tiruan, sekitar 3 menit
python uji/cek_data.py    # bentuk data asli, keutuhan jaringan, rute contoh (-v untuk rincian)
```

`uji/uji.py` menjalankan server lokal, mengganti `data/*.json` dengan data uji kecil, meniru GPS, server rute, pencarian tempat, cuaca, lalu lintas, dan berita, lalu mencetak isi layar dan menyimpan tangkapan layar. Posisi tiruan kadang baru sampai ke halaman setelah beberapa detik; uji menunggu tampilan berubah (`tunggu`), bukan menunggu waktu tetap.

Di HP lewat `adb` (USB debugging harus menyala dan sudah diizinkan di HP):

```
adb devices
adb exec-out screencap -p > layar.png
adb forward tcp:9222 localabstract:chrome_devtools_remote
adb reverse tcp:8765 tcp:8765     # supaya salinan lokal bisa dibuka di HP lewat http://localhost:8765/
```

Layar terpisah bisa diatur dari komputer dengan `adb shell wm shell SoScSplitScreen moveToSoScSplitStage <nomorTugas> <0|1>`. Sambungan USB ke HP ini kadang putus-nyambung; perintah pendek lebih aman.

Di HP ini (Xiaomi) `adb shell input tap` ditolak selama "USB debugging (Security settings)" mati. Ketukan di dalam halaman PWA bisa dikirim lewat protokol DevTools (`Input.dispatchTouchEvent`).

Simulasi berkendara di HP: aplikasi Fake GPS pemilik harus sedang aktif. Lalu `adb shell appops set com.android.shell android:mock_location allow` dan kirim posisi tiap detik dengan `adb shell cmd location providers set-test-provider-location gps --location LAT,LNG` (sama untuk `network`). Sesudahnya kembalikan posisi semula dan setel appops ke `default`. Jangan memakai layanan `.Tasker` milik Fake GPS.

Minta izin pemilik sebelum mengetuk apa pun di luar PWA ini. HP itu HP pribadi.
