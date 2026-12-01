<?php

namespace Tests\Feature;

use App\Exports\HasilPemilihanExport;
use App\Http\Middleware\BatasiIdleAdmin;
use App\Models\Admin;
use App\Exports\TemplateAnggotaExport;
use App\Exports\TemplateKandidatExport;
use App\Imports\AnggotaImport;
use App\Imports\KandidatImport;
use App\Models\Kandidat;
use App\Models\Pemilih;
use App\Models\Pemilihan;
use App\Services\LaporanHasil;
use App\Support\NamaBerkas;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Carbon;
use Maatwebsite\Excel\Excel as TipeExcel;
use Maatwebsite\Excel\Facades\Excel;
use PhpOffice\PhpSpreadsheet\IOFactory;
use PhpOffice\PhpSpreadsheet\Spreadsheet;
use Tests\TestCase;

/**
 * Berkas Excel: template impor, impor, dan ekspor hasil harus konsisten.
 */
class BerkasExcelTest extends TestCase
{
    use RefreshDatabase;

    private array $sementara = [];

    protected function tearDown(): void
    {
        Carbon::setTestNow();

        foreach ($this->sementara as $f) {
            @unlink($f);
        }

        parent::tearDown();
    }

    /** Simpan isi biner ke berkas sementara .xlsx. */
    private function berkas(string $isi): string
    {
        $path = tempnam(sys_get_temp_dir(), 'xl') . '.xlsx';
        file_put_contents($path, $isi);
        $this->sementara[] = $path;

        return $path;
    }

    /** Buat berkas impor dari baris-baris (baris pertama = judul kolom). */
    private function buatXlsx(array $baris): string
    {
        $ss = new Spreadsheet();
        $ss->getActiveSheet()->fromArray($baris, null, 'A1', true);

        $path = tempnam(sys_get_temp_dir(), 'xl') . '.xlsx';
        IOFactory::createWriter($ss, 'Xlsx')->save($path);
        $this->sementara[] = $path;

        return $path;
    }

    private function pemilihan(string $status = 'aktif'): Pemilihan
    {
        return Pemilihan::create([
            'nama_pemilihan'  => 'Ketua OSIS 2026',
            'tanggal_mulai'   => '2026-11-02',
            'tanggal_selesai' => '2026-11-02',
            'jam_mulai'       => '07:00:00',
            'jam_selesai'     => '12:00:00',
            'status'          => $status,
        ]);
    }

    // ------------------------------------------------------------------
    // Template
    // ------------------------------------------------------------------

    public function test_template_pemilih_punya_sheet_data_dan_petunjuk_dan_nis_berupa_teks(): void
    {
        $path = $this->berkas(Excel::raw(new TemplateAnggotaExport(), TipeExcel::XLSX));
        $ss   = IOFactory::load($path);

        $this->assertSame(['Data', 'Petunjuk'], $ss->getSheetNames());

        $data = $ss->getSheetByName('Data');
        $this->assertSame(['nama', 'nis', 'kelas', 'kode_kartu'], [
            $data->getCell('A1')->getValue(), $data->getCell('B1')->getValue(),
            $data->getCell('C1')->getValue(), $data->getCell('D1')->getValue(),
        ]);

        // NIS contoh tersimpan sebagai TEKS, bukan angka 12.3456.
        $this->assertSame('12.3456', $data->getCell('B2')->getValue());
        $this->assertSame('s', $data->getCell('B2')->getDataType());

        // Seluruh kolom NIS berformat teks (gaya disimpan di kolom, jadi baris yang
        // baru diketik di bawah contoh pun ikut teks).
        $xf = $ss->getCellXfByIndex($data->getColumnDimension('B')->getXfIndex());
        $this->assertSame('@', $xf->getNumberFormat()->getFormatCode());

        // Header navy dengan teks putih.
        $this->assertSame('FF0C4780', $data->getStyle('A1')->getFill()->getStartColor()->getARGB());
        $this->assertSame('A2', $data->getFreezePane());

        $this->assertSame('Kolom', $ss->getSheetByName('Petunjuk')->getCell('A1')->getValue());
    }

