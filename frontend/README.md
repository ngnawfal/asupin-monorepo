# Asupin

Asupin membantu mahasiswa makan **aman, hemat, dan tetap tenang**. Kamu cukup bilang budget dan lokasi, lalu Asupin mencarikan menu warung terdekat yang terjangkau dan sudah dicek terhadap kondisi medismu (maag/GERD, alergi, diabetes, dan lainnya).

Dibuat untuk TECHCOMFEST 2027 (Web App), sub-tema *Smart Lifestyle & Digital Wellbeing*, mendukung SDG 3 (kehidupan sehat dan sejahtera).

## Fitur

- **Medical Guard**: aturan deterministik, bukan tebakan AI. Alergi selalu dikecualikan; peringatan otomatis untuk maag/GERD, diabetes, hipertensi, kolesterol, dan asam urat. Menu estimasi selalu diberi label *Estimasi* dan tidak pernah dinyatakan aman.
- **Pilihkan aku**: satu ketukan di beranda untuk satu rekomendasi menu terdekat, lengkap dengan alasannya. Bisa dicatat ke tracker atau dibuka di peta.
- **Rekomendasi & Lokamakan**: cari menu sesuai budget, jarak, dan profil medis; jelajahi warung sekitar.
- **Tanggal Tua**: rencana makan 1–14 hari dari warung sekitar dan resep masak kos sesuai sisa uang.
- **Tracker & laporan mingguan**: catat makan (menu, teks bebas, atau scan), pantau kalori, protein, dan pengeluaran.
- **Digital wellbeing**: check-in suasana hati dan stres, skor wellbeing mingguan, halaman *Tenang* dengan latihan napas, serta kartu bantuan krisis berisi layanan resmi bila percakapan menunjukkan tanda bahaya.
- **Asisten AI**: tanya rekomendasi dengan bahasa santai.
- **PWA**: bisa dipasang ke layar utama, ada halaman offline, dan notifikasi pengingat makan (Web Push). Service worker hanya menyimpan aset statis; data API dan halaman tidak pernah di-cache supaya rekomendasi medis tidak basi.
- **Akses tamu**: coba tanpa daftar dengan profil contoh (maag/GERD + alergi kacang). Akun tamu dihapus otomatis dalam 24 jam.

## Teknologi

Next.js 16 (App Router), React 19, Tailwind CSS v4, TypeScript, lucide-react. Ikon dan ilustrasi dibuat sendiri atau memakai lisensi terbuka; tidak ada template atau website builder.

## Menjalankan

Prasyarat: Node.js 20.9 atau lebih baru.

```bash
npm install
npm run dev     # http://localhost:3000
npm run build   # build produksi
npm run start   # jalankan hasil build
npm run lint    # ESLint
```

## Variabel lingkungan

| Variabel | Fungsi | Bawaan |
| --- | --- | --- |
| `ASUPIN_BACKEND_ORIGIN` | Origin backend yang menerima proxy `/api/v1/*` (dipakai saat build/server). | `https://asupinbe.nawf.dev` |
| `NEXT_PUBLIC_API_BASE_URL` | Base URL API yang dipakai browser. Biarkan kosong agar lewat proxy same-origin. | `/api/v1` |
| `NEXT_PUBLIC_ENABLE_SW` | Setel `1` untuk mendaftarkan service worker saat `npm run dev`. Di produksi selalu aktif. | kosong |

Contoh `.env.local` untuk backend lokal:

```bash
ASUPIN_BACKEND_ORIGIN=http://localhost:8080
```

## Deploy di Vercel

1. Impor repositori ini sebagai proyek Next.js; perintah build `npm run build`.
2. Setel `ASUPIN_BACKEND_ORIGIN` ke origin backend produksi.
3. Browser memanggil `/api/v1/*` pada domain yang sama; `next.config.ts` meneruskannya ke backend lewat *rewrite*, sehingga tidak perlu pengaturan CORS.
4. Notifikasi push butuh VAPID key di server backend. Tanpa itu, tombol notifikasi di halaman profil menampilkan "Notifikasi belum diaktifkan di server".

## Struktur singkat

```
app/            halaman (beranda, rekomendasi, tracker, laporan, tenang, asisten, profil, ...)
components/     AppShell, provider, dan komponen UI
lib/            klien API bertipe, tipe, dan pemformat
public/         service worker (sw.js) dan ikon PWA
```

## Catatan keselamatan

Informasi gizi dan Medical Guard bukan pengganti saran dokter atau ahli gizi. Bila kamu merasa tidak aman atau butuh bicara dengan seseorang, hubungi layanan kesehatan jiwa resmi (telepon 119 lalu tekan 8) atau 112 untuk keadaan darurat.
