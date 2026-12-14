// TypeScript types matching Asupin Backend v0.1.0 OpenAPI specification

export type Gender = "male" | "female";
export type ActivityLevel =
  | "sedentary"
  | "light"
  | "moderate"
  | "active"
  | "very_active";
export type Goal = "cutting" | "maintain" | "bulking";
export type MealSlot = "Pagi" | "Siang" | "Malam";
export type LogSource = "manual" | "menu" | "scan" | "plan";

export interface ApiSuccessResponse<T> {
  status: "success";
  data: T;
}

export interface ApiErrorBody {
  code: string;
  message: string;
  fields?: Record<string, string>;
  details?: {
    min_budget_needed_idr?: number;
    [key: string]: unknown;
  };
}

export interface ApiErrorResponse {
  status: "error";
  error: ApiErrorBody;
}

export interface Nutrition {
  calories: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
}

export interface TargetMacros {
  carbs_g: number;
  protein_g: number;
  fat_g: number;
}

export interface NutritionTargets {
  bmr_kcal: number;
  tdee_kcal: number;
  target_kcal: number;
  target_macros: TargetMacros;
}

export type UserRole = "user" | "admin";

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  /** Present on sessions issued after the admin release. */
  role?: UserRole;
}

export interface AuthResponse {
  access_token: string;
  refresh_token: string;
  expires_in: number;
  user: AuthUser;
  nutrition_targets?: NutritionTargets | null;
  medical_guard_rules?: string[];
  notice?: string | null;
}

export interface RefreshResponse {
  access_token: string;
  refresh_token: string;
  expires_in: number;
}

export interface RegisterRequest {
  name: string;
  email: string;
  password: string;
  // Body fields are all-or-nothing: send all five (then medical lists are allowed) or none for an
  // account-only sign-up, after which the profile is filled via POST /profile/nutri-setup.
  birth_date?: string;
  height_cm?: number;
  weight_kg?: number;
  gender?: Gender;
  activity_level?: ActivityLevel;
  medical_conditions?: string[];
  allergies?: string[];
  other_conditions_note?: string;
}

export interface OptionItem {
  code: string;
  label: string;
  factor?: number;
}

export interface RegisterOptionsResponse {
  genders: OptionItem[];
  activity_levels: OptionItem[];
  medical_conditions: OptionItem[];
  allergies: OptionItem[];
}

export interface MedicalOptionsResponse {
  medical_conditions: OptionItem[];
  allergies: OptionItem[];
}

export interface ProfileBody {
  height_cm: number;
  weight_kg: number;
  birth_date: string;
  age: number;
  gender: Gender;
  activity_level: ActivityLevel;
}

export interface UserProfile {
  name: string;
  email: string;
  role?: UserRole;
  body: ProfileBody;
  goal: Goal;
  daily_budget_idr: number;
  other_conditions_note?: string | null;
  consent_training: boolean;
  medical_conditions: string[];
  allergies: string[];
  /** Foods the user avoids (typed freely); menus naming them are hidden. */
  avoid_foods?: string[];
  nutrition_targets: NutritionTargets;
  medical_guard_rules: string[];
  notice?: string | null;
}

export interface MedicalUpdateResponse {
  medical_conditions: string[];
  allergies: string[];
  avoid_foods?: string[];
  medical_guard_rules: string[];
}

export interface ReminderDto {
  slot: MealSlot;
  local_time: string;
  enabled: boolean;
}

export interface MedicalWarning {
  rule_key: string;
  condition: string;
  message: string;
  action: string;
}

export interface RecommendationItem {
  rank: number;
  is_estimate: boolean;
  data_source: string;
  grab_merchant_id?: string | null;
  maps_url: string;
  score: number;
  menu_id: string;
  menu_name: string;
  vendor_id: string;
  vendor_name: string;
  vendor_type: string;
  distance_m: number;
  walk_minutes: number;
  lat: number;
  lng: number;
  is_open_now: boolean;
  photo_url: string | null;
  rating: number | null;
  reviews_count: number | null;
  category: string | null;
  price_range: string | null;
  price_idr: number;
  budget_left_idr: number;
  nutrition: Nutrition;
  medical_safe: boolean | null;
  medical_warnings: MedicalWarning[];
  tags: string[];
  reason?: string | null;
}

export interface HomeRecipe {
  recipe_id: string;
  title: string;
  cost_idr: number;
  nutrition: Nutrition;
  needs_rice_cooker: boolean;
  tags: string[];
  steps?: string[] | Record<string, unknown> | null;
}

