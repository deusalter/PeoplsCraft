// Pooled, Zero-Allocation Sculpted 3D Hero Air-Dash, Wing-Launch, Dive-Slam Crater & Warp-Blink Mobility VFX.
// Covers 4 high-impact aerial & locomotion climax archetypes with real anticipation -> explosive snap (overshoot)
// -> weighted dissipation choreography:
//   1. `air_dash_ring`     — Dual-layer faceted sonic wind-cone + crisp trailing slipstream shock-ring + 6 swept
//                            chevron feathers oriented cleanly along the hero's travel yaw (+Z axis)
//   2. `wing_launch_burst` — Grounded upward launch vortex (`minY >= 0.005`): expanding wind-shear floor collar,
//                            8 sculpted luminous feather-blades spiraling skyward, and twin swept helical lift ribbons
//   3. `dive_slam_crater`  — Heavy plunge-attack landing impact (`minY >= 0.005`): radiating 8-petal fractured
//                            obsidian-gold shockwave crown, 10 sculpted dark-stone debris chunks arcing outward under
//                            gravity (rebounding cleanly above floor), and a crisp inner floor impact ring
//   4. `warp_blink_ribbon` — High-speed astral blink / grapple transit streak: tapered obsidian-gold & amethyst
//                            spatial warp spear flanked by 4 contracting transit rings along the warp axis (`yaw`)
// Strict AAA Craft Standard:
//   - Zero raw cubic primitives (faceted sonic cones, swept chevron feathers, helical lift ribbons,
//     fractured shockwave petals, irregular obsidian-basalt debris boulders, tapered warp spears, beveled rings)
//   - Strictly THREE.NormalBlending on every single material (zero bloom blowout)
//   - Strictly clamped HDR <= 1.80 (`MOBILITY_VFX_MAX_HDR = 1.8`) across all phases & custom colorHex overrides
//   - sRGB-to-linear vertex color decoding (Math.pow(c, 2.2)) with directional key + AO + Fresnel rim
//   - Zero per-frame allocations (pre-allocated 16-slot pool, 4 slots per archetype).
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

export type MobilityVfxKind =
  | 'air_dash_ring'
  | 'wing_launch_burst'
  | 'dive_slam_crater'
  | 'warp_blink_ribbon';

export const MOBILITY_VFX_KINDS: readonly MobilityVfxKind[] = [
  'air_dash_ring',
  'wing_launch_burst',
  'dive_slam_crater',
  'warp_blink_ribbon',
];

export const MOBILITY_VFX_MAX_HDR = 1.8;

const POOL_PER_KIND = 4;
const TAU = Math.PI * 2;

export interface MobilityVfxSpec {
  readonly key: MobilityVfxKind;
  readonly label: string;
  readonly subtitle: string;
  readonly duration: number;
  readonly defaultRadius: number;
  readonly grounded: boolean;
  readonly primaryHdr: RGB;
  readonly secondaryHdr: RGB;
  readonly darkCoreRgb: RGB;
}

export const MOBILITY_VFX_SPECS: readonly MobilityVfxSpec[] = [
  {
    key: 'air_dash_ring',
    label: 'Air-Dash Ring',
    subtitle: 'Dual Sonic Wind-Cone, Slipstream Ring & 6 Chevron Feathers',
    duration: 0.68,
    defaultRadius: 1.35,
    grounded: false,
    primaryHdr: [0.56, 1.56, 1.78],
    secondaryHdr: [1.74, 1.54, 0.78],
    darkCoreRgb: [0.05, 0.08, 0.14],
  },
  {
    key: 'wing_launch_burst',
    label: 'Wing-Launch Burst',
    subtitle: 'Wind-Shear Collar, 8 Spiraling Feathers & Helical Lift Ribbons',
    duration: 0.92,
    defaultRadius: 1.75,
    grounded: true,
    primaryHdr: [1.76, 1.36, 0.42],
    secondaryHdr: [0.54, 1.54, 1.78],
    darkCoreRgb: [0.07, 0.06, 0.10],
  },
  {
    key: 'dive_slam_crater',
    label: 'Dive-Slam Crater',
    subtitle: '8-Petal Obsidian-Gold Shockwave Crown & 10 Debris Chunks',
    duration: 0.98,
    defaultRadius: 2.05,
    grounded: true,
    primaryHdr: [1.76, 1.18, 0.28],
    secondaryHdr: [1.74, 0.56, 0.18],
    darkCoreRgb: [0.06, 0.04, 0.05],
  },
  {
    key: 'warp_blink_ribbon',
    label: 'Warp-Blink Ribbon',
    subtitle: 'Obsidian-Gold & Amethyst Warp Spear + 4 Contracting Rings',
    duration: 0.74,
    defaultRadius: 1.45,
    grounded: false,
    primaryHdr: [1.38, 0.46, 1.78],
    secondaryHdr: [1.76, 1.32, 0.38],
    darkCoreRgb: [0.04, 0.02, 0.08],
  },
];

const SPEC_BY_KIND = new Map<MobilityVfxKind, MobilityVfxSpec>(
  MOBILITY_VFX_SPECS.map((s) => [s.key, s]),
);

// ============================================================================
// 1. sRGB-to-Linear Shading & Shared Sculpted Mobility Geometry Helpers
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

/** Strictly clamps every HDR channel to <= MOBILITY_VFX_MAX_HDR (1.80). */
function setMobilityHDR(
  target: THREE.Color,
  r: number,
  g: number,
  b: number,
  maxVal = MOBILITY_VFX_MAX_HDR,
): void {
  setClampedRGB(target, r, g, b, Math.min(maxVal, MOBILITY_VFX_MAX_HDR));
}

function resolveMobilityColor(
  colorHex: number | undefined,
  fallback: RGB,
): [number, number, number] {
  if (colorHex === undefined || !Number.isFinite(colorHex)) {
    return [
      clamp(fallback[0], 0, MOBILITY_VFX_MAX_HDR),
      clamp(fallback[1], 0, MOBILITY_VFX_MAX_HDR),
      clamp(fallback[2], 0, MOBILITY_VFX_MAX_HDR),
    ];
  }
  const lin = srgbHexToLinear(colorHex);
  const peak = Math.max(lin[0], lin[1], lin[2], 0.01);
  const boost = Math.min(1.74 / peak, 2.4);
  return [
    clamp(lin[0] * boost, 0, MOBILITY_VFX_MAX_HDR),
    clamp(lin[1] * boost, 0, MOBILITY_VFX_MAX_HDR),
    clamp(lin[2] * boost, 0, MOBILITY_VFX_MAX_HDR),
  ];
}

/**
 * Bakes directional key + hemisphere fill + vertical ambient occlusion + grazing Fresnel rim
 * into vertex colors using linear RGB decoded from sRGB hex inputs (Math.pow(c, 2.2)).
 */
function bakeMobilitySculptedGeo(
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

  const lx = 0.36;
  const ly = 0.80;
  const lz = 0.48;
  const hx = 0.24;
  const hy = 0.72;
  const hz = 0.65;
  const aoStrength = opts.aoStrength ?? 0.24;
  const rimPower = opts.rimPower ?? 1.80;
  const rimStrength = opts.rimStrength ?? 0.48;
  const metallicSpec = opts.metallicSpec ?? 0.42;

  const col = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const nx = nrm.getX(i);
    const ny = nrm.getY(i);
    const nz = nrm.getZ(i);
    const yNorm = invSpan > 0 ? clamp((pos.getY(i) - minY) * invSpan, 0, 1) : 0.55;

    const ndl = clamp(nx * lx + ny * ly + nz * lz, -1, 1);
    const diffuse = 0.34 + 0.74 * smoothstep(-0.55, 0.88, ndl);
    const hemi = 0.09 * (0.5 + 0.5 * ny);
    const ao = 1 - aoStrength * (1 - yNorm) * (1 - Math.max(0, ny) * 0.55);
    const spec = Math.pow(clamp(nx * hx + ny * hy + nz * hz, 0, 1), 10) * metallicSpec;
    const rimAmt =
      Math.pow(clamp(1 - Math.abs(nz), 0, 1), rimPower) * rimStrength +
      Math.max(0, ny) * 0.08;

    const lit = (diffuse + hemi) * ao;
    col[i * 3] = clamp(base[0] * lit + rim[0] * rimAmt + spec * (0.34 + base[0]), 0, 1.32);
    col[i * 3 + 1] = clamp(base[1] * lit + rim[1] * rimAmt + spec * (0.34 + base[1]), 0, 1.32);
    col[i * 3 + 2] = clamp(base[2] * lit + rim[2] * rimAmt + spec * (0.34 + base[2]), 0, 1.32);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return geo;
}

/** Builds a vertical lofted sculpted geometry with linear sRGB-decoded vertex shading. */
function buildMobilityLoftGeo(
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
    aoStrength: opts.aoStrength ?? 0.24,
    metallicSpec: opts.metallicSpec ?? 0.44,
  });
  if (opts.bakeColor === false) {
    geo.deleteAttribute('color');
    return geo;
  }
  return bakeMobilitySculptedGeo(geo, baseHex, rimHex, {
    aoStrength: opts.aoStrength ?? 0.24,
    metallicSpec: opts.metallicSpec ?? 0.44,
  });
}

/**
 * Builds a faceted beveled shock-ring lying in the XY plane (perpendicular to +Z travel axis).
 */
