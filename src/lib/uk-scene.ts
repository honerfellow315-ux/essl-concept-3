/*
 * WebGL scene for the coverage map: a relief model of Great Britain standing in the sea, with the
 * ESSL postcode areas tinted onto the terrain. Loaded on demand in the browser only.
 */
import * as THREE from "three";

import { AREAS, COVERAGE_H as H, COVERAGE_W as W, OFFICES } from "./uk-coverage";
import { PLACES, ROADS } from "./uk-places";
import {
  AREA_CODES,
  BASE_HEIGHT,
  COAST_RINGS,
  HALO_PAD,
  buildTerrain,
  project,
  type Point,
} from "./uk-terrain";

export const CITIES: { name: string; at: Point; office?: boolean; town?: boolean }[] = [
  { name: "London", at: OFFICES["London"]!, office: true },
  { name: "Leeds", at: OFFICES["Leeds"]!, office: true },
  { name: "Newcastle", at: project(54.978, -1.617) },
  { name: "Middlesbrough", at: project(54.574, -1.235) },
  { name: "Darlington", at: project(54.524, -1.553) },
  { name: "York", at: project(53.96, -1.082) },
  { name: "Hull", at: project(53.745, -0.336) },
  { name: "Bradford", at: project(53.795, -1.759) },
  ...PLACES.filter((p) => p[4]).map(([name, lat, lon]) => ({
    name,
    at: project(lat, lon),
    town: true,
  })),
];

/** Camera description: look-at point in map pixels, distance factor (1 = whole island), tilt and turn in degrees. */
export type Pose = { x: number; y: number; zoom: number; tilt: number; yaw: number };

const FOV = 30;
const SEA = new THREE.Color("#061028");

const wx = (x: number) => (x - W / 2) / 100;
const wz = (y: number) => (y - H / 2) / 100;

const landVertex = /* glsl */ `
  uniform float rise;
  varying vec2 vUv;
  varying vec3 vPos;
  varying vec3 vNormal2;
  void main() {
    vUv = uv;
    vec3 p = position;
    p.y *= rise;
    vec4 world = modelMatrix * vec4(p, 1.0);
    vPos = world.xyz;
    vNormal2 = normalize(vec3(normal.x * rise, normal.y, normal.z * rise));
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;

const noiseGlsl = /* glsl */ `
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y);
  }
  float fbm(vec2 p) {
    float s = 0.0, a = 0.5;
    for (int i = 0; i < 4; i++) { s += noise(p) * a; p *= 2.03; a *= 0.5; }
    return s;
  }
`;

const landFragment = /* glsl */ `
  uniform sampler2D idMap;
  uniform sampler2D landMask;
  uniform sampler2D state;
  uniform vec2 texel;
  varying vec2 vUv;
  varying vec3 vPos;
  varying vec3 vNormal2;
  ${noiseGlsl}

  float idAt(vec2 uv) { return floor(texture2D(idMap, uv).r * 255.0 + 0.5); }
  vec4 stateOf(float id) { return texture2D(state, vec2((id + 0.5) / 128.0, 0.5)); }

  void main() {
    float land = texture2D(landMask, vUv).r;
    if (land < 0.35) discard;

    vec2 q = vPos.xz;
    float h = vPos.y - ${BASE_HEIGHT.toFixed(3)};
    float patches = fbm(q * 9.0);
    float grain = fbm(q * 38.0);

    vec3 col = mix(vec3(0.085, 0.165, 0.105), vec3(0.205, 0.265, 0.145), smoothstep(0.3, 0.72, patches));
    col = mix(col, vec3(0.27, 0.245, 0.165), smoothstep(0.025, 0.13, h + (grain - 0.5) * 0.05));
    col = mix(col, vec3(0.36, 0.345, 0.315), smoothstep(0.12, 0.27, h + (patches - 0.5) * 0.08));
    col = mix(col, vec3(0.66, 0.68, 0.70), smoothstep(0.27, 0.37, h + (grain - 0.5) * 0.08));
    col *= 0.86 + grain * 0.3;

    // fine surface bumps on top of the mesh normals
    float e = 0.012;
    float n0 = fbm(q * 22.0);
    vec3 n = normalize(vNormal2 + vec3(n0 - fbm((q + vec2(e, 0.0)) * 22.0), 0.0, n0 - fbm((q + vec2(0.0, e)) * 22.0)) * 2.2);

    vec3 sun = normalize(vec3(-0.62, 0.58, -0.36));
    float diffuse = max(dot(n, sun), 0.0);
    vec3 light = mix(vec3(0.20, 0.24, 0.34), vec3(0.42, 0.55, 0.78), n.y * 0.5 + 0.5) + vec3(1.35, 1.17, 0.94) * diffuse;

    float id = idAt(vUv);
    vec4 s = stateOf(id);
    float lit = id > 0.5 ? s.r : 0.0;
    float sel = id > 0.5 ? s.b : 0.0;

    vec3 tint = mix(vec3(0.035, 0.40, 0.90), vec3(0.03, 0.62, 0.55), s.g);
    float lum = dot(col, vec3(0.3, 0.55, 0.15));
    col = mix(col, tint * (0.34 + lum * 2.4), lit * 0.72);
    col = col * light;
    col += tint * lit * 0.06 + tint * sel * 0.22;

    // borders between postcode areas
    vec2 o = max(fwidth(vUv) * 0.9, texel);
    float edge = 0.0;
    float edgeLit = lit;
    float edgeSel = sel;
    vec2 dirs[4] = vec2[4](vec2(1, 0), vec2(-1, 0), vec2(0, 1), vec2(0, -1));
    for (int i = 0; i < 4; i++) {
      float other = idAt(vUv + dirs[i] * o);
      if (other != id && other > 0.5 && id > 0.5) {
        edge += 0.25;
        vec4 os = stateOf(other);
        edgeLit = max(edgeLit, os.r);
        edgeSel = max(edgeSel, os.b);
      }
    }
    edge = min(1.0, edge * 2.0);
    col = mix(col, vec3(0.72, 0.89, 1.0), edge * (0.07 + edgeLit * 0.45));
    col = mix(col, vec3(1.0), edge * edgeSel * 0.9);

    float haze = smoothstep(7.0, 16.0, length(vPos - cameraPosition) * 0.6);
    gl_FragColor = vec4(mix(col, vec3(0.024, 0.063, 0.157), haze), 1.0);
  }
