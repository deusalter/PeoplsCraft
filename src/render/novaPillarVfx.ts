/**
 * Sculpted 3D Elemental Nova-Pillar & Sky-Beam Eruption Arts VFX (Milestone B41).
 *
 * Pairs 1:1 with the C41 Eclipse Codex (`NOVA_PILLAR_IDS` & `NOVA_PILLAR_SPECS`):
 *   1. `solar_zenith_column`        (element: 'solar', radiusM: 6.5, 1.85s) — Tiered bronze-gold sanctuary ground seal with sunburst cardinal spokes & molten gold inner core, cathedral-fluted golden orbital containment rings around a vertical fluted golden-amber solar sky-beam (grazing-Fresnel silk/plasma sheath + spiral solar flame ribbons + ascending ember-petal spires + golden sunburst zenith crown)
 *   2. `glacial_spire_eruption`     (element: 'frost', radiusM: 6.0, 1.90s) — Hexagonal frost-granite impact fracture ring + recessed crystal ice-sigil ground plate, 6 angled flat-faceted sapphire-crystal buttress shards erupting dramatically upward & outward around a towering faceted crystal ice-column core, orbiting diamond frost motes & translucent shimmering glacial rime-veil (alpha <= 0.48)
 *   3. `tempest_fulmination_pillar` (element: 'storm', radiusM: 7.5, 1.80s) — Storm-bronze turbine ground stator with radial insulator fins & cobalt arc ring, triple counter-rotating tilted brass-and-cobalt magnetic coil rings at staggered altitudes & radii (ZERO ring-vs-ring intersections!), high-tessellation (>= 26 smooth Catmull-Rom segments, ZERO sawtooth zigzags!) helical cyan-cobalt lightning lances spiraling up a central plasma-lance sky-spire & swept aerodynamic storm-vane ribbons
 *   4. `nightlord_abyssal_pillar`   (element: 'void',  radiusM: 8.0, 2.10s) — Gothic obsidian-and-gilt eclipse ritual circle with upturned basalt claw-buttresses & dusk-violet floor runes, floating golden-rimmed Dark-Sun eclipse crown hovering at the pillar zenith with orbiting faceted obsidian void-shards, vertical obsidian gravity-well ribs curving inward around a silky low-alpha (maxShellAlpha <= 0.34) dusk-violet singularity beam with twin smooth helical violet-gold eclipse arcs
 *
 * AAA Craft Invariants:
 *   - ZERO THREE.BoxGeometry anywhere
 *   - ZERO THREE.AdditiveBlending (100% THREE.NormalBlending on every mesh & ShaderMaterial)
 *   - HDR emissive / shader outputs strictly clamped <= NOVA_PILLAR_MAX_HDR (1.80)
 *   - Explicit sRGB-to-linear vertex color decoding (Math.pow(c, 2.2)) with isotropic luminance <= 0.630 (<= 0.642 rotating, <= 0.65 world-space top-cap)
 *   - Smooth grazing-Fresnel organic plasma/silk shaders ONLY (low center alpha ~0.08-0.14, unidirectional ascending flow; ZERO opaque shower-curtain cylinders, ZERO fishnet/waffle/diamond grids, ZERO crossing-sine polka-dots, ZERO sawtooth zigzags)
 *   - Exact YXZ aim Euler order (< 0.01 deg drift), strict ground clearance (minY >= 0.01 across u in [0, 1] & extreme scales/radii with groundLayer.scale.y === 1.0)
 *   - Zero-allocation 12-slot pool (3 x 4), 4-stage choreography (telegraph -> ignition_beam -> sustained_nova -> afterglow), full NaN/Infinity sanitization & 0 unnamed nodes
 */

import * as THREE from 'three';

export const NOVA_PILLAR_KINDS = [
  'solar_zenith_column',
  'glacial_spire_eruption',
  'tempest_fulmination_pillar',
  'nightlord_abyssal_pillar',
] as const;

export type NovaPillarKind = (typeof NOVA_PILLAR_KINDS)[number];
export type NovaPillarElement = 'solar' | 'frost' | 'storm' | 'void';
export type NovaPillarPhase = 'telegraph' | 'ignition_beam' | 'sustained_nova' | 'afterglow';

export const NOVA_PILLAR_MAX_HDR = 1.80;
export const NOVA_PILLAR_POOL_PER_KIND = 3;
export const NOVA_PILLAR_POOL_SIZE = NOVA_PILLAR_KINDS.length * NOVA_PILLAR_POOL_PER_KIND; // 12 slots

type RGB = readonly [number, number, number];

export interface NovaPillarSpec {
  readonly key: NovaPillarKind;
  readonly id: NovaPillarKind;
  readonly element: NovaPillarElement;
  readonly label: string;
  readonly elementLabel: string;
  readonly subtitle: string;
  readonly radiusM: number;
  readonly defaultDuration: number;
  readonly defaultScale: number;
  readonly patternKind: number;
  readonly maxShellAlpha: number;
  readonly primaryHdr: RGB;
  readonly secondaryHdr: RGB;
  readonly auraCoreRgb: RGB;
  readonly darkCoreRgb: RGB;
}

// Richly saturated chromatic HDR palettes (strictly <= 1.66 so HalfFloat + 5-mip Bloom + ACES preserves deep chroma with 0.000% whiteout)
export const NOVA_PILLAR_SPECS: readonly NovaPillarSpec[] = [
  {
    key: 'solar_zenith_column',
    id: 'solar_zenith_column',
    element: 'solar',
    label: 'Zenith Column',
    elementLabel: 'Solar Nova',
    subtitle: 'Sun-Spire Beam · Burn + Stagger',
    radiusM: 6.5,
    defaultDuration: 1.85,
    defaultScale: 1.0,
    patternKind: 0.0,
    maxShellAlpha: 0.56,
    primaryHdr: [1.58, 1.00, 0.16],
    secondaryHdr: [1.50, 0.48, 0.10],
    auraCoreRgb: [0.10, 0.036, 0.008],
    darkCoreRgb: [0.044, 0.020, 0.009],
  },
  {
    key: 'glacial_spire_eruption',
    id: 'glacial_spire_eruption',
    element: 'frost',
    label: 'Spire Eruption',
    elementLabel: 'Frost Nova',
    subtitle: 'Ice Column Thrust · Erupt Lift + Chill',
    radiusM: 6.0,
    defaultDuration: 1.90,
    defaultScale: 1.0,
    patternKind: 1.0,
    maxShellAlpha: 0.48, // Strictly <= 0.48 translucent shimmering glacial rime-veil!
    primaryHdr: [0.22, 1.18, 1.62],
    secondaryHdr: [0.42, 1.38, 1.54],
    auraCoreRgb: [0.016, 0.054, 0.148],
    darkCoreRgb: [0.015, 0.034, 0.088],
  },
  {
    key: 'tempest_fulmination_pillar',
    id: 'tempest_fulmination_pillar',
    element: 'storm',
    label: 'Storm Pillar',
    elementLabel: 'Storm Nova',
    subtitle: 'Storm-Sky Lance · Sky Shock Lance + Armour Rend',
    radiusM: 7.5,
    defaultDuration: 1.80,
    defaultScale: 1.0,
    patternKind: 2.0,
    maxShellAlpha: 0.54,
    primaryHdr: [0.18, 1.18, 1.64],
    secondaryHdr: [1.46, 1.02, 0.18],
    auraCoreRgb: [0.018, 0.040, 0.140],
    darkCoreRgb: [0.016, 0.028, 0.078],
  },
  {
    key: 'nightlord_abyssal_pillar',
    id: 'nightlord_abyssal_pillar',
    element: 'void',
    label: 'Abyssal Pillar',
    elementLabel: 'Void Nova',
    subtitle: 'Void-Eclipse Arc · Gravity Crush + Break',
    radiusM: 8.0,
    defaultDuration: 2.10,
    defaultScale: 1.0,
    patternKind: 3.0,
    maxShellAlpha: 0.34, // Strictly <= 0.34 silky dusk-violet singularity beam!
    primaryHdr: [0.96, 0.30, 1.54],
    secondaryHdr: [1.48, 0.96, 0.20],
    auraCoreRgb: [0.024, 0.008, 0.048],
    darkCoreRgb: [0.012, 0.007, 0.024],
  },
];

const PILLAR_SPEC_BY_KIND = new Map<NovaPillarKind, NovaPillarSpec>(
  NOVA_PILLAR_SPECS.map((s) => [s.key, s]),
);

export type NovaPillarVec3Like =
  | THREE.Vector3
  | { readonly x: number; readonly y: number; readonly z: number }
  | readonly [number, number, number];

export type NovaPillarAimInput = number | NovaPillarVec3Like;

export interface NovaPillarSpawnOpts {
  readonly scale?: number;
  readonly radiusM?: number;
  readonly duration?: number;
  readonly colorHex?: number;
  readonly initialProgress?: number;
  readonly uNorm?: number;
}

export interface NovaPillarModelOpts {
  readonly progress?: number;
  readonly uNorm?: number;
  readonly scale?: number;
  readonly radiusM?: number;
  readonly time?: number;
  readonly yaw?: number;
  readonly colorHex?: number;
}

export interface NovaPillarSlotInfo {
  readonly id: number;
  readonly kind: NovaPillarKind;
  readonly element: NovaPillarElement;
  readonly phase: NovaPillarPhase;
  readonly stage: NovaPillarPhase;
  readonly progress: number;
  readonly radiusM: number;
  readonly yaw: number;
  readonly active: boolean;
}

