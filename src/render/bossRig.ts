// Shared High-Craft 3D Boss Sculpting, Multi-Joint Articulated Rig & Live Weapon Trail Toolkit.
// Enforces the `.agents/skills/sculpted-3d-models-and-rigs/SKILL.md` standard across all bespoke
// boss views: lofted non-boxy anatomy, true multi-joint limbs (pelvis/spine/chest/elbows/knees/ankles),
// spring-driven secondary physics (pauldrons, tassets, 3-segment capes), anticipation-snap-overshoot
// animation curves, and dark-core HDR world-space weapon slash ribbons.
import * as THREE from 'three';
import { clamp, lerp, smoothstep } from '../core/noise';

export type RGB = readonly [number, number, number];

export function angleDiff(a: number, b: number): number {
  return Math.atan2(Math.sin(b - a), Math.cos(b - a));
}

export function lerpAngle(a: number, b: number, k: number): number {
  return a + angleDiff(a, b) * k;
}

export function setClampedRGB(c: THREE.Color, r: number, g: number, b: number, maxVal = 2.2): void {
  c.setRGB(clamp(r, 0, maxVal), clamp(g, 0, maxVal), clamp(b, 0, maxVal));
}

// ============================================================================
// 1. Animation Curves (Anticipation -> Explosive Snap -> Overshoot -> Recovery)
// ============================================================================

export function easeOutExpo(t: number): number {
  const u = clamp(t, 0, 1);
  return u >= 1 ? 1 : 1 - Math.pow(2, -10 * u);
}

export function easeInExpo(t: number): number {
  const u = clamp(t, 0, 1);
  return u <= 0 ? 0 : Math.pow(2, 10 * (u - 1));
}

export function easeOutBack(t: number, overshoot = 1.70158): number {
  const u = clamp(t, 0, 1) - 1;
  return 1 + (overshoot + 1) * u * u * u + overshoot * u * u;
}

export function easeInBack(t: number, pullback = 1.70158): number {
  const u = clamp(t, 0, 1);
  return (pullback + 1) * u * u * u - pullback * u * u;
}

export function easeInOutCubic(t: number): number {
  const u = clamp(t, 0, 1);
  return u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
}

/**
 * 3-phase combat strike curve:
 * - [0 .. windupEnd]: coils backward into negative anticipation (-0.18..0) or 0..1 windup
 * - [windupEnd .. strikeEnd]: explosive whip with slight overshoot (0 -> 1.12)
 * - [strikeEnd .. 1]: weighted settle from overshoot (1.12 -> 1.0)
 */
export function strikeSnapCurve(t: number, windupEnd: number, strikeEnd: number, overshoot = 0.12): {
  windup: number;
  strike: number;
  isSwinging: boolean;
  impactPulse: number;
} {
  const u = clamp(t, 0, 1);
  if (u < windupEnd) {
    const w = windupEnd > 0 ? smoothstep(0, 1, u / windupEnd) : 1;
    return { windup: w, strike: 0, isSwinging: false, impactPulse: 0 };
  }
  if (u < strikeEnd) {
    const s = (u - windupEnd) / Math.max(0.001, strikeEnd - windupEnd);
    const snap = easeOutExpo(s) + Math.sin(s * Math.PI) * overshoot;
    const impactPulse = s > 0.72 ? smoothstep(0.72, 1, s) : 0;
    return { windup: 1, strike: snap, isSwinging: true, impactPulse };
  }
  const r = (u - strikeEnd) / Math.max(0.001, 1 - strikeEnd);
  const settle = lerp(1 + overshoot * 0.45, 1, smoothstep(0, 0.45, r));
  const impactPulse = Math.max(0, 1 - r * 3.5);
  return { windup: 1, strike: settle, isSwinging: r < 0.14, impactPulse };
}

// ============================================================================
// 2. High-Craft Procedural Sculpting Geometry Builders (Zero Raw Box-Men)
// ============================================================================

/**
 * Bakes directional key light + hemisphere fill + vertical ambient occlusion + grazing rim highlight
 * directly into vertex colors so sculpted armor reads with crisp 3D volume under unlit custom shaders.
 */
