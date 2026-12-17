/*
 * Terrain data for the 3D coverage map, built once in the browser from the real GeoJSON-derived
 * postcode shapes and coastline in uk-coverage.ts. Relief is stylised: the upland ranges sit at their
 * real latitude / longitude, but heights are exaggerated and are not survey elevation data.
 */
import { AREAS, COAST, COVERAGE_H as H, COVERAGE_W as W } from "./uk-coverage";

export type Point = [number, number];

/** Same projection as uk-coverage.ts. */
export const project = (lat: number, lon: number): Point => [
  335.7 + (lon + 1) * 53,
  814.9 - (lat - 50) * 90.65,
];

export const AREA_CODES = Object.keys(AREAS);

function rings(d: string): Point[][] {
  return d
    .split("M")
    .filter(Boolean)
    .map((part) => {
      const n = part.match(/-?\d+(\.\d+)?/g)?.map(Number) ?? [];
      const out: Point[] = [];
      for (let i = 0; i + 1 < n.length; i += 2) out.push([n[i]!, n[i + 1]!]);
      return out;
    })
    .filter((r) => r.length > 2);
}

export const COAST_RINGS = rings(COAST);

const ringArea = (r: Point[]) =>
  Math.abs(
    r.reduce(
      (s, [x, y], i) => s + x * r[(i + 1) % r.length]![1] - r[(i + 1) % r.length]![0] * y,
      0,
    ),
  ) / 2;

/** Visual centre of every postcode area (mean of its largest ring). */
export const CENTRES: Record<string, Point> = Object.fromEntries(
  AREA_CODES.map((code) => {
    const main = rings(AREAS[code]!.d).sort((a, b) => ringArea(b) - ringArea(a))[0]!;
    const sum = main.reduce<Point>((s, p) => [s[0] + p[0], s[1] + p[1]], [0, 0]);
    return [code, [sum[0] / main.length, sum[1] / main.length] as Point];
  }),
);

/** Scanline fill: writes `value` into every cell inside the rings, without anti-aliasing. */
function fill(
  grid: Uint8Array,
  gw: number,
  gh: number,
  scale: number,
  polys: Point[][],
  value: number,
) {
  for (const poly of polys) {
    let min = Infinity;
    let max = -Infinity;
    for (const [, y] of poly) {
      min = Math.min(min, y * scale);
      max = Math.max(max, y * scale);
    }
    for (let row = Math.max(0, Math.floor(min)); row <= Math.min(gh - 1, Math.ceil(max)); row++) {
      const yc = row + 0.5;
      const xs: number[] = [];
      for (let i = 0; i < poly.length; i++) {
        const [ax, ay] = poly[i]!;
        const [bx, by] = poly[(i + 1) % poly.length]!;
        const y0 = ay * scale;
        const y1 = by * scale;
        if (y0 <= yc !== y1 <= yc)
          xs.push(ax * scale + ((yc - y0) / (y1 - y0)) * (bx - ax) * scale);
      }
      xs.sort((a, b) => a - b);
      for (let i = 0; i + 1 < xs.length; i += 2) {
        const from = Math.max(0, Math.round(xs[i]!));
        const to = Math.min(gw, Math.round(xs[i + 1]!));
        if (to > from) grid.fill(value, row * gw + from, row * gw + to);
      }
    }
  }
}

function boxBlur(src: Float32Array, w: number, h: number, r: number) {
  const tmp = new Float32Array(src.length);
  const out = new Float32Array(src.length);
  const pass = (
    a: Float32Array,
    b: Float32Array,
    len: number,
    lines: number,
    step: number,
    stride: number,
  ) => {
    for (let l = 0; l < lines; l++) {
      const base = l * stride;
      let sum = 0;
      for (let i = -r; i <= r; i++) sum += a[base + Math.min(len - 1, Math.max(0, i)) * step]!;
      for (let i = 0; i < len; i++) {
        b[base + i * step] = sum / (2 * r + 1);
        sum +=
          a[base + Math.min(len - 1, i + r + 1) * step]! - a[base + Math.max(0, i - r) * step]!;
      }
    }
  };
  pass(src, tmp, w, h, 1, w);
  pass(tmp, out, h, w, w, 1);
  return out;
}

const hash = (x: number, y: number) => {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return s - Math.floor(s);
};

function noise(x: number, y: number) {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const u = fx * fx * (3 - 2 * fx);
  const v = fy * fy * (3 - 2 * fy);
  const a = hash(ix, iy) + (hash(ix + 1, iy) - hash(ix, iy)) * u;
  const b = hash(ix, iy + 1) + (hash(ix + 1, iy + 1) - hash(ix, iy + 1)) * u;
  return a + (b - a) * v;
}

/** Sharp-crested fractal noise, 0..1, used to carve ridges and valleys. */
function ridged(x: number, y: number) {
  let sum = 0;
  let amp = 0.55;
  for (let o = 0; o < 4; o++) {
    const n = 1 - Math.abs(noise(x, y) * 2 - 1);
    sum += n * n * amp;
    x *= 2.1;
    y *= 2.1;
    amp *= 0.5;
  }
  return sum;
}

