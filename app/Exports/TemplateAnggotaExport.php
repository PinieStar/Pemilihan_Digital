<?php

namespace App\Exports;

use Maatwebsite\Excel\Concerns\WithMultipleSheets;

/**
 * Template impor pemilih: sheet "Data" (dibaca saat impor) + sheet "Petunjuk".
 */
class TemplateAnggotaExport implements WithMultipleSheets
{
    public function sheets(): array
    {
        return [
            new TemplateAnggotaSheet(),
            new PetunjukSheet(
                [
                    ['nama', 'Ya', 'Nama lengkap pemilih, minimal 3 karakter.', 'Andi Pratama'],
                    ['nis', 'Ya', 'Nomor induk siswa, harus unik. Kolom ini berformat teks agar titik dan angka nol di depan tidak hilang.', '12.3456'],
                    ['kelas', 'Tidak', 'Nama kelas. Bila "Kelas tujuan" dipilih saat impor, isian ini diabaikan.', 'XII RPL 1'],
                    ['kode_kartu', 'Tidak', 'Kode kartu yang dicetak di kartu pemilih. Kosongkan agar dibuat otomatis. Judul lama "password" tetap terbaca.', 'K7M2QX'],
                ],
                [
                    'Hapus baris contoh di sheet Data sebelum mengunggah.',
                    'Jangan mengubah judul kolom di baris pertama sheet Data. Sheet Petunjuk ini tidak ikut diimpor.',
                    'Pemilih dengan NIS yang sudah terdaftar (di aplikasi maupun di dalam file ini) dilewati dan dihitung gagal.',
                    'Format yang diterima: .xlsx, .xls, atau .csv, maksimal 4 MB.',
                ]
            ),
        ];
    }
}
