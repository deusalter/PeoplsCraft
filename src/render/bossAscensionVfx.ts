// Pooled, Zero-Allocation Sculpted 3D Boss Phase-Awakening, Shatter-Dissolve & Triumph Ascension VFX.
// Covers all 4 climax & triumph VFX families with 3 choreographed phases:
//   Anticipation Compression (0.00..0.22) -> Explosive Snap Expansion (0.22..0.58) -> Weighted Skyward Dissipation (0.58..1.00)
//   1. `phase_awaken`  — Boss Phase-Shift Awakening Shock-Crown (interleaved dark-core + molten-gold/crimson
//                        ribbed shock-dome + 6 rising beveled rune pillars + shattering halo shards)
//   2. `boss_shatter`  — Colossal Boss Defeat Shatter & Soul-Ember Ascension (dark-core collapse sigil ring
//                        launching 20 sculpted obsidian-and-gold fractured soul-shards spiraling skyward)
//   3. `trial_triumph` — Crucible Trial Clear Triumph Beacon (soaring fluted gold-and-azure cathedral light-spire
//                        framed by 3 concentric counter-rotating laurel/starlight sigil rings)
//   4. `mastery_burst` — Hero Relic / +5 Tempering / Level-Up Awakening Burst (faceted crystal sunburst crown
//                        + double-helix rising energy ribbons + grounded hex rune sigil)
// Strict AAA Craft Standard:
//   - Zero raw cubic primitives (lofted spires, ribbed geodesic shock-domes, beveled rune pillars,
//     faceted soul-shards, cathedral laurel rings, crystal sunbursts, swept double-helix ribbons)
//   - Strictly THREE.NormalBlending on every material (zero additive blowout)
//   - Strictly clamped HDR <= 1.80 across all phases & custom colorHex/accentHex overrides
//   - sRGB-to-linear vertex color decoding (Math.pow(c, 2.2)) with directional key + AO + Fresnel rim
//   - Zero per-frame allocations (pre-allocated slot pool) and grounded floor contact (minY >= -0.05).
import * as THREE from 'three';
import { clamp, lerp, smoothstep } from '../core/noise';
import {
  type LoftRing,
  type RGB,
  buildCurvedHornGeo,
  buildLoftedArmorGeo,
  easeOutBack,
  easeOutExpo,
  setClampedRGB,
} from './bossRig';

export type AscensionVfxKind =
  | 'phase_awaken'
  | 'boss_shatter'
  | 'trial_triumph'
  | 'mastery_burst';

export const ASCENSION_VFX_KINDS: readonly AscensionVfxKind[] = [
  'phase_awaken',
  'boss_shatter',
  'trial_triumph',
  'mastery_burst',
];

export const ASCENSION_MAX_HDR = 1.8;

const POOL_PER_KIND = 4;
const TAU = Math.PI * 2;

export interface AscensionTriggerOpts {
  /** Uniform world scale factor (clamped 0.35..6.0). */
  scale?: number;
  /** Optional primary HDR accent tint as packed sRGB hex (0xRRGGBB, clamped <= 1.80). */
  colorHex?: number;
  /** Optional secondary HDR accent tint as packed sRGB hex (0xRRGGBB, clamped <= 1.80). */
  accentHex?: number;
  /** Full lifecycle duration in seconds (clamped 0.35..12.0). */
  duration?: number;
}

interface AscensionDefaultSpec {
  readonly scale: number;
  readonly duration: number;
  readonly primaryHdr: RGB;
  readonly secondaryHdr: RGB;
}

const ASCENSION_DEFAULTS: Record<AscensionVfxKind, AscensionDefaultSpec> = {
  phase_awaken: {
    scale: 1.0,
    duration: 2.4,
    primaryHdr: [1.76, 1.14, 0.24],
    secondaryHdr: [1.74, 0.32, 0.24],
  },
  boss_shatter: {
    scale: 1.0,
    duration: 2.8,
    primaryHdr: [1.76, 1.28, 0.34],
    secondaryHdr: [1.56, 0.44, 1.72],
  },
  trial_triumph: {
    scale: 1.0,
    duration: 2.6,
    primaryHdr: [1.74, 1.32, 0.36],
    secondaryHdr: [0.42, 1.44, 1.78],
  },
  mastery_burst: {
    scale: 1.0,
    duration: 2.1,
    primaryHdr: [0.52, 1.56, 1.78],
    secondaryHdr: [1.76, 1.24, 0.38],
  },
};

// ============================================================================
// 1. sRGB-to-Linear Vertex Decoding & Shared Sculpted Ascension Geometry Helpers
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

/** Strictly clamps every HDR channel to <= ASCENSION_MAX_HDR (1.80). */
function setAscensionHDR(target: THREE.Color, r: number, g: number, b: number, maxVal = ASCENSION_MAX_HDR): void {
  setClampedRGB(target, r, g, b, Math.min(maxVal, ASCENSION_MAX_HDR));
}

function resolveHexHdr(hex: number | undefined, fallback: RGB): [number, number, number] {
  if (hex === undefined || !Number.isFinite(hex)) {
    return [
      clamp(fallback[0], 0, ASCENSION_MAX_HDR),
      clamp(fallback[1], 0, ASCENSION_MAX_HDR),
      clamp(fallback[2], 0, ASCENSION_MAX_HDR),
    ];
  }
  const lin = srgbHexToLinear(hex);
  const peak = Math.max(lin[0], lin[1], lin[2], 0.01);
  const boost = Math.min(1.74 / peak, 2.4);
  return [
    clamp(lin[0] * boost, 0, ASCENSION_MAX_HDR),
    clamp(lin[1] * boost, 0, ASCENSION_MAX_HDR),
    clamp(lin[2] * boost, 0, ASCENSION_MAX_HDR),
  ];
}

/**
 * Bakes directional key + hemisphere fill + vertical ambient occlusion + grazing Fresnel rim
 * into vertex colors using linear RGB decoded from sRGB hex inputs (Math.pow(c, 2.2)).
 */
function bakeAscensionSculptedGeo(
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
  const ly = 0.78;
  const lz = 0.50;
  const hx = 0.26;
  const hy = 0.70;
  const hz = 0.66;
  const aoStrength = opts.aoStrength ?? 0.26;
  const rimPower = opts.rimPower ?? 1.80;
  const rimStrength = opts.rimStrength ?? 0.46;
  const metallicSpec = opts.metallicSpec ?? 0.34;

  const col = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const nx = nrm.getX(i);
    const ny = nrm.getY(i);
    const nz = nrm.getZ(i);
    const yNorm = invSpan > 0 ? clamp((pos.getY(i) - minY) * invSpan, 0, 1) : 0.5;

    const ndl = clamp(nx * lx + ny * ly + nz * lz, -1, 1);
    const diffuse = 0.34 + 0.74 * smoothstep(-0.55, 0.88, ndl);
    const hemi = 0.09 * (0.5 + 0.5 * ny);
    const ao = 1 - aoStrength * (1 - yNorm) * (1 - Math.max(0, ny) * 0.55);
    const spec = Math.pow(clamp(nx * hx + ny * hy + nz * hz, 0, 1), 10) * metallicSpec;
    const rimAmt = Math.pow(clamp(1 - Math.abs(ny * 0.45 + nz * 0.55), 0, 1), rimPower) * rimStrength
      + Math.max(0, ny) * 0.08;

    const lit = (diffuse + hemi) * ao;
    col[i * 3] = clamp(base[0] * lit + rim[0] * rimAmt + spec * (0.34 + base[0]), 0, 1.32);
    col[i * 3 + 1] = clamp(base[1] * lit + rim[1] * rimAmt + spec * (0.34 + base[1]), 0, 1.32);
    col[i * 3 + 2] = clamp(base[2] * lit + rim[2] * rimAmt + spec * (0.34 + base[2]), 0, 1.32);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return geo;
}

/** Builds a vertical lofted sculpted geometry with linear sRGB-decoded vertex shading (y >= 0). */
function buildAscensionLoftGeo(
  rings: readonly LoftRing[],
  sides: number,
  baseHex: number,
  rimHex: number,
  opts: {
    capTop?: boolean;
    capBottom?: boolean;
    aoStrength?: number;
    rimPower?: number;
    rimStrength?: number;
    metallicSpec?: number;
    bakeColor?: boolean;
  } = {},
): THREE.BufferGeometry {
  const base = srgbHexToLinear(baseHex);
  const rim = srgbHexToLinear(rimHex);
  const geo = buildLoftedArmorGeo(rings, sides, base, rim, {
    capTop: opts.capTop ?? true,
    capBottom: opts.capBottom ?? true,
    aoStrength: opts.aoStrength ?? 0.26,
    metallicSpec: opts.metallicSpec ?? 0.34,
  });
  if (opts.bakeColor === false) {
    geo.deleteAttribute('color');
    return geo;
  }
  return bakeAscensionSculptedGeo(geo, baseHex, rimHex, {
    aoStrength: opts.aoStrength ?? 0.26,
    rimPower: opts.rimPower,
    rimStrength: opts.rimStrength,
    metallicSpec: opts.metallicSpec ?? 0.34,
  });
}

/**
 * Builds a beveled horizontal floor / halo sigil ring lying in XZ with all vertices at y >= 0.
 */
