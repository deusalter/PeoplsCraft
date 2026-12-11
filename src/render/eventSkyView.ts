// Sculpted 3D World Event Celestial Sky Architectures:
// 1. `blood_eclipse` (Blood-Eclipse Surge): Cratered obsidian-crimson lunar sphere, GLSL dark-core
//    + blood-crimson HDR eclipse corona disc, 12 curved plasma-ribbon corona prominences, 2 tilted
//    concentric beveled astrolabe halo rings with 8 orbiting faceted crimson shard satellites, and
//    44 rising faceted crimson ash & eclipse motes.
// 2. `solar_flare` (Solar-Flare Tempest): Hammered dark-bronze solar crucible orb, gilded corona
//    halo shader, twin counter-rotating sculpted sun-forged filigree rings with curved armor plates
//    and flared sun-crown horns, 8 colossal sweeping coronal plasma flux arches across the sky dome,
//    and 48 orbiting/cascading faceted solar ember shards.
// 3. `astral_convergence` (Astral Rift Convergence): 5 floating jagged fractured violet-cyan sky
//    rift tears (1 colossal central zenith tear + 4 flanking sky tears with sculpted obsidian fang
//    frames), 3 tilted gyroscopic obsidian-crystal monolith rings (18 lofted hexagonal obelisks with
//    glowing crystal seam crowns), 10 converging curved harmonic filaments, and 40 drifting astral
//    diamond shards.
//
// Strictly uses NormalBlending across all materials, custom sculpted BufferGeometry everywhere,
// and finite HDR color channels clamped <= 2.2 both in TypeScript and inside GLSL shaders.
import * as THREE from 'three';
import { clamp, hash01, lerp, smoothstep } from '../core/noise';
import {
  bakeSculptedGeo,
  buildCurvedHornGeo,
  buildCurvedPlateGeo,
  buildLoftedArmorGeo,
  easeOutExpo,
  setClampedRGB,
  type LoftRing,
  type RGB,
} from './bossRig';

export type EventSkyId = 'blood_eclipse' | 'solar_flare' | 'astral_convergence' | '';

export interface EventSkyAtmosphere {
  intensity: number;
  letterbox: number;
  flash: number;
  flashColor?: [number, number, number];
  bloomBoost: number;
  zenith: [number, number, number];
  horizon: [number, number, number];
  skyLight: [number, number, number];
  lightColor: [number, number, number];
  aurora: [number, number, number];
  tint: [number, number, number];
  vignetteBoost: number;
}

const RAMP_IN_SEC = 1.2;
const DISSOLVE_OUT_SEC = 1.6;
const FLASH_DECAY_SEC = 0.45;
const ACTIVATION_FLASH_PEAK = 0.22;
const MAX_HDR = 2.15;

// Sculpted celestial vertex-bake palettes (dark obsidian / bronze cores + crisp grazing rims)
const BLOOD_MOON_BASE: RGB = [0.058, 0.012, 0.022];
const BLOOD_MOON_RIM: RGB = [0.68, 0.11, 0.16];
const BLOOD_METAL_BASE: RGB = [0.072, 0.024, 0.036];
const BLOOD_METAL_RIM: RGB = [0.58, 0.16, 0.22];

const SOLAR_CORE_BASE: RGB = [0.105, 0.044, 0.016];
const SOLAR_CORE_RIM: RGB = [0.92, 0.54, 0.14];
const SOLAR_FILIGREE_BASE: RGB = [0.18, 0.095, 0.032];
const SOLAR_FILIGREE_RIM: RGB = [1.0, 0.74, 0.26];

const ASTRAL_OBSIDIAN_BASE: RGB = [0.052, 0.046, 0.098];
const ASTRAL_OBSIDIAN_RIM: RGB = [0.42, 0.34, 0.78];
const ASTRAL_FANG_BASE: RGB = [0.048, 0.038, 0.088];
const ASTRAL_FANG_RIM: RGB = [0.36, 0.64, 0.88];

const scratchColor = new THREE.Color();
const dummyObj = new THREE.Object3D();

function normalizeEventId(id: string): EventSkyId {
  if (id === 'blood_eclipse' || id === 'solar_flare' || id === 'astral_convergence') {
    return id;
  }
  return '';
}

function detRand(a: number, b: number): number {
  return hash01(a, b, 17, 90210);
}

function makeClampedColor(r: number, g: number, b: number, maxVal = MAX_HDR): THREE.Color {
  const c = new THREE.Color();
  setClampedRGB(c, r, g, b, Math.min(maxVal, 2.2));
  return c;
}

function sphericalSkyPos(dist: number, elevDeg: number, azimDeg: number): [number, number, number] {
  const elev = (elevDeg * Math.PI) / 180;
  const azim = (azimDeg * Math.PI) / 180;
  const horiz = dist * Math.cos(elev);
  return [
    Math.sin(azim) * horiz,
    Math.sin(elev) * dist,
    -Math.cos(azim) * horiz,
  ];
}

// ============================================================================
// Custom GLSL Shaders (NormalBlending Only, Dark-Core + Clamped HDR <= 2.15)
// ============================================================================

const SKY_QUAD_VERT = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const BLOOD_CORONA_FRAG = /* glsl */ `
uniform vec3 uCoreColor;
uniform vec3 uRimColor;
uniform vec3 uFlareColor;
uniform float uTime;
uniform float uProgress;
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
  float a = hash21(i);
  float b = hash21(i + vec2(1.0, 0.0));
  float c = hash21(i + vec2(0.0, 1.0));
  float d = hash21(i + vec2(1.0, 1.0));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}

float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.54;
  for (int i = 0; i < 3; i++) {
    v += a * vnoise(p);
    p = p * 2.08 + vec2(7.3, 13.7);
    a *= 0.5;
  }
  return v;
}

void main() {
  vec2 p = (vUv - 0.5) * 2.0;
  float r = length(p);
  if (r > 1.0) discard;

  float ang = atan(p.y, p.x);
  float pulse = 0.92 + 0.08 * sin(uTime * 1.9 + uProgress * 6.2831);

  // Darkened crimson-obsidian umbra inside the eclipsed disc
  float lunarEdge = 0.46;
  float umbraMask = 1.0 - smoothstep(lunarEdge - 0.04, lunarEdge + 0.015, r);

  // Razor-sharp crimson eclipse ring + solar-lunar prominence streamers
  float nRay = fbm(vec2(ang * 3.8 + uTime * 0.16, r * 4.5 - uTime * 0.55));
  float nFine = fbm(vec2(ang * 8.5 - uTime * 0.24, r * 6.2 - uTime * 0.82));
  float rays = pow(clamp(nRay * 0.68 + nFine * 0.45, 0.0, 1.0), 2.1);

  float rimDist = abs(r - (lunarEdge + 0.02));
  float sharpRim = exp(-rimDist * 26.0);
  float outerHalo = smoothstep(lunarEdge - 0.01, lunarEdge + 0.05, r) *
                    (1.0 - smoothstep(lunarEdge + 0.06, 0.98, r));
  float streamers = outerHalo * (0.34 + 0.92 * rays) * (1.0 - smoothstep(0.62, 0.99, r));

  // Asymmetric diamond-ring eclipse glint on upper-right limb
  float beadAng = ang - 0.72 - sin(uTime * 0.35) * 0.08;
  float bead = exp(-pow(abs(atan(sin(beadAng), cos(beadAng))) * 3.4, 2.0)) *
               exp(-pow((r - (lunarEdge + 0.025)) * 18.0, 2.0));

  float edgeMask = clamp(sharpRim * 1.15 + streamers * 0.85 + bead * 0.95, 0.0, 1.0);
  vec3 darkUmbra = uCoreColor * (0.45 + 0.35 * nRay);
  vec3 crimsonEdge = mix(uRimColor, uFlareColor, clamp(sharpRim * 0.55 + bead * 0.8, 0.0, 1.0)) * pulse;
  vec3 col = mix(darkUmbra, crimsonEdge, smoothstep(0.08, 0.72, edgeMask));
  col = min(col, vec3(2.1));

  float alpha = clamp(umbraMask * 0.88 + edgeMask * 0.92, 0.0, 0.96) *
                (1.0 - smoothstep(0.86, 1.0, r)) * clamp(uOpacity, 0.0, 1.0);
  if (alpha < 0.01) discard;
  gl_FragColor = vec4(col, alpha);
}
`;

const BLOOD_TENDRIL_FRAG = /* glsl */ `
uniform vec3 uCoreColor;
uniform vec3 uRimColor;
uniform vec3 uTipColor;
uniform float uTime;
uniform float uOpacity;
uniform float uPhase;
varying vec2 vUv;

void main() {
  float across = abs(vUv.x - 0.5) * 2.0; // 0 at center spine, 1 at edge
  float along = vUv.y;                   // 0 at lunar limb, 1 at prominence tip

  float flow = sin(along * 11.0 - uTime * 3.4 + uPhase) * 0.5 + 0.5;
  float ripple = sin(along * 22.0 - uTime * 5.2 - uPhase * 1.7) * 0.5 + 0.5;

  float baseFade = smoothstep(0.0, 0.14, along);
  float tipFade = 1.0 - smoothstep(0.58, 1.0, along);
  float widthFade = 1.0 - smoothstep(0.74, 1.0, across);

  // Dark blood-void center spine framed by searing molten scarlet-orange HDR rims
  float rimBand = smoothstep(0.30, 0.84, across) * widthFade;
  float vein = pow(max(flow * 0.65 + ripple * 0.35, 0.0001), 3.0) * (1.0 - across * 0.45);
  float edgeMask = clamp(rimBand * 1.15 + vein * 0.52 + smoothstep(0.55, 0.92, along) * 0.35, 0.0, 1.0);

  vec3 darkSpine = uCoreColor * (0.42 + 0.25 * flow);
  vec3 hotRim = mix(uRimColor, uTipColor, smoothstep(0.25, 0.90, along) * 0.68 + rimBand * 0.25);
  vec3 col = mix(darkSpine, hotRim, smoothstep(0.16, 0.78, edgeMask));
  col = min(col, vec3(2.1));

  float alpha = baseFade * tipFade * widthFade * mix(0.68, 0.95, edgeMask) * clamp(uOpacity, 0.0, 1.0);
  if (alpha < 0.01) discard;
  gl_FragColor = vec4(col, alpha);
}
`;

