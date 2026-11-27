# Absensi Guru Al Yusdah
1. Buat Google Spreadsheet `DB_ABSENSI_ALYUSDAH`; salin ID dari URL (antara `/d/` dan `/edit`).
2. Extensions > Apps Script. Tempel isi `google-apps-script/Code.gs`.
3. Project Settings > Script Properties > tambah `SPREADSHEET_ID` = ID tadi.
4. Pilih fungsi `setup` > Run (izinkan akses, termasuk Google Drive untuk menyimpan foto selfie absen; folder `Foto Absensi Al Yusdah` dibuat otomatis di Drive Anda). Semua sheet (termasuk `jadwal`), admin awal (`admin`/`admin123`) dan pengaturan terbuat otomatis. Untuk proyek lama, jalankan `setup` lagi: data tetap aman, hanya sheet/kolom baru ditambahkan.
5. Deploy > New deployment > Web app > Execute as: Me, Who has access: Anyone > salin URL `/exec`.
6. Isi URL itu di `config/app.js`.
7. Login admin > menu **Pengaturan**: isi koordinat sekolah (bisa pakai tombol "Pakai lokasi saya" saat di sekolah), radius, batas terlambat, dan nomor WhatsApp admin.
8. Menu **Data Guru**: tambah guru. Menu **Jadwal**: centang hari masuk dan isi jam masuk/pulang tiap guru. Guru tanpa jadwal hari itu akan diberi tahu "tidak ada jadwal" dan tidak bisa absen.
9. Bukti absen ke WhatsApp admin (otomatis saat guru absen masuk/pulang, berisi nama, jam, status, jarak, link peta): daftar di fonnte.com, hubungkan nomor WA pengirim, salin token, lalu tambah Script Property `FONNTE_TOKEN`. Jika token/nomor belum diisi, absensi tetap jalan tanpa kirim WA.
10. Upload folder ke GitHub, Settings > Pages > Deploy from branch (main, root).
11. Uji: login admin, tambah guru + jadwal, login guru di HP (HTTPS wajib untuk GPS), absen, cek sheet `absensi` dan WA admin.
Foto selfie diambil langsung dari kamera saat absen (tanpa upload galeri) dan hanya bisa dibuka oleh pemilik Drive (admin harus login ke akun Google tersebut).
Catatan: setiap mengubah Code.gs, buat versi deployment baru. Guru login dengan username = nama lengkap, password = tanggal lahir ddmmyyyy (diinput admin). GPS browser bisa dipalsukan.

## Menu Absensi Bulanan (tabel H / S / I / A)
Setelah mengganti Code.gs: jalankan fungsi `setup` sekali lagi (membuat sheet `izin`), lalu buat versi deployment baru.
- Tabel per bulan: baris = guru, kolom = tanggal. H = hadir (oranye = terlambat), S = sakit, I = izin, A = alpha (ada jadwal tapi tidak absen).
- Tanggal merah: klik **angka tanggal** di header tabel, isi keterangan. Kolom jadi merah, guru tidak bisa absen dan tidak dihitung alpha. Klik lagi untuk menghapus.
- Hari tanpa jadwal (mis. Sabtu/Minggu) otomatis merah. Guru yang tidak berjadwal di hari tertentu tampil abu-abu dan tidak dihitung alpha.
- Sakit/Izin: klik kotak guru pada tanggal tersebut. Guru yang ditandai S/I tidak bisa absen di hari itu.
