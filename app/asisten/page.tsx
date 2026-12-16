"use client";

import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  AlertCircle,
  Brain,
  ExternalLink,
  Loader2,
  Plus,
  Send,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { useApp } from "@/components/providers/AppProvider";
import { Button, IconButton, buttonClass } from "@/components/ds";
import {
  DataSourceBadge,
  EstimateBadge,
  MedicalSafeBadge,
  MedicalWarningsList,
} from "@/components/ui/MedicalBadge";
import { PlaceCoverCard, PlaceImage } from "@/components/ui/PlaceImage";
import { LogMenuModal, type LoggableMenu } from "@/components/ui/LogMenuModal";
import { BowlMascotAvatar } from "@/components/ui/BowlMascotAvatar";
import { BreathingModal } from "@/components/ui/BreathingExercise";
import { CrisisCard } from "@/components/ui/CrisisCard";
import { api, ApiError } from "@/lib/api";
import { useFocusTrap } from "@/lib/useFocusTrap";
import {
  formatDistance,
  formatRupiah,
  getMapsUrl,
  VENDOR_TYPE_LABELS,
} from "@/lib/format";
import type {
  AiChatResponse,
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

const FOCUS =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 focus-visible:ring-offset-white";

/** Pill chip for quick prompts and suggested replies. */
const REPLY_CHIP = `press inline-flex min-h-10 items-center gap-1.5 rounded-full bg-surface px-4 py-2 text-left text-[13px] font-medium text-ink-800 ring-1 ring-ink-200 transition-colors hover:bg-mint-soft hover:ring-brand cursor-pointer ${FOCUS}`;

const AVATAR = (
  <BowlMascotAvatar state="idle" size="sm" className="mt-0.5" />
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
  const { isAuthenticated, authReady, getFreshLocation, toast } = useApp();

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

  const [confirmClearHistory, setConfirmClearHistory] = useState(false);
  const [confirmClearMemory, setConfirmClearMemory] = useState(false);
  const [lastFailedMsg, setLastFailedMsg] = useState<string | null>(null);
  const vendorModalRef = useRef<HTMLDivElement>(null);

  useFocusTrap(vendorModalOpen, vendorModalRef, () => setVendorModalOpen(false));

  async function handleClearHistory() {
    setClearingHistory(true);
    try {
      await api.clearAiChatHistory();
      setChatTurns([]);
      setConfirmClearHistory(false);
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
      setConfirmClearMemory(false);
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

  async function sendChat(messageText?: string) {
    const msg = (messageText ?? chatInput).trim();
    if (!msg) return;
    setChatInput("");
    setChatError(null);
    setLastFailedMsg(null);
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
          ? err.message ||
              (err.status === 503
                ? "Asisten AI sedang sibuk, coba lagi sebentar atau gunakan halaman Rekomendasi & LokaMakan."
                : "Gagal menghubungi Asisten AI.")
          : "Gagal menghubungi Asisten AI.";
      setChatError(errMsg);
      setLastFailedMsg(msg);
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

  const facts = memory ? memoryFacts(memory) : [];
  const memoryEmpty =
    !memory ||
    (memory.turn_count === 0 &&
      !memory.summary &&
      !memory.personality_notes &&
      memory.food_preferences.length === 0);

  return (
    <AppShell
      title="Asisten AI"
      actionBesideTitle
      action={
        <div className="flex items-center gap-2">
          <button
            type="button"
            aria-expanded={showMemory}
            aria-controls="chat-memory"
            onClick={() => setShowMemory((v) => !v)}
            aria-label={memory && memory.turn_count > 0 ? `Memori, ${memory.turn_count} percakapan` : "Memori"}
            title="Memori"
            className={`press relative inline-flex h-10 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-full text-[13px] font-semibold transition-colors cursor-pointer max-sm:w-10 sm:px-4 ${FOCUS} ${
              showMemory
                ? "bg-forest text-white"
                : "bg-surface text-ink-800 ring-1 ring-ink-100 hover:bg-ink-50"
            }`}
          >
            <Brain className={`h-4 w-4 ${showMemory ? "text-lime" : "text-brand"}`} aria-hidden="true" />
            <span className="hidden sm:inline" aria-hidden="true">
              {memory && memory.turn_count > 0 ? `Memori · ${memory.turn_count}` : "Memori"}
            </span>
            {memory && memory.turn_count > 0 && (
              <span
                aria-hidden="true"
                className="num absolute -right-1 -top-1 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-lime px-1 text-[10px] font-semibold text-forest sm:hidden"
              >
                {memory.turn_count > 99 ? "99+" : memory.turn_count}
              </span>
            )}
          </button>
          {chatTurns.length > 0 && (
            confirmClearHistory ? (
              <div className="flex items-center gap-1">
                <Button
                  variant="danger"
                  size="sm"
                  disabled={clearingHistory}
                  onClick={handleClearHistory}
                >
                  {clearingHistory ? "Menghapus..." : "Ya, hapus"}
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => setConfirmClearHistory(false)}
                >
                  Batal
                </Button>
              </div>
            ) : (
              <IconButton
                label="Reset chat (hapus riwayat)"
                disabled={clearingHistory}
                onClick={() => setConfirmClearHistory(true)}
                className="hover:text-coral disabled:opacity-50"
              >
                <Trash2 className="h-4 w-4" aria-hidden="true" />
              </IconButton>
            )
          )}
        </div>
      }
    >
      <div className="space-y-4">
        <section
          aria-label="Chat dengan Asisten Asupin"
          className="anim-rise flex h-[calc(100dvh-11.5rem)] min-h-[460px] flex-col overflow-hidden rounded-3xl bg-surface card-raise sm:h-[calc(100dvh-11.5rem)] sm:min-h-[540px]"
        >

            {showMemory && (
              <div id="chat-memory" className="border-b border-ink-100 bg-mint-soft px-4 py-4 sm:px-6">
                <div className="flex items-center justify-between gap-2">
                  <p className="flex items-center gap-2 text-[13px] font-semibold text-ink-950">
                    <Brain className="h-4 w-4 text-brand" aria-hidden="true" />
                    Yang Asupin AI pelajari tentangmu
                  </p>
                  <div className="flex items-center gap-1.5">
                    {memory && memory.turn_count > 0 && (
                      confirmClearMemory ? (
                        <div className="flex items-center gap-1">
                          <Button
                            variant="danger"
                            size="sm"
                            disabled={clearingMemory}
                            onClick={handleClearMemory}
                          >
                            {clearingMemory ? "Mereset..." : "Ya, reset"}
                          </Button>
                          <Button
                            variant="secondary"
                            size="sm"
                            onClick={() => setConfirmClearMemory(false)}
                          >
                            Batal
                          </Button>
                        </div>
                      ) : (
                        <Button
                          variant="ghost"
                          size="sm"
                          disabled={clearingMemory}
                          onClick={() => setConfirmClearMemory(true)}
                          className="whitespace-nowrap hover:text-coral"
                        >
                          Reset memori
                        </Button>
                      )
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
              className="flex-1 overflow-y-auto px-4 py-6 sm:px-8"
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
                  <BowlMascotAvatar
                    state={chatLoading ? "thinking" : "idle"}
                    size="lg"
                  />
                  <p className="mt-4 text-[20px] font-light tracking-[-0.02em] text-ink-950 sm:text-[24px]">
                    Halo! Mau curhat, konsultasi, atau cari makan?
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
                              {turn.response && badge && badge.tone !== "emerald" && (
                                <div className="mt-2.5 flex flex-wrap items-center gap-2 text-[11px]">
                                  <span
                                    className={`inline-flex h-6 items-center rounded-full px-2.5 font-medium ${
                                      badge.tone === "amber"
                                        ? "bg-coral-soft text-ink-800"
                                        : "bg-ink-100 text-ink-700"
                                    }`}
                                  >
                                    {badge.label}
                                  </span>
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
                            <div className="mt-1 grid w-full max-w-3xl grid-cols-1 gap-3.5 md:grid-cols-2">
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
                <div className="mt-5 flex items-center gap-3" role="status">
                  <BowlMascotAvatar state="thinking" size="md" />
                  <div className="inline-flex items-center gap-2.5 rounded-3xl rounded-tl-lg bg-mint-soft px-4 py-3 ring-1 ring-brand/15">
                    <span className="flex items-center gap-1" aria-hidden="true">
                      {[0, 150, 300].map((d) => (
                        <span
                          key={d}
                          className="h-1.5 w-1.5 animate-bounce rounded-full bg-brand motion-reduce:animate-none"
                          style={{ animationDelay: `${d}ms` }}
                        />
                      ))}
                    </span>
                    <span className="text-[12px] font-medium text-forest">
                      Sedang berpikir &amp; mencarikan yang pas...
                    </span>
                  </div>
                </div>
              )}

              {chatError && (
                <div
                  role="alert"
                  className="mt-5 flex flex-wrap items-center justify-between gap-2.5 rounded-2xl bg-coral-soft px-4 py-3 text-[13px] leading-relaxed text-ink-800"
                >
                  <div className="flex min-w-0 flex-1 items-start gap-2.5">
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-coral" aria-hidden="true" />
                    <span>{chatError}</span>
                  </div>
                  {lastFailedMsg && (
                    <Button
                      variant="secondary"
                      size="sm"
                      disabled={chatLoading}
                      onClick={() => sendChat(lastFailedMsg)}
                    >
                      Kirim ulang
                    </Button>
                  )}
                </div>
              )}
            </div>

            {/* Composer */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                sendChat();
              }}
              className="border-t border-ink-100 bg-surface px-4 pb-3.5 pt-2.5 sm:px-6 sm:pb-4 sm:pt-3"
            >
              <label className="mb-2 inline-flex h-8 items-center gap-1.5 rounded-full bg-ink-50 pl-3 pr-1 text-[12px] font-medium text-ink-600">
                Budget makan
                <span className="text-ink-500" aria-hidden="true">Rp</span>
                <input
                  type="number"
                  inputMode="numeric"
                  min={3000}
                  step={1000}
                  value={chatBudget}
                  onChange={(e) => setChatBudget(e.target.value)}
                  aria-label="Budget sekali makan (Rp)"
                  className="num h-6 w-[72px] rounded-full bg-surface px-2.5 text-[12px] font-semibold text-ink-950 ring-1 ring-ink-100 focus:outline-none focus:ring-2 focus:ring-brand"
                />
              </label>
              <div className="flex items-center gap-2 rounded-full bg-ink-50 p-1.5 pl-4 ring-1 ring-transparent transition-[background-color,box-shadow] focus-within:bg-white focus-within:ring-2 focus-within:ring-brand">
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
                  placeholder="Tanya rekomendasi makan, konsultasi gizi, atau curhat..."
                  className="max-h-32 min-w-0 flex-1 resize-none bg-transparent py-2.5 text-sm leading-5 text-ink-950 placeholder:text-ink-500 focus:outline-none"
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
            </form>
          </section>
      </div>

      {vendorModalOpen &&
        typeof document !== "undefined" &&
        createPortal(
          <div className="fixed inset-0 z-50 flex items-end justify-center pt-12 sm:items-center sm:p-5">
            <div
              className="fixed inset-0 bg-ink-950/40 backdrop-blur-[2px]"
              aria-hidden="true"
              onClick={() => setVendorModalOpen(false)}
            />
            <div
              ref={vendorModalRef}
              tabIndex={-1}
              role="dialog"
              aria-modal="true"
              aria-label={activeVendorDetail?.name || "Menu Tempat Makan"}
              className="anim-rise relative flex max-h-[85dvh] w-full max-w-xl flex-col overflow-hidden rounded-t-3xl bg-surface shadow-float outline-none sm:max-h-[85dvh] sm:rounded-3xl"
            >
              <div className="shrink-0 border-b border-ink-100 bg-surface">
                <div className="mx-auto mt-2.5 h-1 w-10 rounded-full bg-ink-200 sm:hidden" aria-hidden="true" />
                <div className="flex items-center justify-between gap-3 px-5 py-3">
                  <h2 className="truncate text-[17px] font-semibold tracking-[-0.01em] text-ink-950">
                    {activeVendorDetail?.name || "Menu Tempat Makan"}
                  </h2>
                  <IconButton
                    label="Tutup"
                    onClick={() => setVendorModalOpen(false)}
                    className="shrink-0 bg-ink-100 text-ink-900 hover:bg-ink-200"
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                  </IconButton>
                </div>
              </div>
              <div className="min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain p-5 pb-[calc(env(safe-area-inset-bottom)+24px)] sm:pb-5">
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
                                is_rough_estimate: true,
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
          </div>,
          document.body
        )}

      {breatheOpen && <BreathingModal onClose={() => setBreatheOpen(false)} />}

      <LogMenuModal menu={logMenu} onClose={() => setLogMenu(null)} />
    </AppShell>
  );
}

export default function AsistenPage() {
  return <AsistenContent />;
}
