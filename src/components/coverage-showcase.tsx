import { useId, useState } from "react";
import { motion } from "framer-motion";
import { ArrowUpRight } from "lucide-react";
import { Link } from "@tanstack/react-router";

import { COAST, GRID_LAT, GRID_LON, OFFICES } from "../lib/uk-coverage";

/*
 * Real geography: every pin sits at the city's true latitude/longitude, projected with the same
 * 560x850 frame as the satellite image and the postcode map (see lib/uk-coverage.ts), so this map
 * and the Coverage page always agree. Labels sit beside their pin on a short leader line because
 * Leeds, Bradford and York are only a few miles apart.
 */
const VB = { x: 176, y: 340, w: 272, h: 372 };

type City = {
  name: string;
  x: number;
  y: number;
  /** label anchor, in the same units as x / y */
  lx: number;
  ly: number;
  side: "l" | "r";
};

const CITIES: City[] = [
  { name: "Newcastle", x: 303.0, y: 363.5, lx: 322, ly: 358, side: "r" },
  { name: "Middlesbrough", x: 323.3, y: 400.2, lx: 340, ly: 394, side: "r" },
  { name: "Darlington", x: 306.4, y: 404.6, lx: 286, ly: 412, side: "l" },
  { name: "York", x: 331.4, y: 456.0, lx: 350, ly: 446, side: "r" },
  { name: "Hull", x: 370.9, y: 475.3, lx: 388, ly: 470, side: "r" },
  { name: "Bradford", x: 295.8, y: 470.9, lx: 276, ly: 462, side: "l" },
  { name: "Leeds", x: 306.6, y: 470.3, lx: 322, ly: 494, side: "r" },
  { name: "London", x: 382.0, y: 678.2, lx: 364, ly: 690, side: "l" },
];

const at = (name: string) => {
  const c = CITIES.find((city) => city.name === name);
  if (!c) throw new Error(`Unknown city ${name}`);
  return `${c.x} ${c.y}`;
};

/** Main corridor and the spokes off it, drawn city to city. */
const ROUTES: string[] = [
  `M${at("London")} C 372 600, 330 540, ${at("Leeds")}`,
  `M${at("Leeds")} C 312 445, 312 425, ${at("Darlington")}`,
  `M${at("Darlington")} C 300 392, 300 378, ${at("Newcastle")}`,
  `M${at("Darlington")} L ${at("Middlesbrough")}`,
  `M${at("Leeds")} C 318 466, 326 462, ${at("York")}`,
  `M${at("York")} C 345 466, 358 472, ${at("Hull")}`,
  `M${at("Leeds")} L ${at("Bradford")}`,
];

const pctX = (x: number) => ((x - VB.x) / VB.w) * 100;
const pctY = (y: number) => ((y - VB.y) / VB.h) * 100;

