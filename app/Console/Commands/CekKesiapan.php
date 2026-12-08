<?php

namespace App\Console\Commands;

use App\Models\Admin;
use App\Models\Kandidat;
use App\Models\Kelas;
use App\Models\Pemilih;
use App\Models\Pemilihan;
use App\Models\Pengaturan;
use App\Services\DatabaseBackup;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Schema;
use Throwable;

/**
 * Periksa kesiapan aplikasi sebelum dipakai di acara.
 *
 * Contoh: php artisan evoting:cek
 *
 * Status:
 *   OK      : tidak ada masalah.
 *   PERIKSA : tidak menghalangi, tetapi sebaiknya dibenahi sebelum acara.
 *   GAGAL   : wajib diperbaiki; aplikasi belum siap dipakai.
 */
class CekKesiapan extends Command
{
    protected $signature = 'evoting:cek';

    protected $description = 'Periksa konfigurasi, aset, database, data, dan keamanan sebelum e-voting dipakai';

    /** @var array<int, array{0:string,1:string,2:string}> */
    private array $hasil = [];

    private int $gagal = 0;

    private int $periksa = 0;

    public function handle(): int
    {
        $this->newLine();
        $this->line('  <fg=cyan;options=bold>PEMERIKSAAN KESIAPAN E-VOTING</>');
        $this->line('  ' . config('app.name') . ' — ' . config('app.url'));
        $this->line('  Waktu server: ' . now()->timezone('Asia/Jakarta')->format('d-m-Y H:i:s'));
        $this->line(str_repeat('─', 78));

        $this->cekKonfigurasi();
        $this->cekAset();
        $this->cekDatabase();
        $this->cekData();
        $this->cekKeamanan();
        $this->cekAntrean();
        $this->cekBackup();

        $this->newLine();
        $this->table(
            ['Status', 'Pemeriksaan', 'Keterangan'],
            $this->hasil
        );

        $this->line(str_repeat('─', 78));

        if ($this->gagal > 0) {
            $this->error("BELUM SIAP: {$this->gagal} masalah wajib harus diperbaiki.");

            return self::FAILURE;
        }

        if ($this->periksa > 0) {
            $this->warn("SIAP DENGAN CATATAN: {$this->periksa} hal sebaiknya diperiksa sebelum acara.");
        } else {
            $this->info('SIAP DIGUNAKAN. Semua pemeriksaan lolos.');
        }

        return self::SUCCESS;
    }

    private function cekKonfigurasi(): void
    {
        $this->catat(
            File::exists(base_path('.env')) ? 'OK' : 'GAGAL',
            'File .env',
            File::exists(base_path('.env')) ? 'tersedia' : 'tidak ditemukan'
        );

        $this->catat(
            trim((string) config('app.key')) !== '' ? 'OK' : 'GAGAL',
            'APP_KEY',
            trim((string) config('app.key')) !== '' ? 'terisi' : 'kosong; jalankan php artisan key:generate'
        );

        if (app()->environment('production')) {
            $this->catat('OK', 'APP_ENV', 'production');
        } else {
            $this->catat('PERIKSA', 'APP_ENV', 'masih "' . config('app.env') . '"; untuk acara gunakan production');
        }

        if (config('app.debug')) {
            $this->catat('GAGAL', 'APP_DEBUG', 'masih true; matikan agar detail error tidak bocor');
        } else {
            $this->catat('OK', 'APP_DEBUG', 'false');
        }

        $url = (string) config('app.url');

        if (str_contains($url, 'localhost') || str_contains($url, '127.0.0.1')) {
            $this->catat('PERIKSA', 'APP_URL', "{$url} — ganti ke IP LAN agar tautan benar dari HP");
        } else {
            $this->catat('OK', 'APP_URL', $url);
        }

        $this->catat(
            is_writable(storage_path()) ? 'OK' : 'GAGAL',
            'Folder storage',
            is_writable(storage_path()) ? 'dapat ditulis' : 'tidak dapat ditulis'
        );
    }

