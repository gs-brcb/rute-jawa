# Kawan Jalan (PWA)

Pendamping perjalanan mobil lewat jalan tol di Pulau Jawa. Dipakai berdampingan dengan Google Maps: Maps menunjukkan arah jalan, Kawan Jalan menunjukkan apa yang ada di depan.

Alurnya:

1. **Profil mobil.** Saat pertama dibuka, isi merek, model, tipe, tahun, dan jenis bahan bakar. Konsumsi, isi tangki atau baterai, dan jenis colokan terisi dari daftar dan bisa diubah. Mobil listrik dan hybrid ikut didata.
2. **Rencanakan perjalanan.** Titik berangkat dari lokasi saat ini (atau dipilih di peta), tujuan dipilih di peta atau dicari namanya.
3. **Rute lewat tol.** Aplikasi mencari gerbang masuk dan keluar yang paling cepat, lalu menampilkan ruas yang dilewati dan perkiraan tarifnya.
4. **Pilih rest area.** Semua rest area di sisi jalan yang dilewati tampil dengan tipe, SPBU, dan SPKLU-nya. Aplikasi menyarankan tempat singgah menurut jangkauan mobil Anda; pilihannya bisa diubah.
5. **Mulai perjalanan.** Layar perjalanan menampilkan perhentian berikutnya, cuaca, lalu lintas, rest area terdekat, gerbang tol terdekat, berita di depan, dan daftar perhentian pilihan Anda.

Tema gelap, terang, atau mengikuti HP.

Nama lamanya "Rute Trans Jawa". Alamat aplikasinya tidak berubah.

## Isi folder

| File | Fungsi |
|---|---|
| `index.html` | Halaman dan tampilan |
| `app.js` | Seluruh logika aplikasi |
| `data/tol.json` | Ruas tol, gerbang, tarif, dan rest area di Pulau Jawa |
| `data/kendaraan.json` | Daftar mobil: konsumsi, tangki, baterai, colokan |
| `data/SUMBER-*.md` | Sumber kedua data di atas |
| `leaflet/` | Pustaka peta untuk memilih tempat (Leaflet 1.9.4) |
| `sw.js` | Menyimpan file aplikasi supaya tetap terbuka saat sinyal hilang |
| `manifest.webmanifest`, `icon-*.png` | Supaya bisa dipasang ke layar utama |
| `berita/Code.gs` | Layanan berita (Google Apps Script), dipasang terpisah |
| `uji/uji.py`, `uji/cek_data.py` | Uji otomatis dan pemeriksa data |

## Cara memasang

GPS hanya jalan di alamat `https://`, jadi folder ini harus ditaruh di hosting. Contoh dengan GitHub Pages:

1. Buat repositori baru yang publik, misalnya `rute-jawa`.
2. Unggah semua isi folder ini kecuali folder `berita` dan `uji`.
3. Buka Settings → Pages. Pilih Deploy from a branch, branch `main`, folder `/ (root)`, lalu Save.
4. Tunggu beberapa menit. Alamatnya `https://NAMA-AKUN.github.io/rute-jawa/`.
5. Buka alamat itu di Chrome di HP, lalu pilih menu ⋮ → Tambahkan ke layar utama (atau Instal aplikasi).
6. Izinkan akses lokasi saat diminta.

## Sebelum berangkat

Kerjakan saat ada internet yang bagus:

1. Periksa profil mobil. Kalau Anda tahu konsumsi mobil Anda sendiri di jalan tol, ganti angkanya; angka dari daftar sebagian besar perkiraan.
2. Pilih titik berangkat dan tujuan, lalu tekan **Cari rute tol**. Tunggu sampai tertulis "Garis rute sesuai jalan sudah tersimpan".
3. Periksa rest area yang disarankan. Centang atau buang sesuai keinginan, dan atur lama singgahnya. Peringatan merah berarti bahan bakar atau baterai tidak cukup sampai perhentian berikutnya.
4. Kalau memakai berita langsung, tekan Perbarui berita sekali.

Rencana tersimpan di HP, jadi tetap ada walau aplikasi ditutup atau sinyal hilang.

## Di jalan

1. Tekan **Mulai perjalanan**.
2. Buka daftar aplikasi terakhir di HP, tekan lama Kawan Jalan, pilih Layar terpisah, lalu pilih Google Maps untuk separuh layar lainnya.
3. Kalau petunjuk Google Maps menutupi mobil dan rutenya, geser garis pemisah supaya Maps mendapat dua pertiga layar. Kawan Jalan otomatis berganti ke susunan ringkas tanpa tombol bawah; ketuk kartu perhentian untuk membuka Menu (Navigasi Google Maps dan Bacakan ada di sana). Tombol bawah juga bisa dimatikan untuk ukuran lain lewat Menu.
4. Biarkan Kawan Jalan tetap terlihat. GPS di browser berhenti kalau aplikasinya tertutup penuh.

Yang tampil, dihitung dari posisi sekarang:

- Perhentian berikutnya, sisa jarak, perkiraan tiba di sana dan di tujuan akhir.
- Garis perjalanan: bagian hijau sudah ditempuh, garis kecil adalah perhentian pilihan, bulatan adalah posisi sekarang.
- Cuaca di posisi sekarang dan sekitar 25, 50, dan 100 km di depan, pada jam mobil diperkirakan lewat di sana.
- Lalu lintas di 5, 15, 30, dan 60 km di depan. Hanya tampil kalau kunci TomTom diisi.
- Rest area terdekat di depan, baik yang Anda pilih maupun tidak, lengkap dengan SPBU dan SPKLU-nya.
- Gerbang tol dan simpang susun terdekat di depan.
- Berita untuk 50 km ke depan.
- Perhentian pilihan Anda dengan sisa jarak dan perkiraan tiba.

