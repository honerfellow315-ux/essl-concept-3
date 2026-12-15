import { memo, useEffect, useMemo, useRef, useState } from "react";
import {
  AnimatePresence,
  motion,
  useMotionValue,
  useMotionValueEvent,
  useReducedMotion,
  useScroll,
  useTransform,
  type MotionValue,
} from "framer-motion";
import { ArrowUpRight } from "lucide-react";

import { AREAS, COAST, COVERAGE_H, COVERAGE_W, LONDON_AREAS, LONDON_H, LONDON_W, OFFICES, REGION_ANCHOR, REGION_COUNTS } from "../lib/uk-coverage";
import { aboutCompanyImage, constructionImage, eventsImage, heroImage, retailImage } from "../lib/images";

/** Confirmed founding year. Elapsed years are always derived from this value. */
export const FOUNDED_YEAR = 2003;
/** Planned launch year. The site never shows an earlier year; from 2028 onward it follows the real calendar year. */
export const LAUNCH_YEAR = 2027;
const displayYear = () => Math.max(new Date().getFullYear(), LAUNCH_YEAR);

/** The years the journey skips through. The final stop is always the display year. */
const BASE_STOPS = [2003, 2010, 2015, 2020, 2025];

/**
 * OPTIONAL, CLIENT-CONFIRMED MILESTONES. Leave empty until the client supplies verified facts.
 * An entry here replaces the supporting card for that stop year (must be one of the stops above).
 * Example: 2010: { title: "…", text: "…" }
 */
const MILESTONES: Record<number, { title: string; text: string }> = {};

const PHOTOS = [heroImage, aboutCompanyImage, constructionImage, eventsImage, retailImage];
const FACTS = [
  { title: "Established 2003", text: "A company identity rooted in an established history." },
  { title: "Professional standards", text: "SIA Approved Contractor Scheme." },
  { title: "UK-wide presence", text: "London to Leeds, Bradford, Darlington, Newcastle, Middlesbrough, Hull and York." },
];

const MAP_END = 0.29; // scroll progress where the map hands over to the years
const YEARS_LEAD = 0.05; // share of the years act that holds on the founding year before it starts moving
const YEARS_TAIL = 0.07; // share of the years act that holds on the final year
const YEAR_CURVE = 1.2; // 1 = steady pace; slightly above 1 = brisk first years that ease off near the launch year
const TICK = 56; // px between year ticks on the ruler

/** Maps scroll progress inside the years act (0..1) to a whole year. Accelerates as it goes. */
function yearFromProgress(v: number, from: number, to: number) {
  const t = Math.min(1, Math.max(0, (v - MAP_END) / (1 - MAP_END)));
  const u = Math.min(1, Math.max(0, (t - YEARS_LEAD) / (1 - YEARS_LEAD - YEARS_TAIL)));
  return from + Math.min(to - from, Math.floor(Math.pow(u, 1 / YEAR_CURVE) * (to - from + 1)));
}

/** Scroll thresholds that light up the coverage regions, in order. Names match REGION_COUNTS. */
const MAP_STEPS = [
  { at: 0.02, name: "Greater London" },
  { at: 0.07, name: "South East" },
  { at: 0.11, name: "South West" },
  { at: 0.15, name: "West Midlands" },
  { at: 0.19, name: "East Midlands" },
  { at: 0.22, name: "North West" },
  { at: 0.25, name: "North East" },
  { at: 0.275, name: "Scotland" },
];
const TOTAL_MANNED = Object.values(REGION_COUNTS).reduce((a, b) => a + b, 0);
const TOTAL_KEY = Object.values(AREAS).filter((a) => a.r && a.k).length;

