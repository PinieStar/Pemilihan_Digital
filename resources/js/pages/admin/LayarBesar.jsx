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
 * Tampilan: liquid glass ala macOS — panel kaca tembus pandang dengan tepi
 * bergradasi di atas latar Midnight Blue (token yang sama dengan halaman
 * admin). Warna kandidat hanya dipakai pada data (donat, nomor, bilah). Donat
 * memakai ApexCharts karena mendukung label total di tengah secara native;
 * cincinnya diisi dari 0 ke 100% lewat masker (rAF) saat slide muncul. Info
 * partisipasi pemilih sengaja dihilangkan — tiap pemilih = 1 suara, jadi angka
 * itu berulang dengan total suara dan tidak menambah informasi baru.
 */

/* Tema layar: putih (bawaan), gelap, atau outdoor (kontras tinggi untuk
   ruang terang). Pilih lewat ?tema=... atau tekan T untuk berganti. */
const TEMA_VALID = ['putih', 'gelap', 'outdoor']
const TemaCtx = createContext('putih')
const GantiTemaCtx = createContext(() => {})
const useTema = () => useContext(TemaCtx)

/* Urutan: ?tema= di alamat, lalu pilihan terakhir (tombol T), lalu putih. */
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
  gelap: { garis: 'rgba(10,15,29,.7)', teks: '#eef2f8', redup: '#a9b6cb' },
  putih: { garis: 'rgba(255,255,255,.9)', teks: '#0f172a', redup: '#55657d' },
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

const DETIK_PER_SLIDE = 20
const JEDA_REFRESH_DETIK = 5 * 60
const MS_KELUAR = 380

