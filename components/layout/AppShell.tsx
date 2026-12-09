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
  type LucideIcon,
} from "lucide-react";
import { useApp } from "@/components/providers/AppProvider";
import { LocationModal } from "@/components/ui/LocationModal";
import { Rantang } from "@/components/illustrations/Rantang";
import { formatRupiah } from "@/lib/format";

type NavItem = { href: string; label: string; icon: LucideIcon };

const NAV_GROUPS: { label: string; items: NavItem[] }[] = [
  {
    label: "Makan",
    items: [
      { href: "/", label: "Beranda", icon: Home },
      { href: "/rekomendasi", label: "Rekomendasi", icon: Search },
      { href: "/lokamakan", label: "LokaMakan", icon: Compass },
      { href: "/tanggal-tua", label: "Mode Tanggal Tua", icon: CalendarClock },
    ],
  },
  {
    label: "Pantau",
    items: [
      { href: "/tracker", label: "Catatan Makan", icon: UtensilsCrossed },
      { href: "/laporan", label: "Laporan Mingguan", icon: PieChart },
    ],
  },
  {
    label: "Teman",
    items: [
      { href: "/asisten", label: "Asisten AI", icon: Bot },
      { href: "/tenang", label: "Mode Tenang", icon: Wind },
      { href: "/edukasi", label: "Edukasi Gizi", icon: BookOpen },
    ],
  },
  {
    label: "Akun",
    items: [{ href: "/profil", label: "Profil & Medis", icon: User }],
  },
];

const MOBILE_TABS: NavItem[] = [
  { href: "/", label: "Beranda", icon: Home },
  { href: "/rekomendasi", label: "Cari", icon: Search },
  { href: "/lokamakan", label: "Warung", icon: Compass },
  { href: "/tracker", label: "Catatan", icon: UtensilsCrossed },
  { href: "/asisten", label: "Asisten", icon: Bot },
];

const FOCUS =
  "outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 focus-visible:ring-offset-paper";

function isActive(pathname: string, href: string) {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}

function LogoMark({ size = "md" }: { size?: "sm" | "md" }) {
  const box = size === "sm" ? "h-8 w-8" : "h-9 w-9";
  const icon = size === "sm" ? "h-4 w-4" : "h-[18px] w-[18px]";
  return (
    <span
      className={`${box} shrink-0 rounded-xl bg-brand text-white flex items-center justify-center`}
    >
      <Leaf className={icon} strokeWidth={1.75} />
    </span>
  );
}

