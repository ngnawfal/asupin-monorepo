import type { PandaCondition } from "@/components/ui/Panda3DAvatar";

/* ------------------------------------------------------------------------------------------ */
/* Catalogue                                                                                   */
/* ------------------------------------------------------------------------------------------ */

export type AspectKey = "9:16" | "4:5" | "1:1";
export type ThemeKey = "forest" | "mint" | "sunset";

export const ASPECTS: Record<AspectKey, { w: number; h: number; name: string; hint: string }> = {
  "9:16": { w: 1080, h: 1920, name: "Story", hint: "TikTok, Reels, Story" },
  "4:5": { w: 1080, h: 1350, name: "Feed", hint: "Feed Instagram" },
  "1:1": { w: 1080, h: 1080, name: "Kotak", hint: "Semua platform" },
};

export interface BgPhoto {
  id: string;
  label: string;
  src: string;
  thumb: string;
  /** Focal point (0..1) kept in frame when the photo is cropped to the card ratio. */
  focus: [number, number];
}

const photo = (id: string, label: string, focus: [number, number]): BgPhoto => ({
  id,
  label,
  focus,
  src: `/share-bg/${id}.webp`,
  thumb: `/share-bg/${id}-thumb.webp`,
});

export const BG_PHOTOS: BgPhoto[] = [
  photo("bambu", "Hutan bambu", [0.5, 0.5]),
  photo("kebun-binatang", "Kebun binatang", [0.38, 0.5]),
  photo("bambu-sinar", "Bambu pagi", [0.5, 0.55]),
  photo("sawah-kabut", "Sawah berkabut", [0.5, 0.5]),
  photo("bromo", "Bromo", [0.5, 0.45]),
  photo("pantai-senja", "Pantai senja", [0.32, 0.5]),
];

export const THEMES: { key: ThemeKey; label: string; swatch: string }[] = [
  { key: "forest", label: "Hutan", swatch: "linear-gradient(135deg,#0f2a1d,#1b7a56 60%,#2a9d92)" },
  { key: "mint", label: "Mint", swatch: "linear-gradient(135deg,#e7f7ee,#ffffff 50%,#c9ecd9)" },
  { key: "sunset", label: "Senja", swatch: "linear-gradient(135deg,#1f2937,#ef7656 60%,#f59e0b)" },
];

export const CONDITION_META: Record<PandaCondition, { label: string; dot: string }> = {
  happy: { label: "Sehat & terkendali", dot: "#d4f36a" },
  hungry: { label: "Lagi lapar", dot: "#fbbf24" },
  broke: { label: "Mode hemat", dot: "#fb923c" },
  sick: { label: "Mode istirahat", dot: "#7dd3fc" },
};

/* ------------------------------------------------------------------------------------------ */
/* Inputs                                                                                      */
/* ------------------------------------------------------------------------------------------ */

export type CardBackground =
  | { kind: "photo"; img: HTMLImageElement | null; focus: [number, number] }
  | { kind: "gradient"; theme: ThemeKey }
  | { kind: "transparent" };

export interface CardData {
  userName: string;
  consumedCalories: number;
  targetCalories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  remainingBudgetIdr?: number;
  condition: PandaCondition;
  dateLabel: string;
}

export interface CardOptions {
  aspect: AspectKey;
  background: CardBackground;
  showInvite: boolean;
  showBudget: boolean;
  inviteHost: string;
}

export interface CardAssets {
  /** App icon tile. Used as the big fallback mark when a card has no panda. */
  logo: HTMLImageElement | null;
  /** Official lockup (symbol + wordmark) with a dark wordmark, for the light (mint) card. */
  lockupOnLight: HTMLImageElement | null;
  /** Official lockup with a white wordmark, for forest/sunset cards and photos. */
  lockupOnDark: HTMLImageElement | null;
  /** Panda render with the transparent margin already trimmed. */
  panda: HTMLCanvasElement | HTMLImageElement | null;
  /** Add a drop shadow under the panda. Studio renders already carry their own soft shadow. */
  pandaDropShadow: boolean;
  qr: HTMLImageElement | null;
  fontFamily: string;
}

/* ------------------------------------------------------------------------------------------ */
/* Palettes                                                                                    */
/* ------------------------------------------------------------------------------------------ */

