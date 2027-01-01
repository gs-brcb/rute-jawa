# Rute Trans Jawa (PWA)

Aplikasi web yang bisa dipasang di HP untuk perjalanan tol Jakarta–Cirebon–Semarang–Solo–Yogyakarta, dua arah.

- Pilih lokasi awal, tujuan, dan jam berangkat. Jadwal rest area dan biaya dihitung otomatis.
- Mode mengemudi: peta dengan titik GPS langsung, garis rute, perhentian berikutnya, sisa jarak, dan perkiraan tiba.
- Dua tampilan: peta penuh, atau peta + berita dengan pembatas yang bisa digeser.
- Berita rute bisa diperbarui otomatis dan dibacakan.

## Isi folder

| File | Fungsi |
|---|---|
| `index.html` | Seluruh aplikasi |
| `sw.js` | Menyimpan aplikasi dan peta yang pernah dilihat supaya tetap tampil saat sinyal hilang |
| `manifest.webmanifest`, `icon-*.png` | Supaya bisa dipasang ke layar utama |
| `leaflet/` | Pustaka peta Leaflet 1.9.4 |
| `berita/Code.gs` | Layanan berita (Google Apps Script), dipasang terpisah |

## Cara memasang

GPS hanya jalan di alamat `https://`, jadi folder ini harus ditaruh di hosting. Contoh dengan GitHub Pages:

1. Buat repositori baru yang publik, misalnya `rute-jawa`.
2. Unggah semua isi folder ini kecuali folder `berita` (Add file → Upload files).
3. Buka Settings → Pages. Pilih Deploy from a branch, branch `main`, folder `/ (root)`, lalu Save.
4. Tunggu beberapa menit. Alamatnya `https://NAMA-AKUN.github.io/rute-jawa/`.
5. Buka alamat itu di Chrome di HP, lalu pilih menu ⋮ → Tambahkan ke layar utama (atau Instal aplikasi).
6. Saat pertama menekan Mulai berkendara, izinkan akses lokasi.

Netlify atau Cloudflare Pages juga bisa; cukup unggah folder yang sama.

## Sebelum berangkat

Buka aplikasi sekali saat ada internet yang bagus:

1. Pilih lokasi awal dan tujuan. Tunggu sampai tertulis "Garis rute sesuai jalan sudah tersimpan".
2. Masuk mode mengemudi dan geser peta di sepanjang rute. Bagian peta yang pernah tampil akan tersimpan.
3. Kalau memakai berita langsung, tekan Perbarui berita sekali.

## Berita langsung (opsional, gratis)

Tanpa langkah ini, aplikasi hanya menampilkan berita bawaan dan tombol ke Google News.

1. Buka <https://script.new> dengan akun Google Anda.
2. Hapus isi editor, lalu tempel seluruh isi `berita/Code.gs`. Simpan.
3. Jalankan fungsi `coba` sekali dan setujui izinnya. Lihat hasilnya di log.
4. Deploy → New deployment → jenis Web app. Execute as: Me. Who has access: Anyone. Deploy.
5. Salin alamat yang berakhiran `/exec`.
6. Di aplikasi, buka bagian Pengaturan berita langsung, tempel alamatnya, lalu Simpan.

Layanan ini membaca RSS Google News per ruas tol dan menyimpan hasilnya 5 menit. Kata kunci dan ruas bisa diubah di bagian atas `Code.gs`. Setelah mengubah kode, buat deployment versi baru.

## Batasan

- GPS hanya jalan selama aplikasi terbuka dan layar menyala. Aplikasi meminta layar tetap menyala, tetapi tidak semua HP mengizinkan.
- Tidak ada panduan belok dan tidak ada data kemacetan langsung. Untuk itu pakai tombol Navigasi Google Maps.
- Peta menghadap utara, tidak berputar mengikuti arah mobil.
- Perkiraan tiba dihitung dari sisa jarak dan kecepatan rata-rata, ditambah waktu istirahat yang dijadwalkan.
- Kalau HP tidak mau berputar sendiri, aplikasi memutar tampilannya. Dalam keadaan itu peta tidak bisa digeser dengan jari; pakai tombol + dan −.
- Pilihan lokasi terbatas pada lima kota di atas. Tarif tol rute lewat Solo belum didata.
- Tarif tol, harga BBM, dan info rest area dicek 1 Januari 2027.

## Mengubah aplikasi

- Angka yang sering berubah ada di bagian atas skrip `index.html`: `HARGA_BBM`, `KM_PER_LITER`, `TILES`, `ROUTER`.
- Daftar kota ada di `PL`, rest area di `RA`.
- Setiap kali mengubah file, naikkan versi di baris pertama `sw.js` (`rute-jawa-v1` menjadi `v2`) supaya HP mengambil versi baru.

## Sumber dan lisensi pihak lain

- Gambar peta: © kontributor OpenStreetMap, dari `tile.openstreetmap.org`. Server ini gratis untuk pemakaian ringan saja; jangan mengunduh peta secara massal. Untuk pemakaian berat, ganti `TILES` ke penyedia lain.
- Garis rute: server demo OSRM (`router.project-osrm.org`), tanpa jaminan selalu tersedia. Hasilnya disimpan di HP, jadi hanya diunduh sekali per rute.
- Pustaka peta: Leaflet, lisensi BSD-2 (lihat `leaflet/LICENSE`).
- Berita: judul dan tautan dari RSS Google News; isi berita tetap di situs medianya.