function buildAscensionRingGeo(
  innerR: number,
  outerR: number,
  crestY: number,
  sides = 24,
  opts: {
    crestFreq?: number;
    crestAmp?: number;
    shade?: { baseHex: number; rimHex: number; rimPower?: number; metallicSpec?: number };
  } = {},
): THREE.BufferGeometry {
  const midR = lerp(innerR, outerR, 0.48);
  const freq = opts.crestFreq ?? 0;
  const amp = opts.crestAmp ?? 0;
  const profile: readonly [number, number][] = [
    [innerR, 0.004],
    [midR, Math.max(0.01, crestY)],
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
    const mod = freq > 0 ? 1 + amp * Math.cos(a * freq) : 1;
    for (let p = 0; p < profLen; p++) {
      const r = profile[p][0] * (p === 2 ? mod : lerp(1, mod, 0.55));
      const y = Math.max(0, profile[p][1]);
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
  if (opts.shade) {
    return bakeAscensionSculptedGeo(geo, opts.shade.baseHex, opts.shade.rimHex, {
      aoStrength: 0.22,
      rimPower: opts.shade.rimPower,
      metallicSpec: opts.shade.metallicSpec ?? 0.40,
    });
  }
  return geo;
}

/**
 * Builds a tapered helical energy ribbon rising from yStart (>= 0) to yEnd with diamond cross-section.
 */
function buildAscensionHelixGeo(
  rBottom: number,
  rTop: number,
  yStart: number,
  yEnd: number,
  turns: number,
  bandHeight: number,
  bandThick: number,
  segs = 30,
  phaseOffset = 0,
): THREE.BufferGeometry {
  const pos: number[] = [];
  const idx: number[] = [];

  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const a = phaseOffset + u * turns * TAU;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const r = lerp(rBottom, rTop, u);
    const cy = Math.max(0.01, lerp(yStart, yEnd, u));
    const taper = Math.sin(u * Math.PI);
    const hh = Math.max(0.005, bandHeight * 0.5 * (0.18 + 0.82 * taper));
    const ht = Math.max(0.004, bandThick * 0.5 * (0.22 + 0.78 * taper));

    pos.push(
      ca * r, Math.max(0.006, cy + hh), sa * r,
      ca * (r + ht), cy, sa * (r + ht),
      ca * r, Math.max(0.006, cy - hh), sa * r,
      ca * Math.max(0.02, r - ht), cy, sa * Math.max(0.02, r - ht),
    );
  }

  for (let i = 0; i < segs; i++) {
    const a = i * 4;
    const b = (i + 1) * 4;
    for (let s = 0; s < 4; s++) {
      const sn = (s + 1) % 4;
      idx.push(a + s, b + s, a + sn, a + sn, b + s, b + sn);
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

/**
 * Builds a beveled radial chevron/laurel leaf lying in XZ at y >= 0 pointing along +X.
 */
function buildAscensionChevronGeo(
  length: number,
  width: number,
  height: number,
  shade?: { baseHex: number; rimHex: number; metallicSpec?: number },
): THREE.BufferGeometry {
  const hl = length * 0.5;
  const hw = width * 0.5;
  const positions = [
    hl, 0.004, 0,
    -hl * 0.16, 0.004, hw,
    -hl, 0.004, hw * 0.42,
    -hl * 0.42, 0.004, 0,
    -hl, 0.004, -hw * 0.42,
    -hl * 0.16, 0.004, -hw,
    hl * 0.12, Math.max(0.012, height), 0,
  ];
  const indices = [
    6, 0, 1, 6, 1, 2, 6, 2, 3, 6, 3, 4, 6, 4, 5, 6, 5, 0,
    3, 1, 0, 3, 2, 1, 3, 0, 5, 3, 5, 4,
  ];
  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  indexed.setIndex(indices);
  const geo = indexed.toNonIndexed();
  indexed.dispose();
  geo.computeVertexNormals();
  if (shade) {
    return bakeAscensionSculptedGeo(geo, shade.baseHex, shade.rimHex, {
      aoStrength: 0.20,
      metallicSpec: shade.metallicSpec ?? 0.46,
    });
  }
  return geo;
}

/**
 * Evaluates the 3 canonical climax lifecycle weights for normalized lifetime u in [0..1]:
 * - Anticipation Compression:     0.00 <= u < 0.22
 * - Explosive Snap Expansion:     0.22 <= u < 0.58
 * - Weighted Skyward Dissipation: 0.58 <= u <= 1.00
 */
function evalAscensionPhase(u: number): {
  compress: number;
  snap: number;
  snapOvershoot: number;
  dissipate: number;
  visibility: number;
  phaseIndex: 0 | 1 | 2;
} {
  const c = clamp(u, 0, 1);
  if (c < 0.22) {
    const p = c / 0.22;
    return {
      compress: smoothstep(0, 1, p),
      snap: 0,
      snapOvershoot: 0,
      dissipate: 0,
      visibility: lerp(0.32, 1.0, smoothstep(0, 0.35, p)),
      phaseIndex: 0,
    };
  }
  if (c < 0.58) {
    const s = (c - 0.22) / 0.36;
    return {
      compress: 1 - smoothstep(0, 0.28, s),
      snap: easeOutExpo(s),
      snapOvershoot: easeOutBack(s, 1.85),
      dissipate: 0,
      visibility: 1.0,
      phaseIndex: 1,
    };
  }
  const d = (c - 0.58) / 0.42;
  return {
    compress: 0,
    snap: 1 - smoothstep(0, 1, d),
    snapOvershoot: lerp(1.0, 0.35, smoothstep(0, 1, d)),
    dissipate: d,
    visibility: Math.pow(Math.max(0, 1 - d), 1.45),
    phaseIndex: 2,
  };
}

// ============================================================================
// 2. Pooled Slot State & Builder Context
// ============================================================================

interface AscensionSlot {
  readonly id: number;
  readonly kind: AscensionVfxKind;
  readonly root: THREE.Group;
  readonly shadedMat: THREE.MeshBasicMaterial;
  readonly primaryMat: THREE.MeshBasicMaterial;
  readonly secondaryMat: THREE.MeshBasicMaterial;
  readonly darkCoreMat: THREE.MeshBasicMaterial;
  readonly parts: Record<string, THREE.Object3D>;
  readonly partLists: Record<string, THREE.Object3D[]>;
  active: boolean;
  age: number;
  duration: number;
  scale: number;
  spawnOrder: number;
  primaryRgb: [number, number, number];
  secondaryRgb: [number, number, number];
}

interface AscensionBuildCtx {
  readonly root: THREE.Group;
  readonly shadedMat: THREE.MeshBasicMaterial;
  readonly primaryMat: THREE.MeshBasicMaterial;
  readonly secondaryMat: THREE.MeshBasicMaterial;
  readonly darkCoreMat: THREE.MeshBasicMaterial;
  readonly trackGeo: <T extends THREE.BufferGeometry>(g: T) => T;
  readonly parts: Record<string, THREE.Object3D>;
  readonly partLists: Record<string, THREE.Object3D[]>;
}

// ============================================================================
// 3. Sculpted Ascension VFX Family Builders & Animators (Spliced from B13 Artisans)
// ============================================================================

// ============================================================================
// Part 1 (B13): Phase-Awaken Shock-Crown & Boss-Shatter Soul-Ember Ascension
// Spliced cleanly into Section 3 of src/render/bossAscensionVfx.ts
// ============================================================================

interface AsPillarData {
  angle: number;
  baseR: number;
  phaseOffset: number;
}

interface AsHaloShardData {
  angle: number;
  baseR: number;
  baseY: number;
  burstR: number;
  burstY: number;
  spinSpeedX: number;
  spinSpeedZ: number;
  tilt: number;
  phase: number;
}

interface AsSoulShardData {
  spiralPhase: number;
  initRadius: number;
  heightTier: number;
  compressY: number;
  tumbleSpeed: number;
  baseScale: number;
  spinDir: number;
}

/**
 * Builds a grounded faceted geodesic hemisphere shell (all vertices y >= 0.0).
 * Used as the pitch-obsidian dark core beneath open meridian ribs & molten seams.
 */
function asBuildHemisphereShellGeo(
  radius: number,
  height: number,
  latRings: number,
  lonSides: number,
): THREE.BufferGeometry {
  const pos: number[] = [];
  const idx: number[] = [];

  for (let r = 0; r <= latRings; r++) {
    const phi = (r / latRings) * (Math.PI * 0.5);
    const ringR = Math.max(0.015, Math.cos(phi) * radius);
    const y = Math.max(0.0, Math.sin(phi) * height);
    const twist = (r % 2) * (Math.PI / lonSides);
    for (let s = 0; s < lonSides; s++) {
      const a = (s / lonSides) * TAU + twist;
      const facetMod = 1 - 0.04 * Math.abs(Math.cos(a * 3));
      pos.push(Math.sin(a) * ringR * facetMod, y, Math.cos(a) * ringR * facetMod);
    }
  }

  for (let r = 0; r < latRings; r++) {
    const rowA = r * lonSides;
    const rowB = (r + 1) * lonSides;
    for (let s = 0; s < lonSides; s++) {
      const sn = (s + 1) % lonSides;
      idx.push(rowA + s, rowA + sn, rowB + s);
      idx.push(rowA + sn, rowB + sn, rowB + s);
    }
  }

  // Cap apex
  const apexIdx = pos.length / 3;
  pos.push(0, Math.max(0.01, height), 0);
  const topRow = latRings * lonSides;
  for (let s = 0; s < lonSides; s++) {
    const sn = (s + 1) % lonSides;
    idx.push(apexIdx, topRow + s, topRow + sn);
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  indexed.setIndex(idx);
  const geo = indexed.toNonIndexed();
  indexed.dispose();
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a sweeping gothic-ogive meridian arch rib or razor energy seam blade in the XY plane
 * curving from grounded floor base (baseR, 0, 0) to apex crown (apexR, apexY, 0), all y >= 0.0.
 */
function asBuildMeridianArchGeo(
  baseR: number,
  apexR: number,
  apexY: number,
  halfWidth: number,
  outerThick: number,
  innerThick: number,
  segs: number,
  shade?: { baseHex: number; rimHex: number; metallicSpec?: number },
): THREE.BufferGeometry {
  const pos: number[] = [];
  const idx: number[] = [];

  const evalPt = (u: number): [number, number] => {
    const th = u * Math.PI * 0.5;
    const radialT = Math.pow(1 - Math.cos(th), 1.06);
    const x = lerp(baseR, apexR, radialT);
    const y = Math.max(0.0, apexY * Math.sin(th));
    return [x, y];
  };

  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const [cx, cy] = evalPt(u);
    const uPrev = Math.max(0, u - 0.02);
    const uNext = Math.min(1, u + 0.02);
    const [px, py] = evalPt(uPrev);
    const [nxPt, nyPt] = evalPt(uNext);
    const tx = nxPt - px;
    const ty = nyPt - py;
    const tLen = Math.hypot(tx, ty) || 1;
    // Outward normal in XY plane
    const outX = ty / tLen;
    const outY = -tx / tLen;

    // Slight taper toward apex crown, flared armored foot at base
    const profileScale = lerp(1.18, 0.58, Math.pow(u, 0.85)) * (1 + 0.14 * Math.sin(u * Math.PI));
    const hw = halfWidth * profileScale;
    const ot = outerThick * profileScale;
    const it = innerThick * profileScale;

    pos.push(
      cx + outX * ot, Math.max(0.0, cy + outY * ot), 0,
      cx, Math.max(0.0, cy), hw,
      cx - outX * it, Math.max(0.0, cy - outY * it), 0,
      cx, Math.max(0.0, cy), -hw,
    );
  }

  for (let i = 0; i < segs; i++) {
    const a = i * 4;
    const b = (i + 1) * 4;
    for (let s = 0; s < 4; s++) {
      const sn = (s + 1) % 4;
      idx.push(a + s, b + s, a + sn);
      idx.push(a + sn, b + s, b + sn);
    }
  }

  // Cap base & apex
  idx.push(0, 1, 2, 0, 2, 3);
  const top = segs * 4;
  idx.push(top, top + 2, top + 1, top, top + 3, top + 2);

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  indexed.setIndex(idx);
  const geo = indexed.toNonIndexed();
  indexed.dispose();
  geo.computeVertexNormals();
  if (shade) {
    return bakeAscensionSculptedGeo(geo, shade.baseHex, shade.rimHex, {
      aoStrength: 0.28,
      metallicSpec: shade.metallicSpec ?? 0.48,
      rimStrength: 0.52,
    });
  }
  return geo;
}

/**
 * Builds a sculpted faceted obsidian-gold crown/halo shard with all local vertices y in [0.02..height].
 */
function asBuildCrownShardGeo(
  width: number,
  height: number,
  depth: number,
  skew: number,
  shade?: { baseHex: number; rimHex: number; metallicSpec?: number },
): THREE.BufferGeometry {
  const rings: LoftRing[] = [
    { y: 0.02, rx: width * 0.22, rz: depth * 0.22, xOff: -skew * 0.25 },
    { y: 0.02 + height * 0.28, rx: width * 0.92, rz: depth * 0.85, xOff: skew * 0.15, frontCrest: depth * 0.32, sideFlare: 0.22 },
    { y: 0.02 + height * 0.62, rx: width * 0.66, rz: depth * 0.62, xOff: skew * 0.48, frontCrest: depth * 0.26, backCrest: depth * 0.14 },
    { y: 0.02 + height, rx: width * 0.08, rz: depth * 0.08, xOff: skew * 0.72 },
  ];
  return buildAscensionLoftGeo(
    rings,
    5,
    shade ? shade.baseHex : 0x201828,
    shade ? shade.rimHex : 0xf2b03c,
    {
      capTop: true,
      capBottom: true,
      aoStrength: 0.24,
      metallicSpec: shade?.metallicSpec ?? 0.50,
      bakeColor: Boolean(shade),
    },
  );
}

/**
 * Builds a small faceted diamond rune-bar glyph for inlaid rune pillar channels (y >= 0.0).
 */
function asBuildRuneNotchGeo(width: number, height: number, depth: number): THREE.BufferGeometry {
  const raw = new THREE.OctahedronGeometry(1, 0);
  const geo = raw.index ? raw.toNonIndexed() : raw;
  if (raw.index) raw.dispose();
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i) * width * 0.5;
    const y = (pos.getY(i) + 1) * 0.5 * height;
    const z = pos.getZ(i) * depth * 0.5;
    pos.setXYZ(i, x, Math.max(0.0, y), z);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

/**
 * Sculpted/sheared OctahedronGeometry fractured armor-monolith soul-shard (all local y >= 0.0).
 */
function asBuildSoulShardGeo(
  width: number,
  height: number,
  depth: number,
  shearX: number,
  shearZ: number,
  facetSeed: number,
): THREE.BufferGeometry {
  const raw = new THREE.OctahedronGeometry(1, 0);
  const geo = raw.index ? raw.toNonIndexed() : raw;
  if (raw.index) raw.dispose();
  const pos = geo.attributes.position as THREE.BufferAttribute;

  let minY = Infinity;
  for (let i = 0; i < pos.count; i++) {
    const vx = pos.getX(i);
    const vy = pos.getY(i);
    const vz = pos.getZ(i);

    const asymY = vy >= 0 ? vy * 1.38 : vy * 0.62;
    const facetStretch = 1 + 0.18 * Math.sin(facetSeed * 3.7 + vx * 2.1 - vz * 1.9);
    const nx = (vx * width * facetStretch) + asymY * shearX;
    const ny = asymY * height * 0.5;
    const nz = (vz * depth * (1.06 - 0.14 * Math.abs(vx))) + asymY * shearZ;
    pos.setXYZ(i, nx, ny, nz);
    if (ny < minY) minY = ny;
  }

  // Shift strictly upward so local minY === 0.0
  const yShift = -minY;
  for (let i = 0; i < pos.count; i++) {
    pos.setY(i, Math.max(0.0, pos.getY(i) + yShift));
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return bakeAscensionSculptedGeo(geo, 0x1b1526, 0xf2b846, {
    aoStrength: 0.28,
    rimPower: 1.65,
    rimStrength: 0.54,
    metallicSpec: 0.52,
  });
}

/**
 * Builds a razor-sharp glowing soul-ember fractured edge fin hugging the upper ridge of a soul-shard.
 */
function asBuildSoulShardEmberGeo(
  width: number,
  height: number,
  depth: number,
  shearX: number,
  shearZ: number,
): THREE.BufferGeometry {
  const yBase = Math.max(0.02, height * 0.36);
  const yMid = height * 0.72;
  const yTip = height * 1.07;
  const rings: LoftRing[] = [
    { y: yBase, rx: width * 0.18, rz: depth * 0.16, xOff: shearX * 0.18, zOff: shearZ * 0.18 + depth * 0.28 },
    { y: yMid, rx: width * 0.42, rz: depth * 0.24, xOff: shearX * 0.44, zOff: shearZ * 0.44 + depth * 0.22, frontCrest: depth * 0.22 },
    { y: yTip, rx: width * 0.05, rz: depth * 0.05, xOff: shearX * 0.68, zOff: shearZ * 0.68 + depth * 0.04 },
  ];
  return buildAscensionLoftGeo(rings, 4, 0xffcc55, 0xffe890, {
    capTop: true,
    capBottom: true,
    bakeColor: false,
  });
}

/**
 * Builds a grounded shallow faceted abyssal void basin plate (all vertices y in [0.012..0.044]).
 */
function asBuildAbyssalBasinGeo(radius: number, sides: number): THREE.BufferGeometry {
  const rings: LoftRing[] = [
    { y: 0.012, rx: radius, rz: radius },
    { y: 0.042, rx: radius * 0.94, rz: radius * 0.94 },
    { y: 0.024, rx: radius * 0.52, rz: radius * 0.52 },
    { y: 0.016, rx: 0.04, rz: 0.04 },
  ];
  return buildAscensionLoftGeo(rings, sides, 0x0b0712, 0x160d24, {
    capTop: true,
    capBottom: true,
    bakeColor: false,
  });
}

// ----------------------------------------------------------------------------
// 1. PHASE AWAKEN — Interleaved Dark-Core + Molten-Gold/Crimson Shock-Crown
// ----------------------------------------------------------------------------

function buildPhaseAwakenSlot(ctx: AscensionBuildCtx): void {
  // 1A. Faceted Dark-Core + Molten-Gold/Crimson Shock-Dome (shockDome)
  const shockDome = new THREE.Group();
  shockDome.name = 'shockDome';
  ctx.root.add(shockDome);
  ctx.parts.shockDome = shockDome;

  // Inner pitch-obsidian faceted dark-core hemisphere shell (r = 1.28, y = 0.0..1.38)
  const darkCoreDomeGeo = ctx.trackGeo(asBuildHemisphereShellGeo(1.28, 1.38, 4, 12));
  const darkCoreDomeMesh = new THREE.Mesh(darkCoreDomeGeo, ctx.darkCoreMat);
  darkCoreDomeMesh.name = 'shockDomeDarkCore';
  shockDome.add(darkCoreDomeMesh);

  // 6 sweeping arched obsidian-and-gold meridian ribs (y = 0.0 -> 1.85)
  const ribGeo = ctx.trackGeo(
    asBuildMeridianArchGeo(1.68, 0.28, 1.85, 0.115, 0.125, 0.075, 11, {
      baseHex: 0x1e1726,
      rimHex: 0xf0aa3a,
      metallicSpec: 0.52,
    }),
  );
  // 6 interleaved blazing molten-gold energy seam arches (razor-sharp, zero opaque shell!)
  const goldSeamGeo = ctx.trackGeo(
    asBuildMeridianArchGeo(1.56, 0.24, 1.80, 0.044, 0.052, 0.036, 11),
  );
  // 6 inset crimson energy seam filaments hugging the dark-core silhouette
  const crimsonSeamGeo = ctx.trackGeo(
    asBuildMeridianArchGeo(1.38, 0.20, 1.66, 0.028, 0.036, 0.026, 10),
  );

  for (let i = 0; i < 6; i++) {
    const ribAngle = (i / 6) * TAU;
    const ribMesh = new THREE.Mesh(ribGeo, ctx.shadedMat);
    ribMesh.rotation.y = ribAngle;
    shockDome.add(ribMesh);

    const seamAngle = ((i + 0.5) / 6) * TAU;
    const goldSeam = new THREE.Mesh(goldSeamGeo, ctx.primaryMat);
    goldSeam.rotation.y = seamAngle;
    shockDome.add(goldSeam);

    const crimsonSeam = new THREE.Mesh(crimsonSeamGeo, ctx.secondaryMat);
    crimsonSeam.rotation.y = seamAngle + 0.10;
    shockDome.add(crimsonSeam);
  }

  // Sculpted obsidian-gold apex crown ring & blazing molten apex eye ring
  const apexObsidianGeo = ctx.trackGeo(
    buildAscensionRingGeo(0.20, 0.44, 0.14, 12, {
      crestFreq: 6,
      crestAmp: 0.12,
      shade: { baseHex: 0x201828, rimHex: 0xf4b23c, metallicSpec: 0.56 },
    }),
  );
  const apexObsidian = new THREE.Mesh(apexObsidianGeo, ctx.shadedMat);
  apexObsidian.position.y = 1.72;
  shockDome.add(apexObsidian);

  const apexGoldGeo = ctx.trackGeo(
    buildAscensionRingGeo(0.24, 0.36, 0.09, 12, { crestFreq: 6, crestAmp: 0.08 }),
  );
  const apexGold = new THREE.Mesh(apexGoldGeo, ctx.primaryMat);
  apexGold.position.y = 1.79;
  shockDome.add(apexGold);

  // Mid-latitude obsidian bracing hoop knitting the 6 meridian ribs without obscuring dark core
  const midHoopGeo = ctx.trackGeo(
    buildAscensionRingGeo(1.29, 1.44, 0.085, 18, {
      crestFreq: 6,
      crestAmp: 0.09,
      shade: { baseHex: 0x1d1624, rimHex: 0xe69832, metallicSpec: 0.48 },
    }),
  );
  const midHoop = new THREE.Mesh(midHoopGeo, ctx.shadedMat);
  midHoop.position.y = 0.94;
  shockDome.add(midHoop);

  // Equatorial serrated shock-collar ring (shockCollar)
  const shockCollar = new THREE.Group();
  shockCollar.name = 'shockCollar';
  shockCollar.position.y = 0.02;
  shockDome.add(shockCollar);
  ctx.parts.shockCollar = shockCollar;

  const collarArmorGeo = ctx.trackGeo(
    buildAscensionRingGeo(1.48, 1.84, 0.22, 24, {
      crestFreq: 12,
      crestAmp: 0.14,
      shade: { baseHex: 0x1d1724, rimHex: 0xf4a838, metallicSpec: 0.54 },
    }),
  );
  shockCollar.add(new THREE.Mesh(collarArmorGeo, ctx.shadedMat));

  const collarTrimGeo = ctx.trackGeo(
    buildAscensionRingGeo(1.41, 1.56, 0.13, 24, { crestFreq: 12, crestAmp: 0.08 }),
  );
  const collarTrim = new THREE.Mesh(collarTrimGeo, ctx.primaryMat);
  collarTrim.position.y = 0.03;
  shockCollar.add(collarTrim);

  const collarFangGeo = ctx.trackGeo(buildAscensionChevronGeo(0.44, 0.19, 0.16));
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU;
    const fang = new THREE.Mesh(collarFangGeo, ctx.secondaryMat);
    fang.position.set(Math.cos(a) * 1.76, 0.03, Math.sin(a) * 1.76);
    fang.rotation.y = -a;
    shockCollar.add(fang);
  }

  // 1B. 6 Rising Beveled Rune Pillars (ctx.partLists.pillars — EXACTLY 6)
  const pillarBodyGeo = ctx.trackGeo(
    buildAscensionLoftGeo(
      [
        { y: 0.0, rx: 0.28, rz: 0.28, sideFlare: 0.14 },
        { y: 0.18, rx: 0.24, rz: 0.24, sideFlare: 0.10 },
        { y: 0.36, rx: 0.19, rz: 0.20, frontCrest: 0.05, backCrest: 0.04, sideFlare: 0.08 },
        { y: 1.44, rx: 0.17, rz: 0.18, frontCrest: 0.06, backCrest: 0.05, sideFlare: 0.12 },
        { y: 1.98, rx: 0.22, rz: 0.23, frontCrest: 0.08, backCrest: 0.05, sideFlare: 0.16 },
        { y: 2.18, rx: 0.12, rz: 0.12 },
        { y: 2.34, rx: 0.028, rz: 0.028 },
      ],
      6,
      0x221b28,
      0xe8a43a,
      { aoStrength: 0.28, rimPower: 2.3, metallicSpec: 0.48 },
    ),
  );
  const pillarPlinthGeo = ctx.trackGeo(
    buildAscensionRingGeo(0.22, 0.38, 0.09, 6, {
      shade: { baseHex: 0x1b1522, rimHex: 0xe29a34, rimPower: 2.3, metallicSpec: 0.44 },
    }),
  );
  const pillarChannelGeo = ctx.trackGeo(
    buildAscensionLoftGeo(
      [
        { y: 0.24, rx: 0.018, rz: 0.018, zOff: 0.22 },
        { y: 0.42, rx: 0.042, rz: 0.030, zOff: 0.225 },
        { y: 1.64, rx: 0.038, rz: 0.028, zOff: 0.225 },
        { y: 1.92, rx: 0.014, rz: 0.016, zOff: 0.22 },
      ],
      4,
      0xffc642,
      0xffe896,
      { bakeColor: false },
    ),
  );
  // Slim mirrored glowing rune groove on local -Z so outer pillar silhouettes read 360°
  const pillarOuterChannelGeo = ctx.trackGeo(
    buildAscensionLoftGeo(
      [
        { y: 0.24, rx: 0.014, rz: 0.016, zOff: -0.218 },
        { y: 0.42, rx: 0.032, rz: 0.028, zOff: -0.224 },
        { y: 1.64, rx: 0.028, rz: 0.026, zOff: -0.224 },
        { y: 1.92, rx: 0.012, rz: 0.014, zOff: -0.218 },
      ],
      4,
      0xffc642,
      0xffe896,
      { bakeColor: false },
    ),
  );
  const pillarNotchGeo = ctx.trackGeo(asBuildRuneNotchGeo(0.14, 0.06, 0.045));
  const pillarFinialGeo = ctx.trackGeo(
    buildAscensionLoftGeo(
      [
        { y: 2.02, rx: 0.036, rz: 0.036 },
        { y: 2.18, rx: 0.095, rz: 0.095, frontCrest: 0.025, backCrest: 0.025 },
        { y: 2.48, rx: 0.010, rz: 0.010 },
      ],
      4,
      0xff4433,
      0xff8866,
      { bakeColor: false },
    ),
  );

  const pillars: THREE.Object3D[] = [];
  for (let i = 0; i < 6; i++) {
    const angle = (i / 6) * TAU + TAU / 12;
    const baseR = 2.05;
    const pillar = new THREE.Group();
    pillar.name = `awakenPillar_${i}`;
    const px = Math.cos(angle) * baseR;
    const pz = Math.sin(angle) * baseR;
    pillar.position.set(px, 0, pz);
    pillar.rotation.y = Math.atan2(-px, -pz);

    pillar.add(new THREE.Mesh(pillarBodyGeo, ctx.shadedMat));
    pillar.add(new THREE.Mesh(pillarPlinthGeo, ctx.shadedMat));
    pillar.add(new THREE.Mesh(pillarChannelGeo, ctx.primaryMat));
    pillar.add(new THREE.Mesh(pillarOuterChannelGeo, ctx.primaryMat));

    for (let n = 0; n < 3; n++) {
      const notchY = 0.62 + n * 0.48;
      const notch = new THREE.Mesh(pillarNotchGeo, ctx.primaryMat);
      notch.position.set(0, notchY, 0.22);
      pillar.add(notch);

      const outerNotch = new THREE.Mesh(pillarNotchGeo, ctx.primaryMat);
      outerNotch.position.set(0, notchY, -0.222);
      outerNotch.scale.set(0.84, 1.0, 1.0);
      pillar.add(outerNotch);
    }

    pillar.add(new THREE.Mesh(pillarFinialGeo, ctx.secondaryMat));

    const data: AsPillarData = { angle, baseR, phaseOffset: i * 1.0472 };
    pillar.userData = data;
    ctx.root.add(pillar);
    pillars.push(pillar);
  }
  ctx.partLists.pillars = pillars;

  // 1C. 12 Shattering Halo Shards (ctx.partLists.haloShards — EXACTLY 12)
  const haloShardGeoA = ctx.trackGeo(
    asBuildCrownShardGeo(0.115, 0.38, 0.075, 0.045, { baseHex: 0x201828, rimHex: 0xf4b23c, metallicSpec: 0.54 }),
  );
  const haloShardGeoB = ctx.trackGeo(
    asBuildCrownShardGeo(0.095, 0.34, 0.068, -0.040, { baseHex: 0x1c1524, rimHex: 0xf0783c, metallicSpec: 0.50 }),
  );
  const haloEdgeGeo = ctx.trackGeo(
    asBuildCrownShardGeo(0.042, 0.32, 0.036, 0.052),
  );

  const haloShards: THREE.Object3D[] = [];
  for (let i = 0; i < 12; i++) {
    const angle = (i / 12) * TAU;
    const even = (i & 1) === 0;
    const baseR = even ? 1.46 : 1.62;
    const baseY = even ? 1.72 : 2.08;
    const shard = new THREE.Group();
    shard.name = `awakenHaloShard_${i}`;

    shard.add(new THREE.Mesh(even ? haloShardGeoA : haloShardGeoB, ctx.shadedMat));
    const edgeMesh = new THREE.Mesh(haloEdgeGeo, even ? ctx.primaryMat : ctx.secondaryMat);
    edgeMesh.position.set(even ? 0.035 : -0.032, 0.04, 0.032);
    shard.add(edgeMesh);

    const data: AsHaloShardData = {
      angle,
      baseR,
      baseY,
      burstR: baseR + (even ? 1.08 : 1.32),
      burstY: baseY + (even ? 0.62 : 0.94),
      spinSpeedX: (even ? 2.4 : -2.9) + (i % 3) * 0.45,
      spinSpeedZ: (even ? -2.1 : 2.6) - (i % 4) * 0.35,
      tilt: even ? 0.34 : -0.28,
      phase: i * 0.5236,
    };
    shard.userData = data;
    shard.position.set(Math.cos(angle) * baseR, baseY, Math.sin(angle) * baseR);
    ctx.root.add(shard);
    haloShards.push(shard);
  }
  ctx.partLists.haloShards = haloShards;

  // 1D. Grounded Shockwave Floor Sigil (floorSigil)
  const floorSigil = new THREE.Group();
  floorSigil.name = 'floorSigil';
  ctx.root.add(floorSigil);
  ctx.parts.floorSigil = floorSigil;

  const floorOuter = new THREE.Group();
  floorOuter.name = 'floorSigilOuter';
  floorSigil.add(floorOuter);
  ctx.parts.floorSigilOuter = floorOuter;

  const outerRingGeo = ctx.trackGeo(
    buildAscensionRingGeo(1.96, 2.35, 0.11, 24, {
      crestFreq: 6,
      crestAmp: 0.06,
      shade: { baseHex: 0x1c1524, rimHex: 0xe89e36, metallicSpec: 0.48 },
    }),
  );
  const outerRingMesh = new THREE.Mesh(outerRingGeo, ctx.shadedMat);
  outerRingMesh.position.y = 0.01;
  floorOuter.add(outerRingMesh);

  const cardinalChevGeo = ctx.trackGeo(buildAscensionChevronGeo(0.40, 0.21, 0.085));
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU;
    const chev = new THREE.Mesh(cardinalChevGeo, ctx.primaryMat);
    chev.position.set(Math.cos(a) * 2.26, 0.016, Math.sin(a) * 2.26);
    chev.rotation.y = -a;
    floorOuter.add(chev);
  }

  const floorInner = new THREE.Group();
  floorInner.name = 'floorSigilInner';
  floorSigil.add(floorInner);
  ctx.parts.floorSigilInner = floorInner;

  const innerGoldRingGeo = ctx.trackGeo(
    buildAscensionRingGeo(1.60, 1.88, 0.08, 24, { crestFreq: 12, crestAmp: 0.07 }),
  );
  const innerGoldMesh = new THREE.Mesh(innerGoldRingGeo, ctx.primaryMat);
  innerGoldMesh.position.y = 0.015;
  floorInner.add(innerGoldMesh);

  const innerCrimsonRingGeo = ctx.trackGeo(
    buildAscensionRingGeo(1.26, 1.42, 0.055, 18, { crestFreq: 6, crestAmp: 0.08 }),
  );
  const innerCrimsonMesh = new THREE.Mesh(innerCrimsonRingGeo, ctx.secondaryMat);
  innerCrimsonMesh.position.y = 0.012;
  floorInner.add(innerCrimsonMesh);
}

function animatePhaseAwaken(slot: AscensionSlot, u: number, t: number): void {
  const ph = evalAscensionPhase(u);
  const vis = ph.visibility;

  // Material HDR & opacity choreography (strictly clamped <= ASCENSION_MAX_HDR = 1.80)
  const hdrMax = ph.phaseIndex === 0 ? 1.48 : ASCENSION_MAX_HDR;
  const hdrMult = ph.phaseIndex === 0
    ? lerp(0.58, 0.82, ph.compress)
    : ph.phaseIndex === 1
      ? lerp(0.86, 1.04, ph.snap)
      : lerp(1.0, 0.35, ph.dissipate);

  setAscensionHDR(
    slot.primaryMat.color,
    slot.primaryRgb[0] * hdrMult,
    slot.primaryRgb[1] * hdrMult,
    slot.primaryRgb[2] * hdrMult,
    hdrMax,
  );
  setAscensionHDR(
    slot.secondaryMat.color,
    slot.secondaryRgb[0] * hdrMult,
    slot.secondaryRgb[1] * hdrMult,
    slot.secondaryRgb[2] * hdrMult,
    hdrMax,
  );

  slot.shadedMat.opacity = clamp(vis * 0.98, 0, 1);
  slot.primaryMat.opacity = clamp(vis * (ph.phaseIndex === 1 ? 0.96 : 0.86), 0, 1);
  slot.secondaryMat.opacity = clamp(vis * (ph.phaseIndex === 1 ? 0.92 : 0.78), 0, 1);
  slot.darkCoreMat.opacity = clamp(vis * 0.94, 0, 1);

  // 1. Shock-Dome & Equatorial Shock-Collar
  const shockDome = slot.parts.shockDome;
  if (shockDome) {
    let domeXZ: number;
    let domeY: number;
    let domePosY = 0.0;

    if (ph.phaseIndex === 0) {
      const quiver = Math.sin(t * 44) * 0.022 * ph.compress;
      domeXZ = lerp(0.84, 0.42, ph.compress) + quiver;
      domeY = lerp(0.76, 0.45, ph.compress) - quiver * 0.5;
    } else if (ph.phaseIndex === 1) {
      domeXZ = lerp(0.42, 1.12, ph.snapOvershoot);
      domeY = lerp(0.45, 1.08, ph.snapOvershoot);
      domePosY = 0.04 * ph.snap;
    } else {
      const d = smoothstep(0, 1, ph.dissipate);
      domeXZ = lerp(1.12, 1.32, d);
      domeY = lerp(1.08, 0.88, d);
      domePosY = 0.04 + d * 1.12;
    }

    shockDome.position.set(0, Math.max(0.0, domePosY), 0);
    shockDome.scale.set(Math.max(0.1, domeXZ), Math.max(0.1, domeY), Math.max(0.1, domeXZ));
    shockDome.rotation.y = u * 1.35 + ph.snap * 0.55;
  }

  const shockCollar = slot.parts.shockCollar;
  if (shockCollar) {
    shockCollar.rotation.y = -u * 3.8 - ph.snap * 1.4;
  }

  // 2. 6 Rising Beveled Rune Pillars (strictly grounded at y = 0.0)
  const pillars = slot.partLists.pillars;
  if (pillars) {
    for (let i = 0; i < pillars.length; i++) {
      const pillar = pillars[i];
      const d = pillar.userData as AsPillarData;
      let scaleY: number;
      let scaleXZ = 1.0;
      let rad = d.baseR;
      let jitterX = 0;
      let jitterZ = 0;

      if (ph.phaseIndex === 0) {
        const tremble = Math.sin(t * 48 + d.phaseOffset) * 0.022 * ph.compress;
        scaleY = lerp(0.42, 0.25, ph.compress);
        scaleXZ = lerp(0.96, 1.08, ph.compress);
        rad = lerp(d.baseR, d.baseR - 0.14, ph.compress);
        jitterX = tremble;
        jitterZ = Math.cos(t * 43 + d.phaseOffset) * 0.022 * ph.compress;
      } else if (ph.phaseIndex === 1) {
        scaleY = lerp(0.25, 1.18, ph.snapOvershoot);
        scaleXZ = lerp(1.08, 1.0, ph.snap);
        rad = lerp(d.baseR - 0.14, d.baseR + 0.14, ph.snapOvershoot);
      } else {
        const cool = smoothstep(0, 1, ph.dissipate);
        scaleY = lerp(1.18, 0.20, cool);
        scaleXZ = lerp(1.0, 0.84, cool);
        rad = d.baseR + 0.14 + cool * 0.10;
      }

      pillar.position.set(
        Math.cos(d.angle) * rad + jitterX,
        0.0,
        Math.sin(d.angle) * rad + jitterZ,
      );
      pillar.scale.set(scaleXZ, Math.max(0.08, scaleY), scaleXZ);
    }
  }

  // 3. 12 Shattering Halo Shards (always staying cleanly above y >= 0.45)
  const haloShards = slot.partLists.haloShards;
  if (haloShards) {
    for (let i = 0; i < haloShards.length; i++) {
      const shard = haloShards[i];
      const d = shard.userData as AsHaloShardData;
      let rad: number;
      let y: number;
      let az: number;
      let sScale: number;
      let rx: number;
      let rz: number;

      if (ph.phaseIndex === 0) {
        rad = lerp(d.baseR * 1.04, d.baseR * 0.56, ph.compress);
        y = lerp(d.baseY, d.baseY * 0.82, ph.compress) + Math.sin(t * 14 + d.phase) * 0.04;
        az = d.angle + ph.compress * 0.42;
        sScale = lerp(0.86, 0.96, ph.compress);
        rx = d.tilt * (0.6 + 0.5 * ph.compress);
        rz = Math.sin(t * 10 + d.phase) * 0.18;
      } else if (ph.phaseIndex === 1) {
        rad = lerp(d.baseR * 0.56, d.burstR, ph.snapOvershoot);
        y = lerp(d.baseY * 0.82, d.burstY, ph.snapOvershoot);
        az = d.angle + 0.42 + ph.snap * 1.35;
        sScale = lerp(0.96, 1.12, ph.snap);
        rx = d.tilt + ph.snap * d.spinSpeedX;
        rz = ph.snap * d.spinSpeedZ;
      } else {
        const dis = ph.dissipate;
        rad = d.burstR + dis * 0.92;
        y = d.burstY + dis * 1.48;
        az = d.angle + 1.77 + dis * 0.85;
        sScale = lerp(1.12, 0.42, smoothstep(0, 1, dis));
        rx = d.tilt + d.spinSpeedX * (1 + dis * 1.15);
        rz = d.spinSpeedZ * (1 + dis * 1.15);
      }

      // Hard grounding floor well above y >= 0.45 even with full tumble extent (~0.44)
      const safeY = Math.max(1.10, y);
      shard.position.set(Math.cos(az) * rad, safeY, Math.sin(az) * rad);
      shard.rotation.set(rx, -az + Math.PI * 0.5, rz);
      shard.scale.setScalar(Math.max(0.15, sScale));
    }
  }

  // 4. Grounded Shockwave Floor Sigil
  const floorSigil = slot.parts.floorSigil;
  if (floorSigil) {
    const fScale = ph.phaseIndex === 0
      ? lerp(0.94, 0.78, ph.compress)
      : ph.phaseIndex === 1
        ? lerp(0.78, 1.16, ph.snapOvershoot)
        : lerp(1.16, 1.28, smoothstep(0, 1, ph.dissipate));
    floorSigil.position.set(0, 0, 0);
    floorSigil.scale.set(fScale, 1.0, fScale);
  }
  const floorOuter = slot.parts.floorSigilOuter;
  if (floorOuter) floorOuter.rotation.y = u * 1.8 + ph.snap * 0.7;
  const floorInner = slot.parts.floorSigilInner;
  if (floorInner) floorInner.rotation.y = -u * 3.1 - ph.snap * 1.25;
}

// ----------------------------------------------------------------------------
// 2. BOSS SHATTER — Dark-Core Collapse Seal & 20 Spiraling Soul-Ember Shards
// ----------------------------------------------------------------------------

function buildBossShatterSlot(ctx: AscensionBuildCtx): void {
  // 2A. Dark-Core Collapse Sigil Ring (collapseRing)
  const collapseRing = new THREE.Group();
  collapseRing.name = 'collapseRing';
  ctx.root.add(collapseRing);
  ctx.parts.collapseRing = collapseRing;

  // Deep dark-core abyssal void basin (y = 0.012..0.042)
  const basinGeo = ctx.trackGeo(asBuildAbyssalBasinGeo(1.42, 18));
  collapseRing.add(new THREE.Mesh(basinGeo, ctx.darkCoreMat));

  const abyssalRimGeo = ctx.trackGeo(buildAscensionRingGeo(0.58, 1.38, 0.065, 18));
  const abyssalRim = new THREE.Mesh(abyssalRimGeo, ctx.darkCoreMat);
  abyssalRim.position.y = 0.012;
  collapseRing.add(abyssalRim);

  // Outer obsidian-gold collapse seal ring (r = 1.76..2.25)
  const outerSealGeo = ctx.trackGeo(
    buildAscensionRingGeo(1.76, 2.25, 0.14, 24, {
      crestFreq: 8,
      crestAmp: 0.08,
      shade: { baseHex: 0x1a1426, rimHex: 0xecb242, metallicSpec: 0.52 },
    }),
  );
  const outerSeal = new THREE.Mesh(outerSealGeo, ctx.shadedMat);
  outerSeal.position.y = 0.01;
  collapseRing.add(outerSeal);

  // Inner beveled obsidian collar ring (r = 1.35..1.56)
  const innerSealGeo = ctx.trackGeo(
    buildAscensionRingGeo(1.35, 1.56, 0.10, 16, {
      crestFreq: 8,
      crestAmp: 0.06,
      shade: { baseHex: 0x181224, rimHex: 0xb06af0, metallicSpec: 0.46 },
    }),
  );
  const innerSeal = new THREE.Mesh(innerSealGeo, ctx.shadedMat);
  innerSeal.position.y = 0.01;
  collapseRing.add(innerSeal);

  // 8 inward-pointing faceted rune chevrons (dark obsidian frame + blazing gold core)
  const obsChevGeo = ctx.trackGeo(
    buildAscensionChevronGeo(0.50, 0.24, 0.125, {
      baseHex: 0x1d1628,
      rimHex: 0xf0b442,
      metallicSpec: 0.50,
    }),
  );
  const goldChevGeo = ctx.trackGeo(buildAscensionChevronGeo(0.32, 0.11, 0.145));
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    const cx = Math.cos(a) * 1.66;
    const cz = Math.sin(a) * 1.66;

    const obsChev = new THREE.Mesh(obsChevGeo, ctx.shadedMat);
    obsChev.position.set(cx, 0.014, cz);
    // Point +X tip inward toward center
    obsChev.rotation.y = -a + Math.PI;
    collapseRing.add(obsChev);

    const goldChev = new THREE.Mesh(goldChevGeo, ctx.primaryMat);
    goldChev.position.set(cx, 0.020, cz);
    goldChev.rotation.y = -a + Math.PI;
    collapseRing.add(goldChev);
  }

  // Counter-rotating blazing gold-violet fracture ring sub-group
  const collapseFracture = new THREE.Group();
  collapseFracture.name = 'collapseFracture';
  collapseRing.add(collapseFracture);
  ctx.parts.collapseFracture = collapseFracture;

  const goldFracGeo = ctx.trackGeo(
    buildAscensionRingGeo(1.54, 1.72, 0.095, 24, { crestFreq: 8, crestAmp: 0.12 }),
  );
  const goldFrac = new THREE.Mesh(goldFracGeo, ctx.primaryMat);
  goldFrac.position.y = 0.016;
  collapseFracture.add(goldFrac);

  const violetFracGeo = ctx.trackGeo(
    buildAscensionRingGeo(1.94, 2.12, 0.075, 24, { crestFreq: 16, crestAmp: 0.10 }),
  );
  const violetFrac = new THREE.Mesh(violetFracGeo, ctx.secondaryMat);
  violetFrac.position.y = 0.018;
  collapseFracture.add(violetFrac);

  // 2B. Central Soul-Ember Vortex Column (vortexCore)
  const vortexCore = new THREE.Group();
  vortexCore.name = 'vortexCore';
  ctx.root.add(vortexCore);
  ctx.parts.vortexCore = vortexCore;

  // Narrow dark-core obsidian collapse spire (y = 0.0..3.6, r = 0.22 -> 0.03)
  const collapseSpireGeo = ctx.trackGeo(
    buildAscensionLoftGeo(
      [
        { y: 0.0, rx: 0.22, rz: 0.22 },
        { y: 0.28, rx: 0.24, rz: 0.24, sideFlare: 0.10 },
        { y: 1.20, rx: 0.17, rz: 0.17, frontCrest: 0.03, backCrest: 0.03 },
        { y: 2.25, rx: 0.11, rz: 0.11 },
        { y: 3.10, rx: 0.06, rz: 0.06 },
        { y: 3.60, rx: 0.03, rz: 0.03 },
      ],
      6,
      0x0d0816,
      0x201230,
      { bakeColor: false },
    ),
  );
  vortexCore.add(new THREE.Mesh(collapseSpireGeo, ctx.darkCoreMat));

  // 3 sculpted dark-obsidian spine collars hugging the spire for dark-core architectural detail
  const spireCollarGeo = ctx.trackGeo(
    buildAscensionRingGeo(0.16, 0.34, 0.12, 6, {
      crestFreq: 6,
      crestAmp: 0.12,
      shade: { baseHex: 0x1b1428, rimHex: 0xe6ad3e, metallicSpec: 0.50 },
    }),
  );
  const collarHeights = [0.46, 1.32, 2.18];
  const collarScales = [1.0, 0.80, 0.58];
  for (let i = 0; i < 3; i++) {
    const cMesh = new THREE.Mesh(spireCollarGeo, ctx.shadedMat);
    cMesh.position.y = collarHeights[i];
    cMesh.scale.setScalar(collarScales[i]);
    cMesh.rotation.y = i * 0.52;
    vortexCore.add(cMesh);
  }

  // Dual rising tapered helical soul-ember ribbons (gold primary + spectral violet-gold secondary)
  const goldHelixGeo = ctx.trackGeo(
    buildAscensionHelixGeo(0.74, 0.26, 0.08, 3.65, 2.5, 0.22, 0.074, 34, 0),
  );
  vortexCore.add(new THREE.Mesh(goldHelixGeo, ctx.primaryMat));

  const violetHelixGeo = ctx.trackGeo(
    buildAscensionHelixGeo(0.86, 0.34, 0.14, 3.78, 2.25, 0.19, 0.064, 34, Math.PI),
  );
  vortexCore.add(new THREE.Mesh(violetHelixGeo, ctx.secondaryMat));

  // Slim counter-spiraling inner soul-ember filament for crisp 3D depth
  const innerHelixGeo = ctx.trackGeo(
    buildAscensionHelixGeo(0.44, 0.16, 0.10, 3.42, -2.0, 0.11, 0.044, 28, Math.PI * 0.5),
  );
  vortexCore.add(new THREE.Mesh(innerHelixGeo, ctx.primaryMat));

  // 2C. 20 Sculpted Obsidian-and-Gold Fractured Soul-Shards (ctx.partLists.soulShards — EXACTLY 20)
  // Pre-build 4 sculpted armor-fragment monolith variants + matching glowing edge fins
  const shardVariants: { body: THREE.BufferGeometry; ember: THREE.BufferGeometry }[] = [
    {
      body: ctx.trackGeo(asBuildSoulShardGeo(0.115, 0.36, 0.082, 0.048, 0.026, 1.1)),
      ember: ctx.trackGeo(asBuildSoulShardEmberGeo(0.115, 0.36, 0.082, 0.048, 0.026)),
    },
    {
      body: ctx.trackGeo(asBuildSoulShardGeo(0.102, 0.32, 0.074, -0.042, 0.030, 2.3)),
      ember: ctx.trackGeo(asBuildSoulShardEmberGeo(0.102, 0.32, 0.074, -0.042, 0.030)),
    },
    {
      body: ctx.trackGeo(asBuildSoulShardGeo(0.125, 0.40, 0.086, 0.032, -0.036, 3.7)),
      ember: ctx.trackGeo(asBuildSoulShardEmberGeo(0.125, 0.40, 0.086, 0.032, -0.036)),
    },
    {
      body: ctx.trackGeo(asBuildSoulShardGeo(0.094, 0.28, 0.068, -0.030, -0.024, 5.1)),
      ember: ctx.trackGeo(asBuildSoulShardEmberGeo(0.094, 0.28, 0.068, -0.030, -0.024)),
    },
  ];

  const soulShards: THREE.Object3D[] = [];
  const goldenAngle = 2.39996323;
  for (let i = 0; i < 20; i++) {
    const frac = i / 19;
    const variant = shardVariants[i % shardVariants.length];
    const shard = new THREE.Group();
    shard.name = `bossSoulShard_${i}`;

    shard.add(new THREE.Mesh(variant.body, ctx.shadedMat));
    const emberMat = (i % 3 === 2) ? ctx.secondaryMat : ctx.primaryMat;
    shard.add(new THREE.Mesh(variant.ember, emberMat));

    const spiralPhase = (i * goldenAngle) % TAU;
    const initRadius = lerp(0.45, 1.85, (i * 7 % 20) / 19);
    const heightTier = lerp(0.48, 4.20, frac);
    const compressY = lerp(0.26, 1.34, frac);
    const tumbleSpeed = 1.65 + (i % 5) * 0.58;
    // Scale 7 hero fractured soul-shards by 1.4x so boss-defeat debris reads dramatically at arena distances
    const isHeroShard = i === 2 || i === 5 || i === 8 || i === 10 || i === 13 || i === 16 || i === 19;
    const baseScale = lerp(0.80, 1.14, ((i * 5) % 11) / 10) * (isHeroShard ? 1.4 : 1.0);
    const spinDir = (i & 1) === 0 ? 1 : -1;

    const data: AsSoulShardData = {
      spiralPhase,
      initRadius,
      heightTier,
      compressY,
      tumbleSpeed,
      baseScale,
      spinDir,
    };
    shard.userData = data;
    shard.position.set(
      Math.cos(spiralPhase) * initRadius,
      compressY,
      Math.sin(spiralPhase) * initRadius,
    );
    ctx.root.add(shard);
    soulShards.push(shard);
  }
  ctx.partLists.soulShards = soulShards;
}

function animateBossShatter(slot: AscensionSlot, u: number, t: number): void {
  const ph = evalAscensionPhase(u);
  const vis = ph.visibility;

  // Material HDR & opacity choreography (strictly clamped <= ASCENSION_MAX_HDR = 1.80)
  const hdrMax = ph.phaseIndex === 0 ? 1.50 : ASCENSION_MAX_HDR;
  const hdrMult = ph.phaseIndex === 0
    ? lerp(0.60, 0.84, ph.compress)
    : ph.phaseIndex === 1
      ? lerp(0.88, 1.04, ph.snap)
      : lerp(1.0, 0.34, ph.dissipate);

  setAscensionHDR(
    slot.primaryMat.color,
    slot.primaryRgb[0] * hdrMult,
    slot.primaryRgb[1] * hdrMult,
    slot.primaryRgb[2] * hdrMult,
    hdrMax,
  );
  setAscensionHDR(
    slot.secondaryMat.color,
    slot.secondaryRgb[0] * hdrMult,
    slot.secondaryRgb[1] * hdrMult,
    slot.secondaryRgb[2] * hdrMult,
    hdrMax,
  );

  slot.shadedMat.opacity = clamp(vis * 0.98, 0, 1);
  slot.primaryMat.opacity = clamp(vis * (ph.phaseIndex === 1 ? 0.95 : 0.85), 0, 1);
  slot.secondaryMat.opacity = clamp(vis * (ph.phaseIndex === 1 ? 0.90 : 0.78), 0, 1);
  slot.darkCoreMat.opacity = clamp(vis * 0.94, 0, 1);

  // 1. Dark-Core Collapse Sigil Ring (strictly grounded at y = 0.0)
  const collapseRing = slot.parts.collapseRing;
  if (collapseRing) {
    const ringScale = ph.phaseIndex === 0
      ? lerp(1.04, 0.68, ph.compress)
      : ph.phaseIndex === 1
        ? lerp(0.68, 1.16, ph.snapOvershoot)
        : lerp(1.16, 1.28, smoothstep(0, 1, ph.dissipate));
    collapseRing.position.set(0, 0, 0);
    collapseRing.scale.set(ringScale, 1.0, ringScale);
    collapseRing.rotation.y = u * 1.45;
  }

  const collapseFracture = slot.parts.collapseFracture;
  if (collapseFracture) {
    collapseFracture.rotation.y = -u * 3.8 - ph.snap * 1.6;
  }

  // 2. Central Soul-Ember Vortex Column
  const vortexCore = slot.parts.vortexCore;
  if (vortexCore) {
    let vXZ: number;
    let vY: number;
    let vPosY = 0.0;

    if (ph.phaseIndex === 0) {
      vXZ = lerp(1.12, 0.62, ph.compress);
      vY = lerp(0.28, 0.46, ph.compress);
    } else if (ph.phaseIndex === 1) {
      vXZ = lerp(0.62, 1.06, ph.snapOvershoot);
      vY = lerp(0.46, 1.18, ph.snapOvershoot);
    } else {
      const dis = smoothstep(0, 1, ph.dissipate);
      vXZ = lerp(1.06, 0.36, dis);
      vY = lerp(1.18, 1.36, dis);
      vPosY = dis * 0.88;
    }

    vortexCore.position.set(0, Math.max(0.0, vPosY), 0);
    vortexCore.scale.set(Math.max(0.12, vXZ), Math.max(0.12, vY), Math.max(0.12, vXZ));
    vortexCore.rotation.y = u * 4.2 + ph.snap * 2.8 + t * 0.15;
  }

  // 3. 20 Sculpted Obsidian-and-Gold Fractured Soul-Shards
  // Guaranteed NEVER to dip below y = 0.15 across every frame u in [0..1]
  const soulShards = slot.partLists.soulShards;
  if (soulShards) {
    for (let i = 0; i < soulShards.length; i++) {
      const shard = soulShards[i];
      const d = shard.userData as AsSoulShardData;

      const tightR = Math.max(0.32, d.initRadius * 0.42);
      const vortexR = lerp(0.46, 1.38, clamp(1 - d.heightTier / 4.8, 0, 1));
      const snapTargetY = clamp(d.heightTier * 1.04, 0.48, 4.40);

      let rad: number;
      let curY: number;
      let az: number;
      let sScale: number;
      let rawTumble: number;

      if (ph.phaseIndex === 0) {
        rad = lerp(d.initRadius, tightR, ph.compress);
        curY = lerp(d.compressY * 1.04, d.compressY, ph.compress)
          + Math.sin(t * 16 + d.spiralPhase) * 0.03 * ph.compress;
        az = d.spiralPhase + ph.compress * 0.72 * d.spinDir;
        sScale = d.baseScale * lerp(0.84, 0.96, ph.compress);
        rawTumble = ph.compress * 0.36;
      } else if (ph.phaseIndex === 1) {
        rad = lerp(tightR, vortexR, ph.snapOvershoot);
        curY = lerp(d.compressY, snapTargetY, ph.snapOvershoot);
        const swirlRate = 2.4 + (4.5 - d.heightTier) * 0.42;
        az = d.spiralPhase + (0.72 + ph.snap * swirlRate) * d.spinDir;
        sScale = d.baseScale * lerp(0.96, 1.08, ph.snap);
        rawTumble = 0.36 + ph.snap * d.tumbleSpeed;
      } else {
        const dis = ph.dissipate;
        const swirlRate = 2.4 + (4.5 - d.heightTier) * 0.42;
        rad = vortexR + dis * 0.68;
        curY = snapTargetY + easeOutExpo(dis) * 1.62;
        az = d.spiralPhase + (0.72 + swirlRate + dis * 2.2) * d.spinDir;
        sScale = d.baseScale * lerp(1.08, 0.36, smoothstep(0, 1, dis));
        rawTumble = 0.36 + d.tumbleSpeed * (1 + dis * 1.35);
      }

      // Clamp pivot height >= 0.25 and scale tilt smoothly by shard-scale clearance so lowest vertex stays >= 0.15
      const safeY = Math.max(0.25, curY);
      const minClearY = 0.46 * sScale;
      const tumbleAllowance = smoothstep(minClearY + 0.12, minClearY + 0.52, safeY);
      const maxLowTilt = 0.34;
      const rx = lerp(Math.sin(rawTumble + d.spiralPhase) * maxLowTilt, rawTumble, tumbleAllowance);
      const rz = lerp(
        Math.cos(rawTumble * 0.8 + d.spiralPhase) * maxLowTilt,
        rawTumble * 0.76 * d.spinDir,
        tumbleAllowance,
      );

      shard.position.set(Math.cos(az) * rad, safeY, Math.sin(az) * rad);
      shard.rotation.set(rx, -az + rawTumble * 0.55 * d.spinDir, rz);
      shard.scale.setScalar(Math.max(0.14, sScale));
    }
  }
}

// ============================================================================
// 3B. Trial-Triumph & Mastery-Burst Sculpted Builders & Animators
//     (Spliced into Section 3 of src/render/bossAscensionVfx.ts)
// ============================================================================

/** Clamps every vertex of a geometry so local y >= floorY (strict grounding invariant). */
function tmClampGeoMinY(geo: THREE.BufferGeometry, floorY = 0.0): THREE.BufferGeometry {
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    if (y < floorY) pos.setY(i, floorY);
  }
  pos.needsUpdate = true;
  return geo;
}

/**
 * Builds a sleek 8-fluted dark-sapphire/obsidian cathedral core spire (y = 0..yEnd).
 * Raised Gothic buttress ribs alternate with recessed concave flutes so interleaved HDR
 * gold & azure fin-blades tuck cleanly inside without ever forming an opaque outer blob.
 */
function tmBuildFlutedCoreSpireGeo(
  yEnd: number,
  baseR: number,
  tipR: number,
  flutes = 8,
  ySegs = 14,
): THREE.BufferGeometry {
  const cols = flutes * 2; // alternating rib crest and recessed flute trough
  const pos: number[] = [];
  const idx: number[] = [];

  for (let r = 0; r <= ySegs; r++) {
    const u = r / ySegs;
    const y = u * yEnd;
    // Gothic cathedral profile: flared octagonal plinth -> slender concave spire -> needle apex
    const plinthFlare = u < 0.1 ? 1.18 - 1.8 * u : 1.0;
    const crownPinch = 1 - 0.14 * Math.sin(u * Math.PI);
    const radius = lerp(baseR, tipR, Math.pow(u, 0.86)) * plinthFlare * crownPinch;
    const fluteDepth = lerp(0.18, 0.08, u);

    for (let s = 0; s < cols; s++) {
      // Shift by half-flute so dark ribs sit between fin-blade angles (k * TAU / flutes)
      const a = ((s + 0.5) / cols) * TAU;
      const isRib = s % 2 === 1;
      const rad = radius * (isRib ? 1.05 : 1.0 - fluteDepth);
      pos.push(Math.cos(a) * rad, Math.max(0.0, y), Math.sin(a) * rad);
    }
  }

  for (let r = 0; r < ySegs; r++) {
    const rowA = r * cols;
    const rowB = (r + 1) * cols;
    for (let s = 0; s < cols; s++) {
      const sn = (s + 1) % cols;
      idx.push(rowA + s, rowB + s, rowA + sn);
      idx.push(rowA + sn, rowB + s, rowB + sn);
    }
  }

  // Bottom cap (y = 0)
  const botCenter = pos.length / 3;
  pos.push(0, 0, 0);
  for (let s = 0; s < cols; s++) {
    const sn = (s + 1) % cols;
    idx.push(botCenter, s, sn);
  }

  // Top needle cap
  const topCenter = pos.length / 3;
  const lastRow = ySegs * cols;
  pos.push(0, yEnd + 0.08, 0);
  for (let s = 0; s < cols; s++) {
    const sn = (s + 1) % cols;
    idx.push(topCenter, lastRow + sn, lastRow + s);
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  indexed.setIndex(idx);
  const geo = indexed.toNonIndexed();
  indexed.dispose();
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a radial set of razor-sharp diamond-beveled Gothic cathedral fin-blades whose inner
 * roots tuck securely inside the dark-core spire while their outer beveled crests flare cleanly
 * between the dark obsidian-sapphire flutes.
 */
function tmBuildCathedralFinBladesGeo(
  yStart: number,
  yEnd: number,
  innerBaseR: number,
  outerBaseR: number,
  outerTipR: number,
  maxHalfThick: number,
  finCount: number,
  angleOffset: number,
  ySegs = 12,
): THREE.BufferGeometry {
  const pos: number[] = [];
  const idx: number[] = [];

  for (let f = 0; f < finCount; f++) {
    const a = angleOffset + (f / finCount) * TAU;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const tx = -sa;
    const tz = ca;
    const baseVert = pos.length / 3;

    for (let r = 0; r <= ySegs; r++) {
      const u = r / ySegs;
      const y = Math.max(0.0, lerp(yStart, yEnd, u));
      // Razor Gothic ogive blade contour with subtle upper lancet swell
      const envelope = Math.sin(Math.pow(u, 0.72) * Math.PI);
      const upperSwell = 1 + 0.24 * Math.exp(-Math.pow((u - 0.72) / 0.16, 2));
      const baseFlare = 1 + 0.26 * Math.exp(-Math.pow((u - 0.12) / 0.12, 2));

      const rIn = lerp(innerBaseR, 0.015, u);
      const rOutRaw = lerp(outerBaseR, outerTipR, Math.pow(u, 0.82)) * upperSwell * baseFlare;
      const rOut = lerp(rIn + 0.018, rOutRaw, clamp(0.14 + 0.96 * envelope, 0, 1));
      const rMid = lerp(rIn, rOut, 0.42);
      const ht = Math.max(0.003, maxHalfThick * (0.12 + 0.88 * envelope) * (1 - 0.48 * u));

      // 4-point diamond blade cross-section: outer razor, +tan shoulder, inner root, -tan shoulder
      pos.push(
        ca * rOut, y, sa * rOut,
        ca * rMid + tx * ht, y, sa * rMid + tz * ht,
        ca * rIn, y, sa * rIn,
        ca * rMid - tx * ht, y, sa * rMid - tz * ht,
      );
    }

    for (let r = 0; r < ySegs; r++) {
      const rowA = baseVert + r * 4;
      const rowB = baseVert + (r + 1) * 4;
      for (let s = 0; s < 4; s++) {
        const sn = (s + 1) % 4;
        idx.push(rowA + s, rowB + s, rowA + sn);
        idx.push(rowA + sn, rowB + s, rowB + sn);
      }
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

/**
 * Builds 4 symmetric sculpted Gothic cathedral flying buttress arches (y = 0..yTop)
 * rooting the cathedral spire to the arena floor with faceted beveled ribs and outer knees.
 */
function tmBuildCathedralButtressesGeo(
  rFoot: number,
  rAnchor: number,
  yTop: number,
  count: number,
  angleOffset: number,
  baseHex: number,
  rimHex: number,
): THREE.BufferGeometry {
  const pos: number[] = [];
  const idx: number[] = [];
  const segs = 12;

  // 6-vertex beveled hexagonal arch rib profile in (normalOut, binormalZ)
  const prof: readonly [number, number][] = [
    [1.0, 0.0],
    [0.45, 0.86],
    [-0.55, 0.68],
    [-0.95, 0.0],
    [-0.55, -0.68],
    [0.45, -0.86],
  ];
  const pLen = prof.length;

  const evalArch = (u: number): [number, number] => {
    // Grounded flared foot -> vertical pier rise -> pointed Gothic flying arch into spire waist
    const rad = lerp(rFoot, rAnchor, Math.pow(u, 1.38)) + 0.14 * Math.sin(u * Math.PI);
    const y = yTop * Math.pow(u, 0.78) + 0.12 * Math.sin(u * Math.PI);
    return [rad, Math.max(0.0, y)];
  };

  for (let b = 0; b < count; b++) {
    const a = angleOffset + (b / count) * TAU;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const tx = -sa;
    const tz = ca;
    const baseVert = pos.length / 3;

    for (let i = 0; i <= segs; i++) {
      const u = i / segs;
      const [cr, cy] = evalArch(u);
      const [nr, ny] = evalArch(Math.min(1, u + 0.025));
      const [pr, py] = evalArch(Math.max(0, u - 0.025));
      const dr = nr - pr;
      const dy = ny - py;
      const dLen = Math.hypot(dr, dy) || 1;
      // Outward normal in (radial, Y) plane: (+dy, -dr)
      const nRad = dy / dLen;
      const nY = -dr / dLen;

      // Flared footing at u=0, slender gothic rib mid-span, knee swell around u=0.35
      const footScale = u < 0.16 ? 1.48 - 3.0 * u : 1.0;
      const kneeSwell = 1 + 0.22 * Math.exp(-Math.pow((u - 0.34) / 0.14, 2));
      const halfDepth = lerp(0.095, 0.048, u) * footScale * kneeSwell;
      const halfWidth = lerp(0.088, 0.044, u) * footScale;

      for (let p = 0; p < pLen; p++) {
        const offN = prof[p][0] * halfDepth;
        const offB = prof[p][1] * halfWidth;
        const rPt = cr + nRad * offN;
        const yPt = i === 0 ? 0.0 : Math.max(0.0, cy + nY * offN);
        pos.push(ca * rPt + tx * offB, yPt, sa * rPt + tz * offB);
      }
    }

    for (let i = 0; i < segs; i++) {
      const rowA = baseVert + i * pLen;
      const rowB = baseVert + (i + 1) * pLen;
      for (let p = 0; p < pLen; p++) {
        const pn = (p + 1) % pLen;
        idx.push(rowA + p, rowB + p, rowA + pn);
        idx.push(rowA + pn, rowB + p, rowB + pn);
      }
    }

    // Cap bottom & top
    const botC = pos.length / 3;
    pos.push(ca * rFoot, 0.0, sa * rFoot);
    for (let p = 0; p < pLen; p++) {
      const pn = (p + 1) % pLen;
      idx.push(botC, baseVert + p, baseVert + pn);
    }
    const topC = pos.length / 3;
    const lastRow = baseVert + segs * pLen;
    pos.push(ca * rAnchor, yTop, sa * rAnchor);
    for (let p = 0; p < pLen; p++) {
      const pn = (p + 1) % pLen;
      idx.push(topC, lastRow + pn, lastRow + p);
    }
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  indexed.setIndex(idx);
  const geo = indexed.toNonIndexed();
  indexed.dispose();
  geo.computeVertexNormals();
  return bakeAscensionSculptedGeo(geo, baseHex, rimHex, {
    aoStrength: 0.30,
    rimStrength: 0.52,
    metallicSpec: 0.56,
  });
}

/**
 * Builds slim glowing cathedral tracery spines nested along the inner belly of the 4 flying buttresses.
 */
function tmBuildButtressTraceryGeo(
  rFoot: number,
  rAnchor: number,
  yTop: number,
  count: number,
  angleOffset: number,
): THREE.BufferGeometry {
  const pos: number[] = [];
  const idx: number[] = [];
  const segs = 10;

  for (let b = 0; b < count; b++) {
    const a = angleOffset + (b / count) * TAU;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const tx = -sa;
    const tz = ca;
    const baseVert = pos.length / 3;

    for (let i = 0; i <= segs; i++) {
      const u = i / segs;
      const rad = lerp(rFoot - 0.08, rAnchor + 0.02, Math.pow(u, 1.38)) + 0.10 * Math.sin(u * Math.PI);
      const y = Math.max(0.04, yTop * Math.pow(u, 0.80) + 0.07 * Math.sin(u * Math.PI));
      const taper = Math.sin(u * Math.PI);
      const h = 0.026 * (0.25 + 0.75 * taper);
      const w = 0.022 * (0.25 + 0.75 * taper);

      pos.push(
        ca * rad, y + h, sa * rad,
        ca * rad + tx * w, y, sa * rad + tz * w,
        ca * rad, Math.max(0.02, y - h), sa * rad,
        ca * rad - tx * w, y, sa * rad - tz * w,
      );
    }

    for (let i = 0; i < segs; i++) {
      const rowA = baseVert + i * 4;
      const rowB = baseVert + (i + 1) * 4;
      for (let s = 0; s < 4; s++) {
        const sn = (s + 1) % 4;
        idx.push(rowA + s, rowB + s, rowA + sn);
        idx.push(rowA + sn, rowB + s, rowB + sn);
      }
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

/**
 * Builds a crisp faceted crystal diamond star-finial or sunburst crystal spire pointing along +Y (y >= 0).
 */
function tmBuildCrystalSpikeGeo(
  length: number,
  rx: number,
  rz: number,
  sides = 6,
  shoulderU = 0.18,
): THREE.BufferGeometry {
  const rings: readonly [number, number, number][] = [
    [0.0, rx * 0.36, rz * 0.36],
    [length * shoulderU, rx, rz],
    [length * 0.56, rx * 0.76, rz * 0.72],
    [length * 0.84, rx * 0.34, rz * 0.30],
    [length, 0.006, 0.006],
  ];
  const pos: number[] = [];
  const idx: number[] = [];

  for (let r = 0; r < rings.length; r++) {
    const [y, crx, crz] = rings[r];
    for (let s = 0; s < sides; s++) {
      const a = (s / sides) * TAU;
      pos.push(Math.cos(a) * crx, Math.max(0.0, y), Math.sin(a) * crz);
    }
  }

  for (let r = 0; r < rings.length - 1; r++) {
    const rowA = r * sides;
    const rowB = (r + 1) * sides;
    for (let s = 0; s < sides; s++) {
      const sn = (s + 1) % sides;
      idx.push(rowA + s, rowB + s, rowA + sn);
      idx.push(rowA + sn, rowB + s, rowB + sn);
    }
  }

  const botC = pos.length / 3;
  pos.push(0, 0, 0);
  for (let s = 0; s < sides; s++) {
    const sn = (s + 1) % sides;
    idx.push(botC, s, sn);
  }
  const topC = pos.length / 3;
  const lastRow = (rings.length - 1) * sides;
  pos.push(0, length + 0.012, 0);
  for (let s = 0; s < sides; s++) {
    const sn = (s + 1) % sides;
    idx.push(topC, lastRow + sn, lastRow + s);
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  indexed.setIndex(idx);
  const geo = indexed.toNonIndexed();
  indexed.dispose();
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a dark obsidian-and-gold beveled cradle frame backing a sunburst crystal spike (y >= 0).
 */
function tmBuildSpikeBevelFrameGeo(
  length: number,
  rx: number,
  rz: number,
  baseHex: number,
  rimHex: number,
): THREE.BufferGeometry {
  const rings: LoftRing[] = [
    { y: 0.0, rx: rx * 0.72, rz: rz * 0.68, backCrest: 0.03, sideFlare: 0.25 },
    { y: length * 0.22, rx: rx * 1.18, rz: rz * 0.92, zOff: -rz * 0.34, backCrest: 0.06, sideFlare: 0.38 },
    { y: length * 0.64, rx: rx * 0.72, rz: rz * 0.56, zOff: -rz * 0.42, backCrest: 0.05, sideFlare: 0.28 },
    { y: length, rx: 0.012, rz: 0.012, zOff: -rz * 0.24 },
  ];
  return buildAscensionLoftGeo(rings, 6, baseHex, rimHex, {
    aoStrength: 0.30,
    metallicSpec: 0.58,
  });
}

// ----------------------------------------------------------------------------
// 3.3 Trial-Triumph Builder & Animator (`trial_triumph`)
// ----------------------------------------------------------------------------

function buildTrialTriumphSlot(ctx: AscensionBuildCtx): void {
  // 1. Soaring Fluted Gold-and-Azure Cathedral Light-Spire (`cathedralSpire`)
  const cathedralSpire = new THREE.Group();
  cathedralSpire.name = 'cathedralSpire';
  ctx.root.add(cathedralSpire);
  ctx.parts.cathedralSpire = cathedralSpire;

  // Sleek 8-fluted dark-sapphire/obsidian inner core spire (y = 0.0..4.6, r = 0.34 -> 0.03)
  const coreSpireGeo = ctx.trackGeo(tmBuildFlutedCoreSpireGeo(4.6, 0.34, 0.03, 8, 14));
  const coreSpireMesh = new THREE.Mesh(coreSpireGeo, ctx.darkCoreMat);
  coreSpireMesh.name = 'cathedralCoreSpire';
  cathedralSpire.add(coreSpireMesh);

  // 4 Blazing Gold cathedral fin-blades interleaved at 0, 90, 180, 270 deg (tucked inside dark core)
  const goldFinsGeo = ctx.trackGeo(
    tmBuildCathedralFinBladesGeo(0.06, 4.55, 0.21, 0.54, 0.052, 0.034, 4, 0, 12),
  );
  const goldFinsMesh = new THREE.Mesh(goldFinsGeo, ctx.primaryMat);
  goldFinsMesh.name = 'cathedralGoldFins';
  cathedralSpire.add(goldFinsMesh);

  // 4 Luminous Azure cathedral fin-blades interleaved at 45, 135, 225, 315 deg
  const azureFinsGeo = ctx.trackGeo(
    tmBuildCathedralFinBladesGeo(0.14, 4.18, 0.20, 0.46, 0.046, 0.030, 4, TAU / 8, 12),
  );
  const azureFinsMesh = new THREE.Mesh(azureFinsGeo, ctx.secondaryMat);
  azureFinsMesh.name = 'cathedralAzureFins';
  cathedralSpire.add(azureFinsMesh);

  // Sculpted gilded-obsidian spire plinth collar & upper crown collar
  const plinthRings: LoftRing[] = [
    { y: 0.0, rx: 0.56, rz: 0.56, sideFlare: 0.14 },
    { y: 0.14, rx: 0.48, rz: 0.48, sideFlare: 0.18 },
    { y: 0.32, rx: 0.38, rz: 0.38, sideFlare: 0.10 },
    { y: 0.46, rx: 0.31, rz: 0.31 },
  ];
  const plinthGeo = ctx.trackGeo(
    buildAscensionLoftGeo(plinthRings, 8, 0x1a223b, 0xefc458, {
      aoStrength: 0.28,
      metallicSpec: 0.58,
    }),
  );
  const plinthMesh = new THREE.Mesh(plinthGeo, ctx.shadedMat);
  plinthMesh.name = 'cathedralPlinth';
  cathedralSpire.add(plinthMesh);

  // Crown finial diamond perched at spire apex (y = 4.46..4.86)
  const apexFinialGeo = ctx.trackGeo(tmBuildCrystalSpikeGeo(0.40, 0.075, 0.075, 6, 0.28));
  const apexFinial = new THREE.Mesh(apexFinialGeo, ctx.primaryMat);
  apexFinial.position.y = 4.46;
  cathedralSpire.add(apexFinial);

  // 4 Sculpted gilded-obsidian cathedral arch flying buttresses (y = 0.0..1.45)
  const buttressGeo = ctx.trackGeo(
    tmBuildCathedralButtressesGeo(1.24, 0.28, 1.45, 4, TAU / 8, 0x1d2542, 0xecc050),
  );
  const buttressMesh = new THREE.Mesh(buttressGeo, ctx.shadedMat);
  buttressMesh.name = 'cathedralButtresses';
  cathedralSpire.add(buttressMesh);

  // Inner azure cathedral tracery ribs beneath the 4 flying buttress arches
  const traceryGeo = ctx.trackGeo(tmBuildButtressTraceryGeo(1.24, 0.28, 1.42, 4, TAU / 8));
  const traceryMesh = new THREE.Mesh(traceryGeo, ctx.secondaryMat);
  traceryMesh.name = 'cathedralButtressTracery';
  cathedralSpire.add(traceryMesh);

  // Grounded octagonal cathedral floor medallion linking the 4 buttress piers (y >= 0.01)
  const floorSealGeo = ctx.trackGeo(
    buildAscensionRingGeo(0.54, 1.30, 0.06, 8, {
      crestFreq: 8,
      crestAmp: 0.04,
      shade: { baseHex: 0x192038, rimHex: 0xe6b94e, metallicSpec: 0.52 },
    }),
  );
  const floorSeal = new THREE.Mesh(floorSealGeo, ctx.shadedMat);
  floorSeal.position.y = 0.008;
  cathedralSpire.add(floorSeal);

  // 2. EXACTLY 3 Concentric Counter-Rotating Laurel / Starlight Sigil Rings (`sigilRings`)
  const sigilRings: THREE.Object3D[] = [];
  ctx.partLists.sigilRings = sigilRings;

  // Ring 0: Outer Floor Laurel Ring (r = 1.95..2.30, y = 0.015)
  const ring0 = new THREE.Group();
  ring0.name = 'triumphRingOuterLaurel';
  ring0.position.y = 0.015;
  ctx.root.add(ring0);
  sigilRings.push(ring0);

  const ring0BodyGeo = ctx.trackGeo(
    buildAscensionRingGeo(1.95, 2.30, 0.105, 36, {
      crestFreq: 12,
      crestAmp: 0.04,
      shade: { baseHex: 0x1a2138, rimHex: 0xf0c558, metallicSpec: 0.56 },
    }),
  );
  ring0.add(new THREE.Mesh(ring0BodyGeo, ctx.shadedMat));

  const ring0DarkInnerGeo = ctx.trackGeo(buildAscensionRingGeo(1.85, 1.97, 0.048, 32));
  ring0.add(new THREE.Mesh(ring0DarkInnerGeo, ctx.darkCoreMat));

  const ring0GoldTrimGeo = ctx.trackGeo(
    buildAscensionRingGeo(2.26, 2.36, 0.068, 36, { crestFreq: 12, crestAmp: 0.045 }),
  );
  ring0.add(new THREE.Mesh(ring0GoldTrimGeo, ctx.primaryMat));

  // 12 Gilded laurel/chevron leaves sweeping around Ring 0 + 12 azure star-pips
  const laurelLeafGeo = ctx.trackGeo(
    buildAscensionChevronGeo(0.38, 0.21, 0.078, {
      baseHex: 0xd4a438,
      rimHex: 0xfff0b0,
      metallicSpec: 0.68,
    }),
  );
  const starPipGeo = ctx.trackGeo(tmBuildCrystalSpikeGeo(0.11, 0.042, 0.042, 4, 0.35));
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU;
    const leaf = new THREE.Mesh(laurelLeafGeo, ctx.shadedMat);
    leaf.position.set(Math.cos(a) * 2.13, 0.042, Math.sin(a) * 2.13);
    // Angled tangentially outward like a sculpted triumphal laurel wreath
    leaf.rotation.y = -a + 0.42;
    ring0.add(leaf);

    const pipA = a + TAU / 24;
    const pip = new THREE.Mesh(starPipGeo, ctx.secondaryMat);
    pip.position.set(Math.cos(pipA) * 2.02, 0.036, Math.sin(pipA) * 2.02);
    ring0.add(pip);
  }

  // Ring 1: Mid Floating Starlight Ring (r = 1.38..1.62, y = 1.35)
  const ring1 = new THREE.Group();
  ring1.name = 'triumphRingMidStarlight';
  ring1.position.y = 1.35;
  ctx.root.add(ring1);
  sigilRings.push(ring1);

  const ring1DarkBezelGeo = ctx.trackGeo(
    buildAscensionRingGeo(1.36, 1.63, 0.088, 32, { crestFreq: 8, crestAmp: 0.035 }),
  );
  ring1.add(new THREE.Mesh(ring1DarkBezelGeo, ctx.darkCoreMat));

  const ring1SapphireGeo = ctx.trackGeo(
    buildAscensionRingGeo(1.40, 1.56, 0.108, 32, {
      crestFreq: 8,
      crestAmp: 0.03,
      shade: { baseHex: 0x1c2f50, rimHex: 0x72d8ff, metallicSpec: 0.58 },
    }),
  );
  ring1.add(new THREE.Mesh(ring1SapphireGeo, ctx.shadedMat));

  const ring1AzureHaloGeo = ctx.trackGeo(
    buildAscensionRingGeo(1.56, 1.66, 0.072, 32, { crestFreq: 8, crestAmp: 0.055 }),
  );
  ring1.add(new THREE.Mesh(ring1AzureHaloGeo, ctx.secondaryMat));

  // 8 Diamond star-finials studded symmetrically around Ring 1
  const midFinialGeo = ctx.trackGeo(tmBuildCrystalSpikeGeo(0.28, 0.068, 0.068, 4, 0.34));
  const midFinialCollarGeo = ctx.trackGeo(
    buildAscensionLoftGeo(
      [
        { y: 0.0, rx: 0.085, rz: 0.085 },
        { y: 0.075, rx: 0.064, rz: 0.064 },
      ],
      4,
      0x18223a,
      0xeec458,
      { aoStrength: 0.22, metallicSpec: 0.62 },
    ),
  );
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    const cx = Math.cos(a) * 1.50;
    const cz = Math.sin(a) * 1.50;
    const collar = new THREE.Mesh(midFinialCollarGeo, ctx.shadedMat);
    collar.position.set(cx, 0.03, cz);
    collar.rotation.y = -a;
    ring1.add(collar);

    const star = new THREE.Mesh(midFinialGeo, i % 2 === 0 ? ctx.secondaryMat : ctx.primaryMat);
    star.position.set(cx, 0.05, cz);
    star.rotation.y = -a;
    ring1.add(star);
  }

  // Ring 2: Upper Cathedral Halo Crown (r = 0.85..1.06, y = 2.85)
  const ring2 = new THREE.Group();
  ring2.name = 'triumphRingUpperCrown';
  ring2.position.y = 2.85;
  ctx.root.add(ring2);
  sigilRings.push(ring2);

  const ring2DarkGeo = ctx.trackGeo(buildAscensionRingGeo(0.81, 0.90, 0.055, 24));
  ring2.add(new THREE.Mesh(ring2DarkGeo, ctx.darkCoreMat));

  const ring2GildedGeo = ctx.trackGeo(
    buildAscensionRingGeo(0.85, 1.06, 0.095, 24, {
      crestFreq: 6,
      crestAmp: 0.05,
      shade: { baseHex: 0xc5952e, rimHex: 0xffec9e, metallicSpec: 0.66 },
    }),
  );
  ring2.add(new THREE.Mesh(ring2GildedGeo, ctx.shadedMat));

  const ring2GoldEdgeGeo = ctx.trackGeo(
    buildAscensionRingGeo(1.02, 1.11, 0.072, 24, { crestFreq: 6, crestAmp: 0.06 }),
  );
  ring2.add(new THREE.Mesh(ring2GoldEdgeGeo, ctx.primaryMat));

  // 6 Curved upward gilded laurel horns via buildCurvedHornGeo + 6 azure jewel lancets
  const goldBaseLin = srgbHexToLinear(0xd09f34);
  const goldRimLin = srgbHexToLinear(0xfff2b8);
  const rawHornGeo = buildCurvedHornGeo(0.46, 0.052, 0.16, 0.08, 0.0, 8, 5, goldBaseLin, goldRimLin);
  tmClampGeoMinY(rawHornGeo, 0.0);
  const crownHornGeo = ctx.trackGeo(
    bakeAscensionSculptedGeo(rawHornGeo, 0xd09f34, 0xfff2b8, {
      aoStrength: 0.20,
      metallicSpec: 0.68,
    }),
  );
  const crownLancetGeo = ctx.trackGeo(tmBuildCrystalSpikeGeo(0.24, 0.042, 0.042, 4, 0.28));

  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU;
    const horn = new THREE.Mesh(crownHornGeo, ctx.shadedMat);
    horn.position.set(Math.cos(a) * 0.97, 0.055, Math.sin(a) * 0.97);
    // Point horn's outward +X sweep radially outward along (cos a, 0, sin a)
    horn.rotation.y = -a;
    ring2.add(horn);

    const la = a + TAU / 12;
    const lancet = new THREE.Mesh(crownLancetGeo, ctx.secondaryMat);
    lancet.position.set(Math.cos(la) * 0.95, 0.06, Math.sin(la) * 0.95);
    ring2.add(lancet);
  }

  // 3. Rising Azure-Gold Celebration Ribbons (`triumphHelix`) weaving through all 3 rings
  const triumphHelix = new THREE.Group();
  triumphHelix.name = 'triumphHelix';
  ctx.root.add(triumphHelix);
  ctx.parts.triumphHelix = triumphHelix;

  const goldHelixGeo = ctx.trackGeo(
    buildAscensionHelixGeo(1.66, 0.56, 0.12, 4.20, 2.15, 0.135, 0.052, 44, 0),
  );
  triumphHelix.add(new THREE.Mesh(goldHelixGeo, ctx.primaryMat));

  const azureHelixGeo = ctx.trackGeo(
    buildAscensionHelixGeo(1.66, 0.56, 0.12, 4.20, 2.15, 0.128, 0.048, 44, Math.PI),
  );
  triumphHelix.add(new THREE.Mesh(azureHelixGeo, ctx.secondaryMat));

  // Slim dark-sapphire shadow backing helix for crisp edge contrast
  const darkHelixGeo = ctx.trackGeo(
    buildAscensionHelixGeo(1.61, 0.52, 0.12, 4.14, 2.15, 0.082, 0.034, 38, Math.PI * 0.5),
  );
  triumphHelix.add(new THREE.Mesh(darkHelixGeo, ctx.darkCoreMat));
}

function animateTrialTriumph(slot: AscensionSlot, u: number, t: number): void {
  const phase = evalAscensionPhase(u);
  const cathedralSpire = slot.parts.cathedralSpire;
  const triumphHelix = slot.parts.triumphHelix;
  const sigilRings = slot.partLists.sigilRings;

  const pRgb = slot.primaryRgb;
  const sRgb = slot.secondaryRgb;

  // Deep dark-sapphire obsidian core tint (zero allocation)
  slot.darkCoreMat.color.setRGB(0.032, 0.044, 0.105);

  if (phase.phaseIndex === 0) {
    // Anticipation Compression (0.00..0.22): coaxial draw-down & tight spire coil, HDR <= 1.48
    const c = phase.compress;
    const hdrCap = 1.48;
    const hdrGain = lerp(0.62, 0.84, c);
    setAscensionHDR(slot.primaryMat.color, pRgb[0] * hdrGain, pRgb[1] * hdrGain, pRgb[2] * hdrGain, hdrCap);
    setAscensionHDR(slot.secondaryMat.color, sRgb[0] * hdrGain, sRgb[1] * hdrGain, sRgb[2] * hdrGain, hdrCap);

    if (cathedralSpire) {
      cathedralSpire.position.y = 0.0;
      const spireXZ = lerp(0.88, 0.74, c);
      const spireY = lerp(0.42, 0.28, c);
      cathedralSpire.scale.set(spireXZ, spireY, spireXZ);
      cathedralSpire.rotation.y = c * 0.22;
    }

    if (sigilRings && sigilRings.length >= 3) {
      const r0 = sigilRings[0];
      const r1 = sigilRings[1];
      const r2 = sigilRings[2];

      r0.position.y = 0.015;
      r0.scale.setScalar(lerp(1.04, 0.84, c));
      r0.rotation.y = c * 0.35;

      r1.position.y = lerp(0.66, 0.38, c);
      r1.scale.setScalar(lerp(0.96, 0.76, c));
      r1.rotation.y = -c * 0.48;

      r2.position.y = lerp(1.22, 0.72, c);
      r2.scale.setScalar(lerp(0.90, 0.70, c));
      r2.rotation.y = c * 0.56;
    }

    if (triumphHelix) {
      triumphHelix.position.y = 0.0;
      const hx = lerp(0.88, 0.72, c);
      triumphHelix.scale.set(hx, lerp(0.38, 0.26, c), hx);
      triumphHelix.rotation.y = c * 0.55;
    }

    slot.shadedMat.opacity = phase.visibility;
    slot.darkCoreMat.opacity = 0.94 * phase.visibility;
    slot.primaryMat.opacity = 0.88 * phase.visibility;
    slot.secondaryMat.opacity = 0.82 * phase.visibility;
    return;
  }

  if (phase.phaseIndex === 1) {
    // Explosive Snap Expansion (0.22..0.58): cathedral spire rockets skyward, 3 rings elevate & counter-rotate
    const s = phase.snap;
    const ov = phase.snapOvershoot;
    const flash = 1.0 + 0.14 * Math.sin(clamp((u - 0.22) / 0.36, 0, 1) * Math.PI);
    setAscensionHDR(slot.primaryMat.color, pRgb[0] * flash, pRgb[1] * flash, pRgb[2] * flash, ASCENSION_MAX_HDR);
    setAscensionHDR(slot.secondaryMat.color, sRgb[0] * flash, sRgb[1] * flash, sRgb[2] * flash, ASCENSION_MAX_HDR);

    if (cathedralSpire) {
      cathedralSpire.position.y = 0.0;
      const spireXZ = lerp(0.74, 1.03, s);
      const spireY = lerp(0.28, 1.15, ov);
      cathedralSpire.scale.set(spireXZ, Math.max(0.25, spireY), spireXZ);
      cathedralSpire.rotation.y = 0.22 + s * 0.62;
    }

    if (sigilRings && sigilRings.length >= 3) {
      const r0 = sigilRings[0];
      const r1 = sigilRings[1];
      const r2 = sigilRings[2];
      const spinPhase = (u - 0.22) / 0.36;

      r0.position.y = 0.015;
      r0.scale.setScalar(lerp(0.84, 1.04, ov));
      r0.rotation.y = 0.35 + spinPhase * 1.65;

      r1.position.y = Math.max(0.35, lerp(0.38, 1.35, ov));
      r1.scale.setScalar(lerp(0.76, 1.03, ov));
      r1.rotation.y = -0.48 - spinPhase * 2.35;

      r2.position.y = Math.max(0.70, lerp(0.72, 2.85, ov));
      r2.scale.setScalar(lerp(0.70, 1.04, ov));
      r2.rotation.y = 0.56 + spinPhase * 2.95;
    }

    if (triumphHelix) {
      triumphHelix.position.y = 0.0;
      const hx = lerp(0.72, 1.02, ov);
      const hy = lerp(0.26, 1.06, ov);
      triumphHelix.scale.set(hx, Math.max(0.25, hy), hx);
      triumphHelix.rotation.y = 0.55 + s * 3.1 + Math.sin(t * 2.4) * 0.04;
    }

    slot.shadedMat.opacity = 1.0;
    slot.darkCoreMat.opacity = 0.94;
    slot.primaryMat.opacity = 0.95;
    slot.secondaryMat.opacity = 0.90;
    return;
  }

  // Weighted Skyward Dissipation (0.58..1.00): buoyant ascent & graceful dissolve
  const d = phase.dissipate;
  const smoothD = smoothstep(0, 1, d);
  const fadeHdr = lerp(1.0, 0.58, smoothD);
  setAscensionHDR(slot.primaryMat.color, pRgb[0] * fadeHdr, pRgb[1] * fadeHdr, pRgb[2] * fadeHdr, ASCENSION_MAX_HDR);
  setAscensionHDR(slot.secondaryMat.color, sRgb[0] * fadeHdr, sRgb[1] * fadeHdr, sRgb[2] * fadeHdr, ASCENSION_MAX_HDR);

  if (cathedralSpire) {
    cathedralSpire.position.y = lerp(0.0, 0.52, smoothD);
    const spireXZ = lerp(1.03, 0.72, smoothD);
    const spireY = lerp(1.15, 1.28, smoothD);
    cathedralSpire.scale.set(spireXZ, spireY, spireXZ);
    cathedralSpire.rotation.y = 0.84 + smoothD * 0.58;
  }

  if (sigilRings && sigilRings.length >= 3) {
    const r0 = sigilRings[0];
    const r1 = sigilRings[1];
    const r2 = sigilRings[2];

    r0.position.y = lerp(0.015, 0.56, smoothD);
    r0.scale.setScalar(lerp(1.04, 1.18, smoothD));
    r0.rotation.y = 2.00 + d * 1.15;

    r1.position.y = lerp(1.35, 2.38, smoothD);
    r1.scale.setScalar(lerp(1.03, 1.16, smoothD));
    r1.rotation.y = -2.83 - d * 1.55;

    r2.position.y = lerp(2.85, 4.18, smoothD);
    r2.scale.setScalar(lerp(1.04, 1.18, smoothD));
    r2.rotation.y = 3.51 + d * 1.90;
  }

  if (triumphHelix) {
    triumphHelix.position.y = lerp(0.0, 0.88, smoothD);
    const hx = lerp(1.02, 1.14, smoothD);
    triumphHelix.scale.set(hx, lerp(1.06, 1.22, smoothD), hx);
    triumphHelix.rotation.y = 3.65 + d * 2.25;
  }

  const vis = phase.visibility;
  slot.shadedMat.opacity = vis;
  slot.darkCoreMat.opacity = 0.94 * vis;
  slot.primaryMat.opacity = 0.94 * vis;
  slot.secondaryMat.opacity = 0.88 * vis;
}

// ----------------------------------------------------------------------------
// 3.4 Mastery-Burst Builder & Animator (`mastery_burst`)
// ----------------------------------------------------------------------------

function buildMasteryBurstSlot(ctx: AscensionBuildCtx): void {
  // 1. Crisp Faceted Crystal Sunburst Crown (`sunburstCrown`, chest/head height y = 1.15..2.35)
  const sunburstCrown = new THREE.Group();
  sunburstCrown.name = 'sunburstCrown';
  sunburstCrown.position.y = 1.65;
  ctx.root.add(sunburstCrown);
  ctx.parts.sunburstCrown = sunburstCrown;

  // Beveled obsidian-gold crown ring with dark-core inner collar and cyan/gold filigree trims
  const crownDarkGeo = ctx.trackGeo(buildAscensionRingGeo(0.45, 0.55, 0.056, 24));
  sunburstCrown.add(new THREE.Mesh(crownDarkGeo, ctx.darkCoreMat));

  const crownBevelGeo = ctx.trackGeo(
    buildAscensionRingGeo(0.49, 0.70, 0.106, 16, {
      crestFreq: 8,
      crestAmp: 0.06,
      shade: { baseHex: 0x1b2036, rimHex: 0xf2c85b, metallicSpec: 0.64 },
    }),
  );
  sunburstCrown.add(new THREE.Mesh(crownBevelGeo, ctx.shadedMat));

  const crownCyanTrimGeo = ctx.trackGeo(
    buildAscensionRingGeo(0.48, 0.53, 0.062, 16, { crestFreq: 8, crestAmp: 0.045 }),
  );
  sunburstCrown.add(new THREE.Mesh(crownCyanTrimGeo, ctx.primaryMat));

  const crownGoldTrimGeo = ctx.trackGeo(
    buildAscensionRingGeo(0.67, 0.73, 0.058, 16, { crestFreq: 8, crestAmp: 0.065 }),
  );
  sunburstCrown.add(new THREE.Mesh(crownGoldTrimGeo, ctx.secondaryMat));

  // 8 Radially splayed sculpted dark-obsidian & radiant cyan/gold crystal sunburst spikes
  const sunburstSpikes: THREE.Object3D[] = [];
  ctx.partLists.sunburstSpikes = sunburstSpikes;

  const tallCyanGeo = ctx.trackGeo(tmBuildCrystalSpikeGeo(0.78, 0.102, 0.082, 6, 0.18));
  const tallFrameGeo = ctx.trackGeo(tmBuildSpikeBevelFrameGeo(0.56, 0.118, 0.095, 0x171d30, 0x6ae6ff));
  const tallDarkCoreGeo = ctx.trackGeo(tmBuildCrystalSpikeGeo(0.46, 0.056, 0.048, 4, 0.22));

  const goldRayGeo = ctx.trackGeo(tmBuildCrystalSpikeGeo(0.58, 0.092, 0.072, 4, 0.22));
  const goldFrameGeo = ctx.trackGeo(tmBuildSpikeBevelFrameGeo(0.42, 0.106, 0.084, 0x1a1c2c, 0xf2c656));
  const goldDarkCoreGeo = ctx.trackGeo(tmBuildCrystalSpikeGeo(0.34, 0.048, 0.042, 4, 0.24));

  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    const isCyanSpire = i % 2 === 0;
    const spikePivot = new THREE.Group();
    spikePivot.name = `sunburstSpike_${i}`;
    // YXZ order: rotation.y aims local +Z radially outward, rotation.x tilts +Y spire outward cleanly
    spikePivot.rotation.order = 'YXZ';
    spikePivot.position.set(Math.sin(a) * 0.60, 0.045, Math.cos(a) * 0.60);
    spikePivot.rotation.y = a;

    const crystalMesh = new THREE.Mesh(
      isCyanSpire ? tallCyanGeo : goldRayGeo,
      isCyanSpire ? ctx.primaryMat : ctx.secondaryMat,
    );
    spikePivot.add(crystalMesh);

    const frameMesh = new THREE.Mesh(
      isCyanSpire ? tallFrameGeo : goldFrameGeo,
      ctx.shadedMat,
    );
    spikePivot.add(frameMesh);

    const coreMesh = new THREE.Mesh(
      isCyanSpire ? tallDarkCoreGeo : goldDarkCoreGeo,
      ctx.darkCoreMat,
    );
    coreMesh.position.z = -0.028;
    spikePivot.add(coreMesh);

    sunburstCrown.add(spikePivot);
    sunburstSpikes.push(spikePivot);
  }

  // 2. Double-Helix Rising Energy Ribbons (`doubleHelix`, y = 0.06..3.25)
  const doubleHelix = new THREE.Group();
  doubleHelix.name = 'doubleHelix';
  ctx.root.add(doubleHelix);
  ctx.parts.doubleHelix = doubleHelix;

  // Cyan-azure helix (phaseOffset = 0) — widened to rBottom 1.18 -> rTop 0.84 for unobstructed sunburst silhouette
  const cyanHelixGeo = ctx.trackGeo(
    buildAscensionHelixGeo(1.18, 0.84, 0.06, 3.25, 2.25, 0.132, 0.052, 44, 0),
  );
  doubleHelix.add(new THREE.Mesh(cyanHelixGeo, ctx.primaryMat));

  // Burnished molten-gold counter-phased helix (phaseOffset = Math.PI)
  const goldHelixGeo = ctx.trackGeo(
    buildAscensionHelixGeo(1.18, 0.84, 0.06, 3.25, 2.25, 0.128, 0.050, 44, Math.PI),
  );
  doubleHelix.add(new THREE.Mesh(goldHelixGeo, ctx.secondaryMat));

  // Slim dark-core shadow helix ribbon for razor-sharp contrast
  const shadowHelixGeo = ctx.trackGeo(
    buildAscensionHelixGeo(1.12, 0.79, 0.06, 3.20, 2.25, 0.084, 0.036, 40, Math.PI * 0.5),
  );
  doubleHelix.add(new THREE.Mesh(shadowHelixGeo, ctx.darkCoreMat));

  // 3. Grounded Hexagonal Awakening Star Floor Sigil (`baseSigil`, y >= 0.01)
  const baseSigil = new THREE.Group();
  baseSigil.name = 'baseSigil';
  baseSigil.position.y = 0.01;
  ctx.root.add(baseSigil);
  ctx.parts.baseSigil = baseSigil;

  // Beveled hexagonal obsidian-gold floor sigil ring (r = 1.05..1.55)
  const hexRingGeo = ctx.trackGeo(
    buildAscensionRingGeo(1.05, 1.55, 0.095, 6, {
      crestFreq: 6,
      crestAmp: 0.05,
      shade: { baseHex: 0x1a2036, rimHex: 0xefc356, metallicSpec: 0.60 },
    }),
  );
  baseSigil.add(new THREE.Mesh(hexRingGeo, ctx.shadedMat));

  const hexCyanInnerGeo = ctx.trackGeo(buildAscensionRingGeo(0.98, 1.08, 0.062, 6));
  baseSigil.add(new THREE.Mesh(hexCyanInnerGeo, ctx.primaryMat));

  const hexGoldOuterGeo = ctx.trackGeo(buildAscensionRingGeo(1.51, 1.60, 0.058, 6));
  baseSigil.add(new THREE.Mesh(hexGoldOuterGeo, ctx.secondaryMat));

  // Central dark-core hex medallion (y = 0.012) framed by a slender gold hex bezel
  const medallionRings: LoftRing[] = [
    { y: 0.002, rx: 0.60, rz: 0.60 },
    { y: 0.028, rx: 0.52, rz: 0.52 },
    { y: 0.046, rx: 0.24, rz: 0.24 },
  ];
  const medallionGeo = ctx.trackGeo(
    buildAscensionLoftGeo(medallionRings, 6, 0x101324, 0x456090, {
      bakeColor: false,
    }),
  );
  const medallionMesh = new THREE.Mesh(medallionGeo, ctx.darkCoreMat);
  medallionMesh.position.y = 0.002;
  baseSigil.add(medallionMesh);

  const medallionBezelGeo = ctx.trackGeo(buildAscensionRingGeo(0.54, 0.63, 0.054, 6));
  baseSigil.add(new THREE.Mesh(medallionBezelGeo, ctx.secondaryMat));

  // 6 Outward starlight chevrons at the hexagonal vertices
  const hexChevronGeo = ctx.trackGeo(
    buildAscensionChevronGeo(0.42, 0.24, 0.076, {
      baseHex: 0xcfa03a,
      rimHex: 0xffeba0,
      metallicSpec: 0.66,
    }),
  );
  const hexTipGeo = ctx.trackGeo(buildAscensionChevronGeo(0.24, 0.11, 0.084));
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU;
    const chev = new THREE.Mesh(hexChevronGeo, ctx.shadedMat);
    chev.position.set(Math.cos(a) * 1.62, 0.008, Math.sin(a) * 1.62);
    chev.rotation.y = -a;
    baseSigil.add(chev);

    const tip = new THREE.Mesh(hexTipGeo, ctx.primaryMat);
    tip.position.set(Math.cos(a) * 1.72, 0.012, Math.sin(a) * 1.72);
    tip.rotation.y = -a;
    baseSigil.add(tip);
  }
}

function animateMasteryBurst(slot: AscensionSlot, u: number, t: number): void {
  const phase = evalAscensionPhase(u);
  const sunburstCrown = slot.parts.sunburstCrown;
  const doubleHelix = slot.parts.doubleHelix;
  const baseSigil = slot.parts.baseSigil;
  const sunburstSpikes = slot.partLists.sunburstSpikes;

  const pRgb = slot.primaryRgb;
  const sRgb = slot.secondaryRgb;

  // Rich dark obsidian-indigo core tint (zero allocation)
  slot.darkCoreMat.color.setRGB(0.038, 0.032, 0.082);

  if (phase.phaseIndex === 0) {
    // Anticipation Compression (0.00..0.22): hex sigil tightens, crown coils near waist, HDR <= 1.48
    const c = phase.compress;
    const hdrCap = 1.48;
    const hdrGain = lerp(0.62, 0.84, c);
    setAscensionHDR(slot.primaryMat.color, pRgb[0] * hdrGain, pRgb[1] * hdrGain, pRgb[2] * hdrGain, hdrCap);
    setAscensionHDR(slot.secondaryMat.color, sRgb[0] * hdrGain, sRgb[1] * hdrGain, sRgb[2] * hdrGain, hdrCap);

    if (baseSigil) {
      baseSigil.position.y = 0.01;
      baseSigil.scale.setScalar(lerp(1.02, 0.78, c));
      baseSigil.rotation.y = -c * 0.34;
    }

    if (sunburstCrown) {
      sunburstCrown.position.y = lerp(1.16, 0.95, c);
      sunburstCrown.scale.setScalar(lerp(0.62, 0.45, c));
      sunburstCrown.rotation.y = c * 0.45;
    }

    if (sunburstSpikes) {
      for (let i = 0; i < sunburstSpikes.length; i++) {
        const sp = sunburstSpikes[i];
        sp.rotation.x = lerp(0.36, 0.18, c);
        const sy = lerp(0.68, 0.52, c);
        sp.scale.set(0.88, sy, 0.88);
      }
    }

    if (doubleHelix) {
      doubleHelix.position.y = 0.0;
      const hx = lerp(0.95, 0.72, c);
      doubleHelix.scale.set(hx, lerp(0.52, 0.36, c), hx);
      doubleHelix.rotation.y = c * 0.75;
    }

    slot.shadedMat.opacity = phase.visibility;
    slot.darkCoreMat.opacity = 0.94 * phase.visibility;
    slot.primaryMat.opacity = 0.88 * phase.visibility;
    slot.secondaryMat.opacity = 0.84 * phase.visibility;
    return;
  }

  if (phase.phaseIndex === 1) {
    // Explosive Snap Expansion (0.22..0.58): sunburst crystal flare + double-helix skyward climb
    const s = phase.snap;
    const ov = phase.snapOvershoot;
    const snapNorm = clamp((u - 0.22) / 0.36, 0, 1);
    const flash = 1.0 + 0.15 * Math.sin(snapNorm * Math.PI);
    setAscensionHDR(slot.primaryMat.color, pRgb[0] * flash, pRgb[1] * flash, pRgb[2] * flash, ASCENSION_MAX_HDR);
    setAscensionHDR(slot.secondaryMat.color, sRgb[0] * flash, sRgb[1] * flash, sRgb[2] * flash, ASCENSION_MAX_HDR);

    if (baseSigil) {
      baseSigil.position.y = 0.01;
      baseSigil.scale.setScalar(lerp(0.78, 1.08, ov));
      baseSigil.rotation.y = -0.34 - snapNorm * 1.35;
    }

    if (sunburstCrown) {
      sunburstCrown.position.y = Math.max(0.90, lerp(0.95, 1.85, ov));
      sunburstCrown.scale.setScalar(Math.max(0.40, lerp(0.45, 1.18, ov)));
      sunburstCrown.rotation.y = 0.45 + snapNorm * 2.45;
    }

    if (sunburstSpikes) {
      for (let i = 0; i < sunburstSpikes.length; i++) {
        const sp = sunburstSpikes[i];
        const isCyanSpire = i % 2 === 0;
        const targetTilt = isCyanSpire ? 0.84 : 1.04;
        sp.rotation.x = clamp(lerp(0.18, targetTilt, ov), 0.12, 1.28);
        const sy = Math.max(0.45, lerp(0.52, isCyanSpire ? 1.18 : 1.12, ov));
        sp.scale.set(lerp(0.88, 1.04, s), sy, lerp(0.88, 1.04, s));
      }
    }

    if (doubleHelix) {
      doubleHelix.position.y = Math.max(0.0, lerp(0.0, 0.18, s));
      const hx = lerp(0.72, 1.04, ov);
      const hy = lerp(0.36, 1.08, ov);
      doubleHelix.scale.set(hx, Math.max(0.32, hy), hx);
      doubleHelix.rotation.y = 0.75 + snapNorm * 4.2 + Math.sin(t * 3.0) * 0.03;
    }

    slot.shadedMat.opacity = 1.0;
    slot.darkCoreMat.opacity = 0.94;
    slot.primaryMat.opacity = 0.96;
    slot.secondaryMat.opacity = 0.92;
    return;
  }

  // Skyward Dissipation (0.58..1.00): buoyant crown & double-helix ascent + smooth dissolve
  const d = phase.dissipate;
  const smoothD = smoothstep(0, 1, d);
  const fadeHdr = lerp(1.0, 0.56, smoothD);
  setAscensionHDR(slot.primaryMat.color, pRgb[0] * fadeHdr, pRgb[1] * fadeHdr, pRgb[2] * fadeHdr, ASCENSION_MAX_HDR);
  setAscensionHDR(slot.secondaryMat.color, sRgb[0] * fadeHdr, sRgb[1] * fadeHdr, sRgb[2] * fadeHdr, ASCENSION_MAX_HDR);

  if (baseSigil) {
    baseSigil.position.y = 0.01;
    baseSigil.scale.setScalar(lerp(1.08, 1.18, smoothD));
    baseSigil.rotation.y = -1.69 - d * 0.95;
  }

  if (sunburstCrown) {
    sunburstCrown.position.y = lerp(1.85, 2.68, smoothD);
    sunburstCrown.scale.setScalar(lerp(1.18, 1.28, smoothD));
    sunburstCrown.rotation.y = 2.90 + d * 1.65;
  }

  if (sunburstSpikes) {
    for (let i = 0; i < sunburstSpikes.length; i++) {
      const sp = sunburstSpikes[i];
      const isCyanSpire = i % 2 === 0;
      const startTilt = isCyanSpire ? 0.84 : 1.04;
      sp.rotation.x = startTilt + smoothD * 0.22;
      const sy = lerp(isCyanSpire ? 1.18 : 1.12, 0.86, smoothD);
      const sw = lerp(1.04, 0.74, smoothD);
      sp.scale.set(sw, sy, sw);
    }
  }

  if (doubleHelix) {
    doubleHelix.position.y = lerp(0.18, 0.98, smoothD);
    const hx = lerp(1.04, 1.16, smoothD);
    doubleHelix.scale.set(hx, lerp(1.08, 1.20, smoothD), hx);
    doubleHelix.rotation.y = 4.95 + d * 2.85;
  }

  const vis = phase.visibility;
  slot.shadedMat.opacity = vis;
  slot.darkCoreMat.opacity = 0.94 * vis;
  slot.primaryMat.opacity = 0.95 * vis;
  slot.secondaryMat.opacity = 0.90 * vis;
}

// ============================================================================
// 4. Pooled BossAscensionVfxView Controller
// ============================================================================

export class BossAscensionVfxView {
  readonly group = new THREE.Group();
  private readonly scene: THREE.Scene;
  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];
  private readonly slots: AscensionSlot[] = [];
  private readonly slotsByKind: Record<AscensionVfxKind, AscensionSlot[]> = {
    phase_awaken: [],
    boss_shatter: [],
    trial_triumph: [],
    mastery_burst: [],
  };
  private spawnCounter = 0;
  private lastTime = 0;
  private disposed = false;

  constructor(scene: THREE.Scene) {
    this.scene = scene;
    this.group.name = 'bossAscensionVfxView';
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
      opacity: 1.0,
      blending: THREE.NormalBlending,
      side: THREE.DoubleSide,
    }));

    let nextId = 0;
    for (let k = 0; k < ASCENSION_VFX_KINDS.length; k++) {
      const kind = ASCENSION_VFX_KINDS[k];
      const def = ASCENSION_DEFAULTS[kind];
      for (let s = 0; s < POOL_PER_KIND; s++) {
        const root = new THREE.Group();
        root.name = `ascension_${kind}_${s}`;
        root.visible = false;
        root.frustumCulled = false;

        const slotShadedMat = trackMat(baseShadedMat.clone());
        const primaryMat = trackMat(new THREE.MeshBasicMaterial({
          toneMapped: false,
          transparent: true,
          opacity: 0.92,
          blending: THREE.NormalBlending,
          depthWrite: false,
          side: THREE.DoubleSide,
        }));
        setAscensionHDR(primaryMat.color, def.primaryHdr[0], def.primaryHdr[1], def.primaryHdr[2], 1.78);

        const secondaryMat = trackMat(new THREE.MeshBasicMaterial({
          toneMapped: false,
          transparent: true,
          opacity: 0.84,
          blending: THREE.NormalBlending,
          depthWrite: false,
          side: THREE.DoubleSide,
        }));
        setAscensionHDR(secondaryMat.color, def.secondaryHdr[0], def.secondaryHdr[1], def.secondaryHdr[2], 1.78);

        const darkCoreMat = trackMat(new THREE.MeshBasicMaterial({
          color: new THREE.Color(0.05, 0.03, 0.08),
          transparent: true,
          opacity: 0.94,
          blending: THREE.NormalBlending,
          side: THREE.DoubleSide,
        }));

        const parts: Record<string, THREE.Object3D> = {};
        const partLists: Record<string, THREE.Object3D[]> = {};
        const ctx: AscensionBuildCtx = {
          root,
          shadedMat: slotShadedMat,
          primaryMat,
          secondaryMat,
          darkCoreMat,
          trackGeo,
          parts,
          partLists,
        };

        switch (kind) {
          case 'phase_awaken':
            buildPhaseAwakenSlot(ctx);
            break;
          case 'boss_shatter':
            buildBossShatterSlot(ctx);
            break;
          case 'trial_triumph':
            buildTrialTriumphSlot(ctx);
            break;
          case 'mastery_burst':
            buildMasteryBurstSlot(ctx);
            break;
        }

        root.traverse((o) => { o.frustumCulled = false; });
        this.group.add(root);

        const slot: AscensionSlot = {
          id: nextId++,
          kind,
          root,
          shadedMat: slotShadedMat,
          primaryMat,
          secondaryMat,
          darkCoreMat,
          parts,
          partLists,
          active: false,
          age: 0,
          duration: def.duration,
          scale: def.scale,
          spawnOrder: 0,
          primaryRgb: [def.primaryHdr[0], def.primaryHdr[1], def.primaryHdr[2]],
          secondaryRgb: [def.secondaryHdr[0], def.secondaryHdr[1], def.secondaryHdr[2]],
        };
        this.slots.push(slot);
        this.slotsByKind[kind].push(slot);
      }
    }

    this.scene.add(this.group);
  }

  /** Triggers (or recycles) a pooled sculpted climax VFX burst at (x, y, z) and returns its slot id. */
  trigger(
    kind: AscensionVfxKind,
    x: number,
    y: number,
    z: number,
    opts?: AscensionTriggerOpts,
  ): number {
    if (this.disposed) return -1;
    const pool = this.slotsByKind[kind];
    if (!pool || pool.length === 0) return -1;

    let slot: AscensionSlot | null = null;
    for (let i = 0; i < pool.length; i++) {
      if (!pool[i].active) {
        slot = pool[i];
        break;
      }
    }
    if (!slot) {
      slot = pool[0];
      for (let i = 1; i < pool.length; i++) {
        if (pool[i].spawnOrder < slot.spawnOrder) slot = pool[i];
      }
    }

    const def = ASCENSION_DEFAULTS[kind];
    slot.active = true;
    slot.age = 0;
    slot.duration = clamp(opts?.duration ?? def.duration, 0.35, 12.0);
    slot.scale = clamp(opts?.scale ?? def.scale, 0.35, 6.0);
    slot.spawnOrder = ++this.spawnCounter;

    const pRgb = resolveHexHdr(opts?.colorHex, def.primaryHdr);
    const sRgb = resolveHexHdr(opts?.accentHex, def.secondaryHdr);
    slot.primaryRgb[0] = pRgb[0];
    slot.primaryRgb[1] = pRgb[1];
    slot.primaryRgb[2] = pRgb[2];
    slot.secondaryRgb[0] = sRgb[0];
    slot.secondaryRgb[1] = sRgb[1];
    slot.secondaryRgb[2] = sRgb[2];

    slot.root.position.set(x, y, z);
    slot.root.rotation.set(0, 0, 0);
    slot.root.scale.setScalar(slot.scale);
    slot.root.visible = true;

    this.animateSlot(slot, 0, this.lastTime);
    return slot.id;
  }

  private animateSlot(slot: AscensionSlot, u: number, t: number): void {
    switch (slot.kind) {
      case 'phase_awaken':
        animatePhaseAwaken(slot, u, t);
        break;
      case 'boss_shatter':
        animateBossShatter(slot, u, t);
        break;
      case 'trial_triumph':
        animateTrialTriumph(slot, u, t);
        break;
      case 'mastery_burst':
        animateMasteryBurst(slot, u, t);
        break;
    }
  }

  /** Advances all active pooled ascension bursts with zero per-frame allocations. */
  update(dt: number, t: number): void {
    if (this.disposed) return;
    const step = clamp(dt, 0, 0.25);
    this.lastTime = t;

    for (let i = 0; i < this.slots.length; i++) {
      const slot = this.slots[i];
      if (!slot.active) continue;
      slot.age += step;
      if (slot.age >= slot.duration) {
        slot.active = false;
        slot.age = 0;
        slot.root.visible = false;
        continue;
      }
      const u = clamp(slot.age / slot.duration, 0, 1);
      this.animateSlot(slot, u, t);
    }
  }

  /** Returns the number of currently active VFX slots. */
  activeCount(): number {
    if (this.disposed) return 0;
    let count = 0;
    for (let i = 0; i < this.slots.length; i++) {
      if (this.slots[i].active) count++;
    }
    return count;
  }

  /** Immediately hides and returns all active bursts to the pool. */
  clear(): void {
    for (let i = 0; i < this.slots.length; i++) {
      const slot = this.slots[i];
      slot.active = false;
      slot.age = 0;
      slot.root.visible = false;
    }
  }

  /** Idempotently removes the VFX group from the scene and frees all GPU resources. */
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
