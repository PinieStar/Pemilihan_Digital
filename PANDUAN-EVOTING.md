# Panduan E-Voting
**Untuk Pemilih, Pengelola, dan Panitia**

> Dokumen ini menjelaskan cara kerja, aturan, dan prosedur operasional aplikasi E-Voting sekolah. Panduan disusun untuk dua kelompok utama: **pemilih** dan **admin** (Super Admin, Panitia, dan Pengawas).

| Informasi | Keterangan |
|---|---|
| Versi dokumen | 1.0 |
| Terakhir diperbarui | 5 Desember 2026 |
| Lingkungan penggunaan | Jaringan lokal sekolah (LAN/Wi-Fi) |
| Login pemilih | NIS + kode kartu |
| Login admin | Email + password |

---

## Daftar Isi

1. [Tentang aplikasi](#1-tentang-aplikasi)
2. [Peran pengguna dan hak akses](#2-peran-pengguna-dan-hak-akses)
3. [Panduan pemilih](#3-panduan-pemilih)
4. [Panduan admin](#4-panduan-admin)
5. [Peta menu admin](#5-peta-menu-admin)
6. [Keamanan dan kerahasiaan suara](#6-keamanan-dan-kerahasiaan-suara)
7. [Kekuatan dan keterbatasan](#7-kekuatan-dan-keterbatasan)
8. [Materi sosialisasi dan FAQ](#8-materi-sosialisasi-dan-faq)
9. [Checklist operasional](#9-checklist-operasional)
10. [Catatan teknis untuk operator](#10-catatan-teknis-untuk-operator)

---

## 1. Tentang Aplikasi

Aplikasi E-Voting adalah **sistem pemilihan digital berbasis web untuk sekolah**. Satu instalasi dapat menangani beberapa pemilihan sekaligus, misalnya:

- pemilihan ketua OSIS,
- pemilihan ketua kelas,
- pemilihan ketua organisasi,
- atau pemilihan lain yang diselenggarakan pada periode yang sama.

### Prinsip utama

- **Satu pemilih, satu suara per pemilihan.**
- **Suara bersifat rahasia.** Sistem mencatat siapa yang sudah memilih, tetapi tidak menyimpan siapa memilih kandidat mana.
- **Hanya pemilih yang terdaftar** di suatu pemilihan yang dapat memberikan suara.
- **Pilihan bersifat final.** Setelah dikirim, suara tidak dapat diubah atau dibatalkan.
- **Semua tindakan penting admin tercatat** dalam catatan aktivitas.
- **Hasil tidak ditampilkan ke publik.** Hasil hanya dapat diakses melalui panel admin dan mode layar besar yang dikendalikan panitia.

### Alamat halaman

Alamat bergantung pada konfigurasi server, misalnya:

| Halaman | Contoh alamat |
|---|---|
| Login pemilih dan admin | `http://alamat-server/login` |
| Daftar pemilihan pemilih | `http://alamat-server/user/pemilihan` |
| Panel admin | `http://alamat-server/admin` |
| Layar besar | `http://alamat-server/admin/layar-besar` |

### Teknologi

Aplikasi dibangun dengan Laravel, Inertia.js, dan React. Data disimpan di MySQL/MariaDB atau SQLite. Fitur impor/ekspor besar dan backup terjadwal membutuhkan **queue worker** dan **scheduler** yang berjalan di server.

---

## 2. Peran Pengguna dan Hak Akses

| Peran | Login dengan | Tugas utama | Batasan |
|---|---|---|---|
| **Pemilih** | NIS + kode kartu | Melihat pemilihan yang diikuti dan memilih kandidat | Hanya pemilihan yang terdaftar, hanya saat berlangsung, sekali, dan final |
| **Super Admin** | Email + password | Mengelola seluruh sistem, akun admin, backup/restore, dan kerahasiaan hasil | Pemegang akses tertinggi; akun harus dijaga ketat |
| **Panitia** | Email + password | Menyiapkan data, mengelola pemilihan/kandidat/pemilih, kendali hari-H, hasil, backup, audit | Tidak dapat mengelola akun admin, tidak dapat restore database, tidak dapat mengubah mode kerahasiaan hasil |
| **Pengawas** | Email + password | Memantau dashboard, partisipasi, dan hasil | Hanya membaca; tidak dapat mengubah data atau mengekspor |

### Istilah yang dipakai

- **Pengelola** = Super Admin, penanggung jawab sistem.
- **Panitia** = operator harian yang menyiapkan dan menjalankan acara.
- **Pengawas** = pihak yang memantau jalannya pemilihan tanpa mengubah data.

### Ringkasan izin

| Fitur | Super Admin | Panitia | Pengawas |
|---|:---:|:---:|:---:|
| Dashboard | Ya | Ya | Ya |
| Melihat hasil | Ya | Ya | Ya |
| Ekspor PDF/Excel | Ya | Ya | Tidak |
| Mengelola pemilihan | Ya | Ya | Tidak |
| Mengelola kandidat | Ya | Ya | Tidak |
| Mengelola pemilih dan kelas | Ya | Ya | Tidak |
| Mencetak kartu pemilih dan melihat kode kartu | Ya | Ya | Tidak |
| Kendali hari-H (pengumuman/jeda) | Ya | Ya | Tidak |
| Memantau partisipasi | Ya | Ya | Ya |
| Memutus sesi pemilih | Ya | Ya | Tidak |
| Backup/unduh backup | Ya | Ya | Tidak |
| Restore database | Ya | Tidak | Tidak |
| Catatan aktivitas | Ya | Ya | Tidak |
| Pengaturan sekolah/aplikasi | Ya | Ya | Tidak |
| Mengubah kerahasiaan hasil | Ya | Tidak | Tidak |
| Mengelola akun admin | Ya | Tidak | Tidak |
| Melihat admin online | Ya | Tidak | Tidak |
| Mengelola keamanan akun sendiri | Ya | Ya | Ya |

---

## 3. Panduan Pemilih

### 3.1 Sebelum memilih

1. Terima **kartu pemilih** dari panitia.
2. Kartu berisi **NIS** dan **kode kartu**.
3. Jaga kerahasiaan kode kartu. Kode tersebut berfungsi seperti password.
4. Pastikan nama dan NIS pada kartu sesuai dengan identitas Anda.
5. Jika kartu hilang, rusak, atau kode tidak terbaca, segera hubungi panitia.

### 3.2 Login

1. Buka alamat aplikasi di browser.
2. Pada halaman login, masukkan:
   - **NIS** pada kolom identitas,
   - **kode kartu** pada kolom password.
3. Tekan tombol masuk.
4. Jika berhasil, Anda akan diarahkan ke halaman daftar pemilihan.

> Admin juga menggunakan halaman login yang sama, tetapi memasukkan **email** dan password admin. Sistem yang membedakan peran.

### 3.3 Melihat daftar pemilihan

Pada halaman daftar pemilihan, pemilih dapat melihat:

- pemilihan yang diikuti,
- jadwal pemilihan,
- jumlah kandidat,
- status sudah atau belum memilih,
- pengumuman dari panitia,
- progres jumlah pemilihan yang telah diselesaikan.

Pemilih **tidak melihat pemilihan yang tidak didaftarkan oleh panitia**.

### 3.4 Memilih kandidat

1. Pilih salah satu pemilihan yang tersedia.
2. Baca profil kandidat: nomor urut, nama, foto, visi, dan misi.
3. Pilih satu kandidat.
4. Periksa kembali pilihan pada jendela konfirmasi.
5. Tekan tombol konfirmasi untuk mengirim suara.

Setelah suara dikirim:

- suara **tidak dapat diubah**,
- pemilih tidak dapat memilih lagi pada pemilihan yang sama,
- sistem menampilkan halaman terima kasih.

### 3.5 Setelah memilih

- Jika masih ada pemilihan lain yang belum dipilih, tersedia tombol untuk melanjutkan.
- Jika semua pemilihan sudah selesai, sistem menghitung mundur sekitar **8 detik** lalu logout otomatis.
- Logout otomatis penting agar komputer lab tidak tertinggal dalam keadaan terbuka.

### 3.6 Aturan penting

- **Satu pemilih hanya bisa memilih sekali per pemilihan.**
- Pemilih boleh mengikuti lebih dari satu pemilihan, tetapi tetap hanya satu suara di masing-masing pemilihan.
- **Tidak ada pilihan abstain.** Jika pemilih tidak memberikan suara, panitia dapat menandainya sebagai tidak hadir untuk keperluan rekap.
- Tombol memilih hanya aktif jika:
  - pemilihan berstatus aktif,
  - waktu sekarang berada dalam jadwal,
  - panitia tidak sedang menjeda pemungutan,
  - pemilih terdaftar pada pemilihan tersebut,
  - pemilih belum pernah memilih.
- Jika tidak ada aktivitas selama **10 menit** (default), sesi pemilih otomatis berakhir.
- Setelah **5 kali gagal login**, akun dikunci sementara sekitar **60 detik**.

### 3.7 Jika mengalami kendala

| Masalah | Yang harus dilakukan |
|---|---|
| Lupa kode kartu | Hubungi panitia untuk penerbitan kode baru |
| Kartu hilang | Hubungi panitia; jangan memakai kartu milik orang lain |
| NIS tidak dikenali | Pastikan NIS benar, lalu hubungi panitia |
| Tombol memilih tidak aktif | Periksa jadwal, status jeda, dan status pemilihan; hubungi panitia jika tetap terkendala |
| Sudah memilih tetapi ingin mengubah | Tidak dapat dilakukan; suara bersifat final |
| Layar tertutup atau logout sendiri | Login kembali jika masih dalam jadwal, atau hubungi panitia |
| Muncul pesan sesi berakhir | Login ulang dengan NIS dan kode kartu |

### 3.8 Kalimat yang dapat disampaikan kepada siswa

> “Login pakai NIS dan kode di kartu. Pilih satu kandidat, lalu konfirmasi. Pilihan tidak bisa diubah. Suara Anda rahasia. Kalau selesai, tunggu logout otomatis atau tekan keluar. Kalau ada masalah, panggil panitia.”

---

## 4. Panduan Admin

Pekerjaan admin dibagi menjadi tiga fase:

1. **Persiapan** — menyiapkan identitas, kelas, pemilih, pemilihan, dan kandidat.
2. **Pelaksanaan** — memantau, mengumumkan, menjeda, dan mengendalikan acara.
3. **Pasca-acara** — mengolah hasil, membuat backup, memeriksa audit, dan mengarsipkan data.

### 4.1 Fase persiapan

#### A. Atur identitas sekolah dan aplikasi

Buka menu **Pengaturan**.

- Isi **nama sekolah**.
- Isi **nama aplikasi** jika ingin mengganti nama bawaan.
- Nama sekolah dipakai pada kop laporan PDF/Excel dan kartu pemilih.
- Nama aplikasi dipakai pada tampilan aplikasi.

#### B. Siapkan kelas

Buka menu **Kelas**.

- Tambahkan kelas jika belum ada.
- Kelas juga dapat tersinkron otomatis dari data pemilih.
- Nama kelas dapat diperbaiki atau digabung jika terjadi duplikat.
- Menghapus kelas tidak menghapus pemilih; kelas pada pemilih akan dikosongkan.

#### C. Masukkan data pemilih

Buka menu **Data Pemilih**.

Pilihan pengisian:

1. **Tambah satu per satu** untuk jumlah kecil.
2. **Impor Excel** untuk jumlah besar.

Kolom resmi impor pemilih:

| Kolom | Wajib | Keterangan |
|---|:---:|---|
| `nama` | Ya | Nama lengkap pemilih |
| `nis` | Ya | Nomor induk siswa, harus unik |
| `kelas` | Tidak | Nama kelas; sebaiknya diisi agar rekap per kelas akurat |
| `kode_kartu` | Tidak | Jika kosong, sistem membuat kode acak |

Ketentuan impor:

- File dapat berupa `.xlsx`, `.xls`, atau `.csv`.
- Baris yang tidak valid atau NIS-nya kembar akan dilewati dan dilaporkan beserta nomor barisnya.
- Baris lain tetap diproses.
- Impor besar dapat dijalankan di latar belakang melalui queue.
- Template impor dapat diunduh dari halaman Data Pemilih.

#### D. Cetak kartu pemilih

Dari menu **Data Pemilih**:

- Cetak kartu untuk **semua pemilih**, **satu kelas**, atau **pemilih tertentu**.
- Kartu berisi NIS dan kode kartu.
- Ukuran kertas yang digunakan adalah **F4 portrait**.
- Kode kartu bersifat rahasia; bagikan hanya kepada pemilih yang bersangkutan.
- Melihat kode kartu membutuhkan izin khusus dan setiap pembukaan dicatat di audit log.

#### E. Daftarkan pemilih ke pemilihan

1. Buka data pemilih.
2. Pilih **Kelola pendaftaran pemilihan**.
3. Centang pemilihan yang diikuti.
4. Simpan.

Catatan:

- Satu pemilih boleh mengikuti beberapa pemilihan.
- Pemilih yang sudah memberikan suara **tidak dapat dikeluarkan** dari pemilihan tersebut.
- Pemilih yang sudah memberikan suara juga **tidak dapat dihapus**.

#### F. Buat pemilihan

Buka menu **Pemilihan**.

Isi data berikut:

- nama pemilihan,
- deskripsi,
- tanggal mulai dan tanggal selesai,
- jam mulai dan jam selesai.

Status di database hanya **aktif** atau **nonaktif**, tetapi tampilan admin menampilkan keadaan sebenarnya:

| Keadaan | Arti |
|---|---|
| **Akan mulai** | Aktif, tetapi jadwal belum dimulai |
| **Berlangsung** | Aktif dan berada dalam jadwal |
| **Dijeda** | Aktif, tetapi panitia mengaktifkan jeda darurat |
| **Selesai** | Waktu selesai sudah lewat |
| **Nonaktif** | Belum diaktifkan atau dinonaktifkan panitia |
| **Diarsipkan** | Pemilihan dihapus dari daftar aktif, tetapi datanya masih tersimpan |

Ketentuan penting:

- Status **Aktif** tidak otomatis membuat pemilihan bisa dipilih. Suara hanya diterima jika tanggal dan jamnya sesuai.
- Sistem menolak suara setelah waktu selesai, meskipun panitia lupa menonaktifkan pemilihan.
- Pemilihan yang sudah lewat waktu akan ditutup otomatis oleh scheduler.
- Sebelum mengaktifkan pemilihan, pastikan sudah ada kandidat dan peserta.
- Gunakan tombol **Atur peserta** untuk membuka daftar pemilih yang terdaftar pada pemilihan tersebut.

#### G. Tambahkan kandidat

Buka menu **Kandidat**.

- Tambahkan kandidat secara manual atau melalui impor Excel.
- Setiap kandidat memiliki **nomor urut unik** dalam satu pemilihan.
- Isi nama, foto, visi, dan misi.
- Kandidat yang sudah memiliki suara tidak dapat dihapus atau dipindahkan ke pemilihan lain.

Kolom impor kandidat:

| Kolom | Wajib | Keterangan |
|---|:---:|---|
| `nomor_urut` | Ya | Harus unik dalam satu pemilihan |
| `nama_kandidat` | Ya | Nama kandidat |
| `visi` | Tidak | Visi kandidat |
| `misi` | Tidak | Misi kandidat |

#### H. Periksa kesiapan dan buat backup

Sebelum acara:

1. Jalankan pemeriksaan kesiapan:

   ```bash
   php artisan evoting:cek
   ```

2. Periksa hasil pemeriksaan. Status **GAGAL** wajib diperbaiki; status **PERIKSA** sebaiknya dibenahi.
3. Buat backup database dari menu **Backup**.
4. Unduh backup dan simpan di perangkat lain yang aman.
5. Pastikan password admin bawaan sudah diganti.

### 4.2 Fase pelaksanaan (hari-H)

#### Dashboard

Dashboard menampilkan:

- total pemilihan, pemilih, kandidat, dan suara,
- jumlah suara masuk hari ini,
- persentase partisipasi,
- tren suara per jam,
- partisipasi per kelas,
- daftar kelas yang perlu diingatkan,
- hitung mundur pemilihan terdekat,
- perolehan suara sementara jika tidak disembunyikan,
- sesi pemilih yang sedang aktif,
- indikasi NIS yang login di lebih dari satu perangkat,
- kesehatan backup,
- aktivitas admin terakhir.

Dashboard diperbarui otomatis sekitar **20 detik** sekali.

#### Kendali Hari-H

Menu **Kendali Hari-H** dipakai untuk:

1. **Mengirim pengumuman global**
   - Teks pengumuman tampil sebagai banner di layar pemilih.
   - Tipe tersedia: **info**, **peringatan**, dan **penting**.
   - Pengumuman dapat diaktifkan, diubah, atau dimatikan.

2. **Mengaktifkan jeda darurat**
   - Semua pemilihan aktif berhenti menerima suara.
   - Alasan jeda dapat dicatat.
   - Pemilih yang halaman lamanya masih terbuka tetap tidak dapat mengirim suara karena server memeriksa status jeda.
   - Cabut jeda setelah masalah selesai.

#### Pantau Partisipasi

Menu **Pantau Partisipasi** menampilkan:

- jumlah peserta terdaftar,
- jumlah yang sudah memilih,
- jumlah yang belum memilih,
- persentase partisipasi,
- rekap per kelas,
- laju suara masuk,
- waktu suara terakhir,
- tren partisipasi per jam.

Menu ini **tidak menampilkan pilihan kandidat siapa pun**. Kerahasiaan suara tetap terjaga.

#### Pemilih Online

Menu **Pemilih Online** menampilkan sesi pemilih yang sedang login.

Fitur:

- melihat perangkat dan IP yang digunakan,
- melihat waktu idle,
- mendeteksi NIS yang login di lebih dari satu perangkat,
- memutus sesi pemilih tertentu atau seluruh sesi.

Fitur ini membutuhkan konfigurasi:

```env
SESSION_DRIVER=database
```

Jika tidak menggunakan database session, halaman akan menampilkan pesan bahwa fitur tidak tersedia.

#### Layar Besar

Menu **Layar Besar** digunakan untuk proyektor.

- Menampilkan hasil agregat dan hitung mundur.
- Hanya dapat dibuka oleh admin yang sedang login.
- Tidak ada tautan publik yang bisa dibagikan ke luar.
- Jika mode kerahasiaan hasil aktif, pemilihan yang masih berlangsung tidak ditampilkan.

#### Kerahasiaan hasil sementara

Super Admin dapat mengaktifkan **sembunyikan hasil sementara**.

Selama aktif:

- pemilihan yang masih berlangsung tidak menampilkan perolehan suara di dashboard, halaman hasil, layar besar, maupun ekspor;
- pemilihan yang sudah selesai tetap dapat dilihat;
- pengaturan ini berlaku global.

Tujuan fitur ini adalah menjaga netralitas panitia dan pengawas selama pemungutan masih berjalan.

### 4.3 Fase hasil dan pasca-acara

#### Hasil pemilihan

Buka menu **Hasil Pemilihan**.

- Melihat rekap suara semua pemilihan.
- Melihat peringkat dan persentase per kandidat.
- Melihat deteksi seri di posisi teratas.
- Membuat putaran kedua jika terjadi seri dua kandidat.
- Mengekspor hasil ke PDF atau Excel.
- Menjalankan ekspor latar belakang untuk data besar.

#### Putaran kedua (runoff)

Jika terjadi seri:

- Putaran kedua hanya dapat dibuat jika seri melibatkan **tepat dua kandidat**.
- Putaran kedua dibuat dalam keadaan **nonaktif** agar panitia dapat mengatur jadwal.
- Jadwal awal putaran kedua mengikuti tanggal setelah pemilihan pertama selesai.
- Peserta dan dua kandidat teratas disalin dari pemilihan induk.
- Satu pemilihan induk hanya boleh memiliki satu putaran kedua.
- Pemilihan putaran kedua tidak dapat dijadikan induk untuk putaran berikutnya.

Jika seri melibatkan **tiga kandidat atau lebih**, runoff tidak dapat dibuat. Keputusan harus diambil melalui rapat panitia, undian, atau pemungutan ulang seluruh kandidat.

#### Ekspor hasil

Tersedia:

- **PDF** — laporan hasil untuk dicetak dan diarsipkan.
- **Excel** — laporan hasil untuk pengolahan lebih lanjut.
- **Excel latar** — ekspor dijalankan di latar belakang untuk data besar.

Ekspor membutuhkan izin `export`. Pengawas tidak memiliki izin ini.

#### Backup

Menu **Backup** menyediakan:

- backup manual,
- unduh backup,
- backup terjadwal harian,
- pengaturan jumlah file retensi,
- daftar tugas latar belakang,
- restore database.

Ketentuan backup:

- File backup berformat **`.sql.enc`** dan terenkripsi dengan `APP_KEY`.
- Backup dapat disimpan di server dan diunduh.
- Backup terjadwal berjalan setiap hari pada jam yang dipilih.
- File lama akan dibersihkan sesuai jumlah retensi.
- Backup lama berformat `.sql` hanya dapat diunduh atau dihapus, tidak dapat direstore lewat aplikasi.

#### Restore database

Restore hanya dapat dilakukan oleh **Super Admin**.

Prosedur:

1. Pilih file backup terenkripsi.
2. Ketik ulang nama file persis.
3. Masukkan password akun Super Admin.
4. Sistem otomatis membuat backup pengaman sebelum menimpa data.
5. Proses restore dijalankan.
6. Periksa kembali data setelah restore.

Jangan melakukan restore saat pemungutan sedang berlangsung.

#### Catatan aktivitas

Menu **Catatan Aktivitas** menampilkan audit log admin:

- nama admin,
- jenis aksi,
- deskripsi,
- alamat IP,
- waktu kejadian.

Audit log dapat dicari dan difilter berdasarkan aksi dan rentang waktu. Catatan ini tidak menyimpan pilihan kandidat pemilih.

#### Arsip pemilihan

- Menghapus pemilihan dari daftar aktif akan mengarsipkannya.
- Data pemilihan yang diarsipkan tetap tersimpan dan dapat dipulihkan.
- Hapus permanen hanya dapat dilakukan dengan mengetik nama pemilihan.
- Gunakan arsip sebagai pilihan utama; hapus permanen hanya jika benar-benar diperlukan.

### 4.4 Akun dan keamanan

#### Akun Admin (khusus Super Admin)

Buka menu **Akun Admin**.

- Menambah akun admin.
- Mengubah nama, email, dan peran.
- Mengganti password akun admin.
- Melihat atau membuat ulang password untuk keperluan cetak kartu.
- Mencetak kartu admin.
- Menghapus akun admin.

Perlindungan:

- Super Admin tidak dapat menghapus akunnya sendiri.
- Super Admin terakhir tidak dapat dihapus.
- Super Admin terakhir tidak dapat diturunkan perannya.
- Tindakan melihat atau mengacak password admin dicatat di audit log.

#### Keamanan Akun Saya (semua admin)

Setiap admin dapat:

- mengganti password sendiri dengan verifikasi password lama,
- melihat perangkat yang sedang login sebagai akunnya,
- keluar dari sesi lain,
- keluar dari semua sesi.

#### Admin Online (khusus Super Admin)

Menu **Admin Online** menampilkan admin/panitia yang sedang login:

- nama dan peran,
- alamat IP,
- perangkat,
- waktu login,
- aktivitas terakhir.

Super Admin dapat memutus sesi admin lain. Fitur ini membutuhkan `SESSION_DRIVER=database`.

---

## 5. Peta Menu Admin

| Grup | Menu | Fungsi utama |
|---|---|---|
| **Beranda** | Dashboard | Ringkasan operasional dan pemantauan langsung |
| **1. Persiapan** | Pemilihan | Membuat, mengatur jadwal, mengaktifkan, mengarsipkan, dan memulihkan pemilihan |
| | Kandidat | Menambah, mengubah, mengimpor, dan mengelola foto/visi/misi kandidat |
| | Kelas | Mengelola daftar kelas dan menggabungkan duplikat |
| | Data Pemilih | Mengelola pemilih, impor Excel, cetak kartu, atur peserta, tandai tidak hadir |
| **2. Pelaksanaan** | Kendali Hari-H | Pengumuman global dan jeda darurat |
| | Pantau Partisipasi | Statistik partisipasi tanpa membocorkan pilihan |
| | Pemilih Online | Sesi pemilih aktif, deteksi login ganda, logout paksa |
| **3. Hasil** | Hasil Pemilihan | Rekap, seri, putaran kedua, ekspor |
| | Layar Besar | Tampilan proyektor untuk hasil agregat |
| **Sistem** | Catatan Aktivitas | Audit log admin |
| | Admin Online | Sesi admin/panitia yang sedang login — khusus Super Admin |
| | Backup | Backup, restore, jadwal, tugas latar |
| | Pengaturan | Nama sekolah, nama aplikasi, kerahasiaan hasil — sebagian khusus Super Admin |
| | Akun Admin | Kelola akun dan peran — khusus Super Admin |
| | Keamanan Akun Saya | Ganti password dan kelola sesi sendiri — semua admin |

---

## 6. Keamanan dan Kerahasiaan Suara

### 6.1 Suara dipisahkan dari identitas

Sistem memakai dua catatan berbeda:

- **Partisipasi** mencatat bahwa seorang pemilih sudah memilih di suatu pemilihan.
- **Suara** mencatat pemilihan dan kandidat yang dipilih.

Tabel suara:

- tidak menyimpan nama atau NIS pemilih,
- tidak menyimpan waktu memilih,
- tidak menyimpan alamat IP,
- memakai ID acak, bukan nomor urut yang mudah ditebak.

Dengan pemisahan ini, panitia dapat mengetahui **siapa yang sudah memilih**, tetapi tidak dapat mengetahui **siapa memilih kandidat mana**.

### 6.2 Perlindungan kredensial

- Password admin disimpan sebagai **hash**.
- Kode kartu pemilih disimpan sebagai **hash** untuk login.
- Salinan kode kartu yang dapat dibaca disimpan **terenkripsi** dengan `APP_KEY`, hanya untuk keperluan cetak kartu.
- Setiap pembukaan kode kartu oleh admin dicatat di audit log.
- Password admin juga memiliki salinan terenkripsi untuk keperluan kartu admin; hanya Super Admin yang dapat membukanya.

### 6.3 Perlindungan login

- Maksimal **5 percobaan gagal**, lalu akun dikunci sementara sekitar **60 detik**.
- Tidak ada fitur “ingat saya” untuk admin.
- Login pemilih menggunakan NIS dan kode kartu.
- Pesan kesalahan tidak membocorkan apakah suatu NIS terdaftar atau tidak.
- Sesi pemilih berakhir otomatis setelah idle **10 menit** (default).
- Sesi admin memiliki batas idle **10 menit** dan batas umur absolut **8 jam** (default), sehingga sesi dari hari sebelumnya tidak dapat dipakai lagi.

### 6.4 Pembatasan akses

- Setiap permintaan ke server memeriksa peran dan izin admin.
- Menu yang tidak boleh diakses juga disembunyikan dari tampilan.
- Pengawas tidak dapat mengubah data.
- Panitia tidak dapat mengelola akun admin.
- Hanya Super Admin yang dapat:
  - melakukan restore database,
  - mengubah mode kerahasiaan hasil,
  - mengelola akun admin,
  - melihat admin online.

### 6.5 Audit dan pemulihan

- Aksi penting admin tercatat: perubahan data, ekspor, cetak kartu, pembukaan kode, backup, restore, dan lain-lain.
- Backup database dienkripsi.
- Restore memerlukan konfirmasi nama file, password, dan backup pengaman otomatis.
- Pemilihan yang dihapus masuk ke arsip; hapus permanen harus mengetik nama pemilihan.
- Pemilih atau kandidat yang sudah memiliki suara tidak dapat dihapus seenaknya.

### 6.6 Hal yang harus dijaga

- **`APP_KEY`** harus disimpan aman dan tidak boleh berubah. Jika berubah, backup dan salinan kode kartu tidak dapat dibuka.
- **Kode kartu** bersifat rahasia. Jangan menempelkan daftar kode di tempat umum.
- **Akun Super Admin** memiliki kekuatan besar. Gunakan password yang kuat dan perangkat yang aman.
- **Jaringan** sebaiknya lokal dan tidak diekspos langsung ke internet.
- **Jam server** harus benar dan menggunakan zona waktu yang sesuai (`Asia/Jakarta`).

---

## 7. Kekuatan dan Keterbatasan

### Kekuatan

- Rahasia suara kuat karena identitas pemilih dan isi pilihan disimpan terpisah.
- Kontrol hari-H lengkap: pengumuman, jeda, pemantauan, deteksi login ganda, dan logout paksa.
- Pemisahan peran jelas antara Super Admin, Panitia, dan Pengawas.
- Audit log dan backup terenkripsi memudahkan pertanggungjawaban.
- Impor Excel, cetak kartu, dan ekspor laporan mengurangi pekerjaan manual.
- Tampilan responsif, mendukung mode gelap, dan memiliki pencarian menu.

### Keterbatasan dan hal yang perlu diantisipasi

- Aplikasi dirancang untuk **jaringan lokal sekolah**, bukan untuk dibuka bebas ke internet.
- **Tidak ada tautan hasil publik**; layar besar harus dibuka oleh admin yang login.
- **Belum ada 2FA**; keamanan bergantung pada password admin dan kerahasiaan kartu.
- Super Admin memiliki kekuatan besar, termasuk melihat kata sandi akun admin untuk cetak kartu dan melakukan restore. Akun ini harus benar-benar dijaga.
- Pemilih tidak bisa reset password sendiri; harus lewat panitia.
- Tidak ada tombol abstain; ketidakhadiran dicatat manual oleh panitia.
- Putaran kedua hanya cocok untuk seri dua kandidat.
- **Queue worker dan scheduler harus berjalan** agar impor/ekspor latar dan backup terjadwal berjalan.
- Tanpa scheduler, penutupan otomatis dan backup terjadwal tidak berjalan. Namun, penolakan suara setelah jam selesai tetap bekerja karena dicek langsung oleh server.
- Fitur daftar sesi online membutuhkan `SESSION_DRIVER=database`.
- Backup dan salinan kode kartu bergantung pada `APP_KEY`.
- Hindari ekspor atau pencetakan besar saat pemungutan sedang berlangsung; gunakan fitur latar belakang dan queue.

---

## 8. Materi Sosialisasi dan FAQ

### 8.1 Cara menjelaskan ke tiap audiens

| Audiens | Durasi | Fokus | Pesan kunci |
|---|---:|---|---|
| **Pemilih/siswa** | 5 menit | Login, pilih, konfirmasi, logout | “Satu kali pilih, tidak bisa diubah, suara rahasia, kartu jangan hilang.” |
| **Panitia** | 30–45 menit | Tiga fase kerja dan kendali hari-H | “Persiapan data dulu, aktifkan setelah siap, pantau lewat dashboard, gunakan jeda jika ada masalah, backup sebelum dan sesudah.” |
| **Pengawas** | 10 menit | Dashboard, partisipasi, hasil | “Anda bisa memantau tanpa mengubah data; hasil sementara bisa disembunyikan sampai pemungutan selesai.” |
| **Super Admin** | 15 menit | Akun, keamanan, backup/restore | “Jaga akun dan `APP_KEY`; kelola admin dengan hati-hati; restore hanya dalam keadaan darurat.” |

### 8.2 Demo 5 menit untuk siswa

1. Tunjukkan kartu pemilih.
2. Login dengan akun contoh.
3. Tunjukkan banner pengumuman dan daftar pemilihan.
4. Buka satu pemilihan dan tunjukkan profil kandidat.
5. Klik pilih, tampilkan konfirmasi, lalu halaman terima kasih.
6. Jelaskan bahwa suara final dan rahasia.
7. Tunjukkan proses logout otomatis.

### 8.3 FAQ

**Apakah panitia bisa melihat pilihan saya?**
Tidak. Panitia hanya dapat melihat status sudah atau belum memilih. Isi pilihan tidak disimpan bersama identitas pemilih.

**Apakah saya bisa mengganti pilihan?**
Tidak. Suara bersifat final setelah dikonfirmasi.

**Apakah saya bisa memilih lebih dari satu kali?**
Tidak pada pemilihan yang sama. Anda tetap bisa memilih sekali di setiap pemilihan yang berbeda jika terdaftar.

**Mengapa tombol memilih tidak aktif?**
Kemungkinan penyebab: pemilihan belum dimulai, sudah selesai, sedang dijeda, Anda belum terdaftar, atau Anda sudah memilih.

**Saya lupa kode kartu. Apa yang harus dilakukan?**
Hubungi panitia. Panitia dapat menerbitkan kode baru.

**Apakah hasil bisa dilihat publik?**
Tidak. Hasil hanya dapat diakses melalui panel admin dan mode layar besar yang dikendalikan panitia.

**Apakah suara saya tercatat jika koneksi terputus?**
Jika halaman terima kasih berhasil muncul, suara sudah tercatat. Jika ragu, segera laporkan kepada panitia sebelum meninggalkan komputer.

**Apakah aplikasi bisa dibuka lewat HP?**
Aplikasi berbasis web dan dapat diakses melalui browser pada perangkat yang terhubung ke jaringan. Pelaksanaan pemungutan biasanya diarahkan pada komputer lab yang sudah disiapkan.

---

## 9. Checklist Operasional

### H-7: persiapan data

- [ ] Nama sekolah dan nama aplikasi sudah diatur.
- [ ] Data kelas sudah rapi.
- [ ] Data pemilih sudah dimasukkan atau diimpor.
- [ ] NIS ganda sudah diperiksa.
- [ ] Kode kartu pemilih sudah tersedia.
- [ ] Kartu pemilih sudah dicetak.
- [ ] Pemilihan sudah dibuat.
- [ ] Kandidat sudah dimasukkan.
- [ ] Pemilih sudah didaftarkan ke pemilihan yang sesuai.
- [ ] Password admin bawaan sudah diganti.
- [ ] Akun panitia dan pengawas sudah dibuat sesuai kebutuhan.

### H-1: uji dan pengamanan

- [ ] Login pemilih diuji dengan akun contoh.
- [ ] Proses memilih diuji sampai halaman terima kasih.
- [ ] Login admin diuji.
- [ ] Dashboard dan halaman hasil diuji.
- [ ] Pengumuman dan jeda diuji.
- [ ] Pemilih Online diuji jika memakai database session.
- [ ] Layar besar diuji di proyektor.
- [ ] `php artisan evoting:cek` dijalankan.
- [ ] Backup dibuat dan diunduh.
- [ ] `APP_KEY` disimpan aman.
- [ ] Jam server sudah benar.
- [ ] Web server, queue worker, dan scheduler siap dijalankan.

### Hari-H

- [ ] Web server berjalan.
- [ ] Queue worker berjalan.
- [ ] Scheduler berjalan.
- [ ] Pemilihan sudah diaktifkan sesuai jadwal.
- [ ] Panitia memantau dashboard secara berkala.
- [ ] Pengumuman dikirim jika diperlukan.
- [ ] Jeda digunakan jika terjadi kendala.
- [ ] Login ganda dipantau.
- [ ] Backup sebelum acara tersedia.

### Setelah acara

- [ ] Pemungutan ditutup atau dinonaktifkan.
- [ ] Hasil diperiksa.
- [ ] Hasil diekspor ke PDF/Excel.
- [ ] Backup dibuat dan diunduh.
- [ ] Catatan aktivitas diperiksa.
- [ ] Data yang tidak diperlukan diarsipkan.
- [ ] Perangkat dan sesi admin dikeluarkan.
- [ ] Dokumen hasil diserahkan kepada pihak yang berwenang.

---

## 10. Catatan Teknis untuk Operator

### 10.1 Kebutuhan server

- PHP 8.2 atau lebih baru.
- Composer.
- Node.js dan npm untuk build frontend.
- MySQL/MariaDB atau SQLite.
- Web server (Apache, Nginx, atau server bawaan Laravel untuk pengujian).
- Queue worker dan scheduler untuk fitur latar belakang.

### 10.2 Konfigurasi penting

Contoh konfigurasi `.env` untuk acara:

```env
APP_ENV=production
APP_DEBUG=false
APP_URL=http://alamat-server

DB_CONNECTION=mysql
DB_HOST=127.0.0.1
DB_PORT=3306
DB_DATABASE=evoting
DB_USERNAME=evoting
DB_PASSWORD=password-database

SESSION_DRIVER=database
QUEUE_CONNECTION=database
CACHE_STORE=database

VOTING_IDLE_TIMEOUT=600
VOTING_IDLE_WARNING=60
ADMIN_IDLE_TIMEOUT=600
ADMIN_SESSION_MAX=28800
```

Jangan menyimpan file `.env` di tempat yang dapat diakses publik.

### 10.3 Perintah persiapan

```bash
composer install
npm install
cp .env.example .env
php artisan key:generate
php artisan migrate --seed
npm run build
php artisan evoting:cek
```

### 10.4 Menjalankan layanan

Web server:

```bash
php artisan serve --host=0.0.0.0 --port=8000
```

Queue worker:

```bash
php artisan queue:work
```

Scheduler untuk pengembangan:

```bash
php artisan schedule:work
```

Scheduler untuk server produksi (cron):

```cron
* * * * * cd /path-project && php artisan schedule:run >> /dev/null 2>&1
```

### 10.5 Build frontend

Untuk produksi:

```bash
npm run build
```

Pastikan tidak ada file `public/hot` saat acara, karena file tersebut menandakan mode pengembangan Vite.

### 10.6 Pemeriksaan kesiapan

```bash
php artisan evoting:cek
```

Perintah ini memeriksa konfigurasi, aset, database, data, dan keamanan dasar. Status **GAGAL** wajib diperbaiki sebelum acara.

### 10.7 Sesi dan keamanan

- Gunakan `SESSION_DRIVER=database` agar fitur Pemilih Online dan Admin Online berfungsi.
- Jangan mengubah `APP_KEY` setelah data dan backup dibuat.
- Ganti password admin bawaan sebelum acara.
- Batasi akses server hanya dari jaringan sekolah.
- Jika aplikasi harus diakses dari internet, gunakan HTTPS, firewall, dan hardening server.
- Cadangkan database sebelum pembaruan aplikasi.

### 10.8 Pengujian

```bash
php artisan test
```

Pengujian mencakup antara lain backup/restore, impor/ekspor Excel, jadwal pemilihan, kartu admin, keamanan akun, kerahasiaan hasil, dan kode kartu.

---

## Penutup

Aplikasi ini membantu sekolah menyelenggarakan pemilihan yang **tertib, rahasia, dan dapat dipertanggungjawabkan**. Kunci keberhasilannya bukan hanya pada aplikasi, tetapi juga pada:

1. data pemilih dan kandidat yang rapi,
2. pengaturan jadwal yang benar,
3. pengawasan hari-H yang disiplin,
4. backup sebelum dan sesudah acara,
5. kerahasiaan kartu dan akun admin.

Dokumen ini dapat digunakan sebagai bahan sosialisasi siswa, pelatihan panitia, dan panduan operasional Super Admin.
