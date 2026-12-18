import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Asupin",
    short_name: "Asupin",
    description:
      "Rekomendasi makan sehat dan hemat untuk mahasiswa, aman untuk kondisi medismu.",
    start_url: "/beranda",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    theme_color: "#0f2a1d",
    background_color: "#f2f5f3",
    lang: "id",
    categories: ["health", "food", "lifestyle"],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      {
        src: "/icons/icon-maskable-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
      { src: "/icons/icon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" },
    ],
  };
}
