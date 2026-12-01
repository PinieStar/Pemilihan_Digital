<?php

namespace Database\Seeders;

use App\Models\Kandidat;
use App\Models\Kelas;
use App\Models\Pemilih;
use App\Models\Pemilihan;
use App\Models\PesertaPemilihan;
use Illuminate\Database\Seeder;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;

/**
 * Data dummy untuk demo/pengujian.
 *
 * Isi:
 *  - 6 kelas
 *  - 3 pemilihan yang SEMUANYA berlangsung (status aktif + rentang tanggal
 *    mencakup hari ini), jadi bisa langsung dicoba dari halaman pemilih.
 *  - 9 kandidat (3 per pemilihan)
 *  - 60 pemilih beserta pendaftarannya di ketiga pemilihan
 *
 * Semua pemilih memakai kode kartu yang sama: "siswa123"
 * Login pemilih: NIS (mis. 2425001) + kode di atas.
 *
 * Seeder aman dijalankan berulang (updateOrCreate), dan tidak menghapus
 * partisipasi/suara yang sudah ada.
 *
 * Jalankan: php artisan db:seed --class=DataDummySeeder
 */
class DataDummySeeder extends Seeder
{
    /** Kode kartu yang sama untuk semua pemilih dummy (mudah dipakai saat demo). */
    private const KODE_DUMMY = 'siswa123';

    /** Daftar kelas => nama pemilih. Total 60 siswa. */
    private const PEMILIH = [
        'X RPL 1' => [
            'Aditya Pratama',
            'Aisyah Nur Fadillah',
            'Akmal Rizky Saputra',
            'Anisa Putri Maharani',
            'Arif Budiman',
            'Azzahra Salsabila',
            'Bagas Setiawan',
            'Bima Arya Nugraha',
            'Cahaya Ramadhani',
            'Citra Ayu Lestari',
        ],
        'X RPL 2' => [
            'Daniel Simanjuntak',
            'Dewi Anggraini',
            'Dimas Adi Saputra',
            'Dinda Ayu Pertiwi',
            'Eka Nur Hidayah',
            'Fajar Ramadhan',
            'Farah Nabila',
            'Fauzan Akbar',
            'Fitri Handayani',
            'Gilang Permana',
        ],
        'XI RPL 1' => [
            'Hana Zahira',
            'Hendra Wijaya',
            'Indah Permatasari',
            'Intan Nuraini',
            'Irfan Maulana',
            'Jihan Aulia',
            'Kevin Pratama',
            'Laila Sari',
            'Luthfi Hakim',
            'Maura Safitri',
        ],
        'XI TKJ 1' => [
            'Miftahul Huda',
            'Muhammad Fadil',
            'Nabila Zahra',
            'Naufal Rizky',
            'Nia Kurniawati',
            'Nurul Aini',
            'Putra Mahendra',
            'Putri Amelia',
            'Rafi Alfarizi',
            'Rania Salsabila',
        ],
        'XII RPL 1' => [
            'Rendi Saputra',
            'Rina Marlina',
            'Rizky Ramadhan',
            'Sabrina Putri',
            'Salman Alfarizi',
            'Sari Wulandari',
            'Satria Nugraha',
            'Sinta Dewi',
            'Siti Aminah',
            'Syahrul Gunawan',
        ],
        'XII TKJ 1' => [
            'Taufik Hidayat',
            'Tiara Anindya',
            'Ulfa Ramadhani',
            'Vina Oktaviani',
            'Wahyu Setiawan',
            'Wulan Sari',
            'Yafi Pratama',
            'Yoga Aditya',
            'Zahra Nabila',
            'Zaki Maulana',
        ],
    ];

