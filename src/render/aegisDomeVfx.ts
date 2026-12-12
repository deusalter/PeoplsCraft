/**
 * Sculpted 3D Elemental Aegis-Ward Domes & Parry Sanctuaries VFX (Milestone B39).
 *
 * Pairs 1:1 with the C39 Aegis Codex (`AEGIS_DOME_IDS` & `radiusM`):
 *   1. `solar_bastion_dome`        (radiusM: 5.5) — Cathedral-ribbed bronze-and-gold bastion cage over a gilded ground sanctum ring, translucent warm grazing-Fresnel solar shell (low center alpha ~0.08-0.14), 6 arched gilded shield ribs with sunburst apex medallion & rising ember motes
 *   2. `glacial_prism_aegis`       (radiusM: 5.0) — Faceted icosahedral/hexagonal sapphire-crystal vault framed by 6 sculpted frost-granite corner stanchions & angled prismatic ice-shield plates, razor-clean grazing-Fresnel cryo shell (ZERO fishnet/waffle grids!) & orbiting crystalline frost plates
 *   3. `tempest_vortex_barrier`    (radiusM: 6.0) — Counter-rotating sculpted dragon-bronze meridian deflector hoops & aerodynamic wind-shear ribs enclosing a translucent cobalt-gold gale barrier dome, organic high-tessellation curved lightning filaments (segs >= 28, ZERO sawtooth zigzags!) between conductor posts & swirling slipstream collar
 *   4. `nightlord_eclipse_sanctum` (radiusM: 6.5) — Gothic obsidian-ribbed eclipse sanctuary dome with 6 slender curved dark-basalt arch ribs meeting at a floating golden Dark-Sun oculus crown, low-alpha grazing-Fresnel deep-violet null barrier (alpha <= 0.34, cleanly tucked inside ribs with zero seams!) & drifting obsidian dusk shards
 *
 * AAA Craft Invariants:
 *   - ZERO THREE.BoxGeometry anywhere
 *   - ZERO THREE.AdditiveBlending (100% THREE.NormalBlending on every mesh & ShaderMaterial)
 *   - HDR emissive / shader outputs strictly clamped <= AEGIS_DOME_MAX_HDR (1.80)
 *   - Explicit sRGB-to-linear vertex color decoding (Math.pow(c, 2.2)) with isotropic luminance <= 0.630 (<= 0.642 rotating, <= 0.65 world-space top-cap)
 *   - Smooth grazing-Fresnel organic dome shaders ONLY (low face-on center alpha ~0.08-0.14 so heroes inside stay crystal clear; ZERO fishnet/waffle/diamond grids, ZERO crossing-sine polka-dots, ZERO sawtooth zigzags)
 *   - Exact YXZ aim Euler order (0.00 deg drift), strict ground clearance (minY >= 0.01 across u in [0, 1] & extreme scales/radii)
 *   - Zero-allocation 12-slot pool (3 x 4), 4-stage ward choreography (deploy -> bastion_hold -> deflection_pulse -> dissolve), full NaN/Infinity sanitization & 0 unnamed nodes
 */

import * as THREE from 'three';

export const AEGIS_DOME_KINDS = [
  'solar_bastion_dome',
  'glacial_prism_aegis',
  'tempest_vortex_barrier',
  'nightlord_eclipse_sanctum',
] as const;

export type AegisDomeKind = (typeof AEGIS_DOME_KINDS)[number];
export type AegisDomeStage = 'deploy' | 'bastion_hold' | 'deflection_pulse' | 'dissolve';

export const AEGIS_DOME_MAX_HDR = 1.80;
export const AEGIS_DOME_POOL_PER_KIND = 3;
export const AEGIS_DOME_POOL_SIZE = AEGIS_DOME_KINDS.length * AEGIS_DOME_POOL_PER_KIND; // 12 slots

type RGB = readonly [number, number, number];

