// Sculpted 3D Dynamic Biome Weather Phenomena & Waystone Leyline Sky-Ribbons (`WeatherView`):
// Renders three pooled, zero-allocation atmospheric 3D layers with strictly NormalBlending
// custom GLSL shaders and clamped HDR <= 1.8 RGB:
//  1. Forked 3D Sky-to-Ground Lightning Bolts (`LIGHTNING_POOL_SIZE = 4`):
//     - 4 pre-built jagged multi-branch 5-sided swept tube silhouettes (15-segment main trunk +
//       4 primary forks + 2 secondary sub-forks spanning y = 0..78).
//     - Layered dark-indigo Fresnel aura sheath + blazing cyan/violet inner plasma spine +
//       expanding horizontal ground scorch-ring shockwave flare.
//     - Staccato double-flash envelope (0.62s) with brief capped screen flash (<= 0.28).
//  2. Instanced Directional Squall Streaks (`SQUALL_INSTANCE_COUNT = 260`, 1 draw call):
//     - Sculpted faceted 4-sided octahedral crystal/needle geometry oriented along live 3D wind
//       velocity inside a seamless 42x24x42 camera-relative wrapping volume with camera clearance.
//  3. Distant Waystone Leyline Sky-Ribbons (`LEYLINE_POOL_SIZE = 8`):
//     - Towering 125-block navigation spires with counter-twisting twin helical ribbons,
//       slender 6-sided sky-thread filament, and 3 ascending beveled halo rings per anchor.
import * as THREE from 'three';
import { clamp, hash01, lerp, smoothstep } from '../core/noise';
import {
  createWeatherState,
  parseWeatherOverride,
  sampleWeatherState,
  type WeatherKind,
  type WeatherOverride,
  type WeatherState,
} from '../data/weather';

export const WEATHER_MAX_HDR = 1.8;
export const SQUALL_INSTANCE_COUNT = 260;
export const LIGHTNING_POOL_SIZE = 4;
export const LEYLINE_POOL_SIZE = 8;

export interface WaystoneAnchor {
  x: number;
  y: number;
  z: number;
  kind: 'hearth' | 'waystone' | 'astral';
}

type RGB = readonly [number, number, number];
type BoltVariant = 'storm' | 'rift';
type AnchorKind = WaystoneAnchor['kind'];

const TAU = Math.PI * 2;
const BOLT_HEIGHT = 78;
const BOLT_DURATION = 0.62;
const LEYLINE_HEIGHT = 125;
const LEYLINE_HALOS_PER_SLOT = 3;
const LEYLINE_MAX_DIST = 380;
const LEYLINE_MAX_DIST_SQ = LEYLINE_MAX_DIST * LEYLINE_MAX_DIST;

const SQUALL_VOL_X = 42;
const SQUALL_VOL_Y = 24;
const SQUALL_VOL_Z = 42;
const SQUALL_HALF_X = SQUALL_VOL_X * 0.5;
const SQUALL_HALF_Y = SQUALL_VOL_Y * 0.5;
const SQUALL_HALF_Z = SQUALL_VOL_Z * 0.5;
const SQUALL_CAM_CLEAR = 2.0;
const SQUALL_CAM_CLEAR_SQ = SQUALL_CAM_CLEAR * SQUALL_CAM_CLEAR;
const SQUALL_PUSH_RADIUS = 2.18;

const WEATHER_USAGE =
  'weather clear|rain|storm|blizzard|ashfall|rift_squall|dust_squall|petal_drift|auto';

// ============================================================================
// 1. Clamped Color Helpers & Visual Presets (Strictly <= WEATHER_MAX_HDR = 1.8)
// ============================================================================

function setClampedColor(target: THREE.Color, rgb: RGB, scale = 1): void {
  const cap = WEATHER_MAX_HDR;
  target.setRGB(
    clamp(rgb[0] * scale, 0, cap),
    clamp(rgb[1] * scale, 0, cap),
    clamp(rgb[2] * scale, 0, cap),
  );
}

interface SquallPreset {
  readonly fallSpeed: number;
  readonly windMult: number;
  readonly swirlAmp: number;
  readonly swirlFreq: number;
  readonly waveY: number;
  readonly width: number;
  readonly length: number;
  readonly spinSpeed: number;
  readonly opacity: number;
  readonly darkRim: RGB;
  readonly coreColor: RGB;
  readonly tipColor: RGB;
}

const SQUALL_PRESETS: Readonly<Record<WeatherKind, SquallPreset>> = {
  clear: {
    fallSpeed: -10.0,
    windMult: 0.4,
    swirlAmp: 0.2,
    swirlFreq: 1.0,
    waveY: 0,
    width: 0.04,
    length: 0.8,
    spinSpeed: 0,
    opacity: 0,
    darkRim: [0.08, 0.12, 0.20],
    coreColor: [0.80, 1.05, 1.35],
    tipColor: [1.15, 1.40, 1.65],
  },
  rain: {
    fallSpeed: -18.5,
    windMult: 1.15,
    swirlAmp: 0.55,
    swirlFreq: 1.4,
    waveY: 0,
    width: 0.045,
    length: 1.36,
    spinSpeed: 0,
    opacity: 0.68,
    darkRim: [0.08, 0.14, 0.28],
    coreColor: [0.74, 1.12, 1.50],
    tipColor: [1.28, 1.58, 1.76],
  },
  storm: {
    fallSpeed: -24.0,
    windMult: 1.48,
    swirlAmp: 1.15,
    swirlFreq: 2.3,
    waveY: 0,
    width: 0.056,
    length: 1.88,
    spinSpeed: 0,
    opacity: 0.80,
    darkRim: [0.05, 0.08, 0.24],
    coreColor: [0.56, 1.08, 1.58],
    tipColor: [1.26, 1.68, 1.78],
  },
  blizzard: {
    fallSpeed: -4.5,
    windMult: 1.32,
    swirlAmp: 2.65,
    swirlFreq: 2.1,
    waveY: 0.75,
    width: 0.24,
    length: 0.42,
    spinSpeed: 3.4,
    opacity: 0.82,
    darkRim: [0.14, 0.24, 0.40],
    coreColor: [1.16, 1.48, 1.72],
    tipColor: [1.56, 1.72, 1.78],
  },
  ashfall: {
    fallSpeed: 1.82,
    windMult: 0.95,
    swirlAmp: 1.85,
    swirlFreq: 1.45,
    waveY: 0.85,
    width: 0.16,
    length: 0.34,
    spinSpeed: 2.4,
    opacity: 0.84,
    darkRim: [0.07, 0.03, 0.02],
    coreColor: [1.60, 0.70, 0.16],
    tipColor: [1.74, 1.24, 0.40],
  },
  rift_squall: {
    fallSpeed: -0.95,
    windMult: 1.22,
    swirlAmp: 2.25,
    swirlFreq: 1.85,
    waveY: 1.75,
    width: 0.115,
    length: 0.92,
    spinSpeed: 1.8,
    opacity: 0.80,
    darkRim: [0.07, 0.04, 0.22],
    coreColor: [1.22, 0.54, 1.76],
    tipColor: [0.58, 1.66, 1.78],
  },
  dust_squall: {
    fallSpeed: -1.8,
    windMult: 1.55,
    swirlAmp: 1.95,
    swirlFreq: 1.9,
    waveY: 0.45,
    width: 0.08,
    length: 1.44,
    spinSpeed: 1.2,
    opacity: 0.70,
    darkRim: [0.24, 0.14, 0.06],
    coreColor: [1.38, 1.04, 0.50],
    tipColor: [1.62, 1.36, 0.78],
  },
  petal_drift: {
    fallSpeed: -1.4,
    windMult: 0.92,
    swirlAmp: 1.45,
    swirlFreq: 1.25,
    waveY: 0.55,
    width: 0.19,
    length: 0.28,
    spinSpeed: 2.7,
    opacity: 0.80,
    darkRim: [0.28, 0.09, 0.18],
    coreColor: [1.56, 0.92, 1.18],
    tipColor: [1.72, 1.56, 1.64],
  },
};

interface BoltPalette {
  readonly darkCore: RGB;
  readonly rimGlow: RGB;
  readonly spineCore: RGB;
  readonly scorchChar: RGB;
  readonly scorchArc: RGB;
}

const BOLT_PALETTES: Readonly<Record<BoltVariant, BoltPalette>> = {
  storm: {
    darkCore: [0.04, 0.06, 0.22],
    rimGlow: [0.55, 1.38, 1.78],
    spineCore: [1.38, 1.72, 1.80],
    scorchChar: [0.04, 0.06, 0.20],
    scorchArc: [0.76, 1.52, 1.78],
  },
  rift: {
    darkCore: [0.07, 0.03, 0.22],
    rimGlow: [1.28, 0.58, 1.78],
    spineCore: [1.42, 0.92, 1.80],
    scorchChar: [0.08, 0.03, 0.20],
    scorchArc: [1.34, 0.74, 1.78],
  },
};

interface LeylinePalette {
  readonly ribbonA: RGB;
  readonly ribbonB: RGB;
  readonly core: RGB;
  readonly thread: RGB;
  readonly halo: RGB;
}

const LEYLINE_PALETTES: Readonly<Record<AnchorKind, LeylinePalette>> = {
  hearth: {
    ribbonA: [1.68, 1.18, 0.42],
    ribbonB: [1.74, 1.56, 1.08],
    core: [0.18, 0.09, 0.03],
    thread: [1.74, 1.46, 0.86],
    halo: [1.70, 1.28, 0.52],
  },
  waystone: {
    ribbonA: [0.42, 1.38, 1.74],
    ribbonB: [1.64, 1.32, 0.56],
    core: [0.04, 0.10, 0.22],
    thread: [0.76, 1.52, 1.74],
    halo: [1.56, 1.34, 0.66],
  },
  astral: {
    ribbonA: [1.28, 0.56, 1.76],
    ribbonB: [0.56, 1.62, 1.76],
    core: [0.08, 0.04, 0.20],
    thread: [0.96, 1.18, 1.76],
    halo: [1.24, 0.68, 1.76],
  },
};

