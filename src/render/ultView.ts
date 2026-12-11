// Pooled 3D WuWa-Grade Dark-Core + HDR-Rim Weapon Resonance Ultimate VFX & Liberation Camera Whip:
// Renders all 4 Weapon Ultimates (Judgment Moon-Cross, Starfall Arrow Rain,
// Singularity Collapse, Sovereign Pack Stampede) with custom dark-core + razor-sharp HDR neon-rim
// GLSL shaders (strictly clamped <= 2.2 RGB, zero white blowout), pre-allocated pools,
// and a punchy 0.85s WuWa-style Liberation camera whip.
import * as THREE from 'three';
import { clamp, lerp, smoothstep } from '../core/noise';

export type UltKind = 0 | 1 | 2 | 3;

export interface UltCameraFx {
  letterbox: number;
  flash: number;
  bloomBoost: number;
}

const POOL_PER_KIND = 3;
const STARFALL_LANCES = 18;
const STAMPEDE_BLADES = 4;
const JUDGMENT_PILLARS = 3;
const HDR_MAX = 2.2;

const JUDGMENT_DUR = 1.05;
const JUDGMENT_DETONATE = 0.42;
const STARFALL_DUR = 1.35;
const SINGULARITY_DUR = 1.35;
const SINGULARITY_INVERT = 0.72;
const STAMPEDE_DUR = 1.30;
const CAM_WHIP_DUR = 0.85;

function setClampedRGB(c: THREE.Color, r: number, g: number, b: number, maxVal = HDR_MAX): void {
  c.setRGB(clamp(r, 0, maxVal), clamp(g, 0, maxVal), clamp(b, 0, maxVal));
}

// ============================================================================
// Custom WuWa Dark-Core + Clamped HDR-Rim GLSL Shaders (<= 2.2 RGB)
// ============================================================================

/** 1. Dark-Ink Dimensional Slash / Pillar / Astral Blade Shader (`NormalBlending`). */
const DARK_SLASH_VERT = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const DARK_SLASH_FRAG = /* glsl */ `
uniform vec3 uCoreColor;
uniform vec3 uRimColor;
uniform vec3 uHotColor;
uniform float uTime;
uniform float uProgress;
uniform float uOpacity;
uniform float uMode; // 0 = bilateral rift/pillar (center dark core), 1 = asymmetric astral blade (v=1 razor edge)
varying vec2 vUv;

float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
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
    p = p * 2.08 + vec2(11.7, 7.3);
    a *= 0.48;
  }
  return v;
}

void main() {
  float prog = clamp(uProgress, 0.0, 1.0);
  vec2 flow = vec2(vUv.x * 7.0 - uTime * 8.5, vUv.y * 4.2 + uTime * 1.1);
  float n = fbm(flow);
  float streak = pow(max(sin(vUv.x * 26.0 - uTime * 20.0 + n * 5.0) * 0.5 + 0.5, 0.0001), 5.0);

  vec3 col;
  float alpha;

  if (uMode < 0.5) {
    // Bilateral dimensional dark-ink rift / judgment slash pillar
    float dCenter = abs(vUv.y - 0.5) * 2.0; // 0 = pitch-black core spine, 1 = outer cutting edge
    float lenFade = sin(clamp(vUv.x, 0.0, 1.0) * 3.14159265);
    float tipMask = smoothstep(0.0, 0.14, lenFade);
    float warped = dCenter + (n - 0.5) * 0.24;

    float erode = smoothstep(prog * 1.05 - 0.22, prog * 1.05 + 0.18, (1.0 - dCenter) * 0.55 + n * 0.65);
    float body = 1.0 - smoothstep(0.76, 0.98, warped);
    float rimBand = smoothstep(0.42, 0.78, warped);
    float razor = smoothstep(0.66, 0.88, warped) * (1.0 - smoothstep(0.88, 0.99, warped));
    float innerFissure = streak * (1.0 - rimBand * 0.5) * 0.65;

    col = mix(uCoreColor, uRimColor, pow(rimBand, 1.35));
    col += uRimColor * (innerFissure * 0.75);
    col = mix(col, uHotColor, razor * (0.72 + 0.22 * (1.0 - prog)));
    col = min(col, vec3(2.2));

    alpha = body * tipMask * erode * (0.86 + 0.12 * rimBand) * clamp(uOpacity, 0.0, 1.0);
  } else {
    // Asymmetric sweeping Astral Spirit Blade (vUv.x: 0 tail -> 1 nose; vUv.y: 0 inner wake -> 1 razor outer edge)
    float headMask = 1.0 - smoothstep(0.94, 1.0, vUv.x);
    float tailMask = smoothstep(0.0, 0.16, vUv.x);
    float erodeFront = prog * 1.12 - 0.18;
    float inkErode = smoothstep(erodeFront - 0.18, erodeFront + 0.22, vUv.x * 0.75 + vUv.y * 0.28 + (n - 0.42) * 0.42);
    float innerFeather = smoothstep(0.04, 0.26, vUv.y + (n - 0.5) * 0.22);
    float outerCap = 1.0 - smoothstep(0.97, 1.0, vUv.y);

    float rimBand = smoothstep(0.60, 0.86, vUv.y + (n - 0.5) * 0.10);
    float razor = smoothstep(0.83, 0.96, vUv.y) * smoothstep(0.18, 0.85, vUv.x);
    float vein = streak * smoothstep(0.20, 0.74, vUv.y) * (1.0 - rimBand * 0.55) * 0.72;

    col = mix(uCoreColor, uRimColor, pow(rimBand, 1.3));
    col += uRimColor * vein;
    col = mix(col, uHotColor, razor * 0.78);
    col = min(col, vec3(2.2));

    alpha = headMask * tailMask * innerFeather * outerCap * inkErode * mix(0.84, 0.96, rimBand) * clamp(uOpacity, 0.0, 1.0);
  }

  if (alpha < 0.015) discard;
  gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.96));
}
`;

/** 2. Event Horizon & Dark-Core Fracture Dome / Supernova Shell Shader (`NormalBlending`). */
const FRESNEL_VOID_VERT = /* glsl */ `
varying vec3 vNormal;
varying vec3 vViewDir;
varying vec3 vLocalPos;
void main() {
  vLocalPos = position;
  vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
  vNormal = normalize(normalMatrix * normal);
  vViewDir = normalize(-mvPos.xyz);
  gl_Position = projectionMatrix * mvPos;
}
`;

const FRESNEL_VOID_FRAG = /* glsl */ `
uniform vec3 uCoreColor;
uniform vec3 uRimColor;
uniform vec3 uAccentColor;
uniform float uTime;
uniform float uProgress;
uniform float uOpacity;
uniform float uMode; // 0 = pitch-black Singularity Event Horizon + blazing photon rim, 1 = Dark-Core Fracture Detonation/Supernova Shell
varying vec3 vNormal;
varying vec3 vViewDir;
varying vec3 vLocalPos;

void main() {
  vec3 N = normalize(vNormal);
  vec3 V = normalize(vViewDir);
  float ndv = clamp(abs(dot(N, V)), 0.0, 1.0);

  if (uMode < 0.5) {
    // Obsidian-void Singularity Event Horizon with razor gravitational-lensing photon rim
    float photonRim = pow(max(1.0 - ndv, 0.0001), 3.4);
    float innerHalo = pow(max(1.0 - ndv, 0.0001), 1.65);
    float warp = sin(vLocalPos.x * 5.2 + vLocalPos.y * 4.8 - uTime * 6.5) *
                 cos(vLocalPos.z * 5.4 - vLocalPos.y * 3.9 + uTime * 5.2);
    float swirl = smoothstep(0.35, 0.95, warp * 0.5 + 0.5) * innerHalo * 0.45;

    vec3 col = uCoreColor * 0.35;
    col = mix(col, uAccentColor, swirl + innerHalo * 0.32);
    col = mix(col, uRimColor, smoothstep(0.28, 0.92, photonRim));
    col += uRimColor * (pow(max(photonRim, 0.0001), 2.2) * 0.65);
    col = min(col, vec3(2.2));

    float alpha = clamp(uOpacity, 0.0, 1.0);
    if (alpha < 0.01) discard;
    gl_FragColor = vec4(col, alpha);
  } else {
    // Dark-core fracture detonation / void-supernova shell (crisp Fresnel rim + glowing rift seams, zero white blob)
    float fresnel = pow(max(1.0 - ndv, 0.0001), 2.35);
    float razorRim = smoothstep(0.52, 0.95, fresnel);

    // Intersecting geometric dimensional fracture seams
    vec3 p = normalize(vLocalPos + vec3(0.0001));
    float sA = sin(p.x * 11.0 + p.y * 8.5 - p.z * 9.0 + uTime * 4.5);
    float sB = sin(p.y * 13.0 - p.x * 7.5 + p.z * 10.5 - uTime * 3.8);
    float crack = clamp(pow(max(1.0 - abs(sA), 0.0001), 14.0) + pow(max(1.0 - abs(sB), 0.0001), 16.0) * 0.85, 0.0, 1.0);

    float prog = clamp(uProgress, 0.0, 1.0);
    vec3 col = mix(uCoreColor, uAccentColor, clamp(fresnel * 0.65 + crack * 0.55, 0.0, 1.0));
    col = mix(col, uRimColor, clamp(razorRim * 0.85 + crack * 0.72, 0.0, 1.0));
    col = min(col, vec3(2.15));

    float shellAlpha = clamp(0.24 * (1.0 - prog * 0.6) + fresnel * 0.68 + crack * 0.52, 0.0, 0.94) * clamp(uOpacity, 0.0, 1.0);
    if (shellAlpha < 0.015) discard;
    gl_FragColor = vec4(col, shellAlpha);
  }
}
`;

