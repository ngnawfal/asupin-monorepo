"use client";

import { useEffect, useEffectEvent, useId, useRef, type ReactNode, type RefObject } from "react";
import { Loader2, X } from "lucide-react";
import { Button, buttonClass, IconButton } from "@/components/ds";
import { dangerButtonClass } from "./ui";

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/** Open dialogs, newest last: only the top one reacts to Escape and Tab. */
const dialogStack: symbol[] = [];

/**
 * Modal behaviour shared by the drawer and the confirm dialog: focus moves inside on open and back to the
 * trigger on close, Tab cycles within, Escape closes, the page behind does not scroll.
 */
function useModal(
  open: boolean,
  panelRef: RefObject<HTMLElement | null>,
  onClose: () => void,
  initialFocusRef?: RefObject<HTMLElement | null>,
) {
  const close = useEffectEvent(onClose);

  useEffect(() => {
    if (!open) return;
    const panel = panelRef.current;
    if (!panel) return;
    const token = Symbol("dialog");
    dialogStack.push(token);
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const focusables = () =>
      Array.from(panel.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(
        (el) => el.getClientRects().length > 0,
      );
    (initialFocusRef?.current ?? focusables()[0] ?? panel).focus();

    const onKey = (e: KeyboardEvent) => {
      if (dialogStack[dialogStack.length - 1] !== token) return;
      if (e.key === "Escape") {
        e.preventDefault();
        close();
        return;
      }
      if (e.key !== "Tab") return;
      const list = focusables();
      if (list.length === 0) {
        e.preventDefault();
        panel.focus();
        return;
      }
      const first = list[0];
      const last = list[list.length - 1];
      const active = document.activeElement;
      if (e.shiftKey && (active === first || !panel.contains(active))) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && (active === last || !panel.contains(active))) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      const idx = dialogStack.indexOf(token);
      if (idx >= 0) dialogStack.splice(idx, 1);
      document.body.style.overflow = prevOverflow;
      if (opener?.isConnected) opener.focus();
    };
  }, [open, panelRef, initialFocusRef]);
}

/** Confirmation before every destructive or far-reaching action. */
export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel,
  tone = "danger",
  busy = false,
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  description: ReactNode;
  confirmLabel: string;
  /** `danger` for deletions, `primary` for actions that are not destructive but still need a pause. */
  tone?: "danger" | "primary";
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const panelRef = useRef<HTMLDivElement>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);
  const titleId = useId();
  const descId = useId();
  useModal(open, panelRef, () => {
    if (!busy) onCancel();
  }, cancelRef);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center p-3 sm:items-center sm:p-4">
      <div
        className="fixed inset-0 bg-ink-950/40 backdrop-blur-[2px]"
        aria-hidden="true"
        onClick={() => {
          if (!busy) onCancel();
        }}
      />
      <div
        ref={panelRef}
        role="alertdialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={descId}
        tabIndex={-1}
        className="anim-rise relative w-full max-w-md rounded-3xl bg-surface p-5 shadow-float outline-none sm:p-6"
      >
        <h2 id={titleId} className="text-[17px] font-semibold tracking-[-0.01em] text-ink-950">
          {title}
        </h2>
        <div id={descId} className="mt-2 text-sm leading-relaxed text-ink-600">
          {description}
        </div>
        <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button
            ref={cancelRef}
            type="button"
            onClick={onCancel}
            disabled={busy}
            className={buttonClass("secondary", "md")}
          >
            Batal
          </button>
          {tone === "danger" ? (
            <button
              type="button"
              onClick={onConfirm}
              disabled={busy}
              className={dangerButtonClass("md")}
            >
              {busy && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
              {confirmLabel}
            </button>
          ) : (
            <Button variant="primary" onClick={onConfirm} disabled={busy}>
              {busy && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
              {confirmLabel}
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}

/** Side panel (full screen on phones) for detail views and forms. */
export function Drawer({
  open,
  title,
  description,
  onClose,
  footer,
  children,
  placement = "side",
}: {
  open: boolean;
  title: string;
  description?: ReactNode;
  onClose: () => void;
  footer?: ReactNode;
  children: ReactNode;
  /** "side" slides in from the right; "center" is a bottom sheet on mobile and a centered modal from sm up. */
  placement?: "side" | "center";
}) {
  const panelRef = useRef<HTMLDivElement>(null);
  const titleId = useId();
  useModal(open, panelRef, onClose);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50">
      <div
        className="absolute inset-0 bg-ink-950/40 backdrop-blur-[2px]"
        aria-hidden="true"
        onClick={onClose}
      />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className={
          placement === "center"
            ? "anim-rise absolute inset-x-0 bottom-0 flex max-h-[88dvh] w-full flex-col rounded-t-3xl bg-surface shadow-float outline-none sm:inset-x-auto sm:bottom-auto sm:left-1/2 sm:top-1/2 sm:max-h-[min(720px,calc(100dvh-48px))] sm:max-w-[520px] sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-3xl"
            : "anim-rise absolute inset-y-0 right-0 flex w-full flex-col bg-surface shadow-float outline-none sm:inset-y-3 sm:right-3 sm:max-w-[560px] sm:rounded-3xl"
        }
      >
        <div className="flex shrink-0 items-start justify-between gap-4 border-b border-ink-100 px-5 pt-5 pb-4 sm:px-6">
          <div className="min-w-0">
            <h2 id={titleId} className="truncate text-[17px] font-semibold tracking-[-0.01em] text-ink-950">
              {title}
            </h2>
            {description && <p className="mt-0.5 text-[13px] leading-relaxed text-ink-500">{description}</p>}
          </div>
          <IconButton label="Tutup" onClick={onClose} className="focus-visible:ring-offset-surface">
            <X className="h-[18px] w-[18px]" strokeWidth={1.75} aria-hidden="true" />
          </IconButton>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-5 sm:px-6">{children}</div>
        {footer && (
          <div className="flex shrink-0 flex-col-reverse gap-2 border-t border-ink-100 px-5 py-4 pb-[calc(env(safe-area-inset-bottom)+16px)] sm:flex-row sm:justify-end sm:px-6 sm:pb-4">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}
