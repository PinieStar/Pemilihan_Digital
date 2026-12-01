<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="UTF-8">
    <title>Kartu Admin</title>
    <style>
        @page { margin: 14mm 12mm; }
        body { font-family: DejaVu Sans, sans-serif; font-size: 13px; color: #1f2937; }

        /* Kop memakai tabel, bukan flexbox: DomPDF belum meratakan
           justify-content dengan benar sehingga teks kanan menempel ke judul. */
        .kop-kelas {
            width: 100%; border-collapse: collapse;
            background: #7f1d1d; color: #fff; border-radius: 8px;
            margin-bottom: 5mm;
        }
        .kop-kelas td { padding: 9px 16px; vertical-align: middle; }
        .kop-kelas .nama-kelas { font-size: 17px; font-weight: bold; }
        .kop-kelas .jumlah { font-size: 11px; opacity: .85; text-align: right; }

        /* 2 kolom x 4 baris = 8 kartu per halaman F4, sama seperti kartu pemilih.
           Tinggi kartu diberi ruang lebih karena email admin biasanya panjang
           dan bisa turun menjadi dua baris. */
        .grid { width: 100%; border-collapse: separate; border-spacing: 5mm; table-layout: fixed; }
        .grid td { vertical-align: top; padding: 0; }

        .kartu {
            border: 2px dashed #9ca3af;
            border-radius: 8px;
            padding: 10px 14px;
            height: 58mm;
            box-sizing: border-box;
            overflow: hidden;
        }
        .kartu .judul {
            font-size: 10px; text-transform: uppercase; letter-spacing: 1.2px;
            color: #ffffff; background: #7f1d1d; padding: 2px 8px; border-radius: 4px;
            display: inline-block; margin-bottom: 5px;
        }
        .kartu .nama {
            font-size: 17px; font-weight: bold; line-height: 1.15;
            margin: 0 0 1px; word-wrap: break-word;
        }
        .kartu .peran { font-size: 12px; color: #6b7280; margin: 0 0 6px; }
        .kartu table.data { width: 100%; border-collapse: collapse; }
        .kartu table.data td { padding: 2px 0; font-size: 12px; line-height: 1.3; }
        .kartu table.data td.k { width: 22%; color: #6b7280; }
        .kartu table.data td.v { font-weight: bold; word-wrap: break-word; overflow-wrap: break-word; }
        .kartu table.data td.sandi { font-size: 15px; letter-spacing: 0.5px; }
        .kartu .catatan { font-size: 8px; color: #b91c1c; font-weight: bold; margin-top: 5px; }

        /* Nama/email yang panjang (mis. email sekolah yang panjang) memakai
           versi lebih rapat supaya isi tetap berada di dalam kartu. */
        .kartu.padat { padding: 8px 12px; }
        .kartu.padat .judul { font-size: 9px; margin-bottom: 4px; }
        .kartu.padat .nama { font-size: 14px; }
        .kartu.padat .peran { font-size: 11px; margin-bottom: 4px; }
        .kartu.padat table.data td { font-size: 10px; padding: 1.5px 0; }
        .kartu.padat table.data td.sandi { font-size: 13px; }
        .kartu.padat .catatan { font-size: 7px; margin-top: 4px; }
    </style>
</head>
<body>
    @php
        /* DomPDF tidak memotong kata panjang tanpa spasi (mis. email sekolah
           yang panjang). Teks dipecah menjadi beberapa baris pada tanda . @ - _
           agar tidak keluar dari kartu; token yang masih terlalu panjang
           dipotong paksa. Teks yang sudah punya spasi dibiarkan membungkus
           sendiri. */
        $barisTeks = function (?string $teks, int $per): string {
            $teks = (string) $teks;

            if ($teks === '' || mb_strlen($teks) <= $per || str_contains($teks, ' ')) {
                return e($teks);
            }

            $token = preg_split('/(?<=[.@_-])/u', $teks, -1, PREG_SPLIT_NO_EMPTY) ?: [$teks];
            $baris = [];
            $sekarang = '';

            foreach ($token as $bagian) {
                while (mb_strlen($bagian) > $per) {
                    if ($sekarang !== '') {
                        $baris[] = $sekarang;
                        $sekarang = '';
                    }
                    $baris[] = mb_substr($bagian, 0, $per);
                    $bagian = mb_substr($bagian, $per);
                }

                if ($sekarang !== '' && mb_strlen($sekarang) + mb_strlen($bagian) > $per) {
                    $baris[] = $sekarang;
                    $sekarang = '';
                }

                $sekarang .= $bagian;
            }

            if ($sekarang !== '') {
                $baris[] = $sekarang;
            }

            return implode('<br>', array_map(fn (string $b) => e($b), $baris));
        };
    @endphp

    {{-- Dikelompokkan per peran supaya kartu mudah dibagikan dan disortir.
         Kop diulang di setiap halaman agar tumpukan kartu lepas tetap jelas. --}}
    @foreach($admin->groupBy(fn ($orang) => $orang->peran ?: 'Tanpa Peran') as $namaPeran => $anggotaPeran)
        @foreach($anggotaPeran->chunk(8) as $halaman)
            <div @if(!$loop->parent->first || !$loop->first) style="page-break-before: always;" @endif>
                <table class="kop-kelas">
                    <tr>
                        <td class="nama-kelas">Kartu Admin: {{ $namaPeran }}</td>
                        <td class="jumlah">{{ $sekolah }} &middot; {{ $anggotaPeran->count() }} admin</td>
                    </tr>
                </table>
                <table class="grid">
                    @foreach($halaman->chunk(2) as $baris)
                        <tr>
                            @foreach($baris as $orang)
                                @php($padat = mb_strlen($orang->nama) > 40 || mb_strlen($orang->email) > 45)
                                <td style="width: 50%;">
                                    <div class="kartu {{ $padat ? 'padat' : '' }}">
                                        <span class="judul">Kartu Admin</span>
                                        <p class="nama">{{ $orang->nama }}</p>
                                        <p class="peran">{{ $orang->peran }}</p>
                                        <table class="data">
                                            <tr><td class="k">Email</td><td class="v">: {!! $barisTeks($orang->email, $padat ? 38 : 26) !!}</td></tr>
                                            <tr>
                                                <td class="k">Password</td>
                                                <td class="v sandi">: {!! $barisTeks($orang->sandi ?? '(belum tersedia, atur ulang)', $padat ? 24 : 20) !!}</td>
                                            </tr>
                                        </table>
                                        <p class="catatan">RAHASIA. Jangan bagikan kartu ini ke orang lain.</p>
                                    </div>
                                </td>
                            @endforeach
                            @if($baris->count() < 2)
                                <td style="width: 50%;"></td>
                            @endif
                        </tr>
                    @endforeach
                </table>
            </div>
        @endforeach
    @endforeach
</body>
</html>
