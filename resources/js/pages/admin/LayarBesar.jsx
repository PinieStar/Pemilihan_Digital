import { createContext, memo, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { usePage } from '@inertiajs/react'
import { useNavigate } from '../../lib/navigasi'
import api from '../../lib/api'
import { angka, nomorUrut, persen, tanggalLengkap, warnaKandidat, warnaKandidatHal } from '../../lib/format'
import Icon from '../../components/Icon'
import Chart from 'react-apexcharts'
import { Lencana, Spinner } from '../../components/UI'
import { Angka } from '../../components/Angka'
import { useApp } from '../../context/AppContext'
import { useKunciZoom } from '../../hooks/useKunciZoom'

/*
 * MODE LAYAR BESAR — layar proyektor, hanya untuk admin yang login.
 *
 * Prinsip (tidak berubah): data berjeda, tulisan hidup.
 *  - Angka diambil ulang tiap 5 menit (bukan tiap detik) supaya tidak terlihat
 *    final dan tidak membebani server.
 *  - Jam dan hitung mundur tetap bergerak tiap detik.
 *  - Slide berputar otomatis tiap DETIK_PER_SLIDE detik. Tanpa tombol apa pun.
 *
 * Tampilan: liquid glass ala macOS, versi yang tertahan. Kaca dipakai untuk
 * "bingkai" saja (bilah header dan dua lembar isi), bukan untuk setiap
 * elemen kecil. Di dalam lembar, isi memakai pemisah garis tipis seperti
 * daftar di macOS, bukan kartu bertumpuk. Latar berupa gradasi biru tenang
 * tanpa bola pendar. Tepi kaca cukup satu garis tipis dan kilau di sisi atas;
 * bayangan pendek dan netral. Warna kandidat hanya dipakai pada data (donat,
 * nomor, bilah, penanda juara). Donat memakai ApexCharts karena mendukung
 * label total di tengah secara native; cincinnya diisi dari 0 ke 100% lewat
 * masker (rAF) saat slide muncul. Info partisipasi pemilih sengaja
 * dihilangkan — tiap pemilih = 1 suara, jadi angka itu berulang dengan total
 * suara dan tidak menambah informasi baru.
 *
 * Catatan anti-glitch kaca:
 *  - backdrop-filter hanya melihat latar sampai "backdrop root" terdekat.
 *    Leluhur dengan filter / opacity < 1 / mask membuat root baru sehingga
 *    kaca di dalamnya kehilangan latar. Karena itu animasi masuk/keluar
 *    dipasang pada panel kaca itu sendiri (.lb-panel), bukan pada pembungkus,
 *    dan keyframe tidak memakai `filter`.
 *  - Fill-mode animasi masuk adalah `backwards`, supaya nilai akhir keyframe
 *    tidak tertahan setelah animasi selesai.
 *  - Kaca tidak bersarang (kaca di dalam kaca).
 */

/* Tema layar: putih (terang), gelap, atau outdoor (kontras tinggi untuk ruang
   terang). Satu tombol di header menukar terang <-> gelap; outdoor tetap
   tersedia lewat ?tema=outdoor untuk kondisi cahaya ekstrem. Pintasan T tetap
   bekerja. */
const TEMA_VALID = ['putih', 'gelap', 'outdoor']
const TemaCtx = createContext('putih')
const KontrolTemaCtx = createContext({ pilih: () => {}, ganti: () => {} })
const useTema = () => useContext(TemaCtx)
const useKontrolTema = () => useContext(KontrolTemaCtx)

/* Urutan: ?tema= di alamat, lalu pilihan terakhir (tombol), lalu putih. */
function bacaTema() {
  if (typeof window === 'undefined') return 'putih'
  const dariUrl = new URLSearchParams(window.location.search).get('tema')
  if (TEMA_VALID.includes(dariUrl)) return dariUrl
  try {
    const simpan = window.localStorage.getItem('lb-tema')
    if (TEMA_VALID.includes(simpan)) return simpan
  } catch {
    /* penyimpanan diblokir: abaikan */
  }
  return 'putih'
}

/* Warna teks di donat (ApexCharts tidak membaca variabel CSS). */
const PALET_DONAT = {
  gelap: { garis: 'rgba(12,20,38,.85)', teks: '#eef2f8', redup: '#a9b6cb' },
  putih: { garis: 'rgba(255,255,255,.95)', teks: '#0f172a', redup: '#55657d' },
  outdoor: { garis: '#ffffff', teks: '#020617', redup: '#1e293b' },
}

/* Label status sama dengan Kelola Pemilihan, Hasil, Excel, dan PDF. */
const LENCANA = {
  Berlangsung: { label: 'Berlangsung', warna: 'peringatan', ikon: 'clock' },
  Dijeda: { label: 'Dijeda', warna: 'peringatan', ikon: 'pause' },
  'Akan mulai': { label: 'Akan mulai', warna: 'informasi', ikon: 'calendar' },
  Selesai: { label: 'Selesai', warna: 'sukses', ikon: 'check-circle' },
  Nonaktif: { label: 'Nonaktif', warna: 'netral', ikon: 'pause' },
}

const DETIK_PER_SLIDE = 10
const JEDA_REFRESH_DETIK = 5 * 60
const MS_KELUAR = 380

const CSS = `
.lb-root {
  font-family: -apple-system, BlinkMacSystemFont, "SF Pro Display", "SF Pro Text", Inter, "Segoe UI", system-ui, sans-serif;
  font-feature-settings: "tnum" 1;
  letter-spacing: -0.011em;
  -webkit-font-smoothing: antialiased;
}

/* Tema layar memakai nilai token yang sama dengan app.css (mode gelap dan
   terang). Pilihannya disimpan sendiri supaya layar proyektor tidak ikut
   berubah saat admin mengganti tema aplikasinya di panel.

   Token --lb-*:
   dasar   warna kaca (tembus pandang)
   kilau   sapuan terang tipis di bagian atas kaca
   tepi    garis tipis di sekeliling kaca
   hi      kilau satu piksel di tepi atas
   garis   pemisah antarbaris di dalam lembar */
.lb-gelap {
  color-scheme: dark;
  --c-bg-page: #0a0f1d; --c-bg-surface: #121a2c; --c-bg-subtle: #0f1626;
  --c-text: #eef2f8; --c-text-muted: #a9b6cb; --c-text-subtle: #7d8ea6;
  --c-border: #24304a; --c-border-strong: #33415e;
  --c-primary: #3b82f6; --c-primary-hover: #60a5fa; --c-primary-dark: #93c5fd;
  --c-primary-soft: rgba(59,130,246,.16); --c-primary-soft-border: rgba(59,130,246,.45);
  --c-bahaya: #f43f5e; --c-sky: #38bdf8; --c-emerald: #34d399; --c-amber: #fbbf24; --c-rose: #fb7185;
  --c-sky-soft: rgba(56,189,248,.16); --c-emerald-soft: rgba(52,211,153,.16);
  --c-amber-soft: rgba(251,191,36,.16); --c-rose-soft: rgba(251,113,133,.16);

  --lb-latar:
    radial-gradient(80% 60% at 14% 0%, rgba(59,130,246,.16), transparent 62%),
    linear-gradient(165deg, #0a0f1d 0%, #0c1830 100%);

  --lb-dasar: rgba(255,255,255,.065);
  --lb-kilau: rgba(255,255,255,.07);
  --lb-tepi: rgba(255,255,255,.10);
  --lb-hi: rgba(255,255,255,.16);
  --lb-bayang: rgba(0,0,0,.55);
  --lb-bayang-2: rgba(0,0,0,.25);
  --lb-garis: rgba(255,255,255,.08);
}

.lb-putih {
  color-scheme: light;
  --c-bg-page: #f5f6fa; --c-bg-surface: #ffffff; --c-bg-subtle: #f8fafc;
  --c-text: #0f172a; --c-text-muted: #55657d; --c-text-subtle: #7c8ba1;
  --c-border: #e4e8f0; --c-border-strong: #cbd5e1;
  --c-primary: #1e3a5f; --c-primary-hover: #1e40af; --c-primary-dark: #172554;
  --c-primary-soft: rgba(30,58,95,.08); --c-primary-soft-border: rgba(30,58,95,.28);
  --c-bahaya: #e11d48; --c-sky: #0284c7; --c-emerald: #059669; --c-amber: #b45309; --c-rose: #e11d48;
  --c-sky-soft: rgba(2,132,199,.10); --c-emerald-soft: rgba(5,150,105,.10);
  --c-amber-soft: rgba(180,83,9,.10); --c-rose-soft: rgba(225,29,72,.09);

  --lb-latar:
    radial-gradient(90% 70% at 14% 0%, rgba(255,255,255,.75), transparent 60%),
    linear-gradient(165deg, #dce8f7 0%, #c4d7f1 100%);

  --lb-dasar: rgba(255,255,255,.56);
  --lb-kilau: rgba(255,255,255,.35);
  --lb-tepi: rgba(255,255,255,.65);
  --lb-hi: rgba(255,255,255,.95);
  --lb-bayang: rgba(30,58,95,.28);
  --lb-bayang-2: rgba(30,58,95,.10);
  --lb-garis: rgba(15,23,42,.08);
}

/* OUTDOOR — untuk ruang terang / di bawah matahari. Layar proyektor atau TV
   kehilangan kontras bila ada cahaya sekitar: hitam tidak lagi hitam, dan
   permukaan tembus pandang melebur ke latar. Jadi tema ini membuang kaca,
   memakai permukaan putih solid, garis tebal, teks hampir hitam, dan ukuran
   sedikit lebih besar. Hanya soal keterbacaan, bukan hiasan. */
.lb-outdoor {
  color-scheme: light;
  font-weight: 600;
  --c-bg-page: #ffffff; --c-bg-surface: #ffffff; --c-bg-subtle: #f1f5f9;
  --c-text: #020617; --c-text-muted: #1e293b; --c-text-subtle: #334155;
  --c-border: #94a3b8; --c-border-strong: #1e3a5f;
  --c-primary: #1e3a8a; --c-primary-hover: #1e40af; --c-primary-dark: #172554;
  --c-primary-soft: rgba(30,58,138,.12); --c-primary-soft-border: rgba(30,58,138,.55);
  --c-bahaya: #be123c; --c-sky: #0369a1; --c-emerald: #047857; --c-amber: #92400e; --c-rose: #be123c;
  --c-sky-soft: rgba(3,105,161,.14); --c-emerald-soft: rgba(4,120,87,.14);
  --c-amber-soft: rgba(146,64,14,.14); --c-rose-soft: rgba(190,18,60,.12);
  --lb-latar: #e3eaf5;
  --lb-garis: #94a3b8;
}
.lb-outdoor .lb-glass {
  background: var(--c-bg-surface);
  backdrop-filter: none;
  -webkit-backdrop-filter: none;
  border: 2px solid var(--c-border-strong);
  box-shadow: 0 3px 0 rgba(15,23,42,.14);
}
.lb-outdoor .lb-trek { height: .6rem; background: #cbd5e1; }

.lb-bg { background: var(--lb-latar); }

/* Kaca: tembus pandang dengan blur dan saturasi, satu garis tepi tipis,
   kilau satu piksel di sisi atas, dan sapuan terang yang sangat halus di
   bagian atas. Bayangan pendek dan netral — tidak ada pendar berwarna. */
.lb-glass {
  position: relative;
  background:
    linear-gradient(180deg, var(--lb-kilau) 0%, transparent 42%),
    var(--lb-dasar);
  backdrop-filter: blur(32px) saturate(165%);
  -webkit-backdrop-filter: blur(32px) saturate(165%);
  box-shadow:
    inset 0 0 0 1px var(--lb-tepi),
    inset 0 1px 0 var(--lb-hi),
    0 1px 2px var(--lb-bayang-2),
    0 18px 40px -22px var(--lb-bayang);
}

/* Bila sistem meminta transparansi dikurangi, jatuh ke permukaan solid. */
@media (prefers-reduced-transparency: reduce) {
  .lb-glass {
    background: var(--c-bg-surface);
    backdrop-filter: none;
    -webkit-backdrop-filter: none;
  }
}

/* Layar ini mengunci seluruh viewport. Gutter scrollbar dari app.css tidak
   diperlukan di sini: saat tema gelap, sisa gutter itu terlihat sebagai garis
   terang di tepi kanan. Latar body juga disamakan dengan tema layar supaya
   tidak ada warna panel admin yang bocor di area overscroll. */
html:has(.lb-root) {
  scrollbar-gutter: auto;
  overflow: hidden;
}
body:has(.lb-putih) { background-color: #d2e0f3; }
body:has(.lb-gelap) { background-color: #0a0f1d; }
body:has(.lb-outdoor) { background-color: #e3eaf5; }

/* Kontrol tema: satu tombol ikon seperti di panel admin, menukar terang <->
   gelap. Label tersedia lewat title/aria-label, dan pintasan T tetap aktif. */
.lb-tombol-tema {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 2.75rem;
  height: 2.75rem;
  padding: 0;
  border: 1px solid var(--c-border);
  border-radius: .75rem;
  background: var(--c-bg-surface);
  color: var(--c-text-muted);
  box-shadow: 0 1px 2px var(--lb-bayang-2);
  transition: color .18s ease, border-color .18s ease;
}
.lb-outdoor .lb-tombol-tema { border-width: 2px; border-color: var(--c-border-strong); }
.lb-tombol-tema:hover { color: var(--c-primary); border-color: var(--c-primary-soft-border); }
.lb-tombol-tema:focus-visible {
  outline: 2px solid var(--c-primary);
  outline-offset: 2px;
}

/* Masuk/keluar pakai opacity + geser pendek dengan easing "expo" yang
   melambat di ujung. TIDAK memakai filter: filter pada elemen yang memuat
   kaca memutus backdrop-filter, dan bila nilai akhirnya tertahan, kaca
   tampil datar selamanya. */
@keyframes lb-masuk {
  from { opacity: 0; transform: translateY(10px) }
  to   { opacity: 1; transform: none }
}
@keyframes lb-keluar {
  from { opacity: 1; transform: none }
  to   { opacity: 0; transform: translateY(-6px) }
}
@keyframes lb-baris-masuk {
  from { opacity: 0; transform: translateY(8px) }
  to   { opacity: 1; transform: none }
}
/* Panel kiri dan kanan masuk dari arah masing-masing, sedikit melebar dari
   tengah layar. Bedanya hanya 14px supaya tidak terasa seperti slide bergeser,
   tetapi cukup untuk memperlihatkan bahwa tiap bagian punya gilirannya. */
@keyframes lb-dari-kiri {
  from { opacity: 0; transform: translate3d(-0.85rem, 0.5rem, 0) }
  to   { opacity: 1; transform: none }
}
@keyframes lb-dari-kanan {
  from { opacity: 0; transform: translate3d(0.85rem, 0.5rem, 0) }
  to   { opacity: 1; transform: none }
}
@keyframes lb-isi    { from { transform: scaleX(0) } to { transform: scaleX(1) } }
@keyframes lb-jalan  { from { transform: scaleX(0) } to { transform: scaleX(1) } }

/* Animasi dipasang pada panel kaca itu sendiri (.lb-panel), bukan pada
   pembungkus slide. Opacity pada leluhur membuat backdrop root baru sehingga
   kaca kehilangan latar selama animasi lalu "meletup" saat selesai.
   Animasi masuk memakai fill-mode "backwards" supaya tidak ada nilai
   keyframe yang tertahan sesudahnya.

   Setiap bagian masuk berurutan lewat --d: judul header, panel kiri, panel
   kanan, lalu baris kandidat. Animasi keluar tetap serentak karena hanya
   bertahan MS_KELUAR sebelum slide berikutnya dipasang. */
.lb-masuk-on  .lb-panel {
  animation: lb-masuk .6s cubic-bezier(.16,1,.3,1) backwards;
  animation-delay: var(--d, 0ms);
}
.lb-masuk-on .lb-panel-kiri  { animation-name: lb-dari-kiri }
.lb-masuk-on .lb-panel-kanan { animation-name: lb-dari-kanan }
.lb-keluar-on .lb-panel { animation: lb-keluar .4s cubic-bezier(.7,0,.84,0) forwards }
.lb-baris-masuk { animation: lb-baris-masuk .55s cubic-bezier(.16,1,.3,1) backwards; animation-delay: var(--d, 0ms) }
.lb-isi    { transform-origin: left center; animation: lb-isi .9s cubic-bezier(.16,1,.3,1) both; animation-delay: var(--d, 0ms) }
.lb-jalan  { transform-origin: left center; animation: lb-jalan linear both }

/* Layar ini adalah tontonan untuk proyektor, bukan aplikasi interaktif:
   gerak dipakai untuk menandai pergantian slide dan data baru. Setelan
   "animation effects" Windows di PC operator sering dimatikan, jadi animasi
   di sini sengaja tidak tunduk pada prefers-reduced-motion — kalau tunduk,
   seluruh layar monitor jadi diam. */
`

/* Teks putih/gelap di atas warna kandidat, mana yang lebih terbaca. */
function teksDiAtas(hex) {
  const h = hex.replace('#', '')
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255)
  const lin = (c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)
  const lum = 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b)
  return lum > 0.4 ? '#1f2937' : '#ffffff'
}

