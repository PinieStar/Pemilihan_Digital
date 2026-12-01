import { useEffect, useState } from 'react'
import api, { pesanError } from '../../lib/api'
import { petaGalat } from '../../lib/validasi'
import { useAdminPage, useAksiAdmin } from '../../hooks/useAdminPage'
import { inisial } from '../../lib/format'
import KerangkaAdmin from '../../components/KerangkaAdmin'
import Modal from '../../components/Modal'
import Icon from '../../components/Icon'
import { Kartu, Lencana, Tombol, Peringatan, Kosong } from '../../components/UI'
import {
  KepalaHalaman,
  Memuat,
  MemuatRingkas,
  Tabel,
  Baris,
  Sel,
  Field,
  Input,
  Select,
  KonfirmasiHapus,
  AksiBaris,
} from '../../components/AdminUI'

/*
 * Kelola akun admin & peran. Setara dengan App\Livewire\Admin\KelolaAdmin.
 * Hanya Super Admin yang boleh mengakses halaman ini (dijaga backend).
 */
const KOSONG = { nama: '', email: '', peran_admin: 'panitia', password: '' }

export default function KelolaAdmin() {
  const { data, memuat, muatUlang } = useAdminPage('/admin/akun', { izin: 'admin' })
  const { jalankan, memuat: memproses } = useAksiAdmin()

  const [form, setForm] = useState(null)
  const [hapus, setHapus] = useState(null)
  const [galat, setGalat] = useState({})
  const [terpilih, setTerpilih] = useState([])
  const [identitas, setIdentitas] = useState(null)

  const admin = data?.admin ?? []
  const peran = data?.peran ?? []

  const bukaTambah = () => {
    setGalat({})
    setForm({ ...KOSONG })
  }

  const bukaEdit = (a) => {
    setGalat({})
    setForm({
      id: a.id,
      nama: a.nama,
      email: a.email,
      peran_admin: a.peran,
      password: '', // kosong = tidak diubah
    })
  }

  const ubah = (kunci, nilai) => setForm((f) => ({ ...f, [kunci]: nilai }))

  const simpan = async () => {
    setGalat({})
    try {
      await jalankan(
        () => (form.id ? api.put(`/admin/akun/${form.id}`, form) : api.post('/admin/akun', form)),
        {
          sukses: form.id ? 'Akun admin berhasil diperbarui.' : 'Akun admin berhasil ditambahkan.',
        },
      )
      setForm(null)
      muatUlang()
    } catch (e) {
      setGalat(petaGalat(e))
    }
  }

  const konfirmasiHapus = async () => {
    if (!hapus) return
    try {
      await jalankan(() => api.delete(`/admin/akun/${hapus.id}`), {
        sukses: 'Akun admin berhasil dihapus.',
      })
      setTerpilih((t) => t.filter((id) => id !== hapus.id))
      setHapus(null)
      muatUlang()
    } catch {
      /* toast sudah tampil */
    }
  }

  /* ---------- IDENTITAS + PASSWORD SATU ADMIN ---------- */
  /* Akun lama: buat password baru sekali klik; password-nya dikembalikan
     supaya langsung tampil di modal identitas. */
  const buatSandiUntuk = async (a) => {
    const res = await jalankan(() => api.post(`/admin/akun/${a.id}/acak-sandi`), {
      sukses: 'Password baru berhasil dibuat.',
    })
    muatUlang()
    return res.data.sandi
  }

  /* ---------- CENTANG BARIS (sama seperti Data Pemilih) ---------- */
  const semuaTerpilih = admin.length > 0 && admin.every((a) => terpilih.includes(a.id))

  const toggleSemua = () =>
    setTerpilih(semuaTerpilih ? [] : admin.map((a) => a.id))

  const toggleSatu = (id) =>
    setTerpilih((t) => (t.includes(id) ? t.filter((x) => x !== id) : [...t, id]))

  // Cakupan cetak: yang dicentang, bila tidak ada maka semua admin.
  // ?unduh=1 membuat browser langsung mengunduh PDF, sama seperti kartu pemilih.
  const tautanKartu =
    terpilih.length > 0
      ? `/unduh/admin/kartu-admin?ids=${terpilih.join(',')}&unduh=1`
      : '/unduh/admin/kartu-admin?unduh=1'
  const judulKartu =
    terpilih.length > 0
      ? `Unduh kartu untuk ${terpilih.length} admin yang dicentang`
      : 'Unduh kartu semua admin. Password hanya untuk Super Admin.'

  return (
    <KerangkaAdmin judul="Akun Admin">
      <KepalaHalaman
        aksi={
          <>
            <Tombol varian="sekunder" ukuran="kecil" onClick={() => muatUlang()}>
              <Icon name="refresh" className="w-4 h-4" />
              Muat Ulang
            </Tombol>
            {/* Cakupan: yang dicentang > semua admin. Langsung unduh PDF,
                sama seperti tombol Cetak Kartu di Data Pemilih. */}
            <span title={judulKartu} className="inline-flex">
              <Tombol
                href={tautanKartu}
                varian="sekunder"
                ukuran="kecil"
                disabled={!memuat && admin.length === 0}
              >
                <Icon name="download" className="w-4 h-4" />
                Cetak Kartu{terpilih.length > 0 ? ` (${terpilih.length})` : ''}
              </Tombol>
            </span>
            <Tombol onClick={bukaTambah}>
              <Icon name="plus" className="w-4 h-4" />
              Tambah Admin
            </Tombol>
          </>
        }
      >
        <p className="text-sm text-[var(--c-text-muted)] h-6 flex items-center">
          {memuat ? <MemuatRingkas lebar="w-28" /> : `${admin.length} akun admin`}
        </p>
      </KepalaHalaman>

      {/* Penjelasan peran */}
      {peran.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 mb-6">
          {peran.map((p) => (
            <Kartu key={p.kunci} className="p-5">
              <div className="flex items-center gap-2 mb-1">
                <b className="text-sm text-[var(--c-text)]">{p.label}</b>
                <Lencana warna="netral">{p.kunci}</Lencana>
              </div>
              <p className="text-xs text-[var(--c-text-muted)]">{p.keterangan}</p>
            </Kartu>
          ))}
        </div>
      )}

      {memuat && !data && <Memuat />}

      {admin.length > 0 ? (
        <Kartu className="overflow-hidden">
          <div className="overflow-x-auto">
            <Tabel kolom={['Pilih', 'Nama', 'Email', 'Peran', 'Dibuat', 'Kartu', 'Aksi']}>
              <Baris>
                <Sel className="w-10">
                  <input
                    type="checkbox"
                    checked={semuaTerpilih}
                    onChange={toggleSemua}
                    aria-label="Pilih semua admin"
                    className="w-4 h-4 rounded accent-[var(--c-primary)]"
                  />
                </Sel>
                <Sel colSpan={6} className="text-xs text-[var(--c-text-muted)]">
                  {terpilih.length > 0 ? (
                    <span className="inline-flex flex-wrap items-center gap-2">
                      <span>
                        <b className="text-[var(--c-primary)]">{terpilih.length} dipilih</b>. Tombol
                        Cetak Kartu akan berlaku untuk mereka saja
                      </span>
                      <button
                        type="button"
                        onClick={() => setTerpilih([])}
                        className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded
                          bg-[var(--c-bg-page)] border border-[var(--c-border)]
                          text-[11px] font-semibold text-[var(--c-text)] hover:border-[var(--c-primary)]"
                      >
                        <Icon name="x" className="w-3 h-3" />
                        Kosongkan
                      </button>
                    </span>
                  ) : (
                    'Klik centang untuk memilih beberapa admin'
                  )}
                </Sel>
              </Baris>
              {admin.map((a) => (
                <Baris key={a.id}>
                  <Sel className="w-10">
                    <input
                      type="checkbox"
                      checked={terpilih.includes(a.id)}
                      onChange={() => toggleSatu(a.id)}
                      aria-label={`Pilih ${a.nama}`}
                      className="w-4 h-4 rounded accent-[var(--c-primary)]"
                    />
                  </Sel>
                  <Sel>
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-full bg-[var(--c-primary-soft)] flex items-center justify-center text-xs font-bold text-[var(--c-primary-dark)] shrink-0">
                        {inisial(a.nama)}
                      </div>
                      <div className="flex flex-wrap items-center gap-2 min-w-0">
                        <span className="font-semibold whitespace-nowrap">{a.nama}</span>
                        {a.saya && <Lencana warna="informasi">Kamu</Lencana>}
                      </div>
                    </div>
                  </Sel>

                  <Sel className="text-[var(--c-text-muted)] break-all">{a.email}</Sel>

                  <Sel>
                    <Lencana warna={a.super ? 'bahaya' : 'netral'}>{a.peran_label}</Lencana>
                  </Sel>

                  <Sel className="text-[var(--c-text-muted)] whitespace-nowrap">
                    {a.dibuat ? new Date(a.dibuat).toLocaleDateString('id-ID') : '-'}
                  </Sel>

                  <Sel>
                    {a.punya_sandi_kartu ? (
                      <Lencana warna="sukses" ikon={<Icon name="check" className="w-3.5 h-3.5" />}>
                        Siap dicetak
                      </Lencana>
                    ) : (
                      <Lencana
                        warna="peringatan"
                        ikon={<Icon name="warning" className="w-3.5 h-3.5" />}
                      >
                        Password lama
                      </Lencana>
                    )}
                  </Sel>

                  <Sel>
                    <div className="flex items-center gap-0.5">
                      <AksiBaris
                        label="Lihat identitas & password kartu"
                        ikon="user"
                        onClick={() => setIdentitas(a)}
                      />
                      <AksiBaris
                        label={`Ubah ${a.nama}`}
                        ikon="pencil"
                        onClick={() => bukaEdit(a)}
                      />
                      <AksiBaris
                        label={
                          a.saya ? 'Tidak bisa menghapus akun sendiri' : `Hapus ${a.nama}`
                        }
                        ikon="trash"
                        warna="bahaya"
                        onClick={() =>
                          setHapus({
                            id: a.id,
                            pesan: `Akun "${a.nama}" akan dihapus permanen.`,
                          })
                        }
                        disabled={a.saya}
                      />
                    </div>
                  </Sel>
                </Baris>
              ))}
            </Tabel>
          </div>
        </Kartu>
      ) : (
        !memuat && (
          <Kartu>
            <Kosong
              ikon={<Icon name="shield" className="w-12 h-12" />}
              judul="Belum Ada Akun Admin"
              deskripsi="Tambahkan akun admin untuk mulai mengelola panel."
            />
          </Kartu>
        )
      )}

      {/* ---------- MODAL FORM ---------- */}
      <Modal
        buka={!!form}
        onTutup={() => !memproses && setForm(null)}
        judul={form?.id ? 'Ubah Akun Admin' : 'Tambah Akun Admin'}
        aksi={
          <>
            <Tombol
              varian="sekunder"
              onClick={() => setForm(null)}
              disabled={memproses}
              className="w-full sm:w-auto"
            >
              Batal
            </Tombol>
            <Tombol onClick={simpan} memuat={memproses} className="w-full sm:w-auto">
              Simpan
            </Tombol>
          </>
        }
      >
        {form && (
          <div className="space-y-4">
            <Field label="Nama" wajib galat={galat.nama}>
              <Input
                value={form.nama}
                onChange={(e) => ubah('nama', e.target.value)}
                placeholder="Nama lengkap admin"
              />
            </Field>

            <Field
              label="Email"
              wajib
              galat={galat.email}
              bantuan="Dipakai sebagai identitas login."
            >
              <Input
                type="email"
                value={form.email}
                onChange={(e) => ubah('email', e.target.value)}
                placeholder="admin@sekolah.sch.id"
              />
            </Field>

            <Field label="Peran" wajib galat={galat.peran_admin}>
              <Select
                value={form.peran_admin}
                onChange={(e) => ubah('peran_admin', e.target.value)}
              >
                {peran.map((p) => (
                  <option key={p.kunci} value={p.kunci}>
                    {p.label}: {p.keterangan}
                  </option>
                ))}
              </Select>
            </Field>

            <Field
              label="Password"
              wajib={!form.id}
              galat={galat.password}
              bantuan={
                form.id
                  ? 'Minimal 6 karakter. Kosongkan bila tidak ingin mengubah password. Password yang diisi akan tampil di kartu admin.'
                  : 'Minimal 6 karakter. Password ini akan tampil di kartu admin.'
              }
            >
              <Input
                type="password"
                value={form.password}
                onChange={(e) => ubah('password', e.target.value)}
                autoComplete="new-password"
              />
            </Field>

            <Peringatan warna="informasi" ikon={<Icon name="info" className="w-5 h-5" />}>
              Hanya <b>Super Admin</b> yang punya izin membuka halaman ini. Pastikan sistem selalu
              punya minimal satu Super Admin.
            </Peringatan>
          </div>
        )}
      </Modal>

      {/* ---------- MODAL IDENTITAS + PASSWORD (SATU ADMIN) ---------- */}
      <ModalIdentitasAdmin
        admin={identitas}
        memproses={memproses}
        onTutup={() => setIdentitas(null)}
        onUbah={(a) => {
          setIdentitas(null)
          bukaEdit(a)
        }}
        onBuatSandi={buatSandiUntuk}
      />

      <KonfirmasiHapus
        buka={!!hapus}
        onTutup={() => setHapus(null)}
        onYa={konfirmasiHapus}
        judul="Hapus akun admin?"
        pesan={hapus?.pesan}
        memuat={memproses}
      />
    </KerangkaAdmin>
  )
}

