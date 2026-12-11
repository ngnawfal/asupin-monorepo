"use client";

import { useEffect, useState } from "react";
import {
  Check,
  GitBranch,
  History,
  KeyRound,
  Loader2,
  Minus,
  Monitor,
  RefreshCw,
  Rocket,
  RotateCcw,
  Server,
  TriangleAlert,
  Wrench,
} from "lucide-react";
import { Button, Card, CardHeader, Eyebrow } from "@/components/ds";
import { ConfirmDialog } from "@/components/admin/Dialogs";
import {
  JOB_TARGET_LABEL,
  JobStatePill,
  LogPanel,
  StepList,
  isJobActive,
  jobTitle,
} from "@/components/admin/DeployJobView";
import { fmtDateTime, fmtRelative, fmtUptime, shortCommit } from "@/components/admin/format";
import { isForbidden, useAdmin, useAdminFail, useAdminQuery } from "@/components/admin/hooks";
import { AdminPage, EmptyState, ErrorBanner, Field, FOCUS, Pill, SelectPill } from "@/components/admin/ui";
import { useApp } from "@/components/providers/AppProvider";
import { api } from "@/lib/api";
import type { AdminSystem, DeployBranch, DeployCurrent, DeployJob, DeployJobLog, DeployJobTarget, DeployTarget } from "@/lib/types";

const POLL_MS = 2000;

const FEATURE_LABELS: Record<string, string> = {
  guest: "Akses tamu",
  push: "Notifikasi",
  assistant: "Asisten AI",
  scanner: "Scan makanan",
  grab: "GrabFood",
};

const TARGET_INFO: Record<DeployTarget, { title: string; icon: typeof Monitor; note: string }> = {
  fe: {
    title: "Frontend",
    icon: Monitor,
    note: "Kode diambil lalu di-build (2–4 menit). Jika versi baru tidak merespons, versi lama dipulihkan otomatis.",
  },
  be: {
    title: "Backend",
    icon: Server,
    note: "Kode diambil lalu di-build di server (pertama kali sekitar 11 menit, berikutnya beberapa menit). Server API dimulai ulang beberapa detik dan database diperbarui otomatis. Jika gagal, versi lama dipulihkan.",
  },
};

type Pending = { kind: "deploy"; target: DeployJobTarget } | { kind: "rollback"; target: DeployTarget } | null;

function pickBranch(choice: string | null, current: DeployCurrent | null, branches: DeployBranch[]): string {
  if (choice && branches.some((b) => b.name === choice)) return choice;
  if (current && branches.some((b) => b.name === current.branch)) return current.branch;
  return branches[0]?.name ?? "";
}

function withJob(prev: AdminSystem, job: DeployJob): AdminSystem {
  return {
    ...prev,
    deploy: {
      ...prev.deploy,
      job,
      history: [job, ...prev.deploy.history.filter((h) => h.id !== job.id)].slice(0, 10),
    },
  };
}

function AccessAlert({ target, repo, message }: { target: DeployTarget; repo: string; message: string }) {
  return (
    <div role="alert" className="rounded-2xl bg-coral-soft px-4 py-3">
      <p className="flex items-start gap-2 text-sm font-medium text-ink-950">
        <KeyRound className="mt-0.5 h-4 w-4 shrink-0 text-coral" aria-hidden="true" />
        {message}
      </p>
      <p className="mt-1.5 pl-6 text-[13px] leading-relaxed text-ink-800">
        Cara memperbaiki: buka repo <span className="font-semibold">{repo}</span> di GitHub, masuk ke Settings lalu Deploy keys,
        tambahkan kunci publik server {target === "fe" ? "frontend" : "backend"} dengan akses baca saja. Setelah itu tekan
        &ldquo;Muat ulang daftar branch&rdquo;.
      </p>
    </div>
  );
}