/* Skala layar: semua ukuran rem ikut membesar di proyektor 1080p/4K. */
function useSkalaLayar(ubahRoot = false, faktor = 1) {
  useEffect(() => {
    const awal = document.documentElement.style.fontSize
    const hitung = () => {
      const l = window.innerWidth
      const t = window.innerHeight
      document.documentElement.style.fontSize = `${Math.min(44 * faktor, Math.max(16, Math.min(l / 100, t / 56) * faktor))}px`
    }
    hitung()
    window.addEventListener('resize', hitung)
    return () => {
      window.removeEventListener('resize', hitung)
      if (ubahRoot) document.documentElement.style.fontSize = awal
    }
  }, [ubahRoot, faktor])
}

/*
 * Mengukur kotak yang benar-benar tersedia, supaya donat tidak menimpa apa pun.
 * Memakai clientWidth/clientHeight (ukuran layout), BUKAN getBoundingClientRect:
 * yang terakhir ikut terkena transform dari animasi masuk, sehingga donat
 * sempat dibuat dengan ukuran yang salah lalu melompat saat dikoreksi.
 */
function useKotak(ref, bawaan = { w: 560, h: 420 }) {
  const [kotak, setKotak] = useState(bawaan)

  useEffect(() => {
    const el = ref.current
    if (!el) return undefined

    const ukur = () => {
      const w = el.clientWidth
      const h = el.clientHeight
      setKotak((s) => (Math.abs(s.w - w) < 4 && Math.abs(s.h - h) < 4 ? s : { w, h }))
    }

    ukur()

    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', ukur)
      return () => window.removeEventListener('resize', ukur)
    }

    const ro = new ResizeObserver(ukur)
    ro.observe(el)
    return () => ro.disconnect()
  }, [ref])

  return kotak
}

