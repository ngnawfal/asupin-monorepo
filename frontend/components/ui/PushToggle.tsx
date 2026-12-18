"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { AlertCircle, BellRing, Check, Info, Loader2, Send, Smartphone } from "lucide-react";
import { Button } from "@/components/ds";
import { api, ApiError } from "@/lib/api";

type Support = "checking" | "unsupported" | "supported";
type Tone = "info" | "error" | "success";

interface Notice {
  tone: Tone;
  text: string;
}

const SERVER_OFF = "Notifikasi belum diaktifkan di server.";
const DENIED = "Izin notifikasi diblokir di browser. Aktifkan lewat pengaturan situs, lalu coba lagi.";

function isPushSupported(): boolean {
  return (
    typeof window !== "undefined" &&
    "serviceWorker" in navigator &&
    "PushManager" in window &&
    "Notification" in window
  );
}

/** VAPID public key (base64url) -> bytes untuk applicationServerKey. */
function base64UrlToBytes(value: string): Uint8Array<ArrayBuffer> {
  const padded = value + "=".repeat((4 - (value.length % 4)) % 4);
  const raw = atob(padded.replace(/-/g, "+").replace(/_/g, "/"));
  const bytes = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
  return bytes;
}

/** Registrasi yang sudah ada, atau daftarkan sw.js sendiri (mis. saat mode dev). */
async function getRegistration(): Promise<ServiceWorkerRegistration> {
  const existing = await navigator.serviceWorker.getRegistration("/");
  if (existing) return existing;
  await navigator.serviceWorker.register("/sw.js", {
    scope: "/",
    updateViaCache: "none",
  });
  return navigator.serviceWorker.ready;
}

function errorText(err: unknown, fallback: string): string {
  if (err instanceof ApiError) {
    return err.status === 503 ? SERVER_OFF : err.message;
  }
  return fallback;
}

