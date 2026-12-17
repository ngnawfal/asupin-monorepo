"use client";

import React, { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Bell,
  BookOpen,
  Bot,
  CalendarClock,
  Camera,
  ChevronDown,
  ChevronRight,
  Compass,
  Ellipsis,
  Footprints,
  HelpCircle,
  HeartPulse,
  LayoutDashboard,
  Home,
  LogOut,
  MapPin,
  NotebookPen,
  PieChart,
  Search,
  User,
  UtensilsCrossed,
  X,
  type LucideIcon,
} from "lucide-react";
import { LogoMark } from "@/components/ds/LogoMark";
import { displayLocationLabel, useApp } from "@/components/providers/AppProvider";
import { LocationModal } from "@/components/ui/LocationModal";
import { startTour } from "@/components/guide/FirstRun";
import { formatRupiah, displayEmail } from "@/lib/format";
import { useFocusTrap } from "@/lib/useFocusTrap";

type NavItem = { href: string; label: string; icon: LucideIcon; tour?: string };

const PRIMARY_NAV: NavItem[] = [
  { href: "/beranda", label: "Beranda", icon: Home },
  { href: "/lokamakan", label: "LokaMakan", icon: Compass },
  { href: "/tracker", label: "Catatan Makan", icon: UtensilsCrossed, tour: "nav-tracker" },
  { href: "/scan-makanan", label: "Scan Makanan", icon: Camera },
  { href: "/aktivitas", label: "Aktivitas & Lari", icon: Footprints },
  { href: "/asisten", label: "Asisten AI", icon: Bot, tour: "nav-asisten" },
];

const SECONDARY_NAV: NavItem[] = [
  { href: "/rekomendasi", label: "Rekomendasi Menu", icon: Search },
  { href: "/tanggal-tua", label: "Mode Tanggal Tua", icon: CalendarClock },
  { href: "/laporan", label: "Laporan Mingguan", icon: PieChart },
  { href: "/kondisi", label: "Kondisi & Napas", icon: HeartPulse },
  { href: "/edukasi", label: "Edukasi Gizi", icon: BookOpen },
  { href: "/profil", label: "Profil & Medis", icon: User },
];

/** Preserves sidebar scroll position & "Fitur lainnya" state across per-page AppShell mounts. */
let savedSidebarScrollTop = 0;
let savedSecondaryExpanded: boolean | null = null;
const useIsomorphicLayoutEffect = typeof window !== "undefined" ? useLayoutEffect : useEffect;

const MOBILE_TABS: NavItem[] = [
  { href: "/beranda", label: "Beranda", icon: Home },
  { href: "/lokamakan", label: "Warung", icon: Compass },
  { href: "/tracker", label: "Catat", icon: NotebookPen, tour: "nav-tracker" },
  { href: "/asisten", label: "Asisten", icon: Bot, tour: "nav-asisten" },
];

/** Focus ring for controls sitting on white (sidebar, sheets, popovers). */
const FOCUS =
  "outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 focus-visible:ring-offset-surface";
/** Focus ring for controls sitting on the canvas (top bars). */
const FOCUS_CANVAS =
  "outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 focus-visible:ring-offset-canvas";

/** Round 40 px link styled like `IconButton`. */
const ICON_LINK = `press inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-surface text-ink-700 ring-1 ring-ink-100 transition-colors hover:bg-ink-50 hover:text-ink-950 ${FOCUS_CANVAS}`;

function isActive(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(`${href}/`);
}

/** Wide desktop (Tailwind `xl`): page actions sit inside the top bar instead of their own row. */
const WIDE_QUERY = "(min-width: 1280px)";
const DESKTOP_QUERY = "(min-width: 1024px)";

function subscribeWide(onChange: () => void) {
  const mql = window.matchMedia(WIDE_QUERY);
  mql.addEventListener("change", onChange);
  return () => mql.removeEventListener("change", onChange);
}

function useIsWide() {
  return useSyncExternalStore(
    subscribeWide,
    () => window.matchMedia(WIDE_QUERY).matches,
    () => false,
  );
}

function subscribeDesktop(onChange: () => void) {
  const mql = window.matchMedia(DESKTOP_QUERY);
  mql.addEventListener("change", onChange);
  return () => mql.removeEventListener("change", onChange);
}

