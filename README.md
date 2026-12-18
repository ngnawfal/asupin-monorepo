# Asupin

**Makan aman, hemat, dan tenang.**

Asupin membantu mahasiswa memilih makanan yang terjangkau, cukup gizi, dan aman untuk kondisi medisnya (maag/GERD, alergi, diabetes, hipertensi, dan lainnya). Kebiasaan itu dijaga lewat catatan makan, aktivitas, dan pemantauan suasana hati, dalam satu aplikasi web yang bisa dipasang seperti aplikasi.

Dibuat untuk **TECHCOMFEST 2027, kategori Web App**, sub-tema *Smart Lifestyle & Digital Wellbeing*, mendukung **SDG 3** (kehidupan sehat dan sejahtera).

| | |
|---|---|
| Aplikasi (hosted) | https://asupin.nawf.dev |
| API | https://asupinbe.nawf.dev/api/v1 |
| Video demo | https://drive.google.com/drive/folders/1wev_P0f8JicT6cJttY2dBp_v4k3tGmrZ |

**Coba tanpa daftar:** tombol **Coba sekarang** di beranda membuat akun tamu dengan profil contoh (maag/GERD + alergi kacang). Akun tamu dihapus otomatis dalam 24 jam.

## Daftar isi

1. [Masalah yang diselesaikan](#masalah-yang-diselesaikan)
2. [Fitur](#fitur)
3. [Arsitektur sistem](#arsitektur-sistem)
4. [Backend](#backend)
5. [Frontend](#frontend)
6. [Alur data utama](#alur-data-utama)
7. [Keselamatan, privasi, dan batasan](#keselamatan-privasi-dan-batasan)
8. [Menjalankan secara lokal](#menjalankan-secara-lokal)
9. [Pengujian dan CI](#pengujian-dan-ci)
10. [Struktur repositori](#struktur-repositori)
11. [Sumber data, aset, dan lisensi](#sumber-data-aset-dan-lisensi)

## Masalah yang diselesaikan

Mahasiswa perantau sering makan tidak teratur karena uang terbatas, terutama menjelang akhir bulan. Yang punya maag, alergi, atau diabetes menghadapi risiko tambahan: menu murah di sekitar kampus tidak pernah dicek terhadap kondisinya, dan informasinya tersebar. Stres, kurang tidur, dan pola makan yang kacau saling memperburuk.

Asupin menjawab tiga hal sekaligus:

- **Aman:** setiap menu dicek aturan medis yang deterministik sebelum sampai ke pengguna.
- **Hemat:** rekomendasi dibatasi budget, dan Mode Tanggal Tua menyusun rencana beberapa hari dengan optimasi.
- **Tenang:** suasana hati, stres, aktivitas, dan makan dihubungkan dalam satu skor mingguan, dengan bantuan krisis yang hanya merujuk layanan resmi.

## Fitur

### Makan
- **Medical Guard**: aturan berbasis tabel, bukan tebakan AI. Alergi selalu mengecualikan menu. Peringatan otomatis untuk maag/GERD, diabetes, hipertensi, kolesterol, dan asam urat. Pengguna bisa menambah makanan yang ingin dihindari. Menu estimasi selalu berlabel *Estimasi* dan tidak pernah dinyatakan aman.
- **Pilihkan aku**: satu ketukan di beranda menghasilkan satu menu warung terdekat yang pas budget, lengkap dengan alasannya (gizi, jarak, sisa budget, jam buka).
- **LokaMakan**: jelajah warung sekitar (cari, filter harga, radius, kategori) dengan detail warung dan menu.
- **Rekomendasi Menu**: daftar menu berperingkat untuk satu kali makan: *Sesuai budget* (pengguna menentukan budget) atau *Sisa budget hari ini* (otomatis dari profil).
- **Quick Food Scan**: foto makanan dikenali model SigLIP2 (388 label termasuk masakan Indonesia dari TKPI). Ada tiga alternatif jika tebakan salah ("Bukan ini?") dan pencarian manual. Hasil **selalu** menunggu konfirmasi pengguna.
- **Mode Tanggal Tua**: rencana makan 1 sampai 14 hari dari warung sekitar dan 47 resep masak kos (sebagian butuh rice cooker). Variasi menu diutamakan sebelum kalori dilonggarkan, dan batas yang dilonggarkan ditampilkan.
- **Catatan makan (tracker)**: catat dari menu, teks bebas, scan, atau manual. Waktu makan (sarapan, siang, malam) dan jenis makanan (makanan berat atau camilan) dipilih otomatis dan bisa diubah manual.
- **Laporan mingguan**: kalori, protein, pengeluaran, skor konsistensi, dan saran.
- **Edukasi gizi**: tips yang disesuaikan kondisi medis dan tujuan, dengan bookmark.

### Gerak
- **Aktivitas dan lari**: rekam GPS (jarak, pace, split per km, elevasi, kalori), catat manual untuk olahraga indoor, dan simpan riwayat. Rekaman yang belum tersimpan dipulihkan jika halaman tertutup.
- **Pembuat rute**: tentukan titik di peta, rute dipasang ke jalan atau jalur nyata (OSRM), lalu ikuti dengan panduan arah langsung.
- **Surplus ke lari**: jika asupan melebihi target, aplikasi menawarkan olahraga yang pas dan menghitung kalori bersih.
- **Kartu bagikan**: kartu progres (9:16, 4:5, 1:1) dengan latar foto alam, QR code, dan pilihan maskot Panda.

### Tenang
- **Check-in suasana hati dan stres**, skor *wellbeing* mingguan yang menggabungkan keteraturan makan, gizi, budget, dan mood, serta pengamatan berbasis aturan ("cenderung", tidak pernah menyatakan sebab).
- **Latihan napas** dan **kartu bantuan krisis** yang hanya berisi Healing119.id, 119 ext 8, dan 112.
- **Panda**: maskot 3D interaktif yang bereaksi pada kondisi pengguna.
- **Asisten AI**: obrolan santai yang hanya memilih dari kandidat yang sudah lolos Medical Guard. Tidak bisa menambah menu atau mengubah gizi dan harga.

### Platform
- **PWA** (bisa dipasang, halaman offline) dan notifikasi pengingat makan (Web Push).
- **Login** email dan kata sandi, **Google**, atau **tamu**.
- **Panel admin**: ringkasan sistem, pengguna, warung dan menu, aturan Medical Guard, tips, log audit, notifikasi massal, dan pembaruan server.

## Arsitektur sistem

```mermaid
flowchart LR
    User([Pengguna / browser / PWA]) -->|HTTPS| FE
    subgraph Hosted
      FE["Frontend<br/>Next.js 16"]
      API["API<br/>Rust · Axum"]
      DB[(PostgreSQL<br/>+ PostGIS)]
      DET["Detektor makanan<br/>SigLIP2 ONNX (Python)"]
    end
    FE -->|"rewrite /api/v1/*"| API
    API --> DB
    API -->|"POST /detect"| DET
    API -.->|opsional| LLM[LLM API]
    API -.-> OSM[OpenStreetMap · Overpass]
    API -.-> CAT["API katalog eksternal<br/>grab.nawf.dev"]
    API -.-> OSRM[OSRM · FOSSGIS]
    FE -.-> GSI[Google Sign-In]
```

- **Satu origin untuk browser.** Frontend meneruskan `/api/v1/*` ke backend lewat *rewrite* Next.js, jadi tidak ada CORS dan token tidak lintas domain.
- **Logika murni dipisah dari I/O.** Semua keputusan penting (Medical Guard, skor, solver, wellbeing) ada di crate `domain` yang tidak menyentuh database atau jaringan, sehingga mudah dites dan deterministik.
- **Layanan eksternal bersifat opsional.** Jika LLM, detektor, OSRM, atau katalog eksternal gagal, fitur utama tetap jalan dengan fallback (rekomendasi biasa, garis lurus untuk rute, dan seterusnya).

## Backend

Folder [`backend/`](backend/). Rust (Axum, SQLx), PostgreSQL 16 + PostGIS 3. Dokumentasi rinci: [`backend/README.md`](backend/README.md).

### Workspace Cargo

| Crate | Isi |
|---|---|
| `crates/domain` | Logika murni: nutrisi (BMR/TDEE/makro), Medical Guard, skor rekomendasi, solver Mode Tanggal Tua, wellbeing, deteksi krisis, aktivitas (MET, pace, split), laporan mingguan, klasifikasi warung. |
| `crates/db` | Repository SQLx (kueri runtime) dan akses PostGIS. |
| `crates/vision` | Pra/pasca-proses gambar, estimasi porsi, sanitasi gambar (EXIF dibuang), klien detektor HTTP atau ONNX. |
| `crates/api` | Aplikasi Axum: rute, auth (JWT, Google), envelope error, OpenAPI (utoipa), rate limit, lapisan LLM, push, panel admin. |
| `tools/seeder` | Migrasi dan data awal (warung, menu, resep, tips). |
| `tools/importer` | Impor warung massal dari OSM atau CSV. |
| `tools/food-detector` | Sidecar Python SigLIP2 (zero-shot) dan skrip pembangun kosakata, evaluasi, dan penyetelan. |
| `migrations/` | Skema, data referensi Medical Guard, dan perubahan bertahap. |

### Medical Guard

Aturan disimpan di tabel dan dievaluasi oleh `domain::medical`:

1. Pengguna punya satu set kondisi/alergi serta makanan yang ingin dihindari.
2. Setiap menu membawa tag (bahan, cara masak, rasa). Aturan yang cocok menghasilkan aksi: **sembunyikan** (alergi), **turunkan peringkat** (misalnya pedas untuk maag), atau **peringatan**.
3. Menu tanpa data bahan atau hasil estimasi dilaporkan `medical_safe: null`, artinya belum terverifikasi. Tidak pernah dianggap aman.
4. Admin bisa mengaktifkan atau menonaktifkan aturan lewat panel. Pengguna bisa mematikan Medical Guard sementara dari halaman rekomendasi.

### Rekomendasi

`POST /recommendations/search` bekerja bertahap:

1. Cari menu dalam radius (PostGIS) yang melebar bila hasil kurang (1,5 km lalu 3 km lalu 5 km).
2. Buang yang melewati budget, lalu saring dengan Medical Guard.
3. Beri skor `0,40 gizi + 0,25 budget + 0,20 jarak + 0,15 preferensi`, dengan penalti kecil untuk menu estimasi.
4. Pilih hasil yang beragam (tidak semua dari satu warung), lalu tulis alasan dari faktor sebenarnya (bukan karangan).
5. Jika kosong: resep masak kos atau info `min_budget_needed_idr`.

### Mode Tanggal Tua

`domain::survival` memodelkan rencana sebagai **ILP 0/1** (`good_lp` + `microlp`): tepat satu pilihan (menu warung atau resep) untuk tiap hari dan waktu makan. Kendala: total belanja di bawah budget, lantai kalori `max(0,8 x TDEE, BMR)` dan protein `0,8 g x berat badan`. Tujuan: skor gizi setinggi mungkin, dengan selisih harga kecil sebagai penentu. Variasi diutamakan lewat tangga: tiap menu maksimal sekali, lalu dua kali, tiga kali, baru tanpa batas. Tiap tingkat dicoba pada lantai kalori yang makin longgar. Batas yang dilonggarkan dilaporkan ke pengguna.

### Quick Food Scan

```mermaid
sequenceDiagram
    participant U as Pengguna
    participant A as API
    participant D as Detektor (SigLIP2)
    U->>A: unggah foto
    A->>A: validasi, buang EXIF, ubah ukuran
    A->>D: POST /detect
    D-->>A: label + skor (top-N)
    A->>A: porsi, gizi (TKPI), peringatan Medical Guard
    A-->>U: hasil + alternatif, needs_confirmation = true
    U->>A: koreksi / konfirmasi
    A->>A: simpan ke catatan makan
```

Model mencocokkan foto dengan embedding teks untuk 388 label (43 dasar, 166 masakan terkurasi, dan hidangan/bahan TKPI). Hidangan yang mirip masih bisa tertukar, karena itu hasil selalu butuh konfirmasi dan ada alternatif serta pencarian manual (`GET /foods/search`). Foto scan disimpan paling lama 90 hari, kecuali pengguna setuju dipakai untuk pelatihan.

### Cakupan data warung

| | Terverifikasi (`is_estimate: false`) | Estimasi (`is_estimate: true`) |
|---|---|---|
| Asal | Diisi dan dicek tim | Ditemukan otomatis (OSM) atau impor CSV |
| Menu dan harga | Nyata | Draf per jenis warung, harga batas atas wajar |
| `medical_safe` | `true` / `false` | `false` bila melanggar aturan, selain itu `null` |
| Alergi | Disaring Medical Guard | Disaring, plus peringatan agar pengguna memastikan ke penjual |

Jika pengguna mencari di area yang datanya sedikit, backend mengambil tempat makan sekitar (OSM dan katalog eksternal), menyimpannya sebagai warung belum terverifikasi, dan membuat draf menu dari tabel gizi sesuai jenis warung. Satu area hanya diambil sekali per 30 hari.

### Endpoint

Semua di bawah `/api/v1`, total 81 operasi (kontrak lengkap di [`backend/docs/openapi.json`](backend/docs/openapi.json), contoh respons di [`backend/docs/API.md`](backend/docs/API.md)).

| Grup | Isi |
|---|---|
| `auth` | register satu langkah, login, Google, tamu, refresh (rotasi), logout |
| `meta` | opsi pendaftaran dan opsi medis (publik) |
| `profile`, `account` | profil, kondisi medis, nutri-setup, pengingat, hapus akun beserta semua data |
| `dashboard`, `reports` | ringkasan beranda, laporan mingguan |
| `lokamakan`, `recommendations` | warung terdekat, detail warung dan menu, pencarian dan rekomendasi hari ini |
| `tracker` | catatan makan (buat, daftar, ubah, hapus) |
| `planner` | Mode Tanggal Tua |
| `ai` | chat, riwayat dan memori chat, catat dari teks, scan foto, konfirmasi scan, cari makanan |
| `activity` | sesi aktivitas, rute tersimpan, pemasangan rute ke jalan, rekomendasi olahraga |
| `wellbeing` | check-in mood dan stres |
| `education` | tips dan bookmark |
| `push` | langganan Web Push, kunci VAPID publik |
| `admin` | ringkasan, pengguna, warung, menu, aturan, tips, audit, notifikasi massal, deploy |

Konvensi: JSON `snake_case`, uang integer rupiah (`*_idr`), ID UUID. Sukses `{ "status": "success", "data": ... }`, galat `{ "status": "error", "error": { "code", "message" } }`. Access token 15 menit, refresh token 30 hari dan dirotasi. Rate limit: auth 10 per menit per IP, rekomendasi 30 per menit, AI 30 per jam, scan 20 per jam per pengguna.

### Basis data

PostgreSQL dengan ekstensi `postgis` dan `pg_trgm`. Migrasi di [`backend/migrations/`](backend/migrations/) berjalan otomatis saat API start. Tabel utama: `users` dan `nutri_profiles`, `vendors`, `menus` dengan `menu_components`, `food_items` (TKPI) dengan tag, `recipes`, `food_logs`, `food_scans`, `survival_plans`, `activity_sessions` dan `activity_routes`, `mood_checkins`, `ai_chat_messages` dan `ai_user_memory`, `guard_rules`, `medical_conditions`, `allergens`, `user_avoid_foods`, `tips`, `meal_reminders`, `push_subscriptions`, `refresh_tokens`, `admin_audit`.

## Frontend

Folder [`frontend/`](frontend/). Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS v4. Dokumentasi rinci: [`frontend/README.md`](frontend/README.md).

### Teknologi

| Kebutuhan | Pustaka |
|---|---|
| Kerangka | Next.js 16 (cache components, partial prefetching), React 19 |
| Gaya | Tailwind CSS v4, font Plus Jakarta Sans, desain "Soft Future" (hijau dan putih) |
| Animasi | GSAP + ScrollTrigger, Lenis (scroll halus) pada landing page |
| Peta | Leaflet dengan tile OpenStreetMap |
| 3D | three.js untuk maskot Panda (rig, bulu, pegas buatan sendiri di `components/ui/panda`) |
| Ikon | lucide-react dan ikon logo buatan sendiri |
| QR | `qrcode` (kartu bagikan) |

### Halaman

| Rute | Fungsi |
|---|---|
| `/` | Landing page: hero, fitur (kartu bertumpuk saat di-scroll), cara kerja, Medical Guard interaktif, keamanan, FAQ |
| `/register`, `/login`, `/onboarding` | Daftar (email atau Google), masuk, dan pengisian profil bertahap ("Langkah N dari 4") |
| `/beranda` | Ringkasan hari ini, Pilihkan aku, jadwal makan, kalori dan makro |
| `/lokamakan` | Jelajah warung sekitar |
| `/rekomendasi` | Menu berperingkat (sesuai budget atau sisa budget hari ini) |
| `/tracker` | Buku makan harian dengan filter waktu makan dan jenis makanan |
| `/scan-makanan` | Scan foto, koreksi, konfirmasi |
| `/tanggal-tua` | Rencana makan hemat beberapa hari, resep |
| `/aktivitas` | Rekam, rute, catat manual, riwayat, kartu bagikan |
| `/laporan` | Laporan mingguan |
| `/kondisi`, `/tenang` | Kondisi dan Panda, wellbeing dan latihan napas |
| `/asisten` | Asisten AI |
| `/edukasi` | Tips gizi |
| `/profil` | Profil, Medical Guard, budget, pengingat, keamanan akun |
| `/share` | Halaman tujuan tautan kartu bagikan |
| `/privasi`, `/syarat` | Kebijakan privasi dan syarat penggunaan |
| `/admin/*` | Panel admin (khusus peran admin) |

### Cara kerja inti

- **Klien API bertipe** di `lib/api.ts`: satu tempat untuk semua pemanggilan, tipe respons di `lib/types.ts`, penanganan galat dan penyegaran token otomatis.
- **Sesi:** access dan refresh token disimpan di `localStorage`, ditambah cookie penanda tanpa rahasia. Jika pengguna menghapus cookie, sesi dianggap berakhir.
- **Lokasi:** GPS nyata lebih dulu; jika belum aktif, UI menyatakan "GPS belum aktif" dan tidak diam-diam memakai lokasi bawaan.
- **Service worker** (`public/sw.js`) hanya menyimpan aset statis. Respons API dan HTML tidak pernah di-cache supaya rekomendasi medis tidak basi.
- **Gerak:** setiap efek GSAP berada dalam `prefers-reduced-motion: no-preference`; pengguna yang mematikan animasi mendapat keadaan akhir tanpa gerakan.
- **Kartu bagikan** dirender di canvas (`lib/shareCard.ts`) dan dapat diunduh atau dibagikan.
- **Panel admin** memakai layout dan komponen terpisah (`components/admin`).

## Alur data utama

```mermaid
flowchart TD
    A[Daftar / tamu] --> B[Profil: tubuh, tujuan, budget]
    B --> C[Kebutuhan kalori dan makro dihitung]
    B --> D[Kondisi medis dan alergi]
    C & D --> E{Pilihkan aku / Rekomendasi}
    E --> F[Warung terdekat · PostGIS]
    F --> G[Saring budget]
    G --> H[Medical Guard]
    H --> I[Skor dan variasi]
    I --> J[Menu + alasan]
    J --> K[Catat makan]
    L[Scan foto] -->|konfirmasi pengguna| K
    K --> M[Dashboard dan laporan mingguan]
    N[Aktivitas dan mood] --> M
    M --> O[Skor wellbeing dan saran]
```

## Keselamatan, privasi, dan batasan

- Estimasi tidak pernah ditampilkan sebagai aman (ikon peringatan).
- Pesan krisis hanya merujuk layanan resmi: Healing119.id, 119 ext 8, dan 112.
- Hasil scan selalu menunggu konfirmasi pengguna; porsi dari foto 2D hanyalah perkiraan.
- Asisten AI tidak dapat menambah menu atau mengubah gizi dan harga. Jika LLM gagal, rekomendasi biasa tetap dikembalikan.
- Data lokasi dan EXIF foto dibuang. Akun dapat dihapus beserta seluruh datanya (`DELETE /account`).
- Kata sandi di-hash, JWT berumur pendek dengan rotasi refresh token, dan rate limit di titik sensitif.
- Informasi gizi dan medis bukan pengganti saran dokter atau ahli gizi.
- **Batasan jujur:** sebagian menu warung adalah **estimasi** dari jenis warung (`is_estimate`), bukan menu terverifikasi. Akurasi scan untuk hidangan yang tampak mirip belum sempurna. Rate limiter berjalan di memori satu proses, jadi perlu Redis bila API dijalankan lebih dari satu instance.

## Menjalankan secara lokal

Prasyarat: Rust stable, Node.js 20.9+, PostgreSQL 16 dengan PostGIS (atau Docker).

```bash
# 1. Backend
cd backend
cp .env.example .env            # isi JWT_SECRET (min. 32 karakter) dan DATABASE_URL
docker compose up -d            # PostgreSQL + PostGIS (dan MinIO opsional)
cargo run -p seeder             # migrasi dan data awal
cargo run -p api                # http://localhost:8080

# 2. Frontend (terminal lain)
cd frontend
npm install
ASUPIN_BACKEND_ORIGIN=http://localhost:8080 npm run dev   # http://localhost:3000
```

Opsional di `backend/.env`:

| Variabel | Fungsi |
|---|---|
| `GUEST_ENABLED=true` | Aktifkan akun tamu (tombol "Coba sekarang") |
| `DETECTOR=http`, `DETECTOR_URL` | Aktifkan Quick Food Scan dengan sidecar `tools/food-detector` |
| `LLM_ENABLED`, `LLM_API_KEY`, `LLM_BASE_URL`, `LLM_MODEL` | Asisten AI |
| `GOOGLE_CLIENT_IDS` (BE) dan `NEXT_PUBLIC_GOOGLE_CLIENT_ID` (FE) | Login Google |
| `VAPID_PRIVATE_KEY` | Notifikasi push (buat dengan `cargo run -p api --bin vapid_keygen`) |
| `AREA_SYNC_ENABLED=true` | Penemuan warung otomatis di area baru |

Jangan pernah memasukkan rahasia (kunci API, token, kata sandi) ke repositori ini. Panduan produksi: [`backend/deploy/README.md`](backend/deploy/README.md).

## Pengujian dan CI

```bash
cd backend
cargo fmt --all --check
cargo clippy --workspace --all-targets -- -D warnings
DATABASE_URL=postgres://user:pass@localhost:5432/postgres cargo test --workspace

cd ../frontend
npx tsc --noEmit && npm run lint && npm run build
```

- Tes `domain` dan `vision` adalah unit test murni.
- Tes HTTP di `backend/crates/api/tests/api.rs` memakai `#[sqlx::test]` (database sementara dengan PostGIS per tes). Detektor dan LLM dimock.
- GitHub Actions: `backend-ci` (fmt, clippy, test dengan service PostGIS, ekspor OpenAPI) dan `frontend-ci` (tsc, lint, build).

## Struktur repositori

```
asupin/
├── backend/
│   ├── crates/{domain,db,vision,api}/   inti Rust
│   ├── tools/{seeder,importer,food-detector}/
│   ├── migrations/                      skema dan data referensi
│   ├── seed/                            CSV data awal
│   ├── docs/                            OpenAPI, API.md, dokumen PDF
│   └── deploy/                          unit systemd, skrip setup, updater
├── frontend/
│   ├── app/                             halaman (App Router)
│   ├── components/                      layout, ds (design system), ui, landing, activity, admin
│   ├── lib/                             klien API, tipe, pemformat, kartu bagikan, panduan rute
│   └── public/                          ikon, gambar, service worker, render Panda
└── .github/workflows/                   CI backend dan frontend
```

Riwayat commit kedua repo asal (`asupin-be` dan `Asupin-NextJS`) dibawa utuh dengan `git subtree`, sehingga kontribusi tiap anggota tim tetap tercatat.

## Sumber data, aset, dan lisensi

- **Gizi:** Tabel Komposisi Pangan Indonesia (TKPI), Kemenkes.
- **Peta dan tempat:** OpenStreetMap (atribusi ditampilkan), katalog tempat makan melalui API eksternal sendiri.
- **Layanan krisis:** Healing119.id dan 119 ext 8 (Kemenkes), 112.
- **Aset:** ikon, logo, dan ilustrasi dibuat sendiri; maskot Panda dirender sendiri; foto latar dari Pexels (kredit di [`frontend/public/images/CREDITS.md`](frontend/public/images/CREDITS.md)); font Plus Jakarta Sans (OFL). Tidak memakai template atau website builder.
- **Data demo** berisi nilai sintetis atau estimasi untuk pengembangan dan harus ditinjau ahli gizi sebelum dipakai pengguna sungguhan.

## Tim

Dikembangkan oleh tim Asupin untuk TECHCOMFEST 2027.