export interface RecommendationResponse {
  request_id: string | null;
  context: {
    budget_idr: number;
    meal_slot: MealSlot;
    needs_this_meal: {
      calories: number;
      protein_g: number;
    };
    remaining_today: {
      calories: number;
      protein_g: number;
    };
    searched_radius_m: number;
    active_guard_rules: string[];
  };
  items: RecommendationItem[];
  fallback: "radius_expanded" | "home_recipes" | "budget_too_low" | null;
  min_price_nearby_idr: number | null;
  home_recipes: HomeRecipe[];
  attribution: string | null;
  disclaimer: string;
}

export interface EducationTip {
  id: string;
  category: string;
  title: string;
  body_md: string;
  read_seconds: number;
  bookmarked: boolean;
  relevance: number;
}

export interface TodayActivitySummary {
  sessions: number;
  calories_burned: number;
  distance_km: number;
  duration_sec: number;
}

export interface DashboardSummary {
  date: string;
  name: string;
  targets: Nutrition;
  consumed: Nutrition & {
    entries: number;
    spent_idr: number;
  };
  remaining: Nutrition;
  activity_today?: TodayActivitySummary;
  net_calories?: number;
  net_remaining_calories?: number;
  exercise_recommendation?: ActivityRecommendation | null;
  budget: {
    daily_budget_idr: number;
    spent_today_idr: number;
    remaining_today_idr: number;
    weekly_budget_idr: number;
    spent_week_idr: number;
    remaining_week_idr: number;
  };
  top_recommendation: RecommendationItem | null;
  tip: EducationTip | null;
}

export interface NearbyVendor {
  vendor_id: string;
  data_source: string;
  grab_merchant_id?: string | null;
  maps_url: string;
  name: string;
  vendor_type: string;
  lat: number;
  lng: number;
  distance_m: number;
  walk_minutes: number;
  is_open_now: boolean;
  address: string | null;
  photo_url: string | null;
  rating: number | null;
  reviews_count: number | null;
  category: string | null;
  price_range: string | null;
  verified: boolean;
  min_price_idr: number;
  menu_count: number;
  safe_menu_count: number;
  tags: string[];
}

export interface NearbyVendorsResponse {
  items: NearbyVendor[];
  next_cursor: string | null;
  searched_radius_m: number;
  attribution: string | null;
  disclaimer: string;
}

export interface VendorMenu {
  menu_id: string;
  is_estimate: boolean;
  name: string;
  price_idr: number;
  nutrition: Nutrition;
  photo_url: string | null;
  medical_safe: boolean | null;
  medical_warnings: MedicalWarning[];
  tags: string[];
}

export interface VendorDetail {
  vendor_id: string;
  data_source: string;
  grab_merchant_id?: string | null;
  maps_url: string;
  name: string;
  vendor_type: string;
  lat: number;
  lng: number;
  address: string | null;
  photo_url: string | null;
  rating: number | null;
  reviews_count: number | null;
  category: string | null;
  price_range: string | null;
  description: string | null;
  verified: boolean;
  is_open_now: boolean;
  open_hours: Record<string, [string, string][]> | null;
  distance_m?: number | null;
  walk_minutes?: number | null;
  menus: VendorMenu[];
  grab_menu?: GrabMenu | null;
  disclaimer: string;
}

export interface MenuDetail {
  menu_id: string;
  is_estimate: boolean;
  name: string;
  price_idr: number;
  nutrition: Nutrition;
  photo_url: string | null;
  medical_safe: boolean | null;
  medical_warnings: MedicalWarning[];
  tags: string[];
  vendor_id: string;
  vendor_name: string;
  components: {
    name: string;
    grams: number;
  }[];
  disclaimer: string;
}

export interface TrackerLog {
  id: string;
  eaten_at: string;
  local_date: string;
  source: LogSource;
  menu_id: string | null;
  scan_id: string | null;
  title: string;
  price_idr: number;
  nutrition: Nutrition;
}

export interface DayTotals {
  entries: number;
  calories: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  spent_idr: number;
}

export interface TrackerLogsResponse {
  date: string;
  logs: TrackerLog[];
  totals: DayTotals;
}

export interface TrackerLogMutationResponse {
  log: TrackerLog;
  day_totals: DayTotals;
}

export interface SurvivalMeal {
  slot: MealSlot;
  kind: "recipe" | "menu";
  id: string;
  title: string;
  price_idr: number;
  nutrition: Nutrition;
}

