"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Eye, EyeOff, Loader2, UserRound } from "lucide-react";
import { api, ApiError } from "@/lib/api";
import { useApp } from "@/components/providers/AppProvider";
import {
  AuthError,
  AuthField,
  AuthLayout,
  ProgressSteps,
  authInputClass,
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
      router.replace("/");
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

  const busy = submitting || guestLoading;
  const describedBy = (field: Field) => (fieldErrors[field] ? `reg-${field}-error` : undefined);

  return (
    <AuthLayout
      title="Buat akun Asupin"
      subtitle="Cukup nama, email dan password. Profil gizi kamu isi di langkah berikutnya."
    >
      <div className="mb-7">
        <ProgressSteps steps={["Akun", "Profil gizi"]} current={0} />
      </div>

      <AuthError message={errorMsg} />

      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <AuthField id="reg-name" label="Nama atau panggilan" error={fieldErrors.name}>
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
            className={authInputClass}
          />
        </AuthField>

        <AuthField id="reg-email" label="Email" error={fieldErrors.email}>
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
            className={authInputClass}
          />
        </AuthField>

        <AuthField
          id="reg-password"
          label="Password"
          error={fieldErrors.password}
          hint="Minimal 8 karakter."
        >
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
              aria-invalid={Boolean(fieldErrors.password)}
              aria-describedby={describedBy("password")}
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

        <AuthField id="reg-confirm" label="Ulangi password" error={fieldErrors.confirm}>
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
            aria-invalid={Boolean(fieldErrors.confirm)}
            aria-describedby={describedBy("confirm")}
            className={authInputClass}
          />
        </AuthField>

        <button
          type="submit"
          disabled={busy}
          aria-busy={submitting}
          className="press mt-6 flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-brand px-4 py-3 text-sm font-medium text-white transition-colors hover:bg-brand-deep focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 disabled:opacity-60"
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

      <div className="mt-8 space-y-3 border-t border-ink-100 pt-6 text-sm text-ink-700">
        <p>
          Sudah punya akun?{" "}
          <Link
            href="/login"
            className="font-medium text-brand underline-offset-4 hover:underline focus-visible:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand"
          >
            Masuk
          </Link>
        </p>
        <p className="flex flex-wrap items-center gap-x-1.5">
          Mau lihat dulu?
          <button
            type="button"
            onClick={handleGuest}
            disabled={busy}
            aria-busy={guestLoading}
            className="inline-flex cursor-pointer items-center gap-1.5 font-medium text-ink-900 underline decoration-ink-300 underline-offset-4 hover:decoration-ink-900 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand disabled:opacity-60"
          >
            {guestLoading ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <UserRound className="h-3.5 w-3.5 text-ink-500" />
            )}
            Coba sebagai tamu (tanpa daftar)
          </button>
        </p>
        <p className="text-[13px] leading-relaxed text-ink-500">
          Akun tamu berisi profil contoh (maag/GERD + alergi kacang) dan dihapus
          otomatis dalam 24 jam.
        </p>
      </div>
    </AuthLayout>
  );
}
