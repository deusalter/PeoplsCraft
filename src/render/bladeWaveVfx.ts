// Pooled, Zero-Allocation Sculpted 3D Elemental Blade-Wave Crescents, Moonlight Arcs & Boss Destined-Cleave Projectiles.
// Traveling crescent sword-beam & ground-rending cleave wave projectiles (`spawnWave(kind, origin, dir, opts)`)
// with `wavePivot.rotation.order = 'YXZ'` (0.00 deg yaw/pitch/roll drift!) and true 3-stage flight choreography:
//   1. Draw-Release Overshoot (0.00..0.14) — explosive expansion from 0.35x -> 1.16x scale along dir
//   2. High-Speed Cutting Flight (0.14..0.78) — smooth advance along origin + dir * speed * age with trailing wake
//   3. Impact Burst & Dissolve (0.78..1.00) — clean radial flare & tapered alpha collapse + pool auto-release
// 4 Iconic Sculpted Traveling Crescent Archetypes (`BLADE_WAVE_KINDS`):
//   1. `solar_dawn_wave`           — Horizontal double-horned golden-ochre dawn-blade wave (burnished-bronze inner
//                                    core + <= 1.78 HDR solar-gold cutting edge Fresnel shader, twin flame-fins, embers)
//   2. `glacial_moonlight_arc`     — Angled royal-sapphire & silver Moonlight Greatsword crescent arc (deep navy-indigo
//                                    faceted prism + <= 1.76 HDR frost-cyan edge, trailing ice-splinters, frost-dust wake)
//   3. `tempest_gale_crescent`     — Twin-stacked interlocking storm-wind sickle waves (dark-slate + cobalt core wrapped
//                                    in 2 crackling electric-cyan/gold braided lightning arcs & wind-ribbon streamers)
//   4. `nightlord_destined_cleave` — Vertical/tilted abyssal rending scythe-crescent wave (pitch-obsidian jagged core
//                                    rimmed by <= 1.78 HDR crimson-amethyst & eclipse-gold flames, ash-shards, ground rend)
// Strict AAA Craft Standard:
//   - Zero raw cubic primitives (custom beveled lenticular crescents, swept flame fins, diamond ice-splinters,
//     braided lightning arcs, jagged scythe cores, wind streamers, scorched ground rend lines)
//   - Strictly THREE.NormalBlending on every MeshBasicMaterial and ShaderMaterial
//   - Strictly clamped HDR <= 1.80 (`BLADE_WAVE_MAX_HDR = 1.8`) with chromatic anti-whiteout palettes
//   - Genuine dark-core vs HDR razor-rim contrast (`pow(1.0 - ndv, 2.8)`) — zero flat pastel slabs, zero polka-dots!
//   - Explicit sRGB-to-linear vertex colors (Math.pow(c, 2.2)) with isotropic luminance clamp <= 0.635
//     so world-space top-cap linear luminance is ALWAYS <= 0.65 at any roll/pitch/yaw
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

export type BladeWaveKind =
  | 'solar_dawn_wave'
  | 'glacial_moonlight_arc'
  | 'tempest_gale_crescent'
  | 'nightlord_destined_cleave';

export const BLADE_WAVE_KINDS: readonly BladeWaveKind[] = [
  'solar_dawn_wave',
  'glacial_moonlight_arc',
  'tempest_gale_crescent',
  'nightlord_destined_cleave',
];

export const BLADE_WAVE_MAX_HDR = 1.8;

export type BladeWaveStage = 'release' | 'flight' | 'impact';

const POOL_PER_KIND = 4; // 4 slots x 4 archetypes = 16-slot pool
const TAU = Math.PI * 2;
const RELEASE_END = 0.14;
const FLIGHT_END = 0.78;

export type BladeWaveVec3 =
  | THREE.Vector3
  | readonly [number, number, number]
  | { readonly x: number; readonly y: number; readonly z: number };

export interface BladeWaveSpec {
  readonly key: BladeWaveKind;
  readonly label: string;
  readonly subtitle: string;
  readonly defaultSpeed: number;
  readonly defaultDuration: number;
  readonly defaultRoll: number; // radians around local +Z flight axis (0 = horizontal, PI/2 = vertical)
  readonly patternKind: number;
  readonly primaryHdr: RGB;
  readonly secondaryHdr: RGB;
  readonly bladeCoreRgb: RGB;
  readonly darkCoreRgb: RGB;
}

// Richly saturated chromatic HDR palettes (strictly <= 1.78 so ACES never clips pixels to white)
export const BLADE_WAVE_SPECS: readonly BladeWaveSpec[] = [
  {
    key: 'solar_dawn_wave',
    label: 'Solar Dawn Wave',
    subtitle: 'Double-Horned Golden Crescent, Bronze Core, Flame-Fins & Embers',
    defaultSpeed: 12.5,
    defaultDuration: 1.45,
    defaultRoll: 0.0,
    patternKind: 0.0,
    primaryHdr: [1.62, 1.02, 0.16],
    secondaryHdr: [1.56, 0.50, 0.10],
    bladeCoreRgb: [0.09, 0.042, 0.010],
    darkCoreRgb: [0.055, 0.026, 0.010],
  },
  {
    key: 'glacial_moonlight_arc',
    label: 'Glacial Moonlight Arc',
    subtitle: 'Angled Sapphire Moonlight Crescent, Ice-Splinters & Frost Wake',
    defaultSpeed: 11.8,
    defaultDuration: 1.50,
    defaultRoll: 0.44, // iconic ~25 deg angled Moonlight Greatsword tilt!
    patternKind: 1.0,
    primaryHdr: [0.22, 1.20, 1.66],
    secondaryHdr: [0.46, 1.46, 1.58],
    bladeCoreRgb: [0.018, 0.045, 0.14],
    darkCoreRgb: [0.016, 0.036, 0.095],
  },
  {
    key: 'tempest_gale_crescent',
    label: 'Tempest Gale Crescent',
    subtitle: 'Twin Interlocking Storm Sickles, Braided Lightning & Wind Streamers',
    defaultSpeed: 14.0,
    defaultDuration: 1.35,
    defaultRoll: -0.24,
    patternKind: 2.0,
    primaryHdr: [0.18, 1.24, 1.66],
    secondaryHdr: [1.48, 1.08, 0.20],
    bladeCoreRgb: [0.022, 0.034, 0.11],
    darkCoreRgb: [0.020, 0.028, 0.080],
  },
  {
    key: 'nightlord_destined_cleave',
    label: 'Nightlord Destined Cleave',
    subtitle: 'Obsidian Scythe-Crescent, Crimson-Gold Bleeding Edge & Ground Rend',
    defaultSpeed: 13.0,
    defaultDuration: 1.50,
    defaultRoll: 1.34, // dramatic nearly-vertical Destined-Death cleave (~77 deg)!
    patternKind: 3.0,
    primaryHdr: [1.44, 0.20, 1.28],
    secondaryHdr: [1.54, 0.94, 0.18],
    bladeCoreRgb: [0.028, 0.008, 0.045],
    darkCoreRgb: [0.016, 0.008, 0.032],
  },
];

const SPEC_BY_KIND = new Map<BladeWaveKind, BladeWaveSpec>(
  BLADE_WAVE_SPECS.map((s) => [s.key, s]),
);

export interface BladeWaveSpawnOpts {
  readonly speed?: number;
  readonly duration?: number;
  readonly scale?: number;
  readonly roll?: number;
  readonly colorHex?: number;
  readonly initialProgress?: number;
}

export interface BladeWaveEntry {
  readonly id: string | number;
  readonly kind: BladeWaveKind;
  readonly origin: BladeWaveVec3;
  readonly dir: BladeWaveVec3;
  readonly speed?: number;
  readonly duration?: number;
  readonly scale?: number;
  readonly roll?: number;
  readonly colorHex?: number;
  readonly progress?: number;
}

export interface BladeWaveInstance {
  readonly id: number;
  readonly kind: BladeWaveKind;
  readonly stage: BladeWaveStage;
  readonly progress: number;
  readonly distanceTraveled: number;
  readonly active: boolean;
}

// ============================================================================
// 1. sRGB-to-Linear Shading (Isotropic Lum <= 0.635) & Crescent Sculpting Helpers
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

/** Strictly clamps every HDR channel to <= BLADE_WAVE_MAX_HDR (1.80). */
function setWaveHDR(
  target: THREE.Color,
  r: number,
  g: number,
  b: number,
  maxVal = BLADE_WAVE_MAX_HDR,
): void {
  setClampedRGB(target, r, g, b, Math.min(maxVal, BLADE_WAVE_MAX_HDR));
}

function resolveWaveColor(
  colorHex: number | undefined,
  fallback: RGB,
): [number, number, number] {
  if (colorHex === undefined || !Number.isFinite(colorHex)) {
    return [
      clamp(fallback[0], 0, BLADE_WAVE_MAX_HDR),
      clamp(fallback[1], 0, BLADE_WAVE_MAX_HDR),
      clamp(fallback[2], 0, BLADE_WAVE_MAX_HDR),
    ];
  }
  const lin = srgbHexToLinear(colorHex);
  const peak = Math.max(lin[0], lin[1], lin[2], 0.01);
  const targetPeak = Math.min(1.64, BLADE_WAVE_MAX_HDR);
  const gain = targetPeak / peak;
  return [
    clamp(lin[0] * gain, 0, BLADE_WAVE_MAX_HDR),
    clamp(lin[1] * gain, 0, BLADE_WAVE_MAX_HDR),
    clamp(lin[2] * gain, 0, BLADE_WAVE_MAX_HDR),
  ];
}

function sanitizeFinite(val: number | undefined, fallback: number): number {
  return val !== undefined && Number.isFinite(val) ? val : fallback;
}

function unpackPos(v: BladeWaveVec3, out: THREE.Vector3): void {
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
    Number.isFinite(y) ? y : 1.2,
    Number.isFinite(z) ? z : 0,
  );
}

function unpackUnitDir(v: BladeWaveVec3, out: THREE.Vector3): void {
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
  if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z)) {
    out.set(0, 0, 1);
    return;
  }
  const len = Math.hypot(x, y, z);
  if (len < 1e-4) {
    out.set(0, 0, 1);
    return;
  }
  out.set(x / len, y / len, z / len);
}

/**
 * Bakes directional + hemisphere + vertical AO + upward-attenuated grazing rim lighting
 * onto any BufferGeometry using sRGB-to-linear decoded colors.
 * Applies isotropic linear luminance clamp <= 0.635 on EVERY vertex so rolled/pitched
 * crescent blades ALWAYS guarantee world-space top-cap linear luminance <= 0.65!
 */
function bakeWaveSculptedGeo(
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
  const rimPower = opts.rimPower ?? 2.1;
  const rimStrength = opts.rimStrength ?? 0.40;
  const metallicSpec = opts.metallicSpec ?? 0.30;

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

/** Builds a vertical/axial sculpted loft with isotropic-clamped linear vertex shading. */
function buildWaveLoftGeo(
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
  return bakeWaveSculptedGeo(geo, baseHex, rimHex, {
    aoStrength: opts.aoStrength ?? 0.28,
    metallicSpec: opts.metallicSpec ?? 0.30,
  });
}

/**
 * Builds a sculpted 3D aerodynamic blade-wave crescent lying in local XZ (cutting forward along `+Z`,
 * spanning left-to-right across `[-halfSpan, +halfSpan]` in X, thin faceted lenticular profile in Y).
 * UVs: `u = 0..1` wingtip-to-wingtip, `v = 0` trailing wake edge -> `1` razor leading cutting edge!
 * Supports double-horned tips, trailing serrations, and smooth or flat-faceted crystal shading.
 */
function buildBladeCrescentGeo(
  halfSpan: number,
  chordCenter: number,
  halfThickY: number,
  zBow: number,
  segs = 20,
  opts: {
    hornFlare?: number;
    serrateFreq?: number;
    serrateAmp?: number;
    asymmetry?: number;
    flatFaceted?: boolean;
    shade?: { baseHex: number; rimHex: number; metallicSpec?: number; aoStrength?: number };
  } = {},
): THREE.BufferGeometry {
  const horn = opts.hornFlare ?? 0;
  const serFreq = opts.serrateFreq ?? 0;
  const serAmp = opts.serrateAmp ?? 0;
  const asym = opts.asymmetry ?? 0;

  // 6-vertex faceted beveled airfoil cross-section along chord (0 = trailing edge, 1 = razor leading edge):
  // 0: razor leading edge (+Z tip, v = 1.0)
  // 1: upper front bevel (+Y, v = 0.72)
  // 2: upper rear spine (+Y, v = 0.34)
  // 3: trailing wake edge (-Z tail, v = 0.0)
  // 4: lower rear spine (-Y, v = 0.34)
  // 5: lower front bevel (-Y, v = 0.72)
  const profLen = 6;
  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];

  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const s = (u - 0.5) * 2.0; // -1..+1 across wingspan
    const absS = Math.abs(s);
    const wingEnv = Math.max(0.012, Math.pow(Math.max(0, 1 - s * s), 0.52));
    // Double-horned tip forward hook near |s| ~ 0.82
    const hornBoost = horn * Math.exp(-Math.pow((absS - 0.80) / 0.14, 2)) * (1 - Math.pow(absS, 6));
    const x = s * halfSpan + asym * (1 - absS) * 0.12;
    const zLead = zBow * (1 - s * s * 1.38) + hornBoost;
    const serrate = serFreq > 0 ? serAmp * Math.sin(u * Math.PI * serFreq) * wingEnv : 0;
    const chord = Math.max(0.03, chordCenter * wingEnv + serrate);
    const zTrail = zLead - chord;
    const ty = Math.max(0.004, halfThickY * wingEnv);

    // 0: Leading razor edge
    pos.push(x, 0, zLead);
    uv.push(u, 1.0);
    // 1: Upper front bevel
    pos.push(x, ty * 0.82, lerp(zTrail, zLead, 0.72));
    uv.push(u, 0.72);
    // 2: Upper rear spine
    pos.push(x, ty, lerp(zTrail, zLead, 0.36));
    uv.push(u, 0.36);
    // 3: Trailing wake edge
    pos.push(x, 0, zTrail);
    uv.push(u, 0.0);
    // 4: Lower rear spine
    pos.push(x, -ty, lerp(zTrail, zLead, 0.36));
    uv.push(u, 0.36);
    // 5: Lower front bevel
    pos.push(x, -ty * 0.82, lerp(zTrail, zLead, 0.72));
    uv.push(u, 0.72);
  }

  for (let i = 0; i < segs; i++) {
    const rowA = i * profLen;
    const rowB = (i + 1) * profLen;
    for (let p = 0; p < profLen; p++) {
      const pn = (p + 1) % profLen;
      idx.push(rowA + p, rowB + p, rowA + pn, rowA + pn, rowB + p, rowB + pn);
    }
  }
  // Wingtip pinch caps
  const leftTip = pos.length / 3;
  pos.push(-halfSpan, 0, zBow * (1 - 1.38));
  uv.push(0, 0.5);
  for (let p = 0; p < profLen; p++) {
    const pn = (p + 1) % profLen;
    idx.push(leftTip, pn, p);
  }
  const rightTip = pos.length / 3;
  const lastRow = segs * profLen;
  pos.push(halfSpan, 0, zBow * (1 - 1.38));
  uv.push(1, 0.5);
  for (let p = 0; p < profLen; p++) {
    const pn = (p + 1) % profLen;
    idx.push(rightTip, lastRow + p, lastRow + pn);
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  indexed.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  indexed.setIndex(idx);
  const geo = opts.flatFaceted ? indexed.toNonIndexed() : indexed;
  if (geo !== indexed) indexed.dispose();
  geo.computeVertexNormals();
  if (opts.shade) {
    return bakeWaveSculptedGeo(geo, opts.shade.baseHex, opts.shade.rimHex, {
      aoStrength: opts.shade.aoStrength ?? 0.24,
      metallicSpec: opts.shade.metallicSpec ?? 0.36,
    });
  }
  return geo;
}

/**
 * Sweeps a faceted beveled polygon cross-section along an arbitrary 3D polyline.
 * Used for swept flame-fins, braided lightning arcs, wind-ribbon streamers, and scorched ground rends.
 */
function buildWaveTubeGeo(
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
    return bakeWaveSculptedGeo(geo, opts.shade.baseHex, opts.shade.rimHex, {
      aoStrength: opts.shade.aoStrength ?? 0.24,
      metallicSpec: opts.shade.metallicSpec ?? 0.34,
    });
  }
  return geo;
}

/**
 * Builds a faceted diamond/splinter shard aligned along local `+Z` for ember motes,
 * glacial ice-splinters, and floating obsidian ash-shards.
 */
function buildWaveSplinterGeo(
  radius: number,
  halfLenZ: number,
  sides = 5,
  opts: {
    shade?: { baseHex: number; rimHex: number; metallicSpec?: number; aoStrength?: number };
  } = {},
): THREE.BufferGeometry {
  const rings: LoftRing[] = [
    { y: -halfLenZ, rx: 0.005, rz: 0.005 },
    { y: -halfLenZ * 0.25, rx: radius * 0.85, rz: radius * 0.72 },
    { y: halfLenZ * 0.30, rx: radius, rz: radius * 0.85 },
    { y: halfLenZ, rx: 0.005, rz: 0.005 },
  ];
  if (opts.shade) {
    return buildWaveLoftGeo(rings, sides, opts.shade.baseHex, opts.shade.rimHex, {
      capTop: true,
      capBottom: true,
      alignZ: true,
      aoStrength: opts.shade.aoStrength ?? 0.24,
      metallicSpec: opts.shade.metallicSpec ?? 0.36,
    });
  }
  return buildWaveLoftGeo(rings, sides, 0x808080, 0xb0b0b0, {
    capTop: true,
    capBottom: true,
    alignZ: true,
    bakeColor: false,
  });
}

// ============================================================================
// 2. Custom Dark-Core + Sharp Razor-Rim Fresnel Blade-Wave ShaderMaterial
// ============================================================================

