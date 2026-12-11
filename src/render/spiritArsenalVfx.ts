// Pooled, Zero-Allocation Sculpted 3D Elemental Floating Blade-Swarms, Carian-Style Phalanx & Summoned Combat Drones.
// Autonomous orbiting weapon formations hovering in a crescent fan behind/above the caster or boss (`center + yaw`)
// with articulated 4-stage combat choreography:
//   1. Manifest / Deploy (0..1) — staggered fan-out emergence with crisp easeOutBack overshoot
//   2. Orbit Hover — asynchronous breathing bob, rhythmic poise tilt, rotating inner rings & motes
//   3. Lock-On Anticipation -> Volley Recoil Snap — sharp aim toward targetDir, -0.22m pull-back,
//      +0.65m staggered launch snap with chromatic launch trails, then smooth re-manifest
//   4. Dissolve — clean tapered alpha & scale collapse with zero ground clipping (minY >= 0.40m)
// 4 Distinct Sculpted Archetypes (`SPIRIT_ARSENAL_KINDS`):
//   1. `solar_phalanx_blades`      — Arc of 5 sculpted gilded solar greatswords (beveled fuller blades, winged
//                                    sunburst crossguards, dark-bronze hilts, dark-core + <= 1.78 HDR solar-gold
//                                    edge Fresnel rim) linked by a slender engraved pommel halo arc
//   2. `glacial_crystal_swords`    — Arc of 6 razor-faceted glacial crystal estocs (hexagonal sapphire-to-ice-cyan
//                                    blades, frosted silver snowflake-crest hilts, <= 1.76 HDR) + frost-shard motes
//   3. `tempest_arc_drones`        — Formation of 4 floating bronze-and-cobalt storm-turret prisms (octahedral
//                                    chassis, twin swept conductor wings, rotating gyroscope ring, crackling
//                                    dark-indigo + <= 1.78 HDR electric-cyan muzzle arcs)
//   4. `nightlord_eclipse_daggers` — Arc of 7 obsidian-and-amethyst crescent-curved ritual daggers hovering around
//                                    a dark-sun eclipse crest ring (gilt spine filigree, obsidian core + <= 1.78 HDR
//                                    amethyst-gold rim)
// Strict AAA Craft Standard:
//   - Zero raw cubic primitives (custom beveled fuller blades, curved crescent daggers, swept wings, snowflake hilts,
//     octahedral drone prisms, engraved halo arcs, chromatic launch trails)
//   - Strictly THREE.NormalBlending on every MeshBasicMaterial and ShaderMaterial
//   - Strictly clamped HDR <= 1.80 (`SPIRIT_ARSENAL_MAX_HDR = 1.8`) with anti-whiteout chromatic palettes
//   - Explicit sRGB-to-linear vertex colors (Math.pow(c, 2.2)) with isotropic linear luminance <= 0.642 so rotating
//     metal hilts/chassis ALWAYS satisfy world-space top-cap linear luminance <= 0.65
//   - Zero unnamed meshes across all 16 slots; zero per-frame heap allocations.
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

export type SpiritArsenalKind =
  | 'solar_phalanx_blades'
  | 'glacial_crystal_swords'
  | 'tempest_arc_drones'
  | 'nightlord_eclipse_daggers';

export const SPIRIT_ARSENAL_KINDS: readonly SpiritArsenalKind[] = [
  'solar_phalanx_blades',
  'glacial_crystal_swords',
  'tempest_arc_drones',
  'nightlord_eclipse_daggers',
];

export const SPIRIT_ARSENAL_MAX_HDR = 1.8;

export type SpiritArsenalPhase = 'manifesting' | 'hover' | 'volley' | 'dissolving';

const POOL_PER_KIND = 4;
const TAU = Math.PI * 2;
const MANIFEST_DURATION = 0.44;
const VOLLEY_DURATION = 0.94;
const DISSOLVE_DURATION = 0.46;

export type SpiritArsenalVec3 =
  | THREE.Vector3
  | readonly [number, number, number]
  | { readonly x: number; readonly y: number; readonly z: number };

export interface SpiritArsenalSpec {
  readonly key: SpiritArsenalKind;
  readonly label: string;
  readonly subtitle: string;
  readonly weaponCount: number;
  readonly patternKind: number;
  readonly primaryHdr: RGB;
  readonly secondaryHdr: RGB;
  readonly bladeCoreRgb: RGB;
  readonly darkCoreRgb: RGB;
}

// Richly saturated chromatic HDR palettes (strictly <= 1.78 so ACES never clips pixels to white)
export const SPIRIT_ARSENAL_SPECS: readonly SpiritArsenalSpec[] = [
  {
    key: 'solar_phalanx_blades',
    label: 'Solar Phalanx Blades',
    subtitle: '5 Gilded Solar Greatswords, Winged Crossguards & Engraved Halo Arc',
    weaponCount: 5,
    patternKind: 0.0,
    primaryHdr: [1.62, 1.02, 0.18],
    secondaryHdr: [1.56, 0.54, 0.12],
    bladeCoreRgb: [0.16, 0.075, 0.015],
    darkCoreRgb: [0.065, 0.032, 0.012],
  },
  {
    key: 'glacial_crystal_swords',
    label: 'Glacial Crystal Swords',
    subtitle: '6 Faceted Sapphire Estocs, Snowflake-Crest Hilts & Frost Motes',
    weaponCount: 6,
    patternKind: 1.0,
    primaryHdr: [0.22, 1.18, 1.64],
    secondaryHdr: [0.46, 1.44, 1.56],
    bladeCoreRgb: [0.025, 0.09, 0.20],
    darkCoreRgb: [0.024, 0.055, 0.11],
  },
  {
    key: 'tempest_arc_drones',
    label: 'Tempest Arc Drones',
    subtitle: '4 Bronze-Cobalt Storm-Turret Prisms, Gyro Rings & Muzzle Arcs',
    weaponCount: 4,
    patternKind: 2.0,
    primaryHdr: [0.20, 1.22, 1.66],
    secondaryHdr: [1.48, 1.08, 0.22],
    bladeCoreRgb: [0.03, 0.042, 0.16],
    darkCoreRgb: [0.028, 0.035, 0.095],
  },
  {
    key: 'nightlord_eclipse_daggers',
    label: 'Nightlord Eclipse Daggers',
    subtitle: '7 Obsidian-Amethyst Crescent Daggers & Dark-Sun Eclipse Crest Ring',
    weaponCount: 7,
    patternKind: 3.0,
    primaryHdr: [1.26, 0.16, 1.58],
    secondaryHdr: [1.48, 0.86, 0.14],
    bladeCoreRgb: [0.04, 0.012, 0.075],
    darkCoreRgb: [0.02, 0.01, 0.042],
  },
];

const SPEC_BY_KIND = new Map<SpiritArsenalKind, SpiritArsenalSpec>(
  SPIRIT_ARSENAL_SPECS.map((s) => [s.key, s]),
);

export interface SpiritArsenalSetOpts {
  readonly yaw?: number;
  readonly scale?: number;
  readonly intensity?: number;
  readonly colorHex?: number;
  readonly phase?: SpiritArsenalPhase;
  readonly phaseProgress?: number;
  readonly targetDir?: SpiritArsenalVec3;
}

export interface SpiritArsenalEntry {
  readonly id: string | number;
  readonly kind: SpiritArsenalKind;
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly yaw?: number;
  readonly scale?: number;
  readonly intensity?: number;
  readonly colorHex?: number;
  readonly phase?: SpiritArsenalPhase;
  readonly phaseProgress?: number;
  readonly targetDir?: SpiritArsenalVec3;
}

export interface SpiritArsenalInstance {
  readonly id: number;
  readonly key: string | number | null;
  readonly kind: SpiritArsenalKind;
  readonly phase: SpiritArsenalPhase;
  readonly weaponCount: number;
  readonly active: boolean;
}

// ============================================================================
// 1. sRGB-to-Linear Shading (Isotropic Lum <= 0.642) & Sculpted Weapon Helpers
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

/** Strictly clamps every HDR channel to <= SPIRIT_ARSENAL_MAX_HDR (1.80). */
function setArsenalHDR(
  target: THREE.Color,
  r: number,
  g: number,
  b: number,
  maxVal = SPIRIT_ARSENAL_MAX_HDR,
): void {
  setClampedRGB(target, r, g, b, Math.min(maxVal, SPIRIT_ARSENAL_MAX_HDR));
}

function resolveArsenalColor(
  colorHex: number | undefined,
  fallback: RGB,
): [number, number, number] {
  if (colorHex === undefined || !Number.isFinite(colorHex)) {
    return [
      clamp(fallback[0], 0, SPIRIT_ARSENAL_MAX_HDR),
      clamp(fallback[1], 0, SPIRIT_ARSENAL_MAX_HDR),
      clamp(fallback[2], 0, SPIRIT_ARSENAL_MAX_HDR),
    ];
  }
  const lin = srgbHexToLinear(colorHex);
  const peak = Math.max(lin[0], lin[1], lin[2], 0.01);
  const targetPeak = Math.min(1.64, SPIRIT_ARSENAL_MAX_HDR);
  const gain = targetPeak / peak;
  return [
    clamp(lin[0] * gain, 0, SPIRIT_ARSENAL_MAX_HDR),
    clamp(lin[1] * gain, 0, SPIRIT_ARSENAL_MAX_HDR),
    clamp(lin[2] * gain, 0, SPIRIT_ARSENAL_MAX_HDR),
  ];
}

function unpackDir(v: SpiritArsenalVec3 | undefined, out: THREE.Vector3): void {
  if (!v) return;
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
  if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z)) return;
  const len = Math.hypot(x, y, z);
  if (len < 1e-4) return;
  out.set(x / len, y / len, z / len);
}

/**
 * Bakes directional + hemisphere + vertical AO + upward-attenuated grazing rim lighting
 * onto any BufferGeometry using sRGB-to-linear decoded colors.
 * Applies isotropic linear luminance clamping <= 0.640 on EVERY vertex so rotating blades,
 * hilts, and drone chassis ALWAYS guarantee world-space top-cap luminance <= 0.65!
 */
function bakeArsenalSculptedGeo(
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
  const metallicSpec = opts.metallicSpec ?? 0.30;

  const col = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const nx = nrm.getX(i);
    const ny = nrm.getY(i);
    const nz = nrm.getZ(i);
    const yNorm = invSpan > 0 ? clamp((pos.getY(i) - minY) * invSpan, 0, 1) : 0.5;

    const ndl = clamp(nx * lx + ny * ly + nz * lz, -1, 1);
    const diffuse = 0.32 + 0.64 * smoothstep(-0.55, 0.90, ndl);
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

    // Isotropic linear luminance cap <= 0.635 guarantees world-space top-cap lum <= 0.65 at ANY rotation!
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

/** Builds a vertical lofted sculpted geometry with isotropic-clamped linear vertex shading. */
function buildArsenalLoftGeo(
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
    metallicSpec: opts.metallicSpec ?? 0.30,
  });
  if (opts.alignZ) {
    geo.rotateX(Math.PI * 0.5);
    geo.computeVertexNormals();
  }
  if (opts.bakeColor === false) {
    geo.deleteAttribute('color');
    return geo;
  }
  return bakeArsenalSculptedGeo(geo, baseHex, rimHex, {
    aoStrength: opts.aoStrength ?? 0.28,
    metallicSpec: opts.metallicSpec ?? 0.30,
  });
}

/**
 * Builds a sculpted sword/estoc/crescent-dagger blade stretching along local `+Z` from `z = 0` (guard)
 * to `z = length` (razor tip) with beveled diamond or fuller cross-section, optional crescent curve,
 * and clean UVs (u = across width, v = guard 0 -> tip 1) for the Fresnel edge shader!
 */
function buildArsenalBladeGeo(
  length: number,
  halfWidth: number,
  halfThick: number,
  segs = 10,
  opts: {
    curveX?: number;
    curveY?: number;
    fullerDepth?: number;
    taperStart?: number;
    baseFlare?: number;
    flatFaceted?: boolean;
    shade?: { baseHex: number; rimHex: number; metallicSpec?: number; aoStrength?: number };
  } = {},
): THREE.BufferGeometry {
  const curveX = opts.curveX ?? 0;
  const curveY = opts.curveY ?? 0;
  const fuller = clamp(opts.fullerDepth ?? 0.22, 0, 0.45);
  const taperStart = opts.taperStart ?? 0.62;
  const baseFlare = opts.baseFlare ?? 1.0;

  // 6-point beveled fuller blade cross-section:
  // 0: +X razor edge, 1: +X/+Y shoulder ridge, 2: +Y fuller groove, 3: -X/+Y shoulder ridge,
  // 4: -X razor edge, 5: -X/-Y shoulder ridge, 6: -Y fuller groove, 7: +X/-Y shoulder ridge
  const profX = [1.0, 0.34, 0.0, -0.34, -1.0, -0.34, 0.0, 0.34];
  const profY = [0.0, 1.0, 1.0 - fuller, 1.0, 0.0, -1.0, -(1.0 - fuller), -1.0];
  const profLen = profX.length;

  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];

  for (let i = 0; i <= segs; i++) {
    const v = i / segs;
    const z = v * length;
    let wMul: number;
    if (v < 0.14) {
      wMul = lerp(baseFlare, 1.0, v / 0.14);
    } else if (v < taperStart) {
      wMul = lerp(1.0, 0.84, (v - 0.14) / Math.max(0.05, taperStart - 0.14));
    } else {
      const tv = (v - taperStart) / Math.max(0.05, 1.0 - taperStart);
      wMul = Math.max(0.015, lerp(0.84, 0.015, Math.pow(tv, 1.25)));
    }
    const tMul = Math.max(0.04, lerp(1.0, 0.08, Math.pow(v, 1.15)));
    const ox = curveX * Math.sin(v * Math.PI * 0.85) * v;
    const oy = curveY * Math.sin(v * Math.PI * 0.85) * v;

    for (let p = 0; p < profLen; p++) {
      pos.push(ox + profX[p] * halfWidth * wMul, oy + profY[p] * halfThick * tMul, z);
      uv.push(p / profLen, v);
    }
  }

  for (let i = 0; i < segs; i++) {
    const rowA = i * profLen;
    const rowB = (i + 1) * profLen;
    for (let p = 0; p < profLen; p++) {
      const pn = (p + 1) % profLen;
      idx.push(rowA + p, rowB + p, rowA + pn, rowA + pn, rowB + p, rowB + pn);
    }
  }
  // Base & tip caps
  const baseCenter = pos.length / 3;
  pos.push(0, 0, 0);
  uv.push(0.5, 0);
  for (let p = 0; p < profLen; p++) {
    const pn = (p + 1) % profLen;
    idx.push(baseCenter, pn, p);
  }
  const tipCenter = pos.length / 3;
  const lastRow = segs * profLen;
  pos.push(curveX * Math.sin(Math.PI * 0.85), curveY * Math.sin(Math.PI * 0.85), length);
  uv.push(0.5, 1);
  for (let p = 0; p < profLen; p++) {
    const pn = (p + 1) % profLen;
    idx.push(tipCenter, lastRow + p, lastRow + pn);
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  indexed.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  indexed.setIndex(idx);
  const geo = opts.flatFaceted !== false ? indexed.toNonIndexed() : indexed;
  if (geo !== indexed) indexed.dispose();
  geo.computeVertexNormals();
  if (opts.shade) {
    return bakeArsenalSculptedGeo(geo, opts.shade.baseHex, opts.shade.rimHex, {
      aoStrength: opts.shade.aoStrength ?? 0.24,
      metallicSpec: opts.shade.metallicSpec ?? 0.36,
    });
  }
  return geo;
}

/**
 * Builds a beveled ring or crescent arc lying in the XY plane (axis along local `+Z`).
 * Used for pommel halo arcs, drone gyroscope rings, snowflake collars, and dark-sun eclipse crest rings.
 */
function buildArsenalRingXYGeo(
  innerR: number,
  outerR: number,
  halfThickZ: number,
  sides = 24,
  opts: {
    scallopFreq?: number;
    scallopAmp?: number;
    arcStart?: number;
    arcSpan?: number;
    shade?: { baseHex: number; rimHex: number; metallicSpec?: number; aoStrength?: number };
  } = {},
): THREE.BufferGeometry {
  const midR = lerp(innerR, outerR, 0.48);
  const freq = opts.scallopFreq ?? 0;
  const amp = opts.scallopAmp ?? 0;
  const arcStart = opts.arcStart ?? 0;
  const arcSpan = opts.arcSpan ?? TAU;
  const closed = Math.abs(arcSpan - TAU) < 1e-3;
  const steps = closed ? sides : sides + 1;

  const profile: readonly [number, number][] = [
    [innerR, 0],
    [midR, halfThickZ],
    [outerR, 0],
    [midR, -halfThickZ],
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
      pos.push(ca * r, sa * r, profile[p][1]);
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
    return bakeArsenalSculptedGeo(geo, opts.shade.baseHex, opts.shade.rimHex, {
      aoStrength: opts.shade.aoStrength ?? 0.24,
      metallicSpec: opts.shade.metallicSpec ?? 0.34,
    });
  }
  return geo;
}

/**
 * Sweeps a faceted beveled polygon cross-section along an arbitrary 3D polyline.
 * Used for winged crossguards, swept drone conductor wings, muzzle lightning arcs, and launch streaks.
 */
