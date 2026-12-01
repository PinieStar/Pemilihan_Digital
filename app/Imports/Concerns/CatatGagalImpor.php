<?php

namespace App\Imports\Concerns;

use Maatwebsite\Excel\Validators\Failure;

/**
 * Mencatat baris yang gagal diimpor beserta alasannya, supaya admin tahu
 * baris mana yang perlu diperbaiki (bukan hanya "N gagal").
 *
 * Dipakai bersama oleh AnggotaImport dan KandidatImport. Baris yang gagal
 * validasi dilewati (SkipsOnFailure), jadi baris sebelum dan sesudahnya tetap
 * masuk, dan satu baris salah tidak membatalkan seluruh impor.
 */
trait CatatGagalImpor
{
    /** @var array<int, string[]> nomor baris di Excel => daftar alasan */
    private array $barisGagal = [];

    /** Nomor baris Excel yang sedang diproses (diisi saat validasi). */
    private int $barisSaatIni = 0;

    private function catatGagal(int $baris, string $alasan): void
    {
        $this->barisGagal[$baris][] = $alasan;
    }

    /** Dipanggil Laravel Excel untuk baris yang tidak lolos validasi. */
    public function onFailure(Failure ...$failures)
    {
        foreach ($failures as $failure) {
            foreach ($failure->errors() as $pesan) {
                $this->catatGagal($failure->row(), (string) $pesan);
            }
        }
    }

    /** Jumlah BARIS yang gagal (satu baris dihitung sekali meski salah di beberapa kolom). */
    public function getGagal(): int
    {
        return count($this->barisGagal);
    }

    /** Contoh: "baris 5 (nama wajib diisi), baris 9 (NIS sudah terdaftar) dan 3 baris lainnya". */
    public function ringkasGagal(int $maks = 5): string
    {
        if ($this->barisGagal === []) {
            return '';
        }

        ksort($this->barisGagal);

        $potongan = [];
        foreach ($this->barisGagal as $baris => $alasan) {
            $potongan[] = "baris {$baris} (" . implode('; ', array_unique($alasan)) . ')';
        }

        $tampil = array_slice($potongan, 0, $maks);
        $sisa   = count($potongan) - count($tampil);

        return implode(', ', $tampil) . ($sisa > 0 ? " dan {$sisa} baris lainnya" : '');
    }

    /**
     * Hanya sheet PERTAMA ("Data") yang dibaca. Tanpa ini Laravel Excel membaca
     * semua sheet, sehingga isi sheet "Petunjuk" ikut dianggap data dan gagal.
     */
    public function sheets(): array
    {
        return [0 => $this];
    }

    /**
     * Pastikan kolom wajib ada di baris judul (judul lama/alias dihitung ada);
     * kalau tidak, hentikan dengan pesan jelas. Harus dipanggil dengan baris
     * MENTAH, sebelum normalisasi menambahkan kolom kosong.
     *
     * @param  array<string, string>  $alias  judul lain => nama kolom resmi
     */
    private function pastikanKolom(array $baris, array $wajib, array $alias = []): void
    {
        $hilang = array_values(array_filter($wajib, function ($kolom) use ($baris, $alias) {
            if (array_key_exists($kolom, $baris)) {
                return false;
            }

            foreach ($alias as $lama => $baku) {
                if ($baku === $kolom && array_key_exists($lama, $baris)) {
                    return false;
                }
            }

            return true;
        }));

        if ($hilang !== []) {
            throw new \RuntimeException(
                'kolom wajib tidak ditemukan: ' . implode(', ', $hilang)
                . '. Gunakan template resmi (judul kolom ada di baris pertama sheet Data).'
            );
        }
    }
}