function TargetCard({
  target,
  system,
  branch,
  onBranch,
  disabled,
  onDeploy,
  onRollback,
}: {
  target: DeployTarget;
  system: AdminSystem;
  branch: string;
  onBranch: (v: string) => void;
  disabled: boolean;
  onDeploy: () => void;
  onRollback: () => void;
}) {
  const info = TARGET_INFO[target];
  const Icon = info.icon;
  const { deploy } = system;
  const current = deploy.current[target];
  const branches = deploy.branches[target];
  const accessError = target === "fe" ? deploy.branches.fe_error : deploy.branches.be_error;
  const repo = deploy.repos[target];
  const selectId = `branch-${target}`;
  const warnMain = target === "fe" && branch === "main";
  const sameAsCurrent = current !== null && branch === current.branch && branches.find((b) => b.name === branch)?.commit === current.commit;

  return (
    <Card className="flex min-w-0 flex-col">
      <div className="mb-4 flex items-start gap-3">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-mint text-forest" aria-hidden="true">
          <Icon className="h-5 w-5" strokeWidth={1.75} />
        </span>
        <div className="min-w-0">
          <h2 className="text-[17px] font-semibold tracking-[-0.01em] text-ink-950">{info.title}</h2>
          <p className="truncate text-[13px] text-ink-500" title={repo}>
            {repo}
          </p>
        </div>
      </div>

      <dl className="grid grid-cols-3 gap-2 rounded-2xl bg-ink-50 px-4 py-3">
        {current ? (
          <>
            <div className="min-w-0">
              <dt className="text-[12px] text-ink-600">Branch</dt>
              <dd className="truncate text-sm font-semibold text-ink-950" title={current.branch}>
                {current.branch}
              </dd>
            </div>
            <div className="min-w-0">
              <dt className="text-[12px] text-ink-600">Commit</dt>
              <dd className="num truncate text-sm font-semibold text-ink-950" title={current.commit}>
                {shortCommit(current.commit)}
              </dd>
            </div>
            <div className="min-w-0">
              <dt className="text-[12px] text-ink-600">Dipasang</dt>
              <dd className="truncate text-sm font-semibold text-ink-950" title={fmtDateTime(current.deployed_at)}>
                {fmtRelative(current.deployed_at)}
              </dd>
            </div>
          </>
        ) : (
          <div className="col-span-3">
            <dt className="text-[12px] text-ink-600">Versi terpasang</dt>
            <dd className="text-sm text-ink-800">Belum pernah di-update lewat panel ini.</dd>
          </div>
        )}
      </dl>

      {accessError && (
        <div className="mt-4">
          <AccessAlert target={target} repo={repo} message={accessError} />
        </div>
      )}

      <Field
        id={selectId}
        label="Branch yang mau dipasang"
        className="mt-4"
        hint={
          warnMain ? (
            <span className="flex items-start gap-1.5 text-ink-900">
              <TriangleAlert className="mt-0.5 h-3.5 w-3.5 shrink-0 text-coral" aria-hidden="true" />
              Branch main bukan branch lomba. Pastikan memang ini yang mau dipasang.
            </span>
          ) : sameAsCurrent ? (
            "Branch ini sudah terpasang di commit terbarunya."
          ) : undefined
        }
      >
        <SelectPill id={selectId} value={branch} onChange={onBranch} disabled={disabled || branches.length === 0}>
          {branches.length === 0 && <option value="">Daftar branch kosong</option>}
          {branches.map((b) => (
            <option key={b.name} value={b.name}>
              {b.name} · {shortCommit(b.commit)}
              {current?.branch === b.name ? " (terpasang)" : ""}
            </option>
          ))}
        </SelectPill>
      </Field>

      <p className="mt-3 text-[13px] leading-relaxed text-ink-600">{info.note}</p>

      <div className="mt-auto flex flex-col-reverse gap-2 pt-5 sm:flex-row sm:items-center sm:justify-between">
        <Button
          variant="ghost"
          size="sm"
          onClick={onRollback}
          disabled={disabled || !current?.previous_commit}
          title={current?.previous_commit ? `Kembali ke ${shortCommit(current.previous_commit)}` : "Belum ada versi sebelumnya"}
        >
          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
          Kembalikan versi sebelumnya
        </Button>
        <Button onClick={onDeploy} disabled={disabled || !branch}>
          <Rocket className="h-4 w-4" aria-hidden="true" />
          Update {info.title.toLowerCase()}
        </Button>
      </div>
    </Card>
  );
}

