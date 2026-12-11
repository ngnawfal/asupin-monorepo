"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  ArrowLeft,
  Bell,
  BookOpen,
  History,
  LayoutDashboard,
  LogOut,
  Rocket,
  ShieldCheck,
  ShieldX,
  Store,
  Users,
  type LucideIcon,
} from "lucide-react";
import { ButtonLink, IconButton, LogoMark } from "@/components/ds";
import { useApp } from "@/components/providers/AppProvider";
import { displayEmail } from "@/lib/format";
import { AdminContext } from "./hooks";

type NavItem = { href: string; label: string; icon: LucideIcon };

const NAV: NavItem[] = [
  { href: "/admin", label: "Ringkasan", icon: LayoutDashboard },
  { href: "/admin/pengguna", label: "Pengguna", icon: Users },
  { href: "/admin/warung", label: "Warung & menu", icon: Store },
  { href: "/admin/tips", label: "Tips edukasi", icon: BookOpen },
  { href: "/admin/medical-guard", label: "Medical Guard", icon: ShieldCheck },
  { href: "/admin/notifikasi", label: "Notifikasi", icon: Bell },
  { href: "/admin/update", label: "Update aplikasi", icon: Rocket },
  { href: "/admin/log", label: "Log aktivitas", icon: History },
];

const FOCUS =
  "outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 focus-visible:ring-offset-surface";
const FOCUS_CANVAS =
  "outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 focus-visible:ring-offset-canvas";

function isActive(pathname: string, href: string) {
  if (href === "/admin") return pathname === "/admin";
  return pathname === href || pathname.startsWith(`${href}/`);
}

function AdminBadge() {
  return (
    <span className="inline-flex h-6 items-center rounded-full bg-lime px-2.5 text-[11px] font-semibold text-forest">
      Admin
    </span>
  );
}

/** Same desktop frame as the app (rounded 32 px canvas, white sidebar) so admin feels like part of Asupin. */
function Frame({ sidebar, children }: { sidebar?: ReactNode; children: ReactNode }) {
  return (
    <div className="flex min-h-dvh min-w-0 bg-canvas text-ink-950 lg:m-3 lg:h-[calc(100dvh-24px)] lg:min-h-0 lg:overflow-hidden lg:rounded-[32px] lg:shadow-float lg:ring-1 lg:ring-white/80">
      {sidebar}
      <div className="relative flex min-w-0 flex-1 flex-col lg:overflow-y-auto">{children}</div>
    </div>
  );
}

function ShellSkeleton() {
  return (
    <Frame
      sidebar={
        <aside className="hidden w-[248px] shrink-0 flex-col gap-2 rounded-l-[32px] border-r border-ink-100 bg-surface p-4 lg:flex">
          <div className="skeleton mb-4 h-10 w-32 rounded-full" />
          {NAV.map((n) => (
            <div key={n.href} className="skeleton h-11 rounded-full" />
          ))}
        </aside>
      }
    >
      <div className="mx-auto w-full max-w-[1280px] space-y-5 px-5 py-6 sm:px-8" aria-busy="true" aria-label="Memuat panel admin">
        <div className="skeleton h-9 w-56 rounded-full" />
        <div className="skeleton h-4 w-80 max-w-full rounded-full" />
        <div className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="skeleton h-[84px] rounded-3xl" />
          ))}
        </div>
        <div className="skeleton h-72 rounded-3xl" />
      </div>
    </Frame>
  );
}

function ForbiddenCard() {
  return (
    <Frame>
      <div className="flex flex-1 items-center justify-center px-5 py-10">
        <div className="anim-rise w-full max-w-md rounded-3xl bg-surface p-6 text-center card-raise sm:p-8">
          <span className="hatch mx-auto flex h-20 w-20 items-center justify-center rounded-full" aria-hidden="true">
            <span className="flex h-12 w-12 items-center justify-center rounded-full bg-surface text-coral shadow-card">
              <ShieldX className="h-5 w-5" strokeWidth={1.75} />
            </span>
          </span>
          <h1 className="mt-5 text-[22px] font-semibold tracking-[-0.02em] text-ink-950">Halaman ini khusus admin</h1>
          <p className="mt-2 text-sm leading-relaxed text-ink-600">
            Akunmu belum punya akses admin. Minta admin lain menjadikanmu admin, lalu masuk ulang.
          </p>
          <ButtonLink href="/beranda" className="mt-6">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Kembali ke aplikasi
          </ButtonLink>
        </div>
      </div>
    </Frame>
  );
}