function buildArsenalTubeGeo(
  points: readonly [number, number, number][],
  radii: readonly number[] | number,
  sides = 4,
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
    let ux = ty * 0 - tz * refY;
    let uy = tz * refX - tx * 0;
    let uz = tx * refY - ty * refX;
    let uLen = Math.hypot(ux, uy, uz) || 1;
    ux /= uLen;
    uy /= uLen;
    uz /= uLen;
    const bx = ty * uz - tz * uy;
    const by = tz * ux - tx * uz;
    const bz = tx * uy - ty * ux;

    const r = typeof radii === 'number' ? radii : radii[Math.min(i, radii.length - 1)];
    for (let s = 0; s < sides; s++) {
      const a = (s / sides) * TAU;
      const ca = Math.cos(a) * r * aspect;
      const sa = Math.sin(a) * r;
      pos.push(px + ux * ca + bx * sa, py + uy * ca + by * sa, pz + uz * ca + bz * sa);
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
    for (let s = 0; s < sides; s++) {
      const sn = (s + 1) % sides;
      idx.push(startCenter, sn, s);
    }
    const endCenter = pos.length / 3;
    const lastRow = (n - 1) * sides;
    pos.push(points[n - 1][0], points[n - 1][1], points[n - 1][2]);
    for (let s = 0; s < sides; s++) {
      const sn = (s + 1) % sides;
      idx.push(endCenter, lastRow + s, lastRow + sn);
    }
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  indexed.setIndex(idx);
  const geo = indexed.toNonIndexed();
  indexed.dispose();
  geo.computeVertexNormals();
  if (opts.shade) {
    return bakeArsenalSculptedGeo(geo, opts.shade.baseHex, opts.shade.rimHex, {
      aoStrength: opts.shade.aoStrength ?? 0.24,
      metallicSpec: opts.shade.metallicSpec ?? 0.34,
    });
  }
  return geo;
}

/**
 * Builds a double-sided beveled star / snowflake crest prism lying in the XY plane.
 */
function buildArsenalStarGeo(
  outerR: number,
  innerR: number,
  points: number,
  halfThickZ: number,
  opts: {
    shade?: { baseHex: number; rimHex: number; metallicSpec?: number; aoStrength?: number };
  } = {},
): THREE.BufferGeometry {
  const n = Math.max(3, points) * 2;
  const pos: number[] = [];
  const idx: number[] = [];

  pos.push(0, 0, halfThickZ);
  pos.push(0, 0, -halfThickZ);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU;
    const r = i % 2 === 0 ? outerR : innerR;
    pos.push(Math.cos(a) * r, Math.sin(a) * r, 0);
  }
  for (let i = 0; i < n; i++) {
    const curr = 2 + i;
    const next = 2 + ((i + 1) % n);
    idx.push(0, curr, next);
    idx.push(1, next, curr);
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  indexed.setIndex(idx);
  const geo = indexed.toNonIndexed();
  indexed.dispose();
  geo.computeVertexNormals();
  if (opts.shade) {
    return bakeArsenalSculptedGeo(geo, opts.shade.baseHex, opts.shade.rimHex, {
      aoStrength: opts.shade.aoStrength ?? 0.22,
      metallicSpec: opts.shade.metallicSpec ?? 0.38,
    });
  }
  return geo;
}

// ============================================================================
// 2. Custom Dark-Core + Fresnel Edge Blade/Chassis ShaderMaterial
// ============================================================================

const SPIRIT_ARSENAL_VERT = /* glsl */ `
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

const SPIRIT_ARSENAL_FRAG = /* glsl */ `
  uniform float uTime;
  uniform float uOpacity;
  uniform float uPatternKind;
  uniform float uCharge;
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
    float topAtten = clamp(1.0 - N.y * N.y * 0.35, 0.62, 1.0);

    // Subtle animated elemental rune wave traveling guard -> tip
    float wave = 0.5 + 0.5 * sin(vUv.y * 14.0 - uTime * (4.8 + 4.5 * uCharge));
    float rune = pow(wave, 3.0) * (0.28 + 0.42 * uCharge);

    // Tempest Arc Drones (patternKind == 2): narrow translucent Fresnel rim aura over sculpted bronze chassis
    if (abs(uPatternKind - 2.0) < 0.5) {
      float droneFresnel = pow(1.0 - ndv, 3.0) * topAtten;
      float tipGlow = smoothstep(0.84, 1.0, vUv.y) * 0.48;
      float edgeMask = clamp(droneFresnel * 1.18 + tipGlow * 0.55, 0.0, 1.0);
      vec3 baseCol = mix(uCoreColor, uRimColor * (1.02 + 0.10 * uCharge), edgeMask);
      vec3 finalRgb = min(
        mix(baseCol, uAccentColor * 1.02, clamp(rune * edgeMask * 0.65, 0.0, 0.65)),
        vec3(1.70)
      );
      float alpha = clamp((0.08 + 0.68 * droneFresnel) * uOpacity, 0.0, 0.78);
      if (alpha < 0.01) discard;
      gl_FragColor = vec4(finalRgb, alpha);
      return;
    }

    // Blades (Solar, Glacial, Nightlord): dark core flats + razor HDR grazing/cutting rims & tip
    float fresnel = pow(1.0 - ndv, 2.8) * topAtten;
    float razorEdge = pow(abs(cos(vUv.x * 6.2831853)), 6.0) * 0.42;
    float tipMask = smoothstep(0.82, 1.0, vUv.y) * 0.52;
    float edgeMask = clamp(fresnel * 1.24 + razorEdge + tipMask, 0.0, 1.0);

    // Chromatic mix (zero complementary addition!) keeps RGB strictly <= 1.70 with 0% whiteout
    vec3 baseCol = mix(uCoreColor, uRimColor * (1.02 + 0.10 * uCharge), edgeMask);
    vec3 finalRgb = min(
      mix(baseCol, uAccentColor * 1.02, clamp(rune * (0.14 + 0.86 * edgeMask), 0.0, 0.74)),
      vec3(1.70)
    );

    // Modulated interior alpha lets recessed dark fuller coreSpine read boldly
    float alpha = clamp((0.42 + 0.52 * edgeMask) * uOpacity, 0.0, 0.96);
    if (alpha < 0.01) discard;

    gl_FragColor = vec4(finalRgb, alpha);
  }
