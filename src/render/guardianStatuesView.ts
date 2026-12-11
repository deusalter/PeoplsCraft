// Sculpted 3D Ancient Guardian Statues (`GuardianStatuesView`):
// Renders four pooled, zero-allocation, sculpted & proximity-resonant ancient guardian statues
// for sunlit sandstone bastions, alabaster sky-citadels, volcanic hollow calderas, and twilight
// cleft-moon groves in PeoplsCraft:
//   1. Sentinel Knight Statue (`sentinel_knight`, height ~3.95m, minY = 0.000):
//      - 2-step octagonal chamfered sandstone plinth inlaid with proud antique-bronze trim bands,
//        corner bosses, golden plinth seal runes, and a recessed ward shimmer (`KNIGHT_WARD_FRAG`).
//      - Heroic V-tapered armored sandstone-and-bronze sentinel standing in a grounded staggered
//        stance with flared sabatons, sculpted greaves, domed knee cops, overlapping layered
//        tassets, carved chest heraldry, layered curved shoulder pauldrons, and a thick multi-fold
//        draped stone mantle cascading down the left shoulder and back to the plinth top.
//      - Articulated bent gauntleted arms solemnly clasping the pommel of a colossal grounded
//        stone greatsword planted vertically into the plinth center (`z = +0.44`) with a sweeping
//        winged antique-bronze crossguard and dark-iron fuller groove.
//      - Faceted greathelm crowned by a sweeping curved bronze crest plume (`maxY ~ 3.95m`),
//        recessed warm-gold glowing visor ember slit (`<= 1.78` HDR), and 6 hovering golden dust
//        motes (`knightDustPivot`) drifting slowly upward around the greatsword.
//   2. Seraph Watcher Statue (`seraph_watcher`, height ~4.15m, minY = 0.000):
//      - Stepped octagonal alabaster-marble dais with gilded moldings rising into a 12-fluted
//        alabaster column topped by an ornate gilded volute capital (`y = 0.00..1.35m`).
//      - Hooded alabaster sky-guardian draped in fluted marble robes with an antique-gold stole
//        sash, shadowed serene visor beneath a pointed hood, and two gracefully curved robed
//        forearms reaching forward to cradle the levitating orb.
//      - 4 sweeping tiered carved stone wings: 2 grand upper feathered alabaster-and-gold wings
//        arching high above the shoulders (`maxY ~ 4.15m`) + 2 lower curved secondary stone wings
//        fanning outward with gleaming antique-gold leading edges.
//      - Levitating faceted azure starlight orb (`orbPivot`, `y = 2.45m, z = +0.42m`, `<= 1.78` HDR)
//        encircled by a tilted rotating antique-gold micro-halo (`seraphHaloPivot`) and a custom
//        GLSL azure starlight shimmer (`SERAPH_ORB_AURA_FRAG`, NormalBlending, `<= 1.80` HDR).
//   3. Basalt Colossus Idol (`basalt_colossus_idol`, height ~3.75m, minY = 0.000):
//      - Stepped fractured volcanic-basalt plinth ringed by 8 jagged dark-obsidian rock spurs and
//        a subtle pulsing magma-fissure ground ring (`COLOSSUS_RUNE_FRAG`, NormalBlending).
//      - Colossal broad-shouldered volcanic-basalt monolith torso and stern angular stone mask/brow
//        inlaid with proud glowing molten-amber geometric fissure veins and blazing furnace eyes
//        (`<= 1.78` HDR).
//      - Twin massive sweeping curved dark-obsidian ram-horns (`maxY ~ 3.75m`) belted with glowing
//        molten-amber collars.
//      - Twin hovering runic basalt shoulder-stones (`shoulderL`, `shoulderR`, `x = +-1.18, y = 2.25m`)
//        inlaid with molten-amber rune strips, bobbing asynchronously and brightening on resonance.
//   4. Eclipse Owl Totem (`eclipse_owl_totem`, height ~4.10m, minY = 0.000):
//      - Stepped octagonal twilight-slate & burnished-silver plinth rising into a tapered runic
//        monolith column etched with glowing silver-violet vertical lunar glyphs (`y = 0.00..1.75m`).
//      - Carved nocturnal owl guardian gripping the column capital with curved silver-bronze talons,
//        featuring layered scalloped chest plumage, folded slate-and-silver mantle wings, horned
//        ear-tuft crests, a hooked burnished-silver beak, and luminous violet-gold eyes (`<= 1.78` HDR).
//      - Slowly rotating beveled burnished-silver & violet-inlaid cleft crescent-moon halo ring
//        (`moonHaloPivot`, `y = 3.25m, z = -0.18m`, `r ~ 0.85m`, clear daylight gap behind crown)
//        studded with 4 silver star-pips rotating smoothly around Z + lavender-silver crescent aura
//        (`ECLIPSE_HALO_FRAG`, NormalBlending, `<= 1.80` HDR).
//
// Craft & WebGL2 invariants:
//   - 100% lofted, swept, fluted, curved & faceted sculpted geometry (zero cubic primitives).
//   - THREE.NormalBlending strictly on every material and custom GLSL shader.
//   - HDR strictly clamped <= 1.80 (`GUARDIAN_STATUE_MAX_HDR`) across colors, uniforms & GLSL.
//   - WebGL2 shader safety: custom vertex shader uses pure `position` + `uv` + uniforms only.
//   - Explicit sRGB-to-linear vertex color decoding (`Math.pow(c, 2.2)`) finite in [0, 1].
//   - Per-part transform & world-space lighting re-bake BEFORE merging so materials stay distinct.
//   - Every mesh has >= 12 vertices with valid finite positions & normals; flush grounding minY = 0.000.
//   - Zero per-frame heap allocations inside `syncStatues()`, `setStatue()`, `removeStatue()`, `update()`.
import * as THREE from 'three';
import { clamp, lerp, smoothstep } from '../core/noise';
import {
  buildCurvedHornGeo,
  buildCurvedPlateGeo,
  buildLoftedArmorGeo,
  setClampedRGB,
  type LoftRing,
  type RGB,
} from './bossRig';

// ============================================================================
// 1. Public API Contract Types & Constants
// ============================================================================

export type GuardianStatueKind =
  | 'sentinel_knight'
  | 'seraph_watcher'
  | 'basalt_colossus_idol'
  | 'eclipse_owl_totem';

export const GUARDIAN_STATUE_MAX_HDR = 1.8;
export const GUARDIAN_PROXIMITY_RADIUS = 8.0;

export const GUARDIAN_STATUE_KINDS: readonly GuardianStatueKind[] = [
  'sentinel_knight',
  'seraph_watcher',
  'basalt_colossus_idol',
  'eclipse_owl_totem',
] as const;

export interface GuardianStatueSpec {
  readonly kind: GuardianStatueKind;
  readonly label: string;
  readonly biomeTheme: string;
  readonly footprintRadius: number;
  readonly approxHeight: number;
  readonly defaultScale: number;
  readonly maxHdr: number;
}

export const GUARDIAN_STATUE_SPECS: Readonly<Record<GuardianStatueKind, GuardianStatueSpec>> = {
  sentinel_knight: {
    kind: 'sentinel_knight',
    label: 'Sentinel Knight Statue',
    biomeTheme: 'Sunlit Sandstone Bastion',
    footprintRadius: 1.55,
    approxHeight: 3.95,
    defaultScale: 1.0,
    maxHdr: 1.8,
  },
  seraph_watcher: {
    kind: 'seraph_watcher',
    label: 'Seraph Watcher Statue',
    biomeTheme: 'Alabaster Sky-Citadel',
    footprintRadius: 1.65,
    approxHeight: 4.15,
    defaultScale: 1.0,
    maxHdr: 1.8,
  },
  basalt_colossus_idol: {
    kind: 'basalt_colossus_idol',
    label: 'Basalt Colossus Idol',
    biomeTheme: 'Volcanic Hollow Caldera',
    footprintRadius: 1.7,
    approxHeight: 3.75,
    defaultScale: 1.0,
    maxHdr: 1.8,
  },
  eclipse_owl_totem: {
    kind: 'eclipse_owl_totem',
    label: 'Eclipse Owl Totem',
    biomeTheme: 'Twilight Cleft-Moon Grove',
    footprintRadius: 1.5,
    approxHeight: 4.1,
    defaultScale: 1.0,
    maxHdr: 1.8,
  },
};

export interface GuardianStatueEntry {
  id: string;
  kind: GuardianStatueKind;
  x: number;
  y: number;
  z: number;
  yaw?: number;
  scale?: number;
  seed?: number;
  resonance?: number; // 0..1 explicit proximity / awakening resonance
}

export interface GuardianStatuesViewOptions {
  maxStatues?: number; // default 16
}

const TAU = Math.PI * 2;
const KNIGHT_MOTE_COUNT = 6;

function resolveKindIndex(kind: unknown): number {
  switch (kind) {
    case 'sentinel_knight':
      return 0;
    case 'seraph_watcher':
      return 1;
    case 'basalt_colossus_idol':
      return 2;
    case 'eclipse_owl_totem':
      return 3;
    default:
      return -1;
  }
}

function hashIdToUnitSeed(id: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < id.length; i++) {
    h ^= id.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return (h & 0xffffff) / 0x1000000;
}

// ============================================================================
// 2. Shared Scratch Objects & Sculpted Geometry Utilities
// ============================================================================

const SCRATCH_M4 = new THREE.Matrix4();
const SCRATCH_POS = new THREE.Vector3();
const SCRATCH_EULER = new THREE.Euler();
const SCRATCH_QUAT = new THREE.Quaternion();
const SCRATCH_SCALE = new THREE.Vector3();
const SCRATCH_COLOR = new THREE.Color();

function srgbToLinear(c: number): number {
  const s = Number.isFinite(c) ? clamp(c, 0, 1) : 0;
  return clamp(Math.pow(s, 2.2), 0, 1);
}

interface GuardianBakeOpts {
  keyDir?: readonly [number, number, number];
  aoStrength?: number;
  rimPower?: number;
  rimStrength?: number;
  metallicSpec?: number;
  decodeSrgb?: boolean;
  maxUpwardLinearLum?: number;
  upwardCapMode?: 'y' | 'xy' | 'all';
  maxLinearChannel?: number;
}

/**
 * Guardian-specific vertex baker replacing `bakeSculptedGeo`:
 * - Dampens grazing Fresnel rim on upward-facing normals by `Math.pow(1 - Math.max(0, ny), 1.4)`
 *   so flat top caps and plinth steps receive ZERO grazing rim blowout.
 * - Removes any `+ Math.max(0, ny) * 0.10` vertical boost.
 * - Decodes sRGB -> linear via `Math.pow(c, 2.2)` (unless `decodeSrgb === false`), smoothly
 *   enforces per-material upward-facing (`ny > 0.5`) linear luminance ceilings, and clamps
 *   every vertex color channel strictly <= 0.90 (`0.895`) for museum-grade ACES contrast.
 */
function bakeGuardianGeo(
  geo: THREE.BufferGeometry,
  base: RGB,
  rim: RGB,
  opts: GuardianBakeOpts = {},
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

  const [lxRaw, lyRaw, lzRaw] = opts.keyDir ?? [0.38, 0.72, 0.58];
  const lLen = Math.hypot(lxRaw, lyRaw, lzRaw) || 1;
  const lx = lxRaw / lLen;
  const ly = lyRaw / lLen;
  const lz = lzRaw / lLen;

  const aoStrength = opts.aoStrength ?? 0.26;
  const rimPower = opts.rimPower ?? 1.9;
  const rimStrength = opts.rimStrength ?? 0.42;
  const metallicSpec = opts.metallicSpec ?? 0.2;
  const decodeSrgb = opts.decodeSrgb !== false;
  const maxUpLum = opts.maxUpwardLinearLum;
  const upMode = opts.upwardCapMode ?? 'y';
  const maxCh = opts.maxLinearChannel ?? 0.895;

  const hx = lx * 0.65;
  const hy = (ly + 0.32) * 0.65;
  const hz = (lz + 0.88) * 0.65;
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
    const diffuse = 0.34 + 0.62 * smoothstep(-0.62, 0.9, ndl);
    const ao = 1 - aoStrength * (1 - yNorm) * (1 - Math.max(0, ny) * 0.42);
    const upRimDamp = Math.pow(clamp(1 - Math.max(0, ny), 0, 1), 1.4);
    const spec =
      Math.pow(clamp(nx * hnx + ny * hny + nz * hnz, 0, 1), 10) *
      metallicSpec *
      (0.2 + 0.8 * upRimDamp);
    const rimAmt = Math.pow(clamp(1 - Math.abs(nz), 0, 1), rimPower) * rimStrength * upRimDamp;

    const lit = diffuse * ao;
    const rawR = clamp(base[0] * lit + rim[0] * rimAmt + spec * (0.36 + base[0]), 0, 0.95);
    const rawG = clamp(base[1] * lit + rim[1] * rimAmt + spec * (0.36 + base[1]), 0, 0.95);
    const rawB = clamp(base[2] * lit + rim[2] * rimAmt + spec * (0.36 + base[2]), 0, 0.95);

    let r = decodeSrgb ? srgbToLinear(rawR) : rawR;
    let g = decodeSrgb ? srgbToLinear(rawG) : rawG;
    let b = decodeSrgb ? srgbToLinear(rawB) : rawB;

    if (decodeSrgb && maxUpLum !== undefined) {
      let upWeight = 0;
      if (upMode === 'all') {
        upWeight = 1;
      } else if (upMode === 'xy') {
        upWeight = smoothstep(0.32, 0.48, Math.hypot(nx, ny));
      } else {
        upWeight = smoothstep(0.34, 0.49, ny);
      }
      if (upWeight > 0) {
        const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
        if (lum > maxUpLum) {
          const targetLum = lerp(lum, maxUpLum, upWeight);
          const s = targetLum / lum;
          r *= s;
          g *= s;
          b *= s;
        }
      }
    }

    col[i * 3] = Number.isFinite(r) ? clamp(r, 0, maxCh) : 0;
    col[i * 3 + 1] = Number.isFinite(g) ? clamp(g, 0, maxCh) : 0;
    col[i * 3 + 2] = Number.isFinite(b) ? clamp(b, 0, maxCh) : 0;
  }

  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return geo;
}

/**
 * Enforces an exact upward-facing linear luminance ceiling & channel cap across a merged
 * static geometry so no plinth cap or animated static part can ever blow out under ACES.
 */
function enforceGuardianShadeCeiling(
  geo: THREE.BufferGeometry,
  maxUpwardLinearLum: number,
  upwardCapMode: 'y' | 'xy' | 'all' = 'y',
  maxLinearChannel = 0.895,
): THREE.BufferGeometry {
  const nAttr = geo.attributes.normal as THREE.BufferAttribute | undefined;
  const cAttr = geo.attributes.color as THREE.BufferAttribute | undefined;
  if (!nAttr || !cAttr) return geo;
  const count = cAttr.count;
  for (let i = 0; i < count; i++) {
    const nx = nAttr.getX(i);
    const ny = nAttr.getY(i);
    let r = clamp(cAttr.getX(i), 0, maxLinearChannel);
    let g = clamp(cAttr.getY(i), 0, maxLinearChannel);
    let b = clamp(cAttr.getZ(i), 0, maxLinearChannel);

    let upWeight = 0;
    if (upwardCapMode === 'all') {
      upWeight = 1;
    } else if (upwardCapMode === 'xy') {
      upWeight = smoothstep(0.32, 0.48, Math.hypot(nx, ny));
    } else {
      upWeight = smoothstep(0.34, 0.49, ny);
    }
    if (upWeight > 0) {
      const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
      if (lum > maxUpwardLinearLum) {
        const targetLum = lerp(lum, maxUpwardLinearLum, upWeight);
        const s = targetLum / lum;
        r *= s;
        g *= s;
        b *= s;
      }
    }
    cAttr.setXYZ(i, clamp(r, 0, maxLinearChannel), clamp(g, 0, maxLinearChannel), clamp(b, 0, maxLinearChannel));
  }
  cAttr.needsUpdate = true;
  return geo;
}

/**
 * Samples the exact front (+Z) triangle surface Z of a `buildLoftedArmorGeo` cross-section
 * at world `(x, y)` so inlaid veins, cores, and chest reliefs hug the lofted stone flush
 * to sub-millimeter precision with zero hovering gaps or clipping pockets.
 */
function sampleLoftFrontSurfaceZ(
  rings: readonly LoftRing[],
  sides: number,
  x: number,
  y: number,
): number {
  const nRings = rings.length;
  if (nRings === 0) return 0;

  let r0 = 0;
  let r1 = 0;
  let t = 0;
  if (y <= rings[0].y) {
    r0 = 0;
    r1 = 0;
    t = 0;
  } else if (y >= rings[nRings - 1].y) {
    r0 = nRings - 1;
    r1 = nRings - 1;
    t = 0;
  } else {
    for (let r = 0; r < nRings - 1; r++) {
      if (y >= rings[r].y && y <= rings[r + 1].y) {
        r0 = r;
        r1 = r + 1;
        const span = rings[r1].y - rings[r0].y;
        t = span > 1e-6 ? (y - rings[r0].y) / span : 0;
        break;
      }
    }
  }

  const evalRingVert = (ring: LoftRing, s: number): [number, number] => {
    const a = (s / sides) * TAU;
    const sa = Math.sin(a);
    const ca = Math.cos(a);
    const xOff = ring.xOff ?? 0;
    const zOff = ring.zOff ?? 0;
    const fCrest = ring.frontCrest ?? 0;
    const bCrest = ring.backCrest ?? 0;
    const sFlare = ring.sideFlare ?? 0;
    const vx = xOff + sa * ring.rx * (1 + sFlare * Math.pow(Math.abs(sa), 3));
    let vz = zOff + ca * ring.rz;
    if (ca > 0.35 && fCrest !== 0) {
      vz += fCrest * Math.pow((ca - 0.35) / 0.65, 2.2);
    } else if (ca < -0.35 && bCrest !== 0) {
      vz -= bCrest * Math.pow((-ca - 0.35) / 0.65, 2.2);
    }
    return [vx, vz];
  };

  const verts: [number, number][] = [];
  for (let s = 0; s < sides; s++) {
    const [x0, z0] = evalRingVert(rings[r0], s);
    const [x1, z1] = evalRingVert(rings[r1], s);
    verts.push([lerp(x0, x1, t), lerp(z0, z1, t)]);
  }

  let bestZ = -Infinity;
  for (let s = 0; s < sides; s++) {
    const [ax, az] = verts[s];
    const [bx, bz] = verts[(s + 1) % sides];
    const minX = Math.min(ax, bx) - 1e-5;
    const maxX = Math.max(ax, bx) + 1e-5;
    if (x >= minX && x <= maxX) {
      const dx = bx - ax;
      const u = Math.abs(dx) > 1e-6 ? clamp((x - ax) / dx, 0, 1) : 0.5;
      const z = lerp(az, bz, u);
      if (z > bestZ) bestZ = z;
    }
  }

  if (!Number.isFinite(bestZ)) {
    // Clamp to nearest side silhouette vertex if x slightly exceeds outer radius
    let nearestDist = Infinity;
    for (let s = 0; s < sides; s++) {
      const d = Math.abs(verts[s][0] - x);
      if (d < nearestDist) {
        nearestDist = d;
        bestZ = verts[s][1];
      }
    }
  }
  return Number.isFinite(bestZ) ? bestZ : 0;
}

