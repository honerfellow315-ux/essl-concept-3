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

import { aboutCompanyImage, orbitSymbol } from "../lib/images";

/** Confirmed founding year. Elapsed years are always derived from this, never hard-coded. */
export const FOUNDED_YEAR = 2003;

const EASE = [0.22, 1, 0.36, 1] as const;
const PATH_D = "M16 96 C 260 96, 380 22, 600 44 S 940 108, 1184 30";
const MARKER_STEP = 5;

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

function YearNumerals({ progress }: { progress: MotionValue<number> }) {
  const fillWidth = useTransform(progress, [0.06, 0.5], [0, 1000]);
  const imageY = useTransform(progress, [0, 1], [-70, -210]);
  const outlineOpacity = useTransform(progress, [0, 0.12], [0.2, 1]);
  const glow = useTransform(progress, [0.3, 0.6], [0, 1]);

  return (
    <div className="legacy-year" aria-hidden="true">
      <motion.span className="legacy-year-glow" style={{ opacity: glow }} />
      <svg viewBox="0 0 1000 300" role="presentation" focusable="false">
        <defs>
          <pattern id="legacyPhoto" patternUnits="userSpaceOnUse" width="1000" height="300">
            <motion.image
              href={aboutCompanyImage.url}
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
    </div>
  );
}

function CurvedTimeline({
  progress,
  currentYear,
}: {
  progress: MotionValue<number>;
  currentYear: number;
}) {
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
    dot.style.left = `${(pt.x / 1200) * 100}%`;
    dot.style.top = `${(pt.y / 130) * 100}%`;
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
  }, [currentYear]);

  useMotionValueEvent(draw, "change", place);

  const years = year - FOUNDED_YEAR;

  return (
    <div className="legacy-timeline">
      <div className="legacy-readout" aria-live="off">
        <span className="legacy-readout-year">{year}</span>
        <span className="legacy-readout-copy">
          <strong>{years} years</strong>
          since establishment in {FOUNDED_YEAR}
        </span>
      </div>
      <div className="legacy-curve">
        <svg viewBox="0 0 1200 130" preserveAspectRatio="none" role="presentation" focusable="false">
          <defs>
            <linearGradient id="legacyPath" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0" stopColor="#087fe5" />
              <stop offset="0.45" stopColor="#21c7e9" />
              <stop offset="0.8" stopColor="#78d52c" />
              <stop offset="1" stopColor="#813bea" />
            </linearGradient>
          </defs>
          <path d={PATH_D} className="legacy-path-base" />
          <motion.path
            ref={pathRef}
            d={PATH_D}
            className="legacy-path-live"
            style={{ pathLength: draw, opacity: lineOpacity }}
          />
        </svg>
        <span ref={dotRef} className="legacy-dot" aria-hidden="true" />
        <ol className="legacy-marks">
          {marks.map((m) => (
            <li
              key={m.year}
              style={{ left: `${(m.x / 1200) * 100}%`, top: `${(m.y / 130) * 100}%` }}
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
  const [currentYear, setCurrentYear] = useState(() => Math.max(new Date().getFullYear(), FOUNDED_YEAR + 1));

  useEffect(() => {
    setCurrentYear(Math.max(new Date().getFullYear(), FOUNDED_YEAR + 1));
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

            <YearNumerals progress={progress} />
            <CurvedTimeline progress={progress} currentYear={currentYear} />
            <p className="legacy-sign">Experience. Trust. Professional Protection.</p>
          </div>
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
