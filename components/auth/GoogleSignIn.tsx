"use client";

import React, { useEffect, useRef, useState } from "react";
import { Loader2 } from "lucide-react";

/** Public OAuth client id (not a secret). Unset = Google sign-in stays hidden. */
export const GOOGLE_CLIENT_ID = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID ?? "";

const GSI_SRC = "https://accounts.google.com/gsi/client";
const MIN_W = 200;
const MAX_W = 400; // Google's own limits for the rendered button.

type CredentialResponse = { credential?: string };

type GsiId = {
  initialize: (cfg: {
    client_id: string;
    callback: (r: CredentialResponse) => void;
    ux_mode?: "popup" | "redirect";
    auto_select?: boolean;
    use_fedcm_for_button?: boolean;
  }) => void;
  renderButton: (
    el: HTMLElement,
    opts: {
      type?: "standard" | "icon";
      theme?: "outline" | "filled_blue" | "filled_black";
      size?: "large" | "medium" | "small";
      text?: "signin_with" | "signup_with" | "continue_with" | "signin";
      shape?: "rectangular" | "pill";
      logo_alignment?: "left" | "center";
      width?: number;
      locale?: string;
    }
  ) => void;
};

declare global {
  interface Window {
    google?: { accounts: { id: GsiId } };
  }
}

let scriptPromise: Promise<void> | null = null;

/** Loads the Google Identity Services script once; a failed load can be retried. */
function loadGsi(): Promise<void> {
  if (typeof window === "undefined") return Promise.reject(new Error("ssr"));
  if (window.google?.accounts?.id) return Promise.resolve();
  if (scriptPromise) return scriptPromise;
  const { promise, resolve, reject } = Promise.withResolvers<void>();
  const s = document.createElement("script");
  s.src = GSI_SRC;
  s.async = true;
  s.defer = true;
  s.onload = () => resolve();
  s.onerror = () => {
    scriptPromise = null;
    s.remove();
    reject(new Error("gsi-load-failed"));
  };
  document.head.appendChild(s);
  scriptPromise = promise;
  return promise;
}

type Props = {
  /** `signin_with` on the login page, `signup_with` on the register page. */
  mode: "signin" | "signup";
  /** Locks the button while the parent verifies the credential with the backend. */
  busy?: boolean;
  onCredential: (idToken: string) => void;
};

/**
 * Official Google button (Google's branding rules forbid restyling it), rendered inside a
 * fixed-height slot so the page does not jump while the script loads.
 */
export function GoogleSignIn({ mode, busy = false, onCredential }: Props) {
  const slot = useRef<HTMLDivElement>(null);
  const handler = useRef(onCredential);
  const [state, setState] = useState<"loading" | "ready" | "failed">("loading");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    handler.current = onCredential;
  }, [onCredential]);

  useEffect(() => {
    const el = slot.current;
    if (!GOOGLE_CLIENT_ID || !el) return;
    let cancelled = false;
    let cleanup = () => {};
    setState("loading");

    loadGsi()
      .then(() => {
        if (cancelled || !window.google) return;
        window.google.accounts.id.initialize({
          client_id: GOOGLE_CLIENT_ID,
          ux_mode: "popup",
          auto_select: false,
          use_fedcm_for_button: true,
          callback: (r) => {
            if (r.credential) handler.current(r.credential);
          },
        });
        let drawnWidth = 0;
        const draw = () => {
          if (cancelled || !window.google) return;
          const width = Math.min(MAX_W, Math.max(MIN_W, Math.floor(el.clientWidth)));
          if (width === drawnWidth) return;
          drawnWidth = width;
          el.replaceChildren();
          window.google.accounts.id.renderButton(el, {
            type: "standard",
            theme: "outline",
            size: "large",
            text: mode === "signup" ? "signup_with" : "signin_with",
            shape: "pill",
            logo_alignment: "left",
            width,
            locale: "id",
          });
        };
        draw();
        setState("ready");
        // Re-render when the card width changes (rotation, resize) so it stays full width.
        const ro = new ResizeObserver(() => draw());
        ro.observe(el);
        cleanup = () => ro.disconnect();
      })
      .catch(() => {
        if (!cancelled) setState("failed");
      });

    return () => {
      cancelled = true;
      cleanup();
    };
  }, [mode, attempt]);

  if (!GOOGLE_CLIENT_ID) return null;

  return (
    <div className="relative">
      <div
        ref={slot}
        className="flex min-h-10 w-full justify-center"
        aria-hidden={state !== "ready"}
      />
      {state === "loading" && (
        <div
          className="absolute inset-0 flex items-center justify-center rounded-full border border-ink-100 bg-white text-[13px] text-ink-500"
          role="status"
        >
          <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" />
          Memuat Google…
        </div>
      )}
      {state === "failed" && (
        <p className="mt-2 text-center text-[13px] text-ink-600">
          Login Google tidak bisa dimuat (koneksi atau pemblokir iklan).{" "}
          <button
            type="button"
            onClick={() => setAttempt((n) => n + 1)}
            className="font-semibold text-brand-deep underline underline-offset-2 hover:text-forest focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
          >
            Coba lagi
          </button>
        </p>
      )}
      {busy && (
        <div
          className="absolute inset-0 flex items-center justify-center rounded-full bg-white/85 text-[13px] font-medium text-ink-700"
          role="status"
          aria-live="polite"
        >
          <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" />
          Memverifikasi akun Google…
        </div>
      )}
    </div>
  );
}
