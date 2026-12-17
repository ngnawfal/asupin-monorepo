"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import { useRouter } from "next/navigation";
import {
  api,
  ApiError,
  clearAuthSession,
  getStoredTokens,
  getStoredUser,
  saveAuthSession,
} from "@/lib/api";
import type { AuthResponse, AuthUser, UserProfile } from "@/lib/types";
import { SurplusExerciseModal } from "@/components/ui/SurplusExerciseModal";

export interface UserLocation {
  lat: number;
  lng: number;
  label: string;
  mode: "demo" | "gps" | "custom";
}

// Default coordinates match the backend's demo seed area in Semarang
export const DEMO_LOCATION: UserLocation = {
  lat: -6.9825,
  lng: 110.4093,
  label: "Semarang (Area Demo)",
  mode: "demo",
};

// Teks lencana lokasi: titik contoh tidak boleh terlihat seperti lokasi asli pengguna.
export function displayLocationLabel(loc: UserLocation): string {
  return loc.mode === "demo" ? "GPS belum aktif" : loc.label;
}

export interface ToastItem {
  id: number;
  type: "success" | "error" | "info";
  message: string;
}

interface AppContextValue {
  user: AuthUser | null;
  profile: UserProfile | null;
  authReady: boolean;
  isAuthenticated: boolean;
  location: UserLocation;
  locating: boolean;
  setSessionFromAuth: (data: AuthResponse) => void;
  clearSession: () => void;
  refreshProfile: () => Promise<UserProfile | null>;
  logout: () => Promise<void>;
  requestGpsLocation: () => void;
  getFreshLocation: () => Promise<UserLocation>;
  setCustomLocation: (lat: number, lng: number, label: string) => void;
  useDemoLocation: () => void;
  toast: (message: string, type?: "success" | "error" | "info") => void;
}

const AppContext = createContext<AppContextValue | undefined>(undefined);

const LOCATION_STORAGE_KEY = "asupin_location";

function movedSignificantly(aLat: number, aLng: number, bLat: number, bLng: number): boolean {
  // ~0.0005 deg ≈ 55 metres
  return Math.abs(aLat - bLat) > 0.0005 || Math.abs(aLng - bLng) > 0.0005;
}

function formatGpsLabel(lat: number, lng: number): string {
  return `GPS (${lat.toFixed(4)}, ${lng.toFixed(4)})`;
}