export interface SurvivalDay {
  day: number;
  meals: SurvivalMeal[];
  total_cost_idr: number;
  total_calories: number;
  total_protein_g: number;
}

export interface SurvivalPlanResponse {
  plan_id: string;
  created_at: string;
  remaining_budget_idr: number;
  days: SurvivalDay[];
  total_cost_idr: number;
  budget_left_idr: number;
  min_nutrition_score: number;
  relaxed: boolean;
  notes: string[];
  disclaimer: string;
}

export interface AiFoodTextItem {
  name: string;
  matched_food: string | null;
  grams: number;
  nutrition: Nutrition;
  source: "database" | "ai_estimate";
  medical_safe: boolean | null;
  medical_warnings: MedicalWarning[];
}

export interface AiFoodTextResponse {
  items: AiFoodTextItem[];
  total_nutrition: Nutrition;
  needs_confirmation: boolean;
  notice: string;
  disclaimer: string;
}

export type ChatEmptyReason = "no_vendors_nearby" | "budget_too_low";

export interface AiChatResponse {
  reply: string;
  items: RecommendationItem[];
  suggested_replies?: string[];
  ai_used: boolean;
  mode?: "conversation" | "recommendation";
  empty_reason: ChatEmptyReason | null;
  candidates_count: number;
  has_location: boolean;
  /** true: pesan menunjukkan tanda krisis. Balasan tetap dari server (tanpa AI); tampilkan CrisisCard. */
  crisis?: boolean;
  disclaimer: string;
}

export interface ChatHistoryItem {
  id: string;
  role: "user" | "assistant";
  text: string;
  response?: AiChatResponse | null;
  created_at: string;
}

export interface AiChatHistoryResponse {
  messages: ChatHistoryItem[];
}

export interface AiUserMemoryResponse {
  preferred_name: string | null;
  communication_tone: string | null;
  personality_notes: string;
  food_preferences: string[];
  food_dislikes: string[];
  lifestyle_notes: string[];
  emotional_context: string;
  summary: string;
  turn_count: number;
  updated_at: string | null;
}

/** A food to pick instead of a detection, or a search hit: nutrition per 100 g + Medical Guard verdict. */
export interface AiFoodChoice {
  item_id: string;
  name: string;
  /** Model confidence for scan alternatives; absent for search results. */
  confidence?: number | null;
  default_portion_g: number;
  per_100g: Nutrition;
  medical_safe: boolean | null;
  medical_warnings: MedicalWarning[];
}

export interface AiFoodScanItem {
  item_id: string;
  name: string;
  label: string;
  confidence: number;
  low_confidence: boolean;
  bbox: [number, number, number, number];
  portion: string;
  estimated_grams: number;
  nutrition: Nutrition;
  medical_safe: boolean | null;
  medical_warnings: MedicalWarning[];
  /** Other foods the model considered, best first. */
  alternatives?: AiFoodChoice[];
}

export interface AiFoodScanResponse {
  scan_id: string;
  model_version: string;
  plate_detected: boolean;
  items: AiFoodScanItem[];
  unrecognized_labels: string[];
  total_nutrition: Nutrition;
  medical: {
    safe: boolean | null;
    warnings: MedicalWarning[];
  };
  needs_confirmation: boolean;
  limitations: string;
  disclaimer: string;
}

export interface WeeklyReportDay {
  date: string;
  entries: number;
  calories: number;
  protein_g: number;
  spent_idr: number;
  burned_calories?: number;
  distance_km?: number;
}

export interface WeeklyReportResponse {
  week_start: string;
  week_end: string;
  days: WeeklyReportDay[];
  target_kcal: number;
  target_protein_g: number;
  avg_calories: number;
  avg_protein_g: number;
  avg_calories_pct_of_target: number;
  total_spent_idr: number;
  weekly_budget_idr: number;
  total_burned_calories?: number;
  total_distance_km?: number;
  total_activity_sessions?: number;
  consistency_score: number;
  logged_days: number;
  advice: string[];
  wellbeing: Wellbeing;
}

// ---- Activity / Strava-style Run Recorder & Exercise Recommender ------------------------------

export type ActivityType =
  | "run"
  | "jog"
  | "brisk_walk"
  | "walk"
  | "cycle"
  | "workout";

export interface TrackPoint {
  lat: number;
  lng: number;
  alt?: number | null;
  acc?: number | null;
  ts: number;
}

export interface KmSplit {
  km: number;
  distance_m: number;
  duration_sec: number;
  pace_sec_per_km: number;
}

