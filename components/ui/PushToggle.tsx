"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { BellRing, Loader2, Send, Smartphone } from "lucide-react";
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
    <div
      className={`rounded-xl border border-emerald-100 bg-[#f4faf7] p-3.5 space-y-2.5 ${className}`}
    >
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="h-8 w-8 shrink-0 rounded-xl bg-white border border-emerald-100 text-[#1b7a56] flex items-center justify-center">
            <BellRing className="h-4 w-4" />
          </div>
          <span
            id="push-toggle-label"
            className="text-sm font-semibold text-emerald-950"
          >
            Notifikasi pengingat makan
          </span>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={enabled}
          aria-labelledby="push-toggle-label"
          disabled={switchDisabled}
          onClick={enabled ? disable : enable}
          className={`relative h-7 w-12 shrink-0 rounded-full border transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1b7a56] focus-visible:ring-offset-2 ${
            enabled
              ? "bg-[#1b7a56] border-[#1b7a56]"
              : "bg-emerald-100 border-emerald-200"
          }`}
        >
          <span
            className={`absolute top-0.5 left-0.5 h-5.5 w-5.5 rounded-full bg-white shadow-sm flex items-center justify-center transition-transform motion-reduce:transition-none ${
              enabled ? "translate-x-5" : "translate-x-0"
            }`}
          >
            {busy && (
              <Loader2 className="h-3.5 w-3.5 animate-spin motion-reduce:animate-none text-[#1b7a56]" />
            )}
          </span>
          <span className="sr-only">{enabled ? "Aktif" : "Mati"}</span>
        </button>
      </div>

      {statusText && (
        <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
          {statusText}
        </p>
      )}

      {enabled && !serverOff && (
        <button
          type="button"
          onClick={sendTest}
          disabled={testing}
          className="press px-3.5 py-2 rounded-xl bg-white border border-emerald-200 hover:bg-emerald-50 text-xs font-semibold text-emerald-900 inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1b7a56]"
        >
          {testing ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin motion-reduce:animate-none" />
          ) : (
            <Send className="h-3.5 w-3.5" />
          )}
          Kirim tes
        </button>
      )}

      <div aria-live="polite" role="status">
        {notice && (
          <p
            className={`text-xs ${
              notice.tone === "error"
                ? "text-red-700"
                : notice.tone === "success"
                  ? "text-emerald-800 font-medium"
                  : "text-emerald-800/80"
            }`}
          >
            {notice.text}
          </p>
        )}
      </div>

      <p className="text-[11px] text-emerald-800/70 flex items-start gap-1.5">
        <Smartphone className="h-3.5 w-3.5 shrink-0 mt-px" />
        Di iPhone/iPad, pasang Asupin ke layar utama dulu agar notifikasi bisa
        masuk.
      </p>
    </div>
  );
}
