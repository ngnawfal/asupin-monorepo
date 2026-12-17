"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Eye, EyeOff, Loader2 } from "lucide-react";
import { api, ApiError } from "@/lib/api";
import { useApp } from "@/components/providers/AppProvider";
import { buttonClass } from "@/components/ds";
import { GOOGLE_CLIENT_ID, GoogleSignIn } from "@/components/auth/GoogleSignIn";
import { useGoogleLogin } from "@/components/auth/useGoogleLogin";
import {
  AuthDivider,
  AuthError,
  AuthField,
  AuthLayout,
  GuestOption,
  authInputClass,
  authLinkClass,
} from "@/components/layout/AuthLayout";

const TOGGLE_CLASS =
  "absolute right-2 top-1/2 flex h-9 w-9 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full text-ink-500 transition-colors hover:bg-ink-100 hover:text-ink-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand";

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

  const google = useGoogleLogin({
    onStart: () => {
      setErrorMsg(null);
      setFieldErrors({});
    },
    onError: setErrorMsg,
  });

  useEffect(() => {
    if (authReady && isAuthenticated) {
      router.replace("/beranda");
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
      router.replace("/beranda");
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
      router.replace("/beranda");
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

  const busy = loading || guestLoading || google.loading;

  return (
    <AuthLayout
      narrow
      title="Masuk ke Asupin"
      footer={
        <>
          Belum punya akun?{" "}
          <Link href="/register" className={authLinkClass}>
            Daftar sekarang
          </Link>
        </>
      }
    >
      <AuthError message={errorMsg} />

      <form onSubmit={handleSubmit} className="space-y-5">
        <AuthField id="login-email" label="Email" error={fieldErrors.email}>
          <input
            id="login-email"
            type="email"
            required
            autoComplete="email"
            inputMode="email"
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
              className={`${authInputClass} pr-12`}
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              aria-label={showPassword ? "Sembunyikan password" : "Tampilkan password"}
              aria-pressed={showPassword}
              className={TOGGLE_CLASS}
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
        </AuthField>

        <button
          type="submit"
          disabled={busy}
          aria-busy={loading}
          className={buttonClass("primary", "lg", "!mt-6 w-full")}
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

      <AuthDivider>atau</AuthDivider>

      <div className="space-y-3">
        {GOOGLE_CLIENT_ID && (
          <GoogleSignIn mode="signin" busy={google.loading} onCredential={google.submit} />
        )}
        <GuestOption id="guest-note" busy={busy} loading={guestLoading} onClick={handleGuest} />
      </div>
    </AuthLayout>
  );
}
