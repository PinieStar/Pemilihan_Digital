<?php

namespace App\Imports;

use App\Imports\Concerns\CatatGagalImpor;
use App\Models\Pemilih;
use App\Support\KodePemilih;
use Maatwebsite\Excel\Concerns\SkipsEmptyRows;
use Maatwebsite\Excel\Concerns\SkipsOnFailure;
use Maatwebsite\Excel\Concerns\ToModel;
use Maatwebsite\Excel\Concerns\WithColumnFormatting;
use Maatwebsite\Excel\Concerns\WithHeadingRow;
use Maatwebsite\Excel\Concerns\WithMultipleSheets;
use Maatwebsite\Excel\Concerns\WithValidation;
use PhpOffice\PhpSpreadsheet\Style\NumberFormat;

/**
 * Impor pemilih dari Excel.
 *
 * Kolom resmi : nama, nis, kelas, kode_kartu.
 * Kolom lama  : "password" tetap diterima sebagai kode_kartu, supaya file yang
 *               dibuat dari template lama masih bisa dipakai.
 *
 * Setiap baris divalidasi. Baris yang tidak valid atau NIS-nya kembar dilewati
 * dan dicatat beserta nomor barisnya; baris lain tetap masuk.
 */
class AnggotaImport implements
    ToModel,
    WithHeadingRow,
    SkipsEmptyRows,
    WithColumnFormatting,
    WithValidation,
    SkipsOnFailure,
    WithMultipleSheets
{
    use CatatGagalImpor;

    /** Judul kolom lain yang diterima => nama kolom resmi. */
    private const ALIAS = [
        'nama_lengkap' => 'nama',
        'nama_pemilih' => 'nama',
        'nama_siswa'   => 'nama',
        'kode'         => 'kode_kartu',
        'password'     => 'kode_kartu',
        'kata_sandi'   => 'kode_kartu',
    ];

    private int $sukses = 0;

    private bool $kolomDicek = false;

    /** Kelas yang ditetapkan untuk semua baris impor (opsional). */
    private ?string $kelas;

    /** @var array<string, true> NIS yang sudah terpakai (dari DB maupun dari file ini). */
    private array $nisDipakai = [];

    public function __construct(?string $kelas = null)
    {
        $this->kelas = filled($kelas) ? trim($kelas) : null;

        // Dimuat sekali di awal, bukan satu query per baris.
        foreach (Pemilih::pluck('nis') as $nis) {
            $this->nisDipakai[(string) $nis] = true;
        }
    }

    /**
     * Samakan judul kolom (alias) dan bentuk nilainya: semua teks, tanpa spasi
     * di tepi, kosong menjadi null. Angka dari sel Excel (mis. NIS 12345)
     * ikut menjadi teks supaya lolos aturan "string".
     */
    private function normalisasi(array $baris): array
    {
        foreach (self::ALIAS as $lama => $baku) {
            if (array_key_exists($lama, $baris) && ! filled($baris[$baku] ?? null)) {
                $baris[$baku] = $baris[$lama];
            }
        }

        foreach (['nama', 'nis', 'kelas', 'kode_kartu'] as $kolom) {
            $nilai = isset($baris[$kolom]) ? trim((string) $baris[$kolom]) : '';

            if ($kolom === 'nis') {
                $nilai = ltrim($nilai, "'"); // petik awal yang kadang ditambahkan Excel
            }

            $baris[$kolom] = $nilai === '' ? null : $nilai;
        }

        return $baris;
    }

    /** Dipanggil sebelum validasi tiap baris; $index = nomor baris di Excel. */
    public function prepareForValidation($data, $index)
    {
        $this->barisSaatIni = (int) $index;

        // Cek kolom pada baris mentah, sebelum normalisasi menambahkan kolom kosong.
        if (! $this->kolomDicek) {
            $this->pastikanKolom($data, ['nama', 'nis'], self::ALIAS);
            $this->kolomDicek = true;
        }

        return $this->normalisasi($data);
    }

    public function model(array $row)
    {
        $row = $this->normalisasi($row);
        $nis = $row['nis'];

        // Dicek terhadap daftar di memori, bukan lewat query ulang.
        if (isset($this->nisDipakai[$nis])) {
            $this->catatGagal($this->barisSaatIni, "NIS {$nis} sudah terdaftar");

            return null;
        }

        // Tandai sekalian supaya NIS kembar di dalam satu file ikut tertangkap.
        $this->nisDipakai[$nis] = true;
        $this->sukses++;

        // Kelas dari dropdown (bila dipilih) menang atas kolom Excel.
        $kelas = $this->kelas ?? $row['kelas'];

        // Kode kosong -> dibuatkan kode acak (bukan sama dengan NIS).
        $kode = $row['kode_kartu'] ?? KodePemilih::buat();

        $pemilih = new Pemilih([
            'nama'  => $row['nama'],
            'nis'   => $nis,
            'kelas' => $kelas,
        ]);

        // Hash untuk login + salinan terenkripsi untuk cetak kartu.
        return $pemilih->aturKode($kode);
    }

    public function rules(): array
    {
        return [
            'nama'       => ['required', 'string', 'min:3', 'max:255'],
            'nis'        => ['required', 'string', 'max:255'],
            'kelas'      => ['nullable', 'string', 'max:255'],
            'kode_kartu' => ['nullable', 'string', 'max:100'],
        ];
    }

    public function customValidationMessages()
    {
        return [
            'nama.required'      => 'nama wajib diisi',
            'nama.min'           => 'nama minimal 3 karakter',
            'nama.max'           => 'nama maksimal 255 karakter',
            'nis.required'       => 'NIS wajib diisi',
            'nis.max'            => 'NIS maksimal 255 karakter',
            'kelas.max'          => 'kelas maksimal 255 karakter',
            'kode_kartu.max'     => 'kode kartu maksimal 100 karakter',
        ];
    }

    public function headingRow(): int
    {
        return 1;
    }

    public function getSukses(): int
    {
        return $this->sukses;
    }

    /** Kolom B (nis) dibaca sebagai teks. */
    public function columnFormats(): array
    {
        return [
            'B' => NumberFormat::FORMAT_TEXT,
        ];
    }
}