/** Rolling year. Every digit is clipped to the hero photo, so the picture shows through the numerals. */
function Odometer({ value, instant }: { value: number; instant: boolean }) {
  const text = String(value);
  return (
    <span className="odo" aria-label={text}>
      {text.split("").map((d, i) => (
        <span className="odo-col" key={i} aria-hidden="true">
          <AnimatePresence initial={false} mode="popLayout">
            <motion.span
              key={d}
              className="odo-dg"
              style={{ ["--i" as string]: i }}
              initial={instant ? false : { y: "70%", opacity: 0 }}
              animate={{ y: "0%", opacity: 1 }}
              exit={{ y: instant ? "0%" : "-70%", opacity: 0 }}
              transition={{ duration: instant ? 0 : 0.3, ease: [0.22, 1, 0.36, 1] }}
            >
              {d}
            </motion.span>
          </AnimatePresence>
        </span>
      ))}
    </span>
  );
}

/* ------------------------------------------------------------------ */
/* Map act                                                             */
/* ------------------------------------------------------------------ */

/** Pixel nudges so neighbouring region labels never collide (dx, dy). */
const LABEL_NUDGE: Record<string, [number, number]> = {
  "Greater London": [62, 34],
  "South East": [-6, 64],
  "South West": [-56, 46],
  "West Midlands": [-34, 0],
  "North West": [-46, -6],
  "North East": [34, -18],
};

const REGION_INDEX = new Map(MAP_STEPS.map((m, i) => [m.name, i]));

/** The 117 real postcode-area shapes. Re-renders only when a new region lights up. */
const AREA_ROWS = (() => {
  const seen: Record<string, number> = {};
  return Object.entries(AREAS).map(([code, a]) => {
    const n = (seen[a.r] = (seen[a.r] ?? -1) + 1);
    return { code, a, n };
  });
})();

const Areas = memo(function Areas({ step }: { step: number }) {
  return (
    <g>
      {AREA_ROWS.map(({ code, a, n }) => {
        const i = a.r ? REGION_INDEX.get(a.r) : undefined;
        const on = i !== undefined && i < step;
        return (
          <path
            key={code}
            d={a.d}
            className={`lc-area${a.r ? "" : " is-out"}${a.k ? " is-key" : ""}`}
            data-on={on ? "true" : undefined}
            style={{ transitionDelay: on ? `${Math.min(n, 14) * 55}ms` : "0ms" }}
          />
        );
      })}
    </g>
  );
});

