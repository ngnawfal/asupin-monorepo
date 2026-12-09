"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Eye, EyeOff, Loader2, UserRound } from "lucide-react";
import { api, ApiError } from "@/lib/api";
import { useApp } from "@/components/providers/AppProvider";
import {
  AuthError,
  AuthField,
  AuthLayout,
  authInputClass,
} from "@/components/layout/AuthLayout";

export default function LoginPage() {
  const router = useRouter();
  const {
    isAuthenticated,
    authReady,
    setSessionFromAuth,
    applyPolinesLocation,
    toast,
  } = useApp();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [guestLoading, setGuestLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (authReady && isAuthenticated) {
      router.replace("/");
    }
  }, [authReady, isAuthenticated, router]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setErrorMsg(null);
    setFieldErrors({});
    try {
      const res = await api.login(email.trim(), password);
      setSessionFromAuth(res);
      toast(`Selamat datang kembali, ${res.user.name}!`, "success");
      router.replace("/");
    } catch (err) {
      if (err instanceof ApiError) {
        setErrorMsg(err.message);
        if (err.fields) setFieldErrors(err.fields);
      } else {
        setErrorMsg("Gagal masuk. Silakan coba lagi.");
      }
    } finally {
      setLoading(false);
    }
  }

  async function handleGuest() {
    setGuestLoading(true);
    setErrorMsg(null);
    setFieldErrors({});
    try {
      const res = await api.guestLogin();
      setSessionFromAuth(res);
      applyPolinesLocation();
      toast(
        res.notice || `Selamat datang, ${res.user.name}!`,
        res.notice ? "info" : "success"
      );
      router.replace("/");
    } catch (err) {
      if (err instanceof ApiError && err.status === 404) {
        setErrorMsg("Akses tamu belum tersedia.");
      } else {
        setErrorMsg(
          err instanceof ApiError
            ? err.message
            : "Gagal masuk sebagai tamu. Silakan coba lagi."
        );
      }
    } finally {
      setGuestLoading(false);
    }
  }

  const busy = loading || guestLoading;

  return (
    <AuthLayout
      title="Masuk ke Asupin"
      subtitle="Lanjutkan pantau gizi dan budget makanmu hari ini."
    >
      <AuthError message={errorMsg} />

      <form onSubmit={handleSubmit} className="space-y-4">
        <AuthField id="login-email" label="Email" error={fieldErrors.email}>
          <input
            id="login-email"
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="nama@kampus.ac.id"
            aria-invalid={Boolean(fieldErrors.email)}
            aria-describedby={fieldErrors.email ? "login-email-error" : undefined}
            className={authInputClass}
          />
        </AuthField>

        <AuthField id="login-password" label="Password" error={fieldErrors.password}>
          <div className="relative">
            <input
              id="login-password"
              type={showPassword ? "text" : "password"}
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Minimal 8 karakter"
              aria-invalid={Boolean(fieldErrors.password)}
              aria-describedby={fieldErrors.password ? "login-password-error" : undefined}
              className={`${authInputClass} pr-11`}
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              aria-label={showPassword ? "Sembunyikan password" : "Tampilkan password"}
              aria-pressed={showPassword}
              className="absolute right-1.5 top-1/2 flex h-8 w-8 -translate-y-1/2 cursor-pointer items-center justify-center rounded-xl text-ink-500 hover:bg-ink-50 hover:text-ink-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
        </AuthField>

        <button
          type="submit"
          disabled={busy}
          aria-busy={loading}
          className="press flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-brand px-4 py-3 text-sm font-medium text-white transition-colors hover:bg-brand-deep focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 disabled:opacity-60"
        >
          {loading ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Sedang masuk…
            </>
          ) : (
            <>
              Masuk
              <ArrowRight className="h-4 w-4" />
            </>
          )}
        </button>
      </form>

      <div className="my-6 flex items-center gap-3" aria-hidden="true">
        <span className="h-px flex-1 bg-ink-100" />
        <span className="font-mono text-[11px] uppercase tracking-[0.12em] text-ink-500">atau</span>
        <span className="h-px flex-1 bg-ink-100" />
      </div>

      <button
        type="button"
        onClick={handleGuest}
        disabled={busy}
        aria-busy={guestLoading}
        aria-describedby="guest-note"
        className="press flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-ink-200 bg-surface px-4 py-2.5 text-sm font-medium text-ink-900 transition-colors hover:border-ink-300 hover:bg-paper focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand disabled:opacity-60"
      >
        {guestLoading ? (
          <Loader2 className="h-4 w-4 animate-spin" />
        ) : (
          <UserRound className="h-4 w-4 text-ink-500" />
        )}
        Coba sebagai tamu (tanpa daftar)
      </button>
      <p id="guest-note" className="mt-2 text-[13px] leading-relaxed text-ink-500">
        Akun tamu berisi profil contoh (maag/GERD + alergi kacang) dan dihapus
        otomatis dalam 24 jam.
      </p>

      <p className="mt-8 border-t border-ink-100 pt-6 text-sm text-ink-700">
        Belum punya akun?{" "}
        <Link
          href="/register"
          className="font-medium text-brand underline-offset-4 hover:underline focus-visible:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand"
        >
          Daftar sekarang
        </Link>
      </p>
    </AuthLayout>
  );
}
