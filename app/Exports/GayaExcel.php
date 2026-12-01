<?php

namespace App\Exports;

use PhpOffice\PhpSpreadsheet\Style\Alignment;
use PhpOffice\PhpSpreadsheet\Style\Fill;
use PhpOffice\PhpSpreadsheet\Worksheet\Worksheet;

/**
 * Gaya bersama semua berkas Excel aplikasi (template impor dan ekspor hasil),
 * supaya header-nya selalu tampil sama: navy, teks putih, rata tengah.
 */
final class GayaExcel
{
    /** Navy yang sama dengan warna aksen di panel admin. */
    public const WARNA_HEADER = '0C4780';

    public static function header(): array
    {
        return [
            'font' => ['bold' => true, 'color' => ['rgb' => 'FFFFFF'], 'size' => 11],
            'fill' => ['fillType' => Fill::FILL_SOLID, 'startColor' => ['rgb' => self::WARNA_HEADER]],
            'alignment' => [
                'horizontal' => Alignment::HORIZONTAL_CENTER,
                'vertical'   => Alignment::VERTICAL_CENTER,
                'wrapText'   => true,
            ],
        ];
    }

    /** Bekukan baris header supaya tetap terlihat saat tabel digulir. */
    public static function bekukanHeader(Worksheet $sheet, int $baris = 1): void
    {
        $sheet->freezePane('A' . ($baris + 1));
        $sheet->getRowDimension($baris)->setRowHeight(24);
    }
}
