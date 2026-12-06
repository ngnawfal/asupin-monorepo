"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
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

export interface UserLocation {
  lat: number;
  lng: number;
  label: string;
  mode: "demo" | "gps";
}

// Default coordinates match the backend's demo seed area in Semarang
export const DEMO_LOCATION: UserLocation = {
  lat: -6.9825,
  lng: 110.4093,
  label: "Semarang (Area Demo)",
  mode: "demo",
};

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
  refreshProfile: () => Promise<UserProfile | null>;
  logout: () => Promise<void>;
  requestGpsLocation: () => void;
  useDemoLocation: () => void;
  toast: (message: string, type?: "success" | "error" | "info") => void;
}

const AppContext = createContext<AppContextValue | undefined>(undefined);

const LOCATION_STORAGE_KEY = "asupin_location";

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
        prev ? { ...prev, name: p.name, email: p.email } : prev
      );
      return p;
    } catch (err) {
      if (err instanceof ApiError && err.code === "PROFILE_REQUIRED") {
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
          setLocation(parsed);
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

  const requestGpsLocation = useCallback(() => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      toast("Browser tidak mendukung GPS. Menggunakan lokasi demo.", "error");
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const { latitude, longitude } = pos.coords;
        if (
          latitude < -11 ||
          latitude > 6 ||
          longitude < 95 ||
          longitude > 141
        ) {
          toast(
            "Koordinat GPS di luar wilayah Indonesia. Menggunakan Area Demo Semarang.",
            "info"
          );
          setLocation(DEMO_LOCATION);
          localStorage.setItem(
            LOCATION_STORAGE_KEY,
            JSON.stringify(DEMO_LOCATION)
          );
        } else {
          const next: UserLocation = {
            lat: Number(latitude.toFixed(6)),
            lng: Number(longitude.toFixed(6)),
            label: "Lokasi GPS Saya",
            mode: "gps",
          };
          setLocation(next);
          localStorage.setItem(LOCATION_STORAGE_KEY, JSON.stringify(next));
          toast("Lokasi GPS berhasil diperbarui!", "success");
        }
        setLocating(false);
      },
      () => {
        toast(
          "Izin lokasi ditolak atau gagal. Tetap menggunakan Area Demo Semarang.",
          "error"
        );
        setLocating(false);
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  }, [toast]);

  const useDemoLocation = useCallback(() => {
    setLocation(DEMO_LOCATION);
    localStorage.setItem(LOCATION_STORAGE_KEY, JSON.stringify(DEMO_LOCATION));
    toast("Menggunakan lokasi Area Demo (Semarang).", "info");
  }, [toast]);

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
        refreshProfile,
        logout,
        requestGpsLocation,
        useDemoLocation,
        toast,
      }}
    >
      {children}

      {/* Toast stack */}
      {toasts.length > 0 && (
        <div className="fixed top-4 right-4 z-[100] flex flex-col gap-2 max-w-sm w-[calc(100%-2rem)] pointer-events-none">
          {toasts.map((t) => (
            <div
              key={t.id}
              className={`pointer-events-auto rounded-xl px-4 py-3 text-sm font-medium shadow-lg border backdrop-blur-sm transition-all ${
                t.type === "success"
                  ? "bg-emerald-700 text-white border-emerald-600"
                  : t.type === "error"
                    ? "bg-red-600 text-white border-red-500"
                    : "bg-white text-emerald-950 border-emerald-200"
              }`}
            >
              {t.message}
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
