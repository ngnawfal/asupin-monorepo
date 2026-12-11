export function formatRupiah(amount: number | null | undefined): string {
  if (amount === null || amount === undefined || Number.isNaN(amount)) {
    return "Rp0";
  }
  const sign = amount < 0 ? "-" : "";
  const formatted = Math.abs(Math.round(amount)).toLocaleString("id-ID");
  return `${sign}Rp${formatted}`;
}

export function formatDistance(meters: number | null | undefined): string {
  if (meters === null || meters === undefined) return "-";
  if (meters < 1000) return `${Math.round(meters)} m`;
  return `${(meters / 1000).toFixed(1)} km`;
}

export function formatDateID(dateStr: string): string {
  if (!dateStr) return "-";
  const d = new Date(dateStr.includes("T") ? dateStr : `${dateStr}T00:00:00`);
  if (Number.isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString("id-ID", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export function formatTimeID(isoStr: string): string {
  if (!isoStr) return "-";
  const d = new Date(isoStr);
  if (Number.isNaN(d.getTime())) return "-";
  return d.toLocaleTimeString("id-ID", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function getTodayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function getMondayISO(date = new Date()): string {
  const d = new Date(date);
  const day = d.getDay();
  const diff = d.getDate() - day + (day === 0 ? -6 : 1);
  d.setDate(diff);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${dd}`;
}

export function getMapsUrl(
  lat: number,
  lng: number,
  label?: string,
  mapsUrl?: string | null
): string {
  if (mapsUrl && mapsUrl.trim().length > 0) {
    return mapsUrl;
  }
  const query = label ? `${lat},${lng} (${label})` : `${lat},${lng}`;
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
}

export const DATA_SOURCE_LABELS: Record<string, string> = {
  manual: "Terverifikasi",
  osm: "OpenStreetMap",
  csv: "Google Maps",
  google: "Google Maps",
  grab: "GrabFood",
};

export const RULE_KEY_LABELS: Record<string, string> = {
  avoid_spicy: "Hindari Pedas",
  avoid_high_acid: "Hindari Asam",
  limit_fried: "Batasi Gorengan",
  avoid_high_sugar: "Hindari Tinggi Gula",
  limit_refined_carb: "Batasi Karbo Olahan",
  limit_sodium: "Batasi Natrium",
  avoid_fried_chol: "Hindari Gorengan (Kolesterol)",
  limit_saturated_fat: "Batasi Lemak Jenuh",
  limit_purine: "Batasi Purin",
  exclude_peanut: "Bebas Kacang",
  exclude_seafood: "Bebas Seafood",
  exclude_egg: "Bebas Telur",
  exclude_milk: "Bebas Susu",
  limit_sodium_heart: "Batasi Garam (Jantung)",
  limit_satfat_heart: "Batasi Lemak Jenuh (Jantung)",
  limit_fried_heart: "Batasi Gorengan (Jantung)",
  limit_sodium_kidney: "Batasi Garam (Ginjal)",
  limit_fried_liver: "Batasi Gorengan (Hati)",
  limit_sugar_liver: "Batasi Gula (Hati)",
  limit_satfat_liver: "Batasi Lemak Jenuh (Hati)",
  avoid_spicy_ibs: "Hindari Pedas (Pencernaan)",
  limit_fried_ibs: "Batasi Gorengan (Pencernaan)",
  limit_milk_lactose: "Batasi Susu (Laktosa)",
  avoid_food: "Makanan yang Kamu Hindari",
  estimate_allergy_check: "Cek Alergi (Menu Estimasi)",
};

export const VENDOR_TYPE_LABELS: Record<string, string> = {
  warteg: "Warteg",
  penyetan: "Penyetan",
  warung_makan: "Warung Makan",
  katering: "Katering",
  lainnya: "Lainnya",
};

export const GOAL_LABELS: Record<string, string> = {
  cutting: "Cutting (−300 kkal)",
  maintain: "Maintain (Tetap)",
  bulking: "Bulking (+300 kkal)",
};

export const CATEGORY_LABELS: Record<string, string> = {
  warteg_hacks: "Trik Warteg",
  maag_gerd: "Maag / GERD",
  diet_hemat: "Diet Hemat",
  protein_hemat: "Protein Hemat",
  diabetes: "Diabetes",
  hipertensi: "Hipertensi",
  kolesterol: "Kolesterol",
  asam_urat: "Asam Urat",
  umum: "Gizi Umum",
};

/** Generated guest accounts (`guest-…@guest.asupin.id`) should never show their technical email. */
export function isGuestEmail(email?: string | null): boolean {
  return Boolean(email && email.toLowerCase().endsWith("@guest.asupin.id"));
}

/** Email for display: guests see a friendly label instead of the generated address. */
export function displayEmail(email?: string | null): string {
  if (!email) return "";
  return isGuestEmail(email) ? "Akun tamu · dihapus otomatis dalam 24 jam" : email;
}

/** TKPI names carry an English gloss: "Wortel, segar (Carrot, fresh)" → "Wortel, segar". */
export function foodName(name: string): string {
  return name.replace(/\s*\([^)]*\)/g, "").trim() || name;
}
