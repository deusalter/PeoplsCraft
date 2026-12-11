// Sculpted 3D Elemental Blessing Shrine Monuments (`ShrineMonumentsView`):
// Renders four pooled, zero-allocation, sculpted & proximity-reactive elemental wayshrines
// for desert sunfire, coastal tideglass, alpine gale, and nocturnal starfall realms in PeoplsCraft:
//   1. Sunfire Wayshrine (`shrine_sunfire`, buff: Solar Ferocity, height ~3.45m, minY = 0.000):
//      - 2-step octagonal desert sandstone plinth collared in proud brushed-gold trim bands,
//        rising into a fluted sandstone altar column topped by an engraved dark-bronze sundial
//        azimuth plate with radial solar gnomon ridges and glowing amber rune inlays.
//      - Twin sweeping sculpted 3-tier sandstone-and-gilded-gold phoenix wings curving upward
//        and outward to cradle the solar heart with generous clearance.
//      - Levitating 8-sided molten-amber solar prism (`prismPivot`, y = 2.45m, <= 1.78 HDR)
//        surrounded by two nested counter-rotating beveled gilded-gold & dark-bronze azimuth
//        rings (`ringA`, `ringB`) studded with degree bosses, plus a base custom GLSL solar
//        aura ring (`SHRINE_AURA_FRAG`, NormalBlending, <= 1.80 HDR).
//   2. Tideglass Wayshrine (`shrine_tideglass`, buff: Tidal Renewal, height ~3.25m, minY = 0.000):
//      - Stepped coral-blush marble plinth wrapped in proud verdigris-bronze moldings supporting
//        a wide TRUE OPEN-RIMMED fluted scallop-shell basin (`y = 0.74..1.38m`, concave hollow
//        interior down to `y = 0.94m` with zero sealing lid).
//      - Swirling `NormalBlending` GLSL aquamarine tide pool (`TIDE_SURFACE_FRAG`, y = 1.18m,
//        <= 1.80 HDR) sitting 100% unobstructed inside the open fluted shell basin with expanding
//        seafoam ripples and sunlit caustic webs.
//      - Twin sweeping coral-marble & verdigris-bronze ocean wave-crest arches curling gracefully
//        over the basin with scrolled sea-foam bronze volute tips (`y = 1.12..3.25m`).
//      - Hovering faceted aquamarine teardrop crystal core (`dropletPivot`, y = 2.15m, <= 1.78 HDR)
//        encircled by 4 orbiting luminous sea-pearl cyan motes (`pearlOrbitPivot`, <= 1.76 HDR).
//   3. Gale Wayshrine (`shrine_gale`, buff: Tempest Stride, height ~3.65m, minY = 0.000):
//      - Wide chamfered alpine-granite octagonal wind-compass dais (`y = 0.00..0.42m`) inlaid
//        with 8 proud antique-bronze cardinal wind-rose points, engraved azimuth collar, glowing
//        pale-gold compass ring, and subtle swirling GLSL wind-compass aura (`GALE_WHIRL_FRAG`).
//      - Twin asymmetrical aerodynamic curved alpine-granite monolith wings sweeping dynamically
//        upward (`y = 0.38..3.22m` / `2.86m`) accented with dark-bronze wind-vane ribs and proud
//        bronze harp-pin anchors.
//      - 6 taut sculpted luminous pale-gold resonance harp-strings (`y = 1.05..2.65m`, >= 24 verts
//        each) stretched cleanly across the open gap between the twin granite wings, pulsing with
//        harmonic shimmer (`<= 1.78 HDR`).
//      - Articulated antique-bronze finial spire crowning the taller wing with a smoothly spinning
//        4-cup sculpted hemispherical bronze anemometer + directional tail-fin (`anemometerPivot`,
//        y = 3.22..3.66m) that accelerates dramatically when blessed.
//   4. Starfall Wayshrine (`shrine_starfall`, buff: Astral Clarity, height ~3.75m, minY = 0.000):
//      - Stepped octagonal midnight-basalt dais inlaid with proud burnished-silver meridian stripes
//        rising into a 12-fluted dark-basalt observatory pillar collared in burnished silver and
//        crowned by a stationary outer silver meridian cradle arch + polar star-spire finial.
//      - Articulated 3-ring counter-rotating burnished-silver & midnight-obsidian miniature
//        armillary sphere (`armillaryA`, `armillaryB`, `armillaryC`, y = 2.95m) studded with
//        celestial pale-gold stars orbiting a glowing faceted starlight crystal core (`<= 1.78 HDR`)
//        framed by a custom GLSL starlight halo (`STARFALL_HALO_FRAG`, NormalBlending, <= 1.80 HDR).
//      - 4 grounded dark-basalt & burnished-silver crystal lantern sconces standing flush at the
//        4 diagonal dais corners (`minY = 0.000`), each cradling a faceted silver-blue starlight
//        crystal (`<= 1.72 HDR`) brightening in sync with the armillary core.
//
// Craft & performance invariants:
//   - 100% lofted, swept, curved, fluted & faceted geometry (zero raw cubic primitives).
//   - THREE.NormalBlending strictly on every material and custom GLSL shader.
//   - HDR strictly clamped <= 1.80 (`SHRINE_MONUMENT_MAX_HDR`) across colors, uniforms & GLSL.
//   - WebGL2 shader safety: custom vertex shaders use pure `position` + `uv` + uniforms only.
//   - Explicit sRGB-to-linear vertex color decoding (`Math.pow(c, 2.2)`) finite in [0, 1].
//   - World-space lighting re-baked after rotation via `reBakeAfterTransform`.
//   - Every mesh has >= 12 vertices with valid finite positions & normals; flush grounding minY = 0.000.
//   - Zero per-frame heap allocations inside `syncShrines()`, `setShrine()`, `removeShrine()`, `update()`.
import * as THREE from 'three';
import { clamp, lerp, smoothstep } from '../core/noise';
import {
  buildLoftedArmorGeo,
  setClampedRGB,
  type LoftRing,
  type RGB,
} from './bossRig';

// ============================================================================
// 1. Public API Contract Types & Constants
// ============================================================================

export type ShrineMonumentKind =
  | 'shrine_sunfire'
  | 'shrine_tideglass'
  | 'shrine_gale'
  | 'shrine_starfall';

export const SHRINE_MONUMENT_MAX_HDR = 1.8;
export const SHRINE_PROXIMITY_RADIUS = 8.0;

export const SHRINE_MONUMENT_KINDS: readonly ShrineMonumentKind[] = [
  'shrine_sunfire',
  'shrine_tideglass',
  'shrine_gale',
  'shrine_starfall',
] as const;

export interface ShrineMonumentSpec {
  readonly kind: ShrineMonumentKind;
  readonly label: string;
  readonly buffName: string;
  readonly footprintRadius: number;
  readonly approxHeight: number;
  readonly defaultScale: number;
  readonly maxHdr: number;
}

export const SHRINE_MONUMENT_SPECS: Readonly<Record<ShrineMonumentKind, ShrineMonumentSpec>> = {
  shrine_sunfire: {
    kind: 'shrine_sunfire',
    label: 'Sunfire Wayshrine',
    buffName: 'Solar Ferocity',
    footprintRadius: 1.55,
    approxHeight: 3.45,
    defaultScale: 1.0,
    maxHdr: 1.8,
  },
  shrine_tideglass: {
    kind: 'shrine_tideglass',
    label: 'Tideglass Wayshrine',
    buffName: 'Tidal Renewal',
    footprintRadius: 1.6,
    approxHeight: 3.25,
    defaultScale: 1.0,
    maxHdr: 1.8,
  },
  shrine_gale: {
    kind: 'shrine_gale',
    label: 'Gale Wayshrine',
    buffName: 'Tempest Stride',
    footprintRadius: 1.65,
    approxHeight: 3.65,
    defaultScale: 1.0,
    maxHdr: 1.8,
  },
  shrine_starfall: {
    kind: 'shrine_starfall',
    label: 'Starfall Wayshrine',
    buffName: 'Astral Clarity',
    footprintRadius: 1.55,
    approxHeight: 3.75,
    defaultScale: 1.0,
    maxHdr: 1.8,
  },
};

export interface ShrineMonumentEntry {
  id: string;
  kind: ShrineMonumentKind;
  x: number;
  y: number;
  z: number;
  yaw?: number;
  scale?: number;
  seed?: number;
  blessed?: number; // 0..1 explicit blessing/proximity intensity
}

export interface ShrineMonumentsViewOptions {
  maxShrines?: number; // default 16
}

const TAU = Math.PI * 2;
const TIDE_PEARL_COUNT = 4;
const GALE_STRING_COUNT = 6;
const GALE_STRING_Y: readonly number[] = [1.05, 1.37, 1.69, 2.01, 2.33, 2.65];

