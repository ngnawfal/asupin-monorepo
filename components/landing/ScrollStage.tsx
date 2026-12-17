"use client";

import { useRef, type ReactNode } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { SplitText } from "gsap/SplitText";
import { useGSAP } from "@gsap/react";
import Lenis from "lenis";

gsap.registerPlugin(ScrollTrigger, SplitText, useGSAP);

const MOTION_OK = "(prefers-reduced-motion: no-preference)";
/** Resting tilt of each card while the deck is stacked. */
const TILT = [-7, 5, -3, 8];

/**
 * Landing scroll choreography. Markup opts in with data attributes, so the page stays a server component:
 * - `data-fx="hero"`  the hero is held for a moment while its card shrinks, then scrolls away;
 * - `data-fx="title"` section titles rise line by line from a mask;
 * - `data-fx="open"`  a panel opens from a narrower clip as it enters;
 * - `data-fx="zoom"`  an image settles from a slight zoom while its card passes;
 * - `data-deck` with `data-card` children: on desktop the section is held while the cards, stacked as one deck,
 *   are dealt into their grid places (`data-deck="shuffle"` shuffles the deck first), then held once more;
 *   on phones the cards stick and pile on top of each other, the covered card stepping back.
 * Reduced motion: no smooth scroll and no movement; every element keeps its final layout.
 */
