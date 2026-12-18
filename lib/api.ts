import type { KindPick, SlotPick } from "./meal";
import { isGuardOff } from "./guardPref";
import type {
  ActivityListResponse,
  ActivityRecommendation,
  ActivityRoute,
  ActivitySession,
  AdminAuditEntry,
  AdminBroadcastInput,
  AdminBroadcastResult,
  AdminBulkDeleted,
  AdminDeleted,
  AdminDeployInput,
  AdminGuardRule,
  AdminGuardRulePatch,
  AdminMenuItem,
  AdminMenuPatch,
  AdminOverview,
  AdminPage,
  AdminPageQuery,
  AdminSystem,
  AdminTip,
  AdminTipInput,
  AdminTipsQuery,
  AdminUser,
  AdminUsersQuery,
  AdminVendor,
  AdminVendorDetail,
  AdminVendorPatch,
  AdminVendorsQuery,
  CreateActivityRequest,
  CreateActivityRouteRequest,
  DeployJob,
  DeployJobLog,
  DeployTarget,
  RouteCoord,
  RouteSnapResponse,
  UserRole,
  AiChatHistoryResponse,
  AiChatResponse,
  AiFoodChoice,
  AiFoodScanResponse,
  AiFoodTextResponse,
  AiUserMemoryResponse,
  ApiErrorBody,
  ApiErrorResponse,
  ApiSuccessResponse,
  AuthResponse,
  MoodCheckin,
  MoodCheckinsResponse,
  TestPushResponse,
  VapidKeyResponse,
  AuthUser,
  DashboardSummary,
  EducationTip,
  Goal,
  LogSource,
  MealSlot,
  MedicalOptionsResponse,
  MedicalUpdateResponse,
  MenuDetail,
  NearbyVendorsResponse,
  Nutrition,
  RecommendationResponse,
  RefreshResponse,
  RegisterOptionsResponse,
  RegisterRequest,
  ReminderDto,
  SurvivalPlanResponse,
  TrackerLogMutationResponse,
  TrackerLogsResponse,
  UserProfile,
  VendorDetail,
  WeeklyReportResponse,
  ActivityLevel,
  Gender,
} from "./types";

const API_BASE =
  process.env.NEXT_PUBLIC_API_BASE_URL || "/api/v1";

const STORAGE_KEYS = {
  accessToken: "asupin_access_token",
  refreshToken: "asupin_refresh_token",
  user: "asupin_user",
};

export class ApiError extends Error {
  status: number;
  code: string;
  fields?: Record<string, string>;
  details?: ApiErrorBody["details"];

  constructor(status: number, body: ApiErrorBody) {
    super(body.message || "Terjadi kesalahan pada server");
    this.name = "ApiError";
    this.status = status;
    this.code = body.code || "UNKNOWN_ERROR";
    this.fields = body.fields;
    this.details = body.details;
  }
}

/**
 * Tokens live in localStorage, which "clear cookies" does not touch. A marker cookie (no secret in
 * it) ties the session to cookies: when the visitor clears them, the stored session is treated as
 * gone and removed, so clearing cookies really signs them out.
 */
const SESSION_COOKIE = "asupin_session";
const SESSION_COOKIE_MAX_AGE_S = 60 * 60 * 24 * 30;

function hasSessionCookie(): boolean {
  return document.cookie.split("; ").some((c) => c.startsWith(`${SESSION_COOKIE}=`));
}

function setSessionCookie() {
  const secure = window.location.protocol === "https:" ? "; Secure" : "";
  document.cookie = `${SESSION_COOKIE}=1; Path=/; Max-Age=${SESSION_COOKIE_MAX_AGE_S}; SameSite=Lax${secure}`;
}

function clearSessionCookie() {
  document.cookie = `${SESSION_COOKIE}=; Path=/; Max-Age=0; SameSite=Lax`;
}

export function getStoredTokens(): {
  accessToken: string | null;
  refreshToken: string | null;
} {
  if (typeof window === "undefined") {
    return { accessToken: null, refreshToken: null };
  }
  const accessToken = localStorage.getItem(STORAGE_KEYS.accessToken);
  const refreshToken = localStorage.getItem(STORAGE_KEYS.refreshToken);
  if ((accessToken || refreshToken) && !hasSessionCookie()) {
    clearAuthSession();
    return { accessToken: null, refreshToken: null };
  }
  return { accessToken, refreshToken };
}