// ============================================================================
// 2. Custom GLSL Shaders (NormalBlending Only, Strictly Clamped <= 1.8)
// ============================================================================

const BOLT_VERT = /* glsl */ `
varying vec2 vUv;
varying vec3 vNormalView;
varying vec3 vViewDir;

void main() {
  vUv = uv;
  vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
  vNormalView = normalize(normalMatrix * normal);
  vViewDir = normalize(-mvPos.xyz);
  gl_Position = projectionMatrix * mvPos;
}
`;

const BOLT_SHEATH_FRAG = /* glsl */ `
uniform vec3 uDarkCore;
uniform vec3 uRimColor;
uniform float uTime;
uniform float uIntensity;
uniform float uReveal;
uniform float uSeed;
varying vec2 vUv;
varying vec3 vNormalView;
varying vec3 vViewDir;

void main() {
  float revealEdge = 1.0 - clamp(uReveal, 0.0, 1.0);
  float revealMask = smoothstep(revealEdge - 0.02, revealEdge + 0.07, vUv.y);
  if (revealMask < 0.01) discard;

  float ndv = abs(dot(normalize(vNormalView), normalize(vViewDir)));
  float fresnel = pow(clamp(1.0 - ndv, 0.0, 1.0), 1.55);

  float crackle = 0.72 + 0.28 * sin(vUv.y * 44.0 - uTime * 38.0 + uSeed * 6.283185)
                + 0.18 * cos(vUv.x * 18.8495 + vUv.y * 28.0 + uTime * 29.0);
  float rimFactor = clamp(fresnel * 1.12 + max(0.0, crackle - 0.68) * 0.55, 0.0, 1.0);

  vec3 col = mix(uDarkCore, uRimColor * clamp(crackle, 0.55, 1.15), rimFactor);
  col = min(max(col, vec3(0.0)), vec3(1.8));

  float alpha = clamp(uIntensity * revealMask * (0.36 + 0.56 * fresnel), 0.0, 0.90);
  if (alpha < 0.012) discard;
  gl_FragColor = vec4(col, alpha);
}
`;

const BOLT_SPINE_FRAG = /* glsl */ `
uniform vec3 uSpineColor;
uniform vec3 uRimColor;
uniform float uTime;
uniform float uIntensity;
uniform float uReveal;
uniform float uSeed;
varying vec2 vUv;
varying vec3 vNormalView;
varying vec3 vViewDir;

void main() {
  float revealEdge = 1.0 - clamp(uReveal, 0.0, 1.0);
  float revealMask = smoothstep(revealEdge - 0.01, revealEdge + 0.06, vUv.y);
  if (revealMask < 0.01) discard;

  float ndv = abs(dot(normalize(vNormalView), normalize(vViewDir)));
  float shimmer = 0.84 + 0.16 * sin(vUv.y * 64.0 - uTime * 54.0 + uSeed * 12.56637);
  vec3 col = mix(uRimColor, uSpineColor, smoothstep(0.18, 0.78, ndv)) * shimmer;
  col = min(max(col, vec3(0.0)), vec3(1.8));

  float alpha = clamp(uIntensity * revealMask * 0.96, 0.0, 0.98);
  if (alpha < 0.015) discard;
  gl_FragColor = vec4(col, alpha);
}
`;

const SCORCH_VERT = /* glsl */ `
varying vec2 vUv;

void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const SCORCH_FRAG = /* glsl */ `
uniform vec3 uCharColor;
uniform vec3 uArcColor;
uniform float uTime;
uniform float uIntensity;
uniform float uRingPos;
uniform float uSeed;
varying vec2 vUv;

void main() {
  float r = clamp(vUv.y, 0.0, 1.0);
  float u = vUv.x;
  float edgeFade = smoothstep(0.0, 0.09, r) * (1.0 - smoothstep(0.84, 1.0, r));

  // Charred dark-indigo crater band + expanding crackling shockwave ring
  float crater = exp(-pow((r - 0.44) * 3.8, 2.0));
  float wave = exp(-abs(r - uRingPos) * 16.0);
  float arcSpokes = pow(
    max(0.0, cos(u * 12.0 * 6.283185 + sin(r * 16.0 - uTime * 22.0 + uSeed * 11.0) * 1.35)),
    5.0
  ) * smoothstep(0.12, 0.35, r) * (1.0 - smoothstep(0.75, 0.98, r));

  float electric = clamp(wave * 1.05 + arcSpokes * 0.75, 0.0, 1.0);
  vec3 col = mix(uCharColor, uArcColor, smoothstep(0.14, 0.82, electric));
  col = min(max(col, vec3(0.0)), vec3(1.8));

  float alpha = edgeFade * uIntensity * clamp(crater * 0.58 + wave * 0.85 + arcSpokes * 0.52, 0.0, 0.92);
  if (alpha < 0.014) discard;
  gl_FragColor = vec4(col, alpha);
}
`;

const SQUALL_VERT = /* glsl */ `
uniform vec3 uCenter;
uniform vec3 uBounds;
varying vec2 vUv;
varying float vCamDist;
varying float vBoxFade;
varying float vFacetRim;

void main() {
  vUv = uv;
  vec4 localPos = vec4(position, 1.0);
  vec3 localNormal = normal;
  #ifdef USE_INSTANCING
    localPos = instanceMatrix * localPos;
    localNormal = mat3(instanceMatrix) * localNormal;
  #endif
  vec4 worldPos = modelMatrix * localPos;
  vec4 mvPos = viewMatrix * worldPos;
  vCamDist = length(mvPos.xyz);

  vec3 rel = abs(worldPos.xyz - uCenter) / max(uBounds, vec3(0.001));
  float maxAxis = max(rel.x, max(rel.y, rel.z));
  vBoxFade = 1.0 - smoothstep(0.76, 1.0, maxAxis);

  vec3 worldNormal = normalize(mat3(modelMatrix) * localNormal);
  vec3 viewNormal = normalize(mat3(viewMatrix) * worldNormal);
  vec3 viewDir = normalize(-mvPos.xyz);
  vFacetRim = pow(clamp(1.0 - abs(dot(viewNormal, viewDir)), 0.0, 1.0), 1.35);

  gl_Position = projectionMatrix * mvPos;
}
`;

const SQUALL_FRAG = /* glsl */ `
uniform vec3 uDarkRim;
uniform vec3 uCoreColor;
uniform vec3 uTipColor;
uniform float uOpacity;
uniform float uTime;
varying vec2 vUv;
varying float vCamDist;
varying float vBoxFade;
varying float vFacetRim;

void main() {
  float camFade = smoothstep(1.8, 3.2, vCamDist);
  float spindleFade = smoothstep(0.0, 0.22, vUv.y) * (1.0 - smoothstep(0.78, 1.0, vUv.y));
  float glint = 0.86 + 0.14 * sin(vUv.y * 12.56637 + uTime * 7.2);

  vec3 litBody = mix(uCoreColor, uTipColor, smoothstep(0.18, 0.88, vUv.y)) * glint;
  vec3 col = mix(litBody, uDarkRim, clamp(vFacetRim * 0.48, 0.0, 0.62));
  col = min(max(col, vec3(0.0)), vec3(1.8));

  float alpha = uOpacity * camFade * vBoxFade * (0.46 + 0.54 * spindleFade);
  if (alpha < 0.014) discard;
  gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.90));
}
`;

const LEYLINE_RIBBON_VERT = /* glsl */ `
varying vec2 vUv;
varying vec3 vNormalView;
varying vec3 vViewDir;

void main() {
  vUv = uv;
  vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
  vNormalView = normalize(normalMatrix * normal);
  vViewDir = normalize(-mvPos.xyz);
  gl_Position = projectionMatrix * mvPos;
}
`;

const LEYLINE_RIBBON_FRAG = /* glsl */ `
uniform vec3 uCoreColor;
uniform vec3 uRibbonColor;
uniform vec3 uRimColor;
uniform float uTime;
uniform float uOpacity;
uniform float uPhase;
varying vec2 vUv;
varying vec3 vNormalView;
varying vec3 vViewDir;

void main() {
  float h = clamp(vUv.y, 0.0, 1.0);
  float u = clamp(vUv.x, 0.0, 1.0);

  float vertFade = smoothstep(0.0, 0.08, h) * (1.0 - smoothstep(0.74, 1.0, h));
  float edgeFeather = smoothstep(0.0, 0.14, u) * (1.0 - smoothstep(0.86, 1.0, u));
  float rimBand = pow(clamp(abs(u - 0.5) * 2.0, 0.0, 1.0), 1.65);

  // Flowing upward harmonic rune-waves along the helical ribbon
  float waveA = 0.5 + 0.5 * sin((h * 9.0 - uTime * 0.45 + uPhase) * 6.283185);
  float waveB = 0.5 + 0.5 * sin((h * 15.0 - uTime * 0.72 - u * 1.4 + uPhase * 1.7) * 6.283185);
  float runeBar = exp(-abs(fract(h * 14.0 - uTime * 0.45 + uPhase * 0.35) - 0.5) * 24.0);
  float energy = clamp(waveA * 0.45 + waveB * 0.32 + runeBar * 0.52 + rimBand * 0.58, 0.0, 1.0);

  vec3 hiCol = mix(uRibbonColor, uRimColor, clamp(rimBand * 0.68 + runeBar * 0.45, 0.0, 1.0));
  vec3 col = mix(uCoreColor, hiCol, smoothstep(0.14, 0.86, energy));
  col = min(max(col, vec3(0.0)), vec3(1.8));

  float alpha = vertFade * edgeFeather * uOpacity * (0.28 + 0.54 * energy);
  alpha = clamp(alpha, 0.0, 0.84);
  if (alpha < 0.012) discard;
  gl_FragColor = vec4(col, alpha);
}
`;

const LEYLINE_THREAD_VERT = /* glsl */ `
varying vec2 vUv;
varying vec3 vNormalView;
varying vec3 vViewDir;

