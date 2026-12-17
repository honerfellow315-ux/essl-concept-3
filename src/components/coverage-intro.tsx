import { useEffect, useRef, useState } from "react";

import { AREAS, REGION_COUNTS } from "../lib/uk-coverage";
import { CENTRES, project } from "../lib/uk-terrain";
import { PLACES } from "../lib/uk-places";
import { logoWhite } from "../lib/images";
import type { Pose, UkScene } from "../lib/uk-scene";

/** Total length of the opening flight, including the final hold. */
const DURATION = 12;
/** Give up and show the page if the 3D scene has not started by then. */
const LOAD_LIMIT_MS = 6000;
/** After this the line is complete and the scene holds before the page opens. */
const FINALE_AT = 10.4;

/** The tour line: it reaches each city at `at` seconds. The camera stays calm and only circles the island. */
const TOUR: { name: string; at: number }[] = [
  { name: "London", at: 1.4 },
  { name: "Bristol", at: 2.2 },
  { name: "Birmingham", at: 3.0 },
  { name: "Leicester", at: 3.6 },
  { name: "Sheffield", at: 4.3 },
  { name: "Manchester", at: 5.0 },
  { name: "Liverpool", at: 5.7 },
  { name: "Glasgow", at: 7.0 },
  { name: "Edinburgh", at: 7.9 },
  { name: "Newcastle", at: 8.8 },
  { name: "Leeds", at: 9.7 },
];

const placeAt = (name: string) => {
  const p = PLACES.find((q) => q[0] === name)!;
  return project(p[1], p[2]);
};

/** One slow cinematic turn around the whole island, with a gentle push in at the start. */
function poseAt(t: number): Pose {
  const u = clamp(t / DURATION);
  const turn = 0.65 * u + 0.35 * smooth(u);
  return {
    x: 285,
    y: 432,
    zoom: 0.92 + 0.3 * (1 - smooth(clamp(t / 2.5))),
    tilt: 34 + 12 * smooth(clamp(t / 3)) - 6 * smooth(clamp((t - 9) / 3)),
    yaw: 360 * turn,
  };
}

/** How far along the line (0..1) it is at time t, given where each city sits along it. */
function lineAt(t: number, sits: number[]): number {
  if (t <= 0) return 0;
  const first = TOUR[0]!;
  if (t < first.at) return smooth(t / first.at) * (sits[0] ?? 0);
  for (let i = 1; i < TOUR.length; i++) {
    const from = TOUR[i - 1]!;
    const to = TOUR[i]!;
    if (t <= to.at) {
      const q = clamp((t - from.at) / (to.at - from.at));
      return (sits[i - 1] ?? 0) + ((sits[i] ?? 1) - (sits[i - 1] ?? 0)) * smooth(q);
    }
  }
  return 1;
}

/** When each region lights up, following the tour. */
const REGIONS: [number, string][] = [
  [1.0, "Greater London"],
  [1.7, "South East"],
  [2.1, "South West"],
  [2.8, "West Midlands"],
  [3.4, "East Midlands"],
  [4.8, "North West"],
  [6.6, "Scotland"],
  [8.4, "North East"],
];

const smooth = (t: number) => t * t * (3 - 2 * t);
const clamp = (t: number) => Math.min(1, Math.max(0, t));

/** Seconds at which an area starts to light: regions in order, areas inside a region rippling outwards. */
const LIGHT_AT: Record<string, number> = (() => {
  const out: Record<string, number> = {};
  for (const [at, region] of REGIONS) {
    Object.keys(AREAS)
      .filter((c) => AREAS[c]!.r === region)
      .sort((a, b) => CENTRES[b]![1] - CENTRES[a]![1])
      .forEach((c, i, all) => (out[c] = at + (i / all.length) * 0.8));
  }
  return out;
})();

const TOTAL = Object.values(REGION_COUNTS).reduce((a, b) => a + b, 0);

