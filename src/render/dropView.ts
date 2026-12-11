// Dropped items as drawn: bobbing/spinning item mesh lit from its world cell,
// plus diegetic legendary loot pillars (tapered 6-sided faceted dark-core HDR sky-pillars
// and rotating astrolabe ground rune rings) for uncommon through mythic boss drops (`rarity >= 2`).
import * as THREE from 'three';
import { item } from '../data/items';
import { makeItemMaterial } from './batches';
import type { ItemModels } from './itemModel';

export const MAX_PILLAR_HDR = 2.2;

export interface LootPillarSpec {
  readonly rarity: number;
  readonly height: number;
  readonly radius: number;
  readonly opacity: number;
  readonly intensity: number;
  readonly spinSpeed: number;
  readonly pulseAmp: number;
  readonly pulseFreq: number;
  readonly rimHex: number;
  readonly accentHex: number;
  readonly rimHdr: number;
  readonly accentHdr: number;
  readonly dualMix: number;
  readonly hasRuneRing: boolean;
  readonly runeRadius: number;
  readonly runeSpeed: number;
  readonly runePulseAmp: number;
  readonly runeOpacity: number;
  readonly runeStyle: number;
  readonly hasOuterRuneRing: boolean;
  readonly outerRuneRadius: number;
  readonly outerRuneSpeed: number;
}

/**
 * Mythic Ascension Scaling table (Rarity 2..6):
 * - Rarity 2 (Uncommon): sleek 2.0-block subtle spire
 * - Rarity 3 (Rare): 3.0-block crystal spire + subtle ground rune ring
 * - Rarity 4 (Epic): 4.2-block spire + rotating rune ring
 * - Rarity 5 (Legendary): 5.4-block soaring pillar + ornate pulsing rune ring
 * - Rarity 6 (Mythic / Boss Drops / Wing Cores / Signature Weapons):
 *   6.8-block soaring golden-crimson celestial pillar + double counter-rotating rune ring
 */
export const LOOT_PILLAR_SPECS: Readonly<Record<number, LootPillarSpec>> = {
  2: {
    rarity: 2,
    height: 2.0,
    radius: 0.115,
    opacity: 0.72,
    intensity: 0.72,
    spinSpeed: 0.85,
    pulseAmp: 0.06,
    pulseFreq: 3.0,
    rimHex: 0x5aa9ff,
    accentHex: 0x9ad8ff,
    rimHdr: 1.48,
    accentHdr: 1.72,
    dualMix: 0.0,
    hasRuneRing: false,
    runeRadius: 0,
    runeSpeed: 0,
    runePulseAmp: 0,
    runeOpacity: 0,
    runeStyle: 0,
    hasOuterRuneRing: false,
    outerRuneRadius: 0,
    outerRuneSpeed: 0,
  },
  3: {
    rarity: 3,
    height: 3.0,
    radius: 0.145,
    opacity: 0.80,
    intensity: 0.86,
    spinSpeed: 1.05,
    pulseAmp: 0.08,
    pulseFreq: 3.4,
    rimHex: 0xc07bff,
    accentHex: 0xe6beff,
    rimHdr: 1.66,
    accentHdr: 1.88,
    dualMix: 0.15,
    hasRuneRing: true,
    runeRadius: 0.64,
    runeSpeed: 0.48,
    runePulseAmp: 0.025,
    runeOpacity: 0.68,
    runeStyle: 0.0,
    hasOuterRuneRing: false,
    outerRuneRadius: 0,
    outerRuneSpeed: 0,
  },
  4: {
    rarity: 4,
    height: 4.2,
    radius: 0.18,
    opacity: 0.86,
    intensity: 0.98,
    spinSpeed: 1.25,
    pulseAmp: 0.10,
    pulseFreq: 3.8,
    rimHex: 0xffa13c,
    accentHex: 0xffe08a,
    rimHdr: 1.82,
    accentHdr: 2.02,
    dualMix: 0.30,
    hasRuneRing: true,
    runeRadius: 0.78,
    runeSpeed: 0.74,
    runePulseAmp: 0.04,
    runeOpacity: 0.80,
    runeStyle: 1.0,
    hasOuterRuneRing: false,
    outerRuneRadius: 0,
    outerRuneSpeed: 0,
  },
  5: {
    rarity: 5,
    height: 5.4,
    radius: 0.22,
    opacity: 0.90,
    intensity: 1.12,
    spinSpeed: 1.45,
    pulseAmp: 0.12,
    pulseFreq: 4.2,
    rimHex: 0xff5f8a,
    accentHex: 0xffc69a,
    rimHdr: 1.96,
    accentHdr: 2.12,
    dualMix: 0.55,
    hasRuneRing: true,
    runeRadius: 0.96,
    runeSpeed: 0.92,
    runePulseAmp: 0.075,
    runeOpacity: 0.88,
    runeStyle: 2.0,
    hasOuterRuneRing: false,
    outerRuneRadius: 0,
    outerRuneSpeed: 0,
  },
  6: {
    rarity: 6,
    height: 6.8,
    radius: 0.275,
    opacity: 0.94,
    intensity: 1.28,
    spinSpeed: 1.65,
    pulseAmp: 0.14,
    pulseFreq: 4.6,
    rimHex: 0xffe27a,
    accentHex: 0xff3b58,
    rimHdr: 2.12,
    accentHdr: 2.18,
    dualMix: 1.0,
    hasRuneRing: true,
    runeRadius: 1.02,
    runeSpeed: 0.96,
    runePulseAmp: 0.065,
    runeOpacity: 0.94,
    runeStyle: 3.0,
    hasOuterRuneRing: true,
    outerRuneRadius: 1.46,
    outerRuneSpeed: -0.68,
  },
};

