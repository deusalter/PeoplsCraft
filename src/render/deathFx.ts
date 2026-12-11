// Pooled 3D Creature, Elder & Boss Death Dissolve / Soul-Mote Ascension VFX.
// Uses sculpted faceted ash-shard & diamond soul-mote InstancedMeshes (1 draw call each across all
// active bursts) plus pooled helical curved soul-wisp ribbons, beveled spirit rings, and boss
// soul-pillar vortex sheaths. Every shader uses NormalBlending with dark-obsidian core framing and
// strictly clamped HDR (<= 2.0 RGB). Zero per-frame heap allocations in spawn() and update().
import * as THREE from 'three';
import { clamp, lerp, smoothstep } from '../core/noise';
import { easeOutBack, easeOutExpo, setClampedRGB } from './bossRig';

export const MAX_DEATH_HDR = 2.0;
export const MAX_DEATH_BURSTS = 16;

const MAX_SHARDS_PER_BURST = 40;
const MAX_MOTES_PER_BURST = 34;
const MAX_SHARDS_TOTAL = MAX_DEATH_BURSTS * MAX_SHARDS_PER_BURST;
const MAX_MOTES_TOTAL = MAX_DEATH_BURSTS * MAX_MOTES_PER_BURST;
const RIBBON_POOL = 64;
const RING_POOL = 20;
const PILLAR_POOL = 8;
const TAU = Math.PI * 2;

export type DeathTier = 'mob' | 'elder' | 'boss';

export interface DeathPalette {
  readonly primaryHex: number;
  readonly rimHex: number;
  readonly coreHex: number;
}

export interface DeathTierSpec {
  readonly duration: number;
  readonly shardCount: number;
  readonly ribbonCount: number;
  readonly moteCount: number;
  readonly ringCount: number;
  readonly hasPillar: boolean;
  readonly ascendHeight: number;
  readonly burstSpeed: number;
  readonly shardScale: number;
  readonly moteScale: number;
  readonly ribbonRadius: number;
  readonly ribbonWidth: number;
  readonly ringScale: number;
  readonly swirlSpeed: number;
}

export const DEATH_TIER_SPECS: Readonly<Record<DeathTier, DeathTierSpec>> = {
  mob: {
    duration: 0.70,
    shardCount: 10,
    ribbonCount: 2,
    moteCount: 7,
    ringCount: 0,
    hasPillar: false,
    ascendHeight: 2.4,
    burstSpeed: 2.4,
    shardScale: 0.14,
    moteScale: 0.11,
    ribbonRadius: 0.42,
    ribbonWidth: 0.14,
    ringScale: 0,
    swirlSpeed: 2.1,
  },
  elder: {
    duration: 1.60,
    shardCount: 20,
    ribbonCount: 4,
    moteCount: 18,
    ringCount: 1,
    hasPillar: false,
    ascendHeight: 6.4,
    burstSpeed: 4.1,
    shardScale: 0.22,
    moteScale: 0.16,
    ribbonRadius: 0.92,
    ribbonWidth: 0.24,
    ringScale: 2.45,
    swirlSpeed: 2.9,
  },
  boss: {
    duration: 2.80,
    shardCount: 38,
    ribbonCount: 7,
    moteCount: 32,
    ringCount: 2,
    hasPillar: true,
    ascendHeight: 14.5,
    burstSpeed: 6.4,
    shardScale: 0.34,
    moteScale: 0.23,
    ribbonRadius: 1.65,
    ribbonWidth: 0.38,
    ringScale: 4.1,
    swirlSpeed: 3.6,
  },
};

export interface DeathSpawnOpts {
  x: number;
  y: number;
  z: number;
  tier: DeathTier;
  mobKey?: string;
  dim?: number;
  height?: number;
  radius?: number;
  primaryHex?: number;
  rimHex?: number;
  fallbackHex?: number;
  seed?: number;
}

export interface DeathMobLike {
  readonly id?: number;
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly hw: number;
  readonly h: number;
  readonly scale?: number;
  readonly def: {
    readonly key: string;
    readonly boss?: unknown;
    readonly elder?: unknown;
    readonly parts?: ReadonlyArray<{ readonly c: number; readonly g?: number }>;
  };
}

export interface DeathFxApi {
  spawn(opts: DeathSpawnOpts): boolean;
  spawnFromMob(m: DeathMobLike, dim?: number): boolean;
  clear(): void;
}

export interface DeathBurstInfo {
  readonly tier: DeathTier;
  readonly mobKey: string;
  readonly age: number;
  readonly duration: number;
  readonly shardCount: number;
  readonly ribbonCount: number;
  readonly moteCount: number;
  readonly ringCount: number;
  readonly hasPillar: boolean;
  readonly ascendHeight: number;
  readonly palette: DeathPalette;
}

// ============================================================================
// Boss, Elder & Realm Signature Palettes
// ============================================================================

export const BOSS_DEATH_PALETTES: Readonly<Record<string, DeathPalette>> = {
  b_colossus: { primaryHex: 0x5ce05a, rimHex: 0xc8ffa2, coreHex: 0x0f1b11 },
  b_maw: { primaryHex: 0xff8a2a, rimHex: 0xffe07a, coreHex: 0x1d110a },
  b_warden: { primaryHex: 0x5eb8ff, rimHex: 0xd6ecff, coreHex: 0x0c1522 },
  b_sporemother: { primaryHex: 0x46e6b4, rimHex: 0xc880ff, coreHex: 0x111720 },
  b_regent: { primaryHex: 0xffe86e, rimHex: 0x92baff, coreHex: 0x131624 },
  b_luminarch: { primaryHex: 0xf468ff, rimHex: 0x68f4ff, coreHex: 0x190e24 },
  b_hart: { primaryHex: 0xc864f8, rimHex: 0xfff0cc, coreHex: 0x160e22 },
  b_sovereign: { primaryHex: 0xffca52, rimHex: 0xfff6c8, coreHex: 0x1b140b },
  b_harrier: { primaryHex: 0xffb83a, rimHex: 0xffe69c, coreHex: 0x1d130a },
  b_seraph: { primaryHex: 0x5ef6ff, rimHex: 0xff72dc, coreHex: 0x0e1824 },
  b_abyssal: { primaryHex: 0xe82864, rimHex: 0x9838ff, coreHex: 0x1c0814 },
  b_arbiter: { primaryHex: 0xffc83c, rimHex: 0xfff4c2, coreHex: 0x1e1409 },
};

const ELDER_BASE_PRIMARY = 0x46e89a;
const ELDER_BASE_RIM = 0xffd666;
const ELDER_BASE_CORE = 0x0d1c16;

const ELDER_TINTS: Readonly<Record<string, number>> = {
  elder_shade: 0x8b6af0,
  elder_lurker: 0x3ec87e,
  elder_gnawer: 0xd8a84a,
  elder_knight: 0x54e0c8,
  elder_stalker: 0x76d6ff,
  elder_thorn: 0x62e258,
  elder_bat: 0xb07ae8,
  elder_ray: 0x7ac6ff,
  elder_shard: 0xd092ff,
};

const DEFAULT_BOSS_PALETTE: DeathPalette = {
  primaryHex: 0xffc84a,
  rimHex: 0xfff2ba,
  coreHex: 0x1a130b,
};

function blendHex(hexA: number, hexB: number, t: number): number {
  const k = clamp(t, 0, 1);
  const ar = (hexA >> 16) & 255;
  const ag = (hexA >> 8) & 255;
  const ab = hexA & 255;
  const br = (hexB >> 16) & 255;
  const bg = (hexB >> 8) & 255;
  const bb = hexB & 255;
  const r = Math.round(ar + (br - ar) * k) & 255;
  const g = Math.round(ag + (bg - ag) * k) & 255;
  const b = Math.round(ab + (bb - ab) * k) & 255;
  return (r << 16) | (g << 8) | b;
}

function darkCoreFromHex(hex: number): number {
  const r = Math.min(255, Math.round(12 + ((hex >> 16) & 255) * 0.11));
  const g = Math.min(255, Math.round(10 + ((hex >> 8) & 255) * 0.10));
  const b = Math.min(255, Math.round(16 + (hex & 255) * 0.13));
  return (r << 16) | (g << 8) | b;
}

interface MutablePalette {
  primaryHex: number;
  rimHex: number;
  coreHex: number;
}