export default function LayarBesar() {
  const [tema, setTema] = useState(bacaTema)
  const temaTerkini = useRef(tema)
  temaTerkini.current = tema

  /* Simpan pilihan sekaligus ke alamat, supaya muat ulang tidak kembali ke
     tema lama saat layar dibuka dengan ?tema=... . */
  const pilih = useCallback((nilai) => {
    if (!TEMA_VALID.includes(nilai)) return
    try {
      window.localStorage.setItem('lb-tema', nilai)
      const url = new URL(window.location.href)
      url.searchParams.set('tema', nilai)
      window.history.replaceState(window.history.state, '', url)
    } catch {
      /* penyimpanan diblokir: pilihan berlaku sampai halaman dimuat ulang */
    }
    setTema(nilai)
  }, [])

  const ganti = useCallback(() => {
    /* T hanya menukar terang <-> gelap; outdoor adalah mode khusus URL. */
    pilih(temaTerkini.current === 'gelap' ? 'putih' : 'gelap')
  }, [pilih])

  const kontrol = useMemo(() => ({ pilih, ganti }), [pilih, ganti])

  return (
    <TemaCtx.Provider value={tema}>
      <KontrolTemaCtx.Provider value={kontrol}>
        <LayarBesarIsi />
      </KontrolTemaCtx.Provider>
    </TemaCtx.Provider>
  )
}