function GroupedNav({
  pathname,
  onNavigate,
  roomy = false,
}: {
  pathname: string;
  onNavigate?: () => void;
  roomy?: boolean;
}) {
  return (
    <div className="space-y-5">
      {NAV_GROUPS.map((group) => (
        <div key={group.label}>
          <p className="px-3 mb-1.5 font-mono text-[11px] uppercase tracking-[0.12em] text-ink-500">
            {group.label}
          </p>
          <ul className="space-y-0.5">
            {group.items.map((item) => {
              const active = isActive(pathname, item.href);
              const Icon = item.icon;
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    onClick={onNavigate}
                    aria-current={active ? "page" : undefined}
                    className={`relative flex items-center gap-3 rounded-xl px-3 ${
                      roomy ? "py-2.5" : "py-2"
                    } text-sm transition-colors ${FOCUS} ${
                      active
                        ? "bg-brand-soft text-ink-950 font-medium"
                        : "text-ink-700 hover:bg-ink-50 hover:text-ink-950"
                    }`}
                  >
                    {active && (
                      <span
                        aria-hidden="true"
                        className="absolute left-0 inset-y-2 w-[3px] rounded-full bg-brand"
                      />
                    )}
                    <Icon
                      className={`h-4 w-4 shrink-0 ${
                        active ? "text-brand" : "text-ink-500"
                      }`}
                      strokeWidth={1.75}
                    />
                    <span className="flex-1 truncate">{item.label}</span>
                    {roomy && (
                      <ChevronRight
                        className="h-4 w-4 text-ink-400"
                        strokeWidth={1.75}
                      />
                    )}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </div>
  );
}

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

  useEffect(() => {
    if (!drawerOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setDrawerOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [drawerOpen]);

  if (!authReady || !isAuthenticated) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-paper">
        <div className="flex flex-col items-center gap-3">
          <span className="animate-pulse">
            <LogoMark />
          </span>
          <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-ink-500">
            Memuat Asupin
          </p>
        </div>
      </div>
    );
  }

  const displayName = profile?.name || user?.name || "Pengguna";
  const initial = displayName.charAt(0).toUpperCase();

  return (
    <div className="min-h-screen flex bg-paper text-ink-950">
      {/* Desktop sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 z-30 bg-paper border-r border-ink-100">
        {/* Brand */}
        <Link
          href="/"
          className={`mx-3 mt-4 mb-3 flex items-center gap-3 rounded-xl px-2 py-1.5 ${FOCUS}`}
        >
          <LogoMark />
          <span className="min-w-0">
            <span className="block text-[17px] font-medium tracking-[-0.02em] text-ink-950 leading-tight">
              Asupin
            </span>
            <span className="block font-mono text-[10px] uppercase tracking-[0.12em] text-ink-500">
              Sehat &amp; hemat
            </span>
          </span>
        </Link>

        {/* Location */}
        <div className="mx-5 py-2.5 border-y border-ink-100 flex items-center gap-2 text-[13px]">
          <MapPin
            className="h-3.5 w-3.5 shrink-0 text-ink-500"
            strokeWidth={1.75}
          />
          <span className="flex-1 truncate text-ink-700" title={location.label}>
            {location.label}
          </span>
          <button
            type="button"
            onClick={() => setLocationModalOpen(true)}
            disabled={locating}
            className={`shrink-0 rounded-md font-mono text-[11px] uppercase tracking-[0.08em] text-brand hover:text-brand-deep disabled:text-ink-400 cursor-pointer disabled:cursor-wait ${FOCUS}`}
          >
            {locating ? "Mencari…" : "Ubah"}
          </button>
        </div>

        {/* Navigation */}
        <nav aria-label="Menu utama" className="flex-1 overflow-y-auto px-3 py-4">
          <GroupedNav pathname={pathname} />
        </nav>

        {/* Rantang card */}
        <div className="mx-3 mb-3 rounded-2xl border border-ink-100 bg-surface p-3 flex items-center gap-3 [@media(max-height:760px)]:hidden">
          <Rantang className="h-16 w-14 shrink-0" />
          <div className="min-w-0">
            <p className="text-[13px] leading-snug text-ink-950">
              Akhir bulan menipis?
            </p>
            <Link
              href="/tanggal-tua"
              className={`mt-1 inline-flex items-center gap-0.5 rounded-md text-[13px] text-brand underline decoration-brand/40 underline-offset-[3px] hover:decoration-brand ${FOCUS}`}
            >
              Buka Mode Tanggal Tua
            </Link>
          </div>
        </div>

        {/* User */}
        <div className="mx-3 mb-3 pt-3 border-t border-ink-100 flex items-center gap-2">
          <Link
            href="/profil"
            className={`flex flex-1 min-w-0 items-center gap-2.5 rounded-xl p-1.5 hover:bg-ink-50 ${FOCUS}`}
          >
            <span className="h-9 w-9 shrink-0 rounded-full bg-tempe-soft text-ink-900 text-sm font-medium flex items-center justify-center">
              {initial}
            </span>
            <span className="min-w-0">
              <span className="block text-sm font-medium text-ink-950 truncate">
                {displayName}
              </span>
              <span className="block font-mono text-[11px] text-ink-500 truncate num">
                {profile
                  ? `${formatRupiah(profile.daily_budget_idr)}/hari`
                  : user?.email}
              </span>
            </span>
          </Link>
          <button
            type="button"
            onClick={logout}
            aria-label="Keluar"
            title="Keluar"
            className={`shrink-0 p-2 rounded-xl text-ink-500 hover:bg-red-50 hover:text-red-600 transition-colors cursor-pointer ${FOCUS}`}
          >
            <LogOut className="h-4 w-4" strokeWidth={1.75} />
          </button>
        </div>
      </aside>

      {/* Main column */}
      <div className="flex-1 flex flex-col lg:pl-64 min-w-0">
        {/* Mobile top bar */}
        <header className="lg:hidden sticky top-0 z-20 bg-paper/90 backdrop-blur border-b border-ink-100 px-4 py-2.5 flex items-center justify-between gap-3">
          <Link
            href="/"
            className={`flex items-center gap-2.5 rounded-xl ${FOCUS}`}
          >
            <LogoMark size="sm" />
            <span className="text-base font-medium tracking-[-0.02em] text-ink-950">
              Asupin
            </span>
          </Link>

          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={() => setLocationModalOpen(true)}
              disabled={locating}
              aria-label={`Lokasi: ${location.label}. Ubah lokasi`}
              className={`inline-flex min-w-0 items-center gap-1.5 rounded-full border border-ink-200 bg-surface px-3 py-1.5 text-xs text-ink-700 cursor-pointer disabled:cursor-wait ${FOCUS}`}
            >
              <Navigation
                className="h-3 w-3 shrink-0 text-brand"
                strokeWidth={1.75}
              />
              <span className="max-w-[120px] truncate">
                {locating
                  ? "GPS…"
                  : location.mode === "demo"
                    ? "Demo"
                    : location.mode === "custom"
                      ? location.label
                      : "GPS"}
              </span>
            </button>
          </div>
        </header>

        {/* Page content */}
        <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 pt-6 sm:pt-8 pb-28 lg:pb-12">
          {(title || action) && (
            <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
              <div className="min-w-0">
                {title && (
                  <h1 className="text-2xl sm:text-[28px] tracking-[-0.02em] font-medium text-ink-950 leading-tight">
                    {title}
                  </h1>
                )}
                {subtitle && (
                  <p className="mt-1 text-sm text-ink-500 leading-relaxed">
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

      {/* Mobile bottom tab bar */}
      <nav
        aria-label="Navigasi bawah"
        className="lg:hidden fixed bottom-0 inset-x-0 z-20 bg-surface border-t border-ink-100 pb-[env(safe-area-inset-bottom)]"
      >
        <div className="flex items-stretch">
          {MOBILE_TABS.map((tab) => {
            const active = isActive(pathname, tab.href);
            const Icon = tab.icon;
            return (
              <Link
                key={tab.href}
                href={tab.href}
                aria-current={active ? "page" : undefined}
                className={`flex flex-1 min-w-0 flex-col items-center gap-0.5 pt-2 pb-1.5 text-[11px] ${FOCUS} ${
                  active ? "text-ink-950 font-medium" : "text-ink-500"
                }`}
              >
                <Icon
                  className={`h-5 w-5 ${active ? "text-brand" : ""}`}
                  strokeWidth={1.75}
                />
                <span className="truncate">{tab.label}</span>
                <span
                  aria-hidden="true"
                  className={`h-1 w-1 rounded-full ${active ? "bg-brand" : "bg-transparent"}`}
                />
              </Link>
            );
          })}
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            aria-label="Buka menu lainnya"
            aria-expanded={drawerOpen}
            className={`flex flex-1 min-w-0 flex-col items-center gap-0.5 pt-2 pb-1.5 text-[11px] text-ink-500 cursor-pointer ${FOCUS}`}
          >
            <Menu className="h-5 w-5" strokeWidth={1.75} />
            <span className="truncate">Lainnya</span>
            <span aria-hidden="true" className="h-1 w-1" />
          </button>
        </div>
      </nav>

      {/* Mobile drawer */}
      {drawerOpen && (
        <div
          className="lg:hidden fixed inset-0 z-50 flex"
          role="dialog"
          aria-modal="true"
          aria-label="Menu Asupin"
        >
          <div
            className="fixed inset-0 bg-ink-950/40"
            onClick={() => setDrawerOpen(false)}
          />
          <div className="relative ml-auto w-80 max-w-[85vw] h-full bg-paper border-l border-ink-100 flex flex-col">
            <div className="px-4 py-3 border-b border-ink-100 flex items-center justify-between gap-3">
              <div className="flex min-w-0 items-center gap-2.5">
                <span className="h-9 w-9 shrink-0 rounded-full bg-tempe-soft text-ink-900 text-sm font-medium flex items-center justify-center">
                  {initial}
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-medium text-ink-950 truncate">
                    {displayName}
                  </p>
                  {profile && (
                    <p className="font-mono text-[11px] text-ink-500 truncate num">
                      {`${formatRupiah(profile.daily_budget_idr)}/hari`}
                    </p>
                  )}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                aria-label="Tutup menu"
                className={`shrink-0 p-2 rounded-xl text-ink-700 hover:bg-ink-50 cursor-pointer ${FOCUS}`}
              >
                <X className="h-5 w-5" strokeWidth={1.75} />
              </button>
            </div>

            <div className="mx-4 py-2.5 border-b border-ink-100 flex items-center gap-2 text-[13px]">
              <MapPin
                className="h-3.5 w-3.5 shrink-0 text-ink-500"
                strokeWidth={1.75}
              />
              <span className="flex-1 truncate text-ink-700">
                {location.label}
              </span>
              <button
                type="button"
                onClick={() => {
                  setDrawerOpen(false);
                  setLocationModalOpen(true);
                }}
                className={`shrink-0 rounded-md font-mono text-[11px] uppercase tracking-[0.08em] text-brand hover:text-brand-deep cursor-pointer ${FOCUS}`}
              >
                Ubah lokasi
              </button>
            </div>

            <nav aria-label="Menu lengkap" className="flex-1 overflow-y-auto px-3 py-4">
              <GroupedNav
                pathname={pathname}
                onNavigate={() => setDrawerOpen(false)}
                roomy
              />
            </nav>

            <div className="p-4 border-t border-ink-100">
              <button
                type="button"
                onClick={() => {
                  setDrawerOpen(false);
                  logout();
                }}
                className={`w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl border border-ink-200 text-sm text-ink-700 hover:border-red-200 hover:bg-red-50 hover:text-red-600 cursor-pointer ${FOCUS}`}
              >
                <LogOut className="h-4 w-4" strokeWidth={1.75} />
                Keluar akun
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