Huruf biasa berarti biasa saja. Kuning berarti perlu diwaspadai. Merah berarti berat.

Kalau isinya tidak muat di layar, daftar bergulir sendiri satu halaman tiap 8 detik lalu kembali ke atas. Menyentuh daftar menghentikan gulir selama 30 detik. Bisa dimatikan di Menu.

Tombol **Navigasi Google Maps** membuka Maps ke perhentian berikutnya. Tombol **Bacakan** membacakan perhentian berikutnya, cuaca, dan berita di depan.

Kalau aplikasi tertutup di tengah perjalanan, saat dibuka lagi ia langsung kembali ke layar perjalanan (selama 12 jam). Untuk mengakhiri, buka Menu lalu tekan Selesai.

## Berita langsung (opsional, gratis)

1. Buka <https://script.new> dengan akun Google Anda.
2. Hapus isi editor, lalu tempel seluruh isi `berita/Code.gs`. Simpan.
3. Jalankan fungsi `coba` sekali dan setujui izinnya.
4. Deploy → New deployment → jenis Web app. Execute as: Me. Who has access: Anyone. Deploy.
5. Salin alamat yang berakhiran `/exec`, lalu tempel di Pengaturan → Berita langsung.

Berita dicocokkan dengan ruas yang Anda lewati lewat nama ruasnya. Daftar ruas di `Code.gs` bisa ditambah.

## Lalu lintas TomTom (opsional, gratis)

1. Daftar di <https://developer.tomtom.com> dan buat kunci API.
2. Tempel kuncinya di Pengaturan → Lalu lintas.

Kunci disimpan di HP saja. Paket gratis memberi 20.000 permintaan per bulan.

## Yang perlu diketahui tentang angkanya

- **Tarif tol adalah perkiraan.** Untuk ruas yang tabel antargerbangnya terdata, angkanya dari tabel itu. Selain itu dihitung dari tarif ujung ke ujung dikali bagian jarak yang ditempuh, dan ditandai "±". Tarif gabungan antarruas (klaster) belum dihitung khusus. Sediakan saldo e-toll lebih.
- **Konsumsi bahan bakar dan listrik adalah perkiraan.** Sebagian dari uji media atau angka pabrikan, sebagian besar perkiraan dari mesin sejenis. Gantilah dengan angka mobil Anda sendiri.
- **Data SPKLU cepat berubah.** Daya dan jumlah unit diambil dari daftar 2025–2026 yang kadang tidak sepakat. Cek aplikasi PLN Mobile sebelum mengandalkan satu SPKLU.
- Harga BBM dan listrik bisa diubah di profil mobil.
- Semua data dicek 1 Januari 2027.

## Batasan

- GPS hanya jalan selama aplikasi terlihat di layar.
- Tidak ada panduan belok. Peta hanya dipakai untuk memilih tempat saat merencanakan.
- Hanya tol di Pulau Jawa. Jalan di luar tol dihitung kasar dengan kecepatan rata-rata 40 km/jam.
- Rest area yang tidak terdata sisinya atau koordinatnya tidak ikut ditawarkan.
- Mencari rute, mencari nama tempat, dan peta perlu internet. Sesudah rencana tersimpan, layar perjalanan tetap jalan tanpa internet (tanpa cuaca, lalu lintas, dan berita baru).

## Privasi

Semua isian tersimpan di HP ini saja. Yang dikirim ke luar:

- Titik berangkat, tujuan, dan rest area pilihan ke server rute OSRM, sekali per rencana.
- Titik yang dipilih di peta dan kata pencarian ke Nominatim (OpenStreetMap).
- Posisi yang dibulatkan sekitar 1 km ke Open-Meteo untuk cuaca.
- Titik di depan ke TomTom, hanya kalau kunci diisi.

## Mengubah aplikasi

- Angka yang sering berubah ada di bagian atas `app.js`: harga BBM (`BBM`), harga listrik (`HARGA_KWH`, `LAYANAN_CAS`), kecepatan rata-rata (`KEC_TOL`, `KEC_BIASA`), jarak antaristirahat (`JEDA_KM`, `JEDA_MAKS`), titik cek cuaca dan lalu lintas, jangkauan berita, jeda gulir.
- Ruas, gerbang, tarif, dan rest area ada di `data/tol.json`; mobil di `data/kendaraan.json`. Sesudah mengubah, jalankan `python uji/cek_data.py`.
- Warna ada di baris `:root` di awal gaya `index.html` (gelap) dan `:root[data-tema=terang]` (terang).
- Setiap kali mengubah file, naikkan versi di `sw.js` supaya HP mengambil versi baru.

## Sumber dan lisensi pihak lain

- Garis rute: server demo OSRM (`router.project-osrm.org`), data © kontributor OpenStreetMap. Hasilnya disimpan di HP, jadi hanya diunduh sekali per rencana.
- Peta pemilih tempat dan pencarian nama: ubin dan Nominatim dari OpenStreetMap, © kontributor OpenStreetMap (ODbL). Dipakai ringan, tidak disimpan.
- Koordinat gerbang dan rest area: OpenStreetMap. Tarif dan daftar ruas: BPJT dan operator tol. Rinciannya di `data/SUMBER-tol.md`.
- Data mobil: situs pabrikan, uji media, dan ensiklopedia. Rinciannya di `data/SUMBER-kendaraan.md`.
- Cuaca: [Open-Meteo.com](https://open-meteo.com/), CC BY 4.0.
- Lalu lintas: © TomTom, lewat kunci API milik Anda sendiri.
- Berita: judul dan tautan dari RSS Google News.
- Peta: Leaflet (BSD-2-Clause). Huruf: Overpass (SIL Open Font License).