function resolveDeathPaletteInto(
  out: MutablePalette,
  mobKey: string,
  tier: DeathTier,
  dim = 0,
  fallbackHex?: number,
): void {
  if (tier === 'boss') {
    const bp = BOSS_DEATH_PALETTES[mobKey];
    if (bp) {
      out.primaryHex = bp.primaryHex;
      out.rimHex = bp.rimHex;
      out.coreHex = bp.coreHex;
      return;
    }
    const p = fallbackHex !== undefined ? blendHex(DEFAULT_BOSS_PALETTE.primaryHex, fallbackHex, 0.35) : DEFAULT_BOSS_PALETTE.primaryHex;
    out.primaryHex = p;
    out.rimHex = DEFAULT_BOSS_PALETTE.rimHex;
    out.coreHex = darkCoreFromHex(p);
    return;
  }

  if (tier === 'elder') {
    const accent = ELDER_TINTS[mobKey] ?? fallbackHex;
    const p = accent !== undefined ? blendHex(ELDER_BASE_PRIMARY, accent, 0.24) : ELDER_BASE_PRIMARY;
    const r = accent !== undefined ? blendHex(ELDER_BASE_RIM, accent, 0.16) : ELDER_BASE_RIM;
    out.primaryHex = p;
    out.rimHex = r;
    out.coreHex = ELDER_BASE_CORE;
    return;
  }

  // Regular mob: realm-tinted spirit palette harmonized with creature's primary part color
  let basePrimary = 0x62dfa6;
  let baseRim = 0xffd278;
  if (dim === 1) {
    basePrimary = 0x4ae2d6;
    baseRim = 0xc682ff;
  } else if (dim === 2) {
    basePrimary = 0xffd46a;
    baseRim = 0xc87eff;
  }
  const primary = fallbackHex !== undefined ? blendHex(basePrimary, fallbackHex, 0.42) : basePrimary;
  const rim = fallbackHex !== undefined ? blendHex(baseRim, fallbackHex, 0.18) : baseRim;
  out.primaryHex = primary;
  out.rimHex = rim;
  out.coreHex = darkCoreFromHex(primary);
}

/** Resolves a signature dark-core + HDR-rim palette by creature key, tier, realm, and fallback tint. */
export function resolveDeathPalette(
  mobKey: string,
  tier: DeathTier,
  dim = 0,
  fallbackHex?: number,
): DeathPalette {
  const out: MutablePalette = { primaryHex: 0, rimHex: 0, coreHex: 0 };
  resolveDeathPaletteInto(out, mobKey, tier, dim, fallbackHex);
  return { primaryHex: out.primaryHex, rimHex: out.rimHex, coreHex: out.coreHex };
}

// ============================================================================
// Clamped HDR Color Helpers (Zero Allocation, Strictly <= MAX_DEATH_HDR = 2.0)
// ============================================================================

const SCRATCH_COL = new THREE.Color();

function setClampedHex(
  target: THREE.Color,
  hex: number,
  scale: number,
  maxHdr = MAX_DEATH_HDR,
): THREE.Color {
  const cap = Math.min(MAX_DEATH_HDR, maxHdr);
  SCRATCH_COL.setHex(hex);
  setClampedRGB(target, SCRATCH_COL.r * scale, SCRATCH_COL.g * scale, SCRATCH_COL.b * scale, cap);
  return target;
}

function writeClampedHexToArray(
  arr: Float32Array,
  offset: number,
  hex: number,
  scale: number,
  maxHdr = MAX_DEATH_HDR,
): void {
  const cap = Math.min(MAX_DEATH_HDR, maxHdr);
  const r = clamp(((hex >> 16) & 255) / 255 * scale, 0, cap);
  const g = clamp(((hex >> 8) & 255) / 255 * scale, 0, cap);
  const b = clamp((hex & 255) / 255 * scale, 0, cap);
  arr[offset] = r;
  arr[offset + 1] = g;
  arr[offset + 2] = b;
}

