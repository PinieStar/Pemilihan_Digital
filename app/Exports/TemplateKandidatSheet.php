<?php

namespace App\Exports;

use Maatwebsite\Excel\Concerns\FromArray;
use Maatwebsite\Excel\Concerns\WithColumnWidths;
use Maatwebsite\Excel\Concerns\WithCustomValueBinder;
use Maatwebsite\Excel\Concerns\WithHeadings;
use Maatwebsite\Excel\Concerns\WithStyles;
use Maatwebsite\Excel\Concerns\WithTitle;
use PhpOffice\PhpSpreadsheet\Cell\StringValueBinder;
use PhpOffice\PhpSpreadsheet\Style\Alignment;
use PhpOffice\PhpSpreadsheet\Style\NumberFormat;
use PhpOffice\PhpSpreadsheet\Worksheet\Worksheet;

/**
 * Sheet "Data" pada template impor kandidat.
 * Kolom: nomor_urut, nama_kandidat, visi, misi.
 */
class TemplateKandidatSheet extends StringValueBinder implements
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
        return ['nomor_urut', 'nama_kandidat', 'visi', 'misi'];
    }

    public function array(): array
    {
        return [
            ['01', 'Andi Pratama', 'Mewujudkan OSIS yang aktif dan inklusif', "Mengadakan kegiatan rutin\nMenambah ekstrakurikuler baru"],
            ['02', 'Budi Santoso', 'OSIS yang transparan', "Laporan keuangan terbuka\nForum aspirasi siswa"],
        ];
    }

    public function columnWidths(): array
    {
        return ['A' => 12, 'B' => 28, 'C' => 45, 'D' => 45];
    }

    public function styles(Worksheet $sheet): array
    {
        GayaExcel::bekukanHeader($sheet);

        $sheet->getStyle('A:A')->getNumberFormat()->setFormatCode(NumberFormat::FORMAT_TEXT);
        $sheet->getStyle('A2:D200')->getAlignment()
            ->setVertical(Alignment::VERTICAL_TOP)->setWrapText(true);

        return ['A1:D1' => GayaExcel::header()];
    }
}