const BLADE_WAVE_VERT = /* glsl */ `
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

const BLADE_WAVE_FRAG = /* glsl */ `
  uniform float uTime;
  uniform float uOpacity;
  uniform float uPatternKind;
  uniform float uSurge;
  uniform vec3 uCoreColor;
  uniform vec3 uEdgeColor;
  uniform vec3 uFlameColor;

  varying vec3 vNormalW;
  varying vec3 vViewDirW;
  varying vec2 vUv;

  void main() {
    vec3 N = normalize(vNormalW);
    if (!gl_FrontFacing) N = -N;
    vec3 V = normalize(vViewDirW);

    float ndv = clamp(abs(dot(N, V)), 0.0, 1.0);
    // Strict pow(1.0 - ndv, 2.8) keeps face-on blade interiors genuinely dark (zero flat pastel slabs!)
    float fresnel = pow(1.0 - ndv, 2.8);

    // Razor-bright cutting edge strictly hugs leading edge (vUv.y -> 1.0) & wingtips!
    float wingTip = smoothstep(0.34, 0.50, abs(vUv.x - 0.5));
    float razorEdge = pow(smoothstep(0.72, 1.0, vUv.y), 1.65);
    float trailSoft = smoothstep(0.0, 0.22, vUv.y);

    // Sleek chord-swept directional edge filaments concentrated near the leading bevel (chord > 0.48)
    // and subtle trailing feathering — ZERO diamond lattices, ZERO waffle grids, ZERO zebra stripes!
    float span = (vUv.x - 0.5) * 6.2831853;
    float spanSym = abs(vUv.x - 0.5) * 2.0;
    float chord = vUv.y;
    float edgeFocus = smoothstep(0.48, 0.94, chord);
    float trailFeather = smoothstep(0.0, 0.14, chord) * (1.0 - smoothstep(0.18, 0.44, chord));
    float fil = 0.0;

    if (uPatternKind < 0.5) {
      // 0: Solar dawn-blade sleek chord-swept golden corona streaks hugging leading bevel
      float flow0 = chord * 11.0 - uTime * 8.5 + spanSym * 3.0;
      float s0 = pow(0.5 + 0.5 * sin(flow0 + 0.30 * sin(span * 2.5 - uTime * 4.2)), 4.8);
      float f0 = pow(0.5 + 0.5 * sin(chord * 19.0 - uTime * 11.5 + spanSym * 4.8), 6.5);
      fil = (s0 * 0.65 + f0 * 0.35) * (edgeFocus * 0.88 + trailFeather * 0.24);
    } else if (uPatternKind < 1.5) {
      // 1: Glacial Moonlight sleek frost-sheen directional bevel streaks (ZERO chainlink grid)
      float flow1 = chord * 13.0 - uTime * 6.8 + spanSym * 2.4;
      float sheen1 = pow(0.5 + 0.5 * sin(flow1), 5.2);
      float glint1 = pow(0.5 + 0.5 * cos(spanSym * 7.0 + chord * 8.0 - uTime * 4.8), 7.5);
      fil = (sheen1 * 0.68 + glint1 * 0.32) * (edgeFocus * 0.90 + trailFeather * 0.22);
    } else if (uPatternKind < 2.5) {
      // 2: Tempest high-speed aerodynamic slipstream hairs along leading edge (ZERO zebra stripes)
      float slip2 = chord * 15.0 - uTime * 14.0 + spanSym * 3.8;
      float shear2 = pow(0.5 + 0.5 * sin(slip2 + 0.25 * sin(span * 3.0 + uTime * 9.0)), 6.2);
      float spark2 = pow(0.5 + 0.5 * sin(spanSym * 9.0 - uTime * 12.0 + chord * 10.0), 9.0);
      fil = (shear2 * 0.64 + spark2 * 0.42) * (edgeFocus * 0.84 + trailFeather * 0.18);
    } else {
      // 3: Nightlord Destined-Death directional bleeding-edge flame wisps (ZERO waffle/fishnet)
      float bleed3 = chord * 12.0 - uTime * 7.8 + spanSym * 2.6;
      float wisp3 = pow(0.5 + 0.5 * sin(bleed3 + 0.28 * sin(span * 2.4 - uTime * 5.2)), 5.6);
      float ember3 = pow(0.5 + 0.5 * cos(spanSym * 8.0 + chord * 7.5 - uTime * 6.4), 8.2);
      fil = (wisp3 * 0.70 + ember3 * 0.36) * (edgeFocus * 0.90 + trailFeather * 0.30);
    }

    // Translucent dark-tinted interior lets sculpted faceted shadedMat cores & dark spines punch through,
    // while grazing Fresnel rim + razor leading edge burn with crisp HDR <= 1.68 (0.000% whiteout!)
    float rimMask = clamp(fresnel * 1.05 + razorEdge * 0.92 + wingTip * 0.20, 0.0, 1.0);
    vec3 coreToEdge = mix(uCoreColor, uEdgeColor * (1.02 + 0.10 * uSurge), rimMask);
    float interiorCap = mix(0.38, 0.56, razorEdge);
    float flameMask = clamp(fil * (0.48 + 0.22 * uSurge), 0.0, interiorCap);
    vec3 finalRgb = min(mix(coreToEdge, uFlameColor * 1.02, flameMask), vec3(1.68));

    float alpha = clamp((0.24 * trailSoft + 0.72 * rimMask + 0.22 * flameMask) * uOpacity, 0.0, 0.96);
    if (alpha < 0.01) discard;

    gl_FragColor = vec4(finalRgb, alpha);
  }