export interface AegisDomeSpec {
  readonly key: AegisDomeKind;
  readonly id: AegisDomeKind;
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
export const AEGIS_DOME_SPECS: readonly AegisDomeSpec[] = [
  {
    key: 'solar_bastion_dome',
    id: 'solar_bastion_dome',
    label: 'Solar Bastion Dome',
    elementLabel: 'Solar Dome',
    subtitle: 'Gilded Ward Shell · Fire Soak & Poise Guard',
    radiusM: 5.5,
    defaultDuration: 3.40,
    defaultScale: 1.0,
    patternKind: 0.0,
    maxShellAlpha: 0.56,
    primaryHdr: [1.56, 1.00, 0.16],
    secondaryHdr: [1.48, 0.48, 0.10],
    auraCoreRgb: [0.095, 0.036, 0.008],
    darkCoreRgb: [0.044, 0.022, 0.009],
  },
  {
    key: 'glacial_prism_aegis',
    id: 'glacial_prism_aegis',
    label: 'Glacial Prism Aegis',
    elementLabel: 'Frost Dome',
    subtitle: 'Faceted Ice Dome · Cryo Shield & Chill Reflect',
    radiusM: 5.0,
    defaultDuration: 3.50,
    defaultScale: 1.0,
    patternKind: 1.0,
    maxShellAlpha: 0.58,
    primaryHdr: [0.22, 1.18, 1.62],
    secondaryHdr: [0.42, 1.38, 1.54],
    auraCoreRgb: [0.016, 0.056, 0.150],
    darkCoreRgb: [0.016, 0.034, 0.088],
  },
  {
    key: 'tempest_vortex_barrier',
    id: 'tempest_vortex_barrier',
    label: 'Tempest Vortex Barrier',
    elementLabel: 'Storm Dome',
    subtitle: 'Gale Deflect Cage · Missile Deflect & Gale Dash',
    radiusM: 6.0,
    defaultDuration: 3.25,
    defaultScale: 1.0,
    patternKind: 2.0,
    maxShellAlpha: 0.54,
    primaryHdr: [0.18, 1.18, 1.64],
    secondaryHdr: [1.46, 1.02, 0.18],
    auraCoreRgb: [0.018, 0.040, 0.142],
    darkCoreRgb: [0.018, 0.028, 0.078],
  },
  {
    key: 'nightlord_eclipse_sanctum',
    id: 'nightlord_eclipse_sanctum',
    label: 'Nightlord Eclipse Sanctum',
    elementLabel: 'Void Dome',
    subtitle: 'Dark Null Barrier · Void Absorb & Dusk Ward',
    radiusM: 6.5,
    defaultDuration: 3.65,
    defaultScale: 1.0,
    patternKind: 3.0,
    maxShellAlpha: 0.34, // Strictly <= 0.34 translucent null barrier tucked cleanly inside dark-basalt arch ribs!
    primaryHdr: [0.96, 0.32, 1.54],
    secondaryHdr: [1.48, 0.96, 0.20],
    auraCoreRgb: [0.024, 0.008, 0.048],
    darkCoreRgb: [0.012, 0.007, 0.024],
  },
];

const DOME_SPEC_BY_KIND = new Map<AegisDomeKind, AegisDomeSpec>(
  AEGIS_DOME_SPECS.map((s) => [s.key, s]),
);

export type AegisDomeVec3Like =
  | THREE.Vector3
  | { readonly x: number; readonly y: number; readonly z: number }
  | readonly [number, number, number];

export type AegisDomeAimInput = number | AegisDomeVec3Like;

export interface AegisDomeSpawnOpts {
  readonly scale?: number;
  readonly radiusM?: number;
  readonly duration?: number;
  readonly colorHex?: number;
  readonly initialProgress?: number;
  readonly uNorm?: number;
}

export interface AegisDomeModelOpts {
  readonly progress?: number;
  readonly uNorm?: number;
  readonly scale?: number;
  readonly radiusM?: number;
  readonly time?: number;
  readonly yaw?: number;
  readonly colorHex?: number;
}

export interface AegisDomeInstance {
  readonly id: number;
  readonly kind: AegisDomeKind;
  readonly stage: AegisDomeStage;
  readonly progress: number;
  readonly radiusM: number;
  readonly yaw: number;
  readonly active: boolean;
}

export interface AegisDomeModel {
  readonly kind: AegisDomeKind;
  readonly spec: AegisDomeSpec;
  readonly root: THREE.Group;
  readonly domePivot: THREE.Group;
  readonly groundLayer: THREE.Group;
  readonly frameLayer: THREE.Group;
  readonly shellLayer: THREE.Group;
  readonly orbitLayer: THREE.Group;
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

/** Sets an HDR color while strictly clamping every channel to <= AEGIS_DOME_MAX_HDR (1.80). */
function setDomeHDR(
  out: THREE.Color,
  r: number,
  g: number,
  b: number,
  maxCap = 1.66,
): void {
  const cap = Math.min(safeNum(maxCap, 1.66), AEGIS_DOME_MAX_HDR);
  out.setRGB(
    clamp(safeNum(r, 0), 0, cap),
    clamp(safeNum(g, 0), 0, cap),
    clamp(safeNum(b, 0), 0, cap),
  );
}

interface DomeBakeOpts {
  readonly baseHex: number;
  readonly rimHex: number;
  readonly aoStrength?: number;
  readonly metallicSpec?: number;
  readonly maxLuminance?: number;
}

const DOME_KEY_DIR = new THREE.Vector3(0.44, 0.78, 0.44).normalize();
const DOME_FILL_DIR = new THREE.Vector3(-0.56, 0.30, -0.77).normalize();
const DOME_VIEW_DIR = new THREE.Vector3(0.30, 0.48, 0.82).normalize();
const DOME_HALF_VEC = new THREE.Vector3().addVectors(DOME_KEY_DIR, DOME_VIEW_DIR).normalize();

/**
 * Bakes directional + hemisphere + grazing Fresnel rim + AO vertex shading in linear space.
 * Enforces an isotropic linear luminance ceiling <= 0.630 on EVERY vertex (strictly <= 0.642
 * on rotating parts and <= 0.65 world-space top-cap luminance under any rotation or tilt).
 */
function bakeDomeSculptedGeo(
  geo: THREE.BufferGeometry,
  opts: DomeBakeOpts,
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

    const keyDot = Math.max(0, nx * DOME_KEY_DIR.x + ny * DOME_KEY_DIR.y + nz * DOME_KEY_DIR.z);
    const fillDot = Math.max(0, nx * DOME_FILL_DIR.x + ny * DOME_FILL_DIR.y + nz * DOME_FILL_DIR.z);
    const hemi = 0.28 + 0.28 * (ny * 0.5 + 0.5);

    const ndv = Math.abs(nx * DOME_VIEW_DIR.x + ny * DOME_VIEW_DIR.y + nz * DOME_VIEW_DIR.z);
    const horizRimAtten = 1 - ny * ny * 0.86;
    const rim = Math.pow(1 - clamp(ndv, 0, 1), 2.5) * horizRimAtten * 0.52;

    const ndh = Math.max(0, nx * DOME_HALF_VEC.x + ny * DOME_HALF_VEC.y + nz * DOME_HALF_VEC.z);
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

/**
 * Builds a translucent smooth or faceted hemispherical/ogive Aegis Dome Shell (`y >= yBase`),
 * with optional top oculus opening (`oculusRadius`) so shells tuck cleanly inside cathedral/gothic
 * ribs with zero z-fighting or rib-intersection seams!
 */
function buildAegisDomeShellGeo(
  radius: number,
  height: number,
  radialSegs = 36,
  latRings = 16,
  opts?: {
    readonly yBase?: number;
    readonly oculusRadius?: number;
    readonly ogivePower?: number; // 1.0 = hemisphere, 0.82 = pointed gothic/cathedral dome
    readonly flatFacet?: boolean;
    readonly twistPerRing?: number; // e.g. Math.PI / radialSegs for icosahedral/geodesic prism facets
  },
): THREE.BufferGeometry {
  const segs = Math.max(6, Math.floor(radialSegs));
  const rings = Math.max(4, Math.floor(latRings));
  const yBase = opts?.yBase ?? 0.045;
  const oculusR = clamp(opts?.oculusRadius ?? 0.06, 0.02, radius * 0.65);
  const ogivePow = opts?.ogivePower ?? 1.0;
  const twistStep = opts?.twistPerRing ?? 0;

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let ri = 0; ri <= rings; ri++) {
    const v = ri / rings; // 0 = base rim, 1 = apex oculus rim
    const phi = v * (Math.PI * 0.5);
    const cosP = Math.cos(phi);
    const sinP = Math.sin(phi);
    const rProfile = lerp(oculusR, radius, Math.pow(Math.max(0, cosP), ogivePow));
    const yProfile = yBase + Math.max(0, height - yBase) * Math.pow(Math.max(0, sinP), 0.92);
    const twist = twistStep * (ri % 2);

    for (let si = 0; si <= segs; si++) {
      const u = si / segs;
      const a = u * TAU + twist;
      positions.push(Math.cos(a) * rProfile, yProfile, Math.sin(a) * rProfile);
      uvs.push(u, v);
    }
  }

  const stride = segs + 1;
  for (let ri = 0; ri < rings; ri++) {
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

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  indexed.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  indexed.setIndex(indices);

  let geo: THREE.BufferGeometry = indexed;
  if (opts?.flatFacet) {
    geo = indexed.toNonIndexed();
    indexed.dispose();
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a sculpted beveled cathedral/gothic meridian arch rib curving in the +X/Y plane
 * from `(baseRadius, yBase, 0)` smoothly up to `(topRadius, height, 0)`.
 * Rotate around Y to array 6/8 architectural bastion/obsidian ribs cleanly around the dome!
 */
function buildAegisArchRibGeo(
  baseRadius: number,
  height: number,
  radialDepth: number,
  tangentialWidth: number,
  segments = 20,
  opts?: {
    readonly yBase?: number;
    readonly topRadius?: number;
    readonly ogivePower?: number;
    readonly taperTop?: number;
    readonly shade?: DomeBakeOpts;
  },
): THREE.BufferGeometry {
  const segs = Math.max(6, Math.floor(segments));
  const yBase = opts?.yBase ?? 0.028;
  const topR = clamp(opts?.topRadius ?? 0.24, 0.04, baseRadius * 0.7);
  const ogivePow = opts?.ogivePower ?? 0.94;
  const taperTop = clamp(opts?.taperTop ?? 0.56, 0.25, 1.0);

  const pts: [number, number, number][] = [];
  for (let i = 0; i <= segs; i++) {
    const f = i / segs;
    const phi = f * (Math.PI * 0.5);
    const r = lerp(topR, baseRadius, Math.pow(Math.max(0, Math.cos(phi)), ogivePow));
    const y = yBase + Math.max(0.1, height - yBase) * Math.pow(Math.max(0, Math.sin(phi)), 0.92);
    pts.push([r, y, 0]);
  }

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= segs; i++) {
    const f = i / segs;
    const p = pts[i];
    const pPrev = pts[Math.max(0, i - 1)];
    const pNext = pts[Math.min(segs, i + 1)];
    let tx = pNext[0] - pPrev[0];
    let ty = pNext[1] - pPrev[1];
    const tLen = Math.hypot(tx, ty) || 1;
    tx /= tLen;
    ty /= tLen;
    // Outward normal in XY plane
    const nx = ty;
    const ny = -tx;

    const scale = lerp(1.0, taperTop, Math.pow(f, 1.15));
    const dOut = radialDepth * 0.58 * scale;
    const dIn = radialDepth * 0.42 * scale;
    const hw = tangentialWidth * 0.5 * scale;
    const hwBevel = hw * 0.58;

    // 6-vertex architectural beveled I-rib cross section (flat inner soffit + chamfered outer ridge!)
    const ringPts: [number, number, number][] = [
      [p[0] - nx * dIn, Math.max(yBase, p[1] - ny * dIn), -hwBevel],
      [p[0], Math.max(yBase, p[1]), -hw],
      [p[0] + nx * dOut, Math.max(yBase, p[1] + ny * dOut), -hwBevel * 0.65],
      [p[0] + nx * dOut, Math.max(yBase, p[1] + ny * dOut), hwBevel * 0.65],
      [p[0], Math.max(yBase, p[1]), hw],
      [p[0] - nx * dIn, Math.max(yBase, p[1] - ny * dIn), hwBevel],
    ];
    for (let k = 0; k < 6; k++) {
      positions.push(ringPts[k][0], ringPts[k][1], ringPts[k][2]);
      uvs.push(k / 5, f);
    }
  }

  const stride = 6;
  for (let i = 0; i < segs; i++) {
    const a0 = i * stride;
    const b0 = (i + 1) * stride;
    for (let k = 0; k < stride; k++) {
      const kN = (k + 1) % stride;
      indices.push(a0 + k, b0 + k, a0 + kN, a0 + kN, b0 + k, b0 + kN);
    }
  }

  // Cap base & apex cleanly
  const startC = positions.length / 3;
  positions.push(pts[0][0], pts[0][1], 0);
  uvs.push(0.5, 0);
  for (let k = 0; k < stride; k++) {
    indices.push(startC, (k + 1) % stride, k);
  }
  const endC = positions.length / 3;
  positions.push(pts[segs][0], pts[segs][1], 0);
  uvs.push(0.5, 1);
  const last = segs * stride;
  for (let k = 0; k < stride; k++) {
    indices.push(endC, last + k, last + ((k + 1) % stride));
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  if (opts?.shade) {
    bakeDomeSculptedGeo(geo, opts.shade);
  } else {
    geo.computeVertexNormals();
  }
  return geo;
}

export interface DomeLoftRing {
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
 * Builds a sculpted multi-ring faceted lofted mesh (frost-granite corner stanchions,
 * bronze conductor posts, sunburst apex medallions, floating Dark-Sun oculus crowns,
 * orbiting crystalline frost plates, obsidian dusk shards, ember motes).
 */
function buildDomeLoftGeo(
  rings: readonly DomeLoftRing[],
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
    bakeDomeSculptedGeo(geo, {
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
 * Builds a sleek beveled sanctum ground ring, deflection collar, meridian deflector hoop,
 * or floating Dark-Sun oculus crown ring (`y >= yBase`, or centered XY plane when `xyPlane` is true).
 */
function buildDomeRingGeo(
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
    readonly shade?: DomeBakeOpts;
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
    bakeDomeSculptedGeo(geo, opts.shade);
  } else {
    geo.computeVertexNormals();
  }
  return geo;
}

/**
 * Builds a sculpted diamond-section tapered shield plate / sunburst ray / wind-shear vane /
 * prismatic ice shield plate along +X (or symmetrically centered `-len/2..+len/2`).
 */
function buildDomeFinGeo(
  length: number,
  halfWidth: number,
  thickness: number,
  steps = 8,
  opts?: {
    readonly symmetric?: boolean;
    readonly archY?: number;
    readonly sweepZ?: number;
    readonly taperStart?: number;
    readonly shade?: DomeBakeOpts;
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
    bakeDomeSculptedGeo(geo, opts.shade);
  } else {
    geo.computeVertexNormals();
  }
  return geo;
}

/**
 * Builds a high-tessellation sculpted 3D curved tube/filament along arbitrary control points.
 * Supports `segs >= 28` smooth organic multi-octave lightning filaments between conductor posts
 * (ZERO sawtooth zigzags!) and swirling aerodynamic gale ribbons.
 */
function buildDomeTubeGeo(
  points: readonly (readonly [number, number, number])[],
  radii: readonly number[],
  radialSegs = 5,
  opts?: {
    readonly aspect?: number;
    readonly capEnds?: boolean;
    readonly shade?: DomeBakeOpts;
  },
): THREE.BufferGeometry {
  const n = points.length;
  const rSegs = Math.max(3, Math.floor(radialSegs));
  const aspect = opts?.aspect ?? 1.0;

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const tang = new THREE.Vector3();
  const prevP = new THREE.Vector3();
  const nextP = new THREE.Vector3();
  const normalV = new THREE.Vector3();
  const binorm = new THREE.Vector3();
  const refUp = new THREE.Vector3(0, 1, 0);
  const refAlt = new THREE.Vector3(1, 0, 0);

  for (let i = 0; i < n; i++) {
    const p = points[i];
    const pPrev = points[Math.max(0, i - 1)];
    const pNext = points[Math.min(n - 1, i + 1)];
    prevP.set(pPrev[0], pPrev[1], pPrev[2]);
    nextP.set(pNext[0], pNext[1], pNext[2]);
    tang.subVectors(nextP, prevP);
    if (tang.lengthSq() < 1e-8) {
      tang.set(0, 1, 0);
    } else {
      tang.normalize();
    }

    const ref = Math.abs(tang.y) > 0.92 ? refAlt : refUp;
    normalV.crossVectors(ref, tang).normalize();
    binorm.crossVectors(tang, normalV).normalize();

    const r = Math.max(0.002, radii[Math.min(i, radii.length - 1)] ?? 0.025);
    const vCoord = n > 1 ? i / (n - 1) : 0;

    for (let s = 0; s <= rSegs; s++) {
      const u = s / rSegs;
      const a = u * TAU;
      const ca = Math.cos(a) * r * aspect;
      const sa = Math.sin(a) * r;
      positions.push(
        p[0] + normalV.x * ca + binorm.x * sa,
        p[1] + normalV.y * ca + binorm.y * sa,
        p[2] + normalV.z * ca + binorm.z * sa,
      );
      uvs.push(u, vCoord);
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
    positions.push(points[0][0], points[0][1], points[0][2]);
    uvs.push(0.5, 0);
    for (let s = 0; s < rSegs; s++) {
      indices.push(startC, s + 1, s);
    }
    const endC = positions.length / 3;
    const lastP = points[n - 1];
    positions.push(lastP[0], lastP[1], lastP[2]);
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
    bakeDomeSculptedGeo(geo, opts.shade);
  } else {
    geo.computeVertexNormals();
  }
  return geo;
}

// ============================================================================
// 2. Smooth Grazing Fresnel-Rim & Unidirectional FBM Aegis Dome Shell Shader
// ============================================================================

const DOME_AURA_VERT = /* glsl */ `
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
 * Smooth grazing Fresnel-rim & unidirectional ascending FBM Aegis dome shell shader.
 * - Crystal-clear low face-on center alpha (~0.08..0.13) so heroes & arena silhouettes inside
 *   remain 100% sharp and unobstructed!
 * - Unidirectional vertical/meridian FBM shimmer + deflection wave band along vUv.y
 *   (ZERO fishnet/waffle/diamond grids, ZERO crossing-sine polka-dots!)
 * - Strictly NormalBlending, chromatic mix(), clamped via min(col, vec3(1.68)) <= 1.80 HDR,
 *   and respects per-archetype uMaxAlpha (<= 0.34 on nightlord_eclipse_sanctum!).
 */
const DOME_AURA_FRAG = /* glsl */ `
  uniform float uTime;
  uniform float uOpacity;
  uniform float uSurge;
  uniform float uDeflectWave;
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
    float speed = uPatternKind < 1.5 ? 1.35 : 1.95;
    float flowV = v * 3.2 - uTime * speed;

    float nA = fbm3(vec2(seamUv.x * 1.65 + seamUv.y * 0.75, flowV));
    float nB = fbm3(vec2(seamUv.y * 1.95 - seamUv.x * 0.72, flowV * 1.32 + nA * 0.78));
    float stream = smoothstep(0.36, 0.86, nB);

    // Smooth deflection pulse ring gliding from dome base (v=0) up to apex (v=1) during deflection_pulse!
    float pulseDist = abs(v - uDeflectWave);
    float pulseBand = uDeflectWave > 0.01 ? smoothstep(0.18, 0.0, pulseDist) * (1.0 - smoothstep(0.92, 1.0, uDeflectWave)) : 0.0;

    float rimEdgeFade = smoothstep(0.0, 0.07, v) * (1.0 - smoothstep(0.95, 1.0, v));
    vec3 rimCol = mix(uPrimaryColor, uSecondaryColor, clamp(stream * 0.60 + pulseBand * 0.55 + (1.0 - v) * 0.25, 0.0, 1.0));
    float boost = 0.84 + 0.16 * uSurge + 0.12 * pulseBand;
    float rimIntensity = clamp(fresnel * 1.04 + stream * 0.34 * (0.30 + 0.70 * fresnel) + pulseBand * 0.45, 0.0, 1.0);
    vec3 col = mix(uCoreColor, rimCol * boost, rimIntensity);
    col = min(col, vec3(1.68));

    // Low face-on center alpha (~0.08..0.13) keeping hero inside crystal clear!
    float centerAlpha = 0.08 + 0.045 * stream + 0.09 * pulseBand;
    float edgeAlpha = 0.68 + 0.14 * stream + 0.14 * pulseBand;
    float alpha = mix(centerAlpha, edgeAlpha, fresnel) * (0.28 + 0.72 * rimEdgeFade) * uOpacity;
    alpha = clamp(alpha, 0.0, uMaxAlpha);
    if (alpha < 0.004) discard;
    gl_FragColor = vec4(col, alpha);
  }
`;

function createDomeAuraMaterial(spec: AegisDomeSpec): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    vertexShader: DOME_AURA_VERT,
    fragmentShader: DOME_AURA_FRAG,
    transparent: true,
    depthWrite: false,
    side: THREE.FrontSide,
    blending: THREE.NormalBlending,
    toneMapped: false,
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: 0.90 },
      uSurge: { value: 0.5 },
      uDeflectWave: { value: 0.0 },
      uMaxAlpha: { value: spec.maxShellAlpha },
      uPatternKind: { value: spec.patternKind },
      uCoreColor: { value: new THREE.Color(spec.auraCoreRgb[0], spec.auraCoreRgb[1], spec.auraCoreRgb[2]) },
      uPrimaryColor: { value: new THREE.Color(spec.primaryHdr[0], spec.primaryHdr[1], spec.primaryHdr[2]) },
      uSecondaryColor: { value: new THREE.Color(spec.secondaryHdr[0], spec.secondaryHdr[1], spec.secondaryHdr[2]) },
    },
  });
}

// ============================================================================
// 3. 4-Stage Aegis Ward Choreography & Pool Slot Contract
// ============================================================================

export interface AegisDomePhaseState {
  readonly u: number;
  readonly stage: AegisDomeStage;
  readonly deploy: number;          // 0..1 during ward deployment (0.00..0.18)
  readonly bastionHold: number;     // 0..1 during resonant bastion hold (0.18..0.52)
  readonly deflectionPulse: number; // 0..1 during parry deflection pulse (0.52..0.76)
  readonly dissolve: number;        // 0..1 during graceful dissolve (0.76..1.00)
  readonly domeRise: number;        // 0.18 -> 1.08 elastic lock-in -> 1.0 steady -> dissolve
  readonly shellScale: number;      // Radial shell scale including 1.14x deflection pulse flare!
  readonly deflectWave: number;     // 0 outside deflection -> glides 0.05..0.98 up the dome shell!
  readonly deflectFlash: number;    // 0..1 crisp bell-curve surge peaking at deflection midpoint (u ~ 0.64)
  readonly groundRingScale: number; // Ground sanctum ring deployment & deflection ripple
  readonly surge: number;           // 0..1 energetic glow boost
  readonly visibility: number;      // Overall opacity envelope
}

const DOME_PHASE_SCRATCH: {
  u: number;
  stage: AegisDomeStage;
  deploy: number;
  bastionHold: number;
  deflectionPulse: number;
  dissolve: number;
  domeRise: number;
  shellScale: number;
  deflectWave: number;
  deflectFlash: number;
  groundRingScale: number;
  surge: number;
  visibility: number;
} = {
  u: 0,
  stage: 'deploy',
  deploy: 0,
  bastionHold: 0,
  deflectionPulse: 0,
  dissolve: 0,
  domeRise: 0.2,
  shellScale: 0.3,
  deflectWave: 0,
  deflectFlash: 0,
  groundRingScale: 0.3,
  surge: 0.5,
  visibility: 1,
};

function evalAegisDomePhase(uRaw: number, t: number, phaseOffset: number): AegisDomePhaseState {
  const u = clamp(safeNum(uRaw, 0), 0, 1);
  const breathe = 0.5 + 0.5 * Math.sin(t * 3.8 + phaseOffset);

  if (u < 0.18) {
    const a = u / 0.18;
    const snap = easeOutBack(a, 1.65);
    DOME_PHASE_SCRATCH.u = u;
    DOME_PHASE_SCRATCH.stage = 'deploy';
    DOME_PHASE_SCRATCH.deploy = a;
    DOME_PHASE_SCRATCH.bastionHold = 0;
    DOME_PHASE_SCRATCH.deflectionPulse = 0;
    DOME_PHASE_SCRATCH.dissolve = 0;
    DOME_PHASE_SCRATCH.domeRise = clamp(lerp(0.18, 1.0, snap), 0.18, 1.08);
    DOME_PHASE_SCRATCH.shellScale = clamp(lerp(0.32, 1.0, snap), 0.30, 1.08);
    DOME_PHASE_SCRATCH.deflectWave = 0;
    DOME_PHASE_SCRATCH.deflectFlash = 0;
    DOME_PHASE_SCRATCH.groundRingScale = clamp(lerp(0.28, 1.0, easeOutCubic(a)), 0.28, 1.04);
    DOME_PHASE_SCRATCH.surge = 0.55 + 0.35 * a;
    DOME_PHASE_SCRATCH.visibility = smoothstep(0.0, 0.25, a);
  } else if (u < 0.52) {
    const h = (u - 0.18) / 0.34;
    const settle = smoothstep(0, 0.16, h);
    DOME_PHASE_SCRATCH.u = u;
    DOME_PHASE_SCRATCH.stage = 'bastion_hold';
    DOME_PHASE_SCRATCH.deploy = 1;
    DOME_PHASE_SCRATCH.bastionHold = h;
    DOME_PHASE_SCRATCH.deflectionPulse = 0;
    DOME_PHASE_SCRATCH.dissolve = 0;
    DOME_PHASE_SCRATCH.domeRise = lerp(1.05, 1.0, settle) + 0.014 * Math.sin(t * 3.2 + phaseOffset);
    DOME_PHASE_SCRATCH.shellScale = lerp(1.04, 1.0, settle) + 0.015 * Math.sin(t * 4.0 + phaseOffset);
    DOME_PHASE_SCRATCH.deflectWave = 0;
    DOME_PHASE_SCRATCH.deflectFlash = 0;
    DOME_PHASE_SCRATCH.groundRingScale = 1.0 + 0.012 * Math.sin(t * 3.4 + phaseOffset);
    DOME_PHASE_SCRATCH.surge = 0.62 + 0.22 * breathe;
    DOME_PHASE_SCRATCH.visibility = 1.0;
  } else if (u < 0.76) {
    const p = (u - 0.52) / 0.24;
    const bell = Math.sin(p * Math.PI);
    const snapPulse = easeOutBack(clamp(p / 0.60, 0, 1), 1.90) * (1 - smoothstep(0.55, 1.0, p));
    DOME_PHASE_SCRATCH.u = u;
    DOME_PHASE_SCRATCH.stage = 'deflection_pulse';
    DOME_PHASE_SCRATCH.deploy = 1;
    DOME_PHASE_SCRATCH.bastionHold = 1;
    DOME_PHASE_SCRATCH.deflectionPulse = p;
    DOME_PHASE_SCRATCH.dissolve = 0;
    DOME_PHASE_SCRATCH.domeRise = 1.0 + 0.10 * bell;
    DOME_PHASE_SCRATCH.shellScale = 1.0 + 0.14 * clamp(snapPulse, 0, 1.15);
    DOME_PHASE_SCRATCH.deflectWave = lerp(0.04, 0.98, easeOutCubic(p));
    DOME_PHASE_SCRATCH.deflectFlash = bell;
    DOME_PHASE_SCRATCH.groundRingScale = 1.0 + 0.09 * bell;
    DOME_PHASE_SCRATCH.surge = 0.72 + 0.28 * bell;
    DOME_PHASE_SCRATCH.visibility = 1.0;
  } else {
    const d = (u - 0.76) / 0.24;
    const ease = smoothstep(0, 1, d);
    const vis = 1 - easeOutCubic(d);
    DOME_PHASE_SCRATCH.u = u;
    DOME_PHASE_SCRATCH.stage = 'dissolve';
    DOME_PHASE_SCRATCH.deploy = 1;
    DOME_PHASE_SCRATCH.bastionHold = 1;
    DOME_PHASE_SCRATCH.deflectionPulse = 1;
    DOME_PHASE_SCRATCH.dissolve = d;
    DOME_PHASE_SCRATCH.domeRise = lerp(1.0, 1.12, easeOutCubic(d));
    DOME_PHASE_SCRATCH.shellScale = lerp(1.0, 1.16, easeOutCubic(d));
    DOME_PHASE_SCRATCH.deflectWave = 0;
    DOME_PHASE_SCRATCH.deflectFlash = 0;
    DOME_PHASE_SCRATCH.groundRingScale = lerp(1.0, 1.10, easeOutCubic(d));
    DOME_PHASE_SCRATCH.surge = lerp(0.68, 0.08, ease);
    DOME_PHASE_SCRATCH.visibility = clamp(vis, 0, 1);
  }
  return DOME_PHASE_SCRATCH;
}

interface AegisDomeBuildCtx {
  readonly kind: AegisDomeKind;
  readonly spec: AegisDomeSpec;
  readonly groundLayer: THREE.Group;
  readonly frameLayer: THREE.Group;
  readonly shellLayer: THREE.Group;
  readonly orbitLayer: THREE.Group;
  readonly shadedMat: THREE.MeshBasicMaterial;
  readonly primaryMat: THREE.MeshBasicMaterial;
  readonly secondaryMat: THREE.MeshBasicMaterial;
  readonly darkCoreMat: THREE.MeshBasicMaterial;
  readonly auraMat: THREE.ShaderMaterial;
  readonly parts: Record<string, THREE.Object3D>;
  readonly partLists: Record<string, THREE.Object3D[]>;
  readonly trackGeo: <T extends THREE.BufferGeometry>(geo: T) => T;
}

interface AegisDomeSlot {
  readonly kind: AegisDomeKind;
  readonly spec: AegisDomeSpec;
  readonly slotIndex: number;
  readonly root: THREE.Group;
  readonly domePivot: THREE.Group;
  readonly groundLayer: THREE.Group;
  readonly frameLayer: THREE.Group;
  readonly shellLayer: THREE.Group;
  readonly orbitLayer: THREE.Group;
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
  stage: AegisDomeStage;
  progress: number;
  spawnSeq: number;
  phaseOffset: number;
}

// ============================================================================
// 4. Archetype Builders & Zero-Allocation Animators (Spliced by Subagents 1 & 2)
// ============================================================================

// ============================================================================
// Subagent 1 Splice: Archetype 1 (solar_bastion_dome) & Archetype 2 (glacial_prism_aegis)
// ============================================================================

const SG_SOLAR_RIB_COUNT = 6;
const SG_SOLAR_RAY_COUNT = 12;
const SG_SOLAR_EMBER_COUNT = 12;
const SG_SOLAR_RIB_BASE_R = 2.88;
const SG_SOLAR_RIB_HEIGHT = 2.98;
const SG_SOLAR_RIB_TOP_R = 0.42;
const SG_SOLAR_RIB_OGIVE = 0.90;
const SG_SOLAR_SHELL_R = 2.72;
const SG_SOLAR_SHELL_H = 2.86;
const SG_SOLAR_SHELL_OCULUS_R = 0.38;

const SG_GL_HEX_COUNT = 6;
const SG_GL_ORBIT_COUNT = 12;
const SG_GL_STANCHION_R = 2.68;
const SG_GL_RIB_BASE_R = 2.66;
const SG_GL_RIB_HEIGHT = 2.88;
const SG_GL_RIB_TOP_R = 0.44;
const SG_GL_RIB_OGIVE = 0.96;
const SG_GL_SHELL_R = 2.50;
const SG_GL_SHELL_H = 2.74;
const SG_GL_SHELL_OCULUS_R = 0.40;
const SG_GL_PLATE_BASE_R = 2.60;
const SG_GL_PLATE_BASE_Y = 0.98;
const SG_GL_PLATE_BASE_TILT = -0.32;

const SG_BRONZE_SHADE: DomeBakeOpts = {
  baseHex: 0x8c5e18,
  rimHex: 0xe0a232,
  aoStrength: 0.30,
  metallicSpec: 0.56,
};

const SG_BRONZE_DARK_SHADE: DomeBakeOpts = {
  baseHex: 0x5c3a10,
  rimHex: 0xc28624,
  aoStrength: 0.34,
  metallicSpec: 0.46,
};

const SG_GOLD_SHADE: DomeBakeOpts = {
  baseHex: 0xa4701c,
  rimHex: 0xeeb43e,
  aoStrength: 0.24,
  metallicSpec: 0.62,
};

const SG_GL_GRANITE_SHADE: DomeBakeOpts = {
  baseHex: 0x203b64,
  rimHex: 0x5ebcf2,
  aoStrength: 0.32,
  metallicSpec: 0.48,
};

const SG_GL_GRANITE_DARK_SHADE: DomeBakeOpts = {
  baseHex: 0x16294a,
  rimHex: 0x4698d4,
  aoStrength: 0.36,
  metallicSpec: 0.42,
};

const SG_GL_STANCHION_SHADE: DomeBakeOpts = {
  baseHex: 0x1e3860,
  rimHex: 0x58b6f0,
  aoStrength: 0.30,
  metallicSpec: 0.52,
};

const SG_GL_SAPPHIRE_SHADE: DomeBakeOpts = {
  baseHex: 0x1b4c8c,
  rimHex: 0x68caf8,
  aoStrength: 0.24,
  metallicSpec: 0.62,
};

function sgRadiusScale(slot: AegisDomeSlot): number {
  return clamp(slot.radiusM / Math.max(0.5, slot.spec.radiusM), 0.45, 2.2);
}

function sgHeightScale(rScale: number): number {
  return lerp(0.75, 1.45, clamp((rScale - 0.45) / 1.75, 0, 1));
}

function sgFloorLift(scaleY: number, floorY: number): number {
  return scaleY < 1.0 ? floorY * (1.0 - scaleY) : 0.0;
}

function sgApplyMaterialEnvelope(slot: AegisDomeSlot, ph: AegisDomePhaseState): void {
  const vis = ph.visibility;
  const pGain = 0.88 + 0.14 * ph.surge + 0.14 * ph.deflectFlash;
  const sGain = 0.86 + 0.14 * ph.surge + 0.12 * ph.deflectFlash;

  setDomeHDR(
    slot.primaryMat.color,
    slot.primaryRgb[0] * pGain,
    slot.primaryRgb[1] * pGain,
    slot.primaryRgb[2] * pGain,
    1.66,
  );
  setDomeHDR(
    slot.secondaryMat.color,
    slot.secondaryRgb[0] * sGain,
    slot.secondaryRgb[1] * sGain,
    slot.secondaryRgb[2] * sGain,
    1.66,
  );

  slot.shadedMat.opacity = clamp(0.98 * vis, 0, 0.98);
  slot.darkCoreMat.opacity = clamp(0.96 * vis, 0, 0.96);
  slot.primaryMat.opacity = clamp((0.86 + 0.10 * ph.surge) * vis, 0, 0.96);
  slot.secondaryMat.opacity = clamp((0.82 + 0.12 * ph.surge) * vis, 0, 0.94);
}

// ----------------------------------------------------------------------------
// Archetype 1: solar_bastion_dome (radiusM: 5.5)
// ----------------------------------------------------------------------------

function buildSolarBastionDomeSlot(ctx: AegisDomeBuildCtx): void {
  // 1. Gilded Ground Sanctum Ring (ctx.groundLayer, scale.y === 1.0 ALWAYS, yBase >= 0.022)
  const foundationGeo = ctx.trackGeo(
    buildDomeRingGeo(2.74, 3.08, 0.026, 48, {
      yBase: 0.022,
      bevelRatio: 0.20,
    }),
  );
  const foundationMesh = new THREE.Mesh(foundationGeo, ctx.darkCoreMat);
  foundationMesh.name = 'sg_ground_foundation';
  ctx.groundLayer.add(foundationMesh);
  ctx.parts.sg_ground_foundation = foundationMesh;

  const bezelGeo = ctx.trackGeo(
    buildDomeRingGeo(2.80, 3.02, 0.036, 48, {
      yBase: 0.027,
      crestLift: 0.060,
      scallopFreq: 12,
      scallopAmp: 0.050,
      bevelRatio: 0.22,
      shade: SG_BRONZE_SHADE,
    }),
  );
  const bezelMesh = new THREE.Mesh(bezelGeo, ctx.shadedMat);
  bezelMesh.name = 'sg_ground_bezel';
  ctx.groundLayer.add(bezelMesh);
  ctx.parts.sg_ground_bezel = bezelMesh;

  const wardRingGeo = ctx.trackGeo(
    buildDomeRingGeo(2.42, 2.52, 0.018, 48, {
      yBase: 0.032,
      crestLift: 0.010,
      bevelRatio: 0.24,
    }),
  );
  const wardRingMesh = new THREE.Mesh(wardRingGeo, ctx.primaryMat);
  wardRingMesh.name = 'sg_ground_ward_ring';
  ctx.groundLayer.add(wardRingMesh);
  ctx.parts.sg_ground_ward_ring = wardRingMesh;

  const daisRingGeo = ctx.trackGeo(
    buildDomeRingGeo(0.92, 1.02, 0.016, 36, {
      yBase: 0.026,
      crestLift: 0.008,
      bevelRatio: 0.24,
    }),
  );
  const daisRingMesh = new THREE.Mesh(daisRingGeo, ctx.secondaryMat);
  daisRingMesh.name = 'sg_ground_dais_ring';
  ctx.groundLayer.add(daisRingMesh);
  ctx.parts.sg_ground_dais_ring = daisRingMesh;

  const daisCollarGeo = ctx.trackGeo(
    buildDomeRingGeo(1.04, 1.16, 0.020, 36, {
      yBase: 0.022,
      crestLift: 0.012,
      scallopFreq: 6,
      scallopAmp: 0.028,
      bevelRatio: 0.22,
      shade: SG_BRONZE_DARK_SHADE,
    }),
  );
  const daisCollarMesh = new THREE.Mesh(daisCollarGeo, ctx.shadedMat);
  daisCollarMesh.name = 'sg_ground_dais_collar';
  ctx.groundLayer.add(daisCollarMesh);
  ctx.parts.sg_ground_dais_collar = daisCollarMesh;

  // 6 sculpted bronze plinth bases seated at the foot of the 6 arched ribs (y >= 0.032)
  const plinthFootGeo = ctx.trackGeo(
    buildDomeLoftGeo(
      [
        { y: 0.032, rx: 0.27, rz: 0.30 },
        { y: 0.068, rx: 0.25, rz: 0.28 },
        { y: 0.098, rx: 0.21, rz: 0.24 },
      ],
      6,
      0x2c1a0a,
      0x583612,
      { bakeColor: false, flatFacet: true },
    ),
  );
  const plinthBodyGeo = ctx.trackGeo(
    buildDomeLoftGeo(
      [
        { y: 0.036, rx: 0.23, rz: 0.26 },
        { y: 0.110, rx: 0.21, rz: 0.23, ridgeAmp: 0.05, ridgeFreq: 6 },
        { y: 0.195, rx: 0.16, rz: 0.18 },
        { y: 0.248, rx: 0.18, rz: 0.20 },
      ],
      6,
      SG_BRONZE_SHADE.baseHex,
      SG_BRONZE_SHADE.rimHex,
      { aoStrength: 0.30, metallicSpec: 0.56, flatFacet: true },
    ),
  );
  const plinthCapGeo = ctx.trackGeo(
    buildDomeLoftGeo(
      [
        { y: 0.210, rx: 0.125, rz: 0.140 },
        { y: 0.258, rx: 0.095, rz: 0.105 },
      ],
      6,
      0xe0a232,
      0xffd066,
      { bakeColor: false, flatFacet: true },
    ),
  );

  const plinthList: THREE.Object3D[] = [];
  for (let i = 0; i < SG_SOLAR_RIB_COUNT; i++) {
    const a = (i / SG_SOLAR_RIB_COUNT) * TAU;
    const pGrp = new THREE.Group();
    pGrp.name = `sg_plinth_${i}`;
    pGrp.position.set(Math.cos(a) * SG_SOLAR_RIB_BASE_R, 0, Math.sin(a) * SG_SOLAR_RIB_BASE_R);
    pGrp.rotation.y = -a;

    const footMesh = new THREE.Mesh(plinthFootGeo, ctx.darkCoreMat);
    footMesh.name = `sg_plinth_foot_${i}`;
    pGrp.add(footMesh);

    const bodyMesh = new THREE.Mesh(plinthBodyGeo, ctx.shadedMat);
    bodyMesh.name = `sg_plinth_body_${i}`;
    pGrp.add(bodyMesh);

    const capMesh = new THREE.Mesh(plinthCapGeo, ctx.primaryMat);
    capMesh.name = `sg_plinth_cap_${i}`;
    pGrp.add(capMesh);

    ctx.groundLayer.add(pGrp);
    plinthList.push(pGrp);
  }
  ctx.partLists.sg_plinths = plinthList;

  // 2. Cathedral-Ribbed Bronze-and-Gold Bastion Cage (ctx.frameLayer)
  const archRibGeo = ctx.trackGeo(
    buildAegisArchRibGeo(
      SG_SOLAR_RIB_BASE_R,
      SG_SOLAR_RIB_HEIGHT,
      0.14,
      0.16,
      22,
      {
        yBase: 0.032,
        topRadius: SG_SOLAR_RIB_TOP_R,
        ogivePower: SG_SOLAR_RIB_OGIVE,
        taperTop: 0.60,
        shade: SG_BRONZE_SHADE,
      },
    ),
  );
  const archSoffitGeo = ctx.trackGeo(
    buildAegisArchRibGeo(
      2.825,
      2.935,
      0.042,
      0.082,
      22,
      {
        yBase: 0.036,
        topRadius: 0.41,
        ogivePower: SG_SOLAR_RIB_OGIVE,
        taperTop: 0.56,
      },
    ),
  );
  const archTrimGeo = ctx.trackGeo(
    buildAegisArchRibGeo(
      2.948,
      3.042,
      0.034,
      0.056,
      22,
      {
        yBase: 0.042,
        topRadius: 0.435,
        ogivePower: SG_SOLAR_RIB_OGIVE,
        taperTop: 0.52,
      },
    ),
  );

  // Sculpted bastion shield boss geometries mounted at mid-arch (y ~ 1.35m)
  const bossPlateGeo = ctx.trackGeo(
    buildDomeFinGeo(0.56, 0.21, 0.064, 8, {
      symmetric: true,
      sweepZ: 0.028,
      shade: SG_GOLD_SHADE,
    }),
  );
  const bossCoreGeo = ctx.trackGeo(
    buildDomeFinGeo(0.45, 0.155, 0.042, 6, {
      symmetric: true,
      sweepZ: 0.018,
    }),
  );
  const bossCrestGeo = ctx.trackGeo(
    buildDomeFinGeo(0.32, 0.082, 0.030, 6, {
      symmetric: true,
      sweepZ: 0.014,
    }),
  );

  const ribList: THREE.Object3D[] = [];
  const bossList: THREE.Object3D[] = [];
  for (let i = 0; i < SG_SOLAR_RIB_COUNT; i++) {
    const a = (i / SG_SOLAR_RIB_COUNT) * TAU;
    const ribGrp = new THREE.Group();
    ribGrp.name = `sg_arch_rib_${i}`;
    ribGrp.rotation.y = -a;

    const ribBody = new THREE.Mesh(archRibGeo, ctx.shadedMat);
    ribBody.name = `sg_arch_rib_body_${i}`;
    ribGrp.add(ribBody);

    const ribSoffit = new THREE.Mesh(archSoffitGeo, ctx.darkCoreMat);
    ribSoffit.name = `sg_arch_rib_soffit_${i}`;
    ribGrp.add(ribSoffit);

    const ribTrim = new THREE.Mesh(archTrimGeo, ctx.primaryMat);
    ribTrim.name = `sg_arch_rib_trim_${i}`;
    ribGrp.add(ribTrim);

    // Mid-arch bastion shield boss hugging outer face of rib at (2.74, 1.35, 0)
    const bossGrp = new THREE.Group();
    bossGrp.name = `sg_shield_boss_${i}`;
    bossGrp.position.set(2.74, 1.35, 0);
    bossGrp.rotation.z = 0.34;

    const plateMesh = new THREE.Mesh(bossPlateGeo, ctx.shadedMat);
    plateMesh.name = `sg_shield_boss_plate_${i}`;
    plateMesh.rotation.z = Math.PI * 0.5;
    plateMesh.rotation.y = Math.PI * 0.5;
    bossGrp.add(plateMesh);

    const coreMesh = new THREE.Mesh(bossCoreGeo, ctx.darkCoreMat);
    coreMesh.name = `sg_shield_boss_core_${i}`;
    coreMesh.position.x = 0.022;
    coreMesh.rotation.z = Math.PI * 0.5;
    coreMesh.rotation.y = Math.PI * 0.5;
    bossGrp.add(coreMesh);

    const crestMesh = new THREE.Mesh(bossCrestGeo, ctx.primaryMat);
    crestMesh.name = `sg_shield_boss_crest_${i}`;
    crestMesh.position.x = 0.044;
    crestMesh.rotation.z = Math.PI * 0.5;
    crestMesh.rotation.y = Math.PI * 0.5;
    bossGrp.add(crestMesh);

    ribGrp.add(bossGrp);
    ctx.frameLayer.add(ribGrp);
    ribList.push(ribGrp);
    bossList.push(bossGrp);
  }
  ctx.partLists.sg_arch_ribs = ribList;
  ctx.partLists.sg_shield_bosses = bossList;

  // Equatorial gilded compression band linking all 6 ribs at y = 0.88m (innerR 2.66, outerR 2.78)
  const eqBandGrp = new THREE.Group();
  eqBandGrp.name = 'sg_equatorial_band';
  eqBandGrp.position.set(0, 0.88, 0);

  const eqBronzeGeo = ctx.trackGeo(
    buildDomeRingGeo(2.66, 2.78, 0.064, 48, {
      yBase: -0.032,
      crestLift: 0.018,
      bevelRatio: 0.22,
      shade: SG_BRONZE_SHADE,
    }),
  );
  const eqBronzeMesh = new THREE.Mesh(eqBronzeGeo, ctx.shadedMat);
  eqBronzeMesh.name = 'sg_equatorial_bronze';
  eqBandGrp.add(eqBronzeMesh);

  const eqTrimGeo = ctx.trackGeo(
    buildDomeRingGeo(2.76, 2.805, 0.022, 48, {
      yBase: -0.011,
      bevelRatio: 0.25,
    }),
  );
  const eqTrimMesh = new THREE.Mesh(eqTrimGeo, ctx.primaryMat);
  eqTrimMesh.name = 'sg_equatorial_trim';
  eqBandGrp.add(eqTrimMesh);

  ctx.frameLayer.add(eqBandGrp);
  ctx.parts.sg_equatorial_band = eqBandGrp;

  // Sunburst Apex Medallion at y = 2.98m
  const apexGrp = new THREE.Group();
  apexGrp.name = 'sg_apex_medallion';
  apexGrp.position.set(0, SG_SOLAR_RIB_HEIGHT, 0);

  const apexRingGeo = ctx.trackGeo(
    buildDomeRingGeo(0.34, 0.56, 0.072, 8, {
      yBase: -0.036,
      crestLift: 0.032,
      bevelRatio: 0.22,
      shade: SG_GOLD_SHADE,
    }),
  );
  const apexRingMesh = new THREE.Mesh(apexRingGeo, ctx.shadedMat);
  apexRingMesh.name = 'sg_apex_ring';
  apexGrp.add(apexRingMesh);

  const apexCoreGeo = ctx.trackGeo(
    buildDomeLoftGeo(
      [
        { y: -0.034, rx: 0.26, rz: 0.26 },
        { y: 0.004, rx: 0.35, rz: 0.35 },
        { y: 0.044, rx: 0.24, rz: 0.24 },
      ],
      8,
      0x2c1a0a,
      0x583612,
      { bakeColor: false, flatFacet: true },
    ),
  );
  const apexCoreMesh = new THREE.Mesh(apexCoreGeo, ctx.darkCoreMat);
  apexCoreMesh.name = 'sg_apex_core';
  apexGrp.add(apexCoreMesh);

  const apexGemGeo = ctx.trackGeo(
    buildDomeLoftGeo(
      [
        { y: -0.075, rx: 0.012, rz: 0.012 },
        { y: 0.015, rx: 0.175, rz: 0.175 },
        { y: 0.070, rx: 0.130, rz: 0.130 },
        { y: 0.155, rx: 0.012, rz: 0.012 },
      ],
      8,
      0xffb830,
      0xffe080,
      { bakeColor: false, flatFacet: true },
    ),
  );
  const apexGemMesh = new THREE.Mesh(apexGemGeo, ctx.primaryMat);
  apexGemMesh.name = 'sg_apex_gem';
  apexGrp.add(apexGemMesh);

  const apexHaloGeo = ctx.trackGeo(
    buildDomeRingGeo(0.20, 0.27, 0.024, 16, {
      yBase: 0.034,
      bevelRatio: 0.24,
    }),
  );
  const apexHaloMesh = new THREE.Mesh(apexHaloGeo, ctx.secondaryMat);
  apexHaloMesh.name = 'sg_apex_halo';
  apexGrp.add(apexHaloMesh);

  // 12 radial sunburst crown rays
  const rayLongGeo = ctx.trackGeo(
    buildDomeFinGeo(0.56, 0.078, 0.034, 6, {
      archY: 0.05,
      taperStart: 0.26,
      shade: SG_GOLD_SHADE,
    }),
  );
  const rayShortGeo = ctx.trackGeo(
    buildDomeFinGeo(0.38, 0.056, 0.026, 5, {
      archY: 0.035,
      taperStart: 0.28,
    }),
  );

  const rayList: THREE.Object3D[] = [];
  for (let i = 0; i < SG_SOLAR_RAY_COUNT; i++) {
    const a = (i / SG_SOLAR_RAY_COUNT) * TAU;
    const isMajor = i % 2 === 0;
    const rayPivot = new THREE.Group();
    rayPivot.name = `sg_sunburst_ray_${i}`;
    rayPivot.rotation.order = 'YXZ';
    rayPivot.rotation.y = a;

    const rayMesh = new THREE.Mesh(
      isMajor ? rayLongGeo : rayShortGeo,
      isMajor ? ctx.shadedMat : ctx.secondaryMat,
    );
    rayMesh.name = `sg_sunburst_ray_mesh_${i}`;
    rayMesh.position.set(0.48, 0.012, 0);
    rayMesh.rotation.z = isMajor ? 0.26 : 0.16;
    rayPivot.add(rayMesh);

    apexGrp.add(rayPivot);
    rayList.push(rayPivot);
  }
  ctx.frameLayer.add(apexGrp);
  ctx.parts.sg_apex_medallion = apexGrp;
  ctx.partLists.sg_sunburst_rays = rayList;

  // 3. Translucent Warm Grazing-Fresnel Solar Shell (tucked cleanly inside ribs!)
  const solarShellGeo = ctx.trackGeo(
    buildAegisDomeShellGeo(SG_SOLAR_SHELL_R, SG_SOLAR_SHELL_H, 36, 16, {
      yBase: 0.048,
      oculusRadius: SG_SOLAR_SHELL_OCULUS_R,
      ogivePower: SG_SOLAR_RIB_OGIVE,
    }),
  );
  const solarShellMesh = new THREE.Mesh(solarShellGeo, ctx.auraMat);
  solarShellMesh.name = 'sg_solar_shell';
  solarShellMesh.renderOrder = 4;
  ctx.shellLayer.add(solarShellMesh);
  ctx.parts.sg_solar_shell = solarShellMesh;

  // Deflection ripple ring sweeping upward along the dome contour on ph.deflectWave
  const deflectRingGeo = ctx.trackGeo(
    buildDomeRingGeo(0.955, 1.005, 0.046, 36, {
      yBase: -0.023,
      bevelRatio: 0.28,
    }),
  );
  const deflectRingMesh = new THREE.Mesh(deflectRingGeo, ctx.secondaryMat);
  deflectRingMesh.name = 'sg_deflect_ring';
  deflectRingMesh.position.set(0, 0.16, 0);
  deflectRingMesh.scale.set(0.01, 0.01, 0.01);
  deflectRingMesh.visible = false;
  deflectRingMesh.renderOrder = 5;
  ctx.shellLayer.add(deflectRingMesh);
  ctx.parts.sg_deflect_ring = deflectRingMesh;

  // 4. 12 Rising Ember Motes (ctx.orbitLayer, y >= 0.32m)
  const emberLargeGeo = ctx.trackGeo(
    buildDomeLoftGeo(
      [
        { y: -0.105, rx: 0.008, rz: 0.008 },
        { y: -0.015, rx: 0.056, rz: 0.044 },
        { y: 0.030, rx: 0.046, rz: 0.038 },
        { y: 0.105, rx: 0.008, rz: 0.008 },
      ],
      4,
      0xffb020,
      0xffe070,
      { bakeColor: false, flatFacet: true },
    ),
  );
  const emberSmallGeo = ctx.trackGeo(
    buildDomeLoftGeo(
      [
        { y: -0.075, rx: 0.006, rz: 0.006 },
        { y: 0.000, rx: 0.042, rz: 0.034 },
        { y: 0.075, rx: 0.006, rz: 0.006 },
      ],
      4,
      0xff5c18,
      0xffa438,
      { bakeColor: false, flatFacet: true },
    ),
  );

  const emberList: THREE.Object3D[] = [];
  for (let i = 0; i < SG_SOLAR_EMBER_COUNT; i++) {
    const isGold = i % 2 === 0;
    const emberMesh = new THREE.Mesh(
      isGold ? emberLargeGeo : emberSmallGeo,
      isGold ? ctx.primaryMat : ctx.secondaryMat,
    );
    emberMesh.name = `sg_ember_mote_${i}`;
    emberMesh.position.set(0, 0.50, 0);
    ctx.orbitLayer.add(emberMesh);
    emberList.push(emberMesh);
  }
  ctx.partLists.sg_ember_motes = emberList;
}

function animateSolarBastionDome(slot: AegisDomeSlot, ph: AegisDomePhaseState, t: number): void {
  const rScale = sgRadiusScale(slot);
  const hScale = sgHeightScale(rScale);
  const frameScaleY = hScale * ph.domeRise;
  const shellScaleY = hScale * ph.domeRise * 0.994;
  const frameXZ = rScale * ph.shellScale;
  const shellXZ = frameXZ * 0.992;

  // Ground sanctum ring: scale.y === 1.0 ALWAYS so world minY >= 0.017m!
  const gXZ = rScale * ph.groundRingScale;
  slot.groundLayer.scale.set(gXZ, 1.0, gXZ);
  slot.groundLayer.position.set(0, 0, 0);

  // Cathedral frame cage & tucked solar shell expand in lockstep -> ZERO intersection seams!
  slot.frameLayer.scale.set(frameXZ, frameScaleY, frameXZ);
  slot.frameLayer.position.set(0, sgFloorLift(frameScaleY, 0.026), 0);

  slot.shellLayer.scale.set(shellXZ, shellScaleY, shellXZ);
  slot.shellLayer.position.set(0, sgFloorLift(shellScaleY, 0.026), 0);

  slot.orbitLayer.scale.set(rScale, hScale, rScale);
  slot.orbitLayer.position.set(0, 0, 0);

  sgApplyMaterialEnvelope(slot, ph);

  // Animate sunburst apex medallion & 12 rays pulsing on deflection_pulse
  const apexMedallion = slot.parts.sg_apex_medallion;
  if (apexMedallion) {
    apexMedallion.rotation.y = t * 0.42 + ph.deflectFlash * 0.65;
    const apexPulse = 1.0 + 0.08 * Math.sin(t * 4.4 + slot.phaseOffset) + 0.16 * ph.deflectFlash;
    apexMedallion.scale.set(apexPulse, 1.0 + 0.10 * ph.deflectFlash, apexPulse);
  }

  const rays = slot.partLists.sg_sunburst_rays;
  if (rays) {
    for (let i = 0; i < rays.length; i++) {
      const ray = rays[i];
      const wave = Math.sin(t * 5.2 + i * 0.52 + slot.phaseOffset);
      const flare = 1.0 + 0.08 * wave + 0.28 * ph.deflectFlash;
      ray.scale.set(flare, 1.0 + 0.14 * ph.deflectFlash, 1.0 + 0.12 * ph.deflectFlash);
    }
  }

  // Subtle outward shield boss brace during deflection_pulse
  const bosses = slot.partLists.sg_shield_bosses;
  if (bosses) {
    for (let i = 0; i < bosses.length; i++) {
      const boss = bosses[i];
      const brace = ph.deflectFlash * 0.14;
      boss.position.x = 2.74 + brace;
      const bScale = 1.0 + 0.12 * ph.deflectFlash;
      boss.scale.set(bScale, bScale, bScale);
    }
  }

  // Sweeping deflection ripple ring gliding smoothly up the tucked solar shell
  const deflectRing = slot.parts.sg_deflect_ring;
  if (deflectRing) {
    if (ph.deflectWave > 0.01 && ph.visibility > 0.02) {
      const w = clamp(ph.deflectWave, 0.04, 0.98);
      const phi = w * (Math.PI * 0.5);
      const ringR = lerp(SG_SOLAR_SHELL_OCULUS_R, SG_SOLAR_SHELL_R, Math.pow(Math.max(0, Math.cos(phi)), SG_SOLAR_RIB_OGIVE)) + 0.03;
      const ringY = 0.06 + (SG_SOLAR_SHELL_H - 0.08) * Math.pow(Math.max(0, Math.sin(phi)), 0.92);
      const thickness = 0.75 + 0.65 * Math.sin(w * Math.PI);
      deflectRing.visible = true;
      deflectRing.position.set(0, ringY, 0);
      deflectRing.scale.set(ringR, thickness, ringR);
    } else {
      deflectRing.visible = false;
      deflectRing.position.set(0, 0.16, 0);
      deflectRing.scale.set(0.01, 0.01, 0.01);
    }
  }

  // 12 rising ember motes spiraling outside the bastion dome (y >= 0.34m)
  const embers = slot.partLists.sg_ember_motes;
  if (embers) {
    const radialSpread = ph.shellScale;
    const speedBoost = 1.0 + 0.55 * ph.deflectFlash;
    for (let i = 0; i < embers.length; i++) {
      const mote = embers[i];
      const seed = i * 0.6180339 + slot.phaseOffset * 0.17;
      const cycle = ((t * 0.36 * speedBoost + seed) % 1.0 + 1.0) % 1.0;
      const phi = lerp(0.10, 0.88, cycle) * (Math.PI * 0.5);
      const contourR = lerp(SG_SOLAR_RIB_TOP_R, SG_SOLAR_RIB_BASE_R, Math.pow(Math.max(0, Math.cos(phi)), SG_SOLAR_RIB_OGIVE));
      const orbitR = (contourR + 0.24 + 0.18 * Math.sin(t * 2.2 + i * 1.3) + 0.22 * ph.deflectFlash) * radialSpread;
      const y = (0.34 + 2.38 * Math.pow(Math.max(0, Math.sin(phi)), 0.92)) * Math.max(0.45, ph.domeRise);
      const ang = (i / embers.length) * TAU + t * (0.68 + 0.14 * (i % 3)) + cycle * 1.45;

      mote.position.set(Math.cos(ang) * orbitR, Math.max(0.32, y), Math.sin(ang) * orbitR);
      mote.rotation.set(t * 1.8 + i, ang + t * 2.4, t * 1.3 + i * 0.7);

      const env = Math.sin(cycle * Math.PI);
      const mScale = Math.max(0.05, (0.55 + 0.65 * env + 0.35 * ph.deflectFlash) * ph.visibility);
      mote.scale.set(mScale, mScale * 1.25, mScale);
    }
  }
}

// ----------------------------------------------------------------------------
// Archetype 2: glacial_prism_aegis (radiusM: 5.0)
// ----------------------------------------------------------------------------

function buildGlacialPrismAegisSlot(ctx: AegisDomeBuildCtx): void {
  // 1. Hexagonal Frost Sanctum Ground Ring (ctx.groundLayer, scale.y === 1.0 ALWAYS, yBase >= 0.022)
  const hexFoundationGeo = ctx.trackGeo(
    buildDomeRingGeo(2.52, 2.86, 0.026, SG_GL_HEX_COUNT, {
      yBase: 0.022,
      bevelRatio: 0.18,
    }),
  );
  const hexFoundationMesh = new THREE.Mesh(hexFoundationGeo, ctx.darkCoreMat);
  hexFoundationMesh.name = 'gl_ground_foundation';
  ctx.groundLayer.add(hexFoundationMesh);
  ctx.parts.gl_ground_foundation = hexFoundationMesh;

  const hexCurbGeo = ctx.trackGeo(
    buildDomeRingGeo(2.58, 2.80, 0.036, SG_GL_HEX_COUNT, {
      yBase: 0.027,
      crestLift: 0.065,
      bevelRatio: 0.20,
      shade: SG_GL_GRANITE_SHADE,
    }),
  );
  const hexCurbMesh = new THREE.Mesh(hexCurbGeo, ctx.shadedMat);
  hexCurbMesh.name = 'gl_ground_curb';
  ctx.groundLayer.add(hexCurbMesh);
  ctx.parts.gl_ground_curb = hexCurbMesh;

  const innerCyanHexGeo = ctx.trackGeo(
    buildDomeRingGeo(2.18, 2.28, 0.018, SG_GL_HEX_COUNT, {
      yBase: 0.032,
      crestLift: 0.010,
      bevelRatio: 0.24,
    }),
  );
  const innerCyanHexMesh = new THREE.Mesh(innerCyanHexGeo, ctx.primaryMat);
  innerCyanHexMesh.name = 'gl_ground_cyan_hex';
  ctx.groundLayer.add(innerCyanHexMesh);
  ctx.parts.gl_ground_cyan_hex = innerCyanHexMesh;

  const heroHexGeo = ctx.trackGeo(
    buildDomeRingGeo(0.88, 0.96, 0.016, SG_GL_HEX_COUNT, {
      yBase: 0.026,
      crestLift: 0.008,
      bevelRatio: 0.24,
    }),
  );
  const heroHexMesh = new THREE.Mesh(heroHexGeo, ctx.secondaryMat);
  heroHexMesh.name = 'gl_ground_hero_hex';
  ctx.groundLayer.add(heroHexMesh);
  ctx.parts.gl_ground_hero_hex = heroHexMesh;

  const heroCollarGeo = ctx.trackGeo(
    buildDomeRingGeo(0.98, 1.08, 0.018, SG_GL_HEX_COUNT, {
      yBase: 0.022,
      crestLift: 0.012,
      bevelRatio: 0.22,
      shade: SG_GL_GRANITE_DARK_SHADE,
    }),
  );
  const heroCollarMesh = new THREE.Mesh(heroCollarGeo, ctx.shadedMat);
  heroCollarMesh.name = 'gl_ground_hero_collar';
  ctx.groundLayer.add(heroCollarMesh);
  ctx.parts.gl_ground_hero_collar = heroCollarMesh;

  // 2. 6 Sculpted Frost-Granite Corner Stanchions (ctx.frameLayer, at hex vertices r = 2.68m)
  const stanchionBodyGeo = ctx.trackGeo(
    buildDomeLoftGeo(
      [
        { y: 0.028, rx: 0.24, rz: 0.22 },
        { y: 0.240, rx: 0.20, rz: 0.18 },
        { y: 0.720, rx: 0.16, rz: 0.15, twist: 0.08 },
        { y: 1.180, rx: 0.20, rz: 0.18, ridgeAmp: 0.06, ridgeFreq: 5 },
        { y: 1.410, rx: 0.13, rz: 0.12 },
        { y: 1.548, rx: 0.032, rz: 0.032 },
      ],
      5,
      SG_GL_STANCHION_SHADE.baseHex,
      SG_GL_STANCHION_SHADE.rimHex,
      { aoStrength: 0.30, metallicSpec: 0.52, flatFacet: true },
    ),
  );
  const stanchionFootGeo = ctx.trackGeo(
    buildDomeLoftGeo(
      [
        { y: 0.032, rx: 0.28, rz: 0.26 },
        { y: 0.115, rx: 0.24, rz: 0.22 },
        { y: 0.165, rx: 0.20, rz: 0.18 },
      ],
      6,
      0x102040,
      0x204070,
      { bakeColor: false, flatFacet: true },
    ),
  );
  const stanchionVeinGeo = ctx.trackGeo(
    buildDomeLoftGeo(
      [
        { y: 0.16, rx: 0.014, rz: 0.014 },
        { y: 0.42, rx: 0.056, rz: 0.044 },
        { y: 1.08, rx: 0.050, rz: 0.040 },
        { y: 1.44, rx: 0.012, rz: 0.012 },
      ],
      4,
      0x38c8ff,
      0x88ecff,
      { bakeColor: false, flatFacet: true },
    ),
  );
  const stanchionFinGeo = ctx.trackGeo(
    buildDomeFinGeo(0.42, 0.105, 0.042, 5, {
      archY: 0.055,
      taperStart: 0.30,
      shade: SG_GL_SAPPHIRE_SHADE,
    }),
  );

  const stanchionList: THREE.Object3D[] = [];
  for (let i = 0; i < SG_GL_HEX_COUNT; i++) {
    const a = (i / SG_GL_HEX_COUNT) * TAU;
    const sGrp = new THREE.Group();
    sGrp.name = `gl_stanchion_${i}`;
    sGrp.position.set(Math.cos(a) * SG_GL_STANCHION_R, 0, Math.sin(a) * SG_GL_STANCHION_R);
    sGrp.rotation.y = -a;

    const footMesh = new THREE.Mesh(stanchionFootGeo, ctx.darkCoreMat);
    footMesh.name = `gl_stanchion_foot_${i}`;
    sGrp.add(footMesh);

    const bodyMesh = new THREE.Mesh(stanchionBodyGeo, ctx.shadedMat);
    bodyMesh.name = `gl_stanchion_body_${i}`;
    sGrp.add(bodyMesh);

    const veinMesh = new THREE.Mesh(stanchionVeinGeo, ctx.primaryMat);
    veinMesh.name = `gl_stanchion_vein_${i}`;
    veinMesh.position.set(0.115, 0, 0);
    sGrp.add(veinMesh);

    const finMesh = new THREE.Mesh(stanchionFinGeo, ctx.shadedMat);
    finMesh.name = `gl_stanchion_fin_${i}`;
    finMesh.position.set(0.13, 1.15, 0);
    finMesh.rotation.z = 0.42;
    sGrp.add(finMesh);

    ctx.frameLayer.add(sGrp);
    stanchionList.push(sGrp);
  }
  ctx.partLists.gl_stanchions = stanchionList;

  // 3. 6 Faceted Hexagonal Vault Ribs (segments = 6 for crisp geometric prism vault!)
  const vaultRibGeo = ctx.trackGeo(
    buildAegisArchRibGeo(
      SG_GL_RIB_BASE_R,
      SG_GL_RIB_HEIGHT,
      0.13,
      0.14,
      6,
      {
        yBase: 0.034,
        topRadius: SG_GL_RIB_TOP_R,
        ogivePower: SG_GL_RIB_OGIVE,
        taperTop: 0.62,
        shade: SG_GL_SAPPHIRE_SHADE,
      },
    ),
  );
  const vaultCoreGeo = ctx.trackGeo(
    buildAegisArchRibGeo(
      2.61,
      2.84,
      0.040,
      0.072,
      6,
      {
        yBase: 0.038,
        topRadius: 0.43,
        ogivePower: SG_GL_RIB_OGIVE,
        taperTop: 0.56,
      },
    ),
  );
  const vaultEdgeGeo = ctx.trackGeo(
    buildAegisArchRibGeo(
      2.725,
      2.935,
      0.030,
      0.046,
      6,
      {
        yBase: 0.044,
        topRadius: 0.455,
        ogivePower: SG_GL_RIB_OGIVE,
        taperTop: 0.52,
      },
    ),
  );

  const vaultRibList: THREE.Object3D[] = [];
  for (let i = 0; i < SG_GL_HEX_COUNT; i++) {
    const a = (i / SG_GL_HEX_COUNT) * TAU;
    const rGrp = new THREE.Group();
    rGrp.name = `gl_vault_rib_${i}`;
    rGrp.rotation.y = -a;

    const bodyMesh = new THREE.Mesh(vaultRibGeo, ctx.shadedMat);
    bodyMesh.name = `gl_vault_rib_body_${i}`;
    rGrp.add(bodyMesh);

    const coreMesh = new THREE.Mesh(vaultCoreGeo, ctx.darkCoreMat);
    coreMesh.name = `gl_vault_rib_core_${i}`;
    rGrp.add(coreMesh);

    const edgeMesh = new THREE.Mesh(vaultEdgeGeo, ctx.primaryMat);
    edgeMesh.name = `gl_vault_rib_edge_${i}`;
    rGrp.add(edgeMesh);

    ctx.frameLayer.add(rGrp);
    vaultRibList.push(rGrp);
  }
  ctx.partLists.gl_vault_ribs = vaultRibList;

  // Hexagonal Apex Skylight Crown at y = 2.88m
  const crownGrp = new THREE.Group();
  crownGrp.name = 'gl_apex_crown';
  crownGrp.position.set(0, SG_GL_RIB_HEIGHT, 0);

  const crownHexGeo = ctx.trackGeo(
    buildDomeRingGeo(0.36, 0.56, 0.074, SG_GL_HEX_COUNT, {
      yBase: -0.036,
      crestLift: 0.036,
      bevelRatio: 0.22,
      shade: SG_GL_SAPPHIRE_SHADE,
    }),
  );
  const crownHexMesh = new THREE.Mesh(crownHexGeo, ctx.shadedMat);
  crownHexMesh.name = 'gl_apex_hex_ring';
  crownGrp.add(crownHexMesh);

  const crownCyanGeo = ctx.trackGeo(
    buildDomeRingGeo(0.32, 0.37, 0.028, SG_GL_HEX_COUNT, {
      yBase: -0.010,
      bevelRatio: 0.25,
    }),
  );
  const crownCyanMesh = new THREE.Mesh(crownCyanGeo, ctx.primaryMat);
  crownCyanMesh.name = 'gl_apex_cyan_ring';
  crownGrp.add(crownCyanMesh);

  const crownDarkGeo = ctx.trackGeo(
    buildDomeRingGeo(0.50, 0.59, 0.032, SG_GL_HEX_COUNT, {
      yBase: -0.044,
      bevelRatio: 0.20,
    }),
  );
  const crownDarkMesh = new THREE.Mesh(crownDarkGeo, ctx.darkCoreMat);
  crownDarkMesh.name = 'gl_apex_dark_ring';
  crownGrp.add(crownDarkMesh);

  const spireGeo = ctx.trackGeo(
    buildDomeFinGeo(0.46, 0.082, 0.040, 5, {
      archY: 0.04,
      taperStart: 0.26,
      shade: SG_GL_SAPPHIRE_SHADE,
    }),
  );
  const needleGeo = ctx.trackGeo(
    buildDomeFinGeo(0.34, 0.036, 0.020, 4, {
      taperStart: 0.25,
    }),
  );

  const apexSpireList: THREE.Object3D[] = [];
  for (let i = 0; i < SG_GL_HEX_COUNT; i++) {
    const a = (i / SG_GL_HEX_COUNT) * TAU;
    const spPivot = new THREE.Group();
    spPivot.name = `gl_apex_spire_${i}`;
    spPivot.rotation.order = 'YXZ';
    spPivot.rotation.y = a;

    const spMesh = new THREE.Mesh(spireGeo, ctx.shadedMat);
    spMesh.name = `gl_apex_spire_body_${i}`;
    spMesh.position.set(0.48, 0.016, 0);
    spMesh.rotation.z = 0.48;
    spPivot.add(spMesh);

    const ndMesh = new THREE.Mesh(needleGeo, ctx.secondaryMat);
    ndMesh.name = `gl_apex_spire_needle_${i}`;
    ndMesh.position.set(0.52, 0.045, 0);
    ndMesh.rotation.z = 0.56;
    spPivot.add(ndMesh);

    crownGrp.add(spPivot);
    apexSpireList.push(spPivot);
  }
  ctx.frameLayer.add(crownGrp);
  ctx.parts.gl_apex_crown = crownGrp;
  ctx.partLists.gl_apex_spires = apexSpireList;

  // 4. 6 Angled Prismatic Ice-Shield Plates between the 6 stanchions (y = 0.54..1.42m)
  const prismPanelGeo = ctx.trackGeo(
    buildDomeLoftGeo(
      [
        { y: -0.044, rx: 0.36, rz: 0.24 },
        { y: -0.012, rx: 0.68, rz: 0.45 },
        { y: 0.018, rx: 0.64, rz: 0.42 },
        { y: 0.056, rx: 0.34, rz: 0.22 },
      ],
      6,
      SG_GL_SAPPHIRE_SHADE.baseHex,
      SG_GL_SAPPHIRE_SHADE.rimHex,
      { aoStrength: 0.22, metallicSpec: 0.64, flatFacet: true },
    ),
  );
  const prismBackGeo = ctx.trackGeo(
    buildDomeLoftGeo(
      [
        { y: -0.058, rx: 0.52, rz: 0.34 },
        { y: -0.016, rx: 0.72, rz: 0.48 },
        { y: 0.002, rx: 0.66, rz: 0.44 },
      ],
      6,
      0x0e1e3e,
      0x1a3868,
      { bakeColor: false, flatFacet: true },
    ),
  );
  const prismBevelGeo = ctx.trackGeo(
    buildDomeRingGeo(0.54, 0.60, 0.026, 6, {
      xyPlane: true,
      bevelRatio: 0.24,
    }),
  );
  const prismSpineGeo = ctx.trackGeo(
    buildDomeFinGeo(0.56, 0.044, 0.028, 4, {
      symmetric: true,
    }),
  );

  const prismPlateList: THREE.Object3D[] = [];
  for (let i = 0; i < SG_GL_HEX_COUNT; i++) {
    const a = ((i + 0.5) / SG_GL_HEX_COUNT) * TAU;
    const plateGrp = new THREE.Group();
    plateGrp.name = `gl_prism_plate_${i}`;
    plateGrp.rotation.order = 'YXZ';
    plateGrp.position.set(
      Math.cos(a) * SG_GL_PLATE_BASE_R,
      SG_GL_PLATE_BASE_Y,
      Math.sin(a) * SG_GL_PLATE_BASE_R,
    );
    plateGrp.rotation.y = Math.PI * 0.5 - a;
    plateGrp.rotation.x = SG_GL_PLATE_BASE_TILT;

    const backMesh = new THREE.Mesh(prismBackGeo, ctx.darkCoreMat);
    backMesh.name = `gl_prism_back_${i}`;
    backMesh.rotation.x = Math.PI * 0.5;
    plateGrp.add(backMesh);

    const panelMesh = new THREE.Mesh(prismPanelGeo, ctx.shadedMat);
    panelMesh.name = `gl_prism_panel_${i}`;
    panelMesh.rotation.x = Math.PI * 0.5;
    plateGrp.add(panelMesh);

    const bevelMesh = new THREE.Mesh(prismBevelGeo, ctx.primaryMat);
    bevelMesh.name = `gl_prism_bevel_${i}`;
    bevelMesh.position.set(0, 0, 0.024);
    bevelMesh.scale.set(1.16, 0.77, 1.0);
    plateGrp.add(bevelMesh);

    const spineMesh = new THREE.Mesh(prismSpineGeo, ctx.secondaryMat);
    spineMesh.name = `gl_prism_spine_${i}`;
    spineMesh.position.set(0, 0, 0.056);
    spineMesh.rotation.z = Math.PI * 0.5;
    plateGrp.add(spineMesh);

    ctx.frameLayer.add(plateGrp);
    prismPlateList.push(plateGrp);
  }
  ctx.partLists.gl_prism_plates = prismPlateList;

  // 5. Faceted Icosahedral/Hexagonal Sapphire-Crystal Vault Shell (tucked cleanly inside ribs!)
  const prismShellGeo = ctx.trackGeo(
    buildAegisDomeShellGeo(SG_GL_SHELL_R, SG_GL_SHELL_H, 12, 6, {
      yBase: 0.048,
      oculusRadius: SG_GL_SHELL_OCULUS_R,
      ogivePower: SG_GL_RIB_OGIVE,
      flatFacet: true,
      twistPerRing: Math.PI / 12,
    }),
  );
  const prismShellMesh = new THREE.Mesh(prismShellGeo, ctx.auraMat);
  prismShellMesh.name = 'gl_prism_shell';
  prismShellMesh.renderOrder = 4;
  ctx.shellLayer.add(prismShellMesh);
  ctx.parts.gl_prism_shell = prismShellMesh;

  // Hexagonal cryo deflection wave ring gliding up the crystal vault on ph.deflectWave
  const glDeflectRingGeo = ctx.trackGeo(
    buildDomeRingGeo(0.950, 1.005, 0.042, SG_GL_HEX_COUNT, {
      yBase: -0.021,
      bevelRatio: 0.26,
    }),
  );
  const glDeflectRingMesh = new THREE.Mesh(glDeflectRingGeo, ctx.secondaryMat);
  glDeflectRingMesh.name = 'gl_deflect_ring';
  glDeflectRingMesh.position.set(0, 0.16, 0);
  glDeflectRingMesh.scale.set(0.01, 0.01, 0.01);
  glDeflectRingMesh.visible = false;
  glDeflectRingMesh.renderOrder = 5;
  ctx.shellLayer.add(glDeflectRingMesh);
  ctx.parts.gl_deflect_ring = glDeflectRingMesh;

  // 6. 12 Orbiting Crystalline Frost Plates (6 mid-tier shield plates + 6 upper-tier octahedral crystals)
  const orbitShieldGeo = ctx.trackGeo(
    buildDomeLoftGeo(
      [
        { y: -0.022, rx: 0.10, rz: 0.06 },
        { y: 0.000, rx: 0.22, rz: 0.14 },
        { y: 0.024, rx: 0.11, rz: 0.07 },
      ],
      6,
      SG_GL_SAPPHIRE_SHADE.baseHex,
      SG_GL_SAPPHIRE_SHADE.rimHex,
      { aoStrength: 0.22, metallicSpec: 0.64, flatFacet: true },
    ),
  );
  const orbitRimFinGeo = ctx.trackGeo(
    buildDomeFinGeo(0.36, 0.046, 0.018, 4, {
      symmetric: true,
    }),
  );
  const orbitCrystalGeo = ctx.trackGeo(
    buildDomeLoftGeo(
      [
        { y: -0.155, rx: 0.008, rz: 0.008 },
        { y: 0.000, rx: 0.088, rz: 0.072 },
        { y: 0.155, rx: 0.008, rz: 0.008 },
      ],
      4,
      0x40d4ff,
      0x90f2ff,
      { bakeColor: false, flatFacet: true },
    ),
  );

  const orbitPlateList: THREE.Object3D[] = [];
  for (let i = 0; i < SG_GL_ORBIT_COUNT; i++) {
    if (i < 6) {
      const grp = new THREE.Group();
      grp.name = `gl_orbit_plate_${i}`;
      grp.rotation.order = 'YXZ';
      grp.position.set(0, 1.10, 0);

      const shieldMesh = new THREE.Mesh(orbitShieldGeo, ctx.shadedMat);
      shieldMesh.name = `gl_orbit_shield_${i}`;
      shieldMesh.rotation.x = Math.PI * 0.5;
      grp.add(shieldMesh);

      const rimMesh = new THREE.Mesh(orbitRimFinGeo, ctx.primaryMat);
      rimMesh.name = `gl_orbit_rim_${i}`;
      rimMesh.position.set(0, 0, 0.022);
      grp.add(rimMesh);

      ctx.orbitLayer.add(grp);
      orbitPlateList.push(grp);
    } else {
      const crystalMesh = new THREE.Mesh(
        orbitCrystalGeo,
        i % 2 === 0 ? ctx.primaryMat : ctx.secondaryMat,
      );
      crystalMesh.name = `gl_orbit_plate_${i}`;
      crystalMesh.position.set(0, 2.05, 0);
      ctx.orbitLayer.add(crystalMesh);
      orbitPlateList.push(crystalMesh);
    }
  }
  ctx.partLists.gl_orbit_plates = orbitPlateList;
}

function animateGlacialPrismAegis(slot: AegisDomeSlot, ph: AegisDomePhaseState, t: number): void {
  const rScale = sgRadiusScale(slot);
  const hScale = sgHeightScale(rScale);
  const frameScaleY = hScale * ph.domeRise;
  const shellScaleY = hScale * ph.domeRise * 0.994;
  const frameXZ = rScale * ph.shellScale;
  const shellXZ = frameXZ * 0.992;

  // Hexagonal ground sanctum ring: scale.y === 1.0 ALWAYS so world minY >= 0.017m!
  const gXZ = rScale * ph.groundRingScale;
  slot.groundLayer.scale.set(gXZ, 1.0, gXZ);
  slot.groundLayer.position.set(0, 0, 0);

  // Frost-granite stanchions, vault ribs & tucked faceted sapphire shell move in lockstep!
  slot.frameLayer.scale.set(frameXZ, frameScaleY, frameXZ);
  slot.frameLayer.position.set(0, sgFloorLift(frameScaleY, 0.026), 0);

  slot.shellLayer.scale.set(shellXZ, shellScaleY, shellXZ);
  slot.shellLayer.position.set(0, sgFloorLift(shellScaleY, 0.026), 0);

  slot.orbitLayer.scale.set(rScale, hScale, rScale);
  slot.orbitLayer.position.set(0, 0, 0);

  sgApplyMaterialEnvelope(slot, ph);

  // 6 angled prismatic ice-shield plates snap slightly outward & brace during deflection_pulse!
  const prismPlates = slot.partLists.gl_prism_plates;
  if (prismPlates) {
    for (let i = 0; i < prismPlates.length; i++) {
      const plate = prismPlates[i];
      const a = ((i + 0.5) / SG_GL_HEX_COUNT) * TAU;
      const hover = 0.035 * Math.sin(t * 2.8 + i * 1.05 + slot.phaseOffset);
      const radialSnap = SG_GL_PLATE_BASE_R + 0.22 * ph.deflectFlash + 0.025 * Math.sin(t * 3.4 + i);
      plate.position.set(
        Math.cos(a) * radialSnap,
        SG_GL_PLATE_BASE_Y + hover + 0.08 * ph.deflectFlash,
        Math.sin(a) * radialSnap,
      );
      plate.rotation.y = Math.PI * 0.5 - a;
      plate.rotation.x = SG_GL_PLATE_BASE_TILT + 0.13 * ph.deflectFlash;
      const pScale = 1.0 + 0.09 * ph.deflectFlash;
      plate.scale.set(pScale, pScale, pScale);
    }
  }

  // Hexagonal apex skylight crown & spires resonate on deflection_pulse
  const apexCrown = slot.parts.gl_apex_crown;
  if (apexCrown) {
    const cPulse = 1.0 + 0.04 * Math.sin(t * 3.6 + slot.phaseOffset) + 0.12 * ph.deflectFlash;
    apexCrown.scale.set(cPulse, 1.0 + 0.10 * ph.deflectFlash, cPulse);
  }

  const apexSpires = slot.partLists.gl_apex_spires;
  if (apexSpires) {
    for (let i = 0; i < apexSpires.length; i++) {
      const sp = apexSpires[i];
      const spScale = 1.0 + 0.24 * ph.deflectFlash + 0.05 * Math.sin(t * 4.2 + i);
      sp.scale.set(spScale, 1.0 + 0.14 * ph.deflectFlash, 1.0);
    }
  }

  // Sweeping hexagonal cryo deflection ring gliding up the faceted crystal vault
  const deflectRing = slot.parts.gl_deflect_ring;
  if (deflectRing) {
    if (ph.deflectWave > 0.01 && ph.visibility > 0.02) {
      const w = clamp(ph.deflectWave, 0.04, 0.98);
      const phi = w * (Math.PI * 0.5);
      const ringR = lerp(SG_GL_SHELL_OCULUS_R, SG_GL_SHELL_R, Math.pow(Math.max(0, Math.cos(phi)), SG_GL_RIB_OGIVE)) + 0.04;
      const ringY = 0.06 + (SG_GL_SHELL_H - 0.08) * Math.pow(Math.max(0, Math.sin(phi)), 0.92);
      const thickness = 0.72 + 0.64 * Math.sin(w * Math.PI);
      deflectRing.visible = true;
      deflectRing.position.set(0, ringY, 0);
      deflectRing.scale.set(ringR, thickness, ringR);
    } else {
      deflectRing.visible = false;
      deflectRing.position.set(0, 0.16, 0);
      deflectRing.scale.set(0.01, 0.01, 0.01);
    }
  }

  // 12 orbiting crystalline frost plates (6 mid-tier shields + 6 upper-tier octahedral crystals)
  const orbitPlates = slot.partLists.gl_orbit_plates;
  if (orbitPlates) {
    const accel = 1.0 + 0.85 * ph.deflectFlash;
    const visScale = Math.max(0.05, ph.visibility);
    const riseEnv = Math.max(0.45, ph.domeRise);

    for (let i = 0; i < orbitPlates.length; i++) {
      const item = orbitPlates[i];
      if (i < 6) {
        const baseA = (i / 6) * TAU;
        const ang = baseA + t * 0.62 * accel + slot.phaseOffset * 0.35;
        const r = (2.94 + 0.14 * Math.sin(t * 2.4 + i * 1.1) + 0.28 * ph.deflectFlash) * ph.shellScale;
        const y = Math.max(0.62, (1.18 + 0.26 * Math.sin(t * 1.9 + i * 1.04)) * riseEnv);

        item.position.set(Math.cos(ang) * r, y, Math.sin(ang) * r);
        item.rotation.set(-0.24 + 0.14 * Math.sin(t * 2.6 + i), Math.PI * 0.5 - ang, 0.18 * Math.cos(t * 2.1 + i));
        const sc = (0.94 + 0.14 * ph.deflectFlash) * visScale;
        item.scale.set(sc, sc, sc);
      } else {
        const idx = i - 6;
        const baseA = ((idx + 0.5) / 6) * TAU;
        const ang = baseA - t * 0.92 * accel - slot.phaseOffset * 0.25;
        const r = (2.12 + 0.24 * Math.cos(t * 2.6 + idx * 1.2) + 0.26 * ph.deflectFlash) * ph.shellScale;
        const y = Math.max(1.45, (2.16 + 0.30 * Math.sin(t * 2.3 + idx * 1.3)) * riseEnv);

        item.position.set(Math.cos(ang) * r, y, Math.sin(ang) * r);
        item.rotation.set(t * 2.2 + idx, ang + t * 1.7, t * 1.5 + idx * 0.8);
        const sc = (0.86 + 0.24 * ph.deflectFlash) * visScale;
        item.scale.set(sc, sc, sc);
      }
    }
  }
}

// Archetype 3 (`tempest_vortex_barrier`) & Archetype 4 (`nightlord_eclipse_sanctum`)
// Sculpted 3D Aegis-Ward Dome builders & zero-allocation animators (Milestone B39).

const TN_POST_COUNT = 6;
const TN_LIGHTNING_POINTS = 34; // 33 longitudinal segments (>= 28), smooth multi-octave harmonic curves
const TN_HOOP_BLADE_COUNT = 4;
const TN_SPARK_COUNT = 10;
const TN_HOOP_TILT_RAD = (18 * Math.PI) / 180; // +/-18 deg gyroscopic tilt (both exact vertices >= 0.65m & Box3 AABB corners >= 0.26m!)
const TN_HOOP_CENTER_Y = 1.76;

const TN_NL_RIB_COUNT = 6;
const TN_NL_SHARD_COUNT = 12;
const TN_NL_OCULUS_Y = 3.26;

interface TnSparkMeta {
  readonly orbitR: number;
  readonly baseY: number;
  readonly phase: number;
  readonly speed: number;
  readonly bobAmp: number;
  readonly tiltZ: number;
}

const TN_SPARK_SPECS: readonly TnSparkMeta[] = [
  { orbitR: 2.98, baseY: 0.72, phase: 0.15, speed: 2.45, bobAmp: 0.14, tiltZ: 0.28 },
  { orbitR: 3.16, baseY: 1.08, phase: 0.82, speed: -2.15, bobAmp: 0.18, tiltZ: -0.24 },
  { orbitR: 3.04, baseY: 1.46, phase: 1.54, speed: 2.68, bobAmp: 0.16, tiltZ: 0.32 },
  { orbitR: 3.24, baseY: 1.84, phase: 2.18, speed: -2.35, bobAmp: 0.19, tiltZ: -0.30 },
  { orbitR: 2.96, baseY: 2.22, phase: 2.86, speed: 2.52, bobAmp: 0.15, tiltZ: 0.26 },
  { orbitR: 3.12, baseY: 0.86, phase: 3.48, speed: -2.28, bobAmp: 0.15, tiltZ: -0.26 },
  { orbitR: 3.26, baseY: 1.28, phase: 4.12, speed: 2.62, bobAmp: 0.18, tiltZ: 0.30 },
  { orbitR: 3.02, baseY: 1.66, phase: 4.78, speed: -2.42, bobAmp: 0.16, tiltZ: -0.28 },
  { orbitR: 3.18, baseY: 2.04, phase: 5.42, speed: 2.38, bobAmp: 0.17, tiltZ: 0.25 },
  { orbitR: 2.88, baseY: 2.42, phase: 5.98, speed: -2.56, bobAmp: 0.14, tiltZ: -0.22 },
];

interface TnShardMeta {
  readonly orbitR: number;
  readonly baseY: number;
  readonly phase: number;
  readonly speed: number;
  readonly bobAmp: number;
  readonly pitchTilt: number;
  readonly scale: number;
}

const TN_NL_SHARD_SPECS: readonly TnShardMeta[] = [
  { orbitR: 3.36, baseY: 0.86, phase: 0.12, speed: 0.42, bobAmp: 0.08, pitchTilt: 0.18, scale: 1.04 },
  { orbitR: 3.52, baseY: 1.44, phase: 0.66, speed: 0.36, bobAmp: 0.10, pitchTilt: -0.14, scale: 0.92 },
  { orbitR: 3.42, baseY: 2.06, phase: 1.18, speed: 0.46, bobAmp: 0.09, pitchTilt: 0.22, scale: 1.10 },
  { orbitR: 3.58, baseY: 1.02, phase: 1.72, speed: 0.38, bobAmp: 0.08, pitchTilt: -0.18, scale: 0.88 },
  { orbitR: 3.38, baseY: 1.72, phase: 2.24, speed: 0.44, bobAmp: 0.10, pitchTilt: 0.16, scale: 1.02 },
  { orbitR: 3.48, baseY: 2.34, phase: 2.78, speed: 0.35, bobAmp: 0.08, pitchTilt: -0.20, scale: 0.94 },
  { orbitR: 3.40, baseY: 0.92, phase: 3.30, speed: 0.43, bobAmp: 0.08, pitchTilt: 0.20, scale: 1.08 },
  { orbitR: 3.56, baseY: 1.56, phase: 3.84, speed: 0.37, bobAmp: 0.10, pitchTilt: -0.16, scale: 0.90 },
  { orbitR: 3.44, baseY: 2.18, phase: 4.36, speed: 0.45, bobAmp: 0.09, pitchTilt: 0.15, scale: 1.06 },
  { orbitR: 3.60, baseY: 1.14, phase: 4.90, speed: 0.39, bobAmp: 0.08, pitchTilt: -0.22, scale: 0.86 },
  { orbitR: 3.36, baseY: 1.84, phase: 5.42, speed: 0.41, bobAmp: 0.09, pitchTilt: 0.19, scale: 0.98 },
  { orbitR: 3.50, baseY: 2.42, phase: 5.94, speed: 0.34, bobAmp: 0.08, pitchTilt: -0.15, scale: 0.96 },
];

/**
 * Generates high-tessellation organic curved lightning control points (`TN_LIGHTNING_POINTS = 34`,
 * i.e. 33 smooth segments >= 28) bridging two conductor post tips along the outer storm perimeter.
 * Uses strictly smooth multi-octave continuous harmonic envelopes (ZERO alternating sawtooth zigzags!).
 */
function tnBuildOrganicLightningTubeGeo(
  angleStart: number,
  angleEnd: number,
  postRadius: number,
  tipY: number,
  archLift: number,
  seed: number,
  strandOffsetR: number,
  strandOffsetY: number,
  baseRadius: number,
  peakRadius: number,
): THREE.BufferGeometry {
  const pts: [number, number, number][] = [];
  const radii: number[] = [];
  const last = TN_LIGHTNING_POINTS - 1;

  for (let i = 0; i <= last; i++) {
    const f = i / last;
    const env = Math.sin(f * Math.PI);
    const a = lerp(angleStart, angleEnd, f);

    // Multi-octave organic harmonic curvature (smooth continuous waves, ZERO (-1)^i sawtooth!)
    const hRad =
      env *
      (0.11 * Math.sin(f * 7.3 + seed) +
        0.06 * Math.cos(f * 15.7 + seed * 1.9) +
        0.03 * Math.sin(f * 25.1 + seed * 0.7));
    const hVert =
      env *
      (0.10 * Math.cos(f * 6.8 + seed * 1.4) +
        0.055 * Math.sin(f * 14.3 + seed * 2.3) +
        0.025 * Math.cos(f * 23.7 + seed * 1.1));
    const braidPhase = f * Math.PI * 5.0 + seed;
    const braidR = env * strandOffsetR * Math.cos(braidPhase);
    const braidY = env * strandOffsetY * Math.sin(braidPhase);

    const r = postRadius + 0.14 * env + hRad + braidR;
    const y = Math.max(1.24, tipY + archLift * Math.pow(env, 0.88) + hVert + braidY);

    pts.push([Math.cos(a) * r, y, Math.sin(a) * r]);
    const thicknessEnv = 0.38 + 0.62 * Math.sin(f * Math.PI);
    radii.push(lerp(baseRadius, peakRadius, thicknessEnv));
  }

  return buildDomeTubeGeo(pts, radii, 5, { aspect: 1.05, capEnds: true });
}

function tnCreateMeridianHoopGroup(
  ctx: AegisDomeBuildCtx,
  namePrefix: string,
  tiltRad: number,
  initialYaw: number,
  rimMat: THREE.MeshBasicMaterial,
  bladeDir: number,
  bladeMountR: number,
  hoopBodyGeo: THREE.BufferGeometry,
  hoopRimGeo: THREE.BufferGeometry,
  hoopCoreGeo: THREE.BufferGeometry,
  bladeGeo: THREE.BufferGeometry,
): THREE.Group {
  const tiltGroup = new THREE.Group();
  tiltGroup.name = namePrefix;
  tiltGroup.rotation.order = 'YXZ';
  tiltGroup.position.set(0, TN_HOOP_CENTER_Y, 0);
  tiltGroup.rotation.set(0, initialYaw, tiltRad);

  const spinGroup = new THREE.Group();
  spinGroup.name = `${namePrefix}_spin`;
  tiltGroup.add(spinGroup);

  const bodyMesh = new THREE.Mesh(hoopBodyGeo, ctx.shadedMat);
  bodyMesh.name = `${namePrefix}_body`;
  spinGroup.add(bodyMesh);

  const rimMesh = new THREE.Mesh(hoopRimGeo, rimMat);
  rimMesh.name = `${namePrefix}_rim`;
  spinGroup.add(rimMesh);

  const coreMesh = new THREE.Mesh(hoopCoreGeo, ctx.darkCoreMat);
  coreMesh.name = `${namePrefix}_core`;
  spinGroup.add(coreMesh);

  for (let b = 0; b < TN_HOOP_BLADE_COUNT; b++) {
    const ba = (b / TN_HOOP_BLADE_COUNT) * TAU + (bladeDir > 0 ? 0.25 : -0.25);
    const bladeHolder = new THREE.Group();
    bladeHolder.name = `${namePrefix}_blade_mount_${b}`;
    bladeHolder.rotation.y = ba;

    const bladeMesh = new THREE.Mesh(bladeGeo, ctx.shadedMat);
    bladeMesh.name = `${namePrefix}_blade_${b}`;
    // Tangentially swept aerodynamic deflector vane mounted along hoop perimeter
    bladeMesh.position.set(bladeMountR, 0.01, 0);
    bladeMesh.rotation.set(0.18 * bladeDir, bladeDir > 0 ? Math.PI * 0.44 : -Math.PI * 0.44, 0.08);
    bladeHolder.add(bladeMesh);

    spinGroup.add(bladeHolder);
  }

  return tiltGroup;
}

// ----------------------------------------------------------------------------
// Archetype 3: Tempest Vortex Barrier (`tempest_vortex_barrier`, radiusM: 6.0)
// ----------------------------------------------------------------------------

function buildTempestVortexBarrierSlot(ctx: AegisDomeBuildCtx): void {
  // 1. Swirling Slipstream Ground Collar (ctx.groundLayer, yBase >= 0.022, spaced >= 0.004m)
  const darkCollarGeo = ctx.trackGeo(
    buildDomeRingGeo(2.80, 3.16, 0.016, 48, {
      yBase: 0.022,
      bevelRatio: 0.20,
    }),
  );
  const darkCollarMesh = new THREE.Mesh(darkCollarGeo, ctx.darkCoreMat);
  darkCollarMesh.name = 'tn_ground_dark_collar';
  ctx.groundLayer.add(darkCollarMesh);
  ctx.parts.tn_ground_dark_collar = darkCollarMesh;

  const bronzeBezelGeo = ctx.trackGeo(
    buildDomeRingGeo(2.86, 3.10, 0.022, 56, {
      yBase: 0.027,
      crestLift: 0.06,
      scallopFreq: 8,
      scallopAmp: 0.055,
      bevelRatio: 0.22,
      shade: {
        baseHex: 0x7c5a26,
        rimHex: 0x42aaf0,
        aoStrength: 0.28,
        metallicSpec: 0.56,
      },
    }),
  );
  const bronzeBezelMesh = new THREE.Mesh(bronzeBezelGeo, ctx.shadedMat);
  bronzeBezelMesh.name = 'tn_ground_bronze_bezel';
  ctx.groundLayer.add(bronzeBezelMesh);
  ctx.parts.tn_ground_bronze_bezel = bronzeBezelMesh;

  const cobaltArcGeo = ctx.trackGeo(
    buildDomeRingGeo(2.58, 2.72, 0.010, 28, {
      yBase: 0.032,
      startAngle: 0,
      arcAngle: Math.PI * 0.72,
      bevelRatio: 0.24,
    }),
  );
  const cobaltArcsGroup = new THREE.Group();
  cobaltArcsGroup.name = 'tn_ground_cobalt_arcs';
  for (let i = 0; i < 2; i++) {
    const arcMesh = new THREE.Mesh(cobaltArcGeo, ctx.primaryMat);
    arcMesh.name = `tn_ground_cobalt_arc_${i}`;
    arcMesh.rotation.y = i * Math.PI;
    cobaltArcsGroup.add(arcMesh);
  }
  ctx.groundLayer.add(cobaltArcsGroup);
  ctx.parts.tn_ground_cobalt_arcs = cobaltArcsGroup;

  const goldArcGeo = ctx.trackGeo(
    buildDomeRingGeo(2.34, 2.46, 0.009, 26, {
      yBase: 0.036,
      startAngle: 0,
      arcAngle: Math.PI * 0.64,
      bevelRatio: 0.24,
    }),
  );
  const goldArcsGroup = new THREE.Group();
  goldArcsGroup.name = 'tn_ground_gold_arcs';
  for (let i = 0; i < 2; i++) {
    const arcMesh = new THREE.Mesh(goldArcGeo, ctx.secondaryMat);
    arcMesh.name = `tn_ground_gold_arc_${i}`;
    arcMesh.rotation.y = i * Math.PI + Math.PI * 0.35;
    goldArcsGroup.add(arcMesh);
  }
  ctx.groundLayer.add(goldArcsGroup);
  ctx.parts.tn_ground_gold_arcs = goldArcsGroup;

  const innerTurbineGeo = ctx.trackGeo(
    buildDomeRingGeo(0.94, 1.04, 0.012, 36, {
      yBase: 0.026,
      crestLift: 0.022,
      scallopFreq: 6,
      scallopAmp: 0.028,
      bevelRatio: 0.20,
      shade: {
        baseHex: 0x7a5824,
        rimHex: 0xdca434,
        aoStrength: 0.26,
        metallicSpec: 0.54,
      },
    }),
  );
  const innerTurbineMesh = new THREE.Mesh(innerTurbineGeo, ctx.shadedMat);
  innerTurbineMesh.name = 'tn_ground_inner_turbine';
  ctx.groundLayer.add(innerTurbineMesh);
  ctx.parts.tn_ground_inner_turbine = innerTurbineMesh;

  const innerCobaltRingGeo = ctx.trackGeo(
    buildDomeRingGeo(0.87, 0.93, 0.008, 32, {
      yBase: 0.031,
      bevelRatio: 0.22,
    }),
  );
  const innerCobaltRingMesh = new THREE.Mesh(innerCobaltRingGeo, ctx.primaryMat);
  innerCobaltRingMesh.name = 'tn_ground_inner_cobalt_ring';
  ctx.groundLayer.add(innerCobaltRingMesh);

  // 2. 6 Sculpted Dragon-Bronze Conductor Posts & 6 Aerodynamic Wind-Shear Arch Ribs (ctx.frameLayer)
  const postSpireGeo = ctx.trackGeo(
    buildDomeLoftGeo(
      [
        { y: 0.028, rx: 0.175, ridgeAmp: 0.08, ridgeFreq: 8 },
        { y: 0.16, rx: 0.145, ridgeAmp: 0.06, ridgeFreq: 8 },
        { y: 0.42, rx: 0.105, ridgeAmp: 0.07, ridgeFreq: 8 },
        { y: 0.72, rx: 0.118, ridgeAmp: 0.11, ridgeFreq: 8 },
        { y: 0.88, rx: 0.086, ridgeAmp: 0.06, ridgeFreq: 8 },
        { y: 1.12, rx: 0.106, ridgeAmp: 0.12, ridgeFreq: 8 },
        { y: 1.28, rx: 0.074, ridgeAmp: 0.05, ridgeFreq: 8 },
        { y: 1.40, rx: 0.098, ridgeAmp: 0.08, ridgeFreq: 8 },
        { y: 1.44, rx: 0.062 },
      ],
      8,
      0x805c24,
      0x48b6f5,
      { aoStrength: 0.30, metallicSpec: 0.56 },
    ),
  );

  const postCoilGeo = ctx.trackGeo(
    buildDomeRingGeo(0.088, 0.132, 0.032, 16, {
      yBase: 1.22,
      bevelRatio: 0.24,
    }),
  );

  const postGlobeGeo = ctx.trackGeo(
    buildDomeLoftGeo(
      [
        { y: 1.38, rx: 0.024 },
        { y: 1.42, rx: 0.088 },
        { y: 1.48, rx: 0.108 },
        { y: 1.54, rx: 0.086 },
        { y: 1.58, rx: 0.022 },
      ],
      10,
      0x2088e0,
      0x60d0ff,
      { bakeColor: false },
    ),
  );

  const windRibGeo = ctx.trackGeo(
    buildAegisArchRibGeo(2.96, 3.04, 0.12, 0.13, 22, {
      yBase: 0.032,
      topRadius: 0.48,
      ogivePower: 0.94,
      taperTop: 0.54,
      shade: {
        baseHex: 0x7c5a26,
        rimHex: 0x48b6f5,
        aoStrength: 0.30,
        metallicSpec: 0.56,
      },
    }),
  );

  const windRibFilletGeo = ctx.trackGeo(
    buildAegisArchRibGeo(3.015, 3.075, 0.032, 0.038, 22, {
      yBase: 0.042,
      topRadius: 0.50,
      ogivePower: 0.94,
      taperTop: 0.48,
    }),
  );

  const windVaneGeo = ctx.trackGeo(
    buildDomeFinGeo(0.74, 0.12, 0.032, 8, {
      archY: 0.12,
      sweepZ: 0.18,
      taperStart: 0.32,
      shade: {
        baseHex: 0x86622a,
        rimHex: 0xe6ac36,
        aoStrength: 0.24,
        metallicSpec: 0.58,
      },
    }),
  );

  const postsGroup = new THREE.Group();
  postsGroup.name = 'tn_conductor_posts';
  const postList: THREE.Object3D[] = [];

  const ribsGroup = new THREE.Group();
  ribsGroup.name = 'tn_wind_ribs';
  const ribList: THREE.Object3D[] = [];

  for (let i = 0; i < TN_POST_COUNT; i++) {
    const angle = (i / TN_POST_COUNT) * TAU;
    const ca = Math.cos(angle);
    const sa = Math.sin(angle);

    // Conductor post assembly at r = 2.98m
    const postGroup = new THREE.Group();
    postGroup.name = `tn_conductor_post_${i}`;
    postGroup.position.set(ca * 2.98, 0, sa * 2.98);
    postGroup.rotation.y = -angle;

    const spireMesh = new THREE.Mesh(postSpireGeo, ctx.shadedMat);
    spireMesh.name = `tn_conductor_spire_${i}`;
    postGroup.add(spireMesh);

    const coilMesh = new THREE.Mesh(postCoilGeo, ctx.secondaryMat);
    coilMesh.name = `tn_conductor_coil_${i}`;
    postGroup.add(coilMesh);

    const globeMesh = new THREE.Mesh(postGlobeGeo, ctx.primaryMat);
    globeMesh.name = `tn_conductor_globe_${i}`;
    postGroup.add(globeMesh);

    postsGroup.add(postGroup);
    postList.push(postGroup);

    // Aerodynamic wind-shear arch rib + cobalt edge fillet + swept turbine vane
    const ribGroup = new THREE.Group();
    ribGroup.name = `tn_wind_rib_${i}`;
    ribGroup.rotation.y = angle;

    const ribBody = new THREE.Mesh(windRibGeo, ctx.shadedMat);
    ribBody.name = `tn_wind_rib_body_${i}`;
    ribGroup.add(ribBody);

    const ribFillet = new THREE.Mesh(windRibFilletGeo, ctx.primaryMat);
    ribFillet.name = `tn_wind_rib_fillet_${i}`;
    ribGroup.add(ribFillet);

    const vaneMesh = new THREE.Mesh(windVaneGeo, ctx.shadedMat);
    vaneMesh.name = `tn_wind_rib_vane_${i}`;
    vaneMesh.position.set(2.36, 1.94, 0);
    vaneMesh.rotation.set(0.14, 0.22, 0.62);
    ribGroup.add(vaneMesh);

    ribsGroup.add(ribGroup);
    ribList.push(ribGroup);
  }

  ctx.frameLayer.add(postsGroup);
  ctx.frameLayer.add(ribsGroup);
  ctx.parts.tn_conductor_posts = postsGroup;
  ctx.parts.tn_wind_ribs = ribsGroup;
  ctx.partLists.tn_conductor_posts = postList;
  ctx.partLists.tn_wind_ribs = ribList;

  // Apex Turbine Crown (y = 2.98m)
  const apexCrown = new THREE.Group();
  apexCrown.name = 'tn_apex_crown';
  apexCrown.position.set(0, 2.98, 0);

  const apexBronzeGeo = ctx.trackGeo(
    buildDomeRingGeo(0.44, 0.62, 0.072, 36, {
      yBase: -0.036,
      crestLift: 0.048,
      scallopFreq: 6,
      scallopAmp: 0.045,
      bevelRatio: 0.22,
      shade: {
        baseHex: 0x846028,
        rimHex: 0xe8b038,
        aoStrength: 0.24,
        metallicSpec: 0.60,
      },
    }),
  );
  const apexBronzeMesh = new THREE.Mesh(apexBronzeGeo, ctx.shadedMat);
  apexBronzeMesh.name = 'tn_apex_bronze_ring';
  apexCrown.add(apexBronzeMesh);

  const apexCobaltGeo = ctx.trackGeo(
    buildDomeRingGeo(0.38, 0.45, 0.034, 32, {
      yBase: -0.008,
      bevelRatio: 0.24,
    }),
  );
  const apexCobaltMesh = new THREE.Mesh(apexCobaltGeo, ctx.primaryMat);
  apexCobaltMesh.name = 'tn_apex_cobalt_ring';
  apexCrown.add(apexCobaltMesh);

  const apexGoldGeo = ctx.trackGeo(
    buildDomeRingGeo(0.47, 0.54, 0.024, 32, {
      yBase: 0.056,
      bevelRatio: 0.24,
    }),
  );
  const apexGoldMesh = new THREE.Mesh(apexGoldGeo, ctx.secondaryMat);
  apexGoldMesh.name = 'tn_apex_gold_ring';
  apexCrown.add(apexGoldMesh);

  ctx.frameLayer.add(apexCrown);
  ctx.parts.tn_apex_crown = apexCrown;

  // 3. Translucent Cobalt-Gold Gale Barrier Dome (ctx.shellLayer, tucked strictly inside ribs & hoops!)
  const galeShellGeo = ctx.trackGeo(
    buildAegisDomeShellGeo(2.64, 2.88, 36, 16, {
      yBase: 0.048,
      oculusRadius: 0.42,
      ogivePower: 0.94,
    }),
  );
  const galeShellMesh = new THREE.Mesh(galeShellGeo, ctx.auraMat);
  galeShellMesh.name = 'tn_gale_shell';
  ctx.shellLayer.add(galeShellMesh);
  ctx.parts.tn_gale_shell = galeShellMesh;

  // 4. Counter-Rotating Meridian Deflector Hoops (distinct non-overlapping concentric radii strictly outside ribs!), Organic Lightning Arcs & Slipstream Sparks (ctx.orbitLayer)
  const hoopBodyAGeo = ctx.trackGeo(
    buildDomeRingGeo(3.08, 3.20, 0.086, 56, {
      yBase: -0.043,
      crestLift: 0.028,
      bevelRatio: 0.24,
      shade: {
        baseHex: 0x825e26,
        rimHex: 0x4ab8f8,
        aoStrength: 0.24,
        metallicSpec: 0.58,
      },
    }),
  );
  const hoopBodyBGeo = ctx.trackGeo(
    buildDomeRingGeo(3.28, 3.40, 0.086, 56, {
      yBase: -0.043,
      crestLift: 0.028,
      bevelRatio: 0.24,
      shade: {
        baseHex: 0x7a5624,
        rimHex: 0xe8ae36,
        aoStrength: 0.24,
        metallicSpec: 0.58,
      },
    }),
  );
  const hoopRimAGeo = ctx.trackGeo(
    buildDomeRingGeo(3.18, 3.232, 0.028, 56, {
      yBase: -0.014,
      bevelRatio: 0.24,
    }),
  );
  const hoopCoreAGeo = ctx.trackGeo(
    buildDomeRingGeo(3.055, 3.095, 0.036, 48, {
      yBase: -0.018,
      bevelRatio: 0.24,
    }),
  );
  const hoopRimBGeo = ctx.trackGeo(
    buildDomeRingGeo(3.38, 3.432, 0.028, 56, {
      yBase: -0.014,
      bevelRatio: 0.24,
    }),
  );
  const hoopCoreBGeo = ctx.trackGeo(
    buildDomeRingGeo(3.255, 3.295, 0.036, 48, {
      yBase: -0.018,
      bevelRatio: 0.24,
    }),
  );
  const hoopBladeGeo = ctx.trackGeo(
    buildDomeFinGeo(0.42, 0.078, 0.024, 6, {
      archY: 0.042,
      sweepZ: 0.13,
      taperStart: 0.30,
      shade: {
        baseHex: 0x866228,
        rimHex: 0x48b6f5,
        aoStrength: 0.22,
        metallicSpec: 0.58,
      },
    }),
  );

  const meridianHoopA = tnCreateMeridianHoopGroup(
    ctx,
    'tn_meridian_hoop_a',
    TN_HOOP_TILT_RAD * 0.85,
    0,
    ctx.primaryMat,
    1,
    3.15,
    hoopBodyAGeo,
    hoopRimAGeo,
    hoopCoreAGeo,
    hoopBladeGeo,
  );
  const meridianHoopB = tnCreateMeridianHoopGroup(
    ctx,
    'tn_meridian_hoop_b',
    -TN_HOOP_TILT_RAD * 0.85,
    Math.PI * 0.5,
    ctx.secondaryMat,
    -1,
    3.35,
    hoopBodyBGeo,
    hoopRimBGeo,
    hoopCoreBGeo,
    hoopBladeGeo,
  );
  ctx.orbitLayer.add(meridianHoopA);
  ctx.orbitLayer.add(meridianHoopB);
  ctx.parts.tn_meridian_hoop_a = meridianHoopA;
  ctx.parts.tn_meridian_hoop_b = meridianHoopB;

  // 6 High-Tessellation Organic Curved Lightning Filaments (34 pts = 33 segs >= 28) bridging conductor posts
  const lightningRig = new THREE.Group();
  lightningRig.name = 'tn_lightning_arcs';
  const lightningList: THREE.Object3D[] = [];

  for (let i = 0; i < TN_POST_COUNT; i++) {
    const a0 = (i / TN_POST_COUNT) * TAU;
    const a1 = ((i + 1) / TN_POST_COUNT) * TAU;
    const seed = i * 1.93 + 0.65;

    const arcGroup = new THREE.Group();
    arcGroup.name = `tn_lightning_arc_${i}`;

    const cobaltArcGeo = ctx.trackGeo(
      tnBuildOrganicLightningTubeGeo(a0, a1, 2.98, 1.48, 0.46, seed, 0.0, 0.0, 0.013, 0.032),
    );
    const cobaltArcMesh = new THREE.Mesh(cobaltArcGeo, ctx.primaryMat);
    cobaltArcMesh.name = `tn_lightning_cobalt_${i}`;
    arcGroup.add(cobaltArcMesh);

    const darkCoreArcGeo = ctx.trackGeo(
      tnBuildOrganicLightningTubeGeo(a0, a1, 2.98, 1.48, 0.44, seed + 0.42, 0.042, 0.038, 0.011, 0.025),
    );
    const darkCoreArcMesh = new THREE.Mesh(darkCoreArcGeo, ctx.darkCoreMat);
    darkCoreArcMesh.name = `tn_lightning_dark_${i}`;
    arcGroup.add(darkCoreArcMesh);

    const goldSparkArcGeo = ctx.trackGeo(
      tnBuildOrganicLightningTubeGeo(a0, a1, 2.98, 1.48, 0.50, seed + 1.17, -0.048, 0.044, 0.008, 0.018),
    );
    const goldSparkArcMesh = new THREE.Mesh(goldSparkArcGeo, ctx.secondaryMat);
    goldSparkArcMesh.name = `tn_lightning_gold_${i}`;
    arcGroup.add(goldSparkArcMesh);

    lightningRig.add(arcGroup);
    lightningList.push(arcGroup);
  }
  ctx.orbitLayer.add(lightningRig);
  ctx.parts.tn_lightning_arcs = lightningRig;
  ctx.partLists.tn_lightning_arcs = lightningList;

  // 10 Orbiting Cobalt & Storm-Gold Slipstream Sparks (y >= 0.40m ALWAYS)
  const sparkGeo = ctx.trackGeo(
    buildDomeFinGeo(0.42, 0.044, 0.022, 6, {
      symmetric: true,
    }),
  );
  const sparksGroup = new THREE.Group();
  sparksGroup.name = 'tn_slipstream_sparks';
  const sparkList: THREE.Object3D[] = [];

  for (let i = 0; i < TN_SPARK_COUNT; i++) {
    const spec = TN_SPARK_SPECS[i];
    const sparkMat = i % 2 === 0 ? ctx.primaryMat : ctx.secondaryMat;
    const sparkMesh = new THREE.Mesh(sparkGeo, sparkMat);
    sparkMesh.name = `tn_slipstream_spark_${i}`;
    sparkMesh.position.set(
      Math.cos(spec.phase) * spec.orbitR,
      spec.baseY,
      Math.sin(spec.phase) * spec.orbitR,
    );
    sparksGroup.add(sparkMesh);
    sparkList.push(sparkMesh);
  }
  ctx.orbitLayer.add(sparksGroup);
  ctx.parts.tn_slipstream_sparks = sparksGroup;
  ctx.partLists.tn_slipstream_sparks = sparkList;
}

function animateTempestVortexBarrier(slot: AegisDomeSlot, ph: AegisDomePhaseState, t: number): void {
  const rScale = clamp(slot.radiusM / Math.max(1e-3, slot.spec.radiusM), 0.55, 1.85);
  const phaseOff = slot.phaseOffset;

  // Keep groundLayer.scale.y === 1.0 ALWAYS so grounded rings stay >= 0.017m at scaleFactor = 0.45
  const groundXZ = rScale * ph.groundRingScale;
  slot.groundLayer.scale.set(groundXZ, 1.0, groundXZ);
  slot.groundLayer.position.set(0, 0, 0);

  // Swirling ground slipstream arc bands
  const cobaltArcs = slot.parts.tn_ground_cobalt_arcs;
  if (cobaltArcs) {
    cobaltArcs.rotation.y = t * (1.85 + 1.25 * ph.deflectFlash) + phaseOff;
  }
  const goldArcs = slot.parts.tn_ground_gold_arcs;
  if (goldArcs) {
    goldArcs.rotation.y = -t * (1.42 + 1.05 * ph.deflectFlash) - phaseOff * 0.7;
  }

  // Frame & Shell expand in exact lockstep so translucent shell stays strictly INSIDE ribs across all phases!
  const cageXZ = rScale * clamp(ph.shellScale, 0.32, 1.18);
  const cageY = clamp(ph.domeRise, 0.20, 1.16);
  const frameLiftY = 0.028 * Math.max(0, 1 - cageY);
  const shellLiftY = 0.048 * Math.max(0, 1 - cageY);

  slot.frameLayer.scale.set(cageXZ, cageY, cageXZ);
  slot.frameLayer.position.set(0, frameLiftY, 0);

  slot.shellLayer.scale.set(cageXZ, cageY, cageXZ);
  slot.shellLayer.position.set(0, shellLiftY, 0);

  // Apex turbine crown spins rapidly with gale surge
  const apexCrown = slot.parts.tn_apex_crown;
  if (apexCrown) {
    apexCrown.rotation.y = t * (2.25 + 2.40 * ph.deflectFlash) + phaseOff;
    apexCrown.position.y = 2.98 + 0.05 * Math.sin(t * 4.6 + phaseOff) + 0.08 * ph.deflectFlash;
  }

  // Orbit layer: keep Y scale >= 0.78 so tilted meridian hoops stay strictly >= 0.25m above ground!
  const orbitY = clamp(lerp(0.78, 1.0, easeOutCubic(ph.deploy)) * (1 + 0.06 * ph.deflectFlash), 0.78, 1.12);
  slot.orbitLayer.scale.set(rScale, orbitY, rScale);
  slot.orbitLayer.position.set(0, 0, 0);

  // Lockstep radial expansion with frameLayer/shellLayer so meridian hoops stay strictly OUTSIDE ribs across all phases!
  const hoopRadial = clamp(ph.shellScale, 0.32, 1.18);
  const spinBoost = 1.0 + 1.75 * ph.deflectFlash;

  const hoopA = slot.parts.tn_meridian_hoop_a;
  if (hoopA) {
    hoopA.scale.set(hoopRadial, 1.0, hoopRadial);
    hoopA.rotation.y = t * 1.12 * spinBoost + phaseOff;
    hoopA.rotation.z = TN_HOOP_TILT_RAD * 0.85 * (0.96 + 0.04 * Math.sin(t * 3.1 + phaseOff));
    const spinA = hoopA.children[0];
    if (spinA) {
      spinA.rotation.y = t * 1.65 * spinBoost;
    }
  }

  const hoopB = slot.parts.tn_meridian_hoop_b;
  if (hoopB) {
    hoopB.scale.set(hoopRadial, 1.0, hoopRadial);
    hoopB.rotation.y = -t * 1.34 * spinBoost + Math.PI * 0.5 - phaseOff;
    hoopB.rotation.z = -TN_HOOP_TILT_RAD * 0.85 * (0.96 + 0.04 * Math.cos(t * 2.9 + phaseOff));
    const spinB = hoopB.children[0];
    if (spinB) {
      spinB.rotation.y = -t * 1.92 * spinBoost;
    }
  }

  // Keep lightning rig welded cleanly to the 6 bronze conductor post tips across every phase!
  const lightningRig = slot.parts.tn_lightning_arcs;
  if (lightningRig) {
    const invR = 1 / Math.max(1e-3, rScale);
    const invOrbitY = 1 / Math.max(1e-3, orbitY);
    lightningRig.scale.set(cageXZ * invR, cageY * invOrbitY, cageXZ * invR);
    lightningRig.position.y = frameLiftY * invOrbitY;
  }

  const lightningList = slot.partLists.tn_lightning_arcs;
  if (lightningList) {
    for (let i = 0; i < lightningList.length; i++) {
      const arc = lightningList[i];
      const crackle = 0.88 + 0.18 * Math.sin(t * 17.5 + i * 2.31 + phaseOff) + 0.14 * ph.deflectFlash;
      const radialPulse = 1.0 + 0.015 * Math.cos(t * 13.2 + i * 1.73 + phaseOff);
      arc.scale.set(radialPulse, crackle, radialPulse);
    }
  }

  // Orbiting cobalt & storm-gold slipstream sparks
  const sparkList = slot.partLists.tn_slipstream_sparks;
  if (sparkList) {
    const sparkExpand = lerp(0.55, 1.0, easeOutCubic(ph.deploy)) + 0.18 * ph.deflectFlash + 0.16 * ph.dissolve;
    for (let i = 0; i < sparkList.length; i++) {
      const spark = sparkList[i];
      const sp = TN_SPARK_SPECS[i];
      const a = sp.phase + t * sp.speed * (1 + 0.90 * ph.deflectFlash) + phaseOff;
      const r = sp.orbitR * sparkExpand;
      const y = Math.max(0.44, sp.baseY + sp.bobAmp * Math.sin(t * 4.4 + sp.phase * 1.7));
      spark.position.set(Math.cos(a) * r, y, Math.sin(a) * r);
      spark.rotation.set(0.18, -a + (sp.speed > 0 ? Math.PI * 0.5 : -Math.PI * 0.5), sp.tiltZ);
      const sPulse = (0.78 + 0.34 * ph.surge + 0.36 * ph.deflectFlash) * ph.visibility;
      spark.scale.set(sPulse * 1.25, sPulse, sPulse);
    }
  }

  // Material HDR & visibility envelope (strictly clamped <= 1.66 <= 1.80)
  const vis = ph.visibility;
  const hdrMul = 0.86 + 0.14 * ph.surge + 0.18 * ph.deflectFlash;
  setDomeHDR(
    slot.primaryMat.color,
    slot.primaryRgb[0] * hdrMul,
    slot.primaryRgb[1] * hdrMul,
    slot.primaryRgb[2] * hdrMul,
    1.66,
  );
  setDomeHDR(
    slot.secondaryMat.color,
    slot.secondaryRgb[0] * hdrMul,
    slot.secondaryRgb[1] * hdrMul,
    slot.secondaryRgb[2] * hdrMul,
    1.66,
  );
  slot.shadedMat.opacity = clamp(0.98 * vis, 0, 0.98);
  slot.primaryMat.opacity = clamp((0.88 + 0.10 * ph.deflectFlash) * vis, 0, 0.98);
  slot.secondaryMat.opacity = clamp((0.84 + 0.12 * ph.deflectFlash) * vis, 0, 0.96);
  slot.darkCoreMat.opacity = clamp(0.95 * vis, 0, 0.96);
}

// ----------------------------------------------------------------------------
// Archetype 4: Nightlord Eclipse Sanctum (`nightlord_eclipse_sanctum`, radiusM: 6.5)
// ----------------------------------------------------------------------------

function buildNightlordEclipseSanctumSlot(ctx: AegisDomeBuildCtx): void {
  // 1. Gothic Obsidian Sanctuary Ground Ring (ctx.groundLayer, yBase >= 0.022, spaced >= 0.004m)
  const obsidianPlinthGeo = ctx.trackGeo(
    buildDomeRingGeo(2.88, 3.24, 0.018, 48, {
      yBase: 0.022,
      bevelRatio: 0.20,
    }),
  );
  const obsidianPlinthMesh = new THREE.Mesh(obsidianPlinthGeo, ctx.darkCoreMat);
  obsidianPlinthMesh.name = 'nl_ground_obsidian_plinth';
  ctx.groundLayer.add(obsidianPlinthMesh);
  ctx.parts.nl_ground_obsidian_plinth = obsidianPlinthMesh;

  const gothicBezelGeo = ctx.trackGeo(
    buildDomeRingGeo(2.94, 3.16, 0.022, 54, {
      yBase: 0.027,
      crestLift: 0.065,
      scallopFreq: 6,
      scallopAmp: 0.06,
      bevelRatio: 0.22,
      shade: {
        baseHex: 0x161222,
        rimHex: 0xd89828,
        aoStrength: 0.32,
        metallicSpec: 0.56,
      },
    }),
  );
  const gothicBezelMesh = new THREE.Mesh(gothicBezelGeo, ctx.shadedMat);
  gothicBezelMesh.name = 'nl_ground_gothic_bezel';
  ctx.groundLayer.add(gothicBezelMesh);
  ctx.parts.nl_ground_gothic_bezel = gothicBezelMesh;

  const violetWardGeo = ctx.trackGeo(
    buildDomeRingGeo(2.52, 2.62, 0.010, 48, {
      yBase: 0.032,
      bevelRatio: 0.24,
    }),
  );
  const violetWardMesh = new THREE.Mesh(violetWardGeo, ctx.primaryMat);
  violetWardMesh.name = 'nl_ground_violet_ward';
  ctx.groundLayer.add(violetWardMesh);
  ctx.parts.nl_ground_violet_ward = violetWardMesh;

  const innerObsidianGeo = ctx.trackGeo(
    buildDomeRingGeo(0.90, 0.97, 0.008, 36, {
      yBase: 0.022,
      bevelRatio: 0.20,
    }),
  );
  const innerObsidianMesh = new THREE.Mesh(innerObsidianGeo, ctx.darkCoreMat);
  innerObsidianMesh.name = 'nl_ground_inner_obsidian_ring';
  ctx.groundLayer.add(innerObsidianMesh);

  const crescentGeo = ctx.trackGeo(
    buildDomeRingGeo(0.98, 1.08, 0.010, 26, {
      yBase: 0.026,
      startAngle: 0,
      arcAngle: Math.PI * 0.68,
      bevelRatio: 0.24,
    }),
  );
  const crescentsGroup = new THREE.Group();
  crescentsGroup.name = 'nl_ground_gold_crescents';
  for (let i = 0; i < 2; i++) {
    const crescentMesh = new THREE.Mesh(crescentGeo, ctx.secondaryMat);
    crescentMesh.name = `nl_ground_gold_crescent_${i}`;
    crescentMesh.rotation.y = i * Math.PI + 0.26;
    crescentsGroup.add(crescentMesh);
  }
  ctx.groundLayer.add(crescentsGroup);
  ctx.parts.nl_ground_gold_crescents = crescentsGroup;

  // 2. 6 Slender Curved Dark-Basalt Gothic Arch Ribs & Floating Golden Dark-Sun Oculus Crown (ctx.frameLayer)
  const buttressGeo = ctx.trackGeo(
    buildDomeLoftGeo(
      [
        { y: 0.026, rx: 0.21, rz: 0.165, ridgeAmp: 0.06, ridgeFreq: 6 },
        { y: 0.18, rx: 0.175, rz: 0.145, ridgeAmp: 0.05, ridgeFreq: 6 },
        { y: 0.44, rx: 0.142, rz: 0.118, ridgeAmp: 0.07, ridgeFreq: 6 },
        { y: 0.62, rx: 0.156, rz: 0.128, ridgeAmp: 0.09, ridgeFreq: 6 },
        { y: 0.72, rx: 0.095, rz: 0.088 },
      ],
      6,
      0x181424,
      0xd49628,
      { aoStrength: 0.34, metallicSpec: 0.54 },
    ),
  );

  const gothicRibBodyGeo = ctx.trackGeo(
    buildAegisArchRibGeo(3.04, 3.22, 0.13, 0.12, 24, {
      yBase: 0.030,
      topRadius: 0.54,
      ogivePower: 0.80,
      taperTop: 0.52,
      shade: {
        baseHex: 0x181424,
        rimHex: 0xd49628,
        aoStrength: 0.34,
        metallicSpec: 0.54,
      },
    }),
  );

  const gothicRibMoldingGeo = ctx.trackGeo(
    buildAegisArchRibGeo(3.10, 3.26, 0.028, 0.034, 24, {
      yBase: 0.042,
      topRadius: 0.56,
      ogivePower: 0.80,
      taperTop: 0.46,
    }),
  );

  const gothicRibSoffitGeo = ctx.trackGeo(
    buildAegisArchRibGeo(2.985, 3.175, 0.032, 0.056, 24, {
      yBase: 0.036,
      topRadius: 0.525,
      ogivePower: 0.80,
      taperTop: 0.50,
    }),
  );

  const gothicCuspGeo = ctx.trackGeo(
    buildDomeFinGeo(0.56, 0.078, 0.034, 7, {
      archY: 0.05,
      sweepZ: 0.0,
      taperStart: 0.24,
      shade: {
        baseHex: 0x1a1528,
        rimHex: 0xdc9e2c,
        aoStrength: 0.28,
        metallicSpec: 0.56,
      },
    }),
  );

  const gothicRibsGroup = new THREE.Group();
  gothicRibsGroup.name = 'nl_gothic_ribs';
  const gothicRibList: THREE.Object3D[] = [];

  for (let i = 0; i < TN_NL_RIB_COUNT; i++) {
    const angle = (i / TN_NL_RIB_COUNT) * TAU;
    const ribGroup = new THREE.Group();
    ribGroup.name = `nl_gothic_rib_${i}`;
    ribGroup.rotation.y = angle;

    const buttressMesh = new THREE.Mesh(buttressGeo, ctx.shadedMat);
    buttressMesh.name = `nl_gothic_buttress_${i}`;
    buttressMesh.position.set(3.06, 0, 0);
    ribGroup.add(buttressMesh);

    const bodyMesh = new THREE.Mesh(gothicRibBodyGeo, ctx.shadedMat);
    bodyMesh.name = `nl_gothic_rib_body_${i}`;
    ribGroup.add(bodyMesh);

    const moldingMesh = new THREE.Mesh(gothicRibMoldingGeo, ctx.secondaryMat);
    moldingMesh.name = `nl_gothic_rib_molding_${i}`;
    ribGroup.add(moldingMesh);

    const soffitMesh = new THREE.Mesh(gothicRibSoffitGeo, ctx.darkCoreMat);
    soffitMesh.name = `nl_gothic_rib_soffit_${i}`;
    ribGroup.add(soffitMesh);

    const cuspMesh = new THREE.Mesh(gothicCuspGeo, ctx.shadedMat);
    cuspMesh.name = `nl_gothic_rib_cusp_${i}`;
    cuspMesh.position.set(3.15, 0.66, 0);
    cuspMesh.rotation.z = Math.PI * 0.44;
    ribGroup.add(cuspMesh);

    gothicRibsGroup.add(ribGroup);
    gothicRibList.push(ribGroup);
  }

  ctx.frameLayer.add(gothicRibsGroup);
  ctx.parts.nl_gothic_ribs = gothicRibsGroup;
  ctx.partLists.nl_gothic_ribs = gothicRibList;

  // Floating Golden Dark-Sun Oculus Crown (floating at y = 3.26m)
  const oculusCrown = new THREE.Group();
  oculusCrown.name = 'nl_oculus_crown';
  oculusCrown.position.set(0, TN_NL_OCULUS_Y, 0);

  const oculusHaloGeo = ctx.trackGeo(
    buildDomeRingGeo(0.52, 0.72, 0.072, 42, {
      yBase: -0.052,
      crestLift: 0.048,
      scallopFreq: 6,
      scallopAmp: 0.036,
      bevelRatio: 0.22,
      shade: {
        baseHex: 0x221828,
        rimHex: 0xe0a22e,
        aoStrength: 0.26,
        metallicSpec: 0.60,
      },
    }),
  );
  const oculusHaloMesh = new THREE.Mesh(oculusHaloGeo, ctx.shadedMat);
  oculusHaloMesh.name = 'nl_oculus_outer_halo';
  oculusCrown.add(oculusHaloMesh);

  const oculusGoldBevelGeo = ctx.trackGeo(
    buildDomeRingGeo(0.67, 0.745, 0.026, 42, {
      yBase: -0.016,
      bevelRatio: 0.24,
    }),
  );
  const oculusGoldBevelMesh = new THREE.Mesh(oculusGoldBevelGeo, ctx.secondaryMat);
  oculusGoldBevelMesh.name = 'nl_oculus_gold_bevel';
  oculusCrown.add(oculusGoldBevelMesh);

  const oculusVioletRimGeo = ctx.trackGeo(
    buildDomeRingGeo(0.475, 0.53, 0.024, 36, {
      yBase: -0.028,
      bevelRatio: 0.24,
    }),
  );
  const oculusVioletRimMesh = new THREE.Mesh(oculusVioletRimGeo, ctx.primaryMat);
  oculusVioletRimMesh.name = 'nl_oculus_violet_rim';
  oculusCrown.add(oculusVioletRimMesh);

  // 6 Gothic Spire-Finials rising around the oculus rim
  const finialGeo = ctx.trackGeo(
    buildDomeLoftGeo(
      [
        { y: 0.0, rx: 0.058 },
        { y: 0.09, rx: 0.046 },
        { y: 0.24, rx: 0.032 },
        { y: 0.42, rx: 0.012 },
        { y: 0.48, rx: 0.003 },
      ],
      4,
      0x1c162a,
      0xe0a430,
      { aoStrength: 0.26, metallicSpec: 0.58, flatFacet: true },
    ),
  );
  for (let i = 0; i < TN_NL_RIB_COUNT; i++) {
    const fa = (i / TN_NL_RIB_COUNT) * TAU;
    const finialMesh = new THREE.Mesh(finialGeo, ctx.shadedMat);
    finialMesh.name = `nl_oculus_finial_${i}`;
    finialMesh.position.set(Math.cos(fa) * 0.63, 0.02, Math.sin(fa) * 0.63);
    finialMesh.rotation.y = -fa;
    oculusCrown.add(finialMesh);
  }

  // Hovering Sculpted Pitch-Obsidian Dark-Sun Core Disc + Blazing Eclipse-Gold Corona Ring
  const darkSunCore = new THREE.Group();
  darkSunCore.name = 'nl_dark_sun_core';
  darkSunCore.position.set(0, 0.14, 0);

  const darkSunDiscGeo = ctx.trackGeo(
    buildDomeLoftGeo(
      [
        { y: -0.10, rx: 0.014 },
        { y: -0.072, rx: 0.20 },
        { y: -0.026, rx: 0.315 },
        { y: 0.0, rx: 0.34 },
        { y: 0.026, rx: 0.315 },
        { y: 0.072, rx: 0.20 },
        { y: 0.10, rx: 0.014 },
      ],
      16,
      0x0e0a18,
      0x502870,
      { bakeColor: false },
    ),
  );
  const darkSunDiscMesh = new THREE.Mesh(darkSunDiscGeo, ctx.darkCoreMat);
  darkSunDiscMesh.name = 'nl_dark_sun_disc';
  darkSunCore.add(darkSunDiscMesh);

  const darkSunRimGeo = ctx.trackGeo(
    buildDomeRingGeo(0.275, 0.355, 0.046, 28, {
      yBase: -0.023,
      bevelRatio: 0.24,
      shade: {
        baseHex: 0x161224,
        rimHex: 0xdc9e2a,
        aoStrength: 0.26,
        metallicSpec: 0.60,
      },
    }),
  );
  const darkSunRimMesh = new THREE.Mesh(darkSunRimGeo, ctx.shadedMat);
  darkSunRimMesh.name = 'nl_dark_sun_rim';
  darkSunCore.add(darkSunRimMesh);

  const darkSunCoronaGeo = ctx.trackGeo(
    buildDomeRingGeo(0.352, 0.44, 0.022, 36, {
      yBase: -0.011,
      scallopFreq: 12,
      scallopAmp: 0.024,
      bevelRatio: 0.24,
    }),
  );
  const darkSunCoronaMesh = new THREE.Mesh(darkSunCoronaGeo, ctx.secondaryMat);
  darkSunCoronaMesh.name = 'nl_dark_sun_corona';
  darkSunCore.add(darkSunCoronaMesh);

  oculusCrown.add(darkSunCore);
  ctx.frameLayer.add(oculusCrown);
  ctx.parts.nl_oculus_crown = oculusCrown;
  ctx.parts.nl_dark_sun_core = darkSunCore;

  // 3. Low-Alpha Grazing-Fresnel Deep-Violet Null Barrier (ctx.shellLayer, tucked 0.20m INSIDE ribs!)
  const nullShellGeo = ctx.trackGeo(
    buildAegisDomeShellGeo(2.84, 3.06, 36, 16, {
      yBase: 0.048,
      oculusRadius: 0.50,
      ogivePower: 0.80,
    }),
  );
  const nullShellMesh = new THREE.Mesh(nullShellGeo, ctx.auraMat);
  nullShellMesh.name = 'nl_null_shell';
  ctx.shellLayer.add(nullShellMesh);
  ctx.parts.nl_null_shell = nullShellMesh;

  // 4. 12 Drifting Flat-Faceted Obsidian Dusk Shards (ctx.orbitLayer, y >= 0.42m ALWAYS)
  const shardBodyGeo = ctx.trackGeo(
    buildDomeLoftGeo(
      [
        { y: -0.22, rx: 0.012, rz: 0.010 },
        { y: -0.10, rx: 0.074, rz: 0.048, twist: 0.14 },
        { y: 0.02, rx: 0.098, rz: 0.058, twist: 0.30, ridgeAmp: 0.14, ridgeFreq: 5 },
        { y: 0.14, rx: 0.064, rz: 0.040, twist: 0.48 },
        { y: 0.26, rx: 0.010, rz: 0.008, twist: 0.62 },
      ],
      5,
      0x181326,
      0xdca030,
      { aoStrength: 0.26, metallicSpec: 0.58, flatFacet: true },
    ),
  );

  const shardSliverGeo = ctx.trackGeo(
    buildDomeFinGeo(0.34, 0.030, 0.014, 5, {
      symmetric: true,
    }),
  );

  const shardsGroup = new THREE.Group();
  shardsGroup.name = 'nl_dusk_shards';
  const shardList: THREE.Object3D[] = [];

  for (let i = 0; i < TN_NL_SHARD_COUNT; i++) {
    const sp = TN_NL_SHARD_SPECS[i];
    const shardGroup = new THREE.Group();
    shardGroup.name = `nl_dusk_shard_${i}`;
    shardGroup.position.set(
      Math.cos(sp.phase) * sp.orbitR,
      sp.baseY,
      Math.sin(sp.phase) * sp.orbitR,
    );

    const bodyMesh = new THREE.Mesh(shardBodyGeo, ctx.shadedMat);
    bodyMesh.name = `nl_dusk_shard_body_${i}`;
    shardGroup.add(bodyMesh);

    const sliverMat = i % 3 === 0 ? ctx.secondaryMat : ctx.primaryMat;
    const sliverMesh = new THREE.Mesh(shardSliverGeo, sliverMat);
    sliverMesh.name = `nl_dusk_shard_sliver_${i}`;
    sliverMesh.position.set(0.055, 0.02, 0);
    sliverMesh.rotation.z = Math.PI * 0.5;
    shardGroup.add(sliverMesh);

    shardsGroup.add(shardGroup);
    shardList.push(shardGroup);
  }
  ctx.orbitLayer.add(shardsGroup);
  ctx.parts.nl_dusk_shards = shardsGroup;
  ctx.partLists.nl_dusk_shards = shardList;
}

function animateNightlordEclipseSanctum(
  slot: AegisDomeSlot,
  ph: AegisDomePhaseState,
  t: number,
): void {
  const rScale = clamp(slot.radiusM / Math.max(1e-3, slot.spec.radiusM), 0.55, 1.85);
  const phaseOff = slot.phaseOffset;

  // Keep groundLayer.scale.y === 1.0 ALWAYS so sanctuary plinth rings stay >= 0.017m at scaleFactor = 0.45
  const groundXZ = rScale * ph.groundRingScale;
  slot.groundLayer.scale.set(groundXZ, 1.0, groundXZ);
  slot.groundLayer.position.set(0, 0, 0);

  const goldCrescents = slot.parts.nl_ground_gold_crescents;
  if (goldCrescents) {
    goldCrescents.rotation.y = -t * (0.48 + 0.55 * ph.deflectFlash) + phaseOff;
  }

  // Frame & Null Shell expand in exact lockstep so the low-alpha shell NEVER intersects gothic ribs!
  const cageXZ = rScale * clamp(ph.shellScale, 0.32, 1.18);
  const cageY = clamp(ph.domeRise, 0.20, 1.16);
  const frameLiftY = 0.026 * Math.max(0, 1 - cageY);
  const shellLiftY = 0.048 * Math.max(0, 1 - cageY);

  slot.frameLayer.scale.set(cageXZ, cageY, cageXZ);
  slot.frameLayer.position.set(0, frameLiftY, 0);

  slot.shellLayer.scale.set(cageXZ, cageY, cageXZ);
  slot.shellLayer.position.set(0, shellLiftY, 0);

  // Floating Golden Dark-Sun Oculus Crown rises & pulses majestically during deflection_pulse
  const oculusCrown = slot.parts.nl_oculus_crown;
  if (oculusCrown) {
    oculusCrown.position.y =
      TN_NL_OCULUS_Y + 0.06 * Math.sin(t * 2.1 + phaseOff) + 0.16 * ph.deflectFlash;
    oculusCrown.rotation.y = t * (0.42 + 0.85 * ph.deflectFlash) + phaseOff;
    const crownScale = 1.0 + 0.12 * ph.deflectFlash;
    oculusCrown.scale.set(crownScale, crownScale, crownScale);
  }

  const darkSunCore = slot.parts.nl_dark_sun_core;
  if (darkSunCore) {
    darkSunCore.position.y = 0.14 + 0.04 * Math.cos(t * 3.0 + phaseOff) + 0.09 * ph.deflectFlash;
    darkSunCore.rotation.y = -t * (0.95 + 1.45 * ph.deflectFlash);
    darkSunCore.rotation.x = 0.14 * Math.sin(t * 1.9 + phaseOff);
    const sunScale = 1.0 + 0.16 * ph.deflectFlash + 0.04 * Math.sin(t * 4.2 + phaseOff);
    darkSunCore.scale.set(sunScale, sunScale, sunScale);
  }

  // Orbit layer: 12 drifting obsidian dusk shards (y >= 0.42m ALWAYS), snapping outward on deflection_pulse!
  const orbitY = clamp(lerp(0.76, 1.0, easeOutCubic(ph.deploy)) * (1 + 0.05 * ph.deflectFlash), 0.76, 1.12);
  slot.orbitLayer.scale.set(rScale, orbitY, rScale);
  slot.orbitLayer.position.set(0, 0, 0);

  const shardList = slot.partLists.nl_dusk_shards;
  if (shardList) {
    const deployExpand = lerp(0.58, 1.0, easeOutCubic(ph.deploy));
    const snapOut = 0.24 * ph.deflectFlash + 0.18 * easeOutCubic(ph.dissolve);
    for (let i = 0; i < shardList.length; i++) {
      const shard = shardList[i];
      const sp = TN_NL_SHARD_SPECS[i];
      const a = sp.phase + t * sp.speed * (1 + 0.65 * ph.deflectFlash) + phaseOff;
      const r = sp.orbitR * (deployExpand + snapOut);
      const y = Math.max(0.70, sp.baseY + sp.bobAmp * Math.sin(t * 2.3 + sp.phase * 1.9));
      shard.position.set(Math.cos(a) * r, y, Math.sin(a) * r);
      shard.rotation.set(
        sp.pitchTilt + 0.12 * ph.deflectFlash,
        -a + t * 0.55 * (i % 2 === 0 ? 1 : -1),
        0.16 * Math.sin(t * 1.8 + sp.phase),
      );
      const sc = sp.scale * (0.86 + 0.18 * ph.surge + 0.16 * ph.deflectFlash) * ph.visibility;
      shard.scale.set(sc, sc, sc);
    }
  }

  // Strictly enforce Nightlord low-alpha ceiling (<= 0.34) & clamped HDR <= 1.66 (<= 1.80)
  slot.auraMat.uniforms.uMaxAlpha.value = Math.min(slot.spec.maxShellAlpha, 0.34);

  const vis = ph.visibility;
  const hdrMul = 0.85 + 0.15 * ph.surge + 0.18 * ph.deflectFlash;
  setDomeHDR(
    slot.primaryMat.color,
    slot.primaryRgb[0] * hdrMul,
    slot.primaryRgb[1] * hdrMul,
    slot.primaryRgb[2] * hdrMul,
    1.66,
  );
  setDomeHDR(
    slot.secondaryMat.color,
    slot.secondaryRgb[0] * hdrMul,
    slot.secondaryRgb[1] * hdrMul,
    slot.secondaryRgb[2] * hdrMul,
    1.66,
  );
  slot.shadedMat.opacity = clamp(0.98 * vis, 0, 0.98);
  slot.primaryMat.opacity = clamp((0.86 + 0.12 * ph.deflectFlash) * vis, 0, 0.98);
  slot.secondaryMat.opacity = clamp((0.88 + 0.10 * ph.deflectFlash) * vis, 0, 0.98);
  slot.darkCoreMat.opacity = clamp(0.97 * vis, 0, 0.98);
}

// ============================================================================
// 5. Slot Factory, Standalone Model Builder & 12-Slot Zero-Alloc Pool View
// ============================================================================

function buildDomeSlotInternal(kind: AegisDomeKind, slotIndex: number): AegisDomeSlot {
  const spec = DOME_SPEC_BY_KIND.get(kind) ?? AEGIS_DOME_SPECS[0];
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

  const auraMat = createDomeAuraMaterial(spec);

  ownedMats.push(shadedMat, primaryMat, secondaryMat, darkCoreMat, auraMat);

  const root = new THREE.Group();
  root.name = `aegis_dome_${kind}_${slotIndex}`;
  root.visible = false;

  const domePivot = new THREE.Group();
  domePivot.name = `aegis_dome_pivot_${kind}_${slotIndex}`;
  domePivot.rotation.order = 'YXZ';
  root.add(domePivot);

  const groundLayer = new THREE.Group();
  groundLayer.name = `aegis_dome_ground_${kind}_${slotIndex}`;
  domePivot.add(groundLayer);

  const frameLayer = new THREE.Group();
  frameLayer.name = `aegis_dome_frame_${kind}_${slotIndex}`;
  domePivot.add(frameLayer);

  const shellLayer = new THREE.Group();
  shellLayer.name = `aegis_dome_shell_${kind}_${slotIndex}`;
  domePivot.add(shellLayer);

  const orbitLayer = new THREE.Group();
  orbitLayer.name = `aegis_dome_orbit_${kind}_${slotIndex}`;
  domePivot.add(orbitLayer);

  const parts: Record<string, THREE.Object3D> = {};
  const partLists: Record<string, THREE.Object3D[]> = {};

  const ctx: AegisDomeBuildCtx = {
    kind,
    spec,
    groundLayer,
    frameLayer,
    shellLayer,
    orbitLayer,
    shadedMat,
    primaryMat,
    secondaryMat,
    darkCoreMat,
    auraMat,
    parts,
    partLists,
    trackGeo,
  };

  if (kind === 'solar_bastion_dome') {
    buildSolarBastionDomeSlot(ctx);
  } else if (kind === 'glacial_prism_aegis') {
    buildGlacialPrismAegisSlot(ctx);
  } else if (kind === 'tempest_vortex_barrier') {
    buildTempestVortexBarrierSlot(ctx);
  } else {
    buildNightlordEclipseSanctumSlot(ctx);
  }

  return {
    kind,
    spec,
    slotIndex,
    root,
    domePivot,
    groundLayer,
    frameLayer,
    shellLayer,
    orbitLayer,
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
    stage: 'deploy',
    progress: 0,
    spawnSeq: 0,
    phaseOffset: slotIndex * 1.79,
  };
}

function animateDomeSlot(slot: AegisDomeSlot, ph: AegisDomePhaseState, t: number): void {
  slot.stage = ph.stage;
  slot.progress = ph.u;

  slot.auraMat.uniforms.uTime.value = t;
  slot.auraMat.uniforms.uOpacity.value = clamp(ph.visibility * 0.92, 0, 0.94);
  slot.auraMat.uniforms.uSurge.value = ph.surge;
  slot.auraMat.uniforms.uDeflectWave.value = ph.deflectWave;
  slot.auraMat.uniforms.uMaxAlpha.value = slot.spec.maxShellAlpha;

  // Keep vertical scale >= 0.78 so grounded sanctum rings/stanchions (y >= 0.022) NEVER dip below minY = 0.015m
  const s = clamp(slot.scaleFactor, 0.45, 3.0);
  slot.domePivot.scale.set(s, Math.max(0.78, s), s);
  slot.domePivot.rotation.set(0, slot.yaw, 0);

  if (slot.kind === 'solar_bastion_dome') {
    animateSolarBastionDome(slot, ph, t);
  } else if (slot.kind === 'glacial_prism_aegis') {
    animateGlacialPrismAegis(slot, ph, t);
  } else if (slot.kind === 'tempest_vortex_barrier') {
    animateTempestVortexBarrier(slot, ph, t);
  } else {
    animateNightlordEclipseSanctum(slot, ph, t);
  }
}

function applyDomeColorTint(slot: AegisDomeSlot, colorHex?: number): void {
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
 * Builds a standalone sculpted 3D aegis-ward dome model posed at resonant bastion hold
 * (`progress = 0.36` by default) for codex previews, studio inspection, or direct scene mounting.
 */
export function createAegisDomeModel(
  kind: AegisDomeKind,
  options?: AegisDomeModelOpts,
): AegisDomeModel {
  const safeKind: AegisDomeKind = DOME_SPEC_BY_KIND.has(kind) ? kind : 'solar_bastion_dome';
  const slot = buildDomeSlotInternal(safeKind, 0);
  const rawU = options?.progress !== undefined ? options.progress : options?.uNorm;
  const u = clamp(safeNum(rawU, 0.36), 0, 0.999);
  const t = safeNum(options?.time, 1.25);

  slot.scaleFactor = clamp(safeNum(options?.scale, slot.spec.defaultScale), 0.45, 3.0);
  slot.radiusM = clamp(safeNum(options?.radiusM, slot.spec.radiusM), 2.0, 20.0);
  slot.yaw = safeNum(options?.yaw, 0);
  applyDomeColorTint(slot, options?.colorHex);

  slot.root.visible = true;
  slot.active = true;
  const ph = evalAegisDomePhase(u, t, 0);
  animateDomeSlot(slot, ph, t);

  let disposed = false;
  return {
    kind: slot.kind,
    spec: slot.spec,
    root: slot.root,
    domePivot: slot.domePivot,
    groundLayer: slot.groundLayer,
    frameLayer: slot.frameLayer,
    shellLayer: slot.shellLayer,
    orbitLayer: slot.orbitLayer,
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

function extractDomeVec3(v: AegisDomeVec3Like | null | undefined): [number, number, number] {
  if (!v) return [0, 0, 0];
  if (Array.isArray(v)) {
    return [safeNum(v[0], 0), safeNum(v[1], 0), safeNum(v[2], 0)];
  }
  const obj = v as { readonly x?: unknown; readonly y?: unknown; readonly z?: unknown };
  return [safeNum(obj.x, 0), safeNum(obj.y, 0), safeNum(obj.z, 0)];
}

/** Extracts exact YXZ yaw from either scalar yaw or 3D forward vector (0.00 deg drift!). */
function extractDomeAimYaw(forwardOrYaw: AegisDomeAimInput | null | undefined): number {
  if (typeof forwardOrYaw === 'number') {
    return safeNum(forwardOrYaw, 0);
  }
  if (forwardOrYaw && typeof forwardOrYaw === 'object') {
    const [fx, , fz] = extractDomeVec3(forwardOrYaw);
    if (fx * fx + fz * fz > 1e-8) {
      return Math.atan2(fx, fz);
    }
  }
  return 0;
}

/**
 * Zero-allocation 12-slot (3 x 4) pooled renderer for Elemental Aegis-Ward Domes & Parry Sanctuaries VFX.
 */
export class AegisDomeVfxView {
  public readonly group: THREE.Group;
  private readonly slots: AegisDomeSlot[] = [];
  private readonly poolsByKind: Record<AegisDomeKind, AegisDomeSlot[]>;
  private readonly instanceCache: AegisDomeInstance[] = [];
  private nextId = 1;
  private spawnCounter = 0;
  private simTime = 0;
  private disposed = false;

  constructor(parent?: THREE.Object3D) {
    this.group = new THREE.Group();
    this.group.name = 'aegis_dome_vfx_root';

    this.poolsByKind = {
      solar_bastion_dome: [],
      glacial_prism_aegis: [],
      tempest_vortex_barrier: [],
      nightlord_eclipse_sanctum: [],
    };

    for (let k = 0; k < AEGIS_DOME_KINDS.length; k++) {
      const kind = AEGIS_DOME_KINDS[k];
      const bucket = this.poolsByKind[kind];
      for (let i = 0; i < AEGIS_DOME_POOL_PER_KIND; i++) {
        const slot = buildDomeSlotInternal(kind, i);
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
   * Spawns (or recycles the oldest slot for) an aegis-ward dome centered at `originGroundPos`
   * aimed along `forwardOrYaw`. Sanitizes every numeric parameter against NaN/Infinity.
   */
  public spawn(
    kind: AegisDomeKind,
    originGroundPos: AegisDomeVec3Like,
    forwardOrYaw?: AegisDomeAimInput,
    opts?: AegisDomeSpawnOpts,
  ): number {
    if (this.disposed) return -1;
    const safeKind: AegisDomeKind = DOME_SPEC_BY_KIND.has(kind) ? kind : 'solar_bastion_dome';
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

    const [ox, oy, oz] = extractDomeVec3(originGroundPos);
    const yaw = extractDomeAimYaw(forwardOrYaw);
    const duration = clamp(safeNum(opts?.duration, chosen.spec.defaultDuration), 0.35, 30.0);
    const radiusM = clamp(safeNum(opts?.radiusM, chosen.spec.radiusM), 2.0, 20.0);
    const scaleFactor = clamp(safeNum(opts?.scale, chosen.spec.defaultScale), 0.45, 3.0);
    const rawU = opts?.initialProgress !== undefined ? opts.initialProgress : opts?.uNorm;
    const initProg = clamp(safeNum(rawU, 0), 0, 0.999);

    applyDomeColorTint(chosen, opts?.colorHex);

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

    const ph = evalAegisDomePhase(initProg, this.simTime, chosen.phaseOffset);
    animateDomeSlot(chosen, ph, this.simTime);

    return chosen.id;
  }

  /** Advances all active aegis-ward domes with zero per-frame heap allocations. */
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
        slot.stage = 'dissolve';
        slot.root.visible = false;
        continue;
      }

      const u = clamp(slot.age / Math.max(1e-4, slot.duration), 0, 1);
      const ph = evalAegisDomePhase(u, t, slot.phaseOffset);
      animateDomeSlot(slot, ph, t);
    }
  }

  public getActiveCount(): number {
    let count = 0;
    for (let i = 0; i < this.slots.length; i++) {
      if (this.slots[i].active) count++;
    }
    return count;
  }

  public getActiveInstances(): readonly AegisDomeInstance[] {
    this.instanceCache.length = 0;
    for (let i = 0; i < this.slots.length; i++) {
      const s = this.slots[i];
      if (!s.active) continue;
      this.instanceCache.push({
        id: s.id,
        kind: s.kind,
        stage: s.stage,
        progress: s.progress,
        radiusM: s.radiusM,
        yaw: s.yaw,
        active: true,
      });
    }
    return this.instanceCache;
  }

  public clear(): void {
    for (let i = 0; i < this.slots.length; i++) {
      const s = this.slots[i];
      s.active = false;
      s.age = 0;
      s.progress = 0;
      s.stage = 'deploy';
      s.root.visible = false;
    }
    this.instanceCache.length = 0;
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
