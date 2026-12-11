// Sculpted, Multi-Joint Articulated 3D Rideable Mount Models rendered directly underneath the riding player:
// 1. `ash_hound_whistle`    — Cinder Hound (lofted volcanic war-hound, armored cantled war-saddle with stirrup
//                             fenders, layered ember-gold pauldrons, gorget collar, skull bridle & cheek-guards,
//                             curved dorsal bone-horns, obsidian mane spikes, 4-joint articulated legs, 4-joint
//                             velocity-whipped ember-crest tail)
// 2. `cloud_strider_bridle` — Sky-Strider Raptor (aerodynamic azure-ivory storm-raptor, gilded war-saddle,
//                             brow-plate & cheek-reins, curved feathered crest horns, hooked gilded beak,
//                             2-segment folding feathered wings, 4-joint digitigrade talons, fanning tail plumes)
// 3. `astral_hoverboard`    — Sundered Skiff (razor-sculpted crescent obsidian-gold hover-chassis, foot-binding
//                             stirrup cradles, beveled dorsal fins, canted stabilizer winglets, twin counter-rotating
//                             runic grav-rings, dark-core HDR-rimmed thrusters & sculpted energy-vane wake ribbons)
import * as THREE from 'three';
import { clamp, lerp, smoothstep } from '../core/noise';
import {
  type LoftRing,
  type RGB,
  WeaponTrailRibbon,
  angleDiff,
  bakeSculptedGeo,
  buildCurvedHornGeo,
  buildCurvedPlateGeo,
  buildLoftedArmorGeo,
  easeInOutCubic,
  easeOutExpo,
  setClampedRGB,
} from './bossRig';

export type MountKey = 'ash_hound_whistle' | 'cloud_strider_bridle' | 'astral_hoverboard';

/** Strict maximum HDR channel value across all mounts (constructor & runtime). */
const MAX_HDR = 1.8;
const TAU = Math.PI * 2;

function isMountKey(key: string | null): key is MountKey {
  return key === 'ash_hound_whistle' || key === 'cloud_strider_bridle' || key === 'astral_hoverboard';
}

function wrap01(rad: number): number {
  const f = (rad / TAU) % 1;
  return f < 0 ? f + 1 : f;
}

interface HorizontalRing {
  /** Local Z coordinate (rings should run from rear +Z to front -Z). */
  z: number;
  rx: number;
  ry: number;
  yOff?: number;
  xOff?: number;
  /** Dorsal ridge protrusion along +Y. */
  topCrest?: number;
  /** Ventral keel protrusion along -Y. */
  botCrest?: number;
  /** Lateral armored facet flare along +-X. */
  sideFlare?: number;
}

/**
 * Lofts a multi-ring faceted horizontal volume along local Z (rear +Z -> front -Z),
 * then bakes Y-up directional + AO + grazing rim shading so dorsal bevels and ventral undercuts pop.
 */
function buildHorizontalLoftGeo(
  rings: readonly HorizontalRing[],
  sides: number,
  base: RGB,
  rim: RGB,
  opts: {
    capRear?: boolean;
    capFront?: boolean;
    aoStrength?: number;
    metallicSpec?: number;
    bakeColor?: boolean;
  } = {},
): THREE.BufferGeometry {
  // Sort rear (+Z) -> front (-Z) so loft y = -z strictly increases (guarantees outward winding)
  const sorted = [...rings].sort((a, b) => b.z - a.z);
  const loftRings: LoftRing[] = sorted.map((r) => ({
    y: -r.z,
    rx: r.rx,
    rz: r.ry,
    xOff: r.xOff,
    zOff: r.yOff,
    frontCrest: r.topCrest,
    backCrest: r.botCrest,
    sideFlare: r.sideFlare,
  }));

  const geo = buildLoftedArmorGeo(loftRings, sides, base, rim, {
    capBottom: opts.capRear ?? true,
    capTop: opts.capFront ?? true,
    aoStrength: opts.aoStrength ?? 0.26,
    metallicSpec: opts.metallicSpec ?? 0.22,
  });

  // Rigid rotation (-90 deg around X): (x, -z, y) -> (x, y, z)
  geo.rotateX(-Math.PI * 0.5);
  geo.computeVertexNormals();
  if (opts.bakeColor !== false) {
    bakeSculptedGeo(geo, base, rim, {
      aoStrength: opts.aoStrength ?? 0.26,
      metallicSpec: opts.metallicSpec ?? 0.22,
    });
  } else {
    geo.deleteAttribute('color');
  }
  return geo;
}

/**
 * Sculpted 3D tapered feather blade extending along +Z (from quill at z = 0 to pointed tip at z = length)
 * with cambered airfoil cross-section and gentle lateral curve.
 */
function buildFeatherBladeGeo(
  length: number,
  width: number,
  thickness: number,
  curveX: number,
  droopY: number,
  base: RGB,
  rim: RGB,
  bakeColor = true,
): THREE.BufferGeometry {
  const segs = 6;
  const rings: HorizontalRing[] = [];
  for (let i = segs; i >= 0; i--) {
    const u = i / segs; // 0 = quill base, 1 = feather tip
    const profile = u < 0.2
      ? lerp(0.28, 1.0, u / 0.2)
      : Math.pow(Math.max(0.02, 1 - (u - 0.2) / 0.8), 0.72);
    rings.push({
      z: u * length,
      rx: Math.max(0.004, width * 0.5 * profile),
      ry: Math.max(0.003, thickness * 0.5 * (0.45 + 0.55 * profile)),
      xOff: curveX * u * u,
      yOff: Math.sin(u * Math.PI) * thickness * 0.8 - droopY * u * u,
      topCrest: thickness * 0.35 * profile,
      sideFlare: 0.12,
    });
  }
  return buildHorizontalLoftGeo(rings, 6, base, rim, {
    aoStrength: 0.18,
    metallicSpec: 0.24,
    bakeColor,
  });
}

/**
 * Sharp beveled dorsal/stabilizer fin with diamond airfoil cross-section,
 * rising along +Y and sweeping backward along +Z.
 */
function buildBeveledFinGeo(
  chord: number,
  height: number,
  thickness: number,
  sweepZ: number,
  base: RGB,
  rim: RGB,
): THREE.BufferGeometry {
  const rings: LoftRing[] = [
    { y: 0.0, rx: thickness * 0.52, rz: chord * 0.5, zOff: 0, frontCrest: chord * 0.08, backCrest: chord * 0.10 },
    { y: height * 0.28, rx: thickness * 0.44, rz: chord * 0.42, zOff: sweepZ * 0.22, frontCrest: chord * 0.07, backCrest: chord * 0.09 },
    { y: height * 0.62, rx: thickness * 0.28, rz: chord * 0.28, zOff: sweepZ * 0.56, frontCrest: chord * 0.05, backCrest: chord * 0.08 },
    { y: height * 0.88, rx: thickness * 0.14, rz: chord * 0.14, zOff: sweepZ * 0.84, frontCrest: chord * 0.02, backCrest: chord * 0.05 },
    { y: height, rx: 0.005, rz: 0.025, zOff: sweepZ },
  ];
  return buildLoftedArmorGeo(rings, 4, base, rim, {
    aoStrength: 0.20,
    metallicSpec: 0.34,
  });
}

/**
 * Sculpted arched strap / stirrup cradle / rein arch built along a smooth quadratic curve
 * with faceted octagonal cross-section (zero blocky primitives).
 */
function buildCurvedStrapGeo(
  p0: readonly [number, number, number],
  p1: readonly [number, number, number],
  p2: readonly [number, number, number],
  radiusX: number,
  radiusY: number,
  segs: number,
  sides: number,
  base: RGB,
  rim: RGB,
  metallicSpec = 0.32,
): THREE.BufferGeometry {
  const positions: number[] = [];
  const indices: number[] = [];

  const evalPt = (u: number): [number, number, number] => {
    const inv = 1 - u;
    return [
      inv * inv * p0[0] + 2 * inv * u * p1[0] + u * u * p2[0],
      inv * inv * p0[1] + 2 * inv * u * p1[1] + u * u * p2[1],
      inv * inv * p0[2] + 2 * inv * u * p1[2] + u * u * p2[2],
    ];
  };

  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const [cx, cy, cz] = evalPt(u);
    const [nx, ny, nz] = evalPt(Math.min(1, u + 0.02));
    const [px, py, pz] = evalPt(Math.max(0, u - 0.02));
    const tx = nx - px;
    const ty = ny - py;
    const tz = nz - pz;
    const tLen = Math.hypot(tx, ty, tz) || 1;
    const ux = tx / tLen;
    const uy = ty / tLen;
    const uz = tz / tLen;

    const refX = Math.abs(uy) < 0.85 ? 0 : 1;
    const refY = Math.abs(uy) < 0.85 ? 1 : 0;
    let bx = uy * 0 - uz * refY;
    let by = uz * refX - ux * 0;
    let bz = ux * refY - uy * refX;
    const bLen = Math.hypot(bx, by, bz) || 1;
    bx /= bLen; by /= bLen; bz /= bLen;
    const rx = by * uz - bz * uy;
    const ry = bz * ux - bx * uz;
    const rz = bx * uy - by * ux;

    const taper = 0.82 + 0.18 * Math.sin(u * Math.PI);
    for (let s = 0; s < sides; s++) {
      const a = (s / sides) * TAU;
      const ca = Math.cos(a) * radiusX * taper;
      const sa = Math.sin(a) * radiusY * taper;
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
      indices.push(rowA + s, rowB + s, rowA + sn, rowA + sn, rowB + s, rowB + sn);
    }
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  indexed.setIndex(indices);
  const geo = indexed.toNonIndexed();
  indexed.dispose();
  geo.computeVertexNormals();
  return bakeSculptedGeo(geo, base, rim, { aoStrength: 0.22, metallicSpec });
}

/**
 * Razor-sculpted crescent obsidian hover-chassis (length ~2.14 along -Z..+Z, width ~0.90 along X):
 * upturned crescent prow, beveled 8-point faceted gunwales, recessed center rift channel,
 * chamfered under-hull chines, and swept crescent stern.
 */
