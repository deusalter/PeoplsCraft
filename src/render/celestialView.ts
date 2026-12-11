// Sculpted 3D Realm-Specific Celestial Megastructures (Milestone A15):
//
// 1. Overworld (`dim === 0`) — The Cleft-Moon & Solar Corona Crest:
//    - Solar Corona Crest: Multi-ring sculpted ivory-gold & hammered-bronze solar orb,
//      12 sweeping curved solar flame-crests & gilded diamond sun-rays, 2 counter-rotating
//      beveled bronze-and-gold filigree rings, and a soft radial GLSL solar corona halo.
//    - The Cleft-Moon: Sundered twin-hemisphere crater-faceted moon split by a diagonal
//      fracture rift with capped cliff interiors, recessed silver-violet glowing crystal
//      cleft core, soft silver-violet lunar aura halo, 6 orbiting fractured moonlets along
//      inclined ellipses, and a tilted concentric beveled + GLSL stardust halo ring.
//
// 2. The Hollow (`dim === 1`) — The Caldera Eclipse Crown:
//    - Massive concave volcanic obsidian eclipse disc with concentric fractured ridges &
//      inlaid magma-crack rim fissures, 16 asymmetrical jagged curved basalt crown ribs
//      each inlaid with a pulsing molten crimson-amber fracture vein, slow-churning GLSL
//      crimson-amber magma corona halo, and 10 orbiting volcanic obsidian crown shards.
//
// 3. The Skyrift (`dim === 2`) — The Shattered Reality Astrolabe:
//    - 3 colossal counter-rotating beveled octagonal midnight-obsidian & antique-gold
//      astrolabe rings with cardinal filigree teeth on gyroscopic tilted axes, 14 floating
//      faceted 6-sided bipyramidal prism star-nodes in dark bezels (alternating solar-gold,
//      royal-violet, and starlight-cyan), fractured astral diamond nexus core, 4 curved
//      cardinal obsidian compass spires, and a swirling violet-gold GLSL nexus vortex halo.
//
// Strictly uses custom sculpted BufferGeometry, NormalBlending on all materials, depthWrite: false,
// fog: false, explicit sRGB-to-linear vertex color decoding (Math.pow(c, 2.2)), and HDR values
// clamped <= CELESTIAL_MAX_HDR (1.8) both in TypeScript and inside every GLSL fragment shader.
import * as THREE from 'three';
import { clamp, hash01, lerp, smoothstep } from '../core/noise';

// ============================================================================
// Public API Constants & Types
// ============================================================================

export type CelestialRealm = 'overworld' | 'hollow' | 'skyrift';

export const CELESTIAL_MAX_HDR = 1.8;
export const CELESTIAL_SKY_RADIUS = 160;
export const CELESTIAL_REALMS: readonly CelestialRealm[] = [
  'overworld',
  'hollow',
  'skyrift',
] as const;

export interface CelestialCamPos {
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

export interface CelestialViewOptions {
  skyRadius?: number;
}

type RGB = readonly [number, number, number];

const SKY_RADIUS_MIN = 140;
const SKY_RADIUS_MAX = 185;
const RENDER_ORDER_HALO = -50;
const RENDER_ORDER_RIBBON = -48;
const RENDER_ORDER_BODY = -46;
const RENDER_ORDER_ACCENT = -45;
const RENDER_ORDER_VEIN = -44;

// Module-scope scratch math objects (zero per-frame heap allocations in update())
const _sunDir = new THREE.Vector3();
const _moonDir = new THREE.Vector3();
const _localPos = new THREE.Vector3();
const _zeroVec = new THREE.Vector3(0, 0, 0);
const _upVec = new THREE.Vector3(0, 1, 0);
const _lookMat = new THREE.Matrix4();

// ============================================================================
// Public Pure Helpers
// ============================================================================

export function realmFromDim(dim: number): CelestialRealm {
  if (dim === 1) return 'hollow';
  if (dim === 2) return 'skyrift';
  return 'overworld';
}

export function computeSunDirection(dayClock: number, out: THREE.Vector3): THREE.Vector3 {
  const safeClock = Number.isFinite(dayClock) ? dayClock : 0.25;
  const wrapped = ((safeClock % 1) + 1) % 1;
  const a = wrapped * Math.PI * 2;
  return out.set(Math.cos(a), Math.sin(a), 0.32).normalize();
}

export function computeMoonDirection(dayClock: number, out: THREE.Vector3): THREE.Vector3 {
  const safeClock = Number.isFinite(dayClock) ? dayClock : 0.25;
  const wrapped = ((safeClock % 1) + 1) % 1;
  const a = wrapped * Math.PI * 2;
  return out.set(-Math.cos(a), -Math.sin(a), -0.32).normalize();
}

// ============================================================================
// Internal Color, Orientation & Deterministic Noise Helpers
// ============================================================================

function detRand(a: number, b: number): number {
  return hash01(a, b, 31, 41927);
}

function srgbToLinear(c: number): number {
  return Math.pow(clamp(Number.isFinite(c) ? c : 0, 0, 1), 2.2);
}

function makeClampedColor(r: number, g: number, b: number, maxVal = CELESTIAL_MAX_HDR): THREE.Color {
  const cap = Math.min(maxVal, CELESTIAL_MAX_HDR);
  return new THREE.Color().setRGB(
    clamp(Number.isFinite(r) ? r : 0, 0, cap),
    clamp(Number.isFinite(g) ? g : 0, 0, cap),
    clamp(Number.isFinite(b) ? b : 0, 0, cap),
  );
}

/**
 * Orients an object in its parent's local space so its local +Z axis points directly
 * toward the parent origin (0, 0, 0) — i.e., toward the camera when anchored at camPos.
 * Completely allocation-free and immune to stale matrixWorld transforms.
 */
function orientTowardOrigin(obj: THREE.Object3D, x: number, y: number, z: number): void {
  _localPos.set(x, y, z);
  if (_localPos.lengthSq() < 1e-6) return;
  _lookMat.lookAt(_zeroVec, _localPos, _upVec);
  obj.quaternion.setFromRotationMatrix(_lookMat);
}

function sanitizeGeometryNormals(geo: THREE.BufferGeometry): void {
  geo.computeVertexNormals();
  const nrm = geo.attributes.normal as THREE.BufferAttribute | undefined;
  if (!nrm) return;
  for (let i = 0; i < nrm.count; i++) {
    const nx = nrm.getX(i);
    const ny = nrm.getY(i);
    const nz = nrm.getZ(i);
    if (!Number.isFinite(nx) || !Number.isFinite(ny) || !Number.isFinite(nz) || nx * nx + ny * ny + nz * nz < 1e-8) {
      nrm.setXYZ(i, 0, 1, 0);
    }
  }
  nrm.needsUpdate = true;
}

/**
 * Bakes directional key light + hemisphere fill + AO + grazing Fresnel rim + faux metallic
 * bevel specular directly into vertex colors, then decodes sRGB -> linear via Math.pow(c, 2.2)
 * so obsidian, lunar slate, volcanic basalt, and antique gold remain deep & rich under ACES Filmic.
 */
function bakeCelestialGeo(
  raw: THREE.BufferGeometry,
  base: RGB,
  rim: RGB,
  opts: {
    keyDir?: RGB;
    aoStrength?: number;
    rimPower?: number;
    rimStrength?: number;
    metallicSpec?: number;
    accentColor?: RGB;
    accentFn?: (x: number, y: number, z: number, nx: number, ny: number, nz: number) => number;
  } = {},
): THREE.BufferGeometry {
  const geo = raw.index ? raw.toNonIndexed() : raw;
  if (geo !== raw) raw.dispose();

  sanitizeGeometryNormals(geo);

  const pos = geo.attributes.position as THREE.BufferAttribute;
  const nrm = geo.attributes.normal as THREE.BufferAttribute;
  const count = pos.count;

  let minY = Infinity;
  let maxY = -Infinity;
  for (let i = 0; i < count; i++) {
    const y = pos.getY(i);
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }
  const invSpan = maxY > minY + 1e-4 ? 1 / (maxY - minY) : 0;

  const [lx, ly, lz] = opts.keyDir ?? [0.36, 0.70, 0.62];
  const aoStrength = opts.aoStrength ?? 0.24;
  const rimPower = opts.rimPower ?? 1.75;
  const rimStrength = opts.rimStrength ?? 0.44;
  const metallicSpec = opts.metallicSpec ?? 0.20;
  const accentColor = opts.accentColor;
  const accentFn = opts.accentFn;

  // Half-vector biased toward +Z (camera-facing) for crisp bevel catches
  const hx = lx * 0.58;
  const hy = (ly + 0.25) * 0.58;
  const hz = (lz + 0.95) * 0.58;
  const hLen = Math.hypot(hx, hy, hz) || 1;
  const hnx = hx / hLen;
  const hny = hy / hLen;
  const hnz = hz / hLen;

  const col = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const px = pos.getX(i);
    const py = pos.getY(i);
    const pz = pos.getZ(i);
    const nx = nrm.getX(i);
    const ny = nrm.getY(i);
    const nz = nrm.getZ(i);
    const yNorm = invSpan > 0 ? clamp((py - minY) * invSpan, 0, 1) : 0.5;

    const ndl = clamp(nx * lx + ny * ly + nz * lz, -1, 1);
    const diffuse = 0.44 + 0.60 * smoothstep(-0.62, 0.88, ndl);
    const ao = 1 - aoStrength * (1 - yNorm) * (1 - Math.max(0, ny) * 0.55);
    const spec = Math.pow(clamp(nx * hnx + ny * hny + nz * hnz, 0, 1), 9) * metallicSpec;
    const rimAmt = Math.pow(clamp(1 - Math.abs(nz), 0, 1), rimPower) * rimStrength + Math.max(0, ny) * 0.08;

    const acc = accentColor && accentFn ? clamp(accentFn(px, py, pz, nx, ny, nz), 0, 1) : 0;
    const br = accentColor ? lerp(base[0], accentColor[0], acc) : base[0];
    const bg = accentColor ? lerp(base[1], accentColor[1], acc) : base[1];
    const bb = accentColor ? lerp(base[2], accentColor[2], acc) : base[2];

    const lit = diffuse * ao;
    const sr = clamp(br * lit + rim[0] * rimAmt + spec * (0.45 + br), 0, 1);
    const sg = clamp(bg * lit + rim[1] * rimAmt + spec * (0.45 + bg), 0, 1);
    const sb = clamp(bb * lit + rim[2] * rimAmt + spec * (0.45 + bb), 0, 1);

    col[i * 3] = srgbToLinear(sr);
    col[i * 3 + 1] = srgbToLinear(sg);
    col[i * 3 + 2] = srgbToLinear(sb);
  }

  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return geo;
}

// ============================================================================
// Custom GLSL Shaders (NormalBlending Only, Strictly Clamped <= 1.80 HDR)
// ============================================================================

