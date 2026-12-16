import {
  forwardRef,
  useCallback,
  useEffect,
  useId,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useReducedMotion } from "framer-motion";
import { ArrowUpRight } from "lucide-react";

import { orbitSymbol } from "../lib/images";
import { FOUNDED_YEAR, LAUNCH_YEAR } from "./legacy-experience";

/* ------------------------------------------------------------------ */
/* Opening animation                                                   */
/*                                                                     */
/* 1. "play": the years run 2003 -> launch year, a snake runs along    */
/*    the bottom line.                                                 */
/* 2. "open": the final year becomes a window (SVG mask) and the       */
/*    camera zooms into it, so the home page opens out of the number.  */
/*                                                                     */
/* Performance rules: only transform / opacity are animated, there is  */
/* no blur, no backdrop-filter, no infinite CSS loop, and the home     */
/* page underneath is not painted while the intro plays.               */
/* ------------------------------------------------------------------ */

const LEAD_MS = 1100; // build-in time on the founding year before the years start to run
const RUN_MS = 7600; // 2003 -> final year (slower than before on purpose)
const HOLD_MS = 900; // rest on the final year before the reveal
const YEAR_CURVE = 1.2; // slightly brisk first years, eases off near the end

const BASE_STOPS = [2003, 2010, 2015, 2020, 2025];
const ERA_STARTS = [2003, 2005, 2010, 2015, 2020, 2025];
const bgSrc = (i: number) => `/images/intro/bg-${i}.webp`;
const cardSrc = (i: number) => `/images/intro/era-${i}.webp`;

const FACTS = [
  { title: "Established 2003", text: "A company identity rooted in an established history." },
  { title: "Professional standards", text: "SIA Approved Contractor Scheme." },
  {
    title: "UK-wide presence",
    text: "London to Leeds, Bradford, Darlington, Newcastle, Middlesbrough, Hull and York.",
  },
];

const displayYear = () => Math.max(new Date().getFullYear(), LAUNCH_YEAR);
const useIsoLayoutEffect = typeof window !== "undefined" ? useLayoutEffect : useEffect;

/* ------------------------------------------------------------------ */
/* Big year                                                            */
/* ------------------------------------------------------------------ */

function Digits({ value }: { value: number }) {
  const text = String(value);
  return (
    <span className="yi-num" aria-label={text}>
      {text.split("").map((d, i) => (
        // the key includes the digit, so only digits that change re-mount and play their small entrance
        <span
          className="yi-col"
          key={`${i}-${d}`}
          aria-hidden="true"
          style={{ ["--i" as string]: i }}
        >
          {d}
        </span>
      ))}
    </span>
  );
}

/* ------------------------------------------------------------------ */
/* Snake: a long, tapering body that winds along the bottom line       */
/* ------------------------------------------------------------------ */

const SNAKE_H = 40;
const SNAKE_MID = SNAKE_H / 2;
const SNAKE_AMP = 12;
// each layer is a dash of the same path that ends at the head: long+thin, medium, short+thick (a tapering tail)
const BODIES = [
  { len: 0.46, width: 14, opacity: 0.16 },
  { len: 0.46, width: 3, opacity: 0.95 },
  { len: 0.28, width: 5.5, opacity: 1 },
  { len: 0.13, width: 8, opacity: 1 },
];

type SnakeHandle = { set: (p: number) => void };

function snakePath(w: number) {
  const waves = w < 520 ? 7 : w < 900 ? 10 : 14;
  const seg = w / waves;
  let d = `M0 ${SNAKE_MID}`;
  let prevY = SNAKE_MID;
  for (let i = 0; i < waves; i++) {
    const x0 = i * seg;
    const x1 = (i + 1) * seg;
    const y1 = i % 2 === 0 ? SNAKE_MID - SNAKE_AMP : SNAKE_MID + SNAKE_AMP;
    d += ` C${(x0 + seg / 2).toFixed(1)} ${prevY} ${(x0 + seg / 2).toFixed(1)} ${y1} ${x1.toFixed(1)} ${y1}`;
    prevY = y1;
  }
  return d;
}