function LayarBesarIsi() {
  const tema = useTema()
  const { ganti: gantiTema } = useKontrolTema()
  useSkalaLayar(true, tema === 'outdoor' ? 1.12 : 1)
  useKunciZoom(true)
  const { keluar, judul: judulAplikasi } = useApp()
  const navigate = useNavigate()

  const dataAwal = usePage().props.data ?? null
  const [data, setData] = useState(dataAwal)
  const [galat, setGalat] = useState(null)
  const [memuat, setMemuat] = useState(!dataAwal)
  /* Mulai dari slide pertama, sama dengan indeks awal Carousel. Tanpa ini
     header sempat menampilkan judul umum "Perolehan Suara" lalu beranimasi
     lagi ke judul pemilihan pada frame berikutnya. */
  const [slide, setSlide] = useState(() => dataAwal?.data?.[0] ?? null)

  useEffect(() => {
    document.title = `Layar Besar | ${judulAplikasi}`
  }, [judulAplikasi])

  const layarPenuh = () => {
    if (document.fullscreenElement) document.exitFullscreen?.()
    else document.documentElement.requestFullscreen?.().catch(() => {})
  }

  const ambil = useCallback(
    async (tampilLoading) => {
      if (tampilLoading) setMemuat(true)
      try {
        const res = await api.get('/admin/layar')
        setData(res.data)
        setGalat(null)
      } catch (err) {
        const status = err?.response?.status
        if (status === 401 || status === 419) {
          keluar()
          navigate('/login', { replace: true })
          return
        }
        setGalat('Gagal memuat data hasil. Layar akan mencoba lagi.')
      } finally {
        setMemuat(false)
      }
    },
    [keluar, navigate],
  )

  /* Pengambilan berjeda; berhenti saat tab disembunyikan. */
  useEffect(() => {
    let timer = null
    const mulai = () => {
      timer = setInterval(() => {
        if (document.visibilityState === 'hidden') return
        ambil(false)
      }, JEDA_REFRESH_DETIK * 1000)
    }
    const cekTab = () => {
      if (document.visibilityState === 'hidden') {
        clearInterval(timer)
        timer = null
      } else if (timer === null) {
        mulai()
      }
    }
    if (document.visibilityState !== 'hidden') mulai()
    document.addEventListener('visibilitychange', cekTab)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', cekTab)
    }
  }, [ambil])

  /* Pintasan: F11 layar penuh, T tukar terang/gelap, Backspace kembali.
     Esc sengaja tidak dipakai. */
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'F11') {
        e.preventDefault()
        layarPenuh()
      } else if (e.key === 't' || e.key === 'T') {
        gantiTema()
      } else if (e.key === 'Backspace') {
        e.preventDefault()
        navigate('/admin/hasil')
      }
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [navigate, gantiTema])

  if (memuat) {
    return (
      <Pembungkus sekolah={data?.sekolah}>
        <div className="flex-1 grid place-items-center" role="status" aria-live="polite">
          <div className="flex flex-col items-center gap-4">
            <Spinner className="w-10 h-10 text-[var(--c-text)]" />
            <p className="text-[var(--c-text-muted)] text-lg">Menyiapkan layar…</p>
          </div>
        </div>
      </Pembungkus>
    )
  }

  const daftar = data?.data ?? []

  if (galat && !data) {
    return (
      <Pembungkus sekolah={data?.sekolah}>
        <div className="flex-1 grid place-items-center">
          <div className="lb-glass p-10 text-center max-w-md w-full rounded-[1.25rem]">
            <Icon name="warning" className="w-10 h-10 mx-auto mb-3 text-[var(--c-bahaya)]" />
            <h1 className="text-xl font-semibold text-[var(--c-text)] mb-1">{galat}</h1>
            <p className="text-[var(--c-text-muted)] text-sm">Periksa koneksi, lalu muat ulang.</p>
            <button
              type="button"
              onClick={() => ambil(true)}
              className="mt-5 px-5 py-2.5 rounded-xl bg-[var(--c-primary)] hover:bg-[var(--c-primary-hover)] transition-colors text-white font-semibold"
            >
              Muat ulang
            </button>
          </div>
        </div>
      </Pembungkus>
    )
  }

  return (
    <Pembungkus
      sekolah={data?.sekolah}
      jeda={data?.jeda}
      slide={slide}
    >
      <Carousel
        daftar={daftar}
        stempel={data?.diperbarui}
        onSlide={setSlide}
        terkunci={data?.hasil_sementara?.terkunci ?? []}
      />
    </Pembungkus>
  )
}