export function PushToggle({ className = "" }: { className?: string }) {
  const [support, setSupport] = useState<Support>("checking");
  const [enabled, setEnabled] = useState(false);
  const [denied, setDenied] = useState(false);
  const [serverOff, setServerOff] = useState(false);
  const [busy, setBusy] = useState(false);
  const [testing, setTesting] = useState(false);
  // iPhone/iPad only deliver web push to an app added to the home screen.
  const [needsHomeScreen, setNeedsHomeScreen] = useState(false);
  useEffect(() => {
    const ios =
      /iPad|iPhone|iPod/.test(navigator.userAgent) ||
      (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
    const standalone =
      window.matchMedia?.("(display-mode: standalone)").matches ||
      (navigator as Navigator & { standalone?: boolean }).standalone === true;
    void Promise.resolve().then(() => setNeedsHomeScreen(ios && !standalone));
  }, []);
  const [notice, setNotice] = useState<Notice | null>(null);
  const vapidKey = useRef<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (!isPushSupported()) {
        if (!cancelled) setSupport("unsupported");
        return;
      }
      if (cancelled) return;
      setSupport("supported");
      setDenied(Notification.permission === "denied");

      // Cerminkan keadaan nyata: ada langganan push di browser ini atau tidak.
      try {
        const reg = await navigator.serviceWorker.getRegistration("/");
        const sub = await reg?.pushManager.getSubscription();
        if (!cancelled) setEnabled(Boolean(sub) && Notification.permission === "granted");
      } catch {
        // dianggap belum berlangganan
      }

      try {
        const res = await api.getVapidKey();
        vapidKey.current = res.public_key;
      } catch (err) {
        if (!cancelled && err instanceof ApiError && err.status === 503) {
          setServerOff(true);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const enable = useCallback(async () => {
    setBusy(true);
    setNotice(null);
    let created: PushSubscription | null = null;
    try {
      const permission = await Notification.requestPermission();
      setDenied(permission === "denied");
      if (permission !== "granted") {
        setNotice({
          tone: permission === "denied" ? "error" : "info",
          text:
            permission === "denied"
              ? DENIED
              : "Izin notifikasi belum diberikan.",
        });
        return;
      }

      if (!vapidKey.current) {
        vapidKey.current = (await api.getVapidKey()).public_key;
      }
      const reg = await getRegistration();
      let sub = await reg.pushManager.getSubscription();
      if (!sub) {
        sub = created = await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: base64UrlToBytes(vapidKey.current),
        });
      }
      await api.pushSubscribe(sub.toJSON());
      setEnabled(true);
      setNotice({
        tone: "success",
        text: "Notifikasi pengingat aktif di perangkat ini.",
      });
    } catch (err) {
      if (created) await created.unsubscribe().catch(() => false);
      if (err instanceof ApiError && err.status === 503) setServerOff(true);
      setNotice({
        tone: "error",
        text: errorText(err, "Gagal mengaktifkan notifikasi. Coba lagi."),
      });
    } finally {
      setBusy(false);
    }
  }, []);

  const disable = useCallback(async () => {
    setBusy(true);
    setNotice(null);
    try {
      const reg = await navigator.serviceWorker.getRegistration("/");
      const sub = await reg?.pushManager.getSubscription();
      if (sub) {
        const endpoint = sub.endpoint;
        await sub.unsubscribe();
        setEnabled(false);
        await api.pushUnsubscribe(endpoint);
      } else {
        setEnabled(false);
      }
      setNotice({ tone: "info", text: "Notifikasi pengingat dimatikan." });
    } catch (err) {
      setNotice({
        tone: "error",
        text: errorText(err, "Gagal mematikan notifikasi. Coba lagi."),
      });
    } finally {
      setBusy(false);
    }
  }, []);

  const sendTest = useCallback(async () => {
    setTesting(true);
    setNotice(null);
    try {
      const res = await api.pushTest();
      setNotice(
        res.sent > 0
          ? { tone: "success", text: `Tes terkirim ke ${res.sent} perangkat.` }
          : {
              tone: "info",
              text: "Belum ada perangkat yang menerima. Coba matikan lalu aktifkan lagi.",
            }
      );
    } catch (err) {
      if (err instanceof ApiError && err.status === 503) setServerOff(true);
      setNotice({
        tone: "error",
        text: errorText(err, "Gagal mengirim tes notifikasi."),
      });
    } finally {
      setTesting(false);
    }
  }, []);

  const switchDisabled =
    busy || support !== "supported" || serverOff || (denied && !enabled);
  const statusText =
    support === "unsupported"
      ? "Browser ini belum mendukung notifikasi."
      : serverOff
        ? SERVER_OFF
        : denied && !enabled
          ? DENIED
          : null;

  return (
    <div className={`rounded-2xl bg-ink-50 p-4 ${className}`}>
      <div className="flex items-center gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white text-brand shadow-[0_4px_12px_-6px_rgba(15,42,29,0.3)]">
          <BellRing className="h-[18px] w-[18px]" aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <p id="push-toggle-label" className="text-sm font-semibold text-ink-950">
            Notifikasi pengingat makan
          </p>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={enabled}
          aria-labelledby="push-toggle-label"
          disabled={switchDisabled}
          onClick={enabled ? disable : enable}
          className={`relative h-7 w-12 shrink-0 rounded-full transition-colors cursor-pointer disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 focus-visible:ring-offset-ink-50 ${
            enabled ? "bg-brand" : "bg-ink-200"
          }`}
        >
          <span
            className={`absolute left-1 top-1 flex h-5 w-5 items-center justify-center rounded-full bg-white shadow-sm transition-transform motion-reduce:transition-none ${
              enabled ? "translate-x-5" : "translate-x-0"
            }`}
          >
            {busy && (
              <Loader2 className="h-3.5 w-3.5 animate-spin text-brand motion-reduce:animate-none" aria-hidden="true" />
            )}
          </span>
          <span className="sr-only">{enabled ? "Aktif" : "Mati"}</span>
        </button>
      </div>

      {statusText && (
        <p className="mt-3 flex items-start gap-2 rounded-2xl bg-coral-soft px-3.5 py-2.5 text-[12px] leading-relaxed text-ink-800">
          <AlertCircle className="mt-px h-4 w-4 shrink-0 text-coral" aria-hidden="true" />
          {statusText}
        </p>
      )}

      {enabled && !serverOff && (
        <Button variant="secondary" size="sm" onClick={sendTest} disabled={testing} className="mt-3">
          {testing ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin motion-reduce:animate-none" aria-hidden="true" />
          ) : (
            <Send className="h-3.5 w-3.5" aria-hidden="true" />
          )}
          Kirim tes
        </Button>
      )}

      <div aria-live="polite" role="status">
        {notice && (
          <p className="mt-3 flex items-start gap-2 text-[12px] leading-relaxed text-ink-700">
            {notice.tone === "error" ? (
              <AlertCircle className="mt-px h-4 w-4 shrink-0 text-coral" aria-hidden="true" />
            ) : notice.tone === "success" ? (
              <Check className="mt-px h-4 w-4 shrink-0 text-brand" aria-hidden="true" />
            ) : (
              <Info className="mt-px h-4 w-4 shrink-0 text-ink-500" aria-hidden="true" />
            )}
            <span className={notice.tone === "success" ? "font-medium text-ink-900" : ""}>{notice.text}</span>
          </p>
        )}
      </div>

      {needsHomeScreen && (
        <p className="mt-3 flex items-start gap-1.5 text-[12px] leading-relaxed text-ink-500">
          <Smartphone className="mt-px h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          Pasang Asupin ke layar utama dulu agar notifikasi bisa masuk.
        </p>
      )}
    </div>
  );
}