    /**
     * Daftar pemilihan + kandidatnya.
     * Jadwal dihitung di run() supaya seluruh pemilihan selalu berlangsung
     * kapan pun seeder dijalankan.
     */
    private const PEMILIHAN = [
        [
            'nama_pemilihan' => 'Pemilihan Ketua OSIS 2026',
            'deskripsi' => 'Pemilihan Ketua dan Wakil Ketua OSIS SMK periode 2026/2027.',
            'kandidat' => [
                [
                    'nama_kandidat' => 'Raka Pratama & Nadia Safitri',
                    'visi' => 'Mewujudkan OSIS yang aktif, kreatif, dan dekat dengan seluruh siswa.',
                    'misi' => "1. Mengadakan kegiatan ekstrakurikuler yang variatif.\n2. Membuka ruang aspirasi siswa setiap bulan.\n3. Meningkatkan kepedulian sosial antar kelas.",
                ],
                [
                    'nama_kandidat' => 'Dimas Arya & Salsabila Putri',
                    'visi' => 'Menjadikan sekolah yang berprestasi, nyaman, dan berkarakter.',
                    'misi' => "1. Mengadakan bimbingan belajar rutin.\n2. Menambah sarana olahraga dan seni.\n3. Mengadakan lomba antar kelas setiap semester.",
                ],
                [
                    'nama_kandidat' => 'Rizky Maulana & Aisyah Nur',
                    'visi' => 'OSIS sebagai jembatan komunikasi antara siswa dan pihak sekolah.',
                    'misi' => "1. Membuat kanal aspirasi digital.\n2. Mengadakan forum terbuka bersama wali kelas.\n3. Transparansi program kerja secara berkala.",
                ],
            ],
        ],
        [
            'nama_pemilihan' => 'Pemilihan Ketua PMR 2026',
            'deskripsi' => 'Pemilihan Ketua PMR periode 2026/2027.',
            'kandidat' => [
                [
                    'nama_kandidat' => 'Fauzan Akbar',
                    'visi' => 'PMR yang sigap, peduli, dan terampil dalam pertolongan pertama.',
                    'misi' => "1. Pelatihan pertolongan pertama rutin.\n2. Pos kesehatan di setiap kegiatan sekolah.\n3. Kampanye donor darah bersama PMI.",
                ],
                [
                    'nama_kandidat' => 'Bagas Setiawan',
                    'visi' => 'Menumbuhkan budaya hidup sehat dan peduli sesama di sekolah.',
                    'misi' => "1. Senam sehat setiap Jumat.\n2. Pemeriksaan kesehatan berkala.\n3. Bakti sosial ke panti asuhan.",
                ],
                [
                    'nama_kandidat' => 'Naufal Rizky',
                    'visi' => 'PMR sebagai garda terdepan kesehatan siswa.',
                    'misi' => "1. Pelatihan tandu dan evakuasi.\n2. Edukasi gizi seimbang.\n3. Siaga kesehatan di setiap acara sekolah.",
                ],
            ],
        ],
        [
            'nama_pemilihan' => 'Pemilihan Ketua Pramuka 2026',
            'deskripsi' => 'Pemilihan Ketua Pramuka periode 2026/2027.',
            'kandidat' => [
                [
                    'nama_kandidat' => 'Miftahul Huda',
                    'visi' => 'Membentuk pramuka yang disiplin, mandiri, dan berjiwa pemimpin.',
                    'misi' => "1. Latihan rutin setiap Sabtu.\n2. Kemah bakti semesteran.\n3. Lomba keterampilan pramuka antar regu.",
                ],
                [
                    'nama_kandidat' => 'Salman Alfarizi',
                    'visi' => 'Pramuka yang aktif, kreatif, dan cinta alam.',
                    'misi' => "1. Program konservasi lingkungan.\n2. Penjelajahan dan hiking edukatif.\n3. Pelatihan pionering dan sandi.",
                ],
                [
                    'nama_kandidat' => 'Luthfi Hakim',
                    'visi' => 'Menumbuhkan semangat kebersamaan dan kepedulian lingkungan.',
                    'misi' => "1. Bakti sosial di desa sekitar.\n2. Gerakan tanam pohon.\n3. Penguatan tali persaudaraan antar regu.",
                ],
            ],
        ],
    ];