function resolveKindIndex(kind: unknown): number {
  switch (kind) {
    case 'shrine_sunfire':
      return 0;
    case 'shrine_tideglass':
      return 1;
    case 'shrine_gale':
      return 2;
    case 'shrine_starfall':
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

/**
 * Decodes sRGB vertex colors to linear light space via `Math.pow(c, 2.2)` and clamps strictly
 * to `[0, 1]` so sandstone, gilded gold, coral-marble, verdigris bronze, alpine granite,
 * midnight basalt, and burnished silver look deep, rich, and grounded under ACES Filmic.
 */
function decodeSrgbVertexColors(geo: THREE.BufferGeometry): THREE.BufferGeometry {
  const cAttr = geo.attributes.color as THREE.BufferAttribute | undefined;
  if (!cAttr) return geo;
  const arr = cAttr.array as Float32Array;
  for (let i = 0; i < arr.length; i++) {
    arr[i] = srgbToLinear(arr[i]);
  }
  cAttr.needsUpdate = true;
  return geo;
}

function clampLinearVertexColors(geo: THREE.BufferGeometry): THREE.BufferGeometry {
  const cAttr = geo.attributes.color as THREE.BufferAttribute | undefined;
  if (!cAttr) return geo;
  const arr = cAttr.array as Float32Array;
  for (let i = 0; i < arr.length; i++) {
    const raw = arr[i];
    arr[i] = Number.isFinite(raw) ? clamp(raw, 0, 1) : 0;
  }
  cAttr.needsUpdate = true;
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
 * Architectural directional + hemisphere + AO + grazing rim vertex shader baker for stone
 * plinths, columns, arches, and metallic trim. Attenuates grazing rim on horizontal top decks
 * (`1 - ny*ny*0.85`) and clamps horizontal cap pre-decode sRGB luminance strictly `<= 0.82`
 * (always `<= 0.84`) so coral marble, alpine granite, sandstone, and midnight basalt retain
 * rich material saturation without chalky whiteout.
 */
function bakeArchitecturalGeo(
  geo: THREE.BufferGeometry,
  base: RGB,
  rim: RGB,
  opts: {
    keyDir?: readonly [number, number, number];
    aoStrength?: number;
    rimPower?: number;
    rimStrength?: number;
    metallicSpec?: number;
    topCapMaxLuma?: number;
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
  const aoStrength = opts.aoStrength ?? 0.25;
  const rimPower = opts.rimPower ?? 1.85;
  const rimStrength = opts.rimStrength ?? 0.42;
  const metallicSpec = opts.metallicSpec ?? 0.22;
  const topCapMaxLuma = opts.topCapMaxLuma ?? 0.82;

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
    const diffuse = 0.38 + 0.54 * smoothstep(-0.6, 0.88, ndl);
    const ao = 1 - aoStrength * (1 - yNorm) * (1 - Math.max(0, ny) * 0.55);
    const horizAtten = 1 - ny * ny * 0.85;
    const spec =
      Math.pow(clamp(nx * hnx + ny * hny + nz * hnz, 0, 1), 10) *
      metallicSpec *
      (1 - ny * ny * 0.55);
    const rimAmt =
      Math.pow(clamp(1 - Math.abs(nz), 0, 1), rimPower) * rimStrength * horizAtten +
      Math.max(0, ny) * 0.025;

    const lit = diffuse * ao;
    let r = clamp(base[0] * lit + rim[0] * rimAmt + spec * (0.45 + base[0]), 0, 1);
    let g = clamp(base[1] * lit + rim[1] * rimAmt + spec * (0.45 + base[1]), 0, 1);
    let b = clamp(base[2] * lit + rim[2] * rimAmt + spec * (0.45 + base[2]), 0, 1);

    if (ny > 0.5 && topCapMaxLuma < 1) {
      const luma = 0.2126 * r + 0.7152 * g + 0.0722 * b;
      if (luma > topCapMaxLuma) {
        const s = topCapMaxLuma / luma;
        r *= s;
        g *= s;
        b *= s;
      }
    }

    col[i * 3] = r;
    col[i * 3 + 1] = g;
    col[i * 3 + 2] = b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return geo;
}

/**
 * Re-computes world-space normals and re-bakes directional key + rim + AO vertex shading
 * AFTER rotating or positioning any lofted part so upper bevels always catch overhead light.
 */
function reBakeAfterTransform(
  geo: THREE.BufferGeometry,
  base: RGB,
  rim: RGB,
  opts: {
    aoStrength?: number;
    metallicSpec?: number;
    rimStrength?: number;
    decodeSrgb?: boolean;
    topCapMaxLuma?: number;
  } = {},
): THREE.BufferGeometry {
  geo.computeVertexNormals();
  sanitizePositionsAndNormals(geo);
  bakeArchitecturalGeo(geo, base, rim, {
    aoStrength: opts.aoStrength ?? 0.25,
    metallicSpec: opts.metallicSpec ?? 0.24,
    rimStrength: opts.rimStrength ?? 0.42,
    topCapMaxLuma: opts.decodeSrgb === false ? 1.0 : (opts.topCapMaxLuma ?? 0.82),
  });
  return opts.decodeSrgb === false ? clampLinearVertexColors(geo) : decodeSrgbVertexColors(geo);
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
    topCapMaxLuma?: number;
  } = {},
): THREE.BufferGeometry {
  const geo = ensureNonIndexedValid(buildLoftedArmorGeo(rings, sides, base, rim, opts));
  bakeArchitecturalGeo(geo, base, rim, {
    aoStrength: opts.aoStrength ?? 0.25,
    metallicSpec: opts.metallicSpec ?? 0.22,
    rimStrength: opts.rimStrength ?? 0.42,
    topCapMaxLuma: opts.decodeSrgb === false ? 1.0 : (opts.topCapMaxLuma ?? 0.82),
  });
  return opts.decodeSrgb === false ? clampLinearVertexColors(geo) : decodeSrgbVertexColors(geo);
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
  bakeArchitecturalGeo(geo, base, rim, {
    aoStrength: opts.aoStrength ?? 0.26,
    metallicSpec: opts.metallicSpec ?? 0.24,
    rimStrength: opts.rimStrength ?? 0.42,
    topCapMaxLuma: opts.decodeSrgb === false ? 1.0 : 0.82,
  });
  return opts.decodeSrgb === false ? clampLinearVertexColors(geo) : decodeSrgbVertexColors(geo);
}

/**
 * Lofts an architectural chamfered blade/rib/bar with 8 beveled vertical edges and tapered
 * top & bottom bevel rings (zero raw cubic primitives, >= 192 vertices).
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
  bakeArchitecturalGeo(geo, base, rim, {
    aoStrength: opts.aoStrength ?? 0.26,
    metallicSpec: opts.metallicSpec ?? 0.24,
    rimStrength: opts.rimStrength ?? 0.4,
    topCapMaxLuma: opts.decodeSrgb === false ? 1.0 : 0.82,
  });
  return opts.decodeSrgb === false ? clampLinearVertexColors(geo) : decodeSrgbVertexColors(geo);
}

/**
 * Sweeps a faceted cross-section along an arbitrary 3D polyline using a parallel-transport frame
 * for curved bronze volutes, phoenix feather spines, lantern cage ribs, and wave-crest trims.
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
  } = {},
): THREE.BufferGeometry {
  const nPts = points.length;
  const capEnds = opts.capEnds ?? true;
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
      const sa = Math.sin(a) * rad;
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
  bakeArchitecturalGeo(geo, base, rim, {
    aoStrength: opts.aoStrength ?? 0.24,
    metallicSpec: opts.metallicSpec ?? 0.34,
    rimStrength: opts.rimStrength ?? 0.44,
    topCapMaxLuma: opts.decodeSrgb === false ? 1.0 : 0.82,
  });
  return opts.decodeSrgb === false ? clampLinearVertexColors(geo) : decodeSrgbVertexColors(geo);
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
 * Sweeps a sharp beveled 8-sided airfoil / architectural blade cross-section along an XY (or 3D)
 * spine curve for sculpted phoenix wings, ocean wave-crest arches, and alpine wind-harp sails.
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
    // Planar perpendicular in XY pointing right of tangent
    const nx = ty;
    const ny = -tx;

    const hw = Math.max(0.004, cur.halfW);
    const hd = Math.max(0.004, cur.halfD);
    const cz = cur.z ?? 0;
    const ridge = cur.ridge ?? hd * 0.28;
    const wBevel = hw * 0.62;
    const dBevel = hd * 0.56;

    // 8-point faceted diamond-bevel airfoil cross-section in (normal, +Z) plane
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
  bakeArchitecturalGeo(geo, base, rim, {
    aoStrength: opts.aoStrength ?? 0.25,
    metallicSpec: opts.metallicSpec ?? 0.24,
    rimStrength: opts.rimStrength ?? 0.44,
    topCapMaxLuma: opts.decodeSrgb === false ? 1.0 : 0.82,
  });
  return opts.decodeSrgb === false ? clampLinearVertexColors(geo) : decodeSrgbVertexColors(geo);
}

/**
 * Builds a TRUE OPEN-RIMMED HOLLOW fluted shell basin by revolving a continuous outer-wall ->
 * rolled-rim -> concave-inner-wall -> recessed-floor profile around +Y with scallop fluting.
 * Never seals the top opening, so the swirling GLSL tide pool inside is 100% unobstructed.
 */
function buildOpenFlutedBasinGeo(
  profile: readonly { r: number; y: number; fluteAmp: number }[],
  sides: number,
  fluteLobes: number,
  outerBase: RGB,
  outerRim: RGB,
  innerBase: RGB,
  innerRim: RGB,
  innerStartIdx: number,
): THREE.BufferGeometry {
  const nProf = profile.length;
  const pos: number[] = [];
  const idx: number[] = [];

  for (let p = 0; p < nProf; p++) {
    const pt = profile[p];
    for (let s = 0; s < sides; s++) {
      const u = s / sides;
      const a = u * TAU;
      const flute = pt.fluteAmp !== 0 ? 1 + pt.fluteAmp * Math.cos(u * TAU * fluteLobes) : 1;
      const rr = Math.max(0.002, pt.r * flute);
      pos.push(Math.sin(a) * rr, pt.y, Math.cos(a) * rr);
    }
  }

  for (let p = 0; p < nProf - 1; p++) {
    const rowA = p * sides;
    const rowB = (p + 1) * sides;
    for (let s = 0; s < sides; s++) {
      const sn = (s + 1) % sides;
      // Verified outward along outer shell, +Y over rolled lip, inward/upward inside hollow basin
      idx.push(rowA + s, rowA + sn, rowB + s);
      idx.push(rowA + sn, rowB + sn, rowB + s);
    }
  }

  // Cap ONLY the recessed interior floor center (never the open top!)
  const floorPt = profile[nProf - 1];
  const lastRow = (nProf - 1) * sides;
  const floorC = pos.length / 3;
  pos.push(0, floorPt.y, 0);
  for (let s = 0; s < sides; s++) {
    const sn = (s + 1) % sides;
    idx.push(floorC, lastRow + s, lastRow + sn);
  }

  // Cap underside pedestal mount cleanly at profile[0]
  const basePt = profile[0];
  const baseC = pos.length / 3;
  pos.push(0, basePt.y, 0);
  for (let s = 0; s < sides; s++) {
    const sn = (s + 1) % sides;
    idx.push(baseC, sn, s);
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  indexed.setIndex(idx);
  const geo = ensureNonIndexedValid(indexed);

  // Shade outer coral-marble and inner pearl-shell distinctly using radial/height split
  const splitY = profile[Math.min(innerStartIdx, nProf - 1)].y;
  const pAttr = geo.attributes.position as THREE.BufferAttribute;
  const nAttr = geo.attributes.normal as THREE.BufferAttribute;
  const count = pAttr.count;
  const col = new Float32Array(count * 3);
  const lx = 0.36;
  const ly = 0.78;
  const lz = 0.51;
  const hLen = Math.hypot(lx * 0.65, (ly + 0.35) * 0.65, (lz + 0.85) * 0.65) || 1;
  const hnx = (lx * 0.65) / hLen;
  const hny = ((ly + 0.35) * 0.65) / hLen;
  const hnz = ((lz + 0.85) * 0.65) / hLen;

  for (let i = 0; i < count; i++) {
    const vx = pAttr.getX(i);
    const vy = pAttr.getY(i);
    const vz = pAttr.getZ(i);
    const nx = nAttr.getX(i);
    const ny = nAttr.getY(i);
    const nz = nAttr.getZ(i);

    const rad = Math.hypot(vx, vz) || 1;
    const radDot = (vx * nx + vz * nz) / rad;
    const isInterior = radDot < -0.15 || (vy < splitY - 0.04 && ny > 0.45);
    const base = isInterior ? innerBase : outerBase;
    const rim = isInterior ? innerRim : outerRim;

    const ndl = clamp(nx * lx + ny * ly + nz * lz, -1, 1);
    const diffuse = 0.38 + 0.54 * smoothstep(-0.6, 0.88, ndl);
    const yNorm = clamp((vy - basePt.y) / Math.max(0.1, splitY - basePt.y), 0, 1);
    const ao = 1 - 0.24 * (1 - yNorm) * (1 - Math.max(0, ny) * 0.55);
    const horizAtten = 1 - ny * ny * 0.85;
    const spec =
      Math.pow(clamp(nx * hnx + ny * hny + nz * hnz, 0, 1), 10) *
      0.24 *
      (1 - ny * ny * 0.55);
    const rimAmt =
      Math.pow(clamp(1 - Math.abs(nz), 0, 1), 1.85) * 0.38 * horizAtten +
      Math.max(0, ny) * 0.025;

    const lit = diffuse * ao;
    let cr = clamp(base[0] * lit + rim[0] * rimAmt + spec * (0.45 + base[0]), 0, 1);
    let cg = clamp(base[1] * lit + rim[1] * rimAmt + spec * (0.45 + base[1]), 0, 1);
    let cb = clamp(base[2] * lit + rim[2] * rimAmt + spec * (0.45 + base[2]), 0, 1);
    if (ny > 0.5) {
      const luma = 0.2126 * cr + 0.7152 * cg + 0.0722 * cb;
      if (luma > 0.82) {
        const s = 0.82 / luma;
        cr *= s;
        cg *= s;
        cb *= s;
      }
    }
    col[i * 3] = srgbToLinear(cr);
    col[i * 3 + 1] = srgbToLinear(cg);
    col[i * 3 + 2] = srgbToLinear(cb);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return geo;
}

/**
 * Builds a sculpted hollow-faced hemispherical wind-cup (revolved open cup shell) for
 * Gale Wayshrine's spinning 4-cup antique-bronze anemometer. Open mouth faces +Z.
 */
function buildHemisphereCupGeo(
  radius: number,
  thickness: number,
  base: RGB,
  rim: RGB,
): THREE.BufferGeometry {
  const segs = 10;
  const rings = 5;
  const prof: { r: number; y: number }[] = [];

  // Outer dome from pole (y = -radius) up to open rim (y = 0)
  for (let i = 0; i <= rings; i++) {
    const a = (i / rings) * (Math.PI * 0.5);
    prof.push({ r: Math.max(0.003, Math.sin(a) * radius), y: -Math.cos(a) * radius });
  }
  // Rolled rim lip & inner concave hollow back to inner pole
  const innerR = Math.max(0.005, radius - thickness);
  for (let i = rings; i >= 0; i--) {
    const a = (i / rings) * (Math.PI * 0.5);
    prof.push({
      r: Math.max(0.003, Math.sin(a) * innerR),
      y: -Math.cos(a) * innerR,
    });
  }

  const pos: number[] = [];
  const idx: number[] = [];
  for (let p = 0; p < prof.length; p++) {
    for (let s = 0; s < segs; s++) {
      const a = (s / segs) * TAU;
      pos.push(Math.sin(a) * prof[p].r, prof[p].y, Math.cos(a) * prof[p].r);
    }
  }
  for (let p = 0; p < prof.length - 1; p++) {
    const rowA = p * segs;
    const rowB = (p + 1) * segs;
    for (let s = 0; s < segs; s++) {
      const sn = (s + 1) % segs;
      idx.push(rowA + s, rowA + sn, rowB + s);
      idx.push(rowA + sn, rowB + sn, rowB + s);
    }
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  indexed.setIndex(idx);
  const geo = ensureNonIndexedValid(indexed);
  // Rotate so open cup mouth faces +Z (tangential wind scoop)
  transformGeo(geo, 0, 0, 0, Math.PI * 0.5, 0, 0);
  return reBakeAfterTransform(geo, base, rim, {
    aoStrength: 0.22,
    metallicSpec: 0.42,
    rimStrength: 0.46,
  });
}

/** Sculpted faceted torus ring in XZ plane for azimuth rings, armillary rings, and collars. */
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
  bakeArchitecturalGeo(geo, base, rim, {
    aoStrength: 0.2,
    metallicSpec: opts.metallicSpec ?? 0.42,
    rimStrength: 0.44,
    topCapMaxLuma: decodeSrgb ? 0.82 : 1.0,
  });
  return decodeSrgb ? decodeSrgbVertexColors(geo) : clampLinearVertexColors(geo);
}

/**
 * Sculpted fluted/scalloped torus collar matching `buildFlutedLoftGeo` / `buildOpenFlutedBasinGeo`
 * phase (`x = sin(a)*r`, `z = cos(a)*r`, `flute = 1 + fluteAmp * cos(u * TAU * fluteLobes)`) so
 * verdigris-bronze moldings wrap continuously and proudly around fluted coral-marble tiers & basins.
 */
function buildFlutedRingGeo(
  majorR: number,
  minorR: number,
  radialSegs: number,
  tubularSegs: number,
  fluteLobes: number,
  fluteAmp: number,
  base: RGB,
  rim: RGB,
  opts: { decodeSrgb?: boolean; yScale?: number; metallicSpec?: number } = {},
): THREE.BufferGeometry {
  const decodeSrgb = opts.decodeSrgb ?? true;
  const yScale = opts.yScale ?? 1.1;
  const pos: number[] = [];
  const idx: number[] = [];

  for (let i = 0; i < tubularSegs; i++) {
    const u = i / tubularSegs;
    const a = u * TAU;
    const sA = Math.sin(a);
    const cA = Math.cos(a);
    const flute = fluteAmp !== 0 ? 1 + fluteAmp * Math.cos(u * TAU * fluteLobes) : 1;
    const localMajor = majorR * flute;
    for (let j = 0; j < radialSegs; j++) {
      const theta = (j / radialSegs) * TAU;
      const cT = Math.cos(theta);
      const sT = Math.sin(theta);
      const r = localMajor + minorR * cT;
      pos.push(sA * r, minorR * sT * yScale, cA * r);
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
  bakeArchitecturalGeo(geo, base, rim, {
    aoStrength: 0.2,
    metallicSpec: opts.metallicSpec ?? 0.42,
    rimStrength: 0.44,
    topCapMaxLuma: decodeSrgb ? 0.82 : 1.0,
  });
  return decodeSrgb ? decodeSrgbVertexColors(geo) : clampLinearVertexColors(geo);
}

/**
 * Faceted 8-sided bipyramidal crystal (for Sunfire solar prism, Starfall core & lantern crystals,
 * and armillary degree/star studs).
 */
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
  bakeArchitecturalGeo(geo, base, rim, {
    aoStrength: 0.12,
    metallicSpec: opts.metallicSpec ?? 0.3,
    rimStrength: opts.rimStrength ?? 0.46,
    topCapMaxLuma: opts.decodeSrgb === false ? 1.0 : 0.82,
  });
  return opts.decodeSrgb === false ? clampLinearVertexColors(geo) : decodeSrgbVertexColors(geo);
}

/**
 * Builds a subdivided polar disk (in XZ plane when `vertical === false`, or XY plane when
 * `vertical === true`) with pure `position`, `normal`, and `uv` (`uv.x = radial 0..1`,
 * `uv.y = angular 0..1`) for WebGL2-safe custom GLSL water surfaces, aura rings, and halos.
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
// 3. Custom GLSL Shaders (NormalBlending, WebGL2-Safe, <= 1.80 HDR)
// ============================================================================

const SHRINE_DISK_VERT = /* glsl */ `
uniform float uTime;
uniform float uPhase;
uniform float uBless;
uniform float uWaveAmp;
varying vec2 vUv;
varying vec3 vLocalPos;
varying float vWave;
void main() {
  vUv = uv;
  vLocalPos = position;
  float r = clamp(uv.x, 0.0, 1.0);
  float ang = uv.y * 6.2831853;
  float edgeDamp = 1.0 - smoothstep(0.74, 1.0, r);
  float spd = 1.6 + 1.8 * clamp(uBless, 0.0, 1.0);
  float ripple = sin(r * 13.0 - uTime * spd + uPhase + sin(ang * 3.0 + uPhase) * 0.55);
  float yOff = ripple * uWaveAmp * edgeDamp;
  vWave = ripple * 0.5 + 0.5;
  vec3 pos = vec3(position.x, position.y + yOff, position.z);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
}
`;

// 1. Sunfire Wayshrine: Radiant solar compass aura ring around the sandstone altar base
const SHRINE_AURA_FRAG = /* glsl */ `
uniform float uTime;
uniform float uPhase;
uniform float uBless;
uniform vec3 uAmberColor;
uniform vec3 uGoldColor;
varying vec2 vUv;
varying vec3 vLocalPos;
varying float vWave;

void main() {
  float r = clamp(vUv.x, 0.0, 1.0);
  float ang = vUv.y * 6.2831853;
  float bless = clamp(uBless, 0.0, 1.0);
  float t = uTime * (0.45 + 0.85 * bless) + uPhase;

  // Concentric engraved solar azimuth rings
  float ringInner = smoothstep(0.10, 0.018, abs(r - 0.30));
  float ringOuter = smoothstep(0.08, 0.014, abs(r - 0.78));
  float sweep = pow(0.5 + 0.5 * cos(ang * 8.0 - t * 1.4), 5.0) * smoothstep(0.15, 0.45, r) * (1.0 - smoothstep(0.75, 0.98, r));
  float rays = pow(0.5 + 0.5 * sin(ang * 16.0 + t * 0.9), 4.0) * smoothstep(0.24, 0.80, r);

  float pulse = 0.76 + 0.24 * sin(t * 2.4 - r * 5.0);
  float mask = clamp(ringInner * 0.85 + ringOuter * 0.95 + sweep * 0.72 + rays * 0.36, 0.0, 1.0);
  float edgeFade = smoothstep(0.0, 0.16, r) * (1.0 - smoothstep(0.84, 1.0, r));
  float intensity = mix(0.42, 1.0, bless) * pulse;

  vec3 col = mix(uAmberColor, uGoldColor, clamp(ringOuter + sweep * 0.6, 0.0, 1.0)) * intensity;
  col = min(col, vec3(1.8));

  float alpha = mask * edgeFade * mix(0.32, 0.78, bless);
  if (alpha < 0.01) discard;
  gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.84));
}
`;

// 2. Tideglass Wayshrine: Swirling aquamarine-teal tide pool with seafoam ripples & sunlit caustics
const TIDE_SURFACE_FRAG = /* glsl */ `
uniform float uTime;
uniform float uPhase;
uniform float uBless;
uniform vec3 uDeepTeal;
uniform vec3 uAquaColor;
uniform vec3 uFoamColor;
varying vec2 vUv;
varying vec3 vLocalPos;
varying float vWave;

void main() {
  float r = clamp(vUv.x, 0.0, 1.0);
  float ang = vUv.y * 6.2831853;
  float bless = clamp(uBless, 0.0, 1.0);
  float t = uTime * (0.55 + 0.95 * bless) + uPhase;

  // Swirling multi-arm tidal vortex currents
  float swirlA = sin(ang * 3.0 - r * 7.8 + t * 1.45);
  float swirlB = cos(ang * 5.0 + r * 10.5 - t * 1.15 + swirlA * 0.85);
  float current = smoothstep(-0.25, 0.85, swirlA * 0.56 + swirlB * 0.44);

  // Concentric expanding seafoam ripples radiating from beneath the hovering droplet
  float rippleRing = pow(max(0.0, sin(r * 18.0 - t * 3.1 + swirlA * 0.65)), 5.0) * (1.0 - smoothstep(0.78, 0.99, r));

  // Sunlit turquoise caustic web dancing across the open basin water
  vec2 p = vLocalPos.xz * 4.4;
  float cA = sin(p.x * 2.1 + t * 1.3 + cos(p.y * 2.4 - t * 1.1));
  float cB = cos(p.y * 2.3 - t * 1.2 + sin(p.x * 1.9 + t * 1.4));
  float caustics = pow(1.0 - abs(cA * 0.5 + cB * 0.5), 4.2);

  // Delicate seafoam contact rim against the open fluted shell wall
  float rimFoam = smoothstep(0.76, 0.94, r) * (0.68 + 0.32 * sin(ang * 12.0 + t * 1.8));
  float centerGlow = (1.0 - smoothstep(0.0, 0.44, r)) * (0.55 + 0.45 * bless);
  float brightness = mix(0.56, 1.0, bless);

  vec3 col = mix(uDeepTeal, uAquaColor, clamp(current * 0.62 + centerGlow * 0.45, 0.0, 1.0));
  col += uAquaColor * (caustics * 0.52 + vWave * 0.10) * brightness;
  col += uFoamColor * (rippleRing * 0.68 + rimFoam * 0.72 + caustics * 0.28) * brightness;
  col = min(col, vec3(1.8));

  float edgeFeather = 1.0 - smoothstep(0.95, 1.0, r);
  float alpha = (0.86 + 0.10 * rimFoam + 0.04 * rippleRing) * edgeFeather;
  if (alpha < 0.01) discard;
  gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.96));
}
`;

// 3. Gale Wayshrine: Subtle swirling pale-gold wind-compass current shimmer on dais
const GALE_WHIRL_FRAG = /* glsl */ `
uniform float uTime;
uniform float uPhase;
uniform float uBless;
uniform vec3 uWindGold;
uniform vec3 uMistTint;
varying vec2 vUv;
varying vec3 vLocalPos;
varying float vWave;

void main() {
  float r = clamp(vUv.x, 0.0, 1.0);
  float ang = vUv.y * 6.2831853;
  float bless = clamp(uBless, 0.0, 1.0);
  float t = uTime * (0.75 + 1.55 * bless) + uPhase;

  // Sweeping aerodynamic wind-stream arcs
  float arcA = smoothstep(0.11, 0.02, abs(r - (0.42 + 0.08 * sin(ang * 2.0 - t * 1.6))));
  float arcB = smoothstep(0.09, 0.018, abs(r - (0.76 + 0.06 * cos(ang * 3.0 + t * 1.9))));
  float streamMask = smoothstep(-0.15, 0.78, sin(ang * 2.0 - t * 2.4 + r * 5.0));
  float ticks = pow(0.5 + 0.5 * cos(ang * 16.0), 10.0) * smoothstep(0.68, 0.88, r) * (1.0 - smoothstep(0.90, 0.99, r));

  float edgeFade = smoothstep(0.02, 0.16, r) * (1.0 - smoothstep(0.86, 1.0, r));
  float intensity = mix(0.45, 1.0, bless);

  vec3 col = mix(uMistTint, uWindGold, clamp(arcA * 0.75 + ticks, 0.0, 1.0)) * intensity;
  col = min(col, vec3(1.8));

  float alpha = clamp(arcA * streamMask * 0.78 + arcB * 0.62 + ticks * 0.72, 0.0, 1.0) * edgeFade * mix(0.28, 0.74, bless);
  if (alpha < 0.01) discard;
  gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.80));
}
`;

// 4. Starfall Wayshrine: Celestial silver-blue starlight halo & meridian corona behind armillary
const STARFALL_HALO_FRAG = /* glsl */ `
uniform float uTime;
uniform float uPhase;
uniform float uBless;
uniform vec3 uSilverBlue;
uniform vec3 uStarGold;
varying vec2 vUv;
varying vec3 vLocalPos;
varying float vWave;

float starHash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
}

void main() {
  float r = clamp(vUv.x, 0.0, 1.0);
  float ang = vUv.y * 6.2831853;
  float bless = clamp(uBless, 0.0, 1.0);
  float t = uTime * (0.45 + 0.85 * bless) + uPhase;

  // Soft radial starlight glow around the central crystal core
  float coreGlow = pow(max(0.0, 1.0 - r), 2.4) * 0.82;

  // Rotating 8-point starburst rays & subtle celestial meridian ring
  float starRays = pow(0.5 + 0.5 * cos(ang * 8.0 + t * 0.55), 7.0) * smoothstep(0.10, 0.36, r) * (1.0 - smoothstep(0.62, 0.96, r));
  float haloRing = smoothstep(0.045, 0.008, abs(r - 0.74)) * (0.65 + 0.35 * sin(ang * 6.0 - t * 1.4));

  // Crisp twinkling stardust specks
  vec2 grid = floor(vLocalPos.xy * 11.0 + vec2(sin(t * 0.12), cos(t * 0.09)) * 0.8);
  vec2 frac = fract(vLocalPos.xy * 11.0 + vec2(sin(t * 0.12), cos(t * 0.09)) * 0.8) - 0.5;
  float h = starHash(grid);
  float twinkle = 0.45 + 0.55 * sin(t * (3.0 + h * 4.2) + h * 17.0);
  float dust = step(0.84, h) * smoothstep(0.24, 0.03, length(frac)) * twinkle * (1.0 - smoothstep(0.70, 0.96, r));

  float intensity = mix(0.46, 1.0, bless);
  vec3 col = uSilverBlue * (coreGlow + haloRing * 0.92 + starRays * 0.65) * intensity;
  col += uStarGold * (starRays * 0.48 + dust * 1.05 + haloRing * 0.25) * intensity;
  col = min(col, vec3(1.8));

  float outerFeather = 1.0 - smoothstep(0.84, 1.0, r);
  float alpha = clamp(coreGlow * 0.52 + haloRing * 0.68 + starRays * 0.44 + dust * 0.75, 0.0, 1.0) * outerFeather * mix(0.36, 0.82, bless);
  if (alpha < 0.01) discard;
  gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.86));
}
`;

// ============================================================================
// 4. Shared Sculpted Geometry Builders for All 4 Elemental Wayshrines
// ============================================================================

interface SharedShrineGeos {
  // Kind 0: Sunfire Wayshrine
  sunfireStatic: THREE.BufferGeometry;
  sunfireRunes: THREE.BufferGeometry;
  sunfirePrism: THREE.BufferGeometry;
  sunfireRingA: THREE.BufferGeometry;
  sunfireRingB: THREE.BufferGeometry;
  sunfireAura: THREE.BufferGeometry;

  // Kind 1: Tideglass Wayshrine
  tideglassStatic: THREE.BufferGeometry;
  tideglassSurface: THREE.BufferGeometry;
  tideglassDroplet: THREE.BufferGeometry;
  tideglassPearl: THREE.BufferGeometry;

  // Kind 2: Gale Wayshrine
  galeStatic: THREE.BufferGeometry;
  galeCompassRunes: THREE.BufferGeometry;
  galeWhirl: THREE.BufferGeometry;
  galeHarpString: THREE.BufferGeometry;
  galeAnemometer: THREE.BufferGeometry;

  // Kind 3: Starfall Wayshrine
  starfallStatic: THREE.BufferGeometry;
  starfallArmillaryA: THREE.BufferGeometry;
  starfallArmillaryB: THREE.BufferGeometry;
  starfallArmillaryC: THREE.BufferGeometry;
  starfallCore: THREE.BufferGeometry;
  starfallLanternCrystals: THREE.BufferGeometry;
  starfallHalo: THREE.BufferGeometry;
}

// ----------------------------------------------------------------------------
// 4A. Sunfire Wayshrine (`shrine_sunfire`, height ~3.45m, minY = 0.000)
// ----------------------------------------------------------------------------

const SUN_SANDSTONE_BASE: RGB = [0.78, 0.62, 0.42];
const SUN_SANDSTONE_RIM: RGB = [0.95, 0.8, 0.56];
const SUN_OCHRE_BASE: RGB = [0.64, 0.47, 0.29];
const SUN_OCHRE_RIM: RGB = [0.88, 0.7, 0.46];
const SUN_GOLD_BASE: RGB = [0.86, 0.66, 0.24];
const SUN_GOLD_RIM: RGB = [1.0, 0.88, 0.48];
const SUN_BRONZE_BASE: RGB = [0.42, 0.3, 0.18];
const SUN_BRONZE_RIM: RGB = [0.74, 0.56, 0.32];

function buildSunfireWingTier(
  side: number,
  samples: readonly SweptBladeSample[],
  base: RGB,
  rim: RGB,
  metallicSpec = 0.24,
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
  return buildSweptBladeGeo(mirrored, base, rim, {
    aoStrength: 0.22,
    metallicSpec,
    rimStrength: 0.46,
  });
}

function buildSunfireGeos(): {
  sunfireStatic: THREE.BufferGeometry;
  sunfireRunes: THREE.BufferGeometry;
  sunfirePrism: THREE.BufferGeometry;
  sunfireRingA: THREE.BufferGeometry;
  sunfireRingB: THREE.BufferGeometry;
  sunfireAura: THREE.BufferGeometry;
} {
  const staticParts: THREE.BufferGeometry[] = [];
  const runeParts: THREE.BufferGeometry[] = [];

  // 1. Two-step octagonal desert sandstone plinth (flush at minY = 0.000, corner radius 1.34m so sunfireAura 1.38..1.92m clears cleanly)
  staticParts.push(
    buildFlutedLoftGeo(
      [
        { y: 0.0, rx: 1.34, rz: 1.34, twist: Math.PI / 8 },
        { y: 0.18, rx: 1.3, rz: 1.3, twist: Math.PI / 8 },
        { y: 0.22, rx: 1.22, rz: 1.22, twist: Math.PI / 8 },
      ],
      8,
      0,
      SUN_SANDSTONE_BASE,
      SUN_SANDSTONE_RIM,
      { aoStrength: 0.3, metallicSpec: 0.16 },
    ),
  );
  // Proud brushed-gold plinth step-1 collar band (cleanly outside plinth wall)
  const collar1 = buildFacetedRingGeo(1.32, 0.036, 6, 8, SUN_GOLD_BASE, SUN_GOLD_RIM, {
    yScale: 1.15,
    angleOffset: Math.PI / 8,
    metallicSpec: 0.44,
  });
  transformGeo(collar1, 0, 0.17, 0);
  staticParts.push(reBakeAfterTransform(collar1, SUN_GOLD_BASE, SUN_GOLD_RIM, { metallicSpec: 0.44 }));

  // Step 2 octagonal desert sandstone tier
  staticParts.push(
    buildFlutedLoftGeo(
      [
        { y: 0.2, rx: 1.08, rz: 1.08, twist: Math.PI / 8 },
        { y: 0.4, rx: 1.02, rz: 1.02, twist: Math.PI / 8 },
        { y: 0.45, rx: 0.94, rz: 0.94, twist: Math.PI / 8 },
      ],
      8,
      0,
      SUN_SANDSTONE_BASE,
      SUN_SANDSTONE_RIM,
      { aoStrength: 0.28, metallicSpec: 0.18 },
    ),
  );
  const collar2 = buildFacetedRingGeo(1.05, 0.034, 6, 8, SUN_GOLD_BASE, SUN_GOLD_RIM, {
    yScale: 1.15,
    angleOffset: Math.PI / 8,
    metallicSpec: 0.44,
  });
  transformGeo(collar2, 0, 0.39, 0);
  staticParts.push(reBakeAfterTransform(collar2, SUN_GOLD_BASE, SUN_GOLD_RIM, { metallicSpec: 0.44 }));

  // 2. Fluted sandstone altar column (`y = 0.43..1.35m`) with antique-gold molding bands
  staticParts.push(
    buildFlutedLoftGeo(
      [
        { y: 0.43, rx: 0.78, rz: 0.78, fluteAmp: 0.02 },
        { y: 0.56, rx: 0.62, rz: 0.62, fluteAmp: 0.045 },
        { y: 0.78, rx: 0.49, rz: 0.49, fluteAmp: 0.06 },
        { y: 1.06, rx: 0.53, rz: 0.53, fluteAmp: 0.055 },
        { y: 1.24, rx: 0.68, rz: 0.68, fluteAmp: 0.03 },
        { y: 1.35, rx: 0.82, rz: 0.82, fluteAmp: 0.015 },
      ],
      24,
      12,
      SUN_OCHRE_BASE,
      SUN_OCHRE_RIM,
      { aoStrength: 0.28, metallicSpec: 0.2 },
    ),
  );

  // Mid-column & capital brushed-gold bands
  const waistRing = buildFacetedRingGeo(0.55, 0.032, 6, 16, SUN_GOLD_BASE, SUN_GOLD_RIM, {
    yScale: 1.25,
    metallicSpec: 0.46,
  });
  transformGeo(waistRing, 0, 0.84, 0);
  staticParts.push(reBakeAfterTransform(waistRing, SUN_GOLD_BASE, SUN_GOLD_RIM, { metallicSpec: 0.46 }));

  const capRing = buildFacetedRingGeo(0.84, 0.038, 6, 16, SUN_GOLD_BASE, SUN_GOLD_RIM, {
    yScale: 1.15,
    metallicSpec: 0.46,
  });
  transformGeo(capRing, 0, 1.34, 0);
  staticParts.push(reBakeAfterTransform(capRing, SUN_GOLD_BASE, SUN_GOLD_RIM, { metallicSpec: 0.46 }));

  // 3. Engraved bronze sundial azimuth plate & angled solar gnomon ridges (`y = 1.35..1.52m`)
  staticParts.push(
    buildFlutedLoftGeo(
      [
        { y: 1.35, rx: 0.86, rz: 0.86 },
        { y: 1.42, rx: 0.88, rz: 0.88 },
        { y: 1.46, rx: 0.78, rz: 0.78 },
      ],
      16,
      0,
      SUN_BRONZE_BASE,
      SUN_BRONZE_RIM,
      { aoStrength: 0.24, metallicSpec: 0.38 },
    ),
  );

  // 8 radial angled bronze solar gnomon ridges + 8 golden azimuth hour bosses
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    const isCardinal = i % 2 === 0;
    const ridgeLen = isCardinal ? 0.44 : 0.32;
    const ridge = buildChamferedSlabGeo(
      0.048,
      isCardinal ? 0.095 : 0.068,
      ridgeLen,
      0.012,
      SUN_BRONZE_BASE,
      SUN_BRONZE_RIM,
      { topTaperX: 0.36, topTaperZ: 0.72, metallicSpec: 0.42 },
    );
    transformGeo(ridge, Math.sin(a) * 0.46, 1.44, Math.cos(a) * 0.46, 0, a, 0);
    staticParts.push(reBakeAfterTransform(ridge, SUN_BRONZE_BASE, SUN_BRONZE_RIM, { metallicSpec: 0.42 }));

    const boss = buildFacetedCrystalGeo(0.038, 0.045, 0.02, 0.038, 6, SUN_GOLD_BASE, SUN_GOLD_RIM, {
      metallicSpec: 0.48,
    });
    transformGeo(boss, Math.sin(a) * 0.74, 1.46, Math.cos(a) * 0.74);
    staticParts.push(reBakeAfterTransform(boss, SUN_GOLD_BASE, SUN_GOLD_RIM, { metallicSpec: 0.48 }));
  }

  // Central domed sundial focal socket (leaves generous open gap below prism at y = 2.45m)
  staticParts.push(
    buildSculptedLoft(
      [
        { y: 1.45, rx: 0.24, rz: 0.24 },
        { y: 1.54, rx: 0.18, rz: 0.18 },
        { y: 1.61, rx: 0.09, rz: 0.09 },
      ],
      8,
      SUN_GOLD_BASE,
      SUN_GOLD_RIM,
      { metallicSpec: 0.46 },
    ),
  );

  // Glowing inlaid solar azimuth rune ring atop the sundial plate
  const dialRuneRing = buildFacetedRingGeo(
    0.58,
    0.02,
    6,
    24,
    [0.98, 0.9, 0.75],
    [1.0, 0.98, 0.9],
    { decodeSrgb: false, yScale: 0.7, metallicSpec: 0.1 },
  );
  transformGeo(dialRuneRing, 0, 1.47, 0);
  runeParts.push(dialRuneRing);

  // 4. Twin Sweeping Carved Phoenix-Wing Crests (`y = 1.42..3.42m`, radial clearance > 0.98m from prism center)
  const primaryWingSamples: readonly SweptBladeSample[] = [
    { x: 0.62, y: 1.42, z: -0.02, halfW: 0.14, halfD: 0.11, ridge: 0.035 },
    { x: 0.88, y: 1.72, z: -0.04, halfW: 0.19, halfD: 0.12, ridge: 0.045 },
    { x: 1.12, y: 2.14, z: -0.05, halfW: 0.22, halfD: 0.11, ridge: 0.048 },
    { x: 1.24, y: 2.6, z: -0.03, halfW: 0.2, halfD: 0.095, ridge: 0.042 },
    { x: 1.12, y: 3.04, z: 0.0, halfW: 0.15, halfD: 0.075, ridge: 0.035 },
    { x: 0.82, y: 3.42, z: 0.02, halfW: 0.035, halfD: 0.025, ridge: 0.012 },
  ];
  const secondaryWingSamples: readonly SweptBladeSample[] = [
    { x: 0.66, y: 1.38, z: -0.08, halfW: 0.12, halfD: 0.09, ridge: 0.028 },
    { x: 0.98, y: 1.66, z: -0.11, halfW: 0.16, halfD: 0.095, ridge: 0.034 },
    { x: 1.26, y: 2.02, z: -0.12, halfW: 0.17, halfD: 0.085, ridge: 0.032 },
    { x: 1.38, y: 2.42, z: -0.1, halfW: 0.13, halfD: 0.068, ridge: 0.026 },
    { x: 1.24, y: 2.78, z: -0.07, halfW: 0.032, halfD: 0.022, ridge: 0.01 },
  ];
  const innerPlumeSamples: readonly SweptBladeSample[] = [
    { x: 0.68, y: 1.36, z: 0.06, halfW: 0.09, halfD: 0.065, ridge: 0.022 },
    { x: 0.94, y: 1.58, z: 0.07, halfW: 0.11, halfD: 0.068, ridge: 0.024 },
    { x: 1.1, y: 1.88, z: 0.06, halfW: 0.095, halfD: 0.055, ridge: 0.02 },
    { x: 1.04, y: 2.18, z: 0.04, halfW: 0.028, halfD: 0.02, ridge: 0.008 },
  ];

  for (let side = -1; side <= 1; side += 2) {
    staticParts.push(
      buildSunfireWingTier(side, primaryWingSamples, SUN_SANDSTONE_BASE, SUN_SANDSTONE_RIM, 0.22),
    );
    staticParts.push(
      buildSunfireWingTier(side, secondaryWingSamples, SUN_OCHRE_BASE, SUN_OCHRE_RIM, 0.24),
    );
    staticParts.push(
      buildSunfireWingTier(side, innerPlumeSamples, SUN_GOLD_BASE, SUN_GOLD_RIM, 0.44),
    );

    // Swept brushed-gold feather quill rim hugging outer curve of primary wing
    const quillPts: [number, number, number][] = [
      [0.64 * side, 1.44, 0.06],
      [0.92 * side, 1.78, 0.05],
      [1.18 * side, 2.22, 0.04],
      [1.28 * side, 2.68, 0.04],
      [1.14 * side, 3.1, 0.05],
      [0.84 * side, 3.43, 0.05],
    ];
    staticParts.push(
      buildCurvedTubeGeo(quillPts, [0.038, 0.042, 0.04, 0.034, 0.026, 0.012], 6, SUN_GOLD_BASE, SUN_GOLD_RIM, {
        metallicSpec: 0.48,
      }),
    );

    // Glowing molten-amber solar vein inlaid along inner wing face
    const veinPts: [number, number, number][] = [
      [0.68 * side, 1.56, 0.09],
      [0.92 * side, 1.92, 0.08],
      [1.08 * side, 2.38, 0.07],
      [1.06 * side, 2.86, 0.06],
      [0.88 * side, 3.24, 0.05],
    ];
    runeParts.push(
      buildCurvedTubeGeo(
        veinPts,
        [0.018, 0.022, 0.022, 0.018, 0.01],
        6,
        [0.98, 0.88, 0.72],
        [1.0, 0.96, 0.88],
        { decodeSrgb: false, aoStrength: 0.08, metallicSpec: 0.1 },
      ),
    );
  }

  // 5. Levitating Molten-Amber Solar Prism (tall 8-sided faceted bipyramid, linear vertex colors)
  const prismParts: THREE.BufferGeometry[] = [];
  prismParts.push(
    buildFacetedCrystalGeo(
      0.165,
      0.42,
      0.34,
      0.165,
      8,
      [0.96, 0.88, 0.74],
      [1.0, 0.98, 0.92],
      { decodeSrgb: false, metallicSpec: 0.16, rimStrength: 0.42 },
    ),
  );
  // Small equatorial gold crystal girdle studs baked right onto prism waist for visual richness
  const prismBelt = buildFacetedRingGeo(
    0.172,
    0.016,
    6,
    8,
    [0.95, 0.84, 0.62],
    [1.0, 0.96, 0.82],
    { decodeSrgb: false, yScale: 1.0, metallicSpec: 0.2 },
  );
  prismParts.push(prismBelt);
  const sunfirePrism = mergeSculptedGeos(prismParts);

  // 6. Counter-Rotating Gilded Azimuth Rings (`ringA` outer gold, `ringB` inner dark bronze)
  const ringAParts: THREE.BufferGeometry[] = [];
  ringAParts.push(
    buildFacetedRingGeo(0.62, 0.028, 6, 32, SUN_GOLD_BASE, SUN_GOLD_RIM, {
      yScale: 1.35,
      metallicSpec: 0.48,
    }),
  );
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    const stud = buildFacetedCrystalGeo(0.024, 0.044, 0.044, 0.024, 6, SUN_GOLD_BASE, SUN_GOLD_RIM, {
      metallicSpec: 0.5,
    });
    transformGeo(stud, Math.cos(a) * 0.648, 0, Math.sin(a) * 0.648, 0, -a, Math.PI * 0.5);
    ringAParts.push(reBakeAfterTransform(stud, SUN_GOLD_BASE, SUN_GOLD_RIM, { metallicSpec: 0.5 }));
  }
  const sunfireRingA = mergeSculptedGeos(ringAParts);

  const ringBParts: THREE.BufferGeometry[] = [];
  ringBParts.push(
    buildFacetedRingGeo(0.44, 0.024, 6, 28, SUN_BRONZE_BASE, SUN_BRONZE_RIM, {
      yScale: 1.25,
      metallicSpec: 0.42,
    }),
  );
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU;
    const stud = buildFacetedCrystalGeo(0.02, 0.036, 0.036, 0.02, 6, SUN_GOLD_BASE, SUN_GOLD_RIM, {
      metallicSpec: 0.48,
    });
    transformGeo(stud, Math.cos(a) * 0.464, 0, Math.sin(a) * 0.464, 0, -a, Math.PI * 0.5);
    ringBParts.push(reBakeAfterTransform(stud, SUN_GOLD_BASE, SUN_GOLD_RIM, { metallicSpec: 0.48 }));
  }
  const sunfireRingB = mergeSculptedGeos(ringBParts);

  // 7. Base custom GLSL solar aura ring (`y = 0.016m`, 1.38..1.92m cleanly outside Step-1 plinth corner radius 1.34m)
  const sunfireAura = buildPolarDiskGeo(1.38, 1.92, 6, 36, false);

  const sunfireStatic = clampGeoMinY(mergeSculptedGeos(staticParts), 0);
  const sunfireRunes = mergeSculptedGeos(runeParts);

  return {
    sunfireStatic,
    sunfireRunes,
    sunfirePrism,
    sunfireRingA,
    sunfireRingB,
    sunfireAura,
  };
}

// ----------------------------------------------------------------------------
// 4B. Tideglass Wayshrine (`shrine_tideglass`, height ~3.25m, minY = 0.000)
// ----------------------------------------------------------------------------

const TIDE_CORAL_BASE: RGB = [0.8, 0.66, 0.62];
const TIDE_CORAL_RIM: RGB = [0.95, 0.84, 0.78];
const TIDE_PEARL_IN_BASE: RGB = [0.68, 0.78, 0.82];
const TIDE_PEARL_IN_RIM: RGB = [0.88, 0.95, 0.97];
const TIDE_VERDIGRIS_BASE: RGB = [0.24, 0.54, 0.48];
const TIDE_VERDIGRIS_RIM: RGB = [0.54, 0.84, 0.76];
const TIDE_BRASS_BASE: RGB = [0.74, 0.6, 0.32];
const TIDE_BRASS_RIM: RGB = [0.94, 0.82, 0.52];

function buildTideglassGeos(): {
  tideglassStatic: THREE.BufferGeometry;
  tideglassSurface: THREE.BufferGeometry;
  tideglassDroplet: THREE.BufferGeometry;
  tideglassPearl: THREE.BufferGeometry;
} {
  const staticParts: THREE.BufferGeometry[] = [];

  // 1. Stepped coral-blush marble plinth (`minY = 0.000`) wrapped in proud verdigris-bronze moldings
  staticParts.push(
    buildFlutedLoftGeo(
      [
        { y: 0.0, rx: 1.54, rz: 1.54, fluteAmp: 0.02 },
        { y: 0.18, rx: 1.48, rz: 1.48, fluteAmp: 0.02 },
        { y: 0.23, rx: 1.38, rz: 1.38, fluteAmp: 0.015 },
      ],
      24,
      12,
      TIDE_CORAL_BASE,
      TIDE_CORAL_RIM,
      { aoStrength: 0.28, metallicSpec: 0.2 },
    ),
  );
  const mold1 = buildFlutedRingGeo(1.52, 0.04, 6, 48, 12, 0.02, TIDE_VERDIGRIS_BASE, TIDE_VERDIGRIS_RIM, {
    yScale: 1.15,
    metallicSpec: 0.4,
  });
  transformGeo(mold1, 0, 0.175, 0);
  staticParts.push(reBakeAfterTransform(mold1, TIDE_VERDIGRIS_BASE, TIDE_VERDIGRIS_RIM, { metallicSpec: 0.4 }));

  // Step 2 coral-marble dais
  staticParts.push(
    buildFlutedLoftGeo(
      [
        { y: 0.21, rx: 1.18, rz: 1.18, fluteAmp: 0.022 },
        { y: 0.4, rx: 1.12, rz: 1.12, fluteAmp: 0.022 },
        { y: 0.45, rx: 1.02, rz: 1.02, fluteAmp: 0.016 },
      ],
      24,
      12,
      TIDE_CORAL_BASE,
      TIDE_CORAL_RIM,
      { aoStrength: 0.26, metallicSpec: 0.22 },
    ),
  );
  const mold2 = buildFlutedRingGeo(1.155, 0.038, 6, 48, 12, 0.022, TIDE_VERDIGRIS_BASE, TIDE_VERDIGRIS_RIM, {
    yScale: 1.15,
    metallicSpec: 0.4,
  });
  transformGeo(mold2, 0, 0.395, 0);
  staticParts.push(reBakeAfterTransform(mold2, TIDE_VERDIGRIS_BASE, TIDE_VERDIGRIS_RIM, { metallicSpec: 0.4 }));

  // 2. Sculpted fluted coral-marble pedestal column (`y = 0.42..0.84m`)
  staticParts.push(
    buildFlutedLoftGeo(
      [
        { y: 0.42, rx: 0.72, rz: 0.72, fluteAmp: 0.04 },
        { y: 0.56, rx: 0.5, rz: 0.5, fluteAmp: 0.065 },
        { y: 0.72, rx: 0.44, rz: 0.44, fluteAmp: 0.065 },
        { y: 0.84, rx: 0.58, rz: 0.58, fluteAmp: 0.045 },
      ],
      24,
      12,
      TIDE_CORAL_BASE,
      TIDE_CORAL_RIM,
      { aoStrength: 0.28, metallicSpec: 0.22 },
    ),
  );
  const waistCollar = buildFlutedRingGeo(0.495, 0.036, 6, 48, 12, 0.062, TIDE_BRASS_BASE, TIDE_BRASS_RIM, {
    yScale: 1.2,
    metallicSpec: 0.44,
  });
  transformGeo(waistCollar, 0, 0.64, 0);
  staticParts.push(reBakeAfterTransform(waistCollar, TIDE_BRASS_BASE, TIDE_BRASS_RIM, { metallicSpec: 0.44 }));

  // 3. TRUE OPEN-RIMMED HOLLOW FLUTED SCALLOP-SHELL BASIN (`y = 0.78..1.38m`, inner floor `y = 0.94m`)
  const basinProfile: readonly { r: number; y: number; fluteAmp: number }[] = [
    // Exterior fluted scallop shell climbing upward & flaring outward
    { r: 0.46, y: 0.78, fluteAmp: 0.03 },
    { r: 0.68, y: 0.9, fluteAmp: 0.055 },
    { r: 0.9, y: 1.08, fluteAmp: 0.072 },
    { r: 1.04, y: 1.26, fluteAmp: 0.078 },
    { r: 1.07, y: 1.35, fluteAmp: 0.072 },
    // Rolled scalloped lip crest
    { r: 1.01, y: 1.39, fluteAmp: 0.056 },
    // Open hollow interior bowl descending smoothly to recessed pearl-shell floor
    { r: 0.93, y: 1.35, fluteAmp: 0.04 },
    { r: 0.89, y: 1.22, fluteAmp: 0.022 },
    { r: 0.84, y: 1.09, fluteAmp: 0.015 },
    { r: 0.66, y: 0.98, fluteAmp: 0.008 },
    { r: 0.32, y: 0.94, fluteAmp: 0.0 },
  ];
  staticParts.push(
    buildOpenFlutedBasinGeo(
      basinProfile,
      36,
      12,
      TIDE_CORAL_BASE,
      TIDE_CORAL_RIM,
      TIDE_PEARL_IN_BASE,
      TIDE_PEARL_IN_RIM,
      6,
    ),
  );

  // Proud 12-lobe scalloped verdigris-bronze rim collar hugging the outer basin under-lip (continuous past every flute crest, clear of inner water!)
  const basinLipTrim = buildFlutedRingGeo(1.068, 0.036, 6, 48, 12, 0.076, TIDE_VERDIGRIS_BASE, TIDE_VERDIGRIS_RIM, {
    yScale: 1.05,
    metallicSpec: 0.42,
  });
  transformGeo(basinLipTrim, 0, 1.28, 0);
  staticParts.push(
    reBakeAfterTransform(basinLipTrim, TIDE_VERDIGRIS_BASE, TIDE_VERDIGRIS_RIM, { metallicSpec: 0.42 }),
  );

  // 4. Twin Sweeping Coral-Marble & Verdigris-Bronze Ocean Wave-Crest Arches (`y = 0.40..3.25m`)
  // Anchored cleanly into Step 2 dais shoulders and flared outward around the fluted shell rim
  // for crisp outer basin clearance, flowing C1-tangently at (0.42, 3.24) into the verdigris volutes!
  const waveArchSamples: readonly SweptBladeSample[] = [
    { x: 0.96, y: 0.4, z: 0.0, halfW: 0.14, halfD: 0.14, ridge: 0.032 },
    { x: 1.22, y: 0.88, z: 0.0, halfW: 0.15, halfD: 0.13, ridge: 0.036 },
    { x: 1.38, y: 1.46, z: 0.0, halfW: 0.16, halfD: 0.125, ridge: 0.04 },
    { x: 1.34, y: 2.04, z: 0.0, halfW: 0.15, halfD: 0.115, ridge: 0.038 },
    { x: 1.12, y: 2.6, z: 0.0, halfW: 0.135, halfD: 0.098, ridge: 0.034 },
    { x: 0.78, y: 3.06, z: 0.0, halfW: 0.102, halfD: 0.078, ridge: 0.025 },
    { x: 0.58, y: 3.21, z: 0.0, halfW: 0.074, halfD: 0.06, ridge: 0.018 },
    { x: 0.42, y: 3.24, z: 0.0, halfW: 0.048, halfD: 0.046, ridge: 0.012 },
  ];

  for (let side = -1; side <= 1; side += 2) {
    // Main coral-marble sweeping wave arch
    const archSamples: SweptBladeSample[] = [];
    for (let i = 0; i < waveArchSamples.length; i++) {
      const s = waveArchSamples[i];
      archSamples.push({
        x: s.x * side,
        y: s.y,
        z: s.z,
        halfW: s.halfW,
        halfD: s.halfD,
        ridge: s.ridge,
      });
    }
    staticParts.push(
      buildSweptBladeGeo(archSamples, TIDE_CORAL_BASE, TIDE_CORAL_RIM, {
        aoStrength: 0.24,
        metallicSpec: 0.22,
        rimStrength: 0.44,
      }),
    );

    // Secondary cresting sea-wave fin flaring outward along the upper shoulder
    const crestFinSamples: SweptBladeSample[] = [
      { x: 1.34 * side, y: 1.62, z: -0.05, halfW: 0.09, halfD: 0.07, ridge: 0.02 },
      { x: 1.48 * side, y: 2.06, z: -0.06, halfW: 0.11, halfD: 0.07, ridge: 0.024 },
      { x: 1.42 * side, y: 2.54, z: -0.05, halfW: 0.09, halfD: 0.055, ridge: 0.02 },
      { x: 1.18 * side, y: 2.94, z: -0.03, halfW: 0.03, halfD: 0.022, ridge: 0.008 },
    ];
    staticParts.push(
      buildSweptBladeGeo(crestFinSamples, TIDE_VERDIGRIS_BASE, TIDE_VERDIGRIS_RIM, {
        aoStrength: 0.22,
        metallicSpec: 0.38,
        rimStrength: 0.45,
      }),
    );

    // Scrolled verdigris-bronze sea-foam volute spiral starting seamlessly at exact arch crest tip (0.42, 3.24)
    const volutePts: [number, number, number][] = [];
    const voluteRads: number[] = [];
    const voluteSteps = 16;
    const tipX = 0.42;
    const tipY = 3.24;
    const thetaStart = Math.PI * 0.46;
    const thetaEnd = Math.PI * 2.18;
    const rStart = 0.165;
    const rEnd = 0.03;
    const vCenterX = tipX - Math.cos(thetaStart) * rStart;
    const vCenterY = tipY - Math.sin(thetaStart) * rStart;
    for (let v = 0; v <= voluteSteps; v++) {
      const u = v / voluteSteps;
      const theta = lerp(thetaStart, thetaEnd, u);
      const rad = lerp(rStart, rEnd, u);
      const cx = (vCenterX + Math.cos(theta) * rad) * side;
      const cy = vCenterY + Math.sin(theta) * rad;
      volutePts.push([cx, cy, 0]);
      voluteRads.push(lerp(0.05, 0.015, u));
    }
    staticParts.push(
      buildCurvedTubeGeo(volutePts, voluteRads, 6, TIDE_VERDIGRIS_BASE, TIDE_VERDIGRIS_RIM, {
        metallicSpec: 0.42,
      }),
    );

    // Inner bronze wave-ribbon inlay tracing the flared arch belly up to the volute collar
    const ribPts: [number, number, number][] = [
      [0.95 * side, 0.56, 0.11],
      [1.18 * side, 1.12, 0.11],
      [1.27 * side, 1.72, 0.1],
      [1.18 * side, 2.34, 0.09],
      [0.91 * side, 2.88, 0.074],
      [0.54 * side, 3.19, 0.054],
    ];
    staticParts.push(
      buildCurvedTubeGeo(ribPts, [0.028, 0.03, 0.028, 0.026, 0.022, 0.014], 6, TIDE_BRASS_BASE, TIDE_BRASS_RIM, {
        metallicSpec: 0.46,
      }),
    );
  }

  // 5. Swirling GLSL Tide Surface disk (`y = 1.18m`, radius 0.85m -> fits cleanly inside 0.88m inner bowl!)
  const tideglassSurface = buildPolarDiskGeo(0.0, 0.85, 8, 36, false);

  // 6. Hovering Faceted Aquamarine Teardrop Core (8-sided sculpted droplet, linear vertex colors)
  const tideglassDroplet = buildSculptedLoft(
    [
      { y: -0.22, rx: 0.02, rz: 0.02 },
      { y: -0.14, rx: 0.145, rz: 0.145 },
      { y: -0.04, rx: 0.175, rz: 0.175 },
      { y: 0.08, rx: 0.135, rz: 0.135 },
      { y: 0.2, rx: 0.072, rz: 0.072 },
      { y: 0.3, rx: 0.014, rz: 0.014 },
    ],
    8,
    [0.82, 0.96, 1.0],
    [0.94, 1.0, 1.0],
    { aoStrength: 0.1, metallicSpec: 0.22, decodeSrgb: false },
  );

  // 7. Orbiting Sea-Pearl Mote (faceted pearl droplet, >= 36 verts)
  const tideglassPearl = buildFacetedCrystalGeo(
    0.052,
    0.068,
    0.062,
    0.052,
    6,
    [0.88, 0.98, 1.0],
    [1.0, 1.0, 1.0],
    { decodeSrgb: false, metallicSpec: 0.24, rimStrength: 0.44 },
  );

  const tideglassStatic = clampGeoMinY(mergeSculptedGeos(staticParts), 0);

  return {
    tideglassStatic,
    tideglassSurface,
    tideglassDroplet,
    tideglassPearl,
  };
}

// ----------------------------------------------------------------------------
// 4C. Gale Wayshrine (`shrine_gale`, height ~3.65m, minY = 0.000)
// ----------------------------------------------------------------------------

const GALE_GRANITE_BASE: RGB = [0.48, 0.53, 0.59];
const GALE_GRANITE_RIM: RGB = [0.74, 0.8, 0.86];
const GALE_SLATE_BASE: RGB = [0.34, 0.4, 0.47];
const GALE_SLATE_RIM: RGB = [0.6, 0.68, 0.76];
const GALE_BRONZE_BASE: RGB = [0.68, 0.52, 0.28];
const GALE_BRONZE_RIM: RGB = [0.94, 0.78, 0.46];
const GALE_DARK_BRONZE_BASE: RGB = [0.34, 0.28, 0.22];
const GALE_DARK_BRONZE_RIM: RGB = [0.64, 0.54, 0.38];

function buildGaleGeos(): {
  galeStatic: THREE.BufferGeometry;
  galeCompassRunes: THREE.BufferGeometry;
  galeWhirl: THREE.BufferGeometry;
  galeHarpString: THREE.BufferGeometry;
  galeAnemometer: THREE.BufferGeometry;
} {
  const staticParts: THREE.BufferGeometry[] = [];
  const compassRuneParts: THREE.BufferGeometry[] = [];

  // 1. Wide Chamfered Alpine-Granite Octagonal Wind-Compass Dais (`y = 0.000..0.42m`)
  staticParts.push(
    buildFlutedLoftGeo(
      [
        { y: 0.0, rx: 1.62, rz: 1.62, twist: Math.PI / 8 },
        { y: 0.18, rx: 1.56, rz: 1.56, twist: Math.PI / 8 },
        { y: 0.23, rx: 1.46, rz: 1.46, twist: Math.PI / 8 },
      ],
      8,
      0,
      GALE_SLATE_BASE,
      GALE_SLATE_RIM,
      { aoStrength: 0.3, metallicSpec: 0.18 },
    ),
  );
  staticParts.push(
    buildFlutedLoftGeo(
      [
        { y: 0.21, rx: 1.38, rz: 1.38, twist: Math.PI / 8 },
        { y: 0.38, rx: 1.34, rz: 1.34, twist: Math.PI / 8 },
        { y: 0.42, rx: 1.26, rz: 1.26, twist: Math.PI / 8 },
      ],
      8,
      0,
      GALE_GRANITE_BASE,
      GALE_GRANITE_RIM,
      { aoStrength: 0.26, metallicSpec: 0.2 },
    ),
  );

  // Proud engraved antique-bronze azimuth compass bezel collar
  const compassBezel = buildFacetedRingGeo(1.22, 0.036, 6, 24, GALE_BRONZE_BASE, GALE_BRONZE_RIM, {
    yScale: 0.9,
    metallicSpec: 0.44,
  });
  transformGeo(compassBezel, 0, 0.43, 0);
  staticParts.push(
    reBakeAfterTransform(compassBezel, GALE_BRONZE_BASE, GALE_BRONZE_RIM, { metallicSpec: 0.44 }),
  );

  // 8 proud sculpted antique-bronze cardinal & ordinal wind-rose compass points
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    const isCardinal = i % 2 === 0;
    const len = isCardinal ? 0.92 : 0.68;
    const ptr = buildChamferedSlabGeo(
      isCardinal ? 0.11 : 0.075,
      0.042,
      len,
      0.012,
      GALE_BRONZE_BASE,
      GALE_BRONZE_RIM,
      { topTaperX: 0.22, topTaperZ: 0.88, metallicSpec: 0.45 },
    );
    transformGeo(ptr, Math.sin(a) * (0.24 + len * 0.46), 0.415, Math.cos(a) * (0.24 + len * 0.46), 0, a, 0);
    staticParts.push(
      reBakeAfterTransform(ptr, GALE_BRONZE_BASE, GALE_BRONZE_RIM, { metallicSpec: 0.45 }),
    );
  }
  // Central bronze wind-rose boss hub
  staticParts.push(
    buildSculptedLoft(
      [
        { y: 0.41, rx: 0.28, rz: 0.28 },
        { y: 0.47, rx: 0.22, rz: 0.22 },
        { y: 0.51, rx: 0.09, rz: 0.09 },
      ],
      8,
      GALE_BRONZE_BASE,
      GALE_BRONZE_RIM,
      { metallicSpec: 0.46 },
    ),
  );

  // Luminous pale-gold compass inlay ring
  const compassGlowRing = buildFacetedRingGeo(
    0.94,
    0.018,
    6,
    24,
    [0.98, 0.95, 0.82],
    [1.0, 0.99, 0.92],
    { decodeSrgb: false, yScale: 0.65, metallicSpec: 0.1 },
  );
  transformGeo(compassGlowRing, 0, 0.435, 0);
  compassRuneParts.push(compassGlowRing);

  // 2. Twin Asymmetrical Swept Wind-Harp Granite Monolith Wings (`y = 0.38..3.22m` & `2.86m`)
  // Left wing (taller soaring stone sail, inner edge around x = -0.44m for clean harp-string anchoring)
  const leftWingSamples: readonly SweptBladeSample[] = [
    { x: -0.78, y: 0.36, z: 0.0, halfW: 0.34, halfD: 0.21, ridge: 0.055 },
    { x: -0.82, y: 0.92, z: -0.02, halfW: 0.36, halfD: 0.19, ridge: 0.058 },
    { x: -0.86, y: 1.56, z: -0.03, halfW: 0.38, halfD: 0.17, ridge: 0.055 },
    { x: -0.82, y: 2.18, z: -0.02, halfW: 0.35, halfD: 0.145, ridge: 0.048 },
    { x: -0.68, y: 2.74, z: 0.0, halfW: 0.25, halfD: 0.12, ridge: 0.038 },
    { x: -0.46, y: 3.18, z: 0.0, halfW: 0.12, halfD: 0.09, ridge: 0.024 },
  ];
  staticParts.push(
    buildSweptBladeGeo(leftWingSamples, GALE_GRANITE_BASE, GALE_GRANITE_RIM, {
      aoStrength: 0.26,
      metallicSpec: 0.22,
      rimStrength: 0.46,
    }),
  );

  // Left wing sculpted outer trailing slate-granite fin
  const leftFinSamples: readonly SweptBladeSample[] = [
    { x: -1.04, y: 0.56, z: -0.06, halfW: 0.15, halfD: 0.11, ridge: 0.03 },
    { x: -1.24, y: 1.24, z: -0.08, halfW: 0.18, halfD: 0.1, ridge: 0.032 },
    { x: -1.26, y: 1.98, z: -0.07, halfW: 0.16, halfD: 0.085, ridge: 0.028 },
    { x: -1.04, y: 2.66, z: -0.04, halfW: 0.04, halfD: 0.03, ridge: 0.012 },
  ];
  staticParts.push(
    buildSweptBladeGeo(leftFinSamples, GALE_SLATE_BASE, GALE_SLATE_RIM, {
      aoStrength: 0.28,
      metallicSpec: 0.2,
      rimStrength: 0.44,
    }),
  );

  // Right wing (dynamic companion stone sail sweeping to y = 2.88m)
  const rightWingSamples: readonly SweptBladeSample[] = [
    { x: 0.78, y: 0.36, z: 0.0, halfW: 0.34, halfD: 0.21, ridge: 0.055 },
    { x: 0.82, y: 0.94, z: 0.02, halfW: 0.35, halfD: 0.19, ridge: 0.056 },
    { x: 0.85, y: 1.58, z: 0.03, halfW: 0.36, halfD: 0.165, ridge: 0.052 },
    { x: 0.8, y: 2.18, z: 0.02, halfW: 0.31, halfD: 0.135, ridge: 0.044 },
    { x: 0.64, y: 2.64, z: 0.0, halfW: 0.2, halfD: 0.1, ridge: 0.032 },
    { x: 0.44, y: 2.9, z: 0.0, halfW: 0.06, halfD: 0.045, ridge: 0.016 },
  ];
  staticParts.push(
    buildSweptBladeGeo(rightWingSamples, GALE_GRANITE_BASE, GALE_GRANITE_RIM, {
      aoStrength: 0.26,
      metallicSpec: 0.22,
      rimStrength: 0.46,
    }),
  );

  // Right wing sculpted outer trailing slate-granite fin
  const rightFinSamples: readonly SweptBladeSample[] = [
    { x: 1.04, y: 0.56, z: 0.06, halfW: 0.14, halfD: 0.1, ridge: 0.028 },
    { x: 1.2, y: 1.22, z: 0.08, halfW: 0.16, halfD: 0.095, ridge: 0.03 },
    { x: 1.18, y: 1.9, z: 0.07, halfW: 0.14, halfD: 0.08, ridge: 0.024 },
    { x: 0.96, y: 2.48, z: 0.04, halfW: 0.036, halfD: 0.028, ridge: 0.01 },
  ];
  staticParts.push(
    buildSweptBladeGeo(rightFinSamples, GALE_SLATE_BASE, GALE_SLATE_RIM, {
      aoStrength: 0.28,
      metallicSpec: 0.2,
      rimStrength: 0.44,
    }),
  );

  // Sculpted stone footing sockets anchoring both wings firmly onto the compass dais
  for (let side = -1; side <= 1; side += 2) {
    const foot = buildSculptedLoft(
      [
        { y: 0.38, rx: 0.42, rz: 0.34 },
        { y: 0.52, rx: 0.38, rz: 0.28 },
        { y: 0.64, rx: 0.32, rz: 0.22 },
      ],
      8,
      GALE_SLATE_BASE,
      GALE_SLATE_RIM,
      { aoStrength: 0.3, metallicSpec: 0.18 },
    );
    transformGeo(foot, 0.78 * side, 0, 0);
    staticParts.push(reBakeAfterTransform(foot, GALE_SLATE_BASE, GALE_SLATE_RIM, { metallicSpec: 0.18 }));
  }

  // Swept antique-bronze wind-vane ribs mirrored onto BOTH front (+Z) & back (-Z) faces of both granite monolith wings
  const leftRibBase: readonly [number, number, number, number][] = [
    [-0.92, 0.54, 0.0, 0.18],
    [-1.02, 1.26, -0.02, 0.17],
    [-1.02, 2.02, -0.03, 0.15],
    [-0.82, 2.68, -0.01, 0.115],
    [-0.5, 3.16, 0.0, 0.07],
  ];
  const rightRibBase: readonly [number, number, number, number][] = [
    [0.92, 0.54, 0.0, 0.18],
    [1.0, 1.24, 0.02, 0.17],
    [0.98, 1.96, 0.03, 0.145],
    [0.78, 2.54, 0.01, 0.105],
    [0.48, 2.88, 0.0, 0.045],
  ];
  for (let zSign = -1; zSign <= 1; zSign += 2) {
    const leftPts: [number, number, number][] = leftRibBase.map(([rx, ry, zc, zd]) => [
      rx,
      ry,
      zc + zSign * zd,
    ]);
    staticParts.push(
      buildCurvedTubeGeo(leftPts, [0.036, 0.034, 0.03, 0.026, 0.018], 6, GALE_BRONZE_BASE, GALE_BRONZE_RIM, {
        metallicSpec: 0.46,
      }),
    );
    const rightPts: [number, number, number][] = rightRibBase.map(([rx, ry, zc, zd]) => [
      rx,
      ry,
      zc + zSign * zd,
    ]);
    staticParts.push(
      buildCurvedTubeGeo(rightPts, [0.036, 0.034, 0.03, 0.024, 0.016], 6, GALE_BRONZE_BASE, GALE_BRONZE_RIM, {
        metallicSpec: 0.46,
      }),
    );
  }

  // Proud bronze harp-string anchor pins embedded cleanly along both inner monolith edges
  for (let i = 0; i < GALE_STRING_COUNT; i++) {
    const sy = GALE_STRING_Y[i];
    for (let side = -1; side <= 1; side += 2) {
      const pin = buildFacetedCrystalGeo(0.034, 0.045, 0.045, 0.034, 6, GALE_BRONZE_BASE, GALE_BRONZE_RIM, {
        metallicSpec: 0.48,
      });
      transformGeo(pin, 0.48 * side, sy, 0, 0, 0, Math.PI * 0.5);
      staticParts.push(reBakeAfterTransform(pin, GALE_BRONZE_BASE, GALE_BRONZE_RIM, { metallicSpec: 0.48 }));
    }
  }

  // Stationary dark-bronze finial mast crowning the taller left monolith wing (`y = 3.10..3.46m`)
  const mast = buildSculptedLoft(
    [
      { y: 3.1, rx: 0.11, rz: 0.11 },
      { y: 3.22, rx: 0.085, rz: 0.085 },
      { y: 3.28, rx: 0.052, rz: 0.052 },
      { y: 3.45, rx: 0.032, rz: 0.032 },
    ],
    8,
    GALE_DARK_BRONZE_BASE,
    GALE_DARK_BRONZE_RIM,
    { metallicSpec: 0.42 },
  );
  transformGeo(mast, -0.46, 0, 0);
  staticParts.push(
    reBakeAfterTransform(mast, GALE_DARK_BRONZE_BASE, GALE_DARK_BRONZE_RIM, { metallicSpec: 0.42 }),
  );
  const mastCollar = buildFacetedRingGeo(0.092, 0.022, 6, 12, GALE_BRONZE_BASE, GALE_BRONZE_RIM, {
    yScale: 1.2,
    metallicSpec: 0.48,
  });
  transformGeo(mastCollar, -0.46, 3.22, 0);
  staticParts.push(reBakeAfterTransform(mastCollar, GALE_BRONZE_BASE, GALE_BRONZE_RIM, { metallicSpec: 0.48 }));

  // 3. Single Luminous Pale-Gold Resonance Harp-String (`x = -0.48..+0.48m`, 6-sided faceted chord, >= 72 verts!)
  const stringPts: [number, number, number][] = [
    [-0.48, 0, 0],
    [-0.24, 0, 0],
    [0.0, 0, 0],
    [0.24, 0, 0],
    [0.48, 0, 0],
  ];
  const galeHarpString = buildCurvedTubeGeo(
    stringPts,
    [0.013, 0.011, 0.01, 0.011, 0.013],
    6,
    [0.98, 0.96, 0.84],
    [1.0, 1.0, 0.94],
    { decodeSrgb: false, aoStrength: 0.06, metallicSpec: 0.1 },
  );

  // 4. Spinning Antique-Bronze 4-Cup Hemispherical Anemometer + Directional Tail-Fin (centered at pivot `0, 0, 0`)
  const anemParts: THREE.BufferGeometry[] = [];
  // Spinner hub + finial spire (reaches +0.22m above pivot at y = 3.44m -> top at y = 3.66m!)
  anemParts.push(
    buildSculptedLoft(
      [
        { y: -0.04, rx: 0.048, rz: 0.048 },
        { y: 0.0, rx: 0.062, rz: 0.062 },
        { y: 0.05, rx: 0.046, rz: 0.046 },
        { y: 0.14, rx: 0.022, rz: 0.022 },
        { y: 0.22, rx: 0.004, rz: 0.004 },
      ],
      8,
      GALE_BRONZE_BASE,
      GALE_BRONZE_RIM,
      { metallicSpec: 0.48 },
    ),
  );

  // 4 radial bronze arms + sculpted hollow-faced hemispherical wind-cups
  for (let c = 0; c < 4; c++) {
    const a = (c / 4) * TAU;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const arm = buildCurvedTubeGeo(
      [
        [ca * 0.04, 0, sa * 0.04],
        [ca * 0.16, 0.006, sa * 0.16],
        [ca * 0.27, 0.01, sa * 0.27],
      ],
      [0.014, 0.012, 0.011],
      6,
      GALE_DARK_BRONZE_BASE,
      GALE_DARK_BRONZE_RIM,
      { metallicSpec: 0.44 },
    );
    anemParts.push(arm);

    const cup = buildHemisphereCupGeo(0.062, 0.013, GALE_BRONZE_BASE, GALE_BRONZE_RIM);
    // Orient cup mouth tangentially around Y so all 4 catch the wind coherently
    transformGeo(cup, ca * 0.28, 0.01, sa * 0.28, 0, -a, 0);
    anemParts.push(reBakeAfterTransform(cup, GALE_BRONZE_BASE, GALE_BRONZE_RIM, { metallicSpec: 0.48 }));
  }

  // Swept aerodynamic directional tail-fin & pointer spear on upper vane cross-bar (`y = +0.08m`)
  const vaneBar = buildCurvedTubeGeo(
    [
      [-0.24, 0.085, 0],
      [0.0, 0.085, 0],
      [0.34, 0.085, 0],
    ],
    [0.009, 0.013, 0.011],
    6,
    GALE_DARK_BRONZE_BASE,
    GALE_DARK_BRONZE_RIM,
    { metallicSpec: 0.44 },
  );
  anemParts.push(vaneBar);

  // Front directional arrowhead spear at x = -0.25m
  const spear = buildFacetedCrystalGeo(0.022, 0.085, 0.03, 0.018, 6, GALE_BRONZE_BASE, GALE_BRONZE_RIM, {
    metallicSpec: 0.5,
  });
  transformGeo(spear, -0.24, 0.085, 0, 0, 0, Math.PI * 0.5);
  anemParts.push(reBakeAfterTransform(spear, GALE_BRONZE_BASE, GALE_BRONZE_RIM, { metallicSpec: 0.5 }));

  // Sculpted swept tail-fin at x = +0.20..+0.39m
  const tailFin = buildSweptBladeGeo(
    [
      { x: 0.19, y: 0.085, z: 0, halfW: 0.026, halfD: 0.012, ridge: 0.004 },
      { x: 0.28, y: 0.125, z: 0, halfW: 0.056, halfD: 0.011, ridge: 0.004 },
      { x: 0.38, y: 0.155, z: 0, halfW: 0.068, halfD: 0.009, ridge: 0.003 },
      { x: 0.42, y: 0.085, z: 0, halfW: 0.024, halfD: 0.008, ridge: 0.003 },
    ],
    GALE_BRONZE_BASE,
    GALE_BRONZE_RIM,
    { metallicSpec: 0.48, aoStrength: 0.18 },
  );
  anemParts.push(tailFin);

  const galeAnemometer = mergeSculptedGeos(anemParts);

  // 5. Subtle wind-compass spiral aura disk at `y = 0.472m` (strictly above bronze compass spokes)
  const galeWhirl = buildPolarDiskGeo(0.28, 1.24, 6, 36, false);

  const galeStatic = clampGeoMinY(mergeSculptedGeos(staticParts), 0);
  const galeCompassRunes = mergeSculptedGeos(compassRuneParts);

  return {
    galeStatic,
    galeCompassRunes,
    galeWhirl,
    galeHarpString,
    galeAnemometer,
  };
}

// ----------------------------------------------------------------------------
// 4D. Starfall Wayshrine (`shrine_starfall`, height ~3.75m, minY = 0.000)
// ----------------------------------------------------------------------------

const STAR_BASALT_BASE: RGB = [0.18, 0.2, 0.28];
const STAR_BASALT_RIM: RGB = [0.46, 0.54, 0.68];
const STAR_OBSIDIAN_BASE: RGB = [0.1, 0.12, 0.18];
const STAR_OBSIDIAN_RIM: RGB = [0.4, 0.5, 0.7];
const STAR_SILVER_BASE: RGB = [0.76, 0.8, 0.88];
const STAR_SILVER_RIM: RGB = [0.96, 0.98, 1.0];
const STAR_GOLD_BASE: RGB = [0.86, 0.76, 0.46];
const STAR_GOLD_RIM: RGB = [1.0, 0.92, 0.68];

const STAR_LANTERN_CORNERS: readonly (readonly [number, number])[] = [
  [1.18, 1.18],
  [-1.18, 1.18],
  [-1.18, -1.18],
  [1.18, -1.18],
];

function buildStarfallGeos(): {
  starfallStatic: THREE.BufferGeometry;
  starfallArmillaryA: THREE.BufferGeometry;
  starfallArmillaryB: THREE.BufferGeometry;
  starfallArmillaryC: THREE.BufferGeometry;
  starfallCore: THREE.BufferGeometry;
  starfallLanternCrystals: THREE.BufferGeometry;
  starfallHalo: THREE.BufferGeometry;
} {
  const staticParts: THREE.BufferGeometry[] = [];
  const lanternCrystalParts: THREE.BufferGeometry[] = [];

  // 1. Stepped Octagonal Midnight-Basalt Dais (`minY = 0.000`) with proud burnished-silver meridian stripes
  staticParts.push(
    buildFlutedLoftGeo(
      [
        { y: 0.0, rx: 1.5, rz: 1.5, twist: Math.PI / 8 },
        { y: 0.2, rx: 1.44, rz: 1.44, twist: Math.PI / 8 },
        { y: 0.24, rx: 1.36, rz: 1.36, twist: Math.PI / 8 },
      ],
      8,
      0,
      STAR_BASALT_BASE,
      STAR_BASALT_RIM,
      { aoStrength: 0.28, metallicSpec: 0.24 },
    ),
  );
  const daisSilverRing1 = buildFacetedRingGeo(1.46, 0.032, 6, 8, STAR_SILVER_BASE, STAR_SILVER_RIM, {
    yScale: 1.15,
    angleOffset: Math.PI / 8,
    metallicSpec: 0.48,
  });
  transformGeo(daisSilverRing1, 0, 0.18, 0);
  staticParts.push(
    reBakeAfterTransform(daisSilverRing1, STAR_SILVER_BASE, STAR_SILVER_RIM, { metallicSpec: 0.48 }),
  );

  // Step 2 basalt dais
  staticParts.push(
    buildFlutedLoftGeo(
      [
        { y: 0.22, rx: 1.16, rz: 1.16, twist: Math.PI / 8 },
        { y: 0.42, rx: 1.1, rz: 1.1, twist: Math.PI / 8 },
        { y: 0.46, rx: 1.0, rz: 1.0, twist: Math.PI / 8 },
      ],
      8,
      0,
      STAR_BASALT_BASE,
      STAR_BASALT_RIM,
      { aoStrength: 0.26, metallicSpec: 0.26 },
    ),
  );
  const daisSilverRing2 = buildFacetedRingGeo(1.13, 0.03, 6, 8, STAR_SILVER_BASE, STAR_SILVER_RIM, {
    yScale: 1.15,
    angleOffset: Math.PI / 8,
    metallicSpec: 0.48,
  });
  transformGeo(daisSilverRing2, 0, 0.41, 0);
  staticParts.push(
    reBakeAfterTransform(daisSilverRing2, STAR_SILVER_BASE, STAR_SILVER_RIM, { metallicSpec: 0.48 }),
  );

  // 4 proud burnished-silver meridian stripe inlays crossing the stepped dais
  for (let m = 0; m < 4; m++) {
    const a = (m / 4) * TAU;
    const bar = buildChamferedSlabGeo(0.068, 0.034, 0.78, 0.01, STAR_SILVER_BASE, STAR_SILVER_RIM, {
      metallicSpec: 0.5,
    });
    transformGeo(bar, Math.sin(a) * 0.76, 0.45, Math.cos(a) * 0.76, 0, a, 0);
    staticParts.push(reBakeAfterTransform(bar, STAR_SILVER_BASE, STAR_SILVER_RIM, { metallicSpec: 0.5 }));
  }

  // 2. Tapered 12-Fluted Dark-Basalt Observatory Pillar (`y = 0.44..2.20m`) collared in burnished silver
  staticParts.push(
    buildFlutedLoftGeo(
      [
        { y: 0.44, rx: 0.68, rz: 0.68, fluteAmp: 0.02 },
        { y: 0.62, rx: 0.52, rz: 0.52, fluteAmp: 0.05 },
        { y: 1.18, rx: 0.43, rz: 0.43, fluteAmp: 0.062 },
        { y: 1.78, rx: 0.37, rz: 0.37, fluteAmp: 0.055 },
        { y: 2.04, rx: 0.44, rz: 0.44, fluteAmp: 0.03 },
        { y: 2.2, rx: 0.54, rz: 0.54, fluteAmp: 0.015 },
      ],
      24,
      12,
      STAR_BASALT_BASE,
      STAR_BASALT_RIM,
      { aoStrength: 0.28, metallicSpec: 0.26 },
    ),
  );

  // 3 proud burnished-silver observatory pillar collar bands
  const collarYs: readonly [number, number][] = [
    [0.64, 0.55],
    [1.34, 0.45],
    [2.16, 0.56],
  ];
  for (let i = 0; i < collarYs.length; i++) {
    const [cy, cr] = collarYs[i];
    const cBand = buildFacetedRingGeo(cr, 0.032, 6, 20, STAR_SILVER_BASE, STAR_SILVER_RIM, {
      yScale: 1.2,
      metallicSpec: 0.5,
    });
    transformGeo(cBand, 0, cy, 0);
    staticParts.push(reBakeAfterTransform(cBand, STAR_SILVER_BASE, STAR_SILVER_RIM, { metallicSpec: 0.5 }));
  }

  // 3. Stationary Outer Burnished-Silver Meridian Cradle Arch + Polar Star-Spire Finial (`y = 2.18..3.76m`)
  // Centered at (0, 2.95, 0) with radius 0.78m -> cleanly clears outer rotating armillary ring (maxR = 0.685m)!
  const cradlePts: [number, number, number][] = [];
  const cradleRads: number[] = [];
  const cradleSegs = 22;
  for (let i = 0; i <= cradleSegs; i++) {
    const u = i / cradleSegs;
    // Sweeps from lower left (-148 deg) through bottom (-90 deg) up right side to polar apex (+90 deg)
    const ang = lerp(-Math.PI * 0.84, Math.PI * 0.52, u);
    const rx = Math.cos(ang) * 0.78;
    const ry = 2.95 + Math.sin(ang) * 0.78;
    cradlePts.push([rx, ry, 0]);
    cradleRads.push(lerp(0.038, 0.028, u));
  }
  staticParts.push(
    buildCurvedTubeGeo(cradlePts, cradleRads, 6, STAR_SILVER_BASE, STAR_SILVER_RIM, {
      metallicSpec: 0.5,
    }),
  );

  // Short sturdy silver pedestal strut anchoring the bottom of the meridian cradle to the capital (`y = 2.16..2.22m`)
  staticParts.push(
    buildSculptedLoft(
      [
        { y: 2.16, rx: 0.16, rz: 0.16 },
        { y: 2.23, rx: 0.08, rz: 0.08 },
      ],
      8,
      STAR_SILVER_BASE,
      STAR_SILVER_RIM,
      { metallicSpec: 0.5 },
    ),
  );

  // Celestial silver-and-gold polar star-spire finial atop the cradle (`y = 3.70..3.80m`, height ~3.76m!)
  const topFinial = buildFacetedCrystalGeo(0.052, 0.11, 0.05, 0.052, 8, STAR_GOLD_BASE, STAR_GOLD_RIM, {
    metallicSpec: 0.5,
  });
  transformGeo(topFinial, 0, 3.71, 0);
  staticParts.push(reBakeAfterTransform(topFinial, STAR_GOLD_BASE, STAR_GOLD_RIM, { metallicSpec: 0.5 }));

  // 4. Four Grounded Dark-Basalt & Burnished-Silver Crystal Lantern Sconces (`minY = 0.000` at [+-1.18, +-1.18], r = 1.67m)
  // Positioned cleanly outside `daisSilverRing1` and linked to Step 1 by low radial basalt/silver buttress steps (`y = 0..0.135m`)!
  for (let c = 0; c < STAR_LANTERN_CORNERS.length; c++) {
    const [lx, lz] = STAR_LANTERN_CORNERS[c];
    const yawToCenter = Math.atan2(-lx, -lz);
    const cornerDist = Math.hypot(lx, lz);
    const dirX = lx / cornerDist;
    const dirZ = lz / cornerDist;

    // Low radial basalt buttress step bridging Step 1 plinth to the outer lantern bollard below daisSilverRing1 (y = 0..0.135m)
    const buttress = buildChamferedSlabGeo(0.32, 0.135, 0.44, 0.024, STAR_BASALT_BASE, STAR_BASALT_RIM, {
      topTaperX: 0.86,
      topTaperZ: 0.92,
      aoStrength: 0.3,
      metallicSpec: 0.22,
    });
    transformGeo(buttress, dirX * 1.46, 0.0, dirZ * 1.46, 0, yawToCenter, 0);
    staticParts.push(reBakeAfterTransform(buttress, STAR_BASALT_BASE, STAR_BASALT_RIM, { metallicSpec: 0.22 }));

    // Burnished-silver bridge trim strip crowning the radial buttress step cleanly beneath daisSilverRing1
    const buttressTrim = buildChamferedSlabGeo(0.082, 0.018, 0.24, 0.006, STAR_SILVER_BASE, STAR_SILVER_RIM, {
      metallicSpec: 0.5,
    });
    transformGeo(buttressTrim, dirX * 1.5, 0.126, dirZ * 1.5, 0, yawToCenter, 0);
    staticParts.push(
      reBakeAfterTransform(buttressTrim, STAR_SILVER_BASE, STAR_SILVER_RIM, { metallicSpec: 0.5 }),
    );

    // Flared octagonal basalt bollard base & shaft (`y = 0.000..0.52m`, cleanly clear of daisSilverRing1)
    const bollard = buildFlutedLoftGeo(
      [
        { y: 0.0, rx: 0.22, rz: 0.22, twist: Math.PI / 8 },
        { y: 0.18, rx: 0.18, rz: 0.18, twist: Math.PI / 8 },
        { y: 0.24, rx: 0.145, rz: 0.145, twist: Math.PI / 8 },
        { y: 0.46, rx: 0.13, rz: 0.13, twist: Math.PI / 8 },
        { y: 0.52, rx: 0.17, rz: 0.17, twist: Math.PI / 8 },
      ],
      8,
      0,
      STAR_BASALT_BASE,
      STAR_BASALT_RIM,
      { aoStrength: 0.3, metallicSpec: 0.24 },
    );
    transformGeo(bollard, lx, 0, lz, 0, yawToCenter, 0);
    staticParts.push(reBakeAfterTransform(bollard, STAR_BASALT_BASE, STAR_BASALT_RIM, { metallicSpec: 0.24 }));

    // Silver lantern base collar at `y = 0.52m`
    const lBaseRing = buildFacetedRingGeo(0.16, 0.02, 6, 8, STAR_SILVER_BASE, STAR_SILVER_RIM, {
      yScale: 1.1,
      metallicSpec: 0.5,
    });
    transformGeo(lBaseRing, lx, 0.52, lz);
    staticParts.push(
      reBakeAfterTransform(lBaseRing, STAR_SILVER_BASE, STAR_SILVER_RIM, { metallicSpec: 0.5 }),
    );

    // 4 curved burnished-silver lantern cage ribs framing an open window (`y = 0.52..0.80m`)
    for (let r = 0; r < 4; r++) {
      const ra = (r / 4) * TAU + Math.PI * 0.25;
      const ca = Math.cos(ra);
      const sa = Math.sin(ra);
      const ribPts: [number, number, number][] = [
        [lx + ca * 0.135, 0.52, lz + sa * 0.135],
        [lx + ca * 0.16, 0.66, lz + sa * 0.16],
        [lx + ca * 0.13, 0.8, lz + sa * 0.13],
      ];
      staticParts.push(
        buildCurvedTubeGeo(ribPts, [0.016, 0.015, 0.015], 6, STAR_SILVER_BASE, STAR_SILVER_RIM, {
          metallicSpec: 0.5,
        }),
      );
    }

    // Pointed obsidian-and-silver lantern roof cap (`y = 0.78..0.96m`)
    const lCap = buildSculptedLoft(
      [
        { y: 0.78, rx: 0.18, rz: 0.18 },
        { y: 0.86, rx: 0.12, rz: 0.12 },
        { y: 0.94, rx: 0.036, rz: 0.036 },
        { y: 0.98, rx: 0.008, rz: 0.008 },
      ],
      8,
      STAR_OBSIDIAN_BASE,
      STAR_OBSIDIAN_RIM,
      { metallicSpec: 0.34 },
    );
    transformGeo(lCap, lx, 0, lz);
    staticParts.push(
      reBakeAfterTransform(lCap, STAR_OBSIDIAN_BASE, STAR_OBSIDIAN_RIM, { metallicSpec: 0.34 }),
    );

    // Faceted glowing silver-blue starlight crystal inside the open lantern cage (`y = 0.66m`)
    const lCrystal = buildFacetedCrystalGeo(
      0.068,
      0.11,
      0.095,
      0.068,
      6,
      [0.88, 0.94, 1.0],
      [1.0, 1.0, 1.0],
      { decodeSrgb: false, metallicSpec: 0.2, rimStrength: 0.44 },
    );
    transformGeo(lCrystal, lx, 0.66, lz);
    lanternCrystalParts.push(lCrystal);
  }

  // 5. Articulated 3-Ring Miniature Armillary Sphere (`armillaryA`, `armillaryB`, `armillaryC`)
  // Outer meridian ring A (`majorR = 0.64m`, burnished silver + 8 pale-gold star studs)
  const armAParts: THREE.BufferGeometry[] = [];
  armAParts.push(
    buildFacetedRingGeo(0.64, 0.025, 6, 32, STAR_SILVER_BASE, STAR_SILVER_RIM, {
      yScale: 1.35,
      metallicSpec: 0.5,
    }),
  );
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    const stud = buildFacetedCrystalGeo(0.02, 0.038, 0.038, 0.02, 6, STAR_GOLD_BASE, STAR_GOLD_RIM, {
      metallicSpec: 0.5,
    });
    transformGeo(stud, Math.cos(a) * 0.665, 0, Math.sin(a) * 0.665, 0, -a, Math.PI * 0.5);
    armAParts.push(reBakeAfterTransform(stud, STAR_GOLD_BASE, STAR_GOLD_RIM, { metallicSpec: 0.5 }));
  }
  const starfallArmillaryA = mergeSculptedGeos(armAParts);

  // Middle ecliptic ring B (`majorR = 0.50m`, midnight obsidian + 6 burnished-silver star bosses)
  const armBParts: THREE.BufferGeometry[] = [];
  armBParts.push(
    buildFacetedRingGeo(0.5, 0.022, 6, 28, STAR_OBSIDIAN_BASE, STAR_OBSIDIAN_RIM, {
      yScale: 1.3,
      metallicSpec: 0.42,
    }),
  );
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU;
    const stud = buildFacetedCrystalGeo(0.018, 0.032, 0.032, 0.018, 6, STAR_SILVER_BASE, STAR_SILVER_RIM, {
      metallicSpec: 0.5,
    });
    transformGeo(stud, Math.cos(a) * 0.522, 0, Math.sin(a) * 0.522, 0, -a, Math.PI * 0.5);
    armBParts.push(reBakeAfterTransform(stud, STAR_SILVER_BASE, STAR_SILVER_RIM, { metallicSpec: 0.5 }));
  }
  const starfallArmillaryB = mergeSculptedGeos(armBParts);

  // Inner equatorial ring C (`majorR = 0.36m`, burnished silver + 4 pale-gold cardinal pips)
  const armCParts: THREE.BufferGeometry[] = [];
  armCParts.push(
    buildFacetedRingGeo(0.36, 0.019, 6, 24, STAR_SILVER_BASE, STAR_SILVER_RIM, {
      yScale: 1.25,
      metallicSpec: 0.5,
    }),
  );
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU;
    const stud = buildFacetedCrystalGeo(0.016, 0.028, 0.028, 0.016, 6, STAR_GOLD_BASE, STAR_GOLD_RIM, {
      metallicSpec: 0.5,
    });
    transformGeo(stud, Math.cos(a) * 0.378, 0, Math.sin(a) * 0.378, 0, -a, Math.PI * 0.5);
    armCParts.push(reBakeAfterTransform(stud, STAR_GOLD_BASE, STAR_GOLD_RIM, { metallicSpec: 0.5 }));
  }
  const starfallArmillaryC = mergeSculptedGeos(armCParts);

  // 6. Central Glowing Faceted Starlight Crystal Core (8-sided bipyramid, linear vertex colors)
  const starfallCore = buildFacetedCrystalGeo(
    0.145,
    0.22,
    0.22,
    0.145,
    8,
    [0.9, 0.96, 1.0],
    [1.0, 1.0, 1.0],
    { decodeSrgb: false, metallicSpec: 0.2, rimStrength: 0.48 },
  );

  // 7. Subtle Custom GLSL Starlight Halo (vertical polar disk framing the armillary sphere)
  const starfallHalo = buildPolarDiskGeo(0.0, 0.74, 8, 36, true);

  const starfallStatic = clampGeoMinY(mergeSculptedGeos(staticParts), 0);
  const starfallLanternCrystals = mergeSculptedGeos(lanternCrystalParts);

  return {
    starfallStatic,
    starfallArmillaryA,
    starfallArmillaryB,
    starfallArmillaryC,
    starfallCore,
    starfallLanternCrystals,
    starfallHalo,
  };
}