const CSS = `
.lb-root {
  font-feature-settings: "tnum" 1;
}

/* Dua tema, keduanya memakai nilai token yang sama dengan app.css (mode gelap
   dan terang). Dikunci di sini supaya layar proyektor tidak ikut berubah saat
   admin mengganti tema aplikasinya. Pilih lewat ?tema=putih atau ?tema=gelap. */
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
    radial-gradient(80% 60% at 12% -5%, rgba(59,130,246,.30), transparent 62%),
    radial-gradient(70% 60% at 100% 105%, rgba(29,78,216,.34), transparent 60%),
    linear-gradient(180deg, #0a0f1d 0%, #0b1428 100%);
  --lb-blob-a: #2563eb; --lb-blob-a-op: .34;
  --lb-blob-b: #38bdf8; --lb-blob-b-op: .20;
  --lb-blob-mode: screen;

  --lb-g1: rgba(255,255,255,.13); --lb-g2: rgba(255,255,255,.04); --lb-g3: rgba(96,165,250,.07);
  --lb-s1: rgba(255,255,255,.10); --lb-s2: rgba(255,255,255,.03); --lb-s3: rgba(96,165,250,.06);
  --lb-hi: rgba(255,255,255,.30); --lb-lo: rgba(255,255,255,.04); --lb-ring: rgba(255,255,255,.03);
  --lb-edge-a: rgba(255,255,255,.50); --lb-edge-b: rgba(255,255,255,.08); --lb-edge-c: rgba(147,197,253,.30);
  --lb-bayang: rgba(2,6,23,.65); --lb-bayang-2: rgba(2,6,23,.25);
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
    radial-gradient(80% 60% at 10% -5%, rgba(96,165,250,.42), transparent 62%),
    radial-gradient(70% 60% at 100% 105%, rgba(147,197,253,.55), transparent 60%),
    linear-gradient(180deg, #eef4fd 0%, #dde9fa 100%);
  --lb-blob-a: #3b82f6; --lb-blob-a-op: .26;
  --lb-blob-b: #38bdf8; --lb-blob-b-op: .26;
  --lb-blob-mode: normal;

  --lb-g1: rgba(255,255,255,.74); --lb-g2: rgba(255,255,255,.46); --lb-g3: rgba(191,219,254,.40);
  --lb-s1: rgba(255,255,255,.64); --lb-s2: rgba(255,255,255,.40); --lb-s3: rgba(191,219,254,.30);
  --lb-hi: rgba(255,255,255,.95); --lb-lo: rgba(30,58,95,.05); --lb-ring: rgba(30,58,95,.07);
  --lb-edge-a: rgba(255,255,255,1); --lb-edge-b: rgba(255,255,255,.35); --lb-edge-c: rgba(30,64,175,.20);
  --lb-bayang: rgba(30,58,95,.20); --lb-bayang-2: rgba(30,58,95,.08);
}

/* OUTDOOR — untuk ruang terang / di bawah matahari. Layar proyektor atau TV
   kehilangan kontras bila ada cahaya sekitar: hitam tidak lagi hitam, dan
   permukaan tembus pandang melebur ke latar. Jadi tema ini membuang kaca dan
   pendar, memakai permukaan putih solid, garis tebal, teks hampir hitam, dan
   ukuran sedikit lebih besar. Hanya soal keterbacaan, bukan hiasan. */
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
}
.lb-outdoor .lb-blob { display: none; }
.lb-outdoor .lb-glass,
.lb-outdoor .lb-glass-sm {
  background: var(--c-bg-surface);
  backdrop-filter: none;
  -webkit-backdrop-filter: none;
  border: 2px solid var(--c-border-strong);
  box-shadow: 0 3px 0 rgba(15,23,42,.14);
}
.lb-outdoor .lb-glass::before,
.lb-outdoor .lb-glass-sm::before { display: none; }
.lb-outdoor li.lb-baris-masuk { border-color: var(--c-border); }
.lb-outdoor .lb-trek { height: .75rem; background: #cbd5e1; }

.lb-bg { background: var(--lb-latar); }

/* Pendar biru statis di belakang kaca. Hanya biru (palet aplikasi) — warna
   kandidat hanya dipakai pada data. */
.lb-blob {
  position: absolute;
  border-radius: 9999px;
  filter: blur(90px);
  pointer-events: none;
  mix-blend-mode: var(--lb-blob-mode);
}
.lb-blob-a { background: var(--lb-blob-a); opacity: var(--lb-blob-a-op); }
.lb-blob-b { background: var(--lb-blob-b); opacity: var(--lb-blob-b-op); }

/* Liquid glass: permukaan tembus pandang dengan blur + saturasi tinggi,
   kilau lembut di sisi atas, dan tepi bergradasi (terang di sudut yang
   menghadap cahaya, memudar di sisi lain) seperti kaca pada macOS. */
.lb-glass, .lb-glass-sm {
  position: relative;
  isolation: isolate;
  background: linear-gradient(145deg, var(--lb-g1) 0%, var(--lb-g2) 42%, var(--lb-g3) 100%);
  backdrop-filter: blur(30px) saturate(180%);
  -webkit-backdrop-filter: blur(30px) saturate(180%);
  box-shadow:
    inset 0 1px 0 var(--lb-hi),
    inset 0 -1px 0 var(--lb-lo),
    0 0 0 1px var(--lb-ring),
    0 18px 48px -14px var(--lb-bayang),
    0 2px 8px var(--lb-bayang-2);
}
.lb-glass::before, .lb-glass-sm::before {
  content: '';
  position: absolute;
  inset: 0;
  z-index: -1;
  border-radius: inherit;
  padding: 1px;
  background: linear-gradient(155deg,
    var(--lb-edge-a) 0%, var(--lb-edge-b) 28%,
    transparent 58%, var(--lb-edge-c) 100%);
  -webkit-mask: linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0);
  -webkit-mask-composite: xor;
  mask: linear-gradient(#000 0 0) content-box exclude, linear-gradient(#000 0 0);
  pointer-events: none;
}
.lb-glass-sm {
  background: linear-gradient(145deg, var(--lb-s1) 0%, var(--lb-s2) 50%, var(--lb-s3) 100%);
  backdrop-filter: blur(22px) saturate(170%);
  -webkit-backdrop-filter: blur(22px) saturate(170%);
  box-shadow:
    inset 0 1px 0 var(--lb-hi),
    0 0 0 1px var(--lb-ring),
    0 8px 24px -10px var(--lb-bayang);
}

/* Bila sistem meminta transparansi dikurangi, jatuh ke permukaan solid. */
@media (prefers-reduced-transparency: reduce) {
  .lb-glass, .lb-glass-sm {
    background: var(--c-bg-surface);
    backdrop-filter: none;
    -webkit-backdrop-filter: none;
  }
}

/* Masuk/keluar pakai kombinasi opacity + scale + blur (bukan cuma geser),
   dengan easing "expo" yang melambat halus di ujung — ini yang bikin gerakan
   terasa premium/smooth, bukan sekadar slide linear. */
@keyframes lb-masuk {
  from { opacity: 0; transform: scale(.975) translateY(14px); filter: blur(8px) }
  to   { opacity: 1; transform: scale(1) translateY(0);       filter: blur(0) }
}
@keyframes lb-keluar {
  from { opacity: 1; transform: scale(1) translateY(0);        filter: blur(0) }
  to   { opacity: 0; transform: scale(1.015) translateY(-8px); filter: blur(6px) }
}
@keyframes lb-baris-masuk {
  from { opacity: 0; transform: translateY(10px); filter: blur(4px) }
  to   { opacity: 1; transform: translateY(0);    filter: blur(0) }
}
@keyframes lb-isi    { from { transform: scaleX(0) } to { transform: scaleX(1) } }
@keyframes lb-jalan  { from { transform: scaleX(0) } to { transform: scaleX(1) } }
@keyframes lb-blob-gerak {
  0%, 100% { transform: translate(0, 0) scale(1) }
  50% { transform: translate(2%, -2%) scale(1.08) }
}

.lb-slide-masuk   { animation: lb-masuk .7s cubic-bezier(.16,1,.3,1) both }
.lb-slide-keluar  { animation: lb-keluar .45s cubic-bezier(.7,0,.84,0) both }
.lb-baris-masuk   { animation: lb-baris-masuk .6s cubic-bezier(.16,1,.3,1) both; animation-delay: var(--d, 0ms) }
.lb-isi    { transform-origin: left center; animation: lb-isi .9s cubic-bezier(.16,1,.3,1) both; animation-delay: var(--d, 0ms) }
.lb-jalan  { transform-origin: left center; animation: lb-jalan linear both }
.lb-blob   { animation: lb-blob-gerak 18s ease-in-out infinite }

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

/* Mengukur kotak yang benar-benar tersedia, supaya donat tidak menimpa apa pun. */
function useKotak(ref, bawaan = { w: 560, h: 420 }) {
  const [kotak, setKotak] = useState(bawaan)

  useEffect(() => {
    const el = ref.current
    if (!el) return undefined

    const ukur = () => {
      const r = el.getBoundingClientRect()
      const w = Math.floor(r.width)
      const h = Math.floor(r.height)
      setKotak((s) => (Math.abs(s.w - w) < 4 && Math.abs(s.h - h) < 4 ? s : { w, h }))
    }

    ukur()

    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', ukur)
      return () => window.removeEventListener('resize', ukur)
    }

    const ro = new ResizeObserver(([entri]) => {
      const w = Math.floor(entri.contentRect.width)
      const h = Math.floor(entri.contentRect.height)
      setKotak((s) => (Math.abs(s.w - w) < 4 && Math.abs(s.h - h) < 4 ? s : { w, h }))
    })
    ro.observe(el)
    return () => ro.disconnect()
  }, [ref])

  return kotak
}

export default function LayarBesar() {
  const [tema, setTema] = useState(bacaTema)
  const temaTerkini = useRef(tema)
  temaTerkini.current = tema

  const ganti = useCallback(() => {
    const berikut = TEMA_VALID[(TEMA_VALID.indexOf(temaTerkini.current) + 1) % TEMA_VALID.length]
    try {
      window.localStorage.setItem('lb-tema', berikut)
    } catch {
      /* penyimpanan diblokir: pilihan berlaku sampai halaman dimuat ulang */
    }
    setTema(berikut)
  }, [])

  return (
    <TemaCtx.Provider value={tema}>
      <GantiTemaCtx.Provider value={ganti}>
        <LayarBesarIsi />
      </GantiTemaCtx.Provider>
    </TemaCtx.Provider>
  )
}

function LayarBesarIsi() {
  const tema = useTema()
  const gantiTema = useContext(GantiTemaCtx)
  useSkalaLayar(true, tema === 'outdoor' ? 1.12 : 1)
  useKunciZoom(true)
  const { keluar, judul: judulAplikasi } = useApp()
  const navigate = useNavigate()

  const dataAwal = usePage().props.data ?? null
  const [data, setData] = useState(dataAwal)
  const [galat, setGalat] = useState(null)
  const [memuat, setMemuat] = useState(!dataAwal)
  const [slide, setSlide] = useState(null)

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

  /* Pintasan: F11 layar penuh, T ganti tema, Backspace kembali. Esc sengaja tidak dipakai. */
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
          <div className="lb-glass p-10 text-center max-w-md w-full rounded-[1.75rem]">
            <Icon name="warning" className="w-10 h-10 mx-auto mb-3 text-[var(--c-bahaya)]" />
            <h1 className="text-xl font-bold text-[var(--c-text)] mb-1">{galat}</h1>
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
      <div className="flex-1 grid place-items-center text-center">
        <div className="lb-glass max-w-xl px-10 py-10 rounded-[1.75rem]">
          <Icon
            name={adaTerkunci ? 'lock' : 'inbox'}
            className="w-12 h-12 mx-auto mb-3 text-[var(--c-text-muted)]"
          />
          <h2 className="text-xl font-bold text-[var(--c-text)]">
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
      <div
        key={`${p.id}-${stempel ?? ''}`}
        className={`flex-1 min-h-0 flex ${keluar ? 'lb-slide-keluar' : 'lb-slide-masuk'}`}
      >
        <BadanPemilihan p={p} />
      </div>
      <BilahGanti jml={jml} index={index} />
    </div>
  )
}

/* Indikator slide, murni dekoratif. */
function BilahGanti({ jml, index }) {
  if (jml <= 1) return null
  return (
    <div aria-hidden="true" className="shrink-0 flex gap-1.5">
      {Array.from({ length: jml }, (_, i) => (
        <div key={i} className="h-0.5 flex-1 rounded-full bg-[var(--c-text)]/10 overflow-hidden">
          {i < index && <div className="h-full w-full bg-[var(--c-primary-dark)]/40" />}
          {i === index && (
            <div
              className="lb-jalan h-full bg-[var(--c-primary-hover)]"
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
 * Jam digital di pojok kanan atas.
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

  const waktu = sekarang.toLocaleTimeString('id-ID', { hour12: false })
  // Nama hari/bulan memakai daftar Indonesia di lib/format, bukan Intl.
  // Data locale browser bisa saja tidak lengkap sehingga jatuh ke "December".
  const tanggal = tanggalLengkap(sekarang)

  return (
    <div className="lb-glass-sm shrink-0 rounded-2xl px-4 sm:px-6 py-2.5 sm:py-3 text-right leading-none">
      <p className="text-2xl sm:text-4xl font-semibold tabular-nums">{waktu}</p>
      <p className="mt-1.5 text-[0.65rem] sm:text-sm font-medium text-[var(--c-text-muted)] whitespace-nowrap">
        {tanggal}
      </p>
    </div>
  )
}

function Pembungkus({ children, sekolah, jeda, slide }) {
  const tema = useTema()
  const keterangan = [sekolah, slide?.periode].filter(Boolean).join(', ')

  return (
    <div className={`lb-root lb-bg lb-${tema} h-[100dvh] min-h-[30rem] flex flex-col overflow-hidden relative text-[var(--c-text)]`}>
      <style>{CSS}</style>

      {/* Pendar biru di belakang kaca (palet aplikasi, bukan warna kandidat). */}
      <div className="lb-blob lb-blob-a w-[30rem] h-[30rem] -top-28 -left-28" aria-hidden="true" />
      <div className="lb-blob lb-blob-b w-[24rem] h-[24rem] -bottom-24 -right-20" style={{ animationDelay: '-9s' }} aria-hidden="true" />

      <header className="shrink-0 relative z-10">
        <div className="max-w-[110rem] mx-auto px-4 sm:px-10 pt-5 sm:pt-7 pb-3 flex items-start gap-4 sm:gap-6">
          <div className="lb-glass min-w-0 flex-1 rounded-2xl px-4 sm:px-6 py-3 sm:py-4">
            <div className="flex items-center gap-3 flex-wrap">
              <h1 className="text-xl sm:text-4xl font-bold tracking-tight leading-tight truncate">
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
        </div>

        {jeda?.aktif && (
          <div className="max-w-[110rem] mx-auto px-4 sm:px-10 pb-2">
            <div
              className="lb-glass flex items-center gap-2 rounded-xl px-4 py-2 text-sm sm:text-base font-semibold"
              style={{ background: 'color-mix(in srgb, var(--c-bahaya) 18%, transparent)' }}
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
      className="flex-1 min-h-0 w-full grid gap-4 lg:gap-8 grid-cols-1 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:grid-rows-[minmax(0,1fr)]
        overflow-y-auto lg:overflow-hidden [scrollbar-width:thin]"
    >
      <div className="lb-glass rounded-[1.75rem] p-4 sm:p-6 min-h-0 flex flex-col">
        <PanggungPie kandidat={kandidat} total={total} />

        {/* Ringkasan gap suara pemimpin — informasi paling dicari orang di layar ini. */}
        {selisih !== null && (
          <p className="shrink-0 mt-3 text-center text-sm sm:text-base text-[var(--c-text-muted)] tabular-nums">
            Unggul <b className="text-[var(--c-text)]">{angka(selisih)}</b> suara ({persen(pemimpin.persen - runnerUp.persen)} poin) atas No. {nomorUrut(runnerUp.nomor_urut)}
          </p>
        )}
      </div>

      <section className="lb-glass rounded-[1.75rem] p-4 sm:p-6 min-h-0 flex flex-col" aria-label="Peringkat kandidat">
        <div className="shrink-0 pb-3 flex items-baseline justify-between gap-3">
          <p className="text-sm sm:text-base text-[var(--c-text-muted)]">{kandidat.length} kandidat</p>
          <p className="text-lg sm:text-2xl font-bold tabular-nums">
            {angka(total)} <span className="text-[var(--c-text-muted)] font-medium text-sm sm:text-base">suara</span>
          </p>
        </div>

        {kandidat.length > 0 ? (
          <ul className="flex flex-col gap-2 overflow-y-auto [scrollbar-width:thin] lg:min-h-0 lg:flex-1 lg:pr-1">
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
 * (lapisan radial) supaya total suara tidak ikut tersapu. Setelah selesai masker
 * dilepas agar teks kembali tajam.
 */
const DURASI_DONAT_MS = 1500
const TUNDA_DONAT_MS = 180

function maskaDonat(derajat) {
  return `radial-gradient(circle closest-side, #000 0, #000 52%, transparent 52.5%), conic-gradient(from 0deg, #000 0deg, #000 ${derajat}deg, transparent ${derajat}deg)`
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
 * tiap irisan. Animasi masuknya berupa isi cincin 0→100% (<DonatMasuk>), jadi animasi bawaan ApexCharts dimatikan agar tidak
 * bertumpuk. `memo` mencegah chart dirender ulang hanya karena komponen induk
 * ikut dirender ulang — chart hanya berubah kalau `kandidat`/`total` berubah.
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
      },
      labels: label,
      colors: warna,
      stroke: { show: true, width: tema === 'outdoor' ? 5 : 3, colors: [pal.garis] },
      legend: { show: false },
      tooltip: { enabled: false },
      dataLabels: {
        enabled: true,
        formatter: (val) => `${Math.round(val)}%`,
        dropShadow: { enabled: true, top: 0, left: 0, blur: 3, opacity: tema === 'outdoor' ? 0.9 : 0.6 },
        style: { fontSize: `${Math.max(13, Math.round(dimensi * 0.045))}px`, fontWeight: tema === 'outdoor' ? 800 : 700, colors: ['#fff'] },
      },
      plotOptions: {
        pie: {
          expandOnClick: false,
          donut: {
            size: '66%',
            labels: {
              show: true,
              name: { show: true, offsetY: 24, color: pal.redup, fontSize: '0.95rem' },
              value: {
                show: true,
                offsetY: -8,
                fontSize: `${Math.max(22, Math.round(dimensi * 0.11))}px`,
                fontWeight: 700,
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
          className="grid place-items-center rounded-full border-2 border-dashed border-[var(--c-border-strong)] text-[var(--c-text-muted)] text-base text-center px-4"
          style={{ width: dimensi * 0.9, height: dimensi * 0.9 }}
        >
          Belum ada suara masuk
        </div>
      )}
    </div>
  )
})