// Deterministic fast hash for per-particle variation without Math.random allocations
function hash01(seed: number): number {
  const s = Math.sin(seed * 127.1 + 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

// ============================================================================
// Sculpted Procedural Geometries (Custom Lofted / Helical / Beveled Meshes)
// ============================================================================

/**
 * Builds an irregular faceted obsidian/ember ash-shard crystal (5 lofted rings, 5 beveled sides)
 * with sharp double-tapered tips, outward normals, and UVs.
 */
function buildAshShardGeo(): THREE.BufferGeometry {
  const rings = [
    { y: -0.52, rx: 0.03, rz: 0.02, offX: 0.02, offZ: -0.01 },
    { y: -0.22, rx: 0.28, rz: 0.16, offX: -0.03, offZ: 0.02 },
    { y: 0.06, rx: 0.36, rz: 0.21, offX: 0.04, offZ: 0.01 },
    { y: 0.30, rx: 0.20, rz: 0.12, offX: -0.02, offZ: -0.02 },
    { y: 0.56, rx: 0.02, rz: 0.02, offX: 0.01, offZ: 0.0 },
  ];
  const sides = 5;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let r = 0; r < rings.length; r++) {
    const ring = rings[r];
    const v = r / (rings.length - 1);
    const twist = r * 0.28;
    for (let s = 0; s <= sides; s++) {
      const u = s / sides;
      const a = u * TAU + twist;
      const ridge = s % 2 === 0 ? 1.18 : 0.78;
      positions.push(
        ring.offX + Math.cos(a) * ring.rx * ridge,
        ring.y,
        ring.offZ + Math.sin(a) * ring.rz * ridge,
      );
      uvs.push(u, v);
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

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  indexed.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  indexed.setIndex(indices);
  const geo = indexed.toNonIndexed();
  indexed.dispose();
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a sculpted faceted hexagonal bipyramid / diamond soul-mote spire for ascending spirit motes.
 */
function buildSoulMoteGeo(): THREE.BufferGeometry {
  const rings = [
    { y: -0.58, r: 0.01 },
    { y: -0.18, r: 0.26 },
    { y: 0.06, r: 0.34 },
    { y: 0.28, r: 0.20 },
    { y: 0.62, r: 0.01 },
  ];
  const sides = 6;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let r = 0; r < rings.length; r++) {
    const ring = rings[r];
    const v = r / (rings.length - 1);
    const twist = (r % 2) * (Math.PI / sides) * 0.4;
    for (let s = 0; s <= sides; s++) {
      const u = s / sides;
      const a = u * TAU + twist;
      const facet = s % 2 === 0 ? 1.12 : 0.86;
      positions.push(Math.cos(a) * ring.r * facet, ring.y, Math.sin(a) * ring.r * facet);
      uvs.push(u, v);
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

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  indexed.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  indexed.setIndex(indices);
  const geo = indexed.toNonIndexed();
  indexed.dispose();
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a sculpted multi-segment 3D helical curved soul-wisp ribbon ascending from y = 0 to y = 1
 * with sinusoidal whip, radial flare, and tapered leading/trailing tips.
 */
function buildSoulRibbonGeo(segments = 36): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= segments; i++) {
    const v = i / segments;
    // Graceful soaring helix: 1.65 full turns with airy radial swell & slender calligraphic tip curl
    const angle = v * TAU * 1.65;
    const rad = 0.42 + 0.88 * Math.sin(v * Math.PI * 0.86) + 0.10 * Math.sin(v * Math.PI * 2.5);
    const cx = Math.cos(angle) * rad;
    const cy = v;
    const cz = Math.sin(angle) * rad;

    // Sleek calligraphic ribbon width tapering to razor points at base and tip
    const halfW = 0.068 * Math.sin(Math.pow(v, 0.62) * Math.PI) * (1.0 - 0.24 * v);

    // Ribbon normal/binormal oriented slightly tilted outward so it reads as a true 3D curved sheet
    const nx = Math.cos(angle);
    const nz = Math.sin(angle);
    const tx = -Math.sin(angle);
    const tz = Math.cos(angle);
    const tilt = 0.46 + 0.26 * Math.sin(v * Math.PI);
    const wx = nx * (1 - tilt) + tx * 0.14;
    const wy = tilt;
    const wz = nz * (1 - tilt) + tz * 0.14;
    const wLen = Math.hypot(wx, wy, wz) || 1;
    const ux = (wx / wLen) * halfW;
    const uy = (wy / wLen) * halfW;
    const uz = (wz / wLen) * halfW;

    positions.push(cx - ux, cy - uy, cz - uz);
    uvs.push(0, v);
    positions.push(cx + ux, cy + uy, cz + uz);
    uvs.push(1, v);
  }

  for (let i = 0; i < segments; i++) {
    const a = i * 2;
    const b = a + 1;
    const c = a + 2;
    const d = a + 3;
    indices.push(a, c, b);
    indices.push(b, c, d);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a sculpted faceted beveled spirit ring (diamond-section ring swept around 24 segments)
 * for Elder & Boss ascending spirit-ring shockwaves.
 */
function buildSpiritRingGeo(radialSegs = 40): THREE.BufferGeometry {
  // Sleek razor-beveled diamond cross-section: [radialOffset, yOffset]
  const profile: readonly [number, number][] = [
    [0.056, 0.0],
    [0.008, 0.032],
    [-0.056, 0.0],
    [0.008, -0.032],
  ];
  const pLen = profile.length;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= radialSegs; i++) {
    const u = i / radialSegs;
    const ang = u * TAU;
    const ca = Math.cos(ang);
    const sa = Math.sin(ang);
    // Crisp smooth circle with delicate 12-point arcane filigree crest
    const crest = 1.0 + 0.014 * Math.cos(ang * 12.0);
    for (let j = 0; j <= pLen; j++) {
      const [dr, dy] = profile[j % pLen];
      const r = (1.0 + dr) * crest;
      positions.push(ca * r, dy, sa * r);
      uvs.push(u, j / pLen);
    }
  }

  const stride = pLen + 1;
  for (let i = 0; i < radialSegs; i++) {
    const rowA = i * stride;
    const rowB = (i + 1) * stride;
    for (let j = 0; j < pLen; j++) {
      indices.push(rowA + j, rowB + j, rowA + j + 1);
      indices.push(rowA + j + 1, rowB + j, rowB + j + 1);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a towering fluted, helically-twisted soul-pillar vortex sheath (y = 0 to y = 1)
 * with flared base, taut vortex waist, and blossoming crown plume for Boss ascensions.
 */
function buildSoulPillarGeo(heightSegs = 16, radialSegs = 24): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let r = 0; r <= heightSegs; r++) {
    const v = r / heightSegs;
    // Sleek hourglass vortex profile: crisp flared base -> slender waist -> ethereal blossoming crown
    const baseFlare = 0.34 * Math.pow(1.0 - v, 2.8);
    const crownSwell = 0.15 * Math.sin(v * Math.PI);
    const topPinch = 1.0 - smoothstep(0.82, 1.0, v) * 0.78;
    const rad = (0.22 + baseFlare + crownSwell) * topPinch;
    const twist = v * Math.PI * 1.85;

    for (let s = 0; s <= radialSegs; s++) {
      const u = s / radialSegs;
      const ang = u * TAU + twist;
      const flute = 1.0 + 0.08 * Math.cos(u * TAU * 8.0);
      positions.push(Math.cos(ang) * rad * flute, v, Math.sin(ang) * rad * flute);
      uvs.push(u, v);
    }
  }

  const stride = radialSegs + 1;
  for (let r = 0; r < heightSegs; r++) {
    const rowA = r * stride;
    const rowB = (r + 1) * stride;
    for (let s = 0; s < radialSegs; s++) {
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

// ============================================================================
// Dark-Core + Clamped HDR-Rim Shaders (NormalBlending, Strictly <= 2.0 RGB)
// ============================================================================

const INSTANCED_PARTICLE_VERT = /* glsl */ `
attribute vec3 aPrimary;
attribute vec3 aRim;
attribute vec3 aCore;
attribute vec4 aMeta;

out vec2 vUv;
out vec3 vWorldN;
out vec3 vViewDir;
out vec3 vPrimary;
out vec3 vRim;
out vec3 vCore;
out vec4 vMeta;

void main() {
  vUv = uv;
  vPrimary = aPrimary;
  vRim = aRim;
  vCore = aCore;
  vMeta = aMeta;

  #ifdef USE_INSTANCING
    vec4 wp = modelMatrix * instanceMatrix * vec4(position, 1.0);
    vWorldN = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * normal);
  #else
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldN = normalize(mat3(modelMatrix) * normal);
  #endif
  vViewDir = normalize(cameraPosition - wp.xyz);
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

const SHARD_FRAG = /* glsl */ `
precision highp float;
in vec2 vUv;
in vec3 vWorldN;
in vec3 vViewDir;
in vec3 vPrimary;
in vec3 vRim;
in vec3 vCore;
in vec4 vMeta;

uniform float uTime;

void main() {
  float opacity = vMeta.x;
  float heat = vMeta.y;
  float phase = vMeta.z;
  float progress = vMeta.w;

  float ndv = abs(dot(normalize(vWorldN), normalize(vViewDir)));
  float fresnel = pow(1.0 - ndv, 2.0);
  float tipGlow = smoothstep(0.65, 1.0, vUv.y) + smoothstep(0.28, 0.0, vUv.y) * 0.65;
  float emberCrack = pow(0.5 + 0.5 * sin(vUv.y * 16.0 - uTime * 9.0 + phase), 3.0);

  // Dark obsidian charcoal core framed by hot tinted HDR ember rim
  float rimMask = clamp(fresnel * (0.78 + 0.45 * heat) + tipGlow * 0.42 + emberCrack * 0.24 * heat, 0.0, 1.0);
  vec3 edgeCol = mix(vPrimary, vRim, clamp(fresnel * 0.65 + heat * 0.45, 0.0, 1.0));
  vec3 col = mix(vCore, edgeCol, smoothstep(0.22, 0.78, rimMask));
  col = min(col, vec3(2.0));

  // Progressive ash dissolve erode near end of life
  float dissolve = smoothstep(progress * 1.15 - 0.15, progress * 1.15 + 0.25, vUv.y + emberCrack * 0.25);
  float a = clamp((0.84 + 0.14 * rimMask) * opacity * mix(1.0, dissolve, smoothstep(0.45, 1.0, progress)), 0.0, 0.96);
  if (a < 0.01) discard;
  gl_FragColor = vec4(col, a);
}
`;

const MOTE_FRAG = /* glsl */ `
precision highp float;
in vec2 vUv;
in vec3 vWorldN;
in vec3 vViewDir;
in vec3 vPrimary;
in vec3 vRim;
in vec3 vCore;
in vec4 vMeta;

uniform float uTime;

void main() {
  float opacity = vMeta.x;
  float shimmer = vMeta.y;
  float phase = vMeta.z;

  float ndv = abs(dot(normalize(vWorldN), normalize(vViewDir)));
  float fresnel = pow(1.0 - ndv, 1.85);
  float pulse = 0.80 + 0.20 * sin(uTime * 8.5 + phase);
  float band = smoothstep(0.18, 0.52, vUv.y) * (1.0 - smoothstep(0.56, 0.94, vUv.y));

  // Dark spiritual crystal core with crisp bright HDR-rimmed diamond outline
  float rimMask = clamp(fresnel * 0.95 + band * 0.45 * shimmer, 0.0, 1.0);
  vec3 glowCol = mix(vPrimary, vRim, clamp(fresnel * 0.72 + band * 0.35, 0.0, 1.0)) * pulse;
  vec3 col = mix(vCore, glowCol, smoothstep(0.16, 0.68, rimMask));
  col = min(col, vec3(2.0));

  float a = clamp((0.72 + 0.26 * rimMask) * opacity, 0.0, 0.96);
  if (a < 0.01) discard;
  gl_FragColor = vec4(col, a);
}
`;

const RIBBON_VERT = /* glsl */ `
out vec2 vUv;
out vec3 vWorldN;
out vec3 vViewDir;

void main() {
  vUv = uv;
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vWorldN = normalize(mat3(modelMatrix) * normal);
  vViewDir = normalize(cameraPosition - wp.xyz);
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

const RIBBON_FRAG = /* glsl */ `
precision highp float;
in vec2 vUv;
in vec3 vWorldN;
in vec3 vViewDir;

uniform vec3 uCore;
uniform vec3 uPrimary;
uniform vec3 uRim;
uniform float uOpacity;
uniform float uProgress;
uniform float uTime;
uniform float uPhase;

void main() {
  // Distance from ribbon centerline (0 at center, 1 at outer edges)
  float edge = abs(vUv.x * 2.0 - 1.0);
  // Dark obsidian ink border framing a vivid HDR soul stream down the spine
  float darkFrame = smoothstep(0.56, 0.94, edge);
  float spine = 1.0 - smoothstep(0.0, 0.68, edge);

  // Traveling ascending energy waves & head-to-tail unfurl window
  float head = smoothstep(0.0, 0.30, uProgress) * 1.15;
  float tail = smoothstep(0.28, 1.0, uProgress) * 1.05;
  float lenMask = smoothstep(tail - 0.14, tail + 0.08, vUv.y) * (1.0 - smoothstep(head - 0.10, head + 0.06, vUv.y));
  float endFade = smoothstep(0.0, 0.08, vUv.y) * (1.0 - smoothstep(0.88, 1.0, vUv.y));

  float wave = 0.72 + 0.28 * sin(vUv.y * 22.0 - uTime * 12.0 + uPhase);
  float streak = pow(0.5 + 0.5 * sin(vUv.y * 14.0 - uTime * 9.5 + uPhase * 1.7), 3.0);

  vec3 energy = mix(uPrimary, uRim, clamp(spine * 0.68 + streak * 0.36, 0.0, 1.0)) * wave;
  vec3 col = mix(energy, uCore, clamp(darkFrame * 0.88, 0.0, 0.92));
  col = min(col, vec3(2.0));

  float bodyAlpha = (1.0 - smoothstep(0.86, 1.0, edge)) * lenMask * endFade;
  float a = clamp(bodyAlpha * (0.74 + 0.24 * spine) * uOpacity, 0.0, 0.95);
  if (a < 0.01) discard;
  gl_FragColor = vec4(col, a);
}
`;

const RING_FRAG = /* glsl */ `
precision highp float;
in vec2 vUv;
in vec3 vWorldN;
in vec3 vViewDir;

uniform vec3 uCore;
uniform vec3 uPrimary;
uniform vec3 uRim;
uniform float uOpacity;
uniform float uTime;
uniform float uPhase;

void main() {
  float ndv = abs(dot(normalize(vWorldN), normalize(vViewDir)));
  // Dark obsidian silhouette edges framing a bright HDR crest racing around the spirit ring
  float darkBorder = pow(1.0 - ndv, 2.1);
  float crest = pow(ndv, 1.1);
  float runeWave = pow(0.5 + 0.5 * sin(vUv.x * 50.2655 - uTime * 10.5 + uPhase), 3.0);
  float shimmer = 0.78 + 0.22 * sin(vUv.x * 25.1327 + uTime * 7.5 + uPhase);

  float neonMask = smoothstep(0.20, 0.66, crest * (0.76 + 0.34 * runeWave)) * (1.0 - darkBorder * 0.72);
  vec3 neon = mix(uPrimary, uRim, clamp(runeWave * 0.62 + crest * 0.42, 0.0, 1.0)) * shimmer;
  vec3 col = mix(uCore, neon, neonMask);
  col = min(col, vec3(2.0));

  float a = clamp((0.68 + 0.30 * neonMask) * uOpacity, 0.0, 0.96);
  if (a < 0.01) discard;
  gl_FragColor = vec4(col, a);
}
`;

const PILLAR_FRAG = /* glsl */ `
precision highp float;
in vec2 vUv;
in vec3 vWorldN;
in vec3 vViewDir;

uniform vec3 uCore;
uniform vec3 uPrimary;
uniform vec3 uRim;
uniform float uOpacity;
uniform float uProgress;
uniform float uTime;
uniform float uPhase;

void main() {
  float ndv = abs(dot(normalize(vWorldN), normalize(vViewDir)));
  float fresnel = pow(1.0 - ndv, 2.0);
  float razorRim = pow(1.0 - ndv, 4.2);

  // Helical ascending vortex bands + vertical energy flutes
  float helix = pow(0.5 + 0.5 * sin(vUv.x * 37.6991 + vUv.y * 18.0 - uTime * 11.0 + uPhase), 3.0);
  float flutes = pow(0.5 + 0.5 * sin(vUv.x * 37.6991 - uTime * 4.5), 4.0);
  float baseCollar = smoothstep(0.18, 0.0, vUv.y);

  // Dark refractive vortex interior framed by crisp clamped-HDR rim & ascending helixes
  float rimAmt = clamp(fresnel * 0.84 + razorRim * 0.85 + helix * 0.42 + flutes * 0.25 + baseCollar * 0.70, 0.0, 1.0);
  vec3 neon = mix(uPrimary, uRim, clamp(razorRim * 0.78 + helix * 0.48 + baseCollar * 0.40, 0.0, 1.0));
  vec3 col = mix(uCore, neon, smoothstep(0.22, 0.76, rimAmt));
  col = min(col, vec3(2.0));

  float vFade = smoothstep(0.0, 0.06, vUv.y) * (1.0 - smoothstep(0.76, 1.0, vUv.y));
  float dissolve = 1.0 - smoothstep(0.58, 1.0, uProgress) * (1.0 - helix * 0.45);
  float shellAlpha = clamp(0.12 + fresnel * 0.54 + helix * 0.24 + baseCollar * 0.36, 0.0, 0.82);
  float a = clamp(shellAlpha * vFade * dissolve * uOpacity, 0.0, 0.84);
  if (a < 0.01) discard;
  gl_FragColor = vec4(col, a);
}
`;

// ============================================================================
// Internal Pooled Slot Structures
// ============================================================================

interface ShardSlot {
  active: boolean;
  ox: number;
  oy: number;
  oz: number;
  vx: number;
  vy: number;
  vz: number;
  lift: number;
  swirl: number;
  rx: number;
  ry: number;
  rz: number;
  vrx: number;
  vry: number;
  vrz: number;
  scale: number;
  stretchY: number;
  phase: number;
}

interface MoteSlot {
  active: boolean;
  baseAngle: number;
  startR: number;
  endR: number;
  startY: number;
  heightSpan: number;
  swirlSpeed: number;
  delay: number;
  scale: number;
  phase: number;
  bobAmp: number;
}

interface RibbonHandle {
  readonly mesh: THREE.Mesh;
  readonly mat: THREE.ShaderMaterial;
  owner: number;
  angleOffset: number;
  tiltX: number;
  tiltZ: number;
  dir: number;
  radiusMul: number;
  heightMul: number;
  widthMul: number;
  phase: number;
}

interface RingHandle {
  readonly mesh: THREE.Mesh;
  readonly mat: THREE.ShaderMaterial;
  owner: number;
  index: number;
  tiltX: number;
  tiltZ: number;
  spinDir: number;
  phase: number;
}

interface PillarHandle {
  readonly mesh: THREE.Mesh;
  readonly mat: THREE.ShaderMaterial;
  owner: number;
  phase: number;
}

interface BurstSlot {
  active: boolean;
  seq: number;
  tier: DeathTier;
  mobKey: string;
  x: number;
  y: number;
  z: number;
  height: number;
  radius: number;
  age: number;
  duration: number;
  ascendHeight: number;
  swirlSpeed: number;
  ringScale: number;
  ribbonRadius: number;
  ribbonWidth: number;
  palette: MutablePalette;
  shardCount: number;
  moteCount: number;
  ribbonCount: number;
  ringCount: number;
  hasPillar: boolean;
  readonly shards: ShardSlot[];
  readonly motes: MoteSlot[];
}

// ============================================================================
// Pre-allocated Scratch Math Objects (Zero Runtime Allocation)
// ============================================================================

const SCRATCH_POS = new THREE.Vector3();
const SCRATCH_SCALE = new THREE.Vector3();
const SCRATCH_EULER = new THREE.Euler();
const SCRATCH_QUAT = new THREE.Quaternion();
const SCRATCH_MAT = new THREE.Matrix4();

// ============================================================================
// DeathFxView
// ============================================================================

export class DeathFxView implements DeathFxApi {
  readonly group = new THREE.Group();
  readonly shardMesh: THREE.InstancedMesh;
  readonly moteMesh: THREE.InstancedMesh;

  private readonly shardGeo: THREE.BufferGeometry;
  private readonly moteGeo: THREE.BufferGeometry;
  private readonly ribbonGeo: THREE.BufferGeometry;
  private readonly ringGeo: THREE.BufferGeometry;
  private readonly pillarGeo: THREE.BufferGeometry;

  private readonly shardMat: THREE.ShaderMaterial;
  private readonly moteMat: THREE.ShaderMaterial;

  private readonly shardPrimaryArr: Float32Array;
  private readonly shardRimArr: Float32Array;
  private readonly shardCoreArr: Float32Array;
  private readonly shardMetaArr: Float32Array;
  private readonly shardPrimaryAttr: THREE.InstancedBufferAttribute;
  private readonly shardRimAttr: THREE.InstancedBufferAttribute;
  private readonly shardCoreAttr: THREE.InstancedBufferAttribute;
  private readonly shardMetaAttr: THREE.InstancedBufferAttribute;

  private readonly motePrimaryArr: Float32Array;
  private readonly moteRimArr: Float32Array;
  private readonly moteCoreArr: Float32Array;
  private readonly moteMetaArr: Float32Array;
  private readonly motePrimaryAttr: THREE.InstancedBufferAttribute;
  private readonly moteRimAttr: THREE.InstancedBufferAttribute;
  private readonly moteCoreAttr: THREE.InstancedBufferAttribute;
  private readonly moteMetaAttr: THREE.InstancedBufferAttribute;

  private readonly bursts: BurstSlot[] = [];
  private readonly ribbons: RibbonHandle[] = [];
  private readonly rings: RingHandle[] = [];
  private readonly pillars: PillarHandle[] = [];

  private nextSeq = 1;
  private _activeCount = 0;
  private _activeShardCount = 0;
  private _activeMoteCount = 0;
  private disposed = false;

  constructor() {
    this.group.name = 'DeathFxView';
    this.group.frustumCulled = false;

    // 1. Sculpted reusable geometries (zero raw box primitives)
    this.shardGeo = buildAshShardGeo();
    this.moteGeo = buildSoulMoteGeo();
    this.ribbonGeo = buildSoulRibbonGeo(28);
    this.ringGeo = buildSpiritRingGeo(24);
    this.pillarGeo = buildSoulPillarGeo(12, 12);

    // 2. Per-instance attributes for ash shards (1 draw call for all active bursts)
    this.shardPrimaryArr = new Float32Array(MAX_SHARDS_TOTAL * 3);
    this.shardRimArr = new Float32Array(MAX_SHARDS_TOTAL * 3);
    this.shardCoreArr = new Float32Array(MAX_SHARDS_TOTAL * 3);
    this.shardMetaArr = new Float32Array(MAX_SHARDS_TOTAL * 4);
    this.shardPrimaryAttr = new THREE.InstancedBufferAttribute(this.shardPrimaryArr, 3);
    this.shardRimAttr = new THREE.InstancedBufferAttribute(this.shardRimArr, 3);
    this.shardCoreAttr = new THREE.InstancedBufferAttribute(this.shardCoreArr, 3);
    this.shardMetaAttr = new THREE.InstancedBufferAttribute(this.shardMetaArr, 4);
    this.shardPrimaryAttr.setUsage(THREE.DynamicDrawUsage);
    this.shardRimAttr.setUsage(THREE.DynamicDrawUsage);
    this.shardCoreAttr.setUsage(THREE.DynamicDrawUsage);
    this.shardMetaAttr.setUsage(THREE.DynamicDrawUsage);
    this.shardGeo.setAttribute('aPrimary', this.shardPrimaryAttr);
    this.shardGeo.setAttribute('aRim', this.shardRimAttr);
    this.shardGeo.setAttribute('aCore', this.shardCoreAttr);
    this.shardGeo.setAttribute('aMeta', this.shardMetaAttr);

    this.shardMat = new THREE.ShaderMaterial({
      vertexShader: INSTANCED_PARTICLE_VERT,
      fragmentShader: SHARD_FRAG,
      uniforms: { uTime: { value: 0 } },
      transparent: true,
      depthWrite: false,
      blending: THREE.NormalBlending,
      side: THREE.DoubleSide,
      toneMapped: false,
    });
    this.shardMesh = new THREE.InstancedMesh(this.shardGeo, this.shardMat, MAX_SHARDS_TOTAL);
    this.shardMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.shardMesh.count = 0;
    this.shardMesh.visible = false;
    this.shardMesh.frustumCulled = false;
    this.shardMesh.renderOrder = 6;
    this.group.add(this.shardMesh);

    // 3. Per-instance attributes for ascending diamond soul-motes (1 draw call for all active bursts)
    this.motePrimaryArr = new Float32Array(MAX_MOTES_TOTAL * 3);
    this.moteRimArr = new Float32Array(MAX_MOTES_TOTAL * 3);
    this.moteCoreArr = new Float32Array(MAX_MOTES_TOTAL * 3);
    this.moteMetaArr = new Float32Array(MAX_MOTES_TOTAL * 4);
    this.motePrimaryAttr = new THREE.InstancedBufferAttribute(this.motePrimaryArr, 3);
    this.moteRimAttr = new THREE.InstancedBufferAttribute(this.moteRimArr, 3);
    this.moteCoreAttr = new THREE.InstancedBufferAttribute(this.moteCoreArr, 3);
    this.moteMetaAttr = new THREE.InstancedBufferAttribute(this.moteMetaArr, 4);
    this.motePrimaryAttr.setUsage(THREE.DynamicDrawUsage);
    this.moteRimAttr.setUsage(THREE.DynamicDrawUsage);
    this.moteCoreAttr.setUsage(THREE.DynamicDrawUsage);
    this.moteMetaAttr.setUsage(THREE.DynamicDrawUsage);
    this.moteGeo.setAttribute('aPrimary', this.motePrimaryAttr);
    this.moteGeo.setAttribute('aRim', this.moteRimAttr);
    this.moteGeo.setAttribute('aCore', this.moteCoreAttr);
    this.moteGeo.setAttribute('aMeta', this.moteMetaAttr);

    this.moteMat = new THREE.ShaderMaterial({
      vertexShader: INSTANCED_PARTICLE_VERT,
      fragmentShader: MOTE_FRAG,
      uniforms: { uTime: { value: 0 } },
      transparent: true,
      depthWrite: false,
      blending: THREE.NormalBlending,
      side: THREE.DoubleSide,
      toneMapped: false,
    });
    this.moteMesh = new THREE.InstancedMesh(this.moteGeo, this.moteMat, MAX_MOTES_TOTAL);
    this.moteMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.moteMesh.count = 0;
    this.moteMesh.visible = false;
    this.moteMesh.frustumCulled = false;
    this.moteMesh.renderOrder = 7;
    this.group.add(this.moteMesh);

    // 4. Pooled sculpted curved soul-wisp ribbons
    for (let i = 0; i < RIBBON_POOL; i++) {
      const mat = new THREE.ShaderMaterial({
        vertexShader: RIBBON_VERT,
        fragmentShader: RIBBON_FRAG,
        uniforms: {
          uCore: { value: new THREE.Color(0x0f161c) },
          uPrimary: { value: new THREE.Color(0x46e89a) },
          uRim: { value: new THREE.Color(0xffd666) },
          uOpacity: { value: 0 },
          uProgress: { value: 0 },
          uTime: { value: 0 },
          uPhase: { value: i * 1.17 },
        },
        transparent: true,
        depthWrite: false,
        blending: THREE.NormalBlending,
        side: THREE.DoubleSide,
        toneMapped: false,
      });
      const mesh = new THREE.Mesh(this.ribbonGeo, mat);
      mesh.visible = false;
      mesh.frustumCulled = false;
      mesh.renderOrder = 6;
      this.group.add(mesh);
      this.ribbons.push({
        mesh,
        mat,
        owner: -1,
        angleOffset: 0,
        tiltX: 0,
        tiltZ: 0,
        dir: 1,
        radiusMul: 1,
        heightMul: 1,
        widthMul: 1,
        phase: i * 1.17,
      });
    }

    // 5. Pooled sculpted beveled spirit rings (Elder & Boss)
    for (let i = 0; i < RING_POOL; i++) {
      const mat = new THREE.ShaderMaterial({
        vertexShader: RIBBON_VERT,
        fragmentShader: RING_FRAG,
        uniforms: {
          uCore: { value: new THREE.Color(0x0f161c) },
          uPrimary: { value: new THREE.Color(0x46e89a) },
          uRim: { value: new THREE.Color(0xffd666) },
          uOpacity: { value: 0 },
          uTime: { value: 0 },
          uPhase: { value: i * 0.93 },
        },
        transparent: true,
        depthWrite: false,
        blending: THREE.NormalBlending,
        side: THREE.DoubleSide,
        toneMapped: false,
      });
      const mesh = new THREE.Mesh(this.ringGeo, mat);
      mesh.visible = false;
      mesh.frustumCulled = false;
      mesh.renderOrder = 6;
      this.group.add(mesh);
      this.rings.push({
        mesh,
        mat,
        owner: -1,
        index: 0,
        tiltX: 0,
        tiltZ: 0,
        spinDir: 1,
        phase: i * 0.93,
      });
    }

    // 6. Pooled sculpted soul-pillar vortex sheaths (Boss)
    for (let i = 0; i < PILLAR_POOL; i++) {
      const mat = new THREE.ShaderMaterial({
        vertexShader: RIBBON_VERT,
        fragmentShader: PILLAR_FRAG,
        uniforms: {
          uCore: { value: new THREE.Color(0x14101c) },
          uPrimary: { value: new THREE.Color(0xffc84a) },
          uRim: { value: new THREE.Color(0xfff4c2) },
          uOpacity: { value: 0 },
          uProgress: { value: 0 },
          uTime: { value: 0 },
          uPhase: { value: i * 1.41 },
        },
        transparent: true,
        depthWrite: false,
        blending: THREE.NormalBlending,
        side: THREE.DoubleSide,
        toneMapped: false,
      });
      const mesh = new THREE.Mesh(this.pillarGeo, mat);
      mesh.visible = false;
      mesh.frustumCulled = false;
      mesh.renderOrder = 5;
      this.group.add(mesh);
      this.pillars.push({
        mesh,
        mat,
        owner: -1,
        phase: i * 1.41,
      });
    }

    // 7. Pre-allocate fixed burst event pool and per-burst shard/mote kinematic arrays
    for (let b = 0; b < MAX_DEATH_BURSTS; b++) {
      const shards: ShardSlot[] = [];
      for (let s = 0; s < MAX_SHARDS_PER_BURST; s++) {
        shards.push({
          active: false,
          ox: 0,
          oy: 0,
          oz: 0,
          vx: 0,
          vy: 0,
          vz: 0,
          lift: 0,
          swirl: 0,
          rx: 0,
          ry: 0,
          rz: 0,
          vrx: 0,
          vry: 0,
          vrz: 0,
          scale: 0.15,
          stretchY: 1,
          phase: 0,
        });
      }
      const motes: MoteSlot[] = [];
      for (let m = 0; m < MAX_MOTES_PER_BURST; m++) {
        motes.push({
          active: false,
          baseAngle: 0,
          startR: 0.3,
          endR: 0.2,
          startY: 0,
          heightSpan: 2,
          swirlSpeed: 2,
          delay: 0,
          scale: 0.12,
          phase: 0,
          bobAmp: 0.1,
        });
      }
      this.bursts.push({
        active: false,
        seq: 0,
        tier: 'mob',
        mobKey: '',
        x: 0,
        y: 0,
        z: 0,
        height: 1.2,
        radius: 0.4,
        age: 0,
        duration: 0.7,
        ascendHeight: 2.4,
        swirlSpeed: 2,
        ringScale: 0,
        ribbonRadius: 0.4,
        ribbonWidth: 0.14,
        palette: { primaryHex: 0x62dfa6, rimHex: 0xffd278, coreHex: 0x101c16 },
        shardCount: 0,
        moteCount: 0,
        ribbonCount: 0,
        ringCount: 0,
        hasPillar: false,
        shards,
        motes,
      });
    }
  }

  get poolCapacity(): number {
    return MAX_DEATH_BURSTS;
  }

  get activeCount(): number {
    return this._activeCount;
  }

  get activeShardCount(): number {
    return this._activeShardCount;
  }

  get activeMoteCount(): number {
    return this._activeMoteCount;
  }

  /** Returns read-only snapshots of currently active bursts (intended for diagnostics and tests). */
  get activeBursts(): readonly DeathBurstInfo[] {
    const out: DeathBurstInfo[] = [];
    for (let i = 0; i < MAX_DEATH_BURSTS; i++) {
      const b = this.bursts[i];
      if (!b.active) continue;
      out.push({
        tier: b.tier,
        mobKey: b.mobKey,
        age: b.age,
        duration: b.duration,
        shardCount: b.shardCount,
        ribbonCount: b.ribbonCount,
        moteCount: b.moteCount,
        ringCount: b.ringCount,
        hasPillar: b.hasPillar,
        ascendHeight: b.ascendHeight,
        palette: {
          primaryHex: b.palette.primaryHex,
          rimHex: b.palette.rimHex,
          coreHex: b.palette.coreHex,
        },
      });
    }
    return out;
  }

  /** Spawns a death dissolve / soul-ascension burst directly from a MobView-compatible entity. */
  spawnFromMob(m: DeathMobLike, dim = 0): boolean {
    const def = m.def;
    const tier: DeathTier = def.boss ? 'boss' : def.elder ? 'elder' : 'mob';
    let fallbackHex: number | undefined;
    const parts = def.parts;
    if (parts && parts.length > 0) {
      for (let i = 0; i < parts.length; i++) {
        if ((parts[i].g ?? 0) > 0) {
          fallbackHex = parts[i].c;
          break;
        }
      }
      if (fallbackHex === undefined) {
        fallbackHex = parts[0].c;
      }
    }
    const scale = m.scale !== undefined && m.scale > 0 ? m.scale : 1;
    return this.spawn({
      x: m.x,
      y: m.y,
      z: m.z,
      tier,
      mobKey: def.key,
      dim,
      height: Math.max(0.4, m.h * scale),
      radius: Math.max(0.3, m.hw * scale),
      fallbackHex,
      seed: m.id,
    });
  }

  /** Spawns a pooled death VFX burst; recycles the oldest active burst cleanly if pool is full. */
  spawn(opts: DeathSpawnOpts): boolean {
    if (this.disposed) return false;
    if (!Number.isFinite(opts.x) || !Number.isFinite(opts.y) || !Number.isFinite(opts.z)) {
      return false;
    }

    // Pick first inactive slot, or recycle the oldest active slot
    let slotIdx = -1;
    let oldestSeq = Infinity;
    let oldestIdx = 0;
    for (let i = 0; i < MAX_DEATH_BURSTS; i++) {
      const b = this.bursts[i];
      if (!b.active) {
        slotIdx = i;
        break;
      }
      if (b.seq < oldestSeq) {
        oldestSeq = b.seq;
        oldestIdx = i;
      }
    }
    if (slotIdx < 0) {
      slotIdx = oldestIdx;
      this.releaseBurstMeshes(slotIdx);
    }

    const b = this.bursts[slotIdx];
    const spec = DEATH_TIER_SPECS[opts.tier];
    const seq = this.nextSeq++;
    const seedBase = (opts.seed ?? seq) * 13.37 + seq * 3.17;
    const mobKey = opts.mobKey ?? '';
    const height = Math.max(0.4, opts.height ?? (opts.tier === 'boss' ? 4.8 : opts.tier === 'elder' ? 2.4 : 1.1));
    const radius = Math.max(0.3, opts.radius ?? (opts.tier === 'boss' ? 1.5 : opts.tier === 'elder' ? 0.85 : 0.4));

    b.active = true;
    b.seq = seq;
    b.tier = opts.tier;
    b.mobKey = mobKey;
    b.x = opts.x;
    b.y = opts.y;
    b.z = opts.z;
    b.height = height;
    b.radius = radius;
    b.age = 0;
    b.duration = spec.duration;
    b.ascendHeight = Math.max(spec.ascendHeight, height * (opts.tier === 'boss' ? 2.6 : opts.tier === 'elder' ? 2.2 : 1.8));
    b.swirlSpeed = spec.swirlSpeed;
    b.ringScale = Math.max(spec.ringScale, radius * (opts.tier === 'boss' ? 2.6 : 2.1));
    b.ribbonRadius = Math.max(spec.ribbonRadius, radius * 0.92);
    b.ribbonWidth = spec.ribbonWidth;

    resolveDeathPaletteInto(b.palette, mobKey, opts.tier, opts.dim ?? 0, opts.fallbackHex);
    if (opts.primaryHex !== undefined) {
      b.palette.primaryHex = opts.primaryHex;
      b.palette.coreHex = darkCoreFromHex(opts.primaryHex);
    }
    if (opts.rimHex !== undefined) {
      b.palette.rimHex = opts.rimHex;
    }

    // Initialize ash shards
    b.shardCount = Math.min(spec.shardCount, MAX_SHARDS_PER_BURST);
    for (let s = 0; s < MAX_SHARDS_PER_BURST; s++) {
      const sh = b.shards[s];
      if (s >= b.shardCount) {
        sh.active = false;
        continue;
      }
      sh.active = true;
      const h1 = hash01(seedBase + s * 1.13);
      const h2 = hash01(seedBase + s * 2.41 + 7.1);
      const h3 = hash01(seedBase + s * 3.79 + 19.3);
      const h4 = hash01(seedBase + s * 5.03 + 31.7);
      const ang = (s / b.shardCount) * TAU + (h1 - 0.5) * 0.45;
      const rFrac = 0.25 + h2 * 0.85;
      sh.ox = Math.cos(ang) * radius * rFrac;
      sh.oy = height * (0.12 + h3 * 0.82);
      sh.oz = Math.sin(ang) * radius * rFrac;

      const spd = spec.burstSpeed * (0.48 + h4 * 0.85);
      sh.vx = Math.cos(ang) * spd;
      sh.vz = Math.sin(ang) * spd;
      sh.vy = (0.75 + h1 * 1.45) * (opts.tier === 'boss' ? 2.4 : opts.tier === 'elder' ? 1.7 : 1.15);
      sh.lift = opts.tier === 'boss' ? 2.9 : opts.tier === 'elder' ? 1.85 : 0.95;
      sh.swirl = (s % 2 === 0 ? 1 : -1) * (opts.tier === 'boss' ? 2.3 : opts.tier === 'elder' ? 1.6 : 0.7);
      sh.rx = h1 * TAU;
      sh.ry = h2 * TAU;
      sh.rz = h3 * TAU;
      sh.vrx = (h2 - 0.5) * 11.0;
      sh.vry = (h3 - 0.5) * 11.0;
      sh.vrz = (h4 - 0.5) * 11.0;
      sh.scale = spec.shardScale * (0.95 + h1 * 0.95);
      sh.stretchY = 1.0 + h4 * 0.95;
      sh.phase = h3 * TAU;
    }

    // Initialize ascending diamond soul-motes
    b.moteCount = Math.min(spec.moteCount, MAX_MOTES_PER_BURST);
    for (let m = 0; m < MAX_MOTES_PER_BURST; m++) {
      const mt = b.motes[m];
      if (m >= b.moteCount) {
        mt.active = false;
        continue;
      }
      mt.active = true;
      const h1 = hash01(seedBase + 100 + m * 1.37);
      const h2 = hash01(seedBase + 100 + m * 2.83 + 11.3);
      const h3 = hash01(seedBase + 100 + m * 4.19 + 23.9);
      mt.baseAngle = (m / b.moteCount) * TAU + (h1 - 0.5) * 0.35;
      mt.startR = radius * (0.42 + h2 * 1.15);
      mt.endR = radius * (0.18 + h3 * 0.72);
      mt.startY = height * (0.08 + h1 * 0.68);
      mt.heightSpan = b.ascendHeight * (0.62 + h2 * 0.52);
      mt.swirlSpeed = spec.swirlSpeed * (0.72 + h3 * 0.68) * (m % 2 === 0 ? 1 : -1);
      mt.delay = h1 * 0.24;
      mt.scale = spec.moteScale * (0.92 + h2 * 0.92);
      mt.phase = h3 * TAU;
      mt.bobAmp = 0.08 + h1 * 0.16;
    }

    // Claim pooled helical soul-wisp ribbons
    let claimedRibbons = 0;
    for (let i = 0; i < this.ribbons.length && claimedRibbons < spec.ribbonCount; i++) {
      const rh = this.ribbons[i];
      if (rh.owner !== -1) continue;
      rh.owner = slotIdx;
      const frac = claimedRibbons / Math.max(1, spec.ribbonCount);
      const h = hash01(seedBase + 200 + claimedRibbons * 2.17);
      rh.angleOffset = frac * TAU + h * 0.35;
      rh.tiltX = (h - 0.5) * (opts.tier === 'boss' ? 0.22 : 0.14);
      rh.tiltZ = (hash01(seedBase + 250 + claimedRibbons * 3.1) - 0.5) * (opts.tier === 'boss' ? 0.22 : 0.14);
      rh.dir = claimedRibbons % 2 === 0 ? 1 : -1;
      rh.radiusMul = 0.82 + h * 0.42;
      rh.heightMul = 0.84 + hash01(seedBase + 275 + claimedRibbons * 1.7) * 0.34;
      rh.widthMul = 0.85 + h * 0.35;
      rh.phase = h * TAU;
      this.applyPaletteToMaterial(rh.mat, b.palette, opts.tier);
      rh.mat.uniforms.uPhase.value = rh.phase;
      rh.mesh.visible = true;
      claimedRibbons++;
    }
    b.ribbonCount = claimedRibbons;

    // Claim pooled beveled spirit rings (Elder: 1, Boss: 2 counter-rotating)
    let claimedRings = 0;
    for (let i = 0; i < this.rings.length && claimedRings < spec.ringCount; i++) {
      const rg = this.rings[i];
      if (rg.owner !== -1) continue;
      rg.owner = slotIdx;
      rg.index = claimedRings;
      rg.spinDir = claimedRings === 0 ? 1 : -1;
      rg.tiltX = claimedRings === 0 ? 0.06 : 0.34;
      rg.tiltZ = claimedRings === 0 ? -0.05 : -0.26;
      rg.phase = hash01(seedBase + 300 + claimedRings * 4.3) * TAU;
      this.applyPaletteToMaterial(rg.mat, b.palette, opts.tier);
      rg.mat.uniforms.uPhase.value = rg.phase;
      rg.mesh.visible = true;
      claimedRings++;
    }
    b.ringCount = claimedRings;

    // Claim pooled soul-pillar sheath (Boss only)
    b.hasPillar = false;
    if (spec.hasPillar) {
      for (let i = 0; i < this.pillars.length; i++) {
        const pl = this.pillars[i];
        if (pl.owner !== -1) continue;
        pl.owner = slotIdx;
        pl.phase = hash01(seedBase + 400) * TAU;
        this.applyPaletteToMaterial(pl.mat, b.palette, opts.tier);
        pl.mat.uniforms.uPhase.value = pl.phase;
        pl.mesh.visible = true;
        b.hasPillar = true;
        break;
      }
    }

    this.recountActive();
    // Immediately write initial frame transforms at age = 0 so newly spawned bursts are ready before next update
    this.syncVisuals(0);
    return true;
  }

  /** Advances all active death bursts and updates instanced + pooled GPU buffers with zero allocations. */
  update(dt: number, time: number): void {
    if (this.disposed) return;
    const step = dt > 0 ? Math.min(dt, 0.1) : 0;

    let anyActive = false;
    for (let i = 0; i < MAX_DEATH_BURSTS; i++) {
      const b = this.bursts[i];
      if (!b.active) continue;
      b.age += step;
      if (b.age >= b.duration) {
        b.active = false;
        this.releaseBurstMeshes(i);
      } else {
        anyActive = true;
      }
    }

    if (!anyActive) {
      this._activeCount = 0;
      this._activeShardCount = 0;
      this._activeMoteCount = 0;
      this.shardMesh.count = 0;
      this.shardMesh.visible = false;
      this.moteMesh.count = 0;
      this.moteMesh.visible = false;
      return;
    }

    this.recountActive();
    this.syncVisuals(time);
  }

  /** Resets and hides all active death bursts cleanly (e.g. on welcome or dimension change). */
  clear(): void {
    for (let i = 0; i < MAX_DEATH_BURSTS; i++) {
      this.bursts[i].active = false;
    }
    for (let i = 0; i < this.ribbons.length; i++) {
      this.ribbons[i].owner = -1;
      this.ribbons[i].mesh.visible = false;
      this.ribbons[i].mat.uniforms.uOpacity.value = 0;
    }
    for (let i = 0; i < this.rings.length; i++) {
      this.rings[i].owner = -1;
      this.rings[i].mesh.visible = false;
      this.rings[i].mat.uniforms.uOpacity.value = 0;
    }
    for (let i = 0; i < this.pillars.length; i++) {
      this.pillars[i].owner = -1;
      this.pillars[i].mesh.visible = false;
      this.pillars[i].mat.uniforms.uOpacity.value = 0;
    }
    this._activeCount = 0;
    this._activeShardCount = 0;
    this._activeMoteCount = 0;
    this.shardMesh.count = 0;
    this.shardMesh.visible = false;
    this.moteMesh.count = 0;
    this.moteMesh.visible = false;
  }

  /** Frees all BufferGeometries and ShaderMaterials owned by this view. */
  dispose(): void {
    if (this.disposed) return;
    this.clear();
    this.disposed = true;

    this.shardGeo.dispose();
    this.moteGeo.dispose();
    this.ribbonGeo.dispose();
    this.ringGeo.dispose();
    this.pillarGeo.dispose();

    this.shardMat.dispose();
    this.moteMat.dispose();
    for (let i = 0; i < this.ribbons.length; i++) this.ribbons[i].mat.dispose();
    for (let i = 0; i < this.rings.length; i++) this.rings[i].mat.dispose();
    for (let i = 0; i < this.pillars.length; i++) this.pillars[i].mat.dispose();
  }

  // ---- internal helpers ---------------------------------------------------------------

  private releaseBurstMeshes(slotIdx: number): void {
    for (let i = 0; i < this.ribbons.length; i++) {
      if (this.ribbons[i].owner === slotIdx) {
        this.ribbons[i].owner = -1;
        this.ribbons[i].mesh.visible = false;
        this.ribbons[i].mat.uniforms.uOpacity.value = 0;
      }
    }
    for (let i = 0; i < this.rings.length; i++) {
      if (this.rings[i].owner === slotIdx) {
        this.rings[i].owner = -1;
        this.rings[i].mesh.visible = false;
        this.rings[i].mat.uniforms.uOpacity.value = 0;
      }
    }
    for (let i = 0; i < this.pillars.length; i++) {
      if (this.pillars[i].owner === slotIdx) {
        this.pillars[i].owner = -1;
        this.pillars[i].mesh.visible = false;
        this.pillars[i].mat.uniforms.uOpacity.value = 0;
      }
    }
  }

  private recountActive(): void {
    let n = 0;
    for (let i = 0; i < MAX_DEATH_BURSTS; i++) {
      if (this.bursts[i].active) n++;
    }
    this._activeCount = n;
  }

  private applyPaletteToMaterial(
    mat: THREE.ShaderMaterial,
    pal: MutablePalette,
    tier: DeathTier,
  ): void {
    const primScale = tier === 'boss' ? 1.55 : tier === 'elder' ? 1.42 : 1.25;
    const rimScale = tier === 'boss' ? 1.95 : tier === 'elder' ? 1.78 : 1.55;
    setClampedHex(mat.uniforms.uCore.value as THREE.Color, pal.coreHex, 1.0, MAX_DEATH_HDR);
    setClampedHex(mat.uniforms.uPrimary.value as THREE.Color, pal.primaryHex, primScale, MAX_DEATH_HDR);
    setClampedHex(mat.uniforms.uRim.value as THREE.Color, pal.rimHex, rimScale, MAX_DEATH_HDR);
  }

  private syncVisuals(time: number): void {
    this.shardMat.uniforms.uTime.value = time;
    this.moteMat.uniforms.uTime.value = time;

    let shardIdx = 0;
    let moteIdx = 0;

    for (let bi = 0; bi < MAX_DEATH_BURSTS; bi++) {
      const b = this.bursts[bi];
      if (!b.active) continue;

      const u = clamp(b.age / b.duration, 0, 1);
      const t = b.age;
      const primScale = b.tier === 'boss' ? 1.52 : b.tier === 'elder' ? 1.38 : 1.22;
      const rimScale = b.tier === 'boss' ? 1.92 : b.tier === 'elder' ? 1.75 : 1.52;

      // ---- 1. Instanced Sculpted Ash Shards ----
      const shardPop = easeOutBack(Math.min(1, u / 0.12), 1.35);
      const shardShrink = 1.0 - smoothstep(0.55, 1.0, u);
      const shardOpacity = smoothstep(0.0, 0.05, u) * (1.0 - smoothstep(0.68, 1.0, u));
      const shardHeat = Math.max(0, 1.0 - u * 1.45);
      const dragT = (1.0 - Math.exp(-t * 2.2)) / 2.2;

      for (let s = 0; s < b.shardCount && shardIdx < MAX_SHARDS_TOTAL; s++) {
        const sh = b.shards[s];
        if (!sh.active) continue;

        const swirlAng = sh.swirl * dragT;
        const cs = Math.cos(swirlAng);
        const sn = Math.sin(swirlAng);
        const rxOff = sh.ox + sh.vx * dragT;
        const rzOff = sh.oz + sh.vz * dragT;
        const wx = b.x + rxOff * cs - rzOff * sn;
        const wy = b.y + sh.oy + sh.vy * dragT + 0.5 * sh.lift * t * t;
        const wz = b.z + rxOff * sn + rzOff * cs;

        const sc = Math.max(0.001, sh.scale * shardPop * (0.25 + 0.75 * shardShrink));
        SCRATCH_POS.set(wx, wy, wz);
        SCRATCH_EULER.set(sh.rx + sh.vrx * t, sh.ry + sh.vry * t, sh.rz + sh.vrz * t);
        SCRATCH_QUAT.setFromEuler(SCRATCH_EULER);
        SCRATCH_SCALE.set(sc, sc * sh.stretchY, sc * 0.78);
        SCRATCH_MAT.compose(SCRATCH_POS, SCRATCH_QUAT, SCRATCH_SCALE);
        this.shardMesh.setMatrixAt(shardIdx, SCRATCH_MAT);

        const cOff = shardIdx * 3;
        writeClampedHexToArray(this.shardPrimaryArr, cOff, b.palette.primaryHex, primScale, MAX_DEATH_HDR);
        writeClampedHexToArray(this.shardRimArr, cOff, b.palette.rimHex, rimScale, MAX_DEATH_HDR);
        writeClampedHexToArray(this.shardCoreArr, cOff, b.palette.coreHex, 1.0, MAX_DEATH_HDR);

        const mOff = shardIdx * 4;
        this.shardMetaArr[mOff] = shardOpacity;
        this.shardMetaArr[mOff + 1] = shardHeat;
        this.shardMetaArr[mOff + 2] = sh.phase;
        this.shardMetaArr[mOff + 3] = u;
        shardIdx++;
      }

      // ---- 2. Instanced Faceted Ascending Soul-Motes ----
      for (let m = 0; m < b.moteCount && moteIdx < MAX_MOTES_TOTAL; m++) {
        const mt = b.motes[m];
        if (!mt.active) continue;
        const localU = clamp((u - mt.delay) / Math.max(0.1, 1.0 - mt.delay), 0, 1);
        if (localU <= 0) continue;

        const rise = easeOutExpo(localU) * 0.65 + localU * 0.35;
        const rad = lerp(mt.startR, mt.endR, smoothstep(0.0, 0.85, localU));
        const ang = mt.baseAngle + mt.swirlSpeed * t;
        const wx = b.x + Math.cos(ang) * rad;
        const wy = b.y + mt.startY + mt.heightSpan * rise + Math.sin(time * 4.5 + mt.phase) * mt.bobAmp;
        const wz = b.z + Math.sin(ang) * rad;

        const env = smoothstep(0.0, 0.14, localU) * (1.0 - smoothstep(0.72, 1.0, localU));
        const sc = Math.max(0.001, mt.scale * (0.45 + 0.55 * env));
        SCRATCH_POS.set(wx, wy, wz);
        SCRATCH_EULER.set(Math.sin(t * 2.2 + mt.phase) * 0.22, ang * 1.4, Math.cos(t * 1.9 + mt.phase) * 0.18);
        SCRATCH_QUAT.setFromEuler(SCRATCH_EULER);
        SCRATCH_SCALE.set(sc * 0.82, sc * 1.48, sc * 0.82);
        SCRATCH_MAT.compose(SCRATCH_POS, SCRATCH_QUAT, SCRATCH_SCALE);
        this.moteMesh.setMatrixAt(moteIdx, SCRATCH_MAT);

        const cOff = moteIdx * 3;
        writeClampedHexToArray(this.motePrimaryArr, cOff, b.palette.primaryHex, primScale * 1.06, MAX_DEATH_HDR);
        writeClampedHexToArray(this.moteRimArr, cOff, b.palette.rimHex, rimScale, MAX_DEATH_HDR);
        writeClampedHexToArray(this.moteCoreArr, cOff, b.palette.coreHex, 1.0, MAX_DEATH_HDR);

        const mOff = moteIdx * 4;
        this.moteMetaArr[mOff] = env;
        this.moteMetaArr[mOff + 1] = 0.55 + 0.45 * Math.sin(time * 6.0 + mt.phase);
        this.moteMetaArr[mOff + 2] = mt.phase;
        this.moteMetaArr[mOff + 3] = localU;
        moteIdx++;
      }
    }

    // ---- 3. Pooled Sculpted Helical Soul-Wisp Ribbons ----
    for (let i = 0; i < this.ribbons.length; i++) {
      const rh = this.ribbons[i];
      if (rh.owner < 0) continue;
      const b = this.bursts[rh.owner];
      if (!b.active) {
        rh.owner = -1;
        rh.mesh.visible = false;
        continue;
      }
      const u = clamp(b.age / b.duration, 0, 1);
      const lift = easeOutExpo(u);
      const radCurve = b.ribbonRadius * rh.radiusMul * (0.55 + 0.65 * Math.sin(u * Math.PI * 0.85));
      const hScale = Math.max(0.25, b.ascendHeight * rh.heightMul * (0.28 + 0.78 * lift));
      const wScale = radCurve * (0.85 + 0.30 * rh.widthMul);
      const opacity = smoothstep(0.0, 0.08, u) * (1.0 - smoothstep(0.68, 1.0, u));

      rh.mesh.position.set(b.x, b.y + b.height * 0.10 + u * b.ascendHeight * 0.18, b.z);
      rh.mesh.rotation.set(rh.tiltX, rh.angleOffset + b.age * b.swirlSpeed * rh.dir, rh.tiltZ);
      rh.mesh.scale.set(wScale * rh.dir, hScale, wScale);
      rh.mat.uniforms.uOpacity.value = opacity;
      rh.mat.uniforms.uProgress.value = u;
      rh.mat.uniforms.uTime.value = time;
    }

    // ---- 4. Pooled Sculpted Beveled Spirit Rings (Elder & Boss) ----
    for (let i = 0; i < this.rings.length; i++) {
      const rg = this.rings[i];
      if (rg.owner < 0) continue;
      const b = this.bursts[rg.owner];
      if (!b.active) {
        rg.owner = -1;
        rg.mesh.visible = false;
        continue;
      }
      const u = clamp(b.age / b.duration, 0, 1);
      const expand = easeOutExpo(u);
      const secondMul = rg.index === 0 ? 1.0 : 1.24;
      const rScale = Math.max(0.2, b.radius * 0.6 + b.ringScale * secondMul * expand);
      const yLift = b.y + b.height * (0.28 + rg.index * 0.24) + b.ascendHeight * (rg.index === 0 ? 0.56 : 0.72) * u;
      const opacity = smoothstep(0.0, 0.07, u) * (1.0 - smoothstep(0.62, 1.0, u));

      rg.mesh.position.set(b.x, yLift, b.z);
      rg.mesh.rotation.set(
        rg.tiltX * (1.0 - 0.35 * u),
        b.age * b.swirlSpeed * 1.35 * rg.spinDir + rg.phase,
        rg.tiltZ * (1.0 - 0.35 * u),
      );
      rg.mesh.scale.set(rScale, 0.7 + 0.5 * (1.0 - u), rScale);
      rg.mat.uniforms.uOpacity.value = opacity;
      rg.mat.uniforms.uTime.value = time;
    }

    // ---- 5. Pooled Sculpted Soul-Pillar Vortex Sheaths (Boss) ----
    for (let i = 0; i < this.pillars.length; i++) {
      const pl = this.pillars[i];
      if (pl.owner < 0) continue;
      const b = this.bursts[pl.owner];
      if (!b.active) {
        pl.owner = -1;
        pl.mesh.visible = false;
        continue;
      }
      const u = clamp(b.age / b.duration, 0, 1);
      const rise = easeOutExpo(Math.min(1, u / 0.36));
      const pinch = 1.0 - smoothstep(0.42, 1.0, u) * 0.62;
      const rad = Math.max(0.25, b.radius * 1.35 * (0.55 + 0.65 * rise) * pinch);
      const hScale = Math.max(0.5, b.ascendHeight * 1.12 * (0.22 + 0.78 * rise));
      const opacity = smoothstep(0.0, 0.08, u) * (1.0 - smoothstep(0.64, 1.0, u));

      pl.mesh.position.set(b.x, b.y + 0.05, b.z);
      pl.mesh.rotation.set(0, b.age * b.swirlSpeed * 0.95 + pl.phase, 0);
      pl.mesh.scale.set(rad, hScale, rad);
      pl.mat.uniforms.uOpacity.value = opacity;
      pl.mat.uniforms.uProgress.value = u;
      pl.mat.uniforms.uTime.value = time;
    }

    // ---- 6. Upload InstancedMesh counts & dirty flags ----
    this._activeShardCount = shardIdx;
    this.shardMesh.count = shardIdx;
    this.shardMesh.visible = shardIdx > 0;
    if (shardIdx > 0) {
      this.shardMesh.instanceMatrix.needsUpdate = true;
      this.shardPrimaryAttr.needsUpdate = true;
      this.shardRimAttr.needsUpdate = true;
      this.shardCoreAttr.needsUpdate = true;
      this.shardMetaAttr.needsUpdate = true;
    }

    this._activeMoteCount = moteIdx;
    this.moteMesh.count = moteIdx;
    this.moteMesh.visible = moteIdx > 0;
    if (moteIdx > 0) {
      this.moteMesh.instanceMatrix.needsUpdate = true;
      this.motePrimaryAttr.needsUpdate = true;
      this.moteRimAttr.needsUpdate = true;
      this.moteCoreAttr.needsUpdate = true;
      this.moteMetaAttr.needsUpdate = true;
    }
  }
}
