import type { Metadata, Viewport } from "next";
import { Geist_Mono, Plus_Jakarta_Sans } from "next/font/google";
import { AppProvider } from "@/components/providers/AppProvider";
import "./globals.css";

// Plus Jakarta Sans: open-source (OFL), designed by Tokotype in Indonesia.
const jakarta = Plus_Jakarta_Sans({
  variable: "--font-jakarta",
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
  applicationName: "Asupin",
  icons: {
    icon: [
      { url: "/icons/favicon.svg", type: "image/svg+xml" },
      { url: "/favicon.ico", sizes: "any" },
    ],
    apple: [{ url: "/icons/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
  },
  appleWebApp: {
    capable: true,
    title: "Asupin",
    statusBarStyle: "default",
  },
};

export const viewport: Viewport = {
  themeColor: "#0f2a1d",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="id"
      className={`${jakarta.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-backdrop text-ink-950">
        <AppProvider>{children}</AppProvider>
      </body>
    </html>
  );
}
