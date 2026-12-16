import { memo, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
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

import { AREAS, COAST, COVERAGE_H, COVERAGE_W, GRID_LAT, GRID_LON, LONDON_AREAS, LONDON_H, LONDON_W, OFFICES, REGION_ANCHOR, REGION_COUNTS } from "../lib/uk-coverage";
import { aboutCompanyImage, aboutDetailImage, constructionImage, eventsImage, heroImage, orbitSymbol, retailImage } from "../lib/images";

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
              transition={{ duration: instant ? 0 : 0.22, ease: [0.22, 1, 0.36, 1] }}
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

/** Motion values that make the glass card fly out of the screen towards the viewer. */
type CardMotion = {
  scale: MotionValue<number>;
  rotateX: MotionValue<number>;
  rotateY: MotionValue<number>;
  y: MotionValue<number>;
  opacity: MotionValue<number>;
};

const OFFICE_INFO: Record<string, string> = {
  Leeds: "53.80°N 1.55°W",
  London: "51.51°N 0.13°W",
};

function RouteMap({ step, draw, card }: { step: number; draw: MotionValue<number>; card: CardMotion }) {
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
  const scanned = Math.round((manned / TOTAL_MANNED) * 100);
  const reticle = latestPos ?? ([w / 2, h / 2] as [number, number]);
  return (
    <motion.div
      className="lc-glass"
      style={{ scale: card.scale, rotateX: card.rotateX, rotateY: card.rotateY, y: card.y, opacity: card.opacity }}
      role="img"
      aria-label="Satellite-style map of Great Britain showing the postcode areas ESSL covers for manned guarding, stewards and key holding, with offices in London and Leeds"
    >
      <span className="lc-glass-sheen" aria-hidden="true" />
      <div className="lc-glass-grid">
        <aside className="lc-col lc-col-left" aria-hidden="true">
          <div className="lc-hud-title">
            <b>Coverage scan</b>
            <span>
              <i /> Live
            </span>
          </div>
          <div className="lc-sector">
            <span>
              Sector <b>{String(live).padStart(2, "0")}</b>/{String(MAP_STEPS.length).padStart(2, "0")}
            </span>
            <span>{scanned}%</span>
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
          <div className="lc-readout">
            <span>
              &gt; region <em>{latest ? latest.name : "standby"}</em>
            </span>
            <span>
              &gt; areas <em>{latest ? REGION_COUNTS[latest.name] : 0}</em>
            </span>
            <span>
              &gt; status <em className="is-ok">available</em>
              <u />
            </span>
          </div>
          <div className="lc-offices">
            {Object.entries(OFFICE_INFO).map(([name, c]) => (
              <span key={name} data-on={(name === "London" ? londonOn : leedsOn) ? "true" : undefined}>
                <i /> {name} office <em>{c}</em>
              </span>
            ))}
          </div>
        </aside>

        <div className="lc-map-stage">
          <svg className="lc-map-base" viewBox={`0 0 ${w} ${h}`} aria-hidden="true">
            <image href="/images/uk-satellite.jpg" x="0" y="0" width={w} height={h} preserveAspectRatio="none" />
            <path d={UK_GRID(w, h)} className="lc-map-grid" />
            <Areas step={step} />
            <path d={COAST} className="lc-map-coast" />
            {GRID_LAT.map(([y, label]) => (
              <text key={label} x="8" y={y - 3} className="lc-tick-label">
                {label}
              </text>
            ))}
            {GRID_LON.map(([x, label]) => (
              <text key={label} x={x + 3} y={h - 10} className="lc-tick-label">
                {label}
              </text>
            ))}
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
          <span
            className="lc-reticle"
            data-on={latest ? "true" : undefined}
            style={{ left: `${(reticle[0] / w) * 100}%`, top: `${(reticle[1] / h) * 100}%` }}
            aria-hidden="true"
          />
          <i className="lc-corner is-tl" aria-hidden="true" />
          <i className="lc-corner is-tr" aria-hidden="true" />
          <i className="lc-corner is-bl" aria-hidden="true" />
          <i className="lc-corner is-br" aria-hidden="true" />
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

        <aside className="lc-col lc-col-right" aria-hidden="true">
          <div className="lc-hud-title">
            <b>Regions</b>
            <span>{live}/{MAP_STEPS.length}</span>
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
            <span className="lc-inset-title">Greater London · 20 areas</span>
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
    </motion.div>
  );
}

/** Faint lat/long style grid behind the map. */
function UK_GRID(w: number, h: number) {
  let d = "";
  for (let x = 0; x <= w; x += 70) d += `M${x} 0V${h}`;
  for (let y = 0; y <= h; y += 70) d += `M0 ${y}H${w}`;
  return d;
}

/* ------------------------------------------------------------------ */
/* Years act                                                           */
/* ------------------------------------------------------------------ */

function Liquid({ intro, children }: { intro: boolean; children: ReactNode }) {
  return intro ? <div className="lc-liquid">{children}</div> : <>{children}</>;
}

function StopCards({
  stop,
  year,
  isLast,
  onCta,
  intro = false,
}: {
  stop: number;
  year: number;
  isLast: boolean;
  onCta?: () => void;
  intro?: boolean;
}) {
  const elapsed = year - FOUNDED_YEAR;
  const milestone = MILESTONES[year];
  const fact = FACTS[stop % FACTS.length] ?? FACTS[0]!;
  const photo = PHOTOS[stop % PHOTOS.length] ?? heroImage;
  // In the opening animation the cards are "liquid" shapes: the visuals live on an inner wrapper so the
  // wrapper can morph and float without fighting the entrance animation on the card itself.
  return (
    <motion.div
      className="lc-cards"
      initial="hidden"
      animate="show"
      exit="gone"
      variants={{
        hidden: {},
        show: { transition: { staggerChildren: intro ? 0.09 : 0.06, delayChildren: intro && stop === 0 ? 0.85 : 0.04 } },
        gone: {},
      }}
    >
      <motion.article className="lc-card lc-card-years" variants={intro ? LIQUID_CARD : CARD}>
        <Liquid intro={intro}>
          <span className="lc-card-tag">{elapsed === 0 ? "Day one" : "Years of protection"}</span>
          <strong>{elapsed === 0 ? "Est." : elapsed}</strong>
          <span className="lc-card-sub">{elapsed === 0 ? String(FOUNDED_YEAR) : `since ${FOUNDED_YEAR}`}</span>
        </Liquid>
      </motion.article>

      {!intro && (
        <motion.article className="lc-card lc-card-photo" variants={CARD}>
          <img src={photo.url} alt="" width="320" height="200" loading="lazy" decoding="async" />
          <span className="lc-card-chip">{year}</span>
        </motion.article>
      )}

      {isLast ? (
        <motion.article className="lc-card lc-card-cta" variants={intro ? LIQUID_CARD : CARD}>
          <Liquid intro={intro}>
            <p>Professional security shaped by experience, standards and commitment.</p>
            <a
              className="button button-primary"
              href="#about"
              onClick={(e) => {
                if (onCta) {
                  e.preventDefault();
                  onCta();
                }
              }}
            >
              Discover the ESSL Difference <ArrowUpRight size={15} />
            </a>
          </Liquid>
        </motion.article>
      ) : (
        <motion.article className="lc-card lc-card-fact" variants={intro ? LIQUID_CARD : CARD}>
          <Liquid intro={intro}>
            <span className="lc-card-tag">{milestone ? "Milestone" : "ESSL"}</span>
            <h3>{milestone ? milestone.title : fact.title}</h3>
            <p>{milestone ? milestone.text : fact.text}</p>
          </Liquid>
        </motion.article>
      )}
    </motion.div>
  );
}

const LIQUID_CARD = {
  hidden: { opacity: 0, x: 60, scale: 0.8 },
  show: { opacity: 1, x: 0, scale: 1, transition: { type: "spring" as const, stiffness: 190, damping: 20, mass: 0.8 } },
  gone: { opacity: 0, x: 30, scale: 0.94, transition: { duration: 0.16, ease: [0.4, 0, 1, 1] as const } },
};

const CARD = {
  hidden: { opacity: 0, y: 34, scale: 0.9 },
  show: { opacity: 1, y: 0, scale: 1, transition: { duration: 0.42, ease: [0.22, 1, 0.36, 1] as const } },
  gone: { opacity: 0, y: -18, scale: 0.96, transition: { duration: 0.18 } },
};

function Ruler({ yearsList, idx }: { yearsList: number[]; idx: number }) {
  const stops = useMemo(() => new Set<number | undefined>([...BASE_STOPS, yearsList[yearsList.length - 1]]), [yearsList]);
  const pos = (idx + 0.5) * TICK;
  const total = yearsList.length * TICK;
  return (
    <div className="lc-ruler" aria-hidden="true">
      <div className="lc-ruler-track" style={{ transform: `translate3d(calc(50vw - ${pos}px), 0, 0)`, width: total }}>
        <span className="lc-ruler-line" />
        {/* the "snake": a glowing body that grows year by year, with a bright head */}
        <span className="lc-ruler-fill" style={{ width: total, transform: `scaleX(${pos / total})` }} />
        <span className="lc-ruler-head" style={{ transform: `translate3d(${pos}px, 0, 0)` }} />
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
  // The 2003 to 2027 years scene now plays by itself at the top of the page (see YearsIntro).
  // This scroll section only runs the map act, so progress is capped just before the years begin.
  const p = useTransform(reduce ? still : scrollYProgress, [0, 1], [0, MAP_END - 0.001]);

  // The only per-frame work: veil opacity, route draw and a hairline progress bar.
  // The veil never goes fully opaque, so the hero photograph stays alive behind the years.
  const veil = useTransform(p, [0, 0.24, 0.34], [0.35, 0.55, 0.86]);

  // The glass card rises out of the screen towards the viewer as the section scrolls in,
  // tilts gently while the map runs, then pushes forward and away as the years take over.
  const { scrollYProgress: enter } = useScroll({ target: trackRef, offset: ["start 92%", "start 12%"] });
  const e = reduce ? still : enter;
  const lift = (v: number) => Math.min(1, Math.max(0, v));
  const card: CardMotion = {
    scale: useTransform([e, p], ([a, b]: number[]) => (0.5 + 0.5 * lift(a ?? 0)) * (1 + 0.22 * lift(((b ?? 0) - 0.24) / 0.06))),
    rotateX: useTransform(e, [0, 1], [48, 0]),
    rotateY: useTransform(p, [0.02, 0.29], [-5, 5]),
    y: useTransform(e, [0, 1], [170, 0]),
    opacity: useTransform(e, [0, 0.4], [0, 1]),
  };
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
    <section className="legacy-section" id="legacy" aria-label="ESSL coverage across the UK">
      <div className="legacy-track" ref={trackRef}>
        <div
          className="legacy-stage"
          data-phase={phaseYears ? "years" : "map"}
          style={{ ["--lc-photo" as string]: `url(${heroImage.url})` }}
        >
          <motion.div className="lc-veil" style={{ opacity: veil }} aria-hidden="true" />

          <div className="lc-map">
            <RouteMap step={mapStep} draw={draw} card={card} />
          </div>

          <motion.span className="legacy-progress" style={{ scaleX: bar }} aria-hidden="true" />
        </div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Opening animation: covers the whole screen when the page opens,     */
/* runs 2003 to the launch year by itself, then zooms open onto the    */
/* home page. No scrolling involved.                                   */
/* ------------------------------------------------------------------ */

const INTRO_LEAD_MS = 900; // show time: logo, headline and cards build in on the founding year before the years run
const INTRO_RUN_MS = 5200; // 2003 to the final year
const INTRO_HOLD_MS = 650; // rest on the final year before the screen opens
const INTRO_OPEN_S = 0.8; // length of the opening zoom

/** Each era gets its own background photograph. An era runs from its start year up to the next start year. */
const ERA_STARTS = [2003, 2005, 2010, 2015, 2020, 2025];
const ERA_PHOTOS = [heroImage, aboutCompanyImage, constructionImage, eventsImage, retailImage, aboutDetailImage];
// the travelling photo card shows a different picture from the background of the same era
const CARD_PHOTOS = [...ERA_PHOTOS.slice(3), ...ERA_PHOTOS.slice(0, 3)];
const HEADLINE = [
  ["A", "Legacy", "of", "Protection."],
  ["Built", "on", "Experience."],
];

export function YearsIntro() {
  const reduce = useReducedMotion();
  const [finalYear, setFinalYear] = useState(() => displayYear());
  const [year, setYear] = useState(FOUNDED_YEAR);
  const [phase, setPhase] = useState<"play" | "open" | "gone">("play");
  const photoRef = useRef<HTMLDivElement>(null);
  const phaseRef = useRef(phase);
  phaseRef.current = phase;

  // Players with reduced-motion settings never see the intro.
  useEffect(() => {
    if (reduce) setPhase("gone");
  }, [reduce]);

  // The page does not scroll while the intro is on screen.
  useEffect(() => {
    if (phase === "gone") return;
    const html = document.documentElement;
    const prev = html.style.overflow;
    html.style.overflow = "hidden";
    return () => {
      html.style.overflow = prev;
    };
  }, [phase]);

  // Time-driven year counter.
  useEffect(() => {
    if (reduce) return;
    const end = displayYear();
    setFinalYear(end);
    let raf = 0;
    let hold = 0;
    let startAt = 0;
    const tick = (now: number) => {
      // once the screen is opening (or skipped) the counter stops: no more React work during the exit
      if (phaseRef.current !== "play") return;
      if (!startAt) startAt = now;
      const t = Math.min(1, Math.max(0, (now - startAt - INTRO_LEAD_MS) / INTRO_RUN_MS));
      const y = FOUNDED_YEAR + Math.min(end - FOUNDED_YEAR, Math.floor(Math.pow(t, 1 / YEAR_CURVE) * (end - FOUNDED_YEAR + 1)));
      setYear((prev) => (prev === y ? prev : y));
      // the photo card glides from the top right corner to the bottom left corner over the whole run
      const eased = t * 0.6 + t * t * (3 - 2 * t) * 0.4;
      photoRef.current?.style.setProperty("--p", eased.toFixed(4));
      if (t < 1) raf = requestAnimationFrame(tick);
      else hold = window.setTimeout(() => setPhase((p) => (p === "play" ? "open" : p)), INTRO_HOLD_MS);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      window.clearTimeout(hold);
    };
  }, [reduce]);

  const open = () => setPhase((p) => (p === "play" ? "open" : p));

  const stops = useMemo(() => [...BASE_STOPS, finalYear], [finalYear]);
  const yearsList = useMemo(() => Array.from({ length: finalYear - FOUNDED_YEAR + 1 }, (_, i) => FOUNDED_YEAR + i), [finalYear]);
  let stop = 0;
  stops.forEach((st, i) => {
    if (year >= st) stop = i;
  });
  let era = 0;
  ERA_STARTS.forEach((st, i) => {
    if (year >= st) era = i;
  });
  const idx = year - FOUNDED_YEAR;
  const isLast = year >= finalYear;
  const photo = ERA_PHOTOS[era] ?? heroImage;

  if (phase === "gone") return null;

  return (
    <motion.section
      className="years-intro"
      id="years-intro"
      aria-label={`ESSL, established ${FOUNDED_YEAR}`}
      initial={false}
      data-phase={phase}
      animate={phase === "open" ? { y: "-100%" } : { y: "0%" }}
      transition={{ duration: phase === "open" ? INTRO_OPEN_S : 0, ease: [0.7, 0, 0.2, 1] }}
      onAnimationComplete={() => {
        if (phase === "open") setPhase("gone");
      }}
      style={{ pointerEvents: phase === "open" ? "none" : "auto" }}
    >
      <div className="legacy-stage" data-phase="years" style={{ ["--lc-photo" as string]: `url(${photo.url})` }}>
        <div className="yi-bg" aria-hidden="true">
          {ERA_PHOTOS.map((img, i) => (
            <img key={img.url} src={img.url} alt="" className="yi-bg-img" data-on={i === era ? "true" : undefined} />
          ))}
        </div>
        <div className="lc-veil" aria-hidden="true" />
        <div className="yi-aurora" aria-hidden="true">
          <i />
          <i />
        </div>
        <div className="yi-vignette" aria-hidden="true" />
        <div className="yi-sweep" aria-hidden="true" />
        <div className="lc-years">
          <div className="lc-head">
            <img className="yi-logo" src={orbitSymbol.url} alt="ESSL, European Security Services" />
            <div className="yi-head-text">
            <p className="legacy-est">
              <span className="legacy-est-line" /> Established {FOUNDED_YEAR}
            </p>
            <h2>
              {HEADLINE.map((words, g) => {
                const words_ = words.map((w, i) => (
                  <i className="yi-w" key={w + i} style={{ ["--w" as string]: g * 4 + i }}>
                    {w}
                  </i>
                ));
                return g === 0 ? (
                  <span className="yi-h-plain" key={g}>
                    {words_}{" "}
                  </span>
                ) : (
                  <span key={g}>{words_}</span>
                );
              })}
            </h2>
            </div>
          </div>

          <span className="yi-ring" key={`ring-${stop}`} aria-hidden="true" />

          <span className="yi-glow" data-last={isLast ? "true" : undefined} aria-hidden="true" />
          <div className="lc-bignum" aria-hidden="true" data-last={isLast ? "true" : undefined}>
            <Odometer value={year} instant={false} />
          </div>

          <AnimatePresence mode="wait">
            <StopCards key={stop} stop={stop} year={year} isLast={isLast} onCta={open} intro />
          </AnimatePresence>

          <div className="yi-photo" ref={photoRef} aria-hidden="true">
            <div className="yi-photo-in">
              <div className="yi-photo-frame">
                {CARD_PHOTOS.map((img, i) => (
                  <img
                    key={img.url}
                    src={img.url}
                    alt=""
                    className="yi-photo-img"
                    data-on={i === era ? "true" : undefined}
                    decoding="async"
                  />
                ))}
                <span className="yi-photo-shade" />
                <span className="yi-photo-sheen" />
                <span className="yi-corner yi-c1" />
                <span className="yi-corner yi-c2" />
                <span className="yi-corner yi-c3" />
                <span className="yi-corner yi-c4" />
                <div className="yi-photo-meta">
                  <span className="yi-photo-chip">{year}</span>
                  <span className="yi-photo-cap">ESSL · Since {FOUNDED_YEAR}</span>
                </div>
              </div>
            </div>
          </div>

          <Ruler yearsList={yearsList} idx={idx} />
        </div>
        <button type="button" className="yi-skip" onClick={open}>
          Skip intro <ArrowUpRight size={13} />
        </button>
      </div>
    </motion.section>
  );
}
