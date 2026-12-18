# Asupin Frontend

Web app dan PWA Asupin. Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS v4. Ringkasan sistem lengkap ada di [README utama](../README.md); backend di [`../backend`](../backend/README.md).

Dibuat untuk TECHCOMFEST 2027 (Web App), sub-tema *Smart Lifestyle & Digital Wellbeing*, SDG 3.

## Teknologi

| Kebutuhan | Pustaka |
|---|---|
| Kerangka | Next.js 16 (cache components, partial prefetching), React 19 |
| Gaya | Tailwind CSS v4, font Plus Jakarta Sans, desain "Soft Future" (hijau dan putih) |
| Animasi landing | GSAP + ScrollTrigger (`@gsap/react`), Lenis |
| Peta | Leaflet, tile OpenStreetMap |
| 3D | three.js (maskot Panda) |
| Ikon | lucide-react dan ikon buatan sendiri |
| QR | `qrcode` |

Tidak memakai template atau website builder.

## Menjalankan

Prasyarat: Node.js 20.9 atau lebih baru.

```bash
npm install
npm run dev     # http://localhost:3000
npm run build   # build produksi
npm run start   # jalankan hasil build
npm run lint    # ESLint
npx tsc --noEmit
```

## Variabel lingkungan

| Variabel | Fungsi | Bawaan |
| --- | --- | --- |
| `ASUPIN_BACKEND_ORIGIN` | Origin backend yang menerima proxy `/api/v1/*` (server/build). | `https://asupinbe.nawf.dev` |
| `NEXT_PUBLIC_API_BASE_URL` | Base URL API yang dipakai browser. Kosongkan agar lewat proxy same-origin. | `/api/v1` |
| `NEXT_PUBLIC_GOOGLE_CLIENT_ID` | Client ID Google Sign-In (publik). Tanpa ini tombol Google tidak tampil. | kosong |
| `NEXT_PUBLIC_APP_URL` | URL publik aplikasi untuk tautan dan QR kartu bagikan. | origin saat ini, atau `https://asupin.nawf.dev` di localhost |
| `NEXT_PUBLIC_ENABLE_SW` | `1` untuk mendaftarkan service worker saat `npm run dev`. Di produksi selalu aktif. | kosong |

Variabel `NEXT_PUBLIC_*` ditanam saat build. Contoh `.env.local` untuk backend lokal:

```bash
ASUPIN_BACKEND_ORIGIN=http://localhost:8080
```

Jangan menaruh rahasia di repositori. Client ID Google bersifat publik, client secret tidak dipakai.

## Cara kerja

- **Proxy same-origin.** `next.config.ts` meneruskan `/api/v1/*`, `/api/health`, dan `/api/ready` ke backend lewat *rewrite*. Browser hanya bicara ke satu origin, jadi tidak perlu CORS.
- **Klien API bertipe.** `lib/api.ts` adalah satu-satunya tempat pemanggilan API; tipe respons di `lib/types.ts`. Menangani envelope `{status, data}`, kode galat, dan penyegaran token otomatis saat access token kedaluwarsa.
- **Sesi.** Access dan refresh token di `localStorage`, ditambah cookie penanda tanpa rahasia: jika pengguna menghapus cookie, sesi dianggap berakhir.
- **Lokasi.** GPS nyata lebih dulu. Bila belum aktif, UI menyatakan "GPS belum aktif", bukan diam-diam memakai lokasi bawaan.
- **Service worker** (`public/sw.js`) hanya menyimpan aset statis (`/icons`, `/_next/static`). API dan HTML tidak pernah di-cache supaya rekomendasi medis tidak basi. Ada halaman offline.
- **Notifikasi push.** Langganan Web Push lewat `PushToggle`; butuh VAPID key di backend.
- **Gerak dan aksesibilitas.** Semua efek GSAP berada dalam `prefers-reduced-motion: no-preference`; tanpa itu pengguna mendapat keadaan akhir. Modal memakai focus trap (`lib/useFocusTrap.ts`).
- **Kartu bagikan** dirender di canvas (`lib/shareCard.ts`): rasio 9:16, 4:5, 1:1, latar foto alam, QR, pilihan Panda.
- **Panduan rute** (`lib/routeGuide.ts`) menghitung posisi pengguna terhadap garis rute: mendekati titik awal, di jalur, keluar jalur, tiba.

