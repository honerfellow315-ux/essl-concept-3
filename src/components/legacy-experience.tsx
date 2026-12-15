import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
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

import { heroImage, orbitSymbol } from "../lib/images";

/** Confirmed founding year. Elapsed years are always derived from this, never hard-coded. */
export const FOUNDED_YEAR = 2003;
/** Planned launch year. The site never shows an earlier year; from 2028 onward it follows the real calendar year. */
export const LAUNCH_YEAR = 2027;
const displayYear = () => Math.max(new Date().getFullYear(), LAUNCH_YEAR);

const EASE = [0.22, 1, 0.36, 1] as const;
const MARKER_STEP = 5;
const H_VB = { w: 1200, h: 130, d: "M16 96 C 260 96, 380 22, 600 44 S 940 108, 1184 30" };
const V_VB = { w: 130, h: 420, d: "M100 16 C 100 110, 24 130, 40 210 S 110 330, 30 404" };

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

function useIsPinned() {
  const [pinned, setPinned] = useState(true);
  useEffect(() => {
    const mq = window.matchMedia("(min-width: 901px) and (min-height: 640px)");
    const update = () => setPinned(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);
  return pinned;
}

function clamp01(v: number) {
  return Math.min(1, Math.max(0, v));
}

const cards = [
  {
    icon: CalendarDays,
    title: "Established 2003",
    text: "A company identity rooted in an established history.",
  },
  {
    icon: BadgeCheck,
    title: "Professional standards",
    text: "Working to the SIA Approved Contractor Scheme.",
  },
  {
    icon: MapPin,
    title: "UK-wide presence",
    text: "From London to Leeds, with Bradford, Darlington, Newcastle, Middlesbrough, Hull and York.",
  },
];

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

function Odometer({ value }: { value: number }) {
  const digits = String(value).split("");
  return (
    <span className="odo" aria-label={String(value)}>
      {digits.map((d, i) => (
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
      <span />
      {name}
    </motion.div>
  );
}

function UkNetwork({ progress }: { progress: MotionValue<number> }) {
  const names = Object.keys(NET_POINTS);
  const firstIndex = (n: string) => Math.max(0, NET_LINKS.findIndex((l) => l.to === n));
  return (
    <div className="legacy-net" role="img" aria-label="Schematic of ESSL's listed UK locations, from London to Leeds and beyond; not to scale">
      <svg viewBox="0 0 640 440" aria-hidden="true">
        <defs>
          <linearGradient id="legacyNet" x1="0" y1="1" x2="0" y2="0">
            <stop offset="0" stopColor="#087fe5" />
            <stop offset="0.6" stopColor="#21c7e9" />
            <stop offset="1" stopColor="#78d52c" />
          </linearGradient>
        </defs>
        {NET_LINKS.map((l, i) => (
          <path key={l.d} d={l.d} className="legacy-net-base" />
        ))}
        {NET_LINKS.map((l, i) => (
          <NetLink key={`${l.d}-live`} progress={progress} d={l.d} index={i} />
        ))}
        {names.map((n) => (
          <circle key={n} cx={NET_POINTS[n].x} cy={NET_POINTS[n].y} r={NET_POINTS[n].hub ? 9 : 6} className={NET_POINTS[n].hub ? "legacy-net-node is-hub" : "legacy-net-node"} />
        ))}
      </svg>
      {names.map((n) => (
        <NetLabel key={n} progress={progress} name={n} index={firstIndex(n)} />
      ))}
      <span className="legacy-net-note">Schematic · not to scale</span>
    </div>
  );
}

function YearNumerals({ progress }: { progress: MotionValue<number> }) {
  const fillWidth = useTransform(progress, [0.06, 0.5], [0, 1000]);
  const imageY = useTransform(progress, [0, 1], [-70, -210]);
  const outlineOpacity = useTransform(progress, [0, 0.12], [0.2, 1]);
  const glow = useTransform(progress, [0.3, 0.6], [0, 1]);
  const zoom = useTransform(progress, [0, 0.16], [1.22, 1], { clamp: true });

  return (
    <motion.div className="legacy-year" aria-hidden="true" style={{ scale: zoom }}>
      <motion.span className="legacy-year-glow" style={{ opacity: glow }} />
      <svg viewBox="0 0 1000 300" role="presentation" focusable="false">
        <defs>
          <pattern id="legacyPhoto" patternUnits="userSpaceOnUse" width="1000" height="300">
            <motion.image
              href={heroImage.url}
              x="0"
              width="1000"
              height="563"
              preserveAspectRatio="xMidYMid slice"
              style={{ y: imageY }}
            />
            <rect width="1000" height="300" fill="url(#legacyTint)" />
          </pattern>
          <linearGradient id="legacyTint" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#087fe5" stopOpacity="0.55" />
            <stop offset="0.55" stopColor="#101b3d" stopOpacity="0.35" />
            <stop offset="1" stopColor="#813bea" stopOpacity="0.5" />
          </linearGradient>
          <linearGradient id="legacyStroke" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#087fe5" />
            <stop offset="0.5" stopColor="#21c7e9" />
            <stop offset="0.8" stopColor="#78d52c" />
            <stop offset="1" stopColor="#813bea" />
          </linearGradient>
          <mask id="legacyWipe" maskUnits="userSpaceOnUse" x="0" y="0" width="1000" height="300">
            <motion.rect x="0" y="0" height="300" fill="#fff" width={fillWidth} />
          </mask>
        </defs>
        <motion.text
          x="500"
          y="268"
          textAnchor="middle"
          className="legacy-year-outline"
          style={{ opacity: outlineOpacity }}
        >
          2003
        </motion.text>
        <text x="500" y="268" textAnchor="middle" className="legacy-year-fill" mask="url(#legacyWipe)">
          2003
        </text>
      </svg>
    </motion.div>
  );
}

function CurvedTimeline({
  progress,
  currentYear,
  vertical,
}: {
  progress: MotionValue<number>;
  currentYear: number;
  vertical: boolean;
}) {
  const VB = vertical ? V_VB : H_VB;
  const pathRef = useRef<SVGPathElement>(null);
  const dotRef = useRef<HTMLSpanElement>(null);
  const [marks, setMarks] = useState<{ year: number; x: number; y: number }[]>([]);
  const [year, setYear] = useState(FOUNDED_YEAR);

  const span = currentYear - FOUNDED_YEAR;
  const draw = useTransform(progress, [0.18, 0.82], [0, 1], { clamp: true });
  const lineOpacity = useTransform(progress, [0.1, 0.2], [0, 1]);

  const place = (v: number) => {
    const path = pathRef.current;
    const dot = dotRef.current;
    if (!path || !dot) return;
    const pt = path.getPointAtLength(clamp01(v) * path.getTotalLength());
    dot.style.left = `${(pt.x / VB.w) * 100}%`;
    dot.style.top = `${(pt.y / VB.h) * 100}%`;
    setYear(FOUNDED_YEAR + Math.round(clamp01(v) * span));
  };

  useEffect(() => {
    const path = pathRef.current;
    if (!path) return;
    const total = path.getTotalLength();
    const list: { year: number; x: number; y: number }[] = [];
    for (let y = FOUNDED_YEAR; y < currentYear; y += MARKER_STEP) list.push({ year: y, x: 0, y: 0 });
    list.push({ year: currentYear, x: 0, y: 0 });
    setMarks(
      list.map((m) => {
        const pt = path.getPointAtLength(((m.year - FOUNDED_YEAR) / span) * total);
        return { year: m.year, x: pt.x, y: pt.y };
      }),
    );
    place(draw.get());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentYear, vertical]);

  useMotionValueEvent(draw, "change", place);

  const years = year - FOUNDED_YEAR;

  return (
    <div className="legacy-timeline" data-vertical={vertical ? "true" : "false"}>
      <div className="legacy-readout" aria-live="off">
        <span className="legacy-readout-year">
          <Odometer value={year} />
        </span>
        <span className="legacy-readout-copy">
          <strong>{years} years</strong>
          since establishment in {FOUNDED_YEAR}
        </span>
      </div>
      <div className="legacy-curve">
        <svg viewBox={`0 0 ${VB.w} ${VB.h}`} preserveAspectRatio="none" role="presentation" focusable="false">
          <defs>
            <linearGradient id="legacyPath" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0" stopColor="#087fe5" />
              <stop offset="0.45" stopColor="#21c7e9" />
              <stop offset="0.8" stopColor="#78d52c" />
              <stop offset="1" stopColor="#813bea" />
            </linearGradient>
          </defs>
          <path d={VB.d} className="legacy-path-base" />
          <motion.path
            ref={pathRef}
            d={VB.d}
            className="legacy-path-live"
            style={{ pathLength: draw, opacity: lineOpacity }}
          />
        </svg>
        <span ref={dotRef} className="legacy-dot" aria-hidden="true" />
        <ol className="legacy-marks">
          {marks.map((m) => (
            <li
              key={m.year}
              style={{ left: `${(m.x / VB.w) * 100}%`, top: `${(m.y / VB.h) * 100}%` }}
              data-end={m.year === FOUNDED_YEAR || m.year === currentYear ? "true" : undefined}
              data-reached={year >= m.year ? "true" : undefined}
            >
              <b aria-hidden="true" />
              {m.year}
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}

export function LegacyExperience() {
  const reduce = useReducedMotion();
  const pinned = useIsPinned();
  const trackRef = useRef<HTMLDivElement>(null);
  const [currentYear, setCurrentYear] = useState(() => displayYear());

  useEffect(() => {
    setCurrentYear(displayYear());
  }, []);

  const { scrollYProgress } = useScroll({
    target: trackRef,
    offset: pinned ? ["start start", "end end"] : ["start 85%", "end 45%"],
  });
  const still = useMotionValue(1);
  const progress = reduce ? still : scrollYProgress;

  const orbitRotate = useTransform(progress, [0, 1], [-20, 160]);
  const orbitY = useTransform(progress, [0, 1], [60, -80]);
  const headY = useTransform(progress, [0, 1], [0, -30]);
  const act1Opacity = useTransform(progress, [0.58, 0.68], [1, 0], { clamp: true });
  const act1Y = useTransform(progress, [0.58, 0.68], [0, -36], { clamp: true });
  const act2Opacity = useTransform(progress, [0.62, 0.7], [0, 1], { clamp: true });
  const act2Y = useTransform(progress, [0.62, 0.7], [40, 0], { clamp: true });
  const barScale = useTransform(progress, [0, 1], [0, 1]);
  const lightX = useTransform(progress, [0, 1], ["-10%", "30%"]);
  const lightOpacity = useTransform(progress, [0, 0.5, 1], [0.35, 0.9, 0.5]);

  return (
    <section className="legacy-section" id="legacy" aria-labelledby="legacy-title">
      <div className="legacy-track" ref={trackRef} data-pinned={pinned ? "true" : "false"}>
        <div className="legacy-stage">
          <motion.div className="legacy-light" style={{ x: lightX, opacity: lightOpacity }} aria-hidden="true" />
          <motion.div className="legacy-orbit" style={{ rotate: orbitRotate, y: orbitY }} aria-hidden="true">
            <i />
            <i />
            <img src={orbitSymbol.url} alt="" width="120" height="86" loading="lazy" />
          </motion.div>

          <div className="shell legacy-stage-inner">
            <motion.div className="legacy-head" style={{ y: headY }}>
              <p className="legacy-est">
                <span className="legacy-est-line" /> Established {FOUNDED_YEAR}
              </p>
              <h2 id="legacy-title">
                A Legacy of Protection. <span>Built on Experience.</span>
              </h2>
              <p className="legacy-lede">
                Over two decades of commitment to professional security, protecting businesses,
                properties and people across the United Kingdom.
              </p>
            </motion.div>

            <div className="legacy-acts">
              <motion.div className="legacy-act1" style={{ opacity: act1Opacity, y: act1Y }}>
                <YearNumerals progress={progress} />
                <CurvedTimeline progress={progress} currentYear={currentYear} vertical={!pinned} />
              </motion.div>
              <motion.div className="legacy-act2" style={{ opacity: act2Opacity, y: act2Y }}>
                <div className="legacy-act2-copy">
                  <p className="legacy-est">
                    <span className="legacy-est-line" /> UK-wide presence
                  </p>
                  <h3>From London to Leeds.</h3>
                  <p>
                    Locations named in the company brief: London, Leeds, Bradford, Darlington, Newcastle,
                    Middlesbrough, Hull and York.
                  </p>
                </div>
                <UkNetwork progress={progress} />
              </motion.div>
            </div>
            <p className="legacy-sign">Experience. Trust. Professional Protection.</p>
          </div>
          <motion.span className="legacy-progress" style={{ scaleX: barScale }} aria-hidden="true" />
        </div>
      </div>

      <div className="shell legacy-after">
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
      <div className="legacy-edge" aria-hidden="true" />
    </section>
  );
}