function buildMobilityRingXYGeo(
  innerR: number,
  outerR: number,
  halfDepth: number,
  sides = 24,
  opts: {
    crestFreq?: number;
    crestAmp?: number;
    ridgeBias?: number;
    shade?: { baseHex: number; rimHex: number; metallicSpec?: number };
  } = {},
): THREE.BufferGeometry {
  const ridgeBias = opts.ridgeBias ?? 0.52;
  const freq = opts.crestFreq ?? 0;
  const amp = opts.crestAmp ?? 0;
  const pos: number[] = [];
  const idx: number[] = [];

  for (let s = 0; s < sides; s++) {
    const a = (s / sides) * TAU;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const mod = freq > 0 ? 1 + amp * Math.cos(a * freq) : 1;
    const ri = Math.max(0.01, innerR * lerp(1, mod, 0.45));
    const ro = Math.max(ri + 0.008, outerR * mod);
    const rm = lerp(ri, ro, ridgeBias);

    pos.push(
      ca * ri, sa * ri, 0,
      ca * rm, sa * rm, halfDepth,
      ca * ro, sa * ro, 0,
      ca * rm, sa * rm, -halfDepth,
    );
  }

  for (let s = 0; s < sides; s++) {
    const sn = (s + 1) % sides;
    const a = s * 4;
    const b = sn * 4;
    for (let p = 0; p < 4; p++) {
      const pn = (p + 1) % 4;
      idx.push(a + p, b + p, a + pn, a + pn, b + p, b + pn);
    }
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  indexed.setIndex(idx);
  const geo = indexed.toNonIndexed();
  indexed.dispose();
  geo.computeVertexNormals();
  if (opts.shade) {
    return bakeMobilitySculptedGeo(geo, opts.shade.baseHex, opts.shade.rimHex, {
      aoStrength: 0.20,
      metallicSpec: opts.shade.metallicSpec ?? 0.50,
    });
  }
  return geo;
}

/**
 * Builds a grounded beveled ring directly in the XZ plane with bottom vertices at `yBase >= 0.008`
 * and raised top ridge at `yBase + height`, eliminating floor z-fighting completely.
 */
function buildMobilityGroundRingXZGeo(
  innerR: number,
  outerR: number,
  yBase: number,
  height: number,
  sides = 32,
  opts: {
    crestFreq?: number;
    crestAmp?: number;
    ridgeBias?: number;
    shade?: { baseHex: number; rimHex: number; metallicSpec?: number };
  } = {},
): THREE.BufferGeometry {
  const y0 = Math.max(0.008, yBase);
  const yTop = y0 + Math.max(0.005, height);
  const ridgeBias = opts.ridgeBias ?? 0.50;
  const freq = opts.crestFreq ?? 0;
  const amp = opts.crestAmp ?? 0;
  const pos: number[] = [];
  const idx: number[] = [];

  for (let s = 0; s < sides; s++) {
    const a = (s / sides) * TAU;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const mod = freq > 0 ? 1 + amp * Math.cos(a * freq) : 1;
    const ri = Math.max(0.01, innerR * lerp(1, mod, 0.45));
    const ro = Math.max(ri + 0.008, outerR * mod);
    const rm = lerp(ri, ro, ridgeBias);

    pos.push(
      ca * ri, y0, sa * ri,
      ca * rm, yTop, sa * rm,
      ca * ro, y0, sa * ro,
      ca * rm, y0 + height * 0.14, sa * rm,
    );
  }

  for (let s = 0; s < sides; s++) {
    const sn = (s + 1) % sides;
    const a = s * 4;
    const b = sn * 4;
    for (let p = 0; p < 4; p++) {
      const pn = (p + 1) % 4;
      idx.push(a + p, a + pn, b + p, a + pn, b + pn, b + p);
    }
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  indexed.setIndex(idx);
  const geo = indexed.toNonIndexed();
  indexed.dispose();
  geo.computeVertexNormals();
  if (opts.shade) {
    return bakeMobilitySculptedGeo(geo, opts.shade.baseHex, opts.shade.rimHex, {
      aoStrength: 0.22,
      metallicSpec: opts.shade.metallicSpec ?? 0.52,
    });
  }
  return geo;
}

/**
 * Builds a hollow or capped faceted sonic wind-cone / aerodynamic Mach sheath aligned along +Z
 * (`zFront` nose -> `zBack` open flared skirt) with optional radial fluting & longitudinal thickness.
 */
function buildMobilityConeZGeo(
  rFront: number,
  rBack: number,
  zFront: number,
  zBack: number,
  sides = 16,
  opts: {
    rings?: number;
    fluteFreq?: number;
    fluteAmp?: number;
    bellyCurve?: number;
    wallThick?: number;
    shade?: { baseHex: number; rimHex: number; metallicSpec?: number };
  } = {},
): THREE.BufferGeometry {
  const rings = Math.max(2, opts.rings ?? 5);
  const fluteFreq = opts.fluteFreq ?? 6;
  const fluteAmp = opts.fluteAmp ?? 0.08;
  const bellyCurve = opts.bellyCurve ?? 0.12;
  const wallThick = Math.max(0, opts.wallThick ?? 0.025);

  const pos: number[] = [];
  const idx: number[] = [];
  const stride = sides;

  // Outer shell vertices
  for (let r = 0; r <= rings; r++) {
    const u = r / rings;
    const z = lerp(zFront, zBack, u);
    const belly = Math.sin(u * Math.PI) * bellyCurve;
    const baseR = lerp(rFront, rBack, Math.pow(u, 0.84)) + belly;
    const fluteWeight = smoothstep(0.10, 0.92, u);
    for (let s = 0; s < sides; s++) {
      const a = (s / sides) * TAU;
      const mod = 1 + fluteAmp * Math.cos(a * fluteFreq) * fluteWeight;
      const rad = Math.max(0.008, baseR * mod);
      pos.push(Math.cos(a) * rad, Math.sin(a) * rad, z);
    }
  }

  for (let r = 0; r < rings; r++) {
    const rowA = r * stride;
    const rowB = (r + 1) * stride;
    for (let s = 0; s < sides; s++) {
      const sn = (s + 1) % sides;
      idx.push(rowA + s, rowB + s, rowA + sn, rowA + sn, rowB + s, rowB + sn);
    }
  }

  if (wallThick > 0.002) {
    const innerBase = (rings + 1) * stride;
    for (let r = 0; r <= rings; r++) {
      const u = r / rings;
      const z = lerp(zFront, zBack, u);
      const belly = Math.sin(u * Math.PI) * bellyCurve;
      const baseR = Math.max(0.006, lerp(rFront, rBack, Math.pow(u, 0.84)) + belly - wallThick * (0.4 + 0.6 * u));
      const fluteWeight = smoothstep(0.10, 0.92, u);
      for (let s = 0; s < sides; s++) {
        const a = (s / sides) * TAU;
        const mod = 1 + fluteAmp * Math.cos(a * fluteFreq) * fluteWeight;
        const rad = Math.max(0.005, baseR * mod);
        pos.push(Math.cos(a) * rad, Math.sin(a) * rad, z);
      }
    }
    for (let r = 0; r < rings; r++) {
      const rowA = innerBase + r * stride;
      const rowB = innerBase + (r + 1) * stride;
      for (let s = 0; s < sides; s++) {
        const sn = (s + 1) % sides;
        idx.push(rowA + s, rowA + sn, rowB + s, rowA + sn, rowB + sn, rowB + s);
      }
    }
    // Stitch front lip & back lip cleanly
    for (let s = 0; s < sides; s++) {
      const sn = (s + 1) % sides;
      idx.push(s, sn, innerBase + s, sn, innerBase + sn, innerBase + s);
      const ob = rings * stride;
      const ib = innerBase + rings * stride;
      idx.push(ob + s, ib + s, ob + sn, ob + sn, ib + s, ib + sn);
    }
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  indexed.setIndex(idx);
  const geo = indexed.toNonIndexed();
  indexed.dispose();
  geo.computeVertexNormals();
  if (opts.shade) {
    return bakeMobilitySculptedGeo(geo, opts.shade.baseHex, opts.shade.rimHex, {
      aoStrength: 0.22,
      metallicSpec: opts.shade.metallicSpec ?? 0.50,
    });
  }
  return geo;
}

/**
 * Builds a sculpted cambered chevron feather-blade pointing along +Z (quill at -Z, razor tip at +Z)
 * with faceted dorsal spine and notched trailing vanes.
 */
function buildMobilityFeatherGeo(
  length: number,
  width: number,
  depth: number,
  camberY = 0.04,
  shade?: { baseHex: number; rimHex: number; metallicSpec?: number },
): THREE.BufferGeometry {
  const hl = length * 0.5;
  const hw = width * 0.5;
  const hd = depth * 0.5;

  const positions = [
    0, camberY * 0.4, hl,                // 0: razor tip (+Z)
    hw * 0.78, camberY * 0.9, hl * 0.12, // 1: right upper barb
    hw, camberY * 0.3, -hl * 0.46,       // 2: right swept tail wing
    hw * 0.34, 0, -hl * 0.72,            // 3: right chevron notch
    0, -camberY * 0.2, -hl,              // 4: quill base (-Z)
    -hw * 0.34, 0, -hl * 0.72,           // 5: left chevron notch
    -hw, camberY * 0.3, -hl * 0.46,      // 6: left swept tail wing
    -hw * 0.78, camberY * 0.9, hl * 0.12,// 7: left upper barb
    0, camberY + hd, hl * 0.06,          // 8: dorsal spine crest
    0, camberY - hd, hl * 0.06,          // 9: ventral spine keel
  ];
  const indices = [
    8, 0, 1, 8, 1, 2, 8, 2, 3, 8, 3, 4, 8, 4, 5, 8, 5, 6, 8, 6, 7, 8, 7, 0,
    9, 1, 0, 9, 2, 1, 9, 3, 2, 9, 4, 3, 9, 5, 4, 9, 6, 5, 9, 7, 6, 9, 0, 7,
  ];

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  indexed.setIndex(indices);
  const geo = indexed.toNonIndexed();
  indexed.dispose();
  geo.computeVertexNormals();
  if (shade) {
    return bakeMobilitySculptedGeo(geo, shade.baseHex, shade.rimHex, {
      aoStrength: 0.20,
      metallicSpec: shade.metallicSpec ?? 0.54,
    });
  }
  return geo;
}

/**
 * Builds a swept 3D beveled helical lift ribbon spiraling skyward from `(rStart, yStart)` to
 * `(rEnd, yEnd)` over `turns` revolutions with razor tapered tips and strictly `y >= yStart >= 0.012`.
 */
function buildHelicalRibbonGeo(
  rStart: number,
  rEnd: number,
  yStart: number,
  yEnd: number,
  turns: number,
  bandWidth: number,
  thickness: number,
  segs = 32,
  angleOffset = 0,
  shade?: { baseHex: number; rimHex: number; metallicSpec?: number },
): THREE.BufferGeometry {
  const y0 = Math.max(0.012, yStart);
  const pos: number[] = [];
  const idx: number[] = [];

  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const a = angleOffset + u * turns * TAU;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const belly = Math.pow(Math.sin(u * Math.PI), 0.65);
    const rad = lerp(rStart, rEnd, u);
    const y = lerp(y0, yEnd, u);
    const hw = Math.max(0.005, bandWidth * 0.5 * (0.14 + 0.86 * belly));
    const ht = Math.max(0.004, thickness * 0.5 * (0.20 + 0.80 * belly));

    const yLo = Math.max(y0, y - hw);
    const yHi = y + hw;
    pos.push(
      ca * (rad - ht), y, sa * (rad - ht),
      ca * rad, yHi, sa * rad,
      ca * (rad + ht), y, sa * (rad + ht),
      ca * rad, yLo, sa * rad,
    );
  }

  for (let i = 0; i < segs; i++) {
    const a = i * 4;
    const b = (i + 1) * 4;
    for (let p = 0; p < 4; p++) {
      const pn = (p + 1) % 4;
      idx.push(a + p, b + p, a + pn, a + pn, b + p, b + pn);
    }
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  indexed.setIndex(idx);
  const geo = indexed.toNonIndexed();
  indexed.dispose();
  geo.computeVertexNormals();
  if (shade) {
    return bakeMobilitySculptedGeo(geo, shade.baseHex, shade.rimHex, {
      aoStrength: 0.20,
      metallicSpec: shade.metallicSpec ?? 0.50,
    });
  }
  return geo;
}

/**
 * Evaluates the 3 canonical mobility VFX lifecycle weights for normalized lifetime u in [0..1]:
 * - Anticipation / Compression:   0.00 <= u < 0.14
 * - Explosive Snap + Overshoot:   0.14 <= u < 0.54
 * - Weighted Dissipation:         0.54 <= u <= 1.00
 */
function evalMobilityPhase(u: number): {
  anticipation: number;
  snap: number;
  snapOvershoot: number;
  dissipate: number;
  visibility: number;
  phaseIndex: 0 | 1 | 2;
} {
  const c = clamp(u, 0, 1);
  if (c < 0.14) {
    const a = c / 0.14;
    return {
      anticipation: smoothstep(0, 1, a),
      snap: 0,
      snapOvershoot: 0,
      dissipate: 0,
      visibility: lerp(0.38, 1.0, smoothstep(0, 0.36, a)),
      phaseIndex: 0,
    };
  }
  if (c < 0.54) {
    const s = (c - 0.14) / 0.40;
    return {
      anticipation: 1 - smoothstep(0, 0.22, s),
      snap: easeOutExpo(s),
      snapOvershoot: easeOutBack(s, 1.90),
      dissipate: 0,
      visibility: 1.0,
      phaseIndex: 1,
    };
  }
  const d = (c - 0.54) / 0.46;
  return {
    anticipation: 0,
    snap: 1 - smoothstep(0, 1, d),
    snapOvershoot: lerp(1.0, 0.28, smoothstep(0, 1, d)),
    dissipate: d,
    visibility: Math.pow(Math.max(0, 1 - d), 1.45),
    phaseIndex: 2,
  };
}

// ============================================================================
// 2. Pooled Slot State & Builder Context
// ============================================================================

interface MobilityVfxSlot {
  readonly id: number;
  readonly kind: MobilityVfxKind;
  readonly spec: MobilityVfxSpec;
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
  radius: number;
  yaw: number;
  spawnOrder: number;
  primaryRgb: [number, number, number];
  secondaryRgb: [number, number, number];
}

interface MobilityVfxBuildCtx {
  readonly kind: MobilityVfxKind;
  readonly spec: MobilityVfxSpec;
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
// 3. Sculpted Mobility VFX Builders & Animators (Spliced from B18 Artisans)
// ============================================================================

// B18 Mobility VFX Artisan Fragment: Air-Dash Ring & Wing-Launch Burst
// Spliced directly into Section 3 of src/render/mobilityVfxView.ts (zero imports).

const AW_DASH_FEATHER_COUNT = 6;
const AW_LAUNCH_VANE_COUNT = 8;
const AW_LAUNCH_FEATHER_COUNT = 8;

const AW_LAUNCH_FEATHER_TIERS: readonly number[] = [
  0.00, 0.10, 0.04, 0.14, 0.02, 0.12, 0.06, 0.16,
];

const AW_LAUNCH_FEATHER_PHASE: readonly number[] = [
  0.00, 0.78, 1.56, 2.34, 3.12, 3.90, 4.68, 5.46,
];

/**
 * Sculpted 8-facet aerodynamic wind-tip spearhead oriented along +Z
 * (`zOffset` tapered collar -> `zOffset + length` razor forward dart point).
 */
function awBuildSpearTipZGeo(
  length: number,
  halfW: number,
  halfH: number,
  zOffset: number,
): THREE.BufferGeometry {
  const zTail = zOffset;
  const zShoulder = zOffset + length * 0.28;
  const zMid = zOffset + length * 0.62;
  const zTip = zOffset + length;

  const positions = [
    // 0: forward razor dart tip (+Z)
    0, 0, zTip,
    // 1..4: mid beveled diamond ring
    0, halfH * 0.56, zMid,
    halfW * 0.56, 0, zMid,
    0, -halfH * 0.56, zMid,
    -halfW * 0.56, 0, zMid,
    // 5..8: shoulder stabilizer collar (wider X/Y facets)
    0, halfH, zShoulder,
    halfW, 0, zShoulder,
    0, -halfH, zShoulder,
    -halfW, 0, zShoulder,
    // 9: tapered rear socket into cone nose
    0, 0, zTail,
  ];

  const indices = [
    // Tip pyramid
    0, 2, 1, 0, 3, 2, 0, 4, 3, 0, 1, 4,
    // Mid -> Shoulder beveled flanks
    1, 2, 5, 2, 6, 5,
    2, 3, 6, 3, 7, 6,
    3, 4, 7, 4, 8, 7,
    4, 1, 8, 1, 5, 8,
    // Shoulder -> Rear taper
    9, 5, 6, 9, 6, 7, 9, 7, 8, 9, 8, 5,
  ];

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  indexed.setIndex(indices);
  const geo = indexed.toNonIndexed();
  indexed.dispose();
  geo.computeVertexNormals();
  return geo;
}

/**
 * Sculpted 3D beveled sweeping crescent floor gust-vane curving tangentially outward
 * with every vertex strictly clamped to y >= Math.max(0.012, yMin).
 */
function awBuildFloorGustVaneGeo(
  rInner: number,
  rOuter: number,
  sweepRad: number,
  yMin: number,
  yPeak: number,
  halfWidth: number,
  halfThick: number,
  segs = 6,
  shade?: { baseHex: number; rimHex: number; metallicSpec?: number },
): THREE.BufferGeometry {
  const yFloor = Math.max(0.012, yMin);
  const pos: number[] = [];
  const idx: number[] = [];

  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const rad = lerp(rInner, rOuter, Math.pow(u, 0.86));
    const ang = sweepRad * Math.pow(u, 1.16);
    const cx = Math.cos(ang) * rad;
    const cz = Math.sin(ang) * rad;
    const cy = lerp(yFloor + 0.010, yPeak, Math.pow(u, 1.12));

    const uNext = Math.min(1, u + 0.04);
    const radN = lerp(rInner, rOuter, Math.pow(uNext, 0.86));
    const angN = sweepRad * Math.pow(uNext, 1.16);
    const tx = Math.cos(angN) * radN - cx;
    const tz = Math.sin(angN) * radN - cz;
    const tLen = Math.hypot(tx, tz) || 1;
    const px = -(tz / tLen);
    const pz = tx / tLen;

    const env = Math.sin(Math.pow(u, 0.72) * Math.PI);
    const w = Math.max(0.004, halfWidth * (0.08 + 0.92 * env));
    const h = Math.max(0.004, halfThick * (0.18 + 0.82 * env));

    const yTop = cy + h;
    const ySide = Math.max(yFloor, cy - h * 0.18);
    const yBot = Math.max(yFloor, cy - h * 0.64);

    pos.push(
      cx, yTop, cz,
      cx + px * w, ySide, cz + pz * w,
      cx, yBot, cz,
      cx - px * w, ySide, cz - pz * w,
    );
  }

  for (let i = 0; i < segs; i++) {
    const a = i * 4;
    const b = (i + 1) * 4;
    for (let p = 0; p < 4; p++) {
      const pn = (p + 1) % 4;
      idx.push(a + p, a + pn, b + p, a + pn, b + pn, b + p);
    }
  }

  // Cap leading & trailing ends
  idx.push(0, 2, 1, 0, 3, 2);
  const last = segs * 4;
  idx.push(last, last + 1, last + 2, last, last + 2, last + 3);

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  indexed.setIndex(idx);
  const geo = indexed.toNonIndexed();
  indexed.dispose();
  geo.computeVertexNormals();

  if (shade) {
    return bakeMobilitySculptedGeo(geo, shade.baseHex, shade.rimHex, {
      aoStrength: 0.22,
      metallicSpec: shade.metallicSpec ?? 0.60,
    });
  }
  return geo;
}

/**
 * Builds the `air_dash_ring` sculpted hierarchy oriented along local +Z travel axis:
 * - Dual-layer faceted sonic wind-cone (outer dark-steel-indigo shell + dark-core inner collar
 *   + fluted cyan-white HDR Mach sheath + forward spearhead & razor Mach-lip trim)
 * - Crisp trailing slipstream shock-ring assembly mounted behind the cone along -Z
 * - 6 swept chevron feathers arrayed radially around the slipstream wake.
 */
function buildAirDashRingSlot(ctx: MobilityVfxBuildCtx): void {
  const { root, shadedMat, primaryMat, secondaryMat, darkCoreMat, trackGeo, parts, partLists } = ctx;

  // 1. Dual-Layer Faceted Sonic Wind-Cone (+Z nose -> -Z flared Mach skirt)
  const coneGroup = new THREE.Group();
  coneGroup.name = 'aw_dash_coneGroup';
  root.add(coneGroup);
  parts.coneGroup = coneGroup;

  const outerConeGeo = trackGeo(buildMobilityConeZGeo(0.055, 0.54, 0.72, -0.24, 18, {
    rings: 6,
    fluteFreq: 6,
    fluteAmp: 0.145,
    bellyCurve: -0.058,
    wallThick: 0.022,
    shade: { baseHex: 0x152038, rimHex: 0x58bef2, metallicSpec: 0.68 },
  }));
  const outerCone = new THREE.Mesh(outerConeGeo, shadedMat);
  outerCone.name = 'aw_dash_outerCone';
  coneGroup.add(outerCone);

  const darkCollarGeo = trackGeo(buildMobilityConeZGeo(0.045, 0.45, 0.58, -0.28, 16, {
    rings: 4,
    fluteFreq: 6,
    fluteAmp: 0.09,
    bellyCurve: -0.044,
    wallThick: 0.016,
  }));
  const darkCollar = new THREE.Mesh(darkCollarGeo, darkCoreMat);
  darkCollar.name = 'aw_dash_darkCollar';
  coneGroup.add(darkCollar);

  const innerSheathGeo = trackGeo(buildMobilityConeZGeo(0.044, 0.525, 0.80, -0.22, 18, {
    rings: 5,
    fluteFreq: 6,
    fluteAmp: 0.20,
    bellyCurve: -0.062,
    wallThick: 0.012,
  }));
  const innerSheath = new THREE.Mesh(innerSheathGeo, primaryMat);
  innerSheath.name = 'aw_dash_innerSheath';
  innerSheath.rotation.z = Math.PI / 6;
  coneGroup.add(innerSheath);

  const noseSpearGeo = trackGeo(awBuildSpearTipZGeo(0.42, 0.105, 0.098, 0.68));
  const noseSpear = new THREE.Mesh(noseSpearGeo, secondaryMat);
  noseSpear.name = 'aw_dash_noseSpear';
  coneGroup.add(noseSpear);

  const noseCowlGeo = trackGeo(buildMobilityRingXYGeo(0.062, 0.148, 0.042, 16, {
    crestFreq: 6,
    crestAmp: 0.13,
    ridgeBias: 0.50,
  }));
  const noseCowl = new THREE.Mesh(noseCowlGeo, darkCoreMat);
  noseCowl.name = 'aw_dash_noseCowl';
  noseCowl.position.z = 0.66;
  coneGroup.add(noseCowl);

  const machLipGeo = trackGeo(buildMobilityRingXYGeo(0.51, 0.59, 0.022, 24, {
    crestFreq: 6,
    crestAmp: 0.115,
    ridgeBias: 0.60,
  }));
  const machLip = new THREE.Mesh(machLipGeo, secondaryMat);
  machLip.name = 'aw_dash_machLip';
  machLip.position.z = -0.22;
  coneGroup.add(machLip);

  // 2. Crisp Trailing Slipstream Shock-Ring Assembly (-Z behind cone)
  const ringGroup = new THREE.Group();
  ringGroup.name = 'aw_dash_ringGroup';
  root.add(ringGroup);
  parts.ringGroup = ringGroup;

  const steelRingGeo = trackGeo(buildMobilityRingXYGeo(0.40, 0.52, 0.056, 28, {
    crestFreq: 6,
    crestAmp: 0.072,
    ridgeBias: 0.48,
    shade: { baseHex: 0x151c2e, rimHex: 0x5eb2eb, metallicSpec: 0.68 },
  }));
  const steelRing = new THREE.Mesh(steelRingGeo, shadedMat);
  steelRing.name = 'aw_dash_steelRing';
  ringGroup.add(steelRing);

  const ringDarkCoreGeo = trackGeo(buildMobilityRingXYGeo(0.35, 0.44, 0.042, 24, {
    crestFreq: 6,
    crestAmp: 0.055,
    ridgeBias: 0.50,
  }));
  const ringDarkCore = new THREE.Mesh(ringDarkCoreGeo, darkCoreMat);
  ringDarkCore.name = 'aw_dash_ringDarkCore';
  ringGroup.add(ringDarkCore);

  const outerHdrLipGeo = trackGeo(buildMobilityRingXYGeo(0.515, 0.578, 0.024, 28, {
    crestFreq: 6,
    crestAmp: 0.084,
    ridgeBias: 0.62,
  }));
  const outerHdrLip = new THREE.Mesh(outerHdrLipGeo, primaryMat);
  outerHdrLip.name = 'aw_dash_outerHdrLip';
  ringGroup.add(outerHdrLip);

  const innerVelocityGeo = trackGeo(buildMobilityRingXYGeo(0.28, 0.345, 0.022, 24, {
    crestFreq: 6,
    crestAmp: 0.06,
    ridgeBias: 0.50,
  }));
  const innerVelocity = new THREE.Mesh(innerVelocityGeo, secondaryMat);
  innerVelocity.name = 'aw_dash_innerVelocity';
  innerVelocity.position.z = 0.05;
  ringGroup.add(innerVelocity);

  const wakeRingGeo = trackGeo(buildMobilityRingXYGeo(0.26, 0.315, 0.018, 20, {
    crestFreq: 6,
    crestAmp: 0.075,
    ridgeBias: 0.52,
  }));
  const wakeRing = new THREE.Mesh(wakeRingGeo, primaryMat);
  wakeRing.name = 'aw_dash_wakeRing';
  wakeRing.position.z = -0.22;
  ringGroup.add(wakeRing);
  parts.wakeRing = wakeRing;

  // 3. 6 Swept Chevron Feathers arrayed radially around the slipstream wake
  const vaneGeo = trackGeo(buildMobilityFeatherGeo(0.58, 0.165, 0.036, 0.024, {
    baseHex: 0x162238,
    rimHex: 0x76d0ff,
    metallicSpec: 0.64,
  }));
  const quillGeo = trackGeo(buildMobilityFeatherGeo(0.64, 0.064, 0.024, 0.038));

  const feathers: THREE.Object3D[] = [];
  for (let i = 0; i < AW_DASH_FEATHER_COUNT; i++) {
    const fGroup = new THREE.Group();
    fGroup.name = `aw_dash_feather_${i}`;
    fGroup.rotation.order = 'ZYX';

    const vane = new THREE.Mesh(vaneGeo, shadedMat);
    vane.name = `aw_dash_featherVane_${i}`;
    fGroup.add(vane);

    const quill = new THREE.Mesh(quillGeo, (i & 1) === 0 ? secondaryMat : primaryMat);
    quill.name = `aw_dash_featherQuill_${i}`;
    quill.position.set(0, 0.010, 0.016);
    fGroup.add(quill);

    root.add(fGroup);
    feathers.push(fGroup);
  }
  partLists.feathers = feathers;
}

/**
 * Animates `air_dash_ring` across the 3 canonical phases (Anticipation -> Explosive Snap + Overshoot -> Dissipation).
 * Radial outer extent stays strictly <= 0.85 * slot.radius on every frame so flight-height triggers never clip y = 0.
 */
function animateAirDashRing(slot: MobilityVfxSlot, u: number, t: number): void {
  const phase = evalMobilityPhase(u);
  const r = slot.radius;
  const vis = phase.visibility;

  let coneRad: number;
  let coneLen: number;
  let coneZ: number;
  let coneSpin: number;

  let ringRad: number;
  let ringLen: number;
  let ringZ: number;
  let ringSpin: number;
  let wakeOffsetZ: number;
  let wakeScale: number;

  let featherRad: number;
  let featherZBase: number;
  let featherZStagger: number;
  let featherScaleXY: number;
  let featherScaleZ: number;
  let featherPitch: number;

  let hdrGain: number;

  if (phase.phaseIndex === 0) {
    const a = phase.anticipation;
    coneRad = lerp(0.54, 0.70, a);
    coneLen = lerp(0.46, 0.62, a);
    coneZ = lerp(-0.16, -0.06, a);
    coneSpin = -0.24 * a;

    ringRad = lerp(0.48, 0.62, a);
    ringLen = lerp(0.76, 0.90, a);
    ringZ = lerp(-0.22, -0.28, a);
    ringSpin = 0.24 * a;
    wakeOffsetZ = -0.18;
    wakeScale = lerp(0.72, 0.86, a);

    featherRad = lerp(0.42, 0.50, a);
    featherZBase = lerp(-0.24, -0.34, a);
    featherZStagger = 0.04;
    featherScaleXY = lerp(0.54, 0.74, a);
    featherScaleZ = lerp(0.54, 0.74, a);
    featherPitch = lerp(0.10, 0.16, a);

    hdrGain = lerp(0.74, 0.94, a);
  } else if (phase.phaseIndex === 1) {
    const s = phase.snap;
    const so = phase.snapOvershoot;
    coneRad = lerp(0.70, 1.02, so);
    coneLen = lerp(0.62, 1.24, so);
    coneZ = lerp(-0.06, 0.26, so);
    coneSpin = -0.24 + 0.56 * s;

    ringRad = lerp(0.62, 1.15, so);
    ringLen = lerp(0.90, 1.12, so);
    ringZ = lerp(-0.28, -0.78, s);
    ringSpin = 0.24 - 0.96 * s;
    wakeOffsetZ = lerp(-0.18, -0.42, s);
    wakeScale = lerp(0.86, 1.10, so);

    featherRad = lerp(0.50, 0.73, so);
    featherZBase = lerp(-0.34, -0.88, s);
    featherZStagger = lerp(0.05, 0.18, s);
    featherScaleXY = lerp(0.84, 1.14, so);
    featherScaleZ = lerp(0.86, 1.22, so);
    featherPitch = lerp(0.16, 0.30, so);

    hdrGain = lerp(0.94, 1.00, smoothstep(0, 0.35, s));
  } else {
    const ds = smoothstep(0, 1, phase.dissipate);
    coneRad = lerp(1.02, 0.80, ds);
    coneLen = lerp(1.24, 1.54, ds);
    coneZ = lerp(0.26, 0.50, ds);
    coneSpin = 0.32 + 0.36 * ds;

    ringRad = lerp(1.15, 1.24, ds);
    ringLen = lerp(1.12, 0.56, ds);
    ringZ = lerp(-0.78, -1.30, ds);
    ringSpin = -0.72 - 0.54 * ds;
    wakeOffsetZ = lerp(-0.42, -0.68, ds);
    wakeScale = lerp(1.10, 1.22, ds);

    featherRad = lerp(0.73, 0.77, ds);
    featherZBase = lerp(-0.88, -1.50, ds);
    featherZStagger = lerp(0.14, 0.22, ds);
    featherScaleXY = lerp(0.98, 0.54, ds);
    featherScaleZ = lerp(1.04, 1.24, ds);
    featherPitch = lerp(0.28, 0.20, ds);

    hdrGain = lerp(1.00, 0.44, ds);
  }

  const coneGroup = slot.parts.coneGroup;
  if (coneGroup) {
    coneGroup.position.set(0, 0, coneZ * r);
    coneGroup.rotation.set(0, 0, coneSpin);
    coneGroup.scale.set(coneRad * r, coneRad * r, coneLen * r);
  }

  const ringGroup = slot.parts.ringGroup;
  if (ringGroup) {
    ringGroup.position.set(0, 0, ringZ * r);
    ringGroup.rotation.set(0, 0, ringSpin);
    ringGroup.scale.set(ringRad * r, ringRad * r, ringLen * r);
  }

  const wakeRing = slot.parts.wakeRing;
  if (wakeRing) {
    wakeRing.position.z = wakeOffsetZ;
    wakeRing.scale.set(wakeScale, wakeScale, 1);
  }

  const feathers = slot.partLists.feathers;
  if (feathers) {
    const fCount = feathers.length;
    for (let i = 0; i < fCount; i++) {
      const f = feathers[i];
      const baseAngle = (i / fCount) * TAU + coneSpin * 0.45;
      const flutter = Math.sin(t * 19.0 + i * 1.28) * (0.065 + 0.055 * (1 - vis));
      const ang = baseAngle + flutter * 0.35;
      const rad = (featherRad + ((i & 1) === 0 ? 0.015 : -0.012)) * r;
      const zPos = (featherZBase - ((i & 1) === 1 ? featherZStagger : 0)) * r;

      f.position.set(Math.cos(ang) * rad, Math.sin(ang) * rad, zPos);
      f.rotation.set(featherPitch + flutter * 0.45, 0, ang - Math.PI * 0.5 + flutter);
      f.scale.set(featherScaleXY * r, featherScaleXY * r, featherScaleZ * r);
    }
  }

  // Strictly clamped HDR color modulation respecting slot.primaryRgb / slot.secondaryRgb overrides
  setMobilityHDR(
    slot.primaryMat.color,
    slot.primaryRgb[0] * hdrGain,
    slot.primaryRgb[1] * hdrGain,
    slot.primaryRgb[2] * hdrGain,
    MOBILITY_VFX_MAX_HDR,
  );
  setMobilityHDR(
    slot.secondaryMat.color,
    slot.secondaryRgb[0] * hdrGain,
    slot.secondaryRgb[1] * hdrGain,
    slot.secondaryRgb[2] * hdrGain,
    MOBILITY_VFX_MAX_HDR,
  );

  slot.shadedMat.opacity = clamp(vis * 0.96, 0, 1);
  slot.darkCoreMat.opacity = clamp(vis * 0.95, 0, 1);
  slot.primaryMat.opacity = clamp(vis * 0.94, 0, 1);
  slot.secondaryMat.opacity = clamp(vis * 0.90, 0, 1);
}

/**
 * Builds the grounded `wing_launch_burst` sculpted hierarchy (`minY >= 0.008` strictly across all frames):
 * - Expanding wind-shear floor collar (multi-layered obsidian/gilded-bronze rings + razor HDR lip + 8 gust-vanes)
 * - 8 sculpted luminous feather-blades (dark-ink core + gold/cyan HDR edge vanes) spiraling skyward
 * - Twin counter-phased swept 3D beveled helical lift ribbons (dark wind ribbon + blazing HDR updraft core).
 */
function buildWingLaunchBurstSlot(ctx: MobilityVfxBuildCtx): void {
  const { root, shadedMat, primaryMat, secondaryMat, darkCoreMat, trackGeo, parts, partLists } = ctx;

  // 1. Expanding Wind-Shear Floor Collar (all vertices raised strictly above floor)
  const collarGroup = new THREE.Group();
  collarGroup.name = 'aw_launch_collarGroup';
  collarGroup.position.y = 0.006;
  root.add(collarGroup);
  parts.collarGroup = collarGroup;

  const obsidianCollarGeo = trackGeo(buildMobilityGroundRingXZGeo(0.24, 0.62, 0.010, 0.072, 32, {
    crestFreq: 8,
    crestAmp: 0.085,
    ridgeBias: 0.46,
    shade: { baseHex: 0x221b16, rimHex: 0xdda84a, metallicSpec: 0.64 },
  }));
  const obsidianCollar = new THREE.Mesh(obsidianCollarGeo, shadedMat);
  obsidianCollar.name = 'aw_launch_obsidianCollar';
  collarGroup.add(obsidianCollar);

  const darkInlayGeo = trackGeo(buildMobilityGroundRingXZGeo(0.14, 0.30, 0.010, 0.040, 24, {
    crestFreq: 8,
    crestAmp: 0.06,
    ridgeBias: 0.50,
  }));
  const darkInlay = new THREE.Mesh(darkInlayGeo, darkCoreMat);
  darkInlay.name = 'aw_launch_darkInlay';
  collarGroup.add(darkInlay);

  const outerHdrLipGeo = trackGeo(buildMobilityGroundRingXZGeo(0.60, 0.72, 0.020, 0.044, 32, {
    crestFreq: 8,
    crestAmp: 0.095,
    ridgeBias: 0.62,
  }));
  const outerHdrLip = new THREE.Mesh(outerHdrLipGeo, primaryMat);
  outerHdrLip.name = 'aw_launch_outerHdrLip';
  collarGroup.add(outerHdrLip);

  const innerCyanLipGeo = trackGeo(buildMobilityGroundRingXZGeo(0.26, 0.36, 0.022, 0.036, 28, {
    crestFreq: 8,
    crestAmp: 0.075,
    ridgeBias: 0.50,
  }));
  const innerCyanLip = new THREE.Mesh(innerCyanLipGeo, secondaryMat);
  innerCyanLip.name = 'aw_launch_innerCyanLip';
  collarGroup.add(innerCyanLip);

  // 8 Swept Floor Gust-Vanes flaring outward cleanly above y = 0.012
  const gustGroup = new THREE.Group();
  gustGroup.name = 'aw_launch_gustGroup';
  gustGroup.position.y = 0.006;
  root.add(gustGroup);
  parts.gustGroup = gustGroup;

  const gustBodyGeo = trackGeo(awBuildFloorGustVaneGeo(
    0.30, 0.88, 0.58, 0.014, 0.168, 0.066, 0.028, 6,
    { baseHex: 0x1c2332, rimHex: 0xdfb258, metallicSpec: 0.62 },
  ));
  const gustEdgeGeo = trackGeo(awBuildFloorGustVaneGeo(
    0.32, 0.92, 0.60, 0.022, 0.194, 0.026, 0.013, 6,
  ));

  const gustVanes: THREE.Object3D[] = [];
  for (let i = 0; i < AW_LAUNCH_VANE_COUNT; i++) {
    const vGroup = new THREE.Group();
    vGroup.name = `aw_launch_gustVane_${i}`;
    vGroup.rotation.y = (i / AW_LAUNCH_VANE_COUNT) * TAU;

    const body = new THREE.Mesh(gustBodyGeo, shadedMat);
    body.name = `aw_launch_gustBody_${i}`;
    vGroup.add(body);

    const edge = new THREE.Mesh(gustEdgeGeo, (i & 1) === 0 ? primaryMat : secondaryMat);
    edge.name = `aw_launch_gustEdge_${i}`;
    vGroup.add(edge);

    gustGroup.add(vGroup);
    gustVanes.push(vGroup);
  }
  partLists.gustVanes = gustVanes;

  // 2. Twin Counter-Phased Swept Helical Lift Ribbons (y >= 0.016)
  const helixGroup = new THREE.Group();
  helixGroup.name = 'aw_launch_helixGroup';
  helixGroup.position.y = 0.008;
  root.add(helixGroup);
  parts.helixGroup = helixGroup;

  const helixOuterAGeo = trackGeo(buildHelicalRibbonGeo(
    0.26, 0.58, 0.020, 1.56, 1.38, 0.118, 0.036, 32, 0,
    { baseHex: 0x1a2030, rimHex: 0x62b8ea, metallicSpec: 0.58 },
  ));
  const helixOuterA = new THREE.Mesh(helixOuterAGeo, shadedMat);
  helixOuterA.name = 'aw_launch_helixOuterA';
  helixGroup.add(helixOuterA);

  const helixInnerAGeo = trackGeo(buildHelicalRibbonGeo(
    0.22, 0.52, 0.026, 1.60, 1.40, 0.068, 0.020, 32, 0.08,
  ));
  const helixInnerA = new THREE.Mesh(helixInnerAGeo, primaryMat);
  helixInnerA.name = 'aw_launch_helixInnerA';
  helixGroup.add(helixInnerA);

  const helixOuterBGeo = trackGeo(buildHelicalRibbonGeo(
    0.26, 0.58, 0.020, 1.56, 1.38, 0.112, 0.034, 32, Math.PI,
  ));
  const helixOuterB = new THREE.Mesh(helixOuterBGeo, darkCoreMat);
  helixOuterB.name = 'aw_launch_helixOuterB';
  helixGroup.add(helixOuterB);

  const helixInnerBGeo = trackGeo(buildHelicalRibbonGeo(
    0.22, 0.52, 0.026, 1.60, 1.40, 0.068, 0.020, 32, Math.PI + 0.08,
  ));
  const helixInnerB = new THREE.Mesh(helixInnerBGeo, secondaryMat);
  helixInnerB.name = 'aw_launch_helixInnerB';
  helixGroup.add(helixInnerB);

  // 3. 8 Sculpted Luminous Feather-Blades Spiraling Skyward
  const featherCoreGeo = trackGeo(buildMobilityFeatherGeo(0.34, 0.092, 0.030, 0.016));
  const featherVaneGeo = trackGeo(buildMobilityFeatherGeo(0.40, 0.142, 0.018, 0.020));

  const feathers: THREE.Object3D[] = [];
  for (let i = 0; i < AW_LAUNCH_FEATHER_COUNT; i++) {
    const fGroup = new THREE.Group();
    fGroup.name = `aw_launch_feather_${i}`;
    fGroup.rotation.order = 'YXZ';

    const core = new THREE.Mesh(featherCoreGeo, darkCoreMat);
    core.name = `aw_launch_featherCore_${i}`;
    fGroup.add(core);

    const vane = new THREE.Mesh(featherVaneGeo, (i & 1) === 0 ? primaryMat : secondaryMat);
    vane.name = `aw_launch_featherVane_${i}`;
    vane.position.y = 0.004;
    fGroup.add(vane);

    root.add(fGroup);
    feathers.push(fGroup);
  }
  partLists.feathers = feathers;
}

/**
 * Animates `wing_launch_burst` across the 3 canonical phases while strictly enforcing
 * minY >= 0.008 across all collar rings, gust-vanes, helical lift ribbons, and spiraling feathers.
 */
function animateWingLaunchBurst(slot: MobilityVfxSlot, u: number, t: number): void {
  const phase = evalMobilityPhase(u);
  const rUnit = slot.radius;
  const vis = phase.visibility;
  const fBaseScale = clamp(rUnit * 0.72, 0.42, 2.55);

  let collarRad: number;
  let collarYScale: number;
  let collarSpin: number;

  let gustRad: number;
  let gustYScale: number;
  let gustSpin: number;

  let helixRad: number;
  let helixHeight: number;
  let helixSpin: number;

  let swirlOffset: number;
  let featherRadBase: number;
  let featherClimb: number;
  let featherScaleXY: number;
  let featherScaleZ: number;
  let featherBank: number;
  let heightPhase: 0 | 1 | 2;
  let heightWeight: number;

  let hdrGain: number;

  if (phase.phaseIndex === 0) {
    const a = phase.anticipation;
    collarRad = lerp(0.50, 0.62, a);
    collarYScale = lerp(0.58, 0.76, a);
    collarSpin = -0.22 * a;

    gustRad = lerp(0.46, 0.60, a);
    gustYScale = lerp(0.56, 0.78, a);
    gustSpin = -0.28 * a;

    helixRad = lerp(0.54, 0.66, a);
    helixHeight = lerp(0.24, 0.34, a);
    helixSpin = -0.42 * a;

    swirlOffset = 0.34 * a;
    featherRadBase = lerp(0.28, 0.36, a);
    featherClimb = lerp(0.14, 0.26, a);
    featherScaleXY = fBaseScale * lerp(0.52, 0.74, a);
    featherScaleZ = featherScaleXY;
    featherBank = lerp(0.22, 0.34, a);
    heightPhase = 0;
    heightWeight = a;

    hdrGain = lerp(0.74, 0.94, a);
  } else if (phase.phaseIndex === 1) {
    const s = phase.snap;
    const so = phase.snapOvershoot;
    collarRad = lerp(0.62, 1.06, so);
    collarYScale = lerp(0.76, 1.18, so);
    collarSpin = -0.22 - 0.56 * s;

    gustRad = lerp(0.60, 1.12, so);
    gustYScale = lerp(0.78, 1.24, so);
    gustSpin = -0.28 - 0.84 * s;

    helixRad = lerp(0.66, 1.04, so);
    helixHeight = lerp(0.34, 1.16, so);
    helixSpin = -0.42 - 3.60 * s;

    swirlOffset = 0.34 + 5.10 * s;
    featherRadBase = lerp(0.36, 0.62, so);
    featherClimb = lerp(0.26, 0.88, smoothstep(0, 0.55, s));
    featherScaleXY = fBaseScale * lerp(0.74, 1.06, so);
    featherScaleZ = featherScaleXY;
    featherBank = lerp(0.34, 0.58, s);
    heightPhase = 1;
    heightWeight = so;

    hdrGain = lerp(0.94, 1.00, smoothstep(0, 0.35, s));
  } else {
    const ds = smoothstep(0, 1, phase.dissipate);
    collarRad = lerp(1.06, 1.24, ds);
    collarYScale = lerp(1.18, 0.50, ds);
    collarSpin = -0.78 - 0.38 * ds;

    gustRad = lerp(1.12, 1.28, ds);
    gustYScale = lerp(1.24, 0.52, ds);
    gustSpin = -1.12 - 0.52 * ds;

    helixRad = lerp(1.04, 0.78, ds);
    helixHeight = lerp(1.16, 1.38, ds);
    helixSpin = -4.02 - 1.65 * ds;

    swirlOffset = 5.44 + 1.80 * ds;
    featherRadBase = lerp(0.62, 0.72, ds);
    featherClimb = lerp(0.88, 0.50, ds);
    featherScaleXY = fBaseScale * lerp(1.06, 0.54, ds);
    featherScaleZ = fBaseScale * lerp(1.06, 1.22, ds);
    featherBank = lerp(0.58, 0.28, ds);
    heightPhase = 2;
    heightWeight = ds;

    hdrGain = lerp(1.00, 0.42, ds);
  }

  const collarGroup = slot.parts.collarGroup;
  if (collarGroup) {
    collarGroup.position.set(0, 0.006, 0);
    collarGroup.rotation.set(0, collarSpin, 0);
    collarGroup.scale.set(collarRad * rUnit, collarYScale, collarRad * rUnit);
  }

  const gustGroup = slot.parts.gustGroup;
  if (gustGroup) {
    gustGroup.position.set(0, 0.006, 0);
    gustGroup.rotation.set(0, gustSpin, 0);
    gustGroup.scale.set(gustRad * rUnit, gustYScale, gustRad * rUnit);
  }

  const helixGroup = slot.parts.helixGroup;
  if (helixGroup) {
    helixGroup.position.set(0, 0.008, 0);
    helixGroup.rotation.set(0, helixSpin, 0);
    helixGroup.scale.set(helixRad * rUnit, helixHeight * rUnit, helixRad * rUnit);
  }

  const feathers = slot.partLists.feathers;
  if (feathers) {
    const fCount = feathers.length;
    const maxAxisScale = Math.max(featherScaleXY, featherScaleZ);
    const safeMinY = 0.040 + 0.23 * maxAxisScale;

    for (let i = 0; i < fCount; i++) {
      const f = feathers[i];
      const tier = AW_LAUNCH_FEATHER_TIERS[i % AW_LAUNCH_FEATHER_TIERS.length];
      const pOff = AW_LAUNCH_FEATHER_PHASE[i % AW_LAUNCH_FEATHER_PHASE.length];
      const theta = (i / fCount) * TAU + swirlOffset + tier * 0.45;
      const rad = (featherRadBase + ((i & 1) === 1 ? 0.06 : 0.0)) * rUnit;

      let targetY: number;
      if (heightPhase === 0) {
        targetY = lerp(0.16, 0.24, heightWeight) + tier * 0.08 * rUnit;
      } else if (heightPhase === 1) {
        const y0 = 0.24 + tier * 0.08 * rUnit;
        const y1 = (1.56 + tier * 1.75) * rUnit;
        targetY = lerp(y0, y1, heightWeight);
      } else {
        const y1 = (1.56 + tier * 1.75) * rUnit;
        const y2 = (1.88 + tier * 2.18) * rUnit;
        targetY = lerp(y1, y2, heightWeight);
      }

      const fy = Math.max(targetY, safeMinY);
      const flutter = Math.sin(t * 16.0 + pOff) * 0.085;

      f.position.set(Math.cos(theta) * rad, fy, Math.sin(theta) * rad);
      f.rotation.set(-(featherClimb + flutter * 0.35), -theta, featherBank + flutter);
      f.scale.set(featherScaleXY, featherScaleXY, featherScaleZ);
    }
  }

  setMobilityHDR(
    slot.primaryMat.color,
    slot.primaryRgb[0] * hdrGain,
    slot.primaryRgb[1] * hdrGain,
    slot.primaryRgb[2] * hdrGain,
    MOBILITY_VFX_MAX_HDR,
  );
  setMobilityHDR(
    slot.secondaryMat.color,
    slot.secondaryRgb[0] * hdrGain,
    slot.secondaryRgb[1] * hdrGain,
    slot.secondaryRgb[2] * hdrGain,
    MOBILITY_VFX_MAX_HDR,
  );

  slot.shadedMat.opacity = clamp(vis * 0.96, 0, 1);
  slot.darkCoreMat.opacity = clamp(vis * 0.95, 0, 1);
  slot.primaryMat.opacity = clamp(vis * 0.94, 0, 1);
  slot.secondaryMat.opacity = clamp(vis * 0.90, 0, 1);
}

// ============================================================================
// Dive-Slam Crater & Warp-Blink Ribbon Sculpted Mobility VFX (B18)
// ============================================================================

interface DwPetalSpec {
  readonly angle: number;
  readonly variant: 0 | 1;
  readonly heightMul: number;
  readonly widthMul: number;
  readonly flareMax: number;
  readonly stagger: number;
  readonly yawSkew: number;
}

interface DwDebrisSpec {
  readonly angle: number;
  readonly variant: 0 | 1 | 2;
  readonly size: number;
  readonly rStartFrac: number;
  readonly rBounceFrac: number;
  readonly rSkimFrac: number;
  readonly peakHeight: number;
  readonly tBounce: number;
  readonly restitution: number;
  readonly spinX: number;
  readonly spinY: number;
  readonly spinZ: number;
  readonly initRotX: number;
  readonly initRotY: number;
  readonly initRotZ: number;
}

const DW_FLOOR_EPS = 0.008;
const DW_CHUNK_BOUND_R = 1.0;

const DW_PETAL_SPECS: readonly DwPetalSpec[] = [
  { angle: (0 / 8) * TAU, variant: 0, heightMul: 1.12, widthMul: 1.00, flareMax: 0.72, stagger: 0.00, yawSkew: 0.06 },
  { angle: (1 / 8) * TAU, variant: 1, heightMul: 0.88, widthMul: 1.14, flareMax: 0.82, stagger: 0.05, yawSkew: -0.07 },
  { angle: (2 / 8) * TAU, variant: 0, heightMul: 1.06, widthMul: 0.96, flareMax: 0.68, stagger: 0.02, yawSkew: 0.05 },
  { angle: (3 / 8) * TAU, variant: 1, heightMul: 0.92, widthMul: 1.10, flareMax: 0.80, stagger: 0.07, yawSkew: -0.05 },
  { angle: (4 / 8) * TAU, variant: 0, heightMul: 1.14, widthMul: 1.02, flareMax: 0.74, stagger: 0.01, yawSkew: -0.06 },
  { angle: (5 / 8) * TAU, variant: 1, heightMul: 0.86, widthMul: 1.16, flareMax: 0.84, stagger: 0.06, yawSkew: 0.08 },
  { angle: (6 / 8) * TAU, variant: 0, heightMul: 1.08, widthMul: 0.98, flareMax: 0.70, stagger: 0.03, yawSkew: -0.04 },
  { angle: (7 / 8) * TAU, variant: 1, heightMul: 0.90, widthMul: 1.12, flareMax: 0.78, stagger: 0.08, yawSkew: 0.05 },
];

const DW_DEBRIS_SPECS: readonly DwDebrisSpec[] = [
  { angle: 0.18, variant: 0, size: 1.16, rStartFrac: 0.20, rBounceFrac: 0.86, rSkimFrac: 0.24, peakHeight: 1.38, tBounce: 0.62, restitution: 0.32, spinX: 7.4, spinY: 4.8, spinZ: -5.2, initRotX: 0.4, initRotY: 0.9, initRotZ: 0.2 },
  { angle: 0.82, variant: 1, size: 0.94, rStartFrac: 0.28, rBounceFrac: 1.08, rSkimFrac: 0.28, peakHeight: 1.04, tBounce: 0.58, restitution: 0.30, spinX: -6.2, spinY: 8.1, spinZ: 4.4, initRotX: 1.2, initRotY: 0.3, initRotZ: 1.7 },
  { angle: 1.44, variant: 2, size: 1.22, rStartFrac: 0.22, rBounceFrac: 0.80, rSkimFrac: 0.20, peakHeight: 1.44, tBounce: 0.68, restitution: 0.28, spinX: 5.6, spinY: -6.4, spinZ: 7.2, initRotX: 2.1, initRotY: 1.5, initRotZ: 0.6 },
  { angle: 2.09, variant: 0, size: 0.88, rStartFrac: 0.31, rBounceFrac: 1.14, rSkimFrac: 0.30, peakHeight: 0.92, tBounce: 0.56, restitution: 0.34, spinX: -8.3, spinY: -4.9, spinZ: 5.8, initRotX: 0.8, initRotY: 2.4, initRotZ: 1.1 },
  { angle: 2.71, variant: 1, size: 1.10, rStartFrac: 0.19, rBounceFrac: 0.92, rSkimFrac: 0.22, peakHeight: 1.26, tBounce: 0.64, restitution: 0.31, spinX: 6.8, spinY: 5.7, spinZ: -7.6, initRotX: 1.6, initRotY: 0.7, initRotZ: 2.5 },
  { angle: 3.36, variant: 2, size: 1.02, rStartFrac: 0.26, rBounceFrac: 1.02, rSkimFrac: 0.26, peakHeight: 1.16, tBounce: 0.60, restitution: 0.29, spinX: -5.9, spinY: 7.3, spinZ: -6.1, initRotX: 2.6, initRotY: 1.9, initRotZ: 0.4 },
  { angle: 3.98, variant: 0, size: 1.24, rStartFrac: 0.21, rBounceFrac: 0.84, rSkimFrac: 0.21, peakHeight: 1.40, tBounce: 0.66, restitution: 0.27, spinX: 7.1, spinY: -7.5, spinZ: 4.9, initRotX: 0.3, initRotY: 2.8, initRotZ: 1.4 },
  { angle: 4.61, variant: 1, size: 0.86, rStartFrac: 0.30, rBounceFrac: 1.16, rSkimFrac: 0.31, peakHeight: 0.88, tBounce: 0.57, restitution: 0.35, spinX: -7.8, spinY: 4.6, spinZ: 6.7, initRotX: 1.9, initRotY: 1.1, initRotZ: 2.2 },
  { angle: 5.24, variant: 2, size: 1.08, rStartFrac: 0.24, rBounceFrac: 0.96, rSkimFrac: 0.25, peakHeight: 1.22, tBounce: 0.63, restitution: 0.30, spinX: 6.4, spinY: -5.8, spinZ: -6.9, initRotX: 1.0, initRotY: 0.5, initRotZ: 0.9 },
  { angle: 5.86, variant: 0, size: 0.96, rStartFrac: 0.29, rBounceFrac: 1.06, rSkimFrac: 0.27, peakHeight: 1.08, tBounce: 0.59, restitution: 0.33, spinX: -6.6, spinY: -7.1, spinZ: 5.5, initRotX: 2.3, initRotY: 2.1, initRotZ: 1.8 },
];

const DW_WARP_RING_Z: readonly number[] = [-1.15, -0.38, 0.38, 1.05];
const DW_WARP_RING_SPIN_DIR: readonly number[] = [1, -1, 1, -1];
const DW_WARP_RING_INIT_ROLL: readonly number[] = [0.0, 0.39, 0.78, 1.18];

/**
 * Builds an asymmetric jagged faceted obsidian basalt shockwave petal.
 * Local +Y is eruption height, +Z is radially outward, +X is tangential.
 * Every vertex strictly satisfies `y >= 0.002` and `z <= 0` (outer-edge hinge) so outward X-tilt
 * up to PI/2 under ANY non-uniform scale can NEVER push any vertex below its pivot plane.
 */
function dwBuildSlamPetalGeo(variant: 0 | 1): THREE.BufferGeometry {
  const wScale = variant === 0 ? 1.0 : 1.18;
  const hScale = variant === 0 ? 1.0 : 0.88;
  const skew = variant === 0 ? 0.08 : -0.10;
  const notchL = variant === 0 ? 0.56 : 0.44;
  const notchR = variant === 0 ? 0.72 : 0.64;

  // 5 longitudinal beveled profile rings from root keel to razor apex (all z <= 0)
  const ringData: readonly (readonly [number, number, number, number, number, number])[] = [
    // [y, halfWLeft, halfWRight, zFront, zBack, xShift]
    [0.002, 0.14 * wScale, 0.14 * wScale, 0.000, -0.075, 0.00],
    [0.24 * hScale, 0.27 * wScale, 0.24 * wScale, 0.000, -0.185, skew * 0.25],
    [notchL * hScale, 0.31 * wScale, 0.21 * wScale, -0.008, -0.155, skew * 0.60],
    [notchR * hScale, 0.16 * wScale, 0.25 * wScale, -0.014, -0.115, skew * 0.90],
    [0.98 * hScale, 0.022 * wScale, 0.022 * wScale, -0.022, -0.052, skew * 1.15],
  ];

  const pos: number[] = [];
  const idx: number[] = [];

  for (let r = 0; r < ringData.length; r++) {
    const [rawY, hwL, hwR, zF, zB, xS] = ringData[r];
    const zMid = (zF + zB) * 0.5 - 0.010;
    const pts: readonly (readonly [number, number, number])[] = [
      [xS, rawY, zF],
      [xS + hwR * 0.74, rawY + (r === 2 ? 0.03 : 0), lerp(zMid, zF, 0.35)],
      [xS + hwR, rawY - (r === 1 ? 0.01 : 0), zMid],
      [xS + hwR * 0.28, rawY, zB],
      [xS - hwL * 0.28, rawY, zB],
      [xS - hwL, rawY + (r === 3 ? 0.025 : 0), zMid],
      [xS - hwL * 0.74, rawY, lerp(zMid, zF, 0.35)],
    ];
    for (let k = 0; k < pts.length; k++) {
      const px = pts[k][0];
      const py = Math.max(0.002, pts[k][1]);
      const pz = Math.min(0, pts[k][2]);
      pos.push(px, py, pz);
    }
  }

  const stride = 7;
  for (let r = 0; r < ringData.length - 1; r++) {
    const rowA = r * stride;
    const rowB = (r + 1) * stride;
    for (let s = 0; s < stride; s++) {
      const sn = (s + 1) % stride;
      idx.push(rowA + s, rowA + sn, rowB + s, rowA + sn, rowB + sn, rowB + s);
    }
  }

  // Sharp beveled apex tip
  const tipIdx = pos.length / 3;
  pos.push(skew * 1.25, 1.06 * hScale, -0.034);
  const topRow = (ringData.length - 1) * stride;
  for (let s = 0; s < stride; s++) {
    const sn = (s + 1) % stride;
    idx.push(topRow + s, topRow + sn, tipIdx);
  }

  // Root cap
  const baseCenterIdx = pos.length / 3;
  pos.push(0, 0.002, -0.038);
  for (let s = 0; s < stride; s++) {
    const sn = (s + 1) % stride;
    idx.push(baseCenterIdx, sn, s);
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  indexed.setIndex(idx);
  const geo = indexed.toNonIndexed();
  indexed.dispose();
  geo.computeVertexNormals();
  return bakeMobilitySculptedGeo(geo, 0x1b1824, 0xeba938, {
    aoStrength: 0.30,
    rimPower: 1.65,
    rimStrength: 0.56,
    metallicSpec: 0.58,
  });
}

/**
 * Builds the pitch-ink recessed inner fracture face seated cleanly on the crater-facing (-Z) wall
 * of each basalt petal so dark-core silhouette contrast stays crisp inside the molten crown.
 */
function dwBuildSlamPetalCoreGeo(variant: 0 | 1): THREE.BufferGeometry {
  const wScale = variant === 0 ? 0.72 : 0.84;
  const hScale = variant === 0 ? 0.86 : 0.76;
  const skew = variant === 0 ? 0.06 : -0.08;

  const pos = [
    0, 0.02, -0.092,
    0.18 * wScale, 0.24 * hScale, -0.195,
    0.16 * wScale + skew * 0.5, 0.58 * hScale, -0.165,
    skew, 0.92 * hScale, -0.070,
    -0.19 * wScale + skew * 0.5, 0.52 * hScale, -0.165,
    -0.20 * wScale, 0.22 * hScale, -0.195,
    skew * 0.4, 0.44 * hScale, -0.218,
    skew * 0.35, 0.44 * hScale, -0.115,
  ];
  const idx = [
    6, 0, 1, 6, 1, 2, 6, 2, 3, 6, 3, 4, 6, 4, 5, 6, 5, 0,
    7, 1, 0, 7, 2, 1, 7, 3, 2, 7, 4, 3, 7, 5, 4, 7, 0, 5,
  ];

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  indexed.setIndex(idx);
  const geo = indexed.toNonIndexed();
  indexed.dispose();
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a razor glowing molten-gold/ember fissure edge fin hugging the jagged upper ridge
 * of a shockwave petal, strictly satisfying `y >= 0.02` and `z <= 0`.
 */
function dwBuildSlamPetalRimGeo(variant: 0 | 1): THREE.BufferGeometry {
  const wScale = variant === 0 ? 1.06 : 1.22;
  const hScale = variant === 0 ? 1.04 : 0.92;
  const skew = variant === 0 ? 0.08 : -0.10;

  const rawPts: readonly (readonly [number, number, number])[] = [
    [-0.17 * wScale, 0.14 * hScale, -0.075],
    [-0.33 * wScale, 0.48 * hScale, -0.068],
    [-0.22 * wScale + skew * 0.6, 0.72 * hScale, -0.056],
    [skew * 1.28, 1.12 * hScale, -0.036],
    [0.24 * wScale + skew * 0.7, 0.76 * hScale, -0.056],
    [0.30 * wScale, 0.42 * hScale, -0.068],
    [0.16 * wScale, 0.12 * hScale, -0.075],
    // Inner recessed spine vertices (7..11)
    [-0.10 * wScale, 0.20 * hScale, -0.032],
    [-0.16 * wScale + skew * 0.4, 0.56 * hScale, -0.022],
    [skew * 0.95, 0.88 * hScale, -0.018],
    [0.16 * wScale + skew * 0.5, 0.54 * hScale, -0.022],
    [0.10 * wScale, 0.18 * hScale, -0.032],
  ];

  const pos: number[] = [];
  for (let i = 0; i < rawPts.length; i++) {
    const px = rawPts[i][0];
    const py = Math.max(0.02, rawPts[i][1]);
    const pz = Math.min(0, rawPts[i][2]);
    pos.push(px, py, pz);
  }

  const idx = [
    0, 1, 7, 1, 8, 7,
    1, 2, 8, 2, 9, 8,
    2, 3, 9, 3, 4, 9,
    4, 10, 9, 4, 5, 10,
    5, 11, 10, 5, 6, 11,
  ];

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  indexed.setIndex(idx);
  const geo = indexed.toNonIndexed();
  indexed.dispose();
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds 3 distinct asymmetric chiseled volcanic basalt boulder geometries + matching molten ember
 * cleavage seam geometry, strictly normalized so every vertex has radial distance `<= DW_CHUNK_BOUND_R`.
 */
function dwBuildBasaltChunkPair(variant: 0 | 1 | 2): {
  stoneGeo: THREE.BufferGeometry;
  seamGeo: THREE.BufferGeometry;
} {
  // Deterministic cleavage profile per variant (12-14 vertex faceted irregular polyhedron)
  const ringSides = variant === 1 ? 6 : 5;
  const squashY = variant === 0 ? 0.86 : variant === 1 ? 0.72 : 1.06;
  const stretchZ = variant === 0 ? 1.12 : variant === 1 ? 1.24 : 0.92;
  const shearX = variant === 0 ? 0.16 : variant === 1 ? -0.22 : 0.12;
  const seed = variant * 1.91 + 0.73;

  const rawPos: number[] = [];
  const idx: number[] = [];

  // 0: chiseled upper peak
  rawPos.push(shearX * 0.65, 0.92 * squashY, 0.14 * stretchZ);

  // Upper equatorial ring (1 .. ringSides)
  for (let s = 0; s < ringSides; s++) {
    const a = (s / ringSides) * TAU + variant * 0.42;
    const jag = 0.74 + 0.28 * Math.sin(a * 2.0 + seed) + 0.14 * Math.cos(a * 3.0 - seed);
    const yOff = (0.34 + 0.16 * Math.cos(a * 2.0 + seed * 1.7)) * squashY;
    rawPos.push(
      Math.cos(a) * jag + shearX * 0.35,
      yOff,
      Math.sin(a) * jag * stretchZ,
    );
  }

  // Lower staggered equatorial ring (1 + ringSides .. 2 * ringSides)
  for (let s = 0; s < ringSides; s++) {
    const a = ((s + 0.48) / ringSides) * TAU + variant * 0.27;
    const jag = 0.70 + 0.26 * Math.cos(a * 2.0 - seed * 1.3) + 0.16 * Math.sin(a * 3.0 + seed);
    const yOff = (-0.36 + 0.15 * Math.sin(a * 2.0 + seed)) * squashY;
    rawPos.push(
      Math.cos(a) * jag - shearX * 0.30,
      yOff,
      Math.sin(a) * jag * stretchZ,
    );
  }

  // Bottom chiseled keel
  const botIdx = 1 + ringSides * 2;
  rawPos.push(-shearX * 0.55, -0.88 * squashY, -0.16 * stretchZ);

  // Normalize all vertices so max distance from origin === DW_CHUNK_BOUND_R (1.0)
  let maxR = 0.001;
  for (let i = 0; i < rawPos.length; i += 3) {
    const r = Math.hypot(rawPos[i], rawPos[i + 1], rawPos[i + 2]);
    if (r > maxR) maxR = r;
  }
  const invR = (DW_CHUNK_BOUND_R * 0.98) / maxR;
  for (let i = 0; i < rawPos.length; i++) rawPos[i] *= invR;

  const upperBase = 1;
  const lowerBase = 1 + ringSides;
  for (let s = 0; s < ringSides; s++) {
    const sn = (s + 1) % ringSides;
    idx.push(0, upperBase + sn, upperBase + s);
    idx.push(upperBase + s, upperBase + sn, lowerBase + s);
    idx.push(upperBase + sn, lowerBase + sn, lowerBase + s);
    idx.push(botIdx, lowerBase + s, lowerBase + sn);
  }

  const stoneIndexed = new THREE.BufferGeometry();
  stoneIndexed.setAttribute('position', new THREE.Float32BufferAttribute(rawPos, 3));
  stoneIndexed.setIndex(idx);
  const stoneGeo = stoneIndexed.toNonIndexed();
  stoneIndexed.dispose();
  stoneGeo.computeVertexNormals();
  bakeMobilitySculptedGeo(stoneGeo, 0x1e1a26, 0xe29232, {
    aoStrength: 0.32,
    rimPower: 1.55,
    rimStrength: 0.52,
    metallicSpec: 0.52,
  });

  // Subtle molten ember cleavage vein wrapping obliquely around the basalt boulder
  // Strictly kept within radial distance <= 0.96 * DW_CHUNK_BOUND_R
  const tiltA = variant === 0 ? 0.55 : variant === 1 ? -0.68 : 0.35;
  const ct = Math.cos(tiltA);
  const st = Math.sin(tiltA);
  const seamPos: number[] = [];
  const seamIdx: number[] = [];
  const seamSegs = 6;
  for (let s = 0; s < seamSegs; s++) {
    const a = (s / seamSegs) * TAU + variant * 0.5;
    const radOuter = (0.76 + 0.14 * Math.sin(a * 2 + seed)) * 0.94;
    const radInner = radOuter * 0.62;
    const hw = 0.085;

    const ox = Math.cos(a) * radOuter;
    const oz = Math.sin(a) * radOuter * 0.88;
    const ix = Math.cos(a) * radInner;
    const iz = Math.sin(a) * radInner * 0.88;

    // Tilt oblique fracture plane by tiltA around Z
    seamPos.push(
      ox * ct - hw * st, ox * st + hw * ct, oz,
      ox * ct + hw * st, ox * st - hw * ct, oz,
      ix * ct, ix * st, iz,
    );
  }
  for (let s = 0; s < seamSegs; s++) {
    const sn = (s + 1) % seamSegs;
    const a = s * 3;
    const b = sn * 3;
    seamIdx.push(a, b, a + 1, a + 1, b, b + 1);
    seamIdx.push(a, a + 2, b, b, a + 2, b + 2);
    seamIdx.push(a + 1, b + 1, a + 2, b + 1, b + 2, a + 2);
  }

  // Clamp seam vertices strictly inside DW_CHUNK_BOUND_R * 0.96
  for (let i = 0; i < seamPos.length; i += 3) {
    const r = Math.hypot(seamPos[i], seamPos[i + 1], seamPos[i + 2]);
    if (r > DW_CHUNK_BOUND_R * 0.96) {
      const k = (DW_CHUNK_BOUND_R * 0.96) / r;
      seamPos[i] *= k;
      seamPos[i + 1] *= k;
      seamPos[i + 2] *= k;
    }
  }

  const seamIndexed = new THREE.BufferGeometry();
  seamIndexed.setAttribute('position', new THREE.Float32BufferAttribute(seamPos, 3));
  seamIndexed.setIndex(seamIdx);
  const seamGeo = seamIndexed.toNonIndexed();
  seamIndexed.dispose();
  seamGeo.computeVertexNormals();

  return { stoneGeo, seamGeo };
}

/**
 * Builds a grounded radial fissure crack tooth radiating along +Z from `z = 0.16` to `z = 1.04`,
 * with all bottom vertices strictly at `y >= 0.014` and a peaked molten fracture ridge.
 */
function dwBuildFissureToothGeo(skewSign: number): THREE.BufferGeometry {
  const s = skewSign >= 0 ? 1 : -1;
  const yLo = 0.014;
  const pos = [
    0.00, yLo, 0.16,                 // 0: inner root
    0.055, yLo, 0.34,                // 1: right lower cheek
    0.042 + 0.025 * s, yLo, 0.64,    // 2: right jagged bend
    0.018 * s, yLo + 0.006, 1.04,    // 3: razor fissure tip
    -0.042 + 0.025 * s, yLo, 0.64,   // 4: left jagged bend
    -0.055, yLo, 0.34,               // 5: left lower cheek
    0.008 * s, 0.054, 0.38,          // 6: inner molten spine peak
    0.022 * s, 0.044, 0.66,          // 7: mid molten spine ridge
  ];
  const idx = [
    6, 0, 1, 6, 1, 2, 6, 2, 7, 7, 2, 3,
    7, 3, 4, 7, 4, 6, 6, 4, 5, 6, 5, 0,
  ];

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  indexed.setIndex(idx);
  const geo = indexed.toNonIndexed();
  indexed.dispose();
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds the stark pitch-ink fluted aerodynamic core spearhead aligned along local +Z
 * (`z = -1.36` streaming needle tail -> `z = +1.32` razor spear nose).
 */
function dwBuildWarpSpearCoreGeo(): THREE.BufferGeometry {
  const sides = 6;
  const profile: readonly (readonly [number, number, number])[] = [
    // [z, rBase, fluteAmp]
    [1.32, 0.006, 0.00],
    [0.86, 0.095, 0.18],
    [0.42, 0.168, 0.24],
    [0.06, 0.118, 0.20],
    [-0.44, 0.128, 0.22],
    [-0.92, 0.068, 0.16],
    [-1.36, 0.008, 0.00],
  ];

  const pos: number[] = [];
  const idx: number[] = [];

  for (let r = 0; r < profile.length; r++) {
    const [z, rBase, amp] = profile[r];
    for (let s = 0; s < sides; s++) {
      const a = (s / sides) * TAU;
      const mod = 1 + amp * Math.cos(a * 3);
      const rad = Math.max(0.005, rBase * mod);
      pos.push(Math.cos(a) * rad, Math.sin(a) * rad, z);
    }
  }

  for (let r = 0; r < profile.length - 1; r++) {
    const rowA = r * sides;
    const rowB = (r + 1) * sides;
    for (let s = 0; s < sides; s++) {
      const sn = (s + 1) % sides;
      idx.push(rowA + s, rowB + s, rowA + sn, rowA + sn, rowB + s, rowB + sn);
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
 * Builds a swept obsidian-gold beveled stabilizer collar fin extending outward along +X
 * and sweeping back along -Z (`r <= 0.44`, keeping total XY radial footprint compact).
 */
function dwBuildSweptCollarFinGeo(): THREE.BufferGeometry {
  const pos = [
    0.10, 0.00, 0.34,    // 0: forward root
    0.42, 0.00, -0.32,   // 1: swept outer tip
    0.26, 0.00, -0.78,   // 2: trailing notch
    0.09, 0.00, -0.56,   // 3: aft root
    0.22, 0.044, -0.14,  // 4: upper beveled spine
    0.22, -0.044, -0.14, // 5: lower beveled keel
  ];
  const idx = [
    4, 0, 1, 4, 1, 2, 4, 2, 3, 4, 3, 0,
    5, 1, 0, 5, 2, 1, 5, 3, 2, 5, 0, 3,
  ];

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  indexed.setIndex(idx);
  const geo = indexed.toNonIndexed();
  indexed.dispose();
  geo.computeVertexNormals();
  return bakeMobilitySculptedGeo(geo, 0x161224, 0xe8b948, {
    aoStrength: 0.24,
    rimPower: 1.65,
    rimStrength: 0.56,
    metallicSpec: 0.62,
  });
}

/**
 * Builds a single serrated luminous spatial rift edge blade flanking the warp spear on the +X side
 * without covering or washing out the central pitch-ink spear core (`x` strictly `>= 0.14`).
 */
function dwBuildWarpRiftBladeGeo(outerSpan: number, lengthMul: number): THREE.BufferGeometry {
  const s = outerSpan;
  const l = lengthMul;
  const pos = [
    0.14, 0.00, 1.18 * l,          // 0: forward razor fang
    0.26 * s, 0.025, 0.68 * l,     // 1: first serration crest
    0.20 * s, 0.015, 0.42 * l,     // 2: first notch
    0.42 * s, 0.032, 0.04 * l,     // 3: primary serrated wing
    0.28 * s, 0.018, -0.32 * l,    // 4: second notch
    0.46 * s, 0.028, -0.68 * l,    // 5: trailing rift barb
    0.14, 0.00, -1.34 * l,         // 6: aft astral tail point
    0.15, 0.00, -0.44 * l,         // 7: inner aft spine
    0.16, 0.00, 0.24 * l,          // 8: inner mid spine
    0.26 * s, 0.056, -0.08 * l,    // 9: upper energy ridge
    0.26 * s, -0.048, -0.08 * l,   // 10: lower energy ridge
  ];
  const idx = [
    9, 0, 1, 9, 1, 2, 9, 2, 3, 9, 3, 4, 9, 4, 5, 9, 5, 6, 9, 6, 7, 9, 7, 8, 9, 8, 0,
    10, 1, 0, 10, 2, 1, 10, 3, 2, 10, 4, 3, 10, 5, 4, 10, 6, 5, 10, 7, 6, 10, 8, 7, 10, 0, 8,
  ];

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  indexed.setIndex(idx);
  const geo = indexed.toNonIndexed();
  indexed.dispose();
  geo.computeVertexNormals();
  return geo;
}

// ============================================================================
// Archetype 3: `dive_slam_crater`
// ============================================================================

function buildDiveSlamCraterSlot(ctx: MobilityVfxBuildCtx): void {
  const { root, shadedMat, primaryMat, secondaryMat, darkCoreMat, trackGeo, parts, partLists } = ctx;

  // 1. Grounded floor impact rings (strictly yBase >= 0.008)
  const sinkGeo = trackGeo(buildMobilityGroundRingXZGeo(0.05, 0.26, 0.010, 0.024, 24, {
    crestFreq: 8,
    crestAmp: 0.08,
    ridgeBias: 0.54,
  }));
  const sinkRing = new THREE.Mesh(sinkGeo, darkCoreMat);
  sinkRing.name = 'dw_crater_sink';
  root.add(sinkRing);
  parts.sinkRing = sinkRing;

  const craterGeo = trackGeo(buildMobilityGroundRingXZGeo(0.24, 0.72, 0.008, 0.078, 32, {
    crestFreq: 8,
    crestAmp: 0.14,
    ridgeBias: 0.48,
    shade: { baseHex: 0x191722, rimHex: 0xde9a36, metallicSpec: 0.56 },
  }));
  const craterRing = new THREE.Mesh(craterGeo, shadedMat);
  craterRing.name = 'dw_crater_obsidian_ring';
  root.add(craterRing);
  parts.craterRing = craterRing;

  const emberRingGeo = trackGeo(buildMobilityGroundRingXZGeo(0.26, 0.48, 0.016, 0.036, 32, {
    crestFreq: 8,
    crestAmp: 0.16,
    ridgeBias: 0.52,
  }));
  const emberRing = new THREE.Mesh(emberRingGeo, secondaryMat);
  emberRing.name = 'dw_crater_ember_ring';
  root.add(emberRing);
  parts.emberRing = emberRing;

  const outerGoldGeo = trackGeo(buildMobilityGroundRingXZGeo(0.68, 0.94, 0.020, 0.044, 36, {
    crestFreq: 8,
    crestAmp: 0.12,
    ridgeBias: 0.62,
  }));
  const outerGoldRing = new THREE.Mesh(outerGoldGeo, primaryMat);
  outerGoldRing.name = 'dw_crater_gold_rim';
  root.add(outerGoldRing);
  parts.outerGoldRing = outerGoldRing;

  // 2. 8 Radial fissure teeth slicing across the impact zone between petals
  const fissureGeoPos = trackGeo(dwBuildFissureToothGeo(1));
  const fissureGeoNeg = trackGeo(dwBuildFissureToothGeo(-1));
  const fissures: THREE.Object3D[] = [];
  for (let i = 0; i < 8; i++) {
    const fMesh = new THREE.Mesh(
      i % 2 === 0 ? fissureGeoPos : fissureGeoNeg,
      i % 2 === 0 ? primaryMat : secondaryMat,
    );
    fMesh.name = `dw_fissure_${i}`;
    fMesh.rotation.y = (i + 0.5) * (TAU / 8);
    root.add(fMesh);
    fissures.push(fMesh);
  }
  partLists.fissures = fissures;

  // 3. Radiating 8-petal fractured obsidian-gold shockwave crown
  const petalStone0 = trackGeo(dwBuildSlamPetalGeo(0));
  const petalStone1 = trackGeo(dwBuildSlamPetalGeo(1));
  const petalCore0 = trackGeo(dwBuildSlamPetalCoreGeo(0));
  const petalCore1 = trackGeo(dwBuildSlamPetalCoreGeo(1));
  const petalRim0 = trackGeo(dwBuildSlamPetalRimGeo(0));
  const petalRim1 = trackGeo(dwBuildSlamPetalRimGeo(1));

  const petalPivots: THREE.Object3D[] = [];
  const petalTilts: THREE.Object3D[] = [];
  for (let i = 0; i < DW_PETAL_SPECS.length; i++) {
    const spec = DW_PETAL_SPECS[i];
    const pivot = new THREE.Group();
    pivot.name = `dw_petal_pivot_${i}`;
    pivot.rotation.y = spec.angle + spec.yawSkew;

    const tiltNode = new THREE.Group();
    tiltNode.name = `dw_petal_tilt_${i}`;

    const stoneMesh = new THREE.Mesh(
      spec.variant === 0 ? petalStone0 : petalStone1,
      shadedMat,
    );
    const coreMesh = new THREE.Mesh(
      spec.variant === 0 ? petalCore0 : petalCore1,
      darkCoreMat,
    );
    const rimMesh = new THREE.Mesh(
      spec.variant === 0 ? petalRim0 : petalRim1,
      spec.variant === 0 ? primaryMat : secondaryMat,
    );
    tiltNode.add(stoneMesh, coreMesh, rimMesh);
    pivot.add(tiltNode);
    root.add(pivot);

    petalPivots.push(pivot);
    petalTilts.push(tiltNode);
  }
  partLists.petalPivots = petalPivots;
  partLists.petalTilts = petalTilts;

  // 4. 10 Sculpted dark-stone debris chunks (3 distinct asymmetric faceted basalt boulder variants)
  const pair0 = dwBuildBasaltChunkPair(0);
  const pair1 = dwBuildBasaltChunkPair(1);
  const pair2 = dwBuildBasaltChunkPair(2);
  const stoneGeos: readonly THREE.BufferGeometry[] = [
    trackGeo(pair0.stoneGeo),
    trackGeo(pair1.stoneGeo),
    trackGeo(pair2.stoneGeo),
  ];
  const seamGeos: readonly THREE.BufferGeometry[] = [
    trackGeo(pair0.seamGeo),
    trackGeo(pair1.seamGeo),
    trackGeo(pair2.seamGeo),
  ];

  const debrisChunks: THREE.Object3D[] = [];
  for (let i = 0; i < DW_DEBRIS_SPECS.length; i++) {
    const spec = DW_DEBRIS_SPECS[i];
    const chunkGroup = new THREE.Group();
    chunkGroup.name = `dw_debris_${i}`;

    const stoneMesh = new THREE.Mesh(stoneGeos[spec.variant], shadedMat);
    const seamMesh = new THREE.Mesh(
      seamGeos[spec.variant],
      i % 2 === 0 ? secondaryMat : primaryMat,
    );
    chunkGroup.add(stoneMesh, seamMesh);
    root.add(chunkGroup);
    debrisChunks.push(chunkGroup);
  }
  partLists.debrisChunks = debrisChunks;
}

function animateDiveSlamCrater(slot: MobilityVfxSlot, u: number, t: number): void {
  const phase = evalMobilityPhase(u);
  const rad = slot.radius;
  const rUnit = clamp(rad / 2.05, 0.45, 2.2);

  // Material HDR & opacity choreography (strictly <= MOBILITY_VFX_MAX_HDR = 1.80)
  const flashBoost =
    phase.phaseIndex === 0
      ? lerp(0.76, 1.00, phase.anticipation)
      : phase.phaseIndex === 1
        ? lerp(1.02, 0.90, phase.snap)
        : lerp(0.90, 0.48, phase.dissipate);

  setMobilityHDR(
    slot.primaryMat.color,
    slot.primaryRgb[0] * flashBoost,
    slot.primaryRgb[1] * flashBoost,
    slot.primaryRgb[2] * flashBoost,
    MOBILITY_VFX_MAX_HDR,
  );
  setMobilityHDR(
    slot.secondaryMat.color,
    slot.secondaryRgb[0] * (flashBoost * 0.96),
    slot.secondaryRgb[1] * (flashBoost * 0.96),
    slot.secondaryRgb[2] * (flashBoost * 0.96),
    MOBILITY_VFX_MAX_HDR,
  );

  slot.shadedMat.opacity = clamp(phase.visibility * 1.04, 0, 1);
  slot.darkCoreMat.opacity = clamp(phase.visibility * 0.98, 0, 0.98);
  slot.primaryMat.opacity = clamp(phase.visibility * (phase.phaseIndex === 1 ? 0.98 : 0.88), 0, 0.98);
  slot.secondaryMat.opacity = clamp(phase.visibility * 0.92, 0, 0.94);

  // 1. Grounded floor rings (keep bottom strictly locked above y = 0.008 regardless of scaleY!)
  const sinkRing = slot.parts.sinkRing;
  const craterRing = slot.parts.craterRing;
  const emberRing = slot.parts.emberRing;
  const outerGoldRing = slot.parts.outerGoldRing;

  let ringScaleXZ: number;
  let goldScaleXZ: number;
  let ringScaleY: number;
  if (phase.phaseIndex === 0) {
    ringScaleXZ = lerp(0.32, 0.48, phase.anticipation) * rad;
    goldScaleXZ = lerp(0.30, 0.52, phase.anticipation) * rad;
    ringScaleY = lerp(0.55, 0.95, phase.anticipation) * rUnit;
  } else if (phase.phaseIndex === 1) {
    ringScaleXZ = lerp(0.48, 1.04, phase.snapOvershoot) * rad;
    goldScaleXZ = lerp(0.52, 1.18, phase.snap) * rad;
    ringScaleY = lerp(1.22, 0.96, phase.snap) * rUnit;
  } else {
    ringScaleXZ = lerp(1.04, 1.12, phase.dissipate) * rad;
    goldScaleXZ = lerp(1.18, 1.32, phase.dissipate) * rad;
    ringScaleY = lerp(0.96, 0.34, phase.dissipate) * rUnit;
  }

  if (sinkRing) {
    sinkRing.scale.set(ringScaleXZ * 0.92, ringScaleY, ringScaleXZ * 0.92);
    sinkRing.position.y = Math.max(0, 0.010 * (1 - ringScaleY)) + 0.001;
  }
  if (craterRing) {
    craterRing.scale.set(ringScaleXZ, ringScaleY, ringScaleXZ);
    craterRing.position.y = Math.max(0, 0.008 * (1 - ringScaleY)) + 0.002;
  }
  if (emberRing) {
    const emberPulse = 1 + 0.04 * Math.sin(t * 22);
    emberRing.scale.set(ringScaleXZ * 1.03 * emberPulse, ringScaleY * 1.05, ringScaleXZ * 1.03 * emberPulse);
    emberRing.position.y = Math.max(0, 0.016 * (1 - ringScaleY * 1.05)) + 0.002;
  }
  if (outerGoldRing) {
    outerGoldRing.scale.set(goldScaleXZ, ringScaleY, goldScaleXZ);
    outerGoldRing.position.y = Math.max(0, 0.020 * (1 - ringScaleY)) + 0.002;
  }

  // 2. 8 Radial fissure teeth
  const fissures = slot.partLists.fissures;
  if (fissures) {
    const fLen =
      phase.phaseIndex === 0
        ? lerp(0.24, 0.46, phase.anticipation) * rad
        : phase.phaseIndex === 1
          ? lerp(0.46, 1.12, phase.snapOvershoot) * rad
          : lerp(1.12, 1.22, phase.dissipate) * rad;
    const fWid = lerp(0.75, 1.05, phase.phaseIndex === 1 ? phase.snap : 0.4) * rUnit;
    const fY = Math.max(0.32, ringScaleY);
    const fPosY = Math.max(0, 0.014 * (1 - fY)) + 0.002;
    for (let i = 0; i < fissures.length; i++) {
      const f = fissures[i];
      const alt = i % 2 === 0 ? 1.04 : 0.90;
      f.scale.set(fWid * alt, fY, fLen * alt);
      f.position.y = fPosY;
    }
  }

  // 3. Radiating 8-petal fractured obsidian-gold shockwave crown (pivoted strictly at y = 0.014)
  const petalPivots = slot.partLists.petalPivots;
  const petalTilts = slot.partLists.petalTilts;
  if (petalPivots && petalTilts) {
    for (let i = 0; i < petalPivots.length; i++) {
      const spec = DW_PETAL_SPECS[i];
      const pivot = petalPivots[i];
      const tiltNode = petalTilts[i];

      let petalR: number;
      let petalH: number;
      let petalW: number;
      let flareTilt: number;

      if (phase.phaseIndex === 0) {
        const a = phase.anticipation;
        petalR = lerp(0.22, 0.30, a) * rad;
        petalH = lerp(0.20, 0.42, a) * rUnit * spec.heightMul;
        petalW = lerp(0.56, 0.84, a) * rUnit * spec.widthMul;
        flareTilt = lerp(0.06, 0.16, a);
      } else if (phase.phaseIndex === 1) {
        const rawS = clamp((u - 0.14) / 0.40, 0, 1);
        const sLoc = clamp((rawS - spec.stagger) / (1 - spec.stagger * 0.7), 0, 1);
        const snapO = easeOutBack(sLoc, 1.85);
        const snapE = easeOutExpo(sLoc);
        petalR = lerp(0.30, 0.68, snapE) * rad;
        petalH = lerp(0.42, 1.16, snapO) * rUnit * spec.heightMul;
        petalW = lerp(0.84, 1.12, snapE) * rUnit * spec.widthMul;
        flareTilt = lerp(0.16, spec.flareMax, snapE);
      } else {
        const d = smoothstep(0, 1, phase.dissipate);
        petalR = lerp(0.68, 0.76, d) * rad;
        petalH = lerp(1.16, 0.16, d) * rUnit * spec.heightMul;
        petalW = lerp(1.12, 0.54, d) * rUnit * spec.widthMul;
        flareTilt = lerp(spec.flareMax, Math.min(0.88, spec.flareMax + 0.10), d);
      }

      const ang = spec.angle;
      pivot.position.set(Math.sin(ang) * petalR, DW_FLOOR_EPS + 0.006, Math.cos(ang) * petalR);
      tiltNode.rotation.x = clamp(flareTilt, 0.04, 0.90);
      tiltNode.scale.set(
        Math.max(0.08, petalW),
        Math.max(0.08, petalH),
        Math.max(0.08, petalW * 0.92),
      );
    }
  }

  // 4. 10 Sculpted dark-stone debris chunks arcing outward under gravity + floor-safe rebound
  const debrisChunks = slot.partLists.debrisChunks;
  if (debrisChunks) {
    for (let i = 0; i < debrisChunks.length; i++) {
      const spec = DW_DEBRIS_SPECS[i];
      const chunk = debrisChunks[i];

      const baseScale = spec.size * (0.12 + 0.09 * rUnit);
      let scaleMul: number;
      if (phase.phaseIndex === 0) {
        scaleMul = lerp(0.36, 0.92, phase.anticipation);
      } else if (phase.phaseIndex === 1) {
        scaleMul = lerp(0.92, 1.06, Math.sin(clamp((u - 0.14) / 0.40, 0, 1) * Math.PI));
      } else {
        scaleMul = lerp(1.0, 0.24, smoothstep(0.30, 1.0, phase.dissipate));
      }

      const curScale = Math.max(0.03, baseScale * scaleMul);
      const yFloor = curScale * DW_CHUNK_BOUND_R + DW_FLOOR_EPS + 0.020;
      const yLaunch = Math.max(0.14, yFloor + 0.05);

      let distR: number;
      let posY: number;
      let spinTime: number;

      if (u < 0.14) {
        const a = phase.anticipation;
        distR = spec.rStartFrac * lerp(0.82, 1.0, a) * rad;
        posY = lerp(yFloor + 0.02, yLaunch, a);
        spinTime = a * 0.16;
      } else {
        const tau = clamp((u - 0.14) / 0.86, 0, 1);
        const yPeak = Math.max(yLaunch + 0.24, spec.peakHeight * rUnit);

        if (tau <= spec.tBounce) {
          const s1 = tau / spec.tBounce;
          const hArc = Math.max(0.18, yPeak - 0.5 * (yLaunch + yFloor));
          // Exact Newtonian gravity parabola: starts at yLaunch, peaks at yPeak, lands at yFloor
          posY = yFloor + (yLaunch - yFloor) * (1 - s1) + hArc * 4 * s1 * (1 - s1);
          distR = lerp(spec.rStartFrac, spec.rBounceFrac, Math.pow(s1, 0.92)) * rad;
          spinTime = 0.16 + tau * 1.15;
        } else {
          const s2 = clamp((tau - spec.tBounce) / Math.max(0.05, 1 - spec.tBounce), 0, 1);
          const reboundH = (yPeak - yFloor) * spec.restitution;
          // Secondary elastic rebound parabola skimming cleanly above floor
          posY = yFloor + reboundH * 4 * s2 * (1 - s2);
          distR = (spec.rBounceFrac + spec.rSkimFrac * easeOutExpo(s2)) * rad;
          spinTime = 0.16 + spec.tBounce * 1.15 + (tau - spec.tBounce) * 0.52;
        }
      }

      // Final mathematical floor-safety guarantee (every vertex >= DW_FLOOR_EPS + 0.020)
      const safeY = Math.max(yFloor, posY);
      chunk.position.set(Math.sin(spec.angle) * distR, safeY, Math.cos(spec.angle) * distR);
      chunk.rotation.set(
        spec.initRotX + spec.spinX * spinTime,
        spec.initRotY + spec.spinY * spinTime,
        spec.initRotZ + spec.spinZ * spinTime,
      );
      chunk.scale.setScalar(curScale);
    }
  }
}

// ============================================================================
// Archetype 4: `warp_blink_ribbon`
// ============================================================================

function buildWarpBlinkRibbonSlot(ctx: MobilityVfxBuildCtx): void {
  const { root, shadedMat, primaryMat, secondaryMat, darkCoreMat, trackGeo, parts, partLists } = ctx;

  // 1. Tapered Obsidian-Gold & Amethyst Spatial Warp Spear (aligned along +Z travel axis)
  const spearRoot = new THREE.Group();
  spearRoot.name = 'dw_warp_spear_root';

  const coreGeo = trackGeo(dwBuildWarpSpearCoreGeo());
  const coreMesh = new THREE.Mesh(coreGeo, darkCoreMat);
  coreMesh.name = 'dw_warp_spear_core';
  spearRoot.add(coreMesh);

  // Sculpted obsidian-gold faceted collar guard hugging the spear shoulder
  const collarGeo = trackGeo(buildMobilityConeZGeo(0.11, 0.20, 0.48, 0.04, 12, {
    rings: 4,
    fluteFreq: 4,
    fluteAmp: 0.10,
    bellyCurve: 0.03,
    wallThick: 0.028,
    shade: { baseHex: 0x161224, rimHex: 0xe8b948, metallicSpec: 0.62 },
  }));
  const collarMesh = new THREE.Mesh(collarGeo, shadedMat);
  collarMesh.name = 'dw_warp_spear_collar';
  spearRoot.add(collarMesh);

  // 4 Cruciform swept obsidian-gold stabilizer collar fins (X-diagonal placement)
  const finGeo = trackGeo(dwBuildSweptCollarFinGeo());
  for (let i = 0; i < 4; i++) {
    const fin = new THREE.Mesh(finGeo, shadedMat);
    fin.name = `dw_warp_collar_fin_${i}`;
    fin.rotation.z = (i + 0.5) * (TAU / 4);
    spearRoot.add(fin);
  }

  // Twin serrated luminous amethyst-violet spatial rift edge blades (primaryMat, flanking +-X)
  const primaryRiftGeo = trackGeo(dwBuildWarpRiftBladeGeo(1.0, 1.0));
  const primaryRiftL = new THREE.Mesh(primaryRiftGeo, primaryMat);
  primaryRiftL.name = 'dw_warp_rift_amethyst_pos';
  primaryRiftL.rotation.z = 0.14;
  const primaryRiftR = new THREE.Mesh(primaryRiftGeo, primaryMat);
  primaryRiftR.name = 'dw_warp_rift_amethyst_neg';
  primaryRiftR.rotation.z = Math.PI + 0.14;
  spearRoot.add(primaryRiftL, primaryRiftR);

  // Twin gilded-gold spatial rift edge blades (secondaryMat, complementary oblique plane)
  const secondaryRiftGeo = trackGeo(dwBuildWarpRiftBladeGeo(0.84, 0.92));
  const secondaryRiftA = new THREE.Mesh(secondaryRiftGeo, secondaryMat);
  secondaryRiftA.name = 'dw_warp_rift_gold_pos';
  secondaryRiftA.rotation.z = Math.PI * 0.5 - 0.18;
  const secondaryRiftB = new THREE.Mesh(secondaryRiftGeo, secondaryMat);
  secondaryRiftB.name = 'dw_warp_rift_gold_neg';
  secondaryRiftB.rotation.z = Math.PI * 1.5 - 0.18;
  spearRoot.add(secondaryRiftA, secondaryRiftB);

  root.add(spearRoot);
  parts.spearRoot = spearRoot;

  // 2. 4 Contracting Transit Rings Flanking the Warp Axis (z = -1.15, -0.38, +0.38, +1.05)
  // Outer vertex extent at unit scale <= 0.80 * 1.045 = 0.836 so ringScaleXY <= 1.00 * rad stays <= 0.86 * rad!
  const frameGeo = trackGeo(buildMobilityRingXYGeo(0.62, 0.80, 0.058, 24, {
    crestFreq: 4,
    crestAmp: 0.045,
    ridgeBias: 0.46,
    shade: { baseHex: 0x171226, rimHex: 0xe6b646, metallicSpec: 0.58 },
  }));
  const innerLipGeo = trackGeo(buildMobilityRingXYGeo(0.48, 0.63, 0.036, 24, {
    crestFreq: 4,
    crestAmp: 0.04,
    ridgeBias: 0.56,
  }));
  const outerTrimGeo = trackGeo(buildMobilityRingXYGeo(0.77, 0.812, 0.022, 24, {
    crestFreq: 8,
    crestAmp: 0.03,
    ridgeBias: 0.52,
  }));

  const transitRings: THREE.Object3D[] = [];
  for (let i = 0; i < DW_WARP_RING_Z.length; i++) {
    const ringGroup = new THREE.Group();
    ringGroup.name = `dw_warp_ring_${i}`;

    const isEven = i % 2 === 0;
    const frameMesh = new THREE.Mesh(frameGeo, shadedMat);
    const lipMesh = new THREE.Mesh(innerLipGeo, isEven ? primaryMat : secondaryMat);
    const trimMesh = new THREE.Mesh(outerTrimGeo, isEven ? secondaryMat : primaryMat);
    ringGroup.add(frameMesh, lipMesh, trimMesh);
    root.add(ringGroup);
    transitRings.push(ringGroup);
  }
  partLists.transitRings = transitRings;
}

function animateWarpBlinkRibbon(slot: MobilityVfxSlot, u: number, t: number): void {
  const phase = evalMobilityPhase(u);
  const rad = slot.radius;

  // Material HDR & opacity choreography (strictly <= MOBILITY_VFX_MAX_HDR = 1.80)
  const hdrPulse =
    phase.phaseIndex === 0
      ? lerp(0.74, 0.98, phase.anticipation)
      : phase.phaseIndex === 1
        ? lerp(1.02, 0.92, phase.snap)
        : lerp(0.92, 0.50, phase.dissipate);

  setMobilityHDR(
    slot.primaryMat.color,
    slot.primaryRgb[0] * hdrPulse,
    slot.primaryRgb[1] * hdrPulse,
    slot.primaryRgb[2] * hdrPulse,
    MOBILITY_VFX_MAX_HDR,
  );
  setMobilityHDR(
    slot.secondaryMat.color,
    slot.secondaryRgb[0] * (hdrPulse * 0.96),
    slot.secondaryRgb[1] * (hdrPulse * 0.96),
    slot.secondaryRgb[2] * (hdrPulse * 0.96),
    MOBILITY_VFX_MAX_HDR,
  );

  slot.shadedMat.opacity = clamp(phase.visibility * 1.02, 0, 1);
  slot.darkCoreMat.opacity = clamp(phase.visibility * 0.98, 0, 0.98);
  slot.primaryMat.opacity = clamp(phase.visibility * (phase.phaseIndex === 1 ? 0.98 : 0.88), 0, 0.98);
  slot.secondaryMat.opacity = clamp(phase.visibility * 0.94, 0, 0.95);

  // 1. Spatial Warp Spear choreography along +Z
  const snapU = phase.phaseIndex === 1 ? clamp((u - 0.14) / 0.40, 0, 1) : 0;
  const spearRoot = slot.parts.spearRoot;
  if (spearRoot) {
    let spearZ: number;
    let spearScaleXY: number;
    let spearScaleZ: number;
    let spearRoll: number;

    if (phase.phaseIndex === 0) {
      const a = phase.anticipation;
      spearZ = lerp(-0.34, -0.48, a) * rad;
      spearScaleXY = lerp(0.32, 0.44, a) * rad;
      spearScaleZ = lerp(0.56, 0.84, a) * rad;
      spearRoll = -0.35 * a;
    } else if (phase.phaseIndex === 1) {
      const spearProg = Math.pow(snapU, 0.78);
      spearZ = lerp(-0.48, 0.28, spearProg) * rad;
      spearScaleXY = (lerp(0.44, 0.48, snapU) + 0.02 * Math.sin(snapU * Math.PI)) * rad;
      spearScaleZ = lerp(0.84, 1.48, spearProg) * rad;
      spearRoll = lerp(-0.35, 1.45, phase.snap);
    } else {
      const dStreak = 1 - Math.pow(1 - phase.dissipate, 1.85);
      spearZ = lerp(0.28, 1.18, dStreak) * rad;
      spearScaleXY = lerp(0.48, 0.10, dStreak) * rad;
      spearScaleZ = lerp(1.48, 1.94, dStreak) * rad;
      spearRoll = 1.45 + dStreak * 0.95;
    }

    // Keep spear XY scale cleanly inside the hollow aperture of all 4 contracting transit rings
    const safeSpearXY = Math.min(spearScaleXY, 0.54 * rad);
    spearRoot.position.set(0, 0, spearZ);
    spearRoot.rotation.set(0, 0, spearRoll + Math.sin(t * 14) * 0.04);
    spearRoot.scale.set(safeSpearXY, safeSpearXY, spearScaleZ);
  }

  // 2. 4 Contracting Transit Rings staggered back-to-front along Z
  const transitRings = slot.partLists.transitRings;
  if (transitRings) {
    for (let i = 0; i < transitRings.length; i++) {
      const ring = transitRings[i];
      const baseZ = DW_WARP_RING_Z[i];
      const spinDir = DW_WARP_RING_SPIN_DIR[i];
      const stagger = i * 0.16;

      let ringScaleXY: number;
      let ringScaleZ: number;
      let zShift: number;
      let roll: number;

      if (phase.phaseIndex === 0) {
        const a = phase.anticipation;
        // Open wide along the warp lane (outer vertex radius 0.836 * 1.02 = 0.853 * rad <= 0.86 * rad)
        ringScaleXY = lerp(0.76, 1.02, a) * rad;
        ringScaleZ = lerp(0.72, 1.00, a) * rad;
        zShift = lerp(-0.08, 0.00, a) * rad;
        roll = DW_WARP_RING_INIT_ROLL[i] + spinDir * a * 0.45;
      } else if (phase.phaseIndex === 1) {
        // Staggered back-to-front progressive contraction forming a tapered portal corridor at peak snap
        const rs = clamp((snapU - stagger) / 0.52, 0, 1);
        const contract = Math.pow(rs, 1.35);
        ringScaleXY = lerp(1.02, 0.62, contract) * rad;
        ringScaleZ = lerp(1.00, 1.18, Math.sin(rs * Math.PI)) * rad;
        zShift = lerp(0.00, 0.10, contract) * rad;
        roll = DW_WARP_RING_INIT_ROLL[i] + spinDir * (0.45 + contract * 1.65);
      } else {
        // Visibly pinch shut behind the forward-streaking warp spear and dissolve
        const dLoc = clamp((phase.dissipate - stagger * 0.32) / 0.68, 0, 1);
        const pinch = 1 - Math.pow(1 - dLoc, 1.65);
        ringScaleXY = lerp(0.62, 0.10, pinch) * rad;
        ringScaleZ = lerp(1.00, 0.24, pinch) * rad;
        zShift = lerp(0.10, 0.24, pinch) * rad;
        roll = DW_WARP_RING_INIT_ROLL[i] + spinDir * (2.10 + pinch * 0.70);
      }

      // Hard safety ceiling guaranteeing outer XY radius <= 0.86 * rad
      const safeRingXY = Math.min(ringScaleXY, 1.02 * rad);
      ring.position.set(0, 0, baseZ * rad + zShift);
      ring.rotation.set(0, 0, roll);
      ring.scale.set(safeRingXY, safeRingXY, ringScaleZ);
    }
  }
}

// ============================================================================
// 4. Pooled Zero-Allocation MobilityVfxView Controller
// ============================================================================

export class MobilityVfxView {
  readonly group = new THREE.Group();
  private readonly scene: THREE.Scene;
  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];
  private readonly slots: MobilityVfxSlot[] = [];
  private readonly slotsByKind: Record<MobilityVfxKind, MobilityVfxSlot[]> = {
    air_dash_ring: [],
    wing_launch_burst: [],
    dive_slam_crater: [],
    warp_blink_ribbon: [],
  };
  private spawnCounter = 0;
  private elapsed = 0;
  private disposed = false;

  constructor(scene: THREE.Scene) {
    this.scene = scene;
    this.group.name = 'mobilityVfxView';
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
    for (let k = 0; k < MOBILITY_VFX_KINDS.length; k++) {
      const kind = MOBILITY_VFX_KINDS[k];
      const spec = SPEC_BY_KIND.get(kind) ?? MOBILITY_VFX_SPECS[0];
      for (let s = 0; s < POOL_PER_KIND; s++) {
        const root = new THREE.Group();
        root.name = `mobility_${kind}_${s}`;
        root.visible = false;
        root.frustumCulled = false;

        const shadedMat = trackMat(baseShadedMat.clone());
        const primaryMat = trackMat(new THREE.MeshBasicMaterial({
          toneMapped: false,
          transparent: true,
          opacity: 0.94,
          blending: THREE.NormalBlending,
          depthWrite: false,
          side: THREE.DoubleSide,
        }));
        setMobilityHDR(primaryMat.color, spec.primaryHdr[0], spec.primaryHdr[1], spec.primaryHdr[2], 1.78);

        const secondaryMat = trackMat(new THREE.MeshBasicMaterial({
          toneMapped: false,
          transparent: true,
          opacity: 0.88,
          blending: THREE.NormalBlending,
          depthWrite: false,
          side: THREE.DoubleSide,
        }));
        setMobilityHDR(secondaryMat.color, spec.secondaryHdr[0], spec.secondaryHdr[1], spec.secondaryHdr[2], 1.78);

        const darkCoreMat = trackMat(new THREE.MeshBasicMaterial({
          color: new THREE.Color(spec.darkCoreRgb[0], spec.darkCoreRgb[1], spec.darkCoreRgb[2]),
          transparent: true,
          opacity: 0.96,
          blending: THREE.NormalBlending,
          side: THREE.DoubleSide,
        }));

        const parts: Record<string, THREE.Object3D> = {};
        const partLists: Record<string, THREE.Object3D[]> = {};
        const ctx: MobilityVfxBuildCtx = {
          kind,
          spec,
          root,
          shadedMat,
          primaryMat,
          secondaryMat,
          darkCoreMat,
          trackGeo,
          parts,
          partLists,
        };
        switch (kind) {
          case 'air_dash_ring': buildAirDashRingSlot(ctx); break;
          case 'wing_launch_burst': buildWingLaunchBurstSlot(ctx); break;
          case 'dive_slam_crater': buildDiveSlamCraterSlot(ctx); break;
          case 'warp_blink_ribbon': buildWarpBlinkRibbonSlot(ctx); break;
        }

        root.traverse((o) => { o.frustumCulled = false; });
        this.group.add(root);

        const slot: MobilityVfxSlot = {
          id: nextId++,
          kind,
          spec,
          root,
          shadedMat,
          primaryMat,
          secondaryMat,
          darkCoreMat,
          parts,
          partLists,
          active: false,
          age: 0,
          duration: spec.duration,
          radius: spec.defaultRadius,
          yaw: 0,
          spawnOrder: 0,
          primaryRgb: [spec.primaryHdr[0], spec.primaryHdr[1], spec.primaryHdr[2]],
          secondaryRgb: [spec.secondaryHdr[0], spec.secondaryHdr[1], spec.secondaryHdr[2]],
        };
        this.slots.push(slot);
        this.slotsByKind[kind].push(slot);
      }
    }

    this.scene.add(this.group);
  }

  /**
   * Triggers (or recycles) a pooled sculpted mobility VFX at `(x, y, z)` oriented to travel `yaw`.
   * Returns the slot id (or -1 if disposed). Zero per-frame allocations.
   */
  trigger(
    kind: MobilityVfxKind,
    x: number,
    y: number,
    z: number,
    yaw = 0,
    radius?: number,
    colorHex?: number,
  ): number {
    if (this.disposed) return -1;
    const pool = this.slotsByKind[kind];
    if (!pool || pool.length === 0) return -1;

    let slot: MobilityVfxSlot | null = null;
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

    const spec = slot.spec;
    slot.active = true;
    slot.age = 0;
    slot.duration = spec.duration;
    slot.radius = clamp(radius ?? spec.defaultRadius, 0.4, 6.0);
    slot.yaw = yaw;
    slot.spawnOrder = ++this.spawnCounter;

    const pRgb = resolveMobilityColor(colorHex, spec.primaryHdr);
    slot.primaryRgb[0] = pRgb[0];
    slot.primaryRgb[1] = pRgb[1];
    slot.primaryRgb[2] = pRgb[2];
    if (colorHex !== undefined && Number.isFinite(colorHex)) {
      slot.secondaryRgb[0] = clamp(pRgb[0] * 0.86 + 0.14, 0, MOBILITY_VFX_MAX_HDR);
      slot.secondaryRgb[1] = clamp(pRgb[1] * 0.86 + 0.14, 0, MOBILITY_VFX_MAX_HDR);
      slot.secondaryRgb[2] = clamp(pRgb[2] * 0.86 + 0.14, 0, MOBILITY_VFX_MAX_HDR);
    } else {
      slot.secondaryRgb[0] = spec.secondaryHdr[0];
      slot.secondaryRgb[1] = spec.secondaryHdr[1];
      slot.secondaryRgb[2] = spec.secondaryHdr[2];
    }

    slot.root.position.set(x, y, z);
    slot.root.rotation.set(0, slot.yaw, 0);
    slot.root.scale.setScalar(1);
    slot.root.visible = true;

    this.animateSlot(slot, 0, this.elapsed);
    return slot.id;
  }

  private animateSlot(slot: MobilityVfxSlot, u: number, t: number): void {
    switch (slot.kind) {
      case 'air_dash_ring': animateAirDashRing(slot, u, t); break;
      case 'wing_launch_burst': animateWingLaunchBurst(slot, u, t); break;
      case 'dive_slam_crater': animateDiveSlamCrater(slot, u, t); break;
      case 'warp_blink_ribbon': animateWarpBlinkRibbon(slot, u, t); break;
    }
  }

  /** Advances all active pooled mobility VFX with zero per-frame allocations. */
  update(dt: number, t?: number): void {
    if (this.disposed) return;
    const step = clamp(dt, 0, 0.25);
    this.elapsed = t !== undefined ? t : this.elapsed + step;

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
      this.animateSlot(slot, u, this.elapsed);
    }
  }

  /** Returns the current count of active mobility VFX effects. */
  activeCount(): number {
    if (this.disposed) return 0;
    let count = 0;
    for (let i = 0; i < this.slots.length; i++) {
      if (this.slots[i].active) count++;
    }
    return count;
  }

  /** Immediately hides and returns all active mobility VFX to the pool. */
  clear(): void {
    for (let i = 0; i < this.slots.length; i++) {
      const slot = this.slots[i];
      slot.active = false;
      slot.age = 0;
      slot.root.visible = false;
    }
  }

  /** Idempotently removes the mobility VFX group from the scene and frees all GPU resources. */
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
