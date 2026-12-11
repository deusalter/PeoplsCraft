// Pooled, Zero-Allocation Sculpted 3D Elemental Weapon-Infusion & Blade-Enchantment Aura VFX.
// Each infusion cleanly wraps a local blade axis (`+Y` from y = 0 guard to y = bladeLen tip, default 1.2m)
// so it can attach directly to any hero or boss weapon matrix without washing out the steel blade silhouette:
//   1. `ember_edge`   — 5 sculpted curled molten-crimson & amber flame tongues licking upward along the blade
//                       spine + 6 rising charred-gold ember motes (<= 1.80 HDR)
//   2. `frost_rime`   — Jagged translucent glacial-ice rime ridge spikes sheathing both blade edges + 4 drifting
//                       beveled hexagonal frost crystals orbiting the upper blade
//   3. `storm_arc`    — Helical jagged electric-cobalt lightning coil spiraling briskly around the blade axis +
//                       4 crackling ionized arc nodes at guard & tip
//   4. `void_eclipse` — Dark pitch-ink serrated spatial-tear aura sheathing the blade with 5 counter-orbiting
//                       amethyst-gold eclipse rune slivers (<= 1.80 HDR)
// Strict AAA Craft Standard:
//   - Zero raw cubic primitives (curled flame tongues, jagged rime crystal ridges, helical lightning coils,
//     hexagonal frost crystals, serrated spatial-tear sheaths, faceted rune slivers & ionized nodes)
//   - Strictly THREE.NormalBlending on every single material (zero bloom blowout)
//   - Strictly clamped HDR <= 1.80 (`WEAPON_INFUSION_MAX_HDR = 1.8`) across idle, swing surge & custom tints
//   - sRGB-to-linear vertex color decoding (Math.pow(c, 2.2)) with directional key + AO + Fresnel rim
//   - Zero per-frame allocations (pre-allocated 16-slot pool, 4 slots per archetype).
import * as THREE from 'three';
import { clamp, lerp, smoothstep } from '../core/noise';
import {
  type RGB,
  buildCurvedHornGeo,
  setClampedRGB,
} from './bossRig';

export type WeaponInfusionKind =
  | 'ember_edge'
  | 'frost_rime'
  | 'storm_arc'
  | 'void_eclipse';

export const WEAPON_INFUSION_KINDS: readonly WeaponInfusionKind[] = [
  'ember_edge',
  'frost_rime',
  'storm_arc',
  'void_eclipse',
];

export const WEAPON_INFUSION_MAX_HDR = 1.8;

const POOL_PER_KIND = 4;
const TAU = Math.PI * 2;
const DEFAULT_BLADE_LEN = 1.2;
const DEFAULT_BLADE_WIDTH = 0.11;

export interface WeaponInfusionSpec {
  readonly key: WeaponInfusionKind;
  readonly label: string;
  readonly subtitle: string;
  readonly defaultBladeLen: number;
  readonly primaryHdr: RGB;
  readonly secondaryHdr: RGB;
  readonly darkCoreRgb: RGB;
}

export const WEAPON_INFUSION_SPECS: readonly WeaponInfusionSpec[] = [
  {
    key: 'ember_edge',
    label: 'Ember Edge',
    subtitle: '5 Curled Molten-Crimson Flame Tongues & 6 Charred-Gold Motes',
    defaultBladeLen: DEFAULT_BLADE_LEN,
    primaryHdr: [1.76, 0.42, 0.16],
    secondaryHdr: [1.76, 1.26, 0.30],
    darkCoreRgb: [0.11, 0.03, 0.02],
  },
  {
    key: 'frost_rime',
    label: 'Frost Rime',
    subtitle: 'Jagged Glacial-Ice Edge Ridges & 4 Hexagonal Frost Crystals',
    defaultBladeLen: DEFAULT_BLADE_LEN,
    primaryHdr: [0.56, 1.54, 1.78],
    secondaryHdr: [1.34, 1.68, 1.78],
    darkCoreRgb: [0.04, 0.09, 0.16],
  },
  {
    key: 'storm_arc',
    label: 'Storm Arc',
    subtitle: 'Helical Electric-Cobalt Lightning Coil & 4 Ionized Arc Nodes',
    defaultBladeLen: DEFAULT_BLADE_LEN,
    primaryHdr: [0.42, 1.32, 1.78],
    secondaryHdr: [1.56, 1.72, 1.78],
    darkCoreRgb: [0.04, 0.07, 0.15],
  },
  {
    key: 'void_eclipse',
    label: 'Void Eclipse',
    subtitle: 'Pitch-Ink Serrated Spatial-Tear Sheath & 5 Eclipse Rune Slivers',
    defaultBladeLen: DEFAULT_BLADE_LEN,
    primaryHdr: [1.42, 0.46, 1.78],
    secondaryHdr: [1.74, 1.28, 0.36],
    darkCoreRgb: [0.03, 0.012, 0.06],
  },
];

const SPEC_BY_KIND = new Map<WeaponInfusionKind, WeaponInfusionSpec>(
  WEAPON_INFUSION_SPECS.map((s) => [s.key, s]),
);

export interface WeaponInfusionOpts {
  /** Local blade length along +Y from guard (0) to tip (bladeLen). Defaults to 1.2m. */
  readonly bladeLen?: number;
  /** Local blade half-width clearance along X. Defaults to 0.11m. */
  readonly bladeWidth?: number;
  readonly rotX?: number;
  readonly rotY?: number;
  readonly rotZ?: number;
  /** Optional world quaternion (overrides rotX/rotY/rotZ when provided). */
  readonly quaternion?: THREE.Quaternion;
  /** Optional world weapon matrix (overrides x/y/z & rotation when provided; zero allocations). */
  readonly matrix?: THREE.Matrix4;
  /** Normalized infusion intensity in [0..1] (defaults to 1). */
  readonly intensity?: number;
  /** Optional kinetic swing surge in [0..1] for brighter, brisker combat sweeps. */
  readonly swingSpeed?: number;
  readonly colorHex?: number;
}

export interface WeaponInfusionEntry extends WeaponInfusionOpts {
  readonly id: string | number;
  readonly kind: WeaponInfusionKind;
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

// ============================================================================
// 1. sRGB-to-Linear Shading & Blade-Axis Sculpted Infusion Geometry Helpers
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

/** Strictly clamps every HDR channel to <= WEAPON_INFUSION_MAX_HDR (1.80). */
function setInfusionHDR(
  target: THREE.Color,
  r: number,
  g: number,
  b: number,
  maxVal = WEAPON_INFUSION_MAX_HDR,
): void {
  setClampedRGB(target, r, g, b, Math.min(maxVal, WEAPON_INFUSION_MAX_HDR));
}

function resolveInfusionColor(
  colorHex: number | undefined,
  fallback: RGB,
): [number, number, number] {
  if (colorHex === undefined || !Number.isFinite(colorHex)) {
    return [
      clamp(fallback[0], 0, WEAPON_INFUSION_MAX_HDR),
      clamp(fallback[1], 0, WEAPON_INFUSION_MAX_HDR),
      clamp(fallback[2], 0, WEAPON_INFUSION_MAX_HDR),
    ];
  }
  const lin = srgbHexToLinear(colorHex);
  const peak = Math.max(lin[0], lin[1], lin[2], 0.01);
  const boost = Math.min(1.74 / peak, 2.4);
  return [
    clamp(lin[0] * boost, 0, WEAPON_INFUSION_MAX_HDR),
    clamp(lin[1] * boost, 0, WEAPON_INFUSION_MAX_HDR),
    clamp(lin[2] * boost, 0, WEAPON_INFUSION_MAX_HDR),
  ];
}

/**
 * Bakes directional key + hemisphere fill + vertical ambient occlusion + grazing Fresnel rim
 * into vertex colors using linear RGB decoded from sRGB hex inputs (Math.pow(c, 2.2)).
 */
function bakeInfusionSculptedGeo(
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
  if (!geo.attributes.normal) geo.computeVertexNormals();
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const nrm = geo.attributes.normal as THREE.BufferAttribute;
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

  const lx = 0.38;
  const ly = 0.80;
  const lz = 0.46;
  const hx = 0.26;
  const hy = 0.72;
  const hz = 0.64;
  const aoStrength = opts.aoStrength ?? 0.22;
  const rimPower = opts.rimPower ?? 1.80;
  const rimStrength = opts.rimStrength ?? 0.50;
  const metallicSpec = opts.metallicSpec ?? 0.48;

  const col = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const nx = nrm.getX(i);
    const ny = nrm.getY(i);
    const nz = nrm.getZ(i);
    const yNorm = invSpan > 0 ? clamp((pos.getY(i) - minY) * invSpan, 0, 1) : 0.55;

    const ndl = clamp(nx * lx + ny * ly + nz * lz, -1, 1);
    const diffuse = 0.34 + 0.74 * smoothstep(-0.55, 0.88, ndl);
    const hemi = 0.10 * (0.5 + 0.5 * ny);
    const ao = 1 - aoStrength * (1 - yNorm) * (1 - Math.max(0, ny) * 0.52);
    const spec = Math.pow(clamp(nx * hx + ny * hy + nz * hz, 0, 1), 10) * metallicSpec;
    const rimAmt =
      Math.pow(clamp(1 - Math.abs(nz), 0, 1), rimPower) * rimStrength +
      Math.max(0, ny) * 0.10;

    const lit = (diffuse + hemi) * ao;
    const softCap = (v: number): number => clamp(v / (1 + Math.max(0, v - 0.72) * 0.65), 0, 0.95);
    col[i * 3] = softCap(base[0] * lit + rim[0] * rimAmt + spec * (0.34 + base[0]));
    col[i * 3 + 1] = softCap(base[1] * lit + rim[1] * rimAmt + spec * (0.34 + base[1]));
    col[i * 3 + 2] = softCap(base[2] * lit + rim[2] * rimAmt + spec * (0.34 + base[2]));
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return geo;
}

/**
 * Builds an S-curled sculpted diamond-section flame tongue licking upward from `y = 0` to `y = length`.
 */
function buildCurledFlameTongueGeo(
  length: number,
  halfW: number,
  halfD: number,
  curlX: number,
  curlZ: number,
  segs = 10,
  shade?: { baseHex: number; rimHex: number; metallicSpec?: number },
): THREE.BufferGeometry {
  const pos: number[] = [];
  const idx: number[] = [];

  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const y = u * length;
    const profile = Math.pow(Math.sin(Math.min(1, u * 0.92 + 0.08) * Math.PI), 0.72) * (1 - 0.85 * Math.pow(u, 2.2));
    const hw = Math.max(0.002, halfW * profile);
    const hd = Math.max(0.002, halfD * profile);
    const cx = Math.sin(u * Math.PI * 1.45) * curlX * u + curlX * 0.45 * u * u;
    const cz = Math.cos(u * Math.PI * 1.15) * curlZ * u * 0.55 + curlZ * 0.45 * u * u;

    pos.push(
      cx - hw, y, cz,
      cx, y, cz + hd,
      cx + hw, y, cz,
      cx, y, cz - hd,
    );
  }

  for (let i = 0; i < segs; i++) {
    const a = i * 4;
    const b = (i + 1) * 4;
    for (let p = 0; p < 4; p++) {
      const pn = (p + 1) % 4;
      idx.push(a + p, a + pn, b + p, a + pn, b + pn, b + p);
    }
  }
  // Cap base & tip cleanly
  idx.push(0, 2, 1, 0, 3, 2);
  const e = segs * 4;
  idx.push(e, e + 1, e + 2, e, e + 2, e + 3);

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  indexed.setIndex(idx);
  const geo = indexed.toNonIndexed();
  indexed.dispose();
  geo.computeVertexNormals();
  if (shade) {
    return bakeInfusionSculptedGeo(geo, shade.baseHex, shade.rimHex, {
      aoStrength: 0.18,
      metallicSpec: shade.metallicSpec ?? 0.52,
    });
  }
  return geo;
}

/**
 * Builds a jagged sculpted blade-edge crystal rime ridge or serrated spatial-tear aura fin
 * running cleanly along `+Y` (`yStart..yEnd`) at horizontal side `sideSign * xOffset`.
 */
