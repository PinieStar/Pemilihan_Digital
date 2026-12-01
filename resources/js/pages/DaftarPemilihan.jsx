import { useEffect, useState } from 'react'
import { Link, useNavigate } from '../lib/navigasi'
import { pesanError, sesiHabis } from '../lib/api'
import { useApi } from '../context/AppContext'
import { periodeWaktu } from '../lib/format'
import { useStatusPemilih } from '../lib/statusPemilih'
import Kerangka from '../components/Kerangka'
import Modal from '../components/Modal'
import Icon from '../components/Icon'
import { Kartu, Kosong, BilahProgres, Kerangka as KerangkaUi, Tombol, Peringatan } from '../components/UI'

const KUNCI_PANDUAN = 'panduan_pemilih_v2'

/*
 * Daftar pemilihan untuk pemilih — padanan Livewire\User\DaftarPemilihan.
 *
 * Perbaikan dibanding versi Blade lama:
 * - Status jeda & daftar pemilihan di-poll tanpa reload penuh, jadi tombol
 *   "Mulai Memilih" tidak lagi bisa diklik setelah panitia menjeda.
 * - Kartu bisa diklik SELURUH AREANYA (bukan cuma tombol kecil di bawah).
 * - Skeleton loading supaya tidak ada kedipan konten kosong.
 */
export default function DaftarPemilihan() {
  const navigate = useNavigate()
  const { data, memuat, error, muatUlang } = useApi('/pemilih/pemilihan')
  const [panduan, setPanduan] = useState(false)

  // Status jeda diambil dari poller BERSAMA (lihat lib/statusPemilih.js).
  // Halaman ini berada di dalam <Kerangka> yang juga memakai poller yang sama,
  // jadi tidak perlu timer sendiri lagi.
  const status = useStatusPemilih()
  const jeda = Boolean(status?.jeda)

  // Tampilkan panduan sekali saja per browser (seperti versi Blade).
  useEffect(() => {
    try {
      if (!localStorage.getItem(KUNCI_PANDUAN)) {
        setPanduan(true)
        localStorage.setItem(KUNCI_PANDUAN, '1')
      }
    } catch {
      /* abaikan */
    }
  }, [])

  // Sesi habis -> balik ke login, jangan tampilkan halaman rusak.
  useEffect(() => {
    if (error && sesiHabis(error)) {
      navigate('/login', { replace: true })
    }
  }, [error, navigate])

  const dijeda = jeda || data?.dijeda

  return (
    <Kerangka judul="Daftar Pemilihan">
      <div className="space-y-8">
        <Sambutan
          nama={data?.user?.nama}
          nis={data?.user?.nis}
          kelas={data?.user?.kelas}
          jumlah={data?.pemilihan?.length}
        />

        {memuat && !data && <KerangkaDaftar />}
        {error && !sesiHabis(error) && (
          <Peringatan warna="bahaya" ikon={<Icon name="warning" />}>
            {pesanError(error)}
            <button
              type="button"
              onClick={muatUlang}
              className="block mt-2 text-sm font-semibold underline hover:no-underline"
            >
              Coba lagi
            </button>
          </Peringatan>
        )}

        {data && (
          <>
            {data.progres.total > 0 && <Progres progres={data.progres} />}

            {dijeda && (
              <Peringatan warna="bahaya" ikon={<Icon name="pause" />}>
                <b>Pemungutan suara sedang dijeda panitia.</b> Tombol memilih dinonaktifkan
                sampai jeda dicabut.
              </Peringatan>
            )}

            {data.pemilihan.length > 0 && !dijeda && (
              <div className="bg-[var(--c-primary-soft)] border border-[var(--c-primary-soft-border)] rounded-2xl p-5 flex items-start gap-4 animate-slide-up">
                <div className="shrink-0 w-11 h-11 bg-[var(--c-primary)]/20 rounded-xl flex items-center justify-center">
                  <Icon name="info" className="w-6 h-6 text-[var(--c-primary-dark)]" />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-[var(--c-text)] mb-1">Aturan Memilih</h3>
                  <ul className="text-[15px] leading-relaxed text-[var(--c-text-muted)] space-y-1.5 list-disc pl-5">
                    <li>Pilih salah satu kandidat dengan bijak</li>
                    <li>
                      Anda hanya bisa memilih <b>satu kali (1x)</b> untuk setiap
                      organisasi/ekstrakurikuler
                    </li>
                    <li>Keputusan Anda bersifat final dan tidak dapat diubah</li>
                  </ul>
                </div>
              </div>
            )}

            {data.pemilihan.length > 0 ? (
              <section>
                <h2 className="text-2xl font-bold tracking-tight text-[var(--c-text)] mb-4 animate-fade-in">
                  Pemilihan Tersedia
                </h2>
                <div className="kasya-pilihan-grid grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {data.pemilihan.map((p, i) => (
                    <KartuPemilihan
                      key={p.id}
                      data={p}
                      dijeda={dijeda}
                      index={i}
                    />
                  ))}
                </div>
              </section>
            ) : (
              <Kosong
                ikon={<Icon name="inbox" className="w-12 h-12" />}
                judul="Belum Ada Pemilihan"
                deskripsi="Saat ini tidak ada pemilihan yang aktif untuk Anda."
                aksi={
                  <Tombol varian="sekunder" onClick={muatUlang}>
                    <Icon name="refresh" className="w-4 h-4" />
                    Muat Ulang
                  </Tombol>
                }
              />
            )}
          </>
        )}
      </div>

      {/* Tombol bantuan mengambang */}
      <button
        type="button"
        onClick={() => setPanduan(true)}
        title="Cara memilih"
        className="fixed bottom-4 right-4 z-40 flex items-center gap-2 px-4 py-3 rounded-full bg-[var(--c-primary)] text-white font-semibold shadow-2xl hover:bg-[var(--c-primary-hover)] hover:scale-105 transition"
      >
        <Icon name="help" className="w-5 h-5" />
        <span className="hidden sm:inline">Cara Memilih</span>
      </button>

      <ModalPanduan buka={panduan} onTutup={() => setPanduan(false)} />
    </Kerangka>
  )
}

