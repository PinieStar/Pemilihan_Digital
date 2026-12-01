<?php

namespace Tests\Feature;

use App\Http\Middleware\BatasiIdleAdmin;
use App\Models\Admin;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

/**
 * Kartu Admin: password login tetap hash, salinan untuk kartu terenkripsi,
 * dan hanya Super Admin yang boleh mencetak.
 */
class KartuAdminTest extends TestCase
{
    use RefreshDatabase;

    private function admin(string $peran, string $sandi = 'rahasia123'): array
    {
        $admin = (new Admin([
            'nama' => ucfirst($peran),
            'email' => "{$peran}@x.test",
            'peran' => $peran,
        ]))->aturKataSandi($sandi);
        $admin->save();

        return [$admin, [BatasiIdleAdmin::KUNCI => time(), BatasiIdleAdmin::MASUK => time()]];
    }

    public function test_password_kartu_tersimpan_terenkripsi(): void
    {
        [$admin] = $this->admin('super_admin', 'SandiKartu1');

        $raw = DB::table('admins')->where('id', $admin->id)->first();

        $this->assertStringNotContainsString('SandiKartu1', (string) $raw->kata_sandi_kartu);
        $this->assertSame('SandiKartu1', $admin->fresh()->kata_sandi_kartu);
        $this->assertTrue(Hash::check('SandiKartu1', $raw->password));
    }

    public function test_super_admin_bisa_mencetak_kartu_admin_dan_dicatat(): void
    {
        [$super, $sesi] = $this->admin('super_admin');
        $this->admin('panitia');

        $res = $this->actingAs($super, 'admin')->withSession($sesi)
            ->get('/unduh/admin/kartu-admin')
            ->assertOk()
            ->assertHeader('content-type', 'application/pdf');

        // Bawaan = pratinjau di browser, bukan langsung unduh.
        $this->assertStringStartsWith('inline', (string) $res->headers->get('content-disposition'));

        $this->assertDatabaseHas('catatan_aktivitas', [
            'aksi' => 'admin.cetak_kartu',
            'nama_admin' => 'Super_admin',
        ]);
    }

    public function test_unduh_kartu_memakai_attachment_bila_diminta(): void
    {
        [$super, $sesi] = $this->admin('super_admin');

        $res = $this->actingAs($super, 'admin')->withSession($sesi)
            ->get('/unduh/admin/kartu-admin?unduh=1')
            ->assertOk();

        $this->assertStringStartsWith('attachment', (string) $res->headers->get('content-disposition'));
    }

    public function test_panitia_dan_pengawas_tidak_boleh_mencetak_kartu_admin(): void
    {
        [$panitia, $sesiPanitia] = $this->admin('panitia');
        [$pengawas, $sesiPengawas] = $this->admin('pengawas');

        $this->actingAs($panitia, 'admin')->withSession($sesiPanitia)
            ->get('/unduh/admin/kartu-admin')->assertForbidden();

        $this->actingAs($pengawas, 'admin')->withSession($sesiPengawas)
            ->get('/unduh/admin/kartu-admin')->assertForbidden();

        $this->assertDatabaseMissing('catatan_aktivitas', ['aksi' => 'admin.cetak_kartu']);
    }

    public function test_ubah_password_admin_menyimpan_salinan_baru_untuk_kartu(): void
    {
        [$super, $sesi] = $this->admin('super_admin');
        [$panitia] = $this->admin('panitia');

        $this->actingAs($super, 'admin')->withSession($sesi)
            ->putJson("/api/admin/akun/{$panitia->id}", [
                'nama' => 'Panitia Baru',
                'email' => 'panitia-baru@x.test',
                'peran_admin' => 'panitia',
                'password' => 'SandiBaru1',
            ])->assertOk();

        $this->assertSame('SandiBaru1', $panitia->fresh()->kata_sandi_kartu);
        $this->assertTrue(Hash::check('SandiBaru1', (string) $panitia->fresh()->password));
    }

