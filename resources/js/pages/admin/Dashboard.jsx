import { useEffect, useMemo, useState } from 'react'
import { Link } from '../../lib/navigasi'
import api from '../../lib/api'
import { useAdminPage, useAksiAdmin } from '../../hooks/useAdminPage'
import {
  angka,
  durasiHMS,
  sejak,
  persenPerubahan,
  tanggalJam,
} from '../../lib/format'
import { useApp } from '../../context/AppContext'
import KerangkaAdmin from '../../components/KerangkaAdmin'
import Icon from '../../components/Icon'
import Modal from '../../components/Modal'
import { Angka, Cincin, useHitungMundur, useDetikRefresh } from '../../components/Angka'
import {
  Kartu,
  LabelKecil,
  Lencana,
  BilahProgres,
  Tombol,
  Hero,
  Chip,
  Donat,
  KosongDashed,
  KartuStatistik,
  Panel,
  Peringatan,
  TombolIkon,
} from '../../components/UI'
import { GrafikBatang, Memuat } from '../../components/AdminUI'

/*
 * Dashboard admin.
 *
 * Semua angka dihitung di backend; halaman ini hanya merender.
 * Auto-refresh tiap 20 detik karena dipakai saat pemungutan berlangsung.
 *
 * Susunan mengikuti urutan "pentingnya":
 *   1. Sambutan + status langsung + tombol kritis (jeda / mode layar besar)
 *   2. "Perlu Perhatian" — hanya muncul kalau memang ada masalah
 *   3. Empat angka utama (dengan animasi & pembanding jam sebelumnya)
 *   4. Partisipasi + aksi cepat
 *   5. Pemilihan yang sedang aktif
 *   6. Tren per jam (bisa diubah rentangnya) & aktivitas admin terbaru
 *
 * Catatan: kartu "Kesehatan Sistem" pernah ada di bagian bawah. Dihapus karena
 * isinya (backup, ukuran database, sesi pemilih) sudah tercakup di "Perlu
 * Perhatian" dan halaman Backup. Data `kesehatan` dari backend tidak lagi
 * dirender di sini.
 *
 * Catatan privasi: kartu "Kelas yang belum tuntas" sengaja hanya menampilkan
 * NAMA KELAS, bukan siapa yang belum memilih. Rincian per orang ada di Pantau.
 */

const POLLING_DETIK = 20
const BAWAH_50_PERSEN = 50

/*
 * Buka Mode Layar Besar di tab baru supaya panel admin ini tetap utuh di
 * belakang (bisa berpindah-pindah tanpa menutup apa pun).
 */
const bukaLayarBesar = () => {
  window.open('/admin/layar-besar', '_blank', 'noopener,noreferrer')
}

