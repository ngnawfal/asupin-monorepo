import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { AppProvider } from "@/components/providers/AppProvider";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Asupin — Rekomendasi Makanan Sehat & Hemat untuk Mahasiswa",
  description:
    "Budget + lokasi + riwayat penyakit → menu terdekat yang terjangkau dan aman dengan Medical Guard.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="id"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-[#f4faf7] text-[#0f291e]">
        <AppProvider>{children}</AppProvider>
      </body>
    </html>
  );
}