function Sambutan({ nama, nis, kelas, jumlah }) {
  return (
    <div className="bg-[var(--c-primary)] rounded-2xl shadow-2xl p-6 sm:p-8 text-white animate-fade-in">
      <div className="flex items-center justify-between flex-wrap gap-6">
        <div className="min-w-0">
          <h1 className="text-2xl md:text-3xl font-bold tracking-tight mb-2">
            Selamat memilih
          </h1>
          <p className="text-white/90 text-lg font-medium truncate">{nama || '...'}</p>
          <p className="text-white/75 text-[15px] mt-1">
            NIS : {nis || '...'}{kelas ? `, ${kelas}` : ''}
          </p>
        </div>
        <div className="bg-white/20 backdrop-blur-sm rounded-xl p-4 sm:p-6 text-center w-full sm:w-auto shrink-0">
          <p className="text-white text-[15px]">Pemilihan Tersedia</p>
          <p className="text-4xl font-bold mt-1 tabular-nums">
            {jumlah === undefined ? '...' : jumlah}
          </p>
        </div>
      </div>
    </div>
  )
}

function Progres({ progres }) {
  return (
    <Kartu className="p-5 animate-slide-up">
      <div className="flex items-center justify-between flex-wrap gap-3 mb-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[var(--c-primary-soft)] flex items-center justify-center shrink-0">
            <Icon name="clipboard-check" className="w-5 h-5 text-[var(--c-primary-dark)]" />
          </div>
          <div>
            <h3 className="text-lg font-bold text-[var(--c-text)]">Progres Memilih Anda</h3>
            <p className="text-[15px] leading-relaxed text-[var(--c-text-muted)]">
              {progres.belum > 0 ? (
                <>
                  Masih ada <b className="text-amber-500">{progres.belum}</b> pemilihan yang
                  belum Anda pilih.
                </>
              ) : (
                <span className="text-emerald-400 font-semibold">
                  Semua pemilihan sudah Anda pilih. Terima kasih!
                </span>
              )}
            </p>
          </div>
        </div>
        <span className="text-2xl font-extrabold text-[var(--c-text)] tabular-nums">
          {progres.sudah}
          <span className="text-[var(--c-text-muted)] text-lg">/{progres.total}</span>
        </span>
      </div>
      <BilahProgres persen={progres.persen} />
    </Kartu>
  )
}