void main() {
  vUv = uv;
  vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
  vNormalView = normalize(normalMatrix * normal);
  vViewDir = normalize(-mvPos.xyz);
  gl_Position = projectionMatrix * mvPos;
}
`;

const LEYLINE_THREAD_FRAG = /* glsl */ `
uniform vec3 uCoreColor;
uniform vec3 uThreadColor;
uniform float uTime;
uniform float uOpacity;
uniform float uPhase;
varying vec2 vUv;
varying vec3 vNormalView;
varying vec3 vViewDir;

void main() {
  float h = clamp(vUv.y, 0.0, 1.0);
  float vertFade = smoothstep(0.0, 0.06, h) * (1.0 - smoothstep(0.76, 1.0, h));

  float ndv = abs(dot(normalize(vNormalView), normalize(vViewDir)));
  float fresnel = pow(clamp(1.0 - ndv, 0.0, 1.0), 1.4);
  float pulse = 0.5 + 0.5 * sin((h * 12.0 - uTime * 0.68 + uPhase) * 6.283185);
  float bead = exp(-abs(fract(h * 10.0 - uTime * 0.45 + uPhase) - 0.5) * 28.0);

  float glow = clamp(0.35 + pulse * 0.35 + bead * 0.55 + fresnel * 0.35, 0.0, 1.0);
  vec3 col = mix(uCoreColor, uThreadColor, smoothstep(0.18, 0.88, glow));
  col = min(max(col, vec3(0.0)), vec3(1.8));

  float alpha = vertFade * uOpacity * clamp(0.32 + 0.56 * glow, 0.0, 0.86);
  if (alpha < 0.012) discard;
  gl_FragColor = vec4(col, alpha);
}
`;

const LEYLINE_RING_VERT = /* glsl */ `
varying vec2 vUv;
varying vec3 vNormalView;
varying vec3 vViewDir;

void main() {
  vUv = uv;
  vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
  vNormalView = normalize(normalMatrix * normal);
  vViewDir = normalize(-mvPos.xyz);
  gl_Position = projectionMatrix * mvPos;
}
`;

const LEYLINE_RING_FRAG = /* glsl */ `
uniform vec3 uCoreColor;
uniform vec3 uHaloColor;
uniform float uTime;
uniform float uOpacity;
varying vec2 vUv;
varying vec3 vNormalView;
varying vec3 vViewDir;