interface Palette {
  text: string;
  sub: string;
  accent: string;
  glassTint: string;
  glassStroke: string;
  track: string;
  tile: string;
  pillTint: string;
  barFrom: string;
  barTo: string;
  over: string;
  ctaBg: string;
  ctaText: string;
  ctaSub: string;
  protein: string;
  carbs: string;
  fat: string;
}

const DARK: Palette = {
  text: "#ffffff",
  sub: "rgba(255,255,255,0.72)",
  accent: "#d4f36a",
  glassTint: "rgba(9,28,19,0.46)",
  glassStroke: "rgba(255,255,255,0.22)",
  track: "rgba(255,255,255,0.20)",
  tile: "rgba(255,255,255,0.10)",
  pillTint: "rgba(9,28,19,0.42)",
  barFrom: "#d4f36a",
  barTo: "#8fe08a",
  over: "#fb923c",
  ctaBg: "#d4f36a",
  ctaText: "#0f2a1d",
  ctaSub: "rgba(15,42,29,0.72)",
  protein: "#d4f36a",
  carbs: "#fbbf24",
  fat: "#7dd3fc",
};

const LIGHT: Palette = {
  text: "#0f2a1d",
  sub: "rgba(15,42,29,0.66)",
  accent: "#1b7a56",
  glassTint: "rgba(255,255,255,0.72)",
  glassStroke: "rgba(27,122,86,0.20)",
  track: "rgba(27,122,86,0.16)",
  tile: "rgba(27,122,86,0.08)",
  pillTint: "rgba(255,255,255,0.78)",
  barFrom: "#1b7a56",
  barTo: "#2a9d92",
  over: "#ea580c",
  ctaBg: "#0f2a1d",
  ctaText: "#ffffff",
  ctaSub: "rgba(255,255,255,0.74)",
  protein: "#4d8f1f",
  carbs: "#d97706",
  fat: "#0284c7",
};

/* ------------------------------------------------------------------------------------------ */
/* Canvas helpers                                                                              */
/* ------------------------------------------------------------------------------------------ */

type Ctx = CanvasRenderingContext2D;

interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

function rr(ctx: Ctx, x: number, y: number, w: number, h: number, r: number) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

function setSpacing(ctx: Ctx, px: number) {
  (ctx as Ctx & { letterSpacing?: string }).letterSpacing = `${px}px`;
}

/** Largest font size (<= size) at which `text` fits `maxW`. */
function fit(ctx: Ctx, text: string, maxW: number, size: number, weight: number, family: string, min = 18) {
  let s = size;
  ctx.font = `${weight} ${s}px ${family}`;
  while (s > min && ctx.measureText(text).width > maxW) {
    s -= 1;
    ctx.font = `${weight} ${s}px ${family}`;
  }
  return s;
}

function coverImage(ctx: Ctx, img: HTMLImageElement, w: number, h: number, focus: [number, number]) {
  const scale = Math.max(w / img.naturalWidth, h / img.naturalHeight);
  const dw = img.naturalWidth * scale;
  const dh = img.naturalHeight * scale;
  ctx.drawImage(img, -(dw - w) * focus[0], -(dh - h) * focus[1], dw, dh);
}

/** Cheap, Safari-safe blur: step the picture down and back up with smoothing. */
function blurred(src: HTMLCanvasElement): HTMLCanvasElement {
  const w = src.width;
  const h = src.height;
  const a = document.createElement("canvas");
  a.width = Math.max(1, Math.ceil(w / 14));
  a.height = Math.max(1, Math.ceil(h / 14));
  const actx = a.getContext("2d")!;
  actx.imageSmoothingQuality = "high";
  actx.drawImage(src, 0, 0, a.width, a.height);
  const b = document.createElement("canvas");
  b.width = Math.ceil(w / 4);
  b.height = Math.ceil(h / 4);
  const bctx = b.getContext("2d")!;
  bctx.imageSmoothingQuality = "high";
  bctx.drawImage(a, 0, 0, b.width, b.height);
  return b;
}