## Halaman

| Rute | Fungsi |
|---|---|
| `/` | Landing page: hero, fitur (kartu bertumpuk saat di-scroll), cara kerja, Medical Guard interaktif, keamanan, FAQ |
| `/register`, `/login`, `/onboarding` | Daftar (email atau Google), masuk, profil bertahap |
| `/beranda` | Ringkasan hari ini, Pilihkan aku, jadwal makan |
| `/lokamakan` | Jelajah warung sekitar |
| `/rekomendasi` | Menu berperingkat untuk satu kali makan |
| `/tracker` | Buku makan harian dengan filter waktu dan jenis makanan |
| `/scan-makanan` | Scan foto, koreksi "Bukan ini?", konfirmasi |
| `/tanggal-tua` | Rencana makan hemat 1 sampai 14 hari, resep |
| `/aktivitas` | Rekam, rute, catat manual, riwayat, kartu bagikan |
| `/laporan` | Laporan mingguan |
| `/kondisi`, `/tenang` | Panda dan kondisi, wellbeing dan latihan napas |
| `/asisten` | Asisten AI |
| `/edukasi` | Tips gizi |
| `/profil` | Profil, Medical Guard, budget, pengingat, akun |
| `/share` | Tujuan tautan kartu bagikan |
| `/privasi`, `/syarat` | Kebijakan privasi dan syarat penggunaan |
| `/admin/*` | Panel admin: ringkasan, pengguna, warung, Medical Guard, tips, notifikasi, log, pembaruan server |

## Struktur

```
app/                   halaman (App Router); tiap folder satu rute
components/
  ds/                  design system: Button, Card, KpiTile, Progress, Segmented, LogoMark, ...
  layout/              AppShell (sidebar, header) dan AuthLayout
  ui/                  komponen fitur: PickForMe, MealTimeline, ScanCorrection, WellbeingPanel,
                       CrisisCard, BreathingExercise, Panda3DAvatar (+ panda/ rig, bulu, pegas)
  landing/             ScrollStage (kartu bertumpuk), FeatureShowcase, GuardDemo, Motion
  activity/            RunMap, RouteBuilderMap, RouteGuideCard, ShareCardStudio
  admin/               AdminShell, tabel, drawer, tampilan job deploy
  auth/                GoogleSignIn dan hook login Google
  guide/               tur dan panduan pertama kali
  providers/           AppProvider (sesi, profil, lokasi)
lib/                   api.ts, types.ts, format, meal, shareCard, routeGuide, activityDraft, guardPref
public/                ikon PWA, gambar (kredit di images/CREDITS.md), sw.js, render Panda
tools/panda-render/    skrip pembuat render Panda
```

## Deploy

1. Build: `npm run build` (setel `ASUPIN_BACKEND_ORIGIN` dan `NEXT_PUBLIC_*` sebelum build).
2. Jalankan: `npm run start` (Node.js) di belakang reverse proxy atau tunnel, atau deploy ke platform yang mendukung Next.js.
3. Backend harus bisa dijangkau dari server Next.js. Browser tidak memanggil backend langsung.
4. Notifikasi push butuh VAPID key di backend. Tanpa itu, tombol notifikasi menampilkan "Notifikasi belum diaktifkan di server".

## Catatan keselamatan

Informasi gizi dan Medical Guard bukan pengganti saran dokter atau ahli gizi. Bila kamu merasa tidak aman atau butuh bicara dengan seseorang, hubungi layanan kesehatan jiwa resmi (telepon 119 lalu tekan 8) atau 112 untuk keadaan darurat.
