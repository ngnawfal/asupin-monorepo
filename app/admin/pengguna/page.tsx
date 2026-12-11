"use client";

import { useState } from "react";
import { Loader2, ShieldCheck, ShieldOff, Trash2, Users } from "lucide-react";
import { Button, Card, Segmented } from "@/components/ds";
import { ConfirmDialog } from "@/components/admin/Dialogs";
import { fmtDate, fmtNum, fmtRelative } from "@/components/admin/format";
import { useAdmin, useAdminFail, useAdminQuery, useDebounced, useMedicalLabels, usePageFor } from "@/components/admin/hooks";
import {
  AdminPage,
  EmptyState,
  ErrorBanner,
  FOCUS,
  Pagination,
  Pill,
  SearchField,
  SkeletonRows,
  TD,
  TH,
} from "@/components/admin/ui";
import { useApp } from "@/components/providers/AppProvider";
import { api } from "@/lib/api";
import type { AdminUser, AdminUserKind } from "@/lib/types";

const PER_PAGE = 20;

const KIND_OPTIONS: { value: AdminUserKind; label: string }[] = [
  { value: "all", label: "Semua" },
  { value: "registered", label: "Terdaftar" },
  { value: "guest", label: "Tamu" },
  { value: "admin", label: "Admin" },
];

const DELETE_ICON_BTN = `press inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-surface text-coral ring-1 ring-ink-100 transition-colors hover:bg-coral-soft cursor-pointer disabled:cursor-not-allowed disabled:text-ink-400 disabled:hover:bg-surface ${FOCUS}`;

type Pending = { kind: "role" | "delete"; user: AdminUser } | null;