/*
 * Satu baris kandidat sebagai kartu kaca kecil: nomor berwarna, nama + bilah,
 * suara + persen. Warna nomor dan bilah sama dengan irisan donat, jadi tidak
 * perlu legenda terpisah. Pemegang peringkat 1 diberi aksen warnanya sendiri.
 */
function BarisKandidat({ k, total, urutan, juara }) {
  const tema = useTema()
  const outdoor = tema === 'outdoor'
  const lebar = total > 0 ? (k.suara / total) * 100 : 0
  const warna = warnaKandidat(k.nomor_urut)
  const tunda = 200 + urutan * 80

  return (
    <li
      className={`lb-baris-masuk rounded-2xl px-3 sm:px-4 py-3 transition-colors ${
        juara ? 'lb-glass-sm' : 'border border-transparent hover:border-[var(--c-border)]'
      }`}
      style={{
        '--d': `${100 + urutan * 70}ms`,
        ...(juara
          ? {
              borderColor: warnaKandidatHal(k.nomor_urut, outdoor ? 1 : 0.4),
              background: warnaKandidatHal(k.nomor_urut, outdoor ? 0.16 : 0.12),
            }
          : null),
      }}
    >
      <div className="flex items-center gap-3 sm:gap-4">
        <span
          className="shrink-0 grid place-items-center w-10 h-10 sm:w-11 sm:h-11 rounded-xl text-base sm:text-lg font-bold shadow-lg"
          style={{ background: warna, color: teksDiAtas(warna) }}
          title={`Nomor urut ${nomorUrut(k.nomor_urut)}`}
        >
          {nomorUrut(k.nomor_urut)}
        </span>

        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <span
              className={`truncate font-semibold tracking-tight ${juara ? 'text-xl sm:text-2xl' : 'text-lg sm:text-xl text-[var(--c-text)]'}`}
              title={k.nama}
            >
              {k.nama}
            </span>
            {juara}
          </div>
          <div className="lb-trek mt-2 h-1.5 rounded-full bg-[var(--c-text)]/10 overflow-hidden">
            <div
              className="lb-isi h-full rounded-full"
              style={{ width: `${lebar}%`, background: warna, '--d': `${tunda}ms` }}
            />
          </div>
        </div>

        <div className="shrink-0 text-right leading-none">
          <b className={`block font-bold tabular-nums ${juara ? 'text-3xl sm:text-4xl' : 'text-2xl sm:text-3xl'}`}>
            <Angka nilai={k.suara} />
          </b>
          <span className="mt-1 block text-sm sm:text-base text-[var(--c-text-muted)] tabular-nums">{persen(k.persen)}</span>
        </div>
      </div>
    </li>
  )
}