void main() {
  float ndv = abs(dot(normalize(vNormalView), normalize(vViewDir)));
  float fresnel = pow(clamp(1.0 - ndv, 0.0, 1.0), 1.35);
  float rune = 0.5 + 0.5 * cos((vUv.x * 6.0 - uTime * 0.55) * 6.283185);
  float energy = clamp(0.28 + fresnel * 0.58 + rune * 0.34, 0.0, 1.0);

  vec3 col = mix(uCoreColor, uHaloColor, smoothstep(0.16, 0.86, energy));
  col = min(max(col, vec3(0.0)), vec3(1.8));

  float alpha = uOpacity * clamp(0.32 + 0.58 * energy, 0.0, 0.86);
  if (alpha < 0.012) discard;
  gl_FragColor = vec4(col, alpha);
}
`;

// ============================================================================
// 3. Sculpted Procedural 3D Geometry Builders (Zero Cubic Primitives)
// ============================================================================

interface TubeNode {
  x: number;
  y: number;
  z: number;
  r: number;
  v: number;
}

/**
 * Appends a smooth 5-sided swept/tapered jagged lightning branch polyline into flat vertex buffers
 * using parallel-transported cross-section frames so every kinked elbow stays watertight.
 */
function appendSweptTube(
  nodes: readonly TubeNode[],
  sides: number,
  positions: number[],
  normals: number[],
  uvs: number[],
  indices: number[],
): void {
  const n = nodes.length;
  if (n < 2) return;

  const baseVert = positions.length / 3;
  const ringStride = sides + 1;

  // Frame vectors reused per ring (only called once at startup during geometry construction)
  let ux = 1;
  let uy = 0;
  let uz = 0;
  let wx = 0;
  let wy = 0;
  let wz = 1;

  for (let i = 0; i < n; i++) {
    const p = nodes[i];
    const pPrev = nodes[Math.max(0, i - 1)];
    const pNext = nodes[Math.min(n - 1, i + 1)];

    let tx = pNext.x - pPrev.x;
    let ty = pNext.y - pPrev.y;
    let tz = pNext.z - pPrev.z;
    const tLen = Math.hypot(tx, ty, tz) || 1;
    tx /= tLen;
    ty /= tLen;
    tz /= tLen;

    if (i === 0) {
      // Seed initial perpendicular frame
      const refX = Math.abs(ty) < 0.9 ? 0 : 1;
      const refY = Math.abs(ty) < 0.9 ? 1 : 0;
      const refZ = 0;
      ux = ty * refZ - tz * refY;
      uy = tz * refX - tx * refZ;
      uz = tx * refY - ty * refX;
      const uLen = Math.hypot(ux, uy, uz) || 1;
      ux /= uLen;
      uy /= uLen;
      uz /= uLen;
    } else {
      // Parallel transport previous U onto plane orthogonal to current T
      const dotUT = ux * tx + uy * ty + uz * tz;
      ux -= tx * dotUT;
      uy -= ty * dotUT;
      uz -= tz * dotUT;
      const uLen = Math.hypot(ux, uy, uz) || 1;
      ux /= uLen;
      uy /= uLen;
      uz /= uLen;
    }

    // W = T x U
    wx = ty * uz - tz * uy;
    wy = tz * ux - tx * uz;
    wz = tx * uy - ty * ux;
    const wLen = Math.hypot(wx, wy, wz) || 1;
    wx /= wLen;
    wy /= wLen;
    wz /= wLen;

    for (let s = 0; s <= sides; s++) {
      const frac = s / sides;
      const ang = frac * TAU;
      const c = Math.cos(ang);
      const sn = Math.sin(ang);
      const nx = ux * c + wx * sn;
      const ny = uy * c + wy * sn;
      const nz = uz * c + wz * sn;

      positions.push(p.x + nx * p.r, p.y + ny * p.r, p.z + nz * p.r);
      normals.push(nx, ny, nz);
      uvs.push(frac, p.v);
    }
  }

  for (let i = 0; i < n - 1; i++) {
    const r0 = baseVert + i * ringStride;
    const r1 = r0 + ringStride;
    for (let s = 0; s < sides; s++) {
      const a = r0 + s;
      const b = r0 + s + 1;
      const c = r1 + s;
      const d = r1 + s + 1;
      indices.push(a, c, b, b, c, d);
    }
  }
}

/**
 * Builds one unique sculpted multi-branch 3D lightning bolt `BufferGeometry` spanning y = 0..78:
 * - 15-segment jagged main trunk converging precisely onto ground impact (0, 0, 0)
 * - 4 dramatic primary offshoot forks splitting at 24..44 degrees
 * - 2 secondary sub-forks branching from the upper primary forks
 */
function buildForkedBoltGeo(variantIdx: number, radiusScale: number): THREE.BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const mainSegs = 15;
  const trunk: TubeNode[] = [];
  const topOffX = (hash01(variantIdx, 1, 7, 0x1a2b) - 0.5) * 11.0;
  const topOffZ = (hash01(variantIdx, 2, 7, 0x1a2b) - 0.5) * 11.0;

  for (let i = 0; i <= mainSegs; i++) {
    const tDown = i / mainSegs; // 0 at canopy (y=78), 1 at ground (y=0)
    const yFrac = 1 - tDown;
    const y = yFrac * BOLT_HEIGHT;

    // Dramatic mid-air zig-zag kinks that converge cleanly to (0, 0, 0) at strike point
    const kinkEnv = Math.sin(tDown * Math.PI);
    const jx = (hash01(variantIdx, i, 13, 0x44f1) - 0.5) * 8.4 * kinkEnv;
    const jz = (hash01(variantIdx, i, 29, 0x44f1) - 0.5) * 8.4 * kinkEnv;
    const x = topOffX * yFrac + jx;
    const z = topOffZ * yFrac + jz;

    const r = lerp(0.56, 0.21, tDown) * radiusScale;
    trunk.push({ x, y, z, r, v: clamp(yFrac, 0, 1) });
  }

  appendSweptTube(trunk, 5, positions, normals, uvs, indices);

  // 4 primary forked branches splitting off main trunk nodes at varied heights & azimuths
  const branchTrunkIndices = [4, 6, 9, 11];
  for (let b = 0; b < branchTrunkIndices.length; b++) {
    const startIdx = branchTrunkIndices[b];
    const origin = trunk[startIdx];
    const az =
      (b / branchTrunkIndices.length) * TAU +
      (hash01(variantIdx, b, 53, 0x88c3) - 0.5) * 1.05;
    // 24..44 deg outward spread relative to vertical
    const spreadAng = (24 + hash01(variantIdx, b, 71, 0x88c3) * 20) * (Math.PI / 180);
    const segCount = b < 2 ? 5 : 4;
    const branchLen = lerp(24, 13, b / 3) * (0.88 + 0.24 * hash01(variantIdx, b, 89, 0x88c3));
    const stepLen = branchLen / segCount;

    const dxBase = Math.cos(az) * Math.sin(spreadAng);
    const dyBase = -Math.cos(spreadAng);
    const dzBase = Math.sin(az) * Math.sin(spreadAng);

    const branchNodes: TubeNode[] = [];
    let cx = origin.x;
    let cy = origin.y;
    let cz = origin.z;

    for (let s = 0; s <= segCount; s++) {
      const f = s / segCount;
      if (s > 0) {
        const kx = (hash01(variantIdx, b * 16 + s, 101, 0x29d7) - 0.5) * 2.8;
        const kz = (hash01(variantIdx, b * 16 + s, 137, 0x29d7) - 0.5) * 2.8;
        cx += dxBase * stepLen + kx;
        cy = Math.max(0.6, cy + dyBase * stepLen);
        cz += dzBase * stepLen + kz;
      }
      const r = lerp(origin.r * 0.56, 0.03 * radiusScale, f);
      const v = clamp(origin.v - f * 0.24, 0.02, 0.98);
      branchNodes.push({ x: cx, y: cy, z: cz, r, v });
    }

    appendSweptTube(branchNodes, 5, positions, normals, uvs, indices);

    // Upper 2 primary forks split into dramatic secondary sub-forks
    if (b < 2 && branchNodes.length > 2) {
      const subOrigin = branchNodes[2];
      const subAz = az + (b === 0 ? 0.72 : -0.78);
      const subSpread = (30 + hash01(variantIdx, b, 193, 0x5f11) * 14) * (Math.PI / 180);
      const subStep = 3.4;
      const sdx = Math.cos(subAz) * Math.sin(subSpread);
      const sdy = -Math.cos(subSpread);
      const sdz = Math.sin(subAz) * Math.sin(subSpread);

      const subNodes: TubeNode[] = [];
      let sx = subOrigin.x;
      let sy = subOrigin.y;
      let sz = subOrigin.z;
      for (let s = 0; s <= 3; s++) {
        const f = s / 3;
        if (s > 0) {
          sx += sdx * subStep + (hash01(variantIdx, b * 8 + s, 223, 0x5f11) - 0.5) * 1.4;
          sy = Math.max(0.8, sy + sdy * subStep);
          sz += sdz * subStep + (hash01(variantIdx, b * 8 + s, 241, 0x5f11) - 0.5) * 1.4;
        }
        subNodes.push({
          x: sx,
          y: sy,
          z: sz,
          r: lerp(subOrigin.r * 0.62, 0.02 * radiusScale, f),
          v: clamp(subOrigin.v - f * 0.14, 0.01, 0.96),
        });
      }
      appendSweptTube(subNodes, 5, positions, normals, uvs, indices);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  return geo;
}

/** Sculpted horizontal radial scorch-ring disc lying on XZ plane (unit radius 0.05..1.0). */
function buildScorchRingGeo(): THREE.BufferGeometry {
  const segs = 32;
  const rings = 4;
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let r = 0; r <= rings; r++) {
    const v = r / rings;
    const rad = lerp(0.05, 1.0, v);
    for (let s = 0; s <= segs; s++) {
      const u = s / segs;
      const ang = u * TAU;
      positions.push(Math.cos(ang) * rad, 0, Math.sin(ang) * rad);
      normals.push(0, 1, 0);
      uvs.push(u, v);
    }
  }

  const stride = segs + 1;
  for (let r = 0; r < rings; r++) {
    for (let s = 0; s < segs; s++) {
      const a = r * stride + s;
      const b = a + 1;
      const c = (r + 1) * stride + s;
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  return geo;
}

/**
 * Sculpted faceted 4-sided octahedral crystal/needle spindle along +Y (-0.5..+0.5):
 * Sharp top apex, beveled diamond mid-rings, sharp bottom tip.
 */
function buildSquallCrystalGeo(): THREE.BufferGeometry {
  const sides = 4;
  const ringY = [-0.5, -0.14, 0.16, 0.5];
  const ringR = [0.002, 0.44, 0.36, 0.002];
  const ringV = [0.0, 0.36, 0.66, 1.0];

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let r = 0; r < ringY.length; r++) {
    const y = ringY[r];
    const rad = ringR[r];
    const v = ringV[r];
    for (let s = 0; s <= sides; s++) {
      const u = s / sides;
      const ang = u * TAU + Math.PI * 0.25;
      positions.push(Math.cos(ang) * rad, y, Math.sin(ang) * rad);
      uvs.push(u, v);
    }
  }

  const stride = sides + 1;
  for (let r = 0; r < ringY.length - 1; r++) {
    for (let s = 0; s < sides; s++) {
      const a = r * stride + s;
      const b = a + 1;
      const c = (r + 1) * stride + s;
      const d = c + 1;
      indices.push(a, b, c, b, d, c);
    }
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  indexed.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  indexed.setIndex(indices);
  const faceted = indexed.toNonIndexed();
  indexed.dispose();
  faceted.computeVertexNormals();
  return faceted;
}

/**
 * Builds a soaring sculpted helical sky-ribbon strip (`height = 125`, `turns = 3.5`).
 * Shared across all 8 leyline pool slots.
 */
function buildHelixRibbonGeo(
  height: number,
  radius: number,
  turns: number,
  width: number,
  phaseOffset: number,
): THREE.BufferGeometry {
  const steps = 84;
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const dTheta = turns * TAU;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const y = t * height;
    const theta = phaseOffset + t * dTheta;
    const cosT = Math.cos(theta);
    const sinT = Math.sin(theta);

    // Elegant spire taper: slender base -> broad mid-sweep -> sleek tapering zenith
    const r = radius * (0.76 + 0.36 * Math.sin(t * Math.PI)) * (1.0 - 0.34 * t);
    const hw = width * 0.5 * (0.45 + 0.55 * Math.sin(t * Math.PI));

    const cx = cosT * r;
    const cz = sinT * r;

    // Tangent along the helix
    let tx = -sinT * r * dTheta;
    let ty = height;
    let tz = cosT * r * dTheta;
    const tLen = Math.hypot(tx, ty, tz) || 1;
    tx /= tLen;
    ty /= tLen;
    tz /= tLen;

    // Outward radial normal
    const ox = cosT;
    const oy = 0;
    const oz = sinT;

    // Binormal across ribbon surface = T x out
    let bx = ty * oz - tz * oy;
    let by = tz * ox - tx * oz;
    let bz = tx * oy - ty * ox;
    const bLen = Math.hypot(bx, by, bz) || 1;
    bx /= bLen;
    by /= bLen;
    bz /= bLen;

    positions.push(cx - bx * hw, y - by * hw, cz - bz * hw);
    normals.push(ox, oy, oz);
    uvs.push(0, t);

    positions.push(cx + bx * hw, y + by * hw, cz + bz * hw);
    normals.push(ox, oy, oz);
    uvs.push(1, t);
  }

  for (let i = 0; i < steps; i++) {
    const a = i * 2;
    const b = a + 1;
    const c = a + 2;
    const d = a + 3;
    indices.push(a, c, b, b, c, d);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  return geo;
}

/** Slender 6-sided open tapered sky-thread filament rising 125 blocks. */
function buildSkyThreadGeo(height: number, rBottom: number, rTop: number): THREE.BufferGeometry {
  const sides = 6;
  const segsY = 12;
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let iy = 0; iy <= segsY; iy++) {
    const v = iy / segsY;
    const y = v * height;
    const rad = lerp(rBottom, rTop, v);
    for (let s = 0; s <= sides; s++) {
      const u = s / sides;
      const ang = u * TAU;
      const nx = Math.cos(ang);
      const nz = Math.sin(ang);
      positions.push(nx * rad, y, nz * rad);
      normals.push(nx, 0, nz);
      uvs.push(u, v);
    }
  }

  const stride = sides + 1;
  for (let iy = 0; iy < segsY; iy++) {
    for (let s = 0; s < sides; s++) {
      const a = iy * stride + s;
      const b = a + 1;
      const c = (iy + 1) * stride + s;
      const d = c + 1;
      indices.push(a, b, c, b, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  return geo;
}

/** Sculpted 6-sided beveled hexagonal halo ring for ascending leyline markers. */
function buildBeveledHaloRingGeo(
  radius: number,
  tubeHalfW: number,
  tubeHalfH: number,
): THREE.BufferGeometry {
  const majorSegs = 18;
  const profile: readonly (readonly [number, number])[] = [
    [tubeHalfW, 0],
    [tubeHalfW * 0.5, tubeHalfH],
    [-tubeHalfW * 0.5, tubeHalfH],
    [-tubeHalfW, 0],
    [-tubeHalfW * 0.5, -tubeHalfH],
    [tubeHalfW * 0.5, -tubeHalfH],
  ];
  const minorSegs = profile.length;

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= majorSegs; i++) {
    const u = i / majorSegs;
    const ang = u * TAU;
    const cosA = Math.cos(ang);
    const sinA = Math.sin(ang);
    for (let j = 0; j <= minorSegs; j++) {
      const p = profile[j % minorSegs];
      const r = radius + p[0];
      positions.push(cosA * r, p[1], sinA * r);
      uvs.push(u, j / minorSegs);
    }
  }

  const stride = minorSegs + 1;
  for (let i = 0; i < majorSegs; i++) {
    for (let j = 0; j < minorSegs; j++) {
      const a = i * stride + j;
      const b = a + 1;
      const c = (i + 1) * stride + j;
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  indexed.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  indexed.setIndex(indices);
  const faceted = indexed.toNonIndexed();
  indexed.dispose();
  faceted.computeVertexNormals();
  return faceted;
}

// ============================================================================
// 4. Pooled Slot Interfaces
// ============================================================================

interface LightningSlot {
  readonly group: THREE.Group;
  readonly sheathMesh: THREE.Mesh;
  readonly spineMesh: THREE.Mesh;
  readonly scorchMesh: THREE.Mesh;
  readonly sheathMat: THREE.ShaderMaterial;
  readonly spineMat: THREE.ShaderMaterial;
  readonly scorchMat: THREE.ShaderMaterial;
  active: boolean;
  age: number;
  duration: number;
  variant: BoltVariant;
  scaleXZ: number;
  seed: number;
}

interface LeylineHaloEntry {
  readonly mesh: THREE.Mesh;
  readonly mat: THREE.ShaderMaterial;
}

interface LeylineSlot {
  readonly group: THREE.Group;
  readonly ribbonA: THREE.Mesh;
  readonly ribbonB: THREE.Mesh;
  readonly threadMesh: THREE.Mesh;
  readonly matRibbonA: THREE.ShaderMaterial;
  readonly matRibbonB: THREE.ShaderMaterial;
  readonly matThread: THREE.ShaderMaterial;
  readonly halos: readonly LeylineHaloEntry[];
  readonly phase: number;
  active: boolean;
  kind: AnchorKind;
}

// ============================================================================
// 5. Math Helpers (Zero Allocation)
// ============================================================================

function wrapRel(v: number, half: number, span: number): number {
  let r = v;
  if (r > half) r -= Math.ceil((r - half) / span) * span;
  else if (r < -half) r += Math.ceil((-half - r) / span) * span;
  return r;
}

/** Staccato double-flash envelope across 0.62s bolt lifetime. */
function boltFlashEnvelope(age: number, duration: number): number {
  if (age < 0 || age >= duration) return 0;
  if (age < 0.06) {
    // Rapid sky-to-ground snap-in peaking at 1.0
    return smoothstep(0, 0.035, age);
  }
  if (age < 0.14) {
    // Brief crackling dip 1.0 -> 0.38
    return lerp(1.0, 0.38, (age - 0.06) / 0.08);
  }
  if (age < 0.24) {
    // Secondary re-strike surge 0.38 -> 0.95 -> 0.86
    const u = (age - 0.14) / 0.10;
    return u < 0.55 ? lerp(0.38, 0.95, u / 0.55) : lerp(0.95, 0.86, (u - 0.55) / 0.45);
  }
  // Crisp exponential crackle decay 0.24..duration
  const tail = age - 0.24;
  const decay = Math.exp(-tail / 0.125);
  const crackle = 0.84 + 0.16 * Math.sin(age * 92.0);
  const endCut = 1.0 - smoothstep(duration - 0.08, duration, age);
  return clamp(0.86 * decay * crackle * endCut, 0, 1);
}

// ============================================================================
// 6. WeatherView Controller
// ============================================================================

export class WeatherView {
  readonly group = new THREE.Group();
  readonly state: WeatherState = createWeatherState();
  readonly squallMesh: THREE.InstancedMesh;

  private readonly scene: THREE.Scene;
  private readonly ownedGeos: THREE.BufferGeometry[] = [];
  private readonly ownedMats: THREE.Material[] = [];

  private readonly bolts: LightningSlot[] = [];
  private readonly leylines: LeylineSlot[] = [];
  private readonly squallMat: THREE.ShaderMaterial;

  // Pre-allocated squall particle state buffers (zero per-frame heap allocation)
  private readonly sqX = new Float32Array(SQUALL_INSTANCE_COUNT);
  private readonly sqY = new Float32Array(SQUALL_INSTANCE_COUNT);
  private readonly sqZ = new Float32Array(SQUALL_INSTANCE_COUNT);
  private readonly sqPhase = new Float32Array(SQUALL_INSTANCE_COUNT);
  private readonly sqScale = new Float32Array(SQUALL_INSTANCE_COUNT);
  private readonly sqSpeed = new Float32Array(SQUALL_INSTANCE_COUNT);
  private squallInitialized = false;
  private lastSquallPx = 0;
  private lastSquallPy = 0;
  private lastSquallPz = 0;

  // Pre-allocated anchor top-K selection scratch buffers
  private readonly bestIdx = new Int32Array(LEYLINE_POOL_SIZE);
  private readonly bestDistSq = new Float64Array(LEYLINE_POOL_SIZE);

  // Pre-allocated THREE math scratch objects
  private readonly _up = new THREE.Vector3(0, 1, 0);
  private readonly _dir = new THREE.Vector3();
  private readonly _pos = new THREE.Vector3();
  private readonly _scale = new THREE.Vector3();
  private readonly _quat = new THREE.Quaternion();
  private readonly _quatSpin = new THREE.Quaternion();
  private readonly _mat4 = new THREE.Matrix4();

  private override: WeatherOverride = null;
  private lightningCooldown = 1.8;
  private strikeSeq = 0;
  private boltTriggerSeq = 0;
  private _skyDarkening = 0;
  private _lightningFlash = 0;

  constructor(scene: THREE.Scene) {
    this.scene = scene;
    this.group.name = 'weatherView';
    this.group.frustumCulled = false;

    // ---- 1. Instanced Directional Squall Streaks (1 draw call) ----
    const squallGeo = buildSquallCrystalGeo();
    this.ownedGeos.push(squallGeo);

    this.squallMat = new THREE.ShaderMaterial({
      vertexShader: SQUALL_VERT,
      fragmentShader: SQUALL_FRAG,
      uniforms: {
        uCenter: { value: new THREE.Vector3() },
        uBounds: { value: new THREE.Vector3(SQUALL_HALF_X, SQUALL_HALF_Y, SQUALL_HALF_Z) },
        uDarkRim: { value: new THREE.Color(0.08, 0.14, 0.28) },
        uCoreColor: { value: new THREE.Color(0.74, 1.12, 1.50) },
        uTipColor: { value: new THREE.Color(1.28, 1.58, 1.76) },
        uOpacity: { value: 0 },
        uTime: { value: 0 },
      },
      blending: THREE.NormalBlending,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      toneMapped: false,
    });
    this.ownedMats.push(this.squallMat);

    this.squallMesh = new THREE.InstancedMesh(squallGeo, this.squallMat, SQUALL_INSTANCE_COUNT);
    this.squallMesh.name = 'weatherSquallStreaks';
    this.squallMesh.frustumCulled = false;
    this.squallMesh.visible = false;
    this.squallMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.group.add(this.squallMesh);

    // Deterministic per-particle phase/scale/speed seeds
    for (let i = 0; i < SQUALL_INSTANCE_COUNT; i++) {
      this.sqPhase[i] = hash01(i, 11, 3, 0x3b71) * TAU;
      this.sqScale[i] = lerp(0.74, 1.32, hash01(i, 23, 7, 0x3b71));
      this.sqSpeed[i] = lerp(0.82, 1.24, hash01(i, 37, 13, 0x3b71));
    }

    // ---- 2. Forked 3D Sky-to-Ground Lightning Bolt Pool (4 unique silhouettes) ----
    const sharedScorchGeo = buildScorchRingGeo();
    this.ownedGeos.push(sharedScorchGeo);

    for (let i = 0; i < LIGHTNING_POOL_SIZE; i++) {
      const sheathGeo = buildForkedBoltGeo(i, 1.95);
      const spineGeo = buildForkedBoltGeo(i, 0.72);
      this.ownedGeos.push(sheathGeo, spineGeo);

      const pal = BOLT_PALETTES.storm;
      const sheathMat = new THREE.ShaderMaterial({
        vertexShader: BOLT_VERT,
        fragmentShader: BOLT_SHEATH_FRAG,
        uniforms: {
          uDarkCore: { value: new THREE.Color(pal.darkCore[0], pal.darkCore[1], pal.darkCore[2]) },
          uRimColor: { value: new THREE.Color(pal.rimGlow[0], pal.rimGlow[1], pal.rimGlow[2]) },
          uTime: { value: 0 },
          uIntensity: { value: 0 },
          uReveal: { value: 0 },
          uSeed: { value: i * 0.25 },
        },
        blending: THREE.NormalBlending,
        transparent: true,
        depthWrite: false,
        side: THREE.FrontSide,
        toneMapped: false,
      });

      const spineMat = new THREE.ShaderMaterial({
        vertexShader: BOLT_VERT,
        fragmentShader: BOLT_SPINE_FRAG,
        uniforms: {
          uSpineColor: { value: new THREE.Color(pal.spineCore[0], pal.spineCore[1], pal.spineCore[2]) },
          uRimColor: { value: new THREE.Color(pal.rimGlow[0], pal.rimGlow[1], pal.rimGlow[2]) },
          uTime: { value: 0 },
          uIntensity: { value: 0 },
          uReveal: { value: 0 },
          uSeed: { value: i * 0.25 },
        },
        blending: THREE.NormalBlending,
        transparent: true,
        depthWrite: false,
        side: THREE.FrontSide,
        toneMapped: false,
      });

      const scorchMat = new THREE.ShaderMaterial({
        vertexShader: SCORCH_VERT,
        fragmentShader: SCORCH_FRAG,
        uniforms: {
          uCharColor: { value: new THREE.Color(pal.scorchChar[0], pal.scorchChar[1], pal.scorchChar[2]) },
          uArcColor: { value: new THREE.Color(pal.scorchArc[0], pal.scorchArc[1], pal.scorchArc[2]) },
          uTime: { value: 0 },
          uIntensity: { value: 0 },
          uRingPos: { value: 0.2 },
          uSeed: { value: i * 0.25 },
        },
        blending: THREE.NormalBlending,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        toneMapped: false,
      });

      this.ownedMats.push(sheathMat, spineMat, scorchMat);

      const sheathMesh = new THREE.Mesh(sheathGeo, sheathMat);
      sheathMesh.frustumCulled = false;
      sheathMesh.renderOrder = 3;

      const spineMesh = new THREE.Mesh(spineGeo, spineMat);
      spineMesh.frustumCulled = false;
      spineMesh.renderOrder = 4;

      const scorchMesh = new THREE.Mesh(sharedScorchGeo, scorchMat);
      scorchMesh.position.y = 0.08;
      scorchMesh.frustumCulled = false;
      scorchMesh.renderOrder = 3;

      const slotGroup = new THREE.Group();
      slotGroup.name = `weatherBolt_${i}`;
      slotGroup.frustumCulled = false;
      slotGroup.visible = false;
      slotGroup.add(sheathMesh, spineMesh, scorchMesh);
      this.group.add(slotGroup);

      this.bolts.push({
        group: slotGroup,
        sheathMesh,
        spineMesh,
        scorchMesh,
        sheathMat,
        spineMat,
        scorchMat,
        active: false,
        age: 0,
        duration: BOLT_DURATION,
        variant: 'storm',
        scaleXZ: 1,
        seed: 0,
      });
    }

    // ---- 3. Distant Waystone Leyline Sky-Ribbon Pool (8 slots, shared sculpted geometries) ----
    const helixGeoA = buildHelixRibbonGeo(LEYLINE_HEIGHT, 2.6, 3.5, 1.15, 0);
    const helixGeoB = buildHelixRibbonGeo(LEYLINE_HEIGHT, 2.6, 3.5, 1.15, Math.PI);
    const threadGeo = buildSkyThreadGeo(LEYLINE_HEIGHT, 0.22, 0.06);
    const haloRingGeo = buildBeveledHaloRingGeo(2.85, 0.24, 0.16);
    this.ownedGeos.push(helixGeoA, helixGeoB, threadGeo, haloRingGeo);

    const defPal = LEYLINE_PALETTES.waystone;
    for (let i = 0; i < LEYLINE_POOL_SIZE; i++) {
      const slotPhase = i * 0.37;

      const matRibbonA = new THREE.ShaderMaterial({
        vertexShader: LEYLINE_RIBBON_VERT,
        fragmentShader: LEYLINE_RIBBON_FRAG,
        uniforms: {
          uCoreColor: { value: new THREE.Color(defPal.core[0], defPal.core[1], defPal.core[2]) },
          uRibbonColor: { value: new THREE.Color(defPal.ribbonA[0], defPal.ribbonA[1], defPal.ribbonA[2]) },
          uRimColor: { value: new THREE.Color(defPal.ribbonB[0], defPal.ribbonB[1], defPal.ribbonB[2]) },
          uTime: { value: 0 },
          uOpacity: { value: 0 },
          uPhase: { value: slotPhase },
        },
        blending: THREE.NormalBlending,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        toneMapped: false,
      });

      const matRibbonB = new THREE.ShaderMaterial({
        vertexShader: LEYLINE_RIBBON_VERT,
        fragmentShader: LEYLINE_RIBBON_FRAG,
        uniforms: {
          uCoreColor: { value: new THREE.Color(defPal.core[0], defPal.core[1], defPal.core[2]) },
          uRibbonColor: { value: new THREE.Color(defPal.ribbonB[0], defPal.ribbonB[1], defPal.ribbonB[2]) },
          uRimColor: { value: new THREE.Color(defPal.ribbonA[0], defPal.ribbonA[1], defPal.ribbonA[2]) },
          uTime: { value: 0 },
          uOpacity: { value: 0 },
          uPhase: { value: slotPhase + 0.5 },
        },
        blending: THREE.NormalBlending,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        toneMapped: false,
      });

      const matThread = new THREE.ShaderMaterial({
        vertexShader: LEYLINE_THREAD_VERT,
        fragmentShader: LEYLINE_THREAD_FRAG,
        uniforms: {
          uCoreColor: { value: new THREE.Color(defPal.core[0], defPal.core[1], defPal.core[2]) },
          uThreadColor: { value: new THREE.Color(defPal.thread[0], defPal.thread[1], defPal.thread[2]) },
          uTime: { value: 0 },
          uOpacity: { value: 0 },
          uPhase: { value: slotPhase },
        },
        blending: THREE.NormalBlending,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        toneMapped: false,
      });

      this.ownedMats.push(matRibbonA, matRibbonB, matThread);

      const ribbonA = new THREE.Mesh(helixGeoA, matRibbonA);
      ribbonA.frustumCulled = false;
      ribbonA.renderOrder = 2;

      const ribbonB = new THREE.Mesh(helixGeoB, matRibbonB);
      ribbonB.frustumCulled = false;
      ribbonB.renderOrder = 2;

      const threadMesh = new THREE.Mesh(threadGeo, matThread);
      threadMesh.frustumCulled = false;
      threadMesh.renderOrder = 2;

      const slotGroup = new THREE.Group();
      slotGroup.name = `weatherLeyline_${i}`;
      slotGroup.frustumCulled = false;
      slotGroup.visible = false;
      slotGroup.add(ribbonA, ribbonB, threadMesh);

      const halos: LeylineHaloEntry[] = [];
      for (let h = 0; h < LEYLINE_HALOS_PER_SLOT; h++) {
        const haloMat = new THREE.ShaderMaterial({
          vertexShader: LEYLINE_RING_VERT,
          fragmentShader: LEYLINE_RING_FRAG,
          uniforms: {
            uCoreColor: { value: new THREE.Color(defPal.core[0], defPal.core[1], defPal.core[2]) },
            uHaloColor: { value: new THREE.Color(defPal.halo[0], defPal.halo[1], defPal.halo[2]) },
            uTime: { value: 0 },
            uOpacity: { value: 0 },
          },
          blending: THREE.NormalBlending,
          transparent: true,
          depthWrite: false,
          side: THREE.DoubleSide,
          toneMapped: false,
        });
        this.ownedMats.push(haloMat);

        const haloMesh = new THREE.Mesh(haloRingGeo, haloMat);
        haloMesh.frustumCulled = false;
        haloMesh.renderOrder = 2;
        slotGroup.add(haloMesh);
        halos.push({ mesh: haloMesh, mat: haloMat });
      }

      this.group.add(slotGroup);
      this.leylines.push({
        group: slotGroup,
        ribbonA,
        ribbonB,
        threadMesh,
        matRibbonA,
        matRibbonB,
        matThread,
        halos,
        phase: slotPhase,
        active: false,
        kind: 'waystone',
      });
    }

    this.scene.add(this.group);
  }

  // ---- Public Accessors & Controls ----------------------------------------

  setOverride(override: WeatherOverride): void {
    this.override = override;
    if (override === 'storm' || override === 'rift_squall') {
      // Strike swiftly after switching to electrical weather
      this.lightningCooldown = Math.min(this.lightningCooldown, 0.24);
    }
  }

  getOverride(): WeatherOverride {
    return this.override;
  }

  handleCommand(text: string): string | null {
    const trimmed = text.trim();
    const stripped = trimmed.startsWith('/') ? trimmed.slice(1).trim() : trimmed;
    if (!stripped) return null;
    const parts = stripped.split(/\s+/);
    if (parts[0].toLowerCase() !== 'weather') return null;

    const parsed = parseWeatherOverride(parts[1]);
    if (!parsed.valid) return WEATHER_USAGE;

    this.setOverride(parsed.override);
    return 'weather ' + parsed.label;
  }

  get activeLightningCount(): number {
    let count = 0;
    for (let i = 0; i < this.bolts.length; i++) {
      if (this.bolts[i].active) count++;
    }
    return count;
  }

  get activeLeylineCount(): number {
    let count = 0;
    for (let i = 0; i < this.leylines.length; i++) {
      if (this.leylines[i].active) count++;
    }
    return count;
  }

  get skyDarkening(): number {
    return this._skyDarkening;
  }

  get lightningFlash(): number {
    return this._lightningFlash;
  }

  // ---- Lightning Trigger (Zero Allocation) --------------------------------

  triggerLightning(
    x: number,
    groundY: number,
    z: number,
    variant: BoltVariant = 'storm',
  ): boolean {
    // Pick first inactive slot, else recycle the oldest decaying slot
    let target = this.bolts[0];
    let foundInactive = false;
    for (let i = 0; i < this.bolts.length; i++) {
      const s = this.bolts[i];
      if (!s.active) {
        target = s;
        foundInactive = true;
        break;
      }
      if (s.age > target.age) target = s;
    }
    if (!foundInactive && !target) return false;

    const seq = ++this.boltTriggerSeq;
    const seed = hash01(Math.floor(x), Math.floor(z), seq, 0x71d3);
    const yaw = hash01(seq, Math.floor(x), Math.floor(z), 0x4e19) * TAU;
    const scaleXZ = lerp(0.86, 1.18, hash01(seq, 7, Math.floor(z), 0x92b5));
    const scaleY = lerp(0.94, 1.08, hash01(seq, 13, Math.floor(x), 0x92b5));

    target.active = true;
    target.age = 0;
    target.duration = BOLT_DURATION;
    target.variant = variant;
    target.scaleXZ = scaleXZ;
    target.seed = seed;

    target.group.position.set(x, groundY, z);
    target.group.rotation.set(0, yaw, 0);
    target.group.scale.set(scaleXZ, scaleY, scaleXZ);
    target.group.visible = true;

    const pal = BOLT_PALETTES[variant];
    setClampedColor(target.sheathMat.uniforms.uDarkCore.value as THREE.Color, pal.darkCore);
    setClampedColor(target.sheathMat.uniforms.uRimColor.value as THREE.Color, pal.rimGlow);
    target.sheathMat.uniforms.uSeed.value = seed;
    target.sheathMat.uniforms.uReveal.value = 0.25;
    target.sheathMat.uniforms.uIntensity.value = 0.85;

    setClampedColor(target.spineMat.uniforms.uSpineColor.value as THREE.Color, pal.spineCore);
    setClampedColor(target.spineMat.uniforms.uRimColor.value as THREE.Color, pal.rimGlow);
    target.spineMat.uniforms.uSeed.value = seed;
    target.spineMat.uniforms.uReveal.value = 0.25;
    target.spineMat.uniforms.uIntensity.value = 0.9;

    setClampedColor(target.scorchMat.uniforms.uCharColor.value as THREE.Color, pal.scorchChar);
    setClampedColor(target.scorchMat.uniforms.uArcColor.value as THREE.Color, pal.scorchArc);
    target.scorchMat.uniforms.uSeed.value = seed;
    target.scorchMat.uniforms.uRingPos.value = 0.16;
    target.scorchMat.uniforms.uIntensity.value = 0.0;

    const invXZ = 1 / scaleXZ;
    target.scorchMesh.scale.set(0.8 * invXZ, 1, 0.8 * invXZ);

    return true;
  }

  // ---- Per-Frame Update (Zero Heap Allocations) ---------------------------

  update(
    dt: number,
    time: number,
    seed: number,
    clock: number,
    px: number,
    py: number,
    pz: number,
    dim: number,
    biomeId: number,
    anchors?: readonly WaystoneAnchor[],
    groundY?: number,
  ): void {
    const safeDt = dt > 0 && Number.isFinite(dt) ? Math.min(dt, 0.1) : 0;
    const safeTime = Number.isFinite(time) ? time : 0;

    // 1. Sample deterministic weather state directly into pre-allocated `this.state`
    sampleWeatherState(seed, clock, dim, biomeId, this.override, this.state);

    // Smoothly damp sky darkening factor
    const damp = safeDt > 0 ? Math.min(1, safeDt * 2.2) : 1;
    this._skyDarkening = clamp(
      this._skyDarkening + (this.state.skyDarkening - this._skyDarkening) * damp,
      0,
      1,
    );

    // 2. Update instanced directional squall streaks
    this.updateSquall(safeDt, safeTime, px, py, pz);

    // 3. Auto-spawn & animate forked 3D lightning bolts
    const baseGroundY = groundY !== undefined && Number.isFinite(groundY) ? groundY : py - 1.6;
    this.updateLightning(safeDt, safeTime, seed, clock, px, baseGroundY, pz, dim);

    // 4. Update distant Waystone Leyline sky-ribbons
    this.updateLeylines(safeTime, px, pz, anchors);
  }

  private seedSquallVolume(px: number, py: number, pz: number): void {
    const cy = py + 2.0;
    for (let i = 0; i < SQUALL_INSTANCE_COUNT; i++) {
      this.sqX[i] = px + (hash01(i, 101, 1, 0x6a19) - 0.5) * SQUALL_VOL_X;
      this.sqY[i] = cy + (hash01(i, 211, 2, 0x6a19) - 0.5) * SQUALL_VOL_Y;
      this.sqZ[i] = pz + (hash01(i, 307, 3, 0x6a19) - 0.5) * SQUALL_VOL_Z;
    }
    this.squallInitialized = true;
    this.lastSquallPx = px;
    this.lastSquallPy = py;
    this.lastSquallPz = pz;
  }

  private updateSquall(dt: number, time: number, px: number, py: number, pz: number): void {
    const intensity = this.state.intensity;
    if (intensity < 0.02 || this.state.kind === 'clear') {
      this.squallMesh.visible = false;
      return;
    }

    if (
      !this.squallInitialized ||
      Math.abs(px - this.lastSquallPx) > SQUALL_VOL_X ||
      Math.abs(py - this.lastSquallPy) > SQUALL_VOL_Y ||
      Math.abs(pz - this.lastSquallPz) > SQUALL_VOL_Z
    ) {
      this.seedSquallVolume(px, py, pz);
    } else {
      this.lastSquallPx = px;
      this.lastSquallPy = py;
      this.lastSquallPz = pz;
    }

    const preset = SQUALL_PRESETS[this.state.kind];
    const cy = py + 2.0;
    const activeCount = Math.max(
      12,
      Math.min(SQUALL_INSTANCE_COUNT, Math.round(SQUALL_INSTANCE_COUNT * (0.25 + 0.75 * intensity))),
    );

    this.squallMesh.visible = true;
    this.squallMesh.count = activeCount;

    const u = this.squallMat.uniforms;
    (u.uCenter.value as THREE.Vector3).set(px, cy, pz);
    setClampedColor(u.uDarkRim.value as THREE.Color, preset.darkRim);
    setClampedColor(u.uCoreColor.value as THREE.Color, preset.coreColor);
    setClampedColor(u.uTipColor.value as THREE.Color, preset.tipColor);
    u.uOpacity.value = clamp(preset.opacity * smoothstep(0.02, 0.35, intensity), 0, 0.90);
    u.uTime.value = time;

    const baseWx = this.state.wx * preset.windMult;
    const baseWz = this.state.wz * preset.windMult;
    const fallBase = preset.fallSpeed;
    const swirlAmp = preset.swirlAmp;
    const swirlFreq = preset.swirlFreq;
    const waveY = preset.waveY;
    const widthBase = preset.width;
    const lengthBase = preset.length;
    const spinSpeed = preset.spinSpeed;

    const up = this._up;
    const dir = this._dir;
    const pos = this._pos;
    const scale = this._scale;
    const quat = this._quat;
    const quatSpin = this._quatSpin;
    const mat4 = this._mat4;

    for (let i = 0; i < activeCount; i++) {
      const ph = this.sqPhase[i];
      const sp = this.sqSpeed[i];
      const sc = this.sqScale[i];

      const swirlArg = time * swirlFreq + ph;
      const vx = baseWx * sp + Math.cos(swirlArg) * swirlAmp;
      const vz = baseWz * sp + Math.sin(swirlArg * 1.13 + ph * 0.5) * swirlAmp;
      const vy =
        fallBase * sp +
        (waveY > 0 ? Math.sin(time * (swirlFreq * 0.85) + ph * 1.7) * waveY : 0);

      // Integrate and seamlessly wrap inside 42x24x42 volume centered on (px, py + 2, pz)
      const relX = wrapRel(this.sqX[i] + vx * dt - px, SQUALL_HALF_X, SQUALL_VOL_X);
      const relY = wrapRel(this.sqY[i] + vy * dt - cy, SQUALL_HALF_Y, SQUALL_VOL_Y);
      const relZ = wrapRel(this.sqZ[i] + vz * dt - pz, SQUALL_HALF_Z, SQUALL_VOL_Z);

      let wx = px + relX;
      const wy = cy + relY;
      let wz = pz + relZ;

      // Enforce camera clearance >= 2.0 so streaks never clip the eye
      const camDx = wx - px;
      const camDy = wy - py;
      const camDz = wz - pz;
      const camDistSq = camDx * camDx + camDy * camDy + camDz * camDz;
      if (camDistSq < SQUALL_CAM_CLEAR_SQ) {
        const horiz = Math.hypot(camDx, camDz);
        if (horiz > 0.001) {
          const push = SQUALL_PUSH_RADIUS / horiz;
          wx = px + camDx * push;
          wz = pz + camDz * push;
        } else {
          wx = px + Math.cos(ph) * SQUALL_PUSH_RADIUS;
          wz = pz + Math.sin(ph) * SQUALL_PUSH_RADIUS;
        }
      }

      this.sqX[i] = wx;
      this.sqY[i] = wy;
      this.sqZ[i] = wz;

      // Align sculpted diamond/needle along normalized 3D velocity vector
      const vLen = Math.hypot(vx, vy, vz);
      if (vLen > 0.0001) {
        dir.set(vx / vLen, vy / vLen, vz / vLen);
      } else {
        dir.set(0, -1, 0);
      }

      if (dir.y < -0.9995) {
        quat.set(1, 0, 0, 0);
      } else {
        quat.setFromUnitVectors(up, dir);
      }

      if (spinSpeed > 0) {
        quatSpin.setFromAxisAngle(up, time * spinSpeed * sp + ph);
        quat.multiply(quatSpin);
      }

      // Subtle velocity stretch for fast wind streaks
      const speedStretch = 1 + clamp((vLen - 6) * 0.015, 0, 0.35);
      pos.set(wx, wy, wz);
      scale.set(widthBase * sc, lengthBase * sc * speedStretch, widthBase * sc);
      mat4.compose(pos, quat, scale);
      this.squallMesh.setMatrixAt(i, mat4);
    }

    this.squallMesh.instanceMatrix.needsUpdate = true;
  }

  private updateLightning(
    dt: number,
    time: number,
    seed: number,
    clock: number,
    px: number,
    groundY: number,
    pz: number,
    dim: number,
  ): void {
    const cadence = this.state.lightningCadence;
    if (cadence > 0) {
      this.lightningCooldown -= dt;
      if (this.lightningCooldown <= 0) {
        const seq = ++this.strikeSeq;
        const clockKey = Math.floor(clock * 1000) | 0;
        const ang = hash01(seed, seq, clockKey, 0x51a7) * TAU;
        const dist = lerp(20, 56, hash01(seed, seq, 17, 0x9b31));
        const bx = px + Math.cos(ang) * dist;
        const bz = pz + Math.sin(ang) * dist;
        const variant: BoltVariant =
          this.state.kind === 'rift_squall' || dim === 2 ? 'rift' : 'storm';

        this.triggerLightning(bx, groundY, bz, variant);

        const baseInterval = 1 / Math.max(0.05, cadence);
        const jitter = lerp(0.62, 1.38, hash01(seed, seq, 41, 0xc317));
        this.lightningCooldown = clamp(baseInterval * jitter, 0.85, 16.0);
      }
    } else {
      // Ready to strike promptly once storm resumes
      this.lightningCooldown = Math.min(this.lightningCooldown, 1.1);
    }

    let peakEnv = 0;
    for (let i = 0; i < this.bolts.length; i++) {
      const slot = this.bolts[i];
      if (!slot.active) continue;

      slot.age += dt;
      if (slot.age >= slot.duration) {
        slot.active = false;
        slot.group.visible = false;
        continue;
      }

      const env = boltFlashEnvelope(slot.age, slot.duration);
      if (env > peakEnv) peakEnv = env;

      const reveal = clamp(slot.age / 0.032, 0.25, 1.0);
      const touchdown = smoothstep(0.85, 1.0, reveal);
      const tNorm = clamp(slot.age / slot.duration, 0, 1);
      const ringEase = 1 - Math.pow(1 - tNorm, 2.4);

      slot.sheathMat.uniforms.uTime.value = time;
      slot.sheathMat.uniforms.uReveal.value = reveal;
      slot.sheathMat.uniforms.uIntensity.value = env;

      slot.spineMat.uniforms.uTime.value = time;
      slot.spineMat.uniforms.uReveal.value = reveal;
      slot.spineMat.uniforms.uIntensity.value = env;

      // Ground scorch ring erupts on touchdown and expands 0.8 -> 6.8 blocks cleanly as bolt flashes & fades
      const scorchRadius = lerp(0.8, 6.8, ringEase);
      const invXZ = 1 / slot.scaleXZ;
      slot.scorchMesh.scale.set(scorchRadius * invXZ, 1, scorchRadius * invXZ);
      slot.scorchMat.uniforms.uTime.value = time;
      slot.scorchMat.uniforms.uRingPos.value = lerp(0.18, 0.92, ringEase);
      slot.scorchMat.uniforms.uIntensity.value =
        touchdown * clamp(env * 0.85 + (1 - tNorm) * 0.25, 0, 1);
    }

    // Crisp peak flash strictly capped at <= 0.28, decays cleanly to 0
    const targetFlash = clamp(peakEnv * 0.26, 0, 0.28);
    if (targetFlash >= this._lightningFlash) {
      this._lightningFlash = targetFlash;
    } else {
      this._lightningFlash = Math.max(0, this._lightningFlash - dt * 1.9);
      if (this._lightningFlash < targetFlash) this._lightningFlash = targetFlash;
    }
  }

  private updateLeylines(
    time: number,
    px: number,
    pz: number,
    anchors?: readonly WaystoneAnchor[],
  ): void {
    if (!anchors || anchors.length === 0) {
      for (let i = 0; i < this.leylines.length; i++) {
        const s = this.leylines[i];
        s.active = false;
        s.group.visible = false;
      }
      return;
    }

    // Select up to LEYLINE_POOL_SIZE closest anchors within 380 blocks (zero allocations)
    let picked = 0;
    const bestIdx = this.bestIdx;
    const bestDistSq = this.bestDistSq;

    for (let i = 0; i < anchors.length; i++) {
      const a = anchors[i];
      const dx = a.x - px;
      const dz = a.z - pz;
      const dSq = dx * dx + dz * dz;
      if (dSq > LEYLINE_MAX_DIST_SQ) continue;

      if (picked < LEYLINE_POOL_SIZE) {
        let pos = picked++;
        while (pos > 0 && dSq < bestDistSq[pos - 1]) {
          bestIdx[pos] = bestIdx[pos - 1];
          bestDistSq[pos] = bestDistSq[pos - 1];
          pos--;
        }
        bestIdx[pos] = i;
        bestDistSq[pos] = dSq;
      } else if (dSq < bestDistSq[LEYLINE_POOL_SIZE - 1]) {
        let pos = LEYLINE_POOL_SIZE - 1;
        while (pos > 0 && dSq < bestDistSq[pos - 1]) {
          bestIdx[pos] = bestIdx[pos - 1];
          bestDistSq[pos] = bestDistSq[pos - 1];
          pos--;
        }
        bestIdx[pos] = i;
        bestDistSq[pos] = dSq;
      }
    }

    for (let i = 0; i < LEYLINE_POOL_SIZE; i++) {
      const slot = this.leylines[i];
      if (i >= picked) {
        slot.active = false;
        slot.group.visible = false;
        continue;
      }

      const anchor = anchors[bestIdx[i]];
      const dist = Math.sqrt(bestDistSq[i]);

      // Graceful distance opacity envelope:
      // softly attenuated right on top of the Waystone, glorious across 22..260 blocks, horizon fade 260..380
      let distAlpha: number;
      if (dist < 14) {
        distAlpha = lerp(0.22, 0.34, dist / 14);
      } else if (dist < 24) {
        distAlpha = lerp(0.34, 1.0, smoothstep(14, 24, dist));
      } else if (dist <= 260) {
        distAlpha = 1.0;
      } else {
        distAlpha = 1.0 - smoothstep(260, LEYLINE_MAX_DIST, dist);
      }

      if (distAlpha < 0.015) {
        slot.active = false;
        slot.group.visible = false;
        continue;
      }

      slot.active = true;
      slot.group.visible = true;
      slot.group.position.set(anchor.x, anchor.y + 4, anchor.z);

      // Apply palette when anchor kind changes (or first bind)
      if (slot.kind !== anchor.kind) {
        slot.kind = anchor.kind;
        const pal = LEYLINE_PALETTES[anchor.kind];
        setClampedColor(slot.matRibbonA.uniforms.uCoreColor.value as THREE.Color, pal.core);
        setClampedColor(slot.matRibbonA.uniforms.uRibbonColor.value as THREE.Color, pal.ribbonA);
        setClampedColor(slot.matRibbonA.uniforms.uRimColor.value as THREE.Color, pal.ribbonB);

        setClampedColor(slot.matRibbonB.uniforms.uCoreColor.value as THREE.Color, pal.core);
        setClampedColor(slot.matRibbonB.uniforms.uRibbonColor.value as THREE.Color, pal.ribbonB);
        setClampedColor(slot.matRibbonB.uniforms.uRimColor.value as THREE.Color, pal.ribbonA);

        setClampedColor(slot.matThread.uniforms.uCoreColor.value as THREE.Color, pal.core);
        setClampedColor(slot.matThread.uniforms.uThreadColor.value as THREE.Color, pal.thread);

        for (let h = 0; h < slot.halos.length; h++) {
          const hm = slot.halos[h].mat;
          setClampedColor(hm.uniforms.uCoreColor.value as THREE.Color, pal.core);
          setClampedColor(hm.uniforms.uHaloColor.value as THREE.Color, pal.halo);
        }
      }

      // Counter-twisting twin helical ribbons
      slot.ribbonA.rotation.y = time * 0.24 + slot.phase;
      slot.ribbonB.rotation.y = -time * 0.18 - slot.phase;

      slot.matRibbonA.uniforms.uTime.value = time;
      slot.matRibbonA.uniforms.uOpacity.value = distAlpha;

      slot.matRibbonB.uniforms.uTime.value = time;
      slot.matRibbonB.uniforms.uOpacity.value = distAlpha * 0.92;

      slot.matThread.uniforms.uTime.value = time;
      slot.matThread.uniforms.uOpacity.value = distAlpha * 0.96;

      // 3 slowly ascending beveled halo rings drifting smoothly upward along the double helix
      for (let h = 0; h < slot.halos.length; h++) {
        const entry = slot.halos[h];
        const raw = time * 0.062 + h / LEYLINE_HALOS_PER_SLOT + slot.phase * 0.17;
        const frac = raw - Math.floor(raw);
        const y = lerp(6, LEYLINE_HEIGHT - 13, frac);
        const ringFade = smoothstep(0.0, 0.14, frac) * (1.0 - smoothstep(0.76, 1.0, frac));
        const ringScale = lerp(0.88, 1.12, Math.sin(frac * Math.PI)) * (1.0 - 0.24 * frac);

        entry.mesh.position.y = y;
        entry.mesh.rotation.y = time * (0.42 + h * 0.16) * (h % 2 === 0 ? 1 : -1);
        entry.mesh.rotation.x = Math.sin(time * 0.55 + h * 2.1 + slot.phase) * 0.12;
        entry.mesh.scale.set(ringScale, 1, ringScale);

        entry.mat.uniforms.uTime.value = time;
        entry.mat.uniforms.uOpacity.value = distAlpha * ringFade * 0.88;
      }
    }
  }

  // ---- Lifecycle Cleanup --------------------------------------------------

  clear(): void {
    for (let i = 0; i < this.bolts.length; i++) {
      const s = this.bolts[i];
      s.active = false;
      s.age = 0;
      s.group.visible = false;
    }
    for (let i = 0; i < this.leylines.length; i++) {
      const s = this.leylines[i];
      s.active = false;
      s.group.visible = false;
    }
    this.squallMesh.visible = false;
    this.squallInitialized = false;
    this._skyDarkening = 0;
    this._lightningFlash = 0;
    this.lightningCooldown = 1.4;
  }

  dispose(): void {
    this.clear();
    this.scene.remove(this.group);
    for (let i = 0; i < this.ownedGeos.length; i++) {
      this.ownedGeos[i].dispose();
    }
    this.ownedGeos.length = 0;
    for (let i = 0; i < this.ownedMats.length; i++) {
      this.ownedMats[i].dispose();
    }
    this.ownedMats.length = 0;
  }
}
