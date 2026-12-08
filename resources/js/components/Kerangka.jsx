import { useNavigate } from '../lib/navigasi'
import { useState } from 'react'
import api from '../lib/api'
import { inisial } from '../lib/format'
import { useApp } from '../context/AppContext'
import { useStatusPemilih } from '../lib/statusPemilih'
import Icon from './Icon'

/*
 * Kerangka halaman untuk layar pemilih.
 * Meniru layouts/user.blade.php, ditambah tema terang/gelap dan tombol
 * refresh yang menggantikan cara lama.reload() penuh.
 */
export default function Kerangka({ children, judul }) {
  const { sesi, keluar, sekolah, judul: judulAplikasi, tema, setTema } = useApp()
  const navigate = useNavigate()
  const [memprosesKeluar, setMemprosesKeluar] = useState(false)

  const pilihKeluar = async () => {
    setMemprosesKeluar(true)
    try {
      await api.post('/logout')
    } catch {
      // Gagal logout tidak boleh menyisakan pengguna terjebak di layar.
    }
    keluar()
    navigate('/login', { replace: true })
  }

  return (
    <div className="min-h-screen flex flex-col bg-[var(--c-bg-page)]">
      <Navbar
        judul={judulAplikasi}
        user={sesi.user}
        sekolah={sekolah}
        onKeluar={pilihKeluar}
        memprosesKeluar={memprosesKeluar}
        tema={tema}
        setTema={setTema}
      />

      <main className="flex-1 py-5 sm:py-7">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-12">
          {judul && <h1 className="sr-only">{judul}</h1>}
          <Pengumuman />
          {children}
        </div>
      </main>

      <footer className="mt-10 sm:mt-16 py-6 sm:py-8 bg-[var(--c-bg-surface)]/50 border-t border-[var(--c-border)]">
        <div className="max-w-7xl mx-auto px-4 text-center">
          <p className="text-[var(--c-text-muted)] text-sm">
            © {new Date().getFullYear()} {judulAplikasi}. Hak cipta dilindungi.
          </p>
        </div>
      </footer>
    </div>
  )
}

function Navbar({ judul, user, sekolah, onKeluar, memprosesKeluar, tema, setTema }) {
  return (
    <nav className="bg-[var(--c-bg-surface)]/80 backdrop-blur-lg border-b border-[var(--c-border)] sticky top-0 z-50 shadow-sm">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between items-center h-16 gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div
              className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0
                bg-linear-to-br from-[var(--c-primary)] to-[var(--c-primary-hover)]
                shadow-md shadow-[var(--c-glow)]"
            >
              <Icon name="check-circle" className="w-5 h-5 text-white" />
            </div>
            <div className="min-w-0">
              <h1 className="text-[15px] sm:text-base font-bold text-[var(--c-text)] leading-tight truncate tracking-tight">
                {judul}
              </h1>
              <p className="hidden sm:block text-xs text-[var(--c-text-muted)] truncate">
                {sekolah}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            {user && (
              <div className="flex items-center gap-2.5">
                <div
                  className="w-9 h-9 rounded-full flex items-center justify-center shrink-0
                    font-black text-white bg-linear-to-br from-[var(--c-primary)]
                    to-[var(--c-primary-hover)] shadow-md shadow-[var(--c-glow)]"
                >
                  {inisial(user.nama)}
                </div>
                <div className="text-right hidden sm:block">
                  <p className="text-[13px] font-semibold text-[var(--c-text)] leading-tight truncate max-w-[160px]">
                    {user.nama}
                  </p>
                  <p className="text-xs text-[var(--c-text-muted)] truncate max-w-[160px]">
                    {user.nis ? `NIS: ${user.nis}` : ''}
                    {user.kelas ? `, ${user.kelas}` : ''}
                  </p>
                </div>
              </div>
            )}

            <TombolTema tema={tema} setTema={setTema} />

            <button
              type="button"
              onClick={onKeluar}
              disabled={memprosesKeluar}
              title="Keluar"
              className="flex items-center gap-1.5 px-3 py-1.5 bg-[var(--c-bahaya)] text-white
                rounded-lg hover:opacity-90 hover:shadow-lg transition duration-300 text-[13px] font-semibold
                disabled:opacity-50 active:scale-95"
            >
              <Icon name="log-out" className="w-4 h-4" />
              <span className="hidden sm:inline">Keluar</span>
            </button>
          </div>
        </div>
      </div>
    </nav>
  )
}

