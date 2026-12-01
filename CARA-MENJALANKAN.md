# Cara Menjalankan E-Voting

Panduan ini untuk laptop server yang sudah dikonfigurasi. Simpan file ini dan buka lagi saat akan memakai aplikasi.

**Alamat saat ini:** http://192.168.1.45:8000

IP bisa berubah setelah laptop restart. IP yang benar selalu ditampilkan di jendela `mulai-acara.bat`.

---

## Ringkasan cepat (hari-H)

1. Nyalakan laptop dan colok charger.
2. Buka **Laragon** → klik **Start All**. Pastikan MySQL berwarna hijau/running.
3. Dobel-klik **`mulai-acara.bat`**.
4. Tunggu tiga jendela terbuka:
   - `E-Voting - Server`
   - `E-Voting - Queue`
   - `E-Voting - Scheduler`
5. Buka alamat yang tertera, misalnya **http://192.168.1.45:8000**.
6. Jangan tutup ketiga jendela itu selama acara.
7. Setelah selesai: buat backup, lalu tutup ketiga jendela.

> Jangan menjalankan `npm run dev` atau `php artisan serve` manual saat acara. Script sudah menangani semuanya.

---

## 1. Yang harus berjalan

| Bagian | Cara menyalakan | Fungsi |
|---|---|---|
| MySQL | Laragon → Start All | Database aplikasi |
| Web server | `mulai-acara.bat` | Halaman pemilih dan admin |
| Queue worker | `mulai-acara.bat` | Impor/ekspor Excel |
| Scheduler | `mulai-acara.bat` | Tutup pemilihan otomatis & backup terjadwal |

MySQL di laptop ini dijalankan oleh **Laragon**, bukan service Windows. Jadi setiap laptop baru dinyalakan, Laragon harus di-Start All dulu. Script akan berhenti dengan pesan jelas kalau MySQL belum siap.

---

## 2. Login

Semua pengguna membuka alamat yang sama, lalu diarahkan ke halaman login.

- **Pemilih**: masukkan **NIS** dan **kode kartu**.
- **Admin**: masukkan **email admin** dan password.
  - Email super admin saat ini: `admin@evoting.sch.id`
  - Password bawaan **wajib sudah diganti** lewat menu **Keamanan Akun**.
- Setelah login:
  - Pemilih masuk ke halaman pemilihan.
  - Admin masuk ke `/admin`.

---

## 3. Menghentikan aplikasi

Tutup **tiga jendela** berikut:

- `E-Voting - Server`
- `E-Voting - Queue`
- `E-Voting - Scheduler`

Menutup jendela `mulai-acara.bat` yang utama **tidak** mematikan ketiga proses di atas.

Kalau ada masalah port:

```bash
netstat -ano | findstr :8000
taskkill /PID <PID> /F
```

Ganti `<PID>` dengan angka di kolom terakhir `netstat`.

---

## 4. Kalau IP laptop berubah

IP bisa berubah setelah restart karena DHCP.

1. Lihat IP baru di jendela `mulai-acara.bat`, atau jalankan:
   ```bash
   ipconfig
   ```
2. Bagikan alamat baru ke pemilih: `http://IP-BARU:8000`.
3. Kalau ingin `APP_URL` ikut rapi, edit `.env`:
   ```env
   APP_URL=http://IP-BARU:8000
   ```
   lalu restart server.
4. Paling aman: minta admin jaringan memberi **IP tetap / DHCP reservation** untuk laptop ini.

---

## 5. Cek kesehatan sistem

Jalankan:

```bash
php artisan evoting:cek
```

Arti status:

- **OK** — aman.
- **PERIKSA** — tidak menghalangi, tapi sebaiknya dibenahi.
- **GAGAL** — wajib diperbaiki; aplikasi belum siap.

Status saat ini (1 Des 2026): **0 GAGAL, 3 PERIKSA**.

Yang masih perlu diselesaikan:

- Data pemilihan masih 0 (kelas, pemilih, pemilihan, kandidat).
- Belum ada pemilihan aktif.
- Password admin masih bawaan.

Nama sekolah sudah diisi, dan backup awal sudah dibuat. Tetap buat backup baru setelah data lengkap. Setelah data diisi, pemilihan diaktifkan, dan password diganti, jalankan lagi sampai tidak ada **PERIKSA**.

---

## 6. Checklist sebelum acara

- [ ] Laragon sudah Start All dan MySQL hijau.
- [ ] Nama sekolah sudah diisi.
- [ ] Kelas, pemilih, pemilihan, dan kandidat sudah diisi.
- [ ] Pemilihan sudah diaktifkan.
- [ ] Password admin sudah diganti.
- [ ] Backup sudah dibuat setelah data lengkap dan file backup diunduh.
- [ ] `php artisan evoting:cek` tidak menampilkan **GAGAL**.
- [ ] Gladi bersih dengan 15 perangkat: login, pilih, kirim suara, cek hasil.
- [ ] HP dan laptop berada di WiFi yang sama.
- [ ] Firewall/AP isolation tidak menghalangi (lihat bagian masalah).
- [ ] Charger terpasang; sleep dimatikan:
  ```bash
  powercfg /change standby-timeout-ac 0
  ```
