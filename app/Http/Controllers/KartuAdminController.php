<?php

namespace App\Http\Controllers;

use App\Models\Admin;
use App\Models\CatatanAktivitas;
use App\Models\Pengaturan;
use Barryvdh\DomPDF\Facade\Pdf;
use Illuminate\Http\Request;

/**
 * Cetak Kartu Admin (nama, email, peran, dan password).
 *
 * Hanya Super Admin yang boleh membuka data ini. Password login tetap berupa
 * hash; yang dicetak berasal dari salinan terenkripsi `kata_sandi_kartu`.
 * Admin lama yang belum punya salinan akan tercetak dengan catatan agar
 * Super Admin mengatur ulang password-nya lebih dulu.
 *
 * Setiap pencetakan dicatat di audit log.
 */
class KartuAdminController extends Controller
{
    public function cetak(Request $request)
    {
        $pengakses = $request->user('admin');

        abort_unless(
            $pengakses?->adalahSuperAdmin(),
            403,
            'Kartu admin hanya dapat dicetak oleh Super Admin.'
        );

        $query = Admin::orderBy('peran')->orderBy('nama');

        // Filter opsional: hanya kartu admin tertentu (dari halaman Kelola Admin).
        if ($request->filled('ids')) {
            $ids = array_filter(explode(',', (string) $request->query('ids')), 'is_numeric');
            abort_if(empty($ids), 422, 'Daftar admin tidak valid.');
            $query->whereIn('id', $ids);
        }

        $daftar = $query->get(['id', 'nama', 'email', 'peran', 'kata_sandi_kartu']);

        abort_if($daftar->isEmpty(), 404, 'Tidak ada data admin untuk dicetak.');

        // Dekripsi hanya di sini. Admin lama tanpa salinan (atau APP_KEY berubah)
        // tetap tercetak, dengan keterangan perlu atur ulang password.
        $tanpaSandi = 0;
        $admin = $daftar->map(function (Admin $a) use (&$tanpaSandi) {
            $sandi = $a->kataSandiKartuAman();
            $sandi === null && $tanpaSandi++;

            return (object) [
                'nama' => $a->nama,
                'email' => $a->email,
                'peran' => $a->labelPeranAdmin(),
                'sandi' => $sandi,
            ];
        });

        $cakupan = $request->filled('ids')
            ? count($admin).' admin terpilih'
            : 'semua admin';
        CatatanAktivitas::catat(
            'admin.cetak_kartu',
            "Mencetak kartu admin ({$cakupan}), {$admin->count()} kartu"
            .($tanpaSandi > 0 ? ", {$tanpaSandi} di antaranya belum punya salinan password" : '').'.'
        );

        $pdf = Pdf::loadView('exports.kartu-admin', [
            'admin' => $admin,
            'sekolah' => Pengaturan::namaSekolah(),
        ])->setPaper($this->ukuranF4(), 'portrait');

        // Bawaan: pratinjau di browser. Tambahkan ?unduh=1 untuk mengunduh file.
        return $request->boolean('unduh')
            ? $pdf->download('kartu-admin.pdf')
            : $pdf->stream('kartu-admin.pdf');
    }

    /**
     * Ukuran kertas F4 (215 x 330 mm), dalam satuan poin PDF (1 mm = 2.83465 pt).
     * Sama dengan kartu pemilih supaya hasil cetaknya seragam.
     */
    private function ukuranF4(): array
    {
        return [0.0, 0.0, 609.45, 935.43];
    }
}