/** 3. Geometric Floor Rune-Circle / Impact Burst / Stampede Sigil Shader (`NormalBlending`). */
const RUNE_CIRCLE_VERT = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const RUNE_CIRCLE_FRAG = /* glsl */ `
uniform vec3 uRingColor;
uniform vec3 uAccentColor;
uniform vec3 uCoreColor;
uniform float uTime;
uniform float uProgress;
uniform float uOpacity;
uniform float uStyle; // 0 = Starfall Celestial Astrolabe, 1 = Starfall Impact Burst, 2 = Stampede Sovereign Crown Sigil
varying vec2 vUv;

float hexDist(vec2 p) {
  p = abs(p);
  return max(dot(p, normalize(vec2(1.0, 1.7320508))), p.x);
}

float octDist(vec2 p) {
  p = abs(p);
  return max(max(p.x, p.y), (p.x + p.y) * 0.70710678);
}

float triDist(vec2 p) {
  float k = 1.7320508;
  p.x = abs(p.x);
  p.y += 0.3333333;
  if (p.x + k * p.y > 0.0) p = vec2(p.x - k * p.y, -k * p.x - p.y) * 0.5;
  p.x -= clamp(p.x, -1.0, 1.0);
  return -length(p) * sign(p.y);
}

mat2 rot2(float a) {
  float c = cos(a);
  float s = sin(a);
  return mat2(c, -s, s, c);
}

void main() {
  vec2 p = (vUv - 0.5) * 2.0;
  float r = length(p);
  if (r > 1.0) discard;

  float a = atan(p.y, p.x);
  float prog = clamp(uProgress, 0.0, 1.0);

  if (uStyle > 0.5 && uStyle < 1.5) {
    // Style 1: Starfall Meteor Spear Impact Rune Shockwave
    float waveR = mix(0.22, 0.90, smoothstep(0.0, 0.9, prog));
    float dWave = abs(r - waveR);
    float darkHalo = 1.0 - smoothstep(0.03, 0.11, dWave);
    float rimOut = 1.0 - smoothstep(0.005, 0.022, abs(r - (waveR + 0.035)));
    float rimIn = 1.0 - smoothstep(0.004, 0.018, abs(r - (waveR - 0.032)));
    float ticks = smoothstep(0.82, 0.96, cos((a + uTime * 3.0) * 16.0)) * step(waveR - 0.08, r) * step(r, waveR + 0.02);
    float spokes = pow(max(0.0001, abs(cos(a * 3.0 + uTime))), 26.0) * smoothstep(0.12, 0.28, r) * (1.0 - smoothstep(waveR - 0.02, waveR + 0.06, r));

    float sharp = smoothstep(0.15, 0.72, clamp(rimOut * 1.1 + rimIn * 0.85 + ticks * 0.9 + spokes * 0.8, 0.0, 1.0));
    vec3 col = mix(uCoreColor, mix(uRingColor, uAccentColor, rimIn * 0.65), sharp);
    col = min(col, vec3(2.15));

    float alpha = clamp(darkHalo * 0.68 + sharp * 0.92, 0.0, 0.94) * clamp(uOpacity, 0.0, 1.0);
    if (alpha < 0.015) discard;
    gl_FragColor = vec4(col, alpha);
    return;
  }

  // Dark obsidian negative-space backing so HDR runes pop cleanly over bright terrain
  float groundShadow = (1.0 - smoothstep(0.55, 0.98, r)) * 0.28;
  float outerInkHalo = (1.0 - smoothstep(0.016, 0.062, abs(r - 0.94))) * 0.44
                     + (1.0 - smoothstep(0.014, 0.050, abs(r - 0.66))) * 0.30;

  float rOuter1 = 1.0 - smoothstep(0.004, 0.015, abs(r - 0.94));
  float rOuter2 = 1.0 - smoothstep(0.003, 0.012, abs(r - 0.86));
  float rMid = 1.0 - smoothstep(0.004, 0.014, abs(r - 0.66));
  float rInner = 1.0 - smoothstep(0.003, 0.011, abs(r - 0.34));

  float ticksOuter = smoothstep(0.84, 0.96, cos((a + uTime * 0.85) * 32.0)) * step(0.865, r) * step(r, 0.935);
  float ticksMid = smoothstep(0.86, 0.97, cos((a - uTime * 1.35) * 16.0)) * step(0.67, r) * step(r, 0.75);

  vec2 pr1 = rot2(uTime * 0.55) * p;
  vec2 pr2 = rot2(-uTime * 0.65) * p;

  float filigree = 0.0;
  float accentMask = 0.0;
  if (uStyle < 0.5) {
    // Style 0: Starfall Celestial Hexagram Astrolabe
    float hexL = (1.0 - smoothstep(0.004, 0.015, abs(hexDist(pr1) - 0.76))) * step(r, 0.85);
    float tri1 = 1.0 - smoothstep(0.006, 0.019, abs(triDist(pr1 * 1.32)));
    float tri2 = 1.0 - smoothstep(0.006, 0.019, abs(triDist(vec2(pr2.x, -pr2.y) * 1.32)));
    float star = max(tri1, tri2) * step(r, 0.84);
    float spokes = pow(max(0.0001, abs(cos((a + uTime * 0.3) * 3.0))), 38.0) * smoothstep(0.22, 0.34, r) * (1.0 - smoothstep(0.82, 0.92, r));
    filigree = clamp(star * 0.95 + hexL * 0.75 + spokes * 0.7, 0.0, 1.0);
    accentMask = clamp(star * 0.9 + rInner + ticksMid * 0.85, 0.0, 1.0);
  } else {
    // Style 2: Stampede Sovereign 8-Point Crown Rune-Sigil Shockwaves
    float oct1 = (1.0 - smoothstep(0.004, 0.016, abs(octDist(pr1) - 0.74))) * step(r, 0.86);
    float oct2 = (1.0 - smoothstep(0.004, 0.016, abs(octDist(rot2(0.392699) * pr2) - 0.74))) * step(r, 0.86);
    float crownSpokes = pow(max(0.0001, abs(cos((a + uTime * 0.9) * 4.0))), 30.0) * smoothstep(0.28, 0.40, r) * (1.0 - smoothstep(0.84, 0.95, r));
    // Repeating outward expanding shockwave rune rings
    float pulse1 = 1.0 - smoothstep(0.005, 0.024, abs(r - fract(uTime * 1.15)));
    float pulse2 = 1.0 - smoothstep(0.005, 0.022, abs(r - fract(uTime * 1.15 + 0.5)));
    float wave = (pulse1 + pulse2 * 0.8) * smoothstep(0.18, 0.32, r) * (1.0 - smoothstep(0.85, 0.98, r));
    filigree = clamp(max(oct1, oct2) * 0.95 + crownSpokes * 0.9 + wave * 0.85, 0.0, 1.0);
    accentMask = clamp(max(oct1, oct2) * 0.8 + crownSpokes * 0.85 + rMid, 0.0, 1.0);
  }

  float scan = (1.0 - smoothstep(0.0, 0.022, abs(r - fract(uTime * 0.75)))) * (1.0 - smoothstep(0.76, 0.95, r));
  float lineMask = clamp(
    rOuter1 * 1.15 + rOuter2 * 0.88 + rMid * 0.88 + rInner * 0.82 +
    ticksOuter * 0.92 + ticksMid * 0.85 + filigree + scan * 0.32,
    0.0, 1.0
  );
  float sharpLine = smoothstep(0.16, 0.74, lineMask);

  vec3 lineCol = mix(uRingColor, uAccentColor, clamp(accentMask, 0.0, 1.0));
  vec3 col = mix(uCoreColor, lineCol, sharpLine);
  col = min(col, vec3(2.15));

  float endFade = 1.0 - smoothstep(0.82, 1.0, prog);
  float alpha = clamp(groundShadow + outerInkHalo + sharpLine * 0.94, 0.0, 0.95) *
                clamp(uOpacity, 0.0, 1.0) * (0.25 + 0.75 * endFade);
  if (alpha < 0.015) discard;
  gl_FragColor = vec4(col, alpha);
}
`;

/** 4. Singularity Swirling Accretion Vortex Disc Shader (`NormalBlending`). */
const ACCRETION_DISC_VERT = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const ACCRETION_DISC_FRAG = /* glsl */ `
uniform vec3 uCoreColor;
uniform vec3 uSpiralColor;
uniform vec3 uHotRimColor;
uniform float uTime;
uniform float uProgress;
uniform float uOpacity;
varying vec2 vUv;

float hash21(vec2 p) {
  p = fract(p * vec2(127.1, 311.7));
  p += dot(p, p + 34.5);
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
  // vUv.x = angle [0..1], vUv.y = radius [0 inner photon edge .. 1 outer halo]
  float ang = vUv.x * 6.2831853;
  float r = vUv.y;

  // Logarithmic gravitational spiral arms winding inward toward event horizon
  float twist = ang * 3.0 + log(max(r + 0.14, 0.05)) * 7.8 - uTime * 6.5;
  float arm1 = sin(twist) * 0.5 + 0.5;
  float arm2 = sin(ang * 5.0 + r * 14.0 - uTime * 9.5) * 0.5 + 0.5;
  float turb = vnoise(vec2(cos(ang) * 2.5 + uTime * 1.8, sin(ang) * 2.5 + r * 5.5));

  float spiralPlasma = pow(max(arm1 * 0.65 + arm2 * 0.35, 0.0001), 2.1) * (0.65 + 0.35 * turb);
  // Dark obsidian dust lanes cutting starkly between glowing plasma filaments
  float dustLane = smoothstep(0.28, 0.68, arm1 * 0.72 + turb * 0.36);

  // Blazing golden-amber photon-ring rim hugging the inner event horizon (r near 0)
  float innerHot = 1.0 - smoothstep(0.0, 0.24, r);
  float innerRazor = 1.0 - smoothstep(0.0, 0.085, r);
  float outerFade = 1.0 - smoothstep(0.58, 1.0, r + (turb - 0.5) * 0.18);
  float innerClip = smoothstep(0.0, 0.025, r);

  vec3 col = mix(uCoreColor, uSpiralColor, clamp(spiralPlasma * 1.15 * dustLane, 0.0, 1.0));
  col = mix(col, uHotRimColor, clamp(innerHot * 0.85 + innerRazor * 0.65, 0.0, 1.0));
  col += uHotRimColor * (innerRazor * 0.45);
  col = min(col, vec3(2.2));

  float discDensity = mix(0.68, 0.95, clamp(spiralPlasma + innerHot, 0.0, 1.0));
  float alpha = innerClip * outerFade * discDensity * clamp(uOpacity, 0.0, 1.0) * (1.0 - uProgress * 0.12);
  if (alpha < 0.015) discard;
  gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.96));
}
`;

/** 5. Faceted Glowing Starfall Meteor Spear with Dark Charred Core Shader (`NormalBlending`). */
const METEOR_SPEAR_VERT = /* glsl */ `
varying vec3 vNormal;
varying vec3 vViewDir;
varying vec3 vLocalPos;
varying vec2 vUv;

void main() {
  vUv = uv;
  vLocalPos = position;
  vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
  vNormal = normalize(normalMatrix * normal);
  vViewDir = normalize(-mvPos.xyz);
  gl_Position = projectionMatrix * mvPos;
}
`;

const METEOR_SPEAR_FRAG = /* glsl */ `
uniform vec3 uCharColor;
uniform vec3 uRimColor;
uniform vec3 uTipColor;
uniform float uTime;
uniform float uOpacity;
varying vec3 vNormal;
varying vec3 vViewDir;
varying vec3 vLocalPos;
varying vec2 vUv;

void main() {
  vec3 N = normalize(vNormal);
  vec3 V = normalize(vViewDir);
  float ndv = clamp(abs(dot(N, V)), 0.0, 1.0);
  float fresnel = pow(max(1.0 - ndv, 0.0001), 2.0);

  // Faceted directional bevel shading on the dark charred obsidian spear body
  vec3 keyDir = normalize(vec3(0.42, 0.78, 0.46));
  float facetLit = mix(0.28, 1.0, smoothstep(-0.25, 0.72, dot(N, keyDir)));

  // Glowing starlight fracture veins running up the charred meteor shaft
  float veinA = sin(vLocalPos.y * 4.5 + vLocalPos.x * 16.0 - uTime * 18.0);
  float veinB = sin(vLocalPos.y * 7.2 - vLocalPos.z * 14.0 - uTime * 22.0);
  float seam = clamp(pow(max(1.0 - abs(veinA), 0.0001), 10.0) + pow(max(1.0 - abs(veinB), 0.0001), 12.0) * 0.7, 0.0, 1.0);

  // vUv.y = 0 at superheated meteor tip -> 1 at upper trailing plasma wake
  float tipHeat = 1.0 - smoothstep(0.0, 0.24, vUv.y);
  float tailFade = 1.0 - smoothstep(0.55, 1.0, vUv.y);
  float tailStreak = sin(vUv.x * 37.699 + vUv.y * 16.0 - uTime * 26.0) * 0.5 + 0.5;
  float wakeAlpha = mix(1.0, 0.35 + 0.65 * tailStreak, smoothstep(0.35, 0.85, vUv.y)) * smoothstep(1.0, 0.78, vUv.y);

  vec3 charredCore = uCharColor * facetLit;
  vec3 col = charredCore;
  col += uRimColor * (fresnel * 1.45 + seam * 0.95);
  col = mix(col, uTipColor, clamp(tipHeat * 0.88 + fresnel * tipHeat * 0.35, 0.0, 1.0));
  col = min(col, vec3(2.2));

  float alpha = clamp(mix(0.96, 0.82, smoothstep(0.3, 0.9, vUv.y)) * wakeAlpha * (0.45 + 0.55 * tailFade + fresnel * 0.45), 0.0, 0.98)
              * clamp(uOpacity, 0.0, 1.0);
  if (alpha < 0.015) discard;
  gl_FragColor = vec4(col, alpha);
}
`;