function KartuPemilihan({ data: p, dijeda, index }) {
  const sudah = p.sudah_memilih

  return (
    <article
      className="kasya-pilihan"
      style={{ animationDelay: `${index * 60}ms` }}
    >
      <div className="flex flex-1 flex-col p-5">
        <span className="kasya-status-kaca" data-status={sudah ? 'selesai' : 'belum'}>
          {sudah ? 'Sudah memilih' : 'Belum memilih'}
        </span>

        <h3 className="mt-3 text-[19px] font-bold leading-snug text-[var(--c-text)] line-clamp-2">
          {p.nama}
        </h3>

        {p.deskripsi && (
          <p className="mt-1.5 text-[13.5px] leading-relaxed text-[var(--c-text-muted)] line-clamp-2">
            {p.deskripsi}
          </p>
        )}

        <dl className="mt-4 grid min-w-0 grid-cols-[auto_1fr] gap-x-4 gap-y-2.5 border-t border-[var(--c-glass-divider)] pt-4 text-[13px]">
          <dt className="flex items-center gap-2 font-medium text-[var(--c-text-muted)]">
            <Icon name="calendar" className="w-4 h-4 shrink-0" />
            Jadwal
          </dt>
          <dd className="min-w-0 text-[var(--c-text)]">
            {periodeWaktu(p.tanggal_mulai, p.jam_mulai, p.tanggal_selesai, p.jam_selesai)}
          </dd>

          <dt className="flex items-center gap-2 font-medium text-[var(--c-text-muted)]">
            <Icon name="users" className="w-4 h-4 shrink-0" />
            Kandidat
          </dt>
          <dd className="min-w-0 text-[var(--c-text)]">
            <span className="font-semibold">{p.jumlah_kandidat}</span> orang
          </dd>
        </dl>

        <div className="mt-auto pt-5">
          {sudah ? (
            <p className="flex items-center gap-2 text-[13px] font-medium text-[var(--c-emerald-teks)]">
              <Icon name="check-circle" className="w-4 h-4 shrink-0" />
              Suara Anda sudah tercatat
            </p>
          ) : dijeda ? (
            <p className="flex items-center gap-2 text-[13px] font-medium text-[var(--c-rose-teks)]">
              <Icon name="pause" className="w-4 h-4 shrink-0" />
              Menunggu panitia membuka kembali
            </p>
          ) : (
            <Link
              to={`/user/pemilihan/${p.id}/kandidat`}
              className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-[var(--c-glass-aksi)] px-4 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[var(--c-glass-aksi-hover)] active:scale-[0.99]"
            >
              Mulai memilih
              <Icon name="chevron-right" className="w-4 h-4" />
            </Link>
          )}
        </div>
      </div>
    </article>
  )
}

function ModalPanduan({ buka, onTutup }) {
  const langkah = [
    {
      judul: 'Pilih pemilihan',
      teks: 'Klik tombol "Mulai Memilih" pada pemilihan yang ingin Anda ikuti.',
    },
    {
      judul: 'Baca & pilih kandidat',
      teks: 'Pelajari visi-misi setiap kandidat, lalu klik "Pilih Kandidat Ini" pada pilihan Anda.',
    },
    {
      judul: 'Konfirmasi',
      teks: 'Periksa lagi pilihan Anda, lalu klik "Ya, Saya Pilih Sekarang". Selesai!',
    },
  ]

  return (
    <Modal
      buka={buka}
      onTutup={onTutup}
      judul="Cara Memilih"
      deskripsi="Ikuti 3 langkah singkat berikut"
      aksi={
        <Tombol className="w-full sm:w-auto" onClick={onTutup}>
          Saya Mengerti, Mulai Memilih
        </Tombol>
      }
    >
      <div className="space-y-4">
        {langkah.map((l, i) => (
          <div key={l.judul} className="flex items-start gap-4">
            <div className="w-9 h-9 rounded-full bg-[var(--c-primary)] text-white font-bold flex items-center justify-center shrink-0">
              {i + 1}
            </div>
            <div>
              <p className="text-[15px] font-bold leading-snug text-[var(--c-text)]">{l.judul}</p>
              <p className="text-[15px] leading-relaxed text-[var(--c-text-muted)]">{l.teks}</p>
            </div>
          </div>
        ))}

        <Peringatan warna="peringatan" ikon={<Icon name="warning" className="w-6 h-6" />}>
          <b>Penting:</b> Pilihan bersifat final dan tidak bisa diubah. Suara Anda dirahasiakan.
          Jika tidak ada aktivitas, Anda akan otomatis keluar demi keamanan.
        </Peringatan>
      </div>
    </Modal>
  )
}

function KerangkaDaftar() {
  return (
    <div className="space-y-8">
      <Kartu className="h-44" />
      <div className="kasya-pilihan-grid grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {[1, 2, 3].map((i) => (
          <Kartu key={i} className="p-5 min-h-[19rem]">
            <div className="space-y-4">
              <KerangkaUi className="h-3 w-24" />
              <KerangkaUi className="h-5 w-3/4" />
              <KerangkaUi className="h-3 w-full" />
              <KerangkaUi className="h-3 w-2/3" />
              <div className="space-y-3 border-t border-[var(--c-glass-divider)] pt-4">
                <KerangkaUi className="h-4 w-4/5" />
                <KerangkaUi className="h-4 w-3/5" />
              </div>
              <KerangkaUi className="h-10 w-full" />
            </div>
          </Kartu>
        ))}
      </div>
    </div>
  )
}