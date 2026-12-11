// Pooled, Zero-Allocation Sculpted 3D Celestial Astral Summon Limit-Break Manifestations.
// Colossal spectral-armored mythic manifestations erupting behind/above a hero or apex boss during
// Tier-IV Limit Breaks & Domain Climaxes with multi-joint articulated 4-stage choreography:
//   1. Anticipation (0.00..0.24) — rift tears open, wings fold / coils tense / fingers splay wide
//   2. Explosive Strike Snap + Overshoot (0.24..0.44) — full-span dive / jaw-snap slam / corkscrew lunge / crushing grasp
//   3. Sustained Apex Hold (0.44..0.72) — imposing spectral poise with secondary motion & crackling wakes
//   4. Weighted Dissolution / Recovery (0.72..1.00) — graceful fade & retraction with strict minY >= 0.01
// 4 Iconic Sculpted Mythic Archetypes (`CELESTIAL_SUMMON_KINDS`):
//   1. `solar_phoenix_avatar`   — Gilded-bronze & ember-obsidian Solar Phoenix bust/wingspan (articulated multi-feather
//                                 swept wings with individual curved pinions, crested raptor head with gold beak/crown,
//                                 layered breastplate plumes, & dark-core + HDR solar flare tail ribbons <= 1.80)
//   2. `glacial_leviathan_coil` — Articulated Frost-Serpent / Glacial Leviathan in a 6-segment arched coil (horned
//                                 crystalline dragon skull with articulated lower jaw, tapered vertebral ridge plates,
//                                 dorsal ice-fins, & sweeping cryo-mist wake <= 1.80)
//   3. `tempest_wyrm_spiral`    — Bronze-and-stormcloud Tempest Wyrm spiraling around a thunder-axis (whiskered draconic
//                                 helm, segmented storm-scale torso, swept dorsal lightning-crests, & cobalt-gold wake)
//   4. `nightlord_astral_hand`  — Colossal gauntleted Obsidian-Gold Astral Sovereign Hand & Forearm emerging from a
//                                 fractured dark-sun eclipse rift (multi-jointed wrist, palm cuirass, 5 individually
//                                 articulated multi-phalanx armored fingers with gilded knuckles, cuff-ring & shards)
// Strict AAA Craft Standard:
//   - Zero raw cubic primitives (tapered multi-ring lofts, curved pinions, horned skulls, articulated phalanges,
//     beveled rings, swept tubes, faceted shards)
//   - Strictly THREE.NormalBlending on every MeshBasicMaterial and custom ShaderMaterial
//   - Strictly clamped HDR <= 1.80 (`CELESTIAL_SUMMON_MAX_HDR = 1.8`) with anti-whiteout chromatic palettes
//   - Explicit sRGB-to-linear vertex colors (Math.pow(c, 2.2)) with isotropic luminance clamp <= 0.635
//     so NO upward-facing armor/scale/feather facet ever exceeds 0.65 linear luminance
//   - Sharp domain-warped helical/Fresnel filaments (zero polka-dots!)
//   - Zero unnamed meshes or groups across all 8 pool slots; zero per-frame heap allocations.
import * as THREE from 'three';
import { clamp, lerp, smoothstep } from '../core/noise';
import {
  type LoftRing,
  type RGB,
  buildLoftedArmorGeo,
  easeOutBack,
  easeOutExpo,
  setClampedRGB,
} from './bossRig';

export type CelestialSummonKind =
  | 'solar_phoenix_avatar'
  | 'glacial_leviathan_coil'
  | 'tempest_wyrm_spiral'
  | 'nightlord_astral_hand';

export const CELESTIAL_SUMMON_KINDS: readonly CelestialSummonKind[] = [
  'solar_phoenix_avatar',
  'glacial_leviathan_coil',
  'tempest_wyrm_spiral',
  'nightlord_astral_hand',
];

export const CELESTIAL_SUMMON_MAX_HDR = 1.8;

export type CelestialSummonStage = 'anticipation' | 'strike' | 'hold' | 'dissolve';

const POOL_PER_KIND = 2; // 2 slots x 4 archetypes = 8-slot pool
const TAU = Math.PI * 2;
const ANTICIPATION_END = 0.24;
const STRIKE_END = 0.44;
const HOLD_END = 0.72;

export type CelestialSummonVec3 =
  | THREE.Vector3
  | readonly [number, number, number]
  | { readonly x: number; readonly y: number; readonly z: number };

export interface CelestialSummonSpec {
  readonly key: CelestialSummonKind;
  readonly label: string;
  readonly subtitle: string;
  readonly defaultDuration: number;
  readonly defaultScale: number;
  readonly patternKind: number;
  readonly primaryHdr: RGB;
  readonly secondaryHdr: RGB;
  readonly auraCoreRgb: RGB;
  readonly darkCoreRgb: RGB;
}

// Richly saturated chromatic HDR palettes (strictly <= 1.78 so ACES never clips pixels to white)
export const CELESTIAL_SUMMON_SPECS: readonly CelestialSummonSpec[] = [
  {
    key: 'solar_phoenix_avatar',
    label: 'Solar Phoenix Avatar',
    subtitle: 'Gilded-Bronze Swept Pinion Wings, Crested Raptor Head & Solar Flare Tail',
    defaultDuration: 3.8,
    defaultScale: 1.0,
    patternKind: 0.0,
    primaryHdr: [1.62, 1.02, 0.16],
    secondaryHdr: [1.56, 0.50, 0.10],
    auraCoreRgb: [0.11, 0.045, 0.010],
    darkCoreRgb: [0.055, 0.025, 0.010],
  },
  {
    key: 'glacial_leviathan_coil',
    label: 'Glacial Leviathan Coil',
    subtitle: 'Horned Dragon Skull, Articulated Jaw, 6-Segment Vertebral Coil & Cryo Wake',
    defaultDuration: 3.9,
    defaultScale: 1.0,
    patternKind: 1.0,
    primaryHdr: [0.22, 1.20, 1.66],
    secondaryHdr: [0.46, 1.44, 1.56],
    auraCoreRgb: [0.020, 0.060, 0.16],
    darkCoreRgb: [0.018, 0.040, 0.10],
  },
  {
    key: 'tempest_wyrm_spiral',
    label: 'Tempest Wyrm Spiral',
    subtitle: 'Whiskered Draconic Helm, Storm-Scale Torso, Lightning Crests & Plasma Wake',
    defaultDuration: 3.7,
    defaultScale: 1.0,
    patternKind: 2.0,
    primaryHdr: [0.20, 1.24, 1.66],
    secondaryHdr: [1.48, 1.08, 0.20],
    auraCoreRgb: [0.024, 0.036, 0.14],
    darkCoreRgb: [0.022, 0.030, 0.088],
  },
  {
    key: 'nightlord_astral_hand',
    label: 'Nightlord Astral Hand',
    subtitle: 'Gauntleted Obsidian-Gold Sovereign Hand, 5 Articulated Fingers & Eclipse Rift',
    defaultDuration: 4.0,
    defaultScale: 1.0,
    patternKind: 3.0,
    primaryHdr: [0.76, 0.24, 1.56],
    secondaryHdr: [1.52, 0.96, 0.20],
    auraCoreRgb: [0.028, 0.010, 0.068],
    darkCoreRgb: [0.016, 0.008, 0.038],
  },
];

const SPEC_BY_KIND = new Map<CelestialSummonKind, CelestialSummonSpec>(
  CELESTIAL_SUMMON_SPECS.map((s) => [s.key, s]),
);

export interface CelestialSummonSpawnOpts {
  readonly scale?: number;
  readonly duration?: number;
  readonly colorHex?: number;
  readonly initialProgress?: number;
}

export interface CelestialSummonInstance {
  readonly id: number;
  readonly kind: CelestialSummonKind;
  readonly stage: CelestialSummonStage;
  readonly progress: number;
  readonly yaw: number;
  readonly active: boolean;
}

export interface CelestialSummonRig {
  readonly kind: CelestialSummonKind;
  readonly spec: CelestialSummonSpec;
  readonly root: THREE.Group;
  readonly summonPivot: THREE.Group;
  readonly riftLayer: THREE.Group;
  readonly bodyLayer: THREE.Group;
  readonly wakeLayer: THREE.Group;
  readonly shadedMat: THREE.MeshBasicMaterial;
  readonly primaryMat: THREE.MeshBasicMaterial;
  readonly secondaryMat: THREE.MeshBasicMaterial;
  readonly darkCoreMat: THREE.MeshBasicMaterial;
  readonly auraMat: THREE.ShaderMaterial;
  readonly parts: Record<string, THREE.Object3D>;
  readonly partLists: Record<string, THREE.Object3D[]>;
  readonly ownedGeos: THREE.BufferGeometry[];
  readonly ownedMats: THREE.Material[];
  dispose(): void;
}

// ============================================================================
// 1. sRGB-to-Linear Shading (Isotropic Lum <= 0.635) & Sculpted Rig Builders
// ============================================================================

/** Decodes a packed sRGB hex color (0xRRGGBB) into linear RGB via Math.pow(c, 2.2). */
export function srgbHexToLinear(hex: number): RGB {
  const sr = ((hex >> 16) & 255) / 255;
  const sg = ((hex >> 8) & 255) / 255;
  const sb = (hex & 255) / 255;
  return [
    Math.pow(clamp(sr, 0, 1), 2.2),
    Math.pow(clamp(sg, 0, 1), 2.2),
    Math.pow(clamp(sb, 0, 1), 2.2),
  ];
}

/** Strictly clamps every HDR channel to <= CELESTIAL_SUMMON_MAX_HDR (1.80). */
function setSummonHDR(
  target: THREE.Color,
  r: number,
  g: number,
  b: number,
  maxVal = CELESTIAL_SUMMON_MAX_HDR,
): void {
  setClampedRGB(target, r, g, b, Math.min(maxVal, CELESTIAL_SUMMON_MAX_HDR));
}

function resolveSummonColor(
  colorHex: number | undefined,
  fallback: RGB,
): [number, number, number] {
  if (colorHex === undefined || !Number.isFinite(colorHex)) {
    return [
      clamp(fallback[0], 0, CELESTIAL_SUMMON_MAX_HDR),
      clamp(fallback[1], 0, CELESTIAL_SUMMON_MAX_HDR),
      clamp(fallback[2], 0, CELESTIAL_SUMMON_MAX_HDR),
    ];
  }
  const lin = srgbHexToLinear(colorHex);
  const peak = Math.max(lin[0], lin[1], lin[2], 0.01);
  const targetPeak = Math.min(1.64, CELESTIAL_SUMMON_MAX_HDR);
  const gain = targetPeak / peak;
  return [
    clamp(lin[0] * gain, 0, CELESTIAL_SUMMON_MAX_HDR),
    clamp(lin[1] * gain, 0, CELESTIAL_SUMMON_MAX_HDR),
    clamp(lin[2] * gain, 0, CELESTIAL_SUMMON_MAX_HDR),
  ];
}

function unpackOrigin(v: CelestialSummonVec3, out: THREE.Vector3): void {
  if (!v) {
    out.set(0, 0, 0);
    return;
  }
  let x: number;
  let y: number;
  let z: number;
  if (Array.isArray(v)) {
    x = v[0];
    y = v[1];
    z = v[2];
  } else {
    const o = v as { x: number; y: number; z: number };
    x = o.x;
    y = o.y;
    z = o.z;
  }
  out.set(
    Number.isFinite(x) ? x : 0,
    Number.isFinite(y) ? y : 0,
    Number.isFinite(z) ? z : 0,
  );
}

function resolveYawFromForwardOrYaw(forwardOrYaw: number | CelestialSummonVec3 | undefined): number {
  if (forwardOrYaw === undefined || forwardOrYaw === null) return 0;
  if (typeof forwardOrYaw === 'number') {
    return Number.isFinite(forwardOrYaw) ? forwardOrYaw : 0;
  }
  let x: number;
  let z: number;
  if (Array.isArray(forwardOrYaw)) {
    x = forwardOrYaw[0];
    z = forwardOrYaw[2];
  } else {
    const o = forwardOrYaw as { x: number; y: number; z: number };
    x = o.x;
    z = o.z;
  }
  if (!Number.isFinite(x) || !Number.isFinite(z) || Math.hypot(x, z) < 1e-4) return 0;
  return Math.atan2(x, z);
}

/**
 * Bakes directional + hemisphere + vertical AO + upward-attenuated grazing rim lighting
 * onto any BufferGeometry using sRGB-to-linear decoded colors.
 * Applies isotropic linear luminance clamp <= 0.635 on EVERY vertex so articulated wings,
 * serpent scales, horns, and armored phalanges ALWAYS keep world-space top-cap luminance <= 0.65!
 */
function bakeSummonSculptedGeo(
  geo: THREE.BufferGeometry,
  baseHex: number,
  rimHex: number,
  opts: {
    aoStrength?: number;
    rimPower?: number;
    rimStrength?: number;
    metallicSpec?: number;
  } = {},
): THREE.BufferGeometry {
  if (!geo.getAttribute('normal')) geo.computeVertexNormals();
  const pos = geo.getAttribute('position');
  const nrm = geo.getAttribute('normal');
  const count = pos.count;
  const base = srgbHexToLinear(baseHex);
  const rim = srgbHexToLinear(rimHex);

  let minY = Infinity;
  let maxY = -Infinity;
  for (let i = 0; i < count; i++) {
    const y = pos.getY(i);
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }
  const invSpan = maxY > minY + 1e-4 ? 1 / (maxY - minY) : 0;

  const lx = 0.36;
  const ly = 0.78;
  const lz = 0.50;
  const hx = 0.24;
  const hy = 0.68;
  const hz = 0.68;
  const aoStrength = opts.aoStrength ?? 0.28;
  const rimPower = opts.rimPower ?? 2.05;
  const rimStrength = opts.rimStrength ?? 0.42;
  const metallicSpec = opts.metallicSpec ?? 0.32;

  const col = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const nx = nrm.getX(i);
    const ny = nrm.getY(i);
    const nz = nrm.getZ(i);
    const yNorm = invSpan > 0 ? clamp((pos.getY(i) - minY) * invSpan, 0, 1) : 0.5;

    const ndl = clamp(nx * lx + ny * ly + nz * lz, -1, 1);
    const diffuse = 0.30 + 0.64 * smoothstep(-0.55, 0.90, ndl);
    const hemi = 0.08 * (0.5 + 0.5 * ny);
    const ao = 1 - aoStrength * (1 - yNorm) * (1 - Math.max(0, ny) * 0.50);
    const topCapAtten = clamp(1 - ny * ny * 0.85, 0.15, 1.0);
    const spec = Math.pow(clamp(nx * hx + ny * hy + nz * hz, 0, 1), 12) * metallicSpec * topCapAtten;
    const rimAmt = Math.pow(clamp(1 - Math.abs(ny * 0.52 + nz * 0.48), 0, 1), rimPower)
      * rimStrength * topCapAtten;

    const lit = (diffuse + hemi) * ao;
    let r = clamp(base[0] * lit + rim[0] * rimAmt + spec * (0.28 + base[0]), 0, 0.85);
    let g = clamp(base[1] * lit + rim[1] * rimAmt + spec * (0.28 + base[1]), 0, 0.85);
    let b = clamp(base[2] * lit + rim[2] * rimAmt + spec * (0.28 + base[2]), 0, 0.85);

    const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    if (lum > 0.635) {
      const s = 0.635 / lum;
      r *= s;
      g *= s;
      b *= s;
    }

    col[i * 3] = r;
    col[i * 3 + 1] = g;
    col[i * 3 + 2] = b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return geo;
}

/** Builds a vertical/axial multi-ring sculpted loft with isotropic-clamped linear vertex shading. */
function buildSummonLoftGeo(
  rings: readonly LoftRing[],
  sides: number,
  baseHex: number,
  rimHex: number,
  opts: {
    capTop?: boolean;
    capBottom?: boolean;
    alignZ?: boolean;
    aoStrength?: number;
    metallicSpec?: number;
    bakeColor?: boolean;
  } = {},
): THREE.BufferGeometry {
  const base = srgbHexToLinear(baseHex);
  const rim = srgbHexToLinear(rimHex);
  const geo = buildLoftedArmorGeo(rings, sides, base, rim, {
    capTop: opts.capTop ?? true,
    capBottom: opts.capBottom ?? true,
    aoStrength: opts.aoStrength ?? 0.28,
    metallicSpec: opts.metallicSpec ?? 0.32,
  });
  if (opts.alignZ) {
    geo.rotateX(Math.PI * 0.5);
    geo.computeVertexNormals();
  }
  if (opts.bakeColor === false) {
    geo.deleteAttribute('color');
    return geo;
  }
  return bakeSummonSculptedGeo(geo, baseHex, rimHex, {
    aoStrength: opts.aoStrength ?? 0.28,
    metallicSpec: opts.metallicSpec ?? 0.32,
  });
}

/**
 * Builds a sculpted curved pinion feather / dorsal ice-fin / armored claw blade extending along `+X` (or `+Y`)
 * with beveled diamond cross-section, gentle camber curve, and clean UVs (u = across width, v = root 0 -> tip 1).
 */
function buildSummonPinionGeo(
  length: number,
  halfWidth: number,
  halfThick: number,
  segs = 8,
  opts: {
    archY?: number;
    sweepZ?: number;
    taperStart?: number;
    shade?: { baseHex: number; rimHex: number; metallicSpec?: number; aoStrength?: number };
  } = {},
): THREE.BufferGeometry {
  const archY = opts.archY ?? 0.14;
  const sweepZ = opts.sweepZ ?? -0.18;
  const taperStart = opts.taperStart ?? 0.45;

  // 4-point beveled diamond cross-section swept from root (x = 0) to tip (x = length)
  const profLen = 4;
  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];

  for (let i = 0; i <= segs; i++) {
    const v = i / segs;
    const x = v * length;
    const wMul = v < 0.18
      ? lerp(0.55, 1.0, v / 0.18)
      : v < taperStart
        ? 1.0
        : Math.max(0.02, lerp(1.0, 0.02, Math.pow((v - taperStart) / Math.max(0.05, 1 - taperStart), 1.3)));
    const tMul = Math.max(0.05, lerp(1.0, 0.08, Math.pow(v, 1.15)));
    const oy = archY * Math.sin(v * Math.PI * 0.85);
    const oz = sweepZ * v * v;

    const hw = halfWidth * wMul;
    const ht = halfThick * tMul;
    // 0: leading (+Z), 1: upper ridge (+Y), 2: trailing (-Z), 3: lower ridge (-Y)
    pos.push(x, oy, oz + hw); uv.push(0.0, v);
    pos.push(x, oy + ht, oz); uv.push(0.35, v);
    pos.push(x, oy, oz - hw); uv.push(0.70, v);
    pos.push(x, oy - ht, oz); uv.push(1.0, v);
  }

  for (let i = 0; i < segs; i++) {
    const rowA = i * profLen;
    const rowB = (i + 1) * profLen;
    for (let p = 0; p < profLen; p++) {
      const pn = (p + 1) % profLen;
      idx.push(rowA + p, rowB + p, rowA + pn, rowA + pn, rowB + p, rowB + pn);
    }
  }
  const rootC = pos.length / 3;
  pos.push(0, 0, 0); uv.push(0.5, 0);
  for (let p = 0; p < profLen; p++) idx.push(rootC, (p + 1) % profLen, p);
  const tipC = pos.length / 3;
  const last = segs * profLen;
  pos.push(length, archY * Math.sin(Math.PI * 0.85), sweepZ); uv.push(0.5, 1);
  for (let p = 0; p < profLen; p++) idx.push(tipC, last + p, last + ((p + 1) % profLen));

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  indexed.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  indexed.setIndex(idx);
  const geo = indexed.toNonIndexed();
  indexed.dispose();
  geo.computeVertexNormals();
  if (opts.shade) {
    return bakeSummonSculptedGeo(geo, opts.shade.baseHex, opts.shade.rimHex, {
      aoStrength: opts.shade.aoStrength ?? 0.24,
      metallicSpec: opts.shade.metallicSpec ?? 0.36,
    });
  }
  return geo;
}

/**
 * Sweeps a faceted beveled polygon cross-section along an arbitrary 3D polyline with UVs.
 * Used for curved raptor beaks/horns, tail flare ribbons, wyrm whiskers, lightning crests, and wake arcs.
 */
function buildSummonTubeGeo(
  points: readonly [number, number, number][],
  radii: readonly number[] | number,
  sides = 5,
  opts: {
    closed?: boolean;
    capEnds?: boolean;
    aspect?: number;
    shade?: { baseHex: number; rimHex: number; metallicSpec?: number; aoStrength?: number };
  } = {},
): THREE.BufferGeometry {
  const n = points.length;
  const closed = opts.closed ?? false;
  const capEnds = !closed && (opts.capEnds ?? true);
  const aspect = opts.aspect ?? 1.0;
  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];

  const tangents: [number, number, number][] = [];
  for (let i = 0; i < n; i++) {
    const prev = points[closed ? (i - 1 + n) % n : Math.max(0, i - 1)];
    const next = points[closed ? (i + 1) % n : Math.min(n - 1, i + 1)];
    const tx = next[0] - prev[0];
    const ty = next[1] - prev[1];
    const tz = next[2] - prev[2];
    const len = Math.hypot(tx, ty, tz) || 1;
    tangents.push([tx / len, ty / len, tz / len]);
  }

  for (let i = 0; i < n; i++) {
    const [px, py, pz] = points[i];
    const [tx, ty, tz] = tangents[i];
    const refX = Math.abs(ty) < 0.9 ? 0 : 1;
    const refY = Math.abs(ty) < 0.9 ? 1 : 0;
    let ux = -tz * refY;
    let uy = tz * refX;
    let uz = tx * refY - ty * refX;
    const uLen = Math.hypot(ux, uy, uz) || 1;
    ux /= uLen;
    uy /= uLen;
    uz /= uLen;

    const bx = ty * uz - tz * uy;
    const by = tz * ux - tx * uz;
    const bz = tx * uy - ty * ux;

    const r = typeof radii === 'number' ? radii : radii[Math.min(i, radii.length - 1)];
    const vCoord = n > 1 ? i / (n - 1) : 0;
    for (let s = 0; s < sides; s++) {
      const a = (s / sides) * TAU;
      const ca = Math.cos(a) * r * aspect;
      const sa = Math.sin(a) * r;
      pos.push(px + ux * ca + bx * sa, py + uy * ca + by * sa, pz + uz * ca + bz * sa);
      uv.push(s / sides, vCoord);
    }
  }

  const segCount = closed ? n : n - 1;
  for (let i = 0; i < segCount; i++) {
    const j = (i + 1) % n;
    const rowA = i * sides;
    const rowB = j * sides;
    for (let s = 0; s < sides; s++) {
      const sn = (s + 1) % sides;
      idx.push(rowA + s, rowB + s, rowA + sn, rowA + sn, rowB + s, rowB + sn);
    }
  }

  if (capEnds && n >= 2) {
    const startCenter = pos.length / 3;
    pos.push(points[0][0], points[0][1], points[0][2]);
    uv.push(0.5, 0);
    for (let s = 0; s < sides; s++) idx.push(startCenter, (s + 1) % sides, s);
    const endCenter = pos.length / 3;
    const lastRow = (n - 1) * sides;
    pos.push(points[n - 1][0], points[n - 1][1], points[n - 1][2]);
    uv.push(0.5, 1);
    for (let s = 0; s < sides; s++) idx.push(endCenter, lastRow + s, lastRow + ((s + 1) % sides));
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  indexed.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  indexed.setIndex(idx);
  const geo = indexed.toNonIndexed();
  indexed.dispose();
  geo.computeVertexNormals();
  if (opts.shade) {
    return bakeSummonSculptedGeo(geo, opts.shade.baseHex, opts.shade.rimHex, {
      aoStrength: opts.shade.aoStrength ?? 0.24,
      metallicSpec: opts.shade.metallicSpec ?? 0.34,
    });
  }
  return geo;
}

/**
 * Builds a beveled ring or arc segment lying in XZ at y >= yBase (or XY when opts.plane === 'xy').
 * Used for eclipse rift halos, sovereign cuff-rings, grounded summoning seals, and storm rings.
 */