/** Frosted panel: blurred copy of what is behind it, a tint and a hairline. */
function glass(ctx: Ctx, soft: HTMLCanvasElement | null, r: Rect, radius: number, P: Palette, solidTint?: string) {
  ctx.save();
  rr(ctx, r.x, r.y, r.w, r.h, radius);
  ctx.clip();
  if (soft) {
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(soft, 0, 0, ctx.canvas.width, ctx.canvas.height);
  }
  ctx.fillStyle = solidTint ?? P.glassTint;
  ctx.fillRect(r.x, r.y, r.w, r.h);
  // soft highlight along the top edge
  const hi = ctx.createLinearGradient(0, r.y, 0, r.y + Math.min(r.h, 140));
  hi.addColorStop(0, "rgba(255,255,255,0.14)");
  hi.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = hi;
  ctx.fillRect(r.x, r.y, r.w, Math.min(r.h, 140));
  ctx.restore();
  ctx.save();
  rr(ctx, r.x + 1, r.y + 1, r.w - 2, r.h - 2, radius - 1);
  ctx.lineWidth = 2;
  ctx.strokeStyle = P.glassStroke;
  ctx.stroke();
  ctx.restore();
}

/** Crop the transparent margin off a render so it can be placed predictably. */
export function trimTransparent(img: HTMLImageElement): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = img.naturalWidth;
  c.height = img.naturalHeight;
  const ctx = c.getContext("2d", { willReadFrequently: true })!;
  ctx.drawImage(img, 0, 0);
  const { data, width, height } = ctx.getImageData(0, 0, c.width, c.height);
  let minX = width;
  let minY = height;
  let maxX = -1;
  let maxY = -1;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (data[(y * width + x) * 4 + 3] > 12) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (maxX < 0) return c;
  const pad = 6;
  minX = Math.max(0, minX - pad);
  minY = Math.max(0, minY - pad);
  maxX = Math.min(width - 1, maxX + pad);
  maxY = Math.min(height - 1, maxY + pad);
  const out = document.createElement("canvas");
  out.width = maxX - minX + 1;
  out.height = maxY - minY + 1;
  out.getContext("2d")!.drawImage(c, minX, minY, out.width, out.height, 0, 0, out.width, out.height);
  return out;
}

/* ------------------------------------------------------------------------------------------ */
/* Background                                                                                  */
/* ------------------------------------------------------------------------------------------ */

