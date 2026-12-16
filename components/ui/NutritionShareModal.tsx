"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Camera,
  Check,
  Copy,
  Download,
  Image as ImageIcon,
  Layers,
  Link2,
  RefreshCw,
  Share2,
  Sparkles,
  X,
} from "lucide-react";
import { Button, IconButton } from "@/components/ds";
import { useFocusTrap } from "@/lib/useFocusTrap";
import { formatRupiah } from "@/lib/format";
import type { PandaCondition } from "./Panda3DAvatar";

type AspectKey = "9:16" | "4:5" | "1:1";
type BgMode = "gradient" | "photo" | "transparent";
type ThemeKey = "forest" | "mint" | "sunset";

const ASPECT_DIMS: Record<AspectKey, { w: number; h: number; label: string }> = {
  "9:16": { w: 1080, h: 1920, label: "9:16 TikTok / Story" },
  "4:5": { w: 1080, h: 1350, label: "4:5 IG Feed" },
  "1:1": { w: 1080, h: 1080, label: "1:1 Square" },
};

const CONDITION_BADGE: Record<PandaCondition, string> = {
  happy: "Sehat & Terkendali",
  hungry: "Lagi Lapar Mode",
  broke: "Mode Hemat",
  sick: "Mode Istirahat",
};

interface NutritionShareModalProps {
  open: boolean;
  onClose: () => void;
  userName?: string;
  consumedCalories: number;
  targetCalories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  remainingBudgetIdr?: number;
  condition: PandaCondition;
  pandaSnapshotUrl: string | null;
  onRetakeSnapshot?: () => string | null;
  onNotify?: (msg: string, type?: "success" | "error" | "info") => void;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

function drawCoverImage(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  w: number,
  h: number
) {
  const imgRatio = img.naturalWidth / img.naturalHeight;
  const canvasRatio = w / h;
  let drawW = w;
  let drawH = h;
  let offsetX = 0;
  let offsetY = 0;

  if (imgRatio > canvasRatio) {
    drawH = h;
    drawW = h * imgRatio;
    offsetX = (w - drawW) / 2;
  } else {
    drawW = w;
    drawH = w / imgRatio;
    offsetY = (h - drawH) / 2;
  }
  ctx.drawImage(img, offsetX, offsetY, drawW, drawH);
}

export function NutritionShareModal({
  open,
  onClose,
  userName = "Kamu",
  consumedCalories,
  targetCalories,
  proteinG,
  carbsG,
  fatG,
  remainingBudgetIdr,
  condition,
  pandaSnapshotUrl,
  onRetakeSnapshot,
  onNotify,
}: NutritionShareModalProps) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [aspect, setAspect] = useState<AspectKey>("9:16");
  const [bgMode, setBgMode] = useState<BgMode>("gradient");
  const [theme, setTheme] = useState<ThemeKey>("forest");
  const [showBudget, setShowBudget] = useState(false);
  const [showInvite, setShowInvite] = useState(true);
  const [shareUrl, setShareUrl] = useState("https://asupin.nawf.dev");
  const [photoImg, setPhotoImg] = useState<HTMLImageElement | null>(null);
  const [pandaImg, setPandaImg] = useState<HTMLImageElement | null>(null);
  const [logoImg, setLogoImg] = useState<HTMLImageElement | null>(null);
  const [localSnapshotUrl, setLocalSnapshotUrl] = useState<string | null>(
    pandaSnapshotUrl
  );
  const [copied, setCopied] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [exporting, setExporting] = useState(false);

  useFocusTrap(open, dialogRef, onClose);

  useEffect(() => {
    const envUrl = process.env.NEXT_PUBLIC_APP_URL;
    if (envUrl) {
      setShareUrl(envUrl);
    } else if (
      typeof window !== "undefined" &&
      !window.location.hostname.includes("localhost") &&
      window.location.hostname !== "127.0.0.1"
    ) {
      setShareUrl(window.location.origin);
    }
  }, []);

  useEffect(() => {
    setLocalSnapshotUrl(pandaSnapshotUrl);
  }, [pandaSnapshotUrl]);

  useEffect(() => {
    const img = new Image();
    img.onload = () => setLogoImg(img);
    img.src = "/icons/icon.svg";
  }, []);