export function getLootPillarSpec(rarity: number): LootPillarSpec | null {
  const clamped = Math.max(0, Math.min(6, Math.floor(rarity)));
  return LOOT_PILLAR_SPECS[clamped] ?? null;
}

/** Clamps a scaled hex color so every RGB channel stays strictly within [0, MAX_PILLAR_HDR] (<= 2.2). */
function makeClampedHdrColor(hex: number, scale: number, maxVal = MAX_PILLAR_HDR): THREE.Color {
  const c = new THREE.Color(hex);
  c.r = Math.min(maxVal, Math.max(0, c.r * scale));
  c.g = Math.min(maxVal, Math.max(0, c.g * scale));
  c.b = Math.min(maxVal, Math.max(0, c.b * scale));
  return c;
}

/** Builds a rich obsidian dark-core tint subtly infused with the rarity hue (zero washed-out white core). */
function makeDarkCoreColor(hex: number, tint = 0.12): THREE.Color {
  const c = new THREE.Color(hex);
  c.r = Math.min(0.35, 0.024 + c.r * tint);
  c.g = Math.min(0.35, 0.018 + c.g * (tint * 0.85));
  c.b = Math.min(0.35, 0.032 + c.b * (tint * 1.15));
  return c;
}

/**
 * Builds a tapered 6-sided faceted crystalline sky-pillar geometry spanning y = 0..1 (zero BoxGeometry).
 * Features a faceted crystal-cut base pedestal that tapers gracefully into a soaring celestial spire.
 */
function buildSkyPillarGeo(): THREE.BufferGeometry {
  const rings = [
    { y: 0.00, r: 0.72 },
    { y: 0.08, r: 1.08 },
    { y: 0.24, r: 0.88 },
    { y: 0.56, r: 0.62 },
    { y: 0.84, r: 0.34 },
    { y: 1.00, r: 0.14 },
  ];
  const sides = 6;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let r = 0; r < rings.length; r++) {
    const ring = rings[r];
    const twist = ring.y * (Math.PI / sides) * 0.65;
    for (let s = 0; s <= sides; s++) {
      const u = s / sides;
      const a = u * Math.PI * 2 + twist;
      // Alternating facet bevel modulation so all 6 crystal ridges catch Fresnel rim light crisply
      const facet = (s % 2) === 0 ? 1.10 : 0.90;
      const rad = ring.r * facet;
      positions.push(Math.cos(a) * rad, ring.y, Math.sin(a) * rad);
      uvs.push(u, ring.y);
    }
  }

  const stride = sides + 1;
  for (let r = 0; r < rings.length - 1; r++) {
    const rowA = r * stride;
    const rowB = (r + 1) * stride;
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
  geo.computeBoundingSphere();
  return geo;
}

