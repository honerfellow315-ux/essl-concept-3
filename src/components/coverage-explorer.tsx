import { useMemo, useState } from "react";
import { Search } from "lucide-react";

import { AREAS, COAST, COVERAGE_H, COVERAGE_W, OFFICES, REGION_COUNTS } from "../lib/uk-coverage";
import { AREA_NAMES, COMPANY } from "../lib/site-data";

type Layer = "all" | "manned" | "key";

const REGIONS = Object.keys(REGION_COUNTS);

/** "LS9 9BP" -> "LS", "ls" -> "LS", "Leeds" -> undefined */
function areaFromPostcode(input: string) {
  const m = input.trim().toUpperCase().match(/^([A-Z]{1,2})(\d|\s|$)/);
  return m ? m[1] : undefined;
}

export function CoverageExplorer() {
  const [layer, setLayer] = useState<Layer>("all");
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<string | null>(null);

  const codes = useMemo(() => Object.entries(AREAS).filter(([, a]) => a.r).map(([c]) => c), []);
  const inLayer = (code: string) => {
    const a = AREAS[code];
    if (!a || !a.r) return false;
    return layer === "all" ? true : layer === "key" ? a.k : true;
  };

  const q = query.trim();
  const direct = q ? areaFromPostcode(q) : undefined;
  const byName = q.length >= 3 ? codes.filter((c) => (AREA_NAMES[c] ?? "").toLowerCase().includes(q.toLowerCase())) : [];
  const matches = direct && AREAS[direct]?.r ? [direct] : byName;
  const checked = q.length > 0;
  const hit = matches[0];

  const active = selected ?? (matches.length === 1 ? hit : null);
  const info = active ? AREAS[active] : undefined;

  const counts = {
    manned: codes.length,
    key: codes.filter((c) => AREAS[c]?.k).length,
  };

  return (
    <div className="cx">
      <div className="cx-map">
        <svg viewBox={`0 0 ${COVERAGE_W} ${COVERAGE_H}`} role="img" aria-label="Interactive map of ESSL postcode-area coverage across Great Britain">
          <image href="/images/uk-satellite.jpg" x="0" y="0" width={COVERAGE_W} height={COVERAGE_H} preserveAspectRatio="none" />
          {Object.entries(AREAS).map(([code, a]) => {
            const covered = !!a.r;
            const visible = covered && inLayer(code) && (layer !== "key" || a.k);
            return (
              <path
                key={code}
                d={a.d}
                className={`lc-area cx-area${a.k ? " is-key" : ""}${covered ? "" : " is-out"}`}
                data-on={visible ? "true" : undefined}
                data-sel={active === code || matches.includes(code) ? "true" : undefined}
                onClick={covered ? () => setSelected(selected === code ? null : code) : undefined}
              >
                <title>{covered ? `${code} · ${AREA_NAMES[code] ?? ""}` : code}</title>
              </path>
            );
          })}
          <path d={COAST} className="lc-map-coast" />
          {Object.entries(OFFICES).map(([name, [x, y]]) => (
            <g key={name} className="lc-node" data-on="true">
              <circle cx={x} cy={y} r={9} className="lc-ring" />
              <circle cx={x} cy={y} r={9} className="lc-city is-hub" data-on="true" />
              <text x={x + 14} y={y + 4} className="cx-office">{name} office</text>
            </g>
          ))}
        </svg>
      </div>

      <div className="cx-panel">
        <div className="cx-search">
          <label htmlFor="cx-q">Check availability for your site</label>
          <div className="cx-input">
            <Search size={17} />
            <input
              id="cx-q"
              type="text"
              inputMode="text"
              autoComplete="off"
              placeholder="Postcode or town, e.g. LS9 9BP or Leeds"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setSelected(null);
              }}
            />
          </div>
          <p className="cx-result" aria-live="polite" data-state={checked ? (hit ? "yes" : "no") : "idle"}>
            {!checked && "Type your site postcode to see whether we cover it."}
            {checked && hit && (
              <>
                <strong>
                  {hit} · {AREA_NAMES[hit]}
                </strong>{" "}
                is covered for manned guarding &amp; stewards
                {AREAS[hit]?.k ? " and key holding." : "."}
              </>
            )}
            {checked && !hit && (
              <>
                We could not match that to a listed area. Call <a href={COMPANY.phoneHref}>{COMPANY.phone}</a> with your
                site postcode and we will confirm.
              </>
            )}
          </p>
        </div>

        <div className="cx-layers" role="group" aria-label="Service layer">
          {(
            [
              ["all", "All areas", counts.manned],
              ["manned", "Manned guarding & stewards", counts.manned],
              ["key", "Key holding", counts.key],
            ] as [Layer, string, number][]
          ).map(([id, label, n]) => (
            <button key={id} type="button" className={layer === id ? "is-on" : undefined} onClick={() => setLayer(id)}>
              {label} <b>{n}</b>
            </button>
          ))}
        </div>

        {info && active && (
          <div className="cx-detail">
            <strong>
              {active} · {AREA_NAMES[active]}
            </strong>
            <span>{info.r}</span>
            <span>Manned guarding &amp; stewards{info.k ? " · Key holding" : ""}</span>
          </div>
        )}

        <div className="cx-regions">
          {REGIONS.slice()
            .reverse()
            .map((region) => (
              <div key={region} className="cx-region">
                <h3>
                  {region} <b>{REGION_COUNTS[region]}</b>
                </h3>
                <div className="cx-chips">
                  {codes
                    .filter((c) => AREAS[c]?.r === region)
                    .filter((c) => layer !== "key" || AREAS[c]?.k)
                    .map((c) => (
                      <button
                        key={c}
                        type="button"
                        className={`${AREAS[c]?.k ? "is-key" : ""}${active === c ? " is-sel" : ""}`}
                        onClick={() => setSelected(selected === c ? null : c)}
                      >
                        <b>{c}</b> {AREA_NAMES[c]}
                      </button>
                    ))}
                </div>
              </div>
            ))}
        </div>

        <p className="cx-legend">
          <i className="is-blue" /> Manned guarding &amp; stewards ({counts.manned}) <i className="is-green" /> also key
          holding ({counts.key})
        </p>
      </div>
    </div>
  );
}