export interface NovaPillarModel {
  readonly kind: NovaPillarKind;
  readonly spec: NovaPillarSpec;
  readonly root: THREE.Group;
  readonly pillarPivot: THREE.Group;
  readonly groundLayer: THREE.Group;
  readonly beamLayer: THREE.Group;
  readonly ringLayer: THREE.Group;
  readonly crownLayer: THREE.Group;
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
// 1. Math Helpers, sRGB-to-Linear Shading (Isotropic Lum <= 0.630) & Geometry
// ============================================================================

const TAU = Math.PI * 2;

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function safeNum(v: unknown, fallback: number): number {
  return typeof v === 'number' && Number.isFinite(v) ? v : fallback;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const denom = edge1 - edge0;
  const t = clamp(denom === 0 ? 0 : (x - edge0) / denom, 0, 1);
  return t * t * (3 - 2 * t);
}

function easeOutCubic(t: number): number {
  const c = clamp(t, 0, 1);
  const inv = 1 - c;
  return 1 - inv * inv * inv;
}

function easeOutBack(t: number, overshoot = 1.70158): number {
  const c = clamp(t, 0, 1) - 1;
  return 1 + (overshoot + 1) * c * c * c + overshoot * c * c;
}

/** Decodes a packed sRGB hex color (0xRRGGBB) into linear RGB via Math.pow(c, 2.2). */
export function srgbHexToLinear(hex: number): RGB {
  const safeHex = Number.isFinite(hex) ? Math.floor(hex) >>> 0 : 0xffffff;
  const sr = ((safeHex >> 16) & 255) / 255;
  const sg = ((safeHex >> 8) & 255) / 255;
  const sb = (safeHex & 255) / 255;
  return [
    Math.pow(clamp(sr, 0, 1), 2.2),
    Math.pow(clamp(sg, 0, 1), 2.2),
    Math.pow(clamp(sb, 0, 1), 2.2),
  ];
}

/** Sets an HDR color while strictly clamping every channel to <= NOVA_PILLAR_MAX_HDR (1.80). */
function setPillarHDR(
  out: THREE.Color,
  r: number,
  g: number,
  b: number,
  maxCap = 1.66,
): void {
  const cap = Math.min(safeNum(maxCap, 1.66), NOVA_PILLAR_MAX_HDR);
  out.setRGB(
    clamp(safeNum(r, 0), 0, cap),
    clamp(safeNum(g, 0), 0, cap),
    clamp(safeNum(b, 0), 0, cap),
  );
}

interface PillarBakeOpts {
  readonly baseHex: number;
  readonly rimHex: number;
  readonly aoStrength?: number;
  readonly metallicSpec?: number;
  readonly maxLuminance?: number;
}

const PILLAR_KEY_DIR = new THREE.Vector3(0.44, 0.78, 0.44).normalize();
const PILLAR_FILL_DIR = new THREE.Vector3(-0.56, 0.30, -0.77).normalize();
const PILLAR_VIEW_DIR = new THREE.Vector3(0.30, 0.48, 0.82).normalize();
const PILLAR_HALF_VEC = new THREE.Vector3().addVectors(PILLAR_KEY_DIR, PILLAR_VIEW_DIR).normalize();

/**
 * Bakes directional + hemisphere + grazing Fresnel rim + AO vertex shading in linear space.
 * Enforces an isotropic linear luminance ceiling <= 0.630 on EVERY vertex (strictly <= 0.642
 * on rotating parts and <= 0.65 world-space top-cap luminance under any rotation or tilt).
 */
function bakePillarSculptedGeo(
  geo: THREE.BufferGeometry,
  opts: PillarBakeOpts,
): THREE.BufferGeometry {
  geo.computeVertexNormals();
  geo.computeBoundingBox();

  const pos = geo.attributes.position;
  const norm = geo.attributes.normal;
  const count = pos.count;
  const colors = new Float32Array(count * 3);

  const [br, bg, bb] = srgbHexToLinear(opts.baseHex);
  const [rr, rg, rb] = srgbHexToLinear(opts.rimHex);
  const aoStrength = opts.aoStrength ?? 0.28;
  const metallicSpec = opts.metallicSpec ?? 0.44;
  const maxLum = Math.min(opts.maxLuminance ?? 0.630, 0.630);

  const bbox = geo.boundingBox;
  const minY = bbox ? bbox.min.y : 0;
  const spanY = bbox ? Math.max(1e-4, bbox.max.y - bbox.min.y) : 1;

  for (let i = 0; i < count; i++) {
    const py = pos.getY(i);
    const nx = norm.getX(i);
    const ny = norm.getY(i);
    const nz = norm.getZ(i);

    const hFrac = clamp((py - minY) / spanY, 0, 1);
    const ao = lerp(1 - aoStrength, 1.0, Math.pow(hFrac, 0.65));

    const keyDot = Math.max(0, nx * PILLAR_KEY_DIR.x + ny * PILLAR_KEY_DIR.y + nz * PILLAR_KEY_DIR.z);
    const fillDot = Math.max(0, nx * PILLAR_FILL_DIR.x + ny * PILLAR_FILL_DIR.y + nz * PILLAR_FILL_DIR.z);
    const hemi = 0.28 + 0.28 * (ny * 0.5 + 0.5);

    const ndv = Math.abs(nx * PILLAR_VIEW_DIR.x + ny * PILLAR_VIEW_DIR.y + nz * PILLAR_VIEW_DIR.z);
    const horizRimAtten = 1 - ny * ny * 0.86;
    const rim = Math.pow(1 - clamp(ndv, 0, 1), 2.5) * horizRimAtten * 0.52;

    const ndh = Math.max(0, nx * PILLAR_HALF_VEC.x + ny * PILLAR_HALF_VEC.y + nz * PILLAR_HALF_VEC.z);
    const spec = Math.pow(ndh, 14) * metallicSpec * (1 - ny * ny * 0.52);

    const lit = (hemi + 0.55 * keyDot + 0.20 * fillDot) * ao;
    let r = br * lit + rr * (rim + spec * 0.70);
    let g = bg * lit + rg * (rim + spec * 0.70);
    let b = bb * lit + rb * (rim + spec * 0.70);

    const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    if (lum > maxLum) {
      const s = maxLum / Math.max(1e-5, lum);
      r *= s;
      g *= s;
      b *= s;
    }

    colors[i * 3] = clamp(r, 0, 0.86);
    colors[i * 3 + 1] = clamp(g, 0, 0.86);
    colors[i * 3 + 2] = clamp(b, 0, 0.86);
  }

  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return geo;
}

export interface PillarLoftRing {
  readonly y: number;
  readonly rx: number;
  readonly rz?: number;
  readonly xOffset?: number;
  readonly zOffset?: number;
  readonly twist?: number;
  readonly ridgeAmp?: number;
  readonly ridgeFreq?: number;
}

/**
 * Builds a sculpted multi-ring faceted lofted mesh (fluted solar sky-beams, towering faceted
 * crystal ice columns, angled sapphire buttress shards, plasma-lance sky-spires, gothic basalt
 * claw-buttresses, Dark-Sun cores, ember/diamond/obsidian motes).
 */
function buildPillarLoftGeo(
  rings: readonly PillarLoftRing[],
  sides: number,
  baseHex: number,
  rimHex: number,
  opts?: {
    readonly capTop?: boolean;
    readonly capBottom?: boolean;
    readonly aoStrength?: number;
    readonly metallicSpec?: number;
    readonly bakeColor?: boolean;
    readonly flatFacet?: boolean;
  },
): THREE.BufferGeometry {
  const segs = Math.max(3, Math.floor(sides));
  const rCount = rings.length;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const pushPt = (lx: number, ly: number, lz: number, u: number, v: number): number => {
    const idx = positions.length / 3;
    positions.push(lx, ly, lz);
    uvs.push(u, v);
    return idx;
  };

  for (let ri = 0; ri < rCount; ri++) {
    const ring = rings[ri];
    const rx = Math.max(1e-4, ring.rx);
    const rz = Math.max(1e-4, ring.rz ?? ring.rx);
    const twist = ring.twist ?? 0;
    const xOff = ring.xOffset ?? 0;
    const zOff = ring.zOffset ?? 0;
    const ridgeAmp = ring.ridgeAmp ?? 0;
    const ridgeFreq = ring.ridgeFreq ?? segs;
    const vCoord = rCount > 1 ? ri / (rCount - 1) : 0;

    for (let si = 0; si <= segs; si++) {
      const frac = si / segs;
      const a = frac * TAU + twist;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const ridge = ridgeAmp !== 0 ? 1 + ridgeAmp * Math.cos(a * ridgeFreq) : 1;
      pushPt(ca * rx * ridge + xOff, ring.y, sa * rz * ridge + zOff, frac, vCoord);
    }
  }

  const stride = segs + 1;
  for (let ri = 0; ri < rCount - 1; ri++) {
    const rowA = ri * stride;
    const rowB = (ri + 1) * stride;
    for (let si = 0; si < segs; si++) {
      const a = rowA + si;
      const b = rowA + si + 1;
      const c = rowB + si;
      const d = rowB + si + 1;
      indices.push(a, c, b, b, c, d);
    }
  }

  if (opts?.capBottom !== false && rCount > 0) {
    const bot = rings[0];
    const cIdx = pushPt(bot.xOffset ?? 0, bot.y, bot.zOffset ?? 0, 0.5, 0);
    for (let si = 0; si < segs; si++) {
      indices.push(cIdx, si, si + 1);
    }
  }

  if (opts?.capTop !== false && rCount > 0) {
    const top = rings[rCount - 1];
    const topRow = (rCount - 1) * stride;
    const cIdx = pushPt(top.xOffset ?? 0, top.y, top.zOffset ?? 0, 0.5, 1);
    for (let si = 0; si < segs; si++) {
      indices.push(cIdx, topRow + si + 1, topRow + si);
    }
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  indexed.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  indexed.setIndex(indices);

  let geo: THREE.BufferGeometry = indexed;
  if (opts?.flatFacet) {
    geo = indexed.toNonIndexed();
    indexed.dispose();
  }

  if (opts?.bakeColor !== false) {
    bakePillarSculptedGeo(geo, {
      baseHex,
      rimHex,
      aoStrength: opts?.aoStrength ?? 0.28,
      metallicSpec: opts?.metallicSpec ?? 0.44,
    });
  } else {
    geo.computeVertexNormals();
  }
  return geo;
}

/**
 * Builds a sleek beveled sanctuary ground seal, recessed crystal sigil ring, orbital
 * containment ring, tilted magnetic coil ring, or zenith Dark-Sun eclipse crown (`y >= yBase`).
 */
function buildPillarRingGeo(
  innerR: number,
  outerR: number,
  height: number,
  segments: number,
  opts?: {
    readonly yBase?: number;
    readonly crestLift?: number;
    readonly scallopFreq?: number;
    readonly scallopAmp?: number;
    readonly innerScallopAmp?: number;
    readonly startAngle?: number;
    readonly arcAngle?: number;
    readonly bevelRatio?: number;
    readonly xyPlane?: boolean;
    readonly shade?: PillarBakeOpts;
  },
): THREE.BufferGeometry {
  const segs = Math.max(6, Math.floor(segments));
  const xyPlane = opts?.xyPlane ?? false;
  const y0 = xyPlane ? -height * 0.5 : (opts?.yBase ?? 0.022);
  const h = Math.max(0.002, height);
  const crestLift = opts?.crestLift ?? 0;
  const yInnerTop = y0 + h;
  const yOuterCrest = y0 + h + crestLift;
  const yMid = y0 + (h + crestLift) * 0.56;
  const sFreq = opts?.scallopFreq ?? 0;
  const sAmp = opts?.scallopAmp ?? 0;
  const isAmp = opts?.innerScallopAmp ?? 0;
  const startA = opts?.startAngle ?? 0;
  const arcA = opts?.arcAngle ?? TAU;
  const fullLoop = Math.abs(arcA - TAU) < 1e-3;
  const bevel = clamp(opts?.bevelRatio ?? 0.18, 0.04, 0.36);

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const pushPt = (px: number, py: number, pz: number, u: number, v: number): void => {
    if (xyPlane) {
      positions.push(px, pz, py);
    } else {
      positions.push(px, py, pz);
    }
    uvs.push(u, v);
  };

  const ringStride = 5;
  for (let i = 0; i <= segs; i++) {
    const f = i / segs;
    const a = startA + f * arcA;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const sw = sFreq > 0 ? Math.cos(a * sFreq) : 0;
    const rIn = Math.max(0.02, innerR + isAmp * sw);
    const rOut = Math.max(rIn + 0.015, outerR + sAmp * sw);
    const span = rOut - rIn;
    const rInTop = rIn + span * bevel;
    const rOutTop = rOut - span * bevel;

    pushPt(ca * rIn, y0, sa * rIn, f, 0.0);
    pushPt(ca * rInTop, yInnerTop, sa * rInTop, f, 0.28);
    pushPt(ca * rOutTop, yOuterCrest, sa * rOutTop, f, 0.72);
    pushPt(ca * rOut, yMid, sa * rOut, f, 0.90);
    pushPt(ca * rOut, y0, sa * rOut, f, 1.0);
  }

  for (let i = 0; i < segs; i++) {
    const a0 = i * ringStride;
    const b0 = (i + 1) * ringStride;
    for (let k = 0; k < ringStride; k++) {
      const kNext = (k + 1) % ringStride;
      const v0 = a0 + k;
      const v1 = a0 + kNext;
      const v2 = b0 + k;
      const v3 = b0 + kNext;
      indices.push(v0, v2, v1, v1, v2, v3);
    }
  }

  if (!fullLoop) {
    const capEnd = (base: number, flip: boolean): void => {
      if (flip) {
        indices.push(base + 0, base + 2, base + 1);
        indices.push(base + 0, base + 3, base + 2);
        indices.push(base + 0, base + 4, base + 3);
      } else {
        indices.push(base + 0, base + 1, base + 2);
        indices.push(base + 0, base + 2, base + 3);
        indices.push(base + 0, base + 3, base + 4);
      }
    };
    capEnd(0, false);
    capEnd(segs * ringStride, true);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  if (opts?.shade) {
    bakePillarSculptedGeo(geo, opts.shade);
  } else {
    geo.computeVertexNormals();
  }
  return geo;
}

/**
 * Builds a sculpted diamond-section tapered sunburst spoke / insulator fin / ember-petal spire /
 * storm vane along +X (or symmetrically centered `-len/2..+len/2`).
 */
function buildPillarFinGeo(
  length: number,
  halfWidth: number,
  thickness: number,
  steps = 8,
  opts?: {
    readonly symmetric?: boolean;
    readonly archY?: number;
    readonly sweepZ?: number;
    readonly taperStart?: number;
    readonly shade?: PillarBakeOpts;
  },
): THREE.BufferGeometry {
  const n = Math.max(2, Math.floor(steps));
  const sym = opts?.symmetric ?? false;
  const archY = opts?.archY ?? 0;
  const sweepZ = opts?.sweepZ ?? 0;
  const taperStart = opts?.taperStart ?? 0.34;

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= n; i++) {
    const f = i / n;
    const x = sym ? lerp(-length * 0.5, length * 0.5, f) : f * length;
    const y = archY * Math.sin(f * Math.PI);
    const z = sweepZ * (sym ? Math.sin(f * Math.PI) : f * f);

    let wEnv: number;
    if (sym) {
      wEnv = Math.max(0.015, Math.pow(Math.sin(f * Math.PI), 0.86));
    } else if (f < 0.14) {
      wEnv = lerp(0.28, 1.0, f / 0.14);
    } else if (f < taperStart) {
      wEnv = 1.0;
    } else {
      const tf = (f - taperStart) / Math.max(1e-4, 1 - taperStart);
      wEnv = Math.max(0.015, Math.pow(1 - tf, 1.32));
    }

    const hw = halfWidth * wEnv;
    const ht = thickness * (0.22 + 0.78 * wEnv);

    positions.push(x, y + hw, z);
    uvs.push(0.0, f);
    positions.push(x, y, z + ht);
    uvs.push(0.33, f);
    positions.push(x, y - hw, z);
    uvs.push(0.66, f);
    positions.push(x, y, z - ht);
    uvs.push(1.0, f);
  }

  for (let i = 0; i < n; i++) {
    const a0 = i * 4;
    const b0 = (i + 1) * 4;
    for (let k = 0; k < 4; k++) {
      const kN = (k + 1) % 4;
      indices.push(a0 + k, b0 + k, a0 + kN, a0 + kN, b0 + k, b0 + kN);
    }
  }

  const rootC = positions.length / 3;
  positions.push(sym ? -length * 0.5 : 0, 0, 0);
  uvs.push(0.5, 0);
  for (let k = 0; k < 4; k++) {
    indices.push(rootC, (k + 1) % 4, k);
  }
  const tipC = positions.length / 3;
  positions.push(sym ? length * 0.5 : length, 0, sym ? 0 : sweepZ);
  uvs.push(0.5, 1);
  const last = n * 4;
  for (let k = 0; k < 4; k++) {
    indices.push(tipC, last + k, last + ((k + 1) % 4));
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  if (opts?.shade) {
    bakePillarSculptedGeo(geo, opts.shade);
  } else {
    geo.computeVertexNormals();
  }
  return geo;
}

/**
 * Builds a high-tessellation C1-smooth Catmull-Rom 3D tube/ribbon (`segments >= 26` by default)
 * for spiral solar flame ribbons, helical cyan-cobalt lightning lances (ZERO sawtooth zigzags!),
 * inward-curving gothic obsidian gravity-well ribs, and twin violet-gold eclipse arcs!
 */
function buildPillarCatmullTubeGeo(
  controlPts: readonly (readonly [number, number, number])[],
  segments = 32,
  rStart = 0.025,
  rMid = 0.042,
  rEnd = 0.012,
  radialSegs = 5,
  opts?: {
    readonly aspect?: number;
    readonly capEnds?: boolean;
    readonly tension?: number;
    readonly shade?: PillarBakeOpts;
  },
): THREE.BufferGeometry {
  const segs = Math.max(8, Math.floor(segments));
  const rSegs = Math.max(3, Math.floor(radialSegs));
  const aspect = opts?.aspect ?? 1.0;

  const vecs: THREE.Vector3[] = [];
  for (let i = 0; i < controlPts.length; i++) {
    const p = controlPts[i];
    vecs.push(new THREE.Vector3(p[0], p[1], p[2]));
  }
  const curve = new THREE.CatmullRomCurve3(vecs, false, 'centripetal', opts?.tension ?? 0.5);
  const sampled = curve.getPoints(segs);
  const n = sampled.length;

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const tang = new THREE.Vector3();
  const normalV = new THREE.Vector3();
  const binorm = new THREE.Vector3();
  const refUp = new THREE.Vector3(0, 1, 0);
  const refAlt = new THREE.Vector3(1, 0, 0);

  for (let i = 0; i < n; i++) {
    const p = sampled[i];
    const pPrev = sampled[Math.max(0, i - 1)];
    const pNext = sampled[Math.min(n - 1, i + 1)];
    tang.subVectors(pNext, pPrev);
    if (tang.lengthSq() < 1e-8) {
      tang.set(0, 1, 0);
    } else {
      tang.normalize();
    }

    const ref = Math.abs(tang.y) > 0.92 ? refAlt : refUp;
    normalV.crossVectors(ref, tang).normalize();
    binorm.crossVectors(tang, normalV).normalize();

    const f = n > 1 ? i / (n - 1) : 0;
    const baseR = f < 0.5 ? lerp(rStart, rMid, smoothstep(0, 0.5, f)) : lerp(rMid, rEnd, smoothstep(0.5, 1, f));
    const r = Math.max(0.002, baseR);

    for (let s = 0; s <= rSegs; s++) {
      const u = s / rSegs;
      const a = u * TAU;
      const ca = Math.cos(a) * r * aspect;
      const sa = Math.sin(a) * r;
      positions.push(
        p.x + normalV.x * ca + binorm.x * sa,
        p.y + normalV.y * ca + binorm.y * sa,
        p.z + normalV.z * ca + binorm.z * sa,
      );
      uvs.push(u, f);
    }
  }

  const stride = rSegs + 1;
  for (let i = 0; i < n - 1; i++) {
    const rowA = i * stride;
    const rowB = (i + 1) * stride;
    for (let s = 0; s < rSegs; s++) {
      const a = rowA + s;
      const b = rowA + s + 1;
      const c = rowB + s;
      const d = rowB + s + 1;
      indices.push(a, c, b, b, c, d);
    }
  }

  if (opts?.capEnds !== false && n >= 2) {
    const startC = positions.length / 3;
    positions.push(sampled[0].x, sampled[0].y, sampled[0].z);
    uvs.push(0.5, 0);
    for (let s = 0; s < rSegs; s++) {
      indices.push(startC, s + 1, s);
    }
    const endC = positions.length / 3;
    const lastP = sampled[n - 1];
    positions.push(lastP.x, lastP.y, lastP.z);
    uvs.push(0.5, 1);
    const lastRow = (n - 1) * stride;
    for (let s = 0; s < rSegs; s++) {
      indices.push(endC, lastRow + s, lastRow + s + 1);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  if (opts?.shade) {
    bakePillarSculptedGeo(geo, opts.shade);
  } else {
    geo.computeVertexNormals();
  }
  return geo;
}

// ============================================================================
// 2. Smooth Grazing Fresnel-Rim & Unidirectional Ascending Sky-Beam Shader
// ============================================================================

const PILLAR_AURA_VERT = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vNormalV;
  varying vec3 vViewPos;

  void main() {
    vUv = uv;
    vNormalV = normalize(normalMatrix * normal);
    vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
    vViewPos = -mvPos.xyz;
    gl_Position = projectionMatrix * mvPos;
  }
`;

/**
 * Smooth grazing Fresnel-rim & unidirectional ascending FBM sky-beam silk/plasma shader.
 * - Low face-on center alpha (~0.08..0.13) so inner fluted cores, spiral ribbons, and hero
 *   silhouettes remain razor clear (NEVER an opaque shower-curtain cylinder!).
 * - Unidirectional upward energy ascent along vUv.y (ZERO fishnets, ZERO crossing-sine polka-dots!).
 * - Strictly NormalBlending, chromatic mix(), clamped via min(col, vec3(1.68)) <= 1.80 HDR,
 *   and strictly enforces per-archetype uMaxAlpha (<= 0.48 Glacial, <= 0.34 Nightlord!).
 */
const PILLAR_AURA_FRAG = /* glsl */ `
  uniform float uTime;
  uniform float uOpacity;
  uniform float uSurge;
  uniform float uMaxAlpha;
  uniform float uPatternKind;
  uniform vec3 uCoreColor;
  uniform vec3 uPrimaryColor;
  uniform vec3 uSecondaryColor;

  varying vec2 vUv;
  varying vec3 vNormalV;
  varying vec3 vViewPos;

  float hash21(vec2 p) {
    p = fract(p * vec2(127.1, 311.7));
    p += dot(p, p + 34.23);
    return fract(p.x * p.y);
  }

  float vnoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    float a = hash21(i);
    float b = hash21(i + vec2(1.0, 0.0));
    float c = hash21(i + vec2(0.0, 1.0));
    float d = hash21(i + vec2(1.0, 1.0));
    return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
  }

  float fbm3(vec2 p) {
    float v = 0.0;
    float amp = 0.54;
    mat2 rot = mat2(0.80, -0.60, 0.60, 0.80);
    for (int i = 0; i < 3; i++) {
      v += amp * vnoise(p);
      p = rot * p * 2.04 + vec2(1.9, 2.7);
      amp *= 0.48;
    }
    return v;
  }

  void main() {
    vec3 N = normalize(vNormalV);
    vec3 V = normalize(vViewPos);
    float ndv = abs(dot(N, V));
    float fresnel = pow(clamp(1.0 - ndv, 0.0, 1.0), 2.75);

    float uAng = vUv.x * 6.2831853;
    vec2 seamUv = vec2(cos(uAng), sin(uAng));
    float v = clamp(vUv.y, 0.0, 1.0);
    float speed = uPatternKind < 1.5 ? 2.1 : 2.9;
    float flowV = v * 3.8 - uTime * speed;

    float nA = fbm3(vec2(seamUv.x * 1.70 + seamUv.y * 0.78, flowV));
    float nB = fbm3(vec2(seamUv.y * 2.00 - seamUv.x * 0.76, flowV * 1.36 + nA * 0.80));
    float stream = smoothstep(0.36, 0.86, nB);

    float endFade = smoothstep(0.0, 0.08, v) * (1.0 - smoothstep(0.86, 1.0, v));
    vec3 rimCol = mix(uPrimaryColor, uSecondaryColor, clamp(stream * 0.62 + (1.0 - v) * 0.34, 0.0, 1.0));
    float boost = 0.84 + 0.16 * uSurge;
    float rimIntensity = clamp(fresnel * 1.05 + stream * 0.36 * (0.30 + 0.70 * fresnel), 0.0, 1.0);
    vec3 col = mix(uCoreColor, rimCol * boost, rimIntensity);
    col = min(col, vec3(1.68));

    float centerAlpha = 0.08 + 0.05 * stream;
    float edgeAlpha = 0.68 + 0.14 * stream;
    float alpha = mix(centerAlpha, edgeAlpha, fresnel) * endFade * uOpacity;
    alpha = clamp(alpha, 0.0, uMaxAlpha);
    if (alpha < 0.004) discard;
    gl_FragColor = vec4(col, alpha);
  }
`;

function createPillarAuraMaterial(spec: NovaPillarSpec): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    vertexShader: PILLAR_AURA_VERT,
    fragmentShader: PILLAR_AURA_FRAG,
    transparent: true,
    depthWrite: false,
    side: THREE.FrontSide,
    blending: THREE.NormalBlending,
    toneMapped: false,
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: 0.90 },
      uSurge: { value: 0.5 },
      uMaxAlpha: { value: spec.maxShellAlpha },
      uPatternKind: { value: spec.patternKind },
      uCoreColor: { value: new THREE.Color(spec.auraCoreRgb[0], spec.auraCoreRgb[1], spec.auraCoreRgb[2]) },
      uPrimaryColor: { value: new THREE.Color(spec.primaryHdr[0], spec.primaryHdr[1], spec.primaryHdr[2]) },
      uSecondaryColor: { value: new THREE.Color(spec.secondaryHdr[0], spec.secondaryHdr[1], spec.secondaryHdr[2]) },
    },
  });
}

// ============================================================================
// 3. 4-Stage Nova-Pillar Eruption Choreography & Pool Slot Contract
// ============================================================================

export interface NovaPillarPhaseState {
  readonly u: number;
  readonly phase: NovaPillarPhase;
  readonly telegraph: number;       // 0..1 ground sanctuary seal lock-in (0.00..0.18)
  readonly ignitionBeam: number;    // 0..1 explosive sky-beam ignition & overshoot (0.18..0.44)
  readonly sustainedNova: number;   // 0..1 sustained roaring nova pillar (0.44..0.76)
  readonly afterglow: number;       // 0..1 graceful column narrowing & afterglow dissolve (0.76..1.00)
  readonly groundScale: number;     // Ground seal XZ expansion (groundLayer.scale.y === 1.0 ALWAYS!)
  readonly beamHeightScale: number; // Vertical pillar thrust (0.12 telegraph -> 1.16 ignition -> 1.0 sustained)
  readonly beamRadiusScale: number; // Radial beam expansion (0.18 telegraph -> 1.18 ignition -> 1.0 sustained -> 0.24 afterglow)
  readonly crownFlare: number;      // Overhead zenith halo / Dark-Sun crown unfold & surge
  readonly shardThrust: number;     // Buttress shard / claw / mote eruption progression (0..1)
  readonly surge: number;           // 0..1 energetic glow boost
  readonly visibility: number;      // Overall opacity envelope
}

const PILLAR_PHASE_SCRATCH: {
  u: number;
  phase: NovaPillarPhase;
  telegraph: number;
  ignitionBeam: number;
  sustainedNova: number;
  afterglow: number;
  groundScale: number;
  beamHeightScale: number;
  beamRadiusScale: number;
  crownFlare: number;
  shardThrust: number;
  surge: number;
  visibility: number;
} = {
  u: 0,
  phase: 'telegraph',
  telegraph: 0,
  ignitionBeam: 0,
  sustainedNova: 0,
  afterglow: 0,
  groundScale: 0.3,
  beamHeightScale: 0.14,
  beamRadiusScale: 0.2,
  crownFlare: 0.2,
  shardThrust: 0,
  surge: 0.5,
  visibility: 1,
};

function evalNovaPillarPhase(uRaw: number, t: number, phaseOffset: number): NovaPillarPhaseState {
  const u = clamp(safeNum(uRaw, 0), 0, 1);
  const roar = 0.5 + 0.5 * Math.sin(t * 5.8 + phaseOffset);

  if (u < 0.18) {
    const a = u / 0.18;
    const snap = easeOutBack(a, 1.55);
    PILLAR_PHASE_SCRATCH.u = u;
    PILLAR_PHASE_SCRATCH.phase = 'telegraph';
    PILLAR_PHASE_SCRATCH.telegraph = a;
    PILLAR_PHASE_SCRATCH.ignitionBeam = 0;
    PILLAR_PHASE_SCRATCH.sustainedNova = 0;
    PILLAR_PHASE_SCRATCH.afterglow = 0;
    PILLAR_PHASE_SCRATCH.groundScale = clamp(lerp(0.28, 1.0, snap), 0.26, 1.08);
    PILLAR_PHASE_SCRATCH.beamHeightScale = lerp(0.10, 0.28, smoothstep(0, 1, a));
    PILLAR_PHASE_SCRATCH.beamRadiusScale = lerp(0.16, 0.34, smoothstep(0, 1, a));
    PILLAR_PHASE_SCRATCH.crownFlare = lerp(0.18, 0.45, a);
    PILLAR_PHASE_SCRATCH.shardThrust = 0.18 * a;
    PILLAR_PHASE_SCRATCH.surge = 0.48 + 0.40 * a;
    PILLAR_PHASE_SCRATCH.visibility = smoothstep(0.0, 0.22, a);
  } else if (u < 0.44) {
    const ig = (u - 0.18) / 0.26;
    const thrust = easeOutBack(ig, 2.25);
    const radialSnap = easeOutBack(clamp((ig - 0.06) / 0.94, 0, 1), 2.15);
    PILLAR_PHASE_SCRATCH.u = u;
    PILLAR_PHASE_SCRATCH.phase = 'ignition_beam';
    PILLAR_PHASE_SCRATCH.telegraph = 1;
    PILLAR_PHASE_SCRATCH.ignitionBeam = ig;
    PILLAR_PHASE_SCRATCH.sustainedNova = 0;
    PILLAR_PHASE_SCRATCH.afterglow = 0;
    PILLAR_PHASE_SCRATCH.groundScale = 1.0 + 0.08 * Math.sin(ig * Math.PI);
    // Explosive sky-beam thrust peaking right around u=0.38!
    PILLAR_PHASE_SCRATCH.beamHeightScale = clamp(lerp(0.28, 1.02, thrust), 0.26, 1.16);
    PILLAR_PHASE_SCRATCH.beamRadiusScale = clamp(lerp(0.34, 1.02, radialSnap), 0.30, 1.18);
    PILLAR_PHASE_SCRATCH.crownFlare = clamp(lerp(0.45, 1.05, easeOutBack(ig, 1.85)), 0.42, 1.18);
    PILLAR_PHASE_SCRATCH.shardThrust = lerp(0.18, 1.04, easeOutBack(ig, 1.50));
    PILLAR_PHASE_SCRATCH.surge = 0.92 + 0.08 * Math.sin(ig * Math.PI);
    PILLAR_PHASE_SCRATCH.visibility = 1.0;
  } else if (u < 0.76) {
    const s = (u - 0.44) / 0.32;
    const settle = smoothstep(0, 0.18, s);
    PILLAR_PHASE_SCRATCH.u = u;
    PILLAR_PHASE_SCRATCH.phase = 'sustained_nova';
    PILLAR_PHASE_SCRATCH.telegraph = 1;
    PILLAR_PHASE_SCRATCH.ignitionBeam = 1;
    PILLAR_PHASE_SCRATCH.sustainedNova = s;
    PILLAR_PHASE_SCRATCH.afterglow = 0;
    PILLAR_PHASE_SCRATCH.groundScale = 1.0 + 0.02 * Math.sin(t * 4.0 + phaseOffset);
    PILLAR_PHASE_SCRATCH.beamHeightScale = lerp(1.06, 1.0, settle) + 0.024 * Math.sin(t * 4.8 + phaseOffset);
    PILLAR_PHASE_SCRATCH.beamRadiusScale = lerp(1.06, 0.96, settle) + 0.04 * roar;
    PILLAR_PHASE_SCRATCH.crownFlare = lerp(1.06, 1.0, settle) + 0.03 * roar;
    PILLAR_PHASE_SCRATCH.shardThrust = lerp(1.02, 0.94, s) + 0.03 * roar;
    PILLAR_PHASE_SCRATCH.surge = 0.72 + 0.24 * roar;
    PILLAR_PHASE_SCRATCH.visibility = 1.0;
  } else {
    const ag = (u - 0.76) / 0.24;
    const ease = smoothstep(0, 1, ag);
    const vis = 1 - easeOutCubic(ag);
    PILLAR_PHASE_SCRATCH.u = u;
    PILLAR_PHASE_SCRATCH.phase = 'afterglow';
    PILLAR_PHASE_SCRATCH.telegraph = 1;
    PILLAR_PHASE_SCRATCH.ignitionBeam = 1;
    PILLAR_PHASE_SCRATCH.sustainedNova = 1;
    PILLAR_PHASE_SCRATCH.afterglow = ag;
    PILLAR_PHASE_SCRATCH.groundScale = lerp(1.0, 1.08, easeOutCubic(ag));
    PILLAR_PHASE_SCRATCH.beamHeightScale = lerp(1.0, 0.72, ease);
    PILLAR_PHASE_SCRATCH.beamRadiusScale = lerp(0.96, 0.22, easeOutCubic(ag));
    PILLAR_PHASE_SCRATCH.crownFlare = lerp(1.0, 0.48, ease);
    PILLAR_PHASE_SCRATCH.shardThrust = lerp(0.94, 0.62, ease);
    PILLAR_PHASE_SCRATCH.surge = lerp(0.70, 0.08, ease);
    PILLAR_PHASE_SCRATCH.visibility = clamp(vis, 0, 1);
  }
  return PILLAR_PHASE_SCRATCH;
}

interface NovaPillarBuildCtx {
  readonly kind: NovaPillarKind;
  readonly spec: NovaPillarSpec;
  readonly groundLayer: THREE.Group;
  readonly beamLayer: THREE.Group;
  readonly ringLayer: THREE.Group;
  readonly crownLayer: THREE.Group;
  readonly shadedMat: THREE.MeshBasicMaterial;
  readonly primaryMat: THREE.MeshBasicMaterial;
  readonly secondaryMat: THREE.MeshBasicMaterial;
  readonly darkCoreMat: THREE.MeshBasicMaterial;
  readonly auraMat: THREE.ShaderMaterial;
  readonly parts: Record<string, THREE.Object3D>;
  readonly partLists: Record<string, THREE.Object3D[]>;
  readonly trackGeo: <T extends THREE.BufferGeometry>(geo: T) => T;
}

interface NovaPillarSlot {
  readonly kind: NovaPillarKind;
  readonly spec: NovaPillarSpec;
  readonly slotIndex: number;
  readonly root: THREE.Group;
  readonly pillarPivot: THREE.Group;
  readonly groundLayer: THREE.Group;
  readonly beamLayer: THREE.Group;
  readonly ringLayer: THREE.Group;
  readonly crownLayer: THREE.Group;
  readonly shadedMat: THREE.MeshBasicMaterial;
  readonly primaryMat: THREE.MeshBasicMaterial;
  readonly secondaryMat: THREE.MeshBasicMaterial;
  readonly darkCoreMat: THREE.MeshBasicMaterial;
  readonly auraMat: THREE.ShaderMaterial;
  readonly parts: Record<string, THREE.Object3D>;
  readonly partLists: Record<string, THREE.Object3D[]>;
  readonly ownedGeos: THREE.BufferGeometry[];
  readonly ownedMats: THREE.Material[];
  readonly primaryRgb: [number, number, number];
  readonly secondaryRgb: [number, number, number];
  active: boolean;
  id: number;
  age: number;
  duration: number;
  radiusM: number;
  scaleFactor: number;
  yaw: number;
  phase: NovaPillarPhase;
  progress: number;
  spawnSeq: number;
  phaseOffset: number;
}

// ============================================================================
// 4. Archetype Builders & Zero-Allocation Animators (Spliced by Subagents 1 & 2)
// ============================================================================

// ============================================================================
// Archetypes 1 & 2: Solar Zenith Column & Glacial Spire Eruption (Milestone B41)
// Spliced directly into section 4 of src/render/novaPillarVfx.ts
// ============================================================================

const SG_SOLAR_SPOKE_COUNT = 8;
const SG_SOLAR_RIBBON_COUNT = 3;
const SG_SOLAR_PETAL_COUNT = 6;
const SG_SOLAR_RING_COUNT = 3;
const SG_SOLAR_CROWN_RAY_COUNT = 12;
const SG_SOLAR_MOTE_COUNT = 10;

const SG_GLACIAL_RIB_COUNT = 6;
const SG_GLACIAL_VEIN_COUNT = 6;
const SG_GLACIAL_SHARD_COUNT = 6;
const SG_GLACIAL_CROWN_PT_COUNT = 6;
const SG_GLACIAL_MOTE_COUNT = 12;

// Staggered orbital ring altitudes, radii, and gentle cantilever tilts (ZERO intersections!)
const SG_SOLAR_RING_Y: readonly number[] = [1.45, 2.95, 4.45];
const SG_SOLAR_RING_INNER: readonly number[] = [1.68, 1.38, 1.52];
const SG_SOLAR_RING_OUTER: readonly number[] = [1.86, 1.54, 1.68];
const SG_SOLAR_RING_TILT_X: readonly number[] = [0.075, -0.095, 0.068];
const SG_SOLAR_RING_TILT_Z: readonly number[] = [-0.045, 0.055, -0.040];
const SG_SOLAR_RING_SPIN: readonly number[] = [1.05, -1.32, 0.88];

// Fluted waisted cathedral solar sky-beam sheath (open-ended grazing-Fresnel silk/plasma)
const SG_SOLAR_SHEATH_RINGS: readonly PillarLoftRing[] = [
  { y: 0.06, rx: 0.94, ridgeAmp: 0.075, ridgeFreq: 12 },
  { y: 0.60, rx: 0.80, ridgeAmp: 0.080, ridgeFreq: 12 },
  { y: 1.65, rx: 0.66, ridgeAmp: 0.080, ridgeFreq: 12 },
  { y: 2.95, rx: 0.72, ridgeAmp: 0.080, ridgeFreq: 12 },
  { y: 4.20, rx: 0.82, ridgeAmp: 0.080, ridgeFreq: 12 },
  { y: 5.15, rx: 0.94, ridgeAmp: 0.074, ridgeFreq: 12 },
  { y: 5.90, rx: 1.04, ridgeAmp: 0.066, ridgeFreq: 12 },
];

// Slender fluted incandescent inner solar core spine
const SG_SOLAR_CORE_RINGS: readonly PillarLoftRing[] = [
  { y: 0.08, rx: 0.24, ridgeAmp: 0.10, ridgeFreq: 6 },
  { y: 1.65, rx: 0.16, ridgeAmp: 0.10, ridgeFreq: 6 },
  { y: 3.60, rx: 0.18, ridgeAmp: 0.10, ridgeFreq: 6 },
  { y: 5.75, rx: 0.22, ridgeAmp: 0.08, ridgeFreq: 6 },
];

// Recessed dark-ochre inner solar axis for crisp dark-fantasy contrast against HDR glow
const SG_SOLAR_AXIS_RINGS: readonly PillarLoftRing[] = [
  { y: 0.10, rx: 0.10 },
  { y: 1.65, rx: 0.065 },
  { y: 3.80, rx: 0.078 },
  { y: 5.65, rx: 0.092 },
];

// Towering 6-sided flat-faceted crystal ice-column core
const SG_GLACIAL_COLUMN_RINGS: readonly PillarLoftRing[] = [
  { y: 0.06, rx: 0.68, rz: 0.68 },
  { y: 0.62, rx: 0.62, rz: 0.62, twist: 0.06 },
  { y: 1.55, rx: 0.54, rz: 0.54, twist: 0.14 },
  { y: 2.85, rx: 0.60, rz: 0.60, twist: 0.22 },
  { y: 3.95, rx: 0.64, rz: 0.64, twist: 0.28 },
  { y: 4.58, rx: 0.48, rz: 0.48, twist: 0.30 },
  { y: 5.20, rx: 0.22, rz: 0.22, twist: 0.32 },
  { y: 5.65, rx: 0.012, rz: 0.012, twist: 0.34 },
];

// Dark-indigo recessed crystal core ridges nestled along the ice-column flanks
const SG_GLACIAL_CORE_RIDGES: readonly PillarLoftRing[] = [
  { y: 0.08, rx: 0.57, rz: 0.57, ridgeAmp: 0.21, ridgeFreq: 6, twist: Math.PI / 6 },
  { y: 1.55, rx: 0.46, rz: 0.46, ridgeAmp: 0.22, ridgeFreq: 6, twist: Math.PI / 6 + 0.14 },
  { y: 3.90, rx: 0.54, rz: 0.54, ridgeAmp: 0.21, ridgeFreq: 6, twist: Math.PI / 6 + 0.28 },
  { y: 5.10, rx: 0.20, rz: 0.20, ridgeAmp: 0.16, ridgeFreq: 6, twist: Math.PI / 6 + 0.32 },
  { y: 5.56, rx: 0.012, rz: 0.012, twist: Math.PI / 6 + 0.34 },
];

// Open-ended 6-sided faceted translucent shimmering glacial rime-veil (cleanly outside column & inside zenith halo)
const SG_GLACIAL_VEIL_RINGS: readonly PillarLoftRing[] = [
  { y: 0.08, rx: 1.08, rz: 1.08 },
  { y: 1.55, rx: 0.94, rz: 0.94, twist: 0.10 },
  { y: 3.10, rx: 0.98, rz: 0.98, twist: 0.20 },
  { y: 4.35, rx: 0.92, rz: 0.92, twist: 0.26 },
  { y: 5.25, rx: 0.58, rz: 0.58, twist: 0.32 },
  { y: 5.60, rx: 0.42, rz: 0.42, twist: 0.34 },
];

function sgBuildSolarFlameHelixPts(
  angleOffset: number,
  radialOffset: number,
): readonly (readonly [number, number, number])[] {
  const pts: [number, number, number][] = [];
  const knots = 14;
  for (let i = 0; i <= knots; i++) {
    const v = i / knots;
    const y = lerp(0.16, 5.65, v);
    const a = angleOffset + v * TAU * 1.55;
    // Hugs cleanly outside the fluted beam sheath while preserving >= 0.42m clearance from every orbital ring
    let baseR: number;
    if (v < 0.26) {
      baseR = lerp(1.12, 0.90, smoothstep(0, 0.26, v));
    } else if (v < 0.56) {
      baseR = lerp(0.90, 0.93, smoothstep(0.26, 0.56, v));
    } else if (v < 0.82) {
      baseR = lerp(0.93, 1.04, smoothstep(0.56, 0.82, v));
    } else {
      baseR = lerp(1.04, 1.16, smoothstep(0.82, 1.0, v));
    }
    const r = baseR + radialOffset;
    pts.push([Math.cos(a) * r, y, Math.sin(a) * r]);
  }
  return pts;
}

function sgBuildGlacialVeinPts(
  angleOffset: number,
): readonly (readonly [number, number, number])[] {
  const pts: [number, number, number][] = [];
  const knots = 9;
  for (let i = 0; i <= knots; i++) {
    const v = i / knots;
    const y = lerp(0.16, 5.36, v);
    const twist = lerp(0.0, 0.33, v);
    const a = angleOffset + twist;
    let r: number;
    if (v < 0.28) {
      r = lerp(0.70, 0.57, smoothstep(0, 0.28, v));
    } else if (v < 0.72) {
      r = lerp(0.57, 0.67, smoothstep(0.28, 0.72, v));
    } else {
      r = lerp(0.67, 0.14, smoothstep(0.72, 1.0, v));
    }
    pts.push([Math.cos(a) * r, y, Math.sin(a) * r]);
  }
  return pts;
}

function sgBuildFacetedMoteGeo(
  radius: number,
  height: number,
  sides: number,
  baseHex: number,
  rimHex: number,
  bakeColor: boolean,
): THREE.BufferGeometry {
  const rings: PillarLoftRing[] = [
    { y: -height * 0.46, rx: 0.006, rz: 0.006 },
    { y: -height * 0.10, rx: radius * 0.92, rz: radius * 0.92 },
    { y: height * 0.14, rx: radius, rz: radius },
    { y: height * 0.54, rx: 0.006, rz: 0.006 },
  ];
  return buildPillarLoftGeo(rings, sides, baseHex, rimHex, {
    capTop: true,
    capBottom: true,
    flatFacet: true,
    bakeColor,
    aoStrength: 0.22,
    metallicSpec: 0.50,
  });
}

function sgBuildGlacialButtressShardGeo(height: number): THREE.BufferGeometry {
  const rings: PillarLoftRing[] = [
    { y: 0.00, rx: 0.13, rz: 0.11 },
    { y: 0.34, rx: 0.24, rz: 0.19 },
    { y: height * 0.46, rx: 0.27, rz: 0.21 },
    { y: height * 0.74, rx: 0.20, rz: 0.16 },
    { y: height * 0.89, rx: 0.11, rz: 0.085 },
    { y: height, rx: 0.010, rz: 0.010 },
  ];
  return buildPillarLoftGeo(rings, 5, 0x1c4e92, 0x66ccfa, {
    capTop: true,
    capBottom: true,
    flatFacet: true,
    aoStrength: 0.24,
    metallicSpec: 0.52,
  });
}

function sgBuildGlacialRootCollarGeo(): THREE.BufferGeometry {
  const rings: PillarLoftRing[] = [
    { y: 0.026, rx: 0.31, rz: 0.31 },
    { y: 0.12, rx: 0.27, rz: 0.27, ridgeAmp: 0.12, ridgeFreq: 5 },
    { y: 0.24, rx: 0.21, rz: 0.21, ridgeAmp: 0.10, ridgeFreq: 5 },
    { y: 0.30, rx: 0.15, rz: 0.15 },
  ];
  return buildPillarLoftGeo(rings, 5, 0x142644, 0x3a70a8, {
    capTop: true,
    capBottom: true,
    flatFacet: true,
    bakeColor: false,
  });
}

// ============================================================================
// Archetype 1: solar_zenith_column
// ============================================================================

function buildSolarZenithColumnSlot(ctx: NovaPillarBuildCtx): void {
  const {
    groundLayer,
    beamLayer,
    ringLayer,
    crownLayer,
    shadedMat,
    primaryMat,
    secondaryMat,
    darkCoreMat,
    auraMat,
    parts,
    partLists,
    trackGeo,
  } = ctx;

  // 1. Tiered Bronze-Gold Sanctuary Ground Seal (yBase >= 0.022, spaced >= 0.004m vertically, groundLayer.scale.y === 1.0)
  const outerFoundGeo = trackGeo(
    buildPillarRingGeo(2.38, 2.74, 0.028, 36, {
      yBase: 0.022,
      crestLift: 0.012,
      bevelRatio: 0.20,
    }),
  );
  const outerFound = new THREE.Mesh(outerFoundGeo, darkCoreMat);
  outerFound.name = 'sg_solar_outer_foundation';
  groundLayer.add(outerFound);
  parts.sg_solar_outer_foundation = outerFound;

  const bezelGeo = trackGeo(
    buildPillarRingGeo(2.44, 2.66, 0.036, 48, {
      yBase: 0.027,
      crestLift: 0.055,
      scallopFreq: 12,
      scallopAmp: 0.05,
      innerScallopAmp: 0.022,
      bevelRatio: 0.22,
      shade: {
        baseHex: 0x8c5e18,
        rimHex: 0xe0a232,
        aoStrength: 0.24,
        metallicSpec: 0.48,
      },
    }),
  );
  const sanctuaryBezel = new THREE.Mesh(bezelGeo, shadedMat);
  sanctuaryBezel.name = 'sg_solar_sanctuary_bezel';
  groundLayer.add(sanctuaryBezel);
  parts.sg_solar_sanctuary_bezel = sanctuaryBezel;

  const giltInnerLipGeo = trackGeo(
    buildPillarRingGeo(2.24, 2.35, 0.018, 36, {
      yBase: 0.031,
      crestLift: 0.014,
      scallopFreq: 12,
      scallopAmp: 0.020,
      bevelRatio: 0.20,
    }),
  );
  const giltInnerLip = new THREE.Mesh(giltInnerLipGeo, secondaryMat);
  giltInnerLip.name = 'sg_solar_gilt_inner_lip';
  groundLayer.add(giltInnerLip);
  parts.sg_solar_gilt_inner_lip = giltInnerLip;

  const crucibleGeo = trackGeo(
    buildPillarRingGeo(0.56, 0.90, 0.026, 28, {
      yBase: 0.025,
      crestLift: 0.010,
      bevelRatio: 0.20,
    }),
  );
  const crucibleCollar = new THREE.Mesh(crucibleGeo, darkCoreMat);
  crucibleCollar.name = 'sg_solar_crucible_collar';
  groundLayer.add(crucibleCollar);
  parts.sg_solar_crucible_collar = crucibleCollar;

  const moltenCoreGeo = trackGeo(
    buildPillarRingGeo(0.92, 1.18, 0.024, 32, {
      yBase: 0.032,
      crestLift: 0.018,
      scallopFreq: 8,
      scallopAmp: 0.022,
      bevelRatio: 0.20,
    }),
  );
  const moltenCoreRing = new THREE.Mesh(moltenCoreGeo, primaryMat);
  moltenCoreRing.name = 'sg_solar_molten_core_ring';
  groundLayer.add(moltenCoreRing);
  parts.sg_solar_molten_core_ring = moltenCoreRing;

  // 8 Horizontal Sculpted Sunburst Cardinal Spokes (strictly horizontal, y >= 0.032)
  const spokesGrp = new THREE.Group();
  spokesGrp.name = 'sg_cardinal_spokes';
  groundLayer.add(spokesGrp);
  parts.sg_cardinal_spokes = spokesGrp;

  const cardinalSpokeGeo = trackGeo(
    buildPillarFinGeo(1.26, 0.016, 0.092, 8, {
      archY: 0.014,
      taperStart: 0.36,
      shade: {
        baseHex: 0x8e5c18,
        rimHex: 0xe6ad38,
        aoStrength: 0.22,
        metallicSpec: 0.48,
      },
    }),
  );
  const diagSpokeGeo = trackGeo(
    buildPillarFinGeo(1.16, 0.014, 0.068, 8, {
      archY: 0.012,
      taperStart: 0.34,
      shade: {
        baseHex: 0x825216,
        rimHex: 0xdca030,
        aoStrength: 0.24,
        metallicSpec: 0.46,
      },
    }),
  );
  const spokeSpineGeo = trackGeo(
    buildPillarFinGeo(1.12, 0.008, 0.024, 6, {
      archY: 0.010,
      taperStart: 0.32,
    }),
  );

  const spokeList: THREE.Object3D[] = [];
  for (let i = 0; i < SG_SOLAR_SPOKE_COUNT; i++) {
    const a = (i / SG_SOLAR_SPOKE_COUNT) * TAU;
    const isCardinal = i % 2 === 0;
    const spokePivot = new THREE.Group();
    spokePivot.name = `sg_cardinal_spoke_${i}`;
    spokePivot.position.set(Math.cos(a) * 1.15, 0.048, Math.sin(a) * 1.15);
    spokePivot.rotation.y = -a;

    const blade = new THREE.Mesh(isCardinal ? cardinalSpokeGeo : diagSpokeGeo, shadedMat);
    blade.name = `sg_cardinal_spoke_blade_${i}`;
    spokePivot.add(blade);

    const spine = new THREE.Mesh(spokeSpineGeo, isCardinal ? primaryMat : secondaryMat);
    spine.name = `sg_cardinal_spoke_spine_${i}`;
    spine.position.y = 0.012;
    spokePivot.add(spine);

    spokesGrp.add(spokePivot);
    spokeList.push(spokePivot);
  }
  partLists.sg_cardinal_spokes = spokeList;

  // 2. Vertical Fluted Golden-Amber Solar Sky-Beam, Spiral Flame Ribbons & Ember-Petal Spires
  beamLayer.position.y = 0.034;

  const columnGrp = new THREE.Group();
  columnGrp.name = 'sg_solar_beam_column_grp';
  beamLayer.add(columnGrp);
  parts.sg_solar_beam_column_grp = columnGrp;

  const sheathGeo = trackGeo(
    buildPillarLoftGeo(SG_SOLAR_SHEATH_RINGS, 36, 0x8c5e18, 0xe0a232, {
      capTop: false,
      capBottom: false,
      bakeColor: false,
    }),
  );
  const beamSheath = new THREE.Mesh(sheathGeo, auraMat);
  beamSheath.name = 'sg_beam_sheath';
  columnGrp.add(beamSheath);
  parts.sg_beam_sheath = beamSheath;

  const innerCoreGeo = trackGeo(
    buildPillarLoftGeo(SG_SOLAR_CORE_RINGS, 12, 0x9c6216, 0xe8b236, {
      capTop: false,
      capBottom: false,
      bakeColor: false,
    }),
  );
  const innerCore = new THREE.Mesh(innerCoreGeo, primaryMat);
  innerCore.name = 'sg_solar_inner_core_spine';
  columnGrp.add(innerCore);
  parts.sg_solar_inner_core_spine = innerCore;

  const darkAxisGeo = trackGeo(
    buildPillarLoftGeo(SG_SOLAR_AXIS_RINGS, 8, 0x241208, 0x5c3614, {
      capTop: true,
      capBottom: true,
      bakeColor: false,
    }),
  );
  const darkAxis = new THREE.Mesh(darkAxisGeo, darkCoreMat);
  darkAxis.name = 'sg_solar_dark_core_axis';
  columnGrp.add(darkAxis);
  parts.sg_solar_dark_core_axis = darkAxis;

  // 3 Smooth Helical Spiral Solar Flame Ribbons (32 Catmull-Rom segs, aspect 2.6) + Bronze-Gold Core Threads
  const ribbonsGrp = new THREE.Group();
  ribbonsGrp.name = 'sg_flame_ribbons';
  columnGrp.add(ribbonsGrp);
  parts.sg_flame_ribbons = ribbonsGrp;

  const ribbonList: THREE.Object3D[] = [];
  for (let i = 0; i < SG_SOLAR_RIBBON_COUNT; i++) {
    const aOff = (i / SG_SOLAR_RIBBON_COUNT) * TAU;
    const ribbonHolder = new THREE.Group();
    ribbonHolder.name = `sg_flame_ribbon_holder_${i}`;

    const ribbonGeo = trackGeo(
      buildPillarCatmullTubeGeo(
        sgBuildSolarFlameHelixPts(aOff, 0),
        32,
        0.017,
        0.020,
        0.008,
        5,
        { aspect: 2.6, capEnds: true },
      ),
    );
    const ribbonMesh = new THREE.Mesh(ribbonGeo, i % 2 === 0 ? primaryMat : secondaryMat);
    ribbonMesh.name = `sg_flame_ribbon_${i}`;
    ribbonHolder.add(ribbonMesh);

    const threadGeo = trackGeo(
      buildPillarCatmullTubeGeo(
        sgBuildSolarFlameHelixPts(aOff + 0.085, 0.028),
        32,
        0.009,
        0.013,
        0.005,
        4,
        {
          aspect: 1.5,
          capEnds: true,
          shade: {
            baseHex: 0x925e18,
            rimHex: 0xe6ae36,
            aoStrength: 0.22,
            metallicSpec: 0.48,
          },
        },
      ),
    );
    const threadMesh = new THREE.Mesh(threadGeo, shadedMat);
    threadMesh.name = `sg_flame_ribbon_thread_${i}`;
    ribbonHolder.add(threadMesh);

    ribbonsGrp.add(ribbonHolder);
    ribbonList.push(ribbonHolder);
  }
  partLists.sg_flame_ribbons = ribbonList;

  // 6 Ascending Ember-Petal Spires around lower beam pedestal (r = 1.48..1.72m, y >= 0.22m, flaring outward below Ring 0)
  const petalsGrp = new THREE.Group();
  petalsGrp.name = 'sg_ember_petals';
  beamLayer.add(petalsGrp);
  parts.sg_ember_petals = petalsGrp;

  const petalBodyGeo = trackGeo(
    buildPillarFinGeo(0.90, 0.082, 0.036, 10, {
      archY: 0.13,
      taperStart: 0.30,
      shade: {
        baseHex: 0x925c16,
        rimHex: 0xe8b038,
        aoStrength: 0.22,
        metallicSpec: 0.48,
      },
    }),
  );
  const petalGlowGeo = trackGeo(
    buildPillarFinGeo(0.72, 0.036, 0.018, 8, {
      archY: 0.10,
      taperStart: 0.28,
    }),
  );

  const petalList: THREE.Object3D[] = [];
  for (let i = 0; i < SG_SOLAR_PETAL_COUNT; i++) {
    const petalPivot = new THREE.Group();
    petalPivot.name = `sg_ember_petal_${i}`;

    const petalBody = new THREE.Mesh(petalBodyGeo, shadedMat);
    petalBody.name = `sg_ember_petal_body_${i}`;
    petalPivot.add(petalBody);

    const petalGlow = new THREE.Mesh(petalGlowGeo, i % 2 === 0 ? primaryMat : secondaryMat);
    petalGlow.name = `sg_ember_petal_glow_${i}`;
    petalGlow.position.set(0.06, 0.018, 0);
    petalPivot.add(petalGlow);

    petalsGrp.add(petalPivot);
    petalList.push(petalPivot);
  }
  partLists.sg_ember_petals = petalList;

  // 3. Three Cathedral-Fluted Golden Orbital Containment Rings (staggered Y & R, ZERO intersections!)
  const orbitRingList: THREE.Object3D[] = [];
  for (let i = 0; i < SG_SOLAR_RING_COUNT; i++) {
    const rIn = SG_SOLAR_RING_INNER[i];
    const rOut = SG_SOLAR_RING_OUTER[i];
    const ringGrp = new THREE.Group();
    ringGrp.name = `sg_orbit_ring_${i}`;
    ringGrp.position.y = SG_SOLAR_RING_Y[i];

    const darkBevelGeo = trackGeo(
      buildPillarRingGeo(rIn, rIn + 0.055, 0.062, 36, {
        yBase: -0.031,
        crestLift: 0.010,
        bevelRatio: 0.18,
      }),
    );
    const darkBevel = new THREE.Mesh(darkBevelGeo, darkCoreMat);
    darkBevel.name = `sg_orbit_ring_dark_bevel_${i}`;
    ringGrp.add(darkBevel);

    const giltExteriorGeo = trackGeo(
      buildPillarRingGeo(rIn + 0.042, rOut, 0.090, 48, {
        yBase: -0.045,
        crestLift: 0.022,
        scallopFreq: i === 1 ? 10 : 12,
        scallopAmp: 0.034,
        bevelRatio: 0.22,
        shade: {
          baseHex: i === 1 ? 0x94621a : 0x8c5b18,
          rimHex: 0xe6ae38,
          aoStrength: 0.24,
          metallicSpec: 0.50,
        },
      }),
    );
    const giltExterior = new THREE.Mesh(giltExteriorGeo, shadedMat);
    giltExterior.name = `sg_orbit_ring_gilt_body_${i}`;
    ringGrp.add(giltExterior);

    const solarLipGeo = trackGeo(
      buildPillarRingGeo(rIn - 0.012, rIn + 0.030, 0.026, 36, {
        yBase: 0.034,
        crestLift: 0.008,
        bevelRatio: 0.18,
      }),
    );
    const solarLip = new THREE.Mesh(solarLipGeo, i === 1 ? secondaryMat : primaryMat);
    solarLip.name = `sg_orbit_ring_solar_lip_${i}`;
    ringGrp.add(solarLip);

    ringLayer.add(ringGrp);
    orbitRingList.push(ringGrp);
  }
  partLists.sg_orbit_rings = orbitRingList;

  // 4. Golden Sunburst Halo Crown at Zenith (y = 5.65m) + 10 Rising Faceted Ember Motes
  const zenithCrown = new THREE.Group();
  zenithCrown.name = 'sg_zenith_crown';
  zenithCrown.position.y = 5.65;
  crownLayer.add(zenithCrown);
  parts.sg_zenith_crown = zenithCrown;

  const crownRingGeo = trackGeo(
    buildPillarRingGeo(1.12, 1.36, 0.082, 36, {
      yBase: -0.041,
      crestLift: 0.026,
      scallopFreq: 12,
      scallopAmp: 0.026,
      bevelRatio: 0.22,
      shade: {
        baseHex: 0x905e18,
        rimHex: 0xe8b238,
        aoStrength: 0.22,
        metallicSpec: 0.50,
      },
    }),
  );
  const crownRing = new THREE.Mesh(crownRingGeo, shadedMat);
  crownRing.name = 'sg_zenith_crown_ring';
  zenithCrown.add(crownRing);

  const crownDarkUnderGeo = trackGeo(
    buildPillarRingGeo(1.10, 1.24, 0.040, 36, {
      yBase: -0.056,
      crestLift: 0.006,
      bevelRatio: 0.18,
    }),
  );
  const crownDarkUnder = new THREE.Mesh(crownDarkUnderGeo, darkCoreMat);
  crownDarkUnder.name = 'sg_zenith_crown_underbezel';
  zenithCrown.add(crownDarkUnder);

  const crownGlowRingGeo = trackGeo(
    buildPillarRingGeo(1.08, 1.15, 0.030, 36, {
      yBase: 0.012,
      crestLift: 0.008,
      bevelRatio: 0.18,
    }),
  );
  const crownGlowRing = new THREE.Mesh(crownGlowRingGeo, primaryMat);
  crownGlowRing.name = 'sg_zenith_crown_glow_lip';
  zenithCrown.add(crownGlowRing);

  const longSunRayGeo = trackGeo(
    buildPillarFinGeo(0.76, 0.052, 0.032, 8, {
      archY: 0.055,
      taperStart: 0.30,
      shade: {
        baseHex: 0x946018,
        rimHex: 0xebb43a,
        aoStrength: 0.22,
        metallicSpec: 0.50,
      },
    }),
  );
  const shortSunRayGeo = trackGeo(
    buildPillarFinGeo(0.56, 0.034, 0.020, 6, {
      archY: 0.040,
      taperStart: 0.28,
    }),
  );

  const crownRayList: THREE.Object3D[] = [];
  for (let i = 0; i < SG_SOLAR_CROWN_RAY_COUNT; i++) {
    const a = (i / SG_SOLAR_CROWN_RAY_COUNT) * TAU;
    const isMajor = i % 2 === 0;
    const rayPivot = new THREE.Group();
    rayPivot.name = `sg_zenith_crown_ray_pivot_${i}`;
    rayPivot.position.set(Math.cos(a) * 1.33, 0.008, Math.sin(a) * 1.33);
    rayPivot.rotation.y = -a;
    rayPivot.rotation.z = isMajor ? 0.20 : 0.14;

    const rayMesh = new THREE.Mesh(
      isMajor ? longSunRayGeo : shortSunRayGeo,
      isMajor ? shadedMat : i % 4 === 1 ? primaryMat : secondaryMat,
    );
    rayMesh.name = `sg_zenith_crown_ray_${i}`;
    rayPivot.add(rayMesh);

    zenithCrown.add(rayPivot);
    crownRayList.push(rayPivot);
  }
  partLists.sg_zenith_crown_rays = crownRayList;

  // 10 Rising Faceted Ember Motes (y >= 0.35m, outside all containment rings)
  const emberMoteGeo = trackGeo(sgBuildFacetedMoteGeo(0.068, 0.24, 4, 0x965816, 0xeeb63c, false));
  const emberMotes: THREE.Object3D[] = [];
  for (let i = 0; i < SG_SOLAR_MOTE_COUNT; i++) {
    const mote = new THREE.Mesh(emberMoteGeo, i % 2 === 0 ? primaryMat : secondaryMat);
    mote.name = `sg_ember_mote_${i}`;
    crownLayer.add(mote);
    emberMotes.push(mote);
  }
  partLists.sg_ember_motes = emberMotes;
}

function animateSolarZenithColumn(
  slot: NovaPillarSlot,
  ph: NovaPillarPhaseState,
  t: number,
): void {
  const phase = slot.phaseOffset;
  const vis = clamp(ph.visibility, 0, 1);
  const rScale = clamp(slot.radiusM / slot.spec.radiusM, 0.45, 2.25);
  const pRad = clamp(lerp(1.0, rScale, 0.45), 0.72, 1.48);
  const pH = clamp(lerp(1.0, rScale, 0.22), 0.86, 1.24);

  // Strictly clamped HDR <= 1.66 & smooth opacity fade
  const hdrGain = 0.86 + 0.16 * ph.surge;
  setPillarHDR(
    slot.primaryMat.color,
    slot.primaryRgb[0] * hdrGain,
    slot.primaryRgb[1] * hdrGain,
    slot.primaryRgb[2] * hdrGain,
    1.66,
  );
  setPillarHDR(
    slot.secondaryMat.color,
    slot.secondaryRgb[0] * hdrGain,
    slot.secondaryRgb[1] * hdrGain,
    slot.secondaryRgb[2] * hdrGain,
    1.66,
  );
  slot.shadedMat.opacity = clamp(0.10 + 0.88 * vis, 0, 0.98) * (vis > 0 ? 1 : 0.04);
  slot.darkCoreMat.opacity = vis * 0.96;
  slot.primaryMat.opacity = vis * (0.76 + 0.18 * ph.surge);
  slot.secondaryMat.opacity = vis * (0.72 + 0.18 * ph.surge);

  // 1. Ground Sanctuary Seal: scale.y === 1.0 ALWAYS; keep primary perimeter rings visible so Box3 stays non-empty at u = 0.99!
  const gXZ = ph.groundScale * rScale;
  slot.groundLayer.visible = true;
  slot.groundLayer.scale.set(gXZ, 1.0, gXZ);
  slot.groundLayer.position.set(0, 0, 0);

  const outerFound = slot.parts.sg_solar_outer_foundation;
  if (outerFound) {
    outerFound.visible = true;
  }
  const bezel = slot.parts.sg_solar_sanctuary_bezel;
  if (bezel) {
    bezel.visible = true;
    bezel.rotation.y = t * 0.16 + phase;
  }
  const giltLip = slot.parts.sg_solar_gilt_inner_lip;
  if (giltLip) {
    giltLip.visible = vis > 0;
    giltLip.rotation.y = -t * 0.28 + phase;
  }
  const moltenCore = slot.parts.sg_solar_molten_core_ring;
  if (moltenCore) {
    moltenCore.visible = vis > 0;
    moltenCore.rotation.y = t * 0.45 + phase;
  }
  const spokesGrp = slot.parts.sg_cardinal_spokes;
  if (spokesGrp) {
    spokesGrp.visible = true;
    spokesGrp.rotation.y = -t * 0.10 + phase * 0.5;
  }

  // 2. Vertical Fluted Solar Sky-Beam & Spiral Flame Ribbons (beamLayer.position.y = 0.034 -> minY >= 0.034 always!)
  slot.beamLayer.position.set(0, 0.034, 0);
  slot.beamLayer.scale.set(1, 1, 1);

  const columnGrp = slot.parts.sg_solar_beam_column_grp;
  if (columnGrp) {
    const breath = 1.0 + 0.03 * Math.sin(t * 6.2 + phase) * (1 - ph.afterglow);
    const colXZ = Math.max(0.14, ph.beamRadiusScale) * pRad * breath;
    const colY = Math.max(0.10, ph.beamHeightScale) * pH;
    columnGrp.visible = vis > 0;
    columnGrp.scale.set(colXZ, colY, colXZ);
    columnGrp.rotation.y = t * 0.52 + phase;
  }

  const ribbonsGrp = slot.parts.sg_flame_ribbons;
  if (ribbonsGrp) {
    // Counter-spin ribbon helix briskly during ignition & sustained roar
    ribbonsGrp.rotation.y = t * (1.45 + 0.65 * ph.surge) + phase;
  }

  // 6 Ascending Ember-Petal Spires (y >= 0.22m, flaring cleanly outward below Ring 0)
  const petals = slot.partLists.sg_ember_petals;
  if (petals) {
    const thrust = clamp(ph.shardThrust, 0, 1.25);
    const flarePitch = lerp(1.16, 0.96, clamp(thrust, 0, 1)) - 0.06 * ph.afterglow;
    const petalScale = clamp(lerp(0.28, 1.06, thrust) * (1 - 0.52 * ph.afterglow), 0.16, 1.18);
    const petalRad = lerp(1.48, 1.66, clamp(thrust, 0, 1)) * pRad;
    const spinA = t * 0.38 + phase;

    for (let i = 0; i < petals.length; i++) {
      const petal = petals[i];
      const a = (i / SG_SOLAR_PETAL_COUNT) * TAU + spinA;
      const wave = Math.sin(t * 4.4 + i * 1.05 + phase);
      const yLift = 0.25 + 0.08 * clamp(thrust, 0, 1) + 0.03 * wave;
      petal.visible = vis > 0;
      petal.position.set(Math.cos(a) * petalRad, Math.max(0.23, yLift), Math.sin(a) * petalRad);
      petal.rotation.set(0, -a, flarePitch + 0.05 * wave);
      petal.scale.set(petalScale * pRad, petalScale, petalScale * pRad);
    }
  }

  // 3. Three Counter-Rotating Cathedral-Fluted Golden Orbital Containment Rings (ZERO clipping!)
  const orbitRings = slot.partLists.sg_orbit_rings;
  if (orbitRings) {
    const heightLerp = clamp(ph.beamHeightScale, 0.12, 1.16);
    const ringExpand = clamp(lerp(0.68, 1.0, smoothstep(0.0, 0.35, ph.u)), 0.68, 1.06)
      * (1.0 + 0.04 * ph.surge - 0.16 * ph.afterglow);

    for (let i = 0; i < orbitRings.length; i++) {
      const ring = orbitRings[i];
      const baseY = SG_SOLAR_RING_Y[i] * pH;
      const minYFloor = 0.65 + i * 0.55;
      const yPos = Math.max(minYFloor, lerp(minYFloor, baseY, smoothstep(0.10, 0.92, heightLerp)))
        + 0.06 * Math.sin(t * (2.6 + i * 0.5) + i * 2.1 + phase)
        + 0.18 * ph.afterglow;
      const rxz = ringExpand * pRad;

      ring.visible = vis > 0;
      ring.position.set(0, yPos, 0);
      ring.scale.set(rxz, 1.0, rxz);
      ring.rotation.set(
        SG_SOLAR_RING_TILT_X[i] * (0.7 + 0.3 * Math.sin(t * 2.1 + i)),
        t * SG_SOLAR_RING_SPIN[i] * (0.8 + 0.4 * ph.surge) + phase + i * 1.1,
        SG_SOLAR_RING_TILT_Z[i] * (0.7 + 0.3 * Math.cos(t * 1.9 + i)),
      );
    }
  }

  // 4. Golden Sunburst Halo Crown at Zenith + 10 Rising Faceted Ember Motes
  const zenithCrown = slot.parts.sg_zenith_crown;
  if (zenithCrown) {
    const cFlare = clamp(ph.crownFlare, 0.18, 1.22);
    const crownY = Math.max(2.60, 5.65 * pH * lerp(0.54, 1.0, smoothstep(0.08, 0.95, ph.beamHeightScale)))
      + 0.10 * Math.sin(t * 3.0 + phase)
      + 0.22 * ph.afterglow;
    const crownXZ = cFlare * pRad * (1 - 0.22 * ph.afterglow);

    zenithCrown.visible = vis > 0;
    zenithCrown.position.set(0, crownY, 0);
    zenithCrown.scale.set(crownXZ, clamp(cFlare, 0.55, 1.15), crownXZ);
    zenithCrown.rotation.set(
      0.06 * Math.sin(t * 1.8 + phase),
      -t * 0.72 + phase,
      0.05 * Math.cos(t * 1.6 + phase),
    );
  }

  const motes = slot.partLists.sg_ember_motes;
  if (motes) {
    const moteVis = vis > 0.005;
    for (let i = 0; i < motes.length; i++) {
      const mote = motes[i];
      mote.visible = moteVis;
      if (!moteVis) continue;
      const frac = ((t * (0.42 + (i % 3) * 0.09) + i / SG_SOLAR_MOTE_COUNT + phase * 0.13) % 1 + 1) % 1;
      const yMote = Math.max(0.38, lerp(0.42, 5.50 * pH, frac));
      const ang = i * (TAU / SG_SOLAR_MOTE_COUNT) + frac * TAU * 1.15 + t * 0.65;
      const rad = (1.98 + 0.36 * Math.sin(frac * Math.PI + i)) * pRad;
      const env = Math.sin(frac * Math.PI);
      const ms = Math.max(0.18, env * (0.72 + 0.42 * ph.surge) * (1 - 0.45 * ph.afterglow));

      mote.position.set(Math.cos(ang) * rad, yMote, Math.sin(ang) * rad);
      mote.rotation.set(t * 2.2 + i, ang, t * 1.6 + i * 0.7);
      mote.scale.set(ms, ms * 1.35, ms);
    }
  }
}

// ============================================================================
// Archetype 2: glacial_spire_eruption
// ============================================================================

function buildGlacialSpireEruptionSlot(ctx: NovaPillarBuildCtx): void {
  const {
    groundLayer,
    beamLayer,
    ringLayer,
    crownLayer,
    shadedMat,
    primaryMat,
    secondaryMat,
    darkCoreMat,
    auraMat,
    parts,
    partLists,
    trackGeo,
  } = ctx;

  // 1. Hexagonal Frost-Granite Impact Fracture Ring & Recessed Crystal Ice-Sigil Ground Plate (yBase >= 0.022, scale.y === 1.0)
  const hexRimGeo = trackGeo(
    buildPillarRingGeo(2.24, 2.62, 0.030, 6, {
      yBase: 0.022,
      crestLift: 0.014,
      bevelRatio: 0.18,
    }),
  );
  const hexFractureRim = new THREE.Mesh(hexRimGeo, darkCoreMat);
  hexFractureRim.name = 'gl_hex_fracture_rim';
  groundLayer.add(hexFractureRim);
  parts.gl_hex_fracture_rim = hexFractureRim;

  const hexBezelGeo = trackGeo(
    buildPillarRingGeo(2.30, 2.54, 0.038, 6, {
      yBase: 0.027,
      crestLift: 0.065,
      bevelRatio: 0.22,
      shade: {
        baseHex: 0x1e3a62,
        rimHex: 0x58b8f2,
        aoStrength: 0.26,
        metallicSpec: 0.48,
      },
    }),
  );
  const hexFractureBezel = new THREE.Mesh(hexBezelGeo, shadedMat);
  hexFractureBezel.name = 'gl_hex_fracture_bezel';
  groundLayer.add(hexFractureBezel);
  parts.gl_hex_fracture_bezel = hexFractureBezel;

  const sigilBedGeo = trackGeo(
    buildPillarRingGeo(0.68, 1.54, 0.012, 6, {
      yBase: 0.024,
      crestLift: 0.004,
      bevelRatio: 0.12,
    }),
  );
  const sigilBed = new THREE.Mesh(sigilBedGeo, darkCoreMat);
  sigilBed.name = 'gl_ice_sigil_bed';
  groundLayer.add(sigilBed);
  parts.gl_ice_sigil_bed = sigilBed;

  const outerSigilHexGeo = trackGeo(
    buildPillarRingGeo(1.38, 1.50, 0.018, 6, {
      yBase: 0.032,
      crestLift: 0.010,
      bevelRatio: 0.18,
    }),
  );
  const outerSigilHex = new THREE.Mesh(outerSigilHexGeo, primaryMat);
  outerSigilHex.name = 'gl_ice_sigil_outer_hex';
  groundLayer.add(outerSigilHex);
  parts.gl_ice_sigil_outer_hex = outerSigilHex;

  const innerSigilHexGeo = trackGeo(
    buildPillarRingGeo(0.78, 0.88, 0.018, 6, {
      yBase: 0.036,
      crestLift: 0.008,
      bevelRatio: 0.18,
    }),
  );
  const innerSigilHex = new THREE.Mesh(innerSigilHexGeo, secondaryMat);
  innerSigilHex.name = 'gl_ice_sigil_inner_hex';
  groundLayer.add(innerSigilHex);
  parts.gl_ice_sigil_inner_hex = innerSigilHex;

  // 6 Flat Radial Frost-Crack Ribs (strictly horizontal, y >= 0.030)
  const ribsGrp = new THREE.Group();
  ribsGrp.name = 'gl_frost_crack_ribs';
  groundLayer.add(ribsGrp);
  parts.gl_frost_crack_ribs = ribsGrp;

  const frostRibGeo = trackGeo(
    buildPillarFinGeo(1.42, 0.014, 0.062, 8, {
      archY: 0.010,
      taperStart: 0.36,
      shade: {
        baseHex: 0x1e4478,
        rimHex: 0x62c6f8,
        aoStrength: 0.22,
        metallicSpec: 0.50,
      },
    }),
  );
  const frostRibGlowGeo = trackGeo(
    buildPillarFinGeo(1.32, 0.008, 0.020, 6, {
      archY: 0.008,
      taperStart: 0.34,
    }),
  );

  const ribList: THREE.Object3D[] = [];
  for (let i = 0; i < SG_GLACIAL_RIB_COUNT; i++) {
    const a = (i / SG_GLACIAL_RIB_COUNT) * TAU;
    const ribPivot = new THREE.Group();
    ribPivot.name = `gl_frost_crack_rib_${i}`;
    ribPivot.position.set(Math.cos(a) * 0.84, 0.048, Math.sin(a) * 0.84);
    ribPivot.rotation.y = -a;

    const ribBody = new THREE.Mesh(frostRibGeo, shadedMat);
    ribBody.name = `gl_frost_crack_rib_body_${i}`;
    ribPivot.add(ribBody);

    const ribGlow = new THREE.Mesh(frostRibGlowGeo, i % 2 === 0 ? primaryMat : secondaryMat);
    ribGlow.name = `gl_frost_crack_rib_glow_${i}`;
    ribGlow.position.y = 0.010;
    ribPivot.add(ribGlow);

    ribsGrp.add(ribPivot);
    ribList.push(ribPivot);
  }
  partLists.gl_frost_crack_ribs = ribList;

  // 2. Towering Faceted Crystal Ice-Column Core & Translucent Shimmering Glacial Rime-Veil
  beamLayer.position.y = 0.034;

  const iceColGrp = new THREE.Group();
  iceColGrp.name = 'gl_ice_column_grp';
  beamLayer.add(iceColGrp);
  parts.gl_ice_column_grp = iceColGrp;

  const iceColGeo = trackGeo(
    buildPillarLoftGeo(SG_GLACIAL_COLUMN_RINGS, 6, 0x1b4c8c, 0x64c8f6, {
      capTop: true,
      capBottom: true,
      flatFacet: true,
      aoStrength: 0.24,
      metallicSpec: 0.54,
    }),
  );
  const iceColumn = new THREE.Mesh(iceColGeo, shadedMat);
  iceColumn.name = 'gl_ice_column';
  iceColGrp.add(iceColumn);
  parts.gl_ice_column = iceColumn;

  const darkRidgesGeo = trackGeo(
    buildPillarLoftGeo(SG_GLACIAL_CORE_RIDGES, 6, 0x102242, 0x2c5c96, {
      capTop: true,
      capBottom: true,
      flatFacet: true,
      bakeColor: false,
    }),
  );
  const darkRidges = new THREE.Mesh(darkRidgesGeo, darkCoreMat);
  darkRidges.name = 'gl_ice_dark_ridges';
  iceColGrp.add(darkRidges);
  parts.gl_ice_dark_ridges = darkRidges;

  // 6 Luminous Cyan Vertical Crystal Veins along the faceted obelisk seams
  const veinsGrp = new THREE.Group();
  veinsGrp.name = 'gl_ice_veins_grp';
  iceColGrp.add(veinsGrp);
  parts.gl_ice_veins_grp = veinsGrp;

  for (let i = 0; i < SG_GLACIAL_VEIN_COUNT; i++) {
    const a = (i / SG_GLACIAL_VEIN_COUNT) * TAU;
    const veinGeo = trackGeo(
      buildPillarCatmullTubeGeo(sgBuildGlacialVeinPts(a), 24, 0.015, 0.020, 0.005, 4, {
        aspect: 1.5,
        capEnds: true,
      }),
    );
    const veinMesh = new THREE.Mesh(veinGeo, i % 2 === 0 ? primaryMat : secondaryMat);
    veinMesh.name = `gl_ice_crystal_vein_${i}`;
    veinsGrp.add(veinMesh);
  }

  // Open-ended 6-sided flat-faceted translucent shimmering glacial rime-veil (alpha <= 0.48)
  const rimeVeilGeo = trackGeo(
    buildPillarLoftGeo(SG_GLACIAL_VEIL_RINGS, 6, 0x1b4c8c, 0x64c8f6, {
      capTop: false,
      capBottom: false,
      flatFacet: true,
      bakeColor: false,
    }),
  );
  const rimeVeil = new THREE.Mesh(rimeVeilGeo, auraMat);
  rimeVeil.name = 'gl_rime_veil';
  iceColGrp.add(rimeVeil);
  parts.gl_rime_veil = rimeVeil;

  // 3. Six Angled Faceted Sapphire-Crystal Buttress Shards (r = 1.65m, tilted OUTWARD 24 deg, ZERO intersections!)
  const tallShardGeo = trackGeo(sgBuildGlacialButtressShardGeo(2.72));
  const midShardGeo = trackGeo(sgBuildGlacialButtressShardGeo(2.42));
  const collarGeo = trackGeo(sgBuildGlacialRootCollarGeo());
  const shardSpineTallGeo = trackGeo(
    buildPillarFinGeo(2.12, 0.028, 0.018, 8, {
      archY: 0.024,
      taperStart: 0.34,
    }),
  );
  const shardSpineMidGeo = trackGeo(
    buildPillarFinGeo(1.86, 0.026, 0.016, 8, {
      archY: 0.020,
      taperStart: 0.34,
    }),
  );

  const shardAnchorList: THREE.Object3D[] = [];
  const shardTiltList: THREE.Object3D[] = [];
  for (let i = 0; i < SG_GLACIAL_SHARD_COUNT; i++) {
    const isTall = i % 2 === 0;
    const anchor = new THREE.Group();
    anchor.name = `gl_buttress_shard_${i}`;

    // Upright dark-slate frost-granite root collar (y >= 0.026, ZERO tilt -> guaranteed ground clearance!)
    const rootCollar = new THREE.Mesh(collarGeo, darkCoreMat);
    rootCollar.name = `gl_buttress_root_collar_${i}`;
    anchor.add(rootCollar);

    // Tilted outward crystal obelisk child (+rotation.x tilts +Y outward along local +Z!)
    const tiltPivot = new THREE.Group();
    tiltPivot.name = `gl_buttress_tilt_${i}`;
    tiltPivot.position.set(0, 0.11, 0);
    anchor.add(tiltPivot);

    const shardBody = new THREE.Mesh(isTall ? tallShardGeo : midShardGeo, shadedMat);
    shardBody.name = `gl_buttress_crystal_${i}`;
    tiltPivot.add(shardBody);

    // Glowing cyan inner crystal spine facing inward (-Z) along the obelisk shaft
    const spineMesh = new THREE.Mesh(
      isTall ? shardSpineTallGeo : shardSpineMidGeo,
      isTall ? primaryMat : secondaryMat,
    );
    spineMesh.name = `gl_buttress_spine_${i}`;
    spineMesh.position.set(0, 0.30, -0.17);
    spineMesh.rotation.z = Math.PI * 0.5;
    tiltPivot.add(spineMesh);

    ringLayer.add(anchor);
    shardAnchorList.push(anchor);
    shardTiltList.push(tiltPivot);
  }
  partLists.gl_buttress_shards = shardAnchorList;
  partLists.gl_buttress_tilts = shardTiltList;

  // 4. Hexagonal Glacial Crown Halo (y = 5.25m) + 12 Orbiting Octahedral Diamond Frost Motes
  const zenithHalo = new THREE.Group();
  zenithHalo.name = 'gl_zenith_halo';
  zenithHalo.position.y = 5.25;
  crownLayer.add(zenithHalo);
  parts.gl_zenith_halo = zenithHalo;

  const haloHexGeo = trackGeo(
    buildPillarRingGeo(1.02, 1.22, 0.074, 6, {
      yBase: -0.037,
      crestLift: 0.022,
      bevelRatio: 0.22,
      shade: {
        baseHex: 0x1e4e8e,
        rimHex: 0x68d0fc,
        aoStrength: 0.22,
        metallicSpec: 0.54,
      },
    }),
  );
  const haloHex = new THREE.Mesh(haloHexGeo, shadedMat);
  haloHex.name = 'gl_zenith_halo_hex';
  zenithHalo.add(haloHex);

  const haloDarkBezelGeo = trackGeo(
    buildPillarRingGeo(0.98, 1.04, 0.044, 6, {
      yBase: -0.022,
      crestLift: 0.006,
      bevelRatio: 0.16,
    }),
  );
  const haloDarkBezel = new THREE.Mesh(haloDarkBezelGeo, darkCoreMat);
  haloDarkBezel.name = 'gl_zenith_halo_dark_bezel';
  zenithHalo.add(haloDarkBezel);

  const haloGlowCrestGeo = trackGeo(
    buildPillarRingGeo(1.15, 1.23, 0.026, 6, {
      yBase: 0.036,
      crestLift: 0.008,
      bevelRatio: 0.16,
    }),
  );
  const haloGlowCrest = new THREE.Mesh(haloGlowCrestGeo, primaryMat);
  haloGlowCrest.name = 'gl_zenith_halo_glow_crest';
  zenithHalo.add(haloGlowCrest);

  const crownPtGeo = trackGeo(
    buildPillarFinGeo(0.62, 0.044, 0.036, 6, {
      archY: 0.028,
      taperStart: 0.30,
      shade: {
        baseHex: 0x1d5298,
        rimHex: 0x6ed4ff,
        aoStrength: 0.20,
        metallicSpec: 0.54,
      },
    }),
  );
  const crownPtCoreGeo = trackGeo(
    buildPillarFinGeo(0.46, 0.022, 0.016, 4, {
      archY: 0.018,
      taperStart: 0.28,
    }),
  );

  const crownPtList: THREE.Object3D[] = [];
  for (let i = 0; i < SG_GLACIAL_CROWN_PT_COUNT; i++) {
    const a = (i / SG_GLACIAL_CROWN_PT_COUNT) * TAU;
    const ptPivot = new THREE.Group();
    ptPivot.name = `gl_zenith_halo_point_pivot_${i}`;
    ptPivot.position.set(Math.cos(a) * 1.19, 0.006, Math.sin(a) * 1.19);
    ptPivot.rotation.y = -a;
    ptPivot.rotation.z = 0.14;

    const ptMesh = new THREE.Mesh(crownPtGeo, shadedMat);
    ptMesh.name = `gl_zenith_halo_point_${i}`;
    ptPivot.add(ptMesh);

    const ptCore = new THREE.Mesh(crownPtCoreGeo, i % 2 === 0 ? primaryMat : secondaryMat);
    ptCore.name = `gl_zenith_halo_point_core_${i}`;
    ptCore.position.set(0.04, 0.020, 0);
    ptPivot.add(ptCore);

    zenithHalo.add(ptPivot);
    crownPtList.push(ptPivot);
  }
  partLists.gl_zenith_halo_points = crownPtList;

  // 12 Crisp Octahedral Flat-Faceted Diamond Frost Motes (y >= 0.40m)
  const frostMoteGlowGeo = trackGeo(sgBuildFacetedMoteGeo(0.082, 0.26, 4, 0x20589c, 0x70d8ff, false));
  const frostMoteShadedGeo = trackGeo(sgBuildFacetedMoteGeo(0.088, 0.28, 4, 0x1e4e8c, 0x6cd0fa, true));
  const frostMotes: THREE.Object3D[] = [];
  for (let i = 0; i < SG_GLACIAL_MOTE_COUNT; i++) {
    const useShaded = i % 3 === 2;
    const mat = useShaded ? shadedMat : i % 3 === 0 ? primaryMat : secondaryMat;
    const mote = new THREE.Mesh(useShaded ? frostMoteShadedGeo : frostMoteGlowGeo, mat);
    mote.name = `gl_frost_mote_${i}`;
    crownLayer.add(mote);
    frostMotes.push(mote);
  }
  partLists.gl_frost_motes = frostMotes;
}

function animateGlacialSpireEruption(
  slot: NovaPillarSlot,
  ph: NovaPillarPhaseState,
  t: number,
): void {
  const phase = slot.phaseOffset;
  const vis = clamp(ph.visibility, 0, 1);
  const rScale = clamp(slot.radiusM / slot.spec.radiusM, 0.45, 2.25);
  const pRad = clamp(lerp(1.0, rScale, 0.45), 0.72, 1.48);
  const pH = clamp(lerp(1.0, rScale, 0.22), 0.86, 1.24);

  // Strictly clamped HDR <= 1.66 & smooth opacity dissolve
  const hdrGain = 0.86 + 0.15 * ph.surge;
  setPillarHDR(
    slot.primaryMat.color,
    slot.primaryRgb[0] * hdrGain,
    slot.primaryRgb[1] * hdrGain,
    slot.primaryRgb[2] * hdrGain,
    1.66,
  );
  setPillarHDR(
    slot.secondaryMat.color,
    slot.secondaryRgb[0] * hdrGain,
    slot.secondaryRgb[1] * hdrGain,
    slot.secondaryRgb[2] * hdrGain,
    1.66,
  );
  slot.shadedMat.opacity = clamp(0.10 + 0.88 * vis, 0, 0.98) * (vis > 0 ? 1 : 0.04);
  slot.darkCoreMat.opacity = vis * 0.96;
  slot.primaryMat.opacity = vis * (0.76 + 0.18 * ph.surge);
  slot.secondaryMat.opacity = vis * (0.74 + 0.16 * ph.surge);

  // Enforce glacial rime-veil alpha ceiling strictly <= 0.48
  slot.auraMat.uniforms.uMaxAlpha.value = Math.min(0.48, slot.spec.maxShellAlpha);

  // 1. Hexagonal Frost-Granite Fracture Ground Seal (scale.y === 1.0 ALWAYS; keep primary rings visible at u = 0.99!)
  const gXZ = ph.groundScale * rScale;
  slot.groundLayer.visible = true;
  slot.groundLayer.scale.set(gXZ, 1.0, gXZ);
  slot.groundLayer.position.set(0, 0, 0);

  const hexRim = slot.parts.gl_hex_fracture_rim;
  if (hexRim) {
    hexRim.visible = true;
  }
  const hexBezel = slot.parts.gl_hex_fracture_bezel;
  if (hexBezel) {
    hexBezel.visible = true;
  }
  const outerSigilHex = slot.parts.gl_ice_sigil_outer_hex;
  if (outerSigilHex) {
    outerSigilHex.visible = vis > 0;
    outerSigilHex.rotation.y = t * 0.22 + phase;
  }
  const innerSigilHex = slot.parts.gl_ice_sigil_inner_hex;
  if (innerSigilHex) {
    innerSigilHex.visible = vis > 0;
    innerSigilHex.rotation.y = -t * 0.34 + phase;
  }

  // 2. Towering Faceted Crystal Ice-Column Core & Translucent Rime-Veil (beamLayer.position.y = 0.034 -> minY >= 0.034!)
  slot.beamLayer.position.set(0, 0.034, 0);
  slot.beamLayer.scale.set(1, 1, 1);

  const iceColGrp = slot.parts.gl_ice_column_grp;
  if (iceColGrp) {
    const shimmer = 1.0 + 0.022 * Math.sin(t * 5.2 + phase) * (1 - ph.afterglow);
    const colXZ = Math.max(0.18, ph.beamRadiusScale) * pRad * shimmer;
    const colY = Math.max(0.10, ph.beamHeightScale) * pH;
    iceColGrp.visible = vis > 0;
    iceColGrp.scale.set(colXZ, colY, colXZ);
    iceColGrp.rotation.y = t * 0.14 + phase * 0.4;
  }

  const rimeVeil = slot.parts.gl_rime_veil;
  if (rimeVeil) {
    rimeVeil.rotation.y = -t * 0.36 + phase;
  }

  // 3. Six Angled Faceted Sapphire-Crystal Buttress Shards (thrust explosively upward & outward on ph.shardThrust!)
  const shardAnchors = slot.partLists.gl_buttress_shards;
  const shardTilts = slot.partLists.gl_buttress_tilts;
  if (shardAnchors && shardTilts) {
    const thrust = clamp(ph.shardThrust, 0, 1.24);
    const erupt = smoothstep(0.0, 0.95, clamp(thrust, 0, 1));
    // 24 deg outward base tilt (~0.419 rad), surging to ~27 deg at explosive ignition peak!
    const outwardTilt = lerp(0.24, 0.4189, erupt) + 0.052 * Math.max(0, thrust - 0.85) - 0.06 * ph.afterglow;
    const sXZ = clamp(lerp(0.45, 1.04, erupt) * (1 - 0.34 * ph.afterglow), 0.28, 1.12) * pRad;
    const sY = clamp(lerp(0.18, 1.06, thrust) * (1 - 0.36 * ph.afterglow), 0.14, 1.16) * pH;
    const collarS = clamp(lerp(0.55, 1.0, erupt), 0.45, 1.06) * pRad;
    const ringRad = lerp(1.54, 1.65, erupt) * pRad;

    for (let i = 0; i < shardAnchors.length; i++) {
      const anchor = shardAnchors[i];
      const tiltPivot = shardTilts[i];
      const a = (i / SG_GLACIAL_SHARD_COUNT) * TAU + Math.PI / 6;
      const microOsc = 0.018 * Math.sin(t * 3.8 + i * 1.047 + phase) * (1 - ph.afterglow);
      const tilt = outwardTilt + microOsc;

      anchor.visible = vis > 0;
      anchor.position.set(Math.sin(a) * ringRad, 0, Math.cos(a) * ringRad);
      anchor.rotation.set(0, a, 0);
      anchor.scale.set(1, 1, 1);

      const collar = anchor.children[0];
      if (collar) {
        collar.scale.set(collarS, 1.0, collarS);
      }

      // Exact grounding lift covers both actual vertices AND transformed local AABB corners (rz<=0.21) so world minY >= 0.017m at ALL scales/radii!
      const tiltLift = Math.abs(Math.sin(tilt)) * 0.24 * sXZ;
      tiltPivot.position.set(0, 0.065 + tiltLift, 0);
      tiltPivot.rotation.set(tilt, 0, 0);
      tiltPivot.scale.set(sXZ, sY, sXZ);
    }
  }

  // 4. Hexagonal Glacial Crown Halo (y = 5.25m) + 12 Orbiting Diamond Frost Motes (y >= 0.40m)
  const zenithHalo = slot.parts.gl_zenith_halo;
  if (zenithHalo) {
    const cFlare = clamp(ph.crownFlare, 0.20, 1.20);
    const haloY = Math.max(2.45, 5.25 * pH * lerp(0.52, 1.0, smoothstep(0.08, 0.94, ph.beamHeightScale)))
      + 0.09 * Math.sin(t * 2.8 + phase)
      + 0.18 * ph.afterglow;
    const haloXZ = cFlare * pRad * (1 - 0.22 * ph.afterglow);

    zenithHalo.visible = vis > 0;
    zenithHalo.position.set(0, haloY, 0);
    zenithHalo.scale.set(haloXZ, clamp(cFlare, 0.55, 1.12), haloXZ);
    zenithHalo.rotation.set(
      0.05 * Math.sin(t * 1.7 + phase),
      t * 0.58 + phase,
      0.04 * Math.cos(t * 1.5 + phase),
    );
  }

  const frostMotes = slot.partLists.gl_frost_motes;
  if (frostMotes) {
    const moteVis = vis > 0.005;
    for (let i = 0; i < frostMotes.length; i++) {
      const mote = frostMotes[i];
      mote.visible = moteVis;
      if (!moteVis) continue;
      const frac = ((t * (0.34 + (i % 4) * 0.06) + i / SG_GLACIAL_MOTE_COUNT + phase * 0.11) % 1 + 1) % 1;
      const yMote = Math.max(0.42, lerp(0.55, 5.15 * pH, frac));
      const dir = i % 2 === 0 ? 1 : -1;
      const ang = i * (TAU / SG_GLACIAL_MOTE_COUNT) + dir * (t * 0.72 + frac * TAU * 0.85);
      // Cleanly orbits outside both the glacial rime-veil AND the outward-flaring buttress shards
      const rad = (2.12 + 0.44 * Math.sin(frac * Math.PI + i * 0.7)) * pRad;
      const env = Math.sin(frac * Math.PI);
      const ms = Math.max(0.20, env * (0.76 + 0.36 * ph.surge) * (1 - 0.45 * ph.afterglow));

      mote.position.set(Math.cos(ang) * rad, yMote, Math.sin(ang) * rad);
      mote.rotation.set(t * 1.8 + i, ang * 1.5, t * 2.1 + i * 0.6);
      mote.scale.set(ms, ms * 1.25, ms);
    }
  }
}

// Archetypes 3 & 4: Tempest Fulmination Pillar & Nightlord Abyssal Pillar
// Splice fragment for section 4 of src/render/novaPillarVfx.ts

interface TnCoilSpec {
  readonly y: number;
  readonly innerR: number;
  readonly outerR: number;
  readonly tiltRad: number;
  readonly spinDir: number;
  readonly spinSpeed: number;
}

interface TnLightningSpec {
  readonly baseAngle: number;
  readonly rBot: number;
  readonly rMid: number;
  readonly rTop: number;
  readonly turns: number;
}

interface TnOrbitSpec {
  readonly baseAngle: number;
  readonly radius: number;
  readonly baseY: number;
  readonly bobAmp: number;
  readonly speed: number;
  readonly tiltX: number;
  readonly tiltZ: number;
}

// Staggered altitudes & radii -> >= 0.72m clean vertical air gap between adjacent coils at EVERY rotation angle
const TN_COIL_SPECS: readonly TnCoilSpec[] = [
  { y: 1.65, innerR: 1.72, outerR: 1.90, tiltRad: 11 * (Math.PI / 180), spinDir: 1, spinSpeed: 1.85 },
  { y: 3.25, innerR: 1.42, outerR: 1.58, tiltRad: -12 * (Math.PI / 180), spinDir: -1, spinSpeed: 2.35 },
  { y: 4.85, innerR: 1.14, outerR: 1.30, tiltRad: 10 * (Math.PI / 180), spinDir: 1, spinSpeed: 2.85 },
];

// Helical lightning lances routed strictly inside r = 0.86..0.99m (outside r = 0.74m plasma sheath, inside r = 1.14m Coil 3)
// Unified helical pitch (turns: 2.35) keeps all 3 lances strictly 120 deg phase-locked with zero mid-column crossings
const TN_LIGHTNING_SPECS: readonly TnLightningSpec[] = [
  { baseAngle: 0.0, rBot: 0.98, rMid: 0.92, rTop: 0.86, turns: 2.35 },
  { baseAngle: TAU / 3, rBot: 0.97, rMid: 0.90, rTop: 0.87, turns: 2.35 },
  { baseAngle: (2 * TAU) / 3, rBot: 0.99, rMid: 0.93, rTop: 0.86, turns: 2.35 },
];

// 8 storm sparks orbiting cleanly at y >= 0.65m
const TN_STORM_SPARK_SPECS: readonly TnOrbitSpec[] = [
  { baseAngle: 0.15, radius: 1.55, baseY: 0.95, bobAmp: 0.22, speed: 2.6, tiltX: 0.35, tiltZ: 0.22 },
  { baseAngle: 0.94, radius: 2.12, baseY: 1.85, bobAmp: 0.28, speed: -2.2, tiltX: -0.28, tiltZ: 0.40 },
  { baseAngle: 1.72, radius: 1.72, baseY: 2.65, bobAmp: 0.25, speed: 2.9, tiltX: 0.42, tiltZ: -0.25 },
  { baseAngle: 2.51, radius: 2.08, baseY: 3.45, bobAmp: 0.30, speed: -2.4, tiltX: -0.32, tiltZ: -0.35 },
  { baseAngle: 3.30, radius: 1.48, baseY: 4.15, bobAmp: 0.24, speed: 3.1, tiltX: 0.24, tiltZ: 0.38 },
  { baseAngle: 4.08, radius: 1.96, baseY: 4.85, bobAmp: 0.26, speed: -2.7, tiltX: -0.40, tiltZ: 0.18 },
  { baseAngle: 4.87, radius: 1.42, baseY: 5.35, bobAmp: 0.20, speed: 3.3, tiltX: 0.30, tiltZ: -0.32 },
  { baseAngle: 5.65, radius: 2.22, baseY: 1.35, bobAmp: 0.24, speed: -2.5, tiltX: -0.22, tiltZ: 0.30 },
];

// 12 orbiting flat-faceted obsidian void shards cleanly outside gravity-well ribs (r >= 1.92m, y >= 1.10m)
const TN_VOID_SHARD_SPECS: readonly TnOrbitSpec[] = [
  { baseAngle: 0.00, radius: 1.96, baseY: 1.25, bobAmp: 0.20, speed: 1.35, tiltX: 0.32, tiltZ: 0.18 },
  { baseAngle: 0.52, radius: 2.22, baseY: 1.72, bobAmp: 0.24, speed: -1.15, tiltX: -0.26, tiltZ: 0.34 },
  { baseAngle: 1.05, radius: 2.40, baseY: 2.18, bobAmp: 0.22, speed: 1.42, tiltX: 0.40, tiltZ: -0.22 },
  { baseAngle: 1.57, radius: 1.94, baseY: 2.64, bobAmp: 0.26, speed: -1.28, tiltX: -0.30, tiltZ: -0.28 },
  { baseAngle: 2.09, radius: 2.18, baseY: 3.08, bobAmp: 0.22, speed: 1.50, tiltX: 0.22, tiltZ: 0.38 },
  { baseAngle: 2.62, radius: 2.38, baseY: 3.52, bobAmp: 0.25, speed: -1.20, tiltX: -0.38, tiltZ: 0.20 },
  { baseAngle: 3.14, radius: 1.96, baseY: 3.94, bobAmp: 0.22, speed: 1.45, tiltX: 0.34, tiltZ: -0.30 },
  { baseAngle: 3.67, radius: 2.20, baseY: 4.35, bobAmp: 0.24, speed: -1.32, tiltX: -0.24, tiltZ: 0.26 },
  { baseAngle: 4.19, radius: 2.36, baseY: 4.74, bobAmp: 0.20, speed: 1.55, tiltX: 0.28, tiltZ: 0.32 },
  { baseAngle: 4.71, radius: 1.98, baseY: 5.08, bobAmp: 0.18, speed: -1.38, tiltX: -0.35, tiltZ: -0.24 },
  { baseAngle: 5.24, radius: 2.16, baseY: 2.40, bobAmp: 0.24, speed: 1.25, tiltX: 0.36, tiltZ: -0.18 },
  { baseAngle: 5.76, radius: 2.34, baseY: 3.74, bobAmp: 0.22, speed: -1.18, tiltX: -0.22, tiltZ: 0.36 },
];

const TN_STORM_BRONZE_BASE = 0x7c5a26;
const TN_STORM_COBALT_RIM = 0x42aaf0;
const TN_OBSIDIAN_BASE = 0x161224;
const TN_OBSIDIAN_GILT_RIM = 0xd89828;
const TN_BASALT_BASE = 0x1b152a;

function tnBuildHelixControlPoints(
  baseAngle: number,
  rBot: number,
  rMid: number,
  rTop: number,
  yBot: number,
  yTop: number,
  turns: number,
  sampleCount: number,
  wobbleAmp = 0.016,
): (readonly [number, number, number])[] {
  const pts: (readonly [number, number, number])[] = [];
  const n = Math.max(8, sampleCount);
  for (let i = 0; i <= n; i++) {
    const f = i / n;
    const baseR = f < 0.5
      ? lerp(rBot, rMid, smoothstep(0, 0.5, f))
      : lerp(rMid, rTop, smoothstep(0.5, 1, f));
    // Gentle C1 harmonic modulation (zero sawtooth zigzags!)
    const r = baseR + wobbleAmp * Math.sin(f * Math.PI * 3.0) * Math.sin(f * Math.PI);
    const a = baseAngle + f * turns * TAU;
    const y = lerp(yBot, yTop, f);
    pts.push([Math.cos(a) * r, y, Math.sin(a) * r]);
  }
  return pts;
}

function tnBuildStormVaneControlPoints(
  baseAngle: number,
  rBot: number,
  rMid: number,
  rTop: number,
  yBot: number,
  yTop: number,
  arcSpan: number,
): (readonly [number, number, number])[] {
  const pts: (readonly [number, number, number])[] = [];
  const n = 10;
  for (let i = 0; i <= n; i++) {
    const f = i / n;
    const r = f < 0.5
      ? lerp(rBot, rMid, smoothstep(0, 0.5, f))
      : lerp(rMid, rTop, smoothstep(0.5, 1, f));
    const a = baseAngle + f * arcSpan;
    const y = lerp(yBot, yTop, Math.pow(f, 0.92));
    pts.push([Math.cos(a) * r, y, Math.sin(a) * r]);
  }
  return pts;
}

function tnBuildGravityRibControlPoints(
  radialOffset: number,
  yOffset = 0,
): (readonly [number, number, number])[] {
  // Base r = 2.18m curving cleanly inward to r = 1.40m waist and flaring to r = 1.56m below Dark-Sun crown
  const profile: readonly (readonly [number, number])[] = [
    [2.18, 0.06],
    [1.92, 0.68],
    [1.64, 1.42],
    [1.46, 2.12],
    [1.40, 2.75],
    [1.43, 3.50],
    [1.49, 4.35],
    [1.56, 5.20],
  ];
  const pts: (readonly [number, number, number])[] = [];
  for (let i = 0; i < profile.length; i++) {
    const r = profile[i][0] + radialOffset;
    const y = profile[i][1] + yOffset;
    pts.push([r, y, 0]);
  }
  return pts;
}

function tnBuildGravityRibGiltControlPoints(
  bodyPts: readonly (readonly [number, number, number])[],
  bodyRStart: number,
  bodyRMid: number,
  bodyREnd: number,
  maxY = 4.82,
): (readonly [number, number, number])[] {
  // Sample the exact Catmull-Rom spine of the obsidian rib and inset the gilt inlay flush onto its
  // outer hexagonal facet (0.84 * rBody along the local outward normal) stopping cleanly at y <= 4.85m
  const vecs = bodyPts.map((p) => new THREE.Vector3(p[0], p[1], p[2]));
  const curve = new THREE.CatmullRomCurve3(vecs, false, 'centripetal', 0.5);
  const sampleCount = 14;
  const maxF = 0.925;
  const pts: (readonly [number, number, number])[] = [];
  for (let i = 0; i <= sampleCount; i++) {
    const f = (i / sampleCount) * maxF;
    const p = curve.getPoint(f);
    if (p.y > maxY) break;
    const tang = curve.getTangent(f).normalize();
    // Outward normal perpendicular to the rib in the XY plane (tang.y > 0 => nx > 0)
    const nLen = Math.hypot(tang.y, tang.x) || 1;
    const nx = tang.y / nLen;
    const ny = -tang.x / nLen;
    const rBody = f < 0.5
      ? lerp(bodyRStart, bodyRMid, smoothstep(0, 0.5, f))
      : lerp(bodyRMid, bodyREnd, smoothstep(0.5, 1, f));
    // Flush recess onto the outer flat facet (cos(30 deg) ≈ 0.866) so zero floating air gap occurs
    const insetOffset = rBody * 0.84;
    pts.push([p.x + nx * insetOffset, Math.max(0.06, p.y + ny * insetOffset), 0]);
  }
  return pts;
}

function tnBuildEclipseArcControlPoints(
  baseAngle: number,
  radialOffset: number,
  yOffset: number,
): (readonly [number, number, number])[] {
  // Routed strictly at r = 1.06..1.16m (outside r = 0.88m singularity beam, inside r = 1.40m gravity ribs!)
  const pts: (readonly [number, number, number])[] = [];
  const n = 14;
  for (let i = 0; i <= n; i++) {
    const f = i / n;
    const waist = Math.sin(f * Math.PI);
    const r = lerp(1.16, 1.06, waist) + radialOffset;
    const a = baseAngle + f * 1.85 * TAU;
    const y = lerp(0.18, 5.45, f) + yOffset;
    pts.push([Math.cos(a) * r, y, Math.sin(a) * r]);
  }
  return pts;
}

// ============================================================================
// Archetype 3: tempest_fulmination_pillar (Storm Pillar)
// ============================================================================

function buildTempestFulminationPillarSlot(ctx: NovaPillarBuildCtx): void {
  // --- 1. Storm-Bronze Turbine Ground Stator (groundLayer, yBase >= 0.022, scale.y === 1.0 ALWAYS) ---
  const foundationGeo = ctx.trackGeo(
    buildPillarRingGeo(2.48, 2.86, 0.024, 48, { yBase: 0.022, bevelRatio: 0.20 }),
  );
  const foundationMesh = new THREE.Mesh(foundationGeo, ctx.darkCoreMat);
  foundationMesh.name = 'tn_stator_foundation';
  ctx.groundLayer.add(foundationMesh);
  ctx.parts.tn_stator_foundation = foundationMesh;

  const bezelGeo = ctx.trackGeo(
    buildPillarRingGeo(2.54, 2.78, 0.044, 64, {
      yBase: 0.027,
      crestLift: 0.06,
      scallopFreq: 8,
      scallopAmp: 0.06,
      bevelRatio: 0.22,
      shade: {
        baseHex: TN_STORM_BRONZE_BASE,
        rimHex: TN_STORM_COBALT_RIM,
        aoStrength: 0.30,
        metallicSpec: 0.54,
      },
    }),
  );
  const bezelMesh = new THREE.Mesh(bezelGeo, ctx.shadedMat);
  bezelMesh.name = 'tn_stator_bezel';
  ctx.groundLayer.add(bezelMesh);
  ctx.parts.tn_stator_bezel = bezelMesh;

  const cobaltArcGeo = ctx.trackGeo(
    buildPillarRingGeo(1.72, 1.84, 0.022, 48, { yBase: 0.032, bevelRatio: 0.24 }),
  );
  const cobaltArcMesh = new THREE.Mesh(cobaltArcGeo, ctx.primaryMat);
  cobaltArcMesh.name = 'tn_cobalt_arc_ring';
  ctx.groundLayer.add(cobaltArcMesh);
  ctx.parts.tn_cobalt_arc_ring = cobaltArcMesh;

  const coreStatorGeo = ctx.trackGeo(
    buildPillarRingGeo(0.86, 0.98, 0.024, 40, { yBase: 0.028, bevelRatio: 0.22 }),
  );
  const coreStatorMesh = new THREE.Mesh(coreStatorGeo, ctx.secondaryMat);
  coreStatorMesh.name = 'tn_core_stator_ring';
  ctx.groundLayer.add(coreStatorMesh);
  ctx.parts.tn_core_stator_ring = coreStatorMesh;

  const innerCollarGeo = ctx.trackGeo(
    buildPillarRingGeo(0.72, 0.84, 0.036, 32, {
      yBase: 0.024,
      crestLift: 0.026,
      scallopFreq: 8,
      scallopAmp: 0.022,
      shade: {
        baseHex: TN_STORM_BRONZE_BASE,
        rimHex: TN_STORM_COBALT_RIM,
        aoStrength: 0.32,
        metallicSpec: 0.52,
      },
    }),
  );
  const innerCollarMesh = new THREE.Mesh(innerCollarGeo, ctx.shadedMat);
  innerCollarMesh.name = 'tn_stator_inner_collar';
  ctx.groundLayer.add(innerCollarMesh);
  ctx.parts.tn_stator_inner_collar = innerCollarMesh;

  // 8 Radial Bronze Insulator Fins bridging cleanly from inner stator (r=1.00) to outer bezel (r=2.48)
  // Placed at y = 0.084 with halfWidth = 0.044 & archY = 0.072 -> lowest vertex >= 0.040m >= 0.030m,
  // arching cleanly above the r=1.72..1.84 cobalt arc ring (y_top = 0.054) with ZERO z-fighting!
  const insulatorFinGeo = ctx.trackGeo(
    buildPillarFinGeo(1.48, 0.044, 0.028, 10, {
      archY: 0.072,
      taperStart: 0.42,
      shade: {
        baseHex: TN_STORM_BRONZE_BASE,
        rimHex: TN_STORM_COBALT_RIM,
        aoStrength: 0.30,
        metallicSpec: 0.56,
      },
    }),
  );
  const insulatorFins: THREE.Object3D[] = [];
  for (let i = 0; i < 8; i++) {
    const finPivot = new THREE.Group();
    finPivot.name = `tn_insulator_fin_pivot_${i}`;
    finPivot.rotation.y = (i / 8) * TAU;
    const finMesh = new THREE.Mesh(insulatorFinGeo, ctx.shadedMat);
    finMesh.name = `tn_insulator_fin_${i}`;
    finMesh.position.set(1.00, 0.084, 0);
    finPivot.add(finMesh);
    ctx.groundLayer.add(finPivot);
    insulatorFins.push(finPivot);
  }
  ctx.partLists.tn_insulator_fins = insulatorFins;

  // --- 2. Central Plasma-Lance Sky-Spire & 3 High-Tessellation Helical Lightning Lances (beamLayer) ---
  // Anchor beamLayer at y = 0.032 so even at minimum telegraph beamHeightScale (0.10), world minY >= 0.028m!
  ctx.beamLayer.position.y = 0.032;

  const plasmaSpireGroup = new THREE.Group();
  plasmaSpireGroup.name = 'tn_plasma_spire';
  ctx.beamLayer.add(plasmaSpireGroup);
  ctx.parts.tn_plasma_spire = plasmaSpireGroup;

  const coreAxisRings: readonly PillarLoftRing[] = [
    { y: 0.06, rx: 0.14 },
    { y: 0.90, rx: 0.12 },
    { y: 2.60, rx: 0.10 },
    { y: 4.50, rx: 0.08 },
    { y: 5.85, rx: 0.04 },
    { y: 6.18, rx: 0.012 },
  ];
  const coreAxisGeo = ctx.trackGeo(
    buildPillarLoftGeo(coreAxisRings, 8, 0x0c1430, TN_STORM_COBALT_RIM, { bakeColor: false }),
  );
  const coreAxisMesh = new THREE.Mesh(coreAxisGeo, ctx.darkCoreMat);
  coreAxisMesh.name = 'tn_plasma_core_axis';
  plasmaSpireGroup.add(coreAxisMesh);
  ctx.parts.tn_plasma_core_axis = coreAxisMesh;

  const flutedLanceRings: readonly PillarLoftRing[] = [
    { y: 0.08, rx: 0.28, ridgeAmp: 0.14, ridgeFreq: 6 },
    { y: 0.85, rx: 0.24, twist: 0.16, ridgeAmp: 0.15, ridgeFreq: 6 },
    { y: 2.20, rx: 0.20, twist: 0.36, ridgeAmp: 0.14, ridgeFreq: 6 },
    { y: 3.80, rx: 0.17, twist: 0.58, ridgeAmp: 0.13, ridgeFreq: 6 },
    { y: 5.30, rx: 0.12, twist: 0.78, ridgeAmp: 0.10, ridgeFreq: 6 },
    { y: 6.15, rx: 0.022, twist: 0.92, ridgeAmp: 0.04, ridgeFreq: 6 },
  ];
  const flutedLanceGeo = ctx.trackGeo(
    buildPillarLoftGeo(flutedLanceRings, 12, 0x1656a8, TN_STORM_COBALT_RIM, { bakeColor: false }),
  );
  const flutedLanceMesh = new THREE.Mesh(flutedLanceGeo, ctx.primaryMat);
  flutedLanceMesh.name = 'tn_plasma_fluted_lance';
  plasmaSpireGroup.add(flutedLanceMesh);
  ctx.parts.tn_plasma_fluted_lance = flutedLanceMesh;

  // Open-ended grazing-Fresnel plasma-lance translucent sheath (r = 0.62..0.74m, capTop/capBottom/bakeColor false!)
  const plasmaSheathRings: readonly PillarLoftRing[] = [
    { y: 0.08, rx: 0.74 },
    { y: 1.15, rx: 0.68 },
    { y: 2.75, rx: 0.62 },
    { y: 4.45, rx: 0.66 },
    { y: 5.95, rx: 0.72 },
  ];
  const plasmaSheathGeo = ctx.trackGeo(
    buildPillarLoftGeo(plasmaSheathRings, 24, 0x103060, TN_STORM_COBALT_RIM, {
      capTop: false,
      capBottom: false,
      bakeColor: false,
    }),
  );
  const plasmaSheathMesh = new THREE.Mesh(plasmaSheathGeo, ctx.auraMat);
  plasmaSheathMesh.name = 'tn_plasma_sheath';
  plasmaSpireGroup.add(plasmaSheathMesh);
  ctx.parts.tn_plasma_sheath = plasmaSheathMesh;

  // 3 High-Tessellation Helical Cyan-Cobalt Lightning Lances (32 smooth Catmull-Rom segments >= 26!)
  const lightningLances: THREE.Object3D[] = [];
  for (let i = 0; i < TN_LIGHTNING_SPECS.length; i++) {
    const ls = TN_LIGHTNING_SPECS[i];
    const lanceGroup = new THREE.Group();
    lanceGroup.name = `tn_lightning_lance_${i}`;

    const corePts = tnBuildHelixControlPoints(ls.baseAngle, ls.rBot, ls.rMid, ls.rTop, 0.22, 5.65, ls.turns, 16, 0.015);
    const coreTubeGeo = ctx.trackGeo(
      buildPillarCatmullTubeGeo(corePts, 32, 0.018, 0.022, 0.008, 5, { aspect: 1.0 }),
    );
    const coreTubeMesh = new THREE.Mesh(coreTubeGeo, ctx.darkCoreMat);
    coreTubeMesh.name = `tn_lightning_core_${i}`;
    lanceGroup.add(coreTubeMesh);

    const cobaltPts = tnBuildHelixControlPoints(
      ls.baseAngle + 0.06,
      ls.rBot + 0.012,
      ls.rMid + 0.012,
      ls.rTop + 0.010,
      0.22,
      5.68,
      ls.turns,
      16,
      0.016,
    );
    const cobaltTubeGeo = ctx.trackGeo(
      buildPillarCatmullTubeGeo(cobaltPts, 32, 0.024, 0.032, 0.010, 5, { aspect: 1.25 }),
    );
    const cobaltTubeMesh = new THREE.Mesh(cobaltTubeGeo, ctx.primaryMat);
    cobaltTubeMesh.name = `tn_lightning_cobalt_${i}`;
    lanceGroup.add(cobaltTubeMesh);

    const goldPts = tnBuildHelixControlPoints(
      ls.baseAngle - 0.09,
      ls.rBot - 0.016,
      ls.rMid - 0.014,
      ls.rTop - 0.010,
      0.24,
      5.64,
      ls.turns,
      16,
      0.014,
    );
    const goldTubeGeo = ctx.trackGeo(
      buildPillarCatmullTubeGeo(goldPts, 32, 0.012, 0.017, 0.007, 4, { aspect: 1.15 }),
    );
    const goldTubeMesh = new THREE.Mesh(goldTubeGeo, ctx.secondaryMat);
    goldTubeMesh.name = `tn_lightning_gold_${i}`;
    lanceGroup.add(goldTubeMesh);

    ctx.beamLayer.add(lanceGroup);
    lightningLances.push(lanceGroup);
  }
  ctx.partLists.tn_lightning_lances = lightningLances;

  // --- 3. Triple Counter-Rotating Tilted Brass-and-Cobalt Magnetic Coil Rings (ringLayer) ---
  const noduleRings: readonly PillarLoftRing[] = [
    { y: -0.075, rx: 0.022 },
    { y: -0.035, rx: 0.056 },
    { y: 0.000, rx: 0.068 },
    { y: 0.035, rx: 0.056 },
    { y: 0.075, rx: 0.022 },
  ];
  const noduleGeo = ctx.trackGeo(
    buildPillarLoftGeo(noduleRings, 6, 0xc89024, 0xf2c852, { bakeColor: false, flatFacet: true }),
  );

  const coilRings: THREE.Object3D[] = [];
  for (let i = 0; i < TN_COIL_SPECS.length; i++) {
    const cs = TN_COIL_SPECS[i];
    const coilTiltGroup = new THREE.Group();
    coilTiltGroup.name = `tn_coil_ring_${i}`;
    coilTiltGroup.position.y = cs.y;
    coilTiltGroup.rotation.z = cs.tiltRad;

    const coilSpinGroup = new THREE.Group();
    coilSpinGroup.name = `tn_coil_spin_${i}`;
    coilTiltGroup.add(coilSpinGroup);

    const innerDarkGeo = ctx.trackGeo(
      buildPillarRingGeo(cs.innerR, cs.innerR + 0.065, 0.046, 48, { yBase: -0.023, bevelRatio: 0.20 }),
    );
    const innerDarkMesh = new THREE.Mesh(innerDarkGeo, ctx.darkCoreMat);
    innerDarkMesh.name = `tn_coil_dark_${i}`;
    coilSpinGroup.add(innerDarkMesh);

    const bronzeRingGeo = ctx.trackGeo(
      buildPillarRingGeo(cs.innerR + 0.04, cs.outerR, 0.064, 56, {
        yBase: -0.032,
        crestLift: 0.030,
        scallopFreq: 12,
        scallopAmp: 0.024,
        bevelRatio: 0.22,
        shade: {
          baseHex: TN_STORM_BRONZE_BASE,
          rimHex: TN_STORM_COBALT_RIM,
          aoStrength: 0.28,
          metallicSpec: 0.56,
        },
      }),
    );
    const bronzeRingMesh = new THREE.Mesh(bronzeRingGeo, ctx.shadedMat);
    bronzeRingMesh.name = `tn_coil_bronze_${i}`;
    coilSpinGroup.add(bronzeRingMesh);

    const cobaltRimGeo = ctx.trackGeo(
      buildPillarRingGeo(cs.outerR - 0.02, cs.outerR + 0.042, 0.030, 56, { yBase: -0.015, bevelRatio: 0.26 }),
    );
    const cobaltRimMesh = new THREE.Mesh(cobaltRimGeo, ctx.primaryMat);
    cobaltRimMesh.name = `tn_coil_cobalt_rim_${i}`;
    coilSpinGroup.add(cobaltRimMesh);

    for (let k = 0; k < 4; k++) {
      const a = (k / 4) * TAU;
      const nod = new THREE.Mesh(noduleGeo, ctx.secondaryMat);
      nod.name = `tn_coil_${i}_capacitor_${k}`;
      nod.position.set(Math.cos(a) * cs.outerR, 0.008, Math.sin(a) * cs.outerR);
      coilSpinGroup.add(nod);
    }

    ctx.ringLayer.add(coilTiltGroup);
    coilRings.push(coilTiltGroup);
  }
  ctx.partLists.tn_coil_rings = coilRings;

  // --- 4. 3 Swept Aerodynamic Storm-Vane Ribbons, Zenith Storm-Crown & 8 Storm Sparks (crownLayer) ---
  const stormVanes: THREE.Object3D[] = [];
  for (let i = 0; i < 3; i++) {
    const baseA = (i / 3) * TAU;
    const vaneGroup = new THREE.Group();
    vaneGroup.name = `tn_storm_vane_${i}`;

    // Routed cleanly at r = 2.16..2.34m (strictly outside Coil 1 max radius 1.96m!)
    const mainPts = tnBuildStormVaneControlPoints(baseA, 2.34, 2.24, 2.16, 0.56, 2.35, 1.48);
    const mainVaneGeo = ctx.trackGeo(
      buildPillarCatmullTubeGeo(mainPts, 28, 0.020, 0.034, 0.010, 5, { aspect: 2.8 }),
    );
    const mainVaneMesh = new THREE.Mesh(mainVaneGeo, ctx.primaryMat);
    mainVaneMesh.name = `tn_storm_vane_ribbon_${i}`;
    vaneGroup.add(mainVaneMesh);

    const trimPts = tnBuildStormVaneControlPoints(baseA + 0.04, 2.40, 2.30, 2.22, 0.62, 2.26, 1.38);
    const trimVaneGeo = ctx.trackGeo(
      buildPillarCatmullTubeGeo(trimPts, 28, 0.011, 0.018, 0.006, 4, { aspect: 1.8 }),
    );
    const trimVaneMesh = new THREE.Mesh(trimVaneGeo, ctx.secondaryMat);
    trimVaneMesh.name = `tn_storm_vane_trim_${i}`;
    vaneGroup.add(trimVaneMesh);

    ctx.crownLayer.add(vaneGroup);
    stormVanes.push(vaneGroup);
  }
  ctx.partLists.tn_storm_vanes = stormVanes;

  // Overhead cobalt-gold turbine crown at y = 5.95m (cleanly above Coil 3 top at 5.17m!)
  const zenithCrown = new THREE.Group();
  zenithCrown.name = 'tn_zenith_crown';
  zenithCrown.position.y = 5.95;
  ctx.crownLayer.add(zenithCrown);
  ctx.parts.tn_zenith_crown = zenithCrown;

  const crownShroudGeo = ctx.trackGeo(
    buildPillarRingGeo(0.44, 0.58, 0.048, 36, { yBase: -0.024 }),
  );
  const crownShroudMesh = new THREE.Mesh(crownShroudGeo, ctx.darkCoreMat);
  crownShroudMesh.name = 'tn_zenith_shroud';
  zenithCrown.add(crownShroudMesh);

  const crownHubGeo = ctx.trackGeo(
    buildPillarRingGeo(0.58, 0.84, 0.064, 48, {
      yBase: -0.032,
      crestLift: 0.046,
      scallopFreq: 6,
      scallopAmp: 0.038,
      shade: {
        baseHex: TN_STORM_BRONZE_BASE,
        rimHex: TN_STORM_COBALT_RIM,
        aoStrength: 0.28,
        metallicSpec: 0.58,
      },
    }),
  );
  const crownHubMesh = new THREE.Mesh(crownHubGeo, ctx.shadedMat);
  crownHubMesh.name = 'tn_zenith_bronze_hub';
  zenithCrown.add(crownHubMesh);

  const crownCobaltGeo = ctx.trackGeo(
    buildPillarRingGeo(0.86, 0.98, 0.032, 48, { yBase: -0.016, bevelRatio: 0.24 }),
  );
  const crownCobaltMesh = new THREE.Mesh(crownCobaltGeo, ctx.primaryMat);
  crownCobaltMesh.name = 'tn_zenith_cobalt_ring';
  zenithCrown.add(crownCobaltMesh);

  const prongRings: readonly PillarLoftRing[] = [
    { y: 0.00, rx: 0.048, xOffset: 0.00 },
    { y: 0.22, rx: 0.040, xOffset: 0.08 },
    { y: 0.44, rx: 0.026, xOffset: 0.18 },
    { y: 0.62, rx: 0.008, xOffset: 0.26 },
  ];
  const prongGeo = ctx.trackGeo(
    buildPillarLoftGeo(prongRings, 5, 0xc89024, 0xf2c852, { bakeColor: false, flatFacet: true }),
  );
  for (let i = 0; i < 6; i++) {
    const prongPivot = new THREE.Group();
    prongPivot.name = `tn_zenith_prong_pivot_${i}`;
    prongPivot.rotation.y = (i / 6) * TAU;
    const prongMesh = new THREE.Mesh(prongGeo, ctx.secondaryMat);
    prongMesh.name = `tn_zenith_prong_${i}`;
    prongMesh.position.set(0.76, 0.02, 0);
    prongPivot.add(prongMesh);
    zenithCrown.add(prongPivot);
  }

  // 8 Storm Sparks (diamond shards orbiting cleanly at y >= 0.65m)
  const sparkRings: readonly PillarLoftRing[] = [
    { y: -0.11, rx: 0.008 },
    { y: 0.00, rx: 0.046 },
    { y: 0.14, rx: 0.008 },
  ];
  const sparkGeo = ctx.trackGeo(
    buildPillarLoftGeo(sparkRings, 4, 0x38b4ff, 0xf0c450, { bakeColor: false, flatFacet: true }),
  );
  const stormSparks: THREE.Object3D[] = [];
  for (let i = 0; i < TN_STORM_SPARK_SPECS.length; i++) {
    const sp = TN_STORM_SPARK_SPECS[i];
    const mat = i % 2 === 0 ? ctx.primaryMat : ctx.secondaryMat;
    const sparkMesh = new THREE.Mesh(sparkGeo, mat);
    sparkMesh.name = `tn_storm_spark_${i}`;
    sparkMesh.position.set(Math.cos(sp.baseAngle) * sp.radius, sp.baseY, Math.sin(sp.baseAngle) * sp.radius);
    ctx.crownLayer.add(sparkMesh);
    stormSparks.push(sparkMesh);
  }
  ctx.partLists.tn_storm_sparks = stormSparks;
}

function animateTempestFulminationPillar(
  slot: NovaPillarSlot,
  ph: NovaPillarPhaseState,
  t: number,
): void {
  const vis = ph.visibility;
  const surge = ph.surge;
  const radRatio = clamp(slot.radiusM / slot.spec.radiusM, 0.55, 1.65);
  const radMix = lerp(1.0, radRatio, 0.40);

  // Material opacity & clamped HDR (<= 1.66)
  slot.shadedMat.opacity = clamp(vis * 0.98, 0, 0.98);
  slot.darkCoreMat.opacity = clamp(vis * 0.96, 0, 0.96);
  slot.primaryMat.opacity = clamp(vis * (0.80 + 0.16 * surge), 0, 0.96);
  slot.secondaryMat.opacity = clamp(vis * (0.78 + 0.16 * surge), 0, 0.94);

  const hdrGain = 0.80 + 0.22 * surge;
  const secGain = 0.78 + 0.22 * surge;
  setPillarHDR(
    slot.primaryMat.color,
    slot.primaryRgb[0] * hdrGain,
    slot.primaryRgb[1] * hdrGain,
    slot.primaryRgb[2] * hdrGain,
    1.66,
  );
  setPillarHDR(
    slot.secondaryMat.color,
    slot.secondaryRgb[0] * secGain,
    slot.secondaryRgb[1] * secGain,
    slot.secondaryRgb[2] * secGain,
    1.66,
  );

  // Ground stator: scale.y === 1.0 ALWAYS, perimeter rings stay mounted so Box3 stays non-empty at u = 0 & u = 0.99!
  const gXZ = ph.groundScale * radRatio;
  slot.groundLayer.scale.set(gXZ, 1.0, gXZ);
  slot.groundLayer.visible = true;

  const bezel = slot.parts.tn_stator_bezel;
  if (bezel) {
    bezel.visible = true;
    bezel.rotation.y = t * 0.22 + slot.phaseOffset;
  }
  const foundation = slot.parts.tn_stator_foundation;
  if (foundation) {
    foundation.visible = true;
  }
  const cobaltArc = slot.parts.tn_cobalt_arc_ring;
  if (cobaltArc) {
    cobaltArc.visible = vis > 0 || ph.u <= 0.001;
    cobaltArc.rotation.y = -t * 1.15 + slot.phaseOffset;
  }
  const coreStator = slot.parts.tn_core_stator_ring;
  if (coreStator) {
    coreStator.visible = vis > 0 || ph.u <= 0.001;
    coreStator.rotation.y = t * 1.65;
  }

  // Keep beamXZ strictly < coilXZ at EVERY frame so helical lances (r <= 1.024) never touch Coil 3 (innerR = 1.14)
  const radNorm = clamp(ph.beamRadiusScale / 1.18, 0, 1);
  const beamXZ = clamp(lerp(0.24, 0.98, radNorm), 0.22, 0.98) * radMix;
  const coilXZ = clamp(lerp(0.80, 1.04, radNorm), 0.78, 1.04) * radMix;

  slot.beamLayer.position.y = 0.032;
  slot.beamLayer.scale.set(beamXZ, clamp(ph.beamHeightScale, 0.10, 1.16), beamXZ);
  slot.beamLayer.rotation.y = t * 0.95 + slot.phaseOffset;
  slot.beamLayer.visible = vis > 0;

  // Counter-rotate phase-locked helical lightning lances at unified speed (zero mid-column crossings!)
  const lances = slot.partLists.tn_lightning_lances;
  if (lances) {
    for (let i = 0; i < lances.length; i++) {
      lances[i].rotation.y = t * 1.95;
    }
  }

  // Triple counter-rotating tilted magnetic coil rings: vertical lift stays >= 0.76 so air gaps stay >= 0.34m at all u!
  const heightNorm = clamp(ph.beamHeightScale / 1.16, 0, 1);
  const coilYScale = lerp(0.76, 1.04, smoothstep(0, 1, heightNorm));
  slot.ringLayer.scale.set(1, 1, 1);
  slot.ringLayer.visible = vis > 0;

  const coils = slot.partLists.tn_coil_rings;
  if (coils) {
    for (let i = 0; i < coils.length && i < TN_COIL_SPECS.length; i++) {
      const cs = TN_COIL_SPECS[i];
      const coilTiltGroup = coils[i];
      const hover = 0.04 * Math.sin(t * 2.8 + i * 2.1 + slot.phaseOffset);
      coilTiltGroup.position.y = cs.y * coilYScale + hover;
      coilTiltGroup.scale.set(coilXZ, 1.0, coilXZ);
      // Precess tilt axis gently while spinning the inner ring rapidly (keeps exact tilt angle -> zero intersection!)
      coilTiltGroup.rotation.y = cs.spinDir * t * 0.45 + i * 1.05;
      const spinChild = coilTiltGroup.children[0];
      if (spinChild) {
        spinChild.rotation.y = cs.spinDir * t * cs.spinSpeed * (0.75 + 0.45 * surge);
      }
    }
  }

  // Swept aerodynamic storm-vane ribbons, zenith crown & storm sparks in crownLayer
  slot.crownLayer.scale.set(1, 1, 1);
  slot.crownLayer.visible = vis > 0;

  const vanes = slot.partLists.tn_storm_vanes;
  if (vanes) {
    const vaneYScale = lerp(0.68, 1.04, smoothstep(0, 1, heightNorm));
    for (let i = 0; i < vanes.length; i++) {
      const vg = vanes[i];
      vg.scale.set(coilXZ, vaneYScale, coilXZ);
      vg.rotation.y = t * (1.55 + 0.55 * surge) + i * 0.12 + slot.phaseOffset;
    }
  }

  const zenithCrown = slot.parts.tn_zenith_crown;
  if (zenithCrown) {
    const crownS = clamp(lerp(0.66, 1.08, ph.crownFlare / 1.18), 0.58, 1.12) * radMix;
    zenithCrown.position.y = 5.95 * lerp(0.80, 1.05, smoothstep(0, 1, heightNorm)) + 0.05 * Math.sin(t * 3.4);
    zenithCrown.scale.set(crownS, clamp(ph.crownFlare, 0.42, 1.14), crownS);
    zenithCrown.rotation.y = -t * 1.40 + slot.phaseOffset;
  }

  const sparks = slot.partLists.tn_storm_sparks;
  if (sparks) {
    const sparkScale = clamp(0.45 + 0.65 * ph.shardThrust, 0.35, 1.15);
    for (let i = 0; i < sparks.length && i < TN_STORM_SPARK_SPECS.length; i++) {
      const sp = TN_STORM_SPARK_SPECS[i];
      const m = sparks[i];
      const ang = sp.baseAngle + t * sp.speed + slot.phaseOffset;
      const rad = sp.radius * coilXZ;
      const yPos = Math.max(0.55, sp.baseY * coilYScale + sp.bobAmp * Math.sin(t * 4.2 + i * 1.3));
      m.position.set(Math.cos(ang) * rad, yPos, Math.sin(ang) * rad);
      m.rotation.set(sp.tiltX + t * 2.4, ang, sp.tiltZ + t * 1.9);
      m.scale.setScalar(sparkScale);
    }
  }
}

// ============================================================================
// Archetype 4: nightlord_abyssal_pillar (Abyssal Pillar)
// ============================================================================

function buildNightlordAbyssalPillarSlot(ctx: NovaPillarBuildCtx): void {
  // --- 1. Gothic Obsidian-and-Gilt Eclipse Ritual Circle (groundLayer, yBase >= 0.022, scale.y === 1.0 ALWAYS) ---
  const foundationGeo = ctx.trackGeo(
    buildPillarRingGeo(2.58, 2.98, 0.024, 48, { yBase: 0.022, bevelRatio: 0.20 }),
  );
  const foundationMesh = new THREE.Mesh(foundationGeo, ctx.darkCoreMat);
  foundationMesh.name = 'nl_ritual_foundation';
  ctx.groundLayer.add(foundationMesh);
  ctx.parts.nl_ritual_foundation = foundationMesh;

  const eclipseBezelGeo = ctx.trackGeo(
    buildPillarRingGeo(2.64, 2.88, 0.044, 60, {
      yBase: 0.027,
      crestLift: 0.065,
      scallopFreq: 6,
      scallopAmp: 0.065,
      bevelRatio: 0.22,
      shade: {
        baseHex: TN_OBSIDIAN_BASE,
        rimHex: TN_OBSIDIAN_GILT_RIM,
        aoStrength: 0.34,
        metallicSpec: 0.50,
      },
    }),
  );
  const eclipseBezelMesh = new THREE.Mesh(eclipseBezelGeo, ctx.shadedMat);
  eclipseBezelMesh.name = 'nl_eclipse_bezel';
  ctx.groundLayer.add(eclipseBezelMesh);
  ctx.parts.nl_eclipse_bezel = eclipseBezelMesh;

  const runeRingGeo = ctx.trackGeo(
    buildPillarRingGeo(1.78, 1.90, 0.022, 48, { yBase: 0.032, bevelRatio: 0.24 }),
  );
  const runeRingMesh = new THREE.Mesh(runeRingGeo, ctx.primaryMat);
  runeRingMesh.name = 'nl_rune_ring';
  ctx.groundLayer.add(runeRingMesh);
  ctx.parts.nl_rune_ring = runeRingMesh;

  // Twin opposed antique-gold eclipse floor crescents (r = 1.06..1.16, yBase = 0.028)
  const floorCrescentsGroup = new THREE.Group();
  floorCrescentsGroup.name = 'nl_floor_crescents';
  ctx.groundLayer.add(floorCrescentsGroup);
  ctx.parts.nl_floor_crescents = floorCrescentsGroup;

  const crescentArc = Math.PI * 0.78;
  const crescentGeoA = ctx.trackGeo(
    buildPillarRingGeo(1.06, 1.16, 0.022, 28, {
      yBase: 0.028,
      startAngle: 0.11 * Math.PI,
      arcAngle: crescentArc,
      bevelRatio: 0.24,
    }),
  );
  const crescentMeshA = new THREE.Mesh(crescentGeoA, ctx.secondaryMat);
  crescentMeshA.name = 'nl_floor_crescent_a';
  floorCrescentsGroup.add(crescentMeshA);

  const crescentGeoB = ctx.trackGeo(
    buildPillarRingGeo(1.06, 1.16, 0.022, 28, {
      yBase: 0.028,
      startAngle: 1.11 * Math.PI,
      arcAngle: crescentArc,
      bevelRatio: 0.24,
    }),
  );
  const crescentMeshB = new THREE.Mesh(crescentGeoB, ctx.secondaryMat);
  crescentMeshB.name = 'nl_floor_crescent_b';
  floorCrescentsGroup.add(crescentMeshB);

  // 6 Upturned Dark-Basalt Claw-Buttresses anchored at r = 2.68m, position.y = 0.026 (local y starts at 0.0
  // so scaling claw.scale.y NEVER drops below y = 0.026 -> world minY >= 0.020m >= 0.015m!)
  // Curves inward from r = 2.68m toward r = 2.30m (strictly outside the 2.18m obsidian gravity-well ribs!)
  const clawRings: readonly PillarLoftRing[] = [
    { y: 0.00, rx: 0.17, rz: 0.14, xOffset: 0.00 },
    { y: 0.24, rx: 0.15, rz: 0.12, xOffset: -0.04 },
    { y: 0.56, rx: 0.12, rz: 0.10, xOffset: -0.14 },
    { y: 0.88, rx: 0.08, rz: 0.07, xOffset: -0.27 },
    { y: 1.15, rx: 0.02, rz: 0.02, xOffset: -0.38 },
  ];
  const clawGeo = ctx.trackGeo(
    buildPillarLoftGeo(clawRings, 6, TN_BASALT_BASE, TN_OBSIDIAN_GILT_RIM, {
      aoStrength: 0.36,
      metallicSpec: 0.46,
      flatFacet: true,
    }),
  );
  const clawVeinRings: readonly PillarLoftRing[] = [
    { y: 0.08, rx: 0.028, rz: 0.022, xOffset: -0.12 },
    { y: 0.52, rx: 0.022, rz: 0.018, xOffset: -0.22 },
    { y: 0.94, rx: 0.012, rz: 0.010, xOffset: -0.33 },
  ];
  const clawVeinGeo = ctx.trackGeo(
    buildPillarLoftGeo(clawVeinRings, 4, 0x7a28c8, TN_OBSIDIAN_GILT_RIM, { bakeColor: false }),
  );

  const clawButtresses: THREE.Object3D[] = [];
  for (let i = 0; i < 6; i++) {
    const clawPivot = new THREE.Group();
    clawPivot.name = `nl_claw_buttress_${i}`;
    clawPivot.rotation.y = (i / 6) * TAU + Math.PI / 6;

    const clawAnchor = new THREE.Group();
    clawAnchor.name = `nl_claw_anchor_${i}`;
    clawAnchor.position.set(2.68, 0.026, 0);

    const clawMesh = new THREE.Mesh(clawGeo, ctx.shadedMat);
    clawMesh.name = `nl_claw_body_${i}`;
    clawAnchor.add(clawMesh);

    const veinMesh = new THREE.Mesh(clawVeinGeo, ctx.primaryMat);
    veinMesh.name = `nl_claw_rune_vein_${i}`;
    clawAnchor.add(veinMesh);

    clawPivot.add(clawAnchor);
    ctx.groundLayer.add(clawPivot);
    clawButtresses.push(clawAnchor);
  }
  ctx.partLists.nl_claw_buttresses = clawButtresses;

  // --- 2. Silky Low-Alpha Dusk-Violet Singularity Beam & Twin Helical Violet-Gold Eclipse Arcs (beamLayer) ---
  ctx.beamLayer.position.y = 0.032;

  const voidNeedleRings: readonly PillarLoftRing[] = [
    { y: 0.06, rx: 0.14, ridgeAmp: 0.12, ridgeFreq: 6 },
    { y: 1.35, rx: 0.11, ridgeAmp: 0.12, ridgeFreq: 6 },
    { y: 2.65, rx: 0.08, ridgeAmp: 0.10, ridgeFreq: 6 },
    { y: 3.95, rx: 0.09, ridgeAmp: 0.10, ridgeFreq: 6 },
    { y: 5.15, rx: 0.03, ridgeAmp: 0.05, ridgeFreq: 6 },
  ];
  const voidNeedleGeo = ctx.trackGeo(
    buildPillarLoftGeo(voidNeedleRings, 8, 0x0b0716, TN_OBSIDIAN_GILT_RIM, { bakeColor: false }),
  );
  const voidNeedleMesh = new THREE.Mesh(voidNeedleGeo, ctx.darkCoreMat);
  voidNeedleMesh.name = 'nl_void_needle';
  ctx.beamLayer.add(voidNeedleMesh);
  ctx.parts.nl_void_needle = voidNeedleMesh;

  // Open-ended graceful waisted hourglass singularity beam terminating cleanly into the Dark-Sun base (y <= 5.15m, uMaxAlpha <= 0.34!)
  const singularityRings: readonly PillarLoftRing[] = [
    { y: 0.08, rx: 0.88 },
    { y: 0.90, rx: 0.76 },
    { y: 1.80, rx: 0.64 },
    { y: 2.65, rx: 0.58 },
    { y: 3.55, rx: 0.64 },
    { y: 4.35, rx: 0.72 },
    { y: 5.15, rx: 0.76 },
  ];
  const singularityGeo = ctx.trackGeo(
    buildPillarLoftGeo(singularityRings, 24, 0x2a0f4c, TN_OBSIDIAN_GILT_RIM, {
      capTop: false,
      capBottom: false,
      bakeColor: false,
    }),
  );
  const singularityMesh = new THREE.Mesh(singularityGeo, ctx.auraMat);
  singularityMesh.name = 'nl_singularity_beam';
  ctx.beamLayer.add(singularityMesh);
  ctx.parts.nl_singularity_beam = singularityMesh;

  // Twin Smooth Helical Violet-Gold Eclipse Arcs (34 smooth Catmull-Rom segments >= 26, aspect: 2.5!)
  const eclipseArcs: THREE.Object3D[] = [];
  for (let i = 0; i < 2; i++) {
    const baseA = i * Math.PI;
    const arcGroup = new THREE.Group();
    arcGroup.name = `nl_eclipse_arc_${i}`;

    const darkPts = tnBuildEclipseArcControlPoints(baseA, -0.015, 0.0);
    const darkArcGeo = ctx.trackGeo(
      buildPillarCatmullTubeGeo(darkPts, 34, 0.015, 0.022, 0.009, 5, { aspect: 2.2 }),
    );
    const darkArcMesh = new THREE.Mesh(darkArcGeo, ctx.darkCoreMat);
    darkArcMesh.name = `nl_eclipse_arc_core_${i}`;
    arcGroup.add(darkArcMesh);

    const violetPts = tnBuildEclipseArcControlPoints(baseA + 0.05, 0.012, 0.0);
    const violetArcGeo = ctx.trackGeo(
      buildPillarCatmullTubeGeo(violetPts, 34, 0.018, 0.026, 0.010, 5, { aspect: 2.5 }),
    );
    const violetArcMesh = new THREE.Mesh(violetArcGeo, ctx.primaryMat);
    violetArcMesh.name = `nl_eclipse_arc_violet_${i}`;
    arcGroup.add(violetArcMesh);

    const goldPts = tnBuildEclipseArcControlPoints(baseA - 0.06, 0.024, 0.04);
    const goldArcGeo = ctx.trackGeo(
      buildPillarCatmullTubeGeo(goldPts, 34, 0.010, 0.014, 0.006, 4, { aspect: 1.7 }),
    );
    const goldArcMesh = new THREE.Mesh(goldArcGeo, ctx.secondaryMat);
    goldArcMesh.name = `nl_eclipse_arc_gold_${i}`;
    arcGroup.add(goldArcMesh);

    ctx.beamLayer.add(arcGroup);
    eclipseArcs.push(arcGroup);
  }
  ctx.partLists.nl_eclipse_arcs = eclipseArcs;

  // --- 3. 6 Vertical Obsidian Gravity-Well Ribs Curving Inward (ringLayer, 28 smooth Catmull-Rom segments!) ---
  ctx.ringLayer.position.y = 0.030;

  const ribBodyPts = tnBuildGravityRibControlPoints(0.0, 0.0);
  const ribBodyGeo = ctx.trackGeo(
    buildPillarCatmullTubeGeo(ribBodyPts, 28, 0.068, 0.052, 0.012, 6, {
      aspect: 1.18,
      shade: {
        baseHex: TN_OBSIDIAN_BASE,
        rimHex: TN_OBSIDIAN_GILT_RIM,
        aoStrength: 0.34,
        metallicSpec: 0.50,
      },
    }),
  );

  const ribGoldPts = tnBuildGravityRibGiltControlPoints(ribBodyPts, 0.068, 0.052, 0.012, 4.82);
  const ribGoldGeo = ctx.trackGeo(
    buildPillarCatmullTubeGeo(ribGoldPts, 28, 0.014, 0.012, 0.005, 4, { aspect: 1.0 }),
  );

  const gravityRibs: THREE.Object3D[] = [];
  for (let i = 0; i < 6; i++) {
    const ribGroup = new THREE.Group();
    ribGroup.name = `nl_gravity_rib_${i}`;
    ribGroup.rotation.y = (i / 6) * TAU;

    const ribBodyMesh = new THREE.Mesh(ribBodyGeo, ctx.shadedMat);
    ribBodyMesh.name = `nl_gravity_rib_obsidian_${i}`;
    ribGroup.add(ribBodyMesh);

    const ribGoldMesh = new THREE.Mesh(ribGoldGeo, ctx.secondaryMat);
    ribGoldMesh.name = `nl_gravity_rib_gilt_${i}`;
    ribGroup.add(ribGoldMesh);

    ctx.ringLayer.add(ribGroup);
    gravityRibs.push(ribGroup);
  }
  ctx.partLists.nl_gravity_ribs = gravityRibs;

  // --- 4. Floating Golden-Rimmed Dark-Sun Eclipse Crown at Zenith (y = 5.65m) + 12 Void Shards (crownLayer) ---
  const darkSunCrown = new THREE.Group();
  darkSunCrown.name = 'nl_dark_sun_crown';
  darkSunCrown.position.y = 5.65;
  ctx.crownLayer.add(darkSunCrown);
  ctx.parts.nl_dark_sun_crown = darkSunCrown;

  const darkSunCoreGroup = new THREE.Group();
  darkSunCoreGroup.name = 'nl_dark_sun_core';
  darkSunCrown.add(darkSunCoreGroup);
  ctx.parts.nl_dark_sun_core = darkSunCoreGroup;

  // Pitch-obsidian oblate Dark-Sun orb
  const orbRings: readonly PillarLoftRing[] = [
    { y: -0.44, rx: 0.06 },
    { y: -0.36, rx: 0.34 },
    { y: -0.22, rx: 0.54 },
    { y: -0.08, rx: 0.64 },
    { y: 0.00, rx: 0.66 },
    { y: 0.08, rx: 0.64 },
    { y: 0.22, rx: 0.54 },
    { y: 0.36, rx: 0.34 },
    { y: 0.44, rx: 0.06 },
  ];
  const orbGeo = ctx.trackGeo(
    buildPillarLoftGeo(orbRings, 18, 0x0a0612, TN_OBSIDIAN_GILT_RIM, { bakeColor: false }),
  );
  const orbMesh = new THREE.Mesh(orbGeo, ctx.darkCoreMat);
  orbMesh.name = 'nl_dark_sun_orb';
  darkSunCoreGroup.add(orbMesh);

  // Crisp glowing antique-gold equatorial corona rim hugging the Dark-Sun orb for unmistakable eclipse silhouette
  const orbCoronaGeo = ctx.trackGeo(
    buildPillarRingGeo(0.66, 0.72, 0.050, 40, {
      yBase: -0.025,
      crestLift: 0.014,
      bevelRatio: 0.24,
    }),
  );
  const orbCoronaMesh = new THREE.Mesh(orbCoronaGeo, ctx.secondaryMat);
  orbCoronaMesh.name = 'nl_dark_sun_corona_rim';
  darkSunCoreGroup.add(orbCoronaMesh);

  const orbGirdleGeo = ctx.trackGeo(
    buildPillarRingGeo(0.72, 0.82, 0.044, 36, {
      yBase: -0.022,
      crestLift: 0.014,
      scallopFreq: 6,
      scallopAmp: 0.022,
      shade: {
        baseHex: TN_OBSIDIAN_BASE,
        rimHex: TN_OBSIDIAN_GILT_RIM,
        aoStrength: 0.30,
        metallicSpec: 0.56,
      },
    }),
  );
  const orbGirdleMesh = new THREE.Mesh(orbGirdleGeo, ctx.shadedMat);
  orbGirdleMesh.name = 'nl_dark_sun_girdle';
  darkSunCoreGroup.add(orbGirdleMesh);

  // 3-layer sculpted obsidian-and-antique-gold eclipse halo ring (r = 0.94..1.25, cleanly outside r = 0.82 girdle!)
  const eclipseHaloGroup = new THREE.Group();
  eclipseHaloGroup.name = 'nl_eclipse_halo';
  eclipseHaloGroup.rotation.z = 14 * (Math.PI / 180);
  darkSunCrown.add(eclipseHaloGroup);
  ctx.parts.nl_eclipse_halo = eclipseHaloGroup;

  const haloInnerBevelGeo = ctx.trackGeo(
    buildPillarRingGeo(0.94, 1.00, 0.052, 48, {
      yBase: -0.026,
      bevelRatio: 0.22,
    }),
  );
  const haloInnerBevelMesh = new THREE.Mesh(haloInnerBevelGeo, ctx.darkCoreMat);
  haloInnerBevelMesh.name = 'nl_eclipse_halo_inner_bevel';
  eclipseHaloGroup.add(haloInnerBevelMesh);

  const haloObsidianBodyGeo = ctx.trackGeo(
    buildPillarRingGeo(0.98, 1.20, 0.072, 48, {
      yBase: -0.036,
      crestLift: 0.028,
      scallopFreq: 6,
      scallopAmp: 0.028,
      bevelRatio: 0.22,
      shade: {
        baseHex: TN_OBSIDIAN_BASE,
        rimHex: TN_OBSIDIAN_GILT_RIM,
        aoStrength: 0.30,
        metallicSpec: 0.56,
      },
    }),
  );
  const haloObsidianBodyMesh = new THREE.Mesh(haloObsidianBodyGeo, ctx.shadedMat);
  haloObsidianBodyMesh.name = 'nl_eclipse_halo_body';
  eclipseHaloGroup.add(haloObsidianBodyMesh);

  const haloGoldRimGeo = ctx.trackGeo(
    buildPillarRingGeo(1.18, 1.25, 0.032, 48, {
      yBase: -0.016,
      crestLift: 0.010,
      scallopFreq: 6,
      scallopAmp: 0.028,
      bevelRatio: 0.26,
    }),
  );
  const haloGoldRimMesh = new THREE.Mesh(haloGoldRimGeo, ctx.secondaryMat);
  haloGoldRimMesh.name = 'nl_eclipse_gold_halo_rim';
  eclipseHaloGroup.add(haloGoldRimMesh);

  // 6 Gothic Crown Finials rising cleanly from the eclipse halo (r = 1.10m)
  const finialRings: readonly PillarLoftRing[] = [
    { y: 0.02, rx: 0.058, xOffset: 0.00 },
    { y: 0.20, rx: 0.044, xOffset: 0.04 },
    { y: 0.40, rx: 0.024, xOffset: 0.08 },
    { y: 0.56, rx: 0.008, xOffset: 0.11 },
  ];
  const finialGeo = ctx.trackGeo(
    buildPillarLoftGeo(finialRings, 6, TN_OBSIDIAN_BASE, TN_OBSIDIAN_GILT_RIM, {
      aoStrength: 0.30,
      metallicSpec: 0.54,
      flatFacet: true,
    }),
  );
  const crownFinials: THREE.Object3D[] = [];
  for (let i = 0; i < 6; i++) {
    const finialPivot = new THREE.Group();
    finialPivot.name = `nl_crown_finial_pivot_${i}`;
    finialPivot.rotation.y = (i / 6) * TAU;
    const finialMesh = new THREE.Mesh(finialGeo, ctx.shadedMat);
    finialMesh.name = `nl_crown_finial_${i}`;
    finialMesh.position.set(1.10, 0.02, 0);
    finialPivot.add(finialMesh);
    eclipseHaloGroup.add(finialPivot);
    crownFinials.push(finialPivot);
  }
  ctx.partLists.nl_crown_finials = crownFinials;

  // Tilted outer dusk-violet halo (r = 1.42..1.56, cleanly outside r = 1.24 gold halo, tilt -13 deg!)
  const outerVioletHaloGroup = new THREE.Group();
  outerVioletHaloGroup.name = 'nl_outer_violet_halo';
  outerVioletHaloGroup.rotation.z = -13 * (Math.PI / 180);
  darkSunCrown.add(outerVioletHaloGroup);
  ctx.parts.nl_outer_violet_halo = outerVioletHaloGroup;

  const outerVioletGeo = ctx.trackGeo(
    buildPillarRingGeo(1.42, 1.56, 0.040, 48, { yBase: -0.020, bevelRatio: 0.24 }),
  );
  const outerVioletMesh = new THREE.Mesh(outerVioletGeo, ctx.primaryMat);
  outerVioletMesh.name = 'nl_outer_violet_halo_ring';
  outerVioletHaloGroup.add(outerVioletMesh);

  // 12 Orbiting Flat-Faceted Obsidian Void-Shards (flatFacet: true, y >= 1.10m >> 0.45m!)
  const shardRings: readonly PillarLoftRing[] = [
    { y: -0.18, rx: 0.010 },
    { y: -0.04, rx: 0.072, rz: 0.048 },
    { y: 0.06, rx: 0.062, rz: 0.044 },
    { y: 0.22, rx: 0.008 },
  ];
  const shardGeo = ctx.trackGeo(
    buildPillarLoftGeo(shardRings, 5, TN_OBSIDIAN_BASE, TN_OBSIDIAN_GILT_RIM, {
      aoStrength: 0.30,
      metallicSpec: 0.56,
      flatFacet: true,
    }),
  );
  const shardCoreRings: readonly PillarLoftRing[] = [
    { y: -0.10, rx: 0.006 },
    { y: 0.00, rx: 0.028 },
    { y: 0.12, rx: 0.006 },
  ];
  const shardCoreGeo = ctx.trackGeo(
    buildPillarLoftGeo(shardCoreRings, 4, 0xd89828, 0xf2c450, { bakeColor: false, flatFacet: true }),
  );

  const voidShards: THREE.Object3D[] = [];
  for (let i = 0; i < TN_VOID_SHARD_SPECS.length; i++) {
    const vs = TN_VOID_SHARD_SPECS[i];
    const shardGroup = new THREE.Group();
    shardGroup.name = `nl_void_shard_${i}`;
    shardGroup.position.set(Math.cos(vs.baseAngle) * vs.radius, vs.baseY, Math.sin(vs.baseAngle) * vs.radius);

    const shardBody = new THREE.Mesh(shardGeo, ctx.shadedMat);
    shardBody.name = `nl_void_shard_body_${i}`;
    shardGroup.add(shardBody);

    if (i % 2 === 0) {
      const shardAccent = new THREE.Mesh(shardCoreGeo, ctx.secondaryMat);
      shardAccent.name = `nl_void_shard_gilt_${i}`;
      shardAccent.position.y = 0.04;
      shardGroup.add(shardAccent);
    }

    ctx.crownLayer.add(shardGroup);
    voidShards.push(shardGroup);
  }
  ctx.partLists.nl_void_shards = voidShards;
}

function animateNightlordAbyssalPillar(
  slot: NovaPillarSlot,
  ph: NovaPillarPhaseState,
  t: number,
): void {
  const vis = ph.visibility;
  const surge = ph.surge;
  const radRatio = clamp(slot.radiusM / slot.spec.radiusM, 0.55, 1.65);
  const radMix = lerp(1.0, radRatio, 0.40);

  // Strictly enforce silky low-alpha singularity beam (uMaxAlpha <= 0.34!)
  slot.auraMat.uniforms.uMaxAlpha.value = Math.min(slot.spec.maxShellAlpha, 0.34);

  // Material opacity & clamped HDR (<= 1.66)
  slot.shadedMat.opacity = clamp(vis * 0.98, 0, 0.98);
  slot.darkCoreMat.opacity = clamp(vis * 0.96, 0, 0.96);
  slot.primaryMat.opacity = clamp(vis * (0.78 + 0.18 * surge), 0, 0.95);
  slot.secondaryMat.opacity = clamp(vis * (0.80 + 0.16 * surge), 0, 0.95);

  const hdrGain = 0.78 + 0.24 * surge;
  const secGain = 0.80 + 0.20 * surge;
  setPillarHDR(
    slot.primaryMat.color,
    slot.primaryRgb[0] * hdrGain,
    slot.primaryRgb[1] * hdrGain,
    slot.primaryRgb[2] * hdrGain,
    1.66,
  );
  setPillarHDR(
    slot.secondaryMat.color,
    slot.secondaryRgb[0] * secGain,
    slot.secondaryRgb[1] * secGain,
    slot.secondaryRgb[2] * secGain,
    1.66,
  );

  // Ground ritual circle: scale.y === 1.0 ALWAYS, primary perimeter rings stay mounted so Box3 stays non-empty at u = 0 & u = 0.99!
  const gXZ = ph.groundScale * radRatio;
  slot.groundLayer.scale.set(gXZ, 1.0, gXZ);
  slot.groundLayer.visible = true;

  const foundation = slot.parts.nl_ritual_foundation;
  if (foundation) {
    foundation.visible = true;
  }
  const eclipseBezel = slot.parts.nl_eclipse_bezel;
  if (eclipseBezel) {
    eclipseBezel.visible = true;
    eclipseBezel.rotation.y = -t * 0.16 + slot.phaseOffset;
  }
  const runeRing = slot.parts.nl_rune_ring;
  if (runeRing) {
    runeRing.visible = vis > 0 || ph.u <= 0.001;
    runeRing.rotation.y = t * 0.62 + slot.phaseOffset;
  }
  const crescents = slot.parts.nl_floor_crescents;
  if (crescents) {
    crescents.visible = vis > 0 || ph.u <= 0.001;
    crescents.rotation.y = -t * 0.88 + slot.phaseOffset;
  }

  // Upturned basalt claw-buttresses erupt smoothly from y = 0.026 (pinned base -> minY >= 0.020m ALWAYS!)
  const claws = slot.partLists.nl_claw_buttresses;
  if (claws) {
    const clawY = clamp(lerp(0.24, 1.04, ph.shardThrust), 0.22, 1.06);
    const clawXZ = clamp(lerp(0.65, 1.02, ph.shardThrust), 0.62, 1.04);
    for (let i = 0; i < claws.length; i++) {
      claws[i].scale.set(clawXZ, clawY, clawXZ);
    }
  }

  // Singularity beam & twin helical violet-gold eclipse arcs: strictly inside gravity-well ribs (beamXZ < ribXZ)
  const radNorm = clamp(ph.beamRadiusScale / 1.18, 0, 1);
  const beamXZ = clamp(lerp(0.24, 0.98, radNorm), 0.22, 0.98) * radMix;
  const ribXZ = clamp(lerp(0.84, 1.06, radNorm), 0.82, 1.06) * radMix;

  slot.beamLayer.position.y = 0.032;
  slot.beamLayer.scale.set(beamXZ, clamp(ph.beamHeightScale, 0.12, 1.14), beamXZ);
  slot.beamLayer.rotation.y = t * 0.58 + slot.phaseOffset;
  slot.beamLayer.visible = vis > 0;

  const arcs = slot.partLists.nl_eclipse_arcs;
  if (arcs) {
    for (let i = 0; i < arcs.length; i++) {
      arcs[i].rotation.y = t * 0.92;
    }
  }

  // 6 Vertical Obsidian Gravity-Well Ribs curving inward (ringLayer)
  const heightNorm = clamp(ph.beamHeightScale / 1.16, 0, 1);
  const ribY = lerp(0.42, 1.04, smoothstep(0, 1, heightNorm));
  slot.ringLayer.position.y = 0.030;
  slot.ringLayer.scale.set(ribXZ, ribY, ribXZ);
  slot.ringLayer.rotation.y = -t * 0.24 + slot.phaseOffset;
  slot.ringLayer.visible = vis > 0;

  // Floating Dark-Sun Eclipse Crown at zenith & 12 orbiting faceted obsidian void-shards (crownLayer)
  slot.crownLayer.scale.set(1, 1, 1);
  slot.crownLayer.visible = vis > 0;

  const darkSunCrown = slot.parts.nl_dark_sun_crown;
  if (darkSunCrown) {
    const crownS = clamp(lerp(0.58, 1.06, ph.crownFlare / 1.18), 0.54, 1.08) * radMix;
    // Hover cleanly above gravity-well rib tops at EVERY phase!
    const crownY = 5.65 * lerp(0.82, 1.07, smoothstep(0, 1, heightNorm)) + 0.06 * Math.sin(t * 2.2 + slot.phaseOffset);
    darkSunCrown.position.y = crownY;
    darkSunCrown.scale.set(crownS, crownS, crownS);

    const coreGroup = slot.parts.nl_dark_sun_core;
    if (coreGroup) {
      coreGroup.rotation.y = t * 0.72;
    }
    const eclipseHalo = slot.parts.nl_eclipse_halo;
    if (eclipseHalo) {
      eclipseHalo.rotation.y = -t * 1.15 + slot.phaseOffset;
    }
    const outerHalo = slot.parts.nl_outer_violet_halo;
    if (outerHalo) {
      outerHalo.rotation.y = t * 1.55 + slot.phaseOffset;
    }
  }

  const shards = slot.partLists.nl_void_shards;
  if (shards) {
    const shardS = clamp(0.42 + 0.64 * ph.shardThrust, 0.36, 1.12);
    const shardYScale = lerp(0.76, 1.02, smoothstep(0, 1, heightNorm));
    for (let i = 0; i < shards.length && i < TN_VOID_SHARD_SPECS.length; i++) {
      const vs = TN_VOID_SHARD_SPECS[i];
      const sg = shards[i];
      const ang = vs.baseAngle + t * vs.speed + slot.phaseOffset;
      const rad = vs.radius * ribXZ;
      const yPos = Math.max(0.70, vs.baseY * shardYScale + vs.bobAmp * Math.sin(t * 2.6 + i * 0.9));
      sg.position.set(Math.cos(ang) * rad, yPos, Math.sin(ang) * rad);
      sg.rotation.set(vs.tiltX + t * 0.95, ang + t * 0.8, vs.tiltZ + t * 0.72);
      sg.scale.setScalar(shardS);
    }
  }
}

// ============================================================================
// 5. Slot Factory, Standalone Model Builder & 12-Slot Zero-Alloc Pool View
// ============================================================================

function buildPillarSlotInternal(kind: NovaPillarKind, slotIndex: number): NovaPillarSlot {
  const spec = PILLAR_SPEC_BY_KIND.get(kind) ?? NOVA_PILLAR_SPECS[0];
  const ownedGeos: THREE.BufferGeometry[] = [];
  const ownedMats: THREE.Material[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(geo: T): T => {
    ownedGeos.push(geo);
    return geo;
  };

  const shadedMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    vertexColors: true,
    transparent: true,
    opacity: 0.98,
    blending: THREE.NormalBlending,
    side: THREE.DoubleSide,
  });

  const primaryMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(spec.primaryHdr[0], spec.primaryHdr[1], spec.primaryHdr[2]),
    transparent: true,
    opacity: 0.94,
    blending: THREE.NormalBlending,
    toneMapped: false,
    side: THREE.DoubleSide,
  });

  const secondaryMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(spec.secondaryHdr[0], spec.secondaryHdr[1], spec.secondaryHdr[2]),
    transparent: true,
    opacity: 0.90,
    blending: THREE.NormalBlending,
    toneMapped: false,
    side: THREE.DoubleSide,
  });

  const darkCoreMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(spec.darkCoreRgb[0], spec.darkCoreRgb[1], spec.darkCoreRgb[2]),
    transparent: true,
    opacity: 0.96,
    blending: THREE.NormalBlending,
    side: THREE.DoubleSide,
  });

  const auraMat = createPillarAuraMaterial(spec);

  ownedMats.push(shadedMat, primaryMat, secondaryMat, darkCoreMat, auraMat);

  const root = new THREE.Group();
  root.name = `nova_pillar_${kind}_${slotIndex}`;
  root.visible = false;

  const pillarPivot = new THREE.Group();
  pillarPivot.name = `nova_pillar_pivot_${kind}_${slotIndex}`;
  pillarPivot.rotation.order = 'YXZ';
  root.add(pillarPivot);

  const groundLayer = new THREE.Group();
  groundLayer.name = `nova_pillar_ground_${kind}_${slotIndex}`;
  pillarPivot.add(groundLayer);

  const beamLayer = new THREE.Group();
  beamLayer.name = `nova_pillar_beam_${kind}_${slotIndex}`;
  pillarPivot.add(beamLayer);

  const ringLayer = new THREE.Group();
  ringLayer.name = `nova_pillar_rings_${kind}_${slotIndex}`;
  pillarPivot.add(ringLayer);

  const crownLayer = new THREE.Group();
  crownLayer.name = `nova_pillar_crown_${kind}_${slotIndex}`;
  pillarPivot.add(crownLayer);

  const parts: Record<string, THREE.Object3D> = {};
  const partLists: Record<string, THREE.Object3D[]> = {};

  const ctx: NovaPillarBuildCtx = {
    kind,
    spec,
    groundLayer,
    beamLayer,
    ringLayer,
    crownLayer,
    shadedMat,
    primaryMat,
    secondaryMat,
    darkCoreMat,
    auraMat,
    parts,
    partLists,
    trackGeo,
  };

  if (kind === 'solar_zenith_column') {
    buildSolarZenithColumnSlot(ctx);
  } else if (kind === 'glacial_spire_eruption') {
    buildGlacialSpireEruptionSlot(ctx);
  } else if (kind === 'tempest_fulmination_pillar') {
    buildTempestFulminationPillarSlot(ctx);
  } else {
    buildNightlordAbyssalPillarSlot(ctx);
  }

  return {
    kind,
    spec,
    slotIndex,
    root,
    pillarPivot,
    groundLayer,
    beamLayer,
    ringLayer,
    crownLayer,
    shadedMat,
    primaryMat,
    secondaryMat,
    darkCoreMat,
    auraMat,
    parts,
    partLists,
    ownedGeos,
    ownedMats,
    primaryRgb: [spec.primaryHdr[0], spec.primaryHdr[1], spec.primaryHdr[2]],
    secondaryRgb: [spec.secondaryHdr[0], spec.secondaryHdr[1], spec.secondaryHdr[2]],
    active: false,
    id: 0,
    age: 0,
    duration: spec.defaultDuration,
    radiusM: spec.radiusM,
    scaleFactor: spec.defaultScale,
    yaw: 0,
    phase: 'telegraph',
    progress: 0,
    spawnSeq: 0,
    phaseOffset: slotIndex * 1.91,
  };
}

function animatePillarSlot(slot: NovaPillarSlot, ph: NovaPillarPhaseState, t: number): void {
  slot.phase = ph.phase;
  slot.progress = ph.u;

  slot.auraMat.uniforms.uTime.value = t;
  slot.auraMat.uniforms.uOpacity.value = clamp(ph.visibility * 0.92, 0, 0.94);
  slot.auraMat.uniforms.uSurge.value = ph.surge;
  slot.auraMat.uniforms.uMaxAlpha.value = slot.spec.maxShellAlpha;

  // Keep vertical scale >= 0.78 so grounded sanctuary seals/stators (y >= 0.022) NEVER dip below minY = 0.015m
  const s = clamp(slot.scaleFactor, 0.45, 3.0);
  slot.pillarPivot.scale.set(s, Math.max(0.78, s), s);
  slot.pillarPivot.rotation.set(0, slot.yaw, 0);

  if (slot.kind === 'solar_zenith_column') {
    animateSolarZenithColumn(slot, ph, t);
  } else if (slot.kind === 'glacial_spire_eruption') {
    animateGlacialSpireEruption(slot, ph, t);
  } else if (slot.kind === 'tempest_fulmination_pillar') {
    animateTempestFulminationPillar(slot, ph, t);
  } else {
    animateNightlordAbyssalPillar(slot, ph, t);
  }
}

function applyPillarColorTint(slot: NovaPillarSlot, colorHex?: number): void {
  if (typeof colorHex === 'number' && Number.isFinite(colorHex)) {
    const [lr, lg, lb] = srgbHexToLinear(colorHex);
    const maxC = Math.max(lr, lg, lb, 1e-4);
    const normScale = 1.54 / maxC;
    slot.primaryRgb[0] = clamp(lr * normScale, 0.08, 1.64);
    slot.primaryRgb[1] = clamp(lg * normScale, 0.08, 1.64);
    slot.primaryRgb[2] = clamp(lb * normScale, 0.08, 1.64);
  } else {
    slot.primaryRgb[0] = slot.spec.primaryHdr[0];
    slot.primaryRgb[1] = slot.spec.primaryHdr[1];
    slot.primaryRgb[2] = slot.spec.primaryHdr[2];
  }
  slot.auraMat.uniforms.uPrimaryColor.value.setRGB(
    slot.primaryRgb[0],
    slot.primaryRgb[1],
    slot.primaryRgb[2],
  );
  slot.secondaryRgb[0] = slot.spec.secondaryHdr[0];
  slot.secondaryRgb[1] = slot.spec.secondaryHdr[1];
  slot.secondaryRgb[2] = slot.spec.secondaryHdr[2];
}

/**
 * Builds a standalone sculpted 3D nova-pillar model posed at peak ignition/nova eruption
 * (`progress = 0.38` by default) for codex previews, studio inspection, or direct scene mounting.
 */
export function createNovaPillarModel(
  kind: NovaPillarKind,
  options?: NovaPillarModelOpts,
): NovaPillarModel {
  const safeKind: NovaPillarKind = PILLAR_SPEC_BY_KIND.has(kind) ? kind : 'solar_zenith_column';
  const slot = buildPillarSlotInternal(safeKind, 0);
  const rawU = options?.progress !== undefined ? options.progress : options?.uNorm;
  const u = clamp(safeNum(rawU, 0.38), 0, 0.999);
  const t = safeNum(options?.time, 1.25);

  slot.scaleFactor = clamp(safeNum(options?.scale, slot.spec.defaultScale), 0.45, 3.0);
  slot.radiusM = clamp(safeNum(options?.radiusM, slot.spec.radiusM), 2.0, 20.0);
  slot.yaw = safeNum(options?.yaw, 0);
  applyPillarColorTint(slot, options?.colorHex);

  slot.root.visible = true;
  slot.active = true;
  const ph = evalNovaPillarPhase(u, t, 0);
  animatePillarSlot(slot, ph, t);

  let disposed = false;
  return {
    kind: slot.kind,
    spec: slot.spec,
    root: slot.root,
    pillarPivot: slot.pillarPivot,
    groundLayer: slot.groundLayer,
    beamLayer: slot.beamLayer,
    ringLayer: slot.ringLayer,
    crownLayer: slot.crownLayer,
    shadedMat: slot.shadedMat,
    primaryMat: slot.primaryMat,
    secondaryMat: slot.secondaryMat,
    darkCoreMat: slot.darkCoreMat,
    auraMat: slot.auraMat,
    parts: slot.parts,
    partLists: slot.partLists,
    ownedGeos: slot.ownedGeos,
    ownedMats: slot.ownedMats,
    dispose(): void {
      if (disposed) return;
      disposed = true;
      for (let i = 0; i < slot.ownedGeos.length; i++) {
        slot.ownedGeos[i].dispose();
      }
      for (let i = 0; i < slot.ownedMats.length; i++) {
        slot.ownedMats[i].dispose();
      }
    },
  };
}

function extractPillarVec3(v: NovaPillarVec3Like | null | undefined): [number, number, number] {
  if (!v) return [0, 0, 0];
  if (Array.isArray(v)) {
    return [safeNum(v[0], 0), safeNum(v[1], 0), safeNum(v[2], 0)];
  }
  const obj = v as { readonly x?: unknown; readonly y?: unknown; readonly z?: unknown };
  return [safeNum(obj.x, 0), safeNum(obj.y, 0), safeNum(obj.z, 0)];
}

/** Extracts exact YXZ yaw from either scalar yaw or 3D forward vector (< 0.01 deg drift!). */
function extractPillarAimYaw(forwardOrYaw: NovaPillarAimInput | null | undefined): number {
  if (typeof forwardOrYaw === 'number') {
    return safeNum(forwardOrYaw, 0);
  }
  if (forwardOrYaw && typeof forwardOrYaw === 'object') {
    const [fx, , fz] = extractPillarVec3(forwardOrYaw);
    if (fx * fx + fz * fz > 1e-8) {
      return Math.atan2(fx, fz);
    }
  }
  return 0;
}

/**
 * Zero-allocation 12-slot (3 x 4) pooled renderer for Elemental Nova-Pillar & Sky-Beam Eruption Arts VFX.
 */
export class NovaPillarVfxView {
  public readonly group: THREE.Group;
  private readonly slots: NovaPillarSlot[] = [];
  private readonly poolsByKind: Record<NovaPillarKind, NovaPillarSlot[]>;
  private readonly infoCache: NovaPillarSlotInfo[] = [];
  private nextId = 1;
  private spawnCounter = 0;
  private simTime = 0;
  private disposed = false;

  constructor(parent?: THREE.Object3D) {
    this.group = new THREE.Group();
    this.group.name = 'nova_pillar_vfx_root';

    this.poolsByKind = {
      solar_zenith_column: [],
      glacial_spire_eruption: [],
      tempest_fulmination_pillar: [],
      nightlord_abyssal_pillar: [],
    };

    for (let k = 0; k < NOVA_PILLAR_KINDS.length; k++) {
      const kind = NOVA_PILLAR_KINDS[k];
      const bucket = this.poolsByKind[kind];
      for (let i = 0; i < NOVA_PILLAR_POOL_PER_KIND; i++) {
        const slot = buildPillarSlotInternal(kind, i);
        this.slots.push(slot);
        bucket.push(slot);
        this.group.add(slot.root);
      }
    }

    if (parent) {
      parent.add(this.group);
    }
  }

  /**
   * Spawns (or recycles the oldest slot for) a nova-pillar eruption centered at `originGroundPos`
   * aimed along `forwardOrYaw`. Sanitizes every numeric parameter against NaN/Infinity.
   */
  public spawn(
    kind: NovaPillarKind,
    originGroundPos: NovaPillarVec3Like,
    forwardOrYaw?: NovaPillarAimInput,
    opts?: NovaPillarSpawnOpts,
  ): number {
    if (this.disposed) return -1;
    const safeKind: NovaPillarKind = PILLAR_SPEC_BY_KIND.has(kind) ? kind : 'solar_zenith_column';
    const bucket = this.poolsByKind[safeKind];

    let chosen = bucket[0];
    let foundInactive = false;
    for (let i = 0; i < bucket.length; i++) {
      if (!bucket[i].active) {
        chosen = bucket[i];
        foundInactive = true;
        break;
      }
    }
    if (!foundInactive) {
      for (let i = 1; i < bucket.length; i++) {
        if (bucket[i].spawnSeq < chosen.spawnSeq) {
          chosen = bucket[i];
        }
      }
    }

    const [ox, oy, oz] = extractPillarVec3(originGroundPos);
    const yaw = extractPillarAimYaw(forwardOrYaw);
    const duration = clamp(safeNum(opts?.duration, chosen.spec.defaultDuration), 0.35, 30.0);
    const radiusM = clamp(safeNum(opts?.radiusM, chosen.spec.radiusM), 2.0, 20.0);
    const scaleFactor = clamp(safeNum(opts?.scale, chosen.spec.defaultScale), 0.45, 3.0);
    const rawU = opts?.initialProgress !== undefined ? opts.initialProgress : opts?.uNorm;
    const initProg = clamp(safeNum(rawU, 0), 0, 0.999);

    applyPillarColorTint(chosen, opts?.colorHex);

    chosen.active = true;
    chosen.id = this.nextId++;
    chosen.spawnSeq = ++this.spawnCounter;
    chosen.duration = duration;
    chosen.age = initProg * duration;
    chosen.radiusM = radiusM;
    chosen.scaleFactor = scaleFactor;
    chosen.yaw = yaw;
    chosen.root.position.set(ox, Math.max(0, oy), oz);
    chosen.root.visible = true;

    const ph = evalNovaPillarPhase(initProg, this.simTime, chosen.phaseOffset);
    animatePillarSlot(chosen, ph, this.simTime);

    return chosen.id;
  }

  /** Advances all active nova-pillar eruptions with zero per-frame heap allocations. */
  public update(dt: number, time?: number): void {
    if (this.disposed) return;
    const safeDt = clamp(safeNum(dt, 0), 0, 0.25);
    if (typeof time === 'number' && Number.isFinite(time)) {
      this.simTime = time;
    } else {
      this.simTime += safeDt;
    }

    const t = this.simTime;
    for (let i = 0; i < this.slots.length; i++) {
      const slot = this.slots[i];
      if (!slot.active) continue;

      slot.age += safeDt;
      if (slot.age >= slot.duration) {
        slot.active = false;
        slot.progress = 1;
        slot.phase = 'afterglow';
        slot.root.visible = false;
        continue;
      }

      const u = clamp(slot.age / Math.max(1e-4, slot.duration), 0, 1);
      const ph = evalNovaPillarPhase(u, t, slot.phaseOffset);
      animatePillarSlot(slot, ph, t);
    }
  }

  public getActiveCount(): number {
    let count = 0;
    for (let i = 0; i < this.slots.length; i++) {
      if (this.slots[i].active) count++;
    }
    return count;
  }

  public getActiveSlots(): readonly NovaPillarSlotInfo[] {
    this.infoCache.length = 0;
    for (let i = 0; i < this.slots.length; i++) {
      const s = this.slots[i];
      if (!s.active) continue;
      this.infoCache.push({
        id: s.id,
        kind: s.kind,
        element: s.spec.element,
        phase: s.phase,
        stage: s.phase,
        progress: s.progress,
        radiusM: s.radiusM,
        yaw: s.yaw,
        active: true,
      });
    }
    return this.infoCache;
  }

  public getActiveInstances(): readonly NovaPillarSlotInfo[] {
    return this.getActiveSlots();
  }

  public clear(): void {
    for (let i = 0; i < this.slots.length; i++) {
      const s = this.slots[i];
      s.active = false;
      s.age = 0;
      s.progress = 0;
      s.phase = 'telegraph';
      s.root.visible = false;
    }
    this.infoCache.length = 0;
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.clear();
    for (let i = 0; i < this.slots.length; i++) {
      const slot = this.slots[i];
      for (let g = 0; g < slot.ownedGeos.length; g++) {
        slot.ownedGeos[g].dispose();
      }
      for (let m = 0; m < slot.ownedMats.length; m++) {
        slot.ownedMats[m].dispose();
      }
    }
    if (this.group.parent) {
      this.group.parent.remove(this.group);
    }
  }
}
