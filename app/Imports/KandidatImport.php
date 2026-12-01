<?php

namespace App\Imports;

use App\Imports\Concerns\CatatGagalImpor;
use App\Models\Kandidat;
use Maatwebsite\Excel\Concerns\SkipsEmptyRows;
use Maatwebsite\Excel\Concerns\SkipsOnFailure;
use Maatwebsite\Excel\Concerns\ToModel;
use Maatwebsite\Excel\Concerns\WithHeadingRow;
use Maatwebsite\Excel\Concerns\WithMultipleSheets;
use Maatwebsite\Excel\Concerns\WithValidation;

/**
 * Impor kandidat dari Excel untuk SATU pemilihan.
 *
 * Kolom resmi : nomor_urut, nama_kandidat, visi (opsional), misi (opsional).
 * Kolom lama  : "no" dan "nama" tetap diterima.
 *
 * Baris yang tidak valid atau nomor urutnya sudah dipakai (di database maupun
 * di file ini) dilewati dan dicatat beserta nomor barisnya.
 */
class KandidatImport implements ToModel, WithHeadingRow, SkipsEmptyRows, WithValidation, SkipsOnFailure, WithMultipleSheets
{
    use CatatGagalImpor;

    /** Judul kolom lain yang diterima => nama kolom resmi. */
    private const ALIAS = [
        'no'    => 'nomor_urut',
        'nomor' => 'nomor_urut',
        'nama'  => 'nama_kandidat',
    ];

    private int $sukses = 0;

    private bool $kolomDicek = false;

    /** @var array<int, true> nomor urut yang sudah dipakai (termasuk dari file). */
    private array $nomorDipakai = [];

    public function __construct(private int $pemilihanId)
    {
        foreach (Kandidat::where('pemilihan_id', $this->pemilihanId)->pluck('nomor_urut') as $no) {
            $this->nomorDipakai[(int) $no] = true;
        }
    }

    /**
     * Samakan alias, ubah nomor urut ("01", 1, 1.0) menjadi bilangan bulat,
     * dan jadikan teks lain bersih (kosong menjadi null).
     */
    private function normalisasi(array $baris): array
    {
        foreach (self::ALIAS as $lama => $baku) {
            if (array_key_exists($lama, $baris) && ! filled($baris[$baku] ?? null)) {
                $baris[$baku] = $baris[$lama];
            }
        }

        $no = isset($baris['nomor_urut']) ? trim((string) $baris['nomor_urut']) : '';
        $baris['nomor_urut'] = ctype_digit($no) ? (int) $no : ($no === '' ? null : $no);

        foreach (['nama_kandidat', 'visi', 'misi'] as $kolom) {
            $nilai = isset($baris[$kolom]) ? trim((string) $baris[$kolom]) : '';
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
            $this->pastikanKolom($data, ['nomor_urut', 'nama_kandidat'], self::ALIAS);
            $this->kolomDicek = true;
        }

        return $this->normalisasi($data);
    }

    public function model(array $row)
    {
        $row = $this->normalisasi($row);
        $no  = (int) $row['nomor_urut'];

        if (isset($this->nomorDipakai[$no])) {
            $this->catatGagal($this->barisSaatIni, "nomor urut {$no} sudah dipakai");

            return null;
        }

        $this->nomorDipakai[$no] = true;
        $this->sukses++;

        return new Kandidat([
            'pemilihan_id'  => $this->pemilihanId,
            'nama_kandidat' => $row['nama_kandidat'],
            'nomor_urut'    => $no,
            'visi'          => $row['visi'],
            'misi'          => $row['misi'],
        ]);
    }

    public function rules(): array
    {
        return [
            'nomor_urut'    => ['required', 'integer', 'min:1', 'max:999'],
            'nama_kandidat' => ['required', 'string', 'max:255'],
            'visi'          => ['nullable', 'string', 'max:5000'],
            'misi'          => ['nullable', 'string', 'max:5000'],
        ];
    }

    public function customValidationMessages()
    {
        return [
            'nomor_urut.required'    => 'nomor urut wajib diisi',
            'nomor_urut.integer'     => 'nomor urut harus angka bulat',
            'nomor_urut.min'         => 'nomor urut minimal 1',
            'nomor_urut.max'         => 'nomor urut maksimal 999',
            'nama_kandidat.required' => 'nama kandidat wajib diisi',
            'nama_kandidat.max'      => 'nama kandidat maksimal 255 karakter',
            'visi.max'               => 'visi maksimal 5000 karakter',
            'misi.max'               => 'misi maksimal 5000 karakter',
        ];
    }

    public function getSukses(): int
    {
        return $this->sukses;
    }
}
