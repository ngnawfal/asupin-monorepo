"use client";

import { useState } from "react";
import { BellOff, CheckCircle2, Clock, Loader2, Send } from "lucide-react";
import { Button, Card, CardHeader, LogoMark, Segmented } from "@/components/ds";
import { ConfirmDialog } from "@/components/admin/Dialogs";
import { fmtNum } from "@/components/admin/format";
import { errorMessage, useAdminFail } from "@/components/admin/hooks";
import { AdminPage, Field, INPUT, TEXTAREA } from "@/components/admin/ui";
import { useApp } from "@/components/providers/AppProvider";
import { api, ApiError } from "@/lib/api";
import type { PushAudience } from "@/lib/types";

const TITLE_MAX = 60;
const BODY_MAX = 180;

const AUDIENCE_LABEL: Record<PushAudience, string> = {
  all: "semua pengguna",
  registered: "pengguna terdaftar",
};

type Outcome =
  | { kind: "sent"; sent: number; subscribers: number }
  | { kind: "unavailable" }
  | { kind: "limited"; message: string };

function Counter({ value, max }: { value: number; max: number }) {
  return (
    <span className={`num ${value > max ? "text-coral" : ""}`}>
      {value}/{max}
    </span>
  );
}

function PhonePreview({ title, body, url }: { title: string; body: string; url: string }) {
  return (
    <div className="surface-forest relative mx-auto w-full max-w-[320px] overflow-hidden rounded-[32px] p-4 shadow-float" aria-label="Pratinjau notifikasi di ponsel" role="img">
      <div className="flex items-center justify-between px-2 text-[12px] font-semibold text-white/90" aria-hidden="true">
        <span className="num">09.41</span>
        <span className="h-1.5 w-12 rounded-full bg-white/40" />
      </div>
      <p className="num mt-6 text-center text-[44px] font-medium leading-none tracking-[-0.03em] text-white" aria-hidden="true">
        09.41
      </p>
      <div className="glass-light mt-8 rounded-2xl p-3 text-left shadow-card">
        <div className="flex items-center gap-2">
          <LogoMark size={20} />
          <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-700">Asupin</span>
          <span className="ml-auto text-[11px] text-ink-600">sekarang</span>
        </div>
        <p className="mt-2 line-clamp-2 break-words text-sm font-semibold text-ink-950">{title || "Judul notifikasi"}</p>
        <p className="mt-0.5 line-clamp-4 break-words text-[13px] leading-snug text-ink-700">{body || "Isi notifikasi muncul di sini."}</p>
      </div>
      <p className="mt-4 truncate text-center text-[12px] text-white/75">Ketuk membuka {url || "/beranda"}</p>
    </div>
  );
}