/**
 * Builds a flat circular disc geometry in the XZ plane (radius 1.0, UV centered at 0.5, 0.5)
 * for the rotating geometric astrolabe ground rune rings.
 */
function buildRuneDiscGeo(segments = 32): THREE.BufferGeometry {
  const positions: number[] = [0, 0, 0];
  const normals: number[] = [0, 1, 0];
  const uvs: number[] = [0.5, 0.5];
  const indices: number[] = [];

  for (let i = 0; i <= segments; i++) {
    const a = (i / segments) * Math.PI * 2;
    const cx = Math.cos(a);
    const cz = Math.sin(a);
    positions.push(cx, 0, cz);
    normals.push(0, 1, 0);
    uvs.push(0.5 + cx * 0.5, 0.5 + cz * 0.5);
  }

  for (let i = 1; i <= segments; i++) {
    indices.push(0, i + 1, i);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeBoundingSphere();
  return geo;
}

const PILLAR_VERT = /* glsl */ `
varying vec2 vUv;
varying vec3 vWorldN;
varying vec3 vViewDir;

void main() {
  vUv = uv;
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vWorldN = normalize(mat3(modelMatrix) * normal);
  vViewDir = normalize(cameraPosition - wp.xyz);
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

const PILLAR_FRAG = /* glsl */ `
uniform vec3 uCoreColor;
uniform vec3 uRimColor;
uniform vec3 uAccentColor;
uniform float uTime;
uniform float uOpacity;
uniform float uIntensity;
uniform float uDualMix;

varying vec2 vUv;
varying vec3 vWorldN;
varying vec3 vViewDir;

void main() {
  float ndv = abs(dot(normalize(vWorldN), normalize(vViewDir)));
  float fresnel = pow(max(1.0 - ndv, 0.0001), 1.72);

  // Smooth top and bottom soft fade so the sky-pillar anchors cleanly and dissolves into the sky
  float botFade = smoothstep(0.0, 0.11, vUv.y);
  float topFade = 1.0 - smoothstep(0.56, 1.0, vUv.y);
  float vEnv = botFade * pow(max(topFade, 0.0001), 1.35);

  // 6-sided crystal facet seam highlights aligned with the hexagonal vertices
  float facetEdge = pow(abs(cos(vUv.x * 18.849556)), 10.0);

  // Vertical scrolling shimmer streaks & rising celestial energy filaments
  float scrollSpeed = 3.2 + uIntensity * 1.45;
  float waveA = 0.5 + 0.5 * sin(vUv.y * 20.0 - uTime * scrollSpeed + sin(vUv.x * 12.56637) * 1.25);
  float waveB = 0.5 + 0.5 * sin(vUv.y * 34.0 - uTime * (scrollSpeed * 1.65) + vUv.x * 18.849556);
  float streakBand = pow(max(0.5 + 0.5 * cos(vUv.x * 18.849556 + vUv.y * 4.5 - uTime * 2.1), 0.0001), 5.0);
  float shimmer = pow(max(waveA, 0.0001), 3.2) * (0.45 + 0.55 * streakBand) + pow(max(waveB, 0.0001), 4.5) * 0.45;

  // Base altar crown glow right around the floating loot item
  float baseCrown = exp(-vUv.y * 4.8) * smoothstep(0.0, 0.09, vUv.y);

  // Dark obsidian inner core framed by razor-crisp HDR rim & scrolling shimmer filaments
  float rimMask = clamp(fresnel * 1.18 + facetEdge * 0.42 + shimmer * 0.58 + baseCrown * 0.42, 0.0, 1.0);
  float accentMix = clamp(
    shimmer * 0.72 +
    baseCrown * 0.35 +
    uDualMix * (0.34 + 0.36 * sin(vUv.y * 11.0 - uTime * 3.8 + vUv.x * 6.283185)),
    0.0,
    1.0
  );

  vec3 rimTint = mix(uRimColor, uAccentColor, accentMix);
  vec3 col = mix(uCoreColor, rimTint, smoothstep(0.16, 0.72, rimMask));
  col += mix(uRimColor, uAccentColor, 0.65) * (shimmer * 0.34 + facetEdge * fresnel * 0.28) * uIntensity;
  col = min(col, vec3(2.2));

  float coreAlpha = 0.24 + 0.14 * baseCrown;
  float alpha = clamp(mix(coreAlpha, 0.88, smoothstep(0.14, 0.82, rimMask)) * vEnv * uOpacity, 0.0, 0.90);
  if (alpha < 0.01) discard;
  gl_FragColor = vec4(col, alpha);
}
`;

const RUNE_VERT = /* glsl */ `
varying vec2 vUv;

void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const RUNE_FRAG = /* glsl */ `
uniform vec3 uCoreColor;
uniform vec3 uRimColor;
uniform vec3 uAccentColor;
uniform float uTime;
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
  float a = atan(p.y, p.x + 1e-6);

  float lineMask = 0.0;
  float accentMask = 0.0;
  float darkBed = 0.0;

  if (uStyle > 3.5) {
    // Mythic outer counter-rotating celestial astrolabe ring (open center so inner ring stays razor-crisp)
    float bandMask = smoothstep(0.58, 0.65, r) * (1.0 - smoothstep(0.96, 1.0, r));
    darkBed = bandMask * 0.36;

    float railOut = 1.0 - smoothstep(0.008, 0.026, abs(r - 0.94));
    float railIn = 1.0 - smoothstep(0.008, 0.024, abs(r - 0.72));
    float ticks = smoothstep(0.82, 0.95, cos(a * 24.0)) * step(0.74, r) * step(r, 0.92);
    float cardinal = pow(max(0.0001, abs(cos(a * 3.0))), 26.0) * smoothstep(0.64, 0.74, r) * (1.0 - smoothstep(0.92, 0.98, r));
    float diamonds = pow(max(0.0001, abs(cos((a + 0.5235988) * 6.0))), 22.0) * (1.0 - smoothstep(0.012, 0.055, abs(r - 0.83)));

    lineMask = clamp(railOut * 1.1 + railIn * 0.92 + ticks * 0.85 + cardinal * 1.1 + diamonds * 0.95, 0.0, 1.0);
    accentMask = clamp(cardinal * 0.95 + diamonds * 0.85 + railOut * 0.45 * (0.5 + 0.5 * sin(a * 6.0 - uTime * 4.0)), 0.0, 1.0);
  } else {
    // Inner astrolabe rune circle scaled by rarity tier (0=Rare, 1=Epic, 2=Legendary, 3=Mythic)
    darkBed = (1.0 - smoothstep(0.52, 0.98, r)) * (0.24 + uStyle * 0.04)
            + (1.0 - smoothstep(0.015, 0.065, abs(r - 0.92))) * 0.34;

    float rOuter = 1.0 - smoothstep(0.008, 0.025, abs(r - 0.92));
    float rMid = 1.0 - smoothstep(0.008, 0.024, abs(r - 0.62));
    float rInner = (1.0 - smoothstep(0.008, 0.022, abs(r - 0.30))) * step(0.5, uStyle);

    float tickFreq = uStyle < 0.5 ? 12.0 : 24.0;
    float ticksOuter = smoothstep(0.84, 0.96, cos(a * tickFreq)) * step(0.80, r) * step(r, 0.90);

    vec2 pr1 = rot2(uTime * 0.42) * p;
    vec2 pr2 = rot2(-uTime * 0.42) * p;
    float hexLine = (1.0 - smoothstep(0.009, 0.026, abs(hexDist(pr1) - 0.72))) * step(r, 0.88);
    float spokes = pow(max(0.0001, abs(cos(a * 3.0))), 28.0) * smoothstep(0.24, 0.36, r) * (1.0 - smoothstep(0.84, 0.92, r));

    float tri1 = 1.0 - smoothstep(0.010, 0.028, abs(triDist(pr1 * 1.42)));
    float tri2 = 1.0 - smoothstep(0.010, 0.028, abs(triDist(vec2(pr2.x, -pr2.y) * 1.42)));
    float starFiligree = max(tri1, tri2) * step(r, 0.84) * step(1.5, uStyle);

    float scanPulse = (1.0 - smoothstep(0.0, 0.045, abs(r - fract(uTime * 0.55))))
                    * (1.0 - smoothstep(0.75, 0.94, r)) * step(1.5, uStyle) * 0.55;
    float coreHalo = smoothstep(0.24, 0.0, r) * (0.28 + 0.14 * uStyle) * (0.8 + 0.2 * sin(uTime * 4.5));

    float filigree = hexLine * (0.65 + 0.12 * uStyle)
                   + spokes * step(0.5, uStyle) * 0.72
                   + starFiligree * 0.92;

    lineMask = clamp(rOuter * 1.12 + rMid * 0.84 + rInner * 0.78 + ticksOuter * 0.82 + filigree + scanPulse + coreHalo, 0.0, 1.0);
    accentMask = clamp(
      starFiligree * 0.85 +
      scanPulse * 0.95 +
      coreHalo * 0.75 +
      (uStyle > 2.5 ? (0.35 + 0.35 * sin(a * 6.0 + uTime * 3.6)) * rOuter : 0.0),
      0.0,
      1.0
    );
  }

  float sharpLine = smoothstep(0.18, 0.74, lineMask);
  vec3 neonCol = mix(uRimColor, uAccentColor, accentMask);
  vec3 col = mix(uCoreColor, neonCol, sharpLine);
  col = min(col, vec3(2.2));

  float edgeSoft = 1.0 - smoothstep(0.96, 1.0, r);
  float alpha = clamp((darkBed + sharpLine * 0.90) * edgeSoft * uOpacity, 0.0, 0.94);
  if (alpha < 0.01) discard;
  gl_FragColor = vec4(col, alpha);
}
`;

function createPillarMaterial(spec: LootPillarSpec): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    vertexShader: PILLAR_VERT,
    fragmentShader: PILLAR_FRAG,
    uniforms: {
      uCoreColor: { value: makeDarkCoreColor(spec.rimHex, 0.12) },
      uRimColor: { value: makeClampedHdrColor(spec.rimHex, spec.rimHdr) },
      uAccentColor: { value: makeClampedHdrColor(spec.accentHex, spec.accentHdr) },
      uTime: { value: 0 },
      uOpacity: { value: spec.opacity },
      uIntensity: { value: spec.intensity },
      uDualMix: { value: spec.dualMix },
    },
    transparent: true,
    depthWrite: false,
    blending: THREE.NormalBlending,
    side: THREE.DoubleSide,
    toneMapped: false,
  });
}

