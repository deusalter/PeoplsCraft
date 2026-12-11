// Bespoke Sculpted 3D Wing Models & Multi-Joint Articulated Flight Animation System.
// Crafts all 6 Wing Tiers from `src/data/mobility.ts` using lofted curved feather pinions,
// serrated botanical leaf-fronds, scalloped moth membranes with bioluminescent eyespots,
// faceted stained-glass crystal seraph vanes, sculpted scapular armor harnesses, and
// clamped HDR accent veins (<= 2.2, zero additive whiteout, zero primitive boxes).
import * as THREE from 'three';
import { clamp, lerp, smoothstep } from '../core/noise';
import { WING_LIST, wingOf, type WingSpec } from '../data/mobility';
import {
  type RGB,
  bakeSculptedGeo,
  buildCurvedHornGeo,
  buildCurvedPlateGeo,
  buildLoftedArmorGeo,
  easeOutExpo,
  setClampedRGB,
} from './bossRig';

export type WingKey =
  | 'leaf_glider'
  | 'dune_wings'
  | 'sporeveil_wings'
  | 'stormplume_wings'
  | 'prismglass_wings'
  | 'solar_cairn_wings';

export const WING_KEYS: readonly WingKey[] = [
  'leaf_glider',
  'dune_wings',
  'sporeveil_wings',
  'stormplume_wings',
  'prismglass_wings',
  'solar_cairn_wings',
];

export type WingFlightMode = 'idle' | 'flap' | 'glide' | 'dive';

export interface WingFlightState {
  mode: WingFlightMode;
  /** Horizontal speed in blocks/s (subtle wind sweep when running, flutter while gliding). */
  speed?: number;
  /** Vertical velocity in blocks/s (positive climbing, negative descending/diving). */
  vy?: number;
  /** Lateral bank turn input in [-1, 1] (-1 left bank, +1 right bank). */
  bank?: number;
  /** Explicit flap energy scalar (0..1); defaults cleanly from mode and vy. */
  flapIntensity?: number;
  /** Forward body pitch in radians. */
  pitch?: number;
  /** World sky light (0..1), block light (0..1), hurt flash (0..1). */
  skyLight?: number;
  blockLight?: number;
  hurtFlash?: number;
}

export interface WingRig {
  readonly key: WingKey;
  readonly tier: number;
  readonly spec: WingSpec;
  readonly root: THREE.Group;
  readonly harness: THREE.Group;
  readonly wingL: THREE.Group;
  readonly wingR: THREE.Group;
  readonly shoulderL: THREE.Group;
  readonly shoulderR: THREE.Group;
  readonly elbowL: THREE.Group;
  readonly elbowR: THREE.Group;
  readonly tipL: THREE.Group;
  readonly tipR: THREE.Group;
  readonly lowerL: THREE.Group | null;
  readonly lowerR: THREE.Group | null;
  readonly halo: THREE.Group | null;
  update(dt: number, time: number, state: WingFlightState): void;
  dispose(): void;
}

export function isWingKey(key: string): key is WingKey {
  return (
    key === 'leaf_glider'
    || key === 'dune_wings'
    || key === 'sporeveil_wings'
    || key === 'stormplume_wings'
    || key === 'prismglass_wings'
    || key === 'solar_cairn_wings'
  );
}

// ============================================================================
// Color & Geometry Helpers (Strictly Zero Primitive Cubes / Boxes)
// ============================================================================

const MAX_HDR = 2.2;

function hexToRGB(hex: number, boost = 1.0): RGB {
  return [
    clamp(((hex >> 16) & 255) / 255 * boost, 0, 1.35),
    clamp(((hex >> 8) & 255) / 255 * boost, 0, 1.35),
    clamp((hex & 255) / 255 * boost, 0, 1.35),
  ];
}

function mixRGB(a: RGB, b: RGB, t: number): RGB {
  const u = clamp(t, 0, 1);
  return [lerp(a[0], b[0], u), lerp(a[1], b[1], u), lerp(a[2], b[2], u)];
}

/**
 * Applies a longitudinal gradient (base -> tip) + edge highlight into an already-baked geometry's
 * vertex colors so feather tips, leaf veins, and armored bevels carry crisp tonal contrast.
 */
function tintAlongAxis(
  geo: THREE.BufferGeometry,
  axis: 'x' | 'y',
  sideSign: number,
  tipColor: RGB,
  tipStart: number,
  tipStrength: number,
): THREE.BufferGeometry {
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const col = geo.attributes.color as THREE.BufferAttribute;
  if (!pos || !col) return geo;
  let minV = Infinity;
  let maxV = -Infinity;
  for (let i = 0; i < pos.count; i++) {
    const v = axis === 'x' ? pos.getX(i) * sideSign : pos.getY(i);
    if (v < minV) minV = v;
    if (v > maxV) maxV = v;
  }
  const inv = maxV > minV + 1e-4 ? 1 / (maxV - minV) : 0;
  for (let i = 0; i < pos.count; i++) {
    const v = axis === 'x' ? pos.getX(i) * sideSign : pos.getY(i);
    const u = inv > 0 ? clamp((v - minV) * inv, 0, 1) : 0;
    const w = smoothstep(tipStart, 1, u) * tipStrength;
    if (w > 1e-4) {
      col.setXYZ(
        i,
        clamp(lerp(col.getX(i), tipColor[0], w), 0, 1.35),
        clamp(lerp(col.getY(i), tipColor[1], w), 0, 1.35),
        clamp(lerp(col.getZ(i), tipColor[2], w), 0, 1.35),
      );
    }
  }
  col.needsUpdate = true;
  return geo;
}

/**
 * Builds a curved, cambered, multi-segment sculpted feather pinion extending along `side * +X`.
 * Uses a 6-point airfoil-quill cross-section (central raised rachis + beveled leading/trailing vanes)
 * tapering smoothly into a razor-swept tip with optional tip color gradient.
 */
function buildFeatherPinionGeo(opts: {
  side: 1 | -1;
  length: number;
  width: number;
  thickness: number;
  sweepY?: number;
  sweepZ?: number;
  camber?: number;
  segs?: number;
  base: RGB;
  rim: RGB;
  tip?: RGB;
  tipStart?: number;
  tipStrength?: number;
  metallicSpec?: number;
}): THREE.BufferGeometry {
  const segs = opts.segs ?? 7;
  const sweepY = opts.sweepY ?? 0.04;
  const sweepZ = opts.sweepZ ?? -0.05;
  const camber = opts.camber ?? 0.018;
  const sgn = opts.side;

  const positions: number[] = [];
  const indices: number[] = [];
  const ringN = 6;

  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const x = sgn * u * opts.length;
    const cy = sweepY * Math.pow(u, 1.45) - Math.sin(u * Math.PI) * camber * 0.35;
    const cz = sweepZ * Math.pow(u, 1.35) + Math.sin(u * Math.PI) * camber;

    // Asymmetric aerodynamic feather envelope: full near 32%, sharp lance taper to tip
    const env = Math.sin(Math.pow(u, 0.68) * Math.PI);
    const halfW = Math.max(0.0022, opts.width * 0.5 * (0.22 + 0.78 * env) * (1 - u * 0.78));
    const halfT = Math.max(0.0014, opts.thickness * 0.5 * (0.35 + 0.65 * env) * (1 - u * 0.68));
    const quillZ = halfT * 1.45;
    const leadEdge = halfW * 0.82;
    const trailEdge = -halfW * 1.12;

    // 6-vertex diamond-airfoil cross-section around spine (CCW looking from +X when sgn = +1)
    const pts: readonly [number, number][] = [
      [leadEdge, -halfT * 0.15],          // 0: leading barb edge
      [halfW * 0.18, quillZ],             // 1: upper front quill ridge
      [-halfW * 0.25, quillZ * 0.75],     // 2: upper rear vane
      [trailEdge, -halfT * 0.25],         // 3: trailing barb edge
      [-halfW * 0.22, -halfT * 0.72],     // 4: lower rear vane
      [halfW * 0.16, -halfT * 0.92],      // 5: lower front quill
    ];
    for (let k = 0; k < ringN; k++) {
      positions.push(x, cy + pts[k][0], cz + pts[k][1]);
    }
  }

  for (let i = 0; i < segs; i++) {
    const a = i * ringN;
    const b = (i + 1) * ringN;
    for (let k = 0; k < ringN; k++) {
      const kn = (k + 1) % ringN;
      if (sgn > 0) {
        indices.push(a + k, b + k, a + kn, a + kn, b + k, b + kn);
      } else {
        indices.push(a + k, a + kn, b + k, a + kn, b + kn, b + k);
      }
    }
  }

  // Sharp sculpted tip cone
  const tipIdx = positions.length / 3;
  positions.push(sgn * opts.length * 1.08, sweepY * 1.12, sweepZ * 1.08);
  const lastRow = segs * ringN;
  for (let k = 0; k < ringN; k++) {
    const kn = (k + 1) % ringN;
    if (sgn > 0) indices.push(lastRow + k, tipIdx, lastRow + kn);
    else indices.push(lastRow + k, lastRow + kn, tipIdx);
  }

  // Root cap
  const rootIdx = positions.length / 3;
  positions.push(0, 0, 0);
  for (let k = 0; k < ringN; k++) {
    const kn = (k + 1) % ringN;
    if (sgn > 0) indices.push(rootIdx, k, kn);
    else indices.push(rootIdx, kn, k);
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  indexed.setIndex(indices);
  const geo = indexed.toNonIndexed();
  indexed.dispose();
  geo.computeVertexNormals();
  bakeSculptedGeo(geo, opts.base, opts.rim, {
    aoStrength: 0.20,
    rimStrength: 0.42,
    metallicSpec: opts.metallicSpec ?? 0.24,
  });
  if (opts.tip) {
    tintAlongAxis(geo, 'x', sgn, opts.tip, opts.tipStart ?? 0.52, opts.tipStrength ?? 0.78);
  }
  return geo;
}

/**
 * Builds a curved botanical leaf-frond with serrated organic margins, cupped camber, and raised midrib.
 */
function buildLeafFrondGeo(opts: {
  side: 1 | -1;
  length: number;
  width: number;
  thickness: number;
  droopY?: number;
  curveZ?: number;
  serrations?: number;
  base: RGB;
  vein: RGB;
  rim: RGB;
}): THREE.BufferGeometry {
  const segs = 9;
  const sgn = opts.side;
  const droopY = opts.droopY ?? -0.06;
  const curveZ = opts.curveZ ?? -0.05;
  const serrations = opts.serrations ?? 4;

  const positions: number[] = [];
  const indices: number[] = [];
  const ringN = 6;

  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const x = sgn * u * opts.length;
    const archY = Math.sin(u * Math.PI * 0.82) * 0.055 + droopY * u * u;
    const archZ = curveZ * Math.pow(u, 1.45) + Math.sin(u * Math.PI) * 0.025;

    const leafEnv = Math.sin(Math.pow(u, 0.62) * Math.PI);
    const serrate = 1 + 0.13 * Math.sin(u * Math.PI * serrations * 2) * leafEnv;
    const halfW = Math.max(0.0025, opts.width * 0.5 * (0.14 + 0.86 * leafEnv) * serrate);
    const halfT = Math.max(0.0016, opts.thickness * 0.5 * (0.4 + 0.6 * (1 - u * 0.75)));
    const cupZ = halfW * 0.16;

    const pts: readonly [number, number][] = [
      [halfW, cupZ],
      [halfW * 0.22, halfT * 1.55],
      [-halfW * 0.22, halfT * 1.40],
      [-halfW, cupZ * 0.85],
      [-halfW * 0.20, -halfT * 0.85],
      [halfW * 0.20, -halfT * 0.90],
    ];
    for (let k = 0; k < ringN; k++) {
      positions.push(x, archY + pts[k][0], archZ + pts[k][1]);
    }
  }

  for (let i = 0; i < segs; i++) {
    const a = i * ringN;
    const b = (i + 1) * ringN;
    for (let k = 0; k < ringN; k++) {
      const kn = (k + 1) % ringN;
      if (sgn > 0) indices.push(a + k, b + k, a + kn, a + kn, b + k, b + kn);
      else indices.push(a + k, a + kn, b + k, a + kn, b + kn, b + k);
    }
  }

  const tipIdx = positions.length / 3;
  positions.push(sgn * opts.length * 1.07, droopY * 1.15, curveZ * 1.08);
  const lastRow = segs * ringN;
  for (let k = 0; k < ringN; k++) {
    const kn = (k + 1) % ringN;
    if (sgn > 0) indices.push(lastRow + k, tipIdx, lastRow + kn);
    else indices.push(lastRow + k, lastRow + kn, tipIdx);
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  indexed.setIndex(indices);
  const geo = indexed.toNonIndexed();
  indexed.dispose();
  geo.computeVertexNormals();
  bakeSculptedGeo(geo, opts.base, opts.rim, { aoStrength: 0.22, rimStrength: 0.36, metallicSpec: 0.08 });
  tintAlongAxis(geo, 'x', sgn, opts.vein, 0.45, 0.55);
  return geo;
}