function useIsDesktop() {
  return useSyncExternalStore(
    subscribeDesktop,
    () => window.matchMedia(DESKTOP_QUERY).matches,
    () => false,
  );
}

function ShellLogo({ size = "md" }: { size?: "sm" | "md" }) {
  return <LogoMark size={size === "sm" ? 36 : 40} />;
}

function Avatar({ initial, size = "md" }: { initial: string; size?: "sm" | "md" }) {
  return (
    <span
      aria-hidden="true"
      className={`${size === "sm" ? "h-9 w-9 text-[13px]" : "h-10 w-10 text-sm"} shrink-0 rounded-full bg-mint text-forest font-semibold flex items-center justify-center ring-2 ring-surface`}
    >
      {initial}
    </span>
  );
}

function NavLinkList({
  items,
  pathname,
  onNavigate,
  roomy = false,
}: {
  items: NavItem[];
  pathname: string;
  onNavigate?: () => void;
  roomy?: boolean;
}) {
  return (
    <ul className="space-y-0.5">
      {items.map((item) => {
        const active = isActive(pathname, item.href);
        const Icon = item.icon;
        return (
          <li key={item.href}>
            <Link
              href={item.href}
              onClick={onNavigate}
              data-tour={roomy ? undefined : item.tour}
              aria-current={active ? "page" : undefined}
              className={`press flex h-11 items-center gap-3 rounded-full px-3.5 text-sm font-medium transition-colors ${FOCUS} ${
                active
                  ? "bg-forest text-white shadow-[0_8px_20px_-12px_rgba(15,42,29,0.7)]"
                  : "text-ink-600 hover:bg-ink-50 hover:text-ink-950"
              }`}
            >
              <Icon
                aria-hidden="true"
                className={`h-[18px] w-[18px] shrink-0 ${active ? "text-white" : "text-ink-500"}`}
                strokeWidth={1.75}
              />
              <span className="flex-1 truncate">{item.label}</span>
              {active ? (
                <span aria-hidden="true" className="h-1.5 w-1.5 shrink-0 rounded-full bg-lime" />
              ) : (
                roomy && (
                  <ChevronRight
                    aria-hidden="true"
                    className="h-4 w-4 shrink-0 text-ink-400"
                    strokeWidth={1.75}
                  />
                )
              )}
            </Link>
          </li>
        );
      })}
    </ul>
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
  const inSecondary = SECONDARY_NAV.some((item) => isActive(pathname, item.href));
  const [toggled, setToggled] = useState<boolean | null>(() => savedSecondaryExpanded);
  const showSecondary = roomy || (toggled ?? inSecondary);

  const handleToggleSecondary = () => {
    const next = !showSecondary;
    savedSecondaryExpanded = next;
    setToggled(next);
  };

  return (
    <div className={roomy ? "space-y-5" : "space-y-3"}>
      <div>
        <p className="px-3.5 pb-1 text-[11px] font-semibold uppercase tracking-[0.12em] text-ink-500">
          Utama
        </p>
        <NavLinkList items={PRIMARY_NAV} pathname={pathname} onNavigate={onNavigate} roomy={roomy} />
      </div>

      <div className="border-t border-ink-100 pt-3">
        {roomy ? (
          <p className="px-3.5 pb-1 text-[11px] font-semibold uppercase tracking-[0.12em] text-ink-500">
            Fitur lainnya
          </p>
        ) : (
          <button
            type="button"
            aria-expanded={showSecondary}
            onClick={handleToggleSecondary}
            className={`flex h-9 w-full items-center justify-between rounded-full px-3.5 text-[11px] font-semibold uppercase tracking-[0.12em] text-ink-500 transition-colors hover:bg-ink-50 hover:text-ink-900 cursor-pointer ${FOCUS}`}
          >
            <span>Fitur lainnya</span>
            <ChevronDown
              aria-hidden="true"
              className={`h-3.5 w-3.5 transition-transform ${showSecondary ? "rotate-180" : ""}`}
            />
          </button>
        )}
        {showSecondary && (
          <div className="mt-1">
            <NavLinkList items={SECONDARY_NAV} pathname={pathname} onNavigate={onNavigate} roomy={roomy} />
          </div>
        )}
      </div>
    </div>
  );
}

/** Location pill: pin disc, truncated label, "Ubah" opens the location modal. */
function LocationPill({
  label,
  locating,
  onChange,
}: {
  label: string;
  locating: boolean;
  onChange: () => void;
}) {
  return (
    <div
      data-tour="location"
      className="flex h-12 items-center gap-2.5 rounded-full bg-canvas pl-1.5 pr-1.5 ring-1 ring-ink-100"
    >
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-soft text-brand">
        <MapPin aria-hidden="true" className="h-4 w-4" strokeWidth={2} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[11px] leading-tight text-ink-500">Lokasimu</span>
        <span className="block truncate text-[13px] font-medium leading-tight text-ink-950" title={label}>
          {locating ? "Mencari lokasi…" : label}
        </span>
      </span>
      <button
        type="button"
        onClick={onChange}
        disabled={locating}
        aria-label={`Ubah lokasi (sekarang: ${label})`}
        className={`press h-9 shrink-0 rounded-full bg-surface px-3 text-[12px] font-semibold text-brand ring-1 ring-ink-100 transition-colors hover:bg-ink-50 cursor-pointer disabled:cursor-wait disabled:text-ink-400 ${FOCUS}`}
      >
        Ubah
      </button>
    </div>
  );
}

export function AppShell({
  children,
  title,
  action,
  fitScreen = false,
  hideActionOnMobile = false,
  actionBesideTitle = false,
}: {
  children: React.ReactNode;
  title?: string;
  action?: React.ReactNode;
  fitScreen?: boolean;
  /** Skip the full-width page action below `lg` when the page already offers it in its own content. */
  hideActionOnMobile?: boolean;
  /** Below `lg`, put the (compact) page action on the title row instead of a full-width row under it. */
  actionBesideTitle?: boolean;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, profile, authReady, isAuthenticated, location, locating, logout } = useApp();

  const [sheetOpen, setSheetOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [locationModalOpen, setLocationModalOpen] = useState(false);
  const [search, setSearch] = useState("");
  const menuRef = useRef<HTMLDivElement>(null);
  const menuTriggerRef = useRef<HTMLButtonElement>(null);
  const menuPopoverRef = useRef<HTMLDivElement>(null);
  const sheetRef = useRef<HTMLDivElement>(null);
  const sheetCloseRef = useRef<HTMLButtonElement>(null);
  const navRef = useRef<HTMLElement>(null);
  const isWide = useIsWide();
  const isDesktop = useIsDesktop();
  const inlineAction = isWide && Boolean(action);

  // Restore desktop sidebar scroll position before paint so clicking bottom items never jumps up.
  useIsomorphicLayoutEffect(() => {
    if (navRef.current && savedSidebarScrollTop > 0) {
      navRef.current.scrollTop = savedSidebarScrollTop;
    }
  }, [pathname, authReady, isAuthenticated]);

  useEffect(() => {
    if (authReady && !isAuthenticated) {
      router.replace("/login");
    }
  }, [authReady, isAuthenticated, router]);

  // Mobile "Lainnya" sheet: full WCAG focus trap, scroll lock, Escape close & focus restoration.
  useFocusTrap(sheetOpen, sheetRef, () => setSheetOpen(false), sheetCloseRef);

  // Desktop user popover: outside click, Escape (restoring focus), and ArrowUp/ArrowDown navigation.
  useEffect(() => {
    if (!menuOpen) return;
    const raf = window.requestAnimationFrame(() => {
      const first = menuPopoverRef.current?.querySelector<HTMLElement>("a, button");
      first?.focus();
    });
    const onDown = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setMenuOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        setMenuOpen(false);
        menuTriggerRef.current?.focus();
        return;
      }
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        const items = Array.from(
          menuPopoverRef.current?.querySelectorAll<HTMLElement>("a, button") ?? []
        );
        if (items.length === 0) return;
        e.preventDefault();
        const idx = items.indexOf(document.activeElement as HTMLElement);
        const next =
          e.key === "ArrowDown"
            ? (idx + 1) % items.length
            : (idx - 1 + items.length) % items.length;
        items[next]?.focus();
      }
    };
    document.addEventListener("mousedown", onDown);
    window.addEventListener("keydown", onKey);
    return () => {
      window.cancelAnimationFrame(raf);
      document.removeEventListener("mousedown", onDown);
      window.removeEventListener("keydown", onKey);
    };
  }, [menuOpen]);

  if (!authReady || !isAuthenticated) {
    return (
      <div className="min-h-dvh flex items-center justify-center bg-canvas">
        <div className="flex flex-col items-center gap-3">
          <span className="animate-pulse motion-reduce:animate-none">
            <ShellLogo />
          </span>
          <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-ink-500">
            Memuat Asupin
          </p>
        </div>
      </div>
    );
  }

  const displayName = profile?.name || user?.name || "Pengguna";
  const initial = displayName.charAt(0).toUpperCase();
  const budgetLine = profile ? `${formatRupiah(profile.daily_budget_idr)}/hari` : displayEmail(user?.email);
  const moreActive = !MOBILE_TABS.some((tab) => isActive(pathname, tab.href));
  const isAdmin = (profile?.role ?? user?.role) === "admin";

  const openGuide = () => {
    setMenuOpen(false);
    setSheetOpen(false);
    router.push("/beranda");
    startTour();
  };

  const onSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const q = search.trim();
    router.push(q ? `/lokamakan?q=${encodeURIComponent(q)}` : "/lokamakan");
  };

  return (
    <div
      className={`flex bg-canvas text-ink-950 lg:m-3 lg:h-[calc(100dvh-24px)] lg:min-h-[540px] lg:overflow-hidden lg:rounded-[32px] lg:shadow-float lg:ring-1 lg:ring-white/80 ${
        fitScreen ? "h-dvh overflow-hidden" : "min-h-dvh"
      }`}
    >
      {/* Skip link for keyboard & screen-reader users (WCAG 2.4.1) */}
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:inline-flex focus:h-11 focus:items-center focus:rounded-full focus:bg-forest focus:px-5 focus:text-sm focus:font-semibold focus:text-white focus:shadow-float focus:outline-none focus:ring-2 focus:ring-lime"
      >
        Lewati ke konten utama
      </a>
      {/* Desktop sidebar */}
      <aside className="hidden lg:flex lg:w-[248px] lg:shrink-0 lg:flex-col bg-surface rounded-l-[32px] border-r border-ink-100">
        <Link
          href="/beranda"
          className={`mx-4 mt-4 mb-3 flex items-center gap-3 self-start rounded-full pr-3 ${FOCUS}`}
        >
          <ShellLogo />
          <span className="text-[19px] font-semibold tracking-[-0.02em] text-ink-950">Asupin</span>
        </Link>

        <div className="mx-4 mb-2">
          <LocationPill
            label={displayLocationLabel(location)}
            locating={locating}
            onChange={() => setLocationModalOpen(true)}
          />
        </div>

        <nav
          ref={navRef}
          aria-label="Menu utama"
          data-tour="nav"
          onScroll={(e) => {
            savedSidebarScrollTop = e.currentTarget.scrollTop;
          }}
          className="min-h-0 flex-1 overflow-y-auto px-4 py-1.5"
        >
          <GroupedNav pathname={pathname} />
        </nav>

        {/* User row */}
        <div ref={menuRef} className="relative mx-4 mt-2 mb-4 flex items-center gap-3 border-t border-ink-100 pt-3">
          <Avatar initial={initial} />
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-semibold text-ink-950">{displayName}</span>
            <span className="num block truncate text-[12px] text-ink-500">{budgetLine}</span>
          </span>
          <button
            ref={menuTriggerRef}
            type="button"
            aria-label="Menu akun"
            title="Menu akun"
            aria-haspopup="menu"
            aria-expanded={menuOpen}
            aria-controls="shell-user-menu"
            onClick={() => setMenuOpen((v) => !v)}
            className={`press inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full transition-colors cursor-pointer ${
              menuOpen ? "bg-forest text-white" : "bg-surface text-ink-700 ring-1 ring-ink-100 hover:bg-ink-50"
            } ${FOCUS}`}
          >
            <Ellipsis aria-hidden="true" className="h-[18px] w-[18px]" strokeWidth={1.75} />
          </button>

          {menuOpen && (
            <div
              ref={menuPopoverRef}
              id="shell-user-menu"
              role="menu"
              aria-label="Menu akun"
              className="anim-rise absolute bottom-full left-0 right-0 z-30 mb-2 rounded-2xl bg-surface p-1.5 shadow-float ring-1 ring-ink-100"
            >
              <Link
                href="/profil"
                onClick={() => setMenuOpen(false)}
                className={`flex h-10 items-center gap-2.5 rounded-full px-3 text-sm font-medium text-ink-700 hover:bg-ink-50 hover:text-ink-950 ${FOCUS}`}
              >
                <User aria-hidden="true" className="h-4 w-4 text-ink-500" strokeWidth={1.75} />
                Profil &amp; Medis
              </Link>
              {isAdmin && (
                <Link
                  href="/admin"
                  onClick={() => setMenuOpen(false)}
                  className={`flex h-10 items-center gap-2.5 rounded-full px-3 text-sm font-medium text-ink-700 hover:bg-ink-50 hover:text-ink-950 ${FOCUS}`}
                >
                  <LayoutDashboard aria-hidden="true" className="h-4 w-4 text-ink-500" strokeWidth={1.75} />
                  Panel admin
                </Link>
              )}
              <button
                type="button"
                onClick={openGuide}
                className={`flex h-10 w-full items-center gap-2.5 rounded-full px-3 text-left text-sm font-medium text-ink-700 hover:bg-ink-50 hover:text-ink-950 cursor-pointer ${FOCUS}`}
              >
                <HelpCircle aria-hidden="true" className="h-4 w-4 text-ink-500" strokeWidth={1.75} />
                Panduan aplikasi
              </button>
              <div className="mx-3 my-1 h-px bg-ink-100" />
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  logout();
                }}
                className={`flex h-10 w-full items-center gap-2.5 rounded-full px-3 text-left text-sm font-medium text-ink-700 hover:bg-coral-soft hover:text-ink-950 cursor-pointer ${FOCUS}`}
              >
                <LogOut aria-hidden="true" className="h-4 w-4 text-coral" strokeWidth={1.75} />
                Keluar
              </button>
            </div>
          )}
        </div>
      </aside>

      {/* Main column (scrolls on its own inside the desktop frame) */}
      <div
        className={`flex min-w-0 flex-1 flex-col ${
          fitScreen ? "min-h-0 overflow-hidden" : "lg:overflow-y-auto"
        }`}
      >
        {/* Desktop top bar */}
        <header className="sticky top-0 z-20 hidden bg-canvas/80 backdrop-blur-md lg:block">
          <div className="mx-auto flex w-full max-w-[1280px] items-center justify-between gap-6 px-8 pt-6 pb-4">
            <div className="min-w-0 flex-1">
              {title && isDesktop && (
                <h1 className="truncate text-[30px] font-semibold leading-tight tracking-[-0.02em] text-ink-950">
                  {title}
                </h1>
              )}
            </div>

            <div className="flex shrink-0 items-center gap-2">
              {inlineAction && <div className="mr-1 flex shrink-0 items-center gap-2">{action}</div>}
              <form role="search" onSubmit={onSearch} className="relative">
                <label htmlFor="shell-search" className="sr-only">
                  Cari menu atau warung
                </label>
                <Search
                  aria-hidden="true"
                  className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-500"
                  strokeWidth={1.75}
                />
                <input
                  id="shell-search"
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Cari menu atau warung…"
                  className={`h-10 rounded-full bg-surface pl-10 pr-4 text-sm text-ink-950 ring-1 ring-ink-100 placeholder:text-ink-500 outline-none transition-[box-shadow,width] focus:ring-2 focus:ring-brand ${inlineAction ? "w-[220px] min-[1440px]:w-[260px]" : "w-[240px] xl:w-[300px]"}`}
                />
              </form>
              <Link href="/profil#pengingat" aria-label="Pengingat makan" title="Pengingat makan" className={ICON_LINK}>
                <Bell aria-hidden="true" className="h-[18px] w-[18px]" strokeWidth={1.75} />
              </Link>
            </div>
          </div>
        </header>

        {/* Mobile top bar */}
        <header className="sticky top-0 z-20 flex h-16 items-center gap-2 bg-canvas/80 px-4 backdrop-blur-md lg:hidden">
          <Link href="/beranda" aria-label="Asupin, ke beranda" className={`flex shrink-0 items-center gap-2 rounded-full ${FOCUS_CANVAS}`}>
            <ShellLogo size="sm" />
            <span className="text-base font-semibold tracking-[-0.02em] text-ink-950 max-[359px]:hidden">
              Asupin
            </span>
          </Link>

          <button
            type="button"
            data-tour="location"
            onClick={() => setLocationModalOpen(true)}
            disabled={locating}
            aria-label={`Lokasi: ${displayLocationLabel(location)}. Ubah lokasi`}
            className={`press ml-auto flex h-10 min-w-0 items-center gap-1.5 rounded-full bg-surface pl-1 pr-3.5 text-[13px] font-medium text-ink-950 ring-1 ring-ink-100 cursor-pointer disabled:cursor-wait ${FOCUS_CANVAS}`}
          >
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand-soft text-brand">
              <MapPin aria-hidden="true" className="h-3.5 w-3.5" strokeWidth={2} />
            </span>
            <span className="truncate">{locating ? "Mencari…" : displayLocationLabel(location)}</span>
          </button>

          <Link href="/profil" aria-label={`Profil ${displayName}`} className={`shrink-0 rounded-full ${FOCUS_CANVAS}`}>
            <Avatar initial={initial} />
          </Link>
        </header>

        <main
          id="main-content"
          tabIndex={-1}
          className={
            fitScreen
              ? "mx-auto flex min-h-0 w-full max-w-[1280px] flex-1 flex-col px-4 pt-1 pb-24 outline-none sm:px-8 lg:pt-1 lg:pb-6"
              : "mx-auto w-full max-w-[1280px] flex-1 px-4 pt-2 pb-28 outline-none sm:px-8 lg:pt-2 lg:pb-10"
          }
        >
          {/* Mobile page header (desktop renders it in the top bar; single <h1> in DOM) */}
          {title && !isDesktop && (
            <div className="mb-3 flex items-center justify-between gap-3 sm:mb-4 lg:hidden">
              <h1 className="min-w-0 truncate text-[26px] font-semibold leading-tight tracking-[-0.02em] text-ink-950 sm:text-[30px]">
                {title}
              </h1>
              {action && actionBesideTitle && <div className="flex shrink-0 items-center gap-2">{action}</div>}
            </div>
          )}
          {action && !inlineAction && !(actionBesideTitle && !isDesktop) && (
            <div
              className={`mb-5 w-full [&>*]:w-full sm:[&>*]:w-auto sm:justify-end ${
                hideActionOnMobile ? "hidden lg:flex" : "flex"
              }`}
            >
              {action}
            </div>
          )}
          {children}
        </main>
      </div>

      {/* Mobile floating tab bar (visible labels on all tabs for clear discoverability) */}
      <nav
        aria-label="Navigasi bawah"
        data-tour="nav"
        className="fixed inset-x-2.5 bottom-[max(10px,env(safe-area-inset-bottom))] z-30 lg:hidden"
      >
        <div className="glass-light grid grid-cols-5 items-center gap-1 rounded-[28px] p-1.5 shadow-float">
          {MOBILE_TABS.map((tab) => {
            const active = isActive(pathname, tab.href);
            const Icon = tab.icon;
            return (
              <Link
                key={tab.href}
                href={tab.href}
                data-tour={tab.tour}
                aria-current={active ? "page" : undefined}
                className={`press flex min-h-[52px] min-w-0 flex-col items-center justify-center gap-0.5 rounded-2xl px-1 py-1.5 text-[11px] font-semibold leading-none transition-colors ${FOCUS} ${
                  active
                    ? "bg-forest text-white shadow-xs"
                    : "text-ink-600 hover:bg-ink-100/70 hover:text-ink-950"
                }`}
              >
                <Icon aria-hidden="true" className="h-[19px] w-[19px] shrink-0" strokeWidth={active ? 2.1 : 1.75} />
                <span className="max-w-full truncate">{tab.label}</span>
              </Link>
            );
          })}
          <button
            type="button"
            onClick={() => setSheetOpen(true)}
            aria-haspopup="dialog"
            aria-expanded={sheetOpen}
            className={`press flex min-h-[52px] min-w-0 flex-col items-center justify-center gap-0.5 rounded-2xl px-1 py-1.5 text-[11px] font-semibold leading-none transition-colors cursor-pointer ${FOCUS} ${
              moreActive
                ? "bg-forest text-white shadow-xs"
                : "text-ink-600 hover:bg-ink-100/70 hover:text-ink-950"
            }`}
          >
            <Ellipsis aria-hidden="true" className="h-[19px] w-[19px] shrink-0" strokeWidth={moreActive ? 2.1 : 1.75} />
            <span className="max-w-full truncate">Lainnya</span>
          </button>
        </div>
      </nav>

      {/* Mobile "Lainnya" bottom sheet */}
      {sheetOpen && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Menu Asupin">
          <div className="absolute inset-0 bg-ink-950/40 backdrop-blur-[2px]" aria-hidden="true" onClick={() => setSheetOpen(false)} />
          <div
            ref={sheetRef}
            tabIndex={-1}
            className="anim-rise absolute inset-x-0 bottom-0 flex max-h-[88dvh] flex-col rounded-t-3xl bg-surface shadow-float outline-none"
          >
            <div className="flex shrink-0 justify-center pt-2.5">
              <span aria-hidden="true" className="h-1 w-10 rounded-full bg-ink-200" />
            </div>
            <div className="flex shrink-0 items-center gap-3 px-5 pt-3 pb-4">
              <Avatar initial={initial} />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-ink-950">{displayName}</p>
                {budgetLine && <p className="num truncate text-[12px] text-ink-500">{budgetLine}</p>}
              </div>
              <button
                ref={sheetCloseRef}
                type="button"
                aria-label="Tutup menu"
                onClick={() => setSheetOpen(false)}
                className={`press inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-surface text-ink-700 ring-1 ring-ink-100 transition-colors hover:bg-ink-50 cursor-pointer ${FOCUS}`}
              >
                <X aria-hidden="true" className="h-[18px] w-[18px]" strokeWidth={1.75} />
              </button>
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-[calc(env(safe-area-inset-bottom)+20px)]">
              <LocationPill
                label={displayLocationLabel(location)}
                locating={locating}
                onChange={() => {
                  setSheetOpen(false);
                  setLocationModalOpen(true);
                }}
              />
              <nav aria-label="Menu lengkap" className="mt-5">
                <GroupedNav pathname={pathname} onNavigate={() => setSheetOpen(false)} roomy />
              </nav>
              {isAdmin && (
                <Link
                  href="/admin"
                  onClick={() => setSheetOpen(false)}
                  className={`press mt-5 flex h-11 items-center gap-3 rounded-full bg-ink-50 px-3.5 text-sm font-medium text-ink-950 transition-colors hover:bg-ink-100 ${FOCUS}`}
                >
                  <LayoutDashboard aria-hidden="true" className="h-[18px] w-[18px] shrink-0 text-brand" strokeWidth={1.75} />
                  <span className="flex-1 truncate">Panel admin</span>
                  <ChevronRight aria-hidden="true" className="h-4 w-4 shrink-0 text-ink-400" strokeWidth={1.75} />
                </Link>
              )}
              <div className="mt-5 grid grid-cols-2 gap-2 border-t border-ink-100 pt-4">
                <button
                  type="button"
                  onClick={openGuide}
                  className={`press flex h-11 items-center justify-center gap-2 rounded-full bg-surface text-sm font-semibold text-ink-900 ring-1 ring-ink-200 hover:bg-ink-50 cursor-pointer ${FOCUS}`}
                >
                  <HelpCircle aria-hidden="true" className="h-4 w-4 text-brand" strokeWidth={1.75} />
                  Panduan
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSheetOpen(false);
                    logout();
                  }}
                  className={`press flex h-11 items-center justify-center gap-2 rounded-full bg-coral-soft text-sm font-semibold text-ink-950 hover:brightness-95 cursor-pointer ${FOCUS}`}
                >
                  <LogOut aria-hidden="true" className="h-4 w-4 text-coral" strokeWidth={1.75} />
                  Keluar
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      <LocationModal open={locationModalOpen} onClose={() => setLocationModalOpen(false)} />
    </div>
  );
}