function createRuneMaterial(spec: LootPillarSpec, outer = false): THREE.ShaderMaterial {
  const primaryHex = outer ? spec.accentHex : spec.rimHex;
  const secondaryHex = outer ? spec.rimHex : spec.accentHex;
  const primaryHdr = outer ? spec.accentHdr : spec.rimHdr;
  const secondaryHdr = outer ? spec.rimHdr : spec.accentHdr;
  return new THREE.ShaderMaterial({
    vertexShader: RUNE_VERT,
    fragmentShader: RUNE_FRAG,
    uniforms: {
      uCoreColor: { value: makeDarkCoreColor(primaryHex, 0.11) },
      uRimColor: { value: makeClampedHdrColor(primaryHex, primaryHdr) },
      uAccentColor: { value: makeClampedHdrColor(secondaryHex, secondaryHdr) },
      uTime: { value: 0 },
      uOpacity: { value: outer ? spec.runeOpacity * 0.92 : spec.runeOpacity },
      uStyle: { value: outer ? 4.0 : spec.runeStyle },
    },
    transparent: true,
    depthWrite: false,
    blending: THREE.NormalBlending,
    side: THREE.DoubleSide,
    toneMapped: false,
  });
}

export class DropView {
  active = false; id = 0; x = 0; y = 0; z = 0; age = 0;
  px = 0; py = 0; pz = 0;   // previous tick position, for interpolation
  /** What the client flies by itself from a `da`: the item, the body it falls and rests with, and when it may be taken.
   *  `fly` > 0: picked up, flying to that player slot for the seconds left in `flyT`. */
  k = ''; n = 0; m = ''; vx = 0; vy = 0; vz = 0; hw = 0.12; h = 0.24; onGround = false; hitH = false; hitUp = false; delay = 0; fly = 0; flyT = 0;
  mesh: THREE.Mesh | null = null;
  beam: THREE.Mesh | null = null;
  runeRing: THREE.Mesh | null = null;
  outerRuneRing: THREE.Mesh | null = null;
  beamH = 0;
  rarity = 0;
  light = new THREE.Vector4(1, 0, 0, 0);
}