function buildBladeEdgeRidgeGeo(
  yStart: number,
  yEnd: number,
  xOffset: number,
  sideSign: 1 | -1,
  spikeCount: number,
  spikeOut: number,
  halfThick: number,
  opts: {
    tipSweepY?: number;
    taperAtTip?: number;
    taperPower?: number;
    asymmetrySeed?: number;
    shade?: { baseHex: number; rimHex: number; metallicSpec?: number };
  } = {},
): THREE.BufferGeometry {
  const tipSweepY = opts.tipSweepY ?? 0.05;
  const taperAtTip = opts.taperAtTip ?? 0.35;
  const taperPower = opts.taperPower ?? 1.0;
  const asymSeed = opts.asymmetrySeed;
  const pos: number[] = [];
  const idx: number[] = [];

  for (let i = 0; i < spikeCount; i++) {
    const u0 = i / spikeCount;
    const u1 = (i + 1) / spikeCount;
    const uMid = (u0 + u1) * 0.5;
    const y0 = lerp(yStart, yEnd, u0);
    const y1 = lerp(yStart, yEnd, u1);

    const h1 = asymSeed !== undefined ? Math.sin(i * 2.37 + asymSeed) : 0;
    const h2 = asymSeed !== undefined ? Math.cos(i * 3.11 - asymSeed * 1.3) : 0;
    const h3 = asymSeed !== undefined ? Math.sin(i * 1.91 + asymSeed * 0.7) : 0;
    const yPeak = lerp(y0, y1, 0.62 + 0.08 * h2) + tipSweepY * (1 + 0.20 * h3);

    // Blade narrows continuously toward tip (u -> 1) so roots track the tapered steel edge
    const baseX0 = sideSign * xOffset * (1 - Math.pow(u0, taperPower) * taperAtTip);
    const baseX1 = sideSign * xOffset * (1 - Math.pow(u1, taperPower) * taperAtTip);
    const baseXMid = (baseX0 + baseX1) * 0.5;
    const alt = (i % 2 === 0 ? 1.12 : 0.78) * (1 + 0.14 * h1);
    const belly = 0.55 + 0.55 * Math.sin(uMid * Math.PI);
    const outX = baseXMid + sideSign * spikeOut * alt * belly;
    const ridgeX = lerp(baseXMid, outX, 0.42);
    const hz = halfThick * (0.55 + 0.45 * belly);
    const tipZ = asymSeed !== undefined ? halfThick * 0.18 * h2 : 0;

    const b = i * 5;
    pos.push(
      baseX0, y0, 0,         // 0: lower root
      outX, yPeak, tipZ,     // 1: jagged outer tip
      baseX1, y1, 0,         // 2: upper root
      ridgeX, lerp(y0, y1, 0.52), hz,  // 3: front bevel peak
      ridgeX, lerp(y0, y1, 0.52), -hz, // 4: back bevel peak
    );
    idx.push(
      b + 3, b + 0, b + 1,
      b + 3, b + 1, b + 2,
      b + 3, b + 2, b + 0,
      b + 4, b + 1, b + 0,
      b + 4, b + 2, b + 1,
      b + 4, b + 0, b + 2,
    );
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  indexed.setIndex(idx);
  const geo = indexed.toNonIndexed();
  indexed.dispose();
  geo.computeVertexNormals();
  if (opts.shade) {
    return bakeInfusionSculptedGeo(geo, opts.shade.baseHex, opts.shade.rimHex, {
      aoStrength: 0.20,
      metallicSpec: opts.shade.metallicSpec ?? 0.60,
    });
  }
  return geo;
}

/**
 * Builds a jagged beveled diamond-section helical lightning coil spiraling around the `+Y` blade axis.
 */
function buildHelicalLightningCoilGeo(
  yStart: number,
  yEnd: number,
  radiusX: number,
  radiusZ: number,
  turns: number,
  jagAmp: number,
  halfThick: number,
  segs = 32,
  angleOffset = 0,
  shade?: { baseHex: number; rimHex: number; metallicSpec?: number },
): THREE.BufferGeometry {
  const pos: number[] = [];
  const idx: number[] = [];

  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const a = angleOffset + u * turns * TAU;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    // Taper smoothly toward blade tip and add crisp alternating zig-zag lightning kinks
    const taper = lerp(1.0, 0.42, Math.pow(u, 1.35));
    const endPinch = Math.pow(Math.sin(u * Math.PI), 0.45);
    const zig = i === 0 || i === segs ? 0 : (i % 2 === 0 ? 1 : -1) * jagAmp * endPinch;
    const zigY = i === 0 || i === segs ? 0 : (i % 3 === 0 ? 0.5 : -0.4) * jagAmp * endPinch;

    const rx = (radiusX * taper + zig) * (0.28 + 0.72 * endPinch);
    const rz = (radiusZ * taper + zig * 0.7) * (0.28 + 0.72 * endPinch);
    const cx = ca * rx;
    const cz = sa * rz;
    const cy = clamp(lerp(yStart, yEnd, u) + zigY, Math.max(0.005, yStart), yEnd + 0.04);
    const ht = Math.max(0.004, halfThick * (0.30 + 0.70 * endPinch));

    pos.push(
      cx + ca * ht, cy, cz + sa * ht,
      cx, cy + ht, cz,
      cx - ca * ht, cy, cz - sa * ht,
      cx, cy - ht, cz,
    );
  }

  for (let i = 0; i < segs; i++) {
    const a = i * 4;
    const b = (i + 1) * 4;
    for (let p = 0; p < 4; p++) {
      const pn = (p + 1) % 4;
      idx.push(a + p, a + pn, b + p, a + pn, b + pn, b + p);
    }
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  indexed.setIndex(idx);
  const geo = indexed.toNonIndexed();
  indexed.dispose();
  geo.computeVertexNormals();
  if (shade) {
    return bakeInfusionSculptedGeo(geo, shade.baseHex, shade.rimHex, {
      aoStrength: 0.18,
      metallicSpec: shade.metallicSpec ?? 0.58,
    });
  }
  return geo;
}

/**
 * Builds a beveled 6-point hexagonal frost crystal lying in XY with sharp crystal apices.
 */
function buildHexFrostCrystalGeo(
  radius: number,
  halfThick: number,
  shade?: { baseHex: number; rimHex: number; metallicSpec?: number },
): THREE.BufferGeometry {
  const pos: number[] = [
    0, 0, halfThick,  // 0: front peak
    0, 0, -halfThick, // 1: back peak
  ];
  const idx: number[] = [];
  const pts = 12;
  for (let i = 0; i < pts; i++) {
    const a = (i / pts) * TAU;
    const r = i % 2 === 0 ? radius : radius * 0.56;
    pos.push(Math.cos(a) * r, Math.sin(a) * r, 0);
  }
  for (let i = 0; i < pts; i++) {
    const a = 2 + i;
    const b = 2 + ((i + 1) % pts);
    idx.push(0, a, b);
    idx.push(1, b, a);
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  indexed.setIndex(idx);
  const geo = indexed.toNonIndexed();
  indexed.dispose();
  geo.computeVertexNormals();
  if (shade) {
    return bakeInfusionSculptedGeo(geo, shade.baseHex, shade.rimHex, {
      aoStrength: 0.16,
      metallicSpec: shade.metallicSpec ?? 0.66,
    });
  }
  return geo;
}

/**
 * Builds a tapered faceted diamond rune sliver / ember shard pointing along +Y (`-length/2..+length/2`).
 */
function buildRuneSliverGeo(
  length: number,
  halfW: number,
  halfD: number,
  skewX = 0,
  shade?: { baseHex: number; rimHex: number; metallicSpec?: number },
): THREE.BufferGeometry {
  const hl = length * 0.5;
  const positions = [
    skewX, hl, 0,             // 0: top razor apex
    halfW, hl * 0.14, 0,      // 1: right shoulder
    -skewX * 0.6, -hl, 0,     // 2: bottom tail tip
    -halfW, -hl * 0.10, 0,    // 3: left shoulder
    skewX * 0.2, hl * 0.05, halfD,  // 4: front bevel ridge
    skewX * 0.2, hl * 0.05, -halfD, // 5: back bevel ridge
  ];
  const indices = [
    4, 0, 1, 4, 1, 2, 4, 2, 3, 4, 3, 0,
    5, 1, 0, 5, 2, 1, 5, 3, 2, 5, 0, 3,
  ];
  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  indexed.setIndex(indices);
  const geo = indexed.toNonIndexed();
  indexed.dispose();
  geo.computeVertexNormals();
  if (shade) {
    return bakeInfusionSculptedGeo(geo, shade.baseHex, shade.rimHex, {
      aoStrength: 0.18,
      metallicSpec: shade.metallicSpec ?? 0.60,
    });
  }
  return geo;
}

// ============================================================================
// 2. Pooled Slot State & Builder Context
// ============================================================================

interface WeaponInfusionSlot {
  readonly id: number;
  readonly kind: WeaponInfusionKind;
  readonly spec: WeaponInfusionSpec;
  readonly root: THREE.Group;
  readonly bladeRig: THREE.Group;
  readonly shadedMat: THREE.MeshBasicMaterial;
  readonly primaryMat: THREE.MeshBasicMaterial;
  readonly secondaryMat: THREE.MeshBasicMaterial;
  readonly darkCoreMat: THREE.MeshBasicMaterial;
  readonly parts: Record<string, THREE.Object3D>;
  readonly partLists: Record<string, THREE.Object3D[]>;
  active: boolean;
  entryKey: string | number | null;
  syncStamp: number;
  spawnOrder: number;
  bladeLen: number;
  bladeWidth: number;
  intensity: number;
  swingSpeed: number;
  phaseOffset: number;
  primaryRgb: [number, number, number];
  secondaryRgb: [number, number, number];
}

interface WeaponInfusionBuildCtx {
  readonly kind: WeaponInfusionKind;
  readonly spec: WeaponInfusionSpec;
  readonly root: THREE.Group;
  readonly bladeRig: THREE.Group;
  readonly shadedMat: THREE.MeshBasicMaterial;
  readonly primaryMat: THREE.MeshBasicMaterial;
  readonly secondaryMat: THREE.MeshBasicMaterial;
  readonly darkCoreMat: THREE.MeshBasicMaterial;
  readonly trackGeo: <T extends THREE.BufferGeometry>(g: T) => T;
  readonly parts: Record<string, THREE.Object3D>;
  readonly partLists: Record<string, THREE.Object3D[]>;
}

// ============================================================================
// 3. Sculpted Weapon-Infusion Builders & Animators (Spliced from B21 Artisans)
// ============================================================================

// ============================================================================
// B21 Ember-Edge & Frost-Rime Sculpted Weapon-Infusion Builders & Animators
// ============================================================================

interface EfFlameTongueSpec {
  readonly yBase: number;
  readonly length: number;
  readonly halfW: number;
  readonly halfD: number;
  readonly x: number;
  readonly z: number;
  readonly curlX: number;
  readonly curlZ: number;
  readonly baseRotY: number;
  readonly phase: number;
  readonly swayAmp: number;
}

interface EfEmberMoteSpec {
  readonly length: number;
  readonly halfW: number;
  readonly halfD: number;
  readonly skewX: number;
  readonly rXBase: number;
  readonly rXTip: number;
  readonly rZBase: number;
  readonly rZTip: number;
  readonly speed: number;
  readonly phase: number;
  readonly baseAngle: number;
  readonly spinRate: number;
  readonly goldPrimary: boolean;
}

interface EfFrostCrystalSpec {
  readonly yCenter: number;
  readonly bobAmp: number;
  readonly orbitR: number;
  readonly radius: number;
  readonly halfThick: number;
  readonly orbitSpeed: number;
  readonly spinSpeed: number;
  readonly baseAngle: number;
  readonly tiltX: number;
  readonly tiltZ: number;
  readonly phase: number;
}

const EF_FLAME_SPECS: readonly EfFlameTongueSpec[] = [
  {
    yBase: 0.06,
    length: 0.44,
    halfW: 0.032,
    halfD: 0.020,
    x: 0.056,
    z: 0.020,
    curlX: 0.046,
    curlZ: 0.024,
    baseRotY: 0.14,
    phase: 0.0,
    swayAmp: 0.095,
  },
  {
    yBase: 0.24,
    length: 0.46,
    halfW: 0.034,
    halfD: 0.021,
    x: -0.050,
    z: -0.019,
    curlX: -0.048,
    curlZ: -0.024,
    baseRotY: -0.16,
    phase: 1.08,
    swayAmp: 0.100,
  },
  {
    yBase: 0.44,
    length: 0.44,
    halfW: 0.031,
    halfD: 0.020,
    x: 0.043,
    z: -0.018,
    curlX: 0.042,
    curlZ: -0.024,
    baseRotY: -0.12,
    phase: 2.16,
    swayAmp: 0.095,
  },
  {
    yBase: 0.68,
    length: 0.42,
    halfW: 0.027,
    halfD: 0.018,
    x: -0.035,
    z: 0.016,
    curlX: -0.036,
    curlZ: 0.020,
    baseRotY: 0.14,
    phase: 3.24,
    swayAmp: 0.085,
  },
  {
    yBase: 0.88,
    length: 0.39,
    halfW: 0.025,
    halfD: 0.016,
    x: 0.026,
    z: 0.013,
    curlX: 0.018,
    curlZ: -0.014,
    baseRotY: 0.10,
    phase: 4.32,
    swayAmp: 0.075,
  },
  // Sleek sculpted apex crown flame lick wrapping the tapered blade tip (y = 1.05..1.32)
  {
    yBase: 1.05,
    length: 0.25,
    halfW: 0.023,
    halfD: 0.016,
    x: 0.0,
    z: 0.004,
    curlX: -0.014,
    curlZ: 0.010,
    baseRotY: -0.08,
    phase: 5.40,
    swayAmp: 0.065,
  },
];

const EF_MOTE_SPECS: readonly EfEmberMoteSpec[] = [
  {
    length: 0.058,
    halfW: 0.015,
    halfD: 0.011,
    skewX: 0.005,
    rXBase: 0.132,
    rXTip: 0.086,
    rZBase: 0.088,
    rZTip: 0.056,
    speed: 0.44,
    phase: 0.03,
    baseAngle: 0.20,
    spinRate: 4.2,
    goldPrimary: true,
  },
  {
    length: 0.050,
    halfW: 0.013,
    halfD: 0.010,
    skewX: -0.004,
    rXBase: 0.118,
    rXTip: 0.082,
    rZBase: 0.096,
    rZTip: 0.060,
    speed: 0.52,
    phase: 0.20,
    baseAngle: 1.32,
    spinRate: -4.8,
    goldPrimary: false,
  },
  {
    length: 0.062,
    halfW: 0.016,
    halfD: 0.011,
    skewX: 0.006,
    rXBase: 0.138,
    rXTip: 0.092,
    rZBase: 0.078,
    rZTip: 0.052,
    speed: 0.40,
    phase: 0.37,
    baseAngle: 2.45,
    spinRate: 3.9,
    goldPrimary: true,
  },
  {
    length: 0.048,
    halfW: 0.012,
    halfD: 0.009,
    skewX: -0.005,
    rXBase: 0.124,
    rXTip: 0.080,
    rZBase: 0.092,
    rZTip: 0.058,
    speed: 0.56,
    phase: 0.54,
    baseAngle: 3.55,
    spinRate: -5.1,
    goldPrimary: false,
  },
  {
    length: 0.054,
    halfW: 0.014,
    halfD: 0.010,
    skewX: 0.004,
    rXBase: 0.134,
    rXTip: 0.088,
    rZBase: 0.084,
    rZTip: 0.054,
    speed: 0.47,
    phase: 0.71,
    baseAngle: 4.68,
    spinRate: 4.5,
    goldPrimary: true,
  },
  {
    length: 0.046,
    halfW: 0.012,
    halfD: 0.009,
    skewX: -0.004,
    rXBase: 0.120,
    rXTip: 0.084,
    rZBase: 0.098,
    rZTip: 0.062,
    speed: 0.50,
    phase: 0.88,
    baseAngle: 5.72,
    spinRate: -4.4,
    goldPrimary: false,
  },
];

const EF_FROST_CRYSTAL_SPECS: readonly EfFrostCrystalSpec[] = [
  {
    yCenter: 0.65,
    bobAmp: 0.042,
    orbitR: 0.174,
    radius: 0.052,
    halfThick: 0.013,
    orbitSpeed: 1.05,
    spinSpeed: 2.30,
    baseAngle: 0.35,
    tiltX: 0.24,
    tiltZ: -0.18,
    phase: 0.0,
  },
  {
    yCenter: 0.81,
    bobAmp: 0.038,
    orbitR: 0.160,
    radius: 0.048,
    halfThick: 0.012,
    orbitSpeed: -1.18,
    spinSpeed: -2.65,
    baseAngle: 1.92,
    tiltX: -0.20,
    tiltZ: 0.22,
    phase: 1.55,
  },
  {
    yCenter: 0.96,
    bobAmp: 0.036,
    orbitR: 0.146,
    radius: 0.044,
    halfThick: 0.011,
    orbitSpeed: 1.32,
    spinSpeed: 2.95,
    baseAngle: 3.50,
    tiltX: 0.18,
    tiltZ: 0.20,
    phase: 3.10,
  },
  {
    yCenter: 1.11,
    bobAmp: 0.032,
    orbitR: 0.132,
    radius: 0.040,
    halfThick: 0.010,
    orbitSpeed: -1.46,
    spinSpeed: -3.20,
    baseAngle: 5.05,
    tiltX: -0.22,
    tiltZ: -0.16,
    phase: 4.65,
  },
];

/**
 * Builds a sculpted hollow fluted ricasso guard collar wrapping the blade base (`yBot..yTop`)
 * with crisp beveled outer/inner walls, side flanges, and front/back chevron crests.
 */
function efBuildHollowGuardCollarGeo(opts: {
  yBot: number;
  yMid: number;
  yTop: number;
  outerRxBot: number;
  outerRzBot: number;
  outerRxMid: number;
  outerRzMid: number;
  outerRxTop: number;
  outerRzTop: number;
  innerRx: number;
  innerRz: number;
  sides: number;
  sideFlare: number;
  crestLift: number;
  fluteDepth: number;
  shade?: { baseHex: number; rimHex: number; metallicSpec?: number };
}): THREE.BufferGeometry {
  const {
    yBot,
    yMid,
    yTop,
    outerRxBot,
    outerRzBot,
    outerRxMid,
    outerRzMid,
    outerRxTop,
    outerRzTop,
    innerRx,
    innerRz,
    sides,
    sideFlare,
    crestLift,
    fluteDepth,
    shade,
  } = opts;

  const positions: number[] = [];
  const indices: number[] = [];

  // Ring layout:
  // 0: outer bottom, 1: outer mid (fluted flare), 2: outer top (chevron crest)
  // 3: inner bottom, 4: inner top
  const pushRing = (
    rx: number,
    rz: number,
    yBase: number,
    applyFlare: number,
    applyCrest: number,
    applyFlute: number,
  ): void => {
    for (let s = 0; s < sides; s++) {
      const a = (s / sides) * TAU;
      const sa = Math.sin(a);
      const ca = Math.cos(a);
      const flute = applyFlute !== 0 ? (s % 2 === 0 ? 1 + applyFlute : 1 - applyFlute * 0.65) : 1;
      const xBoost = 1 + applyFlare * Math.pow(Math.abs(sa), 3);
      const zBoost = 1 + applyFlare * 0.45 * Math.pow(Math.abs(ca), 3);
      const yCrest = applyCrest * (Math.pow(Math.abs(ca), 2.4) * 0.85 + Math.pow(Math.abs(sa), 3.0) * 0.45);
      positions.push(
        sa * rx * xBoost * flute,
        yBase + yCrest,
        ca * rz * zBoost * flute,
      );
    }
  };

  pushRing(outerRxBot, outerRzBot, yBot, sideFlare * 0.35, 0, fluteDepth * 0.4);
  pushRing(outerRxMid, outerRzMid, yMid, sideFlare, crestLift * 0.35, fluteDepth);
  pushRing(outerRxTop, outerRzTop, yTop, sideFlare * 0.45, crestLift, fluteDepth * 0.5);
  pushRing(innerRx, innerRz, yBot, 0, 0, 0);
  pushRing(innerRx, innerRz, yTop, 0, crestLift * 0.45, 0);

  const rOB = 0;
  const rOM = sides;
  const rOT = sides * 2;
  const rIB = sides * 3;
  const rIT = sides * 4;

  for (let s = 0; s < sides; s++) {
    const sn = (s + 1) % sides;
    // Outer lower bevel (outward normal)
    indices.push(rOB + s, rOB + sn, rOM + s, rOB + sn, rOM + sn, rOM + s);
    // Outer upper bevel (outward normal)
    indices.push(rOM + s, rOM + sn, rOT + s, rOM + sn, rOT + sn, rOT + s);
    // Inner bore (inward normal toward blade)
    indices.push(rIB + s, rIT + s, rIB + sn, rIB + sn, rIT + s, rIT + sn);
    // Top beveled rim (upward normal)
    indices.push(rOT + s, rOT + sn, rIT + s, rOT + sn, rIT + sn, rIT + s);
    // Bottom beveled rim (downward normal)
    indices.push(rOB + s, rIB + s, rOB + sn, rOB + sn, rIB + s, rIB + sn);
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  indexed.setIndex(indices);
  const geo = indexed.toNonIndexed();
  indexed.dispose();
  geo.computeVertexNormals();
  if (shade) {
    return bakeInfusionSculptedGeo(geo, shade.baseHex, shade.rimHex, {
      aoStrength: 0.24,
      rimPower: 1.75,
      rimStrength: 0.56,
      metallicSpec: shade.metallicSpec ?? 0.62,
    });
  }
  return geo;
}

/**
 * Builds a single side cheek (`sideSign` = +1 or -1) of a sculpted faceted glacial-ice
 * tip spear sheathing the blade apex (`yStart..yApex`) without blotting out the blade flats.
 */
function efBuildTipSpearCheekGeo(
  sideSign: 1 | -1,
  yStart: number,
  yShoulder: number,
  yApex: number,
  xRoot: number,
  xShoulder: number,
  xTip: number,
  halfThick: number,
  shade?: { baseHex: number; rimHex: number; metallicSpec?: number },
): THREE.BufferGeometry {
  const s = sideSign;
  const xInnerMid = s * Math.max(0.018, xRoot * 0.72);
  const xRidgeMid = s * lerp(xRoot, xShoulder, 0.52);
  const yRidge = lerp(yStart, yShoulder, 0.62);

  // 7 sculpted vertices forming a razor barbed ice-crystal spear cheek
  const positions = [
    s * xRoot, yStart, 0,               // 0: lower edge root
    s * xShoulder, yShoulder, 0,        // 1: flared outer crystal barb
    s * xTip, yApex, 0,                 // 2: razor needle apex
    xInnerMid, yShoulder + 0.025, 0,    // 3: inner edge collar meeting blade taper
    xRidgeMid, yRidge, halfThick,       // 4: front faceted bevel peak
    xRidgeMid, yRidge, -halfThick,      // 5: back faceted bevel peak
    s * (xTip + 0.010), lerp(yShoulder, yApex, 0.45), halfThick * 0.52,  // 6: upper front crystal facet
    s * (xTip + 0.010), lerp(yShoulder, yApex, 0.45), -halfThick * 0.52, // 7: upper back crystal facet
  ];

  const indices = [
    // Front facets
    4, 0, 1,
    4, 1, 6,
    4, 6, 3,
    4, 3, 0,
    6, 1, 2,
    6, 2, 3,
    // Back facets
    5, 1, 0,
    5, 7, 1,
    5, 3, 7,
    5, 0, 3,
    7, 2, 1,
    7, 3, 2,
  ];

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  indexed.setIndex(indices);
  const geo = indexed.toNonIndexed();
  indexed.dispose();
  geo.computeVertexNormals();
  if (shade) {
    return bakeInfusionSculptedGeo(geo, shade.baseHex, shade.rimHex, {
      aoStrength: 0.16,
      rimPower: 1.65,
      rimStrength: 0.62,
      metallicSpec: shade.metallicSpec ?? 0.74,
    });
  }
  return geo;
}

/**
 * Builds a tapered faceted molten tooth / frost barb rooted at y = 0 pointing upward to y = length.
 */
function efBuildRootedBarbGeo(
  length: number,
  halfW: number,
  halfD: number,
  leanX: number,
  leanZ: number,
  shade?: { baseHex: number; rimHex: number; metallicSpec?: number },
): THREE.BufferGeometry {
  const geo = buildRuneSliverGeo(length, halfW, halfD, leanX * 0.45, shade);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const halfLen = length * 0.5;
  for (let i = 0; i < pos.count; i++) {
    const yNew = pos.getY(i) + halfLen;
    const u = clamp(yNew / Math.max(0.001, length), 0, 1);
    pos.setXYZ(
      i,
      pos.getX(i) + leanX * u * u,
      yNew,
      pos.getZ(i) + leanZ * u * u,
    );
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  if (shade) {
    return bakeInfusionSculptedGeo(geo, shade.baseHex, shade.rimHex, {
      aoStrength: 0.18,
      metallicSpec: shade.metallicSpec ?? 0.62,
    });
  }
  return geo;
}

// ----------------------------------------------------------------------------
// 1. EMBER EDGE — Scorched Volcanic Guard Collar, 5 Curled Flame Tongues,
//                 & 6 Rising Charred-Gold Ember Motes
// ----------------------------------------------------------------------------

function buildEmberEdgeSlot(ctx: WeaponInfusionBuildCtx): void {
  const { bladeRig, shadedMat, primaryMat, secondaryMat, darkCoreMat, trackGeo, parts, partLists } = ctx;
  shadedMat.opacity = 0.96;

  // --- A. Scorched Volcanic Guard Collar (y = 0.00..0.095, hugging blade ricasso) ---
  const collarGroup = new THREE.Group();
  collarGroup.name = 'ef_ember_collar';

  const outerCollarGeo = trackGeo(efBuildHollowGuardCollarGeo({
    yBot: 0.002,
    yMid: 0.036,
    yTop: 0.078,
    outerRxBot: 0.078,
    outerRzBot: 0.036,
    outerRxMid: 0.086,
    outerRzMid: 0.041,
    outerRxTop: 0.072,
    outerRzTop: 0.034,
    innerRx: 0.054,
    innerRz: 0.022,
    sides: 12,
    sideFlare: 0.14,
    crestLift: 0.017,
    fluteDepth: 0.075,
    shade: { baseHex: 0x241614, rimHex: 0xe6681e, metallicSpec: 0.66 },
  }));
  const outerCollar = new THREE.Mesh(outerCollarGeo, shadedMat);
  outerCollar.name = 'ef_ember_collar_shell';
  collarGroup.add(outerCollar);

  // Charred volcanic under-collar recess for dark-core silhouette framing
  const innerSlagGeo = trackGeo(efBuildHollowGuardCollarGeo({
    yBot: 0.000,
    yMid: 0.022,
    yTop: 0.044,
    outerRxBot: 0.072,
    outerRzBot: 0.033,
    outerRxMid: 0.074,
    outerRzMid: 0.035,
    outerRxTop: 0.066,
    outerRzTop: 0.030,
    innerRx: 0.055,
    innerRz: 0.022,
    sides: 8,
    sideFlare: 0.08,
    crestLift: 0.006,
    fluteDepth: 0.0,
  }));
  const innerSlag = new THREE.Mesh(innerSlagGeo, darkCoreMat);
  innerSlag.name = 'ef_ember_collar_core';
  collarGroup.add(innerSlag);

  // 4 glowing molten fissure teeth rising along edges & spine faces of the ricasso
  const fissureGroup = new THREE.Group();
  fissureGroup.name = 'ef_ember_fissures';
  const sideToothGeo = trackGeo(efBuildRootedBarbGeo(0.084, 0.015, 0.010, 0.016, 0));
  const sideToothInnerGeo = trackGeo(efBuildRootedBarbGeo(0.062, 0.009, 0.007, 0.011, 0));
  const spineToothGeo = trackGeo(efBuildRootedBarbGeo(0.076, 0.013, 0.009, 0, 0.014));

  for (let side = -1; side <= 1; side += 2) {
    const tooth = new THREE.Mesh(sideToothGeo, primaryMat);
    tooth.position.set(side * 0.074, 0.008, 0);
    tooth.scale.x = side;
    fissureGroup.add(tooth);

    const toothCore = new THREE.Mesh(sideToothInnerGeo, secondaryMat);
    toothCore.position.set(side * 0.078, 0.012, 0);
    toothCore.scale.x = side;
    fissureGroup.add(toothCore);

    const spineTooth = new THREE.Mesh(spineToothGeo, primaryMat);
    spineTooth.position.set(0, 0.012, side * 0.035);
    spineTooth.scale.z = side;
    fissureGroup.add(spineTooth);
  }
  collarGroup.add(fissureGroup);
  bladeRig.add(collarGroup);
  parts.efCollar = collarGroup;
  parts.efFissures = fissureGroup;

  // --- B. 5 Sculpted Curled Molten-Crimson & Amber Flame Tongues ---
  const flamePivots: THREE.Object3D[] = [];
  const flameCores: THREE.Object3D[] = [];

  for (let i = 0; i < EF_FLAME_SPECS.length; i++) {
    const f = EF_FLAME_SPECS[i];
    const pivot = new THREE.Group();
    pivot.name = `ef_flame_tongue_${i}`;
    pivot.position.set(f.x, f.yBase, f.z);
    pivot.rotation.y = f.baseRotY;

    // 1) Charred-obsidian soot root spine (gives crisp dark-fantasy contrast at flame base)
    const rootSpineGeo = trackGeo(buildCurledFlameTongueGeo(
      f.length * 0.54,
      f.halfW * 0.72,
      f.halfD * 0.76,
      f.curlX * 0.65,
      f.curlZ * 0.65,
      8,
    ));
    const rootSpine = new THREE.Mesh(rootSpineGeo, darkCoreMat);
    rootSpine.position.set(-Math.sign(f.x) * 0.004, 0, -Math.sign(f.z) * 0.003);
    pivot.add(rootSpine);

    // 2) Sculpted scorched-ember metallic ember-flange scale tucked at tongue root
    const scaleFlangeGeo = trackGeo(buildCurledFlameTongueGeo(
      f.length * 0.34,
      f.halfW * 0.88,
      f.halfD * 0.62,
      f.curlX * 0.35,
      f.curlZ * 0.35,
      6,
      { baseHex: 0x351711, rimHex: 0xf07822, metallicSpec: 0.62 },
    ));
    const scaleFlange = new THREE.Mesh(scaleFlangeGeo, shadedMat);
    scaleFlange.position.set(Math.sign(f.x) * 0.002, 0.002, 0);
    pivot.add(scaleFlange);

    // 3) Blazing curled molten-crimson outer flame lick
    const outerFlameGeo = trackGeo(buildCurledFlameTongueGeo(
      f.length,
      f.halfW,
      f.halfD,
      f.curlX,
      f.curlZ,
      11,
    ));
    const outerFlame = new THREE.Mesh(outerFlameGeo, primaryMat);
    pivot.add(outerFlame);

    // 4) Razor golden-amber inner flame core ribbon
    const innerCoreGeo = trackGeo(buildCurledFlameTongueGeo(
      f.length * 0.78,
      f.halfW * 0.56,
      f.halfD * 0.62,
      f.curlX * 0.90,
      f.curlZ * 0.88,
      10,
    ));
    const innerCore = new THREE.Mesh(innerCoreGeo, secondaryMat);
    innerCore.position.set(Math.sign(f.x) * 0.005, 0.014, Math.sign(f.z) * 0.004);
    pivot.add(innerCore);

    bladeRig.add(pivot);
    flamePivots.push(pivot);
    flameCores.push(innerCore);
  }
  partLists.efFlames = flamePivots;
  partLists.efFlameCores = flameCores;

  // --- C. 6 Rising Charred-Gold & Crimson Ember Motes ---
  const motePivots: THREE.Object3D[] = [];
  for (let i = 0; i < EF_MOTE_SPECS.length; i++) {
    const m = EF_MOTE_SPECS[i];
    const moteGroup = new THREE.Group();
    moteGroup.name = `ef_ember_mote_${i}`;

    const outerShardGeo = trackGeo(buildRuneSliverGeo(m.length, m.halfW, m.halfD, m.skewX));
    const outerShard = new THREE.Mesh(outerShardGeo, m.goldPrimary ? secondaryMat : primaryMat);
    moteGroup.add(outerShard);

    const innerShardGeo = trackGeo(buildRuneSliverGeo(
      m.length * 0.68,
      m.halfW * 0.66,
      m.halfD * 0.82,
      -m.skewX * 0.6,
    ));
    const innerShard = new THREE.Mesh(innerShardGeo, m.goldPrimary ? primaryMat : secondaryMat);
    innerShard.rotation.y = Math.PI * 0.25;
    moteGroup.add(innerShard);

    bladeRig.add(moteGroup);
    motePivots.push(moteGroup);
  }
  partLists.efMotes = motePivots;
}

function animateEmberEdge(slot: WeaponInfusionSlot, t: number): void {
  const intensity = clamp(slot.intensity, 0.05, 1.0);
  const swing = clamp(slot.swingSpeed, 0, 1.0);
  const phase0 = slot.phaseOffset;

  // Brisk molten fire flicker (intensifies with kinetic swingSpeed, clamped <= 1.80 HDR)
  const firePulse = 0.5 + 0.5 * Math.sin(t * (7.4 + swing * 4.2) + phase0);
  const crackle = 0.5 + 0.5 * Math.sin(t * 15.8 + phase0 * 2.1);
  const intensityGain = 0.42 + 0.58 * intensity;
  const primaryBoost = (0.82 + 0.14 * firePulse + 0.16 * swing) * intensityGain;
  const secondaryBoost = (0.84 + 0.16 * crackle + 0.18 * swing) * intensityGain;

  setInfusionHDR(
    slot.primaryMat.color,
    slot.primaryRgb[0] * primaryBoost,
    slot.primaryRgb[1] * primaryBoost,
    slot.primaryRgb[2] * primaryBoost,
    WEAPON_INFUSION_MAX_HDR,
  );
  setInfusionHDR(
    slot.secondaryMat.color,
    slot.secondaryRgb[0] * secondaryBoost,
    slot.secondaryRgb[1] * secondaryBoost,
    slot.secondaryRgb[2] * secondaryBoost,
    WEAPON_INFUSION_MAX_HDR,
  );

  slot.primaryMat.opacity = clamp(0.42 + 0.50 * intensity + 0.04 * swing, 0.25, 0.96);
  slot.secondaryMat.opacity = clamp(0.40 + 0.48 * intensity + 0.06 * crackle * swing, 0.25, 0.95);
  slot.shadedMat.opacity = clamp(0.76 + 0.20 * intensity, 0.60, 0.96);
  slot.darkCoreMat.opacity = clamp(0.74 + 0.21 * intensity, 0.55, 0.95);

  // Subtle thermal throb on molten guard fissures
  const fissures = slot.parts.efFissures;
  if (fissures) {
    const fScaleY = 0.94 + 0.10 * firePulse + 0.12 * swing;
    fissures.scale.set(1.0 + 0.04 * swing, fScaleY, 1.0 + 0.04 * swing);
  }

  // Traveling upward fire wave along the 5 curled flame tongues
  const flames = slot.partLists.efFlames;
  const flameCores = slot.partLists.efFlameCores;
  if (flames) {
    const waveSpeed = 7.6 + swing * 5.0;
    for (let i = 0; i < flames.length && i < EF_FLAME_SPECS.length; i++) {
      const f = EF_FLAME_SPECS[i];
      const pivot = flames[i];
      const waveA = Math.sin(t * waveSpeed - i * 1.12 + f.phase + phase0);
      const waveB = Math.sin(t * (waveSpeed * 1.63) - i * 1.85 + f.phase * 1.7 + phase0);
      const waveC = Math.cos(t * (waveSpeed * 0.82) + i * 0.95 + phase0);

      const isTipCrown = i === EF_FLAME_SPECS.length - 1;
      // Keep upper tongues & apex crown cleanly wrapping the 1.20m tip (maxY in [1.25..1.34])
      const minStretch = isTipCrown ? 0.82 : 0.58;
      const maxStretch = isTipCrown ? 1.12 : (i === 4 ? 1.10 : 1.16);
      const lenScale = clamp(
        (isTipCrown
          ? (0.95 + 0.09 * waveA + 0.04 * waveB + 0.08 * swing) * (0.78 + 0.22 * intensity)
          : (0.90 + 0.12 * waveA + 0.05 * waveB + 0.10 * swing) * (0.72 + 0.28 * intensity)),
        minStretch,
        maxStretch,
      );
      const widScale = (0.88 + 0.12 * waveC + 0.10 * swing) * (0.76 + 0.24 * intensity);
      const depScale = (0.90 + 0.10 * waveB + 0.08 * swing) * (0.78 + 0.22 * intensity);

      pivot.scale.set(widScale, lenScale, depScale);
      const hasEdgeSide = Math.abs(f.x) > 0.005;
      const edgeSign = f.x >= 0 ? 1 : -1;
      // Anchor flame roots tightly to the tapered steel blade edge with minimal outward drift
      const swayZ = hasEdgeSide
        ? (waveA * 0.68 + waveB * 0.32) * f.swayAmp * (1 + 0.38 * swing) - edgeSign * (0.022 + 0.032 * swing)
        : (waveA * 0.65 + waveB * 0.35) * f.swayAmp * (1 + 0.35 * swing);
      const swayX = (waveC * 0.65 + waveB * 0.35) * (f.swayAmp * 0.72) * (1 + 0.35 * swing);
      pivot.rotation.set(swayX, f.baseRotY + waveC * 0.11, swayZ);
      pivot.position.set(
        f.x + (hasEdgeSide
          ? edgeSign * (0.0018 * (0.5 + 0.5 * waveA) + 0.0022 * swing)
          : 0.0015 * waveA),
        f.yBase + (isTipCrown ? 0.003 : 0.005) * waveB,
        f.z + (Math.abs(f.z) > 0.002 ? Math.sign(f.z) * (0.0016 * (0.5 + 0.5 * waveC)) : 0),
      );

      if (flameCores && i < flameCores.length) {
        const core = flameCores[i];
        const coreFlicker = 0.88 + 0.16 * (0.5 + 0.5 * waveB) + 0.08 * swing;
        core.scale.set(0.94 + 0.10 * waveA, clamp(coreFlicker, 0.72, 1.08), 0.94 + 0.10 * waveC);
      }
    }
  }

  // 6 spiraling rising charred-gold ember motes (zero-allocation modulo recycle)
  const motes = slot.partLists.efMotes;
  if (motes) {
    const speedMult = 1.0 + swing * 0.95;
    for (let i = 0; i < motes.length && i < EF_MOTE_SPECS.length; i++) {
      const m = EF_MOTE_SPECS[i];
      const mote = motes[i];
      const raw = t * m.speed * speedMult + m.phase + phase0 * 0.15;
      const u = raw - Math.floor(raw);

      const y = lerp(0.06, 1.24, u);
      const swirlAngle = m.baseAngle + u * TAU * 1.45 + t * (1.35 + swing * 1.6);
      const flutter = Math.sin(u * TAU * 2.0 + i * 1.7 + t * 3.0);
      const rX = lerp(m.rXBase, m.rXTip, u) + 0.008 * flutter;
      const rZ = lerp(m.rZBase, m.rZTip, u) + 0.006 * Math.cos(u * TAU * 1.5 + i);

      mote.position.set(
        Math.cos(swirlAngle) * rX,
        y,
        Math.sin(swirlAngle) * rZ,
      );

      const env = smoothstep(0.0, 0.14, u) * (1 - smoothstep(0.78, 1.0, u));
      const moteScale = 1.35 * (0.35 + 0.75 * env) * (0.70 + 0.30 * intensity) * (1.0 + 0.16 * swing);
      mote.scale.setScalar(moteScale);
      mote.rotation.set(
        t * m.spinRate * 0.7 + i * 1.1,
        t * m.spinRate + m.baseAngle,
        t * m.spinRate * 0.55 - i * 0.7,
      );
    }
  }
}

// ----------------------------------------------------------------------------
// 2. FROST RIME — Frozen Guard Crown, Tip Spear Sheath, Jagged Dual-Edge
//                 Glacial-Ice Rime Ridges, & 4 Orbiting Hexagonal Crystals
// ----------------------------------------------------------------------------

function buildFrostRimeSlot(ctx: WeaponInfusionBuildCtx): void {
  const { bladeRig, shadedMat, primaryMat, secondaryMat, darkCoreMat, trackGeo, parts, partLists } = ctx;
  shadedMat.opacity = 0.90;

  // --- A. Frozen Rime Guard-Crown Collar (y = 0.00..0.10) ---
  const crownGroup = new THREE.Group();
  crownGroup.name = 'ef_frost_crown';

  const crownShellGeo = trackGeo(efBuildHollowGuardCollarGeo({
    yBot: 0.002,
    yMid: 0.042,
    yTop: 0.084,
    outerRxBot: 0.080,
    outerRzBot: 0.036,
    outerRxMid: 0.090,
    outerRzMid: 0.042,
    outerRxTop: 0.074,
    outerRzTop: 0.034,
    innerRx: 0.054,
    innerRz: 0.022,
    sides: 12,
    sideFlare: 0.16,
    crestLift: 0.016,
    fluteDepth: 0.095,
    shade: { baseHex: 0x24568a, rimHex: 0xe4f8ff, metallicSpec: 0.76 },
  }));
  const crownShell = new THREE.Mesh(crownShellGeo, shadedMat);
  crownShell.name = 'ef_frost_crown_shell';
  crownGroup.add(crownShell);

  // Dark cryo-ice inner bevel lining
  const crownCoreGeo = trackGeo(efBuildHollowGuardCollarGeo({
    yBot: 0.000,
    yMid: 0.026,
    yTop: 0.052,
    outerRxBot: 0.073,
    outerRzBot: 0.033,
    outerRxMid: 0.076,
    outerRzMid: 0.035,
    outerRxTop: 0.068,
    outerRzTop: 0.031,
    innerRx: 0.055,
    innerRz: 0.022,
    sides: 8,
    sideFlare: 0.08,
    crestLift: 0.008,
    fluteDepth: 0.0,
  }));
  const crownCore = new THREE.Mesh(crownCoreGeo, darkCoreMat);
  crownCore.name = 'ef_frost_crown_core';
  crownGroup.add(crownCore);

  // 4 sculpted frost crown talons fanning upward & outward from collar corners
  const crownBarbGeo = trackGeo(efBuildRootedBarbGeo(
    0.092,
    0.016,
    0.011,
    0.028,
    0.014,
    { baseHex: 0x3b86c4, rimHex: 0xf2fcff, metallicSpec: 0.78 },
  ));
  const crownBarbRimGeo = trackGeo(efBuildRootedBarbGeo(0.080, 0.008, 0.006, 0.026, 0.012));

  for (let sx = -1; sx <= 1; sx += 2) {
    for (let sz = -1; sz <= 1; sz += 2) {
      const barb = new THREE.Mesh(crownBarbGeo, shadedMat);
      barb.position.set(sx * 0.070, 0.014, sz * 0.025);
      barb.scale.set(sx, 1, sz);
      crownGroup.add(barb);

      const barbRim = new THREE.Mesh(crownBarbRimGeo, primaryMat);
      barbRim.position.set(sx * 0.074, 0.018, sz * 0.027);
      barbRim.scale.set(sx, 1, sz);
      crownGroup.add(barbRim);
    }
  }
  bladeRig.add(crownGroup);
  parts.efFrostCrown = crownGroup;

  // --- B. Jagged Glacial-Ice Rime Ridge Spikes Sheathing BOTH Blade Edges (+X & -X) ---
  const ridgeGroup = new THREE.Group();
  ridgeGroup.name = 'ef_frost_ridges';
  const sideRidges: THREE.Object3D[] = [];

  for (let sIdx = 0; sIdx < 2; sIdx++) {
    const sideSign: 1 | -1 = sIdx === 0 ? 1 : -1;
    const asymSeed = sideSign > 0 ? 0.45 : 2.35;
    const edgeGroup = new THREE.Group();
    edgeGroup.name = sideSign > 0 ? 'ef_frost_ridge_posX' : 'ef_frost_ridge_negX';

    // 1) Outer sculpted translucent glacial-ice beveled shards (8 jagged spikes hugging the tapered blade edge)
    const iceBodyGeo = trackGeo(buildBladeEdgeRidgeGeo(
      0.04,
      1.18,
      0.054,
      sideSign,
      8,
      0.072,
      0.021,
      {
        tipSweepY: 0.050,
        taperAtTip: 0.54,
        taperPower: 1.35,
        asymmetrySeed: asymSeed,
        shade: { baseHex: 0x2d6ea8, rimHex: 0xeafaff, metallicSpec: 0.72 },
      },
    ));
    const iceBody = new THREE.Mesh(iceBodyGeo, shadedMat);
    edgeGroup.add(iceBody);

    // 2) Recessed dark-ice core bevels for crisp refractive cryo depth
    const darkBevelGeo = trackGeo(buildBladeEdgeRidgeGeo(
      0.05,
      1.16,
      0.050,
      sideSign,
      8,
      0.042,
      0.014,
      {
        tipSweepY: 0.038,
        taperAtTip: 0.54,
        taperPower: 1.35,
        asymmetrySeed: asymSeed,
      },
    ));
    const darkBevel = new THREE.Mesh(darkBevelGeo, darkCoreMat);
    edgeGroup.add(darkBevel);

    // 3) Razor pale-sapphire HDR frost edge fin gleaming along the jagged crystal tips
    const sapphireFinGeo = trackGeo(buildBladeEdgeRidgeGeo(
      0.04,
      1.18,
      0.057,
      sideSign,
      8,
      0.082,
      0.008,
      {
        tipSweepY: 0.056,
        taperAtTip: 0.54,
        taperPower: 1.35,
        asymmetrySeed: asymSeed,
      },
    ));
    const sapphireFin = new THREE.Mesh(sapphireFinGeo, primaryMat);
    edgeGroup.add(sapphireFin);

    // 4) Crisp ice-white HDR specular frost edge crest
    const whiteGlintGeo = trackGeo(buildBladeEdgeRidgeGeo(
      0.09,
      1.15,
      0.060,
      sideSign,
      8,
      0.060,
      0.005,
      {
        tipSweepY: 0.062,
        taperAtTip: 0.54,
        taperPower: 1.35,
        asymmetrySeed: asymSeed,
      },
    ));
    const whiteGlint = new THREE.Mesh(whiteGlintGeo, secondaryMat);
    edgeGroup.add(whiteGlint);

    ridgeGroup.add(edgeGroup);
    sideRidges.push(edgeGroup);
  }

  // Slender front/back rime frost fuller veins strictly outside |z| >= 0.022
  const spineVeinGeo = trackGeo(buildRuneSliverGeo(0.76, 0.011, 0.0045, 0));
  for (let sz = -1; sz <= 1; sz += 2) {
    const vein = new THREE.Mesh(spineVeinGeo, primaryMat);
    vein.position.set(0, 0.56, sz * 0.0275);
    ridgeGroup.add(vein);
  }

  bladeRig.add(ridgeGroup);
  parts.efFrostRidges = ridgeGroup;
  partLists.efFrostSideRidges = sideRidges;

  // --- C. Razor Translucent Ice-Crystal Blade Tip Spear Sheath (y = 1.04..1.28) ---
  const tipGroup = new THREE.Group();
  tipGroup.name = 'ef_frost_tip_spear';

  for (let sIdx = 0; sIdx < 2; sIdx++) {
    const sideSign: 1 | -1 = sIdx === 0 ? 1 : -1;

    const cheekGeo = trackGeo(efBuildTipSpearCheekGeo(
      sideSign,
      1.04,
      1.11,
      1.278,
      0.036,
      0.058,
      0.000,
      0.021,
      { baseHex: 0x357ec0, rimHex: 0xf0fcff, metallicSpec: 0.74 },
    ));
    const cheek = new THREE.Mesh(cheekGeo, shadedMat);
    tipGroup.add(cheek);

    const cheekDarkGeo = trackGeo(efBuildTipSpearCheekGeo(
      sideSign,
      1.05,
      1.11,
      1.235,
      0.033,
      0.046,
      0.002,
      0.013,
    ));
    const cheekDark = new THREE.Mesh(cheekDarkGeo, darkCoreMat);
    tipGroup.add(cheekDark);

    const cheekRimGeo = trackGeo(efBuildTipSpearCheekGeo(
      sideSign,
      1.05,
      1.115,
      1.286,
      0.038,
      0.064,
      0.000,
      0.007,
    ));
    const cheekRim = new THREE.Mesh(cheekRimGeo, primaryMat);
    tipGroup.add(cheekRim);
  }

  // Razor ice-white crystalline spear needle crest at apex (y = 1.12..1.29)
  const apexNeedleGeo = trackGeo(efBuildRootedBarbGeo(0.17, 0.016, 0.011, 0, 0));
  const apexNeedle = new THREE.Mesh(apexNeedleGeo, secondaryMat);
  apexNeedle.position.set(0, 1.118, 0);
  tipGroup.add(apexNeedle);

  bladeRig.add(tipGroup);
  parts.efFrostTip = tipGroup;

  // --- D. 4 Drifting Beveled Hexagonal Frost Crystals Orbiting the Upper Blade ---
  const crystalPivots: THREE.Object3D[] = [];
  const crystalInnerStars: THREE.Object3D[] = [];

  for (let i = 0; i < EF_FROST_CRYSTAL_SPECS.length; i++) {
    const c = EF_FROST_CRYSTAL_SPECS[i];
    const crystalGroup = new THREE.Group();
    crystalGroup.name = `ef_frost_crystal_${i}`;

    // 1) Sculpted pale-ice beveled 6-point hexagonal crystal body
    const outerStarGeo = trackGeo(buildHexFrostCrystalGeo(
      c.radius,
      c.halfThick,
      { baseHex: 0x4e9cd8, rimHex: 0xf2fdff, metallicSpec: 0.80 },
    ));
    const outerStar = new THREE.Mesh(outerStarGeo, shadedMat);
    crystalGroup.add(outerStar);

    // 2) Interlocking glowing ice-white HDR inner frost rosette (rotated 30 deg)
    const innerStarGeo = trackGeo(buildHexFrostCrystalGeo(c.radius * 0.74, c.halfThick * 1.18));
    const innerStar = new THREE.Mesh(innerStarGeo, secondaryMat);
    innerStar.rotation.z = Math.PI / 6;
    crystalGroup.add(innerStar);

    // 3) Sapphire crystalline core jewel
    const coreStarGeo = trackGeo(buildHexFrostCrystalGeo(c.radius * 0.44, c.halfThick * 1.42));
    const coreStar = new THREE.Mesh(coreStarGeo, primaryMat);
    crystalGroup.add(coreStar);

    bladeRig.add(crystalGroup);
    crystalPivots.push(crystalGroup);
    crystalInnerStars.push(innerStar);
  }
  partLists.efFrostCrystals = crystalPivots;
  partLists.efFrostCrystalInners = crystalInnerStars;
}

function animateFrostRime(slot: WeaponInfusionSlot, t: number): void {
  const intensity = clamp(slot.intensity, 0.05, 1.0);
  const swing = clamp(slot.swingSpeed, 0, 1.0);
  const phase0 = slot.phaseOffset;

  // Crisp glacial crystalline shimmer (strictly clamped <= 1.80 HDR)
  const frostShimmer = 0.5 + 0.5 * Math.sin(t * (3.6 + swing * 3.8) + phase0);
  const glint = 0.5 + 0.5 * Math.sin(t * (9.2 + swing * 5.0) + phase0 * 1.9);
  const intensityGain = 0.44 + 0.56 * intensity;
  const primaryBoost = (0.80 + 0.14 * frostShimmer + 0.18 * swing) * intensityGain;
  const secondaryBoost = (0.82 + 0.15 * glint + 0.18 * swing) * intensityGain;

  setInfusionHDR(
    slot.primaryMat.color,
    slot.primaryRgb[0] * primaryBoost,
    slot.primaryRgb[1] * primaryBoost,
    slot.primaryRgb[2] * primaryBoost,
    WEAPON_INFUSION_MAX_HDR,
  );
  setInfusionHDR(
    slot.secondaryMat.color,
    slot.secondaryRgb[0] * secondaryBoost,
    slot.secondaryRgb[1] * secondaryBoost,
    slot.secondaryRgb[2] * secondaryBoost,
    WEAPON_INFUSION_MAX_HDR,
  );

  // Translucent glacial ice body at 0.90 opacity at full intensity
  slot.shadedMat.opacity = clamp(0.64 + 0.26 * intensity, 0.52, 0.90);
  slot.primaryMat.opacity = clamp(0.42 + 0.48 * intensity + 0.05 * swing, 0.28, 0.95);
  slot.secondaryMat.opacity = clamp(0.40 + 0.46 * intensity + 0.06 * glint * swing, 0.25, 0.94);
  slot.darkCoreMat.opacity = clamp(0.72 + 0.22 * intensity, 0.54, 0.94);

  // Subtle crystalline breath on the dual-edge rime ridges (roots stay pinned to the tapered blade edge)
  const sideRidges = slot.partLists.efFrostSideRidges;
  if (sideRidges) {
    for (let i = 0; i < sideRidges.length; i++) {
      const sideSign = i === 0 ? 1 : -1;
      const wave = Math.sin(t * (4.2 + swing * 3.6) + i * Math.PI + phase0);
      const flareX = (0.98 + 0.022 * wave + 0.034 * swing) * (0.90 + 0.10 * intensity);
      const flareZ = 0.96 + 0.035 * wave + 0.045 * swing;
      sideRidges[i].scale.set(flareX, 1.0, flareZ);
      sideRidges[i].position.x = -sideSign * (flareX - 1.0) * 0.044;
    }
  }

  // Subtle crystalline gleam on the tip spear sheath (keep yScale === 1 so maxY stays <= 1.29)
  const tip = slot.parts.efFrostTip;
  if (tip) {
    const tipFlare = (0.98 + 0.025 * glint + 0.04 * swing) * (0.90 + 0.10 * intensity);
    tip.scale.set(tipFlare, 1.0, tipFlare);
  }

  // 4 orbiting beveled hexagonal frost crystals around the upper blade (y = 0.58..1.18)
  const crystals = slot.partLists.efFrostCrystals;
  const crystalInners = slot.partLists.efFrostCrystalInners;
  if (crystals) {
    const orbitMult = 1.0 + swing * 1.45;
    const spinMult = 1.0 + swing * 1.85;
    for (let i = 0; i < crystals.length && i < EF_FROST_CRYSTAL_SPECS.length; i++) {
      const c = EF_FROST_CRYSTAL_SPECS[i];
      const crystal = crystals[i];
      const angle = c.baseAngle + t * c.orbitSpeed * orbitMult + phase0 * 0.5;
      const radialPulse = 1.0 + 0.06 * Math.sin(t * 2.8 + c.phase + phase0) + 0.06 * swing;
      const r = c.orbitR * radialPulse;
      const y = clamp(
        c.yCenter + Math.sin(t * (2.2 + swing * 1.8) + c.phase + phase0) * c.bobAmp,
        0.58,
        1.18,
      );

      crystal.position.set(
        Math.cos(angle) * r,
        y,
        Math.sin(angle) * r * 0.86,
      );

      const scalePulse = (0.84 + 0.16 * intensity) * (0.94 + 0.09 * Math.sin(t * 5.2 + c.phase) + 0.12 * swing);
      crystal.scale.setScalar(scalePulse);
      crystal.rotation.set(
        c.tiltX + Math.sin(t * 2.4 + c.phase) * 0.18,
        angle + Math.PI * 0.5 + t * c.spinSpeed * 0.35 * spinMult,
        c.tiltZ + t * c.spinSpeed * spinMult,
      );

      if (crystalInners && i < crystalInners.length) {
        crystalInners[i].rotation.z = Math.PI / 6 - t * c.spinSpeed * 0.45 * spinMult;
      }
    }
  }
}

// B21 Sculpted Weapon Infusions: `storm_arc` & `void_eclipse` (Section 3 fragment)

interface SvStormNodeDef {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly scale: number;
  readonly outDirX: number;
  readonly tiltZ: number;
  readonly phase: number;
  readonly grounded: boolean;
}

interface SvVoidSliverDef {
  readonly baseY: number;
  readonly rX: number;
  readonly rZ: number;
  readonly dir: 1 | -1;
  readonly angle0: number;
  readonly orbitSpeed: number;
  readonly bobAmp: number;
  readonly bobFreq: number;
  readonly len: number;
  readonly tiltX: number;
  readonly isGold: boolean;
  readonly phase: number;
}

const SV_STORM_NODES: readonly SvStormNodeDef[] = [
  { x: -0.106, y: 0.062, z: 0.0, scale: 1.04, outDirX: -1, tiltZ: 0.42, phase: 0.15, grounded: true },
  { x: 0.106, y: 0.062, z: 0.0, scale: 1.04, outDirX: 1, tiltZ: -0.42, phase: 1.72, grounded: true },
  { x: 0.075, y: 1.04, z: 0.012, scale: 0.86, outDirX: 1, tiltZ: -0.28, phase: 3.38, grounded: false },
  { x: -0.055, y: 1.21, z: -0.01, scale: 0.78, outDirX: -1, tiltZ: 0.24, phase: 4.95, grounded: false },
];

const SV_STORM_SPIKE_DIRS: readonly (readonly [number, number, number, number])[] = [
  // [rotZ, rotX, length, phaseOffset]
  [0.52, 0.24, 0.068, 0.0],
  [-0.36, -0.34, 0.058, 2.09],
  [0.14, 0.56, 0.052, 4.19],
];

const SV_VOID_SLIVERS: readonly SvVoidSliverDef[] = [
  { baseY: 0.20, rX: 0.224, rZ: 0.168, dir: 1, angle0: 0.20, orbitSpeed: 1.85, bobAmp: 0.022, bobFreq: 2.35, len: 0.146, tiltX: 0.20, isGold: false, phase: 0.10 },
  { baseY: 0.42, rX: 0.226, rZ: 0.170, dir: -1, angle0: 1.52, orbitSpeed: 2.15, bobAmp: 0.024, bobFreq: 2.65, len: 0.136, tiltX: -0.18, isGold: true, phase: 1.38 },
  { baseY: 0.65, rX: 0.222, rZ: 0.164, dir: 1, angle0: 2.86, orbitSpeed: 2.40, bobAmp: 0.024, bobFreq: 2.90, len: 0.130, tiltX: 0.22, isGold: false, phase: 2.66 },
  { baseY: 0.88, rX: 0.206, rZ: 0.152, dir: -1, angle0: 4.18, orbitSpeed: 2.70, bobAmp: 0.022, bobFreq: 3.15, len: 0.122, tiltX: -0.20, isGold: true, phase: 3.94 },
  { baseY: 1.08, rX: 0.192, rZ: 0.142, dir: 1, angle0: 5.42, orbitSpeed: 3.05, bobAmp: 0.018, bobFreq: 3.45, len: 0.112, tiltX: 0.16, isGold: false, phase: 5.22 },
];

/** Builds a faceted 6-sided octahedral emitter housing with sharp upper/lower apices. */
function svBuildFacetedOctaNodeGeo(
  rx: number,
  ry: number,
  rz: number,
  shade?: { baseHex: number; rimHex: number; metallicSpec?: number },
): THREE.BufferGeometry {
  const sides = 6;
  const pos: number[] = [
    0, ry * 1.12, 0,  // 0: upper apex
    0, -ry * 0.92, 0, // 1: lower apex
  ];
  const idx: number[] = [];

  for (let i = 0; i < sides; i++) {
    const a = (i / sides) * TAU;
    const rib = i % 2 === 0 ? 1.08 : 0.86;
    const eqY = i % 2 === 0 ? ry * 0.10 : -ry * 0.06;
    pos.push(Math.cos(a) * rx * rib, eqY, Math.sin(a) * rz * rib);
  }
  for (let i = 0; i < sides; i++) {
    const a = 2 + i;
    const b = 2 + ((i + 1) % sides);
    idx.push(0, a, b);
    idx.push(1, b, a);
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  indexed.setIndex(idx);
  const geo = indexed.toNonIndexed();
  indexed.dispose();
  geo.computeVertexNormals();
  if (shade) {
    return bakeInfusionSculptedGeo(geo, shade.baseHex, shade.rimHex, {
      aoStrength: 0.22,
      metallicSpec: shade.metallicSpec ?? 0.72,
    });
  }
  return geo;
}

/** Builds a jagged diamond-section micro-arc lightning spike extending from origin along +Y. */
function svBuildJaggedMicroArcGeo(
  length: number,
  halfThick: number,
  jagAmp: number,
  seed: number,
): THREE.BufferGeometry {
  const segs = 4;
  const pos: number[] = [];
  const idx: number[] = [];

  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const y = u * length;
    const kinkEnv = Math.sin(u * Math.PI);
    const sign = i % 2 === 0 ? 1 : -1;
    const cx = i === 0 || i === segs ? 0 : sign * jagAmp * kinkEnv * Math.cos(seed + i * 1.3);
    const cz = i === 0 || i === segs ? 0 : -sign * jagAmp * 0.72 * kinkEnv * Math.sin(seed + i * 1.7);
    const ht = Math.max(0.0014, halfThick * Math.pow(1 - u, 0.85));

    pos.push(
      cx + ht, y, cz,
      cx, y, cz + ht,
      cx - ht, y, cz,
      cx, y, cz - ht,
    );
  }

  for (let i = 0; i < segs; i++) {
    const a = i * 4;
    const b = (i + 1) * 4;
    for (let p = 0; p < 4; p++) {
      const pn = (p + 1) % 4;
      idx.push(a + p, a + pn, b + p, a + pn, b + pn, b + p);
    }
  }
  idx.push(0, 2, 1, 0, 3, 2);
  const e = segs * 4;
  idx.push(e, e + 1, e + 2, e, e + 2, e + 3);

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  indexed.setIndex(idx);
  const geo = indexed.toNonIndexed();
  indexed.dispose();
  geo.computeVertexNormals();
  return geo;
}

/** Builds a barbed diamond-section spatial-tear tip fang spanning [yStart..yEnd] along +Y. */
function svBuildTipFangGeo(
  yStart: number,
  yEnd: number,
  halfW: number,
  halfD: number,
  skewX: number,
): THREE.BufferGeometry {
  const span = yEnd - yStart;
  const rings: readonly (readonly [number, number, number, number])[] = [
    [yStart, halfW * 0.72, halfD * 0.75, 0],
    [yStart + span * 0.24, halfW * 1.08, halfD * 1.0, skewX * 0.25],
    [yStart + span * 0.56, halfW * 0.62, halfD * 0.72, -skewX * 0.35],
    [yStart + span * 0.84, halfW * 0.26, halfD * 0.36, skewX * 0.65],
    [yEnd, 0.0022, 0.0022, skewX],
  ];

  const pos: number[] = [];
  const idx: number[] = [];
  for (let i = 0; i < rings.length; i++) {
    const [y, hw, hd, cx] = rings[i];
    pos.push(
      cx + hw, y, 0,
      cx, y, hd,
      cx - hw, y, 0,
      cx, y, -hd,
    );
  }
  for (let i = 0; i < rings.length - 1; i++) {
    const a = i * 4;
    const b = (i + 1) * 4;
    for (let p = 0; p < 4; p++) {
      const pn = (p + 1) % 4;
      idx.push(a + p, a + pn, b + p, a + pn, b + pn, b + p);
    }
  }
  idx.push(0, 2, 1, 0, 3, 2);
  const last = (rings.length - 1) * 4;
  idx.push(last, last + 1, last + 2, last, last + 2, last + 3);

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  indexed.setIndex(idx);
  const geo = indexed.toNonIndexed();
  indexed.dispose();
  geo.computeVertexNormals();
  return geo;
}

/** Builds a crisp asymmetrical lightning crackle pulse in [0..1] with zero allocations. */
function svCracklePulse(t: number, freq: number, phase: number): number {
  const s1 = Math.sin(t * freq + phase);
  const s2 = Math.sin(t * (freq * 1.73) - phase * 1.4);
  const combined = 0.58 * s1 + 0.42 * s2;
  return smoothstep(0.24, 0.94, Math.abs(combined));
}

// ----------------------------------------------------------------------------
// 3C. Storm Arc — Helical Electric-Cobalt Lightning Coil & 4 Ionized Arc Nodes
// ----------------------------------------------------------------------------

function buildStormArcSlot(ctx: WeaponInfusionBuildCtx): void {
  const { bladeRig, shadedMat, primaryMat, secondaryMat, darkCoreMat, trackGeo, parts, partLists } = ctx;

  // 1. Electrostatic bronze-cobalt conductor guard collar hugging ricasso solidly (y = 0.002..0.082)
  const guardGroup = new THREE.Group();
  guardGroup.name = 'sv_storm_guardRing';
  bladeRig.add(guardGroup);

  const collarGeo = trackGeo(efBuildHollowGuardCollarGeo({
    yBot: 0.004,
    yMid: 0.036,
    yTop: 0.070,
    outerRxBot: 0.080,
    outerRzBot: 0.037,
    outerRxMid: 0.092,
    outerRzMid: 0.044,
    outerRxTop: 0.076,
    outerRzTop: 0.036,
    innerRx: 0.054,
    innerRz: 0.022,
    sides: 12,
    sideFlare: 0.14,
    crestLift: 0.014,
    fluteDepth: 0.08,
    shade: { baseHex: 0x4e4238, rimHex: 0x5cb8ff, metallicSpec: 0.70 },
  }));
  const collarMesh = new THREE.Mesh(collarGeo, shadedMat);
  guardGroup.add(collarMesh);

  // Dark-cobalt recessed inner insulator cuff hugging ricasso bore
  const insulGeo = trackGeo(efBuildHollowGuardCollarGeo({
    yBot: 0.002,
    yMid: 0.026,
    yTop: 0.050,
    outerRxBot: 0.074,
    outerRzBot: 0.034,
    outerRxMid: 0.078,
    outerRzMid: 0.037,
    outerRxTop: 0.070,
    outerRzTop: 0.032,
    innerRx: 0.054,
    innerRz: 0.022,
    sides: 10,
    sideFlare: 0.08,
    crestLift: 0.006,
    fluteDepth: 0.0,
  }));
  guardGroup.add(new THREE.Mesh(insulGeo, darkCoreMat));

  // Solid beveled electric-cobalt induction trim band crowning the collar waist
  const trimGeo = trackGeo(efBuildHollowGuardCollarGeo({
    yBot: 0.044,
    yMid: 0.052,
    yTop: 0.060,
    outerRxBot: 0.087,
    outerRzBot: 0.041,
    outerRxMid: 0.094,
    outerRzMid: 0.045,
    outerRxTop: 0.082,
    outerRzTop: 0.039,
    innerRx: 0.068,
    innerRz: 0.031,
    sides: 12,
    sideFlare: 0.14,
    crestLift: 0.010,
    fluteDepth: 0.04,
  }));
  const trimMesh = new THREE.Mesh(trimGeo, primaryMat);
  guardGroup.add(trimMesh);
  parts.svStormGuardRing = guardGroup;

  // 2. Twin Counter-Phased Helical Jagged Lightning Coils + Dark-Cobalt Storm Shadow Ridge
  const coilRig = new THREE.Group();
  coilRig.name = 'sv_storm_coilRig';
  bladeRig.add(coilRig);

  const primaryCoilGeo = trackGeo(
    buildHelicalLightningCoilGeo(0.04, 1.20, 0.112, 0.074, 2.5, 0.028, 0.015, 34, 0),
  );
  const primaryCoilMesh = new THREE.Mesh(primaryCoilGeo, primaryMat);
  coilRig.add(primaryCoilMesh);

  // Subtle dark-cobalt storm shadow ridge tucked along the inner coil spine for high-contrast readability
  const shadowCoilGeo = trackGeo(
    buildHelicalLightningCoilGeo(0.044, 1.185, 0.103, 0.067, 2.5, 0.025, 0.011, 34, 0.09),
  );
  const shadowCoilMesh = new THREE.Mesh(shadowCoilGeo, darkCoreMat);
  coilRig.add(shadowCoilMesh);

  // Secondary counter-phased high-voltage white-cyan filament in its own micro-jitter pivot
  const filamentPivot = new THREE.Group();
  filamentPivot.name = 'sv_storm_filamentPivot';
  const secondaryCoilGeo = trackGeo(
    buildHelicalLightningCoilGeo(0.05, 1.19, 0.098, 0.064, 2.75, 0.024, 0.010, 36, Math.PI),
  );
  const secondaryCoilMesh = new THREE.Mesh(secondaryCoilGeo, secondaryMat);
  filamentPivot.add(secondaryCoilMesh);
  coilRig.add(filamentPivot);

  // Forked high-voltage tip crown needles (kept cleanly <= 1.295)
  const tipCrownPivot = new THREE.Group();
  tipCrownPivot.position.set(0, 1.19, 0);
  const tipForkGeoA = trackGeo(svBuildJaggedMicroArcGeo(0.095, 0.008, 0.014, 0.6));
  const tipForkGeoB = trackGeo(svBuildJaggedMicroArcGeo(0.082, 0.006, 0.012, 2.4));
  const tipForkA = new THREE.Mesh(tipForkGeoA, secondaryMat);
  tipForkA.rotation.set(0.10, 0.25, -0.18);
  const tipForkB = new THREE.Mesh(tipForkGeoB, primaryMat);
  tipForkB.rotation.set(-0.14, -0.40, 0.22);
  tipCrownPivot.add(tipForkA, tipForkB);
  coilRig.add(tipCrownPivot);

  parts.svStormCoilRig = coilRig;
  parts.svStormFilamentPivot = filamentPivot;
  parts.svStormTipCrown = tipCrownPivot;

  // 3. 4 Crackling Ionized Arc Nodes at Guard & Tip (shared geometries per slot)
  const nodeHousingGeo = trackGeo(svBuildFacetedOctaNodeGeo(0.022, 0.030, 0.020, {
    baseHex: 0x24324c,
    rimHex: 0x6ac8ff,
    metallicSpec: 0.76,
  }));
  const nodeShroudGeo = trackGeo(svBuildFacetedOctaNodeGeo(0.025, 0.014, 0.023));
  const nodeCoreGeo = trackGeo(svBuildFacetedOctaNodeGeo(0.013, 0.020, 0.013));
  const spikeGeos = [
    trackGeo(svBuildJaggedMicroArcGeo(SV_STORM_SPIKE_DIRS[0][2], 0.0065, 0.011, 0.4)),
    trackGeo(svBuildJaggedMicroArcGeo(SV_STORM_SPIKE_DIRS[1][2], 0.0056, 0.010, 1.9)),
    trackGeo(svBuildJaggedMicroArcGeo(SV_STORM_SPIKE_DIRS[2][2], 0.0052, 0.009, 3.5)),
  ];

  const nodes: THREE.Object3D[] = [];
  const nodeCores: THREE.Object3D[] = [];
  const arcSpikes: THREE.Object3D[] = [];

  for (let i = 0; i < SV_STORM_NODES.length; i++) {
    const def = SV_STORM_NODES[i];
    const nodeGroup = new THREE.Group();
    nodeGroup.name = `sv_storm_node_${i}`;
    nodeGroup.position.set(def.x, def.y, def.z);
    nodeGroup.scale.setScalar(def.scale);
    nodeGroup.rotation.z = def.tiltZ;

    // Sculpted dark gunmetal-cobalt faceted octahedron/prong housing
    const housingMesh = new THREE.Mesh(nodeHousingGeo, shadedMat);
    const shroudMesh = new THREE.Mesh(nodeShroudGeo, darkCoreMat);
    shroudMesh.rotation.y = Math.PI / 6;

    // Ionized energy core tucked inside housing
    const coreMesh = new THREE.Mesh(nodeCoreGeo, i % 2 === 0 ? primaryMat : secondaryMat);
    coreMesh.position.y = 0.008;
    nodeGroup.add(housingMesh, shroudMesh, coreMesh);

    // 3 crackling white-cyan/cobalt micro-arc spikes snapping asynchronously
    for (let s = 0; s < SV_STORM_SPIKE_DIRS.length; s++) {
      const [rz, rx] = SV_STORM_SPIKE_DIRS[s];
      const spikePivot = new THREE.Group();
      spikePivot.position.set(def.outDirX * 0.006, 0.010, 0);
      spikePivot.rotation.set(rx, s * 2.09, rz * def.outDirX);
      const spikeMat = (i + s) % 2 === 0 ? secondaryMat : primaryMat;
      const spikeMesh = new THREE.Mesh(spikeGeos[s], spikeMat);
      spikePivot.add(spikeMesh);
      nodeGroup.add(spikePivot);
      arcSpikes.push(spikePivot);
    }

    bladeRig.add(nodeGroup);
    nodes.push(nodeGroup);
    nodeCores.push(coreMesh);
  }

  partLists.svStormNodes = nodes;
  partLists.svStormNodeCores = nodeCores;
  partLists.svStormArcSpikes = arcSpikes;
}

function animateStormArc(slot: WeaponInfusionSlot, t: number): void {
  const coilRig = slot.parts.svStormCoilRig;
  const filamentPivot = slot.parts.svStormFilamentPivot;
  const tipCrown = slot.parts.svStormTipCrown;
  const guardRing = slot.parts.svStormGuardRing;
  const nodes = slot.partLists.svStormNodes;
  const nodeCores = slot.partLists.svStormNodeCores;
  const arcSpikes = slot.partLists.svStormArcSpikes;

  const inten = clamp(slot.intensity, 0.05, 1.0);
  const swing = clamp(slot.swingSpeed, 0, 1.0);
  const phase = slot.phaseOffset;

  // Crisp asynchronous high-voltage crackle envelope
  const snapA = svCracklePulse(t, 15.5 + swing * 7.5, phase);
  const snapB = svCracklePulse(t, 21.0 + swing * 9.5, phase + 1.85);
  const surge = 0.80 + 0.16 * snapA + 0.22 * swing;

  // Strictly clamped HDR <= WEAPON_INFUSION_MAX_HDR (1.80) respecting custom tints
  const pScale = clamp(surge * (0.42 + 0.58 * inten), 0.12, 1.25);
  const sScale = clamp((0.84 + 0.22 * snapB + 0.22 * swing) * (0.42 + 0.58 * inten), 0.14, 1.30);
  setInfusionHDR(
    slot.primaryMat.color,
    slot.primaryRgb[0] * pScale,
    slot.primaryRgb[1] * pScale,
    slot.primaryRgb[2] * pScale,
    WEAPON_INFUSION_MAX_HDR,
  );
  setInfusionHDR(
    slot.secondaryMat.color,
    slot.secondaryRgb[0] * sScale,
    slot.secondaryRgb[1] * sScale,
    slot.secondaryRgb[2] * sScale,
    WEAPON_INFUSION_MAX_HDR,
  );
  slot.primaryMat.opacity = clamp((0.76 + 0.16 * snapA + 0.08 * swing) * inten, 0.08, 0.98);
  slot.secondaryMat.opacity = clamp((0.70 + 0.24 * snapB + 0.08 * swing) * inten, 0.08, 0.98);
  slot.shadedMat.opacity = clamp(0.86 + 0.12 * inten, 0.25, 0.98);
  slot.darkCoreMat.opacity = clamp((0.84 + 0.12 * swing) * (0.48 + 0.52 * inten), 0.15, 0.96);

  // Brisk helical rotation around +Y accelerating smoothly under swingSpeed
  if (coilRig) {
    const spinSpeed = 5.4 + swing * 6.2;
    const jitterYaw = (snapA - 0.5) * (0.14 + 0.12 * swing);
    coilRig.rotation.y = t * spinSpeed + phase + jitterYaw;
    const radPulse = 1.0 + 0.045 * Math.sin(t * 11.0 + phase) + 0.055 * snapA + 0.06 * swing;
    coilRig.scale.set(radPulse, 1.0, radPulse);
  }

  // Counter-phased white-cyan filament adds snappy high-voltage phase flicker
  if (filamentPivot) {
    const filJitter = Math.sin(t * 27.0 + phase * 2.1) * (0.12 + 0.10 * swing);
    filamentPivot.rotation.y = -t * (1.35 + swing * 1.9) + filJitter;
    const filRad = 0.98 + 0.07 * snapB + 0.04 * swing;
    filamentPivot.scale.set(filRad, 1.0, filRad);
  }

  if (tipCrown) {
    tipCrown.rotation.y = -t * (7.5 + swing * 5.0) + phase;
    const tipStretch = 0.84 + 0.24 * snapB + 0.12 * swing;
    tipCrown.scale.set(0.92 + 0.14 * snapA, tipStretch, 0.92 + 0.14 * snapA);
  }

  if (guardRing) {
    const collarPulse = 1.0 + 0.018 * snapA + 0.025 * swing;
    guardRing.scale.set(collarPulse, 1.0, collarPulse);
  }

  // 4 Crackling Ionized Arc Nodes + 12 asynchronous micro-arc spikes
  if (nodes) {
    for (let i = 0; i < nodes.length && i < SV_STORM_NODES.length; i++) {
      const def = SV_STORM_NODES[i];
      const node = nodes[i];
      const nPulse = svCracklePulse(t, 13.5 + i * 2.7 + swing * 6.0, phase + def.phase);
      const hoverAmp = def.grounded ? 0.005 : 0.014;
      const radialDrift = def.grounded ? 0.004 : 0.012;
      const orbitA = t * (3.2 + i * 0.6 + swing * 2.4) + def.phase;

      node.position.set(
        def.x + Math.cos(orbitA) * radialDrift * (0.65 + 0.5 * swing),
        def.y + Math.sin(t * (4.6 + i * 0.9) + def.phase) * hoverAmp,
        def.z + Math.sin(orbitA) * radialDrift,
      );
      node.rotation.y = t * (2.6 + i * 0.7 + swing * 3.0) * def.outDirX + def.phase;
      node.rotation.z = def.tiltZ + (nPulse - 0.5) * 0.16;

      if (nodeCores && nodeCores[i]) {
        const coreS = 0.88 + 0.34 * nPulse + 0.18 * swing;
        nodeCores[i].scale.setScalar(coreS);
      }
    }
  }

  if (arcSpikes) {
    const perNode = SV_STORM_SPIKE_DIRS.length;
    for (let k = 0; k < arcSpikes.length; k++) {
      const nodeIdx = Math.floor(k / perNode);
      const spikeIdx = k % perNode;
      const def = SV_STORM_NODES[nodeIdx];
      const [baseRz, baseRx, , spikePhase] = SV_STORM_SPIKE_DIRS[spikeIdx];
      const spike = arcSpikes[k];

      const crackle = svCracklePulse(
        t,
        18.0 + spikeIdx * 5.3 + nodeIdx * 2.9 + swing * 9.0,
        phase + def.phase + spikePhase,
      );
      const lenScale = 0.42 + 0.78 * crackle + 0.24 * swing;
      const thickScale = 0.74 + 0.36 * crackle + 0.14 * swing;
      spike.scale.set(thickScale, lenScale, thickScale);
      spike.rotation.z = baseRz * def.outDirX + (crackle - 0.5) * 0.38;
      spike.rotation.x = baseRx + Math.sin(t * (22.0 + k * 1.9) + spikePhase) * (0.18 + 0.12 * swing);
    }
  }
}

// ----------------------------------------------------------------------------
// 3D. Void Eclipse — Pitch-Ink Serrated Spatial-Tear Sheath & 5 Rune Slivers
// ----------------------------------------------------------------------------

function buildVoidEclipseSlot(ctx: WeaponInfusionBuildCtx): void {
  const { bladeRig, shadedMat, primaryMat, secondaryMat, darkCoreMat, trackGeo, parts, partLists } = ctx;

  // 1. Sculpted dark-obsidian cracked eclipse guard collar hugging ricasso solidly (y = 0.00..0.10)
  const guardGroup = new THREE.Group();
  guardGroup.name = 'sv_void_guardRing';
  bladeRig.add(guardGroup);

  const eclipseCollarGeo = trackGeo(efBuildHollowGuardCollarGeo({
    yBot: 0.002,
    yMid: 0.042,
    yTop: 0.084,
    outerRxBot: 0.082,
    outerRzBot: 0.038,
    outerRxMid: 0.096,
    outerRzMid: 0.045,
    outerRxTop: 0.078,
    outerRzTop: 0.036,
    innerRx: 0.054,
    innerRz: 0.022,
    sides: 12,
    sideFlare: 0.16,
    crestLift: 0.018,
    fluteDepth: 0.085,
    shade: { baseHex: 0x1a1126, rimHex: 0x9b52e8, metallicSpec: 0.64 },
  }));
  guardGroup.add(new THREE.Mesh(eclipseCollarGeo, shadedMat));

  // Pitch-ink inner core lining hugging the ricasso bore
  const eclipseCoreGeo = trackGeo(efBuildHollowGuardCollarGeo({
    yBot: 0.000,
    yMid: 0.028,
    yTop: 0.056,
    outerRxBot: 0.076,
    outerRzBot: 0.035,
    outerRxMid: 0.080,
    outerRzMid: 0.038,
    outerRxTop: 0.072,
    outerRzTop: 0.033,
    innerRx: 0.054,
    innerRz: 0.022,
    sides: 10,
    sideFlare: 0.08,
    crestLift: 0.008,
    fluteDepth: 0.0,
  }));
  guardGroup.add(new THREE.Mesh(eclipseCoreGeo, darkCoreMat));

  // Solid beveled eclipse-gold fracture inlay band recessed along the collar waist
  const goldCrackGeo = trackGeo(efBuildHollowGuardCollarGeo({
    yBot: 0.042,
    yMid: 0.050,
    yTop: 0.058,
    outerRxBot: 0.092,
    outerRzBot: 0.043,
    outerRxMid: 0.098,
    outerRzMid: 0.046,
    outerRxTop: 0.088,
    outerRzTop: 0.041,
    innerRx: 0.070,
    innerRz: 0.032,
    sides: 12,
    sideFlare: 0.16,
    crestLift: 0.014,
    fluteDepth: 0.04,
  }));
  guardGroup.add(new THREE.Mesh(goldCrackGeo, secondaryMat));

  // Twin swept obsidian eclipse horn-spurs seated cleanly on the collar flanks (y = 0.024..0.092)
  const hornBase = srgbHexToLinear(0x1a1026);
  const hornRim = srgbHexToLinear(0xa85cf2);
  const hornGeoR = trackGeo(bakeInfusionSculptedGeo(
    buildCurvedHornGeo(0.068, 0.012, 0.036, 0.004, 0.008, 6, 5, hornBase, hornRim),
    0x1a1026,
    0xa85cf2,
    { aoStrength: 0.24, metallicSpec: 0.60 },
  ));
  const hornGeoL = trackGeo(bakeInfusionSculptedGeo(
    buildCurvedHornGeo(0.068, 0.012, -0.036, 0.004, -0.008, 6, 5, hornBase, hornRim),
    0x1a1026,
    0xa85cf2,
    { aoStrength: 0.24, metallicSpec: 0.60 },
  ));
  const hornR = new THREE.Mesh(hornGeoR, shadedMat);
  hornR.position.set(0.082, 0.024, 0);
  const hornL = new THREE.Mesh(hornGeoL, shadedMat);
  hornL.position.set(-0.082, 0.024, 0);
  guardGroup.add(hornR, hornL);
  parts.svVoidGuardRing = guardGroup;

  // 2. Dark Pitch-Ink Serrated Spatial-Tear Aura Sheathing Both Blade Edges (+X & -X)
  const tearSheathGroup = new THREE.Group();
  tearSheathGroup.name = 'sv_void_tearSheath';
  bladeRig.add(tearSheathGroup);

  // Bold jagged pitch-ink serrated spatial-tear fins (darkCoreMat)
  const darkFinGeoR = trackGeo(
    buildBladeEdgeRidgeGeo(0.03, 1.20, 0.054, 1, 9, 0.068, 0.015, {
      tipSweepY: 0.055,
      taperAtTip: 0.38,
    }),
  );
  const darkFinGeoL = trackGeo(
    buildBladeEdgeRidgeGeo(0.03, 1.20, 0.054, -1, 9, 0.068, 0.015, {
      tipSweepY: 0.055,
      taperAtTip: 0.38,
    }),
  );
  const darkFinR = new THREE.Mesh(darkFinGeoR, darkCoreMat);
  const darkFinL = new THREE.Mesh(darkFinGeoL, darkCoreMat);

  // Razor amethyst-violet outer fracture highlight rims tucked cleanly along the teeth (primaryMat)
  const amethystRimGeoR = trackGeo(
    buildBladeEdgeRidgeGeo(0.035, 1.202, 0.059, 1, 9, 0.074, 0.0075, {
      tipSweepY: 0.060,
      taperAtTip: 0.38,
    }),
  );
  const amethystRimGeoL = trackGeo(
    buildBladeEdgeRidgeGeo(0.035, 1.202, 0.059, -1, 9, 0.074, 0.0075, {
      tipSweepY: 0.060,
      taperAtTip: 0.38,
    }),
  );
  const amethystRimR = new THREE.Mesh(amethystRimGeoR, primaryMat);
  const amethystRimL = new THREE.Mesh(amethystRimGeoL, primaryMat);

  // Tarnished eclipse-gold outer fracture glint accents tucked along alternate serrations (secondaryMat)
  const goldRimGeoR = trackGeo(
    buildBladeEdgeRidgeGeo(0.065, 1.155, 0.058, 1, 5, 0.066, 0.0055, {
      tipSweepY: 0.052,
      taperAtTip: 0.40,
    }),
  );
  const goldRimGeoL = trackGeo(
    buildBladeEdgeRidgeGeo(0.065, 1.155, 0.058, -1, 5, 0.066, 0.0055, {
      tipSweepY: 0.052,
      taperAtTip: 0.40,
    }),
  );
  const goldRimR = new THREE.Mesh(goldRimGeoR, secondaryMat);
  const goldRimL = new THREE.Mesh(goldRimGeoL, secondaryMat);

  tearSheathGroup.add(darkFinR, darkFinL, amethystRimR, amethystRimL, goldRimR, goldRimL);
  parts.svVoidTearSheath = tearSheathGroup;
  parts.svVoidAmethystRimR = amethystRimR;
  parts.svVoidAmethystRimL = amethystRimL;
  parts.svVoidGoldRimR = goldRimR;
  parts.svVoidGoldRimL = goldRimL;

  // 3. Jagged pitch-ink & amethyst spatial-tear tip fang (y = 1.08..1.30)
  const tipFangPivot = new THREE.Group();
  tipFangPivot.name = 'sv_void_tipFang';
  tipFangPivot.position.set(0, 1.08, 0);

  const fangCoreGeo = trackGeo(svBuildTipFangGeo(0.0, 0.212, 0.044, 0.017, 0.005));
  const fangRimGeo = trackGeo(svBuildTipFangGeo(0.010, 0.222, 0.052, 0.010, 0.007));
  const fangGoldSpurGeo = trackGeo(svBuildTipFangGeo(0.028, 0.165, 0.022, 0.012, -0.016));

  const fangCore = new THREE.Mesh(fangCoreGeo, darkCoreMat);
  const fangRim = new THREE.Mesh(fangRimGeo, primaryMat);
  const fangSpur = new THREE.Mesh(fangGoldSpurGeo, secondaryMat);
  fangSpur.position.set(-0.012, 0, 0.002);
  tipFangPivot.add(fangCore, fangRim, fangSpur);
  bladeRig.add(tipFangPivot);
  parts.svVoidTipFang = tipFangPivot;

  // 4. 5 Counter-Orbiting Amethyst-Gold Eclipse Rune Slivers (y = 0.18..1.10)
  const slivers: THREE.Object3D[] = [];
  const sliverCores: THREE.Object3D[] = [];

  for (let i = 0; i < SV_VOID_SLIVERS.length; i++) {
    const def = SV_VOID_SLIVERS[i];
    const sliverGroup = new THREE.Group();
    sliverGroup.name = `sv_void_sliver_${i}`;

    // Sculpted pitch-obsidian shard (shadedMat)
    const obsidianGeo = trackGeo(
      buildRuneSliverGeo(def.len, 0.024, 0.011, 0.008 * def.dir, {
        baseHex: 0x1c1228,
        rimHex: def.isGold ? 0xf0be54 : 0xa662f0,
        metallicSpec: 0.68,
      }),
    );
    const obsidianMesh = new THREE.Mesh(obsidianGeo, shadedMat);

    // Pitch-ink center bevel recessed cleanly inside the obsidian shard (darkCoreMat)
    const bevelGeo = trackGeo(
      buildRuneSliverGeo(def.len * 0.74, 0.015, 0.0132, 0.005 * def.dir),
    );
    const bevelMesh = new THREE.Mesh(bevelGeo, darkCoreMat);

    // Alternating luminous amethyst (primaryMat) or eclipse-gold (secondaryMat) glowing rune core
    const runeMat = def.isGold ? secondaryMat : primaryMat;
    const runeCoreGroup = new THREE.Group();
    const runeSpineGeo = trackGeo(
      buildRuneSliverGeo(def.len * 0.56, 0.0092, 0.0152, 0.003 * def.dir),
    );
    const runeNotchGeo = trackGeo(
      buildRuneSliverGeo(def.len * 0.30, 0.0062, 0.0158, 0),
    );
    const runeSpine = new THREE.Mesh(runeSpineGeo, runeMat);
    const runeNotch = new THREE.Mesh(runeNotchGeo, runeMat);
    runeNotch.rotation.z = 0.96 * def.dir;
    runeNotch.position.y = def.len * 0.06;
    runeCoreGroup.add(runeSpine, runeNotch);

    sliverGroup.add(obsidianMesh, bevelMesh, runeCoreGroup);
    sliverGroup.position.set(
      Math.cos(def.angle0) * def.rX,
      def.baseY,
      Math.sin(def.angle0) * def.rZ,
    );
    bladeRig.add(sliverGroup);
    slivers.push(sliverGroup);
    sliverCores.push(runeCoreGroup);
  }

  partLists.svVoidSlivers = slivers;
  partLists.svVoidSliverCores = sliverCores;
}

function animateVoidEclipse(slot: WeaponInfusionSlot, t: number): void {
  const guardRing = slot.parts.svVoidGuardRing;
  const tearSheath = slot.parts.svVoidTearSheath;
  const amethystRimR = slot.parts.svVoidAmethystRimR;
  const amethystRimL = slot.parts.svVoidAmethystRimL;
  const goldRimR = slot.parts.svVoidGoldRimR;
  const goldRimL = slot.parts.svVoidGoldRimL;
  const tipFang = slot.parts.svVoidTipFang;
  const slivers = slot.partLists.svVoidSlivers;
  const sliverCores = slot.partLists.svVoidSliverCores;

  const inten = clamp(slot.intensity, 0.05, 1.0);
  const swing = clamp(slot.swingSpeed, 0, 1.0);
  const phase = slot.phaseOffset;

  // Ominous eclipse breathing & corona fracture shimmer
  const breath = 0.5 + 0.5 * Math.sin(t * 2.8 + phase);
  const coronaGlint = 0.5 + 0.5 * Math.sin(t * 5.2 - phase * 1.3);

  // Strictly clamped HDR <= WEAPON_INFUSION_MAX_HDR (1.80) respecting custom tints
  const pGain = clamp((0.82 + 0.18 * breath + 0.22 * swing) * (0.44 + 0.56 * inten), 0.14, 1.26);
  const sGain = clamp((0.80 + 0.22 * coronaGlint + 0.20 * swing) * (0.44 + 0.56 * inten), 0.14, 1.28);
  setInfusionHDR(
    slot.primaryMat.color,
    slot.primaryRgb[0] * pGain,
    slot.primaryRgb[1] * pGain,
    slot.primaryRgb[2] * pGain,
    WEAPON_INFUSION_MAX_HDR,
  );
  setInfusionHDR(
    slot.secondaryMat.color,
    slot.secondaryRgb[0] * sGain,
    slot.secondaryRgb[1] * sGain,
    slot.secondaryRgb[2] * sGain,
    WEAPON_INFUSION_MAX_HDR,
  );
  slot.primaryMat.opacity = clamp((0.76 + 0.16 * breath + 0.08 * swing) * inten, 0.08, 0.98);
  slot.secondaryMat.opacity = clamp((0.72 + 0.20 * coronaGlint + 0.08 * swing) * inten, 0.08, 0.98);
  slot.shadedMat.opacity = clamp(0.88 + 0.10 * inten, 0.25, 0.98);
  slot.darkCoreMat.opacity = clamp((0.88 + 0.08 * swing) * (0.50 + 0.50 * inten), 0.18, 0.98);

  // Serrated spatial-tear aura breathes outward cleanly & flares under combat swings
  if (tearSheath) {
    const shearX = 1.0 + 0.035 * Math.sin(t * 3.6 + phase) + 0.075 * swing;
    const shearZ = 1.0 + 0.055 * Math.cos(t * 4.4 + phase);
    tearSheath.scale.set(shearX, 1.0, shearZ);
  }
  const rimJitterR = 1.0 + 0.04 * Math.sin(t * 6.8 + phase) + 0.04 * swing;
  const rimJitterL = 1.0 + 0.04 * Math.sin(t * 6.8 + phase + Math.PI) + 0.04 * swing;
  if (amethystRimR) amethystRimR.scale.set(rimJitterR, 1.0, 1.0);
  if (amethystRimL) amethystRimL.scale.set(rimJitterL, 1.0, 1.0);
  if (goldRimR) goldRimR.scale.set(0.96 + 0.06 * coronaGlint + 0.04 * swing, 1.0, 1.0);
  if (goldRimL) goldRimL.scale.set(0.96 + 0.06 * (1 - coronaGlint) + 0.04 * swing, 1.0, 1.0);

  if (guardRing) {
    const gPulse = 1.0 + 0.022 * breath + 0.03 * swing;
    guardRing.scale.set(gPulse, 1.0, gPulse);
  }

  // Spatial-tear tip fang surges cleanly while staying strictly <= 1.32
  if (tipFang) {
    const fangY = 0.95 + 0.05 * breath + 0.04 * swing;
    const fangX = 0.96 + 0.08 * coronaGlint + 0.08 * swing;
    tipFang.scale.set(fangX, fangY, 1.0);
    tipFang.rotation.y = Math.sin(t * 2.4 + phase) * 0.14;
  }

  // 5 Counter-Orbiting Amethyst-Gold Eclipse Rune Slivers (strictly outside sawtooth sheath across swing [0..1])
  if (slivers) {
    const speedMult = 1.0 + swing * 1.45;
    const tighten = clamp(lerp(1.0, 0.93, swing), 0.90, 1.0);
    for (let i = 0; i < slivers.length && i < SV_VOID_SLIVERS.length; i++) {
      const def = SV_VOID_SLIVERS[i];
      const sliver = slivers[i];

      const angle = def.angle0 + def.dir * (t * def.orbitSpeed * speedMult + phase * 0.45);
      const rBreath = 1.0 + 0.04 * Math.sin(t * 2.9 + def.phase);
      const rx = def.rX * tighten * rBreath;
      const rz = def.rZ * tighten * rBreath;
      const bobY = Math.sin(t * def.bobFreq + def.phase) * def.bobAmp * (1.0 - 0.35 * swing);

      sliver.position.set(
        Math.cos(angle) * rx,
        def.baseY + bobY,
        Math.sin(angle) * rz,
      );
      // Face tangent to orbit with graceful arcane cant & counter-roll
      sliver.rotation.set(
        def.tiltX + Math.sin(t * 3.1 + def.phase) * 0.12,
        -angle + (def.dir > 0 ? Math.PI * 0.5 : -Math.PI * 0.5),
        Math.cos(t * 2.7 + def.phase) * 0.18 + def.dir * 0.16 * swing,
      );

      if (sliverCores && sliverCores[i]) {
        const corePulse = 0.92 + 0.18 * Math.sin(t * 6.2 + def.phase) + 0.14 * swing;
        sliverCores[i].scale.set(corePulse, 0.96 + 0.08 * corePulse, corePulse);
      }
    }
  }
}

// ============================================================================
// 4. Pooled Zero-Allocation WeaponInfusionVfxView Controller
// ============================================================================

export class WeaponInfusionVfxView {
  readonly group = new THREE.Group();
  private readonly scene: THREE.Scene;
  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];
  private readonly slots: WeaponInfusionSlot[] = [];
  private readonly slotsByKind: Record<WeaponInfusionKind, WeaponInfusionSlot[]> = {
    ember_edge: [],
    frost_rime: [],
    storm_arc: [],
    void_eclipse: [],
  };
  private readonly scratchPos = new THREE.Vector3();
  private readonly scratchQuat = new THREE.Quaternion();
  private readonly scratchScale = new THREE.Vector3();
  private spawnCounter = 0;
  private syncStampCounter = 0;
  private elapsed = 0;
  private disposed = false;

  constructor(scene: THREE.Scene) {
    this.scene = scene;
    this.group.name = 'weaponInfusionVfxView';
    this.group.frustumCulled = false;

    const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
      this.geometries.push(g);
      return g;
    };
    const trackMat = <T extends THREE.Material>(m: T): T => {
      this.materials.push(m);
      return m;
    };

    const baseShadedMat = trackMat(new THREE.MeshBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 0.96,
      blending: THREE.NormalBlending,
      side: THREE.DoubleSide,
    }));

    let nextId = 0;
    for (let k = 0; k < WEAPON_INFUSION_KINDS.length; k++) {
      const kind = WEAPON_INFUSION_KINDS[k];
      const spec = SPEC_BY_KIND.get(kind) ?? WEAPON_INFUSION_SPECS[0];
      for (let s = 0; s < POOL_PER_KIND; s++) {
        const root = new THREE.Group();
        root.name = `weapon_infusion_${kind}_${s}`;
        root.visible = false;
        root.frustumCulled = false;

        const bladeRig = new THREE.Group();
        bladeRig.name = `infusion_bladeRig_${kind}_${s}`;
        root.add(bladeRig);

        const shadedMat = trackMat(baseShadedMat.clone());
        const primaryMat = trackMat(new THREE.MeshBasicMaterial({
          toneMapped: false,
          transparent: true,
          opacity: 0.92,
          blending: THREE.NormalBlending,
          depthWrite: false,
          side: THREE.DoubleSide,
        }));
        setInfusionHDR(primaryMat.color, spec.primaryHdr[0], spec.primaryHdr[1], spec.primaryHdr[2], 1.78);

        const secondaryMat = trackMat(new THREE.MeshBasicMaterial({
          toneMapped: false,
          transparent: true,
          opacity: 0.88,
          blending: THREE.NormalBlending,
          depthWrite: false,
          side: THREE.DoubleSide,
        }));
        setInfusionHDR(secondaryMat.color, spec.secondaryHdr[0], spec.secondaryHdr[1], spec.secondaryHdr[2], 1.78);

        const darkCoreMat = trackMat(new THREE.MeshBasicMaterial({
          color: new THREE.Color(spec.darkCoreRgb[0], spec.darkCoreRgb[1], spec.darkCoreRgb[2]),
          transparent: true,
          opacity: 0.95,
          blending: THREE.NormalBlending,
          side: THREE.DoubleSide,
        }));

        const parts: Record<string, THREE.Object3D> = {};
        const partLists: Record<string, THREE.Object3D[]> = {};
        const ctx: WeaponInfusionBuildCtx = {
          kind,
          spec,
          root,
          bladeRig,
          shadedMat,
          primaryMat,
          secondaryMat,
          darkCoreMat,
          trackGeo,
          parts,
          partLists,
        };
        switch (kind) {
          case 'ember_edge': buildEmberEdgeSlot(ctx); break;
          case 'frost_rime': buildFrostRimeSlot(ctx); break;
          case 'storm_arc': buildStormArcSlot(ctx); break;
          case 'void_eclipse': buildVoidEclipseSlot(ctx); break;
        }

        root.traverse((o) => { o.frustumCulled = false; });
        this.group.add(root);

        const slot: WeaponInfusionSlot = {
          id: nextId++,
          kind,
          spec,
          root,
          bladeRig,
          shadedMat,
          primaryMat,
          secondaryMat,
          darkCoreMat,
          parts,
          partLists,
          active: false,
          entryKey: null,
          syncStamp: 0,
          spawnOrder: 0,
          bladeLen: spec.defaultBladeLen,
          bladeWidth: DEFAULT_BLADE_WIDTH,
          intensity: 1.0,
          swingSpeed: 0,
          phaseOffset: (nextId * 1.618) % TAU,
          primaryRgb: [spec.primaryHdr[0], spec.primaryHdr[1], spec.primaryHdr[2]],
          secondaryRgb: [spec.secondaryHdr[0], spec.secondaryHdr[1], spec.secondaryHdr[2]],
        };
        this.slots.push(slot);
        this.slotsByKind[kind].push(slot);
      }
    }

    this.scene.add(this.group);
  }

  private acquireSlot(kind: WeaponInfusionKind, entryKey: string | number): WeaponInfusionSlot | null {
    const pool = this.slotsByKind[kind];
    if (!pool || pool.length === 0) return null;
    for (let i = 0; i < pool.length; i++) {
      if (pool[i].active && pool[i].entryKey === entryKey) return pool[i];
    }
    for (let i = 0; i < pool.length; i++) {
      if (!pool[i].active) return pool[i];
    }
    let oldest = pool[0];
    for (let i = 1; i < pool.length; i++) {
      if (pool[i].spawnOrder < oldest.spawnOrder) oldest = pool[i];
    }
    return oldest;
  }

  private configureSlot(
    slot: WeaponInfusionSlot,
    entryKey: string | number,
    x: number,
    y: number,
    z: number,
    opts?: WeaponInfusionOpts,
  ): void {
    const spec = slot.spec;
    if (!slot.active || slot.entryKey !== entryKey) {
      slot.spawnOrder = ++this.spawnCounter;
    }
    slot.active = true;
    slot.entryKey = entryKey;
    slot.bladeLen = clamp(opts?.bladeLen ?? spec.defaultBladeLen, 0.35, 3.6);
    slot.bladeWidth = clamp(opts?.bladeWidth ?? DEFAULT_BLADE_WIDTH, 0.04, 0.45);
    slot.intensity = clamp(opts?.intensity ?? 1.0, 0.05, 1.0);
    slot.swingSpeed = clamp(opts?.swingSpeed ?? 0, 0, 1.0);

    const pRgb = resolveInfusionColor(opts?.colorHex, spec.primaryHdr);
    slot.primaryRgb[0] = pRgb[0];
    slot.primaryRgb[1] = pRgb[1];
    slot.primaryRgb[2] = pRgb[2];
    if (opts?.colorHex !== undefined && Number.isFinite(opts.colorHex)) {
      slot.secondaryRgb[0] = clamp(pRgb[0] * 0.85 + 0.15, 0, WEAPON_INFUSION_MAX_HDR);
      slot.secondaryRgb[1] = clamp(pRgb[1] * 0.85 + 0.15, 0, WEAPON_INFUSION_MAX_HDR);
      slot.secondaryRgb[2] = clamp(pRgb[2] * 0.85 + 0.15, 0, WEAPON_INFUSION_MAX_HDR);
    } else {
      slot.secondaryRgb[0] = spec.secondaryHdr[0];
      slot.secondaryRgb[1] = spec.secondaryHdr[1];
      slot.secondaryRgb[2] = spec.secondaryHdr[2];
    }

    if (opts?.matrix) {
      opts.matrix.decompose(this.scratchPos, this.scratchQuat, this.scratchScale);
      slot.root.position.copy(this.scratchPos);
      slot.root.quaternion.copy(this.scratchQuat);
    } else {
      slot.root.position.set(x, y, z);
      if (opts?.quaternion) {
        slot.root.quaternion.copy(opts.quaternion);
      } else {
        slot.root.rotation.set(opts?.rotX ?? 0, opts?.rotY ?? 0, opts?.rotZ ?? 0);
      }
    }

    // Proportionally fit bladeRig to requested bladeLen (authored at nominal 1.2m) & bladeWidth (nominal 0.11m)
    const lenScale = slot.bladeLen / DEFAULT_BLADE_LEN;
    const widScale = clamp(slot.bladeWidth / DEFAULT_BLADE_WIDTH, 0.55, 2.4);
    slot.bladeRig.scale.set(widScale, lenScale, widScale);
    slot.root.scale.setScalar(1);
    slot.root.visible = true;
  }

  /**
   * Attaches or updates a pooled weapon-infusion aura keyed by `id` along the blade's local +Y axis.
   * Returns the internal slot id (or -1 if disposed). Zero per-frame allocations.
   */
  setInfusion(
    id: string | number,
    kind: WeaponInfusionKind,
    x: number,
    y: number,
    z: number,
    opts?: WeaponInfusionOpts,
  ): number {
    if (this.disposed) return -1;
    for (let i = 0; i < this.slots.length; i++) {
      const s = this.slots[i];
      if (s.active && s.entryKey === id && s.kind !== kind) {
        s.active = false;
        s.entryKey = null;
        s.root.visible = false;
      }
    }
    const slot = this.acquireSlot(kind, id);
    if (!slot) return -1;
    this.configureSlot(slot, id, x, y, z, opts);
    this.animateSlot(slot, this.elapsed);
    return slot.id;
  }

  /**
   * Zero-allocation frame sync of all active weapon infusions across heroes and bosses.
   * Any previously active infusion omitted from `entries` is cleanly hidden and returned to the pool.
   */
  syncInfusions(
    entries: readonly WeaponInfusionEntry[],
    dt: number,
    time?: number,
  ): void {
    if (this.disposed) return;
    const step = clamp(dt, 0, 0.25);
    this.elapsed = time !== undefined ? time : this.elapsed + step;
    const stamp = ++this.syncStampCounter;

    for (let e = 0; e < entries.length; e++) {
      const entry = entries[e];
      for (let i = 0; i < this.slots.length; i++) {
        const s = this.slots[i];
        if (s.active && s.entryKey === entry.id && s.kind !== entry.kind) {
          s.active = false;
          s.entryKey = null;
          s.root.visible = false;
        }
      }
      const slot = this.acquireSlot(entry.kind, entry.id);
      if (!slot) continue;
      this.configureSlot(slot, entry.id, entry.x, entry.y, entry.z, entry);
      slot.syncStamp = stamp;
    }

    for (let i = 0; i < this.slots.length; i++) {
      const slot = this.slots[i];
      if (slot.active && slot.syncStamp !== stamp) {
        slot.active = false;
        slot.entryKey = null;
        slot.root.visible = false;
      }
    }

    for (let i = 0; i < this.slots.length; i++) {
      const slot = this.slots[i];
      if (slot.active) this.animateSlot(slot, this.elapsed);
    }
  }

  private animateSlot(slot: WeaponInfusionSlot, t: number): void {
    switch (slot.kind) {
      case 'ember_edge': animateEmberEdge(slot, t); break;
      case 'frost_rime': animateFrostRime(slot, t); break;
      case 'storm_arc': animateStormArc(slot, t); break;
      case 'void_eclipse': animateVoidEclipse(slot, t); break;
    }
  }

  /** Advances all active weapon infusions with zero per-frame allocations. */
  update(dt: number, time?: number): void {
    if (this.disposed) return;
    const step = clamp(dt, 0, 0.25);
    this.elapsed = time !== undefined ? time : this.elapsed + step;
    for (let i = 0; i < this.slots.length; i++) {
      const slot = this.slots[i];
      if (slot.active) this.animateSlot(slot, this.elapsed);
    }
  }

  /** Returns the current count of active weapon infusions. */
  activeCount(): number {
    if (this.disposed) return 0;
    let count = 0;
    for (let i = 0; i < this.slots.length; i++) {
      if (this.slots[i].active) count++;
    }
    return count;
  }

  /** Immediately hides and returns all active infusions to the pool. */
  clear(): void {
    for (let i = 0; i < this.slots.length; i++) {
      const slot = this.slots[i];
      slot.active = false;
      slot.entryKey = null;
      slot.root.visible = false;
    }
  }

  /** Idempotently removes the weapon infusion group from the scene and frees all GPU resources. */
  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.clear();
    this.group.visible = false;
    this.scene.remove(this.group);
    for (let i = 0; i < this.geometries.length; i++) this.geometries[i].dispose();
    for (let i = 0; i < this.materials.length; i++) this.materials[i].dispose();
    this.geometries.length = 0;
    this.materials.length = 0;
  }
}
