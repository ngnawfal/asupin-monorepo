"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Activity,
  Flame,
  HeartPulse,
  RefreshCw,
  ShieldAlert,
  Smile,
  Sparkles,
  Utensils,
  Wallet,
} from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { Button, ButtonLink, Card, CardHeader } from "@/components/ds";
import { useApp } from "@/components/providers/AppProvider";
import {
  Panda3DAvatar,
  type PandaCondition,
} from "@/components/ui/Panda3DAvatar";
import { api, ApiError } from "@/lib/api";
import { formatRupiah } from "@/lib/format";
import type { DashboardSummary } from "@/lib/types";

const CONDITION_META: Record<
  PandaCondition,
  {
    label: string;
    badgeClass: string;
    title: string;
    description: string;
  }
> = {
  happy: {
    label: "Sehat & Aman",
    badgeClass: "bg-brand-soft text-brand-deep",
    title: "Panda lagi ceria & bertenaga!",
    description:
      "Asupan kalori dan sisa budget hari ini aman terkendali, tanpa keluhan medis aktif.",
  },
  broke: {
    label: "Uang Tipis",
    badgeClass: "bg-amber-100 text-amber-900",
    title: "Dompet lagi tipis nih...",
    description:
      "Sisa budget makan hari ini menipis. Panda lagi ngecek dompet kosong — coba Mode Tanggal Tua!",
  },
  hungry: {
    label: "Sedang Lapar",
    badgeClass: "bg-lime-soft text-ink-900 ring-1 ring-lime-deep/40",
    title: "Perut panda lagi keroncongan!",
    description:
      "Asupan kalori hari ini masih jauh dari target. Yuk cari makan terdekat yang pas sama budgetmu.",
  },
  sick: {
    label: "Kurang Fit / Medis",
    badgeClass: "bg-coral-soft text-ink-900",
    title: "Lagi butuh perhatian khusus",
    description:
      "Kamu punya catatan kondisi medis aktif. Panda lagi tiduran pakai selimut & kompres — pastikan pilih menu yang aman Medical Guard.",
  },
};