export class DropRender {
  readonly group = new THREE.Group();
  private readonly mat = makeItemMaterial(false);
  private readonly pillarGeo = buildSkyPillarGeo();
  private readonly runeGeo = buildRuneDiscGeo(32);
  private readonly pillarMats = new Map<number, THREE.ShaderMaterial>();
  private readonly runeMats = new Map<number, THREE.ShaderMaterial>();
  private readonly outerRuneMats = new Map<number, THREE.ShaderMaterial>();
  private disposed = false;

  constructor(private models: ItemModels) {
    this.mat.side = THREE.DoubleSide;
    for (const key of Object.keys(LOOT_PILLAR_SPECS)) {
      const rar = Number(key);
      const spec = LOOT_PILLAR_SPECS[rar];
      this.pillarMats.set(rar, createPillarMaterial(spec));
      if (spec.hasRuneRing) this.runeMats.set(rar, createRuneMaterial(spec, false));
      if (spec.hasOuterRuneRing) this.outerRuneMats.set(rar, createRuneMaterial(spec, true));
    }
  }

  private detachMeshes(v: DropView): void {
    if (v.mesh) { this.group.remove(v.mesh); v.mesh = null; }
    if (v.beam) { this.group.remove(v.beam); v.beam = null; }
    if (v.runeRing) { this.group.remove(v.runeRing); v.runeRing = null; }
    if (v.outerRuneRing) { this.group.remove(v.outerRuneRing); v.outerRuneRing = null; }
    v.beamH = 0;
    v.rarity = 0;
  }

