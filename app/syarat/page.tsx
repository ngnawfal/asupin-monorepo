import type { Metadata } from "next";
import { CONTACT_EMAIL, LegalPage, type LegalSection } from "@/components/legal/LegalPage";

export const metadata: Metadata = {
  title: "Syarat Penggunaan — Asupin",
  description: "Aturan memakai Asupin dan batas yang perlu kamu tahu.",
};

const SECTIONS: LegalSection[] = [
  {
    title: "Menerima syarat",
    body: <p>Dengan memakai Asupin, kamu setuju dengan syarat ini dan Kebijakan Privasi kami. Jika tidak setuju, mohon jangan memakai Asupin.</p>,
  },
  {
    title: "Yang Asupin lakukan, dan yang bukan",
    body: (
      <ul>
        <li>Asupin memberi informasi gizi dan rekomendasi makan yang bersifat umum.</li>
        <li>
          Asupin bukan layanan medis dan tidak menggantikan dokter atau ahli gizi. Untuk diagnosis, diet khusus, atau
          kondisi serius, konsultasikan ke tenaga kesehatan.
        </li>
        <li>
          Gizi dari foto atau teks adalah perkiraan. Menu yang gizinya diperkirakan tidak pernah ditandai aman. Cek
          bahan dan alergi langsung ke penjual.
        </li>
        <li>
          Medical Guard membantu menyaring menu berdasarkan data yang kamu isi. Hasilnya hanya sebaik data itu, jadi
          jaga profilmu tetap benar.
        </li>
      </ul>
    ),
  },
  {
    title: "Akun",
    body: (
      <ul>
        <li>Kamu bertanggung jawab atas keamanan akunmu dan atas data yang kamu masukkan.</li>
        <li>Akun tamu bersifat sementara dan dihapus otomatis setelah 24 jam.</li>
        <li>Kamu bisa menghapus akunmu kapan saja dari halaman Profil.</li>
      </ul>
    ),
  },
  {
    title: "Pemakaian yang wajar",
    body: (
      <ul>
        <li>Jangan mengganggu layanan, mencoba membobol akun orang lain, atau memakai Asupin untuk hal yang melanggar hukum.</li>
        <li>Beberapa fitur, seperti Scan Makanan, dibatasi jumlah pemakaiannya per jam agar layanan tetap adil bagi semua.</li>
      </ul>
    ),
  },
  {
    title: "Data warung dan harga",
    body: (
      <p>
        Data tempat makan, harga, jam buka, dan jarak berasal dari sumber pihak ketiga dan bisa berubah atau keliru.
        Kami berusaha menandainya dengan jelas, tetapi tidak bisa menjamin keakuratannya.
      </p>
    ),
  },
  {
    title: "Saat kamu butuh bantuan segera",
    body: (
      <p>
        Jika kamu atau orang di dekatmu dalam keadaan darurat atau merasa ingin menyakiti diri sendiri, hubungi
        Healing119.id (layanan resmi Kemenkes), telepon 119 ekstensi 8, atau 112. Asupin bukan layanan krisis.
      </p>
    ),
  },
  {
    title: "Tanpa jaminan dan batas tanggung jawab",
    body: (
      <p>
        Asupin disediakan apa adanya. Kami tidak menjamin layanan selalu tersedia atau bebas kesalahan. Sejauh
        diizinkan hukum, kami tidak bertanggung jawab atas kerugian akibat keputusan makan yang kamu ambil hanya
        berdasarkan informasi di Asupin.
      </p>
    ),
  },
  {
    title: "Perubahan dan penghentian",
    body: (
      <p>
        Kami bisa mengubah fitur atau syarat ini. Jika berubah, tanggal pembaruan di atas ikut berubah. Kami juga bisa
        menutup akun yang melanggar syarat ini.
      </p>
    ),
  },
  {
    title: "Hukum yang berlaku",
    body: <p>Syarat ini tunduk pada hukum Republik Indonesia. Pertanyaan bisa dikirim ke {CONTACT_EMAIL}.</p>,
  },
];

export default function SyaratPage() {
  return (
    <LegalPage
      title="Syarat Penggunaan"
      updated="17 Desember 2026"
      intro="Aturan sederhana supaya Asupin tetap aman dan adil dipakai. Yang terpenting: Asupin membantu memilih makan, tetapi bukan pengganti dokter."
      sections={SECTIONS}
      other={{ href: "/privasi", label: "Kebijakan Privasi" }}
    />
  );
}
