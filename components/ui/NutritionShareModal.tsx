"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Camera,
  Check,
  ChevronDown,
  Copy,
  Download,
  Layers,
  Link2,
  Loader2,
  RefreshCw,
  Share2,
  Sparkles,
  X,
} from "lucide-react";
import { Button, IconButton } from "@/components/ds";
import { useFocusTrap } from "@/lib/useFocusTrap";
import {
  ASPECTS,
  BG_PHOTOS,
  THEMES,
  drawShareCard,
  trimTransparent,
  type AspectKey,
  type CardBackground,
  type ThemeKey,
} from "@/lib/shareCard";
import type { PandaCondition } from "./Panda3DAvatar";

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

type BgChoice =
  | { kind: "photo"; id: string }
  | { kind: "gradient" }
  | { kind: "upload" }
  | { kind: "transparent" };

/** The dialog only mounts while open, so every open starts from fresh state. */
export function NutritionShareModal(props: NutritionShareModalProps) {
  if (!props.open) return null;
  return <ShareDialog {...props} />;
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Gagal memuat ${src}`));
    img.src = src;
  });
}

/** Largest box with the card's ratio that fits the container. */
function useFitBox(ref: React.RefObject<HTMLElement | null>, ratio: number) {
  const [size, setSize] = useState({ w: 0, h: 0 });
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => {
      const cw = entry.contentRect.width;
      const ch = entry.contentRect.height;
      const w = Math.max(0, Math.min(cw, ch * ratio));
      setSize({ w: Math.floor(w), h: Math.floor(w / ratio) });
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [ref, ratio]);
  return size;
}

function Section({ title, children, hint }: { title: string; children: React.ReactNode; hint?: string }) {
  return (
    <section>
      <div className="mb-2.5 flex items-baseline justify-between gap-3">
        <h3 className="text-[13px] font-bold text-ink-950">{title}</h3>
        {hint && <span className="text-[11px] text-ink-400">{hint}</span>}
      </div>
      {children}
    </section>
  );
}

function Switch({
  checked,
  onChange,
  label,
  hint,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label: string;
  hint?: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className="press flex min-h-14 w-full cursor-pointer items-center justify-between gap-4 rounded-2xl bg-ink-50 px-4 py-2.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
    >
      <span className="min-w-0">
        <span className="block text-[13px] font-semibold text-ink-900">{label}</span>
        {hint && <span className="mt-0.5 block text-xs leading-snug text-ink-500">{hint}</span>}
      </span>
      <span
        aria-hidden="true"
        className={`relative h-7 w-12 shrink-0 rounded-full transition-colors ${checked ? "bg-brand" : "bg-ink-300"}`}
      >
        <span
          className={`absolute top-1 h-5 w-5 rounded-full bg-white shadow transition-transform ${
            checked ? "translate-x-6" : "translate-x-1"
          }`}
        />
      </span>
    </button>
  );
}

function ShareDialog({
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
  const stageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const photoCache = useRef(new Map<string, HTMLImageElement>());

  const [aspect, setAspect] = useState<AspectKey>("9:16");
  const [bg, setBg] = useState<BgChoice>({ kind: "photo", id: BG_PHOTOS[0].id });
  const [theme, setTheme] = useState<ThemeKey>("forest");
  const [showInvite, setShowInvite] = useState(true);
  const [showBudget, setShowBudget] = useState(false);
  const [captionOpen, setCaptionOpen] = useState(false);

  const [photos, setPhotos] = useState<Record<string, HTMLImageElement>>({});
  const [uploadImg, setUploadImg] = useState<HTMLImageElement | null>(null);
  const [logo, setLogo] = useState<HTMLImageElement | null>(null);
  const [lockupOnLight, setLockupOnLight] = useState<HTMLImageElement | null>(null);
  const [lockupOnDark, setLockupOnDark] = useState<HTMLImageElement | null>(null);
  const [qr, setQr] = useState<HTMLImageElement | null>(null);
  const [retaken, setRetaken] = useState<string | null>(null);
  const [panda, setPanda] = useState<HTMLCanvasElement | null>(null);
  const [studio, setStudio] = useState<{ pose: PandaCondition; img: HTMLCanvasElement } | null>(null);
  const [pandaSource, setPandaSource] = useState<"studio" | "live">("studio");
  const [fontTick, setFontTick] = useState(0);
  const [busy, setBusy] = useState<null | "download" | "share">(null);
  const [copied, setCopied] = useState<null | "caption" | "link">(null);

  const [appUrl] = useState(() => {
    const env = process.env.NEXT_PUBLIC_APP_URL;
    if (env) return env.replace(/\/$/, "");
    if (typeof window !== "undefined" && !/^(localhost|127\.0\.0\.1)$/.test(window.location.hostname)) {
      return window.location.origin;
    }
    return "https://asupin.nawf.dev";
  });
  const inviteHost = appUrl.replace(/^https?:\/\//, "");

  useFocusTrap(true, dialogRef, onClose);

  const snapshotUrl = retaken ?? pandaSnapshotUrl;
  const dims = ASPECTS[aspect];
  const fitted = useFitBox(stageRef, dims.w / dims.h);

  const shareUrl = useMemo(() => {
    const qs = new URLSearchParams({
      n: userName,
      k: String(Math.round(consumedCalories)),
      t: String(Math.round(targetCalories)),
      p: String(Math.round(proteinG)),
      c: String(Math.round(carbsG)),
      f: String(Math.round(fatG)),
      cond: condition,
    });
    return `${appUrl}/share?${qs.toString()}`;
  }, [appUrl, carbsG, condition, consumedCalories, fatG, proteinG, targetCalories, userName]);

  const caption = useMemo(() => {
    const kcal = Math.round(consumedCalories).toLocaleString("id-ID");
    const target = Math.round(targetCalories).toLocaleString("id-ID");
    return `Hari ini aku udah makan ${kcal} dari ${target} kkal, ditemani Panda Asupin 🐼🥗\n\nCobain Asupin gratis buat pantau gizi dan cari makan hemat di sekitar kampus: ${shareUrl}\n\n#Asupin #MakanSehat #AnakKos`;
  }, [consumedCalories, shareUrl, targetCalories]);

  /* ---- assets ------------------------------------------------------------------------------- */

  useEffect(() => {
    let alive = true;
    loadImage("/icons/icon.svg")
      .then((img) => alive && setLogo(img))
      .catch(() => undefined);
    loadImage("/icons/lockup-on-light.svg")
      .then((img) => alive && setLockupOnLight(img))
      .catch(() => undefined);
    loadImage("/icons/lockup-on-dark.svg")
      .then((img) => alive && setLockupOnDark(img))
      .catch(() => undefined);
    import("qrcode")
      .then((m) =>
        m.toDataURL(appUrl, {
          margin: 0,
          width: 360,
          errorCorrectionLevel: "M",
          color: { dark: "#0f2a1d", light: "#ffffff" },
        })
      )
      .then(loadImage)
      .then((img) => alive && setQr(img))
      .catch(() => undefined);
    document.fonts?.ready.then(() => alive && setFontTick((t) => t + 1));
    return () => {
      alive = false;
    };
  }, [appUrl]);

  useEffect(() => {
    let alive = true;
    if (!snapshotUrl) return;
    loadImage(snapshotUrl)
      .then((img) => alive && setPanda(trimTransparent(img)))
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [snapshotUrl]);

  useEffect(() => {
    let alive = true;
    loadImage(`/panda-render/panda-${condition}.webp`)
      .then((img) => alive && setStudio({ pose: condition, img: trimTransparent(img) }))
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [condition]);

  const studioReady = studio?.pose === condition ? studio.img : null;
  const usingStudio = pandaSource === "studio" && !!studioReady;
  const activePanda = usingStudio ? studioReady : panda;

  const ensurePhoto = useCallback((id: string) => {
    const hit = photoCache.current.get(id);
    if (hit) {
      setPhotos((p) => (p[id] ? p : { ...p, [id]: hit }));
      return;
    }
    const meta = BG_PHOTOS.find((p) => p.id === id);
    if (!meta) return;
    loadImage(meta.src)
      .then((img) => {
        photoCache.current.set(id, img);
        setPhotos((p) => ({ ...p, [id]: img }));
      })
      .catch(() => onNotify?.("Foto latar gagal dimuat. Coba latar lain.", "error"));
  }, [onNotify]);

  useEffect(() => {
    if (bg.kind === "photo") ensurePhoto(bg.id);
  }, [bg, ensurePhoto]);

  const photoMeta = bg.kind === "photo" ? BG_PHOTOS.find((p) => p.id === bg.id) : undefined;
  const photoReady = bg.kind === "photo" ? !!photos[bg.id] : bg.kind === "upload" ? !!uploadImg : true;

  const background: CardBackground = useMemo(() => {
    if (bg.kind === "photo") {
      return { kind: "photo", img: photos[bg.id] ?? null, focus: photoMeta?.focus ?? [0.5, 0.5] };
    }
    if (bg.kind === "upload") return { kind: "photo", img: uploadImg, focus: [0.5, 0.5] };
    if (bg.kind === "transparent") return { kind: "transparent" };
    return { kind: "gradient", theme };
  }, [bg, photoMeta, photos, theme, uploadImg]);

  /* ---- render ------------------------------------------------------------------------------- */

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    // A photo background that is still loading falls back to the forest gradient so the preview never flashes empty.
    const effective: CardBackground =
      background.kind === "photo" && !background.img ? { kind: "gradient", theme: "forest" } : background;
    drawShareCard(
      canvas,
      {
        userName,
        consumedCalories,
        targetCalories,
        proteinG,
        carbsG,
        fatG,
        remainingBudgetIdr,
        condition,
        dateLabel: new Date().toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" }),
      },
      { aspect, background: effective, showInvite, showBudget, inviteHost },
      {
        logo,
        lockupOnLight,
        lockupOnDark,
        panda: activePanda,
        pandaDropShadow: !usingStudio,
        qr,
        fontFamily: getComputedStyle(document.body).fontFamily || "system-ui, sans-serif",
      }
    );
  }, [
    aspect,
    background,
    carbsG,
    condition,
    consumedCalories,
    fatG,
    fontTick,
    inviteHost,
    logo,
    lockupOnLight,
    lockupOnDark,
    activePanda,
    usingStudio,
    proteinG,
    qr,
    remainingBudgetIdr,
    showBudget,
    showInvite,
    targetCalories,
    userName,
    fitted.w,
  ]);

  /* ---- actions ------------------------------------------------------------------------------ */

  const toBlob = () =>
    new Promise<Blob | null>((resolve) => canvasRef.current?.toBlob((b) => resolve(b), "image/png"));

  const fileName = () => {
    const d = new Date();
    const stamp = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}`;
    return `asupin-${aspect.replace(":", "x")}-${stamp}.png`;
  };

  const download = async () => {
    setBusy("download");
    try {
      const blob = await toBlob();
      if (!blob) throw new Error("kosong");
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = fileName();
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1500);
      onNotify?.("Gambar tersimpan. Siap diunggah ke TikTok atau Instagram.", "success");
    } catch {
      onNotify?.("Gagal menyimpan gambar. Coba lagi.", "error");
    } finally {
      setBusy(null);
    }
  };

  const share = async () => {
    setBusy("share");
    try {
      const blob = await toBlob();
      if (!blob) throw new Error("kosong");
      const file = new File([blob], fileName(), { type: "image/png" });
      const data = { title: "Asupan hari ini · Asupin", text: caption, files: [file] };
      if (navigator.canShare?.(data)) {
        await navigator.share(data);
        onNotify?.("Terbagikan!", "success");
      } else if (navigator.share) {
        await navigator.share({ title: data.title, text: caption, url: shareUrl });
        onNotify?.("Link terbagikan. Unduh gambarnya untuk melampirkannya.", "info");
      } else {
        await download();
      }
    } catch (err) {
      if ((err as Error)?.name !== "AbortError") await download();
    } finally {
      setBusy((b) => (b === "share" ? null : b));
    }
  };

  const copy = async (what: "caption" | "link") => {
    try {
      await navigator.clipboard.writeText(what === "caption" ? caption : shareUrl);
      setCopied(what);
      onNotify?.(what === "caption" ? "Caption disalin." : "Link disalin.", "success");
      setTimeout(() => setCopied((c) => (c === what ? null : c)), 1800);
    } catch {
      onNotify?.("Gagal menyalin. Salin manual dari kotak caption.", "error");
    }
  };

  const handleFile = (file: File | undefined) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      onNotify?.("Pilih berkas gambar (JPG, PNG, atau WebP).", "error");
      return;
    }
    const url = URL.createObjectURL(file);
    loadImage(url)
      .then((img) => {
        setUploadImg(img);
        setBg({ kind: "upload" });
      })
      .catch(() => onNotify?.("Gambar tidak bisa dibuka.", "error"))
      .finally(() => URL.revokeObjectURL(url));
  };

  const pickUpload = () => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = "image/*";
    input.onchange = () => handleFile(input.files?.[0]);
    input.click();
  };

  const retake = () => {
    const fresh = onRetakeSnapshot?.();
    if (fresh) setRetaken(fresh);
  };

  /* ---- ui ----------------------------------------------------------------------------------- */

  const thumbBase =
    "press relative h-[92px] w-[68px] shrink-0 cursor-pointer snap-start overflow-hidden rounded-2xl ring-offset-2 ring-offset-surface transition-shadow focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand";
  const ring = (on: boolean) => (on ? "ring-2 ring-brand" : "ring-1 ring-ink-200");
  const label = (on: boolean) =>
    `mt-1.5 line-clamp-2 block min-h-[28px] w-[68px] text-center text-[11px] leading-[14px] ${on ? "font-bold text-ink-950" : "font-medium text-ink-500"}`;

  const bgOptions: { key: string; on: boolean; text: string; node: React.ReactNode; onSelect: () => void }[] = [
    ...BG_PHOTOS.map((p) => ({
      key: p.id,
      on: bg.kind === "photo" && bg.id === p.id,
      text: p.label,
      onSelect: () => setBg({ kind: "photo", id: p.id }),
      // eslint-disable-next-line @next/next/no-img-element
      node: <img src={p.thumb} alt="" className="h-full w-full object-cover" draggable={false} />,
    })),
    {
      key: "gradient",
      on: bg.kind === "gradient",
      text: "Gradien",
      onSelect: () => setBg({ kind: "gradient" }),
      node: (
        <span className="flex h-full w-full items-center justify-center bg-gradient-to-br from-forest via-brand to-teal-500 text-white">
          <Layers className="h-5 w-5" aria-hidden="true" />
        </span>
      ),
    },
    {
      key: "upload",
      on: bg.kind === "upload",
      text: uploadImg ? "Fotomu" : "Foto sendiri",
      onSelect: uploadImg ? () => setBg({ kind: "upload" }) : pickUpload,
      node: uploadImg ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={uploadImg.src} alt="" className="h-full w-full object-cover" draggable={false} />
      ) : (
        <span className="flex h-full w-full flex-col items-center justify-center gap-1 bg-ink-50 text-ink-600">
          <Camera className="h-5 w-5" aria-hidden="true" />
        </span>
      ),
    },
    {
      key: "transparent",
      on: bg.kind === "transparent",
      text: "Stiker",
      onSelect: () => setBg({ kind: "transparent" }),
      node: (
        <span
          className="flex h-full w-full items-center justify-center text-ink-700"
          style={{ background: "repeating-conic-gradient(#e5ebe7 0% 25%, #fff 0% 50%) 50% / 14px 14px" }}
        >
          <Sparkles className="h-5 w-5" aria-hidden="true" />
        </span>
      ),
    },
  ];

  const hasBudget = remainingBudgetIdr !== undefined;
  const photoLoading = bg.kind === "photo" && !photoReady;

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center md:items-center md:p-6">
      <div className="absolute inset-0 bg-ink-950/60 backdrop-blur-[3px]" aria-hidden="true" onClick={onClose} />
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="share-title"
        className="anim-rise relative flex h-[94dvh] w-full max-w-[1040px] flex-col overflow-hidden rounded-t-[28px] bg-surface shadow-float md:h-[min(860px,92dvh)] md:flex-row md:rounded-[32px]"
      >
        {/* mobile header */}
        <header className="flex shrink-0 items-center justify-between gap-3 px-5 pb-2 pt-4 md:hidden">
          <h2 id="share-title" className="flex items-center gap-2 text-base font-bold text-ink-950">
            <Sparkles className="h-4 w-4 text-brand" aria-hidden="true" />
            Bagikan progresmu
          </h2>
          <IconButton label="Tutup" onClick={onClose}>
            <X className="h-4 w-4" aria-hidden="true" />
          </IconButton>
        </header>

        {/* preview */}
        <section
          aria-label="Pratinjau kartu"
          className="relative h-[44dvh] shrink-0 bg-ink-950 md:h-auto md:w-[44%] md:shrink-0"
          style={{
            backgroundImage:
              "radial-gradient(60% 50% at 50% 0%, rgba(212,243,106,0.10), transparent 70%), radial-gradient(50% 40% at 50% 100%, rgba(42,157,146,0.16), transparent 70%)",
          }}
        >
          <div ref={stageRef} className="absolute inset-x-4 inset-y-3 flex items-center justify-center md:inset-8">
            <div
              className="relative overflow-hidden rounded-2xl shadow-2xl ring-1 ring-white/15 md:rounded-3xl"
              style={{
                width: fitted.w || undefined,
                height: fitted.h || undefined,
                backgroundImage:
                  bg.kind === "transparent"
                    ? "repeating-conic-gradient(#1f2a24 0% 25%, #2b3730 0% 50%) 50% / 20px 20px"
                    : undefined,
              }}
            >
              <canvas
                ref={canvasRef}
                role="img"
                aria-label="Pratinjau kartu asupan kalori dengan Panda"
                className="block h-full w-full"
              />
              {photoLoading && (
                <div className="absolute inset-0 flex items-center justify-center bg-ink-950/30">
                  <Loader2 className="h-6 w-6 animate-spin text-white" aria-hidden="true" />
                  <span className="sr-only">Memuat foto latar</span>
                </div>
              )}
            </div>
          </div>
          {onRetakeSnapshot && !usingStudio && (
            <button
              type="button"
              onClick={retake}
              aria-label="Ambil ulang pose Panda"
              className="glass press absolute right-3 top-3 inline-flex h-10 w-10 cursor-pointer items-center justify-center gap-1.5 rounded-full text-xs font-semibold text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime md:right-5 md:top-5 md:w-auto md:px-3.5"
            >
              <RefreshCw className="h-4 w-4 md:h-3.5 md:w-3.5" aria-hidden="true" />
              <span className="hidden md:inline">Ambil ulang pose</span>
            </button>
          )}
          <p className="pointer-events-none absolute bottom-2 left-0 right-0 hidden text-center font-mono text-[11px] text-white/45 md:block">
            {dims.w} × {dims.h} px
          </p>
        </section>

        {/* controls */}
        <section className="flex min-h-0 flex-1 flex-col">
          <header className="hidden shrink-0 items-start justify-between gap-4 px-7 pb-3 pt-6 md:flex">
            <div>
              <h2 id="share-title-desktop" className="text-xl font-bold tracking-tight text-ink-950">
                Bagikan progresmu
              </h2>
              <p className="mt-1 text-[13px] text-ink-500">
                Kartu siap unggah ke TikTok dan Instagram, lengkap dengan Panda-mu.
              </p>
            </div>
            <IconButton label="Tutup" onClick={onClose}>
              <X className="h-4 w-4" aria-hidden="true" />
            </IconButton>
          </header>

          <div className="min-h-0 flex-1 space-y-6 overflow-y-auto overscroll-contain px-5 pb-5 pt-2 md:px-7">
            <Section title="Format" hint={dims.hint}>
              <div role="radiogroup" aria-label="Format kartu" className="grid grid-cols-3 gap-2">
                {(Object.keys(ASPECTS) as AspectKey[]).map((k) => {
                  const on = aspect === k;
                  const a = ASPECTS[k];
                  const gw = k === "9:16" ? 14 : k === "4:5" ? 18 : 22;
                  const gh = k === "9:16" ? 24 : k === "4:5" ? 22 : 22;
                  return (
                    <button
                      key={k}
                      type="button"
                      role="radio"
                      aria-checked={on}
                      onClick={() => setAspect(k)}
                      className={`press flex h-[68px] cursor-pointer flex-col items-center justify-center gap-1 rounded-2xl text-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand ${
                        on ? "bg-forest text-white" : "bg-ink-50 text-ink-700 hover:bg-ink-100"
                      }`}
                    >
                      <span
                        aria-hidden="true"
                        className={`rounded-[4px] border-2 ${on ? "border-lime" : "border-ink-400"}`}
                        style={{ width: gw, height: gh }}
                      />
                      <span className="text-[12px] font-bold leading-none">
                        {a.name} <span className="font-medium opacity-70">{k}</span>
                      </span>
                    </button>
                  );
                })}
              </div>
            </Section>

            <Section title="Latar">
              <div
                role="radiogroup"
                aria-label="Latar kartu"
                className="-mx-5 flex snap-x scroll-px-5 gap-3 overflow-x-auto px-5 py-1 [scrollbar-width:none] md:mx-0 md:flex-wrap md:overflow-visible md:px-0 [&::-webkit-scrollbar]:hidden"
              >
                {bgOptions.map((o) => (
                  <div key={o.key} className="shrink-0">
                    <button
                      type="button"
                      role="radio"
                      aria-checked={o.on}
                      aria-label={o.text}
                      onClick={o.onSelect}
                      className={`${thumbBase} ${ring(o.on)}`}
                    >
                      {o.node}
                      {o.on && (
                        <span className="absolute right-1.5 top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-brand text-white shadow">
                          <Check className="h-3 w-3" aria-hidden="true" />
                        </span>
                      )}
                    </button>
                    <span className={label(o.on)}>{o.text}</span>
                  </div>
                ))}
              </div>
              {bg.kind === "photo" && (
                <p className="mt-1 text-[11px] text-ink-400">Foto: Pexels. Kredit lengkap ada di repositori.</p>
              )}
            </Section>

            {bg.kind === "gradient" && (
              <Section title="Warna">
                <div role="radiogroup" aria-label="Warna gradien" className="flex gap-4">
                  {THEMES.map((t) => {
                    const on = theme === t.key;
                    return (
                      <button
                        key={t.key}
                        type="button"
                        role="radio"
                        aria-checked={on}
                        onClick={() => setTheme(t.key)}
                        className="press group flex cursor-pointer flex-col items-center gap-1.5 focus-visible:outline-none"
                      >
                        <span
                          className={`h-12 w-12 rounded-full ring-offset-2 ring-offset-surface group-focus-visible:ring-2 group-focus-visible:ring-brand ${
                            on ? "ring-2 ring-brand" : "ring-1 ring-ink-200"
                          }`}
                          style={{ background: t.swatch }}
                        />
                        <span className={`text-[11px] ${on ? "font-bold text-ink-950" : "font-medium text-ink-500"}`}>
                          {t.label}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </Section>
            )}

            {studioReady && (
              <Section title="Panda" hint={usingStudio ? "Render studio" : "Panda 3D milikmu"}>
                <div role="radiogroup" aria-label="Sumber gambar Panda" className="grid grid-cols-2 gap-2">
                  {(
                    [
                      { k: "studio", t: "Studio realistis", d: "Bulu detail, pose sesuai kondisi" },
                      { k: "live", t: "Panda-ku", d: "Dekorasi dan warna buatanmu" },
                    ] as const
                  ).map((o) => {
                    const on = pandaSource === o.k;
                    return (
                      <button
                        key={o.k}
                        type="button"
                        role="radio"
                        aria-checked={on}
                        onClick={() => setPandaSource(o.k)}
                        className={`press flex min-h-[64px] cursor-pointer flex-col items-start justify-center rounded-2xl px-4 py-2 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand ${
                          on ? "bg-forest text-white" : "bg-ink-50 text-ink-800 hover:bg-ink-100"
                        }`}
                      >
                        <span className="text-[13px] font-bold">{o.t}</span>
                        <span className={`text-[11px] leading-snug ${on ? "text-white/70" : "text-ink-500"}`}>{o.d}</span>
                      </button>
                    );
                  })}
                </div>
              </Section>
            )}

            <Section title="Tampilan">
              <div className="space-y-2">
                <Switch
                  checked={showInvite}
                  onChange={setShowInvite}
                  label="Ajakan dan QR code"
                  hint="Teman bisa langsung scan dari gambar."
                />
                {hasBudget && (
                  <Switch
                    checked={showBudget}
                    onChange={setShowBudget}
                    label="Sisa budget hari ini"
                    hint="Hidupkan kalau kamu nyaman membagikannya."
                  />
                )}
              </div>
            </Section>

            <section className="rounded-2xl bg-mint-soft p-4">
              <button
                type="button"
                aria-expanded={captionOpen}
                onClick={() => setCaptionOpen((v) => !v)}
                className="flex w-full cursor-pointer items-center justify-between text-left focus-visible:outline-none md:cursor-default"
              >
                <span className="text-[13px] font-bold text-brand-deep">Caption dan link</span>
                <ChevronDown
                  className={`h-4 w-4 text-brand-deep transition-transform md:hidden ${captionOpen ? "rotate-180" : ""}`}
                  aria-hidden="true"
                />
              </button>
              <div className={`${captionOpen ? "block" : "hidden"} md:block`}>
                <p className="mt-2 whitespace-pre-line break-words text-xs leading-relaxed text-ink-700">{caption}</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <Button variant="secondary" size="sm" onClick={() => copy("caption")}>
                    {copied === "caption" ? (
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    {copied === "caption" ? "Tersalin" : "Salin caption"}
                  </Button>
                  <Button variant="secondary" size="sm" onClick={() => copy("link")}>
                    {copied === "link" ? (
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                    ) : (
                      <Link2 className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    {copied === "link" ? "Tersalin" : "Salin link"}
                  </Button>
                </div>
                <p className="mt-3 text-[11px] leading-relaxed text-ink-500">
                  Tempel link di stiker link Instagram Story atau bio TikTok supaya teman bisa langsung membukanya.
                </p>
              </div>
            </section>
          </div>

          <footer className="flex shrink-0 gap-2.5 border-t border-ink-100 bg-surface px-5 pb-[max(14px,env(safe-area-inset-bottom))] pt-3 md:px-7 md:pb-6">
            <Button variant="secondary" size="lg" onClick={download} disabled={busy !== null} className="flex-1">
              {busy === "download" ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <Download className="h-4 w-4" aria-hidden="true" />
              )}
              Unduh
            </Button>
            <Button variant="primary" size="lg" onClick={share} disabled={busy !== null} className="flex-[1.4]">
              {busy === "share" ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <Share2 className="h-4 w-4" aria-hidden="true" />
              )}
              Bagikan
            </Button>
          </footer>
        </section>
      </div>
    </div>
  );
}