/**
 * Builds a curved multi-ring tapered structural wing spar / reed brace / gilded filigree strut
 * along `side * +X` with sculpted octagonal facets.
 */
function buildWingSparGeo(opts: {
  side: 1 | -1;
  length: number;
  baseR: number;
  tipR: number;
  arcY: number;
  arcZ: number;
  segs?: number;
  sides?: number;
  base: RGB;
  rim: RGB;
  metallicSpec?: number;
}): THREE.BufferGeometry {
  const segs = opts.segs ?? 8;
  const sides = opts.sides ?? 6;
  const sgn = opts.side;
  const positions: number[] = [];
  const indices: number[] = [];

  const pt = (u: number): [number, number, number] => [
    sgn * u * opts.length,
    opts.arcY * Math.sin(u * Math.PI * 0.75) + opts.arcY * 0.25 * u,
    opts.arcZ * Math.pow(u, 1.35),
  ];

  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const [cx, cy, cz] = pt(u);
    const rad = Math.max(0.002, lerp(opts.baseR, opts.tipR, Math.pow(u, 0.85)));
    for (let s = 0; s < sides; s++) {
      const a = (s / sides) * Math.PI * 2;
      const dy = Math.cos(a) * rad;
      const dz = Math.sin(a) * rad * 0.85;
      positions.push(cx, cy + dy, cz + dz);
    }
  }

  for (let i = 0; i < segs; i++) {
    const a = i * sides;
    const b = (i + 1) * sides;
    for (let s = 0; s < sides; s++) {
      const sn = (s + 1) % sides;
      if (sgn > 0) indices.push(a + s, b + s, a + sn, a + sn, b + s, b + sn);
      else indices.push(a + s, a + sn, b + s, a + sn, b + sn, b + s);
    }
  }

  const endIdx = positions.length / 3;
  const [ex, ey, ez] = pt(1);
  positions.push(ex + sgn * opts.tipR, ey, ez);
  const lastRow = segs * sides;
  for (let s = 0; s < sides; s++) {
    const sn = (s + 1) % sides;
    if (sgn > 0) indices.push(lastRow + s, endIdx, lastRow + sn);
    else indices.push(lastRow + s, lastRow + sn, endIdx);
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  indexed.setIndex(indices);
  const geo = indexed.toNonIndexed();
  indexed.dispose();
  geo.computeVertexNormals();
  return bakeSculptedGeo(geo, opts.base, opts.rim, {
    aoStrength: 0.24,
    rimStrength: 0.40,
    metallicSpec: opts.metallicSpec ?? 0.32,
  });
}

/**
 * Builds a scalloped tapered organic wing membrane web with aerodynamic camber and
 * catenary scalloped trailing lobes (ideal for Sporeveil Moth wings & translucent webs).
 */