function paintBackground(ctx: Ctx, bg: CardBackground, w: number, h: number) {
  if (bg.kind === "transparent") return;

  if (bg.kind === "photo" && bg.img) {
    coverImage(ctx, bg.img, w, h, bg.focus);
    ctx.fillStyle = "rgba(6,22,14,0.16)";
    ctx.fillRect(0, 0, w, h);
    const top = ctx.createLinearGradient(0, 0, 0, h * 0.3);
    top.addColorStop(0, "rgba(4,18,11,0.62)");
    top.addColorStop(1, "rgba(4,18,11,0)");
    ctx.fillStyle = top;
    ctx.fillRect(0, 0, w, h * 0.3);
    const bottom = ctx.createLinearGradient(0, h * 0.42, 0, h);
    bottom.addColorStop(0, "rgba(4,18,11,0)");
    bottom.addColorStop(1, "rgba(4,18,11,0.82)");
    ctx.fillStyle = bottom;
    ctx.fillRect(0, h * 0.42, w, h * 0.58);
    return;
  }

  const theme: ThemeKey = bg.kind === "gradient" ? bg.theme : "forest";
  const g = ctx.createLinearGradient(0, 0, w, h);
  if (theme === "forest") {
    g.addColorStop(0, "#0b2217");
    g.addColorStop(0.55, "#17694b");
    g.addColorStop(1, "#2a9d92");
  } else if (theme === "mint") {
    g.addColorStop(0, "#e7f7ee");
    g.addColorStop(0.5, "#ffffff");
    g.addColorStop(1, "#cdeedc");
  } else {
    g.addColorStop(0, "#1f2937");
    g.addColorStop(0.55, "#ef7656");
    g.addColorStop(1, "#f59e0b");
  }
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);

  const glow = ctx.createRadialGradient(w * 0.86, h * 0.12, 0, w * 0.86, h * 0.12, w * 0.62);
  glow.addColorStop(0, theme === "mint" ? "rgba(212,243,106,0.55)" : "rgba(212,243,106,0.30)");
  glow.addColorStop(1, "rgba(212,243,106,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, w, h);

  ctx.save();
  ctx.lineWidth = 2;
  ctx.strokeStyle = theme === "mint" ? "rgba(27,122,86,0.10)" : "rgba(255,255,255,0.08)";
  for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    ctx.arc(w * 0.14, h * 0.7, w * (0.28 + i * 0.16), 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

/* ------------------------------------------------------------------------------------------ */
/* Layout                                                                                      */
/* ------------------------------------------------------------------------------------------ */

interface Layout {
  pad: number;
  topY: number;
  pill: { x: number; y: number };
  panda: Rect;
  pandaOverlap: number;
  card: Rect;
  side: boolean;
  invite: Rect | null;
  numberSize: number;
  tileH: number;
}

function stackCardHeight(numberSize: number, tileH: number) {
  const labelBase = 48 + 22;
  const numBase = labelBase + 20 + numberSize * 0.9;
  const barY = numBase + 34;
  const macroY = barY + 22 + 30;
  return { labelBase, numBase, barY, macroY, h: macroY + tileH + 40 };
}

function computeLayout(aspect: AspectKey, showInvite: boolean, hasBudget: boolean): Layout {
  const { w, h } = ASPECTS[aspect];

  if (aspect === "1:1") {
    const pad = 56;
    const bottom = 48;
    const inviteH = 112;
    const invite = showInvite ? { x: pad, y: h - bottom - inviteH, w: w - pad * 2, h: inviteH } : null;
    const midTop = 168;
    const midBottom = invite ? invite.y - 24 : h - bottom;
    const rows = hasBudget ? 4 : 3;
    const cardH = Math.min(midBottom - midTop, 150 + 96 + rows * 62 + 40);
    const card: Rect = { x: 520, y: midTop + (midBottom - midTop - cardH) / 2, w: w - 520 - pad, h: cardH };
    return {
      pad,
      topY: 48,
      pill: { x: pad, y: midTop },
      panda: { x: pad - 16, y: midTop + 64, w: 520 - pad - 8, h: midBottom - midTop - 64 },
      pandaOverlap: 0,
      card,
      side: true,
      invite,
      numberSize: 92,
      tileH: 0,
    };
  }

  const tall = aspect === "9:16";
  const pad = 72;
  const topY = tall ? 104 : 64;
  const bottom = tall ? 150 : 64;
  const inviteH = tall ? 148 : 132;
  const numberSize = tall ? 108 : 92;
  const tileH = tall ? 124 : 116;
  const inviteRect = showInvite ? { x: pad, y: h - bottom - inviteH, w: w - pad * 2, h: inviteH } : null;
  const cardBottom = inviteRect ? inviteRect.y - 28 : h - bottom;
  const cardH = stackCardHeight(numberSize, tileH).h;
  const card: Rect = { x: pad, y: cardBottom - cardH, w: w - pad * 2, h: cardH };
  const pillY = topY + 68 + 28;
  const pandaTop = pillY + 56 + 24;
  const overlap = tall ? 96 : 76;
  return {
    pad,
    topY,
    pill: { x: pad, y: pillY },
    panda: { x: pad, y: pandaTop, w: w - pad * 2, h: card.y + overlap - pandaTop },
    pandaOverlap: overlap,
    card,
    side: false,
    invite: inviteRect,
    numberSize,
    tileH,
  };
}

/* ------------------------------------------------------------------------------------------ */
/* Drawing                                                                                     */
/* ------------------------------------------------------------------------------------------ */

export function drawShareCard(canvas: HTMLCanvasElement, data: CardData, opts: CardOptions, assets: CardAssets) {
  const { w, h } = ASPECTS[opts.aspect];
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.clearRect(0, 0, w, h);

  const F = assets.fontFamily;
  const bg = opts.background;
  const transparent = bg.kind === "transparent";
  const light = bg.kind === "gradient" && bg.theme === "mint";
  const P = light ? LIGHT : DARK;
  const hasBudget = opts.showBudget && data.remainingBudgetIdr !== undefined;

  paintBackground(ctx, bg, w, h);
  const soft = transparent ? null : blurred(canvas);
  const solid = transparent ? "rgba(10,32,22,0.88)" : undefined;

  const L = computeLayout(opts.aspect, opts.showInvite, hasBudget);
  const textShadow = !light && !transparent;

  // ---- top bar -----------------------------------------------------------------------------
  ctx.save();
  if (textShadow) {
    ctx.shadowColor = "rgba(0,0,0,0.35)";
    ctx.shadowBlur = 12;
    ctx.shadowOffsetY = 2;
  }
  const lockup = light ? assets.lockupOnLight : assets.lockupOnDark;
  const lockupH = 68;
  if (lockup) ctx.drawImage(lockup, L.pad, L.topY, (lockupH * 218) / 58, lockupH);
  ctx.restore();

  if (!L.side) {
    ctx.save();
    ctx.font = `600 26px ${F}`;
    const dw = ctx.measureText(data.dateLabel).width + 44;
    glass(ctx, soft, { x: w - L.pad - dw, y: L.topY + 8, w: dw, h: 52 }, 26, P, transparent ? solid : P.pillTint);
    ctx.fillStyle = P.text;
    ctx.textAlign = "center";
    ctx.fillText(data.dateLabel, w - L.pad - dw / 2, L.topY + 42);
    ctx.restore();
  } else {
    ctx.save();
    ctx.font = `600 26px ${F}`;
    ctx.textAlign = "right";
    ctx.fillStyle = P.sub;
    ctx.fillText(data.dateLabel, w - L.pad, L.topY + 46);
    ctx.restore();
  }

  // ---- condition pill ----------------------------------------------------------------------
  {
    const meta = CONDITION_META[data.condition];
    const name = data.userName.trim() || "Kamu";
    const label = `Panda ${name}  ·  ${meta.label}`;
    ctx.save();
    const maxPill = (L.side ? 520 - L.pad - 8 : w - L.pad * 2) - 70;
    const size = fit(ctx, label, maxPill, 26, 700, F, 18);
    ctx.font = `700 ${size}px ${F}`;
    const pw = ctx.measureText(label).width + 28 + 36 + 14;
    glass(ctx, soft, { x: L.pill.x, y: L.pill.y, w: pw, h: 56 }, 28, P, transparent ? solid : P.pillTint);
    ctx.fillStyle = meta.dot;
    ctx.beginPath();
    ctx.arc(L.pill.x + 30, L.pill.y + 28, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = P.text;
    ctx.textAlign = "left";
    ctx.fillText(label, L.pill.x + 50, L.pill.y + 28 + size * 0.35);
    ctx.restore();
  }

  // ---- panda ---------------------------------------------------------------------------------
  {
    // Studio renders are full-body (bowl, wallet, pillow at the bottom): they sit on the card edge, not behind it.
    const lift = assets.pandaDropShadow ? 0 : Math.max(0, L.pandaOverlap - 24);
    const box = { ...L.panda, h: L.panda.h - lift };
    const p = assets.panda;
    const iw = p ? (p instanceof HTMLCanvasElement ? p.width : p.naturalWidth) : 0;
    const ih = p ? (p instanceof HTMLCanvasElement ? p.height : p.naturalHeight) : 0;
    if (p && iw > 0 && ih > 0) {
      const scale = Math.min(box.w / iw, box.h / ih);
      const dw = iw * scale;
      const dh = ih * scale;
      const dx = box.x + (box.w - dw) / 2;
      const dy = box.y + box.h - dh;
      if (!transparent) {
        const glow = ctx.createRadialGradient(dx + dw / 2, dy + dh * 0.52, 0, dx + dw / 2, dy + dh * 0.52, Math.max(dw, dh) * 0.8);
        glow.addColorStop(0, light ? "rgba(255,255,255,0.85)" : "rgba(255,255,255,0.30)");
        glow.addColorStop(1, "rgba(255,255,255,0)");
        ctx.fillStyle = glow;
        ctx.fillRect(box.x - 80, box.y - 80, box.w + 160, box.h + 160);
      }
      ctx.save();
      if (assets.pandaDropShadow) {
        ctx.shadowColor = "rgba(5,20,12,0.38)";
        ctx.shadowBlur = 44;
        ctx.shadowOffsetY = 22;
      }
      ctx.drawImage(p as CanvasImageSource, dx, dy, dw, dh);
      ctx.restore();
    } else if (assets.logo) {
      const s = Math.min(box.w, box.h, 420);
      ctx.drawImage(assets.logo, box.x + (box.w - s) / 2, box.y + box.h - s, s, s);
    }
  }

  // ---- stats card ----------------------------------------------------------------------------
  const pct = data.targetCalories > 0 ? (data.consumedCalories / data.targetCalories) * 100 : 0;
  const pctLabel = `${Math.round(pct)}%`;
  const over = pct > 100;
  const kcal = Math.round(data.consumedCalories).toLocaleString("id-ID");
  const target = Math.round(data.targetCalories).toLocaleString("id-ID");
  const macros: { label: string; value: string; color: string }[] = [
    { label: "Protein", value: `${Math.round(data.proteinG)} g`, color: P.protein },
    { label: "Karbo", value: `${Math.round(data.carbsG)} g`, color: P.carbs },
    { label: "Lemak", value: `${Math.round(data.fatG)} g`, color: P.fat },
  ];
  if (hasBudget) {
    macros.push({
      label: "Sisa budget",
      value: `Rp${Math.round(data.remainingBudgetIdr ?? 0).toLocaleString("id-ID")}`,
      color: P.accent,
    });
  }

  glass(ctx, soft, L.card, 52, P, transparent ? solid : P.glassTint);

  const drawBar = (x: number, y: number, bw: number) => {
    ctx.fillStyle = P.track;
    rr(ctx, x, y, bw, 22, 11);
    ctx.fill();
    const fw = Math.max(22, (bw * Math.min(100, pct)) / 100);
    if (pct > 0) {
      const g = ctx.createLinearGradient(x, 0, x + bw, 0);
      g.addColorStop(0, over ? P.over : P.barFrom);
      g.addColorStop(1, over ? "#fdba74" : P.barTo);
      ctx.fillStyle = g;
      rr(ctx, x, y, fw, 22, 11);
      ctx.fill();
    }
  };

  const drawPctChip = (right: number, y: number, size: number) => {
    ctx.save();
    ctx.font = `800 ${size}px ${F}`;
    const cw = ctx.measureText(pctLabel).width + 34;
    ctx.fillStyle = over ? "rgba(251,146,60,0.22)" : light ? "rgba(27,122,86,0.12)" : "rgba(212,243,106,0.18)";
    rr(ctx, right - cw, y, cw, size + 20, (size + 20) / 2);
    ctx.fill();
    ctx.fillStyle = over ? P.over : P.accent;
    ctx.textAlign = "center";
    ctx.fillText(pctLabel, right - cw / 2, y + size + 5);
    ctx.restore();
  };

  if (!L.side) {
    const S = stackCardHeight(L.numberSize, L.tileH);
    const ix = L.card.x + 48;
    const iw = L.card.w - 96;
    const top = L.card.y;

    ctx.textAlign = "left";
    ctx.fillStyle = P.sub;
    ctx.font = `700 25px ${F}`;
    setSpacing(ctx, 2);
    ctx.fillText("ASUPAN KALORI HARI INI", ix, top + S.labelBase);
    setSpacing(ctx, 0);
    drawPctChip(ix + iw, top + 36, 26);

    ctx.fillStyle = P.text;
    ctx.font = `800 ${L.numberSize}px ${F}`;
    setSpacing(ctx, -3);
    ctx.fillText(kcal, ix, top + S.numBase);
    const nw = ctx.measureText(kcal).width;
    setSpacing(ctx, 0);
    ctx.fillStyle = P.sub;
    ctx.font = `600 36px ${F}`;
    ctx.fillText(`/ ${target} kkal`, ix + nw + 18, top + S.numBase - 4);

    drawBar(ix, top + S.barY, iw);

    const gap = 16;
    const tw = (iw - gap * (macros.length - 1)) / macros.length;
    macros.forEach((m, i) => {
      const tx = ix + i * (tw + gap);
      const ty = top + S.macroY;
      ctx.fillStyle = P.tile;
      rr(ctx, tx, ty, tw, L.tileH, 28);
      ctx.fill();
      ctx.fillStyle = m.color;
      ctx.beginPath();
      ctx.arc(tx + 28, ty + 34, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.textAlign = "left";
      ctx.fillStyle = P.sub;
      ctx.font = `600 23px ${F}`;
      ctx.fillText(m.label, tx + 46, ty + 41);
      ctx.fillStyle = P.text;
      const vs = fit(ctx, m.value, tw - 48, macros.length === 4 ? 34 : 42, 800, F, 20);
      ctx.font = `800 ${vs}px ${F}`;
      ctx.fillText(m.value, tx + 24, ty + L.tileH - 24);
    });
  } else {
    const ix = L.card.x + 40;
    const iw = L.card.w - 80;
    const top = L.card.y;
    ctx.textAlign = "left";
    ctx.fillStyle = P.sub;
    ctx.font = `700 22px ${F}`;
    setSpacing(ctx, 1.5);
    ctx.fillText("ASUPAN KALORI", ix, top + 62);
    setSpacing(ctx, 0);
    drawPctChip(ix + iw, top + 30, 22);

    ctx.fillStyle = P.text;
    ctx.font = `800 ${L.numberSize}px ${F}`;
    setSpacing(ctx, -3);
    ctx.fillText(kcal, ix, top + 62 + 22 + L.numberSize * 0.9);
    setSpacing(ctx, 0);
    ctx.fillStyle = P.sub;
    ctx.font = `600 30px ${F}`;
    ctx.fillText(`dari ${target} kkal`, ix, top + 62 + 22 + L.numberSize * 0.9 + 42);

    const by = top + 62 + 22 + L.numberSize * 0.9 + 42 + 26;
    drawBar(ix, by, iw);

    let ry = by + 22 + 24;
    macros.forEach((m) => {
      ctx.fillStyle = m.color;
      ctx.beginPath();
      ctx.arc(ix + 8, ry + 22, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.textAlign = "left";
      ctx.fillStyle = P.sub;
      ctx.font = `600 26px ${F}`;
      ctx.fillText(m.label, ix + 28, ry + 31);
      ctx.textAlign = "right";
      ctx.fillStyle = P.text;
      const vs = fit(ctx, m.value, iw * 0.55, 30, 800, F, 20);
      ctx.font = `800 ${vs}px ${F}`;
      ctx.fillText(m.value, ix + iw, ry + 32);
      ry += 62;
    });
  }

  // ---- invite row (CTA + QR) ----------------------------------------------------------------
  if (L.invite) {
    const r = L.invite;
    ctx.save();
    ctx.shadowColor = "rgba(0,0,0,0.22)";
    ctx.shadowBlur = 26;
    ctx.shadowOffsetY = 10;
    ctx.fillStyle = P.ctaBg;
    rr(ctx, r.x, r.y, r.w, r.h, r.h / 2.4);
    ctx.fill();
    ctx.restore();

    const qrS = r.h - 28;
    const hasQr = !!assets.qr;
    const textRight = hasQr ? r.x + r.w - 14 - qrS - 24 : r.x + r.w - 40;
    const tx = r.x + 40;
    const tmax = textRight - tx;
    ctx.textAlign = "left";
    ctx.fillStyle = P.ctaText;
    const s1 = fit(ctx, "Pantau gizi & cari makan hemat", tmax, r.h > 140 ? 38 : 34, 800, F, 22);
    ctx.font = `800 ${s1}px ${F}`;
    ctx.fillText("Pantau gizi & cari makan hemat", tx, r.y + r.h / 2 - 6);
    ctx.fillStyle = P.ctaSub;
    const line2 = `Coba gratis di ${opts.inviteHost}`;
    const s2 = fit(ctx, line2, tmax, 28, 600, F, 18);
    ctx.font = `600 ${s2}px ${F}`;
    ctx.fillText(line2, tx, r.y + r.h / 2 + 34);

    if (hasQr && assets.qr) {
      const qx = r.x + r.w - 14 - qrS;
      const qy = r.y + 14;
      ctx.fillStyle = "#ffffff";
      rr(ctx, qx, qy, qrS, qrS, 22);
      ctx.fill();
      const inset = 10;
      ctx.drawImage(assets.qr, qx + inset, qy + inset, qrS - inset * 2, qrS - inset * 2);
    }
  }
}