/* ------------------------------------------------------------------ */
/* Carousel otomatis                                                    */
/* ------------------------------------------------------------------ */

function Carousel({ daftar, stempel, onSlide, terkunci = [] }) {
  const [index, setIndex] = useState(0)
  const [keluar, setKeluar] = useState(false)
  const jml = daftar.length

  useEffect(() => {
    if (jml <= 1) return undefined
    let tundaGanti = null
    const timer = setTimeout(() => {
      setKeluar(true)
      tundaGanti = setTimeout(() => {
        setIndex((i) => (i + 1) % jml)
        setKeluar(false)
      }, MS_KELUAR)
    }, DETIK_PER_SLIDE * 1000)
    return () => {
      clearTimeout(timer)
      clearTimeout(tundaGanti)
    }
  }, [jml, index])

  useEffect(() => {
    setIndex((i) => (i < jml ? i : 0))
  }, [jml])

  useEffect(() => {
    onSlide?.(daftar[index] ?? null)
  }, [daftar, index, onSlide])

  if (jml === 0) {
    const adaTerkunci = terkunci.length > 0

    return (
      <div className="lb-masuk-on flex-1 grid place-items-center text-center">
        <div
          key={adaTerkunci ? 'terkunci' : 'kosong'}
          className="lb-glass lb-panel max-w-xl px-10 py-10 rounded-[1.25rem]"
        >
          <Icon
            name={adaTerkunci ? 'lock' : 'inbox'}
            className="w-12 h-12 mx-auto mb-3 text-[var(--c-text-muted)]"
          />
          <h2 className="text-xl font-semibold text-[var(--c-text)]">
            {adaTerkunci ? 'Hasil sementara disembunyikan' : 'Belum ada hasil untuk ditampilkan'}
          </h2>
          <p className="text-[var(--c-text-muted)] mt-1">
            {adaTerkunci
              ? 'Perolehan suara baru ditampilkan setelah pemungutan suara ditutup.'
              : 'Perolehan suara muncul di sini begitu pemungutan dimulai.'}
          </p>
          {adaTerkunci && (
            <p className="text-[var(--c-text-muted)] text-sm mt-2">
              {terkunci.map((t) => t.nama).join(', ')}
            </p>
          )}
        </div>
      </div>
    )
  }

  const p = daftar[index]
  if (!p) return null

  return (
    <div className="flex-1 min-h-0 flex flex-col gap-3">
      {/* Kelas lb-masuk-on / lb-keluar-on hanya penanda keadaan; animasinya
          dijalankan oleh panel kaca di dalamnya (.lb-panel). */}
      <div
        key={`${p.id}-${stempel ?? ''}`}
        className={`flex-1 min-h-0 flex ${keluar ? 'lb-keluar-on' : 'lb-masuk-on'}`}
      >
        <BadanPemilihan p={p} />
      </div>
      <BilahGanti key={index} jml={jml} index={index} />
    </div>
  )
}