const SOLAR_CORONA_FRAG = /* glsl */ `
uniform vec3 uCoreColor;
uniform vec3 uRimColor;
uniform vec3 uFlareColor;
uniform float uTime;
uniform float uProgress;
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
  if (r > 1.0) discard;

  float ang = atan(p.y, p.x);
  float coreR = 0.40;
  float coreMask = 1.0 - smoothstep(coreR - 0.03, coreR + 0.02, r);

  // Hammered gilded solar mandala & radial magnetic prominences
  float n1 = vnoise(vec2(ang * 5.0 + uTime * 0.28, r * 5.5 - uTime * 0.85));
  float n2 = vnoise(vec2(ang * 11.0 - uTime * 0.42, r * 8.0 - uTime * 1.25));
  float spokes = pow(max(0.0, cos(ang * 12.0 + uTime * 0.35 + n1 * 1.4) * 0.5 + 0.5), 3.0);

  float rimRing = exp(-abs(r - (coreR + 0.022)) * 28.0);
  float outerFiligree = (1.0 - smoothstep(0.005, 0.018, abs(r - 0.58))) *
                        (0.45 + 0.55 * smoothstep(0.25, 0.88, cos(ang * 24.0 - uTime * 0.72)));
  float flareFan = smoothstep(coreR, coreR + 0.06, r) * (1.0 - smoothstep(0.56, 0.99, r)) *
                   (0.28 + 0.52 * spokes + 0.42 * n2);

  float edgeMask = clamp(rimRing * 1.22 + outerFiligree * 0.88 + flareFan * 0.82, 0.0, 1.0);
  float breath = 0.94 + 0.06 * sin(uTime * 2.4 + uProgress * 6.2831);

  vec3 darkBronze = uCoreColor * (0.48 + 0.26 * n1);
  vec3 goldRim = mix(uRimColor, uFlareColor, clamp(rimRing * 0.6 + spokes * 0.4, 0.0, 1.0)) * breath;
  vec3 col = mix(darkBronze, goldRim, smoothstep(0.10, 0.74, edgeMask));
  col = min(col, vec3(2.12));

  float alpha = clamp(coreMask * 0.86 + edgeMask * 0.90, 0.0, 0.95) *
                (1.0 - smoothstep(0.84, 1.0, r)) * clamp(uOpacity, 0.0, 1.0);
  if (alpha < 0.01) discard;
  gl_FragColor = vec4(col, alpha);
}
`;

const CORONAL_ARCH_FRAG = /* glsl */ `
uniform vec3 uCoreColor;
uniform vec3 uGoldColor;
uniform vec3 uFlameColor;
uniform float uTime;
uniform float uOpacity;
uniform float uPhase;
varying vec2 vUv;

void main() {
  // vUv.x wraps around the 4-sided faceted arch ribbon; fold symmetrically to isolate dark core vs edges
  float f = abs(fract(vUv.x * 2.0) - 0.5) * 2.0; // 0 along core face, 1 along sharp chamfer ridges
  float along = vUv.y;

  float endFade = smoothstep(0.0, 0.14, along) * (1.0 - smoothstep(0.86, 1.0, along));
  if (endFade < 0.01) discard;

  float wave1 = sin(along * 18.0 - uTime * 3.8 + uPhase) * 0.5 + 0.5;
  float wave2 = sin(along * 31.0 + uTime * 2.6 - uPhase * 1.3 + vUv.x * 6.2831) * 0.5 + 0.5;
  float fluxPulse = pow(max(wave1 * 0.62 + wave2 * 0.38, 0.0001), 2.6);

  // Dark scorched-amber interior core + razor-sharp scrolling molten-gold & flame-orange HDR edge bands
  float edgeBand = smoothstep(0.46, 0.92, f);
  float innerStreak = pow(max(1.0 - f, 0.0), 3.2) * fluxPulse * 0.48;
  float rimAmt = clamp(edgeBand * (0.85 + 0.35 * wave1) + innerStreak, 0.0, 1.0);

  vec3 scorchedCore = uCoreColor * (0.44 + 0.24 * wave2);
  vec3 moltenEdge = mix(uFlameColor, uGoldColor, clamp(edgeBand * 0.65 + wave1 * 0.35, 0.0, 1.0));
  vec3 col = mix(scorchedCore, moltenEdge, smoothstep(0.16, 0.78, rimAmt));
  col = min(col, vec3(2.1));

  float alpha = endFade * mix(0.64, 0.94, rimAmt) * clamp(uOpacity, 0.0, 1.0);
  if (alpha < 0.01) discard;
  gl_FragColor = vec4(col, alpha);
}
`;

const ASTRAL_RIFT_FRAG = /* glsl */ `
uniform vec3 uCoreColor;
uniform vec3 uVioletColor;
uniform vec3 uCyanColor;
uniform float uTime;
uniform float uOpacity;
uniform float uPhase;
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
    p = p * 2.12 + vec2(5.7, 9.3);
    a *= 0.5;
  }
  return v;
}

void main() {
  float px = (vUv.x - 0.5) * 2.0; // -1..1 across tear
  float py = (vUv.y - 0.5) * 2.0; // -1..1 along tear height
  float ay = abs(py);
  if (ay >= 0.99) discard;

  // Jagged fractured spindle silhouette
  float crackJig = (fbm(vec2(py * 5.2 + uPhase, uTime * 1.15)) - 0.5) * 0.24;
  float widthProfile = pow(max(0.0, 1.0 - ay * ay), 1.35);
  float distFromEdge = widthProfile - abs(px - crackJig * widthProfile);
  if (distFromEdge < 0.0) discard;

  float edgeNorm = clamp(distFromEdge / max(0.08, widthProfile), 0.0, 1.0);

  // Swirling cosmic-void interior with subtle deep-space dimensional veins
  float voidN = fbm(vec2(px * 3.2 - uTime * 0.45, py * 6.5 - uTime * 0.95 + uPhase));
  float starSpark = pow(max(0.0, vnoise(vec2(px * 18.0 + uPhase, py * 26.0 - uTime * 0.6))), 9.0);

  // Double-layered electric violet + crackle cyan HDR perimeter
  float crackle = fbm(vec2(py * 14.0 - uTime * 3.8 + uPhase, px * 8.0 + uTime * 2.1));
  float outerCyan = (1.0 - smoothstep(0.0, 0.22, edgeNorm)) * (0.72 + 0.55 * crackle);
  float innerViolet = smoothstep(0.06, 0.24, edgeNorm) * (1.0 - smoothstep(0.24, 0.56, edgeNorm));
  float centerBolt = exp(-abs(px - crackJig * 1.45) * 18.0) * smoothstep(0.1, 0.5, crackle) * 0.55;

  float rimMask = clamp(outerCyan * 1.2 + innerViolet * 0.92 + centerBolt, 0.0, 1.0);
  vec3 voidCore = uCoreColor * (0.36 + 0.34 * voidN) + uCyanColor * starSpark * 0.55;
  vec3 rimCol = mix(uVioletColor, uCyanColor, clamp(outerCyan * 0.85 + centerBolt * 0.5, 0.0, 1.0));
  vec3 col = mix(voidCore, rimCol, smoothstep(0.10, 0.75, rimMask));
  col = min(col, vec3(2.1));

  float tipPinch = 1.0 - smoothstep(0.84, 1.0, ay);
  float alpha = tipPinch * mix(0.86, 0.98, rimMask) * clamp(uOpacity, 0.0, 1.0);
  if (alpha < 0.01) discard;
  gl_FragColor = vec4(col, alpha);
}
`;

const ASTRAL_FILAMENT_FRAG = /* glsl */ `
uniform vec3 uCoreColor;
uniform vec3 uVioletColor;
uniform vec3 uCyanColor;
uniform float uTime;
uniform float uOpacity;
uniform float uPhase;
varying vec2 vUv;

void main() {
  float across = abs(vUv.x - 0.5) * 2.0;
  float along = vUv.y;

  float endFade = smoothstep(0.0, 0.12, along) * (1.0 - smoothstep(0.88, 1.0, along));
  float pulse = pow(max(0.0, sin(along * 16.0 - uTime * 4.4 + uPhase) * 0.5 + 0.5), 3.0);
  float rim = smoothstep(0.32, 0.88, across);
  float mask = clamp(rim * 0.92 + pulse * 0.65, 0.0, 1.0);

  vec3 col = mix(
    uCoreColor * 0.42,
    mix(uVioletColor, uCyanColor, clamp(pulse * 0.72 + rim * 0.35, 0.0, 1.0)),
    smoothstep(0.14, 0.78, mask)
  );
  col = min(col, vec3(2.1));

  float alpha = endFade * (1.0 - smoothstep(0.82, 1.0, across)) * mix(0.45, 0.92, mask) * clamp(uOpacity, 0.0, 1.0);
  if (alpha < 0.01) discard;
  gl_FragColor = vec4(col, alpha);
}
`;

// ============================================================================
// Procedural Sculpted Celestial Geometry Builders (Zero Raw Axis-Aligned Cubes)
// ============================================================================

/** Sculpted faceted lunar sphere with deterministic crater basins & mare ridges. */
function buildSculptedLunarSphereGeo(radius: number): THREE.BufferGeometry {
  const indexed = new THREE.SphereGeometry(radius, 32, 22);
  const pos = indexed.attributes.position as THREE.BufferAttribute;

  // Deterministic crater basin centers on the unit sphere
  const craters: readonly [number, number, number, number, number][] = [
    [0.34, 0.28, 0.89, 0.42, 0.052],
    [-0.46, -0.18, 0.87, 0.36, 0.045],
    [0.12, -0.52, 0.84, 0.31, 0.038],
    [-0.22, 0.62, 0.75, 0.28, 0.035],
    [0.74, -0.12, 0.66, 0.34, 0.042],
    [-0.68, 0.38, 0.62, 0.30, 0.036],
  ];

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const len = Math.hypot(x, y, z) || 1;
    const nx = x / len;
    const ny = y / len;
    const nz = z / len;

    // Layered trigonometric mare relief
    let disp =
      Math.sin(nx * 5.2 + ny * 3.7) * Math.cos(nz * 4.4 - nx * 2.1) * 0.022 +
      Math.sin(ny * 11.0 - nz * 8.5) * 0.009;

    for (let c = 0; c < craters.length; c++) {
      const [cx, cy, cz, cRad, cDepth] = craters[c];
      const d = Math.hypot(nx - cx, ny - cy, nz - cz);
      if (d < cRad * 1.25) {
        const u = d / cRad;
        if (u < 1) {
          // Concave crater bowl with raised crater rim collar
          const bowl = -Math.cos(u * Math.PI * 0.5) * cDepth;
          const rim = Math.exp(-Math.pow((u - 0.92) * 7.0, 2)) * cDepth * 0.48;
          disp += bowl + rim;
        } else {
          const skirt = Math.exp(-Math.pow((u - 1.0) * 5.5, 2)) * cDepth * 0.32;
          disp += skirt;
        }
      }
    }

    const r = radius * (1 + disp);
    pos.setXYZ(i, nx * r, ny * r, nz * r);
  }

  const geo = indexed.toNonIndexed();
  indexed.dispose();
  geo.computeVertexNormals();
  return bakeSculptedGeo(geo, BLOOD_MOON_BASE, BLOOD_MOON_RIM, {
    keyDir: [0.42, 0.68, 0.60],
    aoStrength: 0.34,
    rimPower: 1.55,
    rimStrength: 0.62,
    metallicSpec: 0.14,
  });
}