export default function Dashboard() {
  const { sesi } = useApp()
  const [rentangJam, setRentangJam] = useState(12)
  const [konfirmasi, setKonfirmasi] = useState(null)

  const { data, memuat, muatUlang } = useAdminPage('/admin', {
    izin: 'dashboard',
    polling: POLLING_DETIK * 1000,
  })
  const { jalankan, memuat: memproses } = useAksiAdmin()

  /* Semua hook harus dipanggil SEBELUM return awal apa pun, kalau tidak React
     akan complaining "hooks called conditionally" saat halaman berpindah dari
     "memuat" ke "ada data". */

  /* Hitung mundur yang berdetak: server mengirim sisa waktu, lalu renderer
     menguranginya sendiri tiap detik supaya tidak terlihat melompat
     setiap polling 20 detik. */
  const sisaPenutupan = useHitungMundur(data?.penutupan?.detik ?? null, !!data?.penutupan?.nama)

  /* Cincin "sejak berapa detik data terakhir di-sync". */
  const refresh = useDetikRefresh(data?.diperbarui, POLLING_DETIK)

  /* Rentang grafik dipotong di sisi client — data mentahnya cuma 12 bucket,
     jadi tidak perlu request ulang ke server setiap kali admin klik. */
  const trenTampil = useMemo(() => {
    const tren = data?.tren_jam ?? { label: [], data: [] }
    const potong = Math.max(1, Math.min(rentangJam, tren.data.length))

    return {
      label: tren.label.slice(-potong),
      data: tren.data.slice(-potong),
    }
  }, [data?.tren_jam, rentangJam])

  /* Jam tersibuk pada rentang yang sedang ditampilkan. Harus dihitung lewat
     hook DI ATAS return awal apa pun — kalau tidak, React menghitung jumlah
     hook berbeda antara render "memuat" dan render "ada data". */
  const trenPuncak = useMemo(() => {
    let nilai = 0
    let indeks = -1

    trenTampil.data.forEach((v, i) => {
      const n = Number(v) || 0
      if (n > nilai) {
        nilai = n
        indeks = i
      }
    })

    return { nilai, label: indeks >= 0 ? trenTampil.label[indeks] : 'Belum ada' }
  }, [trenTampil])

  const boleh = (izin) => !Array.isArray(sesi.izin) || sesi.izin.includes(izin)

  /* --- Aksi kritis hari-H -------------------------------------------- */

  const toggleJeda = () =>
    setKonfirmasi({
      judul: data?.status?.dijeda ? 'Lanjutkan pemungutan?' : 'Jeda pemungutan suara?',
      pesan: data?.status?.dijeda
        ? 'Semua pemilih akan bisa memilih kembali setelah jeda dicabut.'
        : 'Semua pemilihan akan MENOLAK suara sampai jeda dicabut. Gunakan hanya bila ada alasan kuat.',
      tombol: data?.status?.dijeda ? 'Ya, Lanjutkan' : 'Ya, Jeda',
      warna: data?.status?.dijeda ? 'utama' : 'bahaya',
      jalankan: async () => {
        await jalankan(() => api.post('/admin/kendali/jeda'))
        setKonfirmasi(null)
        muatUlang()
      },
    })

  if (memuat && !data) {
    return (
      <KerangkaAdmin judul="Dashboard">
        <Memuat kartu />
      </KerangkaAdmin>
    )
  }

  if (!data) {
    return (
      <KerangkaAdmin judul="Dashboard">
        <Kartu className="p-10 text-center text-[var(--c-text-muted)]">
          Gagal memuat dashboard.
        </Kartu>
      </KerangkaAdmin>
    )
  }

  const s = data.statistik
  const belum = Math.max(0, s.total_pemilih - s.siswa_sudah)
  const tren = data.tren_jam
  const jamTerakhir = tren.data[tren.data.length - 1] ?? 0

  /* Pembanding: bucket terakhir (jam berjalan, belum penuh) vs jam sebelumnya. */
  const deltaJam = persenPerubahan(jamTerakhir, tren.data[tren.data.length - 2] ?? 0)

  /* Statistik tren pada rentang yang sedang ditampilkan (bukan 12 jam penuh),
     supaya angkanya cocok dengan grafik yang terlihat. */
  const trenTotal = trenTampil.data.reduce((a, b) => a + (Number(b) || 0), 0)
  const trenRataRata = trenTampil.data.length
    ? Math.round(trenTotal / trenTampil.data.length)
    : 0

  return (
    <KerangkaAdmin judul="Dashboard">
      <div className="space-y-6">
        {/* ================= HERO / BAR STATUS LIVE ================= */}
        <Hero className="animate-fade-in">
          <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-5">
            <div className="space-y-1.5 min-w-0">
              <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-white/70">
                Dashboard Admin
              </p>
              <h1 className="text-xl sm:text-2xl font-bold leading-tight">
                Halo, {sesi.user?.nama ?? 'Panitia'}
              </h1>
              <p className="text-[12px] text-white/75 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                <span>Diperbarui {tanggalJam(data.diperbarui)} WIB</span>
                <span className="inline-flex items-center gap-1.5">
                  <Cincin
                    persen={refresh.persen}
                    ukuran={12}
                    tebal={2}
                    warna="#ffffff"
                    jejak="rgba(255,255,255,0.3)"
                  />
                  <span>sinkron {refresh.sisa} dtk lagi</span>
                </span>
              </p>
            </div>

            <div className="flex flex-col items-start lg:items-end gap-3 shrink-0">
              {/* Hitung mundur yang berdetak tiap detik. */}
              {data.penutupan?.nama ? (
                <div className="text-left lg:text-right">
                  <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-white/70">
                    Ditutup dalam
                  </p>
                  <p
                    className="text-3xl sm:text-4xl font-bold leading-none mt-1 tabular-nums"
                    aria-live="off"
                  >
                    {durasiHMS(sisaPenutupan)}
                  </p>
                  <p className="text-[11px] text-white/75 mt-1 max-w-[16rem] truncate">
                    {data.penutupan.nama}
                  </p>
                </div>
              ) : null}

              <div className="flex flex-wrap gap-1.5 lg:justify-end">
                <Chip denyut>{data.ringkasan_aktif.length} pemilihan aktif</Chip>

                {data.status.dijeda && (
                  <Chip warna="bahaya" ikon={<Icon name="pause" className="w-3 h-3" />}>
                    Sedang dijeda
                  </Chip>
                )}

                

                {data.live?.tersedia && (
                  <Chip ikon={<Icon name="monitor" className="w-3 h-3" />}>
                    {angka(data.live.aktif)} sedang memilih
                  </Chip>
                )}
              </div>
            </div>
          </div>

          {/* Aksi kritis: terjangkau dalam satu klik, tanpa pindah halaman. */}
          <div className="relative mt-5 pt-4 border-t border-white/20 flex flex-wrap items-center gap-2">
            <span className="text-[10px] font-bold uppercase tracking-[0.14em] text-white/70 mr-1">
              Pintasan
            </span>

            {boleh('kendali') && (
              <>
                <Tombol
                  varian="hero"
                  ukuran="kecil"
                  onClick={toggleJeda}
                  memuat={memproses}
                >
                  <Icon name={data.status.dijeda ? 'play' : 'pause'} className="w-3.5 h-3.5" />
                  {data.status.dijeda ? 'Lanjutkan' : 'Jeda Pemungutan'}
                </Tombol>

                </>
            )}

            {boleh('hasil') && (
              <Tombol varian="hero" ukuran="kecil" onClick={bukaLayarBesar}>
                <Icon name="monitor" className="w-3.5 h-3.5" />
                Layar Besar
              </Tombol>
            )}

            <TombolIkon varian="hero" label="Muat ulang sekarang" onClick={() => muatUlang()}>
              <Icon name="refresh" className="w-4 h-4" />
            </TombolIkon>
          </div>
        </Hero>

        {data.hasil_sementara?.terkunci?.length > 0 && (
          <Peringatan warna="informasi" ikon={<Icon name="lock" className="w-5 h-5" />}>
            <b>Hasil sementara disembunyikan.</b>{' '}
            {data.hasil_sementara.alasan ||
              'Perolehan suara tidak ditampilkan sampai pemungutan ditutup.'}
            <span className="block mt-1 text-[12px]">
              Pemilihan: {data.hasil_sementara.terkunci.map((t) => t.nama).join(', ')}.
            </span>
          </Peringatan>
        )}

        {/* ================= ALUR KERJA: SIAPKAN -> BERJALAN -> HASIL ================= */}
        <AlurKerja data={data} boleh={boleh} />

        {/* ================= PERLU PERHATIAN ================= */}
        <PerluPerhatian data={data} />

        {/* ================= ANGKA UTAMA ================= */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <KartuStatistik
            label="Total Pemilihan"
            nilai={<Angka nilai={s.total_pemilihan} />}
            warna="primary"
            ikon={<Icon name="file-text" className="w-5 h-5" />}
          />
          <KartuStatistik
            label="Total Pemilih"
            nilai={<Angka nilai={s.total_pemilih} />}
            warna="sky"
            ikon={<Icon name="users" className="w-5 h-5" />}
          />
          <KartuStatistik
            label="Total Kandidat"
            nilai={<Angka nilai={s.total_kandidat} />}
            warna="informasi"
            ikon={<Icon name="users-collaboration" className="w-5 h-5" />}
          />
          <KartuStatistik
            label="Suara Masuk"
            nilai={<Angka nilai={s.total_suara} />}
            sub={`${angka(s.suara_hari_ini)} hari ini`}
            delta={deltaJam}
            tren={tren.data}
            warna="sukses"
            ikon={<Icon name="bar-chart" className="w-5 h-5" />}
          />
        </div>

        {/* ================= PARTISIPASI + AKSI CEPAT ================= */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <Panel
            className="lg:col-span-3 animate-slide-up"
            judul="Partisipasi Pemilih"
            keterangan="Siswa yang sudah dan belum memilih"
            ikon={<Icon name="clipboard-check" className="w-4 h-4" />}
            aksi={
              <Link
                to="/admin/pantau"
                className="inline-flex items-center gap-1 text-xs font-semibold
                  text-[var(--c-primary-dark)] hover:underline"
              >
                Pantau detail
                <Icon name="chevron-right" className="w-3.5 h-3.5" />
              </Link>
            }
          >
            <div className="flex flex-col md:flex-row items-center gap-8">
              <Donat persen={s.persen_partisipasi} label="Partisipasi" />

              <div className="flex-1 w-full space-y-2.5">
                <BarisRingkas
                  warna="var(--c-emerald)"
                  latar="bg-[var(--c-emerald-soft)]"
                  label="Sudah Memilih"
                  nilai={s.siswa_sudah}
                  satuan="siswa"
                />
                <BarisRingkas
                  warna="var(--c-text-muted)"
                  latar="bg-[var(--c-bg-page)]"
                  label="Belum Memilih"
                  nilai={belum}
                  satuan="siswa"
                />

                <div className="grid grid-cols-2 gap-2.5 pt-1">
                  <KecilAngka
                    label="Hari ini"
                    nilai={s.suara_hari_ini}
                    satuan="suara"
                    warna="var(--c-sky)"
                  />
                  <KecilAngka
                    label="5 menit terakhir"
                    nilai={s.suara_5menit}
                    satuan="suara"
                    warna="var(--c-emerald)"
                  />
                </div>
              </div>
            </div>
          </Panel>

        </div>

        {/* ================= PEMILIHAN AKTIF ================= */}
        <Panel
          judul="Pemilihan Sedang Aktif"
          keterangan={
            data.ringkasan_aktif.length > 0
              ? `${data.ringkasan_aktif.length} sedang berlangsung`
              : undefined
          }
          ikon={<Icon name="monitor" className="w-4 h-4" />}
        >
          {data.ringkasan_aktif.length === 0 ? (
            <KosongDashed
              ikon={<Icon name="file-text" className="w-5 h-5" />}
              pesan="Tidak ada pemilihan yang aktif saat ini."
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {data.ringkasan_aktif.map((p) => (
                <div
                  key={p.id}
                  className="kasya-kartu kasya-kartu-aktif rounded-xl p-5 animate-fade-in"
                >
                  <div className="flex items-start justify-between gap-3 mb-4">
                    <div className="min-w-0">
                      <h3 className="font-bold text-[var(--c-text)] truncate">{p.nama}</h3>
                      <p className="text-xs text-[var(--c-text-muted)] mt-0.5">
                        Berakhir {tanggalPanjangSingkat(p.selesai)}
                      </p>
                    </div>
                    <Lencana
                      warna="sukses"
                      ikon={<span className="denyut w-1.5 h-1.5 rounded-full bg-current" />}
                    >
                      Aktif
                    </Lencana>
                  </div>

                  <div className="flex items-end justify-between mb-2">
                    <div>
                      <LabelKecil>Suara terkumpul</LabelKecil>
                      <p className="text-2xl font-bold text-[var(--c-primary)] leading-none mt-1 tabular-nums">
                        <Angka nilai={p.suara} />
                      </p>
                    </div>
                    <div className="text-right">
                      <LabelKecil>Partisipasi</LabelKecil>
                      <p className="text-lg font-bold text-[var(--c-text)] mt-0.5 tabular-nums">
                        {p.persen}%
                      </p>
                    </div>
                  </div>

                  <BilahProgres persen={p.persen} tinggi="h-2" />
                  <p className="text-[11px] text-[var(--c-text-muted)] mt-2">
                    {angka(p.sudah)} / {angka(p.peserta)} peserta sudah memilih
                  </p>
                </div>
              ))}
            </div>
          )}
        </Panel>

        {/* ================= TREN + AKTIVITAS =================
            `items-start` penting: tanpa itu, grid meregangkan kedua panel
            sampai sama tinggi, sehingga tinggi Tren ikut ditentukan oleh
            jumlah item di Aktivitas Terbaru. */}
        <div className="grid grid-cols-1 lg:grid-cols-3 items-start gap-5">
          <Panel
            className="lg:col-span-2"
            judul="Tren Suara Masuk"
            keterangan="Jumlah suara per jam (WIB)"
            ikon={<Icon name="bar-chart" className="w-4 h-4" />}
            aksi={
              <div
                role="group"
                aria-label="Rentang grafik"
                className="flex items-center gap-0.5 p-0.5 rounded-lg bg-[var(--c-bg-page)] border border-[var(--c-border)]"
              >
                {/* Backend hanya mengirim 12 bucket, jadi rentang dibatasi di situ. */}
                {[6, 12].map((j) => (
                  <button
                    key={j}
                    type="button"
                    onClick={() => setRentangJam(j)}
                    aria-pressed={rentangJam === j}
                    className={`px-2.5 h-7 rounded-md text-[11px] font-semibold transition-colors ${
                      rentangJam === j
                        ? 'bg-[var(--c-bg-surface)] text-[var(--c-primary)] shadow-sm'
                        : 'text-[var(--c-text-muted)] hover:text-[var(--c-text)]'
                    }`}
                  >
                    {j} jam
                  </button>
                ))}
              </div>
            }
          >
            {s.total_suara > 0 ? (
              <>
                <GrafikBatang
                  label={trenTampil.label}
                  data={trenTampil.data}
                  tinggi={260}
                  warna="var(--c-primary)"
                  warnaIsi="var(--c-primary)"
                  sorotTerakhir
                />

                {/* Ringkasan tren dalam bentuk kartu, bukan paragraf panjang:
                    angkanya bisa dibandingkan sekilas tanpa membaca teks. */}
                <dl className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 mt-4">
                  <RingkasTren
                    label="Jam berjalan"
                    nilai={jamTerakhir}
                    sub="belum genap satu jam"
                  />
                  <RingkasTren
                    label="Dibanding jam lalu"
                    nilai={
                      deltaJam === null
                        ? '-'
                        : `${deltaJam >= 0 ? '+' : ''}${deltaJam}%`
                    }
                    sub={deltaJam === null ? 'tidak ada pembanding' : deltaJam >= 0 ? 'naik' : 'turun'}
                    warna={
                      deltaJam === null
                        ? 'var(--c-text)'
                        : deltaJam >= 0
                          ? 'var(--c-emerald)'
                          : 'var(--c-rose)'
                    }
                  />
                  <RingkasTren label="Puncak" nilai={trenPuncak.nilai} sub={trenPuncak.label} />
                  <RingkasTren
                    label={`Total ${rentangJam} jam`}
                    nilai={trenTotal}
                    sub={`rata-rata ${trenRataRata}/jam`}
                  />
                </dl>

                <p className="text-[11px] text-[var(--c-text-subtle)] mt-2.5">
                  Batang paling kanan diredupkan karena jam berjalan belum genap satu jam.
                </p>
              </>
            ) : (
              <KosongDashed pesan="Belum ada suara masuk." />
            )}
          </Panel>

          <AktivitasTerbaru data={data} />
        </div>
      </div>

      {/* Konfirmasi untuk aksi kritis. */}
      <Modal
        buka={!!konfirmasi}
        onTutup={() => !memproses && setKonfirmasi(null)}
        judul={konfirmasi?.judul}
        lebar="max-w-md"
        aksi={
          <>
            <Tombol varian="sekunder" onClick={() => setKonfirmasi(null)} disabled={memproses}>
              Batal
            </Tombol>
            <Tombol
              varian={konfirmasi?.warna ?? 'utama'}
              onClick={konfirmasi?.jalankan}
              memuat={memproses}
            >
              {konfirmasi?.tombol}
            </Tombol>
          </>
        }
      >
        <div className="flex items-start gap-3">
          <span
            className={`shrink-0 w-10 h-10 grid place-items-center rounded-xl
              ${
                konfirmasi?.warna === 'bahaya'
                  ? 'bg-[var(--c-rose-soft)] text-[var(--c-bahaya)]'
                  : 'bg-[var(--c-primary-soft)] text-[var(--c-primary-dark)]'
              }`}
          >
            <Icon name="warning" className="w-5 h-5" />
          </span>
          <p className="text-[var(--c-text-muted)] pt-2">{konfirmasi?.pesan}</p>
        </div>
      </Modal>
    </KerangkaAdmin>
  )
}

/* ------------------------------------------------------------------ */
/* PERLU PERHATIAN                                                     */
/* ------------------------------------------------------------------ */

/**
 * Daftar kondisi yang perlu ditindak admin.
 *
 * Sengaja hanya tampil kalau memang ada masalah. Strip yang kosong membuat
 * layar terasa lebih tenang, dan membuat peringatan yang benar-benar muncul
 * terasa jauh lebih serius.
 */
function PerluPerhatian({ data }) {
  const s = data.statistik
  const lalu = []

  /* Pemungutan dijeda — kondisi paling kritis. */
  if (data.status.dijeda) {
    lalu.push({
      kunci: 'jeda',
      warna: 'bahaya',
      ikon: 'pause',
      judul: 'Pemungutan suara sedang dijeda',
      pesan: 'Semua pemilihan menolak suara sementara. Jangan lupa mencabut jeda setelah selesai.',
      ke: null,
    })
  }

  /* Satu NIS login di beberapa komputer — risiko suara terhitung dua kali. */
  if (data.live?.tersedia && data.live.ganda.length > 0) {
    const daftar = data.live.ganda
      .slice(0, 3)
      .map((g) => `${g.nama} (${g.jumlah} perangkat)`)
      .join(', ')

    lalu.push({
      kunci: 'ganda',
      warna: 'bahaya',
      ikon: 'shield',
      judul: `${data.live.ganda.length} pemilih login di lebih dari satu komputer`,
      pesan: `Periksa dan keluarkan sesi ganda dari Pemilih Online. ${daftar}.`,
      ke: '/admin/sesi',
    })
  }

  /* Tidak ada suara masuk padahal masih ada pemilihan aktif. */
  if (
    data.ringkasan_aktif.length > 0 &&
    s.total_suara > 0 &&
    s.suara_5menit === 0
  ) {
    lalu.push({
      kunci: 'hening',
      warna: 'peringatan',
      ikon: 'clock',
      judul: 'Tidak ada suara masuk dalam 5 menit terakhir',
      pesan: `Pemungutan masih berjalan dengan ${angka(s.total_suara)} suara. Periksa sesi pemilih bila ini tidak disengaja.`,
      ke: '/admin/kendali',
    })
  }

  /* Kelas yang masih di bawah separuh. */
  const kelasTertinggal = data.per_kelas.filter((k) => k.persen < BAWAH_50_PERSEN)
  if (kelasTertinggal.length > 0 && data.per_kelas.length > 0) {
    const nama = kelasTertinggal
      .slice(0, 4)
      .map((k) => k.kelas)
      .join(', ')

    lalu.push({
      kunci: 'kelas',
      warna: 'peringatan',
      ikon: 'megaphone',
      judul: `${kelasTertinggal.length} kelas belum melewati ${BAWAH_50_PERSEN}% partisipasi`,
      pesan: `${nama}${kelasTertinggal.length > 4 ? ' dan lainnya' : ''}. Bisa dikanggil lewat pengumuman di Kendali Hari-H.`,
      ke: '/admin/pantau',
    })
  }

  /* Backup harian belum ada. */
  if (data.kesehatan?.tersedia) {
    const k = data.kesehatan
    const belumBackup =
      !k.backup_terakhir ||
      new Date().getTime() - new Date(k.backup_terakhir).getTime() > 24 * 3600 * 1000

    if (belumBackup) {
      lalu.push({
        kunci: 'backup',
        warna: 'peringatan',
        ikon: 'database',
        judul: 'Belum ada backup database dalam 24 jam terakhir',
        pesan: 'Unduh salinan database sebelum pemungutan ditutup sebagai pengaman.',
        ke: '/admin/backup',
      })
    }
  }

  if (lalu.length === 0) return null

  return (
    <section aria-label="Perlu perhatian" className="space-y-2.5">
      {lalu.map((p) => (
        <div
          key={p.kunci}
          className={`flex flex-wrap items-center gap-3 px-4 py-3 rounded-xl border
            ${
              p.warna === 'bahaya'
                ? 'bg-[var(--c-rose-soft)] border-[var(--c-rose)]/35'
                : 'bg-[var(--c-amber-soft)] border-[var(--c-amber)]/35'
            }`}
        >
          <span
            className={`shrink-0 w-8 h-8 grid place-items-center rounded-lg text-white
              ${p.warna === 'bahaya' ? 'bg-[var(--c-bahaya)]' : 'bg-[var(--c-amber)]'}`}
          >
            <Icon name={p.ikon} className="w-4 h-4" />
          </span>

          <div className="min-w-0 flex-1">
            <p className="text-[13px] font-bold text-[var(--c-text)]">{p.judul}</p>
            <p className="text-[12px] text-[var(--c-text-muted)] mt-0.5">{p.pesan}</p>
          </div>

          {p.ke && (
            <Link
              to={p.ke}
              className="shrink-0 inline-flex items-center gap-1 h-8 px-3 rounded-lg
                bg-[var(--c-bg-surface)] border border-[var(--c-border)]
                text-[12px] font-semibold text-[var(--c-text)] hover:border-[var(--c-primary)]
                transition-colors"
            >
              Tindak lanjuti
              <Icon name="chevron-right" className="w-3.5 h-3.5" />
            </Link>
          )}
        </div>
      ))}
    </section>
  )
}

/* ------------------------------------------------------------------ */
/* AKTIVITAS TERBARU                                                  */
/* ------------------------------------------------------------------ */

/* Peta warna dari backend (CatatanAktivitas::warna()) ke token CSS. */
const WARNA_AKTIVITAS = {
  emerald: 'var(--c-emerald)',
  amber: 'var(--c-amber)',
  red: 'var(--c-rose)',
  sky: 'var(--c-sky)',
  slate: 'var(--c-text-muted)',
}

/**
 * Linimasa ringkas aksi admin terakhir (hanya beberapa; selebihnya lewat tombol
 * "Lihat semua aktivitas" ke halaman Catatan Aktivitas).
 *
 * Menggantikan "Partisipasi per Kelas": informasi jenis ini jauh lebih berguna
 * saat pemungutan berlangsung — panitia bisa langsung tahu "tadi siapa yang
 * mengubah apa" tanpa pindah halaman. Label & warna sudah dikirim backend,
 * jadi daftar aksi tidak perlu diduplikasi di frontend.
 */
const JUMLAH_AKTIVITAS_RINGKAS = 3

function AktivitasTerbaru({ data }) {
  const a = data.aktivitas

  if (!a?.tersedia) return null

  const tampil = a.items.slice(0, JUMLAH_AKTIVITAS_RINGKAS)
  const sisa = a.items.length - tampil.length

  return (
    <Panel
      judul="Aktivitas Terbaru"
      keterangan={`${tampil.length} aksi terakhir`}
      ikon={<Icon name="clock" className="w-4 h-4" />}
    >
      {a.items.length === 0 ? (
        <KosongDashed pesan="Belum ada aktivitas tercatat." />
      ) : (
        <ol className="relative space-y-3 pl-6">
          {/* Garis penghubung linimasa; berhenti sebelum titik terakhir. */}
          <span
            aria-hidden="true"
            className="absolute left-[7px] top-1.5 bottom-3 w-px bg-[var(--c-border)]"
          />

          {tampil.map((it) => {
            const warna = WARNA_AKTIVITAS[it.warna] ?? WARNA_AKTIVITAS.slate

            return (
              <li key={it.id} className="relative">
                <span
                  aria-hidden="true"
                  className="absolute -left-6 top-1.5 w-2.5 h-2.5 rounded-full ring-4"
                  style={{ background: warna, boxShadow: `0 0 0 4px var(--c-bg-surface)` }}
                />

                <p className="text-[13px] font-semibold text-[var(--c-text)] leading-snug">
                  {it.label}
                </p>

                {it.deskripsi && (
                  <p className="text-[12px] text-[var(--c-text-muted)] mt-0.5 break-words line-clamp-2">
                    {it.deskripsi}
                  </p>
                )}

                <p className="text-[11px] text-[var(--c-text-subtle)] mt-0.5">
                  {it.nama}, {sejak(it.waktu)}
                </p>
              </li>
            )
          })}
        </ol>
      )}

      <Link
        to="/admin/audit"
        className="mt-4 flex items-center justify-center gap-1.5 w-full rounded-lg border
          border-[var(--c-border)] px-3 py-2 text-[13px] font-semibold text-[var(--c-text)]
          hover:border-[var(--c-primary)] hover:text-[var(--c-primary-dark)] transition-colors
          focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2
          focus-visible:outline-[var(--c-primary)]"
      >
        Lihat semua aktivitas{sisa > 0 ? ` (+${sisa} lagi)` : ''}
        <Icon name="chevron-right" className="w-4 h-4" />
      </Link>
    </Panel>
  )
}

/* ------------------------------------------------------------------ */
/* Potongan kecil                                                     */
/* ------------------------------------------------------------------ */

/** Baris ringkasan di dalam kartu partisipasi. */
function BarisRingkas({ warna, latar, label, nilai, satuan }) {
  return (
    <div
      className={`flex items-center justify-between py-3 px-4 rounded-xl ${latar} border border-[var(--c-border)]/60`}
    >
      <div className="flex items-center gap-2.5">
        <span className="w-2 h-2 rounded-full" style={{ background: warna }} />
        <span className="text-[13px] font-semibold text-[var(--c-text)]">{label}</span>
      </div>
      <span className="text-base font-bold text-[var(--c-text)]">
        <Angka nilai={nilai} />{' '}
        <span className="text-[10px] font-medium text-[var(--c-text-muted)]">{satuan}</span>
      </span>
    </div>
  )
}

/** Kotak angka ringkas di bawah grafik tren. */
function RingkasTren({ label, nilai, sub, warna = 'var(--c-text)' }) {
  return (
    <div className="rounded-xl border border-[var(--c-border)] bg-[var(--c-bg-page)] px-4 py-3 min-w-0">
      <dt className="text-[11px] text-[var(--c-text-muted)] truncate">{label}</dt>
      <dd
        className="text-[17px] font-bold leading-tight mt-0.5 tabular-nums truncate"
        style={{ color: warna }}
      >
        {nilai}
      </dd>
      {sub && <p className="text-[11px] text-[var(--c-text-subtle)] truncate">{sub}</p>}
    </div>
  )
}

/** Kotak angka kecil (suara hari ini / 5 menit terakhir). */
function KecilAngka({ label, nilai, satuan, warna }) {
  return (
    <div className="rounded-xl border border-[var(--c-border)] p-4 bg-[var(--c-bg-page)]">
      <LabelKecil>{label}</LabelKecil>
      <p className="text-lg font-bold mt-0.5 tabular-nums" style={{ color: warna }}>
        <Angka nilai={nilai} />{' '}
        <span className="text-[10px] font-medium text-[var(--c-text-muted)]">{satuan}</span>
      </p>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Panel Aksi Cepat                                                   */
/* ------------------------------------------------------------------ */

const KUNCI_PANDUAN = 'kasya_panduan_ciut'

/**
 * Panduan alur kerja panitia: Persiapan -> Pelaksanaan -> Hasil.
 *
 * - Status tiap langkah dihitung dari angka yang sudah dimuat dashboard
 *   (tanpa endpoint baru). Langkah tanpa penanda selesai/belum (mis. "Pantau")
 *   hanya berupa pintasan.
 * - Satu bar "Langkah berikutnya" menunjuk persis apa yang perlu dilakukan
 *   sekarang, dengan satu tombol.
 * - Panduan bisa disembunyikan (pilihan diingat); bar langkah berikutnya tetap tampil.
 * - Tautan hanya muncul bila perannya punya izin.
 */
function AlurKerja({ data, boleh }) {
  const st = data.statistik ?? {}
  const aktif = data.ringkasan_aktif?.length ?? 0
  const dijeda = Boolean(data.status?.dijeda)
  const nPemilihan = Number(st.total_pemilihan) || 0
  const nKandidat = Number(st.total_kandidat) || 0
  const nPemilih = Number(st.total_pemilih) || 0
  const nSuara = Number(st.total_suara) || 0

  const [ciut, setCiut] = useState(() => {
    try {
      return localStorage.getItem(KUNCI_PANDUAN) === 'true'
    } catch {
      return false
    }
  })
  useEffect(() => {
    try {
      localStorage.setItem(KUNCI_PANDUAN, String(ciut))
    } catch {
      /* abaikan */
    }
  }, [ciut])

  const siap = nPemilihan > 0 && nKandidat > 0 && nPemilih > 0
  const selesai = aktif === 0 && nSuara > 0

  const tahap = [
    {
      no: 1,
      judul: 'Persiapan',
      ket: 'Sebelum hari pemilihan',
      langkah: [
        { t: 'Buat pemilihan', done: nPemilihan > 0, info: `${angka(nPemilihan)} dibuat`, to: '/admin/pemilihan', izin: 'pemilihan' },
        { t: 'Daftarkan kandidat', done: nKandidat > 0, info: `${angka(nKandidat)} kandidat`, to: '/admin/kandidat', izin: 'kandidat' },
        { t: 'Tambah kelas dan pemilih', done: nPemilih > 0, info: `${angka(nPemilih)} pemilih`, to: '/admin/anggota', izin: 'anggota' },
        { t: 'Cetak kartu pemilih', info: 'Dibagikan sebelum hari-H', to: '/admin/anggota', izin: 'kode_kartu' },
      ],
    },
    {
      no: 2,
      judul: 'Pelaksanaan',
      ket: 'Saat pemungutan suara',
      langkah: [
        { t: 'Buka pemilihan (status Aktif)', done: aktif > 0 || selesai, info: aktif > 0 ? `${aktif} aktif` : undefined, to: '/admin/pemilihan', izin: 'pemilihan' },
        { t: 'Pantau siapa yang sudah memilih', to: '/admin/pantau', izin: 'pantau' },
        { t: 'Jeda darurat bila ada masalah', info: dijeda ? 'Sedang dijeda' : undefined, to: '/admin/kendali', izin: 'kendali' },
      ],
    },
    {
      no: 3,
      judul: 'Hasil',
      ket: 'Setelah ditutup',
      langkah: [
        { t: 'Tutup pemilihan sesuai jadwal', done: selesai, to: '/admin/pemilihan', izin: 'pemilihan' },
        { t: 'Lihat perolehan suara', info: nSuara > 0 ? `${angka(nSuara)} suara` : undefined, to: '/admin/hasil', izin: 'hasil' },
        { t: 'Tampilkan di Layar Besar', to: '/admin/layar-besar', izin: 'hasil' },
        { t: 'Ekspor laporan Excel / PDF', to: '/admin/hasil', izin: 'export' },
      ],
    },
  ]

  // Langkah berikutnya: satu saran paling mendesak.
  let berikut
  if (nPemilihan === 0) berikut = { t: 'Buat pemilihan pertama', d: 'Tentukan nama, jadwal, dan jenis pemilihan.', to: '/admin/pemilihan', izin: 'pemilihan', tahap: 1 }
  else if (nKandidat === 0) berikut = { t: 'Daftarkan kandidat', d: 'Pemilihan butuh minimal satu kandidat.', to: '/admin/kandidat', izin: 'kandidat', tahap: 1 }
  else if (nPemilih === 0) berikut = { t: 'Tambah pemilih', d: 'Impor dari Excel atau tambah satu per satu.', to: '/admin/anggota', izin: 'anggota', tahap: 1 }
  else if (dijeda) berikut = { t: 'Lanjutkan pemungutan', d: 'Pemungutan sedang dijeda; pemilih belum bisa memilih.', to: '/admin/kendali', izin: 'kendali', tahap: 2 }
  else if (aktif > 0) berikut = { t: 'Pantau partisipasi', d: `${aktif} pemilihan sedang berjalan.`, to: '/admin/pantau', izin: 'pantau', tahap: 2 }
  else if (selesai) berikut = { t: 'Lihat hasil pemilihan', d: 'Pemungutan sudah selesai.', to: '/admin/hasil', izin: 'hasil', tahap: 3 }
  else berikut = { t: 'Buka pemilihan', d: 'Semua data siap. Ubah status pemilihan menjadi Aktif.', to: '/admin/pemilihan', izin: 'pemilihan', tahap: 2 }

  const fokus = berikut.tahap

  return (
    <section
      aria-label="Panduan alur kerja pemilihan"
      className="rounded-xl border border-[var(--c-border)] bg-[var(--c-bg-surface)]"
    >
      <div className="flex items-center justify-between gap-3 px-4 pt-4">
        <div className="min-w-0">
          <h2 className="font-bold text-[var(--c-text)]">Alur Kerja Pemilihan</h2>
          <p className="text-[12px] text-[var(--c-text-muted)]">
            Ikuti tahap 1 sampai 3. Tanda centang menandai langkah yang sudah selesai.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setCiut((v) => !v)}
          aria-expanded={!ciut}
          className="shrink-0 inline-flex items-center gap-1 text-[12px] font-semibold
            text-[var(--c-primary-dark)] hover:underline"
        >
          <Icon name={ciut ? 'chevron-down' : 'chevron-up'} className="w-4 h-4" />
          {ciut ? 'Tampilkan panduan' : 'Sembunyikan panduan'}
        </button>
      </div>

      {/* Langkah berikutnya */}
      <div
        className="mx-4 mt-3 flex flex-col sm:flex-row sm:items-center gap-3 rounded-lg border
          border-[var(--c-primary-soft-border)] bg-[var(--c-primary-soft)] px-4 py-3"
      >
        <div className="min-w-0 flex-1">
          <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--c-text-muted)]">
            Langkah berikutnya (Tahap {berikut.tahap})
          </p>
          <p className="text-[14px] font-bold text-[var(--c-text)]">{berikut.t}</p>
          <p className="text-[12px] text-[var(--c-text-muted)]">{berikut.d}</p>
        </div>
        {boleh(berikut.izin) ? (
          <Link
            to={berikut.to}
            className="shrink-0 inline-flex items-center justify-center gap-1.5 rounded-lg px-3.5 py-2
              text-[13px] font-semibold bg-[var(--c-primary)] text-white hover:opacity-90
              focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2
              focus-visible:outline-[var(--c-primary)]"
          >
            Lanjut
            <Icon name="chevron-right" className="w-4 h-4" />
          </Link>
        ) : (
          <p className="text-[12px] text-[var(--c-text-muted)] sm:max-w-[14rem]">
            Langkah ini dikerjakan admin yang punya izin.
          </p>
        )}
      </div>

      {!ciut && (
        <ol className="grid grid-cols-1 md:grid-cols-3 gap-3 p-4">
          {tahap.map((t) => {
            const penanda = t.langkah.filter((x) => x.done !== undefined)
            const lengkap = penanda.length > 0 && penanda.every((x) => x.done)
            const sekarang = t.no === fokus

            return (
              <li
                key={t.no}
                aria-current={sekarang ? 'step' : undefined}
                className={`rounded-lg border p-3.5 ${
                  sekarang
                    ? 'border-[var(--c-primary)] ring-1 ring-[var(--c-primary-soft-border)]'
                    : 'border-[var(--c-border)]'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <span
                    className={`w-6 h-6 rounded-full grid place-items-center text-[12px] font-bold ${
                      lengkap
                        ? 'bg-[var(--c-sukses)] text-white'
                        : sekarang
                          ? 'bg-[var(--c-primary)] text-white'
                          : 'bg-[var(--c-primary-soft)] text-[var(--c-text-muted)]'
                    }`}
                  >
                    {lengkap ? <Icon name="check" className="w-3.5 h-3.5" /> : t.no}
                  </span>
                  <div className="min-w-0">
                    <h3 className="font-bold leading-tight text-[var(--c-text)]">{t.judul}</h3>
                    <p className="text-[11px] text-[var(--c-text-muted)]">{t.ket}</p>
                  </div>
                  {sekarang && (
                    <span className="ml-auto text-[11px] font-semibold text-[var(--c-primary-dark)]">
                      Sekarang
                    </span>
                  )}
                </div>

                <ul className="mt-3 space-y-2">
                  {t.langkah.map((x, i) => {
                    const isi = (
                      <>
                        {x.done ? (
                          <Icon name="check-circle" className="w-4 h-4 shrink-0 mt-px text-[var(--c-sukses)]" />
                        ) : (
                          <span
                            aria-hidden="true"
                            className="w-4 h-4 shrink-0 mt-px rounded-full border border-[var(--c-border)]
                              text-[10px] leading-[14px] text-center text-[var(--c-text-muted)]"
                          >
                            {i + 1}
                          </span>
                        )}
                        <span className="min-w-0">
                          <span className="sr-only">{x.done ? 'Selesai: ' : 'Belum: '}</span>
                          <span className="block text-[13px] text-[var(--c-text)]">{x.t}</span>
                          {x.info && (
                            <span className="block text-[11px] text-[var(--c-text-muted)]">{x.info}</span>
                          )}
                        </span>
                      </>
                    )

                    return (
                      <li key={x.t}>
                        {boleh(x.izin) ? (
                          <Link to={x.to} className="flex items-start gap-2 hover:underline">
                            {isi}
                          </Link>
                        ) : (
                          <span className="flex items-start gap-2 opacity-70">{isi}</span>
                        )}
                      </li>
                    )
                  })}
                </ul>
              </li>
            )
          })}
        </ol>
      )}

      {ciut && <div className="h-4" />}
    </section>
  )
}

/* ------------------------------------------------------------------ */
/* Format helpers                                                      */
/* ------------------------------------------------------------------ */

const BULAN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des']

/** "2026-10-20" -> "20 Okt 2026" */
function tanggalPanjangSingkat(iso) {
  if (!iso) return '-'
  const bagian = String(iso).split('-').map(Number)
  if (bagian.length < 3) return '-'
  return `${bagian[2]} ${BULAN[bagian[1] - 1]} ${bagian[0]}`
}