export interface ExerciseOption {
  activity_type: ActivityType;
  label: string;
  duration_min: number;
  estimated_distance_km: number;
  estimated_kcal: number;
  target_pace_label: string;
  intensity: string;
  recommended: boolean;
  reason: string;
}

export interface ActivityRecommendation {
  date: string;
  status: "surplus_calories" | "surplus_macro" | "daily_active" | "balanced";
  headline: string;
  summary: string;
  consumed_kcal: number;
  burned_today_kcal: number;
  net_kcal: number;
  target_kcal: number;
  calorie_surplus_kcal: number;
  carbs_surplus_g: number;
  fat_surplus_g: number;
  burn_target_kcal: number;
  today_sessions: number;
  today_distance_km: number;
  today_duration_sec: number;
  medical_notes: string[];
  options: ExerciseOption[];
  disclaimer: string;
}

export interface ActivitySession {
  id: string;
  local_date: string;
  activity_type: ActivityType;
  activity_label: string;
  source: "gps" | "manual" | "strava";
  title: string;
  started_at: string;
  ended_at: string;
  duration_sec: number;
  moving_sec: number;
  distance_m: number;
  distance_km: number;
  elevation_gain_m: number;
  avg_pace_sec_per_km: number | null;
  avg_speed_kmh: number | null;
  calories_burned: number;
  route_points: TrackPoint[];
  splits: KmSplit[];
  location_label: string | null;
  notes: string | null;
}

export interface ActivityAggregate {
  total_sessions: number;
  total_distance_km: number;
  total_calories_burned: number;
  total_duration_sec: number;
  today_sessions: number;
  today_distance_km: number;
  today_calories_burned: number;
}

export interface ActivityListResponse {
  items: ActivitySession[];
  summary: ActivityAggregate;
}

export interface CreateActivityRequest {
  activity_type: ActivityType;
  source?: "gps" | "manual";
  title?: string;
  started_at?: string;
  ended_at?: string;
  duration_sec: number;
  moving_sec?: number;
  distance_m?: number;
  elevation_gain_m?: number;
  route_points?: TrackPoint[];
  location_label?: string;
  notes?: string;
}

export interface RouteCoord {
  lat: number;
  lng: number;
}

export interface RouteSnapResponse {
  snapped: boolean;
  distance_m: number;
  route_points: RouteCoord[];
}

export interface ActivityRoute {
  id: string;
  name: string;
  activity_type: ActivityType;
  activity_label: string;
  routing_mode: "road" | "freehand";
  distance_m: number;
  distance_km: number;
  estimated_sec: number;
  estimated_kcal: number;
  waypoints: RouteCoord[];
  route_points: RouteCoord[];
  location_label: string | null;
  notes: string | null;
  created_at: string;
}

export interface CreateActivityRouteRequest {
  name: string;
  activity_type: ActivityType;
  routing_mode?: "road" | "freehand";
  waypoints: RouteCoord[];
  route_points?: RouteCoord[];
  location_label?: string;
  notes?: string;
}

// ---- Digital wellbeing ----------------------------------------------------------------------

export type WellbeingLevel = "seimbang" | "cukup" | "perlu_perhatian";

export interface Wellbeing {
  /** 0-100; null sampai ada cukup data (hari yang selesai, atau 2 kali makan hari ini). */
  score: number | null;
  level: WellbeingLevel | null;
  components: {
    /** null sampai ada hari yang selesai (atau hari ini sudah 2 kali makan). */
    regularity: number | null;
    /** null sampai ada hari yang selesai. */
    nutrition: number | null;
    budget: number;
    /** null tanpa check-in mood. */
    mood: number | null;
  };
  mood_logged_days: number;
  avg_mood: number | null;
  avg_stress: number | null;
  /** Maks 3 pengamatan, berupa kecenderungan, bukan sebab. */
  insights: string[];
}

export interface MoodCheckin {
  id: string;
  date: string;
  /** 1 (sangat buruk) - 5 (sangat baik) */
  mood: number;
  /** 1 (tenang) - 5 (sangat stres) */
  stress: number | null;
  note: string | null;
  created_at: string;
}

export interface MoodCheckinsResponse {
  checkins: MoodCheckin[];
  avg_mood: number | null;
  checked_in_today: boolean;
}

// ---- Web Push --------------------------------------------------------------------------------

export interface VapidKeyResponse {
  public_key: string;
}

export interface TestPushResponse {
  sent: number;
}

// ---- GrabFood (katalog live dari Grab, bukan data gizi terverifikasi) -------------------------

