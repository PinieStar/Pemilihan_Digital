<?php

namespace App\Exports;

use Maatwebsite\Excel\Concerns\FromArray;
use Maatwebsite\Excel\Concerns\WithColumnWidths;
use Maatwebsite\Excel\Concerns\WithHeadings;
use Maatwebsite\Excel\Concerns\WithStyles;
use Maatwebsite\Excel\Concerns\WithTitle;
use PhpOffice\PhpSpreadsheet\Style\Alignment;
use PhpOffice\PhpSpreadsheet\Worksheet\Worksheet;

/**
 * Sheet "Petunjuk" di setiap template impor: arti tiap kolom, mana yang wajib,
 * dan contoh isinya. Sheet ini selalu berada SETELAH sheet "Data"; proses impor
 * hanya membaca sheet pertama, jadi petunjuk tidak ikut terimpor.
 */
class PetunjukSheet implements FromArray, WithHeadings, WithTitle, WithStyles, WithColumnWidths
{
    /**
     * @param  array<int, array{0:string,1:string,2:string,3:string}>  $kolom  [nama, wajib, keterangan, contoh]
     * @param  string[]  $catatan
     */
    public function __construct(private array $kolom, private array $catatan)
    {
    }

    public function title(): string
    {
        return 'Petunjuk';
    }

    public function headings(): array
    {
        return ['Kolom', 'Wajib', 'Keterangan', 'Contoh'];
    }

    public function array(): array
    {
        $baris = $this->kolom;
        $baris[] = [''];
        $baris[] = ['Catatan'];

        foreach ($this->catatan as $c) {
            $baris[] = ['• ' . $c];
        }

        return $baris;
    }

    public function columnWidths(): array
    {
        return ['A' => 18, 'B' => 9, 'C' => 62, 'D' => 28];
    }

    public function styles(Worksheet $sheet): array
    {
        GayaExcel::bekukanHeader($sheet);

        $jumlah     = count($this->kolom);
        $barisJudul = $jumlah + 3;      // 1 header + data + 1 baris kosong + judul "Catatan"
        $akhir      = $barisJudul + count($this->catatan);

        $sheet->getStyle('A2:D' . ($jumlah + 1))->getAlignment()
            ->setVertical(Alignment::VERTICAL_TOP)->setWrapText(true);
        $sheet->getStyle('A2:A' . ($jumlah + 1))->getFont()->setBold(true);
        $sheet->getStyle('B2:B' . ($jumlah + 1))->getAlignment()->setHorizontal(Alignment::HORIZONTAL_CENTER);

        for ($r = $barisJudul + 1; $r <= $akhir; $r++) {
            $sheet->mergeCells("A{$r}:D{$r}");
            $sheet->getStyle("A{$r}")->getAlignment()->setWrapText(true)->setVertical(Alignment::VERTICAL_TOP);
            $sheet->getRowDimension($r)->setRowHeight(32);
        }

        return [
            'A1:D1'              => GayaExcel::header(),
            'A' . $barisJudul    => ['font' => ['bold' => true]],
        ];
    }
}
