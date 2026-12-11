"use client";

import React, { Suspense, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  AlertCircle,
  Brain,
  Camera,
  Check,
  ExternalLink,
  FileText,
  Info,
  Loader2,
  MessageCircle,
  Plus,
  ScanLine,
  Send,
  Sparkles,
  Trash2,
  Upload,
  Wind,
  X,
} from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { useApp } from "@/components/providers/AppProvider";
import { Button, Card, CardHeader, IconButton, Segmented, buttonClass } from "@/components/ds";
import {
  DataSourceBadge,
  EstimateBadge,
  MedicalDisclaimer,
  MedicalSafeBadge,
  MedicalWarningsList,
} from "@/components/ui/MedicalBadge";
import { PlaceCoverCard, PlaceImage } from "@/components/ui/PlaceImage";
import { LogMenuModal, type LoggableMenu } from "@/components/ui/LogMenuModal";
import { BreathingModal } from "@/components/ui/BreathingExercise";
import { CrisisCard } from "@/components/ui/CrisisCard";
import { ScanCorrection } from "@/components/ui/ScanCorrection";
import { api, ApiError } from "@/lib/api";
import {
  formatDistance,
  formatRupiah,
  getMapsUrl,
  VENDOR_TYPE_LABELS,
} from "@/lib/format";
import type {
  AiChatResponse,
  AiFoodChoice,
  AiFoodScanResponse,
  AiFoodTextResponse,
  AiUserMemoryResponse,
  VendorDetail,
} from "@/lib/types";

const QUICK_PROMPTS = [
  "Lagi capek banget hari ini, boleh curhat bentar?",
  "Bingung mau makan apa, kasih pilihan dong",
  "Cek asupan makanku hari ini masih kurang apa?",
  "Carikan makan enak & murah dekat sini",
];

interface ChatTurn {
  role: "user" | "assistant";
  text: string;
  response?: AiChatResponse;
  /** ISO time the message was sent (history has it; new turns use the client clock). */
  at?: string;
}

type AsistenTab = "chat" | "text" | "scan";

const FOCUS =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 focus-visible:ring-offset-white";

/** Pill chip for quick prompts and suggested replies. */
const REPLY_CHIP = `press inline-flex min-h-10 items-center gap-1.5 rounded-full bg-surface px-4 py-2 text-left text-[13px] font-medium text-ink-800 ring-1 ring-ink-200 transition-colors hover:bg-mint-soft hover:ring-brand cursor-pointer ${FOCUS}`;

/** Pill number field (prices, grams). */
const NUM_INPUT =
  "num h-10 rounded-full bg-white px-3.5 text-[13px] font-medium text-ink-950 ring-1 ring-ink-200 transition-shadow focus:outline-none focus:ring-2 focus:ring-brand";

const AVATAR = (
  <span
    className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-forest text-lime"
    aria-hidden="true"
  >
    <Sparkles className="h-4 w-4" />
  </span>
);

function formatTime(iso?: string): string | null {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" });
}

function memoryFacts(memory: AiUserMemoryResponse) {
  const facts: { label: string; value: string; wide?: boolean }[] = [];
  if (memory.summary) facts.push({ label: "Ringkasan", value: memory.summary, wide: true });
  if (memory.preferred_name) facts.push({ label: "Panggilan", value: memory.preferred_name });
  if (memory.communication_tone) facts.push({ label: "Gaya bicara", value: memory.communication_tone });
  if (memory.personality_notes)
    facts.push({ label: "Karakter", value: memory.personality_notes, wide: true });
  if (memory.emotional_context)
    facts.push({ label: "Suasana hati terbaru", value: memory.emotional_context, wide: true });
  if (memory.food_preferences.length > 0)
    facts.push({ label: "Disukai", value: memory.food_preferences.join(", ") });
  if (memory.food_dislikes.length > 0)
    facts.push({ label: "Dihindari", value: memory.food_dislikes.join(", ") });
  if (memory.lifestyle_notes.length > 0)
    facts.push({ label: "Kebiasaan & rutinitas", value: memory.lifestyle_notes.join(" · "), wide: true });
  return facts;
}

const BREATHE_REPLY = "ajari napas 1 menit";
const CONTINUE_REPLY = "Aku mau lanjut cerita";

const URL_REGEX = /(https?:\/\/[^\s]+)/g;

function stripAppendedLinks(text: string, hasCards: boolean): string {
  if (!hasCards) return text;
  // Remove auto-appended "\n\n• Resto: https://..." lines when rich place cards are already rendered below.
  const idx = text.indexOf("\n\n• ");
  if (idx !== -1 && text.slice(idx).includes("http")) {
    return text.slice(0, idx).trim();
  }
  return text;
}

const BOLD_REGEX = /\*\*(.+?)\*\*/g;

function renderChatText(text: string, isUser: boolean) {
  const parts = text.split(URL_REGEX);
  return parts.map((part, idx) => {
    if (part.startsWith("http://") || part.startsWith("https://")) {
      return (
        <a
          key={idx}
          href={part}
          target="_blank"
          rel="noopener noreferrer"
          className={`underline break-all font-medium ${
            isUser
              ? "text-white decoration-white/60 hover:decoration-white"
              : "text-brand hover:text-brand-deep"
          }`}
        >
          {part}
        </a>
      );
    }
    // The model sometimes answers with **bold** markdown; show it as emphasis, not asterisks.
    return (
      <React.Fragment key={idx}>
        {part.split(BOLD_REGEX).map((chunk, j) =>
          j % 2 === 1 ? (
            <strong key={j} className="font-semibold">
              {chunk}
            </strong>
          ) : (
            chunk
          )
        )}
      </React.Fragment>
    );
  });
}

function getChatBadgeLabel(res: AiChatResponse): {
  label: string;
  tone: "emerald" | "amber" | "slate";
} | null {
  if (res.crisis) return null;
  if (res.ai_used && res.items.length > 0) {
    return { label: "Rekomendasi AI", tone: "emerald" };
  }
  if (res.mode === "conversation" && res.ai_used) {
    return { label: "Asisten Asupin", tone: "emerald" };
  }
  if (res.empty_reason === "no_vendors_nearby") {
    return { label: "Belum ada warung di sekitar", tone: "amber" };
  }
  if (res.empty_reason === "budget_too_low") {
    return { label: "Budget belum mencukupi", tone: "amber" };
  }
  if (!res.ai_used && res.items.length > 0) {
    return { label: "Fallback rekomendasi biasa", tone: "slate" };
  }
  if (res.ai_used) {
    return { label: "Dijawab oleh AI", tone: "emerald" };
  }
  return null;
}