export function AdminShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, profile, authReady, isAuthenticated, logout } = useApp();
  const [forbidden, setForbidden] = useState(false);
  const mobileNavRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (authReady && !isAuthenticated) router.replace("/login");
  }, [authReady, isAuthenticated, router]);

  // Keep the active pill visible in the scrollable mobile nav.
  useEffect(() => {
    const active = mobileNavRef.current?.querySelector<HTMLElement>('[aria-current="page"]');
    active?.scrollIntoView({ block: "nearest", inline: "center" });
  }, [pathname]);

  const markForbidden = useCallback(() => setForbidden(true), []);
  const ctx = useMemo(
    () => ({ markForbidden, meId: user?.id ?? null, meEmail: profile?.email ?? user?.email ?? null }),
    [markForbidden, user?.id, user?.email, profile?.email],
  );

  if (!authReady || !isAuthenticated) return <ShellSkeleton />;

  const role = profile?.role ?? user?.role;
  if (forbidden || role !== "admin") return <ForbiddenCard />;

  const displayName = profile?.name || user?.name || "Admin";
  const initial = displayName.charAt(0).toUpperCase();

  return (
    <AdminContext.Provider value={ctx}>
      <Frame
        sidebar={
          <aside className="hidden lg:flex lg:w-[248px] lg:shrink-0 lg:flex-col rounded-l-[32px] border-r border-ink-100 bg-surface">
            <Link href="/admin" className={`mx-4 mt-4 mb-4 flex items-center gap-3 self-start rounded-full pr-3 ${FOCUS}`}>
              <LogoMark size={40} />
              <span className="text-[19px] font-semibold tracking-[-0.02em] text-ink-950">Asupin</span>
              <AdminBadge />
            </Link>

            <nav aria-label="Menu admin" className="min-h-0 flex-1 overflow-y-auto px-4 py-1.5">
              <ul className="space-y-0.5">
                {NAV.map((item) => {
                  const active = isActive(pathname, item.href);
                  const Icon = item.icon;
                  return (
                    <li key={item.href}>
                      <Link
                        href={item.href}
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
                        {active && <span aria-hidden="true" className="h-1.5 w-1.5 shrink-0 rounded-full bg-lime" />}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </nav>

            <Link
              href="/beranda"
              className={`press mx-4 mt-2 flex h-11 items-center gap-3 rounded-full bg-ink-50 px-3.5 text-sm font-medium text-ink-800 transition-colors hover:bg-ink-100 hover:text-ink-950 ${FOCUS}`}
            >
              <ArrowLeft aria-hidden="true" className="h-[18px] w-[18px] shrink-0 text-brand" strokeWidth={1.75} />
              Kembali ke aplikasi
            </Link>

            <div className="mx-4 mt-3 mb-4 flex items-center gap-3 border-t border-ink-100 pt-3">
              <span
                aria-hidden="true"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-mint text-sm font-semibold text-forest ring-2 ring-surface"
              >
                {initial}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold text-ink-950">{displayName}</span>
                <span className="block truncate text-[12px] text-ink-500">{displayEmail(profile?.email ?? user?.email)}</span>
              </span>
              <IconButton label="Keluar" onClick={() => logout()} className="focus-visible:ring-offset-surface">
                <LogOut aria-hidden="true" className="h-[18px] w-[18px] text-coral" strokeWidth={1.75} />
              </IconButton>
            </div>
          </aside>
        }
      >
        {/* Mobile top bar + scrollable pill nav */}
        <header className="sticky top-0 z-20 bg-canvas/85 backdrop-blur-md lg:hidden">
          <div className="flex h-16 items-center gap-2 px-4">
            <Link href="/admin" aria-label="Panel admin Asupin" className={`flex min-w-0 items-center gap-2 rounded-full ${FOCUS_CANVAS}`}>
              <LogoMark size={36} />
              <span className="truncate text-base font-semibold tracking-[-0.02em] text-ink-950">Asupin</span>
              <AdminBadge />
            </Link>
            <Link
              href="/beranda"
              aria-label="Kembali ke aplikasi"
              title="Kembali ke aplikasi"
              className={`press ml-auto inline-flex h-10 shrink-0 items-center gap-1.5 rounded-full bg-surface px-3.5 text-[13px] font-semibold text-ink-900 ring-1 ring-ink-100 hover:bg-ink-50 ${FOCUS_CANVAS}`}
            >
              <ArrowLeft aria-hidden="true" className="h-4 w-4 text-brand" strokeWidth={1.75} />
              Aplikasi
            </Link>
          </div>
          <nav aria-label="Menu admin" className="border-b border-ink-100/80">
            <div
              ref={mobileNavRef}
              className="flex gap-1.5 overflow-x-auto px-4 pb-3 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
            >
              {NAV.map((item) => {
                const active = isActive(pathname, item.href);
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    aria-current={active ? "page" : undefined}
                    className={`press inline-flex h-10 shrink-0 items-center gap-2 rounded-full px-3.5 text-[13px] font-semibold transition-colors ${FOCUS_CANVAS} ${
                      active ? "bg-forest text-white" : "bg-surface text-ink-700 ring-1 ring-ink-100 hover:bg-ink-50"
                    }`}
                  >
                    <Icon aria-hidden="true" className="h-4 w-4 shrink-0" strokeWidth={1.75} />
                    {item.label}
                  </Link>
                );
              })}
            </div>
          </nav>
        </header>

        <main className="mx-auto w-full min-w-0 max-w-[1280px] flex-1 px-5 pt-5 pb-12 sm:px-8 lg:pt-8 lg:pb-10">
          {children}
        </main>
      </Frame>
    </AdminContext.Provider>
  );
}
