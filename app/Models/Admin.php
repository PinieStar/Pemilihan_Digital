<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Support\Facades\Hash;

/**
 * Akun pengelola (tabel `admins`). Login pakai email; guard: `admin`.
 * Peran & hak akses didefinisikan di config/peran_admin.php.
 *
 * Password disimpan dalam DUA bentuk:
 *   - `password`          : HASH bcrypt untuk login (tidak bisa dibaca balik).
 *   - `kata_sandi_kartu`  : salinan asli TERENKRIPSI (kunci APP_KEY) yang hanya
 *                           dibaca Super Admin saat mencetak Kartu Admin.
 *
 * Isi password lewat aturKataSandi() supaya kedua kolom tetap konsisten.
 */
class Admin extends Authenticatable
{
    protected $table = 'admins';

    protected $fillable = [
        'nama',
        'email',
        'password',
        'kata_sandi_kartu',
        'peran',
    ];

    protected $hidden = [
        'password',
        'kata_sandi_kartu',
        'remember_token',
    ];

    protected function casts(): array
    {
        return [
            'kata_sandi_kartu' => 'encrypted',
        ];
    }

    /** Set password: hash untuk login + salinan terenkripsi untuk Kartu Admin. */
    public function aturKataSandi(string $sandi): static
    {
        $this->password = Hash::make($sandi);
        $this->kata_sandi_kartu = $sandi;

        return $this;
    }

    /** Apakah salinan password untuk kartu tersimpan (terenkripsi)? */
    public function punyaKataSandiKartu(): bool
    {
        return $this->getRawOriginal('kata_sandi_kartu') !== null
            && $this->getRawOriginal('kata_sandi_kartu') !== '';
    }

    /**
     * Password asli untuk dicetak, atau null bila belum tersimpan /
     * tidak bisa didekripsi (APP_KEY berubah). Hanya dipakai Super Admin.
     */
    public function kataSandiKartuAman(): ?string
    {
        if (! $this->punyaKataSandiKartu()) {
            return null;
        }

        try {
            return $this->kata_sandi_kartu;
        } catch (\Throwable) {
            return null;
        }
    }

    /** Peran admin: super_admin | panitia | pengawas (peran bawaan bila kosong). */
    public function peranAdmin(): string
    {
        return $this->peran ?: config('peran_admin.bawaan');
    }

    public function adalahSuperAdmin(): bool
    {
        return $this->peranAdmin() === 'super_admin';
    }

    /** Nama peran untuk ditampilkan, mis. "Panitia". */
    public function labelPeranAdmin(): string
    {
        return config('peran_admin.peran.' . $this->peranAdmin() . '.label', '-');
    }

    /**
     * Apakah admin ini boleh mengakses fitur tertentu?
     * Kunci fitur: dashboard, hasil, export, pemilihan, kandidat, anggota, admin, sesi, pantau.
     */
    public function bolehAkses(string $fitur): bool
    {
        $izin = config('peran_admin.peran.' . $this->peranAdmin() . '.izin', []);

        return in_array('*', $izin, true) || in_array($fitur, $izin, true);
    }

    /**
     * Boleh mengakses halaman "Admin Aktif" (daftar admin aktif + memutus
     * sesi admin lain)?
     *
     * Halaman itu hanya untuk Super Admin lewat kunci izin 'sesi_admin'.
     * Metode ini cuma pembungkus supaya pemanggil tidak perlu mengingat
     * nama kuncinya.
     */
    public function bolehKelolaSesiAdmin(): bool
    {
        return $this->bolehAkses('sesi_admin');
    }

    public function scopeSuperAdmin(Builder $query): Builder
    {
        return $query->where('peran', 'super_admin');
    }
}