function UserIdentity({ user, isMe }: { user: AdminUser; isMe: boolean }) {
  const name = user.name || "Tanpa nama";
  return (
    <div className="flex min-w-0 items-center gap-3">
      <span
        aria-hidden="true"
        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-sm font-semibold ${
          user.is_guest ? "bg-ink-100 text-ink-700" : "bg-mint text-forest"
        }`}
      >
        {name.charAt(0).toUpperCase()}
      </span>
      <span className="min-w-0">
        <span className="flex items-center gap-1.5">
          <span className="truncate text-sm font-semibold text-ink-950">{name}</span>
          {isMe && <Pill tone="lime">Kamu</Pill>}
        </span>
        <span className="block truncate text-[13px] text-ink-500" title={user.email}>
          {user.email}
        </span>
      </span>
    </div>
  );
}

function RolePill({ user }: { user: AdminUser }) {
  if (user.role === "admin") return <Pill tone="forest" icon={ShieldCheck}>Admin</Pill>;
  if (user.is_guest) return <Pill tone="outline">Tamu</Pill>;
  return <Pill tone="brand">Pengguna</Pill>;
}

function HealthChips({ user, label }: { user: AdminUser; label: (code: string) => string }) {
  const chips = [
    ...user.conditions.map((c) => ({ key: `c-${c}`, text: label(c), tone: "teal" as const })),
    ...user.allergies.map((a) => ({ key: `a-${a}`, text: label(a), tone: "coral" as const })),
  ];
  if (!user.has_profile) return <span className="text-[13px] text-ink-500">Profil belum diisi</span>;
  if (chips.length === 0) return <span className="text-[13px] text-ink-500">Tidak ada</span>;
  const shown = chips.slice(0, 3);
  const rest = chips.length - shown.length;
  return (
    <div className="flex flex-wrap gap-1">
      {shown.map((c) => (
        <Pill key={c.key} tone={c.tone}>
          {c.text}
        </Pill>
      ))}
      {rest > 0 && (
        <Pill tone="ink" title={chips.slice(3).map((c) => c.text).join(", ")}>
          +{rest}
        </Pill>
      )}
    </div>
  );
}

function UserActions({
  user,
  isMe,
  busy,
  onRole,
  onDelete,
}: {
  user: AdminUser;
  isMe: boolean;
  busy: boolean;
  onRole: () => void;
  onDelete: () => void;
}) {
  const isAdmin = user.role === "admin";
  const roleBlocked = isMe ? "Kamu tidak bisa mengubah peranmu sendiri" : user.is_guest ? "Akun tamu tidak bisa dijadikan admin" : undefined;
  return (
    <div className="flex items-center justify-end gap-2">
      <Button variant="secondary" size="sm" className="whitespace-nowrap" onClick={onRole} disabled={busy || Boolean(roleBlocked)} title={roleBlocked}>
        {busy ? (
          <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
        ) : isAdmin ? (
          <ShieldOff className="h-3.5 w-3.5" aria-hidden="true" />
        ) : (
          <ShieldCheck className="h-3.5 w-3.5 text-brand" aria-hidden="true" />
        )}
        {isAdmin ? "Cabut admin" : "Jadikan admin"}
      </Button>
      <button
        type="button"
        onClick={onDelete}
        disabled={busy || isMe}
        aria-label={`Hapus ${user.name || user.email}`}
        title={isMe ? "Kamu tidak bisa menghapus akunmu sendiri di sini" : "Hapus pengguna"}
        className={DELETE_ICON_BTN}
      >
        <Trash2 className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
      </button>
    </div>
  );
}

export default function AdminUsersPage() {
  const { toast } = useApp();
  const fail = useAdminFail();
  const { meId, meEmail } = useAdmin();
  const medical = useMedicalLabels();

  const [qInput, setQInput] = useState("");
  const [kind, setKind] = useState<AdminUserKind>("all");
  const q = useDebounced(qInput.trim());
  const filterKey = `${q}|${kind}`;
  const [page, setPage] = usePageFor(filterKey);

  const { data, error, loading, reload, setData } = useAdminQuery(
    `users:${filterKey}:${page}`,
    () => api.admin.users({ q, kind, page, per_page: PER_PAGE }),
    "Daftar pengguna gagal dimuat.",
  );

  const [pending, setPending] = useState<Pending>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const isMe = (u: AdminUser) => u.id === meId || (meEmail !== null && u.email === meEmail);
  const filtered = q !== "" || kind !== "all";

  async function confirmPending() {
    if (!pending) return;
    const { user } = pending;
    setBusyId(user.id);
    try {
      if (pending.kind === "role") {
        const nextRole = user.role === "admin" ? "user" : "admin";
        const updated = await api.admin.setUserRole(user.id, nextRole);
        // In the "Admin" filter a demoted account no longer belongs on the page.
        if (kind === "admin") reload();
        else setData((prev) => ({ ...prev, items: prev.items.map((it) => (it.id === updated.id ? updated : it)) }));
        toast(
          nextRole === "admin" ? `${user.name || user.email} sekarang admin.` : `Akses admin ${user.name || user.email} dicabut.`,
          "success",
        );
      } else {
        await api.admin.deleteUser(user.id);
        toast(`Akun ${user.name || user.email} dihapus.`, "success");
        reload();
      }
      setPending(null);
    } catch (err) {
      fail(err, pending.kind === "role" ? "Peran gagal diubah." : "Pengguna gagal dihapus.");
    } finally {
      setBusyId(null);
    }
  }

  const items = data?.items ?? [];
  const pendingName = pending ? pending.user.name || pending.user.email : "";

  return (
    <AdminPage title="Pengguna" subtitle="Cari akun, atur siapa yang jadi admin, dan hapus akun yang tidak dipakai.">
      <Card tight className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <SearchField
          id="admin-user-search"
          label="Cari pengguna"
          value={qInput}
          onChange={setQInput}
          placeholder="Cari nama atau email…"
          className="w-full sm:max-w-[320px]"
        />
        <div className="-mx-1 overflow-x-auto px-1 [scrollbar-width:none]">
          <Segmented<AdminUserKind> label="Jenis akun" value={kind} onChange={setKind} options={KIND_OPTIONS} />
        </div>
      </Card>

      {error && <ErrorBanner message={error} onRetry={reload} />}

      <Card className="min-w-0" aria-busy={loading}>
        {!data && loading ? (
          <SkeletonRows rows={8} height={60} />
        ) : items.length === 0 ? (
          <EmptyState
            icon={Users}
            title={filtered ? "Tidak ada yang cocok" : "Belum ada pengguna"}
            text={filtered ? "Coba kata kunci lain atau tampilkan semua jenis akun." : "Akun baru akan muncul di sini begitu ada yang mendaftar."}
            action={
              filtered ? (
                <Button
                  onClick={() => {
                    setQInput("");
                    setKind("all");
                  }}
                >
                  Tampilkan semua
                </Button>
              ) : undefined
            }
          />
        ) : (
          <>
            {/* Desktop table */}
            <div className="hidden xl:block">
              <table className="w-full table-fixed text-sm">
                <caption className="sr-only">Daftar pengguna</caption>
                <thead>
                  <tr>
                    <th scope="col" className={`${TH} w-[26%] pl-0`}>Pengguna</th>
                    <th scope="col" className={`${TH} w-[10%]`}>Peran</th>
                    <th scope="col" className={`${TH} w-[20%]`}>Kondisi & alergi</th>
                    <th scope="col" className={`${TH} w-[9%] text-right`}>Catatan</th>
                    <th scope="col" className={`${TH} w-[11%]`}>Terakhir aktif</th>
                    <th scope="col" className={`${TH} w-[10%]`}>Dibuat</th>
                    <th scope="col" className={`${TH} w-[14%] pr-0 text-right`}>
                      <span className="sr-only">Aksi</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((u) => (
                    <tr key={u.id} className="border-t border-ink-100">
                      <td className={`${TD} pl-0`}>
                        <UserIdentity user={u} isMe={isMe(u)} />
                      </td>
                      <td className={TD}>
                        <RolePill user={u} />
                      </td>
                      <td className={TD}>
                        <HealthChips user={u} label={medical.label} />
                      </td>
                      <td className={`${TD} num text-right text-ink-900`}>{fmtNum(u.food_logs)}</td>
                      <td className={`${TD} text-[13px] text-ink-600`} title={u.last_active_at ?? undefined}>
                        {u.last_active_at ? fmtRelative(u.last_active_at) : "Belum pernah"}
                      </td>
                      <td className={`${TD} text-[13px] text-ink-600`}>{fmtDate(u.created_at)}</td>
                      <td className={`${TD} pr-0`}>
                        <UserActions
                          user={u}
                          isMe={isMe(u)}
                          busy={busyId === u.id}
                          onRole={() => setPending({ kind: "role", user: u })}
                          onDelete={() => setPending({ kind: "delete", user: u })}
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Cards below xl */}
            <ul className="grid gap-3 md:grid-cols-2 xl:hidden">
              {items.map((u) => (
                <li key={u.id} className="flex min-w-0 flex-col gap-3 rounded-2xl p-4 ring-1 ring-ink-100">
                  <div className="flex items-start justify-between gap-3">
                    <UserIdentity user={u} isMe={isMe(u)} />
                    <RolePill user={u} />
                  </div>
                  <HealthChips user={u} label={medical.label} />
                  <dl className="grid grid-cols-3 gap-2 rounded-2xl bg-ink-50 px-3 py-2.5 text-[12px]">
                    <div className="min-w-0">
                      <dt className="text-ink-600">Catatan</dt>
                      <dd className="num truncate font-medium text-ink-950">{fmtNum(u.food_logs)}</dd>
                    </div>
                    <div className="min-w-0">
                      <dt className="text-ink-600">Aktif</dt>
                      <dd className="truncate font-medium text-ink-950">
                        {u.last_active_at ? fmtRelative(u.last_active_at) : "Belum"}
                      </dd>
                    </div>
                    <div className="min-w-0">
                      <dt className="text-ink-600">Dibuat</dt>
                      <dd className="truncate font-medium text-ink-950">{fmtDate(u.created_at)}</dd>
                    </div>
                  </dl>
                  <UserActions
                    user={u}
                    isMe={isMe(u)}
                    busy={busyId === u.id}
                    onRole={() => setPending({ kind: "role", user: u })}
                    onDelete={() => setPending({ kind: "delete", user: u })}
                  />
                </li>
              ))}
            </ul>

            <div className="mt-5 border-t border-ink-100 pt-4">
              <Pagination page={page} perPage={PER_PAGE} total={data?.total ?? 0} onPage={setPage} noun="pengguna" />
            </div>
          </>
        )}
      </Card>

      <ConfirmDialog
        open={pending?.kind === "role"}
        tone="primary"
        title={pending?.user.role === "admin" ? "Cabut akses admin?" : "Jadikan admin?"}
        description={
          pending?.user.role === "admin"
            ? `${pendingName} tidak akan bisa membuka panel admin lagi.`
            : `${pendingName} akan bisa membuka panel admin dan mengubah data aplikasi.`
        }
        confirmLabel={pending?.user.role === "admin" ? "Cabut admin" : "Jadikan admin"}
        busy={busyId !== null}
        onConfirm={confirmPending}
        onCancel={() => setPending(null)}
      />
      <ConfirmDialog
        open={pending?.kind === "delete"}
        title={`Hapus akun ${pendingName}?`}
        description="Semua datanya ikut terhapus: profil, catatan makan, mood, dan riwayat chat. Tindakan ini tidak bisa dibatalkan."
        confirmLabel="Hapus akun"
        busy={busyId !== null}
        onConfirm={confirmPending}
        onCancel={() => setPending(null)}
      />
    </AdminPage>
  );
}
