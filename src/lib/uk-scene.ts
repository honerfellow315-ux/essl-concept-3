/*
 * WebGL scene for the coverage map: a relief model of Great Britain standing in the sea, with the
 * ESSL postcode areas tinted onto the terrain. Loaded on demand in the browser only.
 */
import * as THREE from "three";

import { AREAS, COVERAGE_H as H, COVERAGE_W as W, OFFICES } from "./uk-coverage";
import {
  AREA_CODES,
  BASE_HEIGHT,
  COAST_RINGS,
  HALO_PAD,
  buildTerrain,
  project,
  type Point,
} from "./uk-terrain";

export const CITIES: { name: string; at: Point; office?: boolean }[] = [
  { name: "London", at: OFFICES["London"]!, office: true },
  { name: "Leeds", at: OFFICES["Leeds"]!, office: true },
  { name: "Newcastle", at: project(54.978, -1.617) },
  { name: "Middlesbrough", at: project(54.574, -1.235) },
  { name: "Darlington", at: project(54.524, -1.553) },
  { name: "York", at: project(53.96, -1.082) },
  { name: "Hull", at: project(53.745, -0.336) },
  { name: "Bradford", at: project(53.795, -1.759) },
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
    const tall = c.office ? 0.34 : 0.07;
    const stem = new THREE.Mesh(stemGeo, pinMat);
    const head = new THREE.Mesh(headGeo, pinMat);
    head.scale.setScalar(c.office ? 0.038 : 0.02);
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
    const tilt = (p.tilt * Math.PI) / 180;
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
  const render = (seconds: number, route = 1, lift = 1) => {
    time.value = seconds;
    rise.value = lift;
    cliffs.scale.y = lift;
    shoreline.position.y = (lift - 1) * BASE_HEIGHT;
    tube.setDrawRange(0, Math.floor((tubeCount / 3) * route) * 3);
    corridor.visible = route > 0;
    pins.forEach((p, i) => {
      const base = p.ground * lift;
      p.stem.position.y = base;
      p.stem.scale.y = p.tall;
      p.head.position.y = base + p.tall;
      p.ring.position.y = base + 0.012;
      const beat = (seconds * 0.6 + i * 0.13) % 1;
      p.ring.scale.setScalar((p.office ? 0.16 : 0.07) * (0.5 + beat * 0.5));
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
  return { resize, setPose, setAreas, render, cityOnScreen, pick, dispose };
}
