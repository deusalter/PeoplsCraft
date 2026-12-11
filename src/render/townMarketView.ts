// Sculpted 3D Living-Town Market Stalls (`TownMarketView`):
// Renders four pooled, zero-allocation, richly sculpted & proximity-responsive merchant stalls
// for the PeoplsCraft central town plaza & crafting district (front facing +Z, minY = 0.000):
//   1. Blacksmith Forge Stall (`blacksmith_stall`, width ~2.75m, height ~3.05m):
//      - Chamfered cobblestone hearth plinth, 4 chamfered oak posts with diagonal knee-braces &
//        wrought-iron strap brackets, and a pitched timber-and-slate scalloped shingle canopy roof
//        crowned by an iron ridge crest.
//      - Sculpted double-horned forged-steel anvil on a 2-hoop riveted oak stump (`x = -0.42, z = +0.28`)
//        with a resting smithing hammer.
//      - Open-rimmed stone-and-iron coal-trough hearth (`x = +0.48, z = -0.10`) heaped with dark
//        charcoal chunks glowing via `FORGE_HEARTH_FRAG` (NormalBlending, <= 1.72 HDR), topped by a
//        tapered riveted sheet-iron chimney hood and 6 rising ember sparks (`forgeSparksPivot`).
//      - Truly open-rimmed hooped oak quenching barrel (`x = +0.96, z = +0.34`) holding unobstructed
//        dark-teal quench water, an A-frame weapon rack displaying a sculpted steel broadsword &
//        bearded battleaxe (`x = -0.96, z = -0.22`), and a swaying wrought-iron oil lantern
//        (`forgeLanternPivot`).
//   2. Apothecary Potion Cart (`apothecary_cart`, width ~2.55m, height ~2.90m):
//      - Ornate 2-wheeled sculpted dark-walnut & brass-bound alchemist cart with two 8-spoke
//        iron-rimmed wagon wheels (`r = 0.48m`, flush minY = 0.000), curved side railings, rear
//        pull-handles, and twin carved wooden front support legs flush at minY = 0.000.
//      - Curved vaulted awning (`y = 2.15..2.90m`) built from alternating rich burgundy-crimson and
//        warm antique-cream scalloped fabric gores with draped front/side valance flaps and 4 turned
//        antique-brass corner finial knobs.
//      - 2-tier stepped walnut apothecary shelf & front counter stocked with 10 sculpted faceted
//        glass potion flasks (ruby crimson, emerald green, sapphire azure, <= 1.76 HDR) with cork
//        stoppers, plus a turned brass mortar-and-pestle and hanging dried herb bundles.
//      - Gently swaying brass oil lantern (`apothecaryLanternPivot`) suspended from a scrolled
//        wrought-iron crane arm with warm amber halo (`LANTERN_HALO_FRAG`).
//   3. Cartographer Pavilion Kiosk (`cartographer_kiosk`, width ~2.65m, height ~3.08m):
//      - Stepped chamfered stone-and-timber explorer's deck (`minY = 0.000`), 4 turned oak pillars
//        with proud antique-brass capitals & corner brackets, waist-high wainscot counter railing,
//        and a hipped slate-and-brass pavilion roof topped by a sculpted brass compass-rose finial.
//      - Slanted oak drafting table centered forward bearing a proud unfurled antique-parchment
//        star-chart sheet with curled scroll edges, golden astrolabe/compass inlays, deep-ink
//        sea-chart accents, and 4 brass corner weights, flanked by a side scroll-cubby stacked
//        with 5 tied parchment chart scrolls and a brass spyglass.
//      - Slowly rotating miniature brass armillary globe (`armillaryOuterPivot` + `armillaryInnerPivot`)
//        cradling a glowing celestial azure-gold globe core (`<= 1.75` HDR), plus a warm brass
//        desk lantern casting golden light across the parchment map.
//   4. Relic Curio Stand (`relic_curio_stand`, width ~2.60m, height ~2.95m):
//      - Stepped dark-ebony & gilded-wood plinth (`minY = 0.000`), 4 ornate fluted gilt-wood
//        corner columns, and a scalloped arched bazaar filigree canopy trimmed with antique-gold
//        cresting and hanging gold tassels.
//      - Sculpted pleated royal-crimson/plum velvet counter cloth cascading cleanly proud over the
//        curio counter with gilded-gold embroidered fringe hem and corner tassels.
//      - 3 turned antique-brass pedestals topped by translucent faceted crystal bell-jars
//        (`BELL_JAR_GLASS_FRAG`, NormalBlending, Fresnel rim sheen, transparent center) housing an
//        amethyst crystal geode cluster (left), a levitating spinning gilded sun-relic chalice
//        (`curioRelicPivot`, center), and an aquamarine arcane prism geode (right) (`<= 1.76` HDR).
//      - Hanging gilded crescent-moon starlight lantern (`curioLanternPivot`) suspended beneath the
//        central scalloped canopy arch.
//
// Craft & WebGL2 invariants:
//   - 100% lofted, chamfered, turned, fluted, swept & draped sculpted geometry (zero cubic primitives).
//   - THREE.NormalBlending strictly on every material and custom GLSL shader.
//   - HDR strictly clamped <= 1.80 (`TOWN_MARKET_MAX_HDR`, forge hearth <= 1.72) across colors,
//     uniforms & GLSL fragments.
//   - WebGL2 shader safety: custom vertex shaders reference only `position`, `uv`, and `normal`.
//   - Dedicated architectural vertex-baker (`bakeArchitecturalGeo` / `reBakeArchAfterTransform`)
//     attenuating horizontal top-cap rim lighting by `(1 - ny * ny * 0.85)`, explicit sRGB->linear
//     (`Math.pow(c, 2.2)`) decoding, and `enforceTopCapLuminanceGuard` (`<= 0.65` linear luminance
//     on `ny > 0.5` vertices, `maxVertColor <= 0.90`).
//   - Per-part transform & world-space lighting re-bake BEFORE merging so materials remain crisp.
//   - Zero per-frame heap allocations inside `syncStalls`, `setStall`, `removeStall`, `update`, `clear`.
import * as THREE from 'three';
import { clamp, lerp, smoothstep } from '../core/noise';
import { setClampedRGB, type RGB } from './bossRig';

// ============================================================================
// 1. Public API Contract Types & Constants
// ============================================================================

export type TownMarketKind =
  | 'blacksmith_stall'
  | 'apothecary_cart'
  | 'cartographer_kiosk'
  | 'relic_curio_stand';

export const TOWN_MARKET_MAX_HDR = 1.8;
export const TOWN_MARKET_PROXIMITY_RADIUS = 8.0;
export const TOWN_MARKET_TOP_CAP_MAX_LINEAR_LUMA = 0.65;
const TOP_CAP_LUMA_SAFE = TOWN_MARKET_TOP_CAP_MAX_LINEAR_LUMA * 0.995;
const STATIC_MAX_VERT_COLOR = 0.9;

export const TOWN_MARKET_KINDS: readonly TownMarketKind[] = [
  'blacksmith_stall',
  'apothecary_cart',
  'cartographer_kiosk',
  'relic_curio_stand',
] as const;

export interface TownMarketSpec {
  readonly kind: TownMarketKind;
  readonly label: string;
  readonly craftRole: string;
  readonly footprintRadius: number;
  readonly approxWidth: number;
  readonly approxHeight: number;
  readonly maxHdr: number;
}

export const TOWN_MARKET_SPECS: Readonly<Record<TownMarketKind, TownMarketSpec>> = {
  blacksmith_stall: {
    kind: 'blacksmith_stall',
    label: 'Blacksmith Forge Stall',
    craftRole: 'Smithing & Weaponsmithing',
    footprintRadius: 1.55,
    approxWidth: 2.75,
    approxHeight: 3.05,
    maxHdr: 1.72,
  },
  apothecary_cart: {
    kind: 'apothecary_cart',
    label: 'Apothecary Potion Cart',
    craftRole: 'Alchemy & Elixirs',
    footprintRadius: 1.45,
    approxWidth: 2.55,
    approxHeight: 2.9,
    maxHdr: 1.76,
  },
  cartographer_kiosk: {
    kind: 'cartographer_kiosk',
    label: 'Cartographer Pavilion Kiosk',
    craftRole: 'Charts & Navigation',
    footprintRadius: 1.5,
    approxWidth: 2.65,
    approxHeight: 3.08,
    maxHdr: 1.75,
  },
  relic_curio_stand: {
    kind: 'relic_curio_stand',
    label: 'Relic Curio Stand',
    craftRole: 'Antiquities & Relics',
    footprintRadius: 1.48,
    approxWidth: 2.6,
    approxHeight: 2.95,
    maxHdr: 1.76,
  },
};

export interface TownMarketEntry {
  id: string;
  kind: TownMarketKind;
  x: number;
  y: number;
  z: number;
  yaw?: number;
  scale?: number;
  activity?: number; // optional 0..1 warmth/activity override
}

export interface TownMarketViewOptions {
  maxStalls?: number; // default 16, clamped [0, 64]
}

const TAU = Math.PI * 2;
const FORGE_SPARK_COUNT = 6;
const FORGE_MAX_HDR = 1.72;