function buildAllSharedShrineGeos(): SharedShrineGeos {
  const sun = buildSunfireGeos();
  const tide = buildTideglassGeos();
  const gale = buildGaleGeos();
  const star = buildStarfallGeos();
  return {
    ...sun,
    ...tide,
    ...gale,
    ...star,
  };
}

// ============================================================================
// 5. Pooled Shrine Slot Definition
// ============================================================================

interface ShrineSlot {
  active: boolean;
  id: string;
  kindIdx: number;
  x: number;
  y: number;
  z: number;
  yaw: number;
  scale: number;
  seed: number;
  explicitBlessed: number;
  blessFactor: number;
  // Accumulated continuous angular phases so proximity acceleration has zero jumps
  phaseA: number;
  phaseB: number;
  phaseC: number;

  root: THREE.Group;
  kindRoots: [THREE.Group, THREE.Group, THREE.Group, THREE.Group];

  // Kind 0: Sunfire Wayshrine
  sunfirePrismPivot: THREE.Group;
  sunfireRingA: THREE.Group;
  sunfireRingB: THREE.Group;
  sunfirePrismMat: THREE.MeshBasicMaterial;
  sunfireRuneMat: THREE.MeshBasicMaterial;
  sunfireAuraMat: THREE.ShaderMaterial;