/* Indikator slide, murni dekoratif. */
function BilahGanti({ jml, index }) {
  if (jml <= 1) return null
  return (
    <div
      aria-hidden="true"
      className="lb-baris-masuk shrink-0 flex gap-1.5"
      style={{ '--d': '260ms' }}
    >
      {Array.from({ length: jml }, (_, i) => (
        <div key={i} className="h-0.5 flex-1 rounded-full bg-[var(--c-text)]/10 overflow-hidden">
          {i < index && <div className="h-full w-full bg-[var(--c-text)]/25" />}
          {i === index && (
            <div
              className="lb-jalan h-full bg-[var(--c-text)]/55"
              style={{ animationDuration: `${DETIK_PER_SLIDE}s` }}
            />
          )}
        </div>
      ))}
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Kerangka layar                                                       */
/* ------------------------------------------------------------------ */

/*
 * Satu tombol tema, sama seperti di panel admin: menukar terang <-> gelap.
 * Outdoor tetap hanya lewat ?tema=outdoor supaya kontrol di layar proyektor
 * tetap ringkas. Tombol T juga bekerja.
 */
function KontrolTema() {
  const tema = useTema()
  const { ganti } = useKontrolTema()
  const gelap = tema === 'gelap'

  return (
    <button
      type="button"
      onClick={ganti}
      aria-keyshortcuts="T"
      aria-label={gelap ? 'Aktifkan mode terang' : 'Aktifkan mode gelap'}
      title={`${gelap ? 'Mode terang' : 'Mode gelap'} (pintasan T)`}
      className="lb-tombol-tema shrink-0"
    >
      <Icon name={gelap ? 'sun' : 'moon'} className="w-5 h-5" />
    </button>
  )
}

/*
 * Jam digital di sisi kanan bilah header, sebelum kontrol tema.
 *
 * State detiknya sengaja hidup di komponen ini, bukan di LayarBesar. Kalau jam
 * berada di akar pohon, setiap detak merender ulang seluruh slide — termasuk
 * donat ApexCharts yang akan mengulang animasinya dari nol tiap detik.
 */
function JamDigital() {
  const [sekarang, setSekarang] = useState(() => new Date())

  useEffect(() => {
    const timer = setInterval(() => setSekarang(new Date()), 1000)
    return () => clearInterval(timer)
  }, [])

  // hourCycle h23: hour12:false di sebagian browser menampilkan "24.00.xx"
  // saat tengah malam. Pemisah id-ID berupa titik, diganti titik dua.
  const waktu = sekarang
    .toLocaleTimeString('id-ID', { hourCycle: 'h23' })
    .replace(/\./g, ':')
  // Nama hari/bulan memakai daftar Indonesia di lib/format, bukan Intl.
  // Data locale browser bisa saja tidak lengkap sehingga jatuh ke "December".
  const tanggal = tanggalLengkap(sekarang)

  return (
    <div className="shrink-0 text-right leading-none">
      <p className="text-2xl sm:text-4xl font-semibold tabular-nums tracking-tight">{waktu}</p>
      <p className="mt-1.5 text-[0.65rem] sm:text-sm font-medium text-[var(--c-text-muted)] whitespace-nowrap">
        {tanggal}
      </p>
    </div>
  )
}

function Pembungkus({ children, sekolah, jeda, slide }) {
  const tema = useTema()
  const keterangan = [sekolah, slide?.periode].filter(Boolean).join(', ')
  /* Kunci judul hanya berubah saat isi header benar-benar berganti: pindah
     pemilihan, status berubah, atau periode berbeda. Polling angka tidak
     ikut memicu animasi judul. */
  const kunciJudul = slide
    ? [slide.id, slide.nama, slide.keadaan, slide.periode, slide.sementara ? 1 : 0].join('|')
    : 'kosong'

  return (
    <div className={`lb-root lb-bg lb-${tema} h-[100dvh] min-h-[30rem] flex flex-col overflow-hidden relative text-[var(--c-text)]`}>
      <style>{CSS}</style>

      <header className="shrink-0 relative z-10">
        <div className="max-w-[110rem] mx-auto px-4 sm:px-10 pt-5 sm:pt-7 pb-3">
          {/* Satu bilah kaca seperti toolbar macOS: judul di kiri, jam dan
              kontrol tema di kanan, dipisah garis tipis. */}
          <div className="lb-glass rounded-[1.25rem] px-4 sm:px-7 py-3 sm:py-4 flex items-center gap-4 sm:gap-6">
            <div key={kunciJudul} className="lb-baris-masuk min-w-0 flex-1">
              <div className="flex items-center gap-3 flex-wrap">
                <h1 className="text-xl sm:text-4xl font-semibold tracking-tight leading-tight truncate">
                  {slide?.nama ?? 'Perolehan Suara'}
                </h1>
                {slide && (() => {
                  const k = LENCANA[slide.keadaan] ?? LENCANA[slide.sementara ? 'Berlangsung' : 'Selesai']
                  return (
                    <Lencana
                      warna={k.warna}
                      ikon={<Icon name={k.ikon} className="w-3.5 h-3.5" />}
                      className="shrink-0"
                    >
                      {k.label}
                    </Lencana>
                  )
                })()}
              </div>
              {keterangan && <p className="mt-1 text-sm sm:text-lg text-[var(--c-text-muted)] truncate">{keterangan}</p>}
            </div>

            <JamDigital />
            <div aria-hidden="true" className="self-stretch w-px bg-[var(--lb-garis)]" />
            <KontrolTema />
          </div>
        </div>

        {jeda?.aktif && (
          <div className="max-w-[110rem] mx-auto px-4 sm:px-10 pb-2">
            <div
              key={jeda.alasan ?? ''}
              className="lb-glass lb-baris-masuk flex items-center gap-2 rounded-xl px-4 py-2 text-sm sm:text-base font-semibold"
              style={{
                background: 'color-mix(in srgb, var(--c-bahaya) 16%, transparent)',
                '--d': '80ms',
              }}
            >
              <Icon name="pause" className="w-4 h-4 shrink-0" />
              Pemungutan suara dijeda{jeda.alasan ? `: ${jeda.alasan}` : ''}
            </div>
          </div>
        )}
      </header>

      <main className="flex-1 min-h-0 max-w-[110rem] w-full mx-auto px-4 sm:px-10 pb-4 sm:pb-6 flex flex-col">
        {children}
      </main>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Satu pemilihan: donat di kiri, peringkat di kanan                    */
/* ------------------------------------------------------------------ */

function BadanPemilihan({ p }) {
  const total = p.total_suara || 0

  const kandidat = useMemo(
    () =>
      [...p.kandidat].sort(
        (a, b) => (a.peringkat ?? 0) - (b.peringkat ?? 0) || Number(a.nomor_urut) - Number(b.nomor_urut),
      ),
    [p.kandidat],
  )

  const adaJuara = total > 0 && kandidat.length > 0
  const pemimpin = adaJuara ? kandidat[0] : null
  const runnerUp = adaJuara && kandidat.length > 1 ? kandidat[1] : null
  const selisih = pemimpin && runnerUp ? pemimpin.suara - runnerUp.suara : null

  return (
    <div
      className="flex-1 min-h-0 w-full grid gap-4 lg:gap-6 grid-cols-1 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:grid-rows-[minmax(0,1fr)]
        overflow-y-auto lg:overflow-hidden [scrollbar-width:thin]"
    >
      <div
        className="lb-glass lb-panel lb-panel-kiri rounded-[1.25rem] p-4 sm:p-6 min-h-0 flex flex-col"
        style={{ '--d': '40ms' }}
      >
        <PanggungPie kandidat={kandidat} total={total} />

        {/* Ringkasan gap suara pemimpin — informasi paling dicari orang di layar ini. */}
        {selisih !== null && (
          <p
            className="lb-baris-masuk shrink-0 mt-3 text-center text-sm sm:text-base text-[var(--c-text-muted)] tabular-nums"
            style={{ '--d': '700ms' }}
          >
            Unggul <b className="font-semibold text-[var(--c-text)]">{angka(selisih)}</b> suara ({persen(pemimpin.persen - runnerUp.persen)} poin) atas No. {nomorUrut(runnerUp.nomor_urut)}
          </p>
        )}
      </div>

      <section
        className="lb-glass lb-panel lb-panel-kanan rounded-[1.25rem] p-4 sm:p-6 min-h-0 flex flex-col"
        style={{ '--d': '130ms' }}
        aria-label="Peringkat kandidat"
      >
        <div className="shrink-0 pb-3 mb-1 flex items-baseline justify-between gap-3 border-b border-[var(--lb-garis)]">
          {/* <p className="text-sm sm:text-base text-[var(--c-text-muted)]">{kandidat.length} kandidat</p> */}
          {/* <p className="text-lg sm:text-2xl font-semibold tabular-nums">
            {angka(total)} <span className="text-[var(--c-text-muted)] font-medium text-sm sm:text-base">suara</span>
          </p> */}
        </div>

        {kandidat.length > 0 ? (
          <ul className="flex flex-col overflow-y-auto [scrollbar-width:thin] lg:min-h-0 lg:flex-1 lg:pr-1">
            {kandidat.map((k, i) => (
              <BarisKandidat key={k.nomor_urut} k={k} total={total} urutan={i} juara={adaJuara && i === 0} />
            ))}
          </ul>
        ) : (
          <p className="text-[var(--c-text-muted)]">Belum ada kandidat.</p>
        )}
      </section>
    </div>
  )
}

/*
 * Membuka cincin donat searah jarum jam dari puncak, 0 → 100%, lewat masker
 * kerucut yang sudutnya digerakkan requestAnimationFrame. Sengaja tidak memakai
 * CSS @property: dukungannya tidak merata di browser proyektor/TV, dan bila
 * gagal donat langsung tampil penuh tanpa gerak. Lubang tengah selalu terlihat
 * (lapisan radial) supaya total suara tidak ikut tersapu. Lubang masker (69%)
 * sedikit lebih kecil dari lubang donat (72%) agar tidak memotong cincin, tapi
 * cukup lebar untuk memuat teks total. Setelah selesai masker dilepas agar teks
 * kembali tajam.
 */
const DURASI_DONAT_MS = 1500
const TUNDA_DONAT_MS = 180

function maskaDonat(derajat) {
  return `radial-gradient(circle closest-side, #000 0, #000 69%, transparent 69.4%), conic-gradient(from 0deg, #000 0deg, #000 ${derajat}deg, transparent ${derajat}deg)`
}

function DonatMasuk({ ukuran, children }) {
  const ref = useRef(null)

  useEffect(() => {
    const el = ref.current
    if (!el) return undefined
    const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2)
    let raf = 0
    let mulai = null

    const langkah = (now) => {
      if (mulai === null) mulai = now
      const t = (now - mulai - TUNDA_DONAT_MS) / DURASI_DONAT_MS
      if (t >= 1) {
        el.style.webkitMaskImage = 'none'
        el.style.maskImage = 'none'
        return
      }
      if (t > 0) {
        const m = maskaDonat(360 * ease(t))
        el.style.webkitMaskImage = m
        el.style.maskImage = m
      }
      raf = requestAnimationFrame(langkah)
    }
    raf = requestAnimationFrame(langkah)
    return () => cancelAnimationFrame(raf)
  }, [])

  const awal = maskaDonat(0)
  return (
    <div ref={ref} style={{ width: ukuran, height: ukuran, WebkitMaskImage: awal, maskImage: awal }}>
      {children}
    </div>
  )
}

/*
 * Donat ApexCharts dengan label total suara di tengah dan persentase di atas
 * tiap irisan. Cincinnya sengaja lebih tipis (72%) supaya terasa ringan.
 * Animasi masuknya berupa isi cincin 0→100% (<DonatMasuk>), jadi animasi
 * bawaan ApexCharts dimatikan agar tidak bertumpuk. `memo` mencegah chart
 * dirender ulang hanya karena komponen induk ikut dirender ulang — chart
 * hanya berubah kalau `kandidat`/`total` berubah.
 */
const KOTAK_KOSONG = { w: 0, h: 0 }

const PanggungPie = memo(function PanggungPie({ kandidat, total }) {
  const tema = useTema()
  const pal = PALET_DONAT[tema] ?? PALET_DONAT.putih
  const ruang = useRef(null)
  const kotak = useKotak(ruang, KOTAK_KOSONG)
  const terukur = kotak.w > 0 && kotak.h > 0

  const dimensi = Math.max(180, Math.min(kotak.w, kotak.h) - 8)

  const warna = useMemo(() => kandidat.map((k) => warnaKandidat(k.nomor_urut)), [kandidat])
  const label = useMemo(
    () => kandidat.map((k) => `No. ${nomorUrut(k.nomor_urut)}: ${k.nama}`),
    [kandidat],
  )
  const series = useMemo(() => kandidat.map((k) => k.suara), [kandidat])

  const opsi = useMemo(
    () => ({
      chart: {
        type: 'donut',
        background: 'transparent',
        // Animasi masuk ditangani masker CSS 0→100% (lihat <DonatMasuk>).
        // Animasi bawaan ApexCharts dimatikan supaya tidak ada dua gerakan
        // yang saling menimpa saat slide baru muncul.
        animations: { enabled: false },
        // Ukuran sudah diatur lewat width/height; gambar ulang otomatis saat
        // induk berubah hanya menambah kedip.
        redrawOnParentResize: false,
        redrawOnWindowResize: false,
      },
      labels: label,
      colors: warna,
      stroke: { show: true, width: tema === 'outdoor' ? 4 : 2, colors: [pal.garis] },
      legend: { show: false },
      tooltip: { enabled: false },
      dataLabels: {
        enabled: true,
        formatter: (val) => `${Math.round(val)}%`,
        dropShadow: { enabled: true, top: 0, left: 0, blur: 2, opacity: tema === 'outdoor' ? 0.9 : 0.45 },
        style: { fontSize: `${Math.max(13, Math.round(dimensi * 0.04))}px`, fontWeight: tema === 'outdoor' ? 800 : 600, colors: ['#fff'] },
      },
      plotOptions: {
        pie: {
          expandOnClick: false,
          // Irisan sangat kecil tidak diberi label supaya tidak bertumpuk.
          dataLabels: { minAngleToShowLabel: 16 },
          donut: {
            size: '72%',
            labels: {
              show: true,
              name: { show: true, offsetY: 24, color: pal.redup, fontSize: '0.95rem' },
              value: {
                show: true,
                offsetY: -8,
                fontSize: `${Math.max(22, Math.round(dimensi * 0.11))}px`,
                fontWeight: 600,
                color: pal.teks,
                formatter: (val) => angka(Number(val)),
              },
              total: {
                show: true,
                label: 'Total Suara',
                color: pal.redup,
                fontSize: '0.95rem',
                formatter: () => angka(total),
              },
            },
          },
        },
      },
      states: {
        hover: { filter: { type: 'none' } },
        active: { filter: { type: 'none' } },
      },
    }),
    [label, warna, dimensi, total, tema, pal],
  )

  return (
    <div ref={ruang} className="flex-1 min-h-0 w-full grid place-items-center h-[22rem] lg:h-auto">
      {!terukur ? null : total > 0 ? (
        <DonatMasuk ukuran={dimensi}>
          <Chart options={opsi} series={series} type="donut" width={dimensi} height={dimensi} />
        </DonatMasuk>
      ) : (
        <div
          className="lb-baris-masuk grid place-items-center rounded-full border-2 border-dashed border-[var(--c-border-strong)] text-[var(--c-text-muted)] text-base text-center px-4"
          style={{ width: dimensi * 0.9, height: dimensi * 0.9, '--d': '240ms' }}
        >
          Belum ada suara masuk
        </div>
      )}
    </div>
  )
})

/*
 * Satu baris kandidat, gaya daftar macOS: nomor berwarna, nama + bilah tipis,
 * suara + persen, dipisah garis tipis — bukan kartu. Warna nomor dan bilah
 * sama dengan irisan donat, jadi tidak perlu legenda terpisah. Pemegang
 * peringkat 1 ditandai dengan garis warna di tepi kiri dan semburat warnanya
 * sendiri yang sangat tipis.
 */
function BarisKandidat({ k, total, urutan, juara }) {
  const tema = useTema()
  const outdoor = tema === 'outdoor'
  const lebar = total > 0 ? (k.suara / total) * 100 : 0
  const warna = warnaKandidat(k.nomor_urut)
  /* Baris menyusul panel kanan (130ms); bilah baru tumbuh setelah barisnya
     sempat terbaca. */
  const tunda = 430 + urutan * 70

  return (
    <li
      className={`lb-baris-masuk px-3 sm:px-4 py-3 border-b last:border-b-0 ${
        juara ? 'rounded-xl border-transparent' : 'border-[var(--lb-garis)]'
      }`}
      style={{
        '--d': `${240 + urutan * 65}ms`,
        ...(juara
          ? {
              background: warnaKandidatHal(k.nomor_urut, outdoor ? 0.16 : 0.1),
              boxShadow: `inset ${outdoor ? 5 : 3}px 0 0 ${warna}`,
            }
          : null),
      }}
    >
      <div className="flex items-center gap-3 sm:gap-4">
        <span
          className="shrink-0 grid place-items-center w-10 h-10 sm:w-11 sm:h-11 rounded-[.7rem] text-base sm:text-lg font-semibold"
          style={{ background: warna, color: teksDiAtas(warna) }}
          title={`Nomor urut ${nomorUrut(k.nomor_urut)}`}
        >
          {nomorUrut(k.nomor_urut)}
        </span>

        <div className="min-w-0 flex-1">
          <span
            className={`block truncate font-semibold tracking-tight ${juara ? 'text-xl sm:text-2xl' : 'text-lg sm:text-xl'}`}
            title={k.nama}
          >
            {k.nama}
          </span>
          <div className="lb-trek mt-2 h-1 rounded-full bg-[var(--c-text)]/10 overflow-hidden">
            <div
              className="lb-isi h-full rounded-full"
              style={{ width: `${lebar}%`, background: warna, '--d': `${tunda}ms` }}
            />
          </div>
        </div>

        <div className="shrink-0 text-right leading-none">
          <b className={`block font-semibold tabular-nums ${juara ? 'text-3xl sm:text-4xl' : 'text-2xl sm:text-3xl'}`}>
            <Angka nilai={k.suara} />
          </b>
          <span className="mt-1 block text-sm sm:text-base text-[var(--c-text-muted)] tabular-nums">{persen(k.persen)}</span>
        </div>
      </div>
    </li>
  )
}