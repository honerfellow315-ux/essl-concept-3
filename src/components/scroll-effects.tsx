import { useEffect, useRef } from "react";
import { useLocation } from "@tanstack/react-router";

/**
 * Site-wide scroll behaviour, mounted once per page by SiteLayout. Everything here is built to stay
 * light: only transform / opacity style properties are animated, per-frame work is limited to the
 * handful of elements near the header (found with IntersectionObserver), and the heavier effects
 * switch themselves off on touch devices, small screens and for reduced-motion users.
 *
 * 1. Smooth wheel scrolling (desktop, fine pointer only).
 * 2. Header portal: content (text, cards AND images) shrinks, fades and slides into the header as it
 *    rises, and comes back out of it when scrolling back. A glow line under the header lights up
 *    while content is passing through.
 * 3. Depth stack (home page, desktop): each section stays pinned while the next one slides over it;
 *    the one underneath recedes (smaller, darker) like a layer being pushed back in depth.
 * 4. Directional reveals: cards in grids and two-column layouts enter from the left, right or below.
 *
 * The sink only writes the individual `translate`, `scale` and `filter` properties and the reveal
 * only `transform` / `opacity`, so neither fights with framer-motion on the same elements.
 */

// Leaf-level content blocks that sink into the header on every page.
const GENERIC =
  "h1, h2, h3, h4, p, blockquote, li, figure, img, .button, " +
  // whole cards and visual blocks sink as one piece (their inner text is then skipped)
  ".service-card, .industry-tile, .info-card, .card-grid > *, .stat-item, .app-feature, .principle-card, " +
  ".experience-card, .insight-card, .contact-panel, .contact-form, .contact-side, .faq-item, .device-stage, " +
  ".about-visual, .dependable-image, .coverage-map";
// Hero pieces opt in explicitly, so the hero sinks piece by piece (title first, cards last).
const HERO = ".hero-copy h1, .hero-subtitle, .hero-description, .hero-actions, .hero-stats > li";
// Scenes that manage their own scrolling are left alone.
// Card grids driven by DepthCards (depth-cards.tsx) own their own translate / rotate, so they are left alone here.
const SKIP =
  ".legacy-section, .years-intro, [data-no-sink], .services-grid, .industry-grid, .atlas-offices, .ct-grid";
// Image cards whose light ring spins while they are on screen.
const RING = ".service-card, .industry-tile, .insight-card";
// Containers whose children get a directional reveal.
const GRIDS = "[class*='-grid'], [class*='-layout'], .stats-band, .about-facts";

const ZONE = 110; // px below the header where the sink starts

const clamp = (v: number, min = 0, max = 1) => Math.min(max, Math.max(min, v));

function isPinned(el: Element) {
  const pos = getComputedStyle(el).position;
  return pos === "sticky" || pos === "fixed";
}

/** Full-bleed absolutely positioned layers (background photos) must never be animated. */
function isBackdrop(el: HTMLElement) {
  if (getComputedStyle(el).position !== "absolute") return false;
  const parent = el.offsetParent as HTMLElement | null;
  if (!parent) return true;
  const r = el.getBoundingClientRect();
  const pr = parent.getBoundingClientRect();
  return r.width >= pr.width * 0.9 && r.height >= pr.height * 0.9;
}

/** An image is animated together with the tight frame (rounded mask, border) around it. */
function frameOf(img: HTMLElement, main: HTMLElement) {
  let target = img;
  const ir = img.getBoundingClientRect();
  for (let a = img.parentElement; a && a !== main; a = a.parentElement) {
    if (a.tagName === "SECTION") break;
    const r = a.getBoundingClientRect();
    if (Math.abs(r.width - ir.width) > 6 || Math.abs(r.height - ir.height) > 6) break;
    target = a;
  }
  return target;
}

function collect(main: HTMLElement): HTMLElement[] {
  const raw = Array.from(main.querySelectorAll<HTMLElement>(`${GENERIC}, ${HERO}`));
  const targets = new Set<HTMLElement>();
  for (const el of raw) {
    if (el.closest(SKIP)) continue;
    if (el.closest(".hero-section") && !el.matches(HERO)) continue;
    targets.add(el.tagName === "IMG" ? frameOf(el, main) : el);
  }
  const out: HTMLElement[] = [];
  targets.forEach((el) => {
    if (isPinned(el) || isBackdrop(el)) return;
    // outermost block only, so nested blocks never compound the effect
    for (let a = el.parentElement; a && a !== main; a = a.parentElement) {
      if (targets.has(a)) return;
      if (a.classList.contains("stack-layer")) continue;
      if (isPinned(a) || isBackdrop(a)) return;
    }
    out.push(el);
  });
  return out;
}