`;

const seaFragment = /* glsl */ `
  uniform sampler2D halo;
  uniform float time;
  uniform float rise;
  uniform vec2 haloOrigin;
  uniform vec2 haloSize;
  varying vec3 vPos;
  ${noiseGlsl}

  float coast(vec2 p) {
    vec2 uv = (p - haloOrigin) / haloSize;
    if (uv.x < 0.0 || uv.y < 0.0 || uv.x > 1.0 || uv.y > 1.0) return 0.0;
    return texture2D(halo, uv).r;
  }
  float wave(vec2 p) { return noise(p * 5.0 + time * 0.16) + noise(p * 11.0 - time * 0.22) * 0.5; }

  void main() {
    vec2 q = vPos.xz;
    float near = coast(q);
    vec3 col = mix(vec3(0.010, 0.030, 0.090), vec3(0.028, 0.105, 0.215), fbm(q * 0.7));
    col = mix(col, vec3(0.030, 0.235, 0.345), smoothstep(0.02, 0.5, near));

    // the island casts a soft shadow away from the sun
    col *= 1.0 - smoothstep(0.1, 0.62, coast(q - vec2(0.17, 0.12) * rise)) * 0.55 * rise;

    float e = 0.02;
    float w = wave(q);
    vec3 n = normalize(vec3((w - wave(q + vec2(e, 0.0))) * 0.7, 1.0, (w - wave(q + vec2(0.0, e))) * 0.7));
    vec3 view = normalize(cameraPosition - vPos);
    vec3 sun = normalize(vec3(-0.35, 0.55, -0.75));
    float spec = pow(max(dot(reflect(-sun, n), view), 0.0), 60.0);
    float fresnel = pow(1.0 - max(dot(view, n), 0.0), 3.0);
    col += vec3(0.55, 0.72, 0.95) * spec * 0.4 + vec3(0.05, 0.13, 0.27) * fresnel;

    float far = smoothstep(3.5, 13.0, length(q));
    gl_FragColor = vec4(mix(col, vec3(0.024, 0.063, 0.157), far), 1.0);
  }