export interface GrabDish {
  id: string;
  name: string;
  description: string | null;
  available: boolean;
  price_idr: number;
  price_display: string;
  discounted_price_idr: number | null;
  discounted_price_display: string | null;
  promo: string | null;
  photo_url: string | null;
}

export interface GrabMerchant {
  id: string;
  name: string;
  chain_name: string;
  branch_name: string;
  cuisine: string[];
  photo_url: string | null;
  rating: number | null;
  reviews_count: number | null;
  distance_km: number | null;
  is_open_now: boolean;
  open_hours: string | null;
  eta_minutes: number | null;
  eta_display: string | null;
  delivery_fee_idr: number | null;
  delivery_fee_display: string | null;
  has_promo: boolean;
  address: string | null;
  dishes: GrabDish[];
}

export interface GrabSearchData {
  items: GrabMerchant[];
  total_count: number;
  has_more: boolean;
  attribution: string;
}

export interface GrabMenuCategory {
  name: string;
  available: boolean;
  items: GrabDish[];
}

export interface GrabMenu {
  merchant_id: string;
  name: string;
  cuisine: string[];
  photo_url: string | null;
  address: string | null;
  rating: number | null;
  reviews_count: number | null;
  currency: string;
  categories: GrabMenuCategory[];
  item_count: number;
  attribution: string;
}

export interface GrabShortcut {
  id: string;
  name: string;
  description: string | null;
  image_url: string | null;
}

export interface GrabShortcutsData {
  items: GrabShortcut[];
  attribution: string;
}

// ---- GrabFood (katalog live, bukan data gizi terverifikasi) ------------------------------------

export interface GrabDish {
  id: string;
  name: string;
  description: string | null;
  available: boolean;
  price_idr: number;
  price_display: string;
  discounted_price_idr: number | null;
  discounted_price_display: string | null;
  promo: string | null;
  photo_url: string | null;
}

export interface GrabMerchant {
  id: string;
  name: string;
  chain_name: string;
  branch_name: string;
  cuisine: string[];
  photo_url: string | null;
  rating: number | null;
  reviews_count: number | null;
  distance_km: number | null;
  is_open_now: boolean;
  open_hours: string | null;
  eta_minutes: number | null;
  eta_display: string | null;
  delivery_fee_idr: number | null;
  delivery_fee_display: string | null;
  has_promo: boolean;
  address: string | null;
  dishes: GrabDish[];
}

export interface GrabSearchData {
  items: GrabMerchant[];
  total_count: number;
  has_more: boolean;
  attribution: string;
}

export interface GrabMenuCategory {
  name: string;
  available: boolean;
  items: GrabDish[];
}

export interface GrabMenu {
  merchant_id: string;
  name: string;
  cuisine: string[];
  photo_url: string | null;
  address: string | null;
  rating: number | null;
  reviews_count: number | null;
  currency: string;
  categories: GrabMenuCategory[];
  item_count: number;
  attribution: string;
}

export interface GrabShortcut {
  id: string;
  name: string;
  description: string | null;
  image_url: string | null;
}

export interface GrabShortcutsData {
  items: GrabShortcut[];
  attribution: string;
}

// ---- Admin panel (contract: asupin-admin-contract v1) -----------------------------------------

export interface AdminPage<T> {
  items: T[];
  total: number;
  page: number;
  per_page: number;
}

export type AdminPageQuery = { page?: number; per_page?: number };

export interface AdminDeleted {
  deleted: boolean;
}

export interface AdminBulkDeleted {
  deleted: number;
}

export interface AdminDailyPoint {
  date: string;
  signups: number;
  active_users: number;
  food_logs: number;
}

export interface AdminOverview {
  users: {
    total: number;
    registered: number;
    guests: number;
    admins: number;
    new_7d: number;
    active_7d: number;
  };
  activity: {
    food_logs_today: number;
    food_logs_7d: number;
    mood_checkins_7d: number;
    chat_messages_7d: number;
    recommendations_7d: number;
    scans_7d: number;
    push_subscriptions: number;
  };
  data: {
    vendors: number;
    vendors_verified: number;
    menus: number;
    menus_estimate: number;
    tips: number;
    guard_rules: number;
    areas_synced: number;
  };
  vendor_sources: { source: string | null; vendors: number }[];
  /** Last 14 Asia/Jakarta days, oldest first. */
  daily: AdminDailyPoint[];
}

export type AdminUserKind = "all" | "registered" | "guest" | "admin";