function TombolTema({ tema, setTema }) {
  return (
    <button
      type="button"
      onClick={() => setTema(tema === 'dark' ? 'light' : 'dark')}
      title={tema === 'dark' ? 'Mode terang' : 'Mode gelap'}
      aria-label={tema === 'dark' ? 'Aktifkan mode terang' : 'Aktifkan mode gelap'}
      className="w-9 h-9 flex items-center justify-center rounded-lg bg-[var(--c-bg-surface)]
        border border-[var(--c-border)] text-[var(--c-text)] hover:border-[var(--c-primary)]
        hover:text-[var(--c-primary)] transition-all duration-200"
    >
      <Icon name={tema === 'dark' ? 'sun' : 'moon'} />
    </button>
  )
}

/*
 * Gaya banner pengumuman per tipe. Semua warna memakai token tema, jadi tetap
 * terbaca di mode terang maupun gelap. Tipe "peringatan" dan "penting" diberi
 * warna berbeda supaya tidak lagi tampak sama seperti info biasa.
 */
const GAYA_PENGUMUMAN = {
  info: {
    label: 'Pengumuman',
    ikon: 'info',
    kotak: 'bg-[var(--c-primary-soft)] border-[var(--c-primary-soft-border)]',
    lingkaran: 'bg-[var(--c-primary)]/15 text-[var(--c-primary-dark)]',
    teks: 'text-[var(--c-primary-dark)]',
  },
  peringatan: {
    label: 'Peringatan',
    ikon: 'warning',
    kotak: 'bg-[var(--c-amber-soft)] border-[var(--c-amber)]/45',
    lingkaran: 'bg-[var(--c-amber)]/15 text-[var(--c-amber)]',
    teks: 'text-[var(--c-amber)]',
  },
  penting: {
    label: 'Pengumuman Penting',
    ikon: 'megaphone',
    kotak: 'bg-[var(--c-rose-soft)] border-[var(--c-rose)]/45',
    lingkaran: 'bg-[var(--c-rose)]/15 text-[var(--c-rose)]',
    teks: 'text-[var(--c-rose)]',
  },
}

/*
 * Banner pengumuman panitia + status jeda darurat.
 *
 * Data diambil dari useStatusPemilih() — satu poller BERSAMA untuk seluruh
 * halaman pemilih. Sebelumnya komponen ini punya timer sendiri 10 detik,
 * sementara halaman di dalamnya (LihatKandidat) punya timer 5 detik ke
 * endpoint yang sama, jadi satu terminal mengirim 3 request untuk data yang
 * sama. Sekarang semuanya berbagi satu request.
 */
function Pengumuman() {
  const status = useStatusPemilih()

  if (!status) return null

  const gaya = GAYA_PENGUMUMAN[status.pengumuman_tipe] ?? GAYA_PENGUMUMAN.info

  return (
    <div className="mb-5 sm:mb-6 space-y-3">
      {status.jeda && (
        <div
          role="status"
          aria-live="polite"
          className="px-5 py-4 sm:px-6 sm:py-5 rounded-2xl bg-[var(--c-rose-soft)]
            border border-[var(--c-rose)]/40 text-[var(--c-text)] flex items-start gap-4 animate-fade-in"
        >
          <span className="w-10 h-10 sm:w-11 sm:h-11 rounded-full grid place-items-center shrink-0 bg-[var(--c-rose)]/15">
            <Icon name="pause" className="w-5 h-5 sm:w-6 sm:h-6 text-[var(--c-rose)]" />
          </span>
          <div className="min-w-0 pt-0.5">
            <p className="text-base sm:text-lg font-bold leading-snug">
              Pemungutan suara sedang dijeda oleh panitia.
            </p>
            {status.jeda_alasan && (
              <p className="mt-1 text-sm sm:text-base leading-relaxed">{status.jeda_alasan}</p>
            )}
            <p className="mt-1 text-sm text-[var(--c-text-muted)]">
              Silakan menunggu atau hubungi panitia.
            </p>
          </div>
        </div>
      )}

      {status.pengumuman_aktif && status.pengumuman && (
        <div
          role="status"
          aria-live="polite"
          className={`px-5 py-4 sm:px-6 sm:py-5 rounded-2xl border text-[var(--c-text)]
            flex items-start gap-4 animate-fade-in ${gaya.kotak}`}
        >
          <span
            className={`w-10 h-10 sm:w-11 sm:h-11 rounded-full grid place-items-center shrink-0 ${gaya.lingkaran}`}
          >
            <Icon name={gaya.ikon} className="w-5 h-5 sm:w-6 sm:h-6" />
          </span>
          <div className="min-w-0 pt-0.5">
            <p className={`text-[11px] sm:text-xs font-bold uppercase tracking-[0.14em] ${gaya.teks}`}>
              {gaya.label}
            </p>
            <p className="mt-1 text-base sm:text-lg font-medium leading-relaxed whitespace-pre-line">
              {status.pengumuman}
            </p>
          </div>
        </div>
      )}
    </div>
  )
}