export function AppProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [location, setLocation] = useState<UserLocation>(DEMO_LOCATION);
  const [locating, setLocating] = useState(false);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const toast = useCallback(
    (message: string, type: "success" | "error" | "info" = "info") => {
      const id = Date.now() + Math.random();
      setToasts((prev) => [...prev, { id, type, message }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4000);
    },
    []
  );

  const refreshProfile = useCallback(async (): Promise<UserProfile | null> => {
    const { accessToken } = getStoredTokens();
    if (!accessToken) {
      setProfile(null);
      return null;
    }
    try {
      const p = await api.getProfile();
      setProfile(p);
      setUser((prev) =>
        prev
          ? {
              ...prev,
              name: p.name ?? prev.name,
              email: p.email,
              role: p.role ?? prev.role,
            }
          : prev
      );
      return p;
    } catch (err) {
      // Only app pages push people into onboarding. The landing, sign-in and sign-up pages, the public
      // share page and the admin panel (which works without a nutrition profile) stay reachable, so
      // someone who stopped halfway is not dragged back every time they open the site.
      const path = window.location.pathname;
      const isPublicPath =
        path === "/" ||
        ["/login", "/register", "/share", "/privasi", "/syarat", "/onboarding", "/admin"].some(
          (p) => path === p || path.startsWith(`${p}/`)
        );
      if (err instanceof ApiError && err.code === "PROFILE_REQUIRED" && !isPublicPath) {
        router.push("/onboarding");
      }
      return null;
    }
  }, [router]);

  useEffect(() => {
    // Hydrate stored session & location
    const { accessToken } = getStoredTokens();
    const storedUser = getStoredUser();

    try {
      const savedLoc = localStorage.getItem(LOCATION_STORAGE_KEY);
      if (savedLoc) {
        const parsed = JSON.parse(savedLoc) as UserLocation;
        if (
          typeof parsed.lat === "number" &&
          typeof parsed.lng === "number" &&
          parsed.lat >= -11 &&
          parsed.lat <= 6 &&
          parsed.lng >= 95 &&
          parsed.lng <= 141
        ) {
          // eslint-disable-next-line react-hooks/set-state-in-effect
          setLocation(
            parsed.mode === "gps"
              ? { ...parsed, label: formatGpsLabel(parsed.lat, parsed.lng) }
              : parsed
          );
        }
      }
    } catch {
      // ignore invalid stored location
    }

    if (accessToken) {
      if (storedUser) setUser(storedUser);
      refreshProfile().finally(() => setAuthReady(true));
    } else {
      setAuthReady(true);
    }

    const onUnauthorized = () => {
      setUser(null);
      setProfile(null);
      router.push("/login");
    };
    window.addEventListener("asupin:unauthorized", onUnauthorized);
    return () =>
      window.removeEventListener("asupin:unauthorized", onUnauthorized);
  }, [refreshProfile, router]);

  const setSessionFromAuth = useCallback((data: AuthResponse) => {
    saveAuthSession(data.access_token, data.refresh_token, data.user);
    setUser(data.user);
    refreshProfile();
  }, [refreshProfile]);

  const logout = useCallback(async () => {
    await api.logout();
    clearAuthSession();
    setUser(null);
    setProfile(null);
    toast("Kamu telah keluar dari akun.", "info");
    router.push("/login");
  }, [router, toast]);

  const applyGpsCoords = useCallback(
    (latitude: number, longitude: number, notify: boolean) => {
      if (
        latitude < -11 ||
        latitude > 6 ||
        longitude < 95 ||
        longitude > 141
      ) {
        if (notify) {
          toast(
            "Koordinat GPS di luar wilayah Indonesia. Menggunakan Area Demo Semarang.",
            "info"
          );
          setLocation(DEMO_LOCATION);
          localStorage.setItem(
            LOCATION_STORAGE_KEY,
            JSON.stringify(DEMO_LOCATION)
          );
        }
        return;
      }
      const lat = Number(latitude.toFixed(6));
      const lng = Number(longitude.toFixed(6));
      setLocation((prev) => {
        if (
          !notify &&
          prev.mode === "gps" &&
          !movedSignificantly(prev.lat, prev.lng, lat, lng)
        ) {
          return prev;
        }
        const next: UserLocation = {
          lat,
          lng,
          label: formatGpsLabel(lat, lng),
          mode: "gps",
        };
        try {
          localStorage.setItem(LOCATION_STORAGE_KEY, JSON.stringify(next));
        } catch {
          // ignore storage quota errors
        }
        return next;
      });
      if (notify) {
        toast("Lokasi GPS berhasil diperbarui!", "success");
      }
    },
    [toast]
  );

  // Keep GPS fresh automatically whenever the user is in GPS mode and moves or returns to the tab.
  useEffect(() => {
    if (
      location.mode !== "gps" ||
      typeof navigator === "undefined" ||
      !navigator.geolocation
    ) {
      return;
    }

    const refreshSilent = () => {
      navigator.geolocation.getCurrentPosition(
        (pos) => applyGpsCoords(pos.coords.latitude, pos.coords.longitude, false),
        () => {},
        { enableHighAccuracy: true, timeout: 8000, maximumAge: 0 }
      );
    };

    refreshSilent();
    const watchId = navigator.geolocation.watchPosition(
      (pos) => applyGpsCoords(pos.coords.latitude, pos.coords.longitude, false),
      () => {},
      { enableHighAccuracy: true, timeout: 15_000, maximumAge: 15_000 }
    );

    const onVisibility = () => {
      if (document.visibilityState === "visible") {
        refreshSilent();
      }
    };
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      navigator.geolocation.clearWatch(watchId);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [location.mode, applyGpsCoords]);

  const requestGpsLocation = useCallback(() => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      toast("Browser tidak mendukung GPS. Menggunakan lokasi demo.", "error");
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        applyGpsCoords(pos.coords.latitude, pos.coords.longitude, true);
        setLocating(false);
      },
      () => {
        toast(
          "Izin lokasi ditolak atau gagal. Tetap menggunakan Area Demo Semarang.",
          "error"
        );
        setLocating(false);
      },
      { enableHighAccuracy: true, timeout: 10_000, maximumAge: 0 }
    );
  }, [applyGpsCoords, toast]);

  const getFreshLocation = useCallback((): Promise<UserLocation> => {
    if (
      location.mode !== "gps" ||
      typeof navigator === "undefined" ||
      !navigator.geolocation
    ) {
      return Promise.resolve(location);
    }
    return new Promise((resolve) => {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const { latitude, longitude } = pos.coords;
          if (
            latitude >= -11 &&
            latitude <= 6 &&
            longitude >= 95 &&
            longitude <= 141
          ) {
            const lat = Number(latitude.toFixed(6));
            const lng = Number(longitude.toFixed(6));
            const fresh: UserLocation = {
              lat,
              lng,
              label: formatGpsLabel(lat, lng),
              mode: "gps",
            };
            setLocation(fresh);
            try {
              localStorage.setItem(LOCATION_STORAGE_KEY, JSON.stringify(fresh));
            } catch {
              // ignore storage errors
            }
            resolve(fresh);
          } else {
            resolve(location);
          }
        },
        () => resolve(location),
        { enableHighAccuracy: true, timeout: 3000, maximumAge: 0 }
      );
    });
  }, [location]);

  const setCustomLocation = useCallback(
    (lat: number, lng: number, label: string) => {
      const next: UserLocation = {
        lat: Number(lat.toFixed(6)),
        lng: Number(lng.toFixed(6)),
        label,
        mode: "custom",
      };
      setLocation(next);
      try {
        localStorage.setItem(LOCATION_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore storage errors
      }
      toast(`Lokasi diatur ke ${label}`, "success");
    },
    [toast]
  );

  const useDemoLocation = useCallback(() => {
    setLocation(DEMO_LOCATION);
    localStorage.setItem(LOCATION_STORAGE_KEY, JSON.stringify(DEMO_LOCATION));
    toast("Menggunakan lokasi Area Demo (Semarang).", "info");
  }, [toast]);

  // Lokasi = lokasi asli (GPS), dicoba setiap kali aplikasi dibuka setelah pengguna masuk. Satu-satunya
  // lokasi yang tidak ditimpa adalah alamat yang dipilih pengguna sendiri (mode "custom"). Kalau GPS tidak
  // bisa dipakai, lokasi tidak dikarang: tetap titik GPS asli terakhir, atau Area Demo yang diberi tanda
  // jelas "GPS belum aktif" di lencana lokasi.
  const initialGpsTried = useRef(false);
  useEffect(() => {
    if (!authReady || !user || initialGpsTried.current) return;
    initialGpsTried.current = true;
    let savedMode: UserLocation["mode"] | null = null;
    try {
      const raw = localStorage.getItem(LOCATION_STORAGE_KEY);
      if (raw) savedMode = (JSON.parse(raw) as UserLocation).mode;
    } catch {
      // storage unavailable or invalid: treat as no saved location
    }
    if (savedMode === "custom") return;

    const unavailable = () => {
      if (savedMode === "gps") return; // titik GPS asli terakhir tetap dipakai
      try {
        if (sessionStorage.getItem("asupin_gps_notice")) return;
        sessionStorage.setItem("asupin_gps_notice", "1");
      } catch {
        // ignore storage errors
      }
      toast(
        "GPS belum aktif, jadi hasil memakai lokasi contoh. Aktifkan izin lokasi atau pilih lokasimu lewat tombol Ubah.",
        "info"
      );
    };
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      unavailable();
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const { latitude, longitude } = pos.coords;
        const inIndonesia = latitude >= -11 && latitude <= 6 && longitude >= 95 && longitude <= 141;
        if (inIndonesia) applyGpsCoords(latitude, longitude, false);
        else unavailable();
      },
      unavailable,
      { enableHighAccuracy: true, timeout: 10_000, maximumAge: 60_000 }
    );
  }, [authReady, user, applyGpsCoords, toast]);

  // Service worker (cache aset statis + push). Hanya di produksi atau jika diaktifkan manual.
  useEffect(() => {
    if (
      !("serviceWorker" in navigator) ||
      (process.env.NODE_ENV !== "production" &&
        process.env.NEXT_PUBLIC_ENABLE_SW !== "1")
    ) {
      return;
    }
    navigator.serviceWorker
      .register("/sw.js", { scope: "/", updateViaCache: "none" })
      .catch(() => {
        // aplikasi tetap berjalan tanpa service worker
      });
  }, []);

  const clearSession = useCallback(() => {
    clearAuthSession();
    setUser(null);
    setProfile(null);
  }, []);

  const isAuthenticated = Boolean(user || getStoredTokens().accessToken);

  return (
    <AppContext.Provider
      value={{
        user,
        profile,
        authReady,
        isAuthenticated,
        location,
        locating,
        setSessionFromAuth,
        clearSession,
        refreshProfile,
        logout,
        requestGpsLocation,
        getFreshLocation,
        setCustomLocation,
        useDemoLocation,
        toast,
      }}
    >
      {children}

      <SurplusExerciseModal isAuthenticated={isAuthenticated} />

      {/* Toast stack (WCAG 4.1.3 live region + dismiss button) */}
      {toasts.length > 0 && (
        <div
          aria-live="polite"
          aria-relevant="additions text"
          className="fixed top-4 right-4 z-[100] flex flex-col gap-2 max-w-sm w-[calc(100%-2rem)] pointer-events-none"
        >
          {toasts.map((t) => (
            <div
              key={t.id}
              role={t.type === "error" ? "alert" : "status"}
              className={`pointer-events-auto flex items-start justify-between gap-3 rounded-2xl px-4 py-3 text-sm font-medium shadow-float border backdrop-blur-sm transition-all ${
                t.type === "success"
                  ? "bg-forest text-white border-forest-2"
                  : t.type === "error"
                    ? "bg-coral-deep text-white border-coral"
                    : "bg-surface text-ink-950 border-ink-200"
              }`}
            >
              <span className="min-w-0 flex-1 leading-snug">{t.message}</span>
              <button
                type="button"
                aria-label="Tutup notifikasi"
                onClick={() => setToasts((prev) => prev.filter((item) => item.id !== t.id))}
                className="shrink-0 rounded-full px-1.5 py-0.5 text-xs opacity-80 hover:opacity-100 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime"
              >
                ✕
              </button>
            </div>
          ))}
        </div>
      )}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used inside AppProvider");
  return ctx;
}
