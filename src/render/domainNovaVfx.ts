// Pooled, Zero-Allocation Sculpted 3D Elemental Domain-Expansion Sky-Halos, Boss Phase-Nova Rings & Ultimate Resonance Bursts.
// Epic full-arena Domain Expansion / Phase-2 Awakening bursts with 4-stage cinematic choreography:
//   1. Implosion Charge (0.00..0.24) — ground rune draws inward, sky-halo condenses, boundary petals coil inward
//   2. Cataclysmic Detonation Snap + Overshoot (0.24..0.42) — explosive 1.16x radial dome & petal snap + smooth shockwave
//   3. Domain Resonance Hold (0.42..0.76) — majestic rotating overhead sky-halo, swirling vortex/shards, breathing Fresnel dome
//   4. Tapered Dissolve (0.76..1.00) — graceful radial & alpha collapse with strict grounding (minY >= 0.012 across 0..1)
// 4 Unmistakable Sculpted Elemental Archetypes (`DOMAIN_NOVA_KINDS`):
//   1. `solar_corona_nova`        — 12-petal gilded sun-crown ground ring, dark-ochre + <= 1.78 HDR solar-gold Fresnel
//                                   hemispherical wave dome, tilted overhead sunburst astrolabe halo (y = 4.2m, r = 2.6m)
//                                   with counter-rotating bronze spokes, & ascending diamond ember-motes
//   2. `glacial_absolute_zero`    — Hexagonal frost-star ground seal, 8 outward-swept faceted sapphire-ice glaciers,
//                                   translucent frosted-prism dome wave (<= 1.76 HDR), & overhead 6-point snowflake crown (y = 4.4m)
//   3. `tempest_maelstrom_surge`  — Octagonal bronze-cobalt storm seal, twin opposing helical storm-vortex ribbons spiraling
//                                   around an ionized dark-indigo + <= 1.78 HDR cyan shock-dome, & 2 crackling arc rings (y = 3.2m, 4.8m)
//   4. `nightlord_eclipse_domain` — Scorched obsidian-gold ground chasm sigil, 8 jagged inward-curved obsidian boundary
//                                   monolith petals, pitch-obsidian + crimson-amethyst/gold domain-warped helical filament dome,
//                                   & towering tilted unobstructed fractured Dark-Sun Eclipse Halo (y = 4.8m)
// Strict AAA Craft Standard:
//   - Zero raw cubic primitives (custom hemispherical domes, scalloped rings, curved monolith petals, faceted glaciers,
//     helical vortex ribbons, bronze astrolabe spokes, 6-point snowflake crowns, fractured dark-sun eclipse halos)
//   - Strictly THREE.NormalBlending on every MeshBasicMaterial and ShaderMaterial
//   - Strictly clamped HDR <= 1.80 (`DOMAIN_NOVA_MAX_HDR = 1.8`) with anti-whiteout chromatic palettes
//   - Explicit sRGB-to-linear vertex colors (Math.pow(c, 2.2)) with isotropic luminance clamp <= 0.635
//     so rotating metal halos/petals ALWAYS satisfy world-space top-cap linear luminance <= 0.65
//   - Zero unnamed meshes across all 8 pooled slots; zero per-frame heap allocations.
import * as THREE from 'three';
import { clamp, lerp, smoothstep } from '../core/noise';
import {
  type LoftRing,
  type RGB,
  buildLoftedArmorGeo,
  easeOutBack,
  easeOutExpo,
  setClampedRGB,
} from './bossRig';

export type DomainNovaKind =
  | 'solar_corona_nova'
  | 'glacial_absolute_zero'
  | 'tempest_maelstrom_surge'
  | 'nightlord_eclipse_domain';

export const DOMAIN_NOVA_KINDS: readonly DomainNovaKind[] = [
  'solar_corona_nova',
  'glacial_absolute_zero',
  'tempest_maelstrom_surge',
  'nightlord_eclipse_domain',
];

export const DOMAIN_NOVA_MAX_HDR = 1.8;

export type DomainNovaStage = 'charge' | 'detonation' | 'hold' | 'dissolve';

const POOL_PER_KIND = 2; // 2 slots x 4 archetypes = 8-slot pool
const TAU = Math.PI * 2;
const CHARGE_END = 0.24;
const DETONATION_END = 0.42;
const HOLD_END = 0.76;

export type DomainNovaPosLike =
  | THREE.Vector3
  | readonly [number, number, number]
  | { readonly x: number; readonly y: number; readonly z: number };

export interface DomainNovaSpec {
  readonly key: DomainNovaKind;
  readonly label: string;
  readonly subtitle: string;
  readonly defaultRadius: number;
  readonly defaultDuration: number;
  readonly haloAltitude: number;
  readonly patternKind: number;
  readonly primaryHdr: RGB;
  readonly secondaryHdr: RGB;
  readonly domeCoreRgb: RGB;
  readonly darkCoreRgb: RGB;
}

// Richly saturated chromatic HDR palettes (strictly <= 1.78 so ACES never clips pixels to white)
export const DOMAIN_NOVA_SPECS: readonly DomainNovaSpec[] = [
  {
    key: 'solar_corona_nova',
    label: 'Solar Corona Nova',
    subtitle: '12-Petal Sun Crown, Tilted Astrolabe Halo (4.2m) & Solar Wave Dome',
    defaultRadius: 3.1,
    defaultDuration: 4.2,
    haloAltitude: 4.2,
    patternKind: 0.0,
    primaryHdr: [1.62, 1.02, 0.18],
    secondaryHdr: [1.56, 0.54, 0.12],
    domeCoreRgb: [0.16, 0.07, 0.014],
    darkCoreRgb: [0.065, 0.032, 0.012],
  },
  {
    key: 'glacial_absolute_zero',
    label: 'Glacial Absolute Zero',
    subtitle: '8 Swept Sapphire Glaciers, Prism Dome Wave & Snowflake Crown (4.4m)',
    defaultRadius: 3.1,
    defaultDuration: 4.2,
    haloAltitude: 4.4,
    patternKind: 1.0,
    primaryHdr: [0.22, 1.18, 1.64],
    secondaryHdr: [0.46, 1.44, 1.56],
    domeCoreRgb: [0.025, 0.09, 0.20],
    darkCoreRgb: [0.024, 0.055, 0.11],
  },
  {
    key: 'tempest_maelstrom_surge',
    label: 'Tempest Maelstrom Surge',
    subtitle: 'Opposing Storm-Vortex Ribbons, Shock-Dome & Dual Arc Rings (3.2m/4.8m)',
    defaultRadius: 3.1,
    defaultDuration: 4.0,
    haloAltitude: 4.8,
    patternKind: 2.0,
    primaryHdr: [0.20, 1.22, 1.66],
    secondaryHdr: [1.46, 1.08, 0.22],
    domeCoreRgb: [0.03, 0.042, 0.16],
    darkCoreRgb: [0.028, 0.035, 0.095],
  },
  {
    key: 'nightlord_eclipse_domain',
    label: 'Nightlord Eclipse Domain',
    subtitle: '8 Inward Obsidian Petals, Helical Rift Dome & Dark-Sun Eclipse Halo (4.8m)',
    defaultRadius: 3.2,
    defaultDuration: 4.5,
    haloAltitude: 4.8,
    patternKind: 3.0,
    primaryHdr: [1.34, 0.26, 1.56],
    secondaryHdr: [1.52, 0.96, 0.20],
    domeCoreRgb: [0.038, 0.012, 0.072],
    darkCoreRgb: [0.02, 0.01, 0.042],
  },
];

const SPEC_BY_KIND = new Map<DomainNovaKind, DomainNovaSpec>(
  DOMAIN_NOVA_SPECS.map((s) => [s.key, s]),
);

export interface DomainNovaSpawnOpts {
  readonly radius?: number;
  readonly duration?: number;
  readonly yaw?: number;
  readonly colorHex?: number;
  readonly initialProgress?: number;
}

export interface DomainNovaEntry {
  readonly id: string | number;
  readonly kind: DomainNovaKind;
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly radius?: number;
  readonly yaw?: number;
  readonly colorHex?: number;
  readonly progress?: number;
}

export interface DomainNovaInstance {
  readonly id: number;
  readonly kind: DomainNovaKind;
  readonly stage: DomainNovaStage;
  readonly progress: number;
  readonly radius: number;
  readonly active: boolean;
}

// ============================================================================
// 1. sRGB-to-Linear Shading (Isotropic Lum <= 0.635) & Shared Sculpting Helpers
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

/** Strictly clamps every HDR channel to <= DOMAIN_NOVA_MAX_HDR (1.80). */
function setNovaHDR(
  target: THREE.Color,
  r: number,
  g: number,
  b: number,
  maxVal = DOMAIN_NOVA_MAX_HDR,
): void {
  setClampedRGB(target, r, g, b, Math.min(maxVal, DOMAIN_NOVA_MAX_HDR));
}

function resolveNovaColor(
  colorHex: number | undefined,
  fallback: RGB,
): [number, number, number] {
  if (colorHex === undefined || !Number.isFinite(colorHex)) {
    return [
      clamp(fallback[0], 0, DOMAIN_NOVA_MAX_HDR),
      clamp(fallback[1], 0, DOMAIN_NOVA_MAX_HDR),
      clamp(fallback[2], 0, DOMAIN_NOVA_MAX_HDR),
    ];
  }
  const lin = srgbHexToLinear(colorHex);
  const peak = Math.max(lin[0], lin[1], lin[2], 0.01);
  const targetPeak = Math.min(1.64, DOMAIN_NOVA_MAX_HDR);
  const gain = targetPeak / peak;
  return [
    clamp(lin[0] * gain, 0, DOMAIN_NOVA_MAX_HDR),
    clamp(lin[1] * gain, 0, DOMAIN_NOVA_MAX_HDR),
    clamp(lin[2] * gain, 0, DOMAIN_NOVA_MAX_HDR),
  ];
}

/**
 * Bakes directional + hemisphere + vertical AO + upward-attenuated grazing rim lighting
 * onto any BufferGeometry using sRGB-to-linear decoded colors.
 * Applies isotropic linear luminance clamp <= 0.635 on EVERY vertex so tilted sky-halos,
 * spokes, glaciers, and monolith petals ALWAYS satisfy world-space top-cap luminance <= 0.65!
 */
function bakeNovaSculptedGeo(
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
  if (!geo.getAttribute('normal')) geo.computeVertexNormals();
  const pos = geo.getAttribute('position');
  const nrm = geo.getAttribute('normal');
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

  const lx = 0.36;
  const ly = 0.78;
  const lz = 0.50;
  const hx = 0.24;
  const hy = 0.68;
  const hz = 0.68;
  const aoStrength = opts.aoStrength ?? 0.28;
  const rimPower = opts.rimPower ?? 2.05;
  const rimStrength = opts.rimStrength ?? 0.42;
  const metallicSpec = opts.metallicSpec ?? 0.30;

  const col = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const nx = nrm.getX(i);
    const ny = nrm.getY(i);
    const nz = nrm.getZ(i);
    const yNorm = invSpan > 0 ? clamp((pos.getY(i) - minY) * invSpan, 0, 1) : 0.5;

    const ndl = clamp(nx * lx + ny * ly + nz * lz, -1, 1);
    const diffuse = 0.32 + 0.64 * smoothstep(-0.55, 0.90, ndl);
    const hemi = 0.08 * (0.5 + 0.5 * ny);
    const ao = 1 - aoStrength * (1 - yNorm) * (1 - Math.max(0, ny) * 0.50);
    const topCapAtten = clamp(1 - ny * ny * 0.85, 0.15, 1.0);
    const spec = Math.pow(clamp(nx * hx + ny * hy + nz * hz, 0, 1), 12) * metallicSpec * topCapAtten;
    const rimAmt = Math.pow(clamp(1 - Math.abs(ny * 0.52 + nz * 0.48), 0, 1), rimPower)
      * rimStrength * topCapAtten;

    const lit = (diffuse + hemi) * ao;
    let r = clamp(base[0] * lit + rim[0] * rimAmt + spec * (0.28 + base[0]), 0, 0.85);
    let g = clamp(base[1] * lit + rim[1] * rimAmt + spec * (0.28 + base[1]), 0, 0.85);
    let b = clamp(base[2] * lit + rim[2] * rimAmt + spec * (0.28 + base[2]), 0, 0.85);

    const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    if (lum > 0.635) {
      const s = 0.635 / lum;
      r *= s;
      g *= s;
      b *= s;
    }

    col[i * 3] = r;
    col[i * 3 + 1] = g;
    col[i * 3 + 2] = b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return geo;
}

/** Builds a vertical lofted sculpted geometry with isotropic-clamped linear vertex shading. */
function buildNovaLoftGeo(
  rings: readonly LoftRing[],
  sides: number,
  baseHex: number,
  rimHex: number,
  opts: {
    capTop?: boolean;
    capBottom?: boolean;
    aoStrength?: number;
    metallicSpec?: number;
    bakeColor?: boolean;
  } = {},
): THREE.BufferGeometry {
  const base = srgbHexToLinear(baseHex);
  const rim = srgbHexToLinear(rimHex);
  const geo = buildLoftedArmorGeo(rings, sides, base, rim, {
    capTop: opts.capTop ?? true,
    capBottom: opts.capBottom ?? true,
    aoStrength: opts.aoStrength ?? 0.28,
    metallicSpec: opts.metallicSpec ?? 0.30,
  });
  if (opts.bakeColor === false) {
    geo.deleteAttribute('color');
    return geo;
  }
  return bakeNovaSculptedGeo(geo, baseHex, rimHex, {
    aoStrength: opts.aoStrength ?? 0.28,
    metallicSpec: opts.metallicSpec ?? 0.30,
  });
}

/**
 * Builds a sculpted beveled horizontal ring or arc lying in XZ at y >= yBase.
 * Supports radial scalloping and open arc segments for ground seals, shockwaves, and fractured sky halos.
 */