export default function KondisiPage() {
  const { profile, isAuthenticated, authReady, getFreshLocation } = useApp();

  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [previewMode, setPreviewMode] = useState<"auto" | PandaCondition>("auto");
  const [pokeCount, setPokeCount] = useState(0);

  const fetchSummary = useCallback(async () => {
    if (!isAuthenticated) return;
    setLoading(true);
    setError(null);
    try {
      const loc = await getFreshLocation();
      const data = await api.getDashboardSummary(loc.lat, loc.lng);
      setSummary(data);
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Gagal memuat data kondisi."
      );
    } finally {
      setLoading(false);
    }
  }, [getFreshLocation, isAuthenticated]);

  useEffect(() => {
    if (authReady && isAuthenticated) {
      fetchSummary();
    }
  }, [authReady, isAuthenticated, fetchSummary]);

  const gender = profile?.body.gender ?? "male";
  const medicalList = profile?.medical_conditions ?? [];

  const remainingBudget = summary?.budget.remaining_today_idr ?? profile?.daily_budget_idr ?? 0;
  const dailyBudget = summary?.budget.daily_budget_idr ?? profile?.daily_budget_idr ?? 30000;
  const isBroke = remainingBudget <= 10000 || (dailyBudget > 0 && remainingBudget < dailyBudget * 0.25);

  const consumedCal = summary?.consumed.calories ?? 0;
  const targetCal = summary?.targets.calories ?? profile?.nutrition_targets.target_kcal ?? 2000;
  const isHungry =
    summary !== null
      ? summary.consumed.entries === 0 || consumedCal < targetCal * 0.4
      : false;

  const isSick = medicalList.length > 0;

  // Determine live condition priority: sick -> broke -> hungry -> happy
  const liveCondition: PandaCondition = isSick
    ? "sick"
    : isBroke
      ? "broke"
      : isHungry
        ? "hungry"
        : "happy";

  const activeCondition: PandaCondition =
    previewMode === "auto" ? liveCondition : previewMode;
  const meta = CONDITION_META[activeCondition];

  return (
    <AppShell
      title="Kondisi Kamu"
      subtitle="Wujud panda 3D interaktif yang mencerminkan kondisi dompet, rasa lapar, dan kesehatanmu saat ini."
      action={
        <Button variant="secondary" onClick={fetchSummary} disabled={loading}>
          <RefreshCw
            className={`h-4 w-4 ${loading ? "animate-spin" : ""}`}
            aria-hidden="true"
          />
          Segarkan Kondisi
        </Button>
      }
    >
      <div className="space-y-6">
        {error && (
          <div className="rounded-2xl bg-coral-soft px-4 py-3 text-sm text-ink-800">
            {error}
          </div>
        )}

        <div className="grid items-start gap-6 lg:grid-cols-12">
          {/* Left: Interactive 3D Panda */}
          <Card className="lg:col-span-6 space-y-4">
            <CardHeader
              title={
                <span className="flex items-center gap-2">
                  <span>Panda {profile?.name || "Kamu"}</span>
                  <span
                    className={`inline-flex h-6 items-center rounded-full px-2.5 text-[11px] font-semibold ${meta.badgeClass}`}
                  >
                    {meta.label}
                  </span>
                </span>
              }
              description={`Wujud ${gender === "female" ? "Panda Betina (Pita)" : "Panda Jantan (Dasi Hijau)"} · ${
                previewMode === "auto" ? "Mengikuti data live" : "Mode pratinjau ekspresi"
              }`}
            />

            <Panda3DAvatar
              gender={gender}
              condition={activeCondition}
              userName={profile?.name}
              onPoke={() => setPokeCount((c) => c + 1)}
            />

            <div className="rounded-2xl bg-ink-50 p-4">
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm font-semibold text-ink-950">{meta.title}</p>
                {pokeCount > 0 && (
                  <span className="num text-[11px] font-medium text-brand">
                    Disapa {pokeCount}×
                  </span>
                )}
              </div>
              <p className="mt-1 text-[13px] leading-relaxed text-ink-600">
                {meta.description}
              </p>
            </div>

            {/* Condition Preview Switcher */}
            <div className="space-y-2 pt-1">
              <p className="text-[12px] font-medium text-ink-500">
                Coba lihat ekspresi kondisi lain:
              </p>
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => setPreviewMode("auto")}
                  className={`inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-xs font-semibold transition-colors cursor-pointer ${
                    previewMode === "auto"
                      ? "bg-forest text-white"
                      : "bg-ink-50 text-ink-700 hover:bg-ink-100"
                  }`}
                >
                  <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                  Live Otomatis
                </button>
                {(["happy", "broke", "hungry", "sick"] as PandaCondition[]).map(
                  (c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setPreviewMode(c)}
                      className={`inline-flex h-8 items-center rounded-full px-3 text-xs font-semibold transition-colors cursor-pointer ${
                        previewMode === c
                          ? "bg-brand text-white"
                          : "bg-ink-50 text-ink-700 hover:bg-ink-100"
                      }`}
                    >
                      {CONDITION_META[c].label}
                    </button>
                  )
                )}
              </div>
            </div>
          </Card>

          {/* Right: Live Condition Breakdown */}
          <div className="lg:col-span-6 space-y-4">
            {/* Gender & Identity */}
            <Card>
              <CardHeader
                title="Profil Wujud Panda"
                description="Jenis kelamin avatar diambil otomatis dari profil tubuhmu."
                action={
                  <span className="flex h-10 w-10 items-center justify-center rounded-full bg-brand-soft text-brand">
                    <Smile className="h-5 w-5" aria-hidden="true" />
                  </span>
                }
              />
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-2xl bg-ink-50 p-3.5">
                  <p className="text-[11px] font-medium text-ink-500">
                    Jenis Kelamin
                  </p>
                  <p className="mt-0.5 text-sm font-semibold text-ink-950">
                    {gender === "female"
                      ? "Perempuan (Panda Betina)"
                      : "Laki-laki (Panda Jantan)"}
                  </p>
                </div>
                <div className="rounded-2xl bg-ink-50 p-3.5">
                  <p className="text-[11px] font-medium text-ink-500">
                    Aksesori Avatar
                  </p>
                  <p className="mt-0.5 text-sm font-semibold text-ink-950">
                    {gender === "female"
                      ? "Pita Coral & Bulu Mata"
                      : "Dasi Kupu-Kupu Hijau"}
                  </p>
                </div>
              </div>
            </Card>

            {/* Wallet Status */}
            <Card>
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-3">
                  <span
                    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${
                      isBroke
                        ? "bg-amber-100 text-amber-800"
                        : "bg-brand-soft text-brand"
                    }`}
                  >
                    <Wallet className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <div>
                    <h3 className="text-sm font-semibold text-ink-950">
                      Kondisi Dompet Hari Ini
                    </h3>
                    <p className="num mt-0.5 text-lg font-semibold text-brand">
                      {formatRupiah(remainingBudget)}{" "}
                      <span className="text-xs font-normal text-ink-500">
                        tersisa dari {formatRupiah(dailyBudget)}
                      </span>
                    </p>
                    <p className="mt-1 text-xs text-ink-600">
                      {isBroke
                        ? "Uang makan hari ini menipis — panda menampilkan ekspresi dompet kosong."
                        : "Budget harianmu masih aman untuk makan hari ini."}
                    </p>
                  </div>
                </div>
                {isBroke && (
                  <ButtonLink href="/tanggal-tua" size="sm" variant="secondary">
                    Tanggal Tua
                  </ButtonLink>
                )}
              </div>
            </Card>

            {/* Hunger / Nutrition Status */}
            <Card>
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-3">
                  <span
                    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${
                      isHungry
                        ? "bg-lime-soft text-ink-900"
                        : "bg-brand-soft text-brand"
                    }`}
                  >
                    {isHungry ? (
                      <Utensils className="h-5 w-5" aria-hidden="true" />
                    ) : (
                      <Flame className="h-5 w-5" aria-hidden="true" />
                    )}
                  </span>
                  <div>
                    <h3 className="text-sm font-semibold text-ink-950">
                      Kondisi Lapar &amp; Energi
                    </h3>
                    <p className="num mt-0.5 text-lg font-semibold text-ink-950">
                      {Math.round(consumedCal)}{" "}
                      <span className="text-xs font-normal text-ink-500">
                        / {Math.round(targetCal)} kkal hari ini
                      </span>
                    </p>
                    <p className="mt-1 text-xs text-ink-600">
                      {isHungry
                        ? "Asupan masih rendah — mangkok panda masih kosong nih!"
                        : "Energi tubuhmu sudah mulai terisi hari ini."}
                    </p>
                  </div>
                </div>
                <ButtonLink href="/rekomendasi" size="sm" variant="secondary">
                  Cari Makan
                </ButtonLink>
              </div>
            </Card>

            {/* Health / Medical Guard Status */}
            <Card>
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-3">
                  <span
                    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${
                      isSick
                        ? "bg-coral-soft text-coral"
                        : "bg-brand-soft text-brand"
                    }`}
                  >
                    {isSick ? (
                      <HeartPulse className="h-5 w-5" aria-hidden="true" />
                    ) : (
                      <Activity className="h-5 w-5" aria-hidden="true" />
                    )}
                  </span>
                  <div>
                    <h3 className="text-sm font-semibold text-ink-950">
                      Kondisi Kesehatan &amp; Medical Guard
                    </h3>
                    {isSick ? (
                      <div className="mt-1.5 flex flex-wrap gap-1.5">
                        {medicalList.map((mc) => (
                          <span
                            key={mc}
                            className="inline-flex items-center gap-1 rounded-full bg-coral-soft px-2.5 py-0.5 text-[11px] font-semibold text-ink-900"
                          >
                            <ShieldAlert className="h-3 w-3 text-coral" aria-hidden="true" />
                            {mc.toUpperCase()}
                          </span>
                        ))}
                      </div>
                    ) : (
                      <p className="mt-1 text-xs text-ink-600">
                        Tidak ada riwayat penyakit aktif yang tercatat.
                      </p>
                    )}
                    <p className="mt-1.5 text-xs text-ink-500">
                      {isSick
                        ? "Panda memakai kompres es & termometer sebagai pengingat menjaga pola makan."
                        : "Tetap jaga pola makan teratur dan hidrasi ya!"}
                    </p>
                  </div>
                </div>
                <ButtonLink href="/profil" size="sm" variant="secondary">
                  Atur Medis
                </ButtonLink>
              </div>
            </Card>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