function RouteMap({ step, draw }: { step: number; draw: MotionValue<number> }) {
  const w = COVERAGE_W;
  const h = COVERAGE_H;
  const [lx, ly] = OFFICES["London"] ?? [0, 0];
  const [dx, dy] = OFFICES["Leeds"] ?? [0, 0];
  const arc = `M${lx} ${ly} Q${(lx + dx) / 2 - 46} ${(ly + dy) / 2} ${dx} ${dy}`;
  const live = Math.min(step, MAP_STEPS.length);
  const latest = MAP_STEPS[live - 1];
  const reached = MAP_STEPS.slice(0, live).map((m) => m.name);
  const manned = reached.reduce((n, r) => n + (REGION_COUNTS[r] ?? 0), 0);
  const keyHeld = Object.values(AREAS).filter((a) => a.k && reached.includes(a.r)).length;
  const latestPos = latest ? REGION_ANCHOR[latest.name] : undefined;
  const nudge = (latest && LABEL_NUDGE[latest.name]) || [0, 0];
  const londonOn = step >= 1;
  const leedsOn = step >= 6;
  return (
    <div className="lc-map-card" role="img" aria-label="Map of Great Britain showing the postcode areas ESSL covers for manned guarding, stewards and key holding, with offices in London and Leeds">
      <div className="lc-map-stage">
        <svg className="lc-map-base" viewBox={`0 0 ${w} ${h}`} aria-hidden="true">
          <path d={UK_GRID(w, h)} className="lc-map-grid" />
          <path d={COAST} className="lc-map-coast-soft" />
          <Areas step={step} />
          <path d={COAST} className="lc-map-coast" />
        </svg>
        <span className="lc-scan" aria-hidden="true" />
        <svg className="lc-map-route" viewBox={`0 0 ${w} ${h}`} aria-hidden="true">
          <path d={arc} className="lc-route-base" />
          <motion.path d={arc} className="lc-route-glow" style={{ pathLength: draw }} />
          <motion.path d={arc} className="lc-route-live" style={{ pathLength: draw }} />
          {step >= 3 && (
            <circle r="5" className="lc-courier">
              <animateMotion dur="5s" repeatCount="indefinite" path={arc} />
            </circle>
          )}
          {Object.entries(OFFICES).map(([name, [x, y]]) => {
            const on = name === "London" ? londonOn : leedsOn;
            return (
              <g key={name} className="lc-node" data-on={on ? "true" : undefined}>
                <circle cx={x} cy={y} r={9} className="lc-ring" />
                <circle cx={x} cy={y} r={9} className="lc-city is-hub" data-on={on ? "true" : undefined} />
              </g>
            );
          })}
        </svg>
        {latest && latestPos && (
          <span
            key={latest.name}
            className="lc-region-label"
            style={{
              left: `${(latestPos[0] / w) * 100}%`,
              top: `${(latestPos[1] / h) * 100}%`,
              ["--dx" as string]: `${nudge[0]}px`,
              ["--dy" as string]: `${nudge[1]}px`,
            }}
          >
            {latest.name}
            <b>{REGION_COUNTS[latest.name]}</b>
          </span>
        )}
        <span
          className="lc-city-label is-hub is-left"
          data-on={leedsOn ? "true" : undefined}
          style={{ left: `${(dx / w) * 100}%`, top: `${(dy / h) * 100}%` }}
        >
          Leeds office
        </span>
        <span
          className="lc-city-label is-hub is-left"
          data-on={londonOn ? "true" : undefined}
          style={{ left: `${(lx / w) * 100}%`, top: `${(ly / h) * 100}%` }}
        >
          London office
        </span>
        <span className="lc-pulse" style={{ left: `${(lx / w) * 100}%`, top: `${(ly / h) * 100}%` }} aria-hidden="true" />
      </div>

      <aside className="lc-panel" aria-hidden="true">
        <div className="lc-panel-head">
          <b>UK coverage</b>
          <span>
            <i /> Live · postcode areas
          </span>
        </div>

        <div className="lc-stat">
          <span className="lc-stat-label">Manned guarding &amp; stewards</span>
          <span className="lc-stat-num">
            <b>{manned}</b>/{TOTAL_MANNED}
          </span>
          <span className="lc-bar">
            <i className="is-blue" style={{ transform: `scaleX(${manned / TOTAL_MANNED})` }} />
          </span>
        </div>
        <div className="lc-stat">
          <span className="lc-stat-label">Key holding</span>
          <span className="lc-stat-num">
            <b>{keyHeld}</b>/{TOTAL_KEY}
          </span>
          <span className="lc-bar">
            <i className="is-green" style={{ transform: `scaleX(${keyHeld / TOTAL_KEY})` }} />
          </span>
        </div>

        <ul className="lc-regions">
          {MAP_STEPS.map((m, i) => (
            <li key={m.name} data-on={i < live ? "true" : undefined} data-now={i === live - 1 ? "true" : undefined}>
              <i />
              {m.name}
              <b>{REGION_COUNTS[m.name]}</b>
            </li>
          ))}
        </ul>

        <div className="lc-inset" data-on={londonOn ? "true" : undefined}>
          <span className="lc-inset-title">Greater London · London office</span>
          <svg viewBox={`0 0 ${LONDON_W} ${LONDON_H}`}>
            {Object.entries(LONDON_AREAS).map(([code, d]) => (
              <path key={code} d={d} className="lc-area is-key" data-on={londonOn ? "true" : undefined} />
            ))}
          </svg>
        </div>

        <span className="lc-legend">
          <i className="is-blue" /> Manned guarding <i className="is-green" /> + Key holding
        </span>
      </aside>
    </div>
  );
}

