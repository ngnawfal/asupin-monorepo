"use client";

import { Menu, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useApp } from "@/components/providers/AppProvider";

const FOCUS =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 focus-visible:ring-offset-canvas";

/** Section links for phones and tablets, where the inline nav is hidden. Closes on Escape, outside tap and link tap. */
export function MobileMenu({ items }: { items: { href: string; label: string }[] }) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const { authReady, isAuthenticated } = useApp();
  const signedIn = authReady && isAuthenticated;

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    const onDown = (e: PointerEvent) => {
      if (root.current && !root.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onDown);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onDown);
    };
  }, [open]);

  return (
    <div ref={root} className="lg:hidden">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-controls="menu-mobile"
        aria-label={open ? "Tutup menu" : "Buka menu"}
        className={`inline-flex h-10 w-10 items-center justify-center rounded-full text-ink-900 transition-colors hover:bg-ink-100/70 ${FOCUS}`}
      >
        {open ? <X className="h-5 w-5" strokeWidth={2} aria-hidden="true" /> : <Menu className="h-5 w-5" strokeWidth={2} aria-hidden="true" />}
      </button>
      {open && (
        <div
          id="menu-mobile"
          className="absolute inset-x-0 top-[calc(100%+8px)] rounded-3xl border border-white bg-white p-2 shadow-float"
        >
          <ul>
            {items.map((item) => (
              <li key={item.href}>
                <a
                  href={item.href}
                  onClick={() => setOpen(false)}
                  className={`flex h-12 items-center rounded-2xl px-4 text-[16px] font-medium text-ink-900 hover:bg-ink-100/70 ${FOCUS}`}
                >
                  {item.label}
                </a>
              </li>
            ))}
            {!signedIn && (
              <li className="mt-1 border-t border-ink-200/70 pt-1">
                <Link href="/login" className={`flex h-12 items-center rounded-2xl px-4 text-[16px] font-semibold text-brand ${FOCUS}`}>
                  Masuk
                </Link>
              </li>
            )}
          </ul>
        </div>
      )}
    </div>
  );
}
