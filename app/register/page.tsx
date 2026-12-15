"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Eye, EyeOff, Loader2, UserRound } from "lucide-react";
import { api, ApiError } from "@/lib/api";
import { useApp } from "@/components/providers/AppProvider";
import { buttonClass } from "@/components/ds";
import {
  AuthError,
  AuthField,
  AuthLayout,
  ProgressSteps,
  authInputCompactClass,
} from "@/components/layout/AuthLayout";

type Field = "name" | "email" | "password" | "confirm";

function validate(v: Record<Field, string>): Partial<Record<Field, string>> {
  const errors: Partial<Record<Field, string>> = {};
  if (!v.name.trim()) errors.name = "Isi nama atau panggilanmu.";
  if (!/^\S+@\S+\.\S+$/.test(v.email.trim())) errors.email = "Format email belum benar.";
  if (v.password.length < 8) errors.password = "Password minimal 8 karakter.";
  if (v.confirm !== v.password) errors.confirm = "Password belum sama.";
  return errors;
}

export default function RegisterPage() {
  const router = useRouter();
  const {
    isAuthenticated,
    authReady,
    setSessionFromAuth,
    applyPolinesLocation,
    toast,
  } = useApp();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [guestLoading, setGuestLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  // Set once this page routes on its own, so the "already signed in" redirect does not race it.
  const navigatingRef = useRef(false);

  useEffect(() => {
    if (authReady && isAuthenticated && !navigatingRef.current) {
      router.replace("/beranda");
    }
  }, [authReady, isAuthenticated, router]);

  function clearError(field: Field) {
    if (!fieldErrors[field]) return;
    setFieldErrors((prev) => {
      const next = { ...prev };
      delete next[field];
      return next;
    });
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    const errors = validate({ name, email, password, confirm });
    setFieldErrors(errors as Record<string, string>);
    if (Object.keys(errors).length > 0) {
      const first = (["name", "email", "password", "confirm"] as Field[]).find((f) => errors[f]);
      if (first) document.getElementById(`reg-${first}`)?.focus();
      return;
    }

    setSubmitting(true);
    try {
      const res = await api.register({
        name: name.trim(),
        email: email.trim(),
        password,
      });
      navigatingRef.current = true;
      setSessionFromAuth(res);
      toast(`Akun dibuat. Halo, ${res.user.name}! Tinggal isi profil gizimu.`, "success");
      router.replace("/onboarding");
    } catch (err) {
      if (err instanceof ApiError) {
        setErrorMsg(err.message);
        if (err.fields) setFieldErrors(err.fields);
      } else {
        setErrorMsg("Gagal mendaftar. Coba periksa data kamu.");
      }
    } finally {
      setSubmitting(false);
    }
  }

  async function handleGuest() {
    setGuestLoading(true);
    setErrorMsg(null);
    setFieldErrors({});
    try {
      const res = await api.guestLogin();
      navigatingRef.current = true;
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

  const busy = submitting || guestLoading;
  const describedBy = (field: Field) => (fieldErrors[field] ? `reg-${field}-error` : undefined);

  return (
    <AuthLayout
      compact
      title="Buat akun Asupin"
      subtitle="Cukup nama, email dan password. Profil gizi kamu isi di langkah berikutnya."
    >
      <div className="mb-4">
        <ProgressSteps compact steps={["Akun", "Profil gizi"]} current={0} />
      </div>

      <AuthError message={errorMsg} />

      <form onSubmit={handleSubmit} noValidate className="space-y-3">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <AuthField compact id="reg-name" label="Nama atau panggilan" error={fieldErrors.name}>
            <input
              id="reg-name"
              type="text"
              required
              autoComplete="name"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                clearError("name");
              }}
              placeholder="Contoh: Budi"
              aria-invalid={Boolean(fieldErrors.name)}
              aria-describedby={describedBy("name")}
              className={authInputCompactClass}
            />
          </AuthField>

          <AuthField compact id="reg-email" label="Email" error={fieldErrors.email}>
            <input
              id="reg-email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                clearError("email");
              }}
              placeholder="budi@kampus.ac.id"
              aria-invalid={Boolean(fieldErrors.email)}
              aria-describedby={describedBy("email")}
              className={authInputCompactClass}
            />
          </AuthField>
        </div>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 sm:gap-3">
          <AuthField compact id="reg-password" label="Password" error={fieldErrors.password}>
            <div className="relative">
              <input
                id="reg-password"
                type={showPassword ? "text" : "password"}
                required
                minLength={8}
                autoComplete="new-password"
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  clearError("password");
                }}
                placeholder="Min. 8 karakter"
                aria-invalid={Boolean(fieldErrors.password)}
                aria-describedby={describedBy("password")}
                className={`${authInputCompactClass} pr-11`}
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? "Sembunyikan password" : "Tampilkan password"}
                aria-pressed={showPassword}
                className="absolute right-1.5 top-1/2 flex h-9 w-9 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full text-ink-500 transition-colors hover:bg-ink-100 hover:text-ink-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </AuthField>

          <AuthField compact id="reg-confirm" label="Ulangi password" error={fieldErrors.confirm}>
            <input
              id="reg-confirm"
              type={showPassword ? "text" : "password"}
              required
              autoComplete="new-password"
              value={confirm}
              onChange={(e) => {
                setConfirm(e.target.value);
                clearError("confirm");
              }}
              placeholder="Ketik ulang"
              aria-invalid={Boolean(fieldErrors.confirm)}
              aria-describedby={describedBy("confirm")}
              className={authInputCompactClass}
            />
          </AuthField>
        </div>

        <button
          type="submit"
          disabled={busy}
          aria-busy={submitting}
          className={buttonClass("primary", "md", "mt-1 w-full")}
        >
          {submitting ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Membuat akun…
            </>
          ) : (
            <>
              Buat akun
              <ArrowRight className="h-4 w-4" />
            </>
          )}
        </button>
      </form>

      <div className="my-3.5 flex items-center gap-3" aria-hidden="true">
        <span className="h-px flex-1 bg-ink-100" />
        <span className="text-[12px] font-medium text-ink-500">atau lihat dulu</span>
        <span className="h-px flex-1 bg-ink-100" />
      </div>

      <button
        type="button"
        onClick={handleGuest}
        disabled={busy}
        aria-busy={guestLoading}
        aria-describedby="reg-guest-note"
        className={buttonClass("secondary", "md", "w-full")}
      >
        {guestLoading ? (
          <Loader2 className="h-4 w-4 animate-spin" />
        ) : (
          <UserRound className="h-4 w-4 text-brand" />
        )}
        Coba sebagai tamu
      </button>
      <p id="reg-guest-note" className="mt-1.5 text-center text-[12px] leading-snug text-ink-500">
        Tanpa daftar. Berisi profil contoh (maag/GERD + alergi kacang) dan dihapus otomatis dalam 24 jam.
      </p>

      <p className="mt-4 border-t border-ink-100 pt-3.5 text-center text-sm text-ink-600">
        Sudah punya akun?{" "}
        <Link
          href="/login"
          className="rounded-full font-semibold text-brand underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2"
        >
          Masuk
        </Link>
      </p>
    </AuthLayout>
  );
}