/** Faint lat/long style grid behind the map. */
function UK_GRID(w: number, h: number) {
  let d = "";
  for (let x = 0; x <= w; x += 106) d += `M${x} 0V${h}`;
  for (let y = 0; y <= h; y += 106) d += `M0 ${y}H${w}`;
  return d;
}

/* ------------------------------------------------------------------ */
/* Years act                                                           */
/* ------------------------------------------------------------------ */

function StopCards({ stop, year, isLast }: { stop: number; year: number; isLast: boolean }) {
  const elapsed = year - FOUNDED_YEAR;
  const milestone = MILESTONES[year];
  const fact = FACTS[stop % FACTS.length] ?? FACTS[0]!;
  const photo = PHOTOS[stop % PHOTOS.length] ?? heroImage;
  return (
    <motion.div
      className="lc-cards"
      initial="hidden"
      animate="show"
      exit="gone"
      variants={{ hidden: {}, show: { transition: { staggerChildren: 0.06 } }, gone: {} }}
    >
      <motion.article className="lc-card lc-card-years" variants={CARD}>
        <span className="lc-card-tag">{elapsed === 0 ? "Day one" : "Years of protection"}</span>
        <strong>{elapsed === 0 ? "Est." : elapsed}</strong>
        <span className="lc-card-sub">{elapsed === 0 ? String(FOUNDED_YEAR) : `since ${FOUNDED_YEAR}`}</span>
      </motion.article>

      <motion.article className="lc-card lc-card-photo" variants={CARD}>
        <img src={photo.url} alt="" width="320" height="200" loading="lazy" decoding="async" />
        <span className="lc-card-chip">{year}</span>
      </motion.article>

      {isLast ? (
        <motion.article className="lc-card lc-card-cta" variants={CARD}>
          <p>Professional security shaped by experience, standards and commitment.</p>
          <a className="button button-primary" href="#about">
            Discover the ESSL Difference <ArrowUpRight size={15} />
          </a>
        </motion.article>
      ) : (
        <motion.article className="lc-card lc-card-fact" variants={CARD}>
          <span className="lc-card-tag">{milestone ? "Milestone" : "ESSL"}</span>
          <h3>{milestone ? milestone.title : fact.title}</h3>
          <p>{milestone ? milestone.text : fact.text}</p>
        </motion.article>
      )}
    </motion.div>
  );
}

const CARD = {
  hidden: { opacity: 0, y: 34, scale: 0.9 },
  show: { opacity: 1, y: 0, scale: 1, transition: { duration: 0.42, ease: [0.22, 1, 0.36, 1] as const } },
  gone: { opacity: 0, y: -18, scale: 0.96, transition: { duration: 0.18 } },
};

