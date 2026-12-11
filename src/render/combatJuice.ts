// Action-RPG Combat Feel & Feedback Engine:
// Provides modular, zero-allocation combat juice primitives ready for `src/game.ts`:
// 1. Micro Hit-Stop Manager (clamped 24–58ms crisp freeze frames + anti-stutter cooldown guard)
// 2. Pooled 3D Parry Clash & Crit Spark Bursts (zero-BoxGeometry instanced faceted spark needles +
//    dark-core HDR beveled shock-rings + sculpted 3D radial clash stars, strictly clamped <= 2.2 RGB)
// 3. Camera Micro-Punch & FOV Kick (second-order damped harmonic spring recoil + zoom-punch)
// 4. Pooled 3D World-Space Stylized Combat Callouts (billboarded canvas/sprite popups with
//    spring-pop scale, upward arc, and clean disposal; all strings caller-supplied).
import * as THREE from 'three';
import { clamp, lerp } from '../core/noise';

export const COMBAT_JUICE_MAX_HDR = 2.2;
export const HITSTOP_MIN_MS = 24;
export const HITSTOP_MAX_MS = 58;
export const HITSTOP_COOLDOWN_MS = 140;
export const SPARK_NEEDLE_POOL = 128;
export const SHOCK_RING_POOL = 16;
export const CLASH_STAR_POOL = 16;
export const POPUP_POOL = 24;

const POPUP_CANVAS_W = 256;
const POPUP_CANVAS_H = 96;
const POPUP_WORLD_W = 1.68;
const POPUP_WORLD_H = POPUP_WORLD_W * (POPUP_CANVAS_H / POPUP_CANVAS_W);

// Camera spring tuning: snappy impact punch + crisp critically-near-underdamped recovery
const CAM_POS_STIFFNESS = 280;
const CAM_POS_DAMPING = 26;
const CAM_ROT_STIFFNESS = 260;
const CAM_ROT_DAMPING = 25;
const CAM_FOV_STIFFNESS = 190;
const CAM_FOV_DAMPING = 22;
const CAM_MAX_OFFSET = 0.28;
const CAM_MAX_ROT = 0.085;
const CAM_MAX_ROLL = 0.06;
const CAM_MIN_FOV = -8.0;
const CAM_MAX_FOV = 12.0;
const CAM_SUBSTEP = 1 / 120;
const CAM_EPS = 1e-4;

export interface CameraPunchOffset {
  x: number;
  y: number;
  z: number;
  pitch: number;
  yaw: number;
  roll: number;
  fov: number;
}

function setClampedRGB(
  target: THREE.Color,
  r: number,
  g: number,
  b: number,
  maxVal = COMBAT_JUICE_MAX_HDR,
): void {
  target.setRGB(clamp(r, 0, maxVal), clamp(g, 0, maxVal), clamp(b, 0, maxVal));
}

function setDarkCore(target: THREE.Color, src: THREE.Color, tint = 0.09): void {
  setClampedRGB(
    target,
    0.024 + src.r * tint,
    0.018 + src.g * (tint * 0.85),
    0.036 + src.b * (tint * 1.15),
    0.24,
  );
}

function easeOutBack(t: number): number {
  const c1 = 1.95;
  const c3 = c1 + 1;
  const x = clamp(t, 0, 1) - 1;
  return 1 + c3 * x * x * x + c1 * x * x;
}

// ============================================================================
// 1. Sculpted Zero-BoxGeometry Procedural Mesh Builders
// ============================================================================

/**
 * Builds a sculpted 4-sided faceted diamond-spindle spark needle aligned along +Y
 * (y = -0.36 tail -> +0.64 razor tip). Includes `aTip` (0..1) and `aEdge` (0..1)
 * for dark-core spine + razor clamped HDR bevel shading.
 */
