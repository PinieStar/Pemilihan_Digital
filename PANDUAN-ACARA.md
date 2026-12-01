# Panduan E-Voting untuk Acara Lokal

> Untuk langkah start/stop harian, lihat **`CARA-MENJALANKAN.md`**. File ini fokus pada persiapan dan operasional acara.

Panduan singkat menjalankan aplikasi di jaringan lokal (LAN/WiFi sekolah) untuk sekitar 15 pemilih per sesi.

## Alamat dan akun

- Alamat pemilih: **http://192.168.1.45:8000** (IP bisa berubah; lihat jendela `mulai-acara.bat`)
- Login pemilih: **NIS + kode kartu**
- Login admin: **email admin** (akun super admin yang sudah ada)

> Password admin bawaan dari seeder **wajib diganti** lewat menu **Keamanan Akun** sebelum acara.

## Yang sudah disiapkan

- Aset frontend sudah di-build dan `public/hot` sudah dihapus, jadi tidak perlu menjalankan `npm run dev`.
- `.env` sudah disetel ke `APP_ENV=production`, `APP_DEBUG=false`, `APP_URL=http://192.168.1.45:8000`.
- Idle pemilih 10 menit (600 detik) dan peringatan 60 detik.
- Log harian (`LOG_CHANNEL=daily`, `LOG_LEVEL=warning`).
- Perintah pemeriksaan kesiapan: `php artisan evoting:cek`.

## Persiapan sebelum hari-H

1. **Isi data lewat panel admin**: nama sekolah, kelas, pemilih/anggota, pemilihan, dan kandidat.
2. **Ganti password admin** di menu Keamanan Akun. Jangan memakai password bawaan.
3. **Buat backup** setelah semua data selesai dimasukkan (menu Backup), lalu unduh salinannya ke flashdisk/laptop lain.
4. **Cek firewall**: Windows saat ini sudah memiliki izin masuk untuk `php.exe` 8.4.27 di jaringan *Public*, jadi seharusnya sudah bisa diakses dari HP.
   - Jika HP tetap tidak bisa membuka alamat, klik kanan `izinkan-firewall.bat` → **Run as administrator**.
   - Aturan ini hanya membuka port 8000, bukan seluruh komputer.
5. **Cek kesiapan**:
   ```bash
   php artisan evoting:cek
   ```
   Target: tidak ada status **GAGAL**. Status **PERIKSA** berarti tinggal dibenahi (misalnya data belum lengkap atau password masih bawaan).
6. **Gladi bersih dengan 15 perangkat**: login, pilih kandidat, kirim suara, cek halaman terima kasih, dan cek hasil di panel admin.
7. **Daya dan jaringan**:
   - Colok charger laptop.
   - Matikan sleep: `powercfg /change standby-timeout-ac 0`
   - Gunakan WiFi 5 GHz atau kabel LAN bila memungkinkan.
   - Pause Windows Update selama acara.

## Menjalankan acara

1. Dobel-klik **`mulai-acara.bat`**.
2. Script akan membuka tiga jendela:
   - **Server** — `php artisan serve --host=0.0.0.0 --port=8000`
   - **Queue** — pemroses impor/ekspor Excel
   - **Scheduler** — penutupan pemilihan otomatis dan backup terjadwal
3. Bagikan alamat yang tertera di jendela script ke perangkat pemilih.
4. **Jangan tutup ketiga jendela tersebut** selama acara.
5. Jika port 8000 sudah dipakai, script menganggap server sudah berjalan dan langsung membuka browser.

## Selama pemungutan

- Jangan menjalankan **ekspor Excel, cetak PDF massal, atau backup** saat pemilih sedang aktif memilih. `php artisan serve` memproses satu permintaan dalam satu waktu; tugas berat bisa membuat pemilih menunggu.
- Kalau pemilih idle lebih dari 10 menit, sesi berakhir otomatis. Minta mereka login ulang.
- Pantau halaman **Pantau** dan **Admin Aktif** dari satu perangkat admin.
- Jangan menutup laptop atau membiarkannya sleep.

## Setelah acara

1. Buat backup terakhir dari menu **Backup**, lalu unduh.
2. Ekspor hasil pemilihan bila diperlukan.
3. Tutup jendela Server, Queue, dan Scheduler.
4. Simpan backup di tempat aman, bukan hanya di laptop ini.

## Jika ada masalah

| Gejala | Penyebab umum | Solusi |
|---|---|---|
| HP tidak bisa membuka alamat | Firewall Windows | Jalankan `izinkan-firewall.bat` sebagai Administrator |
| HP tidak bisa membuka alamat | Beda jaringan / IP salah | Pastikan HP dan laptop di WiFi yang sama; lihat IP di jendela script |
| HP tidak bisa membuka alamat | AP/client isolation di router | Matikan "AP Isolation"/"Client Isolation" di pengaturan router, atau gunakan router lain |
| Alamat berubah setelah laptop restart | IP DHCP berubah | Lihat IP baru di jendela script, atau minta IP tetap ke admin jaringan |
| Halaman blank atau tanpa gaya | `public/hot` muncul lagi / aset belum dibuild | Jalankan `npm run build`, hapus `public/hot`, restart server |
| Impor Excel berhenti di "menunggu" | Queue worker tidak berjalan | Jalankan `mulai-acara.bat` atau `php artisan queue:listen --tries=1 --timeout=600` |
| Status pemilihan tidak menutup otomatis | Scheduler tidak berjalan | Jalankan `php artisan schedule:work` |
| "Sesi Anda berakhir" | Idle 10 menit | Login ulang; tidak ada suara yang hilang |
| Error 500 | Ada masalah aplikasi | Cek `storage/logs/laravel-*.log`; jangan menyalakan `APP_DEBUG` di acara |

## Keamanan

- Jangan membuka aplikasi ini ke internet; cukup jaringan lokal.
- Ganti password admin bawaan.
- Gunakan WiFi sekolah yang tepercaya dan, bila memungkinkan, password WiFi yang hanya diketahui panitia.
- Login memakai NIS + kode kartu; jangan membagikan kode kartu di grup umum.
- Backup database secara berkala; file backup berisi data pemilih.

## Jika kode diubah lagi

Setiap kali ada perubahan tampilan/frontend:

```bash
npm run build
del public\hot
php artisan evoting:cek
```

Setiap kali `.env` diubah, restart server (dan jalankan `php artisan config:clear` bila pernah memakai `config:cache`).
