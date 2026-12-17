import { useEffect, useRef, useState } from "react";

import { AREAS, REGION_COUNTS } from "../lib/uk-coverage";
import { CENTRES } from "../lib/uk-terrain";
import { logoWhite } from "../lib/images";
import type { Pose, UkScene } from "../lib/uk-scene";

/** Total length of the opening flight, including the final hold. */
const DURATION = 7;
/** Give up and show the page if the 3D scene has not started by then. */
const LOAD_LIMIT_MS = 6000;

/** Camera keyframes: [seconds, pose]. */
const FLIGHT: [number, Pose][] = [
  [0, { x: 280, y: 430, zoom: 1.4, tilt: 6, yaw: -24 }],
  [1.7, { x: 368, y: 662, zoom: 0.36, tilt: 56, yaw: 18 }],
  [3.2, { x: 320, y: 580, zoom: 0.44, tilt: 54, yaw: 4 }],
  [4.6, { x: 316, y: 462, zoom: 0.4, tilt: 57, yaw: -18 }],
  [6.3, { x: 285, y: 432, zoom: 0.98, tilt: 32, yaw: 0 }],
];

/** When each region lights up, following the camera from London northwards. */
const BEATS: [number, string][] = [
  [1.1, "Greater London"],
  [1.8, "South East"],
  [2.4, "South West"],
  [2.9, "West Midlands"],
  [3.4, "East Midlands"],
  [3.9, "North West"],
  [4.45, "North East"],
  [5.2, "Scotland"],
];

const smooth = (t: number) => t * t * (3 - 2 * t);
const clamp = (t: number) => Math.min(1, Math.max(0, t));

/** Catmull-Rom through the keyframes, so the camera never stops between them. */
function poseAt(t: number): Pose {
  const last = FLIGHT.length - 1;
  let i = 0;
  while (i < last - 1 && t >= FLIGHT[i + 1]![0]) i++;
  const [t1, p1] = FLIGHT[i]!;
  const [t2, p2] = FLIGHT[i + 1]!;
  const p0 = FLIGHT[Math.max(0, i - 1)]![1];
  const p3 = FLIGHT[Math.min(last, i + 2)]![1];
  let u = clamp((t - t1) / (t2 - t1));
  if (i === 0) u = u * u * (2 - u); // ease away from the opening frame
  if (i === last - 1) u = u + u * u - u * u * u; // settle into the final frame
  const mix = (k: keyof Pose) => {
    const m1 = i === 0 ? 0 : (p2[k] - p0[k]) / 2;
    const m2 = i === last - 1 ? 0 : (p3[k] - p1[k]) / 2;
    const u2 = u * u;
    const u3 = u2 * u;
    return (
      (2 * u3 - 3 * u2 + 1) * p1[k] +
      (u3 - 2 * u2 + u) * m1 +
      (-2 * u3 + 3 * u2) * p2[k] +
      (u3 - u2) * m2
    );
  };
  return { x: mix("x"), y: mix("y"), zoom: mix("zoom"), tilt: mix("tilt"), yaw: mix("yaw") };
}

/** Seconds at which an area starts to light: regions in order, areas inside a region rippling outwards. */
const LIGHT_AT: Record<string, number> = (() => {
  const out: Record<string, number> = {};
  for (const [at, region] of BEATS) {
    Object.keys(AREAS)
      .filter((c) => AREAS[c]!.r === region)
      .sort((a, b) => CENTRES[b]![1] - CENTRES[a]![1])
      .forEach((c, i, all) => (out[c] = at + (i / all.length) * 0.45));
  }
  return out;
})();

const TOTAL = Object.values(REGION_COUNTS).reduce((a, b) => a + b, 0);

export function CoverageIntro({ onLeave, onDone }: { onLeave: () => void; onDone: () => void }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const labelRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const barRef = useRef<HTMLSpanElement>(null);
  const skipRef = useRef<HTMLButtonElement>(null);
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
      exit = window.setTimeout(() => callbacks.current.onDone(), 800);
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
            LIGHT_AT[c] === undefined ? 0 : smooth(clamp((t - LIGHT_AT[c]!) / 0.45)),
          );
          scene!.render(t, smooth(clamp((t - 1.6) / 3)), 0.15 + 0.85 * smooth(clamp(t / 1.6)));
          CITIES.forEach((c, i) => {
            const el = labelRefs.current[i];
            if (!el) return;
            const p = scene!.cityOnScreen(i);
            // only the two offices are named during the flight, so labels never pile up
            const on = c.office && t > (c.name === "London" ? 1.2 : 3.8);
            el.style.transform = `translate3d(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px, 0)`;
            el.style.opacity = on && p.visible ? "1" : "0";
          });
          if (barRef.current) barRef.current.style.transform = `scaleX(${t / DURATION})`;
          const b = BEATS.filter(([at]) => t >= at).length - 1;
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

  const finale = beat >= BEATS.length - 1;

  return (
    <div
      className="ci"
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
          {finale ? "From London to Leeds. Across the UK." : (BEATS[beat]?.[1] ?? "ESSL coverage")}
        </p>
        <p className="ci-count">
          <b>{count}</b> of {TOTAL} postcode areas
        </p>
      </div>
      <span className="ci-bar" ref={barRef} aria-hidden="true" />
    </div>
  );
}
