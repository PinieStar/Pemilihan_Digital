<?php

namespace App\Exports;

use Maatwebsite\Excel\Concerns\WithMultipleSheets;

/**
 * Template impor kandidat: sheet "Data" (dibaca saat impor) + sheet "Petunjuk".
 */
class TemplateKandidatExport implements WithMultipleSheets
{
    public function sheets(): array
    {
        return [
            new TemplateKandidatSheet(),
            new PetunjukSheet(
                [
                    ['nomor_urut', 'Ya', 'Angka bulat mulai 1; boleh ditulis 01, 02. Tidak boleh sama dalam satu pemilihan.', '01'],
                    ['nama_kandidat', 'Ya', 'Nama kandidat. Judul lama "nama" tetap terbaca.', 'Andi Pratama'],
                    ['visi', 'Tidak', 'Satu kalimat atau paragraf.', 'OSIS yang aktif dan inklusif'],
                    ['misi', 'Tidak', 'Satu butir per baris. Di Excel, tekan Alt+Enter untuk pindah baris di dalam sel.', 'Kegiatan rutin'],
                ],
                [
                    'Pemilihan tujuan dipilih di aplikasi saat mengimpor, bukan di dalam file.',
                    'Nomor urut yang sudah dipakai di pemilihan itu (atau kembar di dalam file) dilewati dan dihitung gagal.',
                    'Hapus baris contoh di sheet Data sebelum mengunggah. Sheet Petunjuk ini tidak ikut diimpor.',
                    'Format yang diterima: .xlsx, .xls, atau .csv, maksimal 4 MB.',
                ]
            ),
        ];
    }
}
