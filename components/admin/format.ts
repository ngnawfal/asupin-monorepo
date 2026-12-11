/** Formatting helpers for the admin panel (Indonesian, Asia/Jakarta wall clock of the viewer). */

const NUM = new Intl.NumberFormat("id-ID");

export function fmtNum(n: number | null | undefined): string {
  if (n === null || n === undefined || Number.isNaN(n)) return "0";
  return NUM.format(n);
}

export function fmtPct(part: number, whole: number): string {
  if (!whole) return "0%";
  return `${Math.round((part / whole) * 100)}%`;
}

function parse(iso: string | null | undefined): Date | null {
  if (!iso) return null;
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? null : d;
}

/** "11 Des 2026, 09.15" */
export function fmtDateTime(iso: string | null | undefined): string {
  const d = parse(iso);
  if (!d) return "-";
  return d.toLocaleString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

/** "11 Des 2026" */
export function fmtDate(iso: string | null | undefined): string {
  const d = parse(iso);
  if (!d) return "-";
  return d.toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" });
}

/** "baru saja", "5 menit lalu", "kemarin", "3 hari lalu", else a date. */
export function fmtRelative(iso: string | null | undefined): string {
  const d = parse(iso);
  if (!d) return "-";
  const diff = Math.max(0, Date.now() - d.getTime());
  const min = Math.floor(diff / 60_000);
  if (min < 1) return "baru saja";
  if (min < 60) return `${min} menit lalu`;
  const hours = Math.floor(min / 60);
  if (hours < 24) return `${hours} jam lalu`;
  const days = Math.floor(hours / 24);
  if (days === 1) return "kemarin";
  if (days < 7) return `${days} hari lalu`;
  return fmtDate(iso);
}

export function fmtUptime(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const days = Math.floor(s / 86_400);
  const hours = Math.floor((s % 86_400) / 3_600);
  const minutes = Math.floor((s % 3_600) / 60);
  if (days > 0) return `${days} hari ${hours} jam`;
  if (hours > 0) return `${hours} jam ${minutes} menit`;
  if (minutes > 0) return `${minutes} menit`;
  return `${s} detik`;
}

export function shortCommit(commit: string | null | undefined): string {
  return commit ? commit.slice(0, 7) : "-";
}

export const SOURCE_LABELS: Record<string, string> = {
  google: "Google Maps",
  csv: "Impor CSV",
  manual: "Input manual",
  osm: "OpenStreetMap",
  grab: "GrabFood",
};

export function sourceLabel(source: string | null | undefined): string {
  if (!source) return "Tanpa sumber";
  return SOURCE_LABELS[source] ?? source;
}

export const AUDIT_ACTION_LABELS: Record<string, string> = {
  "user.role": "Mengubah peran pengguna",
  "user.delete": "Menghapus pengguna",
  "vendor.update": "Mengubah warung",
  "vendor.delete": "Menghapus warung",
  "vendor.bulk_delete": "Menghapus banyak warung",
  "menu.update": "Mengubah menu",
  "menu.delete": "Menghapus menu",
  "tip.create": "Menambah tips",
  "tip.update": "Mengubah tips",
  "tip.delete": "Menghapus tips",
  "guard_rule.update": "Mengubah aturan Medical Guard",
  "push.broadcast": "Mengirim notifikasi",
  "deploy.request": "Meminta update aplikasi",
  "deploy.rollback": "Mengembalikan versi sebelumnya",
  "deploy.refresh_branches": "Memuat ulang daftar branch",
};

export const GOAL_CHIP_LABELS: Record<string, string> = {
  cutting: "Turun berat",
  maintain: "Jaga berat",
  bulking: "Naik berat",
};