/** 6. Dark-Core + Segmented HDR Rim Torus Ring Shader (`NormalBlending`). */
const RIM_TORUS_VERT = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const RIM_TORUS_FRAG = /* glsl */ `
uniform vec3 uCoreColor;
uniform vec3 uRimColor;
uniform vec3 uHotColor;
uniform float uTime;
uniform float uOpacity;
uniform float uSegments;
varying vec2 vUv;

void main() {
  float cross = abs(fract(vUv.y + 0.25) * 2.0 - 1.0); // 0 = dark obsidian center band, 1 = razor HDR outer rim
  float rim = smoothstep(0.42, 0.86, cross);
  float razor = smoothstep(0.80, 0.97, cross);
  float ticks = smoothstep(0.20, 0.52, sin(vUv.x * 6.2831853 * uSegments - uTime * 8.0) * 0.5 + 0.5);

  vec3 col = mix(uCoreColor, uRimColor, pow(rim, 1.25));
  col = mix(col, uHotColor, razor * (0.55 + 0.45 * ticks));
  col = min(col, vec3(2.2));

  float alpha = (0.58 + 0.36 * rim + 0.06 * ticks) * clamp(uOpacity, 0.0, 1.0);
  if (alpha < 0.015) discard;
  gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.95));
}
`;

/** 7. Sculpted Dark-Core Metallic Rune Prong / Hexagram Bar Shader (`NormalBlending`). */
const FACETED_RUNE_VERT = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const FACETED_RUNE_FRAG = /* glsl */ `
uniform vec3 uCoreColor;
uniform vec3 uRimColor;
uniform vec3 uHotColor;
uniform float uTime;
uniform float uOpacity;
varying vec2 vUv;

void main() {
  float edge = abs(vUv.y - 0.5) * 2.0;
  float tip = smoothstep(0.62, 1.0, vUv.x);
  float rim = smoothstep(0.46, 0.88, edge);
  float pulse = 0.82 + 0.18 * sin(uTime * 7.0 + vUv.x * 8.0);

  vec3 col = mix(uCoreColor, uRimColor * pulse, clamp(rim + tip * 0.72, 0.0, 1.0));
  col = mix(col, uHotColor, smoothstep(0.80, 0.98, max(edge, tip)) * 0.75);
  col = min(col, vec3(2.2));

  float alpha = (0.76 + 0.22 * rim) * clamp(uOpacity, 0.0, 1.0);
  if (alpha < 0.015) discard;
  gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.95));
}
`;

// ============================================================================
// Material Factories (Zero Per-Frame Allocations)
// ============================================================================

function makeDarkSlashMat(mode: number): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    vertexShader: DARK_SLASH_VERT,
    fragmentShader: DARK_SLASH_FRAG,
    uniforms: {
      uCoreColor: { value: new THREE.Color(0.04, 0.01, 0.03) },
      uRimColor: { value: new THREE.Color(2.05, 0.45, 0.72) },
      uHotColor: { value: new THREE.Color(2.2, 1.85, 0.95) },
      uTime: { value: 0 },
      uProgress: { value: 0 },
      uOpacity: { value: 0 },
      uMode: { value: mode },
    },
    blending: THREE.NormalBlending,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    toneMapped: false,
  });
}

function makeFresnelVoidMat(mode: number): THREE.ShaderMaterial {
  const isEventHorizon = mode < 0.5;
  return new THREE.ShaderMaterial({
    vertexShader: FRESNEL_VOID_VERT,
    fragmentShader: FRESNEL_VOID_FRAG,
    uniforms: {
      uCoreColor: { value: new THREE.Color(0.02, 0.01, 0.04) },
      uRimColor: { value: new THREE.Color(2.15, 1.45, 0.65) },
      uAccentColor: { value: new THREE.Color(1.45, 0.35, 2.05) },
      uTime: { value: 0 },
      uProgress: { value: 0 },
      uOpacity: { value: isEventHorizon ? 1 : 0 },
      uMode: { value: mode },
    },
    blending: THREE.NormalBlending,
    transparent: true,
    depthWrite: isEventHorizon,
    side: isEventHorizon ? THREE.FrontSide : THREE.DoubleSide,
    toneMapped: false,
  });
}

function makeRuneCircleMat(style: number): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    vertexShader: RUNE_CIRCLE_VERT,
    fragmentShader: RUNE_CIRCLE_FRAG,
    uniforms: {
      uRingColor: { value: new THREE.Color(0.55, 1.65, 2.15) },
      uAccentColor: { value: new THREE.Color(2.1, 1.72, 0.62) },
      uCoreColor: { value: new THREE.Color(0.02, 0.03, 0.07) },
      uTime: { value: 0 },
      uProgress: { value: 0 },
      uOpacity: { value: 0 },
      uStyle: { value: style },
    },
    blending: THREE.NormalBlending,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    toneMapped: false,
  });
}

function makeAccretionDiscMat(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    vertexShader: ACCRETION_DISC_VERT,
    fragmentShader: ACCRETION_DISC_FRAG,
    uniforms: {
      uCoreColor: { value: new THREE.Color(0.04, 0.015, 0.08) },
      uSpiralColor: { value: new THREE.Color(1.55, 0.42, 2.15) },
      uHotRimColor: { value: new THREE.Color(2.2, 1.52, 0.58) },
      uTime: { value: 0 },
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

function makeMeteorSpearMat(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    vertexShader: METEOR_SPEAR_VERT,
    fragmentShader: METEOR_SPEAR_FRAG,
    uniforms: {
      uCharColor: { value: new THREE.Color(0.07, 0.08, 0.13) },
      uRimColor: { value: new THREE.Color(0.55, 1.68, 2.18) },
      uTipColor: { value: new THREE.Color(1.92, 2.15, 2.2) },
      uTime: { value: 0 },
      uOpacity: { value: 0 },
    },
    blending: THREE.NormalBlending,
    transparent: true,
    depthWrite: false,
    side: THREE.FrontSide,
    toneMapped: false,
  });
}

function makeRimTorusMat(segments = 16): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    vertexShader: RIM_TORUS_VERT,
    fragmentShader: RIM_TORUS_FRAG,
    uniforms: {
      uCoreColor: { value: new THREE.Color(0.04, 0.02, 0.05) },
      uRimColor: { value: new THREE.Color(2.0, 0.85, 0.72) },
      uHotColor: { value: new THREE.Color(2.2, 1.92, 1.2) },
      uTime: { value: 0 },
      uOpacity: { value: 0 },
      uSegments: { value: segments },
    },
    blending: THREE.NormalBlending,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    toneMapped: false,
  });
}

