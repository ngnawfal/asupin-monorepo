"use client";

import { createContext, useCallback, useContext, useEffect, useEffectEvent, useMemo, useState } from "react";
import { useApp } from "@/components/providers/AppProvider";
import { api, ApiError } from "@/lib/api";
import type { OptionItem } from "@/lib/types";

export interface AdminContextValue {
  /** Called when the API answers 403: the shell swaps to the "khusus admin" card. */
  markForbidden: () => void;
  meId: string | null;
  meEmail: string | null;
}

export const AdminContext = createContext<AdminContextValue>({
  markForbidden: () => {},
  meId: null,
  meEmail: null,
});

export function useAdmin() {
  return useContext(AdminContext);
}

export function isForbidden(err: unknown): boolean {
  return err instanceof ApiError && err.status === 403;
}

/** Plain-language message for a failed admin call. */
export function errorMessage(err: unknown, fallback: string): string {
  if (err instanceof ApiError) {
    if (err.status === 0) return "Tidak bisa terhubung ke server. Periksa koneksi lalu coba lagi.";
    const field = err.fields ? Object.values(err.fields)[0] : undefined;
    return field || err.message || fallback;
  }
  return fallback;
}

/** Toasts a failed write, or flips the shell to the forbidden card on 403. */
export function useAdminFail() {
  const { toast } = useApp();
  const { markForbidden } = useAdmin();
  return useCallback(
    (err: unknown, fallback: string) => {
      if (isForbidden(err)) {
        markForbidden();
        return;
      }
      toast(errorMessage(err, fallback), "error");
    },
    [markForbidden, toast],
  );
}

interface QueryState<T> {
  key: string;
  data: T | undefined;
  error: string | null;
}

/**
 * Loads `fetcher()` whenever `key` changes (or `reload()` is called). Loading is derived from whether the
 * stored result belongs to the current key, so no state is set synchronously inside the effect. Previous
 * data stays visible while the next key loads.
 */
export function useAdminQuery<T>(key: string, fetcher: () => Promise<T>, errorFallback = "Data gagal dimuat.") {
  const { markForbidden } = useAdmin();
  const [nonce, setNonce] = useState(0);
  const [state, setState] = useState<QueryState<T> | null>(null);
  const fullKey = `${key}#${nonce}`;
  const run = useEffectEvent(fetcher);

  useEffect(() => {
    let alive = true;
    run().then(
      (data) => {
        if (alive) setState({ key: fullKey, data, error: null });
      },
      (err: unknown) => {
        if (!alive) return;
        if (isForbidden(err)) markForbidden();
        setState((prev) => ({ key: fullKey, data: prev?.data, error: errorMessage(err, errorFallback) }));
      },
    );
    return () => {
      alive = false;
    };
  }, [fullKey, markForbidden, errorFallback]);

  const reload = useCallback(() => setNonce((n) => n + 1), []);
  const setData = useCallback(
    (update: (prev: T) => T) =>
      setState((prev) => (prev && prev.data !== undefined ? { ...prev, data: update(prev.data) } : prev)),
    [],
  );

  return {
    data: state?.data,
    error: state?.key === fullKey ? state.error : null,
    loading: state?.key !== fullKey,
    reload,
    setData,
  };
}

export function useDebounced<T>(value: T, delay = 300): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const id = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(id);
  }, [value, delay]);
  return debounced;
}

/**
 * Page number that snaps back to 1 whenever the filter key changes, without an effect.
 */
export function usePageFor(filterKey: string) {
  const [state, setState] = useState({ key: filterKey, page: 1 });
  const page = state.key === filterKey ? state.page : 1;
  const setPage = useCallback((p: number) => setState({ key: filterKey, page: p }), [filterKey]);
  return [page, setPage] as const;
}

export interface MedicalLabels {
  conditions: OptionItem[];
  allergies: OptionItem[];
  /** Label for a condition or allergy code; falls back to the code. */
  label: (code: string) => string;
}

/** Condition and allergy labels from the same meta endpoint the profile page uses. */
export function useMedicalLabels(): MedicalLabels {
  const { data } = useAdminQuery("meta:medical", api.getMedicalOptions);
  return useMemo(() => {
    const conditions = data?.medical_conditions ?? [];
    const allergies = data?.allergies ?? [];
    const map = new Map<string, string>();
    for (const o of [...conditions, ...allergies]) map.set(o.code, o.label);
    return {
      conditions,
      allergies,
      label: (code: string) => map.get(code) ?? code,
    };
  }, [data]);
}
