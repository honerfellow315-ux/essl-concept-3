import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { Play, RotateCcw, Search } from "lucide-react";

import { AREAS, COAST, COVERAGE_H, COVERAGE_W, REGION_COUNTS } from "../lib/uk-coverage";
import { CENTRES } from "../lib/uk-terrain";
import { AREA_NAMES, COMPANY } from "../lib/site-data";
import type { Pose, UkScene } from "../lib/uk-scene";

type Layer = "all" | "key";

// Covered areas are read at render time so changes made in the admin panel show up without a rebuild.
const codesNow = () => Object.keys(AREAS).filter((c) => AREAS[c]!.r);
const REGIONS = Object.keys(REGION_COUNTS).reverse(); // London first
const HOME: Pose = { x: 285, y: 405, zoom: 1.02, tilt: 32, yaw: 0 };

/** "LS9 9BP" -> "LS", "ls" -> "LS", "Leeds" -> undefined */
function areaFromPostcode(input: string) {
  const m = input
    .trim()
    .toUpperCase()
    .match(/^([A-Z]{1,2})(\d|\s|$)/);
  return m ? m[1] : undefined;
}

/** Frames a set of areas. */
function poseFor(codes: string[]): Pose {
  if (!codes.length) return { ...HOME }; // a copy: the caller adds the user's drag to it
  const xs = codes.map((c) => CENTRES[c]![0]);
  const ys = codes.map((c) => CENTRES[c]![1]);
  const mid = (v: number[]) => (Math.min(...v) + Math.max(...v)) / 2;
  const span = Math.max(
    Math.max(...xs) - Math.min(...xs),
    (Math.max(...ys) - Math.min(...ys)) * 0.75,
  );
  return {
    x: mid(xs),
    y: mid(ys),
    zoom: Math.min(0.75, Math.max(0.24, 0.2 + span / 420)),
    tilt: 46,
    yaw: 0,
  };
}