export default function AdminNotificationsPage() {
  const { toast } = useApp();
  const fail = useAdminFail();
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [url, setUrl] = useState("/beranda");
  const [audience, setAudience] = useState<PushAudience>("all");
  const [confirming, setConfirming] = useState(false);
  const [sending, setSending] = useState(false);
  const [outcome, setOutcome] = useState<Outcome | null>(null);

  const errors = {
    title: title.trim() === "" ? "Judul wajib diisi." : null,
    body: body.trim() === "" ? "Isi wajib diisi." : null,
    url: url.trim() !== "" && !url.trim().startsWith("/") ? "Tautan harus diawali tanda / (mis. /beranda)." : null,
  };
  const valid = !errors.title && !errors.body && !errors.url;

  async function send() {
    setSending(true);
    try {
      const res = await api.admin.broadcast({
        title: title.trim(),
        body: body.trim(),
        url: url.trim() || "/beranda",
        audience,
      });
      setOutcome({ kind: "sent", sent: res.sent, subscribers: res.subscribers });
      toast(`Notifikasi terkirim ke ${fmtNum(res.sent)} perangkat.`, "success");
      setConfirming(false);
    } catch (err) {
      setConfirming(false);
      if (err instanceof ApiError && err.status === 503) {
        setOutcome({ kind: "unavailable" });
      } else if (err instanceof ApiError && err.status === 429) {
        setOutcome({ kind: "limited", message: errorMessage(err, "") });
      } else {
        fail(err, "Notifikasi gagal dikirim.");
      }
    } finally {
      setSending(false);
    }
  }

  return (
    <AdminPage title="Notifikasi" subtitle="Kirim pengumuman singkat ke ponsel pengguna yang mengaktifkan notifikasi.">
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_360px]">
        <Card className="min-w-0">
          <CardHeader title="Tulis notifikasi" description="Pendek dan jelas: judul maksimal 60 huruf, isi 180 huruf." />
          <form
            className="space-y-4"
            noValidate
            onSubmit={(e) => {
              e.preventDefault();
              if (valid) setConfirming(true);
            }}
          >
            <Field
              id="push-title"
              label="Judul"
              hint={
                <span className="flex justify-between gap-2">
                  <span>Contoh: Menu sehat baru di sekitarmu</span>
                  <Counter value={title.length} max={TITLE_MAX} />
                </span>
              }
            >
              <input id="push-title" className={INPUT} value={title} onChange={(e) => setTitle(e.target.value)} maxLength={TITLE_MAX} />
            </Field>
            <Field id="push-body" label="Isi" hint={<span className="flex justify-end"><Counter value={body.length} max={BODY_MAX} /></span>}>
              <textarea id="push-body" className={TEXTAREA} rows={4} value={body} onChange={(e) => setBody(e.target.value)} maxLength={BODY_MAX} />
            </Field>
            <Field
              id="push-url"
              label="Halaman yang dibuka"
              hint={errors.url ? <span className="text-coral">{errors.url}</span> : "Halaman di dalam Asupin, mis. /edukasi atau /rekomendasi."}
            >
              <input id="push-url" className={INPUT} value={url} onChange={(e) => setUrl(e.target.value)} aria-invalid={Boolean(errors.url)} />
            </Field>
            <div>
              <p className="mb-1.5 pl-1 text-[12px] font-medium text-ink-600" aria-hidden="true">
                Kirim ke
              </p>
              <Segmented<PushAudience>
                label="Kirim ke"
                value={audience}
                onChange={setAudience}
                options={[
                  { value: "all", label: "Semua" },
                  { value: "registered", label: "Terdaftar" },
                ]}
              />
              <p className="mt-1.5 pl-1 text-[12px] text-ink-500">
                {audience === "all" ? "Termasuk akun tamu yang masih aktif." : "Hanya akun dengan email, tanpa akun tamu."}
              </p>
            </div>

            {outcome?.kind === "sent" && (
              <div role="status" className="flex items-start gap-3 rounded-2xl bg-brand-soft px-4 py-3">
                <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-brand" aria-hidden="true" />
                <p className="text-sm text-ink-900">
                  Terkirim ke <span className="num font-semibold">{fmtNum(outcome.sent)}</span> dari{" "}
                  <span className="num font-semibold">{fmtNum(outcome.subscribers)}</span> perangkat.
                  {outcome.sent < outcome.subscribers && " Perangkat lain tidak menerima, biasanya karena notifikasinya sudah dimatikan."}
                </p>
              </div>
            )}
            {outcome?.kind === "unavailable" && (
              <div role="alert" className="flex items-start gap-3 rounded-2xl bg-coral-soft px-4 py-3">
                <BellOff className="mt-0.5 h-5 w-5 shrink-0 text-coral" aria-hidden="true" />
                <p className="text-sm text-ink-900">
                  Notifikasi belum disiapkan di server. Isi kunci VAPID di pengaturan server, lalu coba kirim lagi.
                </p>
              </div>
            )}
            {outcome?.kind === "limited" && (
              <div role="alert" className="flex items-start gap-3 rounded-2xl bg-lime-soft px-4 py-3 ring-1 ring-lime-deep/30">
                <Clock className="mt-0.5 h-5 w-5 shrink-0 text-forest" aria-hidden="true" />
                <p className="text-sm text-ink-900">
                  Batas 5 kiriman per jam sudah tercapai. Tunggu sebentar lalu coba lagi.
                  {outcome.message && <span className="block text-[13px] text-ink-600">{outcome.message}</span>}
                </p>
              </div>
            )}

            <div className="flex justify-end border-t border-ink-100 pt-4">
              <Button type="submit" disabled={!valid || sending}>
                {sending ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Send className="h-4 w-4" aria-hidden="true" />}
                Kirim notifikasi
              </Button>
            </div>
          </form>
        </Card>

        <div className="min-w-0 lg:sticky lg:top-6 lg:self-start">
          <Card>
            <CardHeader title="Pratinjau" description="Kira-kira begini tampilannya di layar kunci." />
            <PhonePreview title={title.trim()} body={body.trim()} url={url.trim()} />
          </Card>
        </div>
      </div>

      <ConfirmDialog
        open={confirming}
        tone="primary"
        title={`Kirim ke ${AUDIENCE_LABEL[audience]}?`}
        description="Notifikasi langsung muncul di ponsel mereka dan tidak bisa ditarik kembali."
        confirmLabel="Kirim sekarang"
        busy={sending}
        onConfirm={send}
        onCancel={() => setConfirming(false)}
      />
    </AdminPage>
  );
}