function AsistenContent() {
  const searchParams = useSearchParams();
  const initialTab = searchParams.get("tab") as
    | "chat"
    | "text"
    | "scan"
    | null;

  const { isAuthenticated, authReady, getFreshLocation, toast } = useApp();
  const [tab, setTab] = useState<AsistenTab>(
    initialTab === "text" || initialTab === "scan" ? initialTab : "chat"
  );

  // Chat state
  const [chatInput, setChatInput] = useState("");
  const [chatBudget, setChatBudget] = useState("20000");
  const [chatTurns, setChatTurns] = useState<ChatTurn[]>([]);
  const [memory, setMemory] = useState<AiUserMemoryResponse | null>(null);
  const [showMemory, setShowMemory] = useState(false);
  const [clearingMemory, setClearingMemory] = useState(false);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [clearingHistory, setClearingHistory] = useState(false);
  const [chatLoading, setChatLoading] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);
  const [logMenu, setLogMenu] = useState<LoggableMenu | null>(null);
  const [activeVendorDetail, setActiveVendorDetail] =
    useState<VendorDetail | null>(null);
  const [vendorDetailLoading, setVendorDetailLoading] = useState(false);
  const [vendorModalOpen, setVendorModalOpen] = useState(false);
  const chatScrollRef = useRef<HTMLDivElement | null>(null);
  const [breatheOpen, setBreatheOpen] = useState(false);

  async function openVendorMenu(vendorId: string) {
    setVendorModalOpen(true);
    setVendorDetailLoading(true);
    setActiveVendorDetail(null);
    try {
      const loc = await getFreshLocation();
      const detail = await api.getVendorDetail(vendorId, loc.lat, loc.lng);
      setActiveVendorDetail(detail);
    } catch {
      toast("Gagal memuat detail menu tempat makan.", "error");
      setVendorModalOpen(false);
    } finally {
      setVendorDetailLoading(false);
    }
  }

  useEffect(() => {
    if (!authReady || !isAuthenticated) return;
    let active = true;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setHistoryLoading(true);
    Promise.allSettled([api.getAiChatHistory(40), api.getAiChatMemory()])
      .then(([histRes, memRes]) => {
        if (!active) return;
        if (histRes.status === "fulfilled") {
          setChatTurns(
            histRes.value.messages.map((m) => ({
              role: m.role,
              text: m.text,
              response: m.response ?? undefined,
              at: m.created_at,
            }))
          );
        }
        if (memRes.status === "fulfilled") {
          setMemory(memRes.value);
        }
      })
      .finally(() => {
        if (active) setHistoryLoading(false);
      });
    return () => {
      active = false;
    };
  }, [authReady, isAuthenticated]);

  useEffect(() => {
    if (chatScrollRef.current) {
      chatScrollRef.current.scrollTop = chatScrollRef.current.scrollHeight;
    }
  }, [chatTurns.length, chatLoading]);

  async function handleClearHistory() {
    setClearingHistory(true);
    try {
      await api.clearAiChatHistory();
      setChatTurns([]);
      toast("Riwayat chat dihapus. Memori profilmu tetap tersimpan.", "info");
    } catch (err) {
      toast(
        err instanceof ApiError ? err.message : "Gagal menghapus riwayat chat.",
        "error"
      );
    } finally {
      setClearingHistory(false);
    }
  }

  async function handleClearMemory() {
    setClearingMemory(true);
    try {
      await api.clearAiChatMemory();
      setMemory({
        preferred_name: null,
        communication_tone: null,
        personality_notes: "",
        food_preferences: [],
        food_dislikes: [],
        lifestyle_notes: [],
        emotional_context: "",
        summary: "",
        turn_count: 0,
        updated_at: null,
      });
      toast("Memori karakter AI berhasil direset.", "info");
    } catch (err) {
      toast(
        err instanceof ApiError ? err.message : "Gagal mereset memori AI.",
        "error"
      );
    } finally {
      setClearingMemory(false);
    }
  }

  // Food-text state
  const [foodText, setFoodText] = useState("");
  const [textResult, setTextResult] = useState<AiFoodTextResponse | null>(null);
  const [textPrice, setTextPrice] = useState("15000");
  const [textLoading, setTextLoading] = useState(false);
  const [textError, setTextError] = useState<string | null>(null);
  const [savingTextLog, setSavingTextLog] = useState(false);

  // Food-scan state
  const [scanFile, setScanFile] = useState<File | null>(null);
  const [scanResult, setScanResult] = useState<AiFoodScanResponse | null>(null);
  const [scanGrams, setScanGrams] = useState<Record<string, number>>({});
  const [removedScanIds, setRemovedScanIds] = useState<string[]>([]);
  const [scanPrice, setScanPrice] = useState("12000");
  const [scanLoading, setScanLoading] = useState(false);
  const [scanError, setScanError] = useState<string | null>(null);
  const [confirmingScan, setConfirmingScan] = useState(false);

  async function sendChat(messageText?: string) {
    const msg = (messageText ?? chatInput).trim();
    if (!msg) return;
    setChatInput("");
    setChatError(null);
    setChatTurns((prev) => [
      ...prev,
      { role: "user", text: msg, at: new Date().toISOString() },
    ]);
    setChatLoading(true);
    try {
      const activeLoc = await getFreshLocation();
      const res = await api.aiChat({
        message: msg,
        lat: activeLoc.lat,
        lng: activeLoc.lng,
        budget_idr: chatBudget ? Number(chatBudget) : undefined,
      });
      setChatTurns((prev) => [
        ...prev,
        {
          role: "assistant",
          text: res.reply,
          response: res,
          at: new Date().toISOString(),
        },
      ]);
      // Refresh learned AI memory in background so the panel reflects new insights immediately.
      api
        .getAiChatMemory()
        .then((m) => setMemory(m))
        .catch(() => {});
    } catch (err) {
      const errMsg =
        err instanceof ApiError
          ? err.status === 503
            ? "Fitur Asisten AI sedang tidak aktif di server (503 UNAVAILABLE). Kamu tetap bisa menggunakan halaman Rekomendasi & LokaMakan."
            : err.message
          : "Gagal menghubungi Asisten AI.";
      setChatError(errMsg);
    } finally {
      setChatLoading(false);
    }
  }

  function handleSuggestedReply(label: string) {
    // The breathing exercise runs locally; it is never sent to the server.
    if (label.trim().toLowerCase() === BREATHE_REPLY) {
      setBreatheOpen(true);
      return;
    }
    sendChat(label);
  }

  async function handleAnalyzeText(e: React.FormEvent) {
    e.preventDefault();
    if (!foodText.trim()) return;
    setTextLoading(true);
    setTextError(null);
    setTextResult(null);
    try {
      const res = await api.aiFoodText(foodText.trim());
      setTextResult(res);
    } catch (err) {
      setTextError(
        err instanceof ApiError
          ? err.status === 503
            ? "Fitur urai teks AI belum aktif di server (503). Gunakan Catat Manual di halaman Tracker."
            : err.message
          : "Gagal menganalisis teks makanan."
      );
    } finally {
      setTextLoading(false);
    }
  }

  async function handleConfirmFoodText() {
    if (!textResult) return;
    setSavingTextLog(true);
    try {
      const title = textResult.items.map((i) => i.name).join(" + ") || foodText;
      await api.logMeal({
        source: "manual",
        title: title.slice(0, 120),
        price_idr: Number(textPrice) || 0,
        nutrition: textResult.total_nutrition,
      });
      toast("Hasil analisis teks disimpan ke Tracker!", "success");
      setTextResult(null);
      setFoodText("");
    } catch (err) {
      toast(
        err instanceof ApiError ? err.message : "Gagal menyimpan ke Tracker.",
        "error"
      );
    } finally {
      setSavingTextLog(false);
    }
  }

  async function handleUploadScan(e: React.FormEvent) {
    e.preventDefault();
    if (!scanFile) return;
    setScanLoading(true);
    setScanError(null);
    setScanResult(null);
    setRemovedScanIds([]);
    try {
      const res = await api.aiFoodScan(scanFile);
      setScanResult(res);
      const initialGrams: Record<string, number> = {};
      res.items.forEach((it) => {
        initialGrams[it.item_id] = it.estimated_grams;
      });
      setScanGrams(initialGrams);
    } catch (err) {
      setScanError(
        err instanceof ApiError
          ? err.status === 503
            ? "Quick Food Scan belum aktif di server dev (DETECTOR=none / 503 UNAVAILABLE). Coba gunakan tab Urai Teks Makanan atau Catat Manual."
            : err.message
          : "Gagal memindai foto makanan."
      );
    } finally {
      setScanLoading(false);
    }
  }

  /** Replaces a detection with the food the user picked, keeping the grams they have set. */
  function swapScanItem(oldId: string, choice: AiFoodChoice) {
    if (!scanResult) return;
    const grams = scanGrams[oldId] ?? scanResult.items.find((i) => i.item_id === oldId)?.estimated_grams ?? choice.default_portion_g;
    const k = grams / 100;
    const items = scanResult.items.map((it) => {
      if (it.item_id !== oldId) return it;
      const per100 = it.estimated_grams > 0 ? 100 / it.estimated_grams : 0;
      const previous: AiFoodChoice = {
        item_id: it.item_id,
        name: it.name,
        confidence: it.confidence,
        default_portion_g: it.estimated_grams,
        per_100g: {
          calories: Math.round(it.nutrition.calories * per100),
          protein_g: it.nutrition.protein_g * per100,
          carbs_g: it.nutrition.carbs_g * per100,
          fat_g: it.nutrition.fat_g * per100,
        },
        medical_safe: it.medical_safe,
        medical_warnings: it.medical_warnings,
      };
      return {
        ...it,
        item_id: choice.item_id,
        name: choice.name,
        label: "",
        confidence: 1,
        low_confidence: false,
        estimated_grams: grams,
        nutrition: {
          calories: Math.round(choice.per_100g.calories * k),
          protein_g: choice.per_100g.protein_g * k,
          carbs_g: choice.per_100g.carbs_g * k,
          fat_g: choice.per_100g.fat_g * k,
        },
        medical_safe: choice.medical_safe,
        medical_warnings: choice.medical_warnings,
        alternatives: [previous, ...(it.alternatives ?? []).filter((a) => a.item_id !== choice.item_id)].slice(0, 5),
      };
    });
    setScanResult({ ...scanResult, items });
    setScanGrams((prev) => {
      const next = { ...prev, [choice.item_id]: grams };
      delete next[oldId];
      return next;
    });
    setRemovedScanIds((prev) => prev.map((id) => (id === oldId ? choice.item_id : id)));
  }

  async function handleConfirmScan() {
    if (!scanResult) return;
    const keptItems = scanResult.items.filter(
      (it) => !removedScanIds.includes(it.item_id)
    );
    if (keptItems.length === 0) {
      toast("Minimal pilih 1 item makanan untuk disimpan.", "error");
      return;
    }
    setConfirmingScan(true);
    try {
      await api.confirmFoodScan(scanResult.scan_id, {
        items: keptItems.map((it) => ({
          item_id: it.item_id,
          grams: scanGrams[it.item_id] ?? it.estimated_grams,
        })),
        price_idr: Number(scanPrice) || 0,
      });
      toast("Hasil Quick Food Scan dikonfirmasi ke Tracker!", "success");
      setScanResult(null);
      setScanFile(null);
      setRemovedScanIds([]);
    } catch (err) {
      toast(
        err instanceof ApiError ? err.message : "Gagal mengonfirmasi scan.",
        "error"
      );
    } finally {
      setConfirmingScan(false);
    }
  }

  const facts = memory ? memoryFacts(memory) : [];
  const memoryEmpty =
    !memory ||
    (memory.turn_count === 0 &&
      !memory.summary &&
      !memory.personality_notes &&
      memory.food_preferences.length === 0);

  return (
    <AppShell
      title="Asisten AI Asupin"
      subtitle="Teman ngobrol, konsultasi gizi, dan pencari makan terdekat."
    >
      <div className="space-y-5">
        <Segmented<AsistenTab>
          label="Mode asisten"
          value={tab}
          onChange={setTab}
          options={[
            {
              value: "chat",
              label: (
                <>
                  <MessageCircle className="h-4 w-4" aria-hidden="true" />
                  <span className="sm:hidden">Chat</span>
                  <span className="hidden sm:inline">Chat & konsultasi</span>
                </>
              ),
            },
            {
              value: "text",
              label: (
                <>
                  <FileText className="h-4 w-4" aria-hidden="true" />
                  <span className="sm:hidden">Teks</span>
                  <span className="hidden sm:inline">Catat dari teks</span>
                </>
              ),
            },
            {
              value: "scan",
              label: (
                <>
                  <Camera className="h-4 w-4" aria-hidden="true" />
                  <span className="sm:hidden">Scan</span>
                  <span className="hidden sm:inline">Quick Food Scan</span>
                </>
              ),
            },
          ]}
        />

        {/* TAB 1: CHAT */}
        {tab === "chat" && (
          <section
            aria-label="Chat dengan Asisten Asupin"
            className="anim-rise flex flex-col overflow-hidden rounded-3xl bg-surface card-raise"
          >
            {/* Chat header */}
            <div className="flex flex-wrap items-center gap-3 border-b border-ink-100 px-4 py-3.5 sm:px-6 sm:py-4">
              <span
                className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-forest text-lime"
                aria-hidden="true"
              >
                <Sparkles className="h-5 w-5" />
                <span className="absolute bottom-0 right-0 h-3 w-3 rounded-full bg-lime ring-2 ring-white" />
              </span>
              <div className="min-w-0 flex-1">
                <h2 className="text-[15px] font-semibold text-ink-950">Asisten Asupin</h2>
                <p className="hidden text-[12px] leading-snug text-ink-500 sm:block">
                  Bisa buat curhat, konsultasi gizi/pola makan, atau cari tempat makan terdekat (maks 30/jam).
                </p>
                <p className="text-[12px] leading-snug text-ink-500 sm:hidden">
                  Curhat, gizi, atau cari makan · maks 30/jam
                </p>
              </div>
              <div className="flex w-full items-center gap-2 sm:w-auto">
                <button
                  type="button"
                  aria-expanded={showMemory}
                  aria-controls="chat-memory"
                  onClick={() => setShowMemory((v) => !v)}
                  className={`press inline-flex h-10 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 text-[13px] font-semibold transition-colors cursor-pointer sm:px-4 ${FOCUS} ${
                    showMemory
                      ? "bg-forest text-white"
                      : "bg-ink-50 text-ink-800 hover:bg-ink-100"
                  }`}
                >
                  <Brain className={`h-4 w-4 ${showMemory ? "text-lime" : "text-brand"}`} aria-hidden="true" />
                  {memory && memory.turn_count > 0 ? (
                    <>
                      <span className="sm:hidden">Memori · {memory.turn_count}</span>
                      <span className="hidden sm:inline">Mengenalmu · {memory.turn_count} obrolan</span>
                    </>
                  ) : (
                    "Memori AI"
                  )}
                </button>
                <label className="inline-flex h-10 shrink-0 items-center gap-2 rounded-full bg-ink-50 pl-4 pr-1 text-[12px] font-medium text-ink-600">
                  Budget<span className="-ml-1 hidden sm:inline"> Rp</span>
                  <input
                    type="number"
                    min={3000}
                    step={1000}
                    value={chatBudget}
                    onChange={(e) => setChatBudget(e.target.value)}
                    aria-label="Budget sekali makan (Rp)"
                    className="num h-8 w-[80px] rounded-full bg-white px-3 text-[13px] font-medium text-ink-950 ring-1 ring-ink-100 focus:outline-none focus:ring-2 focus:ring-brand sm:w-[88px]"
                  />
                </label>
                {chatTurns.length > 0 && (
                  <IconButton
                    label="Reset chat (hapus riwayat)"
                    disabled={clearingHistory}
                    onClick={handleClearHistory}
                    className="ml-auto hover:text-coral disabled:opacity-50 sm:ml-0"
                  >
                    {clearingHistory ? (
                      <Loader2 className="h-4 w-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />
                    ) : (
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    )}
                  </IconButton>
                )}
              </div>
            </div>

            {showMemory && (
              <div id="chat-memory" className="border-b border-ink-100 bg-mint-soft px-4 py-4 sm:px-6">
                <div className="flex items-center justify-between gap-2">
                  <p className="flex items-center gap-2 text-[13px] font-semibold text-ink-950">
                    <Brain className="h-4 w-4 text-brand" aria-hidden="true" />
                    Yang Asupin AI pelajari tentangmu
                  </p>
                  <div className="flex items-center gap-1.5">
                    {memory && memory.turn_count > 0 && (
                      <Button
                        variant="ghost"
                        size="sm"
                        disabled={clearingMemory}
                        onClick={handleClearMemory}
                        className="whitespace-nowrap hover:text-coral"
                      >
                        {clearingMemory ? "Mereset..." : "Reset memori"}
                      </Button>
                    )}
                    <IconButton label="Tutup panel memori" onClick={() => setShowMemory(false)}>
                      <X className="h-4 w-4" aria-hidden="true" />
                    </IconButton>
                  </div>
                </div>
                {memoryEmpty ? (
                  <p className="mt-2 max-w-2xl text-[13px] leading-relaxed text-ink-600">
                    Belum ada catatan karakter. Makin sering kamu ngobrol atau
                    curhat, Asupin AI akan otomatis mengingat gaya bicaramu,
                    selera makan, kebiasaan, dan hal-hal penting tentangmu.
                  </p>
                ) : (
                  <dl className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {facts.map((f) => (
                      <div
                        key={f.label}
                        className={`rounded-2xl bg-white px-3.5 py-2.5 ${f.wide ? "sm:col-span-2" : ""}`}
                      >
                        <dt className="text-[11px] font-medium text-ink-500">{f.label}</dt>
                        <dd className="mt-0.5 text-[13px] leading-relaxed text-ink-800">{f.value}</dd>
                      </div>
                    ))}
                  </dl>
                )}
              </div>
            )}

            {/* Messages */}
            <div
              ref={chatScrollRef}
              role="log"
              aria-label="Percakapan"
              className="max-h-[min(620px,62dvh)] min-h-[360px] overflow-y-auto px-4 py-5 sm:px-6"
            >
              {historyLoading && chatTurns.length === 0 ? (
                <div className="space-y-4" aria-label="Memuat riwayat chat">
                  <div className="flex gap-2.5">
                    <div className="skeleton h-8 w-8 shrink-0 rounded-full!" />
                    <div className="skeleton h-16 w-2/3 rounded-3xl!" />
                  </div>
                  <div className="flex justify-end">
                    <div className="skeleton h-11 w-1/2 rounded-3xl!" />
                  </div>
                  <div className="flex gap-2.5">
                    <div className="skeleton h-8 w-8 shrink-0 rounded-full!" />
                    <div className="skeleton h-24 w-3/4 rounded-3xl!" />
                  </div>
                  <p className="sr-only">Memuat riwayat chat...</p>
                </div>
              ) : chatTurns.length === 0 ? (
                <div className="flex flex-col items-center py-6 text-center">
                  <span
                    className="flex h-14 w-14 items-center justify-center rounded-full bg-forest text-lime shadow-float"
                    aria-hidden="true"
                  >
                    <Sparkles className="h-6 w-6" />
                  </span>
                  <p className="mt-4 text-[20px] font-light tracking-[-0.02em] text-ink-950 sm:text-[24px]">
                    Halo! Mau curhat, konsultasi, atau cari makan?
                  </p>
                  <p className="mt-1.5 max-w-md text-sm leading-relaxed text-ink-600">
                    Cerita apa aja — mulai dari hari yang capek, pola makan &
                    asupan hari ini, sampai cari tempat makan dekat sini.
                    Makin sering ngobrol, Asupin makin kenal karaktermu.
                  </p>
                  <div className="mt-5 flex max-w-2xl flex-wrap justify-center gap-2">
                    {QUICK_PROMPTS.map((qp) => (
                      <button key={qp} type="button" onClick={() => sendChat(qp)} className={REPLY_CHIP}>
                        {qp}
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="space-y-5">
                  {chatTurns.map((turn, idx) => {
                    const isUser = turn.role === "user";
                    const time = formatTime(turn.at);
                    const isCrisis = !isUser && Boolean(turn.response?.crisis);
                    const badge = turn.response ? getChatBadgeLabel(turn.response) : null;
                    return (
                      <div key={idx} className={`flex gap-2.5 ${isUser ? "justify-end" : ""}`}>
                        {!isUser && AVATAR}
                        <div
                          className={`flex min-w-0 flex-col gap-1.5 ${
                            isUser ? "max-w-[85%] items-end sm:max-w-[70%]" : "flex-1 items-start"
                          }`}
                        >
                          {isCrisis ? (
                            <CrisisCard
                              reply={turn.text}
                              onBreathe={() => setBreatheOpen(true)}
                              onContinue={
                                idx === chatTurns.length - 1 && !chatLoading
                                  ? () => sendChat(CONTINUE_REPLY)
                                  : undefined
                              }
                            />
                          ) : (
                            <div
                              className={`whitespace-pre-line break-words px-4 py-3 text-sm leading-relaxed ${
                                isUser
                                  ? "rounded-3xl rounded-tr-lg bg-forest text-white"
                                  : "max-w-full rounded-3xl rounded-tl-lg bg-ink-50 text-ink-900 sm:max-w-[85%]"
                              }`}
                            >
                              {renderChatText(
                                stripAppendedLinks(
                                  turn.text,
                                  Boolean(turn.response && turn.response.items.length > 0)
                                ),
                                isUser
                              )}
                              {turn.response && badge && (
                                <div className="mt-2.5 flex flex-wrap items-center gap-2 text-[11px]">
                                  <span
                                    className={`inline-flex h-6 items-center rounded-full px-2.5 font-medium ${
                                      badge.tone === "emerald"
                                        ? "bg-white text-brand-deep ring-1 ring-ink-100"
                                        : badge.tone === "amber"
                                          ? "bg-coral-soft text-ink-800"
                                          : "bg-ink-100 text-ink-700"
                                    }`}
                                  >
                                    {badge.label}
                                  </span>
                                  {turn.response.has_location && turn.response.candidates_count > 0 && (
                                    <span className="num text-ink-500">
                                      {turn.response.candidates_count} kandidat dicek
                                    </span>
                                  )}
                                </div>
                              )}
                            </div>
                          )}

                          {time && (
                            <p className="num px-1 text-[11px] text-ink-500">
                              {isUser ? "Kamu" : "Asupin"} · {time}
                            </p>
                          )}

                          {!isCrisis && turn.response && turn.response.items.length > 0 && (
                            <div className="mt-1 grid w-full max-w-5xl grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
                              {turn.response.items.map((item) => {
                                const hasGrab = Boolean(item.grab_merchant_id);
                                const sameName =
                                  item.menu_name.trim().toLowerCase() ===
                                  item.vendor_name.trim().toLowerCase();
                                const restaurantFirst = (!hasGrab && item.is_estimate) || sameName;
                                const catLabel =
                                  item.category || VENDOR_TYPE_LABELS[item.vendor_type] || item.vendor_type;
                                return (
                                  <div
                                    key={item.menu_id}
                                    className="flex flex-col gap-3 rounded-3xl bg-surface p-3 shadow-card ring-1 ring-ink-100"
                                  >
                                    <PlaceCoverCard
                                      src={item.photo_url}
                                      name={item.vendor_name}
                                      category={catLabel}
                                      rating={item.rating}
                                      reviewsCount={item.reviews_count}
                                      isOpen={item.is_open_now}
                                      distanceLabel={formatDistance(item.distance_m)}
                                      lat={item.lat}
                                      lng={item.lng}
                                      heightClass="h-28"
                                    />
                                    <div className="flex-1 space-y-2 px-1">
                                      <div className="flex items-start justify-between gap-2">
                                        <div className="min-w-0">
                                          <p className="text-sm font-semibold leading-snug text-ink-950">
                                            {restaurantFirst ? item.vendor_name : item.menu_name}
                                          </p>
                                          <p className="mt-0.5 text-[12px] text-ink-500">
                                            {restaurantFirst
                                              ? `${catLabel} · ${formatDistance(item.distance_m)}`
                                              : `${item.vendor_name} · ${catLabel} · ${formatDistance(item.distance_m)}`}
                                          </p>
                                          {item.is_estimate && !hasGrab && !sameName && (
                                            <p className="mt-0.5 text-[12px] text-ink-500">
                                              Perkiraan porsi: {item.menu_name}
                                            </p>
                                          )}
                                        </div>
                                        <div className="shrink-0 text-right">
                                          <span className="num text-sm font-medium text-brand">
                                            {item.is_estimate && !hasGrab ? "~" : ""}
                                            {formatRupiah(item.price_idr)}
                                          </span>
                                          {item.price_range && (
                                            <p className="text-[11px] text-ink-500">{item.price_range}</p>
                                          )}
                                        </div>
                                      </div>

                                      <div className="flex flex-wrap gap-1">
                                        <MedicalSafeBadge safe={item.medical_safe} compact />
                                        {item.is_estimate && !hasGrab && <EstimateBadge compact />}
                                        <DataSourceBadge source={item.data_source} hasGrab={hasGrab} compact />
                                        <span className="num inline-flex h-6 items-center rounded-full bg-ink-50 px-2.5 text-[11px] font-medium text-ink-700">
                                          {Math.round(item.nutrition.calories)} kkal ·{" "}
                                          {item.nutrition.protein_g.toFixed(1)}g P
                                        </span>
                                      </div>

                                      {item.reason && (
                                        <p className="text-[13px] leading-relaxed text-ink-600">{item.reason}</p>
                                      )}

                                      <MedicalWarningsList warnings={item.medical_warnings} />
                                    </div>

                                    <div className="flex items-center gap-2 px-1 pb-1">
                                      <Button
                                        size="sm"
                                        className="flex-1"
                                        onClick={() =>
                                          setLogMenu({
                                            menu_id: item.menu_id,
                                            name: item.menu_name,
                                            vendor_name: item.vendor_name,
                                            price_idr: item.price_idr,
                                            nutrition: item.nutrition,
                                          })
                                        }
                                      >
                                        <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                                        Catat
                                      </Button>
                                      <Button
                                        variant="secondary"
                                        size="sm"
                                        onClick={() => openVendorMenu(item.vendor_id)}
                                      >
                                        Menu
                                      </Button>
                                      <a
                                        href={getMapsUrl(item.lat, item.lng, item.vendor_name, item.maps_url)}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        title="Buka di Google Maps"
                                        className={buttonClass("secondary", "sm")}
                                      >
                                        Maps
                                        <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                                      </a>
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          )}

                          {/* Context-aware quick replies on the latest assistant message */}
                          {!isUser &&
                            idx === chatTurns.length - 1 &&
                            !chatLoading &&
                            turn.response?.suggested_replies &&
                            !turn.response.crisis &&
                            turn.response.suggested_replies.length > 0 && (
                              <div className="flex max-w-2xl flex-wrap gap-2 pt-1">
                                {turn.response.suggested_replies.map((label) => (
                                  <button
                                    key={label}
                                    type="button"
                                    onClick={() => handleSuggestedReply(label)}
                                    className={REPLY_CHIP}
                                  >
                                    <Sparkles className="h-3.5 w-3.5 text-brand" aria-hidden="true" />
                                    {label}
                                  </button>
                                ))}
                              </div>
                            )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {chatLoading && (
                <div className="mt-5 flex gap-2.5" role="status">
                  {AVATAR}
                  <div className="inline-flex items-center gap-2.5 rounded-3xl rounded-tl-lg bg-ink-50 px-4 py-3">
                    <span className="flex items-center gap-1" aria-hidden="true">
                      {[0, 150, 300].map((d) => (
                        <span
                          key={d}
                          className="h-1.5 w-1.5 animate-bounce rounded-full bg-ink-400 motion-reduce:animate-none"
                          style={{ animationDelay: `${d}ms` }}
                        />
                      ))}
                    </span>
                    <span className="text-[12px] text-ink-500">Asisten sedang mengetik...</span>
                  </div>
                </div>
              )}

              {chatError && (
                <div className="mt-5 flex items-start gap-2.5 rounded-2xl bg-coral-soft px-4 py-3 text-[13px] leading-relaxed text-ink-800">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-coral" aria-hidden="true" />
                  <span>{chatError}</span>
                </div>
              )}
            </div>

            {/* Composer */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                sendChat();
              }}
              className="border-t border-ink-100 px-3 py-3 sm:px-6 sm:py-4"
            >
              <div className="flex items-center gap-1 rounded-full bg-ink-50 p-1.5 ring-1 ring-transparent transition-[background-color,box-shadow] focus-within:bg-white focus-within:ring-2 focus-within:ring-brand">
                <button
                  type="button"
                  onClick={() => setBreatheOpen(true)}
                  aria-label="Latihan napas 1 menit"
                  title="Latihan napas 1 menit"
                  className={`press flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-ink-600 transition-colors hover:bg-white hover:text-ink-900 cursor-pointer ${FOCUS}`}
                >
                  <Wind className="h-[18px] w-[18px]" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => setTab("scan")}
                  aria-label="Scan foto makanan"
                  title="Scan foto makanan"
                  className={`press hidden h-10 w-10 shrink-0 items-center justify-center rounded-full text-ink-600 transition-colors hover:bg-white hover:text-ink-900 cursor-pointer sm:flex ${FOCUS}`}
                >
                  <ScanLine className="h-[18px] w-[18px]" aria-hidden="true" />
                </button>
                <textarea
                  rows={1}
                  maxLength={1500}
                  value={chatInput}
                  aria-label="Pesan untuk Asisten Asupin"
                  onChange={(e) => setChatInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      if (!chatLoading && chatInput.trim()) {
                        sendChat();
                      }
                    }
                  }}
                  placeholder="Curhat, konsultasi gizi, atau cari makan terdekat..."
                  className="max-h-32 min-w-0 flex-1 resize-none bg-transparent px-2 py-2.5 text-sm leading-5 text-ink-950 placeholder:text-ink-500 focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={chatLoading || !chatInput.trim()}
                  aria-label="Kirim pesan"
                  title="Kirim"
                  className={`press flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-forest text-white shadow-[0_8px_20px_-10px_rgba(15,42,29,0.6)] transition-colors hover:bg-forest-2 cursor-pointer disabled:cursor-not-allowed disabled:opacity-40 ${FOCUS}`}
                >
                  {chatLoading ? (
                    <Loader2 className="h-[18px] w-[18px] animate-spin motion-reduce:animate-none" aria-hidden="true" />
                  ) : (
                    <Send className="h-[18px] w-[18px]" aria-hidden="true" />
                  )}
                </button>
              </div>
              <p className="mt-2 hidden px-4 text-[11px] text-ink-500 sm:block">
                Enter untuk kirim · Shift+Enter untuk baris baru
              </p>
            </form>
          </section>
        )}

        {/* TAB 2: FOOD TEXT */}
        {tab === "text" && (
          <div className="grid items-start gap-5 xl:grid-cols-2">
            <Card as="div" className="anim-rise">
              <form onSubmit={handleAnalyzeText}>
                <CardHeader
                  title="Catat dari teks"
                  description="Asupin menghitung gizinya dan mengecek kecocokan dengan kondisimu."
                  action={
                    <span
                      className="flex h-10 w-10 items-center justify-center rounded-full bg-brand-soft text-brand"
                      aria-hidden="true"
                    >
                      <FileText className="h-[18px] w-[18px]" />
                    </span>
                  }
                />
                <label htmlFor="food-text" className="mb-1.5 block pl-1 text-[12px] font-medium text-ink-600">
                  Tulis makanan yang baru kamu makan
                </label>
                <textarea
                  id="food-text"
                  rows={4}
                  required
                  value={foodText}
                  onChange={(e) => setFoodText(e.target.value)}
                  placeholder='Contoh: "1 piring nasi goreng pakai telur ceplok, sambal, dan es teh manis"'
                  className="w-full resize-none rounded-2xl bg-ink-50 px-4 py-3 text-sm leading-relaxed text-ink-950 ring-1 ring-transparent transition placeholder:text-ink-500 hover:ring-ink-200 focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand"
                />
                <div className="mt-4 flex justify-end">
                  <Button type="submit" disabled={textLoading || !foodText.trim()} className="w-full sm:w-auto">
                    {textLoading ? (
                      <Loader2 className="h-4 w-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />
                    ) : (
                      <Sparkles className="h-4 w-4" aria-hidden="true" />
                    )}
                    Urai Gizi & Cek Medis
                  </Button>
                </div>
              </form>
            </Card>

            <div className="space-y-5">
              {textError && (
                <div className="flex items-start gap-2.5 rounded-3xl bg-coral-soft px-5 py-4 text-sm leading-relaxed text-ink-800">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-coral" aria-hidden="true" />
                  <span>{textError}</span>
                </div>
              )}

              {textResult ? (
                <Card className="anim-rise">
                  <CardHeader title="Hasil uraian" description="Cek dulu porsinya sebelum disimpan." />
                  <p className="flex items-start gap-2 rounded-2xl bg-amber-50 px-3.5 py-2.5 text-[13px] leading-relaxed text-amber-950 ring-1 ring-amber-200/80">
                    <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
                    {textResult.notice}
                  </p>

                  <ul className="mt-4 space-y-2.5">
                    {textResult.items.map((it, idx) => (
                      <li key={idx} className="space-y-2 rounded-2xl bg-ink-50 p-3.5">
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-ink-950">
                              {it.name}{" "}
                              <span className="num font-normal text-ink-500">({it.grams} g)</span>
                            </p>
                            <p className="num mt-0.5 text-[12px] text-ink-600">
                              {Math.round(it.nutrition.calories)} kkal · P{" "}
                              {it.nutrition.protein_g.toFixed(1)}g · K{" "}
                              {it.nutrition.carbs_g.toFixed(1)}g · L{" "}
                              {it.nutrition.fat_g.toFixed(1)}g
                            </p>
                          </div>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span
                              className={`inline-flex h-6 items-center rounded-full px-2.5 text-[11px] font-medium ${
                                it.source === "database"
                                  ? "bg-brand-soft text-brand-deep"
                                  : "bg-lime-soft text-ink-800 ring-1 ring-lime-deep/40"
                              }`}
                            >
                              {it.source === "database" ? "Database TKPI" : "Estimasi AI"}
                            </span>
                            <MedicalSafeBadge safe={it.medical_safe} compact />
                          </div>
                        </div>
                        <MedicalWarningsList warnings={it.medical_warnings} />
                      </li>
                    ))}
                  </ul>

                  <div className="tint-mint mt-4 rounded-2xl p-4">
                    <p className="text-[12px] font-medium text-ink-600">Total estimasi gizi</p>
                    <p className="num mt-0.5 flex items-baseline gap-1.5 text-[32px] font-medium leading-tight tracking-[-0.03em] text-ink-950">
                      {Math.round(textResult.total_nutrition.calories)}
                      <span className="text-[13px] font-normal tracking-normal text-ink-500">kkal</span>
                    </p>
                    <p className="num mt-1 text-[12px] text-ink-600">
                      P {textResult.total_nutrition.protein_g.toFixed(1)}g · K{" "}
                      {textResult.total_nutrition.carbs_g.toFixed(1)}g · L{" "}
                      {textResult.total_nutrition.fat_g.toFixed(1)}g
                    </p>
                    <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:items-center">
                      <label className="flex items-center gap-2 text-[12px] font-medium text-ink-600">
                        Harga Rp
                        <input
                          type="number"
                          min={0}
                          step={500}
                          value={textPrice}
                          onChange={(e) => setTextPrice(e.target.value)}
                          placeholder="Harga (Rp)"
                          className={`${NUM_INPUT} w-32 flex-1 sm:flex-none`}
                        />
                      </label>
                      <Button
                        disabled={savingTextLog}
                        onClick={handleConfirmFoodText}
                        className="sm:ml-auto"
                      >
                        {savingTextLog ? (
                          <Loader2 className="h-4 w-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />
                        ) : (
                          <Check className="h-4 w-4" aria-hidden="true" />
                        )}
                        Konfirmasi & Catat
                      </Button>
                    </div>
                  </div>

                  <div className="mt-4">
                    <MedicalDisclaimer text={textResult.disclaimer} />
                  </div>
                </Card>
              ) : (
                !textError && (
                  <div className="hatch hidden flex-col items-center justify-center rounded-3xl px-6 py-14 text-center xl:flex">
                    <span className="flex h-12 w-12 items-center justify-center rounded-full bg-white text-ink-500 shadow-card">
                      <Sparkles className="h-5 w-5" aria-hidden="true" />
                    </span>
                    <p className="mt-3 max-w-xs text-sm text-ink-600">
                      Hasil uraian gizi dan cek medis akan muncul di sini.
                    </p>
                  </div>
                )
              )}
            </div>
          </div>
        )}

        {/* TAB 3: QUICK FOOD SCAN */}
        {tab === "scan" && (
          <div className="grid items-start gap-5 xl:grid-cols-2">
            <Card as="div" className="anim-rise">
              <form onSubmit={handleUploadScan}>
                <CardHeader
                  title="Upload Foto Makanan (JPEG/PNG/WebP, maks 5 MB)"
                  description="Metadata EXIF/GPS otomatis dihapus server demi privasi. Porsi 2D adalah estimasi dan wajib dikonfirmasi sebelum disimpan."
                />

                <label className="group flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-ink-200 bg-ink-50 px-6 py-10 text-center transition-colors hover:border-brand hover:bg-mint-soft focus-within:border-brand focus-within:bg-mint-soft">
                  <span className="flex h-14 w-14 items-center justify-center rounded-full bg-white text-brand shadow-card transition-transform group-hover:-translate-y-0.5 motion-reduce:group-hover:translate-y-0">
                    <Upload className="h-6 w-6" aria-hidden="true" />
                  </span>
                  <span className="mt-3 break-all text-sm font-semibold text-ink-950">
                    {scanFile ? scanFile.name : "Pilih foto makanan dari galeri"}
                  </span>
                  <span className="mt-1 text-[12px] text-ink-500">
                    Maksimal 5 MB · Format JPG, PNG, atau WebP
                  </span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    className="sr-only"
                    onChange={(e) => setScanFile(e.target.files?.[0] || null)}
                  />
                </label>

                <div className="mt-4 flex justify-end">
                  <Button type="submit" disabled={!scanFile || scanLoading} className="w-full sm:w-auto">
                    {scanLoading ? (
                      <Loader2 className="h-4 w-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />
                    ) : (
                      <Camera className="h-4 w-4" aria-hidden="true" />
                    )}
                    Pindai Foto
                  </Button>
                </div>
              </form>
            </Card>

            <div className="space-y-5">
              {scanError && (
                <div className="flex items-start gap-2.5 rounded-3xl bg-coral-soft px-5 py-4 text-sm leading-relaxed text-ink-800">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-coral" aria-hidden="true" />
                  <span>{scanError}</span>
                </div>
              )}

              {scanResult ? (
                (() => {
                  const keptItems = scanResult.items.filter(
                    (it) => !removedScanIds.includes(it.item_id)
                  );
                  const totalKcal = keptItems.reduce((sum, it) => {
                    const grams = scanGrams[it.item_id] ?? it.estimated_grams;
                    const scale = it.estimated_grams > 0 ? grams / it.estimated_grams : 1;
                    return sum + it.nutrition.calories * scale;
                  }, 0);
                  const totalProtein = keptItems.reduce((sum, it) => {
                    const grams = scanGrams[it.item_id] ?? it.estimated_grams;
                    const scale = it.estimated_grams > 0 ? grams / it.estimated_grams : 1;
                    return sum + it.nutrition.protein_g * scale;
                  }, 0);
                  return (
                    <Card className="anim-rise">
                      <CardHeader title="Hasil scan" description="Sesuaikan gram tiap item, lalu simpan." />
                      <p className="flex items-start gap-2 rounded-2xl bg-amber-50 px-3.5 py-2.5 text-[13px] leading-relaxed text-amber-950 ring-1 ring-amber-200/80">
                        <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
                        {scanResult.limitations}
                      </p>

                      {keptItems.length === 0 ? (
                        <div className="hatch mt-4 rounded-2xl px-5 py-8 text-center">
                          <p className="text-sm font-semibold text-ink-950">Tidak ada item makanan terpilih</p>
                          <p className="mt-1 text-[13px] text-ink-600">
                            Coba foto lebih jelas atau gunakan tab Catat dari Teks.
                          </p>
                        </div>
                      ) : (
                        <ul className="mt-4 space-y-2.5">
                          {keptItems.map((it) => {
                            const grams = scanGrams[it.item_id] ?? it.estimated_grams;
                            const scale = it.estimated_grams > 0 ? grams / it.estimated_grams : 1;
                            return (
                              <li key={it.item_id} className="rounded-2xl bg-ink-50 p-3.5">
                                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                                <div className="min-w-0">
                                  <p className="text-sm font-semibold text-ink-950">
                                    {it.name}{" "}
                                    <span className="num text-[12px] font-normal text-ink-500">
                                      {it.label ? `(porsi ${it.portion} · yakin ${Math.round(it.confidence * 100)}%)` : "(pilihanmu)"}
                                    </span>
                                  </p>
                                  <p className="num mt-0.5 text-[12px] text-ink-600">
                                    {Math.round(it.nutrition.calories * scale)} kkal · P{" "}
                                    {(it.nutrition.protein_g * scale).toFixed(1)}g
                                  </p>
                                </div>
                                <div className="flex items-center gap-2">
                                  <label className="flex items-center gap-2 text-[12px] font-medium text-ink-600">
                                    Gram
                                    <input
                                      type="number"
                                      min={5}
                                      max={2000}
                                      step={5}
                                      value={grams}
                                      onChange={(e) =>
                                        setScanGrams((prev) => ({
                                          ...prev,
                                          [it.item_id]: Number(e.target.value) || 0,
                                        }))
                                      }
                                      className={`${NUM_INPUT} w-24`}
                                    />
                                  </label>
                                  <IconButton
                                    label="Hapus item ini"
                                    onClick={() => setRemovedScanIds((prev) => [...prev, it.item_id])}
                                    className="hover:bg-coral-soft hover:text-coral"
                                  >
                                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                                  </IconButton>
                                </div>
                                </div>
                                {it.medical_warnings.length > 0 && (
                                  <p className="mt-2 flex items-start gap-1.5 text-[12px] leading-relaxed text-[color-mix(in_oklab,var(--coral),black_38%)]">
                                    <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                                    {it.medical_warnings[0].message}
                                  </p>
                                )}
                                <div className="mt-2">
                                  <ScanCorrection
                                    alternatives={it.alternatives ?? []}
                                    onPick={(choice) => swapScanItem(it.item_id, choice)}
                                  />
                                </div>
                              </li>
                            );
                          })}
                        </ul>
                      )}

                      <div className="tint-mint mt-4 rounded-2xl p-4">
                        <p className="text-[12px] font-medium text-ink-600">Total</p>
                        <p className="num mt-0.5 flex flex-wrap items-baseline gap-x-3 gap-y-1 text-[32px] font-medium leading-tight tracking-[-0.03em] text-ink-950">
                          <span>
                            {Math.round(totalKcal)}
                            <span className="ml-1.5 text-[13px] font-normal tracking-normal text-ink-500">kkal</span>
                          </span>
                          <span className="text-[15px] tracking-normal text-ink-700">
                            P {totalProtein.toFixed(1)}g
                          </span>
                        </p>
                        <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:items-center">
                          <label className="flex items-center gap-2 text-[12px] font-medium text-ink-600">
                            Harga Rp
                            <input
                              type="number"
                              min={0}
                              step={500}
                              value={scanPrice}
                              onChange={(e) => setScanPrice(e.target.value)}
                              className={`${NUM_INPUT} w-32 flex-1 sm:flex-none`}
                            />
                          </label>
                          <Button
                            disabled={confirmingScan || keptItems.length === 0}
                            onClick={handleConfirmScan}
                            className="sm:ml-auto"
                          >
                            {confirmingScan ? (
                              <Loader2 className="h-4 w-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />
                            ) : (
                              <Check className="h-4 w-4" aria-hidden="true" />
                            )}
                            Konfirmasi & Simpan ke Tracker
                          </Button>
                        </div>
                      </div>

                      <div className="mt-4">
                        <MedicalDisclaimer text={scanResult.disclaimer} />
                      </div>
                    </Card>
                  );
                })()
              ) : (
                !scanError && (
                  <div className="hatch hidden flex-col items-center justify-center rounded-3xl px-6 py-14 text-center xl:flex">
                    <span className="flex h-12 w-12 items-center justify-center rounded-full bg-white text-ink-500 shadow-card">
                      <ScanLine className="h-5 w-5" aria-hidden="true" />
                    </span>
                    <p className="mt-3 max-w-xs text-sm text-ink-600">
                      Hasil scan muncul di sini. Kamu bisa ubah gram tiap item sebelum menyimpan.
                    </p>
                  </div>
                )
              )}
            </div>
          </div>
        )}
      </div>

      {vendorModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5">
          <div
            className="fixed inset-0 bg-ink-950/40 backdrop-blur-[2px]"
            aria-hidden="true"
            onClick={() => setVendorModalOpen(false)}
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-label={activeVendorDetail?.name || "Menu Tempat Makan"}
            className="anim-rise relative max-h-[85vh] w-full max-w-xl overflow-y-auto rounded-3xl bg-surface shadow-float"
          >
            <div className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-ink-100 bg-white/95 px-5 py-3.5 backdrop-blur">
              <h2 className="truncate text-[17px] font-semibold tracking-[-0.01em] text-ink-950">
                {activeVendorDetail?.name || "Menu Tempat Makan"}
              </h2>
              <IconButton label="Tutup" onClick={() => setVendorModalOpen(false)}>
                <X className="h-4 w-4" aria-hidden="true" />
              </IconButton>
            </div>
            <div className="space-y-3 p-5">
              {vendorDetailLoading ? (
                <div className="space-y-2.5" aria-label="Memuat menu lengkap">
                  {[0, 1, 2].map((i) => (
                    <div key={i} className="skeleton h-[72px] rounded-2xl!" />
                  ))}
                  <p className="sr-only">Memuat menu lengkap...</p>
                </div>
              ) : activeVendorDetail?.grab_menu &&
                activeVendorDetail.grab_menu.categories.length > 0 ? (
                <div className="space-y-2.5">
                  <p className="text-[12px] font-medium text-ink-500">
                    Menu & harga asli GrabFood ({activeVendorDetail.grab_menu.item_count} item)
                  </p>
                  {activeVendorDetail.grab_menu.categories
                    .flatMap((c) => c.items)
                    .filter((d) => d.available)
                    .slice(0, 20)
                    .map((dish) => (
                      <div
                        key={dish.id}
                        className="flex items-start gap-3 rounded-2xl bg-surface p-3 ring-1 ring-ink-100"
                      >
                        {dish.photo_url && (
                          <PlaceImage
                            src={dish.photo_url}
                            alt={dish.name}
                            className="h-16 w-16 shrink-0 rounded-2xl object-cover"
                          />
                        )}
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex items-start justify-between gap-2">
                            <p className="text-[13px] font-semibold leading-snug text-ink-950">{dish.name}</p>
                            <span className="num shrink-0 text-[13px] font-medium text-brand">
                              {dish.discounted_price_display || dish.price_display}
                            </span>
                          </div>
                          {dish.description && (
                            <p className="line-clamp-2 text-[12px] text-ink-500">{dish.description}</p>
                          )}
                          <Button
                            size="sm"
                            className="mt-1"
                            onClick={() => {
                              setVendorModalOpen(false);
                              setLogMenu({
                                name: dish.name,
                                vendor_name: activeVendorDetail.name,
                                price_idr: dish.discounted_price_idr ?? dish.price_idr,
                                nutrition: {
                                  calories: 450,
                                  protein_g: 20,
                                  carbs_g: 55,
                                  fat_g: 15,
                                },
                              });
                            }}
                          >
                            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                            Catat
                          </Button>
                        </div>
                      </div>
                    ))}
                </div>
              ) : activeVendorDetail ? (
                <div className="space-y-2.5">
                  {activeVendorDetail.menus.map((m) => (
                    <div
                      key={m.menu_id}
                      className="flex items-center justify-between gap-3 rounded-2xl bg-surface p-3 ring-1 ring-ink-100"
                    >
                      <div className="min-w-0">
                        <p className="text-[13px] font-semibold text-ink-950">{m.name}</p>
                        <p className="num text-[12px] text-ink-500">
                          {Math.round(m.nutrition.calories)} kkal · P{" "}
                          {m.nutrition.protein_g.toFixed(1)}g
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        <span className="num text-[13px] font-medium text-brand">
                          {formatRupiah(m.price_idr)}
                        </span>
                        <Button
                          size="sm"
                          onClick={() => {
                            setVendorModalOpen(false);
                            setLogMenu({
                              menu_id: m.menu_id,
                              name: m.name,
                              vendor_name: activeVendorDetail.name,
                              price_idr: m.price_idr,
                              nutrition: m.nutrition,
                            });
                          }}
                        >
                          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                          Catat
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              ) : null}
            </div>
          </div>
        </div>
      )}

      {breatheOpen && <BreathingModal onClose={() => setBreatheOpen(false)} />}

      <LogMenuModal menu={logMenu} onClose={() => setLogMenu(null)} />
    </AppShell>
  );
}

export default function AsistenPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-canvas">
          <Loader2 className="h-6 w-6 animate-spin text-brand motion-reduce:animate-none" />
        </div>
      }
    >
      <AsistenContent />
    </Suspense>
  );
}