    public function test_ganti_password_sendiri_menyimpan_salinan_baru_untuk_kartu(): void
    {
        [$super, $sesi] = $this->admin('super_admin');

        $this->actingAs($super, 'admin')->withSession($sesi)
            ->postJson('/api/admin/keamanan/password', [
                'password_lama' => 'rahasia123',
                'password' => 'SandiSendiri1',
                'password_confirmation' => 'SandiSendiri1',
            ])->assertOk();

        $this->assertSame('SandiSendiri1', $super->fresh()->kata_sandi_kartu);
    }

    public function test_super_admin_bisa_lihat_password_tersimpan_dan_dicatat(): void
    {
        [$super, $sesi] = $this->admin('super_admin');
        [$panitia] = $this->admin('panitia', 'SandiPanitia1');

        $this->actingAs($super, 'admin')->withSession($sesi)
            ->getJson("/api/admin/akun/{$panitia->id}/kata-sandi")
            ->assertOk()
            ->assertJsonPath('tersedia', true)
            ->assertJsonPath('sandi', 'SandiPanitia1');

        $this->assertDatabaseHas('catatan_aktivitas', [
            'aksi' => 'admin.lihat_sandi',
            'nama_admin' => 'Super_admin',
        ]);
    }

    public function test_password_lama_tanpa_salinan_ditandai_tidak_tersedia(): void
    {
        [$super, $sesi] = $this->admin('super_admin');
        $lama = Admin::create([
            'nama' => 'Admin Lama',
            'email' => 'lama@x.test',
            'password' => Hash::make('rahasia123'),
            'peran' => 'panitia',
        ]);

        $this->actingAs($super, 'admin')->withSession($sesi)
            ->getJson("/api/admin/akun/{$lama->id}/kata-sandi")
            ->assertOk()
            ->assertJsonPath('tersedia', false)
            ->assertJsonMissingPath('sandi');
    }

    public function test_super_admin_bisa_buat_password_baru_yang_langsung_tampil(): void
    {
        [$super, $sesi] = $this->admin('super_admin');
        [$panitia] = $this->admin('panitia');

        $res = $this->actingAs($super, 'admin')->withSession($sesi)
            ->postJson("/api/admin/akun/{$panitia->id}/acak-sandi")
            ->assertOk()
            ->assertJsonPath('berhasil', true);

        $baru = (string) $res->json('sandi');
        $this->assertSame(12, strlen($baru));
        $this->assertSame($baru, $panitia->fresh()->kata_sandi_kartu);
        $this->assertTrue(Hash::check($baru, (string) $panitia->fresh()->password));

        $this->assertDatabaseHas('catatan_aktivitas', ['aksi' => 'admin.acak_sandi']);
    }

    public function test_panitia_tidak_boleh_lihat_atau_membuat_password_admin(): void
    {
        [$panitia, $sesiPanitia] = $this->admin('panitia');
        [$pengawas] = $this->admin('pengawas');

        $this->actingAs($panitia, 'admin')->withSession($sesiPanitia)
            ->getJson("/api/admin/akun/{$pengawas->id}/kata-sandi")
            ->assertForbidden();

        $this->actingAs($panitia, 'admin')->withSession($sesiPanitia)
            ->postJson("/api/admin/akun/{$pengawas->id}/acak-sandi")
            ->assertForbidden();
    }

    public function test_admin_lama_tanpa_salinan_tetap_bisa_dicetak(): void
    {
        $super = Admin::create([
            'nama' => 'Super Lama',
            'email' => 'super-lama@x.test',
            'password' => Hash::make('rahasia123'),
            'peran' => 'super_admin',
        ]);
        $sesi = [BatasiIdleAdmin::KUNCI => time(), BatasiIdleAdmin::MASUK => time()];

        $this->assertFalse($super->punyaKataSandiKartu());

        $this->actingAs($super, 'admin')->withSession($sesi)
            ->get('/unduh/admin/kartu-admin')->assertOk();
    }
}