function buildSparkNeedleGeo(): THREE.BufferGeometry {
  const rings = [
    { y: -0.36, r: 0.004, tip: 0.0 },
    { y: -0.10, r: 0.056, tip: 0.28 },
    { y: 0.16, r: 0.092, tip: 0.56 },
    { y: 0.42, r: 0.044, tip: 0.80 },
    { y: 0.64, r: 0.003, tip: 1.0 },
  ];
  const sides = 4;
  const positions: number[] = [];
  const aTip: number[] = [];
  const aEdge: number[] = [];
  const indices: number[] = [];

  for (let r = 0; r < rings.length; r++) {
    const ring = rings[r];
    for (let s = 0; s < sides; s++) {
      const a = (s / sides) * Math.PI * 2 + Math.PI * 0.25;
      const facet = s % 2 === 0 ? 1.14 : 0.84;
      positions.push(Math.cos(a) * ring.r * facet, ring.y, Math.sin(a) * ring.r * facet);
      aTip.push(ring.tip);
      aEdge.push(s % 2 === 0 ? 1.0 : 0.22);
    }
  }

  for (let r = 0; r < rings.length - 1; r++) {
    const rowA = r * sides;
    const rowB = (r + 1) * sides;
    for (let s = 0; s < sides; s++) {
      const sn = (s + 1) % sides;
      indices.push(rowA + s, rowB + s, rowA + sn);
      indices.push(rowA + sn, rowB + s, rowB + sn);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('aTip', new THREE.Float32BufferAttribute(aTip, 1));
  geo.setAttribute('aEdge', new THREE.Float32BufferAttribute(aEdge, 1));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a beveled 3D annular shock-ring in the XZ plane with a raised obsidian spine
 * and razor outer rim (`aAngle`: 0..1 around circumference, `aRad`: 0 inner -> 1 outer).
 */
function buildShockRingGeo(segs = 40): THREE.BufferGeometry {
  const profile = [
    { r: 0.56, y: -0.018, rad: 0.0 },
    { r: 0.70, y: 0.032, rad: 0.34 },
    { r: 0.86, y: 0.024, rad: 0.72 },
    { r: 1.00, y: -0.012, rad: 1.0 },
  ];
  const positions: number[] = [];
  const aAngle: number[] = [];
  const aRad: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const ang = u * Math.PI * 2;
    const ca = Math.cos(ang);
    const sa = Math.sin(ang);
    for (let p = 0; p < profile.length; p++) {
      const pr = profile[p];
      positions.push(ca * pr.r, pr.y, sa * pr.r);
      aAngle.push(u);
      aRad.push(pr.rad);
    }
  }

  const stride = profile.length;
  for (let i = 0; i < segs; i++) {
    const colA = i * stride;
    const colB = (i + 1) * stride;
    for (let p = 0; p < stride - 1; p++) {
      indices.push(colA + p, colB + p, colA + p + 1);
      indices.push(colA + p + 1, colB + p, colB + p + 1);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('aAngle', new THREE.Float32BufferAttribute(aAngle, 1));
  geo.setAttribute('aRad', new THREE.Float32BufferAttribute(aRad, 1));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a sculpted 3D 10-spike faceted radial clash star burst:
 * 4 primary razor diamond spikes + 4 staggered diagonal bevel spikes + 2 axial Z spikes.
 * Zero BoxGeometry; carries `aRad` (0 center -> 1 tip) and `aEdge` (0 spine -> 1 bevel edge).
 */
function buildClashStarGeo(): THREE.BufferGeometry {
  const positions: number[] = [];
  const aRad: number[] = [];
  const aEdge: number[] = [];
  const indices: number[] = [];

  const pushVert = (x: number, y: number, z: number, rad: number, edge: number): number => {
    const idx = positions.length / 3;
    positions.push(x, y, z);
    aRad.push(rad);
    aEdge.push(edge);
    return idx;
  };

  const addSpike = (
    dx: number,
    dy: number,
    dz: number,
    len: number,
    halfW: number,
    halfThick: number,
  ): void => {
    const inv = 1 / Math.max(1e-6, Math.hypot(dx, dy, dz));
    const fx = dx * inv;
    const fy = dy * inv;
    const fz = dz * inv;
    // Orthogonal basis (u, v) perpendicular to spike axis f
    const refX = Math.abs(fz) < 0.85 ? 0 : 1;
    const refY = 0;
    const refZ = Math.abs(fz) < 0.85 ? 1 : 0;
    let ux = refY * fz - refZ * fy;
    let uy = refZ * fx - refX * fz;
    let uz = refX * fy - refY * fx;
    const uInv = 1 / Math.max(1e-6, Math.hypot(ux, uy, uz));
    ux *= uInv;
    uy *= uInv;
    uz *= uInv;
    const vx = fy * uz - fz * uy;
    const vy = fz * ux - fx * uz;
    const vz = fx * uy - fy * ux;

    const sh = len * 0.24;
    const base = pushVert(0, 0, 0, 0.0, 0.0);
    const tip = pushVert(fx * len, fy * len, fz * len, 1.0, 1.0);
    const left = pushVert(fx * sh + ux * halfW, fy * sh + uy * halfW, fz * sh + uz * halfW, 0.32, 1.0);
    const right = pushVert(fx * sh - ux * halfW, fy * sh - uy * halfW, fz * sh - uz * halfW, 0.32, 1.0);
    const front = pushVert(fx * sh + vx * halfThick, fy * sh + vy * halfThick, fz * sh + vz * halfThick, 0.28, 0.12);
    const back = pushVert(fx * sh - vx * halfThick, fy * sh - vy * halfThick, fz * sh - vz * halfThick, 0.28, 0.12);

    // 4 upper facets (shoulder -> tip) and 4 lower facets (base -> shoulder)
    indices.push(
      base, front, left,
      base, left, back,
      base, back, right,
      base, right, front,
      front, tip, left,
      left, tip, back,
      back, tip, right,
      right, tip, front,
    );
  };

  // 4 primary cross blades
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    addSpike(Math.cos(a), Math.sin(a), 0, 1.0, 0.135, 0.068);
  }
  // 4 staggered diagonal secondary blades tilted subtly in Z for 3D depth
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2 + Math.PI / 4;
    const zTilt = i % 2 === 0 ? 0.22 : -0.22;
    addSpike(Math.cos(a), Math.sin(a), zTilt, 0.64, 0.095, 0.052);
  }
  // 2 axial Z spikes so edge-on views still read as a crisp 3D detonation star
  addSpike(0, 0, 1, 0.52, 0.09, 0.06);
  addSpike(0, 0, -1, 0.52, 0.09, 0.06);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('aRad', new THREE.Float32BufferAttribute(aRad, 1));
  geo.setAttribute('aEdge', new THREE.Float32BufferAttribute(aEdge, 1));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

// ============================================================================
// 2. Dark-Core + Clamped HDR-Rim GLSL Shaders (NormalBlending, Strictly <= 2.2)
// ============================================================================

const SPARK_NEEDLE_VERT = /* glsl */ `
attribute float aTip;
attribute float aEdge;
attribute vec3 aPos;
attribute vec3 aDir;
attribute vec2 aScale;
attribute vec3 aColor;
attribute vec3 aCoreColor;
attribute vec2 aLife;

varying float vTip;
varying float vEdge;
varying vec3 vColor;
varying vec3 vCoreColor;
varying vec2 vLife;

void main() {
  vTip = aTip;
  vEdge = aEdge;
  vColor = aColor;
  vCoreColor = aCoreColor;
  vLife = aLife;

  if (aLife.y <= 0.001) {
    gl_Position = vec4(0.0, 0.0, 2.0, 1.0);
    return;
  }

  vec3 fwd = normalize(aDir);
  vec3 refUp = abs(fwd.y) < 0.92 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
  vec3 right = normalize(cross(refUp, fwd));
  vec3 side = cross(fwd, right);

  vec3 worldPos = aPos
    + right * (position.x * aScale.y)
    + side  * (position.z * aScale.y)
    + fwd   * (position.y * aScale.x);

  gl_Position = projectionMatrix * modelViewMatrix * vec4(worldPos, 1.0);
}
`;

const SPARK_NEEDLE_FRAG = /* glsl */ `
varying float vTip;
varying float vEdge;
varying vec3 vColor;
varying vec3 vCoreColor;
varying vec2 vLife;

void main() {
  float alpha = vLife.y;
  if (alpha <= 0.01) discard;

  float prog = clamp(vLife.x, 0.0, 1.0);
  float tipHot = smoothstep(0.45, 0.96, vTip);
  float edgeRim = smoothstep(0.28, 0.92, vEdge + tipHot * 0.52);
  vec3 hot = min(vColor * 1.18 + vec3(0.28, 0.24, 0.16), vec3(2.2));

  vec3 col = mix(vCoreColor, vColor, edgeRim);
  col = mix(col, hot, tipHot * (0.72 - 0.32 * prog));
  col = min(col, vec3(2.2));

  float tailFade = smoothstep(0.0, 0.24, vTip);
  float finalAlpha = clamp((0.46 + 0.52 * edgeRim) * (0.35 + 0.65 * tailFade) * alpha, 0.0, 0.95);
  if (finalAlpha < 0.015) discard;
  gl_FragColor = vec4(col, finalAlpha);
}
`;

const SHOCK_RING_VERT = /* glsl */ `
attribute float aAngle;
attribute float aRad;
varying float vAngle;
varying float vRad;

void main() {
  vAngle = aAngle;
  vRad = aRad;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const SHOCK_RING_FRAG = /* glsl */ `
uniform vec3 uCoreColor;
uniform vec3 uRimColor;
uniform vec3 uHotColor;
uniform float uProgress;
uniform float uOpacity;
uniform float uTime;
uniform float uTicks;

varying float vAngle;
varying float vRad;

void main() {
  float prog = clamp(uProgress, 0.0, 1.0);
  float outerRim = smoothstep(0.72, 0.96, vRad);
  float innerRim = 1.0 - smoothstep(0.04, 0.24, vRad);
  float midDark = smoothstep(0.14, 0.36, vRad) * (1.0 - smoothstep(0.68, 0.88, vRad));

  float tickWave = cos(vAngle * 6.2831853 * uTicks + uTime * 7.5 + prog * 3.14);
  float ticks = smoothstep(0.62, 0.94, tickWave) * smoothstep(0.32, 0.78, vRad);

  float rimMask = clamp(outerRim * 1.05 + innerRim * 0.82 + ticks * 0.55, 0.0, 1.0);
  vec3 col = mix(uCoreColor, uRimColor, pow(rimMask, 1.15));
  col = mix(col, uHotColor, smoothstep(0.86, 0.99, vRad) * (0.78 - 0.35 * prog));
  col = min(col, vec3(2.2));

  float edgeCap = smoothstep(0.0, 0.06, vRad) * (1.0 - smoothstep(0.97, 1.0, vRad));
  float alpha = clamp((midDark * 0.78 + rimMask * 0.94) * edgeCap * uOpacity, 0.0, 0.95);
  if (alpha < 0.015) discard;
  gl_FragColor = vec4(col, alpha);
}
`;

const CLASH_STAR_VERT = /* glsl */ `
attribute float aRad;
attribute float aEdge;
varying float vRad;
varying float vEdge;

void main() {
  vRad = aRad;
  vEdge = aEdge;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const CLASH_STAR_FRAG = /* glsl */ `
uniform vec3 uCoreColor;
uniform vec3 uRimColor;
uniform vec3 uHotColor;
uniform float uProgress;
uniform float uOpacity;

varying float vRad;
varying float vEdge;

void main() {
  float prog = clamp(uProgress, 0.0, 1.0);
  float corePinch = 1.0 - smoothstep(0.08, 0.34, vRad);
  float rimBand = clamp(smoothstep(0.24, 0.84, vEdge) + smoothstep(0.42, 0.92, vRad) * 0.65, 0.0, 1.0);
  float razorTip = smoothstep(0.66, 0.98, vRad);

  // Crisp inward-to-outward erosion as the clash star dissipates
  float erode = smoothstep(prog * 0.95 - 0.14, prog * 0.95 + 0.18, vRad + vEdge * 0.25);

  vec3 col = mix(uCoreColor, uRimColor, rimBand * (1.0 - corePinch * 0.72));
  col = mix(col, uHotColor, razorTip * (0.80 - 0.38 * prog));
  col = min(col, vec3(2.2));

  float body = mix(0.84, 0.96, rimBand);
  float alpha = clamp(body * erode * uOpacity, 0.0, 0.95);
  if (alpha < 0.015) discard;
  gl_FragColor = vec4(col, alpha);
}
`;

function makeShockRingMat(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    vertexShader: SHOCK_RING_VERT,
    fragmentShader: SHOCK_RING_FRAG,
    uniforms: {
      uCoreColor: { value: new THREE.Color(0.04, 0.03, 0.04) },
      uRimColor: { value: new THREE.Color(1.95, 1.55, 0.42) },
      uHotColor: { value: new THREE.Color(2.18, 1.92, 1.15) },
      uProgress: { value: 0 },
      uOpacity: { value: 0 },
      uTime: { value: 0 },
      uTicks: { value: 12 },
    },
    blending: THREE.NormalBlending,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    toneMapped: false,
  });
}

function makeClashStarMat(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    vertexShader: CLASH_STAR_VERT,
    fragmentShader: CLASH_STAR_FRAG,
    uniforms: {
      uCoreColor: { value: new THREE.Color(0.03, 0.02, 0.04) },
      uRimColor: { value: new THREE.Color(2.0, 1.6, 0.45) },
      uHotColor: { value: new THREE.Color(2.2, 1.98, 1.25) },
      uProgress: { value: 0 },
      uOpacity: { value: 0 },
    },
    blending: THREE.NormalBlending,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    toneMapped: false,
  });
}

// ============================================================================
// 3. Pool Slot Structures
// ============================================================================

interface SparkSlot {
  active: boolean;
  age: number;
  dur: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  drag: number;
  gravity: number;
  baseLen: number;
  baseRad: number;
  r: number;
  g: number;
  b: number;
  cr: number;
  cg: number;
  cb: number;
}

interface RingSlot {
  active: boolean;
  age: number;
  dur: number;
  startScale: number;
  endScale: number;
  spinSpeed: number;
  mesh: THREE.Mesh;
  mat: THREE.ShaderMaterial;
}

interface StarSlot {
  active: boolean;
  age: number;
  dur: number;
  startScale: number;
  endScale: number;
  spinSpeed: number;
  mesh: THREE.Mesh;
  mat: THREE.ShaderMaterial;
}

interface PopupSlot {
  active: boolean;
  age: number;
  dur: number;
  baseScale: number;
  startX: number;
  startY: number;
  startZ: number;
  vx: number;
  vy: number;
  vz: number;
  gravity: number;
  text: string;
  colorHex: number;
  sprite: THREE.Sprite;
  mat: THREE.SpriteMaterial;
  texture: THREE.Texture;
  canvas: HTMLCanvasElement | null;
  ctx: CanvasRenderingContext2D | null;
}

function createPopupTexture(): {
  texture: THREE.Texture;
  canvas: HTMLCanvasElement | null;
  ctx: CanvasRenderingContext2D | null;
} {
  if (typeof document !== 'undefined' && typeof document.createElement === 'function') {
    const canvas = document.createElement('canvas');
    canvas.width = POPUP_CANVAS_W;
    canvas.height = POPUP_CANVAS_H;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      const texture = new THREE.CanvasTexture(canvas);
      texture.minFilter = THREE.LinearFilter;
      texture.magFilter = THREE.LinearFilter;
      texture.generateMipmaps = false;
      texture.needsUpdate = true;
      return { texture, canvas, ctx };
    }
  }
  // Headless / Node.js fallback texture so tests exercise full Three.js sprite lifecycle cleanly
  const fallback = new THREE.DataTexture(
    new Uint8Array([255, 255, 255, 255, 255, 255, 255, 255, 255, 255, 255, 255, 255, 255, 255, 255]),
    2,
    2,
    THREE.RGBAFormat,
    THREE.UnsignedByteType,
  );
  fallback.minFilter = THREE.LinearFilter;
  fallback.magFilter = THREE.LinearFilter;
  fallback.generateMipmaps = false;
  fallback.needsUpdate = true;
  return { texture: fallback, canvas: null, ctx: null };
}