const SOLAR_HALO_VERT = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const SOLAR_HALO_FRAG = /* glsl */ `
uniform vec3 uCoreColor;
uniform vec3 uRimColor;
uniform vec3 uOuterColor;
uniform float uTime;
uniform float uOpacity;
varying vec2 vUv;

float hash21(vec2 p) {
  p = fract(p * vec2(127.1, 311.7));
  p += dot(p, p + 34.53);
  return fract(p.x * p.y);
}

float vnoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash21(i), hash21(i + vec2(1.0, 0.0)), f.x),
    mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), f.x),
    f.y
  );
}

void main() {
  vec2 p = (vUv - 0.5) * 2.0;
  float r = length(p);
  if (r > 0.96) discard;

  float ang = atan(p.y, p.x);
  float breath = 0.94 + 0.06 * sin(uTime * 1.45);

  float n1 = vnoise(vec2(ang * 4.0 + uTime * 0.14, r * 4.5 - uTime * 0.42));
  float n2 = vnoise(vec2(ang * 9.0 - uTime * 0.22, r * 7.2 - uTime * 0.65));
  float ray12 = pow(max(0.0, cos(ang * 12.0 + uTime * 0.18) * 0.5 + 0.5), 2.8);
  float ray6 = pow(max(0.0, cos(ang * 6.0 - uTime * 0.11 + n1 * 0.6) * 0.5 + 0.5), 2.2);

  float innerGlow = exp(-r * 3.1);
  float coronaRing = exp(-abs(r - 0.34) * 10.5) * (0.72 + 0.38 * n2);
  float outerRays = smoothstep(0.18, 0.38, r) * (1.0 - smoothstep(0.42, 0.93, r)) * (0.28 + 0.48 * ray12 + 0.42 * ray6 + 0.28 * n1);

  float edgeFade = 1.0 - smoothstep(0.68, 0.94, r);
  float intensity = clamp(innerGlow * 1.05 + coronaRing * 0.85 + outerRays * 0.90, 0.0, 1.0);

  vec3 col = mix(uOuterColor, uRimColor, smoothstep(0.08, 0.56, intensity));
  col = mix(col, uCoreColor, smoothstep(0.55, 0.96, innerGlow + coronaRing * 0.45)) * breath;
  col = min(col, vec3(1.8));

  float alpha = clamp(intensity * 0.86, 0.0, 0.92) * edgeFade * clamp(uOpacity, 0.0, 1.0);
  if (alpha < 0.008) discard;
  gl_FragColor = vec4(col, alpha);
}
`;

const CLEFT_HALO_VERT = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const CLEFT_HALO_FRAG = /* glsl */ `
uniform vec3 uAuraColor;
uniform vec3 uCleftColor;
uniform vec3 uSilverColor;
uniform float uTime;
uniform float uOpacity;
varying vec2 vUv;

float hash21(vec2 p) {
  p = fract(p * vec2(127.1, 311.7));
  p += dot(p, p + 34.53);
  return fract(p.x * p.y);
}

float vnoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash21(i), hash21(i + vec2(1.0, 0.0)), f.x),
    mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), f.x),
    f.y
  );
}

void main() {
  vec2 p = (vUv - 0.5) * 2.0;
  float r = length(p);
  if (r > 0.96) discard;

  // Rotate coordinates to match the diagonal cleft axis (~32 degrees)
  float cs = 0.848;
  float sn = 0.530;
  vec2 q = vec2(p.x * cs + p.y * sn, -p.x * sn + p.y * cs);

  float pulse = 0.92 + 0.08 * sin(uTime * 1.65);
  float shimmer = vnoise(vec2(q.x * 5.0 - uTime * 0.35, q.y * 5.0 + uTime * 0.25));

  // Soft silver-indigo lunar corona around the twin hemispheres
  float lunarRim = exp(-abs(r - 0.38) * 10.5) * 0.76;
  float softMist = exp(-r * 3.55) * (0.64 + 0.24 * shimmer);

  // Diagonal silver-violet rift light flare pouring out of the sundered seam
  float cleftBeam = exp(-abs(q.y) * 14.0) * (1.0 - smoothstep(0.18, 0.80, abs(q.x))) * (0.85 + 0.30 * shimmer);
  float cleftCore = exp(-length(vec2(q.x * 1.4, q.y * 5.5)) * 4.2);

  float edgeFade = pow(1.0 - smoothstep(0.30, 0.90, r), 1.85);
  float flare = clamp(cleftBeam * 0.82 + cleftCore * 0.95, 0.0, 1.0);
  float aura = clamp(softMist * 0.72 + lunarRim * 0.72, 0.0, 1.0);

  vec3 col = mix(uAuraColor, uSilverColor, smoothstep(0.25, 0.85, lunarRim + softMist * 0.4));
  col = mix(col, uCleftColor, smoothstep(0.15, 0.75, flare)) * pulse;
  col = min(col, vec3(1.8));

  float alpha = clamp(aura * 0.64 + flare * 0.76, 0.0, 0.88) * edgeFade * clamp(uOpacity, 0.0, 1.0);
  if (alpha < 0.008) discard;
  gl_FragColor = vec4(col, alpha);
}
`;

const STARDUST_RING_VERT = /* glsl */ `
varying vec3 vLocalPos;
void main() {
  vLocalPos = position;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const STARDUST_RING_FRAG = /* glsl */ `
uniform vec3 uDustColor;
uniform vec3 uSparkColor;
uniform float uInnerR;
uniform float uOuterR;
uniform float uTime;
uniform float uOpacity;
varying vec3 vLocalPos;

float hash21(vec2 p) {
  p = fract(p * vec2(127.1, 311.7));
  p += dot(p, p + 34.53);
  return fract(p.x * p.y);
}

void main() {
  float r = length(vLocalPos.xy);
  float t = clamp((r - uInnerR) / max(0.001, uOuterR - uInnerR), 0.0, 1.0);
  float ang = atan(vLocalPos.y, vLocalPos.x);

  // Smooth fade at both inner and outer ring edges
  float radEnv = smoothstep(0.0, 0.24, t) * (1.0 - smoothstep(0.72, 1.0, t));
  if (radEnv < 0.01) discard;

  // Concentric orbital dust filaments + twinkling stardust motes
  float bands = 0.45 + 0.55 * sin(t * 22.0 + sin(ang * 4.0 - uTime * 0.28) * 1.4);
  float swirl = 0.52 + 0.48 * sin(ang * 7.0 - uTime * 0.36 + t * 8.0);
  vec2 cell = floor(vec2((ang + 3.14159) * 18.0 + uTime * 0.4, t * 14.0));
  float spark = pow(hash21(cell), 10.0) * (0.55 + 0.45 * sin(uTime * 3.8 + cell.x * 1.9 + cell.y * 3.1));

  vec3 col = mix(uDustColor * (0.55 + 0.55 * bands * swirl), uSparkColor, clamp(spark * 1.6 + bands * 0.18, 0.0, 1.0));
  col = min(col, vec3(1.8));

  float alpha = radEnv * clamp(0.18 + 0.44 * bands * swirl + spark * 0.85, 0.0, 0.86) * clamp(uOpacity, 0.0, 1.0);
  if (alpha < 0.008) discard;
  gl_FragColor = vec4(col, alpha);
}
`;

const CALDERA_CORONA_VERT = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const CALDERA_CORONA_FRAG = /* glsl */ `
uniform vec3 uUmbraColor;
uniform vec3 uCrimsonColor;
uniform vec3 uAmberColor;
uniform float uTime;
uniform float uOpacity;
varying vec2 vUv;

float hash21(vec2 p) {
  p = fract(p * vec2(127.1, 311.7));
  p += dot(p, p + 34.53);
  return fract(p.x * p.y);
}

float vnoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash21(i), hash21(i + vec2(1.0, 0.0)), f.x),
    mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), f.x),
    f.y
  );
}

float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.54;
  for (int i = 0; i < 3; i++) {
    v += a * vnoise(p);
    p = p * 2.07 + vec2(9.1, 5.3);
    a *= 0.5;
  }
  return v;
}

void main() {
  vec2 p = (vUv - 0.5) * 2.0;
  float r = length(p);
  if (r > 0.96) discard;

  float ang = atan(p.y, p.x);
  float discEdge = 0.39;
  float umbra = 1.0 - smoothstep(discEdge - 0.04, discEdge + 0.02, r);

  // Slow-churning volcanic magma flames radiating from the obsidian eclipse perimeter
  float churn1 = fbm(vec2(ang * 4.5 + uTime * 0.14, r * 5.2 - uTime * 0.48));
  float churn2 = fbm(vec2(ang * 9.0 - uTime * 0.22, r * 7.8 - uTime * 0.72));
  float flames = pow(clamp(churn1 * 0.62 + churn2 * 0.50, 0.0, 1.0), 1.85);

  float sharpRim = exp(-abs(r - (discEdge + 0.018)) * 22.0);
  float coronaBand = smoothstep(discEdge - 0.01, discEdge + 0.05, r) *
                     (1.0 - smoothstep(discEdge + 0.08, 0.93, r));
  float eruption = coronaBand * (0.32 + 0.96 * flames);

  float pulse = 0.93 + 0.07 * sin(uTime * 1.85 + churn1 * 3.14);
  float edgeFade = 1.0 - smoothstep(0.70, 0.95, r);
  float fireMask = clamp(sharpRim * 1.15 + eruption * 0.92, 0.0, 1.0);

  vec3 magmaCol = mix(uCrimsonColor, uAmberColor, clamp(sharpRim * 0.68 + flames * 0.52, 0.0, 1.0)) * pulse;
  vec3 col = mix(uUmbraColor * (0.45 + 0.30 * churn1), magmaCol, smoothstep(0.10, 0.72, fireMask));
  col = min(col, vec3(1.8));

  float alpha = clamp(umbra * 0.85 + fireMask * 0.94, 0.0, 0.95) * edgeFade * clamp(uOpacity, 0.0, 1.0);
  if (alpha < 0.008) discard;
  gl_FragColor = vec4(col, alpha);
}
`;

const RIFT_NEXUS_VERT = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const RIFT_NEXUS_FRAG = /* glsl */ `
uniform vec3 uVoidColor;
uniform vec3 uVioletColor;
uniform vec3 uGoldColor;
uniform float uTime;
uniform float uOpacity;
varying vec2 vUv;

float hash21(vec2 p) {
  p = fract(p * vec2(127.1, 311.7));
  p += dot(p, p + 34.53);
  return fract(p.x * p.y);
}

float vnoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash21(i), hash21(i + vec2(1.0, 0.0)), f.x),
    mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), f.x),
    f.y
  );
}