`;

const seaVertex = /* glsl */ `
  varying vec3 vPos;
  void main() {
    vec4 world = modelMatrix * vec4(position, 1.0);
    vPos = world.xyz;
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;

function dataTexture(
  data: Uint8Array,
  w: number,
  h: number,
  filter: THREE.MagnificationTextureFilter,
) {
  const t = new THREE.DataTexture(data, w, h, THREE.RedFormat, THREE.UnsignedByteType);
  t.magFilter = filter;
  t.minFilter = filter;
  t.unpackAlignment = 1;
  t.needsUpdate = true;
  return t;
}

export type UkScene = ReturnType<typeof createUkScene>;

export function createUkScene(canvas: HTMLCanvasElement) {
  // every colour in this scene is authored as it should appear on screen
  THREE.ColorManagement.enabled = false;
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    powerPreference: "high-performance",
  });
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace; // shader colours are already in display space
  renderer.setClearColor(SEA);

  const terrain = buildTerrain();
  const small = Math.min(window.innerWidth, window.innerHeight) < 700;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 60);
  const disposables: { dispose(): void }[] = [];
  const keep = <T extends { dispose(): void }>(x: T) => (disposables.push(x), x);

  const heightAt = (x: number, y: number) =>
    terrain.heights[
      Math.round(Math.min(H, Math.max(0, y))) * (W + 1) + Math.round(Math.min(W, Math.max(0, x)))
    ]!;

  /* land */
  const step = small ? 3.5 : 2.5;
  const cols = Math.round(W / step);
  const rows = Math.round(H / step);
  const positions = new Float32Array((cols + 1) * (rows + 1) * 3);
  const uvs = new Float32Array((cols + 1) * (rows + 1) * 2);
  const wet = new Uint8Array((cols + 1) * (rows + 1));
  for (let j = 0; j <= rows; j++) {
    for (let i = 0; i <= cols; i++) {
      const k = j * (cols + 1) + i;
      const x = (i / cols) * W;
      const y = (j / rows) * H;
      positions.set([wx(x), heightAt(x, y), wz(y)], k * 3);
      uvs.set([x / W, y / H], k * 2);
      const mx = Math.min(terrain.idW - 1, Math.round(x * 2));
      const my = Math.min(terrain.idH - 1, Math.round(y * 2));
      wet[k] = terrain.mask[my * terrain.idW + mx] ? 0 : 1;
    }
  }
  const index: number[] = [];
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) {
      const a = j * (cols + 1) + i;
      const b = a + 1;
      const c = a + cols + 1;
      const d = c + 1;
      // skip open water, keeping one ring of cells around the coast for the mask to cut cleanly
      const touchesLand = [a, b, c, d, a - 1, b + 1, c - 1, d + 1, a - cols - 1, c + cols + 1].some(
        (k) => wet[k] === 0,
      );
      if (touchesLand) index.push(a, c, b, b, c, d);
    }
  }
  const landGeo = keep(new THREE.BufferGeometry());
  landGeo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  landGeo.setAttribute("uv", new THREE.BufferAttribute(uvs, 2));
  landGeo.setIndex(index);
  landGeo.computeVertexNormals();

  const stateData = new Uint8Array(128 * 4);
  const stateTex = keep(new THREE.DataTexture(stateData, 128, 1, THREE.RGBAFormat));
  const rise = { value: 1 };
  const time = { value: 0 };

  const landMat = keep(
    new THREE.ShaderMaterial({
      vertexShader: landVertex,
      fragmentShader: landFragment,
      uniforms: {
        rise,
        state: { value: stateTex },
        idMap: {
          value: keep(dataTexture(terrain.ids, terrain.idW, terrain.idH, THREE.NearestFilter)),
        },
        landMask: {
          value: keep(dataTexture(terrain.mask, terrain.idW, terrain.idH, THREE.LinearFilter)),
        },
        texel: { value: new THREE.Vector2(1 / terrain.idW, 1 / terrain.idH) },
      },
    }),
  );
  scene.add(new THREE.Mesh(landGeo, landMat));

  /* cliffs and shoreline */
  const wall: number[] = [];
  const shore: number[] = [];
  for (const ring of COAST_RINGS) {
    for (let i = 0; i < ring.length; i++) {
      const [ax, ay] = ring[i]!;
      const [bx, by] = ring[(i + 1) % ring.length]!;
      const top = BASE_HEIGHT;
      wall.push(wx(ax), 0, wz(ay), wx(bx), 0, wz(by), wx(bx), top, wz(by));
      wall.push(wx(ax), 0, wz(ay), wx(bx), top, wz(by), wx(ax), top, wz(ay));
      shore.push(wx(ax), top + 0.002, wz(ay), wx(bx), top + 0.002, wz(by));
    }
  }
  const wallGeo = keep(new THREE.BufferGeometry());
  wallGeo.setAttribute("position", new THREE.Float32BufferAttribute(wall, 3));
  const cliffs = new THREE.Mesh(
    wallGeo,
    keep(new THREE.MeshBasicMaterial({ color: "#1d2a2c", side: THREE.DoubleSide })),
  );
  const shoreGeo = keep(new THREE.BufferGeometry());
  shoreGeo.setAttribute("position", new THREE.Float32BufferAttribute(shore, 3));
  const shoreline = new THREE.LineSegments(
    shoreGeo,
    keep(new THREE.LineBasicMaterial({ color: "#a9d8ee", transparent: true, opacity: 0.6 })),
  );
  scene.add(cliffs, shoreline);

  /* sea */
  const seaGeo = keep(new THREE.PlaneGeometry(60, 60).rotateX(-Math.PI / 2));
  const seaMat = keep(
    new THREE.ShaderMaterial({
      vertexShader: seaVertex,
      fragmentShader: seaFragment,
      uniforms: {
        rise,
        time,
        halo: {
          value: keep(dataTexture(terrain.halo, terrain.haloW, terrain.haloH, THREE.LinearFilter)),
        },
        haloOrigin: { value: new THREE.Vector2(wx(-HALO_PAD), wz(-HALO_PAD)) },
        haloSize: { value: new THREE.Vector2(terrain.haloW / 100, terrain.haloH / 100) },
      },
    }),
  );
  scene.add(new THREE.Mesh(seaGeo, seaMat));

  /* towns, street lights and motorways */
  const scenery = new THREE.Group();
  scene.add(scenery);
  const onLand = (x: number, y: number) =>
    x > 0 &&
    y > 0 &&
    x < W &&
    y < H &&
    !!terrain.mask[Math.floor(y * 2) * terrain.idW + Math.floor(x * 2)];
  // fixed seed, so the towns look the same on every visit
  let seed = 7;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  /** A point scattered around a centre, denser towards the middle. */
  const around = ([x, y]: Point, radius: number): Point => {
    const a = random() * Math.PI * 2;
    const r = Math.pow(random(), 1.6) * radius;
    return [x + Math.cos(a) * r, y + Math.sin(a) * r * 0.85];
  };

  const blocks: { at: Point; w: number; d: number; h: number; tone: number; rot: number }[] = [];
  const beacons: number[] = [];
  const glows: { at: Point; radius: number; size: number }[] = [];
  const lamps: number[] = [];
  const lampColours: number[] = [];
  const lamp = ([x, y]: Point, strength: number) => {
    if (!onLand(x, y)) return;
    lamps.push(wx(x), heightAt(x, y) + 0.008, wz(y));
    lampColours.push(strength, strength * (0.66 + random() * 0.2), strength * 0.34);
  };
  for (const [name, lat, lon, size] of PLACES) {
    const centre = project(lat, lon);
    const radius = 4 + size * 14;
    // each town keeps one street direction, so the blocks line up like a real grid
    const grid = random() * Math.PI;
    glows.push({ at: centre, radius, size });
    for (let i = 0; i < Math.round((small ? 100 : 200) * size + 14); i++) {
      const at = around(centre, radius * 0.75);
      if (!onLand(at[0], at[1])) continue;
      const core = 1 - Math.hypot(at[0] - centre[0], at[1] - centre[1]) / radius;
      const tower = size > 0.3 && random() < 0.07 * core;
      const h = tower
        ? 0.09 + random() * 0.11 * (name === "London" ? 1.5 : 1)
        : 0.014 + random() * 0.048 * core;
      blocks.push({
        at,
        w: 0.012 + random() * 0.014,
        d: 0.012 + random() * 0.014,
        h,
        tone: 0.62 + random() * 0.38,
        rot: grid + (random() < 0.25 ? random() * 1.2 : 0),
      });
      if (tower && h > 0.1) beacons.push(wx(at[0]), heightAt(at[0], at[1]) - 0.003 + h, wz(at[1]));
    }
    // low houses thinning out around the edge of the town
    for (let i = 0; i < Math.round((small ? 60 : 130) * size + 6); i++) {
      const at = around(centre, radius * 1.45);
      if (!onLand(at[0], at[1])) continue;
      blocks.push({
        at,
        w: 0.008 + random() * 0.008,
        d: 0.008 + random() * 0.008,
        h: 0.008 + random() * 0.014,
        tone: 0.55 + random() * 0.3,
        rot: grid,
      });
    }
    for (let i = 0; i < Math.round(size * (small ? 160 : 300) + 14); i++)
      lamp(around(centre, radius), 0.4 + random() * 0.6);
  }
  // scattered villages
  for (let i = 0; i < (small ? 260 : 520); i++) {
    const centre: Point = [random() * W, 180 + random() * (H - 180)];
    if (!onLand(centre[0], centre[1]) || heightAt(centre[0], centre[1]) > 0.14) continue;
    for (let k = 0; k < 4; k++) lamp(around(centre, 2.4), 0.2 + random() * 0.35);
  }

  const roadPoints: number[] = [];
  type Sample = { x: number; y: number; z: number; on: boolean };
  const lanes: Sample[][] = [];
  for (const road of ROADS) {
    const way = road.map(([lat, lon]) => new THREE.Vector2(...project(lat, lon)));
    const curve = new THREE.SplineCurve(way);
    const count = Math.ceil(curve.getLength() / 2);
    let previous: THREE.Vector2 | undefined;
    const samples: Sample[] = [];
    for (let i = 0; i <= count; i++) {
      const p = curve.getPoint(i / count);
      samples.push({
        x: wx(p.x),
        y: heightAt(p.x, p.y) + 0.009,
        z: wz(p.y),
        on: onLand(p.x, p.y),
      });
      if (previous && onLand(previous.x, previous.y) && onLand(p.x, p.y)) {
        roadPoints.push(wx(previous.x), heightAt(previous.x, previous.y) + 0.007, wz(previous.y));
        roadPoints.push(wx(p.x), heightAt(p.x, p.y) + 0.007, wz(p.y));
      }
      if (i % 2 === 0) lamp([p.x, p.y], 0.45);
      previous = p;
    }
    lanes.push(samples);
  }
  const roadGeo = keep(new THREE.BufferGeometry());
  roadGeo.setAttribute("position", new THREE.Float32BufferAttribute(roadPoints, 3));
  const roadMat = keep(
    new THREE.LineBasicMaterial({ color: "#e8c78a", transparent: true, opacity: 0.55 }),
  );
  scenery.add(new THREE.LineSegments(roadGeo, roadMat));

  const blockGeo = keep(new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0));
  const blockMat = keep(new THREE.MeshLambertMaterial());
  const city = keep(new THREE.InstancedMesh(blockGeo, blockMat, blocks.length));
  const place = new THREE.Object3D();
  const tint = new THREE.Color();
  blocks.forEach((b, i) => {
    place.position.set(wx(b.at[0]), heightAt(b.at[0], b.at[1]) - 0.003, wz(b.at[1]));
    place.scale.set(b.w, b.h, b.d);
    place.rotation.y = b.rot;
    place.updateMatrix();
    city.setMatrixAt(i, place.matrix);
    city.setColorAt(i, tint.setRGB(b.tone * 0.92, b.tone * 0.94, b.tone));
  });
  scenery.add(city);
  const sunlight = new THREE.DirectionalLight("#ffe2b8", 2.1);
  sunlight.position.set(-6, 5.5, -3.5);
  scene.add(sunlight, new THREE.HemisphereLight("#a9c6ff", "#202a33", 1.7));

  // one soft round sprite shared by every light
  const dot = document.createElement("canvas");
  dot.width = dot.height = 32;
  const pen = dot.getContext("2d")!;
  const fade = pen.createRadialGradient(16, 16, 0, 16, 16, 16);
  fade.addColorStop(0, "rgba(255,255,255,1)");
  fade.addColorStop(0.35, "rgba(255,255,255,0.5)");
  fade.addColorStop(1, "rgba(255,255,255,0)");
  pen.fillStyle = fade;
  pen.fillRect(0, 0, 32, 32);
  const dotTexture = keep(new THREE.CanvasTexture(dot));
  const lampGeo = keep(new THREE.BufferGeometry());
  lampGeo.setAttribute("position", new THREE.Float32BufferAttribute(lamps, 3));
  lampGeo.setAttribute("color", new THREE.Float32BufferAttribute(lampColours, 3));
  const lampMat = keep(
    new THREE.PointsMaterial({
      size: 0.048,
      map: dotTexture,
      vertexColors: true,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  scenery.add(new THREE.Points(lampGeo, lampMat));

  /* red aircraft beacons on the tallest towers */
  const beaconGeo = keep(new THREE.BufferGeometry());
  beaconGeo.setAttribute("position", new THREE.Float32BufferAttribute(beacons, 3));
  const beaconMat = keep(
    new THREE.PointsMaterial({
      size: 0.04,
      color: "#ff4a3a",
      map: dotTexture,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  scenery.add(new THREE.Points(beaconGeo, beaconMat));

  /* warm glow of the built-up area under each larger town */
  const glowCanvas = document.createElement("canvas");
  glowCanvas.width = glowCanvas.height = 64;
  const glowPen = glowCanvas.getContext("2d")!;
  const glowFade = glowPen.createRadialGradient(32, 32, 0, 32, 32, 32);
  glowFade.addColorStop(0, "rgba(255,190,120,0.85)");
  glowFade.addColorStop(0.45, "rgba(255,150,70,0.26)");
  glowFade.addColorStop(1, "rgba(255,120,40,0)");
  glowPen.fillStyle = glowFade;
  glowPen.fillRect(0, 0, 64, 64);
  const glowGeo = keep(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2));
  const glowMat = keep(
    new THREE.MeshBasicMaterial({
      map: keep(new THREE.CanvasTexture(glowCanvas)),
      transparent: true,
      opacity: 0.4,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  for (const g of glows) {
    if (g.size < 0.1 || !onLand(g.at[0], g.at[1])) continue;
    const mesh = new THREE.Mesh(glowGeo, glowMat);
    const d = (g.radius * 2) / 100;
    mesh.scale.set(d, 1, d);
    mesh.position.set(wx(g.at[0]), heightAt(g.at[0], g.at[1]) + 0.005, wz(g.at[1]));
    scenery.add(mesh);
  }

  /* woodland: clumps of conifers (north and high ground) and broadleaf trees (lowlands) */
  const cell = (i: number, j: number) => {
    const v = Math.sin(i * 127.1 + j * 311.7) * 43758.5453;
    return v - Math.floor(v);
  };
  const valueNoise = (x: number, y: number) => {
    const i = Math.floor(x);
    const j = Math.floor(y);
    const fx = x - i;
    const fy = y - j;
    const u = fx * fx * (3 - 2 * fx);
    const v = fy * fy * (3 - 2 * fy);
    return (
      cell(i, j) * (1 - u) * (1 - v) +
      cell(i + 1, j) * u * (1 - v) +
      cell(i, j + 1) * (1 - u) * v +
      cell(i + 1, j + 1) * u * v
    );
  };
  const woodland = (x: number, y: number) =>
    0.55 * valueNoise(x / 38, y / 38) +
    0.3 * valueNoise(x / 17 + 9, y / 17 + 4) +
    0.15 * valueNoise(x / 7 + 3, y / 7 + 8);
  const towns = PLACES.map(([, lat, lon, size]) => ({ at: project(lat, lon), r: (4 + size * 14) * 0.95 }));
  const nearTown = (x: number, y: number) =>
    towns.some((t) => Math.hypot(x - t.at[0], y - t.at[1]) < t.r);
  type Tree = { x: number; y: number; h: number; w: number; t: number };
  const conifers: Tree[] = [];
  const broadleaves: Tree[] = [];
  const treeLimit = small ? 3200 : 7000;
  for (let i = 0; i < (small ? 24000 : 52000); i++) {
    if (conifers.length + broadleaves.length >= treeLimit) break;
    const x = random() * W;
    const y = random() * H;
    if (!onLand(x, y)) continue;
    const high = heightAt(x, y) - BASE_HEIGHT;
    if (high > 0.15) continue; // above the tree line
    const wood = woodland(x, y);
    const density = Math.min(1, Math.max(0, (wood - 0.5) / 0.18));
    if (random() > density * density * (3 - 2 * density)) continue;
    if (nearTown(x, y)) continue;
    const tree: Tree = {
      x,
      y,
      h: 0.028 + random() * 0.034,
      w: 0.012 + random() * 0.01,
      t: random(),
    };
    const conifer = y < 400 || high > 0.07 ? random() < 0.85 : random() < 0.3;
    (conifer ? conifers : broadleaves).push(tree);
  }
  const plant = (geo: THREE.BufferGeometry, trees: Tree[], base: [number, number, number], squash: number) => {
    const mesh = keep(new THREE.InstancedMesh(geo, keep(new THREE.MeshLambertMaterial()), trees.length));
    const o = new THREE.Object3D();
    const c = new THREE.Color();
    trees.forEach((t, i) => {
      o.position.set(wx(t.x), heightAt(t.x, t.y) - 0.003, wz(t.y));
      o.scale.set(t.w, t.h * squash, t.w);
      o.rotation.y = t.t * 6.28;
      o.updateMatrix();
      mesh.setMatrixAt(i, o.matrix);
      const shade = 0.75 + t.t * 0.5;
      mesh.setColorAt(i, c.setRGB(base[0] * shade, base[1] * shade, base[2] * shade));
    });
    mesh.instanceMatrix.needsUpdate = true;
    scenery.add(mesh);
  };
  plant(keep(new THREE.ConeGeometry(0.5, 1, 6, 1).translate(0, 0.5, 0)), conifers, [0.05, 0.17, 0.1], 1.25);
  plant(keep(new THREE.SphereGeometry(0.5, 6, 5).translate(0, 0.6, 0)), broadleaves, [0.14, 0.27, 0.09], 0.9);

  /* traffic: headlights one way, tail lights the other, drifting along the motorways */
  type Car = { at: number; speed: number };
  const traffic: { samples: Sample[]; cars: Car[] }[] = lanes.map((samples) => {
    const n = samples.length - 1;
    const cars: Car[] = [];
    const total = Math.max(3, Math.round(n / (small ? 6 : 3.2)));
    for (let i = 0; i < total; i++)
      cars.push({ at: random() * n, speed: (random() < 0.5 ? -1 : 1) * (6 + random() * 8) });
    return { samples, cars };
  });
  const carCount = traffic.reduce((sum, lane) => sum + lane.cars.length, 0);
  const carPos = new Float32Array(carCount * 3);
  const carColour: number[] = [];
  for (const lane of traffic)
    for (const car of lane.cars)
      carColour.push(...(car.speed > 0 ? [0.95, 0.88, 0.62] : [0.95, 0.2, 0.14]));
  const carAttr = new THREE.BufferAttribute(carPos, 3);
  carAttr.setUsage(THREE.DynamicDrawUsage);
  const carGeo = keep(new THREE.BufferGeometry());
  carGeo.setAttribute("position", carAttr);
  carGeo.setAttribute("color", new THREE.Float32BufferAttribute(carColour, 3));
  const cars = new THREE.Points(
    carGeo,
    keep(
      new THREE.PointsMaterial({
        size: 0.03,
        map: dotTexture,
        vertexColors: true,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    ),
  );
  cars.frustumCulled = false; // the points move, so the first bounding sphere would be wrong
  scenery.add(cars);
  const driveCars = (seconds: number) => {
    let k = 0;
    for (const { samples, cars: list } of traffic) {
      const n = samples.length - 1;
      for (const car of list) {
        const f = (((car.at + car.speed * seconds) % n) + n) % n;
        const i = Math.floor(f);
        const m = f - i;
        const a = samples[i]!;
        const b = samples[i + 1]!;
        carPos[k * 3] = a.x + (b.x - a.x) * m;
        carPos[k * 3 + 1] = a.on && b.on ? a.y + (b.y - a.y) * m : -5; // never drive into the sea
        carPos[k * 3 + 2] = a.z + (b.z - a.z) * m;
        k++;
      }
    }
    carAttr.needsUpdate = true;
  };

  /* city markers */
  const pinMat = keep(new THREE.MeshBasicMaterial({ color: "#ffffff" }));
  const haloMat = keep(
    new THREE.MeshBasicMaterial({
      color: "#6fd9f5",
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
    }),
  );
  const stemGeo = keep(new THREE.CylinderGeometry(0.006, 0.006, 1, 8).translate(0, 0.5, 0));
  const headGeo = keep(new THREE.SphereGeometry(1, 20, 14));
  const ringGeo = keep(new THREE.RingGeometry(0.75, 1, 40).rotateX(-Math.PI / 2));
  const pins = CITIES.map((c) => {
    const group = new THREE.Group();
    group.position.set(wx(c.at[0]), 0, wz(c.at[1]));
    const tall = c.office ? 0.34 : c.town ? 0.1 : 0.07;
    const stem = new THREE.Mesh(stemGeo, pinMat);
    const head = new THREE.Mesh(headGeo, pinMat);
    head.scale.setScalar(c.office ? 0.038 : c.town ? 0.013 : 0.02);
    const ring = new THREE.Mesh(ringGeo, haloMat);
    group.add(stem, head, ring);
    scene.add(group);
    return { ...c, group, stem, head, ring, tall, ground: heightAt(c.at[0], c.at[1]) };
  });

  /* London to Leeds corridor */
  const [lx, ly] = OFFICES["London"]!;
  const [dx, dy] = OFFICES["Leeds"]!;
  const curve = new THREE.QuadraticBezierCurve3(
    new THREE.Vector3(wx(lx), heightAt(lx, ly) + 0.34, wz(ly)),
    new THREE.Vector3(wx((lx + dx) / 2 - 40), 1.15, wz((ly + dy) / 2)),
    new THREE.Vector3(wx(dx), heightAt(dx, dy) + 0.34, wz(dy)),
  );
  const tube = keep(new THREE.TubeGeometry(curve, 120, 0.006, 8));
  const tubeCount = tube.index!.count;
  const corridor = new THREE.Mesh(tube, keep(new THREE.MeshBasicMaterial({ color: "#8fe6ff" })));
  scene.add(corridor);

  /* tour line: one glowing arc that links a list of cities in order, with a bright head running along it */
  const tourMat = keep(new THREE.MeshBasicMaterial({ color: "#8fe6ff" }));
  const tourHead = new THREE.Mesh(
    keep(new THREE.SphereGeometry(0.02, 16, 12)),
    keep(new THREE.MeshBasicMaterial({ color: "#ffffff" })),
  );
  tourHead.visible = false;
  scene.add(tourHead);
  let tourMesh: THREE.Mesh | undefined;
  let tourCurve: THREE.CatmullRomCurve3 | undefined;
  let tourIndexCount = 0;
  /** Builds the line through the given map points. Returns how far along the line (0..1) each city sits. */
  const buildTour = (stops: Point[]) => {
    if (tourMesh) {
      scene.remove(tourMesh);
      tourMesh.geometry.dispose();
    }
    const pts: THREE.Vector3[] = [];
    const at: number[] = [];
    stops.forEach(([x, y], i) => {
      const base = heightAt(x, y) + 0.05;
      const before = stops[i - 1];
      if (before) {
        const from = pts[pts.length - 1]!;
        const gap = Math.hypot(x - before[0], y - before[1]) / 100;
        const lift = 0.06 + gap * 0.3;
        for (let k = 1; k <= 20; k++) {
          const u = k / 20;
          pts.push(
            new THREE.Vector3(
              from.x + (wx(x) - from.x) * u,
              from.y + (base - from.y) * u + Math.sin(Math.PI * u) * lift,
              from.z + (wz(y) - from.z) * u,
            ),
          );
        }
      } else pts.push(new THREE.Vector3(wx(x), base, wz(y)));
      at.push(pts.length - 1);
    });
    let total = 0;
    const cum = pts.map((q, i) => (total += i ? q.distanceTo(pts[i - 1]!) : 0));
    tourCurve = new THREE.CatmullRomCurve3(pts, false, "centripetal");
    const geo = new THREE.TubeGeometry(tourCurve, 900, 0.0045, 6);
    tourIndexCount = geo.index!.count;
    tourMesh = new THREE.Mesh(geo, tourMat);
    tourMesh.visible = false;
    scene.add(tourMesh);
    return at.map((i) => cum[i]! / total);
  };

  let width = 1;
  let height = 1;
  let fit = 14;

  const resize = () => {
    width = Math.max(1, canvas.clientWidth);
    height = Math.max(1, canvas.clientHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, small ? 1.5 : 1.75));
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    const tan = Math.tan((FOV * Math.PI) / 360);
    fit = Math.max(4.45 / tan, 2.75 / (tan * camera.aspect));
  };

  const setPose = (p: Pose) => {
    const d = fit * p.zoom;
    const tilt = (Math.min(62, Math.max(0, p.tilt)) * Math.PI) / 180; // never reaches the horizon
    const yaw = (p.yaw * Math.PI) / 180;
    const target = new THREE.Vector3(wx(p.x), 0.05, wz(p.y));
    camera.position.set(
      target.x + Math.sin(yaw) * Math.sin(tilt) * d,
      target.y + Math.cos(tilt) * d,
      target.z + Math.cos(yaw) * Math.sin(tilt) * d,
    );
    camera.lookAt(target);
  };

  /** How strongly each area is lit (0..1) and whether it is selected. */
  const setAreas = (
    lit: (code: string) => number,
    selected: (code: string) => boolean = () => false,
  ) => {
    AREA_CODES.forEach((code, i) => {
      const o = (i + 1) * 4;
      stateData[o] = Math.round(Math.min(1, Math.max(0, lit(code))) * 255);
      stateData[o + 1] = AREAS[code]!.k ? 255 : 0;
      stateData[o + 2] = selected(code) ? 255 : 0;
      stateData[o + 3] = 255;
    });
    stateTex.needsUpdate = true;
  };

  /** Draws one frame. `route` is 0..1 along the corridor, `seconds` drives the water and marker rings. */
  const render = (seconds: number, route = 1, lift = 1, tour = 0) => {
    time.value = seconds;
    rise.value = lift;
    driveCars(seconds);
    beaconMat.opacity = 0.55 + 0.45 * Math.sin(seconds * 3.2);
    cliffs.scale.y = lift;
    scenery.scale.y = lift;
    shoreline.position.y = (lift - 1) * BASE_HEIGHT;
    tube.setDrawRange(0, Math.floor((tubeCount / 3) * route) * 3);
    corridor.visible = route > 0;
    if (tourMesh && tourCurve) {
      const q = Math.min(1, Math.max(0, tour));
      tourMesh.visible = q > 0;
      tourMesh.geometry.setDrawRange(0, Math.floor((tourIndexCount / 3) * q) * 3);
      tourHead.visible = q > 0 && q < 1;
      if (tourHead.visible) tourHead.position.copy(tourCurve.getPointAt(q));
    }
    pins.forEach((p, i) => {
      const base = p.ground * lift;
      p.stem.position.y = base;
      p.stem.scale.y = p.tall;
      p.head.position.y = base + p.tall;
      p.ring.position.y = base + 0.012;
      const beat = (seconds * 0.6 + i * 0.13) % 1;
      p.ring.scale.setScalar((p.office ? 0.16 : p.town ? 0.045 : 0.07) * (0.5 + beat * 0.5));
    });
    renderer.render(scene, camera);
  };

  const v = new THREE.Vector3();
  /** Screen position (CSS px inside the canvas) of the top of a city marker. */
  const cityOnScreen = (i: number) => {
    const p = pins[i]!;
    v.set(p.group.position.x, p.head.position.y, p.group.position.z).project(camera);
    return { x: (v.x * 0.5 + 0.5) * width, y: (-v.y * 0.5 + 0.5) * height, visible: v.z < 1 };
  };

  /** Moves the HTML labels onto their markers, hiding any that would overlap an earlier one. */
  const placeLabels = (
    labels: (HTMLElement | null)[],
    wanted: (city: (typeof CITIES)[number]) => boolean,
  ) => {
    const taken: [number, number, number, number][] = [];
    CITIES.forEach((city, i) => {
      const el = labels[i];
      if (!el) return;
      const p = cityOnScreen(i);
      const chip = el.firstElementChild as HTMLElement;
      const half = chip.offsetWidth / 2;
      const box: [number, number, number, number] = [
        p.x - half,
        p.y - 9 - chip.offsetHeight,
        p.x + half,
        p.y - 9,
      ];
      const clear = taken.every(
        (t) => box[2] < t[0] || box[0] > t[2] || box[3] < t[1] || box[1] > t[3],
      );
      const on = p.visible && wanted(city) && (city.office || clear);
      if (on) taken.push(box);
      el.style.transform = `translate3d(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px, 0)`;
      el.style.opacity = on ? "1" : "0";
    });
  };

  const ray = new THREE.Raycaster();
  const ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), -(BASE_HEIGHT + 0.03));
  /** Postcode area under a pointer position given in CSS px inside the canvas. */
  const pick = (px: number, py: number) => {
    ray.setFromCamera(new THREE.Vector2((px / width) * 2 - 1, -(py / height) * 2 + 1), camera);
    if (!ray.ray.intersectPlane(ground, v)) return null;
    const x = Math.round((v.x * 100 + W / 2) * 2);
    const y = Math.round((v.z * 100 + H / 2) * 2);
    if (x < 0 || y < 0 || x >= terrain.idW || y >= terrain.idH) return null;
    return AREA_CODES[terrain.ids[y * terrain.idW + x]! - 1] ?? null;
  };

  const dispose = () => {
    disposables.forEach((d) => d.dispose());
    renderer.dispose();
    renderer.forceContextLoss();
  };

  resize();
  return { resize, setPose, setAreas, render, placeLabels, pick, buildTour, dispose };
}