function ServerCard({ system }: { system: AdminSystem }) {
  const { api: apiInfo, features, deploy } = system;
  return (
    <Card className="min-w-0">
      <CardHeader title="Server" description="Versi yang sedang berjalan dan fitur yang aktif." />
      <dl className="grid grid-cols-2 gap-2">
        <div className="rounded-2xl bg-ink-50 px-4 py-3">
          <dt className="text-[12px] text-ink-600">Versi API</dt>
          <dd className="num text-sm font-semibold text-ink-950">{apiInfo.version}</dd>
        </div>
        <div className="rounded-2xl bg-ink-50 px-4 py-3">
          <dt className="text-[12px] text-ink-600">Commit</dt>
          <dd className="num text-sm font-semibold text-ink-950" title={apiInfo.commit ?? undefined}>
            {shortCommit(apiInfo.commit)}
          </dd>
        </div>
        <div className="col-span-2 rounded-2xl bg-ink-50 px-4 py-3">
          <dt className="text-[12px] text-ink-600">Menyala sejak</dt>
          <dd className="text-sm font-semibold text-ink-950">
            <span className="num">{fmtUptime(apiInfo.uptime_s)}</span>
            <span className="font-normal text-ink-600"> · {fmtDateTime(apiInfo.started_at)}</span>
          </dd>
        </div>
      </dl>

      <Eyebrow className="mt-5 mb-2">Layanan</Eyebrow>
      {deploy.services.length === 0 ? (
        <p className="text-[13px] text-ink-500">Belum ada data layanan.</p>
      ) : (
        <ul className="flex flex-wrap gap-1.5">
          {deploy.services.map((s) => (
            <li key={s.name}>
              <Pill tone={s.active ? "brand" : "coral"} title={s.active ? "Berjalan" : "Mati"}>
                <span className={`mr-1 inline-block h-1.5 w-1.5 rounded-full ${s.active ? "bg-brand" : "bg-coral"}`} aria-hidden="true" />
                {s.name}
                <span className="sr-only">: {s.active ? "berjalan" : "mati"}</span>
              </Pill>
            </li>
          ))}
        </ul>
      )}

      <Eyebrow className="mt-5 mb-2">Fitur</Eyebrow>
      <ul className="flex flex-wrap gap-1.5">
        {Object.entries(features).map(([key, on]) => (
          <li key={key}>
            <Pill tone={on ? "brand" : "ink"} icon={on ? Check : Minus}>
              {FEATURE_LABELS[key] ?? key}
              <span className="sr-only">: {on ? "aktif" : "nonaktif"}</span>
            </Pill>
          </li>
        ))}
      </ul>
    </Card>
  );
}

function UpdateSkeleton() {
  return (
    <div className="space-y-5" aria-hidden="true">
      <div className="grid gap-5 lg:grid-cols-2">
        <div className="skeleton h-[380px] rounded-3xl" />
        <div className="skeleton h-[380px] rounded-3xl" />
      </div>
      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="skeleton h-[460px] rounded-3xl" />
        <div className="skeleton h-[320px] rounded-3xl" />
      </div>
    </div>
  );
}