function paintPopupCanvas(slot: PopupSlot, text: string, colorHex: number): void {
  const ctx = slot.ctx;
  const canvas = slot.canvas;
  if (!ctx || !canvas) return;

  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);

  const r = (colorHex >> 16) & 255;
  const g = (colorHex >> 8) & 255;
  const b = colorHex & 255;

  const topR = Math.min(255, Math.round(r * 0.65 + 95));
  const topG = Math.min(255, Math.round(g * 0.65 + 95));
  const topB = Math.min(255, Math.round(b * 0.65 + 95));
  const botR = Math.max(24, Math.round(r * 0.62));
  const botG = Math.max(20, Math.round(g * 0.62));
  const botB = Math.max(28, Math.round(b * 0.62));

  // Scale font smoothly so longer callout strings never clip past canvas edges
  const len = text.length;
  const fontSize = len <= 6 ? 50 : len <= 10 ? 40 : len <= 14 ? 32 : 26;
  ctx.font = `900 ${fontSize}px sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';

  const cx = w * 0.5;
  const cy = h * 0.52;

  // Deep obsidian negative-space backing stroke so text pops cleanly over bright sky or dark domains
  ctx.save();
  ctx.shadowColor = 'rgba(6, 4, 12, 0.92)';
  ctx.shadowBlur = 8;
  ctx.shadowOffsetY = 3;
  ctx.lineWidth = Math.max(7, Math.round(fontSize * 0.24));
  ctx.strokeStyle = 'rgba(10, 8, 18, 0.96)';
  ctx.strokeText(text, cx, cy, w - 20);
  ctx.restore();

  // Stylized metallic-energy gradient fill
  const grad = ctx.createLinearGradient(0, cy - fontSize * 0.55, 0, cy + fontSize * 0.55);
  grad.addColorStop(0.0, `rgb(${topR}, ${topG}, ${topB})`);
  grad.addColorStop(0.52, `rgb(${r}, ${g}, ${b})`);
  grad.addColorStop(1.0, `rgb(${botR}, ${botG}, ${botB})`);
  ctx.fillStyle = grad;
  ctx.fillText(text, cx, cy, w - 20);

  // Subtle razor inner outline for crispness
  ctx.lineWidth = 1.4;
  ctx.strokeStyle = `rgba(${topR}, ${topG}, ${topB}, 0.55)`;
  ctx.strokeText(text, cx, cy, w - 20);

  slot.texture.needsUpdate = true;
}

// ============================================================================
// 4. CombatJuice Engine
// ============================================================================

export class CombatJuice {
  readonly group = new THREE.Group();
  readonly sparkMesh: THREE.Mesh;

  private readonly scene: THREE.Scene;
  private readonly ringGeo: THREE.BufferGeometry;
  private readonly starGeo: THREE.BufferGeometry;
  private readonly sparkInstGeo: THREE.InstancedBufferGeometry;
  private readonly sparkMat: THREE.ShaderMaterial;

  // Instanced spark attribute arrays (zero per-frame allocations)
  private readonly aPosAttr: THREE.InstancedBufferAttribute;
  private readonly aDirAttr: THREE.InstancedBufferAttribute;
  private readonly aScaleAttr: THREE.InstancedBufferAttribute;
  private readonly aColorAttr: THREE.InstancedBufferAttribute;
  private readonly aCoreAttr: THREE.InstancedBufferAttribute;
  private readonly aLifeAttr: THREE.InstancedBufferAttribute;

  private readonly sparks: SparkSlot[] = [];
  private readonly rings: RingSlot[] = [];
  private readonly stars: StarSlot[] = [];
  private readonly popups: PopupSlot[] = [];

  // 1. Micro Hit-Stop Manager state
  private hitStopRemainMs = 0;
  private hitStopCooldownMs = 0;

  // 3. Camera Micro-Punch & FOV Kick second-order spring state
  private camX = 0;
  private camY = 0;
  private camZ = 0;
  private camVx = 0;
  private camVy = 0;
  private camVz = 0;
  private camPitch = 0;
  private camYaw = 0;
  private camRoll = 0;
  private camVPitch = 0;
  private camVYaw = 0;
  private camVRoll = 0;
  private camFov = 0;
  private camVFov = 0;
  private readonly camOut: CameraPunchOffset = {
    x: 0,
    y: 0,
    z: 0,
    pitch: 0,
    yaw: 0,
    roll: 0,
    fov: 0,
  };

  // Deterministic lightweight LCG for spark scatter & popup drift (reproducible, zero GC)
  private rngState = 0x51a7c3d9;
  private elapsed = 0;
  private disposed = false;
  private readonly tmpCol = new THREE.Color();
  private readonly tmpCore = new THREE.Color();

  constructor(scene: THREE.Scene) {
    this.scene = scene;
    this.group.name = 'combatJuiceRoot';
    this.group.frustumCulled = false;

    // Build shared sculpted geometries (strictly zero BoxGeometry)
    const baseNeedle = buildSparkNeedleGeo();
    this.sparkInstGeo = new THREE.InstancedBufferGeometry();
    this.sparkInstGeo.index = baseNeedle.index;
    this.sparkInstGeo.attributes.position = baseNeedle.attributes.position;
    this.sparkInstGeo.attributes.aTip = baseNeedle.attributes.aTip;
    this.sparkInstGeo.attributes.aEdge = baseNeedle.attributes.aEdge;
    this.sparkInstGeo.instanceCount = SPARK_NEEDLE_POOL;

    this.aPosAttr = new THREE.InstancedBufferAttribute(new Float32Array(SPARK_NEEDLE_POOL * 3), 3);
    this.aDirAttr = new THREE.InstancedBufferAttribute(new Float32Array(SPARK_NEEDLE_POOL * 3), 3);
    this.aScaleAttr = new THREE.InstancedBufferAttribute(new Float32Array(SPARK_NEEDLE_POOL * 2), 2);
    this.aColorAttr = new THREE.InstancedBufferAttribute(new Float32Array(SPARK_NEEDLE_POOL * 3), 3);
    this.aCoreAttr = new THREE.InstancedBufferAttribute(new Float32Array(SPARK_NEEDLE_POOL * 3), 3);
    this.aLifeAttr = new THREE.InstancedBufferAttribute(new Float32Array(SPARK_NEEDLE_POOL * 2), 2);

    this.aPosAttr.setUsage(THREE.DynamicDrawUsage);
    this.aDirAttr.setUsage(THREE.DynamicDrawUsage);
    this.aScaleAttr.setUsage(THREE.DynamicDrawUsage);
    this.aColorAttr.setUsage(THREE.DynamicDrawUsage);
    this.aCoreAttr.setUsage(THREE.DynamicDrawUsage);
    this.aLifeAttr.setUsage(THREE.DynamicDrawUsage);

    this.sparkInstGeo.setAttribute('aPos', this.aPosAttr);
    this.sparkInstGeo.setAttribute('aDir', this.aDirAttr);
    this.sparkInstGeo.setAttribute('aScale', this.aScaleAttr);
    this.sparkInstGeo.setAttribute('aColor', this.aColorAttr);
    this.sparkInstGeo.setAttribute('aCoreColor', this.aCoreAttr);
    this.sparkInstGeo.setAttribute('aLife', this.aLifeAttr);

    // Initialize direction buffer to safe unit vector so inactive instances never normalize(0)
    const dirArr = this.aDirAttr.array as Float32Array;
    for (let i = 0; i < SPARK_NEEDLE_POOL; i++) {
      dirArr[i * 3 + 1] = 1;
      this.sparks.push({
        active: false,
        age: 0,
        dur: 0.25,
        x: 0,
        y: 0,
        z: 0,
        vx: 0,
        vy: 1,
        vz: 0,
        drag: 5,
        gravity: 9,
        baseLen: 0.4,
        baseRad: 0.25,
        r: 1.8,
        g: 1.5,
        b: 0.5,
        cr: 0.05,
        cg: 0.04,
        cb: 0.05,
      });
    }

    this.sparkMat = new THREE.ShaderMaterial({
      vertexShader: SPARK_NEEDLE_VERT,
      fragmentShader: SPARK_NEEDLE_FRAG,
      blending: THREE.NormalBlending,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      toneMapped: false,
    });

    this.sparkMesh = new THREE.Mesh(this.sparkInstGeo, this.sparkMat);
    this.sparkMesh.name = 'combatJuiceSparks';
    this.sparkMesh.frustumCulled = false;
    this.sparkMesh.renderOrder = 11;
    this.group.add(this.sparkMesh);

    this.ringGeo = buildShockRingGeo(40);
    this.starGeo = buildClashStarGeo();

    for (let i = 0; i < SHOCK_RING_POOL; i++) {
      const mat = makeShockRingMat();
      const mesh = new THREE.Mesh(this.ringGeo, mat);
      mesh.visible = false;
      mesh.frustumCulled = false;
      mesh.renderOrder = 10;
      this.group.add(mesh);
      this.rings.push({
        active: false,
        age: 0,
        dur: 0.28,
        startScale: 0.2,
        endScale: 2.0,
        spinSpeed: 3.2,
        mesh,
        mat,
      });
    }

    for (let i = 0; i < CLASH_STAR_POOL; i++) {
      const mat = makeClashStarMat();
      const mesh = new THREE.Mesh(this.starGeo, mat);
      mesh.visible = false;
      mesh.frustumCulled = false;
      mesh.renderOrder = 12;
      this.group.add(mesh);
      this.stars.push({
        active: false,
        age: 0,
        dur: 0.24,
        startScale: 0.14,
        endScale: 1.25,
        spinSpeed: 4.5,
        mesh,
        mat,
      });
    }

    for (let i = 0; i < POPUP_POOL; i++) {
      const { texture, canvas, ctx } = createPopupTexture();
      const mat = new THREE.SpriteMaterial({
        map: texture,
        transparent: true,
        opacity: 0,
        depthTest: false,
        depthWrite: false,
        blending: THREE.NormalBlending,
        toneMapped: false,
      });
      // Keep sprite tint clamped safely below HDR bloom washout
      mat.color.setRGB(1.35, 1.35, 1.35);
      const sprite = new THREE.Sprite(mat);
      sprite.visible = false;
      sprite.frustumCulled = false;
      sprite.renderOrder = 14;
      this.group.add(sprite);
      this.popups.push({
        active: false,
        age: 0,
        dur: 0.82,
        baseScale: 1,
        startX: 0,
        startY: 0,
        startZ: 0,
        vx: 0,
        vy: 1.5,
        vz: 0,
        gravity: 2.1,
        text: '',
        colorHex: 0xffffff,
        sprite,
        mat,
        texture,
        canvas,
        ctx,
      });
    }

    this.scene.add(this.group);
  }

  private rand(): number {
    this.rngState = (Math.imul(this.rngState, 1664525) + 1013904223) >>> 0;
    return this.rngState / 4294967296;
  }

  // ==========================================================================
  // 1. Micro Hit-Stop Manager
  // ==========================================================================

  /**
   * Triggers a crisp 24–58ms hit-stop freeze window with an anti-stutter cooldown guard
   * so rapid multihits never lock or stutter the simulation.
   * Returns `true` if the hit-stop was accepted, `false` if suppressed by cooldown/active/invalid input.
   */
  triggerHitStop(ms: number): boolean {
    if (this.disposed || !Number.isFinite(ms) || ms <= 0) return false;
    if (this.hitStopRemainMs > 0 || this.hitStopCooldownMs > 0) return false;
    this.hitStopRemainMs = clamp(ms, HITSTOP_MIN_MS, HITSTOP_MAX_MS);
    this.hitStopCooldownMs = HITSTOP_COOLDOWN_MS;
    return true;
  }

  /**
   * Advances hit-stop / cooldown timers by wall-frame `dt` (seconds) and returns the
   * scaled simulation `dt` (`0` during active freeze frames, seamlessly resuming on exit).
   */
  scaleDt(dt: number): number {
    if (!Number.isFinite(dt) || dt <= 0) return 0;
    if (this.disposed) return dt;

    const rawMs = dt * 1000;
    if (this.hitStopRemainMs > 0) {
      const frozenMs = Math.min(rawMs, this.hitStopRemainMs);
      this.hitStopRemainMs -= frozenMs;
      if (this.hitStopRemainMs <= 1e-6) this.hitStopRemainMs = 0;
      const unfrozenMs = rawMs - frozenMs;
      if (unfrozenMs > 0 && this.hitStopCooldownMs > 0) {
        this.hitStopCooldownMs = Math.max(0, this.hitStopCooldownMs - unfrozenMs);
      }
      return unfrozenMs * 0.001;
    }

    if (this.hitStopCooldownMs > 0) {
      this.hitStopCooldownMs = Math.max(0, this.hitStopCooldownMs - rawMs);
    }
    return dt;
  }

  get hitStopActive(): boolean {
    return this.hitStopRemainMs > 0;
  }

  get hitStopRemainingMs(): number {
    return this.hitStopRemainMs;
  }

  get hitStopCooldownRemainingMs(): number {
    return this.hitStopCooldownMs;
  }

  // ==========================================================================
  // 2. 3D Parry Clash & Crit Spark Bursts
  // ==========================================================================

  private acquireSpark(): number {
    let oldestIdx = 0;
    let oldestAge = -1;
    for (let i = 0; i < this.sparks.length; i++) {
      const s = this.sparks[i];
      if (!s.active) return i;
      if (s.age > oldestAge) {
        oldestAge = s.age;
        oldestIdx = i;
      }
    }
    return oldestIdx;
  }

  private acquireRing(): RingSlot {
    let oldest = this.rings[0];
    for (let i = 0; i < this.rings.length; i++) {
      const r = this.rings[i];
      if (!r.active) return r;
      if (r.age > oldest.age) oldest = r;
    }
    return oldest;
  }

  private acquireStar(): StarSlot {
    let oldest = this.stars[0];
    for (let i = 0; i < this.stars.length; i++) {
      const s = this.stars[i];
      if (!s.active) return s;
      if (s.age > oldest.age) oldest = s;
    }
    return oldest;
  }

  private emitShockRing(
    x: number,
    y: number,
    z: number,
    colHex: number,
    startScale: number,
    endScale: number,
    dur: number,
    rotX: number,
    rotY: number,
    rotZ: number,
    ticks: number,
    hdrGain: number,
  ): void {
    const slot = this.acquireRing();
    slot.active = true;
    slot.age = 0;
    slot.dur = dur;
    slot.startScale = startScale;
    slot.endScale = endScale;
    slot.spinSpeed = 2.6 + this.rand() * 2.4;

    slot.mesh.position.set(x, y, z);
    slot.mesh.rotation.set(rotX, rotY, rotZ);
    slot.mesh.scale.setScalar(startScale);
    slot.mesh.visible = true;

    this.tmpCol.setHex(colHex & 0xffffff);
    const u = slot.mat.uniforms;
    setDarkCore(u.uCoreColor.value as THREE.Color, this.tmpCol, 0.085);
    setClampedRGB(
      u.uRimColor.value as THREE.Color,
      this.tmpCol.r * hdrGain,
      this.tmpCol.g * hdrGain,
      this.tmpCol.b * hdrGain,
    );
    setClampedRGB(
      u.uHotColor.value as THREE.Color,
      1.12 + this.tmpCol.r * 1.05,
      1.05 + this.tmpCol.g * 1.02,
      0.88 + this.tmpCol.b * 0.96,
    );
    u.uProgress.value = 0;
    u.uOpacity.value = 1;
    u.uTime.value = this.elapsed;
    u.uTicks.value = ticks;
  }

  private emitClashStar(
    x: number,
    y: number,
    z: number,
    colHex: number,
    startScale: number,
    endScale: number,
    dur: number,
    hdrGain: number,
  ): void {
    const slot = this.acquireStar();
    slot.active = true;
    slot.age = 0;
    slot.dur = dur;
    slot.startScale = startScale;
    slot.endScale = endScale;
    slot.spinSpeed = (this.rand() > 0.5 ? 1 : -1) * (3.2 + this.rand() * 2.2);

    slot.mesh.position.set(x, y, z);
    slot.mesh.rotation.set(
      (this.rand() - 0.5) * 0.65,
      this.rand() * Math.PI * 2,
      (this.rand() - 0.5) * 0.85,
    );
    slot.mesh.scale.setScalar(startScale);
    slot.mesh.visible = true;

    this.tmpCol.setHex(colHex & 0xffffff);
    const u = slot.mat.uniforms;
    setDarkCore(u.uCoreColor.value as THREE.Color, this.tmpCol, 0.08);
    setClampedRGB(
      u.uRimColor.value as THREE.Color,
      this.tmpCol.r * hdrGain,
      this.tmpCol.g * hdrGain,
      this.tmpCol.b * hdrGain,
    );
    setClampedRGB(
      u.uHotColor.value as THREE.Color,
      1.18 + this.tmpCol.r * 1.0,
      1.12 + this.tmpCol.g * 0.98,
      0.95 + this.tmpCol.b * 0.95,
    );
    u.uProgress.value = 0;
    u.uOpacity.value = 1;
  }

  private emitSparkNeedles(
    x: number,
    y: number,
    z: number,
    colHex: number,
    count: number,
    speedMin: number,
    speedMax: number,
    durMin: number,
    durMax: number,
    lenScale: number,
    radScale: number,
    hdrGain: number,
    upBias: number,
  ): void {
    this.tmpCol.setHex(colHex & 0xffffff);
    setDarkCore(this.tmpCore, this.tmpCol, 0.09);

    const rr = clamp(this.tmpCol.r * hdrGain, 0, COMBAT_JUICE_MAX_HDR);
    const rg = clamp(this.tmpCol.g * hdrGain, 0, COMBAT_JUICE_MAX_HDR);
    const rb = clamp(this.tmpCol.b * hdrGain, 0, COMBAT_JUICE_MAX_HDR);

    for (let i = 0; i < count; i++) {
      const idx = this.acquireSpark();
      const s = this.sparks[idx];

      // Golden-angle azimuth + jittered elevation so needles fan cleanly without clumping
      const az = (i / count) * Math.PI * 2 + (this.rand() - 0.5) * 0.42;
      const el = (this.rand() - 0.35 + upBias) * 1.35;
      const ce = Math.cos(el);
      const speed = lerp(speedMin, speedMax, this.rand());

      s.active = true;
      s.age = 0;
      s.dur = lerp(durMin, durMax, this.rand());
      s.x = x + Math.cos(az) * ce * 0.08;
      s.y = y + Math.sin(el) * 0.08;
      s.z = z + Math.sin(az) * ce * 0.08;
      s.vx = Math.cos(az) * ce * speed;
      s.vy = Math.sin(el) * speed + upBias * 2.2;
      s.vz = Math.sin(az) * ce * speed;
      s.drag = 4.2 + this.rand() * 2.4;
      s.gravity = 7.5 + this.rand() * 4.5;
      s.baseLen = lenScale * (0.78 + this.rand() * 0.58);
      s.baseRad = radScale * (0.82 + this.rand() * 0.38);

      // Subtle per-spark tonal variation while strictly clamped <= 2.2
      const vGain = 0.88 + this.rand() * 0.24;
      s.r = clamp(rr * vGain, 0, COMBAT_JUICE_MAX_HDR);
      s.g = clamp(rg * vGain, 0, COMBAT_JUICE_MAX_HDR);
      s.b = clamp(rb * vGain, 0, COMBAT_JUICE_MAX_HDR);
      s.cr = this.tmpCore.r;
      s.cg = this.tmpCore.g;
      s.cb = this.tmpCore.b;

      this.writeSparkInstance(idx, s, 0, 1);
    }
    this.markSparkBuffersDirty();
  }

  private writeSparkInstance(idx: number, s: SparkSlot, prog: number, alpha: number): void {
    const pArr = this.aPosAttr.array as Float32Array;
    const dArr = this.aDirAttr.array as Float32Array;
    const sArr = this.aScaleAttr.array as Float32Array;
    const cArr = this.aColorAttr.array as Float32Array;
    const kArr = this.aCoreAttr.array as Float32Array;
    const lArr = this.aLifeAttr.array as Float32Array;

    const i3 = idx * 3;
    const i2 = idx * 2;
    pArr[i3] = s.x;
    pArr[i3 + 1] = s.y;
    pArr[i3 + 2] = s.z;

    const speed = Math.hypot(s.vx, s.vy, s.vz);
    if (speed > 1e-5) {
      const inv = 1 / speed;
      dArr[i3] = s.vx * inv;
      dArr[i3 + 1] = s.vy * inv;
      dArr[i3 + 2] = s.vz * inv;
    } else {
      dArr[i3] = 0;
      dArr[i3 + 1] = 1;
      dArr[i3 + 2] = 0;
    }

    const stretch = 0.65 + clamp(speed * 0.14, 0, 1.45);
    const taper = 1 - prog * 0.52;
    sArr[i2] = s.baseLen * stretch * taper;
    sArr[i2 + 1] = s.baseRad * (1 - prog * 0.35);

    cArr[i3] = s.r;
    cArr[i3 + 1] = s.g;
    cArr[i3 + 2] = s.b;

    kArr[i3] = s.cr;
    kArr[i3 + 1] = s.cg;
    kArr[i3 + 2] = s.cb;

    lArr[i2] = prog;
    lArr[i2 + 1] = alpha;
  }

  private markSparkBuffersDirty(): void {
    this.aPosAttr.needsUpdate = true;
    this.aDirAttr.needsUpdate = true;
    this.aScaleAttr.needsUpdate = true;
    this.aColorAttr.needsUpdate = true;
    this.aCoreAttr.needsUpdate = true;
    this.aLifeAttr.needsUpdate = true;
  }

  /**
   * Spawns a high-impact 3D parry clash burst at `(x, y, z)`:
   * twin intersecting dark-core HDR shock-rings + bold 3D radial clash star + 18 faceted spark needles.
   */
  spawnParryClash(x: number, y: number, z: number, col = 0xffd252): void {
    if (this.disposed || !Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z)) return;
    const tilt = 0.32 + this.rand() * 0.35;
    const yaw = this.rand() * Math.PI * 2;
    // Primary impact plane shock-ring + orthogonal secondary ring
    this.emitShockRing(x, y, z, col, 0.22, 2.25, 0.32, Math.PI * 0.5 - tilt, yaw, 0, 12, 2.05);
    this.emitShockRing(x, y, z, col, 0.16, 1.68, 0.26, tilt, yaw + Math.PI * 0.5, 0.4, 8, 1.92);
    // Crisp 3D radial clash star detonation
    this.emitClashStar(x, y, z, col, 0.16, 1.48, 0.26, 2.12);
    // 18 faceted velocity-stretched spark needles
    this.emitSparkNeedles(x, y, z, col, 18, 5.2, 11.8, 0.22, 0.42, 0.58, 0.46, 2.08, 0.18);
  }

  /**
   * Spawns a razor-crisp 3D critical-hit burst at `(x, y, z)`:
   * dark-core HDR shock-ring + 3D radial clash star + 12 high-velocity faceted spark needles.
   */
  spawnCritBurst(x: number, y: number, z: number, col = 0xff5a36): void {
    if (this.disposed || !Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z)) return;
    const tilt = 0.24 + this.rand() * 0.55;
    const yaw = this.rand() * Math.PI * 2;
    this.emitShockRing(x, y, z, col, 0.15, 1.56, 0.24, Math.PI * 0.5 - tilt, yaw, 0, 8, 2.02);
    this.emitClashStar(x, y, z, col, 0.12, 1.08, 0.21, 2.08);
    this.emitSparkNeedles(x, y, z, col, 12, 4.4, 9.8, 0.18, 0.34, 0.46, 0.40, 2.04, 0.28);
  }

  // ==========================================================================
  // 3. Camera Micro-Punch & FOV Kick
  // ==========================================================================

  /**
   * Applies a damped-spring camera recoil impulse + subtle FOV zoom-punch.
   * - `strength`: recoil magnitude (clamped 0..1.5)
   * - `dirX`, `dirY`: directional bias in [-1, 1]
   * - `fovKick`: FOV pulse in degrees (positive = wide punch, negative = tight zoom; clamped -8..12)
   */
  triggerCamPunch(strength: number, dirX = 0, dirY = 0, fovKick = 0): void {
    if (this.disposed) return;
    const s = Number.isFinite(strength) ? clamp(strength, 0, 1.5) : 0;
    const dx = Number.isFinite(dirX) ? clamp(dirX, -1, 1) : 0;
    const dy = Number.isFinite(dirY) ? clamp(dirY, -1, 1) : 0;
    const fk = Number.isFinite(fovKick) ? clamp(fovKick, CAM_MIN_FOV, CAM_MAX_FOV) : 0;

    if (s > 0) {
      const signRoll = dx !== 0 ? Math.sign(dx) : (this.rand() > 0.5 ? 1 : -1);
      // Immediate micro-snap + spring velocity impulse for instant frame-1 tactile feedback
      this.camX = clamp(this.camX + dx * s * 0.045, -CAM_MAX_OFFSET, CAM_MAX_OFFSET);
      this.camY = clamp(this.camY + dy * s * 0.045, -CAM_MAX_OFFSET, CAM_MAX_OFFSET);
      this.camZ = clamp(this.camZ + s * 0.055, -CAM_MAX_OFFSET, CAM_MAX_OFFSET);

      this.camVx += dx * s * 1.45;
      this.camVy += dy * s * 1.35;
      this.camVz += s * 1.75;

      this.camPitch = clamp(this.camPitch + (dy * 0.65 + 0.35) * s * 0.018, -CAM_MAX_ROT, CAM_MAX_ROT);
      this.camYaw = clamp(this.camYaw - dx * s * 0.016, -CAM_MAX_ROT, CAM_MAX_ROT);
      this.camRoll = clamp(this.camRoll + signRoll * s * 0.014, -CAM_MAX_ROLL, CAM_MAX_ROLL);

      this.camVPitch += (dy * 0.65 + 0.35) * s * 0.48;
      this.camVYaw -= dx * s * 0.42;
      this.camVRoll += signRoll * s * 0.38;
    }

    if (fk !== 0) {
      this.camFov = clamp(this.camFov + fk * 0.42, CAM_MIN_FOV, CAM_MAX_FOV);
      this.camVFov += fk * 9.5;
    }
  }

  /**
   * Advances the damped-spring camera punch + FOV kick by `dt` seconds and returns
   * the current camera offset (`{ x, y, z, pitch, yaw, roll, fov }`) with zero allocations.
   */
  sampleCameraOffset(dt: number): CameraPunchOffset {
    const out = this.camOut;
    if (this.disposed) {
      out.x = out.y = out.z = out.pitch = out.yaw = out.roll = out.fov = 0;
      return out;
    }

    const total = Number.isFinite(dt) && dt > 0 ? Math.min(dt, 0.1) : 0;
    if (total > 0) {
      const steps = Math.max(1, Math.ceil(total / CAM_SUBSTEP));
      const h = total / steps;

      for (let i = 0; i < steps; i++) {
        // Translational spring-damper
        const ax = -CAM_POS_STIFFNESS * this.camX - CAM_POS_DAMPING * this.camVx;
        const ay = -CAM_POS_STIFFNESS * this.camY - CAM_POS_DAMPING * this.camVy;
        const az = -CAM_POS_STIFFNESS * this.camZ - CAM_POS_DAMPING * this.camVz;
        this.camVx += ax * h;
        this.camVy += ay * h;
        this.camVz += az * h;
        this.camX = clamp(this.camX + this.camVx * h, -CAM_MAX_OFFSET, CAM_MAX_OFFSET);
        this.camY = clamp(this.camY + this.camVy * h, -CAM_MAX_OFFSET, CAM_MAX_OFFSET);
        this.camZ = clamp(this.camZ + this.camVz * h, -CAM_MAX_OFFSET, CAM_MAX_OFFSET);

        // Rotational spring-damper
        const ap = -CAM_ROT_STIFFNESS * this.camPitch - CAM_ROT_DAMPING * this.camVPitch;
        const aw = -CAM_ROT_STIFFNESS * this.camYaw - CAM_ROT_DAMPING * this.camVYaw;
        const ar = -CAM_ROT_STIFFNESS * this.camRoll - CAM_ROT_DAMPING * this.camVRoll;
        this.camVPitch += ap * h;
        this.camVYaw += aw * h;
        this.camVRoll += ar * h;
        this.camPitch = clamp(this.camPitch + this.camVPitch * h, -CAM_MAX_ROT, CAM_MAX_ROT);
        this.camYaw = clamp(this.camYaw + this.camVYaw * h, -CAM_MAX_ROT, CAM_MAX_ROT);
        this.camRoll = clamp(this.camRoll + this.camVRoll * h, -CAM_MAX_ROLL, CAM_MAX_ROLL);

        // FOV spring-damper
        const af = -CAM_FOV_STIFFNESS * this.camFov - CAM_FOV_DAMPING * this.camVFov;
        this.camVFov += af * h;
        this.camFov = clamp(this.camFov + this.camVFov * h, CAM_MIN_FOV, CAM_MAX_FOV);
      }

      // Snap cleanly to zero once settled below perceptual epsilon
      if (
        Math.abs(this.camX) < CAM_EPS && Math.abs(this.camVx) < CAM_EPS &&
        Math.abs(this.camY) < CAM_EPS && Math.abs(this.camVy) < CAM_EPS &&
        Math.abs(this.camZ) < CAM_EPS && Math.abs(this.camVz) < CAM_EPS
      ) {
        this.camX = this.camY = this.camZ = 0;
        this.camVx = this.camVy = this.camVz = 0;
      }
      if (
        Math.abs(this.camPitch) < CAM_EPS && Math.abs(this.camVPitch) < CAM_EPS &&
        Math.abs(this.camYaw) < CAM_EPS && Math.abs(this.camVYaw) < CAM_EPS &&
        Math.abs(this.camRoll) < CAM_EPS && Math.abs(this.camVRoll) < CAM_EPS
      ) {
        this.camPitch = this.camYaw = this.camRoll = 0;
        this.camVPitch = this.camVYaw = this.camVRoll = 0;
      }
      if (Math.abs(this.camFov) < CAM_EPS && Math.abs(this.camVFov) < CAM_EPS) {
        this.camFov = 0;
        this.camVFov = 0;
      }
    }

    out.x = this.camX;
    out.y = this.camY;
    out.z = this.camZ;
    out.pitch = this.camPitch;
    out.yaw = this.camYaw;
    out.roll = this.camRoll;
    out.fov = this.camFov;
    return out;
  }

  // ==========================================================================
  // 4. 3D World-Space Stylized Combat Callout Pool
  // ==========================================================================

  private acquirePopup(): PopupSlot {
    let oldest = this.popups[0];
    for (let i = 0; i < this.popups.length; i++) {
      const p = this.popups[i];
      if (!p.active) return p;
      if (p.age > oldest.age) oldest = p;
    }
    return oldest;
  }

  /**
   * Spawns a pooled billboarded 3D world-space combat callout sprite at `(x, y, z)`.
   * All display text is supplied by the caller (zero hardcoded screen strings here).
   */
  spawnPopup(
    x: number,
    y: number,
    z: number,
    text: string,
    color = 0xffe066,
    scale = 1,
  ): boolean {
    if (this.disposed || !Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z)) {
      return false;
    }
    const trimmed = typeof text === 'string' ? text.trim() : '';
    if (!trimmed) return false;

    const slot = this.acquirePopup();
    const safeScale = Number.isFinite(scale) ? clamp(scale, 0.25, 3.0) : 1;
    const safeColor = Number.isFinite(color) ? (color & 0xffffff) : 0xffe066;

    slot.active = true;
    slot.age = 0;
    slot.dur = 0.78 + Math.min(0.24, (safeScale - 1) * 0.14);
    slot.baseScale = safeScale;
    slot.startX = x + (this.rand() - 0.5) * 0.34;
    slot.startY = y + 0.16;
    slot.startZ = z + (this.rand() - 0.5) * 0.34;

    const driftAng = this.rand() * Math.PI * 2;
    const driftSpeed = 0.45 + this.rand() * 0.45;
    slot.vx = Math.cos(driftAng) * driftSpeed;
    slot.vy = 1.65 + this.rand() * 0.38;
    slot.vz = Math.sin(driftAng) * driftSpeed;
    slot.gravity = 1.95;

    if (slot.text !== trimmed || slot.colorHex !== safeColor) {
      slot.text = trimmed;
      slot.colorHex = safeColor;
      paintPopupCanvas(slot, trimmed, safeColor);
    }

    // Subtle clamped tint for headless/fallback readability without HDR washout
    this.tmpCol.setHex(safeColor);
    if (slot.ctx) {
      slot.mat.color.setRGB(1.32, 1.32, 1.32);
    } else {
      setClampedRGB(slot.mat.color, 0.45 + this.tmpCol.r * 1.1, 0.45 + this.tmpCol.g * 1.1, 0.45 + this.tmpCol.b * 1.1, 1.7);
    }

    slot.mat.opacity = 1;
    slot.sprite.position.set(slot.startX, slot.startY, slot.startZ);
    const initPop = 0.36 * safeScale;
    slot.sprite.scale.set(POPUP_WORLD_W * initPop, POPUP_WORLD_H * initPop, 1);
    slot.sprite.visible = true;
    return true;
  }

  // ==========================================================================
  // 5. Frame Update, Telemetry & Disposal
  // ==========================================================================

  update(dt: number): void {
    if (this.disposed) return;
    const step = Number.isFinite(dt) && dt > 0 ? Math.min(dt, 0.1) : 0;
    this.elapsed += step;

    // 1) Advance instanced faceted spark needles
    let sparksDirty = false;
    const lifeArr = this.aLifeAttr.array as Float32Array;
    for (let i = 0; i < this.sparks.length; i++) {
      const s = this.sparks[i];
      if (!s.active) continue;
      sparksDirty = true;
      s.age += step;
      if (s.age >= s.dur) {
        s.active = false;
        lifeArr[i * 2] = 1;
        lifeArr[i * 2 + 1] = 0;
        continue;
      }

      const damp = Math.exp(-s.drag * step);
      s.vx *= damp;
      s.vy = s.vy * damp - s.gravity * step;
      s.vz *= damp;
      s.x += s.vx * step;
      s.y += s.vy * step;
      s.z += s.vz * step;

      const u = clamp(s.age / s.dur, 0, 1);
      const alpha = u < 0.08 ? u / 0.08 : Math.pow(1 - (u - 0.08) / 0.92, 1.55);
      this.writeSparkInstance(i, s, u, alpha * 0.95);
    }
    if (sparksDirty) this.markSparkBuffersDirty();

    // 2) Advance dark-core HDR shock-rings
    for (let i = 0; i < this.rings.length; i++) {
      const r = this.rings[i];
      if (!r.active) continue;
      r.age += step;
      if (r.age >= r.dur) {
        r.active = false;
        r.mesh.visible = false;
        r.mat.uniforms.uOpacity.value = 0;
        continue;
      }
      const u = clamp(r.age / r.dur, 0, 1);
      const ease = 1 - Math.exp(-u * 7.2);
      r.mesh.scale.setScalar(lerp(r.startScale, r.endScale, ease));
      r.mesh.rotation.y += r.spinSpeed * step;
      const fade = Math.pow(1 - u, 1.45);
      r.mat.uniforms.uProgress.value = u;
      r.mat.uniforms.uOpacity.value = fade * 0.95;
      r.mat.uniforms.uTime.value = this.elapsed;
    }

    // 3) Advance 3D radial clash stars
    for (let i = 0; i < this.stars.length; i++) {
      const st = this.stars[i];
      if (!st.active) continue;
      st.age += step;
      if (st.age >= st.dur) {
        st.active = false;
        st.mesh.visible = false;
        st.mat.uniforms.uOpacity.value = 0;
        continue;
      }
      const u = clamp(st.age / st.dur, 0, 1);
      const pop = u < 0.24 ? easeOutBack(u / 0.24) : lerp(1.06, 0.88, (u - 0.24) / 0.76);
      st.mesh.scale.setScalar(lerp(st.startScale, st.endScale, clamp(pop, 0, 1.25)));
      st.mesh.rotation.z += st.spinSpeed * step;
      const fade = u < 0.1 ? u / 0.1 : Math.pow(1 - (u - 0.1) / 0.9, 1.5);
      st.mat.uniforms.uProgress.value = u;
      st.mat.uniforms.uOpacity.value = fade * 0.96;
    }

    // 4) Advance pooled billboarded world-space combat callout popups
    for (let i = 0; i < this.popups.length; i++) {
      const p = this.popups[i];
      if (!p.active) continue;
      p.age += step;
      if (p.age >= p.dur) {
        p.active = false;
        p.sprite.visible = false;
        p.mat.opacity = 0;
        continue;
      }
      const t = p.age;
      const u = clamp(t / p.dur, 0, 1);

      // Gentle upward arc that eases to a weightless float near apex
      const horizEase = 1 - Math.exp(-t * 3.4);
      const px = p.startX + p.vx * (horizEase / 3.4);
      const pz = p.startZ + p.vz * (horizEase / 3.4);
      const apexT = Math.min(t, p.vy / p.gravity);
      const py = p.startY + p.vy * apexT - 0.5 * p.gravity * apexT * apexT + Math.max(0, t - apexT) * 0.22;
      p.sprite.position.set(px, py, pz);

      // Spring-pop scale: fast overshoot (0..0.16), settle (0.16..0.34), readable hold, gentle shrink-out
      let popScale: number;
      if (u < 0.16) {
        popScale = lerp(0.36, 1.26, easeOutBack(u / 0.16));
      } else if (u < 0.34) {
        popScale = lerp(1.26, 1.0, (u - 0.16) / 0.18);
      } else if (u < 0.76) {
        popScale = lerp(1.0, 0.96, (u - 0.34) / 0.42);
      } else {
        popScale = lerp(0.96, 0.76, (u - 0.76) / 0.24);
      }
      const sc = p.baseScale * popScale;
      p.sprite.scale.set(POPUP_WORLD_W * sc, POPUP_WORLD_H * sc, 1);

      // Crisp pop-in + clean readability + smooth tail fade
      const fade = u < 0.06 ? u / 0.06 : u < 0.64 ? 1 : Math.pow(1 - (u - 0.64) / 0.36, 1.4);
      p.mat.opacity = clamp(fade, 0, 1);
    }
  }

  activeSparkCount(): number {
    let n = 0;
    for (let i = 0; i < this.sparks.length; i++) if (this.sparks[i].active) n++;
    return n;
  }

  activeBurstCount(): number {
    let n = 0;
    for (let i = 0; i < this.rings.length; i++) if (this.rings[i].active) n++;
    for (let i = 0; i < this.stars.length; i++) if (this.stars[i].active) n++;
    return n;
  }

  activePopupCount(): number {
    let n = 0;
    for (let i = 0; i < this.popups.length; i++) if (this.popups[i].active) n++;
    return n;
  }

  activeCount(): number {
    return this.activeSparkCount() + this.activeBurstCount() + this.activePopupCount();
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.hitStopRemainMs = 0;
    this.hitStopCooldownMs = 0;
    this.camX = this.camY = this.camZ = 0;
    this.camVx = this.camVy = this.camVz = 0;
    this.camPitch = this.camYaw = this.camRoll = 0;
    this.camVPitch = this.camVYaw = this.camVRoll = 0;
    this.camFov = this.camVFov = 0;

    this.group.visible = false;
    this.scene.remove(this.group);

    this.sparkInstGeo.dispose();
    this.sparkMat.dispose();
    this.ringGeo.dispose();
    this.starGeo.dispose();

    for (let i = 0; i < this.sparks.length; i++) {
      this.sparks[i].active = false;
    }
    for (let i = 0; i < this.rings.length; i++) {
      this.rings[i].active = false;
      this.rings[i].mat.dispose();
    }
    for (let i = 0; i < this.stars.length; i++) {
      this.stars[i].active = false;
      this.stars[i].mat.dispose();
    }
    for (let i = 0; i < this.popups.length; i++) {
      const p = this.popups[i];
      p.active = false;
      p.sprite.visible = false;
      p.mat.dispose();
      p.texture.dispose();
      p.ctx = null;
      p.canvas = null;
    }
  }
}