export function bakeSculptedGeo(
  geo: THREE.BufferGeometry,
  base: RGB,
  rim: RGB,
  opts: {
    keyDir?: readonly [number, number, number];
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

  let minY = Infinity;
  let maxY = -Infinity;
  for (let i = 0; i < count; i++) {
    const y = pos.getY(i);
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }
  const invSpan = maxY > minY + 1e-4 ? 1 / (maxY - minY) : 0;

  const [lx, ly, lz] = opts.keyDir ?? [0.36, 0.78, 0.51];
  const aoStrength = opts.aoStrength ?? 0.24;
  const rimPower = opts.rimPower ?? 1.85;
  const rimStrength = opts.rimStrength ?? 0.44;
  const metallicSpec = opts.metallicSpec ?? 0.18;

  // Half-vector between key light and camera-ish forward (+Z/+Y) for faux specular bevel catch
  const hx = lx * 0.65;
  const hy = (ly + 0.35) * 0.65;
  const hz = (lz + 0.85) * 0.65;
  const hLen = Math.hypot(hx, hy, hz) || 1;
  const hnx = hx / hLen;
  const hny = hy / hLen;
  const hnz = hz / hLen;

  const col = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const nx = nrm.getX(i);
    const ny = nrm.getY(i);
    const nz = nrm.getZ(i);
    const yNorm = invSpan > 0 ? clamp((pos.getY(i) - minY) * invSpan, 0, 1) : 0.5;

    const ndl = clamp(nx * lx + ny * ly + nz * lz, -1, 1);
    const diffuse = 0.42 + 0.66 * smoothstep(-0.6, 0.88, ndl);
    const ao = 1 - aoStrength * (1 - yNorm) * (1 - Math.max(0, ny) * 0.6);
    const spec = Math.pow(clamp(nx * hnx + ny * hny + nz * hnz, 0, 1), 10) * metallicSpec;
    const rimAmt = (Math.pow(clamp(1 - Math.abs(nz), 0, 1), rimPower) * rimStrength) + Math.max(0, ny) * 0.10;

    const lit = diffuse * ao;
    col[i * 3] = clamp(base[0] * lit + rim[0] * rimAmt + spec * (0.45 + base[0]), 0, 1.35);
    col[i * 3 + 1] = clamp(base[1] * lit + rim[1] * rimAmt + spec * (0.45 + base[1]), 0, 1.35);
    col[i * 3 + 2] = clamp(base[2] * lit + rim[2] * rimAmt + spec * (0.45 + base[2]), 0, 1.35);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return geo;
}

export interface LoftRing {
  y: number;
  rx: number;
  rz: number;
  /** Optional forward/back Z center shift for anatomical posture (e.g. chest thrust, calf swell). */
  zOff?: number;
  /** Optional X center shift for asymmetric armor plates. */
  xOff?: number;
  /** Forward armored crest ridge protrusion along +Z (0 = none). */
  frontCrest?: number;
  /** Back spine ridge protrusion along -Z (0 = none). */
  backCrest?: number;
  /** Side bevel flare along +-X (0 = elliptical, >0 = sharp armored facet). */
  sideFlare?: number;
}

/**
 * Lofts a multi-ring faceted organic/armored volume with sharp anatomical silhouettes,
 * front/back armored ridges, closed caps, and baked directional + rim + AO vertex shading.
 */
export function buildLoftedArmorGeo(
  rings: readonly LoftRing[],
  sides: number,
  base: RGB,
  rim: RGB,
  opts: {
    capTop?: boolean;
    capBottom?: boolean;
    aoStrength?: number;
    metallicSpec?: number;
  } = {},
): THREE.BufferGeometry {
  const nRings = rings.length;
  const capTop = opts.capTop ?? true;
  const capBottom = opts.capBottom ?? true;

  const positions: number[] = [];
  const indices: number[] = [];

  for (let r = 0; r < nRings; r++) {
    const ring = rings[r];
    const xOff = ring.xOff ?? 0;
    const zOff = ring.zOff ?? 0;
    const fCrest = ring.frontCrest ?? 0;
    const bCrest = ring.backCrest ?? 0;
    const sFlare = ring.sideFlare ?? 0;

    for (let s = 0; s < sides; s++) {
      // Angle 0 points along +Z so front/back crests align cleanly on vertices
      const a = (s / sides) * Math.PI * 2;
      const sa = Math.sin(a);
      const ca = Math.cos(a);
      let x = xOff + sa * ring.rx * (1 + sFlare * Math.pow(Math.abs(sa), 3));
      let z = zOff + ca * ring.rz;
      if (ca > 0.35 && fCrest !== 0) {
        z += fCrest * Math.pow((ca - 0.35) / 0.65, 2.2);
      } else if (ca < -0.35 && bCrest !== 0) {
        z -= bCrest * Math.pow((-ca - 0.35) / 0.65, 2.2);
      }
      positions.push(x, ring.y, z);
    }
  }

  for (let r = 0; r < nRings - 1; r++) {
    const rowA = r * sides;
    const rowB = (r + 1) * sides;
    for (let s = 0; s < sides; s++) {
      const sNext = (s + 1) % sides;
      // Winding outward for counter-clockwise around +Y when going from ring r to r+1
      indices.push(rowA + s, rowA + sNext, rowB + s);
      indices.push(rowA + sNext, rowB + sNext, rowB + s);
    }
  }

  if (capBottom && nRings > 0) {
    const first = rings[0];
    const cIdx = positions.length / 3;
    positions.push(first.xOff ?? 0, first.y, first.zOff ?? 0);
    for (let s = 0; s < sides; s++) {
      const sNext = (s + 1) % sides;
      indices.push(cIdx, sNext, s);
    }
  }

  if (capTop && nRings > 0) {
    const last = rings[nRings - 1];
    const lastRow = (nRings - 1) * sides;
    const cIdx = positions.length / 3;
    positions.push(last.xOff ?? 0, last.y, last.zOff ?? 0);
    for (let s = 0; s < sides; s++) {
      const sNext = (s + 1) % sides;
      indices.push(cIdx, lastRow + s, lastRow + sNext);
    }
  }

  // Convert to non-indexed so sharp armored bevel facets keep crisp per-face normals!
  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  indexed.setIndex(indices);
  const geo = indexed.toNonIndexed();
  indexed.dispose();
  geo.computeVertexNormals();
  return bakeSculptedGeo(geo, base, rim, {
    aoStrength: opts.aoStrength ?? 0.25,
    metallicSpec: opts.metallicSpec ?? 0.22,
  });
}

/**
 * Curved tapered horn / swept crest / jagged shoulder spike extending from origin along a curved spine.
 */
export function buildCurvedHornGeo(
  length: number,
  baseR: number,
  curveX: number,
  curveY: number,
  curveZ: number,
  segs: number,
  sides: number,
  base: RGB,
  rim: RGB,
): THREE.BufferGeometry {
  const positions: number[] = [];
  const indices: number[] = [];

  const pt = (u: number): [number, number, number] => {
    const u2 = u * u;
    return [
      curveX * Math.pow(u, 1.35),
      u * length + curveY * u2,
      curveZ * Math.sin(u * Math.PI * 0.72) + curveZ * 0.35 * u2,
    ];
  };

  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const [cx, cy, cz] = pt(u);
    const [nx, ny, nz] = pt(Math.min(1, u + 0.03));
    const tx = nx - cx;
    const ty = ny - cy;
    const tz = nz - cz;
    const tLen = Math.hypot(tx, ty, tz) || 1;
    const ux = tx / tLen;
    const uy = ty / tLen;
    const uz = tz / tLen;

    // Construct stable orthonormal frame around tangent
    const refX = Math.abs(ux) < 0.85 ? 1 : 0;
    const refY = Math.abs(ux) < 0.85 ? 0 : 1;
    let bx = uy * 0 - uz * refY;
    let by = uz * refX - ux * 0;
    let bz = ux * refY - uy * refX;
    const bLen = Math.hypot(bx, by, bz) || 1;
    bx /= bLen; by /= bLen; bz /= bLen;
    const rx = by * uz - bz * uy;
    const ry = bz * ux - bx * uz;
    const rz = bx * uy - by * ux;

    const rad = Math.max(0.005, baseR * Math.pow(1 - u, 1.25));
    for (let s = 0; s < sides; s++) {
      const a = (s / sides) * Math.PI * 2;
      const ca = Math.cos(a) * rad;
      const sa = Math.sin(a) * rad * 0.82;
      positions.push(
        cx + bx * ca + rx * sa,
        cy + by * ca + ry * sa,
        cz + bz * ca + rz * sa,
      );
    }
  }

  for (let i = 0; i < segs; i++) {
    const rowA = i * sides;
    const rowB = (i + 1) * sides;
    for (let s = 0; s < sides; s++) {
      const sn = (s + 1) % sides;
      indices.push(rowA + s, rowB + s, rowA + sn);
      indices.push(rowA + sn, rowB + s, rowB + sn);
    }
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  indexed.setIndex(indices);
  const geo = indexed.toNonIndexed();
  indexed.dispose();
  geo.computeVertexNormals();
  return bakeSculptedGeo(geo, base, rim, { aoStrength: 0.22, metallicSpec: 0.30 });
}

/**
 * Sculpted curved shell plate for layered pauldrons, armored faulds, chest cowls, or flared wing-guards.
 * Curves over the shoulder/hip in an authentic domed arch rather than a flat rectangle.
 */
export function buildCurvedPlateGeo(
  width: number,
  height: number,
  depthCurve: number,
  thickness: number,
  base: RGB,
  rim: RGB,
  opts: { taperBot?: number; flareOut?: number; notchBot?: number } = {},
): THREE.BufferGeometry {
  const segX = 6;
  const segY = 5;
  const taperBot = opts.taperBot ?? 0.72;
  const flareOut = opts.flareOut ?? 0.14;
  const notchBot = opts.notchBot ?? 0.08;

  const positions: number[] = [];
  const indices: number[] = [];

  const gridCount = (segX + 1) * (segY + 1);
  // Build outer face (layer 0) and inner recessed face (layer 1)
  for (let layer = 0; layer < 2; layer++) {
    const tOff = layer === 0 ? thickness * 0.5 : -thickness * 0.5;
    for (let iy = 0; iy <= segY; iy++) {
      const v = iy / segY;
      const w = width * lerp(1.0, taperBot, v);
      for (let ix = 0; ix <= segX; ix++) {
        const u = ix / segX;
        const sx = (u - 0.5) * 2; // -1..1
        const arch = Math.cos(sx * Math.PI * 0.5) * depthCurve;
        const ridge = (1 - Math.abs(sx)) * depthCurve * 0.22;
        const notch = v > 0.65 ? (1 - Math.abs(sx)) * notchBot * ((v - 0.65) / 0.35) : 0;
        const x = sx * w * 0.5 * (1 + v * flareOut);
        const y = -v * height - notch;
        const z = arch + ridge + v * flareOut * 0.55 + tOff;
        positions.push(x, y, z);
      }
    }
  }

  for (let iy = 0; iy < segY; iy++) {
    for (let ix = 0; ix < segX; ix++) {
      const a = iy * (segX + 1) + ix;
      const b = a + 1;
      const c = a + segX + 1;
      const d = c + 1;
      // Outer shell
      indices.push(a, c, b, b, c, d);
      // Inner shell (reversed)
      const ia = a + gridCount;
      const ib = b + gridCount;
      const ic = c + gridCount;
      const id = d + gridCount;
      indices.push(ia, ib, ic, ib, id, ic);
    }
  }

  // Stitch perimeter edges so the armor plate has real solid thickness
  for (let ix = 0; ix < segX; ix++) {
    // Top rim
    const a = ix, b = ix + 1, ia = a + gridCount, ib = b + gridCount;
    indices.push(a, b, ia, b, ib, ia);
    // Bottom rim
    const ba = segY * (segX + 1) + ix, bb = ba + 1, iba = ba + gridCount, ibb = bb + gridCount;
    indices.push(ba, iba, bb, bb, iba, ibb);
  }
  for (let iy = 0; iy < segY; iy++) {
    // Left rim
    const a = iy * (segX + 1), c = a + segX + 1, ia = a + gridCount, ic = c + gridCount;
    indices.push(a, ia, c, c, ia, ic);
    // Right rim
    const ra = iy * (segX + 1) + segX, rc = ra + segX + 1, ira = ra + gridCount, irc = rc + gridCount;
    indices.push(ra, rc, ira, rc, irc, ira);
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  indexed.setIndex(indices);
  const geo = indexed.toNonIndexed();
  indexed.dispose();
  geo.computeVertexNormals();
  return bakeSculptedGeo(geo, base, rim, { aoStrength: 0.24, metallicSpec: 0.28 });
}

/**
 * Multi-subdivision flowing cloth segment hanging from y = 0 to y = -height, with fluted pleats,
 * jagged/tattered hem, and luminous rim trim for 3-segment velocity-whipped boss capes & sashes.
 */
export function buildClothSegmentGeo(
  topW: number,
  botW: number,
  height: number,
  clothBase: RGB,
  trimCol: RGB,
  opts: { tattered?: boolean; pleatDepth?: number; hemGlow?: boolean } = {},
): THREE.BufferGeometry {
  const segX = 10;
  const segY = 5;
  const tattered = opts.tattered ?? false;
  const pleatDepth = opts.pleatDepth ?? 0.065;
  const hemGlow = opts.hemGlow ?? true;

  const pos = new Float32Array((segX + 1) * (segY + 1) * 3);
  const col = new Float32Array((segX + 1) * (segY + 1) * 3);
  const idx: number[] = [];

  for (let iy = 0; iy <= segY; iy++) {
    const v = iy / segY;
    const w = lerp(topW, botW, v);
    for (let ix = 0; ix <= segX; ix++) {
      const u = ix / segX;
      const sx = (u - 0.5) * 2;
      const tatter = tattered && v > 0.55
        ? Math.abs(Math.sin(u * Math.PI * 5.0 + 0.4)) * 0.30 * ((v - 0.55) / 0.45)
        : 0;
      const pleat = Math.sin(u * Math.PI * 6.0) * pleatDepth * (0.35 + 0.65 * v);
      const x = sx * w * 0.5;
      const y = -v * height + tatter;
      const z = -Math.cos(sx * Math.PI * 0.5) * 0.11 - v * 0.10 + pleat;

      const i = iy * (segX + 1) + ix;
      pos[i * 3] = x;
      pos[i * 3 + 1] = y;
      pos[i * 3 + 2] = z;

      const foldShade = 0.78 + 0.28 * Math.sin(u * Math.PI * 6.0);
      const edgeTrim = Math.pow(Math.abs(sx), 3.0) * 0.72 + (hemGlow ? Math.pow(v, 2.4) * 0.78 : 0);
      col[i * 3] = clothBase[0] * foldShade + trimCol[0] * edgeTrim;
      col[i * 3 + 1] = clothBase[1] * foldShade + trimCol[1] * edgeTrim;
      col[i * 3 + 2] = clothBase[2] * foldShade + trimCol[2] * edgeTrim;
    }
  }

  for (let iy = 0; iy < segY; iy++) {
    for (let ix = 0; ix < segX; ix++) {
      const a = iy * (segX + 1) + ix;
      const b = a + 1;
      const c = a + segX + 1;
      const d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.setIndex(idx);
  return geo;
}

// ============================================================================
// 3. True Multi-Joint Articulated Boss Skeleton & Spring Pose Solver
// ============================================================================

export interface BossProportions {
  pelvisY: number;
  hipX: number;
  thighLen: number;
  shinLen: number;
  spineLen: number;
  chestLen: number;
  shoulderX: number;
  shoulderY: number;
  upperArmLen: number;
  forearmLen: number;
  neckY: number;
  capeY: number;
  capeZ: number;
  capeSegLen: number;
}

export interface BossSkeleton {
  rig: THREE.Group;
  pelvis: THREE.Group;
  spine: THREE.Group;
  chest: THREE.Group;
  neck: THREE.Group;
  head: THREE.Group;
  backMount: THREE.Group;

  pauldronL: THREE.Group;
  pauldronR: THREE.Group;

  shoulderL: THREE.Group;
  elbowL: THREE.Group;
  wristL: THREE.Group;
  offhandMount: THREE.Group;

  shoulderR: THREE.Group;
  elbowR: THREE.Group;
  wristR: THREE.Group;
  weaponMount: THREE.Group;

  hipL: THREE.Group;
  kneeL: THREE.Group;
  ankleL: THREE.Group;

  hipR: THREE.Group;
  kneeR: THREE.Group;
  ankleR: THREE.Group;

  tassetL: THREE.Group;
  tassetR: THREE.Group;
  tassetFront: THREE.Group;

  cape1: THREE.Group;
  cape2: THREE.Group;
  cape3: THREE.Group;

  props: BossProportions;
  /** Secondary spring state for cape whip & overshoot */
  _prevYaw: number;
  _yawVel: number;
  _capeWhipX: number;
  _capeWhipZ: number;
}

export function createBossSkeleton(props: BossProportions): BossSkeleton {
  const rig = new THREE.Group();
  const pelvis = new THREE.Group();
  pelvis.position.set(0, props.pelvisY, 0);
  rig.add(pelvis);

  const spine = new THREE.Group();
  spine.position.set(0, 0.08, 0);
  pelvis.add(spine);

  const chest = new THREE.Group();
  chest.position.set(0, props.spineLen, 0);
  spine.add(chest);

  const neck = new THREE.Group();
  neck.position.set(0, props.neckY, 0);
  chest.add(neck);

  const head = new THREE.Group();
  head.position.set(0, 0.14, 0.02);
  neck.add(head);

  const backMount = new THREE.Group();
  backMount.position.set(0, props.chestLen * 0.56, -0.44);
  chest.add(backMount);

  const pauldronL = new THREE.Group();
  pauldronL.position.set(props.shoulderX * 0.94, props.shoulderY + 0.06, 0);
  chest.add(pauldronL);

  const pauldronR = new THREE.Group();
  pauldronR.position.set(-props.shoulderX * 0.94, props.shoulderY + 0.06, 0);
  chest.add(pauldronR);

  // Left arm chain (+X side)
  const shoulderL = new THREE.Group();
  shoulderL.position.set(props.shoulderX, props.shoulderY, 0);
  chest.add(shoulderL);

  const elbowL = new THREE.Group();
  elbowL.position.set(0, -props.upperArmLen, 0);
  shoulderL.add(elbowL);

  const wristL = new THREE.Group();
  wristL.position.set(0, -props.forearmLen, 0);
  elbowL.add(wristL);

  const offhandMount = new THREE.Group();
  wristL.add(offhandMount);

  // Right arm chain (-X side, weapon hand facing +Z)
  const shoulderR = new THREE.Group();
  shoulderR.position.set(-props.shoulderX, props.shoulderY, 0);
  chest.add(shoulderR);

  const elbowR = new THREE.Group();
  elbowR.position.set(0, -props.upperArmLen, 0);
  shoulderR.add(elbowR);

  const wristR = new THREE.Group();
  wristR.position.set(0, -props.forearmLen, 0);
  elbowR.add(wristR);

  const weaponMount = new THREE.Group();
  wristR.add(weaponMount);

  // Legs (hip -> knee -> ankle)
  const hipL = new THREE.Group();
  hipL.position.set(props.hipX, 0, 0);
  pelvis.add(hipL);

  const kneeL = new THREE.Group();
  kneeL.position.set(0, -props.thighLen, 0);
  hipL.add(kneeL);

  const ankleL = new THREE.Group();
  ankleL.position.set(0, -props.shinLen, 0);
  kneeL.add(ankleL);

  const hipR = new THREE.Group();
  hipR.position.set(-props.hipX, 0, 0);
  pelvis.add(hipR);

  const kneeR = new THREE.Group();
  kneeR.position.set(0, -props.thighLen, 0);
  hipR.add(kneeR);

  const ankleR = new THREE.Group();
  ankleR.position.set(0, -props.shinLen, 0);
  kneeR.add(ankleR);

  // Articulated hip tassets
  const tassetL = new THREE.Group();
  tassetL.position.set(props.hipX + 0.16, 0.04, 0.02);
  pelvis.add(tassetL);

  const tassetR = new THREE.Group();
  tassetR.position.set(-(props.hipX + 0.16), 0.04, 0.02);
  pelvis.add(tassetR);

  const tassetFront = new THREE.Group();
  tassetFront.position.set(0, 0.02, 0.26);
  pelvis.add(tassetFront);

  // 3-segment articulated cape
  const cape1 = new THREE.Group();
  cape1.position.set(0, props.capeY, props.capeZ);
  chest.add(cape1);

  const cape2 = new THREE.Group();
  cape2.position.set(0, -props.capeSegLen, -0.05);
  cape1.add(cape2);

  const cape3 = new THREE.Group();
  cape3.position.set(0, -props.capeSegLen * 0.96, -0.04);
  cape2.add(cape3);

  return {
    rig, pelvis, spine, chest, neck, head, backMount,
    pauldronL, pauldronR,
    shoulderL, elbowL, wristL, offhandMount,
    shoulderR, elbowR, wristR, weaponMount,
    hipL, kneeL, ankleL,
    hipR, kneeR, ankleR,
    tassetL, tassetR, tassetFront,
    cape1, cape2, cape3,
    props,
    _prevYaw: 0,
    _yawVel: 0,
    _capeWhipX: 0,
    _capeWhipZ: 0,
  };
}

export interface BossPoseTarget {
  rigY: number;
  rigRx: number;
  rigRy: number;
  rigRz: number;
  /** Optional direct spin angle override (skips angleDiff wrap during continuous spin). */
  directRigRy?: boolean;

  pelvisDrop: number;
  pelvisRx: number;
  pelvisRy: number;
  pelvisRz: number;

  spineRx: number;
  spineRy: number;
  spineRz: number;

  chestRx: number;
  chestRy: number;
  chestRz: number;

  headRx: number;
  headRy: number;
  headRz: number;

  shLRx: number; shLRy: number; shLRz: number;
  elLRx: number; elLRz: number;
  wrLRx: number; wrLRy: number; wrLRz: number;

  shRRx: number; shRRy: number; shRRz: number;
  elRRx: number; elRRz: number;
  wrRRx: number; wrRRy: number; wrRRz: number;

  weaponRx: number; weaponRy: number; weaponRz: number;

  hipLRx: number; hipLRy: number; hipLRz: number;
  kneeLRx: number;
  ankleLRx: number;

  hipRRx: number; hipRRy: number; hipRRz: number;
  kneeRRx: number;
  ankleRRx: number;

  capeLift: number;
  capeWaveAmp: number;
}

export function createNeutralPose(): BossPoseTarget {
  return {
    rigY: 0, rigRx: 0, rigRy: 0, rigRz: 0,
    pelvisDrop: 0, pelvisRx: 0, pelvisRy: 0, pelvisRz: 0,
    spineRx: 0, spineRy: 0, spineRz: 0,
    chestRx: 0, chestRy: 0, chestRz: 0,
    headRx: 0, headRy: 0, headRz: 0,
    shLRx: 0, shLRy: 0, shLRz: 0, elLRx: 0, elLRz: 0, wrLRx: 0, wrLRy: 0, wrLRz: 0,
    shRRx: 0, shRRy: 0, shRRz: 0, elRRx: 0, elRRz: 0, wrRRx: 0, wrRRy: 0, wrRRz: 0,
    weaponRx: 0, weaponRy: 0, weaponRz: 0,
    hipLRx: 0, hipLRy: 0, hipLRz: 0, kneeLRx: 0, ankleLRx: 0,
    hipRRx: 0, hipRRy: 0, hipRRz: 0, kneeRRx: 0, ankleRRx: 0,
    capeLift: 0.22, capeWaveAmp: 0.08,
  };
}

/**
 * Applies a full multi-joint pose with responsive joint smoothing and automatic secondary physics
 * (pauldron lift from raised arms, tasset splay from hip swing, 3-segment velocity-lagged cape whip).
 */
export function applyBossPose(
  skel: BossSkeleton,
  p: BossPoseTarget,
  dt: number,
  time: number,
  worldYaw: number,
  moveSpeed: number,
  stiffness = 18,
): void {
  const k = dt > 0 ? 1 - Math.exp(-stiffness * dt) : 1;
  const kFast = dt > 0 ? 1 - Math.exp(-(stiffness * 1.35) * dt) : 1;

  // Compute angular velocity for cape/cloth lateral whip
  if (dt > 1e-4) {
    const dyaw = angleDiff(skel._prevYaw, worldYaw);
    skel._yawVel = lerp(skel._yawVel, clamp(dyaw / dt, -14, 14), 1 - Math.exp(-10 * dt));
    skel._prevYaw = worldYaw;
  }

  skel.rig.position.y = lerp(skel.rig.position.y, p.rigY, k);
  skel.rig.rotation.x = lerp(skel.rig.rotation.x, p.rigRx, k);
  skel.rig.rotation.y = p.directRigRy ? p.rigRy : lerpAngle(skel.rig.rotation.y, p.rigRy, k);
  skel.rig.rotation.z = lerp(skel.rig.rotation.z, p.rigRz, k);

  skel.pelvis.position.y = lerp(skel.pelvis.position.y, skel.props.pelvisY + p.pelvisDrop, k);
  skel.pelvis.rotation.x = lerp(skel.pelvis.rotation.x, p.pelvisRx, k);
  skel.pelvis.rotation.y = lerp(skel.pelvis.rotation.y, p.pelvisRy, k);
  skel.pelvis.rotation.z = lerp(skel.pelvis.rotation.z, p.pelvisRz, k);

  skel.spine.rotation.x = lerp(skel.spine.rotation.x, p.spineRx, k);
  skel.spine.rotation.y = lerp(skel.spine.rotation.y, p.spineRy, k);
  skel.spine.rotation.z = lerp(skel.spine.rotation.z, p.spineRz, k);

  skel.chest.rotation.x = lerp(skel.chest.rotation.x, p.chestRx, k);
  skel.chest.rotation.y = lerp(skel.chest.rotation.y, p.chestRy, k);
  skel.chest.rotation.z = lerp(skel.chest.rotation.z, p.chestRz, k);

  skel.head.rotation.x = lerp(skel.head.rotation.x, p.headRx, k);
  skel.head.rotation.y = lerp(skel.head.rotation.y, p.headRy, k);
  skel.head.rotation.z = lerp(skel.head.rotation.z, p.headRz, k);

  skel.shoulderL.rotation.x = lerp(skel.shoulderL.rotation.x, p.shLRx, kFast);
  skel.shoulderL.rotation.y = lerp(skel.shoulderL.rotation.y, p.shLRy, kFast);
  skel.shoulderL.rotation.z = lerp(skel.shoulderL.rotation.z, p.shLRz, kFast);
  skel.elbowL.rotation.x = lerp(skel.elbowL.rotation.x, p.elLRx, kFast);
  skel.elbowL.rotation.z = lerp(skel.elbowL.rotation.z, p.elLRz, kFast);
  skel.wristL.rotation.x = lerp(skel.wristL.rotation.x, p.wrLRx, kFast);
  skel.wristL.rotation.y = lerp(skel.wristL.rotation.y, p.wrLRy, kFast);
  skel.wristL.rotation.z = lerp(skel.wristL.rotation.z, p.wrLRz, kFast);

  skel.shoulderR.rotation.x = lerp(skel.shoulderR.rotation.x, p.shRRx, kFast);
  skel.shoulderR.rotation.y = lerp(skel.shoulderR.rotation.y, p.shRRy, kFast);
  skel.shoulderR.rotation.z = lerp(skel.shoulderR.rotation.z, p.shRRz, kFast);
  skel.elbowR.rotation.x = lerp(skel.elbowR.rotation.x, p.elRRx, kFast);
  skel.elbowR.rotation.z = lerp(skel.elbowR.rotation.z, p.elRRz, kFast);
  skel.wristR.rotation.x = lerp(skel.wristR.rotation.x, p.wrRRx, kFast);
  skel.wristR.rotation.y = lerp(skel.wristR.rotation.y, p.wrRRy, kFast);
  skel.wristR.rotation.z = lerp(skel.wristR.rotation.z, p.wrRRz, kFast);

  skel.weaponMount.rotation.x = lerp(skel.weaponMount.rotation.x, p.weaponRx, kFast);
  skel.weaponMount.rotation.y = lerp(skel.weaponMount.rotation.y, p.weaponRy, kFast);
  skel.weaponMount.rotation.z = lerp(skel.weaponMount.rotation.z, p.weaponRz, kFast);

  skel.hipL.rotation.x = lerp(skel.hipL.rotation.x, p.hipLRx, k);
  skel.hipL.rotation.y = lerp(skel.hipL.rotation.y, p.hipLRy, k);
  skel.hipL.rotation.z = lerp(skel.hipL.rotation.z, p.hipLRz, k);
  skel.kneeL.rotation.x = lerp(skel.kneeL.rotation.x, Math.max(0, p.kneeLRx), k);
  skel.ankleL.rotation.x = lerp(skel.ankleL.rotation.x, p.ankleLRx, k);

  skel.hipR.rotation.x = lerp(skel.hipR.rotation.x, p.hipRRx, k);
  skel.hipR.rotation.y = lerp(skel.hipR.rotation.y, p.hipRRy, k);
  skel.hipR.rotation.z = lerp(skel.hipR.rotation.z, p.hipRRz, k);
  skel.kneeR.rotation.x = lerp(skel.kneeR.rotation.x, Math.max(0, p.kneeRRx), k);
  skel.ankleR.rotation.x = lerp(skel.ankleR.rotation.x, p.ankleRRx, k);

  // Secondary physics: Pauldrons hinge upward smoothly when arms raise overhead
  const liftL = clamp(-skel.shoulderL.rotation.x * 0.24 + Math.max(0, skel.shoulderL.rotation.z) * 0.35, -0.1, 0.58);
  const liftR = clamp(-skel.shoulderR.rotation.x * 0.24 + Math.max(0, -skel.shoulderR.rotation.z) * 0.35, -0.1, 0.58);
  skel.pauldronL.rotation.z = lerp(skel.pauldronL.rotation.z, 0.14 + liftL, k);
  skel.pauldronR.rotation.z = lerp(skel.pauldronR.rotation.z, -0.14 - liftR, k);

  // Secondary physics: Hip tassets flare cleanly out of the way of forward/side thigh movement
  const tL = clamp(-skel.hipL.rotation.x * 0.55 + Math.abs(skel.hipL.rotation.z) * 0.65, -0.18, 0.62);
  const tR = clamp(-skel.hipR.rotation.x * 0.55 + Math.abs(skel.hipR.rotation.z) * 0.65, -0.18, 0.62);
  skel.tassetL.rotation.z = lerp(skel.tassetL.rotation.z, 0.18 + tL * 0.52, k);
  skel.tassetL.rotation.x = lerp(skel.tassetL.rotation.x, skel.hipL.rotation.x * 0.42, k);
  skel.tassetR.rotation.z = lerp(skel.tassetR.rotation.z, -0.18 - tR * 0.52, k);
  skel.tassetR.rotation.x = lerp(skel.tassetR.rotation.x, skel.hipR.rotation.x * 0.42, k);
  const frontLift = Math.max(0, -Math.min(skel.hipL.rotation.x, skel.hipR.rotation.x)) * 0.58;
  skel.tassetFront.rotation.x = lerp(skel.tassetFront.rotation.x, -0.12 - frontLift, k);

  // Secondary physics: 3-segment velocity-lagged cape with traveling sine wave
  const spdK = clamp(moveSpeed / 8, 0, 1.35);
  const targetWhipX = clamp(p.capeLift + spdK * 0.52 + Math.abs(skel._yawVel) * 0.08, 0.08, 1.38);
  const targetWhipZ = clamp(-skel._yawVel * 0.11 - (p.chestRy + p.pelvisRy) * 0.16, -0.62, 0.62);
  const kCape = dt > 0 ? 1 - Math.exp(-8.5 * dt) : 1;
  skel._capeWhipX = lerp(skel._capeWhipX, targetWhipX, kCape);
  skel._capeWhipZ = lerp(skel._capeWhipZ, targetWhipZ, kCape);

  const w1 = Math.sin(time * 4.2) * p.capeWaveAmp;
  const w2 = Math.sin(time * 4.8 - 1.15) * p.capeWaveAmp * 1.45;
  const w3 = Math.sin(time * 5.4 - 2.3) * p.capeWaveAmp * 1.95;

  skel.cape1.rotation.x = skel._capeWhipX * 0.62 + w1;
  skel.cape1.rotation.z = skel._capeWhipZ * 0.45;
  skel.cape2.rotation.x = skel._capeWhipX * 0.36 + w2;
  skel.cape2.rotation.z = skel._capeWhipZ * 0.58;
  skel.cape3.rotation.x = skel._capeWhipX * 0.24 + w3;
  skel.cape3.rotation.z = skel._capeWhipZ * 0.72;
}

// ============================================================================
// 4. Real-Time World-Space Weapon Slash Trail Ribbon (Dark-Core + HDR Rim GLSL)
// ============================================================================

const TRAIL_VERT = /* glsl */ `
attribute float aAge;
attribute float aEdge;
varying float vAge;
varying float vEdge;
void main() {
  vAge = aAge;
  vEdge = aEdge;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const TRAIL_FRAG = /* glsl */ `
uniform vec3 uCoreColor;
uniform vec3 uRimColor;
uniform float uOpacity;
uniform float uTime;
varying float vAge;
varying float vEdge;

float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

void main() {
  float life = clamp(1.0 - vAge, 0.0, 1.0);
  if (life <= 0.01) discard;

  // Razor-sharp outer cutting edge (vEdge near 1.0), smoky dark-ink inner sweep
  float edgeBand = smoothstep(0.62, 0.96, vEdge);
  float innerFade = smoothstep(0.0, 0.22, vEdge);
  float erosion = smoothstep(0.0, 0.55, life - hash21(vec2(floor(vAge * 26.0 - uTime * 14.0), floor(vEdge * 14.0))) * 0.32 * vAge);

  float alpha = life * life * innerFade * erosion * uOpacity;
  if (alpha <= 0.015) discard;

  // Dark ink/obsidian inner ribbon framed by high-contrast HDR neon cutting rim
  vec3 col = mix(uCoreColor, uRimColor, pow(edgeBand, 1.35));
  col += uRimColor * (0.35 * smoothstep(0.88, 1.0, vEdge) * life);
  gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.95));
}
`;

export class WeaponTrailRibbon {
  readonly mesh: THREE.Mesh;
  private readonly geo: THREE.BufferGeometry;
  private readonly mat: THREE.ShaderMaterial;
  private readonly maxSegs: number;
  private readonly basePts: THREE.Vector3[];
  private readonly tipPts: THREE.Vector3[];
  private readonly ages: Float32Array;
  private readonly posArr: Float32Array;
  private readonly ageArr: Float32Array;
  private readonly vBase = new THREE.Vector3();
  private readonly vTip = new THREE.Vector3();
  private readonly fadeDur: number;
  private head = 0;
  private count = 0;
  private sampleAccum = 0;
  private disposed = false;

  constructor(
    scene: THREE.Scene,
    coreColor: RGB,
    rimColor: RGB,
    maxSegs = 22,
    fadeDur = 0.28,
    private readonly smoothCorners = false,
  ) {
    this.maxSegs = maxSegs;
    this.fadeDur = fadeDur;
    this.basePts = Array.from({ length: maxSegs }, () => new THREE.Vector3());
    this.tipPts = Array.from({ length: maxSegs }, () => new THREE.Vector3());
    this.ages = new Float32Array(maxSegs);

    const capacity = smoothCorners ? maxSegs * 3 : maxSegs;
    const vertCount = capacity * 2;
    this.posArr = new Float32Array(vertCount * 3);
    this.ageArr = new Float32Array(vertCount);
    const edgeArr = new Float32Array(vertCount);
    const indices: number[] = [];

    for (let i = 0; i < capacity; i++) {
      edgeArr[i * 2] = 0;
      edgeArr[i * 2 + 1] = 1;
      if (i < capacity - 1) {
        const a = i * 2;
        const b = a + 1;
        const c = a + 2;
        const d = a + 3;
        indices.push(a, b, c, b, d, c);
      }
    }

    this.geo = new THREE.BufferGeometry();
    this.geo.setAttribute('position', new THREE.BufferAttribute(this.posArr, 3));
    this.geo.setAttribute('aAge', new THREE.BufferAttribute(this.ageArr, 1));
    this.geo.setAttribute('aEdge', new THREE.BufferAttribute(edgeArr, 1));
    this.geo.setIndex(indices);
    this.geo.setDrawRange(0, 0);

    this.mat = new THREE.ShaderMaterial({
      vertexShader: TRAIL_VERT,
      fragmentShader: TRAIL_FRAG,
      uniforms: {
        uCoreColor: { value: new THREE.Color(coreColor[0], coreColor[1], coreColor[2]) },
        uRimColor: { value: new THREE.Color(rimColor[0], rimColor[1], rimColor[2]) },
        uOpacity: { value: 0.94 },
        uTime: { value: 0 },
      },
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      toneMapped: false,
    });

    this.mesh = new THREE.Mesh(this.geo, this.mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 8;
    this.mesh.visible = false;
    scene.add(this.mesh);
  }

  setColors(core: RGB, rim: RGB): void {
    (this.mat.uniforms.uCoreColor.value as THREE.Color).setRGB(core[0], core[1], core[2]);
    (this.mat.uniforms.uRimColor.value as THREE.Color).setRGB(
      clamp(rim[0], 0, 2.2),
      clamp(rim[1], 0, 2.2),
      clamp(rim[2], 0, 2.2),
    );
  }

  clear(): void {
    this.count = 0;
    this.head = 0;
    this.sampleAccum = 0;
    this.geo.setDrawRange(0, 0);
    this.mesh.visible = false;
  }

  /**
   * Advances existing trail samples and optionally records a new cross-section from two weapon markers.
   */
  update(
    dt: number,
    time: number,
    baseMarker: THREE.Object3D,
    tipMarker: THREE.Object3D,
    emitting: boolean,
  ): void {
    if (this.disposed) return;
    this.mat.uniforms.uTime.value = time;

    // Age existing samples
    for (let i = 0; i < this.count; i++) {
      const idx = (this.head - 1 - i + this.maxSegs) % this.maxSegs;
      this.ages[idx] += dt / this.fadeDur;
    }

    if (emitting) {
      this.sampleAccum += dt;
      if (this.count === 0 || this.sampleAccum >= 0.012) {
        this.sampleAccum = 0;
        baseMarker.getWorldPosition(this.vBase);
        tipMarker.getWorldPosition(this.vTip);
        this.basePts[this.head].copy(this.vBase);
        this.tipPts[this.head].copy(this.vTip);
        this.ages[this.head] = 0;
        this.head = (this.head + 1) % this.maxSegs;
        if (this.count < this.maxSegs) this.count++;
      } else if (this.smoothCorners && dt > 0) {
        // Keep the leading edge attached on displays faster than the history
        // sampler. Updating this pair leaves the rest of the fade duration intact.
        const latest = (this.head - 1 + this.maxSegs) % this.maxSegs;
        baseMarker.getWorldPosition(this.basePts[latest]);
        tipMarker.getWorldPosition(this.tipPts[latest]);
        this.ages[latest] = 0;
      }
    } else {
      this.sampleAccum = 0;
    }

    // Trim expired samples from tail
    let alive = 0;
    for (let i = 0; i < this.count; i++) {
      const idx = (this.head - 1 - i + this.maxSegs) % this.maxSegs;
      if (this.ages[idx] < 1.0) alive = i + 1;
    }
    this.count = alive;

    if (this.count < 2) {
      this.mesh.visible = false;
      this.geo.setDrawRange(0, 0);
      return;
    }

    // Preserve both end markers. At low frame rates a fast swing can traverse
    // several blocks between samples, so optionally round each interior corner
    // with a quadratic arc joining the two adjacent segment midpoints.
    let packed = 0;
    for (let i = 0; i < this.count; i++) {
      const idx = (this.head - 1 - i + this.maxSegs) % this.maxSegs;
      if (this.smoothCorners && i > 0 && i < this.count - 1) {
        const prev = (idx + 1) % this.maxSegs, next = (idx - 1 + this.maxSegs) % this.maxSegs;
        for (let j = 0; j < 3; j++) {
          const t = j / 3, a = (1 - t) ** 2 * 0.5, c = t * t * 0.5, b = 1 - a - c;
          const at = packed++ * 2;
          this.vBase.copy(this.basePts[idx]).multiplyScalar(b)
            .addScaledVector(this.basePts[prev], a).addScaledVector(this.basePts[next], c).toArray(this.posArr, at * 3);
          this.vTip.copy(this.tipPts[idx]).multiplyScalar(b)
            .addScaledVector(this.tipPts[prev], a).addScaledVector(this.tipPts[next], c).toArray(this.posArr, at * 3 + 3);
          this.ageArr[at] = this.ageArr[at + 1] = a * this.ages[prev] + b * this.ages[idx] + c * this.ages[next];
        }
        continue;
      }
      const bp = this.basePts[idx];
      const tp = this.tipPts[idx];
      const age = clamp(this.ages[idx], 0, 1);

      const v0 = packed++ * 2;
      const v1 = v0 + 1;
      this.posArr[v0 * 3] = bp.x;
      this.posArr[v0 * 3 + 1] = bp.y;
      this.posArr[v0 * 3 + 2] = bp.z;
      this.posArr[v1 * 3] = tp.x;
      this.posArr[v1 * 3 + 1] = tp.y;
      this.posArr[v1 * 3 + 2] = tp.z;
      this.ageArr[v0] = age;
      this.ageArr[v1] = age;
    }

    (this.geo.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    (this.geo.attributes.aAge as THREE.BufferAttribute).needsUpdate = true;
    this.geo.setDrawRange(0, (packed - 1) * 6);
    this.mesh.visible = true;
  }

  dispose(scene: THREE.Scene): void {
    if (this.disposed) return;
    this.disposed = true;
    scene.remove(this.mesh);
    this.geo.dispose();
    this.mat.dispose();
  }
}