/** Evaluates a smooth centripetal Catmull-Rom 3D spline into `totalSamples` evenly spaced points. */
function sampleCatmullRom3D(
  ctrl: readonly (readonly [number, number, number])[],
  totalSamples: number,
): [number, number, number][] {
  const n = ctrl.length;
  if (n < 2 || totalSamples < 2) return ctrl.map((p) => [p[0], p[1], p[2]]);
  const out: [number, number, number][] = [];
  const segCount = n - 1;
  for (let i = 0; i < totalSamples; i++) {
    const globalU = (i / (totalSamples - 1)) * segCount;
    const seg = Math.min(segCount - 1, Math.floor(globalU));
    const u = globalU - seg;
    const u2 = u * u;
    const u3 = u2 * u;

    const p0 = ctrl[Math.max(0, seg - 1)];
    const p1 = ctrl[seg];
    const p2 = ctrl[Math.min(n - 1, seg + 1)];
    const p3 = ctrl[Math.min(n - 1, seg + 2)];

    const evalAxis = (k: 0 | 1 | 2): number =>
      0.5 *
      (2 * p1[k] +
        (-p0[k] + p2[k]) * u +
        (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * u2 +
        (-p0[k] + 3 * p1[k] - 3 * p2[k] + p3[k]) * u3);

    out.push([evalAxis(0), evalAxis(1), evalAxis(2)]);
  }
  return out;
}

/** Orients a geometry whose local +Y is its symmetry axis (e.g. a torus ring) along `dir` at `pos`. */
function transformRingAlongTangent(
  geo: THREE.BufferGeometry,
  pos: readonly [number, number, number],
  tangent: readonly [number, number, number],
): THREE.BufferGeometry {
  const tLen = Math.hypot(tangent[0], tangent[1], tangent[2]) || 1;
  SCRATCH_POS.set(tangent[0] / tLen, tangent[1] / tLen, tangent[2] / tLen);
  SCRATCH_SCALE.set(0, 1, 0);
  SCRATCH_QUAT.setFromUnitVectors(SCRATCH_SCALE, SCRATCH_POS);
  SCRATCH_POS.set(pos[0], pos[1], pos[2]);
  SCRATCH_SCALE.set(1, 1, 1);
  SCRATCH_M4.compose(SCRATCH_POS, SCRATCH_QUAT, SCRATCH_SCALE);
  geo.applyMatrix4(SCRATCH_M4);
  return geo;
}

function sanitizePositionsAndNormals(geo: THREE.BufferGeometry): THREE.BufferGeometry {
  if (!geo.attributes.normal) geo.computeVertexNormals();
  const pAttr = geo.attributes.position as THREE.BufferAttribute;
  const nAttr = geo.attributes.normal as THREE.BufferAttribute;
  const pArr = pAttr.array as Float32Array;
  const nArr = nAttr.array as Float32Array;

  for (let i = 0; i < pArr.length; i++) {
    if (!Number.isFinite(pArr[i])) pArr[i] = 0;
  }
  for (let i = 0; i < nArr.length; i += 3) {
    const nx = nArr[i];
    const ny = nArr[i + 1];
    const nz = nArr[i + 2];
    if (
      !Number.isFinite(nx) ||
      !Number.isFinite(ny) ||
      !Number.isFinite(nz) ||
      (nx === 0 && ny === 0 && nz === 0)
    ) {
      nArr[i] = 0;
      nArr[i + 1] = 1;
      nArr[i + 2] = 0;
    }
  }
  pAttr.needsUpdate = true;
  nAttr.needsUpdate = true;
  return geo;
}

function ensureNonIndexedValid(raw: THREE.BufferGeometry): THREE.BufferGeometry {
  const geo = raw.index ? raw.toNonIndexed() : raw;
  if (geo !== raw) raw.dispose();
  geo.computeVertexNormals();
  return sanitizePositionsAndNormals(geo);
}

function clampGeoMinY(geo: THREE.BufferGeometry, floorY = 0): THREE.BufferGeometry {
  const pAttr = geo.attributes.position as THREE.BufferAttribute;
  const arr = pAttr.array as Float32Array;
  let touched = false;
  for (let i = 1; i < arr.length; i += 3) {
    if (arr[i] < floorY) {
      arr[i] = floorY;
      touched = true;
    }
  }
  if (touched) {
    pAttr.needsUpdate = true;
    geo.computeVertexNormals();
    sanitizePositionsAndNormals(geo);
  }
  return geo;
}

function transformGeo(
  geo: THREE.BufferGeometry,
  tx = 0,
  ty = 0,
  tz = 0,
  rx = 0,
  ry = 0,
  rz = 0,
  sx = 1,
  sy = 1,
  sz = 1,
): THREE.BufferGeometry {
  SCRATCH_POS.set(tx, ty, tz);
  SCRATCH_EULER.set(rx, ry, rz, 'YXZ');
  SCRATCH_QUAT.setFromEuler(SCRATCH_EULER);
  SCRATCH_SCALE.set(sx, sy, sz);
  SCRATCH_M4.compose(SCRATCH_POS, SCRATCH_QUAT, SCRATCH_SCALE);
  geo.applyMatrix4(SCRATCH_M4);
  return geo;
}

/**
 * Re-computes world-space normals and re-bakes directional key + rim + AO vertex shading
 * AFTER rotating or positioning each individual material part (BEFORE merging) so vertex
 * colors remain crisp and distinct across stone, bronze, gold, obsidian, and silver parts.
 */
function reBakeAfterTransform(
  geo: THREE.BufferGeometry,
  base: RGB,
  rim: RGB,
  opts: GuardianBakeOpts = {},
): THREE.BufferGeometry {
  const nonIdx = ensureNonIndexedValid(geo);
  return bakeGuardianGeo(nonIdx, base, rim, {
    aoStrength: opts.aoStrength ?? 0.26,
    metallicSpec: opts.metallicSpec ?? 0.24,
    rimStrength: opts.rimStrength ?? 0.42,
    decodeSrgb: opts.decodeSrgb,
    maxUpwardLinearLum: opts.maxUpwardLinearLum,
    upwardCapMode: opts.upwardCapMode,
    maxLinearChannel: opts.maxLinearChannel,
  });
}

function mergeSculptedGeos(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  let totalVerts = 0;
  let hasUv = false;
  for (let i = 0; i < parts.length; i++) {
    parts[i] = ensureNonIndexedValid(parts[i]);
    totalVerts += parts[i].attributes.position.count;
    if (parts[i].attributes.uv) hasUv = true;
  }

  const pos = new Float32Array(totalVerts * 3);
  const nrm = new Float32Array(totalVerts * 3);
  const col = new Float32Array(totalVerts * 3);
  const uv = hasUv ? new Float32Array(totalVerts * 2) : null;
  let off = 0;

  for (let i = 0; i < parts.length; i++) {
    const g = parts[i];
    const pAttr = g.attributes.position as THREE.BufferAttribute;
    const nAttr = g.attributes.normal as THREE.BufferAttribute;
    const cAttr = g.attributes.color as THREE.BufferAttribute | undefined;
    const uAttr = g.attributes.uv as THREE.BufferAttribute | undefined;
    const count = pAttr.count;
    pos.set(pAttr.array as Float32Array, off * 3);
    nrm.set(nAttr.array as Float32Array, off * 3);
    if (cAttr) {
      col.set(cAttr.array as Float32Array, off * 3);
    } else {
      col.fill(1, off * 3, (off + count) * 3);
    }
    if (uv && uAttr) {
      uv.set(uAttr.array as Float32Array, off * 2);
    }
    off += count;
    g.dispose();
  }

  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  merged.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
  merged.setAttribute('color', new THREE.BufferAttribute(col, 3));
  if (uv) merged.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return sanitizePositionsAndNormals(merged);
}

function buildSculptedLoft(
  rings: readonly LoftRing[],
  sides: number,
  base: RGB,
  rim: RGB,
  opts: {
    capTop?: boolean;
    capBottom?: boolean;
    aoStrength?: number;
    metallicSpec?: number;
    rimStrength?: number;
    decodeSrgb?: boolean;
    maxUpwardLinearLum?: number;
    upwardCapMode?: 'y' | 'xy' | 'all';
  } = {},
): THREE.BufferGeometry {
  const geo = ensureNonIndexedValid(buildLoftedArmorGeo(rings, sides, base, rim, opts));
  return bakeGuardianGeo(geo, base, rim, {
    aoStrength: opts.aoStrength ?? 0.26,
    metallicSpec: opts.metallicSpec ?? 0.22,
    rimStrength: opts.rimStrength ?? 0.42,
    decodeSrgb: opts.decodeSrgb,
    maxUpwardLinearLum: opts.maxUpwardLinearLum,
    upwardCapMode: opts.upwardCapMode,
  });
}

interface FlutedRing {
  y: number;
  rx: number;
  rz: number;
  xOff?: number;
  zOff?: number;
  fluteAmp?: number;
  twist?: number;
}

function buildFlutedLoftGeo(
  rings: readonly FlutedRing[],
  sides: number,
  fluteLobes: number,
  base: RGB,
  rim: RGB,
  opts: {
    capTop?: boolean;
    capBottom?: boolean;
    aoStrength?: number;
    metallicSpec?: number;
    rimStrength?: number;
    decodeSrgb?: boolean;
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
    const fAmp = ring.fluteAmp ?? 0;
    const twist = ring.twist ?? 0;
    for (let s = 0; s < sides; s++) {
      const u = s / sides;
      const a = u * TAU + twist;
      const flute = fAmp !== 0 ? 1 + fAmp * Math.cos(u * TAU * fluteLobes) : 1;
      positions.push(
        xOff + Math.sin(a) * ring.rx * flute,
        ring.y,
        zOff + Math.cos(a) * ring.rz * flute,
      );
    }
  }

  for (let r = 0; r < nRings - 1; r++) {
    const rowA = r * sides;
    const rowB = (r + 1) * sides;
    for (let s = 0; s < sides; s++) {
      const sn = (s + 1) % sides;
      indices.push(rowA + s, rowA + sn, rowB + s);
      indices.push(rowA + sn, rowB + sn, rowB + s);
    }
  }

  if (capBottom && nRings > 0) {
    const first = rings[0];
    const cIdx = positions.length / 3;
    positions.push(first.xOff ?? 0, first.y, first.zOff ?? 0);
    for (let s = 0; s < sides; s++) {
      const sn = (s + 1) % sides;
      indices.push(cIdx, sn, s);
    }
  }

  if (capTop && nRings > 0) {
    const last = rings[nRings - 1];
    const lastRow = (nRings - 1) * sides;
    const cIdx = positions.length / 3;
    positions.push(last.xOff ?? 0, last.y, last.zOff ?? 0);
    for (let s = 0; s < sides; s++) {
      const sn = (s + 1) % sides;
      indices.push(cIdx, lastRow + s, lastRow + sn);
    }
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  indexed.setIndex(indices);
  const geo = ensureNonIndexedValid(indexed);
  return bakeGuardianGeo(geo, base, rim, {
    aoStrength: opts.aoStrength ?? 0.26,
    metallicSpec: opts.metallicSpec ?? 0.24,
    rimStrength: opts.rimStrength ?? 0.42,
    decodeSrgb: opts.decodeSrgb,
  });
}

/**
 * Lofts an architectural chamfered relief slab/rune bar with 8 beveled vertical edges and
 * tapered top & bottom bevel caps (zero cubic primitives, >= 192 vertices).
 */
function buildChamferedSlabGeo(
  width: number,
  height: number,
  depth: number,
  bevel: number,
  base: RGB,
  rim: RGB,
  opts: {
    aoStrength?: number;
    metallicSpec?: number;
    rimStrength?: number;
    decodeSrgb?: boolean;
    topTaperX?: number;
    topTaperZ?: number;
  } = {},
): THREE.BufferGeometry {
  const hw = width * 0.5;
  const hd = depth * 0.5;
  const b = Math.min(bevel, hw * 0.42, hd * 0.42, height * 0.36);
  const bY = Math.min(b, height * 0.22);
  const topTaperX = opts.topTaperX ?? 1.0;
  const topTaperZ = opts.topTaperZ ?? 1.0;

  const profileY = [0, bY, height - bY, height];
  const insetXZ = [b * 0.55, 0, 0, b * 0.6];
  const taperLerp = [0, 0.08, 0.92, 1.0];

  const pos: number[] = [];
  const idx: number[] = [];
  const sides = 8;

  for (let r = 0; r < 4; r++) {
    const y = profileY[r];
    const ins = insetXZ[r];
    const tx = lerp(1.0, topTaperX, taperLerp[r]);
    const tz = lerp(1.0, topTaperZ, taperLerp[r]);
    const xOut = Math.max(0.002, hw * tx - ins);
    const zOut = Math.max(0.002, hd * tz - ins);
    const bx = Math.min(b, xOut * 0.44);
    const bz = Math.min(b, zOut * 0.44);
    const xIn = Math.max(0.001, xOut - bx);
    const zIn = Math.max(0.001, zOut - bz);

    const ringPts: readonly [number, number][] = [
      [-xIn, zOut],
      [xIn, zOut],
      [xOut, zIn],
      [xOut, -zIn],
      [xIn, -zOut],
      [-xIn, -zOut],
      [-xOut, -zIn],
      [-xOut, zIn],
    ];
    for (let s = 0; s < sides; s++) {
      pos.push(ringPts[s][0], y, ringPts[s][1]);
    }
  }

  for (let r = 0; r < 3; r++) {
    const rowA = r * sides;
    const rowB = (r + 1) * sides;
    for (let s = 0; s < sides; s++) {
      const sn = (s + 1) % sides;
      idx.push(rowA + s, rowA + sn, rowB + s);
      idx.push(rowA + sn, rowB + sn, rowB + s);
    }
  }

  const botC = pos.length / 3;
  pos.push(0, 0, 0);
  for (let s = 0; s < sides; s++) {
    const sn = (s + 1) % sides;
    idx.push(botC, sn, s);
  }

  const topC = pos.length / 3;
  const lastRow = 3 * sides;
  pos.push(0, height, 0);
  for (let s = 0; s < sides; s++) {
    const sn = (s + 1) % sides;
    idx.push(topC, lastRow + s, lastRow + sn);
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  indexed.setIndex(idx);
  const geo = ensureNonIndexedValid(indexed);
  return bakeGuardianGeo(geo, base, rim, {
    aoStrength: opts.aoStrength ?? 0.26,
    metallicSpec: opts.metallicSpec ?? 0.24,
    rimStrength: opts.rimStrength ?? 0.4,
    decodeSrgb: opts.decodeSrgb,
  });
}

/**
 * Sweeps a faceted cross-section along an arbitrary 3D polyline using a parallel-transport frame
 * for bent armored limbs, draped sashes, sweeping ram-horns, greatsword crossguards, and wing spars.
 */
function buildCurvedTubeGeo(
  points: readonly (readonly [number, number, number])[],
  radii: readonly number[],
  sides: number,
  base: RGB,
  rim: RGB,
  opts: {
    capEnds?: boolean;
    aoStrength?: number;
    metallicSpec?: number;
    rimStrength?: number;
    decodeSrgb?: boolean;
    ellipticalRatio?: number;
  } = {},
): THREE.BufferGeometry {
  const nPts = points.length;
  const capEnds = opts.capEnds ?? true;
  const ellip = opts.ellipticalRatio ?? 1.0;
  const pos: number[] = [];
  const idx: number[] = [];

  let prevTx = 0;
  let prevTy = 1;
  let prevTz = 0;
  let nx = 1;
  let ny = 0;
  let nz = 0;

  for (let i = 0; i < nPts; i++) {
    const p = points[i];
    const pPrev = points[Math.max(0, i - 1)];
    const pNext = points[Math.min(nPts - 1, i + 1)];
    let tx = pNext[0] - pPrev[0];
    let ty = pNext[1] - pPrev[1];
    let tz = pNext[2] - pPrev[2];
    const tLen = Math.hypot(tx, ty, tz) || 1;
    tx /= tLen;
    ty /= tLen;
    tz /= tLen;

    if (i === 0) {
      const refX = Math.abs(ty) < 0.85 ? 0 : 1;
      const refY = Math.abs(ty) < 0.85 ? 1 : 0;
      const refZ = 0;
      nx = ty * refZ - tz * refY;
      ny = tz * refX - tx * refZ;
      nz = tx * refY - ty * refX;
      const nLen = Math.hypot(nx, ny, nz) || 1;
      nx /= nLen;
      ny /= nLen;
      nz /= nLen;
    } else {
      const dot = nx * tx + ny * ty + nz * tz;
      nx -= dot * tx;
      ny -= dot * ty;
      nz -= dot * tz;
      let nLen = Math.hypot(nx, ny, nz);
      if (nLen < 1e-4) {
        nx = prevTy * tz - prevTz * ty;
        ny = prevTz * tx - prevTx * tz;
        nz = prevTx * ty - prevTy * tx;
        nLen = Math.hypot(nx, ny, nz) || 1;
      }
      nx /= nLen;
      ny /= nLen;
      nz /= nLen;
    }

    const bx = ty * nz - tz * ny;
    const by = tz * nx - tx * nz;
    const bz = tx * ny - ty * nx;
    const rad = radii[Math.min(i, radii.length - 1)];

    for (let s = 0; s < sides; s++) {
      const a = (s / sides) * TAU;
      const ca = Math.cos(a) * rad;
      const sa = Math.sin(a) * rad * ellip;
      pos.push(p[0] + nx * ca + bx * sa, p[1] + ny * ca + by * sa, p[2] + nz * ca + bz * sa);
    }

    prevTx = tx;
    prevTy = ty;
    prevTz = tz;
  }

  for (let i = 0; i < nPts - 1; i++) {
    const rowA = i * sides;
    const rowB = (i + 1) * sides;
    for (let s = 0; s < sides; s++) {
      const sn = (s + 1) % sides;
      idx.push(rowA + s, rowB + s, rowA + sn);
      idx.push(rowA + sn, rowB + s, rowB + sn);
    }
  }

  if (capEnds && nPts >= 2) {
    const startC = pos.length / 3;
    pos.push(points[0][0], points[0][1], points[0][2]);
    for (let s = 0; s < sides; s++) {
      const sn = (s + 1) % sides;
      idx.push(startC, s, sn);
    }
    const endC = pos.length / 3;
    const lastRow = (nPts - 1) * sides;
    pos.push(points[nPts - 1][0], points[nPts - 1][1], points[nPts - 1][2]);
    for (let s = 0; s < sides; s++) {
      const sn = (s + 1) % sides;
      idx.push(endC, lastRow + sn, lastRow + s);
    }
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  indexed.setIndex(idx);
  const geo = ensureNonIndexedValid(indexed);
  return bakeGuardianGeo(geo, base, rim, {
    aoStrength: opts.aoStrength ?? 0.24,
    metallicSpec: opts.metallicSpec ?? 0.3,
    rimStrength: opts.rimStrength ?? 0.42,
    decodeSrgb: opts.decodeSrgb,
  });
}

interface SweptBladeSample {
  x: number;
  y: number;
  z?: number;
  halfW: number;
  halfD: number;
  ridge?: number;
}

/**
 * Sweeps a sharp beveled 8-sided airfoil / sculptural blade cross-section along an XY/3D spine
 * for Seraph stone feather-vanes, Knight helm crest plumes, greatsword quillons, and Owl plumage.
 */
function buildSweptBladeGeo(
  samples: readonly SweptBladeSample[],
  base: RGB,
  rim: RGB,
  opts: {
    capEnds?: boolean;
    aoStrength?: number;
    metallicSpec?: number;
    rimStrength?: number;
    decodeSrgb?: boolean;
  } = {},
): THREE.BufferGeometry {
  const n = samples.length;
  const capEnds = opts.capEnds ?? true;
  const sides = 8;
  const pos: number[] = [];
  const idx: number[] = [];

  for (let i = 0; i < n; i++) {
    const cur = samples[i];
    const prev = samples[Math.max(0, i - 1)];
    const next = samples[Math.min(n - 1, i + 1)];
    let tx = next.x - prev.x;
    let ty = next.y - prev.y;
    const len = Math.hypot(tx, ty) || 1;
    tx /= len;
    ty /= len;
    const nx = ty;
    const ny = -tx;

    const hw = Math.max(0.004, cur.halfW);
    const hd = Math.max(0.004, cur.halfD);
    const cz = cur.z ?? 0;
    const ridge = cur.ridge ?? hd * 0.28;
    const wBevel = hw * 0.62;
    const dBevel = hd * 0.56;

    const profile: readonly [number, number][] = [
      [0, hd + ridge],
      [wBevel, dBevel],
      [hw, 0],
      [wBevel, -dBevel],
      [0, -(hd + ridge)],
      [-wBevel, -dBevel],
      [-hw, 0],
      [-wBevel, dBevel],
    ];

    for (let s = 0; s < sides; s++) {
      const pn = profile[s][0];
      const pz = profile[s][1];
      pos.push(cur.x + nx * pn, cur.y + ny * pn, cz + pz);
    }
  }

  for (let i = 0; i < n - 1; i++) {
    const rowA = i * sides;
    const rowB = (i + 1) * sides;
    for (let s = 0; s < sides; s++) {
      const sn = (s + 1) % sides;
      idx.push(rowA + s, rowB + s, rowA + sn);
      idx.push(rowA + sn, rowB + s, rowB + sn);
    }
  }

  if (capEnds && n >= 2) {
    const startC = pos.length / 3;
    pos.push(samples[0].x, samples[0].y, samples[0].z ?? 0);
    for (let s = 0; s < sides; s++) {
      const sn = (s + 1) % sides;
      idx.push(startC, s, sn);
    }
    const endC = pos.length / 3;
    const lastRow = (n - 1) * sides;
    pos.push(samples[n - 1].x, samples[n - 1].y, samples[n - 1].z ?? 0);
    for (let s = 0; s < sides; s++) {
      const sn = (s + 1) % sides;
      idx.push(endC, lastRow + sn, lastRow + s);
    }
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  indexed.setIndex(idx);
  const geo = ensureNonIndexedValid(indexed);
  return bakeGuardianGeo(geo, base, rim, {
    aoStrength: opts.aoStrength ?? 0.25,
    metallicSpec: opts.metallicSpec ?? 0.24,
    rimStrength: opts.rimStrength ?? 0.42,
    decodeSrgb: opts.decodeSrgb,
  });
}

/**
 * Builds a thick solid 3D double-sided draped stone mantle/cloak with fluted stone drapery
 * folds, curved torso wrap, and stitched solid perimeter edges (never paper-thin).
 */
function buildDrapedStoneCloakGeo(
  topY: number,
  botY: number,
  topHalfW: number,
  botHalfW: number,
  topZ: number,
  botZ: number,
  thickness: number,
  pleatAmp: number,
  base: RGB,
  rim: RGB,
  opts: {
    xBiasTop?: number;
    xBiasBot?: number;
    wrapCurve?: number;
    pleatCount?: number;
  } = {},
): THREE.BufferGeometry {
  const segX = 12;
  const segY = 9;
  const xBiasTop = opts.xBiasTop ?? 0;
  const xBiasBot = opts.xBiasBot ?? 0;
  const wrapCurve = opts.wrapCurve ?? 0.24;
  const pleatCount = opts.pleatCount ?? 4.5;

  const pos: number[] = [];
  const idx: number[] = [];
  const gridCount = (segX + 1) * (segY + 1);

  for (let layer = 0; layer < 2; layer++) {
    const tOff = layer === 0 ? -thickness * 0.5 : thickness * 0.5;
    for (let iy = 0; iy <= segY; iy++) {
      const v = iy / segY;
      const hw = lerp(topHalfW, botHalfW, Math.pow(v, 0.85));
      const xBias = lerp(xBiasTop, xBiasBot, v);
      const y = lerp(topY, botY, v);
      // Graceful S-curve drape cascading backward & pooling gently onto plinth top
      const zCurve = lerp(topZ, botZ, Math.pow(v, 1.15)) - Math.sin(v * Math.PI) * 0.08;
      const pDepth = pleatAmp * (0.28 + 0.72 * v);

      for (let ix = 0; ix <= segX; ix++) {
        const u = ix / segX;
        const sx = (u - 0.5) * 2; // -1..1
        const x = xBias + sx * hw;
        const wrapZ = sx * sx * wrapCurve * (1.0 - v * 0.35);
        const pleat = Math.cos(u * Math.PI * 2 * pleatCount) * pDepth;
        const z = zCurve + wrapZ + pleat + tOff;
        pos.push(x, y, z);
      }
    }
  }

  for (let iy = 0; iy < segY; iy++) {
    for (let ix = 0; ix < segX; ix++) {
      const a = iy * (segX + 1) + ix;
      const b = a + 1;
      const c = a + segX + 1;
      const d = c + 1;
      // Outer back surface (-Z facing)
      idx.push(a, b, c, b, d, c);
      // Inner forward surface (+Z facing)
      const ia = a + gridCount;
      const ib = b + gridCount;
      const ic = c + gridCount;
      const id = d + gridCount;
      idx.push(ia, ic, ib, ib, ic, id);
    }
  }

  // Stitch all 4 perimeter edges for solid carved stone weight
  for (let ix = 0; ix < segX; ix++) {
    const a = ix,
      b = ix + 1,
      ia = a + gridCount,
      ib = b + gridCount;
    idx.push(a, ia, b, b, ia, ib);
    const ba = segY * (segX + 1) + ix,
      bb = ba + 1,
      iba = ba + gridCount,
      ibb = bb + gridCount;
    idx.push(ba, bb, iba, bb, ibb, iba);
  }
  for (let iy = 0; iy < segY; iy++) {
    const a = iy * (segX + 1),
      c = a + segX + 1,
      ia = a + gridCount,
      ic = c + gridCount;
    idx.push(a, c, ia, c, ic, ia);
    const ra = iy * (segX + 1) + segX,
      rc = ra + segX + 1,
      ira = ra + gridCount,
      irc = rc + gridCount;
    idx.push(ra, ira, rc, rc, ira, irc);
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  indexed.setIndex(idx);
  const geo = ensureNonIndexedValid(indexed);
  return bakeGuardianGeo(geo, base, rim, {
    aoStrength: 0.28,
    metallicSpec: 0.16,
    rimStrength: 0.42,
  });
}

/** Sculpted faceted torus ring in XZ plane for plinth bands, column moldings, and halos. */
function buildFacetedRingGeo(
  majorR: number,
  minorR: number,
  radialSegs: number,
  tubularSegs: number,
  base: RGB,
  rim: RGB,
  opts: { decodeSrgb?: boolean; yScale?: number; angleOffset?: number; metallicSpec?: number } = {},
): THREE.BufferGeometry {
  const decodeSrgb = opts.decodeSrgb ?? true;
  const yScale = opts.yScale ?? 1.1;
  const angleOffset = opts.angleOffset ?? 0;
  const pos: number[] = [];
  const idx: number[] = [];

  for (let i = 0; i < tubularSegs; i++) {
    const phi = (i / tubularSegs) * TAU + angleOffset;
    const cPhi = Math.cos(phi);
    const sPhi = Math.sin(phi);
    for (let j = 0; j < radialSegs; j++) {
      const theta = (j / radialSegs) * TAU;
      const cT = Math.cos(theta);
      const sT = Math.sin(theta);
      const r = majorR + minorR * cT;
      pos.push(r * cPhi, minorR * sT * yScale, r * sPhi);
    }
  }

  for (let i = 0; i < tubularSegs; i++) {
    const iNext = (i + 1) % tubularSegs;
    const rowA = i * radialSegs;
    const rowB = iNext * radialSegs;
    for (let j = 0; j < radialSegs; j++) {
      const jNext = (j + 1) % radialSegs;
      idx.push(rowA + j, rowB + j, rowA + jNext);
      idx.push(rowA + jNext, rowB + j, rowB + jNext);
    }
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  indexed.setIndex(idx);
  const geo = ensureNonIndexedValid(indexed);
  return bakeGuardianGeo(geo, base, rim, {
    aoStrength: 0.2,
    metallicSpec: opts.metallicSpec ?? 0.44,
    rimStrength: 0.44,
    decodeSrgb,
  });
}

/**
 * Builds a sculpted beveled cleft crescent-moon halo ring in the XY plane with sweeping
 * tapered crescent tips and crisp diamond-faceted bevels for the Eclipse Owl Totem.
 */
function buildCrescentArcGeo(
  majorR: number,
  maxRadialHalfW: number,
  maxDepthHalfD: number,
  startAngle: number,
  endAngle: number,
  arcSegs: number,
  base: RGB,
  rim: RGB,
  opts: { decodeSrgb?: boolean; metallicSpec?: number; outerOffset?: number } = {},
): THREE.BufferGeometry {
  const sides = 6;
  const pos: number[] = [];
  const idx: number[] = [];
  const outerOffset = opts.outerOffset ?? 0;

  for (let i = 0; i <= arcSegs; i++) {
    const u = i / arcSegs;
    const ang = lerp(startAngle, endAngle, u);
    // Crescent swells widest at the belly (u = 0.5) and tapers sharply to sculpted horn tips!
    const swell = Math.pow(Math.sin(u * Math.PI), 0.58);
    const rw = Math.max(0.006, maxRadialHalfW * (0.14 + 0.86 * swell));
    const dz = Math.max(0.005, maxDepthHalfD * (0.22 + 0.78 * swell));
    const rad = majorR + outerOffset * swell;

    const ca = Math.cos(ang);
    const sa = Math.sin(ang);

    const profile: readonly [number, number][] = [
      [rw, 0],
      [rw * 0.42, dz],
      [-rw * 0.42, dz],
      [-rw, 0],
      [-rw * 0.42, -dz],
      [rw * 0.42, -dz],
    ];

    for (let s = 0; s < sides; s++) {
      const rOff = profile[s][0];
      const zOff = profile[s][1];
      const rr = rad + rOff;
      pos.push(ca * rr, sa * rr, zOff);
    }
  }

  for (let i = 0; i < arcSegs; i++) {
    const rowA = i * sides;
    const rowB = (i + 1) * sides;
    for (let s = 0; s < sides; s++) {
      const sn = (s + 1) % sides;
      idx.push(rowA + s, rowB + s, rowA + sn);
      idx.push(rowA + sn, rowB + s, rowB + sn);
    }
  }

  // Cap both tapered crescent horn tips
  const startC = pos.length / 3;
  pos.push(Math.cos(startAngle) * majorR, Math.sin(startAngle) * majorR, 0);
  for (let s = 0; s < sides; s++) {
    const sn = (s + 1) % sides;
    idx.push(startC, s, sn);
  }
  const endC = pos.length / 3;
  const lastRow = arcSegs * sides;
  pos.push(Math.cos(endAngle) * majorR, Math.sin(endAngle) * majorR, 0);
  for (let s = 0; s < sides; s++) {
    const sn = (s + 1) % sides;
    idx.push(endC, lastRow + sn, lastRow + s);
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  indexed.setIndex(idx);
  const geo = ensureNonIndexedValid(indexed);
  return bakeGuardianGeo(geo, base, rim, {
    aoStrength: 0.18,
    metallicSpec: opts.metallicSpec ?? 0.52,
    rimStrength: 0.46,
    decodeSrgb: opts.decodeSrgb,
  });
}

/** Faceted bipyramid crystal/gem/star-stud (>= 18 vertices) for glowing cores, motes & eyes. */
function buildFacetedCrystalGeo(
  rx: number,
  ryTop: number,
  ryBot: number,
  rz: number,
  sides: number,
  base: RGB,
  rim: RGB,
  opts: { decodeSrgb?: boolean; metallicSpec?: number; rimStrength?: number } = {},
): THREE.BufferGeometry {
  const pos: number[] = [];
  const idx: number[] = [];
  pos.push(0, ryTop, 0);
  pos.push(0, -ryBot, 0);
  for (let s = 0; s < sides; s++) {
    const a = (s / sides) * TAU;
    pos.push(Math.sin(a) * rx, 0, Math.cos(a) * rz);
  }
  for (let s = 0; s < sides; s++) {
    const sn = (s + 1) % sides;
    idx.push(0, 2 + s, 2 + sn);
    idx.push(1, 2 + sn, 2 + s);
  }
  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  indexed.setIndex(idx);
  const geo = ensureNonIndexedValid(indexed);
  return bakeGuardianGeo(geo, base, rim, {
    aoStrength: 0.12,
    metallicSpec: opts.metallicSpec ?? 0.34,
    rimStrength: opts.rimStrength ?? 0.44,
    decodeSrgb: opts.decodeSrgb,
  });
}

/** Faceted multi-ring starlight orb (>= 288 vertices) for the Seraph Watcher's levitating orb. */
function buildFacetedOrbGeo(
  radius: number,
  latSegs: number,
  lonSegs: number,
  base: RGB,
  rim: RGB,
  decodeSrgb = false,
): THREE.BufferGeometry {
  const rings: LoftRing[] = [];
  for (let i = 0; i <= latSegs; i++) {
    const v = i / latSegs;
    const theta = (v - 0.5) * Math.PI;
    const r = Math.max(0.008, Math.cos(theta) * radius);
    const y = Math.sin(theta) * radius;
    rings.push({ y, rx: r, rz: r });
  }
  return buildSculptedLoft(rings, lonSegs, base, rim, {
    capTop: true,
    capBottom: true,
    aoStrength: 0.1,
    metallicSpec: 0.42,
    decodeSrgb,
  });
}

/**
 * Builds a subdivided polar disk (XZ when `vertical === false`, XY when `vertical === true`)
 * with pure `position`, `normal`, and `uv` (`uv.x = radial 0..1`, `uv.y = angular 0..1`)
 * for WebGL2-safe custom GLSL guardian seals, orb starlight, magma fissures, and moon halos.
 */
function buildPolarDiskGeo(
  innerR: number,
  outerR: number,
  radialSegs: number,
  angularSegs: number,
  vertical = false,
): THREE.BufferGeometry {
  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];

  for (let ir = 0; ir <= radialSegs; ir++) {
    const rFrac = ir / radialSegs;
    const rad = lerp(innerR, outerR, rFrac);
    for (let ia = 0; ia <= angularSegs; ia++) {
      const aFrac = ia / angularSegs;
      const a = aFrac * TAU;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      if (vertical) {
        pos.push(ca * rad, sa * rad, 0);
      } else {
        pos.push(ca * rad, 0, sa * rad);
      }
      uv.push(rFrac, aFrac);
    }
  }

  const stride = angularSegs + 1;
  for (let ir = 0; ir < radialSegs; ir++) {
    for (let ia = 0; ia < angularSegs; ia++) {
      const a = ir * stride + ia;
      const b = a + 1;
      const c = a + stride;
      const d = c + 1;
      if (vertical) {
        idx.push(a, c, b);
        idx.push(b, c, d);
      } else {
        idx.push(a, b, c);
        idx.push(b, d, c);
      }
    }
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  indexed.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  indexed.setIndex(idx);
  return ensureNonIndexedValid(indexed);
}

// ============================================================================
// 3. Custom GLSL Shaders (NormalBlending, WebGL2-Safe, Strictly <= 1.80 HDR)
// ============================================================================

const GUARDIAN_DISK_VERT = /* glsl */ `
uniform float uTime;
uniform float uPhase;
uniform float uResonance;
uniform float uWaveAmp;
varying vec2 vUv;
varying vec3 vLocalPos;
void main() {
  vUv = uv;
  vLocalPos = position;
  float r = clamp(uv.x, 0.0, 1.0);
  float ang = uv.y * 6.2831853;
  float edgeDamp = 1.0 - smoothstep(0.76, 1.0, r);
  float spd = 1.4 + 1.6 * clamp(uResonance, 0.0, 1.0);
  float wave = sin(r * 11.0 - uTime * spd + uPhase + sin(ang * 3.0) * 0.4) * uWaveAmp * edgeDamp;
  vec3 pos = vec3(position.x, position.y + wave, position.z);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
}
`;

// 1. Sentinel Knight: Subtle golden plinth ward ring & drifting solar dust sheen
const KNIGHT_WARD_FRAG = /* glsl */ `
uniform float uTime;
uniform float uPhase;
uniform float uResonance;
uniform vec3 uBronzeGold;
uniform vec3 uEmberGold;
varying vec2 vUv;
varying vec3 vLocalPos;

void main() {
  float r = clamp(vUv.x, 0.0, 1.0);
  float ang = vUv.y * 6.2831853;
  float res = clamp(uResonance, 0.0, 1.0);
  float t = uTime * (0.40 + 0.80 * res) + uPhase;

  float outerSeal = smoothstep(0.08, 0.015, abs(r - 0.82));
  float innerSeal = smoothstep(0.09, 0.018, abs(r - 0.44));
  float bastionTicks = pow(0.5 + 0.5 * cos(ang * 8.0 + t * 0.45), 8.0) * smoothstep(0.42, 0.84, r);
  float sweep = smoothstep(-0.2, 0.85, sin(ang * 4.0 - t * 1.15 + r * 3.0));

  float edgeFade = smoothstep(0.02, 0.16, r) * (1.0 - smoothstep(0.86, 1.0, r));
  float pulse = 0.78 + 0.22 * sin(t * 2.2 - r * 4.0);
  float intensity = mix(0.38, 1.0, res) * pulse;

  vec3 col = mix(uBronzeGold, uEmberGold, clamp(outerSeal + bastionTicks * 0.6, 0.0, 1.0)) * intensity;
  col = min(col, vec3(1.8));

  float mask = clamp(outerSeal * 0.92 + innerSeal * 0.68 + bastionTicks * 0.55 * sweep, 0.0, 1.0);
  float alpha = mask * edgeFade * mix(0.24, 0.72, res);
  if (alpha < 0.01) discard;
  gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.78));
}
`;

// 2. Seraph Watcher: Azure-cyan starlight shimmer cradling the levitating orb
const SERAPH_ORB_AURA_FRAG = /* glsl */ `
uniform float uTime;
uniform float uPhase;
uniform float uResonance;
uniform vec3 uAzureCore;
uniform vec3 uStarCyan;
varying vec2 vUv;
varying vec3 vLocalPos;

void main() {
  float r = clamp(vUv.x, 0.0, 1.0);
  float ang = vUv.y * 6.2831853;
  float res = clamp(uResonance, 0.0, 1.0);
  float t = uTime * (0.55 + 1.05 * res) + uPhase;

  float coreGlow = pow(max(0.0, 1.0 - r), 2.3) * 0.85;
  float starRays = pow(0.5 + 0.5 * cos(ang * 6.0 - t * 0.95), 6.0) * smoothstep(0.12, 0.42, r) * (1.0 - smoothstep(0.65, 0.98, r));
  float haloRing = smoothstep(0.055, 0.010, abs(r - 0.66)) * (0.68 + 0.32 * sin(ang * 4.0 + t * 1.6));

  float intensity = mix(0.46, 1.0, res);
  vec3 col = uAzureCore * (coreGlow + haloRing * 0.85) * intensity;
  col += uStarCyan * (starRays * 0.78 + haloRing * 0.42) * intensity;
  col = min(col, vec3(1.8));

  float outerFade = 1.0 - smoothstep(0.80, 1.0, r);
  float alpha = clamp(coreGlow * 0.50 + haloRing * 0.68 + starRays * 0.52, 0.0, 1.0) * outerFade * mix(0.32, 0.82, res);
  if (alpha < 0.01) discard;
  gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.84));
}
`;

// 3. Basalt Colossus Idol: Pulsing volcanic magma-fissure ground ring around caldera plinth
const COLOSSUS_RUNE_FRAG = /* glsl */ `
uniform float uTime;
uniform float uPhase;
uniform float uResonance;
uniform vec3 uMagmaDeep;
uniform vec3 uMoltenAmber;
varying vec2 vUv;
varying vec3 vLocalPos;

void main() {
  float r = clamp(vUv.x, 0.0, 1.0);
  float ang = vUv.y * 6.2831853;
  float res = clamp(uResonance, 0.0, 1.0);
  float t = uTime * (0.48 + 0.92 * res) + uPhase;

  float fissureA = smoothstep(0.09, 0.015, abs(r - (0.48 + 0.06 * sin(ang * 6.0 + uPhase))));
  float fissureB = smoothstep(0.07, 0.012, abs(r - (0.78 + 0.04 * cos(ang * 8.0 - t * 0.6))));
  float cracks = pow(0.5 + 0.5 * cos(ang * 8.0 + sin(r * 9.0) * 0.6), 9.0) * smoothstep(0.18, 0.85, r);

  float heatPulse = 0.72 + 0.28 * sin(t * 2.5 - r * 5.2 + sin(ang * 3.0));
  float edgeFade = smoothstep(0.02, 0.16, r) * (1.0 - smoothstep(0.84, 1.0, r));
  float intensity = mix(0.44, 1.0, res) * heatPulse;

  vec3 col = mix(uMagmaDeep, uMoltenAmber, clamp(fissureA * 0.8 + cracks * 0.65, 0.0, 1.0)) * intensity;
  col = min(col, vec3(1.8));

  float mask = clamp(fissureA * 0.92 + fissureB * 0.72 + cracks * 0.64, 0.0, 1.0);
  float alpha = mask * edgeFade * mix(0.30, 0.80, res);
  if (alpha < 0.01) discard;
  gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.82));
}
`;

// 4. Eclipse Owl Totem: Lavender-silver crescent moon corona behind owl crown
const ECLIPSE_HALO_FRAG = /* glsl */ `
uniform float uTime;
uniform float uPhase;
uniform float uResonance;
uniform vec3 uMoonSilver;
uniform vec3 uVioletGlow;
varying vec2 vUv;
varying vec3 vLocalPos;

void main() {
  float r = clamp(vUv.x, 0.0, 1.0);
  float ang = vUv.y * 6.2831853;
  float res = clamp(uResonance, 0.0, 1.0);
  float t = uTime * (0.42 + 0.85 * res) + uPhase;

  // Crescent angular bias matching the 226-deg crescent belly (+Y) and open lunar mouth (-Y)
  float crescentArc = smoothstep(-0.32, 0.58, sin(ang));
  float ring = smoothstep(0.095, 0.016, abs(r - 0.60));
  float innerMist = smoothstep(0.19, 0.02, abs(r - 0.54)) * 0.45;
  float shimmer = 0.72 + 0.28 * sin(ang * 8.0 - t * 1.45);
  float starRays = pow(0.5 + 0.5 * cos(ang * 4.0 + t * 0.55), 8.0) * smoothstep(0.30, 0.85, r);

  float intensity = mix(0.42, 1.0, res) * shimmer;
  vec3 col = mix(uVioletGlow, uMoonSilver, clamp(ring * 0.75 + crescentArc * 0.35, 0.0, 1.0)) * intensity;
  col += uMoonSilver * starRays * 0.42 * intensity;
  col = min(col, vec3(1.8));

  float edgeFade = smoothstep(0.06, 0.28, r) * (1.0 - smoothstep(0.84, 1.0, r));
  float mask = clamp((ring * 0.90 + innerMist) * (0.18 + 0.82 * crescentArc) + starRays * 0.36, 0.0, 1.0);
  float alpha = mask * edgeFade * mix(0.28, 0.78, res);
  if (alpha < 0.01) discard;
  gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.82));
}
`;

// ============================================================================
// 4. Shared Sculpted Geometry Builders for All 4 Ancient Guardian Statues
// ============================================================================

interface SharedStatueGeos {
  // Kind 0: Sentinel Knight Statue
  knightStatic: THREE.BufferGeometry;
  knightVisorAndEmbers: THREE.BufferGeometry;
  knightPlinthRunes: THREE.BufferGeometry;
  knightDustMote: THREE.BufferGeometry;
  knightWardAura: THREE.BufferGeometry;

  // Kind 1: Seraph Watcher Statue
  seraphStatic: THREE.BufferGeometry;
  seraphOrb: THREE.BufferGeometry;
  seraphMicroHalo: THREE.BufferGeometry;
  seraphOrbAura: THREE.BufferGeometry;
  seraphEyeGlints: THREE.BufferGeometry;

  // Kind 2: Basalt Colossus Idol
  colossusStatic: THREE.BufferGeometry;
  colossusVeinsAndEyes: THREE.BufferGeometry;
  colossusShoulderL: THREE.BufferGeometry;
  colossusShoulderLRunes: THREE.BufferGeometry;
  colossusShoulderR: THREE.BufferGeometry;
  colossusShoulderRRunes: THREE.BufferGeometry;
  colossusRuneAura: THREE.BufferGeometry;

  // Kind 3: Eclipse Owl Totem
  owlStatic: THREE.BufferGeometry;
  owlEyes: THREE.BufferGeometry;
  owlColumnGlyphs: THREE.BufferGeometry;
  owlMoonHalo: THREE.BufferGeometry;
  owlMoonHaloInlay: THREE.BufferGeometry;
  owlHaloAura: THREE.BufferGeometry;
}

// ----------------------------------------------------------------------------
// 4A. Sentinel Knight Statue (`sentinel_knight`, height ~3.95m, minY = 0.000)
// ----------------------------------------------------------------------------

const KNIGHT_STONE_BASE: RGB = [0.6, 0.48, 0.34];
const KNIGHT_STONE_RIM: RGB = [0.76, 0.63, 0.45];
const KNIGHT_STONE_DARK_BASE: RGB = [0.42, 0.33, 0.23];
const KNIGHT_STONE_DARK_RIM: RGB = [0.62, 0.5, 0.36];
const KNIGHT_BRONZE_BASE: RGB = [0.76, 0.55, 0.2];
const KNIGHT_BRONZE_RIM: RGB = [0.92, 0.76, 0.36];
const KNIGHT_IRON_BASE: RGB = [0.22, 0.2, 0.19];
const KNIGHT_IRON_RIM: RGB = [0.46, 0.42, 0.36];

function buildSentinelKnightGeos(): {
  knightStatic: THREE.BufferGeometry;
  knightVisorAndEmbers: THREE.BufferGeometry;
  knightPlinthRunes: THREE.BufferGeometry;
  knightDustMote: THREE.BufferGeometry;
  knightWardAura: THREE.BufferGeometry;
} {
  const staticParts: THREE.BufferGeometry[] = [];
  const emberParts: THREE.BufferGeometry[] = [];
  const runeParts: THREE.BufferGeometry[] = [];

  // 1. Two-step octagonal chamfered sandstone plinth (`y = 0.00..0.72m`, minY = 0.000)
  staticParts.push(
    buildFlutedLoftGeo(
      [
        { y: 0.0, rx: 1.5, rz: 1.5, twist: Math.PI / 8 },
        { y: 0.28, rx: 1.44, rz: 1.44, twist: Math.PI / 8 },
        { y: 0.34, rx: 1.32, rz: 1.32, twist: Math.PI / 8 },
      ],
      8,
      0,
      KNIGHT_STONE_BASE,
      KNIGHT_STONE_RIM,
      { aoStrength: 0.3, metallicSpec: 0.16 },
    ),
  );
  // Proud antique-bronze lower plinth trim ring
  const pCollar1 = buildFacetedRingGeo(1.46, 0.036, 6, 8, KNIGHT_BRONZE_BASE, KNIGHT_BRONZE_RIM, {
    yScale: 1.2,
    angleOffset: Math.PI / 8,
    metallicSpec: 0.46,
  });
  transformGeo(pCollar1, 0, 0.28, 0);
  staticParts.push(
    reBakeAfterTransform(pCollar1, KNIGHT_BRONZE_BASE, KNIGHT_BRONZE_RIM, { metallicSpec: 0.46 }),
  );

  // Step 2 octagonal plinth tier (`y = 0.32..0.72m`)
  staticParts.push(
    buildFlutedLoftGeo(
      [
        { y: 0.32, rx: 1.18, rz: 1.18, twist: Math.PI / 8 },
        { y: 0.64, rx: 1.1, rz: 1.1, twist: Math.PI / 8 },
        { y: 0.72, rx: 1.0, rz: 1.0, twist: Math.PI / 8 },
      ],
      8,
      0,
      KNIGHT_STONE_BASE,
      KNIGHT_STONE_RIM,
      { aoStrength: 0.28, metallicSpec: 0.18 },
    ),
  );
  const pCollar2 = buildFacetedRingGeo(1.12, 0.038, 6, 8, KNIGHT_BRONZE_BASE, KNIGHT_BRONZE_RIM, {
    yScale: 1.2,
    angleOffset: Math.PI / 8,
    metallicSpec: 0.48,
  });
  transformGeo(pCollar2, 0, 0.66, 0);
  staticParts.push(
    reBakeAfterTransform(pCollar2, KNIGHT_BRONZE_BASE, KNIGHT_BRONZE_RIM, { metallicSpec: 0.48 }),
  );

  // 8 antique-bronze plinth corner bastion bosses + golden plinth seal rune ticks
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU + Math.PI / 8;
    const boss = buildFacetedCrystalGeo(0.065, 0.06, 0.05, 0.065, 6, KNIGHT_BRONZE_BASE, KNIGHT_BRONZE_RIM, {
      metallicSpec: 0.48,
    });
    transformGeo(boss, Math.sin(a) * 1.14, 0.5, Math.cos(a) * 1.14, 0, a, 0);
    staticParts.push(
      reBakeAfterTransform(boss, KNIGHT_BRONZE_BASE, KNIGHT_BRONZE_RIM, { metallicSpec: 0.48 }),
    );

    const runeBar = buildChamferedSlabGeo(0.042, 0.024, 0.22, 0.008, [1, 0.92, 0.72], [1, 1, 0.9], {
      decodeSrgb: false,
      aoStrength: 0.06,
      metallicSpec: 0.22,
    });
    transformGeo(runeBar, Math.sin(a) * 0.76, 0.718, Math.cos(a) * 0.76, 0, a, 0);
    runeParts.push(runeBar);
  }

  // 2. Grounded Staggered Armored Legs: Sabatons, Flared Greaves, Bronze Knee Cops, Cuisses
  const legSpecs: readonly {
    side: number;
    footX: number;
    footZ: number;
    yaw: number;
    hipX: number;
    hipZ: number;
  }[] = [
    { side: -1, footX: -0.25, footZ: 0.09, yaw: 0.17, hipX: -0.2, hipZ: -0.02 },
    { side: 1, footX: 0.27, footZ: -0.08, yaw: -0.19, hipX: 0.2, hipZ: -0.04 },
  ];

  for (let l = 0; l < legSpecs.length; l++) {
    const lg = legSpecs[l];
    // Flared armored sabaton firmly planted at y = 0.72m
    const sabaton = buildSculptedLoft(
      [
        { y: 0.0, rx: 0.135, rz: 0.24, zOff: 0.05, frontCrest: 0.04 },
        { y: 0.06, rx: 0.13, rz: 0.22, zOff: 0.04, frontCrest: 0.05 },
        { y: 0.14, rx: 0.11, rz: 0.15, zOff: 0.01, frontCrest: 0.03 },
        { y: 0.2, rx: 0.105, rz: 0.12 },
      ],
      8,
      KNIGHT_STONE_DARK_BASE,
      KNIGHT_STONE_DARK_RIM,
      { aoStrength: 0.28, metallicSpec: 0.22 },
    );
    transformGeo(sabaton, lg.footX, 0.72, lg.footZ, 0, lg.yaw, 0);
    staticParts.push(
      reBakeAfterTransform(sabaton, KNIGHT_STONE_DARK_BASE, KNIGHT_STONE_DARK_RIM, {
        metallicSpec: 0.22,
      }),
    );

    // Sculpted armored shin greave (`y = 0.88..1.38m`)
    const greave = buildSculptedLoft(
      [
        { y: 0.0, rx: 0.11, rz: 0.125, frontCrest: 0.035 },
        { y: 0.14, rx: 0.125, rz: 0.145, frontCrest: 0.055 },
        { y: 0.32, rx: 0.148, rz: 0.165, zOff: 0.01, frontCrest: 0.065 },
        { y: 0.48, rx: 0.142, rz: 0.155, frontCrest: 0.05 },
      ],
      8,
      KNIGHT_STONE_BASE,
      KNIGHT_STONE_RIM,
      { aoStrength: 0.25, metallicSpec: 0.2 },
    );
    transformGeo(greave, lg.footX * 0.94, 0.88, lg.footZ * 0.85, 0.06, lg.yaw * 0.75, 0);
    staticParts.push(
      reBakeAfterTransform(greave, KNIGHT_STONE_BASE, KNIGHT_STONE_RIM, { metallicSpec: 0.2 }),
    );

    // Domed antique-bronze knee cop (poleyn)
    const kneeCop = buildCurvedPlateGeo(
      0.24,
      0.22,
      0.1,
      0.036,
      KNIGHT_BRONZE_BASE,
      KNIGHT_BRONZE_RIM,
      { taperBot: 0.68, flareOut: 0.08, notchBot: 0.05 },
    );
    transformGeo(
      kneeCop,
      lg.footX * 0.9,
      1.48,
      lg.footZ * 0.72 + 0.11,
      -0.08,
      lg.yaw * 0.65,
      0,
    );
    staticParts.push(
      reBakeAfterTransform(kneeCop, KNIGHT_BRONZE_BASE, KNIGHT_BRONZE_RIM, { metallicSpec: 0.46 }),
    );

    // Sculpted thigh cuisse angling up into hip (`y = 1.36..1.80m`)
    const thigh = buildSculptedLoft(
      [
        { y: 0.0, rx: 0.145, rz: 0.155, frontCrest: 0.04 },
        { y: 0.16, rx: 0.172, rz: 0.18, frontCrest: 0.05 },
        { y: 0.34, rx: 0.188, rz: 0.19, frontCrest: 0.04 },
        { y: 0.46, rx: 0.175, rz: 0.175 },
      ],
      8,
      KNIGHT_STONE_BASE,
      KNIGHT_STONE_RIM,
      { aoStrength: 0.26, metallicSpec: 0.2 },
    );
    transformGeo(
      thigh,
      lerp(lg.footX * 0.92, lg.hipX, 0.55),
      1.36,
      lerp(lg.footZ * 0.75, lg.hipZ, 0.55),
      -0.1,
      lg.yaw * 0.45,
      lg.side * -0.08,
    );
    staticParts.push(
      reBakeAfterTransform(thigh, KNIGHT_STONE_BASE, KNIGHT_STONE_RIM, { metallicSpec: 0.2 }),
    );
  }

  // 3. Pelvis, Bronze Sword-Belt & Layered Sculpted Tasset Skirts (`y = 1.72..2.12m`)
  staticParts.push(
    buildSculptedLoft(
      [
        { y: 1.7, rx: 0.36, rz: 0.25, zOff: -0.02, frontCrest: 0.04 },
        { y: 1.88, rx: 0.38, rz: 0.27, zOff: -0.01, frontCrest: 0.05 },
        { y: 2.04, rx: 0.32, rz: 0.24, zOff: 0.0, frontCrest: 0.04 },
      ],
      10,
      KNIGHT_STONE_DARK_BASE,
      KNIGHT_STONE_DARK_RIM,
      { aoStrength: 0.28, metallicSpec: 0.18 },
    ),
  );

  // Bronze waist belt collar + central buckle
  const beltRing = buildFacetedRingGeo(0.35, 0.042, 6, 12, KNIGHT_BRONZE_BASE, KNIGHT_BRONZE_RIM, {
    yScale: 1.35,
    metallicSpec: 0.48,
  });
  transformGeo(beltRing, 0, 1.98, -0.01, 0, 0, 0, 1.04, 1.0, 0.8);
  staticParts.push(
    reBakeAfterTransform(beltRing, KNIGHT_BRONZE_BASE, KNIGHT_BRONZE_RIM, { metallicSpec: 0.48 }),
  );

  // 4 overlapping curved armored tasset lames draping around hips
  const tassetDefs: readonly { x: number; z: number; ry: number; rx: number; w: number; h: number }[] = [
    { x: -0.22, z: 0.21, ry: -0.35, rx: -0.14, w: 0.3, h: 0.46 },
    { x: 0.22, z: 0.21, ry: 0.35, rx: -0.14, w: 0.3, h: 0.46 },
    { x: -0.35, z: -0.02, ry: -1.48, rx: -0.16, w: 0.32, h: 0.5 },
    { x: 0.35, z: -0.02, ry: 1.48, rx: -0.16, w: 0.32, h: 0.5 },
  ];
  for (let t = 0; t < tassetDefs.length; t++) {
    const td = tassetDefs[t];
    const plate = buildCurvedPlateGeo(
      td.w,
      td.h,
      0.08,
      0.038,
      KNIGHT_STONE_BASE,
      KNIGHT_STONE_RIM,
      { taperBot: 0.74, flareOut: 0.16, notchBot: 0.07 },
    );
    transformGeo(plate, td.x, 1.97, td.z, td.rx, td.ry, 0);
    staticParts.push(
      reBakeAfterTransform(plate, KNIGHT_STONE_BASE, KNIGHT_STONE_RIM, { metallicSpec: 0.22 }),
    );
  }

  // 4. Broad V-Tapered Sandstone & Bronze Cuirass + Heraldic Chest Plate (`y = 2.02..2.98m`)
  staticParts.push(
    buildSculptedLoft(
      [
        { y: 2.0, rx: 0.31, rz: 0.24, frontCrest: 0.04, backCrest: 0.03 },
        { y: 2.2, rx: 0.38, rz: 0.29, zOff: 0.02, frontCrest: 0.07, backCrest: 0.04 },
        { y: 2.46, rx: 0.5, rz: 0.34, zOff: 0.04, frontCrest: 0.095, backCrest: 0.055, sideFlare: 0.08 },
        { y: 2.72, rx: 0.57, rz: 0.34, zOff: 0.02, frontCrest: 0.085, backCrest: 0.06, sideFlare: 0.1 },
        { y: 2.9, rx: 0.44, rz: 0.27, frontCrest: 0.04, backCrest: 0.04 },
        { y: 2.98, rx: 0.28, rz: 0.22 },
      ],
      10,
      KNIGHT_STONE_BASE,
      KNIGHT_STONE_RIM,
      { aoStrength: 0.26, metallicSpec: 0.22 },
    ),
  );

  // Proud bronze heraldic chest-plate relief & V-chevron rib
  const chestHerald = buildCurvedPlateGeo(
    0.58,
    0.52,
    0.13,
    0.044,
    KNIGHT_BRONZE_BASE,
    KNIGHT_BRONZE_RIM,
    { taperBot: 0.46, flareOut: -0.06, notchBot: 0.1 },
  );
  transformGeo(chestHerald, 0, 2.84, 0.29, 0.08, 0, 0);
  staticParts.push(
    reBakeAfterTransform(chestHerald, KNIGHT_BRONZE_BASE, KNIGHT_BRONZE_RIM, {
      metallicSpec: 0.48,
    }),
  );

  // Flared antique-bronze gorget collar framing the knight's neck (`y = 2.88..3.06m`)
  staticParts.push(
    buildSculptedLoft(
      [
        { y: 2.88, rx: 0.36, rz: 0.3, frontCrest: 0.05 },
        { y: 2.98, rx: 0.32, rz: 0.28, frontCrest: 0.06 },
        { y: 3.06, rx: 0.27, rz: 0.24, frontCrest: 0.04 },
      ],
      10,
      KNIGHT_BRONZE_BASE,
      KNIGHT_BRONZE_RIM,
      { aoStrength: 0.22, metallicSpec: 0.48 },
    ),
  );

  // 5. Layered Sculpted Bronze Shoulder Pauldrons (2 overlapping domed tiers per side!)
  for (const side of [-1, 1] as const) {
    const upperPauldron = buildCurvedPlateGeo(
      0.46,
      0.4,
      0.16,
      0.046,
      KNIGHT_BRONZE_BASE,
      KNIGHT_BRONZE_RIM,
      { taperBot: 0.78, flareOut: 0.24, notchBot: 0.06 },
    );
    transformGeo(upperPauldron, side * 0.52, 2.98, 0.02, -0.08, side * 1.48, side * 0.28);
    staticParts.push(
      reBakeAfterTransform(upperPauldron, KNIGHT_BRONZE_BASE, KNIGHT_BRONZE_RIM, {
        metallicSpec: 0.48,
      }),
    );

    const lowerPauldron = buildCurvedPlateGeo(
      0.38,
      0.28,
      0.13,
      0.04,
      KNIGHT_STONE_DARK_BASE,
      KNIGHT_STONE_DARK_RIM,
      { taperBot: 0.8, flareOut: 0.2, notchBot: 0.04 },
    );
    transformGeo(lowerPauldron, side * 0.59, 2.74, 0.04, -0.05, side * 1.45, side * 0.16);
    staticParts.push(
      reBakeAfterTransform(lowerPauldron, KNIGHT_STONE_DARK_BASE, KNIGHT_STONE_DARK_RIM, {
        metallicSpec: 0.24,
      }),
    );
  }

  // 6. Sweeping Multi-Fold Draped Weathered Stone Mantle (`y = 0.73..2.94m`)
  staticParts.push(
    buildDrapedStoneCloakGeo(
      2.92,
      0.73,
      0.46,
      0.82,
      -0.28,
      -0.64,
      0.068,
      0.064,
      KNIGHT_STONE_DARK_BASE,
      KNIGHT_STONE_DARK_RIM,
      { xBiasTop: 0.0, xBiasBot: -0.05, wrapCurve: 0.22, pleatCount: 4.5 },
    ),
  );
  // Draped shoulder mantle collar routed cleanly around outer back-shoulder/neck perimeter (tucked under pauldrons)
  const mantleWrap = buildCurvedTubeGeo(
    [
      [-0.45, 2.8, -0.22],
      [-0.41, 2.89, -0.1],
      [-0.24, 2.93, -0.23],
      [0.0, 2.92, -0.29],
      [0.24, 2.92, -0.25],
      [0.44, 2.83, -0.22],
    ],
    [0.066, 0.078, 0.082, 0.08, 0.076, 0.065],
    8,
    KNIGHT_STONE_DARK_BASE,
    KNIGHT_STONE_DARK_RIM,
    { ellipticalRatio: 0.74, metallicSpec: 0.16 },
  );
  staticParts.push(
    reBakeAfterTransform(mantleWrap, KNIGHT_STONE_DARK_BASE, KNIGHT_STONE_DARK_RIM, {
      metallicSpec: 0.16,
    }),
  );

  // 7. Bent Articulated Armored Arms Clasped Solemnly on Greatsword Grip (below sunburst pommel)
  for (const side of [-1, 1] as const) {
    const handY = side === -1 ? 2.11 : 2.22;
    // Upper arm + bent elbow + tapered forearm vambrace sweeping cleanly to grip at z = +0.44
    const armGeo = buildCurvedTubeGeo(
      [
        [side * 0.55, 2.75, -0.02],
        [side * 0.56, 2.52, 0.09],
        [side * 0.49, 2.32, 0.21],
        [side * 0.31, handY + 0.07, 0.35],
        [side * 0.1, handY, 0.44],
      ],
      [0.135, 0.124, 0.114, 0.106, 0.086],
      8,
      KNIGHT_STONE_BASE,
      KNIGHT_STONE_RIM,
      { metallicSpec: 0.22 },
    );
    staticParts.push(
      reBakeAfterTransform(armGeo, KNIGHT_STONE_BASE, KNIGHT_STONE_RIM, { metallicSpec: 0.22 }),
    );

    // Snug curved antique-bronze elbow couter cap seated directly into the elbow bend
    const couter = buildCurvedPlateGeo(
      0.16,
      0.17,
      0.065,
      0.03,
      KNIGHT_BRONZE_BASE,
      KNIGHT_BRONZE_RIM,
      { taperBot: 0.72, flareOut: 0.06, notchBot: 0.03 },
    );
    transformGeo(couter, side * 0.49, 2.4, 0.19, -0.18, side * 1.18, side * 0.12);
    staticParts.push(
      reBakeAfterTransform(couter, KNIGHT_BRONZE_BASE, KNIGHT_BRONZE_RIM, { metallicSpec: 0.46 }),
    );

    // Sculpted bronze-plated gauntlet clasping the greatsword grip cleanly below the pommel
    const gauntlet = buildSculptedLoft(
      [
        { y: -0.052, rx: 0.088, rz: 0.095, frontCrest: 0.018 },
        { y: 0.0, rx: 0.098, rz: 0.104, frontCrest: 0.024 },
        { y: 0.052, rx: 0.084, rz: 0.092, frontCrest: 0.016 },
      ],
      8,
      KNIGHT_BRONZE_BASE,
      KNIGHT_BRONZE_RIM,
      { metallicSpec: 0.48 },
    );
    transformGeo(gauntlet, side * 0.046, handY, 0.44, 0.1, side * -0.26, 0);
    staticParts.push(
      reBakeAfterTransform(gauntlet, KNIGHT_BRONZE_BASE, KNIGHT_BRONZE_RIM, { metallicSpec: 0.48 }),
    );
  }

  // 8. Colossal Grounded Sculpted Stone Greatsword (`z = +0.44, y = 0.72..2.38m`)
  // Bronze plinth sword-socket collar at y = 0.72m
  const swordSocket = buildFlutedLoftGeo(
    [
      { y: 0.72, rx: 0.22, rz: 0.14 },
      { y: 0.79, rx: 0.18, rz: 0.11 },
    ],
    8,
    0,
    KNIGHT_BRONZE_BASE,
    KNIGHT_BRONZE_RIM,
    { metallicSpec: 0.48 },
  );
  transformGeo(swordSocket, 0, 0, 0.44);
  staticParts.push(
    reBakeAfterTransform(swordSocket, KNIGHT_BRONZE_BASE, KNIGHT_BRONZE_RIM, {
      metallicSpec: 0.48,
    }),
  );

  // Broad beveled diamond-section stone greatsword blade (`y = 0.72..1.90m`)
  const swordBlade = buildSweptBladeGeo(
    [
      { x: 0, y: 0.72, z: 0.44, halfW: 0.115, halfD: 0.042, ridge: 0.018 },
      { x: 0, y: 1.05, z: 0.44, halfW: 0.135, halfD: 0.048, ridge: 0.022 },
      { x: 0, y: 1.52, z: 0.44, halfW: 0.15, halfD: 0.052, ridge: 0.024 },
      { x: 0, y: 1.9, z: 0.44, halfW: 0.16, halfD: 0.054, ridge: 0.024 },
    ],
    KNIGHT_STONE_BASE,
    KNIGHT_STONE_RIM,
    { metallicSpec: 0.26 },
  );
  staticParts.push(
    reBakeAfterTransform(swordBlade, KNIGHT_STONE_BASE, KNIGHT_STONE_RIM, { metallicSpec: 0.26 }),
  );

  // Dark-iron recessed central fuller spine on front & back of greatsword blade
  const fullerBar = buildChamferedSlabGeo(0.046, 0.96, 0.118, 0.012, KNIGHT_IRON_BASE, KNIGHT_IRON_RIM, {
    metallicSpec: 0.36,
  });
  transformGeo(fullerBar, 0, 0.86, 0.44);
  staticParts.push(
    reBakeAfterTransform(fullerBar, KNIGHT_IRON_BASE, KNIGHT_IRON_RIM, { metallicSpec: 0.36 }),
  );

  // Sweeping winged antique-bronze crossguard (`x = -0.45..+0.45, y = 1.90..2.03m`)
  for (const side of [-1, 1] as const) {
    const quillon = buildSweptBladeGeo(
      [
        { x: 0, y: 1.92, z: 0.44, halfW: 0.068, halfD: 0.062, ridge: 0.018 },
        { x: side * 0.18, y: 1.94, z: 0.44, halfW: 0.058, halfD: 0.05, ridge: 0.015 },
        { x: side * 0.36, y: 1.99, z: 0.44, halfW: 0.042, halfD: 0.036, ridge: 0.012 },
        { x: side * 0.46, y: 2.05, z: 0.44, halfW: 0.016, halfD: 0.016, ridge: 0.006 },
      ],
      KNIGHT_BRONZE_BASE,
      KNIGHT_BRONZE_RIM,
      { metallicSpec: 0.5 },
    );
    staticParts.push(
      reBakeAfterTransform(quillon, KNIGHT_BRONZE_BASE, KNIGHT_BRONZE_RIM, { metallicSpec: 0.5 }),
    );
  }
  // Ribbed dark-iron grip + raised sculpted bronze sunburst pommel (`y = 1.96..2.49m`, cleanly separated above gauntlets!)
  const swordGrip = buildSculptedLoft(
    [
      { y: 1.96, rx: 0.05, rz: 0.044 },
      { y: 2.15, rx: 0.046, rz: 0.042 },
      { y: 2.34, rx: 0.05, rz: 0.046 },
    ],
    8,
    KNIGHT_IRON_BASE,
    KNIGHT_IRON_RIM,
    { metallicSpec: 0.38 },
  );
  transformGeo(swordGrip, 0, 0, 0.44);
  staticParts.push(
    reBakeAfterTransform(swordGrip, KNIGHT_IRON_BASE, KNIGHT_IRON_RIM, { metallicSpec: 0.38 }),
  );
  const pommel = buildFacetedCrystalGeo(
    0.088,
    0.092,
    0.068,
    0.088,
    8,
    KNIGHT_BRONZE_BASE,
    KNIGHT_BRONZE_RIM,
    { metallicSpec: 0.52 },
  );
  transformGeo(pommel, 0, 2.41, 0.44);
  staticParts.push(
    reBakeAfterTransform(pommel, KNIGHT_BRONZE_BASE, KNIGHT_BRONZE_RIM, { metallicSpec: 0.52 }),
  );

  // Glowing crossguard ember jewel
  const guardGem = buildFacetedCrystalGeo(
    0.052,
    0.068,
    0.068,
    0.045,
    6,
    [1, 0.94, 0.72],
    [1, 1, 0.9],
    { decodeSrgb: false },
  );
  transformGeo(guardGem, 0, 1.93, 0.495);
  emberParts.push(guardGem);

  // 9. Crested Knight Greathelm, Sweeping Bronze Crest Plume & Glowing Visor Slit (`y = 3.00..3.95m`)
  // Dark iron armored neck
  staticParts.push(
    buildSculptedLoft(
      [
        { y: 2.96, rx: 0.16, rz: 0.16 },
        { y: 3.12, rx: 0.145, rz: 0.15 },
      ],
      8,
      KNIGHT_IRON_BASE,
      KNIGHT_IRON_RIM,
      { metallicSpec: 0.34 },
    ),
  );

  // Sculpted angular greathelm (`y = 3.06..3.60m`, slightly bowed solemn sentinel gaze)
  const helmGeo = buildSculptedLoft(
    [
      { y: 0.0, rx: 0.18, rz: 0.21, frontCrest: 0.075, backCrest: 0.03 },
      { y: 0.14, rx: 0.215, rz: 0.235, frontCrest: 0.09, backCrest: 0.04 },
      { y: 0.3, rx: 0.22, rz: 0.24, frontCrest: 0.085, backCrest: 0.04 },
      { y: 0.44, rx: 0.2, rz: 0.22, frontCrest: 0.05, backCrest: 0.03 },
      { y: 0.54, rx: 0.13, rz: 0.15, frontCrest: 0.02 },
    ],
    8,
    KNIGHT_STONE_BASE,
    KNIGHT_STONE_RIM,
    { aoStrength: 0.22, metallicSpec: 0.26 },
  );
  transformGeo(helmGeo, 0, 3.07, 0.02, 0.1, 0, 0);
  staticParts.push(
    reBakeAfterTransform(helmGeo, KNIGHT_STONE_BASE, KNIGHT_STONE_RIM, { metallicSpec: 0.26 }),
  );

  // Antique-bronze face-plate vertical cross-rib & brow band
  const helmBrow = buildFacetedRingGeo(0.228, 0.026, 6, 8, KNIGHT_BRONZE_BASE, KNIGHT_BRONZE_RIM, {
    yScale: 1.2,
    metallicSpec: 0.5,
  });
  transformGeo(helmBrow, 0, 3.39, 0.04, 0.1, 0, 0, 1.0, 1.0, 1.12);
  staticParts.push(
    reBakeAfterTransform(helmBrow, KNIGHT_BRONZE_BASE, KNIGHT_BRONZE_RIM, { metallicSpec: 0.5 }),
  );

  // Solid sculpted antique-bronze crest-mount comb anchored directly into helmet crown (`y = 3.46..3.64, z = +0.18..-0.24`)
  const helmCrestMountXY = buildSweptBladeGeo(
    [
      { x: 0.16, y: -0.06, z: 0, halfW: 0.052, halfD: 0.036, ridge: 0.012 },
      { x: 0.05, y: 0.06, z: 0, halfW: 0.078, halfD: 0.042, ridge: 0.014 },
      { x: -0.1, y: 0.04, z: 0, halfW: 0.082, halfD: 0.04, ridge: 0.014 },
      { x: -0.24, y: -0.1, z: 0, halfW: 0.062, halfD: 0.034, ridge: 0.01 },
    ],
    KNIGHT_BRONZE_BASE,
    KNIGHT_BRONZE_RIM,
    { metallicSpec: 0.5 },
  );
  transformGeo(helmCrestMountXY, 0, 3.54, 0.02, 0, -Math.PI * 0.5, 0);
  staticParts.push(
    reBakeAfterTransform(helmCrestMountXY, KNIGHT_BRONZE_BASE, KNIGHT_BRONZE_RIM, {
      metallicSpec: 0.5,
    }),
  );

  // Sweeping curved antique-bronze crest plume seated FLUSH into the comb & crown with ZERO daylight gap (`maxY ~ 3.94m`)
  // Built in XY (x = front-to-back, y = height) then rotated -PI/2 around Y so +X maps to +Z.
  const helmCrestXY = buildSweptBladeGeo(
    [
      { x: 0.19, y: -0.02, z: 0, halfW: 0.058, halfD: 0.026, ridge: 0.01 },
      { x: 0.09, y: 0.14, z: 0, halfW: 0.12, halfD: 0.034, ridge: 0.014 },
      { x: -0.05, y: 0.25, z: 0, halfW: 0.155, halfD: 0.038, ridge: 0.016 },
      { x: -0.21, y: 0.2, z: 0, halfW: 0.148, halfD: 0.034, ridge: 0.014 },
      { x: -0.32, y: 0.02, z: 0, halfW: 0.11, halfD: 0.028, ridge: 0.01 },
      { x: -0.37, y: -0.18, z: 0, halfW: 0.068, halfD: 0.022, ridge: 0.008 },
      { x: -0.35, y: -0.36, z: 0, halfW: 0.028, halfD: 0.014, ridge: 0.006 },
    ],
    KNIGHT_BRONZE_BASE,
    KNIGHT_BRONZE_RIM,
    { metallicSpec: 0.52 },
  );
  // Map +X -> +Z via ry = -PI/2 so front of crest anchors over brow (+Z) and sweeps back (-Z) down the nape!
  transformGeo(helmCrestXY, 0, 3.53, 0.02, 0, -Math.PI * 0.5, 0);
  staticParts.push(
    reBakeAfterTransform(helmCrestXY, KNIGHT_BRONZE_BASE, KNIGHT_BRONZE_RIM, {
      metallicSpec: 0.52,
    }),
  );

  // Sculpted dark-iron recessed visor frame seated FLUSH into the helm faceplate under the proud brow overhang
  const visorFrameHoriz = buildCurvedTubeGeo(
    [
      [-0.17, 3.318, 0.238],
      [-0.1, 3.324, 0.314],
      [0.0, 3.328, 0.342],
      [0.1, 3.324, 0.314],
      [0.17, 3.318, 0.238],
    ],
    [0.022, 0.028, 0.03, 0.028, 0.022],
    6,
    KNIGHT_IRON_BASE,
    KNIGHT_IRON_RIM,
    { metallicSpec: 0.32 },
  );
  staticParts.push(
    reBakeAfterTransform(visorFrameHoriz, KNIGHT_IRON_BASE, KNIGHT_IRON_RIM, { metallicSpec: 0.32 }),
  );
  const visorFrameVert = buildCurvedTubeGeo(
    [
      [0.0, 3.326, 0.342],
      [0.0, 3.258, 0.332],
      [0.0, 3.192, 0.315],
    ],
    [0.025, 0.022, 0.018],
    6,
    KNIGHT_IRON_BASE,
    KNIGHT_IRON_RIM,
    { metallicSpec: 0.32 },
  );
  staticParts.push(
    reBakeAfterTransform(visorFrameVert, KNIGHT_IRON_BASE, KNIGHT_IRON_RIM, { metallicSpec: 0.32 }),
  );
  // Proud sculpted antique-bronze brow overhang projecting cleanly OVER the recessed visor slit
  const visorBrowOverhang = buildCurvedTubeGeo(
    [
      [-0.188, 3.364, 0.244],
      [-0.106, 3.372, 0.336],
      [0.0, 3.378, 0.378],
      [0.106, 3.372, 0.336],
      [0.188, 3.364, 0.244],
    ],
    [0.018, 0.024, 0.028, 0.024, 0.018],
    6,
    KNIGHT_BRONZE_BASE,
    KNIGHT_BRONZE_RIM,
    { metallicSpec: 0.52 },
  );
  staticParts.push(
    reBakeAfterTransform(visorBrowOverhang, KNIGHT_BRONZE_BASE, KNIGHT_BRONZE_RIM, {
      metallicSpec: 0.52,
    }),
  );

  // Recessed glowing warm-gold T-visor ember slit nested cleanly inside the dark-iron faceplate recess
  const visorSlit = buildCurvedTubeGeo(
    [
      [-0.148, 3.32, 0.256],
      [-0.084, 3.324, 0.33],
      [0.0, 3.328, 0.356],
      [0.084, 3.324, 0.33],
      [0.148, 3.32, 0.256],
    ],
    [0.01, 0.014, 0.016, 0.014, 0.01],
    6,
    [1, 0.94, 0.66],
    [1, 1, 0.94],
    { decodeSrgb: false, aoStrength: 0.04 },
  );
  emberParts.push(visorSlit);
  const visorSlitVert = buildCurvedTubeGeo(
    [
      [0.0, 3.324, 0.355],
      [0.0, 3.266, 0.346],
      [0.0, 3.214, 0.33],
    ],
    [0.013, 0.011, 0.008],
    6,
    [1, 0.92, 0.64],
    [1, 1, 0.92],
    { decodeSrgb: false, aoStrength: 0.04 },
  );
  emberParts.push(visorSlitVert);

  // Tiny faceted golden dust mote geometry (shared across 6 orbiting motes, >= 24 verts)
  const knightDustMote = buildFacetedCrystalGeo(
    0.032,
    0.048,
    0.048,
    0.032,
    6,
    [1, 0.94, 0.72],
    [1, 1, 0.94],
    { decodeSrgb: false },
  );

  const knightStatic = enforceGuardianShadeCeiling(
    clampGeoMinY(mergeSculptedGeos(staticParts), 0),
    0.4,
    'y',
    0.895,
  );
  const knightVisorAndEmbers = mergeSculptedGeos(emberParts);
  const knightPlinthRunes = mergeSculptedGeos(runeParts);
  const knightWardAura = buildPolarDiskGeo(0.28, 0.96, 6, 32, false);

  return {
    knightStatic,
    knightVisorAndEmbers,
    knightPlinthRunes,
    knightDustMote,
    knightWardAura,
  };
}

// ----------------------------------------------------------------------------
// 4B. Seraph Watcher Statue (`seraph_watcher`, height ~4.15m, minY = 0.000)
// ----------------------------------------------------------------------------

const SERAPH_MARBLE_BASE: RGB = [0.71, 0.72, 0.74];
const SERAPH_MARBLE_RIM: RGB = [0.86, 0.88, 0.92];
const SERAPH_SHADOW_BASE: RGB = [0.49, 0.53, 0.63];
const SERAPH_SHADOW_RIM: RGB = [0.72, 0.76, 0.86];
const SERAPH_GOLD_BASE: RGB = [0.78, 0.58, 0.2];
const SERAPH_GOLD_RIM: RGB = [0.94, 0.8, 0.4];
const SERAPH_VISOR_BASE: RGB = [0.06, 0.08, 0.14];
const SERAPH_VISOR_RIM: RGB = [0.14, 0.2, 0.32];

function buildSeraphWingFeather(
  side: number,
  samples: readonly SweptBladeSample[],
  base: RGB,
  rim: RGB,
  metallicSpec = 0.22,
): THREE.BufferGeometry {
  const mirrored: SweptBladeSample[] = [];
  for (let i = 0; i < samples.length; i++) {
    const s = samples[i];
    mirrored.push({
      x: s.x * side,
      y: s.y,
      z: s.z ?? 0,
      halfW: s.halfW,
      halfD: s.halfD,
      ridge: s.ridge,
    });
  }
  const geo = buildSweptBladeGeo(mirrored, base, rim, {
    aoStrength: 0.22,
    metallicSpec,
    rimStrength: 0.46,
  });
  return reBakeAfterTransform(geo, base, rim, { aoStrength: 0.22, metallicSpec });
}

function buildSeraphWatcherGeos(): {
  seraphStatic: THREE.BufferGeometry;
  seraphOrb: THREE.BufferGeometry;
  seraphMicroHalo: THREE.BufferGeometry;
  seraphOrbAura: THREE.BufferGeometry;
  seraphEyeGlints: THREE.BufferGeometry;
} {
  const staticParts: THREE.BufferGeometry[] = [];
  const glintParts: THREE.BufferGeometry[] = [];

  // 1. Stepped octagonal alabaster-marble dais & 12-fluted column (`y = 0.00..1.35m`, minY = 0.000)
  staticParts.push(
    buildFlutedLoftGeo(
      [
        { y: 0.0, rx: 1.54, rz: 1.54, twist: Math.PI / 8 },
        { y: 0.18, rx: 1.48, rz: 1.48, twist: Math.PI / 8 },
        { y: 0.23, rx: 1.38, rz: 1.38, twist: Math.PI / 8 },
      ],
      8,
      0,
      SERAPH_MARBLE_BASE,
      SERAPH_MARBLE_RIM,
      { aoStrength: 0.24, metallicSpec: 0.22 },
    ),
  );
  const daisTrim1 = buildFacetedRingGeo(1.5, 0.032, 6, 8, SERAPH_GOLD_BASE, SERAPH_GOLD_RIM, {
    yScale: 1.15,
    angleOffset: Math.PI / 8,
    metallicSpec: 0.5,
  });
  transformGeo(daisTrim1, 0, 0.17, 0);
  staticParts.push(
    reBakeAfterTransform(daisTrim1, SERAPH_GOLD_BASE, SERAPH_GOLD_RIM, { metallicSpec: 0.5 }),
  );

  // Step 2 octagonal dais
  staticParts.push(
    buildFlutedLoftGeo(
      [
        { y: 0.21, rx: 1.18, rz: 1.18, twist: Math.PI / 8 },
        { y: 0.36, rx: 1.12, rz: 1.12, twist: Math.PI / 8 },
        { y: 0.42, rx: 1.0, rz: 1.0, twist: Math.PI / 8 },
      ],
      8,
      0,
      SERAPH_MARBLE_BASE,
      SERAPH_MARBLE_RIM,
      { aoStrength: 0.24, metallicSpec: 0.22 },
    ),
  );
  const daisTrim2 = buildFacetedRingGeo(1.14, 0.03, 6, 8, SERAPH_GOLD_BASE, SERAPH_GOLD_RIM, {
    yScale: 1.15,
    angleOffset: Math.PI / 8,
    metallicSpec: 0.5,
  });
  transformGeo(daisTrim2, 0, 0.35, 0);
  staticParts.push(
    reBakeAfterTransform(daisTrim2, SERAPH_GOLD_BASE, SERAPH_GOLD_RIM, { metallicSpec: 0.5 }),
  );

  // 12-fluted alabaster column (`y = 0.40..1.20m`) with deep classical rib relief
  staticParts.push(
    buildFlutedLoftGeo(
      [
        { y: 0.4, rx: 0.78, rz: 0.78, fluteAmp: 0.025 },
        { y: 0.54, rx: 0.62, rz: 0.62, fluteAmp: 0.068 },
        { y: 0.84, rx: 0.52, rz: 0.52, fluteAmp: 0.078 },
        { y: 1.1, rx: 0.56, rz: 0.56, fluteAmp: 0.066 },
        { y: 1.22, rx: 0.74, rz: 0.74, fluteAmp: 0.025 },
      ],
      24,
      12,
      SERAPH_MARBLE_BASE,
      SERAPH_MARBLE_RIM,
      { aoStrength: 0.36, metallicSpec: 0.24 },
    ),
  );

  // Ornate gilded capital & abacus (`y = 1.20..1.36m`)
  staticParts.push(
    buildFlutedLoftGeo(
      [
        { y: 1.2, rx: 0.74, rz: 0.74, twist: Math.PI / 8 },
        { y: 1.28, rx: 0.86, rz: 0.86, twist: Math.PI / 8 },
        { y: 1.36, rx: 0.82, rz: 0.82, twist: Math.PI / 8 },
      ],
      8,
      0,
      SERAPH_MARBLE_BASE,
      SERAPH_MARBLE_RIM,
      { aoStrength: 0.2, metallicSpec: 0.24 },
    ),
  );
  const capBand1 = buildFacetedRingGeo(0.68, 0.032, 6, 16, SERAPH_GOLD_BASE, SERAPH_GOLD_RIM, {
    metallicSpec: 0.52,
  });
  transformGeo(capBand1, 0, 1.2, 0);
  staticParts.push(
    reBakeAfterTransform(capBand1, SERAPH_GOLD_BASE, SERAPH_GOLD_RIM, { metallicSpec: 0.52 }),
  );
  const capBand2 = buildFacetedRingGeo(0.85, 0.036, 6, 8, SERAPH_GOLD_BASE, SERAPH_GOLD_RIM, {
    angleOffset: Math.PI / 8,
    metallicSpec: 0.52,
  });
  transformGeo(capBand2, 0, 1.34, 0);
  staticParts.push(
    reBakeAfterTransform(capBand2, SERAPH_GOLD_BASE, SERAPH_GOLD_RIM, { metallicSpec: 0.52 }),
  );

  // 2. Hooded Alabaster Sky-Guardian Figure (`y = 1.35..3.56m`)
  // Flowing multi-ring fluted alabaster-marble robes (`y = 1.35..2.88m`) with deep carved pleats
  staticParts.push(
    buildFlutedLoftGeo(
      [
        { y: 1.35, rx: 0.62, rz: 0.58, fluteAmp: 0.065 },
        { y: 1.68, rx: 0.5, rz: 0.46, zOff: 0.01, fluteAmp: 0.07 },
        { y: 2.04, rx: 0.39, rz: 0.36, zOff: 0.02, fluteAmp: 0.06 },
        { y: 2.34, rx: 0.35, rz: 0.3, zOff: 0.03, fluteAmp: 0.042 },
        { y: 2.66, rx: 0.47, rz: 0.33, zOff: 0.02, fluteAmp: 0.028 },
        { y: 2.88, rx: 0.42, rz: 0.28, zOff: 0.0, fluteAmp: 0.015 },
      ],
      20,
      10,
      SERAPH_MARBLE_BASE,
      SERAPH_MARBLE_RIM,
      { aoStrength: 0.35, metallicSpec: 0.24 },
    ),
  );

  // Antique-gold ceremonial stole sash & waist girdle
  const sashFront = buildSweptBladeGeo(
    [
      { x: 0, y: 1.44, z: 0.52, halfW: 0.11, halfD: 0.032, ridge: 0.012 },
      { x: 0, y: 1.9, z: 0.42, halfW: 0.095, halfD: 0.03, ridge: 0.012 },
      { x: 0, y: 2.34, z: 0.34, halfW: 0.088, halfD: 0.028, ridge: 0.012 },
      { x: 0, y: 2.74, z: 0.35, halfW: 0.105, halfD: 0.03, ridge: 0.012 },
    ],
    SERAPH_GOLD_BASE,
    SERAPH_GOLD_RIM,
    { metallicSpec: 0.5 },
  );
  staticParts.push(
    reBakeAfterTransform(sashFront, SERAPH_GOLD_BASE, SERAPH_GOLD_RIM, { metallicSpec: 0.5 }),
  );

  const girdle = buildFacetedRingGeo(0.365, 0.03, 6, 16, SERAPH_GOLD_BASE, SERAPH_GOLD_RIM, {
    metallicSpec: 0.5,
  });
  transformGeo(girdle, 0, 2.32, 0.02, 0, 0, 0, 1.0, 1.0, 0.86);
  staticParts.push(
    reBakeAfterTransform(girdle, SERAPH_GOLD_BASE, SERAPH_GOLD_RIM, { metallicSpec: 0.5 }),
  );

  // Draped shoulder mantle capelet (`y = 2.60..2.94m`)
  staticParts.push(
    buildSculptedLoft(
      [
        { y: 2.6, rx: 0.56, rz: 0.38, zOff: -0.02, frontCrest: 0.03 },
        { y: 2.78, rx: 0.52, rz: 0.35, zOff: -0.01 },
        { y: 2.94, rx: 0.34, rz: 0.28 },
      ],
      12,
      SERAPH_SHADOW_BASE,
      SERAPH_SHADOW_RIM,
      { aoStrength: 0.22, metallicSpec: 0.22 },
    ),
  );

  // Pointed draped alabaster cathedral hood with recessed face cavity, side cheek drapes & proud brow overhang (`y = 2.90..3.60m`)
  const hoodOuter = buildSculptedLoft(
    [
      { y: 2.9, rx: 0.31, rz: 0.24, zOff: -0.05, backCrest: 0.05 },
      { y: 3.12, rx: 0.34, rz: 0.24, zOff: -0.05, backCrest: 0.07 },
      { y: 3.3, rx: 0.32, rz: 0.27, zOff: -0.02, frontCrest: 0.06, backCrest: 0.08 },
      { y: 3.4, rx: 0.28, rz: 0.33, zOff: 0.02, frontCrest: 0.13, backCrest: 0.09 },
      { y: 3.51, rx: 0.18, rz: 0.23, zOff: -0.02, frontCrest: 0.07, backCrest: 0.09 },
      { y: 3.6, rx: 0.05, rz: 0.07, zOff: -0.08 },
    ],
    10,
    SERAPH_MARBLE_BASE,
    SERAPH_MARBLE_RIM,
    { aoStrength: 0.36, metallicSpec: 0.22 },
  );
  staticParts.push(hoodOuter);

  // Sculpted cathedral hood side-drape cheeks framing the recessed shadowed cowl opening cleanly
  for (const side of [-1, 1] as const) {
    const hoodCheek = buildCurvedTubeGeo(
      [
        [side * 0.23, 2.92, 0.17],
        [side * 0.27, 3.15, 0.22],
        [side * 0.21, 3.35, 0.3],
        [side * 0.06, 3.44, 0.39],
      ],
      [0.068, 0.074, 0.068, 0.052],
      8,
      SERAPH_MARBLE_BASE,
      SERAPH_MARBLE_RIM,
      { ellipticalRatio: 1.2, metallicSpec: 0.22 },
    );
    staticParts.push(
      reBakeAfterTransform(hoodCheek, SERAPH_MARBLE_BASE, SERAPH_MARBLE_RIM, {
        aoStrength: 0.32,
        metallicSpec: 0.22,
      }),
    );
  }

  // Deep shadowed slate-indigo recessed cowl face seated deep inside the open cathedral hood (`zOff = 0.10`)
  const faceVisor = buildSculptedLoft(
    [
      { y: 2.97, rx: 0.16, rz: 0.11, frontCrest: 0.02 },
      { y: 3.15, rx: 0.19, rz: 0.125, frontCrest: 0.025 },
      { y: 3.31, rx: 0.16, rz: 0.115, frontCrest: 0.015 },
      { y: 3.37, rx: 0.09, rz: 0.085 },
    ],
    8,
    SERAPH_VISOR_BASE,
    SERAPH_VISOR_RIM,
    { aoStrength: 0.45, metallicSpec: 0.12 },
  );
  transformGeo(faceVisor, 0, 0, 0.1);
  staticParts.push(
    reBakeAfterTransform(faceVisor, SERAPH_VISOR_BASE, SERAPH_VISOR_RIM, {
      aoStrength: 0.45,
      metallicSpec: 0.12,
      rimStrength: 0.18,
    }),
  );

  // Proud pointed gilded cathedral hood-rim arch projecting well forward of the shadowed face & eyes
  const hoodGoldTrim = buildCurvedTubeGeo(
    [
      [-0.22, 2.94, 0.22],
      [-0.26, 3.16, 0.27],
      [-0.17, 3.36, 0.35],
      [0.0, 3.45, 0.43],
      [0.17, 3.36, 0.35],
      [0.26, 3.16, 0.27],
      [0.22, 2.94, 0.22],
    ],
    [0.022, 0.026, 0.028, 0.03, 0.028, 0.026, 0.022],
    6,
    SERAPH_GOLD_BASE,
    SERAPH_GOLD_RIM,
    { metallicSpec: 0.52 },
  );
  staticParts.push(
    reBakeAfterTransform(hoodGoldTrim, SERAPH_GOLD_BASE, SERAPH_GOLD_RIM, { metallicSpec: 0.52 }),
  );

  // Delicate serene azure eye-glints visible inside the deep shadowed cathedral cowl (`z = 0.265`)
  for (const side of [-1, 1] as const) {
    const eyeGlint = buildFacetedCrystalGeo(
      0.038,
      0.017,
      0.017,
      0.022,
      6,
      [0.65, 0.95, 1.0],
      [0.9, 1.0, 1.0],
      { decodeSrgb: false },
    );
    transformGeo(eyeGlint, side * 0.068, 3.18, 0.265);
    glintParts.push(eyeGlint);
  }

  // Two gracefully curved robed forearms extending wide & low to cradle the raised starlight orb (`x = +-0.27, y = 2.24, z = 0.44`)
  for (const side of [-1, 1] as const) {
    const sleeve = buildCurvedTubeGeo(
      [
        [side * 0.44, 2.74, 0.0],
        [side * 0.49, 2.5, 0.11],
        [side * 0.44, 2.31, 0.26],
        [side * 0.31, 2.25, 0.4],
      ],
      [0.132, 0.142, 0.13, 0.086],
      8,
      SERAPH_MARBLE_BASE,
      SERAPH_MARBLE_RIM,
      { metallicSpec: 0.22 },
    );
    staticParts.push(
      reBakeAfterTransform(sleeve, SERAPH_MARBLE_BASE, SERAPH_MARBLE_RIM, { metallicSpec: 0.22 }),
    );

    // Sculpted gilded cuff & upturned alabaster palm seated cleanly outside the orbiting micro-halo
    const cuff = buildFacetedRingGeo(0.082, 0.02, 6, 10, SERAPH_GOLD_BASE, SERAPH_GOLD_RIM, {
      metallicSpec: 0.52,
    });
    transformGeo(cuff, side * 0.305, 2.25, 0.4, Math.PI * 0.45, side * -0.45, 0);
    staticParts.push(
      reBakeAfterTransform(cuff, SERAPH_GOLD_BASE, SERAPH_GOLD_RIM, { metallicSpec: 0.52 }),
    );

    const hand = buildSculptedLoft(
      [
        { y: -0.025, rx: 0.064, rz: 0.095 },
        { y: 0.025, rx: 0.07, rz: 0.1 },
      ],
      8,
      SERAPH_MARBLE_BASE,
      SERAPH_MARBLE_RIM,
      { metallicSpec: 0.24 },
    );
    transformGeo(hand, side * 0.27, 2.24, 0.44, 0.22, side * -0.42, side * 0.32);
    staticParts.push(
      reBakeAfterTransform(hand, SERAPH_MARBLE_BASE, SERAPH_MARBLE_RIM, { metallicSpec: 0.24 }),
    );
  }

  // 3. 4 Sweeping Tiered Carved Stone Wings (`y = 1.72..4.15m`) with lush overlapping wing roots
  // Sculpted gilded wing-harness hub on back
  const harness = buildFacetedCrystalGeo(
    0.28,
    0.36,
    0.34,
    0.16,
    8,
    SERAPH_GOLD_BASE,
    SERAPH_GOLD_RIM,
    { metallicSpec: 0.52 },
  );
  transformGeo(harness, 0, 2.66, -0.26);
  staticParts.push(
    reBakeAfterTransform(harness, SERAPH_GOLD_BASE, SERAPH_GOLD_RIM, { metallicSpec: 0.52 }),
  );

  // Upper grand wing feather tiers (widened overlapping roots `halfW: 0.14..0.18`, peaking at y = 4.15m!)
  const upperWingTiers: readonly (readonly SweptBladeSample[])[] = [
    // Primary tallest crown-arching pinion (reaches maxY = 4.15m!)
    [
      { x: 0.2, y: 2.74, z: -0.25, halfW: 0.18, halfD: 0.054, ridge: 0.018 },
      { x: 0.58, y: 3.16, z: -0.34, halfW: 0.195, halfD: 0.058, ridge: 0.02 },
      { x: 0.98, y: 3.68, z: -0.44, halfW: 0.16, halfD: 0.048, ridge: 0.018 },
      { x: 1.32, y: 4.02, z: -0.52, halfW: 0.11, halfD: 0.036, ridge: 0.014 },
      { x: 1.48, y: 4.15, z: -0.58, halfW: 0.038, halfD: 0.018, ridge: 0.008 },
    ],
    // Second wide upper sweeping feather vane
    [
      { x: 0.22, y: 2.68, z: -0.27, halfW: 0.175, halfD: 0.048, ridge: 0.016 },
      { x: 0.64, y: 3.0, z: -0.36, halfW: 0.185, halfD: 0.05, ridge: 0.016 },
      { x: 1.1, y: 3.4, z: -0.46, halfW: 0.145, halfD: 0.042, ridge: 0.014 },
      { x: 1.54, y: 3.72, z: -0.56, halfW: 0.04, halfD: 0.018, ridge: 0.008 },
    ],
    // Third mid-upper feather vane
    [
      { x: 0.22, y: 2.6, z: -0.29, halfW: 0.165, halfD: 0.044, ridge: 0.014 },
      { x: 0.66, y: 2.84, z: -0.38, halfW: 0.175, halfD: 0.046, ridge: 0.014 },
      { x: 1.12, y: 3.12, z: -0.46, halfW: 0.13, halfD: 0.036, ridge: 0.012 },
      { x: 1.46, y: 3.3, z: -0.54, halfW: 0.036, halfD: 0.016, ridge: 0.006 },
    ],
    // Fourth secondary upper vane
    [
      { x: 0.22, y: 2.52, z: -0.31, halfW: 0.155, halfD: 0.04, ridge: 0.012 },
      { x: 0.64, y: 2.68, z: -0.4, halfW: 0.16, halfD: 0.04, ridge: 0.012 },
      { x: 1.04, y: 2.84, z: -0.46, halfW: 0.11, halfD: 0.032, ridge: 0.01 },
      { x: 1.3, y: 2.94, z: -0.52, halfW: 0.032, halfD: 0.014, ridge: 0.006 },
    ],
  ];

  // Overlapping sculpted upper-covert wing-shoulder arches bridging wing roots with zero splayed gaps
  const covertWingArches: readonly (readonly SweptBladeSample[])[] = [
    [
      { x: 0.18, y: 2.7, z: -0.21, halfW: 0.19, halfD: 0.048, ridge: 0.016 },
      { x: 0.48, y: 2.96, z: -0.27, halfW: 0.2, halfD: 0.046, ridge: 0.016 },
      { x: 0.8, y: 3.24, z: -0.35, halfW: 0.14, halfD: 0.036, ridge: 0.012 },
      { x: 1.02, y: 3.44, z: -0.41, halfW: 0.048, halfD: 0.02, ridge: 0.008 },
    ],
    [
      { x: 0.18, y: 2.56, z: -0.23, halfW: 0.175, halfD: 0.044, ridge: 0.014 },
      { x: 0.5, y: 2.74, z: -0.3, halfW: 0.18, halfD: 0.042, ridge: 0.014 },
      { x: 0.82, y: 2.92, z: -0.37, halfW: 0.125, halfD: 0.032, ridge: 0.01 },
      { x: 1.04, y: 3.04, z: -0.42, halfW: 0.044, halfD: 0.018, ridge: 0.006 },
    ],
  ];

  // Lower curved secondary stone wings (3 sweeping outward-and-downward vanes per side with widened roots!)
  const lowerWingTiers: readonly (readonly SweptBladeSample[])[] = [
    [
      { x: 0.2, y: 2.46, z: -0.29, halfW: 0.155, halfD: 0.044, ridge: 0.014 },
      { x: 0.6, y: 2.4, z: -0.38, halfW: 0.16, halfD: 0.044, ridge: 0.014 },
      { x: 0.98, y: 2.24, z: -0.46, halfW: 0.12, halfD: 0.036, ridge: 0.012 },
      { x: 1.24, y: 1.98, z: -0.52, halfW: 0.036, halfD: 0.016, ridge: 0.006 },
    ],
    [
      { x: 0.18, y: 2.38, z: -0.31, halfW: 0.145, halfD: 0.04, ridge: 0.012 },
      { x: 0.54, y: 2.22, z: -0.4, halfW: 0.15, halfD: 0.04, ridge: 0.012 },
      { x: 0.88, y: 1.96, z: -0.46, halfW: 0.105, halfD: 0.032, ridge: 0.01 },
      { x: 1.08, y: 1.72, z: -0.5, halfW: 0.032, halfD: 0.014, ridge: 0.006 },
    ],
    [
      { x: 0.16, y: 2.3, z: -0.33, halfW: 0.14, halfD: 0.036, ridge: 0.01 },
      { x: 0.46, y: 2.04, z: -0.4, halfW: 0.135, halfD: 0.034, ridge: 0.01 },
      { x: 0.74, y: 1.74, z: -0.45, halfW: 0.034, halfD: 0.014, ridge: 0.006 },
    ],
  ];

  for (const side of [-1, 1] as const) {
    for (let u = 0; u < upperWingTiers.length; u++) {
      const isOuter = u === 0 || u === 2;
      staticParts.push(
        buildSeraphWingFeather(
          side,
          upperWingTiers[u],
          isOuter ? SERAPH_MARBLE_BASE : SERAPH_SHADOW_BASE,
          isOuter ? SERAPH_MARBLE_RIM : SERAPH_SHADOW_RIM,
          0.26,
        ),
      );
    }
    for (let c = 0; c < covertWingArches.length; c++) {
      const isUpper = c === 0;
      staticParts.push(
        buildSeraphWingFeather(
          side,
          covertWingArches[c],
          isUpper ? SERAPH_MARBLE_BASE : SERAPH_SHADOW_BASE,
          isUpper ? SERAPH_MARBLE_RIM : SERAPH_SHADOW_RIM,
          0.26,
        ),
      );
    }
    // Gleaming antique-gold leading arch spar crowning each upper wing
    const upperGoldSpar = buildCurvedTubeGeo(
      [
        [side * 0.18, 2.8, -0.21],
        [side * 0.56, 3.24, -0.29],
        [side * 0.96, 3.76, -0.4],
        [side * 1.32, 4.08, -0.48],
        [side * 1.48, 4.15, -0.55],
      ],
      [0.046, 0.042, 0.036, 0.028, 0.014],
      6,
      SERAPH_GOLD_BASE,
      SERAPH_GOLD_RIM,
      { metallicSpec: 0.54 },
    );
    staticParts.push(
      reBakeAfterTransform(upperGoldSpar, SERAPH_GOLD_BASE, SERAPH_GOLD_RIM, {
        metallicSpec: 0.54,
      }),
    );

    for (let l = 0; l < lowerWingTiers.length; l++) {
      const isTop = l === 0;
      staticParts.push(
        buildSeraphWingFeather(
          side,
          lowerWingTiers[l],
          isTop ? SERAPH_MARBLE_BASE : SERAPH_SHADOW_BASE,
          isTop ? SERAPH_MARBLE_RIM : SERAPH_SHADOW_RIM,
          0.24,
        ),
      );
    }
    // Antique-gold accent quill along lower wing upper edge
    const lowerGoldSpar = buildCurvedTubeGeo(
      [
        [side * 0.2, 2.5, -0.27],
        [side * 0.62, 2.45, -0.34],
        [side * 0.98, 2.28, -0.42],
        [side * 1.24, 2.0, -0.49],
      ],
      [0.032, 0.03, 0.024, 0.012],
      6,
      SERAPH_GOLD_BASE,
      SERAPH_GOLD_RIM,
      { metallicSpec: 0.52 },
    );
    staticParts.push(
      reBakeAfterTransform(lowerGoldSpar, SERAPH_GOLD_BASE, SERAPH_GOLD_RIM, {
        metallicSpec: 0.52,
      }),
    );
  }

  // 4. Levitating Faceted Azure Starlight Orb (`r = 0.145m`) & Compact Orbiting Antique-Gold Micro-Halo (`r = 0.225m`)
  const seraphOrb = buildFacetedOrbGeo(0.145, 6, 12, [0.85, 0.96, 1.0], [1.0, 1.0, 1.0], false);

  const haloParts: THREE.BufferGeometry[] = [];
  haloParts.push(
    buildFacetedRingGeo(0.225, 0.018, 6, 20, SERAPH_GOLD_BASE, SERAPH_GOLD_RIM, {
      yScale: 1.15,
      metallicSpec: 0.54,
    }),
  );
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU;
    const pip = buildFacetedCrystalGeo(
      0.026,
      0.032,
      0.032,
      0.026,
      6,
      SERAPH_GOLD_BASE,
      SERAPH_GOLD_RIM,
      { metallicSpec: 0.54 },
    );
    transformGeo(pip, Math.cos(a) * 0.225, 0, Math.sin(a) * 0.225);
    haloParts.push(
      reBakeAfterTransform(pip, SERAPH_GOLD_BASE, SERAPH_GOLD_RIM, { metallicSpec: 0.54 }),
    );
  }
  const seraphMicroHalo = enforceGuardianShadeCeiling(
    mergeSculptedGeos(haloParts),
    0.45,
    'all',
    0.895,
  );

  const seraphStatic = enforceGuardianShadeCeiling(
    clampGeoMinY(mergeSculptedGeos(staticParts), 0),
    0.45,
    'y',
    0.895,
  );
  const seraphOrbAura = buildPolarDiskGeo(0.02, 0.36, 6, 28, true);
  const seraphEyeGlints = mergeSculptedGeos(glintParts);

  return {
    seraphStatic,
    seraphOrb,
    seraphMicroHalo,
    seraphOrbAura,
    seraphEyeGlints,
  };
}

// ----------------------------------------------------------------------------
// 4C. Basalt Colossus Idol (`basalt_colossus_idol`, height ~3.75m, minY = 0.000)
// ----------------------------------------------------------------------------

const COLOSSUS_BASALT_BASE: RGB = [0.33, 0.32, 0.36];
const COLOSSUS_BASALT_RIM: RGB = [0.56, 0.54, 0.62];
const COLOSSUS_DARK_BASE: RGB = [0.2, 0.19, 0.24];
const COLOSSUS_DARK_RIM: RGB = [0.44, 0.43, 0.52];
const COLOSSUS_OBSIDIAN_BASE: RGB = [0.15, 0.14, 0.21];
const COLOSSUS_OBSIDIAN_RIM: RGB = [0.48, 0.44, 0.62];

function buildColossusShoulderGeo(side: number): {
  stone: THREE.BufferGeometry;
  runes: THREE.BufferGeometry;
} {
  const stoneParts: THREE.BufferGeometry[] = [];
  const runeParts: THREE.BufferGeometry[] = [];

  // Fractured angular volcanic basalt shoulder monolith (~0.54m wide x 0.90m tall)
  const core = buildSculptedLoft(
    [
      { y: -0.44, rx: 0.14, rz: 0.14, frontCrest: 0.03 },
      { y: -0.22, rx: 0.24, rz: 0.22, frontCrest: 0.05, sideFlare: 0.14 },
      { y: 0.08, rx: 0.3, rz: 0.26, xOff: side * 0.03, frontCrest: 0.06, sideFlare: 0.16 },
      { y: 0.32, rx: 0.26, rz: 0.22, xOff: side * 0.04, frontCrest: 0.04 },
      { y: 0.46, rx: 0.12, rz: 0.11, xOff: side * 0.02 },
    ],
    7,
    COLOSSUS_BASALT_BASE,
    COLOSSUS_BASALT_RIM,
    { aoStrength: 0.28, metallicSpec: 0.22 },
  );
  stoneParts.push(core);

  // Angled jagged obsidian ridge spur crowning the floating shoulder stone
  const spur = buildCurvedHornGeo(
    0.34,
    0.1,
    side * 0.14,
    0.04,
    -0.06,
    6,
    6,
    COLOSSUS_OBSIDIAN_BASE,
    COLOSSUS_OBSIDIAN_RIM,
  );
  transformGeo(spur, side * 0.08, 0.28, -0.02);
  stoneParts.push(
    reBakeAfterTransform(spur, COLOSSUS_OBSIDIAN_BASE, COLOSSUS_OBSIDIAN_RIM, {
      metallicSpec: 0.54,
    }),
  );

  // Proud glowing molten-amber vertical & chevron rune strips conformed cleanly to tapered rock (`y = -0.18..0.22`)
  const frontRune = buildChamferedSlabGeo(0.046, 0.4, 0.036, 0.009, [1, 0.9, 0.65], [1, 1, 0.9], {
    decodeSrgb: false,
    aoStrength: 0.06,
  });
  transformGeo(frontRune, side * 0.02, -0.18, 0.258, -0.05, 0, 0);
  runeParts.push(frontRune);

  const sideRune = buildChamferedSlabGeo(0.038, 0.34, 0.048, 0.009, [1, 0.9, 0.65], [1, 1, 0.9], {
    decodeSrgb: false,
    aoStrength: 0.06,
  });
  transformGeo(sideRune, side * 0.312, -0.13, 0.02);
  runeParts.push(sideRune);

  const crossRune = buildChamferedSlabGeo(0.17, 0.04, 0.036, 0.008, [1, 0.9, 0.65], [1, 1, 0.9], {
    decodeSrgb: false,
    aoStrength: 0.06,
  });
  transformGeo(crossRune, side * 0.02, 0.07, 0.272);
  runeParts.push(crossRune);

  return {
    stone: enforceGuardianShadeCeiling(mergeSculptedGeos(stoneParts), 0.17, 'y', 0.895),
    runes: mergeSculptedGeos(runeParts),
  };
}

function buildBasaltColossusGeos(): {
  colossusStatic: THREE.BufferGeometry;
  colossusVeinsAndEyes: THREE.BufferGeometry;
  colossusShoulderL: THREE.BufferGeometry;
  colossusShoulderLRunes: THREE.BufferGeometry;
  colossusShoulderR: THREE.BufferGeometry;
  colossusShoulderRRunes: THREE.BufferGeometry;
  colossusRuneAura: THREE.BufferGeometry;
} {
  const staticParts: THREE.BufferGeometry[] = [];
  const veinParts: THREE.BufferGeometry[] = [];

  // 1. Stepped fractured volcanic basalt base (`y = 0.00..0.75m`, minY = 0.000)
  staticParts.push(
    buildFlutedLoftGeo(
      [
        { y: 0.0, rx: 1.62, rz: 1.56, twist: Math.PI / 8, fluteAmp: 0.035 },
        { y: 0.3, rx: 1.52, rz: 1.46, twist: Math.PI / 8, fluteAmp: 0.04 },
        { y: 0.38, rx: 1.38, rz: 1.32, twist: Math.PI / 8, fluteAmp: 0.03 },
      ],
      8,
      4,
      COLOSSUS_BASALT_BASE,
      COLOSSUS_BASALT_RIM,
      { aoStrength: 0.32, metallicSpec: 0.2 },
    ),
  );
  staticParts.push(
    buildFlutedLoftGeo(
      [
        { y: 0.36, rx: 1.26, rz: 1.18, twist: Math.PI / 8 },
        { y: 0.68, rx: 1.12, rz: 1.04, twist: Math.PI / 8 },
        { y: 0.76, rx: 1.0, rz: 0.92, twist: Math.PI / 8 },
      ],
      8,
      0,
      COLOSSUS_DARK_BASE,
      COLOSSUS_DARK_RIM,
      { aoStrength: 0.32, metallicSpec: 0.22 },
    ),
  );

  // 8 jagged leaning obsidian volcanic rock spurs ringing the caldera plinth (flush minY = 0.000)
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU + 0.24;
    const tall = i % 2 === 0 ? 0.76 : 0.56;
    const rad = i % 2 === 0 ? 1.4 : 1.48;
    const spur = buildSculptedLoft(
      [
        { y: 0.0, rx: 0.22, rz: 0.18 },
        { y: tall * 0.45, rx: 0.17, rz: 0.14, zOff: 0.04 },
        { y: tall * 0.82, rx: 0.09, rz: 0.08, zOff: 0.08 },
        { y: tall, rx: 0.022, rz: 0.022, zOff: 0.1 },
      ],
      6,
      COLOSSUS_OBSIDIAN_BASE,
      COLOSSUS_OBSIDIAN_RIM,
      { aoStrength: 0.24, metallicSpec: 0.52 },
    );
    transformGeo(spur, Math.sin(a) * rad, 0.0, Math.cos(a) * rad, 0.14, a, 0);
    staticParts.push(
      reBakeAfterTransform(spur, COLOSSUS_OBSIDIAN_BASE, COLOSSUS_OBSIDIAN_RIM, {
        metallicSpec: 0.52,
      }),
    );
  }

  // 2. Ancient 12-Sided Chiseled Volcanic-Basalt Monolith Bust/Torso (`y = 0.74..2.64m`)
  const colossusTorsoSides = 12;
  const colossusTorsoRings: readonly LoftRing[] = [
    { y: 0.74, rx: 0.78, rz: 0.62, frontCrest: 0.06, backCrest: 0.05 },
    { y: 1.18, rx: 0.74, rz: 0.56, frontCrest: 0.075, backCrest: 0.06 },
    { y: 1.62, rx: 0.87, rz: 0.63, zOff: 0.03, frontCrest: 0.1, backCrest: 0.07, sideFlare: 0.12 },
    { y: 2.08, rx: 0.99, rz: 0.65, zOff: 0.04, frontCrest: 0.11, backCrest: 0.08, sideFlare: 0.15 },
    { y: 2.46, rx: 0.88, rz: 0.57, zOff: 0.02, frontCrest: 0.075, backCrest: 0.06 },
    { y: 2.64, rx: 0.55, rz: 0.43 },
  ];
  staticParts.push(
    buildSculptedLoft(
      colossusTorsoRings,
      colossusTorsoSides,
      COLOSSUS_BASALT_BASE,
      COLOSSUS_BASALT_RIM,
      { aoStrength: 0.3, metallicSpec: 0.22 },
    ),
  );

  // Carved geometric angular pectoral relief monolith plates seated PROUD on front chest (`z ~ 0.68`, zero clipping!)
  for (const side of [-1, 1] as const) {
    const pecSurfZ = sampleLoftFrontSurfaceZ(colossusTorsoRings, colossusTorsoSides, side * 0.37, 2.26);
    const pecPlate = buildCurvedPlateGeo(
      0.4,
      0.35,
      0.045,
      0.052,
      COLOSSUS_DARK_BASE,
      COLOSSUS_DARK_RIM,
      { taperBot: 0.78, flareOut: 0.02, notchBot: 0.03 },
    );
    transformGeo(pecPlate, side * 0.38, 2.45, Math.max(0.68, pecSurfZ + 0.01) - 0.02, 0.03, side * 0.34, 0);
    staticParts.push(
      reBakeAfterTransform(pecPlate, COLOSSUS_DARK_BASE, COLOSSUS_DARK_RIM, { metallicSpec: 0.26 }),
    );

    const collarRidge = buildChamferedSlabGeo(
      0.34,
      0.24,
      0.42,
      0.045,
      COLOSSUS_OBSIDIAN_BASE,
      COLOSSUS_OBSIDIAN_RIM,
      { topTaperX: 0.65, topTaperZ: 0.78, metallicSpec: 0.52 },
    );
    transformGeo(collarRidge, side * 0.56, 2.42, -0.02, 0, side * 0.2, side * -0.22);
    staticParts.push(
      reBakeAfterTransform(collarRidge, COLOSSUS_OBSIDIAN_BASE, COLOSSUS_OBSIDIAN_RIM, {
        metallicSpec: 0.52,
      }),
    );
  }

  // 3. Stern 12-Sided Chiseled Stone Mask, Recessed Angular Brow/Cheek Overhangs & Obsidian Crown (`y = 2.56..3.56m`)
  staticParts.push(
    buildSculptedLoft(
      [
        { y: 2.56, rx: 0.35, rz: 0.35, zOff: 0.05, frontCrest: 0.06 },
        { y: 2.8, rx: 0.43, rz: 0.4, zOff: 0.06, frontCrest: 0.085, sideFlare: 0.08 },
        { y: 3.06, rx: 0.46, rz: 0.41, zOff: 0.04, frontCrest: 0.05 },
        { y: 3.24, rx: 0.53, rz: 0.47, zOff: 0.09, frontCrest: 0.15, sideFlare: 0.12 },
        { y: 3.42, rx: 0.44, rz: 0.41, zOff: 0.02, frontCrest: 0.07 },
        { y: 3.56, rx: 0.25, rz: 0.25, zOff: -0.02 },
      ],
      12,
      COLOSSUS_BASALT_BASE,
      COLOSSUS_BASALT_RIM,
      { aoStrength: 0.28, metallicSpec: 0.24 },
    ),
  );

  // Chiseled angular brow overhangs & stern cheekbone monolith plates framing the recessed furnace eyes
  for (const side of [-1, 1] as const) {
    const browLedge = buildChamferedSlabGeo(
      0.28,
      0.11,
      0.18,
      0.026,
      COLOSSUS_OBSIDIAN_BASE,
      COLOSSUS_OBSIDIAN_RIM,
      { topTaperX: 1.08, topTaperZ: 1.12, metallicSpec: 0.46 },
    );
    transformGeo(browLedge, side * 0.2, 3.16, 0.47, 0.14, side * 0.28, side * 0.18);
    staticParts.push(
      reBakeAfterTransform(browLedge, COLOSSUS_OBSIDIAN_BASE, COLOSSUS_OBSIDIAN_RIM, {
        metallicSpec: 0.46,
      }),
    );

    const cheekPlate = buildChamferedSlabGeo(
      0.22,
      0.24,
      0.16,
      0.03,
      COLOSSUS_DARK_BASE,
      COLOSSUS_DARK_RIM,
      { topTaperX: 1.14, topTaperZ: 1.05, metallicSpec: 0.26 },
    );
    transformGeo(cheekPlate, side * 0.28, 2.74, 0.4, -0.06, side * 0.42, side * -0.08);
    staticParts.push(
      reBakeAfterTransform(cheekPlate, COLOSSUS_DARK_BASE, COLOSSUS_DARK_RIM, {
        metallicSpec: 0.26,
      }),
    );
  }

  // Chiseled monolithic nose ridge & dark carved stone beard/chin seated FLUSH against lower jaw (`y = 2.54, z = 0.34`)
  const noseBridge = buildChamferedSlabGeo(0.11, 0.32, 0.16, 0.024, COLOSSUS_DARK_BASE, COLOSSUS_DARK_RIM, {
    topTaperX: 0.85,
  });
  transformGeo(noseBridge, 0, 2.86, 0.48, -0.08, 0, 0);
  staticParts.push(
    reBakeAfterTransform(noseBridge, COLOSSUS_DARK_BASE, COLOSSUS_DARK_RIM, { metallicSpec: 0.24 }),
  );

  const chinBeard = buildChamferedSlabGeo(0.32, 0.34, 0.24, 0.04, COLOSSUS_DARK_BASE, COLOSSUS_DARK_RIM, {
    topTaperX: 1.22,
  });
  transformGeo(chinBeard, 0, 2.54, 0.34, 0.08, 0, 0);
  staticParts.push(
    reBakeAfterTransform(chinBeard, COLOSSUS_DARK_BASE, COLOSSUS_DARK_RIM, { metallicSpec: 0.24 }),
  );

  // Obsidian volcanic crown crest atop the brow
  const crownCrest = buildFacetedCrystalGeo(
    0.14,
    0.26,
    0.08,
    0.22,
    6,
    COLOSSUS_OBSIDIAN_BASE,
    COLOSSUS_OBSIDIAN_RIM,
    { metallicSpec: 0.54 },
  );
  transformGeo(crownCrest, 0, 3.44, 0.12, 0.15, 0, 0);
  staticParts.push(
    reBakeAfterTransform(crownCrest, COLOSSUS_OBSIDIAN_BASE, COLOSSUS_OBSIDIAN_RIM, {
      metallicSpec: 0.54,
    }),
  );

  // 4. Twin Massive Smooth 13-Sample Curved Dark-Obsidian Ram-Horns (`maxY ~ 3.75m`)
  for (const side of [-1, 1] as const) {
    const hornCtrl: readonly (readonly [number, number, number])[] = [
      [side * 0.42, 3.22, 0.04],
      [side * 0.68, 3.5, -0.04],
      [side * 0.96, 3.68, -0.06],
      [side * 1.18, 3.58, 0.08],
      [side * 1.26, 3.26, 0.3],
      [side * 1.14, 2.96, 0.5],
      [side * 0.94, 2.86, 0.58],
    ];
    const hornPts = sampleCatmullRom3D(hornCtrl, 13);
    const hornRadii: number[] = [];
    for (let i = 0; i < hornPts.length; i++) {
      const u = i / (hornPts.length - 1);
      hornRadii.push(lerp(0.162, 0.02, Math.pow(u, 1.15)));
    }
    const horn = buildCurvedTubeGeo(
      hornPts,
      hornRadii,
      10,
      COLOSSUS_OBSIDIAN_BASE,
      COLOSSUS_OBSIDIAN_RIM,
      { metallicSpec: 0.54 },
    );
    staticParts.push(
      reBakeAfterTransform(horn, COLOSSUS_OBSIDIAN_BASE, COLOSSUS_OBSIDIAN_RIM, {
        metallicSpec: 0.54,
      }),
    );

    // 2 tightly clasped glowing molten-amber band collars oriented along EXACT local horn spine tangents!
    const idxA = 2;
    const tanA: [number, number, number] = [
      hornPts[idxA + 1][0] - hornPts[idxA - 1][0],
      hornPts[idxA + 1][1] - hornPts[idxA - 1][1],
      hornPts[idxA + 1][2] - hornPts[idxA - 1][2],
    ];
    const bandA = buildFacetedRingGeo(0.148, 0.024, 6, 12, [1, 0.92, 0.64], [1, 1, 0.92], {
      decodeSrgb: false,
    });
    transformRingAlongTangent(bandA, hornPts[idxA], tanA);
    veinParts.push(bandA);

    const idxB = 6;
    const tanB: [number, number, number] = [
      hornPts[idxB + 1][0] - hornPts[idxB - 1][0],
      hornPts[idxB + 1][1] - hornPts[idxB - 1][1],
      hornPts[idxB + 1][2] - hornPts[idxB - 1][2],
    ];
    const bandB = buildFacetedRingGeo(0.108, 0.021, 6, 12, [1, 0.92, 0.64], [1, 1, 0.92], {
      decodeSrgb: false,
    });
    transformRingAlongTangent(bandB, hornPts[idxB], tanB);
    veinParts.push(bandB);
  }

  // 5. Flush Surface-Projected Molten-Amber Geometric Fissure Veins & Blazing Furnace Eyes (`<= 1.78` HDR)
  // Every waypoint is projected directly onto `sampleLoftFrontSurfaceZ(colossusTorsoRings, 12, x, y) + 0.015`!
  const projectVeinPt = (x: number, y: number, proud = 0.015): [number, number, number] => [
    x,
    y,
    sampleLoftFrontSurfaceZ(colossusTorsoRings, colossusTorsoSides, x, y) + proud,
  ];

  // Central contoured vertical chest fissure spine hugging the curved basalt chest & waist flush
  const chestSpinePts: [number, number, number][] = [
    projectVeinPt(0, 0.96, 0.015),
    projectVeinPt(0, 1.18, 0.015),
    projectVeinPt(0, 1.42, 0.015),
    projectVeinPt(0, 1.66, 0.015),
    projectVeinPt(0, 1.94, 0.016),
    projectVeinPt(0, 2.18, 0.015),
    projectVeinPt(0, 2.38, 0.015),
  ];
  const chestSpine = buildCurvedTubeGeo(
    chestSpinePts,
    [0.024, 0.028, 0.032, 0.034, 0.036, 0.032, 0.026],
    6,
    [1, 0.92, 0.66],
    [1, 1, 0.94],
    { decodeSrgb: false, aoStrength: 0.04 },
  );
  veinParts.push(chestSpine);

  // Central diamond furnace-heart sigil seated flush onto monolith chest (`surfaceZ + 0.015`)
  const chestCore = buildFacetedCrystalGeo(
    0.15,
    0.2,
    0.2,
    0.056,
    6,
    [1, 0.94, 0.7],
    [1, 1, 0.95],
    { decodeSrgb: false },
  );
  const coreSurfZ = sampleLoftFrontSurfaceZ(colossusTorsoRings, colossusTorsoSides, 0, 1.94);
  transformGeo(chestCore, 0, 1.94, coreSurfZ + 0.015);
  veinParts.push(chestCore);

  // Diagonal geometric chest & flank molten fissure veins densely projected onto torso surface (+2.0cm proud, zero chord dip!)
  for (const side of [-1, 1] as const) {
    const upperVein = buildCurvedTubeGeo(
      [
        projectVeinPt(side * 0.06, 1.95, 0.02),
        projectVeinPt(side * 0.16, 1.98, 0.021),
        projectVeinPt(side * 0.27, 2.01, 0.021),
        projectVeinPt(side * 0.38, 2.04, 0.021),
        projectVeinPt(side * 0.49, 2.07, 0.021),
        projectVeinPt(side * 0.6, 2.11, 0.021),
        projectVeinPt(side * 0.71, 2.16, 0.021),
        projectVeinPt(side * 0.81, 2.21, 0.02),
        projectVeinPt(side * 0.89, 2.18, 0.02),
        projectVeinPt(side * 0.95, 2.12, 0.019),
      ],
      [0.028, 0.03, 0.03, 0.03, 0.03, 0.029, 0.028, 0.027, 0.025, 0.022],
      6,
      [1, 0.92, 0.66],
      [1, 1, 0.94],
      { decodeSrgb: false, aoStrength: 0.04 },
    );
    veinParts.push(upperVein);

    const lowerVein = buildCurvedTubeGeo(
      [
        projectVeinPt(side * 0.06, 1.54, 0.02),
        projectVeinPt(side * 0.16, 1.49, 0.021),
        projectVeinPt(side * 0.26, 1.43, 0.021),
        projectVeinPt(side * 0.36, 1.37, 0.021),
        projectVeinPt(side * 0.46, 1.3, 0.021),
        projectVeinPt(side * 0.55, 1.21, 0.021),
        projectVeinPt(side * 0.63, 1.1, 0.02),
        projectVeinPt(side * 0.7, 0.98, 0.02),
        projectVeinPt(side * 0.75, 0.85, 0.019),
      ],
      [0.026, 0.027, 0.027, 0.027, 0.026, 0.025, 0.024, 0.022, 0.02],
      6,
      [1, 0.92, 0.66],
      [1, 1, 0.94],
      { decodeSrgb: false, aoStrength: 0.04 },
    );
    veinParts.push(lowerVein);

    // Twin deep-set slanted blazing furnace eyes tucked beneath the chiseled obsidian brow overhangs (`y = 3.04m`)
    const furnaceEye = buildChamferedSlabGeo(0.15, 0.062, 0.07, 0.015, [1, 0.95, 0.74], [1, 1, 0.96], {
      decodeSrgb: false,
      aoStrength: 0.04,
    });
    transformGeo(furnaceEye, side * 0.19, 3.04, 0.46, 0, side * 0.26, side * 0.18);
    veinParts.push(furnaceEye);
  }

  // 6. Twin Hovering Runic Basalt Shoulder-Stones (`shoulderL`, `shoulderR`)
  const leftShoulder = buildColossusShoulderGeo(-1);
  const rightShoulder = buildColossusShoulderGeo(1);

  const colossusStatic = enforceGuardianShadeCeiling(
    clampGeoMinY(mergeSculptedGeos(staticParts), 0),
    0.17,
    'y',
    0.895,
  );
  const colossusVeinsAndEyes = mergeSculptedGeos(veinParts);
  // Expanded ground caldera magma-fissure ring clearing the plinth exterior (`1.48..2.12m`) and threading around obsidian spurs!
  const colossusRuneAura = buildPolarDiskGeo(1.48, 2.12, 6, 36, false);

  return {
    colossusStatic,
    colossusVeinsAndEyes,
    colossusShoulderL: leftShoulder.stone,
    colossusShoulderLRunes: leftShoulder.runes,
    colossusShoulderR: rightShoulder.stone,
    colossusShoulderRRunes: rightShoulder.runes,
    colossusRuneAura,
  };
}

// ----------------------------------------------------------------------------
// 4D. Eclipse Owl Totem (`eclipse_owl_totem`, height ~4.10m, minY = 0.000)
// ----------------------------------------------------------------------------

const OWL_SLATE_BASE: RGB = [0.36, 0.37, 0.48];
const OWL_SLATE_RIM: RGB = [0.58, 0.61, 0.78];
const OWL_DARK_BASE: RGB = [0.21, 0.22, 0.33];
const OWL_DARK_RIM: RGB = [0.44, 0.46, 0.63];
const OWL_SILVER_BASE: RGB = [0.64, 0.67, 0.76];
const OWL_SILVER_RIM: RGB = [0.85, 0.88, 0.95];
const OWL_TALON_BASE: RGB = [0.58, 0.54, 0.44];
const OWL_TALON_RIM: RGB = [0.8, 0.76, 0.64];

function buildEclipseOwlGeos(): {
  owlStatic: THREE.BufferGeometry;
  owlEyes: THREE.BufferGeometry;
  owlColumnGlyphs: THREE.BufferGeometry;
  owlMoonHalo: THREE.BufferGeometry;
  owlMoonHaloInlay: THREE.BufferGeometry;
  owlHaloAura: THREE.BufferGeometry;
} {
  const staticParts: THREE.BufferGeometry[] = [];
  const eyeParts: THREE.BufferGeometry[] = [];
  const glyphParts: THREE.BufferGeometry[] = [];

  // 1. Runic Cleft-Moon Column Pedestal (`y = 0.00..1.75m`, minY = 0.000)
  // Step 1 octagonal twilight-slate plinth
  staticParts.push(
    buildFlutedLoftGeo(
      [
        { y: 0.0, rx: 1.44, rz: 1.44, twist: Math.PI / 8 },
        { y: 0.2, rx: 1.38, rz: 1.38, twist: Math.PI / 8 },
        { y: 0.26, rx: 1.26, rz: 1.26, twist: Math.PI / 8 },
      ],
      8,
      0,
      OWL_SLATE_BASE,
      OWL_SLATE_RIM,
      { aoStrength: 0.3, metallicSpec: 0.22 },
    ),
  );
  const baseSilver1 = buildFacetedRingGeo(1.4, 0.032, 6, 8, OWL_SILVER_BASE, OWL_SILVER_RIM, {
    angleOffset: Math.PI / 8,
    metallicSpec: 0.52,
  });
  transformGeo(baseSilver1, 0, 0.19, 0);
  staticParts.push(
    reBakeAfterTransform(baseSilver1, OWL_SILVER_BASE, OWL_SILVER_RIM, { metallicSpec: 0.52 }),
  );

  // Step 2 octagonal plinth
  staticParts.push(
    buildFlutedLoftGeo(
      [
        { y: 0.24, rx: 1.08, rz: 1.08, twist: Math.PI / 8 },
        { y: 0.42, rx: 1.0, rz: 1.0, twist: Math.PI / 8 },
        { y: 0.48, rx: 0.88, rz: 0.88, twist: Math.PI / 8 },
      ],
      8,
      0,
      OWL_DARK_BASE,
      OWL_DARK_RIM,
      { aoStrength: 0.28, metallicSpec: 0.24 },
    ),
  );
  const baseSilver2 = buildFacetedRingGeo(1.02, 0.03, 6, 8, OWL_SILVER_BASE, OWL_SILVER_RIM, {
    angleOffset: Math.PI / 8,
    metallicSpec: 0.52,
  });
  transformGeo(baseSilver2, 0, 0.41, 0);
  staticParts.push(
    reBakeAfterTransform(baseSilver2, OWL_SILVER_BASE, OWL_SILVER_RIM, { metallicSpec: 0.52 }),
  );

  // Tapered runic twilight-slate monolith column (`y = 0.46..1.60m`)
  staticParts.push(
    buildFlutedLoftGeo(
      [
        { y: 0.46, rx: 0.72, rz: 0.72, twist: Math.PI / 8 },
        { y: 0.76, rx: 0.58, rz: 0.58, twist: Math.PI / 8 },
        { y: 1.24, rx: 0.52, rz: 0.52, twist: Math.PI / 8 },
        { y: 1.56, rx: 0.62, rz: 0.62, twist: Math.PI / 8 },
      ],
      8,
      0,
      OWL_SLATE_BASE,
      OWL_SLATE_RIM,
      { aoStrength: 0.28, metallicSpec: 0.24 },
    ),
  );

  // Proud burnished-silver column collar bands framing the lunar glyph panel cleanly (`y = 0.62, 1.50`) without bisecting glyphs!
  for (const ringY of [0.62, 1.5] as const) {
    const r = ringY < 0.8 ? 0.64 : 0.62;
    const band = buildFacetedRingGeo(r, 0.028, 6, 8, OWL_SILVER_BASE, OWL_SILVER_RIM, {
      angleOffset: Math.PI / 8,
      metallicSpec: 0.52,
    });
    transformGeo(band, 0, ringY, 0);
    staticParts.push(
      reBakeAfterTransform(band, OWL_SILVER_BASE, OWL_SILVER_RIM, { metallicSpec: 0.52 }),
    );
  }

  staticParts.push(
    buildFlutedLoftGeo(
      [
        { y: 1.56, rx: 0.62, rz: 0.62, twist: Math.PI / 8 },
        { y: 1.68, rx: 0.76, rz: 0.76, twist: Math.PI / 8 },
        { y: 1.76, rx: 0.68, rz: 0.68, twist: Math.PI / 8 },
      ],
      8,
      0,
      OWL_DARK_BASE,
      OWL_DARK_RIM,
      { aoStrength: 0.24, metallicSpec: 0.26 },
    ),
  );
  const capSilver = buildFacetedRingGeo(0.75, 0.032, 6, 8, OWL_SILVER_BASE, OWL_SILVER_RIM, {
    angleOffset: Math.PI / 8,
    metallicSpec: 0.54,
  });
  transformGeo(capSilver, 0, 1.7, 0);
  staticParts.push(
    reBakeAfterTransform(capSilver, OWL_SILVER_BASE, OWL_SILVER_RIM, { metallicSpec: 0.54 }),
  );

  // Glowing silver-violet vertical lunar glyphs etched on the 4 cardinal column faces
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU;
    const glyphMain = buildChamferedSlabGeo(0.055, 0.68, 0.036, 0.01, [0.92, 0.86, 1.0], [1, 1, 1], {
      decodeSrgb: false,
      aoStrength: 0.05,
    });
    transformGeo(glyphMain, Math.sin(a) * 0.545, 0.74, Math.cos(a) * 0.545, 0, a, 0);
    glyphParts.push(glyphMain);

    const glyphMoon = buildFacetedCrystalGeo(
      0.068,
      0.068,
      0.068,
      0.032,
      6,
      [0.95, 0.9, 1.0],
      [1, 1, 1],
      { decodeSrgb: false },
    );
    transformGeo(glyphMoon, Math.sin(a) * 0.56, 1.32, Math.cos(a) * 0.56, 0, a, 0);
    glyphParts.push(glyphMoon);
  }

  // 2. Perched Nocturnal Owl Guardian (`y = 1.75..3.68m`)
  // Sculpted clutching silver-bronze talons gripping the front edge of the capital
  for (const side of [-1, 1] as const) {
    const ankle = buildSculptedLoft(
      [
        { y: 1.76, rx: 0.1, rz: 0.11 },
        { y: 1.94, rx: 0.13, rz: 0.14 },
      ],
      8,
      OWL_DARK_BASE,
      OWL_DARK_RIM,
      { metallicSpec: 0.24 },
    );
    transformGeo(ankle, side * 0.23, 0, 0.14);
    staticParts.push(
      reBakeAfterTransform(ankle, OWL_DARK_BASE, OWL_DARK_RIM, { metallicSpec: 0.24 }),
    );

    for (let toe = -1; toe <= 1; toe++) {
      const talon = buildCurvedHornGeo(
        0.26,
        0.044,
        toe * 0.06,
        -0.14,
        0.14,
        6,
        6,
        OWL_TALON_BASE,
        OWL_TALON_RIM,
      );
      transformGeo(talon, side * 0.23 + toe * 0.045, 1.82, 0.2, 1.38, toe * 0.25, 0);
      staticParts.push(
        reBakeAfterTransform(talon, OWL_TALON_BASE, OWL_TALON_RIM, { metallicSpec: 0.44 }),
      );
    }
  }

  // Multi-tiered carved twilight-slate owl torso (`y = 1.84..3.04m`)
  const owlTorsoRings: readonly LoftRing[] = [
    { y: 1.84, rx: 0.36, rz: 0.34, zOff: -0.02 },
    { y: 2.1, rx: 0.48, rz: 0.44, zOff: 0.04, frontCrest: 0.05 },
    { y: 2.46, rx: 0.54, rz: 0.46, zOff: 0.05, frontCrest: 0.06, sideFlare: 0.08 },
    { y: 2.8, rx: 0.5, rz: 0.41, zOff: 0.03, frontCrest: 0.04 },
    { y: 3.04, rx: 0.34, rz: 0.31, zOff: 0.02 },
  ];
  staticParts.push(
    buildSculptedLoft(owlTorsoRings, 12, OWL_SLATE_BASE, OWL_SLATE_RIM, {
      aoStrength: 0.26,
      metallicSpec: 0.24,
    }),
  );

  // Layered scalloped chest plumage reliefs seated PROUDLY along the true torso front contour (`z = 0.48..0.58`, zero clipping!)
  const chestTiers: readonly {
    y: number;
    z: number;
    rx: number;
    w: number;
    h: number;
    silver: boolean;
  }[] = [
    { y: 2.88, z: 0.465, rx: -0.06, w: 0.56, h: 0.23, silver: true },
    { y: 2.64, z: 0.505, rx: -0.01, w: 0.62, h: 0.26, silver: false },
    { y: 2.38, z: 0.485, rx: 0.07, w: 0.56, h: 0.26, silver: true },
  ];
  for (let c = 0; c < chestTiers.length; c++) {
    const ct = chestTiers[c];
    const base = ct.silver ? OWL_SILVER_BASE : OWL_DARK_BASE;
    const rim = ct.silver ? OWL_SILVER_RIM : OWL_DARK_RIM;
    const spec = ct.silver ? 0.5 : 0.24;
    const plate = buildCurvedPlateGeo(ct.w, ct.h, 0.12, 0.036, base, rim, {
      taperBot: 0.72,
      flareOut: 0.05,
      notchBot: 0.07,
    });
    transformGeo(plate, 0, ct.y, ct.z, ct.rx, 0, 0);
    staticParts.push(reBakeAfterTransform(plate, base, rim, { metallicSpec: spec }));
  }

  // Sculpted layered curved folded wing feather-blade tiers hugging the owl's flanks (`y = 1.62..2.98m`)
  const owlWingTiers: readonly {
    samples: readonly SweptBladeSample[];
    silver: boolean;
    dark: boolean;
  }[] = [
    // Tier 1: Outer sculpted shoulder covert feather-blade hugging the upper flank
    {
      samples: [
        { x: 0.4, y: 2.94, z: 0.08, halfW: 0.095, halfD: 0.048, ridge: 0.016 },
        { x: 0.58, y: 2.68, z: 0.02, halfW: 0.125, halfD: 0.054, ridge: 0.018 },
        { x: 0.59, y: 2.36, z: -0.1, halfW: 0.105, halfD: 0.046, ridge: 0.014 },
        { x: 0.48, y: 2.06, z: -0.22, halfW: 0.032, halfD: 0.016, ridge: 0.008 },
      ],
      silver: false,
      dark: false,
    },
    // Tier 2: Mid-wing cascading feather-blade curving cleanly down behind the flank
    {
      samples: [
        { x: 0.42, y: 2.82, z: -0.02, halfW: 0.092, halfD: 0.044, ridge: 0.015 },
        { x: 0.6, y: 2.5, z: -0.1, halfW: 0.12, halfD: 0.048, ridge: 0.016 },
        { x: 0.52, y: 2.1, z: -0.24, halfW: 0.095, halfD: 0.038, ridge: 0.012 },
        { x: 0.36, y: 1.78, z: -0.38, halfW: 0.028, halfD: 0.014, ridge: 0.006 },
      ],
      silver: false,
      dark: true,
    },
    // Tier 3: Long primary folded wing pinion sweeping gracefully to tail
    {
      samples: [
        { x: 0.38, y: 2.66, z: -0.12, halfW: 0.088, halfD: 0.042, ridge: 0.014 },
        { x: 0.54, y: 2.28, z: -0.22, halfW: 0.112, halfD: 0.044, ridge: 0.014 },
        { x: 0.42, y: 1.88, z: -0.36, halfW: 0.082, halfD: 0.032, ridge: 0.01 },
        { x: 0.24, y: 1.58, z: -0.48, halfW: 0.024, halfD: 0.012, ridge: 0.006 },
      ],
      silver: false,
      dark: false,
    },
    // Tier 4: Accent silver-edged inner wing covert crest
    {
      samples: [
        { x: 0.36, y: 2.9, z: 0.14, halfW: 0.068, halfD: 0.032, ridge: 0.012 },
        { x: 0.52, y: 2.66, z: 0.1, halfW: 0.078, halfD: 0.034, ridge: 0.012 },
        { x: 0.51, y: 2.38, z: 0.01, halfW: 0.056, halfD: 0.026, ridge: 0.008 },
        { x: 0.42, y: 2.18, z: -0.09, halfW: 0.022, halfD: 0.012, ridge: 0.005 },
      ],
      silver: true,
      dark: false,
    },
  ];

  for (const side of [-1, 1] as const) {
    for (let f = 0; f < owlWingTiers.length; f++) {
      const wt = owlWingTiers[f];
      const base = wt.silver ? OWL_SILVER_BASE : wt.dark ? OWL_DARK_BASE : OWL_SLATE_BASE;
      const rim = wt.silver ? OWL_SILVER_RIM : wt.dark ? OWL_DARK_RIM : OWL_SLATE_RIM;
      const spec = wt.silver ? 0.52 : 0.26;
      const mirrored: SweptBladeSample[] = [];
      for (let k = 0; k < wt.samples.length; k++) {
        const s = wt.samples[k];
        mirrored.push({
          x: s.x * side,
          y: s.y,
          z: s.z,
          halfW: s.halfW,
          halfD: s.halfD,
          ridge: s.ridge,
        });
      }
      const feather = buildSweptBladeGeo(mirrored, base, rim, {
        aoStrength: 0.26,
        metallicSpec: spec,
        rimStrength: 0.46,
      });
      staticParts.push(reBakeAfterTransform(feather, base, rim, { metallicSpec: spec }));
    }

    // Subtle burnished-silver sculpted wing-shoulder quill rib tracing the outer folded arc
    const wingQuill = buildCurvedTubeGeo(
      [
        [side * 0.4, 2.94, 0.14],
        [side * 0.61, 2.66, 0.05],
        [side * 0.61, 2.3, -0.11],
        [side * 0.46, 1.94, -0.28],
        [side * 0.28, 1.66, -0.44],
      ],
      [0.022, 0.024, 0.022, 0.018, 0.01],
      6,
      OWL_SILVER_BASE,
      OWL_SILVER_RIM,
      { metallicSpec: 0.54 },
    );
    staticParts.push(
      reBakeAfterTransform(wingQuill, OWL_SILVER_BASE, OWL_SILVER_RIM, { metallicSpec: 0.54 }),
    );
  }

  // Carved fan tail feathers draping cleanly behind the column capital (`y = 1.44..1.92m`)
  for (let t = -1; t <= 1; t++) {
    const tail = buildSweptBladeGeo(
      [
        { x: t * 0.12, y: 1.94, z: -0.34, halfW: 0.095, halfD: 0.036, ridge: 0.012 },
        { x: t * 0.18, y: 1.68, z: -0.46, halfW: 0.105, halfD: 0.034, ridge: 0.012 },
        { x: t * 0.2, y: 1.44, z: -0.54, halfW: 0.035, halfD: 0.016, ridge: 0.006 },
      ],
      OWL_DARK_BASE,
      OWL_DARK_RIM,
      { metallicSpec: 0.24 },
    );
    staticParts.push(reBakeAfterTransform(tail, OWL_DARK_BASE, OWL_DARK_RIM, { metallicSpec: 0.24 }));
  }

  // 3. Nocturnal Owl Head (slightly flattened facial plane so discs, eyes & beak sit 100% proud with zero slicing!)
  staticParts.push(
    buildSculptedLoft(
      [
        { y: 2.96, rx: 0.32, rz: 0.28, zOff: 0.02 },
        { y: 3.14, rx: 0.4, rz: 0.32, zOff: 0.02, frontCrest: 0.015 },
        { y: 3.34, rx: 0.39, rz: 0.31, zOff: 0.01, frontCrest: 0.015 },
        { y: 3.48, rx: 0.26, rz: 0.23, zOff: -0.01 },
      ],
      12,
      OWL_SLATE_BASE,
      OWL_SLATE_RIM,
      { aoStrength: 0.22, metallicSpec: 0.26 },
    ),
  );

  // Twin burnished-silver eye-disc brow rings, horned ear-tufts & flush-hugging brow trims (`y = 3.24..3.72m`)
  for (const side of [-1, 1] as const) {
    // Facial disc silver brow ring seated cleanly proud (`z = 0.39`) on the facial plane
    const discRing = buildFacetedRingGeo(0.132, 0.022, 6, 12, OWL_SILVER_BASE, OWL_SILVER_RIM, {
      yScale: 1.15,
      metallicSpec: 0.54,
    });
    transformGeo(discRing, side * 0.155, 3.24, 0.39, Math.PI * 0.5, side * 0.18, 0);
    staticParts.push(
      reBakeAfterTransform(discRing, OWL_SILVER_BASE, OWL_SILVER_RIM, { metallicSpec: 0.54 }),
    );

    // Sweeping horned ear-tuft crest in twilight slate
    const earBaseX = side * 0.18;
    const earBaseY = 3.34;
    const earBaseZ = 0.19;
    const earLen = 0.38;
    const earBaseR = 0.088;
    const earCurveX = side * 0.23;
    const earCurveY = 0.04;
    const earCurveZ = -0.1;
    const earTuft = buildCurvedHornGeo(
      earLen,
      earBaseR,
      earCurveX,
      earCurveY,
      earCurveZ,
      7,
      6,
      OWL_DARK_BASE,
      OWL_DARK_RIM,
    );
    transformGeo(earTuft, earBaseX, earBaseY, earBaseZ);
    staticParts.push(
      reBakeAfterTransform(earTuft, OWL_DARK_BASE, OWL_DARK_RIM, { metallicSpec: 0.28 }),
    );

    // Burnished-silver brow plume trim hugging the EXACT front ridge curve of `earTuft` (zero floating antennae!)
    const earFrontPt = (u: number): [number, number, number] => {
      const u2 = u * u;
      const rad = Math.max(0.005, earBaseR * Math.pow(1 - u, 1.25));
      return [
        earBaseX + earCurveX * Math.pow(u, 1.35),
        earBaseY + u * earLen + earCurveY * u2,
        earBaseZ + earCurveZ * Math.sin(u * Math.PI * 0.72) + earCurveZ * 0.35 * u2 + rad * 0.78,
      ];
    };
    const browTrim = buildCurvedTubeGeo(
      [
        [side * 0.055, 3.33, 0.37],
        [side * 0.145, 3.36, 0.32],
        earFrontPt(0.18),
        earFrontPt(0.48),
        earFrontPt(0.78),
        earFrontPt(0.98),
      ],
      [0.018, 0.022, 0.022, 0.02, 0.015, 0.009],
      6,
      OWL_SILVER_BASE,
      OWL_SILVER_RIM,
      { metallicSpec: 0.54 },
    );
    staticParts.push(
      reBakeAfterTransform(browTrim, OWL_SILVER_BASE, OWL_SILVER_RIM, { metallicSpec: 0.54 }),
    );

    // Large luminous violet-gold faceted owl eye seated cleanly proud (`z = 0.41`) inside silver disc
    const eyeMesh = buildFacetedCrystalGeo(
      0.088,
      0.088,
      0.088,
      0.055,
      8,
      [1.0, 0.92, 0.85],
      [1.0, 1.0, 1.0],
      { decodeSrgb: false },
    );
    transformGeo(eyeMesh, side * 0.155, 3.24, 0.41, 0, side * 0.18, 0);
    eyeParts.push(eyeMesh);
  }

  // Sculpted hooked burnished-silver raptor beak seated cleanly proud (`z = 0.41..0.56`)
  const beak = buildCurvedHornGeo(0.21, 0.068, 0, -0.095, 0.15, 6, 6, OWL_SILVER_BASE, OWL_SILVER_RIM);
  transformGeo(beak, 0, 3.23, 0.41, 1.48, 0, 0);
  staticParts.push(
    reBakeAfterTransform(beak, OWL_SILVER_BASE, OWL_SILVER_RIM, { metallicSpec: 0.54 }),
  );

  // 4. Slowly Rotating Bold Tapered Crescent-Moon Halo (~226 deg arc framing the owl's crown with generous Z separation!)
  const haloParts: THREE.BufferGeometry[] = [];
  const startA = -Math.PI * 0.13;
  const endA = Math.PI * 1.13;
  haloParts.push(
    buildCrescentArcGeo(0.72, 0.115, 0.042, startA, endA, 34, OWL_SILVER_BASE, OWL_SILVER_RIM, {
      metallicSpec: 0.56,
      outerOffset: 0.022,
    }),
  );
  // 3 sculpted burnished-silver orbiting star-studs floating cleanly inside the open crescent mouth & flanking tips
  const starDefs: readonly { ang: number; rad: number; scale: number }[] = [
    { ang: -Math.PI * 0.5, rad: 0.7, scale: 1.1 }, // Polar star floating in open crescent mouth
    { ang: -Math.PI * 0.26, rad: 0.74, scale: 0.82 }, // Right crescent-horn companion star
    { ang: Math.PI * 1.26, rad: 0.74, scale: 0.82 }, // Left crescent-horn companion star
  ];
  for (let s = 0; s < starDefs.length; s++) {
    const sd = starDefs[s];
    const stud = buildFacetedCrystalGeo(
      0.048 * sd.scale,
      0.068 * sd.scale,
      0.068 * sd.scale,
      0.038 * sd.scale,
      6,
      OWL_SILVER_BASE,
      OWL_SILVER_RIM,
      { metallicSpec: 0.56 },
    );
    transformGeo(
      stud,
      Math.cos(sd.ang) * sd.rad,
      Math.sin(sd.ang) * sd.rad,
      0,
      0,
      0,
      sd.ang - Math.PI * 0.5,
    );
    haloParts.push(
      reBakeAfterTransform(stud, OWL_SILVER_BASE, OWL_SILVER_RIM, { metallicSpec: 0.56 }),
    );
  }
  const owlMoonHalo = enforceGuardianShadeCeiling(
    mergeSculptedGeos(haloParts),
    0.23,
    'xy',
    0.895,
  );

  // Violet-silver glowing inner crescent inlay band hugging the inner concave edge of the moon belly
  const owlMoonHaloInlay = buildCrescentArcGeo(
    0.645,
    0.03,
    0.046,
    startA + 0.16,
    endA - 0.16,
    28,
    [0.94, 0.88, 1.0],
    [1.0, 1.0, 1.0],
    { decodeSrgb: false, metallicSpec: 0.3 },
  );

  const owlStatic = enforceGuardianShadeCeiling(
    clampGeoMinY(mergeSculptedGeos(staticParts), 0),
    0.23,
    'y',
    0.895,
  );
  const owlEyes = mergeSculptedGeos(eyeParts);
  const owlColumnGlyphs = mergeSculptedGeos(glyphParts);
  const owlHaloAura = buildPolarDiskGeo(0.38, 0.88, 6, 36, true);

  return {
    owlStatic,
    owlEyes,
    owlColumnGlyphs,
    owlMoonHalo,
    owlMoonHaloInlay,
    owlHaloAura,
  };
}

function buildAllSharedStatueGeos(): SharedStatueGeos {
  const knight = buildSentinelKnightGeos();
  const seraph = buildSeraphWatcherGeos();
  const colossus = buildBasaltColossusGeos();
  const owl = buildEclipseOwlGeos();

  return {
    ...knight,
    ...seraph,
    ...colossus,
    ...owl,
  };
}

// ============================================================================
// 5. Pooled Guardian Statue Slot & `GuardianStatuesView` Class
// ============================================================================

interface StatueSlot {
  active: boolean;
  id: string;
  kindIdx: number;
  x: number;
  y: number;
  z: number;
  yaw: number;
  scale: number;
  seed: number;
  explicitResonance: number;
  resonanceFactor: number;
  phaseA: number;
  phaseB: number;
  phaseC: number;

  root: THREE.Group;
  kindRoots: readonly [THREE.Group, THREE.Group, THREE.Group, THREE.Group];

  // Kind 0: Sentinel Knight Statue
  knightDustPivot: THREE.Group;
  knightMotes: readonly THREE.Mesh[];
  knightVisorMat: THREE.MeshBasicMaterial;
  knightRuneMat: THREE.MeshBasicMaterial;
  knightMoteMat: THREE.MeshBasicMaterial;
  knightWardMat: THREE.ShaderMaterial;

  // Kind 1: Seraph Watcher Statue
  seraphOrbPivot: THREE.Group;
  seraphHaloPivot: THREE.Group;
  seraphOrbMat: THREE.MeshBasicMaterial;
  seraphEyeMat: THREE.MeshBasicMaterial;
  seraphOrbAuraMat: THREE.ShaderMaterial;

  // Kind 2: Basalt Colossus Idol
  colossusShoulderL: THREE.Group;
  colossusShoulderR: THREE.Group;
  colossusVeinMat: THREE.MeshBasicMaterial;
  colossusRuneAuraMat: THREE.ShaderMaterial;

  // Kind 3: Eclipse Owl Totem
  owlMoonHaloPivot: THREE.Group;
  owlEyeMat: THREE.MeshBasicMaterial;
  owlGlyphMat: THREE.MeshBasicMaterial;
  owlHaloInlayMat: THREE.MeshBasicMaterial;
  owlHaloAuraMat: THREE.ShaderMaterial;
}

export class GuardianStatuesView {
  readonly group: THREE.Group;

  private readonly maxStatues: number;
  private readonly sharedGeos: SharedStatueGeos;
  private readonly sharedStaticMat: THREE.MeshBasicMaterial;
  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];
  private readonly slots: StatueSlot[] = [];
  private readonly slotMatched: Uint8Array;
  private readonly activeIdsBuf: string[] = [];
  private _activeCount = 0;
  private lastTime = 0;
  private disposed = false;

  get root(): THREE.Group {
    return this.group;
  }

  constructor(
    scene?: THREE.Scene | GuardianStatuesViewOptions,
    opts?: GuardianStatuesViewOptions,
  ) {
    let targetScene: THREE.Scene | null = null;
    let resolvedOpts: GuardianStatuesViewOptions | undefined = opts;

    if (scene && typeof (scene as THREE.Scene).add === 'function') {
      targetScene = scene as THREE.Scene;
    } else if (scene && typeof scene === 'object') {
      resolvedOpts = scene as GuardianStatuesViewOptions;
    }

    const rawMax = resolvedOpts?.maxStatues;
    this.maxStatues =
      typeof rawMax === 'number' && Number.isFinite(rawMax) ? clamp(Math.floor(rawMax), 0, 64) : 16;

    this.group = new THREE.Group();
    this.group.name = 'GuardianStatuesView';
    if (targetScene) {
      targetScene.add(this.group);
    }

    this.sharedGeos = buildAllSharedStatueGeos();
    this.registerSharedGeometries();

    this.sharedStaticMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        blending: THREE.NormalBlending,
      }),
    );

    this.slotMatched = new Uint8Array(this.maxStatues);
    for (let i = 0; i < this.maxStatues; i++) {
      const slot = this.createSlot(i);
      this.slots.push(slot);
      this.group.add(slot.root);
    }
  }

  private trackGeo<T extends THREE.BufferGeometry>(geo: T): T {
    this.geometries.push(geo);
    return geo;
  }

  private trackMat<T extends THREE.Material>(mat: T): T {
    this.materials.push(mat);
    return mat;
  }

  private registerSharedGeometries(): void {
    const g = this.sharedGeos;
    this.trackGeo(g.knightStatic);
    this.trackGeo(g.knightVisorAndEmbers);
    this.trackGeo(g.knightPlinthRunes);
    this.trackGeo(g.knightDustMote);
    this.trackGeo(g.knightWardAura);

    this.trackGeo(g.seraphStatic);
    this.trackGeo(g.seraphOrb);
    this.trackGeo(g.seraphMicroHalo);
    this.trackGeo(g.seraphOrbAura);
    this.trackGeo(g.seraphEyeGlints);

    this.trackGeo(g.colossusStatic);
    this.trackGeo(g.colossusVeinsAndEyes);
    this.trackGeo(g.colossusShoulderL);
    this.trackGeo(g.colossusShoulderLRunes);
    this.trackGeo(g.colossusShoulderR);
    this.trackGeo(g.colossusShoulderRRunes);
    this.trackGeo(g.colossusRuneAura);

    this.trackGeo(g.owlStatic);
    this.trackGeo(g.owlEyes);
    this.trackGeo(g.owlColumnGlyphs);
    this.trackGeo(g.owlMoonHalo);
    this.trackGeo(g.owlMoonHaloInlay);
    this.trackGeo(g.owlHaloAura);
  }

  private createSlot(index: number): StatueSlot {
    const g = this.sharedGeos;
    const root = new THREE.Group();
    root.name = `guardianStatueSlot_${index}`;
    root.visible = false;

    // ------------------------------------------------------------------------
    // Kind 0: Sentinel Knight Statue (`sentinel_knight`)
    // ------------------------------------------------------------------------
    const knightRoot = new THREE.Group();
    knightRoot.name = 'sentinel_knight';
    knightRoot.visible = false;

    const knightStaticMesh = new THREE.Mesh(g.knightStatic, this.sharedStaticMat);
    knightStaticMesh.name = 'knightStatic';
    knightStaticMesh.frustumCulled = false;
    knightRoot.add(knightStaticMesh);

    const knightVisorMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        color: new THREE.Color(1.0, 0.72, 0.24),
        toneMapped: false,
        blending: THREE.NormalBlending,
      }),
    );
    const knightVisorMesh = new THREE.Mesh(g.knightVisorAndEmbers, knightVisorMat);
    knightVisorMesh.name = 'knightVisor';
    knightVisorMesh.frustumCulled = false;
    knightRoot.add(knightVisorMesh);

    const knightRuneMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        color: new THREE.Color(0.92, 0.66, 0.2),
        toneMapped: false,
        blending: THREE.NormalBlending,
      }),
    );
    const knightRuneMesh = new THREE.Mesh(g.knightPlinthRunes, knightRuneMat);
    knightRuneMesh.name = 'knightRunes';
    knightRuneMesh.frustumCulled = false;
    knightRoot.add(knightRuneMesh);

    const knightMoteMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        color: new THREE.Color(1.0, 0.82, 0.32),
        toneMapped: false,
        blending: THREE.NormalBlending,
      }),
    );
    const knightDustPivot = new THREE.Group();
    knightDustPivot.name = 'knightDustPivot';
    knightDustPivot.position.set(0, 1.65, 0.44);
    const knightMotes: THREE.Mesh[] = [];
    for (let m = 0; m < KNIGHT_MOTE_COUNT; m++) {
      const a = (m / KNIGHT_MOTE_COUNT) * TAU;
      const mote = new THREE.Mesh(g.knightDustMote, knightMoteMat);
      mote.name = `knightMote_${m}`;
      mote.position.set(Math.cos(a) * 0.44, (m - 2.5) * 0.22, Math.sin(a) * 0.44);
      mote.frustumCulled = false;
      knightDustPivot.add(mote);
      knightMotes.push(mote);
    }
    knightRoot.add(knightDustPivot);

    const knightWardMat = this.trackMat(
      new THREE.ShaderMaterial({
        vertexShader: GUARDIAN_DISK_VERT,
        fragmentShader: KNIGHT_WARD_FRAG,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        toneMapped: false,
        blending: THREE.NormalBlending,
        uniforms: {
          uTime: { value: 0 },
          uPhase: { value: 0 },
          uResonance: { value: 0 },
          uWaveAmp: { value: 0.0 },
          uBronzeGold: { value: new THREE.Color(1.42, 0.92, 0.28) },
          uEmberGold: { value: new THREE.Color(1.78, 1.34, 0.42) },
        },
      }),
    );
    const knightWardMesh = new THREE.Mesh(g.knightWardAura, knightWardMat);
    knightWardMesh.name = 'knightWardAura';
    knightWardMesh.position.set(0, 0.728, 0);
    knightWardMesh.renderOrder = 2;
    knightWardMesh.frustumCulled = false;
    knightRoot.add(knightWardMesh);

    root.add(knightRoot);

    // ------------------------------------------------------------------------
    // Kind 1: Seraph Watcher Statue (`seraph_watcher`)
    // ------------------------------------------------------------------------
    const seraphRoot = new THREE.Group();
    seraphRoot.name = 'seraph_watcher';
    seraphRoot.visible = false;

    const seraphStaticMesh = new THREE.Mesh(g.seraphStatic, this.sharedStaticMat);
    seraphStaticMesh.name = 'seraphStatic';
    seraphStaticMesh.frustumCulled = false;
    seraphRoot.add(seraphStaticMesh);

    const seraphEyeMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        color: new THREE.Color(0.32, 0.92, 1.05),
        toneMapped: false,
        blending: THREE.NormalBlending,
      }),
    );
    const seraphEyeMesh = new THREE.Mesh(g.seraphEyeGlints, seraphEyeMat);
    seraphEyeMesh.name = 'seraphEyeGlints';
    seraphEyeMesh.frustumCulled = false;
    seraphRoot.add(seraphEyeMesh);

    const seraphOrbMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        color: new THREE.Color(0.34, 0.96, 1.1),
        toneMapped: false,
        blending: THREE.NormalBlending,
      }),
    );
    const seraphOrbPivot = new THREE.Group();
    seraphOrbPivot.name = 'orbPivot';
    seraphOrbPivot.position.set(0, 2.5, 0.46);
    const seraphOrbMesh = new THREE.Mesh(g.seraphOrb, seraphOrbMat);
    seraphOrbMesh.name = 'seraphStarlightOrb';
    seraphOrbMesh.frustumCulled = false;
    seraphOrbPivot.add(seraphOrbMesh);

    const seraphHaloPivot = new THREE.Group();
    seraphHaloPivot.name = 'seraphHaloPivot';
    const seraphMicroHaloMesh = new THREE.Mesh(g.seraphMicroHalo, this.sharedStaticMat);
    seraphMicroHaloMesh.name = 'seraphMicroHalo';
    seraphMicroHaloMesh.frustumCulled = false;
    seraphHaloPivot.add(seraphMicroHaloMesh);
    seraphOrbPivot.add(seraphHaloPivot);

    const seraphOrbAuraMat = this.trackMat(
      new THREE.ShaderMaterial({
        vertexShader: GUARDIAN_DISK_VERT,
        fragmentShader: SERAPH_ORB_AURA_FRAG,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        toneMapped: false,
        blending: THREE.NormalBlending,
        uniforms: {
          uTime: { value: 0 },
          uPhase: { value: 0 },
          uResonance: { value: 0 },
          uWaveAmp: { value: 0.0 },
          uAzureCore: { value: new THREE.Color(0.36, 1.32, 1.78) },
          uStarCyan: { value: new THREE.Color(0.92, 1.66, 1.78) },
        },
      }),
    );
    const seraphOrbAuraMesh = new THREE.Mesh(g.seraphOrbAura, seraphOrbAuraMat);
    seraphOrbAuraMesh.name = 'seraphOrbAura';
    seraphOrbAuraMesh.renderOrder = 2;
    seraphOrbAuraMesh.frustumCulled = false;
    seraphOrbPivot.add(seraphOrbAuraMesh);

    seraphRoot.add(seraphOrbPivot);
    root.add(seraphRoot);

    // ------------------------------------------------------------------------
    // Kind 2: Basalt Colossus Idol (`basalt_colossus_idol`)
    // ------------------------------------------------------------------------
    const colossusRoot = new THREE.Group();
    colossusRoot.name = 'basalt_colossus_idol';
    colossusRoot.visible = false;

    const colossusStaticMesh = new THREE.Mesh(g.colossusStatic, this.sharedStaticMat);
    colossusStaticMesh.name = 'colossusStatic';
    colossusStaticMesh.frustumCulled = false;
    colossusRoot.add(colossusStaticMesh);

    const colossusVeinMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        color: new THREE.Color(1.02, 0.46, 0.1),
        toneMapped: false,
        blending: THREE.NormalBlending,
      }),
    );
    const colossusVeinsMesh = new THREE.Mesh(g.colossusVeinsAndEyes, colossusVeinMat);
    colossusVeinsMesh.name = 'colossusVeins';
    colossusVeinsMesh.frustumCulled = false;
    colossusRoot.add(colossusVeinsMesh);

    const colossusShoulderL = new THREE.Group();
    colossusShoulderL.name = 'shoulderL';
    colossusShoulderL.position.set(-1.18, 2.25, 0.02);
    const shLStone = new THREE.Mesh(g.colossusShoulderL, this.sharedStaticMat);
    shLStone.name = 'shoulderLStone';
    shLStone.frustumCulled = false;
    const shLRunes = new THREE.Mesh(g.colossusShoulderLRunes, colossusVeinMat);
    shLRunes.name = 'shoulderLRunes';
    shLRunes.frustumCulled = false;
    colossusShoulderL.add(shLStone, shLRunes);
    colossusRoot.add(colossusShoulderL);

    const colossusShoulderR = new THREE.Group();
    colossusShoulderR.name = 'shoulderR';
    colossusShoulderR.position.set(1.18, 2.25, 0.02);
    const shRStone = new THREE.Mesh(g.colossusShoulderR, this.sharedStaticMat);
    shRStone.name = 'shoulderRStone';
    shRStone.frustumCulled = false;
    const shRRunes = new THREE.Mesh(g.colossusShoulderRRunes, colossusVeinMat);
    shRRunes.name = 'shoulderRRunes';
    shRRunes.frustumCulled = false;
    colossusShoulderR.add(shRStone, shRRunes);
    colossusRoot.add(colossusShoulderR);

    const colossusRuneAuraMat = this.trackMat(
      new THREE.ShaderMaterial({
        vertexShader: GUARDIAN_DISK_VERT,
        fragmentShader: COLOSSUS_RUNE_FRAG,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        toneMapped: false,
        blending: THREE.NormalBlending,
        uniforms: {
          uTime: { value: 0 },
          uPhase: { value: 0 },
          uResonance: { value: 0 },
          uWaveAmp: { value: 0.0 },
          uMagmaDeep: { value: new THREE.Color(1.48, 0.42, 0.08) },
          uMoltenAmber: { value: new THREE.Color(1.78, 0.96, 0.2) },
        },
      }),
    );
    const colossusRuneAuraMesh = new THREE.Mesh(g.colossusRuneAura, colossusRuneAuraMat);
    colossusRuneAuraMesh.name = 'colossusRuneAura';
    colossusRuneAuraMesh.position.set(0, 0.018, 0);
    colossusRuneAuraMesh.renderOrder = 2;
    colossusRuneAuraMesh.frustumCulled = false;
    colossusRoot.add(colossusRuneAuraMesh);

    root.add(colossusRoot);

    // ------------------------------------------------------------------------
    // Kind 3: Eclipse Owl Totem (`eclipse_owl_totem`)
    // ------------------------------------------------------------------------
    const owlRoot = new THREE.Group();
    owlRoot.name = 'eclipse_owl_totem';
    owlRoot.visible = false;

    const owlStaticMesh = new THREE.Mesh(g.owlStatic, this.sharedStaticMat);
    owlStaticMesh.name = 'owlStatic';
    owlStaticMesh.frustumCulled = false;
    owlRoot.add(owlStaticMesh);

    const owlEyeMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        color: new THREE.Color(1.0, 0.78, 0.56),
        toneMapped: false,
        blending: THREE.NormalBlending,
      }),
    );
    const owlEyesMesh = new THREE.Mesh(g.owlEyes, owlEyeMat);
    owlEyesMesh.name = 'owlEyes';
    owlEyesMesh.frustumCulled = false;
    owlRoot.add(owlEyesMesh);

    const owlGlyphMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        color: new THREE.Color(0.76, 0.68, 1.02),
        toneMapped: false,
        blending: THREE.NormalBlending,
      }),
    );
    const owlGlyphsMesh = new THREE.Mesh(g.owlColumnGlyphs, owlGlyphMat);
    owlGlyphsMesh.name = 'owlGlyphs';
    owlGlyphsMesh.frustumCulled = false;
    owlRoot.add(owlGlyphsMesh);

    const owlHaloInlayMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        color: new THREE.Color(0.84, 0.72, 1.06),
        toneMapped: false,
        blending: THREE.NormalBlending,
      }),
    );
    const owlMoonHaloPivot = new THREE.Group();
    owlMoonHaloPivot.name = 'moonHaloPivot';
    owlMoonHaloPivot.position.set(0, 3.36, -0.56);
    const owlHaloRingMesh = new THREE.Mesh(g.owlMoonHalo, this.sharedStaticMat);
    owlHaloRingMesh.name = 'owlMoonHaloRing';
    owlHaloRingMesh.frustumCulled = false;
    const owlHaloInlayMesh = new THREE.Mesh(g.owlMoonHaloInlay, owlHaloInlayMat);
    owlHaloInlayMesh.name = 'owlMoonHaloInlay';
    owlHaloInlayMesh.frustumCulled = false;
    owlMoonHaloPivot.add(owlHaloRingMesh, owlHaloInlayMesh);

    const owlHaloAuraMat = this.trackMat(
      new THREE.ShaderMaterial({
        vertexShader: GUARDIAN_DISK_VERT,
        fragmentShader: ECLIPSE_HALO_FRAG,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        toneMapped: false,
        blending: THREE.NormalBlending,
        uniforms: {
          uTime: { value: 0 },
          uPhase: { value: 0 },
          uResonance: { value: 0 },
          uWaveAmp: { value: 0.0 },
          uMoonSilver: { value: new THREE.Color(1.42, 1.48, 1.78) },
          uVioletGlow: { value: new THREE.Color(1.18, 0.78, 1.74) },
        },
      }),
    );
    const owlHaloAuraMesh = new THREE.Mesh(g.owlHaloAura, owlHaloAuraMat);
    owlHaloAuraMesh.name = 'eclipseHaloAura';
    owlHaloAuraMesh.position.set(0, 0, -0.04);
    owlHaloAuraMesh.renderOrder = 2;
    owlHaloAuraMesh.frustumCulled = false;
    owlMoonHaloPivot.add(owlHaloAuraMesh);

    owlRoot.add(owlMoonHaloPivot);
    root.add(owlRoot);

    return {
      active: false,
      id: '',
      kindIdx: -1,
      x: 0,
      y: 0,
      z: 0,
      yaw: 0,
      scale: 1,
      seed: 0,
      explicitResonance: 0,
      resonanceFactor: 0,
      phaseA: 0,
      phaseB: 0,
      phaseC: 0,
      root,
      kindRoots: [knightRoot, seraphRoot, colossusRoot, owlRoot],
      knightDustPivot,
      knightMotes,
      knightVisorMat,
      knightRuneMat,
      knightMoteMat,
      knightWardMat,
      seraphOrbPivot,
      seraphHaloPivot,
      seraphOrbMat,
      seraphEyeMat,
      seraphOrbAuraMat,
      colossusShoulderL,
      colossusShoulderR,
      colossusVeinMat,
      colossusRuneAuraMat,
      owlMoonHaloPivot,
      owlEyeMat,
      owlGlyphMat,
      owlHaloInlayMat,
      owlHaloAuraMat,
    };
  }

  private computeLiveResonanceFactor(
    slot: StatueSlot,
    hasPlayerPos: boolean,
    px: number,
    hasPy: boolean,
    py: number,
    pz: number,
  ): number {
    let prox = 0;
    if (hasPlayerPos) {
      const dx = px - slot.x;
      const dy = hasPy ? py - slot.y : 0;
      const dz = pz - slot.z;
      const dist = Math.hypot(dx, dy, dz);
      if (dist < GUARDIAN_PROXIMITY_RADIUS) {
        prox = smoothstep(GUARDIAN_PROXIMITY_RADIUS, 1.2, dist);
      }
    }
    return clamp(Math.max(slot.explicitResonance, prox), 0, 1);
  }

  private bindSlot(slot: StatueSlot, entry: GuardianStatueEntry, kindIdx: number): void {
    const kind = GUARDIAN_STATUE_KINDS[kindIdx];
    const spec = GUARDIAN_STATUE_SPECS[kind];

    const safeX = Number.isFinite(entry.x) ? entry.x : 0;
    const safeY = Number.isFinite(entry.y) ? entry.y : 0;
    const safeZ = Number.isFinite(entry.z) ? entry.z : 0;
    const safeYaw = typeof entry.yaw === 'number' && Number.isFinite(entry.yaw) ? entry.yaw : 0;
    const safeScale =
      typeof entry.scale === 'number' && Number.isFinite(entry.scale) && entry.scale > 0
        ? clamp(entry.scale, 0.05, 8.0)
        : spec.defaultScale;
    const safeSeed =
      typeof entry.seed === 'number' && Number.isFinite(entry.seed)
        ? entry.seed
        : hashIdToUnitSeed(entry.id);
    const safeRes =
      typeof entry.resonance === 'number' && Number.isFinite(entry.resonance)
        ? clamp(entry.resonance, 0, 1)
        : 0;

    const changedKindOrId = !slot.active || slot.id !== entry.id || slot.kindIdx !== kindIdx;

    slot.active = true;
    slot.id = entry.id;
    slot.kindIdx = kindIdx;
    slot.x = safeX;
    slot.y = safeY;
    slot.z = safeZ;
    slot.yaw = safeYaw;
    slot.scale = safeScale;
    slot.seed = safeSeed;
    slot.explicitResonance = safeRes;

    slot.root.position.set(safeX, safeY, safeZ);
    slot.root.rotation.set(0, safeYaw, 0);
    slot.root.scale.set(safeScale, safeScale, safeScale);
    slot.root.visible = true;

    for (let k = 0; k < 4; k++) {
      slot.kindRoots[k].visible = k === kindIdx;
    }

    if (changedKindOrId) {
      const basePhase = safeSeed * TAU;
      slot.phaseA = basePhase * 0.6;
      slot.phaseB = -basePhase * 0.85;
      slot.phaseC = basePhase * 1.15;
      slot.resonanceFactor = safeRes;

      slot.knightWardMat.uniforms.uPhase.value = basePhase;
      slot.seraphOrbAuraMat.uniforms.uPhase.value = basePhase;
      slot.colossusRuneAuraMat.uniforms.uPhase.value = basePhase;
      slot.owlHaloAuraMat.uniforms.uPhase.value = basePhase;
    }
  }

  private rebuildActiveIds(): void {
    this.activeIdsBuf.length = 0;
    let count = 0;
    for (let i = 0; i < this.slots.length; i++) {
      const slot = this.slots[i];
      if (slot.active) {
        this.activeIdsBuf.push(slot.id);
        count++;
      }
    }
    this._activeCount = count;
  }

  private findSlotById(id: string): number {
    for (let i = 0; i < this.slots.length; i++) {
      const slot = this.slots[i];
      if (slot.active && slot.id === id) return i;
    }
    return -1;
  }

  private findFreeSlot(): number {
    for (let i = 0; i < this.slots.length; i++) {
      if (!this.slots[i].active) return i;
    }
    return -1;
  }

  setStatue(entry: GuardianStatueEntry): void {
    if (this.disposed || !entry || typeof entry !== 'object') return;
    if (typeof entry.id !== 'string' || entry.id.length === 0) return;
    const kindIdx = resolveKindIndex(entry.kind);
    if (kindIdx < 0) return;

    let idx = this.findSlotById(entry.id);
    if (idx < 0) {
      idx = this.findFreeSlot();
      if (idx < 0) return;
    }

    const slot = this.slots[idx];
    this.bindSlot(slot, entry, kindIdx);
    slot.resonanceFactor = slot.explicitResonance;
    this.rebuildActiveIds();
    this.animateSlot(slot, 0, this.lastTime);
  }

  removeStatue(id: string): boolean {
    if (this.disposed || typeof id !== 'string' || id.length === 0) return false;
    const idx = this.findSlotById(id);
    if (idx < 0) return false;

    const slot = this.slots[idx];
    slot.active = false;
    slot.id = '';
    slot.kindIdx = -1;
    slot.resonanceFactor = 0;
    slot.root.visible = false;
    for (let k = 0; k < 4; k++) {
      slot.kindRoots[k].visible = false;
    }
    this.rebuildActiveIds();
    return true;
  }

  syncStatues(
    entries: readonly GuardianStatueEntry[],
    dt: number,
    time: number,
    px?: number,
    py?: number,
    pz?: number,
  ): void {
    if (this.disposed) return;

    this.slotMatched.fill(0);

    if (entries && typeof entries.length === 'number') {
      // Pass 1: match & update already-active IDs in place (zero alloc)
      for (let e = 0; e < entries.length; e++) {
        const entry = entries[e];
        if (!entry || typeof entry !== 'object') continue;
        if (typeof entry.id !== 'string' || entry.id.length === 0) continue;
        const kindIdx = resolveKindIndex(entry.kind);
        if (kindIdx < 0) continue;

        const existingIdx = this.findSlotById(entry.id);
        if (existingIdx >= 0) {
          this.slotMatched[existingIdx] = 1;
          this.bindSlot(this.slots[existingIdx], entry, kindIdx);
        }
      }

      // Pass 2: release unmatched stale slots
      for (let i = 0; i < this.slots.length; i++) {
        if (this.slots[i].active && this.slotMatched[i] === 0) {
          const slot = this.slots[i];
          slot.active = false;
          slot.id = '';
          slot.kindIdx = -1;
          slot.resonanceFactor = 0;
          slot.root.visible = false;
          for (let k = 0; k < 4; k++) {
            slot.kindRoots[k].visible = false;
          }
        }
      }

      // Pass 3: assign free slots to newly-added entries (deduplicating repeated IDs cleanly)
      for (let e = 0; e < entries.length; e++) {
        const entry = entries[e];
        if (!entry || typeof entry !== 'object') continue;
        if (typeof entry.id !== 'string' || entry.id.length === 0) continue;
        const kindIdx = resolveKindIndex(entry.kind);
        if (kindIdx < 0) continue;

        const existingIdx = this.findSlotById(entry.id);
        if (existingIdx >= 0) {
          this.slotMatched[existingIdx] = 1;
          this.bindSlot(this.slots[existingIdx], entry, kindIdx);
          continue;
        }

        const freeIdx = this.findFreeSlot();
        if (freeIdx < 0) break;
        this.slotMatched[freeIdx] = 1;
        this.bindSlot(this.slots[freeIdx], entry, kindIdx);
      }
    } else {
      for (let i = 0; i < this.slots.length; i++) {
        const slot = this.slots[i];
        slot.active = false;
        slot.id = '';
        slot.kindIdx = -1;
        slot.resonanceFactor = 0;
        slot.root.visible = false;
      }
    }

    this.rebuildActiveIds();
    this.update(dt, time, px, py, pz);
  }

  update(dt: number, time: number, px?: number, py?: number, pz?: number): void {
    if (this.disposed) return;

    const safeDt = Number.isFinite(dt) ? clamp(dt, 0, 0.25) : 0;
    const safeTime = Number.isFinite(time) ? time : this.lastTime + safeDt;
    this.lastTime = safeTime;

    const hasPlayerPos =
      typeof px === 'number' &&
      Number.isFinite(px) &&
      typeof pz === 'number' &&
      Number.isFinite(pz);
    const hasPy = typeof py === 'number' && Number.isFinite(py);
    const safePx = hasPlayerPos ? px : 0;
    const safePy = hasPy ? py : 0;
    const safePz = hasPlayerPos ? pz : 0;

    for (let i = 0; i < this.slots.length; i++) {
      const slot = this.slots[i];
      if (!slot.active) {
        slot.root.visible = false;
        continue;
      }
      slot.root.visible = true;
      slot.resonanceFactor = this.computeLiveResonanceFactor(
        slot,
        hasPlayerPos,
        safePx,
        hasPy,
        safePy,
        safePz,
      );
      this.animateSlot(slot, safeDt, safeTime);
    }
  }

  private animateSlot(slot: StatueSlot, dt: number, time: number): void {
    const basePhase = slot.seed * TAU;
    const res = slot.resonanceFactor;

    if (slot.kindIdx === 0) {
      this.animateSentinelKnight(slot, dt, time, basePhase, res);
    } else if (slot.kindIdx === 1) {
      this.animateSeraphWatcher(slot, dt, time, basePhase, res);
    } else if (slot.kindIdx === 2) {
      this.animateBasaltColossus(slot, dt, time, basePhase, res);
    } else if (slot.kindIdx === 3) {
      this.animateEclipseOwl(slot, dt, time, basePhase, res);
    }
  }

  private animateSentinelKnight(
    slot: StatueSlot,
    dt: number,
    time: number,
    basePhase: number,
    res: number,
  ): void {
    // Accumulate helical golden dust drift phases (>2.7x speedup on resonance)
    slot.phaseA += dt * lerp(0.36, 1.02, res);
    slot.phaseB += dt * lerp(0.45, 1.24, res);
    if (slot.phaseA > 1e6) slot.phaseA -= 1e6;
    if (slot.phaseB > 1e6) slot.phaseB -= 1e6;

    slot.knightDustPivot.rotation.set(0, slot.phaseA, 0);
    for (let m = 0; m < KNIGHT_MOTE_COUNT; m++) {
      const mote = slot.knightMotes[m];
      const frac = m / KNIGHT_MOTE_COUNT;
      const a = frac * TAU + slot.phaseA * 0.45;
      const rise = ((slot.phaseB * 0.22 + frac) % 1.0) - 0.5;
      const r = 0.36 + 0.12 * Math.sin(slot.phaseB + m * 1.3 + basePhase);
      mote.position.set(Math.cos(a) * r, rise * 1.45, Math.sin(a) * r);
      mote.rotation.set(time * 0.9 + m, slot.phaseA * 1.2 + m, time * 0.7);
      const ms = lerp(0.78, 1.22, res) * (1.0 - Math.abs(rise) * 0.65);
      mote.scale.set(ms, ms, ms);
    }

    // Brighten warm-gold visor ember slit, plinth seal runes & drifting dust motes (<= 1.78 HDR)
    const glowScale = lerp(0.54, 1.0, res) * (0.9 + 0.1 * Math.sin(time * 2.8 + basePhase));
    setClampedRGB(SCRATCH_COLOR, 1.78 * glowScale, 1.24 * glowScale, 0.34 * glowScale, 1.78);
    slot.knightVisorMat.color.copy(SCRATCH_COLOR);

    setClampedRGB(SCRATCH_COLOR, 1.72 * glowScale, 1.18 * glowScale, 0.3 * glowScale, 1.74);
    slot.knightRuneMat.color.copy(SCRATCH_COLOR);

    setClampedRGB(SCRATCH_COLOR, 1.76 * glowScale, 1.38 * glowScale, 0.44 * glowScale, 1.76);
    slot.knightMoteMat.color.copy(SCRATCH_COLOR);

    slot.knightWardMat.uniforms.uTime.value = time;
    slot.knightWardMat.uniforms.uResonance.value = res;
  }

  private animateSeraphWatcher(
    slot: StatueSlot,
    dt: number,
    time: number,
    basePhase: number,
    res: number,
  ): void {
    // Accumulate smooth orb bob & tilted halo spin (>2.75x speedup on resonance)
    slot.phaseA += dt * lerp(0.55, 1.56, res);
    slot.phaseB += dt * lerp(0.62, 1.72, res);
    if (slot.phaseA > 1e6) slot.phaseA -= 1e6;
    if (slot.phaseB > 1e6) slot.phaseB -= 1e6;

    // Levitating azure starlight orb bobs gracefully between outstretched palms (`y = 2.50, z = +0.46`)
    const bobAmp = lerp(0.028, 0.052, res);
    const bob = Math.sin(slot.phaseB * 1.4 + basePhase) * bobAmp;
    slot.seraphOrbPivot.position.set(0, 2.5 + bob, 0.46);
    const orbScale = lerp(0.95, 1.04, res) + Math.sin(time * 2.6 + basePhase) * 0.02;
    slot.seraphOrbPivot.scale.set(orbScale, orbScale, orbScale);

    // Tilted antique-gold micro-halo orbits cleanly around the azure orb
    slot.seraphHaloPivot.rotation.set(
      0.58 + 0.14 * Math.sin(time * 0.8 + basePhase),
      slot.phaseA,
      0.36 + 0.12 * Math.cos(time * 0.72 + basePhase),
    );

    // Brighten azure starlight orb & serene visor eye-glints cleanly (<= 1.78 HDR)
    const glowScale = lerp(0.56, 1.0, res) * (0.9 + 0.1 * Math.sin(time * 3.0 + basePhase));
    setClampedRGB(SCRATCH_COLOR, 0.44 * glowScale, 1.48 * glowScale, 1.78 * glowScale, 1.78);
    slot.seraphOrbMat.color.copy(SCRATCH_COLOR);

    setClampedRGB(SCRATCH_COLOR, 0.38 * glowScale, 1.36 * glowScale, 1.74 * glowScale, 1.74);
    slot.seraphEyeMat.color.copy(SCRATCH_COLOR);

    slot.seraphOrbAuraMat.uniforms.uTime.value = time;
    slot.seraphOrbAuraMat.uniforms.uResonance.value = res;
  }

  private animateBasaltColossus(
    slot: StatueSlot,
    dt: number,
    time: number,
    basePhase: number,
    res: number,
  ): void {
    // Accumulate asynchronous shoulder-stone levitation phases (>2.65x speedup on resonance)
    slot.phaseA += dt * lerp(0.68, 1.84, res);
    slot.phaseB += dt * lerp(0.54, 1.48, res);
    if (slot.phaseA > 1e6) slot.phaseA -= 1e6;
    if (slot.phaseB > 1e6) slot.phaseB -= 1e6;

    // Twin hovering runic basalt shoulder-stones bob asynchronously & tilt with heavy volcanic weight
    const bobAmp = lerp(0.055, 0.135, res);
    const tiltAmp = lerp(0.05, 0.12, res);
    const bobL = Math.sin(slot.phaseA + basePhase) * bobAmp;
    const bobR = Math.sin(slot.phaseA * 0.92 + basePhase + 2.15) * bobAmp;

    slot.colossusShoulderL.position.set(-1.18, 2.25 + bobL, 0.02);
    slot.colossusShoulderL.rotation.set(
      Math.cos(slot.phaseB + basePhase) * tiltAmp,
      Math.sin(slot.phaseB * 0.8 + basePhase) * 0.08,
      0.06 + Math.sin(slot.phaseA + basePhase) * tiltAmp,
    );

    slot.colossusShoulderR.position.set(1.18, 2.25 + bobR, 0.02);
    slot.colossusShoulderR.rotation.set(
      Math.sin(slot.phaseB + basePhase + 1.4) * tiltAmp,
      Math.cos(slot.phaseB * 0.8 + basePhase + 1.4) * 0.08,
      -0.06 - Math.sin(slot.phaseA * 0.92 + basePhase + 2.15) * tiltAmp,
    );

    // Brighten molten-amber fissure veins, furnace eyes & floating shoulder runes (<= 1.78 HDR)
    const glowScale = lerp(0.54, 1.0, res) * (0.88 + 0.12 * Math.sin(time * 2.9 + basePhase));
    setClampedRGB(SCRATCH_COLOR, 1.78 * glowScale, 0.86 * glowScale, 0.16 * glowScale, 1.78);
    slot.colossusVeinMat.color.copy(SCRATCH_COLOR);

    slot.colossusRuneAuraMat.uniforms.uTime.value = time;
    slot.colossusRuneAuraMat.uniforms.uResonance.value = res;
  }

  private animateEclipseOwl(
    slot: StatueSlot,
    dt: number,
    time: number,
    basePhase: number,
    res: number,
  ): void {
    // Slowly rotating cleft crescent-moon halo around Z axis (>2.8x speedup on resonance; zero Euler cancellation!)
    slot.phaseA += dt * lerp(0.28, 0.82, res);
    if (slot.phaseA > 1e6) slot.phaseA -= 1e6;

    slot.owlMoonHaloPivot.rotation.set(0, 0, slot.phaseA);

    // Luminous violet-gold owl eyes, silver-violet lunar column glyphs & crescent inlay (<= 1.78 HDR)
    const glowScale = lerp(0.56, 1.0, res) * (0.9 + 0.1 * Math.sin(time * 2.7 + basePhase));
    setClampedRGB(SCRATCH_COLOR, 1.76 * glowScale, 1.32 * glowScale, 1.06 * glowScale, 1.78);
    slot.owlEyeMat.color.copy(SCRATCH_COLOR);

    setClampedRGB(SCRATCH_COLOR, 1.18 * glowScale, 1.02 * glowScale, 1.74 * glowScale, 1.74);
    slot.owlGlyphMat.color.copy(SCRATCH_COLOR);

    setClampedRGB(SCRATCH_COLOR, 1.28 * glowScale, 1.08 * glowScale, 1.76 * glowScale, 1.76);
    slot.owlHaloInlayMat.color.copy(SCRATCH_COLOR);

    slot.owlHaloAuraMat.uniforms.uTime.value = time;
    slot.owlHaloAuraMat.uniforms.uResonance.value = res;
  }

  getResonanceFactor(id: string): number {
    if (this.disposed || typeof id !== 'string' || id.length === 0) return 0;
    const idx = this.findSlotById(id);
    if (idx < 0) return 0;
    return this.slots[idx].resonanceFactor;
  }

  activeCount(): number {
    return this._activeCount;
  }

  getActiveIds(): readonly string[] {
    return this.activeIdsBuf;
  }

  clear(): void {
    if (this.disposed) return;
    for (let i = 0; i < this.slots.length; i++) {
      const slot = this.slots[i];
      slot.active = false;
      slot.id = '';
      slot.kindIdx = -1;
      slot.resonanceFactor = 0;
      slot.root.visible = false;
      for (let k = 0; k < 4; k++) {
        slot.kindRoots[k].visible = false;
      }
    }
    this.activeIdsBuf.length = 0;
    this._activeCount = 0;
  }

  dispose(): void {
    if (this.disposed) return;
    this.clear();
    this.disposed = true;

    if (this.group.parent) {
      this.group.parent.remove(this.group);
    }

    for (let i = 0; i < this.geometries.length; i++) {
      this.geometries[i].dispose();
    }
    this.geometries.length = 0;

    for (let i = 0; i < this.materials.length; i++) {
      this.materials[i].dispose();
    }
    this.materials.length = 0;
  }
}
