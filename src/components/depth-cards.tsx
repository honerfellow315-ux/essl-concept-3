import { useEffect } from "react";

/**
 * Depth effect for card grids: cards in the middle of the screen sink back into the page while the
 * cards at the sides swing towards the viewer and turn slightly inwards, like a curved wall of
 * cards that wraps around you. It follows the scroll position and eases, so it never snaps.
 *
 * It only writes the individual `translate`, `rotate`, `z-index` and `perspective` properties, so it
 * never fights with framer-motion (which owns `transform` and `opacity` on the same cards).
 * Mounted once per page by SiteLayout. Switched off for reduced-motion users.
 */

/** Which children get the effect, and how strongly (1 = full). */
const TARGETS: [selector: string, strength: number][] = [
  [".services-grid > *", 1],
  [".industry-grid > *", 1],
  [".atlas-offices > *", 0.8],
  [".ct-grid > *", 0.5],
];

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

type Item = {
  el: HTMLElement;
  parent: HTMLElement;
  k: number;
  z: number;
  ry: number;
  hover: boolean;
  shown: boolean;
};

export function DepthCards() {
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const main = document.querySelector("main");
    if (!main) return;

    const items: Item[] = [];
    for (const [selector, k] of TARGETS) {
      main.querySelectorAll<HTMLElement>(selector).forEach((el) => {
        if (el.parentElement)
          items.push({ el, parent: el.parentElement, k, z: 0, ry: 0, hover: false, shown: false });
      });
    }
    if (!items.length) return;
    const parents = new Set(items.map((i) => i.parent));

    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          const item = items.find((i) => i.el === e.target);
          if (item) item.shown = e.isIntersecting;
        }
        kick();
      },
      { rootMargin: "200px 0px" },
    );

    let raf = 0;
    let until = 0;
    const tick = () => {
      raf = 0;
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const wide = vw >= 760;
      const live = items.filter((i) => i.shown);

      // measure the layout position, free of our own transform
      const saved = live.map((i) => [i.el.style.translate, i.el.style.rotate] as const);
      live.forEach((i) => {
        i.el.style.translate = "none";
        i.el.style.rotate = "none";
      });
      const boxes = live.map((i) => i.el.getBoundingClientRect());
      const origins = new Map<HTMLElement, number>();
      parents.forEach((p) => origins.set(p, vh / 2 - p.getBoundingClientRect().top));
      live.forEach((i, n) => {
        i.el.style.translate = saved[n]![0];
        i.el.style.rotate = saved[n]![1];
      });

      let moving = false;
      live.forEach((i, n) => {
        const r = boxes[n]!;
        const dx = clamp((r.left + r.width / 2 - vw / 2) / (vw / 2), -1, 1);
        const dy = clamp((r.top + r.height / 2 - vh / 2) / (vh / 2), -1, 1);
        // centre sinks back, sides come forward (on narrow screens: top and bottom edges instead)
        const edge = wide ? Math.abs(dx) : Math.abs(dy);
        const tz = i.k * (-85 + 140 * Math.pow(edge, 1.15)) + (i.hover ? 42 : 0);
        const ty = wide ? -dx * i.k * 15 : 0;
        i.z += (tz - i.z) * 0.14;
        i.ry += (ty - i.ry) * 0.14;
        if (Math.abs(tz - i.z) > 0.15 || Math.abs(ty - i.ry) > 0.02) moving = true;
        i.el.style.translate = `0 0 ${i.z.toFixed(1)}px`;
        i.el.style.rotate = `0 1 0 ${i.ry.toFixed(2)}deg`;
        i.el.style.zIndex = String(Math.round(100 + i.z));
      });
      // the vanishing point stays at the middle of the screen while the grid scrolls past
      parents.forEach((p) => {
        p.style.perspectiveOrigin = `50% ${origins.get(p)!.toFixed(0)}px`;
      });
      if (moving || performance.now() < until) raf = requestAnimationFrame(tick);
    };
    const kick = () => {
      until = performance.now() + 700;
      if (!raf) raf = requestAnimationFrame(tick);
    };

    parents.forEach((p) => {
      p.style.perspective = "1300px";
    });
    const listeners: [HTMLElement, string, EventListener][] = [];
    for (const item of items) {
      item.el.style.transitionProperty = "box-shadow, filter"; // the old translate transition would lag behind
      item.el.style.willChange = "translate, rotate";
      io.observe(item.el);
      const over = () => ((item.hover = true), kick());
      const out = () => ((item.hover = false), kick());
      item.el.addEventListener("pointerenter", over);
      item.el.addEventListener("pointerleave", out);
      listeners.push([item.el, "pointerenter", over], [item.el, "pointerleave", out]);
    }
    window.addEventListener("scroll", kick, { passive: true });
    window.addEventListener("resize", kick);
    kick();

    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
      window.removeEventListener("scroll", kick);
      window.removeEventListener("resize", kick);
      listeners.forEach(([el, type, fn]) => el.removeEventListener(type, fn));
      for (const item of items) {
        const s = item.el.style;
        s.translate = s.rotate = s.zIndex = s.transitionProperty = s.willChange = "";
      }
      parents.forEach((p) => {
        p.style.perspective = p.style.perspectiveOrigin = "";
      });
    };
  }, []);

  return null;
}