export interface AdminUser {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  is_guest: boolean;
  created_at: string;
  last_active_at: string | null;
  food_logs: number;
  has_profile: boolean;
  conditions: string[];
  allergies: string[];
}

export type AdminUsersQuery = AdminPageQuery & { q?: string; kind?: AdminUserKind };

export interface AdminVendor {
  id: string;
  name: string;
  category: string | null;
  type: string;
  source: string | null;
  verified: boolean;
  address: string | null;
  rating: number | null;
  reviews_count: number | null;
  price_range: string | null;
  lat: number;
  lng: number;
  menus: number;
  created_at: string;
}

export interface AdminMenuItem {
  id: string;
  name: string;
  price_idr: number;
  calories: number | null;
  protein_g: number | null;
  carbs_g: number | null;
  fat_g: number | null;
  is_available: boolean;
  is_estimate: boolean;
  updated_at: string;
}

export interface AdminVendorDetail extends AdminVendor {
  description: string | null;
  maps_url: string | null;
  open_hours: unknown;
  menu_items: AdminMenuItem[];
}

export type AdminVendorsQuery = AdminPageQuery & {
  q?: string;
  source?: string;
  verified?: boolean;
};

/** Empty string clears an optional field. */
export interface AdminVendorPatch {
  name?: string;
  category?: string;
  address?: string;
  price_range?: string;
  description?: string;
  verified?: boolean;
}

export interface AdminMenuPatch {
  name?: string;
  price_idr?: number;
  is_available?: boolean;
}

export interface AdminTip {
  id: string;
  category: string;
  title: string;
  body_md: string;
  read_seconds: number;
  relevant_conditions: string[];
  relevant_goals: Goal[];
  published_at: string;
  bookmarks: number;
}

export type AdminTipsQuery = AdminPageQuery & { q?: string };

export interface AdminTipInput {
  category: string;
  title: string;
  body_md: string;
  read_seconds?: number;
  relevant_conditions?: string[];
  relevant_goals?: Goal[];
}

export type GuardAction = "exclude" | "penalize" | "warn";

export interface AdminGuardRule {
  id: number;
  condition_code: string | null;
  condition_label: string | null;
  allergen_code: string | null;
  allergen_label: string | null;
  tag_code: string;
  action: GuardAction;
  penalty: number;
  rule_key: string;
  message: string;
}

export interface AdminGuardRulePatch {
  action?: GuardAction;
  penalty?: number;
  message?: string;
}

export type PushAudience = "all" | "registered";

export interface AdminBroadcastInput {
  title: string;
  body: string;
  url?: string;
  audience: PushAudience;
}

export interface AdminBroadcastResult {
  subscribers: number;
  sent: number;
}

export interface AdminAuditEntry {
  id: number;
  admin_email: string | null;
  action: string;
  target: string | null;
  detail: Record<string, unknown> | null;
  created_at: string;
}

export type DeployTarget = "fe" | "be";
export type DeployJobTarget = DeployTarget | "both";
export type DeployJobAction = "deploy" | "rollback" | "branches";
export type DeployJobState = "queued" | "running" | "success" | "failed";
export type DeployStepState = "pending" | "running" | "done" | "failed" | "skipped";

export interface DeployCurrent {
  branch: string;
  commit: string;
  deployed_at: string;
  previous_commit: string | null;
}

export interface DeployBranch {
  name: string;
  commit: string;
}

export interface DeployJob {
  id: string;
  action: DeployJobAction;
  target: DeployJobTarget;
  fe_branch: string | null;
  be_branch: string | null;
  requested_by: string;
  requested_at: string;
  started_at: string | null;
  finished_at: string | null;
  state: DeployJobState;
  steps: { name: string; state: DeployStepState }[];
  message: string | null;
}

export interface AdminSystem {
  api: {
    version: string;
    commit: string | null;
    started_at: string;
    uptime_s: number;
  };
  features: Record<string, boolean>;
  deploy: {
    enabled: boolean;
    repos: Record<DeployTarget, string>;
    current: Record<DeployTarget, DeployCurrent | null>;
    branches: {
      fe: DeployBranch[];
      be: DeployBranch[];
      fe_error: string | null;
      be_error: string | null;
      refreshed_at: string | null;
    };
    services: { name: string; active: boolean }[];
    job: DeployJob | null;
    history: DeployJob[];
  };
}

export interface AdminDeployInput {
  target: DeployJobTarget;
  fe_branch?: string;
  be_branch?: string;
}

export interface DeployJobLog {
  id: string;
  state: DeployJobState;
  lines: string[];
}
