"use client";

import { ArrowRight, Loader2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button, ButtonLink, type ButtonSize, type ButtonVariant } from "@/components/ds";
import { useApp } from "@/components/providers/AppProvider";
import { api, ApiError } from "@/lib/api";

const FOCUS =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 focus-visible:ring-offset-canvas";

/**
 * The one primary call to action of the landing page. Visitors start a guest session in one tap
 * (no sign-up) and land on the dashboard; signed-in users get a link back to their dashboard.
 */
export function StartButton({
  size = "lg",
  variant = "primary",
  className = "",
}: {
  size?: ButtonSize;
  variant?: ButtonVariant;
  className?: string;
}) {
  const { authReady, isAuthenticated, setSessionFromAuth, applyPolinesLocation, toast } = useApp();
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  if (authReady && isAuthenticated) {
    return (
      <ButtonLink href="/beranda" size={size} variant={variant} className={className}>
        Buka dasbor
        <ArrowRight className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
      </ButtonLink>
    );
  }

  async function start() {
    setBusy(true);
    try {
      const res = await api.guestLogin();
      setSessionFromAuth(res);
      applyPolinesLocation();
      toast(res.notice || `Selamat datang, ${res.user.name}!`, res.notice ? "info" : "success");
      router.push("/beranda");
    } catch (err) {
      setBusy(false);
      if (err instanceof ApiError && err.status === 404) {
        router.push("/register");
        return;
      }
      toast(err instanceof ApiError ? err.message : "Gagal memulai. Coba lagi sebentar lagi.", "error");
    }
  }

  return (
    <Button size={size} variant={variant} className={className} onClick={start} disabled={busy} aria-busy={busy}>
      {busy && <Loader2 className="h-4 w-4 animate-spin" strokeWidth={2} aria-hidden="true" />}
      Coba sekarang
      {!busy && <ArrowRight className="h-4 w-4" strokeWidth={2} aria-hidden="true" />}
    </Button>
  );
}

/** Secondary action next to StartButton: create an account. Hidden for signed-in users. */
export function SignUpLink({
  variant = "secondary",
  size = "lg",
  className = "",
}: {
  variant?: ButtonVariant;
  size?: ButtonSize;
  className?: string;
}) {
  const { authReady, isAuthenticated } = useApp();
  if (authReady && isAuthenticated) return null;
  return (
    <ButtonLink href="/register" variant={variant} size={size} className={className}>
      Buat akun
    </ButtonLink>
  );
}

/** Top bar actions: sign in + start (guests) or dashboard (signed in). */
export function NavActions() {
  const { authReady, isAuthenticated } = useApp();
  const signedIn = authReady && isAuthenticated;
  return (
    <div className="flex items-center gap-1.5">
      {!signedIn && (
        <Link
          href="/login"
          className={`hidden h-10 items-center rounded-full px-4 text-sm font-semibold text-ink-800 transition-colors hover:bg-ink-100/70 sm:inline-flex ${FOCUS}`}
        >
          Masuk
        </Link>
      )}
      <StartButton size="sm" className="h-10 px-4" />
    </div>
  );
}