  // Kind 1: Tideglass Wayshrine
  tideDropletPivot: THREE.Group;
  tidePearlOrbitPivot: THREE.Group;
  tidePearls: THREE.Mesh[];
  tideDropletMat: THREE.MeshBasicMaterial;
  tidePearlMat: THREE.MeshBasicMaterial;
  tideSurfaceMat: THREE.ShaderMaterial;

  // Kind 2: Gale Wayshrine
  galeAnemometerPivot: THREE.Group;
  galeStrings: THREE.Mesh[];
  galeStringMat: THREE.MeshBasicMaterial;
  galeCompassRuneMat: THREE.MeshBasicMaterial;
  galeWhirlMat: THREE.ShaderMaterial;

  // Kind 3: Starfall Wayshrine
  starfallArmillaryA: THREE.Group;
  starfallArmillaryB: THREE.Group;
  starfallArmillaryC: THREE.Group;
  starfallCorePivot: THREE.Group;
  starfallHaloMesh: THREE.Mesh;
  starfallCoreMat: THREE.MeshBasicMaterial;
  starfallLanternMat: THREE.MeshBasicMaterial;
  starfallHaloMat: THREE.ShaderMaterial;
}

// ============================================================================
// 6. ShrineMonumentsView Class
// ============================================================================

export class ShrineMonumentsView {
  readonly group: THREE.Group;
  private readonly maxShrines: number;
  private readonly sharedGeos: SharedShrineGeos;
  private readonly sharedStaticMat: THREE.MeshBasicMaterial;
  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];
  private readonly slots: ShrineSlot[] = [];
  private readonly slotMatched: Uint8Array;
  private readonly activeIdsBuf: string[] = [];
  private _activeCount = 0;
  private lastTime = 0;
  private disposed = false;

  get root(): THREE.Group {
    return this.group;
  }

  constructor(
    scene?: THREE.Scene | ShrineMonumentsViewOptions,
    opts?: ShrineMonumentsViewOptions,
  ) {
    let targetScene: THREE.Scene | null = null;
    let resolvedOpts: ShrineMonumentsViewOptions | undefined = opts;

    if (scene && typeof (scene as THREE.Scene).add === 'function') {
      targetScene = scene as THREE.Scene;
    } else if (scene && typeof scene === 'object') {
      resolvedOpts = scene as ShrineMonumentsViewOptions;
    }

    const rawMax = resolvedOpts?.maxShrines;
    this.maxShrines =
      typeof rawMax === 'number' && Number.isFinite(rawMax) ? clamp(Math.floor(rawMax), 0, 64) : 16;

    this.group = new THREE.Group();
    this.group.name = 'ShrineMonumentsView';
    if (targetScene) {
      targetScene.add(this.group);
    }

    this.sharedGeos = buildAllSharedShrineGeos();
    this.registerSharedGeometries();

    this.sharedStaticMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        blending: THREE.NormalBlending,
      }),
    );

    this.slotMatched = new Uint8Array(this.maxShrines);
    for (let i = 0; i < this.maxShrines; i++) {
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
    this.trackGeo(g.sunfireStatic);
    this.trackGeo(g.sunfireRunes);
    this.trackGeo(g.sunfirePrism);
    this.trackGeo(g.sunfireRingA);
    this.trackGeo(g.sunfireRingB);
    this.trackGeo(g.sunfireAura);

    this.trackGeo(g.tideglassStatic);
    this.trackGeo(g.tideglassSurface);
    this.trackGeo(g.tideglassDroplet);
    this.trackGeo(g.tideglassPearl);

    this.trackGeo(g.galeStatic);
    this.trackGeo(g.galeCompassRunes);
    this.trackGeo(g.galeWhirl);
    this.trackGeo(g.galeHarpString);
    this.trackGeo(g.galeAnemometer);

    this.trackGeo(g.starfallStatic);
    this.trackGeo(g.starfallArmillaryA);
    this.trackGeo(g.starfallArmillaryB);
    this.trackGeo(g.starfallArmillaryC);
    this.trackGeo(g.starfallCore);
    this.trackGeo(g.starfallLanternCrystals);
    this.trackGeo(g.starfallHalo);
  }

  private createSlot(index: number): ShrineSlot {
    const g = this.sharedGeos;
    const root = new THREE.Group();
    root.name = `shrineMonumentSlot_${index}`;
    root.visible = false;

    // ------------------------------------------------------------------------
    // Kind 0: Sunfire Wayshrine (`shrine_sunfire`)
    // ------------------------------------------------------------------------
    const sunfireRoot = new THREE.Group();
    sunfireRoot.name = 'shrine_sunfire';
    sunfireRoot.visible = false;

    const sunfireStaticMesh = new THREE.Mesh(g.sunfireStatic, this.sharedStaticMat);
    sunfireStaticMesh.name = 'sunfireStatic';
    sunfireStaticMesh.frustumCulled = false;
    sunfireRoot.add(sunfireStaticMesh);

    const sunfireRuneMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        color: new THREE.Color(0.96, 0.56, 0.14),
        toneMapped: false,
        blending: THREE.NormalBlending,
      }),
    );
    const sunfireRuneMesh = new THREE.Mesh(g.sunfireRunes, sunfireRuneMat);
    sunfireRuneMesh.name = 'sunfireRunes';
    sunfireRuneMesh.frustumCulled = false;
    sunfireRoot.add(sunfireRuneMesh);

    const sunfirePrismMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        color: new THREE.Color(1.02, 0.68, 0.18),
        toneMapped: false,
        blending: THREE.NormalBlending,
      }),
    );
    const sunfirePrismPivot = new THREE.Group();
    sunfirePrismPivot.name = 'prismPivot';
    sunfirePrismPivot.position.set(0, 2.45, 0);
    const sunfirePrismMesh = new THREE.Mesh(g.sunfirePrism, sunfirePrismMat);
    sunfirePrismMesh.name = 'sunfireSolarPrism';
    sunfirePrismMesh.frustumCulled = false;
    sunfirePrismPivot.add(sunfirePrismMesh);
    sunfireRoot.add(sunfirePrismPivot);

    const sunfireRingA = new THREE.Group();
    sunfireRingA.name = 'ringA';
    sunfireRingA.position.set(0, 2.45, 0);
    const sunfireRingAMesh = new THREE.Mesh(g.sunfireRingA, this.sharedStaticMat);
    sunfireRingAMesh.name = 'sunfireAzimuthOuter';
    sunfireRingAMesh.frustumCulled = false;
    sunfireRingA.add(sunfireRingAMesh);
    sunfireRoot.add(sunfireRingA);

    const sunfireRingB = new THREE.Group();
    sunfireRingB.name = 'ringB';
    sunfireRingB.position.set(0, 2.45, 0);
    const sunfireRingBMesh = new THREE.Mesh(g.sunfireRingB, this.sharedStaticMat);
    sunfireRingBMesh.name = 'sunfireAzimuthInner';
    sunfireRingBMesh.frustumCulled = false;
    sunfireRingB.add(sunfireRingBMesh);
    sunfireRoot.add(sunfireRingB);

    const sunfireAuraMat = this.trackMat(
      new THREE.ShaderMaterial({
        vertexShader: SHRINE_DISK_VERT,
        fragmentShader: SHRINE_AURA_FRAG,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        toneMapped: false,
        blending: THREE.NormalBlending,
        uniforms: {
          uTime: { value: 0 },
          uPhase: { value: 0 },
          uBless: { value: 0 },
          uWaveAmp: { value: 0.0 },
          uAmberColor: { value: new THREE.Color(1.68, 0.72, 0.14) },
          uGoldColor: { value: new THREE.Color(1.78, 1.32, 0.36) },
        },
      }),
    );
    const sunfireAuraMesh = new THREE.Mesh(g.sunfireAura, sunfireAuraMat);
    sunfireAuraMesh.name = 'sunfireAura';
    sunfireAuraMesh.position.set(0, 0.016, 0);
    sunfireAuraMesh.renderOrder = 2;
    sunfireAuraMesh.frustumCulled = false;
    sunfireRoot.add(sunfireAuraMesh);

    root.add(sunfireRoot);

    // ------------------------------------------------------------------------
    // Kind 1: Tideglass Wayshrine (`shrine_tideglass`)
    // ------------------------------------------------------------------------
    const tideglassRoot = new THREE.Group();
    tideglassRoot.name = 'shrine_tideglass';
    tideglassRoot.visible = false;

    const tideglassStaticMesh = new THREE.Mesh(g.tideglassStatic, this.sharedStaticMat);
    tideglassStaticMesh.name = 'tideglassStatic';
    tideglassStaticMesh.frustumCulled = false;
    tideglassRoot.add(tideglassStaticMesh);

    const tideSurfaceMat = this.trackMat(
      new THREE.ShaderMaterial({
        vertexShader: SHRINE_DISK_VERT,
        fragmentShader: TIDE_SURFACE_FRAG,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        toneMapped: false,
        blending: THREE.NormalBlending,
        uniforms: {
          uTime: { value: 0 },
          uPhase: { value: 0 },
          uBless: { value: 0 },
          uWaveAmp: { value: 0.016 },
          uDeepTeal: { value: new THREE.Color(0.06, 0.34, 0.44) },
          uAquaColor: { value: new THREE.Color(0.24, 1.32, 1.56) },
          uFoamColor: { value: new THREE.Color(0.92, 1.66, 1.76) },
        },
      }),
    );
    const tideSurfaceMesh = new THREE.Mesh(g.tideglassSurface, tideSurfaceMat);
    tideSurfaceMesh.name = 'tideSurface';
    tideSurfaceMesh.position.set(0, 1.18, 0);
    tideSurfaceMesh.renderOrder = 2;
    tideSurfaceMesh.frustumCulled = false;
    tideglassRoot.add(tideSurfaceMesh);

    const tideDropletMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        color: new THREE.Color(0.24, 0.96, 1.08),
        toneMapped: false,
        blending: THREE.NormalBlending,
      }),
    );
    const tideDropletPivot = new THREE.Group();
    tideDropletPivot.name = 'dropletPivot';
    tideDropletPivot.position.set(0, 2.15, 0);
    const tideDropletMesh = new THREE.Mesh(g.tideglassDroplet, tideDropletMat);
    tideDropletMesh.name = 'tideDropletCore';
    tideDropletMesh.frustumCulled = false;
    tideDropletPivot.add(tideDropletMesh);
    tideglassRoot.add(tideDropletPivot);

    const tidePearlMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        color: new THREE.Color(0.42, 0.98, 1.04),
        toneMapped: false,
        blending: THREE.NormalBlending,
      }),
    );
    const tidePearlOrbitPivot = new THREE.Group();
    tidePearlOrbitPivot.name = 'pearlOrbitPivot';
    tidePearlOrbitPivot.position.set(0, 2.15, 0);
    const tidePearls: THREE.Mesh[] = [];
    for (let p = 0; p < TIDE_PEARL_COUNT; p++) {
      const a = (p / TIDE_PEARL_COUNT) * TAU;
      const pearl = new THREE.Mesh(g.tideglassPearl, tidePearlMat);
      pearl.name = `seaPearl_${p}`;
      pearl.position.set(Math.cos(a) * 0.46, 0, Math.sin(a) * 0.46);
      pearl.frustumCulled = false;
      tidePearlOrbitPivot.add(pearl);
      tidePearls.push(pearl);
    }
    tideglassRoot.add(tidePearlOrbitPivot);

    root.add(tideglassRoot);

    // ------------------------------------------------------------------------
    // Kind 2: Gale Wayshrine (`shrine_gale`)
    // ------------------------------------------------------------------------
    const galeRoot = new THREE.Group();
    galeRoot.name = 'shrine_gale';
    galeRoot.visible = false;

    const galeStaticMesh = new THREE.Mesh(g.galeStatic, this.sharedStaticMat);
    galeStaticMesh.name = 'galeStatic';
    galeStaticMesh.frustumCulled = false;
    galeRoot.add(galeStaticMesh);

    const galeCompassRuneMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        color: new THREE.Color(0.96, 0.88, 0.44),
        toneMapped: false,
        blending: THREE.NormalBlending,
      }),
    );
    const galeCompassRuneMesh = new THREE.Mesh(g.galeCompassRunes, galeCompassRuneMat);
    galeCompassRuneMesh.name = 'galeCompassRunes';
    galeCompassRuneMesh.frustumCulled = false;
    galeRoot.add(galeCompassRuneMesh);

    const galeWhirlMat = this.trackMat(
      new THREE.ShaderMaterial({
        vertexShader: SHRINE_DISK_VERT,
        fragmentShader: GALE_WHIRL_FRAG,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        toneMapped: false,
        blending: THREE.NormalBlending,
        uniforms: {
          uTime: { value: 0 },
          uPhase: { value: 0 },
          uBless: { value: 0 },
          uWaveAmp: { value: 0.0 },
          uWindGold: { value: new THREE.Color(1.76, 1.56, 0.72) },
          uMistTint: { value: new THREE.Color(0.92, 1.18, 1.28) },
        },
      }),
    );
    const galeWhirlMesh = new THREE.Mesh(g.galeWhirl, galeWhirlMat);
    galeWhirlMesh.name = 'galeWhirl';
    galeWhirlMesh.position.set(0, 0.472, 0);
    galeWhirlMesh.renderOrder = 2;
    galeWhirlMesh.frustumCulled = false;
    galeRoot.add(galeWhirlMesh);

    const galeStringMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        color: new THREE.Color(1.02, 0.92, 0.46),
        toneMapped: false,
        blending: THREE.NormalBlending,
      }),
    );
    const galeStrings: THREE.Mesh[] = [];
    for (let s = 0; s < GALE_STRING_COUNT; s++) {
      const strMesh = new THREE.Mesh(g.galeHarpString, galeStringMat);
      strMesh.name = `harpString_${s}`;
      strMesh.position.set(0, GALE_STRING_Y[s], 0);
      strMesh.frustumCulled = false;
      galeRoot.add(strMesh);
      galeStrings.push(strMesh);
    }

    const galeAnemometerPivot = new THREE.Group();
    galeAnemometerPivot.name = 'anemometerPivot';
    galeAnemometerPivot.position.set(-0.46, 3.44, 0);
    const galeAnemMesh = new THREE.Mesh(g.galeAnemometer, this.sharedStaticMat);
    galeAnemMesh.name = 'galeAnemometerVane';
    galeAnemMesh.frustumCulled = false;
    galeAnemometerPivot.add(galeAnemMesh);
    galeRoot.add(galeAnemometerPivot);

    root.add(galeRoot);

    // ------------------------------------------------------------------------
    // Kind 3: Starfall Wayshrine (`shrine_starfall`)
    // ------------------------------------------------------------------------
    const starfallRoot = new THREE.Group();
    starfallRoot.name = 'shrine_starfall';
    starfallRoot.visible = false;

    const starfallStaticMesh = new THREE.Mesh(g.starfallStatic, this.sharedStaticMat);
    starfallStaticMesh.name = 'starfallStatic';
    starfallStaticMesh.frustumCulled = false;
    starfallRoot.add(starfallStaticMesh);

    const starfallArmillaryA = new THREE.Group();
    starfallArmillaryA.name = 'armillaryA';
    starfallArmillaryA.position.set(0, 2.95, 0);
    const armAMesh = new THREE.Mesh(g.starfallArmillaryA, this.sharedStaticMat);
    armAMesh.name = 'armillaryMeridianRing';
    armAMesh.frustumCulled = false;
    starfallArmillaryA.add(armAMesh);
    starfallRoot.add(starfallArmillaryA);

    const starfallArmillaryB = new THREE.Group();
    starfallArmillaryB.name = 'armillaryB';
    starfallArmillaryB.position.set(0, 2.95, 0);
    const armBMesh = new THREE.Mesh(g.starfallArmillaryB, this.sharedStaticMat);
    armBMesh.name = 'armillaryEclipticRing';
    armBMesh.frustumCulled = false;
    starfallArmillaryB.add(armBMesh);
    starfallRoot.add(starfallArmillaryB);

    const starfallArmillaryC = new THREE.Group();
    starfallArmillaryC.name = 'armillaryC';
    starfallArmillaryC.position.set(0, 2.95, 0);
    const armCMesh = new THREE.Mesh(g.starfallArmillaryC, this.sharedStaticMat);
    armCMesh.name = 'armillaryEquatorialRing';
    armCMesh.frustumCulled = false;
    starfallArmillaryC.add(armCMesh);
    starfallRoot.add(starfallArmillaryC);

    const starfallCoreMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        color: new THREE.Color(0.56, 0.88, 1.02),
        toneMapped: false,
        blending: THREE.NormalBlending,
      }),
    );
    const starfallCorePivot = new THREE.Group();
    starfallCorePivot.name = 'starfallCorePivot';
    starfallCorePivot.position.set(0, 2.95, 0);
    const starfallCoreMesh = new THREE.Mesh(g.starfallCore, starfallCoreMat);
    starfallCoreMesh.name = 'starfallCrystalCore';
    starfallCoreMesh.frustumCulled = false;
    starfallCorePivot.add(starfallCoreMesh);
    starfallRoot.add(starfallCorePivot);

    const starfallLanternMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        color: new THREE.Color(0.5, 0.82, 0.98),
        toneMapped: false,
        blending: THREE.NormalBlending,
      }),
    );
    const starfallLanternMesh = new THREE.Mesh(g.starfallLanternCrystals, starfallLanternMat);
    starfallLanternMesh.name = 'starfallLanternCrystals';
    starfallLanternMesh.frustumCulled = false;
    starfallRoot.add(starfallLanternMesh);

    const starfallHaloMat = this.trackMat(
      new THREE.ShaderMaterial({
        vertexShader: SHRINE_DISK_VERT,
        fragmentShader: STARFALL_HALO_FRAG,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        toneMapped: false,
        blending: THREE.NormalBlending,
        uniforms: {
          uTime: { value: 0 },
          uPhase: { value: 0 },
          uBless: { value: 0 },
          uWaveAmp: { value: 0.0 },
          uSilverBlue: { value: new THREE.Color(0.86, 1.38, 1.78) },
          uStarGold: { value: new THREE.Color(1.74, 1.56, 0.92) },
        },
      }),
    );
    const starfallHaloMesh = new THREE.Mesh(g.starfallHalo, starfallHaloMat);
    starfallHaloMesh.name = 'starfallHalo';
    starfallHaloMesh.position.set(0, 2.95, 0);
    starfallHaloMesh.renderOrder = 2;
    starfallHaloMesh.frustumCulled = false;
    starfallRoot.add(starfallHaloMesh);

    root.add(starfallRoot);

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
      explicitBlessed: 0,
      blessFactor: 0,
      phaseA: 0,
      phaseB: 0,
      phaseC: 0,
      root,
      kindRoots: [sunfireRoot, tideglassRoot, galeRoot, starfallRoot],
      sunfirePrismPivot,
      sunfireRingA,
      sunfireRingB,
      sunfirePrismMat,
      sunfireRuneMat,
      sunfireAuraMat,
      tideDropletPivot,
      tidePearlOrbitPivot,
      tidePearls,
      tideDropletMat,
      tidePearlMat,
      tideSurfaceMat,
      galeAnemometerPivot,
      galeStrings,
      galeStringMat,
      galeCompassRuneMat,
      galeWhirlMat,
      starfallArmillaryA,
      starfallArmillaryB,
      starfallArmillaryC,
      starfallCorePivot,
      starfallHaloMesh,
      starfallCoreMat,
      starfallLanternMat,
      starfallHaloMat,
    };
  }

  private computeLiveBlessFactor(
    slot: ShrineSlot,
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
      if (dist < SHRINE_PROXIMITY_RADIUS) {
        prox = smoothstep(SHRINE_PROXIMITY_RADIUS, 1.2, dist);
      }
    }
    return clamp(Math.max(slot.explicitBlessed, prox), 0, 1);
  }

  private bindSlot(slot: ShrineSlot, entry: ShrineMonumentEntry, kindIdx: number): void {
    const kind = SHRINE_MONUMENT_KINDS[kindIdx];
    const spec = SHRINE_MONUMENT_SPECS[kind];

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
    const safeBlessed =
      typeof entry.blessed === 'number' && Number.isFinite(entry.blessed)
        ? clamp(entry.blessed, 0, 1)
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
    slot.explicitBlessed = safeBlessed;

    slot.root.position.set(safeX, safeY, safeZ);
    slot.root.rotation.set(0, safeYaw, 0);
    slot.root.scale.set(safeScale, safeScale, safeScale);
    slot.root.visible = true;

    for (let k = 0; k < 4; k++) {
      slot.kindRoots[k].visible = k === kindIdx;
    }

    if (changedKindOrId) {
      const basePhase = safeSeed * TAU;
      slot.phaseA = basePhase * 0.65;
      slot.phaseB = -basePhase * 0.85;
      slot.phaseC = basePhase * 1.1;
      slot.blessFactor = safeBlessed;

      slot.sunfireAuraMat.uniforms.uPhase.value = basePhase;
      slot.tideSurfaceMat.uniforms.uPhase.value = basePhase;
      slot.galeWhirlMat.uniforms.uPhase.value = basePhase;
      slot.starfallHaloMat.uniforms.uPhase.value = basePhase;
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

  setShrine(entry: ShrineMonumentEntry): void {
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
    slot.blessFactor = slot.explicitBlessed;
    this.rebuildActiveIds();
    this.animateSlot(slot, 0, this.lastTime);
  }

  removeShrine(id: string): boolean {
    if (this.disposed || typeof id !== 'string' || id.length === 0) return false;
    const idx = this.findSlotById(id);
    if (idx < 0) return false;

    const slot = this.slots[idx];
    slot.active = false;
    slot.id = '';
    slot.kindIdx = -1;
    slot.blessFactor = 0;
    slot.root.visible = false;
    for (let k = 0; k < 4; k++) {
      slot.kindRoots[k].visible = false;
    }
    this.rebuildActiveIds();
    return true;
  }

  syncShrines(
    entries: readonly ShrineMonumentEntry[],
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
          slot.blessFactor = 0;
          slot.root.visible = false;
          for (let k = 0; k < 4; k++) {
            slot.kindRoots[k].visible = false;
          }
        }
      }

      // Pass 3: allocate free slots for newly-added entries (deduplicating repeated IDs cleanly)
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
        slot.blessFactor = 0;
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
      slot.blessFactor = this.computeLiveBlessFactor(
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

  private animateSlot(slot: ShrineSlot, dt: number, time: number): void {
    const basePhase = slot.seed * TAU;
    const bless = slot.blessFactor;

    if (slot.kindIdx === 0) {
      this.animateSunfire(slot, dt, time, basePhase, bless);
    } else if (slot.kindIdx === 1) {
      this.animateTideglass(slot, dt, time, basePhase, bless);
    } else if (slot.kindIdx === 2) {
      this.animateGale(slot, dt, time, basePhase, bless);
    } else if (slot.kindIdx === 3) {
      this.animateStarfall(slot, dt, time, basePhase, bless);
    }
  }

  private animateSunfire(
    slot: ShrineSlot,
    dt: number,
    time: number,
    basePhase: number,
    bless: number,
  ): void {
    // Accumulate angular phases smoothly: >2.7x acceleration from calm idle to blessed!
    slot.phaseA += dt * lerp(0.42, 1.18, bless);
    slot.phaseB -= dt * lerp(0.62, 1.68, bless);
    slot.phaseC += dt * lerp(0.55, 1.52, bless);
    if (slot.phaseA > 1e6) slot.phaseA -= 1e6;
    if (slot.phaseB < -1e6) slot.phaseB += 1e6;
    if (slot.phaseC > 1e6) slot.phaseC -= 1e6;

    // Counter-rotating gilded azimuth rings around the solar heart (y = 2.45m)
    slot.sunfireRingA.rotation.set(
      0.56 + 0.14 * Math.sin(time * 0.72 + basePhase),
      slot.phaseA,
      0.28 + 0.12 * Math.cos(time * 0.64 + basePhase),
    );
    slot.sunfireRingB.rotation.set(
      -0.68 + 0.16 * Math.cos(time * 0.85 + basePhase),
      slot.phaseB,
      -0.42 + 0.14 * Math.sin(time * 0.78 + basePhase),
    );

    // Levitating molten-amber solar prism bobs & spins gracefully inside the phoenix-wing cradle
    const bobAmp = lerp(0.032, 0.068, bless);
    const bob = Math.sin(slot.phaseC * 1.45 + basePhase) * bobAmp;
    slot.sunfirePrismPivot.position.set(0, 2.45 + bob, 0);
    slot.sunfirePrismPivot.rotation.set(
      Math.sin(time * 1.1 + basePhase) * 0.07,
      slot.phaseC,
      Math.cos(time * 0.95 + basePhase) * 0.07,
    );

    // Brighten molten-amber solar prism & phoenix-wing runes cleanly from dormant (~0.55) to HDR <= 1.78
    const glowScale = lerp(0.55, 1.0, bless) * (0.9 + 0.1 * Math.sin(time * 3.1 + basePhase));
    setClampedRGB(SCRATCH_COLOR, 1.78 * glowScale, 1.18 * glowScale, 0.28 * glowScale, 1.78);
    slot.sunfirePrismMat.color.copy(SCRATCH_COLOR);

    setClampedRGB(SCRATCH_COLOR, 1.76 * glowScale, 1.0 * glowScale, 0.22 * glowScale, 1.76);
    slot.sunfireRuneMat.color.copy(SCRATCH_COLOR);

    slot.sunfireAuraMat.uniforms.uTime.value = time;
    slot.sunfireAuraMat.uniforms.uBless.value = bless;
  }

  private animateTideglass(
    slot: ShrineSlot,
    dt: number,
    time: number,
    basePhase: number,
    bless: number,
  ): void {
    // Accumulate continuous angular phases: >2.7x acceleration from calm idle to blessed!
    slot.phaseA += dt * lerp(0.52, 1.46, bless);
    slot.phaseB += dt * lerp(0.58, 1.58, bless);
    if (slot.phaseA > 1e6) slot.phaseA -= 1e6;
    if (slot.phaseB > 1e6) slot.phaseB -= 1e6;

    // Hovering faceted aquamarine droplet core bobs & rotates over the open tide pool
    const bobAmp = lerp(0.035, 0.07, bless);
    const bob = Math.sin(slot.phaseB * 1.35 + basePhase) * bobAmp;
    slot.tideDropletPivot.position.set(0, 2.15 + bob, 0);
    slot.tideDropletPivot.rotation.set(
      Math.sin(time * 1.0 + basePhase) * 0.06,
      slot.phaseB,
      Math.cos(time * 0.88 + basePhase) * 0.06,
    );

    // 4 orbiting sea-pearl cyan motes encircle the droplet with gentle harmonic undulation
    slot.tidePearlOrbitPivot.rotation.set(
      0.16 * Math.sin(time * 0.7 + basePhase),
      slot.phaseA,
      0.14 * Math.cos(time * 0.65 + basePhase),
    );
    for (let p = 0; p < TIDE_PEARL_COUNT; p++) {
      const a = (p / TIDE_PEARL_COUNT) * TAU;
      const pMesh = slot.tidePearls[p];
      const waveY = Math.sin(slot.phaseA * 1.5 + p * 1.57 + basePhase) * lerp(0.05, 0.11, bless);
      const rOrbit = 0.46 + Math.cos(slot.phaseA + p * 1.57) * 0.03;
      pMesh.position.set(Math.cos(a) * rOrbit, waveY, Math.sin(a) * rOrbit);
      pMesh.rotation.set(time * 0.9 + p, slot.phaseB * 1.1 + p, time * 0.7);
    }

    // Brighten droplet, sea-pearls, and GLSL swirling tide surface cleanly (<= 1.78 HDR)
    const glowScale = lerp(0.54, 1.0, bless) * (0.9 + 0.1 * Math.sin(time * 2.8 + basePhase));
    setClampedRGB(SCRATCH_COLOR, 0.36 * glowScale, 1.66 * glowScale, 1.78 * glowScale, 1.78);
    slot.tideDropletMat.color.copy(SCRATCH_COLOR);

    setClampedRGB(SCRATCH_COLOR, 0.68 * glowScale, 1.7 * glowScale, 1.76 * glowScale, 1.76);
    slot.tidePearlMat.color.copy(SCRATCH_COLOR);

    slot.tideSurfaceMat.uniforms.uTime.value = time;
    slot.tideSurfaceMat.uniforms.uPhase.value = basePhase + slot.phaseA * 0.45;
    slot.tideSurfaceMat.uniforms.uBless.value = bless;
  }

  private animateGale(
    slot: ShrineSlot,
    dt: number,
    time: number,
    basePhase: number,
    bless: number,
  ): void {
    // 4-cup antique-bronze anemometer + tail-fin spins smoothly (>3.0x acceleration when blessed!)
    slot.phaseA += dt * lerp(1.35, 4.2, bless);
    // Harmonic wind-harp shimmer phase (>2.7x speedup when blessed!)
    slot.phaseB += dt * lerp(1.4, 3.8, bless);
    if (slot.phaseA > 1e6) slot.phaseA -= 1e6;
    if (slot.phaseB > 1e6) slot.phaseB -= 1e6;

    slot.galeAnemometerPivot.rotation.set(0, slot.phaseA, 0);

    // 6 taut pale-gold resonance harp-strings vibrate with harmonic shimmer between the granite wings
    const vibAmp = lerp(0.008, 0.022, bless);
    for (let s = 0; s < GALE_STRING_COUNT; s++) {
      const strMesh = slot.galeStrings[s];
      const sPhase = slot.phaseB * (1.2 + s * 0.28) + basePhase + s * 1.05;
      const zVib = Math.sin(sPhase) * vibAmp;
      const thickPulse = 1.0 + Math.abs(Math.sin(sPhase * 0.5)) * lerp(0.12, 0.38, bless);
      strMesh.position.set(0, GALE_STRING_Y[s], zVib);
      strMesh.scale.set(1, thickPulse, thickPulse);
    }

    // Brighten resonance harp-strings & wind-compass inlays smoothly from dormant (~0.55) to <= 1.78 HDR
    const glowScale = lerp(0.55, 1.0, bless) * (0.88 + 0.12 * Math.sin(slot.phaseB * 1.6 + basePhase));
    setClampedRGB(SCRATCH_COLOR, 1.78 * glowScale, 1.62 * glowScale, 0.78 * glowScale, 1.78);
    slot.galeStringMat.color.copy(SCRATCH_COLOR);

    setClampedRGB(SCRATCH_COLOR, 1.68 * glowScale, 1.54 * glowScale, 0.72 * glowScale, 1.74);
    slot.galeCompassRuneMat.color.copy(SCRATCH_COLOR);

    slot.galeWhirlMat.uniforms.uTime.value = time;
    slot.galeWhirlMat.uniforms.uPhase.value = basePhase + slot.phaseA * 0.25;
    slot.galeWhirlMat.uniforms.uBless.value = bless;
  }

  private animateStarfall(
    slot: ShrineSlot,
    dt: number,
    time: number,
    basePhase: number,
    bless: number,
  ): void {
    // 3 nested armillary sphere rings counter-rotate smoothly (>2.75x acceleration when blessed!)
    slot.phaseA += dt * lerp(0.38, 1.08, bless);
    slot.phaseB -= dt * lerp(0.56, 1.56, bless);
    slot.phaseC += dt * lerp(0.78, 2.15, bless);
    if (slot.phaseA > 1e6) slot.phaseA -= 1e6;
    if (slot.phaseB < -1e6) slot.phaseB += 1e6;
    if (slot.phaseC > 1e6) slot.phaseC -= 1e6;

    // Outer meridian ring pitched steeply so all 3 armillary rings form a bold spherical cage at every timestamp
    slot.starfallArmillaryA.rotation.set(
      1.32 + 0.12 * Math.sin(time * 0.55 + basePhase),
      slot.phaseA,
      0.18 + 0.08 * Math.cos(time * 0.48 + basePhase),
    );
    // Middle ecliptic ring (oblique astronomical inclination complementary to outer meridian ring)
    slot.starfallArmillaryB.rotation.set(
      0.68 + 0.12 * Math.cos(time * 0.68 + basePhase),
      slot.phaseB,
      -0.58 + 0.1 * Math.sin(time * 0.62 + basePhase),
    );
    // Inner equatorial ring
    slot.starfallArmillaryC.rotation.set(
      -0.92 + 0.14 * Math.sin(time * 0.8 + basePhase),
      slot.phaseC * 0.85,
      slot.phaseC,
    );

    // Central faceted starlight crystal core spins & gently breathes
    const coreScale = lerp(0.94, 1.08, bless) + Math.sin(time * 2.6 + basePhase) * 0.035;
    slot.starfallCorePivot.rotation.set(
      Math.sin(time * 1.15 + basePhase) * 0.14,
      slot.phaseC * 0.72,
      Math.cos(time * 0.95 + basePhase) * 0.14,
    );
    slot.starfallCorePivot.scale.set(coreScale, coreScale, coreScale);

    // Subtle slow precession on the celestial starlight halo disk
    slot.starfallHaloMesh.rotation.set(0, slot.phaseA * 0.35, 0);

    // Brighten central starlight core & 4 grounded corner lantern crystals in sync (<= 1.78 / <= 1.72 HDR)
    const glowScale = lerp(0.55, 1.0, bless) * (0.89 + 0.11 * Math.sin(time * 3.0 + basePhase));
    setClampedRGB(SCRATCH_COLOR, 0.96 * glowScale, 1.54 * glowScale, 1.78 * glowScale, 1.78);
    slot.starfallCoreMat.color.copy(SCRATCH_COLOR);

    setClampedRGB(SCRATCH_COLOR, 0.88 * glowScale, 1.44 * glowScale, 1.72 * glowScale, 1.72);
    slot.starfallLanternMat.color.copy(SCRATCH_COLOR);

    slot.starfallHaloMat.uniforms.uTime.value = time;
    slot.starfallHaloMat.uniforms.uBless.value = bless;
  }

  getBlessingFactor(id: string): number {
    if (this.disposed || typeof id !== 'string' || id.length === 0) return 0;
    const idx = this.findSlotById(id);
    if (idx < 0) return 0;
    return this.slots[idx].blessFactor;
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
      slot.blessFactor = 0;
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