    private function cekAset(): void
    {
        if (File::exists(public_path('hot'))) {
            $this->catat('GAGAL', 'Mode Vite', 'public/hot masih ada; hapus file itu sebelum acara');
        } else {
            $this->catat('OK', 'Mode Vite', 'public/hot tidak ada (memakai aset build)');
        }

        $manifest = public_path('build/manifest.json');

        if (! File::exists($manifest)) {
            $this->catat('GAGAL', 'Aset frontend', 'public/build/manifest.json tidak ada; jalankan npm run build');

            return;
        }

        try {
            $sumber = collect(File::allFiles(resource_path('js')))
                ->merge(File::allFiles(resource_path('css')))
                ->push(new \SplFileInfo(base_path('vite.config.js')));

            $terbaru = $sumber->max(fn (\SplFileInfo $file) => $file->getMTime());
            $waktuBuild = File::lastModified($manifest);

            if ($terbaru !== null && $waktuBuild < $terbaru) {
                $this->catat('GAGAL', 'Kesegaran build', 'sumber lebih baru dari build; jalankan npm run build');
            } else {
                $this->catat('OK', 'Kesegaran build', 'aset build lebih baru dari sumber');
            }

            $isi = json_decode((string) File::get($manifest), true);
            $hilang = [];

            foreach ((array) $isi as $entri) {
                $berkas = array_filter(array_merge(
                    [$entri['file'] ?? null],
                    $entri['css'] ?? [],
                    $entri['assets'] ?? []
                ));

                foreach ($berkas as $berkasRelatif) {
                    if (! File::exists(public_path('build/' . $berkasRelatif))) {
                        $hilang[] = $berkasRelatif;
                    }
                }
            }

            $this->catat(
                $hilang === [] ? 'OK' : 'GAGAL',
                'Kelengkapan aset',
                $hilang === [] ? 'semua berkas manifest tersedia' : count($hilang) . ' berkas hilang: ' . implode(', ', array_slice($hilang, 0, 3))
            );
        } catch (Throwable $e) {
            $this->catat('GAGAL', 'Aset frontend', $e->getMessage());
        }

        $this->catat(
            File::exists(public_path('favicon.svg')) ? 'OK' : 'PERIKSA',
            'Favicon',
            File::exists(public_path('favicon.svg')) ? 'public/favicon.svg tersedia' : 'public/favicon.svg tidak ditemukan'
        );
    }

    private function cekDatabase(): void
    {
        try {
            DB::connection()->getPdo();
            $this->catat('OK', 'Koneksi database', config('database.default'));
        } catch (Throwable $e) {
            $this->catat('GAGAL', 'Koneksi database', $e->getMessage());

            return;
        }

        try {
            if (! Schema::hasTable('migrations')) {
                $this->catat('GAGAL', 'Migrasi', 'tabel migrations belum ada; jalankan php artisan migrate');

                return;
            }

            $berkas = collect(File::files(database_path('migrations')))
                ->map(fn (\SplFileInfo $file) => $file->getBasename('.php'))
                ->all();

            $sudah = DB::table('migrations')->pluck('migration')->all();
            $tertunda = array_values(array_diff($berkas, $sudah));

            $this->catat(
                $tertunda === [] ? 'OK' : 'GAGAL',
                'Migrasi',
                $tertunda === [] ? 'semua migrasi sudah dijalankan' : count($tertunda) . ' migrasi tertunda: ' . implode(', ', array_slice($tertunda, 0, 3))
            );
        } catch (Throwable $e) {
            $this->catat('GAGAL', 'Migrasi', $e->getMessage());
        }
    }