function release(el: HTMLElement) {
  el.style.removeProperty("filter");
  el.style.removeProperty("translate");
  el.style.removeProperty("scale");
  el.style.removeProperty("will-change");
}

function endReveal(el: HTMLElement) {
  el.removeAttribute("data-rv");
  el.classList.remove("rv-in");
  ["--rx", "--ry", "--rs", "--rd"].forEach((p) => el.style.removeProperty(p));
}

type Layer = { el: HTMLElement; shade: HTMLDivElement; sticky: boolean; q: number };

export function ScrollEffects() {
  const { pathname } = useLocation();
  const bandRef = useRef<HTMLDivElement>(null);
  const lineRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const main = document.querySelector<HTMLElement>("main");
    if (!main) return;
    const root = document.documentElement;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const fine = window.matchMedia("(pointer: fine)").matches;
    const band = bandRef.current;
    const line = lineRef.current;

    let headerBottom = 86;
    let items: HTMLElement[] = [];
    const soft = new WeakMap<HTMLElement, boolean>(); // true: no blur (images, touch devices)
    const live = new Set<HTMLElement>(); // sink candidates currently near the header
    const active = new Set<HTMLElement>(); // elements that currently carry sink styles
    let bandIO: IntersectionObserver | null = null;
    let raf = 0;

    const measure = () => {
      const nav = document.querySelector(".nav-inner");
      headerBottom = nav ? nav.getBoundingClientRect().bottom : 86;
      if (line) line.style.top = `${Math.round(headerBottom + 4)}px`;
    };

    // ---- depth stack (home page, desktop) ---------------------------------------------------
    let layers: Layer[] = [];
    let stackRO: ResizeObserver | null = null;

    const layoutStack = () => {
      const vh = window.innerHeight;
      for (const L of layers) {
        if (!L.sticky) continue;
        const h = L.el.offsetHeight;
        // a tall section pins when its bottom reaches the viewport bottom, a short one at the top
        L.el.style.top = `${Math.min(0, vh - h)}px`;
        L.el.style.transformOrigin = `50% ${h > vh ? h - vh / 2 : h / 2}px`;
      }
      schedule();
    };

    const teardownStack = () => {
      stackRO?.disconnect();
      stackRO = null;
      for (const { el, shade } of layers) {
        shade.remove();
        el.classList.remove("stack-layer");
        ["position", "z-index", "top", "transform", "transform-origin", "visibility", "will-change"].forEach((p) =>
          el.style.removeProperty(p),
        );
      }
      layers = [];
    };

    let stackSig = "";
    const sectionSig = () =>
      Array.from(main.children)
        .filter((e) => e.tagName === "SECTION" && !e.matches(SKIP))
        .map((e, i) => e.id || String(i))
        .join("|");
    const buildStack = () => {
      teardownStack();
      stackSig = sectionSig();
      if (reduce || window.innerWidth < 900 || !main.querySelector(":scope > .hero-section")) return;
      const secs = Array.from(main.children).filter(
        (e): e is HTMLElement =>
          e instanceof HTMLElement && e.tagName === "SECTION" && !e.classList.contains("hero-section") && !e.matches(SKIP),
      );
      if (secs.length < 2) return;
      stackRO = new ResizeObserver(layoutStack);
      secs.forEach((el, i) => {
        const shade = document.createElement("div");
        shade.className = "stack-shade";
        shade.setAttribute("aria-hidden", "true");
        el.appendChild(shade);
        el.classList.add("stack-layer");
        const sticky = i < secs.length - 1;
        el.style.position = sticky ? "sticky" : "relative";
        el.style.zIndex = String(2 + i);
        layers.push({ el, shade, sticky, q: -1 });
        stackRO!.observe(el);
      });
      layoutStack();
    };

    /** Where an element sits in the normal flow, ignoring the stacking offset of pinned sections. */
    const naturalTop = (el: HTMLElement) => {
      const sec = layers.find((L) => L.el === el || L.el.contains(el))?.el;
      if (!sec) return el.getBoundingClientRect().top + window.scrollY;
      let y = main.getBoundingClientRect().top + window.scrollY;
      for (let s = main.firstElementChild as HTMLElement | null; s && s !== sec; s = s.nextElementSibling as HTMLElement | null) {
        y += s.offsetHeight;
      }
      if (el === sec) return y;
      return y + (el.getBoundingClientRect().top - sec.getBoundingClientRect().top);
    };

    const updateStack = (vh: number) => {
      for (let i = 0; i < layers.length - 1; i++) {
        const L = layers[i];
        const next = layers[i + 1];
        if (!L || !next) continue;
        const q = clamp((vh - next.el.getBoundingClientRect().top) / vh);
        if (q === L.q) continue;
        L.q = q;
        const s = L.el.style;
        if (q <= 0) {
          s.transform = "";
          s.willChange = "";
          s.visibility = "";
          L.shade.style.opacity = "0";
        } else if (q >= 1) {
          s.visibility = "hidden"; // fully covered: stop painting it
          s.willChange = "";
        } else {
          s.visibility = "";
          s.willChange = "transform";
          s.transform = `scale(${(1 - 0.07 * q).toFixed(4)}) translate3d(0, ${(-q * 20).toFixed(1)}px, 0)`;
          L.shade.style.opacity = (q * 0.72).toFixed(3);
        }
      }
    };

    // ---- header portal (sink) ----------------------------------------------------------------
    /** Final "inside the header" state for an element that has gone off the top: no layer kept alive. */
    const settle = (el: HTMLElement) => {
      el.style.removeProperty("will-change");
      el.style.translate = "0 -36px";
      el.style.scale = "0.91";
      el.style.filter = "opacity(0)";
      active.add(el);
    };
    /** After a big jump (anchor, router, scrollbar) elements outside the live band may hold stale state. */
    const sweep = () => {
      const lim = headerBottom + ZONE + 60;
      const settled = window.scrollY >= 140;
      for (const el of items) {
        if (live.has(el)) continue;
        const r = el.getBoundingClientRect();
        if (r.top > lim) {
          if (active.has(el)) {
            release(el);
            active.delete(el);
          }
        } else if (r.bottom < 0 && settled) {
          settle(el);
        }
      }
    };
    let lastY = window.scrollY;

    const frame = () => {
      raf = 0;
      const vh = window.innerHeight;
      const g = clamp(window.scrollY / 140);
      if (Math.abs(window.scrollY - lastY) > vh * 0.8) sweep();
      lastY = window.scrollY;
      if (band) band.style.opacity = g.toFixed(2);
      let feed = 0;
      if (!reduce) {
        for (const el of live) {
          const r = el.getBoundingClientRect();
          const p = g > 0 ? clamp((headerBottom + ZONE - r.top) / (ZONE + r.height * 0.9)) * g : 0;
          if (p < 0.004) {
            if (active.has(el)) {
              release(el);
              active.delete(el);
            }
            continue;
          }
          const e = p * p * (3 - 2 * p);
          el.style.willChange = "translate, scale, filter";
          el.style.translate = `0 ${(-e * 36).toFixed(1)}px`;
          el.style.scale = (1 - 0.09 * e).toFixed(3);
          const blur = soft.get(el) ? "" : ` blur(${(e * 5).toFixed(1)}px)`;
          el.style.filter = `opacity(${(1 - Math.pow(e, 1.2)).toFixed(3)})${blur}`;
          active.add(el);
          if (p > 0.04 && p < 0.96) feed++;
        }
        updateStack(vh);
      }
      if (line) line.style.opacity = (Math.min(1, feed / 3) * g).toFixed(2);
    };
    const schedule = () => {
      if (!raf) raf = requestAnimationFrame(frame);
    };

    const setupBand = () => {
      bandIO?.disconnect();
      live.clear();
      const bottomCut = Math.max(0, window.innerHeight - (headerBottom + ZONE + 60));
      bandIO = new IntersectionObserver(
        (entries) => {
          for (const en of entries) {
            const el = en.target as HTMLElement;
            if (en.isIntersecting) {
              live.add(el);
            } else {
              live.delete(el);
              if (en.boundingClientRect.top > 0) {
                // left towards the bottom (scrolling back up): hand the element back untouched
                if (active.has(el)) {
                  release(el);
                  active.delete(el);
                }
              } else if (window.scrollY >= 140) {
                settle(el); // went up into the header: stays hidden there without keeping a layer alive
              }
            }
          }
          schedule();
        },
        { rootMargin: `0px 0px -${bottomCut}px 0px`, threshold: 0 },
      );
      items.forEach((i) => bandIO!.observe(i));
    };

    // ---- directional reveals ----------------------------------------------------------------
    const rvDone = new WeakSet<HTMLElement>();
    const timers = new Set<number>();
    const revealIO = reduce
      ? null
      : new IntersectionObserver(
          (entries) => {
            for (const en of entries) {
              if (!en.isIntersecting) continue;
              const k = en.target as HTMLElement;
              revealIO!.unobserve(k);
              k.classList.add("rv-in");
              // hand the element back to its own CSS (hover lifts etc.) once the entrance is over
              const t = window.setTimeout(() => {
                timers.delete(t);
                endReveal(k);
              }, 1800);
              timers.add(t);
            }
          },
          { threshold: 0.12, rootMargin: "0px 0px -6% 0px" },
        );

    const scanReveal = () => {
      if (!revealIO) return;
      const vh = window.innerHeight;
      const small = window.innerWidth < 700;
      type Plan = { k: HTMLElement; dir: "l" | "r" | "u"; delay: number };
      const plans: Plan[] = [];
      // phase 1: read layout only
      main.querySelectorAll<HTMLElement>(GRIDS).forEach((c) => {
        if (c.closest(SKIP) || c.closest(".hero-section") || c.closest(".stack-shade")) return;
        const kids = Array.from(c.children).filter((k): k is HTMLElement => {
          if (!(k instanceof HTMLElement) || rvDone.has(k) || k.classList.contains("stack-shade")) return false;
          if (k.hasAttribute("data-rv") || k.style.opacity || k.style.transform) return false; // framer-motion owns it
          const pos = getComputedStyle(k).position;
          return pos !== "absolute" && pos !== "fixed" && pos !== "sticky";
        });
        if (kids.length < 2 || kids.length > 24) return;
        const cr = c.getBoundingClientRect();
        const cx = cr.left + cr.width / 2;
        const rects = kids.map((k) => k.getBoundingClientRect());
        const lefts = [...new Set(rects.map((r) => Math.round(r.left / 24)))].sort((a, b) => a - b);
        const tops = [...new Set(rects.map((r) => Math.round(r.top / 24)))].sort((a, b) => a - b);
        kids.forEach((k, i) => {
          rvDone.add(k);
          const r = rects[i];
          if (!r || r.top < vh * 0.92) return; // already on screen: never hide it
          const dx = (r.left + r.width / 2 - cx) / Math.max(1, cr.width);
          const dir = lefts.length >= 2 ? (dx < -0.1 ? "l" : dx > 0.1 ? "r" : "u") : "u";
          const col = lefts.indexOf(Math.round(r.left / 24));
          const row = tops.indexOf(Math.round(r.top / 24));
          const delay = lefts.length >= 2 ? col * 0.08 + row * 0.04 : Math.min(i, 5) * 0.05;
          plans.push({ k, dir, delay: Math.min(0.45, delay) });
        });
      });
      // phase 2: write
      const off = small ? 22 : 56;
      for (const { k, dir, delay } of plans) {
        k.style.setProperty("--rx", dir === "l" ? `${-off}px` : dir === "r" ? `${off}px` : "0px");
        k.style.setProperty("--ry", dir === "u" ? `${small ? 24 : 40}px` : "12px");
        k.style.setProperty("--rs", dir === "u" && !small ? "0.95" : "1");
        k.style.setProperty("--rd", `${delay.toFixed(2)}s`);
        k.setAttribute("data-rv", "");
        revealIO.observe(k);
      }
    };

    // ---- card rings: only cards in view spin, and only with a fine pointer -------------------
    const ringIO =
      reduce || !fine
        ? null
        : new IntersectionObserver(
            (entries) => {
              for (const en of entries) (en.target as HTMLElement).classList.toggle("ring-live", en.isIntersecting);
            },
            { rootMargin: "80px 0px" },
          );
    const scanRings = () => {
      if (!ringIO) return;
      ringIO.disconnect();
      main.querySelectorAll<HTMLElement>(RING).forEach((c) => ringIO.observe(c));
    };

    const rescan = () => {
      if (sectionSig() !== stackSig) buildStack();
      active.forEach(release);
      active.clear();
      items = reduce ? [] : collect(main);
      items.forEach((el) => soft.set(el, !fine || el.tagName === "IMG" || el.tagName === "FIGURE" || !!el.querySelector("img")));
      measure();
      setupBand();
      scanReveal();
      scanRings();
      sweep();
      schedule();
    };

    // ---- smooth wheel scrolling -------------------------------------------------------------
    const smooth = !reduce && fine;
    let target = window.scrollY;
    let current = target;
    let lastSet = target;
    let anim = 0;
    let lastT = 0;
    const maxScroll = () => Math.max(0, root.scrollHeight - window.innerHeight);
    const locked = () =>
      getComputedStyle(root).overflowY === "hidden" || getComputedStyle(document.body).overflowY === "hidden";

    const step = (t: number) => {
      const dt = Math.min(64, lastT ? t - lastT : 16.7);
      lastT = t;
      current += (target - current) * (1 - Math.pow(1 - 0.095, dt / 16.67));
      if (Math.abs(target - current) < 0.4) current = target;
      lastSet = current;
      window.scrollTo({ top: current, left: 0, behavior: "instant" as ScrollBehavior });
      if (current !== target) {
        anim = requestAnimationFrame(step);
      } else {
        anim = 0;
        lastT = 0;
      }
    };
    const run = () => {
      if (!anim) anim = requestAnimationFrame(step);
    };

    const onWheel = (e: WheelEvent) => {
      if (e.defaultPrevented || e.ctrlKey || e.metaKey) return;
      if (Math.abs(e.deltaX) > Math.abs(e.deltaY) || e.shiftKey) return;
      if (locked()) return;
      // let nested scrollable areas (menus, textareas) scroll on their own
      for (let n = e.target as HTMLElement | null; n && n !== document.body; n = n.parentElement) {
        const oy = getComputedStyle(n).overflowY;
        if ((oy === "auto" || oy === "scroll") && n.scrollHeight > n.clientHeight + 1) return;
      }
      e.preventDefault();
      if (!anim) target = current = lastSet = window.scrollY;
      const unit = e.deltaMode === 1 ? 32 : e.deltaMode === 2 ? window.innerHeight : 1;
      target = clamp(target + e.deltaY * unit, 0, maxScroll());
      run();
    };

    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
      const a = (e.target as HTMLElement | null)?.closest?.('a[href^="#"]') as HTMLAnchorElement | null;
      if (!a) return;
      const id = decodeURIComponent(a.getAttribute("href")!.slice(1));
      const el = id ? document.getElementById(id) : null;
      if (!el) return;
      e.preventDefault();
      if (!anim) target = current = lastSet = window.scrollY;
      const margin = parseFloat(getComputedStyle(el).scrollMarginTop) || 0;
      target = clamp(naturalTop(el) - margin, 0, maxScroll());
      history.pushState(null, "", `#${id}`);
      run();
    };

    const onScroll = () => {
      // a scroll we did not make (scrollbar drag, keyboard, router): take over from there
      if (smooth && Math.abs(window.scrollY - lastSet) > 1.5) {
        if (anim) cancelAnimationFrame(anim);
        anim = 0;
        lastT = 0;
        target = current = lastSet = window.scrollY;
      }
      schedule();
    };

    let resizeTimer = 0;
    const onResize = () => {
      window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(() => {
        measure();
        setupBand();
        buildStack();
        schedule();
      }, 150);
    };

    if (smooth) {
      root.classList.add("smooth-scroll");
      window.addEventListener("wheel", onWheel, { passive: false });
      window.addEventListener("click", onClick);
    }
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onResize);

    buildStack();
    rescan();
    // content that mounts later (lazy images, accordions) is picked up too
    let timer = 0;
    const mo = new MutationObserver((records) => {
      // our own shade layers are not content
      if (records.every((r) => [...r.addedNodes, ...r.removedNodes].every((n) => (n as HTMLElement).classList?.contains("stack-shade")))) return;
      window.clearTimeout(timer);
      timer = window.setTimeout(rescan, 250);
    });
    mo.observe(main, { childList: true, subtree: true });

    return () => {
      mo.disconnect();
      bandIO?.disconnect();
      revealIO?.disconnect();
      ringIO?.disconnect();
      main.querySelectorAll(".ring-live").forEach((c) => c.classList.remove("ring-live"));
      window.clearTimeout(timer);
      window.clearTimeout(resizeTimer);
      timers.forEach((t) => window.clearTimeout(t));
      if (raf) cancelAnimationFrame(raf);
      if (anim) cancelAnimationFrame(anim);
      window.removeEventListener("wheel", onWheel);
      window.removeEventListener("click", onClick);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onResize);
      root.classList.remove("smooth-scroll");
      active.forEach(release);
      main.querySelectorAll<HTMLElement>("[data-rv]").forEach(endReveal);
      teardownStack();
    };
  }, [pathname]);

  return (
    <>
      {/* progressive blur band under the header: content dissolves into it */}
      <div className="header-sink" ref={bandRef} aria-hidden="true" />
      {/* glow line along the header's lower edge, lit while content passes through */}
      <div className="header-portal" ref={lineRef} aria-hidden="true" />
    </>
  );
}