  show(v: DropView, key: string): void {
    this.detachMeshes(v);
    const cube = this.models.isCube(key), mesh = new THREE.Mesh(this.models.get(key), this.mat), light = v.light;
    mesh.scale.setScalar(cube ? 0.26 : 0.42);
    mesh.onBeforeRender = (_r, _s, _c, _g, material) => {
      (material as THREE.ShaderMaterial).uniforms.uObj.value.copy(light);
      (material as THREE.ShaderMaterial).uniformsNeedUpdate = true;
    };
    v.mesh = mesh;
    this.group.add(mesh);

    const rar = Math.max(0, Math.min(6, item(key).rarity));
    v.rarity = rar;
    const spec = getLootPillarSpec(rar);
    if (!spec) return;

    const pillarMat = this.pillarMats.get(rar);
    if (pillarMat) {
      const beam = new THREE.Mesh(this.pillarGeo, pillarMat);
      beam.name = `lootPillar_r${rar}`;
      beam.scale.set(spec.radius, spec.height, spec.radius);
      beam.frustumCulled = false;
      beam.renderOrder = 6;
      v.beam = beam;
      v.beamH = spec.height;
      this.group.add(beam);
    }

    if (spec.hasRuneRing) {
      const runeMat = this.runeMats.get(rar);
      if (runeMat) {
        const ring = new THREE.Mesh(this.runeGeo, runeMat);
        ring.name = `lootRuneRing_r${rar}`;
        ring.scale.setScalar(spec.runeRadius);
        ring.frustumCulled = false;
        ring.renderOrder = 4;
        v.runeRing = ring;
        this.group.add(ring);
      }
    }

    if (spec.hasOuterRuneRing) {
      const outerMat = this.outerRuneMats.get(rar);
      if (outerMat) {
        const outer = new THREE.Mesh(this.runeGeo, outerMat);
        outer.name = `lootOuterRuneRing_r${rar}`;
        outer.scale.setScalar(spec.outerRuneRadius);
        outer.frustumCulled = false;
        outer.renderOrder = 5;
        v.outerRuneRing = outer;
        this.group.add(outer);
      }
    }
  }

