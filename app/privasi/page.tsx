import type { Metadata } from "next";
import { CONTACT_EMAIL, LegalPage, type LegalSection } from "@/components/legal/LegalPage";

export const metadata: Metadata = {
  title: "Kebijakan Privasi — Asupin",
  description: "Data apa yang Asupin kumpulkan, untuk apa dipakai, dan cara menghapusnya.",
};

const SECTIONS: LegalSection[] = [
  {
    title: "Siapa kami",
    body: (
      <p>
        Asupin adalah aplikasi web yang membantu mahasiswa memilih makanan yang aman, hemat, dan sesuai kondisi
        tubuh. Aplikasi ini dibuat oleh tim Asupin untuk TECHCOMFEST 2027. Kontak kami: {CONTACT_EMAIL}.
      </p>
    ),
  },
  {
    title: "Data yang kami kumpulkan",
    body: (
      <ul>
        <li>
          <strong>Akun.</strong> Nama atau panggilan, email, dan kata sandi. Kata sandi disimpan dalam bentuk hash,
          bukan teks asli. Jika kamu masuk dengan Google, kami menerima nama, email, dan ID akun Google. Kami tidak
          pernah menerima kata sandi Google-mu.
        </li>
        <li>
          <strong>Profil gizi dan kesehatan yang kamu isi.</strong> Tanggal lahir, jenis kelamin, tinggi, berat,
          tingkat aktivitas, tujuan, kondisi kesehatan, alergi, dan makanan yang kamu hindari. Ini termasuk data
          pribadi yang sensitif. Kami memakainya hanya untuk menghitung kebutuhan gizi dan menjalankan Medical Guard.
        </li>
        <li>
          <strong>Aktivitas di aplikasi.</strong> Catatan makan, check-in mood, rekaman lari (termasuk jalur GPS saat
          kamu merekam), dan percakapan dengan asisten. Catatan mood hanya terlihat olehmu.
        </li>
        <li>
          <strong>Foto makanan.</strong> Foto yang kamu unggah ke Scan Makanan. Data lokasi dan metadata kamera di foto
          dihapus otomatis. Foto dikenali oleh server kami sendiri dan disimpan untuk riwayat scan-mu.
        </li>
        <li>
          <strong>Lokasi.</strong> Dipakai untuk mencari warung di sekitarmu. Browser akan meminta izin dulu. Kamu
          boleh menolaknya dan memilih lokasi sendiri.
        </li>
        <li>
          <strong>Data teknis.</strong> Catatan server standar, misalnya waktu dan alamat permintaan, untuk menjaga
          layanan tetap aman dan stabil.
        </li>
      </ul>
    ),
  },
  {
    title: "Untuk apa data dipakai",
    body: (
      <p>
        Untuk memilihkan menu sesuai budget dan kondisimu, menyaring menu yang berisiko, menghitung gizi, menyusun
        rencana makan, membuat laporan mingguan, dan menampilkan pengingat jika kamu mengaktifkannya. Kami tidak
        menjual datamu dan tidak memakainya untuk iklan.
      </p>
    ),
  },
  {
    title: "Pihak ketiga",
    body: (
      <ul>
        <li>
          <strong>Google</strong>, hanya jika kamu memilih masuk dengan Google.
        </li>
        <li>
          <strong>Penyedia model bahasa.</strong> Pesan yang kamu tulis ke asisten dikirim ke penyedia model bahasa
          pihak ketiga supaya bisa dijawab. Jangan menulis hal yang tidak ingin kamu bagikan.
        </li>
        <li>
          <strong>Sumber data warung dan peta</strong> (Google Maps, OpenStreetMap, GrabFood, dan Tabel Komposisi
          Pangan Indonesia). Ini data tentang tempat makan dan makanan, bukan data tentang kamu. Peta dimuat dari
          penyedia peta sehingga alamat IP-mu terlihat oleh mereka.
        </li>
      </ul>
    ),
  },
  {
    title: "Akun tamu",
    body: <p>Akun tamu dan seluruh datanya dihapus otomatis setelah 24 jam.</p>,
  },
  {
    title: "Menghapus data dan hak-hakmu",
    body: (
      <>
        <p>
          Kamu bisa melihat dan mengubah profilmu kapan saja di halaman Profil. Tombol <strong>Hapus akun</strong> di
          halaman yang sama menghapus akun dan seluruh datanya secara permanen, termasuk gambar scan yang tersimpan.
          Untuk menarik izin lokasi, ubah pengaturan situs di browsermu.
        </p>
        <p>
          Hak-hak ini mengikuti Undang-Undang Pelindungan Data Pribadi (UU No. 27 Tahun 2022). Jika ada yang tidak bisa
          kamu lakukan sendiri, kirim email ke {CONTACT_EMAIL}.
        </p>
      </>
    ),
  },
  {
    title: "Keamanan",
    body: (
      <p>
        Koneksi ke Asupin memakai HTTPS dan akses ke panel admin dibatasi. Tidak ada sistem yang sepenuhnya bebas
        risiko, jadi pakai kata sandi yang unik dan jangan membagikannya.
      </p>
    ),
  },
  {
    title: "Untuk siapa Asupin",
    body: <p>Asupin ditujukan untuk mahasiswa dan orang dewasa.</p>,
  },
  {
    title: "Perubahan kebijakan",
    body: <p>Jika kebijakan ini berubah, tanggal pembaruan di atas ikut berubah.</p>,
  },
];

export default function PrivasiPage() {
  return (
    <LegalPage
      title="Kebijakan Privasi"
      updated="17 Desember 2026"
      intro="Singkatnya: kami hanya mengumpulkan data yang dibutuhkan agar Asupin bekerja, tidak menjualnya, dan kamu bisa menghapus semuanya sendiri."
      sections={SECTIONS}
      other={{ href: "/syarat", label: "Syarat Penggunaan" }}
    />
  );
}
