"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Leaf,
  Loader2,
  Lock,
  Mail,
  UserRound,
  ShieldCheck,
  Sparkles,
  Wallet,
} from "lucide-react";
import { api, ApiError } from "@/lib/api";
import { useApp } from "@/components/providers/AppProvider";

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

  return (
    <div className="min-h-screen bg-[#f4faf7] flex flex-col lg:flex-row">
      {/* Left Brand Panel */}
      <div className="lg:w-5/12 bg-gradient-to-br from-[#1b7a56] via-[#156949] to-[#0e4e36] text-white p-8 sm:p-12 flex flex-col justify-between">
        <div>
          <div className="inline-flex items-center gap-3">
            <div className="h-11 w-11 rounded-2xl bg-white/15 backdrop-blur flex items-center justify-center border border-white/20">
              <Leaf className="h-6 w-6 text-emerald-100" />
            </div>
            <div>
              <p className="text-xl font-bold tracking-tight">Asupin</p>
              <p className="text-xs text-emerald-100/80">
                Rekomendasi Gizi & Budget Mahasiswa
              </p>
            </div>
          </div>

          <h1 className="mt-10 text-3xl sm:text-4xl font-bold leading-tight tracking-tight">
            Dengan uang segini dan di sini, sebaiknya makan apa?
          </h1>
          <p className="mt-4 text-emerald-100/90 text-sm sm:text-base leading-relaxed">
            Asupin mencocokkan budget harian, lokasi warung terdekat, dan
            riwayat kesehatanmu lewat aturan Medical Guard yang terverifikasi.
          </p>
        </div>

        <div className="mt-10 grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-1 gap-3.5">
          <div className="flex items-start gap-3 rounded-2xl bg-white/10 border border-white/15 p-3.5">
            <ShieldCheck className="h-5 w-5 text-emerald-200 shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-semibold">Medical Guard Deterministik</p>
              <p className="text-xs text-emerald-100/80 mt-0.5">
                Alergi selalu dikecualikan; peringatan otomatis untuk maag,
                diabetes, hipertensi, kolesterol, dan asam urat.
              </p>
            </div>
          </div>
          <div className="flex items-start gap-3 rounded-2xl bg-white/10 border border-white/15 p-3.5">
            <Wallet className="h-5 w-5 text-emerald-200 shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-semibold">Mode Tanggal Tua</p>
              <p className="text-xs text-emerald-100/80 mt-0.5">
                Rencana makan 1–14 hari dari warung sekitar dan resep masak kos
                sesuai sisa uangmu.
              </p>
            </div>
          </div>
          <div className="flex items-start gap-3 rounded-2xl bg-white/10 border border-white/15 p-3.5">
            <Sparkles className="h-5 w-5 text-emerald-200 shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-semibold">Asisten AI & Tracker</p>
              <p className="text-xs text-emerald-100/80 mt-0.5">
                Tanya rekomendasi pakai bahasa santai atau catat makanan cukup
                dari teks bebas.
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Right Form Panel */}
      <div className="flex-1 flex items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-md bg-white rounded-3xl shadow-sm border border-emerald-100 p-7 sm:p-9">
          <div className="mb-6">
            <h2 className="text-2xl font-bold text-emerald-950">
              Masuk ke Akun
            </h2>
            <p className="text-sm text-emerald-800/75 mt-1">
              Lanjutkan pantau gizi dan budget makan harianmu.
            </p>
          </div>

          {errorMsg && (
            <div className="mb-5 rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700">
              {errorMsg}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-emerald-900 mb-1.5">
                Email
              </label>
              <div className="relative">
                <Mail className="h-4 w-4 text-emerald-600 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="nama@email.com"
                  className="w-full rounded-xl border border-emerald-200 pl-10 pr-4 py-2.5 text-sm text-emerald-950 placeholder:text-emerald-800/40 focus:outline-none focus:ring-2 focus:ring-[#1b7a56]"
                />
              </div>
              {fieldErrors.email && (
                <p className="text-xs text-red-600 mt-1">{fieldErrors.email}</p>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-emerald-900 mb-1.5">
                Password
              </label>
              <div className="relative">
                <Lock className="h-4 w-4 text-emerald-600 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimal 8 karakter"
                  className="w-full rounded-xl border border-emerald-200 pl-10 pr-4 py-2.5 text-sm text-emerald-950 placeholder:text-emerald-800/40 focus:outline-none focus:ring-2 focus:ring-[#1b7a56]"
                />
              </div>
              {fieldErrors.password && (
                <p className="text-xs text-red-600 mt-1">
                  {fieldErrors.password}
                </p>
              )}
            </div>

            <button
              type="submit"
              disabled={loading || guestLoading}
              className="w-full py-3 px-4 rounded-xl bg-[#1b7a56] hover:bg-[#146345] text-white font-semibold text-sm flex items-center justify-center gap-2 shadow-sm transition-colors cursor-pointer disabled:opacity-60"
            >
              {loading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <>
                  Masuk
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>
          </form>

          <div className="mt-4">
            <button
              type="button"
              onClick={handleGuest}
              disabled={loading || guestLoading}
              className="press w-full py-2.5 px-4 rounded-xl border border-emerald-200 bg-white hover:bg-emerald-50 text-[#1b7a56] font-semibold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1b7a56]"
            >
              {guestLoading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <UserRound className="h-4 w-4" />
              )}
              Coba sebagai tamu (tanpa daftar)
            </button>
            <p className="mt-2 text-[11px] leading-relaxed text-emerald-800/70 text-center">
              Akun tamu berisi profil contoh (maag/GERD + alergi kacang) dan
              dihapus otomatis dalam 24 jam.
            </p>
          </div>

          <div className="mt-6 pt-6 border-t border-emerald-100 text-center text-sm text-emerald-900/80">
            Belum punya akun Asupin?{" "}
            <Link
              href="/register"
              className="font-semibold text-[#1b7a56] hover:text-emerald-800 underline underline-offset-2"
            >
              Daftar sekarang
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