export function CoverageIntro({ onLeave, onDone }: { onLeave: () => void; onDone: () => void }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const labelRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const barRef = useRef<HTMLSpanElement>(null);
  const skipRef = useRef<HTMLButtonElement>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [beat, setBeat] = useState(-1);
  const [count, setCount] = useState(0);
  const [cities, setCities] = useState<{ name: string; office?: boolean }[]>([]);
  const callbacks = useRef({ onLeave, onDone });
  callbacks.current = { onLeave, onDone };

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      callbacks.current.onLeave();
      callbacks.current.onDone();
      return;
    }
    let scene: UkScene | undefined;
    let raf = 0;
    let exit = 0;
    let dead = false;
    let ended = false;
    let watchdog = 0;

    const root = document.documentElement;
    const previous = root.style.overflow;
    root.style.overflow = "hidden";
    window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
    skipRef.current?.focus({ preventScroll: true });

    const finish = () => {
      if (ended) return;
      ended = true;
      setLeaving(true);
      root.style.overflow = previous;
      callbacks.current.onLeave(); // the page map starts building behind the fade
      // the map swells towards the viewer and dissolves, so the page seems to open out of it
      const el = rootRef.current;
      if (el) {
        el.style.transition = "opacity 1.2s ease 0.1s, transform 1.4s cubic-bezier(0.6, 0, 0.2, 1), filter 1.2s ease";
        el.style.transform = "scale(1.3)";
        el.style.filter = "blur(6px)";
      }
      exit = window.setTimeout(() => callbacks.current.onDone(), 1400);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && finish();
    window.addEventListener("keydown", onKey);
    skipRef.current?.addEventListener("click", finish);
    const skip = skipRef.current;
    watchdog = window.setTimeout(finish, LOAD_LIMIT_MS);

    const onResize = () => scene?.resize();
    window.addEventListener("resize", onResize);

    import("../lib/uk-scene")
      .then(({ CITIES, createUkScene }) => {
        if (dead || ended || !canvasRef.current) return;
        scene = createUkScene(canvasRef.current);
        window.clearTimeout(watchdog);
        const sits = scene.buildTour(TOUR.map((stop) => placeAt(stop.name)));
        setCities(CITIES);
        setReady(true);
        let start = 0;
        let last = 0;
        let elapsed = 0;
        let shownBeat = -1;
        let shownCount = 0;
        const frame = (now: number) => {
          if (!start) start = last = now;
          // a slow frame stretches the flight a little instead of jumping ahead
          elapsed += Math.min(0.1, (now - last) / 1000);
          last = now;
          const t = Math.min(DURATION, elapsed);
          scene!.setPose(poseAt(t));
          scene!.setAreas((c) =>
            LIGHT_AT[c] === undefined ? 0 : smooth(clamp((t - LIGHT_AT[c]!) / 0.6)),
          );
          scene!.render(t, 0, 0.15 + 0.85 * smooth(clamp(t / 1.8)), lineAt(t, sits));
          // a name appears as the line reaches its city and stays
          scene!.placeLabels(labelRefs.current, (c) =>
            TOUR.some((stop) => stop.name === c.name && t >= stop.at - 0.1),
          );
          if (barRef.current) barRef.current.style.transform = `scaleX(${t / DURATION})`;
          const b =
            t >= FINALE_AT ? TOUR.length : TOUR.filter((stop) => t >= stop.at - 0.3).length - 1;
          if (b !== shownBeat) setBeat((shownBeat = b));
          const n = Object.values(LIGHT_AT).filter((at) => t >= at).length;
          if (n !== shownCount) setCount((shownCount = n));
          if (t >= DURATION) finish();
          if (!dead) raf = requestAnimationFrame(frame);
        };
        raf = requestAnimationFrame(frame);
      })
      .catch(finish); // no WebGL or the chunk failed to load: go straight to the page

    return () => {
      dead = true;
      cancelAnimationFrame(raf);
      window.clearTimeout(exit);
      window.clearTimeout(watchdog);
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("resize", onResize);
      skip?.removeEventListener("click", finish);
      root.style.overflow = previous;
      scene?.dispose();
    };
  }, []);

  const finale = beat >= TOUR.length;

  return (
    <div
      className="ci"
      ref={rootRef}
      data-ready={ready || undefined}
      data-leaving={leaving || undefined}
      role="dialog"
      aria-modal="true"
      aria-label="ESSL coverage introduction"
    >
      <noscript>
        <style>{".ci{display:none}"}</style>
      </noscript>
      <canvas ref={canvasRef} className="ci-canvas" aria-hidden="true" />
      <div className="ci-labels" aria-hidden="true">
        {cities.map((c, i) => (
          <span
            key={c.name}
            className="map3d-label"
            data-office={c.office || undefined}
            ref={(el) => void (labelRefs.current[i] = el)}
          >
            <span>{c.office ? `${c.name} office` : c.name}</span>
          </span>
        ))}
      </div>
      <div className="ci-shade" aria-hidden="true" />
      <img className="ci-logo" src={logoWhite.url} alt="ESSL" width="1200" height="400" />
      <button type="button" className="ci-skip" ref={skipRef}>
        Skip intro
      </button>
      <div className="ci-caption" aria-hidden="true">
        <p className="ci-title" key={finale ? "finale" : beat}>
          {finale ? "From London to Leeds. Across the UK." : (TOUR[beat]?.name ?? "ESSL coverage")}
        </p>
        <p className="ci-count">
          <b>{count}</b> of {TOTAL} postcode areas
        </p>
      </div>
      <span className="ci-bar" ref={barRef} aria-hidden="true" />
    </div>
  );
}
