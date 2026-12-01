<?php

namespace App\Exports;

use Maatwebsite\Excel\Concerns\FromArray;
use Maatwebsite\Excel\Concerns\WithColumnWidths;
use Maatwebsite\Excel\Concerns\WithCustomValueBinder;
use Maatwebsite\Excel\Concerns\WithHeadings;
use Maatwebsite\Excel\Concerns\WithStyles;
use Maatwebsite\Excel\Concerns\WithTitle;
use PhpOffice\PhpSpreadsheet\Cell\StringValueBinder;
use PhpOffice\PhpSpreadsheet\Style\NumberFormat;
use PhpOffice\PhpSpreadsheet\Worksheet\Worksheet;

/**
 * Sheet "Data" pada template impor pemilih.
 *
 * Semua isi ditulis sebagai TEKS (StringValueBinder) dan kolom NIS diformat
 * teks sampai ke bawah, supaya NIS seperti "12.3450" atau "0012" tidak diubah
 * Excel menjadi angka dan kehilangan nol.
 */
class TemplateAnggotaSheet extends StringValueBinder implements
    FromArray,
    WithHeadings,
    WithTitle,
    WithStyles,
    WithColumnWidths,
    WithCustomValueBinder
{
    public function title(): string
    {
        return 'Data';
    }

    public function headings(): array
    {
        return ['nama', 'nis', 'kelas', 'kode_kartu'];
    }

    public function array(): array
    {
        return [
            ['Andi', '12.3456', '', ''],
            ['Budi', '12.3457', '', ''],
            ['Caca', '12.3458', '', ''],
        ];
    }

    public function columnWidths(): array
    {
        return ['A' => 30, 'B' => 15, 'C' => 20, 'D' => 16];
    }

    public function styles(Worksheet $sheet): array
    {
        GayaExcel::bekukanHeader($sheet);

        // Seluruh kolom B (dan D) berformat teks, termasuk baris yang baru diketik.
        $sheet->getStyle('B:B')->getNumberFormat()->setFormatCode(NumberFormat::FORMAT_TEXT);
        $sheet->getStyle('D:D')->getNumberFormat()->setFormatCode(NumberFormat::FORMAT_TEXT);

        return ['A1:D1' => GayaExcel::header()];
    }
}