function buildWingMembraneGeo(opts: {
  side: 1 | -1;
  spanX: number;
  rootH: number;
  tipH: number;
  topArchY: number;
  sweepZ: number;
  scallops: number;
  scallopDepth: number;
  camberZ?: number;
  innerCol: RGB;
  outerCol: RGB;
  edgeCol: RGB;
}): THREE.BufferGeometry {
  const segX = 12;
  const segY = 6;
  const sgn = opts.side;
  const camberZ = opts.camberZ ?? 0.032;

  const pos = new Float32Array((segX + 1) * (segY + 1) * 3);
  const col = new Float32Array((segX + 1) * (segY + 1) * 3);
  const idx: number[] = [];

  for (let ix = 0; ix <= segX; ix++) {
    const u = ix / segX; // 0 = root, 1 = outer tip
    const x = sgn * u * opts.spanX;
    const topY = Math.sin(u * Math.PI * 0.78) * opts.topArchY + u * 0.04;
    const spanProfile = Math.pow(Math.sin(Math.pow(u, 0.72) * Math.PI * 0.92), 0.75);
    const h = lerp(opts.rootH, opts.tipH, u) * (0.45 + 0.55 * spanProfile);
    const sc = Math.abs(Math.sin(u * Math.PI * opts.scallops)) * opts.scallopDepth;
    const botY = topY - h + sc;

    for (let iy = 0; iy <= segY; iy++) {
      const v = iy / segY; // 0 = leading edge, 1 = trailing scalloped edge
      const y = lerp(topY, botY, v);
      const dome = Math.sin(u * Math.PI) * Math.sin(v * Math.PI) * camberZ;
      const trailWave = Math.sin(u * Math.PI * opts.scallops) * 0.014 * v;
      const z = opts.sweepZ * Math.pow(u, 1.35) - v * 0.035 + dome + trailWave;

      const i = iy * (segX + 1) + ix;
      pos[i * 3] = x;
      pos[i * 3 + 1] = y;
      pos[i * 3 + 2] = z;

      const baseC = mixRGB(opts.innerCol, opts.outerCol, u * 0.78 + v * 0.22);
      const edgeMask = Math.pow(v, 2.4) * 0.78 + Math.pow(u, 3.0) * 0.45;
      const veinRib = Math.pow(Math.abs(Math.cos(u * Math.PI * opts.scallops)), 8) * 0.24;
      const shade = 0.84 + 0.16 * (1 - v) + veinRib;
      col[i * 3] = clamp(baseC[0] * shade + opts.edgeCol[0] * edgeMask, 0, 1.35);
      col[i * 3 + 1] = clamp(baseC[1] * shade + opts.edgeCol[1] * edgeMask, 0, 1.35);
      col[i * 3 + 2] = clamp(baseC[2] * shade + opts.edgeCol[2] * edgeMask, 0, 1.35);
    }
  }

  for (let iy = 0; iy < segY; iy++) {
    for (let ix = 0; ix < segX; ix++) {
      const a = iy * (segX + 1) + ix;
      const b = a + 1;
      const c = a + segX + 1;
      const d = c + 1;
      if (sgn > 0) idx.push(a, c, b, b, c, d);
      else idx.push(a, b, c, b, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a faceted stained-glass crystal seraph vane extending along `side * +X`.
 * Crisp diamond-hex crystal facets with sharp bevels & pointed spear tip.
 */
function buildPrismVaneGeo(opts: {
  side: 1 | -1;
  length: number;
  width: number;
  thickness: number;
  sweepY: number;
  sweepZ: number;
  base: RGB;
  rim: RGB;
  tip: RGB;
}): THREE.BufferGeometry {
  const segs = 5;
  const sgn = opts.side;
  const positions: number[] = [];
  const indices: number[] = [];
  const ringN = 4;

  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const x = sgn * u * opts.length;
    const cy = opts.sweepY * Math.pow(u, 1.35);
    const cz = opts.sweepZ * Math.sin(u * Math.PI * 0.85);
    // Faceted crystal diamond profile widest at 38%
    const prof = u < 0.38 ? (0.28 + (u / 0.38) * 0.72) : Math.max(0.06, 1 - ((u - 0.38) / 0.62) * 0.92);
    const hw = opts.width * 0.5 * prof;
    const ht = opts.thickness * 0.5 * (0.45 + 0.55 * prof);

    positions.push(
      x, cy + hw, cz,
      x, cy, cz + ht,
      x, cy - hw, cz,
      x, cy, cz - ht,
    );
  }

  for (let i = 0; i < segs; i++) {
    const a = i * ringN;
    const b = (i + 1) * ringN;
    for (let k = 0; k < ringN; k++) {
      const kn = (k + 1) % ringN;
      if (sgn > 0) indices.push(a + k, b + k, a + kn, a + kn, b + k, b + kn);
      else indices.push(a + k, a + kn, b + k, a + kn, b + kn, b + k);
    }
  }

  const tipIdx = positions.length / 3;
  positions.push(sgn * opts.length * 1.12, opts.sweepY * 1.14, opts.sweepZ * 0.65);
  const lastRow = segs * ringN;
  for (let k = 0; k < ringN; k++) {
    const kn = (k + 1) % ringN;
    if (sgn > 0) indices.push(lastRow + k, tipIdx, lastRow + kn);
    else indices.push(lastRow + k, lastRow + kn, tipIdx);
  }

  const rootIdx = positions.length / 3;
  positions.push(-sgn * opts.length * 0.08, 0, 0);
  for (let k = 0; k < ringN; k++) {
    const kn = (k + 1) % ringN;
    if (sgn > 0) indices.push(rootIdx, k, kn);
    else indices.push(rootIdx, kn, k);
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  indexed.setIndex(indices);
  const geo = indexed.toNonIndexed();
  indexed.dispose();
  geo.computeVertexNormals();
  bakeSculptedGeo(geo, opts.base, opts.rim, { aoStrength: 0.14, rimStrength: 0.52, metallicSpec: 0.44 });
  tintAlongAxis(geo, 'x', sgn, opts.tip, 0.48, 0.72);
  return geo;
}

/**
 * Builds a faceted sculpted celestial ring (XY plane around origin) with hexagonal cross-section.
 */
function buildHaloRingGeo(radius: number, tubeR: number, segs: number, base: RGB, rim: RGB): THREE.BufferGeometry {
  const sides = 6;
  const positions: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i < segs; i++) {
    const th = (i / segs) * Math.PI * 2;
    const ct = Math.cos(th);
    const st = Math.sin(th);
    for (let s = 0; s < sides; s++) {
      const ph = (s / sides) * Math.PI * 2;
      const rOff = Math.cos(ph) * tubeR;
      const zOff = Math.sin(ph) * tubeR * 0.72;
      positions.push((radius + rOff) * ct, (radius + rOff) * st, zOff);
    }
  }

  for (let i = 0; i < segs; i++) {
    const a = i * sides;
    const b = ((i + 1) % segs) * sides;
    for (let s = 0; s < sides; s++) {
      const sn = (s + 1) % sides;
      indices.push(a + s, b + s, a + sn, a + sn, b + s, b + sn);
    }
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  indexed.setIndex(indices);
  const geo = indexed.toNonIndexed();
  indexed.dispose();
  geo.computeVertexNormals();
  return bakeSculptedGeo(geo, base, rim, { aoStrength: 0.14, rimStrength: 0.48, metallicSpec: 0.46 });
}

/**
 * Builds a domed oval eyespot medallion / glowing gem lens in the XY plane facing +-Z.
 */
function buildEyespotDiscGeo(rx: number, ry: number, depth: number, segs = 12): THREE.BufferGeometry {
  const positions: number[] = [];
  const indices: number[] = [];

  // Front center (0) and back center (1)
  positions.push(0, 0, depth, 0, 0, -depth);
  for (let i = 0; i < segs; i++) {
    const a = (i / segs) * Math.PI * 2;
    positions.push(Math.cos(a) * rx, Math.sin(a) * ry, 0);
  }
  for (let i = 0; i < segs; i++) {
    const curr = 2 + i;
    const next = 2 + ((i + 1) % segs);
    indices.push(0, curr, next);
    indices.push(1, next, curr);
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  indexed.setIndex(indices);
  const geo = indexed.toNonIndexed();
  indexed.dispose();
  geo.computeVertexNormals();
  return geo;
}

// ============================================================================
// Rig Resource Tracker & Material Factory
// ============================================================================

interface RigResources {
  geometries: THREE.BufferGeometry[];
  materials: THREE.Material[];
  litMats: THREE.MeshBasicMaterial[];
  hdrMats: { mat: THREE.MeshBasicMaterial; baseRGB: RGB }[];
  trackGeo<T extends THREE.BufferGeometry>(g: T): T;
  makeOpaqueMat(doubleSide?: boolean): THREE.MeshBasicMaterial;
  makeGlassMat(opacity: number): THREE.MeshBasicMaterial;
  makeHdrMat(r: number, g: number, b: number, opacity?: number): THREE.MeshBasicMaterial;
  addMesh(
    parent: THREE.Object3D,
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    pos?: readonly [number, number, number],
    rot?: readonly [number, number, number],
  ): THREE.Mesh;
}

function createRigResources(): RigResources {
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const litMats: THREE.MeshBasicMaterial[] = [];
  const hdrMats: { mat: THREE.MeshBasicMaterial; baseRGB: RGB }[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };

  const makeOpaqueMat = (doubleSide = false): THREE.MeshBasicMaterial => {
    const mat = new THREE.MeshBasicMaterial({
      vertexColors: true,
      color: 0xffffff,
      side: doubleSide ? THREE.DoubleSide : THREE.FrontSide,
    });
    materials.push(mat);
    litMats.push(mat);
    return mat;
  };

  const makeGlassMat = (opacity: number): THREE.MeshBasicMaterial => {
    const mat = new THREE.MeshBasicMaterial({
      vertexColors: true,
      color: 0xffffff,
      transparent: true,
      opacity,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.NormalBlending,
    });
    materials.push(mat);
    litMats.push(mat);
    return mat;
  };

  const makeHdrMat = (r: number, g: number, b: number, opacity = 1): THREE.MeshBasicMaterial => {
    const col = new THREE.Color();
    const cr = clamp(r, 0, MAX_HDR);
    const cg = clamp(g, 0, MAX_HDR);
    const cb = clamp(b, 0, MAX_HDR);
    setClampedRGB(col, cr, cg, cb, MAX_HDR);
    const mat = new THREE.MeshBasicMaterial({
      color: col,
      toneMapped: false,
      side: THREE.DoubleSide,
      transparent: opacity < 1,
      opacity,
      depthWrite: opacity >= 1,
      blending: THREE.NormalBlending,
    });
    materials.push(mat);
    hdrMats.push({ mat, baseRGB: [cr, cg, cb] });
    return mat;
  };

  const addMesh = (
    parent: THREE.Object3D,
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    pos?: readonly [number, number, number],
    rot?: readonly [number, number, number],
  ): THREE.Mesh => {
    trackGeo(geo);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.frustumCulled = false;
    if (pos) mesh.position.set(pos[0], pos[1], pos[2]);
    if (rot) mesh.rotation.set(rot[0], rot[1], rot[2]);
    parent.add(mesh);
    return mesh;
  };

  return { geometries, materials, litMats, hdrMats, trackGeo, makeOpaqueMat, makeGlassMat, makeHdrMat, addMesh };
}

// ============================================================================
// 6 Bespoke Wing Tier Sculptors (Exact Keys from `src/data/mobility.ts`)
// ============================================================================

interface WingRigSkeleton {
  root: THREE.Group;
  harness: THREE.Group;
  wingL: THREE.Group;
  wingR: THREE.Group;
  shoulderL: THREE.Group;
  shoulderR: THREE.Group;
  elbowL: THREE.Group;
  elbowR: THREE.Group;
  tipL: THREE.Group;
  tipR: THREE.Group;
  lowerL: THREE.Group | null;
  lowerR: THREE.Group | null;
  halo: THREE.Group | null;
}

function createWingSkeleton(opts: {
  span: number;
  shoulderX: number;
  elbowX: number;
  elbowY: number;
  elbowZ: number;
  tipX: number;
  tipY: number;
  tipZ: number;
  hasLower: boolean;
  lowerPos?: readonly [number, number, number];
  hasHalo: boolean;
}): WingRigSkeleton {
  const sp = opts.span;
  const root = new THREE.Group();
  root.name = 'wing_rig';

  const harness = new THREE.Group();
  harness.name = 'wing_harness';
  root.add(harness);

  const halo = opts.hasHalo ? new THREE.Group() : null;
  if (halo) {
    halo.name = 'wing_halo';
    halo.position.set(0, 0.22 * sp, -0.14);
    harness.add(halo);
  }

  const mkSide = (side: 1 | -1) => {
    const tag = side > 0 ? 'L' : 'R';
    const wing = new THREE.Group();
    wing.name = `wing${tag}`;
    root.add(wing);

    const shoulder = new THREE.Group();
    shoulder.name = `wingShoulder${tag}`;
    shoulder.rotation.order = 'YXZ';
    shoulder.position.set(side * opts.shoulderX, 0.02, -0.02);
    wing.add(shoulder);

    const elbow = new THREE.Group();
    elbow.name = `wingElbow${tag}`;
    elbow.rotation.order = 'YXZ';
    elbow.position.set(side * opts.elbowX * sp, opts.elbowY * sp, opts.elbowZ * sp);
    shoulder.add(elbow);

    const tip = new THREE.Group();
    tip.name = `wingTip${tag}`;
    tip.rotation.order = 'YXZ';
    tip.position.set(side * opts.tipX * sp, opts.tipY * sp, opts.tipZ * sp);
    elbow.add(tip);

    let lower: THREE.Group | null = null;
    if (opts.hasLower) {
      lower = new THREE.Group();
      lower.name = `wingLower${tag}`;
      lower.rotation.order = 'YXZ';
      const lp = opts.lowerPos ?? [0.06, -0.13, -0.03];
      lower.position.set(side * lp[0], lp[1], lp[2]);
      wing.add(lower);
    }

    return { wing, shoulder, elbow, tip, lower };
  };

  const L = mkSide(1);
  const R = mkSide(-1);

  return {
    root,
    harness,
    wingL: L.wing,
    wingR: R.wing,
    shoulderL: L.shoulder,
    shoulderR: R.shoulder,
    elbowL: L.elbow,
    elbowR: R.elbow,
    tipL: L.tip,
    tipR: R.tip,
    lowerL: L.lower,
    lowerR: R.lower,
    halo,
  };
}

/**
 * Tier 1: `leaf_glider` — Layered veined botanical leaf-fronds with woven reed spar & lashed vine harness.
 */
function buildLeafGlider(spec: WingSpec, res: RigResources): WingRigSkeleton {
  const sp = spec.span;
  const sk = createWingSkeleton({
    span: sp,
    shoulderX: 0.11,
    elbowX: 0.36,
    elbowY: 0.10,
    elbowZ: -0.04,
    tipX: 0.34,
    tipY: 0.06,
    tipZ: -0.05,
    hasLower: true,
    lowerPos: [0.09, -0.12, -0.03],
    hasHalo: false,
  });

  const mat = res.makeOpaqueMat(false);
  const matDS = res.makeOpaqueMat(true);
  const cReed = hexToRGB(0x8c683c, 1.05);
  const cBark = hexToRGB(0x523920, 1.08);
  const cLeafDeep = hexToRGB(0x3a7a30, 1.08);
  const cLeafMid = hexToRGB(spec.color, 1.06);
  const cLeafVein = hexToRGB(spec.trim, 1.12);
  const cRim: RGB = [0.44, 0.72, 0.34];

  // Woven reed central scapular backpack & lashed diagonal brace
  res.addMesh(
    sk.harness,
    buildLoftedArmorGeo(
      [
        { y: -0.18, rx: 0.08, rz: 0.045 },
        { y: -0.06, rx: 0.12, rz: 0.06, backCrest: 0.02 },
        { y: 0.08, rx: 0.13, rz: 0.062, backCrest: 0.025 },
        { y: 0.17, rx: 0.075, rz: 0.045 },
      ],
      6,
      cBark,
      cRim,
      { metallicSpec: 0.08 },
    ),
    mat,
    [0, -0.01, -0.01],
  );
  // Twin braided reed collar clasps
  for (const s of [-1, 1] as const) {
    res.addMesh(
      sk.harness,
      buildWingSparGeo({
        side: s,
        length: 0.15,
        baseR: 0.024,
        tipR: 0.014,
        arcY: 0.06,
        arcZ: -0.02,
        base: cReed,
        rim: cRim,
        metallicSpec: 0.08,
      }),
      mat,
      [s * 0.02, 0.04, -0.02],
      [0, 0, s * 0.12],
    );
  }

  for (const side of [-1, 1] as const) {
    const sh = side > 0 ? sk.shoulderL : sk.shoulderR;
    const el = side > 0 ? sk.elbowL : sk.elbowR;
    const tp = side > 0 ? sk.tipL : sk.tipR;
    const lo = side > 0 ? sk.lowerL! : sk.lowerR!;

    // Inner woven reed main spar + lash knot
    res.addMesh(
      sh,
      buildWingSparGeo({
        side,
        length: 0.40 * sp,
        baseR: 0.026,
        tipR: 0.019,
        arcY: 0.10 * sp,
        arcZ: -0.04 * sp,
        base: cReed,
        rim: cRim,
        metallicSpec: 0.08,
      }),
      mat,
    );
    // 3 overlapping inner botanical leaf-fronds fanning from the reed spar
    const innerFronds = [
      { x: 0.08, y: 0.01, len: 0.34, w: 0.19, rz: -0.52, rx: 0.12, col: cLeafDeep },
      { x: 0.19, y: 0.05, len: 0.38, w: 0.21, rz: -0.30, rx: 0.08, col: cLeafMid },
      { x: 0.30, y: 0.08, len: 0.36, w: 0.18, rz: -0.10, rx: 0.05, col: cLeafMid },
    ];
    for (const f of innerFronds) {
      res.addMesh(
        sh,
        buildLeafFrondGeo({
          side,
          length: f.len * sp,
          width: f.w * sp,
          thickness: 0.018,
          droopY: -0.07 * sp,
          curveZ: -0.05 * sp,
          serrations: 4,
          base: f.col,
          vein: cLeafVein,
          rim: cRim,
        }),
        matDS,
        [side * f.x * sp, f.y * sp, -0.025],
        [f.rx, side * 0.06, side * f.rz],
      );
    }

    // Outer reed spar extending from elbow
    res.addMesh(
      el,
      buildWingSparGeo({
        side,
        length: 0.37 * sp,
        baseR: 0.019,
        tipR: 0.010,
        arcY: 0.06 * sp,
        arcZ: -0.05 * sp,
        base: cReed,
        rim: cRim,
        metallicSpec: 0.08,
      }),
      mat,
    );
    // 2 mid-span layered leaf fronds
    for (let k = 0; k < 2; k++) {
      res.addMesh(
        el,
        buildLeafFrondGeo({
          side,
          length: (0.42 - k * 0.04) * sp,
          width: (0.19 - k * 0.02) * sp,
          thickness: 0.016,
          droopY: -0.05 * sp,
          curveZ: -0.04 * sp,
          serrations: 5,
          base: k === 0 ? cLeafMid : cLeafDeep,
          vein: cLeafVein,
          rim: cRim,
        }),
        matDS,
        [side * (0.06 + k * 0.14) * sp, (0.02 + k * 0.02) * sp, -0.018 - k * 0.012],
        [0.06, side * 0.04, side * (-0.26 + k * 0.22)],
      );
    }

    // Flexible outer leaf-tip fronds on `tip` joint
    for (let k = 0; k < 2; k++) {
      res.addMesh(
        tp,
        buildLeafFrondGeo({
          side,
          length: (0.34 - k * 0.07) * sp,
          width: (0.14 - k * 0.025) * sp,
          thickness: 0.013,
          droopY: -0.03 * sp,
          curveZ: -0.04 * sp,
          serrations: 4,
          base: cLeafMid,
          vein: cLeafVein,
          rim: cRim,
        }),
        matDS,
        [side * 0.01, -k * 0.045 * sp, -k * 0.012],
        [0.04, side * 0.05, side * (0.16 - k * 0.34)],
      );
    }

    // Lower trailing leaf tail-frond
    res.addMesh(
      lo,
      buildLeafFrondGeo({
        side,
        length: 0.32 * sp,
        width: 0.16 * sp,
        thickness: 0.014,
        droopY: -0.08 * sp,
        curveZ: -0.05 * sp,
        serrations: 3,
        base: cLeafDeep,
        vein: cLeafVein,
        rim: cRim,
      }),
      matDS,
      [0, 0, -0.01],
      [0.10, side * 0.14, side * -0.78],
    );
  }

  return sk;
}

/**
 * Tier 2: `dune_wings` — Swept raptor desert-bronze armored pinions with golden dust-trim feathers.
 */
function buildDuneHarrierWings(spec: WingSpec, res: RigResources): WingRigSkeleton {
  const sp = spec.span;
  const sk = createWingSkeleton({
    span: sp,
    shoulderX: 0.12,
    elbowX: 0.40,
    elbowY: 0.14,
    elbowZ: -0.04,
    tipX: 0.38,
    tipY: 0.07,
    tipZ: -0.06,
    hasLower: true,
    lowerPos: [0.09, -0.14, -0.03],
    hasHalo: false,
  });

  const mat = res.makeOpaqueMat(false);
  const cBronze = hexToRGB(0x7c4e24, 1.12);
  const cBronzeDark = hexToRGB(0x4c2d15, 1.12);
  const cPlume = hexToRGB(spec.color, 1.06);
  const cDustGold = hexToRGB(spec.trim, 1.14);
  const cRim: RGB = [0.78, 0.56, 0.24];
  const hdrGold = res.makeHdrMat(1.22, 0.88, 0.36);

  // Sculpted desert-bronze scapular crest & sunburst harness buckle
  res.addMesh(
    sk.harness,
    buildLoftedArmorGeo(
      [
        { y: -0.18, rx: 0.08, rz: 0.048 },
        { y: -0.04, rx: 0.135, rz: 0.068, backCrest: 0.035, sideFlare: 0.12 },
        { y: 0.10, rx: 0.145, rz: 0.066, backCrest: 0.04, sideFlare: 0.14 },
        { y: 0.19, rx: 0.085, rz: 0.045, backCrest: 0.025 },
      ],
      6,
      cBronze,
      cRim,
      { metallicSpec: 0.36 },
    ),
    mat,
  );
  res.addMesh(
    sk.harness,
    buildEyespotDiscGeo(0.042, 0.062, 0.022, 8),
    hdrGold,
    [0, 0.03, -0.082],
  );

  for (const side of [-1, 1] as const) {
    const sh = side > 0 ? sk.shoulderL : sk.shoulderR;
    const el = side > 0 ? sk.elbowL : sk.elbowR;
    const tp = side > 0 ? sk.tipL : sk.tipR;
    const lo = side > 0 ? sk.lowerL! : sk.lowerR!;

    // Layered sculpted bronze scapular pauldron cowl shielding the wing shoulder
    res.addMesh(
      sh,
      buildCurvedPlateGeo(0.24 * sp, 0.20 * sp, 0.055, 0.024, cBronze, cRim, {
        taperBot: 0.65,
        flareOut: 0.16,
        notchBot: 0.035,
      }),
      mat,
      [side * 0.12 * sp, 0.12 * sp, -0.025],
      [0.14, side * 0.18, side * 0.42],
    );

    // Swept forged desert-bronze inner leading wing-arm spar
    res.addMesh(
      sh,
      buildWingSparGeo({
        side,
        length: 0.43 * sp,
        baseR: 0.030,
        tipR: 0.020,
        arcY: 0.14 * sp,
        arcZ: -0.04 * sp,
        base: cBronze,
        rim: cRim,
        metallicSpec: 0.40,
      }),
      mat,
    );

    // 4 layered bronze-ochre secondary raptor covert feathers
    for (let k = 0; k < 4; k++) {
      const t = k / 3;
      res.addMesh(
        sh,
        buildFeatherPinionGeo({
          side,
          length: (0.34 + t * 0.12) * sp,
          width: (0.125 - t * 0.014) * sp,
          thickness: 0.020,
          sweepY: -0.04 * sp,
          sweepZ: -0.04 * sp,
          base: k % 2 === 0 ? cPlume : cBronzeDark,
          rim: cRim,
          tip: cDustGold,
          tipStart: 0.56,
          tipStrength: 0.82,
          metallicSpec: 0.28,
        }),
        mat,
        [side * (0.08 + t * 0.26) * sp, (0.01 + t * 0.10) * sp, -0.028 - k * 0.008],
        [0.06, side * 0.08, side * (-0.72 + t * 0.42)],
      );
    }

    // Outer armored carpal spar + raptor alula spur
    res.addMesh(
      el,
      buildWingSparGeo({
        side,
        length: 0.40 * sp,
        baseR: 0.021,
        tipR: 0.010,
        arcY: 0.07 * sp,
        arcZ: -0.06 * sp,
        base: cBronze,
        rim: cRim,
        metallicSpec: 0.42,
      }),
      mat,
    );
    res.addMesh(
      el,
      buildCurvedHornGeo(0.14 * sp, 0.018, side * 0.07 * sp, 0.04 * sp, 0.02, 5, 5, cBronze, cRim),
      mat,
      [side * 0.02, 0.02, 0.01],
      [0, 0, side * -0.58],
    );

    // 3 mid raptor pinions
    for (let k = 0; k < 3; k++) {
      const t = k / 2;
      res.addMesh(
        el,
        buildFeatherPinionGeo({
          side,
          length: (0.44 + t * 0.08) * sp,
          width: (0.115 - t * 0.014) * sp,
          thickness: 0.018,
          sweepY: 0.02 * sp,
          sweepZ: -0.05 * sp,
          base: cPlume,
          rim: cRim,
          tip: cDustGold,
          tipStart: 0.55,
          tipStrength: 0.88,
          metallicSpec: 0.30,
        }),
        mat,
        [side * (0.05 + t * 0.22) * sp, (0.01 + t * 0.04) * sp, -0.022 - k * 0.009],
        [0.04, side * 0.05, side * (-0.42 + t * 0.34)],
      );
    }

    // 4 splayed razor-swept outer primary tip feathers with golden dust-trim glints
    for (let k = 0; k < 4; k++) {
      const t = k / 3;
      res.addMesh(
        tp,
        buildFeatherPinionGeo({
          side,
          length: (0.46 - t * 0.14) * sp,
          width: (0.095 - t * 0.014) * sp,
          thickness: 0.015,
          sweepY: (0.06 - t * 0.05) * sp,
          sweepZ: -0.05 * sp,
          base: cPlume,
          rim: cRim,
          tip: cDustGold,
          tipStart: 0.45,
          tipStrength: 0.95,
          metallicSpec: 0.34,
        }),
        mat,
        [side * (0.01 - t * 0.02), (0.02 - t * 0.09) * sp, -0.012 - k * 0.009],
        [0.03, side * 0.06, side * (0.24 - t * 0.62)],
      );
    }

    // Subtle warm golden leading-edge trim vein along outer spar
    res.addMesh(
      el,
      buildWingSparGeo({
        side,
        length: 0.34 * sp,
        baseR: 0.007,
        tipR: 0.003,
        arcY: 0.065 * sp,
        arcZ: -0.045 * sp,
        segs: 6,
        sides: 4,
        base: cDustGold,
        rim: cRim,
      }),
      hdrGold,
      [side * 0.02, 0.014, 0.012],
    );

    // Lower trailing tail-feathers
    for (let k = 0; k < 2; k++) {
      res.addMesh(
        lo,
        buildFeatherPinionGeo({
          side,
          length: (0.34 - k * 0.07) * sp,
          width: 0.10 * sp,
          thickness: 0.015,
          sweepY: -0.05 * sp,
          sweepZ: -0.04 * sp,
          base: k === 0 ? cBronzeDark : cPlume,
          rim: cRim,
          tip: cDustGold,
          tipStart: 0.58,
          tipStrength: 0.85,
        }),
        mat,
        [side * k * 0.04, -k * 0.03, -0.012 - k * 0.01],
        [0.08, side * 0.12, side * (-0.84 - k * 0.22)],
      );
    }
  }

  return sk;
}

/**
 * Tier 3: `sporeveil_wings` — Hollows Moth / Shadow Wings: scalloped obsidian-violet moth forewings
 * & swallowtail hindwings with dark chitin veins and clamped bioluminescent emerald/violet eyespots.
 */
function buildSporeveilMothWings(spec: WingSpec, res: RigResources): WingRigSkeleton {
  const sp = spec.span;
  const sk = createWingSkeleton({
    span: sp,
    shoulderX: 0.11,
    elbowX: 0.38,
    elbowY: 0.12,
    elbowZ: -0.04,
    tipX: 0.36,
    tipY: 0.06,
    tipZ: -0.05,
    hasLower: true,
    lowerPos: [0.08, -0.10, -0.035],
    hasHalo: false,
  });

  const mat = res.makeOpaqueMat(false);
  const matMembrane = res.makeOpaqueMat(true);
  const cObsidian = hexToRGB(0x1b132a, 1.15);
  const cVelvet = hexToRGB(0x38205a, 1.12);
  const cVioletEdge = hexToRGB(spec.trim, 1.15);
  const cTealGlow = hexToRGB(spec.color, 1.12);
  const cRim: RGB = [0.46, 0.86, 0.76];

  // Clamped HDR bioluminescent eyespots & spore veins (strictly <= 2.2)
  const hdrTeal = res.makeHdrMat(0.45, 1.78, 1.46);
  const hdrViolet = res.makeHdrMat(1.38, 0.62, 1.92);
  const matDarkRing = res.makeOpaqueMat(true);

  // Sculpted obsidian-chitin moth thorax dorsal crest
  res.addMesh(
    sk.harness,
    buildLoftedArmorGeo(
      [
        { y: -0.19, rx: 0.075, rz: 0.045 },
        { y: -0.05, rx: 0.125, rz: 0.068, backCrest: 0.032 },
        { y: 0.09, rx: 0.132, rz: 0.065, backCrest: 0.036 },
        { y: 0.18, rx: 0.072, rz: 0.042 },
      ],
      8,
      cObsidian,
      cRim,
      { metallicSpec: 0.28 },
    ),
    mat,
  );
  // Bioluminescent dorsal spore-node spine
  for (let i = 0; i < 3; i++) {
    res.addMesh(
      sk.harness,
      buildEyespotDiscGeo(0.024 - i * 0.004, 0.036 - i * 0.005, 0.016, 8),
      i === 1 ? hdrTeal : hdrViolet,
      [0, 0.09 - i * 0.085, -0.078],
    );
  }

  for (const side of [-1, 1] as const) {
    const sh = side > 0 ? sk.shoulderL : sk.shoulderR;
    const el = side > 0 ? sk.elbowL : sk.elbowR;
    const tp = side > 0 ? sk.tipL : sk.tipR;
    const lo = side > 0 ? sk.lowerL! : sk.lowerR!;

    // Curved obsidian costal leading rib (inner)
    res.addMesh(
      sh,
      buildWingSparGeo({
        side,
        length: 0.42 * sp,
        baseR: 0.024,
        tipR: 0.017,
        arcY: 0.13 * sp,
        arcZ: -0.04 * sp,
        base: cObsidian,
        rim: cRim,
        metallicSpec: 0.30,
      }),
      mat,
    );
    // Glowing violet vein tucked along inner costal rib
    res.addMesh(
      sh,
      buildWingSparGeo({
        side,
        length: 0.39 * sp,
        baseR: 0.007,
        tipR: 0.004,
        arcY: 0.125 * sp,
        arcZ: -0.03 * sp,
        segs: 6,
        sides: 4,
        base: cVioletEdge,
        rim: cRim,
      }),
      hdrViolet,
      [0, -0.014, 0.012],
    );

    // Inner scalloped obsidian-violet moth forewing membrane
    res.addMesh(
      sh,
      buildWingMembraneGeo({
        side,
        spanX: 0.44 * sp,
        rootH: 0.34 * sp,
        tipH: 0.42 * sp,
        topArchY: 0.13 * sp,
        sweepZ: -0.04 * sp,
        scallops: 3,
        scallopDepth: 0.048 * sp,
        camberZ: 0.035,
        innerCol: cObsidian,
        outerCol: cVelvet,
        edgeCol: cVioletEdge,
      }),
      matMembrane,
      [0, 0, -0.015],
    );

    // Outer scalloped moth forewing lobe (elbow -> outer scalloped wingtip)
    res.addMesh(
      el,
      buildWingSparGeo({
        side,
        length: 0.40 * sp,
        baseR: 0.017,
        tipR: 0.008,
        arcY: 0.08 * sp,
        arcZ: -0.05 * sp,
        base: cObsidian,
        rim: cRim,
        metallicSpec: 0.30,
      }),
      mat,
    );
    res.addMesh(
      el,
      buildWingMembraneGeo({
        side,
        spanX: 0.44 * sp,
        rootH: 0.40 * sp,
        tipH: 0.24 * sp,
        topArchY: 0.09 * sp,
        sweepZ: -0.05 * sp,
        scallops: 4,
        scallopDepth: 0.055 * sp,
        camberZ: 0.032,
        innerCol: cVelvet,
        outerCol: cObsidian,
        edgeCol: cTealGlow,
      }),
      matMembrane,
      [0, 0, -0.014],
    );

    // Iconic large bioluminescent moth eyespot on the outer forewing lobe (obsidian ring + violet aura + teal pupil)
    const eyePos: readonly [number, number, number] = [side * 0.22 * sp, -0.08 * sp, -0.022];
    const outerRingGeo = buildEyespotDiscGeo(0.088 * sp, 0.068 * sp, 0.009, 14);
    bakeSculptedGeo(outerRingGeo, cObsidian, cRim);
    res.addMesh(el, outerRingGeo, matDarkRing, eyePos, [0, side * 0.06, side * 0.16]);
    res.addMesh(el, buildEyespotDiscGeo(0.068 * sp, 0.052 * sp, 0.012, 12), hdrViolet, [eyePos[0], eyePos[1], eyePos[2] - 0.002], [0, side * 0.06, side * 0.16]);
    res.addMesh(el, buildEyespotDiscGeo(0.042 * sp, 0.032 * sp, 0.015, 10), hdrTeal, [eyePos[0], eyePos[1], eyePos[2] - 0.004], [0, side * 0.06, side * 0.16]);

    // Delicate scalloped tip plume & spore-glowing marginal vein on `tip` joint
    res.addMesh(
      tp,
      buildFeatherPinionGeo({
        side,
        length: 0.28 * sp,
        width: 0.18 * sp,
        thickness: 0.014,
        sweepY: 0.05 * sp,
        sweepZ: -0.04 * sp,
        base: cVelvet,
        rim: cRim,
        tip: cTealGlow,
        tipStart: 0.42,
        tipStrength: 0.85,
      }),
      mat,
      [0, -0.01, -0.01],
      [0.04, side * 0.06, side * 0.18],
    );
    res.addMesh(
      tp,
      buildEyespotDiscGeo(0.034 * sp, 0.024 * sp, 0.012, 10),
      hdrTeal,
      [side * 0.12 * sp, 0.015 * sp, -0.025],
    );

    // Lower swallowtail moth hindwing lobe with secondary bioluminescent eyespot & trailing tail streamer!
    res.addMesh(
      lo,
      buildWingMembraneGeo({
        side,
        spanX: 0.44 * sp,
        rootH: 0.34 * sp,
        tipH: 0.18 * sp,
        topArchY: 0.03 * sp,
        sweepZ: -0.05 * sp,
        scallops: 3,
        scallopDepth: 0.06 * sp,
        camberZ: 0.026,
        innerCol: cObsidian,
        outerCol: cVelvet,
        edgeCol: cVioletEdge,
      }),
      matMembrane,
      [0, 0, -0.016],
      [0.08, side * 0.10, side * -0.58],
    );
    // Secondary eyespot on hindwing
    res.addMesh(
      lo,
      buildEyespotDiscGeo(0.046 * sp, 0.036 * sp, 0.013, 10),
      hdrTeal,
      [side * 0.16 * sp, -0.17 * sp, -0.042],
      [0.08, side * 0.10, side * -0.45],
    );
    // Long graceful luna-moth swallowtail streamer
    res.addMesh(
      lo,
      buildCurvedHornGeo(0.38 * sp, 0.024 * sp, side * 0.10 * sp, -0.08 * sp, -0.05 * sp, 7, 5, cVelvet, cRim),
      mat,
      [side * 0.14 * sp, -0.22 * sp, -0.035],
      [0.14, 0, side * -2.62],
    );
  }

  return sk;
}

/**
 * Tier 4: `stormplume_wings` — Gale / Wind Sovereign Wings: sleek aerodynamic cerulean-white falcon
 * primary feathers, dark noctrium-steel aero-bridle, and glowing wind-rune & lightning-gold inlays.
 */
function buildStormplumeWings(spec: WingSpec, res: RigResources): WingRigSkeleton {
  const sp = spec.span;
  const sk = createWingSkeleton({
    span: sp,
    shoulderX: 0.12,
    elbowX: 0.42,
    elbowY: 0.16,
    elbowZ: -0.05,
    tipX: 0.42,
    tipY: 0.08,
    tipZ: -0.07,
    hasLower: true,
    lowerPos: [0.09, -0.15, -0.03],
    hasHalo: false,
  });

  const mat = res.makeOpaqueMat(false);
  const cNoctrium = hexToRGB(0x1f2842, 1.15);
  const cCerulean = hexToRGB(spec.color, 1.06);
  const cIvory = hexToRGB(0xeef6ff, 1.05);
  const cGoldTrim = hexToRGB(spec.trim, 1.15);
  const cRim: RGB = [0.58, 0.78, 1.08];

  // Crisp clamped HDR wind-rune cyan & lightning-gold accents (<= 2.2)
  const hdrWind = res.makeHdrMat(0.68, 1.38, 1.98);
  const hdrBolt = res.makeHdrMat(1.88, 1.72, 0.84);

  // Sleek swept noctrium-steel wind-sovereign harness
  res.addMesh(
    sk.harness,
    buildLoftedArmorGeo(
      [
        { y: -0.20, rx: 0.072, rz: 0.044 },
        { y: -0.04, rx: 0.128, rz: 0.068, backCrest: 0.044, sideFlare: 0.14 },
        { y: 0.11, rx: 0.140, rz: 0.064, backCrest: 0.050, sideFlare: 0.18 },
        { y: 0.21, rx: 0.076, rz: 0.040, backCrest: 0.032 },
      ],
      6,
      cNoctrium,
      cRim,
      { metallicSpec: 0.42 },
    ),
    mat,
  );
  // Central storm-rune inlaid diamond sigil
  res.addMesh(
    sk.harness,
    buildPrismVaneGeo({
      side: 1,
      length: 0.16,
      width: 0.055,
      thickness: 0.025,
      sweepY: 0,
      sweepZ: 0,
      base: cCerulean,
      rim: cRim,
      tip: cGoldTrim,
    }),
    hdrWind,
    [0, -0.04, -0.09],
    [0, 0, Math.PI * 0.5],
  );

  for (const side of [-1, 1] as const) {
    const sh = side > 0 ? sk.shoulderL : sk.shoulderR;
    const el = side > 0 ? sk.elbowL : sk.elbowR;
    const tp = side > 0 ? sk.tipL : sk.tipR;
    const lo = side > 0 ? sk.lowerL! : sk.lowerR!;

    // Sleek swept falcon leading-edge aero-spar
    res.addMesh(
      sh,
      buildWingSparGeo({
        side,
        length: 0.45 * sp,
        baseR: 0.027,
        tipR: 0.018,
        arcY: 0.16 * sp,
        arcZ: -0.05 * sp,
        base: cNoctrium,
        rim: cRim,
        metallicSpec: 0.46,
      }),
      mat,
    );
    // Glowing wind-rune inlay running along inner leading spar
    res.addMesh(
      sh,
      buildWingSparGeo({
        side,
        length: 0.40 * sp,
        baseR: 0.007,
        tipR: 0.004,
        arcY: 0.155 * sp,
        arcZ: -0.04 * sp,
        segs: 6,
        sides: 4,
        base: cCerulean,
        rim: cRim,
      }),
      hdrWind,
      [side * 0.02, 0.012, 0.014],
    );

    // 5 sleek overlapping cerulean-white falcon secondary coverts
    for (let k = 0; k < 5; k++) {
      const t = k / 4;
      res.addMesh(
        sh,
        buildFeatherPinionGeo({
          side,
          length: (0.36 + t * 0.14) * sp,
          width: (0.11 - t * 0.014) * sp,
          thickness: 0.018,
          sweepY: -0.03 * sp,
          sweepZ: -0.05 * sp,
          base: k % 2 === 0 ? cCerulean : cIvory,
          rim: cRim,
          tip: k % 2 === 0 ? cIvory : cGoldTrim,
          tipStart: 0.50,
          tipStrength: 0.85,
          metallicSpec: 0.28,
        }),
        mat,
        [side * (0.07 + t * 0.30) * sp, (0.01 + t * 0.12) * sp, -0.026 - k * 0.007],
        [0.05, side * 0.07, side * (-0.76 + t * 0.46)],
      );
    }

    // Outer falcon aero-spar + golden storm-rune inlay strips
    res.addMesh(
      el,
      buildWingSparGeo({
        side,
        length: 0.44 * sp,
        baseR: 0.019,
        tipR: 0.009,
        arcY: 0.08 * sp,
        arcZ: -0.07 * sp,
        base: cNoctrium,
        rim: cRim,
        metallicSpec: 0.46,
      }),
      mat,
    );
    res.addMesh(
      el,
      buildWingSparGeo({
        side,
        length: 0.38 * sp,
        baseR: 0.006,
        tipR: 0.003,
        arcY: 0.075 * sp,
        arcZ: -0.06 * sp,
        segs: 6,
        sides: 4,
        base: cGoldTrim,
        rim: cRim,
      }),
      hdrBolt,
      [side * 0.02, 0.012, 0.012],
    );

    // 4 mid aerodynamic cerulean-white falcon feathers
    for (let k = 0; k < 4; k++) {
      const t = k / 3;
      res.addMesh(
        el,
        buildFeatherPinionGeo({
          side,
          length: (0.48 + t * 0.10) * sp,
          width: (0.102 - t * 0.015) * sp,
          thickness: 0.016,
          sweepY: 0.03 * sp,
          sweepZ: -0.06 * sp,
          base: k === 1 || k === 3 ? cIvory : cCerulean,
          rim: cRim,
          tip: cGoldTrim,
          tipStart: 0.56,
          tipStrength: 0.86,
          metallicSpec: 0.32,
        }),
        mat,
        [side * (0.04 + t * 0.28) * sp, (0.01 + t * 0.05) * sp, -0.022 - k * 0.008],
        [0.03, side * 0.05, side * (-0.42 + t * 0.38)],
      );
    }

    // 5 long razor-tapered falcon primary flight feathers on `tip` joint
    for (let k = 0; k < 5; k++) {
      const t = k / 4;
      const isTopPrimary = k === 0;
      res.addMesh(
        tp,
        buildFeatherPinionGeo({
          side,
          length: (0.56 - t * 0.18) * sp,
          width: (0.086 - t * 0.012) * sp,
          thickness: 0.014,
          sweepY: (0.08 - t * 0.06) * sp,
          sweepZ: -0.06 * sp,
          base: isTopPrimary ? cIvory : cCerulean,
          rim: cRim,
          tip: cGoldTrim,
          tipStart: 0.46,
          tipStrength: 0.92,
          metallicSpec: 0.34,
        }),
        mat,
        [side * (0.01 - t * 0.025), (0.03 - t * 0.11) * sp, -0.012 - k * 0.008],
        [0.02, side * 0.05, side * (0.28 - t * 0.68)],
      );
    }
    // Luminous wind-rune chevron feather tip on the lead primary
    res.addMesh(
      tp,
      buildFeatherPinionGeo({
        side,
        length: 0.20 * sp,
        width: 0.042 * sp,
        thickness: 0.010,
        sweepY: 0.03 * sp,
        sweepZ: -0.02 * sp,
        base: cGoldTrim,
        rim: cRim,
      }),
      hdrWind,
      [side * 0.36 * sp, 0.14 * sp, -0.05 * sp],
      [0.02, side * 0.05, side * 0.28],
    );

    // Lower sleek falcon tail-streamers
    for (let k = 0; k < 2; k++) {
      res.addMesh(
        lo,
        buildFeatherPinionGeo({
          side,
          length: (0.38 - k * 0.08) * sp,
          width: 0.085 * sp,
          thickness: 0.014,
          sweepY: -0.04 * sp,
          sweepZ: -0.04 * sp,
          base: k === 0 ? cCerulean : cIvory,
          rim: cRim,
          tip: cGoldTrim,
          tipStart: 0.55,
          tipStrength: 0.90,
        }),
        mat,
        [side * k * 0.04, -k * 0.03, -0.012 - k * 0.01],
        [0.08, side * 0.12, side * (-0.86 - k * 0.20)],
      );
    }
  }

  return sk;
}

/**
 * Tier 5: `prismglass_wings` — Prismglass Seraph Wings: multi-tiered floating faceted stained-glass
 * crystal seraph vanes in rose-magenta & prism-azure framed by sculpted gilded filigree struts.
 */
function buildPrismglassSeraphWings(spec: WingSpec, res: RigResources): WingRigSkeleton {
  const sp = spec.span;
  const sk = createWingSkeleton({
    span: sp,
    shoulderX: 0.13,
    elbowX: 0.44,
    elbowY: 0.17,
    elbowZ: -0.05,
    tipX: 0.42,
    tipY: 0.09,
    tipZ: -0.06,
    hasLower: true,
    lowerPos: [0.10, -0.14, -0.04],
    hasHalo: false,
  });

  const matGold = res.makeOpaqueMat(false);
  const matGlass = res.makeGlassMat(0.84);
  const cGold = hexToRGB(0xd8b25a, 1.12);
  const cGoldDark = hexToRGB(0x7c5a26, 1.12);
  const cRose = hexToRGB(spec.color, 1.08);
  const cAzure = hexToRGB(spec.trim, 1.08);
  const cPearl: RGB = [0.96, 0.94, 1.0];
  const cRim: RGB = [0.92, 0.78, 1.05];

  // Crisp clamped HDR prismatic core edges (<= 2.2, zero additive whiteout)
  const hdrRose = res.makeHdrMat(1.88, 0.92, 1.82);
  const hdrAzure = res.makeHdrMat(0.62, 1.46, 2.02);

  // Ornate gilded seraph filigree back-brooch cradling a faceted prism crystal core
  res.addMesh(
    sk.harness,
    buildLoftedArmorGeo(
      [
        { y: -0.22, rx: 0.055, rz: 0.036 },
        { y: -0.06, rx: 0.12, rz: 0.062, backCrest: 0.036, sideFlare: 0.16 },
        { y: 0.08, rx: 0.14, rz: 0.066, backCrest: 0.044, sideFlare: 0.18 },
        { y: 0.22, rx: 0.06, rz: 0.038, backCrest: 0.025 },
      ],
      6,
      cGold,
      cRim,
      { metallicSpec: 0.48 },
    ),
    matGold,
  );
  // Faceted rose-prism heart crystal inset in brooch
  res.addMesh(
    sk.harness,
    buildLoftedArmorGeo(
      [
        { y: -0.11, rx: 0.012, rz: 0.012 },
        { y: 0.0, rx: 0.058, rz: 0.042 },
        { y: 0.12, rx: 0.012, rz: 0.012 },
      ],
      4,
      cRose,
      cRim,
      { metallicSpec: 0.45 },
    ),
    hdrRose,
    [0, 0.02, -0.088],
  );

  for (const side of [-1, 1] as const) {
    const sh = side > 0 ? sk.shoulderL : sk.shoulderR;
    const el = side > 0 ? sk.elbowL : sk.elbowR;
    const tp = side > 0 ? sk.tipL : sk.tipR;
    const lo = side > 0 ? sk.lowerL! : sk.lowerR!;

    // Twin gilded filigree arched struts (upper leading arc + lower inner filigree brace)
    res.addMesh(
      sh,
      buildWingSparGeo({
        side,
        length: 0.46 * sp,
        baseR: 0.022,
        tipR: 0.014,
        arcY: 0.18 * sp,
        arcZ: -0.05 * sp,
        base: cGold,
        rim: cRim,
        metallicSpec: 0.50,
      }),
      matGold,
    );
    res.addMesh(
      sh,
      buildWingSparGeo({
        side,
        length: 0.34 * sp,
        baseR: 0.014,
        tipR: 0.008,
        arcY: -0.06 * sp,
        arcZ: -0.04 * sp,
        base: cGoldDark,
        rim: cRim,
        metallicSpec: 0.45,
      }),
      matGold,
      [side * 0.03, -0.04, -0.01],
    );

    // 4 floating faceted stained-glass crystal seraph vanes on inner tier (slight floating gap!)
    for (let k = 0; k < 4; k++) {
      const t = k / 3;
      const isRose = k % 2 === 0;
      const baseC = isRose ? cRose : cAzure;
      const tipC = isRose ? cAzure : cPearl;
      res.addMesh(
        sh,
        buildPrismVaneGeo({
          side,
          length: (0.34 + t * 0.13) * sp,
          width: (0.115 - t * 0.012) * sp,
          thickness: 0.024,
          sweepY: -0.02 * sp,
          sweepZ: -0.04 * sp,
          base: baseC,
          rim: cRim,
          tip: tipC,
        }),
        matGlass,
        [side * (0.09 + t * 0.28) * sp, (-0.01 + t * 0.14) * sp, -0.028 - k * 0.008],
        [0.05, side * 0.06, side * (-0.70 + t * 0.44)],
      );
      // Slim gilded filigree spine framing each stained-glass pane
      res.addMesh(
        sh,
        buildWingSparGeo({
          side,
          length: (0.28 + t * 0.10) * sp,
          baseR: 0.007,
          tipR: 0.003,
          arcY: -0.015 * sp,
          arcZ: -0.03 * sp,
          segs: 4,
          sides: 4,
          base: cGold,
          rim: cRim,
        }),
        matGold,
        [side * (0.09 + t * 0.28) * sp, (-0.01 + t * 0.14) * sp, -0.022 - k * 0.008],
        [0.05, side * 0.06, side * (-0.70 + t * 0.44)],
      );
    }

    // Outer gilded filigree arch + floating prism nodes
    res.addMesh(
      el,
      buildWingSparGeo({
        side,
        length: 0.43 * sp,
        baseR: 0.015,
        tipR: 0.008,
        arcY: 0.09 * sp,
        arcZ: -0.06 * sp,
        base: cGold,
        rim: cRim,
        metallicSpec: 0.50,
      }),
      matGold,
    );
    // Prismatic HDR edge filament along outer gilded arch
    res.addMesh(
      el,
      buildWingSparGeo({
        side,
        length: 0.38 * sp,
        baseR: 0.006,
        tipR: 0.003,
        arcY: 0.088 * sp,
        arcZ: -0.055 * sp,
        segs: 6,
        sides: 4,
        base: cAzure,
        rim: cRim,
      }),
      hdrAzure,
      [side * 0.02, 0.016, 0.012],
    );

    // 4 mid-tier floating stained-glass seraph vanes
    for (let k = 0; k < 4; k++) {
      const t = k / 3;
      const isAzure = k % 2 === 0;
      res.addMesh(
        el,
        buildPrismVaneGeo({
          side,
          length: (0.46 + t * 0.09) * sp,
          width: (0.108 - t * 0.014) * sp,
          thickness: 0.022,
          sweepY: 0.03 * sp,
          sweepZ: -0.05 * sp,
          base: isAzure ? cAzure : cRose,
          rim: cRim,
          tip: isAzure ? cRose : cPearl,
        }),
        matGlass,
        [side * (0.06 + t * 0.26) * sp, (0.01 + t * 0.06) * sp, -0.024 - k * 0.008],
        [0.04, side * 0.05, side * (-0.38 + t * 0.36)],
      );
    }

    // 4 floating faceted crystal tip-vanes on `tip` joint (detached slightly for ethereal seraph look)
    for (let k = 0; k < 4; k++) {
      const t = k / 3;
      const hdrAccent = k === 0 ? hdrRose : k === 2 ? hdrAzure : null;
      res.addMesh(
        tp,
        buildPrismVaneGeo({
          side,
          length: (0.50 - t * 0.14) * sp,
          width: (0.092 - t * 0.012) * sp,
          thickness: 0.018,
          sweepY: (0.07 - t * 0.05) * sp,
          sweepZ: -0.05 * sp,
          base: k % 2 === 0 ? cRose : cAzure,
          rim: cRim,
          tip: cPearl,
        }),
        matGlass,
        [side * (0.05 - t * 0.015), (0.04 - t * 0.11) * sp, -0.016 - k * 0.008],
        [0.03, side * 0.05, side * (0.28 - t * 0.62)],
      );
      if (hdrAccent) {
        res.addMesh(
          tp,
          buildPrismVaneGeo({
            side,
            length: (0.22 - t * 0.04) * sp,
            width: 0.034 * sp,
            thickness: 0.012,
            sweepY: 0.02 * sp,
            sweepZ: -0.02 * sp,
            base: cPearl,
            rim: cRim,
            tip: cPearl,
          }),
          hdrAccent,
          [side * (0.22 - t * 0.03) * sp, (0.09 - t * 0.09) * sp, -0.025 - k * 0.008],
          [0.03, side * 0.05, side * (0.28 - t * 0.62)],
        );
      }
    }

    // Lower seraph sub-wing tier: gilded filigree crescent + 3 floating crystal vanes
    res.addMesh(
      lo,
      buildWingSparGeo({
        side,
        length: 0.36 * sp,
        baseR: 0.015,
        tipR: 0.007,
        arcY: -0.05 * sp,
        arcZ: -0.04 * sp,
        base: cGold,
        rim: cRim,
        metallicSpec: 0.50,
      }),
      matGold,
      [0, 0, -0.01],
      [0.08, side * 0.12, side * -0.62],
    );
    for (let k = 0; k < 3; k++) {
      const t = k / 2;
      res.addMesh(
        lo,
        buildPrismVaneGeo({
          side,
          length: (0.38 - t * 0.10) * sp,
          width: 0.082 * sp,
          thickness: 0.018,
          sweepY: -0.04 * sp,
          sweepZ: -0.04 * sp,
          base: k === 1 ? cRose : cAzure,
          rim: cRim,
          tip: cPearl,
        }),
        matGlass,
        [side * (0.05 + t * 0.16) * sp, (-0.04 - t * 0.12) * sp, -0.022 - k * 0.008],
        [0.08, side * 0.12, side * (-0.78 - t * 0.28)],
      );
    }
  }

  return sk;
}

/**
 * Tier 6: `solar_cairn_wings` — Grand triple-tier celestial sun-forged armored pinions with
 * glowing molten-gold feather tips and a floating haloed scapular crest.
 */
function buildSolarCairnWings(spec: WingSpec, res: RigResources): WingRigSkeleton {
  const sp = spec.span;
  const sk = createWingSkeleton({
    span: sp,
    shoulderX: 0.14,
    elbowX: 0.46,
    elbowY: 0.19,
    elbowZ: -0.05,
    tipX: 0.46,
    tipY: 0.10,
    tipZ: -0.07,
    hasLower: true,
    lowerPos: [0.11, -0.15, -0.04],
    hasHalo: true,
  });

  const mat = res.makeOpaqueMat(false);
  const cEclipse = hexToRGB(0x1f1928, 1.15);
  const cSunGold = hexToRGB(spec.color, 1.12);
  const cForgeGold = hexToRGB(0xc48a2e, 1.12);
  const cWhiteGold = hexToRGB(spec.trim, 1.05);
  const cRim: RGB = [1.0, 0.84, 0.42];

  // Clamped molten-gold & solar-ivory HDR accents (strictly <= 2.2, zero additive whiteout!)
  const hdrMolten = res.makeHdrMat(2.12, 1.54, 0.56);
  const hdrSolarCore = res.makeHdrMat(2.18, 1.98, 1.32);

  // Monumental obsidian-gold scapular crest mount
  res.addMesh(
    sk.harness,
    buildLoftedArmorGeo(
      [
        { y: -0.24, rx: 0.075, rz: 0.048 },
        { y: -0.08, rx: 0.145, rz: 0.078, backCrest: 0.048, sideFlare: 0.16 },
        { y: 0.09, rx: 0.165, rz: 0.076, backCrest: 0.056, sideFlare: 0.22 },
        { y: 0.23, rx: 0.095, rz: 0.050, backCrest: 0.036 },
      ],
      8,
      cEclipse,
      cRim,
      { metallicSpec: 0.46 },
    ),
    mat,
  );
  // Forged gold scapular chevrons
  for (const s of [-1, 1] as const) {
    res.addMesh(
      sk.harness,
      buildCurvedPlateGeo(0.20 * sp, 0.22 * sp, 0.058, 0.025, cForgeGold, cRim, {
        taperBot: 0.62,
        flareOut: 0.18,
        notchBot: 0.04,
      }),
      mat,
      [s * 0.11, 0.13, -0.055],
      [0.14, s * 0.24, s * 0.36],
    );
  }
  // Radiant cairn-heart core embedded in scapular crest
  res.addMesh(
    sk.harness,
    buildEyespotDiscGeo(0.048, 0.076, 0.026, 8),
    hdrSolarCore,
    [0, 0.02, -0.098],
  );

  // Floating celestial halo ring with 8 radial solar rays behind the shoulders!
  if (sk.halo) {
    res.addMesh(
      sk.halo,
      buildHaloRingGeo(0.28 * sp, 0.017, 24, cForgeGold, cRim),
      mat,
    );
    res.addMesh(
      sk.halo,
      buildHaloRingGeo(0.23 * sp, 0.009, 20, cSunGold, cRim),
      hdrMolten,
      [0, 0, -0.004],
    );
    const rayCount = 8;
    for (let i = 0; i < rayCount; i++) {
      const a = (i / rayCount) * Math.PI * 2;
      const major = i % 2 === 0;
      const rayLen = (major ? 0.17 : 0.11) * sp;
      const rStart = 0.29 * sp;
      res.addMesh(
        sk.halo,
        buildCurvedHornGeo(rayLen, major ? 0.018 : 0.012, 0, 0, -0.01, 4, 4, cSunGold, cRim),
        major ? hdrSolarCore : hdrMolten,
        [Math.cos(a) * rStart, Math.sin(a) * rStart, 0],
        [0, 0, a - Math.PI * 0.5],
      );
    }
  }

  for (const side of [-1, 1] as const) {
    const sh = side > 0 ? sk.shoulderL : sk.shoulderR;
    const el = side > 0 ? sk.elbowL : sk.elbowR;
    const tp = side > 0 ? sk.tipL : sk.tipR;
    const lo = side > 0 ? sk.lowerL! : sk.lowerR!;

    // TIER 1 (Inner Royal Span): Obsidian-gold armored pinion cowl & forged leading spar
    res.addMesh(
      sh,
      buildWingSparGeo({
        side,
        length: 0.48 * sp,
        baseR: 0.034,
        tipR: 0.022,
        arcY: 0.19 * sp,
        arcZ: -0.05 * sp,
        base: cEclipse,
        rim: cRim,
        metallicSpec: 0.50,
      }),
      mat,
    );
    // Sun-forged armored gold shoulder plate sweeping over inner pinion
    res.addMesh(
      sh,
      buildCurvedPlateGeo(0.32 * sp, 0.22 * sp, 0.062, 0.028, cForgeGold, cRim, {
        taperBot: 0.60,
        flareOut: 0.20,
        notchBot: 0.045,
      }),
      mat,
      [side * 0.19 * sp, 0.17 * sp, -0.025],
      [0.14, side * 0.16, side * 0.44],
    );
    // Glowing molten-gold vein inlaid along inner armored spar
    res.addMesh(
      sh,
      buildWingSparGeo({
        side,
        length: 0.44 * sp,
        baseR: 0.008,
        tipR: 0.005,
        arcY: 0.185 * sp,
        arcZ: -0.04 * sp,
        segs: 7,
        sides: 4,
        base: cSunGold,
        rim: cRim,
      }),
      hdrMolten,
      [side * 0.02, 0.016, 0.018],
    );

    // 5 inner eclipse-gold royal covert pinions
    for (let k = 0; k < 5; k++) {
      const t = k / 4;
      res.addMesh(
        sh,
        buildFeatherPinionGeo({
          side,
          length: (0.40 + t * 0.14) * sp,
          width: (0.12 - t * 0.012) * sp,
          thickness: 0.022,
          sweepY: -0.03 * sp,
          sweepZ: -0.05 * sp,
          base: k % 2 === 0 ? cEclipse : cForgeGold,
          rim: cRim,
          tip: cSunGold,
          tipStart: 0.48,
          tipStrength: 0.92,
          metallicSpec: 0.42,
        }),
        mat,
        [side * (0.08 + t * 0.32) * sp, (0.02 + t * 0.14) * sp, -0.028 - k * 0.008],
        [0.05, side * 0.07, side * (-0.74 + t * 0.46)],
      );
    }

    // TIER 2 (Mid Celestial Fan): Armored solar spar + sun-crested alula spur + 5 radiant pinions
    res.addMesh(
      el,
      buildWingSparGeo({
        side,
        length: 0.48 * sp,
        baseR: 0.022,
        tipR: 0.011,
        arcY: 0.10 * sp,
        arcZ: -0.07 * sp,
        base: cForgeGold,
        rim: cRim,
        metallicSpec: 0.50,
      }),
      mat,
    );
    res.addMesh(
      el,
      buildCurvedHornGeo(0.18 * sp, 0.022, side * 0.09 * sp, 0.06 * sp, 0.015, 5, 5, cForgeGold, cRim),
      mat,
      [side * 0.02, 0.03, 0.012],
      [0, 0, side * -0.52],
    );
    res.addMesh(
      el,
      buildWingSparGeo({
        side,
        length: 0.44 * sp,
        baseR: 0.007,
        tipR: 0.004,
        arcY: 0.098 * sp,
        arcZ: -0.06 * sp,
        segs: 7,
        sides: 4,
        base: cWhiteGold,
        rim: cRim,
      }),
      hdrSolarCore,
      [side * 0.02, 0.014, 0.015],
    );

    for (let k = 0; k < 5; k++) {
      const t = k / 4;
      res.addMesh(
        el,
        buildFeatherPinionGeo({
          side,
          length: (0.50 + t * 0.12) * sp,
          width: (0.11 - t * 0.014) * sp,
          thickness: 0.018,
          sweepY: 0.04 * sp,
          sweepZ: -0.06 * sp,
          base: k % 2 === 0 ? cForgeGold : cSunGold,
          rim: cRim,
          tip: cWhiteGold,
          tipStart: 0.52,
          tipStrength: 0.90,
          metallicSpec: 0.40,
        }),
        mat,
        [side * (0.04 + t * 0.30) * sp, (0.01 + t * 0.06) * sp, -0.024 - k * 0.008],
        [0.04, side * 0.05, side * (-0.42 + t * 0.38)],
      );
    }

    // Outer Primary Sovereign Pinions on `tip` joint + clamped molten-gold HDR glowing feather tips!
    for (let k = 0; k < 5; k++) {
      const t = k / 4;
      const pLen = (0.60 - t * 0.16) * sp;
      const pAng = side * (0.30 - t * 0.66);
      const pPos: readonly [number, number, number] = [side * (0.01 - t * 0.02), (0.04 - t * 0.12) * sp, -0.014 - k * 0.008];
      res.addMesh(
        tp,
        buildFeatherPinionGeo({
          side,
          length: pLen,
          width: (0.096 - t * 0.012) * sp,
          thickness: 0.016,
          sweepY: (0.08 - t * 0.05) * sp,
          sweepZ: -0.06 * sp,
          base: k === 0 ? cSunGold : cForgeGold,
          rim: cRim,
          tip: cWhiteGold,
          tipStart: 0.44,
          tipStrength: 0.95,
          metallicSpec: 0.42,
        }),
        mat,
        pPos,
        [0.02, side * 0.05, pAng],
      );
      // Glowing molten-gold tip blade riding the outer third of each primary pinion
      const cosZ = Math.cos(pAng);
      const sinZ = Math.sin(pAng);
      const tipDist = pLen * 0.66;
      const tx = pPos[0] + side * tipDist * cosZ;
      const ty = pPos[1] + side * tipDist * sinZ + (0.05 - t * 0.03) * sp;
      const tz = pPos[2] - 0.036 * sp;
      res.addMesh(
        tp,
        buildFeatherPinionGeo({
          side,
          length: pLen * 0.38,
          width: (0.052 - t * 0.006) * sp,
          thickness: 0.011,
          sweepY: 0.025 * sp,
          sweepZ: -0.02 * sp,
          base: cWhiteGold,
          rim: cRim,
        }),
        k < 2 ? hdrSolarCore : hdrMolten,
        [tx, ty, tz],
        [0.02, side * 0.05, pAng],
      );
    }

    // TIER 3 (Lower Celestial Seraph Sub-Wing): Armored spar + 4 trailing sun-forged tail-pinions
    res.addMesh(
      lo,
      buildWingSparGeo({
        side,
        length: 0.42 * sp,
        baseR: 0.018,
        tipR: 0.008,
        arcY: -0.04 * sp,
        arcZ: -0.05 * sp,
        base: cEclipse,
        rim: cRim,
        metallicSpec: 0.48,
      }),
      mat,
      [0, 0, -0.012],
      [0.08, side * 0.12, side * -0.56],
    );
    for (let k = 0; k < 4; k++) {
      const t = k / 3;
      const tailLen = (0.48 - t * 0.12) * sp;
      const tailAng = side * (-0.72 - t * 0.32);
      res.addMesh(
        lo,
        buildFeatherPinionGeo({
          side,
          length: tailLen,
          width: (0.092 - t * 0.01) * sp,
          thickness: 0.015,
          sweepY: -0.05 * sp,
          sweepZ: -0.05 * sp,
          base: k % 2 === 0 ? cEclipse : cForgeGold,
          rim: cRim,
          tip: cSunGold,
          tipStart: 0.48,
          tipStrength: 0.94,
          metallicSpec: 0.38,
        }),
        mat,
        [side * (0.04 + t * 0.18) * sp, (-0.02 - t * 0.12) * sp, -0.020 - k * 0.008],
        [0.08, side * 0.12, tailAng],
      );
      if (k < 2) {
        res.addMesh(
          lo,
          buildFeatherPinionGeo({
            side,
            length: tailLen * 0.34,
            width: 0.044 * sp,
            thickness: 0.010,
            sweepY: -0.02 * sp,
            sweepZ: -0.02 * sp,
            base: cWhiteGold,
            rim: cRim,
          }),
          hdrMolten,
          [side * (0.18 + t * 0.14) * sp, (-0.28 - t * 0.12) * sp, -0.050 - k * 0.008],
          [0.08, side * 0.12, tailAng],
        );
      }
    }
  }

  return sk;
}

// ============================================================================
// Articulated Wing Flight Controller (`update(dt, time, state)`)
// ============================================================================

interface FlapKinematics {
  shoulderY: number;
  shoulderZ: number;
  shoulderX: number;
  elbowY: number;
  elbowZ: number;
  tipY: number;
  tipZ: number;
  lowerY: number;
  lowerZ: number;
  hdrPulse: number;
}

/**
 * Evaluates a non-linear bird/raptor wing-flap stroke cycle (0..1):
 * - [0.00 .. 0.36]: explosive power downstroke (`easeOutExpo` snap with strong lift & trailing tip lag)
 * - [0.36 .. 0.56]: weighted bottom follow-through & tip whip recovery
 * - [0.56 .. 1.00]: folded-elbow recovery upstroke cutting through the air cleanly
 */
function sampleFlapStroke(phase01: number): {
  stroke: number;
  elbowTuck: number;
  tipFlex: number;
  pitchTwist: number;
  sweepShift: number;
} {
  const u = ((phase01 % 1) + 1) % 1;
  if (u < 0.36) {
    // Explosive downstroke: rapid drive from raised (+1) down to trough (-1)
    const p = u / 0.36;
    const drive = easeOutExpo(p);
    const stroke = lerp(1.0, -1.08, drive);
    const tipFlex = Math.sin(p * Math.PI) * 0.62; // outer feathers flex upward against air pressure!
    const elbowTuck = lerp(0.32, -0.08, smoothstep(0, 0.55, p));
    const pitchTwist = lerp(-0.18, 0.24, drive);
    const sweepShift = lerp(-0.16, 0.22, drive);
    return { stroke, elbowTuck, tipFlex, pitchTwist, sweepShift };
  }
  if (u < 0.56) {
    // Bottom follow-through: slight rebound & secondary feather-tip whip
    const p = (u - 0.36) / 0.20;
    const s = smoothstep(0, 1, p);
    const stroke = lerp(-1.08, -0.78, s);
    const tipFlex = lerp(0.18, -0.28, s); // tips snap downward past the elbow!
    const elbowTuck = lerp(-0.08, 0.16, s);
    const pitchTwist = lerp(0.24, 0.04, s);
    const sweepShift = lerp(0.22, 0.14, s);
    return { stroke, elbowTuck, tipFlex, pitchTwist, sweepShift };
  }
  // Recovery upstroke: fold elbow inward to slice upward cleanly
  const p = (u - 0.56) / 0.44;
  const s = smoothstep(0, 1, p);
  const stroke = lerp(-0.78, 1.0, s);
  const tipFlex = -Math.sin(p * Math.PI) * 0.46; // tips trail downward while lifting
  const elbowTuck = 0.16 + Math.sin(p * Math.PI) * 0.34;
  const pitchTwist = lerp(0.04, -0.18, s);
  const sweepShift = lerp(0.14, -0.16, s);
  return { stroke, elbowTuck, tipFlex, pitchTwist, sweepShift };
}

class SculptedWingRig implements WingRig {
  readonly key: WingKey;
  readonly tier: number;
  readonly spec: WingSpec;
  readonly root: THREE.Group;
  readonly harness: THREE.Group;
  readonly wingL: THREE.Group;
  readonly wingR: THREE.Group;
  readonly shoulderL: THREE.Group;
  readonly shoulderR: THREE.Group;
  readonly elbowL: THREE.Group;
  readonly elbowR: THREE.Group;
  readonly tipL: THREE.Group;
  readonly tipR: THREE.Group;
  readonly lowerL: THREE.Group | null;
  readonly lowerR: THREE.Group | null;
  readonly halo: THREE.Group | null;

  private readonly res: RigResources;
  private flapCycle = 0;
  private initialized = false;
  private curL: FlapKinematics;
  private curR: FlapKinematics;
  private curBank = 0;
  private curDivePitch = 0;
  private disposed = false;

  constructor(spec: WingSpec, sk: WingRigSkeleton, res: RigResources) {
    this.key = spec.key as WingKey;
    this.tier = spec.tier;
    this.spec = spec;
    this.root = sk.root;
    this.harness = sk.harness;
    this.wingL = sk.wingL;
    this.wingR = sk.wingR;
    this.shoulderL = sk.shoulderL;
    this.shoulderR = sk.shoulderR;
    this.elbowL = sk.elbowL;
    this.elbowR = sk.elbowR;
    this.tipL = sk.tipL;
    this.tipR = sk.tipR;
    this.lowerL = sk.lowerL;
    this.lowerR = sk.lowerR;
    this.halo = sk.halo;
    this.res = res;

    const initPose = this.targetForSide(1, 'idle', 0, 0, 0, 0, 0);
    this.curL = { ...initPose };
    this.curR = { ...initPose };
    this.applyPoseToJoints(0, 0, 0);
  }

  private targetForSide(
    side: 1 | -1,
    mode: WingFlightMode,
    time: number,
    speed: number,
    vy: number,
    bank: number,
    flapIntensity: number,
  ): FlapKinematics {
    const breath = Math.sin(time * 1.9);
    const breathLag = Math.sin(time * 1.9 - 0.65);

    if (mode === 'idle') {
      // Folded idle back-poise with heroic V-mantle drape & subtle breathing sway
      const runWind = clamp(speed / 9, 0, 1);
      return {
        shoulderY: 0.96 + runWind * 0.20 + breath * 0.055,
        shoulderZ: -0.46 - runWind * 0.08 + breath * 0.045,
        shoulderX: 0.14 + runWind * 0.10,
        elbowY: 0.42 + runWind * 0.10 + breathLag * 0.035,
        elbowZ: -0.24 + breathLag * 0.04,
        tipY: 0.16 + breathLag * 0.04,
        tipZ: -0.14 + Math.sin(time * 1.9 - 1.15) * 0.045,
        lowerY: 0.88 + runWind * 0.16 + breathLag * 0.05,
        lowerZ: -0.32 + breathLag * 0.04,
        hdrPulse: 0.82 + 0.12 * Math.sin(time * 2.4),
      };
    }

    if (mode === 'flap') {
      // Explosive wing-flap downstroke + secondary feather-tip flex & phase-lagged lower wing
      const intensity = clamp(flapIntensity || (0.82 + clamp(vy / 12, -0.15, 0.25)), 0.5, 1.15);
      const st = sampleFlapStroke(this.flapCycle);
      const stLower = sampleFlapStroke(this.flapCycle - 0.11);
      const bankBias = side * bank * 0.16;
      return {
        shoulderY: 0.26 + st.sweepShift * intensity - bankBias * 0.35,
        shoulderZ: 0.12 + st.stroke * 0.66 * intensity + bankBias,
        shoulderX: -0.20 + st.pitchTwist * intensity,
        elbowY: 0.06 + st.elbowTuck * 0.58 * intensity,
        elbowZ: st.stroke * 0.22 * intensity - st.elbowTuck * 0.24,
        tipY: 0.04 + st.tipFlex * 0.22 * intensity,
        tipZ: st.tipFlex * 0.72 * intensity,
        lowerY: 0.34 + stLower.sweepShift * 0.85 * intensity,
        lowerZ: -0.04 + stLower.stroke * 0.52 * intensity + bankBias * 0.65,
        hdrPulse: 0.96 + 0.18 * Math.max(0, -st.stroke),
      };
    }

    if (mode === 'glide') {
      // Wide sweeping majestic glide-spread with responsive bank tilt & aerodynamic feather flutter
      const speedNorm = clamp(speed / 12, 0, 1.2);
      const flutter = Math.sin(time * (7.5 + speedNorm * 4.0) + side * 0.4) * (0.04 + speedNorm * 0.045);
      const tipFlutter = Math.sin(time * (9.0 + speedNorm * 5.0) - 0.7 + side * 0.4) * (0.065 + speedNorm * 0.055);
      const bankDiff = side * bank;
      return {
        shoulderY: 0.16 + speedNorm * 0.12 - bankDiff * 0.10,
        shoulderZ: 0.24 + bankDiff * 0.28 + flutter * 0.45,
        shoulderX: -0.24 - speedNorm * 0.08 + bankDiff * 0.14,
        elbowY: -0.04 + speedNorm * 0.06,
        elbowZ: 0.08 + bankDiff * 0.12 + flutter * 0.65,
        tipY: 0.02 + speedNorm * 0.08,
        tipZ: 0.12 + bankDiff * 0.16 + tipFlutter,
        lowerY: 0.28 + speedNorm * 0.14,
        lowerZ: 0.06 + bankDiff * 0.18 + flutter * 0.55,
        hdrPulse: 0.94 + 0.10 * Math.sin(time * 3.8),
      };
    }

    // mode === 'dive': Swept-back streamlined peregrine dive-slam tuck with high-speed tip buffet
    const buffet = Math.sin(time * 28 + side * 1.1) * 0.055;
    const tipBuffet = Math.sin(time * 34 - 0.5 + side * 1.1) * 0.09;
    return {
      shoulderY: 1.24 + buffet * 0.35,
      shoulderZ: -0.62 + buffet * 0.45,
      shoulderX: 0.42,
      elbowY: 0.56,
      elbowZ: -0.36 + buffet * 0.5,
      tipY: 0.28,
      tipZ: -0.24 + tipBuffet,
      lowerY: 1.18,
      lowerZ: -0.52 + buffet * 0.4,
      hdrPulse: 1.14 + 0.08 * Math.sin(time * 18),
    };
  }

  private applyPoseToJoints(bank: number, divePitch: number, time: number): void {
    // Whole-wing-rig bank roll & dive pitch accent
    this.root.rotation.set(divePitch, 0, -bank * 0.36);

    // Left wing (+X, side = +1)
    const L = this.curL;
    this.shoulderL.rotation.set(L.shoulderX, L.shoulderY, L.shoulderZ);
    this.elbowL.rotation.set(0, L.elbowY, L.elbowZ);
    this.tipL.rotation.set(0, L.tipY, L.tipZ);
    if (this.lowerL) this.lowerL.rotation.set(L.shoulderX * 0.7, L.lowerY, L.lowerZ);

    // Right wing (-X, side = -1: mirror Y and Z rotations!)
    const R = this.curR;
    this.shoulderR.rotation.set(R.shoulderX, -R.shoulderY, -R.shoulderZ);
    this.elbowR.rotation.set(0, -R.elbowY, -R.elbowZ);
    this.tipR.rotation.set(0, -R.tipY, -R.tipZ);
    if (this.lowerR) this.lowerR.rotation.set(R.shoulderX * 0.7, -R.lowerY, -R.lowerZ);

    // Tier 6 Solar Cairn floating halo steady celestial spin + subtle hover bob
    if (this.halo) {
      this.halo.rotation.z = time * 0.65;
      this.halo.position.y = 0.22 * this.spec.span + Math.sin(time * 2.2) * 0.022;
    }
  }

  update(dt: number, time: number, state: WingFlightState): void {
    if (this.disposed) return;
    const safeDt = clamp(Number.isFinite(dt) ? dt : 0, 0, 0.1);
    const mode = state.mode;
    const speed = state.speed ?? 0;
    const vy = state.vy ?? 0;
    const bank = clamp(state.bank ?? 0, -1, 1);
    const flapIntensity = state.flapIntensity ?? 0;

    // Advance rhythmic wingbeat cycle during active flapping (faster on steep climb / higher agility)
    if (mode === 'flap') {
      const freq = 2.65 + clamp(vy * 0.08, -0.35, 0.65);
      if (safeDt > 0) this.flapCycle = (this.flapCycle + safeDt * freq) % 1;
      else this.flapCycle = (time * freq) % 1;
    }

    const tL = this.targetForSide(1, mode, time, speed, vy, bank, flapIntensity);
    const tR = this.targetForSide(-1, mode, time, speed, vy, bank, flapIntensity);
    const targetBank = mode === 'glide' ? bank : (mode === 'flap' ? bank * 0.55 : 0);
    const targetDivePitch = mode === 'dive' ? -0.22 : (mode === 'glide' ? -0.06 : 0);

    const stiffness = mode === 'flap' ? 24 : mode === 'dive' ? 20 : 12;
    const k = !this.initialized || safeDt <= 0 ? 1 : 1 - Math.exp(-stiffness * safeDt);
    this.initialized = true;

    const blend = (cur: FlapKinematics, tgt: FlapKinematics): void => {
      cur.shoulderY = lerp(cur.shoulderY, tgt.shoulderY, k);
      cur.shoulderZ = lerp(cur.shoulderZ, tgt.shoulderZ, k);
      cur.shoulderX = lerp(cur.shoulderX, tgt.shoulderX, k);
      cur.elbowY = lerp(cur.elbowY, tgt.elbowY, k);
      cur.elbowZ = lerp(cur.elbowZ, tgt.elbowZ, k);
      cur.tipY = lerp(cur.tipY, tgt.tipY, k);
      cur.tipZ = lerp(cur.tipZ, tgt.tipZ, k);
      cur.lowerY = lerp(cur.lowerY, tgt.lowerY, k);
      cur.lowerZ = lerp(cur.lowerZ, tgt.lowerZ, k);
      cur.hdrPulse = lerp(cur.hdrPulse, tgt.hdrPulse, k);
    };
    blend(this.curL, tL);
    blend(this.curR, tR);
    this.curBank = lerp(this.curBank, targetBank, k);
    this.curDivePitch = lerp(this.curDivePitch, targetDivePitch, k);

    this.applyPoseToJoints(this.curBank, this.curDivePitch, time);

    // Modulate opaque materials smoothly by world sky/block light & hurt flash
    const sky = clamp(state.skyLight ?? 1, 0, 1);
    const blk = clamp(state.blockLight ?? 0, 0, 1);
    const flash = clamp(state.hurtFlash ?? 0, 0, 1);
    const lightLvl = clamp(0.28 + 0.72 * Math.max(sky, blk * 0.92), 0.25, 1.0);
    const rLit = lerp(lightLvl, 1.35, flash * 0.65);
    const gLit = lerp(lightLvl, 0.72, flash * 0.65);
    const bLit = lerp(lightLvl, 0.68, flash * 0.65);
    for (const m of this.res.litMats) {
      m.color.setRGB(rLit, gLit, bLit);
    }

    // Pulse clamped HDR veins/tips/eyespots cleanly (strictly <= 2.2 RGB, zero whiteout)
    const pulse = (this.curL.hdrPulse + this.curR.hdrPulse) * 0.5;
    for (const h of this.res.hdrMats) {
      setClampedRGB(
        h.mat.color,
        h.baseRGB[0] * pulse,
        h.baseRGB[1] * pulse,
        h.baseRGB[2] * pulse,
        MAX_HDR,
      );
    }
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    for (const g of this.res.geometries) g.dispose();
    for (const m of this.res.materials) m.dispose();
    this.res.geometries.length = 0;
    this.res.materials.length = 0;
    this.res.litMats.length = 0;
    this.res.hdrMats.length = 0;
    this.root.clear();
  }
}

/**
 * Creates a bespoke sculpted, multi-joint articulated 3D WingRig for any of the 6 wing tiers in `src/data/mobility.ts`.
 * Returns `null` for empty or unrecognized keys.
 */
export function createWingRig(key: string): WingRig | null {
  if (!isWingKey(key)) return null;
  const spec = wingOf(key) ?? WING_LIST.find((w) => w.key === key) ?? null;
  if (!spec) return null;

  const res = createRigResources();
  let sk: WingRigSkeleton;
  switch (key) {
    case 'leaf_glider':
      sk = buildLeafGlider(spec, res);
      break;
    case 'dune_wings':
      sk = buildDuneHarrierWings(spec, res);
      break;
    case 'sporeveil_wings':
      sk = buildSporeveilMothWings(spec, res);
      break;
    case 'stormplume_wings':
      sk = buildStormplumeWings(spec, res);
      break;
    case 'prismglass_wings':
      sk = buildPrismglassSeraphWings(spec, res);
      break;
    case 'solar_cairn_wings':
      sk = buildSolarCairnWings(spec, res);
      break;
  }
  return new SculptedWingRig(spec, sk, res);
}