/** Sculpted hammered dark-bronze solar crucible sphere with forged equatorial collar ridges. */
function buildSolarCrucibleCoreGeo(radius: number): THREE.BufferGeometry {
  const indexed = new THREE.IcosahedronGeometry(radius, 3);
  const pos = indexed.attributes.position as THREE.BufferAttribute;

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const len = Math.hypot(x, y, z) || 1;
    const nx = x / len;
    const ny = y / len;
    const nz = z / len;

    const eqRidge = Math.exp(-Math.pow(ny * 6.5, 2)) * 0.048;
    const meridian = Math.pow(Math.abs(Math.cos(Math.atan2(nx, nz) * 6.0)), 6.0) * 0.032;
    const hammered =
      Math.sin(nx * 9.0 + nz * 7.0) * Math.cos(ny * 8.0) * 0.016;
    const r = radius * (1 + eqRidge + meridian + hammered);
    pos.setXYZ(i, nx * r, ny * r, nz * r);
  }

  const geo = indexed.toNonIndexed();
  indexed.dispose();
  geo.computeVertexNormals();
  return bakeSculptedGeo(geo, SOLAR_CORE_BASE, SOLAR_CORE_RIM, {
    keyDir: [0.32, 0.72, 0.62],
    aoStrength: 0.28,
    rimPower: 1.45,
    rimStrength: 0.78,
    metallicSpec: 0.42,
  });
}

