"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  BookOpen,
  Bot,
  CalendarClock,
  ChevronRight,
  Compass,
  Home,
  Leaf,
  LogOut,
  MapPin,
  Menu,
  Navigation,
  PieChart,
  Search,
  User,
  UtensilsCrossed,
  Wind,
  X,
} from "lucide-react";
import { useApp } from "@/components/providers/AppProvider";
import { LocationModal } from "@/components/ui/LocationModal";
import { formatRupiah } from "@/lib/format";

const NAV_ITEMS = [
  { href: "/", label: "Beranda", icon: Home },
  { href: "/rekomendasi", label: "Rekomendasi", icon: Search },
  { href: "/lokamakan", label: "LokaMakan", icon: Compass },
  { href: "/tracker", label: "Catatan Makan", icon: UtensilsCrossed },
  { href: "/tanggal-tua", label: "Mode Tanggal Tua", icon: CalendarClock },
  { href: "/asisten", label: "Asisten AI", icon: Bot },
  { href: "/tenang", label: "Mode Tenang", icon: Wind },
  { href: "/laporan", label: "Laporan Mingguan", icon: PieChart },
  { href: "/edukasi", label: "Edukasi Gizi", icon: BookOpen },
  { href: "/profil", label: "Profil & Medis", icon: User },
];

const MOBILE_TABS = [
  { href: "/", label: "Beranda", icon: Home },
  { href: "/rekomendasi", label: "Cari", icon: Search },
  { href: "/lokamakan", label: "Warung", icon: Compass },
  { href: "/tracker", label: "Catatan", icon: UtensilsCrossed },
  { href: "/asisten", label: "Asisten", icon: Bot },
];