function buildNovaRingXZGeo(
  innerR: number,
  outerR: number,
  yBase: number,
  crestH: number,
  sides = 24,
  opts: {
    scallopFreq?: number;
    scallopAmp?: number;
    arcStart?: number;
    arcSpan?: number;
    shade?: { baseHex: number; rimHex: number; metallicSpec?: number; aoStrength?: number };
  } = {},
): THREE.BufferGeometry {
  const midR = lerp(innerR, outerR, 0.48);
  const freq = opts.scallopFreq ?? 0;
  const amp = opts.scallopAmp ?? 0;
  const arcStart = opts.arcStart ?? 0;
  const arcSpan = opts.arcSpan ?? TAU;
  const closed = Math.abs(arcSpan - TAU) < 1e-3;
  const steps = closed ? sides : sides + 1;

  const profile: readonly [number, number][] = [
    [innerR, yBase + crestH * 0.14],
    [midR, yBase + crestH],
    [outerR, yBase + crestH * 0.20],
    [midR, yBase],
  ];
  const profLen = profile.length;
  const pos: number[] = [];
  const idx: number[] = [];

  for (let s = 0; s < steps; s++) {
    const a = arcStart + (s / sides) * arcSpan;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const mod = freq > 0 ? 1 + amp * Math.cos(a * freq) : 1;
    for (let p = 0; p < profLen; p++) {
      const r = profile[p][0] * (p === 2 ? mod : lerp(1, mod, 0.5));
      pos.push(ca * r, profile[p][1], sa * r);
    }
  }

  for (let s = 0; s < sides; s++) {
    const sn = closed ? (s + 1) % sides : s + 1;
    const rowA = s * profLen;
    const rowB = sn * profLen;
    for (let p = 0; p < profLen; p++) {
      const pn = (p + 1) % profLen;
      idx.push(rowA + p, rowB + p, rowA + pn, rowA + pn, rowB + p, rowB + pn);
    }
  }

  if (!closed) {
    idx.push(0, 2, 1, 0, 3, 2);
    const last = sides * profLen;
    idx.push(last + 0, last + 1, last + 2, last + 0, last + 2, last + 3);
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  indexed.setIndex(idx);
  const geo = indexed.toNonIndexed();
  indexed.dispose();
  geo.computeVertexNormals();
  if (opts.shade) {
    return bakeNovaSculptedGeo(geo, opts.shade.baseHex, opts.shade.rimHex, {
      aoStrength: opts.shade.aoStrength ?? 0.24,
      metallicSpec: opts.shade.metallicSpec ?? 0.36,
    });
  }
  return geo;
}

/**
 * Builds a hemispherical domain-expansion wave dome starting cleanly at y = yBase (>= 0.02)
 * up to y = yBase + height with clean UVs & outward normals for the Fresnel wave shader.
 */
function buildNovaDomeGeo(
  radius: number,
  height: number,
  yBase = 0.025,
  radialSegs = 28,
  heightSegs = 14,
  opts: {
    facetFreq?: number;
    facetAmp?: number;
    flatFaceted?: boolean;
  } = {},
): THREE.BufferGeometry {
  const facetFreq = opts.facetFreq ?? 0;
  const facetAmp = opts.facetAmp ?? 0;
  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];

  for (let h = 0; h <= heightSegs; h++) {
    const v = h / heightSegs;
    const phi = lerp(Math.PI * 0.5, 0.0, v);
    const sinP = Math.sin(phi);
    const cosP = Math.cos(phi);
    const y = yBase + height * cosP;
    const rRing = radius * sinP;

    for (let s = 0; s <= radialSegs; s++) {
      const u = s / radialSegs;
      const a = u * TAU;
      const mod = facetFreq > 0 ? 1 + facetAmp * Math.cos(a * facetFreq) * sinP : 1;
      pos.push(Math.cos(a) * rRing * mod, y, Math.sin(a) * rRing * mod);
      uv.push(u, v);
    }
  }

  const stride = radialSegs + 1;
  for (let h = 0; h < heightSegs; h++) {
    for (let s = 0; s < radialSegs; s++) {
      const a = h * stride + s;
      const b = a + 1;
      const c = (h + 1) * stride + s;
      const d = c + 1;
      idx.push(a, b, c, b, d, c);
    }
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  indexed.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  indexed.setIndex(idx);
  if (opts.flatFaceted) {
    const flat = indexed.toNonIndexed();
    indexed.dispose();
    flat.computeVertexNormals();
    return flat;
  }
  indexed.computeVertexNormals();
  return indexed;
}

/**
 * Sweeps a faceted beveled polygon cross-section along an arbitrary 3D polyline.
 * Used for helical storm-vortex ribbons, bronze astrolabe spokes, crackling arc rings, and curved monolith edges.
 */
function buildNovaTubeGeo(
  points: readonly [number, number, number][],
  radii: readonly number[] | number,
  sides = 4,
  opts: {
    closed?: boolean;
    capEnds?: boolean;
    aspect?: number;
    shade?: { baseHex: number; rimHex: number; metallicSpec?: number; aoStrength?: number };
  } = {},
): THREE.BufferGeometry {
  const n = points.length;
  const closed = opts.closed ?? false;
  const capEnds = !closed && (opts.capEnds ?? true);
  const aspect = opts.aspect ?? 1.0;
  const pos: number[] = [];
  const idx: number[] = [];

  const tangents: [number, number, number][] = [];
  for (let i = 0; i < n; i++) {
    const prev = points[closed ? (i - 1 + n) % n : Math.max(0, i - 1)];
    const next = points[closed ? (i + 1) % n : Math.min(n - 1, i + 1)];
    const tx = next[0] - prev[0];
    const ty = next[1] - prev[1];
    const tz = next[2] - prev[2];
    const len = Math.hypot(tx, ty, tz) || 1;
    tangents.push([tx / len, ty / len, tz / len]);
  }

  for (let i = 0; i < n; i++) {
    const [px, py, pz] = points[i];
    const [tx, ty, tz] = tangents[i];
    let ux = px;
    let uy = 0;
    let uz = pz;
    const uDotT = ux * tx + uy * ty + uz * tz;
    ux -= tx * uDotT;
    uy -= ty * uDotT;
    uz -= tz * uDotT;
    let uLen = Math.hypot(ux, uy, uz);
    if (uLen < 1e-4) {
      const refX = Math.abs(ty) < 0.9 ? 0 : 1;
      const refY = Math.abs(ty) < 0.9 ? 1 : 0;
      ux = -tz * refY;
      uy = tz * refX;
      uz = tx * refY - ty * refX;
      uLen = Math.hypot(ux, uy, uz) || 1;
    }
    ux /= uLen;
    uy /= uLen;
    uz /= uLen;

    const bx = ty * uz - tz * uy;
    const by = tz * ux - tx * uz;
    const bz = tx * uy - ty * ux;

    const r = typeof radii === 'number' ? radii : radii[Math.min(i, radii.length - 1)];
    for (let s = 0; s < sides; s++) {
      const a = (s / sides) * TAU;
      const ca = Math.cos(a) * r * aspect;
      const sa = Math.sin(a) * r;
      pos.push(px + ux * ca + bx * sa, py + uy * ca + by * sa, pz + uz * ca + bz * sa);
    }
  }

  const segCount = closed ? n : n - 1;
  for (let i = 0; i < segCount; i++) {
    const j = (i + 1) % n;
    const rowA = i * sides;
    const rowB = j * sides;
    for (let s = 0; s < sides; s++) {
      const sn = (s + 1) % sides;
      idx.push(rowA + s, rowB + s, rowA + sn, rowA + sn, rowB + s, rowB + sn);
    }
  }

  if (capEnds && n >= 2) {
    const startCenter = pos.length / 3;
    pos.push(points[0][0], points[0][1], points[0][2]);
    for (let s = 0; s < sides; s++) {
      const sn = (s + 1) % sides;
      idx.push(startCenter, sn, s);
    }
    const endCenter = pos.length / 3;
    const lastRow = (n - 1) * sides;
    pos.push(points[n - 1][0], points[n - 1][1], points[n - 1][2]);
    for (let s = 0; s < sides; s++) {
      const sn = (s + 1) % sides;
      idx.push(endCenter, lastRow + s, lastRow + sn);
    }
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  indexed.setIndex(idx);
  const geo = indexed.toNonIndexed();
  indexed.dispose();
  geo.computeVertexNormals();
  if (opts.shade) {
    return bakeNovaSculptedGeo(geo, opts.shade.baseHex, opts.shade.rimHex, {
      aoStrength: opts.shade.aoStrength ?? 0.24,
      metallicSpec: opts.shade.metallicSpec ?? 0.36,
    });
  }
  return geo;
}

/**
 * Builds a double-sided beveled horizontal star / 6-point snowflake crown prism lying in XZ at y = 0.
 */
function buildNovaStarXZGeo(
  outerR: number,
  innerR: number,
  points: number,
  halfThickY: number,
  opts: {
    shade?: { baseHex: number; rimHex: number; metallicSpec?: number; aoStrength?: number };
  } = {},
): THREE.BufferGeometry {
  const n = Math.max(3, points) * 2;
  const pos: number[] = [];
  const idx: number[] = [];

  pos.push(0, halfThickY, 0);
  pos.push(0, -halfThickY, 0);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU;
    const r = i % 2 === 0 ? outerR : innerR;
    pos.push(Math.cos(a) * r, 0, Math.sin(a) * r);
  }
  for (let i = 0; i < n; i++) {
    const curr = 2 + i;
    const next = 2 + ((i + 1) % n);
    idx.push(0, next, curr);
    idx.push(1, curr, next);
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  indexed.setIndex(idx);
  const geo = indexed.toNonIndexed();
  indexed.dispose();
  geo.computeVertexNormals();
  if (opts.shade) {
    return bakeNovaSculptedGeo(geo, opts.shade.baseHex, opts.shade.rimHex, {
      aoStrength: opts.shade.aoStrength ?? 0.22,
      metallicSpec: opts.shade.metallicSpec ?? 0.38,
    });
  }
  return geo;
}

/**
 * Builds a sculpted curved vertical monolith petal / swept glacier crystal anchored strictly at y = 0
 * rising to y = height with optional inward/outward sweep (`curveZ` > 0 leans +Z, < 0 curves inward -Z).
 */
function buildNovaPetalGeo(
  width: number,
  depth: number,
  height: number,
  sides = 5,
  opts: {
    curveZ?: number;
    midHeight?: number;
    shade?: { baseHex: number; rimHex: number; metallicSpec?: number; aoStrength?: number };
  } = {},
): THREE.BufferGeometry {
  const cz = opts.curveZ ?? 0;
  const mh = opts.midHeight ?? 0.36;
  const rings: LoftRing[] = [
    { y: 0, rx: width * 0.78, rz: depth * 0.78 },
    { y: height * mh, rx: width, rz: depth, zOff: cz * mh * 0.45, frontCrest: depth * 0.22 },
    { y: height * 0.72, rx: width * 0.62, rz: depth * 0.58, zOff: cz * 0.72, frontCrest: depth * 0.16 },
    { y: height, rx: 0.010, rz: 0.010, zOff: cz },
  ];
  if (opts.shade) {
    return buildNovaLoftGeo(rings, sides, opts.shade.baseHex, opts.shade.rimHex, {
      capTop: true,
      capBottom: true,
      aoStrength: opts.shade.aoStrength ?? 0.28,
      metallicSpec: opts.shade.metallicSpec ?? 0.34,
    });
  }
  return buildNovaLoftGeo(rings, sides, 0x808080, 0xb0b0b0, {
    capTop: true,
    capBottom: true,
    bakeColor: false,
  });
}

// ============================================================================
// 2. Custom Dark-Core + Sharp Helical Filament Fresnel Dome ShaderMaterial
// ============================================================================

const DOMAIN_NOVA_VERT = /* glsl */ `
  varying vec3 vNormalW;
  varying vec3 vViewDirW;
  varying vec2 vUv;

  void main() {
    vUv = uv;
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    vNormalW = normalize(mat3(modelMatrix) * normal);
    vViewDirW = normalize(cameraPosition - worldPos.xyz);
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

const DOMAIN_NOVA_FRAG = /* glsl */ `
  uniform float uTime;
  uniform float uOpacity;
  uniform float uPatternKind;
  uniform float uSurge;
  uniform vec3 uCoreColor;
  uniform vec3 uRimColor;
  uniform vec3 uAccentColor;

  varying vec3 vNormalW;
  varying vec3 vViewDirW;
  varying vec2 vUv;

  void main() {
    vec3 N = normalize(vNormalW);
    if (!gl_FrontFacing) N = -N;
    vec3 V = normalize(vViewDirW);

    float ndv = clamp(abs(dot(N, V)), 0.0, 1.0);
    float topAtten = clamp(1.0 - N.y * N.y * 0.48, 0.48, 1.0);
    float fresnel = pow(1.0 - ndv, 2.05) * topAtten;

    // Continuous domain-warped helical filaments (ZERO polka-dot artifacts!)
    float ang = vUv.x * 6.2831853;
    float h = vUv.y;
    float fil = 0.0;

    if (uPatternKind < 0.5) {
      // 0: Solar corona meridian flares & sweeping horizon waves
      float warp = 0.45 * sin(h * 9.0 - uTime * 3.2);
      float ribbonA = abs(sin(ang * 6.0 + h * 4.5 + warp - uTime * 1.4));
      float horizon = smoothstep(0.32, 0.0, h) * 0.55;
      fil = smoothstep(0.76, 0.985, ribbonA) * 0.78 + horizon;
    } else if (uPatternKind < 1.5) {
      // 1: Glacial faceted crystalline refraction chevrons (sharp prism edges)
      float g1 = abs(fract(vUv.x * 12.0 + h * 2.5 - uTime * 0.45) - 0.5);
      float g2 = abs(fract(vUv.x * 12.0 - h * 2.5 + uTime * 0.35) - 0.5);
      float g3 = abs(fract(h * 6.0 - uTime * 0.6) - 0.5);
      fil = smoothstep(0.41, 0.495, max(max(g1, g2), g3)) * 0.84;
    } else if (uPatternKind < 2.5) {
      // 2: Tempest spiraling ionized storm-filament streaks
      float warp = 0.85 * sin(h * 14.0 - uTime * 6.5 + sin(ang * 4.0) * 0.9);
      float streakA = abs(sin(ang * 4.0 - h * 10.0 + warp - uTime * 3.8));
      float streakB = abs(sin(ang * 7.0 + h * 7.0 - uTime * 4.6));
      fil = clamp(smoothstep(0.82, 0.99, streakA) * 0.85 + smoothstep(0.88, 0.995, streakB) * 0.55, 0.0, 1.0);
    } else {
      // 3: Nightlord razor-sharp domain-warped helical rift filaments (ZERO polka-dots!)
      float domainWarp = 0.72 * sin(h * 7.5 - uTime * 2.4) + 0.36 * cos(ang * 2.0 + h * 5.0 + uTime * 1.8);
      float heliA = abs(sin(ang * 3.0 + h * 8.5 + domainWarp - uTime * 1.7));
      float heliB = abs(sin(ang * 5.0 - h * 6.0 - domainWarp * 0.6 + uTime * 2.1));
      float sharpA = pow(smoothstep(0.78, 0.995, heliA), 1.6);
      float sharpB = pow(smoothstep(0.84, 0.995, heliB), 1.8) * 0.68;
      fil = clamp(sharpA + sharpB, 0.0, 1.0);
    }

    float baseBand = (1.0 - smoothstep(0.0, 0.16, h)) * (0.45 + 0.30 * uSurge);
    float apexFade = 1.0 - smoothstep(0.82, 1.0, h) * 0.55;

    // Chromatic mix (zero complementary addition!) guarantees <= 1.68 HDR & 0.000% whiteout
    vec3 shellCol = mix(uCoreColor, uRimColor * (1.04 + 0.12 * uSurge), clamp(fresnel * 1.05 + baseBand * 0.45, 0.0, 1.0));
    float filMix = clamp(fil * (0.65 + 0.25 * uSurge), 0.0, 0.88);
    vec3 finalRgb = min(mix(shellCol, uAccentColor * 1.02, filMix), vec3(1.68));

    float alpha = clamp((0.12 + fresnel * 0.56 + fil * 0.28 + baseBand * 0.24) * apexFade * uOpacity, 0.0, 0.80);
    if (alpha < 0.01) discard;

    gl_FragColor = vec4(finalRgb, alpha);
  }
`;

function createNovaDomeMaterial(spec: DomainNovaSpec): THREE.ShaderMaterial {
  const core = new THREE.Color();
  const rim = new THREE.Color();
  const acc = new THREE.Color();
  setNovaHDR(core, spec.domeCoreRgb[0], spec.domeCoreRgb[1], spec.domeCoreRgb[2], 0.36);
  setNovaHDR(rim, spec.primaryHdr[0], spec.primaryHdr[1], spec.primaryHdr[2], 1.72);
  setNovaHDR(acc, spec.secondaryHdr[0], spec.secondaryHdr[1], spec.secondaryHdr[2], 1.68);

  return new THREE.ShaderMaterial({
    vertexShader: DOMAIN_NOVA_VERT,
    fragmentShader: DOMAIN_NOVA_FRAG,
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: 1 },
      uPatternKind: { value: spec.patternKind },
      uSurge: { value: 0 },
      uCoreColor: { value: core },
      uRimColor: { value: rim },
      uAccentColor: { value: acc },
    },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.NormalBlending,
    toneMapped: false,
  });
}

// ============================================================================
// 3. Shared 4-Stage Domain-Expansion Lifecycle Evaluator & Slot Context
// ============================================================================

interface DomainNovaPhaseState {
  u: number;             // 0..1 normalized lifetime
  stage: DomainNovaStage;
  charge: number;        // 0..1 within 0.00..0.24
  detonation: number;    // 0..1 within 0.24..0.42
  hold: number;          // 0..1 within 0.42..0.76
  dissolve: number;      // 0..1 within 0.76..1.00
  groundScale: number;   // inward charge pull -> 1.16x detonation overshoot -> hold 1.0 -> dissolve collapse
  domeScale: number;     // compressed charge -> explosive 1.16x overshoot -> breathing hold -> dissolve
  domeAlpha: number;     // 0..1 translucent dome opacity
  petalErupt: number;    // 0 (coiled inward) -> 1.16 (detonation snap) -> 1.0 (hold) -> 0.12 (dissolve)
  haloScale: number;     // condensed charge -> 1.14x flare -> majestic 1.0 hold -> tapered collapse
  shockProgress: number; // 0..1.45 smooth expanding shockwave (zero 1-frame pop-off!)
  shockAlpha: number;    // 0..1 smooth shockwave opacity
  visibility: number;    // 0..1 master opacity
  surge: number;         // 0..1 peak detonation energy
}

interface DomainNovaBuildCtx {
  readonly kind: DomainNovaKind;
  readonly spec: DomainNovaSpec;
  readonly root: THREE.Group;
  readonly groundLayer: THREE.Group;
  readonly domeLayer: THREE.Group;
  readonly crownLayer: THREE.Group;
  readonly haloLayer: THREE.Group;
  readonly shadedMat: THREE.MeshBasicMaterial;
  readonly primaryMat: THREE.MeshBasicMaterial;
  readonly secondaryMat: THREE.MeshBasicMaterial;
  readonly darkCoreMat: THREE.MeshBasicMaterial;
  readonly domeMat: THREE.ShaderMaterial;
  readonly trackGeo: <T extends THREE.BufferGeometry>(g: T) => T;
  readonly parts: Record<string, THREE.Object3D>;
  readonly partLists: Record<string, THREE.Object3D[]>;
}

interface DomainNovaSlot {
  readonly id: number;
  readonly kind: DomainNovaKind;
  readonly spec: DomainNovaSpec;
  readonly root: THREE.Group;
  readonly groundLayer: THREE.Group;
  readonly domeLayer: THREE.Group;
  readonly crownLayer: THREE.Group;
  readonly haloLayer: THREE.Group;
  readonly shadedMat: THREE.MeshBasicMaterial;
  readonly primaryMat: THREE.MeshBasicMaterial;
  readonly secondaryMat: THREE.MeshBasicMaterial;
  readonly darkCoreMat: THREE.MeshBasicMaterial;
  readonly domeMat: THREE.ShaderMaterial;
  readonly parts: Record<string, THREE.Object3D>;
  readonly partLists: Record<string, THREE.Object3D[]>;
  active: boolean;
  mode: 'timed' | 'synced';
  syncKey: string | number | null;
  syncStamp: number;
  spawnOrder: number;
  age: number;
  duration: number;
  radius: number;
  yaw: number;
  phaseOffset: number;
  readonly primaryRgb: [number, number, number];
  readonly secondaryRgb: [number, number, number];
  readonly phaseScratch: DomainNovaPhaseState;
  readonly handle: {
    id: number;
    kind: DomainNovaKind;
    stage: DomainNovaStage;
    progress: number;
    radius: number;
    active: boolean;
  };
}

function evaluateNovaPhase(uRaw: number, out: DomainNovaPhaseState): DomainNovaPhaseState {
  const u = clamp(uRaw, 0, 1);
  out.u = u;

  if (u < CHARGE_END) {
    const c = u / CHARGE_END;
    const pull = smoothstep(0, 1, c);
    out.stage = 'charge';
    out.charge = c;
    out.detonation = 0;
    out.hold = 0;
    out.dissolve = 0;
    out.groundScale = lerp(1.18, 0.54, pull);
    out.domeScale = lerp(0.18, 0.34, easeOutExpo(c));
    out.domeAlpha = 0.25 * smoothstep(0, 0.35, c);
    out.petalErupt = lerp(0.16, 0.32, pull);
    out.haloScale = lerp(1.22, 0.48, pull);
    out.shockProgress = 0;
    out.shockAlpha = 0;
    out.visibility = smoothstep(0, 0.18, c);
    out.surge = 0.22 + 0.38 * pull;
  } else if (u < DETONATION_END) {
    const d = (u - CHARGE_END) / (DETONATION_END - CHARGE_END);
    const snap = easeOutExpo(clamp(d / 0.65, 0, 1));
    const overshootBell = Math.sin(clamp(d, 0, 1) * Math.PI);
    out.stage = 'detonation';
    out.charge = 1;
    out.detonation = d;
    out.hold = 0;
    out.dissolve = 0;
    out.groundScale = lerp(0.54, 1.0, snap) + 0.16 * overshootBell;
    out.domeScale = lerp(0.34, 1.0, easeOutBack(clamp(d * 1.08, 0, 1), 1.45)) + 0.16 * overshootBell;
    out.domeAlpha = lerp(0.32, 1.0, smoothstep(0, 0.28, d));
    out.petalErupt = lerp(0.32, 1.0, easeOutBack(clamp(d * 1.12, 0, 1), 1.6)) + 0.16 * overshootBell;
    out.haloScale = lerp(0.48, 1.0, easeOutBack(clamp(d * 1.05, 0, 1), 1.4)) + 0.14 * overshootBell;
    out.shockProgress = easeOutExpo(clamp(d, 0, 1));
    out.shockAlpha = smoothstep(0.0, 0.18, d) * (1 - smoothstep(0.75, 1.0, d) * 0.35);
    out.visibility = 1.0;
    out.surge = 0.62 + 0.38 * overshootBell;
  } else if (u < HOLD_END) {
    const h = (u - DETONATION_END) / (HOLD_END - DETONATION_END);
    const settle = smoothstep(0, 0.22, h);
    out.stage = 'hold';
    out.charge = 1;
    out.detonation = 1;
    out.hold = h;
    out.dissolve = 0;
    out.groundScale = lerp(1.04, 1.0, settle);
    out.domeScale = lerp(1.04, 1.0, settle);
    out.domeAlpha = 1.0;
    out.petalErupt = lerp(1.04, 1.0, settle);
    out.haloScale = lerp(1.04, 1.0, settle);
    // Smooth shockwave tail continuation & fade (zero 1-frame pop-off!)
    const tail = clamp(h / 0.30, 0, 1);
    out.shockProgress = 1.0 + 0.42 * tail;
    out.shockAlpha = 0.65 * (1 - smoothstep(0, 1, tail));
    out.visibility = 1.0;
    out.surge = lerp(0.68, 0.42, h);
  } else {
    const f = (u - HOLD_END) / (1.0 - HOLD_END);
    const collapse = smoothstep(0, 1, f);
    out.stage = 'dissolve';
    out.charge = 1;
    out.detonation = 1;
    out.hold = 1;
    out.dissolve = f;
    out.groundScale = lerp(1.0, 0.72, collapse);
    out.domeScale = lerp(1.0, 0.32, collapse);
    out.domeAlpha = 1 - smoothstep(0, 0.86, f);
    out.petalErupt = lerp(1.0, 0.14, collapse);
    out.haloScale = lerp(1.0, 0.24, collapse);
    out.shockProgress = 1.42;
    out.shockAlpha = 0;
    out.visibility = 1 - smoothstep(0.14, 1.0, f);
    out.surge = lerp(0.42, 0.0, collapse);
  }
  return out;
}

// ============================================================================
// 4. Sculpted Domain-Expansion Nova Builders & Animators (4 Archetypes)
// ============================================================================

const SG_SOLAR_PETAL_COUNT = 12;
const SG_SOLAR_SPOKE_COUNT = 8;
const SG_SOLAR_EMBER_COUNT = 12;
const SG_SOLAR_SHOCK_COUNT = 12;
const SG_SOLAR_HALO_Y = 4.20;
const SG_SOLAR_PETAL_RADIUS = 2.74;

const SG_GLACIAL_GLACIER_COUNT = 8;
const SG_GLACIAL_POINT_COUNT = 6;
const SG_GLACIAL_MOTE_COUNT = 10;
const SG_GLACIAL_SHOCK_COUNT = 6;
const SG_GLACIAL_HALO_Y = 4.40;
const SG_GLACIAL_RADIUS = 2.78;

/**
 * Builds a beveled faceted horizontal shockwave bar/chevron lying strictly at y >= 0
 * so anchoring at y = 0.032 guarantees minY >= 0.032 across every scale value.
 */
function sgBuildShockBarGeo(
  halfW: number,
  halfD: number,
  crestH: number,
  curveBack: number,
): THREE.BufferGeometry {
  // 5 stations along tangential X: sharp tapered tips at +-halfW, beveled crest across center
  const stations: readonly [number, number, number, number][] = [
    [-halfW, halfD * 0.14, crestH * 0.12, -curveBack],
    [-halfW * 0.52, halfD * 0.86, crestH * 0.84, -curveBack * 0.25],
    [0, halfD, crestH, 0],
    [halfW * 0.52, halfD * 0.86, crestH * 0.84, -curveBack * 0.25],
    [halfW, halfD * 0.14, crestH * 0.12, -curveBack],
  ];
  const pos: number[] = [];
  const idx: number[] = [];

  for (let i = 0; i < stations.length; i++) {
    const [x, d, h, zOff] = stations[i];
    // 4-point diamond cross-section in YZ, strictly y >= 0
    pos.push(
      x, h * 0.22, zOff - d, // 0: inner edge
      x, h, zOff,            // 1: top crest
      x, h * 0.22, zOff + d, // 2: outer edge
      x, 0, zOff,            // 3: grounded keel (y === 0)
    );
  }

  for (let i = 0; i < stations.length - 1; i++) {
    const a = i * 4;
    const b = (i + 1) * 4;
    for (let p = 0; p < 4; p++) {
      const pn = (p + 1) % 4;
      idx.push(a + p, b + p, a + pn, a + pn, b + p, b + pn);
    }
  }
  // End caps
  idx.push(0, 2, 1, 0, 3, 2);
  const last = (stations.length - 1) * 4;
  idx.push(last + 0, last + 1, last + 2, last + 0, last + 2, last + 3);

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  indexed.setIndex(idx);
  const geo = indexed.toNonIndexed();
  indexed.dispose();
  geo.computeVertexNormals();
  return geo;
}

/** Builds a faceted beveled bipyramid mote/shard centered vertically around y = 0. */
function sgBuildDiamondMoteGeo(
  radius: number,
  halfHeight: number,
  sides: number,
): THREE.BufferGeometry {
  const rings: LoftRing[] = [
    { y: -halfHeight, rx: 0.006, rz: 0.006 },
    { y: -halfHeight * 0.18, rx: radius * 0.92, rz: radius * 0.92 },
    { y: halfHeight * 0.16, rx: radius, rz: radius },
    { y: halfHeight, rx: 0.006, rz: 0.006 },
  ];
  return buildNovaLoftGeo(rings, sides, 0x808080, 0xb0b0b0, {
    capTop: true,
    capBottom: true,
    bakeColor: false,
  });
}

/** Builds a faceted dark-core central boss hub centered vertically around y = 0. */
function sgBuildHubBossGeo(
  radius: number,
  halfHeight: number,
  sides: number,
): THREE.BufferGeometry {
  const rings: LoftRing[] = [
    { y: -halfHeight, rx: radius * 0.18, rz: radius * 0.18 },
    { y: -halfHeight * 0.25, rx: radius, rz: radius },
    { y: halfHeight * 0.25, rx: radius, rz: radius },
    { y: halfHeight, rx: radius * 0.18, rz: radius * 0.18 },
  ];
  return buildNovaLoftGeo(rings, sides, 0x404040, 0x606060, {
    capTop: true,
    capBottom: true,
    bakeColor: false,
  });
}

/** Builds a faceted crystal spearhead pointing radially along +X from rStart to rEnd. */
function sgBuildCrystalTipGeo(
  rStart: number,
  rEnd: number,
  halfW: number,
  halfThickY: number,
): THREE.BufferGeometry {
  const len = Math.max(0.05, rEnd - rStart);
  const rings: LoftRing[] = [
    { y: 0, rx: halfThickY * 0.68, rz: halfW * 0.62 },
    { y: len * 0.28, rx: halfThickY, rz: halfW, frontCrest: halfW * 0.18, backCrest: halfW * 0.18 },
    { y: len * 0.72, rx: halfThickY * 0.56, rz: halfW * 0.52 },
    { y: len, rx: 0.006, rz: 0.006 },
  ];
  const geo = buildNovaLoftGeo(rings, 4, 0x808080, 0xb0b0b0, {
    capTop: true,
    capBottom: true,
    bakeColor: false,
  });
  geo.rotateZ(-Math.PI * 0.5);
  geo.translate(rStart, 0, 0);
  geo.computeVertexNormals();
  return geo;
}

/** Builds a sculpted antique-bronze astrolabe sunburst fin pointing radially along +X (rStart..rEnd). */
function sgBuildAstrolabeFinGeo(
  rStart: number,
  rEnd: number,
  halfW: number,
  halfThickY: number,
  baseHex: number,
  rimHex: number,
): THREE.BufferGeometry {
  const len = Math.max(0.05, rEnd - rStart);
  const rings: LoftRing[] = [
    { y: 0, rx: halfThickY * 0.85, rz: halfW },
    { y: len * 0.45, rx: halfThickY, rz: halfW * 0.82 },
    { y: len, rx: halfThickY * 0.28, rz: halfW * 0.20 },
  ];
  const geo = buildNovaLoftGeo(rings, 4, baseHex, rimHex, {
    capTop: true,
    capBottom: true,
    bakeColor: false,
  });
  geo.rotateZ(-Math.PI * 0.5);
  geo.translate(rStart, 0, 0);
  geo.computeVertexNormals();
  return bakeNovaSculptedGeo(geo, baseHex, rimHex, {
    aoStrength: 0.24,
    metallicSpec: 0.42,
  });
}

// ----------------------------------------------------------------------------
// Archetype 1: Solar Corona Nova
// ----------------------------------------------------------------------------

function buildSolarNovaSlot(ctx: DomainNovaBuildCtx): void {
  // 1. Ground Layer (strictly staggered tiers: y = 0.015, 0.021, 0.026, 0.032)
  const groundCrownGeo = ctx.trackGeo(
    buildNovaRingXZGeo(2.42, 3.16, 0.0151, 0.024, 36, {
      scallopFreq: 12,
      scallopAmp: 0.09,
      shade: { baseHex: 0x8c5616, rimHex: 0xdca434, metallicSpec: 0.40 },
    }),
  );
  const groundCrown = new THREE.Mesh(groundCrownGeo, ctx.shadedMat);
  groundCrown.name = 'sg_solar_ground_crown_ring';
  ctx.groundLayer.add(groundCrown);

  const groundRuneGeo = ctx.trackGeo(
    buildNovaRingXZGeo(1.78, 2.10, 0.021, 0.018, 36, {
      scallopFreq: 12,
      scallopAmp: 0.04,
    }),
  );
  const groundRune = new THREE.Mesh(groundRuneGeo, ctx.primaryMat);
  groundRune.name = 'sg_solar_ground_rune_ring';
  ctx.groundLayer.add(groundRune);
  ctx.parts.sgSolarRuneRing = groundRune;

  const groundScorchGeo = ctx.trackGeo(
    buildNovaRingXZGeo(0.82, 1.35, 0.026, 0.014, 24),
  );
  const groundScorch = new THREE.Mesh(groundScorchGeo, ctx.darkCoreMat);
  groundScorch.name = 'sg_solar_ground_scorch_ring';
  ctx.groundLayer.add(groundScorch);

  // Smooth expanding 12-segment shockwave ring anchored strictly at y = 0.032 (r = 2.10..2.52)
  const shockGroup = new THREE.Group();
  shockGroup.name = 'sg_solar_shockwave_group';
  ctx.groundLayer.add(shockGroup);

  const shockSegGeo = ctx.trackGeo(sgBuildShockBarGeo(0.56, 0.21, 0.028, 0.055));
  const shockSegs: THREE.Object3D[] = [];
  for (let i = 0; i < SG_SOLAR_SHOCK_COUNT; i++) {
    const a = (i / SG_SOLAR_SHOCK_COUNT) * TAU;
    const seg = new THREE.Mesh(shockSegGeo, ctx.primaryMat);
    seg.name = `sg_solar_shock_seg_${i}`;
    seg.position.set(Math.sin(a) * 2.31, 0.032, Math.cos(a) * 2.31);
    seg.rotation.y = a;
    seg.visible = false;
    shockGroup.add(seg);
    shockSegs.push(seg);
  }
  ctx.partLists.sgSolarShockSegs = shockSegs;

  // 2. Dome Layer (dark-ochre core + solar-gold Fresnel hemispherical wave shell)
  const domeGeo = ctx.trackGeo(buildNovaDomeGeo(2.45, 2.30, 0.026, 28, 14));
  const domeMesh = new THREE.Mesh(domeGeo, ctx.domeMat);
  domeMesh.name = 'sg_solar_corona_dome';
  ctx.domeLayer.add(domeMesh);

  // 3. Crown Layer (12 Sculpted Gilded Sun-Crown Petals + warm-amber inner ridge blades)
  const petalShellGeo = ctx.trackGeo(
    buildNovaPetalGeo(0.28, 0.14, 1.45, 5, {
      curveZ: 0.24,
      shade: { baseHex: 0x8e5818, rimHex: 0xdfa636, metallicSpec: 0.42 },
    }),
  );
  const petalRidgeGeo = ctx.trackGeo(
    buildNovaPetalGeo(0.095, 0.12, 1.32, 4, { curveZ: 0.21 }),
  );
  const solarPetals: THREE.Object3D[] = [];
  for (let i = 0; i < SG_SOLAR_PETAL_COUNT; i++) {
    const a = (i / SG_SOLAR_PETAL_COUNT) * TAU;
    const pivot = new THREE.Group();
    pivot.name = `sg_solar_petal_pivot_${i}`;
    pivot.rotation.order = 'YXZ';
    pivot.position.set(
      Math.sin(a) * SG_SOLAR_PETAL_RADIUS,
      0.022,
      Math.cos(a) * SG_SOLAR_PETAL_RADIUS,
    );
    pivot.rotation.y = a;

    const shellMesh = new THREE.Mesh(petalShellGeo, ctx.shadedMat);
    shellMesh.name = `sg_solar_petal_shell_${i}`;
    pivot.add(shellMesh);

    const ridgeMesh = new THREE.Mesh(petalRidgeGeo, ctx.secondaryMat);
    ridgeMesh.name = `sg_solar_petal_ridge_${i}`;
    ridgeMesh.position.set(0, 0.045, -0.026);
    pivot.add(ridgeMesh);

    ctx.crownLayer.add(pivot);
    solarPetals.push(pivot);
  }
  ctx.partLists.sgSolarPetals = solarPetals;

  // 4. Halo Layer (Grand Tilted Overhead Sunburst Astrolabe Halo at y = 4.20m, r = 2.60m)
  const haloGroup = new THREE.Group();
  haloGroup.name = 'sg_solar_astrolabe_halo';
  haloGroup.position.set(0, SG_SOLAR_HALO_Y, 0);
  haloGroup.rotation.x = 0.36;
  ctx.haloLayer.add(haloGroup);
  ctx.parts.sgSolarHalo = haloGroup;

  // Outer rotating astrolabe bezel assembly (r = 2.12..2.60)
  const outerRingGroup = new THREE.Group();
  outerRingGroup.name = 'sg_solar_astrolabe_outer_group';
  haloGroup.add(outerRingGroup);
  ctx.parts.sgSolarOuterRing = outerRingGroup;

  const outerBronzeGeo = ctx.trackGeo(
    buildNovaRingXZGeo(2.24, 2.60, -0.055, 0.11, 36, {
      scallopFreq: 12,
      scallopAmp: 0.032,
      shade: { baseHex: 0x7a4c18, rimHex: 0xd49c32, metallicSpec: 0.42 },
    }),
  );
  const outerBronzeMesh = new THREE.Mesh(outerBronzeGeo, ctx.shadedMat);
  outerBronzeMesh.name = 'sg_solar_astrolabe_outer_ring';
  outerRingGroup.add(outerBronzeMesh);

  const innerGoldRimGeo = ctx.trackGeo(
    buildNovaRingXZGeo(2.12, 2.22, -0.024, 0.048, 36),
  );
  const innerGoldRimMesh = new THREE.Mesh(innerGoldRimGeo, ctx.primaryMat);
  innerGoldRimMesh.name = 'sg_solar_astrolabe_inner_rim';
  outerRingGroup.add(innerGoldRimMesh);

  const finGeo = ctx.trackGeo(
    sgBuildAstrolabeFinGeo(2.26, 2.60, 0.095, 0.072, 0x8a5618, 0xdfa636),
  );
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU;
    const fin = new THREE.Mesh(finGeo, ctx.shadedMat);
    fin.name = `sg_solar_astrolabe_fin_${i}`;
    fin.rotation.y = -a;
    outerRingGroup.add(fin);
  }

  // Inner counter-rotating gilded compass ring (r = 1.38..1.66)
  const innerRingGroup = new THREE.Group();
  innerRingGroup.name = 'sg_solar_inner_compass_ring';
  haloGroup.add(innerRingGroup);
  ctx.parts.sgSolarInnerRing = innerRingGroup;

  const compassBronzeGeo = ctx.trackGeo(
    buildNovaRingXZGeo(1.38, 1.66, -0.042, 0.084, 24, {
      scallopFreq: 8,
      scallopAmp: 0.04,
      shade: { baseHex: 0x865418, rimHex: 0xdca636, metallicSpec: 0.42 },
    }),
  );
  const compassBronzeMesh = new THREE.Mesh(compassBronzeGeo, ctx.shadedMat);
  compassBronzeMesh.name = 'sg_solar_compass_bronze_ring';
  innerRingGroup.add(compassBronzeMesh);

  const compassGlowGeo = ctx.trackGeo(
    buildNovaRingXZGeo(1.28, 1.38, -0.02, 0.04, 24),
  );
  const compassGlowMesh = new THREE.Mesh(compassGlowGeo, ctx.secondaryMat);
  compassGlowMesh.name = 'sg_solar_compass_glow_ring';
  innerRingGroup.add(compassGlowMesh);

  // 8 Counter-Rotating Bronze Spokes (r = 0.42..2.30) + Central Sun-Boss Hub
  const spokesGroup = new THREE.Group();
  spokesGroup.name = 'sg_solar_astrolabe_spokes';
  haloGroup.add(spokesGroup);
  ctx.parts.sgSolarSpokes = spokesGroup;

  const spokeGeo = ctx.trackGeo(
    buildNovaTubeGeo(
      [
        [0.42, 0, 0],
        [1.05, 0.015, 0],
        [1.72, 0.012, 0],
        [2.30, 0, 0],
      ],
      [0.044, 0.052, 0.036, 0.046],
      4,
      {
        capEnds: true,
        aspect: 1.25,
        shade: { baseHex: 0x7a4c18, rimHex: 0xd49c32, metallicSpec: 0.42 },
      },
    ),
  );
  for (let i = 0; i < SG_SOLAR_SPOKE_COUNT; i++) {
    const a = (i / SG_SOLAR_SPOKE_COUNT) * TAU;
    const spoke = new THREE.Mesh(spokeGeo, ctx.shadedMat);
    spoke.name = `sg_solar_astrolabe_spoke_${i}`;
    spoke.rotation.y = -a;
    spokesGroup.add(spoke);
  }

  const hubCoreGeo = ctx.trackGeo(sgBuildHubBossGeo(0.36, 0.16, 8));
  const hubCore = new THREE.Mesh(hubCoreGeo, ctx.darkCoreMat);
  hubCore.name = 'sg_solar_hub_core';
  spokesGroup.add(hubCore);

  const hubRingGeo = ctx.trackGeo(buildNovaRingXZGeo(0.35, 0.47, -0.028, 0.056, 16));
  const hubRing = new THREE.Mesh(hubRingGeo, ctx.primaryMat);
  hubRing.name = 'sg_solar_hub_ring';
  spokesGroup.add(hubRing);

  const hubStarGeo = ctx.trackGeo(
    buildNovaStarXZGeo(0.62, 0.34, 8, 0.044, {
      shade: { baseHex: 0x8c5616, rimHex: 0xdfa636, metallicSpec: 0.42 },
    }),
  );
  const hubStar = new THREE.Mesh(hubStarGeo, ctx.shadedMat);
  hubStar.name = 'sg_solar_hub_star';
  spokesGroup.add(hubStar);

  // 12 Ascending Diamond Ember-Motes (y = 0.45..4.10m, r = 1.65..2.85)
  const emberGeo = ctx.trackGeo(sgBuildDiamondMoteGeo(0.088, 0.18, 4));
  const embers: THREE.Object3D[] = [];
  for (let i = 0; i < SG_SOLAR_EMBER_COUNT; i++) {
    const mat = i % 2 === 0 ? ctx.primaryMat : ctx.secondaryMat;
    const ember = new THREE.Mesh(emberGeo, mat);
    ember.name = `sg_solar_ember_${i}`;
    ctx.haloLayer.add(ember);
    embers.push(ember);
  }
  ctx.partLists.sgSolarEmbers = embers;
}

function animateSolarNova(
  slot: DomainNovaSlot,
  ph: DomainNovaPhaseState,
  t: number,
): void {
  const rScale = slot.radius / slot.spec.defaultRadius;
  const phase = slot.phaseOffset;
  const vis = clamp(ph.visibility, 0, 1);

  // Clamped HDR <= 1.68 & smooth visibility fade
  const hdrGain = 0.88 + 0.14 * ph.surge;
  setNovaHDR(
    slot.primaryMat.color,
    slot.primaryRgb[0] * hdrGain,
    slot.primaryRgb[1] * hdrGain,
    slot.primaryRgb[2] * hdrGain,
    1.68,
  );
  setNovaHDR(
    slot.secondaryMat.color,
    slot.secondaryRgb[0] * hdrGain,
    slot.secondaryRgb[1] * hdrGain,
    slot.secondaryRgb[2] * hdrGain,
    1.68,
  );
  slot.shadedMat.opacity = vis;
  slot.darkCoreMat.opacity = vis * 0.96;
  slot.primaryMat.opacity = vis * (0.78 + 0.16 * ph.surge);
  slot.secondaryMat.opacity = vis * (0.74 + 0.16 * ph.surge);

  // 1. Ground Layer rotation & smooth 12-segment shockwave (minY >= 0.015 strictly)
  const runeRing = slot.parts.sgSolarRuneRing;
  if (runeRing) {
    runeRing.rotation.y = t * 0.42 + phase;
  }

  const shockSegs = slot.partLists.sgSolarShockSegs;
  if (shockSegs) {
    const sAlpha = clamp(ph.shockAlpha, 0, 1);
    const sVis = sAlpha > 0.012;
    const sProg = ph.shockProgress;
    const sRadius = sProg <= 1.0
      ? lerp(0.58, 2.31, sProg)
      : 2.31 + (sProg - 1.0) * 1.45;
    const sWidth = (0.34 + 0.66 * sAlpha) * (0.48 + 0.56 * clamp(sProg, 0, 1.35));
    const sHeight = Math.max(0.08, sAlpha);
    const sDepth = Math.max(0.025, sAlpha);
    for (let i = 0; i < shockSegs.length; i++) {
      const seg = shockSegs[i];
      seg.visible = sVis;
      if (sVis) {
        const a = (i / SG_SOLAR_SHOCK_COUNT) * TAU + sProg * 0.18;
        seg.position.set(Math.sin(a) * sRadius, 0.032, Math.cos(a) * sRadius);
        seg.rotation.y = a;
        seg.scale.set(sWidth, sHeight, sDepth);
      }
    }
  }

  // 2. Dome Layer (safe base compensation so minY >= 0.026 at every scale!)
  const domeBreath = 1.0 + 0.022 * Math.sin(t * 3.1 + phase) * ph.hold * (1 - ph.dissolve);
  const dXZ = rScale * ph.domeScale * domeBreath;
  const dY = rScale * ph.domeScale * (0.94 + 0.08 * ph.surge) * domeBreath;
  slot.domeLayer.scale.set(dXZ, dY, dXZ);
  slot.domeLayer.position.y = Math.max(0, 0.026 * (1 - dY));
  slot.domeLayer.rotation.y = t * 0.24 + phase;
  slot.domeLayer.visible = ph.domeAlpha > 0.008;

  // 3. Crown Layer: 12 Sculpted Gilded Sun-Crown Petals (minY >= 0.022 always!)
  const petals = slot.partLists.sgSolarPetals;
  if (petals) {
    let baseTilt: number;
    let baseRadius: number;
    let baseSX: number;
    let baseSY: number;

    if (ph.stage === 'charge') {
      const c = smoothstep(0, 1, ph.charge);
      baseTilt = lerp(-0.22, -0.42, c);
      baseRadius = lerp(2.86, 2.38, c);
      baseSX = lerp(0.56, 0.72, c);
      baseSY = lerp(0.32, 0.62, c);
    } else if (ph.stage === 'detonation') {
      const d = clamp(ph.detonation, 0, 1);
      const snap = easeOutBack(clamp(d * 1.12, 0, 1), 1.55);
      const bell = Math.sin(d * Math.PI);
      baseTilt = lerp(-0.42, 0.22, clamp(snap, 0, 1.2)) + 0.14 * bell;
      baseRadius = SG_SOLAR_PETAL_RADIUS * (0.92 + 0.16 * ph.petalErupt);
      baseSX = lerp(0.72, 1.04, clamp(d * 1.15, 0, 1)) + 0.08 * bell;
      baseSY = clamp(ph.petalErupt, 0.30, 1.18);
    } else if (ph.stage === 'hold') {
      const settle = smoothstep(0, 0.22, ph.hold);
      baseTilt = lerp(0.26, 0.20, settle);
      baseRadius = SG_SOLAR_PETAL_RADIUS;
      baseSX = lerp(1.04, 1.0, settle);
      baseSY = ph.petalErupt;
    } else {
      const f = smoothstep(0, 1, ph.dissolve);
      baseTilt = lerp(0.20, -0.08, f);
      baseRadius = lerp(SG_SOLAR_PETAL_RADIUS, 2.12, f);
      baseSX = lerp(1.0, 0.44, f);
      baseSY = lerp(1.0, 0.22, f);
    }

    const holdShimmer = ph.stage === 'hold' ? 1.0 : ph.stage === 'detonation' ? 0.35 : 0.15;
    for (let i = 0; i < petals.length; i++) {
      const pivot = petals[i];
      const a = (i / SG_SOLAR_PETAL_COUNT) * TAU;
      const wave = Math.sin(t * 3.4 + i * (TAU / SG_SOLAR_PETAL_COUNT) + phase);
      const tilt = baseTilt + 0.055 * wave * holdShimmer;
      const pSX = baseSX * (1.0 + 0.03 * wave * holdShimmer) * rScale;
      const pSY = baseSY * (1.0 + 0.05 * wave * holdShimmer) * rScale;
      const pSZ = pSX;
      const rad = (baseRadius + 0.045 * wave * holdShimmer) * rScale;

      // Exact grounding lift prevents any base vertex from ever dropping below y = 0.022
      const lift = Math.abs(Math.sin(tilt)) * 0.165 * pSZ;
      pivot.position.set(Math.sin(a) * rad, 0.022 + lift, Math.cos(a) * rad);
      pivot.rotation.y = a;
      pivot.rotation.x = tilt;
      pivot.scale.set(pSX, pSY, pSZ);
    }
  }

  // 4. Halo Layer: Grand Tilted Sunburst Astrolabe (y = 4.20m) & 12 Ascending Embers
  const halo = slot.parts.sgSolarHalo;
  if (halo) {
    const hover = 0.065 * Math.sin(t * 2.1 + phase);
    const chargeDip = ph.stage === 'charge' ? -0.18 * (1 - ph.charge) : 0;
    const alt = SG_SOLAR_HALO_Y * lerp(0.84, 1.0, clamp(rScale, 0.4, 1.8));
    halo.position.set(0, alt + hover + chargeDip, 0);
    halo.rotation.x = 0.36 + 0.035 * Math.sin(t * 1.7 + phase);
    halo.rotation.z = 0.035 * Math.cos(t * 1.3 + phase);
    const hScale = Math.max(0.08, rScale * ph.haloScale);
    halo.scale.setScalar(hScale);
    halo.visible = vis > 0.01;
  }

  const outerRing = slot.parts.sgSolarOuterRing;
  if (outerRing) {
    outerRing.rotation.y = t * 0.48 + phase;
  }
  const spokes = slot.parts.sgSolarSpokes;
  if (spokes) {
    spokes.rotation.y = -t * 0.92 + phase * 0.5;
  }
  const innerRing = slot.parts.sgSolarInnerRing;
  if (innerRing) {
    innerRing.rotation.y = t * 1.28 - phase;
  }

  const embers = slot.partLists.sgSolarEmbers;
  if (embers) {
    const moteVis = vis > 0.015;
    for (let i = 0; i < embers.length; i++) {
      const ember = embers[i];
      ember.visible = moteVis;
      if (!moteVis) continue;
      const frac = i / SG_SOLAR_EMBER_COUNT;
      const cycle = (t * (0.28 + 0.05 * (i % 3)) + frac + phase * 0.16) % 1.0;
      const yPos = lerp(0.45, 4.10, cycle);
      const radBase = lerp(1.65, 2.85, (i * 0.37 + 0.5 * Math.sin(cycle * Math.PI)) % 1.0);
      const rad = radBase * rScale * (0.76 + 0.24 * ph.haloScale);
      const ang = frac * TAU + t * 1.05 + cycle * 2.4 + phase;
      const fade = Math.sin(cycle * Math.PI);
      const eScale = (0.48 + 0.62 * fade) * (0.75 + 0.30 * ph.surge) * clamp(rScale, 0.5, 1.6);
      ember.position.set(Math.cos(ang) * rad, yPos, Math.sin(ang) * rad);
      ember.rotation.set(t * 2.4 + i, t * 3.1 + i * 0.7, t * 1.8);
      ember.scale.setScalar(eScale);
    }
  }
}

// ----------------------------------------------------------------------------
// Archetype 2: Glacial Absolute Zero
// ----------------------------------------------------------------------------

function buildGlacialNovaSlot(ctx: DomainNovaBuildCtx): void {
  // 1. Ground Layer (strictly staggered tiers: y = 0.015, 0.021, 0.026, 0.032)
  const hexSealGeo = ctx.trackGeo(
    buildNovaRingXZGeo(2.40, 3.18, 0.0151, 0.025, 6, {
      scallopFreq: 6,
      scallopAmp: 0.07,
      shade: { baseHex: 0x1e4872, rimHex: 0x7cd4f6, metallicSpec: 0.44 },
    }),
  );
  const hexSeal = new THREE.Mesh(hexSealGeo, ctx.shadedMat);
  hexSeal.name = 'sg_glacial_ground_hex_seal';
  ctx.groundLayer.add(hexSeal);

  const frostRuneGeo = ctx.trackGeo(
    buildNovaRingXZGeo(1.68, 2.22, 0.021, 0.018, 24, {
      scallopFreq: 6,
      scallopAmp: 0.14,
    }),
  );
  const frostRune = new THREE.Mesh(frostRuneGeo, ctx.primaryMat);
  frostRune.name = 'sg_glacial_ground_frost_rune';
  ctx.groundLayer.add(frostRune);
  ctx.parts.sgFrostRuneRing = frostRune;

  const abyssHexGeo = ctx.trackGeo(
    buildNovaRingXZGeo(0.45, 1.32, 0.026, 0.015, 6),
  );
  const abyssHex = new THREE.Mesh(abyssHexGeo, ctx.darkCoreMat);
  abyssHex.name = 'sg_glacial_ground_abyss_hex';
  ctx.groundLayer.add(abyssHex);

  // Smooth expanding hexagonal frost shockwave anchored strictly at y = 0.032
  const frostShockGroup = new THREE.Group();
  frostShockGroup.name = 'sg_glacial_shockwave_group';
  ctx.groundLayer.add(frostShockGroup);

  const frostShockGeo = ctx.trackGeo(sgBuildShockBarGeo(1.18, 0.19, 0.030, 0.0));
  const frostShockSegs: THREE.Object3D[] = [];
  for (let i = 0; i < SG_GLACIAL_SHOCK_COUNT; i++) {
    const a = (i / SG_GLACIAL_SHOCK_COUNT) * TAU;
    const seg = new THREE.Mesh(frostShockGeo, ctx.secondaryMat);
    seg.name = `sg_glacial_shock_seg_${i}`;
    seg.position.set(Math.sin(a) * 2.08, 0.032, Math.cos(a) * 2.08);
    seg.rotation.y = a;
    seg.visible = false;
    frostShockGroup.add(seg);
    frostShockSegs.push(seg);
  }
  ctx.partLists.sgFrostShockSegs = frostShockSegs;

  // 2. Dome Layer (translucent faceted frosted-prism hemispherical dome wave)
  const prismDomeGeo = ctx.trackGeo(
    buildNovaDomeGeo(2.44, 2.32, 0.026, 12, 10, {
      facetFreq: 6,
      facetAmp: 0.04,
      flatFaceted: true,
    }),
  );
  const prismDome = new THREE.Mesh(prismDomeGeo, ctx.domeMat);
  prismDome.name = 'sg_glacial_prism_dome';
  ctx.domeLayer.add(prismDome);

  // 3. Crown Layer (8 Outward-Swept Faceted Sapphire-Ice Crystal Glaciers at r = 2.78, y = 0.022)
  const glacierMainGeo = ctx.trackGeo(
    buildNovaPetalGeo(0.36, 0.24, 2.25, 5, {
      curveZ: 0.46,
      shade: { baseHex: 0x225a88, rimHex: 0x90e0ff, metallicSpec: 0.44 },
    }),
  );
  const cryoVeinGeo = ctx.trackGeo(
    buildNovaPetalGeo(0.12, 0.17, 2.00, 4, { curveZ: 0.39 }),
  );
  const basalSpurGeo = ctx.trackGeo(
    buildNovaPetalGeo(0.17, 0.13, 0.94, 5, {
      curveZ: 0.26,
      shade: { baseHex: 0x1a4a74, rimHex: 0x7cd4f6, metallicSpec: 0.40 },
    }),
  );

  const glaciers: THREE.Object3D[] = [];
  for (let i = 0; i < SG_GLACIAL_GLACIER_COUNT; i++) {
    const a = (i / SG_GLACIAL_GLACIER_COUNT) * TAU;
    const pivot = new THREE.Group();
    pivot.name = `sg_glacial_glacier_${i}`;
    pivot.rotation.order = 'YXZ';
    pivot.position.set(
      Math.sin(a) * SG_GLACIAL_RADIUS,
      0.022,
      Math.cos(a) * SG_GLACIAL_RADIUS,
    );
    pivot.rotation.y = a;

    const mainMesh = new THREE.Mesh(glacierMainGeo, ctx.shadedMat);
    mainMesh.name = `sg_glacial_glacier_shell_${i}`;
    pivot.add(mainMesh);

    const veinMesh = new THREE.Mesh(cryoVeinGeo, ctx.primaryMat);
    veinMesh.name = `sg_glacial_glacier_vein_${i}`;
    veinMesh.position.set(0, 0.055, -0.048);
    pivot.add(veinMesh);

    const spurMesh = new THREE.Mesh(basalSpurGeo, ctx.shadedMat);
    spurMesh.name = `sg_glacial_glacier_spur_${i}`;
    const sideSign = i % 2 === 0 ? 1 : -1;
    spurMesh.position.set(sideSign * 0.23, 0.032, 0.08);
    spurMesh.rotation.y = sideSign * 0.26;
    spurMesh.rotation.z = -sideSign * 0.12;
    pivot.add(spurMesh);

    ctx.crownLayer.add(pivot);
    glaciers.push(pivot);
  }
  ctx.partLists.sgFrostGlaciers = glaciers;

  // 4. Halo Layer (Overhead Spinning 6-Point Glacial Snowflake Crown at y = 4.40m, tilt 0.30)
  const frostCrown = new THREE.Group();
  frostCrown.name = 'sg_glacial_snowflake_crown';
  frostCrown.position.set(0, SG_GLACIAL_HALO_Y, 0);
  frostCrown.rotation.x = 0.30;
  ctx.haloLayer.add(frostCrown);
  ctx.parts.sgFrostCrown = frostCrown;

  // Rotating outer 6-point snowflake star prism + branch ridges + 6 outer crystal star-tips
  const outerStarGroup = new THREE.Group();
  outerStarGroup.name = 'sg_glacial_outer_star_group';
  frostCrown.add(outerStarGroup);
  ctx.parts.sgFrostOuterStar = outerStarGroup;

  const snowflakeStarGeo = ctx.trackGeo(
    buildNovaStarXZGeo(2.45, 0.92, 6, 0.065, {
      shade: { baseHex: 0x265c8a, rimHex: 0x94e2ff, metallicSpec: 0.44 },
    }),
  );
  const snowflakeStar = new THREE.Mesh(snowflakeStarGeo, ctx.shadedMat);
  snowflakeStar.name = 'sg_glacial_snowflake_star_prism';
  outerStarGroup.add(snowflakeStar);

  const armRidgeGeo = ctx.trackGeo(
    buildNovaTubeGeo(
      [
        [0.54, 0, 0],
        [1.42, 0.018, 0],
        [2.32, 0, 0],
      ],
      [0.044, 0.054, 0.020],
      4,
      {
        capEnds: true,
        aspect: 1.2,
        shade: { baseHex: 0x1e4c76, rimHex: 0x8ee0ff, metallicSpec: 0.44 },
      },
    ),
  );
  const barbPosGeo = ctx.trackGeo(
    buildNovaTubeGeo(
      [
        [1.38, 0, 0],
        [1.82, 0, 0.36],
      ],
      [0.036, 0.014],
      4,
      {
        capEnds: true,
        shade: { baseHex: 0x1e4c76, rimHex: 0x8ee0ff, metallicSpec: 0.44 },
      },
    ),
  );
  const barbNegGeo = ctx.trackGeo(
    buildNovaTubeGeo(
      [
        [1.38, 0, 0],
        [1.82, 0, -0.36],
      ],
      [0.036, 0.014],
      4,
      {
        capEnds: true,
        shade: { baseHex: 0x1e4c76, rimHex: 0x8ee0ff, metallicSpec: 0.44 },
      },
    ),
  );
  const starTipGeo = ctx.trackGeo(sgBuildCrystalTipGeo(2.15, 2.60, 0.14, 0.072));

  for (let i = 0; i < SG_GLACIAL_POINT_COUNT; i++) {
    const a = (i / SG_GLACIAL_POINT_COUNT) * TAU;
    const arm = new THREE.Mesh(armRidgeGeo, ctx.shadedMat);
    arm.name = `sg_glacial_snowflake_arm_${i}`;
    arm.rotation.y = -a;
    outerStarGroup.add(arm);

    const barbL = new THREE.Mesh(barbPosGeo, ctx.shadedMat);
    barbL.name = `sg_glacial_snowflake_barb_l_${i}`;
    barbL.rotation.y = -a;
    outerStarGroup.add(barbL);

    const barbR = new THREE.Mesh(barbNegGeo, ctx.shadedMat);
    barbR.name = `sg_glacial_snowflake_barb_r_${i}`;
    barbR.rotation.y = -a;
    outerStarGroup.add(barbR);

    const tip = new THREE.Mesh(starTipGeo, ctx.secondaryMat);
    tip.name = `sg_glacial_star_tip_${i}`;
    tip.rotation.y = -a;
    outerStarGroup.add(tip);
  }

  // Counter-spinning crystalline cyan filigree hexagon ring (r = 1.38..1.72)
  const innerHexGroup = new THREE.Group();
  innerHexGroup.name = 'sg_glacial_inner_hex_group';
  frostCrown.add(innerHexGroup);
  ctx.parts.sgFrostInnerHex = innerHexGroup;

  const innerHexGeo = ctx.trackGeo(
    buildNovaRingXZGeo(1.38, 1.72, -0.028, 0.056, 6),
  );
  const innerHexMesh = new THREE.Mesh(innerHexGeo, ctx.primaryMat);
  innerHexMesh.name = 'sg_glacial_inner_hex_ring';
  innerHexGroup.add(innerHexMesh);

  const hexagramGeo = ctx.trackGeo(
    buildNovaRingXZGeo(1.76, 1.88, -0.018, 0.036, 6),
  );
  const hexagramMesh = new THREE.Mesh(hexagramGeo, ctx.secondaryMat);
  hexagramMesh.name = 'sg_glacial_inner_hexagram_ring';
  hexagramMesh.rotation.y = Math.PI / 6;
  innerHexGroup.add(hexagramMesh);

  // Central cryo-diamond boss (darkCoreMat) + cyan hex collar
  const cryoBossGeo = ctx.trackGeo(sgBuildHubBossGeo(0.44, 0.18, 6));
  const cryoBoss = new THREE.Mesh(cryoBossGeo, ctx.darkCoreMat);
  cryoBoss.name = 'sg_glacial_hub_boss';
  frostCrown.add(cryoBoss);

  const cryoCollarGeo = ctx.trackGeo(
    buildNovaRingXZGeo(0.42, 0.56, -0.024, 0.048, 6),
  );
  const cryoCollar = new THREE.Mesh(cryoCollarGeo, ctx.primaryMat);
  cryoCollar.name = 'sg_glacial_hub_collar';
  frostCrown.add(cryoCollar);

  // 10 Swirling Diamond Frost Shards (y = 0.50..4.20m)
  const frostShardGeo = ctx.trackGeo(sgBuildDiamondMoteGeo(0.086, 0.21, 6));
  const frostMotes: THREE.Object3D[] = [];
  for (let i = 0; i < SG_GLACIAL_MOTE_COUNT; i++) {
    const mat = i % 2 === 0 ? ctx.primaryMat : ctx.secondaryMat;
    const shard = new THREE.Mesh(frostShardGeo, mat);
    shard.name = `sg_glacial_frost_shard_${i}`;
    ctx.haloLayer.add(shard);
    frostMotes.push(shard);
  }
  ctx.partLists.sgFrostMotes = frostMotes;
}

function animateGlacialNova(
  slot: DomainNovaSlot,
  ph: DomainNovaPhaseState,
  t: number,
): void {
  const rScale = slot.radius / slot.spec.defaultRadius;
  const phase = slot.phaseOffset;
  const vis = clamp(ph.visibility, 0, 1);

  // Clamped HDR <= 1.68 & smooth visibility fade
  const hdrGain = 0.88 + 0.14 * ph.surge;
  setNovaHDR(
    slot.primaryMat.color,
    slot.primaryRgb[0] * hdrGain,
    slot.primaryRgb[1] * hdrGain,
    slot.primaryRgb[2] * hdrGain,
    1.68,
  );
  setNovaHDR(
    slot.secondaryMat.color,
    slot.secondaryRgb[0] * hdrGain,
    slot.secondaryRgb[1] * hdrGain,
    slot.secondaryRgb[2] * hdrGain,
    1.68,
  );
  slot.shadedMat.opacity = vis;
  slot.darkCoreMat.opacity = vis * 0.96;
  slot.primaryMat.opacity = vis * (0.78 + 0.16 * ph.surge);
  slot.secondaryMat.opacity = vis * (0.74 + 0.16 * ph.surge);

  // 1. Ground Layer rotation & smooth hexagonal frost shockwave (minY >= 0.015 strictly)
  const frostRune = slot.parts.sgFrostRuneRing;
  if (frostRune) {
    frostRune.rotation.y = -t * 0.34 + phase;
  }

  const shockSegs = slot.partLists.sgFrostShockSegs;
  if (shockSegs) {
    const sAlpha = clamp(ph.shockAlpha, 0, 1);
    const sVis = sAlpha > 0.012;
    const sProg = ph.shockProgress;
    const apothem = sProg <= 1.0
      ? lerp(0.54, 2.12, sProg)
      : 2.12 + (sProg - 1.0) * 1.38;
    const sWidth = (0.34 + 0.66 * sAlpha) * (0.36 + 0.70 * clamp(sProg, 0, 1.35));
    const sHeight = Math.max(0.08, sAlpha);
    const sDepth = Math.max(0.025, sAlpha);
    for (let i = 0; i < shockSegs.length; i++) {
      const seg = shockSegs[i];
      seg.visible = sVis;
      if (sVis) {
        const a = (i / SG_GLACIAL_SHOCK_COUNT) * TAU;
        seg.position.set(Math.sin(a) * apothem, 0.032, Math.cos(a) * apothem);
        seg.rotation.y = a;
        seg.scale.set(sWidth, sHeight, sDepth);
      }
    }
  }

  // 2. Dome Layer (frosted-prism dome with safe base compensation -> minY >= 0.026)
  const pulse = 1.0 + 0.016 * Math.sin(t * 2.6 + phase) * ph.hold * (1 - ph.dissolve);
  const dXZ = rScale * ph.domeScale * pulse;
  const dY = rScale * ph.domeScale * (0.95 + 0.07 * ph.surge) * pulse;
  slot.domeLayer.scale.set(dXZ, dY, dXZ);
  slot.domeLayer.position.y = Math.max(0, 0.026 * (1 - dY));
  slot.domeLayer.rotation.y = -t * 0.16 + phase;
  slot.domeLayer.visible = ph.domeAlpha > 0.008;

  // 3. Crown Layer: 8 Outward-Swept Faceted Sapphire-Ice Crystal Glaciers (zero dome clipping, minY >= 0.022!)
  const glaciers = slot.partLists.sgFrostGlaciers;
  if (glaciers) {
    let baseTilt: number;
    let baseRadius: number;
    let baseSX: number;
    let baseSY: number;

    if (ph.stage === 'charge') {
      const c = smoothstep(0, 1, ph.charge);
      baseTilt = lerp(-0.08, -0.14, c);
      baseRadius = lerp(2.58, 2.46, c);
      baseSX = lerp(0.54, 0.76, c);
      baseSY = lerp(0.20, 0.42, c);
    } else if (ph.stage === 'detonation') {
      const d = clamp(ph.detonation, 0, 1);
      const snap = easeOutBack(clamp(d * 1.10, 0, 1), 1.50);
      const bell = Math.sin(d * Math.PI);
      baseTilt = lerp(-0.14, 0.12, clamp(snap, 0, 1.2)) + 0.08 * bell;
      baseRadius = SG_GLACIAL_RADIUS * (1.0 + 0.85 * Math.max(0, ph.petalErupt - 1.0));
      baseSX = lerp(0.76, 1.02, clamp(d * 1.15, 0, 1)) + 0.06 * bell;
      baseSY = clamp(ph.petalErupt, 0.22, 1.18);
    } else if (ph.stage === 'hold') {
      const settle = smoothstep(0, 0.22, ph.hold);
      baseTilt = lerp(0.14, 0.10, settle);
      baseRadius = SG_GLACIAL_RADIUS;
      baseSX = lerp(1.03, 1.0, settle);
      baseSY = ph.petalErupt;
    } else {
      const f = smoothstep(0, 1, ph.dissolve);
      baseTilt = lerp(0.10, 0.0, f);
      baseRadius = lerp(SG_GLACIAL_RADIUS, 2.38, f);
      baseSX = lerp(1.0, 0.42, f);
      baseSY = lerp(1.0, 0.18, f);
    }

    const shimmerAmt = ph.stage === 'hold' ? 1.0 : ph.stage === 'detonation' ? 0.30 : 0.12;
    for (let i = 0; i < glaciers.length; i++) {
      const pivot = glaciers[i];
      const a = (i / SG_GLACIAL_GLACIER_COUNT) * TAU;
      const wave = Math.sin(t * 2.8 + i * (TAU / SG_GLACIAL_GLACIER_COUNT) + phase);
      const tilt = baseTilt + 0.03 * wave * shimmerAmt;
      const gSX = baseSX * (1.0 + 0.025 * wave * shimmerAmt) * rScale;
      const gSY = baseSY * (1.0 + 0.038 * wave * shimmerAmt) * rScale;
      const gSZ = gSX;
      const rad = (baseRadius + 0.03 * wave * shimmerAmt) * rScale;

      // Exact grounding compensation for both main glacier (rz=0.19) & basal spur (zMax=0.22)
      const lift = Math.abs(Math.sin(tilt)) * 0.25 * gSZ;
      pivot.position.set(Math.sin(a) * rad, 0.022 + lift, Math.cos(a) * rad);
      pivot.rotation.y = a;
      pivot.rotation.x = tilt;
      pivot.scale.set(gSX, gSY, gSZ);
    }
  }

  // 4. Halo Layer: Overhead 6-Point Glacial Snowflake Crown (y = 4.40m) & 10 Frost Shards
  const frostCrown = slot.parts.sgFrostCrown;
  if (frostCrown) {
    const hover = 0.06 * Math.sin(t * 1.9 + phase);
    const chargeDip = ph.stage === 'charge' ? -0.16 * (1 - ph.charge) : 0;
    const alt = SG_GLACIAL_HALO_Y * lerp(0.84, 1.0, clamp(rScale, 0.4, 1.8));
    frostCrown.position.set(0, alt + hover + chargeDip, 0);
    frostCrown.rotation.x = 0.30 + 0.032 * Math.sin(t * 1.5 + phase);
    frostCrown.rotation.z = 0.028 * Math.cos(t * 1.15 + phase);
    const hScale = Math.max(0.08, rScale * ph.haloScale);
    frostCrown.scale.setScalar(hScale);
    frostCrown.visible = vis > 0.01;
  }

  const outerStar = slot.parts.sgFrostOuterStar;
  if (outerStar) {
    outerStar.rotation.y = t * 0.62 + phase;
  }
  const innerHex = slot.parts.sgFrostInnerHex;
  if (innerHex) {
    innerHex.rotation.y = -t * 1.18 - phase;
  }

  const motes = slot.partLists.sgFrostMotes;
  if (motes) {
    const moteVis = vis > 0.015;
    for (let i = 0; i < motes.length; i++) {
      const shard = motes[i];
      shard.visible = moteVis;
      if (!moteVis) continue;
      const frac = i / SG_GLACIAL_MOTE_COUNT;
      const cycle = (t * (0.24 + 0.04 * (i % 3)) + frac + phase * 0.14) % 1.0;
      const yPos = lerp(0.50, 4.20, cycle);
      const radBase = lerp(1.72, 2.92, (i * 0.41 + 0.5 * Math.sin(cycle * Math.PI)) % 1.0);
      const rad = radBase * rScale * (0.78 + 0.22 * ph.haloScale);
      const ang = frac * TAU - t * 0.92 - cycle * 2.1 + phase;
      const fade = Math.sin(cycle * Math.PI);
      const mScale = (0.50 + 0.58 * fade) * (0.76 + 0.28 * ph.surge) * clamp(rScale, 0.5, 1.6);
      shard.position.set(Math.cos(ang) * rad, yPos, Math.sin(ang) * rad);
      shard.rotation.set(t * 1.9 + i, -t * 2.6 + i * 0.9, t * 1.4);
      shard.scale.setScalar(mScale);
    }
  }
}

const TN_SHOCK_SEG_COUNT = 8;
const TN_TEMPEST_PYLON_COUNT = 8;
const TN_TEMPEST_SPARK_COUNT = 8;
const TN_NIGHTLORD_PETAL_COUNT = 8;
const TN_NIGHTLORD_CORONA_SEG_COUNT = 6;
const TN_NIGHTLORD_SHARD_COUNT = 10;

/**
 * Builds a single curved, beveled shockwave crescent blade anchored strictly at local y >= 0.
 * Centered at local (0, 0, 0) spanning X in [-halfLen, +halfLen] and radial thickness along Z,
 * so scaling Y/Z smoothly by ph.shockAlpha tapers width and height cleanly to zero with zero pop-off
 * while keeping world minY === mesh.position.y (0.032).
 */
function tnBuildShockArcGeo(
  halfLen: number,
  halfThick: number,
  crestH: number,
  curveDepth: number,
  segs = 6,
): THREE.BufferGeometry {
  const pos: number[] = [];
  const idx: number[] = [];
  const profLen = 4;

  for (let i = 0; i <= segs; i++) {
    const f = (i / segs) * 2 - 1; // -1..+1
    const env = Math.max(0.08, Math.cos(f * Math.PI * 0.48));
    const x = f * halfLen;
    const zCurve = -curveDepth * f * f;
    const thick = halfThick * env;
    const h = crestH * env;

    // 4-point beveled diamond-ridge cross-section with bottom strictly at y = 0
    pos.push(
      x, 0.002 * env, zCurve - thick, // inner edge
      x, h, zCurve,                   // upper crest
      x, 0.002 * env, zCurve + thick, // outer edge
      x, 0.0, zCurve,                 // flat grounded keel
    );
  }

  for (let i = 0; i < segs; i++) {
    const rowA = i * profLen;
    const rowB = (i + 1) * profLen;
    for (let p = 0; p < profLen; p++) {
      const pn = (p + 1) % profLen;
      idx.push(rowA + p, rowB + p, rowA + pn, rowA + pn, rowB + p, rowB + pn);
    }
  }

  // Cap both tapered tips
  idx.push(0, 2, 1, 0, 3, 2);
  const last = segs * profLen;
  idx.push(last + 0, last + 1, last + 2, last + 0, last + 2, last + 3);

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  indexed.setIndex(idx);
  const geo = indexed.toNonIndexed();
  indexed.dispose();
  geo.computeVertexNormals();
  return geo;
}

/** Builds a sculpted beveled radial stator rib lying cleanly on XZ at y >= yBase. */
function tnBuildGroundBarGeo(
  rInner: number,
  rOuter: number,
  halfW: number,
  yBase: number,
  crestH: number,
  baseHex: number,
  rimHex: number,
): THREE.BufferGeometry {
  const rMid = lerp(rInner, rOuter, 0.5);
  const rings: readonly [number, number, number][] = [
    [rInner, halfW * 0.85, crestH * 0.55],
    [rMid, halfW, crestH],
    [rOuter, halfW * 0.92, crestH * 0.65],
  ];
  const pos: number[] = [];
  const idx: number[] = [];
  const profLen = 4;

  for (let i = 0; i < rings.length; i++) {
    const [z, hw, ch] = rings[i];
    pos.push(
      -hw, yBase + 0.002, z,
      0, yBase + ch, z,
      hw, yBase + 0.002, z,
      0, yBase, z,
    );
  }
  for (let i = 0; i < rings.length - 1; i++) {
    const rowA = i * profLen;
    const rowB = (i + 1) * profLen;
    for (let p = 0; p < profLen; p++) {
      const pn = (p + 1) % profLen;
      idx.push(rowA + p, rowB + p, rowA + pn, rowA + pn, rowB + p, rowB + pn);
    }
  }
  idx.push(0, 2, 1, 0, 3, 2);
  const last = (rings.length - 1) * profLen;
  idx.push(last + 0, last + 1, last + 2, last + 0, last + 2, last + 3);

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  indexed.setIndex(idx);
  const geo = indexed.toNonIndexed();
  indexed.dispose();
  geo.computeVertexNormals();
  return bakeNovaSculptedGeo(geo, baseHex, rimHex, {
    aoStrength: 0.24,
    metallicSpec: 0.42,
  });
}

/** Builds a closed crackling zig-zag lightning-arc polyline in XZ for Tempest sky rings. */
function tnBuildTempestArcPoints(
  baseR: number,
  radialJag: number,
  vertJag: number,
  count: number,
  seedPhase: number,
): [number, number, number][] {
  const pts: [number, number, number][] = [];
  for (let i = 0; i < count; i++) {
    const a = (i / count) * TAU;
    const alt = i % 2 === 0 ? 1 : -1;
    const mod = 0.58 + 0.42 * Math.sin(i * 2.35 + seedPhase);
    const r = baseR + radialJag * alt * mod;
    const y = vertJag * Math.sin(i * 3.65 + seedPhase * 1.45) * (i % 2 === 0 ? 1 : -0.78);
    pts.push([Math.cos(a) * r, y, Math.sin(a) * r]);
  }
  return pts;
}

/** Builds a sculpted helical tempest vortex ribbon cleanly outside the shock-dome perimeter. */
function tnBuildTempestVortexRibbonGeo(
  dir: 1 | -1,
  startAngle: number,
): THREE.BufferGeometry {
  const segs = 32;
  const pts: [number, number, number][] = [];
  const radii: number[] = [];

  for (let i = 0; i <= segs; i++) {
    const s = i / segs;
    const a = startAngle + dir * s * 1.5 * TAU;
    const r = clamp(lerp(2.90, 2.68, s) + 0.045 * Math.sin(s * Math.PI), 2.68, 2.92);
    const y = lerp(0.16, 4.55, s);
    pts.push([Math.cos(a) * r, y, Math.sin(a) * r]);
    const taper = Math.sin(clamp(s, 0.015, 0.985) * Math.PI);
    radii.push(lerp(0.026, 0.162, Math.pow(taper, 0.60)));
  }

  // aspect < 1 keeps radial thickness razor-lean (<= 0.068m) while giving broad aerodynamic ribbon width
  return buildNovaTubeGeo(pts, radii, 4, {
    closed: false,
    capEnds: true,
    aspect: 0.42,
  });
}

/** Builds a flat-faceted beveled pitch-obsidian dark-sun eclipse core disc lying in XZ. */
function tnBuildEclipseCoreDiscGeo(
  radius: number,
  halfThick: number,
  sides = 24,
): THREE.BufferGeometry {
  const innerR = radius * 0.84;
  const innerH = halfThick * 0.72;
  const pos: number[] = [];
  const idx: number[] = [];

  // 0 = top apex, 1 = bottom apex
  pos.push(0, halfThick, 0);
  pos.push(0, -halfThick, 0);

  const ringTopStart = 2;
  const ringMidStart = ringTopStart + sides;
  const ringBotStart = ringMidStart + sides;

  for (let i = 0; i < sides; i++) {
    const a = (i / sides) * TAU;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    pos.push(ca * innerR, innerH, sa * innerR);
  }
  for (let i = 0; i < sides; i++) {
    const a = (i / sides) * TAU;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    pos.push(ca * radius, 0, sa * radius);
  }
  for (let i = 0; i < sides; i++) {
    const a = (i / sides) * TAU;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    pos.push(ca * innerR, -innerH, sa * innerR);
  }

  for (let i = 0; i < sides; i++) {
    const n = (i + 1) % sides;
    const t0 = ringTopStart + i;
    const t1 = ringTopStart + n;
    const m0 = ringMidStart + i;
    const m1 = ringMidStart + n;
    const b0 = ringBotStart + i;
    const b1 = ringBotStart + n;

    idx.push(0, t1, t0);
    idx.push(t0, t1, m0, t1, m1, m0);
    idx.push(m0, m1, b0, m1, b1, b0);
    idx.push(1, b0, b1);
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  indexed.setIndex(idx);
  const geo = indexed.toNonIndexed();
  indexed.dispose();
  geo.computeVertexNormals();
  return geo;
}

/** Builds a faceted double-pointed capacitor spark shard (no vertex colors, for HDR materials). */
function tnBuildSparkShardGeo(): THREE.BufferGeometry {
  const rings: LoftRing[] = [
    { y: -0.20, rx: 0.008, rz: 0.008 },
    { y: -0.05, rx: 0.068, rz: 0.048, frontCrest: 0.022 },
    { y: 0.07, rx: 0.054, rz: 0.040, backCrest: 0.018 },
    { y: 0.22, rx: 0.008, rz: 0.008 },
  ];
  return buildNovaLoftGeo(rings, 4, 0x808080, 0xc0c0c0, {
    capTop: true,
    capBottom: true,
    bakeColor: false,
  });
}

/** Builds an angular obsidian monolith crown shard extending from local y = 0 to y = 0.32. */
function tnBuildEclipseMonolithShardGeo(): THREE.BufferGeometry {
  const rings: LoftRing[] = [
    { y: 0.0, rx: 0.088, rz: 0.052 },
    { y: 0.11, rx: 0.118, rz: 0.068, frontCrest: 0.024, backCrest: 0.018 },
    { y: 0.23, rx: 0.072, rz: 0.046, frontCrest: 0.014 },
    { y: 0.32, rx: 0.009, rz: 0.009 },
  ];
  return buildNovaLoftGeo(rings, 5, 0x1a1026, 0x9452e4, {
    capTop: true,
    capBottom: true,
    aoStrength: 0.24,
    metallicSpec: 0.42,
  });
}

/** Builds a jagged sculpted obsidian ash-shard for Nightlord rising vortex particles. */
function tnBuildVoidShardGeo(): THREE.BufferGeometry {
  const rings: LoftRing[] = [
    { y: -0.18, rx: 0.010, rz: 0.010 },
    { y: -0.04, rx: 0.082, rz: 0.052, xOff: 0.012, frontCrest: 0.022 },
    { y: 0.10, rx: 0.066, rz: 0.044, xOff: -0.014, backCrest: 0.018 },
    { y: 0.24, rx: 0.009, rz: 0.009, zOff: -0.018 },
  ];
  return buildNovaLoftGeo(rings, 5, 0x1c1228, 0x9a58ec, {
    capTop: true,
    capBottom: true,
    aoStrength: 0.26,
    metallicSpec: 0.38,
  });
}

/** Builds the razor-thin eclipse-gold inner seam rib hugging a curved Nightlord obsidian petal. */
function tnBuildNightlordPetalSeamGeo(): THREE.BufferGeometry {
  const pts: [number, number, number][] = [
    [0, 0.14, -0.214],
    [0, 0.54, -0.282],
    [0, 0.92, -0.346],
    [0, 1.36, -0.448],
    [0, 1.80, -0.552],
    [0, 2.36, -0.576],
  ];
  const radii = [0.016, 0.026, 0.028, 0.024, 0.018, 0.008];
  return buildNovaTubeGeo(pts, radii, 4, {
    closed: false,
    capEnds: true,
    aspect: 0.72,
  });
}

/** Zero-allocation smooth shockwave segment updater (monotonic radius + zero 1-frame pop-off). */
function tnAnimateShockwave(
  shockGroup: THREE.Object3D | undefined,
  shockArcs: THREE.Object3D[] | undefined,
  ph: DomainNovaPhaseState,
  spinAngle: number,
): void {
  if (!shockGroup || !shockArcs) return;
  const active = ph.shockAlpha > 0.008;
  shockGroup.visible = active;
  if (!active) return;

  shockGroup.rotation.y = spinAngle;
  const invGround = 1 / Math.max(0.28, ph.groundScale);
  const progressNorm = clamp(ph.shockProgress / 1.42, 0, 1);
  const worldR = lerp(0.95, 4.15, progressNorm);
  const localR = worldR * invGround;
  const lenScale = lerp(0.46, 1.24, progressNorm) * invGround * (0.25 + 0.75 * ph.shockAlpha);
  const thickScale = Math.max(0.015, ph.shockAlpha) * invGround;
  const heightScale = Math.max(0.015, ph.shockAlpha);

  for (let i = 0; i < shockArcs.length; i++) {
    const arc = shockArcs[i];
    const a = (i / shockArcs.length) * TAU;
    arc.position.set(Math.sin(a) * localR, 0.032, Math.cos(a) * localR);
    arc.rotation.y = a;
    arc.scale.set(lenScale, heightScale, thickScale);
  }
}

function buildTempestNovaSlot(ctx: DomainNovaBuildCtx): void {
  // 1. Ground Layer (strictly staggered y = 0.015, 0.021, 0.026, 0.032)
  const sealGeo = ctx.trackGeo(
    buildNovaRingXZGeo(2.40, 3.18, 0.0152, 0.048, 8, {
      shade: { baseHex: 0x2c3c56, rimHex: 0x78c4f4, metallicSpec: 0.42, aoStrength: 0.24 },
    }),
  );
  const sealMesh = new THREE.Mesh(sealGeo, ctx.shadedMat);
  sealMesh.name = 'tn_tempest_ground_seal';
  ctx.groundLayer.add(sealMesh);
  ctx.parts.tnTempestGroundSeal = sealMesh;

  const spokeGroup = new THREE.Group();
  spokeGroup.name = 'tn_tempest_ground_stators';
  const spokeGeo = ctx.trackGeo(
    tnBuildGroundBarGeo(1.30, 2.46, 0.054, 0.018, 0.026, 0x344662, 0x7ec8f6),
  );
  for (let i = 0; i < 8; i++) {
    const spoke = new THREE.Mesh(spokeGeo, ctx.shadedMat);
    spoke.name = `tn_tempest_ground_stator_${i}`;
    spoke.rotation.y = (i / 8) * TAU;
    spokeGroup.add(spoke);
  }
  ctx.groundLayer.add(spokeGroup);
  ctx.parts.tnTempestGroundStators = spokeGroup;

  const conduitGeo = ctx.trackGeo(
    buildNovaRingXZGeo(1.72, 2.12, 0.021, 0.034, 16, {
      scallopFreq: 8,
      scallopAmp: 0.045,
    }),
  );
  const conduitMesh = new THREE.Mesh(conduitGeo, ctx.primaryMat);
  conduitMesh.name = 'tn_tempest_ground_conduit';
  ctx.groundLayer.add(conduitMesh);
  ctx.parts.tnTempestGroundConduit = conduitMesh;

  const coreGeo = ctx.trackGeo(buildNovaRingXZGeo(0.80, 1.32, 0.026, 0.026, 16));
  const coreMesh = new THREE.Mesh(coreGeo, ctx.darkCoreMat);
  coreMesh.name = 'tn_tempest_ground_core';
  ctx.groundLayer.add(coreMesh);
  ctx.parts.tnTempestGroundCore = coreMesh;

  const shockGroup = new THREE.Group();
  shockGroup.name = 'tn_tempest_shockwave_group';
  const shockArcGeo = ctx.trackGeo(tnBuildShockArcGeo(1.06, 0.22, 0.046, 0.14, 6));
  const shockArcs: THREE.Object3D[] = [];
  for (let i = 0; i < TN_SHOCK_SEG_COUNT; i++) {
    const arc = new THREE.Mesh(shockArcGeo, ctx.secondaryMat);
    arc.name = `tn_tempest_shockwave_seg_${i}`;
    arc.position.y = 0.032;
    shockGroup.add(arc);
    shockArcs.push(arc);
  }
  ctx.groundLayer.add(shockGroup);
  ctx.parts.tnTempestShockGroup = shockGroup;
  ctx.partLists.tnTempestShockArcs = shockArcs;

  // 2. Dome Layer (ionized dark-indigo + electric-cyan shock-dome)
  const domeGeo = ctx.trackGeo(buildNovaDomeGeo(2.42, 2.36, 0.026, 28, 14));
  const domeMesh = new THREE.Mesh(domeGeo, ctx.domeMat);
  domeMesh.name = 'tn_tempest_shock_dome';
  ctx.domeLayer.add(domeMesh);
  ctx.parts.tnTempestDome = domeMesh;

  // 3. Crown Layer: Twin opposing helical storm-vortex ribbons + 8 grounded storm pylon fins
  const ribbonCwGeo = ctx.trackGeo(tnBuildTempestVortexRibbonGeo(-1, 0));
  const ribbonCw = new THREE.Mesh(ribbonCwGeo, ctx.primaryMat);
  ribbonCw.name = 'tn_tempest_vortex_ribbon_0';

  const ribbonCcwGeo = ctx.trackGeo(tnBuildTempestVortexRibbonGeo(1, Math.PI));
  const ribbonCcw = new THREE.Mesh(ribbonCcwGeo, ctx.secondaryMat);
  ribbonCcw.name = 'tn_tempest_vortex_ribbon_1';

  ctx.crownLayer.add(ribbonCw, ribbonCcw);
  ctx.partLists.tnVortexRibbons = [ribbonCw, ribbonCcw];

  const pylonBodyGeo = ctx.trackGeo(
    buildNovaPetalGeo(0.24, 0.16, 1.15, 5, {
      curveZ: 0.24,
      midHeight: 0.34,
      shade: { baseHex: 0x465068, rimHex: 0x90d0ff, metallicSpec: 0.44, aoStrength: 0.26 },
    }),
  );
  const pylonBaseGeo = ctx.trackGeo(
    buildNovaLoftGeo(
      [
        { y: 0.0, rx: 0.25, rz: 0.19 },
        { y: 0.11, rx: 0.22, rz: 0.17, frontCrest: 0.03 },
        { y: 0.18, rx: 0.16, rz: 0.13 },
      ],
      6,
      0x2c3c56,
      0x78c4f4,
      { aoStrength: 0.28, metallicSpec: 0.40 },
    ),
  );
  const pylonCrestGeo = ctx.trackGeo(
    buildNovaPetalGeo(0.082, 0.070, 0.62, 4, {
      curveZ: 0.14,
      midHeight: 0.36,
    }),
  );

  const stormPylons: THREE.Object3D[] = [];
  for (let i = 0; i < TN_TEMPEST_PYLON_COUNT; i++) {
    const a = (i / TN_TEMPEST_PYLON_COUNT) * TAU + Math.PI / 8;
    const pylonGroup = new THREE.Group();
    pylonGroup.name = `tn_tempest_storm_pylon_${i}`;
    pylonGroup.position.set(Math.sin(a) * 2.88, 0.022, Math.cos(a) * 2.88);
    pylonGroup.rotation.order = 'YXZ';
    pylonGroup.rotation.y = a;

    const body = new THREE.Mesh(pylonBodyGeo, ctx.shadedMat);
    body.name = `tn_tempest_pylon_body_${i}`;
    const base = new THREE.Mesh(pylonBaseGeo, ctx.shadedMat);
    base.name = `tn_tempest_pylon_base_${i}`;
    const crest = new THREE.Mesh(pylonCrestGeo, ctx.primaryMat);
    crest.name = `tn_tempest_pylon_crest_${i}`;
    crest.position.set(0, 0.42, 0.06);

    pylonGroup.add(base, body, crest);
    ctx.crownLayer.add(pylonGroup);
    stormPylons.push(pylonGroup);
  }
  ctx.partLists.tnStormPylons = stormPylons;

  // 4. Halo Layer: 2 High-Altitude Crackling Lightning-Arc Rings (y = 3.20m & y = 4.80m) + 8 Spark Shards
  const lowerArcGroup = new THREE.Group();
  lowerArcGroup.name = 'tn_tempest_arc_ring_lower';
  lowerArcGroup.position.set(0, 3.20, 0);
  lowerArcGroup.rotation.order = 'XZY';
  lowerArcGroup.rotation.x = 0.16;

  const lowerCollarGeo = ctx.trackGeo(
    buildNovaRingXZGeo(2.68, 2.94, -0.052, 0.104, 24, {
      scallopFreq: 8,
      scallopAmp: 0.022,
      shade: { baseHex: 0x3b4860, rimHex: 0x8cccf8, metallicSpec: 0.44, aoStrength: 0.22 },
    }),
  );
  const lowerCollar = new THREE.Mesh(lowerCollarGeo, ctx.shadedMat);
  lowerCollar.name = 'tn_tempest_arc_collar_lower';

  const lowerPlasmaGeo = ctx.trackGeo(
    buildNovaTubeGeo(tnBuildTempestArcPoints(2.84, 0.13, 0.10, 32, 0.35), 0.040, 4, {
      closed: true,
      aspect: 1.40,
    }),
  );
  const lowerPlasma = new THREE.Mesh(lowerPlasmaGeo, ctx.primaryMat);
  lowerPlasma.name = 'tn_tempest_arc_plasma_lower';
  lowerArcGroup.add(lowerCollar, lowerPlasma);

  const upperArcGroup = new THREE.Group();
  upperArcGroup.name = 'tn_tempest_arc_ring_upper';
  upperArcGroup.position.set(0, 4.80, 0);
  upperArcGroup.rotation.order = 'XZY';
  upperArcGroup.rotation.x = -0.20;

  const upperCollarGeo = ctx.trackGeo(
    buildNovaRingXZGeo(2.05, 2.30, -0.048, 0.096, 24, {
      scallopFreq: 8,
      scallopAmp: 0.022,
      shade: { baseHex: 0x424a62, rimHex: 0xd8b86a, metallicSpec: 0.46, aoStrength: 0.22 },
    }),
  );
  const upperCollar = new THREE.Mesh(upperCollarGeo, ctx.shadedMat);
  upperCollar.name = 'tn_tempest_arc_collar_upper';

  const upperPlasmaGeo = ctx.trackGeo(
    buildNovaTubeGeo(tnBuildTempestArcPoints(2.21, 0.13, 0.09, 32, 2.15), 0.038, 4, {
      closed: true,
      aspect: 1.40,
    }),
  );
  const upperPlasma = new THREE.Mesh(upperPlasmaGeo, ctx.secondaryMat);
  upperPlasma.name = 'tn_tempest_arc_plasma_upper';
  upperArcGroup.add(upperCollar, upperPlasma);

  ctx.haloLayer.add(lowerArcGroup, upperArcGroup);
  ctx.partLists.tnStormArcRings = [lowerArcGroup, upperArcGroup];

  const sparkGeo = ctx.trackGeo(tnBuildSparkShardGeo());
  const stormSparks: THREE.Object3D[] = [];
  for (let i = 0; i < TN_TEMPEST_SPARK_COUNT; i++) {
    const spark = new THREE.Mesh(sparkGeo, i % 2 === 0 ? ctx.primaryMat : ctx.secondaryMat);
    spark.name = `tn_tempest_spark_shard_${i}`;
    ctx.haloLayer.add(spark);
    stormSparks.push(spark);
  }
  ctx.partLists.tnStormSparks = stormSparks;
}

function animateTempestNova(slot: DomainNovaSlot, ph: DomainNovaPhaseState, t: number): void {
  const rScale = slot.radius / slot.spec.defaultRadius;
  const hScale = lerp(1.0, rScale, 0.65);
  const phaseT = t + slot.phaseOffset;

  // Material opacities & clamped HDR pulse (strictly <= 1.68)
  const crackle = 0.90 + 0.10 * ph.surge + 0.04 * Math.sin(phaseT * 15.0);
  setNovaHDR(
    slot.primaryMat.color,
    slot.primaryRgb[0] * crackle,
    slot.primaryRgb[1] * crackle,
    slot.primaryRgb[2] * crackle,
    1.68,
  );
  setNovaHDR(
    slot.secondaryMat.color,
    slot.secondaryRgb[0] * crackle,
    slot.secondaryRgb[1] * crackle,
    slot.secondaryRgb[2] * crackle,
    1.68,
  );
  slot.shadedMat.opacity = ph.visibility;
  slot.darkCoreMat.opacity = 0.96 * ph.visibility;
  slot.primaryMat.opacity = (0.78 + 0.16 * ph.surge) * ph.visibility;
  slot.secondaryMat.opacity = (0.74 + 0.18 * ph.surge) * ph.visibility;

  // Ground layer counter-rotation & smooth shockwave
  const conduit = slot.parts.tnTempestGroundConduit;
  if (conduit) conduit.rotation.y = phaseT * 0.95;
  const seal = slot.parts.tnTempestGroundSeal;
  if (seal) seal.rotation.y = -phaseT * 0.24;
  const stators = slot.parts.tnTempestGroundStators;
  if (stators) stators.rotation.y = -phaseT * 0.24;
  tnAnimateShockwave(
    slot.parts.tnTempestShockGroup,
    slot.partLists.tnTempestShockArcs,
    ph,
    phaseT * 1.35,
  );

  // Shock-dome breathing & strict grounding compensation (base stays >= 0.026)
  const dome = slot.parts.tnTempestDome;
  if (dome) {
    const breath = 1.0 + 0.025 * Math.sin(phaseT * 4.2) * ph.hold;
    const dXZ = rScale * ph.domeScale * breath;
    const dY = hScale * ph.domeScale * (1.0 + 0.03 * Math.cos(phaseT * 3.8) * ph.hold);
    dome.scale.set(dXZ, dY, dXZ);
    dome.position.y = Math.max(0, 0.026 * (1 - dY));
    dome.rotation.y = phaseT * 0.55;
  }

  // Twin opposing helical vortex ribbons (cleanly outside dome across entire 0..1 sweep!)
  const ribbons = slot.partLists.tnVortexRibbons;
  if (ribbons && ribbons.length >= 2) {
    const vortexXZ = rScale * Math.max(ph.domeScale * 1.03, lerp(0.72, 1.03, clamp(ph.petalErupt, 0, 1.16)));
    const vortexY = hScale * lerp(0.32, 1.0, clamp(ph.petalErupt, 0, 1.12));
    const speed = 1.45 + 1.25 * ph.surge;
    const r0 = ribbons[0];
    r0.scale.set(vortexXZ, vortexY, vortexXZ);
    r0.position.y = 0.02;
    r0.rotation.y = -phaseT * speed;

    const r1 = ribbons[1];
    r1.scale.set(vortexXZ, vortexY, vortexXZ);
    r1.position.y = 0.02;
    r1.rotation.y = phaseT * (speed * 1.14);
  }

  // 8 Grounded Bronze-Cobalt Storm Pylon Fins (minY strictly >= 0.022)
  const pylons = slot.partLists.tnStormPylons;
  if (pylons) {
    const pylonR = 2.88 * rScale * Math.max(ph.domeScale * 1.01, lerp(0.86, 1.02, clamp(ph.groundScale, 0.5, 1.18)));
    const pScaleXZ = rScale * lerp(0.55, 1.0, clamp(ph.petalErupt, 0, 1.14));
    const pScaleY = hScale * lerp(0.24, 1.0, clamp(ph.petalErupt, 0, 1.16));
    const baseTilt = lerp(-0.14, 0.08, clamp(ph.petalErupt, 0, 1.0)) + 0.10 * ph.surge;

    for (let i = 0; i < pylons.length; i++) {
      const pylon = pylons[i];
      const a = (i / pylons.length) * TAU + Math.PI / 8;
      const tiltX = baseTilt + 0.035 * Math.sin(phaseT * 3.6 + i * 0.9) * ph.hold;
      const yLift = (0.20 * pScaleXZ + 0.02) * Math.abs(Math.sin(tiltX));
      pylon.position.set(Math.sin(a) * pylonR, 0.022 + yLift, Math.cos(a) * pylonR);
      pylon.rotation.y = a;
      pylon.rotation.x = tiltX;
      pylon.scale.set(pScaleXZ, pScaleY, pScaleXZ);
    }
  }

  // 2 High-Altitude Crackling Arc Rings (Lower at y = 3.20m, Upper at y = 4.80m)
  const arcRings = slot.partLists.tnStormArcRings;
  if (arcRings && arcRings.length >= 2) {
    const ringS = rScale * ph.haloScale;
    const chargeDrop = -0.26 * (1 - ph.charge);
    const detBell = ph.stage === 'detonation' ? Math.sin(ph.detonation * Math.PI) : 0;
    const detLift = 0.20 * detBell;
    const dissLift = 0.24 * ph.dissolve;

    const lower = arcRings[0];
    lower.position.y = (3.20 + chargeDrop + detLift + dissLift + 0.05 * Math.sin(phaseT * 2.9)) * hScale;
    lower.scale.set(ringS, hScale * lerp(0.55, 1.0, clamp(ph.haloScale, 0.2, 1.14)), ringS);
    lower.rotation.x = 0.16 + 0.04 * Math.sin(phaseT * 2.1);
    lower.rotation.z = 0.035 * Math.cos(phaseT * 2.5);
    lower.rotation.y = phaseT * (1.35 + 0.85 * ph.surge);

    const upper = arcRings[1];
    upper.position.y = (4.80 + chargeDrop * 1.15 + detLift * 1.25 + dissLift * 1.2 + 0.06 * Math.cos(phaseT * 2.4)) * hScale;
    upper.scale.set(ringS, hScale * lerp(0.55, 1.0, clamp(ph.haloScale, 0.2, 1.14)), ringS);
    upper.rotation.x = -0.20 + 0.045 * Math.cos(phaseT * 2.3);
    upper.rotation.z = -0.04 * Math.sin(phaseT * 2.7);
    upper.rotation.y = -phaseT * (2.25 + 1.15 * ph.surge);
  }

  // 8 Orbiting Capacitor Spark Shards spiraling between y = 0.70..4.50m
  const sparks = slot.partLists.tnStormSparks;
  if (sparks) {
    const sparkScaleBase = lerp(0.45, 1.05, clamp(ph.haloScale, 0.2, 1.15)) * ph.visibility;
    for (let i = 0; i < sparks.length; i++) {
      const spark = sparks[i];
      const frac = i / sparks.length;
      const cycle = (frac + phaseT * 0.24) % 1.0;
      const y = lerp(0.70, 4.50, cycle) * hScale;
      const orbitR = lerp(3.05, 2.52, cycle) * rScale * Math.max(ph.domeScale * 1.04, 0.88);
      const a = frac * TAU + phaseT * (i % 2 === 0 ? 1.85 : -1.55) + cycle * Math.PI * 2.2;
      const env = Math.sin(cycle * Math.PI);
      const s = sparkScaleBase * (0.45 + 0.65 * env);
      spark.position.set(Math.cos(a) * orbitR, Math.max(0.55, y), Math.sin(a) * orbitR);
      spark.rotation.set(phaseT * 3.1 + i, -a, phaseT * 2.2 + i * 0.7);
      spark.scale.setScalar(Math.max(0.01, s));
    }
  }
}

function buildNightlordNovaSlot(ctx: DomainNovaBuildCtx): void {
  // 1. Ground Layer (strictly staggered y = 0.015, 0.018, 0.020, 0.026, 0.032)
  const sigilGeo = ctx.trackGeo(
    buildNovaRingXZGeo(2.45, 3.25, 0.0152, 0.046, 24, {
      scallopFreq: 8,
      scallopAmp: 0.042,
      shade: { baseHex: 0x1c1228, rimHex: 0x8c4cd8, metallicSpec: 0.36, aoStrength: 0.28 },
    }),
  );
  const sigilMesh = new THREE.Mesh(sigilGeo, ctx.shadedMat);
  sigilMesh.name = 'tn_nightlord_ground_sigil';
  ctx.groundLayer.add(sigilMesh);
  ctx.parts.tnNightlordGroundSigil = sigilMesh;

  const goldTrimGeo = ctx.trackGeo(
    buildNovaRingXZGeo(2.26, 2.48, 0.018, 0.026, 24, {
      scallopFreq: 8,
      scallopAmp: 0.032,
      shade: { baseHex: 0x5c421a, rimHex: 0xd8a84a, metallicSpec: 0.44, aoStrength: 0.22 },
    }),
  );
  const goldTrimMesh = new THREE.Mesh(goldTrimGeo, ctx.shadedMat);
  goldTrimMesh.name = 'tn_nightlord_ground_antique_gold_trim';
  ctx.groundLayer.add(goldTrimMesh);
  ctx.parts.tnNightlordGroundGoldTrim = goldTrimMesh;

  const abyssCoreGeo = ctx.trackGeo(buildNovaRingXZGeo(0.75, 2.05, 0.020, 0.022, 24));
  const abyssCoreMesh = new THREE.Mesh(abyssCoreGeo, ctx.darkCoreMat);
  abyssCoreMesh.name = 'tn_nightlord_ground_abyss_core';
  ctx.groundLayer.add(abyssCoreMesh);
  ctx.parts.tnNightlordGroundCore = abyssCoreMesh;

  // Etched eclipse-gold sundered-moon rune (asymmetric twin fractured lunar crescents at y = 0.026)
  const moonRuneGroup = new THREE.Group();
  moonRuneGroup.name = 'tn_nightlord_ground_moon_rune';
  const moonArcAGeo = ctx.trackGeo(
    buildNovaRingXZGeo(1.72, 2.06, 0.026, 0.032, 18, {
      arcStart: 0.16,
      arcSpan: Math.PI * 1.12,
      scallopFreq: 6,
      scallopAmp: 0.025,
    }),
  );
  const moonArcA = new THREE.Mesh(moonArcAGeo, ctx.secondaryMat);
  moonArcA.name = 'tn_nightlord_ground_moon_crescent_major';

  const moonArcBGeo = ctx.trackGeo(
    buildNovaRingXZGeo(1.74, 2.02, 0.026, 0.028, 12, {
      arcStart: Math.PI * 1.40,
      arcSpan: Math.PI * 0.52,
      scallopFreq: 6,
      scallopAmp: 0.02,
    }),
  );
  const moonArcB = new THREE.Mesh(moonArcBGeo, ctx.secondaryMat);
  moonArcB.name = 'tn_nightlord_ground_moon_crescent_minor';

  moonRuneGroup.add(moonArcA, moonArcB);
  ctx.groundLayer.add(moonRuneGroup);
  ctx.parts.tnNightlordGroundMoonRune = moonRuneGroup;

  // Smooth expanding crimson-amethyst shockwave (y = 0.032, primaryMat)
  const shockGroup = new THREE.Group();
  shockGroup.name = 'tn_nightlord_shockwave_group';
  const shockArcGeo = ctx.trackGeo(tnBuildShockArcGeo(1.08, 0.23, 0.044, 0.15, 6));
  const shockArcs: THREE.Object3D[] = [];
  for (let i = 0; i < TN_SHOCK_SEG_COUNT; i++) {
    const arc = new THREE.Mesh(shockArcGeo, ctx.primaryMat);
    arc.name = `tn_nightlord_shockwave_seg_${i}`;
    arc.position.y = 0.032;
    shockGroup.add(arc);
    shockArcs.push(arc);
  }
  ctx.groundLayer.add(shockGroup);
  ctx.parts.tnNightlordShockGroup = shockGroup;
  ctx.partLists.tnNightlordShockArcs = shockArcs;

  // 2. Dome Layer (pitch-obsidian + crimson-amethyst/gold domain-warped helical filament dome)
  const domeGeo = ctx.trackGeo(buildNovaDomeGeo(2.48, 2.38, 0.026, 32, 16));
  const domeMesh = new THREE.Mesh(domeGeo, ctx.domeMat);
  domeMesh.name = 'tn_nightlord_eclipse_dome';
  ctx.domeLayer.add(domeMesh);
  ctx.parts.tnNightlordDome = domeMesh;

  // 3. Crown Layer: 8 Jagged Inward-Curved Obsidian Boundary Monolith Petals (r = 2.98, y = 0.022)
  const petalBladeGeo = ctx.trackGeo(
    buildNovaPetalGeo(0.42, 0.24, 2.48, 5, {
      curveZ: -0.56,
      shade: { baseHex: 0x1a1026, rimHex: 0x9050e0, metallicSpec: 0.36, aoStrength: 0.30 },
    }),
  );
  const petalSeamGeo = ctx.trackGeo(tnBuildNightlordPetalSeamGeo());
  const petalFlareGeo = ctx.trackGeo(
    buildNovaPetalGeo(0.24, 0.12, 0.68, 4, {
      curveZ: -0.14,
      midHeight: 0.30,
    }),
  );

  const voidPetals: THREE.Object3D[] = [];
  for (let i = 0; i < TN_NIGHTLORD_PETAL_COUNT; i++) {
    const a = (i / TN_NIGHTLORD_PETAL_COUNT) * TAU;
    const petalGroup = new THREE.Group();
    petalGroup.name = `tn_nightlord_monolith_petal_${i}`;
    petalGroup.position.set(Math.sin(a) * 2.98, 0.022, Math.cos(a) * 2.98);
    petalGroup.rotation.order = 'YXZ';
    petalGroup.rotation.y = a;

    const blade = new THREE.Mesh(petalBladeGeo, ctx.shadedMat);
    blade.name = `tn_nightlord_petal_blade_${i}`;
    const seam = new THREE.Mesh(petalSeamGeo, ctx.secondaryMat);
    seam.name = `tn_nightlord_petal_gold_seam_${i}`;
    const flare = new THREE.Mesh(petalFlareGeo, ctx.primaryMat);
    flare.name = `tn_nightlord_petal_base_flare_${i}`;
    flare.position.set(0, 0.02, -0.12);

    petalGroup.add(blade, seam, flare);
    ctx.crownLayer.add(petalGroup);
    voidPetals.push(petalGroup);
  }
  ctx.partLists.tnVoidPetals = voidPetals;

  // 4. Halo Layer: Towering Tilted Fractured Dark-Sun Eclipse Halo (y = 4.80m, rotation.x = 0.44)
  //    COMPLETELY UNOBSTRUCTED pitch-obsidian dark-sun core disc (r = 1.24; all corona/monoliths strictly r >= 1.32!)
  const eclipseHalo = new THREE.Group();
  eclipseHalo.name = 'tn_nightlord_eclipse_halo';
  eclipseHalo.position.set(0, 4.80, 0);
  eclipseHalo.rotation.order = 'XZY';
  eclipseHalo.rotation.x = 0.44;

  const coreDiscGeo = ctx.trackGeo(tnBuildEclipseCoreDiscGeo(1.24, 0.052, 24));
  const coreDisc = new THREE.Mesh(coreDiscGeo, ctx.darkCoreMat);
  coreDisc.name = 'tn_nightlord_eclipse_core_disc';
  eclipseHalo.add(coreDisc);

  // 6 Fractured Crimson-Amethyst Inner Corona Arc Segments (r = 1.32..1.72)
  const innerCoronaGroup = new THREE.Group();
  innerCoronaGroup.name = 'tn_nightlord_eclipse_inner_corona';
  const innerSpan = (TAU / TN_NIGHTLORD_CORONA_SEG_COUNT) * 0.66;
  for (let i = 0; i < TN_NIGHTLORD_CORONA_SEG_COUNT; i++) {
    const aStart = (i / TN_NIGHTLORD_CORONA_SEG_COUNT) * TAU;
    const arcGeo = ctx.trackGeo(
      buildNovaRingXZGeo(1.34, 1.70, -0.030, 0.060, 8, {
        arcStart: aStart,
        arcSpan: innerSpan,
        scallopFreq: 6,
        scallopAmp: 0.018,
      }),
    );
    const arcMesh = new THREE.Mesh(arcGeo, ctx.primaryMat);
    arcMesh.name = `tn_nightlord_eclipse_inner_corona_arc_${i}`;
    innerCoronaGroup.add(arcMesh);
  }
  eclipseHalo.add(innerCoronaGroup);
  ctx.parts.tnEclipseInnerCorona = innerCoronaGroup;

  // 6 Offset Eclipse-Gold Outer Flare Arc Segments (r = 1.78..2.12)
  const outerFlareGroup = new THREE.Group();
  outerFlareGroup.name = 'tn_nightlord_eclipse_outer_flare';
  const outerSpan = (TAU / TN_NIGHTLORD_CORONA_SEG_COUNT) * 0.62;
  const outerOffset = TAU / (TN_NIGHTLORD_CORONA_SEG_COUNT * 2);
  for (let i = 0; i < TN_NIGHTLORD_CORONA_SEG_COUNT; i++) {
    const aStart = outerOffset + (i / TN_NIGHTLORD_CORONA_SEG_COUNT) * TAU;
    const arcGeo = ctx.trackGeo(
      buildNovaRingXZGeo(1.80, 2.10, -0.026, 0.052, 8, {
        arcStart: aStart,
        arcSpan: outerSpan,
        scallopFreq: 6,
        scallopAmp: 0.014,
      }),
    );
    const arcMesh = new THREE.Mesh(arcGeo, ctx.secondaryMat);
    arcMesh.name = `tn_nightlord_eclipse_outer_flare_arc_${i}`;
    outerFlareGroup.add(arcMesh);
  }
  eclipseHalo.add(outerFlareGroup);
  ctx.parts.tnEclipseOuterFlare = outerFlareGroup;

  // 6 Angular Dark-Obsidian Monolith Crown Shards orbiting at r = 2.22..2.54
  const monolithCrownGroup = new THREE.Group();
  monolithCrownGroup.name = 'tn_nightlord_eclipse_monoliths';
  const crownShardGeo = ctx.trackGeo(tnBuildEclipseMonolithShardGeo());
  for (let i = 0; i < TN_NIGHTLORD_CORONA_SEG_COUNT; i++) {
    const a = (i / TN_NIGHTLORD_CORONA_SEG_COUNT) * TAU + outerOffset * 0.5;
    const shard = new THREE.Mesh(crownShardGeo, ctx.shadedMat);
    shard.name = `tn_nightlord_eclipse_crown_monolith_${i}`;
    shard.position.set(Math.sin(a) * 2.22, 0, Math.cos(a) * 2.22);
    shard.rotation.order = 'YXZ';
    shard.rotation.y = a;
    shard.rotation.x = Math.PI * 0.5;
    monolithCrownGroup.add(shard);
  }
  eclipseHalo.add(monolithCrownGroup);
  ctx.parts.tnEclipseMonoliths = monolithCrownGroup;

  ctx.haloLayer.add(eclipseHalo);
  ctx.parts.tnEclipseHalo = eclipseHalo;

  // 10 Rising Sculpted Obsidian Ash-Shards spiraling upward from y = 0.45..4.40m
  const voidShardGeo = ctx.trackGeo(tnBuildVoidShardGeo());
  const voidShards: THREE.Object3D[] = [];
  for (let i = 0; i < TN_NIGHTLORD_SHARD_COUNT; i++) {
    const shard = new THREE.Mesh(voidShardGeo, ctx.shadedMat);
    shard.name = `tn_nightlord_void_shard_${i}`;
    ctx.haloLayer.add(shard);
    voidShards.push(shard);
  }
  ctx.partLists.tnVoidShards = voidShards;
}

function animateNightlordNova(slot: DomainNovaSlot, ph: DomainNovaPhaseState, t: number): void {
  const rScale = slot.radius / slot.spec.defaultRadius;
  const hScale = lerp(1.0, rScale, 0.65);
  const phaseT = t + slot.phaseOffset;

  // Material opacities & clamped HDR pulse (strictly <= 1.68)
  const pulse = 0.90 + 0.10 * ph.surge + 0.035 * Math.sin(phaseT * 4.8);
  setNovaHDR(
    slot.primaryMat.color,
    slot.primaryRgb[0] * pulse,
    slot.primaryRgb[1] * pulse,
    slot.primaryRgb[2] * pulse,
    1.68,
  );
  setNovaHDR(
    slot.secondaryMat.color,
    slot.secondaryRgb[0] * pulse,
    slot.secondaryRgb[1] * pulse,
    slot.secondaryRgb[2] * pulse,
    1.68,
  );
  slot.shadedMat.opacity = ph.visibility;
  slot.darkCoreMat.opacity = 0.98 * ph.visibility;
  slot.primaryMat.opacity = (0.80 + 0.14 * ph.surge) * ph.visibility;
  slot.secondaryMat.opacity = (0.78 + 0.16 * ph.surge) * ph.visibility;

  // Ground layer rotation & smooth crimson-amethyst shockwave
  const sigil = slot.parts.tnNightlordGroundSigil;
  if (sigil) sigil.rotation.y = phaseT * 0.14;
  const goldTrim = slot.parts.tnNightlordGroundGoldTrim;
  if (goldTrim) goldTrim.rotation.y = -phaseT * 0.22;
  const moonRune = slot.parts.tnNightlordGroundMoonRune;
  if (moonRune) moonRune.rotation.y = -phaseT * 0.42;
  tnAnimateShockwave(
    slot.parts.tnNightlordShockGroup,
    slot.partLists.tnNightlordShockArcs,
    ph,
    -phaseT * 0.85,
  );

  // Domain-warped helical filament dome with strict grounding compensation (base >= 0.026)
  const dome = slot.parts.tnNightlordDome;
  if (dome) {
    const breath = 1.0 + 0.022 * Math.sin(phaseT * 2.6) * ph.hold;
    const dXZ = rScale * ph.domeScale * breath;
    const dY = hScale * ph.domeScale * (1.0 + 0.026 * Math.cos(phaseT * 2.2) * ph.hold);
    dome.scale.set(dXZ, dY, dXZ);
    dome.position.y = Math.max(0, 0.026 * (1 - dY));
    dome.rotation.y = -phaseT * 0.26;
  }

  // 8 Jagged Inward-Curved Obsidian Boundary Monolith Petals (anchored y >= 0.022, outside dome)
  const petals = slot.partLists.tnVoidPetals;
  if (petals) {
    const petalR = 2.98 * rScale * Math.max(ph.domeScale * 1.01, lerp(0.84, 1.02, clamp(ph.groundScale, 0.5, 1.18)));
    const pScaleXZ = rScale * lerp(0.54, 1.0, clamp(ph.petalErupt, 0, 1.14));
    const pScaleY = hScale * lerp(0.22, 1.0, clamp(ph.petalErupt, 0, 1.16));
    // Coil slightly inward during charge, flare outward dramatically on detonation, breathe in hold
    const baseTilt = lerp(-0.14, 0.0, clamp(ph.petalErupt, 0, 1.0)) + 0.12 * ph.surge;

    for (let i = 0; i < petals.length; i++) {
      const petal = petals[i];
      const a = (i / petals.length) * TAU;
      const sway = 0.032 * Math.sin(phaseT * 2.1 + i * 0.85) * ph.hold;
      const tiltX = baseTilt + sway;
      // Lift pivot to compensate bottom ring & base-flare tilt so every vertex stays strictly >= 0.022
      const yLift = (0.30 * pScaleXZ + 0.02) * Math.abs(Math.sin(tiltX));
      petal.position.set(Math.sin(a) * petalR, 0.022 + yLift, Math.cos(a) * petalR);
      petal.rotation.y = a;
      petal.rotation.x = tiltX;
      petal.scale.set(pScaleXZ, pScaleY, pScaleXZ);
    }
  }

  // Towering Tilted Fractured Dark-Sun Eclipse Halo (centered at y = 4.80m, rotation.x = 0.44)
  const eclipseHalo = slot.parts.tnEclipseHalo;
  if (eclipseHalo) {
    const chargeDrop = -0.28 * (1 - ph.charge);
    const detBell = ph.stage === 'detonation' ? Math.sin(ph.detonation * Math.PI) : 0;
    const detLift = 0.22 * detBell;
    const dissLift = 0.26 * ph.dissolve;
    const hover = 0.055 * Math.sin(phaseT * 1.85);
    const haloS = rScale * ph.haloScale;

    eclipseHalo.position.y = (4.80 + chargeDrop + detLift + dissLift + hover) * hScale;
    eclipseHalo.scale.set(haloS, hScale * lerp(0.55, 1.0, clamp(ph.haloScale, 0.2, 1.14)), haloS);
    eclipseHalo.rotation.x = 0.44 + 0.03 * Math.sin(phaseT * 1.4);
    eclipseHalo.rotation.z = 0.04 * Math.cos(phaseT * 1.2);
  }

  const innerCorona = slot.parts.tnEclipseInnerCorona;
  if (innerCorona) innerCorona.rotation.y = phaseT * (0.68 + 0.45 * ph.surge);

  const outerFlare = slot.parts.tnEclipseOuterFlare;
  if (outerFlare) outerFlare.rotation.y = -phaseT * (0.94 + 0.52 * ph.surge);

  const monoliths = slot.parts.tnEclipseMonoliths;
  if (monoliths) monoliths.rotation.y = phaseT * (0.38 + 0.24 * ph.surge);

  // 10 Rising Sculpted Obsidian Ash-Shards spiraling upward from y = 0.45..4.40m
  const voidShards = slot.partLists.tnVoidShards;
  if (voidShards) {
    const baseS = lerp(0.55, 1.08, clamp(ph.petalErupt, 0.2, 1.15)) * ph.visibility;
    for (let i = 0; i < voidShards.length; i++) {
      const shard = voidShards[i];
      const frac = i / voidShards.length;
      const cycle = (frac + phaseT * (0.16 + 0.04 * (i % 3))) % 1.0;
      const y = lerp(0.45, 4.40, cycle) * hScale;
      const orbitR = lerp(3.26, 2.74, cycle) * rScale * Math.max(ph.domeScale * 1.04, 0.90);
      const a = frac * TAU + phaseT * (0.58 + 0.14 * (i % 2)) + cycle * Math.PI * 1.65;
      const env = Math.sin(cycle * Math.PI);
      const s = baseS * (0.38 + 0.72 * env) * (0.84 + 0.28 * ((i * 3) % 4) / 3);
      shard.position.set(Math.cos(a) * orbitR, Math.max(0.42, y), Math.sin(a) * orbitR);
      shard.rotation.set(phaseT * 1.4 + i * 1.1, a + phaseT * 0.9, phaseT * 1.7 + i * 0.6);
      shard.scale.setScalar(Math.max(0.01, s));
    }
  }
}

// ============================================================================
// 5. Pooled Zero-Allocation DomainNovaVfxView (8 Slots: 2 x 4 Archetypes)
// ============================================================================

export class DomainNovaVfxView {
  readonly group = new THREE.Group();
  private readonly scene: THREE.Scene;
  private readonly slots: DomainNovaSlot[] = [];
  private readonly slotsByKind: Record<DomainNovaKind, DomainNovaSlot[]> = {
    solar_corona_nova: [],
    glacial_absolute_zero: [],
    tempest_maelstrom_surge: [],
    nightlord_eclipse_domain: [],
  };
  private readonly ownedGeos: THREE.BufferGeometry[] = [];
  private readonly ownedMats: THREE.Material[] = [];
  private elapsed = 0;
  private spawnCounter = 0;
  private syncStampCounter = 0;
  private disposed = false;

  constructor(scene: THREE.Scene) {
    this.scene = scene;
    this.group.name = 'domain_nova_vfx_root';
    this.group.frustumCulled = false;

    const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
      this.ownedGeos.push(g);
      return g;
    };

    let nextId = 0;
    for (let k = 0; k < DOMAIN_NOVA_KINDS.length; k++) {
      const kind = DOMAIN_NOVA_KINDS[k];
      const spec = SPEC_BY_KIND.get(kind)!;

      for (let p = 0; p < POOL_PER_KIND; p++) {
        const root = new THREE.Group();
        root.name = `domain_nova_${kind}_${p}`;
        root.visible = false;

        const groundLayer = new THREE.Group();
        groundLayer.name = `${kind}_ground_layer_${p}`;
        const domeLayer = new THREE.Group();
        domeLayer.name = `${kind}_dome_layer_${p}`;
        const crownLayer = new THREE.Group();
        crownLayer.name = `${kind}_crown_layer_${p}`;
        const haloLayer = new THREE.Group();
        haloLayer.name = `${kind}_halo_layer_${p}`;
        root.add(groundLayer, domeLayer, crownLayer, haloLayer);

        // Strictly THREE.NormalBlending on EVERY single material!
        const shadedMat = new THREE.MeshBasicMaterial({
          color: 0xffffff,
          vertexColors: true,
          transparent: true,
          opacity: 1,
          side: THREE.DoubleSide,
          blending: THREE.NormalBlending,
        });
        const primaryMat = new THREE.MeshBasicMaterial({
          color: new THREE.Color(),
          transparent: true,
          opacity: 0.90,
          side: THREE.DoubleSide,
          depthWrite: false,
          blending: THREE.NormalBlending,
          toneMapped: false,
        });
        setNovaHDR(primaryMat.color, spec.primaryHdr[0], spec.primaryHdr[1], spec.primaryHdr[2]);

        const secondaryMat = new THREE.MeshBasicMaterial({
          color: new THREE.Color(),
          transparent: true,
          opacity: 0.86,
          side: THREE.DoubleSide,
          depthWrite: false,
          blending: THREE.NormalBlending,
          toneMapped: false,
        });
        setNovaHDR(secondaryMat.color, spec.secondaryHdr[0], spec.secondaryHdr[1], spec.secondaryHdr[2]);

        const darkCoreMat = new THREE.MeshBasicMaterial({
          color: new THREE.Color(spec.darkCoreRgb[0], spec.darkCoreRgb[1], spec.darkCoreRgb[2]),
          transparent: true,
          opacity: 0.96,
          side: THREE.DoubleSide,
          blending: THREE.NormalBlending,
        });

        const domeMat = createNovaDomeMaterial(spec);

        this.ownedMats.push(shadedMat, primaryMat, secondaryMat, darkCoreMat, domeMat);

        const parts: Record<string, THREE.Object3D> = {};
        const partLists: Record<string, THREE.Object3D[]> = {};
        const ctx: DomainNovaBuildCtx = {
          kind,
          spec,
          root,
          groundLayer,
          domeLayer,
          crownLayer,
          haloLayer,
          shadedMat,
          primaryMat,
          secondaryMat,
          darkCoreMat,
          domeMat,
          trackGeo,
          parts,
          partLists,
        };

        switch (kind) {
          case 'solar_corona_nova': buildSolarNovaSlot(ctx); break;
          case 'glacial_absolute_zero': buildGlacialNovaSlot(ctx); break;
          case 'tempest_maelstrom_surge': buildTempestNovaSlot(ctx); break;
          case 'nightlord_eclipse_domain': buildNightlordNovaSlot(ctx); break;
        }

        // Deterministic painter's order & 0 unnamed meshes guarantee
        let unnamedIdx = 0;
        groundLayer.traverse((o) => {
          if (o instanceof THREE.Mesh) {
            const pos = o.geometry.getAttribute('position');
            let minY = Infinity;
            if (pos) {
              for (let vi = 0; vi < pos.count; vi++) {
                const vy = pos.getY(vi);
                if (vy < minY) minY = vy;
              }
            }
            const effY = (Number.isFinite(minY) ? minY : 0) + o.position.y;
            o.renderOrder = Math.max(8, Math.min(34, Math.round(effY * 1000)));
          }
        });
        domeLayer.traverse((o) => {
          if (o instanceof THREE.Mesh) o.renderOrder = 38;
        });
        crownLayer.traverse((o) => {
          if (o instanceof THREE.Mesh) {
            o.renderOrder = o.material === darkCoreMat ? 42 : o.material === shadedMat ? 46 : 50;
          }
        });
        haloLayer.traverse((o) => {
          if (o instanceof THREE.Mesh) {
            o.renderOrder = o.material === darkCoreMat ? 54 : o.material === shadedMat ? 58 : 62;
          }
        });
        root.traverse((o) => {
          o.frustumCulled = false;
          if (!o.name) o.name = `${kind}_node_${p}_${unnamedIdx++}`;
        });
        this.group.add(root);

        const slotId = nextId++;
        const slot: DomainNovaSlot = {
          id: slotId,
          kind,
          spec,
          root,
          groundLayer,
          domeLayer,
          crownLayer,
          haloLayer,
          shadedMat,
          primaryMat,
          secondaryMat,
          darkCoreMat,
          domeMat,
          parts,
          partLists,
          active: false,
          mode: 'timed',
          syncKey: null,
          syncStamp: 0,
          spawnOrder: 0,
          age: 0,
          duration: spec.defaultDuration,
          radius: spec.defaultRadius,
          yaw: 0,
          phaseOffset: (slotId * 1.618) % TAU,
          primaryRgb: [spec.primaryHdr[0], spec.primaryHdr[1], spec.primaryHdr[2]],
          secondaryRgb: [spec.secondaryHdr[0], spec.secondaryHdr[1], spec.secondaryHdr[2]],
          phaseScratch: {
            u: 0,
            stage: 'charge',
            charge: 0,
            detonation: 0,
            hold: 0,
            dissolve: 0,
            groundScale: 1,
            domeScale: 1,
            domeAlpha: 0,
            petalErupt: 0,
            haloScale: 1,
            shockProgress: 0,
            shockAlpha: 0,
            visibility: 0,
            surge: 0,
          },
          handle: {
            id: slotId,
            kind,
            stage: 'charge',
            progress: 0,
            radius: spec.defaultRadius,
            active: false,
          },
        };
        this.slots.push(slot);
        this.slotsByKind[kind].push(slot);
      }
    }

    this.scene.add(this.group);
  }

  private acquireSlot(kind: DomainNovaKind): DomainNovaSlot | null {
    const pool = this.slotsByKind[kind];
    if (!pool || pool.length === 0) return null;
    for (let i = 0; i < pool.length; i++) {
      if (!pool[i].active) return pool[i];
    }
    let oldest = pool[0];
    for (let i = 1; i < pool.length; i++) {
      if (pool[i].spawnOrder < oldest.spawnOrder) oldest = pool[i];
    }
    return oldest;
  }

  private applySlotTint(slot: DomainNovaSlot, colorHex: number | undefined): void {
    const spec = slot.spec;
    const pRgb = resolveNovaColor(colorHex, spec.primaryHdr);
    slot.primaryRgb[0] = pRgb[0];
    slot.primaryRgb[1] = pRgb[1];
    slot.primaryRgb[2] = pRgb[2];
    if (colorHex !== undefined && Number.isFinite(colorHex)) {
      slot.secondaryRgb[0] = clamp(pRgb[0] * 0.84 + 0.10, 0, DOMAIN_NOVA_MAX_HDR);
      slot.secondaryRgb[1] = clamp(pRgb[1] * 0.84 + 0.10, 0, DOMAIN_NOVA_MAX_HDR);
      slot.secondaryRgb[2] = clamp(pRgb[2] * 0.84 + 0.10, 0, DOMAIN_NOVA_MAX_HDR);
    } else {
      slot.secondaryRgb[0] = spec.secondaryHdr[0];
      slot.secondaryRgb[1] = spec.secondaryHdr[1];
      slot.secondaryRgb[2] = spec.secondaryHdr[2];
    }
  }

  private updateHandle(slot: DomainNovaSlot): DomainNovaInstance {
    slot.handle.stage = slot.phaseScratch.stage;
    slot.handle.progress = slot.phaseScratch.u;
    slot.handle.radius = slot.radius;
    slot.handle.active = slot.active;
    return slot.handle;
  }

  /**
   * Spawns (or recycles) a 4-stage Domain-Expansion Nova burst at `pos` (`Vector3`, `[x,y,z]`, or `{x,y,z}`).
   * Returns a zero-allocation instance handle (or `null` if disposed).
   */
  spawnNova(
    kind: DomainNovaKind,
    pos: DomainNovaPosLike,
    opts?: DomainNovaSpawnOpts,
  ): DomainNovaInstance | null {
    if (Array.isArray(pos)) {
      return this.spawnAt(kind, pos[0], pos[1], pos[2], opts);
    }
    const p = pos as { x: number; y: number; z: number };
    return this.spawnAt(kind, p.x, p.y, p.z, opts);
  }

  /** Spawns (or recycles) a 4-stage Domain-Expansion Nova burst at explicit coordinates `(x, y, z)`. */
  spawnAt(
    kind: DomainNovaKind,
    x: number,
    y: number,
    z: number,
    opts?: DomainNovaSpawnOpts,
  ): DomainNovaInstance | null {
    if (this.disposed) return null;
    const slot = this.acquireSlot(kind);
    if (!slot) return null;

    const spec = slot.spec;
    slot.active = true;
    slot.mode = 'timed';
    slot.syncKey = null;
    slot.syncStamp = 0;
    slot.duration = clamp(opts?.duration ?? spec.defaultDuration, 0.8, 25.0);
    slot.age = clamp(opts?.initialProgress ?? 0, 0, 0.999) * slot.duration;
    slot.radius = clamp(opts?.radius ?? spec.defaultRadius, 1.0, 12.0);
    slot.yaw = Number.isFinite(opts?.yaw ?? 0) ? (opts?.yaw ?? 0) : 0;
    slot.spawnOrder = ++this.spawnCounter;

    this.applySlotTint(slot, opts?.colorHex);

    const px = Number.isFinite(x) ? x : 0;
    const py = Number.isFinite(y) ? y : 0;
    const pz = Number.isFinite(z) ? z : 0;
    slot.root.position.set(px, py, pz);
    slot.root.rotation.set(0, slot.yaw, 0);
    slot.root.scale.setScalar(1);
    slot.root.visible = true;

    this.animateSlot(slot, slot.age / slot.duration, this.elapsed);
    return this.updateHandle(slot);
  }

  /** Zero-allocation continuous synchronization of active domain novas. */
  syncNovas(
    entries: readonly DomainNovaEntry[],
    dt: number,
    time?: number,
  ): void {
    if (this.disposed) return;
    const step = clamp(dt, 0, 0.25);
    this.elapsed = time !== undefined ? time : this.elapsed + step;
    const stamp = ++this.syncStampCounter;

    for (let e = 0; e < entries.length; e++) {
      const entry = entries[e];
      const pool = this.slotsByKind[entry.kind];
      if (!pool || pool.length === 0) continue;

      let slot: DomainNovaSlot | null = null;
      for (let i = 0; i < pool.length; i++) {
        if (pool[i].active && pool[i].mode === 'synced' && pool[i].syncKey === entry.id) {
          slot = pool[i];
          break;
        }
      }
      if (!slot) {
        slot = this.acquireSlot(entry.kind);
        if (!slot) continue;
        slot.active = true;
        slot.mode = 'synced';
        slot.syncKey = entry.id;
        slot.age = 0;
        slot.duration = slot.spec.defaultDuration;
        slot.spawnOrder = ++this.spawnCounter;
        slot.root.visible = true;
      }

      slot.syncStamp = stamp;
      slot.radius = clamp(entry.radius ?? slot.spec.defaultRadius, 1.0, 12.0);
      slot.yaw = Number.isFinite(entry.yaw ?? 0) ? (entry.yaw ?? 0) : 0;
      this.applySlotTint(slot, entry.colorHex);
      slot.root.position.set(
        Number.isFinite(entry.x) ? entry.x : 0,
        Number.isFinite(entry.y) ? entry.y : 0,
        Number.isFinite(entry.z) ? entry.z : 0,
      );
      slot.root.rotation.set(0, slot.yaw, 0);
      if (entry.progress !== undefined) {
        slot.age = clamp(entry.progress, 0, 0.999) * slot.duration;
      } else {
        slot.age = (slot.age + step) % slot.duration;
      }
      this.animateSlot(slot, slot.age / slot.duration, this.elapsed);
      this.updateHandle(slot);
    }

    for (let i = 0; i < this.slots.length; i++) {
      const slot = this.slots[i];
      if (!slot.active) continue;
      if (slot.mode === 'synced' && slot.syncStamp !== stamp) {
        slot.active = false;
        slot.syncKey = null;
        slot.root.visible = false;
        this.updateHandle(slot);
      } else if (slot.mode === 'timed') {
        slot.age += step;
        if (slot.age >= slot.duration) {
          slot.active = false;
          slot.root.visible = false;
          this.updateHandle(slot);
        } else {
          this.animateSlot(slot, slot.age / slot.duration, this.elapsed);
          this.updateHandle(slot);
        }
      }
    }
  }

  /** Advances all active timed domain novas by `dt` seconds with zero heap allocations. */
  update(dt: number, time?: number): void {
    if (this.disposed) return;
    const step = clamp(dt, 0, 0.25);
    this.elapsed = time !== undefined ? time : this.elapsed + step;

    for (let i = 0; i < this.slots.length; i++) {
      const slot = this.slots[i];
      if (!slot.active) continue;
      if (slot.mode === 'timed') {
        slot.age += step;
        if (slot.age >= slot.duration) {
          slot.active = false;
          slot.root.visible = false;
          this.updateHandle(slot);
          continue;
        }
      }
      this.animateSlot(slot, slot.age / slot.duration, this.elapsed);
      this.updateHandle(slot);
    }
  }

  private animateSlot(slot: DomainNovaSlot, uNorm: number, t: number): void {
    const ph = evaluateNovaPhase(uNorm, slot.phaseScratch);
    const u = slot.domeMat.uniforms;
    u.uTime.value = t + slot.phaseOffset;
    u.uOpacity.value = ph.domeAlpha;
    u.uSurge.value = ph.surge;
    setNovaHDR(
      u.uRimColor.value as THREE.Color,
      slot.primaryRgb[0],
      slot.primaryRgb[1],
      slot.primaryRgb[2],
      1.72,
    );
    setNovaHDR(
      u.uAccentColor.value as THREE.Color,
      slot.secondaryRgb[0],
      slot.secondaryRgb[1],
      slot.secondaryRgb[2],
      1.68,
    );

    // Master groundLayer XZ scaling (NEVER scale groundLayer.scale.y below 1.0 so minY >= 0.015!)
    const rScale = slot.radius / slot.spec.defaultRadius;
    const gXZ = rScale * ph.groundScale;
    slot.groundLayer.scale.set(gXZ, 1.0, gXZ);

    switch (slot.kind) {
      case 'solar_corona_nova': animateSolarNova(slot, ph, t); break;
      case 'glacial_absolute_zero': animateGlacialNova(slot, ph, t); break;
      case 'tempest_maelstrom_surge': animateTempestNova(slot, ph, t); break;
      case 'nightlord_eclipse_domain': animateNightlordNova(slot, ph, t); break;
    }
  }

  /** Returns the count of currently active domain nova slots (0..8). */
  activeCount(): number {
    let n = 0;
    for (let i = 0; i < this.slots.length; i++) {
      if (this.slots[i].active) n++;
    }
    return n;
  }

  /** Immediately hides and returns all 8 pooled slots to inactive state. */
  clear(): void {
    for (let i = 0; i < this.slots.length; i++) {
      const s = this.slots[i];
      s.active = false;
      s.syncKey = null;
      s.syncStamp = 0;
      s.age = 0;
      s.root.visible = false;
      this.updateHandle(s);
    }
  }

  /** Idempotently detaches from scene and disposes all owned geometries and materials. */
  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.clear();
    this.scene.remove(this.group);
    for (let i = 0; i < this.ownedGeos.length; i++) this.ownedGeos[i].dispose();
    for (let i = 0; i < this.ownedMats.length; i++) this.ownedMats[i].dispose();
    this.ownedGeos.length = 0;
    this.ownedMats.length = 0;
  }
}