export function ScrollStage({
  children,
  id,
  className,
}: {
  children: ReactNode;
  id?: string;
  className?: string;
}) {
  const root = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      const q = (sel: string) =>
        gsap.utils.toArray<HTMLElement>(sel, root.current);

      mm.add(MOTION_OK, () => {
        const lenis = new Lenis({ lerp: 0.1, anchors: { offset: -88 } });
        lenis.on("scroll", ScrollTrigger.update);
        const tick = (t: number) => lenis.raf(t * 1000);
        gsap.ticker.add(tick);
        gsap.ticker.lagSmoothing(0);

        q("[data-fx='hero']").forEach((el) =>
          gsap.to(el, {
            scale: 0.9,
            ease: "none",
            scrollTrigger: {
              trigger: el.closest("section") ?? el,
              // Held from the first scroll, where it already sits under the top bar.
              start: 0,
              end: "+=360",
              pin: true,
              scrub: 0.6,
            },
          }),
        );

        const splits = q("[data-fx='title']").map((el) =>
          SplitText.create(el, {
            type: "lines",
            mask: "lines",
            autoSplit: true,
            onSplit: (self) =>
              gsap.from(self.lines, {
                yPercent: 110,
                duration: 0.9,
                ease: "power3.out",
                stagger: 0.09,
                scrollTrigger: { trigger: el, start: "top 88%", once: true },
              }),
          }),
        );

        // Negative end insets keep the panel's own shadow visible once it is fully open.
        q("[data-fx='open']").forEach((el) =>
          gsap.fromTo(
            el,
            { clipPath: "inset(96px 72px 0px 72px round 56px)", y: 72 },
            {
              clipPath: "inset(-64px -64px -64px -64px round 96px)",
              y: 0,
              ease: "none",
              scrollTrigger: {
                trigger: el,
                start: "top 98%",
                end: "top 40%",
                scrub: 0.6,
              },
            },
          ),
        );

        q("[data-fx='zoom']").forEach((el) =>
          gsap.fromTo(
            el,
            { scale: 1.2 },
            {
              scale: 1,
              ease: "none",
              scrollTrigger: {
                trigger: el.parentElement,
                start: "top bottom",
                end: "bottom 30%",
                scrub: true,
              },
            },
          ),
        );

        document.fonts?.ready.then(() => ScrollTrigger.refresh());

        return () => {
          splits.forEach((s) => s.revert());
          gsap.ticker.remove(tick);
          gsap.ticker.lagSmoothing(500, 33);
          lenis.destroy();
        };
      });

      // Desktop: a stacked deck dealt into the grid.
      mm.add(
        `${MOTION_OK} and (min-width: 768px) and (min-height: 700px)`,
        () => {
          q("[data-deck]").forEach((deck) => {
            const cards = gsap.utils.toArray<HTMLElement>("[data-card]", deck);
            const n = cards.length;
            // Offset that moves card i from its grid cell onto the pile in the middle of the deck (layout box, not
            // transformed), each card a little lower and to the right of the one above it.
            const stackX = (i: number) =>
              deck.offsetWidth / 2 -
              (cards[i].offsetLeft + cards[i].offsetWidth / 2) +
              i * 8;
            const stackY = (i: number) =>
              deck.offsetHeight / 2 -
              (cards[i].offsetTop + cards[i].offsetHeight / 2) +
              i * 14;
            const shuffle = deck.dataset.deck === "shuffle";

            gsap.set(cards, {
              zIndex: (i: number) => n - i,
              transformOrigin: "50% 60%",
            });
            const tl = gsap.timeline({
              defaults: { ease: "power2.inOut" },
              scrollTrigger: {
                trigger: deck.closest("section") ?? deck,
                start: "center center",
                end: shuffle ? "+=1500" : "+=900",
                pin: true,
                scrub: 0.8,
                invalidateOnRefresh: true,
              },
            });

            tl.fromTo(
              cards,
              {
                x: (i: number) => stackX(i),
                y: (i: number) => stackY(i),
                rotation: (i: number) => TILT[i % 4],
                scale: 0.84,
              },
              {
                x: (i: number) => stackX(i),
                y: (i: number) => stackY(i),
                rotation: (i: number) => TILT[i % 4],
                scale: 0.9,
                duration: 0.4,
              },
            );
            // Hold the closed deck before anything moves.
            tl.to({}, { duration: 0.35 });

            if (shuffle) {
              // Shuffle: the top card is pulled out to one side and slid back under the pile, twice.
              const order = cards.map((_, i) => i);
              for (let round = 0; round < Math.min(2, n - 1); round++) {
                const i = order[0];
                const side = round % 2 === 0 ? -1 : 1;
                tl.to(cards[i], {
                  x: () => stackX(i) + side * cards[i].offsetWidth * 0.95,
                  y: () => stackY(i) - 36,
                  rotation: side * 14,
                  duration: 0.5,
                });
                tl.set(cards[i], { zIndex: 0 });
                tl.to(cards[i], {
                  x: () => stackX(i),
                  y: () => stackY(i),
                  rotation: TILT[i % 4],
                  duration: 0.5,
                });
                order.push(order.shift()!);
              }
            }

            tl.to(cards, {
              x: 0,
              y: 0,
              rotation: 0,
              scale: 1,
              duration: 1.1,
              ease: "power3.inOut",
              stagger: 0.14,
            });
            // Hold the dealt cards before the section scrolls on.
            tl.to({}, { duration: 0.5 });
          });
        },
      );

      // Phones: sticky cards pile up; the covered one steps back.
      mm.add(`${MOTION_OK} and (max-width: 767px)`, () => {
        q("[data-deck]").forEach((deck) => {
          const cards = gsap.utils.toArray<HTMLElement>("[data-card]", deck);
          cards.forEach((card, i) => {
            const next = cards[i + 1];
            if (!next) return;
            // An explicit start: tweening from `filter: none` starts at brightness(0), a black card.
            gsap.fromTo(
              card,
              { scale: 1, filter: "brightness(1)" },
              {
                scale: 0.92,
                filter: "brightness(0.82)",
                ease: "none",
                scrollTrigger: {
                  trigger: next,
                  start: "top 85%",
                  end: () =>
                    `top ${parseFloat(getComputedStyle(next).top) || 96}px`,
                  scrub: true,
                  invalidateOnRefresh: true,
                },
              },
            );
          });
        });
      });
    },
    { scope: root },
  );

  return (
    <main ref={root} id={id} className={className}>
      {children}
    </main>
  );
}