const Snake = forwardRef<SnakeHandle, { stops: { year: number; at: number }[]; year: number }>(
  function Snake({ stops, year }, ref) {
    const gradId = useId().replace(/:/g, "");
    const boxRef = useRef<HTMLDivElement>(null);
    const headRef = useRef<HTMLSpanElement>(null);
    const trackRef = useRef<SVGPathElement>(null);
    const bodyRefs = useRef<(SVGPathElement | null)[]>([]);
    const lenRef = useRef(0);
    const pRef = useRef(0);
    const [w, setW] = useState(0);

    useEffect(() => {
      const el = boxRef.current;
      if (!el) return;
      const measure = () => setW(Math.round(el.clientWidth));
      measure();
      const ro = new ResizeObserver(measure);
      ro.observe(el);
      return () => ro.disconnect();
    }, []);

    const d = useMemo(() => (w > 0 ? snakePath(w) : ""), [w]);

    const apply = useCallback((p: number) => {
      const L = lenRef.current;
      if (!L) return;
      const head = Math.min(1, Math.max(0, p)) * L;
      BODIES.forEach((b, i) => {
        const el = bodyRefs.current[i];
        if (!el) return;
        const vis = Math.min(head, b.len * L);
        el.style.strokeDasharray = `${vis.toFixed(1)} ${(L + 20).toFixed(1)}`;
        el.style.strokeDashoffset = `${(-(head - vis)).toFixed(1)}`;
        el.style.opacity = head < 1 ? "0" : String(b.opacity);
      });
      const pt = trackRef.current?.getPointAtLength(head);
      if (pt && headRef.current)
        headRef.current.style.transform = `translate3d(${(pt.x - 8).toFixed(1)}px, ${(pt.y - 8).toFixed(1)}px, 0)`;
    }, []);

    // after a resize the path is new: measure it again and redraw at the same progress
    useIsoLayoutEffect(() => {
      lenRef.current = trackRef.current?.getTotalLength() ?? 0;
      apply(pRef.current);
    }, [d, apply]);

    useImperativeHandle(
      ref,
      () => ({
        set: (p: number) => {
          pRef.current = p;
          apply(p);
        },
      }),
      [apply],
    );

    return (
      <div className="yi-snake">
        <div className="yi-snake-box" ref={boxRef}>
          {w > 0 && (
            <svg
              width={w}
              height={SNAKE_H}
              viewBox={`0 0 ${w} ${SNAKE_H}`}
              aria-hidden="true"
              focusable="false"
            >
              <defs>
                <linearGradient
                  id={gradId}
                  gradientUnits="userSpaceOnUse"
                  x1="0"
                  y1="0"
                  x2={w}
                  y2="0"
                >
                  <stop offset="0" stopColor="#087fe5" />
                  <stop offset="0.55" stopColor="#21c7e9" />
                  <stop offset="1" stopColor="#78d52c" />
                </linearGradient>
              </defs>
              <path
                ref={trackRef}
                d={d}
                fill="none"
                stroke="rgba(150,220,255,0.2)"
                strokeWidth="2"
                strokeLinecap="round"
              />
              {BODIES.map((b, i) => (
                <path
                  key={i}
                  ref={(el) => {
                    bodyRefs.current[i] = el;
                  }}
                  d={d}
                  fill="none"
                  stroke={`url(#${gradId})`}
                  strokeWidth={b.width}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  style={{ opacity: 0 }}
                />
              ))}
            </svg>
          )}
          <span className="yi-snake-head" ref={headRef} />
        </div>
        <div className="yi-snake-labels" aria-hidden="true">
          {stops.map((s, i) => (
            <span
              key={s.year}
              className="yi-snake-label"
              data-edge={i === 0 ? "start" : i === stops.length - 1 ? "end" : undefined}
              data-mini={s.year === 2010 || s.year === 2025 ? "skip" : undefined}
              data-reached={year >= s.year ? "true" : undefined}
              style={{ left: `${s.at * 100}%` }}
            >
              {s.year}
            </span>
          ))}
        </div>
      </div>
    );
  },
);

/* ------------------------------------------------------------------ */
/* Main                                                                */
/* ------------------------------------------------------------------ */

type Hole = {
  cx: number;
  cy: number;
  fs: number;
  ff: string;
  fw: string;
  scale: number;
  ox: number;
  oy: number;
  dx: number;
  dy: number;
};