    public function test_template_pemilih_langsung_bisa_diimpor_dan_petunjuk_tidak_ikut(): void
    {
        $path   = $this->berkas(Excel::raw(new TemplateAnggotaExport(), TipeExcel::XLSX));
        $import = new AnggotaImport();

        Excel::import($import, $path);

        $this->assertSame(3, $import->getSukses());
        $this->assertSame(0, $import->getGagal());
        $this->assertSame(3, Pemilih::count());
        $this->assertSame('12.3456', Pemilih::where('nama', 'Andi')->value('nis'));
    }

    public function test_template_kandidat_langsung_bisa_diimpor(): void
    {
        $p    = $this->pemilihan();
        $path = $this->berkas(Excel::raw(new TemplateKandidatExport(), TipeExcel::XLSX));

        $ss = IOFactory::load($path);
        $this->assertSame(['Data', 'Petunjuk'], $ss->getSheetNames());
        $this->assertSame('s', $ss->getSheetByName('Data')->getCell('A2')->getDataType());

        $import = new KandidatImport($p->id);
        Excel::import($import, $path);

        $this->assertSame(2, $import->getSukses());
        $this->assertSame(0, $import->getGagal());
        $this->assertSame([1, 2], Kandidat::where('pemilihan_id', $p->id)->orderBy('nomor_urut')->pluck('nomor_urut')->map(fn ($n) => (int) $n)->all());
    }

    // ------------------------------------------------------------------
    // Impor pemilih
    // ------------------------------------------------------------------

    public function test_impor_pemilih_melewati_baris_salah_dan_menyebut_nomor_barisnya(): void
    {
        Pemilih::create(['nama' => 'Sudah Ada', 'nis' => '2002', 'password' => 'x'])->aturKode('ABC123')->save();

        $path = $this->buatXlsx([
            ['Nama', 'NIS', 'Kelas', 'Password'],          // judul lama + huruf besar tetap terbaca
            ['Andi Pratama', 1001, 'XII RPL 1', 'K7M2QX'],  // baris 2: valid (NIS angka)
            ['', 1002, 'XII RPL 1', ''],                    // baris 3: nama kosong
            ['Citra Dewi', 2002, 'XII RPL 2', ''],          // baris 4: NIS sudah terdaftar
            [null, null, null, null],                       // baris 5: kosong, dilewati
            ['Dina Putri', 1004, 'XII RPL 2', ''],          // baris 6: valid
            ['Eka Sari', 1004, 'XII RPL 2', ''],            // baris 7: NIS kembar di dalam file
        ]);

        $import = new AnggotaImport();
        Excel::import($import, $path);

        $this->assertSame(2, $import->getSukses());
        $this->assertSame(3, $import->getGagal());

        $ringkas = $import->ringkasGagal();
        $this->assertStringContainsString('baris 3 (nama wajib diisi)', $ringkas);
        $this->assertStringContainsString('baris 4 (NIS 2002 sudah terdaftar)', $ringkas);
        $this->assertStringContainsString('baris 7 (NIS 1004 sudah terdaftar)', $ringkas);

        $andi = Pemilih::where('nis', '1001')->first();
        $this->assertNotNull($andi);
        $this->assertSame('K7M2QX', $andi->kode_kartu);
        $this->assertTrue($andi->cocokKode('K7M2QX'));
        $this->assertNotNull(Pemilih::where('nis', '1004')->first());
    }

    public function test_impor_pemilih_menerima_judul_kode_kartu_dan_mengabaikan_kolom_kelas_bila_dipilih(): void
    {
        $path = $this->buatXlsx([
            ['nama', 'nis', 'kelas', 'kode_kartu'],
            ['Fajar Nugraha', '3001', 'XI FKK 1', 'ZZ9988'],
        ]);

        $import = new AnggotaImport('XII TKJ 3');
        Excel::import($import, $path);

        $p = Pemilih::where('nis', '3001')->first();
        $this->assertSame(1, $import->getSukses());
        $this->assertSame('XII TKJ 3', $p->kelas);
        $this->assertTrue($p->cocokKode('ZZ9988'));
    }