/**
 * Identitas satu admin + password kartunya. Bentuknya sengaja sama dengan
 * "Identitas Pemilih" di Data Pemilih: password disembunyikan sampai tombol
 * ditekan (dicatat di audit log), otomatis tersembunyi lagi setelah 30 detik,
 * dan ada tombol cetak kartu untuk satu orang.
 */
function ModalIdentitasAdmin({ admin, memproses, onTutup, onUbah, onBuatSandi }) {
  const [sandi, setSandi] = useState(null)
  const [adaSandi, setAdaSandi] = useState(false)
  const [memuatSandi, setMemuatSandi] = useState(false)
  const [pesan, setPesan] = useState('')
  const [tersalin, setTersalin] = useState(false)

  useEffect(() => {
    setSandi(null)
    setPesan('')
    setTersalin(false)
    setAdaSandi(Boolean(admin?.punya_sandi_kartu))
  }, [admin?.id])

  useEffect(() => {
    if (!sandi) return undefined
    const t = setTimeout(() => setSandi(null), 30000)
    return () => clearTimeout(t)
  }, [sandi])

  if (!admin) return null

  const tampilkanSandi = async () => {
    setMemuatSandi(true)
    setPesan('')
    try {
      const res = await api.get(`/admin/akun/${admin.id}/kata-sandi`)
      if (res.data.sandi) {
        setSandi(res.data.sandi)
      } else {
        setAdaSandi(false)
        setPesan(res.data.pesan || 'Password tidak tersedia.')
      }
    } catch (e) {
      setPesan(pesanError(e))
    } finally {
      setMemuatSandi(false)
    }
  }

  const buatBaru = async () => {
    try {
      const baru = await onBuatSandi(admin)
      setAdaSandi(true)
      setPesan('')
      setSandi(baru)
    } catch {
      /* toast sudah tampil */
    }
  }

  const salin = async () => {
    try {
      await navigator.clipboard.writeText(sandi)
      setTersalin(true)
      setTimeout(() => setTersalin(false), 1600)
    } catch {
      /* pengguna masih bisa menyeleksi manual */
    }
  }

  const label = 'text-[11px] font-bold uppercase tracking-[0.1em] text-[var(--c-text-subtle)]'

  return (
    <Modal
      buka
      onTutup={onTutup}
      judul="Identitas Admin"
      deskripsi={admin.nama}
      lebar="max-w-lg"
      aksi={
        <>
          <Tombol varian="sekunder" onClick={() => onUbah(admin)}>
            <Icon name="pencil" className="w-4 h-4" />
            Ubah Data
          </Tombol>
          <Tombol onClick={onTutup}>Tutup</Tombol>
        </>
      }
    >
      <div className="space-y-4">
        <dl className="grid grid-cols-2 gap-3">
          <dt className={label}>Email</dt>
          <dd className="text-[13px] font-semibold text-[var(--c-text)] break-all">
            {admin.email || '-'}
          </dd>

          <dt className={label}>Peran</dt>
          <dd className="text-[13px] font-semibold text-[var(--c-text)]">
            {admin.peran_label || '-'}
          </dd>
        </dl>

        <div>
          <p className={`${label} mb-1.5`}>Password Kartu</p>

          {sandi ? (
            <div
              className="flex items-center justify-between gap-3 rounded-xl border border-dashed
                border-[var(--c-primary-soft-border)] bg-[var(--c-primary-soft)] px-4 py-3"
            >
              <code className="font-mono text-lg font-bold tracking-[0.18em] text-[var(--c-primary-dark)] break-all">
                {sandi}
              </code>
              <AksiBaris
                label={tersalin ? 'Tersalin' : 'Salin password'}
                ikon={tersalin ? 'check' : 'clipboard-check'}
                warna={tersalin ? 'sukses' : 'netral'}
                onClick={salin}
                className="bg-[var(--c-bg-surface)] shrink-0"
              />
            </div>
          ) : (
            <div className="rounded-xl border border-[var(--c-border)] bg-[var(--c-bg-page)] px-4 py-3 space-y-3">
              <p className="text-[12px] text-[var(--c-text-muted)] flex items-start gap-2">
                <Icon name="lock" className="w-4 h-4 shrink-0 mt-0.5" />
                <span>
                  {adaSandi
                    ? 'Password tersimpan terenkripsi dan disembunyikan. Membukanya akan dicatat di audit log.'
                    : 'Password lama tersimpan sebagai hash dan tidak bisa dibaca balik. Buat password baru untuk menampilkannya.'}
                </span>
              </p>

              {adaSandi ? (
                <Tombol varian="sekunder" ukuran="kecil" onClick={tampilkanSandi} memuat={memuatSandi}>
                  <Icon name="eye" className="w-4 h-4" />
                  Tampilkan password
                </Tombol>
              ) : (
                <Tombol varian="sekunder" ukuran="kecil" onClick={buatBaru} memuat={memproses}>
                  <Icon name="refresh" className="w-4 h-4" />
                  Buat Password Baru
                </Tombol>
              )}

              {pesan && <p className="text-[12px] text-[var(--c-text-muted)]">{pesan}</p>}
            </div>
          )}
        </div>

        {adaSandi && (
          <Tombol
            href={`/unduh/admin/kartu-admin?ids=${admin.id}&unduh=1`}
            varian="sekunder"
            ukuran="kecil"
            className="w-full"
          >
            <Icon name="download" className="w-4 h-4" />
            Cetak kartu admin ini
          </Tombol>
        )}

        <p className="text-[11px] text-[var(--c-text-subtle)] flex items-start gap-1.5">
          <Icon name="info" className="w-3.5 h-3.5 shrink-0 mt-px" />
          <span>
            Password yang ditampilkan otomatis disembunyikan lagi setelah 30 detik. Mencetak kartu
            tidak mengubah password.
          </span>
        </p>
      </div>
    </Modal>
  )
}