/** Upland ranges: latitude, longitude, radius x (px), radius y (px), rotation (deg), height. */
const RANGES: [number, number, number, number, number, number][] = [
  [57.6, -4.9, 34, 62, 20, 1.0],
  [57.05, -3.65, 56, 30, -22, 1.0],
  [56.75, -5.0, 36, 46, 25, 0.95],
  [56.4, -4.3, 40, 24, -20, 0.7],
  [55.4, -3.6, 54, 24, -22, 0.55],
  [55.45, -2.25, 22, 18, 0, 0.45],
  [54.5, -3.1, 20, 20, 0, 0.8],
  [54.6, -2.3, 16, 40, -8, 0.6],
  [54.05, -2.1, 15, 40, 0, 0.5],
  [53.4, -1.85, 12, 28, 0, 0.4],
  [54.4, -0.95, 24, 12, 0, 0.3],
  [53.0, -3.85, 24, 26, 15, 0.85],
  [52.35, -3.65, 22, 42, 15, 0.55],
  [51.88, -3.45, 32, 12, 0, 0.55],
  [50.58, -3.92, 16, 15, 0, 0.4],
  [51.15, -3.65, 20, 10, 0, 0.3],
  [51.8, -2.05, 13, 34, 40, 0.2],
  [51.75, -0.8, 34, 9, -30, 0.16],
  [50.92, -0.5, 46, 7, -5, 0.18],
  [54.0, -0.65, 10, 24, -20, 0.16],
];

export type Terrain = {
  /** land heights in world units, on a (W + 1) x (H + 1) grid of map pixels */
  heights: Float32Array;
  /** postcode area index + 1 per cell (0 = none), at twice the map resolution */
  ids: Uint8Array;
  idW: number;
  idH: number;
  /** 255 = land, at twice the map resolution */
  mask: Uint8Array;
  /** blurred land mask with a margin of HALO_PAD px, for shallows and the drop shadow */
  halo: Uint8Array;
  haloW: number;
  haloH: number;
};

export const HALO_PAD = 80;
export const BASE_HEIGHT = 0.075;

let cache: Terrain | undefined;

export function buildTerrain(): Terrain {
  if (cache) return cache;
  const idW = W * 2;
  const idH = H * 2;
  const mask = new Uint8Array(idW * idH);
  fill(mask, idW, idH, 2, COAST_RINGS, 255);
  const ids = new Uint8Array(idW * idH);
  AREA_CODES.forEach((code, i) => fill(ids, idW, idH, 2, rings(AREAS[code]!.d), i + 1));

  const haloW = W + HALO_PAD * 2;
  const haloH = H + HALO_PAD * 2;
  const land = new Float32Array(haloW * haloH);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++)
      land[(y + HALO_PAD) * haloW + x + HALO_PAD] = mask[y * 2 * idW + x * 2]! / 255;

  const inland = boxBlur(boxBlur(land, haloW, haloH, 4), haloW, haloH, 4);
  const wide = boxBlur(boxBlur(boxBlur(land, haloW, haloH, 9), haloW, haloH, 9), haloW, haloH, 9);
  const halo = new Uint8Array(haloW * haloH);
  for (let i = 0; i < halo.length; i++) halo[i] = Math.round(Math.min(1, wide[i]!) * 255);

  const ranges = RANGES.map(([lat, lon, rx, ry, deg, amp]) => {
    const [x, y] = project(lat, lon);
    const a = (deg * Math.PI) / 180;
    return { x, y, rx, ry, cos: Math.cos(a), sin: Math.sin(a), amp };
  });

  const heights = new Float32Array((W + 1) * (H + 1));
  for (let y = 0; y <= H; y++) {
    for (let x = 0; x <= W; x++) {
      const i = (Math.min(H - 1, y) + HALO_PAD) * haloW + Math.min(W - 1, x) + HALO_PAD;
      const t = Math.min(1, Math.max(0, (inland[i]! - 0.55) / 0.45));
      if (t === 0) {
        heights[y * (W + 1) + x] = BASE_HEIGHT;
        continue;
      }
      // warp the lookup so ranges do not read as smooth ellipses
      const wx = x + (noise(x / 23, y / 23) - 0.5) * 26;
      const wy = y + (noise(x / 23 + 40, y / 23 + 9) - 0.5) * 26;
      let up = 0;
      for (const r of ranges) {
        const dx = wx - r.x;
        const dy = wy - r.y;
        const u = (dx * r.cos + dy * r.sin) / r.rx;
        const v = (-dx * r.sin + dy * r.cos) / r.ry;
        const q = u * u + v * v;
        if (q < 6) up = Math.max(up, r.amp * Math.exp(-q * 1.1));
      }
      const crest = ridged(wx / 17, wy / 17);
      const rolling = ridged(x / 31 + 7, y / 31 + 3);
      heights[y * (W + 1) + x] = BASE_HEIGHT + t * (up * (0.08 + crest * 0.34) + rolling * 0.035);
    }
  }

  cache = { heights, ids, idW, idH, mask, halo, haloW, haloH };
  return cache;
}