    public function test_impor_pemilih_tanpa_kolom_wajib_ditolak_dengan_pesan_jelas(): void
    {
        $path = $this->buatXlsx([
            ['nama', 'kelas'],
            ['Gita Lestari', 'XII RPL 1'],
        ]);

        $this->expectException(\RuntimeException::class);
        $this->expectExceptionMessage('kolom wajib tidak ditemukan: nis');

        Excel::import(new AnggotaImport(), $path);
    }

    // ------------------------------------------------------------------
    // Impor kandidat
    // ------------------------------------------------------------------

    public function test_impor_kandidat_menerima_nomor_01_alias_lama_dan_mencatat_baris_gagal(): void
    {
        $p = $this->pemilihan();
        Kandidat::create(['pemilihan_id' => $p->id, 'nama_kandidat' => 'Lama', 'nomor_urut' => 5]);

        $path = $this->buatXlsx([
            ['no', 'nama', 'visi', 'misi'],                  // judul lama
            ['01', 'Ani', 'Visi A', "Satu\nDua"],            // baris 2: valid
            [2, 'Budi', null, null],                         // baris 3: valid
            ['02', 'Cici', null, null],                      // baris 4: nomor kembar di file
            [3, '', null, null],                             // baris 5: nama kosong
            [5, 'Dodi', null, null],                         // baris 6: nomor sudah ada di DB
            ['abc', 'Eko', null, null],                      // baris 7: bukan angka
        ]);

        $import = new KandidatImport($p->id);
        Excel::import($import, $path);

        $this->assertSame(2, $import->getSukses());
        $this->assertSame(4, $import->getGagal());

        $ringkas = $import->ringkasGagal(10);
        $this->assertStringContainsString('baris 4 (nomor urut 2 sudah dipakai)', $ringkas);
        $this->assertStringContainsString('baris 5 (nama kandidat wajib diisi)', $ringkas);
        $this->assertStringContainsString('baris 6 (nomor urut 5 sudah dipakai)', $ringkas);
        $this->assertStringContainsString('baris 7 (nomor urut harus angka bulat)', $ringkas);

        $ani = Kandidat::where('pemilihan_id', $p->id)->where('nomor_urut', 1)->first();
        $this->assertSame('Ani', $ani->nama_kandidat);
        $this->assertSame("Satu\nDua", $ani->misi);
    }

    // ------------------------------------------------------------------
    // Ekspor hasil + istilah status
    // ------------------------------------------------------------------

    public function test_status_di_laporan_dan_excel_memakai_istilah_yang_sama_dengan_aplikasi(): void
    {
        $p = $this->pemilihan('aktif');

        Carbon::setTestNow('2026-11-02 09:00:00');
        $this->assertSame('Berlangsung', app(LaporanHasil::class)->untuk($p)['keadaan']);

        Carbon::setTestNow('2026-11-02 13:00:00');
        $this->assertSame('Selesai', app(LaporanHasil::class)->untuk($p->fresh())['keadaan']);

        $p->update(['status' => 'nonaktif']);
        $data = [app(LaporanHasil::class)->untuk($p->fresh())];
        $this->assertSame('Nonaktif', $data[0]['keadaan']);

        // Excel membawa label yang sama.
        $p->update(['status' => 'aktif']);
        $data = [app(LaporanHasil::class)->untuk($p->fresh())];
        $meta = ['sekolah' => 'SMK Uji', 'dicetak' => 'hari ini', 'oleh' => 'Tes'];

        $path = $this->berkas(Excel::raw(new HasilPemilihanExport($data, $meta), TipeExcel::XLSX));
        $ss   = IOFactory::load($path);

        $nilai = [];
        foreach ($ss->getAllSheets() as $sheet) {
            foreach ($sheet->toArray() as $baris) {
                $nilai = array_merge($nilai, array_map('strval', $baris));
            }
        }

        $this->assertContains('Selesai', $nilai);
        $this->assertNotContains('Nonaktif', $nilai);
        $this->assertNotContains('Aktif (hasil sementara)', $nilai);

        $ringkasan = $ss->getSheet(0);
        $this->assertSame('FF0C4780', $ringkasan->getStyle('A1')->getFill()->getStartColor()->getARGB());
        $this->assertSame('A2', $ringkasan->getFreezePane());
    }