function buildSummonRingGeo(
  innerR: number,
  outerR: number,
  halfThick: number,
  sides = 24,
  opts: {
    plane?: 'xz' | 'xy';
    yBase?: number;
    scallopFreq?: number;
    scallopAmp?: number;
    arcStart?: number;
    arcSpan?: number;
    shade?: { baseHex: number; rimHex: number; metallicSpec?: number; aoStrength?: number };
  } = {},
): THREE.BufferGeometry {
  const plane = opts.plane ?? 'xz';
  const yBase = opts.yBase ?? 0;
  const midR = lerp(innerR, outerR, 0.48);
  const freq = opts.scallopFreq ?? 0;
  const amp = opts.scallopAmp ?? 0;
  const arcStart = opts.arcStart ?? 0;
  const arcSpan = opts.arcSpan ?? TAU;
  const closed = Math.abs(arcSpan - TAU) < 1e-3;
  const steps = closed ? sides : sides + 1;

  const profile: readonly [number, number][] = plane === 'xz'
    ? [
      [innerR, yBase + halfThick * 0.2],
      [midR, yBase + halfThick * 2.0],
      [outerR, yBase + halfThick * 0.3],
      [midR, yBase],
    ]
    : [
      [innerR, 0],
      [midR, halfThick],
      [outerR, 0],
      [midR, -halfThick],
    ];
  const profLen = profile.length;
  const pos: number[] = [];
  const idx: number[] = [];

  for (let s = 0; s < steps; s++) {
    const a = arcStart + (s / sides) * arcSpan;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const mod = freq > 0 ? 1 + amp * Math.cos(a * freq) : 1;
    for (let p = 0; p < profLen; p++) {
      const r = profile[p][0] * (p === 2 ? mod : lerp(1, mod, 0.5));
      if (plane === 'xz') {
        pos.push(ca * r, profile[p][1], sa * r);
      } else {
        pos.push(ca * r, sa * r, profile[p][1]);
      }
    }
  }

  for (let s = 0; s < sides; s++) {
    const sn = closed ? (s + 1) % sides : s + 1;
    const rowA = s * profLen;
    const rowB = sn * profLen;
    for (let p = 0; p < profLen; p++) {
      const pn = (p + 1) % profLen;
      idx.push(rowA + p, rowB + p, rowA + pn, rowA + pn, rowB + p, rowB + pn);
    }
  }

  if (!closed) {
    idx.push(0, 2, 1, 0, 3, 2);
    const last = sides * profLen;
    idx.push(last + 0, last + 1, last + 2, last + 0, last + 2, last + 3);
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  indexed.setIndex(idx);
  const geo = indexed.toNonIndexed();
  indexed.dispose();
  geo.computeVertexNormals();
  if (opts.shade) {
    return bakeSummonSculptedGeo(geo, opts.shade.baseHex, opts.shade.rimHex, {
      aoStrength: opts.shade.aoStrength ?? 0.24,
      metallicSpec: opts.shade.metallicSpec ?? 0.36,
    });
  }
  return geo;
}

// ============================================================================
// 2. Custom Dark-Core + Sharp Helical Filament Spectral Aura ShaderMaterial
// ============================================================================

const CELESTIAL_SUMMON_VERT = /* glsl */ `
  varying vec3 vNormalW;
  varying vec3 vViewDirW;
  varying vec2 vUv;

  void main() {
    vUv = uv;
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    vNormalW = normalize(mat3(modelMatrix) * normal);
    vViewDirW = normalize(cameraPosition - worldPos.xyz);
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

const CELESTIAL_SUMMON_FRAG = /* glsl */ `
  uniform float uTime;
  uniform float uOpacity;
  uniform float uPatternKind;
  uniform float uSurge;
  uniform vec3 uCoreColor;
  uniform vec3 uRimColor;
  uniform vec3 uAccentColor;

  varying vec3 vNormalW;
  varying vec3 vViewDirW;
  varying vec2 vUv;

  void main() {
    vec3 N = normalize(vNormalW);
    if (!gl_FrontFacing) N = -N;
    vec3 V = normalize(vViewDirW);

    float ndv = clamp(abs(dot(N, V)), 0.0, 1.0);
    float topAtten = clamp(1.0 - N.y * N.y * 0.42, 0.55, 1.0);
    float oneMinusNdv = max(1.0 - ndv, 0.0001);
    float fresnel = pow(oneMinusNdv, 2.35) * topAtten;
    float edgeRim = pow(oneMinusNdv, 1.85) * topAtten;

    // Sleek unidirectional domain-warped longitudinal flow streams (ZERO criss-cross grids or waffle fishnets!)
    float ang = vUv.x * 6.2831853;
    float axial = vUv.y;
    float fil = 0.0;

    if (uPatternKind < 0.5) {
      // 0: Solar Phoenix unidirectional ascending solar flare streams
      float flow = axial * 4.6 - uTime * 3.8;
      float warp = 0.42 * sin(flow + 0.60 * sin(ang * 2.0 + flow * 0.45));
      float s1 = abs(sin(ang * 3.0 + warp));
      float pulse = 0.62 + 0.38 * sin(axial * 6.8 - uTime * 5.0 + ang);
      fil = pow(smoothstep(0.80, 0.992, s1), 1.8) * pulse * (0.42 + 0.58 * axial);
    } else if (uPatternKind < 1.5) {
      // 1: Glacial Leviathan unidirectional crystalline aurora frost-veins
      float flow = axial * 5.2 - uTime * 2.6;
      float warp = 0.36 * sin(flow) + 0.18 * sin(flow * 1.7 + ang * 2.0);
      float s1 = abs(sin(ang * 3.0 + warp));
      float crest = smoothstep(0.14, 0.92, axial);
      fil = pow(smoothstep(0.82, 0.994, s1), 1.9) * (0.45 + 0.55 * crest);
    } else if (uPatternKind < 2.5) {
      // 2: Tempest Wyrm unidirectional storm-plasma current streams
      float flow = axial * 8.4 - uTime * 8.2;
      float warp = 0.58 * sin(flow + 0.52 * sin(ang * 2.0 - uTime * 3.4));
      float s1 = abs(sin(ang * 2.0 + warp));
      float surgeWave = 0.55 + 0.45 * sin(axial * 9.5 - uTime * 8.8);
      fil = pow(smoothstep(0.84, 0.995, s1), 2.0) * surgeWave;
    } else {
      // 3: Nightlord Astral Hand unidirectional abyssal eclipse-vein ribbons
      float flow = axial * 5.4 - uTime * 3.2;
      float warp = 0.44 * sin(flow) + 0.22 * cos(flow * 0.65 + ang * 2.0);
      float s1 = abs(sin(ang * 3.0 + warp));
      float surgeFlow = 0.55 + 0.45 * sin(axial * 6.2 - uTime * 4.2);
      fil = pow(smoothstep(0.83, 0.995, s1), 1.95) * surgeFlow;
    }

    float tipGlow = smoothstep(0.76, 1.0, axial) * 0.26;
    float rimMask = clamp(fresnel * 1.15 + tipGlow * (0.35 + 0.65 * edgeRim), 0.0, 1.0);
    float filMask = fil * (0.24 + 0.76 * edgeRim);

    // Chromatic mix strictly <= 1.70 HDR (zero complementary addition -> 0.000% whiteout!)
    vec3 baseCol = mix(uCoreColor, uRimColor * (1.02 + 0.12 * uSurge), rimMask);
    vec3 finalRgb = min(mix(baseCol, uAccentColor * 1.02, clamp(filMask * (0.58 + 0.28 * uSurge), 0.0, 0.80)), vec3(1.70));

    // True grazing Fresnel-rim + filament veil: low face-on center alpha (~0.11..0.16) so sculpted armor
    // punches cleanly through, rising crisply to ~0.75..0.86 along grazing silhouette edges!
    float alpha = clamp((0.11 + 0.63 * edgeRim + 0.16 * filMask + 0.08 * tipGlow) * uOpacity, 0.0, 0.86);
    if (alpha < 0.01) discard;

    gl_FragColor = vec4(finalRgb, alpha);
  }
`;

function createSummonAuraMaterial(spec: CelestialSummonSpec): THREE.ShaderMaterial {
  const core = new THREE.Color();
  const rim = new THREE.Color();
  const acc = new THREE.Color();
  setSummonHDR(core, spec.auraCoreRgb[0], spec.auraCoreRgb[1], spec.auraCoreRgb[2], 0.28);
  setSummonHDR(rim, spec.primaryHdr[0], spec.primaryHdr[1], spec.primaryHdr[2], 1.72);
  setSummonHDR(acc, spec.secondaryHdr[0], spec.secondaryHdr[1], spec.secondaryHdr[2], 1.68);

  return new THREE.ShaderMaterial({
    vertexShader: CELESTIAL_SUMMON_VERT,
    fragmentShader: CELESTIAL_SUMMON_FRAG,
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: 1 },
      uPatternKind: { value: spec.patternKind },
      uSurge: { value: 0 },
      uCoreColor: { value: core },
      uRimColor: { value: rim },
      uAccentColor: { value: acc },
    },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.NormalBlending,
    toneMapped: false,
  });
}

// ============================================================================
// 3. Shared 4-Stage Articulated Limit-Break Lifecycle Evaluator & Context
// ============================================================================

interface CelestialSummonPhaseState {
  u: number;             // 0..1 normalized lifetime
  stage: CelestialSummonStage;
  anticipation: number;  // 0..1 within 0.00..0.24
  strike: number;        // 0..1 within 0.24..0.44
  hold: number;          // 0..1 within 0.44..0.72
  dissolve: number;      // 0..1 within 0.72..1.00
  manifestScale: number; // 0.15 -> 1.0 anticipation -> 1.14 overshoot -> 1.0 hold -> 0.18 dissolve
  strikeDrive: number;   // 0 (coiled/splayed) -> 1.16 (explosive snap overshoot) -> 1.0 (hold) -> 0.4 (dissolve)
  riftScale: number;     // 0 -> 1.15 -> 1.0 -> 0.08 closing rift
  visibility: number;    // 0..1 master opacity
  surge: number;         // 0..1 peak limit-break flare intensity
}

interface CelestialSummonBuildCtx {
  readonly kind: CelestialSummonKind;
  readonly spec: CelestialSummonSpec;
  readonly root: THREE.Group;
  readonly summonPivot: THREE.Group;
  readonly riftLayer: THREE.Group;
  readonly bodyLayer: THREE.Group;
  readonly wakeLayer: THREE.Group;
  readonly shadedMat: THREE.MeshBasicMaterial;
  readonly primaryMat: THREE.MeshBasicMaterial;
  readonly secondaryMat: THREE.MeshBasicMaterial;
  readonly darkCoreMat: THREE.MeshBasicMaterial;
  readonly auraMat: THREE.ShaderMaterial;
  readonly trackGeo: <T extends THREE.BufferGeometry>(g: T) => T;
  readonly parts: Record<string, THREE.Object3D>;
  readonly partLists: Record<string, THREE.Object3D[]>;
}

interface CelestialSummonSlot extends CelestialSummonRig {
  readonly id: number;
  active: boolean;
  spawnOrder: number;
  age: number;
  duration: number;
  scale: number;
  yaw: number;
  phaseOffset: number;
  readonly origin: THREE.Vector3;
  readonly primaryRgb: [number, number, number];
  readonly secondaryRgb: [number, number, number];
  readonly phaseScratch: CelestialSummonPhaseState;
  readonly handle: {
    id: number;
    kind: CelestialSummonKind;
    stage: CelestialSummonStage;
    progress: number;
    yaw: number;
    active: boolean;
  };
}

function evaluateSummonPhase(uRaw: number, out: CelestialSummonPhaseState): CelestialSummonPhaseState {
  const uSafe = Number.isFinite(uRaw) ? uRaw : 0;
  const u = clamp(uSafe, 0, 1);
  out.u = u;

  if (u < ANTICIPATION_END) {
    const a = u / ANTICIPATION_END;
    const emerge = easeOutExpo(clamp(a * 1.18, 0, 1));
    out.stage = 'anticipation';
    out.anticipation = a;
    out.strike = 0;
    out.hold = 0;
    out.dissolve = 0;
    out.manifestScale = lerp(0.18, 0.96, emerge);
    out.strikeDrive = 0;
    out.riftScale = clamp(easeOutBack(clamp(a * 1.25, 0, 1), 1.4), 0.08, 1.12);
    out.visibility = smoothstep(0, 0.22, a);
    out.surge = 0.25 + 0.35 * a;
  } else if (u < STRIKE_END) {
    const s = (u - ANTICIPATION_END) / (STRIKE_END - ANTICIPATION_END);
    const snap = easeOutBack(clamp(s * 1.08, 0, 1), 2.15);
    const bell = Math.sin(clamp(s, 0, 1) * Math.PI);
    out.stage = 'strike';
    out.anticipation = 1;
    out.strike = s;
    out.hold = 0;
    out.dissolve = 0;
    out.manifestScale = clamp(lerp(0.96, 1.0, s) + 0.14 * bell, 0.95, 1.16);
    out.strikeDrive = clamp(snap + 0.12 * bell, 0, 1.22);
    out.riftScale = 1.0 + 0.15 * bell;
    out.visibility = 1.0;
    out.surge = 0.65 + 0.35 * bell;
  } else if (u < HOLD_END) {
    const h = (u - STRIKE_END) / (HOLD_END - STRIKE_END);
    const settle = smoothstep(0, 0.20, h);
    out.stage = 'hold';
    out.anticipation = 1;
    out.strike = 1;
    out.hold = h;
    out.dissolve = 0;
    out.manifestScale = lerp(1.04, 1.0, settle);
    out.strikeDrive = lerp(1.06, 1.0, settle);
    out.riftScale = lerp(1.04, 1.0, settle);
    out.visibility = 1.0;
    out.surge = lerp(0.65, 0.42, h);
  } else {
    const d = (u - HOLD_END) / (1.0 - HOLD_END);
    const collapse = smoothstep(0, 1, d);
    out.stage = 'dissolve';
    out.anticipation = 1;
    out.strike = 1;
    out.hold = 1;
    out.dissolve = d;
    out.manifestScale = lerp(1.0, 0.24, collapse);
    out.strikeDrive = lerp(1.0, 0.35, collapse);
    out.riftScale = lerp(1.0, 0.08, collapse);
    out.visibility = 1 - smoothstep(0.14, 1.0, d);
    out.surge = lerp(0.40, 0.0, collapse);
  }
  return out;
}

// ============================================================================
// 4. Sculpted Celestial Summon Builders & Animators (4 Archetypes)
// ============================================================================

// ============================================================================
// 4A. Solar Phoenix Avatar & Glacial Leviathan Coil (Sculpted Articulated Rigs)
// ============================================================================

const SG_MAX_HDR = 1.68;

const SG_PHOENIX_BASE_Y = 2.35;
const SG_PHOENIX_BASE_Z = -0.55;

const SG_LEV_SEG_COUNT = 6;
const SG_LEV_BASE_Y: readonly number[] = [0.86, 1.42, 2.02, 2.62, 3.08, 3.36];
const SG_LEV_BASE_Z: readonly number[] = [-1.55, -1.58, -1.44, -1.16, -0.80, -0.45];
const SG_LEV_BASE_PITCH: readonly number[] = [-1.34, -1.46, -1.24, -0.92, -0.58, -0.22];
const SG_LEV_SEG_RX: readonly number[] = [0.44, 0.42, 0.40, 0.37, 0.34, 0.31];
const SG_LEV_SEG_RY: readonly number[] = [0.40, 0.38, 0.36, 0.33, 0.30, 0.28];
const SG_LEV_SEG_LEN: readonly number[] = [0.58, 0.78, 0.80, 0.78, 0.74, 0.68];
const SG_LEV_FIN_LEN: readonly number[] = [0.46, 0.62, 0.80, 0.88, 0.72, 0.52];

const SG_PHOENIX_EMBER_ANGLES: readonly number[] = [
  0.18, 0.82, 1.46, 2.08, 2.74, 3.38, 4.02, 4.66, 5.28, 5.88,
];
const SG_PHOENIX_EMBER_RADII: readonly number[] = [
  1.15, 1.85, 2.35, 1.55, 2.50, 1.32, 2.15, 1.72, 2.42, 1.40,
];
const SG_PHOENIX_EMBER_Y: readonly number[] = [
  0.85, 1.45, 2.10, 2.85, 1.70, 3.20, 2.45, 1.15, 2.95, 1.95,
];

const SG_LEV_MOTE_ANGLES: readonly number[] = [
  0.08, 0.60, 1.12, 1.66, 2.18, 2.70, 3.24, 3.76, 4.28, 4.82, 5.34, 5.86,
];
const SG_LEV_MOTE_RADII: readonly number[] = [
  1.15, 1.65, 1.35, 1.90, 1.25, 1.78, 1.42, 2.05, 1.28, 1.72, 1.52, 1.86,
];
const SG_LEV_MOTE_Y: readonly number[] = [
  0.58, 1.10, 1.68, 2.24, 2.78, 3.22, 0.88, 1.44, 2.02, 2.58, 3.05, 1.82,
];

function sgGroup(name: string): THREE.Group {
  const g = new THREE.Group();
  g.name = name;
  return g;
}

function sgMesh(name: string, geo: THREE.BufferGeometry, mat: THREE.Material): THREE.Mesh {
  const m = new THREE.Mesh(geo, mat);
  m.name = name;
  return m;
}

/** Attaches cylindrical UVs onto a lofted geometry so auraMat helical filaments flow cleanly. */
function sgAttachCylindricalUv(
  geo: THREE.BufferGeometry,
  axis: 'y' | 'z' = 'y',
): THREE.BufferGeometry {
  const pos = geo.getAttribute('position');
  const count = pos.count;
  let minA = Infinity;
  let maxA = -Infinity;
  for (let i = 0; i < count; i++) {
    const a = axis === 'y' ? pos.getY(i) : pos.getZ(i);
    if (a < minA) minA = a;
    if (a > maxA) maxA = a;
  }
  const invSpan = maxA > minA + 1e-4 ? 1 / (maxA - minA) : 0;
  const uvs = new Float32Array(count * 2);
  for (let i = 0; i < count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const ang = axis === 'y' ? Math.atan2(x, z) : Math.atan2(x, y);
    const ax = axis === 'y' ? y : z;
    uvs[i * 2] = ang / TAU + 0.5;
    uvs[i * 2 + 1] = invSpan > 0 ? clamp((ax - minA) * invSpan, 0, 1) : 0.5;
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  return geo;
}

/** Builds a grounded faceted polygonal medallion disc strictly lying at y in [yBase, yBase + thick]. */
function sgBuildDiscGeo(
  radius: number,
  yBase: number,
  thick: number,
  sides: number,
  shade?: { baseHex: number; rimHex: number; metallicSpec?: number; aoStrength?: number },
): THREE.BufferGeometry {
  const rings: LoftRing[] = [
    { y: yBase, rx: radius * 0.94, rz: radius * 0.94 },
    { y: yBase + thick * 0.55, rx: radius, rz: radius },
    { y: yBase + thick, rx: radius * 0.86, rz: radius * 0.86 },
  ];
  return buildSummonLoftGeo(rings, sides, shade?.baseHex ?? 0x202020, shade?.rimHex ?? 0x404040, {
    capTop: true,
    capBottom: true,
    bakeColor: shade !== undefined,
    aoStrength: shade?.aoStrength ?? 0.24,
    metallicSpec: shade?.metallicSpec ?? 0.34,
  });
}

/** Builds a crisp 8-face faceted diamond bipyramid for ember motes, frost shards, and glowing eyes. */
function sgBuildFacetedDiamondGeo(
  rx: number,
  ry: number,
  rz: number,
  shade?: { baseHex: number; rimHex: number; metallicSpec?: number; aoStrength?: number },
): THREE.BufferGeometry {
  const rawPos: number[] = [
    0, ry, 0,
    rx, 0, 0,
    0, 0, rz,
    -rx, 0, 0,
    0, 0, -rz,
    0, -ry, 0,
  ];
  const rawUv: number[] = [
    0.5, 1.0,
    0.0, 0.5,
    0.25, 0.5,
    0.5, 0.5,
    0.75, 0.5,
    0.5, 0.0,
  ];
  const idx: number[] = [
    0, 2, 1, 0, 3, 2, 0, 4, 3, 0, 1, 4,
    5, 1, 2, 5, 2, 3, 5, 3, 4, 5, 4, 1,
  ];
  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(rawPos, 3));
  indexed.setAttribute('uv', new THREE.Float32BufferAttribute(rawUv, 2));
  indexed.setIndex(idx);
  const geo = indexed.toNonIndexed();
  indexed.dispose();
  geo.computeVertexNormals();
  if (shade) {
    return bakeSummonSculptedGeo(geo, shade.baseHex, shade.rimHex, {
      aoStrength: shade.aoStrength ?? 0.20,
      metallicSpec: shade.metallicSpec ?? 0.40,
    });
  }
  return geo;
}

/** Builds one sculpted feathered wing (inner + outer articulated joints, 7 individual curved pinions). */
function sgBuildPhoenixWingSide(
  ctx: CelestialSummonBuildCtx,
  bodyGroup: THREE.Group,
  side: -1 | 1,
): void {
  const tag = side < 0 ? 'l' : 'r';
  const sideKey = side < 0 ? 'L' : 'R';

  const wingRoot = sgGroup(`sg_phoenix_wing_root_${tag}`);
  wingRoot.position.set(side * 0.42, 0.34, -0.06);
  bodyGroup.add(wingRoot);
  ctx.parts[`sgWingRoot${sideKey}`] = wingRoot;

  // Armored gilded shoulder-to-elbow wing spar
  const innerSparPts: [number, number, number][] = [
    [0, 0, 0],
    [side * 0.24, 0.11, 0.03],
    [side * 0.46, 0.17, -0.02],
    [side * 0.66, 0.19, -0.06],
  ];
  const innerSparGeo = ctx.trackGeo(buildSummonTubeGeo(
    innerSparPts,
    [0.135, 0.118, 0.100, 0.086],
    6,
    { aspect: 1.25, shade: { baseHex: 0x865016, rimHex: 0xe2aa38, metallicSpec: 0.46 } },
  ));
  wingRoot.add(sgMesh(`sg_phoenix_wing_${tag}_inner_spar`, innerSparGeo, ctx.shadedMat));

  const innerSparCrestGeo = ctx.trackGeo(buildSummonTubeGeo(
    [
      [side * 0.05, 0.06, 0.05],
      [side * 0.34, 0.16, 0.05],
      [side * 0.64, 0.24, -0.02],
    ],
    [0.034, 0.030, 0.020],
    5,
    { aspect: 1.1 },
  ));
  wingRoot.add(sgMesh(`sg_phoenix_wing_${tag}_inner_spar_glow`, innerSparCrestGeo, ctx.primaryMat));

  // Inner shoulder covert plate bridging torso to wing root
  const covertGeo = ctx.trackGeo(buildSummonPinionGeo(0.58, 0.19, 0.048, 6, {
    archY: 0.10,
    sweepZ: side > 0 ? -0.14 : 0.14,
    taperStart: 0.48,
    shade: { baseHex: 0x7a4614, rimHex: 0xdca234, metallicSpec: 0.44 },
  }));
  const covertMesh = sgMesh(`sg_phoenix_wing_${tag}_covert`, covertGeo, ctx.shadedMat);
  covertMesh.position.set(side * 0.04, 0.08, 0.04);
  if (side < 0) covertMesh.rotation.y = Math.PI;
  covertMesh.rotation.z = side * 0.16;
  wingRoot.add(covertMesh);

  // 3 sculpted inner secondary pinions (indices 0..2) mounted on wingRoot
  const innerSpecs: readonly { x: number; y: number; z: number; len: number; hw: number; roll: number; yaw: number }[] = [
    { x: 0.14, y: 0.04, z: -0.05, len: 0.68, hw: 0.135, roll: -0.52, yaw: 0.24 },
    { x: 0.34, y: 0.11, z: -0.06, len: 0.80, hw: 0.145, roll: -0.34, yaw: 0.18 },
    { x: 0.54, y: 0.16, z: -0.07, len: 0.90, hw: 0.150, roll: -0.18, yaw: 0.13 },
  ];
  for (let i = 0; i < innerSpecs.length; i++) {
    const sp = innerSpecs[i];
    const pPivot = sgGroup(`sg_phoenix_wing_${tag}_pinion_pivot_${i}`);
    pPivot.position.set(side * sp.x, sp.y, sp.z);
    pPivot.rotation.set(0, side > 0 ? sp.yaw : Math.PI - sp.yaw, side * sp.roll);
    wingRoot.add(pPivot);

    const isBronze = i !== 1;
    const bladeGeo = ctx.trackGeo(buildSummonPinionGeo(sp.len, sp.hw, 0.032, 7, {
      archY: 0.12,
      sweepZ: side > 0 ? -0.18 : 0.18,
      taperStart: 0.44,
      shade: isBronze
        ? { baseHex: 0x7e4a14, rimHex: 0xe0a636, metallicSpec: 0.44 }
        : undefined,
    }));
    pPivot.add(sgMesh(
      `sg_phoenix_wing_${tag}_pinion_${i}`,
      bladeGeo,
      isBronze ? ctx.shadedMat : ctx.auraMat,
    ));

    // Dark-ochre central feather quill spine for crisp silhouette separation
    const quillGeo = ctx.trackGeo(buildSummonPinionGeo(sp.len * 0.82, sp.hw * 0.28, 0.040, 5, {
      archY: 0.11,
      sweepZ: side > 0 ? -0.14 : 0.14,
      taperStart: 0.38,
    }));
    pPivot.add(sgMesh(`sg_phoenix_wing_${tag}_quill_${i}`, quillGeo, ctx.darkCoreMat));

    // Solar rim edge plume
    const rimGeo = ctx.trackGeo(buildSummonPinionGeo(sp.len * 1.05, sp.hw * 0.56, 0.020, 6, {
      archY: 0.13,
      sweepZ: side > 0 ? -0.20 : 0.20,
      taperStart: 0.52,
    }));
    pPivot.add(sgMesh(
      `sg_phoenix_wing_${tag}_edge_${i}`,
      rimGeo,
      i === 1 ? ctx.primaryMat : ctx.secondaryMat,
    ));
  }

  // Articulated mid-wing carpal joint (outer pinion fan reaching ~2.6m per side -> ~5.2m total span!)
  const wingMid = sgGroup(`sg_phoenix_wing_mid_${tag}`);
  wingMid.position.set(side * 0.66, 0.19, -0.06);
  wingRoot.add(wingMid);
  ctx.parts[`sgWingMid${sideKey}`] = wingMid;

  const outerSparGeo = ctx.trackGeo(buildSummonTubeGeo(
    [
      [0, 0, 0],
      [side * 0.24, 0.07, -0.03],
      [side * 0.46, 0.10, -0.09],
      [side * 0.64, 0.08, -0.16],
    ],
    [0.086, 0.070, 0.050, 0.022],
    6,
    { aspect: 1.2, shade: { baseHex: 0x945a18, rimHex: 0xebb642, metallicSpec: 0.48 } },
  ));
  wingMid.add(sgMesh(`sg_phoenix_wing_${tag}_outer_spar`, outerSparGeo, ctx.shadedMat));

  // Leading-edge wingtip solar talon crest
  const wingTalonGeo = ctx.trackGeo(buildSummonTubeGeo(
    [
      [side * 0.08, 0.04, 0.05],
      [side * 0.34, 0.13, 0.02],
      [side * 0.60, 0.16, -0.08],
      [side * 0.82, 0.18, -0.18],
    ],
    [0.028, 0.026, 0.022, 0.008],
    5,
    { aspect: 1.0 },
  ));
  wingMid.add(sgMesh(`sg_phoenix_wing_${tag}_talon_crest`, wingTalonGeo, ctx.primaryMat));

  // 4 long sculpted outer primary pinions (indices 3..6) fanned outward to ~2.6m per side (~5.2m span)
  const outerSpecs: readonly { x: number; y: number; z: number; len: number; hw: number; roll: number; yaw: number }[] = [
    { x: 0.10, y: 0.03, z: -0.03, len: 0.84, hw: 0.145, roll: -0.34, yaw: 0.20 },
    { x: 0.26, y: 0.06, z: -0.06, len: 0.96, hw: 0.142, roll: -0.14, yaw: 0.15 },
    { x: 0.42, y: 0.09, z: -0.10, len: 1.04, hw: 0.138, roll: 0.05, yaw: 0.10 },
    { x: 0.56, y: 0.08, z: -0.14, len: 0.94, hw: 0.128, roll: 0.22, yaw: 0.04 },
  ];
  for (let j = 0; j < outerSpecs.length; j++) {
    const sp = outerSpecs[j];
    const pIdx = 3 + j;
    const pPivot = sgGroup(`sg_phoenix_wing_${tag}_pinion_pivot_${pIdx}`);
    pPivot.position.set(side * sp.x, sp.y, sp.z);
    pPivot.rotation.set(0, side > 0 ? sp.yaw : Math.PI - sp.yaw, side * sp.roll);
    wingMid.add(pPivot);

    const useShaded = j % 2 === 0;
    const mainGeo = ctx.trackGeo(buildSummonPinionGeo(sp.len, sp.hw, 0.028, 8, {
      archY: 0.13,
      sweepZ: side > 0 ? -0.22 : 0.22,
      taperStart: 0.42,
      shade: useShaded
        ? { baseHex: 0x8a5216, rimHex: 0xe6ae3a, metallicSpec: 0.46 }
        : undefined,
    }));
    pPivot.add(sgMesh(
      `sg_phoenix_wing_${tag}_pinion_${pIdx}`,
      mainGeo,
      useShaded ? ctx.shadedMat : ctx.auraMat,
    ));

    // Dark-ochre quill core along root-to-mid
    const quillGeo = ctx.trackGeo(buildSummonPinionGeo(sp.len * 0.72, sp.hw * 0.26, 0.036, 5, {
      archY: 0.12,
      sweepZ: side > 0 ? -0.16 : 0.16,
      taperStart: 0.36,
    }));
    pPivot.add(sgMesh(`sg_phoenix_wing_${tag}_quill_${pIdx}`, quillGeo, ctx.darkCoreMat));

    // Blazing solar Fresnel / HDR flare edge
    const flareGeo = ctx.trackGeo(buildSummonPinionGeo(sp.len * 1.06, sp.hw * 0.52, 0.018, 7, {
      archY: 0.15,
      sweepZ: side > 0 ? -0.24 : 0.24,
      taperStart: 0.50,
    }));
    pPivot.add(sgMesh(
      `sg_phoenix_wing_${tag}_flare_${pIdx}`,
      flareGeo,
      j >= 2 ? ctx.primaryMat : ctx.auraMat,
    ));
  }
}

function buildSolarPhoenixSlot(ctx: CelestialSummonBuildCtx): void {
  // ---- 1. Grounded Gilded Sunburst Emergence Seal (riftLayer, y >= 0.016) ----
  const outerSunburstGeo = ctx.trackGeo(buildSummonRingGeo(1.45, 2.25, 0.016, 48, {
    yBase: 0.016,
    scallopFreq: 12,
    scallopAmp: 0.14,
    shade: { baseHex: 0x8a5416, rimHex: 0xdca234, metallicSpec: 0.44, aoStrength: 0.22 },
  }));
  ctx.riftLayer.add(sgMesh('sg_phoenix_rift_sunburst', outerSunburstGeo, ctx.shadedMat));

  const innerSolarRingGeo = ctx.trackGeo(buildSummonRingGeo(1.16, 1.42, 0.012, 36, {
    yBase: 0.020,
  }));
  ctx.riftLayer.add(sgMesh('sg_phoenix_rift_solar_ring', innerSolarRingGeo, ctx.primaryMat));

  const emberCenterGeo = ctx.trackGeo(sgBuildDiscGeo(1.16, 0.017, 0.010, 12));
  ctx.riftLayer.add(sgMesh('sg_phoenix_rift_ember_core', emberCenterGeo, ctx.darkCoreMat));

  const riftSpin = sgGroup('sg_phoenix_rift_spin');
  ctx.riftLayer.add(riftSpin);
  ctx.parts.sgPhoenixRiftSpin = riftSpin;

  const innerCrestRingGeo = ctx.trackGeo(buildSummonRingGeo(0.54, 0.72, 0.010, 24, {
    yBase: 0.024,
    scallopFreq: 6,
    scallopAmp: 0.12,
  }));
  riftSpin.add(sgMesh('sg_phoenix_rift_inner_crown', innerCrestRingGeo, ctx.secondaryMat));

  const rayGeo = ctx.trackGeo(buildSummonPinionGeo(0.92, 0.10, 0.010, 5, {
    archY: 0,
    sweepZ: 0,
    taperStart: 0.35,
    shade: { baseHex: 0x945b18, rimHex: 0xe6b23e, metallicSpec: 0.45 },
  }));
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU;
    const ray = sgMesh(`sg_phoenix_rift_ray_${i}`, rayGeo, ctx.shadedMat);
    ray.position.set(Math.cos(a) * 1.05, 0.028, Math.sin(a) * 1.05);
    ray.rotation.y = -a;
    riftSpin.add(ray);
  }

  // ---- 2. Colossal Articulated Solar Phoenix Bust, Neck, Head & Wings (bodyLayer) ----
  const body = sgGroup('sg_phoenix_body');
  body.position.set(0, SG_PHOENIX_BASE_Y, SG_PHOENIX_BASE_Z);
  ctx.bodyLayer.add(body);
  ctx.parts.sgPhoenixBody = body;

  // Sculpted gilded-bronze & ember-obsidian avian keel torso bust
  const torsoRings: LoftRing[] = [
    { y: -0.68, rx: 0.16, rz: 0.20, zOff: -0.14, backCrest: 0.06 },
    { y: -0.42, rx: 0.32, rz: 0.34, zOff: -0.06, frontCrest: 0.12, backCrest: 0.10 },
    { y: -0.12, rx: 0.50, rz: 0.46, zOff: 0.04, frontCrest: 0.24, backCrest: 0.12, sideFlare: 0.10 },
    { y: 0.18, rx: 0.62, rz: 0.54, zOff: 0.08, frontCrest: 0.30, backCrest: 0.14, sideFlare: 0.16 },
    { y: 0.44, rx: 0.54, rz: 0.44, zOff: 0.04, frontCrest: 0.20, backCrest: 0.12, sideFlare: 0.12 },
    { y: 0.62, rx: 0.30, rz: 0.30, zOff: 0.06, frontCrest: 0.08, backCrest: 0.08 },
  ];
  const torsoGeo = ctx.trackGeo(buildSummonLoftGeo(torsoRings, 8, 0x6a3c12, 0xdca234, {
    aoStrength: 0.30,
    metallicSpec: 0.44,
  }));
  body.add(sgMesh('sg_phoenix_torso_hull', torsoGeo, ctx.shadedMat));

  // Dark-ochre inner hearth core visible beneath the keel & shoulders
  const hearthRings: LoftRing[] = [
    { y: -0.78, rx: 0.14, rz: 0.18, zOff: -0.16 },
    { y: -0.34, rx: 0.36, rz: 0.38, zOff: -0.04 },
    { y: 0.12, rx: 0.50, rz: 0.46, zOff: 0.02 },
    { y: 0.52, rx: 0.34, rz: 0.32, zOff: 0.04 },
  ];
  const hearthGeo = ctx.trackGeo(buildSummonLoftGeo(hearthRings, 8, 0x201008, 0x402010, {
    bakeColor: false,
  }));
  body.add(sgMesh('sg_phoenix_hearth_core', hearthGeo, ctx.darkCoreMat));

  // Open-ended grazing Fresnel rim sheath closely hugging the sculpted avian keel & shoulders
  const mantleRings: LoftRing[] = [
    { y: -0.44, rx: 0.34, rz: 0.36, zOff: -0.06, frontCrest: 0.12 },
    { y: -0.06, rx: 0.54, rz: 0.49, zOff: 0.04, frontCrest: 0.24, sideFlare: 0.10 },
    { y: 0.22, rx: 0.65, rz: 0.57, zOff: 0.08, frontCrest: 0.28, sideFlare: 0.14 },
    { y: 0.54, rx: 0.36, rz: 0.34, zOff: 0.05 },
  ];
  const mantleGeo = ctx.trackGeo(sgAttachCylindricalUv(
    buildSummonLoftGeo(mantleRings, 8, 0x6a3c12, 0xdca234, {
      capTop: false,
      capBottom: false,
      bakeColor: false,
    }),
    'y',
  ));
  body.add(sgMesh('sg_phoenix_chest_mantle', mantleGeo, ctx.auraMat));

  // Glowing solar sternum keel sigil
  const sigilGeo = ctx.trackGeo(sgBuildFacetedDiamondGeo(0.14, 0.34, 0.08));
  const sigilMesh = sgMesh('sg_phoenix_sternum_sigil', sigilGeo, ctx.primaryMat);
  sigilMesh.position.set(0, 0.16, 0.84);
  sigilMesh.rotation.x = -0.14;
  body.add(sigilMesh);

  // 5 layered overlapping bronze breastplate plume feathers + glowing ember tips
  const breastPlumeSpecs: readonly { x: number; y: number; z: number; rx: number; ry: number; rz: number; len: number; hw: number }[] = [
    { x: 0.00, y: 0.12, z: 0.68, rx: 0.18, ry: Math.PI * 0.5, rz: -1.42, len: 0.86, hw: 0.16 },
    { x: -0.26, y: 0.22, z: 0.58, rx: 0.16, ry: Math.PI * 0.5 + 0.34, rz: -1.32, len: 0.76, hw: 0.145 },
    { x: 0.26, y: 0.22, z: 0.58, rx: 0.16, ry: Math.PI * 0.5 - 0.34, rz: -1.32, len: 0.76, hw: 0.145 },
    { x: -0.44, y: 0.34, z: 0.38, rx: 0.14, ry: Math.PI * 0.5 + 0.66, rz: -1.24, len: 0.68, hw: 0.135 },
    { x: 0.44, y: 0.34, z: 0.38, rx: 0.14, ry: Math.PI * 0.5 - 0.66, rz: -1.24, len: 0.68, hw: 0.135 },
  ];
  for (let i = 0; i < breastPlumeSpecs.length; i++) {
    const bp = breastPlumeSpecs[i];
    const pGeo = ctx.trackGeo(buildSummonPinionGeo(bp.len, bp.hw, 0.036, 6, {
      archY: 0.08,
      sweepZ: -0.06,
      taperStart: 0.44,
      shade: { baseHex: 0x7e4a14, rimHex: 0xe2aa38, metallicSpec: 0.46 },
    }));
    const pMesh = sgMesh(`sg_phoenix_breast_plume_${i}`, pGeo, ctx.shadedMat);
    pMesh.position.set(bp.x, bp.y, bp.z);
    pMesh.rotation.set(bp.rx, bp.ry, bp.rz, 'YXZ');
    body.add(pMesh);

    const tipGeo = ctx.trackGeo(buildSummonPinionGeo(bp.len * 1.06, bp.hw * 0.52, 0.020, 5, {
      archY: 0.09,
      sweepZ: -0.06,
      taperStart: 0.54,
    }));
    const tipMesh = sgMesh(`sg_phoenix_breast_plume_tip_${i}`, tipGeo, ctx.secondaryMat);
    tipMesh.position.set(bp.x, bp.y, bp.z + 0.02);
    tipMesh.rotation.set(bp.rx, bp.ry, bp.rz, 'YXZ');
    body.add(tipMesh);
  }

  // ---- Articulated Neck & Crested Raptor Head ----
  const neck = sgGroup('sg_phoenix_neck');
  neck.position.set(0, 0.56, 0.08);
  body.add(neck);
  ctx.parts.sgPhoenixNeck = neck;

  const neckRings: LoftRing[] = [
    { y: -0.04, rx: 0.32, rz: 0.32, zOff: -0.02, frontCrest: 0.08, backCrest: 0.08 },
    { y: 0.16, rx: 0.27, rz: 0.28, zOff: 0.04, frontCrest: 0.09, backCrest: 0.10 },
    { y: 0.36, rx: 0.23, rz: 0.25, zOff: 0.10, frontCrest: 0.07, backCrest: 0.09 },
    { y: 0.54, rx: 0.21, rz: 0.23, zOff: 0.14, frontCrest: 0.05, backCrest: 0.06 },
  ];
  const neckGeo = ctx.trackGeo(buildSummonLoftGeo(neckRings, 7, 0x764514, 0xdca234, {
    aoStrength: 0.26,
    metallicSpec: 0.42,
  }));
  neck.add(sgMesh('sg_phoenix_neck_hull', neckGeo, ctx.shadedMat));

  // Swept hackle crest feathers along the back of the neck
  for (let i = 0; i < 3; i++) {
    const hGeo = ctx.trackGeo(buildSummonPinionGeo(0.46 - i * 0.05, 0.085, 0.024, 5, {
      archY: 0.04,
      sweepZ: -0.08,
      taperStart: 0.42,
      shade: { baseHex: 0x8a5216, rimHex: 0xe6ae3a, metallicSpec: 0.44 },
    }));
    const hMesh = sgMesh(`sg_phoenix_neck_hackle_${i}`, hGeo, ctx.shadedMat);
    hMesh.position.set(0, 0.10 + i * 0.16, -0.18 + i * 0.05);
    hMesh.rotation.set(0, Math.PI * 0.5, 0.52, 'YXZ');
    neck.add(hMesh);
  }

  const head = sgGroup('sg_phoenix_head');
  head.position.set(0, 0.52, 0.16);
  neck.add(head);
  ctx.parts.sgPhoenixHead = head;

  // Fierce faceted raptor skull oriented along +Z
  const skullRings: LoftRing[] = [
    { y: -0.24, rx: 0.22, rz: 0.20, zOff: -0.02, backCrest: 0.08 },
    { y: -0.04, rx: 0.26, rz: 0.24, zOff: -0.02, backCrest: 0.12, sideFlare: 0.14 },
    { y: 0.14, rx: 0.24, rz: 0.21, zOff: 0.00, backCrest: 0.10, sideFlare: 0.12 },
    { y: 0.30, rx: 0.15, rz: 0.14, zOff: 0.02, backCrest: 0.06 },
  ];
  const skullGeo = ctx.trackGeo(buildSummonLoftGeo(skullRings, 6, 0x865018, 0xe4b03e, {
    alignZ: true,
    aoStrength: 0.24,
    metallicSpec: 0.48,
  }));
  head.add(sgMesh('sg_phoenix_skull', skullGeo, ctx.shadedMat));

  // Recessed dark-ochre orbital visor mask framing the glowing eyes
  const eyeMaskGeo = ctx.trackGeo(buildSummonLoftGeo(
    [
      { y: 0.02, rx: 0.25, rz: 0.11, zOff: -0.01 },
      { y: 0.22, rx: 0.18, rz: 0.09, zOff: 0.00 },
    ],
    6,
    0x1c0d06,
    0x32180a,
    { alignZ: true, bakeColor: false },
  ));
  head.add(sgMesh('sg_phoenix_eye_mask', eyeMaskGeo, ctx.darkCoreMat));

  // Blazing solar raptor eyes
  const eyeGeo = ctx.trackGeo(sgBuildFacetedDiamondGeo(0.036, 0.048, 0.095));
  for (let s = -1; s <= 1; s += 2) {
    const eye = sgMesh(`sg_phoenix_eye_${s < 0 ? 'l' : 'r'}`, eyeGeo, ctx.primaryMat);
    eye.position.set(s * 0.21, 0.04, 0.14);
    eye.rotation.set(-0.18, s * 0.28, s * -0.22);
    head.add(eye);
  }

  // Hooked golden upper beak + blazing solar cutting edge + lower mandible
  const upperBeakGeo = ctx.trackGeo(buildSummonTubeGeo(
    [
      [0, 0.05, 0.24],
      [0, 0.04, 0.40],
      [0, -0.02, 0.54],
      [0, -0.13, 0.62],
      [0, -0.23, 0.60],
    ],
    [0.115, 0.092, 0.064, 0.034, 0.008],
    5,
    { aspect: 0.88, shade: { baseHex: 0xa2661a, rimHex: 0xf0be48, metallicSpec: 0.52 } },
  ));
  head.add(sgMesh('sg_phoenix_beak_upper', upperBeakGeo, ctx.shadedMat));

  const beakEdgeGeo = ctx.trackGeo(buildSummonTubeGeo(
    [
      [0, 0.10, 0.26],
      [0, 0.08, 0.43],
      [0, 0.01, 0.56],
      [0, -0.14, 0.63],
    ],
    [0.028, 0.024, 0.018, 0.006],
    4,
    { aspect: 0.75 },
  ));
  head.add(sgMesh('sg_phoenix_beak_edge', beakEdgeGeo, ctx.primaryMat));

  const lowerBeakGeo = ctx.trackGeo(buildSummonTubeGeo(
    [
      [0, -0.08, 0.20],
      [0, -0.12, 0.36],
      [0, -0.16, 0.46],
    ],
    [0.072, 0.048, 0.014],
    5,
    { aspect: 0.92, shade: { baseHex: 0x744212, rimHex: 0xd89e32, metallicSpec: 0.40 } },
  ));
  head.add(sgMesh('sg_phoenix_beak_lower', lowerBeakGeo, ctx.shadedMat));

  // 3-plume swept golden crown crest
  const crownSpecs: readonly { x: number; y: number; z: number; len: number; hw: number; yaw: number; pitch: number; roll: number }[] = [
    { x: 0.00, y: 0.22, z: -0.06, len: 0.96, hw: 0.10, yaw: Math.PI * 0.5, pitch: 0.0, roll: 0.42 },
    { x: -0.11, y: 0.18, z: -0.04, len: 0.78, hw: 0.085, yaw: Math.PI * 0.5 - 0.36, pitch: -0.10, roll: 0.34 },
    { x: 0.11, y: 0.18, z: -0.04, len: 0.78, hw: 0.085, yaw: Math.PI * 0.5 + 0.36, pitch: 0.10, roll: 0.34 },
  ];
  for (let i = 0; i < crownSpecs.length; i++) {
    const cp = crownSpecs[i];
    const cShadedGeo = ctx.trackGeo(buildSummonPinionGeo(cp.len * 0.84, cp.hw, 0.024, 6, {
      archY: 0.12,
      sweepZ: 0,
      taperStart: 0.42,
      shade: { baseHex: 0x985e18, rimHex: 0xf0be46, metallicSpec: 0.50 },
    }));
    const cMesh = sgMesh(`sg_phoenix_crown_plume_${i}`, cShadedGeo, ctx.shadedMat);
    cMesh.position.set(cp.x, cp.y, cp.z);
    cMesh.rotation.set(cp.pitch, cp.yaw, cp.roll, 'YXZ');
    head.add(cMesh);

    const cGlowGeo = ctx.trackGeo(buildSummonPinionGeo(cp.len, cp.hw * 0.58, 0.014, 6, {
      archY: 0.15,
      sweepZ: 0,
      taperStart: 0.48,
    }));
    const cGlow = sgMesh(`sg_phoenix_crown_flare_${i}`, cGlowGeo, ctx.secondaryMat);
    cGlow.position.set(cp.x, cp.y + 0.02, cp.z);
    cGlow.rotation.set(cp.pitch, cp.yaw, cp.roll, 'YXZ');
    head.add(cGlow);
  }

  // ---- Articulated Multi-Feather Swept Wings (Left & Right, 7 pinions per side) ----
  sgBuildPhoenixWingSide(ctx, body, -1);
  sgBuildPhoenixWingSide(ctx, body, 1);

  // ---- 3. Wake Layer: 3 Solar Flare Tail Ribbons & 10 Ascending Diamond Ember Motes ----
  const tails: THREE.Object3D[] = [];
  ctx.partLists.sgPhoenixTails = tails;

  const tailSpecs: readonly { xOff: number; spreadX: number; peakY: number; sweepZ: number }[] = [
    { xOff: 0.00, spreadX: 0.00, peakY: 0.72, sweepZ: -2.35 },
    { xOff: -0.22, spreadX: -0.88, peakY: 0.46, sweepZ: -2.08 },
    { xOff: 0.22, spreadX: 0.88, peakY: 0.46, sweepZ: -2.08 },
  ];
  for (let i = 0; i < tailSpecs.length; i++) {
    const ts = tailSpecs[i];
    const tGroup = sgGroup(`sg_phoenix_tail_${i}`);
    tGroup.position.set(ts.xOff, 1.72, -0.78);
    ctx.wakeLayer.add(tGroup);
    tails.push(tGroup);

    const pts: [number, number, number][] = [];
    const rAura: number[] = [];
    const rCore: number[] = [];
    const rEdge: number[] = [];
    const segs = 10;
    for (let k = 0; k <= segs; k++) {
      const f = k / segs;
      const sx = ts.spreadX * Math.pow(f, 1.15) + Math.sin(f * Math.PI * 1.5) * (i === 0 ? 0.08 : (i === 1 ? -0.12 : 0.12));
      const sy = -0.28 * Math.sin(f * Math.PI * 0.90) + ts.peakY * Math.sin(f * Math.PI * 0.78);
      const sz = ts.sweepZ * f;
      pts.push([sx, sy, sz]);
      const env = Math.sin(clamp(f * 0.92 + 0.06, 0.05, 0.98) * Math.PI);
      rAura.push(0.028 + 0.064 * env);
      rCore.push(0.014 + 0.028 * env);
      rEdge.push(0.018 + 0.042 * env);
    }

    const tailAuraGeo = ctx.trackGeo(buildSummonTubeGeo(pts, rAura, 5, { aspect: 1.85, capEnds: true }));
    tGroup.add(sgMesh(`sg_phoenix_tail_aura_${i}`, tailAuraGeo, ctx.auraMat));

    const tailCoreGeo = ctx.trackGeo(buildSummonTubeGeo(pts, rCore, 4, { aspect: 1.4, capEnds: true }));
    tGroup.add(sgMesh(`sg_phoenix_tail_spine_${i}`, tailCoreGeo, ctx.primaryMat));

    const tailEdgeGeo = ctx.trackGeo(buildSummonTubeGeo(pts, rEdge, 4, { aspect: 1.65, capEnds: true }));
    const edgeMesh = sgMesh(`sg_phoenix_tail_edge_${i}`, tailEdgeGeo, ctx.secondaryMat);
    edgeMesh.position.y = 0.03;
    tGroup.add(edgeMesh);
  }

  // 10 Ascending Diamond Ember Motes
  const embers: THREE.Object3D[] = [];
  ctx.partLists.sgPhoenixEmbers = embers;
  const emberGeo = ctx.trackGeo(sgBuildFacetedDiamondGeo(0.055, 0.125, 0.055));
  for (let i = 0; i < 10; i++) {
    const mote = sgMesh(
      `sg_phoenix_ember_${i}`,
      emberGeo,
      i % 2 === 0 ? ctx.primaryMat : ctx.secondaryMat,
    );
    embers.push(mote);
    ctx.wakeLayer.add(mote);
  }
}

function animateSolarPhoenix(
  slot: CelestialSummonSlot,
  ph: CelestialSummonPhaseState,
  t: number,
): void {
  const vis = ph.visibility;
  const glow = clamp(0.84 + 0.18 * ph.surge, 0.72, 1.02);
  setSummonHDR(
    slot.primaryMat.color,
    slot.primaryRgb[0] * glow,
    slot.primaryRgb[1] * glow,
    slot.primaryRgb[2] * glow,
    SG_MAX_HDR,
  );
  setSummonHDR(
    slot.secondaryMat.color,
    slot.secondaryRgb[0] * glow,
    slot.secondaryRgb[1] * glow,
    slot.secondaryRgb[2] * glow,
    SG_MAX_HDR,
  );
  slot.shadedMat.opacity = clamp(vis * 0.96, 0, 1);
  slot.primaryMat.opacity = clamp(vis * 0.92, 0, 1);
  slot.secondaryMat.opacity = clamp(vis * 0.88, 0, 1);
  slot.darkCoreMat.opacity = clamp(vis * 0.96, 0, 1);

  // Grounded sunburst seal (NEVER scale Y < 1.0!)
  slot.riftLayer.scale.set(ph.riftScale, 1.0, ph.riftScale);
  slot.riftLayer.rotation.y = t * 0.42 + ph.strikeDrive * 0.50;
  const riftSpin = slot.parts.sgPhoenixRiftSpin;
  if (riftSpin) {
    riftSpin.rotation.y = -t * 1.18 - ph.strike * 1.15;
  }

  const body = slot.parts.sgPhoenixBody;
  const neck = slot.parts.sgPhoenixNeck;
  const head = slot.parts.sgPhoenixHead;
  const wingRootL = slot.parts.sgWingRootL;
  const wingMidL = slot.parts.sgWingMidL;
  const wingRootR = slot.parts.sgWingRootR;
  const wingMidR = slot.parts.sgWingMidR;

  // 4-stage articulated curves (anticipation -> explosive dive-flare -> soaring hold -> ember ascent)
  const coil = ph.stage === 'anticipation'
    ? smoothstep(0, 1, ph.anticipation)
    : ph.stage === 'strike'
      ? 1 - smoothstep(0, 0.55, ph.strike)
      : 0;
  const strikeBell = ph.stage === 'strike' ? Math.sin(clamp(ph.strike, 0, 1) * Math.PI) : 0;
  const diss = ph.stage === 'dissolve' ? smoothstep(0, 1, ph.dissolve) : 0;

  const beatPhase = t * 3.8 + slot.phaseOffset;
  const holdWeight = ph.stage === 'hold' ? smoothstep(0, 0.25, ph.hold) : (ph.stage === 'dissolve' ? 1 - diss : 0);
  const wingBeat = Math.sin(beatPhase) * holdWeight;
  const midBeatLag = Math.sin(beatPhase - 0.82) * holdWeight;

  // Body hover, coil pullback, dive-flare lunge (+Z, minY >= 0.70m), & graceful dissolve ascent
  const bodyY = SG_PHOENIX_BASE_Y
    + 0.34 * coil
    - 0.28 * ph.strikeDrive
    + 0.14 * wingBeat
    + 0.78 * diss;
  const bodyZ = SG_PHOENIX_BASE_Z
    - 0.34 * coil
    + 0.86 * ph.strikeDrive
    - 0.28 * diss;
  const bodyPitch = -0.22 * coil + 0.26 * ph.strikeDrive - 0.05 * wingBeat - 0.18 * diss;
  const bodyScale = ph.stage === 'dissolve'
    ? lerp(1.0, 0.34, diss)
    : ph.manifestScale;

  if (body) {
    body.position.set(0, bodyY, bodyZ);
    body.rotation.set(bodyPitch, Math.sin(beatPhase * 0.5) * 0.05 * holdWeight, 0);
    body.scale.setScalar(clamp(bodyScale, 0.18, 1.18));
  }

  // Neck & crested raptor head poise (keep hooked beak locked fiercely forward during coil & strike!)
  if (neck) {
    neck.rotation.set(
      -0.18 * coil + 0.24 * ph.strikeDrive + 0.06 * wingBeat - 0.16 * diss,
      0,
      0,
    );
  }
  if (head) {
    head.rotation.set(
      0.08 * coil + 0.22 * ph.strikeDrive - 0.08 * wingBeat - 0.12 * diss,
      Math.sin(beatPhase * 0.45) * 0.12 * holdWeight,
      0,
    );
  }

  // Multi-joint wing flare: tightly folded back in anticipation -> explosive 1.16x wide dihedral flare in strike!
  // Right-hand rule on +X right wing: +Y rotation sweeps backward (-Z), +Z rotation raises wing (+Y).
  const rootSweepBack = lerp(0.96, -0.16, clamp(ph.strikeDrive, 0, 1.22))
    + 0.14 * diss
    - 0.08 * wingBeat;
  const rootLift = 0.36 * coil
    + 0.24 * strikeBell
    + 0.20 * ph.strikeDrive
    + 0.26 * wingBeat
    + 0.48 * diss;
  const midSweepBack = lerp(0.66, -0.10, clamp(ph.strikeDrive, 0, 1.22))
    + 0.12 * diss
    - 0.10 * midBeatLag;
  const midLift = -0.28 * coil
    + 0.16 * strikeBell
    + 0.08 * ph.strikeDrive
    + 0.24 * midBeatLag
    + 0.22 * diss;
  const wingBankPitch = 0.36 * clamp(ph.strikeDrive, 0, 1.15) + 0.14 * holdWeight;
  const spanOvershoot = 1.0 + 0.14 * strikeBell;

  if (wingRootR) {
    wingRootR.rotation.set(wingBankPitch, rootSweepBack, rootLift);
    wingRootR.scale.set(spanOvershoot, 1.0, 1.0);
  }
  if (wingMidR) {
    wingMidR.rotation.set(0.14 * ph.strikeDrive, midSweepBack, midLift);
  }
  if (wingRootL) {
    wingRootL.rotation.set(wingBankPitch, -rootSweepBack, -rootLift);
    wingRootL.scale.set(spanOvershoot, 1.0, 1.0);
  }
  if (wingMidL) {
    wingMidL.rotation.set(0.14 * ph.strikeDrive, -midSweepBack, -midLift);
  }

  // Sweeping solar flare tail ribbons whip with phase-delayed secondary motion
  const tails = slot.partLists.sgPhoenixTails;
  if (tails) {
    for (let i = 0; i < tails.length; i++) {
      const tg = tails[i];
      const wave = Math.sin(t * 4.6 - i * 0.85 + slot.phaseOffset);
      const sideSign = i === 1 ? -1 : i === 2 ? 1 : 0;
      tg.position.set(
        sideSign * (0.24 + 0.12 * ph.strikeDrive),
        Math.max(1.05, bodyY - 0.56),
        bodyZ - 0.30,
      );
      tg.rotation.set(
        -0.16 * coil + 0.22 * ph.strikeDrive + 0.10 * wave + 0.24 * diss,
        sideSign * (-0.18 * coil + 0.16 * ph.strikeDrive) + 0.14 * wave,
        sideSign * (0.10 * ph.strikeDrive + 0.08 * wave),
      );
      const tScale = clamp(bodyScale * (0.94 + 0.12 * strikeBell), 0.18, 1.20);
      tg.scale.setScalar(tScale);
    }
  }

  // 10 Ascending Diamond Ember Motes (strictly y >= 0.42m across all u in [0, 1])
  const embers = slot.partLists.sgPhoenixEmbers;
  if (embers) {
    for (let i = 0; i < embers.length; i++) {
      const m = embers[i];
      const ang = SG_PHOENIX_EMBER_ANGLES[i] + t * (0.72 + (i % 3) * 0.18) + ph.strikeDrive * 0.45;
      const rad = SG_PHOENIX_EMBER_RADII[i] * (0.72 + 0.36 * ph.strikeDrive + 0.65 * diss);
      const cyc = ((t * 0.55 + i * 0.23) % 1 + 1) % 1;
      const y = Math.max(0.45, SG_PHOENIX_EMBER_Y[i] + cyc * 1.10 + 1.25 * diss);
      m.position.set(Math.cos(ang) * rad, y, Math.sin(ang) * rad - 0.25);
      m.rotation.set(t * 1.8 + i, t * 2.4 + i * 0.7, 0);
      const mScale = clamp(vis * (0.75 + 0.40 * Math.sin(t * 5.2 + i)) * (1.0 - 0.45 * diss), 0.08, 1.25);
      m.scale.setScalar(mScale);
    }
  }
}

// ============================================================================
// 4B. Glacial Leviathan Coil (6-Segment Articulated Arched Frost-Serpent)
// ============================================================================

function buildGlacialLeviathanSlot(ctx: CelestialSummonBuildCtx): void {
  // ---- 1. Grounded Hexagonal Cryo-Abyss Frozen Vortex Seal (riftLayer, y >= 0.016) ----
  const hexOuterGeo = ctx.trackGeo(buildSummonRingGeo(1.60, 2.35, 0.018, 6, {
    yBase: 0.016,
    shade: { baseHex: 0x1c4874, rimHex: 0x7ed4f6, metallicSpec: 0.48, aoStrength: 0.24 },
  }));
  ctx.riftLayer.add(sgMesh('sg_leviathan_rift_hex_outer', hexOuterGeo, ctx.shadedMat));

  const frostStarGeo = ctx.trackGeo(buildSummonRingGeo(1.12, 1.58, 0.012, 36, {
    yBase: 0.022,
    scallopFreq: 6,
    scallopAmp: 0.22,
  }));
  ctx.riftLayer.add(sgMesh('sg_leviathan_rift_frost_star', frostStarGeo, ctx.primaryMat));

  const abyssCoreGeo = ctx.trackGeo(sgBuildDiscGeo(1.20, 0.017, 0.010, 6));
  ctx.riftLayer.add(sgMesh('sg_leviathan_rift_abyss_core', abyssCoreGeo, ctx.darkCoreMat));

  const riftSpin = sgGroup('sg_leviathan_rift_spin');
  ctx.riftLayer.add(riftSpin);
  ctx.parts.sgLevRiftSpin = riftSpin;

  const innerHexGeo = ctx.trackGeo(buildSummonRingGeo(0.62, 0.88, 0.010, 6, {
    yBase: 0.026,
  }));
  riftSpin.add(sgMesh('sg_leviathan_rift_inner_hex', innerHexGeo, ctx.secondaryMat));

  const spokeGeo = ctx.trackGeo(buildSummonPinionGeo(0.86, 0.11, 0.010, 5, {
    archY: 0,
    sweepZ: 0,
    taperStart: 0.34,
    shade: { baseHex: 0x225686, rimHex: 0x90e0ff, metallicSpec: 0.48 },
  }));
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU;
    const sp = sgMesh(`sg_leviathan_rift_spoke_${i}`, spokeGeo, ctx.shadedMat);
    sp.position.set(Math.cos(a) * 1.12, 0.028, Math.sin(a) * 1.12);
    sp.rotation.y = -a;
    riftSpin.add(sp);
  }

  // ---- 2. 6-Segment Articulated Arched Frost-Serpent Coil (bodyLayer) ----
  const segs: THREE.Object3D[] = [];
  ctx.partLists.sgLevSegs = segs;

  for (let i = 0; i < SG_LEV_SEG_COUNT; i++) {
    const segGroup = sgGroup(`sg_leviathan_seg_${i}`);
    segGroup.position.set(0, SG_LEV_BASE_Y[i], SG_LEV_BASE_Z[i]);
    segGroup.rotation.set(SG_LEV_BASE_PITCH[i], 0, 0, 'YXZ');
    ctx.bodyLayer.add(segGroup);
    segs.push(segGroup);

    const rx = SG_LEV_SEG_RX[i];
    const ry = SG_LEV_SEG_RY[i];
    const halfL = SG_LEV_SEG_LEN[i] * 0.5;

    // Tapered hexagonal sapphire-ice scale armor hull along local +Z
    // Note: alignZ rotates +Y -> +Z and -Z (backCrest) -> +Y (dorsal ridge!)
    const segRings: LoftRing[] = [
      { y: -halfL, rx: rx * 0.84, rz: ry * 0.82, backCrest: 0.08, sideFlare: 0.10 },
      { y: -halfL * 0.45, rx: rx * 1.06, rz: ry * 1.04, backCrest: 0.14, frontCrest: 0.06, sideFlare: 0.18 },
      { y: 0.0, rx: rx * 1.02, rz: ry * 1.00, backCrest: 0.16, frontCrest: 0.07, sideFlare: 0.16 },
      { y: halfL * 0.52, rx: rx * 0.92, rz: ry * 0.90, backCrest: 0.12, frontCrest: 0.05, sideFlare: 0.12 },
      { y: halfL, rx: rx * 0.78, rz: ry * 0.76, backCrest: 0.06, sideFlare: 0.08 },
    ];
    const hullGeo = ctx.trackGeo(buildSummonLoftGeo(segRings, 6, 0x1e4c78, 0x90e0ff, {
      alignZ: true,
      aoStrength: 0.26,
      metallicSpec: 0.46,
    }));
    segGroup.add(sgMesh(`sg_leviathan_seg_${i}_hull`, hullGeo, ctx.shadedMat));

    // Dark navy-indigo inner cryo-core bridging adjacent vertebral joints seamlessly
    const coreBack = i === 0 ? -halfL * 0.85 : -halfL * 1.18;
    const coreRings: LoftRing[] = [
      { y: coreBack, rx: rx * 0.66, rz: ry * 0.64 },
      { y: 0.0, rx: rx * 0.72, rz: ry * 0.70 },
      { y: halfL * 1.18, rx: rx * 0.64, rz: ry * 0.62 },
    ];
    const coreGeo = ctx.trackGeo(buildSummonLoftGeo(coreRings, 6, 0x0c1c36, 0x18345c, {
      alignZ: true,
      bakeColor: false,
    }));
    segGroup.add(sgMesh(`sg_leviathan_seg_${i}_cryo_core`, coreGeo, ctx.darkCoreMat));

    // Beveled dorsal vertebral ridge plate
    const ridgeRings: LoftRing[] = [
      { y: -halfL * 0.62, rx: rx * 0.36, rz: 0.12, backCrest: 0.16 },
      { y: 0.0, rx: rx * 0.44, rz: 0.14, backCrest: 0.20 },
      { y: halfL * 0.56, rx: rx * 0.26, rz: 0.09, backCrest: 0.10 },
    ];
    const ridgeGeo = ctx.trackGeo(buildSummonLoftGeo(ridgeRings, 5, 0x265c8e, 0xa8ecff, {
      alignZ: true,
      aoStrength: 0.22,
      metallicSpec: 0.52,
    }));
    const ridgeMesh = sgMesh(`sg_leviathan_seg_${i}_ridge`, ridgeGeo, ctx.shadedMat);
    ridgeMesh.position.set(0, ry * 0.88, -0.02);
    segGroup.add(ridgeMesh);

    // Swept translucent crystalline dorsal ice-fin (auraMat body + primaryMat razor tip)
    // rotateZ(+PI/2) maps pinion +X -> dorsal +Y, sweepZ (-Z) -> swept backward (-Z), thickness -> +-X!
    const finLen = SG_LEV_FIN_LEN[i];
    const finAuraGeo = ctx.trackGeo(buildSummonPinionGeo(finLen, 0.22, 0.026, 7, {
      archY: 0,
      sweepZ: -0.34,
      taperStart: 0.36,
    }));
    finAuraGeo.rotateZ(Math.PI * 0.5);
    finAuraGeo.computeVertexNormals();
    const finAuraMesh = sgMesh(`sg_leviathan_seg_${i}_dorsal_fin_aura`, finAuraGeo, ctx.auraMat);
    finAuraMesh.position.set(0, ry * 0.84, 0.02);
    segGroup.add(finAuraMesh);

    const finTipGeo = ctx.trackGeo(buildSummonPinionGeo(finLen * 1.08, 0.10, 0.016, 6, {
      archY: 0,
      sweepZ: -0.38,
      taperStart: 0.46,
    }));
    finTipGeo.rotateZ(Math.PI * 0.5);
    finTipGeo.computeVertexNormals();
    const finTipMesh = sgMesh(`sg_leviathan_seg_${i}_dorsal_fin_tip`, finTipGeo, ctx.primaryMat);
    finTipMesh.position.set(0, ry * 0.86, 0.05);
    segGroup.add(finTipMesh);

    // Lateral crystalline scale fins on alternating coil segments for imposing 3/4 silhouette width
    if (i === 1 || i === 3 || i === 5) {
      for (let s = -1; s <= 1; s += 2) {
        const sTag = s < 0 ? 'l' : 'r';
        const sFinGeo = ctx.trackGeo(buildSummonPinionGeo(0.56 - i * 0.03, 0.11, 0.020, 5, {
          archY: 0.04,
          sweepZ: s > 0 ? -0.26 : 0.26,
          taperStart: 0.40,
          shade: { baseHex: 0x245888, rimHex: 0x9ce4ff, metallicSpec: 0.46 },
        }));
        const sFin = sgMesh(`sg_leviathan_seg_${i}_sidefin_${sTag}`, sFinGeo, ctx.shadedMat);
        sFin.position.set(s * rx * 0.88, -0.04, 0.02);
        sFin.rotation.set(0, s > 0 ? 0.42 : Math.PI - 0.42, s * -0.18);
        segGroup.add(sFin);
      }
    }
  }

  // ---- 3. Horned Crystalline Dragon Skull with Articulated Lower Jaw (mounted at crest of seg 5) ----
  const head = sgGroup('sg_leviathan_head');
  head.position.set(0, 0.05, 0.34);
  segs[SG_LEV_SEG_COUNT - 1].add(head);
  ctx.parts.sgLevHead = head;

  // Angular faceted dragon cranium & snout along +Z
  const craniumRings: LoftRing[] = [
    { y: -0.16, rx: 0.36, rz: 0.30, zOff: -0.04, backCrest: 0.14, sideFlare: 0.16 },
    { y: 0.10, rx: 0.42, rz: 0.34, zOff: -0.04, backCrest: 0.18, sideFlare: 0.22 },
    { y: 0.36, rx: 0.34, rz: 0.26, zOff: -0.03, backCrest: 0.15, sideFlare: 0.16 },
    { y: 0.64, rx: 0.24, rz: 0.20, zOff: -0.02, backCrest: 0.12, sideFlare: 0.12 },
    { y: 0.88, rx: 0.17, rz: 0.15, zOff: -0.01, backCrest: 0.10 },
    { y: 1.04, rx: 0.09, rz: 0.09, zOff: 0.00, backCrest: 0.06 },
  ];
  const craniumGeo = ctx.trackGeo(buildSummonLoftGeo(craniumRings, 6, 0x1c4c7a, 0x9ce6ff, {
    alignZ: true,
    aoStrength: 0.24,
    metallicSpec: 0.50,
  }));
  head.add(sgMesh('sg_leviathan_cranium', craniumGeo, ctx.shadedMat));

  // Open-ended grazing Fresnel frost-sheen aura sheath hugging the dragon brow & snout
  const skullAuraRings: LoftRing[] = [
    { y: -0.10, rx: 0.39, rz: 0.33, zOff: -0.04, backCrest: 0.16 },
    { y: 0.22, rx: 0.44, rz: 0.35, zOff: -0.04, backCrest: 0.20 },
    { y: 0.70, rx: 0.26, rz: 0.21, zOff: -0.02, backCrest: 0.13 },
    { y: 1.00, rx: 0.11, rz: 0.10, zOff: -0.01 },
  ];
  const skullAuraGeo = ctx.trackGeo(sgAttachCylindricalUv(
    buildSummonLoftGeo(skullAuraRings, 6, 0x1c4c7a, 0x9ce6ff, {
      alignZ: true,
      capTop: false,
      capBottom: false,
      bakeColor: false,
    }),
    'z',
  ));
  head.add(sgMesh('sg_leviathan_skull_aura', skullAuraGeo, ctx.auraMat));

  // Recessed dark abyssal palate & brow shadow
  const mawRoofGeo = ctx.trackGeo(buildSummonLoftGeo(
    [
      { y: 0.02, rx: 0.30, rz: 0.14, zOff: 0.08 },
      { y: 0.84, rx: 0.14, rz: 0.09, zOff: 0.06 },
    ],
    6,
    0x0a1830,
    0x142c50,
    { alignZ: true, bakeColor: false },
  ));
  head.add(sgMesh('sg_leviathan_maw_roof', mawRoofGeo, ctx.darkCoreMat));

  // Glowing cyan dragon eyes + armored cheek plates + twin swept crystalline horns
  const dragonEyeGeo = ctx.trackGeo(sgBuildFacetedDiamondGeo(0.045, 0.056, 0.125));
  for (let s = -1; s <= 1; s += 2) {
    const tag = s < 0 ? 'l' : 'r';

    const eye = sgMesh(`sg_leviathan_eye_${tag}`, dragonEyeGeo, ctx.primaryMat);
    eye.position.set(s * 0.33, 0.14, 0.30);
    eye.rotation.set(-0.14, s * 0.24, s * -0.26);
    head.add(eye);

    const cheekGeo = ctx.trackGeo(buildSummonPinionGeo(0.54, 0.12, 0.030, 5, {
      archY: 0.04,
      sweepZ: s > 0 ? -0.22 : 0.22,
      taperStart: 0.42,
      shade: { baseHex: 0x205486, rimHex: 0x9ee8ff, metallicSpec: 0.48 },
    }));
    const cheek = sgMesh(`sg_leviathan_cheek_${tag}`, cheekGeo, ctx.shadedMat);
    cheek.position.set(s * 0.30, -0.02, 0.16);
    cheek.rotation.set(0, s > 0 ? 0.56 : Math.PI - 0.56, s * -0.10);
    head.add(cheek);

    // Primary swept crystalline dragon horn (curved back, out & up)
    const hornPts: [number, number, number][] = [
      [s * 0.22, 0.24, 0.06],
      [s * 0.36, 0.42, -0.24],
      [s * 0.54, 0.62, -0.58],
      [s * 0.68, 0.86, -0.92],
      [s * 0.72, 1.12, -1.18],
    ];
    const hornGeo = ctx.trackGeo(buildSummonTubeGeo(
      hornPts,
      [0.105, 0.088, 0.068, 0.044, 0.012],
      5,
      { aspect: 1.12, shade: { baseHex: 0x225a8c, rimHex: 0xaef0ff, metallicSpec: 0.54 } },
    ));
    head.add(sgMesh(`sg_leviathan_horn_${tag}`, hornGeo, ctx.shadedMat));

    const hornTipGeo = ctx.trackGeo(buildSummonTubeGeo(
      [
        [s * 0.52, 0.62, -0.56],
        [s * 0.68, 0.88, -0.92],
        [s * 0.74, 1.18, -1.24],
      ],
      [0.042, 0.032, 0.008],
      4,
      { aspect: 1.0 },
    ));
    head.add(sgMesh(`sg_leviathan_horn_tip_${tag}`, hornTipGeo, ctx.primaryMat));

    // Secondary lower temple horn
    const subHornGeo = ctx.trackGeo(buildSummonTubeGeo(
      [
        [s * 0.32, 0.08, -0.02],
        [s * 0.52, 0.14, -0.32],
        [s * 0.66, 0.26, -0.62],
      ],
      [0.062, 0.044, 0.010],
      5,
      { aspect: 1.05, shade: { baseHex: 0x1c4a76, rimHex: 0x8cdcf8, metallicSpec: 0.48 } },
    ));
    head.add(sgMesh(`sg_leviathan_subhorn_${tag}`, subHornGeo, ctx.shadedMat));
  }

  // 4 Upper Glacial Fangs (secondaryMat)
  const upperFangSpecs: readonly { x: number; y: number; z: number; len: number; r: number }[] = [
    { x: -0.14, y: -0.05, z: 0.80, len: 0.24, r: 0.032 },
    { x: 0.14, y: -0.05, z: 0.80, len: 0.24, r: 0.032 },
    { x: -0.20, y: -0.06, z: 0.54, len: 0.18, r: 0.026 },
    { x: 0.20, y: -0.06, z: 0.54, len: 0.18, r: 0.026 },
  ];
  for (let i = 0; i < upperFangSpecs.length; i++) {
    const f = upperFangSpecs[i];
    const fGeo = ctx.trackGeo(buildSummonTubeGeo(
      [
        [f.x, f.y, f.z],
        [f.x * 0.96, f.y - f.len * 0.55, f.z + 0.02],
        [f.x * 0.92, f.y - f.len, f.z - 0.03],
      ],
      [f.r, f.r * 0.62, 0.005],
      4,
    ));
    head.add(sgMesh(`sg_leviathan_upper_fang_${i}`, fGeo, ctx.secondaryMat));
  }

  // Separately Articulated Lower Jaw Pivot (`parts.sgLevJaw`)
  const jaw = sgGroup('sg_leviathan_lower_jaw');
  jaw.position.set(0, -0.11, 0.12);
  head.add(jaw);
  ctx.parts.sgLevJaw = jaw;

  const jawRings: LoftRing[] = [
    { y: -0.04, rx: 0.28, rz: 0.14, zOff: 0.02, frontCrest: 0.08 },
    { y: 0.24, rx: 0.24, rz: 0.13, zOff: 0.02, frontCrest: 0.10 },
    { y: 0.54, rx: 0.17, rz: 0.10, zOff: 0.01, frontCrest: 0.08 },
    { y: 0.78, rx: 0.10, rz: 0.07, zOff: 0.00, frontCrest: 0.06 },
  ];
  const jawHullGeo = ctx.trackGeo(buildSummonLoftGeo(jawRings, 6, 0x18426c, 0x84d8f8, {
    alignZ: true,
    aoStrength: 0.26,
    metallicSpec: 0.46,
  }));
  jaw.add(sgMesh('sg_leviathan_jaw_hull', jawHullGeo, ctx.shadedMat));

  // Dark abyssal inner jaw floor
  const jawInnerGeo = ctx.trackGeo(buildSummonLoftGeo(
    [
      { y: 0.02, rx: 0.22, rz: 0.07, zOff: -0.04 },
      { y: 0.68, rx: 0.10, rz: 0.05, zOff: -0.03 },
    ],
    5,
    0x0a1830,
    0x142c50,
    { alignZ: true, bakeColor: false },
  ));
  jaw.add(sgMesh('sg_leviathan_jaw_inner', jawInnerGeo, ctx.darkCoreMat));

  // Spiked crystalline chin beard crest
  const chinSpikeGeo = ctx.trackGeo(buildSummonTubeGeo(
    [
      [0, -0.10, 0.68],
      [0, -0.24, 0.58],
      [0, -0.34, 0.40],
    ],
    [0.064, 0.042, 0.008],
    4,
    { shade: { baseHex: 0x205282, rimHex: 0x9ce4ff, metallicSpec: 0.50 } },
  ));
  jaw.add(sgMesh('sg_leviathan_chin_spike', chinSpikeGeo, ctx.shadedMat));

  // 4 Lower Glacial Fangs (secondaryMat)
  const lowerFangSpecs: readonly { x: number; y: number; z: number; len: number; r: number }[] = [
    { x: -0.11, y: 0.03, z: 0.64, len: 0.19, r: 0.026 },
    { x: 0.11, y: 0.03, z: 0.64, len: 0.19, r: 0.026 },
    { x: -0.16, y: 0.02, z: 0.40, len: 0.15, r: 0.022 },
    { x: 0.16, y: 0.02, z: 0.40, len: 0.15, r: 0.022 },
  ];
  for (let i = 0; i < lowerFangSpecs.length; i++) {
    const f = lowerFangSpecs[i];
    const fGeo = ctx.trackGeo(buildSummonTubeGeo(
      [
        [f.x, f.y, f.z],
        [f.x * 0.96, f.y + f.len * 0.55, f.z + 0.01],
        [f.x * 0.92, f.y + f.len, f.z - 0.02],
      ],
      [f.r, f.r * 0.60, 0.005],
      4,
    ));
    jaw.add(sgMesh(`sg_leviathan_lower_fang_${i}`, fGeo, ctx.secondaryMat));
  }

  // ---- 4. Wake Layer: 3 Sleek Rear/Flanking Cryo-Mist Wake Ribbons & 12 Drifting Sapphire Frost Motes ----
  // Swept behind & flanking the arched coil (strictly z <= -0.95) so they frame the horned skull,
  // fangs, jaw, and 6-segment spine cleanly without crossing in front of the serpent's lower body!
  const wakes: THREE.Object3D[] = [];
  ctx.partLists.sgLevWake = wakes;

  const wakeArcSpecs: readonly {
    sideX: number;
    baseRadX: number;
    midFlareX: number;
    yStart: number;
    yEnd: number;
    zStart: number;
    zMid: number;
    zEnd: number;
  }[] = [
    { sideX: -1.0, baseRadX: 0.78, midFlareX: 0.62, yStart: 0.46, yEnd: 3.18, zStart: -1.72, zMid: -1.48, zEnd: -1.16 },
    { sideX: 1.0, baseRadX: 0.76, midFlareX: 0.52, yStart: 0.50, yEnd: 3.04, zStart: -1.86, zMid: -1.66, zEnd: -1.28 },
    { sideX: -0.28, baseRadX: 0.42, midFlareX: 0.34, yStart: 0.54, yEnd: 3.36, zStart: -2.08, zMid: -2.14, zEnd: -1.64 },
  ];

  for (let i = 0; i < wakeArcSpecs.length; i++) {
    const sp = wakeArcSpecs[i];
    const wGroup = sgGroup(`sg_leviathan_wake_${i}`);
    ctx.wakeLayer.add(wGroup);
    wakes.push(wGroup);

    const pts: [number, number, number][] = [];
    const rMist: number[] = [];
    const rStream: number[] = [];
    const steps = 12;
    for (let k = 0; k <= steps; k++) {
      const f = k / steps;
      const arch = Math.sin(f * Math.PI);
      const x = sp.sideX * (sp.baseRadX + sp.midFlareX * arch)
        + (i === 2 ? Math.sin(f * TAU) * 0.28 : 0);
      const y = lerp(sp.yStart, sp.yEnd, f) + 0.10 * Math.sin(f * TAU);
      const z = lerp(sp.zStart, sp.zEnd, f) + (sp.zMid - lerp(sp.zStart, sp.zEnd, 0.5)) * arch * 1.15;
      pts.push([x, y, z]);
      const env = Math.sin(clamp(f * 0.90 + 0.06, 0.05, 0.97) * Math.PI);
      rMist.push(0.015 + 0.036 * env);
      rStream.push(0.007 + 0.014 * env);
    }

    const mistGeo = ctx.trackGeo(buildSummonTubeGeo(pts, rMist, 5, { aspect: 1.65, capEnds: true }));
    wGroup.add(sgMesh(`sg_leviathan_wake_mist_${i}`, mistGeo, ctx.auraMat));

    const streamGeo = ctx.trackGeo(buildSummonTubeGeo(pts, rStream, 4, { aspect: 1.25, capEnds: true }));
    wGroup.add(sgMesh(`sg_leviathan_wake_stream_${i}`, streamGeo, ctx.primaryMat));
  }

  // 12 Drifting Sapphire Frost Motes
  const motes: THREE.Object3D[] = [];
  ctx.partLists.sgLevMotes = motes;
  const moteGeo = ctx.trackGeo(sgBuildFacetedDiamondGeo(0.052, 0.118, 0.052));
  for (let i = 0; i < 12; i++) {
    const m = sgMesh(
      `sg_leviathan_mote_${i}`,
      moteGeo,
      i % 2 === 0 ? ctx.primaryMat : ctx.secondaryMat,
    );
    motes.push(m);
    ctx.wakeLayer.add(m);
  }
}

function animateGlacialLeviathan(
  slot: CelestialSummonSlot,
  ph: CelestialSummonPhaseState,
  t: number,
): void {
  const vis = ph.visibility;
  const glow = clamp(0.84 + 0.18 * ph.surge, 0.72, 1.02);
  setSummonHDR(
    slot.primaryMat.color,
    slot.primaryRgb[0] * glow,
    slot.primaryRgb[1] * glow,
    slot.primaryRgb[2] * glow,
    SG_MAX_HDR,
  );
  setSummonHDR(
    slot.secondaryMat.color,
    slot.secondaryRgb[0] * glow,
    slot.secondaryRgb[1] * glow,
    slot.secondaryRgb[2] * glow,
    SG_MAX_HDR,
  );
  slot.shadedMat.opacity = clamp(vis * 0.96, 0, 1);
  slot.primaryMat.opacity = clamp(vis * 0.92, 0, 1);
  slot.secondaryMat.opacity = clamp(vis * 0.88, 0, 1);
  slot.darkCoreMat.opacity = clamp(vis * 0.96, 0, 1);

  // Grounded hexagonal cryo-abyss seal (NEVER scale Y < 1.0!)
  slot.riftLayer.scale.set(ph.riftScale, 1.0, ph.riftScale);
  slot.riftLayer.rotation.y = -t * 0.36 - ph.strikeDrive * 0.44;
  const riftSpin = slot.parts.sgLevRiftSpin;
  if (riftSpin) {
    riftSpin.rotation.y = t * 1.08 + ph.strike * 1.35;
  }

  // 4-stage articulated curves
  const rear = ph.stage === 'anticipation'
    ? smoothstep(0, 1, ph.anticipation)
    : ph.stage === 'strike'
      ? 1 - smoothstep(0, 0.50, ph.strike)
      : 0;
  const slam = ph.strikeDrive;
  const holdBlend = ph.stage === 'hold'
    ? smoothstep(0, 0.25, ph.hold)
    : ph.stage === 'dissolve'
      ? 1 - smoothstep(0, 1, ph.dissolve)
      : 0;
  const diss = ph.stage === 'dissolve' ? smoothstep(0, 1, ph.dissolve) : 0;

  // 6-Segment Arched Frost-Serpent Coil Animation (strictly keeping every segment & jaw >= 0.45m!)
  const segs = slot.partLists.sgLevSegs;
  if (segs) {
    const segScale = ph.stage === 'dissolve'
      ? lerp(1.0, 0.32, diss)
      : clamp(ph.manifestScale, 0.22, 1.16);

    for (let i = 0; i < segs.length; i++) {
      const seg = segs[i];
      const uSeg = i / (SG_LEV_SEG_COUNT - 1);
      const wavePhase = t * 4.4 - i * 0.82 + slot.phaseOffset;
      const waveSin = Math.sin(wavePhase);
      const waveCos = Math.cos(wavePhase);

      // Rear tall & back during anticipation -> ferocious downward tidal slam forward over +Z
      // -> menacing sinuous serpent poise -> smooth upward-retracting dissolution
      const x = waveSin * (0.05 + 0.18 * uSeg) * (0.25 + 0.75 * holdBlend);
      const y = Math.max(
        0.84,
        SG_LEV_BASE_Y[i]
          + 0.40 * uSeg * rear
          - 0.78 * uSeg * uSeg * slam
          + 0.10 * waveCos * uSeg * holdBlend
          - 0.16 * uSeg * diss,
      );
      const z = SG_LEV_BASE_Z[i]
        - 0.46 * uSeg * rear
        + 1.38 * uSeg * slam
        - 0.42 * uSeg * diss;

      const pitch = SG_LEV_BASE_PITCH[i]
        - 0.24 * uSeg * rear
        + 0.44 * uSeg * slam
        + 0.06 * waveSin * holdBlend
        - 0.18 * uSeg * diss;
      const yaw = waveCos * (0.08 + 0.16 * uSeg) * (0.25 + 0.75 * holdBlend);
      const roll = -waveSin * 0.12 * uSeg * holdBlend;

      seg.position.set(x, y, z);
      seg.rotation.set(pitch, yaw, roll, 'YXZ');
      seg.scale.setScalar(segScale);
    }
  }

  // Horned Dragon Skull & Articulated Lower Jaw Pivot (+0.56 rad open -> 0.04 rad violent snap!)
  const head = slot.parts.sgLevHead;
  const jaw = slot.parts.sgLevJaw;
  const headWave = Math.sin(t * 4.4 - 4.8 + slot.phaseOffset);
  if (head) {
    head.rotation.set(
      -0.20 * rear + 0.24 * slam + 0.06 * headWave * holdBlend - 0.14 * diss,
      -headWave * 0.14 * holdBlend,
      headWave * 0.06 * holdBlend,
    );
  }
  if (jaw) {
    let jawOpen: number;
    if (ph.stage === 'anticipation') {
      jawOpen = lerp(0.10, 0.56, easeOutExpo(ph.anticipation));
    } else if (ph.stage === 'strike') {
      const snapT = easeOutExpo(clamp(ph.strike * 1.45, 0, 1));
      const clenchDip = Math.sin(clamp(ph.strike, 0, 1) * Math.PI) * 0.025;
      jawOpen = clamp(lerp(0.56, 0.04, snapT) - clenchDip, 0.02, 0.58);
    } else if (ph.stage === 'hold') {
      jawOpen = 0.04 + 0.14 * smoothstep(0, 0.35, ph.hold) + 0.06 * Math.sin(t * 3.4 + slot.phaseOffset);
    } else {
      jawOpen = lerp(0.18, 0.04, diss);
    }
    jaw.rotation.set(jawOpen, 0, 0);
  }

  // Sweeping Rear/Flanking Cryo-Mist Wake Ribbons billowing cleanly behind the arched coil
  const wakes = slot.partLists.sgLevWake;
  if (wakes) {
    const wScaleX = clamp(lerp(0.84, 1.08, ph.strikeDrive) + 0.16 * diss, 0.55, 1.24);
    const wScaleZ = clamp(lerp(0.92, 1.06, ph.strikeDrive) + 0.10 * diss, 0.65, 1.18);
    for (let i = 0; i < wakes.length; i++) {
      const wg = wakes[i];
      const sway = Math.sin(t * 2.8 + i * 2.05 + slot.phaseOffset);
      const billow = Math.cos(t * 2.2 + i * 1.45 + slot.phaseOffset);
      wg.position.set(
        sway * 0.06,
        0.07 * billow + 0.18 * rear - 0.10 * slam,
        -0.22 * rear + 0.24 * slam - 0.18 * diss,
      );
      wg.rotation.set(
        -0.08 * rear + 0.10 * slam + 0.04 * billow,
        sway * 0.14,
        billow * 0.06,
      );
      wg.scale.set(wScaleX, 1.0, wScaleZ);
    }
  }

  // 12 Drifting Sapphire Frost Motes (bursting outward as frost shards during dissolve!)
  const motes = slot.partLists.sgLevMotes;
  if (motes) {
    const burst = easeOutExpo(diss);
    for (let i = 0; i < motes.length; i++) {
      const m = motes[i];
      const ang = SG_LEV_MOTE_ANGLES[i] + t * (0.64 + (i % 4) * 0.14) + burst * 0.95;
      const rad = SG_LEV_MOTE_RADII[i] * (0.85 + 0.25 * slam) + 2.15 * burst;
      const y = Math.max(
        0.42,
        SG_LEV_MOTE_Y[i] + 0.26 * Math.sin(t * 2.8 + i * 0.9) + (0.45 + (i % 3) * 0.32) * burst,
      );
      m.position.set(Math.cos(ang) * rad, y, Math.sin(ang) * rad - 0.65 + 0.45 * slam);
      m.rotation.set(t * (2.2 + 3.0 * burst) + i, t * 2.8 + i * 0.6, t * 1.5);
      const mScale = clamp(vis * (0.78 + 0.34 * Math.sin(t * 4.8 + i)) * (1.0 - 0.30 * diss), 0.08, 1.30);
      m.scale.setScalar(mScale);
    }
  }
}

// ============================================================================
// 4B. Tempest Wyrm Spiral & Nightlord Astral Hand Builders & Animators
// ============================================================================

const TN_WYRM_SEG_COUNT = 7;
const TN_WYRM_WISP_COUNT = 8;
const TN_RIFT_SHARD_COUNT = 8;
const TN_HAND_SHARD_COUNT = 8;

interface TnWyrmSegSpec {
  readonly len: number;
  readonly radScale: number;
  readonly crestLen: number;
  readonly crestWidth: number;
  readonly latFinLen: number;
}

const TN_WYRM_SEG_SPECS: readonly TnWyrmSegSpec[] = [
  { len: 0.72, radScale: 1.00, crestLen: 0.56, crestWidth: 0.14, latFinLen: 0.44 },
  { len: 0.74, radScale: 1.06, crestLen: 0.62, crestWidth: 0.15, latFinLen: 0.48 },
  { len: 0.72, radScale: 0.96, crestLen: 0.56, crestWidth: 0.14, latFinLen: 0.40 },
  { len: 0.70, radScale: 0.84, crestLen: 0.50, crestWidth: 0.13, latFinLen: 0.34 },
  { len: 0.66, radScale: 0.70, crestLen: 0.44, crestWidth: 0.11, latFinLen: 0.28 },
  { len: 0.62, radScale: 0.54, crestLen: 0.38, crestWidth: 0.10, latFinLen: 0.22 },
  { len: 0.68, radScale: 0.38, crestLen: 0.34, crestWidth: 0.09, latFinLen: 0.36 },
];

interface TnWhiskerSpec {
  readonly side: -1 | 1;
  readonly yOff: number;
  readonly zOff: number;
  readonly len: number;
  readonly arch: number;
  readonly isGold: boolean;
  readonly phase: number;
}

const TN_WHISKER_SPECS: readonly TnWhiskerSpec[] = [
  { side: -1, yOff: 0.04, zOff: 0.44, len: 1.56, arch: 0.24, isGold: true, phase: 0.0 },
  { side: 1, yOff: 0.04, zOff: 0.44, len: 1.56, arch: 0.24, isGold: true, phase: 1.1 },
  { side: -1, yOff: -0.04, zOff: 0.38, len: 1.38, arch: -0.14, isGold: false, phase: 2.2 },
  { side: 1, yOff: -0.04, zOff: 0.38, len: 1.38, arch: -0.14, isGold: false, phase: 3.3 },
];

interface TnWispOrbitSpec {
  readonly baseAngle: number;
  readonly baseY: number;
  readonly radius: number;
  readonly speed: number;
  readonly bobAmp: number;
  readonly phase: number;
}

const TN_WYRM_WISP_SPECS: readonly TnWispOrbitSpec[] = [
  { baseAngle: 0.00, baseY: 0.76, radius: 1.48, speed: 2.3, bobAmp: 0.14, phase: 0.2 },
  { baseAngle: 0.79, baseY: 1.18, radius: 1.62, speed: -2.0, bobAmp: 0.16, phase: 1.0 },
  { baseAngle: 1.57, baseY: 1.62, radius: 1.52, speed: 2.6, bobAmp: 0.15, phase: 1.9 },
  { baseAngle: 2.36, baseY: 2.04, radius: 1.68, speed: -2.2, bobAmp: 0.18, phase: 2.7 },
  { baseAngle: 3.14, baseY: 2.42, radius: 1.44, speed: 2.5, bobAmp: 0.16, phase: 3.5 },
  { baseAngle: 3.93, baseY: 2.78, radius: 1.58, speed: -2.4, bobAmp: 0.14, phase: 4.3 },
  { baseAngle: 4.71, baseY: 3.12, radius: 1.38, speed: 2.8, bobAmp: 0.15, phase: 5.1 },
  { baseAngle: 5.50, baseY: 3.38, radius: 1.24, speed: -2.1, bobAmp: 0.12, phase: 5.9 },
];

interface TnFingerSpec {
  readonly label: string;
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly restYaw: number;
  readonly restRoll: number;
  readonly lenBase: number;
  readonly lenMid: number;
  readonly lenTip: number;
  readonly radBase: number;
  readonly radMid: number;
  readonly radTip: number;
  readonly splayYawMul: number;
  readonly curlDelay: number;
  readonly isThumb: boolean;
}

const TN_FINGER_SPECS: readonly TnFingerSpec[] = [
  {
    label: 'thumb',
    x: -0.40,
    y: -0.04,
    z: 0.30,
    restYaw: -0.68,
    restRoll: 0.56,
    lenBase: 0.36,
    lenMid: 0.30,
    lenTip: 0.30,
    radBase: 0.104,
    radMid: 0.088,
    radTip: 0.072,
    splayYawMul: -0.42,
    curlDelay: 0.12,
    isThumb: true,
  },
  {
    label: 'index',
    x: -0.32,
    y: 0.015,
    z: 0.74,
    restYaw: -0.15,
    restRoll: 0.06,
    lenBase: 0.42,
    lenMid: 0.34,
    lenTip: 0.34,
    radBase: 0.094,
    radMid: 0.080,
    radTip: 0.066,
    splayYawMul: -0.22,
    curlDelay: 0.09,
    isThumb: false,
  },
  {
    label: 'middle',
    x: -0.10,
    y: 0.030,
    z: 0.79,
    restYaw: -0.02,
    restRoll: 0.0,
    lenBase: 0.48,
    lenMid: 0.38,
    lenTip: 0.38,
    radBase: 0.100,
    radMid: 0.084,
    radTip: 0.070,
    splayYawMul: -0.02,
    curlDelay: 0.06,
    isThumb: false,
  },
  {
    label: 'ring',
    x: 0.13,
    y: 0.018,
    z: 0.76,
    restYaw: 0.09,
    restRoll: -0.05,
    lenBase: 0.44,
    lenMid: 0.35,
    lenTip: 0.34,
    radBase: 0.092,
    radMid: 0.078,
    radTip: 0.064,
    splayYawMul: 0.16,
    curlDelay: 0.03,
    isThumb: false,
  },
  {
    label: 'pinky',
    x: 0.33,
    y: -0.008,
    z: 0.69,
    restYaw: 0.22,
    restRoll: -0.10,
    lenBase: 0.35,
    lenMid: 0.28,
    lenTip: 0.29,
    radBase: 0.082,
    radMid: 0.068,
    radTip: 0.056,
    splayYawMul: 0.30,
    curlDelay: 0.0,
    isThumb: false,
  },
];

interface TnShardSpec {
  readonly angle: number;
  readonly radius: number;
  readonly zOff: number;
  readonly speed: number;
  readonly scale: number;
  readonly phase: number;
}

const TN_RIFT_SHARD_SPECS: readonly TnShardSpec[] = [
  { angle: 0.18, radius: 1.48, zOff: 0.12, speed: 0.65, scale: 0.98, phase: 0.3 },
  { angle: 0.96, radius: 1.54, zOff: 0.20, speed: 0.65, scale: 0.84, phase: 1.2 },
  { angle: 1.74, radius: 1.46, zOff: 0.08, speed: 0.65, scale: 1.04, phase: 2.1 },
  { angle: 2.52, radius: 1.52, zOff: 0.18, speed: 0.65, scale: 0.88, phase: 3.0 },
  { angle: 3.30, radius: 1.48, zOff: 0.14, speed: 0.65, scale: 1.00, phase: 3.9 },
  { angle: 4.08, radius: 1.54, zOff: 0.20, speed: 0.65, scale: 0.82, phase: 4.8 },
  { angle: 4.86, radius: 1.45, zOff: 0.10, speed: 0.65, scale: 0.94, phase: 5.5 },
  { angle: 5.64, radius: 1.50, zOff: 0.16, speed: 0.65, scale: 0.90, phase: 6.1 },
];

const TN_HAND_SHARD_SPECS: readonly TnShardSpec[] = [
  { angle: 0.00, radius: 1.18, zOff: -0.45, speed: 1.45, scale: 0.96, phase: 0.4 },
  { angle: 0.79, radius: 1.36, zOff: -0.10, speed: -1.30, scale: 0.84, phase: 1.1 },
  { angle: 1.57, radius: 1.24, zOff: 0.28, speed: 1.55, scale: 1.06, phase: 1.8 },
  { angle: 2.36, radius: 1.42, zOff: 0.62, speed: -1.25, scale: 0.88, phase: 2.6 },
  { angle: 3.14, radius: 1.20, zOff: 0.92, speed: 1.40, scale: 0.94, phase: 3.4 },
  { angle: 3.93, radius: 1.32, zOff: 0.48, speed: -1.50, scale: 1.02, phase: 4.2 },
  { angle: 4.71, radius: 1.26, zOff: 0.05, speed: 1.35, scale: 0.86, phase: 5.0 },
  { angle: 5.50, radius: 1.14, zOff: -0.32, speed: -1.40, scale: 0.92, phase: 5.8 },
];

function tnMakeGroup(name: string): THREE.Group {
  const g = new THREE.Group();
  g.name = name;
  return g;
}

function tnMakeMesh(
  geo: THREE.BufferGeometry,
  mat: THREE.Material,
  name: string,
): THREE.Mesh {
  const m = new THREE.Mesh(geo, mat);
  m.name = name;
  return m;
}

function tnAttachCylindricalUv(
  geo: THREE.BufferGeometry,
  axis: 'y' | 'z' = 'z',
): THREE.BufferGeometry {
  const pos = geo.getAttribute('position');
  const count = pos.count;
  let minA = Infinity;
  let maxA = -Infinity;
  for (let i = 0; i < count; i++) {
    const a = axis === 'z' ? pos.getZ(i) : pos.getY(i);
    if (a < minA) minA = a;
    if (a > maxA) maxA = a;
  }
  const invSpan = maxA > minA + 1e-4 ? 1 / (maxA - minA) : 0;
  const uvs = new Float32Array(count * 2);
  for (let i = 0; i < count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const ang = axis === 'z' ? Math.atan2(y, x) : Math.atan2(x, z);
    const ax = axis === 'z' ? z : y;
    uvs[i * 2] = (ang / TAU) + 0.5;
    uvs[i * 2 + 1] = invSpan > 0 ? clamp((ax - minA) * invSpan, 0, 1) : 0.5;
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  return geo;
}

function tnBuildFacetedDiscGeo(
  radius: number,
  sides: number,
  plane: 'xz' | 'xy',
  yBase = 0,
  crownThick = 0.008,
): THREE.BufferGeometry {
  const pos: number[] = [];
  const idx: number[] = [];
  if (plane === 'xz') {
    pos.push(0, yBase + crownThick, 0);
    for (let s = 0; s < sides; s++) {
      const a = (s / sides) * TAU;
      pos.push(Math.cos(a) * radius, yBase, Math.sin(a) * radius);
    }
    for (let s = 0; s < sides; s++) {
      const sn = (s + 1) % sides;
      idx.push(0, 1 + sn, 1 + s);
    }
  } else {
    pos.push(0, 0, crownThick);
    pos.push(0, 0, -crownThick);
    for (let s = 0; s < sides; s++) {
      const a = (s / sides) * TAU;
      pos.push(Math.cos(a) * radius, Math.sin(a) * radius, 0);
    }
    for (let s = 0; s < sides; s++) {
      const sn = (s + 1) % sides;
      idx.push(0, 2 + s, 2 + sn);
      idx.push(1, 2 + sn, 2 + s);
    }
  }
  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  indexed.setIndex(idx);
  const geo = indexed.toNonIndexed();
  indexed.dispose();
  geo.computeVertexNormals();
  return geo;
}

function tnBuildFacetedShardGeo(
  length: number,
  rx: number,
  rz: number,
  baseHex: number,
  rimHex: number,
  bakeColor = true,
): THREE.BufferGeometry {
  const half = length * 0.5;
  const rings: LoftRing[] = [
    { y: -half, rx: rx * 0.08, rz: rz * 0.08 },
    { y: -half * 0.42, rx: rx * 0.88, rz: rz * 0.82, frontCrest: rz * 0.25 },
    { y: half * 0.14, rx: rx * 1.04, rz: rz * 0.96, frontCrest: rz * 0.34, backCrest: rz * 0.20, sideFlare: 0.12 },
    { y: half * 0.62, rx: rx * 0.54, rz: rz * 0.48, frontCrest: rz * 0.18 },
    { y: half, rx: rx * 0.05, rz: rz * 0.05 },
  ];
  return buildSummonLoftGeo(rings, 5, baseHex, rimHex, {
    capTop: true,
    capBottom: true,
    aoStrength: 0.24,
    metallicSpec: 0.38,
    bakeColor,
  });
}

// ----------------------------------------------------------------------------
// Archetype 3: Tempest Wyrm Spiral (`tempest_wyrm_spiral`)
// ----------------------------------------------------------------------------

function buildTempestWyrmSlot(ctx: CelestialSummonBuildCtx): void {
  const { riftLayer, bodyLayer, wakeLayer, trackGeo, parts, partLists } = ctx;
  const { shadedMat, primaryMat, secondaryMat, darkCoreMat, auraMat } = ctx;

  // 1. Grounded Octagonal Bronze-Cobalt Storm Seal (strictly y = 0.016..0.034)
  const sealRoot = tnMakeGroup('tn_wyrm_seal_root');
  parts.tnWyrmSealRoot = sealRoot;

  const sealCoreGeo = trackGeo(tnBuildFacetedDiscGeo(1.56, 8, 'xz', 0.017, 0.005));
  sealRoot.add(tnMakeMesh(sealCoreGeo, darkCoreMat, 'tn_wyrm_seal_core'));

  const sealOuterGeo = trackGeo(buildSummonRingGeo(1.62, 2.35, 0.007, 8, {
    yBase: 0.018,
    scallopFreq: 8,
    scallopAmp: 0.045,
    shade: { baseHex: 0x2c3c56, rimHex: 0x78c4f4, metallicSpec: 0.36, aoStrength: 0.26 },
  }));
  sealRoot.add(tnMakeMesh(sealOuterGeo, shadedMat, 'tn_wyrm_seal_outer_frame'));

  const sealBronzeGeo = trackGeo(buildSummonRingGeo(1.16, 1.52, 0.006, 8, {
    yBase: 0.020,
    shade: { baseHex: 0x644c24, rimHex: 0xd4a442, metallicSpec: 0.42, aoStrength: 0.22 },
  }));
  sealRoot.add(tnMakeMesh(sealBronzeGeo, shadedMat, 'tn_wyrm_seal_bronze_bezel'));

  const sealConduitGeo = trackGeo(buildSummonRingGeo(1.53, 1.65, 0.005, 8, {
    yBase: 0.022,
  }));
  sealRoot.add(tnMakeMesh(sealConduitGeo, primaryMat, 'tn_wyrm_seal_conduit_ring'));

  const sealInnerArcGeo = trackGeo(buildSummonRingGeo(0.72, 0.88, 0.004, 8, {
    yBase: 0.022,
  }));
  sealRoot.add(tnMakeMesh(sealInnerArcGeo, secondaryMat, 'tn_wyrm_seal_inner_gold_ring'));

  // 8 radial storm-compass chevrons embedded cleanly at y = 0.024..0.032
  const spokeGeo = trackGeo(buildSummonPinionGeo(0.72, 0.085, 0.004, 4, {
    archY: 0,
    sweepZ: 0,
    taperStart: 0.45,
  }));
  for (let s = 0; s < 8; s++) {
    const a = (s / 8) * TAU;
    const spoke = tnMakeMesh(
      spokeGeo,
      s % 2 === 0 ? primaryMat : secondaryMat,
      `tn_wyrm_seal_spoke_${s}`,
    );
    spoke.position.set(Math.cos(a) * 1.44, 0.026, Math.sin(a) * 1.44);
    spoke.rotation.y = -a;
    sealRoot.add(spoke);
  }
  riftLayer.add(sealRoot);

  // 2. Body Layer: 7-Segment Spiraling Bronze-and-Stormcloud Tempest Wyrm
  const wyrmBodyRoot = tnMakeGroup('tn_wyrm_body_root');
  parts.tnWyrmBodyRoot = wyrmBodyRoot;
  bodyLayer.add(wyrmBodyRoot);

  const wyrmSegs: THREE.Object3D[] = [];
  partLists.tnWyrmSegs = wyrmSegs;

  for (let i = 0; i < TN_WYRM_SEG_COUNT; i++) {
    const sp = TN_WYRM_SEG_SPECS[i];
    const segGroup = tnMakeGroup(`tn_wyrm_seg_${i}`);
    const halfL = sp.len * 0.72;
    const r = 0.28 * sp.radScale;

    // Sculpted bronze-and-slate storm-scale torso armor (alignZ: y -> +Z, -z -> +Y dorsal)
    const hullRings: LoftRing[] = [
      { y: -halfL * 1.14, rx: r * 0.76, rz: r * 0.70, backCrest: r * 0.28 },
      { y: -halfL * 0.56, rx: r * 0.98, rz: r * 0.90, backCrest: r * 0.44, frontCrest: r * 0.14, sideFlare: 0.12 },
      { y: 0.0, rx: r * 1.14, rz: r * 1.02, backCrest: r * 0.54, frontCrest: r * 0.20, sideFlare: 0.16 },
      { y: halfL * 0.52, rx: r * 1.04, rz: r * 0.94, backCrest: r * 0.46, frontCrest: r * 0.16, sideFlare: 0.12 },
      { y: halfL * 0.92, rx: r * 0.88, rz: r * 0.80, backCrest: r * 0.34 },
      { y: halfL * 1.18, rx: r * 0.70, rz: r * 0.64, backCrest: r * 0.22 },
    ];
    const hullGeo = trackGeo(buildSummonLoftGeo(hullRings, 8, 0x344662, 0x92ccf8, {
      alignZ: true,
      aoStrength: 0.26,
      metallicSpec: 0.36,
    }));
    segGroup.add(tnMakeMesh(hullGeo, shadedMat, `tn_wyrm_seg_${i}_hull`));

    // Dark-indigo plasma inner core spanning cleanly into neighboring joints
    const coreRings: LoftRing[] = [
      { y: -halfL * 1.30, rx: r * 0.52, rz: r * 0.48 },
      { y: 0.0, rx: r * 0.70, rz: r * 0.66 },
      { y: halfL * 1.30, rx: r * 0.52, rz: r * 0.48 },
    ];
    const coreGeo = trackGeo(buildSummonLoftGeo(coreRings, 6, 0x101830, 0x3a64a8, {
      alignZ: true,
      bakeColor: false,
    }));
    segGroup.add(tnMakeMesh(coreGeo, darkCoreMat, `tn_wyrm_seg_${i}_core`));

    // Bronze scale-collar band ringing the anterior armor flare
    const collarRings: LoftRing[] = [
      { y: halfL * 0.10, rx: r * 1.06, rz: r * 0.98, backCrest: r * 0.36, sideFlare: 0.10 },
      { y: halfL * 0.36, rx: r * 1.24, rz: r * 1.12, backCrest: r * 0.52, sideFlare: 0.16 },
      { y: halfL * 0.64, rx: r * 1.12, rz: r * 1.02, backCrest: r * 0.40, sideFlare: 0.10 },
    ];
    const collarGeo = trackGeo(buildSummonLoftGeo(collarRings, 8, 0x644c24, 0xd4a442, {
      alignZ: true,
      aoStrength: 0.22,
      metallicSpec: 0.44,
    }));
    segGroup.add(tnMakeMesh(collarGeo, shadedMat, `tn_wyrm_seg_${i}_collar`));

    // Spectral stormcloud mantle sleeve (auraMat with clean cylindrical UVs)
    const auraRings: LoftRing[] = [
      { y: -halfL * 1.04, rx: r * 0.96, rz: r * 0.88 },
      { y: 0.0, rx: r * 1.30, rz: r * 1.18 },
      { y: halfL * 1.04, rx: r * 0.96, rz: r * 0.88 },
    ];
    const auraGeo = trackGeo(tnAttachCylindricalUv(
      buildSummonLoftGeo(auraRings, 8, 0x1a2844, 0x62b4f2, {
        alignZ: true,
        capTop: false,
        capBottom: false,
        bakeColor: false,
      }),
      'z',
    ));
    segGroup.add(tnMakeMesh(auraGeo, auraMat, `tn_wyrm_seg_${i}_aura`));

    // Swept dorsal lightning-crest (alternating electric-cyan primary & storm-gold secondary)
    const dorsalGeo = trackGeo(buildSummonPinionGeo(sp.crestLen, sp.crestWidth, 0.028 * sp.radScale + 0.010, 6, {
      archY: 0.16 * sp.radScale,
      sweepZ: -0.06,
      taperStart: 0.38,
    }));
    const dorsalMesh = tnMakeMesh(
      dorsalGeo,
      i % 2 === 0 ? primaryMat : secondaryMat,
      `tn_wyrm_seg_${i}_dorsal_crest`,
    );
    dorsalMesh.position.set(0, r * 1.08, halfL * 0.18);
    dorsalMesh.rotation.set(0, Math.PI * 0.5, 0.56);
    segGroup.add(dorsalMesh);

    // Swept lateral bronze-and-plasma storm fins
    const latGeo = trackGeo(buildSummonPinionGeo(sp.latFinLen, sp.crestWidth * 0.72, 0.018, 5, {
      archY: 0.08,
      sweepZ: -0.10,
      taperStart: 0.40,
    }));
    const latMat = i % 2 === 0 ? secondaryMat : primaryMat;
    for (let sIdx = 0; sIdx < 2; sIdx++) {
      const side = sIdx === 0 ? -1 : 1;
      const fin = tnMakeMesh(
        latGeo,
        latMat,
        `tn_wyrm_seg_${i}_lat_fin_${side < 0 ? 'l' : 'r'}`,
      );
      fin.position.set(side * r * 1.02, r * 0.12, halfL * 0.10);
      fin.rotation.set(0.24 * side, Math.PI * 0.5 - side * 0.52, 0.24);
      segGroup.add(fin);
    }

    // Tail fluke lightning blades on the final segment
    if (i === TN_WYRM_SEG_COUNT - 1) {
      const flukeGeo = trackGeo(buildSummonPinionGeo(0.76, 0.18, 0.022, 6, {
        archY: 0.14,
        sweepZ: -0.12,
        taperStart: 0.35,
      }));
      const flukeL = tnMakeMesh(flukeGeo, primaryMat, 'tn_wyrm_tail_fluke_l');
      flukeL.position.set(-0.04, 0.02, -halfL * 0.92);
      flukeL.rotation.set(0.18, Math.PI * 0.5 + 0.42, 0.26);
      segGroup.add(flukeL);

      const flukeR = tnMakeMesh(flukeGeo, secondaryMat, 'tn_wyrm_tail_fluke_r');
      flukeR.position.set(0.04, 0.02, -halfL * 0.92);
      flukeR.rotation.set(-0.18, Math.PI * 0.5 - 0.42, 0.26);
      segGroup.add(flukeR);
    }

    wyrmBodyRoot.add(segGroup);
    wyrmSegs.push(segGroup);
  }

  // 3. Whiskered Draconic Helm crowning lead segment (seg 0)
  const headGroup = tnMakeGroup('tn_wyrm_head');
  headGroup.position.set(0, 0.06, 0.34);
  parts.tnWyrmHead = headGroup;
  wyrmSegs[0].add(headGroup);

  // Armored bronze-cobalt dragon helm skull
  const skullRings: LoftRing[] = [
    { y: -0.06, rx: 0.24, rz: 0.22, backCrest: 0.10, sideFlare: 0.12 },
    { y: 0.10, rx: 0.32, rz: 0.28, backCrest: 0.18, frontCrest: 0.06, sideFlare: 0.18 },
    { y: 0.28, rx: 0.29, rz: 0.24, backCrest: 0.16, sideFlare: 0.14 },
    { y: 0.44, rx: 0.22, rz: 0.18, backCrest: 0.14, sideFlare: 0.08 },
    { y: 0.62, rx: 0.16, rz: 0.13, backCrest: 0.12 },
    { y: 0.76, rx: 0.10, rz: 0.08, backCrest: 0.08 },
    { y: 0.84, rx: 0.04, rz: 0.04 },
  ];
  const skullGeo = trackGeo(buildSummonLoftGeo(skullRings, 8, 0x5c4824, 0xd6a844, {
    alignZ: true,
    aoStrength: 0.24,
    metallicSpec: 0.46,
  }));
  headGroup.add(tnMakeMesh(skullGeo, shadedMat, 'tn_wyrm_helm_skull'));

  // Cheek-plate storm-slate side guards
  const cheekGeo = trackGeo(buildSummonPinionGeo(0.46, 0.11, 0.028, 5, {
    archY: 0.06,
    sweepZ: -0.08,
    shade: { baseHex: 0x344662, rimHex: 0x92ccf8, metallicSpec: 0.36 },
  }));
  for (let sIdx = 0; sIdx < 2; sIdx++) {
    const side = sIdx === 0 ? -1 : 1;
    const cheek = tnMakeMesh(cheekGeo, shadedMat, `tn_wyrm_helm_cheek_${side < 0 ? 'l' : 'r'}`);
    cheek.position.set(side * 0.26, 0.02, 0.20);
    cheek.rotation.set(0.18 * side, Math.PI * 0.5 - side * 0.46, 0.12);
    headGroup.add(cheek);
  }

  // Articulated lower draconic mandible + roaring storm-maw
  const jawGroup = tnMakeGroup('tn_wyrm_jaw');
  jawGroup.position.set(0, -0.10, 0.14);
  parts.tnWyrmJaw = jawGroup;
  headGroup.add(jawGroup);

  const jawRings: LoftRing[] = [
    { y: -0.02, rx: 0.20, rz: 0.11 },
    { y: 0.18, rx: 0.18, rz: 0.10, frontCrest: 0.06 },
    { y: 0.40, rx: 0.13, rz: 0.08, frontCrest: 0.05 },
    { y: 0.56, rx: 0.06, rz: 0.05 },
  ];
  const jawGeo = trackGeo(buildSummonLoftGeo(jawRings, 6, 0x344662, 0x92ccf8, {
    alignZ: true,
    aoStrength: 0.28,
    metallicSpec: 0.34,
  }));
  jawGroup.add(tnMakeMesh(jawGeo, shadedMat, 'tn_wyrm_jaw_plate'));

  const mawCoreGeo = trackGeo(buildSummonLoftGeo([
    { y: 0.04, rx: 0.14, rz: 0.09 },
    { y: 0.36, rx: 0.10, rz: 0.06 },
    { y: 0.52, rx: 0.03, rz: 0.03 },
  ], 6, 0x0e1428, 0x4488d8, { alignZ: true, bakeColor: false }));
  headGroup.add(tnMakeMesh(mawCoreGeo, darkCoreMat, 'tn_wyrm_maw_core'));

  const mawFlareGeo = trackGeo(buildSummonLoftGeo([
    { y: 0.08, rx: 0.09, rz: 0.05 },
    { y: 0.34, rx: 0.07, rz: 0.04 },
    { y: 0.56, rx: 0.02, rz: 0.02 },
  ], 5, 0x20a0e0, 0x60e0ff, { alignZ: true, bakeColor: false }));
  const mawFlare = tnMakeMesh(mawFlareGeo, primaryMat, 'tn_wyrm_maw_flare');
  mawFlare.position.set(0, -0.04, 0.04);
  headGroup.add(mawFlare);

  // Fierce central brow crest + gilded crown blade
  const browCrestGeo = trackGeo(buildSummonPinionGeo(0.68, 0.13, 0.032, 6, {
    archY: 0.16,
    sweepZ: -0.05,
    shade: { baseHex: 0x644c24, rimHex: 0xd4a442, metallicSpec: 0.46 },
  }));
  const browCrest = tnMakeMesh(browCrestGeo, shadedMat, 'tn_wyrm_helm_brow_crest');
  browCrest.position.set(0, 0.24, 0.28);
  browCrest.rotation.set(0, Math.PI * 0.5, 0.46);
  headGroup.add(browCrest);

  const browGoldGeo = trackGeo(buildSummonPinionGeo(0.56, 0.075, 0.018, 5, {
    archY: 0.14,
    sweepZ: -0.04,
  }));
  const browGold = tnMakeMesh(browGoldGeo, secondaryMat, 'tn_wyrm_helm_brow_gold');
  browGold.position.set(0, 0.28, 0.32);
  browGold.rotation.set(0, Math.PI * 0.5, 0.54);
  headGroup.add(browGold);

  // Twin swept lightning horns (bronze base antlers + ionized cyan lightning tines)
  for (let sIdx = 0; sIdx < 2; sIdx++) {
    const side = sIdx === 0 ? -1 : 1;
    const tag = side < 0 ? 'l' : 'r';
    const hornPts: [number, number, number][] = [
      [side * 0.16, 0.22, 0.14],
      [side * 0.30, 0.36, -0.04],
      [side * 0.44, 0.52, -0.26],
      [side * 0.48, 0.72, -0.52],
      [side * 0.38, 0.90, -0.78],
      [side * 0.28, 1.04, -0.98],
    ];
    const hornGeo = trackGeo(buildSummonTubeGeo(hornPts, [0.064, 0.054, 0.044, 0.032, 0.020, 0.008], 5, {
      shade: { baseHex: 0x5c4824, rimHex: 0xd6a844, metallicSpec: 0.44 },
    }));
    headGroup.add(tnMakeMesh(hornGeo, shadedMat, `tn_wyrm_horn_${tag}`));

    const arcPts: [number, number, number][] = [
      [side * 0.30, 0.38, -0.06],
      [side * 0.48, 0.56, -0.18],
      [side * 0.62, 0.74, -0.34],
      [side * 0.58, 0.96, -0.54],
      [side * 0.44, 1.12, -0.74],
    ];
    const arcGeo = trackGeo(buildSummonTubeGeo(arcPts, [0.024, 0.022, 0.018, 0.012, 0.004], 4));
    headGroup.add(tnMakeMesh(arcGeo, primaryMat, `tn_wyrm_horn_arc_${tag}`));
  }

  // Glowing cyan storm eyes nestled under the brow
  const eyeGeo = trackGeo(buildSummonPinionGeo(0.16, 0.042, 0.018, 3, {
    archY: 0.015,
    sweepZ: 0,
  }));
  for (let sIdx = 0; sIdx < 2; sIdx++) {
    const side = sIdx === 0 ? -1 : 1;
    const eye = tnMakeMesh(eyeGeo, primaryMat, `tn_wyrm_eye_${side < 0 ? 'l' : 'r'}`);
    eye.position.set(side * 0.19, 0.11, 0.40);
    eye.rotation.set(0.10, Math.PI * 0.5 - side * 1.18, 0.26);
    headGroup.add(eye);
  }

  // 4 Long undulating draconic storm-whiskers (gold + electric cyan)
  const wyrmWhiskers: THREE.Object3D[] = [];
  partLists.tnWyrmWhiskers = wyrmWhiskers;
  for (let w = 0; w < TN_WHISKER_SPECS.length; w++) {
    const ws = TN_WHISKER_SPECS[w];
    const wPivot = tnMakeGroup(`tn_wyrm_whisker_pivot_${w}`);
    wPivot.position.set(ws.side * 0.15, ws.yOff, ws.zOff);

    const wPts: [number, number, number][] = [];
    const wRads: number[] = [];
    const segs = 10;
    for (let k = 0; k <= segs; k++) {
      const f = k / segs;
      const wx = ws.side * (0.04 + f * 0.62 + Math.sin(f * Math.PI * 1.65) * 0.18);
      const wy = ws.arch * Math.sin(f * Math.PI * 1.25) + f * 0.16;
      const wz = 0.08 * Math.sin(f * Math.PI) - f * ws.len;
      wPts.push([wx, wy, wz]);
      wRads.push(lerp(0.028, 0.005, Math.pow(f, 0.85)));
    }
    const wGeo = trackGeo(buildSummonTubeGeo(wPts, wRads, 4));
    wPivot.add(tnMakeMesh(
      wGeo,
      ws.isGold ? secondaryMat : primaryMat,
      `tn_wyrm_whisker_mesh_${w}`,
    ));
    headGroup.add(wPivot);
    wyrmWhiskers.push(wPivot);
  }

  // 4. Wake Layer: Helical Cobalt-Gold Plasma Wake, Thunderclap Expansion Ring, & 8 Arc Wisps
  const wyrmPlasma: THREE.Object3D[] = [];
  partLists.tnWyrmPlasma = wyrmPlasma;

  for (let p = 0; p < 2; p++) {
    const pGroup = tnMakeGroup(`tn_wyrm_plasma_${p}`);
    const pts: [number, number, number][] = [];
    const corePts: [number, number, number][] = [];
    const rads: number[] = [];
    const coreRads: number[] = [];
    const steps = 26;
    const baseAng = p * Math.PI;
    for (let k = 0; k <= steps; k++) {
      const f = k / steps;
      const ang = baseAng + f * TAU * 1.85;
      const jag = ((k % 2 === 0 ? 1 : -1) * 0.09) * Math.sin(f * Math.PI);
      const rad = lerp(1.18, 0.92, f) + jag;
      const py = lerp(0.52, 3.62, f);
      const px = Math.cos(ang) * rad;
      const pz = Math.sin(ang) * rad;
      pts.push([px, py, pz]);
      corePts.push([Math.cos(ang + 0.08) * (rad + 0.04), py + 0.02, Math.sin(ang + 0.08) * (rad + 0.04)]);
      const env = Math.sin(f * Math.PI);
      rads.push(0.024 + 0.095 * env);
      coreRads.push(0.012 + 0.036 * env);
    }
    const veilGeo = trackGeo(buildSummonTubeGeo(pts, rads, 5, { aspect: 2.1 }));
    pGroup.add(tnMakeMesh(veilGeo, auraMat, `tn_wyrm_plasma_${p}_veil`));

    const boltGeo = trackGeo(buildSummonTubeGeo(corePts, coreRads, 4));
    pGroup.add(tnMakeMesh(boltGeo, p === 0 ? primaryMat : secondaryMat, `tn_wyrm_plasma_${p}_bolt`));

    wakeLayer.add(pGroup);
    wyrmPlasma.push(pGroup);
  }

  // Thunderclap Expansion Ring (sleek beveled shock-ring framing the lower coil base)
  const thunderRing = tnMakeGroup('tn_wyrm_thunder_ring');
  thunderRing.position.set(0, 1.02, 0);
  parts.tnThunderRing = thunderRing;

  const trOuterGeo = trackGeo(buildSummonRingGeo(1.06, 1.24, 0.032, 24, {
    yBase: -0.015,
    scallopFreq: 12,
    scallopAmp: 0.055,
  }));
  thunderRing.add(tnMakeMesh(trOuterGeo, primaryMat, 'tn_wyrm_thunder_ring_outer'));

  const trGoldGeo = trackGeo(buildSummonRingGeo(0.94, 1.06, 0.024, 24, {
    yBase: -0.008,
    scallopFreq: 8,
    scallopAmp: 0.036,
  }));
  thunderRing.add(tnMakeMesh(trGoldGeo, secondaryMat, 'tn_wyrm_thunder_ring_gold'));

  const trCoreGeo = trackGeo(buildSummonRingGeo(0.98, 1.12, 0.018, 24, {
    yBase: -0.022,
  }));
  thunderRing.add(tnMakeMesh(trCoreGeo, darkCoreMat, 'tn_wyrm_thunder_ring_core'));
  wakeLayer.add(thunderRing);

  // 8 Crackling Arc Wisps
  const wyrmWisps: THREE.Object3D[] = [];
  partLists.tnWyrmWisps = wyrmWisps;
  const wispArcGeo = trackGeo(buildSummonTubeGeo(
    [
      [0, -0.22, 0],
      [0.06, -0.09, 0.04],
      [-0.05, 0.03, -0.03],
      [0.05, 0.14, 0.04],
      [0, 0.26, 0],
    ],
    [0.008, 0.024, 0.028, 0.020, 0.006],
    4,
  ));
  const wispShardGeo = trackGeo(tnBuildFacetedShardGeo(0.34, 0.075, 0.055, 0x344662, 0x92ccf8));

  for (let w = 0; w < TN_WYRM_WISP_COUNT; w++) {
    const wGroup = tnMakeGroup(`tn_wyrm_wisp_${w}`);
    if (w % 3 === 2) {
      wGroup.add(tnMakeMesh(wispShardGeo, shadedMat, `tn_wyrm_wisp_${w}_shard`));
    } else {
      wGroup.add(tnMakeMesh(
        wispArcGeo,
        w % 2 === 0 ? primaryMat : secondaryMat,
        `tn_wyrm_wisp_${w}_arc`,
      ));
    }
    const ws = TN_WYRM_WISP_SPECS[w];
    wGroup.position.set(Math.cos(ws.baseAngle) * ws.radius, ws.baseY, Math.sin(ws.baseAngle) * ws.radius);
    wakeLayer.add(wGroup);
    wyrmWisps.push(wGroup);
  }

  // Initial iconic posed helix so standalone static inspection has crisp continuous serpentine silhouette & minY >= 0.35m
  tnPoseTempestWyrmHelix(wyrmSegs, 0.68, 0.88, 2.38, 0.25, 0.22, 1.0, 0);
}

function tnPoseTempestWyrmHelix(
  segs: readonly THREE.Object3D[],
  coilRadius: number,
  yMin: number,
  ySpan: number,
  helixPhase: number,
  lungeZ: number,
  segScaleMaster: number,
  waveTime: number,
): void {
  const count = segs.length;
  const totalTurns = 0.96 * TAU;
  for (let i = 0; i < count; i++) {
    const seg = segs[i];
    // i = 0 is the lead upper segment (f = 1), i = count - 1 is the lower tail (f = 0)
    const f = 1 - i / Math.max(1, count - 1);
    const angle = helixPhase + (1 - f) * totalTurns;
    const radProfile = coilRadius * lerp(0.72, 1.02, Math.sin(f * Math.PI * 0.78 + 0.22));
    const wave = Math.sin(waveTime * 5.2 - i * 0.72) * 0.048;

    // Lunge concentrates toward the lead neck & upper coils, pulling smoothly forward along +Z
    const leadBias = Math.pow(f, 1.75);
    const x = Math.sin(angle) * (radProfile + wave) * (1 - 0.34 * leadBias * clamp(lungeZ, 0, 1));
    const z = Math.cos(angle) * (radProfile + wave) + lungeZ * leadBias;
    const y = Math.max(0.84, yMin + f * ySpan + Math.sin(waveTime * 3.4 + i * 0.65) * 0.04);

    // Analytical tangent pointing from tail (f smaller) -> head (f larger)
    const dAng = -totalTurns;
    const tx = Math.cos(angle) * radProfile * dAng * 0.18;
    const tz = -Math.sin(angle) * radProfile * dAng * 0.18 + lungeZ * 1.18 * leadBias;
    const ty = ySpan * 0.22;
    const horiz = Math.hypot(tx, tz) || 1e-4;

    seg.position.set(x, y, z);
    seg.rotation.order = 'YXZ';
    seg.rotation.y = Math.atan2(tx, tz);
    seg.rotation.x = -Math.atan2(ty, horiz) * (1 - 0.52 * leadBias);
    seg.rotation.z = Math.sin(waveTime * 4.0 + i * 0.8) * 0.12 - 0.14 * (1 - leadBias);

    // Taper scale slightly toward tail during dissolve without dropping y
    const segScale = clamp(segScaleMaster * lerp(0.88, 1.0, f), 0.12, 1.18);
    seg.scale.setScalar(segScale);
  }
}

function animateTempestWyrm(
  slot: CelestialSummonSlot,
  ph: CelestialSummonPhaseState,
  t: number,
): void {
  const time = t + slot.phaseOffset;
  const vis = ph.visibility;

  // Material opacity & strictly clamped HDR <= 1.68
  slot.shadedMat.opacity = clamp(vis, 0, 1);
  slot.darkCoreMat.opacity = clamp(vis * 0.96, 0, 0.96);
  slot.primaryMat.opacity = clamp(vis * (0.78 + 0.18 * ph.surge), 0, 0.96);
  slot.secondaryMat.opacity = clamp(vis * (0.74 + 0.18 * ph.surge), 0, 0.92);

  const pBoost = 0.88 + 0.14 * ph.surge;
  const sBoost = 0.86 + 0.14 * ph.surge;
  setSummonHDR(
    slot.primaryMat.color,
    slot.primaryRgb[0] * pBoost,
    slot.primaryRgb[1] * pBoost,
    slot.primaryRgb[2] * pBoost,
    1.68,
  );
  setSummonHDR(
    slot.secondaryMat.color,
    slot.secondaryRgb[0] * sBoost,
    slot.secondaryRgb[1] * sBoost,
    slot.secondaryRgb[2] * sBoost,
    1.66,
  );

  // 1. Grounded Octagonal Storm Seal (NEVER scale y < 1.0!)
  const sealRoot = slot.parts.tnWyrmSealRoot;
  if (sealRoot) {
    sealRoot.scale.set(ph.riftScale, 1.0, ph.riftScale);
    sealRoot.rotation.y = time * 0.85 + ph.strikeDrive * 1.4;
  }

  // 2. 4-Stage Articulated Helix Dynamics
  let coilRadius: number;
  let yMin: number;
  let ySpan: number;
  let helixPhase: number;
  let lungeZ: number;
  let segScaleMaster: number;
  let headPitch: number;
  let jawOpen: number;
  let thunderScale: number;
  let thunderY: number;

  if (ph.stage === 'anticipation') {
    const a = smoothstep(0, 1, ph.anticipation);
    coilRadius = lerp(0.78, 0.54, a);
    yMin = lerp(0.92, 0.86, a);
    ySpan = lerp(2.15, 1.92, a);
    helixPhase = -0.85 * a + time * 0.6;
    lungeZ = lerp(-0.14, -0.28, a);
    segScaleMaster = clamp(ph.manifestScale, 0.24, 1.04);
    headPitch = lerp(-0.12, -0.34, a);
    jawOpen = lerp(0.10, 0.22, a);
    thunderScale = lerp(0.32, 0.56, a);
    thunderY = 0.96;
  } else if (ph.stage === 'strike') {
    const s = ph.strike;
    const bell = Math.sin(s * Math.PI);
    const snap = ph.strikeDrive;
    coilRadius = lerp(0.54, 0.72, clamp(snap, 0, 1.15)) + 0.08 * bell;
    yMin = 0.88 + 0.06 * bell;
    ySpan = lerp(1.92, 2.38, clamp(snap, 0, 1.15));
    helixPhase = -0.85 + snap * TAU * 0.92 + time * 1.2;
    lungeZ = lerp(-0.28, 1.14, clamp(snap, 0, 1.18));
    segScaleMaster = clamp(ph.manifestScale, 0.94, 1.16);
    headPitch = lerp(-0.34, 0.22, clamp(snap, 0, 1.1)) + 0.08 * bell;
    jawOpen = 0.22 + 0.36 * clamp(snap, 0, 1.1) + 0.10 * bell;
    thunderScale = lerp(0.56, 1.38, easeOutBack(clamp(s * 1.05, 0, 1), 1.65));
    thunderY = 1.04 + 0.14 * bell;
  } else if (ph.stage === 'hold') {
    const h = ph.hold;
    const settle = smoothstep(0, 0.24, h);
    coilRadius = lerp(0.72, 0.66, settle) + Math.sin(time * 4.4) * 0.04;
    yMin = 0.90;
    ySpan = 2.34 + Math.sin(time * 2.8) * 0.06;
    helixPhase = -0.85 + TAU * 0.92 + h * 2.4 + time * 1.2;
    lungeZ = lerp(1.08, 0.78, settle) + Math.sin(time * 3.6) * 0.08;
    segScaleMaster = ph.manifestScale;
    headPitch = lerp(0.18, 0.06, settle) + Math.sin(time * 4.2) * 0.06;
    jawOpen = 0.34 + 0.12 * Math.sin(time * 7.5);
    thunderScale = lerp(1.30, 1.08, settle) + Math.sin(time * 6.0) * 0.06;
    thunderY = 1.08 + Math.sin(time * 3.2) * 0.06;
  } else {
    const d = smoothstep(0, 1, ph.dissolve);
    coilRadius = lerp(0.66, 0.26, d);
    yMin = lerp(0.90, 1.24, d);
    ySpan = lerp(2.34, 2.08, d);
    helixPhase = -0.85 + TAU * 0.92 + 2.4 + d * 3.4 + time * 1.2;
    lungeZ = lerp(0.78, 0.0, d);
    segScaleMaster = clamp(lerp(1.0, 0.22, d), 0.20, 1.0);
    headPitch = lerp(0.06, -0.32, d);
    jawOpen = lerp(0.30, 0.04, d);
    thunderScale = lerp(1.08, 1.54, d);
    thunderY = lerp(1.08, 1.68, d);
  }

  const segs = slot.partLists.tnWyrmSegs;
  if (segs && segs.length > 0) {
    tnPoseTempestWyrmHelix(
      segs,
      coilRadius,
      yMin,
      ySpan,
      helixPhase,
      lungeZ,
      segScaleMaster,
      time,
    );
  }

  // Draconic Helm, Roaring Mandible, & 4 Undulating Storm-Whiskers
  const head = slot.parts.tnWyrmHead;
  if (head) {
    head.rotation.set(
      headPitch,
      Math.sin(time * 3.8) * 0.14,
      Math.cos(time * 3.1) * 0.10,
    );
  }
  const jaw = slot.parts.tnWyrmJaw;
  if (jaw) {
    jaw.rotation.x = jawOpen;
  }
  const whiskers = slot.partLists.tnWyrmWhiskers;
  if (whiskers) {
    const whip = ph.stage === 'strike' ? 0.34 * ph.strike : 0;
    for (let w = 0; w < whiskers.length; w++) {
      const ws = TN_WHISKER_SPECS[w];
      const pivot = whiskers[w];
      const waveA = Math.sin(time * 7.2 + ws.phase);
      const waveB = Math.cos(time * 5.6 + ws.phase * 1.3);
      pivot.rotation.set(
        waveA * 0.24 - whip * 0.35,
        ws.side * (0.14 * waveB + whip * 0.42),
        ws.side * (0.18 * waveA),
      );
    }
  }

  // 3. Helical Cobalt-Gold Plasma Wake
  const plasma = slot.partLists.tnWyrmPlasma;
  if (plasma) {
    const radScale = clamp(coilRadius / 1.02, 0.34, 1.35);
    const yScale = clamp(0.72 + 0.32 * ph.manifestScale, 0.72, 1.12);
    for (let p = 0; p < plasma.length; p++) {
      const rib = plasma[p];
      rib.rotation.y = (p === 0 ? 1 : -0.82) * (time * 3.1 + ph.strikeDrive * 2.4);
      rib.scale.set(radScale, yScale, radScale);
      rib.position.y = 0.08 * ph.dissolve;
    }
  }

  // 4. Thunderclap Expansion Ring
  const thunderRing = slot.parts.tnThunderRing;
  if (thunderRing) {
    thunderRing.position.set(0, thunderY, lungeZ * 0.22);
    thunderRing.scale.set(thunderScale, 1.0 + 0.35 * ph.surge, thunderScale);
    thunderRing.rotation.y = -time * 2.4;
  }

  // 5. 8 Crackling Arc Wisps
  const wisps = slot.partLists.tnWyrmWisps;
  if (wisps) {
    const spread = 1.0 + 0.55 * ph.dissolve + 0.22 * ph.surge;
    for (let w = 0; w < wisps.length; w++) {
      const ws = TN_WYRM_WISP_SPECS[w];
      const wisp = wisps[w];
      const a = ws.baseAngle + time * ws.speed + ph.strikeDrive * 1.2;
      const r = ws.radius * spread * lerp(0.55, 1.0, ph.riftScale);
      const y = Math.max(0.45, ws.baseY + Math.sin(time * 4.5 + ws.phase) * ws.bobAmp + ph.dissolve * 0.55);
      wisp.position.set(Math.cos(a) * r, y, Math.sin(a) * r);
      wisp.rotation.set(time * 2.6 + ws.phase, -a, time * 1.9);
      const s = clamp(ph.visibility * (0.75 + 0.40 * ph.surge), 0.12, 1.30);
      wisp.scale.setScalar(s);
    }
  }
}

// ----------------------------------------------------------------------------
// Archetype 4: Nightlord Astral Hand (`nightlord_astral_hand`)
// ----------------------------------------------------------------------------

function buildNightlordHandSlot(ctx: CelestialSummonBuildCtx): void {
  const { riftLayer, bodyLayer, wakeLayer, trackGeo, parts, partLists } = ctx;
  const { shadedMat, primaryMat, secondaryMat, darkCoreMat, auraMat } = ctx;

  // 1A. Grounded Scorched Obsidian Eclipse Floor Sigil (strictly y = 0.016..0.030)
  const floorSigil = tnMakeGroup('tn_hand_floor_sigil');
  parts.tnHandFloorSigil = floorSigil;

  const floorCoreGeo = trackGeo(tnBuildFacetedDiscGeo(1.58, 12, 'xz', 0.017, 0.004));
  floorSigil.add(tnMakeMesh(floorCoreGeo, darkCoreMat, 'tn_hand_floor_core'));

  const floorObsGeo = trackGeo(buildSummonRingGeo(1.60, 2.35, 0.006, 12, {
    yBase: 0.018,
    scallopFreq: 6,
    scallopAmp: 0.045,
    shade: { baseHex: 0x1c1228, rimHex: 0x9250e0, metallicSpec: 0.36, aoStrength: 0.28 },
  }));
  floorSigil.add(tnMakeMesh(floorObsGeo, shadedMat, 'tn_hand_floor_obsidian_ring'));

  const floorGoldGeo = trackGeo(buildSummonRingGeo(1.24, 1.48, 0.004, 12, {
    yBase: 0.020,
  }));
  floorSigil.add(tnMakeMesh(floorGoldGeo, secondaryMat, 'tn_hand_floor_gold_rune'));

  const floorAmethystGeo = trackGeo(buildSummonRingGeo(0.82, 1.02, 0.004, 12, {
    yBase: 0.021,
  }));
  floorSigil.add(tnMakeMesh(floorAmethystGeo, primaryMat, 'tn_hand_floor_amethyst_ring'));

  for (let aIdx = 0; aIdx < 6; aIdx++) {
    const arcGeo = trackGeo(buildSummonRingGeo(1.82, 1.98, 0.004, 5, {
      yBase: 0.021,
      arcStart: (aIdx / 6) * TAU + 0.10,
      arcSpan: TAU / 9,
    }));
    floorSigil.add(tnMakeMesh(arcGeo, secondaryMat, `tn_hand_floor_gold_arc_${aIdx}`));
  }
  riftLayer.add(floorSigil);

  // 1B. Vertical/Tilted Fractured Dark-Sun Eclipse Rift Portal (lowest rim strictly >= 0.24m!)
  // Positioned at (0, 2.18, -1.25) with slight dramatic tilt so outer r = 1.80 clears ground cleanly.
  const eclipseRift = tnMakeGroup('tn_hand_eclipse_rift');
  eclipseRift.position.set(0, 2.18, -1.25);
  eclipseRift.rotation.x = -0.18;
  parts.tnEclipseRift = eclipseRift;

  const portalDiscGeo = trackGeo(tnBuildFacetedDiscGeo(1.20, 12, 'xy', 0, 0.04));
  eclipseRift.add(tnMakeMesh(portalDiscGeo, darkCoreMat, 'tn_hand_eclipse_portal_disc'));

  // 6 razor-slim fractured amethyst inner eclipse corona arcs (r = 1.20..1.29) framing the dark chasm
  const innerCoronaGroup = tnMakeGroup('tn_hand_eclipse_inner_corona');
  parts.tnEclipseInnerCorona = innerCoronaGroup;
  for (let c = 0; c < 6; c++) {
    const segGeo = trackGeo(buildSummonRingGeo(1.20, 1.29, 0.016, 6, {
      plane: 'xy',
      arcStart: (c / 6) * TAU + 0.14,
      arcSpan: (TAU / 6) - 0.28,
      scallopFreq: 12,
      scallopAmp: 0.032,
    }));
    innerCoronaGroup.add(tnMakeMesh(segGeo, primaryMat, `tn_hand_eclipse_corona_${c}`));
  }
  eclipseRift.add(innerCoronaGroup);

  // 6 delicate offset eclipse-gold outer crescent flare arcs (r = 1.34..1.41)
  const outerFlareGroup = tnMakeGroup('tn_hand_eclipse_outer_flares');
  parts.tnEclipseOuterFlares = outerFlareGroup;
  for (let f = 0; f < 6; f++) {
    const segGeo = trackGeo(buildSummonRingGeo(1.34, 1.41, 0.013, 6, {
      plane: 'xy',
      arcStart: ((f + 0.5) / 6) * TAU + 0.20,
      arcSpan: (TAU / 6) - 0.40,
      scallopFreq: 6,
      scallopAmp: 0.028,
    }));
    outerFlareGroup.add(tnMakeMesh(segGeo, secondaryMat, `tn_hand_eclipse_flare_${f}`));
  }
  eclipseRift.add(outerFlareGroup);

  // 8 floating fractured obsidian rift shards orbiting the portal perimeter
  const riftShards: THREE.Object3D[] = [];
  partLists.tnRiftShards = riftShards;
  const riftShardGeo = trackGeo(tnBuildFacetedShardGeo(0.32, 0.09, 0.065, 0x1c1228, 0x9250e0));
  const riftShardRimGeo = trackGeo(tnBuildFacetedShardGeo(0.24, 0.036, 0.032, 0x9250e0, 0xd8a0ff, false));
  for (let s = 0; s < TN_RIFT_SHARD_COUNT; s++) {
    const sp = TN_RIFT_SHARD_SPECS[s];
    const sGroup = tnMakeGroup(`tn_hand_rift_shard_${s}`);
    sGroup.add(tnMakeMesh(riftShardGeo, shadedMat, `tn_hand_rift_shard_${s}_obs`));
    const rimMesh = tnMakeMesh(
      riftShardRimGeo,
      s % 2 === 0 ? primaryMat : secondaryMat,
      `tn_hand_rift_shard_${s}_edge`,
    );
    rimMesh.position.set(0, 0.03, 0.03);
    sGroup.add(rimMesh);
    sGroup.position.set(Math.cos(sp.angle) * sp.radius, Math.sin(sp.angle) * sp.radius, sp.zOff);
    sGroup.rotation.z = sp.angle - Math.PI * 0.5;
    sGroup.scale.setScalar(sp.scale);
    eclipseRift.add(sGroup);
    riftShards.push(sGroup);
  }
  riftLayer.add(eclipseRift);

  // 2. Body Layer: Colossal Gauntleted Obsidian-Gold Forearm, Wrist, Palm & 5 Articulated Fingers
  const forearm = tnMakeGroup('tn_hand_forearm');
  forearm.position.set(0, 2.18, -1.10);
  forearm.rotation.order = 'YXZ';
  parts.tnForearm = forearm;
  bodyLayer.add(forearm);

  // Sculpted 8-sided tapered obsidian vambrace forearm (z = 0.0..1.52)
  const vambraceRings: LoftRing[] = [
    { y: -0.10, rx: 0.35, rz: 0.33, backCrest: 0.08 },
    { y: 0.18, rx: 0.42, rz: 0.38, backCrest: 0.14, frontCrest: 0.06, sideFlare: 0.14 },
    { y: 0.52, rx: 0.40, rz: 0.36, backCrest: 0.16, frontCrest: 0.06, sideFlare: 0.14 },
    { y: 0.88, rx: 0.35, rz: 0.31, backCrest: 0.12, sideFlare: 0.10 },
    { y: 1.22, rx: 0.30, rz: 0.25, backCrest: 0.08, sideFlare: 0.08 },
    { y: 1.44, rx: 0.27, rz: 0.21, backCrest: 0.06 },
    { y: 1.54, rx: 0.24, rz: 0.18 },
  ];
  const vambraceGeo = trackGeo(buildSummonLoftGeo(vambraceRings, 8, 0x1a1126, 0x8c50d8, {
    alignZ: true,
    aoStrength: 0.26,
    metallicSpec: 0.42,
  }));
  forearm.add(tnMakeMesh(vambraceGeo, shadedMat, 'tn_hand_forearm_vambrace'));

  // Dark-obsidian inner core extending back into the eclipse portal
  const armCoreGeo = trackGeo(buildSummonLoftGeo([
    { y: -0.36, rx: 0.28, rz: 0.26 },
    { y: 0.55, rx: 0.26, rz: 0.24 },
    { y: 1.50, rx: 0.18, rz: 0.15 },
  ], 6, 0x0e0818, 0x4c2478, { alignZ: true, bakeColor: false }));
  forearm.add(tnMakeMesh(armCoreGeo, darkCoreMat, 'tn_hand_forearm_core'));

  // 4 Gilded longitudinal rib flutes along dorsal, ventral, & lateral vambrace ridges
  const fluteAngles: readonly number[] = [0, Math.PI * 0.5, Math.PI, Math.PI * 1.5];
  for (let fl = 0; fl < 4; fl++) {
    const fa = fluteAngles[fl];
    const ca = Math.cos(fa);
    const sa = Math.sin(fa);
    const flutePts: [number, number, number][] = [
      [ca * 0.42, sa * 0.40, 0.16],
      [ca * 0.41, sa * 0.39, 0.54],
      [ca * 0.36, sa * 0.33, 0.94],
      [ca * 0.30, sa * 0.26, 1.32],
      [ca * 0.26, sa * 0.22, 1.48],
    ];
    const fluteGeo = trackGeo(buildSummonTubeGeo(flutePts, [0.028, 0.032, 0.026, 0.022, 0.012], 4));
    forearm.add(tnMakeMesh(fluteGeo, secondaryMat, `tn_hand_forearm_flute_${fl}`));
  }

  // Swept dorsal vambrace elbow-crest blade
  const elbowFinGeo = trackGeo(buildSummonPinionGeo(0.62, 0.14, 0.032, 5, {
    archY: 0.12,
    sweepZ: -0.06,
    shade: { baseHex: 0x241638, rimHex: 0xc89238, metallicSpec: 0.44 },
  }));
  const elbowFin = tnMakeMesh(elbowFinGeo, shadedMat, 'tn_hand_forearm_elbow_fin');
  elbowFin.position.set(0, 0.42, 0.34);
  elbowFin.rotation.set(0, Math.PI * 0.5, 0.34);
  forearm.add(elbowFin);

  // Spectral Fresnel forearm mantle (auraMat with cylindrical UV)
  const forearmMantleGeo = trackGeo(tnAttachCylindricalUv(
    buildSummonLoftGeo([
      { y: 0.02, rx: 0.47, rz: 0.44 },
      { y: 0.62, rx: 0.46, rz: 0.42 },
      { y: 1.48, rx: 0.33, rz: 0.27 },
    ], 8, 0x1a1026, 0x8c50d8, {
      alignZ: true,
      capTop: false,
      capBottom: false,
      bakeColor: false,
    }),
    'z',
  ));
  forearm.add(tnMakeMesh(forearmMantleGeo, auraMat, 'tn_hand_forearm_mantle'));

  // Floating Rotating Dark-Sun Cuff-Ring orbiting cleanly around forearm (XY plane)
  const cuffRing = tnMakeGroup('tn_hand_cuff_ring');
  cuffRing.position.set(0, 0, 0.76);
  parts.tnCuffRing = cuffRing;

  const cuffDarkGeo = trackGeo(buildSummonRingGeo(0.50, 0.60, 0.026, 20, { plane: 'xy' }));
  cuffRing.add(tnMakeMesh(cuffDarkGeo, darkCoreMat, 'tn_hand_cuff_obsidian'));

  const cuffAmethystGeo = trackGeo(buildSummonRingGeo(0.60, 0.67, 0.018, 20, {
    plane: 'xy',
    scallopFreq: 8,
    scallopAmp: 0.075,
  }));
  cuffRing.add(tnMakeMesh(cuffAmethystGeo, primaryMat, 'tn_hand_cuff_amethyst'));

  for (let b = 0; b < 4; b++) {
    const bracketGeo = trackGeo(buildSummonRingGeo(0.69, 0.75, 0.014, 5, {
      plane: 'xy',
      arcStart: b * Math.PI * 0.5 + 0.16,
      arcSpan: Math.PI * 0.24,
    }));
    cuffRing.add(tnMakeMesh(bracketGeo, secondaryMat, `tn_hand_cuff_gold_arc_${b}`));
  }
  forearm.add(cuffRing);

  // Articulated Wrist Pivot -> Sculpted Palm Cuirass
  const wrist = tnMakeGroup('tn_hand_wrist');
  wrist.position.set(0, 0, 1.50);
  wrist.rotation.order = 'YXZ';
  parts.tnWrist = wrist;
  forearm.add(wrist);

  const wristJointGeo = trackGeo(buildSummonLoftGeo([
    { y: -0.06, rx: 0.23, rz: 0.18 },
    { y: 0.04, rx: 0.27, rz: 0.21, backCrest: 0.05 },
    { y: 0.14, rx: 0.25, rz: 0.19 },
  ], 8, 0x221533, 0xd49c36, { alignZ: true, aoStrength: 0.24, metallicSpec: 0.44 }));
  wrist.add(tnMakeMesh(wristJointGeo, shadedMat, 'tn_hand_wrist_collar'));

  const wristGoldBandGeo = trackGeo(buildSummonRingGeo(0.24, 0.30, 0.022, 12, { plane: 'xy' }));
  const wristGoldBand = tnMakeMesh(wristGoldBandGeo, secondaryMat, 'tn_hand_wrist_gold_band');
  wristGoldBand.position.set(0, 0, 0.04);
  wrist.add(wristGoldBand);

  // Sculpted Palm Cuirass
  const palm = tnMakeGroup('tn_hand_palm');
  palm.position.set(0, 0, 0.08);
  parts.tnPalm = palm;
  wrist.add(palm);

  const palmRings: LoftRing[] = [
    { y: 0.0, rx: 0.26, rz: 0.14, backCrest: 0.04 },
    { y: 0.16, rx: 0.36, rz: 0.17, backCrest: 0.06, sideFlare: 0.08 },
    { y: 0.38, rx: 0.44, rz: 0.18, backCrest: 0.07, frontCrest: 0.02, sideFlare: 0.10 },
    { y: 0.60, rx: 0.45, rz: 0.16, backCrest: 0.06, sideFlare: 0.08 },
    { y: 0.74, rx: 0.42, rz: 0.13, backCrest: 0.04 },
    { y: 0.80, rx: 0.36, rz: 0.09 },
  ];
  const palmGeo = trackGeo(buildSummonLoftGeo(palmRings, 8, 0x1a1126, 0x8c50d8, {
    alignZ: true,
    aoStrength: 0.24,
    metallicSpec: 0.42,
  }));
  palm.add(tnMakeMesh(palmGeo, shadedMat, 'tn_hand_palm_cuirass'));

  // Dorsal gilded eclipse emblem on the back of the hand (+Y)
  const dorsalEmblem = tnMakeGroup('tn_hand_palm_dorsal_emblem');
  dorsalEmblem.position.set(0, 0.19, 0.40);
  const dorsalRingGeo = trackGeo(buildSummonRingGeo(0.10, 0.17, 0.012, 12, { plane: 'xz', yBase: 0 }));
  dorsalEmblem.add(tnMakeMesh(dorsalRingGeo, secondaryMat, 'tn_hand_palm_dorsal_ring'));
  const dorsalRayGeo = trackGeo(buildSummonPinionGeo(0.24, 0.042, 0.008, 4, { archY: 0.01, sweepZ: 0 }));
  for (let rIdx = 0; rIdx < 4; rIdx++) {
    const ray = tnMakeMesh(dorsalRayGeo, secondaryMat, `tn_hand_palm_dorsal_ray_${rIdx}`);
    ray.rotation.y = rIdx * Math.PI * 0.5;
    ray.position.y = 0.010;
    dorsalEmblem.add(ray);
  }
  palm.add(dorsalEmblem);

  // Glowing crimson-amethyst palm-core sigil on the ventral palm (-Y)
  const palmCoreGroup = tnMakeGroup('tn_hand_palm_core_sigil');
  palmCoreGroup.position.set(0, -0.175, 0.40);
  const palmCoreRingGeo = trackGeo(buildSummonRingGeo(0.08, 0.19, 0.014, 12, { plane: 'xz', yBase: -0.012 }));
  palmCoreGroup.add(tnMakeMesh(palmCoreRingGeo, primaryMat, 'tn_hand_palm_core_ring'));
  const palmPupilGeo = trackGeo(tnBuildFacetedDiscGeo(0.085, 8, 'xz', -0.014, 0.006));
  palmCoreGroup.add(tnMakeMesh(palmPupilGeo, darkCoreMat, 'tn_hand_palm_core_pupil'));
  palm.add(palmCoreGroup);

  // Spectral Fresnel palm mantle
  const palmMantleGeo = trackGeo(tnAttachCylindricalUv(
    buildSummonLoftGeo([
      { y: 0.02, rx: 0.31, rz: 0.18 },
      { y: 0.40, rx: 0.50, rz: 0.23 },
      { y: 0.78, rx: 0.44, rz: 0.16 },
    ], 8, 0x1a1026, 0x9050dc, {
      alignZ: true,
      capTop: false,
      capBottom: false,
      bakeColor: false,
    }),
    'z',
  ));
  palm.add(tnMakeMesh(palmMantleGeo, auraMat, 'tn_hand_palm_mantle'));

  // 5 Individually Articulated Multi-Phalanx Armored Fingers (base -> mid -> tip)
  const fingerBases: THREE.Object3D[] = [];
  const fingerMids: THREE.Object3D[] = [];
  const fingerTips: THREE.Object3D[] = [];
  partLists.tnFingerBases = fingerBases;
  partLists.tnFingerMids = fingerMids;
  partLists.tnFingerTips = fingerTips;

  for (let f = 0; f < TN_FINGER_SPECS.length; f++) {
    const fs = TN_FINGER_SPECS[f];
    const basePivot = tnMakeGroup(`tn_hand_finger_${f}_${fs.label}_base`);
    basePivot.position.set(fs.x, fs.y, fs.z);
    basePivot.rotation.order = 'YXZ';
    basePivot.rotation.set(0, fs.restYaw, fs.restRoll);

    // Gilded knuckle crest atop base joint
    const knBaseGeo = trackGeo(buildSummonLoftGeo([
      { y: -0.05, rx: fs.radBase * 0.96, rz: fs.radBase * 0.92, backCrest: fs.radBase * 0.55 },
      { y: 0.02, rx: fs.radBase * 1.18, rz: fs.radBase * 1.10, backCrest: fs.radBase * 0.85 },
      { y: 0.09, rx: fs.radBase * 0.92, rz: fs.radBase * 0.86, backCrest: fs.radBase * 0.45 },
    ], 6, 0xc89228, 0xf4c458, { alignZ: true, bakeColor: false }));
    basePivot.add(tnMakeMesh(knBaseGeo, secondaryMat, `tn_hand_finger_${f}_knuckle_gold`));

    // Proximal phalanx faceted obsidian armor plate
    const basePlateGeo = trackGeo(buildSummonLoftGeo([
      { y: 0.0, rx: fs.radBase * 0.94, rz: fs.radBase * 0.86, backCrest: fs.radBase * 0.24 },
      { y: fs.lenBase * 0.35, rx: fs.radBase * 1.02, rz: fs.radBase * 0.92, backCrest: fs.radBase * 0.34, sideFlare: 0.10 },
      { y: fs.lenBase * 0.72, rx: fs.radBase * 0.92, rz: fs.radBase * 0.84, backCrest: fs.radBase * 0.28 },
      { y: fs.lenBase * 1.02, rx: fs.radMid * 0.96, rz: fs.radMid * 0.88, backCrest: fs.radMid * 0.20 },
    ], 6, 0x1c1229, 0x9052dc, { alignZ: true, aoStrength: 0.26, metallicSpec: 0.42 }));
    basePivot.add(tnMakeMesh(basePlateGeo, shadedMat, `tn_hand_finger_${f}_base_plate`));

    // Middle phalanx pivot (child of base)
    const midPivot = tnMakeGroup(`tn_hand_finger_${f}_${fs.label}_mid`);
    midPivot.position.set(0, 0, fs.lenBase);
    midPivot.rotation.order = 'YXZ';

    const knMidGeo = trackGeo(buildSummonLoftGeo([
      { y: -0.04, rx: fs.radMid * 0.96, rz: fs.radMid * 0.88, backCrest: fs.radMid * 0.48 },
      { y: 0.015, rx: fs.radMid * 1.16, rz: fs.radMid * 1.06, backCrest: fs.radMid * 0.72 },
      { y: 0.07, rx: fs.radMid * 0.90, rz: fs.radMid * 0.82, backCrest: fs.radMid * 0.36 },
    ], 6, 0xc89228, 0xf4c458, { alignZ: true, bakeColor: false }));
    midPivot.add(tnMakeMesh(knMidGeo, secondaryMat, `tn_hand_finger_${f}_mid_knuckle_gold`));

    const midPlateGeo = trackGeo(buildSummonLoftGeo([
      { y: 0.0, rx: fs.radMid * 0.94, rz: fs.radMid * 0.84, backCrest: fs.radMid * 0.24 },
      { y: fs.lenMid * 0.45, rx: fs.radMid * 0.98, rz: fs.radMid * 0.88, backCrest: fs.radMid * 0.32, sideFlare: 0.08 },
      { y: fs.lenMid * 1.02, rx: fs.radTip * 0.96, rz: fs.radTip * 0.86, backCrest: fs.radTip * 0.22 },
    ], 6, 0x1c1229, 0x9052dc, { alignZ: true, aoStrength: 0.26, metallicSpec: 0.42 }));
    midPivot.add(tnMakeMesh(midPlateGeo, shadedMat, `tn_hand_finger_${f}_mid_plate`));

    // Distal claw pivot (child of mid)
    const tipPivot = tnMakeGroup(`tn_hand_finger_${f}_${fs.label}_tip`);
    tipPivot.position.set(0, 0, fs.lenMid);
    tipPivot.rotation.order = 'YXZ';

    const knTipGeo = trackGeo(buildSummonLoftGeo([
      { y: -0.03, rx: fs.radTip * 0.96, rz: fs.radTip * 0.88, backCrest: fs.radTip * 0.42 },
      { y: 0.015, rx: fs.radTip * 1.14, rz: fs.radTip * 1.04, backCrest: fs.radTip * 0.62 },
      { y: 0.055, rx: fs.radTip * 0.88, rz: fs.radTip * 0.80, backCrest: fs.radTip * 0.30 },
    ], 6, 0xc89228, 0xf4c458, { alignZ: true, bakeColor: false }));
    tipPivot.add(tnMakeMesh(knTipGeo, secondaryMat, `tn_hand_finger_${f}_tip_knuckle_gold`));

    // Curved razor-pointed armored talon
    const clawPts: [number, number, number][] = [
      [0, 0.0, 0.0],
      [0, 0.012, fs.lenTip * 0.25],
      [0, -0.010, fs.lenTip * 0.52],
      [0, -fs.lenTip * 0.11, fs.lenTip * 0.78],
      [0, -fs.lenTip * 0.24, fs.lenTip * 0.98],
      [0, -fs.lenTip * 0.34, fs.lenTip * 1.12],
    ];
    const clawGeo = trackGeo(buildSummonTubeGeo(
      clawPts,
      [fs.radTip * 0.96, fs.radTip * 0.88, fs.radTip * 0.70, fs.radTip * 0.44, fs.radTip * 0.20, 0.008],
      5,
      { shade: { baseHex: 0x201430, rimHex: 0xa05ce8, metallicSpec: 0.48 } },
    ));
    tipPivot.add(tnMakeMesh(clawGeo, shadedMat, `tn_hand_finger_${f}_claw_armor`));

    // Glowing crimson-amethyst razor edge running along the inner talon arc
    const edgePts: [number, number, number][] = [
      [0, -fs.radTip * 0.62, fs.lenTip * 0.14],
      [0, -fs.radTip * 0.64, fs.lenTip * 0.46],
      [0, -fs.lenTip * 0.16, fs.lenTip * 0.76],
      [0, -fs.lenTip * 0.29, fs.lenTip * 0.98],
      [0, -fs.lenTip * 0.37, fs.lenTip * 1.15],
    ];
    const edgeGeo = trackGeo(buildSummonTubeGeo(
      edgePts,
      [0.016, 0.020, 0.018, 0.012, 0.005],
      4,
    ));
    tipPivot.add(tnMakeMesh(edgeGeo, primaryMat, `tn_hand_finger_${f}_claw_edge`));

    midPivot.add(tipPivot);
    basePivot.add(midPivot);
    palm.add(basePivot);

    fingerBases.push(basePivot);
    fingerMids.push(midPivot);
    fingerTips.push(tipPivot);
  }

  // 3. Wake Layer: 2 Spiraling Abyssal Eclipse Veil Ribbons (framing behind the gauntlet cuff) + 8 Orbiting Obsidian Shards
  const handVeils: THREE.Object3D[] = [];
  partLists.tnHandVeils = handVeils;
  for (let v = 0; v < 2; v++) {
    const vGroup = tnMakeGroup(`tn_hand_veil_${v}`);
    vGroup.position.set(0, 2.22, -0.78);
    const vPts: [number, number, number][] = [];
    const filPts: [number, number, number][] = [];
    const vRads: number[] = [];
    const fRads: number[] = [];
    const steps = 22;
    const baseAng = v * Math.PI;
    for (let k = 0; k <= steps; k++) {
      const f = k / steps;
      const a = baseAng + f * TAU * 1.15;
      const rad = lerp(1.36, 0.96, f);
      const vz = lerp(-0.56, 0.72, f);
      const vx = Math.cos(a) * rad;
      const vy = Math.sin(a) * rad * 0.82;
      vPts.push([vx, vy, vz]);
      filPts.push([Math.cos(a + 0.12) * (rad + 0.04), Math.sin(a + 0.12) * rad * 0.82, vz]);
      const env = Math.sin(f * Math.PI);
      vRads.push(0.012 + 0.042 * env);
      fRads.push(0.006 + 0.015 * env);
    }
    const veilGeo = trackGeo(buildSummonTubeGeo(vPts, vRads, 5, { aspect: 1.7 }));
    vGroup.add(tnMakeMesh(veilGeo, auraMat, `tn_hand_veil_${v}_ribbon`));

    const filGeo = trackGeo(buildSummonTubeGeo(filPts, fRads, 4));
    vGroup.add(tnMakeMesh(filGeo, v === 0 ? primaryMat : secondaryMat, `tn_hand_veil_${v}_filament`));

    wakeLayer.add(vGroup);
    handVeils.push(vGroup);
  }

  const handShards: THREE.Object3D[] = [];
  partLists.tnHandShards = handShards;
  const handShardGeo = trackGeo(tnBuildFacetedShardGeo(0.30, 0.082, 0.060, 0x1c1228, 0x9250e0));
  const handShardCoreGeo = trackGeo(tnBuildFacetedShardGeo(0.22, 0.032, 0.028, 0xd8a0ff, 0xf8c860, false));
  for (let s = 0; s < TN_HAND_SHARD_COUNT; s++) {
    const sp = TN_HAND_SHARD_SPECS[s];
    const sGroup = tnMakeGroup(`tn_hand_shard_${s}`);
    sGroup.add(tnMakeMesh(handShardGeo, shadedMat, `tn_hand_shard_${s}_obs`));
    const core = tnMakeMesh(
      handShardCoreGeo,
      s % 2 === 0 ? primaryMat : secondaryMat,
      `tn_hand_shard_${s}_accent`,
    );
    core.position.set(0, 0.02, 0.02);
    sGroup.add(core);
    sGroup.position.set(
      Math.cos(sp.angle) * sp.radius,
      Math.max(0.85, 2.15 + Math.sin(sp.angle) * sp.radius * 0.65),
      sp.zOff,
    );
    sGroup.scale.setScalar(sp.scale);
    wakeLayer.add(sGroup);
    handShards.push(sGroup);
  }

  // Initial menacing sovereign poise for static inspection (keeps minY >= 0.30m)
  forearm.rotation.set(-0.14, 0, 0);
  wrist.rotation.set(-0.16, 0, 0);
  for (let f = 0; f < TN_FINGER_SPECS.length; f++) {
    const fs = TN_FINGER_SPECS[f];
    fingerBases[f].rotation.set(0.32, fs.restYaw, fs.restRoll);
    fingerMids[f].rotation.set(0.46, 0, 0);
    fingerTips[f].rotation.set(0.38, 0, 0);
  }
}

function animateNightlordHand(
  slot: CelestialSummonSlot,
  ph: CelestialSummonPhaseState,
  t: number,
): void {
  const time = t + slot.phaseOffset;
  const vis = ph.visibility;

  // Material opacity & strictly clamped HDR <= 1.68
  slot.shadedMat.opacity = clamp(vis, 0, 1);
  slot.darkCoreMat.opacity = clamp(vis * 0.96, 0, 0.96);
  slot.primaryMat.opacity = clamp(vis * (0.78 + 0.18 * ph.surge), 0, 0.96);
  slot.secondaryMat.opacity = clamp(vis * (0.74 + 0.18 * ph.surge), 0, 0.92);

  const pBoost = 0.88 + 0.14 * ph.surge;
  const sBoost = 0.86 + 0.14 * ph.surge;
  setSummonHDR(
    slot.primaryMat.color,
    slot.primaryRgb[0] * pBoost,
    slot.primaryRgb[1] * pBoost,
    slot.primaryRgb[2] * pBoost,
    1.68,
  );
  setSummonHDR(
    slot.secondaryMat.color,
    slot.secondaryRgb[0] * sBoost,
    slot.secondaryRgb[1] * sBoost,
    slot.secondaryRgb[2] * sBoost,
    1.66,
  );

  // 1A. Grounded Floor Sigil (NEVER scale y < 1.0!)
  const floorSigil = slot.parts.tnHandFloorSigil;
  if (floorSigil) {
    floorSigil.scale.set(ph.riftScale, 1.0, ph.riftScale);
    floorSigil.rotation.y = -time * 0.42;
  }

  // 1B. Vertical/Tilted Dark-Sun Eclipse Rift Portal (lowest rim strictly >= 0.24m!)
  const eclipseRift = slot.parts.tnEclipseRift;
  const portalScale = clamp(ph.riftScale * 0.94, 0.08, 1.04);
  if (eclipseRift) {
    eclipseRift.position.set(0, 2.22, -1.25);
    eclipseRift.scale.setScalar(portalScale);
  }
  const innerCorona = slot.parts.tnEclipseInnerCorona;
  if (innerCorona) {
    innerCorona.rotation.z = time * 0.72 + ph.strikeDrive * 0.85;
  }
  const outerFlares = slot.parts.tnEclipseOuterFlares;
  if (outerFlares) {
    outerFlares.rotation.z = -time * 0.54 - ph.strikeDrive * 0.65;
  }
  const riftShards = slot.partLists.tnRiftShards;
  if (riftShards) {
    for (let s = 0; s < riftShards.length; s++) {
      const sp = TN_RIFT_SHARD_SPECS[s];
      const shard = riftShards[s];
      const a = sp.angle + time * sp.speed;
      const r = sp.radius + Math.sin(time * 2.8 + sp.phase) * 0.04;
      shard.position.set(Math.cos(a) * r, Math.sin(a) * r, sp.zOff + Math.cos(time * 3.1 + sp.phase) * 0.05);
      shard.rotation.set(Math.sin(time * 2.2 + sp.phase) * 0.25, 0.22 * Math.cos(a), a - Math.PI * 0.5);
    }
  }

  // 2. 4-Stage Articulated Forearm, Wrist, Palm & 5-Finger Sovereign Grasp Choreography
  let armZ: number;
  let armY: number;
  let armPitch: number;
  let armRoll: number;
  let armScale: number;
  let wristPitch: number;
  let wristRoll: number;
  let graspFactor: number; // -1.0 = wide hyper-extended splay, +1.15 = crushing talon grasp overshoot
  let spreadFactor: number; // >0 = splayed wide, <0 = pulled tightly inward

  if (ph.stage === 'anticipation') {
    const a = smoothstep(0, 1, ph.anticipation);
    armZ = lerp(-1.42, -1.02, a);
    armY = lerp(2.26, 2.74, a);
    armPitch = lerp(-0.18, -0.44, a);
    armRoll = lerp(0.0, -0.14, a);
    armScale = clamp(ph.manifestScale, 0.22, 0.98);
    wristPitch = lerp(-0.10, -0.46, a);
    wristRoll = lerp(0.0, -0.12, a);
    graspFactor = lerp(-0.20, -1.00, a);
    spreadFactor = lerp(0.25, 1.00, a);
  } else if (ph.stage === 'strike') {
    const s = ph.strike;
    const bell = Math.sin(s * Math.PI);
    const snap = ph.strikeDrive;
    armZ = lerp(-1.02, -0.16, clamp(snap, 0, 1.15));
    armY = lerp(2.74, 2.38, clamp(snap, 0, 1.05)) - 0.04 * bell;
    armPitch = lerp(-0.44, 0.14, clamp(snap, 0, 1.10));
    armRoll = lerp(-0.14, 0.16, clamp(snap, 0, 1.10));
    armScale = clamp(ph.manifestScale, 0.95, 1.12);
    wristPitch = lerp(-0.46, 0.14, clamp(snap, 0, 1.12));
    wristRoll = lerp(-0.12, 0.18, clamp(snap, 0, 1.10));
    graspFactor = lerp(-1.00, 1.08, clamp(snap, 0, 1.12));
    spreadFactor = lerp(1.00, -0.35, clamp(snap, 0, 1.10));
  } else if (ph.stage === 'hold') {
    const h = ph.hold;
    const settle = smoothstep(0, 0.22, h);
    const breath = Math.sin(time * 3.2);
    armZ = lerp(-0.16, -0.24, settle) + breath * 0.05;
    armY = lerp(2.38, 2.42, settle) + Math.cos(time * 2.4) * 0.06;
    armPitch = lerp(0.14, 0.10, settle) + breath * 0.04;
    armRoll = lerp(0.16, 0.08, settle) + Math.sin(time * 2.0) * 0.06;
    armScale = ph.manifestScale;
    wristPitch = lerp(0.14, 0.08, settle) + Math.sin(time * 3.8) * 0.05;
    wristRoll = lerp(0.18, 0.08, settle) + Math.cos(time * 2.6) * 0.05;
    graspFactor = lerp(1.06, 0.94, settle) + 0.08 * Math.sin(time * 5.0);
    spreadFactor = lerp(-0.35, -0.24, settle);
  } else {
    const d = smoothstep(0, 1, ph.dissolve);
    armZ = lerp(-0.24, -1.36, d);
    armY = lerp(2.42, 2.26, d);
    armPitch = lerp(0.10, -0.18, d);
    armRoll = lerp(0.08, 0.0, d);
    armScale = clamp(lerp(1.0, 0.24, d), 0.22, 1.0);
    wristPitch = lerp(0.08, -0.16, d);
    wristRoll = lerp(0.08, 0.0, d);
    graspFactor = lerp(0.94, 0.18, d);
    spreadFactor = lerp(-0.24, 0.28, d);
  }

  const forearm = slot.parts.tnForearm;
  if (forearm) {
    forearm.position.set(0, armY, armZ);
    forearm.rotation.set(armPitch, Math.sin(time * 1.8) * 0.05, armRoll);
    forearm.scale.setScalar(armScale);
  }

  const cuffRing = slot.parts.tnCuffRing;
  if (cuffRing) {
    cuffRing.rotation.z = time * 2.8 + ph.strikeDrive * 2.4;
    cuffRing.rotation.x = Math.sin(time * 2.2) * 0.14;
    const cs = 0.96 + 0.16 * ph.surge;
    cuffRing.scale.setScalar(cs);
  }

  const wrist = slot.parts.tnWrist;
  if (wrist) {
    wrist.rotation.set(wristPitch, Math.sin(time * 2.6) * 0.04, wristRoll);
  }

  // Individually articulate all 5 multi-phalanx armored fingers (base -> mid -> tip)
  const bases = slot.partLists.tnFingerBases;
  const mids = slot.partLists.tnFingerMids;
  const tips = slot.partLists.tnFingerTips;
  if (bases && mids && tips) {
    for (let f = 0; f < TN_FINGER_SPECS.length; f++) {
      const fs = TN_FINGER_SPECS[f];
      // Subtle cascading sovereign grasp delay across pinky -> index -> thumb
      const cascadeShift = ph.stage === 'strike' ? -fs.curlDelay * (1 - ph.strike) * 1.6 : 0;
      const gf = clamp(graspFactor + cascadeShift, -1.05, 1.18);
      const micro = Math.sin(time * 4.4 + f * 0.85) * 0.04;

      if (fs.isThumb) {
        // Thumb abducts wide during splay (gf < 0) and opposes powerfully across palm on grasp (gf > 0)
        const baseCurl = gf < 0 ? lerp(0.0, -0.32, -gf) : lerp(0.0, 0.72, gf);
        const midCurl = gf < 0 ? lerp(0.0, -0.22, -gf) : lerp(0.0, 0.88, gf);
        const tipCurl = gf < 0 ? lerp(0.0, -0.14, -gf) : lerp(0.0, 0.76, gf);
        const thumbYaw = fs.restYaw + spreadFactor * fs.splayYawMul + (gf > 0 ? 0.42 * gf : 0);
        const thumbRoll = fs.restRoll + (gf < 0 ? 0.18 * (-gf) : 0.24 * gf);
        bases[f].rotation.set(baseCurl + micro, thumbYaw, thumbRoll);
        mids[f].rotation.set(midCurl + micro, 0, 0);
        tips[f].rotation.set(tipCurl, 0, 0);
      } else {
        const baseCurl = gf < 0 ? lerp(0.0, -0.40, -gf) : lerp(0.0, 0.90, gf);
        const midCurl = gf < 0 ? lerp(0.0, -0.26, -gf) : lerp(0.0, 1.06, gf);
        const tipCurl = gf < 0 ? lerp(0.0, -0.16, -gf) : lerp(0.0, 0.84, gf);
        const yaw = fs.restYaw + spreadFactor * fs.splayYawMul;
        bases[f].rotation.set(baseCurl + micro, yaw, fs.restRoll);
        mids[f].rotation.set(midCurl + micro * 1.2, 0, 0);
        tips[f].rotation.set(tipCurl + micro, 0, 0);
      }
    }
  }

  // 3. Wake Layer: Spiraling Abyssal Eclipse Veil Ribbons & 8 Orbiting Shards
  const handVeils = slot.partLists.tnHandVeils;
  if (handVeils) {
    const vScale = clamp(0.45 + 0.60 * ph.manifestScale, 0.35, 1.15);
    for (let v = 0; v < handVeils.length; v++) {
      const veil = handVeils[v];
      veil.position.set(0, 2.22, armZ + 0.78);
      veil.rotation.z = (v === 0 ? 1 : -0.85) * (time * 2.1 + ph.strikeDrive * 1.6);
      veil.scale.set(vScale, vScale, clamp(armScale, 0.35, 1.15));
    }
  }

  const handShards = slot.partLists.tnHandShards;
  if (handShards) {
    const orbitExp = 1.0 + 0.36 * ph.dissolve + 0.14 * ph.surge;
    for (let s = 0; s < handShards.length; s++) {
      const sp = TN_HAND_SHARD_SPECS[s];
      const shard = handShards[s];
      const a = sp.angle + time * sp.speed + ph.strikeDrive * 1.1;
      const r = sp.radius * orbitExp * lerp(0.55, 1.0, ph.riftScale);
      const sy = Math.max(0.68, armY + Math.sin(a) * r * 0.62);
      const sz = armZ + 0.95 + sp.zOff * armScale;
      shard.position.set(Math.cos(a) * r, sy, sz);
      shard.rotation.set(time * 2.2 + sp.phase, a, time * 1.7 + sp.phase);
      shard.scale.setScalar(clamp(sp.scale * ph.visibility * (0.82 + 0.28 * ph.surge), 0.14, 1.25));
    }
  }
}

// ============================================================================
// 5. Standalone Rig Factory & Pooled Zero-Allocation CelestialSummonVfxView (8 Slots)
// ============================================================================

function buildRigInternal(kind: CelestialSummonKind, suffix: string): CelestialSummonRig {
  const spec = SPEC_BY_KIND.get(kind)!;
  const ownedGeos: THREE.BufferGeometry[] = [];
  const ownedMats: THREE.Material[] = [];
  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    ownedGeos.push(g);
    return g;
  };

  const root = new THREE.Group();
  root.name = `celestial_summon_${kind}_${suffix}`;

  // Explicit 'YXZ' rotation order guarantees 0.00 deg aim drift!
  const summonPivot = new THREE.Group();
  summonPivot.name = `${kind}_summon_pivot_${suffix}`;
  summonPivot.rotation.order = 'YXZ';

  const riftLayer = new THREE.Group();
  riftLayer.name = `${kind}_rift_layer_${suffix}`;
  const bodyLayer = new THREE.Group();
  bodyLayer.name = `${kind}_body_layer_${suffix}`;
  const wakeLayer = new THREE.Group();
  wakeLayer.name = `${kind}_wake_layer_${suffix}`;
  summonPivot.add(riftLayer, bodyLayer, wakeLayer);
  root.add(summonPivot);

  // Strictly THREE.NormalBlending on EVERY single material!
  const shadedMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    vertexColors: true,
    transparent: true,
    opacity: 1,
    side: THREE.DoubleSide,
    blending: THREE.NormalBlending,
  });
  const primaryMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(),
    transparent: true,
    opacity: 0.90,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.NormalBlending,
    toneMapped: false,
  });
  setSummonHDR(primaryMat.color, spec.primaryHdr[0], spec.primaryHdr[1], spec.primaryHdr[2]);

  const secondaryMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(),
    transparent: true,
    opacity: 0.86,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.NormalBlending,
    toneMapped: false,
  });
  setSummonHDR(secondaryMat.color, spec.secondaryHdr[0], spec.secondaryHdr[1], spec.secondaryHdr[2]);

  const darkCoreMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(spec.darkCoreRgb[0], spec.darkCoreRgb[1], spec.darkCoreRgb[2]),
    transparent: true,
    opacity: 0.96,
    side: THREE.DoubleSide,
    blending: THREE.NormalBlending,
  });

  const auraMat = createSummonAuraMaterial(spec);
  ownedMats.push(shadedMat, primaryMat, secondaryMat, darkCoreMat, auraMat);

  const parts: Record<string, THREE.Object3D> = {};
  const partLists: Record<string, THREE.Object3D[]> = {};
  const ctx: CelestialSummonBuildCtx = {
    kind,
    spec,
    root,
    summonPivot,
    riftLayer,
    bodyLayer,
    wakeLayer,
    shadedMat,
    primaryMat,
    secondaryMat,
    darkCoreMat,
    auraMat,
    trackGeo,
    parts,
    partLists,
  };

  switch (kind) {
    case 'solar_phoenix_avatar': buildSolarPhoenixSlot(ctx); break;
    case 'glacial_leviathan_coil': buildGlacialLeviathanSlot(ctx); break;
    case 'tempest_wyrm_spiral': buildTempestWyrmSlot(ctx); break;
    case 'nightlord_astral_hand': buildNightlordHandSlot(ctx); break;
  }

  // Deterministic painter's order & 0 unnamed nodes guarantee
  let unnamedIdx = 0;
  riftLayer.traverse((o) => {
    if (o instanceof THREE.Mesh) {
      o.renderOrder = o.material === darkCoreMat ? 14 : o.material === shadedMat ? 18 : 22;
    }
  });
  bodyLayer.traverse((o) => {
    if (o instanceof THREE.Mesh) {
      o.renderOrder = o.material === darkCoreMat
        ? 34
        : o.material === shadedMat
          ? 40
          : o.material === auraMat
            ? 46
            : 52;
    }
  });
  wakeLayer.traverse((o) => {
    if (o instanceof THREE.Mesh) {
      o.renderOrder = o.material === auraMat ? 56 : 60;
    }
  });
  root.traverse((o) => {
    o.frustumCulled = false;
    if (!o.name) o.name = `${kind}_node_${suffix}_${unnamedIdx++}`;
  });

  let rigDisposed = false;
  return {
    kind,
    spec,
    root,
    summonPivot,
    riftLayer,
    bodyLayer,
    wakeLayer,
    shadedMat,
    primaryMat,
    secondaryMat,
    darkCoreMat,
    auraMat,
    parts,
    partLists,
    ownedGeos,
    ownedMats,
    dispose(): void {
      if (rigDisposed) return;
      rigDisposed = true;
      for (let i = 0; i < ownedGeos.length; i++) ownedGeos[i].dispose();
      for (let i = 0; i < ownedMats.length; i++) ownedMats[i].dispose();
      ownedGeos.length = 0;
      ownedMats.length = 0;
    },
  };
}

/** Creates a standalone sculpted articulated Celestial Astral Summon rig (with clean `dispose()`). */
export function createCelestialSummonRig(kind: CelestialSummonKind): CelestialSummonRig {
  return buildRigInternal(kind, 'standalone');
}

/** Alias for `createCelestialSummonRig`. */
export const createCelestialSummonModel = createCelestialSummonRig;

export class CelestialSummonVfxView {
  readonly group = new THREE.Group();
  private readonly scene: THREE.Scene;
  private readonly slots: CelestialSummonSlot[] = [];
  private readonly slotsByKind: Record<CelestialSummonKind, CelestialSummonSlot[]> = {
    solar_phoenix_avatar: [],
    glacial_leviathan_coil: [],
    tempest_wyrm_spiral: [],
    nightlord_astral_hand: [],
  };
  private elapsed = 0;
  private spawnCounter = 0;
  private disposed = false;

  constructor(scene: THREE.Scene) {
    this.scene = scene;
    this.group.name = 'celestial_summon_vfx_root';
    this.group.frustumCulled = false;

    let nextId = 0;
    for (let k = 0; k < CELESTIAL_SUMMON_KINDS.length; k++) {
      const kind = CELESTIAL_SUMMON_KINDS[k];
      for (let p = 0; p < POOL_PER_KIND; p++) {
        const rig = buildRigInternal(kind, String(p));
        rig.root.visible = false;
        this.group.add(rig.root);

        const slotId = nextId++;
        const slot: CelestialSummonSlot = {
          ...rig,
          id: slotId,
          active: false,
          spawnOrder: 0,
          age: 0,
          duration: rig.spec.defaultDuration,
          scale: rig.spec.defaultScale,
          yaw: 0,
          phaseOffset: (slotId * 1.618) % TAU,
          origin: new THREE.Vector3(0, 0, 0),
          primaryRgb: [rig.spec.primaryHdr[0], rig.spec.primaryHdr[1], rig.spec.primaryHdr[2]],
          secondaryRgb: [rig.spec.secondaryHdr[0], rig.spec.secondaryHdr[1], rig.spec.secondaryHdr[2]],
          phaseScratch: {
            u: 0,
            stage: 'anticipation',
            anticipation: 0,
            strike: 0,
            hold: 0,
            dissolve: 0,
            manifestScale: 1,
            strikeDrive: 0,
            riftScale: 1,
            visibility: 0,
            surge: 0,
          },
          handle: {
            id: slotId,
            kind,
            stage: 'anticipation',
            progress: 0,
            yaw: 0,
            active: false,
          },
        };
        this.slots.push(slot);
        this.slotsByKind[kind].push(slot);
      }
    }

    this.scene.add(this.group);
  }

  private acquireSlot(kind: CelestialSummonKind): CelestialSummonSlot | null {
    const pool = this.slotsByKind[kind];
    if (!pool || pool.length === 0) return null;
    for (let i = 0; i < pool.length; i++) {
      if (!pool[i].active) return pool[i];
    }
    let oldest = pool[0];
    for (let i = 1; i < pool.length; i++) {
      if (pool[i].spawnOrder < oldest.spawnOrder) oldest = pool[i];
    }
    return oldest;
  }

  private applySlotTint(slot: CelestialSummonSlot, colorHex: number | undefined): void {
    const spec = slot.spec;
    const pRgb = resolveSummonColor(colorHex, spec.primaryHdr);
    slot.primaryRgb[0] = pRgb[0];
    slot.primaryRgb[1] = pRgb[1];
    slot.primaryRgb[2] = pRgb[2];
    if (colorHex !== undefined && Number.isFinite(colorHex)) {
      slot.secondaryRgb[0] = clamp(pRgb[0] * 0.84 + 0.10, 0, CELESTIAL_SUMMON_MAX_HDR);
      slot.secondaryRgb[1] = clamp(pRgb[1] * 0.84 + 0.10, 0, CELESTIAL_SUMMON_MAX_HDR);
      slot.secondaryRgb[2] = clamp(pRgb[2] * 0.84 + 0.10, 0, CELESTIAL_SUMMON_MAX_HDR);
    } else {
      slot.secondaryRgb[0] = spec.secondaryHdr[0];
      slot.secondaryRgb[1] = spec.secondaryHdr[1];
      slot.secondaryRgb[2] = spec.secondaryHdr[2];
    }
  }

  private updateHandle(slot: CelestialSummonSlot): CelestialSummonInstance {
    slot.handle.stage = slot.phaseScratch.stage;
    slot.handle.progress = slot.phaseScratch.u;
    slot.handle.yaw = slot.yaw;
    slot.handle.active = slot.active;
    return slot.handle;
  }

  /**
   * Spawns (or recycles) a colossal articulated Limit-Break Celestial Summon at `origin` facing `forwardOrYaw`.
   * Returns a zero-allocation instance handle (or `null` if disposed).
   */
  spawn(
    kind: CelestialSummonKind,
    origin: CelestialSummonVec3,
    forwardOrYaw: number | CelestialSummonVec3 = 0,
    opts?: CelestialSummonSpawnOpts,
  ): CelestialSummonInstance | null {
    if (this.disposed) return null;
    const slot = this.acquireSlot(kind);
    if (!slot) return null;

    const spec = slot.spec;
    slot.active = true;
    const rawDuration = opts?.duration;
    const safeDuration = typeof rawDuration === 'number' && Number.isFinite(rawDuration)
      ? rawDuration
      : spec.defaultDuration;
    slot.duration = clamp(safeDuration, 0.8, 20.0);

    const rawProgress = opts?.initialProgress;
    const safeProgress = typeof rawProgress === 'number' && Number.isFinite(rawProgress)
      ? rawProgress
      : 0;
    slot.age = clamp(safeProgress, 0, 0.999) * slot.duration;

    const rawScale = opts?.scale;
    const safeScale = typeof rawScale === 'number' && Number.isFinite(rawScale)
      ? rawScale
      : spec.defaultScale;
    slot.scale = clamp(safeScale, 0.45, 3.0);

    slot.yaw = resolveYawFromForwardOrYaw(forwardOrYaw);
    slot.spawnOrder = ++this.spawnCounter;

    unpackOrigin(origin, slot.origin);
    this.applySlotTint(slot, opts?.colorHex);

    slot.root.position.copy(slot.origin);
    slot.root.rotation.set(0, 0, 0);
    slot.root.scale.setScalar(slot.scale);
    slot.summonPivot.rotation.set(0, slot.yaw, 0, 'YXZ');
    slot.root.visible = true;

    const safeElapsed = Number.isFinite(this.elapsed) ? this.elapsed : 0;
    this.elapsed = safeElapsed;
    this.animateSlot(slot, slot.age / slot.duration, safeElapsed);
    return this.updateHandle(slot);
  }

  /** Advances all active celestial summons by `dt` seconds with zero heap allocations. */
  update(dt: number, time?: number): void {
    if (this.disposed) return;
    const safeDt = typeof dt === 'number' && Number.isFinite(dt) ? dt : 0;
    const step = clamp(safeDt, 0, 0.25);
    if (typeof time === 'number' && Number.isFinite(time)) {
      this.elapsed = time;
    } else {
      this.elapsed = Number.isFinite(this.elapsed) ? this.elapsed + step : step;
    }

    for (let i = 0; i < this.slots.length; i++) {
      const slot = this.slots[i];
      if (!slot.active) continue;
      slot.age += step;
      if (!Number.isFinite(slot.age) || !Number.isFinite(slot.duration) || slot.duration <= 0) {
        slot.age = 0;
        slot.duration = slot.spec.defaultDuration;
      }
      if (slot.age >= slot.duration) {
        slot.active = false;
        slot.root.visible = false;
        this.updateHandle(slot);
        continue;
      }
      this.animateSlot(slot, slot.age / slot.duration, this.elapsed);
      this.updateHandle(slot);
    }
  }

  private animateSlot(slot: CelestialSummonSlot, uNorm: number, t: number): void {
    const safeU = Number.isFinite(uNorm) ? uNorm : 0;
    const safeT = Number.isFinite(t) ? t : 0;
    const ph = evaluateSummonPhase(safeU, slot.phaseScratch);
    const u = slot.auraMat.uniforms;
    u.uTime.value = safeT + slot.phaseOffset;
    u.uOpacity.value = ph.visibility;
    u.uSurge.value = ph.surge;
    setSummonHDR(
      u.uRimColor.value as THREE.Color,
      slot.primaryRgb[0],
      slot.primaryRgb[1],
      slot.primaryRgb[2],
      1.72,
    );
    setSummonHDR(
      u.uAccentColor.value as THREE.Color,
      slot.secondaryRgb[0],
      slot.secondaryRgb[1],
      slot.secondaryRgb[2],
      1.68,
    );

    const safeYaw = Number.isFinite(slot.yaw) ? slot.yaw : 0;
    slot.yaw = safeYaw;
    slot.summonPivot.rotation.set(0, safeYaw, 0, 'YXZ');

    switch (slot.kind) {
      case 'solar_phoenix_avatar': animateSolarPhoenix(slot, ph, safeT); break;
      case 'glacial_leviathan_coil': animateGlacialLeviathan(slot, ph, safeT); break;
      case 'tempest_wyrm_spiral': animateTempestWyrm(slot, ph, safeT); break;
      case 'nightlord_astral_hand': animateNightlordHand(slot, ph, safeT); break;
    }
  }

  /** Returns the count of currently active celestial summon slots (0..8). */
  getActiveCount(): number {
    let n = 0;
    for (let i = 0; i < this.slots.length; i++) {
      if (this.slots[i].active) n++;
    }
    return n;
  }

  /** Alias for `getActiveCount()`. */
  activeCount(): number {
    return this.getActiveCount();
  }

  /** Immediately hides and returns all 8 pooled summon slots to inactive state. */
  clear(): void {
    for (let i = 0; i < this.slots.length; i++) {
      const s = this.slots[i];
      s.active = false;
      s.age = 0;
      s.root.visible = false;
      this.updateHandle(s);
    }
  }

  /** Idempotently detaches from scene and disposes all owned geometries and materials. */
  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.clear();
    this.scene.remove(this.group);
    for (let i = 0; i < this.slots.length; i++) {
      this.slots[i].dispose();
    }
  }
}
