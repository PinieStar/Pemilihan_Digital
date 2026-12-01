<?php

namespace App\Support;

use Illuminate\Support\Str;

/**
 * Pola nama berkas Excel/PDF di satu tempat, supaya unduhan langsung dan
 * ekspor latar belakang tidak berbeda gaya.
 *
 *   hasil-{nama-pemilihan}-{YYYYMMDD}.xlsx           unduhan langsung
 *   hasil-{nama-pemilihan}-{YYYYMMDD-HHMMSS}.xlsx    disimpan di server (tugas)
 *   template-impor-{pemilih|kandidat}.xlsx           template impor
 */
final class NamaBerkas
{
    /** $namaPemilihan null = semua pemilihan. */
    public static function hasil(?string $namaPemilihan, string $ekstensi, bool $denganJam = false): string
    {
        $bagian = $namaPemilihan === null
            ? 'semua-pemilihan'
            : (Str::slug($namaPemilihan) ?: 'pemilihan');

        $waktu = now()->format($denganJam ? 'Ymd-His' : 'Ymd');

        return "hasil-{$bagian}-{$waktu}.{$ekstensi}";
    }

    public static function templateImpor(string $objek): string
    {
        return "template-impor-{$objek}.xlsx";
    }
}