function makeFacetedRuneMat(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    vertexShader: FACETED_RUNE_VERT,
    fragmentShader: FACETED_RUNE_FRAG,
    uniforms: {
      uCoreColor: { value: new THREE.Color(0.03, 0.05, 0.04) },
      uRimColor: { value: new THREE.Color(2.05, 1.72, 0.58) },
      uHotColor: { value: new THREE.Color(2.2, 2.02, 1.25) },
      uTime: { value: 0 },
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
// Slot Interfaces
// ============================================================================

interface JudgmentSlot {
  active: boolean;
  age: number;
  dur: number;
  group: THREE.Group;
  ribbonsGroup: THREE.Group;
  ribbons: THREE.Group[];
  pillars: THREE.Mesh[];
  detonateSphere: THREE.Mesh;
  detonateCore: THREE.Mesh;
  ringA: THREE.Mesh;
  ringB: THREE.Mesh;
  ribbonMat: THREE.ShaderMaterial;
  pillarMat: THREE.ShaderMaterial;
  sphereMat: THREE.ShaderMaterial;
  sphereCoreMat: THREE.ShaderMaterial;
  ringMat: THREE.ShaderMaterial;
  tintR: number;
  tintG: number;
  tintB: number;
}

interface StarfallLance {
  mesh: THREE.Mesh;
  impactDisc: THREE.Mesh;
  impactMat: THREE.ShaderMaterial;
  ox: number;
  oz: number;
  delay: number;
  fallDur: number;
  impactDur: number;
}

interface StarfallSlot {
  active: boolean;
  age: number;
  dur: number;
  group: THREE.Group;
  runeDisc: THREE.Mesh;
  runeOuter: THREE.Mesh;
  runeStar: THREE.Mesh;
  runeDiscMat: THREE.ShaderMaterial;
  runeOuterMat: THREE.ShaderMaterial;
  runeStarMat: THREE.ShaderMaterial;
  lanceMat: THREE.ShaderMaterial;
  lances: StarfallLance[];
}

interface SingularitySlot {
  active: boolean;
  age: number;
  dur: number;
  group: THREE.Group;
  voidSphere: THREE.Mesh;
  accretionGroup: THREE.Group;
  accretionDisc: THREE.Mesh;
  accretionRim: THREE.Mesh;
  collapseRings: THREE.Mesh[];
  supernovaSphere: THREE.Mesh;
  supernovaCorona: THREE.Mesh;
  shockwaveTorus: THREE.Mesh;
  shockDisc: THREE.Mesh;
  voidMat: THREE.ShaderMaterial;
  discMat: THREE.ShaderMaterial;
  rimMat: THREE.ShaderMaterial;
  collapseMat: THREE.ShaderMaterial;
  supernovaMat: THREE.ShaderMaterial;
  coronaMat: THREE.ShaderMaterial;
  shockMat: THREE.ShaderMaterial;
  shockDiscMat: THREE.ShaderMaterial;
}

interface StampedeSlot {
  active: boolean;
  age: number;
  dur: number;
  group: THREE.Group;
  sigilGroup: THREE.Group;
  sigilDiscMat: THREE.ShaderMaterial;
  sigilOuterMat: THREE.ShaderMaterial;
  crownProngsMat: THREE.ShaderMaterial;
  blades: THREE.Group[];
  bladeMat: THREE.ShaderMaterial;
  bladeCoreMat: THREE.ShaderMaterial;
  baseYaw: number;
}

// ============================================================================
// Procedural Sculpted & UV-Mapped Geometries
// ============================================================================

/** Tapered diamond-ribbon geometry spanning `length` along local X with clean UVs (x: 0..1 length, y: 0..1 width). */
function buildSlashRibbonGeo(length: number, width: number, archZ: number): THREE.BufferGeometry {
  const segs = 20;
  const vertCount = (segs + 1) * 2;
  const pos = new Float32Array(vertCount * 3);
  const uv = new Float32Array(vertCount * 2);
  const idx: number[] = [];

  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const s = (u - 0.5) * 2; // -1..1
    const env = Math.pow(Math.max(0, 1 - s * s), 0.72);
    const x = s * (length * 0.5);
    const hw = width * 0.5 * env;
    const z = Math.cos(s * Math.PI * 0.5) * archZ;

    const i0 = i * 2;
    const i1 = i0 + 1;
    pos[i0 * 3] = x;
    pos[i0 * 3 + 1] = -hw;
    pos[i0 * 3 + 2] = z;
    uv[i0 * 2] = u;
    uv[i0 * 2 + 1] = 0;

    pos[i1 * 3] = x;
    pos[i1 * 3 + 1] = hw;
    pos[i1 * 3 + 2] = z;
    uv[i1 * 2] = u;
    uv[i1 * 2 + 1] = 1;

    if (i < segs) {
      idx.push(i0, i1, i0 + 2, i1, i1 + 2, i0 + 2);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geo.setIndex(idx);
  return geo;
}

/** Vertical crossed dark-ink judgment slash pillar (2 orthogonal tapered blades) with UVs. */
function buildJudgmentPillarGeo(height: number, width: number): THREE.BufferGeometry {
  const segs = 12;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let plane = 0; plane < 2; plane++) {
    const baseVert = positions.length / 3;
    const cosP = plane === 0 ? 1 : 0;
    const sinP = plane === 0 ? 0 : 1;
    for (let i = 0; i <= segs; i++) {
      const u = i / segs; // 0 bottom -> 1 razor skyward spire
      const y = (u - 0.15) * height;
      const env = Math.pow(Math.sin(u * Math.PI), 0.58) * (1.15 - u * 0.55);
      const hw = width * 0.5 * Math.max(0.04, env);

      positions.push(-hw * cosP, y, -hw * sinP);
      uvs.push(u, 0);
      positions.push(hw * cosP, y, hw * sinP);
      uvs.push(u, 1);

      if (i < segs) {
        const i0 = baseVert + i * 2;
        const i1 = i0 + 1;
        indices.push(i0, i1, i0 + 2, i1, i1 + 2, i0 + 2);
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  return geo;
}

/** Hexagram star rune geometry lying flat in the XZ plane with clean UVs for dark-core glowing bars. */
function buildHexagramGeo(radius: number, thickness: number): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  let baseVert = 0;

  const addBar = (x0: number, z0: number, x1: number, z1: number): void => {
    const dx = x1 - x0;
    const dz = z1 - z0;
    const len = Math.hypot(dx, dz) || 1;
    const nx = (-dz / len) * (thickness * 0.5);
    const nz = (dx / len) * (thickness * 0.5);
    positions.push(
      x0 + nx, 0, z0 + nz,
      x0 - nx, 0, z0 - nz,
      x1 + nx, 0, z1 + nz,
      x1 - nx, 0, z1 - nz,
    );
    uvs.push(0, 0, 0, 1, 1, 0, 1, 1);
    indices.push(baseVert, baseVert + 1, baseVert + 2, baseVert + 1, baseVert + 3, baseVert + 2);
    baseVert += 4;
  };

  for (let tri = 0; tri < 2; tri++) {
    const offset = tri * (Math.PI / 3);
    for (let k = 0; k < 3; k++) {
      const a0 = offset + (k * Math.PI * 2) / 3;
      const a1 = offset + ((k + 1) * Math.PI * 2) / 3;
      addBar(Math.cos(a0) * radius, Math.sin(a0) * radius, Math.cos(a1) * radius, Math.sin(a1) * radius);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  return geo;
}

/**
 * Sculpted 6-sided faceted meteor spear geometry (`length` along +Y from tip y=0 up to wake y=length).
 * Non-indexed so every angular obsidian facet has razor-sharp face normals for directional + Fresnel rim shading.
 */
function buildMeteorSpearGeo(length: number, radius: number): THREE.BufferGeometry {
  const rings: ReadonlyArray<readonly [number, number]> = [
    [0.0, 0.03],    // Razor impact needle tip
    [0.08, 1.38],   // Flared faceted arrowhead barbs
    [0.16, 1.52],   // Widest jagged crystal collar
    [0.24, 0.82],   // Pinched spear neck
    [0.36, 1.06],   // Armored charred shaft swell
    [0.58, 0.72],   // Mid wake taper
    [0.82, 0.36],   // Upper wake taper
    [1.0, 0.06],    // Trailing tail tip
  ];
  const sides = 6;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let r = 0; r < rings.length; r++) {
    const [u, rMul] = rings[r];
    const y = u * length;
    const rad = radius * rMul;
    for (let s = 0; s < sides; s++) {
      const a = (s / sides) * Math.PI * 2;
      // Alternating ridge flare for crystalline/basalt arrowhead silhouette
      const ridge = (s % 2 === 0 && r >= 1 && r <= 4) ? 1.18 : 0.92;
      positions.push(Math.cos(a) * rad * ridge, y, Math.sin(a) * rad * ridge);
      uvs.push(s / sides, u);
    }
  }

  for (let r = 0; r < rings.length - 1; r++) {
    const rowA = r * sides;
    const rowB = (r + 1) * sides;
    for (let s = 0; s < sides; s++) {
      const sn = (s + 1) % sides;
      indices.push(rowA + s, rowA + sn, rowB + s, rowA + sn, rowB + sn, rowB + s);
    }
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  indexed.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  indexed.setIndex(indices);
  const geo = indexed.toNonIndexed();
  indexed.dispose();
  geo.computeVertexNormals();
  return geo;
}

/** Polar UV-mapped annular disc in the XZ plane (`uv.x` = angle 0..1, `uv.y` = radius 0..1) for Singularity accretion vortex. */
function buildAnnularDiscGeo(innerR: number, outerR: number, segs: number): THREE.BufferGeometry {
  const vertCount = (segs + 1) * 2;
  const pos = new Float32Array(vertCount * 3);
  const uv = new Float32Array(vertCount * 2);
  const idx: number[] = [];

  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const a = u * Math.PI * 2;
    const ca = Math.cos(a);
    const sa = Math.sin(a);

    const i0 = i * 2;
    const i1 = i0 + 1;
    pos[i0 * 3] = ca * innerR;
    pos[i0 * 3 + 1] = 0;
    pos[i0 * 3 + 2] = sa * innerR;
    uv[i0 * 2] = u;
    uv[i0 * 2 + 1] = 0;

    pos[i1 * 3] = ca * outerR;
    pos[i1 * 3 + 1] = 0;
    pos[i1 * 3 + 2] = sa * outerR;
    uv[i1 * 2] = u;
    uv[i1 * 2 + 1] = 1;

    if (i < segs) {
      idx.push(i0, i1, i0 + 2, i1, i1 + 2, i0 + 2);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geo.setIndex(idx);
  return geo;
}

/** Swept crescent astral spirit blade geometry pointing forward along local -Z with clean UVs. */
function buildAstralBladeGeo(length: number, width: number): THREE.BufferGeometry {
  const segs = 16;
  const vertCount = (segs + 1) * 2;
  const pos = new Float32Array(vertCount * 3);
  const uv = new Float32Array(vertCount * 2);
  const idx: number[] = [];

  for (let i = 0; i <= segs; i++) {
    const u = i / segs; // 0 = trailing tail (+Z), 1 = razor nose (-Z)
    const z = lerp(length * 0.55, -length * 0.45, u);
    const curveX = Math.sin(u * Math.PI) * 0.36;
    const w = width * Math.pow(Math.sin(u * Math.PI), 0.58) * (0.45 + 0.55 * u);

    const i0 = i * 2;
    const i1 = i0 + 1;
    pos[i0 * 3] = curveX - w * 0.35;
    pos[i0 * 3 + 1] = -w * 0.45;
    pos[i0 * 3 + 2] = z;
    uv[i0 * 2] = u;
    uv[i0 * 2 + 1] = 0;

    pos[i1 * 3] = curveX + w * 0.65;
    pos[i1 * 3 + 1] = w * 0.55;
    pos[i1 * 3 + 2] = z;
    uv[i1 * 2] = u;
    uv[i1 * 2 + 1] = 1;

    if (i < segs) {
      idx.push(i0, i1, i0 + 2, i1, i1 + 2, i0 + 2);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geo.setIndex(idx);
  return geo;
}

/** Radial crown-spire geometry for Sovereign Pack Stampede's ground sigil with UVs. */
function buildCrownProngsGeo(innerR: number, outerR: number, count: number): THREE.BufferGeometry {
  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2;
    const da = 0.14;
    const b = i * 3;
    pos.push(
      Math.cos(a - da) * innerR, 0, Math.sin(a - da) * innerR,
      Math.cos(a + da) * innerR, 0, Math.sin(a + da) * innerR,
      Math.cos(a) * outerR, 0.14, Math.sin(a) * outerR,
    );
    uv.push(0, 0, 0, 1, 1, 0.5);
    idx.push(b, b + 1, b + 2);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  return geo;
}

// ============================================================================
// UltView Controller
// ============================================================================

export class UltView {
  readonly group = new THREE.Group();

  private readonly scene: THREE.Scene;
  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];

  private readonly judgments: JudgmentSlot[] = [];
  private readonly starfalls: StarfallSlot[] = [];
  private readonly singularities: SingularitySlot[] = [];
  private readonly stampedes: StampedeSlot[] = [];

  private readonly tmpColor = new THREE.Color();

  // 0.85s WuWa Liberation Camera Whip state
  private camT = 0;
  private camApplying = false;
  private disposed = false;

  constructor(scene: THREE.Scene) {
    this.scene = scene;
    this.group.frustumCulled = false;

    const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => { this.geometries.push(g); return g; };
    const trackMat = <T extends THREE.Material>(m: T): T => { this.materials.push(m); return m; };

    // Shared geometries across pools
    const slashOuterGeo = trackGeo(buildSlashRibbonGeo(11.4, 1.02, 0.38));
    const judgmentPillarGeo = trackGeo(buildJudgmentPillarGeo(9.2, 1.35));
    const unitSphereGeo = trackGeo(new THREE.SphereGeometry(1.0, 24, 18));
    const unitTorusGeo = trackGeo(new THREE.TorusGeometry(1.0, 0.082, 8, 44));

    const runeDiscGeo = trackGeo(new THREE.PlaneGeometry(13.6, 13.6));
    const runeOuterGeo = trackGeo(new THREE.TorusGeometry(6.5, 0.12, 8, 48));
    const runeStarGeo = trackGeo(buildHexagramGeo(6.25, 0.16));
    const meteorSpearGeo = trackGeo(buildMeteorSpearGeo(9.2, 0.25));
    const impactDiscGeo = trackGeo(new THREE.PlaneGeometry(2.6, 2.6));

    const voidSphereGeo = trackGeo(new THREE.SphereGeometry(1.6, 24, 18));
    const accretionDiscGeo = trackGeo(buildAnnularDiscGeo(1.68, 4.65, 56));
    const accretionRimGeo = trackGeo(new THREE.TorusGeometry(1.74, 0.11, 8, 44));
    const collapseRingGeo = trackGeo(new THREE.TorusGeometry(1.0, 0.072, 8, 40));
    const shockTorusGeo = trackGeo(new THREE.TorusGeometry(1.0, 0.095, 10, 48));
    const shockDiscGeo = trackGeo(buildAnnularDiscGeo(0.45, 1.05, 48));

    const sigilDiscGeo = trackGeo(new THREE.PlaneGeometry(10.6, 10.6));
    const sigilOuterGeo = trackGeo(new THREE.TorusGeometry(4.85, 0.11, 8, 48));
    const crownProngsGeo = trackGeo(buildCrownProngsGeo(3.15, 5.35, 8));
    const astralBladeGeo = trackGeo(buildAstralBladeGeo(3.6, 1.02));
    const astralCoreGeo = trackGeo(buildAstralBladeGeo(3.35, 0.44));

    // ---- Pool 0: Judgment (Horizon Sever / Dark-Ink Judgment Slash Pillars & Moon-Cross) ----
    const ribbonAngles: ReadonlyArray<readonly [number, number, number]> = [
      [0.14, -0.34, 0.64],
      [-0.12, 0.34, -0.64],
      [0.22, 0.0, 0.06],
    ];
    const pillarOffsets: ReadonlyArray<readonly [number, number, number]> = [
      [0.0, 0.0, 0.0],
      [-2.3, 0.2, -1.1],
      [2.3, -0.15, 1.1],
    ];
    for (let i = 0; i < POOL_PER_KIND; i++) {
      const group = new THREE.Group();
      group.visible = false;
      const ribbonsGroup = new THREE.Group();

      const ribbonMat = trackMat(makeDarkSlashMat(0));
      const pillarMat = trackMat(makeDarkSlashMat(0));
      const sphereMat = trackMat(makeFresnelVoidMat(1));
      const sphereCoreMat = trackMat(makeFresnelVoidMat(1));
      const ringMat = trackMat(makeRimTorusMat(18));

      const ribbons: THREE.Group[] = [];
      for (let k = 0; k < 3; k++) {
        const r = new THREE.Group();
        const [rx, ry, rz] = ribbonAngles[k];
        r.rotation.set(rx, ry, rz);
        const outer = new THREE.Mesh(slashOuterGeo, ribbonMat);
        outer.renderOrder = 10;
        r.add(outer);
        ribbonsGroup.add(r);
        ribbons.push(r);
      }

      const pillars: THREE.Mesh[] = [];
      for (let k = 0; k < JUDGMENT_PILLARS; k++) {
        const p = new THREE.Mesh(judgmentPillarGeo, pillarMat);
        const [px, py, pz] = pillarOffsets[k];
        p.position.set(px, py - 1.2, pz);
        p.rotation.set((k - 1) * 0.14, k * 0.9, (k - 1) * 0.18);
        p.visible = false;
        p.renderOrder = 11;
        group.add(p);
        pillars.push(p);
      }

      const detonateSphere = new THREE.Mesh(unitSphereGeo, sphereMat);
      const detonateCore = new THREE.Mesh(unitSphereGeo, sphereCoreMat);
      const ringA = new THREE.Mesh(unitTorusGeo, ringMat);
      const ringB = new THREE.Mesh(unitTorusGeo, ringMat);
      ringA.rotation.set(Math.PI * 0.5 + 0.58, 0.3, 0);
      ringB.rotation.set(Math.PI * 0.5 - 0.58, -0.3, 0);
      detonateSphere.renderOrder = 9;
      detonateCore.renderOrder = 10;
      ringA.renderOrder = 11;
      ringB.renderOrder = 11;

      detonateSphere.visible = false;
      detonateCore.visible = false;
      ringA.visible = false;
      ringB.visible = false;

      group.add(ribbonsGroup, detonateSphere, detonateCore, ringA, ringB);
      group.traverse((o) => { o.frustumCulled = false; });
      this.group.add(group);
      this.judgments.push({
        active: false,
        age: 0,
        dur: JUDGMENT_DUR,
        group,
        ribbonsGroup,
        ribbons,
        pillars,
        detonateSphere,
        detonateCore,
        ringA,
        ringB,
        ribbonMat,
        pillarMat,
        sphereMat,
        sphereCoreMat,
        ringMat,
        tintR: 2.0,
        tintG: 0.45,
        tintB: 0.72,
      });
    }

    // ---- Pool 1: Starfall (Faceted Glowing Meteor Spears with Dark Charred Cores) ----
    const GOLDEN_ANGLE = 2.399963229728653;
    for (let i = 0; i < POOL_PER_KIND; i++) {
      const group = new THREE.Group();
      group.visible = false;

      const runeDiscMat = trackMat(makeRuneCircleMat(0));
      const runeOuterMat = trackMat(makeRimTorusMat(24));
      const runeStarMat = trackMat(makeFacetedRuneMat());
      const lanceMat = trackMat(makeMeteorSpearMat());

      const runeDisc = new THREE.Mesh(runeDiscGeo, runeDiscMat);
      runeDisc.rotation.x = -Math.PI * 0.5;
      runeDisc.position.y = 0.12;
      runeDisc.renderOrder = 8;

      const runeOuter = new THREE.Mesh(runeOuterGeo, runeOuterMat);
      runeOuter.rotation.x = Math.PI * 0.5;
      runeOuter.position.y = 0.16;
      runeOuter.renderOrder = 9;

      const runeStar = new THREE.Mesh(runeStarGeo, runeStarMat);
      runeStar.position.y = 0.18;
      runeStar.renderOrder = 9;

      group.add(runeDisc, runeOuter, runeStar);

      const lances: StarfallLance[] = [];
      for (let k = 0; k < STARFALL_LANCES; k++) {
        const frac = (k + 0.5) / STARFALL_LANCES;
        const r = Math.sqrt(frac) * 5.85;
        const ang = k * GOLDEN_ANGLE + i * 0.7;
        const ox = Math.cos(ang) * r;
        const oz = Math.sin(ang) * r;

        const spearMesh = new THREE.Mesh(meteorSpearGeo, lanceMat);
        spearMesh.visible = false;
        spearMesh.rotation.y = ang;
        spearMesh.renderOrder = 10;
        group.add(spearMesh);

        const impactMat = trackMat(makeRuneCircleMat(1));
        const impactDisc = new THREE.Mesh(impactDiscGeo, impactMat);
        impactDisc.rotation.x = -Math.PI * 0.5;
        impactDisc.position.set(ox, 0.14, oz);
        impactDisc.visible = false;
        impactDisc.renderOrder = 9;
        group.add(impactDisc);

        lances.push({
          mesh: spearMesh,
          impactDisc,
          impactMat,
          ox,
          oz,
          delay: 0.05 + (k / (STARFALL_LANCES - 1)) * 0.62,
          fallDur: 0.24,
          impactDur: 0.42,
        });
      }

      group.traverse((o) => { o.frustumCulled = false; });
      this.group.add(group);
      this.starfalls.push({
        active: false,
        age: 0,
        dur: STARFALL_DUR,
        group,
        runeDisc,
        runeOuter,
        runeStar,
        runeDiscMat,
        runeOuterMat,
        runeStarMat,
        lanceMat,
        lances,
      });
    }

    // ---- Pool 2: Singularity (Obsidian-Void Event Horizon + Blazing Accretion Rim) ----
    const ringTilts: ReadonlyArray<readonly [number, number, number]> = [
      [Math.PI * 0.5, 0, 0],
      [Math.PI * 0.28, 0.52, 0.35],
      [-Math.PI * 0.28, -0.45, 0.42],
    ];
    for (let i = 0; i < POOL_PER_KIND; i++) {
      const group = new THREE.Group();
      group.visible = false;

      const voidMat = trackMat(makeFresnelVoidMat(0));
      const discMat = trackMat(makeAccretionDiscMat());
      const rimMat = trackMat(makeRimTorusMat(20));
      const collapseMat = trackMat(makeRimTorusMat(14));
      const supernovaMat = trackMat(makeFresnelVoidMat(1));
      const coronaMat = trackMat(makeFresnelVoidMat(1));
      const shockMat = trackMat(makeRimTorusMat(24));
      const shockDiscMat = trackMat(makeAccretionDiscMat());

      const voidSphere = new THREE.Mesh(voidSphereGeo, voidMat);
      voidSphere.renderOrder = 9;

      const accretionGroup = new THREE.Group();
      accretionGroup.rotation.set(0.26, 0, 0.14);
      const accretionDisc = new THREE.Mesh(accretionDiscGeo, discMat);
      accretionDisc.renderOrder = 10;
      const accretionRim = new THREE.Mesh(accretionRimGeo, rimMat);
      accretionRim.rotation.x = Math.PI * 0.5;
      accretionRim.renderOrder = 11;
      accretionGroup.add(accretionDisc, accretionRim);

      const collapseRings: THREE.Mesh[] = [];
      for (let k = 0; k < 3; k++) {
        const cr = new THREE.Mesh(collapseRingGeo, collapseMat);
        const [rx, ry, rz] = ringTilts[k];
        cr.rotation.set(rx, ry, rz);
        cr.renderOrder = 10;
        group.add(cr);
        collapseRings.push(cr);
      }

      const supernovaSphere = new THREE.Mesh(unitSphereGeo, supernovaMat);
      const supernovaCorona = new THREE.Mesh(unitSphereGeo, coronaMat);
      const shockwaveTorus = new THREE.Mesh(shockTorusGeo, shockMat);
      const shockDisc = new THREE.Mesh(shockDiscGeo, shockDiscMat);
      shockwaveTorus.rotation.x = Math.PI * 0.5;
      supernovaSphere.renderOrder = 10;
      supernovaCorona.renderOrder = 9;
      shockwaveTorus.renderOrder = 11;
      shockDisc.renderOrder = 10;
      supernovaSphere.visible = false;
      supernovaCorona.visible = false;
      shockwaveTorus.visible = false;
      shockDisc.visible = false;

      group.add(voidSphere, accretionGroup, supernovaSphere, supernovaCorona, shockwaveTorus, shockDisc);
      group.traverse((o) => { o.frustumCulled = false; });
      this.group.add(group);
      this.singularities.push({
        active: false,
        age: 0,
        dur: SINGULARITY_DUR,
        group,
        voidSphere,
        accretionGroup,
        accretionDisc,
        accretionRim,
        collapseRings,
        supernovaSphere,
        supernovaCorona,
        shockwaveTorus,
        shockDisc,
        voidMat,
        discMat,
        rimMat,
        collapseMat,
        supernovaMat,
        coronaMat,
        shockMat,
        shockDiscMat,
      });
    }

    // ---- Pool 3: Stampede (Sovereign Rune-Sigil Shockwaves + Dark-Ink Astral Spirit Blades) ----
    for (let i = 0; i < POOL_PER_KIND; i++) {
      const group = new THREE.Group();
      group.visible = false;

      const sigilDiscMat = trackMat(makeRuneCircleMat(2));
      const sigilOuterMat = trackMat(makeRimTorusMat(24));
      const crownProngsMat = trackMat(makeFacetedRuneMat());
      const bladeMat = trackMat(makeDarkSlashMat(1));
      const bladeCoreMat = trackMat(makeDarkSlashMat(1));

      const sigilGroup = new THREE.Group();
      sigilGroup.position.y = 0.14;
      const sigilDisc = new THREE.Mesh(sigilDiscGeo, sigilDiscMat);
      sigilDisc.rotation.x = -Math.PI * 0.5;
      sigilDisc.renderOrder = 8;
      const sigilOuter = new THREE.Mesh(sigilOuterGeo, sigilOuterMat);
      sigilOuter.rotation.x = Math.PI * 0.5;
      sigilOuter.position.y = 0.04;
      sigilOuter.renderOrder = 9;
      const crownProngs = new THREE.Mesh(crownProngsGeo, crownProngsMat);
      crownProngs.position.y = 0.05;
      crownProngs.renderOrder = 9;
      sigilGroup.add(sigilDisc, sigilOuter, crownProngs);
      group.add(sigilGroup);

      const blades: THREE.Group[] = [];
      for (let k = 0; k < STAMPEDE_BLADES; k++) {
        const bg = new THREE.Group();
        const aura = new THREE.Mesh(astralBladeGeo, bladeMat);
        const core = new THREE.Mesh(astralCoreGeo, bladeCoreMat);
        aura.renderOrder = 10;
        core.renderOrder = 11;
        core.position.y = 0.03;
        bg.add(aura, core);
        group.add(bg);
        blades.push(bg);
      }

      group.traverse((o) => { o.frustumCulled = false; });
      this.group.add(group);
      this.stampedes.push({
        active: false,
        age: 0,
        dur: STAMPEDE_DUR,
        group,
        sigilGroup,
        sigilDiscMat,
        sigilOuterMat,
        crownProngsMat,
        blades,
        bladeMat,
        bladeCoreMat,
        baseYaw: 0,
      });
    }

    this.scene.add(this.group);
  }

  private acquireSlot<T extends { active: boolean; age: number }>(pool: T[]): T {
    let oldest = pool[0];
    for (let i = 0; i < pool.length; i++) {
      const s = pool[i];
      if (!s.active) return s;
      if (s.age > oldest.age) oldest = s;
    }
    return oldest;
  }

  trigger(
    kind: UltKind,
    x: number,
    y: number,
    z: number,
    dx: number,
    dz: number,
    colorHex: number,
    isLocal: boolean,
  ): void {
    if (this.disposed) return;

    const hasDir = Math.abs(dx) > 1e-4 || Math.abs(dz) > 1e-4;
    const castYaw = hasDir ? Math.atan2(-dx, -dz) : 0;
    this.tmpColor.setHex(colorHex);

    switch (kind) {
      case 0: {
        const s = this.acquireSlot(this.judgments);
        s.active = true;
        s.age = 0;
        s.dur = JUDGMENT_DUR;
        // Strictly clamped crimson-rose HDR palette (<= 2.2)
        s.tintR = clamp(lerp(2.05, this.tmpColor.r * 2.15, 0.28), 0, HDR_MAX);
        s.tintG = clamp(lerp(0.36, this.tmpColor.g * 1.35, 0.28), 0, HDR_MAX);
        s.tintB = clamp(lerp(0.68, this.tmpColor.b * 1.75, 0.28), 0, HDR_MAX);

        s.group.position.set(x, y + 1.5, z);
        s.group.rotation.set(0, castYaw, 0);
        s.group.visible = true;
        s.ribbonsGroup.visible = true;
        s.detonateSphere.visible = false;
        s.detonateCore.visible = false;
        s.ringA.visible = false;
        s.ringB.visible = false;
        for (let k = 0; k < s.pillars.length; k++) s.pillars[k].visible = false;

        // Dark abyssal ink core + blazing crimson-gold cutting rim
        setClampedRGB(s.ribbonMat.uniforms.uCoreColor.value as THREE.Color, 0.04, 0.01, 0.03, 0.2);
        setClampedRGB(s.ribbonMat.uniforms.uRimColor.value as THREE.Color, s.tintR, s.tintG, s.tintB);
        setClampedRGB(s.ribbonMat.uniforms.uHotColor.value as THREE.Color, 2.2, 1.72, 0.78);
        s.ribbonMat.uniforms.uProgress.value = 0;
        s.ribbonMat.uniforms.uOpacity.value = 1;

        setClampedRGB(s.pillarMat.uniforms.uCoreColor.value as THREE.Color, 0.035, 0.008, 0.028, 0.2);
        setClampedRGB(s.pillarMat.uniforms.uRimColor.value as THREE.Color, s.tintR, s.tintG * 0.9, s.tintB * 0.95);
        setClampedRGB(s.pillarMat.uniforms.uHotColor.value as THREE.Color, 2.2, 1.85, 0.92);
        s.pillarMat.uniforms.uProgress.value = 0;
        s.pillarMat.uniforms.uOpacity.value = 0;

        setClampedRGB(s.sphereMat.uniforms.uCoreColor.value as THREE.Color, 0.04, 0.01, 0.03, 0.2);
        setClampedRGB(s.sphereMat.uniforms.uAccentColor.value as THREE.Color, s.tintR * 0.85, s.tintG * 0.85, s.tintB * 0.95);
        setClampedRGB(s.sphereMat.uniforms.uRimColor.value as THREE.Color, 2.15, 1.45, 0.72);
        s.sphereMat.uniforms.uOpacity.value = 0;

        setClampedRGB(s.sphereCoreMat.uniforms.uCoreColor.value as THREE.Color, 0.02, 0.006, 0.02, 0.2);
        setClampedRGB(s.sphereCoreMat.uniforms.uAccentColor.value as THREE.Color, s.tintR, s.tintG * 1.1, s.tintB);
        setClampedRGB(s.sphereCoreMat.uniforms.uRimColor.value as THREE.Color, 2.2, 1.78, 0.88);
        s.sphereCoreMat.uniforms.uOpacity.value = 0;

        setClampedRGB(s.ringMat.uniforms.uCoreColor.value as THREE.Color, 0.04, 0.01, 0.025, 0.2);
        setClampedRGB(s.ringMat.uniforms.uRimColor.value as THREE.Color, s.tintR, s.tintG * 1.25, s.tintB * 0.9);
        setClampedRGB(s.ringMat.uniforms.uHotColor.value as THREE.Color, 2.2, 1.82, 0.95);
        s.ringMat.uniforms.uOpacity.value = 0;
        break;
      }
      case 1: {
        const s = this.acquireSlot(this.starfalls);
        s.active = true;
        s.age = 0;
        s.dur = STARFALL_DUR;
        s.group.position.set(x, y, z);
        s.group.rotation.set(0, 0, 0);
        s.group.visible = true;

        // Celestial void-indigo ground rune + starlight-cyan & imperial-gold HDR accents (<= 2.2)
        setClampedRGB(s.runeDiscMat.uniforms.uCoreColor.value as THREE.Color, 0.02, 0.03, 0.075, 0.2);
        setClampedRGB(s.runeDiscMat.uniforms.uRingColor.value as THREE.Color, 0.52, 1.65, 2.15);
        setClampedRGB(s.runeDiscMat.uniforms.uAccentColor.value as THREE.Color, 2.12, 1.72, 0.62);
        s.runeDiscMat.uniforms.uProgress.value = 0;
        s.runeDiscMat.uniforms.uOpacity.value = 0;

        setClampedRGB(s.runeOuterMat.uniforms.uCoreColor.value as THREE.Color, 0.02, 0.035, 0.08, 0.2);
        setClampedRGB(s.runeOuterMat.uniforms.uRimColor.value as THREE.Color, 0.52, 1.65, 2.15);
        setClampedRGB(s.runeOuterMat.uniforms.uHotColor.value as THREE.Color, 1.85, 2.15, 2.2);
        s.runeOuterMat.uniforms.uOpacity.value = 0;

        setClampedRGB(s.runeStarMat.uniforms.uCoreColor.value as THREE.Color, 0.04, 0.035, 0.025, 0.2);
        setClampedRGB(s.runeStarMat.uniforms.uRimColor.value as THREE.Color, 2.05, 1.68, 0.58);
        setClampedRGB(s.runeStarMat.uniforms.uHotColor.value as THREE.Color, 2.2, 2.0, 1.25);
        s.runeStarMat.uniforms.uOpacity.value = 0;

        // Faceted meteor spears: dark charred basalt core + celestial cyan rim + superheated tip (<= 2.2)
        setClampedRGB(s.lanceMat.uniforms.uCharColor.value as THREE.Color, 0.07, 0.085, 0.14, 0.3);
        setClampedRGB(s.lanceMat.uniforms.uRimColor.value as THREE.Color, 0.48, 1.68, 2.18);
        setClampedRGB(s.lanceMat.uniforms.uTipColor.value as THREE.Color, 1.95, 2.16, 2.2);
        s.lanceMat.uniforms.uOpacity.value = 1;

        for (let k = 0; k < s.lances.length; k++) {
          const l = s.lances[k];
          l.mesh.visible = false;
          l.impactDisc.visible = false;
          setClampedRGB(l.impactMat.uniforms.uCoreColor.value as THREE.Color, 0.02, 0.035, 0.08, 0.2);
          setClampedRGB(l.impactMat.uniforms.uRingColor.value as THREE.Color, 0.55, 1.72, 2.18);
          setClampedRGB(l.impactMat.uniforms.uAccentColor.value as THREE.Color, 2.15, 1.78, 0.72);
          l.impactMat.uniforms.uProgress.value = 0;
          l.impactMat.uniforms.uOpacity.value = 0;
        }
        break;
      }
      case 2: {
        const s = this.acquireSlot(this.singularities);
        s.active = true;
        s.age = 0;
        s.dur = SINGULARITY_DUR;
        s.group.position.set(x, y + 2.2, z);
        s.group.rotation.set(0, 0, 0);
        s.group.visible = true;
        s.voidSphere.visible = true;
        s.voidSphere.scale.setScalar(0.15);
        s.accretionGroup.visible = true;
        s.accretionGroup.scale.setScalar(0.25);

        // Obsidian-void event horizon with blazing violet-gold accretion rim (<= 2.2)
        setClampedRGB(s.voidMat.uniforms.uCoreColor.value as THREE.Color, 0.012, 0.006, 0.025, 0.1);
        setClampedRGB(s.voidMat.uniforms.uAccentColor.value as THREE.Color, 1.38, 0.36, 2.08);
        setClampedRGB(s.voidMat.uniforms.uRimColor.value as THREE.Color, 2.2, 1.56, 0.62);
        s.voidMat.uniforms.uOpacity.value = 1;

        setClampedRGB(s.discMat.uniforms.uCoreColor.value as THREE.Color, 0.035, 0.012, 0.075, 0.2);
        setClampedRGB(s.discMat.uniforms.uSpiralColor.value as THREE.Color, 1.52, 0.40, 2.15);
        setClampedRGB(s.discMat.uniforms.uHotRimColor.value as THREE.Color, 2.2, 1.54, 0.56);
        s.discMat.uniforms.uProgress.value = 0;
        s.discMat.uniforms.uOpacity.value = 0;

        setClampedRGB(s.rimMat.uniforms.uCoreColor.value as THREE.Color, 0.03, 0.01, 0.06, 0.2);
        setClampedRGB(s.rimMat.uniforms.uRimColor.value as THREE.Color, 2.15, 1.48, 0.52);
        setClampedRGB(s.rimMat.uniforms.uHotColor.value as THREE.Color, 2.2, 1.88, 1.05);
        s.rimMat.uniforms.uOpacity.value = 0;

        setClampedRGB(s.collapseMat.uniforms.uCoreColor.value as THREE.Color, 0.03, 0.012, 0.065, 0.2);
        setClampedRGB(s.collapseMat.uniforms.uRimColor.value as THREE.Color, 1.55, 0.58, 2.15);
        setClampedRGB(s.collapseMat.uniforms.uHotColor.value as THREE.Color, 2.15, 1.62, 2.2);
        s.collapseMat.uniforms.uOpacity.value = 0;

        setClampedRGB(s.supernovaMat.uniforms.uCoreColor.value as THREE.Color, 0.04, 0.012, 0.08, 0.2);
        setClampedRGB(s.supernovaMat.uniforms.uAccentColor.value as THREE.Color, 1.65, 0.45, 2.15);
        setClampedRGB(s.supernovaMat.uniforms.uRimColor.value as THREE.Color, 2.2, 1.62, 0.85);
        s.supernovaMat.uniforms.uOpacity.value = 0;

        setClampedRGB(s.coronaMat.uniforms.uCoreColor.value as THREE.Color, 0.03, 0.01, 0.065, 0.2);
        setClampedRGB(s.coronaMat.uniforms.uAccentColor.value as THREE.Color, 1.42, 0.34, 2.08);
        setClampedRGB(s.coronaMat.uniforms.uRimColor.value as THREE.Color, 1.95, 0.88, 2.2);
        s.coronaMat.uniforms.uOpacity.value = 0;

        setClampedRGB(s.shockMat.uniforms.uCoreColor.value as THREE.Color, 0.03, 0.012, 0.055, 0.2);
        setClampedRGB(s.shockMat.uniforms.uRimColor.value as THREE.Color, 2.15, 1.48, 0.65);
        setClampedRGB(s.shockMat.uniforms.uHotColor.value as THREE.Color, 2.2, 1.92, 1.18);
        s.shockMat.uniforms.uOpacity.value = 0;

        setClampedRGB(s.shockDiscMat.uniforms.uCoreColor.value as THREE.Color, 0.03, 0.01, 0.06, 0.2);
        setClampedRGB(s.shockDiscMat.uniforms.uSpiralColor.value as THREE.Color, 1.55, 0.42, 2.15);
        setClampedRGB(s.shockDiscMat.uniforms.uHotRimColor.value as THREE.Color, 2.2, 1.58, 0.68);
        s.shockDiscMat.uniforms.uOpacity.value = 0;

        s.supernovaSphere.visible = false;
        s.supernovaCorona.visible = false;
        s.shockwaveTorus.visible = false;
        s.shockDisc.visible = false;
        for (let k = 0; k < s.collapseRings.length; k++) {
          s.collapseRings[k].visible = true;
          s.collapseRings[k].scale.setScalar(6.5);
        }
        break;
      }
      case 3: {
        const s = this.acquireSlot(this.stampedes);
        s.active = true;
        s.age = 0;
        s.dur = STAMPEDE_DUR;
        s.baseYaw = castYaw;
        s.group.position.set(x, y, z);
        s.group.rotation.set(0, 0, 0);
        s.group.visible = true;

        // Sovereign Crown Rune-Sigil Shockwaves: dark emerald-obsidian + jade & sovereign gold (<= 2.2)
        setClampedRGB(s.sigilDiscMat.uniforms.uCoreColor.value as THREE.Color, 0.015, 0.045, 0.03, 0.2);
        setClampedRGB(s.sigilDiscMat.uniforms.uRingColor.value as THREE.Color, 0.42, 2.02, 0.98);
        setClampedRGB(s.sigilDiscMat.uniforms.uAccentColor.value as THREE.Color, 2.15, 1.78, 0.52);
        s.sigilDiscMat.uniforms.uProgress.value = 0;
        s.sigilDiscMat.uniforms.uOpacity.value = 0;

        setClampedRGB(s.sigilOuterMat.uniforms.uCoreColor.value as THREE.Color, 0.015, 0.045, 0.03, 0.2);
        setClampedRGB(s.sigilOuterMat.uniforms.uRimColor.value as THREE.Color, 0.48, 2.05, 1.05);
        setClampedRGB(s.sigilOuterMat.uniforms.uHotColor.value as THREE.Color, 2.18, 1.92, 0.88);
        s.sigilOuterMat.uniforms.uOpacity.value = 0;

        setClampedRGB(s.crownProngsMat.uniforms.uCoreColor.value as THREE.Color, 0.03, 0.045, 0.025, 0.2);
        setClampedRGB(s.crownProngsMat.uniforms.uRimColor.value as THREE.Color, 2.1, 1.72, 0.48);
        setClampedRGB(s.crownProngsMat.uniforms.uHotColor.value as THREE.Color, 2.2, 2.02, 1.12);
        s.crownProngsMat.uniforms.uOpacity.value = 0;

        // Dark-ink obsidian-jade Astral Spirit Blades with razor sovereign gold edges (<= 2.2)
        setClampedRGB(s.bladeMat.uniforms.uCoreColor.value as THREE.Color, 0.015, 0.055, 0.035, 0.2);
        setClampedRGB(s.bladeMat.uniforms.uRimColor.value as THREE.Color, 0.45, 2.05, 1.02);
        setClampedRGB(s.bladeMat.uniforms.uHotColor.value as THREE.Color, 2.2, 1.95, 0.85);
        s.bladeMat.uniforms.uProgress.value = 0;
        s.bladeMat.uniforms.uOpacity.value = 1;

        setClampedRGB(s.bladeCoreMat.uniforms.uCoreColor.value as THREE.Color, 0.025, 0.07, 0.04, 0.22);
        setClampedRGB(s.bladeCoreMat.uniforms.uRimColor.value as THREE.Color, 2.1, 1.82, 0.65);
        setClampedRGB(s.bladeCoreMat.uniforms.uHotColor.value as THREE.Color, 2.2, 2.06, 1.18);
        s.bladeCoreMat.uniforms.uProgress.value = 0;
        s.bladeCoreMat.uniforms.uOpacity.value = 1;
        break;
      }
    }

    if (isLocal) {
      this.camT = CAM_WHIP_DUR;
    }
  }

  update(dt: number, time: number): void {
    if (this.disposed) return;
    const step = Math.max(0, dt);

    if (this.camT > 0) {
      this.camT = Math.max(0, this.camT - step);
    }

    // ---- 0: Judgment (Horizon Sever / Dark-Ink Judgment Slash Pillars & Moon-Cross) ----
    for (let i = 0; i < this.judgments.length; i++) {
      const s = this.judgments[i];
      if (!s.active) continue;
      s.age += step;
      if (s.age >= s.dur) {
        s.active = false;
        s.group.visible = false;
        continue;
      }

      if (s.age < JUDGMENT_DETONATE) {
        // 0.00 -> 0.42s: 3 massive intersecting dark-ink dimensional slash rifts hover & crackle
        const u = s.age / JUDGMENT_DETONATE;
        const snap = 1 - Math.exp(-u * 14);
        const pulse = 0.92 + Math.sin(time * 28 + i) * 0.08 + u * 0.14;

        setClampedRGB(s.ribbonMat.uniforms.uRimColor.value as THREE.Color, s.tintR * pulse, s.tintG * pulse, s.tintB * pulse);
        s.ribbonMat.uniforms.uTime.value = time;
        s.ribbonMat.uniforms.uProgress.value = u * 0.22;
        s.ribbonMat.uniforms.uOpacity.value = 0.96;

        for (let k = 0; k < s.ribbons.length; k++) {
          const r = s.ribbons[k];
          const jitter = Math.sin(time * 42 + k * 2.1) * 0.025 * u;
          r.scale.set(lerp(0.12, 1.0, snap), 0.85 + u * 0.25, 1.0);
          r.position.set(0, jitter, 0);
        }
        for (let k = 0; k < s.pillars.length; k++) s.pillars[k].visible = false;
        s.detonateSphere.visible = false;
        s.detonateCore.visible = false;
        s.ringA.visible = false;
        s.ringB.visible = false;
      } else {
        // 0.42 -> 1.05s: Dark-ink Judgment Slash Pillars erupt + Fracture Rift Dome + Twin Shockwave Rings
        const u = clamp((s.age - JUDGMENT_DETONATE) / (s.dur - JUDGMENT_DETONATE), 0, 1);
        const ease = 1 - Math.exp(-u * 6.4);
        const fade = Math.pow(1 - u, 1.55);
        const flashBoost = 1.0 + Math.exp(-u * 9.0) * 0.35;

        setClampedRGB(s.ribbonMat.uniforms.uRimColor.value as THREE.Color, s.tintR * flashBoost, s.tintG * flashBoost, s.tintB * flashBoost);
        s.ribbonMat.uniforms.uTime.value = time;
        s.ribbonMat.uniforms.uProgress.value = 0.22 + u * 0.78;
        s.ribbonMat.uniforms.uOpacity.value = Math.pow(1 - u, 1.9) * 0.95;
        for (let k = 0; k < s.ribbons.length; k++) {
          const r = s.ribbons[k];
          r.scale.set(1.0 + ease * 0.38, Math.max(0.08, 1.15 * (1 - u)), 1.0);
        }

        // Erupting dark-ink Judgment Slash Pillars
        const pillarSnap = 1 - Math.exp(-u * 13.0);
        setClampedRGB(s.pillarMat.uniforms.uRimColor.value as THREE.Color, s.tintR * flashBoost, s.tintG * flashBoost, s.tintB * flashBoost);
        s.pillarMat.uniforms.uTime.value = time;
        s.pillarMat.uniforms.uProgress.value = u * 0.92;
        s.pillarMat.uniforms.uOpacity.value = fade * 0.96;
        for (let k = 0; k < s.pillars.length; k++) {
          const p = s.pillars[k];
          p.visible = true;
          const hScale = k === 0 ? 1.15 : 0.86;
          p.scale.set(lerp(0.35, 1.25, pillarSnap) * (1 - u * 0.45), lerp(0.15, hScale, pillarSnap), lerp(0.35, 1.25, pillarSnap) * (1 - u * 0.45));
        }

        s.detonateSphere.visible = true;
        s.detonateCore.visible = true;
        s.ringA.visible = true;
        s.ringB.visible = true;

        s.detonateSphere.scale.setScalar(lerp(0.65, 6.2, ease));
        s.detonateCore.scale.setScalar(lerp(0.45, 3.7, ease));
        s.sphereMat.uniforms.uTime.value = time;
        s.sphereMat.uniforms.uProgress.value = u;
        s.sphereMat.uniforms.uOpacity.value = fade * 0.85;

        s.sphereCoreMat.uniforms.uTime.value = time;
        s.sphereCoreMat.uniforms.uProgress.value = u;
        s.sphereCoreMat.uniforms.uOpacity.value = Math.pow(1 - u, 1.85) * 0.92;

        const ringScale = lerp(0.55, 7.6, ease);
        s.ringA.scale.setScalar(ringScale);
        s.ringB.scale.setScalar(ringScale * 0.94);
        s.ringA.rotation.z = u * 2.6;
        s.ringB.rotation.z = -u * 2.6;
        s.ringMat.uniforms.uTime.value = time;
        s.ringMat.uniforms.uOpacity.value = fade * 0.95;
      }
    }

    // ---- 1: Starfall (Celestial Astrolabe + 18 Faceted Dark-Core Meteor Spears) ----
    for (let i = 0; i < this.starfalls.length; i++) {
      const s = this.starfalls[i];
      if (!s.active) continue;
      s.age += step;
      if (s.age >= s.dur) {
        s.active = false;
        s.group.visible = false;
        continue;
      }

      const uTotal = s.age / s.dur;
      const ringIn = smoothstep(0, 0.12, uTotal);
      const ringOut = 1 - smoothstep(0.76, 1.0, uTotal);
      const ringAlpha = ringIn * ringOut;
      const ringScale = lerp(0.55, 1.0, 1 - Math.exp(-s.age * 11));

      s.runeDisc.scale.setScalar(ringScale);
      s.runeOuter.scale.setScalar(ringScale);
      s.runeStar.scale.setScalar(ringScale);
      s.runeOuter.rotation.z = time * 0.95;
      s.runeStar.rotation.y = time * 0.85;

      s.runeDiscMat.uniforms.uTime.value = time;
      s.runeDiscMat.uniforms.uProgress.value = uTotal;
      s.runeDiscMat.uniforms.uOpacity.value = ringAlpha * 0.94;

      s.runeOuterMat.uniforms.uTime.value = time;
      s.runeOuterMat.uniforms.uOpacity.value = ringAlpha * 0.9;

      s.runeStarMat.uniforms.uTime.value = time;
      s.runeStarMat.uniforms.uOpacity.value = ringAlpha * 0.88;

      s.lanceMat.uniforms.uTime.value = time;
      s.lanceMat.uniforms.uOpacity.value = 1;

      for (let k = 0; k < s.lances.length; k++) {
        const l = s.lances[k];
        const lt = s.age - l.delay;
        if (lt < 0) {
          l.mesh.visible = false;
          l.impactDisc.visible = false;
          continue;
        }
        if (lt <= l.fallDur) {
          const fu = lt / l.fallDur;
          // Crisp accelerating fall from y + 18 down to y = 0
          const dropY = lerp(18.0, 0.0, fu * fu);
          l.mesh.visible = true;
          l.mesh.position.set(l.ox, dropY, l.oz);
          l.mesh.scale.set(1.0, 0.85 + fu * 0.25, 1.0);
        } else if (lt <= l.fallDur + 0.09) {
          // Brief impact embed flare
          const fade = 1 - (lt - l.fallDur) / 0.09;
          l.mesh.visible = true;
          l.mesh.position.set(l.ox, 0, l.oz);
          l.mesh.scale.set(1.0 + (1 - fade) * 0.55, Math.max(0.14, fade), 1.0 + (1 - fade) * 0.55);
        } else {
          l.mesh.visible = false;
        }

        const it = lt - l.fallDur;
        if (it >= 0 && it < l.impactDur) {
          const iu = it / l.impactDur;
          const iease = 1 - Math.exp(-iu * 6.5);
          l.impactDisc.visible = true;
          l.impactDisc.scale.setScalar(lerp(0.32, 2.55, iease));
          l.impactMat.uniforms.uTime.value = time;
          l.impactMat.uniforms.uProgress.value = iu;
          l.impactMat.uniforms.uOpacity.value = Math.pow(1 - iu, 1.45) * 0.94;
        } else {
          l.impactDisc.visible = false;
          l.impactMat.uniforms.uOpacity.value = 0;
        }
      }
    }

    // ---- 2: Singularity (Obsidian-Void Event Horizon + Blazing Accretion Vortex -> Dark-Core Supernova) ----
    for (let i = 0; i < this.singularities.length; i++) {
      const s = this.singularities[i];
      if (!s.active) continue;
      s.age += step;
      if (s.age >= s.dur) {
        s.active = false;
        s.group.visible = false;
        continue;
      }

      if (s.age < SINGULARITY_INVERT) {
        // 0 -> 0.72s: Obsidian-void Event Horizon + blazing accretion disc + 3 inward-collapsing gravity rings
        const u = s.age / SINGULARITY_INVERT;
        const grow = 1 - Math.exp(-u * 11);
        const crush = smoothstep(0.76, 1.0, u);
        const voidScale = lerp(grow * (1.0 + Math.sin(time * 16) * 0.04), 0.28, crush);

        s.voidSphere.visible = true;
        s.voidSphere.scale.setScalar(Math.max(0.15, voidScale));
        s.voidMat.uniforms.uTime.value = time;
        s.voidMat.uniforms.uOpacity.value = 1;

        s.accretionGroup.visible = true;
        s.accretionGroup.rotation.y += step * (5.2 + u * 7.5);
        const discScale = lerp(grow * 1.12, 0.35, crush);
        s.accretionGroup.scale.setScalar(Math.max(0.2, discScale));

        s.discMat.uniforms.uTime.value = time;
        s.discMat.uniforms.uProgress.value = crush;
        s.discMat.uniforms.uOpacity.value = 0.95 * grow;

        s.rimMat.uniforms.uTime.value = time;
        s.rimMat.uniforms.uOpacity.value = 0.96 * grow;

        s.collapseMat.uniforms.uTime.value = time;
        s.collapseMat.uniforms.uOpacity.value = 0.92 * (1 - crush * 0.45);
        for (let k = 0; k < s.collapseRings.length; k++) {
          const cr = s.collapseRings[k];
          cr.visible = true;
          const phase = clamp(u * 1.25 - k * 0.12, 0, 1);
          const rad = lerp(6.6, 0.42, Math.pow(phase, 1.45));
          cr.scale.setScalar(rad);
          cr.rotation.z += step * (3.2 + k * 1.4);
        }

        s.supernovaSphere.visible = false;
        s.supernovaCorona.visible = false;
        s.shockwaveTorus.visible = false;
        s.shockDisc.visible = false;
      } else {
        // 0.72 -> 1.35s: Violent inversion into Dark-Core Void-Supernova Fracture Shell + Accretion Shockwave
        const u = clamp((s.age - SINGULARITY_INVERT) / (s.dur - SINGULARITY_INVERT), 0, 1);
        const ease = 1 - Math.exp(-u * 6.8);
        const fade = Math.pow(1 - u, 1.55);

        s.voidSphere.visible = false;
        s.accretionGroup.visible = false;
        for (let k = 0; k < s.collapseRings.length; k++) s.collapseRings[k].visible = false;

        s.supernovaSphere.visible = true;
        s.supernovaCorona.visible = true;
        s.shockwaveTorus.visible = true;
        s.shockDisc.visible = true;

        s.supernovaSphere.scale.setScalar(lerp(0.65, 5.4, ease));
        s.supernovaCorona.scale.setScalar(lerp(0.95, 8.8, ease));

        s.supernovaMat.uniforms.uTime.value = time;
        s.supernovaMat.uniforms.uProgress.value = u;
        s.supernovaMat.uniforms.uOpacity.value = Math.pow(1 - u, 1.7) * 0.94;

        s.coronaMat.uniforms.uTime.value = time;
        s.coronaMat.uniforms.uProgress.value = u;
        s.coronaMat.uniforms.uOpacity.value = fade * 0.76;

        const shockScale = lerp(1.1, 10.2, ease);
        s.shockwaveTorus.scale.setScalar(shockScale);
        s.shockwaveTorus.rotation.z = u * 3.1;
        s.shockMat.uniforms.uTime.value = time;
        s.shockMat.uniforms.uOpacity.value = fade * 0.96;

        s.shockDisc.scale.setScalar(shockScale * 0.98);
        s.shockDisc.rotation.y = time * 2.8;
        s.shockDiscMat.uniforms.uTime.value = time;
        s.shockDiscMat.uniforms.uProgress.value = u;
        s.shockDiscMat.uniforms.uOpacity.value = fade * 0.84;
      }
    }

    // ---- 3: Stampede (Sovereign Rune-Sigil Shockwaves + 4 Dark-Ink Astral Spirit Blades) ----
    for (let i = 0; i < this.stampedes.length; i++) {
      const s = this.stampedes[i];
      if (!s.active) continue;
      s.age += step;
      if (s.age >= s.dur) {
        s.active = false;
        s.group.visible = false;
        continue;
      }

      const u = s.age / s.dur;
      const inAmt = smoothstep(0, 0.12, u);
      const outAmt = 1 - smoothstep(0.74, 1.0, u);
      const alpha = inAmt * outAmt;

      // Ground Sovereign Crown Rune-Sigil Shockwave
      s.sigilGroup.rotation.y = s.baseYaw + s.age * 1.65;
      s.sigilGroup.scale.setScalar(lerp(0.45, 1.12, 1 - Math.exp(-s.age * 9)));

      s.sigilDiscMat.uniforms.uTime.value = time;
      s.sigilDiscMat.uniforms.uProgress.value = u;
      s.sigilDiscMat.uniforms.uOpacity.value = alpha * 0.95;

      s.sigilOuterMat.uniforms.uTime.value = time;
      s.sigilOuterMat.uniforms.uOpacity.value = alpha * 0.92;

      s.crownProngsMat.uniforms.uTime.value = time;
      s.crownProngsMat.uniforms.uOpacity.value = alpha * 0.94;

      // 4 orbiting giant dark-core Astral Spirit Blades spiraling rapidly outward
      const spiralR = lerp(1.25, 7.9, 1 - Math.exp(-u * 3.1));
      const orbitSpin = s.baseYaw + s.age * 7.6;
      const bladeAlpha = smoothstep(0, 0.08, u) * (1 - smoothstep(0.72, 1.0, u));

      s.bladeMat.uniforms.uTime.value = time;
      s.bladeMat.uniforms.uProgress.value = smoothstep(0.55, 1.0, u);
      s.bladeMat.uniforms.uOpacity.value = bladeAlpha * 0.95;

      s.bladeCoreMat.uniforms.uTime.value = time;
      s.bladeCoreMat.uniforms.uProgress.value = smoothstep(0.55, 1.0, u);
      s.bladeCoreMat.uniforms.uOpacity.value = bladeAlpha * 0.92;

      for (let k = 0; k < s.blades.length; k++) {
        const bg = s.blades[k];
        const ang = orbitSpin + (k * Math.PI * 2) / STAMPEDE_BLADES;
        const bx = Math.cos(ang) * spiralR;
        const bz = Math.sin(ang) * spiralR;
        const by = 1.4 + Math.sin(s.age * 6.5 + k * 1.57) * 0.42;
        bg.position.set(bx, by, bz);
        // Orient blade tangent along its outward spiral direction (local -Z points along velocity)
        bg.rotation.set(0.18 * Math.sin(s.age * 5 + k), -ang, 0.34, 'YXZ');
        const sc = 0.85 + 0.55 * Math.sin(u * Math.PI);
        bg.scale.setScalar(sc);
      }
    }
  }

  /**
   * Drives the 0.85s WuWa-style Liberation Camera Whip on `cam`:
   * - 0.00-0.28s: Tight FOV zoom-in (-10 deg) + dutch-tilt roll (+0.085 rad) + cinema letterbox (0.065)
   * - 0.28-0.46s: Impact FOV punch (+11 deg) + flash pulse (0.22) + roll snap
   * - 0.46-0.85s: Smooth exponential ease back to normal FOV/roll/letterbox
   */
  applyCamera(cam: THREE.PerspectiveCamera, baseFov: number): UltCameraFx {
    if (this.disposed || this.camT <= 0) {
      if (this.camApplying) {
        this.camApplying = false;
        if (Math.abs(cam.fov - baseFov) > 0.001) {
          cam.fov = baseFov;
          cam.updateProjectionMatrix();
        }
        cam.rotation.z = 0;
      }
      return { letterbox: 0, flash: 0, bloomBoost: 0 };
    }

    this.camApplying = true;
    const elapsed = clamp(CAM_WHIP_DUR - this.camT, 0, CAM_WHIP_DUR);

    let fovOffset = 0;
    let roll = 0;
    let letterbox = 0;
    let flash = 0;
    let bloomBoost = 0;

    if (elapsed < 0.28) {
      const u = elapsed / 0.28;
      const k = 1 - Math.pow(1 - u, 3);
      fovOffset = -10.0 * k;
      roll = 0.085 * k;
      letterbox = 0.065 * smoothstep(0, 0.65, u);
      flash = 0.02 * u;
      bloomBoost = 0.24 * k;
    } else if (elapsed < 0.46) {
      const u = (elapsed - 0.28) / 0.18;
      const snap = 1 - Math.exp(-u * 11.0);
      fovOffset = lerp(-10.0, 11.0, snap);
      roll = lerp(0.085, -0.052, snap);
      letterbox = lerp(0.065, 0.045, u);
      flash = 0.22 * Math.exp(-u * 3.0);
      bloomBoost = lerp(0.56, 0.34, u);
    } else {
      const u = clamp((elapsed - 0.46) / (CAM_WHIP_DUR - 0.46), 0, 1);
      const decay = Math.pow(1 - u, 1.8) * Math.exp(-u * 1.8);
      fovOffset = 11.0 * decay;
      roll = -0.052 * decay;
      letterbox = 0.045 * decay;
      flash = 0;
      bloomBoost = 0.34 * decay;
    }

    const nextFov = clamp(baseFov + fovOffset, 30, 125);
    if (Math.abs(cam.fov - nextFov) > 0.001) {
      cam.fov = nextFov;
      cam.updateProjectionMatrix();
    }
    cam.rotation.z = roll;

    return { letterbox, flash, bloomBoost };
  }

  activeCount(): number {
    let n = 0;
    for (let i = 0; i < this.judgments.length; i++) if (this.judgments[i].active) n++;
    for (let i = 0; i < this.starfalls.length; i++) if (this.starfalls[i].active) n++;
    for (let i = 0; i < this.singularities.length; i++) if (this.singularities[i].active) n++;
    for (let i = 0; i < this.stampedes.length; i++) if (this.stampedes[i].active) n++;
    return n;
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.camT = 0;
    this.camApplying = false;
    this.group.visible = false;
    this.scene.remove(this.group);
    for (let i = 0; i < this.judgments.length; i++) this.judgments[i].active = false;
    for (let i = 0; i < this.starfalls.length; i++) this.starfalls[i].active = false;
    for (let i = 0; i < this.singularities.length; i++) this.singularities[i].active = false;
    for (let i = 0; i < this.stampedes.length; i++) this.stampedes[i].active = false;
    for (let i = 0; i < this.geometries.length; i++) this.geometries[i].dispose();
    for (let i = 0; i < this.materials.length; i++) this.materials[i].dispose();
    this.geometries.length = 0;
    this.materials.length = 0;
  }
}