export function AppShell({
  children,
  title,
  subtitle,
  action,
}: {
  children: React.ReactNode;
  title?: string;
  subtitle?: string;
  action?: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const {
    user,
    profile,
    authReady,
    isAuthenticated,
    location,
    locating,
    logout,
  } = useApp();

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [locationModalOpen, setLocationModalOpen] = useState(false);

  useEffect(() => {
    if (authReady && !isAuthenticated) {
      router.replace("/login");
    }
  }, [authReady, isAuthenticated, router]);

  if (!authReady || !isAuthenticated) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#f4faf7]">
        <div className="flex flex-col items-center gap-3">
          <div className="h-12 w-12 rounded-2xl bg-[#1b7a56] text-white flex items-center justify-center shadow-md animate-pulse">
            <Leaf className="h-6 w-6" />
          </div>
          <p className="text-sm font-medium text-emerald-900">
            Memuat Asupin...
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex bg-[#f4faf7] text-[#0f291e]">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 bg-white border-r border-emerald-100 z-30">
        {/* Brand */}
        <div className="px-5 py-5 border-b border-emerald-100 flex items-center gap-3">
          <div className="h-10 w-10 rounded-xl bg-[#1b7a56] text-white flex items-center justify-center shadow-sm">
            <Leaf className="h-5 w-5" />
          </div>
          <div>
            <p className="text-lg font-bold tracking-tight text-emerald-950 leading-none">
              Asupin
            </p>
            <p className="text-xs text-emerald-700/80 mt-0.5">
              Sehat & Hemat Mahasiswa
            </p>
          </div>
        </div>

        {/* Location Pill */}
        <div className="px-4 py-3 border-b border-emerald-50 bg-emerald-50/50">
          <button
            type="button"
            onClick={() => setLocationModalOpen(true)}
            disabled={locating}
            className="w-full flex items-center justify-between gap-2 text-xs cursor-pointer group"
          >
            <div className="flex items-center gap-1.5 text-emerald-900 font-medium truncate">
              <MapPin className="h-3.5 w-3.5 text-[#1b7a56] shrink-0" />
              <span className="truncate">{location.label}</span>
            </div>
            <span className="shrink-0 text-[11px] font-semibold text-[#1b7a56] group-hover:text-emerald-800 underline underline-offset-2">
              {locating ? "Mencari..." : "Ubah"}
            </span>
          </button>
        </div>

        {/* Navigation */}
        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          {NAV_ITEMS.map((item) => {
            const active =
              item.href === "/"
                ? pathname === "/"
                : pathname.startsWith(item.href);
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                  active
                    ? "bg-[#1b7a56] text-white shadow-sm"
                    : "text-emerald-950/80 hover:bg-emerald-50 hover:text-[#1b7a56]"
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        {/* User Footer */}
        <div className="p-4 border-t border-emerald-100 bg-white">
          <div className="flex items-center justify-between gap-2">
            <Link
              href="/profil"
              className="flex items-center gap-2.5 min-w-0 group"
            >
              <div className="h-9 w-9 rounded-full bg-emerald-100 text-[#1b7a56] font-bold flex items-center justify-center text-sm shrink-0">
                {(profile?.name || user?.name || "U").charAt(0).toUpperCase()}
              </div>
              <div className="min-w-0">
                <p className="text-sm font-semibold text-emerald-950 truncate group-hover:text-[#1b7a56]">
                  {profile?.name || user?.name || "Pengguna"}
                </p>
                <p className="text-xs text-emerald-700/80 truncate">
                  {profile
                    ? `Budget ${formatRupiah(profile.daily_budget_idr)}/hr`
                    : user?.email}
                </p>
              </div>
            </Link>
            <button
              type="button"
              onClick={logout}
              title="Keluar"
              className="p-2 rounded-lg text-emerald-700 hover:bg-red-50 hover:text-red-600 transition-colors cursor-pointer"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex-1 flex flex-col lg:pl-64 min-w-0">
        {/* Mobile Top Header */}
        <header className="lg:hidden sticky top-0 z-20 bg-white/95 backdrop-blur border-b border-emerald-100 px-4 py-3 flex items-center justify-between gap-3">
          <Link href="/" className="flex items-center gap-2.5">
            <div className="h-8 w-8 rounded-lg bg-[#1b7a56] text-white flex items-center justify-center">
              <Leaf className="h-4 w-4" />
            </div>
            <span className="font-bold text-emerald-950 text-base">Asupin</span>
          </Link>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setLocationModalOpen(true)}
              disabled={locating}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full bg-emerald-50 border border-emerald-200 text-xs font-medium text-emerald-900 cursor-pointer"
            >
              <Navigation className="h-3 w-3 text-[#1b7a56]" />
              <span className="max-w-[120px] truncate">
                {locating
                  ? "GPS..."
                  : location.mode === "demo"
                    ? "Demo"
                    : location.mode === "custom"
                      ? location.label
                      : "GPS"}
              </span>
            </button>
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="Buka menu"
              className="p-2 rounded-xl border border-emerald-100 text-emerald-900 hover:bg-emerald-50 cursor-pointer"
            >
              <Menu className="h-5 w-5" />
            </button>
          </div>
        </header>

        {/* Page Content */}
        <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-7 pb-24 lg:pb-10">
          {(title || action) && (
            <div className="mb-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div>
                {title && (
                  <h1 className="text-xl sm:text-2xl font-bold text-emerald-950 tracking-tight">
                    {title}
                  </h1>
                )}
                {subtitle && (
                  <p className="text-sm text-emerald-800/75 mt-0.5">
                    {subtitle}
                  </p>
                )}
              </div>
              {action && <div className="shrink-0">{action}</div>}
            </div>
          )}
          {children}
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav className="lg:hidden fixed bottom-0 inset-x-0 z-20 bg-white border-t border-emerald-100 px-2 py-1.5 flex items-center justify-around shadow-[0_-4px_16px_rgba(15,41,30,0.05)]">
        {MOBILE_TABS.map((tab) => {
          const active =
            tab.href === "/"
              ? pathname === "/"
              : pathname.startsWith(tab.href);
          const Icon = tab.icon;
          return (
            <Link
              key={tab.href}
              href={tab.href}
              className={`flex flex-col items-center gap-0.5 px-3 py-1 rounded-xl text-[11px] font-medium transition-colors ${
                active ? "text-[#1b7a56]" : "text-emerald-900/60"
              }`}
            >
              <div
                className={`p-1 rounded-lg ${active ? "bg-emerald-50" : ""}`}
              >
                <Icon className="h-5 w-5" />
              </div>
              <span>{tab.label}</span>
            </Link>
          );
        })}
        <button
          type="button"
          onClick={() => setDrawerOpen(true)}
          className="flex flex-col items-center gap-0.5 px-3 py-1 rounded-xl text-[11px] font-medium text-emerald-900/60 cursor-pointer"
        >
          <div className="p-1 rounded-lg">
            <Menu className="h-5 w-5" />
          </div>
          <span>Lainnya</span>
        </button>
      </nav>

      {/* Mobile Full Menu Drawer */}
      {drawerOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div
            className="fixed inset-0 bg-emerald-950/40 backdrop-blur-[2px]"
            onClick={() => setDrawerOpen(false)}
          />
          <div className="relative ml-auto w-80 max-w-[85vw] bg-white h-full flex flex-col shadow-2xl">
            <div className="px-5 py-4 border-b border-emerald-100 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="h-9 w-9 rounded-xl bg-[#1b7a56] text-white flex items-center justify-center">
                  <Leaf className="h-5 w-5" />
                </div>
                <div>
                  <p className="font-bold text-emerald-950">Menu Asupin</p>
                  <p className="text-xs text-emerald-700/80">
                    {profile?.name || user?.name}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                className="p-2 rounded-lg text-emerald-800 hover:bg-emerald-50 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="px-4 py-3 bg-emerald-50/70 border-b border-emerald-100 flex items-center justify-between gap-2 text-xs">
              <span className="text-emerald-900 font-medium flex items-center gap-1.5 truncate">
                <MapPin className="h-3.5 w-3.5 text-[#1b7a56] shrink-0" />
                <span className="truncate">{location.label}</span>
              </span>
              <button
                type="button"
                onClick={() => {
                  setDrawerOpen(false);
                  setLocationModalOpen(true);
                }}
                className="font-semibold text-[#1b7a56] underline cursor-pointer shrink-0"
              >
                Ubah Lokasi
              </button>
            </div>

            <nav className="flex-1 overflow-y-auto p-3 space-y-1">
              {NAV_ITEMS.map((item) => {
                const active =
                  item.href === "/"
                    ? pathname === "/"
                    : pathname.startsWith(item.href);
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setDrawerOpen(false)}
                    className={`flex items-center justify-between px-3.5 py-3 rounded-xl text-sm font-medium ${
                      active
                        ? "bg-[#1b7a56] text-white"
                        : "text-emerald-950 hover:bg-emerald-50"
                    }`}
                  >
                    <span className="flex items-center gap-3">
                      <Icon className="h-4 w-4" />
                      {item.label}
                    </span>
                    <ChevronRight className="h-4 w-4 opacity-60" />
                  </Link>
                );
              })}
            </nav>

            <div className="p-4 border-t border-emerald-100">
              <button
                type="button"
                onClick={() => {
                  setDrawerOpen(false);
                  logout();
                }}
                className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl border border-red-200 text-red-600 font-semibold text-sm hover:bg-red-50 cursor-pointer"
              >
                <LogOut className="h-4 w-4" />
                Keluar Akun
              </button>
            </div>
          </div>
        </div>
      )}
      <LocationModal
        open={locationModalOpen}
        onClose={() => setLocationModalOpen(false)}
      />
    </div>
  );
}
