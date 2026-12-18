# Asupin

**Makan aman, hemat, dan tenang.** Asupin membantu mahasiswa memilih makanan yang terjangkau, cukup gizi, dan aman untuk kondisi medisnya (maag/GERD, alergi, diabetes, hipertensi, dan lainnya), lalu menjaga kebiasaan itu lewat catatan makan, aktivitas, dan pemantauan suasana hati.

Dibuat untuk **TECHCOMFEST 2027, kategori Web App**, sub-tema *Smart Lifestyle & Digital Wellbeing*, mendukung **SDG 3** (kehidupan sehat dan sejahtera).

| | |
|---|---|
| Aplikasi (hosted) | https://asupin.nawf.dev |
| API (dev) | https://asupinbe.nawf.dev/api/v1 |
| Video demo | _tautan Google Drive diisi tim_ |

Coba tanpa daftar: tombol **Coba sekarang** di beranda membuat akun tamu dengan profil contoh (maag/GERD + alergi kacang). Akun tamu dihapus otomatis dalam 24 jam.

## Struktur monorepo

```
asupin/
├── backend/    Rust (Axum, SQLx, PostgreSQL + PostGIS): REST API, Medical Guard, solver, detektor makanan
├── frontend/   Next.js 16 (App Router), React 19, Tailwind CSS v4: web app dan PWA
└── .github/    CI untuk backend dan frontend
```

Riwayat commit kedua repo asal (`asupin-be` dan `Asupin-NextJS`) dibawa utuh dengan `git subtree`, sehingga kontribusi tiap anggota tim tetap tercatat.

## Fitur utama

- **Medical Guard**: aturan deterministik, bukan tebakan AI. Alergi selalu dikecualikan; peringatan otomatis untuk maag/GERD, diabetes, hipertensi, kolesterol, dan asam urat. Menu estimasi selalu berlabel *Estimasi* dan tidak pernah dinyatakan aman.
- **Pilihkan aku**: satu ketukan menghasilkan satu menu warung terdekat yang pas budget, lengkap dengan alasannya.
- **LokaMakan dan Rekomendasi Menu**: jelajah warung sekitar (PostGIS) dan dapatkan menu berperingkat sesuai budget, gizi, jarak, dan kondisi medis.
- **Quick Food Scan**: foto makanan, dikenali oleh model SigLIP2 (388 label termasuk masakan Indonesia dari TKPI), lalu pengguna **selalu** mengonfirmasi hasilnya. Porsi hanyalah perkiraan.
- **Mode Tanggal Tua**: rencana makan 1–14 hari dengan solver optimasi (ILP) dari warung sekitar dan resep masak kos.
- **Tracker dan laporan mingguan**: kalori, protein, pengeluaran, waktu makan dan jenis makanan (makanan berat atau camilan).
- **Aktivitas dan lari**: rekam GPS, buat rute pada jalur nyata (jalan kaki atau sepeda), panduan rute langsung, dan kartu bagikan.
- **Digital wellbeing**: check-in suasana hati dan stres, skor mingguan, latihan napas, dan kartu bantuan krisis yang hanya berisi layanan resmi (Healing119.id / 119 ext 8 / 112).
- **Asisten AI**: hanya memilih dari kandidat yang sudah lolos Medical Guard; tidak bisa menambah menu atau mengubah gizi dan harga.
- **PWA** dengan notifikasi pengingat makan, **login Google**, dan panel admin.

## Prinsip keselamatan

- Estimasi tidak pernah ditampilkan sebagai aman.
- Pesan krisis hanya merujuk layanan resmi.
- Hasil scan selalu menunggu konfirmasi pengguna.
- Data lokasi dan EXIF foto dibuang; akun dapat dihapus beserta seluruh datanya.
- Sumber data: Kemenkes TKPI, OpenStreetMap, Google Maps (lewat API katalog eksternal).

## Menjalankan secara lokal

Prasyarat: Rust stable, Node.js 20.9+, PostgreSQL 16 dengan PostGIS.

```bash
# 1. Backend
cd backend
cp .env.example .env            # isi JWT_SECRET (min. 32 karakter) dan DATABASE_URL
docker compose up -d postgres   # atau pakai PostgreSQL + PostGIS sendiri
cargo run -p seeder             # migrasi dan data demo
cargo run -p api                # http://localhost:8080

# 2. Frontend (terminal lain)
cd frontend
npm install
ASUPIN_BACKEND_ORIGIN=http://localhost:8080 npm run dev   # http://localhost:3000
```

Panduan rinci: [`backend/README.md`](backend/README.md), [`backend/deploy/README.md`](backend/deploy/README.md), [`frontend/README.md`](frontend/README.md). Kontrak API: [`backend/docs/openapi.json`](backend/docs/openapi.json).

## Pengujian

```bash
cd backend && cargo test --workspace                # butuh DATABASE_URL ke PostgreSQL + PostGIS
cd frontend && npx tsc --noEmit && npm run lint
```

## Catatan data

Sebagian menu warung adalah **estimasi** dari jenis warung (ditandai `is_estimate`), bukan menu terverifikasi. Pengguna selalu diminta memastikan bahan dan alergi langsung ke penjual.

## Aset dan lisensi

Ikon dan ilustrasi dibuat sendiri atau memakai lisensi terbuka; foto latar dari Pexels (kredit di `frontend/public/images/CREDITS.md`). Tidak memakai template atau website builder.

## Tim

Dikembangkan oleh tim Asupin untuk TECHCOMFEST 2027.