export function YearsIntro() {
  const reduce = useReducedMotion();
  const maskId = useId().replace(/:/g, "");
  const [finalYear, setFinalYear] = useState(() => displayYear());
  const [year, setYear] = useState(FOUNDED_YEAR);
  const [phase, setPhase] = useState<"play" | "open" | "gone">("play");
  const [hole, setHole] = useState<Hole | null>(null);
  const photoRef = useRef<HTMLDivElement>(null);
  const numRef = useRef<HTMLDivElement>(null);
  const snakeRef = useRef<SnakeHandle>(null);
  const phaseRef = useRef(phase);
  phaseRef.current = phase;

  // visitors who ask for reduced motion go straight to the home page
  useEffect(() => {
    if (reduce) setPhase("gone");
  }, [reduce]);

  // no scrolling while the intro is on screen
  useEffect(() => {
    if (phase === "gone") return;
    const html = document.documentElement;
    const prev = html.style.overflow;
    html.style.overflow = "hidden";
    return () => {
      html.style.overflow = prev;
    };
  }, [phase]);

  // the home page underneath is not painted while the years run (see styles.css), so the device only draws the intro
  useEffect(() => {
    if (reduce) return;
    const html = document.documentElement;
    html.dataset["yi"] = "play";
    return () => {
      delete html.dataset["yi"];
    };
  }, [reduce]);

  const open = useCallback(() => {
    if (phaseRef.current !== "play") return;
    delete document.documentElement.dataset["yi"];
    // the window in the mask is placed exactly where the number is on screen right now
    const el = numRef.current;
    if (el) {
      const r = el.getBoundingClientRect();
      const cs = getComputedStyle(el);
      const fs = parseFloat(cs.fontSize) || 160;
      const big = Math.max(window.innerWidth, window.innerHeight);
      const cx = r.left + r.width / 2;
      const cy = r.top + r.height / 2;
      // zoom point: on the left stroke of the "0", so the window grows out of solid letter shape
      const ox = cx - fs * 0.53;
      setHole({
        cx,
        cy,
        ox,
        oy: cy,
        // while it grows, the zoom point also glides to the middle of the screen, so the opening is centred
        dx: window.innerWidth / 2 - ox,
        dy: window.innerHeight / 2 - cy,
        fs,
        ff: cs.fontFamily,
        fw: cs.fontWeight,
        scale: Math.min(110, Math.max(24, (big / (fs * 0.11)) * 1.05)),
      });
    }
    setPhase("open");
  }, []);
  const openRef = useRef(open);
  openRef.current = open;

  // time-driven years + snake + photo card
  useEffect(() => {
    if (reduce) return;
    const end = displayYear();
    const span = end - FOUNDED_YEAR;
    setFinalYear(end);
    let raf = 0;
    let hold = 0;
    let startAt = 0;
    const tick = (now: number) => {
      if (phaseRef.current !== "play") return;
      if (!startAt) startAt = now;
      const t = Math.min(1, Math.max(0, (now - startAt - LEAD_MS) / RUN_MS));
      const u = Math.pow(t, 1 / YEAR_CURVE);
      const y = FOUNDED_YEAR + Math.min(span, Math.floor(u * (span + 1)));
      setYear((prev) => (prev === y ? prev : y));
      snakeRef.current?.set(u);
      const eased = t * 0.6 + t * t * (3 - 2 * t) * 0.4;
      photoRef.current?.style.setProperty("--p", eased.toFixed(4));
      if (t < 1) {
        raf = requestAnimationFrame(tick);
      } else {
        // the page can start to paint now: the screen is still, so a small hitch is not visible
        delete document.documentElement.dataset["yi"];
        hold = window.setTimeout(() => openRef.current(), HOLD_MS);
      }
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      window.clearTimeout(hold);
    };
  }, [reduce]);

  // safety net: whatever happens with the animation events, the overlay never stays
  useEffect(() => {
    if (phase !== "open") return;
    const id = window.setTimeout(() => setPhase("gone"), 2600);
    return () => window.clearTimeout(id);
  }, [phase]);

  const stops = useMemo(() => [...BASE_STOPS, finalYear], [finalYear]);
  const labelStops = useMemo(
    () =>
      stops.map((s) => ({
        year: s,
        at: (s - FOUNDED_YEAR) / Math.max(1, finalYear - FOUNDED_YEAR),
      })),
    [stops, finalYear],
  );

  let stop = 0;
  stops.forEach((st, i) => {
    if (year >= st) stop = i;
  });
  let era = 0;
  ERA_STARTS.forEach((st, i) => {
    if (year >= st) era = i;
  });
  const elapsed = year - FOUNDED_YEAR;
  const isLast = year >= finalYear;
  const fact = FACTS[stop % FACTS.length] ?? FACTS[0]!;

  if (phase === "gone") return null;

  const digits = String(finalYear).split("");

  return (
    <section
      className="years-intro"
      id="years-intro"
      aria-label={`ESSL, established ${FOUNDED_YEAR}`}
      data-phase={phase}
    >
      <div className="yi-scene">
        <img key={`bg-${era}`} className="yi-bg-img" src={bgSrc(era)} alt="" decoding="async" />
        <div className="yi-veil" aria-hidden="true" />

        <div className="yi-stage">
          <header className="yi-head">
            <img className="yi-logo" src={orbitSymbol.url} alt="ESSL, European Security Services" />
            <div className="yi-head-text">
              <p className="legacy-est yi-est">
                <span className="legacy-est-line" /> Established {FOUNDED_YEAR}
              </p>
              <h2 className="yi-title">
                <span className="yi-t1">
                  {["A", "Legacy", "of", "Protection."].map((w, i) => (
                    <i className="yi-w" key={w} style={{ ["--w" as string]: i }}>
                      {w}
                    </i>
                  ))}{" "}
                </span>
                <span className="yi-t2">
                  {["Built", "on", "Experience."].map((w, i) => (
                    <i className="yi-w" key={w} style={{ ["--w" as string]: i + 4 }}>
                      {w}
                    </i>
                  ))}
                </span>
              </h2>
            </div>
            <button type="button" className="yi-skip" onClick={open}>
              Skip intro <ArrowUpRight size={13} aria-hidden="true" />
            </button>
          </header>

          <div className="yi-body">
            <span className="yi-ring" key={`ring-${stop}`} aria-hidden="true" />
            <div
              className="yi-year"
              aria-hidden="true"
              data-last={isLast ? "true" : undefined}
              style={{ ["--yi-photo" as string]: `url(${bgSrc(era)})` }}
            >
              <span className="yi-glow" />
              <div ref={numRef} className="yi-numwrap">
                <Digits value={year} />
              </div>
            </div>

            <div className="yi-travel" aria-hidden="true">
              <div className="yi-photo" ref={photoRef}>
                <div className="yi-photo-frame">
                  <img
                    key={`card-${era}`}
                    className="yi-photo-img"
                    src={cardSrc(era)}
                    alt=""
                    decoding="async"
                  />
                  <span className="yi-photo-shade" />
                  <div className="yi-photo-meta">
                    <span className="yi-photo-chip">{year}</span>
                    <span className="yi-photo-cap">ESSL · Since {FOUNDED_YEAR}</span>
                  </div>
                </div>
              </div>
            </div>

            <div className="yi-cards" key={`cards-${stop}`}>
              <article className="yi-card yi-card-years">
                <span className="yi-tag">{elapsed === 0 ? "Day one" : "Years of protection"}</span>
                <strong>{elapsed === 0 ? "Est." : elapsed}</strong>
                <span className="yi-sub">
                  {elapsed === 0 ? String(FOUNDED_YEAR) : `since ${FOUNDED_YEAR}`}
                </span>
              </article>

              {isLast ? (
                <article className="yi-card yi-card-main yi-card-cta">
                  <p>Professional security shaped by experience, standards and commitment.</p>
                  <a
                    className="button button-primary yi-cta"
                    href="#about"
                    onClick={(e) => {
                      e.preventDefault();
                      open();
                    }}
                  >
                    <span>Discover the ESSL Difference</span>{" "}
                    <ArrowUpRight size={15} aria-hidden="true" />
                  </a>
                </article>
              ) : (
                <article className="yi-card yi-card-main yi-card-fact">
                  <span className="yi-tag">ESSL</span>
                  <h3>{fact.title}</h3>
                  <p>{fact.text}</p>
                </article>
              )}
            </div>
          </div>

          <Snake ref={snakeRef} stops={labelStops} year={year} />
        </div>
      </div>

      {phase === "open" && hole && (
        <svg
          className="yi-portal"
          width="100%"
          height="100%"
          aria-hidden="true"
          focusable="false"
          onAnimationEnd={(e) => {
            if (e.animationName === "yi-zoom") setPhase("gone");
          }}
        >
          <defs>
            <mask id={maskId} maskUnits="userSpaceOnUse" x="0" y="0" width="100%" height="100%">
              <rect width="100%" height="100%" fill="#fff" />
              <g
                className="yi-hole"
                style={{
                  transformOrigin: `${hole.ox}px ${hole.oy}px`,
                  ["--yi-s" as string]: hole.scale,
                  ["--yi-dx" as string]: `${hole.dx.toFixed(1)}px`,
                  ["--yi-dy" as string]: `${hole.dy.toFixed(1)}px`,
                }}
              >
                {digits.map((dg, i) => (
                  <text
                    key={i}
                    x={hole.cx + (i - (digits.length - 1) / 2) * hole.fs * 0.62}
                    y={hole.cy}
                    textAnchor="middle"
                    dominantBaseline="central"
                    fill="#000"
                    fontSize={hole.fs}
                    fontFamily={hole.ff}
                    fontWeight={hole.fw}
                  >
                    {dg}
                  </text>
                ))}
              </g>
            </mask>
          </defs>
          <rect
            className="yi-dark"
            width="100%"
            height="100%"
            fill="#050810"
            mask={`url(#${maskId})`}
          />
        </svg>
      )}
    </section>
  );
}