export function CoverageAtlas({ live, onReplay }: { live: boolean; onReplay: () => void }) {
  const CODES = codesNow();
  const KEY_TOTAL = CODES.filter((c) => AREAS[c]!.k).length;
  const [layer, setLayer] = useState<Layer>("all");
  const [query, setQuery] = useState("");
  const [area, setArea] = useState<string | null>(null);
  const [region, setRegion] = useState<string | null>(null);

  const q = query.trim();
  const direct = q ? areaFromPostcode(q) : undefined;
  const byName =
    q.length >= 3
      ? CODES.filter((c) => (AREA_NAMES[c] ?? "").toLowerCase().includes(q.toLowerCase()))
      : [];
  const matches = direct && AREAS[direct]?.r ? [direct] : byName;
  const hit = matches[0];

  const selected = useMemo(() => {
    if (area) return [area];
    if (matches.length) return matches;
    return region ? CODES.filter((c) => AREAS[c]!.r === region) : [];
  }, [area, region, matches.join()]); // eslint-disable-line react-hooks/exhaustive-deps

  const detail = area ?? (matches.length === 1 ? hit! : null);

  const choose = (code: string) => {
    setQuery("");
    setRegion(null);
    setArea((current) => (current === code ? null : code));
  };
  const chooseRegion = (name: string) => {
    setQuery("");
    setArea(null);
    setRegion((current) => (current === name ? null : name));
  };
  const reset = () => {
    setQuery("");
    setArea(null);
    setRegion(null);
  };

  return (
    <>
      <section className="atlas" data-no-sink aria-labelledby="atlas-title">
        <div className="atlas-head">
          <nav className="crumbs" aria-label="Breadcrumb">
            <Link to="/">Home</Link>
            <span>
              <i>/</i>Coverage areas
            </span>
          </nav>
          <h1 id="atlas-title">From London to Leeds. Across the UK.</h1>
          <p>Manned guarding, stewards and key holding. All areas shown are currently available.</p>
        </div>

        <Map3D
          live={live}
          layer={layer}
          selected={selected}
          onPick={choose}
          onReset={reset}
          onReplay={onReplay}
        />

        <div className="atlas-controls">
          <div className="atlas-search">
            <label htmlFor="atlas-q">Check availability for your site</label>
            <div className="atlas-input">
              <Search size={18} aria-hidden="true" />
              <input
                id="atlas-q"
                type="text"
                autoComplete="off"
                placeholder="Postcode or town, e.g. LS9 9BP"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setArea(null);
                  setRegion(null);
                }}
              />
            </div>
            <p
              className="atlas-result"
              aria-live="polite"
              data-state={q ? (hit ? "yes" : "no") : "idle"}
            >
              {!q && "Type your site postcode, or tap an area on the map."}
              {q && hit && (
                <>
                  <strong>
                    {hit} · {AREA_NAMES[hit]}
                  </strong>{" "}
                  is covered for manned guarding &amp; stewards
                  {AREAS[hit]?.k ? " and key holding." : "."}
                </>
              )}
              {q && !hit && (
                <>
                  We could not match that to a listed area. Call{" "}
                  <a href={COMPANY.phoneHref}>{COMPANY.phone}</a> with your site postcode and we
                  will confirm.
                </>
              )}
            </p>
          </div>

          <div className="atlas-layers" role="group" aria-label="Service shown on the map">
            {(
              [
                ["all", "Manned guarding & stewards", CODES.length],
                ["key", "Key holding", KEY_TOTAL],
              ] as [Layer, string, number][]
            ).map(([id, label, n]) => (
              <button
                key={id}
                type="button"
                aria-pressed={layer === id}
                onClick={() => setLayer(id)}
              >
                <b>{n}</b>
                <span>{label}</span>
              </button>
            ))}
          </div>

          {detail && (
            <div className="atlas-detail">
              <strong>{AREA_NAMES[detail]}</strong>
              <span>
                {detail} postcode area, {AREAS[detail]!.r}
              </span>
              <span>Manned guarding &amp; stewards{AREAS[detail]!.k ? ", key holding" : ""}</span>
            </div>
          )}

          <ul className="atlas-key">
            <li>
              <i className="is-blue" /> Manned guarding &amp; stewards
            </li>
            <li>
              <i className="is-green" /> Also key holding
            </li>
          </ul>
        </div>
      </section>

      <section className="section page-section atlas-directory" aria-labelledby="directory-title">
        <div className="shell">
          <h2 id="directory-title">Every area we cover</h2>
          <p className="atlas-intro">Choose a region or a postcode area to see it on the map.</p>
          {REGIONS.map((name) => {
            const codes = CODES.filter(
              (c) => AREAS[c]!.r === name && (layer === "all" || AREAS[c]!.k),
            );
            if (!codes.length) return null;
            return (
              <div key={name} className="atlas-region">
                <h3>
                  <button
                    type="button"
                    aria-pressed={region === name}
                    onClick={() => {
                      chooseRegion(name);
                      scrollToMap();
                    }}
                  >
                    {name}
                    <small>
                      {codes.length} {codes.length === 1 ? "area" : "areas"}
                    </small>
                  </button>
                </h3>
                <div className="atlas-chips">
                  {codes.map((c) => (
                    <button
                      key={c}
                      type="button"
                      data-key={AREAS[c]!.k || undefined}
                      aria-pressed={area === c}
                      onClick={() => {
                        choose(c);
                        scrollToMap();
                      }}
                    >
                      <b>{c}</b>
                      {AREA_NAMES[c]}
                    </button>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </>
  );
}

function scrollToMap() {
  document.querySelector(".map3d")?.scrollIntoView({ behavior: "smooth", block: "center" });
}

/** The interactive relief map. Falls back to a flat SVG map when WebGL is not available. */
function Map3D({
  live,
  layer,
  selected,
  onPick,
  onReset,
  onReplay,
}: {
  live: boolean;
  layer: Layer;
  selected: string[];
  onPick: (code: string) => void;
  onReset: () => void;
  onReplay: () => void;
}) {
  const CODES = codesNow();
  const boxRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const labelRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const [cities, setCities] = useState<{ name: string; office?: boolean }[]>([]);
  const [failed, setFailed] = useState(false);

  // latest props, read by the render loop without rebuilding the scene
  const view = useRef({ layer, selected, onPick });
  view.current = { layer, selected, onPick };
  const orbit = useRef({ yaw: 0, tilt: 0 });
  /** pointer position over the map, -1..1, for a slight mouse-follow */
  const hover = useRef({ x: 0, y: 0 });

  useEffect(() => {
    if (!live) return;
    const canvas = canvasRef.current!;
    const box = boxRef.current!;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let scene: UkScene | undefined;
    let raf = 0;
    let dead = false;
    let onScreen = true;
    let io: IntersectionObserver | undefined;
    let ro: ResizeObserver | undefined;
    let drag: { x: number; y: number; moved: number } | null = null;

    const local = (e: PointerEvent) => {
      const r = canvas.getBoundingClientRect();
      return [e.clientX - r.left, e.clientY - r.top] as const;
    };
    const down = (e: PointerEvent) => {
      drag = { x: e.clientX, y: e.clientY, moved: 0 };
      canvas.setPointerCapture(e.pointerId);
    };
    const move = (e: PointerEvent) => {
      if (drag && e.pointerType === "mouse" && !(e.buttons & 1)) drag = null; // the release was missed
      if (!drag) {
        const [px, py] = local(e);
        if (e.pointerType === "mouse" && !still) {
          hover.current = {
            x: (px / canvas.clientWidth) * 2 - 1,
            y: (py / canvas.clientHeight) * 2 - 1,
          };
        }
        const code = scene?.pick(px, py);
        canvas.style.cursor = code && AREAS[code]?.r ? "pointer" : "grab";
        return;
      }
      const dx = e.clientX - drag.x;
      const dy = e.clientY - drag.y;
      drag.moved += Math.abs(dx) + Math.abs(dy);
      drag.x = e.clientX;
      drag.y = e.clientY;
      orbit.current.yaw = Math.min(22, Math.max(-22, orbit.current.yaw - dx * 0.07));
      orbit.current.tilt = Math.min(10, Math.max(-12, orbit.current.tilt - dy * 0.05));
    };
    const leave = () => (hover.current = { x: 0, y: 0 });
    const up = (e: PointerEvent) => {
      if (drag && drag.moved < 8) {
        const code = scene?.pick(...local(e));
        if (code && AREAS[code]?.r) view.current.onPick(code);
      }
      drag = null;
    };
    const cancel = () => (drag = null);

    import("../lib/uk-scene")
      .then(({ CITIES, createUkScene }) => {
        if (dead) return;
        scene = createUkScene(canvas);
        setCities(CITIES);
        box.dataset["ready"] = "true";
        const pose: Pose = { ...HOME };
        const lit: Record<string, number> = {};
        let last = 0;
        const frame = (now: number) => {
          raf = requestAnimationFrame(frame);
          if (!onScreen) return;
          const dt = Math.min(0.05, last ? (now - last) / 1000 : 0.016);
          last = now;
          const ease = still ? 1 : 1 - Math.exp(-dt * 2.4);
          const { layer: l, selected: sel } = view.current;
          const goal = poseFor(sel);
          goal.yaw += orbit.current.yaw - hover.current.x * 3.5;
          goal.tilt += orbit.current.tilt - hover.current.y * 2;
          (Object.keys(pose) as (keyof Pose)[]).forEach(
            (k) => (pose[k] += (goal[k] - pose[k]) * ease),
          );
          const chosen = new Set(sel);
          scene!.setPose(pose);
          scene!.setAreas(
            (c) => {
              const want =
                !AREAS[c]!.r || (l === "key" && !AREAS[c]!.k)
                  ? 0
                  : chosen.size && !chosen.has(c)
                    ? 0.55
                    : 1;
              lit[c] = (lit[c] ?? want) + (want - (lit[c] ?? want)) * ease;
              return lit[c]!;
            },
            (c) => chosen.has(c),
          );
          scene!.render(still ? 0 : now / 1000);
          const close = pose.zoom < 0.6;
          const roomy = box.clientWidth > 640;
          scene!.placeLabels(
            labelRefs.current,
            (c) => c.office || (close ? true : roomy && !!c.town),
          );
        };
        raf = requestAnimationFrame(frame);
        io = new IntersectionObserver(([en]) => (onScreen = !!en?.isIntersecting));
        io.observe(box);
        ro = new ResizeObserver(() => scene?.resize());
        ro.observe(box);
        canvas.addEventListener("pointerdown", down);
        canvas.addEventListener("pointermove", move);
        canvas.addEventListener("pointerup", up);
        canvas.addEventListener("pointercancel", cancel);
        canvas.addEventListener("pointerleave", leave);
      })
      .catch(() => setFailed(true));

    return () => {
      dead = true;
      cancelAnimationFrame(raf);
      io?.disconnect();
      ro?.disconnect();
      canvas.removeEventListener("pointerdown", down);
      canvas.removeEventListener("pointermove", move);
      canvas.removeEventListener("pointerup", up);
      canvas.removeEventListener("pointercancel", cancel);
      canvas.removeEventListener("pointerleave", leave);
      scene?.dispose();
      delete box.dataset["ready"];
    };
  }, [live]);

  return (
    <div className="map3d" ref={boxRef}>
      {failed ? (
        <svg
          className="map3d-flat"
          viewBox={`0 0 ${COVERAGE_W} ${COVERAGE_H}`}
          role="img"
          aria-label="Map of ESSL postcode-area coverage"
        >
          <path d={COAST} className="map3d-flat-land" />
          {CODES.filter((c) => layer === "all" || AREAS[c]!.k).map((c) => (
            <path
              key={c}
              d={AREAS[c]!.d}
              className="map3d-flat-area"
              data-key={AREAS[c]!.k || undefined}
              data-sel={selected.includes(c) || undefined}
              onClick={() => onPick(c)}
            />
          ))}
        </svg>
      ) : (
        // keyed on `live` because a disposed WebGL context cannot be reused
        <canvas
          key={String(live)}
          ref={canvasRef}
          role="img"
          aria-label="3D map of Great Britain showing the postcode areas ESSL covers, with offices in London and Leeds"
        />
      )}
      <div className="map3d-labels" aria-hidden="true">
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
      <div className="map3d-tools">
        <button
          type="button"
          onClick={() => {
            orbit.current = { yaw: 0, tilt: 0 };
            onReset();
          }}
        >
          <RotateCcw size={14} aria-hidden="true" /> Reset view
        </button>
        <button type="button" onClick={onReplay}>
          <Play size={14} aria-hidden="true" /> Replay intro
        </button>
      </div>
    </div>
  );
}