  hide(v: DropView): void {
    v.active = false;
    this.detachMeshes(v);
  }

  /** Place the meshes for this frame: position interpolated between ticks, bob, spin, pillar shimmer, and rune rotation advanced with it. */
  render(list: readonly DropView[], alpha: number): void {
    for (const d of list) {
      if (!d.active || !d.mesh) continue;
      const m = d.mesh;
      const age = d.age + (alpha - 1) / 60;
      const x = d.px + (d.x - d.px) * alpha;
      const y = d.py + (d.y - d.py) * alpha;
      const z = d.pz + (d.z - d.pz) * alpha;
      const grounded = d.fly === 0;

      m.position.set(x, y + 0.22 + Math.sin(age * 2.6) * 0.07, z);
      m.rotation.y = age * 1.6;

      const spec = getLootPillarSpec(d.rarity);
      if (d.beam) {
        d.beam.visible = grounded;
        if (grounded && spec) {
          const pulse = 1.0 + spec.pulseAmp * Math.sin(age * spec.pulseFreq + d.id);
          d.beam.position.set(x, y + 0.04, z);
          d.beam.scale.set(spec.radius * pulse, d.beamH, spec.radius * pulse);
          d.beam.rotation.y = -age * spec.spinSpeed + d.id * 0.5;
          const pMat = d.beam.material as THREE.ShaderMaterial;
          if (pMat.uniforms?.uTime) pMat.uniforms.uTime.value = age;
        }
      }

      if (d.runeRing) {
        d.runeRing.visible = grounded;
        if (grounded && spec) {
          const rPulse = 1.0 + spec.runePulseAmp * Math.sin(age * 3.8 + d.id);
          d.runeRing.position.set(x, y + 0.035, z);
          d.runeRing.scale.setScalar(spec.runeRadius * rPulse);
          d.runeRing.rotation.y = age * spec.runeSpeed + d.id * 0.7;
          const rMat = d.runeRing.material as THREE.ShaderMaterial;
          if (rMat.uniforms?.uTime) rMat.uniforms.uTime.value = age;
        }
      }

      if (d.outerRuneRing) {
        d.outerRuneRing.visible = grounded;
        if (grounded && spec) {
          const oPulse = 1.0 + spec.runePulseAmp * 0.85 * Math.sin(age * 3.2 + d.id + 1.4);
          d.outerRuneRing.position.set(x, y + 0.048, z);
          d.outerRuneRing.scale.setScalar(spec.outerRuneRadius * oPulse);
          d.outerRuneRing.rotation.y = age * spec.outerRuneSpeed - d.id * 0.5;
          const oMat = d.outerRuneRing.material as THREE.ShaderMaterial;
          if (oMat.uniforms?.uTime) oMat.uniforms.uTime.value = age;
        }
      }
    }
  }

  /** Releases all shared geometries, shader materials, and item materials owned by this renderer. */
  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.group.clear();
    this.pillarGeo.dispose();
    this.runeGeo.dispose();
    this.mat.dispose();
    for (const m of this.pillarMats.values()) m.dispose();
    for (const m of this.runeMats.values()) m.dispose();
    for (const m of this.outerRuneMats.values()) m.dispose();
    this.pillarMats.clear();
    this.runeMats.clear();
    this.outerRuneMats.clear();
  }
}
