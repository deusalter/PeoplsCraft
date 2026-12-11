// Stylized WuWa / Anime Dark-Core Shader VFX Renderer for Combat Arts, Heavy Attacks,
// Elemental Reactions, and Quick-Swap Intro Skills.
// Uses 4 lightweight custom GLSL ShaderMaterials (dark-core ink slash, procedural rune field,
// faceted Fresnel crystal shards, and scrolling helical plasma beams) with zero washed-out
// white glare, pre-allocated shared geometries, and automatic GPU material disposal.
import * as THREE from 'three';
import { clamp, lerp, smoothstep } from '../core/noise';

const MAX_ACTIVE_EFFECTS = 48;
const FWD_NEG_Z = new THREE.Vector3(0, 0, -1);
const X_AXIS = new THREE.Vector3(1, 0, 0);
const GOLDEN_ANGLE = 2.399963229728653;

export type ArtCategory =
  | 'sheath'
  | 'scythe'
  | 'rail'
  | 'tempest'
  | 'constellation'
  | 'sunder'
  | 'eruption'
  | 'whirl'
  | 'joust'
  | 'aegis'
  | 'well'
  | 'spore_nova'
  | 'mirage'
  | 'sand'
  | 'tether'
  | 'tailwind'
  | 'bloom'
  | 'cinder'
  | 'beacon'
  | 'gale_vault'
  | 'stone_bulwark'
  | 'ember_brand'
  | 'briar_whip'
  | 'frost_ring'
  | 'quicksand_sink'
  | 'tidal_surge'
  | 'bog_miasma'
  | 'iron_meteor'
  | 'shadow_swap'
  | 'gloom_chains'
  | 'moth_swarm'
  | 'prism_beam'
  | 'sky_breaker'
  | 'star_chorus'
  | 'eclipse_domain'
  | 'glacial_lance'
  | 'aurora_shroud'
  | 'volcanic_spire'
  | 'thunder_step'
  | 'gravity_well'
  | 'crimson_blossom'
  | 'jade_tempest'
  | 'mirror_aegis'
  | 'solar_pillar'
  | 'void_rift_cut'
  | 'comet_barrage'
  | 'abyssal_crown'
  | 'fallback';

export type ArtSource = 'heavy' | 'skill' | 'reaction' | 'intro';

export type ArtShaderKind = 'dark_core_slash' | 'rune_field' | 'crystal_shard' | 'beam_plasma';

interface ActiveArtEffect {
  kind: string;
  category: ArtCategory | 'reaction' | 'intro';
  source: ArtSource;
  age: number;
  dur: number;
  root: THREE.Group;
  materials: THREE.Material[];
  update: (age: number, dt: number, u: number) => void;
}

/** Resolves any heavy attack kind or active skill key to its bespoke 3D VFX category. */
export function resolveArtCategory(rawKey: string): ArtCategory {
  const k = rawKey.trim().toLowerCase();
  switch (k) {
    case 'dim_sheath':
    case 'lunar_rift':
    case 'ember_draw':
      return 'sheath';
    case 'spore_throw':
    case 'soul_guillotine':
    case 'shrapnel_spiral':
      return 'scythe';
    case 'prism_rail':
    case 'pierce_shot':
      return 'rail';
    case 'tempest_spear':
      return 'tempest';
    case 'constellation':
    case 'arrow_rain':
      return 'constellation';
    case 'comet_barrage':
      return 'comet_barrage';
    case 'crescent_sunder':
      return 'sunder';
    case 'tectonic_shatter':
    case 'briar_eruption':
    case 'root_snare':
      return 'eruption';
    case 'solar_whirl':
      return 'whirl';
    case 'meteor_joust':
    case 'guard_lunge':
      return 'joust';
    case 'solar_aegis':
      return 'aegis';
    case 'astral_well':
    case 'nova_collapse':
      return 'well';
    case 'spore_nova':
      return 'spore_nova';
    case 'prism_clone':
    case 'mirror_ambush':
      return 'mirage';
    case 'sand_step':
      return 'sand';
    case 'abyssal_reel':
    case 'vine_vault':
      return 'tether';
    case 'tailwind_jump':
      return 'tailwind';
    case 'bloom_ring':
    case 'arcane_pulse':
      return 'bloom';
    case 'cinder_cluster':
      return 'cinder';
    case 'pack_execute':
      return 'beacon';
    // 16 Discoverable Active Skills
    case 'gale_vault':
      return 'gale_vault';
    case 'stone_bulwark':
      return 'stone_bulwark';
    case 'ember_brand':
      return 'ember_brand';
    case 'briar_whip':
      return 'briar_whip';
    case 'frost_ring':
      return 'frost_ring';
    case 'quicksand_sink':
      return 'quicksand_sink';
    case 'tidal_surge':
      return 'tidal_surge';
    case 'bog_miasma':
      return 'bog_miasma';
    case 'iron_meteor':
      return 'iron_meteor';
    case 'shadow_swap':
      return 'shadow_swap';
    case 'gloom_chains':
      return 'gloom_chains';
    case 'moth_swarm':
      return 'moth_swarm';
    case 'prism_beam':
      return 'prism_beam';
    case 'sky_breaker':
      return 'sky_breaker';
    case 'star_chorus':
      return 'star_chorus';
    case 'eclipse_domain':
      return 'eclipse_domain';
    // 12 Tier 2-6 Discoverable Active Skills (25-36)
    case 'glacial_lance':
      return 'glacial_lance';
    case 'aurora_shroud':
      return 'aurora_shroud';
    case 'volcanic_spire':
      return 'volcanic_spire';
    case 'thunder_step':
      return 'thunder_step';
    case 'gravity_well':
      return 'gravity_well';
    case 'crimson_blossom':
      return 'crimson_blossom';
    case 'jade_tempest':
      return 'jade_tempest';
    case 'mirror_aegis':
      return 'mirror_aegis';
    case 'solar_pillar':
      return 'solar_pillar';
    case 'void_rift_cut':
      return 'void_rift_cut';
    case 'abyssal_crown':
      return 'abyssal_crown';
    default:
      return 'fallback';
  }
}

// ============================================================================
// Custom WuWa / Anime Dark-Core GLSL ShaderMaterial Library
// (GLSL ES 1.00 compatible with Three.js WebGL2 ShaderMaterial)
// ============================================================================

const DARK_CORE_SLASH_VERT = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const DARK_CORE_SLASH_FRAG = /* glsl */ `
uniform vec3 uEdgeColor;
uniform vec3 uCoreColor;
uniform float uTime;
uniform float uProgress;
uniform float uOpacity;
uniform float uFlash;
uniform float uWrap;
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
  float a = 0.52;
  for (int i = 0; i < 3; i++) {
    v += a * vnoise(p);
    p = p * 2.07 + vec2(13.1, 7.7);
    a *= 0.5;
  }
  return v;
}

void main() {
  float dCenter = abs(vUv.y - 0.5) * 2.0;
  float lenTaper = uWrap > 0.5 ? 1.0 : sin(clamp(vUv.x, 0.0, 1.0) * 3.14159265);
  float tipMask = uWrap > 0.5 ? 1.0 : pow(max(lenTaper, 0.0001), 0.55);

  // Seamless periodic angle sampling for closed rings vs directional flow for slashes
  vec2 nUv = uWrap > 0.5
    ? vec2(cos(vUv.x * 6.2831853) * 2.4 + uTime * 2.2, sin(vUv.x * 6.2831853) * 2.4 + vUv.y * 3.5)
    : vec2(vUv.x * 6.5 - uTime * 3.4, vUv.y * 4.2 + uTime * 1.3);
  float n = fbm(nUv);

  float streakPhase = uWrap > 0.5
    ? sin(vUv.x * 25.13274 - uTime * 11.0 + n * 4.5)
    : sin(vUv.x * 24.0 - uTime * 14.0 + n * 5.0);
  float streak = streakPhase * 0.5 + 0.5;

  float widthShape = dCenter / max(tipMask, 0.08);
  float edgeWarp = widthShape + (n - 0.5) * 0.32;

  // Clean procedural ink erosion as uProgress advances 0 -> 1
  float erodeCut = clamp(uProgress, 0.0, 1.0) * 0.9;
  float bodyMask = 1.0 - smoothstep(0.68 - erodeCut * 0.46, 0.98 - erodeCut * 0.4, edgeWarp);
  float noiseErode = smoothstep(erodeCut * 0.85 - 0.14, erodeCut * 0.85 + 0.22, n * 0.72 + (1.0 - dCenter) * 0.42);
  float endCap = uWrap > 0.5 ? 1.0 : smoothstep(0.0, 0.06, lenTaper);
  float mask = bodyMask * noiseErode * endCap;

  // Deep pitch-black / dark-obsidian inner core bordered by razor-sharp saturated rim fire (zero pastel donuts)
  float coreInner = uWrap > 0.5 ? 0.44 : 0.32;
  float coreOuter = uWrap > 0.5 ? 0.68 : 0.58;
  float coreBand = 1.0 - smoothstep(coreInner, coreOuter, edgeWarp);
  float rimIn = uWrap > 0.5 ? 0.58 : 0.38;
  float rimMid = uWrap > 0.5 ? 0.76 : 0.64;
  float rimBand = smoothstep(rimIn, rimMid, edgeWarp) * (1.0 - smoothstep(0.84, 0.99, edgeWarp));
  float crackle = pow(max(streak, 0.0001), 4.5) * smoothstep(rimIn * 0.85, 0.78, edgeWarp) * n;

  vec3 neonRim = uEdgeColor * (1.42 + uFlash * 0.22);
  vec3 edgeCol = neonRim * (1.0 + rimBand * 0.18);
  vec3 deepCore = uCoreColor * (uWrap > 0.5 ? 0.55 : 0.72);
  vec3 col = mix(edgeCol, deepCore, coreBand * (1.0 - uFlash * 0.12));
  col += uEdgeColor * (rimBand * 0.44 + crackle * 0.62);
  col = min(col, vec3(1.58));

  float alpha = clamp(mask * (0.90 + rimBand * 0.10), 0.0, 1.0) * clamp(uOpacity, 0.0, 1.0);
  if (alpha < 0.01) discard;
  gl_FragColor = vec4(col, alpha);
}
`;

const RUNE_FIELD_VERT = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const RUNE_FIELD_FRAG = /* glsl */ `
uniform vec3 uRingColor;
uniform vec3 uCoreColor;
uniform float uTime;
uniform float uProgress;
uniform float uOpacity;
uniform float uStyle;
varying vec2 vUv;

float hexDist(vec2 p) {
  p = abs(p);
  return max(dot(p, normalize(vec2(1.0, 1.7320508))), p.x);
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

  // Crisp dark-obsidian negative space (low fill alpha, zero milky pink/white wash)
  float groundShadow = (1.0 - smoothstep(0.56, 0.98, r)) * 0.22;
  float outerInkHalo = (1.0 - smoothstep(0.015, 0.055, abs(r - 0.94))) * 0.34
                     + (1.0 - smoothstep(0.012, 0.042, abs(r - 0.58))) * 0.24;

  // Razor-sharp procedural concentric rune rings
  float rOuter1 = 1.0 - smoothstep(0.004, 0.013, abs(r - 0.94));
  float rOuter2 = 1.0 - smoothstep(0.003, 0.011, abs(r - 0.85));
  float rMid = 1.0 - smoothstep(0.004, 0.012, abs(r - 0.58));
  float rInner = 1.0 - smoothstep(0.003, 0.010, abs(r - 0.28));

  // Sharp rotating tick-marks & astrolabe notches
  float ticksOuter = smoothstep(0.84, 0.96, cos((a + uTime * 0.75) * 24.0)) *
                     step(0.855, r) * step(r, 0.935);
  float ticksMid = smoothstep(0.88, 0.97, cos((a - uTime * 1.15) * 12.0)) *
                   step(0.588, r) * step(r, 0.660);

  // Sharp rotating hex & 6-point star filigree lines
  vec2 pr1 = rot2(uTime * 0.55) * p;
  vec2 pr2 = rot2(-uTime * 0.55) * p;
  float hexLine = (1.0 - smoothstep(0.004, 0.014, abs(hexDist(pr1) - 0.72))) * step(r, 0.84);
  float tri1 = 1.0 - smoothstep(0.006, 0.018, abs(triDist(pr1 * 1.38)));
  float tri2 = 1.0 - smoothstep(0.006, 0.018, abs(triDist(vec2(pr2.x, -pr2.y) * 1.38)));
  float starFiligree = max(tri1, tri2) * step(r, 0.82);

  // Crisp radial crack / ley-line spokes
  float spokeAngle = a + sin(r * 18.0 + uTime * 2.0) * 0.045 * smoothstep(0.15, 0.85, r);
  float spokes = pow(max(0.0001, cos(spokeAngle * 6.0)), 48.0) *
                 smoothstep(0.16, 0.30, r) * (1.0 - smoothstep(0.82, 0.94, r));

  float filigree = uStyle < 0.5
    ? max(starFiligree * 0.95, hexLine * 0.65)
    : (uStyle < 1.5 ? max(hexLine, starFiligree * 0.75) : max(spokes * 1.25, hexLine * 0.65));

  float lineMask = clamp(
    rOuter1 * 1.15 + rOuter2 * 0.9 + rMid * 0.85 + rInner * 0.8 +
    ticksOuter * 0.9 + ticksMid * 0.8 + filigree + spokes * 0.7,
    0.0, 1.0
  );

  // Razor-thin outward scanning pulse ring
  float scan = 1.0 - smoothstep(0.0, 0.022, abs(r - fract(uTime * 0.5)));
  lineMask = clamp(lineMask + scan * 0.16 * (1.0 - smoothstep(0.78, 0.95, r)), 0.0, 1.0);

  float sharpLine = smoothstep(0.18, 0.76, lineMask);
  float endFade = 1.0 - smoothstep(0.82, 1.0, clamp(uProgress, 0.0, 1.0));
  vec3 obsidianVoid = uCoreColor * 0.38;
  vec3 col = mix(obsidianVoid, uRingColor * 1.44, sharpLine);
  col = min(col, vec3(1.52));

  float alpha = clamp(groundShadow + outerInkHalo + sharpLine * 0.92, 0.0, 0.95) *
                clamp(uOpacity, 0.0, 1.0) * (0.2 + 0.8 * endFade);
  if (alpha < 0.01) discard;
  gl_FragColor = vec4(col, alpha);
}
`;

const CRYSTAL_SHARD_VERT = /* glsl */ `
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

const CRYSTAL_SHARD_FRAG = /* glsl */ `
uniform vec3 uBaseColor;
uniform vec3 uRimColor;
uniform float uTime;
uniform float uProgress;
uniform float uOpacity;
varying vec3 vNormal;
varying vec3 vViewDir;
varying vec3 vLocalPos;
varying vec2 vUv;

void main() {
  vec3 N = normalize(vNormal);
  vec3 V = normalize(vViewDir);

  // View-space Fresnel rim lighting
  float ndv = clamp(abs(dot(N, V)), 0.0, 1.0);
  float fresnel = pow(max(1.0 - ndv, 0.0001), 2.2);

  // Crisp faceted 3D shading so solid crystal/stone/obsidian geometry reads clearly
  vec3 keyDir = normalize(vec3(0.42, 0.82, 0.38));
  float ndl = dot(N, keyDir);
  float facetLit = mix(0.3, 0.94, smoothstep(-0.25, 0.65, ndl));
  float spec = pow(max(dot(reflect(-keyDir, N), V), 0.0001), 14.0) * 0.32;

  // Glowing geometric fracture seams etched across crystal facets
  float sA = sin(vLocalPos.x * 7.2 + vLocalPos.y * 5.4 - vLocalPos.z * 6.1 + uTime * 1.8);
  float sB = sin(vLocalPos.y * 8.8 - vLocalPos.x * 4.7 + vLocalPos.z * 5.5 - uTime * 1.3);
  float seam = clamp(pow(max(1.0 - abs(sA), 0.0001), 14.0) + pow(max(1.0 - abs(sB), 0.0001), 16.0) * 0.68, 0.0, 1.0);

  float tipGlow = smoothstep(0.55, 1.0, vUv.y) * 0.25;
  vec3 bodyCol = uBaseColor * facetLit + uRimColor * spec;
  vec3 rimGlow = uRimColor * (fresnel * 1.35 + seam * 1.12 + tipGlow * 0.6);
  vec3 col = min(bodyCol + rimGlow, vec3(1.52));

  // Subtle dissolve fade only near end of uProgress
  float progFade = 1.0 - smoothstep(0.88, 1.0, clamp(uProgress, 0.0, 1.0)) * 0.35;
  float alpha = clamp(uOpacity * progFade, 0.0, 1.0);
  if (alpha < 0.01) discard;
  gl_FragColor = vec4(col, alpha);
}
`;

const BEAM_PLASMA_VERT = /* glsl */ `
varying vec2 vUv;
varying vec3 vNormal;
varying vec3 vViewDir;

void main() {
  vUv = uv;
  vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
  vNormal = normalize(normalMatrix * normal);
  vViewDir = normalize(-mvPos.xyz);
  gl_Position = projectionMatrix * mvPos;
}
`;

const BEAM_PLASMA_FRAG = /* glsl */ `
uniform vec3 uCoreColor;
uniform vec3 uOuterColor;
uniform float uTime;
uniform float uProgress;
uniform float uOpacity;
uniform float uPeakCap;
uniform float uAdditive;
uniform float uShellMode;
varying vec2 vUv;
varying vec3 vNormal;
varying vec3 vViewDir;

void main() {
  vec3 N = normalize(vNormal);
  vec3 V = normalize(vViewDir);
  float ndv = clamp(abs(dot(N, V)), 0.0, 1.0);

  // Scrolling high-speed helical plasma streaks along UV.y
  float ang = vUv.x * 6.2831853;
  float h1 = sin(ang * 2.0 + vUv.y * 18.0 - uTime * 22.0);
  float h2 = sin(ang * 3.0 - vUv.y * 14.0 - uTime * 16.0);
  float h3 = sin(ang * 5.0 + vUv.y * 28.0 - uTime * 30.0);
  float veinA = pow(max(0.0001, h1 * 0.5 + 0.5), 5.0);
  float veinB = pow(max(0.0001, h2 * 0.5 + 0.5), 6.0);
  float crackle = pow(max(0.0001, h3 * 0.5 + 0.5), 8.0) * 0.55;
  float plasma = clamp(veinA * 0.85 + veinB * 0.65 + crackle, 0.0, 1.0);

  float spine = pow(max(ndv, 0.0001), 2.1);
  float rimSheath = pow(max(1.0 - ndv, 0.0001), 1.75);

  float endFade = uShellMode > 0.5
    ? 1.0
    : smoothstep(0.0, 0.06, vUv.y) * (1.0 - smoothstep(0.93, 1.0, vUv.y));
  float prog = clamp(uProgress, 0.0, 1.0);
  float erode = smoothstep(prog * 0.9 - 0.16, prog * 0.9 + 0.24, plasma * 0.55 + spine * 0.65 + 0.22);

  vec3 darkSheath = uOuterColor * 0.18;
  vec3 brightSpine = uCoreColor * (uAdditive > 0.5 ? 1.12 : 1.32);
  vec3 veinGlow = mix(uOuterColor, uCoreColor, 0.55) * (uAdditive > 0.5 ? 1.05 : 1.26);

  vec3 col;
  float alpha;
  if (uShellMode > 0.5) {
    // Stylized dark-tinted energy dome/funnel shell with Fresnel rim & swirling plasma veins
    col = mix(darkSheath, veinGlow, clamp(rimSheath * 0.85 + plasma * 0.55, 0.0, 1.0));
    col = min(col, vec3(uPeakCap));
    alpha = clamp((0.2 + rimSheath * 0.62 + plasma * 0.34) * erode * uOpacity, 0.0, 0.88);
  } else if (uAdditive > 0.5) {
    // Crisp dark-rimmed inner energy filament (NormalBlending, HDR strictly capped <= 1.15)
    col = mix(darkSheath * 0.8, brightSpine * (0.55 + 0.45 * spine) + veinGlow * plasma * 0.48, clamp(spine * 0.72 + plasma * 0.58, 0.0, 1.0)) * endFade;
    col = min(col, vec3(uPeakCap));
    alpha = clamp((0.35 * spine + 0.65 * plasma) * endFade * erode * uOpacity, 0.0, 0.88);
  } else {
    // Dark-cored anime energy lance with darkened outer sheath, crackling veins & crisp bright spine
    col = mix(darkSheath, brightSpine, spine * 0.8);
    col += veinGlow * (plasma * 0.78 + rimSheath * 0.35);
    col = min(col, vec3(uPeakCap));
    alpha = clamp((0.46 + 0.42 * spine + 0.36 * plasma + 0.22 * rimSheath) * endFade * erode * uOpacity, 0.0, 0.96);
  }

  if (alpha < 0.01) discard;
  gl_FragColor = vec4(col, alpha);
}
`;

function toNormalizedColor(color: THREE.ColorRepresentation, maxPeak = 1.0): THREE.Color {
  const c = new THREE.Color(color);
  const peak = Math.max(c.r, c.g, c.b);
  if (peak > maxPeak && peak > 1e-4) {
    c.multiplyScalar(maxPeak / peak);
  }
  return c;
}

function defaultDarkCore(edge: THREE.Color): THREE.Color {
  return new THREE.Color(
    0.025 + edge.r * 0.045,
    0.018 + edge.g * 0.032,
    0.055 + edge.b * 0.065,
  );
}

/**
 * 1. WuWa Dark-Core Ink Slash ShaderMaterial (`NormalBlending`, `depthWrite: false`, `DoubleSide`).
 * Deep pitch-black / dark-indigo inner core bordered by a razor-sharp controlled neon rim (`edgeColor * 1.35`)
 * with procedural FBM erosion as `uProgress` advances.
 */
export function makeDarkCoreSlashMat(
  edgeColor: THREE.ColorRepresentation,
  coreColor?: THREE.ColorRepresentation,
  opts?: { wrap?: boolean; opacity?: number },
): THREE.ShaderMaterial {
  const edge = toNormalizedColor(edgeColor, 1.0);
  const core = coreColor !== undefined ? toNormalizedColor(coreColor, 0.35) : defaultDarkCore(edge);
  const mat = new THREE.ShaderMaterial({
    vertexShader: DARK_CORE_SLASH_VERT,
    fragmentShader: DARK_CORE_SLASH_FRAG,
    uniforms: {
      uEdgeColor: { value: edge },
      uCoreColor: { value: core },
      uTime: { value: 0 },
      uProgress: { value: 0 },
      uOpacity: { value: opts?.opacity ?? 1 },
      uFlash: { value: 0 },
      uWrap: { value: opts?.wrap ? 1 : 0 },
    },
    blending: THREE.NormalBlending,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    toneMapped: false,
  });
  mat.userData.shaderKind = 'dark_core_slash' satisfies ArtShaderKind;
  return mat;
}

/**
 * 2. Stylized Magic-Circle / Domain Floor Rune ShaderMaterial (`NormalBlending`, `depthWrite: false`, `DoubleSide`).
 * Renders a dark translucent shadowed ground tint (`alpha ~0.35`) with crisp rotating concentric rings,
 * tick-marks, hex/star filigree, and radial crack lines in `ringColor` — zero white pancake glare.
 */
export function makeRuneFieldMat(
  ringColor: THREE.ColorRepresentation,
  coreColor?: THREE.ColorRepresentation,
  opts?: { style?: number; opacity?: number },
): THREE.ShaderMaterial {
  const ring = toNormalizedColor(ringColor, 1.0);
  const core = coreColor !== undefined ? toNormalizedColor(coreColor, 0.25) : defaultDarkCore(ring);
  const mat = new THREE.ShaderMaterial({
    vertexShader: RUNE_FIELD_VERT,
    fragmentShader: RUNE_FIELD_FRAG,
    uniforms: {
      uRingColor: { value: ring },
      uCoreColor: { value: core },
      uTime: { value: 0 },
      uProgress: { value: 0 },
      uOpacity: { value: opts?.opacity ?? 1 },
      uStyle: { value: opts?.style ?? 0 },
    },
    blending: THREE.NormalBlending,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    toneMapped: false,
  });
  mat.userData.shaderKind = 'rune_field' satisfies ArtShaderKind;
  return mat;
}

/**
 * 3. Physical 3D Faceted Crystal / Obsidian / Ice / Basalt ShaderMaterial (`NormalBlending`, `depthWrite: true`).
 * Uses view-space Fresnel rim lighting (`pow(1 - abs(dot(N, V)), 2.2)`) over rich dark shaded facets
 * with crisp glowing neon edges & geometric fracture seams.
 */
export function makeCrystalShardMat(
  baseColor: THREE.ColorRepresentation,
  rimColor: THREE.ColorRepresentation,
  opts?: { opacity?: number; doubleSide?: boolean },
): THREE.ShaderMaterial {
  const base = toNormalizedColor(baseColor, 0.42);
  const rim = toNormalizedColor(rimColor, 1.0);
  const mat = new THREE.ShaderMaterial({
    vertexShader: CRYSTAL_SHARD_VERT,
    fragmentShader: CRYSTAL_SHARD_FRAG,
    uniforms: {
      uBaseColor: { value: base },
      uRimColor: { value: rim },
      uTime: { value: 0 },
      uProgress: { value: 0 },
      uOpacity: { value: opts?.opacity ?? 1 },
    },
    blending: THREE.NormalBlending,
    transparent: true,
    depthWrite: true,
    side: opts?.doubleSide ? THREE.DoubleSide : THREE.FrontSide,
    toneMapped: false,
  });
  mat.userData.shaderKind = 'crystal_shard' satisfies ArtShaderKind;
  return mat;
}

/**
 * 4. Scrolling Helical Plasma Beam / Shell ShaderMaterial (`NormalBlending`, `depthWrite: false`).
 * Renders a dark-cored anime energy lance (darkened outer sheath + crisp bright spine +
 * crackling veins); `additive: true` selects the thinner inner-filament profile strictly capped at `<= 1.15`
 * while still using `NormalBlending` so overlapping beams never white out.
 */
export function makeBeamPlasmaMat(
  coreColor: THREE.ColorRepresentation,
  outerColor?: THREE.ColorRepresentation,
  opts?: { additive?: boolean; shellMode?: boolean; opacity?: number },
): THREE.ShaderMaterial {
  const additive = opts?.additive ?? false;
  const shellMode = opts?.shellMode ?? false;
  const core = toNormalizedColor(coreColor, 1.0);
  const outer = outerColor !== undefined ? toNormalizedColor(outerColor, 1.0) : core.clone().multiplyScalar(0.75);
  const peakCap = additive ? 1.15 : 1.38;
  const mat = new THREE.ShaderMaterial({
    vertexShader: BEAM_PLASMA_VERT,
    fragmentShader: BEAM_PLASMA_FRAG,
    uniforms: {
      uCoreColor: { value: core },
      uOuterColor: { value: outer },
      uTime: { value: 0 },
      uProgress: { value: 0 },
      uOpacity: { value: opts?.opacity ?? 1 },
      uPeakCap: { value: peakCap },
      uAdditive: { value: additive ? 1 : 0 },
      uShellMode: { value: shellMode ? 1 : 0 },
    },
    blending: THREE.NormalBlending,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    toneMapped: false,
  });
  mat.userData.shaderKind = 'beam_plasma' satisfies ArtShaderKind;
  return mat;
}

// ============================================================================
// Procedural 3D Geometry Builders (with UVs & Normals for Custom Shaders)
// ============================================================================

/** Helper: converts a faceted 3D solid BufferGeometry to crisp flat-shaded normals. */
function finalizeFacetedGeo(geo: THREE.BufferGeometry): THREE.BufferGeometry {
  const flat = geo.index ? geo.toNonIndexed() : geo;
  if (flat !== geo) geo.dispose();
  flat.computeVertexNormals();
  return flat;
}

/** Tapered razor-thin arched slash plane spanning `length` along local X with UVs (`u`: length, `v`: width). */
function buildSlashRibbonGeo(length: number, width: number, archZ: number, segs = 16): THREE.BufferGeometry {
  const pos = new Float32Array((segs + 1) * 2 * 3);
  const uvs = new Float32Array((segs + 1) * 2 * 2);
  const idx: number[] = [];

  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const s = (u - 0.5) * 2;
    const env = Math.pow(Math.max(0, 1 - s * s), 0.72);
    const x = s * (length * 0.5);
    const hw = width * 0.5 * env;
    const z = Math.cos(s * Math.PI * 0.5) * archZ;

    const i0 = i * 2;
    const i1 = i0 + 1;
    pos[i0 * 3] = x;
    pos[i0 * 3 + 1] = -hw;
    pos[i0 * 3 + 2] = z;
    uvs[i0 * 2] = u;
    uvs[i0 * 2 + 1] = 0;

    pos[i1 * 3] = x;
    pos[i1 * 3 + 1] = hw;
    pos[i1 * 3 + 2] = z;
    uvs[i1 * 2] = u;
    uvs[i1 * 2 + 1] = 1;

    if (i < segs) idx.push(i0, i1, i0 + 2, i1, i1 + 2, i0 + 2);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

/** Curved 3D crescent scythe / blade ribbon in XZ plane around local -Z. */
function buildCrescentArcGeo(
  arcSpan: number,
  innerR: number,
  outerR: number,
  cupY: number,
  segs = 28,
): THREE.BufferGeometry {
  const pos = new Float32Array((segs + 1) * 2 * 3);
  const uvs = new Float32Array((segs + 1) * 2 * 2);
  const idx: number[] = [];

  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const a = (u - 0.5) * arcSpan;
    const taper = Math.pow(Math.sin(u * Math.PI), 0.58) * (0.48 + 0.52 * u);
    const rOut = outerR;
    const rIn = lerp(outerR, innerR, taper);
    const sa = Math.sin(a);
    const ca = Math.cos(a);
    const yCup = Math.sin(u * Math.PI) * cupY;

    const i0 = i * 2;
    const i1 = i0 + 1;
    pos[i0 * 3] = sa * rIn;
    pos[i0 * 3 + 1] = -yCup * 0.35;
    pos[i0 * 3 + 2] = -ca * rIn;
    uvs[i0 * 2] = u;
    uvs[i0 * 2 + 1] = 0;

    pos[i1 * 3] = sa * rOut;
    pos[i1 * 3 + 1] = yCup;
    pos[i1 * 3 + 2] = -ca * rOut;
    uvs[i1 * 2] = u;
    uvs[i1 * 2 + 1] = 1;

    if (i < segs) idx.push(i0, i1, i0 + 2, i1, i1 + 2, i0 + 2);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

/** Colossal vertical curved cleft-moon blade wave sweeping forward along local -Z in the YZ plane. */
function buildVerticalCrescentWaveGeo(height: number, depth: number, thickness: number, segs = 22): THREE.BufferGeometry {
  const vertsPerRing = 4;
  const pos = new Float32Array((segs + 1) * vertsPerRing * 3);
  const uvs = new Float32Array((segs + 1) * vertsPerRing * 2);
  const idx: number[] = [];

  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const s = (u - 0.5) * 2;
    const sinEnv = Math.sin(u * Math.PI);
    const belly = Math.pow(sinEnv, 0.65);
    const y = s * (height * 0.5);
    const leadZ = -Math.cos(s * Math.PI * 0.5) * depth * 0.65 + s * s * depth * 0.25;
    const trailZ = leadZ + depth * (0.28 + 0.72 * belly);
    const midZ = lerp(leadZ, trailZ, 0.34);
    const hx = thickness * 0.5 * Math.pow(sinEnv, 0.8);

    const b = i * vertsPerRing;
    // 0: razor leading edge (-Z) -> neon rim
    pos[b * 3] = 0;
    pos[b * 3 + 1] = y;
    pos[b * 3 + 2] = leadZ;
    uvs[b * 2] = u;
    uvs[b * 2 + 1] = 0.94;
    // 1: right flank (+X) -> dark ink core
    pos[(b + 1) * 3] = hx;
    pos[(b + 1) * 3 + 1] = y;
    pos[(b + 1) * 3 + 2] = midZ;
    uvs[(b + 1) * 2] = u;
    uvs[(b + 1) * 2 + 1] = 0.5;
    // 2: trailing wake edge (+Z) -> neon trailing rim
    pos[(b + 2) * 3] = 0;
    pos[(b + 2) * 3 + 1] = y;
    pos[(b + 2) * 3 + 2] = trailZ;
    uvs[(b + 2) * 2] = u;
    uvs[(b + 2) * 2 + 1] = 0.06;
    // 3: left flank (-X) -> dark ink core
    pos[(b + 3) * 3] = -hx;
    pos[(b + 3) * 3 + 1] = y;
    pos[(b + 3) * 3 + 2] = midZ;
    uvs[(b + 3) * 2] = u;
    uvs[(b + 3) * 2 + 1] = 0.5;

    if (i < segs) {
      const nb = (i + 1) * vertsPerRing;
      for (let k = 0; k < vertsPerRing; k++) {
        const k2 = (k + 1) % vertsPerRing;
        idx.push(b + k, b + k2, nb + k, b + k2, nb + k2, nb + k);
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

/** Elongated 3D 4-point cross-glint diamond star centered at origin. */
function buildGlintStarGeo(len: number, wid: number): THREE.BufferGeometry {
  const pos: number[] = [];
  const uvs: number[] = [];
  const idx: number[] = [];
  let vBase = 0;

  const addDiamond = (
    ax: number,
    ay: number,
    az: number,
    bx: number,
    by: number,
    bz: number,
    l: number,
    w: number,
  ): void => {
    const hl = l * 0.5;
    const hw = w * 0.5;
    pos.push(
      0, 0, 0,
      -ax * hl, -ay * hl, -az * hl,
      bx * hw, by * hw, bz * hw,
      ax * hl, ay * hl, az * hl,
      -bx * hw, -by * hw, -bz * hw,
    );
    uvs.push(
      0.5, 0.5,
      0.04, 0.5,
      0.5, 0.96,
      0.96, 0.5,
      0.5, 0.04,
    );
    idx.push(
      vBase, vBase + 1, vBase + 2,
      vBase, vBase + 2, vBase + 3,
      vBase, vBase + 3, vBase + 4,
      vBase, vBase + 4, vBase + 1,
    );
    vBase += 5;
  };

  addDiamond(1, 0, 0, 0, 1, 0, len, wid);
  addDiamond(0, 1, 0, 1, 0, 0, len * 0.92, wid * 0.9);
  addDiamond(0, 0, 1, 0, 1, 0, len * 0.72, wid * 0.8);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

/** Trailing spiral halo ribbon circling Y for Reaper Scythe Vortex & Moth Swarm. */
function buildSpiralHaloGeo(turns: number, innerR: number, outerR: number, segs = 36): THREE.BufferGeometry {
  const pos = new Float32Array((segs + 1) * 2 * 3);
  const uvs = new Float32Array((segs + 1) * 2 * 2);
  const idx: number[] = [];

  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const ang = u * Math.PI * 2 * turns;
    const rCenter = lerp(innerR, outerR, u);
    const halfW = lerp(0.12, 0.42, Math.sin(u * Math.PI));
    const yOff = (u - 0.5) * 0.32;
    const ca = Math.cos(ang);
    const sa = Math.sin(ang);

    const i0 = i * 2;
    const i1 = i0 + 1;
    pos[i0 * 3] = ca * Math.max(0.1, rCenter - halfW);
    pos[i0 * 3 + 1] = yOff - 0.05;
    pos[i0 * 3 + 2] = sa * Math.max(0.1, rCenter - halfW);
    uvs[i0 * 2] = u;
    uvs[i0 * 2 + 1] = 0;

    pos[i1 * 3] = ca * (rCenter + halfW);
    pos[i1 * 3 + 1] = yOff + 0.05;
    pos[i1 * 3 + 2] = sa * (rCenter + halfW);
    uvs[i1 * 2] = u;
    uvs[i1 * 2 + 1] = 1;

    if (i < segs) idx.push(i0, i1, i0 + 2, i1, i1 + 2, i0 + 2);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

/** 6-point star-polygon (hexagram) sigil flat in the XZ plane for Constellation & Frost Halo. */
function buildStarPolygonGeo(radius: number, thickness: number): THREE.BufferGeometry {
  const pos: number[] = [];
  const uvs: number[] = [];
  const idx: number[] = [];
  let vBase = 0;

  const addBar = (x0: number, z0: number, x1: number, z1: number): void => {
    const dx = x1 - x0;
    const dz = z1 - z0;
    const len = Math.hypot(dx, dz) || 1;
    const nx = (-dz / len) * (thickness * 0.5);
    const nz = (dx / len) * (thickness * 0.5);
    pos.push(
      x0 + nx, 0, z0 + nz,
      x0 - nx, 0, z0 - nz,
      x1 + nx, 0, z1 + nz,
      x1 - nx, 0, z1 - nz,
    );
    uvs.push(0.08, 0, 0.08, 1, 0.92, 0, 0.92, 1);
    idx.push(vBase, vBase + 1, vBase + 2, vBase + 1, vBase + 3, vBase + 2);
    vBase += 4;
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
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

/** Vertical tapered orbital beam / comet streak along +Y from impact tip `y = 0` to tail `y = length`. */
function buildLanceStreakGeo(length: number, radius: number): THREE.BufferGeometry {
  const segs = 7;
  const ringVerts = 6;
  const stride = ringVerts + 1;
  const pos = new Float32Array((segs + 1) * stride * 3);
  const uvs = new Float32Array((segs + 1) * stride * 2);
  const idx: number[] = [];

  for (let i = 0; i <= segs; i++) {
    const v = i / segs;
    const y = v * length;
    const r = v < 0.14
      ? radius * (0.2 + (v / 0.14) * 1.1)
      : radius * 1.3 * Math.pow(1 - (v - 0.14) / 0.86, 0.82);

    const b = i * stride;
    for (let k = 0; k <= ringVerts; k++) {
      const u = k / ringVerts;
      const a = u * Math.PI * 2;
      const vi = (b + k) * 3;
      pos[vi] = Math.cos(a) * r;
      pos[vi + 1] = y;
      pos[vi + 2] = Math.sin(a) * r;
      uvs[(b + k) * 2] = u;
      uvs[(b + k) * 2 + 1] = v;
    }

    if (i < segs) {
      const nb = (i + 1) * stride;
      for (let k = 0; k < ringVerts; k++) {
        idx.push(b + k, b + k + 1, nb + k, b + k + 1, nb + k + 1, nb + k);
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

/** Jagged ground rift fissure ribbon extending from `z = 0` to `z = -1` (scalable in Z). */
function buildGroundFissureGeo(width: number, segs = 16): THREE.BufferGeometry {
  const pos = new Float32Array((segs + 1) * 3 * 3);
  const uvs = new Float32Array((segs + 1) * 3 * 2);
  const idx: number[] = [];

  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const z = -u;
    const env = Math.pow(Math.sin(u * Math.PI), 0.45);
    const zig = Math.sin(i * 2.35) * width * 0.28 * env;
    const hw = width * 0.5 * (0.28 + 0.72 * env);

    const b = i * 3;
    pos[b * 3] = zig - hw;
    pos[b * 3 + 1] = 0;
    pos[b * 3 + 2] = z;
    uvs[b * 2] = u;
    uvs[b * 2 + 1] = 0;

    pos[(b + 1) * 3] = zig;
    pos[(b + 1) * 3 + 1] = 0.04;
    pos[(b + 1) * 3 + 2] = z;
    uvs[(b + 1) * 2] = u;
    uvs[(b + 1) * 2 + 1] = 0.5;

    pos[(b + 2) * 3] = zig + hw;
    pos[(b + 2) * 3 + 1] = 0;
    pos[(b + 2) * 3 + 2] = z;
    uvs[(b + 2) * 2] = u;
    uvs[(b + 2) * 2 + 1] = 1;

    if (i < segs) {
      const nb = (i + 1) * 3;
      idx.push(b, b + 1, nb, b + 1, nb + 1, nb);
      idx.push(b + 1, b + 2, nb + 1, b + 2, nb + 2, nb + 1);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

/** Faceted jagged 3D crystal / basalt / ice / thorn spire erupting upward from `y = 0` to `y = height`. */
function buildJaggedSpireGeo(radius: number, height: number): THREE.BufferGeometry {
  const sides = 5;
  const levels = 3;
  const pos: number[] = [];
  const uvs: number[] = [];
  const idx: number[] = [];

  for (let lv = 0; lv < levels; lv++) {
    const u = lv / (levels - 1);
    const y = lv === 0 ? 0 : lv === 1 ? height * 0.48 : height;
    const r = lv === 0 ? radius : lv === 1 ? radius * 0.62 : 0.02;
    const skewX = lv === 1 ? radius * 0.16 : lv === 2 ? radius * 0.26 : 0;
    for (let k = 0; k < sides; k++) {
      const a = (k / sides) * Math.PI * 2 + lv * 0.22;
      const jagged = 1 + ((k & 1) ? 0.18 : -0.12);
      pos.push(Math.cos(a) * r * jagged + skewX, y, Math.sin(a) * r * jagged);
      uvs.push(k / sides, u);
    }
  }

  for (let lv = 0; lv < levels - 1; lv++) {
    const b = lv * sides;
    const nb = (lv + 1) * sides;
    for (let k = 0; k < sides; k++) {
      const k2 = (k + 1) % sides;
      idx.push(b + k, b + k2, nb + k, b + k2, nb + k2, nb + k);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(idx);
  return finalizeFacetedGeo(geo);
}

/** Undulating 3D flame crown ribbon circling Y for Solar Whirlwind. */
function buildFlameRingGeo(radius: number, height: number, segs = 32): THREE.BufferGeometry {
  const pos = new Float32Array((segs + 1) * 2 * 3);
  const uvs = new Float32Array((segs + 1) * 2 * 2);
  const idx: number[] = [];

  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const a = u * Math.PI * 2;
    const tongue = 0.55 + 0.45 * Math.sin(u * Math.PI * 12) * Math.sin(u * Math.PI * 12);
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const rBot = radius;
    const rTop = radius * (1.08 + tongue * 0.14);

    const i0 = i * 2;
    const i1 = i0 + 1;
    pos[i0 * 3] = ca * rBot;
    pos[i0 * 3 + 1] = 0;
    pos[i0 * 3 + 2] = sa * rBot;
    uvs[i0 * 2] = u;
    uvs[i0 * 2 + 1] = 0;

    pos[i1 * 3] = ca * rTop;
    pos[i1 * 3 + 1] = height * tongue;
    pos[i1 * 3 + 2] = sa * rTop;
    uvs[i1 * 2] = u;
    uvs[i1 * 2 + 1] = 1;

    if (i < segs) idx.push(i0, i1, i0 + 2, i1, i1 + 2, i0 + 2);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

/** Curved beveled hexagonal shield plate facing outward (+Z) for Solar Aegis. */
function buildShieldPlateGeo(w: number, h: number, curve: number): THREE.BufferGeometry {
  const hw = w * 0.5;
  const hh = h * 0.5;
  const pos = new Float32Array([
    0, 0, curve,
    0, hh, 0,
    hw, hh * 0.52, -curve * 0.5,
    hw * 0.85, -hh * 0.58, -curve * 0.4,
    0, -hh, 0,
    -hw * 0.85, -hh * 0.58, -curve * 0.4,
    -hw, hh * 0.52, -curve * 0.5,
  ]);
  const uvs = new Float32Array([
    0.5, 0.5,
    0.5, 1.0,
    1.0, 0.76,
    0.92, 0.21,
    0.5, 0.0,
    0.08, 0.21,
    0.0, 0.76,
  ]);
  const idx = [
    0, 1, 2,
    0, 2, 3,
    0, 3, 4,
    0, 4, 5,
    0, 5, 6,
    0, 6, 1,
  ];
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(idx);
  return finalizeFacetedGeo(geo);
}

/** Crystalline silhouette prism body (faceted torso + diamond head + twin crystal shoulders) for Prism Mirage Clone. */
function buildPrismSilhouetteGeo(): THREE.BufferGeometry {
  const pos: number[] = [];
  const uvs: number[] = [];
  const idx: number[] = [];
  let vBase = 0;

  const addDiamondPrism = (
    cx: number,
    cy: number,
    cz: number,
    rx: number,
    ry: number,
    rz: number,
  ): void => {
    const b = vBase;
    pos.push(
      cx, cy + ry, cz,
      cx + rx, cy, cz,
      cx, cy, cz + rz,
      cx - rx, cy, cz,
      cx, cy, cz - rz,
      cx, cy - ry, cz,
    );
    uvs.push(
      0.5, 1.0,
      0.0, 0.5,
      0.25, 0.5,
      0.5, 0.5,
      0.75, 0.5,
      0.5, 0.0,
    );
    idx.push(
      b, b + 1, b + 2, b, b + 2, b + 3, b, b + 3, b + 4, b, b + 4, b + 1,
      b + 5, b + 2, b + 1, b + 5, b + 3, b + 2, b + 5, b + 4, b + 3, b + 5, b + 1, b + 4,
    );
    vBase += 6;
  };

  addDiamondPrism(0, 1.02, 0, 0.34, 0.78, 0.24);
  addDiamondPrism(0, 1.98, 0, 0.2, 0.28, 0.2);
  addDiamondPrism(-0.46, 1.38, -0.06, 0.22, 0.56, 0.1);
  addDiamondPrism(0.46, 1.38, -0.06, 0.22, 0.56, 0.1);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(idx);
  return finalizeFacetedGeo(geo);
}

/** Twisting golden sand vortex funnel extending from `y = 0` to `y = height`. */
function buildSandFunnelGeo(
  botR: number,
  topR: number,
  height: number,
  radialSegs = 24,
  heightSegs = 8,
): THREE.BufferGeometry {
  const pos = new Float32Array((heightSegs + 1) * (radialSegs + 1) * 3);
  const uvs = new Float32Array((heightSegs + 1) * (radialSegs + 1) * 2);
  const idx: number[] = [];

  for (let iy = 0; iy <= heightSegs; iy++) {
    const v = iy / heightSegs;
    const y = v * height;
    const rBase = lerp(botR, topR, Math.pow(v, 0.85));
    const twist = v * Math.PI * 1.8;

    for (let ix = 0; ix <= radialSegs; ix++) {
      const u = ix / radialSegs;
      const a = u * Math.PI * 2 + twist;
      const ridge = 1 + 0.14 * Math.sin(u * Math.PI * 8 + v * 6);
      const r = rBase * ridge;
      const vertIdx = iy * (radialSegs + 1) + ix;
      pos[vertIdx * 3] = Math.cos(a) * r;
      pos[vertIdx * 3 + 1] = y;
      pos[vertIdx * 3 + 2] = Math.sin(a) * r;
      uvs[vertIdx * 2] = u;
      uvs[vertIdx * 2 + 1] = v;
    }
  }

  for (let iy = 0; iy < heightSegs; iy++) {
    for (let ix = 0; ix < radialSegs; ix++) {
      const a = iy * (radialSegs + 1) + ix;
      const b = a + 1;
      const c = a + radialSegs + 1;
      const d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

/** Jagged helical lightning bolt sheath running from `y = 0` to `y = length`. */
function buildLightningBoltGeo(length: number, radius: number, segs = 18): THREE.BufferGeometry {
  const pos = new Float32Array((segs + 1) * 2 * 3);
  const uvs = new Float32Array((segs + 1) * 2 * 2);
  const idx: number[] = [];

  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const y = u * length;
    const ang = u * Math.PI * 6.5;
    const jag = Math.sin(i * 3.7) * radius * 0.65;
    const cx = Math.cos(ang) * radius + jag;
    const cz = Math.sin(ang) * radius - jag * 0.6;
    const hw = lerp(0.22, 0.08, u);

    const i0 = i * 2;
    const i1 = i0 + 1;
    pos[i0 * 3] = cx - hw;
    pos[i0 * 3 + 1] = y;
    pos[i0 * 3 + 2] = cz;
    uvs[i0 * 2] = 0;
    uvs[i0 * 2 + 1] = u;

    pos[i1 * 3] = cx + hw;
    pos[i1 * 3 + 1] = y;
    pos[i1 * 3 + 2] = cz + hw * 0.4;
    uvs[i1 * 2] = 1;
    uvs[i1 * 2 + 1] = u;

    if (i < segs) idx.push(i0, i1, i0 + 2, i1, i1 + 2, i0 + 2);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

/** Helical tether ribbon extending from `z = 0` to `z = -length` for Abyssal Reel, Vine Vault & Briar Whip. */
function buildHelixTetherGeo(length: number, radius: number, segs = 24): THREE.BufferGeometry {
  const pos = new Float32Array((segs + 1) * 2 * 3);
  const uvs = new Float32Array((segs + 1) * 2 * 2);
  const idx: number[] = [];

  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const z = -u * length;
    const ang = u * Math.PI * 8;
    const env = Math.sin(u * Math.PI);
    const r = radius * (0.35 + 0.65 * env);
    const ca = Math.cos(ang);
    const sa = Math.sin(ang);

    const i0 = i * 2;
    const i1 = i0 + 1;
    pos[i0 * 3] = ca * (r * 0.45);
    pos[i0 * 3 + 1] = sa * (r * 0.45);
    pos[i0 * 3 + 2] = z;
    uvs[i0 * 2] = 0;
    uvs[i0 * 2 + 1] = u;

    pos[i1 * 3] = ca * (r * 1.15);
    pos[i1 * 3 + 1] = sa * (r * 1.15);
    pos[i1 * 3 + 2] = z;
    uvs[i1 * 2] = 1;
    uvs[i1 * 2 + 1] = u;

    if (i < segs) idx.push(i0, i1, i0 + 2, i1, i1 + 2, i0 + 2);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

/** Rising helical wind-stream ribbon spiraling upward from `y = 0` to `y = height` for Gale Vault. */
function buildSpiralWindRibbonGeo(radius: number, height: number, turns = 1.65, segs = 32): THREE.BufferGeometry {
  const pos = new Float32Array((segs + 1) * 2 * 3);
  const uvs = new Float32Array((segs + 1) * 2 * 2);
  const idx: number[] = [];

  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const ang = u * Math.PI * 2 * turns;
    const r = radius * lerp(0.68, 1.24, Math.pow(u, 0.85));
    const y = u * height;
    const hw = 0.28 * Math.pow(Math.sin(u * Math.PI), 0.65);
    const ca = Math.cos(ang);
    const sa = Math.sin(ang);

    const i0 = i * 2;
    const i1 = i0 + 1;
    pos[i0 * 3] = ca * (r - hw * 0.45);
    pos[i0 * 3 + 1] = y - hw;
    pos[i0 * 3 + 2] = sa * (r - hw * 0.45);
    uvs[i0 * 2] = u;
    uvs[i0 * 2 + 1] = 0;

    pos[i1 * 3] = ca * (r + hw * 0.45);
    pos[i1 * 3 + 1] = y + hw;
    pos[i1 * 3 + 2] = sa * (r + hw * 0.45);
    uvs[i1 * 2] = u;
    uvs[i1 * 2 + 1] = 1;

    if (i < segs) idx.push(i0, i1, i0 + 2, i1, i1 + 2, i0 + 2);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

/** Faceted 3D 4-point diamond star-blade centered at origin for Ember Brand, Prism Beam & Star Chorus. */
function buildFourPointStarGeo(outerR: number, innerR: number, depth: number): THREE.BufferGeometry {
  const pos: number[] = [];
  const uvs: number[] = [];
  const idx: number[] = [];
  let vBase = 0;

  const addStarFacet = (swapYZ: boolean): void => {
    const b = vBase;
    const pushV = (x: number, y: number, z: number, u: number, v: number): void => {
      if (swapYZ) {
        pos.push(z, y, x);
      } else {
        pos.push(x, y, z);
      }
      uvs.push(u, v);
    };
    pushV(0, 0, depth, 0.5, 0.5);
    pushV(0, 0, -depth, 0.5, 0.5);
    for (let k = 0; k < 8; k++) {
      const a = (k * Math.PI) / 4;
      const r = k % 2 === 0 ? outerR : innerR;
      const tip = k % 2 === 0 ? 1.0 : 0.45;
      pushV(Math.cos(a) * r, Math.sin(a) * r, 0, k / 8, tip);
    }
    for (let k = 0; k < 8; k++) {
      const p0 = b + 2 + k;
      const p1 = b + 2 + ((k + 1) % 8);
      idx.push(b, p0, p1);
      idx.push(b + 1, p1, p0);
    }
    vBase += 10;
  };

  addStarFacet(false);
  addStarFacet(true);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(idx);
  return finalizeFacetedGeo(geo);
}

/** Sweeping curling crescent tidal wave crest spanning `width` along X and bowing forward along -Z. */
function buildTidalWaveGeo(width: number, height: number, depth: number, segs = 22): THREE.BufferGeometry {
  const vertsPerCol = 4;
  const pos = new Float32Array((segs + 1) * vertsPerCol * 3);
  const uvs = new Float32Array((segs + 1) * vertsPerCol * 2);
  const idx: number[] = [];

  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const s = (u - 0.5) * 2;
    const env = Math.pow(Math.sin(u * Math.PI), 0.55);
    const x = s * (width * 0.5);
    const h = height * (0.18 + 0.82 * env);
    const bowZ = -Math.cos(s * Math.PI * 0.5) * depth * 0.9 + s * s * depth * 0.35;

    const b = i * vertsPerCol;
    pos[b * 3] = x;
    pos[b * 3 + 1] = 0.06;
    pos[b * 3 + 2] = bowZ + depth * 0.95;
    uvs[b * 2] = u;
    uvs[b * 2 + 1] = 0.05;

    pos[(b + 1) * 3] = x;
    pos[(b + 1) * 3 + 1] = h * 0.58;
    pos[(b + 1) * 3 + 2] = bowZ + depth * 0.2;
    uvs[(b + 1) * 2] = u;
    uvs[(b + 1) * 2 + 1] = 0.45;

    pos[(b + 2) * 3] = x;
    pos[(b + 2) * 3 + 1] = h;
    pos[(b + 2) * 3 + 2] = bowZ - depth * 0.18;
    uvs[(b + 2) * 2] = u;
    uvs[(b + 2) * 2 + 1] = 0.72;

    pos[(b + 3) * 3] = x;
    pos[(b + 3) * 3 + 1] = h * 0.82;
    pos[(b + 3) * 3 + 2] = bowZ - depth * 0.55;
    uvs[(b + 3) * 2] = u;
    uvs[(b + 3) * 2 + 1] = 0.98;

    if (i < segs) {
      const nb = (i + 1) * vertsPerCol;
      for (let k = 0; k < vertsPerCol - 1; k++) {
        idx.push(b + k, b + k + 1, nb + k, b + k + 1, nb + k + 1, nb + k);
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

/** Faceted beveled hexagonal golden-iron monolith prism with sharp impact nose at `y = 0` for Iron Meteor. */
function buildMonolithPrismGeo(radius: number, height: number): THREE.BufferGeometry {
  const sides = 6;
  const rings: ReadonlyArray<readonly [number, number, number]> = [
    [0.0, 0.04, 0.0],
    [height * 0.22, radius * 0.92, 0.25],
    [height * 0.78, radius, 0.8],
    [height, radius * 0.36, 1.0],
  ];
  const pos: number[] = [];
  const uvs: number[] = [];
  const idx: number[] = [];

  for (let r = 0; r < rings.length; r++) {
    const [y, rad, v] = rings[r];
    for (let k = 0; k < sides; k++) {
      const a = (k / sides) * Math.PI * 2 + (r === 2 ? 0.08 : 0);
      const bevel = 1 + ((k & 1) ? 0.08 : -0.06);
      pos.push(Math.cos(a) * rad * bevel, y, Math.sin(a) * rad * bevel);
      uvs.push(k / sides, v);
    }
  }

  for (let r = 0; r < rings.length - 1; r++) {
    const b = r * sides;
    const nb = (r + 1) * sides;
    for (let k = 0; k < sides; k++) {
      const k2 = (k + 1) % sides;
      idx.push(b + k, b + k2, nb + k, b + k2, nb + k2, nb + k);
    }
  }
  const topCenter = rings.length * sides;
  pos.push(0, height * 1.05, 0);
  uvs.push(0.5, 1.0);
  const topBase = (rings.length - 1) * sides;
  for (let k = 0; k < sides; k++) {
    idx.push(topCenter, topBase + k, topBase + ((k + 1) % sides));
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(idx);
  return finalizeFacetedGeo(geo);
}

/** Faceted 3D winged diamond moth facing local -Z for Moth Swarm. */
function buildWingedMothGeo(wingSpan: number, bodyLen: number): THREE.BufferGeometry {
  const hs = wingSpan * 0.5;
  const hb = bodyLen * 0.5;
  const pos: number[] = [
    0, 0, -hb,
    0, 0, hb,
    0, 0.14, 0,
    0, -0.1, 0,
    -0.14, 0.02, -hb * 0.15,
    0.14, 0.02, -hb * 0.15,
    -hs, 0.28, -hb * 0.55,
    -hs * 0.74, 0.1, hb * 0.18,
    -hs * 0.52, 0.16, hb * 0.72,
    hs, 0.28, -hb * 0.55,
    hs * 0.74, 0.1, hb * 0.18,
    hs * 0.52, 0.16, hb * 0.72,
  ];
  const uvs: number[] = [
    0.5, 1.0,
    0.5, 0.0,
    0.5, 0.6,
    0.5, 0.4,
    0.4, 0.6,
    0.6, 0.6,
    0.0, 0.95,
    0.12, 0.45,
    0.22, 0.15,
    1.0, 0.95,
    0.88, 0.45,
    0.78, 0.15,
  ];
  const idx: number[] = [
    0, 2, 4, 0, 5, 2, 1, 4, 2, 1, 2, 5,
    0, 4, 3, 0, 3, 5, 1, 3, 4, 1, 5, 3,
    4, 0, 6, 4, 6, 7, 4, 7, 1, 7, 8, 1,
    5, 9, 0, 5, 10, 9, 5, 1, 10, 10, 1, 11,
  ];

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(idx);
  return finalizeFacetedGeo(geo);
}

/** Taut notched energy chain-link strip running from `z = 0` to `z = -1` for Gloom Chains. */
function buildChainLinkStripGeo(radius: number, segs = 28): THREE.BufferGeometry {
  const pos: number[] = [];
  const uvs: number[] = [];
  const idx: number[] = [];

  for (let plane = 0; plane < 2; plane++) {
    const vOff = plane * (segs + 1) * 2;
    for (let i = 0; i <= segs; i++) {
      const u = i / segs;
      const z = -u;
      const linkPhase = Math.abs(Math.sin(u * Math.PI * 10 + plane * Math.PI * 0.5));
      const hw = radius * (0.28 + 0.72 * linkPhase);

      if (plane === 0) {
        pos.push(-hw, 0, z, hw, 0, z);
      } else {
        pos.push(0, -hw, z, 0, hw, z);
      }
      uvs.push(0, u, 1, u);

      if (i < segs) {
        const i0 = vOff + i * 2;
        const i1 = i0 + 1;
        idx.push(i0, i1, i0 + 2, i1, i1 + 2, i0 + 2);
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

/** Arcane crimson-violet crescent moon-glyph sigil flat in XZ plane (unit radius 1.0) for Eclipse Domain. */
function buildMoonGlyphGeo(segs = 32): THREE.BufferGeometry {
  const pos: number[] = [];
  const uvs: number[] = [];
  const idx: number[] = [];
  let vBase = 0;

  const addBar = (x0: number, z0: number, x1: number, z1: number, w: number): void => {
    const dx = x1 - x0;
    const dz = z1 - z0;
    const len = Math.hypot(dx, dz) || 1;
    const nx = (-dz / len) * (w * 0.5);
    const nz = (dx / len) * (w * 0.5);
    pos.push(
      x0 + nx, 0, z0 + nz,
      x0 - nx, 0, z0 - nz,
      x1 + nx, 0, z1 + nz,
      x1 - nx, 0, z1 - nz,
    );
    uvs.push(0.1, 0, 0.1, 1, 0.9, 0, 0.9, 1);
    idx.push(vBase, vBase + 1, vBase + 2, vBase + 1, vBase + 3, vBase + 2);
    vBase += 4;
  };

  const moonSpan = (270 * Math.PI) / 180;
  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const a = (u - 0.5) * moonSpan;
    const taper = Math.pow(Math.sin(u * Math.PI), 0.58);
    const rOut = 0.72;
    const rIn = lerp(0.71, 0.42, taper);
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    pos.push(ca * rIn, 0, sa * rIn, ca * rOut, 0, sa * rOut);
    uvs.push(u, 0, u, 1);
    if (i < segs) {
      const i0 = vBase + i * 2;
      idx.push(i0, i0 + 1, i0 + 2, i0 + 1, i0 + 3, i0 + 2);
    }
  }
  vBase += (segs + 1) * 2;

  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2;
    const r0 = k % 2 === 0 ? 0.74 : 0.82;
    const r1 = 0.98;
    addBar(Math.cos(a) * r0, Math.sin(a) * r0, Math.cos(a) * r1, Math.sin(a) * r1, k % 2 === 0 ? 0.042 : 0.026);
  }

  for (let k = 0; k < 4; k++) {
    const a0 = (k * Math.PI) / 2;
    const a1 = ((k + 1) * Math.PI) / 2;
    addBar(Math.cos(a0) * 0.46, Math.sin(a0) * 0.46, Math.cos(a1) * 0.46, Math.sin(a1) * 0.46, 0.024);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

interface SharedGeos {
  all: THREE.BufferGeometry[];
  slashOuter: THREE.BufferGeometry;
  slashCore: THREE.BufferGeometry;
  crescentOuter: THREE.BufferGeometry;
  crescentCore: THREE.BufferGeometry;
  windCrescent: THREE.BufferGeometry;
  vertWaveOuter: THREE.BufferGeometry;
  vertWaveCore: THREE.BufferGeometry;
  glintStar: THREE.BufferGeometry;
  spiralHalo: THREE.BufferGeometry;
  starPoly: THREE.BufferGeometry;
  lanceOuter: THREE.BufferGeometry;
  lanceCore: THREE.BufferGeometry;
  fissureOuter: THREE.BufferGeometry;
  fissureCore: THREE.BufferGeometry;
  spire: THREE.BufferGeometry;
  flameRing: THREE.BufferGeometry;
  shieldPlate: THREE.BufferGeometry;
  prismClone: THREE.BufferGeometry;
  sandFunnel: THREE.BufferGeometry;
  lightningBolt: THREE.BufferGeometry;
  helixTether: THREE.BufferGeometry;
  unitSphere: THREE.BufferGeometry;
  unitDome: THREE.BufferGeometry;
  unitTorus: THREE.BufferGeometry;
  thinTorus: THREE.BufferGeometry;
  thickTorus: THREE.BufferGeometry;
  unitRingDisc: THREE.BufferGeometry;
  beamCylZ: THREE.BufferGeometry;
  prismCylZ: THREE.BufferGeometry;
  unitCylY: THREE.BufferGeometry;
  hexBeaconY: THREE.BufferGeometry;
  lanceConeZ: THREE.BufferGeometry;
  octaShard: THREE.BufferGeometry;
  windSpiral: THREE.BufferGeometry;
  fourPointStar: THREE.BufferGeometry;
  tidalWave: THREE.BufferGeometry;
  monolithPrism: THREE.BufferGeometry;
  wingedMoth: THREE.BufferGeometry;
  chainStrip: THREE.BufferGeometry;
  moonGlyph: THREE.BufferGeometry;
  hexTorus: THREE.BufferGeometry;
  hexRingDisc: THREE.BufferGeometry;
  unitDisc: THREE.BufferGeometry;
}

function createSharedGeos(): SharedGeos {
  const all: THREE.BufferGeometry[] = [];
  const track = <T extends THREE.BufferGeometry>(g: T): T => {
    all.push(g);
    return g;
  };

  // Beam cylinder aligned from z = 0 to z = -1 along local -Z
  const beamCylZ = new THREE.CylinderGeometry(1, 1, 1, 12, 1, true);
  beamCylZ.rotateX(Math.PI * 0.5);
  beamCylZ.translate(0, 0, -0.5);

  // Hexagonal prism sheath aligned from z = 0 to z = -1 along local -Z
  const prismCylZ = new THREE.CylinderGeometry(1, 1, 1, 6, 1, true);
  prismCylZ.rotateX(Math.PI * 0.5);
  prismCylZ.translate(0, 0, -0.5);

  // Forward lance energy cone with sharp tip at z = -1 and flared base at z = 0
  const lanceConeZ = new THREE.ConeGeometry(1, 1, 12, 1, true);
  lanceConeZ.rotateX(-Math.PI * 0.5);
  lanceConeZ.translate(0, 0, -0.5);

  // Vertical unit cylinder from y = 0 to y = 1
  const unitCylY = new THREE.CylinderGeometry(1, 1, 1, 12, 1, true);
  unitCylY.translate(0, 0.5, 0);

  // Vertical hexagonal beacon column from y = 0 to y = 1
  const hexBeaconY = new THREE.CylinderGeometry(0.85, 1.0, 1, 6, 1, true);
  hexBeaconY.translate(0, 0.5, 0);

  return {
    all,
    slashOuter: track(buildSlashRibbonGeo(7.6, 0.82, 0.34, 16)),
    slashCore: track(buildSlashRibbonGeo(7.2, 0.28, 0.36, 16)),
    crescentOuter: track(buildCrescentArcGeo((185 * Math.PI) / 180, 1.05, 2.35, 0.22, 28)),
    crescentCore: track(buildCrescentArcGeo((175 * Math.PI) / 180, 1.92, 2.4, 0.24, 24)),
    windCrescent: track(buildCrescentArcGeo((155 * Math.PI) / 180, 0.9, 2.15, 0.34, 20)),
    vertWaveOuter: track(buildVerticalCrescentWaveGeo(5.6, 2.35, 0.72, 22)),
    vertWaveCore: track(buildVerticalCrescentWaveGeo(5.2, 1.4, 0.28, 20)),
    glintStar: track(buildGlintStarGeo(3.6, 0.36)),
    spiralHalo: track(buildSpiralHaloGeo(1.75, 0.65, 2.95, 36)),
    starPoly: track(buildStarPolygonGeo(4.35, 0.16)),
    lanceOuter: track(buildLanceStreakGeo(8.2, 0.26)),
    lanceCore: track(buildLanceStreakGeo(7.8, 0.105)),
    fissureOuter: track(buildGroundFissureGeo(2.2, 16)),
    fissureCore: track(buildGroundFissureGeo(0.75, 16)),
    spire: track(buildJaggedSpireGeo(0.55, 3.1)),
    flameRing: track(buildFlameRingGeo(2.4, 1.35, 32)),
    shieldPlate: track(buildShieldPlateGeo(1.25, 1.55, 0.24)),
    prismClone: track(buildPrismSilhouetteGeo()),
    sandFunnel: track(buildSandFunnelGeo(0.55, 2.6, 4.4, 24, 8)),
    lightningBolt: track(buildLightningBoltGeo(1.0, 0.42, 18)),
    helixTether: track(buildHelixTetherGeo(1.0, 0.42, 24)),
    unitSphere: track(new THREE.SphereGeometry(1, 18, 14)),
    unitDome: track(new THREE.SphereGeometry(1, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.5)),
    unitTorus: track(new THREE.TorusGeometry(1, 0.08, 8, 36)),
    thinTorus: track(new THREE.TorusGeometry(1, 0.045, 8, 36)),
    thickTorus: track(new THREE.TorusGeometry(1, 0.135, 10, 36)),
    unitRingDisc: track(new THREE.RingGeometry(0.46, 1.0, 36)),
    beamCylZ: track(beamCylZ),
    prismCylZ: track(prismCylZ),
    unitCylY: track(unitCylY),
    hexBeaconY: track(hexBeaconY),
    lanceConeZ: track(lanceConeZ),
    octaShard: track(new THREE.OctahedronGeometry(0.32, 0)),
    windSpiral: track(buildSpiralWindRibbonGeo(1.65, 4.4, 1.75, 32)),
    fourPointStar: track(buildFourPointStarGeo(1.35, 0.34, 0.22)),
    tidalWave: track(buildTidalWaveGeo(6.4, 3.1, 2.4, 22)),
    monolithPrism: track(buildMonolithPrismGeo(1.15, 4.8)),
    wingedMoth: track(buildWingedMothGeo(1.55, 0.92)),
    chainStrip: track(buildChainLinkStripGeo(0.24, 28)),
    moonGlyph: track(buildMoonGlyphGeo(32)),
    hexTorus: track(new THREE.TorusGeometry(1, 0.068, 6, 6)),
    hexRingDisc: track(new THREE.RingGeometry(0.76, 1.0, 6)),
    unitDisc: track(new THREE.CircleGeometry(1, 36)),
  };
}

/**
 * Pooled-geometry, WuWa / Anime Dark-Core Shader 3D VFX View.
 * Call `spawnHeavy` for Signature Heavy Attacks, `spawnSkill` for Discoverable Active Skills,
 * `spawnReaction` for Elemental Reactions, and `spawnIntro` for Quick-Swap Intro Skills.
 */
export class ArtVfxView {
  readonly group = new THREE.Group();

  private readonly scene: THREE.Scene | null;
  private readonly geos: SharedGeos;
  private readonly effects: ActiveArtEffect[] = [];

  // Pre-allocated scratch math objects (zero per-frame heap allocations)
  private readonly tmpColor = new THREE.Color();
  private readonly tmpDir = new THREE.Vector3();
  private readonly tmpQuat = new THREE.Quaternion();
  private disposed = false;

  constructor(scene?: THREE.Scene) {
    this.scene = scene ?? null;
    this.group.name = 'ArtVfxView';
    this.group.frustumCulled = false;
    this.geos = createSharedGeos();
    if (this.scene) {
      this.scene.add(this.group);
    }
  }

  /**
   * Spawns a stylized 3D VFX spectacle for a Signature Heavy Weapon Attack
   * (`['hart', kind, x, y, z, dx, dy, dz, color, scale]`).
   */
  spawnHeavy(
    kind: string,
    x: number,
    y: number,
    z: number,
    dx: number,
    dy: number,
    dz: number,
    color: number,
    scale = 1,
  ): void {
    this.spawnInternal('heavy', kind, x, y, z, dx, dy, dz, color, scale);
  }

  /**
   * Spawns a stylized 3D VFX spectacle for a Discoverable Active Skill
   * (`['art', skillKey, x, y, z, dx, dy, dz, color]`).
   */
  spawnSkill(
    skillKey: string,
    x: number,
    y: number,
    z: number,
    dx: number,
    dy: number,
    dz: number,
    color: number,
  ): void {
    this.spawnInternal('skill', skillKey, x, y, z, dx, dy, dz, color, 1);
  }

  /**
   * Spawns an instant WuWa dark-core anime shatter / rune / X-slash VFX for an Elemental Reaction
   * (e.g., `'shatter'`, `'melt'`, `'overload'`, `'superconduct'`, `'vaporize'`, `'swirl'`, `'havoc_rift'`).
   */
  spawnReaction(kind: string, x: number, y: number, z: number, color: number): void {
    if (this.disposed) return;
    this.evictIfFull();

    const cleanKind = (kind || 'shatter').trim().toLowerCase();
    const px = Number.isFinite(x) ? x : 0;
    const py = Number.isFinite(y) ? y : 0;
    const pz = Number.isFinite(z) ? z : 0;
    const [cr, cg, cb] = this.extractRgb(color);

    const root = new THREE.Group();
    root.name = `reaction:${cleanKind}`;
    root.userData = { kind: cleanKind, category: 'reaction', source: 'reaction' satisfies ArtSource };
    root.position.set(px, py, pz);

    const mats: THREE.Material[] = [];
    const { dur, tick } = this.buildReactionEffect(root, mats, cleanKind, cr, cg, cb);

    this.finalizeEffect(root, mats, cleanKind, 'reaction', 'reaction', dur, tick);
  }

  /**
   * Spawns a stylized WuWa Quick-Swap Intro Skill entrance VFX oriented along `(dx, dy, dz)`
   * (e.g., `'slash'`, `'plunge'`, `'blink'`, `'burst'`, `'beam'`, `'vortex'`).
   */
  spawnIntro(
    style: string,
    x: number,
    y: number,
    z: number,
    dx: number,
    dy: number,
    dz: number,
    color: number,
  ): void {
    if (this.disposed) return;
    this.evictIfFull();

    const cleanStyle = (style || 'slash').trim().toLowerCase();
    const px = Number.isFinite(x) ? x : 0;
    const py = Number.isFinite(y) ? y : 0;
    const pz = Number.isFinite(z) ? z : 0;
    const dir = this.normalizeDir(dx, dy, dz);
    const yaw = this.yawFromDir(dir.x, dir.z);
    const [cr, cg, cb] = this.extractRgb(color);

    const root = new THREE.Group();
    root.name = `intro:${cleanStyle}`;
    root.userData = { kind: cleanStyle, category: 'intro', source: 'intro' satisfies ArtSource };
    root.position.set(px, py, pz);

    const mats: THREE.Material[] = [];
    const { dur, tick } = this.buildIntroEffect(root, mats, cleanStyle, dir, yaw, cr, cg, cb);

    this.finalizeEffect(root, mats, cleanStyle, 'intro', 'intro', dur, tick);
  }

  /** Advances all active 3D VFX animations by `dt` seconds, updates shader uniforms, and disposes expired effects. */
  update(dt: number): void {
    if (this.disposed) return;
    const step = Number.isFinite(dt) && dt > 0 ? dt : 0;

    for (let i = this.effects.length - 1; i >= 0; i--) {
      const fx = this.effects[i];
      fx.age += step;
      if (fx.age >= fx.dur) {
        this.destroyEffectAt(i);
        continue;
      }
      const u = clamp(fx.age / fx.dur, 0, 1);
      this.syncShaderUniforms(fx.materials, fx.age, u);
      fx.update(fx.age, step, u);
    }
  }

  /** Immediately removes and disposes all active 3D VFX instances (keeps view usable for new spawns). */
  clear(): void {
    for (let i = this.effects.length - 1; i >= 0; i--) {
      this.destroyEffectAt(i);
    }
  }

  /** Returns the count of currently active 3D VFX spectacles. */
  activeCount(): number {
    return this.effects.length;
  }

  /** Disposes all active effects and shared GPU geometries, and detaches from scene if attached. */
  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.clear();
    this.group.visible = false;
    if (this.scene) {
      this.scene.remove(this.group);
    }
    for (let i = 0; i < this.geos.all.length; i++) {
      this.geos.all[i].dispose();
    }
    this.geos.all.length = 0;
  }

  // ============================================================================
  // Internal Spawn, Uniform Sync & Material Helpers
  // ============================================================================

  private evictIfFull(): void {
    if (this.effects.length < MAX_ACTIVE_EFFECTS) return;
    let oldestIdx = 0;
    let oldestAge = -1;
    for (let i = 0; i < this.effects.length; i++) {
      if (this.effects[i].age > oldestAge) {
        oldestAge = this.effects[i].age;
        oldestIdx = i;
      }
    }
    this.destroyEffectAt(oldestIdx);
  }

  private syncShaderUniforms(mats: THREE.Material[], age: number, u: number): void {
    for (let i = 0; i < mats.length; i++) {
      const m = mats[i];
      if (m instanceof THREE.ShaderMaterial) {
        if (m.uniforms.uTime) m.uniforms.uTime.value = age;
        if (m.uniforms.uProgress) m.uniforms.uProgress.value = u;
      }
    }
  }

  private finalizeEffect(
    root: THREE.Group,
    mats: THREE.Material[],
    kind: string,
    category: ArtCategory | 'reaction' | 'intro',
    source: ArtSource,
    dur: number,
    tick: (age: number, dt: number, u: number) => void,
  ): void {
    root.traverse((obj) => {
      obj.frustumCulled = false;
    });
    this.syncShaderUniforms(mats, 0, 0);
    tick(0, 0, 0);

    this.group.add(root);
    this.effects.push({
      kind,
      category,
      source,
      age: 0,
      dur,
      root,
      materials: mats,
      update: tick,
    });
  }

  private destroyEffectAt(index: number): void {
    const fx = this.effects[index];
    this.group.remove(fx.root);
    for (let i = 0; i < fx.materials.length; i++) {
      fx.materials[i].dispose();
    }
    fx.materials.length = 0;
    const last = this.effects.length - 1;
    if (index !== last) {
      this.effects[index] = this.effects[last];
    }
    this.effects.pop();
  }

  private extractRgb(colorHex: number): readonly [number, number, number] {
    this.tmpColor.setHex(Number.isFinite(colorHex) ? colorHex : 0x66ccff);
    const peak = Math.max(this.tmpColor.r, this.tmpColor.g, this.tmpColor.b);
    if (peak < 0.2) {
      return [0.42, 0.72, 1.0] as const;
    }
    const norm = 1.0 / peak;
    return [
      clamp(this.tmpColor.r * norm, 0.12, 1.0),
      clamp(this.tmpColor.g * norm, 0.12, 1.0),
      clamp(this.tmpColor.b * norm, 0.12, 1.0),
    ] as const;
  }

  private normalizeDir(dx: number, dy: number, dz: number): THREE.Vector3 {
    const vx = Number.isFinite(dx) ? dx : 0;
    const vy = Number.isFinite(dy) ? dy : 0;
    const vz = Number.isFinite(dz) ? dz : 0;
    const len = Math.hypot(vx, vy, vz);
    if (len < 1e-4) {
      return this.tmpDir.set(0, 0, -1);
    }
    return this.tmpDir.set(vx / len, vy / len, vz / len);
  }

  private yawFromDir(dx: number, dz: number): number {
    const hLen = Math.hypot(dx, dz);
    return hLen > 1e-4 ? Math.atan2(-dx, -dz) : 0;
  }

  private setQuatFromNegZ(target: THREE.Quaternion, dir: THREE.Vector3): void {
    const dot = FWD_NEG_Z.dot(dir);
    if (dot < -0.9999) {
      target.setFromAxisAngle(X_AXIS, Math.PI);
    } else {
      target.setFromUnitVectors(FWD_NEG_Z, dir);
    }
  }

  private rgb(r: number, g: number, b: number): THREE.Color {
    return new THREE.Color(clamp(r, 0, 1), clamp(g, 0, 1), clamp(b, 0, 1));
  }

  private darkCore(r: number, g: number, b: number, strength = 0.08): THREE.Color {
    return new THREE.Color(
      0.02 + clamp(r, 0, 1) * strength,
      0.015 + clamp(g, 0, 1) * strength * 0.85,
      0.045 + clamp(b, 0, 1) * strength * 1.15,
    );
  }

  private darkBody(r: number, g: number, b: number, lift = 0.24): THREE.Color {
    return new THREE.Color(
      0.04 + clamp(r, 0, 1) * lift,
      0.04 + clamp(g, 0, 1) * lift,
      0.06 + clamp(b, 0, 1) * lift * 1.1,
    );
  }

  private trackSlash(
    mats: THREE.Material[],
    edge: THREE.ColorRepresentation,
    core?: THREE.ColorRepresentation,
    opts?: { wrap?: boolean; opacity?: number },
  ): THREE.ShaderMaterial {
    const m = makeDarkCoreSlashMat(edge, core, opts);
    mats.push(m);
    return m;
  }

  private trackRune(
    mats: THREE.Material[],
    ring: THREE.ColorRepresentation,
    core?: THREE.ColorRepresentation,
    opts?: { style?: number; opacity?: number },
  ): THREE.ShaderMaterial {
    const m = makeRuneFieldMat(ring, core, opts);
    mats.push(m);
    return m;
  }

  private trackCrystal(
    mats: THREE.Material[],
    base: THREE.ColorRepresentation,
    rim: THREE.ColorRepresentation,
    opts?: { opacity?: number; doubleSide?: boolean },
  ): THREE.ShaderMaterial {
    const m = makeCrystalShardMat(base, rim, opts);
    mats.push(m);
    return m;
  }

  private trackBeam(
    mats: THREE.Material[],
    core: THREE.ColorRepresentation,
    outer?: THREE.ColorRepresentation,
    opts?: { additive?: boolean; shellMode?: boolean; opacity?: number },
  ): THREE.ShaderMaterial {
    const m = makeBeamPlasmaMat(core, outer, opts);
    mats.push(m);
    return m;
  }

  private setOpacity(mat: THREE.ShaderMaterial, opacity: number): void {
    mat.uniforms.uOpacity.value = clamp(opacity, 0, 1);
  }

  private spawnInternal(
    source: 'heavy' | 'skill',
    rawKey: string,
    x: number,
    y: number,
    z: number,
    dx: number,
    dy: number,
    dz: number,
    color: number,
    scale: number,
  ): void {
    if (this.disposed) return;
    this.evictIfFull();

    const kind = rawKey.trim().toLowerCase() || 'fallback';
    const category = resolveArtCategory(kind);
    const sc = Number.isFinite(scale) && scale > 0 ? scale : 1;
    const px = Number.isFinite(x) ? x : 0;
    const py = Number.isFinite(y) ? y : 0;
    const pz = Number.isFinite(z) ? z : 0;
    const rawDirLen = Math.hypot(
      Number.isFinite(dx) ? dx : 0,
      Number.isFinite(dy) ? dy : 0,
      Number.isFinite(dz) ? dz : 0,
    );
    const dir = this.normalizeDir(dx, dy, dz);
    const dirX = dir.x;
    const dirY = dir.y;
    const dirZ = dir.z;
    const yaw = this.yawFromDir(dirX, dirZ);
    const [cr, cg, cb] = this.extractRgb(color);

    const root = new THREE.Group();
    root.name = `art:${kind}`;
    root.userData = { kind, category, source };
    root.position.set(px, py, pz);

    const mats: THREE.Material[] = [];
    let dur = 1.0;
    let tick: (age: number, dt: number, u: number) => void;

    switch (category) {
      case 'sheath':
        ({ dur, tick } = this.buildSheathEffect(root, mats, kind, yaw, sc, cr, cg, cb));
        break;
      case 'scythe':
        ({ dur, tick } = this.buildScytheEffect(root, mats, kind, dirX, dirY, dirZ, yaw, sc, cr, cg, cb));
        break;
      case 'rail':
        ({ dur, tick } = this.buildPrismRailEffect(root, mats, dir, sc, cr, cg, cb));
        break;
      case 'tempest':
        ({ dur, tick } = this.buildTempestSpearEffect(root, mats, sc, cr, cg, cb));
        break;
      case 'constellation':
        ({ dur, tick } = this.buildConstellationEffect(root, mats, kind, sc, cr, cg, cb));
        break;
      case 'sunder':
        ({ dur, tick } = this.buildCrescentSunderEffect(root, mats, yaw, sc, cr, cg, cb));
        break;
      case 'eruption':
        ({ dur, tick } = this.buildEruptionEffect(root, mats, kind, yaw, sc, cr, cg, cb));
        break;
      case 'whirl':
        ({ dur, tick } = this.buildSolarWhirlEffect(root, mats, sc, cr, cg, cb));
        break;
      case 'joust':
        ({ dur, tick } = this.buildMeteorJoustEffect(root, mats, dir, sc, cr, cg, cb));
        break;
      case 'aegis':
        ({ dur, tick } = this.buildSolarAegisEffect(root, mats, sc, cr, cg, cb));
        break;
      case 'well':
        ({ dur, tick } = this.buildGravityWellEffect(root, mats, kind, sc, cr, cg, cb));
        break;
      case 'spore_nova':
        ({ dur, tick } = this.buildSporeNovaEffect(root, mats, sc, cr, cg, cb));
        break;
      case 'mirage':
        ({ dur, tick } = this.buildPrismMirageEffect(root, mats, yaw, sc, cr, cg, cb));
        break;
      case 'sand':
        ({ dur, tick } = this.buildSandStepEffect(root, mats, sc, cr, cg, cb));
        break;
      case 'tether':
        ({ dur, tick } = this.buildTetherLanceEffect(root, mats, kind, dir, sc, cr, cg, cb));
        break;
      case 'tailwind':
        ({ dur, tick } = this.buildTailwindEffect(root, mats, yaw, sc, cr, cg, cb));
        break;
      case 'bloom':
        ({ dur, tick } = this.buildBloomRingEffect(root, mats, sc, cr, cg, cb));
        break;
      case 'cinder':
        ({ dur, tick } = this.buildCinderClusterEffect(root, mats, yaw, sc, cr, cg, cb));
        break;
      case 'beacon':
        ({ dur, tick } = this.buildPackExecuteEffect(root, mats, yaw, sc, cr, cg, cb));
        break;
      case 'gale_vault':
        ({ dur, tick } = this.buildGaleVaultEffect(root, mats, yaw, sc, cr, cg, cb));
        break;
      case 'stone_bulwark':
        ({ dur, tick } = this.buildStoneBulwarkEffect(root, mats, yaw, sc, cr, cg, cb));
        break;
      case 'ember_brand':
        ({ dur, tick } = this.buildEmberBrandEffect(root, mats, sc, cr, cg, cb));
        break;
      case 'briar_whip':
        ({ dur, tick } = this.buildBriarWhipEffect(root, mats, dir, sc, cr, cg, cb));
        break;
      case 'frost_ring':
        ({ dur, tick } = this.buildFrostRingEffect(root, mats, sc, cr, cg, cb));
        break;
      case 'quicksand_sink':
        ({ dur, tick } = this.buildQuicksandSinkEffect(root, mats, sc, cr, cg, cb));
        break;
      case 'tidal_surge':
        ({ dur, tick } = this.buildTidalSurgeEffect(root, mats, yaw, sc, cr, cg, cb));
        break;
      case 'bog_miasma':
        ({ dur, tick } = this.buildBogMiasmaEffect(root, mats, sc, cr, cg, cb));
        break;
      case 'iron_meteor':
        ({ dur, tick } = this.buildIronMeteorEffect(root, mats, sc, cr, cg, cb));
        break;
      case 'shadow_swap':
        ({ dur, tick } = this.buildShadowSwapEffect(root, mats, dir, rawDirLen, yaw, sc, cr, cg, cb));
        break;
      case 'gloom_chains':
        ({ dur, tick } = this.buildGloomChainsEffect(root, mats, sc, cr, cg, cb));
        break;
      case 'moth_swarm':
        ({ dur, tick } = this.buildMothSwarmEffect(root, mats, yaw, sc, cr, cg, cb));
        break;
      case 'prism_beam':
        ({ dur, tick } = this.buildPrismBeamEffect(root, mats, dir, sc, cr, cg, cb));
        break;
      case 'sky_breaker':
        ({ dur, tick } = this.buildSkyBreakerEffect(root, mats, sc, cr, cg, cb));
        break;
      case 'star_chorus':
        ({ dur, tick } = this.buildStarChorusEffect(root, mats, sc, cr, cg, cb));
        break;
      case 'eclipse_domain':
        ({ dur, tick } = this.buildEclipseDomainEffect(root, mats, sc, cr, cg, cb));
        break;
      case 'glacial_lance':
        ({ dur, tick } = this.buildGlacialLanceEffect(root, mats, dir, rawDirLen, sc, cr, cg, cb));
        break;
      case 'aurora_shroud':
        ({ dur, tick } = this.buildAuroraShroudEffect(root, mats, sc, cr, cg, cb));
        break;
      case 'volcanic_spire':
        ({ dur, tick } = this.buildVolcanicSpireEffect(root, mats, yaw, sc, cr, cg, cb));
        break;
      case 'thunder_step':
        ({ dur, tick } = this.buildThunderStepEffect(root, mats, dir, rawDirLen, sc, cr, cg, cb));
        break;
      case 'gravity_well':
        ({ dur, tick } = this.buildGravityWellVortexEffect(root, mats, sc, cr, cg, cb));
        break;
      case 'crimson_blossom':
        ({ dur, tick } = this.buildCrimsonBlossomEffect(root, mats, sc, cr, cg, cb));
        break;
      case 'jade_tempest':
        ({ dur, tick } = this.buildJadeTempestEffect(root, mats, yaw, sc, cr, cg, cb));
        break;
      case 'mirror_aegis':
        ({ dur, tick } = this.buildMirrorAegisEffect(root, mats, sc, cr, cg, cb));
        break;
      case 'solar_pillar':
        ({ dur, tick } = this.buildSolarPillarEffect(root, mats, sc, cr, cg, cb));
        break;
      case 'void_rift_cut':
        ({ dur, tick } = this.buildVoidRiftCutEffect(root, mats, yaw, sc, cr, cg, cb));
        break;
      case 'comet_barrage':
        ({ dur, tick } = this.buildCometBarrageEffect(root, mats, yaw, sc, cr, cg, cb));
        break;
      case 'abyssal_crown':
        ({ dur, tick } = this.buildAbyssalCrownEffect(root, mats, sc, cr, cg, cb));
        break;
      default:
        ({ dur, tick } = this.buildFallbackEffect(root, mats, yaw, sc, cr, cg, cb));
        break;
    }

    this.finalizeEffect(root, mats, kind, category, source, dur, tick);
  }

  // ============================================================================
  // 1. Dimension Sheath / Lunar Rift / Ember Draw — Dark-Core Anime Ink Slashes
  // ============================================================================
  private buildSheathEffect(
    root: THREE.Group,
    mats: THREE.Material[],
    kind: string,
    yaw: number,
    sc: number,
    cr: number,
    cg: number,
    cb: number,
  ): { dur: number; tick: (age: number, dt: number, u: number) => void } {
    const dur = 0.88;
    const detonateAt = 0.35;
    root.rotation.y = yaw;

    const isEmber = kind === 'ember_draw';
    const isLunar = kind === 'lunar_rift';
    const edge = isEmber
      ? this.rgb(lerp(cr, 1.0, 0.55), lerp(cg, 0.42, 0.55), lerp(cb, 0.14, 0.55))
      : isLunar
        ? this.rgb(lerp(cr, 0.78, 0.45), lerp(cg, 0.36, 0.45), lerp(cb, 1.0, 0.45))
        : this.rgb(cr, cg, cb);
    const inkCore = this.darkCore(edge.r, edge.g, edge.b, 0.06);

    const slashMat = this.trackSlash(mats, edge, inkCore);
    const coreMat = this.trackSlash(mats, this.rgb(lerp(edge.r, 1, 0.45), lerp(edge.g, 1, 0.45), lerp(edge.b, 1, 0.45)), inkCore);
    const glintMat = this.trackSlash(mats, edge, inkCore);
    const ringMat = this.trackSlash(mats, edge, inkCore, { wrap: true });

    const slashes: THREE.Group[] = [];
    const slashDefs: ReadonlyArray<readonly [number, number, number, number, number, number]> = [
      [0, 1.25, -2.4, 0.2, -0.28, 0.62],
      [0, 1.45, -5.2, -0.16, 0.3, -0.58],
      [0, 1.32, -8.2, 0.14, -0.12, 0.18],
    ];
    for (let i = 0; i < 3; i++) {
      const [ox, oy, oz, rx, ry, rz] = slashDefs[i];
      const sg = new THREE.Group();
      sg.name = `sheathSlash${i}`;
      sg.position.set(ox * sc, oy * sc, oz * sc);
      sg.rotation.set(rx, ry, rz);
      const outer = new THREE.Mesh(this.geos.slashOuter, slashMat);
      const core = new THREE.Mesh(this.geos.slashCore, coreMat);
      core.position.z = 0.03;
      sg.add(outer, core);
      root.add(sg);
      slashes.push(sg);
    }

    const glint = new THREE.Mesh(this.geos.glintStar, glintMat);
    glint.name = 'sheathGlintStar';
    glint.position.set(0, 1.45 * sc, -5.2 * sc);
    root.add(glint);

    const ringA = new THREE.Mesh(this.geos.unitTorus, ringMat);
    const ringB = new THREE.Mesh(this.geos.thinTorus, ringMat);
    ringA.position.set(0, 1.35 * sc, -5.2 * sc);
    ringB.position.set(0, 1.35 * sc, -5.2 * sc);
    ringA.rotation.set(Math.PI * 0.5 + 0.5, 0.25, 0);
    ringB.rotation.set(Math.PI * 0.5 - 0.5, -0.25, 0);
    ringA.visible = false;
    ringB.visible = false;
    root.add(ringA, ringB);

    return {
      dur,
      tick: (age) => {
        if (age < detonateAt) {
          const p = clamp(age / detonateAt, 0, 1);
          const snap = 1 - Math.exp(-p * 16);
          slashMat.uniforms.uProgress.value = p * 0.15;
          coreMat.uniforms.uProgress.value = p * 0.15;
          slashMat.uniforms.uFlash.value = p * 0.25;
          coreMat.uniforms.uFlash.value = p * 0.3;
          this.setOpacity(slashMat, 0.96);
          this.setOpacity(coreMat, 0.95);

          for (let i = 0; i < slashes.length; i++) {
            const sg = slashes[i];
            const jitter = Math.sin(age * 64 + i * 2.2) * 0.04 * p;
            sg.scale.set(sc * lerp(0.18, 1.05, snap), sc * (0.28 + 0.22 * p), sc);
            sg.position.y = (slashDefs[i][1] + jitter) * sc;
          }

          glint.visible = true;
          glint.rotation.z = age * 4.2;
          glint.rotation.y = age * 2.4;
          glint.scale.setScalar(sc * lerp(0.35, 1.45, Math.pow(p, 0.65)) * (1 + Math.sin(age * 45) * 0.12));
          glintMat.uniforms.uProgress.value = 0.05;
          this.setOpacity(glintMat, 0.95);
          ringA.visible = false;
          ringB.visible = false;
        } else {
          const p = clamp((age - detonateAt) / (dur - detonateAt), 0, 1);
          const ease = 1 - Math.exp(-p * 7.4);
          const flash = p < 0.18 ? 1.0 : Math.exp(-(p - 0.18) * 5.2);
          const fade = Math.pow(1 - p, 1.65);

          slashMat.uniforms.uProgress.value = lerp(0.12, 1.0, p);
          coreMat.uniforms.uProgress.value = lerp(0.1, 1.0, p);
          slashMat.uniforms.uFlash.value = flash;
          coreMat.uniforms.uFlash.value = flash;
          this.setOpacity(slashMat, fade);
          this.setOpacity(coreMat, Math.pow(1 - p, 2.0));

          const widenY = p < 0.22 ? lerp(0.55, 2.9, p / 0.22) : lerp(2.9, 0.08, (p - 0.22) / 0.78);
          for (let i = 0; i < slashes.length; i++) {
            slashes[i].scale.set(sc * (1.05 + ease * 0.55), sc * widenY, sc);
          }

          glint.scale.setScalar(sc * lerp(2.3, 0.2, ease));
          glint.rotation.z += 0.18;
          glintMat.uniforms.uFlash.value = flash;
          glintMat.uniforms.uProgress.value = p;
          this.setOpacity(glintMat, Math.pow(1 - p, 2.2));

          ringA.visible = true;
          ringB.visible = true;
          const rs = sc * lerp(0.6, 5.4, ease);
          ringA.scale.setScalar(rs);
          ringB.scale.setScalar(rs * 0.86);
          ringA.rotation.z = p * 3.2;
          ringB.rotation.z = -p * 3.8;
          ringMat.uniforms.uFlash.value = flash;
          ringMat.uniforms.uProgress.value = p;
          this.setOpacity(ringMat, fade * 0.94);
        }
      },
    };
  }

  // ============================================================================
  // 2. Reaper Scythe Vortex / Soul Guillotine / Shrapnel Spiral
  // ============================================================================
  private buildScytheEffect(
    root: THREE.Group,
    mats: THREE.Material[],
    kind: string,
    dx: number,
    dy: number,
    dz: number,
    yaw: number,
    sc: number,
    cr: number,
    cg: number,
    cb: number,
  ): { dur: number; tick: (age: number, dt: number, u: number) => void } {
    const dur = 1.15;
    const isGuillotine = kind === 'soul_guillotine';
    const isShrapnel = kind === 'shrapnel_spiral';

    const edge = this.rgb(cr, cg, cb);
    const core = this.darkCore(cr, cg, cb, 0.07);
    const bladeMat = this.trackSlash(mats, edge, core);
    const coreMat = this.trackSlash(mats, this.rgb(lerp(cr, 1, 0.35), lerp(cg, 1, 0.35), lerp(cb, 1, 0.35)), core);
    const spiralMat = this.trackSlash(mats, edge, core);
    const shardMat = this.trackCrystal(mats, this.darkBody(cr, cg, cb, 0.2), edge);
    const ringMat = this.trackSlash(mats, edge, core, { wrap: true });

    const carrier = new THREE.Group();
    carrier.name = 'scytheCarrier';
    carrier.position.set(0, 1.35 * sc, 0);
    root.add(carrier);

    const rotor = new THREE.Group();
    rotor.name = 'scytheRotor';
    rotor.rotation.set(isGuillotine ? 0.22 : 0.14, yaw, isGuillotine ? 0.16 : 0.08);
    for (let k = 0; k < 2; k++) {
      const bladeWrap = new THREE.Group();
      bladeWrap.rotation.y = k * Math.PI;
      const outer = new THREE.Mesh(this.geos.crescentOuter, bladeMat);
      const inner = new THREE.Mesh(this.geos.crescentCore, coreMat);
      inner.position.y = 0.03;
      bladeWrap.add(outer, inner);
      rotor.add(bladeWrap);
    }

    const spiral = new THREE.Mesh(this.geos.spiralHalo, spiralMat);
    spiral.name = 'scytheSpiralHalo';
    const innerRing = new THREE.Mesh(this.geos.thinTorus, ringMat);
    innerRing.rotation.x = Math.PI * 0.5;
    innerRing.scale.setScalar(1.35);
    rotor.add(spiral, innerRing);
    carrier.add(rotor);

    const shards: THREE.Mesh[] = [];
    const shardCount = isShrapnel ? 8 : 6;
    for (let k = 0; k < shardCount; k++) {
      const sh = new THREE.Mesh(this.geos.octaShard, shardMat);
      sh.scale.set(0.75, 1.7, 0.75);
      carrier.add(sh);
      shards.push(sh);
    }

    const flareRing = new THREE.Mesh(this.geos.unitTorus, ringMat);
    flareRing.rotation.x = Math.PI * 0.5;
    flareRing.visible = false;
    carrier.add(flareRing);

    const travelDist = (isGuillotine ? 7.5 : 10.5) * sc;

    return {
      dur,
      tick: (age, dt, u) => {
        const distK = u < 0.52
          ? Math.sin((u / 0.52) * Math.PI * 0.5)
          : Math.cos(((u - 0.52) / 0.48) * Math.PI * 0.5);
        const dist = distK * travelDist;
        carrier.position.set(dx * dist, 1.35 * sc + dy * dist * 0.5, dz * dist);

        rotor.rotation.y += dt * (isGuillotine ? 20.0 : 25.0);
        spiral.rotation.y -= dt * 11.0;

        const flareAmt = smoothstep(0.42, 0.56, u) * (1 - smoothstep(0.62, 0.92, u));
        const inFade = smoothstep(0, 0.08, u);
        const outFade = 1 - smoothstep(0.76, 1.0, u);
        const alpha = inFade * outFade;

        const rotorScale = sc * (0.95 + 0.55 * flareAmt) * (0.85 + 0.25 * Math.sin(u * Math.PI));
        rotor.scale.setScalar(rotorScale);

        bladeMat.uniforms.uFlash.value = flareAmt * 0.75;
        coreMat.uniforms.uFlash.value = flareAmt * 0.85;
        this.setOpacity(bladeMat, alpha * 0.96);
        this.setOpacity(coreMat, alpha);
        this.setOpacity(spiralMat, alpha * 0.84);
        this.setOpacity(shardMat, alpha);

        const shardRad = sc * lerp(1.65, 3.65, flareAmt);
        for (let k = 0; k < shards.length; k++) {
          const ang = age * 9.5 + (k / shards.length) * Math.PI * 2;
          const sh = shards[k];
          sh.position.set(Math.cos(ang) * shardRad, Math.sin(age * 7 + k) * 0.45 * sc, Math.sin(ang) * shardRad);
          sh.rotation.set(age * 8 + k, -ang, age * 6);
        }

        if (flareAmt > 0.02) {
          flareRing.visible = true;
          flareRing.scale.setScalar(sc * lerp(1.2, 4.8, smoothstep(0.45, 0.85, u)));
          this.setOpacity(ringMat, flareAmt * 0.95);
        } else {
          flareRing.visible = false;
          this.setOpacity(ringMat, alpha * 0.78);
        }
      },
    };
  }

  // ============================================================================
  // 3A. Prism Rail-Beam (`prism_rail`, `pierce_shot`) — Scrolling Helical Plasma Lance
  // ============================================================================
  private buildPrismRailEffect(
    root: THREE.Group,
    mats: THREE.Material[],
    dir: THREE.Vector3,
    sc: number,
    cr: number,
    cg: number,
    cb: number,
  ): { dur: number; tick: (age: number, dt: number, u: number) => void } {
    const dur = 0.95;
    const beamLen = 20 * sc;

    this.setQuatFromNegZ(this.tmpQuat, dir);
    root.quaternion.copy(this.tmpQuat);

    const edge = this.rgb(cr, cg, cb);
    const coreMat = this.trackBeam(mats, this.rgb(0.85, 0.96, 1.0), edge, { additive: true });
    const sheathMat = this.trackBeam(mats, edge, this.darkBody(cr, cg, cb, 0.35));
    const ringMat = this.trackSlash(mats, edge, this.darkCore(cr, cg, cb), { wrap: true });
    const sideMatL = this.trackBeam(mats, this.rgb(0.25, 0.88, 1.0), this.rgb(0.08, 0.3, 0.55));
    const sideMatR = this.trackBeam(mats, this.rgb(0.96, 0.32, 0.92), this.rgb(0.35, 0.08, 0.45));
    const glintMat = this.trackSlash(mats, edge, this.darkCore(cr, cg, cb));

    const coreBeam = new THREE.Mesh(this.geos.beamCylZ, coreMat);
    coreBeam.name = 'railCoreBeam';
    const sheathBeam = new THREE.Mesh(this.geos.prismCylZ, sheathMat);
    sheathBeam.name = 'railPrismSheath';
    root.add(coreBeam, sheathBeam);

    const shockRings: THREE.Mesh[] = [];
    const ringDists = [2.4, 6.8, 11.8, 16.8];
    for (let i = 0; i < 4; i++) {
      const r = new THREE.Mesh(this.geos.unitTorus, ringMat);
      r.name = `railShockRing${i}`;
      r.position.set(0, 0, -ringDists[i] * sc);
      root.add(r);
      shockRings.push(r);
    }

    const sideL = new THREE.Mesh(this.geos.beamCylZ, sideMatL);
    sideL.name = 'railRefractBeamL';
    sideL.position.set(0, 0, -1.6 * sc);
    sideL.rotation.set(0.06, 0.24, 0);

    const sideR = new THREE.Mesh(this.geos.beamCylZ, sideMatR);
    sideR.name = 'railRefractBeamR';
    sideR.position.set(0, 0, -1.6 * sc);
    sideR.rotation.set(-0.06, -0.24, 0);
    root.add(sideL, sideR);

    const muzzleStar = new THREE.Mesh(this.geos.glintStar, glintMat);
    muzzleStar.position.set(0, 0, -0.4 * sc);
    root.add(muzzleStar);

    return {
      dur,
      tick: (age, dt, u) => {
        const punch = 1 - Math.exp(-u * 18);
        const fade = u < 0.14 ? 1 : Math.pow(1 - (u - 0.14) / 0.86, 1.75);

        const coreRad = sc * lerp(0.24, 0.06, smoothstep(0.18, 1.0, u)) * (0.92 + 0.08 * Math.sin(age * 48));
        const sheathRad = sc * lerp(0.88, 0.22, smoothstep(0.22, 1.0, u));
        coreBeam.scale.set(coreRad, coreRad, beamLen * punch);
        sheathBeam.scale.set(sheathRad, sheathRad, beamLen * punch);
        sheathBeam.rotation.z += dt * 7.5;

        const sideLen = beamLen * 0.72 * smoothstep(0.04, 0.24, u);
        const sideRad = sc * lerp(0.22, 0.04, smoothstep(0.2, 1.0, u));
        sideL.scale.set(sideRad, sideRad, Math.max(0.01, sideLen));
        sideR.scale.set(sideRad, sideRad, Math.max(0.01, sideLen));

        this.setOpacity(coreMat, fade * 0.9);
        this.setOpacity(sheathMat, fade * 0.92);
        this.setOpacity(sideMatL, fade * 0.86);
        this.setOpacity(sideMatR, fade * 0.86);
        this.setOpacity(ringMat, fade * 0.92);
        this.setOpacity(glintMat, Math.pow(1 - u, 1.9));
        muzzleStar.rotation.z += dt * 9.0;
        muzzleStar.scale.setScalar(sc * lerp(1.6, 0.25, u));

        for (let i = 0; i < shockRings.length; i++) {
          const delay = i * 0.055;
          const ru = clamp((u - delay) / (1 - delay), 0, 1);
          const rease = 1 - Math.exp(-ru * 8.5);
          const sr = shockRings[i];
          sr.visible = ru > 0;
          sr.scale.setScalar(sc * lerp(0.35, 3.1 + i * 0.25, rease));
          sr.rotation.z = age * (i % 2 === 0 ? 5.0 : -5.0);
        }
      },
    };
  }

  // ============================================================================
  // 3B. Tempest Rail-Spear (`tempest_spear`) — Dark-Cored Lightning Lance + Rune Impact
  // ============================================================================
  private buildTempestSpearEffect(
    root: THREE.Group,
    mats: THREE.Material[],
    sc: number,
    cr: number,
    cg: number,
    cb: number,
  ): { dur: number; tick: (age: number, dt: number, u: number) => void } {
    const dur = 1.05;
    const skyH = 24 * sc;

    const stormEdge = this.rgb(lerp(cr, 0.35, 0.5), lerp(cg, 0.82, 0.5), lerp(cb, 1.0, 0.5));
    const coreMat = this.trackBeam(mats, stormEdge, this.darkBody(0.15, 0.35, 0.75, 0.3));
    const boltMat = this.trackBeam(mats, this.rgb(0.65, 0.95, 1.0), stormEdge, { additive: true });
    const ringMat = this.trackSlash(mats, stormEdge, this.darkCore(0.2, 0.6, 1.0), { wrap: true });
    const runeMat = this.trackRune(mats, stormEdge, this.darkCore(0.1, 0.35, 0.75), { style: 2 });

    const spearCore = new THREE.Mesh(this.geos.unitCylY, coreMat);
    spearCore.name = 'tempestSkySpear';
    root.add(spearCore);

    const boltA = new THREE.Mesh(this.geos.lightningBolt, boltMat);
    const boltB = new THREE.Mesh(this.geos.lightningBolt, boltMat);
    boltB.rotation.y = Math.PI;
    root.add(boltA, boltB);

    const impactStar = new THREE.Mesh(this.geos.glintStar, this.trackSlash(mats, stormEdge, this.darkCore(0.15, 0.5, 1.0)));
    impactStar.position.y = 0.6 * sc;
    root.add(impactStar);

    const groundRune = new THREE.Mesh(this.geos.unitDisc, runeMat);
    groundRune.rotation.x = -Math.PI * 0.5;
    groundRune.position.y = 0.1 * sc;
    root.add(groundRune);

    const stormRings: THREE.Mesh[] = [];
    for (let i = 0; i < 3; i++) {
      const r = new THREE.Mesh(i === 1 ? this.geos.thickTorus : this.geos.unitTorus, ringMat);
      r.name = `tempestStormRing${i}`;
      r.rotation.set(Math.PI * 0.5 + (i - 1) * 0.14, i * 0.5, 0);
      r.position.y = (0.16 + i * 0.35) * sc;
      root.add(r);
      stormRings.push(r);
    }

    return {
      dur,
      tick: (age, dt, u) => {
        const plunge = smoothstep(0, 0.16, u);
        const impactU = clamp((u - 0.12) / 0.88, 0, 1);
        const flicker = 0.78 + 0.22 * Math.abs(Math.sin(age * 68));
        const fade = Math.pow(1 - impactU, 1.55);

        const shaftRad = sc * lerp(0.58, 0.12, impactU) * (0.9 + 0.18 * flicker);
        spearCore.position.y = lerp(skyH * 0.7, 0, plunge);
        spearCore.scale.set(shaftRad, skyH * lerp(0.45, 1.0, plunge), shaftRad);

        boltA.scale.set(sc * 1.4, skyH, sc * 1.4);
        boltB.scale.set(sc * 1.85, skyH, sc * 1.85);
        boltA.rotation.y += dt * 16;
        boltB.rotation.y -= dt * 19;

        this.setOpacity(coreMat, fade * 0.96);
        this.setOpacity(boltMat, fade * 0.88 * flicker);
        this.setOpacity(ringMat, Math.pow(1 - impactU, 1.4) * 0.95);
        this.setOpacity(runeMat, fade * 0.9);
        groundRune.visible = u >= 0.08;
        groundRune.scale.setScalar(sc * lerp(0.8, 5.4, 1 - Math.exp(-impactU * 7.0)));

        impactStar.visible = u >= 0.1;
        impactStar.scale.setScalar(sc * lerp(2.2, 0.3, impactU) * flicker);
        impactStar.rotation.y += dt * 12;

        for (let i = 0; i < stormRings.length; i++) {
          const r = stormRings[i];
          const ru = clamp((impactU - i * 0.08) / (1 - i * 0.08), 0, 1);
          const rease = 1 - Math.exp(-ru * 7.2);
          r.visible = ru > 0;
          r.scale.setScalar(sc * lerp(0.45, 5.8 + i * 1.1, rease));
          r.rotation.z += dt * (i % 2 === 0 ? 5.5 : -6.2);
        }
      },
    };
  }

  // ============================================================================
  // 4. Constellation Sigil Array (`constellation`, `arrow_rain`, `comet_barrage`)
  // ============================================================================
  private buildConstellationEffect(
    root: THREE.Group,
    mats: THREE.Material[],
    kind: string,
    sc: number,
    cr: number,
    cg: number,
    cb: number,
  ): { dur: number; tick: (age: number, dt: number, u: number) => void } {
    const dur = 1.45;
    const isComet = kind === 'comet_barrage';
    const isArrows = kind === 'arrow_rain';
    const sigilHeight = 6.5 * sc;

    const astralBlue = this.rgb(lerp(cr, 0.42, 0.45), lerp(cg, 0.72, 0.45), lerp(cb, 1.0, 0.45));
    const goldEdge = this.rgb(1.0, 0.82, 0.34);
    const darkInk = this.darkCore(astralBlue.r, astralBlue.g, astralBlue.b);

    const runeMat = this.trackRune(mats, goldEdge, darkInk, { style: 0 });
    const groundRuneMat = this.trackRune(mats, astralBlue, darkInk, { style: 1 });
    const ringOuterMat = this.trackSlash(mats, astralBlue, darkInk, { wrap: true });
    const ringInnerMat = this.trackSlash(mats, goldEdge, darkInk, { wrap: true });
    const starMat = this.trackSlash(mats, goldEdge, darkInk);
    const gemMat = this.trackCrystal(mats, this.darkBody(0.35, 0.65, 1.0, 0.25), goldEdge);
    const beamOuterMat = this.trackBeam(mats, astralBlue, this.darkBody(cr, cg, cb, 0.3));
    const beamCoreMat = this.trackBeam(mats, goldEdge, astralBlue, { additive: true });

    // Elevated rotating magic-circle sigil hovering 6.5 blocks above target
    const sigilGroup = new THREE.Group();
    sigilGroup.name = 'constellationSigil';
    sigilGroup.position.set(0, sigilHeight, 0);

    const skyRuneDisc = new THREE.Mesh(this.geos.unitDisc, runeMat);
    skyRuneDisc.rotation.x = -Math.PI * 0.5;
    skyRuneDisc.scale.setScalar(4.6 * sc);

    const outerRing = new THREE.Mesh(this.geos.unitTorus, ringOuterMat);
    outerRing.rotation.x = Math.PI * 0.5;
    outerRing.scale.setScalar(4.6 * sc);

    const innerRing = new THREE.Mesh(this.geos.thinTorus, ringInnerMat);
    innerRing.rotation.x = Math.PI * 0.5;
    innerRing.scale.setScalar(3.15 * sc);

    const starPoly = new THREE.Mesh(this.geos.starPoly, starMat);
    starPoly.scale.setScalar(sc);

    const centerGem = new THREE.Mesh(this.geos.octaShard, gemMat);
    centerGem.scale.setScalar(1.35 * sc);

    sigilGroup.add(skyRuneDisc, outerRing, innerRing, starPoly, centerGem);
    root.add(sigilGroup);

    // Subtle shadowed ground magic-circle marking the impact zone
    const groundRune = new THREE.Mesh(this.geos.unitDisc, groundRuneMat);
    groundRune.rotation.x = -Math.PI * 0.5;
    groundRune.position.y = 0.1 * sc;
    groundRune.scale.setScalar(4.4 * sc);
    root.add(groundRune);

    const beamCount = 6;
    interface OrbitalDrop {
      beam: THREE.Group;
      impactRing: THREE.Mesh;
      impactMat: THREE.ShaderMaterial;
      ox: number;
      oz: number;
      delay: number;
      fallDur: number;
      impactDur: number;
    }
    const drops: OrbitalDrop[] = [];
    for (let k = 0; k < beamCount; k++) {
      const frac = (k + 0.45) / beamCount;
      const rad = Math.sqrt(frac) * 3.9 * sc;
      const ang = k * GOLDEN_ANGLE;
      const ox = Math.cos(ang) * rad;
      const oz = Math.sin(ang) * rad;

      const bg = new THREE.Group();
      bg.name = `constellationBeam${k}`;
      bg.visible = false;
      const outer = new THREE.Mesh(this.geos.lanceOuter, beamOuterMat);
      const core = new THREE.Mesh(this.geos.lanceCore, beamCoreMat);
      if (isComet) {
        const cometHead = new THREE.Mesh(this.geos.octaShard, gemMat);
        cometHead.scale.setScalar(1.35);
        bg.add(cometHead);
      }
      bg.add(outer, core);
      if (isArrows) {
        bg.rotation.z = 0.08 * (k % 2 === 0 ? 1 : -1);
      }
      root.add(bg);

      const impactMat = this.trackSlash(mats, astralBlue, darkInk, { wrap: true, opacity: 0 });
      const impactRing = new THREE.Mesh(this.geos.unitTorus, impactMat);
      impactRing.rotation.x = Math.PI * 0.5;
      impactRing.position.set(ox, 0.14, oz);
      impactRing.visible = false;
      root.add(impactRing);

      drops.push({
        beam: bg,
        impactRing,
        impactMat,
        ox,
        oz,
        delay: 0.08 + k * 0.11,
        fallDur: isArrows ? 0.2 : 0.26,
        impactDur: 0.46,
      });
    }

    return {
      dur,
      tick: (age, dt, u) => {
        const sigilIn = smoothstep(0, 0.12, u);
        const sigilOut = 1 - smoothstep(0.76, 1.0, u);
        const sigilAlpha = sigilIn * sigilOut;
        const sigilPop = lerp(0.4, 1.0, 1 - Math.exp(-age * 12));

        sigilGroup.scale.setScalar(sigilPop);
        outerRing.rotation.z += dt * 1.4;
        innerRing.rotation.z -= dt * 2.3;
        starPoly.rotation.y += dt * 1.25;
        centerGem.rotation.y -= dt * 3.8;
        centerGem.rotation.x += dt * 2.1;

        this.setOpacity(runeMat, sigilAlpha * 0.94);
        this.setOpacity(groundRuneMat, sigilAlpha * 0.85);
        this.setOpacity(ringOuterMat, sigilAlpha * 0.94);
        this.setOpacity(ringInnerMat, sigilAlpha * 0.92);
        this.setOpacity(starMat, sigilAlpha * 0.92);
        this.setOpacity(gemMat, sigilAlpha);
        this.setOpacity(beamOuterMat, sigilOut * 0.94);
        this.setOpacity(beamCoreMat, sigilOut * 0.85);

        for (let k = 0; k < drops.length; k++) {
          const d = drops[k];
          const lt = age - d.delay;
          if (lt < 0) {
            d.beam.visible = false;
            d.impactRing.visible = false;
            continue;
          }

          if (lt <= d.fallDur) {
            const fu = lt / d.fallDur;
            const dropY = lerp(sigilHeight, 0, fu * fu);
            d.beam.visible = true;
            d.beam.position.set(d.ox, dropY, d.oz);
            d.beam.scale.set(sc * (isComet ? 1.4 : 1.0), sc * (0.85 + fu * 0.35), sc * (isComet ? 1.4 : 1.0));
          } else if (lt <= d.fallDur + 0.12) {
            const embed = 1 - (lt - d.fallDur) / 0.12;
            d.beam.visible = true;
            d.beam.position.set(d.ox, 0, d.oz);
            d.beam.scale.set(sc * (1 + (1 - embed) * 0.8), sc * Math.max(0.15, embed), sc * (1 + (1 - embed) * 0.8));
          } else {
            d.beam.visible = false;
          }

          const it = lt - d.fallDur;
          if (it >= 0 && it < d.impactDur) {
            const iu = it / d.impactDur;
            const iease = 1 - Math.exp(-iu * 6.8);
            d.impactRing.visible = true;
            d.impactRing.scale.setScalar(sc * lerp(0.35, isComet ? 3.2 : 2.35, iease));
            d.impactMat.uniforms.uProgress.value = iu;
            this.setOpacity(d.impactMat, Math.pow(1 - iu, 1.55) * 0.94);
          } else {
            d.impactRing.visible = false;
            this.setOpacity(d.impactMat, 0);
          }
        }
      },
    };
  }

  // ============================================================================
  // 5. Crescent Sundering (`crescent_sunder`) — Dark-Core Moon Wave + Chasm Rift
  // ============================================================================
  private buildCrescentSunderEffect(
    root: THREE.Group,
    mats: THREE.Material[],
    yaw: number,
    sc: number,
    cr: number,
    cg: number,
    cb: number,
  ): { dur: number; tick: (age: number, dt: number, u: number) => void } {
    const dur = 1.1;
    const travelBlocks = 16 * sc;
    root.rotation.y = yaw;

    const edge = this.rgb(cr, cg, cb);
    const inkCore = this.darkCore(cr, cg, cb, 0.06);
    const waveMat = this.trackSlash(mats, edge, inkCore);
    const coreMat = this.trackSlash(mats, this.rgb(lerp(cr, 1, 0.4), lerp(cg, 1, 0.4), lerp(cb, 1, 0.4)), inkCore);
    const fissureMat = this.trackSlash(mats, edge, inkCore);
    const fissureCoreMat = this.trackSlash(mats, this.rgb(lerp(cr, 1, 0.5), lerp(cg, 0.8, 0.3), lerp(cb, 1, 0.5)), inkCore);

    const waveGroup = new THREE.Group();
    waveGroup.name = 'crescentSunderWave';
    waveGroup.position.set(0, 2.55 * sc, 0);

    const waveOuter = new THREE.Mesh(this.geos.vertWaveOuter, waveMat);
    const waveCore = new THREE.Mesh(this.geos.vertWaveCore, coreMat);
    waveCore.position.z = -0.18;

    const wingL = new THREE.Mesh(this.geos.slashOuter, waveMat);
    wingL.position.set(-0.65, 0, 0.8);
    wingL.rotation.set(0, Math.PI * 0.5 - 0.22, Math.PI * 0.5);
    wingL.scale.set(0.65, 0.75, 0.65);

    const wingR = new THREE.Mesh(this.geos.slashOuter, waveMat);
    wingR.position.set(0.65, 0, 0.8);
    wingR.rotation.set(0, Math.PI * 0.5 + 0.22, Math.PI * 0.5);
    wingR.scale.set(0.65, 0.75, 0.65);

    waveGroup.add(waveOuter, waveCore, wingL, wingR);
    root.add(waveGroup);

    const fissureGroup = new THREE.Group();
    fissureGroup.name = 'crescentGroundRift';
    fissureGroup.position.set(0, 0.12, 0);
    const fissureOuter = new THREE.Mesh(this.geos.fissureOuter, fissureMat);
    const fissureCore = new THREE.Mesh(this.geos.fissureCore, fissureCoreMat);
    fissureCore.position.y = 0.03;
    fissureGroup.add(fissureOuter, fissureCore);
    root.add(fissureGroup);

    return {
      dur,
      tick: (age, _dt, u) => {
        const travelEase = 1 - Math.pow(1 - u, 1.85);
        const dist = travelEase * travelBlocks;

        waveGroup.position.set(0, (2.55 + Math.sin(u * Math.PI) * 0.35) * sc, -dist);
        const grow = lerp(0.55, 1.32, smoothstep(0, 0.22, u)) * lerp(1.0, 0.72, smoothstep(0.75, 1.0, u));
        waveGroup.scale.set(sc * grow, sc * grow, sc * (0.9 + 0.35 * smoothstep(0, 0.3, u)));

        const waveFade = smoothstep(0, 0.08, u) * Math.pow(1 - smoothstep(0.68, 1.0, u), 1.4);
        this.setOpacity(waveMat, waveFade * 0.96);
        this.setOpacity(coreMat, waveFade);

        const pulse = 0.85 + 0.15 * Math.sin(age * 24);
        fissureGroup.scale.set(sc * (0.85 + 0.25 * pulse), 1, Math.max(0.25, dist));
        const riftFade = smoothstep(0, 0.06, u) * Math.pow(1 - smoothstep(0.58, 1.0, u), 1.5);
        this.setOpacity(fissureMat, riftFade * 0.92);
        this.setOpacity(fissureCoreMat, riftFade * pulse);
      },
    };
  }

  // ============================================================================
  // 6. Tectonic Shatter / Briar Eruption / Root Snare — Faceted Spires + Ground Rune
  // ============================================================================
  private buildEruptionEffect(
    root: THREE.Group,
    mats: THREE.Material[],
    kind: string,
    yaw: number,
    sc: number,
    cr: number,
    cg: number,
    cb: number,
  ): { dur: number; tick: (age: number, dt: number, u: number) => void } {
    const dur = 1.18;
    const isRoot = kind === 'root_snare';
    const isBriar = kind === 'briar_eruption';
    root.rotation.y = yaw;

    const rim = isRoot || isBriar
      ? this.rgb(lerp(cr, 0.28, 0.45), lerp(cg, 0.96, 0.45), lerp(cb, 0.45, 0.45))
      : this.rgb(lerp(cr, 0.98, 0.4), lerp(cg, 0.68, 0.4), lerp(cb, 0.25, 0.4));
    const darkInk = this.darkCore(rim.r, rim.g, rim.b);

    const ringMat = this.trackSlash(mats, rim, darkInk, { wrap: true });
    const spireMat = this.trackCrystal(mats, this.darkBody(rim.r, rim.g, rim.b, 0.22), rim);
    const discMat = this.trackRune(mats, rim, darkInk, { style: 2 });

    const rings: THREE.Mesh[] = [];
    for (let i = 0; i < 3; i++) {
      const r = new THREE.Mesh(i === 0 ? this.geos.thickTorus : this.geos.unitTorus, ringMat);
      r.name = `eruptionShockRing${i}`;
      r.rotation.x = Math.PI * 0.5;
      r.position.y = (0.14 + i * 0.08) * sc;
      root.add(r);
      rings.push(r);
    }

    const groundDisc = new THREE.Mesh(this.geos.unitDisc, discMat);
    groundDisc.rotation.x = -Math.PI * 0.5;
    groundDisc.position.y = 0.09;
    root.add(groundDisc);

    const spireCount = 8;
    const spires: { mesh: THREE.Mesh; delay: number; maxH: number; maxW: number }[] = [];
    for (let k = 0; k < spireCount; k++) {
      const a = (k / spireCount) * Math.PI * 2 + (isBriar ? 0.25 : 0);
      const rad = (isRoot ? 2.45 : isBriar ? 2.2 + (k % 2) * 1.25 : 1.9 + (k % 2) * 1.65) * sc;
      const m = new THREE.Mesh(this.geos.spire, spireMat);
      m.name = `eruptionSpire${k}`;
      m.position.set(Math.cos(a) * rad, 0, Math.sin(a) * rad);
      const tilt = isRoot ? -0.32 : isBriar ? 0.36 : 0.28;
      m.rotation.set(Math.sin(a) * tilt, -a, -Math.cos(a) * tilt);
      root.add(m);
      spires.push({
        mesh: m,
        delay: (k % 2) * 0.07 + (k / spireCount) * 0.08,
        maxH: sc * (isBriar ? 1.25 : isRoot ? 1.35 : 1.05 + (k % 3) * 0.22),
        maxW: sc * (isRoot ? 0.72 : isBriar ? 0.85 : 1.25),
      });
    }

    let cageRing: THREE.Mesh | null = null;
    if (isRoot) {
      cageRing = new THREE.Mesh(this.geos.thinTorus, ringMat);
      cageRing.rotation.x = Math.PI * 0.5;
      cageRing.position.y = 1.25 * sc;
      root.add(cageRing);
    }

    return {
      dur,
      tick: (_age, dt, u) => {
        const fade = Math.pow(1 - smoothstep(0.55, 1.0, u), 1.5);
        this.setOpacity(ringMat, Math.pow(1 - u, 1.35) * 0.95);
        this.setOpacity(spireMat, fade * 0.96);
        this.setOpacity(discMat, Math.pow(1 - u, 1.35) * 0.92);

        groundDisc.scale.setScalar(sc * lerp(0.8, 4.8, 1 - Math.exp(-u * 6.5)));
        groundDisc.rotation.z += dt * 1.2;

        for (let i = 0; i < rings.length; i++) {
          const ru = clamp((u - i * 0.08) / (1 - i * 0.08), 0, 1);
          const rease = 1 - Math.exp(-ru * 6.8);
          const r = rings[i];
          r.visible = ru > 0;
          r.scale.setScalar(sc * lerp(0.45, 6.2 - i * 0.75, rease));
        }

        for (let k = 0; k < spires.length; k++) {
          const sp = spires[k];
          const su = clamp((u - sp.delay) / (1 - sp.delay), 0, 1);
          const erupt = 1 - Math.exp(-su * 14);
          const sink = smoothstep(0.68, 1.0, su);
          const hScale = lerp(0.05, sp.maxH, erupt) * lerp(1.0, 0.22, sink);
          sp.mesh.visible = su > 0;
          sp.mesh.scale.set(sp.maxW, Math.max(0.04, hScale), sp.maxW);
        }

        if (cageRing) {
          cageRing.scale.setScalar(sc * lerp(3.1, 2.35, 1 - Math.exp(-u * 8)));
          cageRing.rotation.z += dt * 3.4;
        }
      },
    };
  }

  // ============================================================================
  // 7A. Solar Whirlwind (`solar_whirl`) — Dark-Core Flame Crowns & Crescent Slash
  // ============================================================================
  private buildSolarWhirlEffect(
    root: THREE.Group,
    mats: THREE.Material[],
    sc: number,
    cr: number,
    cg: number,
    cb: number,
  ): { dur: number; tick: (age: number, dt: number, u: number) => void } {
    const dur = 1.05;
    const solarEdge = this.rgb(lerp(cr, 1.0, 0.55), lerp(cg, 0.52, 0.55), lerp(cb, 0.12, 0.55));
    const goldEdge = this.rgb(1.0, 0.78, 0.24);
    const charCore = this.darkCore(0.45, 0.12, 0.05, 0.1);

    const flameMat = this.trackSlash(mats, solarEdge, charCore, { wrap: true });
    const coreRingMat = this.trackSlash(mats, goldEdge, charCore, { wrap: true });
    const crescentMat = this.trackSlash(mats, solarEdge, charCore);

    const whirlGroup = new THREE.Group();
    whirlGroup.name = 'solarWhirlGroup';
    root.add(whirlGroup);

    const flameLow = new THREE.Mesh(this.geos.flameRing, flameMat);
    flameLow.position.y = 0.28 * sc;
    const flameHigh = new THREE.Mesh(this.geos.flameRing, flameMat);
    flameHigh.position.y = 1.18 * sc;
    flameHigh.rotation.y = Math.PI * 0.5;
    flameHigh.scale.set(0.84, 1.12, 0.84);

    const ringA = new THREE.Mesh(this.geos.thickTorus, coreRingMat);
    ringA.rotation.set(Math.PI * 0.5 + 0.16, 0, 0);
    ringA.position.y = 0.9 * sc;

    const ringB = new THREE.Mesh(this.geos.thinTorus, coreRingMat);
    ringB.rotation.set(Math.PI * 0.5 - 0.18, 0, 0);
    ringB.position.y = 1.65 * sc;

    const outerArc = new THREE.Mesh(this.geos.crescentOuter, crescentMat);
    outerArc.position.y = 1.15 * sc;

    whirlGroup.add(flameLow, flameHigh, ringA, ringB, outerArc);

    return {
      dur,
      tick: (age, dt, u) => {
        const inA = smoothstep(0, 0.1, u);
        const outA = 1 - smoothstep(0.68, 1.0, u);
        const alpha = inA * outA;
        const exp = lerp(0.55, 1.45, 1 - Math.exp(-u * 6.5));

        flameLow.rotation.y += dt * 13.5;
        flameHigh.rotation.y -= dt * 16.0;
        outerArc.rotation.y += dt * 21.0;
        ringA.rotation.z += dt * 11.0;
        ringB.rotation.z -= dt * 14.0;

        whirlGroup.scale.set(sc * exp, sc * (0.9 + 0.35 * Math.sin(u * Math.PI)), sc * exp);
        ringA.scale.setScalar(2.45 + 0.25 * Math.sin(age * 24));
        ringB.scale.setScalar(1.95 + 0.2 * Math.cos(age * 26));
        outerArc.scale.setScalar(1.38);

        this.setOpacity(flameMat, alpha * 0.94);
        this.setOpacity(coreRingMat, alpha * 0.96);
        this.setOpacity(crescentMat, alpha * 0.92);
      },
    };
  }

  // ============================================================================
  // 7B. Meteor Joust (`meteor_joust`, `guard_lunge`) — Dark-Cored Plasma Lance Cone
  // ============================================================================
  private buildMeteorJoustEffect(
    root: THREE.Group,
    mats: THREE.Material[],
    dir: THREE.Vector3,
    sc: number,
    cr: number,
    cg: number,
    cb: number,
  ): { dur: number; tick: (age: number, dt: number, u: number) => void } {
    const dur = 0.92;
    this.setQuatFromNegZ(this.tmpQuat, dir);
    root.quaternion.copy(this.tmpQuat);

    const solar = this.rgb(lerp(cr, 1.0, 0.45), lerp(cg, 0.55, 0.45), lerp(cb, 0.16, 0.45));
    const gold = this.rgb(1.0, 0.85, 0.36);
    const charCore = this.darkCore(solar.r, solar.g, solar.b);

    const coneMat = this.trackBeam(mats, solar, this.darkBody(0.8, 0.3, 0.1, 0.3));
    const coreMat = this.trackBeam(mats, gold, solar, { additive: true });
    const finMat = this.trackSlash(mats, gold, charCore);
    const ringMat = this.trackSlash(mats, solar, charCore, { wrap: true });

    const lance = new THREE.Group();
    lance.name = 'meteorJoustLance';
    lance.position.set(0, 1.25 * sc, 0);

    const outerCone = new THREE.Mesh(this.geos.lanceConeZ, coneMat);
    outerCone.scale.set(1.45 * sc, 1.45 * sc, 5.8 * sc);
    const innerCone = new THREE.Mesh(this.geos.lanceConeZ, coreMat);
    innerCone.scale.set(0.55 * sc, 0.55 * sc, 6.6 * sc);

    for (let k = 0; k < 4; k++) {
      const fin = new THREE.Mesh(this.geos.slashCore, finMat);
      fin.rotation.set(0, Math.PI * 0.5, (k * Math.PI) / 2);
      fin.position.set(0, 0, -2.2 * sc);
      fin.scale.set(0.62 * sc, 1.4 * sc, 0.62 * sc);
      lance.add(fin);
    }
    lance.add(outerCone, innerCone);
    root.add(lance);

    const machRings: THREE.Mesh[] = [];
    for (let i = 0; i < 3; i++) {
      const r = new THREE.Mesh(this.geos.unitTorus, ringMat);
      r.position.set(0, 1.25 * sc, -(1.5 + i * 3.1) * sc);
      r.visible = false;
      root.add(r);
      machRings.push(r);
    }

    return {
      dur,
      tick: (_age, dt, u) => {
        const surge = 1 - Math.pow(1 - u, 2.2);
        const fade = smoothstep(0, 0.08, u) * Math.pow(1 - smoothstep(0.55, 1.0, u), 1.6);

        lance.position.z = -surge * 9.5 * sc;
        lance.rotation.z += dt * 11.5;
        lance.scale.setScalar(lerp(0.8, 1.22, smoothstep(0, 0.25, u)));

        this.setOpacity(coneMat, fade * 0.92);
        this.setOpacity(coreMat, fade * 0.85);
        this.setOpacity(finMat, fade * 0.95);
        this.setOpacity(ringMat, fade * 0.94);

        for (let i = 0; i < machRings.length; i++) {
          const ru = clamp((u - i * 0.1) / (1 - i * 0.1), 0, 1);
          const mr = machRings[i];
          mr.visible = ru > 0;
          mr.scale.setScalar(sc * lerp(0.55, 3.3, 1 - Math.exp(-ru * 7.5)));
          mr.rotation.z -= dt * 6;
        }
      },
    };
  }

  // ============================================================================
  // 7C. Solar Aegis (`solar_aegis`) — Faceted Gilded Obsidian Shields + Rings
  // ============================================================================
  private buildSolarAegisEffect(
    root: THREE.Group,
    mats: THREE.Material[],
    sc: number,
    cr: number,
    cg: number,
    cb: number,
  ): { dur: number; tick: (age: number, dt: number, u: number) => void } {
    const dur = 1.6;
    const goldRim = this.rgb(lerp(cr, 1.0, 0.5), lerp(cg, 0.72, 0.5), lerp(cb, 0.2, 0.5));
    const darkObsidian = this.darkBody(0.55, 0.36, 0.14, 0.24);

    const plateMat = this.trackCrystal(mats, darkObsidian, goldRim, { doubleSide: true });
    const crestMat = this.trackCrystal(mats, this.darkBody(0.75, 0.5, 0.2, 0.26), this.rgb(1.0, 0.88, 0.42));
    const haloMat = this.trackSlash(mats, goldRim, this.darkCore(0.5, 0.3, 0.1), { wrap: true });

    const orbitGroup = new THREE.Group();
    orbitGroup.name = 'solarAegisOrbit';
    orbitGroup.position.set(0, 1.2 * sc, 0);
    root.add(orbitGroup);

    const plates: THREE.Group[] = [];
    for (let k = 0; k < 4; k++) {
      const pg = new THREE.Group();
      pg.name = `aegisShieldPlate${k}`;
      const plate = new THREE.Mesh(this.geos.shieldPlate, plateMat);
      const crest = new THREE.Mesh(this.geos.octaShard, crestMat);
      crest.position.z = 0.24;
      crest.scale.set(0.65, 1.25, 0.45);
      pg.add(plate, crest);
      orbitGroup.add(pg);
      plates.push(pg);
    }

    const eqRing = new THREE.Mesh(this.geos.thinTorus, haloMat);
    eqRing.rotation.x = Math.PI * 0.5;
    const crownRing = new THREE.Mesh(this.geos.unitTorus, haloMat);
    crownRing.rotation.x = Math.PI * 0.5;
    crownRing.position.y = 0.85 * sc;
    orbitGroup.add(eqRing, crownRing);

    return {
      dur,
      tick: (age, dt, u) => {
        const inA = smoothstep(0, 0.14, u);
        const outA = 1 - smoothstep(0.75, 1.0, u);
        const alpha = inA * outA;
        const rad = sc * lerp(0.75, 2.05, 1 - Math.exp(-u * 9.0));

        for (let k = 0; k < plates.length; k++) {
          const ang = age * 3.8 + (k * Math.PI) / 2;
          const pg = plates[k];
          pg.position.set(Math.cos(ang) * rad, Math.sin(age * 4.5 + k * 1.57) * 0.18 * sc, Math.sin(ang) * rad);
          pg.rotation.set(0.14, -ang + Math.PI * 0.5, 0);
          pg.scale.setScalar(sc * (0.85 + 0.2 * inA));
        }

        eqRing.scale.setScalar(rad * 1.02);
        crownRing.scale.setScalar(rad * 0.65);
        eqRing.rotation.z += dt * 2.5;
        crownRing.rotation.z -= dt * 3.8;

        this.setOpacity(plateMat, alpha * 0.96);
        this.setOpacity(crestMat, alpha);
        this.setOpacity(haloMat, alpha * 0.88);
      },
    };
  }

  // ============================================================================
  // 8A. Astral Gravity Well / Nova Collapse (`astral_well`, `nova_collapse`)
  // ============================================================================
  private buildGravityWellEffect(
    root: THREE.Group,
    mats: THREE.Material[],
    kind: string,
    sc: number,
    cr: number,
    cg: number,
    cb: number,
  ): { dur: number; tick: (age: number, dt: number, u: number) => void } {
    const isNova = kind === 'nova_collapse';
    const pullDur = isNova ? 1.35 : 2.0;
    const dur = pullDur + 0.48;

    const coreCenter = new THREE.Group();
    coreCenter.name = 'gravityWellCenter';
    coreCenter.position.set(0, 1.65 * sc, 0);
    root.add(coreCenter);

    // True pitch-black singularity sphere
    const voidMat = new THREE.MeshBasicMaterial({
      color: 0x000000,
      toneMapped: false,
      depthWrite: true,
    });
    mats.push(voidMat);
    const voidSphere = new THREE.Mesh(this.geos.unitSphere, voidMat);
    voidSphere.name = 'gravityVoidCore';
    coreCenter.add(voidSphere);

    const voidEdge = this.rgb(lerp(cr, 0.65, 0.45), lerp(cg, 0.25, 0.45), lerp(cb, 1.0, 0.45));
    const hotEdge = this.rgb(0.92, 0.55, 1.0);
    const voidInk = this.darkCore(0.45, 0.12, 0.85, 0.06);

    const discMat = this.trackRune(mats, voidEdge, voidInk, { style: 0 });
    const groundRuneMat = this.trackRune(mats, voidEdge, voidInk, { style: 0 });
    const rimMat = this.trackSlash(mats, hotEdge, voidInk, { wrap: true });
    const collapseMat = this.trackSlash(mats, voidEdge, voidInk, { wrap: true });
    const burstMat = this.trackBeam(mats, hotEdge, voidEdge, { shellMode: true });
    const shockMat = this.trackSlash(mats, hotEdge, voidInk, { wrap: true });

    const accretionGroup = new THREE.Group();
    accretionGroup.rotation.set(0.28, 0, 0.16);
    const disc = new THREE.Mesh(this.geos.unitDisc, discMat);
    disc.rotation.x = Math.PI * 0.5;
    disc.scale.setScalar(3.4 * sc);
    const rim = new THREE.Mesh(this.geos.thickTorus, rimMat);
    rim.rotation.x = Math.PI * 0.5;
    rim.scale.setScalar(1.45 * sc);
    accretionGroup.add(disc, rim);
    coreCenter.add(accretionGroup);

    // Stylized shadowed gravity magic circle on ground beneath the singularity
    const groundSeal = new THREE.Mesh(this.geos.unitDisc, groundRuneMat);
    groundSeal.name = 'gravityGroundRune';
    groundSeal.rotation.x = -Math.PI * 0.5;
    groundSeal.position.y = 0.1 * sc;
    root.add(groundSeal);

    const tilts: ReadonlyArray<readonly [number, number, number]> = [
      [Math.PI * 0.5, 0, 0],
      [Math.PI * 0.28, 0.55, 0.35],
      [-Math.PI * 0.28, -0.48, 0.42],
    ];
    const rings: THREE.Mesh[] = [];
    for (let k = 0; k < 3; k++) {
      const r = new THREE.Mesh(this.geos.unitTorus, collapseMat);
      r.name = `gravityAccretionRing${k}`;
      r.rotation.set(tilts[k][0], tilts[k][1], tilts[k][2]);
      coreCenter.add(r);
      rings.push(r);
    }

    const burstSphere = new THREE.Mesh(this.geos.unitSphere, burstMat);
    const shockTorus = new THREE.Mesh(this.geos.thickTorus, shockMat);
    shockTorus.rotation.x = Math.PI * 0.5;
    burstSphere.visible = false;
    shockTorus.visible = false;
    coreCenter.add(burstSphere, shockTorus);

    return {
      dur,
      tick: (age, dt) => {
        if (age < pullDur) {
          const p = clamp(age / pullDur, 0, 1);
          const grow = 1 - Math.exp(-p * 10);
          const crush = smoothstep(0.82, 1.0, p);

          voidSphere.visible = true;
          voidSphere.scale.setScalar(sc * lerp(1.15 * grow, 0.24, crush) * (1 + Math.sin(age * 16) * 0.04));

          accretionGroup.visible = true;
          accretionGroup.rotation.y += dt * (4.6 + p * 8.5);
          accretionGroup.scale.setScalar(lerp(grow, 0.3, crush));

          groundSeal.visible = true;
          groundSeal.scale.setScalar(sc * lerp(1.2, 4.8, grow) * lerp(1.0, 0.45, crush));
          groundSeal.rotation.z -= dt * 1.4;

          discMat.uniforms.uProgress.value = p * 0.4;
          groundRuneMat.uniforms.uProgress.value = p * 0.4;
          rimMat.uniforms.uProgress.value = p * 0.2;
          collapseMat.uniforms.uProgress.value = p * 0.25;
          this.setOpacity(discMat, 0.92 * grow);
          this.setOpacity(groundRuneMat, 0.88 * grow);
          this.setOpacity(rimMat, 0.96 * grow);
          this.setOpacity(collapseMat, 0.92 * (1 - crush * 0.45));

          for (let k = 0; k < rings.length; k++) {
            const r = rings[k];
            r.visible = true;
            const cycle = (p * 1.45 + k * 0.33) % 1;
            const pull = Math.max(cycle, p);
            const rad = sc * lerp(5.4, 0.55, Math.pow(pull, 1.35));
            r.scale.setScalar(rad);
            r.rotation.z += dt * (k % 2 === 0 ? 4.2 + k : -(4.8 + k));
          }

          burstSphere.visible = false;
          shockTorus.visible = false;
        } else {
          const p = clamp((age - pullDur) / (dur - pullDur), 0, 1);
          const ease = 1 - Math.exp(-p * 7.2);
          const fade = Math.pow(1 - p, 1.65);

          voidSphere.visible = false;
          accretionGroup.visible = false;
          groundSeal.visible = p < 0.45;
          this.setOpacity(groundRuneMat, Math.pow(1 - p / 0.45, 1.5) * 0.75);
          for (let k = 0; k < rings.length; k++) rings[k].visible = false;

          burstSphere.visible = true;
          shockTorus.visible = true;
          burstSphere.scale.setScalar(sc * lerp(0.55, 4.8, ease));
          shockTorus.scale.setScalar(sc * lerp(0.85, 7.6, ease));
          shockTorus.rotation.z += dt * 4.0;

          burstMat.uniforms.uProgress.value = p;
          shockMat.uniforms.uProgress.value = p;
          shockMat.uniforms.uFlash.value = Math.exp(-p * 7.0);
          this.setOpacity(burstMat, Math.pow(1 - p, 1.8) * 0.9);
          this.setOpacity(shockMat, fade * 0.96);
        }
      },
    };
  }

  // ============================================================================
  // 8B. Spore Nova (`spore_nova`) — Stylized Bioluminescent Plasma Shell + Rune
  // ============================================================================
  private buildSporeNovaEffect(
    root: THREE.Group,
    mats: THREE.Material[],
    sc: number,
    cr: number,
    cg: number,
    cb: number,
  ): { dur: number; tick: (age: number, dt: number, u: number) => void } {
    const dur = 1.45;
    const sporeGreen = this.rgb(lerp(cr, 0.25, 0.5), lerp(cg, 0.95, 0.5), lerp(cb, 0.68, 0.5));
    const darkSpore = this.darkBody(0.08, 0.42, 0.28, 0.22);

    const domeMat = this.trackBeam(mats, sporeGreen, darkSpore, { shellMode: true });
    const innerDomeMat = this.trackBeam(mats, this.rgb(0.45, 1.0, 0.78), sporeGreen, { shellMode: true });
    const ringMat = this.trackSlash(mats, sporeGreen, this.darkCore(0.1, 0.5, 0.35), { wrap: true });
    const runeMat = this.trackRune(mats, sporeGreen, this.darkCore(0.08, 0.4, 0.3), { style: 1 });
    const moteMat = this.trackCrystal(mats, darkSpore, this.rgb(0.55, 1.0, 0.72));

    const outerDome = new THREE.Mesh(this.geos.unitDome, domeMat);
    outerDome.name = 'sporeNovaDome';
    const innerDome = new THREE.Mesh(this.geos.unitDome, innerDomeMat);
    const groundRing = new THREE.Mesh(this.geos.unitTorus, ringMat);
    groundRing.rotation.x = Math.PI * 0.5;
    groundRing.position.y = 0.14;
    const floorRune = new THREE.Mesh(this.geos.unitDisc, runeMat);
    floorRune.rotation.x = -Math.PI * 0.5;
    floorRune.position.y = 0.09;
    root.add(outerDome, innerDome, groundRing, floorRune);

    const motes: { mesh: THREE.Mesh; ang: number; rad: number; speed: number; phase: number }[] = [];
    for (let k = 0; k < 12; k++) {
      const m = new THREE.Mesh(this.geos.octaShard, moteMat);
      m.name = `sporeMote${k}`;
      root.add(m);
      motes.push({
        mesh: m,
        ang: k * GOLDEN_ANGLE,
        rad: (0.7 + ((k * 37) % 100) / 100 * 3.4) * sc,
        speed: 1.8 + (k % 4) * 0.55,
        phase: k * 0.7,
      });
    }

    return {
      dur,
      tick: (age, dt, u) => {
        const ease = 1 - Math.exp(-u * 5.2);
        const fade = smoothstep(0, 0.12, u) * Math.pow(1 - smoothstep(0.55, 1.0, u), 1.45);
        const r = sc * lerp(0.5, 5.0, ease);

        outerDome.scale.setScalar(r);
        innerDome.scale.setScalar(r * 0.78);
        outerDome.rotation.y += dt * 0.9;
        innerDome.rotation.y -= dt * 1.4;
        groundRing.scale.setScalar(r * 1.03);
        floorRune.scale.setScalar(r * 1.0);

        this.setOpacity(domeMat, fade * 0.72);
        this.setOpacity(innerDomeMat, fade * 0.65);
        this.setOpacity(ringMat, fade * 0.94);
        this.setOpacity(runeMat, fade * 0.88);
        this.setOpacity(moteMat, fade * 0.96);

        for (let k = 0; k < motes.length; k++) {
          const mt = motes[k];
          const a = mt.ang + age * 1.45;
          const mr = mt.rad * (0.55 + 0.55 * ease);
          const my = (0.25 + age * mt.speed) * sc;
          mt.mesh.position.set(Math.cos(a) * mr, my, Math.sin(a) * mr);
          mt.mesh.rotation.set(age * 3 + mt.phase, age * 4, 0);
          mt.mesh.scale.setScalar(sc * (0.55 + 0.3 * Math.sin(age * 10 + mt.phase)));
        }
      },
    };
  }

  // ============================================================================
  // 9A. Prism Mirage Clone / Mirror Ambush (`prism_clone`, `mirror_ambush`)
  // ============================================================================
  private buildPrismMirageEffect(
    root: THREE.Group,
    mats: THREE.Material[],
    yaw: number,
    sc: number,
    cr: number,
    cg: number,
    cb: number,
  ): { dur: number; tick: (age: number, dt: number, u: number) => void } {
    const dur = 1.15;
    const shatterAt = 0.52;
    root.rotation.y = yaw;

    const prismRim = this.rgb(lerp(cr, 0.38, 0.45), lerp(cg, 0.92, 0.45), lerp(cb, 1.0, 0.45));
    const cloneMat = this.trackCrystal(mats, this.darkBody(0.14, 0.35, 0.55, 0.24), prismRim);
    const ringMat = this.trackSlash(mats, prismRim, this.darkCore(0.1, 0.4, 0.65), { wrap: true });
    const runeMat = this.trackRune(mats, prismRim, this.darkCore(0.08, 0.32, 0.58), { style: 1 });
    const shardMat = this.trackCrystal(mats, this.darkBody(0.22, 0.42, 0.62, 0.26), this.rgb(0.68, 0.98, 1.0));

    const silhouette = new THREE.Mesh(this.geos.prismClone, cloneMat);
    silhouette.name = 'prismSilhouetteClone';
    root.add(silhouette);

    const baseRing = new THREE.Mesh(this.geos.thinTorus, ringMat);
    baseRing.rotation.x = Math.PI * 0.5;
    baseRing.position.y = 0.14;
    const baseRune = new THREE.Mesh(this.geos.unitDisc, runeMat);
    baseRune.rotation.x = -Math.PI * 0.5;
    baseRune.position.y = 0.09;
    root.add(baseRing, baseRune);

    const shards: { mesh: THREE.Mesh; vx: number; vy: number; vz: number }[] = [];
    for (let k = 0; k < 10; k++) {
      const m = new THREE.Mesh(this.geos.octaShard, shardMat);
      m.name = `prismShard${k}`;
      m.visible = false;
      root.add(m);
      const a = k * GOLDEN_ANGLE;
      const spd = (3.4 + (k % 3) * 1.4) * sc;
      shards.push({
        mesh: m,
        vx: Math.cos(a) * spd,
        vy: (1.2 + (k % 4) * 0.85) * sc,
        vz: Math.sin(a) * spd,
      });
    }

    return {
      dur,
      tick: (age, dt) => {
        if (age < shatterAt) {
          const p = clamp(age / shatterAt, 0, 1);
          silhouette.visible = true;
          silhouette.scale.setScalar(sc * (0.94 + 0.12 * Math.sin(age * 24)));
          silhouette.position.y = Math.sin(age * 7) * 0.1 * sc;
          cloneMat.uniforms.uProgress.value = p * 0.2;
          this.setOpacity(cloneMat, 0.94);

          const rr = sc * (1.2 + 0.25 * Math.sin(age * 16));
          baseRing.scale.setScalar(rr);
          baseRune.scale.setScalar(rr * 1.15);
          baseRing.rotation.z += dt * 3.2;
          this.setOpacity(ringMat, 0.9);
          this.setOpacity(runeMat, 0.84);
        } else {
          const p = clamp((age - shatterAt) / (dur - shatterAt), 0, 1);
          const ease = 1 - Math.exp(-p * 6.2);
          const fade = Math.pow(1 - p, 1.65);

          silhouette.visible = p < 0.12;
          if (silhouette.visible) {
            silhouette.scale.setScalar(sc * (1 + p * 5));
            this.setOpacity(cloneMat, (1 - p / 0.12) * 0.95);
          }

          const rr = sc * lerp(1.3, 5.2, ease);
          baseRing.scale.setScalar(rr);
          baseRune.scale.setScalar(rr * 0.9);
          ringMat.uniforms.uProgress.value = p;
          runeMat.uniforms.uProgress.value = p;
          this.setOpacity(ringMat, fade * 0.95);
          this.setOpacity(runeMat, fade * 0.8);
          this.setOpacity(shardMat, fade);

          for (let k = 0; k < shards.length; k++) {
            const sh = shards[k];
            sh.mesh.visible = true;
            sh.mesh.position.set(
              sh.vx * ease,
              1.15 * sc + sh.vy * ease - p * p * 1.4 * sc,
              sh.vz * ease,
            );
            sh.mesh.rotation.set(age * 9 + k, age * 11, age * 7);
            sh.mesh.scale.set(sc * 0.75 * (1 - p * 0.5), sc * 1.45 * (1 - p * 0.5), sc * 0.45 * (1 - p * 0.5));
          }
        }
      },
    };
  }

  // ============================================================================
  // 9B. Sand Step (`sand_step`)
  // ============================================================================
  private buildSandStepEffect(
    root: THREE.Group,
    mats: THREE.Material[],
    sc: number,
    cr: number,
    cg: number,
    cb: number,
  ): { dur: number; tick: (age: number, dt: number, u: number) => void } {
    const dur = 0.95;
    const sandGold = this.rgb(lerp(cr, 0.96, 0.55), lerp(cg, 0.74, 0.55), lerp(cb, 0.28, 0.55));
    const darkOchre = this.darkBody(0.55, 0.36, 0.12, 0.25);

    const outerMat = this.trackBeam(mats, sandGold, darkOchre, { shellMode: true });
    const innerMat = this.trackBeam(mats, this.rgb(1.0, 0.86, 0.44), sandGold, { shellMode: true });
    const ringMat = this.trackSlash(mats, sandGold, this.darkCore(0.5, 0.35, 0.1), { wrap: true });
    const grainMat = this.trackCrystal(mats, darkOchre, sandGold);

    const funnelOuter = new THREE.Mesh(this.geos.sandFunnel, outerMat);
    funnelOuter.name = 'sandVortexOuter';
    const funnelInner = new THREE.Mesh(this.geos.sandFunnel, innerMat);
    funnelInner.name = 'sandVortexInner';
    funnelInner.scale.set(0.62, 1.08, 0.62);

    const dustRing = new THREE.Mesh(this.geos.thickTorus, ringMat);
    dustRing.rotation.x = Math.PI * 0.5;
    dustRing.position.y = 0.14;
    root.add(funnelOuter, funnelInner, dustRing);

    const grains: THREE.Mesh[] = [];
    for (let k = 0; k < 8; k++) {
      const m = new THREE.Mesh(this.geos.octaShard, grainMat);
      root.add(m);
      grains.push(m);
    }

    return {
      dur,
      tick: (age, dt, u) => {
        const inA = smoothstep(0, 0.12, u);
        const outA = 1 - smoothstep(0.62, 1.0, u);
        const alpha = inA * outA;
        const flare = lerp(0.55, 1.25, 1 - Math.exp(-u * 7.5));

        funnelOuter.rotation.y += dt * 11.5;
        funnelInner.rotation.y -= dt * 15.0;
        funnelOuter.scale.set(sc * flare, sc * (0.75 + 0.45 * inA), sc * flare);
        funnelInner.scale.set(sc * flare * 0.62, sc * (0.85 + 0.45 * inA), sc * flare * 0.62);

        dustRing.scale.setScalar(sc * lerp(0.7, 3.8, 1 - Math.exp(-u * 6.0)));
        this.setOpacity(outerMat, alpha * 0.88);
        this.setOpacity(innerMat, alpha * 0.86);
        this.setOpacity(ringMat, alpha * 0.92);
        this.setOpacity(grainMat, alpha);

        for (let k = 0; k < grains.length; k++) {
          const h = (u * 1.4 + k / grains.length) % 1;
          const ang = age * 10 + k * GOLDEN_ANGLE;
          const r = sc * lerp(0.6, 2.9, h);
          grains[k].position.set(Math.cos(ang) * r, h * 4.2 * sc, Math.sin(ang) * r);
          grains[k].rotation.set(age * 7 + k, age * 9, 0);
          grains[k].scale.setScalar(sc * 0.65);
        }
      },
    };
  }

  // ============================================================================
  // 9C. Abyssal Reel / Vine Vault (`abyssal_reel`, `vine_vault`) — Helical Plasma Tether
  // ============================================================================
  private buildTetherLanceEffect(
    root: THREE.Group,
    mats: THREE.Material[],
    kind: string,
    dir: THREE.Vector3,
    sc: number,
    cr: number,
    cg: number,
    cb: number,
  ): { dur: number; tick: (age: number, dt: number, u: number) => void } {
    const dur = 0.85;
    const isVine = kind === 'vine_vault';
    const len = 14 * sc;

    this.setQuatFromNegZ(this.tmpQuat, dir);
    root.quaternion.copy(this.tmpQuat);

    const accent = isVine
      ? this.rgb(0.32, 0.96, 0.42)
      : this.rgb(lerp(cr, 0.32, 0.45), lerp(cg, 0.72, 0.45), lerp(cb, 1.0, 0.45));
    const coreMat = this.trackBeam(mats, accent, this.darkBody(accent.r, accent.g, accent.b, 0.3));
    const helixMat = this.trackBeam(mats, this.rgb(lerp(accent.r, 1, 0.3), lerp(accent.g, 1, 0.3), lerp(accent.b, 1, 0.3)), accent);
    const ringMat = this.trackSlash(mats, accent, this.darkCore(accent.r, accent.g, accent.b), { wrap: true });
    const starMat = this.trackSlash(mats, accent, this.darkCore(accent.r, accent.g, accent.b));

    const cable = new THREE.Mesh(this.geos.beamCylZ, coreMat);
    cable.name = 'tetherCoreBeam';
    const helix = new THREE.Mesh(this.geos.helixTether, helixMat);
    helix.name = 'tetherHelix';
    const anchorStar = new THREE.Mesh(this.geos.glintStar, starMat);
    anchorStar.name = 'tetherAnchor';
    root.add(cable, helix, anchorStar);

    const zipRings: THREE.Mesh[] = [];
    for (let i = 0; i < 3; i++) {
      const r = new THREE.Mesh(this.geos.thinTorus, ringMat);
      root.add(r);
      zipRings.push(r);
    }

    return {
      dur,
      tick: (age, dt, u) => {
        const extend = smoothstep(0, 0.16, u);
        const curLen = Math.max(0.2, len * extend);
        const fade = Math.pow(1 - smoothstep(0.55, 1.0, u), 1.5);

        const rad = sc * lerp(0.18, 0.06, u);
        cable.scale.set(rad, rad, curLen);
        helix.scale.set(sc * 0.9, sc * 0.9, curLen);
        helix.rotation.z += dt * (isVine ? 10 : -12);

        anchorStar.position.set(0, 0, -curLen);
        anchorStar.rotation.z += dt * 9;
        anchorStar.scale.setScalar(sc * 0.72 * (0.85 + 0.25 * Math.sin(age * 32)));

        for (let i = 0; i < zipRings.length; i++) {
          const frac = (u * 2.2 + i / 3) % 1;
          const zFrac = isVine ? frac : 1 - frac;
          const zr = zipRings[i];
          zr.position.set(0, 0, -zFrac * curLen);
          zr.scale.setScalar(sc * (0.45 + 0.65 * Math.sin(frac * Math.PI)));
        }

        this.setOpacity(coreMat, fade * 0.95);
        this.setOpacity(helixMat, fade * 0.92);
        this.setOpacity(ringMat, fade * 0.92);
        this.setOpacity(starMat, fade * 0.94);
      },
    };
  }

  // ============================================================================
  // 9D. Tailwind Jump (`tailwind_jump`)
  // ============================================================================
  private buildTailwindEffect(
    root: THREE.Group,
    mats: THREE.Material[],
    yaw: number,
    sc: number,
    cr: number,
    cg: number,
    cb: number,
  ): { dur: number; tick: (age: number, dt: number, u: number) => void } {
    const dur = 0.85;
    root.rotation.y = yaw;

    const windEdge = this.rgb(lerp(cr, 0.28, 0.5), lerp(cg, 0.96, 0.5), lerp(cb, 0.88, 0.5));
    const windCore = this.darkCore(0.08, 0.35, 0.35);
    const wingMat = this.trackSlash(mats, windEdge, windCore);
    const ringMat = this.trackSlash(mats, windEdge, windCore, { wrap: true });

    const crescentL = new THREE.Mesh(this.geos.windCrescent, wingMat);
    crescentL.name = 'tailwindCrescentL';
    crescentL.rotation.set(0.32, 0.55, 0.45);
    const crescentR = new THREE.Mesh(this.geos.windCrescent, wingMat);
    crescentR.name = 'tailwindCrescentR';
    crescentR.rotation.set(0.32, -0.55, -0.45);
    crescentR.scale.x = -1;

    const ringLow = new THREE.Mesh(this.geos.unitTorus, ringMat);
    ringLow.rotation.x = Math.PI * 0.5;
    const ringHigh = new THREE.Mesh(this.geos.thinTorus, ringMat);
    ringHigh.rotation.x = Math.PI * 0.5;

    root.add(crescentL, crescentR, ringLow, ringHigh);

    return {
      dur,
      tick: (_age, dt, u) => {
        const ease = 1 - Math.exp(-u * 7.2);
        const fade = smoothstep(0, 0.08, u) * Math.pow(1 - u, 1.45);

        const spread = sc * lerp(0.45, 2.35, ease);
        const lift = sc * lerp(0.35, 3.6, ease);
        crescentL.position.set(-spread * 0.45, lift * 0.55, 0);
        crescentR.position.set(spread * 0.45, lift * 0.55, 0);
        crescentL.scale.setScalar(sc * lerp(0.6, 1.4, ease));
        crescentR.scale.set(-sc * lerp(0.6, 1.4, ease), sc * lerp(0.6, 1.4, ease), sc * lerp(0.6, 1.4, ease));

        ringLow.position.y = lift * 0.32;
        ringHigh.position.y = lift * 0.82;
        ringLow.scale.setScalar(sc * lerp(0.6, 4.2, ease));
        ringHigh.scale.setScalar(sc * lerp(0.4, 3.0, ease));
        ringLow.rotation.z += dt * 7.0;
        ringHigh.rotation.z -= dt * 9.5;

        this.setOpacity(wingMat, fade * 0.95);
        this.setOpacity(ringMat, fade * 0.92);
      },
    };
  }

  // ============================================================================
  // 9E. Bloom Ring / Arcane Pulse (`bloom_ring`, `arcane_pulse`)
  // ============================================================================
  private buildBloomRingEffect(
    root: THREE.Group,
    mats: THREE.Material[],
    sc: number,
    cr: number,
    cg: number,
    cb: number,
  ): { dur: number; tick: (age: number, dt: number, u: number) => void } {
    const dur = 1.2;
    const edge = this.rgb(cr, cg, cb);
    const ink = this.darkCore(cr, cg, cb);

    const ringMat = this.trackSlash(mats, edge, ink, { wrap: true });
    const runeMat = this.trackRune(mats, edge, ink, { style: 0 });
    const domeMat = this.trackBeam(mats, edge, this.darkBody(cr, cg, cb, 0.22), { shellMode: true });
    const petalMat = this.trackCrystal(mats, this.darkBody(cr, cg, cb, 0.24), edge);

    const outerRing = new THREE.Mesh(this.geos.unitTorus, ringMat);
    outerRing.rotation.x = Math.PI * 0.5;
    outerRing.position.y = 0.16;

    const floorRune = new THREE.Mesh(this.geos.unitDisc, runeMat);
    floorRune.rotation.x = -Math.PI * 0.5;
    floorRune.position.y = 0.1;

    const dome = new THREE.Mesh(this.geos.unitDome, domeMat);
    root.add(outerRing, floorRune, dome);

    const petals: THREE.Mesh[] = [];
    for (let k = 0; k < 8; k++) {
      const m = new THREE.Mesh(this.geos.octaShard, petalMat);
      m.scale.set(0.8, 1.4, 0.3);
      root.add(m);
      petals.push(m);
    }

    return {
      dur,
      tick: (age, dt, u) => {
        const ease = 1 - Math.exp(-u * 5.8);
        const fade = smoothstep(0, 0.1, u) * Math.pow(1 - smoothstep(0.55, 1.0, u), 1.5);
        const r = sc * lerp(0.5, 4.6, ease);

        outerRing.scale.setScalar(r);
        floorRune.scale.setScalar(r);
        floorRune.rotation.z += dt * 1.4;
        dome.scale.setScalar(r * 0.85);

        this.setOpacity(ringMat, fade * 0.94);
        this.setOpacity(runeMat, fade * 0.9);
        this.setOpacity(domeMat, fade * 0.65);
        this.setOpacity(petalMat, fade * 0.96);

        for (let k = 0; k < petals.length; k++) {
          const a = (k / petals.length) * Math.PI * 2 + age * 1.6;
          petals[k].position.set(Math.cos(a) * r * 0.78, (0.35 + u * 2.6) * sc, Math.sin(a) * r * 0.78);
          petals[k].rotation.set(age * 4 + k, -a, age * 3);
        }
      },
    };
  }

  // ============================================================================
  // 9F. Cinder Cluster (`cinder_cluster`)
  // ============================================================================
  private buildCinderClusterEffect(
    root: THREE.Group,
    mats: THREE.Material[],
    yaw: number,
    sc: number,
    cr: number,
    cg: number,
    cb: number,
  ): { dur: number; tick: (age: number, dt: number, u: number) => void } {
    const dur = 1.02;
    root.rotation.y = yaw;

    const emberRim = this.rgb(lerp(cr, 1.0, 0.5), lerp(cg, 0.45, 0.5), lerp(cb, 0.12, 0.5));
    const coreMat = this.trackCrystal(mats, this.darkBody(0.55, 0.16, 0.06, 0.22), emberRim);
    const ringMat = this.trackSlash(mats, emberRim, this.darkCore(0.45, 0.12, 0.05), { wrap: true });

    interface Bomblet {
      orb: THREE.Mesh;
      ring: THREE.Mesh;
      tx: number;
      tz: number;
      peakH: number;
      detAt: number;
    }
    const bomblets: Bomblet[] = [];
    for (let k = 0; k < 6; k++) {
      const a = ((k - 2.5) / 5) * 1.45;
      const dist = (2.8 + (k % 3) * 1.65) * sc;
      const orb = new THREE.Mesh(this.geos.octaShard, coreMat);
      const ring = new THREE.Mesh(this.geos.unitTorus, ringMat);
      ring.rotation.x = Math.PI * 0.5;
      ring.position.set(Math.sin(a) * dist, 0.14, -Math.cos(a) * dist);
      ring.visible = false;
      root.add(orb, ring);
      bomblets.push({
        orb,
        ring,
        tx: Math.sin(a) * dist,
        tz: -Math.cos(a) * dist,
        peakH: (2.2 + (k % 2) * 0.9) * sc,
        detAt: 0.34 + (k % 3) * 0.08,
      });
    }

    return {
      dur,
      tick: (age, _dt, u) => {
        this.setOpacity(coreMat, Math.pow(1 - u, 1.35));
        this.setOpacity(ringMat, Math.pow(1 - u, 1.45) * 0.95);

        for (let k = 0; k < bomblets.length; k++) {
          const b = bomblets[k];
          if (u < b.detAt) {
            const fu = u / b.detAt;
            b.orb.visible = true;
            b.orb.position.set(b.tx * fu, 1.1 * sc * (1 - fu) + Math.sin(fu * Math.PI) * b.peakH, b.tz * fu);
            b.orb.rotation.set(age * 10 + k, age * 8, 0);
            b.orb.scale.setScalar(sc * 1.15);
            b.ring.visible = false;
          } else {
            const du = clamp((u - b.detAt) / (1 - b.detAt), 0, 1);
            const ease = 1 - Math.exp(-du * 7.5);
            b.orb.visible = du < 0.35;
            if (b.orb.visible) {
              b.orb.position.set(b.tx, 0.35 * sc, b.tz);
              b.orb.scale.setScalar(sc * lerp(2.2, 0.2, du / 0.35));
            }
            b.ring.visible = true;
            b.ring.scale.setScalar(sc * lerp(0.35, 2.45, ease));
          }
        }
      },
    };
  }

  // ============================================================================
  // 9G. Pack Execute (`pack_execute`)
  // ============================================================================
  private buildPackExecuteEffect(
    root: THREE.Group,
    mats: THREE.Material[],
    yaw: number,
    sc: number,
    cr: number,
    cg: number,
    cb: number,
  ): { dur: number; tick: (age: number, dt: number, u: number) => void } {
    const dur = 1.15;
    root.rotation.y = yaw;

    const goldEdge = this.rgb(lerp(cr, 1.0, 0.55), lerp(cg, 0.78, 0.55), lerp(cb, 0.22, 0.55));
    const darkInk = this.darkCore(0.45, 0.32, 0.08);
    const beaconMat = this.trackBeam(mats, goldEdge, this.darkBody(0.65, 0.45, 0.12, 0.3));
    const ringMat = this.trackSlash(mats, goldEdge, darkInk, { wrap: true });
    const runeMat = this.trackRune(mats, goldEdge, darkInk, { style: 0 });
    const slashMat = this.trackSlash(mats, this.rgb(1.0, 0.82, 0.28), darkInk);

    const pillar = new THREE.Mesh(this.geos.hexBeaconY, beaconMat);
    pillar.name = 'packCommandBeacon';
    const outerRing = new THREE.Mesh(this.geos.unitTorus, ringMat);
    outerRing.rotation.x = Math.PI * 0.5;
    outerRing.position.y = 0.16;
    const innerRing = new THREE.Mesh(this.geos.thinTorus, ringMat);
    innerRing.rotation.x = Math.PI * 0.5;
    innerRing.position.y = 0.22;
    const floorRune = new THREE.Mesh(this.geos.unitDisc, runeMat);
    floorRune.rotation.x = -Math.PI * 0.5;
    floorRune.position.y = 0.1;
    root.add(pillar, outerRing, innerRing, floorRune);

    const slashes: THREE.Group[] = [];
    for (let k = 0; k < 4; k++) {
      const sg = new THREE.Group();
      const arc = new THREE.Mesh(this.geos.slashOuter, slashMat);
      arc.rotation.z = k % 2 === 0 ? 0.52 : -0.52;
      sg.add(arc);
      root.add(sg);
      slashes.push(sg);
    }

    return {
      dur,
      tick: (age, dt, u) => {
        const inA = smoothstep(0, 0.1, u);
        const outA = 1 - smoothstep(0.68, 1.0, u);
        const alpha = inA * outA;

        const rad = sc * lerp(1.4, 0.42, smoothstep(0.15, 0.9, u));
        pillar.scale.set(rad, 12.5 * sc * inA, rad);
        pillar.rotation.y += dt * 3.5;

        const outR = sc * lerp(0.8, 4.2, 1 - Math.exp(-u * 6.5));
        outerRing.scale.setScalar(outR);
        floorRune.scale.setScalar(outR);
        innerRing.scale.setScalar(sc * lerp(3.4, 1.1, 1 - Math.exp(-u * 6.0)));
        outerRing.rotation.z += dt * 2.8;
        innerRing.rotation.z -= dt * 4.2;

        const snap = 1 - Math.exp(-u * 9.5);
        const slashR = sc * lerp(4.2, 0.65, snap);
        for (let k = 0; k < slashes.length; k++) {
          const a = (k / 4) * Math.PI * 2 + age * 2.2;
          slashes[k].position.set(Math.cos(a) * slashR, (1.1 + (k % 2) * 0.45) * sc, Math.sin(a) * slashR);
          slashes[k].rotation.y = -a + Math.PI * 0.5;
          slashes[k].scale.setScalar(sc * 0.55 * (1 - u * 0.3));
        }

        this.setOpacity(beaconMat, alpha * 0.88);
        this.setOpacity(ringMat, alpha * 0.92);
        this.setOpacity(runeMat, alpha * 0.86);
        this.setOpacity(slashMat, alpha * 0.96);
      },
    };
  }

  // ============================================================================
  // 10A. Gale Vault (`gale_vault`) — Dark-Core Rising Cyan Spiral Wind-Rings & Jets
  // ============================================================================
  private buildGaleVaultEffect(
    root: THREE.Group,
    mats: THREE.Material[],
    yaw: number,
    sc: number,
    cr: number,
    cg: number,
    cb: number,
  ): { dur: number; tick: (age: number, dt: number, u: number) => void } {
    const dur = 0.95;
    root.rotation.y = yaw;

    const cyanEdge = this.rgb(lerp(cr, 0.25, 0.55), lerp(cg, 0.94, 0.55), lerp(cb, 1.0, 0.55));
    const darkTeal = this.darkCore(0.06, 0.32, 0.42);
    const ringMat = this.trackSlash(mats, cyanEdge, darkTeal, { wrap: true });
    const spiralMat = this.trackSlash(mats, cyanEdge, darkTeal);
    const jetMat = this.trackSlash(mats, this.rgb(0.55, 0.98, 1.0), darkTeal);

    const spiralRing0 = new THREE.Mesh(this.geos.unitTorus, ringMat);
    spiralRing0.name = 'galeSpiralRing0';
    spiralRing0.rotation.set(Math.PI * 0.5 + 0.16, 0, 0);

    const spiralRing1 = new THREE.Mesh(this.geos.thinTorus, ringMat);
    spiralRing1.name = 'galeSpiralRing1';
    spiralRing1.rotation.set(Math.PI * 0.5 - 0.18, 0.4, 0);

    const spiralRib0 = new THREE.Mesh(this.geos.windSpiral, spiralMat);
    spiralRib0.name = 'galeSpiralRibbon0';
    const spiralRib1 = new THREE.Mesh(this.geos.windSpiral, spiralMat);
    spiralRib1.name = 'galeSpiralRibbon1';
    spiralRib1.rotation.y = Math.PI;

    const launchRing = new THREE.Mesh(this.geos.thickTorus, ringMat);
    launchRing.name = 'galeLaunchRing';
    launchRing.rotation.x = Math.PI * 0.5;
    launchRing.position.y = 0.14 * sc;

    root.add(spiralRing0, spiralRing1, spiralRib0, spiralRib1, launchRing);

    const jets: THREE.Group[] = [];
    for (let k = 0; k < 3; k++) {
      const jg = new THREE.Group();
      jg.name = `galeJetCrescent${k}`;
      const arc = new THREE.Mesh(this.geos.windCrescent, jetMat);
      arc.rotation.set(Math.PI * 0.46, 0, Math.PI * 0.5);
      jg.add(arc);
      root.add(jg);
      jets.push(jg);
    }

    return {
      dur,
      tick: (age, dt, u) => {
        const ease = 1 - Math.exp(-u * 7.8);
        const fade = smoothstep(0, 0.08, u) * Math.pow(1 - smoothstep(0.45, 1.0, u), 1.45);

        spiralRing0.position.y = sc * lerp(0.2, 4.4, ease);
        spiralRing1.position.y = sc * lerp(0.65, 5.2, ease);
        spiralRing0.scale.setScalar(sc * lerp(0.7, 3.3, ease));
        spiralRing1.scale.setScalar(sc * lerp(0.45, 2.55, ease));
        spiralRing0.rotation.z += dt * 11.5;
        spiralRing1.rotation.z -= dt * 14.5;

        spiralRib0.rotation.y += dt * 10.5;
        spiralRib1.rotation.y -= dt * 12.0;
        const ribScaleY = sc * lerp(0.35, 1.25, ease);
        spiralRib0.scale.set(sc * lerp(0.75, 1.35, ease), ribScaleY, sc * lerp(0.75, 1.35, ease));
        spiralRib1.scale.set(sc * lerp(0.65, 1.15, ease), ribScaleY * 1.1, sc * lerp(0.65, 1.15, ease));

        launchRing.scale.setScalar(sc * lerp(0.6, 4.4, ease));

        for (let k = 0; k < jets.length; k++) {
          const ang = (k / 3) * Math.PI * 2 + age * 4.2;
          const jRad = sc * lerp(0.75, 1.95, ease);
          const jY = sc * lerp(0.25, 4.9 + k * 0.35, ease);
          jets[k].position.set(Math.cos(ang) * jRad, jY, Math.sin(ang) * jRad);
          jets[k].rotation.y = -ang + Math.PI * 0.5;
          jets[k].scale.setScalar(sc * lerp(0.55, 1.28, ease));
        }

        this.setOpacity(ringMat, fade * 0.94);
        this.setOpacity(spiralMat, fade * 0.92);
        this.setOpacity(jetMat, fade * 0.96);
      },
    };
  }

  // ============================================================================
  // 10B. Stone Bulwark (`stone_bulwark`) — 7 Faceted Basalt Spires + Golden Fortify Seal
  // ============================================================================
  private buildStoneBulwarkEffect(
    root: THREE.Group,
    mats: THREE.Material[],
    yaw: number,
    sc: number,
    cr: number,
    cg: number,
    cb: number,
  ): { dur: number; tick: (age: number, dt: number, u: number) => void } {
    const dur = 1.65;
    root.rotation.y = yaw;

    const goldRim = this.rgb(lerp(cr, 1.0, 0.55), lerp(cg, 0.78, 0.55), lerp(cb, 0.24, 0.55));
    const basaltBody = this.darkBody(0.32, 0.26, 0.2, 0.22);
    const darkEarth = this.darkCore(0.35, 0.24, 0.1);

    const spireMat = this.trackCrystal(mats, basaltBody, goldRim);
    const goldRingMat = this.trackSlash(mats, goldRim, darkEarth, { wrap: true });
    const arcMat = this.trackSlash(mats, goldRim, darkEarth);
    const runeMat = this.trackRune(mats, goldRim, darkEarth, { style: 2 });

    const spireCount = 7;
    const spires: { mesh: THREE.Mesh; delay: number; maxH: number; maxW: number }[] = [];
    const arcHalfSpan = (72 * Math.PI) / 180;
    const wallRadius = 3.4 * sc;

    for (let k = 0; k < spireCount; k++) {
      const frac = k / (spireCount - 1);
      const a = (frac - 0.5) * 2 * arcHalfSpan;
      const distFromCenter = Math.abs(k - 3);
      const sx = Math.sin(a) * wallRadius;
      const sz = -Math.cos(a) * wallRadius;

      const sp = new THREE.Mesh(this.geos.spire, spireMat);
      sp.name = `bulwarkSpire${k}`;
      sp.position.set(sx, 0, sz);
      const lean = 0.14 + distFromCenter * 0.035;
      sp.rotation.set(-Math.cos(a) * lean, -a, -Math.sin(a) * lean);
      root.add(sp);
      spires.push({
        mesh: sp,
        delay: distFromCenter * 0.035,
        maxH: sc * (1.48 - distFromCenter * 0.14),
        maxW: sc * (1.28 - distFromCenter * 0.07),
      });
    }

    const wallCrest = new THREE.Mesh(this.geos.crescentOuter, arcMat);
    wallCrest.name = 'bulwarkWallCrest';
    wallCrest.position.y = 0.14 * sc;
    wallCrest.scale.setScalar(1.65 * sc);
    root.add(wallCrest);

    const fortifyRune = new THREE.Mesh(this.geos.unitDisc, runeMat);
    fortifyRune.rotation.x = -Math.PI * 0.5;
    fortifyRune.position.y = 0.09 * sc;
    root.add(fortifyRune);

    const fortifyRing = new THREE.Mesh(this.geos.thickTorus, goldRingMat);
    fortifyRing.name = 'bulwarkFortifyRing';
    fortifyRing.rotation.x = Math.PI * 0.5;
    fortifyRing.position.y = 0.22 * sc;

    const fortifyInner = new THREE.Mesh(this.geos.thinTorus, goldRingMat);
    fortifyInner.name = 'bulwarkFortifyInner';
    fortifyInner.rotation.x = Math.PI * 0.5;
    fortifyInner.position.y = 1.12 * sc;

    root.add(fortifyRing, fortifyInner);

    return {
      dur,
      tick: (_age, dt, u) => {
        const outFade = 1 - smoothstep(0.76, 1.0, u);
        const inA = smoothstep(0, 0.08, u);

        this.setOpacity(spireMat, smoothstep(0, 0.06, u) * outFade * 0.98);
        this.setOpacity(goldRingMat, inA * outFade * 0.96);
        this.setOpacity(arcMat, smoothstep(0, 0.1, u) * outFade * 0.88);
        this.setOpacity(runeMat, inA * outFade * 0.86);

        const ringEase = 1 - Math.exp(-u * 9.5);
        const r = sc * lerp(0.8, 3.6, ringEase);
        fortifyRing.scale.setScalar(r);
        fortifyRune.scale.setScalar(r * 1.05);
        fortifyInner.scale.setScalar(sc * lerp(0.6, 2.25, ringEase));
        fortifyRing.rotation.z += dt * 1.9;
        fortifyInner.rotation.z -= dt * 3.1;

        for (let k = 0; k < spires.length; k++) {
          const sp = spires[k];
          const su = clamp((u - sp.delay) / (1 - sp.delay), 0, 1);
          const erupt = 1 - Math.exp(-su * 16);
          const retract = smoothstep(0.78, 1.0, su);
          const hScale = lerp(0.04, sp.maxH, erupt) * lerp(1.0, 0.18, retract);
          sp.mesh.visible = su > 0;
          sp.mesh.scale.set(sp.maxW, Math.max(0.04, hScale), sp.maxW);
        }
      },
    };
  }

  // ============================================================================
  // 10C. Ember Brand (`ember_brand`) — Faceted Molten Brand + Rune + Shockwave
  // ============================================================================
  private buildEmberBrandEffect(
    root: THREE.Group,
    mats: THREE.Material[],
    sc: number,
    cr: number,
    cg: number,
    cb: number,
  ): { dur: number; tick: (age: number, dt: number, u: number) => void } {
    const detonateAt = 2.0;
    const dur = 2.65;

    const emberRim = this.rgb(lerp(cr, 1.0, 0.55), lerp(cg, 0.42, 0.55), lerp(cb, 0.1, 0.55));
    const goldRim = this.rgb(1.0, 0.78, 0.25);
    const charCore = this.darkCore(0.45, 0.12, 0.04);

    const brandMat = this.trackCrystal(mats, this.darkBody(0.55, 0.18, 0.06, 0.24), emberRim);
    const coreMat = this.trackSlash(mats, goldRim, charCore);
    const haloMat = this.trackSlash(mats, emberRim, charCore, { wrap: true });
    const sigilMat = this.trackRune(mats, emberRim, charCore, { style: 0 });
    const shockMat = this.trackSlash(mats, goldRim, charCore, { wrap: true });
    const domeMat = this.trackBeam(mats, emberRim, this.darkBody(0.65, 0.18, 0.05, 0.28), { shellMode: true });
    const sparkMat = this.trackCrystal(mats, this.darkBody(0.6, 0.24, 0.06, 0.25), goldRim);

    const brandGroup = new THREE.Group();
    brandGroup.name = 'emberBrandStar';
    brandGroup.position.set(0, 2.65 * sc, 0);

    const starBody = new THREE.Mesh(this.geos.fourPointStar, brandMat);
    const starGlint = new THREE.Mesh(this.geos.glintStar, coreMat);
    starGlint.scale.setScalar(0.68);
    const brandHalo = new THREE.Mesh(this.geos.thinTorus, haloMat);
    brandHalo.name = 'emberBrandHalo';
    brandHalo.scale.setScalar(1.65);
    brandGroup.add(starBody, starGlint, brandHalo);
    root.add(brandGroup);

    const groundSigil = new THREE.Mesh(this.geos.unitDisc, sigilMat);
    groundSigil.name = 'emberGroundSigil';
    groundSigil.rotation.x = -Math.PI * 0.5;
    groundSigil.position.y = 0.12 * sc;
    root.add(groundSigil);

    const shockRing0 = new THREE.Mesh(this.geos.thickTorus, shockMat);
    shockRing0.name = 'emberShockRing0';
    shockRing0.rotation.x = Math.PI * 0.5;
    shockRing0.position.y = 0.25 * sc;
    shockRing0.visible = false;

    const shockRing1 = new THREE.Mesh(this.geos.unitTorus, shockMat);
    shockRing1.name = 'emberShockRing1';
    shockRing1.rotation.x = Math.PI * 0.5;
    shockRing1.position.y = 1.2 * sc;
    shockRing1.visible = false;

    const blastDome = new THREE.Mesh(this.geos.unitDome, domeMat);
    blastDome.name = 'emberBlastDome';
    blastDome.visible = false;

    root.add(shockRing0, shockRing1, blastDome);

    const sparks: THREE.Mesh[] = [];
    for (let k = 0; k < 6; k++) {
      const sp = new THREE.Mesh(this.geos.octaShard, sparkMat);
      sp.name = `emberSpark${k}`;
      sp.visible = false;
      root.add(sp);
      sparks.push(sp);
    }

    return {
      dur,
      tick: (age, dt) => {
        if (age < detonateAt) {
          const p = clamp(age / detonateAt, 0, 1);
          const pop = 1 - Math.exp(-age * 10);
          const pulseFreq = 7.0 + p * 18.0;
          const pulse = 1 + Math.sin(age * pulseFreq) * (0.12 + p * 0.18);

          brandGroup.visible = true;
          brandGroup.position.y = sc * (2.65 + Math.sin(age * 4.5) * 0.18 - p * 0.25);
          brandGroup.scale.setScalar(sc * pop * (0.95 + p * 0.35) * pulse);
          starBody.rotation.y += dt * (2.2 + p * 5.0);
          starGlint.rotation.z -= dt * (3.4 + p * 6.5);
          brandHalo.rotation.x += dt * 2.8;
          brandHalo.rotation.y += dt * 3.5;

          groundSigil.visible = true;
          groundSigil.scale.setScalar(sc * lerp(1.2, 3.8, pop) * (0.92 + 0.08 * pulse));
          groundSigil.rotation.z += dt * (1.8 + p * 3.5);

          brandMat.uniforms.uProgress.value = p * 0.25;
          coreMat.uniforms.uProgress.value = p * 0.2;
          haloMat.uniforms.uProgress.value = p * 0.2;
          sigilMat.uniforms.uProgress.value = p * 0.25;
          this.setOpacity(brandMat, 0.96 * pop);
          this.setOpacity(coreMat, pop * 0.95);
          this.setOpacity(haloMat, 0.88 * pop);
          this.setOpacity(sigilMat, 0.9 * pop);

          shockRing0.visible = false;
          shockRing1.visible = false;
          blastDome.visible = false;
          for (let k = 0; k < sparks.length; k++) sparks[k].visible = false;
        } else {
          const p = clamp((age - detonateAt) / (dur - detonateAt), 0, 1);
          const ease = 1 - Math.exp(-p * 7.6);
          const fade = Math.pow(1 - p, 1.55);
          const flash = Math.exp(-p * 7.5);

          brandGroup.visible = p < 0.72;
          brandGroup.scale.setScalar(sc * lerp(1.6, 5.4, ease));
          starBody.rotation.y += dt * 12;
          starGlint.rotation.z -= dt * 15;

          brandMat.uniforms.uProgress.value = p;
          coreMat.uniforms.uProgress.value = p;
          coreMat.uniforms.uFlash.value = flash;
          haloMat.uniforms.uProgress.value = p;
          this.setOpacity(brandMat, Math.pow(1 - p, 1.9));
          this.setOpacity(coreMat, fade);
          this.setOpacity(haloMat, fade * 0.82);

          groundSigil.visible = p < 0.5;
          groundSigil.scale.setScalar(sc * lerp(3.8, 7.2, ease));
          sigilMat.uniforms.uProgress.value = clamp(p * 2, 0, 1);
          this.setOpacity(sigilMat, Math.pow(1 - p / 0.5, 1.4) * 0.85);

          shockRing0.visible = true;
          shockRing1.visible = true;
          blastDome.visible = true;
          shockRing0.scale.setScalar(sc * lerp(0.9, 7.8, ease));
          shockRing1.scale.setScalar(sc * lerp(0.6, 6.2, ease));
          shockRing0.rotation.z += dt * 4.5;
          shockRing1.rotation.z -= dt * 5.2;
          blastDome.scale.setScalar(sc * lerp(0.7, 5.2, ease));

          shockMat.uniforms.uProgress.value = p;
          shockMat.uniforms.uFlash.value = flash;
          domeMat.uniforms.uProgress.value = p;
          this.setOpacity(shockMat, fade * 0.96);
          this.setOpacity(domeMat, Math.pow(1 - p, 1.75) * 0.78);
          this.setOpacity(sparkMat, fade);

          for (let k = 0; k < sparks.length; k++) {
            const a = (k / sparks.length) * Math.PI * 2 + 0.3;
            const r = sc * lerp(0.8, 6.6, ease);
            const sp = sparks[k];
            sp.visible = true;
            sp.position.set(Math.cos(a) * r, sc * (1.8 + Math.sin(p * Math.PI) * 2.2), Math.sin(a) * r);
            sp.rotation.set(age * 11 + k, age * 9, 0);
            sp.scale.setScalar(sc * lerp(1.3, 0.3, p));
          }
        }
      },
    };
  }

  // ============================================================================
  // 10D. Briar Whip (`briar_whip`) — Emerald Plasma Tether + Faceted Thorn Tip
  // ============================================================================
  private buildBriarWhipEffect(
    root: THREE.Group,
    mats: THREE.Material[],
    dir: THREE.Vector3,
    sc: number,
    cr: number,
    cg: number,
    cb: number,
  ): { dur: number; tick: (age: number, dt: number, u: number) => void } {
    const dur = 0.95;
    const maxLen = 13.5 * sc;
    this.setQuatFromNegZ(this.tmpQuat, dir);
    root.quaternion.copy(this.tmpQuat);

    const emerald = this.rgb(lerp(cr, 0.18, 0.55), lerp(cg, 0.96, 0.55), lerp(cb, 0.38, 0.55));
    const darkBriar = this.darkBody(0.08, 0.36, 0.14, 0.24);
    const beamMat = this.trackBeam(mats, emerald, darkBriar);
    const thornMat = this.trackBeam(mats, this.rgb(0.45, 1.0, 0.52), emerald);
    const tipMat = this.trackCrystal(mats, darkBriar, emerald);
    const ringMat = this.trackSlash(mats, emerald, this.darkCore(0.06, 0.35, 0.14), { wrap: true });

    const whipBeam = new THREE.Mesh(this.geos.beamCylZ, beamMat);
    whipBeam.name = 'briarWhipBeam';
    const thornyHelix = new THREE.Mesh(this.geos.helixTether, thornMat);
    thornyHelix.name = 'briarThornyHelix';

    const thornTip = new THREE.Mesh(this.geos.spire, tipMat);
    thornTip.name = 'briarThornTip';
    thornTip.rotation.x = -Math.PI * 0.5;
    root.add(whipBeam, thornyHelix, thornTip);

    const vineRings: THREE.Mesh[] = [];
    for (let i = 0; i < 3; i++) {
      const vr = new THREE.Mesh(i === 0 ? this.geos.thickTorus : this.geos.unitTorus, ringMat);
      vr.name = `briarVineRing${i}`;
      root.add(vr);
      vineRings.push(vr);
    }

    return {
      dur,
      tick: (age, dt, u) => {
        const lashOut = smoothstep(0, 0.22, u);
        const pullBack = smoothstep(0.24, 0.96, u);
        const curLen = Math.max(0.4 * sc, maxLen * lashOut * lerp(1.0, 0.22, pullBack));
        const crackWave = Math.sin(age * 46) * 0.28 * sc * (1 - pullBack);
        const fade = smoothstep(0, 0.05, u) * Math.pow(1 - smoothstep(0.62, 1.0, u), 1.5);

        const rad = sc * lerp(0.22, 0.08, u);
        whipBeam.position.set(crackWave * 0.35, 0, 0);
        whipBeam.scale.set(rad, rad, curLen);

        thornyHelix.position.set(crackWave * 0.35, 0, 0);
        thornyHelix.scale.set(sc * 0.95, sc * 0.95, curLen);
        thornyHelix.rotation.z -= dt * 15.0;

        thornTip.position.set(crackWave * 0.5, 0, -curLen);
        thornTip.scale.set(sc * 0.72, sc * 0.55, sc * 0.72);
        thornTip.rotation.z += dt * 12.0;

        for (let i = 0; i < vineRings.length; i++) {
          const ringStartFrac = 0.95 - i * 0.16;
          const zDist = maxLen * lerp(ringStartFrac * lashOut, 0.08 + i * 0.05, pullBack);
          const vr = vineRings[i];
          vr.position.set(0, 0, -zDist);
          const snapR = sc * lerp(1.65 - i * 0.18, 0.42, pullBack);
          vr.scale.setScalar(snapR);
          vr.rotation.z += dt * (i % 2 === 0 ? 11 : -13);
        }

        this.setOpacity(beamMat, fade);
        this.setOpacity(thornMat, fade * 0.95);
        this.setOpacity(tipMat, fade);
        this.setOpacity(ringMat, fade * 0.96);
      },
    };
  }

  // ============================================================================
  // 10E. Frost Ring (`frost_ring`) — 12 Faceted Ice Spires + Procedural Hex Rune Floor
  // ============================================================================
  private buildFrostRingEffect(
    root: THREE.Group,
    mats: THREE.Material[],
    sc: number,
    cr: number,
    cg: number,
    cb: number,
  ): { dur: number; tick: (age: number, dt: number, u: number) => void } {
    const dur = 1.45;
    const maxRadius = 8.0 * sc;

    const frostRim = this.rgb(lerp(cr, 0.38, 0.55), lerp(cg, 0.88, 0.55), lerp(cb, 1.0, 0.55));
    const iceBody = this.darkBody(0.14, 0.36, 0.58, 0.28);
    const frostInk = this.darkCore(0.08, 0.28, 0.5);

    const iceMat = this.trackCrystal(mats, iceBody, frostRim);
    const runeMat = this.trackRune(mats, frostRim, frostInk, { style: 1 });
    const hexMat = this.trackSlash(mats, frostRim, frostInk, { wrap: true });
    const starMat = this.trackSlash(mats, this.rgb(0.68, 0.96, 1.0), frostInk);

    const hexHalo = new THREE.Group();
    hexHalo.name = 'frostHexHalo';
    hexHalo.position.y = 0.12 * sc;

    const frostRuneFloor = new THREE.Mesh(this.geos.unitDisc, runeMat);
    frostRuneFloor.name = 'frostRuneFloor';
    frostRuneFloor.rotation.x = -Math.PI * 0.5;

    const hexOuter = new THREE.Mesh(this.geos.hexTorus, hexMat);
    hexOuter.rotation.x = Math.PI * 0.5;
    const hexInner = new THREE.Mesh(this.geos.hexTorus, hexMat);
    hexInner.name = 'frostHexInner';
    hexInner.rotation.x = Math.PI * 0.5;
    hexInner.scale.setScalar(0.62);
    const snowflake = new THREE.Mesh(this.geos.starPoly, starMat);
    snowflake.scale.setScalar(0.21);

    hexHalo.add(frostRuneFloor, hexOuter, hexInner, snowflake);
    root.add(hexHalo);

    const shockRim = new THREE.Mesh(this.geos.thinTorus, hexMat);
    shockRim.name = 'frostShockRing';
    shockRim.rotation.x = Math.PI * 0.5;
    shockRim.position.y = 0.24 * sc;
    root.add(shockRim);

    const spireCount = 12;
    const spires: { mesh: THREE.Mesh; angle: number; heightK: number; widthK: number }[] = [];
    for (let k = 0; k < spireCount; k++) {
      const a = (k / spireCount) * Math.PI * 2;
      const m = new THREE.Mesh(this.geos.spire, iceMat);
      m.name = `frostIcicleSpire${k}`;
      const tilt = 0.26;
      m.rotation.set(Math.sin(a) * tilt, -a, -Math.cos(a) * tilt);
      root.add(m);
      spires.push({
        mesh: m,
        angle: a,
        heightK: sc * (0.95 + (k % 3) * 0.26),
        widthK: sc * (0.68 + (k % 2) * 0.16),
      });
    }

    return {
      dur,
      tick: (_age, dt, u) => {
        const exp = 1 - Math.exp(-u * 6.2);
        const curR = lerp(0.8 * sc, maxRadius, exp);
        const fade = smoothstep(0, 0.08, u) * Math.pow(1 - smoothstep(0.62, 1.0, u), 1.45);

        hexHalo.scale.setScalar(curR);
        hexHalo.rotation.y += dt * 0.75;
        hexInner.rotation.z -= dt * 1.9;
        shockRim.scale.setScalar(curR * 1.03);

        const spireErupt = smoothstep(0.02, 0.2, u);
        const spireSublime = 1 - smoothstep(0.68, 1.0, u);
        for (let k = 0; k < spires.length; k++) {
          const sp = spires[k];
          sp.mesh.position.set(Math.cos(sp.angle) * curR, 0, Math.sin(sp.angle) * curR);
          const h = Math.max(0.05, sp.heightK * spireErupt * lerp(0.2, 1.0, spireSublime));
          sp.mesh.scale.set(sp.widthK, h, sp.widthK);
        }

        this.setOpacity(iceMat, fade * 0.96);
        this.setOpacity(runeMat, fade * 0.92);
        this.setOpacity(hexMat, fade * 0.9);
        this.setOpacity(starMat, fade * 0.92);
      },
    };
  }

  // ============================================================================
  // 10F. Quicksand Sink (`quicksand_sink`) — 3.0s Desert Vortex + Rune Sinkhole
  // ============================================================================
  private buildQuicksandSinkEffect(
    root: THREE.Group,
    mats: THREE.Material[],
    sc: number,
    cr: number,
    cg: number,
    cb: number,
  ): { dur: number; tick: (age: number, dt: number, u: number) => void } {
    const dur = 3.0;

    const desertGold = this.rgb(lerp(cr, 0.96, 0.55), lerp(cg, 0.72, 0.55), lerp(cb, 0.24, 0.55));
    const bronzeBody = this.darkBody(0.48, 0.32, 0.1, 0.24);
    const darkSand = this.darkCore(0.42, 0.26, 0.08);

    const outerMat = this.trackBeam(mats, desertGold, bronzeBody, { shellMode: true });
    const innerMat = this.trackBeam(mats, this.rgb(1.0, 0.85, 0.42), desertGold, { shellMode: true });
    const sinkRuneMat = this.trackRune(mats, desertGold, darkSand, { style: 2 });
    const gritRingMat = this.trackSlash(mats, desertGold, darkSand, { wrap: true });
    const gritMat = this.trackCrystal(mats, bronzeBody, desertGold);

    const funnelOuter = new THREE.Mesh(this.geos.sandFunnel, outerMat);
    funnelOuter.name = 'quicksandFunnelOuter';
    const funnelInner = new THREE.Mesh(this.geos.sandFunnel, innerMat);
    funnelInner.name = 'quicksandFunnelInner';

    const sinkDisc = new THREE.Mesh(this.geos.unitDisc, sinkRuneMat);
    sinkDisc.name = 'quicksandSinkDisc';
    sinkDisc.rotation.x = -Math.PI * 0.5;
    sinkDisc.position.y = 0.1 * sc;

    root.add(funnelOuter, funnelInner, sinkDisc);

    const gritRings: THREE.Mesh[] = [];
    for (let i = 0; i < 4; i++) {
      const r = new THREE.Mesh(i % 2 === 0 ? this.geos.unitTorus : this.geos.thinTorus, gritRingMat);
      r.name = `quicksandGritRing${i}`;
      r.rotation.x = Math.PI * 0.5;
      root.add(r);
      gritRings.push(r);
    }

    const gritMotes: THREE.Mesh[] = [];
    for (let k = 0; k < 8; k++) {
      const m = new THREE.Mesh(this.geos.octaShard, gritMat);
      m.name = `quicksandGrit${k}`;
      root.add(m);
      gritMotes.push(m);
    }

    return {
      dur,
      tick: (age, dt, u) => {
        const inA = smoothstep(0, 0.1, u);
        const outA = 1 - smoothstep(0.84, 1.0, u);
        const alpha = inA * outA;
        const flare = lerp(0.5, 1.48, 1 - Math.exp(-age * 4.5));

        funnelOuter.rotation.y += dt * 5.8;
        funnelInner.rotation.y -= dt * 8.6;
        funnelOuter.scale.set(sc * flare, sc * (0.72 + 0.16 * Math.sin(age * 4.2)), sc * flare);
        funnelInner.scale.set(sc * flare * 0.62, sc * (0.85 + 0.14 * Math.cos(age * 5.1)), sc * flare * 0.62);

        sinkDisc.scale.setScalar(sc * flare * 2.9);
        sinkDisc.rotation.z -= dt * 2.2;

        for (let i = 0; i < gritRings.length; i++) {
          const cycle = (age * 0.85 + i * 0.25) % 1;
          const r = gritRings[i];
          r.position.y = sc * (0.14 + cycle * 3.8);
          r.scale.setScalar(sc * lerp(1.15, 4.1, cycle) * inA);
          r.rotation.z += dt * (i % 2 === 0 ? 5.2 : -6.4);
        }

        for (let k = 0; k < gritMotes.length; k++) {
          const h = (age * 0.72 + k / gritMotes.length) % 1;
          const ang = age * 7.2 + k * GOLDEN_ANGLE;
          const rad = sc * lerp(0.9, 3.7, h);
          gritMotes[k].position.set(Math.cos(ang) * rad, h * 3.9 * sc, Math.sin(ang) * rad);
          gritMotes[k].rotation.set(age * 6 + k, age * 8, 0);
          gritMotes[k].scale.setScalar(sc * 0.58 * Math.sin(h * Math.PI));
        }

        this.setOpacity(outerMat, alpha * 0.86);
        this.setOpacity(innerMat, alpha * 0.84);
        this.setOpacity(sinkRuneMat, alpha * 0.92);
        this.setOpacity(gritRingMat, alpha * 0.88);
        this.setOpacity(gritMat, alpha);
      },
    };
  }

  // ============================================================================
  // 10G. Tidal Surge (`tidal_surge`) — Abyssal Dark-Core Rolling Wave + Foam Arcs
  // ============================================================================
  private buildTidalSurgeEffect(
    root: THREE.Group,
    mats: THREE.Material[],
    yaw: number,
    sc: number,
    cr: number,
    cg: number,
    cb: number,
  ): { dur: number; tick: (age: number, dt: number, u: number) => void } {
    const dur = 1.25;
    const travelBlocks = 14.0 * sc;
    root.rotation.y = yaw;

    const azure = this.rgb(lerp(cr, 0.16, 0.55), lerp(cg, 0.72, 0.55), lerp(cb, 1.0, 0.55));
    const foamCyan = this.rgb(0.55, 0.96, 1.0);
    const abyssCore = this.darkCore(0.04, 0.22, 0.48, 0.1);

    const waveMat = this.trackSlash(mats, azure, abyssCore);
    const foamMat = this.trackSlash(mats, foamCyan, abyssCore);
    const wakeMat = this.trackSlash(mats, azure, abyssCore);
    const ringMat = this.trackSlash(mats, foamCyan, abyssCore, { wrap: true });

    const waveGroup = new THREE.Group();
    waveGroup.name = 'tidalWaveGroup';
    root.add(waveGroup);

    const waveCrest = new THREE.Mesh(this.geos.tidalWave, waveMat);
    waveCrest.name = 'tidalWaveCrest';
    waveGroup.add(waveCrest);

    const foamArcs: THREE.Mesh[] = [];
    const foamDefs: ReadonlyArray<readonly [number, number, number, number, number]> = [
      [0, 2.55, -0.75, 0.42, 1.45],
      [-1.95, 1.55, -0.25, 0.35, 1.05],
      [1.95, 1.55, -0.25, 0.35, 1.05],
    ];
    for (let k = 0; k < 3; k++) {
      const [fx, fy, fz, tiltX, fScale] = foamDefs[k];
      const arc = new THREE.Mesh(k === 0 ? this.geos.crescentCore : this.geos.windCrescent, foamMat);
      arc.name = `tidalFoamArc${k}`;
      arc.position.set(fx, fy, fz);
      arc.rotation.set(tiltX, 0, k === 1 ? 0.35 : k === 2 ? -0.35 : 0);
      arc.scale.setScalar(fScale);
      waveGroup.add(arc);
      foamArcs.push(arc);
    }

    const wakeRibbon = new THREE.Mesh(this.geos.fissureOuter, wakeMat);
    wakeRibbon.name = 'tidalWakeRibbon';
    wakeRibbon.position.y = 0.12 * sc;
    root.add(wakeRibbon);

    const sprayRing0 = new THREE.Mesh(this.geos.unitTorus, ringMat);
    sprayRing0.rotation.x = Math.PI * 0.5;
    sprayRing0.position.set(0, 0.16 * sc, -3.5 * sc);
    const sprayRing1 = new THREE.Mesh(this.geos.thinTorus, ringMat);
    sprayRing1.rotation.x = Math.PI * 0.5;
    sprayRing1.position.set(0, 0.16 * sc, -8.5 * sc);
    root.add(sprayRing0, sprayRing1);

    return {
      dur,
      tick: (age, dt, u) => {
        const travelEase = 1 - Math.pow(1 - u, 1.65);
        const dist = travelEase * travelBlocks;
        const fade = smoothstep(0, 0.08, u) * Math.pow(1 - smoothstep(0.68, 1.0, u), 1.45);
        const swell = lerp(0.55, 1.24, Math.sin(u * Math.PI * 0.85));

        waveGroup.position.set(0, 0, -dist);
        waveGroup.scale.set(sc * lerp(0.85, 1.22, travelEase), sc * swell, sc * lerp(0.85, 1.18, travelEase));
        waveCrest.rotation.x = Math.sin(age * 7.5) * 0.1 + u * 0.22;

        for (let k = 0; k < foamArcs.length; k++) {
          foamArcs[k].rotation.x += dt * (k === 0 ? 2.6 : 3.4);
        }

        wakeRibbon.scale.set(sc * 2.35, 1, Math.max(0.3, dist));

        const s0 = clamp((u - 0.12) / 0.88, 0, 1);
        const s1 = clamp((u - 0.34) / 0.66, 0, 1);
        sprayRing0.visible = s0 > 0;
        sprayRing1.visible = s1 > 0;
        sprayRing0.scale.setScalar(sc * lerp(0.6, 4.2, 1 - Math.exp(-s0 * 6.0)));
        sprayRing1.scale.setScalar(sc * lerp(0.6, 4.6, 1 - Math.exp(-s1 * 6.0)));

        this.setOpacity(waveMat, fade * 0.94);
        this.setOpacity(foamMat, fade);
        this.setOpacity(wakeMat, fade * 0.84);
        this.setOpacity(ringMat, fade * 0.88);
      },
    };
  }

  // ============================================================================
  // 10H. Bog Miasma (`bog_miasma`) — 4.0s Dark Toxic Plasma Double Dome + Mire Rune
  // ============================================================================
  private buildBogMiasmaEffect(
    root: THREE.Group,
    mats: THREE.Material[],
    sc: number,
    cr: number,
    cg: number,
    cb: number,
  ): { dur: number; tick: (age: number, dt: number, u: number) => void } {
    const dur = 4.0;

    const toxicGreen = this.rgb(lerp(cr, 0.24, 0.55), lerp(cg, 0.95, 0.55), lerp(cb, 0.28, 0.55));
    const acidLime = this.rgb(0.55, 1.0, 0.26);
    const mireDark = this.darkBody(0.08, 0.32, 0.1, 0.22);
    const mireCore = this.darkCore(0.06, 0.26, 0.08);

    const outerDomeMat = this.trackBeam(mats, toxicGreen, mireDark, { shellMode: true });
    const innerDomeMat = this.trackBeam(mats, acidLime, toxicGreen, { shellMode: true });
    const poolMat = this.trackRune(mats, toxicGreen, mireCore, { style: 2 });
    const ringMat = this.trackSlash(mats, toxicGreen, mireCore, { wrap: true });
    const moteMat = this.trackCrystal(mats, mireDark, acidLime);

    const outerDome = new THREE.Mesh(this.geos.unitDome, outerDomeMat);
    outerDome.name = 'bogMiasmaDomeOuter';
    const innerDome = new THREE.Mesh(this.geos.unitDome, innerDomeMat);
    innerDome.name = 'bogMiasmaDomeInner';

    const floorPool = new THREE.Mesh(this.geos.unitDisc, poolMat);
    floorPool.name = 'bogFloorPool';
    floorPool.rotation.x = -Math.PI * 0.5;
    floorPool.position.y = 0.1 * sc;

    const perimeterRing = new THREE.Mesh(this.geos.thickTorus, ringMat);
    perimeterRing.name = 'bogPerimeterRing';
    perimeterRing.rotation.x = Math.PI * 0.5;
    perimeterRing.position.y = 0.16 * sc;

    root.add(outerDome, innerDome, floorPool, perimeterRing);

    const motes: { mesh: THREE.Mesh; ang: number; rad: number; speed: number; phase: number }[] = [];
    for (let k = 0; k < 14; k++) {
      const m = new THREE.Mesh(this.geos.octaShard, moteMat);
      m.name = `bogAcidMote${k}`;
      root.add(m);
      motes.push({
        mesh: m,
        ang: k * GOLDEN_ANGLE,
        rad: (0.65 + (((k * 41) % 100) / 100) * 4.1) * sc,
        speed: 0.42 + (k % 4) * 0.11,
        phase: k / 14,
      });
    }

    return {
      dur,
      tick: (age, dt, u) => {
        const expand = 1 - Math.exp(-age * 4.2);
        const inA = smoothstep(0, 0.08, u);
        const outA = 1 - smoothstep(0.84, 1.0, u);
        const alpha = inA * outA;

        const billowOuter = 1 + Math.sin(age * 3.1) * 0.07;
        const billowInner = 1 + Math.cos(age * 4.2) * 0.09;
        const rOuter = sc * lerp(0.8, 5.5, expand) * billowOuter;
        const rInner = sc * lerp(0.55, 4.1, expand) * billowInner;

        outerDome.scale.set(rOuter, rOuter * (0.86 + 0.08 * Math.cos(age * 2.8)), rOuter);
        innerDome.scale.set(rInner, rInner * (0.94 + 0.08 * Math.sin(age * 3.7)), rInner);
        outerDome.rotation.y += dt * 0.55;
        innerDome.rotation.y -= dt * 0.95;

        floorPool.scale.setScalar(rOuter * 1.02);
        floorPool.rotation.z += dt * 0.65;
        perimeterRing.scale.setScalar(rOuter * 1.04);

        this.setOpacity(outerDomeMat, alpha * 0.62);
        this.setOpacity(innerDomeMat, alpha * 0.68);
        this.setOpacity(poolMat, alpha * 0.92);
        this.setOpacity(ringMat, alpha * 0.9);
        this.setOpacity(moteMat, alpha * 0.96);

        for (let k = 0; k < motes.length; k++) {
          const mt = motes[k];
          const cyc = (age * mt.speed + mt.phase) % 1;
          const a = mt.ang + age * 0.75;
          const mr = mt.rad * expand;
          const my = (0.2 + cyc * 4.4) * sc;
          mt.mesh.position.set(Math.cos(a) * mr, my, Math.sin(a) * mr);
          mt.mesh.rotation.set(age * 3.5 + k, age * 4.2, 0);
          mt.mesh.scale.setScalar(sc * (0.4 + 0.45 * Math.sin(cyc * Math.PI)));
        }
      },
    };
  }

  // ============================================================================
  // 10I. Iron Meteor (`iron_meteor`) — Faceted Obsidian-Gold Monolith + Impact Seal
  // ============================================================================
  private buildIronMeteorEffect(
    root: THREE.Group,
    mats: THREE.Material[],
    sc: number,
    cr: number,
    cg: number,
    cb: number,
  ): { dur: number; tick: (age: number, dt: number, u: number) => void } {
    const impactAt = 0.42;
    const dur = 1.45;
    const startH = 22.0 * sc;

    const goldRim = this.rgb(lerp(cr, 1.0, 0.55), lerp(cg, 0.76, 0.55), lerp(cb, 0.24, 0.55));
    const ironBody = this.darkBody(0.32, 0.24, 0.16, 0.22);
    const slagCore = this.darkCore(0.45, 0.28, 0.08);

    const monolithMat = this.trackCrystal(mats, ironBody, goldRim);
    const trailMat = this.trackBeam(mats, goldRim, this.darkBody(0.75, 0.42, 0.1, 0.3));
    const shockMat = this.trackSlash(mats, goldRim, slagCore, { wrap: true });
    const targetMat = this.trackRune(mats, goldRim, slagCore, { style: 2 });
    const domeMat = this.trackBeam(mats, goldRim, ironBody, { shellMode: true });

    const monolithGroup = new THREE.Group();
    monolithGroup.name = 'ironMeteorMonolith';
    const prism = new THREE.Mesh(this.geos.monolithPrism, monolithMat);
    const entryTrail = new THREE.Mesh(this.geos.lanceOuter, trailMat);
    entryTrail.position.y = 1.8;
    entryTrail.scale.set(2.1, 1.4, 2.1);
    monolithGroup.add(prism, entryTrail);
    root.add(monolithGroup);

    const targetRing = new THREE.Mesh(this.geos.unitDisc, targetMat);
    targetRing.name = 'ironMeteorTargetRing';
    targetRing.rotation.x = -Math.PI * 0.5;
    targetRing.position.y = 0.12 * sc;
    root.add(targetRing);

    const shockRing = new THREE.Mesh(this.geos.thickTorus, shockMat);
    shockRing.name = 'ironImpactShockRing';
    shockRing.rotation.x = Math.PI * 0.5;
    shockRing.position.y = 0.22 * sc;
    shockRing.visible = false;

    const outerShockRing = new THREE.Mesh(this.geos.unitTorus, shockMat);
    outerShockRing.name = 'ironImpactOuterRing';
    outerShockRing.rotation.x = Math.PI * 0.5;
    outerShockRing.position.y = 0.42 * sc;
    outerShockRing.visible = false;

    const impactDome = new THREE.Mesh(this.geos.unitDome, domeMat);
    impactDome.name = 'ironImpactFlash';
    impactDome.visible = false;

    root.add(shockRing, outerShockRing, impactDome);

    const debris: { mesh: THREE.Mesh; vx: number; vy: number; vz: number }[] = [];
    for (let k = 0; k < 8; k++) {
      const m = new THREE.Mesh(this.geos.octaShard, monolithMat);
      m.name = `ironDebris${k}`;
      m.visible = false;
      root.add(m);
      const a = (k / 8) * Math.PI * 2 + 0.2;
      const spd = (4.6 + (k % 3) * 1.4) * sc;
      debris.push({
        mesh: m,
        vx: Math.cos(a) * spd,
        vy: (3.2 + (k % 3) * 1.1) * sc,
        vz: Math.sin(a) * spd,
      });
    }

    return {
      dur,
      tick: (age, dt) => {
        if (age < impactAt) {
          const p = clamp(age / impactAt, 0, 1);
          const fallY = lerp(startH, 0, Math.pow(p, 2.2));
          monolithGroup.visible = true;
          monolithGroup.position.set(0, fallY, 0);
          monolithGroup.scale.setScalar(sc * lerp(0.85, 1.18, p));
          monolithGroup.rotation.y += dt * 4.5;

          entryTrail.visible = true;
          targetRing.visible = true;
          targetRing.scale.setScalar(sc * lerp(3.6, 1.35, p));
          targetRing.rotation.z += dt * 3.5;

          monolithMat.uniforms.uProgress.value = p * 0.2;
          trailMat.uniforms.uProgress.value = p * 0.3;
          targetMat.uniforms.uProgress.value = p * 0.3;
          this.setOpacity(monolithMat, 0.98);
          this.setOpacity(trailMat, 0.92);
          this.setOpacity(targetMat, 0.9);

          shockRing.visible = false;
          outerShockRing.visible = false;
          impactDome.visible = false;
          for (let k = 0; k < debris.length; k++) debris[k].mesh.visible = false;
        } else {
          const p = clamp((age - impactAt) / (dur - impactAt), 0, 1);
          const ease = 1 - Math.exp(-p * 6.8);
          const fade = Math.pow(1 - p, 1.5);
          const flash = Math.exp(-p * 8.0);

          monolithGroup.visible = true;
          monolithGroup.position.set(0, -0.45 * sc, 0);
          monolithGroup.scale.set(
            sc * (1.22 + 0.12 * Math.exp(-p * 12)),
            sc * lerp(1.18, 0.72, p),
            sc * (1.22 + 0.12 * Math.exp(-p * 12)),
          );
          entryTrail.visible = p < 0.22;
          targetRing.visible = p < 0.55;
          targetRing.scale.setScalar(sc * lerp(1.6, 6.2, ease));
          this.setOpacity(targetMat, Math.pow(1 - p / 0.55, 1.5) * 0.85);

          monolithMat.uniforms.uProgress.value = p;
          this.setOpacity(monolithMat, Math.pow(1 - smoothstep(0.45, 1.0, p), 1.4));

          shockRing.visible = true;
          outerShockRing.visible = true;
          impactDome.visible = p < 0.48;

          shockRing.scale.setScalar(sc * lerp(0.9, 8.2, ease));
          outerShockRing.scale.setScalar(sc * lerp(0.7, 6.4, 1 - Math.exp(-p * 5.2)));
          impactDome.scale.setScalar(sc * lerp(0.8, 4.6, ease));

          shockMat.uniforms.uProgress.value = p;
          shockMat.uniforms.uFlash.value = flash;
          domeMat.uniforms.uProgress.value = p;
          this.setOpacity(shockMat, fade * 0.96);
          this.setOpacity(domeMat, Math.pow(1 - p / 0.48, 1.6) * 0.78);
          this.setOpacity(trailMat, Math.pow(1 - p / 0.25, 1.6) * 0.8);

          for (let k = 0; k < debris.length; k++) {
            const db = debris[k];
            db.mesh.visible = true;
            db.mesh.position.set(db.vx * ease, Math.max(0.15, db.vy * ease - p * p * 3.4 * sc), db.vz * ease);
            db.mesh.rotation.set(age * 9 + k, age * 11, age * 7);
            db.mesh.scale.setScalar(sc * lerp(1.1, 0.3, p));
          }
        }
      },
    };
  }

  // ============================================================================
  // 10J. Shadow Swap (`shadow_swap`) — Twin Void Portals + Dark Violet Plasma Link
  // ============================================================================
  private buildShadowSwapEffect(
    root: THREE.Group,
    mats: THREE.Material[],
    dir: THREE.Vector3,
    rawDirLen: number,
    yaw: number,
    sc: number,
    cr: number,
    cg: number,
    cb: number,
  ): { dur: number; tick: (age: number, dt: number, u: number) => void } {
    const dur = 1.05;
    const swapDist = (rawDirLen > 1.5 ? clamp(rawDirLen, 3.0, 24.0) : 10.0) * sc;
    const portalY = 1.35 * sc;

    const violetEdge = this.rgb(lerp(cr, 0.68, 0.55), lerp(cg, 0.22, 0.55), lerp(cb, 1.0, 0.55));
    const brightEdge = this.rgb(0.92, 0.45, 1.0);
    const voidInk = this.darkCore(0.35, 0.08, 0.75, 0.05);

    const rimMat = this.trackSlash(mats, violetEdge, voidInk, { wrap: true });
    const brightRimMat = this.trackSlash(mats, brightEdge, voidInk, { wrap: true });
    const beamOuterMat = this.trackBeam(mats, violetEdge, this.darkBody(0.35, 0.08, 0.65, 0.24));
    const beamSheathMat = this.trackBeam(mats, brightEdge, violetEdge);

    // Pitch-black void interior disc (true black portal core)
    const voidMat = new THREE.MeshBasicMaterial({
      color: 0x000000,
      toneMapped: false,
      depthWrite: true,
      side: THREE.DoubleSide,
    });
    mats.push(voidMat);

    const makeVerticalPortal = (name: string, px: number, py: number, pz: number): {
      group: THREE.Group;
      outer: THREE.Mesh;
      inner: THREE.Mesh;
      voidDisc: THREE.Mesh;
    } => {
      const g = new THREE.Group();
      g.name = name;
      g.position.set(px, py, pz);
      g.rotation.y = yaw;

      const outer = new THREE.Mesh(this.geos.thickTorus, rimMat);
      outer.scale.set(1.25, 1.75, 1.25);
      const inner = new THREE.Mesh(this.geos.thinTorus, brightRimMat);
      inner.scale.set(1.02, 1.48, 1.02);
      const voidDisc = new THREE.Mesh(this.geos.unitDisc, voidMat);
      voidDisc.name = `${name}Void`;
      voidDisc.scale.set(1.06, 1.54, 1.0);

      g.add(outer, inner, voidDisc);
      root.add(g);
      return { group: g, outer, inner, voidDisc };
    };

    const originPortal = makeVerticalPortal('shadowPortalOrigin', 0, portalY, 0);
    const destPortal = makeVerticalPortal(
      'shadowPortalDest',
      dir.x * swapDist,
      portalY + dir.y * swapDist,
      dir.z * swapDist,
    );

    const flashBeam = new THREE.Group();
    flashBeam.name = 'shadowFlashBeam';
    flashBeam.position.set(0, portalY, 0);
    this.setQuatFromNegZ(this.tmpQuat, dir);
    flashBeam.quaternion.copy(this.tmpQuat);

    const beamAura = new THREE.Mesh(this.geos.beamCylZ, beamOuterMat);
    const beamSheath = new THREE.Mesh(this.geos.prismCylZ, beamSheathMat);
    const beamDarkCore = new THREE.Mesh(this.geos.beamCylZ, voidMat);
    flashBeam.add(beamAura, beamSheath, beamDarkCore);
    root.add(flashBeam);

    return {
      dur,
      tick: (_age, dt, u) => {
        const snapOpen = 1 - Math.exp(-u * 14.0);
        const snapClose = 1 - smoothstep(0.68, 1.0, u);
        const portalScale = sc * snapOpen * lerp(0.08, 1.0, snapClose);

        originPortal.group.scale.setScalar(portalScale);
        destPortal.group.scale.setScalar(portalScale);
        originPortal.outer.rotation.z += dt * 4.5;
        originPortal.inner.rotation.z -= dt * 7.2;
        destPortal.outer.rotation.z -= dt * 4.5;
        destPortal.inner.rotation.z += dt * 7.2;

        const beamFade = Math.pow(1 - smoothstep(0.18, 0.85, u), 1.65);
        const beamRad = sc * lerp(0.55, 0.05, smoothstep(0.12, 0.85, u));
        flashBeam.visible = beamFade > 0.01;
        beamAura.scale.set(beamRad * 1.45, beamRad * 1.45, swapDist);
        beamSheath.scale.set(beamRad * 2.1, beamRad * 2.1, swapDist);
        beamSheath.rotation.z += dt * 14.0;
        beamDarkCore.scale.set(beamRad * 0.72, beamRad * 0.72, swapDist);

        this.setOpacity(rimMat, snapClose * 0.96);
        this.setOpacity(brightRimMat, snapClose);
        this.setOpacity(beamOuterMat, beamFade * 0.94);
        this.setOpacity(beamSheathMat, beamFade * 0.82);
      },
    };
  }

  // ============================================================================
  // 10K. Gloom Chains (`gloom_chains`) — Hex Cage + 4 Snapping Plasma Chains
  // ============================================================================
  private buildGloomChainsEffect(
    root: THREE.Group,
    mats: THREE.Material[],
    sc: number,
    cr: number,
    cg: number,
    cb: number,
  ): { dur: number; tick: (age: number, dt: number, u: number) => void } {
    const dur = 1.55;

    const paleBlue = this.rgb(lerp(cr, 0.42, 0.55), lerp(cg, 0.76, 0.55), lerp(cb, 1.0, 0.55));
    const darkGloom = this.darkCore(0.15, 0.35, 0.65);
    const cageMat = this.trackSlash(mats, paleBlue, darkGloom, { wrap: true });
    const wallMat = this.trackBeam(mats, paleBlue, this.darkBody(0.12, 0.28, 0.52, 0.24), { shellMode: true });
    const chainMat = this.trackBeam(mats, this.rgb(0.68, 0.9, 1.0), paleBlue);
    const hookMat = this.trackCrystal(mats, this.darkBody(0.16, 0.32, 0.55, 0.24), paleBlue);

    const cageGroup = new THREE.Group();
    cageGroup.name = 'gloomHexCage';
    const hexLow = new THREE.Mesh(this.geos.hexTorus, cageMat);
    hexLow.rotation.x = Math.PI * 0.5;
    hexLow.position.y = 0.25 * sc;

    const hexMid = new THREE.Mesh(this.geos.hexTorus, cageMat);
    hexMid.rotation.x = Math.PI * 0.5;
    hexMid.position.y = 1.35 * sc;

    const hexHigh = new THREE.Mesh(this.geos.hexTorus, cageMat);
    hexHigh.rotation.x = Math.PI * 0.5;
    hexHigh.position.y = 2.45 * sc;

    const hexWall = new THREE.Mesh(this.geos.hexBeaconY, wallMat);
    hexWall.position.y = 0.2 * sc;
    hexWall.scale.set(1.0, 2.3 * sc, 1.0);

    cageGroup.add(hexLow, hexMid, hexHigh, hexWall);
    root.add(cageGroup);

    const chains: { group: THREE.Group; strip: THREE.Mesh; core: THREE.Mesh; hook: THREE.Mesh }[] = [];
    for (let k = 0; k < 4; k++) {
      const ang = (k * Math.PI) / 2 + Math.PI * 0.25;
      const cgGroup = new THREE.Group();
      cgGroup.name = `gloomChain${k}`;
      cgGroup.position.set(0, 1.35 * sc, 0);
      cgGroup.rotation.y = ang;

      const strip = new THREE.Mesh(this.geos.chainStrip, chainMat);
      const core = new THREE.Mesh(this.geos.beamCylZ, chainMat);
      const hook = new THREE.Mesh(this.geos.octaShard, hookMat);
      hook.name = `gloomChainHook${k}`;
      cgGroup.add(strip, core, hook);
      root.add(cgGroup);
      chains.push({ group: cgGroup, strip, core, hook });
    }

    return {
      dur,
      tick: (_age, dt, u) => {
        const snap = 1 - Math.exp(-u * 13.0);
        const fade = smoothstep(0, 0.06, u) * Math.pow(1 - smoothstep(0.72, 1.0, u), 1.5);

        const cageR = sc * lerp(3.2, 1.6, snap);
        cageGroup.scale.set(cageR, 1, cageR);
        hexLow.rotation.z += dt * 1.4;
        hexMid.rotation.z -= dt * 2.1;
        hexHigh.rotation.z += dt * 1.4;

        const chainLen = sc * lerp(5.8, 1.65, snap);
        for (let k = 0; k < chains.length; k++) {
          const ch = chains[k];
          ch.strip.scale.set(sc * 1.1, sc * 1.1, chainLen);
          ch.strip.rotation.z += dt * (k % 2 === 0 ? 7.0 : -7.0);
          ch.core.scale.set(sc * 0.08, sc * 0.08, chainLen);
          ch.hook.position.set(0, 0, -chainLen);
          ch.hook.scale.setScalar(sc * 0.95);
          ch.hook.rotation.z += dt * 9.0;
        }

        this.setOpacity(cageMat, fade * 0.94);
        this.setOpacity(wallMat, fade * 0.45);
        this.setOpacity(chainMat, fade * 0.96);
        this.setOpacity(hookMat, fade);
      },
    };
  }

  // ============================================================================
  // 10L. Moth Swarm (`moth_swarm`) — 8 Faceted Iridescent Moths + Dark Spiral Wake
  // ============================================================================
  private buildMothSwarmEffect(
    root: THREE.Group,
    mats: THREE.Material[],
    yaw: number,
    sc: number,
    cr: number,
    cg: number,
    cb: number,
  ): { dur: number; tick: (age: number, dt: number, u: number) => void } {
    const dur = 1.65;
    root.rotation.y = yaw;

    const tealRim = this.rgb(lerp(cr, 0.28, 0.55), lerp(cg, 0.98, 0.55), lerp(cb, 0.9, 0.55));
    const darkTeal = this.darkBody(0.08, 0.38, 0.36, 0.24);
    const mothMat = this.trackCrystal(mats, darkTeal, tealRim, { doubleSide: true });
    const wakeMat = this.trackSlash(mats, tealRim, this.darkCore(0.06, 0.35, 0.34));
    const ringMat = this.trackSlash(mats, tealRim, this.darkCore(0.06, 0.35, 0.34), { wrap: true });

    const burstRing = new THREE.Mesh(this.geos.thinTorus, ringMat);
    burstRing.name = 'mothSwarmCenterRing';
    burstRing.rotation.x = Math.PI * 0.5;
    burstRing.position.y = 1.2 * sc;

    const spiralWake = new THREE.Mesh(this.geos.spiralHalo, wakeMat);
    spiralWake.name = 'mothSpiralWake';
    spiralWake.position.y = 1.25 * sc;
    root.add(burstRing, spiralWake);

    const moths: { mesh: THREE.Mesh; baseAngle: number; yBias: number; flutterPhase: number }[] = [];
    for (let k = 0; k < 8; k++) {
      const m = new THREE.Mesh(this.geos.wingedMoth, mothMat);
      m.name = `moth${k}`;
      root.add(m);
      moths.push({
        mesh: m,
        baseAngle: (k / 8) * Math.PI * 2,
        yBias: (0.75 + (k % 4) * 0.42) * sc,
        flutterPhase: k * 1.15,
      });
    }

    return {
      dur,
      tick: (age, dt, u) => {
        const expand = 1 - Math.exp(-u * 3.8);
        const fade = smoothstep(0, 0.08, u) * Math.pow(1 - smoothstep(0.66, 1.0, u), 1.5);

        burstRing.scale.setScalar(sc * lerp(0.5, 4.8, 1 - Math.exp(-u * 6.5)));
        spiralWake.scale.setScalar(sc * lerp(0.4, 1.85, expand));
        spiralWake.rotation.y += dt * 4.5;

        const orbitR = sc * lerp(0.55, 5.8, expand);
        for (let k = 0; k < moths.length; k++) {
          const mt = moths[k];
          const ang = mt.baseAngle + age * 4.2;
          const bobY = mt.yBias + Math.sin(age * 6.5 + mt.flutterPhase) * 0.45 * sc + u * 1.35 * sc;
          mt.mesh.position.set(Math.cos(ang) * orbitR, bobY, Math.sin(ang) * orbitR);
          mt.mesh.rotation.set(
            0.14 * Math.sin(age * 9 + mt.flutterPhase),
            -ang,
            Math.sin(age * 28 + mt.flutterPhase) * 0.34,
          );
          const wingBeat = 0.82 + 0.24 * Math.sin(age * 32 + mt.flutterPhase);
          mt.mesh.scale.set(sc * wingBeat, sc * 0.92, sc * 0.95);
        }

        this.setOpacity(mothMat, fade * 0.98);
        this.setOpacity(wakeMat, fade * 0.8);
        this.setOpacity(ringMat, Math.pow(1 - u, 1.7) * 0.92);
      },
    };
  }

  // ============================================================================
  // 10M. Prism Beam (`prism_beam`) — 24-Block Dark-Cored Helical Crystal Rail Laser
  // ============================================================================
  private buildPrismBeamEffect(
    root: THREE.Group,
    mats: THREE.Material[],
    dir: THREE.Vector3,
    sc: number,
    cr: number,
    cg: number,
    cb: number,
  ): { dur: number; tick: (age: number, dt: number, u: number) => void } {
    const dur = 1.05;
    const beamLen = 24.0 * sc;

    this.setQuatFromNegZ(this.tmpQuat, dir);
    root.quaternion.copy(this.tmpQuat);

    const magenta = this.rgb(lerp(cr, 0.95, 0.58), lerp(cg, 0.14, 0.58), lerp(cb, 0.86, 0.58));
    const cyan = this.rgb(0.18, 0.92, 1.0);
    const prismInk = this.darkCore(0.10, 0.015, 0.16, 0.02);

    const coreMat = this.trackBeam(mats, this.rgb(0.84, 0.62, 1.0), magenta, { additive: true });
    const sheathMat = this.trackBeam(mats, magenta, this.darkBody(0.24, 0.04, 0.34, 0.18));
    const forkMatL = this.trackBeam(mats, cyan, this.darkBody(0.05, 0.24, 0.40, 0.20));
    const forkMatR = this.trackBeam(mats, magenta, this.darkBody(0.32, 0.04, 0.30, 0.20));
    const ringMat = this.trackSlash(mats, magenta, prismInk, { wrap: true });
    const starMat = this.trackCrystal(mats, this.darkBody(0.22, 0.08, 0.38, 0.18), cyan);

    const coreBeam = new THREE.Mesh(this.geos.beamCylZ, coreMat);
    coreBeam.name = 'prismBeamCore';
    const hexSheath = new THREE.Mesh(this.geos.prismCylZ, sheathMat);
    hexSheath.name = 'prismBeamHexSheath';
    root.add(coreBeam, hexSheath);

    const forkL = new THREE.Mesh(this.geos.beamCylZ, forkMatL);
    forkL.name = 'prismForkL';
    forkL.position.set(0, 0, -2.0 * sc);
    forkL.rotation.set(0.05, 0.28, 0);

    const forkR = new THREE.Mesh(this.geos.beamCylZ, forkMatR);
    forkR.name = 'prismForkR';
    forkR.position.set(0, 0, -2.0 * sc);
    forkR.rotation.set(-0.05, -0.28, 0);
    root.add(forkL, forkR);

    const shockRings: THREE.Mesh[] = [];
    const dists = [2.6, 7.2, 12.2, 17.2, 21.8];
    for (let i = 0; i < dists.length; i++) {
      const r = new THREE.Mesh(i % 2 === 0 ? this.geos.hexTorus : this.geos.thinTorus, ringMat);
      r.name = `prismShockRing${i}`;
      r.position.set(0, 0, -dists[i] * sc);
      root.add(r);
      shockRings.push(r);
    }

    const muzzleStar = new THREE.Mesh(this.geos.fourPointStar, starMat);
    muzzleStar.name = 'prismMuzzleStar';
    muzzleStar.position.set(0, 0, -0.5 * sc);
    root.add(muzzleStar);

    return {
      dur,
      tick: (age, dt, u) => {
        const punch = 1 - Math.exp(-u * 20.0);
        const fade = u < 0.14 ? 1 : Math.pow(1 - (u - 0.14) / 0.86, 1.7);
        const chroma = 0.5 + 0.5 * Math.sin(age * 20);

        const coreRad = sc * lerp(0.26, 0.06, smoothstep(0.18, 1.0, u)) * (0.92 + 0.08 * Math.sin(age * 52));
        const sheathRad = sc * lerp(1.02, 0.24, smoothstep(0.22, 1.0, u));
        coreBeam.scale.set(coreRad, coreRad, beamLen * punch);
        hexSheath.scale.set(sheathRad, sheathRad, beamLen * punch);
        hexSheath.rotation.z += dt * 9.5;

        const forkLen = beamLen * 0.74 * smoothstep(0.04, 0.22, u);
        const forkRad = sc * lerp(0.26, 0.05, smoothstep(0.2, 1.0, u));
        forkL.scale.set(forkRad, forkRad, Math.max(0.02, forkLen));
        forkR.scale.set(forkRad, forkRad, Math.max(0.02, forkLen));

        // Smooth saturated magenta <-> cyan chroma shift (strictly normalized <= 1.0)
        (sheathMat.uniforms.uCoreColor.value as THREE.Color).setRGB(
          lerp(0.25, 0.96, chroma),
          lerp(0.92, 0.26, chroma),
          1.0,
        );
        this.setOpacity(coreMat, fade * 0.88);
        this.setOpacity(sheathMat, fade * 0.92);
        this.setOpacity(forkMatL, fade * 0.88);
        this.setOpacity(forkMatR, fade * 0.88);
        this.setOpacity(ringMat, fade * 0.94);
        this.setOpacity(starMat, Math.pow(1 - u, 1.8));

        muzzleStar.rotation.z += dt * 11.0;
        muzzleStar.scale.setScalar(sc * lerp(1.7, 0.3, u));

        for (let i = 0; i < shockRings.length; i++) {
          const delay = i * 0.045;
          const ru = clamp((u - delay) / (1 - delay), 0, 1);
          const rease = 1 - Math.exp(-ru * 8.5);
          const sr = shockRings[i];
          sr.visible = ru > 0;
          const rSc = sc * lerp(0.4, 3.3 + i * 0.22, rease);
          sr.scale.set(rSc, rSc, rSc * 0.36);
          sr.rotation.z = age * (i % 2 === 0 ? 6.0 : -6.0);
        }
      },
    };
  }

  // ============================================================================
  // 10N. Sky Breaker (`sky_breaker`) — Thunderous Plasma Slam Pillar + Rune Rings
  // ============================================================================
  private buildSkyBreakerEffect(
    root: THREE.Group,
    mats: THREE.Material[],
    sc: number,
    cr: number,
    cg: number,
    cb: number,
  ): { dur: number; tick: (age: number, dt: number, u: number) => void } {
    const slamAt = 0.24;
    const dur = 1.35;
    const skyH = 24.0 * sc;

    const skyCyan = this.rgb(lerp(cr, 0.32, 0.5), lerp(cg, 0.82, 0.5), lerp(cb, 1.0, 0.5));
    const thunderGold = this.rgb(1.0, 0.82, 0.32);
    const stormInk = this.darkCore(0.12, 0.35, 0.65);

    const trailMat = this.trackBeam(mats, skyCyan, this.darkBody(0.12, 0.36, 0.68, 0.3));
    const pillarCoreMat = this.trackBeam(mats, this.rgb(0.8, 0.96, 1.0), skyCyan, { additive: true });
    const pillarOuterMat = this.trackBeam(mats, skyCyan, this.darkBody(0.14, 0.28, 0.62, 0.28));
    const ringMatA = this.trackSlash(mats, thunderGold, stormInk, { wrap: true });
    const ringMatB = this.trackSlash(mats, skyCyan, stormInk, { wrap: true });
    const starMat = this.trackSlash(mats, skyCyan, stormInk);
    const runeMat = this.trackRune(mats, skyCyan, stormInk, { style: 2 });

    const descentTrail = new THREE.Group();
    descentTrail.name = 'skyBreakerDescentTrail';
    const dOuter = new THREE.Mesh(this.geos.lanceOuter, trailMat);
    const dCore = new THREE.Mesh(this.geos.lanceCore, pillarCoreMat);
    dOuter.scale.set(2.2, 1.8, 2.2);
    dCore.scale.set(1.5, 1.7, 1.5);
    descentTrail.add(dOuter, dCore);
    root.add(descentTrail);

    const slamPillar = new THREE.Group();
    slamPillar.name = 'skyBreakerPillar';
    slamPillar.visible = false;
    const coreCyl = new THREE.Mesh(this.geos.unitCylY, pillarCoreMat);
    const hexSheath = new THREE.Mesh(this.geos.hexBeaconY, pillarOuterMat);
    const bolt = new THREE.Mesh(this.geos.lightningBolt, trailMat);
    slamPillar.add(coreCyl, hexSheath, bolt);
    root.add(slamPillar);

    const impactRing0 = new THREE.Mesh(this.geos.thickTorus, ringMatA);
    impactRing0.name = 'skyBreakerImpactRing0';
    impactRing0.rotation.x = Math.PI * 0.5;
    impactRing0.position.y = 0.22 * sc;
    impactRing0.visible = false;

    const impactRing1 = new THREE.Mesh(this.geos.unitTorus, ringMatB);
    impactRing1.name = 'skyBreakerImpactRing1';
    impactRing1.rotation.x = Math.PI * 0.5;
    impactRing1.position.y = 0.42 * sc;
    impactRing1.visible = false;

    const slamRune = new THREE.Mesh(this.geos.unitDisc, runeMat);
    slamRune.rotation.x = -Math.PI * 0.5;
    slamRune.position.y = 0.1 * sc;
    slamRune.visible = false;

    const slamStar = new THREE.Mesh(this.geos.glintStar, starMat);
    slamStar.name = 'skyBreakerSlamStar';
    slamStar.position.y = 0.75 * sc;
    slamStar.visible = false;

    root.add(impactRing0, impactRing1, slamRune, slamStar);

    return {
      dur,
      tick: (age, dt) => {
        if (age < slamAt) {
          const p = clamp(age / slamAt, 0, 1);
          descentTrail.visible = true;
          descentTrail.position.set(0, lerp(skyH * 0.75, 0, p * p), 0);
          descentTrail.scale.setScalar(sc);

          slamPillar.visible = false;
          impactRing0.visible = false;
          impactRing1.visible = false;
          slamRune.visible = false;
          slamStar.visible = false;

          trailMat.uniforms.uProgress.value = p * 0.25;
          pillarCoreMat.uniforms.uProgress.value = p * 0.25;
          this.setOpacity(trailMat, 0.94);
          this.setOpacity(pillarCoreMat, 0.88);
        } else {
          const p = clamp((age - slamAt) / (dur - slamAt), 0, 1);
          const easeA = 1 - Math.exp(-p * 7.8);
          const easeB = 1 - Math.exp(-p * 5.6);
          const fade = Math.pow(1 - p, 1.5);
          const flicker = 0.85 + 0.15 * Math.abs(Math.sin(age * 62));

          descentTrail.visible = p < 0.25;
          descentTrail.position.set(0, 0, 0);

          slamPillar.visible = true;
          const coreR = sc * lerp(0.55, 0.1, p) * flicker;
          const sheathR = sc * lerp(2.0, 0.45, p);
          coreCyl.scale.set(coreR, skyH, coreR);
          hexSheath.scale.set(sheathR, skyH * 0.92, sheathR);
          hexSheath.rotation.y += dt * 7.5;
          bolt.scale.set(sc * 2.2, skyH * 0.95, sc * 2.2);
          bolt.rotation.y -= dt * 18.0;

          impactRing0.visible = true;
          impactRing1.visible = true;
          slamRune.visible = true;
          impactRing0.scale.setScalar(sc * lerp(0.8, 6.8, easeA));
          impactRing1.scale.setScalar(sc * lerp(0.5, 8.8, easeB));
          slamRune.scale.setScalar(sc * lerp(1.0, 7.6, easeB));
          impactRing0.rotation.z += dt * 4.0;
          impactRing1.rotation.z -= dt * 3.2;

          slamStar.visible = p < 0.55;
          slamStar.scale.setScalar(sc * lerp(2.6, 0.35, p / 0.55));
          slamStar.rotation.y += dt * 10.0;

          pillarCoreMat.uniforms.uProgress.value = p;
          pillarOuterMat.uniforms.uProgress.value = p;
          ringMatA.uniforms.uProgress.value = p;
          ringMatB.uniforms.uProgress.value = p;
          runeMat.uniforms.uProgress.value = p;
          this.setOpacity(pillarCoreMat, fade * 0.86 * flicker);
          this.setOpacity(pillarOuterMat, fade * 0.92);
          this.setOpacity(trailMat, fade * 0.9);
          this.setOpacity(ringMatA, fade * 0.96);
          this.setOpacity(ringMatB, fade * 0.92);
          this.setOpacity(runeMat, fade * 0.9);
          this.setOpacity(starMat, Math.pow(1 - p / 0.55, 1.5));
        }
      },
    };
  }

  // ============================================================================
  // 10O. Star Chorus (`star_chorus`) — 5 Orbiting Faceted Golden Star-Blades (5.5s)
  // ============================================================================
  private buildStarChorusEffect(
    root: THREE.Group,
    mats: THREE.Material[],
    sc: number,
    cr: number,
    cg: number,
    cb: number,
  ): { dur: number; tick: (age: number, dt: number, u: number) => void } {
    const dur = 5.5;

    const goldRim = this.rgb(lerp(cr, 1.0, 0.6), lerp(cg, 0.84, 0.6), lerp(cb, 0.28, 0.6));
    const darkGold = this.darkBody(0.58, 0.42, 0.14, 0.26);
    const starMat = this.trackCrystal(mats, darkGold, goldRim);
    const glintMat = this.trackSlash(mats, this.rgb(1.0, 0.92, 0.55), this.darkCore(0.45, 0.35, 0.1));
    const ringMat = this.trackSlash(mats, goldRim, this.darkCore(0.42, 0.3, 0.1), { wrap: true });

    const orbitGroup = new THREE.Group();
    orbitGroup.name = 'starChorusOrbit';
    orbitGroup.position.set(0, 1.35 * sc, 0);
    root.add(orbitGroup);

    const orbitRing = new THREE.Mesh(this.geos.thinTorus, ringMat);
    orbitRing.name = 'starChorusRing';
    orbitRing.rotation.x = Math.PI * 0.5;

    const tiltedCrest = new THREE.Mesh(this.geos.thinTorus, ringMat);
    tiltedCrest.rotation.set(Math.PI * 0.5 + 0.24, 0, 0);
    orbitGroup.add(orbitRing, tiltedCrest);

    const blades: { group: THREE.Group; blade: THREE.Mesh; glint: THREE.Mesh }[] = [];
    for (let k = 0; k < 5; k++) {
      const bg = new THREE.Group();
      bg.name = `starChorusBlade${k}`;
      const blade = new THREE.Mesh(this.geos.fourPointStar, starMat);
      blade.scale.setScalar(0.68);
      const glint = new THREE.Mesh(this.geos.glintStar, glintMat);
      glint.scale.setScalar(0.42);
      bg.add(blade, glint);
      orbitGroup.add(bg);
      blades.push({ group: bg, blade, glint });
    }

    return {
      dur,
      tick: (age, dt, u) => {
        const inA = smoothstep(0, 0.06, u);
        const outA = 1 - smoothstep(0.9, 1.0, u);
        const alpha = inA * outA;
        const orbitR = sc * lerp(0.8, 2.65, 1 - Math.exp(-age * 6.5));

        orbitRing.scale.setScalar(orbitR);
        tiltedCrest.scale.setScalar(orbitR * 0.82);
        orbitRing.rotation.z += dt * 1.6;
        tiltedCrest.rotation.z -= dt * 2.4;

        for (let k = 0; k < blades.length; k++) {
          const ang = age * 2.65 + (k * Math.PI * 2) / 5;
          const bobY = Math.sin(age * 3.4 + k * 1.256) * 0.36 * sc;
          const bl = blades[k];
          bl.group.position.set(Math.cos(ang) * orbitR, bobY, Math.sin(ang) * orbitR);
          bl.group.rotation.y = -ang + Math.PI * 0.5;
          bl.group.scale.setScalar(sc * (0.9 + 0.12 * Math.sin(age * 7.2 + k)) * inA);
          bl.blade.rotation.z += dt * 4.8;
          bl.glint.rotation.z -= dt * 6.2;
        }

        // Keep sustained orbital rings crisp until final fadeout
        const erodeU = smoothstep(0.85, 1.0, u);
        glintMat.uniforms.uProgress.value = erodeU;
        ringMat.uniforms.uProgress.value = erodeU;
        this.setOpacity(starMat, alpha * 0.98);
        this.setOpacity(glintMat, alpha * 0.95);
        this.setOpacity(ringMat, alpha * 0.82);
      },
    };
  }

  // ============================================================================
  // 10P. Eclipse Domain (`eclipse_domain`) — 9-Block Arcane Floor Rune + Dark Ink Slashes
  // ============================================================================
  private buildEclipseDomainEffect(
    root: THREE.Group,
    mats: THREE.Material[],
    sc: number,
    cr: number,
    cg: number,
    cb: number,
  ): { dur: number; tick: (age: number, dt: number, u: number) => void } {
    const dur = 3.5;
    const domainRadius = 9.0 * sc;

    const crimsonRim = this.rgb(lerp(cr, 0.96, 0.62), lerp(cg, 0.10, 0.62), lerp(cb, 0.36, 0.62));
    const violetRim = this.rgb(0.68, 0.14, 1.0);
    const eclipseInk = this.darkCore(0.10, 0.015, 0.14, 0.02);

    const floorRuneMat = this.trackRune(mats, crimsonRim, eclipseInk, { style: 0 });
    const rimMat = this.trackSlash(mats, crimsonRim, eclipseInk, { wrap: true });
    const innerRimMat = this.trackSlash(mats, violetRim, eclipseInk, { wrap: true });
    const glyphMat = this.trackSlash(mats, violetRim, eclipseInk);
    const wallMat = this.trackBeam(mats, violetRim, this.darkBody(0.12, 0.02, 0.16, 0.10), { shellMode: true });

    // Huge 9-block crisp dark-obsidian eclipse rune circle + sharp crimson/violet concentric rings
    const floorRing = new THREE.Group();
    floorRing.name = 'eclipseFloorRing';
    floorRing.position.y = 0.14 * sc;

    const floorRune = new THREE.Mesh(this.geos.unitDisc, floorRuneMat);
    floorRune.name = 'eclipseRuneField';
    floorRune.rotation.x = -Math.PI * 0.5;

    const outerRim = new THREE.Mesh(this.geos.hexTorus, rimMat);
    outerRim.rotation.x = Math.PI * 0.5;

    const innerRim = new THREE.Mesh(this.geos.thinTorus, innerRimMat);
    innerRim.rotation.x = Math.PI * 0.5;
    innerRim.scale.setScalar(0.72);

    const moonGlyph = new THREE.Mesh(this.geos.moonGlyph, glyphMat);
    moonGlyph.name = 'eclipseMoonGlyph';
    moonGlyph.position.y = 0.02;

    floorRing.add(floorRune, outerRim, innerRim, moonGlyph);
    root.add(floorRing);

    const domainWall = new THREE.Mesh(this.geos.unitCylY, wallMat);
    domainWall.name = 'eclipseDomainWall';
    domainWall.position.y = 0.1 * sc;
    root.add(domainWall);

    // 8 periodic WuWa dark-core ink vertical slashes tearing through the domain
    interface DomainSlash {
      group: THREE.Group;
      outerMat: THREE.ShaderMaterial;
      coreMat: THREE.ShaderMaterial;
      baseAngle: number;
      radFrac: number;
      tiltZ: number;
      phase: number;
    }
    const slashes: DomainSlash[] = [];
    const period = 0.58;
    for (let k = 0; k < 8; k++) {
      const outerMat = this.trackSlash(mats, crimsonRim, eclipseInk, { opacity: 0 });
      const coreMat = this.trackSlash(mats, this.rgb(1.0, 0.18, 0.56), eclipseInk, { opacity: 0 });
      const sg = new THREE.Group();
      sg.name = `eclipseSlash${k}`;
      sg.visible = false;

      const outer = new THREE.Mesh(this.geos.slashOuter, outerMat);
      const core = new THREE.Mesh(this.geos.slashCore, coreMat);
      core.position.z = 0.03;
      sg.add(outer, core);
      root.add(sg);

      slashes.push({
        group: sg,
        outerMat,
        coreMat,
        baseAngle: k * GOLDEN_ANGLE,
        radFrac: 0.2 + ((k * 31) % 100) / 100 * 0.52,
        tiltZ: (k % 2 === 0 ? 1 : -1) * (1.18 + (k % 3) * 0.14),
        phase: k * (period / 8),
      });
    }

    return {
      dur,
      tick: (age, dt, u) => {
        const pop = 1 - Math.exp(-age * 11.0);
        const outA = 1 - smoothstep(0.88, 1.0, u);
        const alpha = smoothstep(0, 0.06, u) * outA;

        const curR = domainRadius * pop;
        floorRing.scale.setScalar(curR);
        floorRing.rotation.y += dt * 0.42;
        innerRim.rotation.z -= dt * 0.85;

        domainWall.scale.set(curR, 2.2 * sc * pop, curR);

        const endErode = smoothstep(0.82, 1.0, u);
        rimMat.uniforms.uProgress.value = endErode;
        innerRimMat.uniforms.uProgress.value = endErode;
        glyphMat.uniforms.uProgress.value = endErode;
        this.setOpacity(floorRuneMat, alpha * 0.94);
        this.setOpacity(rimMat, alpha * 0.92);
        this.setOpacity(innerRimMat, alpha * 0.90);
        this.setOpacity(glyphMat, alpha * 0.9);
        this.setOpacity(wallMat, alpha * 0.16);

        const slashesActive = age >= 0.12 && age <= dur - 0.16;
        for (let k = 0; k < slashes.length; k++) {
          const sl = slashes[k];
          const t = age - 0.12 + sl.phase;
          if (!slashesActive || t < 0) {
            sl.group.visible = false;
            continue;
          }
          const cycleIdx = Math.floor(t / period);
          const localU = (t % period) / period;
          if (localU > 0.6) {
            sl.group.visible = false;
            continue;
          }
          const su = localU / 0.6;
          const flash = su < 0.22 ? 1.0 : Math.exp(-(su - 0.22) * 5.2);
          const sFade = smoothstep(0, 0.08, su) * Math.pow(1 - su, 1.55) * outA;

          const ang = sl.baseAngle + cycleIdx * 1.28;
          const r = domainRadius * sl.radFrac;
          sl.group.visible = true;
          sl.group.position.set(Math.cos(ang) * r, 2.65 * sc, Math.sin(ang) * r);
          sl.group.rotation.set(0.12 * (k % 2 === 0 ? 1 : -1), ang + cycleIdx * 0.7, sl.tiltZ);

          const widenY = su < 0.25 ? lerp(0.35, 2.15, su / 0.25) : lerp(2.15, 0.12, (su - 0.25) / 0.75);
          sl.group.scale.set(sc * lerp(0.4, 1.18, smoothstep(0, 0.2, su)), sc * widenY, sc);

          sl.outerMat.uniforms.uProgress.value = su;
          sl.coreMat.uniforms.uProgress.value = su;
          sl.outerMat.uniforms.uFlash.value = flash;
          sl.coreMat.uniforms.uFlash.value = flash;
          this.setOpacity(sl.outerMat, sFade * 0.96);
          this.setOpacity(sl.coreMat, sFade);
        }
      },
    };
  }

  // ============================================================================
  // 10Q. Glacial Lance (`glacial_lance`) — 20-Block Cryo Lance + 4.5-Block Permafrost Shatter
  // ============================================================================
  private buildGlacialLanceEffect(
    root: THREE.Group,
    mats: THREE.Material[],
    dir: THREE.Vector3,
    rawDirLen: number,
    sc: number,
    cr: number,
    cg: number,
    cb: number,
  ): { dur: number; tick: (age: number, dt: number, u: number) => void } {
    const dur = 1.35;
    const shatterAt = 0.22;
    const lanceDist = rawDirLen > 1.5 ? clamp(rawDirLen, 4, 20) * sc : 20 * sc;

    const frostCyan = this.rgb(lerp(cr, 0.42, 0.55), lerp(cg, 0.92, 0.55), lerp(cb, 1.0, 0.55));
    const iceWhite = this.rgb(0.84, 0.96, 1.0);
    const frostInk = this.darkCore(0.14, 0.42, 0.65);

    const coreMat = this.trackBeam(mats, iceWhite, frostCyan, { additive: true });
    const sheathMat = this.trackBeam(mats, frostCyan, this.darkBody(0.12, 0.36, 0.62, 0.28));
    const crystalMat = this.trackCrystal(mats, this.darkBody(0.14, 0.34, 0.58, 0.28), frostCyan);
    const ringMat = this.trackSlash(mats, frostCyan, frostInk, { wrap: true });
    const runeMat = this.trackRune(mats, frostCyan, frostInk, { style: 1 });

    // Oriented lance group pointing along dir
    const lanceGroup = new THREE.Group();
    lanceGroup.name = 'glacialLanceGroup';
    this.setQuatFromNegZ(this.tmpQuat, dir);
    lanceGroup.quaternion.copy(this.tmpQuat);

    const coreBeam = new THREE.Mesh(this.geos.beamCylZ, coreMat);
    coreBeam.name = 'glacialLanceCore';
    const sheathBeam = new THREE.Mesh(this.geos.prismCylZ, sheathMat);
    sheathBeam.name = 'glacialLanceSheath';
    const spearTip = new THREE.Mesh(this.geos.lanceConeZ, crystalMat);
    spearTip.name = 'glacialLanceTip';
    lanceGroup.add(coreBeam, sheathBeam, spearTip);

    const fins: THREE.Mesh[] = [];
    for (let k = 0; k < 4; k++) {
      const fin = new THREE.Mesh(this.geos.spire, crystalMat);
      fin.name = `glacialIceFin${k}`;
      const a = (k * Math.PI) / 2;
      fin.position.set(Math.cos(a) * 0.45 * sc, Math.sin(a) * 0.45 * sc, -1.2 * sc);
      fin.rotation.set(Math.PI * 0.38, 0, a - Math.PI * 0.5);
      lanceGroup.add(fin);
      fins.push(fin);
    }
    root.add(lanceGroup);

    // 4.5-block permafrost shatter ring at impact point
    const shatterGroup = new THREE.Group();
    shatterGroup.name = 'glacialPermafrostGroup';
    shatterGroup.position.set(dir.x * lanceDist, dir.y * lanceDist, dir.z * lanceDist);
    shatterGroup.visible = false;

    const permafrostFloor = new THREE.Mesh(this.geos.unitDisc, runeMat);
    permafrostFloor.name = 'glacialPermafrostRing';
    permafrostFloor.rotation.x = -Math.PI * 0.5;
    permafrostFloor.position.y = 0.1 * sc;

    const shockTorus = new THREE.Mesh(this.geos.thickTorus, ringMat);
    shockTorus.name = 'glacialShockTorus';
    shockTorus.rotation.x = Math.PI * 0.5;
    shockTorus.position.y = 0.25 * sc;
    shatterGroup.add(permafrostFloor, shockTorus);

    const icicles: THREE.Mesh[] = [];
    for (let k = 0; k < 8; k++) {
      const ic = new THREE.Mesh(this.geos.spire, crystalMat);
      ic.name = `glacialIcicle${k}`;
      const ang = (k / 8) * Math.PI * 2;
      ic.position.set(Math.cos(ang) * 4.2 * sc, 0, Math.sin(ang) * 4.2 * sc);
      ic.rotation.set(Math.sin(ang) * 0.24, -ang, -Math.cos(ang) * 0.24);
      shatterGroup.add(ic);
      icicles.push(ic);
    }
    root.add(shatterGroup);

    return {
      dur,
      tick: (age, dt, u) => {
        const stretchU = clamp(age / shatterAt, 0, 1);
        const curLen = lanceDist * (1 - Math.exp(-stretchU * 6.5));
        const lanceFade = age < shatterAt ? 1.0 : Math.pow(1 - clamp((age - shatterAt) / (dur - shatterAt), 0, 1), 1.7);

        const coreR = sc * lerp(0.24, 0.05, u);
        const sheathR = sc * lerp(0.62, 0.14, u);
        coreBeam.scale.set(coreR, coreR, Math.max(0.5, curLen));
        sheathBeam.scale.set(sheathR, sheathR, Math.max(0.5, curLen));
        sheathBeam.rotation.z += dt * 9.0;
        spearTip.position.set(0, 0, -Math.max(0.5, curLen - 1.4 * sc));
        spearTip.scale.set(sc * 0.72, sc * 0.72, sc * 2.4);
        spearTip.visible = age < shatterAt + 0.25;

        for (let k = 0; k < fins.length; k++) {
          fins[k].scale.setScalar(sc * 0.45 * lanceFade);
        }

        if (age >= shatterAt) {
          const su = clamp((age - shatterAt) / (dur - shatterAt), 0, 1);
          const pop = 1 - Math.exp(-su * 9.0);
          const sFade = smoothstep(0, 0.06, su) * Math.pow(1 - su, 1.45);
          shatterGroup.visible = true;

          const r = 4.5 * sc * pop;
          permafrostFloor.scale.setScalar(r);
          permafrostFloor.rotation.z += dt * 1.4;
          shockTorus.scale.set(r, r, r * 0.35);
          shockTorus.rotation.z -= dt * 3.8;

          for (let k = 0; k < icicles.length; k++) {
            const ang = (k / icicles.length) * Math.PI * 2;
            const ir = lerp(1.0, 4.3, pop) * sc;
            icicles[k].position.set(Math.cos(ang) * ir, 0, Math.sin(ang) * ir);
            icicles[k].scale.set(sc * 0.85, sc * lerp(0.1, 1.25, pop) * (1 - su * 0.35), sc * 0.85);
          }

          ringMat.uniforms.uProgress.value = su;
          runeMat.uniforms.uProgress.value = su;
          this.setOpacity(ringMat, sFade * 0.94);
          this.setOpacity(runeMat, sFade * 0.92);
          this.setOpacity(crystalMat, sFade * 0.98);
        } else {
          shatterGroup.visible = false;
          this.setOpacity(crystalMat, 0.98);
        }

        this.setOpacity(coreMat, lanceFade * 0.88);
        this.setOpacity(sheathMat, lanceFade * 0.92);
      },
    };
  }

  // ============================================================================
  // 10R. Aurora Shroud (`aurora_shroud`) — 4.0s Glacial-Aurora Veil + Crystal Frost Thorns
  // ============================================================================
  private buildAuroraShroudEffect(
    root: THREE.Group,
    mats: THREE.Material[],
    sc: number,
    cr: number,
    cg: number,
    cb: number,
  ): { dur: number; tick: (age: number, dt: number, u: number) => void } {
    const dur = 4.0;

    const auroraMint = this.rgb(lerp(cr, 0.35, 0.55), lerp(cg, 0.96, 0.55), lerp(cb, 0.88, 0.55));
    const auroraViolet = this.rgb(0.46, 0.62, 1.0);
    const glacialInk = this.darkCore(0.08, 0.32, 0.42);

    const domeMat = this.trackBeam(mats, auroraMint, this.darkBody(0.08, 0.34, 0.48, 0.22), { shellMode: true });
    const ribbonMatA = this.trackSlash(mats, auroraMint, glacialInk);
    const ribbonMatB = this.trackSlash(mats, auroraViolet, glacialInk);
    const crownMat = this.trackSlash(mats, auroraMint, glacialInk, { wrap: true });
    const runeMat = this.trackRune(mats, auroraMint, glacialInk, { style: 1 });
    const thornMat = this.trackCrystal(mats, this.darkBody(0.1, 0.32, 0.48, 0.26), auroraMint);

    const veilDome = new THREE.Mesh(this.geos.unitDome, domeMat);
    veilDome.name = 'auroraVeilDome';
    veilDome.position.y = 0.08 * sc;

    const ribbon0 = new THREE.Mesh(this.geos.windSpiral, ribbonMatA);
    ribbon0.name = 'auroraRibbon0';
    const ribbon1 = new THREE.Mesh(this.geos.windSpiral, ribbonMatB);
    ribbon1.name = 'auroraRibbon1';
    ribbon1.rotation.y = Math.PI;

    const crownRing = new THREE.Mesh(this.geos.flameRing, crownMat);
    crownRing.name = 'auroraCrownRing';
    crownRing.position.y = 0.16 * sc;

    const floorSeal = new THREE.Mesh(this.geos.unitDisc, runeMat);
    floorSeal.name = 'auroraFloorSeal';
    floorSeal.rotation.x = -Math.PI * 0.5;
    floorSeal.position.y = 0.1 * sc;

    root.add(veilDome, ribbon0, ribbon1, crownRing, floorSeal);

    const thorns: THREE.Mesh[] = [];
    for (let k = 0; k < 6; k++) {
      const th = new THREE.Mesh(this.geos.octaShard, thornMat);
      th.name = `auroraThorn${k}`;
      root.add(th);
      thorns.push(th);
    }

    return {
      dur,
      tick: (age, dt, u) => {
        const inA = smoothstep(0, 0.07, u);
        const outA = 1 - smoothstep(0.88, 1.0, u);
        const alpha = inA * outA;
        const pulse = 1 + 0.05 * Math.sin(age * 6.0);

        const domeR = 2.4 * sc * inA * pulse;
        veilDome.scale.set(domeR, 2.7 * sc * inA, domeR);
        veilDome.rotation.y += dt * 0.9;

        ribbon0.rotation.y += dt * 2.4;
        ribbon1.rotation.y -= dt * 2.1;
        ribbon0.scale.set(sc * 1.15 * inA, sc * 0.72 * inA, sc * 1.15 * inA);
        ribbon1.scale.set(sc * 0.95 * inA, sc * 0.8 * inA, sc * 0.95 * inA);

        crownRing.scale.set(sc * 1.05 * inA, sc * 1.15 * inA, sc * 1.05 * inA);
        crownRing.rotation.y -= dt * 1.3;

        floorSeal.scale.setScalar(3.4 * sc * inA);
        floorSeal.rotation.z += dt * 0.85;

        for (let k = 0; k < thorns.length; k++) {
          const ang = age * 2.2 + (k / thorns.length) * Math.PI * 2;
          const r = 2.25 * sc * inA;
          const y = (1.1 + Math.sin(age * 3.8 + k * 1.1) * 0.35) * sc;
          thorns[k].position.set(Math.cos(ang) * r, y, Math.sin(ang) * r);
          thorns[k].rotation.set(0.3, -ang + Math.PI * 0.5, age * 4.5 + k);
          thorns[k].scale.set(sc * 0.9, sc * 1.65, sc * 0.7);
        }

        const erodeU = smoothstep(0.84, 1.0, u);
        ribbonMatA.uniforms.uProgress.value = erodeU;
        ribbonMatB.uniforms.uProgress.value = erodeU;
        crownMat.uniforms.uProgress.value = erodeU;
        this.setOpacity(domeMat, alpha * 0.52);
        this.setOpacity(ribbonMatA, alpha * 0.88);
        this.setOpacity(ribbonMatB, alpha * 0.82);
        this.setOpacity(crownMat, alpha * 0.78);
        this.setOpacity(runeMat, alpha * 0.9);
        this.setOpacity(thornMat, alpha * 0.98);
      },
    };
  }

  // ============================================================================
  // 10S. Volcanic Spire (`volcanic_spire`) — 3 Staggered Erupting Basalt-Magma Spires
  // ============================================================================
  private buildVolcanicSpireEffect(
    root: THREE.Group,
    mats: THREE.Material[],
    yaw: number,
    sc: number,
    cr: number,
    cg: number,
    cb: number,
  ): { dur: number; tick: (age: number, dt: number, u: number) => void } {
    const dur = 1.65;
    root.rotation.y = yaw;

    const magmaRim = this.rgb(lerp(cr, 1.0, 0.6), lerp(cg, 0.36, 0.6), lerp(cb, 0.12, 0.6));
    const emberGold = this.rgb(1.0, 0.72, 0.22);
    const basaltBase = this.darkBody(0.24, 0.1, 0.08, 0.16);
    const volcanicInk = this.darkCore(0.35, 0.08, 0.03);

    const spireMat = this.trackCrystal(mats, basaltBase, magmaRim);
    const ventMat = this.trackBeam(mats, emberGold, magmaRim);
    const ringMat = this.trackSlash(mats, magmaRim, volcanicInk, { wrap: true });
    const runeMat = this.trackRune(mats, magmaRim, volcanicInk, { style: 2 });

    interface SpireNode {
      group: THREE.Group;
      mainSpire: THREE.Mesh;
      subSpires: THREE.Mesh[];
      vent: THREE.Mesh;
      ring: THREE.Mesh;
      rune: THREE.Mesh;
      startT: number;
    }

    const nodes: SpireNode[] = [];
    const dists = [3.5, 7.5, 11.5];
    const startTimes = [0.0, 0.22, 0.44];

    for (let s = 0; s < 3; s++) {
      const g = new THREE.Group();
      g.name = `volcanicSpire${s}`;
      g.position.set(0, 0, -dists[s] * sc);
      g.visible = false;

      const mainSpire = new THREE.Mesh(this.geos.spire, spireMat);
      mainSpire.name = `volcanicBasaltMain${s}`;
      g.add(mainSpire);

      const subSpires: THREE.Mesh[] = [];
      for (let k = 0; k < 3; k++) {
        const sub = new THREE.Mesh(this.geos.spire, spireMat);
        const a = (k / 3) * Math.PI * 2 + s * 0.7;
        sub.position.set(Math.cos(a) * 0.9 * sc, 0, Math.sin(a) * 0.9 * sc);
        sub.rotation.set(Math.sin(a) * 0.36, -a, -Math.cos(a) * 0.36);
        g.add(sub);
        subSpires.push(sub);
      }

      const vent = new THREE.Mesh(this.geos.lanceConeZ, ventMat);
      vent.rotation.x = Math.PI * 0.5;
      vent.position.y = 0.2 * sc;
      g.add(vent);

      const ring = new THREE.Mesh(this.geos.thickTorus, ringMat);
      ring.rotation.x = Math.PI * 0.5;
      ring.position.y = 0.22 * sc;
      g.add(ring);

      const rune = new THREE.Mesh(this.geos.unitDisc, runeMat);
      rune.rotation.x = -Math.PI * 0.5;
      rune.position.y = 0.1 * sc;
      g.add(rune);

      root.add(g);
      nodes.push({ group: g, mainSpire, subSpires, vent, ring, rune, startT: startTimes[s] });
    }

    return {
      dur,
      tick: (age, dt, u) => {
        const globalFade = 1 - smoothstep(0.76, 1.0, u);
        for (let s = 0; s < nodes.length; s++) {
          const n = nodes[s];
          const localAge = age - n.startT;
          if (localAge < 0) {
            n.group.visible = false;
            continue;
          }
          n.group.visible = true;
          const lu = clamp(localAge / (dur - n.startT), 0, 1);
          const erupt = 1 - Math.exp(-localAge * 14.0);
          const sink = smoothstep(0.72, 1.0, lu);
          const hMul = lerp(0.05, 1.45 + s * 0.14, erupt) * (1 - sink * 0.65);

          n.mainSpire.scale.set(sc * 1.45, sc * hMul, sc * 1.45);
          for (let k = 0; k < n.subSpires.length; k++) {
            n.subSpires[k].scale.set(sc * 0.85, sc * hMul * 0.68, sc * 0.85);
          }
          n.vent.scale.set(sc * lerp(1.1, 0.25, lu), sc * lerp(1.1, 0.25, lu), sc * lerp(5.2, 1.2, lu) * erupt);
          const r = sc * lerp(0.6, 3.3, 1 - Math.exp(-localAge * 7.5));
          n.ring.scale.set(r, r, r * 0.34);
          n.ring.rotation.z += dt * 3.2;
          n.rune.scale.setScalar(r * 1.05);
        }

        this.setOpacity(spireMat, globalFade * 0.98);
        this.setOpacity(ventMat, globalFade * 0.88);
        this.setOpacity(ringMat, globalFade * 0.92);
        this.setOpacity(runeMat, globalFade * 0.9);
      },
    };
  }

  // ============================================================================
  // 10T. Thunder Step (`thunder_step`) — 11-Block Electric Blink + Chain-Lightning Arc
  // ============================================================================
  private buildThunderStepEffect(
    root: THREE.Group,
    mats: THREE.Material[],
    dir: THREE.Vector3,
    rawDirLen: number,
    sc: number,
    cr: number,
    cg: number,
    cb: number,
  ): { dur: number; tick: (age: number, dt: number, u: number) => void } {
    const dur = 1.1;
    const span = rawDirLen > 1.5 ? clamp(rawDirLen, 4, 14) * sc : 11 * sc;

    const stormBlue = this.rgb(lerp(cr, 0.32, 0.55), lerp(cg, 0.86, 0.55), lerp(cb, 1.0, 0.55));
    const arcGold = this.rgb(0.95, 0.92, 0.45);
    const stormInk = this.darkCore(0.08, 0.26, 0.52);

    const coreMat = this.trackBeam(mats, arcGold, stormBlue, { additive: true });
    const sheathMat = this.trackBeam(mats, stormBlue, this.darkBody(0.1, 0.28, 0.55, 0.28));
    const arcMat = this.trackSlash(mats, stormBlue, stormInk);
    const ringMat = this.trackSlash(mats, arcGold, stormInk, { wrap: true });
    const runeMat = this.trackRune(mats, stormBlue, stormInk, { style: 2 });

    // Origin & destination discharge portals
    const originPortal = new THREE.Group();
    originPortal.name = 'thunderOriginPortal';
    const origRune = new THREE.Mesh(this.geos.unitDisc, runeMat);
    origRune.rotation.x = -Math.PI * 0.5;
    origRune.position.y = 0.12 * sc;
    const origRing = new THREE.Mesh(this.geos.hexTorus, ringMat);
    origRing.rotation.x = Math.PI * 0.5;
    origRing.position.y = 0.22 * sc;
    originPortal.add(origRune, origRing);
    root.add(originPortal);

    const destPortal = new THREE.Group();
    destPortal.name = 'thunderDestPortal';
    destPortal.position.set(dir.x * span, dir.y * span, dir.z * span);
    const destRune = new THREE.Mesh(this.geos.unitDisc, runeMat);
    destRune.rotation.x = -Math.PI * 0.5;
    destRune.position.y = 0.12 * sc;
    const destRing = new THREE.Mesh(this.geos.thickTorus, ringMat);
    destRing.rotation.x = Math.PI * 0.5;
    destRing.position.y = 0.26 * sc;
    destPortal.add(destRune, destRing);
    root.add(destPortal);

    // Chain-lightning bridge along dir
    const bridge = new THREE.Group();
    bridge.name = 'thunderChainBridge';
    bridge.position.y = 1.0 * sc;
    this.setQuatFromNegZ(this.tmpQuat, dir);
    bridge.quaternion.copy(this.tmpQuat);

    const chainCore = new THREE.Mesh(this.geos.beamCylZ, coreMat);
    chainCore.name = 'thunderChainCore';
    const chainSheath = new THREE.Mesh(this.geos.beamCylZ, sheathMat);
    chainSheath.name = 'thunderChainSheath';
    const chainBolt = new THREE.Mesh(this.geos.lightningBolt, arcMat);
    chainBolt.name = 'thunderChainBolt';
    chainBolt.rotation.x = -Math.PI * 0.5;
    bridge.add(chainCore, chainSheath, chainBolt);

    const crossArcs: THREE.Mesh[] = [];
    for (let k = 0; k < 3; k++) {
      const sl = new THREE.Mesh(this.geos.slashOuter, arcMat);
      sl.name = `thunderArc${k}`;
      sl.position.set(0, 0, -span * (0.22 + k * 0.28));
      sl.rotation.set(0.15, (k % 2 === 0 ? 1 : -1) * 0.45, (k % 2 === 0 ? 1 : -1) * 0.65);
      bridge.add(sl);
      crossArcs.push(sl);
    }
    root.add(bridge);

    return {
      dur,
      tick: (age, dt, u) => {
        const ease = 1 - Math.exp(-u * 10.0);
        const fade = smoothstep(0, 0.04, u) * Math.pow(1 - u, 1.6);
        const flicker = 0.78 + 0.22 * Math.abs(Math.sin(age * 74));

        const rOrig = sc * lerp(0.5, 2.8, ease);
        const rDest = sc * lerp(0.6, 3.8, ease);
        origRune.scale.setScalar(rOrig);
        origRing.scale.set(rOrig, rOrig, rOrig * 0.35);
        origRing.rotation.z += dt * 5.0;
        destRune.scale.setScalar(rDest);
        destRing.scale.set(rDest, rDest, rDest * 0.35);
        destRing.rotation.z -= dt * 6.0;

        const coreR = sc * lerp(0.28, 0.04, u) * flicker;
        const sheathR = sc * lerp(0.75, 0.14, u);
        chainCore.scale.set(coreR, coreR, span);
        chainSheath.scale.set(sheathR, sheathR, span);
        chainBolt.scale.set(sc * 1.4, span, sc * 1.4);
        chainBolt.rotation.y += dt * 24.0;

        for (let k = 0; k < crossArcs.length; k++) {
          const widen = u < 0.25 ? lerp(0.3, 1.35, u / 0.25) : lerp(1.35, 0.1, (u - 0.25) / 0.75);
          crossArcs[k].scale.set(sc * 0.58 * ease, sc * widen, sc);
        }

        arcMat.uniforms.uFlash.value = Math.exp(-u * 9.0);
        this.setOpacity(coreMat, fade * 0.92 * flicker);
        this.setOpacity(sheathMat, fade * 0.86);
        this.setOpacity(arcMat, fade * 0.96);
        this.setOpacity(ringMat, fade * 0.94);
        this.setOpacity(runeMat, fade * 0.9);
      },
    };
  }

  // ============================================================================
  // 10U. Gravity Well (`gravity_well`) — 3.5s Dark-Core Gravitational Vortex + 0.6s Pulses
  // ============================================================================
  private buildGravityWellVortexEffect(
    root: THREE.Group,
    mats: THREE.Material[],
    sc: number,
    cr: number,
    cg: number,
    cb: number,
  ): { dur: number; tick: (age: number, dt: number, u: number) => void } {
    const dur = 3.5;

    const voidViolet = this.rgb(lerp(cr, 0.58, 0.55), lerp(cg, 0.28, 0.55), lerp(cb, 1.0, 0.55));
    const riftMagenta = this.rgb(0.86, 0.24, 0.95);
    const voidInk = this.darkCore(0.14, 0.03, 0.22, 0.03);

    const voidCoreMat = new THREE.MeshBasicMaterial({
      color: 0x000000,
      transparent: true,
      opacity: 0.96,
      blending: THREE.NormalBlending,
      depthWrite: true,
      toneMapped: false,
    });
    mats.push(voidCoreMat);

    const ringMatA = this.trackSlash(mats, voidViolet, voidInk, { wrap: true });
    const ringMatB = this.trackSlash(mats, riftMagenta, voidInk, { wrap: true });
    const runeMat = this.trackRune(mats, voidViolet, voidInk, { style: 2 });
    const streamMat = this.trackBeam(mats, voidViolet, this.darkBody(0.16, 0.04, 0.28, 0.22));

    const voidCore = new THREE.Mesh(this.geos.unitSphere, voidCoreMat);
    voidCore.name = 'gravityWellVoidCore';
    voidCore.position.y = 1.6 * sc;

    const acc0 = new THREE.Mesh(this.geos.thickTorus, ringMatA);
    acc0.name = 'gravityWellAccretion0';
    acc0.position.y = 1.6 * sc;
    acc0.rotation.set(Math.PI * 0.42, 0.25, 0);

    const acc1 = new THREE.Mesh(this.geos.thinTorus, ringMatB);
    acc1.name = 'gravityWellAccretion1';
    acc1.position.y = 1.6 * sc;
    acc1.rotation.set(Math.PI * 0.58, -0.32, 0.4);

    const floorRune = new THREE.Mesh(this.geos.unitDisc, runeMat);
    floorRune.name = 'gravityWellFloorRune';
    floorRune.rotation.x = -Math.PI * 0.5;
    floorRune.position.y = 0.12 * sc;

    const pulseRing = new THREE.Mesh(this.geos.unitTorus, ringMatB);
    pulseRing.name = 'gravityWellPulseRing';
    pulseRing.rotation.x = Math.PI * 0.5;
    pulseRing.position.y = 0.35 * sc;

    root.add(voidCore, acc0, acc1, floorRune, pulseRing);

    const streams: THREE.Mesh[] = [];
    for (let k = 0; k < 4; k++) {
      const st = new THREE.Mesh(this.geos.helixTether, streamMat);
      st.name = `gravityWellStream${k}`;
      st.position.y = 1.5 * sc;
      st.rotation.y = (k * Math.PI) / 2;
      root.add(st);
      streams.push(st);
    }

    return {
      dur,
      tick: (age, dt, u) => {
        const inA = smoothstep(0, 0.08, u);
        const outA = 1 - smoothstep(0.88, 1.0, u);
        const alpha = inA * outA;
        const pulsePhase = (age % 0.6) / 0.6;

        const coreR = 0.92 * sc * inA * (1 + 0.12 * Math.sin(age * 10.4));
        voidCore.scale.setScalar(coreR);
        voidCoreMat.opacity = alpha * 0.96;

        acc0.scale.setScalar(2.45 * sc * inA);
        acc1.scale.setScalar(3.3 * sc * inA);
        acc0.rotation.z += dt * 3.6;
        acc1.rotation.z -= dt * 4.4;

        floorRune.scale.setScalar(7.6 * sc * inA);
        floorRune.rotation.z -= dt * 1.1;

        // 0.6s inward gravitational collapse ring
        const pr = lerp(7.5, 1.0, pulsePhase) * sc * inA;
        pulseRing.scale.set(pr, pr, pr * 0.32);
        pulseRing.rotation.z += dt * 3.2;

        for (let k = 0; k < streams.length; k++) {
          streams[k].rotation.y += dt * 1.85;
          streams[k].scale.set(sc * 0.95, sc * 0.95, sc * 6.5 * inA);
        }

        const erodeU = smoothstep(0.84, 1.0, u);
        ringMatA.uniforms.uProgress.value = erodeU;
        ringMatB.uniforms.uProgress.value = erodeU;
        streamMat.uniforms.uProgress.value = erodeU;
        this.setOpacity(ringMatA, alpha * 0.94);
        this.setOpacity(ringMatB, alpha * (0.4 + 0.55 * (1 - pulsePhase)));
        this.setOpacity(runeMat, alpha * 0.9);
        this.setOpacity(streamMat, alpha * 0.72);
      },
    };
  }

  // ============================================================================
  // 10V. Crimson Blossom (`crimson_blossom`) — 6-Petal Crimson-Obsidian Razor Bloom
  // ============================================================================
  private buildCrimsonBlossomEffect(
    root: THREE.Group,
    mats: THREE.Material[],
    sc: number,
    cr: number,
    cg: number,
    cb: number,
  ): { dur: number; tick: (age: number, dt: number, u: number) => void } {
    const dur = 1.45;

    const crimsonRim = this.rgb(lerp(cr, 1.0, 0.58), lerp(cg, 0.16, 0.58), lerp(cb, 0.38, 0.58));
    const roseAccent = this.rgb(1.0, 0.42, 0.58);
    const obsidianInk = this.darkCore(0.24, 0.02, 0.08, 0.03);

    const petalMat = this.trackSlash(mats, crimsonRim, obsidianInk);
    const ringMat = this.trackSlash(mats, roseAccent, obsidianInk, { wrap: true });
    const runeMat = this.trackRune(mats, crimsonRim, obsidianInk, { style: 0 });
    const stamenMat = this.trackCrystal(mats, this.darkBody(0.26, 0.03, 0.09, 0.18), crimsonRim);

    const floorLotus = new THREE.Mesh(this.geos.unitDisc, runeMat);
    floorLotus.name = 'crimsonLotusFloor';
    floorLotus.rotation.x = -Math.PI * 0.5;
    floorLotus.position.y = 0.12 * sc;

    const bloomRing = new THREE.Mesh(this.geos.thickTorus, ringMat);
    bloomRing.name = 'crimsonBloomRing';
    bloomRing.rotation.x = Math.PI * 0.5;
    bloomRing.position.y = 0.35 * sc;
    root.add(floorLotus, bloomRing);

    const petalGroup = new THREE.Group();
    petalGroup.name = 'crimsonPetalGroup';
    petalGroup.position.y = 1.05 * sc;
    root.add(petalGroup);

    const petals: THREE.Mesh[] = [];
    const stamens: THREE.Mesh[] = [];
    for (let k = 0; k < 6; k++) {
      const ang = (k / 6) * Math.PI * 2;
      const petal = new THREE.Mesh(this.geos.crescentOuter, petalMat);
      petal.name = `crimsonPetal${k}`;
      petal.rotation.set(0.26, ang, 0.18);
      petalGroup.add(petal);
      petals.push(petal);

      const stamen = new THREE.Mesh(this.geos.spire, stamenMat);
      stamen.name = `crimsonStamen${k}`;
      stamen.position.set(Math.cos(ang) * 2.4 * sc, 0, Math.sin(ang) * 2.4 * sc);
      stamen.rotation.set(Math.sin(ang) * 0.32, -ang, -Math.cos(ang) * 0.32);
      root.add(stamen);
      stamens.push(stamen);
    }

    return {
      dur,
      tick: (_age, dt, u) => {
        const ease = 1 - Math.exp(-u * 7.8);
        const fade = smoothstep(0, 0.06, u) * Math.pow(1 - u, 1.55);
        const flash = Math.exp(-u * 7.5);

        const r = 7.5 * sc * ease;
        floorLotus.scale.setScalar(r);
        floorLotus.rotation.z += dt * 1.4;
        bloomRing.scale.set(r, r, r * 0.32);
        bloomRing.rotation.z -= dt * 3.8;

        petalGroup.rotation.y += dt * lerp(7.5, 1.8, u);
        for (let k = 0; k < petals.length; k++) {
          const pSc = sc * lerp(0.55, 3.15, ease);
          petals[k].scale.set(pSc, sc * lerp(0.8, 1.4, ease), pSc);

          const ang = (k / stamens.length) * Math.PI * 2;
          const sr = lerp(1.1, 5.2, ease) * sc;
          stamens[k].position.set(Math.cos(ang) * sr, 0, Math.sin(ang) * sr);
          stamens[k].scale.set(sc * 0.72, sc * lerp(0.2, 1.35, ease) * (1 - u * 0.35), sc * 0.72);
        }

        petalMat.uniforms.uFlash.value = flash;
        this.setOpacity(petalMat, fade * 0.96);
        this.setOpacity(ringMat, fade * 0.92);
        this.setOpacity(runeMat, fade * 0.9);
        this.setOpacity(stamenMat, fade * 0.98);
      },
    };
  }

  // ============================================================================
  // 10W. Jade Tempest (`jade_tempest`) — 16-Block Traveling Twin-Cyclone Gale Corridor
  // ============================================================================
  private buildJadeTempestEffect(
    root: THREE.Group,
    mats: THREE.Material[],
    yaw: number,
    sc: number,
    cr: number,
    cg: number,
    cb: number,
  ): { dur: number; tick: (age: number, dt: number, u: number) => void } {
    const dur = 1.5;
    root.rotation.y = yaw;

    const jadeRim = this.rgb(lerp(cr, 0.18, 0.55), lerp(cg, 0.96, 0.55), lerp(cb, 0.64, 0.55));
    const galeInk = this.darkCore(0.04, 0.28, 0.18);

    const funnelMat = this.trackBeam(mats, jadeRim, this.darkBody(0.05, 0.32, 0.22, 0.24), { shellMode: true });
    const spiralMat = this.trackSlash(mats, jadeRim, galeInk);
    const fissureMat = this.trackSlash(mats, jadeRim, galeInk);
    const runeMat = this.trackRune(mats, jadeRim, galeInk, { style: 2 });

    const twinGroup = new THREE.Group();
    twinGroup.name = 'jadeTempestTwinGroup';

    const buildCyclone = (name: string, xOff: number): THREE.Group => {
      const cgGroup = new THREE.Group();
      cgGroup.name = name;
      cgGroup.position.set(xOff * sc, 0, 0);
      const funnel = new THREE.Mesh(this.geos.sandFunnel, funnelMat);
      const spiral = new THREE.Mesh(this.geos.windSpiral, spiralMat);
      const blade = new THREE.Mesh(this.geos.windCrescent, spiralMat);
      blade.position.y = 2.0 * sc;
      cgGroup.add(funnel, spiral, blade);
      return cgGroup;
    };

    const cycloneL = buildCyclone('jadeCycloneL', -1.45);
    const cycloneR = buildCyclone('jadeCycloneR', 1.45);
    twinGroup.add(cycloneL, cycloneR);
    root.add(twinGroup);

    const slipstream = new THREE.Mesh(this.geos.fissureOuter, fissureMat);
    slipstream.name = 'jadeSlipstream';
    slipstream.position.y = 0.14 * sc;

    const launchRune = new THREE.Mesh(this.geos.unitDisc, runeMat);
    launchRune.name = 'jadeLaunchRune';
    launchRune.rotation.x = -Math.PI * 0.5;
    launchRune.position.y = 0.1 * sc;

    root.add(slipstream, launchRune);

    return {
      dur,
      tick: (age, dt, u) => {
        const travelU = clamp(age / 1.2, 0, 1);
        const travelDist = 16.0 * sc * travelU;
        const fade = smoothstep(0, 0.06, u) * Math.pow(1 - u, 1.35);

        twinGroup.position.set(0, 0, -travelDist);
        const sway = Math.sin(age * 9.5) * 0.35 * sc;
        cycloneL.position.x = (-1.45 * sc) + sway;
        cycloneR.position.x = (1.45 * sc) - sway;
        cycloneL.rotation.y += dt * 11.5;
        cycloneR.rotation.y -= dt * 11.5;
        const cycSc = sc * lerp(0.75, 1.15, smoothstep(0, 0.25, travelU));
        cycloneL.scale.set(cycSc, sc * 1.15, cycSc);
        cycloneR.scale.set(cycSc, sc * 1.15, cycSc);

        slipstream.scale.set(sc * 1.9, sc, Math.max(0.5, travelDist));
        launchRune.scale.setScalar(sc * lerp(0.8, 3.6, 1 - Math.exp(-u * 8.0)));
        launchRune.rotation.z += dt * 3.5;

        this.setOpacity(funnelMat, fade * 0.72);
        this.setOpacity(spiralMat, fade * 0.94);
        this.setOpacity(fissureMat, fade * 0.85);
        this.setOpacity(runeMat, fade * 0.86);
      },
    };
  }

  // ============================================================================
  // 10X. Mirror Aegis (`mirror_aegis`) — 3.2s Crystalline Prism Barrier + 5 Counter-Darts
  // ============================================================================
  private buildMirrorAegisEffect(
    root: THREE.Group,
    mats: THREE.Material[],
    sc: number,
    cr: number,
    cg: number,
    cb: number,
  ): { dur: number; tick: (age: number, dt: number, u: number) => void } {
    const dur = 3.2;

    const prismIce = this.rgb(lerp(cr, 0.52, 0.55), lerp(cg, 0.94, 0.55), lerp(cb, 1.0, 0.55));
    const prismPink = this.rgb(0.88, 0.62, 1.0);
    const prismInk = this.darkCore(0.12, 0.34, 0.55);

    const plateMat = this.trackCrystal(mats, this.darkBody(0.14, 0.38, 0.62, 0.28), prismIce, { doubleSide: true });
    const dartMat = this.trackCrystal(mats, this.darkBody(0.26, 0.18, 0.48, 0.28), prismPink);
    const domeMat = this.trackBeam(mats, prismIce, this.darkBody(0.12, 0.32, 0.58, 0.22), { shellMode: true });
    const runeMat = this.trackRune(mats, prismIce, prismInk, { style: 1 });

    const dome = new THREE.Mesh(this.geos.unitDome, domeMat);
    dome.name = 'mirrorAegisDome';
    dome.position.y = 0.08 * sc;

    const floorSeal = new THREE.Mesh(this.geos.unitDisc, runeMat);
    floorSeal.name = 'mirrorAegisFloor';
    floorSeal.rotation.x = -Math.PI * 0.5;
    floorSeal.position.y = 0.1 * sc;

    const orbitGroup = new THREE.Group();
    orbitGroup.name = 'mirrorAegisOrbit';
    root.add(dome, floorSeal, orbitGroup);

    const plates: THREE.Mesh[] = [];
    const darts: THREE.Mesh[] = [];
    for (let k = 0; k < 5; k++) {
      const ang = (k / 5) * Math.PI * 2;
      const plate = new THREE.Mesh(this.geos.shieldPlate, plateMat);
      plate.name = `mirrorPlate${k}`;
      plate.position.set(Math.cos(ang) * 1.9 * sc, 1.2 * sc, Math.sin(ang) * 1.9 * sc);
      plate.rotation.y = -ang + Math.PI * 0.5;
      orbitGroup.add(plate);
      plates.push(plate);

      const dart = new THREE.Mesh(this.geos.lanceConeZ, dartMat);
      dart.name = `mirrorCounterDart${k}`;
      dart.position.set(Math.cos(ang) * 2.15 * sc, 2.05 * sc, Math.sin(ang) * 2.15 * sc);
      dart.rotation.y = -ang - Math.PI * 0.5;
      orbitGroup.add(dart);
      darts.push(dart);
    }

    return {
      dur,
      tick: (age, dt, u) => {
        const inA = smoothstep(0, 0.07, u);
        const outA = 1 - smoothstep(0.88, 1.0, u);
        const alpha = inA * outA;

        dome.scale.set(2.3 * sc * inA, 2.5 * sc * inA, 2.3 * sc * inA);
        dome.rotation.y -= dt * 0.8;
        floorSeal.scale.setScalar(3.2 * sc * inA);
        floorSeal.rotation.z += dt * 0.95;
        orbitGroup.rotation.y += dt * 1.35;

        for (let k = 0; k < plates.length; k++) {
          const bob = Math.sin(age * 4.2 + k * 1.25) * 0.14 * sc;
          plates[k].position.y = 1.2 * sc + bob;
          plates[k].scale.setScalar(sc * 0.92 * inA);
          darts[k].position.y = 2.05 * sc - bob * 0.7;
          darts[k].scale.set(sc * 0.24 * inA, sc * 0.24 * inA, sc * 1.15 * inA);
        }

        this.setOpacity(plateMat, alpha * 0.96);
        this.setOpacity(dartMat, alpha * 0.98);
        this.setOpacity(domeMat, alpha * 0.44);
        this.setOpacity(runeMat, alpha * 0.92);
      },
    };
  }

  // ============================================================================
  // 10Y. Solar Pillar (`solar_pillar`) — 2.4s Colossal 5.5-Block Molten Sun-Forge Beam
  // ============================================================================
  private buildSolarPillarEffect(
    root: THREE.Group,
    mats: THREE.Material[],
    sc: number,
    cr: number,
    cg: number,
    cb: number,
  ): { dur: number; tick: (age: number, dt: number, u: number) => void } {
    const dur = 2.4;
    const pillarH = 24.0 * sc;
    const pillarR = 5.5 * sc;

    const sunGold = this.rgb(lerp(cr, 1.0, 0.55), lerp(cg, 0.62, 0.55), lerp(cb, 0.14, 0.55));
    const moltenCore = this.rgb(1.0, 0.88, 0.42);
    const solarInk = this.darkCore(0.42, 0.14, 0.02);

    const coreMat = this.trackBeam(mats, moltenCore, sunGold, { additive: true });
    const sheathMat = this.trackBeam(mats, sunGold, this.darkBody(0.45, 0.14, 0.04, 0.26));
    const crownMat = this.trackSlash(mats, sunGold, solarInk, { wrap: true });
    const runeMat = this.trackRune(mats, sunGold, solarInk, { style: 0 });

    const coreCyl = new THREE.Mesh(this.geos.unitCylY, coreMat);
    coreCyl.name = 'solarPillarCore';
    const sheathCyl = new THREE.Mesh(this.geos.hexBeaconY, sheathMat);
    sheathCyl.name = 'solarPillarSheath';
    const floorRune = new THREE.Mesh(this.geos.unitDisc, runeMat);
    floorRune.name = 'solarPillarFloorRune';
    floorRune.rotation.x = -Math.PI * 0.5;
    floorRune.position.y = 0.12 * sc;
    const flameCrown = new THREE.Mesh(this.geos.flameRing, crownMat);
    flameCrown.name = 'solarPillarFlameCrown';
    flameCrown.position.y = 0.16 * sc;

    root.add(coreCyl, sheathCyl, floorRune, flameCrown);

    const heatRings: THREE.Mesh[] = [];
    for (let k = 0; k < 3; k++) {
      const hr = new THREE.Mesh(this.geos.thickTorus, crownMat);
      hr.name = `solarHeatRing${k}`;
      hr.rotation.x = Math.PI * 0.5;
      root.add(hr);
      heatRings.push(hr);
    }

    return {
      dur,
      tick: (age, dt, u) => {
        const pop = 1 - Math.exp(-age * 11.0);
        const outA = 1 - smoothstep(0.84, 1.0, u);
        const alpha = smoothstep(0, 0.05, u) * outA;
        const pulse = 0.9 + 0.1 * Math.sin(age * 16.0);

        const cR = 1.45 * sc * pop * pulse;
        const sR = 3.8 * sc * pop;
        coreCyl.scale.set(cR, pillarH, cR);
        sheathCyl.scale.set(sR, pillarH, sR);
        sheathCyl.rotation.y += dt * 4.2;

        floorRune.scale.setScalar(pillarR * pop);
        floorRune.rotation.z += dt * 1.1;
        flameCrown.scale.set(2.25 * sc * pop, 2.2 * sc * pop, 2.25 * sc * pop);
        flameCrown.rotation.y -= dt * 2.8;

        for (let k = 0; k < heatRings.length; k++) {
          const ph = ((age / 0.4) + k / 3) % 1;
          const hr = heatRings[k];
          hr.position.y = lerp(pillarH * 0.55, 0.25 * sc, ph);
          const rr = lerp(2.2, 5.6, ph) * sc * pop;
          hr.scale.set(rr, rr, rr * 0.34);
          hr.rotation.z += dt * (k % 2 === 0 ? 4.0 : -4.0);
        }

        const erodeU = smoothstep(0.78, 1.0, u);
        coreMat.uniforms.uProgress.value = erodeU;
        sheathMat.uniforms.uProgress.value = erodeU;
        crownMat.uniforms.uProgress.value = erodeU;
        this.setOpacity(coreMat, alpha * 0.86);
        this.setOpacity(sheathMat, alpha * 0.88);
        this.setOpacity(crownMat, alpha * 0.92);
        this.setOpacity(runeMat, alpha * 0.94);
      },
    };
  }

  // ============================================================================
  // 10Z. Void Rift Cut (`void_rift_cut`) — 18-Block Dimensional Slash + 0.45s Eclipse Rupture
  // ============================================================================
  private buildVoidRiftCutEffect(
    root: THREE.Group,
    mats: THREE.Material[],
    yaw: number,
    sc: number,
    cr: number,
    cg: number,
    cb: number,
  ): { dur: number; tick: (age: number, dt: number, u: number) => void } {
    const dur = 1.45;
    const detonateAt = 0.45;
    const cutLen = 18.0 * sc;
    root.rotation.y = yaw;

    const riftMagenta = this.rgb(lerp(cr, 0.82, 0.55), lerp(cg, 0.18, 0.55), lerp(cb, 1.0, 0.55));
    const eclipseRed = this.rgb(1.0, 0.18, 0.48);
    const voidInk = this.darkCore(0.12, 0.015, 0.18, 0.02);

    const outerMat = this.trackSlash(mats, riftMagenta, voidInk);
    const coreMat = this.trackSlash(mats, eclipseRed, voidInk);
    const fissureMat = this.trackSlash(mats, riftMagenta, voidInk);
    const runeMat = this.trackRune(mats, riftMagenta, voidInk, { style: 0 });

    const seamGroup = new THREE.Group();
    seamGroup.name = 'voidRiftSeam';
    seamGroup.position.set(0, 1.5 * sc, -cutLen * 0.5);
    seamGroup.rotation.y = Math.PI * 0.5;

    const slashOuter = new THREE.Mesh(this.geos.slashOuter, outerMat);
    slashOuter.name = 'voidRiftSlashOuter';
    const slashCore = new THREE.Mesh(this.geos.slashCore, coreMat);
    slashCore.name = 'voidRiftSlashCore';
    slashCore.position.z = 0.04;
    seamGroup.add(slashOuter, slashCore);
    root.add(seamGroup);

    const glint = new THREE.Mesh(this.geos.glintStar, coreMat);
    glint.name = 'voidRiftGlint';
    glint.position.set(0, 1.5 * sc, -cutLen * 0.5);
    root.add(glint);

    const fissure = new THREE.Mesh(this.geos.fissureOuter, fissureMat);
    fissure.name = 'voidRiftFissure';
    fissure.position.y = 0.12 * sc;
    root.add(fissure);

    const originRune = new THREE.Mesh(this.geos.unitDisc, runeMat);
    originRune.rotation.x = -Math.PI * 0.5;
    originRune.position.set(0, 0.1 * sc, -cutLen * 0.5);
    root.add(originRune);

    const ruptures: THREE.Mesh[] = [];
    for (let k = 0; k < 4; k++) {
      const rSl = new THREE.Mesh(this.geos.slashOuter, coreMat);
      rSl.name = `voidRiftRupture${k}`;
      rSl.position.set(0, 1.6 * sc, -cutLen * (0.2 + k * 0.2));
      rSl.rotation.set(0.15, (k % 2 === 0 ? 1 : -1) * 0.45, (k % 2 === 0 ? 1 : -1) * 0.92);
      rSl.visible = false;
      root.add(rSl);
      ruptures.push(rSl);
    }

    return {
      dur,
      tick: (age, dt) => {
        if (age < detonateAt) {
          const p = clamp(age / detonateAt, 0, 1);
          const lengthFactor = (cutLen / 7.6) * (1 - Math.exp(-p * 9.0));
          const tremor = 0.22 + 0.14 * Math.sin(age * 46.0);
          seamGroup.scale.set(lengthFactor, sc * tremor, sc);
          glint.visible = true;
          glint.scale.setScalar(sc * lerp(0.6, 1.85, p));
          glint.rotation.z += dt * 9.5;
          fissure.scale.set(sc * 0.85, sc, cutLen * p);
          originRune.scale.setScalar(sc * lerp(0.8, 3.2, p));

          for (let k = 0; k < ruptures.length; k++) ruptures[k].visible = false;

          outerMat.uniforms.uProgress.value = p * 0.18;
          coreMat.uniforms.uProgress.value = p * 0.18;
          outerMat.uniforms.uFlash.value = 0.2;
          coreMat.uniforms.uFlash.value = 0.25;
          this.setOpacity(outerMat, 0.92);
          this.setOpacity(coreMat, 0.95);
          this.setOpacity(fissureMat, 0.78);
          this.setOpacity(runeMat, 0.75);
        } else {
          const p = clamp((age - detonateAt) / (dur - detonateAt), 0, 1);
          const fade = Math.pow(1 - p, 1.5);
          const flash = Math.exp(-p * 7.5);
          const widen = p < 0.2 ? lerp(0.4, 2.75, p / 0.2) : lerp(2.75, 0.12, (p - 0.2) / 0.8);

          seamGroup.scale.set(cutLen / 7.6, sc * widen, sc);
          glint.visible = p < 0.45;
          glint.scale.setScalar(sc * lerp(2.6, 0.3, p / 0.45));
          glint.rotation.z -= dt * 14.0;
          fissure.scale.set(sc * lerp(2.1, 0.5, p), sc, cutLen);
          originRune.scale.setScalar(sc * lerp(3.4, 6.2, 1 - Math.exp(-p * 7.0)));

          for (let k = 0; k < ruptures.length; k++) {
            ruptures[k].visible = true;
            ruptures[k].scale.set(sc * lerp(0.45, 1.2, 1 - Math.exp(-p * 9.0)), sc * widen * 0.82, sc);
          }

          outerMat.uniforms.uProgress.value = p;
          coreMat.uniforms.uProgress.value = p;
          fissureMat.uniforms.uProgress.value = p;
          runeMat.uniforms.uProgress.value = p;
          outerMat.uniforms.uFlash.value = flash;
          coreMat.uniforms.uFlash.value = flash;
          this.setOpacity(outerMat, fade * 0.98);
          this.setOpacity(coreMat, fade);
          this.setOpacity(fissureMat, fade * 0.9);
          this.setOpacity(runeMat, fade * 0.88);
        }
      },
    };
  }

  // ============================================================================
  // 10AA. Comet Barrage (`comet_barrage`) — 6 Staggered Homing Azure-Gold Star-Comets
  // ============================================================================
  private buildCometBarrageEffect(
    root: THREE.Group,
    mats: THREE.Material[],
    yaw: number,
    sc: number,
    cr: number,
    cg: number,
    cb: number,
  ): { dur: number; tick: (age: number, dt: number, u: number) => void } {
    const dur = 1.65;
    root.rotation.y = yaw;

    const azureRim = this.rgb(lerp(cr, 0.32, 0.55), lerp(cg, 0.82, 0.55), lerp(cb, 1.0, 0.55));
    const starGold = this.rgb(1.0, 0.86, 0.34);
    const astralInk = this.darkCore(0.08, 0.24, 0.48);

    const starMat = this.trackCrystal(mats, this.darkBody(0.14, 0.32, 0.58, 0.28), starGold);
    const tailMat = this.trackBeam(mats, azureRim, this.darkBody(0.12, 0.34, 0.65, 0.26));
    const ringMat = this.trackSlash(mats, starGold, astralInk, { wrap: true });
    const runeMat = this.trackRune(mats, azureRim, astralInk, { style: 0 });

    const astrolabe = new THREE.Group();
    astrolabe.name = 'cometAstrolabe';
    astrolabe.position.set(0, 3.2 * sc, 0);
    const astroRune = new THREE.Mesh(this.geos.unitDisc, runeMat);
    astroRune.rotation.x = -Math.PI * 0.5;
    const astroStar = new THREE.Mesh(this.geos.starPoly, ringMat);
    astrolabe.add(astroRune, astroStar);
    root.add(astrolabe);

    interface CometShot {
      group: THREE.Group;
      head: THREE.Mesh;
      tail: THREE.Mesh;
      ring: THREE.Mesh;
      startT: number;
      sideX: number;
      arcH: number;
    }

    const shots: CometShot[] = [];
    for (let k = 0; k < 6; k++) {
      const salvo = Math.floor(k / 2);
      const side = k % 2 === 0 ? -1 : 1;
      const g = new THREE.Group();
      g.name = `cometShot${k}`;
      g.visible = false;

      const head = new THREE.Mesh(this.geos.fourPointStar, starMat);
      head.scale.setScalar(0.55);
      const tail = new THREE.Mesh(this.geos.lanceConeZ, tailMat);
      tail.rotation.y = Math.PI;
      tail.scale.set(0.36, 0.36, 2.8);
      const ring = new THREE.Mesh(this.geos.thinTorus, ringMat);
      ring.scale.setScalar(0.65);

      g.add(head, tail, ring);
      root.add(g);
      shots.push({
        group: g,
        head,
        tail,
        ring,
        startT: salvo * 0.18,
        sideX: side * (1.2 + salvo * 0.65) * sc,
        arcH: (2.8 + (k % 3) * 0.7) * sc,
      });
    }

    return {
      dur,
      tick: (age, dt, u) => {
        const alpha = smoothstep(0, 0.06, u) * (1 - smoothstep(0.78, 1.0, u));
        astrolabe.scale.setScalar(sc * lerp(0.5, 2.8, 1 - Math.exp(-age * 9.0)));
        astrolabe.rotation.y += dt * 2.2;

        for (let k = 0; k < shots.length; k++) {
          const sh = shots[k];
          const localAge = age - sh.startT;
          if (localAge < 0 || localAge > 0.95) {
            sh.group.visible = false;
            continue;
          }
          const lu = clamp(localAge / 0.95, 0, 1);
          sh.group.visible = true;
          const z = -17.5 * sc * Math.pow(lu, 0.92);
          const x = sh.sideX * Math.sin(lu * Math.PI);
          const y = lerp(sh.arcH, 0.55 * sc, lu) + Math.sin(lu * Math.PI) * 1.4 * sc;
          sh.group.position.set(x, y, z);
          sh.head.rotation.z += dt * 12.0;
          sh.ring.scale.setScalar(lerp(0.4, 1.35, lu));
        }

        this.setOpacity(starMat, alpha * 0.98);
        this.setOpacity(tailMat, alpha * 0.9);
        this.setOpacity(ringMat, alpha * 0.92);
        this.setOpacity(runeMat, alpha * 0.88);
      },
    };
  }

  // ============================================================================
  // 10AB. Abyssal Crown (`abyssal_crown`) — 5.0s Sovereign Crown + 4 Orbiting Crimson Blades
  // ============================================================================
  private buildAbyssalCrownEffect(
    root: THREE.Group,
    mats: THREE.Material[],
    sc: number,
    cr: number,
    cg: number,
    cb: number,
  ): { dur: number; tick: (age: number, dt: number, u: number) => void } {
    const dur = 5.0;

    const crimsonRim = this.rgb(lerp(cr, 0.96, 0.6), lerp(cg, 0.12, 0.6), lerp(cb, 0.34, 0.6));
    const abyssViolet = this.rgb(0.68, 0.12, 0.88);
    const abyssInk = this.darkCore(0.18, 0.015, 0.08, 0.02);

    const bladeMat = this.trackCrystal(mats, this.darkBody(0.18, 0.02, 0.06, 0.14), crimsonRim);
    const auraMat = this.trackSlash(mats, crimsonRim, abyssInk);
    const crownRingMat = this.trackSlash(mats, crimsonRim, abyssInk, { wrap: true });
    const accentRingMat = this.trackSlash(mats, abyssViolet, abyssInk, { wrap: true });
    const floorMat = this.trackRune(mats, crimsonRim, abyssInk, { style: 0 });

    const haloGroup = new THREE.Group();
    haloGroup.name = 'abyssalCrownHalo';
    haloGroup.position.set(0, 2.15 * sc, 0);
    const hexCrown = new THREE.Mesh(this.geos.hexTorus, crownRingMat);
    hexCrown.rotation.x = Math.PI * 0.5;
    const innerCrown = new THREE.Mesh(this.geos.thinTorus, accentRingMat);
    innerCrown.rotation.set(Math.PI * 0.5 + 0.18, 0, 0);
    innerCrown.scale.setScalar(0.76);
    haloGroup.add(hexCrown, innerCrown);
    root.add(haloGroup);

    const floorSeal = new THREE.Mesh(this.geos.unitDisc, floorMat);
    floorSeal.name = 'abyssalCrownFloor';
    floorSeal.rotation.x = -Math.PI * 0.5;
    floorSeal.position.y = 0.1 * sc;
    root.add(floorSeal);

    const blades: { group: THREE.Group; core: THREE.Mesh; aura: THREE.Mesh }[] = [];
    for (let k = 0; k < 4; k++) {
      const bg = new THREE.Group();
      bg.name = `abyssalBlade${k}`;
      const core = new THREE.Mesh(this.geos.fourPointStar, bladeMat);
      core.scale.set(0.48, 0.95, 0.48);
      const aura = new THREE.Mesh(this.geos.crescentCore, auraMat);
      aura.scale.setScalar(0.42);
      bg.add(core, aura);
      root.add(bg);
      blades.push({ group: bg, core, aura });
    }

    return {
      dur,
      tick: (age, dt, u) => {
        const inA = smoothstep(0, 0.05, u);
        const outA = 1 - smoothstep(0.9, 1.0, u);
        const alpha = inA * outA;

        haloGroup.scale.setScalar(sc * 1.15 * inA);
        hexCrown.rotation.z += dt * 1.4;
        innerCrown.rotation.z -= dt * 2.2;
        floorSeal.scale.setScalar(3.2 * sc * inA);
        floorSeal.rotation.z -= dt * 0.7;

        const baseR = 2.35 * sc * inA;
        for (let k = 0; k < blades.length; k++) {
          const ang = age * 2.4 + (k * Math.PI) / 2;
          // Periodic 0.5s staggered lance surge
          const lancePhase = ((age + k * 0.125) % 0.5) / 0.5;
          const surge = lancePhase < 0.25 ? Math.sin((lancePhase / 0.25) * Math.PI) * 1.35 * sc : 0;
          const r = baseR + surge;
          const y = (1.65 + Math.sin(age * 3.6 + k * 1.57) * 0.26) * sc;
          const bl = blades[k];
          bl.group.position.set(Math.cos(ang) * r, y, Math.sin(ang) * r);
          bl.group.rotation.y = -ang + Math.PI * 0.5;
          bl.group.scale.setScalar(sc * inA * (1 + surge * 0.12));
          bl.core.rotation.z += dt * 5.2;
        }

        const erodeU = smoothstep(0.86, 1.0, u);
        auraMat.uniforms.uProgress.value = erodeU;
        crownRingMat.uniforms.uProgress.value = erodeU;
        accentRingMat.uniforms.uProgress.value = erodeU;
        this.setOpacity(bladeMat, alpha * 0.98);
        this.setOpacity(auraMat, alpha * 0.92);
        this.setOpacity(crownRingMat, alpha * 0.94);
        this.setOpacity(accentRingMat, alpha * 0.86);
        this.setOpacity(floorMat, alpha * 0.88);
      },
    };
  }

  // ============================================================================
  // 11. Elemental Reaction VFX (`spawnReaction`) — Dark-Core Anime Shatter / X-Slash / Rune
  // ============================================================================
  private buildReactionEffect(
    root: THREE.Group,
    mats: THREE.Material[],
    kind: string,
    cr: number,
    cg: number,
    cb: number,
  ): { dur: number; tick: (age: number, dt: number, u: number) => void } {
    const dur = 0.85;
    const isFrost = kind.includes('shatter') || kind.includes('freeze') || kind.includes('superconduct') || kind.includes('frost');
    const isFlame = kind.includes('melt') || kind.includes('overload') || kind.includes('vapor') || kind.includes('burn');
    const isSwirl = kind.includes('swirl') || kind.includes('gale') || kind.includes('electro');

    const edge = isFrost
      ? this.rgb(lerp(cr, 0.42, 0.45), lerp(cg, 0.92, 0.45), lerp(cb, 1.0, 0.45))
      : isFlame
        ? this.rgb(lerp(cr, 1.0, 0.45), lerp(cg, 0.48, 0.45), lerp(cb, 0.18, 0.45))
        : this.rgb(cr, cg, cb);
    const inkCore = this.darkCore(edge.r, edge.g, edge.b, 0.06);

    const slashMat = this.trackSlash(mats, edge, inkCore);
    const ringMat = this.trackSlash(mats, edge, inkCore, { wrap: true });
    const runeMat = this.trackRune(mats, edge, inkCore, { style: isFrost ? 1 : isSwirl ? 0 : 2 });
    const shardMat = this.trackCrystal(mats, this.darkBody(edge.r, edge.g, edge.b, 0.24), edge);

    // Expanding procedural geometric burst glyph
    const runeDisc = new THREE.Mesh(this.geos.unitDisc, runeMat);
    runeDisc.name = 'reactionRuneRing';
    runeDisc.rotation.x = -Math.PI * 0.5;
    runeDisc.position.y = 0.12;
    root.add(runeDisc);

    // Crisscrossing WuWa dark-core X-slash burst
    const slash0 = new THREE.Mesh(this.geos.slashOuter, slashMat);
    slash0.name = 'reactionSlashCross0';
    slash0.position.y = 1.1;
    slash0.rotation.set(0.15, 0.4, 0.72);

    const slash1 = new THREE.Mesh(this.geos.slashOuter, slashMat);
    slash1.name = 'reactionSlashCross1';
    slash1.position.y = 1.1;
    slash1.rotation.set(-0.15, -0.4, -0.72);
    root.add(slash0, slash1);

    // Twin tilted shockwave rings
    const ring0 = new THREE.Mesh(this.geos.thickTorus, ringMat);
    ring0.name = 'reactionShockRing0';
    ring0.position.y = 1.05;
    ring0.rotation.set(Math.PI * 0.5 + 0.35, 0.2, 0);

    const ring1 = new THREE.Mesh(this.geos.thinTorus, ringMat);
    ring1.name = 'reactionShockRing1';
    ring1.position.y = 1.05;
    ring1.rotation.set(Math.PI * 0.5 - 0.35, -0.2, 0);
    root.add(ring0, ring1);

    // Sharp center glint star
    const glint = new THREE.Mesh(this.geos.glintStar, slashMat);
    glint.name = 'reactionGlint';
    glint.position.y = 1.1;
    root.add(glint);

    // 6 flying faceted elemental crystal shatter shards
    const shards: { mesh: THREE.Mesh; vx: number; vy: number; vz: number }[] = [];
    for (let k = 0; k < 6; k++) {
      const m = new THREE.Mesh(this.geos.octaShard, shardMat);
      m.name = `reactionShard${k}`;
      root.add(m);
      const a = k * GOLDEN_ANGLE;
      const spd = 2.8 + (k % 3) * 1.15;
      shards.push({
        mesh: m,
        vx: Math.cos(a) * spd,
        vy: 1.4 + (k % 3) * 0.65,
        vz: Math.sin(a) * spd,
      });
    }

    return {
      dur,
      tick: (age, dt, u) => {
        const ease = 1 - Math.exp(-u * 8.2);
        const fade = smoothstep(0, 0.06, u) * Math.pow(1 - u, 1.55);
        const flash = Math.exp(-u * 9.0);

        runeDisc.scale.setScalar(lerp(0.6, 4.2, ease));
        runeDisc.rotation.z += dt * (isSwirl ? 4.2 : 1.6);

        const slashWiden = u < 0.22 ? lerp(0.3, 1.45, u / 0.22) : lerp(1.45, 0.1, (u - 0.22) / 0.78);
        slash0.scale.set(lerp(0.35, 0.88, ease), slashWiden, 1);
        slash1.scale.set(lerp(0.35, 0.88, ease), slashWiden, 1);

        ring0.scale.setScalar(lerp(0.45, 3.8, ease));
        ring1.scale.setScalar(lerp(0.35, 3.1, ease));
        ring0.rotation.z += dt * 4.5;
        ring1.rotation.z -= dt * 5.2;

        glint.scale.setScalar(lerp(1.55, 0.2, ease));
        glint.rotation.z += dt * 8.5;

        for (let k = 0; k < shards.length; k++) {
          const sh = shards[k];
          sh.mesh.position.set(
            sh.vx * ease,
            Math.max(0.12, 1.05 + sh.vy * ease - u * u * 1.9),
            sh.vz * ease,
          );
          sh.mesh.rotation.set(age * 9 + k, age * 11, age * 7);
          sh.mesh.scale.set(0.75 * (1 - u * 0.5), 1.4 * (1 - u * 0.5), 0.55 * (1 - u * 0.5));
        }

        slashMat.uniforms.uFlash.value = flash;
        ringMat.uniforms.uFlash.value = flash * 0.8;
        this.setOpacity(slashMat, fade * 0.96);
        this.setOpacity(ringMat, fade * 0.92);
        this.setOpacity(runeMat, fade * 0.9);
        this.setOpacity(shardMat, fade);
      },
    };
  }

  // ============================================================================
  // 12. Quick-Swap Intro Skill VFX (`spawnIntro`) — Dark-Core Anime Arrival Entry
  // ============================================================================
  private buildIntroEffect(
    root: THREE.Group,
    mats: THREE.Material[],
    style: string,
    dir: THREE.Vector3,
    yaw: number,
    cr: number,
    cg: number,
    cb: number,
  ): { dur: number; tick: (age: number, dt: number, u: number) => void } {
    const dur = 0.78;
    root.rotation.y = yaw;

    const isPlunge = style.includes('plunge') || style.includes('drop') || style.includes('slam');
    const isBeam = style.includes('beam') || style.includes('blink') || style.includes('dash') || style.includes('rail');

    const edge = this.rgb(cr, cg, cb);
    const brightEdge = this.rgb(lerp(cr, 1, 0.14), lerp(cg, 1, 0.14), lerp(cb, 1, 0.14));
    const inkCore = this.darkCore(cr, cg, cb, 0.025);

    const runeMat = this.trackRune(mats, edge, inkCore, { style: isPlunge ? 2 : 0 });
    const slashMat = this.trackSlash(mats, edge, inkCore);
    const ringMat = this.trackSlash(mats, brightEdge, inkCore, { wrap: true });
    const beamMat = this.trackBeam(mats, edge, this.darkBody(cr, cg, cb, 0.22));
    const shardMat = this.trackCrystal(mats, this.darkBody(cr, cg, cb, 0.20), brightEdge);

    // Arrival rune seal beneath character
    const groundRune = new THREE.Mesh(this.geos.unitDisc, runeMat);
    groundRune.name = 'introGroundRune';
    groundRune.rotation.x = -Math.PI * 0.5;
    groundRune.position.y = 0.12;
    root.add(groundRune);

    // Twin sweeping WuWa dark-core crescent arrival slashes
    const arc0 = new THREE.Mesh(this.geos.crescentOuter, slashMat);
    arc0.name = 'introSweepArc0';
    arc0.position.set(0, 1.25, -0.4);
    arc0.rotation.set(0.24, -0.4, 0.42);

    const arc1 = new THREE.Mesh(this.geos.crescentCore, slashMat);
    arc1.name = 'introSweepArc1';
    arc1.position.set(0, 1.45, -0.4);
    arc1.rotation.set(-0.22, 0.4, -0.46);
    root.add(arc0, arc1);

    // Vertical plunge pillar or forward arrival dash plasma streak
    const flashBeam = new THREE.Mesh(isPlunge ? this.geos.unitCylY : this.geos.beamCylZ, beamMat);
    flashBeam.name = 'introFlashBeam';
    flashBeam.position.set(0, isPlunge ? 0 : 1.25, 0);
    if (!isPlunge && isBeam) {
      // Align beam slightly with pitch component while keeping root yaw
      flashBeam.rotation.x = Math.asin(clamp(dir.y, -0.95, 0.95));
    }
    root.add(flashBeam);

    // Razor-sharp dark-ink-cored impact shockwave ring (zero puffy plastic donut)
    const shockRing = new THREE.Mesh(this.geos.thinTorus, ringMat);
    shockRing.name = 'introShockRing';
    shockRing.rotation.x = Math.PI * 0.5;
    shockRing.position.y = 0.22;
    root.add(shockRing);

    const shockInner = isPlunge ? new THREE.Mesh(this.geos.hexTorus, ringMat) : null;
    if (shockInner) {
      shockInner.name = 'introShockInner';
      shockInner.rotation.x = Math.PI * 0.5;
      shockInner.position.y = 0.18;
      root.add(shockInner);
    }

    // 4 faceted prism crystals bursting outward on entry
    const crystals: THREE.Mesh[] = [];
    for (let k = 0; k < 4; k++) {
      const m = new THREE.Mesh(this.geos.octaShard, shardMat);
      m.name = `introCrystal${k}`;
      root.add(m);
      crystals.push(m);
    }

    return {
      dur,
      tick: (age, dt, u) => {
        const ease = 1 - Math.exp(-u * 9.0);
        const fade = smoothstep(0, 0.06, u) * Math.pow(1 - u, 1.5);
        const flash = Math.exp(-u * 10.0);

        groundRune.scale.setScalar(lerp(0.65, 3.8, ease));
        groundRune.rotation.z += dt * 2.6;

        arc0.rotation.y = lerp(-1.1, 1.25, ease);
        arc1.rotation.y = lerp(1.1, -1.25, ease);
        const arcSc = lerp(0.65, 1.35, ease);
        arc0.scale.setScalar(arcSc);
        arc1.scale.setScalar(arcSc * 0.92);

        if (isPlunge) {
          const rad = lerp(0.95, 0.14, u);
          flashBeam.scale.set(rad, 9.5, rad);
        } else {
          const rad = lerp(0.45, 0.06, u);
          flashBeam.scale.set(rad, rad, isBeam ? 8.5 * ease : 4.5 * ease);
        }

        const shockR = lerp(0.5, 4.4, ease);
        shockRing.scale.set(shockR, shockR, shockR * 0.36);
        shockRing.rotation.z -= dt * 4.5;
        if (shockInner) {
          const innerR = lerp(0.35, 3.0, ease);
          shockInner.scale.set(innerR, innerR, innerR * 0.34);
          shockInner.rotation.z += dt * 6.2;
        }

        for (let k = 0; k < crystals.length; k++) {
          const ang = (k * Math.PI) / 2 + age * 4.5;
          const r = lerp(0.55, 3.1, ease);
          crystals[k].position.set(Math.cos(ang) * r, 0.75 + Math.sin(u * Math.PI) * 1.4, Math.sin(ang) * r);
          crystals[k].rotation.set(age * 8 + k, -ang, age * 6);
          crystals[k].scale.setScalar(lerp(1.1, 0.35, u));
        }

        slashMat.uniforms.uFlash.value = flash;
        ringMat.uniforms.uFlash.value = flash * 0.85;
        this.setOpacity(runeMat, fade * 0.92);
        this.setOpacity(slashMat, fade * 0.96);
        this.setOpacity(ringMat, fade * 0.94);
        this.setOpacity(beamMat, Math.pow(1 - u, 1.8) * 0.88);
        this.setOpacity(shardMat, fade);
      },
    };
  }

  // ============================================================================
  // 9H. Fallback Combat Art Spectacle (unknown keys still render dark-core shader VFX)
  // ============================================================================
  private buildFallbackEffect(
    root: THREE.Group,
    mats: THREE.Material[],
    yaw: number,
    sc: number,
    cr: number,
    cg: number,
    cb: number,
  ): { dur: number; tick: (age: number, dt: number, u: number) => void } {
    const dur = 0.85;
    root.rotation.y = yaw;

    const edge = this.rgb(cr, cg, cb);
    const ink = this.darkCore(cr, cg, cb);
    const mainMat = this.trackSlash(mats, edge, ink);
    const ringMat = this.trackSlash(mats, edge, ink, { wrap: true });
    const runeMat = this.trackRune(mats, edge, ink, { style: 0 });

    const crescent = new THREE.Mesh(this.geos.crescentOuter, mainMat);
    crescent.position.y = 1.25 * sc;
    const star = new THREE.Mesh(this.geos.glintStar, mainMat);
    star.position.y = 1.25 * sc;
    const ringA = new THREE.Mesh(this.geos.unitTorus, ringMat);
    ringA.rotation.x = Math.PI * 0.5;
    ringA.position.y = 0.18;
    const ringB = new THREE.Mesh(this.geos.thinTorus, ringMat);
    ringB.rotation.set(Math.PI * 0.35, 0.4, 0);
    ringB.position.y = 1.25 * sc;
    const floorRune = new THREE.Mesh(this.geos.unitDisc, runeMat);
    floorRune.rotation.x = -Math.PI * 0.5;
    floorRune.position.y = 0.1;

    root.add(crescent, star, ringA, ringB, floorRune);

    return {
      dur,
      tick: (_age, dt, u) => {
        const ease = 1 - Math.exp(-u * 7.0);
        const fade = smoothstep(0, 0.08, u) * Math.pow(1 - u, 1.5);

        crescent.rotation.y += dt * 10;
        crescent.scale.setScalar(sc * lerp(0.65, 1.45, ease));
        star.rotation.z += dt * 8;
        star.scale.setScalar(sc * lerp(1.3, 0.25, ease));
        const r = sc * lerp(0.45, 3.8, ease);
        ringA.scale.setScalar(r);
        floorRune.scale.setScalar(r);
        ringB.scale.setScalar(sc * lerp(0.55, 2.9, ease));
        ringB.rotation.z -= dt * 5;

        this.setOpacity(mainMat, fade * 0.95);
        this.setOpacity(ringMat, fade * 0.92);
        this.setOpacity(runeMat, fade * 0.88);
      },
    };
  }
}