function Ruler({ yearsList, idx }: { yearsList: number[]; idx: number }) {
  const stops = useMemo(() => new Set<number | undefined>([...BASE_STOPS, yearsList[yearsList.length - 1]]), [yearsList]);
  const pos = (idx + 0.5) * TICK;
  return (
    <div className="lc-ruler" aria-hidden="true">
      <div className="lc-ruler-track" style={{ transform: `translate3d(calc(50vw - ${pos}px), 0, 0)`, width: yearsList.length * TICK }}>
        <span className="lc-ruler-line" />
        <span className="lc-ruler-fill" style={{ width: pos }} />
        {yearsList.map((y, i) => (
          <i
            key={y}
            className="lc-tick"
            style={{ left: i * TICK + TICK / 2 }}
            data-stop={stops.has(y) ? "true" : undefined}
            data-reached={i <= idx ? "true" : undefined}
            data-active={i === idx ? "true" : undefined}
          >
            <b />
            <span>{y}</span>
          </i>
        ))}
      </div>
      <span className="lc-ruler-pointer" />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Main                                                                */
/* ------------------------------------------------------------------ */

export function LegacyExperience() {
  const reduce = useReducedMotion();
  const trackRef = useRef<HTMLDivElement>(null);
  const [currentYear, setCurrentYear] = useState(() => displayYear());
  useEffect(() => setCurrentYear(displayYear()), []);

  const finalYear = Math.max(currentYear, (BASE_STOPS[BASE_STOPS.length - 1] ?? 2025) + 1);
  const stops = useMemo(() => [...BASE_STOPS, finalYear], [finalYear]);
  const yearsList = useMemo(() => Array.from({ length: currentYear - FOUNDED_YEAR + 1 }, (_, i) => FOUNDED_YEAR + i), [currentYear]);

  const { scrollYProgress } = useScroll({ target: trackRef, offset: ["start start", "end end"] });
  const still = useMotionValue(1);
  const p = reduce ? still : scrollYProgress;

  // The only per-frame work: veil opacity, route draw and a hairline progress bar.
  // The veil never goes fully opaque, so the hero photograph stays alive behind the years.
  const veil = useTransform(p, [0, 0.24, 0.34], [0.35, 0.55, 0.86]);
  const draw = useTransform(p, [0.04, 0.19], [0, 1], { clamp: true });
  const bar = useTransform(p, [0, 1], [0, 1]);

  const compute = (v: number) => {
    const years = v >= MAP_END;
    const step = MAP_STEPS.filter((s) => v >= s.at).length;
    const y = years ? yearFromProgress(v, FOUNDED_YEAR, finalYear) : FOUNDED_YEAR;
    return { years, step, y, started: v > 0.012 };
  };
  const initial = compute(reduce ? 1 : 0);
  const [phaseYears, setPhaseYears] = useState(initial.years);
  const [mapStep, setMapStep] = useState(reduce ? MAP_STEPS.length : initial.step);
  const [year, setYear] = useState(initial.y);
  const apply = (v: number) => {
    const c = compute(v);
    setPhaseYears(c.years);
    setMapStep(c.step);
    setYear(c.y);
    // Tell the hero which act is running so it can slide aside instead of being covered.
    const host = trackRef.current?.closest(".hero-legacy");
    if (host) host.setAttribute("data-act", !c.started ? "hero" : c.years ? "years" : "map");
  };
  useMotionValueEvent(p, "change", apply);
  useEffect(() => apply(p.get()), [finalYear]); // eslint-disable-line react-hooks/exhaustive-deps

  // Supporting cards follow the last milestone stop that has been passed.
  let stop = 0;
  stops.forEach((st, i) => {
    if (year >= st) stop = i;
  });
  const idx = year - FOUNDED_YEAR;
  const isLast = year >= finalYear;

  return (
    <section className="legacy-section" id="legacy" aria-labelledby="legacy-title">
      <div className="legacy-track" ref={trackRef}>
        <div
          className="legacy-stage"
          data-phase={phaseYears ? "years" : "map"}
          style={{ ["--lc-photo" as string]: `url(${heroImage.url})` }}
        >
          <motion.div className="lc-veil" style={{ opacity: veil }} aria-hidden="true" />

          <div className="lc-map">
            <RouteMap step={mapStep} draw={draw} />
          </div>

          <div className="lc-years">
            <div className="lc-head">
              <p className="legacy-est">
                <span className="legacy-est-line" /> Established {FOUNDED_YEAR}
              </p>
              <h2 id="legacy-title">
                A Legacy of Protection. <span>Built on Experience.</span>
              </h2>
              <p className="lc-lede">
                Over two decades of commitment to professional security, protecting businesses, properties and
                people across the United Kingdom.
              </p>
            </div>

            <div className="lc-bignum" aria-hidden="true">
              <Odometer value={year} instant={!!reduce} />
            </div>

            {phaseYears && (
              <AnimatePresence mode="wait">
                <StopCards key={stop} stop={stop} year={year} isLast={isLast} />
              </AnimatePresence>
            )}

            <Ruler yearsList={yearsList} idx={idx} />
          </div>

          <motion.span className="legacy-progress" style={{ scaleX: bar }} aria-hidden="true" />
        </div>
      </div>
    </section>
  );
}