void main() {
  vec2 p = (vUv - 0.5) * 2.0;
  float r = length(p);
  if (r > 0.96) discard;

  float ang = atan(p.y, p.x);
  float spiralAng = ang + r * 5.2 - uTime * 0.48;
  float spiralArms = pow(max(0.0, cos(spiralAng * 4.0) * 0.5 + 0.5), 2.4);
  float fineSwirl = vnoise(vec2(spiralAng * 3.2, r * 6.5 - uTime * 0.55));

  // Concentric astrolabe sight-rings + cardinal starlight diffraction cross
  float ring1 = exp(-abs(r - 0.34) * 28.0) * 0.65;
  float ring2 = exp(-abs(r - 0.56) * 26.0) * 0.51;
  float crossRay = (exp(-abs(p.x) * 24.0) + exp(-abs(p.y) * 24.0)) * exp(-r * 2.4) * 0.68;
  float coreGlow = exp(-r * 4.6) * 0.68;

  float edgeFade = pow(1.0 - smoothstep(0.42, 0.92, r), 1.45);
  float vortexMask = clamp(coreGlow * 0.82 + spiralArms * (1.0 - r) * (0.52 + 0.44 * fineSwirl) + ring1 + ring2, 0.0, 1.0);
  float goldAccent = clamp(ring1 * 0.90 + ring2 * 0.78 + crossRay * 0.92 + coreGlow * 0.25, 0.0, 1.0);

  vec3 col = mix(uVoidColor, uVioletColor, smoothstep(0.10, 0.72, vortexMask));
  col = mix(col, uGoldColor, smoothstep(0.24, 0.86, goldAccent));
  col = min(col, vec3(1.8));

  float alpha = clamp(vortexMask * 0.64 + goldAccent * 0.41, 0.0, 0.78) * edgeFade * clamp(uOpacity, 0.0, 1.0);
  if (alpha < 0.008) discard;
  gl_FragColor = vec4(col, alpha);
}
`;

// ============================================================================
// Procedural Sculpted Celestial Geometry Builders (Zero Raw Cubes, >= 12 Verts)
// ============================================================================

/** Sculpted faceted golden-ivory & hammered-bronze solar core orb with meridian bevels. */
function buildSolarOrbGeo(radius: number): THREE.BufferGeometry {
  const indexed = new THREE.IcosahedronGeometry(radius, 2);
  const pos = indexed.attributes.position as THREE.BufferAttribute;

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const len = Math.hypot(x, y, z) || 1;
    const nx = x / len;
    const ny = y / len;
    const nz = z / len;

    const eqBand = Math.exp(-Math.pow(ny * 5.2, 2)) * 0.055;
    const meridian = Math.pow(Math.abs(Math.cos(Math.atan2(nx, nz) * 6.0)), 6.0) * 0.042;
    const facet = Math.sin(nx * 7.5 + ny * 6.0) * Math.cos(nz * 7.0) * 0.018;
    const r = radius * (1 + eqBand + meridian + facet);
    pos.setXYZ(i, nx * r, ny * r, nz * r);
  }

  return bakeCelestialGeo(indexed, [0.96, 0.82, 0.44], [1.0, 0.95, 0.72], {
    keyDir: [0.30, 0.68, 0.66],
    aoStrength: 0.16,
    rimPower: 1.5,
    rimStrength: 0.46,
    metallicSpec: 0.38,
    accentColor: [0.68, 0.42, 0.16],
    accentFn: (_x, y, _z, _nx, ny) => Math.exp(-Math.pow((y / radius) * 5.2, 2)) * 0.72 + Math.max(0, -ny) * 0.25,
  });
}

/** Sculpted sweeping curved flame-crest blade or gilded diamond sun-ray extending along +Y. */
function buildSolarCrestBladeGeo(
  length: number,
  baseHalfW: number,
  thickness: number,
  curveX: number,
  isFlame: boolean,
): THREE.BufferGeometry {
  const segs = isFlame ? 9 : 6;
  const positions: number[] = [];
  const indices: number[] = [];

  // 4-point diamond cross-section at each longitudinal station (left, front ridge, right, back ridge)
  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const y = u * length;
    const cx = isFlame
      ? curveX * Math.pow(u, 1.55) + Math.sin(u * Math.PI * 1.25) * baseHalfW * 0.42
      : 0;
    const widthProfile = isFlame
      ? baseHalfW * Math.pow(1 - u, 0.88) * (0.72 + 0.45 * Math.sin(u * Math.PI * 0.72))
      : baseHalfW * (u < 0.28 ? lerp(0.55, 1.12, u / 0.28) : Math.pow(1 - (u - 0.28) / 0.72, 1.05));
    const halfW = Math.max(0.06, widthProfile);
    const halfT = Math.max(0.05, thickness * 0.5 * (1 - u * 0.86));

    positions.push(
      cx - halfW, y, 0,
      cx, y, halfT,
      cx + halfW, y, 0,
      cx, y, -halfT,
    );
  }

  for (let i = 0; i < segs; i++) {
    const a = i * 4;
    const b = (i + 1) * 4;
    for (let s = 0; s < 4; s++) {
      const sn = (s + 1) % 4;
      indices.push(a + s, a + sn, b + s);
      indices.push(a + sn, b + sn, b + s);
    }
  }

  // Cap base
  const baseC = positions.length / 3;
  positions.push(0, 0, 0);
  for (let s = 0; s < 4; s++) {
    const sn = (s + 1) % 4;
    indices.push(baseC, sn, s);
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  indexed.setIndex(indices);

  return bakeCelestialGeo(
    indexed,
    isFlame ? [0.76, 0.48, 0.16] : [0.88, 0.68, 0.24],
    [1.0, 0.90, 0.52],
    {
      keyDir: [0.34, 0.64, 0.69],
      aoStrength: 0.22,
      rimPower: 1.55,
      rimStrength: 0.50,
      metallicSpec: 0.42,
      accentColor: [0.98, 0.86, 0.46],
      accentFn: (_x, y) => smoothstep(length * 0.22, length * 0.92, y),
    },
  );
}

/**
 * Sculpted beveled octagonal/hexagonal ring with optional radial filigree teeth.
 * Used for Solar filigree rings, Cleft-Moon halo ring, and Skyrift Astrolabe rings.
 */
function buildBeveledAstrolabeRingGeo(
  innerR: number,
  outerR: number,
  thickness: number,
  segs: number,
  base: RGB,
  rim: RGB,
  opts: {
    inlayColor?: RGB;
    teethCount?: number;
    toothHeight?: number;
    fluteCount?: number;
  } = {},
): THREE.BufferGeometry {
  const midR = (innerR + outerR) * 0.5;
  const halfT = thickness * 0.5;
  // 8-point sculpted beveled octagonal cross-section: [radius, zOffset]
  const profile: readonly [number, number][] = [
    [innerR, 0],
    [lerp(innerR, midR, 0.35), halfT * 0.72],
    [midR, halfT],
    [lerp(midR, outerR, 0.65), halfT * 0.76],
    [outerR, 0],
    [lerp(midR, outerR, 0.65), -halfT * 0.76],
    [midR, -halfT],
    [lerp(innerR, midR, 0.35), -halfT * 0.72],
  ];
  const pLen = profile.length;
  const teethCount = opts.teethCount ?? 0;
  const toothHeight = opts.toothHeight ?? 0;
  const fluteCount = opts.fluteCount ?? 12;

  const positions: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i < segs; i++) {
    const a = (i / segs) * Math.PI * 2;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const flute = 1 + Math.cos(a * fluteCount) * 0.012;
    const toothSpike = teethCount > 0
      ? Math.pow(Math.max(0, Math.cos(a * teethCount)), 16) * toothHeight
      : 0;

    for (let p = 0; p < pLen; p++) {
      const isOuter = p === 4;
      const isOuterBevel = p === 3 || p === 5;
      const pr = profile[p][0] * (isOuter ? flute : 1) + (isOuter ? toothSpike : isOuterBevel ? toothSpike * 0.35 : 0);
      const pz = profile[p][1];
      positions.push(ca * pr, sa * pr, pz);
    }
  }

  for (let i = 0; i < segs; i++) {
    const next = (i + 1) % segs;
    const rowA = i * pLen;
    const rowB = next * pLen;
    for (let p = 0; p < pLen; p++) {
      const pNext = (p + 1) % pLen;
      indices.push(rowA + p, rowB + p, rowA + pNext);
      indices.push(rowA + pNext, rowB + p, rowB + pNext);
    }
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  indexed.setIndex(indices);

  return bakeCelestialGeo(indexed, base, rim, {
    keyDir: [0.35, 0.72, 0.60],
    aoStrength: 0.20,
    rimPower: 1.55,
    rimStrength: 0.56,
    metallicSpec: 0.42,
    accentColor: opts.inlayColor,
    accentFn: opts.inlayColor
      ? (x, y, z) => {
          const rad = Math.hypot(x, y);
          const meridianBand = 1 - smoothstep(0.18, 0.52, Math.abs(rad - midR) / Math.max(0.2, (outerR - innerR) * 0.5));
          const raisedRidge = smoothstep(halfT * 0.42, halfT * 0.92, Math.abs(z));
          return clamp(meridianBand * raisedRidge * 0.95, 0, 1);
        }
      : undefined,
  });
}

/**
 * Sundered twin-hemisphere crater-faceted moon half-dome (`side = +1` upper-left or `-1` lower-right).
 * Builds a closed solid half-sphere with deterministic lunar mare craters, raised rims,
 * jagged fracture edge, and capped interior cliff face facing the diagonal rift.
 */
function buildSunderedLunarHalfGeo(radius: number, side: 1 | -1): THREE.BufferGeometry {
  const latSegs = 14;
  const lonSegs = 28;
  const positions: number[] = [];
  const indices: number[] = [];

  // Deterministic crater centers on the full lunar sphere
  const craters: readonly [number, number, number, number, number][] = [
    [0.36, 0.42, 0.83, 0.36, 0.068],
    [-0.44, 0.24, 0.86, 0.34, 0.060],
    [0.24, -0.48, 0.84, 0.38, 0.065],
    [-0.32, -0.36, 0.87, 0.30, 0.052],
    [0.72, 0.14, 0.68, 0.28, 0.048],
    [-0.68, -0.22, 0.70, 0.32, 0.054],
  ];

  const evalLunarRadius = (nx: number, ny: number, nz: number): number => {
    let disp =
      Math.sin(nx * 5.4 + ny * 3.8) * Math.cos(nz * 4.6 - nx * 2.2) * 0.024 +
      Math.sin(ny * 10.5 - nz * 8.2) * 0.010;
    for (let c = 0; c < craters.length; c++) {
      const [cx, cy, cz, cRad, cDepth] = craters[c];
      const d = Math.hypot(nx - cx, ny - cy, nz - cz);
      if (d < cRad * 1.25) {
        const u = d / cRad;
        if (u < 1) {
          const bowl = -Math.cos(u * Math.PI * 0.5) * cDepth;
          const rim = Math.exp(-Math.pow((u - 0.90) * 6.8, 2)) * cDepth * 0.52;
          disp += bowl + rim;
        } else {
          disp += Math.exp(-Math.pow((u - 1.0) * 5.5, 2)) * cDepth * 0.30;
        }
      }
    }
    return radius * (1 + disp);
  };

  // Build hemisphere in local Y >= 0 (for side = +1) or Y <= 0 (for side = -1),
  // with jagged fracture lip along the equatorial cut plane (lat = 0).
  const stride = lonSegs + 1;
  for (let iy = 0; iy <= latSegs; iy++) {
    const v = iy / latSegs; // 0 = cut rim, 1 = polar dome apex
    const phi = v * Math.PI * 0.5;
    const sinPhi = Math.sin(phi);
    const cosPhi = Math.cos(phi);

    for (let ix = 0; ix <= lonSegs; ix++) {
      const u = ix / lonSegs;
      const theta = u * Math.PI * 2;
      const nx = Math.cos(theta) * cosPhi;
      const ny = side * sinPhi;
      const nz = Math.sin(theta) * cosPhi;

      const r = evalLunarRadius(nx, ny, nz);
      // Jagged tectonic fracture serration along the cleft cut rim
      const jag = (1 - v) * (1 - v) * (
        Math.sin(theta * 5.0 + 0.6) * 0.95 +
        Math.cos(theta * 9.0 - 0.4) * 0.48
      );
      const px = nx * r;
      const py = ny * r + side * jag;
      const pz = nz * r;
      positions.push(px, py, pz);
    }
  }

  // Outer curved hemisphere shell triangles
  for (let iy = 0; iy < latSegs; iy++) {
    const rowA = iy * stride;
    const rowB = (iy + 1) * stride;
    for (let ix = 0; ix < lonSegs; ix++) {
      if (side > 0) {
        indices.push(rowA + ix, rowB + ix, rowA + ix + 1);
        indices.push(rowA + ix + 1, rowB + ix, rowB + ix + 1);
      } else {
        indices.push(rowA + ix, rowA + ix + 1, rowB + ix);
        indices.push(rowA + ix + 1, rowB + ix + 1, rowB + ix);
      }
    }
  }

  // Capped craggy interior cliff face sealing the sundered cut plane
  const innerRingStart = positions.length / 3;
  for (let ix = 0; ix <= lonSegs; ix++) {
    const rimIdx = ix * 3;
    const rx = positions[rimIdx];
    const ry = positions[rimIdx + 1];
    const rz = positions[rimIdx + 2];
    const theta = (ix / lonSegs) * Math.PI * 2;
    const cliffStep = Math.sin(theta * 6.0 + side) * 0.65;
    positions.push(rx * 0.48, ry * 0.45 + side * (0.75 + cliffStep), rz * 0.48);
  }
  const centerIdx = positions.length / 3;
  positions.push(0, side * 1.15, 0);

  for (let ix = 0; ix < lonSegs; ix++) {
    const r0 = ix;
    const r1 = ix + 1;
    const m0 = innerRingStart + ix;
    const m1 = innerRingStart + ix + 1;
    if (side > 0) {
      indices.push(r0, r1, m0);
      indices.push(r1, m1, m0);
      indices.push(m0, m1, centerIdx);
    } else {
      indices.push(r0, m0, r1);
      indices.push(r1, m0, m1);
      indices.push(m0, centerIdx, m1);
    }
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  indexed.setIndex(indices);

  return bakeCelestialGeo(indexed, [0.58, 0.62, 0.74], [0.92, 0.95, 1.0], {
    keyDir: [0.34, 0.66, 0.67],
    aoStrength: 0.28,
    rimPower: 1.65,
    rimStrength: 0.56,
    metallicSpec: 0.16,
    // Subtle silver-violet rift bounce light along the jagged cut cliff wall
    accentColor: [0.76, 0.64, 0.98],
    accentFn: (_x, y) => {
      const distFromCut = Math.abs(y);
      return (1 - smoothstep(0.6, 3.6, distFromCut)) * 0.68;
    },
  });
}

/** Recessed jagged crystalline rift-seam core wedged inside the Cleft-Moon's diagonal gap. */
function buildCleftCrystalSeamGeo(spanRadius: number): THREE.BufferGeometry {
  const segs = 14;
  const positions: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const s = (u - 0.5) * 2; // -1..1 across full lunar diameter
    const x = s * spanRadius;
    const env = Math.pow(Math.max(0, 1 - s * s), 0.62);
    const zigY = Math.sin(u * Math.PI * 5.0 + 0.5) * 0.72 * env;
    const halfH = Math.max(0.10, (0.35 + 1.15 * env) * (0.82 + 0.24 * Math.cos(u * Math.PI * 8.0)));
    const halfZ = Math.max(0.12, (0.45 + 1.55 * env));

    // 4-sided crystalline prism cross-section
    positions.push(
      x, zigY - halfH, 0,
      x, zigY, halfZ,
      x, zigY + halfH, 0,
      x, zigY, -halfZ,
    );
  }

  for (let i = 0; i < segs; i++) {
    const a = i * 4;
    const b = (i + 1) * 4;
    for (let s = 0; s < 4; s++) {
      const sn = (s + 1) % 4;
      indices.push(a + s, b + s, a + sn);
      indices.push(a + sn, b + s, b + sn);
    }
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  indexed.setIndex(indices);
  const geo = indexed.toNonIndexed();
  indexed.dispose();
  sanitizeGeometryNormals(geo);
  return geo;
}

/** Faceted craggy rock/obsidian shard for orbiting moonlets and volcanic crown monolith shards. */
function buildCraggyShardGeo(
  radius: number,
  elongation: number,
  seed: number,
  base: RGB,
  rim: RGB,
  accentColor?: RGB,
): THREE.BufferGeometry {
  const indexed = new THREE.IcosahedronGeometry(radius, 1);
  const pos = indexed.attributes.position as THREE.BufferAttribute;

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const len = Math.hypot(x, y, z) || 1;
    const nx = x / len;
    const ny = y / len;
    const nz = z / len;
    const crag = 0.76 + 0.42 * Math.abs(Math.sin(nx * 4.3 + seed) * Math.cos(ny * 3.7 - seed * 0.7) + Math.sin(nz * 5.1 + seed * 1.3) * 0.4);
    pos.setXYZ(i, nx * radius * crag, ny * radius * elongation * crag, nz * radius * 0.84 * crag);
  }

  return bakeCelestialGeo(indexed, base, rim, {
    keyDir: [0.38, 0.70, 0.60],
    aoStrength: 0.30,
    rimPower: 1.55,
    rimStrength: 0.62,
    metallicSpec: 0.24,
    accentColor,
    accentFn: accentColor ? (_x, y) => smoothstep(radius * 0.15, radius * elongation * 0.85, y) * 0.75 : undefined,
  });
}

/** Massive concave volcanic obsidian eclipse disc with concentric fractured crater ridges. */
function buildCalderaEclipseDiscGeo(radius: number): THREE.BufferGeometry {
  const radialRings = 8;
  const segs = 36;
  const positions: number[] = [];
  const indices: number[] = [];

  // Ring profile from center (0) out to perimeter (1): concave caldera dish with raised rim collar
  const ringProfile: readonly [number, number][] = [
    [0.00, -1.65],
    [0.20, -1.42],
    [0.42, -0.82],
    [0.64, 0.22],
    [0.82, 1.38],
    [0.94, 1.05],
    [1.00, 0.00],
    [0.90, -1.85],
  ];

  const stride = segs + 1;
  for (let r = 0; r < radialRings; r++) {
    const [radFrac, zBase] = ringProfile[r];
    for (let s = 0; s <= segs; s++) {
      const a = (s / segs) * Math.PI * 2;
      const jagged = radFrac > 0.3
        ? (Math.sin(a * 8.0 + r * 1.1) * 0.035 + Math.cos(a * 15.0 - r * 0.7) * 0.018) * radFrac
        : 0;
      const rad = radius * Math.max(0.001, radFrac + jagged);
      const ridgeBump = Math.sin(a * 12.0 + r * 1.9) * 0.42 * radFrac;
      positions.push(Math.cos(a) * rad, Math.sin(a) * rad, zBase + ridgeBump);
    }
  }

  for (let r = 0; r < radialRings - 1; r++) {
    const rowA = r * stride;
    const rowB = (r + 1) * stride;
    for (let s = 0; s < segs; s++) {
      indices.push(rowA + s, rowB + s, rowA + s + 1);
      indices.push(rowA + s + 1, rowB + s, rowB + s + 1);
    }
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  indexed.setIndex(indices);

  return bakeCelestialGeo(indexed, [0.15, 0.11, 0.13], [0.92, 0.30, 0.10], {
    keyDir: [0.28, 0.64, 0.71],
    aoStrength: 0.36,
    rimPower: 1.45,
    rimStrength: 0.68,
    metallicSpec: 0.28,
    accentColor: [0.52, 0.16, 0.07],
    accentFn: (x, y) => {
      const rf = Math.hypot(x, y) / radius;
      return smoothstep(0.68, 0.98, rf) * 0.65;
    },
  });
}

/** Sculpted jagged volcanic basalt crown rib curving outward along +Y from the caldera perimeter. */
function buildCalderaCrownRibGeo(
  length: number,
  baseR: number,
  curveX: number,
  curveZ: number,
  seed: number,
): THREE.BufferGeometry {
  const segs = 8;
  const sides = 5;
  const positions: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const y = u * length;
    const cx = curveX * Math.pow(u, 1.45) + Math.sin(u * Math.PI * 2.0 + seed) * baseR * 0.24;
    const cz = curveZ * Math.sin(u * Math.PI * 0.85);
    const rad = Math.max(0.08, baseR * Math.pow(1 - u, 1.12) * (0.90 + 0.18 * Math.sin(u * Math.PI * 3.0 + seed)));

    for (let s = 0; s < sides; s++) {
      const a = (s / sides) * Math.PI * 2;
      const edgeFlare = s === 0 || s === 2 ? 1.24 : 0.86;
      positions.push(
        cx + Math.cos(a) * rad * edgeFlare,
        y,
        cz + Math.sin(a) * rad * 0.82,
      );
    }
  }

  for (let i = 0; i < segs; i++) {
    const rowA = i * sides;
    const rowB = (i + 1) * sides;
    for (let s = 0; s < sides; s++) {
      const sn = (s + 1) % sides;
      indices.push(rowA + s, rowA + sn, rowB + s);
      indices.push(rowA + sn, rowB + sn, rowB + s);
    }
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  indexed.setIndex(indices);

  return bakeCelestialGeo(indexed, [0.16, 0.12, 0.13], [0.94, 0.34, 0.12], {
    keyDir: [0.32, 0.68, 0.66],
    aoStrength: 0.34,
    rimPower: 1.45,
    rimStrength: 0.64,
    metallicSpec: 0.24,
    accentColor: [0.58, 0.18, 0.08],
    accentFn: (_x, y) => (1 - smoothstep(0, length * 0.65, y)) * 0.55,
  });
}

/** Molten magma fracture vein inlaid along the front spine of each caldera basalt crown rib. */
function buildRibMagmaVeinGeo(length: number, width: number, curveX: number, curveZ: number, seed: number): THREE.BufferGeometry {
  const segs = 7;
  const positions: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const y = u * length * 0.86;
    const cx = curveX * Math.pow(u, 1.45) + Math.sin(u * Math.PI * 2.0 + seed) * width * 0.35;
    const cz = curveZ * Math.sin(u * Math.PI * 0.85) + width * 1.15;
    const hw = Math.max(0.05, width * 0.42 * (1 - u * 0.82));

    positions.push(cx - hw, y, cz, cx, y, cz + hw * 0.65, cx + hw, y, cz);
  }

  for (let i = 0; i < segs; i++) {
    const a = i * 3;
    const b = (i + 1) * 3;
    indices.push(a, a + 1, b, a + 1, b + 1, b);
    indices.push(a + 1, a + 2, b + 1, a + 2, b + 2, b + 1);
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  indexed.setIndex(indices);
  const geo = indexed.toNonIndexed();
  indexed.dispose();
  sanitizeGeometryNormals(geo);
  return geo;
}

/** Jagged inlaid magma fissure ring tracing the Hollow Caldera eclipse disc rim. */
function buildMagmaFissureRingGeo(radius: number, halfWidth: number, segs = 40): THREE.BufferGeometry {
  const positions: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i < segs; i++) {
    const a = (i / segs) * Math.PI * 2;
    const jig = Math.sin(a * 10.0) * 0.48 + Math.cos(a * 17.0) * 0.24;
    const r0 = radius + jig - halfWidth;
    const r1 = radius + jig;
    const r2 = radius + jig + halfWidth;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    positions.push(ca * r0, sa * r0, 1.32, ca * r1, sa * r1, 1.68, ca * r2, sa * r2, 1.32);
  }

  for (let i = 0; i < segs; i++) {
    const next = (i + 1) % segs;
    const a = i * 3;
    const b = next * 3;
    indices.push(a, a + 1, b, a + 1, b + 1, b);
    indices.push(a + 1, a + 2, b + 1, a + 2, b + 2, b + 1);
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  indexed.setIndex(indices);
  const geo = indexed.toNonIndexed();
  indexed.dispose();
  sanitizeGeometryNormals(geo);
  return geo;
}

/** Sculpted 6-sided bipyramidal faceted crystal prism for Skyrift star-nodes & central core. */
function buildBipyramidCrystalGeo(radius: number, halfHeight: number, sides = 6): THREE.BufferGeometry {
  const positions: number[] = [];
  const indices: number[] = [];

  // Ring 0: bottom apex, Ring 1: lower facet shoulder, Ring 2: equatorial girdle, Ring 3: upper shoulder, Ring 4: top apex
  const rings: readonly [number, number][] = [
    [-halfHeight, 0.04 * radius],
    [-halfHeight * 0.42, radius * 0.84],
    [0, radius],
    [halfHeight * 0.42, radius * 0.84],
    [halfHeight, 0.04 * radius],
  ];

  for (let r = 0; r < rings.length; r++) {
    const [y, rad] = rings[r];
    const twist = r === 2 ? Math.PI / sides : 0;
    for (let s = 0; s < sides; s++) {
      const a = (s / sides) * Math.PI * 2 + twist;
      positions.push(Math.cos(a) * rad, y, Math.sin(a) * rad);
    }
  }

  for (let r = 0; r < rings.length - 1; r++) {
    const rowA = r * sides;
    const rowB = (r + 1) * sides;
    for (let s = 0; s < sides; s++) {
      const sn = (s + 1) % sides;
      indices.push(rowA + s, rowA + sn, rowB + s);
      indices.push(rowA + sn, rowB + sn, rowB + s);
    }
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  indexed.setIndex(indices);
  const geo = indexed.toNonIndexed();
  indexed.dispose();
  sanitizeGeometryNormals(geo);
  return geo;
}

/** Curved obsidian-and-gold cardinal compass spire arching around the Skyrift nexus core. */
function buildCompassSpireGeo(length: number, baseHalfW: number): THREE.BufferGeometry {
  const segs = 8;
  const positions: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const y = u * length;
    const bowZ = Math.sin(u * Math.PI * 0.82) * baseHalfW * 0.95;
    const hw = Math.max(0.08, baseHalfW * (u < 0.24 ? lerp(0.65, 1.18, u / 0.24) : Math.pow(1 - (u - 0.24) / 0.76, 1.15)));
    const ht = Math.max(0.08, hw * 0.62);

    positions.push(
      -hw, y, bowZ,
      0, y, bowZ + ht,
      hw, y, bowZ,
      0, y, bowZ - ht,
    );
  }

  for (let i = 0; i < segs; i++) {
    const a = i * 4;
    const b = (i + 1) * 4;
    for (let s = 0; s < 4; s++) {
      const sn = (s + 1) % 4;
      indices.push(a + s, a + sn, b + s);
      indices.push(a + sn, b + sn, b + s);
    }
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  indexed.setIndex(indices);

  return bakeCelestialGeo(indexed, [0.18, 0.16, 0.28], [0.96, 0.82, 0.42], {
    keyDir: [0.34, 0.70, 0.62],
    aoStrength: 0.24,
    rimPower: 1.50,
    rimStrength: 0.60,
    metallicSpec: 0.44,
    accentColor: [0.88, 0.70, 0.28],
    accentFn: (_x, y) => smoothstep(length * 0.48, length * 0.95, y),
  });
}

// ============================================================================
// Internal Rig Specs
// ============================================================================

interface MoonletSpec {
  mesh: THREE.Mesh;
  radiusA: number;
  radiusB: number;
  inclinationX: number;
  inclinationZ: number;
  baseAngle: number;
  orbitSpeed: number;
  spinSpeed: number;
  phase: number;
}

interface CalderaShardSpec {
  mesh: THREE.Mesh;
  orbitR: number;
  baseAngle: number;
  orbitSpeed: number;
  bobAmp: number;
  spinSpeed: number;
  phase: number;
}

interface AstrolabeRingSpec {
  group: THREE.Group;
  baseTiltX: number;
  baseTiltY: number;
  baseTiltZ: number;
  spinSpeed: number;
  wobbleAmp: number;
  phase: number;
}

interface StarNodeSpec {
  pivot: THREE.Group;
  crystal: THREE.Mesh;
  ringR: number;
  baseAngle: number;
  bobAmp: number;
  spinSpeed: number;
  phase: number;
}

// ============================================================================
// CelestialView Implementation
// ============================================================================

export class CelestialView {
  readonly group: THREE.Group;
  readonly skyRadius: number;

  private readonly scene: THREE.Scene | null = null;
  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];
  private disposed = false;

  private _activeRealm: CelestialRealm | null = null;
  private _activeDim = -1;

  // --- Realm 1: Overworld (Solar Corona Crest & The Cleft-Moon) ---
  private readonly overworldGroup = new THREE.Group();
  private readonly sunGroup = new THREE.Group();
  private readonly sunBladesGroup = new THREE.Group();
  private readonly sunRingInner = new THREE.Group();
  private readonly sunRingOuter = new THREE.Group();
  private sunHaloMat!: THREE.ShaderMaterial;
  private readonly sunSolidMats: THREE.MeshBasicMaterial[] = [];
  private sunHeartMat!: THREE.MeshBasicMaterial;

  private readonly moonGroup = new THREE.Group();
  private readonly moonBodyTilt = new THREE.Group();
  private readonly moonStardustPivot = new THREE.Group();
  private moonHaloMat!: THREE.ShaderMaterial;
  private moonStardustMat!: THREE.ShaderMaterial;
  private moonCleftCoreMat!: THREE.MeshBasicMaterial;
  private readonly moonSolidMats: THREE.MeshBasicMaterial[] = [];
  private readonly moonlets: MoonletSpec[] = [];

  // --- Realm 2: The Hollow (The Caldera Eclipse Crown) ---
  private readonly hollowGroup = new THREE.Group();
  private readonly hollowAnchor = new THREE.Group();
  private readonly hollowCrownGroup = new THREE.Group();
  private calderaCoronaMat!: THREE.ShaderMaterial;
  private calderaVeinMat!: THREE.MeshBasicMaterial;
  private readonly calderaSolidMats: THREE.MeshBasicMaterial[] = [];
  private readonly calderaShards: CalderaShardSpec[] = [];

  // --- Realm 3: The Skyrift (The Shattered Reality Astrolabe) ---
  private readonly skyriftGroup = new THREE.Group();
  private readonly skyriftAnchor = new THREE.Group();
  private readonly skyriftCoreGroup = new THREE.Group();
  private readonly skyriftCompassGroup = new THREE.Group();
  private riftNexusMat!: THREE.ShaderMaterial;
  private skyriftCoreMat!: THREE.MeshBasicMaterial;
  private readonly skyriftSolidMats: THREE.MeshBasicMaterial[] = [];
  private readonly skyriftNodeMats: THREE.MeshBasicMaterial[] = [];
  private readonly astrolabeRings: AstrolabeRingSpec[] = [];
  private readonly starNodes: StarNodeSpec[] = [];

  constructor(sceneOrOpts?: THREE.Scene | CelestialViewOptions, opts?: CelestialViewOptions) {
    let resolvedOpts: CelestialViewOptions | undefined = opts;
    if (sceneOrOpts && typeof (sceneOrOpts as THREE.Scene).add === 'function') {
      this.scene = sceneOrOpts as THREE.Scene;
    } else if (sceneOrOpts) {
      resolvedOpts = sceneOrOpts as CelestialViewOptions;
    }

    const rawRadius = resolvedOpts?.skyRadius;
    this.skyRadius = Number.isFinite(rawRadius)
      ? clamp(rawRadius as number, SKY_RADIUS_MIN, SKY_RADIUS_MAX)
      : CELESTIAL_SKY_RADIUS;

    this.group = new THREE.Group();
    this.group.name = 'CelestialViewRoot';
    this.group.visible = false;
    this.group.frustumCulled = false;

    this.buildOverworldCelestials();
    this.buildHollowCalderaEclipse();
    this.buildSkyriftAstrolabe();

    this.overworldGroup.name = 'CelestialRealmOverworld';
    this.hollowGroup.name = 'CelestialRealmHollow';
    this.skyriftGroup.name = 'CelestialRealmSkyrift';

    this.overworldGroup.visible = false;
    this.hollowGroup.visible = false;
    this.skyriftGroup.visible = false;
    this.overworldGroup.frustumCulled = false;
    this.hollowGroup.frustumCulled = false;
    this.skyriftGroup.frustumCulled = false;

    this.group.add(this.overworldGroup, this.hollowGroup, this.skyriftGroup);
    if (this.scene) {
      this.scene.add(this.group);
    }

    // Initialize default sun/moon positions so getSunWorldPos/getMoonWorldPos are immediately finite
    this.positionOverworldBodies(0.25);
  }

  get root(): THREE.Group {
    return this.group;
  }

  get activeRealm(): CelestialRealm | null {
    return this._activeRealm;
  }

  get activeDim(): number {
    return this._activeDim;
  }

  get visibleCount(): number {
    if (this.disposed || !this.group.visible) return 0;
    let count = 0;
    if (this.overworldGroup.visible) {
      if (this.sunGroup.visible) count++;
      if (this.moonGroup.visible) count++;
    }
    if (this.hollowGroup.visible) count++;
    if (this.skyriftGroup.visible) count++;
    return count;
  }

  getSunWorldPos(out: THREE.Vector3): THREE.Vector3 {
    return out.copy(this.group.position).add(this.sunGroup.position);
  }

  getMoonWorldPos(out: THREE.Vector3): THREE.Vector3 {
    return out.copy(this.group.position).add(this.moonGroup.position);
  }

  clear(): void {
    if (this.disposed) return;
    this._activeRealm = null;
    this._activeDim = -1;
    this.group.visible = false;
    this.overworldGroup.visible = false;
    this.hollowGroup.visible = false;
    this.skyriftGroup.visible = false;
    this.sunGroup.visible = false;
    this.moonGroup.visible = false;
  }

  update(
    dt: number,
    time: number,
    camPos: CelestialCamPos | THREE.Vector3,
    dim: number,
    dayClock: number,
    weatherIntensity = 0,
  ): void {
    if (this.disposed) return;

    const _safeDt = Number.isFinite(dt) ? clamp(dt, 0, 0.25) : 0;
    void _safeDt;
    const safeTime = Number.isFinite(time) ? time : 0;
    const safeClock = Number.isFinite(dayClock) ? dayClock : 0.25;
    const safeWeather = Number.isFinite(weatherIntensity) ? clamp(weatherIntensity, 0, 1) : 0;

    const cx = camPos && Number.isFinite(camPos.x) ? camPos.x : 0;
    const cy = camPos && Number.isFinite(camPos.y) ? camPos.y : 0;
    const cz = camPos && Number.isFinite(camPos.z) ? camPos.z : 0;
    this.group.position.set(cx, cy, cz);

    // Toggle realm visibility cleanly; unknown dimensions hide all megastructures
    if (dim !== 0 && dim !== 1 && dim !== 2) {
      this._activeRealm = null;
      this._activeDim = -1;
      this.group.visible = false;
      this.overworldGroup.visible = false;
      this.hollowGroup.visible = false;
      this.skyriftGroup.visible = false;
      this.sunGroup.visible = false;
      this.moonGroup.visible = false;
      return;
    }

    this._activeDim = dim;
    this._activeRealm = realmFromDim(dim);
    this.group.visible = true;

    this.overworldGroup.visible = dim === 0;
    this.hollowGroup.visible = dim === 1;
    this.skyriftGroup.visible = dim === 2;

    if (dim === 0) {
      this.updateOverworld(safeTime, safeClock, safeWeather);
    } else if (dim === 1) {
      this.updateHollow(safeTime, safeWeather);
    } else if (dim === 2) {
      this.updateSkyrift(safeTime, safeWeather);
    }
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;

    this._activeRealm = null;
    this._activeDim = -1;
    this.group.visible = false;
    this.overworldGroup.visible = false;
    this.hollowGroup.visible = false;
    this.skyriftGroup.visible = false;
    this.sunGroup.visible = false;
    this.moonGroup.visible = false;

    if (this.group.parent) {
      this.group.parent.remove(this.group);
    }
    if (this.scene) {
      this.scene.remove(this.group);
    }

    for (let i = 0; i < this.geometries.length; i++) {
      this.geometries[i].dispose();
    }
    for (let i = 0; i < this.materials.length; i++) {
      this.materials[i].dispose();
    }
    this.geometries.length = 0;
    this.materials.length = 0;
  }

  // ==========================================================================
  // Material & Geometry Tracking Helpers
  // ==========================================================================

  private trackGeo<T extends THREE.BufferGeometry>(geo: T): T {
    this.geometries.push(geo);
    return geo;
  }

  private trackMat<T extends THREE.Material>(mat: T): T {
    this.materials.push(mat);
    return mat;
  }

  private makeSculptedMat(opacity = 1): THREE.MeshBasicMaterial {
    return this.trackMat(
      new THREE.MeshBasicMaterial({
        color: makeClampedColor(1, 1, 1, 1.0),
        vertexColors: true,
        transparent: true,
        opacity,
        depthWrite: false,
        blending: THREE.NormalBlending,
        side: THREE.FrontSide,
        fog: false,
      }),
    );
  }

  private makeHdrMat(r: number, g: number, b: number, opacity = 0.96, doubleSide = false): THREE.MeshBasicMaterial {
    return this.trackMat(
      new THREE.MeshBasicMaterial({
        color: makeClampedColor(r, g, b, CELESTIAL_MAX_HDR),
        transparent: true,
        opacity,
        depthWrite: false,
        blending: THREE.NormalBlending,
        side: doubleSide ? THREE.DoubleSide : THREE.FrontSide,
        toneMapped: false,
        fog: false,
      }),
    );
  }

  private makeSkyMesh(geo: THREE.BufferGeometry, mat: THREE.Material, renderOrder: number, name: string): THREE.Mesh {
    const mesh = new THREE.Mesh(geo, mat);
    mesh.name = name;
    mesh.frustumCulled = false;
    mesh.renderOrder = renderOrder;
    return mesh;
  }

  // ==========================================================================
  // 1. Overworld: Solar Corona Crest & The Cleft-Moon
  // ==========================================================================

  private buildOverworldCelestials(): void {
    // --- 1A. Solar Corona Crest ---
    this.sunGroup.name = 'OverworldSolarCoronaCrest';
    this.sunGroup.frustumCulled = false;
    this.overworldGroup.add(this.sunGroup);

    // Back-layer GLSL Solar Corona Halo (PlaneGeometry 4x4 = 25 vertices >= 12)
    const sunHaloGeo = this.trackGeo(new THREE.PlaneGeometry(78, 78, 4, 4));
    this.sunHaloMat = this.trackMat(
      new THREE.ShaderMaterial({
        vertexShader: SOLAR_HALO_VERT,
        fragmentShader: SOLAR_HALO_FRAG,
        uniforms: {
          uCoreColor: { value: makeClampedColor(1.78, 1.56, 1.04) },
          uRimColor: { value: makeClampedColor(1.74, 1.08, 0.32) },
          uOuterColor: { value: makeClampedColor(1.42, 0.62, 0.14) },
          uTime: { value: 0 },
          uOpacity: { value: 1 },
        },
        transparent: true,
        depthWrite: false,
        blending: THREE.NormalBlending,
        side: THREE.DoubleSide,
        toneMapped: false,
        fog: false,
      }),
    );
    const sunHaloMesh = this.makeSkyMesh(sunHaloGeo, this.sunHaloMat, RENDER_ORDER_HALO, 'SolarCoronaHalo');
    sunHaloMesh.position.z = -2.8;
    this.sunGroup.add(sunHaloMesh);

    const solarMetalMat = this.makeSculptedMat(1);
    this.sunSolidMats.push(solarMetalMat);

    // 2 Counter-Rotating Beveled Bronze-and-Gold Filigree Solar Rings (r ~ 15m and r ~ 20m)
    const innerSunRingGeo = this.trackGeo(
      buildBeveledAstrolabeRingGeo(13.8, 16.0, 1.45, 48, [0.68, 0.44, 0.18], [1.0, 0.88, 0.48], {
        inlayColor: [0.96, 0.80, 0.36],
        teethCount: 6,
        toothHeight: 1.2,
        fluteCount: 12,
      }),
    );
    this.sunRingInner.frustumCulled = false;
    this.sunRingInner.add(this.makeSkyMesh(innerSunRingGeo, solarMetalMat, RENDER_ORDER_RIBBON, 'SolarFiligreeRingInner'));
    this.sunGroup.add(this.sunRingInner);

    const outerSunRingGeo = this.trackGeo(
      buildBeveledAstrolabeRingGeo(18.8, 21.2, 1.35, 56, [0.54, 0.34, 0.14], [0.98, 0.82, 0.40], {
        inlayColor: [0.92, 0.72, 0.28],
        teethCount: 12,
        toothHeight: 1.45,
        fluteCount: 24,
      }),
    );
    this.sunRingOuter.frustumCulled = false;
    this.sunRingOuter.add(this.makeSkyMesh(outerSunRingGeo, solarMetalMat, RENDER_ORDER_RIBBON, 'SolarFiligreeRingOuter'));
    this.sunGroup.add(this.sunRingOuter);

    // Sculpted Faceted Golden-Ivory Solar Core Orb (r ~ 10.5m) + Luminous Ivory-Gold Heart (<= 1.76 HDR)
    const solarOrbGeo = this.trackGeo(buildSolarOrbGeo(10.5));
    this.sunGroup.add(this.makeSkyMesh(solarOrbGeo, solarMetalMat, RENDER_ORDER_BODY, 'SolarCoreOrb'));

    const solarHeartGeo = this.trackGeo(new THREE.IcosahedronGeometry(7.8, 2));
    this.sunHeartMat = this.makeHdrMat(1.76, 1.50, 0.94, 0.86);
    const solarHeartMesh = this.makeSkyMesh(solarHeartGeo, this.sunHeartMat, RENDER_ORDER_ACCENT, 'SolarCoreHeart');
    solarHeartMesh.position.z = 3.2;
    this.sunGroup.add(solarHeartMesh);

    // 12 Sculpted Curved Solar Corona Crest Blades (6 sweeping flame-crests r~24m + 6 diamond rays r~17m)
    const flameBladeGeo = this.trackGeo(buildSolarCrestBladeGeo(14.5, 2.35, 1.35, 2.8, true));
    const diamondRayGeo = this.trackGeo(buildSolarCrestBladeGeo(7.8, 1.65, 1.15, 0, false));
    this.sunBladesGroup.frustumCulled = false;
    this.sunGroup.add(this.sunBladesGroup);

    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const isFlame = i % 2 === 0;
      const blade = this.makeSkyMesh(
        isFlame ? flameBladeGeo : diamondRayGeo,
        solarMetalMat,
        RENDER_ORDER_ACCENT,
        isFlame ? `SolarFlameCrest_${i}` : `SolarDiamondRay_${i}`,
      );
      const rootR = 9.8;
      blade.position.set(Math.cos(a) * rootR, Math.sin(a) * rootR, 0.4);
      blade.rotation.z = a - Math.PI * 0.5;
      this.sunBladesGroup.add(blade);
    }

    // --- 1B. The Cleft-Moon ---
    this.moonGroup.name = 'OverworldCleftMoon';
    this.moonGroup.frustumCulled = false;
    this.overworldGroup.add(this.moonGroup);

    // Silver-Violet Lunar Cleft Aura Halo (PlaneGeometry 4x4 = 25 vertices >= 12)
    const moonHaloGeo = this.trackGeo(new THREE.PlaneGeometry(84, 84, 4, 4));
    this.moonHaloMat = this.trackMat(
      new THREE.ShaderMaterial({
        vertexShader: CLEFT_HALO_VERT,
        fragmentShader: CLEFT_HALO_FRAG,
        uniforms: {
          uAuraColor: { value: makeClampedColor(0.54, 0.58, 1.18) },
          uCleftColor: { value: makeClampedColor(1.42, 1.12, 1.78) },
          uSilverColor: { value: makeClampedColor(1.46, 1.54, 1.76) },
          uTime: { value: 0 },
          uOpacity: { value: 1 },
        },
        transparent: true,
        depthWrite: false,
        blending: THREE.NormalBlending,
        side: THREE.DoubleSide,
        toneMapped: false,
        fog: false,
      }),
    );
    const moonHaloMesh = this.makeSkyMesh(moonHaloGeo, this.moonHaloMat, RENDER_ORDER_HALO, 'CleftMoonAuraHalo');
    moonHaloMesh.position.z = -3.4;
    this.moonGroup.add(moonHaloMesh);

    const lunarMat = this.makeSculptedMat(1);
    this.moonSolidMats.push(lunarMat);

    // Tilted Concentric Stardust Halo Ring (~26 deg inclined plane around the moon)
    this.moonStardustPivot.name = 'CleftMoonStardustRingPivot';
    this.moonStardustPivot.frustumCulled = false;
    this.moonStardustPivot.rotation.set(1.12, 0.14, -0.44);
    this.moonGroup.add(this.moonStardustPivot);

    const lunarHaloBandGeo = this.trackGeo(
      buildBeveledAstrolabeRingGeo(23.2, 24.8, 0.95, 56, [0.28, 0.30, 0.46], [0.84, 0.88, 1.0], {
        inlayColor: [0.68, 0.74, 0.96],
        fluteCount: 18,
      }),
    );
    this.moonStardustPivot.add(
      this.makeSkyMesh(lunarHaloBandGeo, lunarMat, RENDER_ORDER_RIBBON, 'CleftMoonBeveledHaloRing'),
    );

    const stardustGeo = this.trackGeo(new THREE.RingGeometry(19, 31, 48, 3));
    this.moonStardustMat = this.trackMat(
      new THREE.ShaderMaterial({
        vertexShader: STARDUST_RING_VERT,
        fragmentShader: STARDUST_RING_FRAG,
        uniforms: {
          uDustColor: { value: makeClampedColor(0.74, 0.78, 1.38) },
          uSparkColor: { value: makeClampedColor(1.64, 1.58, 1.78) },
          uInnerR: { value: 19 },
          uOuterR: { value: 31 },
          uTime: { value: 0 },
          uOpacity: { value: 0.92 },
        },
        transparent: true,
        depthWrite: false,
        blending: THREE.NormalBlending,
        side: THREE.DoubleSide,
        toneMapped: false,
        fog: false,
      }),
    );
    this.moonStardustPivot.add(
      this.makeSkyMesh(stardustGeo, this.moonStardustMat, RENDER_ORDER_RIBBON, 'CleftMoonStardustRibbon'),
    );

    // Sundered Twin-Hemisphere Moon tilted along diagonal cleft (~32 deg = 0.56 rad)
    this.moonBodyTilt.name = 'CleftMoonSunderedBody';
    this.moonBodyTilt.frustumCulled = false;
    this.moonBodyTilt.rotation.z = 0.56;
    this.moonGroup.add(this.moonBodyTilt);

    const upperHalfGeo = this.trackGeo(buildSunderedLunarHalfGeo(14.5, 1));
    const upperHalfMesh = this.makeSkyMesh(upperHalfGeo, lunarMat, RENDER_ORDER_BODY, 'CleftMoonUpperShell');
    upperHalfMesh.position.set(-0.35, 1.65, 0.25);
    upperHalfMesh.rotation.z = 0.045;
    this.moonBodyTilt.add(upperHalfMesh);

    const lowerHalfGeo = this.trackGeo(buildSunderedLunarHalfGeo(14.5, -1));
    const lowerHalfMesh = this.makeSkyMesh(lowerHalfGeo, lunarMat, RENDER_ORDER_BODY, 'CleftMoonLowerShell');
    lowerHalfMesh.position.set(0.35, -1.65, -0.25);
    lowerHalfMesh.rotation.z = -0.045;
    this.moonBodyTilt.add(lowerHalfMesh);

    // Recessed Silver-Violet Rift Cleft Glow Core wedged inside the diagonal moon gap
    const cleftSeamGeo = this.trackGeo(buildCleftCrystalSeamGeo(13.6));
    this.moonCleftCoreMat = this.makeHdrMat(1.42, 1.18, 1.76, 0.95);
    const cleftSeamMesh = this.makeSkyMesh(cleftSeamGeo, this.moonCleftCoreMat, RENDER_ORDER_ACCENT, 'CleftMoonRiftSeamCore');
    cleftSeamMesh.position.z = 1.4;
    this.moonBodyTilt.add(cleftSeamMesh);

    // 6 Orbiting Fractured Moonlets along inclined ellipses (r ~ 21..32m)
    for (let i = 0; i < 6; i++) {
      const mRad = 1.6 + detRand(i, 19) * 1.55;
      const mElong = 0.88 + detRand(i, 29) * 0.48;
      const mGeo = this.trackGeo(
        buildCraggyShardGeo(mRad, mElong, i * 3.1 + 1.2, [0.54, 0.58, 0.72], [0.90, 0.94, 1.0]),
      );
      const mMesh = this.makeSkyMesh(mGeo, lunarMat, RENDER_ORDER_ACCENT, `CleftMoonlet_${i}`);
      this.moonGroup.add(mMesh);

      this.moonlets.push({
        mesh: mMesh,
        radiusA: 21.5 + i * 2.0 + detRand(i, 41) * 1.4,
        radiusB: 16.5 + i * 1.4 + detRand(i, 53) * 1.8,
        inclinationX: 0.32 + (i % 3) * 0.28,
        inclinationZ: -0.58 + i * 0.22,
        baseAngle: (i / 6) * Math.PI * 2 + detRand(i, 67) * 0.45,
        orbitSpeed: (i % 2 === 0 ? 1 : -1) * (0.14 + detRand(i, 79) * 0.12),
        spinSpeed: 0.45 + detRand(i, 83) * 0.65,
        phase: i * 1.17,
      });
    }
  }

  private positionOverworldBodies(dayClock: number): void {
    computeSunDirection(dayClock, _sunDir);
    computeMoonDirection(dayClock, _moonDir);

    const sunDist = this.skyRadius * 1.01;
    const sx = _sunDir.x * sunDist;
    const sy = _sunDir.y * sunDist;
    const sz = _sunDir.z * sunDist;
    this.sunGroup.position.set(sx, sy, sz);
    orientTowardOrigin(this.sunGroup, sx, sy, sz);

    const moonDist = this.skyRadius * 0.98;
    const mx = _moonDir.x * moonDist;
    const my = _moonDir.y * moonDist;
    const mz = _moonDir.z * moonDist;
    this.moonGroup.position.set(mx, my, mz);
    orientTowardOrigin(this.moonGroup, mx, my, mz);
  }

  private updateOverworld(time: number, dayClock: number, weather: number): void {
    this.positionOverworldBodies(dayClock);

    const weatherGlow = lerp(1.0, 0.42, weather);
    const weatherSolid = lerp(1.0, 0.76, weather);

    // --- Sun update ---
    const sunFade = smoothstep(-0.18, 0.08, _sunDir.y);
    this.sunGroup.visible = sunFade > 0.002;
    if (this.sunGroup.visible) {
      const sunSolidAlpha = sunFade * weatherSolid;
      for (let i = 0; i < this.sunSolidMats.length; i++) {
        this.sunSolidMats[i].opacity = sunSolidAlpha;
      }
      this.sunHeartMat.opacity = sunFade * lerp(0.88, 0.56, weather);
      this.sunHaloMat.uniforms.uTime.value = time;
      this.sunHaloMat.uniforms.uOpacity.value = sunFade * weatherGlow;

      // Gentle breathing corona crests & counter-rotating solar filigree rings
      const sunPulse = 1 + Math.sin(time * 1.35) * 0.032;
      this.sunBladesGroup.rotation.z = time * 0.065;
      this.sunBladesGroup.scale.setScalar(sunPulse);

      this.sunRingInner.rotation.z = -time * 0.14;
      this.sunRingInner.rotation.x = Math.sin(time * 0.32) * 0.16;
      this.sunRingOuter.rotation.z = time * 0.095;
      this.sunRingOuter.rotation.y = Math.cos(time * 0.27) * 0.14;
    }

    // --- Cleft-Moon update ---
    const moonFade = smoothstep(-0.18, 0.08, _moonDir.y);
    this.moonGroup.visible = moonFade > 0.002;
    if (this.moonGroup.visible) {
      const moonSolidAlpha = moonFade * weatherSolid;
      for (let i = 0; i < this.moonSolidMats.length; i++) {
        this.moonSolidMats[i].opacity = moonSolidAlpha;
      }
      const cleftPulse = 0.88 + 0.12 * Math.sin(time * 1.9);
      this.moonCleftCoreMat.opacity = moonFade * weatherGlow * cleftPulse;
      this.moonHaloMat.uniforms.uTime.value = time;
      this.moonHaloMat.uniforms.uOpacity.value = moonFade * weatherGlow;
      this.moonStardustMat.uniforms.uTime.value = time;
      this.moonStardustMat.uniforms.uOpacity.value = moonFade * weatherGlow * 0.92;

      // Subtle tidal breathing rock & stardust ring rotation
      this.moonBodyTilt.rotation.z = 0.56 + Math.sin(time * 0.24) * 0.03;
      this.moonStardustPivot.rotation.y = 0.14 + time * 0.08;

      // Orbit 6 fractured moonlets along inclined ellipses
      for (let i = 0; i < this.moonlets.length; i++) {
        const m = this.moonlets[i];
        const a = m.baseAngle + time * m.orbitSpeed;
        const ox = Math.cos(a) * m.radiusA;
        const oy = Math.sin(a) * m.radiusB;
        const ci = Math.cos(m.inclinationX);
        const si = Math.sin(m.inclinationX);
        const cz = Math.cos(m.inclinationZ);
        const sz = Math.sin(m.inclinationZ);
        // Apply inclination X then roll Z (zero allocation)
        const y1 = oy * ci;
        const z1 = oy * si;
        const fx = ox * cz - y1 * sz;
        const fy = ox * sz + y1 * cz;
        m.mesh.position.set(fx, fy, z1);
        m.mesh.rotation.set(time * m.spinSpeed * 0.7 + m.phase, time * m.spinSpeed, m.phase);
      }
    }
  }

  // ==========================================================================
  // 2. The Hollow: The Caldera Eclipse Crown
  // ==========================================================================

  private buildHollowCalderaEclipse(): void {
    this.hollowAnchor.name = 'HollowCalderaEclipseCrown';
    this.hollowAnchor.frustumCulled = false;

    const anchorDist = this.skyRadius * 0.96;
    const rawLen = Math.hypot(0, 0.62, -0.72) || 1;
    const hx = 0;
    const hy = (0.62 / rawLen) * anchorDist;
    const hz = (-0.72 / rawLen) * anchorDist;
    this.hollowAnchor.position.set(hx, hy, hz);
    orientTowardOrigin(this.hollowAnchor, hx, hy, hz);
    this.hollowGroup.add(this.hollowAnchor);

    // Back-layer Slow-Churning Crimson-Amber Magma Corona Halo (PlaneGeometry 4x4 = 25 verts >= 12)
    const coronaGeo = this.trackGeo(new THREE.PlaneGeometry(98, 98, 4, 4));
    this.calderaCoronaMat = this.trackMat(
      new THREE.ShaderMaterial({
        vertexShader: CALDERA_CORONA_VERT,
        fragmentShader: CALDERA_CORONA_FRAG,
        uniforms: {
          uUmbraColor: { value: makeClampedColor(0.08, 0.02, 0.025, 0.4) },
          uCrimsonColor: { value: makeClampedColor(1.74, 0.24, 0.12) },
          uAmberColor: { value: makeClampedColor(1.78, 0.88, 0.22) },
          uTime: { value: 0 },
          uOpacity: { value: 1 },
        },
        transparent: true,
        depthWrite: false,
        blending: THREE.NormalBlending,
        side: THREE.DoubleSide,
        toneMapped: false,
        fog: false,
      }),
    );
    const coronaMesh = this.makeSkyMesh(coronaGeo, this.calderaCoronaMat, RENDER_ORDER_HALO, 'CalderaMagmaCoronaHalo');
    coronaMesh.position.z = -3.8;
    this.hollowAnchor.add(coronaMesh);

    const basaltMat = this.makeSculptedMat(1);
    this.calderaSolidMats.push(basaltMat);

    // Massive Volcanic Obsidian Eclipse Disc (r ~ 18.5m)
    const discGeo = this.trackGeo(buildCalderaEclipseDiscGeo(18.5));
    this.hollowAnchor.add(this.makeSkyMesh(discGeo, basaltMat, RENDER_ORDER_BODY, 'CalderaObsidianEclipseDisc'));

    // Glowing Magma-Crack Rim Fissure Ring inlaid along the eclipse rim (<= 1.76 HDR)
    this.calderaVeinMat = this.makeHdrMat(1.76, 0.44, 0.14, 0.94);
    const fissureRingGeo = this.trackGeo(buildMagmaFissureRingGeo(16.6, 0.58, 42));
    this.hollowAnchor.add(
      this.makeSkyMesh(fissureRingGeo, this.calderaVeinMat, RENDER_ORDER_ACCENT, 'CalderaMagmaRimFissure'),
    );

    // 16 Jagged Fractured Basalt Crown Ribs (r ~ 19m -> 34m) with inlaid molten crimson-amber veins
    this.hollowCrownGroup.name = 'CalderaBasaltCrownRibs';
    this.hollowCrownGroup.frustumCulled = false;
    this.hollowAnchor.add(this.hollowCrownGroup);

    const ribCount = 16;
    for (let i = 0; i < ribCount; i++) {
      const a = (i / ribCount) * Math.PI * 2 + (detRand(i, 101) - 0.5) * 0.08;
      // Dramatic asymmetrical crown profile: taller arching horns near upper crest (sin(a) > 0)
      const crownBias = 0.72 + 0.38 * Math.max(0, Math.sin(a));
      const ribLen = (10.5 + (i % 2 === 0 ? 5.2 : 1.8) + detRand(i, 113) * 2.4) * crownBias;
      const baseR = 1.65 + (i % 2 === 0 ? 0.55 : 0.12);
      const curveX = (i % 2 === 0 ? 1 : -1) * (2.2 + detRand(i, 127) * 2.4);
      const curveZ = (detRand(i, 139) - 0.35) * 2.8;
      const seed = i * 2.13 + 0.7;

      const ribPivot = new THREE.Group();
      ribPivot.frustumCulled = false;
      const rootR = 17.8;
      ribPivot.position.set(Math.cos(a) * rootR, Math.sin(a) * rootR, 0.3);
      ribPivot.rotation.z = a - Math.PI * 0.5;

      const ribGeo = this.trackGeo(buildCalderaCrownRibGeo(ribLen, baseR, curveX, curveZ, seed));
      const ribMesh = this.makeSkyMesh(ribGeo, basaltMat, RENDER_ORDER_ACCENT, `CalderaBasaltRib_${i}`);
      ribPivot.add(ribMesh);

      const veinGeo = this.trackGeo(buildRibMagmaVeinGeo(ribLen, baseR * 0.72, curveX, curveZ, seed));
      const veinMesh = this.makeSkyMesh(veinGeo, this.calderaVeinMat, RENDER_ORDER_VEIN, `CalderaRibMagmaVein_${i}`);
      ribPivot.add(veinMesh);

      this.hollowCrownGroup.add(ribPivot);
    }

    // 10 Orbiting Volcanic Ash / Obsidian Crown Shards (r ~ 33..42m)
    for (let i = 0; i < 10; i++) {
      const sRad = 1.45 + detRand(i, 151) * 1.45;
      const sElong = 1.15 + detRand(i, 163) * 0.65;
      const sGeo = this.trackGeo(
        buildCraggyShardGeo(
          sRad,
          sElong,
          i * 4.3 + 2.1,
          [0.18, 0.13, 0.14],
          [0.92, 0.36, 0.12],
          [0.72, 0.24, 0.08],
        ),
      );
      const sMesh = this.makeSkyMesh(sGeo, basaltMat, RENDER_ORDER_ACCENT, `CalderaVolcanicShard_${i}`);
      this.hollowAnchor.add(sMesh);

      this.calderaShards.push({
        mesh: sMesh,
        orbitR: 33.2 + detRand(i, 173) * 8.6,
        baseAngle: (i / 10) * Math.PI * 2 + detRand(i, 181) * 0.35,
        orbitSpeed: (i % 2 === 0 ? 1 : -1) * (0.065 + detRand(i, 191) * 0.055),
        bobAmp: 1.4 + detRand(i, 197) * 1.8,
        spinSpeed: 0.35 + detRand(i, 211) * 0.55,
        phase: i * 1.43,
      });
    }
  }

  private updateHollow(time: number, weather: number): void {
    const weatherGlow = lerp(1.0, 0.62, weather);
    const pulse = 0.88 + 0.12 * Math.sin(time * 1.75);

    this.calderaCoronaMat.uniforms.uTime.value = time;
    this.calderaCoronaMat.uniforms.uOpacity.value = weatherGlow;
    this.calderaVeinMat.opacity = clamp(0.86 * pulse * lerp(1.0, 0.72, weather), 0.35, 1.0);

    for (let i = 0; i < this.calderaSolidMats.length; i++) {
      this.calderaSolidMats[i].opacity = 1;
    }

    // Slow brooding caldera breathing & subtle crown rotation
    this.hollowCrownGroup.rotation.z = Math.sin(time * 0.16) * 0.065;
    this.hollowCrownGroup.scale.setScalar(1 + Math.sin(time * 1.15) * 0.018);

    // Drift 10 volcanic obsidian crown shards around the outer rim
    for (let i = 0; i < this.calderaShards.length; i++) {
      const s = this.calderaShards[i];
      const a = s.baseAngle + time * s.orbitSpeed;
      const radial = s.orbitR + Math.sin(time * 0.75 + s.phase) * s.bobAmp;
      const zOff = Math.cos(time * 0.62 + s.phase) * 3.8;
      s.mesh.position.set(Math.cos(a) * radial, Math.sin(a) * radial, zOff);
      s.mesh.rotation.set(time * s.spinSpeed * 0.6 + s.phase, time * s.spinSpeed, a);
    }
  }

  // ==========================================================================
  // 3. The Skyrift: The Shattered Reality Astrolabe
  // ==========================================================================

  private buildSkyriftAstrolabe(): void {
    this.skyriftAnchor.name = 'SkyriftShatteredAstrolabe';
    this.skyriftAnchor.frustumCulled = false;

    const anchorDist = this.skyRadius * 0.96;
    const rawLen = Math.hypot(0, 0.60, -0.74) || 1;
    const sx = 0;
    const sy = (0.60 / rawLen) * anchorDist;
    const sz = (-0.74 / rawLen) * anchorDist;
    this.skyriftAnchor.position.set(sx, sy, sz);
    orientTowardOrigin(this.skyriftAnchor, sx, sy, sz);
    this.skyriftGroup.add(this.skyriftAnchor);

    // Back-layer Luminous Violet-Gold Dimensional Nexus Vortex Halo (PlaneGeometry 4x4 = 25 verts >= 12)
    const nexusHaloGeo = this.trackGeo(new THREE.PlaneGeometry(88, 88, 4, 4));
    this.riftNexusMat = this.trackMat(
      new THREE.ShaderMaterial({
        vertexShader: RIFT_NEXUS_VERT,
        fragmentShader: RIFT_NEXUS_FRAG,
        uniforms: {
          uVoidColor: { value: makeClampedColor(0.06, 0.03, 0.16, 0.5) },
          uVioletColor: { value: makeClampedColor(1.18, 0.54, 1.76) },
          uGoldColor: { value: makeClampedColor(1.76, 1.38, 0.48) },
          uTime: { value: 0 },
          uOpacity: { value: 1 },
        },
        transparent: true,
        depthWrite: false,
        blending: THREE.NormalBlending,
        side: THREE.DoubleSide,
        toneMapped: false,
        fog: false,
      }),
    );
    const nexusHaloMesh = this.makeSkyMesh(nexusHaloGeo, this.riftNexusMat, RENDER_ORDER_HALO, 'SkyriftNexusVortexHalo');
    nexusHaloMesh.position.z = -4.0;
    this.skyriftAnchor.add(nexusHaloMesh);

    const astrolabeMat = this.makeSculptedMat(1);
    this.skyriftSolidMats.push(astrolabeMat);

    // Alternating Prism Star-Node HDR materials (strictly <= 1.78 HDR): solar-gold, royal-violet, starlight-cyan
    const goldNodeMat = this.makeHdrMat(1.78, 1.38, 0.42, 0.96);
    const violetNodeMat = this.makeHdrMat(1.36, 0.56, 1.78, 0.96);
    const cyanNodeMat = this.makeHdrMat(0.54, 1.62, 1.78, 0.96);
    this.skyriftNodeMats.push(goldNodeMat, violetNodeMat, cyanNodeMat);

    const starPrismGeo = this.trackGeo(buildBipyramidCrystalGeo(1.75, 2.85, 6));
    const starBezelGeo = this.trackGeo(
      buildBeveledAstrolabeRingGeo(1.72, 2.38, 0.62, 12, [0.16, 0.14, 0.26], [0.94, 0.78, 0.36], {
        inlayColor: [0.88, 0.70, 0.28],
        fluteCount: 6,
      }),
    );

    // 3 Colossal Counter-Rotating Beveled Obsidian-and-Gold Astrolabe Rings (Outer 34m, Mid 26m, Inner 18.5m)
    // Plus 14 Floating Faceted Prism Star-Nodes distributed across the 3 rings (6 + 5 + 3 = 14)
    const ringSpecs: readonly {
      name: string;
      radius: number;
      halfW: number;
      thickness: number;
      segs: number;
      teeth: number;
      tiltX: number;
      tiltY: number;
      tiltZ: number;
      spinSpeed: number;
      nodeCount: number;
    }[] = [
      {
        name: 'Outer',
        radius: 34.0,
        halfW: 1.65,
        thickness: 1.85,
        segs: 64,
        teeth: 12,
        tiltX: 0.44,
        tiltY: 0.18,
        tiltZ: 0.22,
        spinSpeed: 0.11,
        nodeCount: 6,
      },
      {
        name: 'Middle',
        radius: 26.0,
        halfW: 1.45,
        thickness: 1.65,
        segs: 56,
        teeth: 8,
        tiltX: -0.52,
        tiltY: -0.26,
        tiltZ: -0.34,
        spinSpeed: -0.16,
        nodeCount: 5,
      },
      {
        name: 'Inner',
        radius: 18.5,
        halfW: 1.25,
        thickness: 1.45,
        segs: 48,
        teeth: 6,
        tiltX: 0.28,
        tiltY: 0.48,
        tiltZ: 0.40,
        spinSpeed: 0.23,
        nodeCount: 3,
      },
    ];

    let nodeIdx = 0;
    for (let r = 0; r < ringSpecs.length; r++) {
      const cfg = ringSpecs[r];
      const ringGroup = new THREE.Group();
      ringGroup.name = `SkyriftAstrolabeRing_${cfg.name}`;
      ringGroup.frustumCulled = false;
      ringGroup.rotation.set(cfg.tiltX, cfg.tiltY, cfg.tiltZ);
      this.skyriftAnchor.add(ringGroup);

      const ringGeo = this.trackGeo(
        buildBeveledAstrolabeRingGeo(
          cfg.radius - cfg.halfW,
          cfg.radius + cfg.halfW,
          cfg.thickness,
          cfg.segs,
          [0.18, 0.16, 0.28],
          [0.96, 0.80, 0.38],
          {
            inlayColor: [0.88, 0.70, 0.28],
            teethCount: cfg.teeth,
            toothHeight: 2.1,
            fluteCount: cfg.teeth * 2,
          },
        ),
      );
      ringGroup.add(this.makeSkyMesh(ringGeo, astrolabeMat, RENDER_ORDER_BODY, `AstrolabeRingMesh_${cfg.name}`));

      this.astrolabeRings.push({
        group: ringGroup,
        baseTiltX: cfg.tiltX,
        baseTiltY: cfg.tiltY,
        baseTiltZ: cfg.tiltZ,
        spinSpeed: cfg.spinSpeed,
        wobbleAmp: 0.10 + r * 0.03,
        phase: r * 1.95,
      });

      // Attach floating prism star-nodes along this ring
      for (let n = 0; n < cfg.nodeCount; n++) {
        const a = (n / cfg.nodeCount) * Math.PI * 2 + r * 0.55;
        const pivot = new THREE.Group();
        pivot.frustumCulled = false;
        pivot.position.set(Math.cos(a) * cfg.radius, Math.sin(a) * cfg.radius, 0);
        pivot.rotation.z = a - Math.PI * 0.5;

        const scale = 0.85 + (nodeIdx % 3) * 0.12;
        const crystalMat = this.skyriftNodeMats[nodeIdx % 3];
        const crystalMesh = this.makeSkyMesh(starPrismGeo, crystalMat, RENDER_ORDER_ACCENT, `SkyriftStarNode_${nodeIdx}`);
        crystalMesh.scale.setScalar(scale);

        const bezelMesh = this.makeSkyMesh(starBezelGeo, astrolabeMat, RENDER_ORDER_ACCENT, `SkyriftStarBezel_${nodeIdx}`);
        bezelMesh.rotation.x = Math.PI * 0.5;
        bezelMesh.scale.setScalar(scale);

        pivot.add(crystalMesh, bezelMesh);
        ringGroup.add(pivot);

        this.starNodes.push({
          pivot,
          crystal: crystalMesh,
          ringR: cfg.radius,
          baseAngle: a,
          bobAmp: 0.85 + (nodeIdx % 2) * 0.45,
          spinSpeed: 0.75 + (nodeIdx % 3) * 0.35,
          phase: nodeIdx * 0.91,
        });
        nodeIdx++;
      }
    }

    // Fractured Astral Crystal Diamond Core (r ~ 8.5m) + Obsidian-Gold Framing Band
    this.skyriftCoreGroup.name = 'SkyriftNexusDiamondCore';
    this.skyriftCoreGroup.frustumCulled = false;
    this.skyriftAnchor.add(this.skyriftCoreGroup);

    const coreDiamondGeo = this.trackGeo(buildBipyramidCrystalGeo(6.4, 8.6, 6));
    this.skyriftCoreMat = this.makeHdrMat(1.52, 0.92, 1.78, 0.96);
    this.skyriftCoreGroup.add(
      this.makeSkyMesh(coreDiamondGeo, this.skyriftCoreMat, RENDER_ORDER_ACCENT, 'SkyriftAstralDiamondCore'),
    );

    const coreCageGeo = this.trackGeo(
      buildBeveledAstrolabeRingGeo(7.6, 9.2, 1.4, 32, [0.16, 0.14, 0.26], [0.98, 0.82, 0.40], {
        inlayColor: [0.90, 0.72, 0.30],
        teethCount: 4,
        toothHeight: 1.6,
        fluteCount: 8,
      }),
    );
    const coreCageMesh = this.makeSkyMesh(coreCageGeo, astrolabeMat, RENDER_ORDER_BODY, 'SkyriftCoreObsidianCage');
    coreCageMesh.rotation.x = Math.PI * 0.36;
    this.skyriftCoreGroup.add(coreCageMesh);

    // 4 Curved Cardinal Obsidian Compass Spires arching symmetrically around the core
    this.skyriftCompassGroup.name = 'SkyriftCardinalCompassSpires';
    this.skyriftCompassGroup.frustumCulled = false;
    this.skyriftAnchor.add(this.skyriftCompassGroup);

    const spireGeo = this.trackGeo(buildCompassSpireGeo(8.2, 1.55));
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      const spire = this.makeSkyMesh(spireGeo, astrolabeMat, RENDER_ORDER_ACCENT, `SkyriftCompassSpire_${i}`);
      const rootR = 8.8;
      spire.position.set(Math.cos(a) * rootR, Math.sin(a) * rootR, 0.8);
      spire.rotation.z = a - Math.PI * 0.5;
      this.skyriftCompassGroup.add(spire);
    }
  }

  private updateSkyrift(time: number, weather: number): void {
    const weatherGlow = lerp(1.0, 0.65, weather);
    const pulse = 0.90 + 0.10 * Math.sin(time * 2.1);

    this.riftNexusMat.uniforms.uTime.value = time;
    this.riftNexusMat.uniforms.uOpacity.value = weatherGlow;
    this.skyriftCoreMat.opacity = clamp(0.95 * pulse * lerp(1.0, 0.78, weather), 0.45, 1.0);

    for (let i = 0; i < this.skyriftSolidMats.length; i++) {
      this.skyriftSolidMats[i].opacity = 1;
    }
    for (let i = 0; i < this.skyriftNodeMats.length; i++) {
      const nodePulse = 0.86 + 0.14 * Math.sin(time * 2.4 + i * 2.09);
      this.skyriftNodeMats[i].opacity = clamp(nodePulse * lerp(1.0, 0.78, weather), 0.45, 1.0);
    }

    // Gyroscopically counter-rotate the 3 colossal astrolabe rings
    for (let r = 0; r < this.astrolabeRings.length; r++) {
      const ring = this.astrolabeRings[r];
      ring.group.rotation.z = ring.baseTiltZ + time * ring.spinSpeed;
      ring.group.rotation.x = ring.baseTiltX + Math.sin(time * 0.34 + ring.phase) * ring.wobbleAmp;
      ring.group.rotation.y = ring.baseTiltY + Math.cos(time * 0.28 + ring.phase) * ring.wobbleAmp * 0.75;
    }

    // Bob & spin all 14 faceted prism star-nodes along their rings
    for (let i = 0; i < this.starNodes.length; i++) {
      const n = this.starNodes[i];
      const radial = n.ringR + Math.sin(time * 1.45 + n.phase) * n.bobAmp;
      n.pivot.position.set(Math.cos(n.baseAngle) * radial, Math.sin(n.baseAngle) * radial, 0);
      n.crystal.rotation.y = time * n.spinSpeed + n.phase;
    }

    // Precess the central fractured astral diamond core & 4 cardinal compass spires
    this.skyriftCoreGroup.rotation.y = time * 0.42;
    this.skyriftCoreGroup.rotation.z = Math.sin(time * 0.65) * 0.14;
    this.skyriftCoreGroup.scale.setScalar(1 + Math.sin(time * 1.8) * 0.04);

    this.skyriftCompassGroup.rotation.z = -time * 0.085;
  }
}
