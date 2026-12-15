import { useEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from "react";
import {
  motion,
  useMotionValue,
  useMotionValueEvent,
  useReducedMotion,
  useScroll,
  useTransform,
  type MotionValue,
} from "framer-motion";
import { ArrowUpRight, BadgeCheck, CalendarDays, MapPin } from "lucide-react";

import {
  aboutCompanyImage,
  commercialImage,
  constructionImage,
  eventsImage,
  heroImage,
  orbitSymbol,
  retailImage,
} from "../lib/images";

/** Confirmed founding year. Elapsed years are always derived from this value. */
export const FOUNDED_YEAR = 2003;
/** Planned launch year. The site never shows an earlier year; from 2028 onward it follows the real calendar year. */
export const LAUNCH_YEAR = 2027;
const displayYear = () => Math.max(new Date().getFullYear(), LAUNCH_YEAR);

/**
 * OPTIONAL, CLIENT-CONFIRMED MILESTONES.
 * Leave empty until the client supplies verified facts. Any entry added here is rendered on that
 * year's glass plate (title + short text). Nothing is invented by the experience itself.
 * Example: 2011: { title: "…", text: "…" }
 */
const MILESTONES: Record<number, { title: string; text: string }> = {};

const EASE = [0.22, 1, 0.36, 1] as const;
const GAP = 560; // distance between year plates along the corridor (px)
const FOCUS = 330; // distance at which the "current" plate sits in front of the camera
const KEY_STEP = 5;
const KEY_PHOTOS = [heroImage, aboutCompanyImage, commercialImage, constructionImage, eventsImage, retailImage];

/** Schematic of the locations named in the company brief (same geometry as the Coverage section). */
const NET_POINTS: Record<string, { x: number; y: number; left?: boolean; hub?: boolean }> = {
  London: { x: 352, y: 392, hub: true },
  Leeds: { x: 284, y: 242 },
  Bradford: { x: 238, y: 218, left: true },
  York: { x: 322, y: 192 },
  Hull: { x: 420, y: 226 },
  Darlington: { x: 280, y: 124, left: true },
  Middlesbrough: { x: 346, y: 108 },
  Newcastle: { x: 300, y: 46 },
};
/** Drawn outward from London; `to` lights up when its line completes. */
const NET_LINKS = [
  { d: "M352 392 C330 350 300 300 284 242", to: "Leeds" },
  { d: "M284 242 C270 234 254 226 238 218", to: "Bradford" },
  { d: "M284 242 C294 228 306 212 322 192", to: "York" },
  { d: "M322 192 C360 196 396 208 420 226", to: "Hull" },
  { d: "M322 192 C314 168 298 150 280 124", to: "Darlington" },
  { d: "M322 192 C330 166 340 140 346 108", to: "Middlesbrough" },
  { d: "M280 124 C284 100 292 80 300 46", to: "Newcastle" },
  { d: "M346 108 C342 84 326 64 300 46", to: "Newcastle" },
];
const NET_START = 0.66;
const NET_STEP = 0.035;

const cards = [
  { icon: CalendarDays, title: "Established 2003", text: "A company identity rooted in an established history." },
  { icon: BadgeCheck, title: "Professional standards", text: "Working to the SIA Approved Contractor Scheme." },
  {
    icon: MapPin,
    title: "UK-wide presence",
    text: "From London to Leeds, with Bradford, Darlington, Newcastle, Middlesbrough, Hull and York.",
  },
];

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

/** Opacity of anything sitting at distance `dist` ahead of the camera: fog far away, fades as it passes. */
function fadeAt(dist: number) {
  if (dist >= 3500) return 0;
  if (dist > 2300) return (3500 - dist) / 1200;
  if (dist >= 80) return 1;
  if (dist > -260) return (dist + 260) / 340;
  return 0;
}

/* ------------------------------------------------------------------ */
/* Small pieces                                                        */
/* ------------------------------------------------------------------ */

function Odometer({ value, digits = 0 }: { value: number; digits?: number }) {
  const text = String(value).padStart(digits, "0");
  return (
    <span className="odo" aria-label={text}>
      {text.split("").map((d, i) => (
        <span className="odo-col" key={i} aria-hidden="true">
          <span className="odo-strip" style={{ transform: `translateY(${-Number(d)}em)` }}>
            {Array.from({ length: 10 }, (_, n) => (
              <span key={n}>{n}</span>
            ))}
          </span>
        </span>
      ))}
    </span>
  );
}

function GlassCard({
  icon: Icon,
  title,
  text,
  index,
}: {
  icon: (typeof cards)[number]["icon"];
  title: string;
  text: string;
  index: number;
}) {
  const onMove = (e: ReactPointerEvent<HTMLElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    e.currentTarget.style.setProperty("--mx", `${e.clientX - r.left}px`);
    e.currentTarget.style.setProperty("--my", `${e.clientY - r.top}px`);
  };
  return (
    <motion.article
      className="legacy-card glass-panel"
      onPointerMove={onMove}
      initial={{ opacity: 0, y: 48, rotateX: 8 }}
      whileInView={{ opacity: 1, y: 0, rotateX: 0 }}
      viewport={{ once: true, amount: 0.35 }}
      transition={{ duration: 0.9, delay: index * 0.14, ease: EASE }}
    >
      <span className="legacy-card-icon">
        <Icon size={22} />
      </span>
      <h3>{title}</h3>
      <p>{text}</p>
      <span className="legacy-card-rule" />
    </motion.article>
  );
}

function NetLink({ progress, d, index }: { progress: MotionValue<number>; d: string; index: number }) {
  const a = NET_START + index * NET_STEP;
  const draw = useTransform(progress, [a, a + 0.05], [0, 1], { clamp: true });
  return <motion.path d={d} className="legacy-net-line" style={{ pathLength: draw }} />;
}

function NetLabel({ progress, name, index }: { progress: MotionValue<number>; name: string; index: number }) {
  const pt = NET_POINTS[name];
  const a = pt.hub ? NET_START - 0.02 : NET_START + index * NET_STEP + 0.03;
  const o = useTransform(progress, [a, a + 0.035], [0, 1], { clamp: true });
  return (
    <motion.div
      className={`legacy-net-label${pt.left ? " is-left" : ""}${pt.hub ? " is-hub" : ""}`}
      style={{ opacity: o, left: `${(pt.x / 640) * 100}%`, top: `${(pt.y / 440) * 100}%` }}
    >
      {name}
    </motion.div>
  );
}

function UkNetwork({ progress }: { progress: MotionValue<number> }) {
  const names = Object.keys(NET_POINTS);
  const firstIndex = (n: string) => Math.max(0, NET_LINKS.findIndex((l) => l.to === n));
  return (
    <div
      className="legacy-net"
      role="img"
      aria-label="Schematic of ESSL's listed UK locations, from London to Leeds and beyond; not to scale"
    >
      <svg viewBox="0 0 640 440" aria-hidden="true">
        {NET_LINKS.map((l) => (
          <path key={l.d} d={l.d} className="legacy-net-base" />
        ))}
        {NET_LINKS.map((l, i) => (
          <NetLink key={`${l.d}-live`} progress={progress} d={l.d} index={i} />
        ))}
        {names.map((n) => (
          <circle
            key={n}
            cx={NET_POINTS[n].x}
            cy={NET_POINTS[n].y}
            r={NET_POINTS[n].hub ? 9 : 6}
            className={NET_POINTS[n].hub ? "legacy-net-node is-hub" : "legacy-net-node"}
          />
        ))}
      </svg>
      {names.map((n) => (
        <NetLabel key={n} progress={progress} name={n} index={firstIndex(n)} />
      ))}
      <span className="legacy-net-note">Schematic · not to scale</span>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 3D corridor                                                         */
/* ------------------------------------------------------------------ */

function YearPlate({
  year,
  index,
  span,
  camZ,
}: {
  year: number;
  index: number;
  span: number;
  camZ: MotionValue<number>;
}) {
  const isKey = index === 0 || index === span || index % KEY_STEP === 0;
  const side = isKey ? 0 : index % 2 === 0 ? -1 : 1;
  const variant = index % 3;
  const photo = isKey ? KEY_PHOTOS[Math.floor(index / KEY_STEP) % KEY_PHOTOS.length] : null;
  const milestone = MILESTONES[year];

  const opacity = useTransform(camZ, (z) => fadeAt(index * GAP - z));
  const focus = useTransform(camZ, (z) => clamp01(1 - Math.abs(index * GAP - z - FOCUS) / (GAP * 0.55)));

  const elapsed = year - FOUNDED_YEAR;
  const tag = index === 0 ? "Established" : index === span ? "Today" : isKey ? "Milestone year" : "Year";
  const meta = index === 0 ? "The beginning" : `${elapsed} ${elapsed === 1 ? "year" : "years"} of protection`;

  return (
    <motion.div
      className={`lc-plate v${variant}${isKey ? " is-key" : ""}`}
      style={{
        opacity,
        transform: `translate3d(calc(var(--lc-off) * ${side}), ${isKey ? 0 : side * -16}px, ${-index * GAP}px) rotateY(${side * -13}deg)`,
      }}
      aria-hidden="true"
    >
      <span className="lc-plate-back" />
      <div className="lc-plate-face">
        {photo && <img className="lc-plate-photo" src={photo.url} alt="" loading="lazy" decoding="async" />}
        <span className="lc-plate-sheen" />
        <motion.span className="lc-plate-glow" style={{ opacity: focus }} />
        <div className="lc-plate-body">
          <span className="lc-plate-tag">{tag}</span>
          <strong className="lc-plate-year">{year}</strong>
          <span className="lc-plate-meta">{meta}</span>
          {milestone && (
            <span className="lc-plate-note">
              <b>{milestone.title}</b>
              {milestone.text}
            </span>
          )}
        </div>
      </div>
      <span className="lc-plate-shadow" />
    </motion.div>
  );
}

function Ring({ camZ, j }: { camZ: MotionValue<number>; j: number }) {
  const z = -(j * GAP * 3 + GAP * 1.6);
  const opacity = useTransform(camZ, (c) => fadeAt(-z - c) * 0.85);
  const tilt = [64, 58, 70, 54][j % 4];
  const yaw = [0, 22, -18, 12][j % 4];
  return (
    <motion.div
      className="lc-ring"
      style={{ opacity, transform: `translate3d(-50%, -50%, ${z}px) rotateX(${tilt}deg) rotateY(${yaw}deg)` }}
      aria-hidden="true"
    >
      <i style={{ animationDuration: `${46 + j * 7}s`, animationDirection: j % 2 ? "reverse" : "normal" }} />
    </motion.div>
  );
}

function Dust({ camZ, count, depth }: { camZ: MotionValue<number>; count: number; depth: number }) {
  const dots = useMemo(
    () =>
      Array.from({ length: count }, (_, i) => {
        const r1 = Math.abs(Math.sin(i * 12.9898) * 43758.5453) % 1;
        const r2 = Math.abs(Math.sin(i * 78.233) * 12345.6789) % 1;
        const r3 = Math.abs(Math.sin(i * 39.346) * 9871.123) % 1;
        return { x: (r1 - 0.5) * 1700, y: (r2 - 0.5) * 900, z: -r3 * depth, s: 2 + r1 * 3 };
      }),
    [count, depth],
  );
  void camZ;
  return (
    <>
      {dots.map((d, i) => (
        <i
          key={i}
          className="lc-dust"
          style={{ width: d.s, height: d.s, transform: `translate3d(${d.x}px, ${d.y}px, ${d.z}px)` }}
        />
      ))}
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Main experience                                                     */
/* ------------------------------------------------------------------ */

export function LegacyExperience() {
  const reduce = useReducedMotion();
  const trackRef = useRef<HTMLDivElement>(null);
  const [currentYear, setCurrentYear] = useState(() => displayYear());
  useEffect(() => setCurrentYear(displayYear()), []);

  const span = currentYear - FOUNDED_YEAR; // 24 in 2027
  const years = useMemo(() => Array.from({ length: span + 1 }, (_, i) => FOUNDED_YEAR + i), [span]);

  const { scrollYProgress } = useScroll({ target: trackRef, offset: ["start start", "end end"] });
  const still = useMotionValue(1);
  const p = reduce ? still : scrollYProgress;

  // Camera flight: q 0..1 maps the first plate to the last.
  const q = useTransform(p, [0.05, 0.8], [0, 1], { clamp: true });
  const camZ = useTransform(q, (v) => v * span * GAP - FOCUS);
  const yaw = useTransform(q, (v) => Math.sin(v * Math.PI * span) * 2.4);
  const roll = useTransform(q, (v) => Math.cos(v * Math.PI * span) * 0.8);

  const corridorOpacity = useTransform(p, [0.76, 0.86], [1, 0], { clamp: true });
  const veil = useTransform(p, [0, 0.1, 0.22, 0.84, 1], [0.12, 0.72, 0.86, 0.92, 1]);
  const introOpacity = useTransform(p, [0.02, 0.1], [1, 0], { clamp: true });
  const introY = useTransform(p, [0.02, 0.1], [0, -34], { clamp: true });
  const hudOpacity = useTransform(p, [0.04, 0.12, 0.8, 0.86], [0, 1, 1, 0], { clamp: true });
  const finaleOpacity = useTransform(p, [0.82, 0.9], [0, 1], { clamp: true });
  const finaleY = useTransform(p, [0.82, 0.9], [46, 0], { clamp: true });
  const netP = useTransform(p, [0.84, 1], [NET_START - 0.02, 1], { clamp: true });
  const bar = useTransform(p, [0, 1], [0, 1]);

  const [idx, setIdx] = useState(0);
  const [finalYears, setFinalYears] = useState(reduce ? span : 0);
  useMotionValueEvent(q, "change", (v) => setIdx(Math.min(span, Math.max(0, Math.round(v * span)))));
  useMotionValueEvent(p, "change", (v) => setFinalYears(Math.round(clamp01((v - 0.84) / 0.1) * span)));
  useEffect(() => {
    setIdx(Math.round(q.get() * span));
    setFinalYears(Math.round(clamp01((p.get() - 0.84) / 0.1) * span));
  }, [p, q, span]);

  const year = FOUNDED_YEAR + idx;
  const elapsed = idx;

  const onPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width - 0.5) * 2;
    const y = ((e.clientY - r.top) / r.height - 0.5) * 2;
    e.currentTarget.style.setProperty("--px", x.toFixed(3));
    e.currentTarget.style.setProperty("--py", y.toFixed(3));
  };

  const floorLength = span * GAP + 5200;
  const ringCount = Math.ceil(span / 3) + 1;

  return (
    <section className="legacy-section" id="legacy" aria-labelledby="legacy-title">
      <div className="legacy-track" ref={trackRef}>
        <div className="legacy-stage" onPointerMove={onPointerMove}>
          <motion.div className="lc-veil" style={{ opacity: veil }} aria-hidden="true" />
          <div className="lc-vignette" aria-hidden="true" />

          {/* 3D world */}
          {!reduce && (
            <motion.div className="lc-world" style={{ opacity: corridorOpacity }} aria-hidden="true">
              <div className="lc-tilt">
                <motion.div className="lc-group" style={{ z: camZ, rotateY: yaw, rotateZ: roll }}>
                  <div
                    className="lc-floor"
                    style={{ height: floorLength, transform: `translate3d(-50%, 270px, 1400px) rotateX(-90deg)` } as CSSProperties}
                  />
                  {Array.from({ length: ringCount }, (_, j) => (
                    <Ring key={j} camZ={camZ} j={j} />
                  ))}
                  <Dust camZ={camZ} count={46} depth={span * GAP + 2400} />
                  {years.map((y, i) => (
                    <YearPlate key={y} year={y} index={i} span={span} camZ={camZ} />
                  ))}
                </motion.div>
              </div>
            </motion.div>
          )}

          {/* intro copy over the hero */}
          <motion.div className="lc-intro" style={{ opacity: introOpacity, y: introY }}>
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
            <p className="lc-hint">
              Scroll to travel {FOUNDED_YEAR} <i>→</i> {currentYear}
            </p>
          </motion.div>

          {/* live HUD */}
          {!reduce && (
            <motion.div className="lc-hud" style={{ opacity: hudOpacity }} aria-hidden="true">
              <div className="lc-hud-year">
                <span className="lc-hud-label">The journey</span>
                <span className="lc-hud-odo">
                  <Odometer value={year} />
                </span>
                <span className="lc-hud-pill">
                  {elapsed === 0 ? (
                    <>Est. {FOUNDED_YEAR}</>
                  ) : (
                    <>
                      <b>{elapsed}</b> {elapsed === 1 ? "year" : "years"} since {FOUNDED_YEAR}
                    </>
                  )}
                </span>
              </div>
              <ol className="lc-rail">
                {years.map((y, i) => (
                  <li
                    key={y}
                    data-reached={i <= idx ? "true" : undefined}
                    data-active={i === idx ? "true" : undefined}
                    data-key={i === 0 || i === span || i % KEY_STEP === 0 ? "true" : undefined}
                  >
                    <i />
                    <span>{y}</span>
                  </li>
                ))}
              </ol>
            </motion.div>
          )}

          {/* finale: years + UK network */}
          <motion.div className="lc-finale" style={{ opacity: finaleOpacity, y: finaleY }}>
            <div className="lc-finale-copy">
              <p className="legacy-est">
                <span className="legacy-est-line" /> Since {FOUNDED_YEAR}
              </p>
              <div className="lc-finale-num" aria-label={`${span} years`}>
                <span className="lc-finale-digits">
                  <Odometer value={finalYears} digits={2} />
                </span>
                <span className="lc-finale-years">years</span>
              </div>
              <p className="lc-finale-sign">Experience. Trust. Professional Protection.</p>
              <p className="lc-finale-sub">
                <b>From London to Leeds</b> and across the United Kingdom.
              </p>
            </div>
            <UkNetwork progress={netP} />
          </motion.div>

          <img className="lc-orbit-mark" src={orbitSymbol.url} alt="" width="120" height="86" loading="lazy" />
          <motion.span className="legacy-progress" style={{ scaleX: bar }} aria-hidden="true" />
        </div>
      </div>

      <div className="legacy-after">
        <div className="shell">
          <div className="legacy-cards">
            {cards.map((card, i) => (
              <GlassCard key={card.title} index={i} {...card} />
            ))}
          </div>

          <motion.div
            className="legacy-cta glass-panel"
            initial={{ opacity: 0, y: 36 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.5 }}
            transition={{ duration: 0.9, ease: EASE }}
          >
            <p>Professional security shaped by experience, standards and commitment.</p>
            <a className="button button-primary" href="#about">
              Discover the ESSL Difference <ArrowUpRight size={16} />
            </a>
          </motion.div>
        </div>
      </div>
      <div className="legacy-edge" aria-hidden="true" />
    </section>
  );
}