function resolveKindIndex(kind: unknown): number {
  switch (kind) {
    case 'blacksmith_stall':
      return 0;
    case 'apothecary_cart':
      return 1;
    case 'cartographer_kiosk':
      return 2;
    case 'relic_curio_stand':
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
// 2. Material Palette (Rich Medieval-Fantasy Market sRGB Base & Rim Pairs)
// ============================================================================

interface MatTone {
  readonly base: RGB;
  readonly rim: RGB;
  readonly ao?: number;
  readonly spec?: number;
  readonly rimStr?: number;
}

const TONE = {
  cobble: { base: [0.46, 0.43, 0.4], rim: [0.66, 0.62, 0.56], ao: 0.28, spec: 0.08, rimStr: 0.36 },
  darkStone: { base: [0.3, 0.3, 0.32], rim: [0.48, 0.49, 0.54], ao: 0.3, spec: 0.09, rimStr: 0.38 },
  oak: { base: [0.49, 0.34, 0.2], rim: [0.69, 0.52, 0.33], ao: 0.28, spec: 0.1, rimStr: 0.38 },
  honeyOak: { base: [0.58, 0.42, 0.25], rim: [0.76, 0.59, 0.39], ao: 0.26, spec: 0.11, rimStr: 0.36 },
  walnut: { base: [0.29, 0.19, 0.13], rim: [0.48, 0.34, 0.24], ao: 0.3, spec: 0.14, rimStr: 0.4 },
  ebony: { base: [0.19, 0.14, 0.16], rim: [0.38, 0.29, 0.34], ao: 0.32, spec: 0.18, rimStr: 0.44 },
  wroughtIron: { base: [0.22, 0.23, 0.26], rim: [0.46, 0.5, 0.56], ao: 0.26, spec: 0.34, rimStr: 0.46 },
  forgedSteel: { base: [0.56, 0.59, 0.64], rim: [0.84, 0.88, 0.94], ao: 0.2, spec: 0.46, rimStr: 0.48 },
  slateRoof: { base: [0.27, 0.32, 0.39], rim: [0.48, 0.55, 0.65], ao: 0.28, spec: 0.16, rimStr: 0.42 },
  brass: { base: [0.69, 0.52, 0.22], rim: [0.88, 0.75, 0.4], ao: 0.22, spec: 0.4, rimStr: 0.44 },
  giltGold: { base: [0.75, 0.53, 0.18], rim: [0.9, 0.73, 0.33], ao: 0.22, spec: 0.42, rimStr: 0.44 },
  burgundy: { base: [0.56, 0.13, 0.18], rim: [0.78, 0.28, 0.33], ao: 0.26, spec: 0.08, rimStr: 0.36 },
  creamCloth: { base: [0.82, 0.76, 0.64], rim: [0.92, 0.87, 0.76], ao: 0.22, spec: 0.06, rimStr: 0.28 },
  plumVelvet: { base: [0.45, 0.1, 0.23], rim: [0.72, 0.22, 0.42], ao: 0.28, spec: 0.12, rimStr: 0.42 },
  deepCanopy: { base: [0.3, 0.11, 0.22], rim: [0.54, 0.24, 0.4], ao: 0.28, spec: 0.1, rimStr: 0.4 },
  parchment: { base: [0.83, 0.75, 0.58], rim: [0.93, 0.87, 0.72], ao: 0.16, spec: 0.05, rimStr: 0.24 },
  chartInk: { base: [0.21, 0.29, 0.42], rim: [0.38, 0.5, 0.64], ao: 0.18, spec: 0.08, rimStr: 0.28 },
  herbSage: { base: [0.31, 0.45, 0.26], rim: [0.49, 0.66, 0.4], ao: 0.26, spec: 0.06, rimStr: 0.34 },
  herbLavender: { base: [0.48, 0.34, 0.58], rim: [0.68, 0.52, 0.78], ao: 0.24, spec: 0.06, rimStr: 0.34 },
  cork: { base: [0.64, 0.49, 0.33], rim: [0.78, 0.64, 0.46], ao: 0.24, spec: 0.06, rimStr: 0.28 },
  quenchWater: { base: [0.12, 0.34, 0.4], rim: [0.3, 0.62, 0.7], ao: 0.12, spec: 0.36, rimStr: 0.34 },
  charcoal: { base: [0.16, 0.14, 0.14], rim: [0.36, 0.22, 0.16], ao: 0.32, spec: 0.14, rimStr: 0.38 },
  leather: { base: [0.34, 0.2, 0.14], rim: [0.52, 0.34, 0.24], ao: 0.26, spec: 0.14, rimStr: 0.34 },
} as const satisfies Record<string, MatTone>;

// ============================================================================
// 3. Shared Scratch Objects & Architectural Vertex-Baker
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

export interface ArchBakeOpts {
  keyDir?: readonly [number, number, number];
  aoStrength?: number;
  rimPower?: number;
  rimStrength?: number;
  metallicSpec?: number;
  decodeSrgb?: boolean;
}

/**
 * Final hard top-cap linear luminance & peak vertex-color safety guard:
 * Guarantees that EVERY static architectural vertex keeps max RGB channel <= `STATIC_MAX_VERT_COLOR` (0.90)
 * and EVERY upward-facing vertex (`ny > 0.5`) has linear luminance
 * `0.2126*r + 0.7152*g + 0.0722*b <= TOWN_MARKET_TOP_CAP_MAX_LINEAR_LUMA` (0.65, scaled to 99.5% when exceeded)
 * using proportional RGB scaling so warm burnished gold, parchment, and wood retain true hue without blowout.
 */
function enforceTopCapLuminanceGuard(geo: THREE.BufferGeometry): THREE.BufferGeometry {
  const nAttr = geo.attributes.normal as THREE.BufferAttribute | undefined;
  const cAttr = geo.attributes.color as THREE.BufferAttribute | undefined;
  if (!nAttr || !cAttr) return geo;

  const nArr = nAttr.array as Float32Array;
  const cArr = cAttr.array as Float32Array;
  const count = cAttr.count;
  let modified = false;

  for (let i = 0; i < count; i++) {
    const o = i * 3;
    let r = Number.isFinite(cArr[o]) ? clamp(cArr[o], 0, 1) : 0;
    let g = Number.isFinite(cArr[o + 1]) ? clamp(cArr[o + 1], 0, 1) : 0;
    let b = Number.isFinite(cArr[o + 2]) ? clamp(cArr[o + 2], 0, 1) : 0;

    const peakCh = Math.max(r, g, b);
    if (peakCh > STATIC_MAX_VERT_COLOR) {
      const chSc = STATIC_MAX_VERT_COLOR / peakCh;
      r *= chSc;
      g *= chSc;
      b *= chSc;
      modified = true;
    }

    const ny = nArr[o + 1];
    if (ny > 0.5) {
      const luma = 0.2126 * r + 0.7152 * g + 0.0722 * b;
      if (luma > TOWN_MARKET_TOP_CAP_MAX_LINEAR_LUMA) {
        const sc = TOP_CAP_LUMA_SAFE / luma;
        r *= sc;
        g *= sc;
        b *= sc;
        modified = true;
      }
    }

    if (r !== cArr[o] || g !== cArr[o + 1] || b !== cArr[o + 2]) {
      cArr[o] = r;
      cArr[o + 1] = g;
      cArr[o + 2] = b;
      modified = true;
    }
  }

  if (modified) cAttr.needsUpdate = true;
  return geo;
}

/**
 * Architectural Vertex-Baker:
 * Bakes directional key light + hemisphere fill + vertical ambient occlusion + grazing rim
 * highlight into vertex colors, explicitly attenuating horizontal top-cap rim lighting by
 * `(1 - ny * ny * 0.85)` so flat horizontal table tops, counter tops, wooden planks, plinths,
 * and stone bases NEVER blow out to chalky white under ACES Filmic, while vertical chamfers,
 * carved bevels, metal bands, and roof ridges retain crisp rim highlights.
 * Applies explicit sRGB-to-linear decoding (`Math.pow(c, 2.2)`) clamped via `enforceTopCapLuminanceGuard`
 * (`<= 0.65` linear luminance on `ny > 0.5` vertices, max channel `<= 0.90`).
 */
function bakeArchitecturalGeo(
  geo: THREE.BufferGeometry,
  base: RGB,
  rim: RGB,
  opts: ArchBakeOpts = {},
): THREE.BufferGeometry {
  if (!geo.attributes.normal) geo.computeVertexNormals();
  sanitizePositionsAndNormals(geo);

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

  const [lx, ly, lz] = opts.keyDir ?? [0.34, 0.78, 0.52];
  const aoStrength = opts.aoStrength ?? 0.26;
  const rimPower = opts.rimPower ?? 1.9;
  const rimStrength = opts.rimStrength ?? 0.4;
  const metallicSpec = opts.metallicSpec ?? 0.16;
  const decodeSrgb = opts.decodeSrgb ?? true;

  // Half-vector between overhead key light and 3/4 viewer (+Z/+Y)
  const hx = lx * 0.62;
  const hy = (ly + 0.34) * 0.62;
  const hz = (lz + 0.86) * 0.62;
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
    const diffuse = 0.4 + 0.58 * smoothstep(-0.65, 0.9, ndl);
    const ao = 1 - aoStrength * (1 - yNorm) * (1 - Math.max(0, ny) * 0.5);

    // Explicit horizontal top-cap rim attenuation `(1 - ny * ny * 0.85)`:
    // Flat horizontal tops (ny ~ 1) keep warm rich wood/stone tones without chalky washout,
    // while vertical chamfers, bevels, roof ridges, and metallic trims catch crisp rim light.
    const horizRimAtten = 1 - ny * ny * 0.85;
    const rimAmt =
      Math.pow(clamp(1 - Math.abs(nz), 0, 1), rimPower) * rimStrength * horizRimAtten;

    // Attenuate broad flat-top specular slightly for matte architecture while keeping bevel glints
    const specAtten = lerp(1.0, 0.42, clamp(ny * ny, 0, 1) * (1 - clamp(metallicSpec, 0, 0.6)));
    const spec =
      Math.pow(clamp(nx * hnx + ny * hny + nz * hnz, 0, 1), 11) * metallicSpec * specAtten;

    const lit = diffuse * ao;
    const rRaw = clamp(base[0] * lit + rim[0] * rimAmt + spec * (0.38 + base[0] * 0.65), 0, 1);
    const gRaw = clamp(base[1] * lit + rim[1] * rimAmt + spec * (0.38 + base[1] * 0.65), 0, 1);
    const bRaw = clamp(base[2] * lit + rim[2] * rimAmt + spec * (0.38 + base[2] * 0.65), 0, 1);

    let rLin = decodeSrgb ? srgbToLinear(rRaw) : rRaw;
    let gLin = decodeSrgb ? srgbToLinear(gRaw) : gRaw;
    let bLin = decodeSrgb ? srgbToLinear(bRaw) : bRaw;

    const peakCh = Math.max(rLin, gLin, bLin);
    if (peakCh > STATIC_MAX_VERT_COLOR) {
      const chSc = STATIC_MAX_VERT_COLOR / peakCh;
      rLin *= chSc;
      gLin *= chSc;
      bLin *= chSc;
    }

    if (ny > 0.5) {
      const luma = 0.2126 * rLin + 0.7152 * gLin + 0.0722 * bLin;
      if (luma > TOWN_MARKET_TOP_CAP_MAX_LINEAR_LUMA) {
        const sc = TOP_CAP_LUMA_SAFE / luma;
        rLin *= sc;
        gLin *= sc;
        bLin *= sc;
      }
    }

    col[i * 3] = rLin;
    col[i * 3 + 1] = gLin;
    col[i * 3 + 2] = bLin;
  }

  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return enforceTopCapLuminanceGuard(geo);
}

/**
 * Re-computes world-space normals and re-bakes architectural vertex shading AFTER rotating or
 * positioning each individual material part (BEFORE merging) so oak, cobblestone, iron, brass,
 * fabric, velvet, and parchment remain distinct and accurately lit from overhead.
 */
function reBakeArchAfterTransform(
  geo: THREE.BufferGeometry,
  base: RGB,
  rim: RGB,
  opts: ArchBakeOpts = {},
): THREE.BufferGeometry {
  const nonIdx = ensureNonIndexedValid(geo);
  return bakeArchitecturalGeo(nonIdx, base, rim, opts);
}

/**
 * Convenience helper enforcing the Per-Part Transform & Bake Rule:
 * transforms a single part to its world position/orientation, re-bakes its architectural
 * vertex lighting using its own `MatTone`, and appends it to `parts`.
 */
function placeTonePart(
  parts: THREE.BufferGeometry[],
  rawGeo: THREE.BufferGeometry,
  tone: MatTone,
  tx = 0,
  ty = 0,
  tz = 0,
  rx = 0,
  ry = 0,
  rz = 0,
  sx = 1,
  sy = 1,
  sz = 1,
): void {
  transformGeo(rawGeo, tx, ty, tz, rx, ry, rz, sx, sy, sz);
  const baked = reBakeArchAfterTransform(rawGeo, tone.base, tone.rim, {
    aoStrength: tone.ao,
    metallicSpec: tone.spec,
    rimStrength: tone.rimStr,
  });
  parts.push(baked);
}

/**
 * Bakes linear luminous vertex shading in `[0.55, 1.0]` for glowing emissive sub-meshes
 * (potion liquid, lantern cores, crystal geodes, celestial globe, sun-relic) whose HDR tint
 * is controlled via `MeshBasicMaterial.color` (strictly clamped <= 1.80).
 */
function bakeLuminousGeo(
  rawGeo: THREE.BufferGeometry,
  coreTone: RGB,
  edgeTone: RGB,
): THREE.BufferGeometry {
  const geo = ensureNonIndexedValid(rawGeo);
  const nrm = geo.attributes.normal as THREE.BufferAttribute;
  const count = nrm.count;
  const col = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const nx = nrm.getX(i);
    const ny = nrm.getY(i);
    const nz = nrm.getZ(i);
    const face = smoothstep(-0.35, 0.9, Math.abs(nz) * 0.55 + Math.max(0, ny) * 0.45 + Math.abs(nx) * 0.25);
    col[i * 3] = clamp(lerp(edgeTone[0], coreTone[0], face), 0, 1);
    col[i * 3 + 1] = clamp(lerp(edgeTone[1], coreTone[1], face), 0, 1);
    col[i * 3 + 2] = clamp(lerp(edgeTone[2], coreTone[2], face), 0, 1);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return geo;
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

// ============================================================================
// 4. Sculpted Procedural Architecture & Prop Geometry Builders (Zero Cubic Primitives)
// ============================================================================

/**
 * Lofts an architectural chamfered beam/plank/plinth/panel with 8 beveled vertical edges
 * and beveled top/bottom transitions (zero cubic primitives, base at y=0, top at y=height).
 */
function buildRawChamferedBeam(
  width: number,
  height: number,
  depth: number,
  bevel: number,
  opts: {
    topTaperX?: number;
    topTaperZ?: number;
    topOffsetX?: number;
    topOffsetZ?: number;
  } = {},
): THREE.BufferGeometry {
  const hw = width * 0.5;
  const hd = depth * 0.5;
  const b = Math.min(bevel, hw * 0.42, hd * 0.42, height * 0.36);
  const bY = Math.min(b, height * 0.22);
  const topTaperX = opts.topTaperX ?? 1.0;
  const topTaperZ = opts.topTaperZ ?? 1.0;
  const topOffX = opts.topOffsetX ?? 0;
  const topOffZ = opts.topOffsetZ ?? 0;

  const profileY = [0, bY, height - bY, height];
  const insetXZ = [b * 0.5, 0, 0, b * 0.55];
  const taperLerp = [0, 0.08, 0.92, 1.0];

  const pos: number[] = [];
  const idx: number[] = [];
  const sides = 8;

  for (let r = 0; r < 4; r++) {
    const y = profileY[r];
    const ins = insetXZ[r];
    const t = taperLerp[r];
    const tx = lerp(1.0, topTaperX, t);
    const tz = lerp(1.0, topTaperZ, t);
    const ox = lerp(0, topOffX, t);
    const oz = lerp(0, topOffZ, t);
    const xOut = Math.max(0.002, hw * tx - ins);
    const zOut = Math.max(0.002, hd * tz - ins);
    const bx = Math.min(b, xOut * 0.44);
    const bz = Math.min(b, zOut * 0.44);
    const xIn = Math.max(0.001, xOut - bx);
    const zIn = Math.max(0.001, zOut - bz);

    const ringPts: readonly [number, number][] = [
      [ox - xIn, oz + zOut],
      [ox + xIn, oz + zOut],
      [ox + xOut, oz + zIn],
      [ox + xOut, oz - zIn],
      [ox + xIn, oz - zOut],
      [ox - xIn, oz - zOut],
      [ox - xOut, oz - zIn],
      [ox - xOut, oz + zIn],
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
  pos.push(topOffX, height, topOffZ);
  for (let s = 0; s < sides; s++) {
    const sn = (s + 1) % sides;
    idx.push(topC, lastRow + s, lastRow + sn);
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  indexed.setIndex(idx);
  return ensureNonIndexedValid(indexed);
}

interface TurnedRing {
  y: number;
  rx: number;
  rz?: number;
  xOff?: number;
  zOff?: number;
  fluteAmp?: number;
  twist?: number;
}

/**
 * Multi-ring turned/fluted loft builder for oak pillars, fluted gilt columns, potion flasks,
 * turned brass pedestals, barrel staves, mortar bowls, spyglasses, and finial spires.
 */
function buildRawTurnedLoft(
  rings: readonly TurnedRing[],
  sides: number,
  opts: {
    capTop?: boolean;
    capBottom?: boolean;
    fluteLobes?: number;
    angleOffset?: number;
  } = {},
): THREE.BufferGeometry {
  const nRings = rings.length;
  const capTop = opts.capTop ?? true;
  const capBottom = opts.capBottom ?? true;
  const fluteLobes = opts.fluteLobes ?? 0;
  const angleOffset = opts.angleOffset ?? 0;

  const pos: number[] = [];
  const idx: number[] = [];

  for (let r = 0; r < nRings; r++) {
    const ring = rings[r];
    const rx = ring.rx;
    const rz = ring.rz ?? rx;
    const xOff = ring.xOff ?? 0;
    const zOff = ring.zOff ?? 0;
    const fAmp = ring.fluteAmp ?? 0;
    const twist = ring.twist ?? 0;
    for (let s = 0; s < sides; s++) {
      const u = s / sides;
      const a = u * TAU + twist + angleOffset;
      const flute = fAmp !== 0 && fluteLobes > 0 ? 1 + fAmp * Math.cos(u * TAU * fluteLobes) : 1;
      pos.push(xOff + Math.sin(a) * rx * flute, ring.y, zOff + Math.cos(a) * rz * flute);
    }
  }

  for (let r = 0; r < nRings - 1; r++) {
    const rowA = r * sides;
    const rowB = (r + 1) * sides;
    for (let s = 0; s < sides; s++) {
      const sn = (s + 1) % sides;
      idx.push(rowA + s, rowA + sn, rowB + s);
      idx.push(rowA + sn, rowB + sn, rowB + s);
    }
  }

  if (capBottom && nRings > 0) {
    const first = rings[0];
    const cIdx = pos.length / 3;
    pos.push(first.xOff ?? 0, first.y, first.zOff ?? 0);
    for (let s = 0; s < sides; s++) {
      const sn = (s + 1) % sides;
      idx.push(cIdx, sn, s);
    }
  }

  if (capTop && nRings > 0) {
    const last = rings[nRings - 1];
    const lastRow = (nRings - 1) * sides;
    const cIdx = pos.length / 3;
    pos.push(last.xOff ?? 0, last.y, last.zOff ?? 0);
    for (let s = 0; s < sides; s++) {
      const sn = (s + 1) % sides;
      idx.push(cIdx, lastRow + s, lastRow + sn);
    }
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  indexed.setIndex(idx);
  return ensureNonIndexedValid(indexed);
}

/**
 * Builds a true open-rimmed hollow wooden stave barrel (outer curved wall -> thick rounded rim
 * lip -> inner cavity wall descending to an unobstructed interior floor; NEVER capped at the top!).
 */
function buildRawHollowBarrel(
  height: number,
  baseR: number,
  bellyR: number,
  rimR: number,
  wallThickness: number,
  cavityFloorY: number,
  sides = 14,
): THREE.BufferGeometry {
  const rings: TurnedRing[] = [
    // Outer wall ascending from y=0 to y=height
    { y: 0, rx: baseR },
    { y: height * 0.18, rx: lerp(baseR, bellyR, 0.55) },
    { y: height * 0.5, rx: bellyR },
    { y: height * 0.84, rx: lerp(rimR, bellyR, 0.45) },
    { y: height - 0.014, rx: rimR },
    // Rounded rim lip turning inward
    { y: height, rx: rimR - wallThickness * 0.35 },
    { y: height - 0.012, rx: rimR - wallThickness },
    // Inner hollow cavity wall descending inside
    { y: lerp(height, cavityFloorY, 0.5), rx: rimR - wallThickness * 1.05 },
    { y: cavityFloorY, rx: Math.max(0.06, rimR - wallThickness * 1.15) },
  ];
  // capBottom closes bottom at y=0, capTop closes inner cavity floor at y=cavityFloorY (NOT the top rim!)
  return buildRawTurnedLoft(rings, sides, { capBottom: true, capTop: true });
}

/** Sculpted faceted torus ring in XZ plane for barrel hoops, wagon tires, armillary rings, collars. */
function buildRawFacetedRing(
  majorR: number,
  minorR: number,
  radialSegs: number,
  tubularSegs: number,
  yScale = 1.0,
): THREE.BufferGeometry {
  const pos: number[] = [];
  const idx: number[] = [];

  for (let i = 0; i < tubularSegs; i++) {
    const phi = (i / tubularSegs) * TAU;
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
  return ensureNonIndexedValid(indexed);
}

/**
 * Parallel-transport swept faceted tube along a 3D polyline for wrought-iron crane scrolls,
 * cart handles, canopy arches, curled parchment scroll rims, and chains.
 */
function buildRawCurvedTube(
  points: readonly (readonly [number, number, number])[],
  radii: readonly number[],
  sides: number,
  opts: { capEnds?: boolean; ellipticalRatio?: number } = {},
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
  return ensureNonIndexedValid(indexed);
}

/**
 * Builds a solid double-sided stitched grid shell from a custom surface evaluator `(u, v) -> [x, y, z]`
 * with thickness displaced along local surface normal — used for curved striped awning gores,
 * scalloped valance drapes, pleated velvet counter cloths, and curved bazaar canopy roofs.
 */
function buildRawThickSurface(
  segU: number,
  segV: number,
  thickness: number,
  evalPoint: (u: number, v: number) => readonly [number, number, number],
  evalNormal?: (u: number, v: number) => readonly [number, number, number],
): THREE.BufferGeometry {
  const cols = segU + 1;
  const rows = segV + 1;
  const gridCount = cols * rows;
  const basePts: [number, number, number][] = new Array(gridCount);
  const norms: [number, number, number][] = new Array(gridCount);

  for (let iv = 0; iv <= segV; iv++) {
    const v = iv / segV;
    for (let iu = 0; iu <= segU; iu++) {
      const u = iu / segU;
      const p = evalPoint(u, v);
      basePts[iv * cols + iu] = [p[0], p[1], p[2]];
    }
  }

  for (let iv = 0; iv <= segV; iv++) {
    const v = iv / segV;
    for (let iu = 0; iu <= segU; iu++) {
      const u = iu / segU;
      const idx0 = iv * cols + iu;
      if (evalNormal) {
        const n = evalNormal(u, v);
        const l = Math.hypot(n[0], n[1], n[2]) || 1;
        norms[idx0] = [n[0] / l, n[1] / l, n[2] / l];
      } else {
        const pL = basePts[iv * cols + Math.max(0, iu - 1)];
        const pR = basePts[iv * cols + Math.min(segU, iu + 1)];
        const pD = basePts[Math.max(0, iv - 1) * cols + iu];
        const pU = basePts[Math.min(segV, iv + 1) * cols + iu];
        const ux = pR[0] - pL[0];
        const uy = pR[1] - pL[1];
        const uz = pR[2] - pL[2];
        const vx = pU[0] - pD[0];
        const vy = pU[1] - pD[1];
        const vz = pU[2] - pD[2];
        let nx = uy * vz - uz * vy;
        let ny = uz * vx - ux * vz;
        let nz = ux * vy - uy * vx;
        const l = Math.hypot(nx, ny, nz) || 1;
        nx /= l;
        ny /= l;
        nz /= l;
        norms[idx0] = [nx, ny, nz];
      }
    }
  }

  const pos: number[] = [];
  const idx: number[] = [];
  const halfT = thickness * 0.5;

  for (let layer = 0; layer < 2; layer++) {
    const sgn = layer === 0 ? 1 : -1;
    for (let k = 0; k < gridCount; k++) {
      const p = basePts[k];
      const n = norms[k];
      pos.push(p[0] + n[0] * halfT * sgn, p[1] + n[1] * halfT * sgn, p[2] + n[2] * halfT * sgn);
    }
  }

  for (let iv = 0; iv < segV; iv++) {
    for (let iu = 0; iu < segU; iu++) {
      const a = iv * cols + iu;
      const b = a + 1;
      const c = a + cols;
      const d = c + 1;
      idx.push(a, b, c, b, d, c);
      const ia = a + gridCount;
      const ib = b + gridCount;
      const ic = c + gridCount;
      const id = d + gridCount;
      idx.push(ia, ic, ib, ib, ic, id);
    }
  }

  // Stitch perimeter edges
  for (let iu = 0; iu < segU; iu++) {
    const a = iu,
      b = iu + 1,
      ia = a + gridCount,
      ib = b + gridCount;
    idx.push(a, ia, b, b, ia, ib);
    const ba = segV * cols + iu,
      bb = ba + 1,
      iba = ba + gridCount,
      ibb = bb + gridCount;
    idx.push(ba, bb, iba, bb, ibb, iba);
  }
  for (let iv = 0; iv < segV; iv++) {
    const a = iv * cols,
      c = a + cols,
      ia = a + gridCount,
      ic = c + gridCount;
    idx.push(a, c, ia, c, ic, ia);
    const ra = iv * cols + segU,
      rc = ra + cols,
      ira = ra + gridCount,
      irc = rc + gridCount;
    idx.push(ra, ira, rc, rc, ira, irc);
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  indexed.setIndex(idx);
  return ensureNonIndexedValid(indexed);
}

/**
 * Builds a beveled diamond-section crescent arc in XY plane for the Relic Curio Stand's
 * gilded crescent-moon lantern cradle and bearded axe blades.
 */
function buildRawCrescentArc(
  majorR: number,
  maxRadialHalfW: number,
  maxDepthHalfD: number,
  startAngle: number,
  endAngle: number,
  arcSegs: number,
): THREE.BufferGeometry {
  const sides = 6;
  const pos: number[] = [];
  const idx: number[] = [];

  for (let i = 0; i <= arcSegs; i++) {
    const u = i / arcSegs;
    const a = lerp(startAngle, endAngle, u);
    const taper = Math.pow(Math.sin(u * Math.PI), 0.72);
    const hw = Math.max(0.005, maxRadialHalfW * taper);
    const hd = Math.max(0.004, maxDepthHalfD * (0.28 + 0.72 * taper));
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const cx = ca * majorR;
    const cy = sa * majorR;

    const profile: readonly [number, number][] = [
      [hw, 0],
      [hw * 0.3, hd],
      [-hw * 0.45, hd * 0.72],
      [-hw, 0],
      [-hw * 0.45, -hd * 0.72],
      [hw * 0.3, -hd],
    ];
    for (let s = 0; s < sides; s++) {
      const pr = profile[s][0];
      const pz = profile[s][1];
      pos.push(cx + ca * pr, cy + sa * pr, pz);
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
  return ensureNonIndexedValid(indexed);
}

/**
 * Builds a faceted pointed hexagonal crystal prism (for amethyst/aquamarine geodes & sparks).
 */
function buildRawCrystalPrism(radius: number, height: number, tipHeight: number, sides = 6): THREE.BufferGeometry {
  return buildRawTurnedLoft(
    [
      { y: 0, rx: radius * 0.85 },
      { y: height * 0.35, rx: radius * 1.04 },
      { y: height, rx: radius * 0.92 },
      { y: height + tipHeight, rx: 0.003 },
    ],
    sides,
    { capBottom: true, capTop: true },
  );
}

/**
 * Builds a UV-mapped faceted circular disk (with >= 48 vertices) for glowing hearth coal surface
 * and soft lantern aura halos.
 */
function buildUvDiskGeo(
  radiusX: number,
  radiusZ: number,
  radialSegs = 20,
  domeHeight = 0,
  rings = 3,
): THREE.BufferGeometry {
  const pos: number[] = [];
  const uvs: number[] = [];
  const idx: number[] = [];

  // Center vertex
  pos.push(0, domeHeight, 0);
  uvs.push(0.5, 0.5);

  for (let r = 1; r <= rings; r++) {
    const f = r / rings;
    const y = domeHeight * Math.cos(f * Math.PI * 0.5);
    for (let s = 0; s < radialSegs; s++) {
      const a = (s / radialSegs) * TAU;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      pos.push(ca * radiusX * f, y, sa * radiusZ * f);
      uvs.push(0.5 + ca * 0.5 * f, 0.5 + sa * 0.5 * f);
    }
  }

  // Center fan
  for (let s = 0; s < radialSegs; s++) {
    const sn = (s + 1) % radialSegs;
    idx.push(0, 1 + sn, 1 + s);
  }
  // Outer rings
  for (let r = 1; r < rings; r++) {
    const rowA = 1 + (r - 1) * radialSegs;
    const rowB = 1 + r * radialSegs;
    for (let s = 0; s < radialSegs; s++) {
      const sn = (s + 1) % radialSegs;
      idx.push(rowA + s, rowA + sn, rowB + s);
      idx.push(rowA + sn, rowB + sn, rowB + s);
    }
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  indexed.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  indexed.setIndex(idx);
  return ensureNonIndexedValid(indexed);
}

/**
 * Builds a vertical XY billboard-like UV disk for lantern halos (pure position + uv, >= 48 verts).
 */
function buildVerticalHaloDiskGeo(radius: number, segs = 18): THREE.BufferGeometry {
  const geo = buildUvDiskGeo(radius, radius, segs, 0, 2);
  transformGeo(geo, 0, 0, 0, Math.PI * 0.5, 0, 0, 1, 1, 1);
  return ensureNonIndexedValid(geo);
}

/**
 * Builds a faceted domed crystal bell-jar with clean outward normals and UVs for
 * `BELL_JAR_GLASS_FRAG` Fresnel rim shader (open bottom, closed smooth dome top).
 */
function buildBellJarGlassGeo(
  radius: number,
  cylHeight: number,
  domeHeight: number,
  sides = 14,
  domeRings = 5,
): THREE.BufferGeometry {
  const ringData: { y: number; r: number; v: number }[] = [
    { y: 0.0, r: radius * 1.03, v: 0.0 },
    { y: 0.03, r: radius, v: 0.08 },
    { y: cylHeight * 0.5, r: radius, v: 0.34 },
    { y: cylHeight, r: radius, v: 0.6 },
  ];
  for (let i = 1; i <= domeRings; i++) {
    const t = i / domeRings;
    const theta = t * (Math.PI * 0.5);
    const r = Math.max(0.004, Math.cos(theta) * radius);
    const y = cylHeight + Math.sin(theta) * domeHeight;
    ringData.push({ y, r, v: 0.6 + t * 0.4 });
  }

  const pos: number[] = [];
  const uvs: number[] = [];
  const idx: number[] = [];
  const nRings = ringData.length;

  for (let r = 0; r < nRings; r++) {
    const rd = ringData[r];
    for (let s = 0; s <= sides; s++) {
      const u = s / sides;
      const a = u * TAU;
      pos.push(Math.sin(a) * rd.r, rd.y, Math.cos(a) * rd.r);
      uvs.push(u, rd.v);
    }
  }

  const stride = sides + 1;
  for (let r = 0; r < nRings - 1; r++) {
    const rowA = r * stride;
    const rowB = (r + 1) * stride;
    for (let s = 0; s < sides; s++) {
      idx.push(rowA + s, rowA + s + 1, rowB + s);
      idx.push(rowA + s + 1, rowB + s + 1, rowB + s);
    }
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  indexed.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  indexed.setIndex(idx);
  return ensureNonIndexedValid(indexed);
}

// ============================================================================
// 5. Custom WebGL2-Safe GLSL Shaders (NormalBlending, HDR Clamped <= 1.80)
// ============================================================================

const MARKET_QUAD_VERT = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

/**
 * Molten-ember coal-bed shader for the Blacksmith Forge hearth (NormalBlending, <= 1.72 HDR).
 */
const FORGE_HEARTH_FRAG = /* glsl */ `
uniform float uTime;
uniform float uPhase;
uniform float uActivity;
uniform vec3 uEmberDeep;
uniform vec3 uEmberHot;
varying vec2 vUv;

float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float vnoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float a = hash21(i);
  float b = hash21(i + vec2(1.0, 0.0));
  float c = hash21(i + vec2(0.0, 1.0));
  float d = hash21(i + vec2(1.0, 1.0));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}

void main() {
  vec2 p = vUv * 2.0 - 1.0;
  float dist = length(p);
  if (dist > 1.0) discard;

  float t = uTime * mix(0.9, 2.2, uActivity) + uPhase;
  float n1 = vnoise(vUv * 7.5 + vec2(t * 0.14, -t * 0.11));
  float n2 = vnoise(vUv * 15.0 - vec2(t * 0.22, t * 0.17));
  float cracks = smoothstep(0.32, 0.78, n1 * 0.62 + n2 * 0.38);

  float breathe = 0.84 + 0.16 * sin(t * 1.9 + n1 * 3.1);
  float radial = smoothstep(1.0, 0.14, dist);
  float heat = clamp(radial * (0.42 + 0.58 * cracks) * breathe * mix(0.68, 1.05, uActivity), 0.0, 1.0);

  vec3 charDark = vec3(0.09, 0.06, 0.05);
  vec3 col = mix(charDark, uEmberDeep, smoothstep(0.14, 0.52, heat));
  col = mix(col, uEmberHot, smoothstep(0.48, 0.92, heat));
  col = min(col, vec3(1.72));
  col = min(col, vec3(1.8));

  float alpha = smoothstep(1.0, 0.72, dist) * (0.76 + 0.22 * heat);
  gl_FragColor = vec4(col, alpha);
}
`;

/**
 * Soft warm amber-gold starlight halo for swinging/desk market lanterns (NormalBlending, <= 1.80 HDR).
 */
const LANTERN_HALO_FRAG = /* glsl */ `
uniform float uTime;
uniform float uPhase;
uniform float uActivity;
uniform vec3 uWarmCore;
uniform vec3 uOuterAmber;
varying vec2 vUv;

void main() {
  vec2 p = vUv * 2.0 - 1.0;
  float r = length(p);
  if (r > 1.0) discard;

  float flicker = 0.9 + 0.1 * sin(uTime * 3.6 + uPhase) * cos(uTime * 2.3 + uPhase * 0.7);
  float core = exp(-r * r * 5.8);
  float soft = smoothstep(1.0, 0.08, r);
  float angle = atan(p.y, p.x);
  float star = 0.86 + 0.14 * cos(angle * 4.0 + uPhase * 0.5);

  float energy = (core * 0.85 + soft * 0.32) * star * flicker * mix(0.58, 1.0, uActivity);
  vec3 col = mix(uOuterAmber, uWarmCore, clamp(core * 1.15, 0.0, 1.0)) * energy;
  col = min(col, vec3(1.8));

  float alpha = clamp((core * 0.42 + soft * soft * 0.18) * mix(0.62, 0.94, uActivity), 0.0, 0.58);
  gl_FragColor = vec4(col, alpha);
}
`;

/**
 * WebGL2-safe Fresnel vertex shader for faceted crystal bell-jars (pure position + normal + uv).
 */
const BELL_JAR_GLASS_VERT = /* glsl */ `
varying vec3 vViewNormal;
varying vec3 vViewDir;
varying vec2 vUv;

void main() {
  vUv = uv;
  vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
  vViewNormal = normalize(normalMatrix * normal);
  vViewDir = normalize(-mvPos.xyz);
  gl_Position = projectionMatrix * mvPos;
}
`;

/**
 * Translucent faceted crystal bell-jar shader:
 * Crisp Fresnel glass-rim sheen with transparent center so interior relics remain 100% unobstructed.
 * NormalBlending, HDR strictly clamped <= 1.76.
 */
const BELL_JAR_GLASS_FRAG = /* glsl */ `
uniform float uActivity;
uniform vec3 uGlassTint;
uniform vec3 uRimGlint;
varying vec3 vViewNormal;
varying vec3 vViewDir;
varying vec2 vUv;

void main() {
  vec3 N = normalize(vViewNormal);
  vec3 V = normalize(vViewDir);
  float ndv = abs(dot(N, V));
  float fresnel = pow(clamp(1.0 - ndv, 0.0, 1.0), 2.35);

  // Crisp angled specular glass highlight band
  vec3 L = normalize(vec3(0.42, 0.72, 0.56));
  vec3 H = normalize(L + V);
  float spec = pow(clamp(abs(dot(N, H)), 0.0, 1.0), 26.0);

  // Subtle top-dome crown highlight & base glass ring thickening
  float baseBand = smoothstep(0.14, 0.0, vUv.y) * 0.22;
  float domeSheen = smoothstep(0.7, 0.98, vUv.y) * 0.12;

  vec3 col = mix(uGlassTint, uRimGlint, clamp(fresnel * 0.85 + spec * 0.7, 0.0, 1.0));
  col *= mix(0.84, 1.08, uActivity);
  col += uRimGlint * spec * 0.45;
  col = min(col, vec3(1.76));
  col = min(col, vec3(1.8));

  // Transparent center (~0.06) so interior relics stay razor-crisp; luminous grazing glass rim
  float alpha = clamp(0.055 + fresnel * 0.42 + spec * 0.24 + baseBand + domeSheen, 0.04, 0.62);
  gl_FragColor = vec4(col, alpha);
}
`;

// ============================================================================
// 6. Stall 0: Blacksmith Forge Stall (`blacksmith_stall`)
//    Width ~2.75m, Height ~3.05m, minY = 0.000, front +Z
// ============================================================================

interface BlacksmithGeos {
  staticMesh: THREE.BufferGeometry;
  hearthSurface: THREE.BufferGeometry;
  spark: THREE.BufferGeometry;
  lanternFrame: THREE.BufferGeometry;
  lanternCore: THREE.BufferGeometry;
  lanternHalo: THREE.BufferGeometry;
}

function buildBlacksmithGeos(): BlacksmithGeos {
  const parts: THREE.BufferGeometry[] = [];

  // 1) Low chamfered cobblestone hearth plinth (minY = 0.000..0.14)
  placeTonePart(parts, buildRawChamferedBeam(2.68, 0.14, 1.84, 0.05), TONE.cobble, 0, 0, 0);
  // Proud stone curb trim strips around plinth perimeter (+0.02m proud, flush minY = 0)
  placeTonePart(parts, buildRawChamferedBeam(2.72, 0.08, 0.12, 0.025), TONE.darkStone, 0, 0, 0.9);
  placeTonePart(parts, buildRawChamferedBeam(2.72, 0.08, 0.12, 0.025), TONE.darkStone, 0, 0, -0.9);
  // Decorative stone paving stepping stones proud on plinth top (+0.018m)
  placeTonePart(parts, buildRawChamferedBeam(0.72, 0.025, 0.56, 0.012), TONE.darkStone, -0.42, 0.135, 0.28);
  placeTonePart(parts, buildRawChamferedBeam(1.04, 0.03, 0.88, 0.015), TONE.darkStone, 0.48, 0.135, -0.1);

  // 2) Four stout chamfered oak posts + wrought-iron strap footings + knee-braces
  const postCoords: readonly [number, number][] = [
    [-1.12, 0.68],
    [1.12, 0.68],
    [-1.12, -0.68],
    [1.12, -0.68],
  ];
  for (let i = 0; i < postCoords.length; i++) {
    const [px, pz] = postCoords[i];
    // Stone footing pad + wrought-iron strap collar
    placeTonePart(parts, buildRawChamferedBeam(0.24, 0.08, 0.24, 0.03), TONE.darkStone, px, 0.12, pz);
    placeTonePart(parts, buildRawChamferedBeam(0.15, 2.26, 0.15, 0.025), TONE.oak, px, 0.16, pz);
    // Proud wrought-iron lower & upper bracket bands (+0.02m proud)
    placeTonePart(parts, buildRawChamferedBeam(0.185, 0.07, 0.185, 0.018), TONE.wroughtIron, px, 0.28, pz);
    placeTonePart(parts, buildRawChamferedBeam(0.185, 0.08, 0.185, 0.018), TONE.wroughtIron, px, 2.26, pz);

    // Diagonal oak knee-braces along X and Z
    const xDir = px < 0 ? 1 : -1;
    const zDir = pz < 0 ? 1 : -1;
    placeTonePart(
      parts,
      buildRawChamferedBeam(0.09, 0.52, 0.09, 0.018),
      TONE.oak,
      px + xDir * 0.22,
      2.02,
      pz,
      0,
      0,
      -xDir * 0.78,
    );
    placeTonePart(
      parts,
      buildRawChamferedBeam(0.09, 0.46, 0.09, 0.018),
      TONE.oak,
      px,
      2.04,
      pz + zDir * 0.2,
      zDir * 0.78,
      0,
      0,
    );
  }

  // Horizontal oak roof tie-beams & purlins
  placeTonePart(parts, buildRawChamferedBeam(2.46, 0.14, 0.14, 0.024), TONE.oak, 0, 2.34, 0.68);
  placeTonePart(parts, buildRawChamferedBeam(2.46, 0.14, 0.14, 0.024), TONE.oak, 0, 2.34, -0.68);
  placeTonePart(parts, buildRawChamferedBeam(0.14, 0.14, 1.56, 0.024), TONE.oak, -1.12, 2.34, 0);
  placeTonePart(parts, buildRawChamferedBeam(0.14, 0.14, 1.56, 0.024), TONE.oak, 1.12, 2.34, 0);
  // Central oak ridge beam & gable king posts
  placeTonePart(parts, buildRawChamferedBeam(2.68, 0.13, 0.12, 0.02), TONE.oak, 0, 2.86, 0);
  placeTonePart(parts, buildRawChamferedBeam(0.12, 0.48, 0.12, 0.02), TONE.oak, -1.12, 2.42, 0);
  placeTonePart(parts, buildRawChamferedBeam(0.12, 0.48, 0.12, 0.02), TONE.oak, 1.12, 2.42, 0);

  // 3) Pitched timber-and-slate forge canopy roof (width ~2.75m, y = 2.35..3.05m)
  const roofSlopeAngle = 0.51; // ~29 degrees pitch
  const slopeLen = 1.06;
  const roofW = 2.75;
  for (let side = -1; side <= 1; side += 2) {
    // Under-deck oak roof sheathing
    placeTonePart(
      parts,
      buildRawChamferedBeam(roofW - 0.06, 0.055, slopeLen, 0.015),
      TONE.oak,
      0,
      2.64,
      side * 0.47,
      side * roofSlopeAngle,
      0,
      0,
    );
    // 4 overlapping courses of sculpted scalloped dark-slate roof shingles proud of sheathing
    for (let row = 0; row < 4; row++) {
      const f = (row + 0.5) / 4; // 0 = ridge, 1 = eave
      const dAlong = lerp(0.16, 0.86, f);
      const ry = 2.91 - dAlong * Math.sin(roofSlopeAngle) + 0.04;
      const rz = side * (dAlong * Math.cos(roofSlopeAngle) + 0.03);
      const shingleCourse = buildRawThickSurface(
        14,
        3,
        0.028,
        (u, v) => {
          const sx = (u - 0.5) * roofW;
          const scallop = Math.abs(Math.sin(u * Math.PI * 10)) * 0.038 * v;
          const sz = (v - 0.5) * 0.27 + scallop;
          const sy = (1 - v) * 0.014;
          return [sx, sy, sz];
        },
      );
      placeTonePart(parts, shingleCourse, TONE.slateRoof, 0, ry, rz, side * roofSlopeAngle, 0, 0);
    }
    // Proud carved oak gable rafters at ends
    placeTonePart(
      parts,
      buildRawChamferedBeam(0.08, 0.09, slopeLen + 0.08, 0.016),
      TONE.walnut,
      -1.31,
      2.63,
      side * 0.47,
      side * roofSlopeAngle,
      0,
      0,
    );
    placeTonePart(
      parts,
      buildRawChamferedBeam(0.08, 0.09, slopeLen + 0.08, 0.016),
      TONE.walnut,
      1.31,
      2.63,
      side * 0.47,
      side * roofSlopeAngle,
      0,
      0,
    );
  }
  // Wrought-iron ridge crest & decorative finials (maxY = 3.05m)
  placeTonePart(parts, buildRawChamferedBeam(2.74, 0.06, 0.14, 0.02), TONE.wroughtIron, 0, 2.93, 0);
  for (let i = -3; i <= 3; i++) {
    placeTonePart(
      parts,
      buildRawTurnedLoft(
        [
          { y: 0, rx: 0.032 },
          { y: 0.045, rx: 0.04 },
          { y: 0.085, rx: 0.018 },
          { y: 0.12, rx: 0.005 },
        ],
        6,
      ),
      TONE.wroughtIron,
      i * 0.42,
      2.93,
      0,
    );
  }

  // 4) Sculpted Horned Iron Anvil on Banded Oak Stump (`x = -0.42, z = +0.28`)
  const ax = -0.42;
  const az = 0.28;
  // Multi-ring weathered oak stump seated on plinth (y = 0.13..0.72)
  placeTonePart(
    parts,
    buildRawTurnedLoft(
      [
        { y: 0, rx: 0.29, rz: 0.28, fluteAmp: 0.06 },
        { y: 0.14, rx: 0.255, rz: 0.25, fluteAmp: 0.04 },
        { y: 0.36, rx: 0.245, rz: 0.242, fluteAmp: 0.03 },
        { y: 0.54, rx: 0.255, rz: 0.25, fluteAmp: 0.02 },
        { y: 0.59, rx: 0.24, rz: 0.238 },
      ],
      14,
      { fluteLobes: 7 },
    ),
    TONE.oak,
    ax,
    0.13,
    az,
  );
  // Two proud riveted dark-iron hoops around stump (+0.022m proud)
  placeTonePart(parts, buildRawFacetedRing(0.262, 0.024, 6, 16, 1.35), TONE.wroughtIron, ax, 0.28, az);
  placeTonePart(parts, buildRawFacetedRing(0.262, 0.024, 6, 16, 1.35), TONE.wroughtIron, ax, 0.56, az);
  // Classic double-horned forged-steel anvil (y = 0.72..1.08)
  // Wide stepped anvil foot
  placeTonePart(parts, buildRawChamferedBeam(0.44, 0.08, 0.24, 0.022), TONE.wroughtIron, ax, 0.72, az);
  // Tapered recessed anvil waist
  placeTonePart(
    parts,
    buildRawChamferedBeam(0.32, 0.15, 0.18, 0.025, { topTaperX: 0.84, topTaperZ: 0.82 }),
    TONE.wroughtIron,
    ax,
    0.79,
    az,
  );
  // Broad polished forged-steel anvil body & flat work face
  placeTonePart(parts, buildRawChamferedBeam(0.5, 0.13, 0.22, 0.02), TONE.forgedSteel, ax + 0.02, 0.93, az);
  // Sweeping conical round horn pointing toward -X
  placeTonePart(
    parts,
    buildRawTurnedLoft(
      [
        { y: 0, rx: 0.088, rz: 0.072 },
        { y: 0.12, rx: 0.068, rz: 0.058 },
        { y: 0.24, rx: 0.038, rz: 0.034 },
        { y: 0.32, rx: 0.012, rz: 0.012 },
      ],
      10,
    ),
    TONE.forgedSteel,
    ax - 0.21,
    1.0,
    az,
    0,
    0,
    Math.PI * 0.5 + 0.06,
  );
  // Stepped square heel horn extending toward +X
  placeTonePart(
    parts,
    buildRawChamferedBeam(0.18, 0.08, 0.16, 0.016, { topTaperX: 0.88, topTaperZ: 0.84 }),
    TONE.forgedSteel,
    ax + 0.31,
    0.97,
    az,
  );
  // Resting smithing hammer perched diagonally on anvil work face
  placeTonePart(
    parts,
    buildRawTurnedLoft(
      [
        { y: 0, rx: 0.018 },
        { y: 0.24, rx: 0.015 },
        { y: 0.34, rx: 0.019 },
      ],
      8,
    ),
    TONE.honeyOak,
    ax + 0.14,
    1.075,
    az + 0.03,
    Math.PI * 0.5,
    0.42,
    0,
  );
  placeTonePart(
    parts,
    buildRawChamferedBeam(0.14, 0.065, 0.075, 0.015),
    TONE.forgedSteel,
    ax + 0.01,
    1.06,
    az - 0.04,
    0,
    0.42,
    0,
  );

  // 5) Open-Rimmed Coal-Trough Hearth & Sheet-Iron Chimney Hood (`x = +0.48, z = -0.10`)
  const hx = 0.48;
  const hz = -0.1;
  // Masonry stone forge base (y = 0.14..0.82)
  placeTonePart(
    parts,
    buildRawChamferedBeam(0.96, 0.68, 0.82, 0.035, { topTaperX: 0.96, topTaperZ: 0.96 }),
    TONE.cobble,
    hx,
    0.14,
    hz,
  );
  // Iron reinforcement bands around forge masonry (+0.02m proud)
  placeTonePart(parts, buildRawChamferedBeam(0.99, 0.055, 0.85, 0.015), TONE.wroughtIron, hx, 0.32, hz);
  placeTonePart(parts, buildRawChamferedBeam(0.98, 0.06, 0.84, 0.015), TONE.wroughtIron, hx, 0.76, hz);
  // 4 SEPARATE raised masonry parapet walls forming a TRUE OPEN-RIMMED coal-trough cavity (y = 0.81..0.98)
  placeTonePart(parts, buildRawChamferedBeam(0.94, 0.17, 0.12, 0.022), TONE.darkStone, hx, 0.81, hz + 0.34);
  placeTonePart(parts, buildRawChamferedBeam(0.94, 0.17, 0.12, 0.022), TONE.darkStone, hx, 0.81, hz - 0.34);
  placeTonePart(parts, buildRawChamferedBeam(0.12, 0.17, 0.62, 0.022), TONE.darkStone, hx - 0.41, 0.81, hz);
  placeTonePart(parts, buildRawChamferedBeam(0.12, 0.17, 0.62, 0.022), TONE.darkStone, hx + 0.41, 0.81, hz);

  // Heaped dark-charcoal coal chunks sitting visibly inside the open hearth cavity
  const coalOffsets: readonly [number, number, number, number][] = [
    [-0.18, 0.86, 0.1, 0.075],
    [0.02, 0.88, 0.14, 0.08],
    [0.2, 0.86, 0.06, 0.07],
    [-0.12, 0.89, -0.1, 0.082],
    [0.14, 0.89, -0.12, 0.078],
    [0.0, 0.91, -0.02, 0.088],
    [-0.24, 0.85, -0.04, 0.065],
    [0.24, 0.85, -0.06, 0.068],
  ];
  for (let i = 0; i < coalOffsets.length; i++) {
    const [cx, cy, cz, cr] = coalOffsets[i];
    placeTonePart(
      parts,
      buildRawTurnedLoft(
        [
          { y: 0, rx: cr * 0.95, rz: cr * 0.85 },
          { y: cr * 0.55, rx: cr * 1.08, rz: cr * 0.96 },
          { y: cr * 1.05, rx: cr * 0.45, rz: cr * 0.52 },
        ],
        6,
      ),
      TONE.charcoal,
      hx + cx,
      cy,
      hz + cz,
      0.18 * (i % 3),
      i * 0.9,
      0.14 * ((i + 1) % 2),
    );
  }

  // Tapered riveted sheet-iron chimney hood rising cleanly into canopy roof (y = 1.66..3.04)
  placeTonePart(
    parts,
    buildRawTurnedLoft(
      [
        { y: 0, rx: 0.48, rz: 0.42 },
        { y: 0.1, rx: 0.46, rz: 0.4 },
        { y: 0.44, rx: 0.24, rz: 0.22 },
        { y: 0.72, rx: 0.16, rz: 0.16 },
        { y: 1.28, rx: 0.15, rz: 0.15 },
      ],
      8,
      { capBottom: false, capTop: true, angleOffset: Math.PI / 8 },
    ),
    TONE.wroughtIron,
    hx,
    1.66,
    hz,
  );
  // Proud iron rim collar at hood mouth + chimney rain cap at top (y = 3.04)
  placeTonePart(parts, buildRawFacetedRing(0.46, 0.025, 6, 8, 1.1), TONE.wroughtIron, hx, 1.69, hz, 0, Math.PI / 8, 0);
  placeTonePart(
    parts,
    buildRawTurnedLoft(
      [
        { y: 0, rx: 0.24 },
        { y: 0.08, rx: 0.04 },
      ],
      8,
    ),
    TONE.wroughtIron,
    hx,
    2.96,
    hz,
  );
  // 2 wrought-iron support rods anchoring chimney hood to forge back corners
  placeTonePart(parts, buildRawTurnedLoft([{ y: 0, rx: 0.018 }, { y: 0.76, rx: 0.018 }], 6), TONE.wroughtIron, hx - 0.38, 0.94, hz - 0.3);
  placeTonePart(parts, buildRawTurnedLoft([{ y: 0, rx: 0.018 }, { y: 0.76, rx: 0.018 }], 6), TONE.wroughtIron, hx + 0.38, 0.94, hz - 0.3);

  // 6) Truly Open-Rimmed Quenching Barrel (`x = +0.96, z = +0.34`)
  const bx = 0.96;
  const bz = 0.34;
  placeTonePart(
    parts,
    buildRawHollowBarrel(0.62, 0.22, 0.265, 0.24, 0.038, 0.44, 14),
    TONE.oak,
    bx,
    0.13,
    bz,
  );
  // Two proud iron barrel hoops (+0.018m proud)
  placeTonePart(parts, buildRawFacetedRing(0.256, 0.018, 6, 16, 1.3), TONE.wroughtIron, bx, 0.28, bz);
  placeTonePart(parts, buildRawFacetedRing(0.26, 0.018, 6, 16, 1.3), TONE.wroughtIron, bx, 0.59, bz);
  // Unobstructed dark-teal quench water surface recessed visibly inside the open rim (y = 0.66)
  placeTonePart(
    parts,
    buildRawTurnedLoft(
      [
        { y: 0, rx: 0.205 },
        { y: 0.018, rx: 0.205 },
      ],
      14,
      { capBottom: false, capTop: true },
    ),
    TONE.quenchWater,
    bx,
    0.64,
    bz,
  );

  // 7) Wooden A-Frame Weapon Display Rack (`x = -0.96, z = -0.22`) with Broadsword & Battleaxe
  const wx = -0.96;
  const wz = -0.22;
  // A-frame uprights & crossbars
  placeTonePart(parts, buildRawChamferedBeam(0.08, 1.38, 0.08, 0.015), TONE.walnut, wx - 0.22, 0.14, wz, 0.1, 0, 0.06);
  placeTonePart(parts, buildRawChamferedBeam(0.08, 1.38, 0.08, 0.015), TONE.walnut, wx + 0.22, 0.14, wz, 0.1, 0, -0.06);
  placeTonePart(parts, buildRawChamferedBeam(0.58, 0.075, 0.09, 0.015), TONE.oak, wx, 0.44, wz + 0.04);
  placeTonePart(parts, buildRawChamferedBeam(0.52, 0.075, 0.09, 0.015), TONE.oak, wx, 1.24, wz - 0.04);

  // Sculpted Steel Broadsword mounted on rack left side (x = wx - 0.10)
  placeTonePart(
    parts,
    buildRawTurnedLoft(
      [
        { y: 0, rx: 0.042, rz: 0.014 },
        { y: 0.68, rx: 0.036, rz: 0.012 },
        { y: 0.84, rx: 0.005, rz: 0.005 },
      ],
      4,
      { angleOffset: Math.PI * 0.25 },
    ),
    TONE.forgedSteel,
    wx - 0.1,
    0.58,
    wz + 0.08,
    -0.08,
    0,
    0,
  );
  // Broadsword crossguard, grip, pommel
  placeTonePart(parts, buildRawChamferedBeam(0.22, 0.035, 0.04, 0.01), TONE.brass, wx - 0.1, 0.56, wz + 0.08);
  placeTonePart(parts, buildRawTurnedLoft([{ y: 0, rx: 0.018 }, { y: 0.16, rx: 0.016 }], 8), TONE.leather, wx - 0.1, 0.4, wz + 0.09);
  placeTonePart(parts, buildRawTurnedLoft([{ y: 0, rx: 0.026 }, { y: 0.045, rx: 0.012 }], 8), TONE.brass, wx - 0.1, 0.37, wz + 0.09);

  // Sculpted Bearded Steel Battleaxe mounted on rack right side (x = wx + 0.12)
  placeTonePart(
    parts,
    buildRawTurnedLoft([{ y: 0, rx: 0.02 }, { y: 0.96, rx: 0.022 }], 8),
    TONE.oak,
    wx + 0.12,
    0.42,
    wz + 0.08,
    -0.08,
    0,
    -0.06,
  );
  placeTonePart(
    parts,
    buildRawCrescentArc(0.14, 0.065, 0.018, -1.15, 0.95, 10),
    TONE.forgedSteel,
    wx + 0.08,
    1.18,
    wz + 0.04,
    0,
    0.2,
    0,
  );
  placeTonePart(parts, buildRawChamferedBeam(0.08, 0.09, 0.07, 0.014), TONE.wroughtIron, wx + 0.14, 1.15, wz + 0.04);

  // Scrolled wrought-iron crane arm on front-left post holding the forge lantern
  const cranePts: readonly [number, number, number][] = [
    [-1.12, 2.22, 0.68],
    [-1.18, 2.26, 0.74],
    [-1.26, 2.24, 0.8],
    [-1.28, 2.18, 0.82],
  ];
  placeTonePart(parts, buildRawCurvedTube(cranePts, [0.022, 0.019, 0.016, 0.014], 6), TONE.wroughtIron);

  const staticMesh = enforceTopCapLuminanceGuard(clampGeoMinY(mergeSculptedGeos(parts), 0));

  // Glowing domed coal-bed shader mesh sitting inside the open trough (y = 0.92..1.03)
  const hearthSurface = buildUvDiskGeo(0.36, 0.28, 20, 0.1, 3);
  transformGeo(hearthSurface, hx, 0.92, hz);

  // Faceted rising ember spark geometry
  const spark = bakeLuminousGeo(buildRawCrystalPrism(0.022, 0.032, 0.028, 5), [1.0, 0.92, 0.65], [0.95, 0.45, 0.12]);

  // Swinging wrought-iron lantern frame (local origin at hook pivot)
  const lFrameParts: THREE.BufferGeometry[] = [];
  placeTonePart(lFrameParts, buildRawTurnedLoft([{ y: -0.08, rx: 0.012 }, { y: 0, rx: 0.014 }], 6), TONE.wroughtIron);
  placeTonePart(
    lFrameParts,
    buildRawTurnedLoft(
      [
        { y: -0.15, rx: 0.12 },
        { y: -0.09, rx: 0.05 },
        { y: -0.06, rx: 0.022 },
      ],
      8,
    ),
    TONE.wroughtIron,
  );
  placeTonePart(
    lFrameParts,
    buildRawTurnedLoft(
      [
        { y: -0.35, rx: 0.075 },
        { y: -0.32, rx: 0.105 },
      ],
      8,
    ),
    TONE.wroughtIron,
  );
  for (let s = 0; s < 4; s++) {
    const a = (s / 4) * TAU + Math.PI * 0.25;
    placeTonePart(
      lFrameParts,
      buildRawTurnedLoft([{ y: -0.33, rx: 0.01 }, { y: -0.14, rx: 0.01 }], 6),
      TONE.wroughtIron,
      Math.cos(a) * 0.088,
      0,
      Math.sin(a) * 0.088,
    );
  }
  const lanternFrame = enforceTopCapLuminanceGuard(mergeSculptedGeos(lFrameParts));

  const lanternCore = bakeLuminousGeo(
    buildRawTurnedLoft(
      [
        { y: -0.31, rx: 0.058 },
        { y: -0.23, rx: 0.07 },
        { y: -0.15, rx: 0.056 },
      ],
      8,
    ),
    [1.0, 0.9, 0.56],
    [0.92, 0.52, 0.18],
  );
  const lanternHalo = buildVerticalHaloDiskGeo(0.28, 18);
  transformGeo(lanternHalo, 0, -0.23, 0);

  return { staticMesh, hearthSurface, spark, lanternFrame, lanternCore, lanternHalo };
}

// ============================================================================
// 7. Stall 1: Apothecary Potion Cart (`apothecary_cart`)
//    Width ~2.55m, Height ~2.90m, minY = 0.000, front +Z
// ============================================================================

interface ApothecaryGeos {
  staticMesh: THREE.BufferGeometry;
  rubyFlasks: THREE.BufferGeometry;
  emeraldFlasks: THREE.BufferGeometry;
  sapphireFlasks: THREE.BufferGeometry;
  lanternFrame: THREE.BufferGeometry;
  lanternCore: THREE.BufferGeometry;
  lanternHalo: THREE.BufferGeometry;
}

function buildSculptedWheelParts(parts: THREE.BufferGeometry[], wx: number, wy: number, wz: number): void {
  // Turned walnut hub & proud brass axle cap
  placeTonePart(
    parts,
    buildRawTurnedLoft(
      [
        { y: -0.075, rx: 0.095 },
        { y: 0, rx: 0.115 },
        { y: 0.075, rx: 0.095 },
      ],
      10,
    ),
    TONE.walnut,
    wx,
    wy,
    wz,
    0,
    0,
    Math.PI * 0.5,
  );
  const capX = wx > 0 ? wx + 0.075 : wx - 0.075;
  placeTonePart(
    parts,
    buildRawTurnedLoft([{ y: -0.02, rx: 0.058 }, { y: 0.03, rx: 0.038 }], 8),
    TONE.brass,
    capX,
    wy,
    wz,
    0,
    0,
    wx > 0 ? -Math.PI * 0.5 : Math.PI * 0.5,
  );

  // 8 tapered wooden spokes radiating to felloe
  for (let s = 0; s < 8; s++) {
    const a = (s / 8) * TAU;
    placeTonePart(
      parts,
      buildRawTurnedLoft(
        [
          { y: 0.08, rx: 0.026 },
          { y: 0.25, rx: 0.02 },
          { y: 0.42, rx: 0.023 },
        ],
        6,
      ),
      TONE.oak,
      wx,
      wy,
      wz,
      a,
      0,
      0,
    );
  }

  // Sculpted wooden felloe ring (r = 0.43) + proud dark-iron tire ring (outer r = 0.48 -> minY = 0.000!)
  placeTonePart(parts, buildRawFacetedRing(0.43, 0.036, 8, 20, 1.05), TONE.walnut, wx, wy, wz, 0, 0, Math.PI * 0.5);
  placeTonePart(parts, buildRawFacetedRing(0.464, 0.016, 6, 20, 1.8), TONE.wroughtIron, wx, wy, wz, 0, 0, Math.PI * 0.5);
}

function buildApothecaryGeos(): ApothecaryGeos {
  const parts: THREE.BufferGeometry[] = [];
  const rubyParts: THREE.BufferGeometry[] = [];
  const emeraldParts: THREE.BufferGeometry[] = [];
  const sapphireParts: THREE.BufferGeometry[] = [];

  // 1) Two large 8-spoke iron-rimmed wagon wheels (`r = 0.48m`, bottom strictly flush at minY = 0.000!)
  buildSculptedWheelParts(parts, -1.12, 0.48, -0.04);
  buildSculptedWheelParts(parts, 1.12, 0.48, -0.04);
  // Under-carriage axle beam linking both wheels
  placeTonePart(parts, buildRawChamferedBeam(2.3, 0.1, 0.11, 0.02), TONE.wroughtIron, 0, 0.43, -0.04);

  // Twin carved wooden front support legs resting flush at minY = 0.000
  for (let side = -1; side <= 1; side += 2) {
    placeTonePart(
      parts,
      buildRawTurnedLoft(
        [
          { y: 0, rx: 0.065 },
          { y: 0.06, rx: 0.05 },
          { y: 0.28, rx: 0.056 },
          { y: 0.48, rx: 0.048 },
          { y: 0.56, rx: 0.062 },
        ],
        8,
      ),
      TONE.walnut,
      side * 0.78,
      0,
      0.56,
    );
    // Proud antique-brass leg foot shoe
    placeTonePart(parts, buildRawFacetedRing(0.062, 0.016, 6, 10, 1.3), TONE.brass, side * 0.78, 0.025, 0.56);
    // Sculpted rear pull-handles extending back
    const handlePts: readonly [number, number, number][] = [
      [side * 0.78, 0.62, -0.58],
      [side * 0.82, 0.68, -0.78],
      [side * 0.84, 0.74, -0.94],
    ];
    placeTonePart(parts, buildRawCurvedTube(handlePts, [0.036, 0.03, 0.026], 8), TONE.oak);
    placeTonePart(parts, buildRawFacetedRing(0.03, 0.012, 6, 8, 1.2), TONE.brass, side * 0.84, 0.74, -0.92, Math.PI * 0.5, 0, 0);
  }

  // 2) Carved dark-walnut & brass-bound cart body (y = 0.52..1.16)
  placeTonePart(parts, buildRawChamferedBeam(1.98, 0.62, 1.26, 0.038), TONE.walnut, 0, 0.52, 0);
  // Proud serving counter top slab (y = 1.12..1.20)
  placeTonePart(parts, buildRawChamferedBeam(2.12, 0.08, 1.38, 0.024), TONE.oak, 0, 1.12, 0.02);
  // Proud brass trim bands & corner brackets along front & sides (+0.02m proud)
  placeTonePart(parts, buildRawChamferedBeam(2.02, 0.055, 1.3, 0.014), TONE.brass, 0, 0.58, 0);
  placeTonePart(parts, buildRawChamferedBeam(2.02, 0.05, 1.3, 0.014), TONE.brass, 0, 1.04, 0);
  for (let i = -1; i <= 1; i++) {
    placeTonePart(parts, buildRawChamferedBeam(0.46, 0.3, 0.03, 0.01), TONE.oak, i * 0.6, 0.69, 0.64);
    placeTonePart(parts, buildRawChamferedBeam(0.5, 0.03, 0.04, 0.008), TONE.brass, i * 0.6, 0.83, 0.645);
  }
  // Curved carved walnut side railings along left & right counter edges
  for (let side = -1; side <= 1; side += 2) {
    const railPts: readonly [number, number, number][] = [
      [side * 0.98, 1.2, -0.54],
      [side * 1.0, 1.35, -0.25],
      [side * 1.0, 1.34, 0.25],
      [side * 0.98, 1.2, 0.56],
    ];
    placeTonePart(parts, buildRawCurvedTube(railPts, [0.024, 0.026, 0.026, 0.024], 8), TONE.walnut);
  }

  // 3) Four turned walnut canopy posts + antique-brass corner finial knobs
  const cPosts: readonly [number, number][] = [
    [-0.98, 0.58],
    [0.98, 0.58],
    [-0.98, -0.58],
    [0.98, -0.58],
  ];
  for (let i = 0; i < cPosts.length; i++) {
    const [cx, cz] = cPosts[i];
    placeTonePart(
      parts,
      buildRawTurnedLoft(
        [
          { y: 0, rx: 0.054 },
          { y: 0.14, rx: 0.04 },
          { y: 0.54, rx: 0.044 },
          { y: 0.94, rx: 0.038 },
          { y: 1.06, rx: 0.052 },
        ],
        8,
      ),
      TONE.walnut,
      cx,
      1.18,
      cz,
    );
    // Proud brass collars & corner finial knob
    placeTonePart(parts, buildRawFacetedRing(0.054, 0.014, 6, 10, 1.3), TONE.brass, cx, 1.32, cz);
    placeTonePart(parts, buildRawFacetedRing(0.054, 0.014, 6, 10, 1.3), TONE.brass, cx, 2.16, cz);
    placeTonePart(
      parts,
      buildRawTurnedLoft(
        [
          { y: 0, rx: 0.028 },
          { y: 0.055, rx: 0.056 },
          { y: 0.11, rx: 0.024 },
          { y: 0.15, rx: 0.006 },
        ],
        8,
      ),
      TONE.brass,
      cx,
      2.24,
      cz,
    );
  }
  // Upper canopy wooden frame beams
  placeTonePart(parts, buildRawChamferedBeam(2.08, 0.075, 0.075, 0.016), TONE.walnut, 0, 2.16, 0.58);
  placeTonePart(parts, buildRawChamferedBeam(2.08, 0.075, 0.075, 0.016), TONE.walnut, 0, 2.16, -0.58);

  // 4) Striped Burgundy-and-Cream Vaulted Draped Awning (`y = 2.15..2.90m`, width ~2.55m)
  const stripeCount = 9;
  const awningW = 2.48;
  const stripeW = awningW / stripeCount;
  for (let s = 0; s < stripeCount; s++) {
    const tone = s % 2 === 0 ? TONE.burgundy : TONE.creamCloth;
    const x0 = -awningW * 0.5 + s * stripeW;
    const x1 = x0 + stripeW + 0.008; // tiny seam overlap so zero cracks
    // Arched vaulted fabric gore spanning Z from -0.82 to +0.82, peaking at y = 2.88m
    const gore = buildRawThickSurface(4, 12, 0.032, (u, v) => {
      const gx = lerp(x0, x1, u);
      const gz = lerp(-0.82, 0.82, v);
      const arch = Math.cos((v - 0.5) * Math.PI); // 0 at eaves, 1 at center ridge
      const crownSag = Math.sin(u * Math.PI) * 0.018;
      const gy = 2.2 + Math.pow(Math.max(0, arch), 0.78) * 0.67 + crownSag;
      return [gx, gy, gz];
    });
    placeTonePart(parts, gore, tone);

    // Draped scalloped front & back valance flaps hanging cleanly proud (y = 2.00..2.22)
    for (let fb = -1; fb <= 1; fb += 2) {
      const valance = buildRawThickSurface(5, 4, 0.024, (u, v) => {
        const vx = lerp(x0, x1, u);
        const lobe = Math.sin(u * Math.PI);
        const drop = 0.14 + lobe * 0.095;
        const vy = 2.21 - v * drop;
        const vz = fb * (0.835 + Math.sin(v * Math.PI) * 0.02);
        return [vx, vy, vz];
      });
      placeTonePart(parts, valance, tone);
    }
  }
  // Scalloped side valances (left & right eaves) + antique-brass ridge crest finials (maxY = 2.90m)
  for (let side = -1; side <= 1; side += 2) {
    const sideVal = buildRawThickSurface(10, 4, 0.024, (u, v) => {
      const vz = lerp(-0.78, 0.78, u);
      const lobe = Math.abs(Math.sin(u * Math.PI * 5));
      const vy = 2.21 - v * (0.12 + lobe * 0.075);
      const vx = side * (1.255 + Math.sin(v * Math.PI) * 0.016);
      return [vx, vy, vz];
    });
    placeTonePart(parts, sideVal, TONE.burgundy);
  }
  // Turned brass ridge finials along vaulted crest (y = 2.88..2.90)
  placeTonePart(parts, buildRawChamferedBeam(2.5, 0.036, 0.046, 0.01), TONE.brass, 0, 2.86, 0);

  // 5) 2-Tier Stepped Walnut Apothecary Shelf & 10 Luminous Faceted Potion Flasks
  // Rear stepped shelf riser (tier 1: y = 1.40, tier 2: y = 1.68)
  placeTonePart(parts, buildRawChamferedBeam(1.86, 0.22, 0.34, 0.018), TONE.walnut, 0, 1.19, -0.34);
  placeTonePart(parts, buildRawChamferedBeam(1.9, 0.045, 0.38, 0.012), TONE.oak, 0, 1.39, -0.34);
  placeTonePart(parts, buildRawChamferedBeam(1.86, 0.28, 0.2, 0.018), TONE.walnut, 0, 1.42, -0.45);
  placeTonePart(parts, buildRawChamferedBeam(1.9, 0.045, 0.24, 0.012), TONE.oak, 0, 1.67, -0.45);
  // Proud brass shelf lip rails (+0.02m proud so bottles sit framed)
  placeTonePart(parts, buildRawChamferedBeam(1.92, 0.022, 0.022, 0.006), TONE.brass, 0, 1.45, -0.16);
  placeTonePart(parts, buildRawChamferedBeam(1.92, 0.022, 0.022, 0.006), TONE.brass, 0, 1.73, -0.34);

  // Helper to build one sculpted faceted potion flask (liquid body + brass neck collar + cork)
  const addPotionFlask = (
    fx: number,
    fy: number,
    fz: number,
    style: 0 | 1 | 2, // 0=round-bellied, 1=diamond-vial, 2=tall-necked
    colorIdx: 0 | 1 | 2, // 0=ruby, 1=emerald, 2=sapphire
    sc = 1.0,
  ): void => {
    let bodyRings: TurnedRing[];
    let neckY: number;
    if (style === 0) {
      bodyRings = [
        { y: 0, rx: 0.042 * sc },
        { y: 0.055 * sc, rx: 0.072 * sc },
        { y: 0.11 * sc, rx: 0.068 * sc },
        { y: 0.155 * sc, rx: 0.028 * sc },
        { y: 0.2 * sc, rx: 0.026 * sc },
      ];
      neckY = 0.2 * sc;
    } else if (style === 1) {
      bodyRings = [
        { y: 0, rx: 0.036 * sc },
        { y: 0.085 * sc, rx: 0.074 * sc },
        { y: 0.17 * sc, rx: 0.028 * sc },
        { y: 0.22 * sc, rx: 0.025 * sc },
      ];
      neckY = 0.22 * sc;
    } else {
      bodyRings = [
        { y: 0, rx: 0.048 * sc },
        { y: 0.12 * sc, rx: 0.054 * sc },
        { y: 0.18 * sc, rx: 0.024 * sc },
        { y: 0.26 * sc, rx: 0.024 * sc },
      ];
      neckY = 0.26 * sc;
    }
    const sides = style === 1 ? 6 : 8;
    const rawFlask = buildRawTurnedLoft(bodyRings, sides);
    transformGeo(rawFlask, fx, fy, fz);
    const coreTone: RGB =
      colorIdx === 0 ? [1.0, 0.36, 0.44] : colorIdx === 1 ? [0.36, 1.0, 0.56] : [0.36, 0.72, 1.0];
    const edgeTone: RGB =
      colorIdx === 0 ? [0.76, 0.12, 0.2] : colorIdx === 1 ? [0.12, 0.68, 0.28] : [0.14, 0.36, 0.82];
    const bakedFlask = bakeLuminousGeo(rawFlask, coreTone, edgeTone);
    if (colorIdx === 0) rubyParts.push(bakedFlask);
    else if (colorIdx === 1) emeraldParts.push(bakedFlask);
    else sapphireParts.push(bakedFlask);

    // Brass neck rim + cork stopper
    placeTonePart(parts, buildRawFacetedRing(0.028 * sc, 0.008 * sc, 6, 8, 1.1), TONE.brass, fx, fy + neckY, fz);
    placeTonePart(
      parts,
      buildRawTurnedLoft(
        [
          { y: 0, rx: 0.019 * sc },
          { y: 0.036 * sc, rx: 0.024 * sc },
        ],
        6,
      ),
      TONE.cork,
      fx,
      fy + neckY,
      fz,
    );
  };

  // Top shelf (4 flasks), mid shelf (3 flasks), front counter (3 flasks) = 10 faceted flasks
  addPotionFlask(-0.68, 1.71, -0.45, 2, 0, 1.02);
  addPotionFlask(-0.22, 1.71, -0.45, 0, 1, 1.05);
  addPotionFlask(0.24, 1.71, -0.45, 1, 2, 1.04);
  addPotionFlask(0.68, 1.71, -0.45, 0, 0, 0.98);

  addPotionFlask(-0.56, 1.43, -0.26, 1, 2, 1.0);
  addPotionFlask(0.02, 1.43, -0.26, 2, 0, 1.08);
  addPotionFlask(0.56, 1.43, -0.26, 0, 1, 1.02);

  addPotionFlask(0.18, 1.2, 0.34, 0, 0, 1.1);
  addPotionFlask(0.44, 1.2, 0.4, 1, 1, 0.96);
  addPotionFlask(0.68, 1.2, 0.3, 2, 2, 1.02);

  // Brass Mortar-and-Pestle on front-left counter (`x = -0.62, y = 1.20, z = +0.34`)
  placeTonePart(
    parts,
    buildRawTurnedLoft(
      [
        { y: 0, rx: 0.068 },
        { y: 0.028, rx: 0.056 },
        { y: 0.085, rx: 0.095 },
        { y: 0.145, rx: 0.112 },
        { y: 0.155, rx: 0.092 },
        { y: 0.075, rx: 0.068 },
      ],
      10,
      { capBottom: true, capTop: true },
    ),
    TONE.brass,
    -0.62,
    1.2,
    0.34,
  );
  placeTonePart(
    parts,
    buildRawTurnedLoft(
      [
        { y: 0, rx: 0.026 },
        { y: 0.12, rx: 0.017 },
        { y: 0.22, rx: 0.024 },
      ],
      8,
    ),
    TONE.brass,
    -0.6,
    1.27,
    0.34,
    0.22,
    0.4,
    -0.44,
  );

  // Hanging dried herb bundles shifted higher & outboard beside left/right posts so top-shelf flasks stay 100% unobstructed
  const herbSpecs: readonly { x: number; y: number; z: number; tone: MatTone; tiltZ: number; yaw: number }[] = [
    { x: -0.88, y: 2.16, z: 0.54, tone: TONE.herbSage, tiltZ: -0.05, yaw: 0.2 },
    { x: -0.94, y: 2.15, z: 0.26, tone: TONE.herbLavender, tiltZ: -0.04, yaw: 1.1 },
    { x: 0.86, y: 2.16, z: 0.52, tone: TONE.herbSage, tiltZ: 0.05, yaw: 2.0 },
    { x: 0.94, y: 2.15, z: 0.24, tone: TONE.herbLavender, tiltZ: 0.04, yaw: 2.9 },
  ];
  for (let i = 0; i < herbSpecs.length; i++) {
    const hs = herbSpecs[i];
    placeTonePart(
      parts,
      buildRawTurnedLoft(
        [
          { y: -0.21, rx: 0.064, fluteAmp: 0.18 },
          { y: -0.11, rx: 0.052, fluteAmp: 0.14 },
          { y: -0.03, rx: 0.02 },
          { y: 0.02, rx: 0.026 },
        ],
        8,
        { fluteLobes: 4 },
      ),
      hs.tone,
      hs.x,
      hs.y,
      hs.z,
      0,
      hs.yaw,
      hs.tiltZ,
    );
    placeTonePart(parts, buildRawFacetedRing(0.026, 0.008, 6, 8, 1.2), TONE.burgundy, hs.x, hs.y - 0.03, hs.z);
  }

  // Scrolled wrought-iron crane arm on front-right post (`x = +0.98, z = +0.58`)
  const cranePts: readonly [number, number, number][] = [
    [0.98, 2.08, 0.58],
    [1.08, 2.13, 0.65],
    [1.17, 2.1, 0.71],
    [1.2, 2.04, 0.73],
  ];
  placeTonePart(parts, buildRawCurvedTube(cranePts, [0.02, 0.018, 0.015, 0.013], 6), TONE.wroughtIron);

  const staticMesh = enforceTopCapLuminanceGuard(clampGeoMinY(mergeSculptedGeos(parts), 0));
  const rubyFlasks = mergeSculptedGeos(rubyParts);
  const emeraldFlasks = mergeSculptedGeos(emeraldParts);
  const sapphireFlasks = mergeSculptedGeos(sapphireParts);

  // Swinging ornate brass oil lantern (local origin at hook pivot)
  const lFrameParts: THREE.BufferGeometry[] = [];
  placeTonePart(lFrameParts, buildRawTurnedLoft([{ y: -0.07, rx: 0.011 }, { y: 0, rx: 0.013 }], 6), TONE.brass);
  placeTonePart(
    lFrameParts,
    buildRawTurnedLoft(
      [
        { y: -0.14, rx: 0.115 },
        { y: -0.09, rx: 0.06 },
        { y: -0.055, rx: 0.022 },
      ],
      8,
    ),
    TONE.brass,
  );
  placeTonePart(
    lFrameParts,
    buildRawTurnedLoft(
      [
        { y: -0.35, rx: 0.05 },
        { y: -0.32, rx: 0.095 },
        { y: -0.29, rx: 0.082 },
      ],
      8,
    ),
    TONE.brass,
  );
  for (let s = 0; s < 4; s++) {
    const a = (s / 4) * TAU;
    placeTonePart(
      lFrameParts,
      buildRawTurnedLoft([{ y: -0.3, rx: 0.009 }, { y: -0.13, rx: 0.009 }], 6),
      TONE.brass,
      Math.cos(a) * 0.08,
      0,
      Math.sin(a) * 0.08,
    );
  }
  const lanternFrame = enforceTopCapLuminanceGuard(mergeSculptedGeos(lFrameParts));
  const lanternCore = bakeLuminousGeo(
    buildRawTurnedLoft(
      [
        { y: -0.29, rx: 0.052 },
        { y: -0.22, rx: 0.068 },
        { y: -0.14, rx: 0.05 },
      ],
      8,
    ),
    [1.0, 0.9, 0.54],
    [0.95, 0.56, 0.18],
  );
  const lanternHalo = buildVerticalHaloDiskGeo(0.27, 18);
  transformGeo(lanternHalo, 0, -0.22, 0);

  return {
    staticMesh,
    rubyFlasks,
    emeraldFlasks,
    sapphireFlasks,
    lanternFrame,
    lanternCore,
    lanternHalo,
  };
}

// ============================================================================
// 8. Stall 2: Cartographer Pavilion Kiosk (`cartographer_kiosk`)
//    Width ~2.65m, Height ~3.08m, minY = 0.000, front +Z
// ============================================================================

interface CartographerGeos {
  staticMesh: THREE.BufferGeometry;
  armillaryOuter: THREE.BufferGeometry;
  armillaryInner: THREE.BufferGeometry;
  armillaryCore: THREE.BufferGeometry;
  deskLanternCore: THREE.BufferGeometry;
  deskLanternHalo: THREE.BufferGeometry;
}

function buildCartographerGeos(): CartographerGeos {
  const parts: THREE.BufferGeometry[] = [];

  // 1) Stepped chamfered stone-and-timber explorer's kiosk deck (minY = 0.000..0.18)
  placeTonePart(parts, buildRawChamferedBeam(2.48, 0.1, 1.9, 0.22), TONE.cobble, 0, 0, 0);
  placeTonePart(parts, buildRawChamferedBeam(2.28, 0.09, 1.72, 0.18), TONE.oak, 0, 0.09, 0);
  // Proud antique-brass deck edge trim strictly below oak deck top (y = 0.135..0.165 < 0.180)
  placeTonePart(parts, buildRawChamferedBeam(2.32, 0.03, 1.76, 0.18), TONE.brass, 0, 0.135, 0);

  // 2) Four turned oak pillars with proud antique-brass capitals & corner brackets
  const pillarCoords: readonly [number, number][] = [
    [-1.0, 0.7],
    [1.0, 0.7],
    [-1.0, -0.7],
    [1.0, -0.7],
  ];
  for (let i = 0; i < pillarCoords.length; i++) {
    const [px, pz] = pillarCoords[i];
    // Stone base plinth
    placeTonePart(parts, buildRawChamferedBeam(0.24, 0.12, 0.24, 0.035), TONE.darkStone, px, 0.17, pz);
    // Turned oak shaft (y = 0.28..2.22)
    placeTonePart(
      parts,
      buildRawTurnedLoft(
        [
          { y: 0, rx: 0.082 },
          { y: 0.14, rx: 0.068 },
          { y: 0.92, rx: 0.064 },
          { y: 1.78, rx: 0.06 },
          { y: 1.94, rx: 0.078 },
        ],
        10,
      ),
      TONE.oak,
      px,
      0.28,
      pz,
    );
    // Proud antique-brass base collar & ornate capital
    placeTonePart(parts, buildRawFacetedRing(0.084, 0.016, 6, 12, 1.3), TONE.brass, px, 0.34, pz);
    placeTonePart(parts, buildRawChamferedBeam(0.22, 0.11, 0.22, 0.035, { topTaperX: 1.15, topTaperZ: 1.15 }), TONE.brass, px, 2.2, pz);
    // Scrolled brass corner brackets
    const xDir = px < 0 ? 1 : -1;
    const zDir = pz < 0 ? 1 : -1;
    const brX: readonly [number, number, number][] = [
      [px + xDir * 0.06, 1.96, pz],
      [px + xDir * 0.18, 2.1, pz],
      [px + xDir * 0.32, 2.26, pz],
    ];
    placeTonePart(parts, buildRawCurvedTube(brX, [0.016, 0.018, 0.016], 6), TONE.brass);
    const brZ: readonly [number, number, number][] = [
      [px, 1.98, pz + zDir * 0.06],
      [px, 2.12, pz + zDir * 0.16],
      [px, 2.26, pz + zDir * 0.28],
    ];
    placeTonePart(parts, buildRawCurvedTube(brZ, [0.016, 0.018, 0.016], 6), TONE.brass);
  }

  // Carved waist-high wainscot counter railing along back & sides
  placeTonePart(parts, buildRawChamferedBeam(1.88, 0.78, 0.12, 0.02), TONE.walnut, 0, 0.18, -0.7);
  placeTonePart(parts, buildRawChamferedBeam(1.94, 0.07, 0.18, 0.02), TONE.honeyOak, 0, 0.94, -0.7);
  placeTonePart(parts, buildRawChamferedBeam(0.12, 0.76, 1.24, 0.02), TONE.walnut, -1.0, 0.18, 0);
  placeTonePart(parts, buildRawChamferedBeam(0.18, 0.07, 1.3, 0.02), TONE.honeyOak, -1.0, 0.94, 0);
  placeTonePart(parts, buildRawChamferedBeam(0.12, 0.76, 1.24, 0.02), TONE.walnut, 1.0, 0.18, 0);
  placeTonePart(parts, buildRawChamferedBeam(0.18, 0.07, 1.3, 0.02), TONE.honeyOak, 1.0, 0.94, 0);

  // Upper eave fascia frame beams
  placeTonePart(parts, buildRawChamferedBeam(2.26, 0.12, 1.66, 0.04), TONE.oak, 0, 2.26, 0);
  placeTonePart(parts, buildRawChamferedBeam(2.32, 0.045, 1.72, 0.03), TONE.brass, 0, 2.31, 0);

  // 3) Hipped Slate-and-Brass Explorer's Pavilion Roof (width ~2.65m, y = 2.30..2.86m)
  const hipRoof = buildRawTurnedLoft(
    [
      { y: 0, rx: 1.86, rz: 1.46 },
      { y: 0.14, rx: 1.42, rz: 1.12 },
      { y: 0.34, rx: 0.86, rz: 0.68 },
      { y: 0.54, rx: 0.24, rz: 0.2 },
    ],
    4,
    { angleOffset: Math.PI * 0.25 },
  );
  placeTonePart(parts, hipRoof, TONE.slateRoof, 0, 2.31, 0);
  // Proud tiered horizontal slate shingle belt ledges along hip roof
  placeTonePart(parts, buildRawChamferedBeam(2.65, 0.055, 2.06, 0.04), TONE.slateRoof, 0, 2.3, 0);
  placeTonePart(parts, buildRawChamferedBeam(2.04, 0.045, 1.58, 0.03), TONE.slateRoof, 0, 2.48, 0);
  placeTonePart(parts, buildRawChamferedBeam(1.36, 0.042, 1.06, 0.025), TONE.slateRoof, 0, 2.66, 0);

  // 4 gleaming antique-brass hip ribs ascending from eaves to cupola
  const hipCorners: readonly [number, number][] = [
    [-1.3, 1.0],
    [1.3, 1.0],
    [-1.3, -1.0],
    [1.3, -1.0],
  ];
  for (let i = 0; i < hipCorners.length; i++) {
    const [cx, cz] = hipCorners[i];
    const ribPts: readonly [number, number, number][] = [
      [cx, 2.34, cz],
      [cx * 0.6, 2.58, cz * 0.6],
      [cx * 0.16, 2.84, cz * 0.16],
    ];
    placeTonePart(parts, buildRawCurvedTube(ribPts, [0.028, 0.024, 0.02], 6), TONE.brass);
  }

  // Sculpted Brass Compass-Rose Roof Finial (y = 2.83..3.08m)
  placeTonePart(
    parts,
    buildRawTurnedLoft(
      [
        { y: 0, rx: 0.22 },
        { y: 0.05, rx: 0.14 },
        { y: 0.11, rx: 0.055 },
        { y: 0.18, rx: 0.032 },
        { y: 0.25, rx: 0.008 },
      ],
      8,
    ),
    TONE.giltGold,
    0,
    2.83,
    0,
  );
  // 4 cardinal compass-rose brass pointers around finial spire
  for (let c = 0; c < 4; c++) {
    const a = (c / 4) * TAU;
    placeTonePart(
      parts,
      buildRawTurnedLoft(
        [
          { y: 0, rx: 0.028, rz: 0.014 },
          { y: 0.22, rx: 0.005, rz: 0.005 },
        ],
        4,
        { angleOffset: Math.PI * 0.25 },
      ),
      TONE.giltGold,
      0,
      2.96,
      0,
      Math.PI * 0.5,
      a,
      0,
    );
  }

  // 4) Angled Unfurled Parchment Star-Chart Map Table (`x = -0.12, z = +0.28`, x in [-0.65, +0.41])
  const tx = -0.12;
  const tz = 0.28;
  const tilt = 0.22; // tilted ~12.6 deg toward viewer (+Z)
  // 4 turned oak table legs + cross-stretcher
  for (let lx = -1; lx <= 1; lx += 2) {
    for (let lz = -1; lz <= 1; lz += 2) {
      const legH = lz < 0 ? 0.96 : 0.78;
      placeTonePart(
        parts,
        buildRawTurnedLoft([{ y: 0, rx: 0.044 }, { y: legH * 0.5, rx: 0.038 }, { y: legH, rx: 0.048 }], 8),
        TONE.oak,
        tx + lx * 0.44,
        0.17,
        tz + lz * 0.32,
      );
    }
  }
  placeTonePart(parts, buildRawChamferedBeam(0.92, 0.06, 0.08, 0.015), TONE.walnut, tx, 0.42, tz);
  // Slanted oak drafting tabletop (centered at y = 1.02, cleanly clear of left lantern shelf and right armillary stand)
  placeTonePart(parts, buildRawChamferedBeam(1.06, 0.075, 0.88, 0.02), TONE.honeyOak, tx, 1.02, tz, tilt, 0, 0);

  // Proud unfurled antique-parchment star-chart sheet (+0.028m along tabletop normal -> ZERO z-clipping!)
  const cosT = Math.cos(tilt);
  const sinT = Math.sin(tilt);
  const sheetOffY = 0.095; // clearly proud above tabletop upper surface
  const sx = tx;
  const sy = 1.02 + sheetOffY * cosT;
  const sz = tz + sheetOffY * sinT;
  placeTonePart(parts, buildRawChamferedBeam(0.9, 0.018, 0.66, 0.008), TONE.parchment, sx, sy, sz, tilt, 0, 0);

  // Curled rolled parchment scroll edges at top (-Z) and bottom (+Z) of the star-chart
  for (let edge = -1; edge <= 1; edge += 2) {
    const ey = sy - edge * 0.33 * sinT + 0.016 * cosT;
    const ez = sz + edge * 0.33 * cosT + 0.016 * sinT;
    placeTonePart(
      parts,
      buildRawTurnedLoft([{ y: -0.46, rx: 0.025 }, { y: 0.46, rx: 0.025 }], 10),
      TONE.parchment,
      sx,
      ey,
      ez,
      0,
      0,
      Math.PI * 0.5,
    );
  }
  // Proud golden astrolabe/compass-rose ring, meridian ink lines, 4 diagonal ticks & celestial star-nodes
  const inlayLift = 0.022;
  const ix = sx + 0.01;
  const iy = sy + inlayLift * cosT;
  const iz = sz + inlayLift * sinT;
  placeTonePart(parts, buildRawFacetedRing(0.2, 0.01, 6, 20, 0.7), TONE.giltGold, ix, iy, iz, tilt, 0, 0);
  placeTonePart(parts, buildRawFacetedRing(0.1, 0.008, 6, 16, 0.7), TONE.chartInk, ix, iy, iz, tilt, 0, 0);
  placeTonePart(parts, buildRawChamferedBeam(0.62, 0.009, 0.016, 0.003), TONE.chartInk, ix, iy, iz, tilt, 0, 0);
  placeTonePart(parts, buildRawChamferedBeam(0.016, 0.009, 0.46, 0.003), TONE.chartInk, ix, iy, iz, tilt, 0, 0);
  // 2 coplanar diagonal compass-rose bars (+45 / -45 deg in local parchment plane before tilting)
  for (let diagSign = -1; diagSign <= 1; diagSign += 2) {
    const diagTick = buildRawChamferedBeam(0.38, 0.008, 0.012, 0.0025);
    transformGeo(diagTick, 0, 0, 0, 0, diagSign * Math.PI * 0.25, 0);
    placeTonePart(parts, diagTick, TONE.giltGold, ix, iy + 0.002 * cosT, iz + 0.002 * sinT, tilt, 0, 0);
  }
  // 4 diagonal compass-rose ticks / star-nodes on the astrolabe ring + 4 outer constellation star-nodes
  const chartStarNodes: readonly [number, number, number][] = [
    [-0.141, -0.141, 0.021],
    [0.141, -0.141, 0.021],
    [-0.141, 0.141, 0.021],
    [0.141, 0.141, 0.021],
    [-0.27, -0.14, 0.016],
    [0.26, -0.13, 0.016],
    [-0.25, 0.15, 0.016],
    [0.27, 0.14, 0.016],
  ];
  for (let i = 0; i < chartStarNodes.length; i++) {
    const [ndx, ndz, nr] = chartStarNodes[i];
    const nyPos = iy - ndz * sinT + 0.002 * cosT;
    const nzPos = iz + ndz * cosT + 0.002 * sinT;
    placeTonePart(
      parts,
      buildRawTurnedLoft([{ y: 0, rx: nr }, { y: 0.01, rx: nr * 0.35 }], 6),
      i < 4 ? TONE.giltGold : TONE.chartInk,
      ix + ndx,
      nyPos,
      nzPos,
      tilt,
      0,
      0,
    );
  }
  // 4 faceted antique-brass corner paperweights holding the star-chart flat
  for (let wx = -1; wx <= 1; wx += 2) {
    for (let wz = -1; wz <= 1; wz += 2) {
      const px = sx + wx * 0.38;
      const py = sy - wz * 0.23 * sinT + 0.024 * cosT;
      const pz = sz + wz * 0.23 * cosT + 0.024 * sinT;
      placeTonePart(
        parts,
        buildRawTurnedLoft([{ y: 0, rx: 0.034 }, { y: 0.026, rx: 0.02 }], 6),
        TONE.brass,
        px,
        py,
        pz,
        tilt,
        0,
        0,
      );
    }
  }

  // 5) Side Scroll-Cubby (`x = -0.84, z = -0.26`) stacked with 5 tied parchment scrolls + brass spyglass
  const cx = -0.84;
  const cz = -0.26;
  placeTonePart(parts, buildRawChamferedBeam(0.34, 0.88, 0.5, 0.02), TONE.walnut, cx, 0.18, cz);
  placeTonePart(parts, buildRawChamferedBeam(0.36, 0.045, 0.54, 0.014), TONE.honeyOak, cx, 1.05, cz);
  // 5 tied rolled parchment chart scrolls neatly seated on the rear scroll-cubby shelf
  const scrollCoords: readonly [number, number, number][] = [
    [-0.12, 1.13, -0.02],
    [-0.03, 1.13, -0.02],
    [0.06, 1.13, -0.02],
    [-0.08, 1.2, -0.02],
    [0.02, 1.2, -0.02],
  ];
  for (let i = 0; i < scrollCoords.length; i++) {
    const [ox, oy, oz] = scrollCoords[i];
    placeTonePart(
      parts,
      buildRawTurnedLoft([{ y: -0.21, rx: 0.034 }, { y: 0.21, rx: 0.034 }], 10),
      TONE.parchment,
      cx + ox,
      oy,
      cz + oz,
      Math.PI * 0.5,
      0.14,
      0,
    );
    placeTonePart(
      parts,
      buildRawFacetedRing(0.037, 0.008, 6, 10, 1.4),
      TONE.burgundy,
      cx + ox,
      oy,
      cz + oz,
      Math.PI * 0.5,
      0.14,
      0,
    );
  }
  // Sculpted Brass Spyglass resting neatly on the right side of the scroll-cubby ledge behind the lantern shelf
  placeTonePart(
    parts,
    buildRawTurnedLoft(
      [
        { y: 0, rx: 0.032 },
        { y: 0.17, rx: 0.03 },
        { y: 0.18, rx: 0.024 },
        { y: 0.32, rx: 0.022 },
        { y: 0.33, rx: 0.017 },
        { y: 0.41, rx: 0.017 },
      ],
      10,
    ),
    TONE.brass,
    cx + 0.13,
    1.125,
    cz - 0.18,
    Math.PI * 0.5,
    0.08,
    0,
  );

  // 6) Dedicated Level Walnut & Oak Corner Plinth Stand beneath Armillary Globe (`x = +0.62, y = 0.18..1.005, z = +0.18`)
  // Spans x in [0.43, 0.81], z in [-0.01, 0.37] so 100% of the r=0.14 brass pedestal base sits solidly on level wood!
  placeTonePart(parts, buildRawChamferedBeam(0.38, 0.08, 0.38, 0.022), TONE.walnut, 0.62, 0.18, 0.18);
  placeTonePart(parts, buildRawChamferedBeam(0.34, 0.72, 0.34, 0.02), TONE.walnut, 0.62, 0.24, 0.18);
  placeTonePart(parts, buildRawChamferedBeam(0.36, 0.035, 0.36, 0.012), TONE.brass, 0.62, 0.9, 0.18);
  placeTonePart(parts, buildRawChamferedBeam(0.38, 0.05, 0.38, 0.015), TONE.honeyOak, 0.62, 0.955, 0.18);

  // Turned Antique-Brass Pedestal for Armillary Globe (`x = +0.62, y = 1.00..1.31, z = +0.18`)
  placeTonePart(
    parts,
    buildRawTurnedLoft(
      [
        { y: 0, rx: 0.14 },
        { y: 0.05, rx: 0.11 },
        { y: 0.12, rx: 0.048 },
        { y: 0.24, rx: 0.038 },
        { y: 0.31, rx: 0.088 },
      ],
      12,
    ),
    TONE.brass,
    0.62,
    1.0,
    0.18,
  );
  // Half-cradle brass meridian stand supporting armillary sphere
  placeTonePart(
    parts,
    buildRawCrescentArc(0.29, 0.018, 0.014, -Math.PI * 0.85, -Math.PI * 0.15, 12),
    TONE.brass,
    0.62,
    1.56,
    0.18,
  );

  // 7) Level Corner Lantern Shelf Ledge + Sculpted Corbel Bracket (`x = -0.84, y = 1.05..1.095, z = 0.00..+0.32`)
  // Seats the brass desk lantern 100% level beside the slanted star-chart with zero diagonal table clipping!
  placeTonePart(parts, buildRawChamferedBeam(0.34, 0.045, 0.32, 0.012), TONE.honeyOak, -0.84, 1.05, 0.16);
  placeTonePart(parts, buildRawChamferedBeam(0.32, 0.025, 0.3, 0.008), TONE.brass, -0.84, 1.025, 0.16);
  placeTonePart(parts, buildRawChamferedBeam(0.28, 0.1, 0.26, 0.016), TONE.walnut, -0.84, 0.93, 0.14);
  const corbelPts: readonly [number, number, number][] = [
    [-0.84, 0.64, -0.02],
    [-0.84, 0.84, 0.11],
    [-0.84, 1.02, 0.26],
  ];
  placeTonePart(parts, buildRawCurvedTube(corbelPts, [0.028, 0.032, 0.026], 6), TONE.walnut);

  // Brass Desk Lantern housing seated 100% level on the corner shelf ledge (`x = -0.82, y = 1.095, z = +0.14`)
  const lx = -0.82;
  const ly = 1.095;
  const lz = 0.14;
  placeTonePart(
    parts,
    buildRawTurnedLoft([{ y: 0, rx: 0.095 }, { y: 0.04, rx: 0.078 }], 8),
    TONE.brass,
    lx,
    ly,
    lz,
  );
  placeTonePart(
    parts,
    buildRawTurnedLoft(
      [
        { y: 0.2, rx: 0.092 },
        { y: 0.26, rx: 0.042 },
        { y: 0.31, rx: 0.014 },
      ],
      8,
    ),
    TONE.brass,
    lx,
    ly,
    lz,
  );
  for (let s = 0; s < 4; s++) {
    const a = (s / 4) * TAU + Math.PI * 0.25;
    placeTonePart(
      parts,
      buildRawTurnedLoft([{ y: 0.03, rx: 0.008 }, { y: 0.21, rx: 0.008 }], 6),
      TONE.brass,
      lx + Math.cos(a) * 0.068,
      ly,
      lz + Math.sin(a) * 0.068,
    );
  }

  const staticMesh = enforceTopCapLuminanceGuard(clampGeoMinY(mergeSculptedGeos(parts), 0));

  // Animated Armillary Outer Rings (local origin at sphere center `(0.62, 1.56, 0.18)`)
  const outerParts: THREE.BufferGeometry[] = [];
  placeTonePart(outerParts, buildRawFacetedRing(0.255, 0.016, 6, 24, 1.25), TONE.giltGold, 0, 0, 0, Math.PI * 0.5, 0, 0);
  placeTonePart(outerParts, buildRawFacetedRing(0.245, 0.013, 6, 24, 1.15), TONE.brass, 0, 0, 0, 0.32, 0, 0.14);
  for (let c = 0; c < 4; c++) {
    const a = (c / 4) * TAU;
    placeTonePart(
      outerParts,
      buildRawTurnedLoft([{ y: 0, rx: 0.018 }, { y: 0.04, rx: 0.006 }], 6),
      TONE.giltGold,
      Math.cos(a) * 0.255,
      0,
      Math.sin(a) * 0.255,
      0,
      -a,
      -Math.PI * 0.5,
    );
  }
  const armillaryOuter = enforceTopCapLuminanceGuard(mergeSculptedGeos(outerParts));

  // Animated Armillary Inner Rings (nested inside outer pivot, rotates on tilted Z)
  const innerParts: THREE.BufferGeometry[] = [];
  placeTonePart(innerParts, buildRawFacetedRing(0.195, 0.014, 6, 22, 1.15), TONE.giltGold, 0, 0, 0, Math.PI * 0.5, 0.72, 0);
  placeTonePart(innerParts, buildRawFacetedRing(0.185, 0.011, 6, 20, 1.1), TONE.brass, 0, 0, 0, 0.55, 0, 0.4);
  placeTonePart(innerParts, buildRawTurnedLoft([{ y: -0.22, rx: 0.008 }, { y: 0.22, rx: 0.008 }], 6), TONE.brass);
  const armillaryInner = enforceTopCapLuminanceGuard(mergeSculptedGeos(innerParts));

  // Glowing celestial azure-gold globe core inside armillary rings (<= 1.75 HDR)
  const armillaryCore = bakeLuminousGeo(
    buildRawTurnedLoft(
      [
        { y: -0.105, rx: 0.015 },
        { y: -0.075, rx: 0.075 },
        { y: 0, rx: 0.105 },
        { y: 0.075, rx: 0.075 },
        { y: 0.105, rx: 0.015 },
      ],
      12,
    ),
    [0.54, 0.94, 1.0],
    [0.32, 0.64, 0.95],
  );

  // Warm brass desk lantern glowing core & soft golden halo
  const deskLanternCore = bakeLuminousGeo(
    buildRawTurnedLoft(
      [
        { y: 0.04, rx: 0.046 },
        { y: 0.12, rx: 0.056 },
        { y: 0.2, rx: 0.045 },
      ],
      8,
    ),
    [1.0, 0.9, 0.54],
    [0.95, 0.58, 0.2],
  );
  transformGeo(deskLanternCore, lx, ly, lz);

  const deskLanternHalo = buildVerticalHaloDiskGeo(0.24, 18);
  transformGeo(deskLanternHalo, lx, ly + 0.12, lz);

  return {
    staticMesh,
    armillaryOuter,
    armillaryInner,
    armillaryCore,
    deskLanternCore,
    deskLanternHalo,
  };
}

// ============================================================================
// 9. Stall 3: Relic Curio Stand (`relic_curio_stand`)
//    Width ~2.60m, Height ~2.95m, minY = 0.000, front +Z
// ============================================================================

interface RelicCurioGeos {
  staticMesh: THREE.BufferGeometry;
  bellJars: THREE.BufferGeometry;
  amethystGeode: THREE.BufferGeometry;
  aquamarineGeode: THREE.BufferGeometry;
  sunRelicBody: THREE.BufferGeometry;
  sunRelicCore: THREE.BufferGeometry;
  crescentFrame: THREE.BufferGeometry;
  crescentCore: THREE.BufferGeometry;
  crescentHalo: THREE.BufferGeometry;
}

function buildRelicCurioGeos(): RelicCurioGeos {
  const parts: THREE.BufferGeometry[] = [];

  // 1) Stepped dark-ebony & gilded-wood plinth (minY = 0.000..0.16)
  placeTonePart(parts, buildRawChamferedBeam(2.5, 0.09, 1.72, 0.08), TONE.ebony, 0, 0, 0);
  placeTonePart(parts, buildRawChamferedBeam(2.34, 0.08, 1.56, 0.07), TONE.ebony, 0, 0.08, 0);
  // Proud burnished-gold plinth edge moldings strictly below ebony deck tops (0.078 < 0.090 and 0.148 < 0.160)
  placeTonePart(parts, buildRawChamferedBeam(2.53, 0.024, 1.75, 0.08), TONE.giltGold, 0, 0.054, 0);
  placeTonePart(parts, buildRawChamferedBeam(2.37, 0.024, 1.59, 0.07), TONE.giltGold, 0, 0.124, 0);

  // 2) Four ornate fluted gilt-wood corner columns (y = 0.16..2.26)
  const colCoords: readonly [number, number][] = [
    [-1.02, 0.62],
    [1.02, 0.62],
    [-1.02, -0.62],
    [1.02, -0.62],
  ];
  for (let i = 0; i < colCoords.length; i++) {
    const [cx, cz] = colCoords[i];
    // Ebony molded base + gilded torus collar
    placeTonePart(parts, buildRawChamferedBeam(0.22, 0.12, 0.22, 0.03), TONE.ebony, cx, 0.15, cz);
    placeTonePart(parts, buildRawFacetedRing(0.086, 0.018, 6, 12, 1.25), TONE.giltGold, cx, 0.28, cz);
    // 10-fluted gilt-wood column shaft
    placeTonePart(
      parts,
      buildRawTurnedLoft(
        [
          { y: 0, rx: 0.078, fluteAmp: 0.08 },
          { y: 0.9, rx: 0.07, fluteAmp: 0.09 },
          { y: 1.84, rx: 0.064, fluteAmp: 0.08 },
          { y: 1.94, rx: 0.084 },
        ],
        20,
        { fluteLobes: 10 },
      ),
      TONE.giltGold,
      cx,
      0.29,
      cz,
    );
    // Sculpted gilded capital
    placeTonePart(parts, buildRawChamferedBeam(0.24, 0.11, 0.24, 0.04, { topTaperX: 1.18, topTaperZ: 1.18 }), TONE.giltGold, cx, 2.2, cz);
  }

  // 3) Scalloped Arched Persian/Bazaar Filigree Canopy (width ~2.60m, y = 2.25..2.95m)
  // Upper gilded cornice frame (gilt lip strictly below ebony cornice top: 2.348 < 2.370)
  placeTonePart(parts, buildRawChamferedBeam(2.54, 0.09, 1.72, 0.05), TONE.ebony, 0, 2.28, 0);
  placeTonePart(parts, buildRawChamferedBeam(2.59, 0.036, 1.77, 0.05), TONE.giltGold, 0, 2.312, 0);

  // Scalloped ogee/pointed-arch filigree fascia valance around front, back, and sides
  for (let fb = -1; fb <= 1; fb += 2) {
    const fascia = buildRawThickSurface(18, 4, 0.032, (u, v) => {
      const fx = (u - 0.5) * 2.32;
      // 3 ornate bazaar arches across width
      const archWave = Math.abs(Math.sin(u * Math.PI * 3));
      const drop = 0.06 + (1.0 - Math.pow(archWave, 0.65)) * 0.22;
      const fy = 2.31 - v * drop;
      const fz = fb * (0.76 + Math.sin(v * Math.PI) * 0.015);
      return [fx, fy, fz];
    });
    placeTonePart(parts, fascia, TONE.giltGold);
  }
  for (let side = -1; side <= 1; side += 2) {
    const sideFascia = buildRawThickSurface(12, 4, 0.03, (u, v) => {
      const fz = (u - 0.5) * 1.48;
      const archWave = Math.abs(Math.sin(u * Math.PI * 2));
      const drop = 0.06 + (1.0 - Math.pow(archWave, 0.65)) * 0.2;
      const fy = 2.31 - v * drop;
      const fx = side * (1.18 + Math.sin(v * Math.PI) * 0.015);
      return [fx, fy, fz];
    });
    placeTonePart(parts, sideFascia, TONE.giltGold);
  }

  // Hanging gilded corner & arch tassels
  const tasselPts: readonly [number, number][] = [
    [-1.16, 0.76],
    [-0.38, 0.76],
    [0.38, 0.76],
    [1.16, 0.76],
    [-1.16, -0.76],
    [1.16, -0.76],
  ];
  for (let i = 0; i < tasselPts.length; i++) {
    const [tx, tz] = tasselPts[i];
    placeTonePart(
      parts,
      buildRawTurnedLoft(
        [
          { y: -0.14, rx: 0.036 },
          { y: -0.05, rx: 0.022 },
          { y: 0, rx: 0.03 },
          { y: 0.04, rx: 0.012 },
        ],
        8,
      ),
      TONE.giltGold,
      tx,
      2.06,
      tz,
    );
  }

  // Curved dome-vaulted bazaar canopy roof (y = 2.36..2.80m) ribbed with gilded arches
  const canopyDome = buildRawTurnedLoft(
    [
      { y: 0, rx: 1.56, rz: 1.12, fluteAmp: 0.05 },
      { y: 0.14, rx: 1.32, rz: 0.94, fluteAmp: 0.05 },
      { y: 0.3, rx: 0.86, rz: 0.62, fluteAmp: 0.04 },
      { y: 0.44, rx: 0.24, rz: 0.2 },
    ],
    16,
    { fluteLobes: 8 },
  );
  placeTonePart(parts, canopyDome, TONE.deepCanopy, 0, 2.36, 0);
  // 8 proud gilded gold dome ribs converging to top spire finial (maxY = 2.95m)
  for (let r = 0; r < 8; r++) {
    const a = (r / 8) * TAU;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const ribPts: readonly [number, number, number][] = [
      [ca * 1.48, 2.37, sa * 1.06],
      [ca * 1.16, 2.54, sa * 0.84],
      [ca * 0.68, 2.71, sa * 0.5],
      [ca * 0.16, 2.81, sa * 0.13],
    ];
    placeTonePart(parts, buildRawCurvedTube(ribPts, [0.022, 0.02, 0.018, 0.015], 6), TONE.giltGold);
  }
  // Ornate gilded dome spire finial reaching y = 2.95m
  placeTonePart(
    parts,
    buildRawTurnedLoft(
      [
        { y: 0, rx: 0.18 },
        { y: 0.05, rx: 0.09 },
        { y: 0.1, rx: 0.055 },
        { y: 0.16, rx: 0.008 },
      ],
      8,
    ),
    TONE.giltGold,
    0,
    2.79,
    0,
  );

  // 4) Ebony Curio Display Table + Draped Royal-Crimson/Plum Velvet Counter Cloth
  placeTonePart(parts, buildRawChamferedBeam(1.88, 0.88, 0.86, 0.03), TONE.ebony, 0, 0.16, 0.08);
  // Sculpted pleated royal-crimson velvet top cover & cascading front/side cloth drape (proud +0.025m!)
  placeTonePart(parts, buildRawChamferedBeam(1.94, 0.04, 0.92, 0.018), TONE.plumVelvet, 0, 1.03, 0.08);
  // Cascading pleated front velvet drape (y = 0.38..1.05, meeting side drapes cleanly at x = ±0.985, z = +0.565)
  const frontDrape = buildRawThickSurface(18, 8, 0.032, (u, v) => {
    const dx = (u - 0.5) * 1.98;
    const dy = lerp(1.05, 0.38, v);
    const cornerFade = Math.sin(u * Math.PI);
    const pleat = Math.sin(u * Math.PI * 9) * (0.012 + 0.024 * v) * cornerFade;
    const swash = Math.sin(u * Math.PI * 3) * 0.012 * v * cornerFade;
    const dz = 0.565 + pleat + swash;
    return [dx, dy, dz];
  });
  placeTonePart(parts, frontDrape, TONE.plumVelvet);

  // Cascading pleated side drapes (left & right, exact same drop height y = 0.38 and corner z = +0.565)
  for (let side = -1; side <= 1; side += 2) {
    const sideDrape = buildRawThickSurface(10, 7, 0.03, (u, v) => {
      const dz = lerp(-0.37, 0.565, u);
      const dy = lerp(1.05, 0.38, v);
      const cornerFade = Math.sin(u * Math.PI);
      const pleat = Math.sin(u * Math.PI * 5) * (0.01 + 0.022 * v) * cornerFade;
      const dx = side * (0.985 + pleat);
      return [dx, dy, dz];
    });
    placeTonePart(parts, sideDrape, TONE.plumVelvet);
  }
  // Proud gilded-gold embroidered fringe hem mitered cleanly at identical height (y = 0.36..0.408) around front & sides
  placeTonePart(parts, buildRawChamferedBeam(2.06, 0.048, 0.055, 0.012), TONE.giltGold, 0, 0.36, 0.575);
  placeTonePart(parts, buildRawChamferedBeam(0.055, 0.048, 0.995, 0.012), TONE.giltGold, -1.0, 0.36, 0.105);
  placeTonePart(parts, buildRawChamferedBeam(0.055, 0.048, 0.995, 0.012), TONE.giltGold, 1.0, 0.36, 0.105);
  // Twin gilded velvet-cloth corner tassels finishing the front mitered fringe corners cleanly
  for (let side = -1; side <= 1; side += 2) {
    placeTonePart(
      parts,
      buildRawTurnedLoft(
        [
          { y: -0.085, rx: 0.026 },
          { y: -0.03, rx: 0.016 },
          { y: 0.01, rx: 0.022 },
        ],
        8,
      ),
      TONE.giltGold,
      side * 1.0,
      0.36,
      0.575,
    );
  }

  // 5) Three Turned Antique-Brass Pedestals + Bell-Jar Crown Knobs (x = -0.60, 0.00, +0.60)
  const jarSpecs: readonly { x: number; baseR: number; glassR: number; cylH: number; domeH: number }[] = [
    { x: -0.6, baseR: 0.18, glassR: 0.155, cylH: 0.28, domeH: 0.16 },
    { x: 0.0, baseR: 0.22, glassR: 0.19, cylH: 0.36, domeH: 0.2 },
    { x: 0.6, baseR: 0.18, glassR: 0.155, cylH: 0.28, domeH: 0.16 },
  ];
  const bellJarParts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < jarSpecs.length; i++) {
    const js = jarSpecs[i];
    // Turned brass pedestal ring (y = 1.065..1.14)
    placeTonePart(
      parts,
      buildRawTurnedLoft(
        [
          { y: 0, rx: js.baseR * 1.08 },
          { y: 0.032, rx: js.baseR * 0.94 },
          { y: 0.072, rx: js.baseR },
          { y: 0.082, rx: js.glassR * 0.96 },
        ],
        14,
      ),
      TONE.brass,
      js.x,
      1.065,
      0.08,
    );
    // Tiny turned brass crown knob atop each bell jar
    const topY = 1.14 + js.cylH + js.domeH;
    placeTonePart(
      parts,
      buildRawTurnedLoft(
        [
          { y: 0, rx: 0.022 },
          { y: 0.03, rx: 0.032 },
          { y: 0.06, rx: 0.008 },
        ],
        8,
      ),
      TONE.giltGold,
      js.x,
      topY - 0.008,
      0.08,
    );
    // Translucent faceted crystal bell-jar dome geometry (merged into dedicated shader mesh)
    const dome = buildBellJarGlassGeo(js.glassR, js.cylH, js.domeH, 14, 5);
    transformGeo(dome, js.x, 1.14, 0.08);
    bellJarParts.push(dome);
  }

  // Dark basalt rock beds inside left & right jars for crystal geodes
  placeTonePart(
    parts,
    buildRawTurnedLoft([{ y: 0, rx: 0.11 }, { y: 0.045, rx: 0.095 }, { y: 0.075, rx: 0.055 }], 7),
    TONE.darkStone,
    -0.6,
    1.14,
    0.08,
  );
  placeTonePart(
    parts,
    buildRawTurnedLoft([{ y: 0, rx: 0.11 }, { y: 0.045, rx: 0.095 }, { y: 0.075, rx: 0.055 }], 7),
    TONE.darkStone,
    0.6,
    1.14,
    0.08,
  );

  // Small gilded ceiling mount boss for hanging crescent lantern
  placeTonePart(
    parts,
    buildRawTurnedLoft([{ y: 0, rx: 0.042 }, { y: 0.05, rx: 0.058 }], 8),
    TONE.giltGold,
    0,
    2.24,
    0.44,
  );

  const staticMesh = enforceTopCapLuminanceGuard(clampGeoMinY(mergeSculptedGeos(parts), 0));
  const bellJars = mergeSculptedGeos(bellJarParts);

  // 6) Interior Relics:
  // Left Jar: Luminous Amethyst Crystal Geode Cluster (`x = -0.60, y = 1.18, z = 0.08`)
  const ameParts: THREE.BufferGeometry[] = [];
  const ameShards: readonly [number, number, number, number, number, number, number][] = [
    [0.0, 0.0, 0.0, 0.036, 0.17, 0.065, 0.06],
    [-0.048, 0.0, 0.025, 0.028, 0.13, 0.052, 0.32],
    [0.046, 0.0, -0.02, 0.03, 0.145, 0.055, -0.28],
    [0.015, 0.0, 0.046, 0.024, 0.11, 0.045, -0.18],
    [-0.032, 0.0, -0.04, 0.026, 0.12, 0.048, 0.24],
  ];
  for (let i = 0; i < ameShards.length; i++) {
    const [ox, oy, oz, r, h, th, tiltZ] = ameShards[i];
    const shard = buildRawCrystalPrism(r, h, th, 6);
    transformGeo(shard, -0.6 + ox, 1.18 + oy, 0.08 + oz, tiltZ * 0.55, i * 1.1, tiltZ);
    ameParts.push(bakeLuminousGeo(shard, [0.92, 0.62, 1.0], [0.56, 0.2, 0.88]));
  }
  const amethystGeode = mergeSculptedGeos(ameParts);

  // Right Jar: Glowing Aquamarine Arcane Prism Geode (`x = +0.60, y = 1.18, z = 0.08`)
  const aquaParts: THREE.BufferGeometry[] = [];
  const aquaShards: readonly [number, number, number, number, number, number, number][] = [
    [0.0, 0.0, 0.0, 0.035, 0.18, 0.07, -0.05],
    [0.048, 0.0, 0.022, 0.027, 0.135, 0.055, -0.34],
    [-0.044, 0.0, -0.022, 0.029, 0.145, 0.056, 0.28],
    [-0.018, 0.0, 0.045, 0.024, 0.115, 0.048, 0.18],
    [0.03, 0.0, -0.04, 0.025, 0.125, 0.048, -0.22],
  ];
  for (let i = 0; i < aquaShards.length; i++) {
    const [ox, oy, oz, r, h, th, tiltZ] = aquaShards[i];
    const shard = buildRawCrystalPrism(r, h, th, 6);
    transformGeo(shard, 0.6 + ox, 1.18 + oy, 0.08 + oz, -tiltZ * 0.5, i * 1.25, tiltZ);
    aquaParts.push(bakeLuminousGeo(shard, [0.52, 0.98, 1.0], [0.14, 0.68, 0.84]));
  }
  const aquamarineGeode = mergeSculptedGeos(aquaParts);

  // Center Jar: Levitating Gilded Sun-Relic / Astrolabe Chalice (local origin at pivot `(0, 1.40, 0.08)`)
  const relicParts: THREE.BufferGeometry[] = [];
  // Chalice goblet stem & cup
  placeTonePart(
    relicParts,
    buildRawTurnedLoft(
      [
        { y: -0.14, rx: 0.068 },
        { y: -0.11, rx: 0.026 },
        { y: -0.03, rx: 0.022 },
        { y: 0.04, rx: 0.072 },
        { y: 0.1, rx: 0.086 },
      ],
      10,
    ),
    TONE.giltGold,
  );
  // Surrounding tilted gilded sun-astrolabe ring + 8 solar rays
  placeTonePart(relicParts, buildRawFacetedRing(0.118, 0.011, 6, 18, 1.1), TONE.giltGold, 0, 0.04, 0, Math.PI * 0.5, 0, 0);
  for (let r = 0; r < 8; r++) {
    const a = (r / 8) * TAU;
    placeTonePart(
      relicParts,
      buildRawTurnedLoft([{ y: 0, rx: 0.014, rz: 0.008 }, { y: 0.042, rx: 0.004, rz: 0.004 }], 4),
      TONE.giltGold,
      Math.cos(a) * 0.118,
      0.04 + Math.sin(a) * 0.118,
      0,
      0,
      0,
      a - Math.PI * 0.5,
    );
  }
  const sunRelicBody = enforceTopCapLuminanceGuard(mergeSculptedGeos(relicParts));
  const sunRelicCore = bakeLuminousGeo(
    buildRawCrystalPrism(0.044, 0.06, 0.055, 8),
    [1.0, 0.94, 0.62],
    [0.98, 0.66, 0.2],
  );
  transformGeo(sunRelicCore, 0, -0.01, 0);

  // 7) Hanging Gilded Crescent Lantern (local origin at ceiling hook `(0, 2.26, 0.44)`)
  const cFrameParts: THREE.BufferGeometry[] = [];
  // Suspension chain rod
  placeTonePart(cFrameParts, buildRawTurnedLoft([{ y: -0.22, rx: 0.01 }, { y: 0, rx: 0.012 }], 6), TONE.giltGold);
  // Sculpted gilded crescent-moon cradle
  placeTonePart(
    cFrameParts,
    buildRawCrescentArc(0.155, 0.032, 0.02, -Math.PI * 0.85, Math.PI * 0.62, 16),
    TONE.giltGold,
    0,
    -0.36,
    0,
  );
  // Tiny finial star at crescent bottom
  placeTonePart(
    cFrameParts,
    buildRawTurnedLoft([{ y: -0.56, rx: 0.006 }, { y: -0.52, rx: 0.022 }, { y: -0.49, rx: 0.01 }], 6),
    TONE.giltGold,
  );
  const crescentFrame = enforceTopCapLuminanceGuard(mergeSculptedGeos(cFrameParts));

  const crescentCore = bakeLuminousGeo(
    buildRawTurnedLoft(
      [
        { y: -0.43, rx: 0.012 },
        { y: -0.36, rx: 0.066 },
        { y: -0.29, rx: 0.012 },
      ],
      8,
    ),
    [1.0, 0.92, 0.58],
    [0.96, 0.62, 0.2],
  );
  const crescentHalo = buildVerticalHaloDiskGeo(0.27, 18);
  transformGeo(crescentHalo, 0, -0.36, 0);

  return {
    staticMesh,
    bellJars,
    amethystGeode,
    aquamarineGeode,
    sunRelicBody,
    sunRelicCore,
    crescentFrame,
    crescentCore,
    crescentHalo,
  };
}

// ============================================================================
// 10. Shared Geometries Bundle & Pooled Slot Structures
// ============================================================================

interface SharedMarketGeos {
  blacksmith: BlacksmithGeos;
  apothecary: ApothecaryGeos;
  cartographer: CartographerGeos;
  relicCurio: RelicCurioGeos;
}

function buildAllSharedMarketGeos(): SharedMarketGeos {
  return {
    blacksmith: buildBlacksmithGeos(),
    apothecary: buildApothecaryGeos(),
    cartographer: buildCartographerGeos(),
    relicCurio: buildRelicCurioGeos(),
  };
}

interface StallSlot {
  active: boolean;
  id: string;
  kindIdx: number;
  x: number;
  y: number;
  z: number;
  yaw: number;
  scale: number;
  seed: number;
  explicitActivity: number;
  activityFactor: number;
  needsActivitySnap: boolean;
  phaseA: number;
  phaseB: number;

  root: THREE.Group;
  kindRoots: readonly [THREE.Group, THREE.Group, THREE.Group, THREE.Group];

  // Kind 0: Blacksmith Forge Stall
  forgeSparksPivot: THREE.Group;
  forgeSparks: readonly THREE.Mesh[];
  forgeLanternPivot: THREE.Group;
  forgeHearthMat: THREE.ShaderMaterial;
  forgeSparkMat: THREE.MeshBasicMaterial;
  forgeLanternCoreMat: THREE.MeshBasicMaterial;
  forgeLanternHaloMat: THREE.ShaderMaterial;

  // Kind 1: Apothecary Potion Cart
  apothecaryLanternPivot: THREE.Group;
  rubyFlaskMat: THREE.MeshBasicMaterial;
  emeraldFlaskMat: THREE.MeshBasicMaterial;
  sapphireFlaskMat: THREE.MeshBasicMaterial;
  apothecaryLanternCoreMat: THREE.MeshBasicMaterial;
  apothecaryLanternHaloMat: THREE.ShaderMaterial;

  // Kind 2: Cartographer Pavilion Kiosk
  armillaryOuterPivot: THREE.Group;
  armillaryInnerPivot: THREE.Group;
  armillaryCoreMat: THREE.MeshBasicMaterial;
  deskLanternCoreMat: THREE.MeshBasicMaterial;
  deskLanternHaloMat: THREE.ShaderMaterial;

  // Kind 3: Relic Curio Stand
  curioRelicPivot: THREE.Group;
  curioLanternPivot: THREE.Group;
  bellJarGlassMat: THREE.ShaderMaterial;
  amethystMat: THREE.MeshBasicMaterial;
  aquamarineMat: THREE.MeshBasicMaterial;
  sunRelicCoreMat: THREE.MeshBasicMaterial;
  curioLanternCoreMat: THREE.MeshBasicMaterial;
  curioLanternHaloMat: THREE.ShaderMaterial;
}

// ============================================================================
// 11. TownMarketView Pooled Renderer Class
// ============================================================================

export class TownMarketView {
  readonly group: THREE.Group;

  private readonly maxStalls: number;
  private readonly sharedGeos: SharedMarketGeos;
  private readonly sharedStaticMat: THREE.MeshBasicMaterial;
  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];
  private readonly slots: StallSlot[] = [];
  private readonly slotMatched: Uint8Array;
  private readonly activeIdsBuf: string[] = [];
  private _activeCount = 0;
  private lastTime = 0;
  private disposed = false;

  get root(): THREE.Group {
    return this.group;
  }

  constructor(
    scene?: THREE.Scene | TownMarketViewOptions,
    opts?: TownMarketViewOptions,
  ) {
    let targetScene: THREE.Scene | null = null;
    let resolvedOpts: TownMarketViewOptions | undefined = opts;

    if (scene && typeof (scene as THREE.Scene).add === 'function') {
      targetScene = scene as THREE.Scene;
    } else if (scene && typeof scene === 'object') {
      resolvedOpts = scene as TownMarketViewOptions;
    }

    const rawMax = resolvedOpts?.maxStalls;
    this.maxStalls =
      typeof rawMax === 'number' && Number.isFinite(rawMax)
        ? clamp(Math.floor(rawMax), 0, 64)
        : 16;

    this.group = new THREE.Group();
    this.group.name = 'TownMarketView';
    if (targetScene) {
      targetScene.add(this.group);
    }

    this.sharedGeos = buildAllSharedMarketGeos();
    this.registerSharedGeometries();

    this.sharedStaticMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        blending: THREE.NormalBlending,
      }),
    );

    this.slotMatched = new Uint8Array(this.maxStalls);
    for (let i = 0; i < this.maxStalls; i++) {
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
    const { blacksmith: b, apothecary: a, cartographer: c, relicCurio: r } = this.sharedGeos;
    this.trackGeo(b.staticMesh);
    this.trackGeo(b.hearthSurface);
    this.trackGeo(b.spark);
    this.trackGeo(b.lanternFrame);
    this.trackGeo(b.lanternCore);
    this.trackGeo(b.lanternHalo);

    this.trackGeo(a.staticMesh);
    this.trackGeo(a.rubyFlasks);
    this.trackGeo(a.emeraldFlasks);
    this.trackGeo(a.sapphireFlasks);
    this.trackGeo(a.lanternFrame);
    this.trackGeo(a.lanternCore);
    this.trackGeo(a.lanternHalo);

    this.trackGeo(c.staticMesh);
    this.trackGeo(c.armillaryOuter);
    this.trackGeo(c.armillaryInner);
    this.trackGeo(c.armillaryCore);
    this.trackGeo(c.deskLanternCore);
    this.trackGeo(c.deskLanternHalo);

    this.trackGeo(r.staticMesh);
    this.trackGeo(r.bellJars);
    this.trackGeo(r.amethystGeode);
    this.trackGeo(r.aquamarineGeode);
    this.trackGeo(r.sunRelicBody);
    this.trackGeo(r.sunRelicCore);
    this.trackGeo(r.crescentFrame);
    this.trackGeo(r.crescentCore);
    this.trackGeo(r.crescentHalo);
  }

  private createLanternHaloMat(maxHdr: number): THREE.ShaderMaterial {
    const cap = Math.min(maxHdr, TOWN_MARKET_MAX_HDR);
    return this.trackMat(
      new THREE.ShaderMaterial({
        vertexShader: MARKET_QUAD_VERT,
        fragmentShader: LANTERN_HALO_FRAG,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        toneMapped: false,
        blending: THREE.NormalBlending,
        uniforms: {
          uTime: { value: 0 },
          uPhase: { value: 0 },
          uActivity: { value: 0 },
          uWarmCore: { value: new THREE.Color(cap, cap * 0.78, cap * 0.34) },
          uOuterAmber: { value: new THREE.Color(cap * 0.92, cap * 0.52, cap * 0.14) },
        },
      }),
    );
  }

  private createSlot(index: number): StallSlot {
    const { blacksmith: bg, apothecary: ag, cartographer: cg, relicCurio: rg } = this.sharedGeos;
    const root = new THREE.Group();
    root.name = `townMarketSlot_${index}`;
    root.visible = false;

    // ------------------------------------------------------------------------
    // Kind 0: Blacksmith Forge Stall (`blacksmith_stall`)
    // ------------------------------------------------------------------------
    const bsRoot = new THREE.Group();
    bsRoot.name = 'blacksmith_stall';
    bsRoot.visible = false;

    const bsStatic = new THREE.Mesh(bg.staticMesh, this.sharedStaticMat);
    bsStatic.name = 'blacksmithStatic';
    bsStatic.frustumCulled = false;
    bsRoot.add(bsStatic);

    const forgeHearthMat = this.trackMat(
      new THREE.ShaderMaterial({
        vertexShader: MARKET_QUAD_VERT,
        fragmentShader: FORGE_HEARTH_FRAG,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        toneMapped: false,
        blending: THREE.NormalBlending,
        uniforms: {
          uTime: { value: 0 },
          uPhase: { value: 0 },
          uActivity: { value: 0 },
          uEmberDeep: { value: new THREE.Color(1.42, 0.36, 0.08) },
          uEmberHot: { value: new THREE.Color(FORGE_MAX_HDR, 0.98, 0.24) },
        },
      }),
    );
    const bsHearthMesh = new THREE.Mesh(bg.hearthSurface, forgeHearthMat);
    bsHearthMesh.name = 'forgeHearthGlow';
    bsHearthMesh.renderOrder = 2;
    bsHearthMesh.frustumCulled = false;
    bsRoot.add(bsHearthMesh);

    const forgeSparkMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        color: new THREE.Color(1.42, 0.86, 0.24),
        toneMapped: false,
        blending: THREE.NormalBlending,
      }),
    );
    const forgeSparksPivot = new THREE.Group();
    forgeSparksPivot.name = 'forgeSparksPivot';
    forgeSparksPivot.position.set(0.48, 1.04, -0.1);
    const forgeSparks: THREE.Mesh[] = [];
    for (let s = 0; s < FORGE_SPARK_COUNT; s++) {
      const sparkMesh = new THREE.Mesh(bg.spark, forgeSparkMat);
      sparkMesh.name = `forgeSpark_${s}`;
      sparkMesh.frustumCulled = false;
      forgeSparksPivot.add(sparkMesh);
      forgeSparks.push(sparkMesh);
    }
    bsRoot.add(forgeSparksPivot);

    const forgeLanternCoreMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        color: new THREE.Color(1.36, 0.94, 0.36),
        toneMapped: false,
        blending: THREE.NormalBlending,
      }),
    );
    const forgeLanternHaloMat = this.createLanternHaloMat(FORGE_MAX_HDR);
    const forgeLanternPivot = new THREE.Group();
    forgeLanternPivot.name = 'forgeLanternPivot';
    forgeLanternPivot.position.set(-1.28, 2.18, 0.82);

    const bsLFrame = new THREE.Mesh(bg.lanternFrame, this.sharedStaticMat);
    bsLFrame.name = 'forgeLanternFrame';
    bsLFrame.frustumCulled = false;
    const bsLCore = new THREE.Mesh(bg.lanternCore, forgeLanternCoreMat);
    bsLCore.name = 'forgeLanternCore';
    bsLCore.frustumCulled = false;
    const bsLHalo = new THREE.Mesh(bg.lanternHalo, forgeLanternHaloMat);
    bsLHalo.name = 'forgeLanternHalo';
    bsLHalo.renderOrder = 2;
    bsLHalo.frustumCulled = false;
    forgeLanternPivot.add(bsLFrame, bsLCore, bsLHalo);
    bsRoot.add(forgeLanternPivot);

    root.add(bsRoot);

    // ------------------------------------------------------------------------
    // Kind 1: Apothecary Potion Cart (`apothecary_cart`)
    // ------------------------------------------------------------------------
    const apRoot = new THREE.Group();
    apRoot.name = 'apothecary_cart';
    apRoot.visible = false;

    const apStatic = new THREE.Mesh(ag.staticMesh, this.sharedStaticMat);
    apStatic.name = 'apothecaryStatic';
    apStatic.frustumCulled = false;
    apRoot.add(apStatic);

    const rubyFlaskMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        color: new THREE.Color(1.42, 0.34, 0.42),
        toneMapped: false,
        blending: THREE.NormalBlending,
      }),
    );
    const emeraldFlaskMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        color: new THREE.Color(0.32, 1.38, 0.62),
        toneMapped: false,
        blending: THREE.NormalBlending,
      }),
    );
    const sapphireFlaskMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        color: new THREE.Color(0.34, 0.82, 1.44),
        toneMapped: false,
        blending: THREE.NormalBlending,
      }),
    );

    const rubyMesh = new THREE.Mesh(ag.rubyFlasks, rubyFlaskMat);
    rubyMesh.name = 'apothecaryRubyFlasks';
    rubyMesh.frustumCulled = false;
    const emeraldMesh = new THREE.Mesh(ag.emeraldFlasks, emeraldFlaskMat);
    emeraldMesh.name = 'apothecaryEmeraldFlasks';
    emeraldMesh.frustumCulled = false;
    const sapphireMesh = new THREE.Mesh(ag.sapphireFlasks, sapphireFlaskMat);
    sapphireMesh.name = 'apothecarySapphireFlasks';
    sapphireMesh.frustumCulled = false;
    apRoot.add(rubyMesh, emeraldMesh, sapphireMesh);

    const apothecaryLanternCoreMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        color: new THREE.Color(1.4, 0.98, 0.38),
        toneMapped: false,
        blending: THREE.NormalBlending,
      }),
    );
    const apothecaryLanternHaloMat = this.createLanternHaloMat(1.76);
    const apothecaryLanternPivot = new THREE.Group();
    apothecaryLanternPivot.name = 'apothecaryLanternPivot';
    apothecaryLanternPivot.position.set(1.2, 2.04, 0.73);

    const apLFrame = new THREE.Mesh(ag.lanternFrame, this.sharedStaticMat);
    apLFrame.name = 'apothecaryLanternFrame';
    apLFrame.frustumCulled = false;
    const apLCore = new THREE.Mesh(ag.lanternCore, apothecaryLanternCoreMat);
    apLCore.name = 'apothecaryLanternCore';
    apLCore.frustumCulled = false;
    const apLHalo = new THREE.Mesh(ag.lanternHalo, apothecaryLanternHaloMat);
    apLHalo.name = 'apothecaryLanternHalo';
    apLHalo.renderOrder = 2;
    apLHalo.frustumCulled = false;
    apothecaryLanternPivot.add(apLFrame, apLCore, apLHalo);
    apRoot.add(apothecaryLanternPivot);

    root.add(apRoot);

    // ------------------------------------------------------------------------
    // Kind 2: Cartographer Pavilion Kiosk (`cartographer_kiosk`)
    // ------------------------------------------------------------------------
    const cgRoot = new THREE.Group();
    cgRoot.name = 'cartographer_kiosk';
    cgRoot.visible = false;

    const cgStatic = new THREE.Mesh(cg.staticMesh, this.sharedStaticMat);
    cgStatic.name = 'cartographerStatic';
    cgStatic.frustumCulled = false;
    cgRoot.add(cgStatic);

    const armillaryOuterPivot = new THREE.Group();
    armillaryOuterPivot.name = 'armillaryOuterPivot';
    armillaryOuterPivot.position.set(0.62, 1.56, 0.18);
    const armOuterMesh = new THREE.Mesh(cg.armillaryOuter, this.sharedStaticMat);
    armOuterMesh.name = 'armillaryOuterRings';
    armOuterMesh.frustumCulled = false;
    armillaryOuterPivot.add(armOuterMesh);

    const armillaryInnerPivot = new THREE.Group();
    armillaryInnerPivot.name = 'armillaryInnerPivot';
    const armInnerMesh = new THREE.Mesh(cg.armillaryInner, this.sharedStaticMat);
    armInnerMesh.name = 'armillaryInnerRings';
    armInnerMesh.frustumCulled = false;
    const armillaryCoreMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        color: new THREE.Color(0.56, 1.18, 1.48),
        toneMapped: false,
        blending: THREE.NormalBlending,
      }),
    );
    const armCoreMesh = new THREE.Mesh(cg.armillaryCore, armillaryCoreMat);
    armCoreMesh.name = 'armillaryCelestialCore';
    armCoreMesh.frustumCulled = false;
    armillaryInnerPivot.add(armInnerMesh, armCoreMesh);
    armillaryOuterPivot.add(armillaryInnerPivot);
    cgRoot.add(armillaryOuterPivot);

    const deskLanternCoreMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        color: new THREE.Color(1.42, 1.02, 0.4),
        toneMapped: false,
        blending: THREE.NormalBlending,
      }),
    );
    const deskLanternHaloMat = this.createLanternHaloMat(1.75);
    const deskCoreMesh = new THREE.Mesh(cg.deskLanternCore, deskLanternCoreMat);
    deskCoreMesh.name = 'deskLanternGlow';
    deskCoreMesh.frustumCulled = false;
    const deskHaloMesh = new THREE.Mesh(cg.deskLanternHalo, deskLanternHaloMat);
    deskHaloMesh.name = 'deskLanternHalo';
    deskHaloMesh.renderOrder = 2;
    deskHaloMesh.frustumCulled = false;
    cgRoot.add(deskCoreMesh, deskHaloMesh);

    root.add(cgRoot);

    // ------------------------------------------------------------------------
    // Kind 3: Relic Curio Stand (`relic_curio_stand`)
    // ------------------------------------------------------------------------
    const rcRoot = new THREE.Group();
    rcRoot.name = 'relic_curio_stand';
    rcRoot.visible = false;

    const rcStatic = new THREE.Mesh(rg.staticMesh, this.sharedStaticMat);
    rcStatic.name = 'relicCurioStatic';
    rcStatic.frustumCulled = false;
    rcRoot.add(rcStatic);

    const amethystMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        color: new THREE.Color(1.12, 0.56, 1.48),
        toneMapped: false,
        blending: THREE.NormalBlending,
      }),
    );
    const ameMesh = new THREE.Mesh(rg.amethystGeode, amethystMat);
    ameMesh.name = 'amethystGeode';
    ameMesh.frustumCulled = false;

    const aquamarineMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        color: new THREE.Color(0.36, 1.32, 1.46),
        toneMapped: false,
        blending: THREE.NormalBlending,
      }),
    );
    const aquaMesh = new THREE.Mesh(rg.aquamarineGeode, aquamarineMat);
    aquaMesh.name = 'aquamarineGeode';
    aquaMesh.frustumCulled = false;

    const curioRelicPivot = new THREE.Group();
    curioRelicPivot.name = 'curioRelicPivot';
    curioRelicPivot.position.set(0, 1.4, 0.08);
    const sunRelicBodyMesh = new THREE.Mesh(rg.sunRelicBody, this.sharedStaticMat);
    sunRelicBodyMesh.name = 'sunRelicBody';
    sunRelicBodyMesh.frustumCulled = false;
    const sunRelicCoreMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        color: new THREE.Color(1.48, 1.12, 0.36),
        toneMapped: false,
        blending: THREE.NormalBlending,
      }),
    );
    const sunRelicCoreMesh = new THREE.Mesh(rg.sunRelicCore, sunRelicCoreMat);
    sunRelicCoreMesh.name = 'sunRelicCore';
    sunRelicCoreMesh.frustumCulled = false;
    curioRelicPivot.add(sunRelicBodyMesh, sunRelicCoreMesh);
    rcRoot.add(ameMesh, aquaMesh, curioRelicPivot);

    // Translucent faceted crystal bell-jars rendered after interior relics (NormalBlending, depthWrite: false)
    const bellJarGlassMat = this.trackMat(
      new THREE.ShaderMaterial({
        vertexShader: BELL_JAR_GLASS_VERT,
        fragmentShader: BELL_JAR_GLASS_FRAG,
        transparent: true,
        depthWrite: false,
        side: THREE.FrontSide,
        toneMapped: false,
        blending: THREE.NormalBlending,
        uniforms: {
          uActivity: { value: 0 },
          uGlassTint: { value: new THREE.Color(0.74, 0.9, 1.05) },
          uRimGlint: { value: new THREE.Color(1.38, 1.54, 1.74) },
        },
      }),
    );
    const bellJarsMesh = new THREE.Mesh(rg.bellJars, bellJarGlassMat);
    bellJarsMesh.name = 'crystalBellJars';
    bellJarsMesh.renderOrder = 3;
    bellJarsMesh.frustumCulled = false;
    rcRoot.add(bellJarsMesh);

    const curioLanternCoreMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        color: new THREE.Color(1.44, 1.06, 0.38),
        toneMapped: false,
        blending: THREE.NormalBlending,
      }),
    );
    const curioLanternHaloMat = this.createLanternHaloMat(1.75);
    const curioLanternPivot = new THREE.Group();
    curioLanternPivot.name = 'curioLanternPivot';
    curioLanternPivot.position.set(0, 2.26, 0.44);

    const rcLFrame = new THREE.Mesh(rg.crescentFrame, this.sharedStaticMat);
    rcLFrame.name = 'curioCrescentFrame';
    rcLFrame.frustumCulled = false;
    const rcLCore = new THREE.Mesh(rg.crescentCore, curioLanternCoreMat);
    rcLCore.name = 'curioCrescentCore';
    rcLCore.frustumCulled = false;
    const rcLHalo = new THREE.Mesh(rg.crescentHalo, curioLanternHaloMat);
    rcLHalo.name = 'curioCrescentHalo';
    rcLHalo.renderOrder = 2;
    rcLHalo.frustumCulled = false;
    curioLanternPivot.add(rcLFrame, rcLCore, rcLHalo);
    rcRoot.add(curioLanternPivot);

    root.add(rcRoot);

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
      explicitActivity: 0,
      activityFactor: 0,
      needsActivitySnap: false,
      phaseA: 0,
      phaseB: 0,
      root,
      kindRoots: [bsRoot, apRoot, cgRoot, rcRoot],
      forgeSparksPivot,
      forgeSparks,
      forgeLanternPivot,
      forgeHearthMat,
      forgeSparkMat,
      forgeLanternCoreMat,
      forgeLanternHaloMat,
      apothecaryLanternPivot,
      rubyFlaskMat,
      emeraldFlaskMat,
      sapphireFlaskMat,
      apothecaryLanternCoreMat,
      apothecaryLanternHaloMat,
      armillaryOuterPivot,
      armillaryInnerPivot,
      armillaryCoreMat,
      deskLanternCoreMat,
      deskLanternHaloMat,
      curioRelicPivot,
      curioLanternPivot,
      bellJarGlassMat,
      amethystMat,
      aquamarineMat,
      sunRelicCoreMat,
      curioLanternCoreMat,
      curioLanternHaloMat,
    };
  }

  private computeTargetActivity(
    slot: StallSlot,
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
      if (dist < TOWN_MARKET_PROXIMITY_RADIUS) {
        prox = smoothstep(TOWN_MARKET_PROXIMITY_RADIUS, 1.2, dist);
      }
    }
    return clamp(Math.max(slot.explicitActivity, prox), 0, 1);
  }

  private bindSlot(slot: StallSlot, entry: TownMarketEntry, kindIdx: number): void {
    const safeX = Number.isFinite(entry.x) ? entry.x : 0;
    const safeY = Number.isFinite(entry.y) ? entry.y : 0;
    const safeZ = Number.isFinite(entry.z) ? entry.z : 0;
    const safeYaw = typeof entry.yaw === 'number' && Number.isFinite(entry.yaw) ? entry.yaw : 0;
    const safeScale =
      typeof entry.scale === 'number' && Number.isFinite(entry.scale) && entry.scale > 0
        ? clamp(entry.scale, 0.05, 8.0)
        : 1.0;
    const safeAct =
      typeof entry.activity === 'number' && Number.isFinite(entry.activity)
        ? clamp(entry.activity, 0, 1)
        : 0;
    const safeSeed = hashIdToUnitSeed(entry.id);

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
    slot.explicitActivity = safeAct;

    slot.root.position.set(safeX, safeY, safeZ);
    slot.root.rotation.set(0, safeYaw, 0);
    slot.root.scale.set(safeScale, safeScale, safeScale);
    slot.root.visible = true;

    for (let k = 0; k < 4; k++) {
      slot.kindRoots[k].visible = k === kindIdx;
    }

    if (changedKindOrId) {
      const basePhase = safeSeed * TAU;
      slot.phaseA = basePhase * 0.7;
      slot.phaseB = basePhase * 1.15;
      slot.activityFactor = safeAct;
      slot.needsActivitySnap = true;

      slot.forgeHearthMat.uniforms.uPhase.value = basePhase;
      slot.forgeLanternHaloMat.uniforms.uPhase.value = basePhase;
      slot.apothecaryLanternHaloMat.uniforms.uPhase.value = basePhase;
      slot.deskLanternHaloMat.uniforms.uPhase.value = basePhase;
      slot.curioLanternHaloMat.uniforms.uPhase.value = basePhase;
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

  setStall(entry: TownMarketEntry): boolean {
    if (this.disposed || !entry || typeof entry !== 'object') return false;
    if (typeof entry.id !== 'string' || entry.id.length === 0) return false;
    const kindIdx = resolveKindIndex(entry.kind);
    if (kindIdx < 0) return false;

    let idx = this.findSlotById(entry.id);
    if (idx < 0) {
      idx = this.findFreeSlot();
      if (idx < 0) return false;
    }

    const slot = this.slots[idx];
    this.bindSlot(slot, entry, kindIdx);
    slot.activityFactor = slot.explicitActivity;
    slot.needsActivitySnap = false;
    this.rebuildActiveIds();
    this.animateSlot(slot, 0, this.lastTime);
    return true;
  }

  removeStall(id: string): boolean {
    if (this.disposed || typeof id !== 'string' || id.length === 0) return false;
    const idx = this.findSlotById(id);
    if (idx < 0) return false;

    const slot = this.slots[idx];
    slot.active = false;
    slot.id = '';
    slot.kindIdx = -1;
    slot.explicitActivity = 0;
    slot.activityFactor = 0;
    slot.needsActivitySnap = false;
    slot.root.visible = false;
    for (let k = 0; k < 4; k++) {
      slot.kindRoots[k].visible = false;
    }
    this.rebuildActiveIds();
    return true;
  }

  syncStalls(
    entries: readonly TownMarketEntry[],
    dt: number,
    time: number,
    px?: number,
    py?: number,
    pz?: number,
  ): void {
    if (this.disposed) return;

    this.slotMatched.fill(0);

    if (entries && typeof entries.length === 'number') {
      // Pass 1: update already-active IDs in place (zero alloc)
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
          slot.explicitActivity = 0;
          slot.activityFactor = 0;
          slot.needsActivitySnap = false;
          slot.root.visible = false;
          for (let k = 0; k < 4; k++) {
            slot.kindRoots[k].visible = false;
          }
        }
      }

      // Pass 3: allocate free slots for newly-added entries (deduplicating repeated IDs)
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
        slot.explicitActivity = 0;
        slot.activityFactor = 0;
        slot.needsActivitySnap = false;
        slot.root.visible = false;
        for (let k = 0; k < 4; k++) {
          slot.kindRoots[k].visible = false;
        }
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

    const smoothK = safeDt > 0 ? 1 - Math.exp(-safeDt * 6.5) : 1;

    for (let i = 0; i < this.slots.length; i++) {
      const slot = this.slots[i];
      if (!slot.active) {
        slot.root.visible = false;
        continue;
      }
      slot.root.visible = true;

      const targetAct = this.computeTargetActivity(
        slot,
        hasPlayerPos,
        safePx,
        hasPy,
        safePy,
        safePz,
      );
      if (slot.needsActivitySnap || safeDt === 0) {
        slot.activityFactor = targetAct;
        slot.needsActivitySnap = false;
      } else {
        slot.activityFactor = clamp(lerp(slot.activityFactor, targetAct, smoothK), 0, 1);
      }

      this.animateSlot(slot, safeDt, safeTime);
    }
  }

  private animateSlot(slot: StallSlot, dt: number, time: number): void {
    const basePhase = slot.seed * TAU;
    const act = slot.activityFactor;

    if (slot.kindIdx === 0) {
      this.animateBlacksmith(slot, dt, time, basePhase, act);
    } else if (slot.kindIdx === 1) {
      this.animateApothecary(slot, dt, time, basePhase, act);
    } else if (slot.kindIdx === 2) {
      this.animateCartographer(slot, dt, time, basePhase, act);
    } else if (slot.kindIdx === 3) {
      this.animateRelicCurio(slot, dt, time, basePhase, act);
    }
  }

  private animateBlacksmith(
    slot: StallSlot,
    dt: number,
    time: number,
    basePhase: number,
    act: number,
  ): void {
    // Accumulate rising spark phase & lantern swing phase (activity speeds up forge draft)
    slot.phaseA += dt * lerp(0.58, 1.48, act);
    slot.phaseB += dt * lerp(1.15, 1.85, act);
    if (slot.phaseA > 1e6) slot.phaseA -= 1e6;
    if (slot.phaseB > 1e6) slot.phaseB -= 1e6;

    // 6 rising forge ember sparks drifting upward toward chimney hood
    for (let s = 0; s < FORGE_SPARK_COUNT; s++) {
      const spark = slot.forgeSparks[s];
      const frac = s / FORGE_SPARK_COUNT;
      const cycle = (slot.phaseA * 0.48 + frac) % 1.0;
      const angle = frac * TAU + slot.phaseA * 0.9 + s * 1.1;
      const rad = lerp(0.18, 0.06, cycle) + 0.045 * Math.sin(slot.phaseA * 1.8 + s * 1.7);
      const riseY = cycle * 0.64;
      spark.position.set(Math.cos(angle) * rad, riseY, Math.sin(angle) * rad * 0.85);
      spark.rotation.set(time * 1.2 + s, slot.phaseA * 1.6 + s, time * 0.8);
      const lifeScale = Math.sin(cycle * Math.PI) * lerp(0.75, 1.18, act);
      const sc = Math.max(0.08, lifeScale);
      spark.scale.set(sc, sc, sc);
    }

    // Gently swaying wrought-iron forge lantern
    const swingAmp = lerp(0.065, 0.125, act);
    slot.forgeLanternPivot.rotation.set(
      Math.sin(slot.phaseB * 0.82 + basePhase) * swingAmp * 0.55,
      0,
      Math.sin(slot.phaseB + basePhase) * swingAmp,
    );

    // Warm hearth & lantern glow strictly clamped <= 1.72 HDR
    const flicker = 0.9 + 0.1 * Math.sin(time * 3.4 + basePhase);
    const glow = lerp(0.62, 1.0, act) * flicker;
    setClampedRGB(SCRATCH_COLOR, FORGE_MAX_HDR * glow, 1.04 * glow, 0.28 * glow, FORGE_MAX_HDR);
    slot.forgeSparkMat.color.copy(SCRATCH_COLOR);

    setClampedRGB(SCRATCH_COLOR, FORGE_MAX_HDR * glow, 1.18 * glow, 0.44 * glow, FORGE_MAX_HDR);
    slot.forgeLanternCoreMat.color.copy(SCRATCH_COLOR);

    slot.forgeHearthMat.uniforms.uTime.value = time;
    slot.forgeHearthMat.uniforms.uActivity.value = act;
    slot.forgeLanternHaloMat.uniforms.uTime.value = time;
    slot.forgeLanternHaloMat.uniforms.uActivity.value = act;
  }

  private animateApothecary(
    slot: StallSlot,
    dt: number,
    time: number,
    basePhase: number,
    act: number,
  ): void {
    // Smooth brass lantern sway & luminous potion flask pulse
    slot.phaseA += dt * lerp(1.05, 1.72, act);
    slot.phaseB += dt * lerp(0.85, 1.95, act);
    if (slot.phaseA > 1e6) slot.phaseA -= 1e6;
    if (slot.phaseB > 1e6) slot.phaseB -= 1e6;

    const swingAmp = lerp(0.07, 0.135, act);
    slot.apothecaryLanternPivot.rotation.set(
      Math.cos(slot.phaseA * 0.76 + basePhase) * swingAmp * 0.5,
      0,
      Math.sin(slot.phaseA + basePhase) * swingAmp,
    );

    // Subtle staggered elixir glow pulse across ruby, emerald & sapphire flasks (<= 1.76 HDR)
    const maxP = 1.76;
    const baseGlow = lerp(0.64, 1.0, act);
    const rubyPulse = baseGlow * (0.88 + 0.12 * Math.sin(slot.phaseB * 1.3 + basePhase));
    const emPulse = baseGlow * (0.88 + 0.12 * Math.sin(slot.phaseB * 1.3 + basePhase + 2.1));
    const sapPulse = baseGlow * (0.88 + 0.12 * Math.sin(slot.phaseB * 1.3 + basePhase + 4.2));

    setClampedRGB(SCRATCH_COLOR, maxP * rubyPulse, 0.42 * rubyPulse, 0.5 * rubyPulse, maxP);
    slot.rubyFlaskMat.color.copy(SCRATCH_COLOR);

    setClampedRGB(SCRATCH_COLOR, 0.36 * emPulse, maxP * emPulse, 0.72 * emPulse, maxP);
    slot.emeraldFlaskMat.color.copy(SCRATCH_COLOR);

    setClampedRGB(SCRATCH_COLOR, 0.38 * sapPulse, 0.96 * sapPulse, maxP * sapPulse, maxP);
    slot.sapphireFlaskMat.color.copy(SCRATCH_COLOR);

    const lanGlow = baseGlow * (0.91 + 0.09 * Math.sin(time * 3.1 + basePhase));
    setClampedRGB(SCRATCH_COLOR, maxP * lanGlow, 1.24 * lanGlow, 0.48 * lanGlow, maxP);
    slot.apothecaryLanternCoreMat.color.copy(SCRATCH_COLOR);

    slot.apothecaryLanternHaloMat.uniforms.uTime.value = time;
    slot.apothecaryLanternHaloMat.uniforms.uActivity.value = act;
  }

  private animateCartographer(
    slot: StallSlot,
    dt: number,
    time: number,
    basePhase: number,
    act: number,
  ): void {
    // Nested armillary brass rings rotate continuously around distinct Y and Z axes (>2.7x speedup on activity)
    slot.phaseA += dt * lerp(0.36, 1.04, act);
    slot.phaseB += dt * lerp(0.48, 1.38, act);
    if (slot.phaseA > 1e6) slot.phaseA -= 1e6;
    if (slot.phaseB > 1e6) slot.phaseB -= 1e6;

    slot.armillaryOuterPivot.rotation.set(0.18, slot.phaseA, 0);
    slot.armillaryInnerPivot.rotation.set(0.28, 0, slot.phaseB);

    // Celestial azure-gold armillary globe core & warm desk lantern glow (<= 1.75 HDR)
    const maxC = 1.75;
    const baseGlow = lerp(0.62, 1.0, act);
    const celestialPulse = baseGlow * (0.9 + 0.1 * Math.sin(time * 2.6 + basePhase));
    setClampedRGB(SCRATCH_COLOR, 0.64 * celestialPulse, 1.38 * celestialPulse, maxC * celestialPulse, maxC);
    slot.armillaryCoreMat.color.copy(SCRATCH_COLOR);

    const lanPulse = baseGlow * (0.91 + 0.09 * Math.sin(time * 3.0 + basePhase));
    setClampedRGB(SCRATCH_COLOR, maxC * lanPulse, 1.24 * lanPulse, 0.48 * lanPulse, maxC);
    slot.deskLanternCoreMat.color.copy(SCRATCH_COLOR);

    slot.deskLanternHaloMat.uniforms.uTime.value = time;
    slot.deskLanternHaloMat.uniforms.uActivity.value = act;
  }

  private animateRelicCurio(
    slot: StallSlot,
    dt: number,
    time: number,
    basePhase: number,
    act: number,
  ): void {
    // Levitating center sun-relic spins & bobs inside crystal dome; gilded crescent lantern swings
    slot.phaseA += dt * lerp(0.42, 1.24, act);
    slot.phaseB += dt * lerp(1.0, 1.68, act);
    if (slot.phaseA > 1e6) slot.phaseA -= 1e6;
    if (slot.phaseB > 1e6) slot.phaseB -= 1e6;

    const bobAmp = lerp(0.024, 0.048, act);
    slot.curioRelicPivot.position.set(0, 1.4 + Math.sin(slot.phaseA * 1.45 + basePhase) * bobAmp, 0.08);
    slot.curioRelicPivot.rotation.set(
      0.08 * Math.sin(slot.phaseA * 0.8 + basePhase),
      slot.phaseA,
      0.06 * Math.cos(slot.phaseA * 0.9 + basePhase),
    );

    const swingAmp = lerp(0.06, 0.12, act);
    slot.curioLanternPivot.rotation.set(
      Math.cos(slot.phaseB * 0.78 + basePhase) * swingAmp * 0.45,
      0,
      Math.sin(slot.phaseB + basePhase) * swingAmp,
    );

    // Amethyst geode, aquamarine prism, gilded sun-relic core & crescent lantern glow (<= 1.76 HDR)
    const maxR = 1.76;
    const baseGlow = lerp(0.62, 1.0, act);
    const amePulse = baseGlow * (0.9 + 0.1 * Math.sin(time * 2.5 + basePhase));
    const aquaPulse = baseGlow * (0.9 + 0.1 * Math.sin(time * 2.5 + basePhase + 2.2));
    const sunPulse = baseGlow * (0.9 + 0.1 * Math.sin(time * 3.1 + basePhase + 1.1));

    setClampedRGB(SCRATCH_COLOR, 1.38 * amePulse, 0.68 * amePulse, maxR * amePulse, maxR);
    slot.amethystMat.color.copy(SCRATCH_COLOR);

    setClampedRGB(SCRATCH_COLOR, 0.42 * aquaPulse, 1.54 * aquaPulse, maxR * aquaPulse, maxR);
    slot.aquamarineMat.color.copy(SCRATCH_COLOR);

    setClampedRGB(SCRATCH_COLOR, maxR * sunPulse, 1.34 * sunPulse, 0.44 * sunPulse, maxR);
    slot.sunRelicCoreMat.color.copy(SCRATCH_COLOR);

    setClampedRGB(SCRATCH_COLOR, 1.75 * sunPulse, 1.28 * sunPulse, 0.46 * sunPulse, 1.75);
    slot.curioLanternCoreMat.color.copy(SCRATCH_COLOR);

    slot.bellJarGlassMat.uniforms.uActivity.value = act;
    slot.curioLanternHaloMat.uniforms.uTime.value = time;
    slot.curioLanternHaloMat.uniforms.uActivity.value = act;
  }

  getActivityFactor(id: string): number {
    if (this.disposed || typeof id !== 'string' || id.length === 0) return 0;
    const idx = this.findSlotById(id);
    if (idx < 0) return 0;
    return this.slots[idx].activityFactor;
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
      slot.explicitActivity = 0;
      slot.activityFactor = 0;
      slot.needsActivitySnap = false;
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
