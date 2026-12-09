"use client";

export function prefersReducedMotion(): boolean {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function isVisible(el: HTMLElement): boolean {
  if (el.getClientRects().length === 0) return false;
  const r = el.getBoundingClientRect();
  if (r.width < 1 || r.height < 1) return false;
  if (r.right <= 0 || r.left >= window.innerWidth) return false; // off-canvas drawers
  return getComputedStyle(el).visibility !== "hidden";
}

/** First rendered `[data-tour=key]`. The shell renders some targets twice (desktop/mobile), one hidden. */
export function findTarget(key: string): HTMLElement | null {
  const nodes = document.querySelectorAll<HTMLElement>(`[data-tour="${key}"]`);
  for (const el of nodes) if (isVisible(el)) return el;
  return null;
}

/** Resolves once any of `keys` is rendered, or after `timeoutMs`. Then waits two frames for layout to settle. */
export function waitForAnyTarget(keys: string[], timeoutMs = 2000): Promise<void> {
  const { promise, resolve } = Promise.withResolvers<void>();
  let done = false;
  const finish = () => {
    if (done) return;
    done = true;
    observer.disconnect();
    window.clearTimeout(timer);
    requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
  };
  const check = () => {
    if (keys.some((k) => findTarget(k))) finish();
  };
  const observer = new MutationObserver(check);
  const timer = window.setTimeout(finish, timeoutMs);
  observer.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["data-tour", "class", "style"] });
  check();
  return promise;
}

/** Scroll a dashboard section into view, give it a short lime flash and move keyboard focus into it. */
export function revealTarget(key: string) {
  const el = findTarget(key);
  if (!el) return;
  const reduced = prefersReducedMotion();
  el.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "center" });
  const focusable = el.matches("button, a[href], input, [tabindex]")
    ? el
    : el.querySelector<HTMLElement>("button:not([disabled]), a[href], input:not([disabled]), [tabindex]:not([tabindex='-1'])");
  focusable?.focus({ preventScroll: true });
  if (!reduced) {
    el.animate(
      [
        { boxShadow: "0 0 0 0 rgba(212, 243, 106, 0)" },
        { boxShadow: "0 0 0 6px rgba(212, 243, 106, 0.95)", offset: 0.3 },
        { boxShadow: "0 0 0 0 rgba(212, 243, 106, 0)" },
      ],
      { duration: 1400, delay: 350, easing: "ease-out" }
    );
  }
}