export default function AdminUpdatePage() {
  const { toast } = useApp();
  const fail = useAdminFail();
  const { markForbidden } = useAdmin();
  const { data: system, error, loading, reload, setData } = useAdminQuery("system", api.admin.system, "Status server gagal dimuat.");

  const [feChoice, setFeChoice] = useState<string | null>(null);
  const [beChoice, setBeChoice] = useState<string | null>(null);
  const [selectedJobId, setSelectedJobId] = useState<string | null>(null);
  const [pending, setPending] = useState<Pending>(null);
  const [submitting, setSubmitting] = useState(false);
  const [restarting, setRestarting] = useState(false);
  const [log, setLog] = useState<DeployJobLog | null>(null);

  const deploy = system?.deploy;
  const latest = deploy?.job ?? null;
  const busy = isJobActive(latest);
  const latestId = latest?.id ?? null;
  const shownJob = (selectedJobId && deploy?.history.find((j) => j.id === selectedJobId)) || latest;
  const shownId = shownJob?.id ?? null;
  const shownActive = isJobActive(shownJob);
  const shownLog = log && log.id === shownId ? log : null;

  // While a job is queued/running: refresh /admin/system every 2 s. When a BE deploy restarts the API the
  // calls fail for a few seconds; keep polling quietly and show a calm notice instead of an error.
  useEffect(() => {
    if (!busy || !latestId) return;
    let alive = true;
    const id = setInterval(() => {
      api.admin.system().then(
        (next) => {
          if (!alive) return;
          setRestarting(false);
          setData(() => next);
          const job = next.deploy.job;
          if (job?.id === latestId && !isJobActive(job)) {
            if (job.state === "success") {
              toast(
                job.action === "branches"
                  ? "Daftar branch diperbarui."
                  : job.target === "be"
                    ? "Update selesai."
                    : "Update selesai. Muat ulang halaman untuk memakai frontend terbaru.",
                "success",
              );
            } else {
              toast(job.message || "Proses update gagal. Lihat catatan di bawah.", "error");
            }
          }
        },
        (err: unknown) => {
          if (!alive) return;
          if (isForbidden(err)) markForbidden();
          else setRestarting(true);
        },
      );
    }, POLL_MS);
    return () => {
      alive = false;
      clearInterval(id);
    };
  }, [busy, latestId, setData, toast, markForbidden]);

  // Log of the job on screen: once for finished jobs, every 2 s while it runs. Failures stay quiet.
  useEffect(() => {
    if (!shownId) return;
    let alive = true;
    const load = () =>
      api.admin.deployLog(shownId).then(
        (next) => {
          if (alive) setLog(next);
        },
        () => {},
      );
    load();
    const id = shownActive ? setInterval(load, POLL_MS) : undefined;
    return () => {
      alive = false;
      clearInterval(id);
    };
  }, [shownId, shownActive]);

  const enabled = deploy?.enabled ?? false;
  const actionsDisabled = !enabled || busy || submitting;
  const feBranch = system ? pickBranch(feChoice, system.deploy.current.fe, system.deploy.branches.fe) : "";
  const beBranch = system ? pickBranch(beChoice, system.deploy.current.be, system.deploy.branches.be) : "";

  async function runJob(request: () => Promise<DeployJob>, okText: string) {
    setSubmitting(true);
    try {
      const job = await request();
      setData((prev) => withJob(prev, job));
      setSelectedJobId(null);
      toast(okText, "success");
      setPending(null);
    } catch (err) {
      fail(err, "Permintaan gagal dikirim.");
      setPending(null);
      reload();
    } finally {
      setSubmitting(false);
    }
  }

  function confirmPending() {
    if (!pending) return;
    if (pending.kind === "rollback") {
      runJob(() => api.admin.rollback(pending.target), `Mengembalikan ${JOB_TARGET_LABEL[pending.target].toLowerCase()} ke versi sebelumnya.`);
      return;
    }
    const t = pending.target;
    runJob(
      () =>
        api.admin.deploy({
          target: t,
          ...(t !== "be" ? { fe_branch: feBranch } : {}),
          ...(t !== "fe" ? { be_branch: beBranch } : {}),
        }),
      `Update ${JOB_TARGET_LABEL[t].toLowerCase()} dimulai.`,
    );
  }

  const refreshBranches = () => runJob(() => api.admin.refreshBranches(), "Memuat ulang daftar branch…");

  const pendingDescription = (() => {
    if (!pending || !system) return null;
    if (pending.kind === "rollback") {
      const prev = system.deploy.current[pending.target]?.previous_commit;
      return (
        <p>
          {JOB_TARGET_LABEL[pending.target]} dikembalikan ke commit <span className="num font-semibold text-ink-950">{shortCommit(prev)}</span>.
          Pakai ini jika versi terbaru bermasalah.
        </p>
      );
    }
    const t = pending.target;
    return (
      <div className="space-y-2">
        {t !== "be" && (
          <p>
            <span className="font-semibold text-ink-950">Frontend</span> dari branch{" "}
            <span className="font-semibold text-ink-950">{feBranch}</span>. {TARGET_INFO.fe.note}
          </p>
        )}
        {t !== "fe" && (
          <p>
            <span className="font-semibold text-ink-950">Backend</span> dari branch{" "}
            <span className="font-semibold text-ink-950">{beBranch}</span>. {TARGET_INFO.be.note}
          </p>
        )}
        {t !== "be" && feBranch === "main" && (
          <p className="flex items-start gap-1.5 rounded-2xl bg-coral-soft px-3 py-2 text-ink-900">
            <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0 text-coral" aria-hidden="true" />
            Branch main bukan branch lomba.
          </p>
        )}
      </div>
    );
  })();

  return (
    <AdminPage
      title="Update aplikasi"
      subtitle="Pasang versi terbaru frontend dan backend dari branch yang kamu pilih."
      actions={
        system && (
          <>
            <Button variant="secondary" size="sm" onClick={refreshBranches} disabled={actionsDisabled}>
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              Muat ulang daftar branch
            </Button>
            <Button size="sm" onClick={() => setPending({ kind: "deploy", target: "both" })} disabled={actionsDisabled || !feBranch || !beBranch}>
              <Rocket className="h-3.5 w-3.5" aria-hidden="true" />
              Update keduanya
            </Button>
          </>
        )
      }
    >
      {error && <ErrorBanner message={error} onRetry={reload} />}

      {!system ? (
        loading ? <UpdateSkeleton /> : null
      ) : (
        <>
          {!enabled && (
            <Card className="flex flex-col gap-4 sm:flex-row sm:items-start">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-lime-soft text-forest ring-1 ring-lime-deep/40" aria-hidden="true">
                <Wrench className="h-5 w-5" strokeWidth={1.75} />
              </span>
              <div className="min-w-0">
                <h2 className="text-[17px] font-semibold tracking-[-0.01em] text-ink-950">Updater belum terpasang di server</h2>
                <p className="mt-1 text-sm leading-relaxed text-ink-600">
                  Panel ini hanya mengirim permintaan; yang memasang versi baru adalah program updater di VPS. Pasang updater dan isi
                  pengaturan DEPLOY_DIR di server, lalu muat ulang halaman ini. Sampai saat itu tombol update dimatikan.
                </p>
              </div>
            </Card>
          )}

          {busy && (
            <div role="status" className="flex items-center gap-3 rounded-3xl bg-lime-soft px-4 py-3 ring-1 ring-lime-deep/30 sm:px-5">
              <Loader2 className="h-4 w-4 shrink-0 animate-spin text-forest motion-reduce:animate-none" aria-hidden="true" />
              <p className="text-sm text-ink-900">
                {restarting
                  ? "Server sedang dimulai ulang… panel tersambung lagi dalam beberapa detik."
                  : "Proses update sedang berjalan. Tombol update aktif lagi setelah selesai."}
              </p>
            </div>
          )}

          {system.deploy.branches.refreshed_at && (
            <p className="flex items-center gap-1.5 text-[13px] text-ink-600">
              <GitBranch className="h-3.5 w-3.5" aria-hidden="true" />
              Daftar branch diperbarui {fmtRelative(system.deploy.branches.refreshed_at)}
            </p>
          )}

          <div className="grid gap-5 lg:grid-cols-2">
            <TargetCard
              target="fe"
              system={system}
              branch={feBranch}
              onBranch={setFeChoice}
              disabled={actionsDisabled}
              onDeploy={() => setPending({ kind: "deploy", target: "fe" })}
              onRollback={() => setPending({ kind: "rollback", target: "fe" })}
            />
            <TargetCard
              target="be"
              system={system}
              branch={beBranch}
              onBranch={setBeChoice}
              disabled={actionsDisabled}
              onDeploy={() => setPending({ kind: "deploy", target: "be" })}
              onRollback={() => setPending({ kind: "rollback", target: "be" })}
            />
          </div>

          <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_360px]">
            <div className="min-w-0 space-y-5">
              <Card className="min-w-0">
                {shownJob ? (
                  <>
                    <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0">
                        <Eyebrow className="mb-1">{shownJob.id === latestId ? "Proses terakhir" : "Proses sebelumnya"}</Eyebrow>
                        <h2 className="text-[17px] font-semibold tracking-[-0.01em] text-ink-950">{jobTitle(shownJob)}</h2>
                        <p className="mt-0.5 text-[13px] text-ink-500">
                          Oleh {shownJob.requested_by} · {fmtDateTime(shownJob.requested_at)}
                          {shownJob.finished_at && ` · selesai ${fmtRelative(shownJob.finished_at)}`}
                        </p>
                      </div>
                      <JobStatePill state={shownJob.state} />
                    </div>
                    {shownJob.message && (
                      <p
                        className={`mb-4 rounded-2xl px-4 py-3 text-sm ${
                          shownJob.state === "failed" ? "bg-coral-soft text-ink-950" : "bg-ink-50 text-ink-800"
                        }`}
                      >
                        {shownJob.message}
                      </p>
                    )}
                    <div className="grid gap-5 lg:grid-cols-[220px_minmax(0,1fr)]">
                      <div className="min-w-0">
                        <Eyebrow className="mb-3">Langkah</Eyebrow>
                        <StepList steps={shownJob.steps} />
                      </div>
                      <div className="min-w-0">
                        <Eyebrow className="mb-3">Catatan proses</Eyebrow>
                        <LogPanel
                          lines={shownLog?.lines ?? []}
                          loading={!shownLog}
                          emptyText={shownActive ? "Menunggu catatan pertama…" : "Tidak ada catatan untuk proses ini."}
                        />
                      </div>
                    </div>
                  </>
                ) : (
                  <EmptyState
                    icon={Rocket}
                    title="Belum ada proses update"
                    text="Mulai dengan memuat daftar branch terbaru, lalu pilih branch dan tekan Update."
                    action={
                      <Button onClick={refreshBranches} disabled={actionsDisabled}>
                        <RefreshCw className="h-4 w-4" aria-hidden="true" />
                        Muat ulang daftar branch
                      </Button>
                    }
                  />
                )}
              </Card>

              {deploy && deploy.history.length > 0 && (
                <Card className="min-w-0">
                  <CardHeader title="Riwayat" description="10 proses terakhir. Pilih untuk melihat langkah dan catatannya." />
                  <ul className="space-y-1.5">
                    {deploy.history.map((job) => {
                      const active = job.id === shownId;
                      return (
                        <li key={job.id}>
                          <button
                            type="button"
                            aria-pressed={active}
                            onClick={() => setSelectedJobId(job.id === latestId ? null : job.id)}
                            className={`press flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-left transition-colors cursor-pointer ${FOCUS} ${
                              active ? "bg-mint-soft ring-1 ring-brand/30" : "hover:bg-ink-50"
                            }`}
                          >
                            <History className="h-4 w-4 shrink-0 text-ink-500" aria-hidden="true" />
                            <span className="min-w-0 flex-1">
                              <span className="block truncate text-sm font-medium text-ink-950">{jobTitle(job)}</span>
                              <span className="block truncate text-[12px] text-ink-500">
                                {job.requested_by} · {fmtRelative(job.requested_at)}
                              </span>
                            </span>
                            <JobStatePill state={job.state} />
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </Card>
              )}
            </div>

            <ServerCard system={system} />
          </div>
        </>
      )}

      <ConfirmDialog
        open={pending !== null}
        tone={pending?.kind === "rollback" ? "danger" : "primary"}
        title={
          pending?.kind === "rollback"
            ? `Kembalikan ${JOB_TARGET_LABEL[pending.target].toLowerCase()} ke versi sebelumnya?`
            : `Update ${pending ? JOB_TARGET_LABEL[pending.target].toLowerCase() : ""}?`
        }
        description={pendingDescription}
        confirmLabel={pending?.kind === "rollback" ? "Kembalikan versi" : "Mulai update"}
        busy={submitting}
        onConfirm={confirmPending}
        onCancel={() => setPending(null)}
      />
    </AdminPage>
  );
}