  const personalizedShareUrl = useMemo(() => {
    const base = shareUrl.replace(/\/$/, "");
    const qs = new URLSearchParams({
      n: userName,
      k: String(Math.round(consumedCalories)),
      t: String(Math.round(targetCalories)),
      p: String(Math.round(proteinG)),
      c: String(Math.round(carbsG)),
      f: String(Math.round(fatG)),
      cond: condition,
    });
    return `${base}/share?${qs.toString()}`;
  }, [
    carbsG,
    condition,
    consumedCalories,
    fatG,
    proteinG,
    shareUrl,
    targetCalories,
    userName,
  ]);

  useEffect(() => {
    if (!localSnapshotUrl) {
      setPandaImg(null);
      return;
    }
    const img = new Image();
    img.onload = () => setPandaImg(img);
    img.src = localSnapshotUrl;
  }, [localSnapshotUrl]);

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        setPhotoImg(img);
        setBgMode("photo");
      };
      img.src = reader.result as string;
    };
    reader.readAsDataURL(file);
  };

  const renderCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const { w, h } = ASPECT_DIMS[aspect];
    canvas.width = w;
    canvas.height = h;
    ctx.clearRect(0, 0, w, h);

    const isLight = theme === "mint";

    // 1. Background
    if (bgMode === "photo" && photoImg) {
      drawCoverImage(ctx, photoImg, w, h);
      const overlay = ctx.createLinearGradient(0, 0, 0, h);
      overlay.addColorStop(0, "rgba(15, 42, 29, 0.45)");
      overlay.addColorStop(0.5, "rgba(15, 42, 29, 0.25)");
      overlay.addColorStop(1, "rgba(15, 42, 29, 0.72)");
      ctx.fillStyle = overlay;
      ctx.fillRect(0, 0, w, h);
    } else if (bgMode === "gradient") {
      const grad = ctx.createLinearGradient(0, 0, w, h);
      if (theme === "forest") {
        grad.addColorStop(0, "#0f2a1d");
        grad.addColorStop(0.55, "#1b7a56");
        grad.addColorStop(1, "#2a9d92");
      } else if (theme === "mint") {
        grad.addColorStop(0, "#e7f7ee");
        grad.addColorStop(0.5, "#ffffff");
        grad.addColorStop(1, "#d5f0e1");
      } else {
        grad.addColorStop(0, "#1f2937");
        grad.addColorStop(0.55, "#ef7656");
        grad.addColorStop(1, "#f59e0b");
      }
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      // Decorative soft glow blobs
      ctx.save();
      ctx.globalAlpha = isLight ? 0.35 : 0.16;
      ctx.fillStyle = "#d4f36a";
      ctx.beginPath();
      ctx.arc(w * 0.85, h * 0.14, w * 0.35, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    const padX = 76;
    const textMain =
      bgMode === "transparent" || !isLight ? "#FFFFFF" : "#0F2A1D";
    const textSub =
      bgMode === "transparent" || !isLight
        ? "rgba(255,255,255,0.82)"
        : "rgba(15,42,29,0.72)";
    const accentLime = isLight && bgMode === "gradient" ? "#1B7A56" : "#D4F36A";

    ctx.save();
    if (bgMode !== "gradient" || !isLight) {
      ctx.shadowColor = "rgba(0, 0, 0, 0.35)";
      ctx.shadowBlur = 14;
      ctx.shadowOffsetY = 3;
    }

    // 2. Top Brand Logo + Date
    const topY = aspect === "9:16" ? 110 : 68;
    const logoSize = 84;
    if (logoImg) {
      ctx.drawImage(logoImg, padX, topY - 22, logoSize, logoSize);
    }

    const todayStr = new Date().toLocaleDateString("id-ID", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
    ctx.textAlign = "right";
    ctx.fillStyle = textSub;
    ctx.font = "600 28px Inter, system-ui, -apple-system, sans-serif";
    ctx.fillText(todayStr, w - padX, topY + 26);

    // Condition pill
    const pillY = topY + 76;
    const badgeLabel = `Panda ${userName} • ${CONDITION_BADGE[condition]}`;
    ctx.font = "700 26px Inter, system-ui, -apple-system, sans-serif";
    const badgeW = ctx.measureText(badgeLabel).width + 52;
    ctx.fillStyle =
      isLight && bgMode === "gradient"
        ? "rgba(27, 122, 86, 0.14)"
        : "rgba(255, 255, 255, 0.16)";
    drawRoundedRect(ctx, padX, pillY, badgeW, 52, 26);
    ctx.fill();
    ctx.textAlign = "left";
    ctx.fillStyle = textMain;
    ctx.fillText(badgeLabel, padX + 26, pillY + 35);

    // 3. 3D Panda Pose Snapshot in Center
    const pandaAreaY = aspect === "9:16" ? 310 : aspect === "4:5" ? 210 : 175;
    const pandaSize = aspect === "9:16" ? 760 : aspect === "4:5" ? 540 : 410;
    if (pandaImg) {
      const imgAspect = pandaImg.naturalWidth / Math.max(1, pandaImg.naturalHeight);
      const drawH = pandaSize;
      const drawW = drawH * imgAspect;
      const drawX = (w - drawW) / 2;
      ctx.save();
      ctx.shadowColor = "rgba(15, 42, 29, 0.35)";
      ctx.shadowBlur = 36;
      ctx.shadowOffsetY = 18;
      ctx.drawImage(pandaImg, drawX, pandaAreaY, drawW, drawH);
      ctx.restore();
    }

    // 4. Calorie & Macro Glass Card at Bottom
    const cardW = w - padX * 2;
    const cardH = aspect === "1:1" ? 330 : 410;
    const inviteOffset = showInvite ? 82 : 0;
    const cardY = h - cardH - (aspect === "9:16" ? 130 : 64) - inviteOffset;

    ctx.save();
    ctx.fillStyle =
      bgMode === "transparent"
        ? "rgba(15, 42, 29, 0.78)"
        : isLight && bgMode === "gradient"
          ? "rgba(255, 255, 255, 0.9)"
          : "rgba(15, 42, 29, 0.62)";
    drawRoundedRect(ctx, padX, cardY, cardW, cardH, 42);
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle =
      isLight && bgMode === "gradient"
        ? "rgba(27, 122, 86, 0.2)"
        : "rgba(255, 255, 255, 0.24)";
    ctx.stroke();
    ctx.restore();

    const innerX = padX + 44;
    const kcalPct =
      targetCalories > 0
        ? Math.min(100, Math.round((consumedCalories / targetCalories) * 100))
        : 0;

    ctx.textAlign = "left";
    ctx.fillStyle = textSub;
    ctx.font = "600 26px Inter, system-ui, -apple-system, sans-serif";
    ctx.fillText("ASUPAN KALORI HARI INI", innerX, cardY + 62);

    ctx.fillStyle = textMain;
    ctx.font = "800 84px Inter, system-ui, -apple-system, sans-serif";
    const kcalText = `${Math.round(consumedCalories).toLocaleString("id-ID")}`;
    ctx.fillText(kcalText, innerX, cardY + 150);

    const kcalW = ctx.measureText(kcalText).width;
    ctx.fillStyle = accentLime;
    ctx.font = "700 34px Inter, system-ui, -apple-system, sans-serif";
    ctx.fillText(
      ` / ${Math.round(targetCalories).toLocaleString("id-ID")} kkal (${kcalPct}%)`,
      innerX + kcalW + 10,
      cardY + 148
    );

    // Progress bar
    const barW = cardW - 88;
    const barY = cardY + 184;
    ctx.fillStyle =
      isLight && bgMode === "gradient"
        ? "rgba(27, 122, 86, 0.14)"
        : "rgba(255, 255, 255, 0.18)";
    drawRoundedRect(ctx, innerX, barY, barW, 20, 10);
    ctx.fill();

    if (kcalPct > 0) {
      ctx.fillStyle = accentLime;
      drawRoundedRect(
        ctx,
        innerX,
        barY,
        Math.max(24, (barW * kcalPct) / 100),
        20,
        10
      );
      ctx.fill();
    }

    // Macro pills
    const macroY = cardY + (aspect === "1:1" ? 238 : 250);
    const macros = [
      { label: "Protein", val: `${proteinG.toFixed(0)}g` },
      { label: "Karbo", val: `${carbsG.toFixed(0)}g` },
      { label: "Lemak", val: `${fatG.toFixed(0)}g` },
    ];
    if (showBudget && remainingBudgetIdr !== undefined) {
      macros.push({ label: "Sisa Budget", val: formatRupiah(remainingBudgetIdr) });
    }

    const gap = 18;
    const pillItemW = (barW - gap * (macros.length - 1)) / macros.length;
    const pillItemH = aspect === "1:1" ? 82 : 108;

    macros.forEach((m, idx) => {
      const mx = innerX + idx * (pillItemW + gap);
      ctx.fillStyle =
        isLight && bgMode === "gradient"
          ? "rgba(27, 122, 86, 0.08)"
          : "rgba(255, 255, 255, 0.12)";
      drawRoundedRect(ctx, mx, macroY, pillItemW, pillItemH, 24);
      ctx.fill();

      ctx.textAlign = "center";
      ctx.fillStyle = textSub;
      ctx.font = "600 22px Inter, system-ui, -apple-system, sans-serif";
      ctx.fillText(m.label, mx + pillItemW / 2, macroY + 36);

      ctx.fillStyle = textMain;
      ctx.font = `800 ${macros.length === 4 ? 26 : 32}px Inter, system-ui, -apple-system, sans-serif`;
      ctx.fillText(m.val, mx + pillItemW / 2, macroY + (aspect === "1:1" ? 68 : 80));
    });

    // 5. Invite CTA Banner ("Ajakan coba Asupin + Link" — clean without QR)
    if (showInvite) {
      const displayHost = shareUrl.replace(/^https?:\/\//, "");
      const inviteY = cardY + cardH + 22;
      const inviteH = 64;
      ctx.save();
      ctx.fillStyle =
        isLight && bgMode === "gradient" ? "#1B7A56" : "rgba(212, 243, 106, 0.96)";
      drawRoundedRect(ctx, padX, inviteY, cardW, inviteH, 32);
      ctx.fill();

      ctx.textAlign = "center";
      ctx.fillStyle =
        isLight && bgMode === "gradient" ? "#FFFFFF" : "#0F2A1D";
      ctx.font = "800 26px Inter, system-ui, -apple-system, sans-serif";
      ctx.fillText(
        `Cobain Asupin gratis sekarang!  •  ${displayHost}`,
        w / 2,
        inviteY + 41
      );
      ctx.restore();
    }

    ctx.restore();
  }, [
    aspect,
    bgMode,
    carbsG,
    condition,
    consumedCalories,
    fatG,
    logoImg,
    pandaImg,
    photoImg,
    proteinG,
    remainingBudgetIdr,
    shareUrl,
    showBudget,
    showInvite,
    targetCalories,
    theme,
    userName,
  ]);

  useEffect(() => {
    if (open) renderCanvas();
  }, [open, renderCanvas]);

  if (!open) return null;

  const captionText = `Hari ini udah makan ${Math.round(consumedCalories).toLocaleString("id-ID")} / ${Math.round(targetCalories).toLocaleString("id-ID")} kkal (Protein ${proteinG.toFixed(0)}g) bareng Panda Asupin! 🐼🥗\n\nYuk cobain Asupin gratis buat pantau kalori & cari makan hemat: ${personalizedShareUrl} #Asupin #MakanSehat #CalorieTracker`;

  const getPngBlob = (): Promise<Blob | null> =>
    new Promise((resolve) => {
      canvasRef.current?.toBlob((blob) => resolve(blob), "image/png", 1.0);
    });

  const handleDownload = async () => {
    setExporting(true);
    try {
      const blob = await getPngBlob();
      if (!blob) throw new Error("Gagal membuat gambar");
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `asupin-panda-${aspect.replace(":", "x")}.png`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      onNotify?.("Kartu Panda berhasil diunduh! Siap upload ke TikTok / IG.", "success");
    } catch {
      onNotify?.("Gagal mengunduh gambar.", "error");
    } finally {
      setExporting(false);
    }
  };

  const handleNativeShare = async () => {
    setExporting(true);
    try {
      const blob = await getPngBlob();
      if (!blob) throw new Error("Gagal membuat gambar");
      const file = new File([blob], "asupin-panda-kalori.png", {
        type: "image/png",
      });
      if (
        typeof navigator !== "undefined" &&
        "canShare" in navigator &&
        navigator.canShare({ files: [file] })
      ) {
        await navigator.share({
          title: "Asupan Kalori Hari Ini — Asupin",
          text: captionText,
          url: personalizedShareUrl,
          files: [file],
        });
        onNotify?.("Berhasil dibagikan!", "success");
      } else {
        await handleDownload();
      }
    } catch (err) {
      if ((err as Error)?.name !== "AbortError") {
        await handleDownload();
      }
    } finally {
      setExporting(false);
    }
  };

  const handleCopyCaption = async () => {
    try {
      await navigator.clipboard.writeText(captionText);
      setCopied(true);
      onNotify?.("Caption TikTok / IG disalin!", "success");
      setTimeout(() => setCopied(false), 2000);
    } catch {
      onNotify?.("Gagal menyalin caption.", "error");
    }
  };

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(personalizedShareUrl);
      setCopiedLink(true);
      onNotify?.("Link share Asupin disalin! Tempel ke IG Story Link Sticker, TikTok Bio, atau chat.", "success");
      setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      onNotify?.("Gagal menyalin link.", "error");
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5">
      <div
        className="fixed inset-0 bg-ink-950/60 backdrop-blur-[3px]"
        aria-hidden="true"
        onClick={onClose}
      />
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label="Share Kalori & Pose Panda ke TikTok / Instagram"
        className="anim-rise relative grid max-h-[92dvh] w-full max-w-4xl grid-cols-1 overflow-hidden rounded-3xl bg-surface shadow-float md:grid-cols-12"
      >
        {/* Left: Live Card Preview */}
        <div className="flex flex-col items-center justify-center bg-ink-950/95 p-5 md:col-span-6">
          <div
            className="relative flex max-h-[58dvh] items-center justify-center overflow-hidden rounded-2xl shadow-2xl ring-1 ring-white/15"
            style={{
              backgroundImage:
                bgMode === "transparent"
                  ? "repeating-conic-gradient(#1f2937 0% 25%, #374151 0% 50%) 50% / 20px 20px"
                  : undefined,
            }}
          >
            <canvas
              ref={canvasRef}
              className="max-h-[56dvh] w-auto max-w-full object-contain"
            />
          </div>
          {onRetakeSnapshot && (
            <button
              type="button"
              onClick={() => {
                const fresh = onRetakeSnapshot();
                if (fresh) setLocalSnapshotUrl(fresh);
              }}
              className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-white/25 cursor-pointer"
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              Ambil Ulang Pose Panda
            </button>
          )}
        </div>

        {/* Right: Controls */}
        <div className="flex flex-col justify-between overflow-y-auto p-5 sm:p-6 md:col-span-6">
          <div className="space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="flex items-center gap-2 text-lg font-bold text-ink-950">
                  <Sparkles className="h-5 w-5 text-brand" aria-hidden="true" />
                  Share ke TikTok &amp; IG
                </h2>
                <p className="mt-0.5 text-xs text-ink-500">
                  Bagikan progres kalorimu hari ini lengkap dengan pose Panda 3D.
                </p>
              </div>
              <IconButton label="Tutup" onClick={onClose}>
                <X className="h-4 w-4" aria-hidden="true" />
              </IconButton>
            </div>

            {/* Aspect Ratio */}
            <div>
              <p className="mb-1.5 text-xs font-semibold text-ink-700">
                Ukuran Rasio
              </p>
              <div className="flex flex-wrap gap-1.5">
                {(Object.keys(ASPECT_DIMS) as AspectKey[]).map((k) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => setAspect(k)}
                    className={`h-8 rounded-full px-3 text-xs font-semibold transition-colors cursor-pointer ${
                      aspect === k
                        ? "bg-forest text-white"
                        : "bg-ink-50 text-ink-700 hover:bg-ink-100"
                    }`}
                  >
                    {ASPECT_DIMS[k].label}
                  </button>
                ))}
              </div>
            </div>

            {/* Background Mode */}
            <div>
              <p className="mb-1.5 text-xs font-semibold text-ink-700">
                Latar Kartu
              </p>
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => setBgMode("gradient")}
                  className={`inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-xs font-semibold cursor-pointer ${
                    bgMode === "gradient"
                      ? "bg-brand text-white"
                      : "bg-ink-50 text-ink-700 hover:bg-ink-100"
                  }`}
                >
                  <Layers className="h-3.5 w-3.5" aria-hidden="true" />
                  Gradien
                </button>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className={`inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-xs font-semibold cursor-pointer ${
                    bgMode === "photo"
                      ? "bg-brand text-white"
                      : "bg-ink-50 text-ink-700 hover:bg-ink-100"
                  }`}
                >
                  <Camera className="h-3.5 w-3.5" aria-hidden="true" />
                  Foto Sendiri
                </button>
                <button
                  type="button"
                  onClick={() => setBgMode("transparent")}
                  className={`inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-xs font-semibold cursor-pointer ${
                    bgMode === "transparent"
                      ? "bg-brand text-white"
                      : "bg-ink-50 text-ink-700 hover:bg-ink-100"
                  }`}
                >
                  <ImageIcon className="h-3.5 w-3.5" aria-hidden="true" />
                  Stiker Transparan
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handlePhotoUpload}
                  className="hidden"
                />
              </div>
            </div>

            {/* Color Theme */}
            {bgMode === "gradient" && (
              <div>
                <p className="mb-1.5 text-xs font-semibold text-ink-700">
                  Tema Warna
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {(
                    [
                      { k: "forest", label: "Hijau Forest" },
                      { k: "mint", label: "Putih Mint" },
                      { k: "sunset", label: "Senja Coral" },
                    ] as { k: ThemeKey; label: string }[]
                  ).map((t) => (
                    <button
                      key={t.k}
                      type="button"
                      onClick={() => setTheme(t.k)}
                      className={`h-8 rounded-full px-3 text-xs font-semibold cursor-pointer ${
                        theme === t.k
                          ? "bg-forest text-white"
                          : "bg-ink-50 text-ink-700 hover:bg-ink-100"
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Toggles */}
            <div className="space-y-2">
              <label className="flex cursor-pointer items-center justify-between rounded-2xl bg-ink-50 px-3.5 py-2.5 text-xs font-medium text-ink-800">
                <span>Tampilkan ajakan &amp; link coba Asupin</span>
                <input
                  type="checkbox"
                  checked={showInvite}
                  onChange={(e) => setShowInvite(e.target.checked)}
                  className="h-4 w-4 accent-brand"
                />
              </label>
              <label className="flex cursor-pointer items-center justify-between rounded-2xl bg-ink-50 px-3.5 py-2.5 text-xs font-medium text-ink-800">
                <span>Tampilkan sisa budget di kartu</span>
                <input
                  type="checkbox"
                  checked={showBudget}
                  onChange={(e) => setShowBudget(e.target.checked)}
                  className="h-4 w-4 accent-brand"
                />
              </label>
            </div>

            {/* Caption & Copy Link Box */}
            <div className="rounded-2xl bg-mint-soft p-3 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11px] font-semibold text-brand-deep">
                  Caption &amp; Link Ajakan
                </span>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={handleCopyLink}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-brand hover:underline cursor-pointer"
                  >
                    {copiedLink ? (
                      <Check className="h-3 w-3" />
                    ) : (
                      <Link2 className="h-3 w-3" />
                    )}
                    {copiedLink ? "Link Disalin" : "Salin Link"}
                  </button>
                  <button
                    type="button"
                    onClick={handleCopyCaption}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-brand hover:underline cursor-pointer"
                  >
                    {copied ? (
                      <Check className="h-3 w-3" />
                    ) : (
                      <Copy className="h-3 w-3" />
                    )}
                    {copied ? "Disalin" : "Salin Caption"}
                  </button>
                </div>
              </div>
              <p className="text-[11px] leading-relaxed text-ink-700">
                {captionText}
              </p>
              <p className="text-[10px] text-ink-500">
                Tips: Klik <strong>Salin Link</strong> lalu tempel di <em>IG Story Link Sticker</em>, <em>Bio TikTok</em>, atau kirim ke chat agar temanmu bisa langsung klik &amp; lihat progres kalorimu.
              </p>
            </div>
          </div>

          {/* Export / Share Buttons */}
          <div className="mt-5 flex flex-col gap-2 sm:flex-row">
            <Button
              variant="secondary"
              onClick={handleDownload}
              disabled={exporting}
              className="flex-1"
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              Unduh PNG
            </Button>
            <Button
              variant="primary"
              onClick={handleNativeShare}
              disabled={exporting}
              className="flex-1"
            >
              <Share2 className="h-4 w-4" aria-hidden="true" />
              Bagikan Sekarang
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
