"use client";

import { useCallback, useState } from "react";
import { useRouter } from "next/navigation";
import { api, ApiError } from "@/lib/api";
import { useApp } from "@/components/providers/AppProvider";

type Options = {
  /** Called before the request so the page can clear its previous error. */
  onStart: () => void;
  onError: (message: string) => void;
  /** Runs right before the session is stored (the register page uses it to skip its own redirect). */
  beforeNavigate?: () => void;
};

function messageFor(err: unknown): string {
  if (err instanceof ApiError) {
    if (err.status === 401) return "Akun Google tidak bisa diverifikasi. Coba masuk lagi.";
    if (err.status === 503) return "Login Google belum aktif di server ini.";
    return err.message;
  }
  return "Gagal masuk dengan Google. Silakan coba lagi.";
}

/**
 * Exchanges a Google ID token for an Asupin session. New accounts have no nutrition profile, so
 * AppProvider sends them on to /onboarding after the first profile request (PROFILE_REQUIRED).
 */
export function useGoogleLogin({ onStart, onError, beforeNavigate }: Options) {
  const router = useRouter();
  const { setSessionFromAuth, toast } = useApp();
  const [loading, setLoading] = useState(false);

  const submit = useCallback(
    async (idToken: string) => {
      setLoading(true);
      onStart();
      try {
        const res = await api.loginGoogle(idToken);
        beforeNavigate?.();
        setSessionFromAuth(res);
        toast(`Selamat datang, ${res.user.name}!`, "success");
        router.replace("/beranda");
      } catch (err) {
        onError(messageFor(err));
      } finally {
        setLoading(false);
      }
    },
    [onStart, onError, beforeNavigate, setSessionFromAuth, toast, router]
  );

  return { loading, submit };
}
