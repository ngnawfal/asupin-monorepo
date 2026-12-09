"use client";

import React, { Suspense, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  AlertCircle,
  Bot,
  Brain,
  Camera,
  Check,
  ExternalLink,
  FileText,
  Loader2,
  Plus,
  Send,
  Sparkles,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { useApp } from "@/components/providers/AppProvider";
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
import { api, ApiError } from "@/lib/api";
import {
  formatDistance,
  formatRupiah,
  getMapsUrl,
  VENDOR_TYPE_LABELS,
} from "@/lib/format";
import type {
  AiChatResponse,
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
              ? "text-emerald-100 hover:text-white"
              : "text-[#1b7a56] hover:text-[#146345]"
          }`}
        >
          {part}
        </a>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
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
  const [tab, setTab] = useState<"chat" | "text" | "scan">(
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
    setChatTurns((prev) => [...prev, { role: "user", text: msg }]);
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
        { role: "assistant", text: res.reply, response: res },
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

  return (
    <AppShell
      title="Asisten AI Asupin"
      subtitle="Teman ngobrol, tempat curhat, konsultan gizi harian, dan pencari makan terdekat yang makin mengenalmu."
    >
      <div className="space-y-5">
        {/* Tabs */}
        <div className="bg-white rounded-2xl border border-emerald-100 p-2 inline-flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setTab("chat")}
            className={`px-4 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
              tab === "chat"
                ? "bg-[#1b7a56] text-white"
                : "text-emerald-900 hover:bg-emerald-50"
            }`}
          >
            <Bot className="h-4 w-4" />
            Chat & Konsultasi
          </button>
          <button
            type="button"
            onClick={() => setTab("text")}
            className={`px-4 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
              tab === "text"
                ? "bg-[#1b7a56] text-white"
                : "text-emerald-900 hover:bg-emerald-50"
            }`}
          >
            <FileText className="h-4 w-4" />
            Catat dari Teks
          </button>
          <button
            type="button"
            onClick={() => setTab("scan")}
            className={`px-4 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
              tab === "scan"
                ? "bg-[#1b7a56] text-white"
                : "text-emerald-900 hover:bg-emerald-50"
            }`}
          >
            <Camera className="h-4 w-4" />
            Quick Food Scan
          </button>
        </div>

        {/* TAB 1: CHAT */}
        {tab === "chat" && (
          <div className="bg-white rounded-2xl border border-emerald-100 shadow-xs overflow-hidden flex flex-col">
            <div className="p-4 sm:p-5 border-b border-emerald-100 bg-emerald-50/40 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-xs text-emerald-900">
                <Sparkles className="h-4 w-4 text-[#1b7a56] shrink-0" />
                <span>
                  Bisa buat curhat, konsultasi gizi/pola makan, atau cari tempat
                  makan terdekat (maks 30/jam).
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <button
                  type="button"
                  onClick={() => setShowMemory((v) => !v)}
                  className={`px-2.5 py-1.5 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                    showMemory
                      ? "border-[#1b7a56] bg-emerald-100 text-emerald-950"
                      : "border-emerald-200 bg-white hover:bg-emerald-50 text-emerald-800"
                  }`}
                >
                  <Brain className="h-3.5 w-3.5 text-[#1b7a56]" />
                  {memory && memory.turn_count > 0
                    ? `Mengenalmu · ${memory.turn_count} obrolan`
                    : "Memori AI"}
                </button>
                <span className="font-semibold text-emerald-800">
                  Budget (Rp):
                </span>
                <input
                  type="number"
                  min={3000}
                  step={1000}
                  value={chatBudget}
                  onChange={(e) => setChatBudget(e.target.value)}
                  className="w-28 rounded-lg border border-emerald-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-emerald-950"
                />
                {chatTurns.length > 0 && (
                  <button
                    type="button"
                    disabled={clearingHistory}
                    onClick={handleClearHistory}
                    className="px-2.5 py-1.5 rounded-lg border border-red-200 bg-white hover:bg-red-50 text-red-700 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Reset Chat
                  </button>
                )}
              </div>
            </div>

            {showMemory && (
              <div className="px-4 sm:px-5 py-3.5 border-b border-emerald-100 bg-white text-xs space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 font-bold text-emerald-950">
                    <Brain className="h-4 w-4 text-[#1b7a56]" />
                    <span>Yang Asupin AI pelajari tentangmu</span>
                  </div>
                  <div className="flex items-center gap-2">
                    {memory && memory.turn_count > 0 && (
                      <button
                        type="button"
                        disabled={clearingMemory}
                        onClick={handleClearMemory}
                        className="px-2 py-1 rounded-md border border-red-200 text-red-700 hover:bg-red-50 font-semibold cursor-pointer disabled:opacity-50"
                      >
                        {clearingMemory ? "Mereset..." : "Reset Memori"}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setShowMemory(false)}
                      className="p-1 rounded-md text-emerald-700 hover:bg-emerald-50 cursor-pointer"
                      aria-label="Tutup panel memori"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
                {!memory ||
                (memory.turn_count === 0 &&
                  !memory.summary &&
                  !memory.personality_notes &&
                  memory.food_preferences.length === 0) ? (
                  <p className="text-emerald-800/80">
                    Belum ada catatan karakter. Makin sering kamu ngobrol atau
                    curhat, Asupin AI akan otomatis mengingat gaya bicaramu,
                    selera makan, kebiasaan, dan hal-hal penting tentangmu.
                  </p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-emerald-900">
                    {memory.summary && (
                      <div className="sm:col-span-2 rounded-xl bg-emerald-50/70 border border-emerald-100 px-3 py-2">
                        <span className="font-semibold text-emerald-950">
                          Ringkasan:{" "}
                        </span>
                        {memory.summary}
                      </div>
                    )}
                    {memory.preferred_name && (
                      <div>
                        <span className="font-semibold text-emerald-800">
                          Panggilan:{" "}
                        </span>
                        {memory.preferred_name}
                      </div>
                    )}
                    {memory.communication_tone && (
                      <div>
                        <span className="font-semibold text-emerald-800">
                          Gaya bicara:{" "}
                        </span>
                        {memory.communication_tone}
                      </div>
                    )}
                    {memory.personality_notes && (
                      <div className="sm:col-span-2">
                        <span className="font-semibold text-emerald-800">
                          Karakter:{" "}
                        </span>
                        {memory.personality_notes}
                      </div>
                    )}
                    {memory.emotional_context && (
                      <div className="sm:col-span-2">
                        <span className="font-semibold text-emerald-800">
                          Suasana hati terbaru:{" "}
                        </span>
                        {memory.emotional_context}
                      </div>
                    )}
                    {memory.food_preferences.length > 0 && (
                      <div>
                        <span className="font-semibold text-emerald-800">
                          Disukai:{" "}
                        </span>
                        {memory.food_preferences.join(", ")}
                      </div>
                    )}
                    {memory.food_dislikes.length > 0 && (
                      <div>
                        <span className="font-semibold text-emerald-800">
                          Dihindari:{" "}
                        </span>
                        {memory.food_dislikes.join(", ")}
                      </div>
                    )}
                    {memory.lifestyle_notes.length > 0 && (
                      <div className="sm:col-span-2">
                        <span className="font-semibold text-emerald-800">
                          Kebiasaan & rutinitas:{" "}
                        </span>
                        {memory.lifestyle_notes.join(" · ")}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            <div
              ref={chatScrollRef}
              className="p-5 min-h-[340px] max-h-[540px] overflow-y-auto space-y-4 bg-[#f9fdfb]"
            >
              {historyLoading && chatTurns.length === 0 ? (
                <div className="py-12 flex flex-col items-center gap-2 text-emerald-800">
                  <Loader2 className="h-6 w-6 animate-spin text-[#1b7a56]" />
                  <p className="text-xs">Memuat riwayat chat...</p>
                </div>
              ) : chatTurns.length === 0 ? (
                <div className="py-10 text-center space-y-4">
                  <div className="h-12 w-12 rounded-2xl bg-emerald-100 text-[#1b7a56] flex items-center justify-center mx-auto">
                    <Bot className="h-6 w-6" />
                  </div>
                  <div>
                    <p className="font-bold text-emerald-950">
                      Halo! Mau curhat, konsultasi, atau cari makan?
                    </p>
                    <p className="text-xs text-emerald-700 mt-1 max-w-md mx-auto">
                      Cerita apa aja — mulai dari hari yang capek, pola makan &
                      asupan hari ini, sampai cari tempat makan dekat sini.
                      Makin sering ngobrol, Asupin makin kenal karaktermu.
                    </p>
                  </div>
                  <div className="flex flex-wrap justify-center gap-2 max-w-xl mx-auto">
                    {QUICK_PROMPTS.map((qp) => (
                      <button
                        key={qp}
                        type="button"
                        onClick={() => sendChat(qp)}
                        className="px-3.5 py-2 rounded-full bg-white border border-emerald-200 hover:border-[#1b7a56] hover:bg-emerald-50 text-xs text-emerald-900 font-medium transition-colors cursor-pointer"
                      >
                        “{qp}”
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                chatTurns.map((turn, idx) => (
                  <div
                    key={idx}
                    className={`flex flex-col ${
                      turn.role === "user" ? "items-end" : "items-start"
                    } space-y-2`}
                  >
                    {turn.role === "assistant" && turn.response?.crisis ? (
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
                    <>
                    <div
                      className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-relaxed whitespace-pre-line ${
                        turn.role === "user"
                          ? "bg-[#1b7a56] text-white rounded-br-sm"
                          : "bg-white border border-emerald-100 text-emerald-950 rounded-bl-sm shadow-xs"
                      }`}
                    >
                      {renderChatText(
                        stripAppendedLinks(
                          turn.text,
                          Boolean(
                            turn.response && turn.response.items.length > 0
                          )
                        ),
                        turn.role === "user"
                      )}
                      {turn.response && (() => {
                        const badge = getChatBadgeLabel(turn.response);
                        if (!badge) return null;
                        const toneClass =
                          badge.tone === "emerald"
                            ? "bg-emerald-50 text-emerald-700"
                            : badge.tone === "amber"
                              ? "bg-amber-50 text-amber-800 border border-amber-200/80"
                              : "bg-slate-100 text-slate-700";
                        return (
                          <div className="mt-2 flex flex-wrap items-center gap-2 text-[10px]">
                            <span
                              className={`px-2 py-0.5 rounded-full font-semibold ${toneClass}`}
                            >
                              {badge.label}
                            </span>
                            {turn.response.has_location &&
                              turn.response.candidates_count > 0 && (
                                <span className="text-emerald-700/75">
                                  {turn.response.candidates_count} kandidat dicek
                                </span>
                              )}
                          </div>
                        );
                      })()}
                    </div>

                    {turn.response && turn.response.items.length > 0 && (
                      <div className="w-full max-w-2xl grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {turn.response.items.map((item) => {
                          const hasGrab = Boolean(item.grab_merchant_id);
                          const sameName =
                            item.menu_name.trim().toLowerCase() ===
                            item.vendor_name.trim().toLowerCase();
                          const restaurantFirst =
                            (!hasGrab && item.is_estimate) || sameName;
                          const catLabel =
                            item.category ||
                            VENDOR_TYPE_LABELS[item.vendor_type] ||
                            item.vendor_type;
                          return (
                            <div
                              key={item.menu_id}
                              className="bg-white rounded-2xl border border-emerald-100 p-3.5 space-y-2.5 shadow-xs flex flex-col justify-between"
                            >
                              <div className="space-y-2">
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
                                  heightClass="h-32"
                                />
                                <div className="flex items-start justify-between gap-2">
                                  <div className="min-w-0">
                                    <p className="font-bold text-sm text-emerald-950 leading-snug">
                                      {restaurantFirst
                                        ? item.vendor_name
                                        : item.menu_name}
                                    </p>
                                    <p className="text-xs text-emerald-700 mt-0.5">
                                      {restaurantFirst
                                        ? `${catLabel} · ${formatDistance(item.distance_m)}`
                                        : `${item.vendor_name} · ${catLabel} · ${formatDistance(item.distance_m)}`}
                                    </p>
                                    {item.is_estimate && !hasGrab && !sameName && (
                                      <p className="text-[11px] text-emerald-800/70 mt-0.5">
                                        Perkiraan porsi: {item.menu_name}
                                      </p>
                                    )}
                                  </div>
                                  <div className="text-right shrink-0">
                                    <span className="font-bold text-sm text-[#1b7a56]">
                                      {item.is_estimate && !hasGrab ? "~" : ""}
                                      {formatRupiah(item.price_idr)}
                                    </span>
                                    {item.price_range && (
                                      <p className="text-[10px] text-emerald-700/80">
                                        {item.price_range}
                                      </p>
                                    )}
                                  </div>
                                </div>

                                <div className="flex flex-wrap gap-1">
                                  <MedicalSafeBadge
                                    safe={item.medical_safe}
                                    compact
                                  />
                                  {item.is_estimate && !hasGrab && (
                                    <EstimateBadge compact />
                                  )}
                                  <DataSourceBadge
                                    source={item.data_source}
                                    hasGrab={hasGrab}
                                    compact
                                  />
                                  <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-800 text-[11px]">
                                    {Math.round(item.nutrition.calories)} kkal ·{" "}
                                    {item.nutrition.protein_g.toFixed(1)}g P
                                  </span>
                                </div>

                                {item.reason && (
                                  <p className="text-xs text-emerald-900/80">
                                    {item.reason}
                                  </p>
                                )}

                                <MedicalWarningsList
                                  warnings={item.medical_warnings}
                                />
                              </div>

                              <div className="flex items-center gap-2 pt-1">
                                <button
                                  type="button"
                                  onClick={() =>
                                    setLogMenu({
                                      menu_id: item.menu_id,
                                      name: item.menu_name,
                                      vendor_name: item.vendor_name,
                                      price_idr: item.price_idr,
                                      nutrition: item.nutrition,
                                    })
                                  }
                                  className="flex-1 py-1.5 px-3 rounded-lg bg-[#1b7a56] text-white text-xs font-semibold inline-flex items-center justify-center gap-1 cursor-pointer"
                                >
                                  <Plus className="h-3.5 w-3.5" />
                                  Catat
                                </button>
                                <button
                                  type="button"
                                  onClick={() => openVendorMenu(item.vendor_id)}
                                  className="px-2.5 py-1.5 rounded-lg border border-emerald-200 text-emerald-800 hover:bg-emerald-50 text-xs font-semibold cursor-pointer"
                                >
                                  Menu
                                </button>
                                <a
                                  href={getMapsUrl(
                                    item.lat,
                                    item.lng,
                                    item.vendor_name,
                                    item.maps_url
                                  )}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  title="Buka di Google Maps"
                                  className="px-2.5 py-1.5 rounded-lg border border-emerald-200 text-emerald-800 hover:bg-emerald-50 text-xs font-semibold inline-flex items-center gap-1"
                                >
                                  Maps
                                  <ExternalLink className="h-3.5 w-3.5" />
                                </a>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                    </>
                    )}

                    {/* Context-aware interactive quick-reply buttons on the latest assistant message */}
                    {turn.role === "assistant" &&
                      idx === chatTurns.length - 1 &&
                      !chatLoading &&
                      turn.response?.suggested_replies &&
                      !turn.response.crisis &&
                      turn.response.suggested_replies.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 pt-1 max-w-2xl">
                          {turn.response.suggested_replies.map((label) => (
                            <button
                              key={label}
                              type="button"
                              onClick={() => handleSuggestedReply(label)}
                              className="px-3 py-1.5 rounded-full bg-white border border-emerald-200 hover:border-[#1b7a56] hover:bg-emerald-50 text-xs text-emerald-900 font-medium transition-colors cursor-pointer inline-flex items-center gap-1 shadow-2xs"
                            >
                              <Sparkles className="h-3 w-3 text-[#1b7a56]" />
                              {label}
                            </button>
                          ))}
                        </div>
                      )}
                  </div>
                ))
              )}

              {chatLoading && (
                <div className="inline-flex items-center gap-2 rounded-2xl bg-white border border-emerald-100 px-4 py-3 text-xs text-emerald-800">
                  <Loader2 className="h-4 w-4 animate-spin text-[#1b7a56]" />
                  Asisten sedang mengetik...
                </div>
              )}

              {chatError && (
                <div className="rounded-xl bg-amber-50 border border-amber-200 px-4 py-3 text-xs text-amber-900 flex items-start gap-2">
                  <AlertCircle className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
                  <span>{chatError}</span>
                </div>
              )}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                sendChat();
              }}
              className="p-3.5 border-t border-emerald-100 bg-white flex items-end gap-2"
            >
              <textarea
                rows={1}
                maxLength={1500}
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    if (!chatLoading && chatInput.trim()) {
                      sendChat();
                    }
                  }
                }}
                placeholder="Curhat, konsultasi gizi, atau cari makan terdekat... (Enter untuk kirim)"
                className="flex-1 resize-none rounded-xl border border-emerald-200 px-4 py-2.5 text-sm text-emerald-950 focus:outline-none focus:ring-2 focus:ring-[#1b7a56] max-h-32"
              />
              <button
                type="submit"
                disabled={chatLoading || !chatInput.trim()}
                className="px-4 py-2.5 rounded-xl bg-[#1b7a56] hover:bg-[#146345] text-white text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <Send className="h-4 w-4" />
                Kirim
              </button>
            </form>
          </div>
        )}

        {/* TAB 2: FOOD TEXT */}
        {tab === "text" && (
          <div className="space-y-4">
            <form
              onSubmit={handleAnalyzeText}
              className="bg-white rounded-2xl border border-emerald-100 p-5 shadow-xs space-y-3.5"
            >
              <div>
                <label className="block text-xs font-semibold text-emerald-900 mb-1.5">
                  Tulis makanan yang baru kamu makan
                </label>
                <textarea
                  rows={3}
                  required
                  value={foodText}
                  onChange={(e) => setFoodText(e.target.value)}
                  placeholder='Contoh: "1 piring nasi goreng pakai telur ceplok, sambal, dan es teh manis"'
                  className="w-full rounded-xl border border-emerald-200 px-4 py-3 text-sm text-emerald-950 focus:outline-none focus:ring-2 focus:ring-[#1b7a56]"
                />
              </div>
              <button
                type="submit"
                disabled={textLoading || !foodText.trim()}
                className="px-5 py-2.5 rounded-xl bg-[#1b7a56] hover:bg-[#146345] text-white text-sm font-semibold inline-flex items-center gap-2 cursor-pointer disabled:opacity-50"
              >
                {textLoading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Sparkles className="h-4 w-4" />
                )}
                Urai Gizi & Cek Medis
              </button>
            </form>

            {textError && (
              <div className="rounded-2xl bg-amber-50 border border-amber-200 px-4 py-3 text-sm text-amber-900">
                {textError}
              </div>
            )}

            {textResult && (
              <div className="bg-white rounded-2xl border border-emerald-100 p-5 shadow-xs space-y-4">
                <div className="rounded-xl bg-amber-50 border border-amber-200 px-3.5 py-2.5 text-xs text-amber-900">
                  {textResult.notice}
                </div>

                <div className="space-y-2.5">
                  {textResult.items.map((it, idx) => (
                    <div
                      key={idx}
                      className="rounded-xl bg-[#f4faf7] border border-emerald-100 p-3.5 space-y-2"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <p className="font-bold text-sm text-emerald-950">
                            {it.name}{" "}
                            <span className="font-normal text-emerald-700">
                              ({it.grams} g)
                            </span>
                          </p>
                          <p className="text-xs text-emerald-800/80">
                            {Math.round(it.nutrition.calories)} kkal · P{" "}
                            {it.nutrition.protein_g.toFixed(1)}g · K{" "}
                            {it.nutrition.carbs_g.toFixed(1)}g · L{" "}
                            {it.nutrition.fat_g.toFixed(1)}g
                          </p>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                              it.source === "database"
                                ? "bg-emerald-100 text-emerald-800"
                                : "bg-amber-100 text-amber-800"
                            }`}
                          >
                            {it.source === "database"
                              ? "Database TKPI"
                              : "Estimasi AI"}
                          </span>
                          <MedicalSafeBadge safe={it.medical_safe} compact />
                        </div>
                      </div>
                      <MedicalWarningsList warnings={it.medical_warnings} />
                    </div>
                  ))}
                </div>

                <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                  <div>
                    <p className="text-xs font-semibold text-emerald-800">
                      Total Estimasi Gizi
                    </p>
                    <p className="text-sm font-bold text-emerald-950 mt-0.5">
                      {Math.round(textResult.total_nutrition.calories)} kkal · P{" "}
                      {textResult.total_nutrition.protein_g.toFixed(1)}g · K{" "}
                      {textResult.total_nutrition.carbs_g.toFixed(1)}g · L{" "}
                      {textResult.total_nutrition.fat_g.toFixed(1)}g
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <input
                      type="number"
                      min={0}
                      step={500}
                      value={textPrice}
                      onChange={(e) => setTextPrice(e.target.value)}
                      placeholder="Harga (Rp)"
                      className="w-28 rounded-xl border border-emerald-200 bg-white px-3 py-2 text-xs font-semibold"
                    />
                    <button
                      type="button"
                      disabled={savingTextLog}
                      onClick={handleConfirmFoodText}
                      className="px-4 py-2 rounded-xl bg-[#1b7a56] hover:bg-[#146345] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                    >
                      {savingTextLog ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Check className="h-3.5 w-3.5" />
                      )}
                      Konfirmasi & Catat
                    </button>
                  </div>
                </div>

                <MedicalDisclaimer text={textResult.disclaimer} />
              </div>
            )}
          </div>
        )}

        {/* TAB 3: QUICK FOOD SCAN */}
        {tab === "scan" && (
          <div className="space-y-4">
            <form
              onSubmit={handleUploadScan}
              className="bg-white rounded-2xl border border-emerald-100 p-5 shadow-xs space-y-4"
            >
              <div>
                <h3 className="font-bold text-emerald-950 text-sm">
                  Upload Foto Makanan (JPEG/PNG/WebP, maks 5 MB)
                </h3>
                <p className="text-xs text-emerald-700 mt-0.5">
                  Metadata EXIF/GPS otomatis dihapus server demi privasi. Porsi
                  2D adalah estimasi dan wajib dikonfirmasi sebelum disimpan.
                </p>
              </div>

              <label className="flex flex-col items-center justify-center rounded-2xl border-2 border-dashed border-emerald-200 bg-[#f4faf7] hover:border-[#1b7a56] p-8 cursor-pointer transition-colors">
                <Upload className="h-8 w-8 text-[#1b7a56] mb-2" />
                <span className="text-sm font-semibold text-emerald-950">
                  {scanFile ? scanFile.name : "Pilih foto makanan dari galeri"}
                </span>
                <span className="text-xs text-emerald-700 mt-1">
                  Maksimal 5 MB · Format JPG, PNG, atau WebP
                </span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={(e) => setScanFile(e.target.files?.[0] || null)}
                />
              </label>

              <button
                type="submit"
                disabled={!scanFile || scanLoading}
                className="px-5 py-2.5 rounded-xl bg-[#1b7a56] hover:bg-[#146345] text-white text-sm font-semibold inline-flex items-center gap-2 cursor-pointer disabled:opacity-50"
              >
                {scanLoading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Camera className="h-4 w-4" />
                )}
                Pindai Foto
              </button>
            </form>

            {scanError && (
              <div className="rounded-2xl bg-amber-50 border border-amber-200 p-4 text-sm text-amber-900 flex items-start gap-2.5">
                <AlertCircle className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
                <span>{scanError}</span>
              </div>
            )}

            {scanResult && (() => {
              const keptItems = scanResult.items.filter(
                (it) => !removedScanIds.includes(it.item_id)
              );
              const totalKcal = keptItems.reduce((sum, it) => {
                const grams = scanGrams[it.item_id] ?? it.estimated_grams;
                const scale =
                  it.estimated_grams > 0 ? grams / it.estimated_grams : 1;
                return sum + it.nutrition.calories * scale;
              }, 0);
              const totalProtein = keptItems.reduce((sum, it) => {
                const grams = scanGrams[it.item_id] ?? it.estimated_grams;
                const scale =
                  it.estimated_grams > 0 ? grams / it.estimated_grams : 1;
                return sum + it.nutrition.protein_g * scale;
              }, 0);
              return (
              <div className="bg-white rounded-2xl border border-emerald-100 p-5 shadow-xs space-y-4">
                <div className="rounded-xl bg-amber-50 border border-amber-200 p-3 text-xs text-amber-900">
                  {scanResult.limitations}
                </div>

                {keptItems.length === 0 ? (
                  <div className="rounded-xl bg-[#f4faf7] border border-emerald-100 p-5 text-center space-y-2">
                    <p className="text-sm font-semibold text-emerald-950">
                      Tidak ada item makanan terpilih
                    </p>
                    <p className="text-xs text-emerald-700">
                      Coba foto lebih jelas atau gunakan tab Catat dari Teks.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {keptItems.map((it) => {
                      const grams = scanGrams[it.item_id] ?? it.estimated_grams;
                      const scale =
                        it.estimated_grams > 0 ? grams / it.estimated_grams : 1;
                      return (
                        <div
                          key={it.item_id}
                          className="rounded-xl bg-[#f4faf7] border border-emerald-100 p-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
                        >
                          <div>
                            <p className="font-bold text-sm text-emerald-950">
                              {it.name}{" "}
                              <span className="text-xs font-normal text-emerald-700">
                                (porsi {it.portion} · yakin{" "}
                                {Math.round(it.confidence * 100)}%)
                              </span>
                            </p>
                            <p className="text-xs text-emerald-800/80 mt-0.5">
                              {Math.round(it.nutrition.calories * scale)} kkal · P{" "}
                              {(it.nutrition.protein_g * scale).toFixed(1)}g
                            </p>
                          </div>
                          <div className="flex items-center gap-2">
                            <label className="text-xs text-emerald-800">
                              Gram:
                            </label>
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
                              className="w-20 rounded-lg border border-emerald-200 bg-white px-2.5 py-1.5 text-xs font-semibold"
                            />
                            <button
                              type="button"
                              title="Hapus item ini"
                              onClick={() =>
                                setRemovedScanIds((prev) => [
                                  ...prev,
                                  it.item_id,
                                ])
                              }
                              className="p-1.5 rounded-lg border border-red-200 bg-white hover:bg-red-50 text-red-600 cursor-pointer"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-emerald-100">
                  <div className="flex flex-wrap items-center gap-3">
                    <span className="text-xs font-semibold text-emerald-900">
                      Total: {Math.round(totalKcal)} kkal · P{" "}
                      {totalProtein.toFixed(1)}g
                    </span>
                    <div className="flex items-center gap-2">
                      <label className="text-xs font-semibold text-emerald-900">
                        Harga (Rp):
                      </label>
                      <input
                        type="number"
                        min={0}
                        step={500}
                        value={scanPrice}
                        onChange={(e) => setScanPrice(e.target.value)}
                        className="w-32 rounded-xl border border-emerald-200 px-3 py-2 text-xs font-semibold"
                      />
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={confirmingScan || keptItems.length === 0}
                    onClick={handleConfirmScan}
                    className="px-4 py-2.5 rounded-xl bg-[#1b7a56] hover:bg-[#146345] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                  >
                    {confirmingScan ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Check className="h-4 w-4" />
                    )}
                    Konfirmasi & Simpan ke Tracker
                  </button>
                </div>

                <MedicalDisclaimer text={scanResult.disclaimer} />
              </div>
              );
            })()}
          </div>
        )}
      </div>

      {vendorModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5">
          <div
            className="fixed inset-0 bg-emerald-950/40 backdrop-blur-[2px]"
            onClick={() => setVendorModalOpen(false)}
          />
          <div className="relative w-full max-w-xl max-h-[85vh] overflow-y-auto bg-white rounded-3xl shadow-2xl border border-emerald-100">
            <div className="sticky top-0 z-10 bg-white/95 backdrop-blur px-5 py-4 border-b border-emerald-100 flex items-center justify-between">
              <h2 className="font-bold text-emerald-950 text-sm truncate pr-3">
                {activeVendorDetail?.name || "Menu Tempat Makan"}
              </h2>
              <button
                type="button"
                onClick={() => setVendorModalOpen(false)}
                className="p-1.5 rounded-lg text-emerald-800 hover:bg-emerald-50 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="p-5 space-y-3">
              {vendorDetailLoading ? (
                <div className="py-10 flex flex-col items-center gap-2 text-emerald-800">
                  <Loader2 className="h-6 w-6 animate-spin text-[#1b7a56]" />
                  <p className="text-xs">Memuat menu lengkap...</p>
                </div>
              ) : activeVendorDetail?.grab_menu &&
                activeVendorDetail.grab_menu.categories.length > 0 ? (
                <div className="space-y-3">
                  <p className="text-xs text-emerald-700 font-medium">
                    Menu & harga asli GrabFood ({activeVendorDetail.grab_menu.item_count} item)
                  </p>
                  {activeVendorDetail.grab_menu.categories
                    .flatMap((c) => c.items)
                    .filter((d) => d.available)
                    .slice(0, 20)
                    .map((dish) => (
                      <div
                        key={dish.id}
                        className="rounded-2xl border border-emerald-100 p-3 flex gap-3 items-start bg-white"
                      >
                        {dish.photo_url && (
                          <PlaceImage
                            src={dish.photo_url}
                            alt={dish.name}
                            className="h-16 w-16 rounded-xl object-cover shrink-0 border border-emerald-100"
                          />
                        )}
                        <div className="flex-1 min-w-0 space-y-1">
                          <div className="flex items-start justify-between gap-2">
                            <p className="font-bold text-xs text-emerald-950 leading-snug">
                              {dish.name}
                            </p>
                            <span className="font-bold text-xs text-[#1b7a56] shrink-0">
                              {dish.discounted_price_display || dish.price_display}
                            </span>
                          </div>
                          {dish.description && (
                            <p className="text-[11px] text-emerald-800/75 line-clamp-2">
                              {dish.description}
                            </p>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              setVendorModalOpen(false);
                              setLogMenu({
                                name: dish.name,
                                vendor_name: activeVendorDetail.name,
                                price_idr:
                                  dish.discounted_price_idr ?? dish.price_idr,
                                nutrition: {
                                  calories: 450,
                                  protein_g: 20,
                                  carbs_g: 55,
                                  fat_g: 15,
                                },
                              });
                            }}
                            className="px-2.5 py-1 rounded-lg bg-[#1b7a56] text-white text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Plus className="h-3 w-3" />
                            Catat
                          </button>
                        </div>
                      </div>
                    ))}
                </div>
              ) : activeVendorDetail ? (
                <div className="space-y-2.5">
                  {activeVendorDetail.menus.map((m) => (
                    <div
                      key={m.menu_id}
                      className="rounded-2xl border border-emerald-100 p-3 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <p className="font-bold text-xs text-emerald-950">
                          {m.name}
                        </p>
                        <p className="text-[11px] text-emerald-700">
                          {Math.round(m.nutrition.calories)} kkal · P{" "}
                          {m.nutrition.protein_g.toFixed(1)}g
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="font-bold text-xs text-[#1b7a56]">
                          {formatRupiah(m.price_idr)}
                        </span>
                        <button
                          type="button"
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
                          className="px-2.5 py-1 rounded-lg bg-[#1b7a56] text-white text-[11px] font-semibold cursor-pointer"
                        >
                          + Catat
                        </button>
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
        <div className="min-h-screen flex items-center justify-center bg-[#f4faf7]">
          <Loader2 className="h-6 w-6 animate-spin text-[#1b7a56]" />
        </div>
      }
    >
      <AsistenContent />
    </Suspense>
  );
}