export function CoverageShowcase({ locations }: { locations: string[] }) {
  const [active, setActive] = useState<string | null>(null);
  const clipId = useId().replace(/:/g, "");
  const isOffice = (name: string) => name in OFFICES;

  return (
    <div className="shell coverage-layout">
      <div className="coverage-copy">
        <div className="eyebrow">
          <span className="eyebrow-rule" />
          <span>Where we operate</span>
        </div>
        <h2>
          From London to Leeds.
          <br />
          <em>One trusted name.</em>
        </h2>
        <p>
          ESSL delivers professional security solutions across a broad network of locations
          throughout the United Kingdom.
        </p>
        <ul className="coverage-key" aria-label="Map key">
          <li>
            <i className="key-dot key-dot-office" /> Office
          </li>
          <li>
            <i className="key-dot" /> Coverage
          </li>
        </ul>
        <ul className="location-list" aria-label="Locations served by ESSL">
          {locations.map((name) => (
            <li key={name}>
              <Link
                to="/coverage"
                data-active={active === name ? "true" : undefined}
                onMouseEnter={() => setActive(name)}
                onMouseLeave={() => setActive(null)}
                onFocus={() => setActive(name)}
                onBlur={() => setActive(null)}
              >
                <span className="location-name">{name}</span>
                {isOffice(name) ? <small>Office</small> : null}
                <ArrowUpRight size={15} aria-hidden="true" />
              </Link>
            </li>
          ))}
        </ul>
        <Link className="text-link" to="/coverage">
          Explore all coverage areas <ArrowUpRight size={14} />
        </Link>
      </div>

      <motion.div
        className="coverage-map"
        role="group"
        aria-label="Map of the UK showing the cities ESSL serves, from London to Newcastle"
        initial={{ opacity: 0, y: 28 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.2 }}
        transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
      >
        <svg
          viewBox={`${VB.x} ${VB.y} ${VB.w} ${VB.h}`}
          preserveAspectRatio="xMidYMid slice"
          aria-hidden="true"
        >
          <defs>
            <clipPath id={clipId}>
              <path d={COAST} />
            </clipPath>
            <radialGradient id={`${clipId}-glow`} cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#21c7e9" stopOpacity="0.55" />
              <stop offset="100%" stopColor="#21c7e9" stopOpacity="0" />
            </radialGradient>
          </defs>

          {GRID_LAT.filter(([y]) => y > VB.y && y < VB.y + VB.h).map(([y]) => (
            <line key={y} x1={VB.x} x2={VB.x + VB.w} y1={y} y2={y} className="map-graticule" />
          ))}
          {GRID_LON.filter(([x]) => x > VB.x && x < VB.x + VB.w).map(([x]) => (
            <line key={x} x1={x} x2={x} y1={VB.y} y2={VB.y + VB.h} className="map-graticule" />
          ))}

          <g clipPath={`url(#${clipId})`}>
            <image
              href="/images/uk-satellite.jpg"
              x="0"
              y="0"
              width="560"
              height="850"
              preserveAspectRatio="none"
              className="map-satellite"
            />
            <rect x={VB.x} y={VB.y} width={VB.w} height={VB.h} className="map-tint" />
          </g>
          <path d={COAST} className="map-coast" />

          {ROUTES.map((d, i) => (
            <motion.path
              key={d}
              d={d}
              className="map-route"
              initial={{ pathLength: 0, opacity: 0 }}
              whileInView={{ pathLength: 1, opacity: 1 }}
              viewport={{ once: true, amount: 0.3 }}
              transition={{ duration: 1.4, delay: 0.5 + i * 0.12, ease: [0.22, 1, 0.36, 1] }}
            />
          ))}

          {CITIES.map((c) => {
            const hub = isOffice(c.name);
            const on = active === c.name;
            return (
              <g
                key={c.name}
                className="map-pin"
                data-hub={hub ? "true" : undefined}
                data-active={on ? "true" : undefined}
              >
                <line x1={c.x} y1={c.y} x2={c.lx} y2={c.ly} className="map-leader" />
                {hub ? (
                  <circle
                    cx={c.x}
                    cy={c.y}
                    r="9"
                    fill={`url(#${clipId}-glow)`}
                    className="map-pulse"
                  />
                ) : null}
                <circle cx={c.x} cy={c.y} r={hub ? 3.4 : 2.6} className="map-dot" />
              </g>
            );
          })}
        </svg>

        {GRID_LAT.filter(([y]) => y > VB.y + 8 && y < VB.y + VB.h - 8).map(([y, label]) => (
          <span key={label} className="map-degree map-degree-lat" style={{ top: `${pctY(y)}%` }}>
            {label}
          </span>
        ))}

        {CITIES.map((c) => (
          <button
            type="button"
            key={c.name}
            className={`map-label is-${c.side}`}
            data-hub={isOffice(c.name) ? "true" : undefined}
            data-active={active === c.name ? "true" : undefined}
            style={{ left: `${pctX(c.lx)}%`, top: `${pctY(c.ly)}%` }}
            onMouseEnter={() => setActive(c.name)}
            onMouseLeave={() => setActive(null)}
            onFocus={() => setActive(c.name)}
            onBlur={() => setActive(null)}
          >
            {c.name}
          </button>
        ))}

        <span className="map-compass" aria-hidden="true">
          N
        </span>
        <span className="map-credit">Offices in London and Leeds</span>
      </motion.div>
    </div>
  );
}