    public function test_pola_nama_berkas_seragam(): void
    {
        Carbon::setTestNow('2026-11-02 09:05:07');

        $this->assertSame('hasil-ketua-osis-2026-20261102.xlsx', NamaBerkas::hasil('Ketua OSIS 2026', 'xlsx'));
        $this->assertSame('hasil-semua-pemilihan-20261102.pdf', NamaBerkas::hasil(null, 'pdf'));
        $this->assertSame('hasil-ketua-osis-2026-20261102-090507.xlsx', NamaBerkas::hasil('Ketua OSIS 2026', 'xlsx', true));
        $this->assertSame('hasil-pemilihan-20261102.xlsx', NamaBerkas::hasil('!!!', 'xlsx'));
        $this->assertSame('template-impor-pemilih.xlsx', NamaBerkas::templateImpor('pemilih'));
    }

    // ------------------------------------------------------------------
    // Lewat HTTP: yang benar-benar dilihat admin
    // ------------------------------------------------------------------

    private function sesiSuperAdmin(): array
    {
        $admin = Admin::create([
            'nama' => 'Super', 'email' => 'super-xl@x.test', 'password' => 'rahasia123', 'peran' => 'super_admin',
        ]);

        return [$admin, [BatasiIdleAdmin::KUNCI => time(), BatasiIdleAdmin::MASUK => time()]];
    }

    public function test_unggah_impor_pemilih_mengembalikan_pesan_dengan_nomor_baris(): void
    {
        [$admin, $sesi] = $this->sesiSuperAdmin();

        $path = $this->buatXlsx([
            ['nama', 'nis', 'kelas', 'kode_kartu'],
            ['Andi Pratama', '1001', 'XII RPL 1', ''],
            ['', '1002', 'XII RPL 1', ''],
            ['Citra Dewi', '1003', 'XII RPL 2', ''],
        ]);

        $res = $this->actingAs($admin, 'admin')->withSession($sesi)->postJson('/api/admin/anggota/import', [
            'file' => new UploadedFile($path, 'pemilih.xlsx', null, null, true),
        ]);

        $res->assertOk()
            ->assertJsonPath('sukses', 2)
            ->assertJsonPath('gagal', 1)
            ->assertJsonPath('tipe', 'peringatan');

        $this->assertStringContainsString('baris 3 (nama wajib diisi)', $res->json('pesan'));
        $this->assertStringContainsString('Impor selesai', $res->json('pesan'));
    }

    public function test_unggah_impor_pemilih_tanpa_masalah_memakai_istilah_pemilih(): void
    {
        [$admin, $sesi] = $this->sesiSuperAdmin();

        $path = $this->berkas(Excel::raw(new TemplateAnggotaExport(), TipeExcel::XLSX));

        $res = $this->actingAs($admin, 'admin')->withSession($sesi)->postJson('/api/admin/anggota/import', [
            'file' => new UploadedFile($path, 'template.xlsx', null, null, true),
        ]);

        $res->assertOk()->assertJsonPath('gagal', 0)->assertJsonPath('tipe', 'sukses');
        $this->assertSame('Impor berhasil! 3 pemilih ditambahkan.', $res->json('pesan'));
    }

    public function test_nama_berkas_unduhan_template_dan_hasil(): void
    {
        [$admin, $sesi] = $this->sesiSuperAdmin();
        $p = $this->pemilihan();

        $this->actingAs($admin, 'admin')->withSession($sesi)->get('/unduh/anggota/template')
            ->assertOk()->assertHeader('content-disposition', 'attachment; filename=template-impor-pemilih.xlsx');

        $this->actingAs($admin, 'admin')->withSession($sesi)->get('/unduh/kandidat/template')
            ->assertOk()->assertHeader('content-disposition', 'attachment; filename=template-impor-kandidat.xlsx');

        Carbon::setTestNow('2026-11-02 13:00:00');
        $this->actingAs($admin, 'admin')->withSession($sesi)->get("/unduh/hasil/export/excel/{$p->id}")
            ->assertOk()->assertHeader('content-disposition', 'attachment; filename=hasil-ketua-osis-2026-20261102.xlsx');
    }
}