`;

function createBladeWaveMaterial(spec: BladeWaveSpec): THREE.ShaderMaterial {
  const core = new THREE.Color();
  const edge = new THREE.Color();
  const flame = new THREE.Color();
  setWaveHDR(core, spec.bladeCoreRgb[0], spec.bladeCoreRgb[1], spec.bladeCoreRgb[2], 0.22);
  setWaveHDR(edge, spec.primaryHdr[0], spec.primaryHdr[1], spec.primaryHdr[2], 1.72);
  setWaveHDR(flame, spec.secondaryHdr[0], spec.secondaryHdr[1], spec.secondaryHdr[2], 1.68);

  return new THREE.ShaderMaterial({
    vertexShader: BLADE_WAVE_VERT,
    fragmentShader: BLADE_WAVE_FRAG,
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: 1 },
      uPatternKind: { value: spec.patternKind },
      uSurge: { value: 0 },
      uCoreColor: { value: core },
      uEdgeColor: { value: edge },
      uFlameColor: { value: flame },
    },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.NormalBlending,
    toneMapped: false,
  });
}

// ============================================================================
// 3. Shared 3-Stage Flight Lifecycle Evaluator & Slot Context
// ============================================================================

interface BladeWavePhaseState {
  u: number;          // 0..1 normalized flight lifetime
  stage: BladeWaveStage;
  release: number;    // 0..1 within 0.00..0.14
  flight: number;     // 0..1 within 0.14..0.78
  impact: number;     // 0..1 within 0.78..1.00
  spanScale: number;  // 0.35x -> 1.16x overshoot -> 1.0 flight -> 1.22x impact flare
  thickScale: number; // 0.35x -> 1.16x -> 1.0 -> 0.14 tapered collapse
  visibility: number; // 0..1 master opacity
  surge: number;      // 0..1 release/impact edge intensity
}

interface BladeWaveBuildCtx {
  readonly kind: BladeWaveKind;
  readonly spec: BladeWaveSpec;
  readonly root: THREE.Group;
  readonly wavePivot: THREE.Group;
  readonly coreLayer: THREE.Group;
  readonly accentLayer: THREE.Group;
  readonly wakeLayer: THREE.Group;
  readonly groundLayer: THREE.Group;
  readonly shadedMat: THREE.MeshBasicMaterial;
  readonly primaryMat: THREE.MeshBasicMaterial;
  readonly secondaryMat: THREE.MeshBasicMaterial;
  readonly darkCoreMat: THREE.MeshBasicMaterial;
  readonly waveMat: THREE.ShaderMaterial;
  readonly trackGeo: <T extends THREE.BufferGeometry>(g: T) => T;
  readonly parts: Record<string, THREE.Object3D>;
  readonly partLists: Record<string, THREE.Object3D[]>;
}

interface BladeWaveSlot {
  readonly id: number;
  readonly kind: BladeWaveKind;
  readonly spec: BladeWaveSpec;
  readonly root: THREE.Group;
  readonly wavePivot: THREE.Group;
  readonly coreLayer: THREE.Group;
  readonly accentLayer: THREE.Group;
  readonly wakeLayer: THREE.Group;
  readonly groundLayer: THREE.Group;
  readonly shadedMat: THREE.MeshBasicMaterial;
  readonly primaryMat: THREE.MeshBasicMaterial;
  readonly secondaryMat: THREE.MeshBasicMaterial;
  readonly darkCoreMat: THREE.MeshBasicMaterial;
  readonly waveMat: THREE.ShaderMaterial;
  readonly parts: Record<string, THREE.Object3D>;
  readonly partLists: Record<string, THREE.Object3D[]>;
  active: boolean;
  mode: 'timed' | 'synced';
  syncKey: string | number | null;
  syncStamp: number;
  spawnOrder: number;
  age: number;
  duration: number;
  speed: number;
  scale: number;
  yaw: number;
  pitch: number;
  roll: number;
  phaseOffset: number;
  readonly origin: THREE.Vector3;
  readonly dir: THREE.Vector3;
  readonly primaryRgb: [number, number, number];
  readonly secondaryRgb: [number, number, number];
  readonly phaseScratch: BladeWavePhaseState;
  readonly handle: {
    id: number;
    kind: BladeWaveKind;
    stage: BladeWaveStage;
    progress: number;
    distanceTraveled: number;
    active: boolean;
  };
}

function evaluateWavePhase(uRaw: number, out: BladeWavePhaseState): BladeWavePhaseState {
  const u = clamp(uRaw, 0, 1);
  out.u = u;

  if (u < RELEASE_END) {
    const r = u / RELEASE_END;
    const snap = easeOutBack(r, 2.05);
    const sc = clamp(lerp(0.35, 1.0, snap) + 0.12 * Math.sin(r * Math.PI), 0.35, 1.16);
    out.stage = 'release';
    out.release = r;
    out.flight = 0;
    out.impact = 0;
    out.spanScale = sc;
    out.thickScale = sc;
    out.visibility = smoothstep(0, 0.20, r);
    out.surge = 0.55 + 0.45 * Math.sin(r * Math.PI);
  } else if (u < FLIGHT_END) {
    const f = (u - RELEASE_END) / (FLIGHT_END - RELEASE_END);
    const settle = smoothstep(0, 0.14, f);
    out.stage = 'flight';
    out.release = 1;
    out.flight = f;
    out.impact = 0;
    out.spanScale = lerp(1.06, 1.0, settle);
    out.thickScale = lerp(1.04, 1.0, settle);
    out.visibility = 1.0;
    out.surge = lerp(0.55, 0.35, f);
  } else {
    const k = (u - FLIGHT_END) / (1.0 - FLIGHT_END);
    const flare = easeOutExpo(clamp(k * 1.4, 0, 1));
    const collapse = smoothstep(0, 1, k);
    out.stage = 'impact';
    out.release = 1;
    out.flight = 1;
    out.impact = k;
    out.spanScale = lerp(1.0, 1.24, flare);
    out.thickScale = lerp(1.0, 0.12, collapse);
    out.visibility = 1 - smoothstep(0.16, 1.0, k);
    out.surge = lerp(0.85, 0.0, collapse);
  }
  return out;
}

// ============================================================================
// 4. Sculpted Blade-Wave Crescent Builders & Animators (4 Archetypes)
// ============================================================================

// ----------------------------------------------------------------------------
// 4A. Archetypes 1 & 2: Solar Dawn Wave & Glacial Moonlight Arc
// ----------------------------------------------------------------------------

interface SgEmberSeed {
  readonly baseX: number;
  readonly baseY: number;
  readonly zMin: number;
  readonly zMax: number;
  readonly speed: number;
  readonly phase: number;
  readonly spinRate: number;
  readonly radius: number;
  readonly halfLen: number;
  readonly usePrimary: boolean;
}

interface SgSolarFinConfig {
  readonly name: string;
  readonly side: -1 | 1;
  readonly tier: 0 | 1;
  readonly anchorX: number;
  readonly anchorY: number;
  readonly anchorZ: number;
  readonly sweepLen: number;
  readonly outFlare: number;
  readonly yDrift: number;
  readonly baseRadius: number;
  readonly phase: number;
}

interface SgFrostSplinterSeed {
  readonly baseX: number;
  readonly baseY: number;
  readonly zMin: number;
  readonly zMax: number;
  readonly speed: number;
  readonly phase: number;
  readonly spinRate: number;
  readonly radius: number;
  readonly halfLen: number;
  readonly matKind: 0 | 1 | 2; // 0 = shaded sapphire-silver, 1 = primary frost-cyan, 2 = secondary silver-cyan
}

interface SgFrostCrestConfig {
  readonly name: string;
  readonly x: number;
  readonly z: number;
  readonly height: number;
  readonly rx: number;
  readonly rz: number;
  readonly rakeZ: number;
  readonly leanX: number;
  readonly useSecondary: boolean;
}

const SG_SOLAR_FIN_CONFIGS: readonly SgSolarFinConfig[] = [
  {
    name: 'l_outer',
    side: -1,
    tier: 0,
    anchorX: -1.11,
    anchorY: 0.012,
    anchorZ: -0.15,
    sweepLen: 1.48,
    outFlare: 0.085,
    yDrift: 0.042,
    baseRadius: 0.021,
    phase: 0.0,
  },
  {
    name: 'r_outer',
    side: 1,
    tier: 0,
    anchorX: 1.11,
    anchorY: 0.012,
    anchorZ: -0.15,
    sweepLen: 1.48,
    outFlare: 0.085,
    yDrift: 0.042,
    baseRadius: 0.021,
    phase: 0.85,
  },
  {
    name: 'l_inner',
    side: -1,
    tier: 1,
    anchorX: -1.05,
    anchorY: -0.016,
    anchorZ: -0.22,
    sweepLen: 1.24,
    outFlare: 0.07,
    yDrift: -0.046,
    baseRadius: 0.018,
    phase: 1.7,
  },
  {
    name: 'r_inner',
    side: 1,
    tier: 1,
    anchorX: 1.05,
    anchorY: -0.016,
    anchorZ: -0.22,
    sweepLen: 1.24,
    outFlare: 0.07,
    yDrift: -0.046,
    baseRadius: 0.018,
    phase: 2.55,
  },
];

const SG_SOLAR_EMBER_SEEDS: readonly SgEmberSeed[] = [
  { baseX: -1.04, baseY: 0.05, zMin: -0.46, zMax: -1.96, speed: 0.72, phase: 0.05, spinRate: 4.8, radius: 0.026, halfLen: 0.11, usePrimary: true },
  { baseX: 1.04, baseY: -0.04, zMin: -0.48, zMax: -1.98, speed: 0.76, phase: 0.38, spinRate: -5.1, radius: 0.026, halfLen: 0.11, usePrimary: true },
  { baseX: -0.78, baseY: -0.07, zMin: -0.52, zMax: -2.04, speed: 0.68, phase: 0.62, spinRate: 5.5, radius: 0.032, halfLen: 0.14, usePrimary: false },
  { baseX: 0.78, baseY: 0.07, zMin: -0.50, zMax: -2.02, speed: 0.70, phase: 0.19, spinRate: -4.6, radius: 0.032, halfLen: 0.14, usePrimary: false },
  { baseX: -0.52, baseY: 0.08, zMin: -0.55, zMax: -2.08, speed: 0.82, phase: 0.81, spinRate: 6.0, radius: 0.028, halfLen: 0.13, usePrimary: true },
  { baseX: 0.52, baseY: -0.08, zMin: -0.55, zMax: -2.08, speed: 0.80, phase: 0.47, spinRate: -5.8, radius: 0.028, halfLen: 0.13, usePrimary: true },
  { baseX: -0.26, baseY: -0.05, zMin: -0.58, zMax: -2.10, speed: 0.88, phase: 0.29, spinRate: 4.9, radius: 0.036, halfLen: 0.16, usePrimary: false },
  { baseX: 0.26, baseY: 0.06, zMin: -0.58, zMax: -2.10, speed: 0.86, phase: 0.73, spinRate: -5.2, radius: 0.036, halfLen: 0.16, usePrimary: false },
  { baseX: -0.08, baseY: 0.09, zMin: -0.45, zMax: -1.88, speed: 0.94, phase: 0.54, spinRate: 6.4, radius: 0.024, halfLen: 0.10, usePrimary: true },
  { baseX: 0.08, baseY: -0.09, zMin: -0.45, zMax: -1.88, speed: 0.92, phase: 0.91, spinRate: -6.2, radius: 0.024, halfLen: 0.10, usePrimary: true },
];

const SG_FROST_SPLINTER_SEEDS: readonly SgFrostSplinterSeed[] = [
  { baseX: -1.04, baseY: 0.04, zMin: -0.36, zMax: -2.04, speed: 0.70, phase: 0.06, spinRate: 5.4, radius: 0.028, halfLen: 0.13, matKind: 0 },
  { baseX: 1.04, baseY: -0.04, zMin: -0.38, zMax: -2.06, speed: 0.72, phase: 0.52, spinRate: -5.6, radius: 0.028, halfLen: 0.13, matKind: 0 },
  { baseX: -0.84, baseY: -0.06, zMin: -0.42, zMax: -2.12, speed: 0.78, phase: 0.24, spinRate: 6.2, radius: 0.024, halfLen: 0.12, matKind: 1 },
  { baseX: 0.84, baseY: 0.06, zMin: -0.42, zMax: -2.12, speed: 0.76, phase: 0.71, spinRate: -6.0, radius: 0.024, halfLen: 0.12, matKind: 2 },
  { baseX: -0.64, baseY: 0.08, zMin: -0.45, zMax: -2.16, speed: 0.82, phase: 0.39, spinRate: 4.8, radius: 0.036, halfLen: 0.16, matKind: 0 },
  { baseX: 0.64, baseY: -0.08, zMin: -0.45, zMax: -2.16, speed: 0.84, phase: 0.88, spinRate: -4.9, radius: 0.036, halfLen: 0.16, matKind: 0 },
  { baseX: -0.44, baseY: -0.07, zMin: -0.48, zMax: -2.18, speed: 0.88, phase: 0.15, spinRate: 6.8, radius: 0.026, halfLen: 0.14, matKind: 2 },
  { baseX: 0.44, baseY: 0.07, zMin: -0.48, zMax: -2.18, speed: 0.86, phase: 0.63, spinRate: -6.5, radius: 0.026, halfLen: 0.14, matKind: 1 },
  { baseX: -0.24, baseY: 0.06, zMin: -0.50, zMax: -2.20, speed: 0.92, phase: 0.46, spinRate: 5.2, radius: 0.038, halfLen: 0.17, matKind: 0 },
  { baseX: 0.24, baseY: -0.06, zMin: -0.50, zMax: -2.20, speed: 0.90, phase: 0.94, spinRate: -5.3, radius: 0.038, halfLen: 0.17, matKind: 0 },
  { baseX: -0.08, baseY: -0.09, zMin: -0.35, zMax: -1.94, speed: 0.96, phase: 0.31, spinRate: 7.1, radius: 0.022, halfLen: 0.11, matKind: 1 },
  { baseX: 0.08, baseY: 0.09, zMin: -0.35, zMax: -1.94, speed: 0.95, phase: 0.79, spinRate: -7.0, radius: 0.022, halfLen: 0.11, matKind: 2 },
];

const SG_FROST_CREST_CONFIGS: readonly SgFrostCrestConfig[] = [
  { name: '0', x: -0.16, z: 0.10, height: 0.096, rx: 0.044, rz: 0.095, rakeZ: -0.062, leanX: -0.024, useSecondary: false },
  { name: '1', x: 0.16, z: 0.02, height: 0.104, rx: 0.046, rz: 0.098, rakeZ: -0.068, leanX: 0.026, useSecondary: false },
  { name: '2', x: -0.22, z: -0.28, height: 0.108, rx: 0.050, rz: 0.110, rakeZ: -0.075, leanX: -0.034, useSecondary: false },
  { name: '3', x: 0.22, z: -0.44, height: 0.092, rx: 0.044, rz: 0.102, rakeZ: -0.070, leanX: 0.032, useSecondary: true },
  { name: '4', x: -0.26, z: -0.82, height: 0.098, rx: 0.048, rz: 0.112, rakeZ: -0.078, leanX: -0.038, useSecondary: false },
  { name: '5', x: 0.25, z: -1.04, height: 0.086, rx: 0.042, rz: 0.104, rakeZ: -0.072, leanX: 0.036, useSecondary: false },
  { name: '6', x: -0.21, z: -1.42, height: 0.076, rx: 0.040, rz: 0.096, rakeZ: -0.066, leanX: -0.028, useSecondary: true },
  { name: '7', x: 0.19, z: -1.78, height: 0.064, rx: 0.036, rz: 0.088, rakeZ: -0.058, leanX: 0.022, useSecondary: false },
];

/** Evaluates the exact leading edge curve of `buildBladeCrescentGeo` for razor edge alignment. */
function sgSampleCrescentLead(
  s: number,
  halfSpan: number,
  zBow: number,
  hornFlare: number,
): [number, number] {
  const absS = Math.abs(s);
  const hornBoost = hornFlare
    * Math.exp(-Math.pow((absS - 0.80) / 0.14, 2))
    * (1 - Math.pow(absS, 6));
  const x = s * halfSpan;
  const zLead = zBow * (1 - s * s * 1.38) + hornBoost;
  return [x, zLead];
}

/** Shifts a ground-layer geometry upward so its lowest vertex sits strictly at `floorY >= 0.002`. */
function sgClampGeoMinY(geo: THREE.BufferGeometry, floorY = 0.002): THREE.BufferGeometry {
  const pos = geo.getAttribute('position');
  let minY = Infinity;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    if (y < minY) minY = y;
  }
  if (Number.isFinite(minY) && minY < floorY) {
    geo.translate(0, floorY - minY, 0);
  }
  return geo;
}

/** Builds a razor leading-edge cutting wire hugging a crescent's exact bowed contour. */
function sgBuildLeadingWireGeo(
  halfSpan: number,
  zBow: number,
  hornFlare: number,
  peakRadius: number,
  segs: number,
  zOffset = 0.006,
): THREE.BufferGeometry {
  const pts: [number, number, number][] = [];
  const radii: number[] = [];
  for (let i = 0; i <= segs; i++) {
    const s = (i / segs - 0.5) * 2.0;
    const [x, zLead] = sgSampleCrescentLead(s, halfSpan, zBow, hornFlare);
    const absS = Math.abs(s);
    const tipTaper = Math.pow(Math.max(0.02, 1 - s * s), 0.42);
    const hornHighlight = 1 + 0.18 * Math.exp(-Math.pow((absS - 0.80) / 0.15, 2));
    pts.push([x, 0, zLead + zOffset]);
    radii.push(Math.max(0.0045, peakRadius * tipTaper * hornHighlight));
  }
  return buildWaveTubeGeo(pts, radii, 4, { aspect: 1.32, capEnds: true });
}

/** Builds a sculpted swept-back solar flame-fin polyline mesh anchored at local origin (0,0,0). */
function sgBuildSolarFinGeo(
  cfg: SgSolarFinConfig,
  isFlameStreak: boolean,
): THREE.BufferGeometry {
  const segs = 10;
  const pts: [number, number, number][] = [];
  const radii: number[] = [];
  const len = isFlameStreak ? cfg.sweepLen * 1.04 : cfg.sweepLen * 0.88;
  const side = cfg.side;
  const rScale = isFlameStreak ? 0.72 : 1.0;

  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    // Outward flare near base, graceful inward whip toward the razor tail tip
    const flare = Math.sin(u * Math.PI * 0.82) * cfg.outFlare - u * u * 0.09;
    const x = side * (flare + (isFlameStreak ? 0.018 * (1 - u * 0.6) : 0));
    const y = cfg.yDrift * Math.sin(u * Math.PI * 0.9) + (isFlameStreak ? side * 0.005 * Math.sin(u * Math.PI) : 0);
    const z = -u * len;
    pts.push([x, y, z]);
    const env = Math.pow(Math.sin(clamp(u, 0.02, 0.99) * Math.PI), 0.58) * (1 - u * 0.42);
    radii.push(Math.max(0.0035, cfg.baseRadius * rScale * (0.28 + 0.92 * env)));
  }

  if (isFlameStreak) {
    return buildWaveTubeGeo(pts, radii, 4, { aspect: 2.35, capEnds: true });
  }
  return buildWaveTubeGeo(pts, radii, 4, {
    aspect: 3.10,
    capEnds: true,
    shade: { baseHex: 0x6a3c12, rimHex: 0xc89028, metallicSpec: 0.44, aoStrength: 0.24 },
  });
}

/** Builds a trailing crystalline moonlight ribbon streamer curving cleanly backward from a horn. */
function sgBuildGlacialRibbonGeo(
  side: -1 | 1,
  length: number,
  swayAmp: number,
  yCurve: number,
  peakRadius: number,
): THREE.BufferGeometry {
  const segs = 12;
  const pts: [number, number, number][] = [];
  const radii: number[] = [];
  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const x = side * (Math.sin(u * Math.PI * 1.15) * swayAmp - u * u * 0.14);
    const y = yCurve * Math.sin(u * Math.PI * 0.95);
    const z = -u * length;
    pts.push([x, y, z]);
    const env = Math.pow(Math.max(0.02, 1 - u), 0.65) * (0.35 + 0.65 * Math.sin(Math.min(1, u * 4.5) * Math.PI * 0.5));
    radii.push(Math.max(0.0032, peakRadius * env));
  }
  return buildWaveTubeGeo(pts, radii, 4, { aspect: 2.65, capEnds: true });
}

/** Builds a faceted raked ground ice-crest tooth strictly at local `y = 0.002..height`. */
function sgBuildFrostToothGeo(cfg: SgFrostCrestConfig): THREE.BufferGeometry {
  const h = clamp(cfg.height, 0.04, 0.108);
  const rings: LoftRing[] = [
    { y: 0.002, rx: cfg.rx, rz: cfg.rz, frontCrest: cfg.rz * 0.18, sideFlare: cfg.rx * 0.22 },
    {
      y: lerp(0.002, h, 0.38),
      rx: cfg.rx * 0.78,
      rz: cfg.rz * 0.74,
      xOff: cfg.leanX * 0.38,
      zOff: cfg.rakeZ * 0.34,
      frontCrest: cfg.rz * 0.24,
      backCrest: cfg.rz * 0.16,
      sideFlare: cfg.rx * 0.18,
    },
    {
      y: lerp(0.002, h, 0.74),
      rx: cfg.rx * 0.36,
      rz: cfg.rz * 0.38,
      xOff: cfg.leanX * 0.76,
      zOff: cfg.rakeZ * 0.72,
      frontCrest: cfg.rz * 0.12,
    },
    {
      y: h,
      rx: 0.004,
      rz: 0.004,
      xOff: cfg.leanX,
      zOff: cfg.rakeZ,
    },
  ];
  return buildWaveLoftGeo(rings, 5, 0x204d82, 0x90e0ff, {
    capTop: true,
    capBottom: true,
    aoStrength: 0.24,
    metallicSpec: 0.44,
    bakeColor: !cfg.useSecondary,
  });
}

// ----------------------------------------------------------------------------
// Archetype 1: Solar Dawn Wave (`solar_dawn_wave`)
// ----------------------------------------------------------------------------

function buildSolarWaveSlot(ctx: BladeWaveBuildCtx): void {
  // 1. Core Layer: Horizontal Sweeping Double-Horned Golden-Ochre Dawn-Blade Wave
  const outerShellGeo = ctx.trackGeo(
    buildBladeCrescentGeo(1.28, 0.72, 0.078, 0.66, 24, { hornFlare: 0.24 }),
  );
  const outerShell = new THREE.Mesh(outerShellGeo, ctx.waveMat);
  outerShell.name = 'sg_solar_crescent_shell';
  ctx.coreLayer.add(outerShell);
  ctx.parts.sgSolarShell = outerShell;

  const bronzeCoreGeo = ctx.trackGeo(
    buildBladeCrescentGeo(1.06, 0.44, 0.052, 0.56, 20, {
      hornFlare: 0.16,
      shade: { baseHex: 0x623a12, rimHex: 0xc28c28, metallicSpec: 0.42, aoStrength: 0.26 },
    }),
  );
  const bronzeCore = new THREE.Mesh(bronzeCoreGeo, ctx.shadedMat);
  bronzeCore.name = 'sg_solar_bronze_core';
  bronzeCore.position.z = -0.025;
  ctx.coreLayer.add(bronzeCore);
  ctx.parts.sgSolarCore = bronzeCore;

  const darkSpineGeo = ctx.trackGeo(
    buildBladeCrescentGeo(0.92, 0.24, 0.036, 0.48, 16, { hornFlare: 0.12 }),
  );
  const darkSpine = new THREE.Mesh(darkSpineGeo, ctx.darkCoreMat);
  darkSpine.name = 'sg_solar_dark_spine';
  darkSpine.position.z = -0.05;
  ctx.coreLayer.add(darkSpine);

  const leadingWireGeo = ctx.trackGeo(sgBuildLeadingWireGeo(1.29, 0.665, 0.24, 0.022, 24, 0.008));
  const leadingWire = new THREE.Mesh(leadingWireGeo, ctx.primaryMat);
  leadingWire.name = 'sg_solar_leading_wire';
  ctx.coreLayer.add(leadingWire);
  ctx.parts.sgSolarWire = leadingWire;

  // Sculpted dorsal burnished-gold chevron ridge + twin blazing solar spine ribs
  const crownPts: [number, number, number][] = [
    [-0.50, 0.024, 0.22],
    [-0.24, 0.054, 0.44],
    [0.0, 0.068, 0.54],
    [0.24, 0.054, 0.44],
    [0.50, 0.024, 0.22],
  ];
  const crownGeo = ctx.trackGeo(
    buildWaveTubeGeo(crownPts, [0.008, 0.020, 0.028, 0.020, 0.008], 4, {
      aspect: 1.9,
      capEnds: true,
      shade: { baseHex: 0x704214, rimHex: 0xd0962c, metallicSpec: 0.46, aoStrength: 0.24 },
    }),
  );
  const crownCrest = new THREE.Mesh(crownGeo, ctx.shadedMat);
  crownCrest.name = 'sg_solar_crown_crest';
  ctx.coreLayer.add(crownCrest);

  for (let sideIdx = 0; sideIdx < 2; sideIdx++) {
    const side = sideIdx === 0 ? -1 : 1;
    const ribPts: [number, number, number][] = [
      [side * 0.14, 0.042, 0.40],
      [side * 0.46, 0.036, 0.26],
      [side * 0.78, 0.022, 0.08],
      [side * 1.04, 0.008, -0.08],
    ];
    const ribGeo = ctx.trackGeo(
      buildWaveTubeGeo(ribPts, [0.009, 0.014, 0.012, 0.005], 4, { aspect: 1.8, capEnds: true }),
    );
    const ribMesh = new THREE.Mesh(ribGeo, ctx.secondaryMat);
    ribMesh.name = side < 0 ? 'sg_solar_dorsal_rib_l' : 'sg_solar_dorsal_rib_r';
    ctx.coreLayer.add(ribMesh);
  }

  // 2. Accent Layer: Twin Pairs of Swept Solar Flame-Fins trailing from the double horns
  const fins: THREE.Object3D[] = [];
  for (let i = 0; i < SG_SOLAR_FIN_CONFIGS.length; i++) {
    const cfg = SG_SOLAR_FIN_CONFIGS[i];
    const finGroup = new THREE.Group();
    finGroup.name = `sg_solar_fin_${cfg.name}`;
    finGroup.position.set(cfg.anchorX, cfg.anchorY, cfg.anchorZ);

    const bronzeFinGeo = ctx.trackGeo(sgBuildSolarFinGeo(cfg, false));
    const bronzeFin = new THREE.Mesh(bronzeFinGeo, ctx.shadedMat);
    bronzeFin.name = `sg_solar_fin_bronze_${cfg.name}`;
    finGroup.add(bronzeFin);

    const flameFinGeo = ctx.trackGeo(sgBuildSolarFinGeo(cfg, true));
    const flameFin = new THREE.Mesh(
      flameFinGeo,
      cfg.tier === 0 ? ctx.primaryMat : ctx.secondaryMat,
    );
    flameFin.name = `sg_solar_fin_flame_${cfg.name}`;
    finGroup.add(flameFin);

    ctx.accentLayer.add(finGroup);
    fins.push(finGroup);
  }
  ctx.partLists.sgSolarFins = fins;

  // 3. Wake Layer: 10 Faceted Glowing Ember Wake Motes
  const embers: THREE.Object3D[] = [];
  for (let i = 0; i < SG_SOLAR_EMBER_SEEDS.length; i++) {
    const seed = SG_SOLAR_EMBER_SEEDS[i];
    const emberGeo = ctx.trackGeo(buildWaveSplinterGeo(seed.radius, seed.halfLen, 4));
    const ember = new THREE.Mesh(
      emberGeo,
      seed.usePrimary ? ctx.primaryMat : ctx.secondaryMat,
    );
    ember.name = `sg_solar_ember_${i}`;
    ember.position.set(seed.baseX, seed.baseY, lerp(seed.zMin, seed.zMax, seed.phase));
    ctx.wakeLayer.add(ember);
    embers.push(ember);
  }
  ctx.partLists.sgSolarEmbers = embers;

  // 4. Ground Layer: Subtle Scorched Golden Heat-Shimmer Ground Wake Trail (strictly local y >= 0.002)
  const groundWake = new THREE.Group();
  groundWake.name = 'sg_solar_ground_wake';

  const scorchPts: [number, number, number][] = [
    [0, 0.008, 0.15],
    [0, 0.008, -0.35],
    [0, 0.008, -1.00],
    [0, 0.008, -1.65],
  ];
  const scorchGeo = ctx.trackGeo(
    sgClampGeoMinY(
      buildWaveTubeGeo(scorchPts, [0.004, 0.007, 0.006, 0.003], 4, { aspect: 24, capEnds: true }),
      0.002,
    ),
  );
  const scorchMesh = new THREE.Mesh(scorchGeo, ctx.darkCoreMat);
  scorchMesh.name = 'sg_solar_ground_scorch';
  groundWake.add(scorchMesh);

  const emberSegs = 11;
  const emberStreakPts: [number, number, number][] = [];
  const emberStreakRadii: number[] = [];
  for (let i = 0; i <= emberSegs; i++) {
    const u = i / emberSegs;
    const z = lerp(0.14, -1.60, u);
    const sway = Math.sin(u * Math.PI * 2.0) * 0.016 * Math.sin(u * Math.PI);
    emberStreakPts.push([sway, 0.012, z]);
    emberStreakRadii.push(lerp(0.001, 0.0068, Math.pow(Math.sin(u * Math.PI), 0.72)));
  }
  const emberStreakGeo = ctx.trackGeo(
    sgClampGeoMinY(
      buildWaveTubeGeo(emberStreakPts, emberStreakRadii, 4, { aspect: 10.5, capEnds: true }),
      0.006,
    ),
  );
  const emberStreak = new THREE.Mesh(emberStreakGeo, ctx.secondaryMat);
  emberStreak.name = 'sg_solar_ground_ember_streak';
  groundWake.add(emberStreak);

  // 14 smooth curved arc points per flank with razor-tapered 0.001 tips (ZERO polygonal bracket elbows!)
  const flankSegs = 13;
  for (let sideIdx = 0; sideIdx < 2; sideIdx++) {
    const side = sideIdx === 0 ? -1 : 1;
    const flankPts: [number, number, number][] = [];
    const flankRadii: number[] = [];
    for (let i = 0; i <= flankSegs; i++) {
      const u = i / flankSegs;
      const z = lerp(0.02, -1.56, u);
      const bow = Math.sin(Math.pow(u, 0.86) * Math.PI);
      const x = side * (0.20 + 0.21 * bow + 0.035 * u);
      flankPts.push([x, 0.010, z]);
      flankRadii.push(lerp(0.001, 0.0046, Math.pow(Math.sin(u * Math.PI), 0.80)));
    }
    const flankGeo = ctx.trackGeo(
      sgClampGeoMinY(
        buildWaveTubeGeo(flankPts, flankRadii, 4, { aspect: 5.5, capEnds: true }),
        0.004,
      ),
    );
    const flankMesh = new THREE.Mesh(flankGeo, ctx.primaryMat);
    flankMesh.name = side < 0 ? 'sg_solar_ground_shimmer_l' : 'sg_solar_ground_shimmer_r';
    groundWake.add(flankMesh);
  }

  ctx.groundLayer.add(groundWake);
  ctx.parts.sgSolarGroundWake = groundWake;
}

function animateSolarWave(slot: BladeWaveSlot, ph: BladeWavePhaseState, t: number): void {
  const time = t + slot.phaseOffset;
  const vis = ph.visibility;

  // Strictly clamped HDR <= 1.68 with rhythmic solar surge pulse
  const shimmer = 0.94 + 0.08 * Math.sin(time * 12.5) + 0.06 * ph.surge;
  setWaveHDR(
    slot.primaryMat.color,
    slot.primaryRgb[0] * shimmer,
    slot.primaryRgb[1] * shimmer,
    slot.primaryRgb[2] * shimmer,
    1.68,
  );
  const secPulse = 0.92 + 0.10 * Math.cos(time * 9.8) + 0.08 * ph.surge;
  setWaveHDR(
    slot.secondaryMat.color,
    slot.secondaryRgb[0] * secPulse,
    slot.secondaryRgb[1] * secPulse,
    slot.secondaryRgb[2] * secPulse,
    1.64,
  );

  slot.shadedMat.opacity = vis * 0.96;
  slot.darkCoreMat.opacity = vis * 0.96;
  slot.primaryMat.opacity = vis * (0.86 + 0.12 * ph.surge);
  slot.secondaryMat.opacity = vis * (0.80 + 0.14 * ph.surge);

  // Crisp aerodynamic micro-banking & release/impact drive on coreLayer
  const impactFlare = ph.impact;
  slot.coreLayer.position.set(0, 0, lerp(0.06, 0.0, ph.release) + impactFlare * 0.08);
  slot.coreLayer.rotation.set(
    Math.sin(time * 7.2) * 0.018,
    0,
    Math.sin(time * 5.6) * 0.022,
  );

  // Animate twin swept solar flame-fins (fluttering in flight, flaring cleanly on impact)
  const fins = slot.partLists.sgSolarFins;
  if (fins) {
    for (let i = 0; i < fins.length; i++) {
      const fin = fins[i];
      const cfg = SG_SOLAR_FIN_CONFIGS[i];
      const waveA = Math.sin(time * 13.5 + cfg.phase);
      const waveB = Math.cos(time * 9.2 + cfg.phase * 1.4);
      const impactSpread = cfg.side * impactFlare * 0.12;
      fin.rotation.set(
        waveB * 0.028 * (cfg.tier === 0 ? 1 : -1),
        cfg.side * (0.04 + 0.055 * waveA) + impactSpread,
        waveA * 0.045,
      );
      const stretchZ = lerp(0.62, 1.06, ph.release) + 0.08 * waveA + impactFlare * 0.14;
      fin.scale.set(1 + impactFlare * 0.12, 1, clamp(stretchZ, 0.45, 1.28));
    }
  }

  // Animate 10 glowing ember wake motes streaming along curved wake (zero allocations!)
  const embers = slot.partLists.sgSolarEmbers;
  if (embers) {
    const distDrive = slot.age * 1.65;
    for (let i = 0; i < embers.length; i++) {
      const ember = embers[i];
      const seed = SG_SOLAR_EMBER_SEEDS[i];
      const cycle = (seed.phase + distDrive * seed.speed) % 1.0;
      const z = lerp(seed.zMin, seed.zMax, cycle);
      const driftX = clamp(
        seed.baseX * (1 + cycle * 0.10 + impactFlare * 0.14)
          + Math.sin(time * 8.4 + i * 1.7) * 0.036,
        -1.24,
        1.24,
      );
      const driftY = clamp(
        seed.baseY + Math.cos(time * 7.6 + i * 2.1) * 0.032,
        -0.15,
        0.15,
      );
      ember.position.set(driftX, driftY, z);
      ember.rotation.set(
        Math.sin(time * 5.0 + i) * 0.18,
        Math.cos(time * 4.2 + i) * 0.15,
        time * seed.spinRate,
      );
      const lifeEnv = smoothstep(0.0, 0.16, cycle) * (1 - smoothstep(0.70, 1.0, cycle));
      const sc = Math.max(0.01, lifeEnv * (0.85 + 0.25 * Math.sin(time * 14.0 + i)) * (1 - impactFlare * 0.35));
      ember.scale.setScalar(sc);
    }
  }

  // Ground scorched heat-shimmer wake (stays >= 0.020m world Y, attenuates cleanly with altitude)
  const groundWake = slot.parts.sgSolarGroundWake;
  if (groundWake) {
    const heightProx = smoothstep(9.0, 0.9, slot.root.position.y);
    groundWake.visible = vis > 0.02;
    const wakeLen = lerp(0.42, 1.12, smoothstep(0.0, 0.45, ph.u)) * (1 + impactFlare * 0.18);
    const wakeWidth = lerp(0.75, 1.08, ph.release) * (1 + impactFlare * 0.26) * (0.48 + 0.52 * heightProx);
    groundWake.scale.set(wakeWidth, 1.0, wakeLen);
  }
}

// ----------------------------------------------------------------------------
// Archetype 2: Glacial Moonlight Arc (`glacial_moonlight_arc`)
// ----------------------------------------------------------------------------

function buildGlacialWaveSlot(ctx: BladeWaveBuildCtx): void {
  // 1. Core Layer: Angled Royal-Sapphire & Silver Moonlight Greatsword Crescent Arc
  const prismShellGeo = ctx.trackGeo(
    buildBladeCrescentGeo(1.20, 0.74, 0.088, 0.68, 22, {
      hornFlare: 0.12,
      flatFaceted: true,
    }),
  );
  const prismShell = new THREE.Mesh(prismShellGeo, ctx.waveMat);
  prismShell.name = 'sg_glacial_prism_shell';
  ctx.coreLayer.add(prismShell);
  ctx.parts.sgGlacialShell = prismShell;

  const sapphireCoreGeo = ctx.trackGeo(
    buildBladeCrescentGeo(0.96, 0.46, 0.058, 0.56, 16, {
      flatFaceted: true,
      shade: { baseHex: 0x163868, rimHex: 0x8ad8f8, metallicSpec: 0.46, aoStrength: 0.24 },
    }),
  );
  const sapphireCore = new THREE.Mesh(sapphireCoreGeo, ctx.shadedMat);
  sapphireCore.name = 'sg_glacial_sapphire_core';
  sapphireCore.position.z = -0.022;
  ctx.coreLayer.add(sapphireCore);
  ctx.parts.sgGlacialCore = sapphireCore;

  const navySpineGeo = ctx.trackGeo(
    buildBladeCrescentGeo(0.82, 0.24, 0.038, 0.46, 14, { flatFaceted: true }),
  );
  const navySpine = new THREE.Mesh(navySpineGeo, ctx.darkCoreMat);
  navySpine.name = 'sg_glacial_navy_spine';
  navySpine.position.z = -0.048;
  ctx.coreLayer.add(navySpine);

  const leadingRidgeGeo = ctx.trackGeo(sgBuildLeadingWireGeo(1.21, 0.685, 0.12, 0.020, 22, 0.007));
  const leadingRidge = new THREE.Mesh(leadingRidgeGeo, ctx.primaryMat);
  leadingRidge.name = 'sg_glacial_leading_ridge';
  ctx.coreLayer.add(leadingRidge);
  ctx.parts.sgGlacialRidge = leadingRidge;

  // Silver-cyan dorsal chevron crystal ribs across upper & lower bevels
  const chevrons: THREE.Object3D[] = [];
  const chevronSpans = [0.36, 0.62, 0.84];
  const chevronZApex = [0.52, 0.36, 0.18];
  const chevronZBack = [0.22, 0.02, -0.14];
  for (let i = 0; i < chevronSpans.length; i++) {
    const sp = chevronSpans[i];
    const zA = chevronZApex[i];
    const zB = chevronZBack[i];
    const yPeak = 0.058 - i * 0.011;
    const chevPts: [number, number, number][] = [
      [-sp, yPeak * 0.45, zB],
      [-sp * 0.48, yPeak * 0.92, lerp(zB, zA, 0.62)],
      [0, yPeak, zA],
      [sp * 0.48, yPeak * 0.92, lerp(zB, zA, 0.62)],
      [sp, yPeak * 0.45, zB],
    ];
    const chevGeo = ctx.trackGeo(
      buildWaveTubeGeo(chevPts, [0.005, 0.011, 0.014, 0.011, 0.005], 4, { aspect: 1.55, capEnds: true }),
    );
    const upperChev = new THREE.Mesh(chevGeo, ctx.secondaryMat);
    upperChev.name = `sg_glacial_dorsal_chevron_top_${i}`;
    ctx.coreLayer.add(upperChev);
    chevrons.push(upperChev);

    // Underside matching crystal chevron so angled/3-4 underside views read equally crisp
    const lowerChev = new THREE.Mesh(chevGeo, ctx.secondaryMat);
    lowerChev.name = `sg_glacial_dorsal_chevron_bot_${i}`;
    lowerChev.scale.y = -1;
    ctx.coreLayer.add(lowerChev);
    chevrons.push(lowerChev);
  }
  ctx.partLists.sgGlacialChevrons = chevrons;

  // 2. Accent Layer: Twin Trailing Crystalline Moonlight Ribbon Streamers from both horns
  const ribbons: THREE.Object3D[] = [];
  for (let sideIdx = 0; sideIdx < 2; sideIdx++) {
    const side: -1 | 1 = sideIdx === 0 ? -1 : 1;
    const tag = side < 0 ? 'l' : 'r';

    const outerRibbonGeo = ctx.trackGeo(sgBuildGlacialRibbonGeo(side, 1.44, 0.095, 0.045, 0.016));
    const outerRibbon = new THREE.Mesh(outerRibbonGeo, ctx.primaryMat);
    outerRibbon.name = `sg_glacial_ribbon_outer_${tag}`;
    outerRibbon.position.set(side * 1.11, 0.014, -0.10);
    ctx.accentLayer.add(outerRibbon);
    ribbons.push(outerRibbon);

    const innerRibbonGeo = ctx.trackGeo(sgBuildGlacialRibbonGeo(side, 1.26, 0.075, -0.052, 0.013));
    const innerRibbon = new THREE.Mesh(innerRibbonGeo, ctx.secondaryMat);
    innerRibbon.name = `sg_glacial_ribbon_inner_${tag}`;
    innerRibbon.position.set(side * 0.86, -0.016, -0.16);
    ctx.accentLayer.add(innerRibbon);
    ribbons.push(innerRibbon);
  }
  ctx.partLists.sgGlacialRibbons = ribbons;

  // 3. Wake Layer: 12 Trailing Sculpted Hexagonal Diamond Ice-Splinters
  const splinters: THREE.Object3D[] = [];
  for (let i = 0; i < SG_FROST_SPLINTER_SEEDS.length; i++) {
    const seed = SG_FROST_SPLINTER_SEEDS[i];
    const mat = seed.matKind === 0
      ? ctx.shadedMat
      : seed.matKind === 1
        ? ctx.primaryMat
        : ctx.secondaryMat;
    const splinterGeo = ctx.trackGeo(
      seed.matKind === 0
        ? buildWaveSplinterGeo(seed.radius, seed.halfLen, 6, {
            shade: { baseHex: 0x1d477c, rimHex: 0x94e0ff, metallicSpec: 0.48, aoStrength: 0.22 },
          })
        : buildWaveSplinterGeo(seed.radius, seed.halfLen, 6),
    );
    const splinter = new THREE.Mesh(splinterGeo, mat);
    splinter.name = `sg_glacial_splinter_${i}`;
    splinter.position.set(seed.baseX, seed.baseY, lerp(seed.zMin, seed.zMax, seed.phase));
    ctx.wakeLayer.add(splinter);
    splinters.push(splinter);
  }
  ctx.partLists.sgFrostSplinters = splinters;

  // 4. Ground Layer: Sculpted Jagged Crystalline Ground Frost-Dust Wake Ridge (local y = 0.002..0.11)
  const frostWake = new THREE.Group();
  frostWake.name = 'sg_glacial_wake_ridge';

  const troughPts: [number, number, number][] = [
    [0, 0.008, 0.20],
    [0, 0.008, -0.45],
    [0, 0.008, -1.30],
    [0, 0.008, -2.10],
  ];
  const troughGeo = ctx.trackGeo(
    sgClampGeoMinY(
      buildWaveTubeGeo(troughPts, [0.004, 0.007, 0.0065, 0.003], 4, { aspect: 28, capEnds: true }),
      0.002,
    ),
  );
  const troughMesh = new THREE.Mesh(troughGeo, ctx.darkCoreMat);
  troughMesh.name = 'sg_glacial_ground_trough';
  frostWake.add(troughMesh);

  const seamPts: [number, number, number][] = [
    [0, 0.013, 0.18],
    [-0.018, 0.013, -0.48],
    [0.022, 0.013, -1.26],
    [0, 0.013, -2.02],
  ];
  const seamGeo = ctx.trackGeo(
    sgClampGeoMinY(
      buildWaveTubeGeo(seamPts, [0.004, 0.007, 0.006, 0.0025], 4, { aspect: 10.5, capEnds: true }),
      0.006,
    ),
  );
  const seamMesh = new THREE.Mesh(seamGeo, ctx.primaryMat);
  seamMesh.name = 'sg_glacial_ground_frost_seam';
  frostWake.add(seamMesh);

  // Twin low faceted frost-slate flank rime ridges
  for (let sideIdx = 0; sideIdx < 2; sideIdx++) {
    const side = sideIdx === 0 ? -1 : 1;
    const rimePts: [number, number, number][] = [
      [side * 0.13, 0.018, 0.14],
      [side * 0.24, 0.024, -0.46],
      [side * 0.29, 0.022, -1.24],
      [side * 0.18, 0.012, -2.04],
    ];
    const rimeGeo = ctx.trackGeo(
      sgClampGeoMinY(
        buildWaveTubeGeo(rimePts, [0.009, 0.017, 0.015, 0.006], 4, {
          aspect: 4.8,
          capEnds: true,
          shade: { baseHex: 0x1a3e6c, rimHex: 0x86d6f6, metallicSpec: 0.42, aoStrength: 0.24 },
        }),
        0.002,
      ),
    );
    const rimeMesh = new THREE.Mesh(rimeGeo, ctx.shadedMat);
    rimeMesh.name = side < 0 ? 'sg_glacial_ground_rime_l' : 'sg_glacial_ground_rime_r';
    frostWake.add(rimeMesh);
  }

  // 8 Sculpted Jagged Crystalline Ice-Crest Teeth along the frost furrow (y = 0.002..0.108)
  for (let i = 0; i < SG_FROST_CREST_CONFIGS.length; i++) {
    const cfg = SG_FROST_CREST_CONFIGS[i];
    const toothGeo = ctx.trackGeo(sgBuildFrostToothGeo(cfg));
    const toothMesh = new THREE.Mesh(
      toothGeo,
      cfg.useSecondary ? ctx.secondaryMat : ctx.shadedMat,
    );
    toothMesh.name = `sg_glacial_ground_crest_${cfg.name}`;
    toothMesh.position.set(cfg.x, 0, cfg.z);
    frostWake.add(toothMesh);
  }

  ctx.groundLayer.add(frostWake);
  ctx.parts.sgFrostGroundWake = frostWake;
}

function animateGlacialWave(slot: BladeWaveSlot, ph: BladeWavePhaseState, t: number): void {
  const time = t + slot.phaseOffset;
  const vis = ph.visibility;

  // Strictly clamped HDR <= 1.68 with crystalline lunar shimmer
  const frostPulse = 0.94 + 0.07 * Math.sin(time * 10.2) + 0.06 * ph.surge;
  setWaveHDR(
    slot.primaryMat.color,
    slot.primaryRgb[0] * frostPulse,
    slot.primaryRgb[1] * frostPulse,
    slot.primaryRgb[2] * frostPulse,
    1.68,
  );
  const silverPulse = 0.93 + 0.08 * Math.cos(time * 8.4) + 0.06 * ph.surge;
  setWaveHDR(
    slot.secondaryMat.color,
    slot.secondaryRgb[0] * silverPulse,
    slot.secondaryRgb[1] * silverPulse,
    slot.secondaryRgb[2] * silverPulse,
    1.64,
  );

  slot.shadedMat.opacity = vis * 0.96;
  slot.darkCoreMat.opacity = vis * 0.96;
  slot.primaryMat.opacity = vis * (0.86 + 0.12 * ph.surge);
  slot.secondaryMat.opacity = vis * (0.82 + 0.12 * ph.surge);

  // Subtle crystalline harmonic resonance on coreLayer
  const impactFlare = ph.impact;
  slot.coreLayer.position.set(0, 0, lerp(0.05, 0.0, ph.release) + impactFlare * 0.07);
  slot.coreLayer.rotation.set(
    Math.sin(time * 6.4) * 0.015,
    0,
    Math.cos(time * 4.8) * 0.018,
  );

  // Undulate twin trailing moonlight ribbon streamers
  const ribbons = slot.partLists.sgGlacialRibbons;
  if (ribbons) {
    for (let i = 0; i < ribbons.length; i++) {
      const rib = ribbons[i];
      const side = i < 2 ? -1 : 1;
      const isInner = (i & 1) === 1;
      const phase = i * 1.15;
      const sway = Math.sin(time * 11.0 + phase);
      const lift = Math.cos(time * 7.8 + phase);
      rib.rotation.set(
        lift * (isInner ? -0.025 : 0.022),
        side * (0.025 + 0.042 * sway) + side * impactFlare * 0.08,
        sway * 0.036,
      );
      const lenScale = lerp(0.58, 1.05, ph.release) + 0.06 * sway + impactFlare * 0.12;
      rib.scale.set(1, 1, clamp(lenScale, 0.45, 1.24));
    }
  }

  // Stream 12 hexagonal diamond ice-splinters along curved wake with crisp axial spin
  const splinters = slot.partLists.sgFrostSplinters;
  if (splinters) {
    const distDrive = slot.age * 1.55;
    for (let i = 0; i < splinters.length; i++) {
      const splinter = splinters[i];
      const seed = SG_FROST_SPLINTER_SEEDS[i];
      const cycle = (seed.phase + distDrive * seed.speed) % 1.0;
      const z = lerp(seed.zMin, seed.zMax, cycle);
      const driftX = clamp(
        seed.baseX * (1 + cycle * 0.08 + impactFlare * 0.10) + Math.sin(time * 6.8 + i * 1.9) * 0.03,
        -1.18,
        1.18,
      );
      const driftY = clamp(
        seed.baseY + Math.cos(time * 7.2 + i * 1.6) * 0.028,
        -0.14,
        0.14,
      );
      splinter.position.set(driftX, driftY, z);
      splinter.rotation.set(
        Math.sin(time * 4.5 + i) * 0.14,
        Math.cos(time * 3.8 + i) * 0.12,
        time * seed.spinRate,
      );
      const lifeEnv = smoothstep(0.0, 0.14, cycle) * (1 - smoothstep(0.72, 1.0, cycle));
      const glint = 0.88 + 0.22 * Math.abs(Math.sin(time * 9.5 + i * 2.3));
      const sc = Math.max(0.01, lifeEnv * glint * (1 - impactFlare * 0.30));
      splinter.scale.setScalar(sc);
    }
  }

  // Ground frost-dust wake ridge (strictly local y = 0.002..0.108 -> world minY >= 0.020)
  const frostWake = slot.parts.sgFrostGroundWake;
  if (frostWake) {
    const heightProx = smoothstep(9.0, 0.85, slot.root.position.y);
    frostWake.visible = vis > 0.02;
    const wakeLen = lerp(0.38, 1.10, smoothstep(0.0, 0.42, ph.u)) * (1 + impactFlare * 0.14);
    const wakeWidth = lerp(0.78, 1.06, ph.release) * (1 + impactFlare * 0.22) * (0.48 + 0.52 * heightProx);
    const crestLift = clamp(lerp(0.45, 1.0, ph.release) * (1 - impactFlare * 0.38) * (0.55 + 0.45 * heightProx), 0.18, 1.0);
    frostWake.scale.set(wakeWidth, crestLift, wakeLen);
  }
}

// ============================================================================
// 4B. Sculpted Blade-Wave Builders & Animators:
//     - tempest_gale_crescent (Twin Interlocking Storm Sickles + Braided Lightning + Wind Streamers)
//     - nightlord_destined_cleave (Abyssal Scythe-Crescent + Bleeding Edge + Ash-Shards + Ground Rend)
// ============================================================================

interface TnSparkCfg {
  readonly baseX: number;
  readonly baseY: number;
  readonly zMin: number;
  readonly zMax: number;
  readonly speed: number;
  readonly phase: number;
  readonly radius: number;
  readonly halfLen: number;
  readonly useGold: boolean;
}

interface TnAshShardCfg {
  readonly baseX: number;
  readonly baseY: number;
  readonly zStart: number;
  readonly zSpan: number;
  readonly speed: number;
  readonly phase: number;
  readonly wobbleX: number;
  readonly wobbleY: number;
  readonly spinX: number;
  readonly spinY: number;
  readonly spinZ: number;
  readonly radius: number;
  readonly halfLen: number;
  readonly isEmber: boolean;
}

interface TnGroundFleckCfg {
  readonly x: number;
  readonly z: number;
  readonly rx: number;
  readonly ry: number;
  readonly rz: number;
  readonly tiltX: number;
  readonly tiltZ: number;
  readonly yaw: number;
  readonly phase: number;
}

const TN_TEMPEST_SPARKS: readonly TnSparkCfg[] = [
  { baseX: -0.92, baseY: 0.14, zMin: -0.32, zMax: -1.78, speed: 1.55, phase: 0.10, radius: 0.026, halfLen: 0.19, useGold: false },
  { baseX: 0.88, baseY: -0.06, zMin: -0.36, zMax: -1.85, speed: 1.72, phase: 0.34, radius: 0.024, halfLen: 0.17, useGold: true },
  { baseX: -0.46, baseY: -0.18, zMin: -0.30, zMax: -1.62, speed: 1.90, phase: 0.56, radius: 0.028, halfLen: 0.21, useGold: true },
  { baseX: 0.42, baseY: 0.16, zMin: -0.34, zMax: -1.72, speed: 1.64, phase: 0.78, radius: 0.025, halfLen: 0.18, useGold: false },
  { baseX: -0.14, baseY: 0.08, zMin: -0.40, zMax: -1.84, speed: 2.05, phase: 0.22, radius: 0.022, halfLen: 0.15, useGold: false },
  { baseX: 0.18, baseY: -0.14, zMin: -0.38, zMax: -1.68, speed: 1.82, phase: 0.65, radius: 0.023, halfLen: 0.16, useGold: true },
];

// Strictly |baseX| + wobbleX + radius <= 0.76m so even at roll = PI/2 and 1.24x impact flare
// world minY >= 1.10 - 0.76 * 1.24 = 0.157m >> 0.015m!
const TN_NIGHTLORD_ASH_SHARDS: readonly TnAshShardCfg[] = [
  { baseX: -0.62, baseY: 0.08, zStart: -0.38, zSpan: 1.55, speed: 0.72, phase: 0.06, wobbleX: 0.04, wobbleY: 0.04, spinX: 2.1, spinY: 3.4, spinZ: 1.7, radius: 0.042, halfLen: 0.16, isEmber: false },
  { baseX: 0.60, baseY: -0.07, zStart: -0.42, zSpan: 1.62, speed: 0.68, phase: 0.21, wobbleX: 0.04, wobbleY: 0.04, spinX: -2.4, spinY: 2.8, spinZ: -1.9, radius: 0.040, halfLen: 0.15, isEmber: false },
  { baseX: -0.44, baseY: -0.11, zStart: -0.48, zSpan: 1.64, speed: 0.84, phase: 0.37, wobbleX: 0.04, wobbleY: 0.05, spinX: 3.1, spinY: -2.6, spinZ: 2.3, radius: 0.028, halfLen: 0.12, isEmber: true },
  { baseX: 0.42, baseY: 0.12, zStart: -0.44, zSpan: 1.58, speed: 0.88, phase: 0.52, wobbleX: 0.04, wobbleY: 0.05, spinX: -2.9, spinY: -3.2, spinZ: 2.1, radius: 0.026, halfLen: 0.11, isEmber: true },
  { baseX: -0.24, baseY: 0.10, zStart: -0.36, zSpan: 1.72, speed: 0.76, phase: 0.68, wobbleX: 0.03, wobbleY: 0.04, spinX: 1.9, spinY: 3.6, spinZ: -2.5, radius: 0.046, halfLen: 0.18, isEmber: false },
  { baseX: 0.22, baseY: -0.09, zStart: -0.40, zSpan: 1.70, speed: 0.74, phase: 0.83, wobbleX: 0.03, wobbleY: 0.04, spinX: -2.2, spinY: 3.1, spinZ: 2.4, radius: 0.044, halfLen: 0.17, isEmber: false },
  { baseX: -0.52, baseY: -0.03, zStart: -0.56, zSpan: 1.52, speed: 0.92, phase: 0.14, wobbleX: 0.04, wobbleY: 0.04, spinX: 3.4, spinY: 2.2, spinZ: -2.8, radius: 0.025, halfLen: 0.11, isEmber: true },
  { baseX: 0.50, baseY: 0.04, zStart: -0.54, zSpan: 1.54, speed: 0.90, phase: 0.45, wobbleX: 0.04, wobbleY: 0.04, spinX: -3.3, spinY: 2.5, spinZ: 2.6, radius: 0.027, halfLen: 0.12, isEmber: true },
  { baseX: -0.08, baseY: -0.12, zStart: -0.50, zSpan: 1.62, speed: 0.65, phase: 0.74, wobbleX: 0.03, wobbleY: 0.04, spinX: 2.6, spinY: -2.9, spinZ: 1.8, radius: 0.038, halfLen: 0.15, isEmber: false },
  { baseX: 0.10, baseY: 0.11, zStart: -0.46, zSpan: 1.66, speed: 0.70, phase: 0.91, wobbleX: 0.03, wobbleY: 0.04, spinX: -2.5, spinY: -2.7, spinZ: -2.0, radius: 0.036, halfLen: 0.14, isEmber: false },
];

const TN_NIGHTLORD_GROUND_FLECKS: readonly TnGroundFleckCfg[] = [
  { x: -0.22, z: 0.04, rx: 0.038, ry: 0.068, rz: 0.056, tiltX: -0.22, tiltZ: 0.36, yaw: 0.4, phase: 0.1 },
  { x: 0.24, z: -0.26, rx: 0.042, ry: 0.076, rz: 0.060, tiltX: 0.18, tiltZ: -0.38, yaw: -0.5, phase: 1.2 },
  { x: -0.26, z: -0.68, rx: 0.044, ry: 0.080, rz: 0.062, tiltX: -0.16, tiltZ: 0.42, yaw: 0.7, phase: 2.3 },
  { x: 0.25, z: -1.04, rx: 0.040, ry: 0.072, rz: 0.058, tiltX: 0.20, tiltZ: -0.34, yaw: -0.8, phase: 3.4 },
  { x: -0.21, z: -1.42, rx: 0.036, ry: 0.064, rz: 0.052, tiltX: -0.14, tiltZ: 0.32, yaw: 0.6, phase: 4.5 },
  { x: 0.19, z: -1.76, rx: 0.034, ry: 0.060, rz: 0.048, tiltX: 0.16, tiltZ: -0.30, yaw: -0.4, phase: 5.6 },
];

function tnBuildTaperRadii(count: number, tipR: number, midR: number, power = 0.65): number[] {
  const out: number[] = [];
  const denom = Math.max(1, count - 1);
  for (let i = 0; i < count; i++) {
    const u = i / denom;
    const env = Math.pow(Math.sin(u * Math.PI), power);
    out.push(lerp(tipR, midR, env));
  }
  return out;
}

function tnHash1(n: number): number {
  const s = Math.sin(n * 12.9898 + 78.233) * 43758.5453;
  return s - Math.floor(s);
}

function tnBuildCrescentArcPoints(
  halfSpan: number,
  zBow: number,
  hornFlare: number,
  asymmetry: number,
  yCenter: number,
  segs: number,
  opts: {
    zOffset?: number;
    jaggedY?: number;
    jaggedZ?: number;
    braidAmpY?: number;
    braidFreq?: number;
    braidPhase?: number;
    seed?: number;
  } = {},
): [number, number, number][] {
  const pts: [number, number, number][] = [];
  const zOffset = opts.zOffset ?? 0.02;
  const jaggedY = opts.jaggedY ?? 0;
  const jaggedZ = opts.jaggedZ ?? 0;
  const braidAmpY = opts.braidAmpY ?? 0;
  const braidFreq = opts.braidFreq ?? 3.0;
  const braidPhase = opts.braidPhase ?? 0;
  const seed = opts.seed ?? 0;
  const hasJag = jaggedY > 1e-5 || jaggedZ > 1e-5;

  for (let i = 0; i <= segs; i++) {
    const baseU = i / segs;
    // Slight deterministic non-uniform step jitter along arc interior (breaks mechanical equal-tooth zipper)
    const stepJitter = hasJag && i > 0 && i < segs
      ? (tnHash1(i * 1.91 + seed * 7.13) - 0.5) * (0.48 / segs)
      : 0;
    const u = clamp(baseU + stepJitter, 0, 1);
    const s = (u - 0.5) * 2.0;
    const absS = Math.abs(s);
    const tipFade = Math.sin(u * Math.PI);
    const hornBoost = hornFlare * Math.exp(-Math.pow((absS - 0.80) / 0.14, 2)) * (1 - Math.pow(absS, 6));
    const x = s * halfSpan + asymmetry * (1 - absS) * 0.12;
    const zBase = zBow * (1 - s * s * 1.38) + hornBoost + zOffset;

    // Non-uniform pseudo-random razor lightning kinks hugging the crescent bevel (ZERO accordion zipper!)
    let dyJag = 0;
    let dzJag = 0;
    if (hasJag && i > 0 && i < segs) {
      const rA = tnHash1(i * 1.37 + seed * 13.7) * 2.0 - 1.0;
      const rB = tnHash1(i * 2.71 + seed * 29.3) * 2.0 - 1.0;
      const burst = tnHash1(i * 3.17 + seed * 5.9) > 0.62 ? 1.0 : 0.36;
      const waveDrift = Math.sin(i * 1.15 + seed * 3.7) * 0.35;
      dyJag = jaggedY * clamp(rA * burst + waveDrift, -1.0, 1.0) * tipFade;
      dzJag = jaggedZ * clamp(rB * burst - waveDrift * 0.7, -1.0, 1.0) * tipFade;
    }
    const dyBraid = braidAmpY * Math.sin(u * Math.PI * braidFreq + braidPhase) * tipFade;

    pts.push([x, yCenter + dyBraid + dyJag, zBase + dzJag]);
  }
  return pts;
}

function tnBuildStreamerPolyline(
  x0: number,
  y0: number,
  zStart: number,
  zEnd: number,
  driftX: number,
  swayAmpX: number,
  swayAmpY: number,
  freq: number,
  phase: number,
  maxAbsX: number,
  segs = 18,
  peakRadius = 0.020,
): { pts: [number, number, number][]; radii: number[] } {
  const pts: [number, number, number][] = [];
  const radii: number[] = [];
  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const z = lerp(zStart, zEnd, u);
    const rawX = x0 + driftX * u + swayAmpX * Math.sin(u * Math.PI * freq + phase) * (0.22 + 0.78 * u);
    const x = clamp(rawX, -maxAbsX, maxAbsX);
    const y = y0 + swayAmpY * Math.cos(u * Math.PI * (freq * 0.85) + phase) * (0.18 + 0.82 * u);
    pts.push([x, y, z]);
    // Sleek aerodynamic ribbon profile: crisp attachment swell -> razor-tapered tail
    const attach = Math.sin(Math.min(1, u * 5.0) * Math.PI * 0.5);
    const tail = Math.pow(Math.max(0.001, 1 - u), 1.32);
    radii.push(Math.max(0.0016, peakRadius * (0.25 + 0.75 * attach) * tail));
  }
  return { pts, radii };
}

/**
 * Builds an organic swept Nightlord flame tongue rooted cleanly at local (0, 0, 0) on the serrated
 * trailing edge, tapering aggressively from a broad dark root to a razor-fine wispy tip.
 */
function tnBuildNightlordFlamePolyline(
  length: number,
  driftX: number,
  curlX: number,
  curlY: number,
  phase: number,
  rootRadius: number,
  segs = 16,
  uStart = 0.0,
  uEnd = 1.0,
): { pts: [number, number, number][]; radii: number[] } {
  const pts: [number, number, number][] = [];
  const radii: number[] = [];
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const u = lerp(uStart, uEnd, t);
    const z = -u * length;
    const x = driftX * Math.pow(u, 1.15)
      + curlX * Math.sin(u * Math.PI * 1.15 + phase) * Math.pow(u, 0.85)
      + curlX * 0.28 * Math.sin(u * Math.PI * 2.3 + phase * 1.7) * u * u;
    const y = curlY * Math.sin(u * Math.PI * 0.95 + phase * 0.8) * u;
    pts.push([x, y, z]);
    // Aggressive broad-root -> razor-fine wispy tip taper
    const taper = Math.pow(Math.max(0.0005, 1 - u), 1.55);
    radii.push(Math.max(0.0014, rootRadius * taper));
  }
  return { pts, radii };
}

/**
 * Builds a sculpted 3-facet beveled ground strip / jagged fissure chasm lying strictly at
 * local y >= baseLocalY (> 0) so world y >= 0.018 + baseLocalY >> 0.015m everywhere.
 */
function tnBuildGroundStripGeo(
  points: readonly [number, number][], // [x, z] centerline
  halfWidths: readonly number[],
  ridgeHeights: readonly number[],
  baseLocalY: number,
  shade?: { baseHex: number; rimHex: number; metallicSpec?: number; aoStrength?: number },
): THREE.BufferGeometry {
  const n = points.length;
  const pos: number[] = [];
  const idx: number[] = [];
  const rowStride = 4;

  for (let i = 0; i < n; i++) {
    const [cx, cz] = points[i];
    const hw = Math.max(0.004, halfWidths[Math.min(i, halfWidths.length - 1)]);
    const rh = Math.max(baseLocalY + 0.002, ridgeHeights[Math.min(i, ridgeHeights.length - 1)]);
    // 0: left edge (baseLocalY), 1: left bevel ridge, 2: right bevel ridge, 3: right edge (baseLocalY)
    pos.push(cx - hw, baseLocalY, cz);
    pos.push(cx - hw * 0.28, rh, cz);
    pos.push(cx + hw * 0.28, rh, cz);
    pos.push(cx + hw, baseLocalY, cz);
  }

  for (let i = 0; i < n - 1; i++) {
    const a = i * rowStride;
    const b = (i + 1) * rowStride;
    for (let s = 0; s < 3; s++) {
      idx.push(a + s, b + s, a + s + 1, a + s + 1, b + s, b + s + 1);
    }
  }

  // Front and rear razor tip caps sitting cleanly at baseLocalY
  if (n >= 2) {
    const frontTip = pos.length / 3;
    const dx0 = points[0][0] - points[1][0];
    const dz0 = points[0][1] - points[1][1];
    const len0 = Math.hypot(dx0, dz0) || 1;
    pos.push(points[0][0] + (dx0 / len0) * 0.06, baseLocalY, points[0][1] + (dz0 / len0) * 0.06);
    for (let s = 0; s < 3; s++) {
      idx.push(frontTip, s + 1, s);
    }

    const backTip = pos.length / 3;
    const last = n - 1;
    const lastRow = last * rowStride;
    const dx1 = points[last][0] - points[last - 1][0];
    const dz1 = points[last][1] - points[last - 1][1];
    const len1 = Math.hypot(dx1, dz1) || 1;
    pos.push(points[last][0] + (dx1 / len1) * 0.08, baseLocalY, points[last][1] + (dz1 / len1) * 0.08);
    for (let s = 0; s < 3; s++) {
      idx.push(backTip, lastRow + s, lastRow + s + 1);
    }
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  indexed.setIndex(idx);
  const geo = indexed.toNonIndexed();
  indexed.dispose();
  geo.computeVertexNormals();
  if (shade) {
    return bakeWaveSculptedGeo(geo, shade.baseHex, shade.rimHex, {
      aoStrength: shade.aoStrength ?? 0.28,
      metallicSpec: shade.metallicSpec ?? 0.34,
    });
  }
  return geo;
}

/**
 * Builds a faceted upheaved obsidian rim fleck pre-tilted and vertex-shifted so its lowest vertex
 * strictly sits at local y = minLocalY (>= 0.005) and its apex stays <= 0.09m.
 */
function tnBuildUpheavedFleckGeo(
  cfg: TnGroundFleckCfg,
  minLocalY: number,
  baseHex: number,
  rimHex: number,
): THREE.BufferGeometry {
  const rings: LoftRing[] = [
    { y: 0, rx: cfg.rx * 0.85, rz: cfg.rz * 0.85 },
    { y: cfg.ry * 0.32, rx: cfg.rx, rz: cfg.rz },
    { y: cfg.ry * 0.72, rx: cfg.rx * 0.56, rz: cfg.rz * 0.52 },
    { y: cfg.ry, rx: 0.004, rz: 0.004 },
  ];
  const geo = buildWaveLoftGeo(rings, 5, baseHex, rimHex, {
    capTop: true,
    capBottom: true,
    alignZ: false,
    aoStrength: 0.30,
    metallicSpec: 0.42,
    bakeColor: false,
  });
  geo.rotateX(cfg.tiltX);
  geo.rotateZ(cfg.tiltZ);
  geo.rotateY(cfg.yaw);

  // Shift every vertex so minY === minLocalY and clamp apex strictly <= 0.09m
  const pos = geo.getAttribute('position');
  let lowY = Infinity;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    if (y < lowY) lowY = y;
  }
  const shiftY = minLocalY - lowY;
  for (let i = 0; i < pos.count; i++) {
    pos.setY(i, Math.min(0.088, pos.getY(i) + shiftY));
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return bakeWaveSculptedGeo(geo, baseHex, rimHex, {
    aoStrength: 0.28,
    metallicSpec: 0.42,
  });
}

// ----------------------------------------------------------------------------
// Archetype 3: tempest_gale_crescent
// ----------------------------------------------------------------------------

function buildTempestWaveSlot(ctx: BladeWaveBuildCtx): void {
  // 1. coreLayer — Twin-Stacked Interlocking Storm-Wind Sickle Waves
  const upperGroup = new THREE.Group();
  upperGroup.name = 'tn_tempest_upper_group';
  upperGroup.position.set(0, 0.13, 0);
  upperGroup.rotation.z = -0.04;

  const upperSickleGeo = ctx.trackGeo(
    buildBladeCrescentGeo(1.22, 0.56, 0.064, 0.64, 22, {
      hornFlare: 0.16,
      asymmetry: 0.25,
    }),
  );
  const upperSickle = new THREE.Mesh(upperSickleGeo, ctx.waveMat);
  upperSickle.name = 'tn_tempest_upper_sickle';

  const upperSteelGeo = ctx.trackGeo(
    buildBladeCrescentGeo(1.06, 0.39, 0.044, 0.56, 20, {
      hornFlare: 0.12,
      asymmetry: 0.25,
      flatFaceted: true,
      shade: { baseHex: 0x24344c, rimHex: 0x7ac6f6, metallicSpec: 0.42, aoStrength: 0.26 },
    }),
  );
  const upperSteel = new THREE.Mesh(upperSteelGeo, ctx.shadedMat);
  upperSteel.name = 'tn_tempest_upper_steel_core';

  const upperSpineGeo = ctx.trackGeo(
    buildBladeCrescentGeo(0.92, 0.22, 0.032, 0.48, 16, {
      asymmetry: 0.22,
    }),
  );
  const upperSpine = new THREE.Mesh(upperSpineGeo, ctx.darkCoreMat);
  upperSpine.name = 'tn_tempest_upper_indigo_spine';
  upperSpine.position.set(0, 0, -0.06);

  const upperEdgePts = tnBuildCrescentArcPoints(1.18, 0.64, 0.15, 0.25, 0.008, 22, { zOffset: 0.012 });
  const upperEdgeGeo = ctx.trackGeo(
    buildWaveTubeGeo(upperEdgePts, tnBuildTaperRadii(upperEdgePts.length, 0.005, 0.017, 0.7), 4, {
      aspect: 1.5,
    }),
  );
  const upperEdgeRib = new THREE.Mesh(upperEdgeGeo, ctx.primaryMat);
  upperEdgeRib.name = 'tn_tempest_upper_edge_rib';

  upperGroup.add(upperSickle, upperSteel, upperSpine, upperEdgeRib);
  ctx.coreLayer.add(upperGroup);
  ctx.parts.tnTempestUpperGroup = upperGroup;

  // Lower counter-angled interlocking storm-sickle crescent (X-scissor overlap)
  const lowerGroup = new THREE.Group();
  lowerGroup.name = 'tn_tempest_lower_group';
  lowerGroup.position.set(0, -0.13, -0.03);
  lowerGroup.rotation.z = 0.24;

  const lowerSickleGeo = ctx.trackGeo(
    buildBladeCrescentGeo(1.12, 0.50, 0.056, 0.58, 20, {
      hornFlare: 0.14,
      asymmetry: -0.25,
    }),
  );
  const lowerSickle = new THREE.Mesh(lowerSickleGeo, ctx.waveMat);
  lowerSickle.name = 'tn_tempest_lower_sickle';

  const lowerSteelGeo = ctx.trackGeo(
    buildBladeCrescentGeo(0.96, 0.34, 0.038, 0.50, 18, {
      hornFlare: 0.10,
      asymmetry: -0.25,
      flatFaceted: true,
      shade: { baseHex: 0x24344c, rimHex: 0x7ac6f6, metallicSpec: 0.40, aoStrength: 0.26 },
    }),
  );
  const lowerSteel = new THREE.Mesh(lowerSteelGeo, ctx.shadedMat);
  lowerSteel.name = 'tn_tempest_lower_steel_core';

  const lowerSpineGeo = ctx.trackGeo(
    buildBladeCrescentGeo(0.84, 0.20, 0.028, 0.42, 16, {
      asymmetry: -0.22,
    }),
  );
  const lowerSpine = new THREE.Mesh(lowerSpineGeo, ctx.darkCoreMat);
  lowerSpine.name = 'tn_tempest_lower_indigo_spine';
  lowerSpine.position.set(0, 0, -0.05);

  lowerGroup.add(lowerSickle, lowerSteel, lowerSpine);
  ctx.coreLayer.add(lowerGroup);
  ctx.parts.tnTempestLowerGroup = lowerGroup;

  // Sculpted storm-slate interlocking hub crystal where the two sickles scissor
  const vortexCoreGeo = ctx.trackGeo(
    buildWaveSplinterGeo(0.095, 0.32, 6, {
      shade: { baseHex: 0x1e2c44, rimHex: 0x86d0ff, metallicSpec: 0.46, aoStrength: 0.24 },
    }),
  );
  const vortexCore = new THREE.Mesh(vortexCoreGeo, ctx.shadedMat);
  vortexCore.name = 'tn_tempest_vortex_core';
  vortexCore.position.set(0, 0, 0.34);
  ctx.coreLayer.add(vortexCore);
  ctx.parts.tnTempestVortexCore = vortexCore;

  // 2. accentLayer — 2 Crackling Electric-Cyan & Storm-Gold Razor Lightning Arcs hugging the crescent bevel
  const cyanArcPts = tnBuildCrescentArcPoints(1.19, 0.64, 0.15, 0.08, 0.015, 24, {
    zOffset: 0.028,
    jaggedY: 0.046,
    jaggedZ: 0.040,
    braidAmpY: 0.056,
    braidFreq: 2.5,
    braidPhase: 0.0,
    seed: 1.7,
  });
  const cyanArcGeo = ctx.trackGeo(
    buildWaveTubeGeo(cyanArcPts, tnBuildTaperRadii(cyanArcPts.length, 0.004, 0.016, 0.65), 4, {
      aspect: 1.2,
    }),
  );
  const cyanArc = new THREE.Mesh(cyanArcGeo, ctx.primaryMat);
  cyanArc.name = 'tn_tempest_lightning_arc_cyan';

  const goldArcPts = tnBuildCrescentArcPoints(1.16, 0.62, 0.14, -0.08, -0.015, 24, {
    zOffset: 0.018,
    jaggedY: 0.042,
    jaggedZ: 0.038,
    braidAmpY: 0.052,
    braidFreq: 2.5,
    braidPhase: Math.PI,
    seed: 4.3,
  });
  const goldArcGeo = ctx.trackGeo(
    buildWaveTubeGeo(goldArcPts, tnBuildTaperRadii(goldArcPts.length, 0.0035, 0.013, 0.68), 4, {
      aspect: 1.15,
    }),
  );
  const goldArc = new THREE.Mesh(goldArcGeo, ctx.secondaryMat);
  goldArc.name = 'tn_tempest_lightning_arc_gold';

  ctx.accentLayer.add(cyanArc, goldArc);
  ctx.partLists.tnStormArcs = [cyanArc, goldArc];

  // 2 secondary cross-discharge lightning forks bridging the twin sickles (organic non-uniform kinks)
  const crossArcs: THREE.Object3D[] = [];
  for (let side = 0; side < 2; side++) {
    const sx = side === 0 ? -0.58 : 0.58;
    const pts: [number, number, number][] = [];
    const segs = 9;
    for (let i = 0; i <= segs; i++) {
      const u = i / segs;
      const mid = Math.sin(u * Math.PI);
      const kinkX = i > 0 && i < segs ? (tnHash1(i * 2.3 + side * 9.7) * 2.0 - 1.0) * 0.032 * mid : 0;
      const kinkZ = i > 0 && i < segs ? (tnHash1(i * 3.9 + side * 5.1) * 2.0 - 1.0) * 0.024 * mid : 0;
      pts.push([
        sx + kinkX + (u - 0.5) * 0.10 * (side === 0 ? -1 : 1),
        lerp(-0.16, 0.15, u),
        lerp(0.24, 0.42, Math.sin(u * Math.PI * 0.85)) + kinkZ,
      ]);
    }
    const forkGeo = ctx.trackGeo(
      buildWaveTubeGeo(pts, tnBuildTaperRadii(pts.length, 0.0035, 0.011, 0.68), 4),
    );
    const fork = new THREE.Mesh(forkGeo, side === 0 ? ctx.secondaryMat : ctx.primaryMat);
    fork.name = `tn_tempest_cross_arc_${side}`;
    ctx.accentLayer.add(fork);
    crossArcs.push(fork);
  }
  ctx.partLists.tnStormCrossArcs = crossArcs;

  // 3. wakeLayer — 4 Sleek Aerodynamic Wind-Ribbon Streamers (peak radius 0.020) + 6 Storm Spark Darts
  const streamerSpecs: readonly [string, number, number, number, number, number, number, number, number, boolean, number][] = [
    ['tn_tempest_wind_streamer_ul', -1.08, 0.14, -0.14, -2.22, -0.06, 0.065, 0.042, 1.55, false, 0.020],
    ['tn_tempest_wind_streamer_ur', 1.08, 0.12, -0.14, -2.14, 0.06, 0.065, 0.042, 1.65, true, 0.019],
    ['tn_tempest_wind_streamer_ll', -0.98, -0.20, -0.16, -2.02, -0.05, 0.056, 0.038, 1.45, false, 0.017],
    ['tn_tempest_wind_streamer_lr', 0.98, 0.02, -0.16, -1.98, 0.05, 0.056, 0.038, 1.60, true, 0.016],
  ];
  const windStreamers: THREE.Object3D[] = [];
  for (let i = 0; i < streamerSpecs.length; i++) {
    const [name, x0, y0, z0, z1, driftX, swayX, swayY, freq, useGold, peakRad] = streamerSpecs[i];
    const poly = tnBuildStreamerPolyline(
      x0,
      y0,
      z0,
      z1,
      driftX,
      swayX,
      swayY,
      freq,
      i * 1.55,
      1.20,
      18,
      peakRad,
    );
    const sGeo = ctx.trackGeo(
      buildWaveTubeGeo(poly.pts, poly.radii, 4, { aspect: 2.25 }),
    );
    const sMesh = new THREE.Mesh(sGeo, useGold ? ctx.secondaryMat : ctx.primaryMat);
    sMesh.name = name;
    ctx.wakeLayer.add(sMesh);
    windStreamers.push(sMesh);
  }
  ctx.partLists.tnWindStreamers = windStreamers;

  const stormSparks: THREE.Object3D[] = [];
  for (let i = 0; i < TN_TEMPEST_SPARKS.length; i++) {
    const cfg = TN_TEMPEST_SPARKS[i];
    const dGeo = ctx.trackGeo(buildWaveSplinterGeo(cfg.radius, cfg.halfLen, 4));
    const dMesh = new THREE.Mesh(dGeo, cfg.useGold ? ctx.secondaryMat : ctx.primaryMat);
    dMesh.name = `tn_tempest_storm_spark_${i}`;
    dMesh.position.set(cfg.baseX, cfg.baseY, lerp(cfg.zMin, cfg.zMax, cfg.phase));
    ctx.wakeLayer.add(dMesh);
    stormSparks.push(dMesh);
  }
  ctx.partLists.tnStormSparks = stormSparks;

  // 4. groundLayer — Subtle Scorched Storm-Dust Wind Wake Line (strictly local y >= 0.003)
  const groundWakeGroup = new THREE.Group();
  groundWakeGroup.name = 'tn_tempest_ground_wake';

  const wakePts: [number, number][] = [];
  const wakeHalfW: number[] = [];
  const wakeRidgeH: number[] = [];
  const ionPts: [number, number][] = [];
  const ionHalfW: number[] = [];
  const ionRidgeH: number[] = [];
  const goldPts: [number, number][] = [];
  const goldHalfW: number[] = [];
  const goldRidgeH: number[] = [];

  const gSegs = 12;
  for (let i = 0; i <= gSegs; i++) {
    const u = i / gSegs;
    const z = lerp(0.10, -1.75, u);
    const env = Math.sin(u * Math.PI);
    const sway = Math.sin(u * Math.PI * 2.2) * 0.045 * env;
    wakePts.push([sway, z]);
    wakeHalfW.push(lerp(0.04, 0.24, Math.pow(env, 0.72)));
    wakeRidgeH.push(lerp(0.005, 0.011, env));

    const ionSway = Math.sin(u * Math.PI * 3.5 + 0.6) * 0.055 * env;
    ionPts.push([ionSway, lerp(0.06, -1.65, u)]);
    ionHalfW.push(lerp(0.012, 0.062, Math.pow(env, 0.78)));
    ionRidgeH.push(lerp(0.007, 0.015, env));

    const goldSway = -Math.sin(u * Math.PI * 4.2 + 1.2) * 0.048 * env;
    goldPts.push([goldSway, lerp(-0.08, -1.42, u)]);
    goldHalfW.push(lerp(0.008, 0.036, Math.pow(env, 0.85)));
    goldRidgeH.push(lerp(0.008, 0.016, env));
  }

  const scorchWakeGeo = ctx.trackGeo(tnBuildGroundStripGeo(wakePts, wakeHalfW, wakeRidgeH, 0.003));
  const scorchWake = new THREE.Mesh(scorchWakeGeo, ctx.darkCoreMat);
  scorchWake.name = 'tn_tempest_ground_scorch_wake';

  const ionStreakGeo = ctx.trackGeo(tnBuildGroundStripGeo(ionPts, ionHalfW, ionRidgeH, 0.005));
  const ionStreak = new THREE.Mesh(ionStreakGeo, ctx.primaryMat);
  ionStreak.name = 'tn_tempest_ground_ion_streak';

  const sparkStreakGeo = ctx.trackGeo(tnBuildGroundStripGeo(goldPts, goldHalfW, goldRidgeH, 0.006));
  const sparkStreak = new THREE.Mesh(sparkStreakGeo, ctx.secondaryMat);
  sparkStreak.name = 'tn_tempest_ground_spark_streak';

  groundWakeGroup.add(scorchWake, ionStreak, sparkStreak);
  ctx.groundLayer.add(groundWakeGroup);
  ctx.parts.tnTempestGroundWake = groundWakeGroup;
}

function animateTempestWave(slot: BladeWaveSlot, ph: BladeWavePhaseState, t: number): void {
  const time = t + slot.phaseOffset;
  const vis = ph.visibility;

  // High-frequency electric crackle pulse strictly clamped <= 1.66 HDR
  const crackleTick = Math.floor(time * 24.0);
  const sparkFlash = 0.5 + 0.5 * Math.sin(crackleTick * 9.17 + slot.phaseOffset);
  const cyanGain = 0.88 + 0.14 * ph.surge + 0.08 * sparkFlash;
  const goldGain = 0.86 + 0.16 * ph.surge + 0.10 * (1 - sparkFlash);

  setWaveHDR(
    slot.primaryMat.color,
    slot.primaryRgb[0] * cyanGain,
    slot.primaryRgb[1] * cyanGain,
    slot.primaryRgb[2] * cyanGain,
    1.66,
  );
  setWaveHDR(
    slot.secondaryMat.color,
    slot.secondaryRgb[0] * goldGain,
    slot.secondaryRgb[1] * goldGain,
    slot.secondaryRgb[2] * goldGain,
    1.66,
  );

  slot.shadedMat.opacity = clamp(vis * 0.98, 0, 1);
  slot.darkCoreMat.opacity = clamp(vis * 0.95, 0, 1);
  slot.primaryMat.opacity = clamp(vis * (0.80 + 0.16 * ph.surge), 0, 0.96);
  slot.secondaryMat.opacity = clamp(vis * (0.76 + 0.18 * ph.surge), 0, 0.94);

  // Twin-sickle interlocking scissor choreography across release -> flight -> impact
  const upperGroup = slot.parts.tnTempestUpperGroup;
  const lowerGroup = slot.parts.tnTempestLowerGroup;
  const vortexCore = slot.parts.tnTempestVortexCore;

  const releaseSplit = (1 - smoothstep(0, 1, ph.release)) * 0.06;
  const impactSplit = ph.impact * 0.06;
  const flightBreath = Math.sin(time * 12.5) * 0.018;
  const scissorShear = Math.sin(time * 9.2) * 0.032 + ph.impact * 0.08;

  if (upperGroup) {
    upperGroup.position.set(0, 0.13 + releaseSplit + impactSplit + flightBreath, 0);
    upperGroup.rotation.z = -0.04 - scissorShear;
  }
  if (lowerGroup) {
    lowerGroup.position.set(0, -0.13 - releaseSplit - impactSplit - flightBreath, -0.03);
    lowerGroup.rotation.z = 0.24 + scissorShear;
  }
  if (vortexCore) {
    vortexCore.rotation.z = time * 14.0;
    const hubPulse = 0.92 + 0.16 * ph.surge;
    vortexCore.scale.set(hubPulse, hubPulse, 1.0 + 0.12 * ph.surge);
  }

  // Rapidly jittering braided electric-cyan & storm-gold lightning arcs
  const stormArcs = slot.partLists.tnStormArcs;
  if (stormArcs) {
    for (let i = 0; i < stormArcs.length; i++) {
      const arc = stormArcs[i];
      const stepSeed = crackleTick * (7.13 + i * 3.41) + slot.phaseOffset * 5.0;
      const jx = Math.sin(stepSeed) * 0.022;
      const jy = Math.cos(stepSeed * 1.37) * 0.032;
      const jz = Math.sin(stepSeed * 1.91) * 0.025;
      const flipY = Math.sin(stepSeed * 0.73) > 0 ? 1 : -1;
      arc.position.set(jx, jy, jz);
      arc.rotation.set(
        Math.sin(stepSeed * 1.13) * 0.06,
        Math.cos(stepSeed * 0.89) * 0.03,
        Math.sin(stepSeed * 1.61) * 0.045,
      );
      const flare = 0.94 + 0.12 * ph.surge + 0.06 * sparkFlash;
      arc.scale.set(1.0, flipY * flare, 1.0);
    }
  }

  const crossArcs = slot.partLists.tnStormCrossArcs;
  if (crossArcs) {
    for (let i = 0; i < crossArcs.length; i++) {
      const fork = crossArcs[i];
      const stepSeed = crackleTick * (9.7 + i * 4.3) + slot.phaseOffset;
      fork.position.set(Math.sin(stepSeed) * 0.028, Math.cos(stepSeed * 1.4) * 0.024, 0);
      const onPulse = 0.75 + 0.35 * (0.5 + 0.5 * Math.sin(stepSeed * 1.9));
      fork.scale.set(onPulse, 1.0 + 0.14 * ph.surge, onPulse);
    }
  }

  // Smoothly undulating wind-ribbon streamers
  const streamers = slot.partLists.tnWindStreamers;
  if (streamers) {
    for (let i = 0; i < streamers.length; i++) {
      const s = streamers[i];
      const p = time * 11.0 + i * 1.65;
      const whip = (0.65 + 0.35 * ph.release) * (1.0 + 0.25 * ph.impact);
      s.rotation.set(
        Math.sin(p * 0.9) * 0.06 * whip,
        Math.cos(p) * 0.075 * whip,
        Math.sin(p * 1.35) * 0.14 * whip,
      );
      const zStretch = lerp(0.55, 1.12, ph.release) + 0.08 * Math.sin(p * 0.7) - 0.18 * ph.impact;
      s.scale.set(1.0, 1.0 + 0.15 * Math.sin(p), clamp(zStretch, 0.45, 1.25));
    }
  }

  // Streaming crackling storm spark darts
  const sparks = slot.partLists.tnStormSparks;
  if (sparks) {
    for (let i = 0; i < sparks.length; i++) {
      const cfg = TN_TEMPEST_SPARKS[i];
      const dart = sparks[i];
      const cycle = (time * cfg.speed + cfg.phase) % 1.0;
      const swirl = time * 7.5 + cfg.phase * TAU;
      const z = lerp(cfg.zMin, cfg.zMax, cycle);
      const x = clamp(cfg.baseX + Math.sin(swirl) * 0.06, -1.08, 1.08);
      const y = clamp(cfg.baseY + Math.cos(swirl * 1.2) * 0.05, -0.25, 0.25);
      const env = Math.sin(cycle * Math.PI);
      dart.position.set(x, y, z);
      dart.rotation.set(0, Math.sin(swirl) * 0.18, swirl * 0.7);
      const sc = clamp(env * (0.78 + 0.42 * sparkFlash), 0.12, 1.25);
      dart.scale.set(sc, sc, sc * 1.25);
    }
  }

  // Ground wind wake stretch
  const groundWake = slot.parts.tnTempestGroundWake;
  if (groundWake) {
    const zScale = lerp(0.35, 1.05, smoothstep(0, 1, ph.release)) + 0.12 * ph.impact;
    const xScale = 0.85 + 0.15 * ph.release + 0.22 * ph.impact;
    groundWake.scale.set(xScale, 1.0, zScale);
  }
}

// ----------------------------------------------------------------------------
// Archetype 4: nightlord_destined_cleave
// ----------------------------------------------------------------------------

function buildNightlordWaveSlot(ctx: BladeWaveBuildCtx): void {
  // 1. coreLayer — Vertical/Tilted Abyssal Rending Scythe-Crescent Wave
  // Strictly halfSpan <= 0.80m so even at roll = PI/2 and 1.24x impact flare,
  // world minY >= 1.10 - 0.80 * 1.24 = 0.108m >> 0.015m!
  const coreGroup = new THREE.Group();
  coreGroup.name = 'tn_nightlord_core_group';

  const abyssalCrescentGeo = ctx.trackGeo(
    buildBladeCrescentGeo(0.80, 0.78, 0.082, 0.62, 24, {
      hornFlare: 0.18,
      serrateFreq: 9,
      serrateAmp: 0.09,
    }),
  );
  const abyssalCrescent = new THREE.Mesh(abyssalCrescentGeo, ctx.waveMat);
  abyssalCrescent.name = 'tn_nightlord_abyssal_crescent';

  const obsidianCoreGeo = ctx.trackGeo(
    buildBladeCrescentGeo(0.68, 0.54, 0.054, 0.50, 20, {
      hornFlare: 0.10,
      serrateFreq: 7,
      serrateAmp: 0.07,
      flatFaceted: true,
      shade: { baseHex: 0x160e22, rimHex: 0x8a48d4, metallicSpec: 0.44, aoStrength: 0.30 },
    }),
  );
  const obsidianCore = new THREE.Mesh(obsidianCoreGeo, ctx.shadedMat);
  obsidianCore.name = 'tn_nightlord_obsidian_core';

  const voidSpineGeo = ctx.trackGeo(
    buildBladeCrescentGeo(0.60, 0.30, 0.038, 0.40, 18, {
      serrateFreq: 5,
      serrateAmp: 0.04,
    }),
  );
  const voidSpine = new THREE.Mesh(voidSpineGeo, ctx.darkCoreMat);
  voidSpine.name = 'tn_nightlord_void_spine';
  voidSpine.position.set(0, 0, -0.08);

  // Razor-sharp crimson-amethyst & eclipse-gold bleeding edge flame ribs hugging leading scythe edge
  const crimsonRibPts = tnBuildCrescentArcPoints(0.78, 0.62, 0.17, 0.0, 0.0, 24, {
    zOffset: 0.020,
    jaggedY: 0.018,
    jaggedZ: 0.022,
    seed: 2.3,
  });
  const crimsonRibGeo = ctx.trackGeo(
    buildWaveTubeGeo(crimsonRibPts, tnBuildTaperRadii(crimsonRibPts.length, 0.005, 0.024, 0.58), 4, {
      aspect: 1.55,
    }),
  );
  const crimsonRib = new THREE.Mesh(crimsonRibGeo, ctx.primaryMat);
  crimsonRib.name = 'tn_nightlord_crimson_edge_rib';

  const goldRibPts = tnBuildCrescentArcPoints(0.74, 0.60, 0.14, 0.0, 0.014, 22, {
    zOffset: -0.012,
    jaggedY: 0.026,
    jaggedZ: 0.026,
    braidAmpY: 0.028,
    braidFreq: 4.0,
    braidPhase: 0.7,
    seed: 5.9,
  });
  const goldRibGeo = ctx.trackGeo(
    buildWaveTubeGeo(goldRibPts, tnBuildTaperRadii(goldRibPts.length, 0.004, 0.017, 0.65), 4, {
      aspect: 1.35,
    }),
  );
  const goldRib = new THREE.Mesh(goldRibGeo, ctx.secondaryMat);
  goldRib.name = 'tn_nightlord_eclipse_gold_rib';

  coreGroup.add(abyssalCrescent, obsidianCore, voidSpine, crimsonRib, goldRib);
  ctx.coreLayer.add(coreGroup);
  ctx.parts.tnNightlordCoreGroup = coreGroup;
  ctx.parts.tnNightlordCrimsonRib = crimsonRib;
  ctx.parts.tnNightlordGoldRib = goldRib;

  // 2. accentLayer — 4 Organic Swept-Back Flame Tongues rooted cleanly onto the serrated trailing edge,
  // with dark-crimson/obsidian inner core roots sheathed seamlessly inside razor-tapered HDR wispy flames (|x| <= 0.72m!)
  const flameSpecs: readonly [string, number, number, number, number, number, number, number, number, boolean, number][] = [
    // [name, x0, y0, zRoot, length, driftX, curlX, curlY, phase, useGold, rootRadius]
    ['tn_nightlord_flame_tongue_0', -0.52, 0.014, -0.09, 1.06, -0.05, 0.068, 0.036, 0.35, false, 0.030],
    ['tn_nightlord_flame_tongue_1', -0.20, -0.016, -0.04, 1.48, -0.03, -0.082, -0.042, 1.65, true, 0.036],
    ['tn_nightlord_flame_tongue_2', 0.23, 0.016, -0.05, 1.32, 0.04, 0.078, 0.038, 3.10, false, 0.034],
    ['tn_nightlord_flame_tongue_3', 0.54, -0.014, -0.09, 0.94, 0.05, -0.058, -0.030, 4.45, true, 0.027],
  ];
  const voidFlames: THREE.Object3D[] = [];
  for (let i = 0; i < flameSpecs.length; i++) {
    const [name, x0, y0, zRoot, length, driftX, curlX, curlY, phase, useGold, rootRad] = flameSpecs[i];
    const flameGroup = new THREE.Group();
    flameGroup.name = `tn_nightlord_flame_group_${i}`;
    flameGroup.position.set(x0, y0, zRoot);

    // Dark-obsidian/crimson inner root core tapering cleanly to 0.0015 inside the flame sheath (zero abrupt cutoff!)
    const rootPoly = tnBuildNightlordFlamePolyline(
      length * 0.54,
      driftX * 0.50,
      curlX * 0.54,
      curlY * 0.54,
      phase,
      rootRad * 0.74,
      10,
      0.0,
      1.0,
    );
    const rootGeo = ctx.trackGeo(
      buildWaveTubeGeo(rootPoly.pts, rootPoly.radii, 4, {
        aspect: 1.45,
        capEnds: true,
        shade: {
          baseHex: 0x180a22,
          rimHex: useGold ? 0xa45e18 : 0x94247e,
          metallicSpec: 0.38,
          aoStrength: 0.30,
        },
      }),
    );
    const rootMesh = new THREE.Mesh(rootGeo, ctx.shadedMat);
    rootMesh.name = `tn_nightlord_flame_root_${i}`;
    flameGroup.add(rootMesh);

    // Searing HDR flame ribbon framing the dark root core and tapering continuously to a razor-fine 0.0014 wispy tip
    const wispPoly = tnBuildNightlordFlamePolyline(
      length,
      driftX,
      curlX,
      curlY,
      phase,
      rootRad * 0.96,
      16,
      0.0,
      1.0,
    );
    const fGeo = ctx.trackGeo(
      buildWaveTubeGeo(wispPoly.pts, wispPoly.radii, 4, { aspect: 2.35, capEnds: true }),
    );
    const fMesh = new THREE.Mesh(fGeo, useGold ? ctx.secondaryMat : ctx.primaryMat);
    fMesh.name = name;
    flameGroup.add(fMesh);

    ctx.accentLayer.add(flameGroup);
    voidFlames.push(flameGroup);
  }
  ctx.partLists.tnVoidFlames = voidFlames;

  // 3. wakeLayer — 10 Floating Sculpted Obsidian Ash-Shards (6 obsidian crystals + 4 glowing gold embers)
  const ashShards: THREE.Object3D[] = [];
  for (let i = 0; i < TN_NIGHTLORD_ASH_SHARDS.length; i++) {
    const cfg = TN_NIGHTLORD_ASH_SHARDS[i];
    const shardGeo = ctx.trackGeo(
      cfg.isEmber
        ? buildWaveSplinterGeo(cfg.radius, cfg.halfLen, 4)
        : buildWaveSplinterGeo(cfg.radius, cfg.halfLen, 5, {
            shade: { baseHex: 0x1c1228, rimHex: 0x9650e4, metallicSpec: 0.44, aoStrength: 0.28 },
          }),
    );
    const shardMesh = new THREE.Mesh(shardGeo, cfg.isEmber ? ctx.secondaryMat : ctx.shadedMat);
    shardMesh.name = cfg.isEmber
      ? `tn_nightlord_gold_ember_${i}`
      : `tn_nightlord_obsidian_shard_${i}`;
    shardMesh.position.set(cfg.baseX, cfg.baseY, cfg.zStart - cfg.zSpan * cfg.phase);
    ctx.wakeLayer.add(shardMesh);
    ashShards.push(shardMesh);
  }
  ctx.partLists.tnVoidAshShards = ashShards;

  // 4. groundLayer — Scorched Ground Rend-Line (strictly local y >= 0.002 -> world y >= 0.020!)
  const groundRend = new THREE.Group();
  groundRend.name = 'tn_nightlord_ground_rend';

  const chasmPts: [number, number][] = [];
  const chasmHalfW: number[] = [];
  const chasmRidgeH: number[] = [];
  const searLeftPts: [number, number][] = [];
  const searRightPts: [number, number][] = [];
  const searHalfW: number[] = [];
  const searRidgeH: number[] = [];
  const goldVeinPts: [number, number][] = [];
  const goldVeinHalfW: number[] = [];
  const goldVeinRidgeH: number[] = [];

  const rSegs = 24;
  for (let i = 0; i <= rSegs; i++) {
    const u = i / rSegs;
    const z = lerp(0.35, -2.35, u);
    const env = Math.sin(u * Math.PI);
    const frontSharp = smoothstep(0.0, 0.16, u);
    const tailFade = 1.0 - smoothstep(0.70, 1.0, u);
    const widthEnv = frontSharp * tailFade;
    // Organic multi-frequency tectonic fissure line (ZERO alternating cartoon sawtooth!)
    const fracture = (
      Math.sin(u * Math.PI * 1.65 + 0.35) * 0.058
      + Math.sin(u * Math.PI * 4.2 + 1.85) * 0.024
      + (tnHash1(i * 2.13 + 7.4) - 0.5) * 0.026
    ) * env;
    const widthMod = 0.84 + 0.16 * Math.sin(u * Math.PI * 3.5 + 0.6) + 0.14 * (tnHash1(i * 3.7 + 1.2) - 0.5);
    const cw = lerp(0.014, 0.21, widthEnv) * widthMod;

    chasmPts.push([fracture, z]);
    chasmHalfW.push(cw);
    chasmRidgeH.push(lerp(0.005, 0.018, widthEnv));

    // Slender searing crimson-amethyst edge veins tightly framing the dark chasm
    searLeftPts.push([fracture - cw * 0.94, lerp(0.32, -2.28, u)]);
    searRightPts.push([fracture + cw * 0.94, lerp(0.32, -2.28, u)]);
    searHalfW.push(lerp(0.0045, 0.026, widthEnv));
    searRidgeH.push(lerp(0.007, 0.024, widthEnv));

    // Slender eclipse-gold hairline fissure meandering naturally inside the dark chasm
    const goldOffset = (
      Math.sin(u * Math.PI * 5.1 + 0.8) * 0.016
      + (tnHash1(i * 4.1 + 3.2) - 0.5) * 0.014
    ) * env;
    goldVeinPts.push([fracture + goldOffset, lerp(0.30, -2.14, u)]);
    goldVeinHalfW.push(lerp(0.004, 0.020, widthEnv));
    goldVeinRidgeH.push(lerp(0.009, 0.030, widthEnv));
  }

  const chasmGeo = ctx.trackGeo(tnBuildGroundStripGeo(chasmPts, chasmHalfW, chasmRidgeH, 0.002));
  const chasmMesh = new THREE.Mesh(chasmGeo, ctx.darkCoreMat);
  chasmMesh.name = 'tn_nightlord_ground_chasm';

  const searLeftGeo = ctx.trackGeo(tnBuildGroundStripGeo(searLeftPts, searHalfW, searRidgeH, 0.004));
  const searLeftMesh = new THREE.Mesh(searLeftGeo, ctx.primaryMat);
  searLeftMesh.name = 'tn_nightlord_ground_sear_left';

  const searRightGeo = ctx.trackGeo(tnBuildGroundStripGeo(searRightPts, searHalfW, searRidgeH, 0.004));
  const searRightMesh = new THREE.Mesh(searRightGeo, ctx.primaryMat);
  searRightMesh.name = 'tn_nightlord_ground_sear_right';

  const goldVeinGeo = ctx.trackGeo(tnBuildGroundStripGeo(goldVeinPts, goldVeinHalfW, goldVeinRidgeH, 0.006));
  const goldVeinMesh = new THREE.Mesh(goldVeinGeo, ctx.secondaryMat);
  goldVeinMesh.name = 'tn_nightlord_ground_gold_vein';

  groundRend.add(chasmMesh, searLeftMesh, searRightMesh, goldVeinMesh);

  // 6 tiny upheaved obsidian rim flecks strictly at local y = 0.005..0.088
  const groundFlecks: THREE.Object3D[] = [];
  for (let i = 0; i < TN_NIGHTLORD_GROUND_FLECKS.length; i++) {
    const cfg = TN_NIGHTLORD_GROUND_FLECKS[i];
    const fleckGeo = ctx.trackGeo(tnBuildUpheavedFleckGeo(cfg, 0.005, 0x1c1228, 0x9650e4));
    const fleckMesh = new THREE.Mesh(fleckGeo, ctx.shadedMat);
    fleckMesh.name = `tn_nightlord_ground_fleck_${i}`;
    fleckMesh.position.set(cfg.x, 0, cfg.z);
    groundRend.add(fleckMesh);
    groundFlecks.push(fleckMesh);
  }

  ctx.groundLayer.add(groundRend);
  ctx.parts.tnGroundRend = groundRend;
  ctx.partLists.tnGroundFlecks = groundFlecks;
}

function animateNightlordWave(slot: BladeWaveSlot, ph: BladeWavePhaseState, t: number): void {
  const time = t + slot.phaseOffset;
  const vis = ph.visibility;

  // Menacing Destined-Death heartbeat flicker (strictly clamped <= 1.66 HDR)
  const beatA = 0.5 + 0.5 * Math.sin(time * 9.5);
  const beatB = 0.5 + 0.5 * Math.sin(time * 13.8 + 1.8);
  const crimsonGain = 0.88 + 0.14 * ph.surge + 0.08 * beatA;
  const goldGain = 0.86 + 0.16 * ph.surge + 0.09 * beatB;

  setWaveHDR(
    slot.primaryMat.color,
    slot.primaryRgb[0] * crimsonGain,
    slot.primaryRgb[1] * crimsonGain,
    slot.primaryRgb[2] * crimsonGain,
    1.66,
  );
  setWaveHDR(
    slot.secondaryMat.color,
    slot.secondaryRgb[0] * goldGain,
    slot.secondaryRgb[1] * goldGain,
    slot.secondaryRgb[2] * goldGain,
    1.66,
  );

  slot.shadedMat.opacity = clamp(vis * 0.98, 0, 1);
  slot.darkCoreMat.opacity = clamp(vis * 0.96, 0, 1);
  slot.primaryMat.opacity = clamp(vis * (0.82 + 0.14 * ph.surge), 0, 0.96);
  slot.secondaryMat.opacity = clamp(vis * (0.78 + 0.16 * ph.surge), 0, 0.94);

  // Scythe-crescent forward lunge & ominous vibration (keep scale.x <= 1.0 for strict minY!)
  const coreGroup = slot.parts.tnNightlordCoreGroup;
  if (coreGroup) {
    const releaseLunge = (1 - smoothstep(0, 1, ph.release)) * -0.12;
    coreGroup.position.set(0, 0, releaseLunge);
    coreGroup.rotation.set(
      Math.sin(time * 15.0) * 0.015,
      Math.cos(time * 11.5) * 0.022,
      0,
    );
    coreGroup.scale.set(1.0, 1.0 + 0.10 * ph.surge, 1.0 + 0.08 * ph.impact);
  }

  const crimsonRib = slot.parts.tnNightlordCrimsonRib;
  if (crimsonRib) {
    crimsonRib.position.z = 0.008 * beatA;
    crimsonRib.scale.set(1.0, 1.0 + 0.14 * ph.surge + 0.08 * beatA, 1.0);
  }
  const goldRib = slot.parts.tnNightlordGoldRib;
  if (goldRib) {
    goldRib.position.z = -0.008 * beatB;
    goldRib.scale.set(1.0, 1.0 + 0.12 * ph.surge + 0.10 * beatB, 1.0);
  }

  // Swept-back bleeding flame tongues streaming off the jagged trailing spine
  const voidFlames = slot.partLists.tnVoidFlames;
  if (voidFlames) {
    for (let i = 0; i < voidFlames.length; i++) {
      const flame = voidFlames[i];
      const p = time * 10.5 + i * 1.48;
      // Only small yaw/pitch whip so |lx| stays strictly <= 0.78m!
      flame.rotation.set(
        Math.sin(p * 1.1) * 0.065,
        Math.cos(p * 0.85) * 0.032,
        Math.sin(p * 1.4) * 0.055,
      );
      const zStretch = lerp(0.50, 1.08, ph.release) + 0.10 * Math.sin(p) + 0.10 * ph.impact;
      flame.scale.set(1.0, 1.0 + 0.16 * beatA, clamp(zStretch, 0.45, 1.24));
    }
  }

  // 10 Floating sculpted obsidian ash-shards & eclipse-gold embers (strictly |lx| <= 0.76m!)
  const ashShards = slot.partLists.tnVoidAshShards;
  if (ashShards) {
    for (let i = 0; i < ashShards.length; i++) {
      const cfg = TN_NIGHTLORD_ASH_SHARDS[i];
      const shard = ashShards[i];
      const cycle = (time * cfg.speed + cfg.phase) % 1.0;
      const z = cfg.zStart - cfg.zSpan * cycle;
      const x = clamp(
        cfg.baseX + Math.sin(time * 3.8 + cfg.phase * TAU) * cfg.wobbleX,
        -0.70,
        0.70,
      );
      const y = clamp(
        cfg.baseY + Math.cos(time * 4.4 + cfg.phase * TAU) * cfg.wobbleY,
        -0.18,
        0.18,
      );
      const env = Math.sin(cycle * Math.PI);
      const sc = clamp(env * (cfg.isEmber ? 0.85 + 0.30 * beatB : 0.90 + 0.15 * ph.surge), 0.16, 1.16);
      shard.position.set(x, y, z);
      shard.rotation.set(
        time * cfg.spinX + cfg.phase * 4.0,
        time * cfg.spinY + cfg.phase * 5.0,
        time * cfg.spinZ,
      );
      shard.scale.setScalar(sc);
    }
  }

  // Dramatic scorched ground rend-line tearing open underneath the cleave
  const groundRend = slot.parts.tnGroundRend;
  if (groundRend) {
    const tearZ = lerp(0.28, 1.02, smoothstep(0, 1, ph.release)) + 0.14 * ph.impact;
    const widenX = lerp(0.48, 1.0, smoothstep(0, 1, ph.release)) + 0.28 * ph.impact;
    const ridgeH = 0.85 + 0.25 * ph.surge + 0.10 * beatA;
    groundRend.scale.set(widenX, ridgeH, tearZ);
  }

  // Upheaved obsidian rim flecks jutting upward (strictly position.y >= 0 -> localY >= 0.005!)
  const groundFlecks = slot.partLists.tnGroundFlecks;
  if (groundFlecks) {
    const jut = smoothstep(0.05, 0.85, ph.release);
    for (let i = 0; i < groundFlecks.length; i++) {
      const cfg = TN_NIGHTLORD_GROUND_FLECKS[i];
      const fleck = groundFlecks[i];
      const tremor = (0.5 + 0.5 * Math.sin(time * 16.0 + cfg.phase)) * 0.008 * (1 - ph.impact * 0.5);
      fleck.position.set(cfg.x, tremor, cfg.z);
      const sc = clamp(0.18 + 0.82 * jut + 0.12 * ph.impact, 0.18, 1.15);
      fleck.scale.set(sc, sc, sc);
    }
  }
}

// ============================================================================
// 5. Pooled Zero-Allocation BladeWaveVfxView (16 Slots: 4 x 4 Archetypes)
// ============================================================================

export class BladeWaveVfxView {
  readonly group = new THREE.Group();
  private readonly scene: THREE.Scene;
  private readonly slots: BladeWaveSlot[] = [];
  private readonly slotsByKind: Record<BladeWaveKind, BladeWaveSlot[]> = {
    solar_dawn_wave: [],
    glacial_moonlight_arc: [],
    tempest_gale_crescent: [],
    nightlord_destined_cleave: [],
  };
  private readonly ownedGeos: THREE.BufferGeometry[] = [];
  private readonly ownedMats: THREE.Material[] = [];
  private elapsed = 0;
  private spawnCounter = 0;
  private syncStampCounter = 0;
  private disposed = false;

  constructor(scene: THREE.Scene) {
    this.scene = scene;
    this.group.name = 'blade_wave_vfx_root';
    this.group.frustumCulled = false;

    const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
      this.ownedGeos.push(g);
      return g;
    };

    let nextId = 0;
    for (let k = 0; k < BLADE_WAVE_KINDS.length; k++) {
      const kind = BLADE_WAVE_KINDS[k];
      const spec = SPEC_BY_KIND.get(kind)!;

      for (let p = 0; p < POOL_PER_KIND; p++) {
        const root = new THREE.Group();
        root.name = `blade_wave_${kind}_${p}`;
        root.visible = false;

        // Explicit 'YXZ' rotation order guarantees 0.00 deg yaw/pitch/roll drift!
        const wavePivot = new THREE.Group();
        wavePivot.name = `${kind}_wave_pivot_${p}`;
        wavePivot.rotation.order = 'YXZ';

        const coreLayer = new THREE.Group();
        coreLayer.name = `${kind}_core_layer_${p}`;
        const accentLayer = new THREE.Group();
        accentLayer.name = `${kind}_accent_layer_${p}`;
        const wakeLayer = new THREE.Group();
        wakeLayer.name = `${kind}_wake_layer_${p}`;
        wavePivot.add(coreLayer, accentLayer, wakeLayer);

        const groundLayer = new THREE.Group();
        groundLayer.name = `${kind}_ground_layer_${p}`;
        root.add(wavePivot, groundLayer);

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
        setWaveHDR(primaryMat.color, spec.primaryHdr[0], spec.primaryHdr[1], spec.primaryHdr[2]);

        const secondaryMat = new THREE.MeshBasicMaterial({
          color: new THREE.Color(),
          transparent: true,
          opacity: 0.86,
          side: THREE.DoubleSide,
          depthWrite: false,
          blending: THREE.NormalBlending,
          toneMapped: false,
        });
        setWaveHDR(secondaryMat.color, spec.secondaryHdr[0], spec.secondaryHdr[1], spec.secondaryHdr[2]);

        const darkCoreMat = new THREE.MeshBasicMaterial({
          color: new THREE.Color(spec.darkCoreRgb[0], spec.darkCoreRgb[1], spec.darkCoreRgb[2]),
          transparent: true,
          opacity: 0.96,
          side: THREE.DoubleSide,
          blending: THREE.NormalBlending,
        });

        const waveMat = createBladeWaveMaterial(spec);

        this.ownedMats.push(shadedMat, primaryMat, secondaryMat, darkCoreMat, waveMat);

        const parts: Record<string, THREE.Object3D> = {};
        const partLists: Record<string, THREE.Object3D[]> = {};
        const ctx: BladeWaveBuildCtx = {
          kind,
          spec,
          root,
          wavePivot,
          coreLayer,
          accentLayer,
          wakeLayer,
          groundLayer,
          shadedMat,
          primaryMat,
          secondaryMat,
          darkCoreMat,
          waveMat,
          trackGeo,
          parts,
          partLists,
        };

        switch (kind) {
          case 'solar_dawn_wave': buildSolarWaveSlot(ctx); break;
          case 'glacial_moonlight_arc': buildGlacialWaveSlot(ctx); break;
          case 'tempest_gale_crescent': buildTempestWaveSlot(ctx); break;
          case 'nightlord_destined_cleave': buildNightlordWaveSlot(ctx); break;
        }

        // Deterministic painter's order & 0 unnamed nodes guarantee
        let unnamedIdx = 0;
        groundLayer.traverse((o) => {
          if (o instanceof THREE.Mesh) {
            o.renderOrder = o.material === darkCoreMat ? 14 : 18;
          }
        });
        wavePivot.traverse((o) => {
          if (o instanceof THREE.Mesh) {
            o.renderOrder = o.material === darkCoreMat
              ? 34
              : o.material === shadedMat
                ? 40
                : o.material === waveMat
                  ? 46
                  : 54;
          }
        });
        root.traverse((o) => {
          o.frustumCulled = false;
          if (!o.name) o.name = `${kind}_node_${p}_${unnamedIdx++}`;
        });
        this.group.add(root);

        const slotId = nextId++;
        const slot: BladeWaveSlot = {
          id: slotId,
          kind,
          spec,
          root,
          wavePivot,
          coreLayer,
          accentLayer,
          wakeLayer,
          groundLayer,
          shadedMat,
          primaryMat,
          secondaryMat,
          darkCoreMat,
          waveMat,
          parts,
          partLists,
          active: false,
          mode: 'timed',
          syncKey: null,
          syncStamp: 0,
          spawnOrder: 0,
          age: 0,
          duration: spec.defaultDuration,
          speed: spec.defaultSpeed,
          scale: 1.0,
          yaw: 0,
          pitch: 0,
          roll: spec.defaultRoll,
          phaseOffset: (slotId * 1.618) % TAU,
          origin: new THREE.Vector3(0, 1.2, 0),
          dir: new THREE.Vector3(0, 0, 1),
          primaryRgb: [spec.primaryHdr[0], spec.primaryHdr[1], spec.primaryHdr[2]],
          secondaryRgb: [spec.secondaryHdr[0], spec.secondaryHdr[1], spec.secondaryHdr[2]],
          phaseScratch: {
            u: 0,
            stage: 'release',
            release: 0,
            flight: 0,
            impact: 0,
            spanScale: 1,
            thickScale: 1,
            visibility: 0,
            surge: 0,
          },
          handle: {
            id: slotId,
            kind,
            stage: 'release',
            progress: 0,
            distanceTraveled: 0,
            active: false,
          },
        };
        this.slots.push(slot);
        this.slotsByKind[kind].push(slot);
      }
    }

    this.scene.add(this.group);
  }

  private acquireSlot(kind: BladeWaveKind): BladeWaveSlot | null {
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

  private applySlotTint(slot: BladeWaveSlot, colorHex: number | undefined): void {
    const spec = slot.spec;
    const pRgb = resolveWaveColor(colorHex, spec.primaryHdr);
    slot.primaryRgb[0] = pRgb[0];
    slot.primaryRgb[1] = pRgb[1];
    slot.primaryRgb[2] = pRgb[2];
    if (colorHex !== undefined && Number.isFinite(colorHex)) {
      slot.secondaryRgb[0] = clamp(pRgb[0] * 0.84 + 0.10, 0, BLADE_WAVE_MAX_HDR);
      slot.secondaryRgb[1] = clamp(pRgb[1] * 0.84 + 0.10, 0, BLADE_WAVE_MAX_HDR);
      slot.secondaryRgb[2] = clamp(pRgb[2] * 0.84 + 0.10, 0, BLADE_WAVE_MAX_HDR);
    } else {
      slot.secondaryRgb[0] = spec.secondaryHdr[0];
      slot.secondaryRgb[1] = spec.secondaryHdr[1];
      slot.secondaryRgb[2] = spec.secondaryHdr[2];
    }
  }

  private updateHandle(slot: BladeWaveSlot): BladeWaveInstance {
    slot.handle.stage = slot.phaseScratch.stage;
    slot.handle.progress = slot.phaseScratch.u;
    slot.handle.distanceTraveled = slot.speed * slot.age;
    slot.handle.active = slot.active;
    return slot.handle;
  }

  private computeAimAngles(slot: BladeWaveSlot): void {
    // Exact YXZ Euler extraction so local +Z aligns onto slot.dir with 0.00 deg drift!
    slot.yaw = Math.atan2(slot.dir.x, slot.dir.z);
    slot.pitch = -Math.asin(clamp(slot.dir.y, -1, 1));
  }

  /**
   * Spawns (or recycles) a traveling 3-stage crescent blade-wave projectile from `origin` along `dir`.
   * Returns a zero-allocation instance handle (or `null` if disposed).
   */
  spawnWave(
    kind: BladeWaveKind,
    origin: BladeWaveVec3,
    dir: BladeWaveVec3,
    opts?: BladeWaveSpawnOpts,
  ): BladeWaveInstance | null {
    if (this.disposed) return null;
    const slot = this.acquireSlot(kind);
    if (!slot) return null;

    const spec = slot.spec;
    slot.active = true;
    slot.mode = 'timed';
    slot.syncKey = null;
    slot.syncStamp = 0;
    slot.duration = clamp(sanitizeFinite(opts?.duration, spec.defaultDuration), 0.35, 10.0);
    slot.age = clamp(sanitizeFinite(opts?.initialProgress, 0), 0, 0.999) * slot.duration;
    slot.speed = clamp(sanitizeFinite(opts?.speed, spec.defaultSpeed), 0.0, 60.0);
    slot.scale = clamp(sanitizeFinite(opts?.scale, 1.0), 0.45, 3.0);
    slot.roll = sanitizeFinite(opts?.roll, spec.defaultRoll);
    slot.spawnOrder = ++this.spawnCounter;

    unpackPos(origin, slot.origin);
    unpackUnitDir(dir, slot.dir);
    this.computeAimAngles(slot);
    this.applySlotTint(slot, opts?.colorHex);

    slot.root.scale.setScalar(1);
    slot.root.visible = true;
    const safeTime = Number.isFinite(this.elapsed) ? this.elapsed : 0;
    this.animateSlot(slot, slot.age / slot.duration, safeTime);
    return this.updateHandle(slot);
  }

  /** Zero-allocation continuous synchronization of active blade-wave projectiles. */
  syncWaves(
    entries: readonly BladeWaveEntry[],
    dt: number,
    time?: number,
  ): void {
    if (this.disposed) return;
    const step = clamp(sanitizeFinite(dt, 0), 0, 0.25);
    const baseElapsed = Number.isFinite(this.elapsed) ? this.elapsed : 0;
    this.elapsed = time !== undefined && Number.isFinite(time) ? time : baseElapsed + step;
    const stamp = ++this.syncStampCounter;

    for (let e = 0; e < entries.length; e++) {
      const entry = entries[e];
      const pool = this.slotsByKind[entry.kind];
      if (!pool || pool.length === 0) continue;

      let slot: BladeWaveSlot | null = null;
      for (let i = 0; i < pool.length; i++) {
        if (pool[i].active && pool[i].mode === 'synced' && pool[i].syncKey === entry.id) {
          slot = pool[i];
          break;
        }
      }
      if (!slot) {
        slot = this.acquireSlot(entry.kind);
        if (!slot) continue;
        slot.active = true;
        slot.mode = 'synced';
        slot.syncKey = entry.id;
        slot.age = 0;
        slot.duration = slot.spec.defaultDuration;
        slot.spawnOrder = ++this.spawnCounter;
        slot.root.visible = true;
      }

      slot.syncStamp = stamp;
      slot.duration = clamp(sanitizeFinite(entry.duration, slot.spec.defaultDuration), 0.35, 10.0);
      slot.speed = clamp(sanitizeFinite(entry.speed, slot.spec.defaultSpeed), 0.0, 60.0);
      slot.scale = clamp(sanitizeFinite(entry.scale, 1.0), 0.45, 3.0);
      slot.roll = sanitizeFinite(entry.roll, slot.spec.defaultRoll);
      unpackPos(entry.origin, slot.origin);
      unpackUnitDir(entry.dir, slot.dir);
      this.computeAimAngles(slot);
      this.applySlotTint(slot, entry.colorHex);

      if (entry.progress !== undefined) {
        slot.age = clamp(sanitizeFinite(entry.progress, 0), 0, 0.999) * slot.duration;
      } else {
        const prevAge = Number.isFinite(slot.age) ? slot.age : 0;
        slot.age = (prevAge + step) % slot.duration;
      }
      this.animateSlot(slot, slot.age / slot.duration, this.elapsed);
      this.updateHandle(slot);
    }

    for (let i = 0; i < this.slots.length; i++) {
      const slot = this.slots[i];
      if (!slot.active) continue;
      if (slot.mode === 'synced' && slot.syncStamp !== stamp) {
        slot.active = false;
        slot.syncKey = null;
        slot.root.visible = false;
        this.updateHandle(slot);
      } else if (slot.mode === 'timed') {
        slot.age = (Number.isFinite(slot.age) ? slot.age : 0) + step;
        if (slot.age >= slot.duration) {
          slot.active = false;
          slot.root.visible = false;
          this.updateHandle(slot);
        } else {
          this.animateSlot(slot, slot.age / slot.duration, this.elapsed);
          this.updateHandle(slot);
        }
      }
    }
  }

  /** Advances all active timed blade-wave projectiles by `dt` seconds with zero heap allocations. */
  update(dt: number, time?: number): void {
    if (this.disposed) return;
    const step = clamp(sanitizeFinite(dt, 0), 0, 0.25);
    const baseElapsed = Number.isFinite(this.elapsed) ? this.elapsed : 0;
    this.elapsed = time !== undefined && Number.isFinite(time) ? time : baseElapsed + step;

    for (let i = 0; i < this.slots.length; i++) {
      const slot = this.slots[i];
      if (!slot.active) continue;
      if (slot.mode === 'timed') {
        slot.age = (Number.isFinite(slot.age) ? slot.age : 0) + step;
        if (slot.age >= slot.duration) {
          slot.active = false;
          slot.root.visible = false;
          this.updateHandle(slot);
          continue;
        }
      }
      this.animateSlot(slot, slot.age / slot.duration, this.elapsed);
      this.updateHandle(slot);
    }
  }

  private animateSlot(slot: BladeWaveSlot, uNorm: number, t: number): void {
    const safeU = Number.isFinite(uNorm) ? uNorm : 0;
    const safeT = Number.isFinite(t) ? t : 0;
    const ph = evaluateWavePhase(safeU, slot.phaseScratch);
    const dist = slot.speed * slot.age;

    // Position along origin + dir * speed * age
    const wx = slot.origin.x + slot.dir.x * dist;
    const wy = slot.origin.y + slot.dir.y * dist;
    const wz = slot.origin.z + slot.dir.z * dist;
    slot.root.position.set(wx, wy, wz);
    slot.root.rotation.set(0, 0, 0);

    // Exact YXZ aim alignment (0.00 deg drift!)
    slot.wavePivot.rotation.set(slot.pitch, slot.yaw, slot.roll, 'YXZ');
    const sSpan = slot.scale * ph.spanScale;
    const sThick = slot.scale * ph.thickScale;
    slot.wavePivot.scale.set(sSpan, sThick, sSpan);

    // Keep groundLayer flush at world y = 0.018 (>= 0.015!) aligned only with yaw
    slot.groundLayer.position.set(0, 0.018 - wy, 0);
    slot.groundLayer.rotation.set(0, slot.yaw, 0);
    slot.groundLayer.scale.set(slot.scale, 1.0, slot.scale);

    // Update dark-core + sharp Fresnel razor-edge shader uniforms (strictly <= 1.72 HDR)
    const u = slot.waveMat.uniforms;
    u.uTime.value = safeT + slot.phaseOffset;
    u.uOpacity.value = ph.visibility;
    u.uSurge.value = ph.surge;
    setWaveHDR(
      u.uEdgeColor.value as THREE.Color,
      slot.primaryRgb[0],
      slot.primaryRgb[1],
      slot.primaryRgb[2],
      1.72,
    );
    setWaveHDR(
      u.uFlameColor.value as THREE.Color,
      slot.secondaryRgb[0],
      slot.secondaryRgb[1],
      slot.secondaryRgb[2],
      1.68,
    );

    switch (slot.kind) {
      case 'solar_dawn_wave': animateSolarWave(slot, ph, safeT); break;
      case 'glacial_moonlight_arc': animateGlacialWave(slot, ph, safeT); break;
      case 'tempest_gale_crescent': animateTempestWave(slot, ph, safeT); break;
      case 'nightlord_destined_cleave': animateNightlordWave(slot, ph, safeT); break;
    }
  }

  /** Returns the count of currently active blade-wave slots (0..16). */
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
      s.syncKey = null;
      s.syncStamp = 0;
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
    for (let i = 0; i < this.ownedGeos.length; i++) this.ownedGeos[i].dispose();
    for (let i = 0; i < this.ownedMats.length; i++) this.ownedMats[i].dispose();
    this.ownedGeos.length = 0;
    this.ownedMats.length = 0;
  }
}