    public function run(): void
    {
        DB::transaction(function () {
            $this->buatKelas();
            $daftarPemilihan = $this->buatPemilihan();
            $this->buatKandidat($daftarPemilihan);
            $this->buatPemilih($daftarPemilihan);

            $this->command?->info(
                'Data dummy siap: '.count(self::PEMILIHAN).' pemilihan (semua berlangsung), '
                .array_sum(array_map(fn ($p) => count($p['kandidat']), self::PEMILIHAN)).' kandidat, '
                .array_sum(array_map('count', self::PEMILIH)).' pemilih.'
            );
            $this->command?->info('Login pemilih: NIS 2425001 s.d. 2425060, kode kartu "'.self::KODE_DUMMY.'".');
        });
    }

    private function buatKelas(): void
    {
        foreach (array_keys(self::PEMILIH) as $nama) {
            Kelas::updateOrCreate(['nama' => $nama]);
        }
    }

    /**
     * Semua pemilihan dibuat aktif dan rentang waktunya mencakup hari ini
     * (mulai kemarin, selesai seminggu ke depan), sehingga statusnya
     * "Berlangsung" dan suara bisa langsung dicoba.
     *
     * @return array<int, int> ID pemilihan
     */
    private function buatPemilihan(): array
    {
        $mulai = Carbon::today()->subDay();
        $selesai = Carbon::today()->addDays(6);

        $ids = [];

        foreach (self::PEMILIHAN as $data) {
            $pemilihan = Pemilihan::updateOrCreate(
                ['nama_pemilihan' => $data['nama_pemilihan']],
                [
                    'deskripsi' => $data['deskripsi'],
                    'tanggal_mulai' => $mulai->toDateString(),
                    'tanggal_selesai' => $selesai->toDateString(),
                    // Sepanjang hari, supaya tetap berlangsung jam berapa pun.
                    'jam_mulai' => '00:00:00',
                    'jam_selesai' => '23:59:59',
                    'status' => 'aktif',
                    'putaran' => 1,
                    'induk_id' => null,
                ]
            );

            $ids[] = (int) $pemilihan->id;
        }

        return $ids;
    }

    /**
     * @param  array<int, int>  $daftarPemilihan
     */
    private function buatKandidat(array $daftarPemilihan): void
    {
        foreach (self::PEMILIHAN as $index => $data) {
            $pemilihanId = $daftarPemilihan[$index];

            foreach ($data['kandidat'] as $urut => $kandidat) {
                Kandidat::updateOrCreate(
                    [
                        'pemilihan_id' => $pemilihanId,
                        'nomor_urut' => $urut + 1,
                    ],
                    [
                        'nama_kandidat' => $kandidat['nama_kandidat'],
                        'visi' => $kandidat['visi'],
                        'misi' => $kandidat['misi'],
                    ]
                );
            }
        }
    }

    /**
     * Buat pemilih + daftarkan ke SEMUA pemilihan dummy.
     *
     * Memakai model (bukan query builder) supaya hash password dan enkripsi
     * kode_kartu ikut diterapkan. `tambahPemilihan` dipakai agar status
     * voting yang sudah ada (mis. sudah memilih) tidak terhapus saat seeder
     * dijalankan ulang.
     *
     * @param  array<int, int>  $daftarPemilihan
     */
    private function buatPemilih(array $daftarPemilihan): void
    {
        $nomor = 1;

        foreach (self::PEMILIH as $kelas => $daftarNama) {
            foreach ($daftarNama as $nama) {
                $nis = '2425'.str_pad((string) $nomor, 3, '0', STR_PAD_LEFT);

                // password di-hash otomatis oleh mutator, kode_kartu dienkripsi
                // oleh cast "encrypted" — sama seperti alur aturKode().
                $pemilih = Pemilih::updateOrCreate(
                    ['nis' => $nis],
                    [
                        'nama' => $nama,
                        'kelas' => $kelas,
                        'password' => self::KODE_DUMMY,
                        'kode_kartu' => self::KODE_DUMMY,
                    ]
                );

                $peserta = PesertaPemilihan::ambilAtauBuat((int) $pemilih->id);

                foreach ($daftarPemilihan as $pemilihanId) {
                    $peserta->tambahPemilihan($pemilihanId);
                    $peserta->refresh();
                }

                $nomor++;
            }
        }
    }
}