    private function cekData(): void
    {
        try {
            $admin = Admin::count();
            $superAdmin = Admin::where('peran', 'super_admin')->count();

            $this->catat(
                $admin > 0 ? 'OK' : 'GAGAL',
                'Akun admin',
                $admin > 0 ? "{$admin} akun ({$superAdmin} super admin)" : 'belum ada akun admin'
            );

            $kelas = Kelas::count();
            $pemilih = Pemilih::count();
            $pemilihan = Pemilihan::count();
            $kandidat = Kandidat::count();
            $aktif = Pemilihan::where('status', 'aktif')->count();

            $ringkas = "kelas {$kelas}, pemilih {$pemilih}, pemilihan {$pemilihan}, kandidat {$kandidat}";

            if ($pemilih === 0 || $pemilihan === 0 || $kandidat === 0) {
                $this->catat('PERIKSA', 'Data pemilihan', $ringkas . ' — lengkapi sebelum acara');
            } else {
                $this->catat('OK', 'Data pemilihan', $ringkas);
            }

            $this->catat(
                $aktif > 0 ? 'OK' : 'PERIKSA',
                'Pemilihan aktif',
                $aktif > 0 ? "{$aktif} pemilihan berstatus aktif" : 'belum ada pemilihan berstatus aktif'
            );

            $sekolah = trim(Pengaturan::namaSekolah());
            $bawaan = trim((string) config('laporan.sekolah'));

            $this->catat(
                $sekolah !== '' && $sekolah !== $bawaan ? 'OK' : 'PERIKSA',
                'Nama sekolah',
                $sekolah !== '' ? $sekolah : 'belum diisi (masih memakai nilai bawaan)'
            );
        } catch (Throwable $e) {
            $this->catat('GAGAL', 'Data aplikasi', $e->getMessage());
        }
    }

    private function cekKeamanan(): void
    {
        try {
            $bawaan = (string) config('app.admin_password_awal');
            $pakaiBawaan = Admin::all()
                ->filter(function (Admin $admin) use ($bawaan): bool {
                    $hash = (string) $admin->password;

                    return $hash !== '' && Hash::check($bawaan, $hash);
                })
                ->count();

            $this->catat(
                $pakaiBawaan === 0 ? 'OK' : 'PERIKSA',
                'Password admin',
                $pakaiBawaan === 0
                    ? 'tidak ada akun yang memakai password bawaan'
                    : "{$pakaiBawaan} akun masih memakai password bawaan; ganti lewat menu Keamanan Akun"
            );
        } catch (Throwable $e) {
            $this->catat('PERIKSA', 'Password admin', $e->getMessage());
        }
    }

    private function cekAntrean(): void
    {
        try {
            if (! Schema::hasTable('jobs')) {
                return;
            }

            $menunggu = DB::table('jobs')->count();
            $gagal = Schema::hasTable('failed_jobs') ? DB::table('failed_jobs')->count() : 0;

            $this->catat(
                $menunggu === 0 ? 'OK' : 'PERIKSA',
                'Antrean tugas',
                $menunggu === 0 ? 'tidak ada tugas menunggu' : "{$menunggu} tugas menunggu; jalankan queue worker"
            );

            $this->catat(
                $gagal === 0 ? 'OK' : 'PERIKSA',
                'Tugas gagal',
                $gagal === 0 ? 'tidak ada' : "{$gagal} tugas gagal; periksa storage/logs"
            );
        } catch (Throwable $e) {
            $this->catat('PERIKSA', 'Antrean tugas', $e->getMessage());
        }
    }

    private function cekBackup(): void
    {
        try {
            $daftar = app(DatabaseBackup::class)->daftarBackup();

            $this->catat(
                $daftar !== [] ? 'OK' : 'PERIKSA',
                'Backup database',
                $daftar !== [] ? count($daftar) . ' berkas backup tersedia' : 'belum ada backup di server; buat setelah data siap'
            );
        } catch (Throwable $e) {
            $this->catat('PERIKSA', 'Backup database', $e->getMessage());
        }
    }

    private function catat(string $status, string $judul, string $keterangan = ''): void
    {
        $this->hasil[] = [$status, $judul, $keterangan];

        if ($status === 'GAGAL') {
            $this->gagal++;
        } elseif ($status === 'PERIKSA') {
            $this->periksa++;
        }
    }
}