function buildCrescentDeckGeo(base: RGB, rim: RGB): THREE.BufferGeometry {
  const segs = 18;
  const ringVerts = 8;
  const pos: number[] = [];
  const idx: number[] = [];

  for (let i = 0; i <= segs; i++) {
    const u = i / segs; // 0 = nose (-Z), 1 = stern (+Z)
    const z = lerp(-1.08, 1.06, u);

    let halfW: number;
    if (u < 0.28) {
      halfW = 0.02 + 0.43 * Math.pow(u / 0.28, 0.56);
    } else if (u < 0.72) {
      halfW = 0.45 * (1 - 0.11 * Math.sin(((u - 0.28) / 0.44) * Math.PI));
    } else {
      halfW = 0.45 * (1 - 0.25 * Math.pow((u - 0.72) / 0.28, 1.32));
    }

    const liftY = u < 0.26 ? Math.pow(1 - u / 0.26, 1.85) * 0.17 : u > 0.82 ? ((u - 0.82) / 0.18) * 0.045 : 0;
    const thick = lerp(0.036, 0.14, Math.sin(u * Math.PI));
    const gunwaleLift = thick * 0.20 * Math.sin(u * Math.PI);
    const channelDepth = thick * 0.18 * smoothstep(0.08, 0.26, u) * (1 - smoothstep(0.84, 1.0, u));
    const keelDrop = thick * 0.36 * Math.sin(u * Math.PI);

    const pts: readonly [number, number][] = [
      [0, liftY + thick * 0.52 - channelDepth],                     // 0: center deck trough
      [halfW * 0.68, liftY + thick * 0.58 + gunwaleLift],           // 1: right upper gunwale
      [halfW, liftY + thick * 0.12],                                // 2: right razor chine
      [halfW * 0.66, liftY - thick * 0.42],                         // 3: right lower hull bevel
      [0, liftY - thick * 0.48 - keelDrop],                         // 4: ventral keel spine
      [-halfW * 0.66, liftY - thick * 0.42],                        // 5: left lower hull bevel
      [-halfW, liftY + thick * 0.12],                               // 6: left razor chine
      [-halfW * 0.68, liftY + thick * 0.58 + gunwaleLift],          // 7: left upper gunwale
    ];

    for (let k = 0; k < ringVerts; k++) {
      pos.push(pts[k][0], pts[k][1], z);
    }

    if (i < segs) {
      const b = i * ringVerts;
      const nb = (i + 1) * ringVerts;
      for (let k = 0; k < ringVerts; k++) {
        const k2 = (k + 1) % ringVerts;
        idx.push(b + k, b + k2, nb + k, b + k2, nb + k2, nb + k);
      }
    }
  }

  const noseCenter = pos.length / 3;
  pos.push(0, 0.17, -1.09);
  for (let k = 0; k < ringVerts; k++) {
    const k2 = (k + 1) % ringVerts;
    idx.push(noseCenter, k2, k);
  }

  const last = segs * ringVerts;
  const sternCenter = pos.length / 3;
  pos.push(0, 0.045, 1.07);
  for (let k = 0; k < ringVerts; k++) {
    const k2 = (k + 1) % ringVerts;
    idx.push(sternCenter, last + k, last + k2);
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  indexed.setIndex(idx);
  const geo = indexed.toNonIndexed();
  indexed.dispose();
  geo.computeVertexNormals();
  return bakeSculptedGeo(geo, base, rim, { aoStrength: 0.24, metallicSpec: 0.36 });
}

/** Tapered open-base thruster plasma cone stretching along +Z from nozzle z = 0 to tip z = length. */
function buildThrusterConeGeo(radius: number, length: number, segs = 12): THREE.BufferGeometry {
  const geo = new THREE.ConeGeometry(radius, length, segs, 1, true);
  geo.rotateX(Math.PI * 0.5);
  geo.translate(0, 0, length * 0.5);
  return geo;
}

/**
 * Sculpted swept energy-vane wake ribbon trailing along +Z with crisp NormalBlending vertex shading:
 * tapers geometrically to needle-sharp swallowtail tips while keeping vertex colors luminous and
 * saturated (never fading to muddy dark grays/blacks) so it reads sharply in both daylight and night.
 */
function buildEnergyVaneWakeGeo(
  width: number,
  length: number,
  outerOffset: number,
  archHeight: number,
): THREE.BufferGeometry {
  const segZ = 10;
  const segX = 4;
  const pos = new Float32Array((segZ + 1) * (segX + 1) * 3);
  const col = new Float32Array((segZ + 1) * (segX + 1) * 3);
  const idx: number[] = [];

  for (let iz = 0; iz <= segZ; iz++) {
    const v = iz / segZ; // 0 = stern nozzle, 1 = sharp trailing tip
    const z = v * length;
    // Swells slightly after nozzle then tapers cleanly to a razor point at v = 1
    const env = v < 0.16
      ? lerp(0.45, 1.0, v / 0.16)
      : Math.pow(Math.max(0.015, 1 - (v - 0.16) / 0.84), 0.85);
    const w = width * env;
    const flareX = outerOffset * (0.35 + 0.65 * Math.sin(v * Math.PI * 0.72));

    for (let ix = 0; ix <= segX; ix++) {
      const u = ix / segX;
      const sx = (u - 0.5) * 2; // -1..1
      const camberY = (1 - Math.abs(sx)) * archHeight * env - v * 0.03;
      const sweepTip = Math.abs(sx) * 0.16 * v;
      const i = iz * (segX + 1) + ix;
      pos[i * 3] = flareX + sx * w * 0.5;
      pos[i * 3 + 1] = camberY;
      pos[i * 3 + 2] = z + sweepTip;

      // Crisp luminous core-to-rim gradient (all channels stay >= 0.58; no muddy black fade)
      const coreBoost = 1 - Math.abs(sx) * 0.32;
      const tipShift = 1 - v * 0.22;
      col[i * 3] = clamp((0.74 + 0.26 * coreBoost) * tipShift, 0.55, 1.0);
      col[i * 3 + 1] = clamp((0.58 + 0.40 * coreBoost) * (0.92 + 0.08 * v), 0.55, 1.0);
      col[i * 3 + 2] = clamp(0.86 + 0.14 * coreBoost, 0.75, 1.0);
    }
  }

  for (let iz = 0; iz < segZ; iz++) {
    for (let ix = 0; ix < segX; ix++) {
      const a = iz * (segX + 1) + ix;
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
  geo.computeVertexNormals();
  return geo;
}

/**
 * Multi-faceted beveled horizontal shockwave/dust ring lying in the XZ plane
 * with diamond-beveled radial cross-section (inner edge -> dorsal crest -> outer bevel -> base).
 */
function buildSculptedDustRingGeo(
  innerR: number,
  outerR: number,
  crestY: number,
  sides = 20,
): THREE.BufferGeometry {
  const midR = lerp(innerR, outerR, 0.44);
  const profile: readonly [number, number][] = [
    [innerR, 0.004],
    [midR, crestY],
    [outerR, crestY * 0.24],
    [midR, 0.0],
  ];
  const profLen = profile.length;
  const pos: number[] = [];
  const idx: number[] = [];

  for (let s = 0; s < sides; s++) {
    const a = (s / sides) * TAU;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    // Subtle organic facet ripple around circumference
    const radialJitter = 1.0 + 0.045 * Math.sin(a * 3.0) + 0.03 * Math.cos(a * 5.0);
    const crestJitter = 1.0 + 0.14 * Math.cos(a * 4.0);
    for (let p = 0; p < profLen; p++) {
      const r = profile[p][0] * radialJitter;
      const y = profile[p][1] * (p === 1 ? crestJitter : 1.0);
      pos.push(ca * r, y, sa * r);
    }
  }

  for (let s = 0; s < sides; s++) {
    const sn = (s + 1) % sides;
    const rowA = s * profLen;
    const rowB = sn * profLen;
    for (let p = 0; p < profLen; p++) {
      const pn = (p + 1) % profLen;
      idx.push(rowA + p, rowB + p, rowA + pn, rowA + pn, rowB + p, rowB + pn);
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

// ============================================================================
// Non-Sinusoidal Articulated Gait & Wingbeat Curves
// ============================================================================

interface HoundLegPose {
  hip: number;
  thigh: number;
  knee: number;
  shin: number;
  paw: number;
}

/**
 * Evaluates a real 4-phase quadruped stride curve (Reach -> Stance -> Push-Off -> High Tuck)
 * with snappy anticipation, explosive push-off overshoot, and tight knee/shin/paw fold on recovery.
 */
function evalHoundGait(phaseRad: number, isFront: boolean, gallopWeight: number): HoundLegPose {
  const u = wrap01(phaseRad);
  const amp = lerp(0.76, 1.06, gallopWeight);

  let swing: number;
  let liftTuck: number;
  let pushKick: number;

  if (u < 0.24) {
    // Phase 1: Explosive forward reach (easeOutExpo snap to strike readiness)
    const p = u / 0.24;
    const e = easeOutExpo(p);
    swing = lerp(-0.35, 1.0, e);
    liftTuck = (1 - p) * 0.78;
    pushKick = 0;
  } else if (u < 0.54) {
    // Phase 2: Grounded stance weight sweep beneath ribcage/pelvis
    const p = (u - 0.24) / 0.30;
    swing = lerp(1.0, -0.58, p);
    liftTuck = Math.sin(p * Math.PI) * 0.14; // slight mid-stance shock absorption
    pushKick = smoothstep(0.65, 1.0, p) * 0.35;
  } else if (u < 0.72) {
    // Phase 3: Explosive rearward push-off with overshoot
    const p = (u - 0.54) / 0.18;
    const e = easeInOutCubic(p);
    swing = lerp(-0.58, -1.08, e);
    liftTuck = 0;
    pushKick = Math.sin(p * Math.PI) * 1.0;
  } else {
    // Phase 4: High-velocity recovery fold tuck beneath belly
    const p = (u - 0.72) / 0.28;
    const e = easeInOutCubic(p);
    swing = lerp(-1.08, -0.35, e);
    liftTuck = Math.sin(p * Math.PI) * 1.0 + p * 0.22;
    pushKick = 0;
  }

  if (isFront) {
    const hip = swing * 0.62 * amp + 0.06;
    const thigh = swing * 0.24 * amp - liftTuck * 0.16;
    const knee = -0.18 - liftTuck * 0.86 * amp + pushKick * 0.12;
    const shin = -0.06 - liftTuck * 0.42 * amp + pushKick * 0.16;
    const paw = -(hip + thigh + knee + shin) * 0.46 - pushKick * 0.38 - liftTuck * 0.26;
    return { hip, thigh, knee, shin, paw };
  }

  const hip = swing * 0.68 * amp - 0.08;
  const thigh = swing * 0.24 * amp + liftTuck * 0.14;
  const knee = 0.32 + liftTuck * 0.78 * amp - pushKick * 0.26;
  const shin = -0.16 - liftTuck * 0.46 * amp + pushKick * 0.34;
  const paw = -(hip + thigh + knee + shin) * 0.42 + pushKick * 0.42 - liftTuck * 0.22;
  return { hip, thigh, knee, shin, paw };
}

interface RaptorLegPose {
  hip: number;
  knee: number;
  ankle: number;
  talon: number;
}

/** Non-sinusoidal avian digitigrade sprint cycle (High Tuck Swing -> Footplant -> Explosive Toe-Off). */
function evalRaptorStride(phaseRad: number): RaptorLegPose {
  const u = wrap01(phaseRad);
  let swing: number;
  let fold: number;
  let push: number;

  if (u < 0.36) {
    const p = u / 0.36;
    swing = lerp(-0.85, 0.96, easeOutExpo(p));
    fold = Math.sin(p * Math.PI) * 1.05;
    push = 0;
  } else if (u < 0.76) {
    const p = (u - 0.36) / 0.40;
    swing = lerp(0.96, -0.58, p);
    fold = Math.sin(p * Math.PI) * 0.24;
    push = smoothstep(0.60, 1.0, p) * 0.45;
  } else {
    const p = (u - 0.76) / 0.24;
    swing = lerp(-0.58, -0.85, easeInOutCubic(p));
    fold = smoothstep(0.35, 1.0, p) * 0.55;
    push = Math.sin(p * Math.PI) * 0.95;
  }

  const hip = swing * 0.78 - 0.12;
  const knee = 0.44 + fold * 0.72 - push * 0.24;
  const ankle = -0.32 - fold * 0.52 + push * 0.36;
  const talon = -(hip + knee + ankle) * 0.52 - fold * 0.32 + push * 0.34;
  return { hip, knee, ankle, talon };
}

interface AvianWingPose {
  lift: number;
  outerLagZ: number;
  outerFoldY: number;
  twistX: number;
}

/**
 * Expressive avian power-stroke wingbeat:
 * - [0.00..0.38]: Explosive downstroke snap (easeOutExpo with slight ventral overshoot & aero pitch-down)
 * - [0.38..1.00]: Smooth elastic recovery upstroke (outer wing folds inward & trails downward)
 */
function evalAvianWingbeat(phaseRad: number): AvianWingPose {
  const u = wrap01(phaseRad);
  if (u < 0.38) {
    const p = u / 0.38;
    const e = easeOutExpo(p);
    const overshoot = Math.sin(p * Math.PI) * 0.16;
    const lift = lerp(0.96, -0.94, e) - overshoot;
    const outerLagZ = lerp(-0.42, 0.56, easeInOutCubic(p));
    const outerFoldY = lerp(0.18, -0.10, e);
    const twistX = -0.22 * Math.sin(p * Math.PI);
    return { lift, outerLagZ, outerFoldY, twistX };
  }
  const p = (u - 0.38) / 0.62;
  const e = easeInOutCubic(p);
  const lift = lerp(-0.94, 0.96, e);
  const outerLagZ = lerp(0.56, -0.42, e) - Math.sin(p * Math.PI) * 0.28;
  const outerFoldY = -0.10 + Math.sin(p * Math.PI) * 0.42 + p * 0.28;
  const twistX = 0.26 * Math.sin(p * Math.PI);
  return { lift, outerLagZ, outerFoldY, twistX };
}

// ============================================================================
// Multi-Joint Skeletal Rig Records
// ============================================================================

interface HoundLegRig {
  hip: THREE.Group;
  thigh: THREE.Group;
  knee: THREE.Group;
  shin: THREE.Group;
  paw: THREE.Group;
  isFront: boolean;
  side: -1 | 1;
}

interface StriderLegRig {
  hip: THREE.Group;
  knee: THREE.Group;
  ankle: THREE.Group;
  talon: THREE.Group;
}

interface DustRingSlot {
  group: THREE.Group;
  innerMat: THREE.MeshBasicMaterial;
  outerMat: THREE.MeshBasicMaterial;
  active: boolean;
  age: number;
  duration: number;
  baseY: number;
  baseScale: number;
  spinSpeed: number;
}

const DUST_POOL_SIZE = 8;

const HOUND_TRAIL_CORE: RGB = [0.16, 0.06, 0.04];
const HOUND_TRAIL_RIM: RGB = [1.72, 0.62, 0.16];
const STRIDER_TRAIL_CORE: RGB = [0.06, 0.10, 0.20];
const STRIDER_TRAIL_RIM: RGB = [0.42, 1.44, 1.76];
const BOARD_TRAIL_CORE: RGB = [0.10, 0.04, 0.22];
const BOARD_TRAIL_RIM: RGB = [1.56, 0.42, 1.76];

const HOUND_DUST_INNER: RGB = [0.16, 0.11, 0.10];
const HOUND_DUST_OUTER: RGB = [1.74, 0.62, 0.16];
const STRIDER_DUST_INNER: RGB = [0.14, 0.19, 0.26];
const STRIDER_DUST_OUTER: RGB = [0.42, 1.44, 1.76];
const BOARD_DUST_INNER: RGB = [0.14, 0.08, 0.24];
const BOARD_DUST_OUTER: RGB = [1.52, 0.46, 1.76];

export class MountView {
  readonly group = new THREE.Group();
  readonly worldFxGroup = new THREE.Group();

  private readonly scene: THREE.Scene;
  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];

  // Local rig pivot for smooth turn banking, vy pitch tilt, and first-person offset (group.children[0])
  private readonly rigPivot = new THREE.Group();

  // 3 distinct pre-allocated mount sub-groups (all face local -Z forward)
  private readonly houndGroup = new THREE.Group();
  private readonly striderGroup = new THREE.Group();
  private readonly boardGroup = new THREE.Group();

  // Cinder Hound articulated skeleton & strictly clamped NormalBlending HDR mats
  private readonly houndBody = new THREE.Group();
  private readonly houndChest = new THREE.Group();
  private readonly houndHaunch = new THREE.Group();
  private readonly houndNeck = new THREE.Group();
  private readonly houndMane = new THREE.Group();
  private readonly houndHead = new THREE.Group();
  private readonly houndJaw = new THREE.Group();
  private readonly houndEarL = new THREE.Group();
  private readonly houndEarR = new THREE.Group();
  private readonly houndDashWake = new THREE.Group();
  private readonly houndWakeLBase = new THREE.Object3D();
  private readonly houndWakeLTip = new THREE.Object3D();
  private readonly houndWakeRBase = new THREE.Object3D();
  private readonly houndWakeRTip = new THREE.Object3D();
  private readonly legFL = new THREE.Group();
  private readonly legFR = new THREE.Group();
  private readonly legBL = new THREE.Group();
  private readonly legBR = new THREE.Group();
  private readonly houndLegRigs: readonly HoundLegRig[];
  private readonly houndTail = new THREE.Group();
  private readonly houndTail2 = new THREE.Group();
  private readonly houndTail3 = new THREE.Group();
  private readonly houndTail4 = new THREE.Group();
  private readonly houndFlameTip: THREE.Mesh;
  private readonly houndEmberMat: THREE.MeshBasicMaterial;
  private readonly houndFlameMat: THREE.MeshBasicMaterial;
  private readonly houndWakeMat: THREE.MeshBasicMaterial;

  // Sky-Strider articulated skeleton & strictly clamped NormalBlending HDR mats
  private readonly striderBody = new THREE.Group();
  private readonly striderNeck = new THREE.Group();
  private readonly striderHead = new THREE.Group();
  private readonly striderJaw = new THREE.Group();
  private readonly striderCrest = new THREE.Group();
  private readonly striderLegL = new THREE.Group();
  private readonly striderLegR = new THREE.Group();
  private readonly striderLegRigs: readonly [StriderLegRig, StriderLegRig];
  private readonly wingL = new THREE.Group();
  private readonly wingOuterL = new THREE.Group();
  private readonly wingR = new THREE.Group();
  private readonly wingOuterR = new THREE.Group();
  private readonly striderWakeLBase = new THREE.Object3D();
  private readonly striderWakeLTip = new THREE.Object3D();
  private readonly striderWakeRBase = new THREE.Object3D();
  private readonly striderWakeRTip = new THREE.Object3D();
  private readonly striderTail = new THREE.Group();
  private readonly striderTailTip = new THREE.Group();
  private readonly striderTailPlumeL = new THREE.Group();
  private readonly striderTailPlumeR = new THREE.Group();
  private readonly striderDashWake = new THREE.Group();
  private readonly striderCyanMat: THREE.MeshBasicMaterial;
  private readonly striderFeatherGlowMat: THREE.MeshBasicMaterial;
  private readonly striderWakeMat: THREE.MeshBasicMaterial;

  // Astral Hoverboard articulated parts & strictly clamped NormalBlending HDR mats
  private readonly boardHull = new THREE.Group();
  private readonly antiGravRingF = new THREE.Group();
  private readonly antiGravRingR = new THREE.Group();
  private readonly stabL = new THREE.Group();
  private readonly stabR = new THREE.Group();
  private readonly boardWakeLBase = new THREE.Object3D();
  private readonly boardWakeLTip = new THREE.Object3D();
  private readonly boardWakeRBase = new THREE.Object3D();
  private readonly boardWakeRTip = new THREE.Object3D();
  private readonly thrusterL = new THREE.Group();
  private readonly thrusterR = new THREE.Group();
  private readonly boardWake = new THREE.Group();
  private readonly boardWakeSeg2 = new THREE.Group();
  private readonly boardRiftMat: THREE.MeshBasicMaterial;
  private readonly boardRingMat: THREE.MeshBasicMaterial;
  private readonly thrusterOuterMat: THREE.MeshBasicMaterial;
  private readonly thrusterCoreMat: THREE.MeshBasicMaterial;
  private readonly wakeCoreMat: THREE.MeshBasicMaterial;
  private readonly wakePlumeMat: THREE.MeshBasicMaterial;

  // World-space pooled ground-impact dust rings & elemental dash wake ribbons
  private readonly dustPool: DustRingSlot[] = [];
  private dustCursor = 0;
  private readonly wakeTrailL: WeaponTrailRibbon;
  private readonly wakeTrailR: WeaponTrailRibbon;

  // State & animation accumulators
  private _activeMount: MountKey | null = null;
  private prevYaw = 0;
  private hasPrevYaw = false;
  private wasOnGround = true;
  private prevVy = 0;
  private landCompress = 0;
  private smoothYawRate = 0;
  private smoothBank = 0;
  private smoothPitch = 0;
  private gallopPhase = 0;
  private stridePhase = 0;
  private wingPhase = 0;
  private wingFlare = 0;
  private tailWhipLag1 = 0;
  private tailWhipLag2 = 0;
  private tailWhipLag3 = 0;
  private readonly prevHoundLegU = new Float32Array(4);
  private readonly prevStriderLegU = new Float32Array(2);
  private legPhaseTracked = false;
  private boardRippleTimer = 0;
  private disposed = false;

  constructor(scene: THREE.Scene) {
    this.scene = scene;
    this.group.visible = false;
    this.group.frustumCulled = false;

    const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => { this.geometries.push(g); return g; };
    const trackMat = <T extends THREE.Material>(m: T): T => { this.materials.push(m); return m; };

    const shadedMat = trackMat(new THREE.MeshBasicMaterial({
      vertexColors: true,
      side: THREE.DoubleSide,
      blending: THREE.NormalBlending,
    }));

    // =========================================================================
    // 1. CINDER HOUND (`ash_hound_whistle`) — Sculpted Volcanic War-Hound
    // =========================================================================
    this.houndGroup.name = 'ash_hound_whistle';
    this.houndGroup.visible = false;

    const CHARCOAL: RGB = [0.032, 0.026, 0.040];
    const BASALT_DARK: RGB = [0.018, 0.015, 0.025];
    const LEATHER_ASH: RGB = [0.078, 0.036, 0.026];
    const EMBER_GOLD: RGB = [0.58, 0.30, 0.075];
    const BONE_ASH: RGB = [0.68, 0.60, 0.48];
    const EMBER_RIM: RGB = [0.46, 0.15, 0.045];

    this.houndEmberMat = trackMat(new THREE.MeshBasicMaterial({
      toneMapped: false,
      blending: THREE.NormalBlending,
    }));
    setClampedRGB(this.houndEmberMat.color, 1.74, 0.62, 0.14, MAX_HDR);

    this.houndFlameMat = trackMat(new THREE.MeshBasicMaterial({
      toneMapped: false,
      transparent: true,
      opacity: 0.92,
      blending: THREE.NormalBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    }));
    setClampedRGB(this.houndFlameMat.color, 1.76, 0.56, 0.12, MAX_HDR);

    this.houndWakeMat = trackMat(new THREE.MeshBasicMaterial({
      vertexColors: true,
      toneMapped: false,
      transparent: true,
      opacity: 0.0,
      blending: THREE.NormalBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    }));
    setClampedRGB(this.houndWakeMat.color, 1.72, 0.62, 0.16, MAX_HDR);

    this.houndBody.position.set(0, 0.625, 0);

    // Articulated front ribcage (`houndChest`) & rear hindquarters (`houndHaunch`)
    this.houndChest.position.set(0, 0.02, -0.04);
    this.houndHaunch.position.set(0, 0.01, 0.12);

    // Muscular vaulted volcanic war-hound ribcage (7 rings, 8 sides, dorsal ridge & deep pectoral keel)
    const houndChestGeo = trackGeo(buildHorizontalLoftGeo([
      { z: 0.24, rx: 0.22, ry: 0.17, yOff: 0.02, topCrest: 0.045, botCrest: 0.02 },
      { z: 0.08, rx: 0.28, ry: 0.22, yOff: 0.03, topCrest: 0.065, botCrest: 0.045, sideFlare: 0.09 },
      { z: -0.12, rx: 0.34, ry: 0.27, yOff: 0.03, topCrest: 0.075, botCrest: 0.075, sideFlare: 0.13 },
      { z: -0.32, rx: 0.36, ry: 0.28, yOff: 0.02, topCrest: 0.085, botCrest: 0.095, sideFlare: 0.15 },
      { z: -0.48, rx: 0.31, ry: 0.25, yOff: 0.04, topCrest: 0.065, botCrest: 0.075, sideFlare: 0.09 },
      { z: -0.58, rx: 0.23, ry: 0.19, yOff: 0.08, topCrest: 0.04, botCrest: 0.04 },
      { z: -0.64, rx: 0.18, ry: 0.16, yOff: 0.11, topCrest: 0.025 },
    ], 8, CHARCOAL, EMBER_RIM, { metallicSpec: 0.26 }));
    this.houndChest.add(new THREE.Mesh(houndChestGeo, shadedMat));

    // Tapered athletic waist -> muscular haunches (6 rings, 8 sides)
    const houndHaunchGeo = trackGeo(buildHorizontalLoftGeo([
      { z: 0.58, rx: 0.15, ry: 0.13, yOff: 0.075, topCrest: 0.03 },
      { z: 0.46, rx: 0.27, ry: 0.22, yOff: 0.055, topCrest: 0.065, sideFlare: 0.11 },
      { z: 0.30, rx: 0.30, ry: 0.23, yOff: 0.045, topCrest: 0.065, sideFlare: 0.13 },
      { z: 0.14, rx: 0.24, ry: 0.18, yOff: 0.03, topCrest: 0.045 },
      { z: 0.0, rx: 0.21, ry: 0.16, yOff: 0.02, topCrest: 0.035 },
      { z: -0.08, rx: 0.20, ry: 0.16, yOff: 0.02, topCrest: 0.03 },
    ], 8, BASALT_DARK, EMBER_RIM, { metallicSpec: 0.24 }));
    this.houndHaunch.add(new THREE.Mesh(houndHaunchGeo, shadedMat));

    // Sculpted Armored War-Saddle: body-hugging seat shell + sculpted pommel + cantle + fenders + stirrup loops
    const saddleShellGeo = trackGeo(buildCurvedPlateGeo(0.50, 0.44, 0.08, 0.032, LEATHER_ASH, EMBER_RIM, {
      taperBot: 0.86, flareOut: 0.01, notchBot: 0.02,
    }));
    const saddleMesh = new THREE.Mesh(saddleShellGeo, shadedMat);
    saddleMesh.rotation.x = -Math.PI * 0.5;
    saddleMesh.position.set(0, 0.24, -0.18);
    this.houndChest.add(saddleMesh);

    // Sculpted gilded saddle pommel arch (front)
    const pommelGeo = trackGeo(buildCurvedPlateGeo(0.28, 0.15, 0.055, 0.026, EMBER_GOLD, EMBER_RIM, {
      taperBot: 1.08, flareOut: 0.01, notchBot: 0.0,
    }));
    const pommel = new THREE.Mesh(pommelGeo, shadedMat);
    pommel.position.set(0, 0.36, -0.34);
    pommel.rotation.set(-0.28, Math.PI, 0);
    const pommelHornGeo = trackGeo(buildCurvedHornGeo(0.12, 0.028, 0, -0.01, -0.04, 5, 5, EMBER_GOLD, EMBER_RIM));
    const pommelHorn = new THREE.Mesh(pommelHornGeo, shadedMat);
    pommelHorn.position.set(0, 0.34, -0.37);
    pommelHorn.rotation.x = -0.18;
    this.houndChest.add(pommel, pommelHorn);

    // Sculpted war-saddle cantle backrest (rear)
    const cantleGeo = trackGeo(buildCurvedPlateGeo(0.34, 0.18, 0.065, 0.028, EMBER_GOLD, EMBER_RIM, {
      taperBot: 1.04, flareOut: 0.01, notchBot: 0.015,
    }));
    const cantle = new THREE.Mesh(cantleGeo, shadedMat);
    cantle.position.set(0, 0.37, 0.10);
    cantle.rotation.set(0.28, 0, 0);
    this.houndChest.add(cantle);

    // Sleek contoured side stirrup fenders + forged gold stirrup loops
    const fenderGeo = trackGeo(buildCurvedPlateGeo(0.20, 0.22, 0.036, 0.020, LEATHER_ASH, EMBER_RIM, {
      taperBot: 0.68, flareOut: 0.01, notchBot: 0.02,
    }));
    const stirrupLoopGeo = trackGeo(new THREE.TorusGeometry(0.055, 0.012, 6, 14));
    bakeSculptedGeo(stirrupLoopGeo, EMBER_GOLD, EMBER_RIM, { metallicSpec: 0.40 });
    const girthStrapGeo = trackGeo(buildCurvedStrapGeo(
      [-0.31, 0.18, -0.14], [0, -0.26, -0.14], [0.31, 0.18, -0.14],
      0.028, 0.016, 10, 6, EMBER_GOLD, EMBER_RIM, 0.34,
    ));
    this.houndChest.add(new THREE.Mesh(girthStrapGeo, shadedMat));

    for (const side of [-1, 1] as const) {
      const fender = new THREE.Mesh(fenderGeo, shadedMat);
      fender.position.set(side * 0.31, 0.18, -0.12);
      fender.rotation.set(0.04, side * Math.PI * 0.5, side * 0.10);
      const stirrup = new THREE.Mesh(stirrupLoopGeo, shadedMat);
      stirrup.position.set(side * 0.34, -0.08, -0.10);
      stirrup.rotation.y = Math.PI * 0.5;
      this.houndChest.add(fender, stirrup);
    }

    // Sleek contoured forged ember-gold shoulder pauldrons (hugging deltoid contour, zero boxy overhang)
    const pauldronUpperGeo = trackGeo(buildCurvedPlateGeo(0.26, 0.18, 0.055, 0.026, EMBER_GOLD, EMBER_RIM, {
      taperBot: 0.62, flareOut: 0.02, notchBot: 0.025,
    }));
    const pauldronLowerGeo = trackGeo(buildCurvedPlateGeo(0.20, 0.13, 0.042, 0.022, CHARCOAL, EMBER_RIM, {
      taperBot: 0.58, flareOut: 0.01, notchBot: 0.02,
    }));
    const pauldronSpikeGeo = trackGeo(buildCurvedHornGeo(0.16, 0.026, 0, 0.01, 0.08, 5, 5, EMBER_GOLD, EMBER_RIM));
    for (const side of [-1, 1] as const) {
      const pTop = new THREE.Mesh(pauldronUpperGeo, shadedMat);
      pTop.position.set(side * 0.30, 0.21, -0.35);
      pTop.rotation.set(0.08, side * Math.PI * 0.5, side * 0.22);
      const pBot = new THREE.Mesh(pauldronLowerGeo, shadedMat);
      pBot.position.set(side * 0.31, 0.08, -0.34);
      pBot.rotation.set(0.06, side * Math.PI * 0.5, side * 0.14);
      const pSpike = new THREE.Mesh(pauldronSpikeGeo, shadedMat);
      pSpike.position.set(side * 0.32, 0.22, -0.35);
      pSpike.rotation.set(0.32, side * 0.22, -side * 0.48);
      this.houndChest.add(pTop, pBot, pSpike);
    }

    // Sleek Armored Gorget Collar wrapping tightly around the neck-chest junction (leaves chest furnace visible)
    const gorgetGeo = trackGeo(buildCurvedPlateGeo(0.30, 0.12, 0.062, 0.024, EMBER_GOLD, EMBER_RIM, {
      taperBot: 0.88, flareOut: 0.02, notchBot: 0.02,
    }));
    const gorgetFront = new THREE.Mesh(gorgetGeo, shadedMat);
    gorgetFront.position.set(0, 0.12, -0.56);
    gorgetFront.rotation.set(-0.46, Math.PI, 0);
    const gorgetRimGeo = trackGeo(buildCurvedStrapGeo(
      [-0.22, 0.22, -0.52], [0, 0.31, -0.46], [0.22, 0.22, -0.52],
      0.026, 0.020, 8, 6, EMBER_GOLD, EMBER_RIM, 0.38,
    ));
    this.houndChest.add(gorgetFront, new THREE.Mesh(gorgetRimGeo, shadedMat));

    // Contoured armored haunch flank plates
    const flankPlateGeo = trackGeo(buildCurvedPlateGeo(0.22, 0.18, 0.044, 0.022, CHARCOAL, EMBER_RIM, {
      taperBot: 0.66, flareOut: 0.01, notchBot: 0.02,
    }));
    for (const side of [-1, 1] as const) {
      const flank = new THREE.Mesh(flankPlateGeo, shadedMat);
      flank.position.set(side * 0.25, 0.17, 0.32);
      flank.rotation.set(0.06, side * Math.PI * 0.5, side * 0.18);
      this.houndHaunch.add(flank);
    }

    // Glowing molten chest furnace vents (NormalBlending, HDR <= 1.8)
    const furnaceVentGeo = trackGeo(buildHorizontalLoftGeo([
      { z: 0.085, rx: 0.022, ry: 0.018 },
      { z: 0.0, rx: 0.042, ry: 0.032, topCrest: 0.01 },
      { z: -0.085, rx: 0.018, ry: 0.015 },
    ], 6, EMBER_GOLD, EMBER_RIM, { bakeColor: false }));

    for (const side of [-1, 1] as const) {
      for (let v = 0; v < 3; v++) {
        const chestVent = new THREE.Mesh(furnaceVentGeo, this.houndEmberMat);
        chestVent.position.set(side * (0.30 - v * 0.02), -0.02 - v * 0.025, -0.44 + v * 0.13);
        chestVent.rotation.set(0.24, side * 0.32, side * 0.45);
        this.houndChest.add(chestVent);
      }
    }
    const chestFurnaceCoreGeo = trackGeo(buildHorizontalLoftGeo([
      { z: 0.08, rx: 0.10, ry: 0.08 },
      { z: 0.0, rx: 0.14, ry: 0.11, botCrest: 0.03 },
      { z: -0.09, rx: 0.07, ry: 0.06 },
    ], 6, EMBER_GOLD, EMBER_RIM, { bakeColor: false }));
    const chestCore = new THREE.Mesh(chestFurnaceCoreGeo, this.houndEmberMat);
    chestCore.position.set(0, -0.06, -0.53);
    this.houndChest.add(chestCore);

    // Dorsal magma spine vents along chest & haunch ridge
    for (let v = 0; v < 3; v++) {
      const spineVent = new THREE.Mesh(furnaceVentGeo, this.houndEmberMat);
      spineVent.position.set(0, 0.32 - v * 0.014, -0.44 + v * 0.22);
      spineVent.rotation.x = -0.22;
      spineVent.scale.set(1.22, 1.0, 1.12);
      this.houndChest.add(spineVent);
    }
    const rearVent = new THREE.Mesh(furnaceVentGeo, this.houndEmberMat);
    rearVent.position.set(0, 0.28, 0.34);
    rearVent.rotation.x = 0.16;
    rearVent.scale.set(1.15, 0.9, 1.1);
    this.houndHaunch.add(rearVent);

    // Articulated Neck + Obsidian Mane Spikes + Bridle Reins
    this.houndNeck.position.set(0, 0.16, -0.55);
    const hNeckGeo = trackGeo(buildHorizontalLoftGeo([
      { z: 0.12, rx: 0.22, ry: 0.20, yOff: -0.02, topCrest: 0.075 },
      { z: -0.04, rx: 0.19, ry: 0.18, yOff: 0.06, topCrest: 0.085 },
      { z: -0.20, rx: 0.16, ry: 0.15, yOff: 0.13, topCrest: 0.055 },
    ], 8, CHARCOAL, EMBER_RIM));
    this.houndNeck.add(new THREE.Mesh(hNeckGeo, shadedMat));

    // Staggered obsidian mane dorsal spikes mounted on articulated flowing mane rig
    this.houndMane.name = 'houndMane';
    this.houndMane.position.set(0, 0.16, -0.02);
    const maneSpikeGeo = trackGeo(buildCurvedHornGeo(0.24, 0.046, 0, -0.02, 0.15, 5, 5, BASALT_DARK, EMBER_RIM));
    const maneEmberBladeGeo = trackGeo(buildFeatherBladeGeo(0.22, 0.052, 0.018, 0, -0.03, EMBER_GOLD, EMBER_RIM, false));
    for (let s = 0; s < 5; s++) {
      const spike = new THREE.Mesh(maneSpikeGeo, shadedMat);
      const lat = s % 2 === 0 ? 0 : (s === 1 ? -0.065 : 0.065);
      spike.position.set(lat, 0.04 - s * 0.032, -0.10 + s * 0.065);
      spike.rotation.set(0.42 + s * 0.09, 0, -lat * 2.4);
      spike.scale.setScalar(1.04 - s * 0.06);
      this.houndMane.add(spike);
      if (s === 1 || s === 3) {
        const emberTuft = new THREE.Mesh(maneEmberBladeGeo, this.houndEmberMat);
        emberTuft.position.set(lat * 0.6, 0.05 - s * 0.028, -0.06 + s * 0.06);
        emberTuft.rotation.set(0.32, 0, -lat * 1.8);
        this.houndMane.add(emberTuft);
      }
    }
    this.houndNeck.add(this.houndMane);

    // Swept leather/gold bridle reins running from head cheek-rings back along neck to saddle pommel
    for (const side of [-1, 1] as const) {
      const reinGeo = trackGeo(buildCurvedStrapGeo(
        [side * 0.14, 0.15, -0.18],
        [side * 0.24, 0.14, 0.02],
        [side * 0.16, 0.22, 0.22],
        0.015, 0.012, 8, 5, EMBER_GOLD, EMBER_RIM, 0.36,
      ));
      this.houndNeck.add(new THREE.Mesh(reinGeo, shadedMat));
    }

    // Articulated Head: Angular Obsidian Wolf Cranium + Skull Bridle Straps + Cheek-Guards + Dorsal Bone-Horns
    this.houndHead.position.set(0, 0.16, -0.18);
    const hSkullGeo = trackGeo(buildHorizontalLoftGeo([
      { z: 0.14, rx: 0.17, ry: 0.15, yOff: 0.02, topCrest: 0.055, sideFlare: 0.16 },
      { z: 0.0, rx: 0.21, ry: 0.16, yOff: 0.03, topCrest: 0.075, sideFlare: 0.22 },
      { z: -0.16, rx: 0.16, ry: 0.13, yOff: 0.01, topCrest: 0.05, sideFlare: 0.16 },
      { z: -0.28, rx: 0.11, ry: 0.09, yOff: -0.01, topCrest: 0.03 },
    ], 8, CHARCOAL, EMBER_RIM, { metallicSpec: 0.30 }));
    const hMuzzleGeo = trackGeo(buildHorizontalLoftGeo([
      { z: -0.14, rx: 0.12, ry: 0.09, yOff: 0.01, topCrest: 0.03, sideFlare: 0.12 },
      { z: -0.30, rx: 0.095, ry: 0.072, yOff: -0.005, topCrest: 0.025 },
      { z: -0.44, rx: 0.068, ry: 0.052, yOff: -0.015, topCrest: 0.018 },
      { z: -0.49, rx: 0.038, ry: 0.032, yOff: -0.022 },
    ], 6, BASALT_DARK, EMBER_RIM, { metallicSpec: 0.28 }));
    this.houndHead.add(new THREE.Mesh(hSkullGeo, shadedMat), new THREE.Mesh(hMuzzleGeo, shadedMat));

    // Sculpted armored chamfron plate + skull bridle straps (brow-band + noseband + cheek-guards)
    const chamfronGeo = trackGeo(buildHorizontalLoftGeo([
      { z: -0.04, rx: 0.135, ry: 0.036, yOff: 0.155, topCrest: 0.028 },
      { z: -0.18, rx: 0.105, ry: 0.032, yOff: 0.118, topCrest: 0.032, sideFlare: 0.14 },
      { z: -0.34, rx: 0.068, ry: 0.024, yOff: 0.068, topCrest: 0.024 },
      { z: -0.45, rx: 0.024, ry: 0.014, yOff: 0.032, topCrest: 0.012 },
    ], 6, EMBER_GOLD, EMBER_RIM, { metallicSpec: 0.42 }));
    const chamfronCrestGeo = trackGeo(buildBeveledFinGeo(0.24, 0.062, 0.024, 0.08, EMBER_GOLD, EMBER_RIM));
    const chamfronCrest = new THREE.Mesh(chamfronCrestGeo, shadedMat);
    chamfronCrest.position.set(0, 0.15, -0.18);
    chamfronCrest.rotation.x = 0.24;
    const browStrapGeo = trackGeo(buildCurvedStrapGeo(
      [-0.17, 0.08, -0.12], [0, 0.18, -0.14], [0.17, 0.08, -0.12],
      0.018, 0.014, 8, 5, EMBER_GOLD, EMBER_RIM, 0.40,
    ));
    const noseStrapGeo = trackGeo(buildCurvedStrapGeo(
      [-0.10, -0.01, -0.32], [0, 0.09, -0.34], [0.10, -0.01, -0.32],
      0.016, 0.013, 8, 5, EMBER_GOLD, EMBER_RIM, 0.40,
    ));
    const cheekGuardGeo = trackGeo(buildCurvedPlateGeo(0.15, 0.095, 0.024, 0.016, EMBER_GOLD, EMBER_RIM, {
      taperBot: 0.68, flareOut: 0.01, notchBot: 0.01,
    }));
    this.houndHead.add(
      new THREE.Mesh(chamfronGeo, shadedMat),
      chamfronCrest,
      new THREE.Mesh(browStrapGeo, shadedMat),
      new THREE.Mesh(noseStrapGeo, shadedMat),
    );
    for (const side of [-1, 1] as const) {
      const cheek = new THREE.Mesh(cheekGuardGeo, shadedMat);
      cheek.position.set(side * 0.175, 0.02, -0.12);
      cheek.rotation.set(0.14, side * Math.PI * 0.46, side * 0.18);
      const sideStrap = trackGeo(buildCurvedStrapGeo(
        [side * 0.10, 0.01, -0.32],
        [side * 0.16, 0.04, -0.16],
        [side * 0.16, 0.09, 0.02],
        0.014, 0.012, 6, 5, EMBER_GOLD, EMBER_RIM, 0.36,
      ));
      this.houndHead.add(cheek, new THREE.Mesh(sideStrap, shadedMat));
    }

    // Articulated lower jaw with forged gold chin-guard & ivory bone fangs
    this.houndJaw.position.set(0, -0.06, -0.14);
    const hJawGeo = trackGeo(buildHorizontalLoftGeo([
      { z: 0.02, rx: 0.10, ry: 0.048, yOff: 0 },
      { z: -0.16, rx: 0.082, ry: 0.042, yOff: -0.01, botCrest: 0.022 },
      { z: -0.29, rx: 0.052, ry: 0.032, yOff: -0.005 },
    ], 6, EMBER_GOLD, EMBER_RIM, { metallicSpec: 0.36 }));
    const fangGeo = trackGeo(buildCurvedHornGeo(0.088, 0.018, 0, -0.01, -0.02, 4, 5, BONE_ASH, EMBER_RIM));
    const fangL = new THREE.Mesh(fangGeo, shadedMat);
    fangL.position.set(-0.055, 0.015, -0.22);
    const fangR = new THREE.Mesh(fangGeo, shadedMat);
    fangR.position.set(0.055, 0.015, -0.22);
    this.houndJaw.add(new THREE.Mesh(hJawGeo, shadedMat), fangL, fangR);
    this.houndHead.add(this.houndJaw);

    // Curved dorsal bone-horns sweeping back from the obsidian wolf brow
    const hornLGeo = trackGeo(buildCurvedHornGeo(0.48, 0.058, -0.18, 0.04, 0.28, 7, 6, BONE_ASH, EMBER_RIM));
    const hornRGeo = trackGeo(buildCurvedHornGeo(0.48, 0.058, 0.18, 0.04, 0.28, 7, 6, BONE_ASH, EMBER_RIM));
    const hornL = new THREE.Mesh(hornLGeo, shadedMat);
    hornL.position.set(-0.11, 0.14, -0.04);
    hornL.rotation.set(0.46, 0, 0.18);
    const hornR = new THREE.Mesh(hornRGeo, shadedMat);
    hornR.position.set(0.11, 0.14, -0.04);
    hornR.rotation.set(0.46, 0, -0.18);

    // Articulated swept obsidian predator ears (`houndEarL`, `houndEarR`) that perk at idle & pin back on gallop/leap
    const earGeo = trackGeo(buildCurvedHornGeo(0.22, 0.052, 0, 0, 0.085, 5, 4, CHARCOAL, EMBER_RIM));
    const earTrimGeo = trackGeo(buildCurvedHornGeo(0.15, 0.022, 0, 0, 0.055, 4, 4, EMBER_GOLD, EMBER_RIM));
    this.houndEarL.name = 'houndEarL';
    this.houndEarL.position.set(-0.15, 0.12, 0.04);
    this.houndEarL.rotation.set(0.28, 0, 0.36);
    const earTrimL = new THREE.Mesh(earTrimGeo, shadedMat);
    earTrimL.position.set(0.012, 0.02, -0.014);
    this.houndEarL.add(new THREE.Mesh(earGeo, shadedMat), earTrimL);

    this.houndEarR.name = 'houndEarR';
    this.houndEarR.position.set(0.15, 0.12, 0.04);
    this.houndEarR.rotation.set(0.28, 0, -0.36);
    const earTrimR = new THREE.Mesh(earTrimGeo, shadedMat);
    earTrimR.position.set(-0.012, 0.02, -0.014);
    this.houndEarR.add(new THREE.Mesh(earGeo, shadedMat), earTrimR);

    // Glowing amber-molten eye slits (NormalBlending, HDR <= 1.8)
    const visorEyeGeo = trackGeo(buildHorizontalLoftGeo([
      { z: 0.06, rx: 0.014, ry: 0.012 },
      { z: 0.0, rx: 0.028, ry: 0.022 },
      { z: -0.07, rx: 0.010, ry: 0.010 },
    ], 5, EMBER_GOLD, EMBER_RIM, { bakeColor: false }));
    const eyeL = new THREE.Mesh(visorEyeGeo, this.houndEmberMat);
    eyeL.position.set(-0.145, 0.065, -0.16);
    eyeL.rotation.set(-0.14, 0.36, -0.22);
    const eyeR = new THREE.Mesh(visorEyeGeo, this.houndEmberMat);
    eyeR.position.set(0.145, 0.065, -0.16);
    eyeR.rotation.set(-0.14, -0.36, 0.22);

    this.houndHead.add(hornL, hornR, this.houndEarL, this.houndEarR, eyeL, eyeR);
    this.houndNeck.add(this.houndHead);
    this.houndChest.add(this.houndNeck);

    // Sleek sculpted flank ember slipstream vanes (`houndDashWake`) + live shoulder-haunch wake trail anchors
    this.houndDashWake.name = 'houndDashWake';
    this.houndDashWake.position.set(0, 0.10, -0.24);
    const houndWakeVaneLGeo = trackGeo(buildEnergyVaneWakeGeo(0.16, 0.96, -0.38, 0.04));
    const houndWakeVaneRGeo = trackGeo(buildEnergyVaneWakeGeo(0.16, 0.96, 0.38, 0.04));
    const houndWakeFinL = new THREE.Mesh(houndWakeVaneLGeo, this.houndWakeMat);
    houndWakeFinL.rotation.z = -0.32;
    const houndWakeFinR = new THREE.Mesh(houndWakeVaneRGeo, this.houndWakeMat);
    houndWakeFinR.rotation.z = 0.32;
    this.houndDashWake.add(houndWakeFinL, houndWakeFinR);
    this.houndDashWake.visible = false;
    this.houndChest.add(this.houndDashWake);

    this.houndWakeLBase.position.set(-0.34, 0.18, -0.34);
    this.houndWakeLTip.position.set(-0.46, 0.04, -0.22);
    this.houndWakeRBase.position.set(0.34, 0.18, -0.34);
    this.houndWakeRTip.position.set(0.46, 0.04, -0.22);
    this.houndChest.add(this.houndWakeLBase, this.houndWakeLTip, this.houndWakeRBase, this.houndWakeRTip);

    // 4 True 4-Joint Articulated Legs:
    // hip/shoulder (`legFL`..`legBR`) -> `*_thigh` -> `*_knee` -> `*_shin` -> `*_paw`
    const socketCapGeo = trackGeo(buildLoftedArmorGeo([
      { y: -0.05, rx: 0.105, rz: 0.118, frontCrest: 0.016 },
      { y: 0.01, rx: 0.118, rz: 0.132, frontCrest: 0.022, sideFlare: 0.10 },
      { y: 0.06, rx: 0.088, rz: 0.098 },
    ], 6, CHARCOAL, EMBER_RIM));

    const frontThighGeo = trackGeo(buildLoftedArmorGeo([
      { y: -0.26, rx: 0.062, rz: 0.072, zOff: 0.01 },
      { y: -0.18, rx: 0.080, rz: 0.092, frontCrest: 0.018 },
      { y: -0.08, rx: 0.098, rz: 0.118, frontCrest: 0.024, sideFlare: 0.12 },
      { y: 0.02, rx: 0.106, rz: 0.124, frontCrest: 0.018 },
    ], 6, CHARCOAL, EMBER_RIM));

    const hindThighGeo = trackGeo(buildLoftedArmorGeo([
      { y: -0.26, rx: 0.064, rz: 0.078, zOff: 0.02 },
      { y: -0.16, rx: 0.092, rz: 0.122, frontCrest: 0.026, backCrest: 0.024 },
      { y: -0.05, rx: 0.112, rz: 0.154, frontCrest: 0.024, backCrest: 0.034, sideFlare: 0.14 },
      { y: 0.04, rx: 0.102, rz: 0.132 },
    ], 6, CHARCOAL, EMBER_RIM));

    const kneeCapGeo = trackGeo(buildLoftedArmorGeo([
      { y: -0.04, rx: 0.062, rz: 0.072 },
      { y: 0.0, rx: 0.074, rz: 0.084, frontCrest: 0.020, backCrest: 0.016 },
      { y: 0.04, rx: 0.064, rz: 0.074 },
    ], 6, BASALT_DARK, EMBER_RIM));

    const lowerShinGeo = trackGeo(buildLoftedArmorGeo([
      { y: -0.25, rx: 0.048, rz: 0.056 },
      { y: -0.15, rx: 0.058, rz: 0.070, frontCrest: 0.018 },
      { y: -0.05, rx: 0.072, rz: 0.084, frontCrest: 0.022 },
      { y: 0.02, rx: 0.066, rz: 0.076 },
    ], 6, BASALT_DARK, EMBER_RIM));

    const fetlockCuffGeo = trackGeo(buildLoftedArmorGeo([
      { y: -0.22, rx: 0.062, rz: 0.068 },
      { y: -0.17, rx: 0.078, rz: 0.086, frontCrest: 0.020, sideFlare: 0.14 },
      { y: -0.12, rx: 0.060, rz: 0.066 },
    ], 6, EMBER_GOLD, EMBER_RIM, { metallicSpec: 0.38 }));

    const kneeCopGeo = trackGeo(buildCurvedPlateGeo(0.14, 0.12, 0.05, 0.025, EMBER_GOLD, EMBER_RIM, {
      taperBot: 0.65, flareOut: 0.10, notchBot: 0.02,
    }));
    const hockSpurGeo = trackGeo(buildCurvedHornGeo(0.13, 0.024, 0, -0.01, 0.06, 4, 5, EMBER_GOLD, EMBER_RIM));

    const pawGeo = trackGeo(buildHorizontalLoftGeo([
      { z: 0.08, rx: 0.065, ry: 0.046, yOff: -0.02 },
      { z: -0.03, rx: 0.090, ry: 0.054, yOff: -0.025, topCrest: 0.022, sideFlare: 0.14 },
      { z: -0.14, rx: 0.078, ry: 0.038, yOff: -0.032 },
      { z: -0.18, rx: 0.042, ry: 0.022, yOff: -0.036 },
    ], 6, BASALT_DARK, EMBER_RIM));

    const houndClawGeo = trackGeo(buildCurvedHornGeo(0.088, 0.016, 0, -0.03, -0.05, 4, 4, EMBER_GOLD, EMBER_RIM));

    const buildHoundLeg = (
      parent: THREE.Group,
      hip: THREE.Group,
      name: string,
      lx: number,
      ly: number,
      lz: number,
      isFront: boolean,
      side: -1 | 1,
    ): HoundLegRig => {
      hip.name = name;
      hip.position.set(lx, ly, lz);
      hip.add(new THREE.Mesh(socketCapGeo, shadedMat));

      const thigh = new THREE.Group();
      thigh.name = `${name}_thigh`;
      thigh.position.set(0, -0.02, 0);
      thigh.add(new THREE.Mesh(isFront ? frontThighGeo : hindThighGeo, shadedMat));

      const knee = new THREE.Group();
      knee.name = `${name}_knee`;
      knee.position.set(0, -0.25, isFront ? 0.01 : 0.028);
      knee.add(new THREE.Mesh(kneeCapGeo, shadedMat));

      const cop = new THREE.Mesh(kneeCopGeo, shadedMat);
      cop.position.set(0, 0.05, isFront ? -0.072 : 0.072);
      cop.rotation.y = isFront ? Math.PI : 0;
      knee.add(cop);
      if (!isFront) {
        const spur = new THREE.Mesh(hockSpurGeo, shadedMat);
        spur.position.set(0, 0.01, 0.075);
        spur.rotation.x = 0.72;
        knee.add(spur);
      }

      const shin = new THREE.Group();
      shin.name = `${name}_shin`;
      shin.position.set(0, -0.02, 0);
      shin.add(new THREE.Mesh(lowerShinGeo, shadedMat), new THREE.Mesh(fetlockCuffGeo, shadedMat));

      const paw = new THREE.Group();
      paw.name = `${name}_paw`;
      paw.position.set(0, -0.24, 0.0);
      paw.add(new THREE.Mesh(pawGeo, shadedMat));
      for (let c = -1; c <= 1; c++) {
        const claw = new THREE.Mesh(houndClawGeo, shadedMat);
        claw.position.set(c * 0.042, -0.03, -0.14);
        claw.rotation.set(-Math.PI * 0.42, c * 0.12, 0);
        paw.add(claw);
      }

      shin.add(paw);
      knee.add(shin);
      thigh.add(knee);
      hip.add(thigh);
      parent.add(hip);
      return { hip, thigh, knee, shin, paw, isFront, side };
    };

    const rigFL = buildHoundLeg(this.houndChest, this.legFL, 'legFL', -0.28, -0.04, -0.34, true, -1);
    const rigFR = buildHoundLeg(this.houndChest, this.legFR, 'legFR', 0.28, -0.04, -0.34, true, 1);
    const rigBL = buildHoundLeg(this.houndHaunch, this.legBL, 'legBL', -0.26, -0.03, 0.34, false, -1);
    const rigBR = buildHoundLeg(this.houndHaunch, this.legBR, 'legBR', 0.26, -0.03, 0.34, false, 1);
    this.houndLegRigs = [rigFL, rigFR, rigBL, rigBR];

    // 4-Segment Flowing Whip Tail (`houndTail` -> `houndTail2` -> `houndTail3` -> `houndTail4`)
    // Sculpted basalt armor plates + dark-core / crisp NormalBlending HDR <= 1.8 ember-crest plumes
    this.houndTail.name = 'houndTail';
    this.houndTail.position.set(0, 0.15, 0.55);
    const tailSeg1Geo = trackGeo(buildHorizontalLoftGeo([
      { z: 0.22, rx: 0.076, ry: 0.080, yOff: 0.035, topCrest: 0.032 },
      { z: 0.10, rx: 0.072, ry: 0.074, yOff: 0.018, topCrest: 0.028 },
      { z: 0.0, rx: 0.062, ry: 0.064, yOff: 0 },
    ], 6, CHARCOAL, EMBER_RIM));
    const tailArmorPlateGeo = trackGeo(buildCurvedPlateGeo(0.14, 0.16, 0.042, 0.022, EMBER_GOLD, EMBER_RIM, {
      taperBot: 0.72, flareOut: 0.10, notchBot: 0.02,
    }));
    const tPlate1 = new THREE.Mesh(tailArmorPlateGeo, shadedMat);
    tPlate1.rotation.x = -Math.PI * 0.52;
    tPlate1.position.set(0, 0.09, 0.04);
    this.houndTail.add(new THREE.Mesh(tailSeg1Geo, shadedMat), tPlate1);

    this.houndTail2.name = 'houndTail2';
    this.houndTail2.position.set(0, 0.035, 0.21);
    const tailSeg2Geo = trackGeo(buildHorizontalLoftGeo([
      { z: 0.23, rx: 0.082, ry: 0.088, yOff: 0.025, topCrest: 0.040, sideFlare: 0.14 },
      { z: 0.11, rx: 0.098, ry: 0.104, yOff: 0.018, topCrest: 0.046, sideFlare: 0.18 },
      { z: 0.0, rx: 0.070, ry: 0.074, yOff: 0 },
    ], 7, BASALT_DARK, EMBER_RIM));
    const tailCrestBladeGeo = trackGeo(buildFeatherBladeGeo(0.26, 0.076, 0.024, 0, -0.04, EMBER_GOLD, EMBER_RIM, false));
    const tCrest2 = new THREE.Mesh(tailCrestBladeGeo, this.houndEmberMat);
    tCrest2.position.set(0, 0.085, 0.02);
    tCrest2.rotation.x = 0.24;
    this.houndTail2.add(new THREE.Mesh(tailSeg2Geo, shadedMat), tCrest2);
    this.houndTail.add(this.houndTail2);

    this.houndTail3.name = 'houndTail3';
    this.houndTail3.position.set(0, 0.025, 0.22);
    const tailSeg3Geo = trackGeo(buildHorizontalLoftGeo([
      { z: 0.24, rx: 0.068, ry: 0.076, yOff: 0.030, topCrest: 0.036, sideFlare: 0.16 },
      { z: 0.11, rx: 0.088, ry: 0.094, yOff: 0.020, topCrest: 0.042, sideFlare: 0.18 },
      { z: 0.0, rx: 0.066, ry: 0.070, yOff: 0 },
    ], 7, BASALT_DARK, EMBER_RIM));
    const tCrest3 = new THREE.Mesh(tailCrestBladeGeo, this.houndEmberMat);
    tCrest3.position.set(0, 0.078, 0.02);
    tCrest3.rotation.x = 0.28;
    tCrest3.scale.set(1.12, 1.10, 1.12);
    this.houndTail3.add(new THREE.Mesh(tailSeg3Geo, shadedMat), tCrest3);
    this.houndTail2.add(this.houndTail3);

    this.houndTail4.name = 'houndTail4';
    this.houndTail4.position.set(0, 0.03, 0.23);
    // Dark obsidian core spine inside the flaming brush so NormalBlending flame reads razor-sharp in daylight
    const tailDarkCoreGeo = trackGeo(buildHorizontalLoftGeo([
      { z: 0.26, rx: 0.016, ry: 0.020, yOff: 0.06 },
      { z: 0.13, rx: 0.056, ry: 0.066, yOff: 0.03, topCrest: 0.025 },
      { z: 0.0, rx: 0.052, ry: 0.056, yOff: 0 },
    ], 6, BASALT_DARK, EMBER_RIM));
    const tailBrushGeo = trackGeo(buildHorizontalLoftGeo([
      { z: 0.38, rx: 0.010, ry: 0.014, yOff: 0.095 },
      { z: 0.24, rx: 0.080, ry: 0.098, yOff: 0.055, topCrest: 0.048, sideFlare: 0.24 },
      { z: 0.10, rx: 0.104, ry: 0.114, yOff: 0.022, topCrest: 0.050, sideFlare: 0.20 },
      { z: 0.0, rx: 0.062, ry: 0.066, yOff: 0 },
    ], 7, EMBER_GOLD, EMBER_RIM, { bakeColor: false }));
    this.houndFlameTip = new THREE.Mesh(tailBrushGeo, this.houndFlameMat);
    const tailCrest4 = new THREE.Mesh(tailCrestBladeGeo, this.houndEmberMat);
    tailCrest4.position.set(0, 0.06, 0.04);
    tailCrest4.rotation.x = 0.24;
    tailCrest4.scale.set(1.18, 1.15, 1.32);
    this.houndTail4.add(new THREE.Mesh(tailDarkCoreGeo, shadedMat), tailCrest4, this.houndFlameTip);
    this.houndTail3.add(this.houndTail4);
    this.houndHaunch.add(this.houndTail);

    this.houndBody.add(this.houndChest, this.houndHaunch);
    this.houndGroup.add(this.houndBody);

    // =========================================================================
    // 2. SKY-STRIDER RAPTOR (`cloud_strider_bridle`) — Sculpted Storm-Raptor
    // =========================================================================
    this.striderGroup.name = 'cloud_strider_bridle';
    this.striderGroup.visible = false;

    const AZURE: RGB = [0.065, 0.25, 0.58];
    const AZURE_DEEP: RGB = [0.032, 0.11, 0.32];
    const IVORY: RGB = [0.84, 0.82, 0.76];
    const GOLD_BEAK: RGB = [0.64, 0.42, 0.10];
    const SKY_RIM: RGB = [0.18, 0.50, 0.82];

    this.striderCyanMat = trackMat(new THREE.MeshBasicMaterial({
      toneMapped: false,
      blending: THREE.NormalBlending,
    }));
    setClampedRGB(this.striderCyanMat.color, 0.44, 1.38, 1.76, MAX_HDR);

    this.striderFeatherGlowMat = trackMat(new THREE.MeshBasicMaterial({
      toneMapped: false,
      transparent: true,
      opacity: 0.88,
      blending: THREE.NormalBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    }));
    setClampedRGB(this.striderFeatherGlowMat.color, 0.48, 1.46, 1.78, MAX_HDR);

    this.striderWakeMat = trackMat(new THREE.MeshBasicMaterial({
      vertexColors: true,
      toneMapped: false,
      transparent: true,
      opacity: 0.0,
      blending: THREE.NormalBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    }));
    setClampedRGB(this.striderWakeMat.color, 0.44, 1.44, 1.76, MAX_HDR);

    this.striderBody.position.set(0, 0.80, 0);

    // Sleek aerodynamic azure-ivory storm-raptor torso (8 rings, 8 sides)
    const strTorsoGeo = trackGeo(buildHorizontalLoftGeo([
      { z: 0.54, rx: 0.11, ry: 0.08, yOff: 0.075, topCrest: 0.025 },
      { z: 0.38, rx: 0.21, ry: 0.15, yOff: 0.06, topCrest: 0.045, sideFlare: 0.10 },
      { z: 0.18, rx: 0.27, ry: 0.21, yOff: 0.04, topCrest: 0.055, botCrest: 0.065, sideFlare: 0.12 },
      { z: -0.06, rx: 0.29, ry: 0.24, yOff: 0.02, topCrest: 0.065, botCrest: 0.105, sideFlare: 0.14 },
      { z: -0.28, rx: 0.24, ry: 0.22, yOff: 0.02, topCrest: 0.048, botCrest: 0.115, sideFlare: 0.09 },
      { z: -0.44, rx: 0.16, ry: 0.16, yOff: 0.065, topCrest: 0.025, botCrest: 0.045 },
      { z: -0.52, rx: 0.12, ry: 0.12, yOff: 0.10 },
    ], 8, AZURE, SKY_RIM, { metallicSpec: 0.26 }));

    // Sculpted ivory aerodynamic sternum keel breastplate
    const strBreastGeo = trackGeo(buildHorizontalLoftGeo([
      { z: 0.12, rx: 0.16, ry: 0.09, yOff: -0.10, botCrest: 0.055 },
      { z: -0.12, rx: 0.22, ry: 0.13, yOff: -0.12, botCrest: 0.095 },
      { z: -0.34, rx: 0.19, ry: 0.12, yOff: -0.09, botCrest: 0.085 },
      { z: -0.46, rx: 0.11, ry: 0.08, yOff: -0.02 },
    ], 6, IVORY, SKY_RIM, { metallicSpec: 0.18 }));

    // Gilded curved avian war-saddle + cantle + pommel
    const strSaddleGeo = trackGeo(buildCurvedPlateGeo(0.40, 0.38, 0.065, 0.026, GOLD_BEAK, SKY_RIM, {
      taperBot: 0.84, flareOut: 0.01, notchBot: 0.02,
    }));
    const sSaddle = new THREE.Mesh(strSaddleGeo, shadedMat);
    sSaddle.rotation.x = -Math.PI * 0.5;
    sSaddle.position.set(0, 0.23, -0.10);

    const strCantleGeo = trackGeo(buildCurvedPlateGeo(0.30, 0.16, 0.055, 0.024, GOLD_BEAK, SKY_RIM, {
      taperBot: 1.02, flareOut: 0.01, notchBot: 0.015,
    }));
    const sCantle = new THREE.Mesh(strCantleGeo, shadedMat);
    sCantle.position.set(0, 0.34, 0.14);
    sCantle.rotation.set(0.32, 0, 0);

    const strPommelGeo = trackGeo(buildCurvedPlateGeo(0.24, 0.13, 0.048, 0.022, GOLD_BEAK, SKY_RIM, {
      taperBot: 1.06, flareOut: 0.01, notchBot: 0.0,
    }));
    const sPommel = new THREE.Mesh(strPommelGeo, shadedMat);
    sPommel.position.set(0, 0.32, -0.27);
    sPommel.rotation.set(-0.30, Math.PI, 0);

    // Gilded war-saddle side stirrup fenders, girth strap, and forged stirrup loops
    const strFenderGeo = trackGeo(buildCurvedPlateGeo(0.16, 0.18, 0.032, 0.018, AZURE_DEEP, SKY_RIM, {
      taperBot: 0.66, flareOut: 0.01, notchBot: 0.018,
    }));
    const strStirrupGeo = trackGeo(new THREE.TorusGeometry(0.050, 0.011, 6, 14));
    bakeSculptedGeo(strStirrupGeo, GOLD_BEAK, SKY_RIM, { metallicSpec: 0.40 });
    const strGirthGeo = trackGeo(buildCurvedStrapGeo(
      [-0.26, 0.14, -0.06], [0, -0.22, -0.08], [0.26, 0.14, -0.06],
      0.022, 0.014, 10, 6, GOLD_BEAK, SKY_RIM, 0.36,
    ));
    this.striderBody.add(new THREE.Mesh(strGirthGeo, shadedMat));
    for (const side of [-1, 1] as const) {
      const sFender = new THREE.Mesh(strFenderGeo, shadedMat);
      sFender.position.set(side * 0.25, 0.14, -0.05);
      sFender.rotation.set(0.04, side * Math.PI * 0.5, side * 0.12);
      const sStirrup = new THREE.Mesh(strStirrupGeo, shadedMat);
      sStirrup.position.set(side * 0.28, -0.08, -0.04);
      sStirrup.rotation.y = Math.PI * 0.5;
      this.striderBody.add(sFender, sStirrup);
    }

    // Flank storm-cyan energy trim vanes backed by deep-azure dark-core housing
    const flankBackGeo = trackGeo(buildFeatherBladeGeo(0.44, 0.08, 0.026, 0, 0.01, AZURE_DEEP, SKY_RIM));
    const flankVaneGeo = trackGeo(buildFeatherBladeGeo(0.48, 0.056, 0.020, 0, 0.01, AZURE, SKY_RIM, false));
    for (const side of [-1, 1] as const) {
      const fBack = new THREE.Mesh(flankBackGeo, shadedMat);
      fBack.position.set(side * 0.255, 0.045, -0.22);
      fBack.rotation.set(0.08, side * 0.12, -side * 0.25);
      const fVane = new THREE.Mesh(flankVaneGeo, this.striderCyanMat);
      fVane.position.set(side * 0.27, 0.038, -0.21);
      fVane.rotation.set(0.08, side * 0.12, -side * 0.25);
      this.striderBody.add(fBack, fVane);
    }

    this.striderBody.add(
      new THREE.Mesh(strTorsoGeo, shadedMat),
      new THREE.Mesh(strBreastGeo, shadedMat),
      sSaddle,
      sCantle,
      sPommel,
    );

    // Graceful S-curved Raptor Neck & Head with Bridle Brow-Plate, Cheek-Reins, Curved Feathered Crest Horns & Hooked Gilded Beak
    this.striderNeck.position.set(0, 0.16, -0.40);
    const sNeckGeo = trackGeo(buildLoftedArmorGeo([
      { y: -0.04, rx: 0.145, rz: 0.155, zOff: 0.04, frontCrest: 0.03 },
      { y: 0.08, rx: 0.122, rz: 0.132, zOff: -0.02, frontCrest: 0.03 },
      { y: 0.20, rx: 0.105, rz: 0.115, zOff: -0.06, backCrest: 0.025 },
      { y: 0.32, rx: 0.095, rz: 0.105, zOff: -0.04, backCrest: 0.025 },
      { y: 0.40, rx: 0.092, rz: 0.102, zOff: -0.02 },
    ], 8, IVORY, SKY_RIM));
    const hackleGeo = trackGeo(buildCurvedPlateGeo(0.28, 0.22, 0.09, 0.026, AZURE, SKY_RIM, {
      taperBot: 1.16, flareOut: 0.18, notchBot: 0.05,
    }));
    const hackle = new THREE.Mesh(hackleGeo, shadedMat);
    hackle.position.set(0, 0.14, 0.08);
    hackle.rotation.set(0.32, 0, 0);
    this.striderNeck.add(new THREE.Mesh(sNeckGeo, shadedMat), hackle);

    // Gilded cheek-reins sweeping along the raptor neck from bridle back toward saddle pommel
    for (const side of [-1, 1] as const) {
      const sReinGeo = trackGeo(buildCurvedStrapGeo(
        [side * 0.11, 0.36, -0.08],
        [side * 0.18, 0.24, 0.02],
        [side * 0.14, 0.16, 0.14],
        0.013, 0.011, 8, 5, GOLD_BEAK, SKY_RIM, 0.38,
      ));
      this.striderNeck.add(new THREE.Mesh(sReinGeo, shadedMat));
    }

    this.striderHead.position.set(0, 0.38, -0.04);
    const sSkullGeo = trackGeo(buildHorizontalLoftGeo([
      { z: 0.12, rx: 0.115, ry: 0.105, yOff: 0.02, topCrest: 0.035 },
      { z: -0.02, rx: 0.135, ry: 0.112, yOff: 0.03, topCrest: 0.045, sideFlare: 0.16 },
      { z: -0.15, rx: 0.102, ry: 0.088, yOff: 0.015, topCrest: 0.03 },
      { z: -0.22, rx: 0.068, ry: 0.062, yOff: 0.0 },
    ], 8, AZURE, SKY_RIM, { metallicSpec: 0.26 }));
    this.striderHead.add(new THREE.Mesh(sSkullGeo, shadedMat));

    // Sculpted gilded bridle brow-chamfron + nasal ridge + cheek-guard flanges
    const browPlateGeo = trackGeo(buildCurvedPlateGeo(0.20, 0.12, 0.065, 0.022, GOLD_BEAK, SKY_RIM, {
      taperBot: 0.64, flareOut: 0.10, notchBot: 0.03,
    }));
    const sBrow = new THREE.Mesh(browPlateGeo, shadedMat);
    sBrow.position.set(0, 0.13, -0.14);
    sBrow.rotation.set(-0.56, Math.PI, 0);
    const sChamfronRidgeGeo = trackGeo(buildBeveledFinGeo(0.18, 0.048, 0.020, 0.06, GOLD_BEAK, SKY_RIM));
    const sChamfronRidge = new THREE.Mesh(sChamfronRidgeGeo, shadedMat);
    sChamfronRidge.position.set(0, 0.11, -0.12);
    sChamfronRidge.rotation.x = 0.28;
    const sCheekPlateGeo = trackGeo(buildCurvedPlateGeo(0.11, 0.072, 0.020, 0.014, GOLD_BEAK, SKY_RIM, {
      taperBot: 0.65, flareOut: 0.01, notchBot: 0.01,
    }));
    for (const side of [-1, 1] as const) {
      const sCheek = new THREE.Mesh(sCheekPlateGeo, shadedMat);
      sCheek.position.set(side * 0.118, 0.02, -0.10);
      sCheek.rotation.set(0.12, side * Math.PI * 0.46, side * 0.14);
      this.striderHead.add(sCheek);
    }
    const sCheekStrapGeo = trackGeo(buildCurvedStrapGeo(
      [-0.12, 0.02, -0.14], [0, -0.06, -0.12], [0.12, 0.02, -0.14],
      0.014, 0.011, 8, 5, GOLD_BEAK, SKY_RIM, 0.38,
    ));
    this.striderHead.add(sBrow, sChamfronRidge, new THREE.Mesh(sCheekStrapGeo, shadedMat));

    // Hooked gilded raptor beak with articulated lower beak (`striderJaw`)
    const upperBeakGeo = trackGeo(buildCurvedHornGeo(0.31, 0.066, 0, -0.11, -0.02, 6, 5, GOLD_BEAK, SKY_RIM));
    const upperBeak = new THREE.Mesh(upperBeakGeo, shadedMat);
    upperBeak.position.set(0, 0.02, -0.18);
    upperBeak.rotation.x = -Math.PI * 0.52;

    this.striderJaw.name = 'striderJaw';
    this.striderJaw.position.set(0, -0.025, -0.17);
    const lowerBeakGeo = trackGeo(buildCurvedHornGeo(0.18, 0.040, 0, 0.02, 0, 4, 5, GOLD_BEAK, SKY_RIM));
    const lowerBeak = new THREE.Mesh(lowerBeakGeo, shadedMat);
    lowerBeak.rotation.x = -Math.PI * 0.44;
    this.striderJaw.add(lowerBeak);
    this.striderHead.add(upperBeak, this.striderJaw);

    // Articulated crown crest plumes (`striderCrest`) sweeping back from crown (flares on sprint/leap/landing)
    this.striderCrest.name = 'striderCrest';
    this.striderCrest.position.set(0, 0.10, -0.02);
    const crestCenterGeo = trackGeo(buildCurvedHornGeo(0.46, 0.042, 0, -0.04, 0.25, 7, 5, IVORY, SKY_RIM));
    const crestSideLGeo = trackGeo(buildCurvedHornGeo(0.40, 0.038, -0.15, -0.04, 0.23, 6, 5, AZURE, SKY_RIM));
    const crestSideRGeo = trackGeo(buildCurvedHornGeo(0.40, 0.038, 0.15, -0.04, 0.23, 6, 5, AZURE, SKY_RIM));
    const crestGlowGeo = trackGeo(buildCurvedHornGeo(0.36, 0.022, 0, -0.03, 0.21, 5, 4, AZURE, SKY_RIM));
    crestGlowGeo.deleteAttribute('color');

    const crestC = new THREE.Mesh(crestCenterGeo, shadedMat);
    crestC.position.set(0, 0.01, 0);
    crestC.rotation.x = 0.72;
    const crestL = new THREE.Mesh(crestSideLGeo, shadedMat);
    crestL.position.set(-0.075, -0.01, 0);
    crestL.rotation.set(0.68, 0, 0.24);
    const crestR = new THREE.Mesh(crestSideRGeo, shadedMat);
    crestR.position.set(0.075, -0.01, 0);
    crestR.rotation.set(0.68, 0, -0.24);
    const crestGlow = new THREE.Mesh(crestGlowGeo, this.striderCyanMat);
    crestGlow.position.set(0, 0.045, 0.04);
    crestGlow.rotation.x = 0.78;
    this.striderCrest.add(crestC, crestL, crestR, crestGlow);
    this.striderHead.add(this.striderCrest);

    // Fierce glowing cyan raptor eyes (NormalBlending, HDR <= 1.8)
    const sEyeGeo = trackGeo(buildHorizontalLoftGeo([
      { z: 0.045, rx: 0.012, ry: 0.012 },
      { z: 0.0, rx: 0.024, ry: 0.020 },
      { z: -0.055, rx: 0.010, ry: 0.008 },
    ], 5, IVORY, SKY_RIM, { bakeColor: false }));
    const sEyeL = new THREE.Mesh(sEyeGeo, this.striderCyanMat);
    sEyeL.position.set(-0.105, 0.045, -0.10);
    sEyeL.rotation.set(-0.08, 0.34, -0.16);
    const sEyeR = new THREE.Mesh(sEyeGeo, this.striderCyanMat);
    sEyeR.position.set(0.105, 0.045, -0.10);
    sEyeR.rotation.set(-0.08, -0.34, 0.16);
    this.striderHead.add(sEyeL, sEyeR);

    this.striderNeck.add(this.striderHead);
    this.striderBody.add(this.striderNeck);

    // Articulated 2-Segment Folding Feathered Wings (`wingL` -> `wingL_outer`, `wingR` -> `wingR_outer`)
    const innerSparGeo = trackGeo(buildLoftedArmorGeo([
      { y: 0.0, rx: 0.078, rz: 0.098, frontCrest: 0.022 },
      { y: 0.28, rx: 0.064, rz: 0.084, frontCrest: 0.018 },
      { y: 0.58, rx: 0.048, rz: 0.064, frontCrest: 0.014 },
    ], 6, IVORY, SKY_RIM));
    const outerSparGeo = trackGeo(buildLoftedArmorGeo([
      { y: 0.0, rx: 0.048, rz: 0.062, frontCrest: 0.014 },
      { y: 0.34, rx: 0.036, rz: 0.048, frontCrest: 0.010 },
      { y: 0.68, rx: 0.014, rz: 0.022 },
    ], 6, AZURE, SKY_RIM));

    const covertPlateGeo = trackGeo(buildCurvedPlateGeo(0.54, 0.28, 0.075, 0.028, IVORY, SKY_RIM, {
      taperBot: 0.78, flareOut: 0.14, notchBot: 0.04,
    }));
    const outerCovertGeo = trackGeo(buildCurvedPlateGeo(0.42, 0.20, 0.055, 0.024, GOLD_BEAK, SKY_RIM, {
      taperBot: 0.70, flareOut: 0.12, notchBot: 0.03,
    }));
    const wristSpurGeo = trackGeo(buildCurvedHornGeo(0.18, 0.028, 0, -0.02, -0.08, 5, 5, GOLD_BEAK, SKY_RIM));
    const secFeatherGeo = trackGeo(buildFeatherBladeGeo(0.56, 0.145, 0.026, 0, 0.025, AZURE, SKY_RIM));
    const priFeatherGeo = trackGeo(buildFeatherBladeGeo(0.80, 0.135, 0.024, 0, 0.035, AZURE_DEEP, SKY_RIM));
    const glowFeatherGeo = trackGeo(buildFeatherBladeGeo(0.88, 0.088, 0.016, 0, 0.022, IVORY, SKY_RIM, false));

    const buildRaptorWing = (
      inner: THREE.Group,
      outer: THREE.Group,
      name: string,
      side: -1 | 1,
    ): void => {
      inner.name = name;
      inner.position.set(side * 0.24, 0.15, -0.10);

      const innerSpar = new THREE.Mesh(innerSparGeo, shadedMat);
      innerSpar.rotation.z = -side * Math.PI * 0.5;
      inner.add(innerSpar);

      // Layered ivory shoulder covert shell
      const covert = new THREE.Mesh(covertPlateGeo, shadedMat);
      covert.position.set(side * 0.27, 0.048, 0.02);
      covert.rotation.set(-Math.PI * 0.5, 0, side * 0.08);
      inner.add(covert);

      // 5 overlapping sculpted secondary flight feathers
      for (let f = 0; f < 5; f++) {
        const u = f / 4;
        const blade = new THREE.Mesh(secFeatherGeo, shadedMat);
        blade.position.set(side * (0.09 + u * 0.46), 0.01 - u * 0.01, 0.03 + u * 0.02);
        blade.rotation.set(-0.04, side * (0.08 + u * 0.15), side * -0.05);
        blade.scale.set(0.90 + u * 0.14, 1.0, 0.84 + u * 0.26);
        inner.add(blade);
      }

      // Articulated outer wing wrist joint
      outer.name = `${name}_outer`;
      outer.position.set(side * 0.56, 0.0, 0.02);

      const outerSpar = new THREE.Mesh(outerSparGeo, shadedMat);
      outerSpar.rotation.z = -side * Math.PI * 0.5;
      const outerCovert = new THREE.Mesh(outerCovertGeo, shadedMat);
      outerCovert.position.set(side * 0.22, 0.036, 0.01);
      outerCovert.rotation.set(-Math.PI * 0.5, 0, side * 0.12);
      const wristSpur = new THREE.Mesh(wristSpurGeo, shadedMat);
      wristSpur.position.set(side * 0.04, 0.02, -0.04);
      wristSpur.rotation.set(-Math.PI * 0.45, side * 0.25, 0);
      outer.add(outerSpar, outerCovert, wristSpur);

      // 6 graduated primary flight feathers + crisp NormalBlending HDR <= 1.8 storm-cyan pinion trims
      for (let f = 0; f < 6; f++) {
        const u = f / 5;
        const blade = new THREE.Mesh(priFeatherGeo, shadedMat);
        blade.position.set(side * (0.05 + u * 0.60), 0.006 - u * 0.01, 0.02 + u * 0.02);
        blade.rotation.set(-0.03, side * (0.16 + u * 0.48), side * -0.04);
        blade.scale.set(0.96 - u * 0.16, 1.0, 0.88 + Math.sin(u * Math.PI * 0.85) * 0.34);
        outer.add(blade);

        if (f >= 2) {
          const glowEdge = new THREE.Mesh(glowFeatherGeo, this.striderFeatherGlowMat);
          glowEdge.position.set(side * (0.07 + u * 0.62), -0.008, 0.06 + u * 0.02);
          glowEdge.rotation.set(-0.02, side * (0.18 + u * 0.50), side * -0.04);
          glowEdge.scale.set(0.76, 0.9, 0.98 + u * 0.15);
          outer.add(glowEdge);
        }
      }

      inner.add(outer);
      this.striderBody.add(inner);
    };

    buildRaptorWing(this.wingL, this.wingOuterL, 'wingL', -1);
    buildRaptorWing(this.wingR, this.wingOuterR, 'wingR', 1);

    // Live wingtip pinion wake trail markers on outer wing tips
    this.striderWakeLBase.position.set(-0.48, 0.01, 0.06);
    this.striderWakeLTip.position.set(-0.68, -0.02, 0.34);
    this.wingOuterL.add(this.striderWakeLBase, this.striderWakeLTip);
    this.striderWakeRBase.position.set(0.48, 0.01, 0.06);
    this.striderWakeRTip.position.set(0.68, -0.02, 0.34);
    this.wingOuterR.add(this.striderWakeRBase, this.striderWakeRTip);

    // True 4-Joint Articulated Digitigrade Legs (hip -> knee -> ankle -> talon)
    const sThighGeo = trackGeo(buildLoftedArmorGeo([
      { y: -0.28, rx: 0.064, rz: 0.076, zOff: -0.02 },
      { y: -0.16, rx: 0.095, rz: 0.130, frontCrest: 0.026, backCrest: 0.022, sideFlare: 0.14 },
      { y: -0.04, rx: 0.108, rz: 0.144, frontCrest: 0.022 },
      { y: 0.04, rx: 0.092, rz: 0.118 },
    ], 6, AZURE_DEEP, SKY_RIM));
    const sThighCovertGeo = trackGeo(buildCurvedPlateGeo(0.22, 0.20, 0.065, 0.024, AZURE, SKY_RIM, {
      taperBot: 0.68, flareOut: 0.14, notchBot: 0.04,
    }));

    const sTibGeo = trackGeo(buildLoftedArmorGeo([
      { y: -0.26, rx: 0.044, rz: 0.048 },
      { y: -0.14, rx: 0.054, rz: 0.060, frontCrest: 0.014 },
      { y: 0.0, rx: 0.062, rz: 0.070 },
    ], 6, IVORY, SKY_RIM));

    // Armored gilded greave tarsus with faceted dorsal ridge
    const sTarsusGeo = trackGeo(buildLoftedArmorGeo([
      { y: -0.22, rx: 0.038, rz: 0.044, frontCrest: 0.012 },
      { y: -0.11, rx: 0.048, rz: 0.054, frontCrest: 0.020, sideFlare: 0.14 },
      { y: 0.0, rx: 0.046, rz: 0.052, frontCrest: 0.014 },
    ], 6, GOLD_BEAK, SKY_RIM, { metallicSpec: 0.38 }));

    const sToeGeo = trackGeo(buildCurvedHornGeo(0.21, 0.026, 0, -0.06, -0.02, 5, 4, GOLD_BEAK, SKY_RIM));
    const sSpurGeo = trackGeo(buildCurvedHornGeo(0.12, 0.020, 0, -0.03, 0.02, 4, 4, GOLD_BEAK, SKY_RIM));

    const buildAvianLeg = (hip: THREE.Group, name: string, lx: number, side: -1 | 1): StriderLegRig => {
      hip.name = name;
      hip.position.set(lx, -0.06, 0.06);
      hip.add(new THREE.Mesh(sThighGeo, shadedMat));
      const tCov = new THREE.Mesh(sThighCovertGeo, shadedMat);
      tCov.position.set(side * 0.08, -0.04, 0.0);
      tCov.rotation.set(0.06, side * Math.PI * 0.5, side * 0.12);
      hip.add(tCov);

      const knee = new THREE.Group();
      knee.name = `${name}_knee`;
      knee.position.set(0, -0.26, -0.02);
      knee.add(new THREE.Mesh(sTibGeo, shadedMat));

      const ankle = new THREE.Group();
      ankle.name = `${name}_ankle`;
      ankle.position.set(0, -0.25, 0.0);
      ankle.add(new THREE.Mesh(sTarsusGeo, shadedMat));

      const talon = new THREE.Group();
      talon.name = `${name}_talon`;
      talon.position.set(0, -0.21, 0.0);
      for (let t = -1; t <= 1; t++) {
        const toe = new THREE.Mesh(sToeGeo, shadedMat);
        toe.position.set(t * 0.034, 0.0, -0.02);
        toe.rotation.set(-Math.PI * 0.48, t * 0.24, 0);
        toe.scale.setScalar(t === 0 ? 1.16 : 0.94);
        talon.add(toe);
      }
      const rearSpur = new THREE.Mesh(sSpurGeo, shadedMat);
      rearSpur.position.set(0, 0.01, 0.03);
      rearSpur.rotation.x = Math.PI * 0.44;
      talon.add(rearSpur);

      ankle.add(talon);
      knee.add(ankle);
      hip.add(knee);
      this.striderBody.add(hip);
      return { hip, knee, ankle, talon };
    };

    this.striderLegRigs = [
      buildAvianLeg(this.striderLegL, 'striderLegL', -0.22, -1),
      buildAvianLeg(this.striderLegR, 'striderLegR', 0.22, 1),
    ];

    // Multi-segment Fanning Curved Tail Plumes (`striderTail` -> `striderTailTip` + L/R fans)
    this.striderTail.name = 'striderTail';
    this.striderTail.position.set(0, 0.075, 0.49);
    const tailBaseGeo = trackGeo(buildHorizontalLoftGeo([
      { z: 0.24, rx: 0.13, ry: 0.065, yOff: 0.01, topCrest: 0.02 },
      { z: 0.10, rx: 0.15, ry: 0.080, yOff: 0.005, topCrest: 0.025 },
      { z: 0.0, rx: 0.12, ry: 0.075 },
    ], 6, AZURE, SKY_RIM));
    this.striderTail.add(new THREE.Mesh(tailBaseGeo, shadedMat));

    this.striderTailTip.name = 'striderTailTip';
    this.striderTailTip.position.set(0, 0.01, 0.20);

    const centerTailGeo = trackGeo(buildFeatherBladeGeo(0.76, 0.18, 0.028, 0, 0.06, AZURE_DEEP, SKY_RIM));
    const sideTailLGeo = trackGeo(buildFeatherBladeGeo(0.70, 0.15, 0.024, -0.10, 0.05, AZURE, SKY_RIM));
    const sideTailRGeo = trackGeo(buildFeatherBladeGeo(0.70, 0.15, 0.024, 0.10, 0.05, AZURE, SKY_RIM));
    const outerTailLGeo = trackGeo(buildFeatherBladeGeo(0.58, 0.12, 0.020, -0.14, 0.04, IVORY, SKY_RIM));
    const outerTailRGeo = trackGeo(buildFeatherBladeGeo(0.58, 0.12, 0.020, 0.14, 0.04, IVORY, SKY_RIM));
    const tailGlowPlumeLGeo = trackGeo(buildFeatherBladeGeo(0.84, 0.078, 0.016, -0.14, 0.04, IVORY, SKY_RIM, false));
    const tailGlowPlumeRGeo = trackGeo(buildFeatherBladeGeo(0.84, 0.078, 0.016, 0.14, 0.04, IVORY, SKY_RIM, false));

    const centerPlume = new THREE.Mesh(centerTailGeo, shadedMat);
    this.striderTailPlumeL.position.set(-0.08, 0.01, 0.02);
    const outerL = new THREE.Mesh(outerTailLGeo, shadedMat);
    outerL.position.set(-0.05, 0.005, 0.0);
    outerL.rotation.y = -0.22;
    this.striderTailPlumeL.add(
      new THREE.Mesh(sideTailLGeo, shadedMat),
      outerL,
      new THREE.Mesh(tailGlowPlumeLGeo, this.striderCyanMat),
    );
    this.striderTailPlumeR.position.set(0.08, 0.01, 0.02);
    const outerR = new THREE.Mesh(outerTailRGeo, shadedMat);
    outerR.position.set(0.05, 0.005, 0.0);
    outerR.rotation.y = 0.22;
    this.striderTailPlumeR.add(
      new THREE.Mesh(sideTailRGeo, shadedMat),
      outerR,
      new THREE.Mesh(tailGlowPlumeRGeo, this.striderCyanMat),
    );

    // Sleek sculpted tail slipstream ribbons (`striderDashWake`) that flare on sprint & flight
    this.striderDashWake.name = 'striderDashWake';
    this.striderDashWake.position.set(0, 0.02, 0.36);
    const strWakeLGeo = trackGeo(buildEnergyVaneWakeGeo(0.15, 0.94, -0.22, 0.025));
    const strWakeRGeo = trackGeo(buildEnergyVaneWakeGeo(0.15, 0.94, 0.22, 0.025));
    this.striderDashWake.add(
      new THREE.Mesh(strWakeLGeo, this.striderWakeMat),
      new THREE.Mesh(strWakeRGeo, this.striderWakeMat),
    );
    this.striderDashWake.visible = false;

    this.striderTailTip.add(centerPlume, this.striderTailPlumeL, this.striderTailPlumeR, this.striderDashWake);
    this.striderTail.add(this.striderTailTip);
    this.striderBody.add(this.striderTail);

    this.striderGroup.add(this.striderBody);

    // =========================================================================
    // 3. ASTRAL HOVERBOARD (`astral_hoverboard`) — Sundered Skiff
    // =========================================================================
    this.boardGroup.name = 'astral_hoverboard';
    this.boardGroup.visible = false;

    const SKIFF_OBSIDIAN: RGB = [0.022, 0.016, 0.052];
    const SKIFF_GOLD: RGB = [0.66, 0.46, 0.14];
    const SKIFF_RIM: RGB = [0.36, 0.14, 0.46];

    this.boardRiftMat = trackMat(new THREE.MeshBasicMaterial({
      toneMapped: false,
      blending: THREE.NormalBlending,
    }));
    setClampedRGB(this.boardRiftMat.color, 1.62, 0.34, 1.48, MAX_HDR);

    this.boardRingMat = trackMat(new THREE.MeshBasicMaterial({
      toneMapped: false,
      transparent: true,
      opacity: 0.90,
      blending: THREE.NormalBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    }));
    setClampedRGB(this.boardRingMat.color, 1.38, 0.56, 1.78, MAX_HDR);

    const thrusterDarkCoreMat = trackMat(new THREE.MeshBasicMaterial({
      color: new THREE.Color(0.09, 0.04, 0.16),
      blending: THREE.NormalBlending,
      side: THREE.DoubleSide,
    }));

    this.thrusterOuterMat = trackMat(new THREE.MeshBasicMaterial({
      toneMapped: false,
      transparent: true,
      opacity: 0.80,
      blending: THREE.NormalBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    }));
    setClampedRGB(this.thrusterOuterMat.color, 1.56, 0.36, 1.50, MAX_HDR);

    this.thrusterCoreMat = trackMat(new THREE.MeshBasicMaterial({
      toneMapped: false,
      transparent: true,
      opacity: 0.94,
      blending: THREE.NormalBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    }));
    setClampedRGB(this.thrusterCoreMat.color, 1.74, 1.06, 1.72, MAX_HDR);

    this.wakeCoreMat = trackMat(new THREE.MeshBasicMaterial({
      toneMapped: false,
      transparent: true,
      opacity: 0.74,
      blending: THREE.NormalBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    }));
    setClampedRGB(this.wakeCoreMat.color, 0.24, 0.10, 0.38, MAX_HDR);

    this.wakePlumeMat = trackMat(new THREE.MeshBasicMaterial({
      vertexColors: true,
      toneMapped: false,
      transparent: true,
      opacity: 0.84,
      blending: THREE.NormalBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    }));
    setClampedRGB(this.wakePlumeMat.color, 1.44, 0.54, 1.76, MAX_HDR);

    this.boardHull.position.set(0, 0.34, 0);

    // Razor-sculpted crescent obsidian hover-chassis
    const deckGeo = trackGeo(buildCrescentDeckGeo(SKIFF_OBSIDIAN, SKIFF_RIM));
    this.boardHull.add(new THREE.Mesh(deckGeo, shadedMat));

    // Sweeping sculpted gilded side rails following the crescent hull silhouette
    const buildRailGeo = (side: -1 | 1): THREE.BufferGeometry => trackGeo(buildHorizontalLoftGeo([
      { z: 0.98, rx: 0.022, ry: 0.026, xOff: side * 0.32, yOff: 0.056 },
      { z: 0.54, rx: 0.036, ry: 0.042, xOff: side * 0.42, yOff: 0.046, topCrest: 0.016 },
      { z: 0.0, rx: 0.040, ry: 0.044, xOff: side * 0.43, yOff: 0.046, topCrest: 0.018 },
      { z: -0.46, rx: 0.036, ry: 0.040, xOff: side * 0.39, yOff: 0.056, topCrest: 0.016 },
      { z: -0.84, rx: 0.024, ry: 0.028, xOff: side * 0.21, yOff: 0.115 },
      { z: -1.06, rx: 0.014, ry: 0.018, xOff: side * 0.04, yOff: 0.18 },
    ], 6, SKIFF_GOLD, SKIFF_RIM, { metallicSpec: 0.40 }));

    this.boardHull.add(
      new THREE.Mesh(buildRailGeo(-1), shadedMat),
      new THREE.Mesh(buildRailGeo(1), shadedMat),
    );

    // Crescent gilded prow horns & central spearhead crest
    const prowHornLGeo = trackGeo(buildCurvedHornGeo(0.40, 0.036, 0.09, 0.08, -0.02, 6, 5, SKIFF_GOLD, SKIFF_RIM));
    const prowHornRGeo = trackGeo(buildCurvedHornGeo(0.40, 0.036, -0.09, 0.08, -0.02, 6, 5, SKIFF_GOLD, SKIFF_RIM));
    const prowHornL = new THREE.Mesh(prowHornLGeo, shadedMat);
    prowHornL.position.set(-0.15, 0.135, -0.90);
    prowHornL.rotation.x = -Math.PI * 0.46;
    const prowHornR = new THREE.Mesh(prowHornRGeo, shadedMat);
    prowHornR.position.set(0.15, 0.135, -0.90);
    prowHornR.rotation.x = -Math.PI * 0.46;

    const prowSpearGeo = trackGeo(buildHorizontalLoftGeo([
      { z: -0.88, rx: 0.064, ry: 0.042, yOff: 0.135, topCrest: 0.022 },
      { z: -1.06, rx: 0.042, ry: 0.032, yOff: 0.18, topCrest: 0.016 },
      { z: -1.26, rx: 0.008, ry: 0.008, yOff: 0.23 },
    ], 6, SKIFF_GOLD, SKIFF_RIM, { metallicSpec: 0.42 }));
    this.boardHull.add(prowHornL, prowHornR, new THREE.Mesh(prowSpearGeo, shadedMat));

    // Sculpted Foot-Binding Stirrup Cradles (asymmetric surfer riding stance: front-left & rear-right)
    const footPadGeo = trackGeo(buildHorizontalLoftGeo([
      { z: 0.14, rx: 0.088, ry: 0.022, yOff: 0.01, topCrest: 0.008 },
      { z: 0.0, rx: 0.105, ry: 0.026, yOff: 0.012, topCrest: 0.010, sideFlare: 0.10 },
      { z: -0.14, rx: 0.082, ry: 0.020, yOff: 0.01, topCrest: 0.008 },
    ], 6, SKIFF_OBSIDIAN, SKIFF_RIM, { metallicSpec: 0.30 }));
    const heelCupGeo = trackGeo(buildCurvedPlateGeo(0.18, 0.095, 0.055, 0.020, SKIFF_GOLD, SKIFF_RIM, {
      taperBot: 1.06, flareOut: 0.08, notchBot: 0.0,
    }));
    const archStrapGeo = trackGeo(buildCurvedStrapGeo(
      [-0.10, 0.01, -0.02], [0, 0.12, -0.03], [0.10, 0.01, -0.02],
      0.020, 0.014, 8, 6, SKIFF_GOLD, SKIFF_RIM, 0.40,
    ));

    const buildFootCradle = (px: number, pz: number, rotY: number): THREE.Group => {
      const cradle = new THREE.Group();
      cradle.position.set(px, 0.072, pz);
      cradle.rotation.y = rotY;
      cradle.add(new THREE.Mesh(footPadGeo, shadedMat), new THREE.Mesh(archStrapGeo, shadedMat));
      const heel = new THREE.Mesh(heelCupGeo, shadedMat);
      heel.position.set(0, 0.09, 0.12);
      heel.rotation.x = 0.22;
      cradle.add(heel);
      return cradle;
    };
    this.boardHull.add(
      buildFootCradle(-0.08, -0.32, 0.38),
      buildFootCradle(0.08, 0.26, -0.30),
    );

    // Glowing carved central magenta-violet rift conduit & side runic channels (NormalBlending, HDR <= 1.8)
    const riftCoreGeo = trackGeo(buildHorizontalLoftGeo([
      { z: 0.86, rx: 0.026, ry: 0.018, yOff: 0.06 },
      { z: 0.35, rx: 0.056, ry: 0.026, yOff: 0.072, topCrest: 0.014 },
      { z: -0.25, rx: 0.058, ry: 0.026, yOff: 0.074, topCrest: 0.014 },
      { z: -0.80, rx: 0.022, ry: 0.016, yOff: 0.114 },
    ], 6, SKIFF_GOLD, SKIFF_RIM, { bakeColor: false }));
    const runeBladeGeo = trackGeo(buildFeatherBladeGeo(0.76, 0.042, 0.016, 0, 0, SKIFF_GOLD, SKIFF_RIM, false));
    const runeL = new THREE.Mesh(runeBladeGeo, this.boardRiftMat);
    runeL.position.set(-0.23, 0.068, -0.26);
    runeL.rotation.y = -0.05;
    const runeR = new THREE.Mesh(runeBladeGeo, this.boardRiftMat);
    runeR.position.set(0.23, 0.068, -0.26);
    runeR.rotation.y = 0.05;
    this.boardHull.add(new THREE.Mesh(riftCoreGeo, this.boardRiftMat), runeL, runeR);

    // Beveled dorsal fins at stern flanks + canted articulated outer stabilizer winglets
    const dorsalFinGeo = trackGeo(buildBeveledFinGeo(0.62, 0.28, 0.052, 0.26, SKIFF_OBSIDIAN, SKIFF_RIM));
    const dorsalTrimGeo = trackGeo(buildBeveledFinGeo(0.16, 0.26, 0.032, 0.22, SKIFF_GOLD, SKIFF_RIM));
    const wingletGeo = trackGeo(buildBeveledFinGeo(0.66, 0.36, 0.048, 0.25, SKIFF_OBSIDIAN, SKIFF_RIM));
    const wingletTrimGeo = trackGeo(buildBeveledFinGeo(0.14, 0.34, 0.030, 0.23, SKIFF_GOLD, SKIFF_RIM));
    const wingletEdgeGeo = trackGeo(buildFeatherBladeGeo(0.32, 0.024, 0.014, 0, 0, SKIFF_GOLD, SKIFF_RIM, false));

    for (const side of [-1, 1] as const) {
      const dorsal = new THREE.Group();
      dorsal.position.set(side * 0.24, 0.06, 0.56);
      dorsal.rotation.set(0, side * 0.08, -side * 0.36);
      const dTrim = new THREE.Mesh(dorsalTrimGeo, shadedMat);
      dTrim.position.set(0, 0.01, -0.18);
      dorsal.add(new THREE.Mesh(dorsalFinGeo, shadedMat), dTrim);
      this.boardHull.add(dorsal);
    }

    const buildWinglet = (g: THREE.Group, side: -1 | 1): void => {
      g.position.set(side * 0.41, 0.04, 0.44);
      g.rotation.set(0, side * -0.12, -side * 1.12);
      g.add(new THREE.Mesh(wingletGeo, shadedMat));
      const trim = new THREE.Mesh(wingletTrimGeo, shadedMat);
      trim.position.set(0, 0.01, -0.20);
      const edge = new THREE.Mesh(wingletEdgeGeo, this.boardRiftMat);
      edge.position.set(0, 0.32, 0.08);
      edge.rotation.x = 0.26;
      g.add(trim, edge);
      this.boardHull.add(g);
    };
    buildWinglet(this.stabL, -1);
    buildWinglet(this.stabR, 1);

    // Live stabilizer winglet tip wake trail anchors for astral hoverboard
    this.boardWakeLBase.position.set(0, 0.20, 0.10);
    this.boardWakeLTip.position.set(0, 0.38, 0.26);
    this.stabL.add(this.boardWakeLBase, this.boardWakeLTip);
    this.boardWakeRBase.position.set(0, 0.20, 0.10);
    this.boardWakeRTip.position.set(0, 0.38, 0.26);
    this.stabR.add(this.boardWakeRBase, this.boardWakeRTip);

    // Twin counter-rotating gilded + dark-obsidian + runic grav-rings underneath (NormalBlending, HDR <= 1.8)
    const ringFOuterGeo = trackGeo(new THREE.TorusGeometry(0.27, 0.025, 6, 24));
    const ringROuterGeo = trackGeo(new THREE.TorusGeometry(0.33, 0.027, 6, 24));
    const ringFFrameGeo = trackGeo(bakeSculptedGeo(new THREE.TorusGeometry(0.24, 0.016, 6, 20), SKIFF_OBSIDIAN, SKIFF_RIM));
    const ringRFrameGeo = trackGeo(bakeSculptedGeo(new THREE.TorusGeometry(0.30, 0.018, 6, 20), SKIFF_OBSIDIAN, SKIFF_RIM));
    const ringCollarFGeo = trackGeo(bakeSculptedGeo(new THREE.TorusGeometry(0.18, 0.022, 6, 16), SKIFF_GOLD, SKIFF_RIM));
    const ringCollarRGeo = trackGeo(bakeSculptedGeo(new THREE.TorusGeometry(0.22, 0.024, 6, 16), SKIFF_GOLD, SKIFF_RIM));
    const runeNodeGeo = trackGeo(new THREE.OctahedronGeometry(0.036, 0));

    const buildGravRing = (
      g: THREE.Group,
      outerGeo: THREE.BufferGeometry,
      frameGeo: THREE.BufferGeometry,
      collarGeo: THREE.BufferGeometry,
      radius: number,
      yPos: number,
      zPos: number,
    ): void => {
      g.position.set(0, yPos, zPos);
      g.rotation.x = Math.PI * 0.5;
      g.add(
        new THREE.Mesh(outerGeo, this.boardRingMat),
        new THREE.Mesh(frameGeo, shadedMat),
        new THREE.Mesh(collarGeo, shadedMat),
      );
      for (let r = 0; r < 6; r++) {
        const a = (r / 6) * TAU;
        const node = new THREE.Mesh(runeNodeGeo, this.boardRiftMat);
        node.position.set(Math.cos(a) * radius, Math.sin(a) * radius, 0);
        node.scale.set(0.85, 1.35, 0.65);
        node.rotation.z = a;
        g.add(node);
      }
      this.boardHull.add(g);
    };
    buildGravRing(this.antiGravRingF, ringFOuterGeo, ringFFrameGeo, ringCollarFGeo, 0.27, -0.12, -0.42);
    buildGravRing(this.antiGravRingR, ringROuterGeo, ringRFrameGeo, ringCollarRGeo, 0.33, -0.13, 0.42);

    // Twin sculpted thruster nacelles + layered dark-core/HDR-rim plasma exhaust cones (NormalBlending, HDR <= 1.8)
    const nacelleGeo = trackGeo(buildHorizontalLoftGeo([
      { z: 0.14, rx: 0.108, ry: 0.098, topCrest: 0.018 },
      { z: 0.04, rx: 0.094, ry: 0.088, topCrest: 0.016 },
      { z: -0.12, rx: 0.114, ry: 0.100, topCrest: 0.022 },
      { z: -0.22, rx: 0.072, ry: 0.068 },
    ], 8, SKIFF_GOLD, SKIFF_RIM, { metallicSpec: 0.40 }));
    const nacelleCowlGeo = trackGeo(buildHorizontalLoftGeo([
      { z: 0.16, rx: 0.120, ry: 0.055, yOff: 0.065, topCrest: 0.020 },
      { z: -0.06, rx: 0.115, ry: 0.050, yOff: 0.068, topCrest: 0.018 },
      { z: -0.20, rx: 0.070, ry: 0.034, yOff: 0.050 },
    ], 6, SKIFF_OBSIDIAN, SKIFF_RIM));
    const coreOrbGeo = trackGeo(new THREE.OctahedronGeometry(0.066, 1));
    const darkBaffleConeGeo = trackGeo(buildThrusterConeGeo(0.086, 0.28, 10));
    const outerConeGeo = trackGeo(buildThrusterConeGeo(0.112, 0.74, 12));
    const coreConeGeo = trackGeo(buildThrusterConeGeo(0.058, 0.50, 10));

    const buildThruster = (tGroup: THREE.Group, name: string, tx: number): void => {
      tGroup.name = name;
      tGroup.position.set(tx, 0.03, 1.06);
      tGroup.add(
        new THREE.Mesh(darkBaffleConeGeo, thrusterDarkCoreMat),
        new THREE.Mesh(outerConeGeo, this.thrusterOuterMat),
        new THREE.Mesh(coreConeGeo, this.thrusterCoreMat),
      );

      const nacelle = new THREE.Mesh(nacelleGeo, shadedMat);
      nacelle.position.set(tx, 0.03, 0.94);
      const cowl = new THREE.Mesh(nacelleCowlGeo, shadedMat);
      cowl.position.set(tx, 0.03, 0.94);
      const orb = new THREE.Mesh(coreOrbGeo, this.thrusterCoreMat);
      orb.position.set(tx, 0.03, 1.05);
      this.boardHull.add(nacelle, cowl, orb, tGroup);
    };
    buildThruster(this.thrusterL, 'thrusterL', -0.21);
    buildThruster(this.thrusterR, 'thrusterR', 0.21);

    // Crisp Sculpted 2-Segment Trailing Energy-Vane Wake Ribbons (NormalBlending, HDR <= 1.8, zero dark muddy fade)
    this.boardWake.name = 'boardWake';
    this.boardWake.position.set(0, 0.025, 1.04);
    const wakeCoreBladeGeo = trackGeo(buildFeatherBladeGeo(0.95, 0.24, 0.022, 0, 0.01, SKIFF_OBSIDIAN, SKIFF_RIM, false));
    const wakeVaneLGeo = trackGeo(buildEnergyVaneWakeGeo(0.24, 0.88, -0.22, 0.035));
    const wakeVaneRGeo = trackGeo(buildEnergyVaneWakeGeo(0.24, 0.88, 0.22, 0.035));
    this.boardWake.add(
      new THREE.Mesh(wakeCoreBladeGeo, this.wakeCoreMat),
      new THREE.Mesh(wakeVaneLGeo, this.wakePlumeMat),
      new THREE.Mesh(wakeVaneRGeo, this.wakePlumeMat),
    );

    this.boardWakeSeg2.name = 'boardWakeSeg2';
    this.boardWakeSeg2.position.set(0, -0.01, 0.72);
    const wakeTailLGeo = trackGeo(buildEnergyVaneWakeGeo(0.18, 0.92, -0.26, 0.025));
    const wakeTailRGeo = trackGeo(buildEnergyVaneWakeGeo(0.18, 0.92, 0.26, 0.025));
    const wakeTailCGeo = trackGeo(buildEnergyVaneWakeGeo(0.16, 1.05, 0.0, 0.030));
    this.boardWakeSeg2.add(
      new THREE.Mesh(wakeTailLGeo, this.wakePlumeMat),
      new THREE.Mesh(wakeTailRGeo, this.wakePlumeMat),
      new THREE.Mesh(wakeTailCGeo, this.wakePlumeMat),
    );
    this.boardWake.add(this.boardWakeSeg2);
    this.boardHull.add(this.boardWake);

    this.boardGroup.add(this.boardHull);

    // Assemble hierarchy (rigPivot MUST remain group.children[0])
    this.rigPivot.name = 'rigPivot';
    this.rigPivot.add(this.houndGroup, this.striderGroup, this.boardGroup);
    this.group.add(this.rigPivot);
    this.group.traverse((o) => { o.frustumCulled = false; });
    this.scene.add(this.group);

    // World-space pooled sculpted hoof-impact dust rings (`worldFxGroup`)
    this.worldFxGroup.name = 'mountWorldFx';
    this.worldFxGroup.frustumCulled = false;
    const dustInnerGeo = trackGeo(buildSculptedDustRingGeo(0.16, 0.23, 0.044, 20));
    const dustOuterGeo = trackGeo(buildSculptedDustRingGeo(0.24, 0.31, 0.030, 20));
    for (let i = 0; i < DUST_POOL_SIZE; i++) {
      const slotGroup = new THREE.Group();
      slotGroup.name = `mountDustRing_${i}`;
      slotGroup.visible = false;
      slotGroup.frustumCulled = false;

      const innerMat = trackMat(new THREE.MeshBasicMaterial({
        transparent: true,
        opacity: 0.0,
        blending: THREE.NormalBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      }));
      setClampedRGB(innerMat.color, HOUND_DUST_INNER[0], HOUND_DUST_INNER[1], HOUND_DUST_INNER[2], MAX_HDR);

      const outerMat = trackMat(new THREE.MeshBasicMaterial({
        toneMapped: false,
        transparent: true,
        opacity: 0.0,
        blending: THREE.NormalBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      }));
      setClampedRGB(outerMat.color, HOUND_DUST_OUTER[0], HOUND_DUST_OUTER[1], HOUND_DUST_OUTER[2], MAX_HDR);

      const innerMesh = new THREE.Mesh(dustInnerGeo, innerMat);
      innerMesh.frustumCulled = false;
      innerMesh.renderOrder = 6;
      const outerMesh = new THREE.Mesh(dustOuterGeo, outerMat);
      outerMesh.frustumCulled = false;
      outerMesh.renderOrder = 7;

      slotGroup.add(innerMesh, outerMesh);
      this.worldFxGroup.add(slotGroup);
      this.dustPool.push({
        group: slotGroup,
        innerMat,
        outerMat,
        active: false,
        age: 0,
        duration: 0.44,
        baseY: 0,
        baseScale: 1,
        spinSpeed: 0,
      });
    }
    this.scene.add(this.worldFxGroup);

    // World-space elemental dash wake ribbons tracked to live mount anchors (NormalBlending, HDR <= 1.8)
    this.wakeTrailL = new WeaponTrailRibbon(this.scene, HOUND_TRAIL_CORE, HOUND_TRAIL_RIM, 20, 0.30);
    this.wakeTrailR = new WeaponTrailRibbon(this.scene, HOUND_TRAIL_CORE, HOUND_TRAIL_RIM, 20, 0.30);
    this.wakeTrailL.mesh.name = 'mountWakeTrailL';
    this.wakeTrailR.mesh.name = 'mountWakeTrailR';
  }

  get activeMount(): string | null {
    return this._activeMount;
  }

  get activeDustRingCount(): number {
    let count = 0;
    for (let i = 0; i < this.dustPool.length; i++) {
      if (this.dustPool[i].active && this.dustPool[i].group.visible) count++;
    }
    return count;
  }

  get activeWakeTrailCount(): number {
    let count = 0;
    if (this.wakeTrailL.mesh.visible && this.wakeTrailL.mesh.geometry.drawRange.count > 0) count++;
    if (this.wakeTrailR.mesh.visible && this.wakeTrailR.mesh.geometry.drawRange.count > 0) count++;
    return count;
  }

  getTrailMeshes(): readonly THREE.Mesh[] {
    return [this.wakeTrailL.mesh, this.wakeTrailR.mesh];
  }

  private clearDustRings(): void {
    for (let i = 0; i < this.dustPool.length; i++) {
      const slot = this.dustPool[i];
      slot.active = false;
      slot.age = 0;
      slot.group.visible = false;
      slot.innerMat.opacity = 0;
      slot.outerMat.opacity = 0;
    }
  }

  private spawnDustRing(
    wx: number,
    wy: number,
    wz: number,
    innerCol: RGB,
    outerCol: RGB,
    baseScale: number,
    duration = 0.44,
  ): void {
    const slot = this.dustPool[this.dustCursor];
    this.dustCursor = (this.dustCursor + 1) % this.dustPool.length;

    slot.active = true;
    slot.age = 0;
    slot.duration = duration;
    slot.baseY = wy;
    slot.baseScale = baseScale;
    slot.spinSpeed = (this.dustCursor % 2 === 0 ? 1 : -1) * 1.4;

    slot.group.position.set(wx, wy, wz);
    slot.group.rotation.set(0, this.dustCursor * 0.78, 0);
    slot.group.scale.set(baseScale * 0.45, 1.0, baseScale * 0.45);
    slot.group.visible = true;

    setClampedRGB(slot.innerMat.color, innerCol[0], innerCol[1], innerCol[2], MAX_HDR);
    setClampedRGB(slot.outerMat.color, outerCol[0], outerCol[1], outerCol[2], MAX_HDR);
    slot.innerMat.opacity = 0.44;
    slot.outerMat.opacity = 0.62;
  }

  private updateDustRings(step: number): void {
    for (let i = 0; i < this.dustPool.length; i++) {
      const slot = this.dustPool[i];
      if (!slot.active) continue;
      slot.age += step;
      if (slot.age >= slot.duration) {
        slot.active = false;
        slot.group.visible = false;
        slot.innerMat.opacity = 0;
        slot.outerMat.opacity = 0;
        continue;
      }
      const u = clamp(slot.age / slot.duration, 0, 1);
      const expand = slot.baseScale * (0.42 + easeOutExpo(u) * 1.08);
      slot.group.position.y = slot.baseY + u * 0.11;
      slot.group.scale.set(expand, Math.max(0.25, 1.0 - u * 0.50), expand);
      slot.group.rotation.y += step * slot.spinSpeed;
      const fade = Math.pow(1 - u, 1.65);
      slot.innerMat.opacity = 0.44 * fade;
      slot.outerMat.opacity = 0.62 * fade;
    }
  }

  private static crossedPhase(prevU: number, currU: number, threshold: number): boolean {
    if (currU >= prevU) return prevU < threshold && currU >= threshold;
    return prevU < threshold || currU >= threshold;
  }

  update(
    dt: number,
    time: number,
    mountKey: string | null,
    x: number,
    y: number,
    z: number,
    yaw: number,
    vx: number,
    vy: number,
    vz: number,
    onGround: boolean,
    firstPerson: boolean,
  ): void {
    if (this.disposed || !isMountKey(mountKey)) {
      this._activeMount = null;
      this.hasPrevYaw = false;
      this.wasOnGround = true;
      this.landCompress = 0;
      this.legPhaseTracked = false;
      this.boardRippleTimer = 0;
      this.group.visible = false;
      this.houndGroup.visible = false;
      this.striderGroup.visible = false;
      this.boardGroup.visible = false;
      this.clearDustRings();
      this.wakeTrailL.clear();
      this.wakeTrailR.clear();
      return;
    }

    const switched = this._activeMount !== mountKey;
    this._activeMount = mountKey;
    this.group.visible = true;
    this.houndGroup.visible = mountKey === 'ash_hound_whistle';
    this.striderGroup.visible = mountKey === 'cloud_strider_bridle';
    this.boardGroup.visible = mountKey === 'astral_hoverboard';

    if (switched) {
      this.clearDustRings();
      this.wakeTrailL.clear();
      this.wakeTrailR.clear();
      this.legPhaseTracked = false;
      this.boardRippleTimer = 0.12;
      if (mountKey === 'ash_hound_whistle') {
        this.wakeTrailL.setColors(HOUND_TRAIL_CORE, HOUND_TRAIL_RIM);
        this.wakeTrailR.setColors(HOUND_TRAIL_CORE, HOUND_TRAIL_RIM);
      } else if (mountKey === 'cloud_strider_bridle') {
        this.wakeTrailL.setColors(STRIDER_TRAIL_CORE, STRIDER_TRAIL_RIM);
        this.wakeTrailR.setColors(STRIDER_TRAIL_CORE, STRIDER_TRAIL_RIM);
      } else {
        this.wakeTrailL.setColors(BOARD_TRAIL_CORE, BOARD_TRAIL_RIM);
        this.wakeTrailR.setColors(BOARD_TRAIL_CORE, BOARD_TRAIL_RIM);
      }
    }

    const step = clamp(dt, 0, 0.1);
    const hSpeed = Math.hypot(vx, vz);
    const speedK = clamp(hSpeed / 8.5, 0, 1.4);
    const sprintK = clamp((hSpeed - 4.0) / 7.5, 0, 1);

    // Landing compression detection for weighty touchdown squash, shockwave dust ring & spring recovery
    const justLanded = !switched && !this.wasOnGround && onGround;
    if (justLanded) {
      this.landCompress = clamp(0.50 + Math.abs(Math.min(0, this.prevVy)) * 0.065, 0.50, 1.0);
    } else if (switched) {
      this.landCompress = 0;
    } else {
      this.landCompress *= step > 0 ? Math.exp(-8.8 * step) : 1;
      if (this.landCompress < 0.004) this.landCompress = 0;
    }
    this.wasOnGround = onGround;
    this.prevVy = vy;

    // Advance active world-space dust rings before spawning any fresh impact rings this frame
    this.updateDustRings(step);

    const cosYaw = Math.cos(yaw);
    const sinYaw = Math.sin(yaw);
    const spawnLocalDust = (lx: number, lz: number, innerCol: RGB, outerCol: RGB, scale: number, dur = 0.44): void => {
      const wx = x + lx * cosYaw + lz * sinYaw;
      const wz = z - lx * sinYaw + lz * cosYaw;
      this.spawnDustRing(wx, y + 0.025, wz, innerCol, outerCol, scale, dur);
    };

    if (justLanded) {
      const landScale = 1.75 + this.landCompress * 0.35;
      if (mountKey === 'ash_hound_whistle') {
        this.spawnDustRing(x, y + 0.025, z, HOUND_DUST_INNER, HOUND_DUST_OUTER, landScale, 0.48);
      } else if (mountKey === 'cloud_strider_bridle') {
        this.spawnDustRing(x, y + 0.025, z, STRIDER_DUST_INNER, STRIDER_DUST_OUTER, landScale, 0.48);
      } else {
        this.spawnDustRing(x, y + 0.025, z, BOARD_DUST_INNER, BOARD_DUST_OUTER, landScale, 0.48);
      }
    }

    // Smooth yaw-rate turn banking & vertical-velocity pitch tilt
    let yawRate = 0;
    if (!switched && this.hasPrevYaw && step > 1e-4) {
      yawRate = clamp(angleDiff(this.prevYaw, yaw) / step, -10, 10);
    }
    this.prevYaw = yaw;
    this.hasPrevYaw = true;

    const smoothK = switched || step <= 0 ? 1 : 1 - Math.exp(-12 * step);
    this.smoothYawRate = lerp(this.smoothYawRate, yawRate, smoothK);

    // Cascaded velocity-lagged angular whip chain for multi-segment tails & wake
    const lagK1 = switched || step <= 0 ? 1 : 1 - Math.exp(-10 * step);
    const lagK2 = switched || step <= 0 ? 1 : 1 - Math.exp(-7.5 * step);
    const lagK3 = switched || step <= 0 ? 1 : 1 - Math.exp(-5.5 * step);
    this.tailWhipLag1 = lerp(this.tailWhipLag1, this.smoothYawRate, lagK1);
    this.tailWhipLag2 = lerp(this.tailWhipLag2, this.tailWhipLag1, lagK2);
    this.tailWhipLag3 = lerp(this.tailWhipLag3, this.tailWhipLag2, lagK3);

    const bankMul = mountKey === 'astral_hoverboard' ? 0.24 : mountKey === 'cloud_strider_bridle' ? 0.16 : 0.13;
    const targetBank = clamp(-yawRate * bankMul * (0.35 + speedK * 0.65), -0.48, 0.48);
    const targetPitch = clamp(
      vy * 0.044 + (mountKey === 'astral_hoverboard' ? sprintK * 0.095 - this.landCompress * 0.08 : 0),
      -0.36,
      0.36,
    );
    this.smoothBank = lerp(this.smoothBank, targetBank, smoothK);
    this.smoothPitch = lerp(this.smoothPitch, targetPitch, smoothK);

    // Position root directly under riding player rotated to `yaw`
    this.group.position.set(x, y, z);
    this.group.rotation.set(0, yaw, 0);

    // First-person shift: push slightly forward (-Z) & downward (-Y) so mount stays clear of camera eye
    const fpZ = firstPerson ? (mountKey === 'astral_hoverboard' ? -0.34 : -0.42) : 0;
    const fpY = firstPerson ? -0.22 : 0;
    this.rigPivot.position.set(0, fpY, fpZ);
    this.rigPivot.rotation.set(this.smoothPitch, 0, this.smoothBank, 'YXZ');

    // =========================================================================
    // Per-Mount Articulated Choreography
    // =========================================================================
    let wakeBaseL: THREE.Object3D;
    let wakeTipL: THREE.Object3D;
    let wakeBaseR: THREE.Object3D;
    let wakeTipR: THREE.Object3D;

    if (mountKey === 'ash_hound_whistle') {
      const gallopWeight = smoothstep(3.8, 7.2, hSpeed);
      const stride = smoothstep(0.15, 2.2, hSpeed);
      this.gallopPhase += step * (2.2 + hSpeed * lerp(1.15, 1.56, gallopWeight));
      const breath = Math.sin(time * 3.1);

      const trotOffsets = [0.0, Math.PI, Math.PI, 0.0];
      const gallopOffsets = [0.56 * TAU, 0.76 * TAU, 0.0, 0.22 * TAU];

      if (onGround) {
        const boundWave = Math.sin(this.gallopPhase);
        const bounce = (Math.pow(Math.abs(boundWave), 0.75) * lerp(0.045, 0.115, gallopWeight)) * stride + breath * 0.015;
        const compressDrop = this.landCompress * 0.105;
        this.houndBody.position.y = 0.625 + bounce - compressDrop;
        this.houndBody.rotation.x = Math.cos(this.gallopPhase) * lerp(0.04, 0.12, gallopWeight) * stride - this.landCompress * 0.045;

        // Arched-spine flex: chest & haunch coil/extend in opposition during rotary gallop
        const spineArch = Math.sin(this.gallopPhase + 0.35) * lerp(0.05, 0.16, gallopWeight) * stride;
        this.houndChest.rotation.x = -spineArch + 0.04 * (1 - stride) - this.landCompress * 0.055;
        this.houndHaunch.rotation.x = spineArch - 0.03 * (1 - stride) + this.landCompress * 0.06;
        this.houndChest.scale.set(1 + breath * 0.028, 1 + breath * 0.022, 1);

        // Speed-blended Trot (diagonal pairs) -> 4-Beat Asymmetric Rotary Gallop + 4-beat hoof-strike dust rings
        for (let i = 0; i < 4; i++) {
          const rig = this.houndLegRigs[i];
          const trotPose = evalHoundGait(this.gallopPhase + trotOffsets[i], rig.isFront, 0);
          const gallopPose = evalHoundGait(this.gallopPhase + gallopOffsets[i], rig.isFront, 1);

          const moveHip = lerp(trotPose.hip, gallopPose.hip, gallopWeight);
          const moveThigh = lerp(trotPose.thigh, gallopPose.thigh, gallopWeight);
          const moveKnee = lerp(trotPose.knee, gallopPose.knee, gallopWeight);
          const moveShin = lerp(trotPose.shin, gallopPose.shin, gallopWeight);
          const movePaw = lerp(trotPose.paw, gallopPose.paw, gallopWeight);

          // Asymmetric coiled athletic idle stance + grounded landing squash compression
          const asym = rig.side * 0.05;
          if (rig.isFront) {
            const idleHip = 0.15 + asym + breath * 0.02;
            const idleThigh = 0.06 - asym * 0.5;
            const idleKnee = -0.30 - breath * 0.02;
            const idleShin = -0.10;
            const idlePaw = 0.18;

            rig.hip.rotation.x = lerp(idleHip, moveHip, stride) + this.landCompress * 0.48;
            rig.thigh.rotation.x = lerp(idleThigh, moveThigh, stride) + this.landCompress * 0.20;
            rig.knee.rotation.x = lerp(idleKnee, moveKnee, stride) - this.landCompress * 0.62;
            rig.shin.rotation.x = lerp(idleShin, moveShin, stride) - this.landCompress * 0.28;
            rig.paw.rotation.x = lerp(idlePaw, movePaw, stride) + this.landCompress * 0.28;
          } else {
            const idleHip = -0.22 - asym - breath * 0.02;
            const idleThigh = -0.06 + asym * 0.5;
            const idleKnee = 0.42 + breath * 0.02;
            const idleShin = -0.16;
            const idlePaw = 0.06;

            rig.hip.rotation.x = lerp(idleHip, moveHip, stride) - this.landCompress * 0.36;
            rig.thigh.rotation.x = lerp(idleThigh, moveThigh, stride) - this.landCompress * 0.16;
            rig.knee.rotation.x = lerp(idleKnee, moveKnee, stride) + this.landCompress * 0.56;
            rig.shin.rotation.x = lerp(idleShin, moveShin, stride) - this.landCompress * 0.24;
            rig.paw.rotation.x = lerp(idlePaw, movePaw, stride) + this.landCompress * 0.22;
          }

          // Detect 4-beat paw footplant crossing (u = 0.24) to emit ember-ash dust ring behind striking paw
          const legU = wrap01(this.gallopPhase + lerp(trotOffsets[i], gallopOffsets[i], gallopWeight));
          if (this.legPhaseTracked && hSpeed > 1.2 && MountView.crossedPhase(this.prevHoundLegU[i], legU, 0.24)) {
            spawnLocalDust(
              rig.side * 0.28,
              rig.isFront ? -0.22 : 0.44,
              HOUND_DUST_INNER,
              HOUND_DUST_OUTER,
              0.78 + gallopWeight * 0.26,
              0.44,
            );
          }
          this.prevHoundLegU[i] = legU;
        }
        this.legPhaseTracked = true;
      } else {
        this.legPhaseTracked = false;
        // Distinct Leap Takeoff / Mid-Air Pounce Stretch / Descent Brace
        const riseK = smoothstep(0.5, 4.5, vy);
        const fallK = smoothstep(-0.5, -5.0, vy);
        const airPitch = clamp(vy * 0.036, -0.26, 0.28);

        this.houndBody.position.y = 0.64 + riseK * 0.05 - fallK * 0.04;
        this.houndBody.rotation.x = airPitch;
        this.houndChest.rotation.x = lerp(-0.16, -0.24, riseK) + fallK * 0.12;
        this.houndHaunch.rotation.x = lerp(0.18, 0.24, riseK) - fallK * 0.10;

        // Front legs: tucked high on takeoff -> stretched forward at apex -> bracing downward on fall
        for (let i = 0; i < 2; i++) {
          const rig = this.houndLegRigs[i];
          const asym = i === 0 ? 0.10 : -0.06;
          rig.hip.rotation.x = lerp(0.68, 0.86, riseK) - fallK * 0.22 + asym;
          rig.thigh.rotation.x = lerp(0.18, 0.28, riseK) - fallK * 0.10;
          rig.knee.rotation.x = lerp(-0.54, -0.92, riseK) + fallK * 0.34;
          rig.shin.rotation.x = lerp(-0.22, -0.44, riseK) + fallK * 0.20;
          rig.paw.rotation.x = lerp(-0.30, -0.42, riseK) + fallK * 0.32;
        }
        // Hind legs: explosive downward kick on takeoff -> sleek rearward stretch -> pre-bend for landing
        for (let i = 2; i < 4; i++) {
          const rig = this.houndLegRigs[i];
          const asym = i === 2 ? -0.10 : 0.06;
          rig.hip.rotation.x = lerp(-0.82, -0.96, riseK) + fallK * 0.42 + asym;
          rig.thigh.rotation.x = lerp(-0.20, -0.26, riseK) + fallK * 0.14;
          rig.knee.rotation.x = lerp(0.46, 0.28, riseK) + fallK * 0.38;
          rig.shin.rotation.x = lerp(-0.14, 0.08, riseK) - fallK * 0.22;
          rig.paw.rotation.x = lerp(0.34, 0.46, riseK) - fallK * 0.28;
        }
      }

      // Stabilized predatory head, snarling jaw, articulated swept ears & flowing mane
      this.houndNeck.rotation.x = -this.houndChest.rotation.x * 0.45 + breath * 0.03;
      this.houndHead.rotation.x = -this.houndBody.rotation.x * 0.50 + Math.sin(time * 2.8) * 0.04;
      this.houndHead.rotation.y = clamp(this.smoothYawRate * 0.09, -0.28, 0.28);
      this.houndJaw.rotation.x = 0.05 + sprintK * 0.16 + (onGround ? 0 : 0.14) + Math.max(0, breath) * 0.05;

      // Swept predator ears: perk & swivel subtly at idle, pin back aggressively on gallop/sprint/leap
      const earPin = clamp(gallopWeight * 0.62 + sprintK * 0.38 + (onGround ? 0 : 0.48) + this.landCompress * 0.24, 0, 1);
      const earSwivel = (1 - earPin) * Math.sin(time * 2.3) * 0.14;
      const earTrackY = clamp(this.smoothYawRate * 0.05, -0.16, 0.16);
      this.houndEarL.rotation.set(lerp(0.18, 0.92, earPin) + earSwivel * 0.45, earSwivel + earTrackY, lerp(0.32, 0.72, earPin));
      this.houndEarR.rotation.set(lerp(0.18, 0.92, earPin) - earSwivel * 0.45, -earSwivel + earTrackY, lerp(-0.32, -0.72, earPin));

      // Velocity-lagged flowing dorsal mane ripple
      this.houndMane.rotation.x = 0.05 + gallopWeight * 0.14 + Math.sin(this.gallopPhase - 0.35) * 0.08 * stride;
      this.houndMane.rotation.y = clamp(-this.tailWhipLag1 * 0.07, -0.22, 0.22);

      // 4-segment velocity-lagged flowing whip tail (angular whip cascades through segments 1..4)
      const tailFreq = 4.4 + stride * 5.2;
      const gallopTailBob = Math.sin(this.gallopPhase - 0.5) * 0.12 * stride;
      const w1 = clamp(-this.tailWhipLag1 * 0.10, -0.36, 0.36);
      const w2 = clamp(-this.tailWhipLag2 * 0.13, -0.44, 0.44);
      const w3 = clamp(-this.tailWhipLag3 * 0.16, -0.52, 0.52);

      this.houndTail.rotation.x = 0.16 + stride * 0.14 + gallopTailBob + (onGround ? 0 : -0.14);
      this.houndTail.rotation.y = Math.sin(time * tailFreq) * 0.18 + w1 * 0.65;
      this.houndTail2.rotation.x = 0.10 + Math.cos(time * tailFreq - 0.65) * 0.09 + gallopTailBob * 0.6;
      this.houndTail2.rotation.y = Math.sin(time * tailFreq - 0.75) * 0.24 + w2 * 0.80;
      this.houndTail3.rotation.x = 0.08 + Math.cos(time * tailFreq - 1.30) * 0.12;
      this.houndTail3.rotation.y = Math.sin(time * tailFreq - 1.45) * 0.30 + w2 * 0.90;
      this.houndTail4.rotation.x = 0.06 + Math.cos(time * tailFreq - 1.95) * 0.15;
      this.houndTail4.rotation.y = Math.sin(time * tailFreq - 2.10) * 0.36 + w3 * 1.0;

      // Flickering ember brush, flank slipstream vanes & strictly clamped HDR glow (<= 1.8)
      const flicker = 0.90 + 0.14 * Math.sin(time * 24) + 0.07 * Math.cos(time * 37);
      this.houndFlameTip.scale.set(0.92 * flicker, 1.04 * flicker, (1.06 + sprintK * 0.40) * flicker);
      const emberBoost = 0.90 + sprintK * 0.14 + Math.sin(time * 8.5) * 0.06;
      setClampedRGB(this.houndEmberMat.color, 1.68 * emberBoost, 0.60 * emberBoost, 0.14 * emberBoost, MAX_HDR);
      setClampedRGB(this.houndFlameMat.color, 1.74 * flicker, 0.54 * flicker, 0.12 * flicker, MAX_HDR);

      const houndDashK = clamp(smoothstep(3.2, 10.0, hSpeed) + (onGround ? 0 : 0.65), 0, 1);
      this.houndDashWake.visible = houndDashK > 0.02;
      this.houndDashWake.scale.set(0.84 + houndDashK * 0.34, 0.86 + houndDashK * 0.24, 0.55 + houndDashK * 0.95);
      this.houndDashWake.rotation.y = clamp(-this.tailWhipLag1 * 0.07, -0.24, 0.24);
      this.houndWakeMat.opacity = clamp(houndDashK * 0.78, 0, 0.82);
      setClampedRGB(this.houndWakeMat.color, 1.72 * emberBoost, 0.60 * emberBoost, 0.16 * emberBoost, MAX_HDR);

      wakeBaseL = this.houndWakeLBase;
      wakeTipL = this.houndWakeLTip;
      wakeBaseR = this.houndWakeRBase;
      wakeTipR = this.houndWakeRTip;
    } else if (mountKey === 'cloud_strider_bridle') {
      const stride = smoothstep(0.15, 2.5, hSpeed);
      this.stridePhase += step * (2.6 + hSpeed * 1.65);
      this.wingPhase += step * (onGround ? 3.4 : 11.8);
      const targetFlare = onGround ? clamp(sprintK * 0.34 + this.landCompress * 0.50, 0, 0.66) : 1.0;
      this.wingFlare = lerp(this.wingFlare, targetFlare, switched || step <= 0 ? 1 : 1 - Math.exp(-10 * step));

      const breath = Math.sin(time * 3.0);

      if (onGround) {
        const bob = Math.pow(Math.abs(Math.sin(this.stridePhase)), 0.8) * 0.09 * stride + breath * 0.018;
        const compressDrop = this.landCompress * 0.20;
        this.striderBody.position.y = 0.80 + bob - compressDrop;
        this.striderBody.rotation.x = 0.05 + stride * 0.16 - this.landCompress * 0.12;

        // Articulated 4-joint digitigrade sprint cycle (hip -> knee -> ankle -> talon) + 2-beat talon dust rings
        for (let i = 0; i < 2; i++) {
          const rig = this.striderLegRigs[i];
          const legPhase = this.stridePhase + i * Math.PI;
          const pose = evalRaptorStride(legPhase);
          const asym = i === 0 ? 0.05 : -0.05;

          const idleHip = -0.26 + asym - breath * 0.02;
          const idleKnee = 0.62 + breath * 0.03;
          const idleAnkle = -0.42 - breath * 0.02;
          const idleTalon = 0.06;

          rig.hip.rotation.x = lerp(idleHip, pose.hip, stride) - this.landCompress * 0.34;
          rig.knee.rotation.x = lerp(idleKnee, pose.knee, stride) + this.landCompress * 0.58;
          rig.ankle.rotation.x = lerp(idleAnkle, pose.ankle, stride) - this.landCompress * 0.34;
          rig.talon.rotation.x = lerp(idleTalon, pose.talon, stride) + this.landCompress * 0.20;

          // Detect 2-beat talon footplant crossing (u = 0.36) to emit storm-mist/cyan dust ring
          const legU = wrap01(legPhase);
          if (this.legPhaseTracked && hSpeed > 1.2 && MountView.crossedPhase(this.prevStriderLegU[i], legU, 0.36)) {
            spawnLocalDust(
              i === 0 ? -0.22 : 0.22,
              0.18,
              STRIDER_DUST_INNER,
              STRIDER_DUST_OUTER,
              0.86 + sprintK * 0.24,
              0.44,
            );
          }
          this.prevStriderLegU[i] = legU;
        }
        this.legPhaseTracked = true;
      } else {
        this.legPhaseTracked = false;
        // Midair soar/flap: digitigrade legs fold aerodynamically beneath the keel
        const wingBeat = evalAvianWingbeat(this.wingPhase);
        this.striderBody.position.y = 0.86 - wingBeat.lift * 0.055;
        this.striderBody.rotation.x = clamp(vy * 0.028, -0.22, 0.26);
        for (let i = 0; i < 2; i++) {
          const rig = this.striderLegRigs[i];
          const asym = i === 0 ? 0 : 0.11;
          rig.hip.rotation.x = -0.96 + asym;
          rig.knee.rotation.x = 0.72 - asym * 0.5;
          rig.ankle.rotation.x = -0.86;
          rig.talon.rotation.x = 0.34;
        }
      }

      // Expressive 2-Segment Folding Raptor Wings (downstroke power-snap + elastic outer pinion lag)
      const wb = evalAvianWingbeat(this.wingPhase);
      const flapAmp = 0.08 + this.wingFlare * 0.68;
      const flap = wb.lift * flapAmp;
      const outerLag = wb.outerLagZ * (0.06 + this.wingFlare * 0.52);
      const sweepY = lerp(0.88, 0.08, this.wingFlare);
      const liftZ = lerp(-0.24, 0.12, this.wingFlare) + flap;
      const twistX = 0.10 + wb.twistX * this.wingFlare;
      const bankWingTrim = clamp(this.smoothBank * 0.34, -0.18, 0.18);

      this.wingL.rotation.set(twistX, sweepY, -liftZ + bankWingTrim);
      this.wingR.rotation.set(twistX, -sweepY, liftZ + bankWingTrim);

      // Outer pinion folds neatly along flanks on ground, snaps wide & flexes aerodynamically in air
      const outerFoldY = lerp(1.08, wb.outerFoldY, this.wingFlare);
      this.wingOuterL.rotation.set(0, outerFoldY, -outerLag);
      this.wingOuterR.rotation.set(0, -outerFoldY, outerLag);

      // Alert predatory neck, gaze tracking, articulated lower beak (`striderJaw`) & crown crest (`striderCrest`)
      this.striderNeck.rotation.x = -0.08 - stride * 0.10 + Math.sin(this.stridePhase * 2) * 0.035 * stride;
      this.striderNeck.rotation.y = clamp(this.smoothYawRate * 0.06, -0.22, 0.22);
      this.striderHead.rotation.x = 0.06 + stride * 0.08 + Math.sin(this.stridePhase * 2) * 0.03 * stride;
      this.striderHead.rotation.y = clamp(this.smoothYawRate * 0.08, -0.26, 0.26);

      const jawSnap = clamp(sprintK * 0.18 + (onGround ? 0 : 0.22) + this.landCompress * 0.24, 0, 0.42);
      this.striderJaw.rotation.x = 0.02 + Math.max(0, breath) * 0.04 + jawSnap;

      const crestFlare = clamp(sprintK * 0.38 + (onGround ? 0 : 0.55) + this.landCompress * 0.32, 0, 0.85);
      this.striderCrest.rotation.x = -crestFlare * 0.42 + Math.sin(time * 9.0) * 0.04 * (0.3 + crestFlare);
      this.striderCrest.scale.set(1 + crestFlare * 0.16, 1 + crestFlare * 0.12, 1 + crestFlare * 0.10);

      // Multi-segment fanning curved tail plumes bank & lag with turn rate
      const tailBankZ = clamp(-this.smoothBank * 0.85, -0.38, 0.38);
      const tailYaw1 = clamp(-this.tailWhipLag1 * 0.09, -0.32, 0.32);
      const tailYaw2 = clamp(-this.tailWhipLag2 * 0.12, -0.38, 0.38);
      this.striderTail.rotation.set(
        Math.sin(time * 5.0) * 0.045 + (onGround ? 0.04 : -0.18),
        tailYaw1,
        tailBankZ,
      );
      this.striderTailTip.rotation.set(
        Math.cos(time * 5.0 - 0.6) * 0.05 + (onGround ? 0.02 : -0.08),
        tailYaw2 * 0.75,
        tailBankZ * 0.45,
      );
      const plumeFan = lerp(0.16, 0.46, this.wingFlare);
      this.striderTailPlumeL.rotation.y = -plumeFan;
      this.striderTailPlumeR.rotation.y = plumeFan;

      // Strictly clamped electric cyan storm glow (<= 1.8) + tail slipstream ribbons
      const cyanPulse = 0.88 + (onGround ? sprintK * 0.08 : 0.14) + Math.sin(time * 9.0) * 0.05;
      setClampedRGB(this.striderCyanMat.color, 0.42 * cyanPulse, 1.36 * cyanPulse, 1.72 * cyanPulse, MAX_HDR);
      setClampedRGB(this.striderFeatherGlowMat.color, 0.46 * cyanPulse, 1.44 * cyanPulse, 1.76 * cyanPulse, MAX_HDR);

      const strDashK = clamp(smoothstep(3.2, 10.0, hSpeed) + (onGround ? 0 : 0.75), 0, 1);
      this.striderDashWake.visible = strDashK > 0.02;
      this.striderDashWake.scale.set(0.84 + strDashK * 0.34, 1.0, 0.55 + strDashK * 0.95);
      this.striderWakeMat.opacity = clamp(strDashK * 0.76, 0, 0.80);
      setClampedRGB(this.striderWakeMat.color, 0.44 * cyanPulse, 1.44 * cyanPulse, 1.76 * cyanPulse, MAX_HDR);

      wakeBaseL = this.striderWakeLBase;
      wakeTipL = this.striderWakeLTip;
      wakeBaseR = this.striderWakeRBase;
      wakeTipR = this.striderWakeRTip;
    } else {
      // Astral Hoverboard (`astral_hoverboard`): floating bob, banking roll/pitch, counter-rotating grav-rings,
      // strictly clamped NormalBlending HDR thrusters (<= 1.8), and articulated energy-vane wake ribbons
      const hoverBob = Math.sin(time * 3.4) * 0.068 + Math.cos(time * 6.2) * 0.016;
      const jumpLift = onGround ? 0 : clamp(0.06 + vy * 0.010, 0.02, 0.14);
      const sprintLift = sprintK * 0.09;
      const bankLift = Math.abs(this.smoothBank) * 0.52;
      this.boardHull.position.y = 0.34 + hoverBob + jumpLift + sprintLift + bankLift - this.landCompress * 0.10;

      this.boardHull.rotation.z = Math.sin(time * 2.4) * 0.028 + this.smoothBank * 0.26;
      this.boardHull.rotation.x = clamp(vy * 0.016 + sprintK * 0.055 - this.landCompress * 0.09, -0.20, 0.20);

      // Dynamic canted stabilizer winglet flare with speed & bank
      const stabFlare = sprintK * 0.16 + (onGround ? 0 : 0.12);
      this.stabL.rotation.z = 1.12 - stabFlare + clamp(this.smoothBank * 0.24, -0.18, 0.18);
      this.stabR.rotation.z = -1.12 + stabFlare + clamp(this.smoothBank * 0.24, -0.18, 0.18);

      // Twin counter-rotating runic grav-rings underneath
      const ringSpin = 4.2 + speedK * 4.0;
      this.antiGravRingF.rotation.z = time * ringSpin;
      this.antiGravRingR.rotation.z = -time * (ringSpin * 0.84);
      const ringPulse = 0.92 + 0.09 * Math.sin(time * 7.5) + sprintK * 0.16 + (onGround ? 0 : 0.08);
      this.antiGravRingF.scale.setScalar(ringPulse);
      this.antiGravRingR.scale.setScalar(ringPulse);

      const counterPitchX = clamp(-this.boardHull.rotation.x * 0.95 - this.smoothPitch * 0.90, -0.36, 0.36);

      // Twin pulsing plasma thruster cones elongate sharply when moving fast / sprinting (counter-pitched off ground)
      const flameFlicker = 0.91 + 0.12 * Math.sin(time * 31) + 0.06 * Math.cos(time * 47);
      const thrustLen = (0.54 + speedK * 0.78 + sprintK * 1.32) * flameFlicker;
      const thrustRad = 0.86 + sprintK * 0.34;
      this.thrusterL.scale.set(thrustRad, thrustRad, thrustLen);
      this.thrusterR.scale.set(thrustRad, thrustRad, thrustLen * (0.94 + 0.10 * Math.sin(time * 27 + 1.1)));
      this.thrusterL.rotation.x = counterPitchX * 0.95;
      this.thrusterR.rotation.x = counterPitchX * 0.95;

      // Articulated 2-segment sculpted energy-vane wake ribbons elongate & stream parallel to ground (never clipping floor)
      const wakeLen = 0.38 + speedK * 0.48 + sprintK * 0.42 + (onGround ? 0 : 0.14);
      const wakeWidth = 0.74 + sprintK * 0.26 + Math.sin(time * 14) * 0.035;
      this.boardWake.scale.set(wakeWidth, 1.0, wakeLen);
      this.boardWake.rotation.set(
        counterPitchX,
        clamp(-this.tailWhipLag1 * 0.08, -0.28, 0.28),
        Math.sin(time * 9.5) * 0.035,
      );
      this.boardWakeSeg2.rotation.y = clamp(-this.tailWhipLag2 * 0.12, -0.38, 0.38);
      this.boardWakeSeg2.rotation.x = Math.sin(time * 12.0 - 0.8) * 0.035;
      this.wakePlumeMat.opacity = clamp(0.42 + speedK * 0.30 + sprintK * 0.18, 0.38, 0.88);
      this.wakeCoreMat.opacity = clamp(0.46 + speedK * 0.24 + sprintK * 0.14, 0.42, 0.82);

      // Periodic arcane-violet grav-ripple ring when skimming at high speed near ground
      if (onGround && hSpeed > 4.5) {
        this.boardRippleTimer += step;
        if (this.boardRippleTimer >= 0.18) {
          this.boardRippleTimer = 0;
          spawnLocalDust(0, 0.45, BOARD_DUST_INNER, BOARD_DUST_OUTER, 1.02 + sprintK * 0.26, 0.44);
        }
      } else {
        this.boardRippleTimer = 0.12;
      }

      // Strictly clamped NormalBlending HDR magenta-violet cores (<= 1.8)
      const riftBoost = 0.88 + sprintK * 0.14 + Math.sin(time * 8.0) * 0.06;
      setClampedRGB(this.boardRiftMat.color, 1.58 * riftBoost, 0.34 * riftBoost, 1.46 * riftBoost, MAX_HDR);
      setClampedRGB(this.boardRingMat.color, 1.36 * riftBoost, 0.54 * riftBoost, 1.72 * riftBoost, MAX_HDR);
      setClampedRGB(this.thrusterOuterMat.color, 1.54 * riftBoost, 0.36 * riftBoost, 1.48 * riftBoost, MAX_HDR);
      setClampedRGB(this.thrusterCoreMat.color, 1.70 * riftBoost, 1.04 * riftBoost, 1.68 * riftBoost, MAX_HDR);
      setClampedRGB(this.wakeCoreMat.color, 0.24 * riftBoost, 0.10 * riftBoost, 0.38 * riftBoost, MAX_HDR);
      setClampedRGB(this.wakePlumeMat.color, 1.42 * riftBoost, 0.52 * riftBoost, 1.70 * riftBoost, MAX_HDR);

      wakeBaseL = this.boardWakeLBase;
      wakeTipL = this.boardWakeLTip;
      wakeBaseR = this.boardWakeRBase;
      wakeTipR = this.boardWakeRTip;
    }

    // Sync world matrices before sampling live anchor markers into world-space elemental dash wake ribbons
    this.group.updateMatrixWorld(true);
    const trailEmitting = hSpeed > 3.2 || !onGround;
    this.wakeTrailL.update(step, time, wakeBaseL, wakeTipL, trailEmitting);
    this.wakeTrailR.update(step, time, wakeBaseR, wakeTipR, trailEmitting);
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this._activeMount = null;
    this.group.visible = false;
    this.clearDustRings();
    this.wakeTrailL.dispose(this.scene);
    this.wakeTrailR.dispose(this.scene);
    this.scene.remove(this.group);
    this.scene.remove(this.worldFxGroup);
    for (let i = 0; i < this.geometries.length; i++) this.geometries[i].dispose();
    for (let i = 0; i < this.materials.length; i++) this.materials[i].dispose();
    this.geometries.length = 0;
    this.materials.length = 0;
  }
}
