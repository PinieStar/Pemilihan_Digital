<?php

namespace Database\Seeders;

use App\Models\Admin;
use Illuminate\Database\Seeder;

class AdminSeeder extends Seeder
{
    /**
     * Admin disimpan di tabel `admins` (terpisah dari pemilih).
     * Login admin memakai EMAIL, password di-hash.
     * GANTI password bawaan ini sebelum aplikasi dipakai sungguhan.
     *
     * aturKataSandi() juga menyimpan salinan terenkripsi agar kartu admin
     * bisa dicetak oleh Super Admin.
     *
     * Password hanya diset saat akun pertama kali dibuat. Dengan begitu,
     * menjalankan `db:seed` ulang tidak mengembalikan password yang sudah
     * diganti panitia ke nilai bawaan.
     */
    public function run(): void
    {
        $admin = Admin::firstOrNew(['email' => 'admin@evoting.sch.id']);

        if (! $admin->exists) {
            $admin->nama = 'Admin';
            $admin->peran = 'super_admin';
            $admin->aturKataSandi((string) config('app.admin_password_awal', 'E-Vot1ng2026!'));
        }

        $admin->save();
    }
}
