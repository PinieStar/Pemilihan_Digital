<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Salinan password admin untuk cetak "Kartu Admin".
 *
 * Password login tetap disimpan sebagai HASH di kolom `password` dan tidak
 * bisa dibaca balik. Kolom `kata_sandi_kartu` menyimpan salinan TERENKRIPSI
 * (kunci APP_KEY) yang hanya dibaca oleh Super Admin saat mencetak kartu.
 *
 * Admin lama tidak punya salinan ini (password sudah terlanjur di-hash);
 * Super Admin perlu mengatur ulang password lewat halaman Kelola Admin agar
 * kartunya bisa dicetak lengkap.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('admins', function (Blueprint $table) {
            $table->text('kata_sandi_kartu')->nullable()->after('password');
        });
    }

    public function down(): void
    {
        Schema::table('admins', function (Blueprint $table) {
            $table->dropColumn('kata_sandi_kartu');
        });
    }
};