export function getStoredUser(): AuthUser | null {
  if (typeof window === "undefined") return null;
  if (!hasSessionCookie()) return null;
  const raw = localStorage.getItem(STORAGE_KEYS.user);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as AuthUser;
  } catch {
    return null;
  }
}

export function saveAuthSession(
  accessToken: string,
  refreshToken: string,
  user?: AuthUser
) {
  if (typeof window === "undefined") return;
  localStorage.setItem(STORAGE_KEYS.accessToken, accessToken);
  localStorage.setItem(STORAGE_KEYS.refreshToken, refreshToken);
  if (user) {
    localStorage.setItem(STORAGE_KEYS.user, JSON.stringify(user));
  }
  setSessionCookie();
}

export function clearAuthSession() {
  if (typeof window === "undefined") return;
  localStorage.removeItem(STORAGE_KEYS.accessToken);
  localStorage.removeItem(STORAGE_KEYS.refreshToken);
  localStorage.removeItem(STORAGE_KEYS.user);
  clearSessionCookie();
}

let refreshPromise: Promise<string | null> | null = null;

async function refreshAccessToken(): Promise<string | null> {
  if (refreshPromise) return refreshPromise;

  refreshPromise = (async () => {
    const { refreshToken } = getStoredTokens();
    if (!refreshToken) return null;

    try {
      const res = await fetch(`${API_BASE}/auth/refresh`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ refresh_token: refreshToken }),
      });

      if (!res.ok) {
        clearAuthSession();
        return null;
      }

      const json = (await res.json()) as ApiSuccessResponse<RefreshResponse>;
      saveAuthSession(json.data.access_token, json.data.refresh_token);
      return json.data.access_token;
    } catch {
      return null;
    } finally {
      refreshPromise = null;
    }
  })();

  return refreshPromise;
}

interface RequestOptions {
  method?: string;
  body?: unknown;
  auth?: boolean;
  isFormData?: boolean;
  query?: Record<string, string | number | boolean | undefined | null>;
}

const inflightGets = new Map<string, Promise<unknown>>();

async function request<T>(
  path: string,
  options: RequestOptions = {},
  isRetry = false
): Promise<T> {
  const { method = "GET", body, auth = true, isFormData = false, query } = options;

  let url = `${API_BASE}${path}`;
  if (query) {
    const params = new URLSearchParams();
    Object.entries(query).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== "") {
        params.append(k, String(v));
      }
    });
    const qs = params.toString();
    if (qs) url += `?${qs}`;
  }

  const dedupeKey =
    method === "GET" && !isRetry && body === undefined
      ? `${auth ? "1" : "0"}:${url}`
      : null;

  if (dedupeKey) {
    const existing = inflightGets.get(dedupeKey);
    if (existing) return existing as Promise<T>;
  }

  const run = async (): Promise<T> => {
    const headers: Record<string, string> = {};
    if (!isFormData && body !== undefined) {
      headers["Content-Type"] = "application/json";
    }

    if (auth) {
      const { accessToken } = getStoredTokens();
      if (accessToken) {
        headers["Authorization"] = `Bearer ${accessToken}`;
      }
    }

    let res: Response;
    try {
      res = await fetch(url, {
        method,
        headers,
        body: isFormData
          ? (body as FormData)
          : body !== undefined
            ? JSON.stringify(body)
            : undefined,
      });
    } catch {
      throw new ApiError(0, {
        code: "NETWORK_ERROR",
        message:
          "Tidak dapat terhubung ke server Asupin. Periksa koneksi internet kamu.",
      });
    }

    if (res.status === 401 && auth && !isRetry) {
      const newToken = await refreshAccessToken();
      if (newToken) {
        return request<T>(path, options, true);
      }
      clearAuthSession();
      if (typeof window !== "undefined") {
        window.dispatchEvent(new Event("asupin:unauthorized"));
      }
    }

    if (res.status === 204) {
      return undefined as T;
    }

    let json: unknown;
    try {
      json = await res.json();
    } catch {
      throw new ApiError(res.status, {
        code: "INVALID_RESPONSE",
        message: `Server mengembalikan status ${res.status}`,
      });
    }

    if (!res.ok) {
      const err = json as ApiErrorResponse;
      throw new ApiError(
        res.status,
        err?.error || {
          code: "HTTP_ERROR",
          message: `Permintaan gagal (${res.status})`,
        }
      );
    }

    return (json as ApiSuccessResponse<T>).data;
  };

  if (!dedupeKey) return run();

  const promise = run().finally(() => {
    if (inflightGets.get(dedupeKey) === promise) {
      inflightGets.delete(dedupeKey);
    }
  });
  inflightGets.set(dedupeKey, promise);
  return promise;
}