`;

function createArsenalFresnelMaterial(spec: SpiritArsenalSpec): THREE.ShaderMaterial {
  const core = new THREE.Color();
  const rim = new THREE.Color();
  const acc = new THREE.Color();
  setArsenalHDR(core, spec.bladeCoreRgb[0], spec.bladeCoreRgb[1], spec.bladeCoreRgb[2], 0.36);
  setArsenalHDR(rim, spec.primaryHdr[0], spec.primaryHdr[1], spec.primaryHdr[2], 1.74);
  setArsenalHDR(acc, spec.secondaryHdr[0], spec.secondaryHdr[1], spec.secondaryHdr[2], 1.70);

  return new THREE.ShaderMaterial({
    vertexShader: SPIRIT_ARSENAL_VERT,
    fragmentShader: SPIRIT_ARSENAL_FRAG,
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: 1 },
      uPatternKind: { value: spec.patternKind },
      uCharge: { value: 0 },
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
// 3. Shared 4-Stage Choreography Evaluator & Slot Context
// ============================================================================

interface SpiritArsenalPhaseState {
  phase: SpiritArsenalPhase;
  manifestU: number;     // 0..1 overall manifest progress
  volleyU: number;       // 0..1 overall volley sequence progress
  dissolveU: number;     // 0..1 overall dissolve progress
  visibility: number;    // 0..1 master opacity
  charge: number;        // 0..1 volley charge surge intensity
  aimPitch: number;      // pitch angle toward local targetDir
  aimYaw: number;        // yaw angle toward local targetDir
}

interface VolleyWeaponKinematics {
  scale: number;
  axialOffset: number;   // -0.22m pull-back -> +0.65m snap launch -> 0 re-manifest
  aimBlend: number;      // 0 = hover poise, 1 = locked onto targetDir
  trailScale: number;    // 0..1 launch trail burst visibility/length
}

/**
 * Computes per-weapon staggered choreography for Manifest, Hover, Volley (-0.22m pull-back ->
 * +0.65m launch snap -> re-manifest), and Dissolve with zero heap allocations.
 */
function evalWeaponKinematics(
  ph: SpiritArsenalPhaseState,
  index: number,
  count: number,
  out: VolleyWeaponKinematics,
): VolleyWeaponKinematics {
  const denom = Math.max(1, count - 1);
  const idxFrac = index / denom;

  if (ph.phase === 'manifesting') {
    const startU = idxFrac * 0.36;
    const localU = clamp((ph.manifestU - startU) / Math.max(0.25, 1.0 - startU), 0, 1);
    out.scale = localU > 0.001 ? clamp(easeOutBack(localU, 1.95), 0.02, 1.16) : 0.001;
    out.axialOffset = lerp(-0.34, 0.0, easeOutExpo(localU));
    out.aimBlend = 0;
    out.trailScale = 0;
  } else if (ph.phase === 'hover') {
    out.scale = 1.0;
    out.axialOffset = 0;
    out.aimBlend = 0;
    out.trailScale = 0;
  } else if (ph.phase === 'volley') {
    // Staggered firing window per blade/drone across the 0..1 volley duration
    const startU = idxFrac * 0.30;
    const spanU = 0.70;
    const u = clamp((ph.volleyU - startU) / spanU, 0, 1);

    if (u <= 0) {
      out.scale = 1.0;
      out.axialOffset = 0;
      out.aimBlend = smoothstep(0, 0.14, ph.volleyU) * 0.45;
      out.trailScale = 0;
    } else if (u < 0.30) {
      // Lock-on aim + -0.22m anticipation pull-back!
      const a = u / 0.30;
      const pull = smoothstep(0, 1, a);
      out.scale = 1.0 + 0.08 * pull;
      out.axialOffset = -0.22 * pull;
      out.aimBlend = clamp(0.45 + 0.55 * easeOutExpo(a), 0, 1);
      out.trailScale = 0.16 * pull;
    } else if (u < 0.62) {
      // Explosive +0.65m launch snap forward + chromatic launch trail burst!
      const s = (u - 0.30) / 0.32;
      const snap = easeOutExpo(s);
      out.scale = lerp(1.08, 1.04, s);
      out.axialOffset = lerp(-0.22, 0.65, snap);
      out.aimBlend = 1.0;
      out.trailScale = clamp(Math.sin(s * Math.PI) * 1.18, 0.05, 1.0);
    } else {
      // Smooth re-manifest back into crescent hover station
      const r = (u - 0.62) / 0.38;
      const ret = smoothstep(0, 1, r);
      out.scale = lerp(0.72, 1.0, easeOutBack(r, 1.5));
      out.axialOffset = lerp(0.65, 0.0, ret);
      out.aimBlend = 1.0 - ret;
      out.trailScale = (1.0 - smoothstep(0, 0.35, r)) * 0.32;
    }
  } else {
    const startU = idxFrac * 0.24;
    const localU = clamp((ph.dissolveU - startU) / Math.max(0.3, 1.0 - startU), 0, 1);
    const collapse = smoothstep(0, 1, localU);
    out.scale = lerp(1.0, 0.04, collapse);
    out.axialOffset = lerp(0.0, -0.28, collapse);
    out.aimBlend = 0;
    out.trailScale = 0;
  }
  return out;
}

interface SpiritArsenalBuildCtx {
  readonly kind: SpiritArsenalKind;
  readonly spec: SpiritArsenalSpec;
  readonly root: THREE.Group;
  readonly crestLayer: THREE.Group;
  readonly weaponsLayer: THREE.Group;
  readonly motesLayer: THREE.Group;
  readonly shadedMat: THREE.MeshBasicMaterial;
  readonly primaryMat: THREE.MeshBasicMaterial;
  readonly secondaryMat: THREE.MeshBasicMaterial;
  readonly darkCoreMat: THREE.MeshBasicMaterial;
  readonly bladeMat: THREE.ShaderMaterial;
  readonly trackGeo: <T extends THREE.BufferGeometry>(g: T) => T;
  readonly parts: Record<string, THREE.Object3D>;
  readonly partLists: Record<string, THREE.Object3D[]>;
}

interface SpiritArsenalSlot {
  readonly id: number;
  readonly kind: SpiritArsenalKind;
  readonly spec: SpiritArsenalSpec;
  readonly root: THREE.Group;
  readonly crestLayer: THREE.Group;
  readonly weaponsLayer: THREE.Group;
  readonly motesLayer: THREE.Group;
  readonly shadedMat: THREE.MeshBasicMaterial;
  readonly primaryMat: THREE.MeshBasicMaterial;
  readonly secondaryMat: THREE.MeshBasicMaterial;
  readonly darkCoreMat: THREE.MeshBasicMaterial;
  readonly bladeMat: THREE.ShaderMaterial;
  readonly parts: Record<string, THREE.Object3D>;
  readonly partLists: Record<string, THREE.Object3D[]>;
  active: boolean;
  key: string | number | null;
  syncStamp: number;
  spawnOrder: number;
  phase: SpiritArsenalPhase;
  phaseAge: number;
  yaw: number;
  scale: number;
  intensity: number;
  phaseOffset: number;
  readonly targetDirWorld: THREE.Vector3;
  readonly primaryRgb: [number, number, number];
  readonly secondaryRgb: [number, number, number];
  readonly phaseScratch: SpiritArsenalPhaseState;
  readonly kinScratch: VolleyWeaponKinematics;
  readonly handle: {
    id: number;
    key: string | number | null;
    kind: SpiritArsenalKind;
    phase: SpiritArsenalPhase;
    weaponCount: number;
    active: boolean;
  };
}

function evaluateArsenalPhase(slot: SpiritArsenalSlot): SpiritArsenalPhaseState {
  const out = slot.phaseScratch;
  out.phase = slot.phase;

  // Convert world targetDir into slot-local aim yaw & pitch (rotation around -slot.yaw)
  const cosY = Math.cos(-slot.yaw);
  const sinY = Math.sin(-slot.yaw);
  const lx = slot.targetDirWorld.x * cosY + slot.targetDirWorld.z * sinY;
  const ly = slot.targetDirWorld.y;
  const lz = -slot.targetDirWorld.x * sinY + slot.targetDirWorld.z * cosY;
  const horiz = Math.max(1e-4, Math.hypot(lx, lz));
  out.aimYaw = clamp(Math.atan2(lx, lz), -1.2, 1.2);
  out.aimPitch = clamp(-Math.atan2(ly, horiz), -0.42, 0.42);

  if (slot.phase === 'manifesting') {
    const u = clamp(slot.phaseAge / MANIFEST_DURATION, 0, 1);
    out.manifestU = u;
    out.volleyU = 0;
    out.dissolveU = 0;
    out.visibility = clamp(smoothstep(0, 0.24, u) * slot.intensity, 0, 1);
    out.charge = 0.35 * Math.sin(u * Math.PI);
  } else if (slot.phase === 'hover') {
    out.manifestU = 1;
    out.volleyU = 0;
    out.dissolveU = 0;
    out.visibility = clamp(slot.intensity, 0, 1);
    out.charge = 0.15;
  } else if (slot.phase === 'volley') {
    const u = clamp(slot.phaseAge / VOLLEY_DURATION, 0, 1);
    out.manifestU = 1;
    out.volleyU = u;
    out.dissolveU = 0;
    out.visibility = clamp(slot.intensity, 0, 1);
    out.charge = clamp(0.45 + 0.55 * Math.sin(u * Math.PI), 0, 1);
  } else {
    const u = clamp(slot.phaseAge / DISSOLVE_DURATION, 0, 1);
    out.manifestU = 1;
    out.volleyU = 0;
    out.dissolveU = u;
    out.visibility = clamp((1 - smoothstep(0.18, 1.0, u)) * slot.intensity, 0, 1);
    out.charge = 0;
  }
  return out;
}

// ============================================================================
// 4. Sculpted Autonomous Weapon Formation Builders & Animators (4 Archetypes)
// ============================================================================

// ============================================================================
// 4A. Solar Phalanx Blades (5 Gilded Greatswords + Engraved Pommel Halo Arc)
//   & Glacial Crystal Swords (6 Faceted Estocs + Snowflake Hilts & Frost Motes)
// ============================================================================

const SG_DEG = Math.PI / 180;

// Solar Phalanx crescent layout: 5 greatswords centered at (0, 1.55, -0.58), radius 1.22m -> y = 2.08..2.77m
const SG_SOLAR_ANGLES: readonly number[] = [
  -64 * SG_DEG,
  -32 * SG_DEG,
  0,
  32 * SG_DEG,
  64 * SG_DEG,
];
const SG_SOLAR_CENTER_Y = 1.28;
const SG_SOLAR_CENTER_Z = -0.58;
const SG_SOLAR_FAN_R = 1.22;
const SG_SOLAR_HALO_Z = -0.92;
const SG_SOLAR_MOTE_COUNT = 6;

// Glacial Crystal Estoc crescent layout: 6 estocs centered at (0, 1.56, -0.56), radius 1.24m -> y = 1.98..2.76m
const SG_GLACIAL_ANGLES: readonly number[] = [
  -70 * SG_DEG,
  -42 * SG_DEG,
  -14 * SG_DEG,
  14 * SG_DEG,
  42 * SG_DEG,
  70 * SG_DEG,
];
const SG_GLACIAL_CENTER_Y = 1.28;
const SG_GLACIAL_CENTER_Z = -0.56;
const SG_GLACIAL_FAN_R = 1.24;
const SG_GLACIAL_HALO_Z = -0.92;
const SG_GLACIAL_MOTE_COUNT = 10;

// Sculpted hilt & trail loft profiles (aligned along local -Z via alignZ: true)
const SG_SOLAR_RICASSO_RINGS: readonly LoftRing[] = [
  { y: -0.02, rx: 0.046, rz: 0.028, sideFlare: 0.22 },
  { y: 0.015, rx: 0.068, rz: 0.032, sideFlare: 0.28 },
  { y: 0.055, rx: 0.062, rz: 0.026, sideFlare: 0.24 },
  { y: 0.095, rx: 0.044, rz: 0.020, sideFlare: 0.18 },
];

const SG_SOLAR_HILT_RINGS: readonly LoftRing[] = [
  { y: -0.30, rx: 0.014, rz: 0.014, sideFlare: 0.16 },
  { y: -0.275, rx: 0.046, rz: 0.036, sideFlare: 0.26 },
  { y: -0.245, rx: 0.022, rz: 0.019, sideFlare: 0.12 },
  { y: -0.21, rx: 0.027, rz: 0.022, sideFlare: 0.14 },
  { y: -0.175, rx: 0.021, rz: 0.018, sideFlare: 0.10 },
  { y: -0.14, rx: 0.028, rz: 0.023, sideFlare: 0.14 },
  { y: -0.105, rx: 0.022, rz: 0.019, sideFlare: 0.10 },
  { y: -0.07, rx: 0.029, rz: 0.024, sideFlare: 0.14 },
  { y: -0.03, rx: 0.026, rz: 0.022, sideFlare: 0.16 },
  { y: 0.0, rx: 0.042, rz: 0.028, sideFlare: 0.22 },
];

const SG_SOLAR_TRAIL_OUTER_RINGS: readonly LoftRing[] = [
  { y: -0.90, rx: 0.003, rz: 0.002 },
  { y: -0.62, rx: 0.030, rz: 0.013, sideFlare: 0.25 },
  { y: -0.28, rx: 0.068, rz: 0.026, sideFlare: 0.32 },
  { y: -0.08, rx: 0.056, rz: 0.022, sideFlare: 0.24 },
  { y: 0.0, rx: 0.014, rz: 0.008 },
];

const SG_SOLAR_TRAIL_INNER_RINGS: readonly LoftRing[] = [
  { y: -0.72, rx: 0.002, rz: 0.002 },
  { y: -0.36, rx: 0.026, rz: 0.012, sideFlare: 0.20 },
  { y: -0.10, rx: 0.036, rz: 0.016, sideFlare: 0.22 },
  { y: 0.0, rx: 0.010, rz: 0.006 },
];

const SG_GLACIAL_HILT_RINGS: readonly LoftRing[] = [
  { y: -0.28, rx: 0.008, rz: 0.008, sideFlare: 0.18 },
  { y: -0.245, rx: 0.034, rz: 0.030, sideFlare: 0.28 },
  { y: -0.215, rx: 0.016, rz: 0.015, sideFlare: 0.14 },
  { y: -0.165, rx: 0.022, rz: 0.020, sideFlare: 0.18 },
  { y: -0.115, rx: 0.017, rz: 0.016, sideFlare: 0.12 },
  { y: -0.065, rx: 0.023, rz: 0.021, sideFlare: 0.18 },
  { y: -0.025, rx: 0.019, rz: 0.018, sideFlare: 0.14 },
  { y: 0.0, rx: 0.032, rz: 0.026, sideFlare: 0.24 },
];

const SG_GLACIAL_POMMEL_SHARD_RINGS: readonly LoftRing[] = [
  { y: -0.07, rx: 0.002, rz: 0.002 },
  { y: -0.032, rx: 0.022, rz: 0.020, sideFlare: 0.22 },
  { y: 0.0, rx: 0.006, rz: 0.006 },
];

const SG_GLACIAL_TRAIL_OUTER_RINGS: readonly LoftRing[] = [
  { y: -0.90, rx: 0.002, rz: 0.002 },
  { y: -0.58, rx: 0.024, rz: 0.014, sideFlare: 0.28 },
  { y: -0.24, rx: 0.052, rz: 0.024, sideFlare: 0.34 },
  { y: -0.07, rx: 0.042, rz: 0.018, sideFlare: 0.26 },
  { y: 0.0, rx: 0.010, rz: 0.006 },
];

const SG_GLACIAL_TRAIL_INNER_RINGS: readonly LoftRing[] = [
  { y: -0.74, rx: 0.002, rz: 0.002 },
  { y: -0.34, rx: 0.022, rz: 0.012, sideFlare: 0.22 },
  { y: -0.08, rx: 0.028, rz: 0.014, sideFlare: 0.20 },
  { y: 0.0, rx: 0.008, rz: 0.005 },
];

const SG_GLACIAL_MOTE_SHARD_RINGS: readonly LoftRing[] = [
  { y: -0.056, rx: 0.002, rz: 0.002 },
  { y: -0.012, rx: 0.024, rz: 0.020, sideFlare: 0.24 },
  { y: 0.016, rx: 0.022, rz: 0.018, sideFlare: 0.24 },
  { y: 0.058, rx: 0.002, rz: 0.002 },
];

function sgNamedMesh(
  name: string,
  geo: THREE.BufferGeometry,
  mat: THREE.Material,
): THREE.Mesh {
  const m = new THREE.Mesh(geo, mat);
  m.name = name;
  return m;
}

function sgNamedGroup(name: string): THREE.Group {
  const g = new THREE.Group();
  g.name = name;
  return g;
}

function sgBuildMirroredWingPoints(
  sign: 1 | -1,
  pts: readonly [number, number, number][],
): [number, number, number][] {
  const out: [number, number, number][] = [];
  for (let i = 0; i < pts.length; i++) {
    out.push([pts[i][0] * sign, pts[i][1], pts[i][2]]);
  }
  return out;
}

function sgUpdateSlotMaterials(
  slot: SpiritArsenalSlot,
  ph: SpiritArsenalPhaseState,
  t: number,
): void {
  const vis = clamp(ph.visibility, 0, 1);
  const charge = clamp(ph.charge, 0, 1);
  const pulse = 0.94 + 0.06 * Math.sin((t + slot.phaseOffset) * 3.8);
  const hdrBoost = (0.92 + 0.12 * charge) * pulse;

  setArsenalHDR(
    slot.primaryMat.color,
    slot.primaryRgb[0] * hdrBoost,
    slot.primaryRgb[1] * hdrBoost,
    slot.primaryRgb[2] * hdrBoost,
    1.68,
  );
  setArsenalHDR(
    slot.secondaryMat.color,
    slot.secondaryRgb[0] * hdrBoost,
    slot.secondaryRgb[1] * hdrBoost,
    slot.secondaryRgb[2] * hdrBoost,
    1.68,
  );

  slot.shadedMat.opacity = vis;
  slot.darkCoreMat.opacity = vis * 0.96;
  slot.primaryMat.opacity = clamp(vis * (0.82 + 0.14 * charge), 0, 0.96);
  slot.secondaryMat.opacity = clamp(vis * (0.76 + 0.18 * charge), 0, 0.94);
}

// ----------------------------------------------------------------------------
// 1. solar_phalanx_blades — 5 Sculpted Gilded Solar Greatswords + Pommel Halo
// ----------------------------------------------------------------------------

function buildSolarPhalanxSlot(ctx: SpiritArsenalBuildCtx): void {
  const bladeGeo = ctx.trackGeo(
    buildArsenalBladeGeo(0.96, 0.088, 0.026, 10, {
      fullerDepth: 0.28,
      baseFlare: 1.15,
    }),
  );
  const coreSpineGeo = ctx.trackGeo(
    buildArsenalBladeGeo(0.84, 0.044, 0.016, 8, {
      fullerDepth: 0.15,
    }),
  );
  const ricassoGeo = ctx.trackGeo(
    buildArsenalLoftGeo(SG_SOLAR_RICASSO_RINGS, 6, 0x8c5616, 0xdca434, {
      alignZ: true,
      metallicSpec: 0.36,
    }),
  );

  // Winged sunburst crossguard: primary swept pinions + upper quillon feathers
  const wingBasePts: readonly [number, number, number][] = [
    [0.022, 0.0, 0.0],
    [0.085, 0.008, 0.024],
    [0.152, 0.014, 0.056],
    [0.205, 0.006, 0.084],
    [0.236, -0.004, 0.058],
  ];
  const wingRadii: readonly number[] = [0.024, 0.022, 0.018, 0.012, 0.004];
  const wingShade = { baseHex: 0x8c5616, rimHex: 0xdca434, metallicSpec: 0.38 };
  const guardWingRGeo = ctx.trackGeo(
    buildArsenalTubeGeo(sgBuildMirroredWingPoints(1, wingBasePts), wingRadii, 4, {
      aspect: 1.45,
      shade: wingShade,
    }),
  );
  const guardWingLGeo = ctx.trackGeo(
    buildArsenalTubeGeo(sgBuildMirroredWingPoints(-1, wingBasePts), wingRadii, 4, {
      aspect: 1.45,
      shade: wingShade,
    }),
  );

  const featherBasePts: readonly [number, number, number][] = [
    [0.036, 0.0, 0.024],
    [0.092, 0.006, 0.068],
    [0.138, 0.004, 0.122],
    [0.156, 0.0, 0.150],
  ];
  const featherRadii: readonly number[] = [0.014, 0.012, 0.008, 0.003];
  const guardFeatherRGeo = ctx.trackGeo(
    buildArsenalTubeGeo(sgBuildMirroredWingPoints(1, featherBasePts), featherRadii, 4, {
      aspect: 1.35,
      shade: wingShade,
    }),
  );
  const guardFeatherLGeo = ctx.trackGeo(
    buildArsenalTubeGeo(sgBuildMirroredWingPoints(-1, featherBasePts), featherRadii, 4, {
      aspect: 1.35,
      shade: wingShade,
    }),
  );

  const guardJewelGeo = ctx.trackGeo(buildArsenalStarGeo(0.056, 0.024, 4, 0.028));
  const hiltGeo = ctx.trackGeo(
    buildArsenalLoftGeo(SG_SOLAR_HILT_RINGS, 8, 0x523414, 0xb8862e, {
      alignZ: true,
      metallicSpec: 0.34,
    }),
  );
  const pommelCapGeo = ctx.trackGeo(buildArsenalStarGeo(0.036, 0.018, 6, 0.024));

  const trailOuterGeo = ctx.trackGeo(
    buildArsenalLoftGeo(SG_SOLAR_TRAIL_OUTER_RINGS, 6, 0x8c5616, 0xdca434, {
      alignZ: true,
      bakeColor: false,
    }),
  );
  const trailInnerGeo = ctx.trackGeo(
    buildArsenalLoftGeo(SG_SOLAR_TRAIL_INNER_RINGS, 4, 0x8c5616, 0xdca434, {
      alignZ: true,
      bakeColor: false,
    }),
  );

  const weapons: THREE.Object3D[] = [];
  const trails: THREE.Object3D[] = [];

  for (let i = 0; i < SG_SOLAR_ANGLES.length; i++) {
    const pivot = sgNamedGroup(`sg_solar_weapon_pivot_${i}`);
    pivot.rotation.order = 'YXZ';

    const blade = sgNamedMesh(`sg_solar_blade_${i}`, bladeGeo, ctx.bladeMat);
    const coreSpine = sgNamedMesh(`sg_solar_blade_core_${i}`, coreSpineGeo, ctx.darkCoreMat);
    coreSpine.position.z = 0.02;

    const ricasso = sgNamedMesh(`sg_solar_ricasso_${i}`, ricassoGeo, ctx.shadedMat);
    const wingR = sgNamedMesh(`sg_solar_guard_wing_r_${i}`, guardWingRGeo, ctx.shadedMat);
    const wingL = sgNamedMesh(`sg_solar_guard_wing_l_${i}`, guardWingLGeo, ctx.shadedMat);
    const featherR = sgNamedMesh(`sg_solar_guard_feather_r_${i}`, guardFeatherRGeo, ctx.shadedMat);
    const featherL = sgNamedMesh(`sg_solar_guard_feather_l_${i}`, guardFeatherLGeo, ctx.shadedMat);

    const jewel = sgNamedMesh(`sg_solar_guard_jewel_${i}`, guardJewelGeo, ctx.primaryMat);
    jewel.position.z = 0.012;

    const hilt = sgNamedMesh(`sg_solar_hilt_${i}`, hiltGeo, ctx.shadedMat);
    const pommelCap = sgNamedMesh(`sg_solar_pommel_cap_${i}`, pommelCapGeo, ctx.secondaryMat);
    pommelCap.position.z = -0.305;

    const trailGroup = sgNamedGroup(`sg_solar_trail_group_${i}`);
    trailGroup.position.z = -0.25;
    trailGroup.visible = false;
    const trailOuter = sgNamedMesh(`sg_solar_trail_outer_${i}`, trailOuterGeo, ctx.primaryMat);
    const trailInner = sgNamedMesh(`sg_solar_trail_inner_${i}`, trailInnerGeo, ctx.secondaryMat);
    trailGroup.add(trailOuter, trailInner);

    pivot.add(
      blade,
      coreSpine,
      ricasso,
      wingR,
      wingL,
      featherR,
      featherL,
      jewel,
      hilt,
      pommelCap,
      trailGroup,
    );
    ctx.weaponsLayer.add(pivot);
    weapons.push(pivot);
    trails.push(trailGroup);
  }

  ctx.partLists.sgSolarWeapons = weapons;
  ctx.partLists.sgSolarTrails = trails;

  // Linking Engraved Pommel Halo Arc centered cleanly behind pommel tips at (0, 1.28, -0.92)
  const haloGroup = sgNamedGroup('sg_solar_halo_arc_group');
  haloGroup.position.set(0, SG_SOLAR_CENTER_Y, SG_SOLAR_HALO_Z);

  const haloOuterGeo = ctx.trackGeo(
    buildArsenalRingXYGeo(1.06, 1.16, 0.026, 28, {
      arcStart: Math.PI * 0.14,
      arcSpan: Math.PI * 0.72,
      scallopFreq: 10,
      scallopAmp: 0.018,
      shade: { baseHex: 0x8a5416, rimHex: 0xd8a034, metallicSpec: 0.38 },
    }),
  );
  const haloSpineGeo = ctx.trackGeo(
    buildArsenalRingXYGeo(1.04, 1.075, 0.018, 24, {
      arcStart: Math.PI * 0.15,
      arcSpan: Math.PI * 0.70,
    }),
  );
  const haloRuneGeo = ctx.trackGeo(
    buildArsenalRingXYGeo(1.00, 1.04, 0.014, 28, {
      arcStart: Math.PI * 0.15,
      arcSpan: Math.PI * 0.70,
      scallopFreq: 14,
      scallopAmp: 0.018,
    }),
  );
  const haloNodeGeo = ctx.trackGeo(
    buildArsenalStarGeo(0.068, 0.028, 8, 0.020, {
      shade: { baseHex: 0x8c5616, rimHex: 0xdca434, metallicSpec: 0.38 },
    }),
  );
  const haloPipGeo = ctx.trackGeo(buildArsenalStarGeo(0.032, 0.014, 4, 0.024));
  const haloApexGeo = ctx.trackGeo(
    buildArsenalStarGeo(0.115, 0.042, 8, 0.022, {
      shade: { baseHex: 0x945c18, rimHex: 0xe2ae3c, metallicSpec: 0.40 },
    }),
  );

  const haloOuter = sgNamedMesh('sg_solar_halo_outer', haloOuterGeo, ctx.shadedMat);
  const haloSpine = sgNamedMesh('sg_solar_halo_spine', haloSpineGeo, ctx.darkCoreMat);
  haloSpine.position.z = -0.008;
  const haloRune = sgNamedMesh('sg_solar_halo_rune', haloRuneGeo, ctx.primaryMat);
  haloRune.position.z = 0.005;

  const haloApex = sgNamedMesh('sg_solar_halo_apex', haloApexGeo, ctx.shadedMat);
  haloApex.position.set(0, 1.22, 0.012);
  haloGroup.add(haloOuter, haloSpine, haloRune, haloApex);

  for (let i = 0; i < SG_SOLAR_ANGLES.length; i++) {
    const a = SG_SOLAR_ANGLES[i];
    const nx = Math.sin(a) * 1.11;
    const ny = Math.cos(a) * 1.11;
    const socket = sgNamedMesh(`sg_solar_halo_socket_${i}`, haloNodeGeo, ctx.shadedMat);
    socket.position.set(nx, ny, 0.008);
    socket.rotation.z = -a;
    const pip = sgNamedMesh(`sg_solar_halo_pip_${i}`, haloPipGeo, ctx.secondaryMat);
    pip.position.set(nx, ny, 0.016);
    pip.rotation.z = -a;
    haloGroup.add(socket, pip);
  }

  ctx.crestLayer.add(haloGroup);
  ctx.parts.sgSolarHaloArc = haloGroup;

  // 6 Subtle Solar Motes gliding gently along the halo arc
  const moteGeo = ctx.trackGeo(buildArsenalStarGeo(0.042, 0.016, 4, 0.024));
  const motes: THREE.Object3D[] = [];
  for (let i = 0; i < SG_SOLAR_MOTE_COUNT; i++) {
    const mote = sgNamedMesh(
      `sg_solar_mote_${i}`,
      moteGeo,
      i % 2 === 0 ? ctx.primaryMat : ctx.secondaryMat,
    );
    ctx.motesLayer.add(mote);
    motes.push(mote);
  }
  ctx.partLists.sgSolarMotes = motes;
}

function animateSolarPhalanx(
  slot: SpiritArsenalSlot,
  ph: SpiritArsenalPhaseState,
  t: number,
): void {
  sgUpdateSlotMaterials(slot, ph, t);

  const lt = t + slot.phaseOffset;
  const weapons = slot.partLists.sgSolarWeapons;
  const trails = slot.partLists.sgSolarTrails;
  const count = SG_SOLAR_ANGLES.length;

  // Crescent fan radius envelope for manifest bloom & dissolve collapse
  let fanScale = 1.0;
  if (ph.phase === 'manifesting') {
    fanScale = lerp(0.62, 1.0, clamp(easeOutBack(ph.manifestU, 1.35), 0.1, 1.10));
  } else if (ph.phase === 'dissolving') {
    fanScale = lerp(1.0, 0.76, smoothstep(0, 1, ph.dissolveU));
  }

  for (let i = 0; i < count; i++) {
    const weapon = weapons[i];
    const trail = trails[i];
    if (!weapon) continue;

    const kin = evalWeaponKinematics(ph, i, count, slot.kinScratch);
    const fanAngle = SG_SOLAR_ANGLES[i];
    const sinA = Math.sin(fanAngle);
    const cosA = Math.cos(fanAngle);

    const diagSpread = smoothstep(0.45, 0.95, Math.abs(ph.aimYaw)) * kin.aimBlend;
    const radialBreath = Math.sin(lt * 1.75 + i * 0.92) * 0.024 * (1 - kin.aimBlend * 0.6);
    const r = SG_SOLAR_FAN_R * fanScale + radialBreath + 0.04 * diagSpread;
    const bobY = Math.sin(lt * 2.35 + i * 1.18) * 0.052 * (1 - kin.aimBlend * 0.65);

    const hoverYaw = fanAngle * 0.22 + Math.sin(lt * 1.45 + i * 1.05) * 0.038;
    const hoverPitch = -0.18 - 0.06 * cosA + Math.sin(lt * 1.9 + i * 0.85) * 0.032;
    const hoverRoll = -fanAngle * 0.62;

    const yaw = lerp(hoverYaw, ph.aimYaw, kin.aimBlend);
    const pitch = lerp(hoverPitch, ph.aimPitch, kin.aimBlend);
    const roll = lerp(hoverRoll, -fanAngle * 0.18, kin.aimBlend);

    const cp = Math.cos(pitch);
    const fwdX = Math.sin(yaw) * cp;
    const fwdY = -Math.sin(pitch);
    const fwdZ = Math.cos(yaw) * cp;

    const baseX = sinA * r + Math.sign(sinA) * 0.06 * diagSpread;
    const baseY = SG_SOLAR_CENTER_Y + cosA * r + bobY;
    const baseZ = SG_SOLAR_CENTER_Z + (1 - cosA) * 0.06;

    weapon.position.set(
      baseX + fwdX * kin.axialOffset,
      baseY + fwdY * kin.axialOffset,
      baseZ + fwdZ * kin.axialOffset,
    );
    weapon.rotation.set(pitch, yaw, roll);
    weapon.scale.setScalar(kin.scale);
    weapon.visible = kin.scale > 0.015;

    if (trail) {
      if (kin.trailScale > 0.02 && weapon.visible) {
        trail.visible = true;
        const tw = lerp(0.42, 1.18, kin.trailScale);
        const tz = lerp(0.24, 1.32, kin.trailScale);
        trail.scale.set(tw, tw, tz);
      } else {
        trail.visible = false;
      }
    }
  }

  // Engraved Pommel Halo Arc
  const halo = slot.parts.sgSolarHaloArc;
  if (halo) {
    let hScale = 1.0 + 0.018 * Math.sin(lt * 2.0) + 0.055 * ph.charge;
    if (ph.phase === 'manifesting') {
      hScale *= lerp(0.28, 1.0, clamp(easeOutBack(ph.manifestU, 1.4), 0.05, 1.12));
    } else if (ph.phase === 'dissolving') {
      hScale *= lerp(1.0, 0.36, smoothstep(0, 1, ph.dissolveU));
    }
    halo.position.set(
      0,
      SG_SOLAR_CENTER_Y + Math.sin(lt * 1.6) * 0.022,
      SG_SOLAR_HALO_Z + 0.016 * Math.sin(lt * 1.4) - 0.032 * ph.charge,
    );
    halo.rotation.set(0, 0, Math.sin(lt * 0.9) * 0.032);
    halo.scale.setScalar(Math.max(0.01, hScale));
    halo.visible = ph.visibility > 0.01;
  }

  // 6 Subtle Solar Motes gliding gently along the crescent halo arc (y = 1.88..2.86m)
  const motes = slot.partLists.sgSolarMotes;
  const moteEnv = ph.phase === 'manifesting'
    ? smoothstep(0.10, 0.85, ph.manifestU)
    : ph.phase === 'dissolving'
      ? 1 - smoothstep(0.0, 0.78, ph.dissolveU)
      : 1.0;

  if (motes) {
    for (let i = 0; i < motes.length; i++) {
      const mote = motes[i];
      const ang = Math.sin(lt * (0.54 + (i % 3) * 0.13) + i * 1.12) * 1.16;
      const rad = 0.96 + (i % 3) * 0.14 + 0.04 * Math.sin(lt * 2.6 + i * 1.3);
      const bob = Math.sin(lt * 3.1 + i * 1.7) * 0.035;
      mote.position.set(
        Math.sin(ang) * rad,
        SG_SOLAR_CENTER_Y + Math.cos(ang) * rad + bob,
        SG_SOLAR_HALO_Z + 0.06 + Math.cos(lt * 1.8 + i) * 0.045,
      );
      mote.rotation.set(0, 0, lt * (1.4 + (i % 2) * 0.6) + i);
      const ms = moteEnv * (0.78 + 0.24 * Math.sin(lt * 4.2 + i * 1.9)) * (1 + 0.28 * ph.charge);
      mote.scale.setScalar(Math.max(0.01, ms));
      mote.visible = ms > 0.02 && ph.visibility > 0.01;
    }
  }
}

// ----------------------------------------------------------------------------
// 2. glacial_crystal_swords — 6 Faceted Estocs, Snowflake Hilts & Frost Motes
// ----------------------------------------------------------------------------

function buildGlacialSwordsSlot(ctx: SpiritArsenalBuildCtx): void {
  const estocBladeGeo = ctx.trackGeo(
    buildArsenalBladeGeo(1.04, 0.054, 0.024, 10, {
      fullerDepth: 0.16,
      flatFaceted: true,
    }),
  );
  const cryoCoreGeo = ctx.trackGeo(
    buildArsenalBladeGeo(0.86, 0.028, 0.015, 8, {
      fullerDepth: 0.10,
      flatFaceted: true,
    }),
  );

  // Frosted Silver Snowflake-Crest Handguard + Cyan Hex-Star Inlay
  const frostShade = { baseHex: 0x2e587c, rimHex: 0x8cd6f8, metallicSpec: 0.40 };
  const snowflakeGuardGeo = ctx.trackGeo(
    buildArsenalStarGeo(0.145, 0.056, 6, 0.022, { shade: frostShade }),
  );
  const snowflakeInlayGeo = ctx.trackGeo(buildArsenalStarGeo(0.088, 0.036, 6, 0.025));

  // Crystalline parrying lugs sweeping forward from the snowflake guard
  const lugBasePts: readonly [number, number, number][] = [
    [0.044, 0.0, 0.015],
    [0.082, 0.0, 0.075],
    [0.098, 0.0, 0.148],
  ];
  const lugRadii: readonly number[] = [0.014, 0.010, 0.003];
  const lugRGeo = ctx.trackGeo(
    buildArsenalTubeGeo(sgBuildMirroredWingPoints(1, lugBasePts), lugRadii, 4, {
      aspect: 1.25,
      shade: { baseHex: 0x325e84, rimHex: 0x90daf8, metallicSpec: 0.40 },
    }),
  );
  const lugLGeo = ctx.trackGeo(
    buildArsenalTubeGeo(sgBuildMirroredWingPoints(-1, lugBasePts), lugRadii, 4, {
      aspect: 1.25,
      shade: { baseHex: 0x325e84, rimHex: 0x90daf8, metallicSpec: 0.40 },
    }),
  );

  // Slender frosted silver grip & pointed crystal pommel (z = 0..-0.28)
  const hiltGeo = ctx.trackGeo(
    buildArsenalLoftGeo(SG_GLACIAL_HILT_RINGS, 6, 0x284e70, 0x82cef4, {
      alignZ: true,
      metallicSpec: 0.38,
    }),
  );
  const pommelShardGeo = ctx.trackGeo(
    buildArsenalLoftGeo(SG_GLACIAL_POMMEL_SHARD_RINGS, 6, 0x2e587c, 0x8cd6f8, {
      alignZ: true,
      bakeColor: false,
    }),
  );

  // Chromatic frost launch-trail darts
  const trailOuterGeo = ctx.trackGeo(
    buildArsenalLoftGeo(SG_GLACIAL_TRAIL_OUTER_RINGS, 6, 0x2e587c, 0x8cd6f8, {
      alignZ: true,
      bakeColor: false,
    }),
  );
  const trailInnerGeo = ctx.trackGeo(
    buildArsenalLoftGeo(SG_GLACIAL_TRAIL_INNER_RINGS, 4, 0x2e587c, 0x8cd6f8, {
      alignZ: true,
      bakeColor: false,
    }),
  );

  const weapons: THREE.Object3D[] = [];
  const trails: THREE.Object3D[] = [];

  for (let i = 0; i < SG_GLACIAL_ANGLES.length; i++) {
    const pivot = sgNamedGroup(`sg_glacial_weapon_pivot_${i}`);
    pivot.rotation.order = 'YXZ';

    const blade = sgNamedMesh(`sg_glacial_blade_${i}`, estocBladeGeo, ctx.bladeMat);
    const cryoCore = sgNamedMesh(`sg_glacial_blade_core_${i}`, cryoCoreGeo, ctx.darkCoreMat);
    cryoCore.position.z = 0.02;

    const guard = sgNamedMesh(`sg_glacial_snowflake_guard_${i}`, snowflakeGuardGeo, ctx.shadedMat);
    const inlay = sgNamedMesh(`sg_glacial_snowflake_inlay_${i}`, snowflakeInlayGeo, ctx.primaryMat);
    inlay.position.z = 0.004;
    inlay.rotation.z = Math.PI / 6;

    const lugR = sgNamedMesh(`sg_glacial_lug_r_${i}`, lugRGeo, ctx.shadedMat);
    const lugL = sgNamedMesh(`sg_glacial_lug_l_${i}`, lugLGeo, ctx.shadedMat);

    const hilt = sgNamedMesh(`sg_glacial_hilt_${i}`, hiltGeo, ctx.shadedMat);
    const pommelShard = sgNamedMesh(
      `sg_glacial_pommel_crystal_${i}`,
      pommelShardGeo,
      ctx.secondaryMat,
    );
    pommelShard.position.z = -0.265;

    const trailGroup = sgNamedGroup(`sg_glacial_trail_group_${i}`);
    trailGroup.position.z = -0.26;
    trailGroup.visible = false;
    const trailOuter = sgNamedMesh(`sg_glacial_trail_outer_${i}`, trailOuterGeo, ctx.primaryMat);
    const trailInner = sgNamedMesh(`sg_glacial_trail_inner_${i}`, trailInnerGeo, ctx.secondaryMat);
    trailGroup.add(trailOuter, trailInner);

    pivot.add(
      blade,
      cryoCore,
      guard,
      inlay,
      lugR,
      lugL,
      hilt,
      pommelShard,
      trailGroup,
    );
    ctx.weaponsLayer.add(pivot);
    weapons.push(pivot);
    trails.push(trailGroup);
  }

  ctx.partLists.sgGlacialWeapons = weapons;
  ctx.partLists.sgGlacialTrails = trails;

  // Subtle Hexagonal Frost-Crest Halo + Rotating Snowflake Medallion at (0, 1.95, -0.76)
  const crestGroup = sgNamedGroup('sg_glacial_crest_group');
  crestGroup.position.set(0, SG_GLACIAL_CENTER_Y, SG_GLACIAL_HALO_Z);

  const haloOuterGeo = ctx.trackGeo(
    buildArsenalRingXYGeo(1.08, 1.18, 0.022, 12, {
      arcStart: Math.PI * 0.11,
      arcSpan: Math.PI * 0.78,
      scallopFreq: 6,
      scallopAmp: 0.045,
      shade: { baseHex: 0x2a5478, rimHex: 0x86d2f8, metallicSpec: 0.40 },
    }),
  );
  const haloRuneGeo = ctx.trackGeo(
    buildArsenalRingXYGeo(1.02, 1.055, 0.012, 12, {
      arcStart: Math.PI * 0.12,
      arcSpan: Math.PI * 0.76,
    }),
  );

  const haloOuter = sgNamedMesh('sg_glacial_halo_outer', haloOuterGeo, ctx.shadedMat);
  const haloRune = sgNamedMesh('sg_glacial_halo_rune', haloRuneGeo, ctx.secondaryMat);
  haloRune.position.z = 0.006;
  crestGroup.add(haloOuter, haloRune);

  // Small rotating hexagonal snowflake medallion at local (0, 0.39, 0) -> world (0, 1.95, -0.76)
  const medallionGroup = sgNamedGroup('sg_glacial_medallion_group');
  medallionGroup.position.set(0, 1.95 - SG_GLACIAL_CENTER_Y, 0.0);

  const medRingGeo = ctx.trackGeo(
    buildArsenalRingXYGeo(0.22, 0.27, 0.018, 6, {
      shade: frostShade,
    }),
  );
  const medStarGeo = ctx.trackGeo(
    buildArsenalStarGeo(0.24, 0.082, 6, 0.020, {
      shade: { baseHex: 0x2a5074, rimHex: 0x88d4f8, metallicSpec: 0.40 },
    }),
  );
  const medCoreGeo = ctx.trackGeo(buildArsenalStarGeo(0.11, 0.072, 6, 0.023));
  const medGlowGeo = ctx.trackGeo(buildArsenalStarGeo(0.155, 0.048, 6, 0.024));

  const medRing = sgNamedMesh('sg_glacial_medallion_ring', medRingGeo, ctx.shadedMat);
  const medStar = sgNamedMesh('sg_glacial_medallion_star', medStarGeo, ctx.shadedMat);
  const medCore = sgNamedMesh('sg_glacial_medallion_core', medCoreGeo, ctx.darkCoreMat);
  const medGlow = sgNamedMesh('sg_glacial_medallion_glow', medGlowGeo, ctx.primaryMat);
  medGlow.rotation.z = Math.PI / 6;

  medallionGroup.add(medRing, medStar, medCore, medGlow);
  crestGroup.add(medallionGroup);

  ctx.crestLayer.add(crestGroup);
  ctx.parts.sgGlacialCrest = crestGroup;
  ctx.parts.sgGlacialMedallion = medallionGroup;

  // 10 Orbiting Diamond Frost-Shard Motes (faceted beveled hexagonal bipyramids)
  const moteShadedGeo = ctx.trackGeo(
    buildArsenalLoftGeo(SG_GLACIAL_MOTE_SHARD_RINGS, 6, 0x30628c, 0x94e2ff, {
      metallicSpec: 0.42,
    }),
  );
  const moteGlowGeo = ctx.trackGeo(
    buildArsenalLoftGeo(SG_GLACIAL_MOTE_SHARD_RINGS, 6, 0x30628c, 0x94e2ff, {
      bakeColor: false,
    }),
  );

  const motes: THREE.Object3D[] = [];
  for (let i = 0; i < SG_GLACIAL_MOTE_COUNT; i++) {
    const mode = i % 3;
    const mote = sgNamedMesh(
      `sg_glacial_mote_${i}`,
      mode === 0 ? moteShadedGeo : moteGlowGeo,
      mode === 0 ? ctx.shadedMat : mode === 1 ? ctx.primaryMat : ctx.secondaryMat,
    );
    ctx.motesLayer.add(mote);
    motes.push(mote);
  }
  ctx.partLists.sgGlacialMotes = motes;
}

function animateGlacialSwords(
  slot: SpiritArsenalSlot,
  ph: SpiritArsenalPhaseState,
  t: number,
): void {
  sgUpdateSlotMaterials(slot, ph, t);

  const lt = t + slot.phaseOffset;
  const weapons = slot.partLists.sgGlacialWeapons;
  const trails = slot.partLists.sgGlacialTrails;
  const count = SG_GLACIAL_ANGLES.length;

  let fanScale = 1.0;
  if (ph.phase === 'manifesting') {
    fanScale = lerp(0.60, 1.0, clamp(easeOutBack(ph.manifestU, 1.45), 0.1, 1.12));
  } else if (ph.phase === 'dissolving') {
    fanScale = lerp(1.0, 0.74, smoothstep(0, 1, ph.dissolveU));
  }

  for (let i = 0; i < count; i++) {
    const weapon = weapons[i];
    const trail = trails[i];
    if (!weapon) continue;

    const kin = evalWeaponKinematics(ph, i, count, slot.kinScratch);
    const fanAngle = SG_GLACIAL_ANGLES[i];
    const sinA = Math.sin(fanAngle);
    const cosA = Math.cos(fanAngle);

    const diagSpread = smoothstep(0.45, 0.95, Math.abs(ph.aimYaw)) * kin.aimBlend;
    const radialBreath = Math.sin(lt * 1.9 + i * 0.88) * 0.022 * (1 - kin.aimBlend * 0.65);
    const r = SG_GLACIAL_FAN_R * fanScale + radialBreath + 0.04 * diagSpread;
    const bobY = Math.sin(lt * 2.55 + i * 1.04) * 0.048 * (1 - kin.aimBlend * 0.65);

    const hoverYaw = fanAngle * 0.24 + Math.sin(lt * 1.6 + i * 0.95) * 0.036;
    const hoverPitch = -0.16 - 0.07 * cosA + Math.sin(lt * 2.1 + i * 0.8) * 0.030;
    const hoverRoll = -fanAngle * 0.58 + Math.sin(lt * 1.2 + i) * 0.06;

    const yaw = lerp(hoverYaw, ph.aimYaw, kin.aimBlend);
    const pitch = lerp(hoverPitch, ph.aimPitch, kin.aimBlend);
    const roll = lerp(hoverRoll, -fanAngle * 0.15, kin.aimBlend);

    const cp = Math.cos(pitch);
    const fwdX = Math.sin(yaw) * cp;
    const fwdY = -Math.sin(pitch);
    const fwdZ = Math.cos(yaw) * cp;

    const baseX = sinA * r + Math.sign(sinA) * 0.06 * diagSpread;
    const baseY = SG_GLACIAL_CENTER_Y + cosA * r + bobY;
    const baseZ = SG_GLACIAL_CENTER_Z + (1 - cosA) * 0.07;

    weapon.position.set(
      baseX + fwdX * kin.axialOffset,
      baseY + fwdY * kin.axialOffset,
      baseZ + fwdZ * kin.axialOffset,
    );
    weapon.rotation.set(pitch, yaw, roll);
    weapon.scale.setScalar(kin.scale);
    weapon.visible = kin.scale > 0.015;

    if (trail) {
      if (kin.trailScale > 0.02 && weapon.visible) {
        trail.visible = true;
        const tw = lerp(0.38, 1.15, kin.trailScale);
        const tz = lerp(0.24, 1.36, kin.trailScale);
        trail.scale.set(tw, tw, tz);
      } else {
        trail.visible = false;
      }
    }
  }

  // Hexagonal Frost-Crest Halo & Rotating Medallion
  const crest = slot.parts.sgGlacialCrest;
  const medallion = slot.parts.sgGlacialMedallion;
  if (crest) {
    let cScale = 1.0 + 0.016 * Math.sin(lt * 2.2) + 0.052 * ph.charge;
    if (ph.phase === 'manifesting') {
      cScale *= lerp(0.26, 1.0, clamp(easeOutBack(ph.manifestU, 1.45), 0.05, 1.12));
    } else if (ph.phase === 'dissolving') {
      cScale *= lerp(1.0, 0.34, smoothstep(0, 1, ph.dissolveU));
    }
    crest.position.set(
      0,
      SG_GLACIAL_CENTER_Y + Math.sin(lt * 1.75) * 0.020,
      SG_GLACIAL_HALO_Z + 0.014 * Math.cos(lt * 1.5) - 0.030 * ph.charge,
    );
    crest.rotation.set(0, 0, Math.sin(lt * 0.85) * 0.028);
    crest.scale.setScalar(Math.max(0.01, cScale));
    crest.visible = ph.visibility > 0.01;
  }
  if (medallion) {
    medallion.rotation.set(0, 0, lt * (0.68 + 1.55 * ph.charge));
    const medPulse = 1.0 + 0.06 * Math.sin(lt * 3.2) + 0.14 * ph.charge;
    medallion.scale.setScalar(medPulse);
  }

  // 10 Orbiting Diamond Frost-Shard Motes along the crescent arc (y = 1.62..2.86m, minY >= 0.90m)
  const motes = slot.partLists.sgGlacialMotes;
  const moteEnv = ph.phase === 'manifesting'
    ? smoothstep(0.08, 0.84, ph.manifestU)
    : ph.phase === 'dissolving'
      ? 1 - smoothstep(0.0, 0.78, ph.dissolveU)
      : 1.0;

  if (motes) {
    for (let i = 0; i < motes.length; i++) {
      const mote = motes[i];
      const lane = i % 3;
      const ang = Math.sin(lt * (0.50 + (i % 4) * 0.11) + i * 0.82) * 1.30;
      const rad = 0.94 + lane * 0.17 + 0.038 * Math.sin(lt * 2.8 + i * 1.4);
      const bob = Math.sin(lt * 3.3 + i * 1.25) * 0.042;
      mote.position.set(
        Math.sin(ang) * rad,
        SG_GLACIAL_CENTER_Y + Math.cos(ang) * rad + bob,
        SG_GLACIAL_HALO_Z + 0.08 + Math.cos(lt * 1.9 + i * 0.9) * 0.055,
      );
      mote.rotation.set(
        lt * (0.9 + lane * 0.3) + i,
        lt * (1.4 + (i % 2) * 0.5) + i * 0.7,
        -ang,
      );
      const ms = moteEnv * (0.76 + 0.26 * Math.sin(lt * 4.0 + i * 1.5)) * (1 + 0.26 * ph.charge);
      mote.scale.setScalar(Math.max(0.01, ms));
      mote.visible = ms > 0.02 && ph.visibility > 0.01;
    }
  }
}

// ============================================================================
// 4B. Tempest Arc Drones & Nightlord Eclipse Daggers (Sculpted Formations)
// ============================================================================

const TN_TEMPEST_BRONZE_BASE = 0x4e4630;
const TN_TEMPEST_BRONZE_RIM = 0xc69e46;
const TN_TEMPEST_COBALT_BASE = 0x354260;

const TN_NIGHTLORD_OBSIDIAN_BASE = 0x1e142c;
const TN_NIGHTLORD_VIOLET_RIM = 0x9050e0;
const TN_NIGHTLORD_GUARD_RIM = 0x9654e4;

const TN_TEMPEST_CREST_Y = 1.78;
const TN_TEMPEST_CREST_Z = -0.72;

// 4 elevated flanking storm-turret stations (zero overlap, clean silhouette framing)
const TN_DRONE_STATIONS: readonly (readonly [number, number, number, number, number])[] = [
  [-1.18, 1.88, -0.45, 0.11, 0.22],
  [-0.62, 2.52, -0.62, 0.05, 0.10],
  [0.62, 2.52, -0.62, -0.05, -0.10],
  [1.18, 1.88, -0.45, -0.11, -0.22],
];

const TN_ECLIPSE_CENTER_Y = 1.76;
const TN_ECLIPSE_CENTER_Z = -0.68;

const TN_DAGGER_ARC_Y = 1.68;
const TN_DAGGER_ARC_Z = -0.46;
const TN_DAGGER_ARC_RADIUS = 1.22;

// 7 ritual dagger stations sweeping -78 deg .. +78 deg cleanly outside the eclipse crest (r <= 0.96m)
const TN_DAGGER_ANGLES: readonly number[] = [
  (-78 * Math.PI) / 180,
  (-52 * Math.PI) / 180,
  (-26 * Math.PI) / 180,
  0,
  (26 * Math.PI) / 180,
  (52 * Math.PI) / 180,
  (78 * Math.PI) / 180,
];

/** Populates axial Z UVs (v = 0 rear -> 1 tip) on lofted energy housings for the Fresnel shader. */
function tnApplyAxialZUVs(
  geo: THREE.BufferGeometry,
  minZ: number,
  maxZ: number,
): THREE.BufferGeometry {
  const pos = geo.getAttribute('position');
  const count = pos.count;
  const uv = new Float32Array(count * 2);
  const invSpan = maxZ > minZ + 1e-4 ? 1 / (maxZ - minZ) : 1;
  for (let i = 0; i < count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    uv[i * 2] = Math.atan2(y, x) / TAU + 0.5;
    uv[i * 2 + 1] = clamp((z - minZ) * invSpan, 0, 1);
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return geo;
}

/** Builds outer crescent spine polyline matching buildArsenalBladeGeo's crescent curvature. */
function tnBuildCrescentFiligreePoints(
  length: number,
  halfWidth: number,
  curveX: number,
  sideSign: number,
): [number, number, number][] {
  const pts: [number, number, number][] = [];
  const segs = 7;
  for (let i = 0; i <= segs; i++) {
    const v = lerp(0.03, 0.84, i / segs);
    const z = v * length;
    const wMul = v < 0.54
      ? lerp(1.0, 0.84, Math.max(0, v - 0.14) / 0.40)
      : lerp(0.84, 0.24, (v - 0.54) / 0.46);
    const ox = curveX * Math.sin(v * Math.PI * 0.85) * v;
    const edgeX = ox + sideSign * (halfWidth * wMul + 0.006);
    pts.push([edgeX, 0.003, z]);
  }
  return pts;
}

function buildTempestDronesSlot(ctx: SpiritArsenalBuildCtx): void {
  const drones: THREE.Object3D[] = [];
  const gyros: THREE.Object3D[] = [];
  const muzzleArcs: THREE.Object3D[] = [];
  const trails: THREE.Object3D[] = [];
  const motes: THREE.Object3D[] = [];

  // 1. Shared sculpted turret chassis, dark plasma core & Fresnel energy shell
  const chassisRings: readonly LoftRing[] = [
    { y: -0.26, rx: 0.030, rz: 0.028 },
    { y: -0.18, rx: 0.088, rz: 0.074, frontCrest: 0.014, backCrest: 0.014, sideFlare: 0.18 },
    { y: -0.05, rx: 0.134, rz: 0.114, frontCrest: 0.026, backCrest: 0.026, sideFlare: 0.24 },
    { y: 0.05, rx: 0.142, rz: 0.120, frontCrest: 0.030, backCrest: 0.030, sideFlare: 0.28 },
    { y: 0.17, rx: 0.110, rz: 0.092, frontCrest: 0.020, backCrest: 0.020, sideFlare: 0.18 },
    { y: 0.27, rx: 0.070, rz: 0.060, frontCrest: 0.012, backCrest: 0.012 },
    { y: 0.34, rx: 0.036, rz: 0.034 },
  ];
  const chassisGeo = ctx.trackGeo(
    buildArsenalLoftGeo(chassisRings, 8, TN_TEMPEST_BRONZE_BASE, TN_TEMPEST_BRONZE_RIM, {
      alignZ: true,
      aoStrength: 0.26,
      metallicSpec: 0.40,
    }),
  );

  // Recessed dark-indigo plasma muzzle-core nested cleanly inside the bronze chassis & collar bore
  const coreRings: readonly LoftRing[] = [
    { y: 0.14, rx: 0.028, rz: 0.026 },
    { y: 0.22, rx: 0.044, rz: 0.040 },
    { y: 0.30, rx: 0.042, rz: 0.038 },
    { y: 0.35, rx: 0.018, rz: 0.016 },
  ];
  const coreGeo = ctx.trackGeo(
    buildArsenalLoftGeo(coreRings, 8, TN_TEMPEST_COBALT_BASE, TN_TEMPEST_BRONZE_RIM, {
      alignZ: true,
      bakeColor: false,
    }),
  );

  // Tight translucent Fresnel rim aura + recessed plasma muzzle lens (necks inside collar innerR=0.056 so
  // bronze chassis & scalloped collar are NEVER occluded!)
  const energyRings: readonly LoftRing[] = [
    { y: -0.22, rx: 0.046, rz: 0.042 },
    { y: -0.04, rx: 0.144, rz: 0.122, frontCrest: 0.026, backCrest: 0.026, sideFlare: 0.22 },
    { y: 0.06, rx: 0.146, rz: 0.124, frontCrest: 0.028, backCrest: 0.028, sideFlare: 0.24 },
    { y: 0.18, rx: 0.106, rz: 0.088, frontCrest: 0.016, backCrest: 0.016 },
    { y: 0.23, rx: 0.046, rz: 0.044 },
    { y: 0.28, rx: 0.048, rz: 0.046 },
    { y: 0.36, rx: 0.024, rz: 0.022 },
  ];
  const energyGeo = ctx.trackGeo(
    tnApplyAxialZUVs(
      buildArsenalLoftGeo(energyRings, 8, TN_TEMPEST_COBALT_BASE, TN_TEMPEST_BRONZE_RIM, {
        alignZ: true,
        bakeColor: false,
      }),
      -0.22,
      0.36,
    ),
  );

  const collarGeo = ctx.trackGeo(
    buildArsenalRingXYGeo(0.056, 0.094, 0.018, 8, {
      scallopFreq: 4,
      scallopAmp: 0.08,
      shade: { baseHex: TN_TEMPEST_BRONZE_BASE, rimHex: TN_TEMPEST_BRONZE_RIM, metallicSpec: 0.42 },
    }),
  );

  const dorsalFinGeo = ctx.trackGeo(
    buildArsenalTubeGeo(
      [
        [0, 0.10, -0.18],
        [0, 0.16, -0.02],
        [0, 0.14, 0.14],
        [0, 0.09, 0.24],
      ],
      [0.010, 0.018, 0.015, 0.008],
      4,
      { aspect: 0.55 },
    ),
  );

  // 2. Twin swept lightning-conductor wings (left & right mirrored geometry)
  const wingGeoL = ctx.trackGeo(
    buildArsenalTubeGeo(
      [
        [-0.12, 0.01, 0.06],
        [-0.24, 0.045, -0.02],
        [-0.35, 0.018, -0.14],
        [-0.42, -0.035, -0.24],
      ],
      [0.034, 0.028, 0.021, 0.011],
      4,
      {
        aspect: 1.45,
        shade: { baseHex: TN_TEMPEST_COBALT_BASE, rimHex: TN_TEMPEST_BRONZE_RIM, metallicSpec: 0.36 },
      },
    ),
  );
  const wingGeoR = ctx.trackGeo(
    buildArsenalTubeGeo(
      [
        [0.12, 0.01, 0.06],
        [0.24, 0.045, -0.02],
        [0.35, 0.018, -0.14],
        [0.42, -0.035, -0.24],
      ],
      [0.034, 0.028, 0.021, 0.011],
      4,
      {
        aspect: 1.45,
        shade: { baseHex: TN_TEMPEST_COBALT_BASE, rimHex: TN_TEMPEST_BRONZE_RIM, metallicSpec: 0.36 },
      },
    ),
  );

  const subVaneGeoL = ctx.trackGeo(
    buildArsenalTubeGeo(
      [
        [-0.11, -0.045, 0.02],
        [-0.25, -0.062, -0.08],
        [-0.35, -0.082, -0.19],
      ],
      [0.020, 0.016, 0.008],
      4,
      {
        aspect: 1.30,
        shade: { baseHex: TN_TEMPEST_BRONZE_BASE, rimHex: TN_TEMPEST_BRONZE_RIM, metallicSpec: 0.38 },
      },
    ),
  );
  const subVaneGeoR = ctx.trackGeo(
    buildArsenalTubeGeo(
      [
        [0.11, -0.045, 0.02],
        [0.25, -0.062, -0.08],
        [0.35, -0.082, -0.19],
      ],
      [0.020, 0.016, 0.008],
      4,
      {
        aspect: 1.30,
        shade: { baseHex: TN_TEMPEST_BRONZE_BASE, rimHex: TN_TEMPEST_BRONZE_RIM, metallicSpec: 0.38 },
      },
    ),
  );

  const railGeoL = ctx.trackGeo(
    buildArsenalTubeGeo(
      [
        [-0.13, 0.024, 0.08],
        [-0.25, 0.062, 0.0],
        [-0.36, 0.032, -0.12],
        [-0.43, -0.022, -0.23],
      ],
      [0.011, 0.010, 0.008, 0.005],
      4,
    ),
  );
  const railGeoR = ctx.trackGeo(
    buildArsenalTubeGeo(
      [
        [0.13, 0.024, 0.08],
        [0.25, 0.062, 0.0],
        [0.36, 0.032, -0.12],
        [0.43, -0.022, -0.23],
      ],
      [0.011, 0.010, 0.008, 0.005],
      4,
    ),
  );

  const tipRings: readonly LoftRing[] = [
    { y: -0.032, rx: 0.005, rz: 0.005 },
    { y: 0.0, rx: 0.024, rz: 0.024 },
    { y: 0.044, rx: 0.004, rz: 0.004 },
  ];
  const insulatorTipGeo = ctx.trackGeo(
    buildArsenalLoftGeo(tipRings, 6, TN_TEMPEST_BRONZE_BASE, TN_TEMPEST_BRONZE_RIM, {
      alignZ: true,
      bakeColor: false,
    }),
  );

  // 3. Rotating gyroscope ring & inner cyan filament
  const gyroOuterGeo = ctx.trackGeo(
    buildArsenalRingXYGeo(0.18, 0.23, 0.018, 16, {
      scallopFreq: 4,
      scallopAmp: 0.07,
      shade: { baseHex: TN_TEMPEST_BRONZE_BASE, rimHex: TN_TEMPEST_BRONZE_RIM, metallicSpec: 0.42 },
    }),
  );
  const gyroInnerGeo = ctx.trackGeo(buildArsenalRingXYGeo(0.156, 0.178, 0.010, 16));
  const gyroNodeGeo = ctx.trackGeo(buildArsenalStarGeo(0.036, 0.016, 4, 0.016));

  // 4. Crackling dark-indigo + electric-cyan muzzle lightning prongs (9-10 forward-flowing fine zig-zag points)
  const prongRadii: readonly number[] = [
    0.0070, 0.0062, 0.0055, 0.0048, 0.0042, 0.0036, 0.0030, 0.0023, 0.0018, 0.0010,
  ];
  const muzzleProngAGeo = ctx.trackGeo(
    buildArsenalTubeGeo(
      [
        [-0.024, 0.016, 0.00],
        [-0.034, 0.026, 0.05],
        [-0.020, 0.014, 0.10],
        [-0.038, 0.028, 0.16],
        [-0.022, 0.012, 0.21],
        [-0.034, 0.022, 0.27],
        [-0.016, 0.009, 0.33],
        [-0.024, 0.014, 0.39],
        [-0.010, 0.006, 0.44],
        [-0.004, 0.002, 0.49],
      ],
      prongRadii,
      4,
    ),
  );
  const muzzleProngBGeo = ctx.trackGeo(
    buildArsenalTubeGeo(
      [
        [0.024, -0.016, 0.00],
        [0.032, -0.022, 0.06],
        [0.018, -0.012, 0.11],
        [0.036, -0.026, 0.17],
        [0.020, -0.010, 0.23],
        [0.032, -0.020, 0.29],
        [0.015, -0.008, 0.35],
        [0.022, -0.013, 0.40],
        [0.009, -0.005, 0.45],
        [0.003, -0.002, 0.49],
      ],
      prongRadii,
      4,
    ),
  );
  // Central bolt spine: dark-indigo core nested coaxially inside the primary lightning spark sheath
  const centerBoltPts: readonly [number, number, number][] = [
    [0.000, 0.000, 0.00],
    [0.008, 0.006, 0.06],
    [-0.007, 0.009, 0.12],
    [0.011, -0.006, 0.18],
    [-0.009, -0.008, 0.24],
    [0.008, 0.007, 0.30],
    [-0.006, 0.005, 0.36],
    [0.005, -0.004, 0.42],
    [0.000, 0.000, 0.48],
  ];
  const muzzleDarkCoreGeo = ctx.trackGeo(
    buildArsenalTubeGeo(
      centerBoltPts,
      [0.0056, 0.0049, 0.0043, 0.0037, 0.0031, 0.0025, 0.0019, 0.0014, 0.0008],
      4,
    ),
  );
  const muzzleSparkGeo = ctx.trackGeo(
    buildArsenalTubeGeo(
      centerBoltPts,
      [0.0080, 0.0070, 0.0060, 0.0051, 0.0042, 0.0034, 0.0026, 0.0019, 0.0011],
      4,
    ),
  );

  // 5. Rear chromatic plasma thruster dart (z = 0..-0.81 from tail at z = -0.24)
  const trailOuterGeo = ctx.trackGeo(
    buildArsenalTubeGeo(
      [
        [0, 0, 0.0],
        [0, 0, -0.22],
        [0, 0, -0.52],
        [0, 0, -0.81],
      ],
      [0.066, 0.048, 0.024, 0.004],
      6,
    ),
  );
  const trailInnerGeo = ctx.trackGeo(
    buildArsenalTubeGeo(
      [
        [0, 0, 0.0],
        [0, 0, -0.20],
        [0, 0, -0.56],
      ],
      [0.034, 0.022, 0.003],
      5,
    ),
  );
  const trailCoreGeo = ctx.trackGeo(
    buildArsenalTubeGeo(
      [
        [0, 0, 0.0],
        [0, 0, -0.42],
      ],
      [0.022, 0.003],
      4,
    ),
  );

  // Assemble the 4 storm-turret prisms
  for (let i = 0; i < TN_DRONE_STATIONS.length; i++) {
    const st = TN_DRONE_STATIONS[i];
    const pivot = new THREE.Group();
    pivot.name = `tn_tempest_drone_${i}`;
    pivot.rotation.order = 'YXZ';
    pivot.position.set(st[0], st[1], st[2]);

    const chassis = new THREE.Mesh(chassisGeo, ctx.shadedMat);
    chassis.name = `tn_tempest_drone_chassis_${i}`;

    const core = new THREE.Mesh(coreGeo, ctx.darkCoreMat);
    core.name = `tn_tempest_drone_core_${i}`;

    const energyShell = new THREE.Mesh(energyGeo, ctx.bladeMat);
    energyShell.name = `tn_tempest_drone_energy_shell_${i}`;

    const collar = new THREE.Mesh(collarGeo, ctx.shadedMat);
    collar.name = `tn_tempest_drone_collar_${i}`;
    collar.position.set(0, 0, 0.25);

    const dorsalFin = new THREE.Mesh(dorsalFinGeo, ctx.secondaryMat);
    dorsalFin.name = `tn_tempest_drone_dorsal_fin_${i}`;

    const wingL = new THREE.Mesh(wingGeoL, ctx.shadedMat);
    wingL.name = `tn_tempest_drone_wing_l_${i}`;
    const wingR = new THREE.Mesh(wingGeoR, ctx.shadedMat);
    wingR.name = `tn_tempest_drone_wing_r_${i}`;

    const subVaneL = new THREE.Mesh(subVaneGeoL, ctx.shadedMat);
    subVaneL.name = `tn_tempest_drone_subvane_l_${i}`;
    const subVaneR = new THREE.Mesh(subVaneGeoR, ctx.shadedMat);
    subVaneR.name = `tn_tempest_drone_subvane_r_${i}`;

    const railL = new THREE.Mesh(railGeoL, ctx.primaryMat);
    railL.name = `tn_tempest_drone_rail_l_${i}`;
    const railR = new THREE.Mesh(railGeoR, ctx.primaryMat);
    railR.name = `tn_tempest_drone_rail_r_${i}`;

    const tipL = new THREE.Mesh(insulatorTipGeo, ctx.secondaryMat);
    tipL.name = `tn_tempest_drone_tip_l_${i}`;
    tipL.position.set(-0.42, -0.035, -0.24);
    tipL.rotation.set(0.18, -0.48, 0);

    const tipR = new THREE.Mesh(insulatorTipGeo, ctx.secondaryMat);
    tipR.name = `tn_tempest_drone_tip_r_${i}`;
    tipR.position.set(0.42, -0.035, -0.24);
    tipR.rotation.set(0.18, 0.48, 0);

    // Gyroscope gimbal assembly
    const gyroGrp = new THREE.Group();
    gyroGrp.name = `tn_tempest_drone_gyro_${i}`;
    gyroGrp.position.set(0, 0, 0.04);

    const gyroOuter = new THREE.Mesh(gyroOuterGeo, ctx.shadedMat);
    gyroOuter.name = `tn_tempest_drone_gyro_outer_${i}`;
    const gyroInner = new THREE.Mesh(gyroInnerGeo, ctx.primaryMat);
    gyroInner.name = `tn_tempest_drone_gyro_inner_${i}`;

    const gyroNodeA = new THREE.Mesh(gyroNodeGeo, ctx.secondaryMat);
    gyroNodeA.name = `tn_tempest_drone_gyro_node_a_${i}`;
    gyroNodeA.position.set(0.205, 0, 0);
    const gyroNodeB = new THREE.Mesh(gyroNodeGeo, ctx.secondaryMat);
    gyroNodeB.name = `tn_tempest_drone_gyro_node_b_${i}`;
    gyroNodeB.position.set(-0.205, 0, 0);

    gyroGrp.add(gyroOuter, gyroInner, gyroNodeA, gyroNodeB);

    // Forward crackling muzzle arcs
    const muzzleGrp = new THREE.Group();
    muzzleGrp.name = `tn_tempest_drone_muzzle_arc_${i}`;
    muzzleGrp.position.set(0, 0, 0.28);

    const prongA = new THREE.Mesh(muzzleProngAGeo, ctx.primaryMat);
    prongA.name = `tn_tempest_drone_arc_prong_a_${i}`;
    const prongB = new THREE.Mesh(muzzleProngBGeo, ctx.primaryMat);
    prongB.name = `tn_tempest_drone_arc_prong_b_${i}`;
    const arcDark = new THREE.Mesh(muzzleDarkCoreGeo, ctx.darkCoreMat);
    arcDark.name = `tn_tempest_drone_arc_dark_${i}`;
    const arcSpark = new THREE.Mesh(muzzleSparkGeo, ctx.secondaryMat);
    arcSpark.name = `tn_tempest_drone_arc_spark_${i}`;
    muzzleGrp.add(prongA, prongB, arcDark, arcSpark);

    // Rear launch-recoil plasma trail
    const trailGrp = new THREE.Group();
    trailGrp.name = `tn_tempest_drone_trail_${i}`;
    trailGrp.position.set(0, 0, -0.24);
    trailGrp.visible = false;

    const trailOuter = new THREE.Mesh(trailOuterGeo, ctx.primaryMat);
    trailOuter.name = `tn_tempest_drone_trail_outer_${i}`;
    const trailInner = new THREE.Mesh(trailInnerGeo, ctx.secondaryMat);
    trailInner.name = `tn_tempest_drone_trail_inner_${i}`;
    const trailCore = new THREE.Mesh(trailCoreGeo, ctx.darkCoreMat);
    trailCore.name = `tn_tempest_drone_trail_core_${i}`;
    trailGrp.add(trailOuter, trailInner, trailCore);

    pivot.add(
      chassis,
      core,
      energyShell,
      collar,
      dorsalFin,
      wingL,
      wingR,
      subVaneL,
      subVaneR,
      railL,
      railR,
      tipL,
      tipR,
      gyroGrp,
      muzzleGrp,
      trailGrp,
    );
    ctx.weaponsLayer.add(pivot);

    drones.push(pivot);
    gyros.push(gyroGrp);
    muzzleArcs.push(muzzleGrp);
    trails.push(trailGrp);
  }

  // 6. Linking storm-bronze signal crescent command arc at (0, 1.78, -0.72)
  const crestGrp = new THREE.Group();
  crestGrp.name = 'tn_tempest_command_arc_group';
  crestGrp.position.set(0, TN_TEMPEST_CREST_Y, TN_TEMPEST_CREST_Z);

  const arcFrameGeo = ctx.trackGeo(
    buildArsenalRingXYGeo(0.54, 0.64, 0.020, 20, {
      arcStart: Math.PI * 0.14,
      arcSpan: Math.PI * 0.72,
      scallopFreq: 6,
      scallopAmp: 0.06,
      shade: { baseHex: TN_TEMPEST_BRONZE_BASE, rimHex: TN_TEMPEST_BRONZE_RIM, metallicSpec: 0.38 },
    }),
  );
  const arcFrame = new THREE.Mesh(arcFrameGeo, ctx.shadedMat);
  arcFrame.name = 'tn_tempest_command_arc_frame';

  const arcFilamentGeo = ctx.trackGeo(
    buildArsenalRingXYGeo(0.49, 0.534, 0.011, 20, {
      arcStart: Math.PI * 0.16,
      arcSpan: Math.PI * 0.68,
    }),
  );
  const arcFilament = new THREE.Mesh(arcFilamentGeo, ctx.primaryMat);
  arcFilament.name = 'tn_tempest_command_arc_filament';

  const apexGrp = new THREE.Group();
  apexGrp.name = 'tn_tempest_command_arc_apex_group';
  apexGrp.position.set(0, 0.60, 0.015);

  const apexStarGeo = ctx.trackGeo(buildArsenalStarGeo(0.11, 0.046, 4, 0.018));
  const apexStar = new THREE.Mesh(apexStarGeo, ctx.secondaryMat);
  apexStar.name = 'tn_tempest_command_arc_apex_star';

  const apexCoreGeo = ctx.trackGeo(buildArsenalStarGeo(0.064, 0.032, 4, 0.022));
  const apexCore = new THREE.Mesh(apexCoreGeo, ctx.darkCoreMat);
  apexCore.name = 'tn_tempest_command_arc_apex_core';
  apexGrp.add(apexStar, apexCore);

  const finialGeo = ctx.trackGeo(
    buildArsenalStarGeo(0.068, 0.030, 4, 0.016, {
      shade: { baseHex: TN_TEMPEST_BRONZE_BASE, rimHex: TN_TEMPEST_BRONZE_RIM },
    }),
  );
  const finialAngle = Math.PI * 0.14;
  const finialX = Math.cos(finialAngle) * 0.59;
  const finialY = Math.sin(finialAngle) * 0.59;

  const finialL = new THREE.Mesh(finialGeo, ctx.shadedMat);
  finialL.name = 'tn_tempest_command_arc_finial_l';
  finialL.position.set(-finialX, finialY, 0);
  const finialR = new THREE.Mesh(finialGeo, ctx.shadedMat);
  finialR.name = 'tn_tempest_command_arc_finial_r';
  finialR.position.set(finialX, finialY, 0);

  crestGrp.add(arcFrame, arcFilament, apexGrp, finialL, finialR);
  ctx.crestLayer.add(crestGrp);

  // 7. 6 orbiting capacitor spark motes
  const moteRings: readonly LoftRing[] = [
    { y: -0.052, rx: 0.004, rz: 0.004 },
    { y: 0.0, rx: 0.034, rz: 0.034 },
    { y: 0.052, rx: 0.004, rz: 0.004 },
  ];
  const moteGeo = ctx.trackGeo(
    buildArsenalLoftGeo(moteRings, 4, TN_TEMPEST_BRONZE_BASE, TN_TEMPEST_BRONZE_RIM, {
      bakeColor: false,
    }),
  );
  for (let m = 0; m < 6; m++) {
    const mote = new THREE.Mesh(moteGeo, m % 2 === 0 ? ctx.primaryMat : ctx.secondaryMat);
    mote.name = `tn_tempest_mote_${m}`;
    ctx.motesLayer.add(mote);
    motes.push(mote);
  }

  ctx.parts.tnTempestCrest = crestGrp;
  ctx.parts.tnTempestCrestApex = apexGrp;
  ctx.partLists.tnTempestDrones = drones;
  ctx.partLists.tnDroneGyros = gyros;
  ctx.partLists.tnMuzzleArcs = muzzleArcs;
  ctx.partLists.tnDroneTrails = trails;
  ctx.partLists.tnTempestMotes = motes;
}

function animateTempestDrones(
  slot: SpiritArsenalSlot,
  ph: SpiritArsenalPhaseState,
  t: number,
): void {
  const time = t + slot.phaseOffset;
  const vis = ph.visibility;

  // Material opacity & strictly clamped HDR (<= 1.66)
  slot.shadedMat.opacity = vis;
  slot.darkCoreMat.opacity = clamp(vis * 0.96, 0, 0.96);
  slot.primaryMat.opacity = clamp(vis * (0.82 + 0.14 * ph.charge), 0, 0.96);
  slot.secondaryMat.opacity = clamp(vis * (0.78 + 0.16 * ph.charge), 0, 0.94);

  const pGain = 0.92 + 0.14 * ph.charge + 0.05 * Math.sin(time * 11.0);
  const sGain = 0.90 + 0.15 * ph.charge + 0.05 * Math.cos(time * 9.5);
  setArsenalHDR(
    slot.primaryMat.color,
    slot.primaryRgb[0] * pGain,
    slot.primaryRgb[1] * pGain,
    slot.primaryRgb[2] * pGain,
    1.66,
  );
  setArsenalHDR(
    slot.secondaryMat.color,
    slot.secondaryRgb[0] * sGain,
    slot.secondaryRgb[1] * sGain,
    slot.secondaryRgb[2] * sGain,
    1.64,
  );

  const drones = slot.partLists.tnTempestDrones;
  const gyros = slot.partLists.tnDroneGyros;
  const muzzleArcs = slot.partLists.tnMuzzleArcs;
  const trails = slot.partLists.tnDroneTrails;
  const count = drones ? drones.length : 0;

  const spreadMul = ph.phase === 'manifesting'
    ? lerp(0.58, 1.0, easeOutExpo(ph.manifestU))
    : ph.phase === 'dissolving'
      ? lerp(1.0, 0.52, smoothstep(0, 1, ph.dissolveU))
      : 1.0;

  for (let i = 0; i < count; i++) {
    const drone = drones[i];
    const st = TN_DRONE_STATIONS[i];
    const k = evalWeaponKinematics(ph, i, count, slot.kinScratch);

    const bob = Math.sin(time * 2.55 + i * 1.48) * 0.058 * (1 - 0.55 * k.aimBlend);
    const swayX = Math.cos(time * 1.75 + i * 1.92) * 0.028 * (1 - 0.65 * k.aimBlend);

    const idleYaw = st[3] + Math.sin(time * 1.4 + i * 1.2) * 0.04;
    const idlePitch = -0.05 + Math.cos(time * 2.1 + i * 1.1) * 0.04;
    const yaw = lerp(idleYaw, ph.aimYaw, k.aimBlend);
    const pitch = lerp(idlePitch, ph.aimPitch, k.aimBlend);
    const roll = st[4] * (1 - 0.65 * k.aimBlend) + Math.sin(time * 2.8 + i * 1.7) * 0.06;

    const cosP = Math.cos(pitch);
    const fwdX = Math.sin(yaw) * cosP;
    const fwdY = -Math.sin(pitch);
    const fwdZ = Math.cos(yaw) * cosP;

    const diagSpread = smoothstep(0.45, 0.95, Math.abs(ph.aimYaw)) * k.aimBlend;
    const spreadX = Math.sign(st[0]) * 0.06 * diagSpread;
    const spreadY = (i === 1 || i === 2 ? 0.04 : 0.0) * diagSpread;

    // Keep ground clearance strictly >= 0.70m across every phase and aim pitch
    const px = st[0] * spreadMul + swayX + spreadX + fwdX * k.axialOffset;
    const py = Math.max(1.22, lerp(2.14, st[1], spreadMul) + bob + spreadY + fwdY * k.axialOffset);
    const pz = lerp(TN_TEMPEST_CREST_Z, st[2], spreadMul) + fwdZ * k.axialOffset;

    drone.position.set(px, py, pz);
    drone.rotation.set(pitch, yaw, roll);
    drone.scale.setScalar(Math.max(0.001, k.scale));

    // Rapid spinning inner gyroscope gimbal
    const gyro = gyros[i];
    if (gyro) {
      const spinRate = 4.2 + 7.5 * ph.charge + (k.trailScale > 0.05 ? 4.0 : 0);
      const tiltX = 0.52 + 0.16 * Math.sin(time * 2.4 + i * 1.3);
      const tiltY = 0.36 * Math.cos(time * 2.1 + i * 1.7);
      gyro.rotation.set(tiltX, tiltY, time * spinRate * (i % 2 === 0 ? 1 : -1) + i * 0.9);
    }

    // Crackling muzzle arcs: slender electric tremble during hover, blazing forward surge on volley
    const arc = muzzleArcs[i];
    if (arc) {
      const jitter = Math.sin(time * 29.0 + i * 3.7);
      const jitter2 = Math.cos(time * 23.0 + i * 5.1);
      const surge = k.trailScale;
      const arcScaleXY = (0.78 + 0.16 * Math.abs(jitter) + 0.42 * surge) * (0.45 + 0.55 * vis);
      const arcScaleZ = (0.64 + 0.18 * Math.abs(jitter2) + 0.88 * surge) * (0.45 + 0.55 * vis);
      arc.scale.set(arcScaleXY, arcScaleXY, arcScaleZ);
      arc.rotation.set(jitter * 0.06, jitter2 * 0.06, time * 14.0 + i * 1.5);
      arc.visible = k.scale > 0.12 && vis > 0.05;
    }

    // Rear plasma thruster recoil trail
    const trail = trails[i];
    if (trail) {
      if (k.trailScale > 0.02 && vis > 0.05) {
        trail.visible = true;
        const w = 0.65 + 0.55 * k.trailScale;
        const len = 0.30 + 1.15 * k.trailScale;
        trail.scale.set(w, w, len);
      } else {
        trail.visible = false;
      }
    }
  }

  // Command crescent arc subtle pulse & manifest/dissolve scale
  const crest = slot.parts.tnTempestCrest;
  if (crest) {
    const crestScale = ph.phase === 'manifesting'
      ? clamp(easeOutBack(ph.manifestU, 1.5), 0.02, 1.08)
      : ph.phase === 'dissolving'
        ? lerp(1.0, 0.14, smoothstep(0, 1, ph.dissolveU))
        : 1.0 + 0.04 * ph.charge + 0.018 * Math.sin(time * 3.2);
    crest.position.set(
      0,
      TN_TEMPEST_CREST_Y + Math.sin(time * 2.1) * 0.032,
      TN_TEMPEST_CREST_Z - 0.04 * ph.charge,
    );
    crest.rotation.set(0.06 * ph.aimPitch, 0.18 * ph.aimYaw, Math.sin(time * 1.5) * 0.04);
    crest.scale.setScalar(Math.max(0.001, crestScale));
  }

  const apex = slot.parts.tnTempestCrestApex;
  if (apex) {
    apex.rotation.z = time * (2.6 + 4.2 * ph.charge);
    const apS = 0.92 + 0.24 * ph.charge + 0.08 * Math.sin(time * 8.0);
    apex.scale.setScalar(apS);
  }

  // 6 orbiting capacitor spark motes (y strictly in 1.48..2.68m)
  const motes = slot.partLists.tnTempestMotes;
  if (motes) {
    const env = ph.phase === 'manifesting'
      ? smoothstep(0.15, 0.9, ph.manifestU)
      : ph.phase === 'dissolving'
        ? 1 - smoothstep(0, 0.85, ph.dissolveU)
        : 1.0;
    for (let m = 0; m < motes.length; m++) {
      const mote = motes[m];
      const ang = time * (1.55 + 1.25 * ph.charge) + (m / motes.length) * TAU;
      const rX = (0.94 + 0.24 * Math.sin(time * 2.4 + m * 1.3)) * spreadMul;
      const rY = (0.44 + 0.12 * Math.cos(time * 2.9 + m * 1.7)) * spreadMul;
      const mx = Math.cos(ang) * rX;
      const my = 2.08 + Math.sin(ang) * rY;
      const mz = -0.56 + Math.sin(ang * 2.0 + m) * 0.18;
      mote.position.set(mx, my, mz);
      mote.rotation.set(time * 3.8 + m, time * 4.4 + m * 0.7, ang);
      const ms = (0.72 + 0.34 * Math.sin(time * 9.0 + m * 2.1) + 0.25 * ph.charge) * env;
      mote.scale.setScalar(Math.max(0.001, ms));
      mote.visible = ms > 0.02 && vis > 0.04;
    }
  }
}

function buildNightlordDaggersSlot(ctx: SpiritArsenalBuildCtx): void {
  const daggers: THREE.Object3D[] = [];
  const trails: THREE.Object3D[] = [];
  const motes: THREE.Object3D[] = [];

  // 1. Sculpted Dark-Obsidian Eclipse Crest Ring at (0, 1.76, -0.68) with slender HDR filigree & monolith clearance
  const crestGrp = new THREE.Group();
  crestGrp.name = 'tn_nightlord_eclipse_crest_group';
  crestGrp.position.set(0, TN_ECLIPSE_CENTER_Y, TN_ECLIPSE_CENTER_Z);

  const darkSunGeo = ctx.trackGeo(buildArsenalRingXYGeo(0.32, 0.48, 0.028, 24));
  const darkSun = new THREE.Mesh(darkSunGeo, ctx.darkCoreMat);
  darkSun.name = 'tn_nightlord_eclipse_dark_sun_ring';

  const innerBezelGeo = ctx.trackGeo(
    buildArsenalRingXYGeo(0.27, 0.33, 0.020, 24, {
      shade: {
        baseHex: TN_NIGHTLORD_OBSIDIAN_BASE,
        rimHex: TN_NIGHTLORD_VIOLET_RIM,
        metallicSpec: 0.38,
      },
    }),
  );
  const innerBezel = new THREE.Mesh(innerBezelGeo, ctx.shadedMat);
  innerBezel.name = 'tn_nightlord_eclipse_inner_bezel';

  // Sculpted dark-obsidian beveled crown ring replacing bulky flat unshaded pastel slabs
  const outerObsidianGeo = ctx.trackGeo(
    buildArsenalRingXYGeo(0.47, 0.60, 0.024, 24, {
      scallopFreq: 8,
      scallopAmp: 0.022,
      shade: {
        baseHex: TN_NIGHTLORD_OBSIDIAN_BASE,
        rimHex: TN_NIGHTLORD_VIOLET_RIM,
        metallicSpec: 0.40,
      },
    }),
  );
  const outerObsidian = new THREE.Mesh(outerObsidianGeo, ctx.shadedMat);
  outerObsidian.name = 'tn_nightlord_eclipse_outer_obsidian_ring';

  // 4 slender (0.034m) HDR amethyst inner corona filigree arcs (r = 0.616..0.650)
  const coronaGrp = new THREE.Group();
  coronaGrp.name = 'tn_nightlord_eclipse_corona_group';
  const coronaSegGeo = ctx.trackGeo(
    buildArsenalRingXYGeo(0.616, 0.650, 0.011, 10, {
      arcStart: -Math.PI * 0.19,
      arcSpan: Math.PI * 0.38,
    }),
  );
  for (let s = 0; s < 4; s++) {
    const seg = new THREE.Mesh(coronaSegGeo, ctx.primaryMat);
    seg.name = `tn_nightlord_eclipse_corona_seg_${s}`;
    seg.rotation.z = s * (Math.PI * 0.5);
    coronaGrp.add(seg);
  }

  // 4 slender (0.030m) HDR eclipse-gold outer filigree arcs (r = 0.715..0.745 <= 0.77m) cleanly clearing monolith roots (r >= 0.80m)
  const flareGrp = new THREE.Group();
  flareGrp.name = 'tn_nightlord_eclipse_flare_group';
  const flareSegGeo = ctx.trackGeo(
    buildArsenalRingXYGeo(0.715, 0.745, 0.010, 10, {
      arcStart: -Math.PI * 0.17,
      arcSpan: Math.PI * 0.34,
    }),
  );
  for (let s = 0; s < 4; s++) {
    const seg = new THREE.Mesh(flareSegGeo, ctx.secondaryMat);
    seg.name = `tn_nightlord_eclipse_flare_seg_${s}`;
    seg.rotation.z = s * (Math.PI * 0.5) + Math.PI * 0.25;
    flareGrp.add(seg);
  }

  const monolithRings: readonly LoftRing[] = [
    { y: 0.80, rx: 0.046, rz: 0.020 },
    { y: 0.85, rx: 0.052, rz: 0.024, frontCrest: 0.008, backCrest: 0.008 },
    { y: 0.90, rx: 0.032, rz: 0.018 },
    { y: 0.94, rx: 0.008, rz: 0.007 },
  ];
  const monolithGeo = ctx.trackGeo(
    buildArsenalLoftGeo(monolithRings, 6, TN_NIGHTLORD_OBSIDIAN_BASE, TN_NIGHTLORD_VIOLET_RIM, {
      aoStrength: 0.26,
      metallicSpec: 0.38,
    }),
  );
  for (let m = 0; m < 4; m++) {
    const tab = new THREE.Mesh(monolithGeo, ctx.shadedMat);
    tab.name = `tn_nightlord_eclipse_monolith_${m}`;
    tab.rotation.z = m * (Math.PI * 0.5) + Math.PI * 0.25;
    flareGrp.add(tab);
  }

  crestGrp.add(darkSun, innerBezel, outerObsidian, coronaGrp, flareGrp);
  ctx.crestLayer.add(crestGrp);

  // 2. Shared sculpted ritual crescent dagger geometries (left-curved & right-curved blades)
  const bladeGeoL = ctx.trackGeo(
    buildArsenalBladeGeo(0.76, 0.062, 0.020, 10, {
      curveX: -0.13,
      fullerDepth: 0.24,
      taperStart: 0.54,
      baseFlare: 1.12,
    }),
  );
  const bladeGeoR = ctx.trackGeo(
    buildArsenalBladeGeo(0.76, 0.062, 0.020, 10, {
      curveX: 0.13,
      fullerDepth: 0.24,
      taperStart: 0.54,
      baseFlare: 1.12,
    }),
  );

  const coreGeoL = ctx.trackGeo(
    buildArsenalBladeGeo(0.64, 0.032, 0.013, 8, {
      curveX: -0.10,
      fullerDepth: 0.16,
      taperStart: 0.56,
    }),
  );
  const coreGeoR = ctx.trackGeo(
    buildArsenalBladeGeo(0.64, 0.032, 0.013, 8, {
      curveX: 0.10,
      fullerDepth: 0.16,
      taperStart: 0.56,
    }),
  );

  const filigreeGeoL = ctx.trackGeo(
    buildArsenalTubeGeo(
      tnBuildCrescentFiligreePoints(0.76, 0.062, -0.13, -1),
      [0.011, 0.010, 0.009, 0.008, 0.007, 0.006, 0.004, 0.002],
      4,
    ),
  );
  const filigreeGeoR = ctx.trackGeo(
    buildArsenalTubeGeo(
      tnBuildCrescentFiligreePoints(0.76, 0.062, 0.13, 1),
      [0.011, 0.010, 0.009, 0.008, 0.007, 0.006, 0.004, 0.002],
      4,
    ),
  );

  const guardGeo = ctx.trackGeo(
    buildArsenalTubeGeo(
      [
        [-0.13, 0.0, 0.072],
        [-0.088, 0.004, 0.026],
        [-0.042, 0.006, -0.006],
        [0.0, 0.006, -0.016],
        [0.042, 0.006, -0.006],
        [0.088, 0.004, 0.026],
        [0.13, 0.0, 0.072],
      ],
      [0.008, 0.016, 0.022, 0.024, 0.022, 0.016, 0.008],
      4,
      {
        aspect: 1.25,
        shade: {
          baseHex: TN_NIGHTLORD_OBSIDIAN_BASE,
          rimHex: TN_NIGHTLORD_GUARD_RIM,
          metallicSpec: 0.38,
        },
      },
    ),
  );

  const guardCollarGeo = ctx.trackGeo(buildArsenalStarGeo(0.036, 0.018, 4, 0.016));

  const gripRings: readonly LoftRing[] = [
    { y: -0.22, rx: 0.022, rz: 0.019 },
    { y: -0.15, rx: 0.018, rz: 0.015 },
    { y: -0.08, rx: 0.021, rz: 0.017 },
    { y: 0.0, rx: 0.026, rz: 0.022 },
  ];
  const gripGeo = ctx.trackGeo(
    buildArsenalLoftGeo(gripRings, 6, TN_NIGHTLORD_OBSIDIAN_BASE, TN_NIGHTLORD_GUARD_RIM, {
      alignZ: true,
      aoStrength: 0.28,
      metallicSpec: 0.34,
    }),
  );

  // Shaded pommel collar cap flush at grip butt (z = -0.22) + slim pommel ring seated into z = -0.215..-0.283
  const pommelCollarRings: readonly LoftRing[] = [
    { y: -0.236, rx: 0.016, rz: 0.014 },
    { y: -0.222, rx: 0.028, rz: 0.024, sideFlare: 0.16 },
    { y: -0.206, rx: 0.024, rz: 0.020 },
  ];
  const pommelCollarGeo = ctx.trackGeo(
    buildArsenalLoftGeo(pommelCollarRings, 6, TN_NIGHTLORD_OBSIDIAN_BASE, TN_NIGHTLORD_GUARD_RIM, {
      alignZ: true,
      aoStrength: 0.26,
      metallicSpec: 0.40,
    }),
  );

  const pommelGeo = ctx.trackGeo(buildArsenalRingXYGeo(0.018, 0.034, 0.009, 14));
  pommelGeo.rotateY(Math.PI * 0.5);
  pommelGeo.computeVertexNormals();

  // Crimson-amethyst + gold launch trail (z = 0..-0.84 from hilt rear z = -0.24)
  const daggerTrailOuterGeo = ctx.trackGeo(
    buildArsenalTubeGeo(
      [
        [0, 0, 0.0],
        [0, 0, -0.24],
        [0, 0, -0.56],
        [0, 0, -0.84],
      ],
      [0.054, 0.040, 0.020, 0.003],
      5,
    ),
  );
  const daggerTrailInnerGeo = ctx.trackGeo(
    buildArsenalTubeGeo(
      [
        [0, 0, 0.0],
        [0, 0, -0.22],
        [0, 0, -0.58],
      ],
      [0.028, 0.018, 0.003],
      4,
    ),
  );
  const daggerTrailCoreGeo = ctx.trackGeo(
    buildArsenalTubeGeo(
      [
        [0, 0, 0.0],
        [0, 0, -0.44],
      ],
      [0.018, 0.002],
      4,
    ),
  );

  // Assemble the 7 crescent-curved ritual daggers
  for (let i = 0; i < TN_DAGGER_ANGLES.length; i++) {
    const a = TN_DAGGER_ANGLES[i];
    const isLeft = i < 3;

    const pivot = new THREE.Group();
    pivot.name = `tn_nightlord_dagger_${i}`;
    pivot.rotation.order = 'YXZ';
    pivot.position.set(
      Math.sin(a) * TN_DAGGER_ARC_RADIUS,
      TN_DAGGER_ARC_Y + Math.cos(a) * TN_DAGGER_ARC_RADIUS,
      TN_DAGGER_ARC_Z,
    );

    const blade = new THREE.Mesh(isLeft ? bladeGeoL : bladeGeoR, ctx.bladeMat);
    blade.name = `tn_nightlord_dagger_blade_${i}`;

    const core = new THREE.Mesh(isLeft ? coreGeoL : coreGeoR, ctx.darkCoreMat);
    core.name = `tn_nightlord_dagger_core_${i}`;

    const filigree = new THREE.Mesh(isLeft ? filigreeGeoL : filigreeGeoR, ctx.secondaryMat);
    filigree.name = `tn_nightlord_dagger_filigree_${i}`;

    const guard = new THREE.Mesh(guardGeo, ctx.shadedMat);
    guard.name = `tn_nightlord_dagger_guard_${i}`;

    const collar = new THREE.Mesh(guardCollarGeo, ctx.secondaryMat);
    collar.name = `tn_nightlord_dagger_collar_${i}`;
    collar.position.set(0, 0, 0.012);

    const grip = new THREE.Mesh(gripGeo, ctx.shadedMat);
    grip.name = `tn_nightlord_dagger_grip_${i}`;

    const pommelCollar = new THREE.Mesh(pommelCollarGeo, ctx.shadedMat);
    pommelCollar.name = `tn_nightlord_dagger_pommel_collar_${i}`;

    const pommel = new THREE.Mesh(pommelGeo, ctx.secondaryMat);
    pommel.name = `tn_nightlord_dagger_pommel_${i}`;
    pommel.position.set(0, 0, -0.249);

    const trailGrp = new THREE.Group();
    trailGrp.name = `tn_nightlord_dagger_trail_${i}`;
    trailGrp.position.set(0, 0, -0.24);
    trailGrp.visible = false;

    const trailOuter = new THREE.Mesh(daggerTrailOuterGeo, ctx.primaryMat);
    trailOuter.name = `tn_nightlord_dagger_trail_outer_${i}`;
    const trailInner = new THREE.Mesh(daggerTrailInnerGeo, ctx.secondaryMat);
    trailInner.name = `tn_nightlord_dagger_trail_inner_${i}`;
    const trailCore = new THREE.Mesh(daggerTrailCoreGeo, ctx.darkCoreMat);
    trailCore.name = `tn_nightlord_dagger_trail_core_${i}`;
    trailGrp.add(trailOuter, trailInner, trailCore);

    pivot.add(blade, core, filigree, guard, collar, grip, pommelCollar, pommel, trailGrp);
    ctx.weaponsLayer.add(pivot);

    daggers.push(pivot);
    trails.push(trailGrp);
  }

  // 3. 8 orbiting obsidian ash-motes
  const shardRings: readonly LoftRing[] = [
    { y: -0.056, rx: 0.004, rz: 0.004 },
    { y: -0.012, rx: 0.030, rz: 0.022 },
    { y: 0.024, rx: 0.024, rz: 0.018 },
    { y: 0.062, rx: 0.003, rz: 0.003 },
  ];
  const shardShadedGeo = ctx.trackGeo(
    buildArsenalLoftGeo(shardRings, 5, TN_NIGHTLORD_OBSIDIAN_BASE, TN_NIGHTLORD_VIOLET_RIM, {
      aoStrength: 0.24,
      metallicSpec: 0.36,
    }),
  );
  const shardGlowGeo = ctx.trackGeo(
    buildArsenalLoftGeo(shardRings, 5, TN_NIGHTLORD_OBSIDIAN_BASE, TN_NIGHTLORD_VIOLET_RIM, {
      bakeColor: false,
    }),
  );
  for (let m = 0; m < 8; m++) {
    const mat = m % 3 === 0 ? ctx.shadedMat : m % 3 === 1 ? ctx.primaryMat : ctx.secondaryMat;
    const geo = m % 3 === 0 ? shardShadedGeo : shardGlowGeo;
    const mote = new THREE.Mesh(geo, mat);
    mote.name = `tn_nightlord_mote_${m}`;
    ctx.motesLayer.add(mote);
    motes.push(mote);
  }

  ctx.parts.tnEclipseCrest = crestGrp;
  ctx.parts.tnEclipseCorona = coronaGrp;
  ctx.parts.tnEclipseFlare = flareGrp;
  ctx.partLists.tnNightlordDaggers = daggers;
  ctx.partLists.tnDaggerTrails = trails;
  ctx.partLists.tnVoidMotes = motes;
}

function animateNightlordDaggers(
  slot: SpiritArsenalSlot,
  ph: SpiritArsenalPhaseState,
  t: number,
): void {
  const time = t + slot.phaseOffset;
  const vis = ph.visibility;

  // Material opacity & strictly clamped HDR (<= 1.66)
  slot.shadedMat.opacity = vis;
  slot.darkCoreMat.opacity = clamp(vis * 0.96, 0, 0.96);
  slot.primaryMat.opacity = clamp(vis * (0.80 + 0.16 * ph.charge), 0, 0.96);
  slot.secondaryMat.opacity = clamp(vis * (0.76 + 0.16 * ph.charge), 0, 0.94);

  const pGain = 0.90 + 0.16 * ph.charge + 0.04 * Math.sin(time * 7.5);
  const sGain = 0.88 + 0.16 * ph.charge + 0.04 * Math.cos(time * 6.5);
  setArsenalHDR(
    slot.primaryMat.color,
    slot.primaryRgb[0] * pGain,
    slot.primaryRgb[1] * pGain,
    slot.primaryRgb[2] * pGain,
    1.66,
  );
  setArsenalHDR(
    slot.secondaryMat.color,
    slot.secondaryRgb[0] * sGain,
    slot.secondaryRgb[1] * sGain,
    slot.secondaryRgb[2] * sGain,
    1.64,
  );

  // Dark-Sun Eclipse Crest counter-rotation & phase scaling
  const crest = slot.parts.tnEclipseCrest;
  const corona = slot.parts.tnEclipseCorona;
  const flare = slot.parts.tnEclipseFlare;

  if (crest) {
    // Tighter ~0.84x eclipse crest scale so the 7 curved ritual daggers shine as the hero swarm
    const baseCrestScale = ph.phase === 'manifesting'
      ? clamp(easeOutBack(ph.manifestU, 1.6), 0.02, 1.10)
      : ph.phase === 'dissolving'
        ? lerp(1.0, 0.12, smoothstep(0, 1, ph.dissolveU))
        : 1.0 + 0.05 * ph.charge + 0.018 * Math.sin(time * 2.2);
    const crestScale = baseCrestScale * 0.84;
    crest.position.set(
      0,
      TN_ECLIPSE_CENTER_Y + Math.sin(time * 1.8) * 0.036,
      TN_ECLIPSE_CENTER_Z - 0.05 * ph.charge,
    );
    crest.rotation.set(0.05 * ph.aimPitch, 0.14 * ph.aimYaw, 0);
    crest.scale.setScalar(Math.max(0.001, crestScale));
  }
  if (corona) {
    corona.rotation.z = -time * (0.68 + 1.35 * ph.charge);
  }
  if (flare) {
    flare.rotation.z = time * (0.52 + 1.05 * ph.charge);
  }

  // 7 crescent-curved ritual daggers with staggered volley choreography
  const daggers = slot.partLists.tnNightlordDaggers;
  const trails = slot.partLists.tnDaggerTrails;
  const count = daggers ? daggers.length : 0;

  // Fan outward during manifest, contract smoothly inward into the dark-sun eclipse during dissolve
  const fanFrac = ph.phase === 'manifesting'
    ? lerp(0.55, 1.0, easeOutExpo(ph.manifestU))
    : ph.phase === 'dissolving'
      ? lerp(1.0, 0.50, smoothstep(0, 1, ph.dissolveU))
      : 1.0;

  for (let i = 0; i < count; i++) {
    const dagger = daggers[i];
    const baseAngle = TN_DAGGER_ANGLES[i];
    const k = evalWeaponKinematics(ph, i, count, slot.kinScratch);

    const diagSpread = smoothstep(0.45, 0.95, Math.abs(ph.aimYaw)) * k.aimBlend;
    const radBreath = Math.sin(time * 2.3 + i * 0.92) * 0.040 * (1 - 0.55 * k.aimBlend);
    const radius = TN_DAGGER_ARC_RADIUS * fanFrac + radBreath + 0.04 * diagSpread;
    const ang = baseAngle * lerp(0.70, 1.0, fanFrac);

    const baseX = Math.sin(ang) * radius + Math.sign(Math.sin(ang)) * 0.06 * diagSpread;
    const baseY = TN_DAGGER_ARC_Y + Math.cos(ang) * radius;
    const bobY = Math.sin(time * 2.7 + i * 1.18) * 0.048 * (1 - 0.60 * k.aimBlend);

    const idleYaw = -ang * 0.14 + Math.sin(time * 1.6 + i) * 0.035;
    const idlePitch = -0.06 - Math.cos(ang) * 0.05 + Math.cos(time * 2.2 + i * 0.85) * 0.035;
    const yaw = lerp(idleYaw, ph.aimYaw, k.aimBlend);
    const pitch = lerp(idlePitch, ph.aimPitch, k.aimBlend);
    const roll = lerp(-ang * 0.42, -ang * 0.14, k.aimBlend) + Math.sin(time * 2.0 + i) * 0.04;

    const cosP = Math.cos(pitch);
    const fwdX = Math.sin(yaw) * cosP;
    const fwdY = -Math.sin(pitch);
    const fwdZ = Math.cos(yaw) * cosP;

    const px = baseX + fwdX * k.axialOffset;
    const py = Math.max(1.30, baseY + bobY + fwdY * k.axialOffset);
    const pz = TN_DAGGER_ARC_Z + fwdZ * k.axialOffset;

    dagger.position.set(px, py, pz);
    dagger.rotation.set(pitch, yaw, roll);
    dagger.scale.setScalar(Math.max(0.001, k.scale));

    const trail = trails[i];
    if (trail) {
      if (k.trailScale > 0.02 && vis > 0.05) {
        trail.visible = true;
        const w = 0.62 + 0.58 * k.trailScale;
        const len = 0.32 + 1.18 * k.trailScale;
        trail.scale.set(w, w, len);
      } else {
        trail.visible = false;
      }
    }
  }

  // 8 orbiting obsidian ash-motes (y in 1.32..2.84m, minY >= 0.85m)
  const motes = slot.partLists.tnVoidMotes;
  if (motes) {
    const env = ph.phase === 'manifesting'
      ? smoothstep(0.12, 0.88, ph.manifestU)
      : ph.phase === 'dissolving'
        ? 1 - smoothstep(0, 0.85, ph.dissolveU)
        : 1.0;
    for (let m = 0; m < motes.length; m++) {
      const mote = motes[m];
      const dir = m % 2 === 0 ? 1 : -1;
      const ang = dir * time * (0.95 + 1.05 * ph.charge) + (m / motes.length) * TAU;
      const rX = (0.82 + (m % 3) * 0.24) * fanFrac;
      const rY = (0.54 + (m % 2) * 0.20) * fanFrac;
      const mx = Math.cos(ang) * rX;
      const my = 2.08 + Math.sin(ang) * rY;
      const mz = -0.58 + Math.cos(ang * 2.0 + m * 0.9) * 0.16;
      mote.position.set(mx, my, mz);
      mote.rotation.set(time * 2.6 + m * 0.8, time * 3.1 + m, ang);
      const ms = (0.76 + 0.28 * Math.sin(time * 6.5 + m * 1.7) + 0.20 * ph.charge) * env;
      mote.scale.setScalar(Math.max(0.001, ms));
      mote.visible = ms > 0.02 && vis > 0.04;
    }
  }
}

// ============================================================================
// 5. Pooled Zero-Allocation SpiritArsenalVfxView (16 Slots: 4 x 4 Kinds)
// ============================================================================

export class SpiritArsenalVfxView {
  readonly group = new THREE.Group();
  private readonly scene: THREE.Scene;
  private readonly slots: SpiritArsenalSlot[] = [];
  private readonly slotsByKind: Record<SpiritArsenalKind, SpiritArsenalSlot[]> = {
    solar_phalanx_blades: [],
    glacial_crystal_swords: [],
    tempest_arc_drones: [],
    nightlord_eclipse_daggers: [],
  };
  private readonly ownedGeos: THREE.BufferGeometry[] = [];
  private readonly ownedMats: THREE.Material[] = [];
  private elapsed = 0;
  private spawnCounter = 0;
  private syncStampCounter = 0;
  private disposed = false;

  constructor(scene: THREE.Scene) {
    this.scene = scene;
    this.group.name = 'spirit_arsenal_vfx_root';
    this.group.frustumCulled = false;

    const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
      this.ownedGeos.push(g);
      return g;
    };

    let nextId = 0;
    for (let k = 0; k < SPIRIT_ARSENAL_KINDS.length; k++) {
      const kind = SPIRIT_ARSENAL_KINDS[k];
      const spec = SPEC_BY_KIND.get(kind)!;

      for (let p = 0; p < POOL_PER_KIND; p++) {
        const root = new THREE.Group();
        root.name = `spirit_arsenal_${kind}_${p}`;
        root.visible = false;

        const crestLayer = new THREE.Group();
        crestLayer.name = `${kind}_crest_layer_${p}`;
        const weaponsLayer = new THREE.Group();
        weaponsLayer.name = `${kind}_weapons_layer_${p}`;
        const motesLayer = new THREE.Group();
        motesLayer.name = `${kind}_motes_layer_${p}`;
        root.add(crestLayer, weaponsLayer, motesLayer);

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
        setArsenalHDR(primaryMat.color, spec.primaryHdr[0], spec.primaryHdr[1], spec.primaryHdr[2]);

        const secondaryMat = new THREE.MeshBasicMaterial({
          color: new THREE.Color(),
          transparent: true,
          opacity: 0.86,
          side: THREE.DoubleSide,
          depthWrite: false,
          blending: THREE.NormalBlending,
          toneMapped: false,
        });
        setArsenalHDR(secondaryMat.color, spec.secondaryHdr[0], spec.secondaryHdr[1], spec.secondaryHdr[2]);

        const darkCoreMat = new THREE.MeshBasicMaterial({
          color: new THREE.Color(spec.darkCoreRgb[0], spec.darkCoreRgb[1], spec.darkCoreRgb[2]),
          transparent: true,
          opacity: 0.96,
          side: THREE.DoubleSide,
          blending: THREE.NormalBlending,
        });

        const bladeMat = createArsenalFresnelMaterial(spec);

        this.ownedMats.push(shadedMat, primaryMat, secondaryMat, darkCoreMat, bladeMat);

        const parts: Record<string, THREE.Object3D> = {};
        const partLists: Record<string, THREE.Object3D[]> = {};
        const ctx: SpiritArsenalBuildCtx = {
          kind,
          spec,
          root,
          crestLayer,
          weaponsLayer,
          motesLayer,
          shadedMat,
          primaryMat,
          secondaryMat,
          darkCoreMat,
          bladeMat,
          trackGeo,
          parts,
          partLists,
        };

        switch (kind) {
          case 'solar_phalanx_blades': buildSolarPhalanxSlot(ctx); break;
          case 'glacial_crystal_swords': buildGlacialSwordsSlot(ctx); break;
          case 'tempest_arc_drones': buildTempestDronesSlot(ctx); break;
          case 'nightlord_eclipse_daggers': buildNightlordDaggersSlot(ctx); break;
        }

        // Deterministic painter's order & 0 unnamed nodes guarantee
        let unnamedIdx = 0;
        root.traverse((o) => {
          o.frustumCulled = false;
          if (!o.name) o.name = `${kind}_node_${p}_${unnamedIdx++}`;
          if (o instanceof THREE.Mesh) {
            o.renderOrder = o.material === darkCoreMat
              ? 34
              : o.material === shadedMat
                ? 40
                : o.material === bladeMat
                  ? 46
                  : 54;
          }
        });
        this.group.add(root);

        const slotId = nextId++;
        const slot: SpiritArsenalSlot = {
          id: slotId,
          kind,
          spec,
          root,
          crestLayer,
          weaponsLayer,
          motesLayer,
          shadedMat,
          primaryMat,
          secondaryMat,
          darkCoreMat,
          bladeMat,
          parts,
          partLists,
          active: false,
          key: null,
          syncStamp: 0,
          spawnOrder: 0,
          phase: 'manifesting',
          phaseAge: 0,
          yaw: 0,
          scale: 1,
          intensity: 1,
          phaseOffset: (slotId * 1.618) % TAU,
          targetDirWorld: new THREE.Vector3(0, -0.06, 1).normalize(),
          primaryRgb: [spec.primaryHdr[0], spec.primaryHdr[1], spec.primaryHdr[2]],
          secondaryRgb: [spec.secondaryHdr[0], spec.secondaryHdr[1], spec.secondaryHdr[2]],
          phaseScratch: {
            phase: 'manifesting',
            manifestU: 0,
            volleyU: 0,
            dissolveU: 0,
            visibility: 0,
            charge: 0,
            aimPitch: 0,
            aimYaw: 0,
          },
          kinScratch: {
            scale: 1,
            axialOffset: 0,
            aimBlend: 0,
            trailScale: 0,
          },
          handle: {
            id: slotId,
            key: null,
            kind,
            phase: 'manifesting',
            weaponCount: spec.weaponCount,
            active: false,
          },
        };
        this.slots.push(slot);
        this.slotsByKind[kind].push(slot);
      }
    }

    this.scene.add(this.group);
  }

  private findSlotByKey(id: string | number): SpiritArsenalSlot | null {
    for (let i = 0; i < this.slots.length; i++) {
      const s = this.slots[i];
      if (s.active && (s.key === id || s.id === id)) return s;
    }
    return null;
  }

  private acquireSlot(kind: SpiritArsenalKind): SpiritArsenalSlot | null {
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

  private applySlotTint(slot: SpiritArsenalSlot, colorHex: number | undefined): void {
    const spec = slot.spec;
    const pRgb = resolveArsenalColor(colorHex, spec.primaryHdr);
    slot.primaryRgb[0] = pRgb[0];
    slot.primaryRgb[1] = pRgb[1];
    slot.primaryRgb[2] = pRgb[2];
    if (colorHex !== undefined && Number.isFinite(colorHex)) {
      slot.secondaryRgb[0] = clamp(pRgb[0] * 0.84 + 0.10, 0, SPIRIT_ARSENAL_MAX_HDR);
      slot.secondaryRgb[1] = clamp(pRgb[1] * 0.84 + 0.10, 0, SPIRIT_ARSENAL_MAX_HDR);
      slot.secondaryRgb[2] = clamp(pRgb[2] * 0.84 + 0.10, 0, SPIRIT_ARSENAL_MAX_HDR);
    } else {
      slot.secondaryRgb[0] = spec.secondaryHdr[0];
      slot.secondaryRgb[1] = spec.secondaryHdr[1];
      slot.secondaryRgb[2] = spec.secondaryHdr[2];
    }
  }

  private updateHandle(slot: SpiritArsenalSlot): SpiritArsenalInstance {
    slot.handle.key = slot.key;
    slot.handle.phase = slot.phase;
    slot.handle.active = slot.active;
    return slot.handle;
  }

  /**
   * Creates or updates an autonomous floating weapon formation hovering behind/above `(x, y, z)`.
   * Returns a zero-allocation instance handle (or `null` if disposed).
   */
  setFormation(
    id: string | number,
    kind: SpiritArsenalKind,
    x: number,
    y: number,
    z: number,
    opts?: SpiritArsenalSetOpts,
  ): SpiritArsenalInstance | null {
    if (this.disposed) return null;
    let slot = this.findSlotByKey(id);
    if (slot && slot.kind !== kind) {
      slot.active = false;
      slot.key = null;
      slot.root.visible = false;
      slot = null;
    }
    const isNew = !slot;
    if (!slot) {
      slot = this.acquireSlot(kind);
      if (!slot) return null;
      slot.active = true;
      slot.key = id;
      slot.phase = 'manifesting';
      slot.phaseAge = 0;
      slot.spawnOrder = ++this.spawnCounter;
      slot.root.visible = true;
    }

    const px = Number.isFinite(x) ? x : 0;
    const py = Number.isFinite(y) ? y : 0;
    const pz = Number.isFinite(z) ? z : 0;
    slot.yaw = Number.isFinite(opts?.yaw ?? 0) ? (opts?.yaw ?? 0) : 0;
    slot.scale = clamp(opts?.scale ?? 1.0, 0.45, 3.0);
    slot.intensity = clamp(opts?.intensity ?? 1.0, 0.05, 1.0);
    this.applySlotTint(slot, opts?.colorHex);

    if (opts?.targetDir) {
      unpackDir(opts.targetDir, slot.targetDirWorld);
    } else if (isNew) {
      slot.targetDirWorld.set(Math.sin(slot.yaw), -0.06, Math.cos(slot.yaw)).normalize();
    }

    if (opts?.phase !== undefined) {
      slot.phase = opts.phase;
      if (opts.phaseProgress !== undefined) {
        const p = clamp(opts.phaseProgress, 0, 1);
        slot.phaseAge = opts.phase === 'manifesting'
          ? p * MANIFEST_DURATION
          : opts.phase === 'volley'
            ? p * VOLLEY_DURATION
            : opts.phase === 'dissolving'
              ? p * DISSOLVE_DURATION
              : p;
      } else if (isNew) {
        slot.phaseAge = 0;
      }
    } else if (slot.phase === 'dissolving') {
      slot.phase = 'manifesting';
      slot.phaseAge = 0;
    }

    slot.root.position.set(px, py, pz);
    slot.root.rotation.set(0, slot.yaw, 0);
    slot.root.scale.setScalar(slot.scale);
    slot.root.visible = true;

    this.animateSlot(slot, this.elapsed);
    return this.updateHandle(slot);
  }

  /**
   * Triggers the staggered Lock-On Anticipation (-0.22m pull-back) -> Volley Snap (+0.65m launch)
   * choreography aimed cleanly along `targetDir` (defaults to caster facing `+Z`).
   */
  triggerVolley(
    id: string | number,
    targetDir?: SpiritArsenalVec3,
  ): boolean {
    if (this.disposed) return false;
    const slot = this.findSlotByKey(id);
    if (!slot || !slot.active) return false;

    if (targetDir) {
      unpackDir(targetDir, slot.targetDirWorld);
    } else {
      slot.targetDirWorld.set(Math.sin(slot.yaw), -0.06, Math.cos(slot.yaw)).normalize();
    }
    slot.phase = 'volley';
    slot.phaseAge = 0;
    this.animateSlot(slot, this.elapsed);
    this.updateHandle(slot);
    return true;
  }

  /** Transitions an active formation into clean tapered dissolve & pool release. */
  dissolveFormation(id: string | number): boolean {
    if (this.disposed) return false;
    const slot = this.findSlotByKey(id);
    if (!slot) return false;
    if (slot.phase !== 'dissolving') {
      slot.phase = 'dissolving';
      slot.phaseAge = 0;
      this.animateSlot(slot, this.elapsed);
      this.updateHandle(slot);
    }
    return true;
  }

  /**
   * Zero-allocation continuous synchronization of active weapon formations.
   * Unseen formations smoothly enter `'dissolving'` before releasing back to the 16-slot pool.
   */
  syncFormations(
    entries: readonly SpiritArsenalEntry[],
    dt: number,
    time?: number,
  ): void {
    if (this.disposed) return;
    const step = clamp(dt, 0, 0.25);
    this.elapsed = time !== undefined ? time : this.elapsed + step;
    const stamp = ++this.syncStampCounter;

    for (let e = 0; e < entries.length; e++) {
      const entry = entries[e];
      this.setFormation(entry.id, entry.kind, entry.x, entry.y, entry.z, {
        yaw: entry.yaw,
        scale: entry.scale,
        intensity: entry.intensity,
        colorHex: entry.colorHex,
        phase: entry.phase,
        phaseProgress: entry.phaseProgress,
        targetDir: entry.targetDir,
      });
      const slot = this.findSlotByKey(entry.id);
      if (slot) slot.syncStamp = stamp;
    }

    for (let i = 0; i < this.slots.length; i++) {
      const slot = this.slots[i];
      if (!slot.active) continue;
      if (slot.syncStamp !== stamp && slot.phase !== 'dissolving') {
        slot.phase = 'dissolving';
        slot.phaseAge = 0;
      }
    }

    this.advanceSlots(step);
  }

  /** Advances all active formations by `dt` seconds with zero heap allocations. */
  update(dt: number, time?: number): void {
    if (this.disposed) return;
    const step = clamp(dt, 0, 0.25);
    this.elapsed = time !== undefined ? time : this.elapsed + step;
    this.advanceSlots(step);
  }

  private advanceSlots(step: number): void {
    for (let i = 0; i < this.slots.length; i++) {
      const slot = this.slots[i];
      if (!slot.active) continue;

      slot.phaseAge += step;
      if (slot.phase === 'manifesting' && slot.phaseAge >= MANIFEST_DURATION) {
        slot.phase = 'hover';
        slot.phaseAge = 0;
      } else if (slot.phase === 'volley' && slot.phaseAge >= VOLLEY_DURATION) {
        slot.phase = 'hover';
        slot.phaseAge = 0;
      } else if (slot.phase === 'dissolving' && slot.phaseAge >= DISSOLVE_DURATION) {
        slot.active = false;
        slot.key = null;
        slot.root.visible = false;
        this.updateHandle(slot);
        continue;
      }

      this.animateSlot(slot, this.elapsed);
      this.updateHandle(slot);
    }
  }

  private animateSlot(slot: SpiritArsenalSlot, t: number): void {
    const ph = evaluateArsenalPhase(slot);
    const u = slot.bladeMat.uniforms;
    u.uTime.value = t + slot.phaseOffset;
    u.uOpacity.value = ph.visibility;
    u.uCharge.value = ph.charge;
    setArsenalHDR(
      u.uRimColor.value as THREE.Color,
      slot.primaryRgb[0],
      slot.primaryRgb[1],
      slot.primaryRgb[2],
      1.74,
    );
    setArsenalHDR(
      u.uAccentColor.value as THREE.Color,
      slot.secondaryRgb[0],
      slot.secondaryRgb[1],
      slot.secondaryRgb[2],
      1.70,
    );

    switch (slot.kind) {
      case 'solar_phalanx_blades': animateSolarPhalanx(slot, ph, t); break;
      case 'glacial_crystal_swords': animateGlacialSwords(slot, ph, t); break;
      case 'tempest_arc_drones': animateTempestDrones(slot, ph, t); break;
      case 'nightlord_eclipse_daggers': animateNightlordDaggers(slot, ph, t); break;
    }
  }

  /** Returns the count of currently active formation slots (0..16). */
  activeCount(): number {
    let n = 0;
    for (let i = 0; i < this.slots.length; i++) {
      if (this.slots[i].active) n++;
    }
    return n;
  }

  /** Immediately hides and returns all 16 pooled slots to inactive state. */
  clear(): void {
    for (let i = 0; i < this.slots.length; i++) {
      const s = this.slots[i];
      s.active = false;
      s.key = null;
      s.syncStamp = 0;
      s.phase = 'manifesting';
      s.phaseAge = 0;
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
    for (let i = 0; i < this.ownedGeos.length; i++) this.ownedGeos[i].dispose();
    for (let i = 0; i < this.ownedMats.length; i++) this.ownedMats[i].dispose();
    this.ownedGeos.length = 0;
    this.ownedMats.length = 0;
  }
}