- [ ] Windows Update dijeda selama acara.

---

## 7. Hari-H

1. Start Laragon dan `mulai-acara.bat`.
2. Buka halaman admin dari laptop server.
3. Bagikan alamat ke perangkat pemilih.
4. Pantau halaman **Pantau** dan **Admin Aktif**.
5. Jangan menjalankan ekspor Excel, cetak PDF massal, atau backup saat pemilih sedang ramai memilih; server bawaan PHP memproses satu permintaan dalam satu waktu.
6. Kalau pemilih idle lebih dari 10 menit, sesi berakhir dan mereka perlu login ulang.
7. Jangan menutup laptop atau membiarkannya sleep.

---

## 8. Setelah acara

1. Buka menu **Backup** → jalankan backup → unduh file `.sql.enc`.
2. Ekspor hasil pemilihan bila diperlukan.
3. Simpan backup di flashdisk/laptop lain, bukan hanya di laptop server.
4. Tutup jendela Server, Queue, dan Scheduler.
5. Matikan Laragon bila tidak dipakai.

Restore backup hanya bisa dilakukan oleh **Super Admin** lewat menu **Backup**. Aplikasi otomatis membuat backup pengaman sebelum restore.

---

## 9. Kalau ada masalah

Saat ini Windows Firewall sudah mengizinkan `php.exe` 8.4.27 masuk di profil **Public**. Jika PHP di-upgrade atau aturan itu hilang, jalankan `izinkan-firewall.bat` sebagai Administrator.

| Gejala | Penyebab | Solusi |
|---|---|---|
| `PHP tidak ditemukan` | PHP tidak ada di PATH | Buka Laragon, jalankan script dari folder proyek; atau tambahkan PHP Laragon ke PATH |
| `Database MySQL belum siap` | Laragon/MySQL belum jalan | Buka Laragon → Start All, tunggu MySQL hijau, jalankan script lagi |
| Port 8000 sudah dipakai | Server lama masih jalan | Tutup jendela Server lama, atau cek port dengan `netstat -ano` lalu `taskkill /PID <PID> /F` |
| HP tidak bisa membuka alamat | Firewall | Jalankan `izinkan-firewall.bat` sebagai Administrator |
| HP tidak bisa membuka alamat | Beda WiFi / AP isolation | Pastikan satu WiFi; matikan AP/Client Isolation di router |
| Halaman blank/tanpa gaya | `public/hot` muncul atau build hilang | `npm run build`, hapus `public\hot`, restart |
| Impor Excel berhenti di "menunggu" | Queue worker mati | Jalankan `mulai-acara.bat` atau `php artisan queue:listen --tries=1 --timeout=600` |
| Pemilihan tidak menutup otomatis | Scheduler mati | Jalankan `php artisan schedule:work` |
| Sesi berakhir | Idle 10 menit | Login ulang; suara tidak hilang |
| Error 500 | Masalah aplikasi | Cek `storage/logs/laravel-*.log`; jangan menyalakan `APP_DEBUG` saat acara |

---

## 10. Kalau mengubah kode

Setiap kali ada perubahan tampilan/frontend:

```bash
npm run build
del public\hot
php artisan config:clear
php artisan evoting:cek
```

Lalu restart server. Jangan menjalankan `npm run dev` untuk acara.

---

## 11. Menjalankan manual (kalau script gagal)

Buka **tiga terminal** di folder proyek:

```bash
php artisan serve --host=0.0.0.0 --port=8000
php artisan queue:listen --tries=1 --timeout=600
php artisan schedule:work
```

MySQL tetap harus dinyalakan lewat Laragon.

---

## 12. File penting

| File | Fungsi |
|---|---|
| `mulai-acara.bat` | Start server, queue, scheduler + cek MySQL |
| `izinkan-firewall.bat` | Buka port 8000 (jalankan sebagai Administrator bila perlu) |
| `PANDUAN-ACARA.md` | Checklist persiapan dan operasional acara |
| `.env` | Konfigurasi aplikasi (jangan dibagikan) |
| `storage/logs/` | Log error harian |
| `storage/app/private/backups/` | Backup database dari aplikasi |
| `public/hot` | **Tidak boleh ada** saat acara |

---

## 13. Aturan singkat

- Satu laptop menjadi server; laptop lain dan HP hanya membuka alamat.
- Jangan tutup jendela Server/Queue/Scheduler selama acara.
- Jangan ekspor/cetak massal saat voting.
- Backup setelah data siap dan setelah acara.
- Ganti password admin bawaan.
- Jangan membuka aplikasi ke internet; cukup LAN.