/**
 * Runs a recommendation request with the user's Medical Guard on/off choice.
 * When the guard is off and the backend rejects the extra field, it retries without it.
 */
async function withGuardPref<T>(run: (guardOff: boolean) => Promise<T>): Promise<T> {
  const off = isGuardOff();
  if (!off) return run(false);
  try {
    return await run(true);
  } catch (err) {
    if (err instanceof ApiError && (err.status === 400 || err.status === 422)) return run(false);
    throw err;
  }
}

function notifyMealLogged(
  res: TrackerLogMutationResponse
): TrackerLogMutationResponse {
  if (typeof window !== "undefined") {
    window.dispatchEvent(
      new CustomEvent("asupin:meal-logged", {
        detail: { local_date: res.log?.local_date },
      })
    );
  }
  return res;
}

export const api = {
  // Auth
  register: (payload: RegisterRequest) =>
    request<AuthResponse>("/auth/register", {
      method: "POST",
      body: payload,
      auth: false,
    }),

  login: (email: string, password: string) =>
    request<AuthResponse>("/auth/login", {
      method: "POST",
      body: { email, password },
      auth: false,
    }),

  loginGoogle: (id_token: string) =>
    request<AuthResponse>("/auth/google", {
      method: "POST",
      body: { id_token },
      auth: false,
    }),

  logout: async () => {
    const { refreshToken } = getStoredTokens();
    try {
      if (refreshToken) {
        await request<void>("/auth/logout", {
          method: "POST",
          body: { refresh_token: refreshToken },
          auth: false,
        });
      }
    } finally {
      clearAuthSession();
    }
  },

  // Meta
  getRegisterOptions: () =>
    request<RegisterOptionsResponse>("/meta/register-options", { auth: false }),

  getMedicalOptions: () =>
    request<MedicalOptionsResponse>("/meta/medical-options", { auth: false }),

  // Profile
  getProfile: () => request<UserProfile>("/profile"),

  patchProfile: (payload: {
    name?: string;
    height_cm?: number;
    weight_kg?: number;
    birth_date?: string;
    activity_level?: ActivityLevel;
    goal?: Goal;
    daily_budget_idr?: number;
    other_conditions_note?: string;
    consent_training?: boolean;
  }) =>
    request<UserProfile>("/profile", {
      method: "PATCH",
      body: payload,
    }),

  nutriSetup: (payload: {
    height_cm: number;
    weight_kg: number;
    birth_date: string;
    gender: Gender;
    activity_level: ActivityLevel;
    goal?: Goal;
    daily_budget_idr?: number;
    medical_conditions?: string[];
    allergies?: string[];
    avoid_foods?: string[];
    other_conditions_note?: string;
  }) =>
    request<UserProfile>("/profile/nutri-setup", {
      method: "POST",
      body: payload,
    }),

  updateMedical: (payload: {
    medical_conditions: string[];
    allergies: string[];
    avoid_foods?: string[];
  }) =>
    request<MedicalUpdateResponse>("/profile/medical", {
      method: "PUT",
      body: payload,
    }),

  getReminders: () =>
    request<{ reminders: ReminderDto[] }>("/profile/reminders"),

  updateReminders: (reminders: ReminderDto[]) =>
    request<{ reminders: ReminderDto[] }>("/profile/reminders", {
      method: "PUT",
      body: { reminders },
    }),

  deleteAccount: () =>
    request<void>("/account", {
      method: "DELETE",
    }),

  // Dashboard
  getDashboardSummary: (lat?: number, lng?: number) =>
    request<DashboardSummary>("/dashboard/summary", {
      query: lat !== undefined && lng !== undefined ? { lat, lng } : undefined,
    }),

  // LokaMakan
  getNearbyVendors: (params: {
    lat: number;
    lng: number;
    radius_m?: number;
    max_price?: number;
    safe_only?: boolean;
    tags?: string;
    q?: string;
    limit?: number;
    cursor?: string;
  }) =>
    request<NearbyVendorsResponse>("/lokamakan/nearby", {
      query: params,
    }),

  getVendorDetail: (id: string, lat?: number, lng?: number) =>
    request<VendorDetail>(`/lokamakan/vendors/${id}`, {
      query: lat !== undefined && lng !== undefined ? { lat, lng } : undefined,
    }),

  getMenuDetail: (id: string) =>
    request<MenuDetail>(`/lokamakan/menus/${id}`),

  // Recommendations
  searchRecommendations: (payload: {
    budget_idr: number;
    lat: number;
    lng: number;
    meal_slot?: MealSlot;
    radius_m?: number;
    limit?: number;
  }) =>
    withGuardPref(
      (off) =>
        request<RecommendationResponse>("/recommendations/search", {
          method: "POST",
          body: off ? { ...payload, medical_guard: false } : payload,
        })
    ),

  getTodayRecommendations: (lat: number, lng: number, limit = 5) =>
    withGuardPref(
      (off) =>
        request<RecommendationResponse>("/recommendations/today", {
          query: off ? { lat, lng, limit, medical_guard: "false" } : { lat, lng, limit },
        })
    ),

  // Tracker
  logMeal: (payload: {
    source: LogSource;
    menu_id?: string;
    scan_id?: string;
    recommendation_id?: string;
    portion_multiplier?: number;
    price_idr?: number;
    title?: string;
    nutrition?: Nutrition;
    eaten_at?: string;
    meal_slot?: SlotPick;
    meal_kind?: KindPick;
  }) =>
    request<TrackerLogMutationResponse>("/tracker/log", {
      method: "POST",
      body: payload,
    }).then(notifyMealLogged),

  getTrackerLogs: (date?: string) =>
    request<TrackerLogsResponse>("/tracker/logs", {
      query: date ? { date } : undefined,
    }),

  patchTrackerLog: (
    id: string,
    payload: {
      title?: string;
      price_idr?: number;
      nutrition?: Nutrition;
      eaten_at?: string;
      meal_slot?: SlotPick;
      meal_kind?: KindPick;
    }
  ) =>
    request<TrackerLogMutationResponse>(`/tracker/logs/${id}`, {
      method: "PATCH",
      body: payload,
    }).then(notifyMealLogged),

  deleteTrackerLog: (id: string) =>
    request<void>(`/tracker/logs/${id}`, {
      method: "DELETE",
    }),

  // Planner (Mode Tanggal Tua)
  createSurvivalPlan: (payload: {
    remaining_budget_idr: number;
    days_count: number;
    has_rice_cooker: boolean;
    lat: number;
    lng: number;
    radius_m?: number;
  }) =>
    request<SurvivalPlanResponse>("/planner/survival-mode", {
      method: "POST",
      body: payload,
    }),

  getLatestSurvivalPlan: () =>
    request<SurvivalPlanResponse>("/planner/survival-mode/latest"),

  // AI
  aiFoodText: (text: string) =>
    request<AiFoodTextResponse>("/ai/food-text", {
      method: "POST",
      body: { text },
    }),

  aiChat: (payload: {
    message: string;
    lat?: number;
    lng?: number;
    budget_idr?: number;
  }) =>
    request<AiChatResponse>("/ai/chat", {
      method: "POST",
      body: payload,
    }),

  getAiChatHistory: (limit = 40) =>
    request<AiChatHistoryResponse>("/ai/chat/history", {
      query: { limit },
    }),

  clearAiChatHistory: () =>
    request<void>("/ai/chat/history", {
      method: "DELETE",
    }),

  getAiChatMemory: () =>
    request<AiUserMemoryResponse>("/ai/chat/memory"),

  clearAiChatMemory: () =>
    request<void>("/ai/chat/memory", {
      method: "DELETE",
    }),

  searchFoods: (q: string, limit = 8) =>
    request<{ items: AiFoodChoice[] }>(`/foods/search?q=${encodeURIComponent(q)}&limit=${limit}`),

  aiFoodScan: (file: File) => {
    const formData = new FormData();
    formData.append("image", file);
    return request<AiFoodScanResponse>("/ai/food-scan", {
      method: "POST",
      body: formData,
      isFormData: true,
    });
  },

  confirmFoodScan: (
    scanId: string,
    payload: {
      items: { item_id: string; grams: number }[];
      price_idr?: number;
      title?: string;
      eaten_at?: string;
    }
  ) =>
    request<TrackerLogMutationResponse>(`/ai/food-scan/${scanId}/confirm`, {
      method: "POST",
      body: payload,
    }).then(notifyMealLogged),

  // Education
  getEducationTips: (params?: {
    category?: string;
    limit?: number;
    cursor?: string;
  }) =>
    request<{ items: EducationTip[]; next_cursor: string | null }>(
      "/education/tips",
      { query: params }
    ),

  getEducationBookmarks: () =>
    request<{ items: EducationTip[] }>("/education/bookmarks"),

  bookmarkTip: (id: string) =>
    request<void>(`/education/tips/${id}/bookmark`, {
      method: "POST",
    }),

  unbookmarkTip: (id: string) =>
    request<void>(`/education/tips/${id}/bookmark`, {
      method: "DELETE",
    }),

  // Reports
  getWeeklyReport: (week_start?: string) =>
    request<WeeklyReportResponse>("/reports/weekly", {
      query: week_start ? { week_start } : undefined,
    }),

  // Akses tamu (akun sementara 24 jam dengan profil contoh: maag/GERD + alergi kacang)
  guestLogin: () =>
    request<AuthResponse>("/auth/guest", { method: "POST", auth: false }),

  // Digital wellbeing
  createMood: (payload: { mood: number; stress?: number; note?: string }) =>
    request<MoodCheckin>("/wellbeing/mood", { method: "POST", body: payload }),

  getMoods: (days = 14) =>
    request<MoodCheckinsResponse>("/wellbeing/mood", { query: { days } }),

  deleteMood: (id: string) =>
    request<void>(`/wellbeing/mood/${id}`, { method: "DELETE" }),

  // Web Push (pengingat makan)
  getVapidKey: () => request<VapidKeyResponse>("/push/vapid-key"),

  pushSubscribe: (subscription: PushSubscriptionJSON) =>
    request<void>("/push/subscribe", { method: "POST", body: subscription }),

  pushUnsubscribe: (endpoint: string) =>
    request<void>("/push/subscribe", { method: "DELETE", body: { endpoint } }),

  pushTest: () => request<TestPushResponse>("/push/test", { method: "POST" }),

  // Admin panel (every route requires role "admin"; 403 FORBIDDEN otherwise)
  admin: {
    overview: () => request<AdminOverview>("/admin/overview"),

    users: (params: AdminUsersQuery) =>
      request<AdminPage<AdminUser>>("/admin/users", { query: params }),
    setUserRole: (id: string, role: UserRole) =>
      request<AdminUser>(`/admin/users/${encodeURIComponent(id)}`, {
        method: "PATCH",
        body: { role },
      }),
    deleteUser: (id: string) =>
      request<AdminDeleted>(`/admin/users/${encodeURIComponent(id)}`, { method: "DELETE" }),

    vendors: (params: AdminVendorsQuery) =>
      request<AdminPage<AdminVendor>>("/admin/vendors", { query: params }),
    vendor: (id: string) =>
      request<AdminVendorDetail>(`/admin/vendors/${encodeURIComponent(id)}`),
    updateVendor: (id: string, patch: AdminVendorPatch) =>
      request<AdminVendor>(`/admin/vendors/${encodeURIComponent(id)}`, {
        method: "PATCH",
        body: patch,
      }),
    deleteVendor: (id: string) =>
      request<AdminDeleted>(`/admin/vendors/${encodeURIComponent(id)}`, { method: "DELETE" }),
    bulkDeleteVendors: (ids: string[]) =>
      request<AdminBulkDeleted>("/admin/vendors/bulk-delete", {
        method: "POST",
        body: { ids },
      }),
    updateMenu: (id: string, patch: AdminMenuPatch) =>
      request<AdminMenuItem>(`/admin/menus/${encodeURIComponent(id)}`, {
        method: "PATCH",
        body: patch,
      }),
    deleteMenu: (id: string) =>
      request<AdminDeleted>(`/admin/menus/${encodeURIComponent(id)}`, { method: "DELETE" }),

    tips: (params: AdminTipsQuery) =>
      request<AdminPage<AdminTip>>("/admin/tips", { query: params }),
    createTip: (input: AdminTipInput) =>
      request<AdminTip>("/admin/tips", { method: "POST", body: input }),
    updateTip: (id: string, input: Partial<AdminTipInput>) =>
      request<AdminTip>(`/admin/tips/${encodeURIComponent(id)}`, {
        method: "PATCH",
        body: input,
      }),
    deleteTip: (id: string) =>
      request<AdminDeleted>(`/admin/tips/${encodeURIComponent(id)}`, { method: "DELETE" }),

    guardRules: () => request<AdminGuardRule[]>("/admin/guard-rules"),
    updateGuardRule: (id: number, patch: AdminGuardRulePatch) =>
      request<AdminGuardRule>(`/admin/guard-rules/${id}`, { method: "PATCH", body: patch }),

    broadcast: (input: AdminBroadcastInput) =>
      request<AdminBroadcastResult>("/admin/push/broadcast", { method: "POST", body: input }),

    audit: (params: AdminPageQuery) =>
      request<AdminPage<AdminAuditEntry>>("/admin/audit", { query: params }),

    system: () => request<AdminSystem>("/admin/system"),
    deploy: (input: AdminDeployInput) =>
      request<DeployJob>("/admin/deploy", { method: "POST", body: input }),
    rollback: (target: DeployTarget) =>
      request<DeployJob>("/admin/deploy/rollback", { method: "POST", body: { target } }),
    refreshBranches: () => request<DeployJob>("/admin/deploy/branches", { method: "POST" }),
    deployLog: (jobId: string) =>
      request<DeployJobLog>(`/admin/deploy/jobs/${encodeURIComponent(jobId)}/log`),
  },

  // Activity / Strava-style Run Recorder & Exercise Recommender
  getActivityRecommendation: () =>
    request<ActivityRecommendation>("/activity/recommendation"),

  getActivitySessions: (params?: {
    from?: string;
    to?: string;
    limit?: number;
  }) =>
    request<ActivityListResponse>("/activity/sessions", { query: params }),

  getActivitySession: (id: string) =>
    request<ActivitySession>(`/activity/sessions/${id}`),

  createActivitySession: (payload: CreateActivityRequest) =>
    request<ActivitySession>("/activity/sessions", {
      method: "POST",
      body: payload,
    }),

  deleteActivitySession: (id: string) =>
    request<{ deleted: boolean; id: string }>(`/activity/sessions/${id}`, {
      method: "DELETE",
    }),

  snapActivityRoute: (waypoints: RouteCoord[], profile: "foot" | "bike" = "foot") =>
    request<RouteSnapResponse>("/activity/route-snap", {
      method: "POST",
      body: { waypoints, profile },
    }),

  getActivityRoutes: () =>
    request<{ items: ActivityRoute[] }>("/activity/routes"),

  createActivityRoute: (payload: CreateActivityRouteRequest) =>
    request<ActivityRoute>("/activity/routes", {
      method: "POST",
      body: payload,
    }),

  deleteActivityRoute: (id: string) =>
    request<{ deleted: boolean; id: string }>(`/activity/routes/${id}`, {
      method: "DELETE",
    }),
};