/** Sculpted beveled hexagonal-section ring (astrolabe halos, solar filigree bands, monolith rings). */
function buildBeveledRingGeo(
  innerR: number,
  outerR: number,
  thickness: number,
  segs: number,
  base: RGB,
  rim: RGB,
): THREE.BufferGeometry {
  const midR = (innerR + outerR) * 0.5;
  const halfT = thickness * 0.5;
  // 6-vertex beveled diamond/hex cross-section profile: [radius, zOffset]
  const profile: readonly [number, number][] = [
    [innerR, 0],
    [lerp(innerR, midR, 0.55), halfT * 0.92],
    [lerp(midR, outerR, 0.55), halfT],
    [outerR, 0],
    [lerp(midR, outerR, 0.55), -halfT],
    [lerp(innerR, midR, 0.55), -halfT * 0.92],
  ];
  const pLen = profile.length;
  const positions: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i < segs; i++) {
    const a = (i / segs) * Math.PI * 2;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    // Subtle decorative scalloped fluting on outer rim
    const flute = 1 + Math.cos(a * 12) * 0.014;
    for (let p = 0; p < pLen; p++) {
      const pr = profile[p][0] * (p === 3 ? flute : 1);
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
  const geo = indexed.toNonIndexed();
  indexed.dispose();
  geo.computeVertexNormals();
  return bakeSculptedGeo(geo, base, rim, {
    keyDir: [0.38, 0.72, 0.58],
    aoStrength: 0.22,
    rimPower: 1.55,
    rimStrength: 0.58,
    metallicSpec: 0.36,
  });
}

/** Curved tapered plasma-ribbon geometry for Blood-Eclipse crimson corona prominences. */
function buildCoronaTendrilGeo(
  length: number,
  baseWidth: number,
  curveX: number,
  curveZ: number,
  segs = 14,
): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= segs; i++) {
    const v = i / segs;
    const y = v * length;
    const cx = curveX * Math.pow(v, 1.55) + Math.sin(v * Math.PI * 1.35) * baseWidth * 0.35;
    const cz = curveZ * Math.sin(v * Math.PI * 0.85);
    // Broad at lunar limb, flaring briefly, then tapering to a sharp flame point
    const halfW = baseWidth * 0.5 * Math.pow(1 - v, 0.92) * (0.78 + 0.38 * Math.sin(v * Math.PI * 0.65));
    const ridgeZ = halfW * 0.28;

    // 3 vertices across width (left edge, raised central ridge, right edge) for sculptural depth
    positions.push(cx - halfW, y, cz);
    positions.push(cx, y, cz + ridgeZ);
    positions.push(cx + halfW, y, cz);

    uvs.push(0, v, 0.5, v, 1, v);
  }

  for (let i = 0; i < segs; i++) {
    const a = i * 3;
    const b = (i + 1) * 3;
    indices.push(a, b, a + 1);
    indices.push(a + 1, b, b + 1);
    indices.push(a + 1, b + 1, a + 2);
    indices.push(a + 2, b + 1, b + 2);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/** Sweeping 4-sided diamond-section magnetic-flux arch spanning gracefully across the sky dome. */
function buildCoronalArchGeo(
  spanHalfWidth: number,
  apexHeight: number,
  baseY: number,
  ribbonRadius: number,
  archBowZ: number,
  segs = 28,
): THREE.BufferGeometry {
  const sides = 4;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const evalPt = (t: number): [number, number, number] => {
    const s = (t - 0.5) * 2; // -1..1
    const arch = Math.pow(Math.max(0, 1 - s * s), 0.82);
    const x = s * spanHalfWidth;
    const y = baseY + arch * apexHeight;
    const z = Math.sin(t * Math.PI) * archBowZ;
    return [x, y, z];
  };

  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const [cx, cy, cz] = evalPt(t);
    const [nx, ny, nz] = evalPt(Math.min(1, t + 0.02));
    const [px, py, pz] = evalPt(Math.max(0, t - 0.02));
    const tx = nx - px;
    const ty = ny - py;
    const tz = nz - pz;
    const tLen = Math.hypot(tx, ty, tz) || 1;
    const ux = tx / tLen;
    const uy = ty / tLen;
    const uz = tz / tLen;

    // Stable ribbon frame
    let bx = -uz;
    let by = 0;
    let bz = ux;
    const bLen = Math.hypot(bx, by, bz) || 1;
    bx /= bLen;
    bz /= bLen;
    const rx = by * uz - bz * uy;
    const ry = bz * ux - bx * uz;
    const rz = bx * uy - by * ux;

    const taper = 0.42 + 0.78 * Math.sin(t * Math.PI);
    const radW = ribbonRadius * taper;
    const radH = ribbonRadius * 0.46 * taper;

    for (let s = 0; s <= sides; s++) {
      const a = (s / sides) * Math.PI * 2;
      const ca = Math.cos(a) * radW;
      const sa = Math.sin(a) * radH;
      positions.push(
        cx + bx * ca + rx * sa,
        cy + by * ca + ry * sa,
        cz + bz * ca + rz * sa,
      );
      uvs.push(s / sides, t);
    }
  }

  const stride = sides + 1;
  for (let i = 0; i < segs; i++) {
    const rowA = i * stride;
    const rowB = (i + 1) * stride;
    for (let s = 0; s < sides; s++) {
      indices.push(rowA + s, rowB + s, rowA + s + 1);
      indices.push(rowA + s + 1, rowB + s, rowB + s + 1);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/** Sculpted jagged multi-segment diamond-spindle rift tear geometry with UV crack mapping. */
function buildRiftTearGeo(height: number, width: number, seed: number): THREE.BufferGeometry {
  const segsY = 14;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= segsY; i++) {
    const v = i / segsY;
    const py = (v - 0.5) * 2; // -1..1
    const y = py * height * 0.5;
    const envelope = Math.pow(Math.max(0, 1 - py * py), 0.72);
    const zig = (detRand(i * 17 + seed * 31, seed * 13) - 0.5) * width * 0.34 * envelope;
    const halfW = width * 0.5 * (0.14 + 0.96 * envelope);
    const depthBow = Math.sin(v * Math.PI) * width * 0.16;

    // 3 vertices across width to create a subtle dimensional prism fold
    positions.push(zig - halfW, y, -depthBow * 0.35);
    positions.push(zig, y, depthBow);
    positions.push(zig + halfW, y, -depthBow * 0.35);

    uvs.push(0, v, 0.5, v, 1, v);
  }

  for (let i = 0; i < segsY; i++) {
    const a = i * 3;
    const b = (i + 1) * 3;
    indices.push(a, b, a + 1);
    indices.push(a + 1, b, b + 1);
    indices.push(a + 1, b + 1, a + 2);
    indices.push(a + 2, b + 1, b + 2);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/** Sculpted tapered obsidian monolith obelisk using multi-ring lofted hexagonal cross-sections. */
function buildObsidianMonolithGeo(height: number, radius: number): THREE.BufferGeometry {
  const rings: LoftRing[] = [
    { y: -height * 0.50, rx: radius * 0.18, rz: radius * 0.18 },
    { y: -height * 0.34, rx: radius * 0.86, rz: radius * 0.72, frontCrest: radius * 0.16, sideFlare: 0.18 },
    { y: -height * 0.12, rx: radius * 0.64, rz: radius * 0.54, backCrest: radius * 0.12 },
    { y: height * 0.14, rx: radius * 1.02, rz: radius * 0.84, frontCrest: radius * 0.24, sideFlare: 0.26 },
    { y: height * 0.34, rx: radius * 0.56, rz: radius * 0.48, frontCrest: radius * 0.14 },
    { y: height * 0.52, rx: radius * 0.08, rz: radius * 0.08 },
  ];
  return buildLoftedArmorGeo(rings, 6, ASTRAL_OBSIDIAN_BASE, ASTRAL_OBSIDIAN_RIM, {
    aoStrength: 0.32,
    metallicSpec: 0.34,
  });
}

/** Sculpted faceted crystal seam crown nestled at the apex of each Astral obsidian monolith. */
function buildCrystalCrownGeo(height: number, radius: number): THREE.BufferGeometry {
  const rings: LoftRing[] = [
    { y: 0, rx: radius * 0.16, rz: radius * 0.16 },
    { y: height * 0.34, rx: radius * 0.92, rz: radius * 0.92, sideFlare: 0.22 },
    { y: height * 0.68, rx: radius * 0.54, rz: radius * 0.54 },
    { y: height, rx: radius * 0.05, rz: radius * 0.05 },
  ];
  return buildLoftedArmorGeo(rings, 6, [0.72, 0.84, 1.0], [1.0, 1.0, 1.0], {
    aoStrength: 0.08,
    metallicSpec: 0.55,
  });
}

/** Sculpted faceted diamond-spindle shard geometry for orbiting satellites, ash, embers, and shards. */
function buildFacetedShardGeo(
  height: number,
  radius: number,
  sides: number,
  base: RGB,
  rim: RGB,
): THREE.BufferGeometry {
  const rings: LoftRing[] = [
    { y: -height * 0.50, rx: radius * 0.06, rz: radius * 0.06 },
    { y: -height * 0.10, rx: radius * 0.88, rz: radius * 0.68, frontCrest: radius * 0.18, sideFlare: 0.20 },
    { y: height * 0.16, rx: radius * 1.0, rz: radius * 0.78, frontCrest: radius * 0.22 },
    { y: height * 0.50, rx: radius * 0.05, rz: radius * 0.05 },
  ];
  return buildLoftedArmorGeo(rings, sides, base, rim, {
    aoStrength: 0.16,
    metallicSpec: 0.42,
  });
}

/** Curved tapered harmonic filament connecting two 3D sky points with an upward arc bow. */
function buildHarmonicFilamentGeo(
  start: readonly [number, number, number],
  end: readonly [number, number, number],
  arcBow: number,
  halfWidth: number,
  segs = 18,
): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const dx = end[0] - start[0];
  const dy = end[1] - start[1];
  const dz = end[2] - start[2];
  const dLen = Math.hypot(dx, dy, dz) || 1;
  // Sideways ribbon vector perpendicular to chord and world up
  let sx = -dz / dLen;
  let sz = dx / dLen;
  const sLen = Math.hypot(sx, sz) || 1;
  sx /= sLen;
  sz /= sLen;

  for (let i = 0; i <= segs; i++) {
    const v = i / segs;
    const bow = Math.sin(v * Math.PI) * arcBow;
    const x = lerp(start[0], end[0], v);
    const y = lerp(start[1], end[1], v) + bow;
    const z = lerp(start[2], end[2], v);
    const w = halfWidth * (0.45 + 0.75 * Math.sin(v * Math.PI));

    positions.push(x - sx * w, y - w * 0.22, z - sz * w);
    positions.push(x, y + w * 0.30, z);
    positions.push(x + sx * w, y - w * 0.22, z + sz * w);

    uvs.push(0, v, 0.5, v, 1, v);
  }

  for (let i = 0; i < segs; i++) {
    const a = i * 3;
    const b = (i + 1) * 3;
    indices.push(a, b, a + 1);
    indices.push(a + 1, b, b + 1);
    indices.push(a + 1, b + 1, a + 2);
    indices.push(a + 2, b + 1, b + 2);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

// ============================================================================
// Internal Instance / Spec Records
// ============================================================================

interface MoteOrbitSpec {
  azim: number;
  elev: number;
  dist: number;
  riseSpeed: number;
  orbitSpeed: number;
  scale: number;
  spinSpeed: number;
  phase: number;
}

interface BloodSatelliteSpec {
  pivot: THREE.Group;
  body: THREE.Group;
  radius: number;
  baseAngle: number;
  speed: number;
  spinSpeed: number;
  phase: number;
}

interface BloodTendrilSpec {
  mesh: THREE.Mesh;
  mat: THREE.ShaderMaterial;
  baseAngle: number;
  baseTilt: number;
  phase: number;
}

interface SolarArchSpec {
  mesh: THREE.Mesh;
  mat: THREE.ShaderMaterial;
  baseRotY: number;
  baseRotX: number;
  phase: number;
}

interface AstralRiftSpec {
  group: THREE.Group;
  mat: THREE.ShaderMaterial;
  fangs: THREE.Group;
  basePos: readonly [number, number, number];
  bobAmp: number;
  phase: number;
}

interface AstralMonolithRingSpec {
  ringGroup: THREE.Group;
  obeliskPivots: THREE.Group[];
  spinSpeed: number;
  baseTiltX: number;
  baseTiltZ: number;
  phase: number;
}

// ============================================================================
// EventSkyView Implementation
// ============================================================================

export class EventSkyView {
  readonly root: THREE.Group;

  private readonly scene: THREE.Scene;
  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];
  private disposed = false;

  private _eventId: EventSkyId = '';
  private _renderEventId: EventSkyId = '';
  private _intensity = 0;
  private _progress = 0;
  private _flash = 0;
  private _dimHidden = false;
  private _anchorX = 0;
  private _anchorY = 0;
  private _anchorZ = 0;
  private _colorHex = 0;

  // --- 1. Blood-Eclipse Surge ---
  private readonly bloodGroup = new THREE.Group();
  private readonly bloodMoonFocal = new THREE.Group();
  private bloodLunarMesh!: THREE.Mesh;
  private bloodCoronaMat!: THREE.ShaderMaterial;
  private bloodOpaqueMats: THREE.MeshBasicMaterial[] = [];
  private bloodEmissiveMats: THREE.MeshBasicMaterial[] = [];
  private bloodRingInner!: THREE.Group;
  private bloodRingOuter!: THREE.Group;
  private readonly bloodTendrils: BloodTendrilSpec[] = [];
  private readonly bloodSatellites: BloodSatelliteSpec[] = [];
  private bloodMotesMesh!: THREE.InstancedMesh;
  private bloodMotesMat!: THREE.MeshBasicMaterial;
  private readonly bloodMotes: MoteOrbitSpec[] = [];

  // --- 2. Solar-Flare Tempest ---
  private readonly solarGroup = new THREE.Group();
  private readonly solarFocal = new THREE.Group();
  private solarCoreMesh!: THREE.Mesh;
  private solarCoronaMat!: THREE.ShaderMaterial;
  private solarFiligreeInner!: THREE.Group;
  private solarFiligreeOuter!: THREE.Group;
  private solarOpaqueMats: THREE.MeshBasicMaterial[] = [];
  private solarEmissiveMats: THREE.MeshBasicMaterial[] = [];
  private readonly solarArches: SolarArchSpec[] = [];
  private solarEmbersMesh!: THREE.InstancedMesh;
  private solarEmbersMat!: THREE.MeshBasicMaterial;
  private readonly solarEmbers: MoteOrbitSpec[] = [];

  // --- 3. Astral Rift Convergence ---
  private readonly astralGroup = new THREE.Group();
  private readonly astralFocal = new THREE.Group();
  private readonly astralRifts: AstralRiftSpec[] = [];
  private readonly astralMonolithRings: AstralMonolithRingSpec[] = [];
  private readonly astralFilamentMats: THREE.ShaderMaterial[] = [];
  private astralOpaqueMats: THREE.MeshBasicMaterial[] = [];
  private astralEmissiveMats: THREE.MeshBasicMaterial[] = [];
  private astralShardsMesh!: THREE.InstancedMesh;
  private astralShardsMat!: THREE.MeshBasicMaterial;
  private readonly astralShards: MoteOrbitSpec[] = [];

  constructor(scene: THREE.Scene) {
    this.scene = scene;
    this.root = new THREE.Group();
    this.root.name = 'EventSkyViewRoot';
    this.root.visible = false;
    this.root.frustumCulled = false;

    this.buildBloodEclipseSky();
    this.buildSolarFlareSky();
    this.buildAstralConvergenceSky();

    this.bloodGroup.visible = false;
    this.solarGroup.visible = false;
    this.astralGroup.visible = false;

    this.root.add(this.bloodGroup, this.solarGroup, this.astralGroup);
    this.scene.add(this.root);
  }

  get active(): boolean {
    return this._eventId !== '';
  }

  get eventId(): EventSkyId {
    return this._eventId;
  }

  get intensity(): number {
    return this._intensity;
  }

  get progress(): number {
    return this._progress;
  }

  sync(
    eventId: string,
    progress: number,
    x: number,
    y: number,
    z: number,
    colorHex: number,
  ): void {
    if (this.disposed) return;
    const normalized = normalizeEventId(eventId);
    if (normalized === '') {
      // Smoothly dissolve out over DISSOLVE_OUT_SEC when sync receives an empty eventId
      this._eventId = '';
      this._progress = 0;
      return;
    }

    const switching = this._eventId !== normalized;
    this._eventId = normalized;
    this._progress = clamp(Number.isFinite(progress) ? progress : 0, 0, 1);
    this._anchorX = Number.isFinite(x) ? x : 0;
    this._anchorY = Number.isFinite(y) ? y : 0;
    this._anchorZ = Number.isFinite(z) ? z : 0;
    this._colorHex = Number.isFinite(colorHex) && colorHex > 0 ? colorHex : 0;

    if (switching) {
      const wasOtherSky = this._renderEventId !== '' && this._renderEventId !== normalized;
      this._renderEventId = normalized;
      this._flash = ACTIVATION_FLASH_PEAK;
      if (wasOtherSky) {
        this._intensity = Math.min(this._intensity, 0.22);
      }
      this.applySyncAccentTint();
    }
  }

  clear(): void {
    this._eventId = '';
    this._renderEventId = '';
    this._intensity = 0;
    this._progress = 0;
    this._flash = 0;
    this.root.visible = false;
    this.bloodGroup.visible = false;
    this.solarGroup.visible = false;
    this.astralGroup.visible = false;
  }

  update(
    dt: number,
    time: number,
    camPos: { x: number; y: number; z: number },
    dim?: number,
  ): void {
    if (this.disposed) return;

    const safeDt = clamp(Number.isFinite(dt) ? dt : 0, 0, 0.25);
    const safeTime = Number.isFinite(time) ? time : 0;

    // World events run in Overworld (dim === 0); hide sky vault when in non-zero dimensions
    this._dimHidden = dim !== undefined && dim !== 0;

    if (this._flash > 0) {
      this._flash = Math.max(0, this._flash - (ACTIVATION_FLASH_PEAK / FLASH_DECAY_SEC) * safeDt);
    }

    if (this._eventId !== '') {
      this._renderEventId = this._eventId;
      if (!this._dimHidden) {
        this._intensity = Math.min(1, this._intensity + safeDt / RAMP_IN_SEC);
      }
    } else if (this._intensity > 0) {
      this._intensity = Math.max(0, this._intensity - safeDt / DISSOLVE_OUT_SEC);
      if (this._intensity <= 0.002) {
        this._intensity = 0;
        this._renderEventId = '';
      }
    }

    if (this._dimHidden || this._intensity <= 0.002 || this._renderEventId === '') {
      this.root.visible = false;
      this.bloodGroup.visible = false;
      this.solarGroup.visible = false;
      this.astralGroup.visible = false;
      return;
    }

    // Track camera so celestial structures act as a persistent sky vault well inside the 1400 far plane
    this.root.position.set(
      Number.isFinite(camPos.x) ? camPos.x : 0,
      Number.isFinite(camPos.y) ? camPos.y : 0,
      Number.isFinite(camPos.z) ? camPos.z : 0,
    );
    this.root.visible = true;

    const fade = easeOutExpo(this._intensity);

    this.bloodGroup.visible = this._renderEventId === 'blood_eclipse';
    this.solarGroup.visible = this._renderEventId === 'solar_flare';
    this.astralGroup.visible = this._renderEventId === 'astral_convergence';

    if (this.bloodGroup.visible) {
      this.updateBloodEclipse(safeTime, fade);
    } else if (this.solarGroup.visible) {
      this.updateSolarFlare(safeTime, fade);
    } else if (this.astralGroup.visible) {
      this.updateAstralConvergence(safeTime, fade);
    }
  }

  getAtmosphere(): EventSkyAtmosphere {
    const effInt = this._dimHidden ? 0 : clamp(this._intensity, 0, 1);
    const effFlash = this._dimHidden ? 0 : clamp(this._flash, 0, 0.25);
    const bloomBoost = clamp(effInt * 0.11 + effFlash * 0.12, 0, 0.14);

    if (effInt <= 0.002 && effFlash <= 0.002) {
      return {
        intensity: 0,
        letterbox: 0,
        flash: 0,
        bloomBoost: 0,
        zenith: [0, 0, 0],
        horizon: [0, 0, 0],
        skyLight: [0, 0, 0],
        lightColor: [0, 0, 0],
        aurora: [0, 0, 0],
        tint: [1, 1, 1],
        vignetteBoost: 0,
      };
    }

    if (this._renderEventId === 'blood_eclipse') {
      return {
        intensity: effInt,
        letterbox: 0,
        flash: effFlash,
        flashColor: [1.0, 0.14, 0.18],
        bloomBoost,
        zenith: [0.022, 0.003, 0.008],
        horizon: [0.24, 0.022, 0.032],
        skyLight: [0.20, 0.08, 0.09],
        lightColor: [0.64, 0.16, 0.18],
        aurora: [0.82, 0.06, 0.09],
        tint: [1.05, 0.88, 0.89],
        vignetteBoost: effInt * 0.22,
      };
    }

    if (this._renderEventId === 'solar_flare') {
      return {
        intensity: effInt,
        letterbox: 0,
        flash: effFlash,
        flashColor: [1.0, 0.72, 0.22],
        bloomBoost,
        zenith: [0.085, 0.032, 0.010],
        horizon: [0.56, 0.24, 0.045],
        skyLight: [0.40, 0.28, 0.14],
        lightColor: [0.90, 0.58, 0.20],
        aurora: [0.96, 0.50, 0.10],
        tint: [1.05, 0.97, 0.88],
        vignetteBoost: effInt * 0.14,
      };
    }

    if (this._renderEventId === 'astral_convergence') {
      return {
        intensity: effInt,
        letterbox: 0,
        flash: effFlash,
        flashColor: [0.58, 0.45, 1.0],
        bloomBoost,
        zenith: [0.016, 0.010, 0.055],
        horizon: [0.16, 0.12, 0.34],
        skyLight: [0.22, 0.22, 0.36],
        lightColor: [0.48, 0.44, 0.82],
        aurora: [0.55, 0.42, 1.25],
        tint: [0.94, 0.94, 1.07],
        vignetteBoost: effInt * 0.16,
      };
    }

    return {
      intensity: 0,
      letterbox: 0,
      flash: 0,
      bloomBoost: 0,
      zenith: [0, 0, 0],
      horizon: [0, 0, 0],
      skyLight: [0, 0, 0],
      lightColor: [0, 0, 0],
      aurora: [0, 0, 0],
      tint: [1, 1, 1],
      vignetteBoost: 0,
    };
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.root.visible = false;
    this.scene.remove(this.root);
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
  // Resource Tracking Helpers
  // ==========================================================================

  private trackGeo<T extends THREE.BufferGeometry>(geo: T): T {
    this.geometries.push(geo);
    return geo;
  }

  private trackMat<T extends THREE.Material>(mat: T): T {
    this.materials.push(mat);
    return mat;
  }

  private makeVertexColorMat(doubleSide = false): THREE.MeshBasicMaterial {
    return this.trackMat(
      new THREE.MeshBasicMaterial({
        color: makeClampedColor(1, 1, 1, 1.0),
        vertexColors: true,
        transparent: true,
        opacity: 1,
        depthWrite: true,
        blending: THREE.NormalBlending,
        side: doubleSide ? THREE.DoubleSide : THREE.FrontSide,
        fog: false,
      }),
    );
  }

  private makeHdrMat(r: number, g: number, b: number, opacity = 0.95): THREE.MeshBasicMaterial {
    return this.trackMat(
      new THREE.MeshBasicMaterial({
        color: makeClampedColor(r, g, b, 2.08),
        transparent: true,
        opacity,
        depthWrite: false,
        blending: THREE.NormalBlending,
        toneMapped: false,
        fog: false,
      }),
    );
  }

  private applySyncAccentTint(): void {
    // Subtly harmonize secondary emissive highlight when caller supplies an explicit colorHex
    if (this._colorHex <= 0) return;
    scratchColor.setHex(this._colorHex);

    if (this._renderEventId === 'blood_eclipse') {
      const r = lerp(2.02, clamp(scratchColor.r * 1.95 + 0.15, 0, 2.08), 0.18);
      const g = lerp(0.24, clamp(scratchColor.g * 1.45, 0, 0.75), 0.18);
      const b = lerp(0.32, clamp(scratchColor.b * 1.55, 0, 0.85), 0.18);
      setClampedRGB(this.bloodCoronaMat.uniforms.uRimColor.value as THREE.Color, r, g, b, 2.1);
    } else if (this._renderEventId === 'solar_flare') {
      const r = lerp(2.05, clamp(scratchColor.r * 2.0 + 0.1, 0, 2.1), 0.18);
      const g = lerp(1.38, clamp(scratchColor.g * 1.8, 0, 1.85), 0.18);
      const b = lerp(0.32, clamp(scratchColor.b * 1.2, 0, 0.85), 0.18);
      setClampedRGB(this.solarCoronaMat.uniforms.uRimColor.value as THREE.Color, r, g, b, 2.12);
    } else if (this._renderEventId === 'astral_convergence') {
      const r = lerp(1.22, clamp(scratchColor.r * 1.8, 0, 1.95), 0.18);
      const g = lerp(0.46, clamp(scratchColor.g * 1.8, 0, 1.95), 0.18);
      const b = lerp(2.06, clamp(scratchColor.b * 2.05, 0, 2.1), 0.18);
      for (let i = 0; i < this.astralRifts.length; i++) {
        setClampedRGB(this.astralRifts[i].mat.uniforms.uVioletColor.value as THREE.Color, r, g, b, 2.1);
      }
    }
  }

  // ==========================================================================
  // 1. Blood-Eclipse Surge Builder & Updater
  // ==========================================================================

  private buildBloodEclipseSky(): void {
    const [fx, fy, fz] = sphericalSkyPos(156, 34, 0);
    this.bloodMoonFocal.position.set(fx, fy, fz);
    // Tilt the focal assembly gently to face back toward the camera origin
    this.bloodMoonFocal.lookAt(0, 0, 0);
    this.bloodGroup.add(this.bloodMoonFocal);

    // 1A. Overhead Darkened Crimson Lunar Disc (sculpted cratered sphere)
    const lunarGeo = this.trackGeo(buildSculptedLunarSphereGeo(23.5));
    const lunarMat = this.makeVertexColorMat(false);
    this.bloodOpaqueMats.push(lunarMat);
    this.bloodLunarMesh = new THREE.Mesh(lunarGeo, lunarMat);
    this.bloodLunarMesh.frustumCulled = false;
    this.bloodMoonFocal.add(this.bloodLunarMesh);

    // 1B. Dark-Core + Blood-Crimson HDR Eclipse Corona Disc
    const coronaGeo = this.trackGeo(new THREE.PlaneGeometry(114, 114, 1, 1));
    this.bloodCoronaMat = this.trackMat(
      new THREE.ShaderMaterial({
        vertexShader: SKY_QUAD_VERT,
        fragmentShader: BLOOD_CORONA_FRAG,
        uniforms: {
          uCoreColor: { value: makeClampedColor(0.05, 0.008, 0.018, 0.5) },
          uRimColor: { value: makeClampedColor(2.02, 0.24, 0.32, 2.1) },
          uFlareColor: { value: makeClampedColor(2.08, 0.62, 0.24, 2.1) },
          uTime: { value: 0 },
          uProgress: { value: 0 },
          uOpacity: { value: 0 },
        },
        transparent: true,
        depthWrite: false,
        blending: THREE.NormalBlending,
        side: THREE.DoubleSide,
        toneMapped: false,
        fog: false,
      }),
    );
    const coronaMesh = new THREE.Mesh(coronaGeo, this.bloodCoronaMat);
    coronaMesh.position.z = -3.2;
    coronaMesh.frustumCulled = false;
    this.bloodMoonFocal.add(coronaMesh);

    // 1C. 12 Sculpted Crimson Corona Tendrils / Solar-Lunar Prominences
    const tendrilCount = 12;
    for (let i = 0; i < tendrilCount; i++) {
      const angle = (i / tendrilCount) * Math.PI * 2 + (detRand(i, 11) - 0.5) * 0.16;
      const len = 24 + detRand(i, 23) * 14;
      const baseW = 5.2 + detRand(i, 37) * 3.2;
      const curveX = (i % 2 === 0 ? 1 : -1) * (5.5 + detRand(i, 53) * 5.0);
      const curveZ = (detRand(i, 71) - 0.5) * 5.5;

      const tGeo = this.trackGeo(buildCoronaTendrilGeo(len, baseW, curveX, curveZ, 14));
      const tMat = this.trackMat(
        new THREE.ShaderMaterial({
          vertexShader: SKY_QUAD_VERT,
          fragmentShader: BLOOD_TENDRIL_FRAG,
          uniforms: {
            uCoreColor: { value: makeClampedColor(0.08, 0.012, 0.022, 0.5) },
            uRimColor: { value: makeClampedColor(1.96, 0.22, 0.28, 2.1) },
            uTipColor: { value: makeClampedColor(2.08, 0.68, 0.20, 2.1) },
            uTime: { value: 0 },
            uOpacity: { value: 0 },
            uPhase: { value: i * 1.13 },
          },
          transparent: true,
          depthWrite: false,
          blending: THREE.NormalBlending,
          side: THREE.DoubleSide,
          toneMapped: false,
          fog: false,
        }),
      );

      const tMesh = new THREE.Mesh(tGeo, tMat);
      tMesh.frustumCulled = false;
      const limbR = 21.8;
      tMesh.position.set(Math.cos(angle) * limbR, Math.sin(angle) * limbR, -1.8 + (i % 3) * 0.7);
      const baseAngle = angle - Math.PI * 0.5;
      const baseTilt = (detRand(i, 89) - 0.5) * 0.28;
      tMesh.rotation.set(baseTilt, 0, baseAngle);
      this.bloodMoonFocal.add(tMesh);

      this.bloodTendrils.push({
        mesh: tMesh,
        mat: tMat,
        baseAngle,
        baseTilt,
        phase: i * 0.77,
      });
    }

    // 1D. 2 Tilted Concentric Eclipsed Astrolabe Halo Rings
    const ringMat = this.makeVertexColorMat(false);
    this.bloodOpaqueMats.push(ringMat);
    const ringRimMat = this.makeHdrMat(1.88, 0.22, 0.30, 0.92);
    this.bloodEmissiveMats.push(ringRimMat);

    this.bloodRingInner = new THREE.Group();
    this.bloodRingInner.rotation.set(0.62, 0.14, 0.26);
    const innerRingGeo = this.trackGeo(buildBeveledRingGeo(31.5, 34.4, 1.8, 64, BLOOD_METAL_BASE, BLOOD_METAL_RIM));
    const innerRingMesh = new THREE.Mesh(innerRingGeo, ringMat);
    innerRingMesh.frustumCulled = false;
    this.bloodRingInner.add(innerRingMesh);

    // 4 sculpted astrolabe horn crests mounted around inner ring
    const crestHornGeo = this.trackGeo(
      buildCurvedHornGeo(7.5, 1.45, 1.8, 0.6, 0.9, 8, 6, BLOOD_METAL_BASE, BLOOD_METAL_RIM),
    );
    for (let c = 0; c < 4; c++) {
      const ca = (c / 4) * Math.PI * 2;
      const horn = new THREE.Mesh(crestHornGeo, ringMat);
      horn.position.set(Math.cos(ca) * 33.8, Math.sin(ca) * 33.8, 0);
      horn.rotation.z = ca - Math.PI * 0.5;
      horn.frustumCulled = false;
      this.bloodRingInner.add(horn);
    }
    this.bloodMoonFocal.add(this.bloodRingInner);

    this.bloodRingOuter = new THREE.Group();
    this.bloodRingOuter.rotation.set(-0.48, -0.22, -0.34);
    const outerRingGeo = this.trackGeo(buildBeveledRingGeo(42.5, 45.2, 1.5, 72, BLOOD_METAL_BASE, BLOOD_METAL_RIM));
    const outerRingMesh = new THREE.Mesh(outerRingGeo, ringMat);
    outerRingMesh.frustumCulled = false;
    this.bloodRingOuter.add(outerRingMesh);
    this.bloodMoonFocal.add(this.bloodRingOuter);

    // 1E. 8 Faceted Crimson Shard Satellites (4 on inner track, 4 on outer track)
    const satOuterGeo = this.trackGeo(buildFacetedShardGeo(6.4, 2.0, 6, BLOOD_METAL_BASE, BLOOD_METAL_RIM));
    const satCoreGeo = this.trackGeo(buildFacetedShardGeo(4.2, 1.05, 6, [0.95, 0.3, 0.35], [1, 0.85, 0.85]));
    for (let s = 0; s < 8; s++) {
      const isInner = s < 4;
      const idx = s % 4;
      const parentRing = isInner ? this.bloodRingInner : this.bloodRingOuter;
      const trackR = isInner ? 35.8 : 47.4;

      const pivot = new THREE.Group();
      const body = new THREE.Group();
      const shell = new THREE.Mesh(satOuterGeo, ringMat);
      const core = new THREE.Mesh(satCoreGeo, ringRimMat);
      core.scale.setScalar(1.06);
      shell.frustumCulled = false;
      core.frustumCulled = false;
      body.add(shell, core);
      pivot.add(body);
      parentRing.add(pivot);

      this.bloodSatellites.push({
        pivot,
        body,
        radius: trackR,
        baseAngle: (idx / 4) * Math.PI * 2 + (isInner ? 0.38 : 0.78),
        speed: isInner ? 0.36 : -0.26,
        spinSpeed: isInner ? 1.4 : -1.15,
        phase: s * 0.91,
      });
    }

    // 1F. 44 Rising Faceted Crimson Ash & Eclipse Motes
    const moteGeo = this.trackGeo(buildFacetedShardGeo(2.6, 0.85, 4, [0.9, 0.25, 0.3], [1, 0.75, 0.75]));
    this.bloodMotesMat = this.makeHdrMat(1.86, 0.24, 0.30, 0.88);
    const moteCount = 44;
    this.bloodMotesMesh = new THREE.InstancedMesh(moteGeo, this.bloodMotesMat, moteCount);
    this.bloodMotesMesh.frustumCulled = false;
    this.bloodGroup.add(this.bloodMotesMesh);

    for (let i = 0; i < moteCount; i++) {
      this.bloodMotes.push({
        azim: (detRand(i, 101) - 0.5) * Math.PI * 1.85,
        elev: 0.20 + detRand(i, 113) * 0.76,
        dist: 118 + detRand(i, 127) * 68,
        riseSpeed: 0.045 + detRand(i, 139) * 0.055,
        orbitSpeed: (detRand(i, 149) - 0.5) * 0.09,
        scale: 0.65 + detRand(i, 163) * 1.15,
        spinSpeed: 0.8 + detRand(i, 179) * 1.6,
        phase: detRand(i, 191) * Math.PI * 2,
      });
    }
  }

  private updateBloodEclipse(time: number, fade: number): void {
    const scaleIn = lerp(0.84, 1.0, fade);
    this.bloodMoonFocal.scale.setScalar(scaleIn);

    this.bloodLunarMesh.rotation.y = time * 0.075;
    this.bloodLunarMesh.rotation.z = Math.sin(time * 0.28) * 0.06;

    this.bloodCoronaMat.uniforms.uTime.value = time;
    this.bloodCoronaMat.uniforms.uProgress.value = this._progress;
    this.bloodCoronaMat.uniforms.uOpacity.value = fade;

    for (let i = 0; i < this.bloodOpaqueMats.length; i++) {
      this.bloodOpaqueMats[i].opacity = fade;
      this.bloodOpaqueMats[i].depthWrite = fade > 0.35;
    }
    for (let i = 0; i < this.bloodEmissiveMats.length; i++) {
      this.bloodEmissiveMats[i].opacity = fade * 0.92;
    }

    // Undulate the 12 crimson corona tendrils radially
    for (let i = 0; i < this.bloodTendrils.length; i++) {
      const td = this.bloodTendrils[i];
      td.mat.uniforms.uTime.value = time;
      td.mat.uniforms.uOpacity.value = fade * 0.94;
      const sway = Math.sin(time * 1.45 + td.phase) * 0.11;
      const breath = 0.92 + 0.14 * Math.sin(time * 2.1 + td.phase * 1.4);
      td.mesh.rotation.z = td.baseAngle + sway;
      td.mesh.rotation.x = td.baseTilt + Math.cos(time * 1.1 + td.phase) * 0.08;
      td.mesh.scale.set(1, breath, 1);
    }

    // Counter-precess astrolabe halo rings & orbit the 8 shard satellites
    this.bloodRingInner.rotation.z = 0.26 + time * 0.18;
    this.bloodRingInner.rotation.x = 0.62 + Math.sin(time * 0.42) * 0.08;
    this.bloodRingOuter.rotation.z = -0.34 - time * 0.12;
    this.bloodRingOuter.rotation.y = -0.22 + Math.cos(time * 0.34) * 0.09;

    for (let i = 0; i < this.bloodSatellites.length; i++) {
      const sat = this.bloodSatellites[i];
      const a = sat.baseAngle + time * sat.speed;
      sat.pivot.position.set(
        Math.cos(a) * sat.radius,
        Math.sin(a) * sat.radius,
        Math.sin(time * 1.3 + sat.phase) * 1.4,
      );
      sat.body.rotation.set(time * sat.spinSpeed * 0.6, time * sat.spinSpeed, a);
    }

    // Drift 44 rising crimson ash motes slowly upward across the sky vault
    this.bloodMotesMat.opacity = fade * 0.86;
    for (let i = 0; i < this.bloodMotes.length; i++) {
      const m = this.bloodMotes[i];
      const elev = 0.18 + ((m.elev + time * m.riseSpeed) % 0.82);
      const azim = m.azim + time * m.orbitSpeed + Math.sin(time * 0.7 + m.phase) * 0.04;
      const horiz = m.dist * Math.cos(elev);
      const twinkle = 0.65 + 0.35 * Math.sin(time * 2.6 + m.phase);
      const edgeEnv = smoothstep(0.18, 0.30, elev) * (1 - smoothstep(0.84, 1.0, elev));

      dummyObj.position.set(Math.sin(azim) * horiz, Math.sin(elev) * m.dist, -Math.cos(azim) * horiz);
      dummyObj.rotation.set(time * m.spinSpeed, time * m.spinSpeed * 0.7, m.phase);
      dummyObj.scale.setScalar(m.scale * twinkle * edgeEnv * fade);
      dummyObj.updateMatrix();
      this.bloodMotesMesh.setMatrixAt(i, dummyObj.matrix);
    }
    this.bloodMotesMesh.instanceMatrix.needsUpdate = true;
  }

  // ==========================================================================
  // 2. Solar-Flare Tempest Builder & Updater
  // ==========================================================================

  private buildSolarFlareSky(): void {
    const [fx, fy, fz] = sphericalSkyPos(158, 36, 0);
    this.solarFocal.position.set(fx, fy, fz);
    this.solarFocal.lookAt(0, 0, 0);
    this.solarGroup.add(this.solarFocal);

    // 2A. Blazing Dark-Bronze-Core Solar Crucible Disc
    const coreGeo = this.trackGeo(buildSolarCrucibleCoreGeo(20.5));
    const coreMat = this.makeVertexColorMat(false);
    this.solarOpaqueMats.push(coreMat);
    this.solarCoreMesh = new THREE.Mesh(coreGeo, coreMat);
    this.solarCoreMesh.frustumCulled = false;
    this.solarFocal.add(this.solarCoreMesh);

    // 2B. Hammered Gilded Corona Halo Shader
    const coronaGeo = this.trackGeo(new THREE.PlaneGeometry(118, 118, 1, 1));
    this.solarCoronaMat = this.trackMat(
      new THREE.ShaderMaterial({
        vertexShader: SKY_QUAD_VERT,
        fragmentShader: SOLAR_CORONA_FRAG,
        uniforms: {
          uCoreColor: { value: makeClampedColor(0.11, 0.045, 0.014, 0.55) },
          uRimColor: { value: makeClampedColor(2.05, 1.38, 0.32, 2.12) },
          uFlareColor: { value: makeClampedColor(2.10, 0.78, 0.16, 2.12) },
          uTime: { value: 0 },
          uProgress: { value: 0 },
          uOpacity: { value: 0 },
        },
        transparent: true,
        depthWrite: false,
        blending: THREE.NormalBlending,
        side: THREE.DoubleSide,
        toneMapped: false,
        fog: false,
      }),
    );
    const coronaMesh = new THREE.Mesh(coronaGeo, this.solarCoronaMat);
    coronaMesh.position.z = -3.0;
    coronaMesh.frustumCulled = false;
    this.solarFocal.add(coronaMesh);

    // 2C. Twin Counter-Rotating Sculpted Sun-Forged Filigree Rings
    const filigreeMat = this.makeVertexColorMat(false);
    this.solarOpaqueMats.push(filigreeMat);
    const solarAccentMat = this.makeHdrMat(2.02, 1.24, 0.26, 0.92);
    this.solarEmissiveMats.push(solarAccentMat);

    // Inner filigree ring + 8 curved hammered sun-armor plates + 8 inner crown horns
    this.solarFiligreeInner = new THREE.Group();
    const innerFiligreeGeo = this.trackGeo(
      buildBeveledRingGeo(26.5, 29.8, 1.9, 64, SOLAR_FILIGREE_BASE, SOLAR_FILIGREE_RIM),
    );
    const innerRingMesh = new THREE.Mesh(innerFiligreeGeo, filigreeMat);
    innerRingMesh.frustumCulled = false;
    this.solarFiligreeInner.add(innerRingMesh);

    const sunPlateGeo = this.trackGeo(
      buildCurvedPlateGeo(6.2, 5.4, 1.35, 0.85, SOLAR_FILIGREE_BASE, SOLAR_FILIGREE_RIM, {
        taperBot: 0.42,
        flareOut: 0.16,
        notchBot: 0.35,
      }),
    );
    const innerHornGeo = this.trackGeo(
      buildCurvedHornGeo(8.2, 1.3, 1.4, 0.4, 0.8, 7, 6, SOLAR_CORE_BASE, SOLAR_FILIGREE_RIM),
    );
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const platePivot = new THREE.Group();
      platePivot.position.set(Math.cos(a) * 29.2, Math.sin(a) * 29.2, 0.4);
      platePivot.rotation.z = a + Math.PI * 0.5;
      const plate = new THREE.Mesh(sunPlateGeo, filigreeMat);
      plate.frustumCulled = false;
      platePivot.add(plate);
      this.solarFiligreeInner.add(platePivot);

      const hAng = a + Math.PI / 8;
      const horn = new THREE.Mesh(innerHornGeo, filigreeMat);
      horn.position.set(Math.cos(hAng) * 29.0, Math.sin(hAng) * 29.0, 0);
      horn.rotation.z = hAng - Math.PI * 0.5;
      horn.frustumCulled = false;
      this.solarFiligreeInner.add(horn);
    }
    this.solarFocal.add(this.solarFiligreeInner);

    // Outer filigree ring + 12 flared sun-crown spikes + glowing solar gems
    this.solarFiligreeOuter = new THREE.Group();
    const outerFiligreeGeo = this.trackGeo(
      buildBeveledRingGeo(36.2, 39.2, 1.6, 72, SOLAR_FILIGREE_BASE, SOLAR_FILIGREE_RIM),
    );
    const outerRingMesh = new THREE.Mesh(outerFiligreeGeo, filigreeMat);
    outerRingMesh.frustumCulled = false;
    this.solarFiligreeOuter.add(outerRingMesh);

    const outerSpikeGeo = this.trackGeo(
      buildCurvedHornGeo(12.5, 1.75, 2.2, 0.5, 1.1, 8, 6, SOLAR_FILIGREE_BASE, SOLAR_FILIGREE_RIM),
    );
    const gemGeo = this.trackGeo(buildFacetedShardGeo(4.4, 1.35, 6, [1, 0.78, 0.25], [1, 0.96, 0.72]));
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const spike = new THREE.Mesh(outerSpikeGeo, filigreeMat);
      spike.position.set(Math.cos(a) * 38.4, Math.sin(a) * 38.4, 0);
      spike.rotation.z = a - Math.PI * 0.5;
      spike.frustumCulled = false;
      this.solarFiligreeOuter.add(spike);

      if (i % 2 === 0) {
        const gem = new THREE.Mesh(gemGeo, solarAccentMat);
        gem.position.set(Math.cos(a) * 37.8, Math.sin(a) * 37.8, 1.1);
        gem.rotation.z = a - Math.PI * 0.5;
        gem.frustumCulled = false;
        this.solarFiligreeOuter.add(gem);
      }
    }
    this.solarFocal.add(this.solarFiligreeOuter);

    // 2D. 8 Sweeping Coronal Plasma Arches spanning gracefully across the overhead sky dome
    const archConfigs: readonly [number, number, number, number, number, number, number][] = [
      // [spanHalfW, apexH, baseY, radius, bowZ, rotYDeg, rotXDeg]
      [152, 108, 34, 4.4, -76, -12, 6],
      [164, 118, 28, 4.8, -58, 22, -5],
      [146, 98, 40, 3.9, -92, -48, 8],
      [158, 114, 30, 4.2, -84, 58, -6],
      [142, 124, 38, 3.8, -42, 96, 5],
      [154, 110, 32, 4.1, -68, -94, -7],
      [168, 102, 26, 4.5, -88, 142, 6],
      [148, 128, 36, 4.0, -52, -148, -4],
    ];

    for (let i = 0; i < archConfigs.length; i++) {
      const [spanW, apexH, baseY, ribR, bowZ, rotYDeg, rotXDeg] = archConfigs[i];
      const archGeo = this.trackGeo(buildCoronalArchGeo(spanW, apexH, baseY, ribR, bowZ, 28));
      const archMat = this.trackMat(
        new THREE.ShaderMaterial({
          vertexShader: SKY_QUAD_VERT,
          fragmentShader: CORONAL_ARCH_FRAG,
          uniforms: {
            uCoreColor: { value: makeClampedColor(0.14, 0.042, 0.012, 0.55) },
            uGoldColor: { value: makeClampedColor(2.06, 1.48, 0.34, 2.1) },
            uFlameColor: { value: makeClampedColor(2.08, 0.66, 0.12, 2.1) },
            uTime: { value: 0 },
            uOpacity: { value: 0 },
            uPhase: { value: i * 0.93 },
          },
          transparent: true,
          depthWrite: false,
          blending: THREE.NormalBlending,
          side: THREE.DoubleSide,
          toneMapped: false,
          fog: false,
        }),
      );

      const archMesh = new THREE.Mesh(archGeo, archMat);
      archMesh.frustumCulled = false;
      const baseRotY = (rotYDeg * Math.PI) / 180;
      const baseRotX = (rotXDeg * Math.PI) / 180;
      archMesh.rotation.set(baseRotX, baseRotY, 0);
      this.solarGroup.add(archMesh);

      this.solarArches.push({
        mesh: archMesh,
        mat: archMat,
        baseRotY,
        baseRotX,
        phase: i * 0.85,
      });
    }

    // 2E. 48 Orbiting/Cascading Faceted Solar Ember Shards
    const emberGeo = this.trackGeo(buildFacetedShardGeo(3.2, 0.95, 5, [1.0, 0.72, 0.22], [1, 0.95, 0.75]));
    this.solarEmbersMat = this.makeHdrMat(2.02, 1.18, 0.24, 0.90);
    const emberCount = 48;
    this.solarEmbersMesh = new THREE.InstancedMesh(emberGeo, this.solarEmbersMat, emberCount);
    this.solarEmbersMesh.frustumCulled = false;
    this.solarGroup.add(this.solarEmbersMesh);

    for (let i = 0; i < emberCount; i++) {
      this.solarEmbers.push({
        azim: (detRand(i, 211) - 0.5) * Math.PI * 2.0,
        elev: 0.22 + detRand(i, 223) * 0.82,
        dist: 118 + detRand(i, 229) * 72,
        riseSpeed: (detRand(i, 239) > 0.5 ? 1 : -1) * (0.04 + detRand(i, 241) * 0.06),
        orbitSpeed: 0.08 + detRand(i, 251) * 0.14,
        scale: 0.7 + detRand(i, 263) * 1.25,
        spinSpeed: 1.2 + detRand(i, 271) * 2.2,
        phase: detRand(i, 281) * Math.PI * 2,
      });
    }
  }

  private updateSolarFlare(time: number, fade: number): void {
    const scaleIn = lerp(0.84, 1.0, fade);
    this.solarFocal.scale.setScalar(scaleIn);

    this.solarCoreMesh.rotation.y = time * 0.11;
    this.solarCoreMesh.rotation.x = Math.sin(time * 0.35) * 0.09;

    this.solarCoronaMat.uniforms.uTime.value = time;
    this.solarCoronaMat.uniforms.uProgress.value = this._progress;
    this.solarCoronaMat.uniforms.uOpacity.value = fade;

    for (let i = 0; i < this.solarOpaqueMats.length; i++) {
      this.solarOpaqueMats[i].opacity = fade;
      this.solarOpaqueMats[i].depthWrite = fade > 0.35;
    }
    for (let i = 0; i < this.solarEmissiveMats.length; i++) {
      this.solarEmissiveMats[i].opacity = fade * 0.94;
    }

    // Twin counter-rotating sun-forged filigree rings
    this.solarFiligreeInner.rotation.z = time * 0.28;
    this.solarFiligreeInner.rotation.x = 0.24 + Math.sin(time * 0.5) * 0.08;
    this.solarFiligreeOuter.rotation.z = -time * 0.19;
    this.solarFiligreeOuter.rotation.y = -0.18 + Math.cos(time * 0.42) * 0.09;

    // Breathe & scroll the 8 sweeping coronal plasma arches
    for (let i = 0; i < this.solarArches.length; i++) {
      const arch = this.solarArches[i];
      arch.mat.uniforms.uTime.value = time;
      arch.mat.uniforms.uOpacity.value = fade * 0.90;
      arch.mesh.rotation.y = arch.baseRotY + Math.sin(time * 0.16 + arch.phase) * 0.04;
      arch.mesh.rotation.x = arch.baseRotX + Math.cos(time * 0.22 + arch.phase) * 0.03;
      const archScale = lerp(0.86, 1.0, fade) * (0.97 + 0.04 * Math.sin(time * 1.15 + arch.phase));
      arch.mesh.scale.setScalar(archScale);
    }

    // Cascade & orbit 48 faceted solar ember shards
    this.solarEmbersMat.opacity = fade * 0.88;
    for (let i = 0; i < this.solarEmbers.length; i++) {
      const e = this.solarEmbers[i];
      const rawElev = e.elev + time * e.riseSpeed;
      const wrapped = ((rawElev - 0.18) % 0.86 + 0.86) % 0.86 + 0.18;
      const azim = e.azim + time * e.orbitSpeed;
      const horiz = e.dist * Math.cos(wrapped);
      const flare = 0.7 + 0.3 * Math.sin(time * 3.4 + e.phase);
      const env = smoothstep(0.18, 0.28, wrapped) * (1 - smoothstep(0.90, 1.04, wrapped));

      dummyObj.position.set(Math.sin(azim) * horiz, Math.sin(wrapped) * e.dist, -Math.cos(azim) * horiz);
      dummyObj.rotation.set(time * e.spinSpeed, time * mSpinHalf(e.spinSpeed), e.phase);
      dummyObj.scale.setScalar(e.scale * flare * env * fade);
      dummyObj.updateMatrix();
      this.solarEmbersMesh.setMatrixAt(i, dummyObj.matrix);
    }
    this.solarEmbersMesh.instanceMatrix.needsUpdate = true;
  }

  // ==========================================================================
  // 3. Astral Rift Convergence Builder & Updater
  // ==========================================================================

  private buildAstralConvergenceSky(): void {
    const centerPos = sphericalSkyPos(152, 38, 0);
    this.astralFocal.position.set(centerPos[0], centerPos[1], centerPos[2]);
    this.astralFocal.lookAt(0, 0, 0);
    this.astralGroup.add(this.astralFocal);

    const obsidianMat = this.makeVertexColorMat(false);
    this.astralOpaqueMats.push(obsidianMat);
    const violetGemMat = this.makeHdrMat(1.26, 0.44, 2.04, 0.94);
    const cyanGemMat = this.makeHdrMat(0.40, 1.78, 2.06, 0.94);
    this.astralEmissiveMats.push(violetGemMat, cyanGemMat);

    // 3A. 5 Floating Fractured Violet-Cyan Sky Rift Tears (1 central zenith + 4 flanking sky tears)
    const riftSpecs: readonly [readonly [number, number, number], number, number, number][] = [
      [centerPos, 66, 22, 1],
      [sphericalSkyPos(148, 32, -48), 44, 14.5, 2],
      [sphericalSkyPos(154, 34, 46), 46, 15.0, 3],
      [sphericalSkyPos(168, 42, -112), 40, 13.0, 4],
      [sphericalSkyPos(166, 40, 116), 42, 13.5, 5],
    ];

    const fangGeo = this.trackGeo(
      buildCurvedHornGeo(11.5, 1.65, 2.4, 0.6, 1.2, 8, 6, ASTRAL_FANG_BASE, ASTRAL_FANG_RIM),
    );

    for (let i = 0; i < riftSpecs.length; i++) {
      const [pos, h, w, seed] = riftSpecs[i];
      const rGroup = new THREE.Group();
      rGroup.position.set(pos[0], pos[1], pos[2]);
      rGroup.lookAt(0, 0, 0);

      const rGeo = this.trackGeo(buildRiftTearGeo(h, w, seed));
      const rMat = this.trackMat(
        new THREE.ShaderMaterial({
          vertexShader: SKY_QUAD_VERT,
          fragmentShader: ASTRAL_RIFT_FRAG,
          uniforms: {
            uCoreColor: { value: makeClampedColor(0.025, 0.014, 0.075, 0.45) },
            uVioletColor: { value: makeClampedColor(1.26, 0.44, 2.06, 2.1) },
            uCyanColor: { value: makeClampedColor(0.42, 1.82, 2.08, 2.1) },
            uTime: { value: 0 },
            uOpacity: { value: 0 },
            uPhase: { value: seed * 1.37 },
          },
          transparent: true,
          depthWrite: false,
          blending: THREE.NormalBlending,
          side: THREE.DoubleSide,
          toneMapped: false,
          fog: false,
        }),
      );
      const rMesh = new THREE.Mesh(rGeo, rMat);
      rMesh.frustumCulled = false;
      rGroup.add(rMesh);

      // 4 sculpted fractured obsidian fang frames guarding each sky rift tear
      const fangs = new THREE.Group();
      const fangScale = i === 0 ? 1.25 : 0.82;
      for (let f = 0; f < 4; f++) {
        const sideSign = f % 2 === 0 ? -1 : 1;
        const vertSign = f < 2 ? 1 : -1;
        const fang = new THREE.Mesh(fangGeo, obsidianMat);
        fang.scale.set(sideSign * fangScale, vertSign * fangScale, fangScale);
        fang.position.set(sideSign * (w * 0.46), vertSign * (h * 0.24), 1.4);
        fang.rotation.z = sideSign * vertSign * 0.34;
        fang.frustumCulled = false;
        fangs.add(fang);
      }
      rGroup.add(fangs);
      this.astralGroup.add(rGroup);

      this.astralRifts.push({
        group: rGroup,
        mat: rMat,
        fangs,
        basePos: pos,
        bobAmp: i === 0 ? 1.6 : 2.4,
        phase: i * 1.29,
      });
    }

    // 3B. 3 Orbiting Sculpted Obsidian-Crystal Monolith Rings (18 total lofted hexagonal obelisks)
    const monolithGeo = this.trackGeo(buildObsidianMonolithGeo(13.5, 2.3));
    const crownGeo = this.trackGeo(buildCrystalCrownGeo(4.8, 1.15));

    const ringConfigs: readonly [number, number, number, number][] = [
      // [radius, tiltX, tiltZ, spinSpeed]
      [35.5, 0.68, 0.28, 0.22],
      [47.5, -0.56, 0.46, -0.16],
      [59.5, 0.34, -0.72, 0.12],
    ];

    for (let r = 0; r < ringConfigs.length; r++) {
      const [ringR, tiltX, tiltZ, spinSpeed] = ringConfigs[r];
      const ringGroup = new THREE.Group();
      ringGroup.rotation.set(tiltX, r * 0.52, tiltZ);

      // Slender beveled obsidian ring arc connecting the 6 monoliths
      const arcGeo = this.trackGeo(
        buildBeveledRingGeo(ringR - 1.15, ringR + 1.15, 1.25, 64, ASTRAL_OBSIDIAN_BASE, ASTRAL_OBSIDIAN_RIM),
      );
      const arcMesh = new THREE.Mesh(arcGeo, obsidianMat);
      arcMesh.frustumCulled = false;
      ringGroup.add(arcMesh);

      const obeliskPivots: THREE.Group[] = [];
      for (let m = 0; m < 6; m++) {
        const a = (m / 6) * Math.PI * 2 + r * 0.35;
        const obPivot = new THREE.Group();
        obPivot.position.set(Math.cos(a) * ringR, Math.sin(a) * ringR, 0);
        obPivot.rotation.z = a - Math.PI * 0.5;

        const obMesh = new THREE.Mesh(monolithGeo, obsidianMat);
        obMesh.scale.setScalar(0.86 + (m % 2) * 0.22);
        obMesh.frustumCulled = false;

        const crownMat = (m + r) % 2 === 0 ? cyanGemMat : violetGemMat;
        const crownMesh = new THREE.Mesh(crownGeo, crownMat);
        crownMesh.position.y = 5.4 * (0.86 + (m % 2) * 0.22);
        crownMesh.frustumCulled = false;

        obPivot.add(obMesh, crownMesh);
        ringGroup.add(obPivot);
        obeliskPivots.push(obPivot);
      }

      this.astralFocal.add(ringGroup);
      this.astralMonolithRings.push({
        ringGroup,
        obeliskPivots,
        spinSpeed,
        baseTiltX: tiltX,
        baseTiltZ: tiltZ,
        phase: r * 1.75,
      });
    }

    // 3C. 10 Converging Curved Harmonic Filaments linking flanking rifts & outer vault to central zenith rift
    const filamentTargets: readonly [readonly [number, number, number], number][] = [
      [riftSpecs[1][0], 18],
      [riftSpecs[1][0], -14],
      [riftSpecs[2][0], 18],
      [riftSpecs[2][0], -14],
      [riftSpecs[3][0], 22],
      [riftSpecs[4][0], 22],
      [sphericalSkyPos(144, 58, -28), 14],
      [sphericalSkyPos(144, 58, 28), 14],
      [sphericalSkyPos(158, 26, -78), 20],
      [sphericalSkyPos(158, 26, 78), 20],
    ];

    for (let i = 0; i < filamentTargets.length; i++) {
      const [startPt, bow] = filamentTargets[i];
      const fGeo = this.trackGeo(buildHarmonicFilamentGeo(startPt, centerPos, bow, 2.2, 18));
      const fMat = this.trackMat(
        new THREE.ShaderMaterial({
          vertexShader: SKY_QUAD_VERT,
          fragmentShader: ASTRAL_FILAMENT_FRAG,
          uniforms: {
            uCoreColor: { value: makeClampedColor(0.035, 0.02, 0.095, 0.45) },
            uVioletColor: { value: makeClampedColor(1.24, 0.42, 2.05, 2.1) },
            uCyanColor: { value: makeClampedColor(0.42, 1.84, 2.08, 2.1) },
            uTime: { value: 0 },
            uOpacity: { value: 0 },
            uPhase: { value: i * 0.87 },
          },
          transparent: true,
          depthWrite: false,
          blending: THREE.NormalBlending,
          side: THREE.DoubleSide,
          toneMapped: false,
          fog: false,
        }),
      );
      const fMesh = new THREE.Mesh(fGeo, fMat);
      fMesh.frustumCulled = false;
      this.astralGroup.add(fMesh);
      this.astralFilamentMats.push(fMat);
    }

    // 3D. 40 Orbiting Faceted Astral Diamond Shards
    const shardGeo = this.trackGeo(buildFacetedShardGeo(3.6, 1.05, 4, [0.55, 0.85, 1.0], [1, 1, 1]));
    this.astralShardsMat = this.makeHdrMat(0.68, 1.56, 2.04, 0.90);
    const shardCount = 40;
    this.astralShardsMesh = new THREE.InstancedMesh(shardGeo, this.astralShardsMat, shardCount);
    this.astralShardsMesh.frustumCulled = false;
    this.astralGroup.add(this.astralShardsMesh);

    for (let i = 0; i < shardCount; i++) {
      this.astralShards.push({
        azim: (detRand(i, 307) - 0.5) * Math.PI * 2.0,
        elev: 0.24 + detRand(i, 313) * 0.78,
        dist: 116 + detRand(i, 331) * 74,
        riseSpeed: 0.02 + detRand(i, 347) * 0.04,
        orbitSpeed: (i % 2 === 0 ? 1 : -1) * (0.06 + detRand(i, 359) * 0.11),
        scale: 0.65 + detRand(i, 373) * 1.2,
        spinSpeed: 1.0 + detRand(i, 389) * 1.8,
        phase: detRand(i, 401) * Math.PI * 2,
      });
    }
  }

  private updateAstralConvergence(time: number, fade: number): void {
    const scaleIn = lerp(0.84, 1.0, fade);
    this.astralFocal.scale.setScalar(scaleIn);

    for (let i = 0; i < this.astralOpaqueMats.length; i++) {
      this.astralOpaqueMats[i].opacity = fade;
      this.astralOpaqueMats[i].depthWrite = fade > 0.35;
    }
    for (let i = 0; i < this.astralEmissiveMats.length; i++) {
      this.astralEmissiveMats[i].opacity = fade * 0.94;
    }

    // Animate all 5 fractured violet-cyan sky rift tears
    for (let i = 0; i < this.astralRifts.length; i++) {
      const rf = this.astralRifts[i];
      rf.mat.uniforms.uTime.value = time;
      rf.mat.uniforms.uOpacity.value = fade * 0.96;

      const bob = Math.sin(time * 1.15 + rf.phase) * rf.bobAmp;
      rf.group.position.set(rf.basePos[0], rf.basePos[1] + bob, rf.basePos[2]);
      rf.group.scale.setScalar(scaleIn * (0.97 + 0.04 * Math.sin(time * 2.2 + rf.phase)));
      rf.fangs.rotation.z = Math.sin(time * 0.9 + rf.phase) * 0.07;
    }

    // Gyroscopically rotate the 3 obsidian-crystal monolith rings
    for (let r = 0; r < this.astralMonolithRings.length; r++) {
      const ring = this.astralMonolithRings[r];
      ring.ringGroup.rotation.z = ring.baseTiltZ + time * ring.spinSpeed;
      ring.ringGroup.rotation.x = ring.baseTiltX + Math.sin(time * 0.36 + ring.phase) * 0.12;

      for (let m = 0; m < ring.obeliskPivots.length; m++) {
        ring.obeliskPivots[m].rotation.y = time * (0.65 + r * 0.22) + m * 0.5;
      }
    }

    // Pulse the 10 converging harmonic filaments
    for (let i = 0; i < this.astralFilamentMats.length; i++) {
      this.astralFilamentMats[i].uniforms.uTime.value = time;
      this.astralFilamentMats[i].uniforms.uOpacity.value = fade * 0.84;
    }

    // Orbit 40 faceted astral diamond shards around the convergence vault
    this.astralShardsMat.opacity = fade * 0.88;
    for (let i = 0; i < this.astralShards.length; i++) {
      const s = this.astralShards[i];
      const elev = clamp(s.elev + Math.sin(time * 0.75 + s.phase) * 0.06, 0.20, 1.05);
      const azim = s.azim + time * s.orbitSpeed;
      const horiz = s.dist * Math.cos(elev);
      const pulse = 0.72 + 0.28 * Math.sin(time * 2.8 + s.phase);

      dummyObj.position.set(Math.sin(azim) * horiz, Math.sin(elev) * s.dist, -Math.cos(azim) * horiz);
      dummyObj.rotation.set(time * s.spinSpeed * 0.7, time * s.spinSpeed, s.phase);
      dummyObj.scale.setScalar(s.scale * pulse * fade);
      dummyObj.updateMatrix();
      this.astralShardsMesh.setMatrixAt(i, dummyObj.matrix);
    }
    this.astralShardsMesh.instanceMatrix.needsUpdate = true;
  }
}

function mSpinHalf(spinSpeed: number): number {
  return spinSpeed * 0.55;
}
