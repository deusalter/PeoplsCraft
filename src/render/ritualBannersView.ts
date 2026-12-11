// Pooled, Zero-Allocation Sculpted 3D Arena War-Standards & Realm Ritual Banners.
// Covers 4 ceremonial boss-arena heraldic war-standards (height ~3.2m-3.8m) with flush stepped stone plinths
// (`minY = 0.000`), sculpted metal finials/crossbars, secondary weighted tassels/icicles, and live billowing
// NormalBlending cloth-wave shaders:
//   1. `sovereign_war_standard`  — Fluted gilt-bronze & iron battle standard seated in a chamfered granite
//                                  socket plinth, crowned by a solar-halberd finial, flying a crimson-and-gold
//                                  swallowtail war tapestry waving smoothly in the wind
//   2. `tempest_gale_pennant`    — Tall hammered-brass & slate storm banner pole crowned by twin swept
//                                  lightning-wing crossbars, flying an elongated cobalt-and-silver forked storm
//                                  pennant woven with glowing micro-rune chevrons
//   3. `glacies_frost_banner`    — Carved frost-iron & pale-sapphire spire standard topped by a faceted cryo-star
//                                  finial, draping an angular crystalline ice-blue heraldic banner weighted with
//                                  miniature faceted icicle tips
//   4. `nightlord_eclipse_banner`— Sundered obsidian-and-amethyst Nightlord war standard crowned by a forked
//                                  crescent-moon iron crest, flying a tattered deep-void cloth stitched with
//                                  glowing amethyst-gold eclipse sigils (<= 1.80 HDR)
// Strict AAA Craft Standard:
//   - Zero raw cubic primitives (stepped octagonal/chamfered plinths, fluted tapered shafts, sculpted crossbars,
//     beveled halberd/lightning/cryo/crescent finials, subdivided cloth banners, faceted tassels/icicle weights)
//   - Strictly THREE.NormalBlending on EVERY material & cloth ShaderMaterial (zero bloom washout)
//   - Strictly clamped HDR <= 1.80 (`RITUAL_BANNER_MAX_HDR = 1.8`) across all emissives, uniforms & tints
//   - sRGB-to-linear vertex color decoding (Math.pow(c, 2.2)) with directional key + AO + Fresnel rim
//   - Flush grounded plinths (`minY = 0.000`) & zero per-frame allocations (24-slot pre-allocated pool).
import * as THREE from 'three';
import { clamp, lerp, smoothstep } from '../core/noise';
import {
  type LoftRing,
  type RGB,
  buildCurvedHornGeo,
  buildLoftedArmorGeo,
  setClampedRGB,
} from './bossRig';

export type RitualBannerKind =
  | 'sovereign_war_standard'
  | 'tempest_gale_pennant'
  | 'glacies_frost_banner'
  | 'nightlord_eclipse_banner';

export const RITUAL_BANNER_KINDS: readonly RitualBannerKind[] = [
  'sovereign_war_standard',
  'tempest_gale_pennant',
  'glacies_frost_banner',
  'nightlord_eclipse_banner',
];

export const RITUAL_BANNER_MAX_HDR = 1.8;

const POOL_PER_KIND = 6;
const TAU = Math.PI * 2;

export interface RitualBannerSpec {
  readonly key: RitualBannerKind;
  readonly kindIndex: 0 | 1 | 2 | 3;
  readonly label: string;
  readonly subtitle: string;
  readonly targetHeight: number;
  readonly clothBaseHex: number;
  readonly clothShadeHex: number;
  readonly clothTrimHex: number;
  readonly primaryHdr: RGB;
  readonly secondaryHdr: RGB;
}

export const RITUAL_BANNER_SPECS: readonly RitualBannerSpec[] = [
  {
    key: 'sovereign_war_standard',
    kindIndex: 0,
    label: 'Sovereign War Standard',
    subtitle: 'Solar-Halberd Finial & Crimson-Gold Swallowtail Tapestry',
    targetHeight: 3.55,
    clothBaseHex: 0x7c141d,
    clothShadeHex: 0x2c070b,
    clothTrimHex: 0xdca840,
    primaryHdr: [1.74, 1.28, 0.34],
    secondaryHdr: [1.68, 0.44, 0.18],
  },
  {
    key: 'tempest_gale_pennant',
    kindIndex: 1,
    label: 'Tempest Gale Pennant',
    subtitle: 'Twin Lightning-Wing Crossbars & Forked Storm Pennant',
    targetHeight: 3.68,
    clothBaseHex: 0x16386c,
    clothShadeHex: 0x09162e,
    clothTrimHex: 0xc2d6ea,
    primaryHdr: [0.48, 1.44, 1.78],
    secondaryHdr: [1.52, 1.66, 1.78],
  },
  {
    key: 'glacies_frost_banner',
    kindIndex: 2,
    label: 'Glacies Frost Banner',
    subtitle: 'Cryo-Star Finial, Crystalline Heraldic Banner & Icicle Tips',
    targetHeight: 3.45,
    clothBaseHex: 0x1d4e78,
    clothShadeHex: 0x0b1f38,
    clothTrimHex: 0xa6e0ff,
    primaryHdr: [0.60, 1.56, 1.78],
    secondaryHdr: [1.34, 1.68, 1.78],
  },
  {
    key: 'nightlord_eclipse_banner',
    kindIndex: 3,
    label: 'Nightlord Eclipse Banner',
    subtitle: 'Forked Crescent-Moon Crest & Tattered Void Eclipse Cloth',
    targetHeight: 3.62,
    clothBaseHex: 0x1a0e28,
    clothShadeHex: 0x08040e,
    clothTrimHex: 0xc49a44,
    primaryHdr: [1.44, 0.46, 1.78],
    secondaryHdr: [1.74, 1.24, 0.36],
  },
];

const SPEC_BY_KIND = new Map<RitualBannerKind, RitualBannerSpec>(
  RITUAL_BANNER_SPECS.map((s) => [s.key, s]),
);

export interface RitualBannerOpts {
  readonly scale?: number;
  readonly windStrength?: number;
  readonly windYaw?: number;
  readonly colorHex?: number;
}

export interface RitualBannerEntry {
  readonly id: string | number;
  readonly kind: RitualBannerKind;
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly yaw?: number;
  readonly scale?: number;
  readonly windStrength?: number;
  readonly windYaw?: number;
  readonly colorHex?: number;
}

// ============================================================================
// 1. sRGB-to-Linear Shading, Sculpted Standard Geometry & Live Cloth Shader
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

/** Strictly clamps every HDR channel to <= RITUAL_BANNER_MAX_HDR (1.80). */
function setBannerHDR(
  target: THREE.Color,
  r: number,
  g: number,
  b: number,
  maxVal = RITUAL_BANNER_MAX_HDR,
): void {
  setClampedRGB(target, r, g, b, Math.min(maxVal, RITUAL_BANNER_MAX_HDR));
}

function resolveBannerColor(
  colorHex: number | undefined,
  fallback: RGB,
): [number, number, number] {
  if (colorHex === undefined || !Number.isFinite(colorHex)) {
    return [
      clamp(fallback[0], 0, RITUAL_BANNER_MAX_HDR),
      clamp(fallback[1], 0, RITUAL_BANNER_MAX_HDR),
      clamp(fallback[2], 0, RITUAL_BANNER_MAX_HDR),
    ];
  }
  const lin = srgbHexToLinear(colorHex);
  const peak = Math.max(lin[0], lin[1], lin[2], 0.01);
  const boost = Math.min(1.74 / peak, 2.4);
  return [
    clamp(lin[0] * boost, 0, RITUAL_BANNER_MAX_HDR),
    clamp(lin[1] * boost, 0, RITUAL_BANNER_MAX_HDR),
    clamp(lin[2] * boost, 0, RITUAL_BANNER_MAX_HDR),
  ];
}

/**
 * Bakes directional key + hemisphere fill + vertical ambient occlusion + grazing Fresnel rim
 * into vertex colors using linear RGB decoded from sRGB hex inputs (Math.pow(c, 2.2)).
 */
function bakeBannerSculptedGeo(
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

  const lx = 0.42;
  const ly = 0.78;
  const lz = 0.46;
  const hx = 0.28;
  const hy = 0.72;
  const hz = 0.63;
  const aoStrength = opts.aoStrength ?? 0.28;
  const rimPower = opts.rimPower ?? 1.90;
  const rimStrength = opts.rimStrength ?? 0.46;
  const metallicSpec = opts.metallicSpec ?? 0.44;

  const col = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const nx = nrm.getX(i);
    const ny = nrm.getY(i);
    const nz = nrm.getZ(i);
    const yNorm = invSpan > 0 ? clamp((pos.getY(i) - minY) * invSpan, 0, 1) : 0.55;

    const ndl = clamp(nx * lx + ny * ly + nz * lz, -1, 1);
    const diffuse = 0.32 + 0.74 * smoothstep(-0.55, 0.88, ndl);
    const hemi = 0.10 * (0.5 + 0.5 * ny);
    const ao = 1 - aoStrength * (1 - yNorm) * (1 - Math.max(0, ny) * 0.52);
    const spec = Math.pow(clamp(nx * hx + ny * hy + nz * hz, 0, 1), 10) * metallicSpec;
    // Attenuate grazing rim on horizontal upward-facing surfaces so plinth top caps stay rich & grounded
    const horizAtten = 1 - ny * ny * 0.85;
    const rimAmt =
      Math.pow(clamp(1 - Math.abs(nz), 0, 1), rimPower) * rimStrength * horizAtten +
      Math.max(0, ny) * 0.04 * horizAtten;

    const lit = (diffuse + hemi) * ao;
    let r = clamp(base[0] * lit + rim[0] * rimAmt + spec * (0.30 + base[0] * 0.85), 0, 0.90);
    let g = clamp(base[1] * lit + rim[1] * rimAmt + spec * (0.30 + base[1] * 0.85), 0, 0.90);
    let b = clamp(base[2] * lit + rim[2] * rimAmt + spec * (0.30 + base[2] * 0.85), 0, 0.90);

    // Clamp upward-facing (ny > 0.5) surfaces to pre-decode sRGB luminance <= 0.82
    // (0.82^2.2 ~= 0.646 linear) to prevent chalky plinth cap whiteout
    if (ny > 0.5) {
      const linLum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
      const maxUpLinLum = Math.pow(0.82, 2.2);
      if (linLum > maxUpLinLum) {
        const sc = maxUpLinLum / linLum;
        r *= sc;
        g *= sc;
        b *= sc;
      }
    }
    col[i * 3] = r;
    col[i * 3 + 1] = g;
    col[i * 3 + 2] = b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return geo;
}

/** Builds a vertical lofted sculpted geometry with linear sRGB-decoded vertex shading. */
function buildBannerLoftGeo(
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
    aoStrength: opts.aoStrength ?? 0.26,
    metallicSpec: opts.metallicSpec ?? 0.46,
  });
  if (opts.bakeColor === false) {
    geo.deleteAttribute('color');
    return geo;
  }
  return bakeBannerSculptedGeo(geo, baseHex, rimHex, {
    aoStrength: opts.aoStrength ?? 0.26,
    metallicSpec: opts.metallicSpec ?? 0.46,
  });
}

/**
 * Builds a horizontal beveled ornamental crossbar centered at `(0, yCenter, 0)` spanning `-halfSpan..+halfSpan`
 * along X, with a raised center socket boss, mid fluted rings, and tapered ornate end-caps.
 */
function buildBannerCrossbarGeo(
  halfSpan: number,
  rCenter: number,
  rTip: number,
  yCenter: number,
  sides = 8,
  opts: {
    archLift?: number;
    baseHex: number;
    rimHex: number;
    metallicSpec?: number;
  },
): THREE.BufferGeometry {
  const archLift = opts.archLift ?? 0.025;
  const stations: Array<{ x: number; r: number; y: number }> = [
    { x: -halfSpan * 1.08, r: rTip * 0.25, y: yCenter + archLift * 0.65 },
    { x: -halfSpan, r: rTip * 1.35, y: yCenter + archLift * 0.72 },
    { x: -halfSpan * 0.88, r: rTip * 0.92, y: yCenter + archLift * 0.60 },
    { x: -halfSpan * 0.48, r: lerp(rTip, rCenter, 0.35), y: yCenter + archLift * 0.28 },
    { x: -halfSpan * 0.14, r: rCenter * 0.95, y: yCenter + archLift * 0.06 },
    { x: 0, r: rCenter * 1.18, y: yCenter },
    { x: halfSpan * 0.14, r: rCenter * 0.95, y: yCenter + archLift * 0.06 },
    { x: halfSpan * 0.48, r: lerp(rTip, rCenter, 0.35), y: yCenter + archLift * 0.28 },
    { x: halfSpan * 0.88, r: rTip * 0.92, y: yCenter + archLift * 0.60 },
    { x: halfSpan, r: rTip * 1.35, y: yCenter + archLift * 0.72 },
    { x: halfSpan * 1.08, r: rTip * 0.25, y: yCenter + archLift * 0.65 },
  ];

  const pos: number[] = [];
  const idx: number[] = [];
  for (let r = 0; r < stations.length; r++) {
    const st = stations[r];
    for (let s = 0; s < sides; s++) {
      const a = (s / sides) * TAU + Math.PI / sides;
      pos.push(st.x, st.y + Math.sin(a) * st.r, Math.cos(a) * st.r);
    }
  }
  for (let r = 0; r < stations.length - 1; r++) {
    const a = r * sides;
    const b = (r + 1) * sides;
    for (let s = 0; s < sides; s++) {
      const sn = (s + 1) % sides;
      idx.push(a + s, b + s, a + sn, a + sn, b + s, b + sn);
    }
  }
  const cLeft = pos.length / 3;
  pos.push(-halfSpan * 1.12, yCenter + archLift * 0.62, 0);
  const cRight = pos.length / 3;
  pos.push(halfSpan * 1.12, yCenter + archLift * 0.62, 0);
  const lastRow = (stations.length - 1) * sides;
  for (let s = 0; s < sides; s++) {
    const sn = (s + 1) % sides;
    idx.push(cLeft, sn, s);
    idx.push(cRight, lastRow + s, lastRow + sn);
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  indexed.setIndex(idx);
  const geo = indexed.toNonIndexed();
  indexed.dispose();
  geo.computeVertexNormals();
  return bakeBannerSculptedGeo(geo, opts.baseHex, opts.rimHex, {
    aoStrength: 0.22,
    metallicSpec: opts.metallicSpec ?? 0.56,
  });
}

/**
 * Builds a beveled faceted ceremonial blade / spear-finial pointing along +Y (`0..length`)
 * with diamond cross-section and optional asymmetric tip sweep.
 */
function buildBannerBladeGeo(
  length: number,
  halfW: number,
  halfD: number,
  opts: {
    shoulderU?: number;
    tipShiftX?: number;
    shade?: { baseHex: number; rimHex: number; metallicSpec?: number };
  } = {},
): THREE.BufferGeometry {
  const shY = length * (opts.shoulderU ?? 0.28);
  const tipX = opts.tipShiftX ?? 0;
  const positions = [
    0, 0, 0,                             // 0: base tang
    halfW, shY, 0,                       // 1: right shoulder
    tipX, length, 0,                     // 2: razor tip
    -halfW, shY, 0,                      // 3: left shoulder
    tipX * 0.18, shY * 1.15, halfD,      // 4: front diamond ridge
    tipX * 0.18, shY * 1.15, -halfD,     // 5: back diamond ridge
  ];
  const indices = [
    4, 0, 1, 4, 1, 2, 4, 2, 3, 4, 3, 0,
    5, 1, 0, 5, 2, 1, 5, 3, 2, 5, 0, 3,
  ];
  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  indexed.setIndex(indices);
  const geo = indexed.toNonIndexed();
  indexed.dispose();
  geo.computeVertexNormals();
  if (opts.shade) {
    return bakeBannerSculptedGeo(geo, opts.shade.baseHex, opts.shade.rimHex, {
      aoStrength: 0.20,
      metallicSpec: opts.shade.metallicSpec ?? 0.62,
    });
  }
  return geo;
}

export type BannerClothCut =
  | 'swallowtail'
  | 'forked_pennant'
  | 'angular_chevron'
  | 'tattered_eclipse';

/**
 * Builds a high-detail subdivided hanging tapestry / pennant mesh with `uv.y = 0` pinned cleanly at
 * `yTop` (arching along `topArch` to hug the crossbar through all clasp rings) and `uv.y = 1` at the
 * sculpted hem cut, sitting at `zOffset` in front of the pole.
 */
function buildBannerClothGeo(opts: {
  widthTop: number;
  widthBottom: number;
  length: number;
  yTop: number;
  zOffset: number;
  cut: BannerClothCut;
  topArch?: number;
  crossbarHalfSpan?: number;
  cols?: number;
  rows?: number;
}): THREE.BufferGeometry {
  const cols = opts.cols ?? 14;
  const rows = opts.rows ?? 24;
  const topArch = opts.topArch ?? 0;
  const cbHalfSpan = Math.max(0.01, opts.crossbarHalfSpan ?? (opts.widthTop * 0.5));
  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];

  for (let r = 0; r <= rows; r++) {
    const v = r / rows;
    for (let c = 0; c <= cols; c++) {
      const u = c / cols;
      const sx = u * 2 - 1; // -1..+1 across width
      const absX = Math.abs(sx);

      // Compute bottom-edge contour profile in normalized length [0.64..1.04]
      let hemMul = 1.0;
      if (opts.cut === 'swallowtail') {
        // Deep royal swallowtail V-notch in center with pointed outer tails
        hemMul = 0.78 + 0.24 * Math.pow(absX, 1.25);
      } else if (opts.cut === 'forked_pennant') {
        // Long dramatic lightning-forked twin streamer tails
        hemMul = 0.68 + 0.34 * Math.pow(absX, 1.55);
      } else if (opts.cut === 'angular_chevron') {
        // Sharp crystalline diamond chevron point at center + stepped crystal shoulders
        hemMul = 1.04 - 0.26 * Math.pow(absX, 1.15) + 0.04 * Math.cos(absX * Math.PI * 3);
      } else {
        // Tattered eclipse void hem: jagged asymmetric ritual rips concentrated toward the lower hem
        // so the upper/mid eclipse sigil field hangs cleanly without vertical UV warping
        const rip =
          Math.sin(u * 21.5 + 0.6) * 0.065 +
          Math.cos(u * 35.0 - 0.9) * 0.045 -
          0.12 * Math.exp(-Math.pow((sx - 0.14) / 0.26, 2));
        hemMul = lerp(0.92, 0.88 + 0.14 * absX + rip, Math.pow(v, 1.6));
      }

      const taperW = lerp(opts.widthTop, opts.widthBottom, Math.pow(v, 0.88));
      const x = sx * taperW * 0.5;
      // Match crossbar arch along top edge (v = 0) and blend cleanly out toward bottom hem (v = 1)
      const uArch = clamp((absX * opts.widthTop * 0.5) / cbHalfSpan, 0, 1);
      const archLiftY = topArch * 0.72 * Math.pow(uArch, 1.35) * (1 - v);
      const y = opts.yTop + archLiftY - v * opts.length * hemMul;
      // Gentle natural hanging drape away from pole + subtle catenary curve near crossbar
      const z = opts.zOffset + Math.sin(v * Math.PI * 0.85) * 0.035 + (1 - absX * absX) * 0.018 * v;

      pos.push(x, y, z);
      uv.push(u, v);
    }
  }

  const stride = cols + 1;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const a = r * stride + c;
      const b = a + stride;
      idx.push(a, b, a + 1, a + 1, b, b + 1);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Creates a strictly THREE.NormalBlending live billowing cloth ShaderMaterial with procedural heraldic
 * weave, dynamic wave-normal shading, and archetype-specific HDR emblem inlays strictly clamped <= 1.80.
 */
function createBannerClothShaderMaterial(spec: RitualBannerSpec): THREE.ShaderMaterial {
  const baseLin = srgbHexToLinear(spec.clothBaseHex);
  const shadeLin = srgbHexToLinear(spec.clothShadeHex);
  const trimLin = srgbHexToLinear(spec.clothTrimHex);

  const primaryCol = new THREE.Color();
  const secondaryCol = new THREE.Color();
  setBannerHDR(primaryCol, spec.primaryHdr[0], spec.primaryHdr[1], spec.primaryHdr[2], RITUAL_BANNER_MAX_HDR);
  setBannerHDR(secondaryCol, spec.secondaryHdr[0], spec.secondaryHdr[1], spec.secondaryHdr[2], RITUAL_BANNER_MAX_HDR);

  return new THREE.ShaderMaterial({
    transparent: false,
    depthWrite: true,
    side: THREE.DoubleSide,
    blending: THREE.NormalBlending,
    toneMapped: false,
    uniforms: {
      uTime: { value: 0 },
      uWindStrength: { value: 1.0 },
      uPhase: { value: 0 },
      uKind: { value: spec.kindIndex },
      uBaseColor: { value: new THREE.Color(baseLin[0], baseLin[1], baseLin[2]) },
      uShadeColor: { value: new THREE.Color(shadeLin[0], shadeLin[1], shadeLin[2]) },
      uTrimColor: { value: new THREE.Color(trimLin[0], trimLin[1], trimLin[2]) },
      uPrimaryHdr: { value: primaryCol },
      uSecondaryHdr: { value: secondaryCol },
      uMaxHdr: { value: RITUAL_BANNER_MAX_HDR },
    },
    vertexShader: `
      uniform float uTime;
      uniform float uWindStrength;
      uniform float uPhase;
      varying vec2 vUv;
      varying vec3 vNormalWorld;
      varying float vWaveSlope;

      void main() {
        vUv = uv;
        vec3 p = position;
        float pin = smoothstep(0.0, 0.12, uv.y);
        float amp = (0.045 + 0.165 * pow(uv.y, 1.35)) * clamp(uWindStrength, 0.15, 2.2);
        float t = uTime * (2.6 + 0.9 * clamp(uWindStrength, 0.2, 2.0)) + uPhase;

        float w1 = sin(uv.y * 7.8 - t + uv.x * 2.1);
        float w2 = cos(uv.y * 14.5 - t * 1.45 - uv.x * 3.8) * 0.36;
        float w3 = sin(uv.x * 6.2 + uv.y * 4.2 - t * 0.85) * 0.22;
        float waveNorm = (w1 + w2 + w3) / 1.58;
        // One-sided pole-cleared billowing wave so fabric never passes backward through the iron pole
        float billow = (0.64 + 0.60 * waveNorm) * amp * pin;

        // Keep uv.y = 0 (pin = 0) anchored cleanly at zOffset inside the hanging clasps;
        // scale pole-clearance clamp by pin so fabric smoothly clears the iron pole as it billows
        float zBillowed = max(
          p.z + 0.022 * pin + billow + 0.075 * pow(uv.y, 1.35) * clamp(uWindStrength, 0.2, 1.8) * pin,
          0.072
        );
        p.z = mix(p.z, zBillowed, pin);
        p.x += sin(uv.y * 5.2 - t * 0.92) * 0.048 * pow(uv.y, 1.3) * clamp(uWindStrength, 0.2, 1.8) * pin;
        // Subtle vertical tension lift when billowing strongly
        p.y += billow * 0.14 * pin;

        float dwDy = (7.8 * cos(uv.y * 7.8 - t + uv.x * 2.1) - 14.5 * 0.36 * sin(uv.y * 14.5 - t * 1.45 - uv.x * 3.8)) * (0.60 / 1.58) * amp * pin;
        float dwDx = (2.1 * cos(uv.y * 7.8 - t + uv.x * 2.1) + 3.8 * 0.36 * sin(uv.y * 14.5 - t * 1.45 - uv.x * 3.8)) * (0.60 / 1.58) * amp * pin;
        vWaveSlope = dwDy;

        vec3 perturbedN = normalize(vec3(-dwDx * 0.75, -dwDy * 0.42, 1.0));
        vNormalWorld = normalize(mat3(modelMatrix) * perturbedN);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uKind;
      uniform vec3 uBaseColor;
      uniform vec3 uShadeColor;
      uniform vec3 uTrimColor;
      uniform vec3 uPrimaryHdr;
      uniform vec3 uSecondaryHdr;
      uniform float uMaxHdr;
      varying vec2 vUv;
      varying vec3 vNormalWorld;
      varying float vWaveSlope;

      void main() {
        vec2 uv = vUv;
        float cx = uv.x * 2.0 - 1.0;
        float absX = abs(cx);

        // Woven heavy cloth twill micro-grain & vertical depth gradient
        float weave = 0.94 + 0.06 * sin(uv.x * 160.0 + uv.y * 40.0) * cos(uv.y * 180.0);
        float vGrad = mix(1.06, 0.74, smoothstep(0.08, 0.96, uv.y));
        vec3 cloth = mix(uShadeColor, uBaseColor, clamp(vGrad * weave, 0.0, 1.0));

        // Ornate woven border trim along left, right, top, and hem edges
        float edgeSide = smoothstep(0.78, 0.85, absX) * (1.0 - smoothstep(0.92, 0.97, absX));
        float innerPin = smoothstep(0.68, 0.71, absX) * (1.0 - smoothstep(0.73, 0.76, absX));
        float topBand = smoothstep(0.015, 0.024, uv.y) * (1.0 - smoothstep(0.045, 0.055, uv.y));
        float hemBand = smoothstep(0.910, 0.922, uv.y) * (1.0 - smoothstep(0.954, 0.965, uv.y));
        float trimMask = clamp(edgeSide + innerPin * 0.65 + topBand + hemBand * 0.75, 0.0, 1.0);
        cloth = mix(cloth, uTrimColor, trimMask * 0.85);

        // Archetype-specific glowing heraldic sigil & micro-rune inlays
        float glowMask = 0.0;
        float secGlowMask = 0.0;
        float pulse = 0.86 + 0.14 * sin(uTime * 2.4 + uv.y * 3.0);

        if (uKind < 0.5) {
          // 0: Sovereign War Standard — Radiant 8-point solar sunburst medallion + gold chevron spine
          // Aspect-normalized for cloth ratio (~1.85) so sunburst medallion renders truly circular
          vec2 p = vec2(cx * 0.88, (uv.y - 0.35) * 3.05);
          float r = length(p);
          float ang = atan(p.y, p.x);
          float sunRing = smoothstep(0.045, 0.015, abs(r - 0.32));
          float sunCore = smoothstep(0.14, 0.09, r);
          float rays = smoothstep(0.70, 0.88, cos(ang * 8.0)) * smoothstep(0.14, 0.26, r) * (1.0 - smoothstep(0.46, 0.56, r));
          float spine = smoothstep(0.045, 0.012, absX) * smoothstep(0.55, 0.61, uv.y) * (1.0 - smoothstep(0.84, 0.88, uv.y));
          glowMask = clamp(sunRing + rays + spine * 0.85, 0.0, 1.0);
          secGlowMask = sunCore;
        } else if (uKind < 1.5) {
          // 1: Tempest Gale Pennant — Repeating glowing cobalt-silver micro-rune chevrons & central storm bolt
          float repY = fract(uv.y * 5.2 - 0.15);
          float chev = smoothstep(0.065, 0.022, abs(repY - (0.34 + absX * 0.42))) * (1.0 - smoothstep(0.62, 0.70, absX)) * smoothstep(0.10, 0.16, uv.y) * (1.0 - smoothstep(0.86, 0.92, uv.y));
          float zig = abs(cx - sin(uv.y * 22.0) * 0.12);
          float bolt = smoothstep(0.055, 0.016, zig) * smoothstep(0.14, 0.20, uv.y) * (1.0 - smoothstep(0.76, 0.84, uv.y));
          glowMask = clamp(chev * 0.92 + bolt * 0.65, 0.0, 1.0);
          secGlowMask = bolt * 0.90;
        } else if (uKind < 2.5) {
          // 2: Glacies Frost Banner — Faceted 6-point cryo-star crest + diamond frost lattice veins
          // Aspect-normalized for angular_chevron cloth ratio so 6-point cryo-star renders truly circular
          vec2 p = vec2(cx * 0.88, (uv.y - 0.36) * 3.45);
          float r = length(p);
          float ang = atan(p.y, p.x);
          float hex = smoothstep(0.042, 0.014, abs(r - (0.28 + 0.06 * cos(ang * 6.0))));
          float star = smoothstep(0.74, 0.92, cos(ang * 6.0)) * smoothstep(0.05, 0.14, r) * (1.0 - smoothstep(0.42, 0.52, r));
          float lattice = smoothstep(0.04, 0.014, abs(fract((uv.y * 3.8 + absX * 1.1)) - 0.5)) * smoothstep(0.54, 0.60, uv.y) * (1.0 - smoothstep(0.88, 0.93, uv.y)) * (1.0 - smoothstep(0.58, 0.68, absX));
          glowMask = clamp(hex + star + lattice * 0.65, 0.0, 1.0);
          secGlowMask = smoothstep(0.12, 0.05, r);
        } else {
          // 3: Nightlord Eclipse Banner — Sundered crescent-moon eclipse seal + amethyst-gold stitched arcane bars
          // Aspect-normalized for tattered_eclipse cloth ratio (~1.94) so eclipse ring & crescent render truly circular
          vec2 p = vec2(cx * 0.88, (uv.y - 0.35) * 3.30);
          float rOuter = length(p);
          float rInner = length(p - vec2(0.11, 0.04));
          float crescent = smoothstep(0.38, 0.34, rOuter) * smoothstep(0.24, 0.29, rInner);
          float eclipseRing = smoothstep(0.036, 0.012, abs(rOuter - 0.44));
          float stitch = smoothstep(0.042, 0.014, abs(absX - 0.56)) * step(0.45, fract(uv.y * 14.0)) * smoothstep(0.12, 0.18, uv.y) * (1.0 - smoothstep(0.84, 0.90, uv.y));
          float slit = smoothstep(0.032, 0.010, absX) * smoothstep(0.54, 0.60, uv.y) * (1.0 - smoothstep(0.86, 0.90, uv.y));
          glowMask = clamp(crescent * 0.95 + slit * 0.90, 0.0, 1.0);
          secGlowMask = clamp(eclipseRing * 0.90 + stitch * 0.85, 0.0, 1.0);
        }

        // Directional key + wave-fold shading on cloth folds
        vec3 n = normalize(vNormalWorld);
        if (!gl_FrontFacing) n = -n;
        vec3 lightDir = normalize(vec3(0.42, 0.78, 0.46));
        float ndl = clamp(dot(n, lightDir), -1.0, 1.0);
        float diffuse = 0.42 + 0.68 * smoothstep(-0.45, 0.92, ndl);
        float foldHighlight = clamp(vWaveSlope * 0.16, -0.14, 0.22);
        vec3 litCloth = cloth * (diffuse + foldHighlight);

        vec3 emissive = (uPrimaryHdr * glowMask + uSecondaryHdr * secGlowMask) * pulse;
        vec3 finalRgb = min(litCloth + emissive * 0.88, vec3(uMaxHdr));
        gl_FragColor = vec4(finalRgb, 1.0);
      }
    `,
  });
}

// ============================================================================
// 2. Pooled Slot State & Builder Context
// ============================================================================

interface RitualBannerSlot {
  readonly id: number;
  readonly kind: RitualBannerKind;
  readonly spec: RitualBannerSpec;
  readonly root: THREE.Group;
  readonly shadedMat: THREE.MeshBasicMaterial;
  readonly primaryMat: THREE.MeshBasicMaterial;
  readonly secondaryMat: THREE.MeshBasicMaterial;
  readonly darkCoreMat: THREE.MeshBasicMaterial;
  readonly clothMat: THREE.ShaderMaterial;
  readonly parts: Record<string, THREE.Object3D>;
  readonly partLists: Record<string, THREE.Object3D[]>;
  active: boolean;
  entryKey: string | number | null;
  syncStamp: number;
  spawnOrder: number;
  yaw: number;
  scale: number;
  windStrength: number;
  windYaw: number;
  phaseOffset: number;
  primaryRgb: [number, number, number];
  secondaryRgb: [number, number, number];
}

interface RitualBannerBuildCtx {
  readonly kind: RitualBannerKind;
  readonly spec: RitualBannerSpec;
  readonly root: THREE.Group;
  readonly shadedMat: THREE.MeshBasicMaterial;
  readonly primaryMat: THREE.MeshBasicMaterial;
  readonly secondaryMat: THREE.MeshBasicMaterial;
  readonly darkCoreMat: THREE.MeshBasicMaterial;
  readonly clothMat: THREE.ShaderMaterial;
  readonly trackGeo: <T extends THREE.BufferGeometry>(g: T) => T;
  readonly parts: Record<string, THREE.Object3D>;
  readonly partLists: Record<string, THREE.Object3D[]>;
}

// ============================================================================
// 3. Sculpted War-Standard Builders & Animators (Spliced from B19 Artisans)
// ============================================================================

// ============================================================================
// Sovereign War Standard & Tempest Gale Pennant — B19 Sculpted Artisan Fragment
// Spliced directly into Section 3 of src/render/ritualBannersView.ts (zero imports).
// ============================================================================

const ST_GRANITE_BASE = 0x3b3d46;
const ST_GRANITE_RIM = 0x8e96a8;
const ST_IRON_BASE = 0x262832;
const ST_IRON_RIM = 0x747e94;
const ST_GILT_BASE = 0x9e7428;
const ST_GILT_RIM = 0xf6d680;
const ST_CRIMSON_BASE = 0x801622;
const ST_CRIMSON_RIM = 0xde644e;

const ST_SLATE_BASE = 0x262e3e;
const ST_SLATE_RIM = 0x7698bc;
const ST_BRASS_BASE = 0x906c34;
const ST_BRASS_RIM = 0xecd082;
const ST_COPPER_BASE = 0x80482a;
const ST_COPPER_RIM = 0xe0a46e;
const ST_SILVER_BASE = 0x62768e;
const ST_SILVER_RIM = 0xd4ecff;

interface StButtressStation {
  readonly y: number;
  readonly zIn: number;
  readonly zOut: number;
  readonly halfW: number;
}

/**
 * Builds a tapered multi-flute vertical pole (`yBottom..yTop`) with crisp alternating outer ridges
 * and recessed inner flutes so highlights catch cleanly along the entire shaft silhouette.
 */
function stBuildFlutedShaftGeo(
  yBottom: number,
  yTop: number,
  rBottom: number,
  rTop: number,
  flutes: number,
  ySegs: number,
  baseHex: number,
  rimHex: number,
  metallicSpec = 0.62,
): THREE.BufferGeometry {
  const sides = flutes * 2;
  const pos: number[] = [];
  const idx: number[] = [];

  for (let iy = 0; iy <= ySegs; iy++) {
    const v = iy / ySegs;
    const y = lerp(yBottom, yTop, v);
    const entasis = 1 + Math.sin(v * Math.PI) * 0.045;
    const baseR = lerp(rBottom, rTop, Math.pow(v, 0.92)) * entasis;
    const fluteDepth = 0.075 * Math.sin(clamp((v - 0.04) / 0.92, 0, 1) * Math.PI);

    for (let s = 0; s < sides; s++) {
      const a = (s / sides) * TAU;
      const r = s % 2 === 0 ? baseR * (1 + fluteDepth * 0.55) : baseR * (1 - fluteDepth);
      pos.push(Math.sin(a) * r, y, Math.cos(a) * r);
    }
  }

  for (let iy = 0; iy < ySegs; iy++) {
    const rowA = iy * sides;
    const rowB = (iy + 1) * sides;
    for (let s = 0; s < sides; s++) {
      const sn = (s + 1) % sides;
      idx.push(rowA + s, rowA + sn, rowB + s, rowA + sn, rowB + sn, rowB + s);
    }
  }

  const botCenter = pos.length / 3;
  pos.push(0, yBottom, 0);
  const topCenter = pos.length / 3;
  pos.push(0, yTop, 0);
  const lastRow = ySegs * sides;
  for (let s = 0; s < sides; s++) {
    const sn = (s + 1) % sides;
    idx.push(botCenter, sn, s);
    idx.push(topCenter, lastRow + s, lastRow + sn);
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  indexed.setIndex(idx);
  const geo = indexed.toNonIndexed();
  indexed.dispose();
  geo.computeVertexNormals();
  return bakeBannerSculptedGeo(geo, baseHex, rimHex, {
    aoStrength: 0.24,
    metallicSpec,
  });
}

/**
 * Builds a grounded radial beveled plinth anchor buttress extending along `+Z`, starting strictly
 * flush at `y = 0.000` with a 6-sided chamfered rib cross-section (zero raw cubic forms).
 */
function stBuildPlinthButtressGeo(
  stations: readonly StButtressStation[],
  baseHex: number,
  rimHex: number,
  metallicSpec = 0.36,
): THREE.BufferGeometry {
  const pos: number[] = [];
  const idx: number[] = [];
  const perRow = 6;

  for (let i = 0; i < stations.length; i++) {
    const st = stations[i];
    const zMid = lerp(st.zIn, st.zOut, 0.72);
    const wOut = st.halfW * 0.42;
    // Counter-clockwise around +Y looking down from +Y:
    // 0: back-left, 1: mid-left, 2: front-left, 3: front-right, 4: mid-right, 5: back-right
    pos.push(
      -st.halfW * 0.92, st.y, st.zIn,
      -st.halfW, st.y, zMid,
      -wOut, st.y, st.zOut,
      wOut, st.y, st.zOut,
      st.halfW, st.y, zMid,
      st.halfW * 0.92, st.y, st.zIn,
    );
  }

  for (let i = 0; i < stations.length - 1; i++) {
    const a = i * perRow;
    const b = (i + 1) * perRow;
    for (let s = 0; s < perRow; s++) {
      const sn = (s + 1) % perRow;
      idx.push(a + s, b + s, a + sn, a + sn, b + s, b + sn);
    }
  }

  // Bottom cap (y = stations[0].y === 0.000) and top cap
  const bot = stations[0];
  const botCenter = pos.length / 3;
  pos.push(0, bot.y, lerp(bot.zIn, bot.zOut, 0.5));
  for (let s = 0; s < perRow; s++) {
    const sn = (s + 1) % perRow;
    idx.push(botCenter, s, sn);
  }

  const top = stations[stations.length - 1];
  const topRow = (stations.length - 1) * perRow;
  const topCenter = pos.length / 3;
  pos.push(0, top.y, lerp(top.zIn, top.zOut, 0.5));
  for (let s = 0; s < perRow; s++) {
    const sn = (s + 1) % perRow;
    idx.push(topCenter, topRow + sn, topRow + s);
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  indexed.setIndex(idx);
  const geo = indexed.toNonIndexed();
  indexed.dispose();
  geo.computeVertexNormals();
  return bakeBannerSculptedGeo(geo, baseHex, rimHex, {
    aoStrength: 0.34,
    metallicSpec,
  });
}

/**
 * Builds a crisp faceted beveled ring (diamond or hex cross-section) oriented in the XY, XZ, or YZ plane.
 */
function stBuildFacetedRingGeo(
  majorR: number,
  tubeRInPlane: number,
  tubeROutPlane: number,
  radialSegs: number,
  tubeSegs: number,
  plane: 'xy' | 'xz' | 'yz',
  shade?: { baseHex: number; rimHex: number; metallicSpec?: number },
): THREE.BufferGeometry {
  const pos: number[] = [];
  const idx: number[] = [];

  for (let i = 0; i < radialSegs; i++) {
    const theta = (i / radialSegs) * TAU;
    const ct = Math.cos(theta);
    const st = Math.sin(theta);

    for (let j = 0; j < tubeSegs; j++) {
      const phi = (j / tubeSegs) * TAU;
      const cp = Math.cos(phi);
      const sp = Math.sin(phi);
      const r = majorR + cp * tubeRInPlane;
      const w = sp * tubeROutPlane;

      if (plane === 'xy') {
        pos.push(ct * r, st * r, w);
      } else if (plane === 'xz') {
        pos.push(ct * r, w, st * r);
      } else {
        pos.push(w, ct * r, st * r);
      }
    }
  }

  for (let i = 0; i < radialSegs; i++) {
    const inx = (i + 1) % radialSegs;
    const rowA = i * tubeSegs;
    const rowB = inx * tubeSegs;
    for (let j = 0; j < tubeSegs; j++) {
      const jnx = (j + 1) % tubeSegs;
      idx.push(rowA + j, rowB + j, rowA + jnx, rowA + jnx, rowB + j, rowB + jnx);
    }
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  indexed.setIndex(idx);
  const geo = indexed.toNonIndexed();
  indexed.dispose();
  geo.computeVertexNormals();
  if (shade) {
    return bakeBannerSculptedGeo(geo, shade.baseHex, shade.rimHex, {
      aoStrength: 0.20,
      metallicSpec: shade.metallicSpec ?? 0.68,
    });
  }
  return geo;
}

/**
 * Builds the Sovereign swept crescent halberd axe-blade extending toward `+X` around local `y = 0`
 * (`y = -0.21..+0.23`, `x = 0.035..0.345`) with sharp diamond-beveled cutting edge and forged cheek spine.
 */
function stBuildHalberdAxeGeo(baseHex: number, rimHex: number): THREE.BufferGeometry {
  const segs = 8;
  const pos: number[] = [];
  const idx: number[] = [];

  for (let i = 0; i <= segs; i++) {
    const u = i / segs; // 0 = top horn, 0.5 = center belly, 1 = bottom beard
    const ang = lerp(0.96, -0.92, u);
    const belly = Math.sin(u * Math.PI);
    const xInner = 0.035 + 0.045 * Math.pow(1 - belly, 1.3);
    const yInner = Math.sin(ang) * 0.145;
    const xMid = 0.135 + 0.105 * Math.pow(belly, 0.85);
    const yMid = Math.sin(ang) * 0.198;
    const xEdge = 0.235 + 0.115 * Math.pow(belly, 0.72) + (u < 0.15 ? 0.028 * (1 - u / 0.15) : 0);
    const yEdge = Math.sin(ang) * 0.245 + (u < 0.2 ? 0.022 * (1 - u / 0.2) : 0);
    const thickIn = 0.020 * (0.65 + 0.35 * belly);
    const thickMid = 0.014 * (0.45 + 0.55 * belly);

    // 5 vertices per radial station: 0:back-inner, 1:front-inner, 2:front-mid, 3:razor-edge, 4:back-mid
    pos.push(
      xInner, yInner, -thickIn,
      xInner, yInner, thickIn,
      xMid, yMid, thickMid,
      xEdge, yEdge, 0,
      xMid, yMid, -thickMid,
    );
  }

  for (let i = 0; i < segs; i++) {
    const a = i * 5;
    const b = (i + 1) * 5;
    // Inner spine wall (0-1), front cheek (1-2), front bevel (2-3), back bevel (3-4), back cheek (4-0)
    for (let s = 0; s < 5; s++) {
      const sn = (s + 1) % 5;
      idx.push(a + s, b + s, a + sn, a + sn, b + s, b + sn);
    }
  }

  // Cap upper horn (i = 0) and lower beard (i = segs)
  idx.push(0, 1, 2, 0, 2, 3, 0, 3, 4);
  const last = segs * 5;
  idx.push(last + 0, last + 2, last + 1, last + 0, last + 3, last + 2, last + 0, last + 4, last + 3);

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  indexed.setIndex(idx);
  const geo = indexed.toNonIndexed();
  indexed.dispose();
  geo.computeVertexNormals();
  return bakeBannerSculptedGeo(geo, baseHex, rimHex, {
    aoStrength: 0.22,
    metallicSpec: 0.76,
  });
}

/**
 * Builds the thin glowing golden fuller inlay arc seated cleanly inside the Sovereign halberd axe head.
 */
function stBuildHalberdFullerArcGeo(): THREE.BufferGeometry {
  const segs = 7;
  const pos: number[] = [];
  const idx: number[] = [];
  for (let i = 0; i <= segs; i++) {
    const u = lerp(0.14, 0.86, i / segs);
    const ang = lerp(0.96, -0.92, u);
    const belly = Math.sin(u * Math.PI);
    const xC = 0.145 + 0.098 * Math.pow(belly, 0.85);
    const yC = Math.sin(ang) * 0.195;
    const w = 0.012 * Math.sin(((i / segs) * 0.8 + 0.1) * Math.PI);
    const zH = 0.0175 * (0.45 + 0.55 * belly);
    pos.push(
      xC - w, yC, 0,
      xC, yC, zH,
      xC + w, yC, 0,
      xC, yC, -zH,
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
 * Builds the curved counter-beak war-pick spike extending toward `-X` on the Sovereign halberd finial.
 */
function stBuildCurvedBeakGeo(baseHex: number, rimHex: number): THREE.BufferGeometry {
  const segs = 6;
  const pos: number[] = [];
  const idx: number[] = [];
  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const x = -0.035 - 0.245 * u;
    const y = 0.038 * Math.sin(u * Math.PI * 0.65) - 0.115 * u * u;
    const hY = Math.max(0.004, 0.044 * Math.pow(1 - u, 1.15));
    const hZ = Math.max(0.003, 0.022 * Math.pow(1 - u, 1.2));
    pos.push(
      x, y + hY, 0,
      x, y, hZ,
      x, y - hY, 0,
      x, y, -hZ,
    );
  }
  for (let i = 0; i < segs; i++) {
    const a = i * 4;
    const b = (i + 1) * 4;
    for (let s = 0; s < 4; s++) {
      const sn = (s + 1) % 4;
      idx.push(a + s, a + sn, b + s, a + sn, b + sn, b + s);
    }
  }
  const tipIdx = pos.length / 3;
  pos.push(-0.295, -0.105, 0);
  const last = segs * 4;
  for (let s = 0; s < 4; s++) {
    const sn = (s + 1) % 4;
    idx.push(last + s, last + sn, tipIdx);
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  indexed.setIndex(idx);
  const geo = indexed.toNonIndexed();
  indexed.dispose();
  geo.computeVertexNormals();
  return bakeBannerSculptedGeo(geo, baseHex, rimHex, {
    aoStrength: 0.22,
    metallicSpec: 0.72,
  });
}

/**
 * Builds a helically twisted braided tassel cord hanging straight down from `y = 0` to `y = -length`.
 */
function stBuildBraidedCordGeo(
  length: number,
  radius: number,
  baseHex: number,
  rimHex: number,
): THREE.BufferGeometry {
  const segs = 10;
  const sides = 6;
  const pos: number[] = [];
  const idx: number[] = [];

  for (let i = 0; i <= segs; i++) {
    const v = i / segs;
    const y = -v * length;
    const twist = v * TAU * 2.2;
    const bead = 1 + 0.16 * Math.sin(v * Math.PI * 10);
    for (let s = 0; s < sides; s++) {
      const a = (s / sides) * TAU + twist;
      const r = radius * bead * (s % 2 === 0 ? 1.1 : 0.86);
      pos.push(Math.sin(a) * r, y, Math.cos(a) * r);
    }
  }

  for (let i = 0; i < segs; i++) {
    const a = i * sides;
    const b = (i + 1) * sides;
    for (let s = 0; s < sides; s++) {
      const sn = (s + 1) % sides;
      idx.push(a + s, b + s, a + sn, a + sn, b + s, b + sn);
    }
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  indexed.setIndex(idx);
  const geo = indexed.toNonIndexed();
  indexed.dispose();
  geo.computeVertexNormals();
  return bakeBannerSculptedGeo(geo, baseHex, rimHex, {
    aoStrength: 0.25,
    metallicSpec: 0.42,
  });
}

/**
 * Builds a swept upward jagged lightning-wing guard blade on either `+X` (`sideSign = 1`) or `-X` (`-1`).
 */
function stBuildLightningWingGeo(
  sideSign: 1 | -1,
  scale: number,
  baseHex: number,
  rimHex: number,
): THREE.BufferGeometry {
  const spine: ReadonlyArray<readonly [number, number, number, number]> = [
    // [x, y, halfH, halfZ]
    [0.032, 0.000, 0.038, 0.022],
    [0.145, 0.088, 0.044, 0.019],
    [0.125, 0.132, 0.032, 0.016],
    [0.290, 0.228, 0.036, 0.014],
    [0.270, 0.252, 0.022, 0.011],
    [0.420, 0.295, 0.008, 0.006],
  ];

  const pos: number[] = [];
  const idx: number[] = [];
  for (let i = 0; i < spine.length; i++) {
    const [sx, sy, hh, hz] = spine[i];
    const x = sx * scale * sideSign;
    const y = sy * scale;
    const dy = hh * scale;
    const dz = hz * scale;
    pos.push(
      x, y + dy, 0,
      x, y, dz,
      x, y - dy, 0,
      x, y, -dz,
    );
  }

  for (let i = 0; i < spine.length - 1; i++) {
    const a = i * 4;
    const b = (i + 1) * 4;
    for (let s = 0; s < 4; s++) {
      const sn = (s + 1) % 4;
      if (sideSign > 0) {
        idx.push(a + s, b + s, a + sn, a + sn, b + s, b + sn);
      } else {
        idx.push(a + s, a + sn, b + s, a + sn, b + sn, b + s);
      }
    }
  }

  const tipIdx = pos.length / 3;
  pos.push(0.465 * scale * sideSign, 0.312 * scale, 0);
  const last = (spine.length - 1) * 4;
  for (let s = 0; s < 4; s++) {
    const sn = (s + 1) % 4;
    if (sideSign > 0) {
      idx.push(last + s, tipIdx, last + sn);
    } else {
      idx.push(last + s, last + sn, tipIdx);
    }
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  indexed.setIndex(idx);
  const geo = indexed.toNonIndexed();
  indexed.dispose();
  geo.computeVertexNormals();
  return bakeBannerSculptedGeo(geo, baseHex, rimHex, {
    aoStrength: 0.20,
    metallicSpec: 0.74,
  });
}

/**
 * Builds a razor-thin glowing lightning-vein core riding the exact spine of `stBuildLightningWingGeo`
 * so each storm-wing bridges cleanly into its outer discharge tip.
 */
function stBuildLightningWingVeinGeo(sideSign: 1 | -1, scale: number): THREE.BufferGeometry {
  const spine: ReadonlyArray<readonly [number, number, number, number]> = [
    [0.065, 0.025, 0.009, 0.024],
    [0.145, 0.088, 0.011, 0.022],
    [0.125, 0.132, 0.009, 0.019],
    [0.290, 0.228, 0.010, 0.017],
    [0.270, 0.252, 0.008, 0.014],
    [0.420, 0.295, 0.006, 0.009],
  ];

  const pos: number[] = [];
  const idx: number[] = [];
  for (let i = 0; i < spine.length; i++) {
    const [sx, sy, hh, hz] = spine[i];
    const x = sx * scale * sideSign;
    const y = sy * scale;
    const dy = hh * scale;
    const dz = hz * scale;
    pos.push(
      x, y + dy, 0,
      x, y, dz,
      x, y - dy, 0,
      x, y, -dz,
    );
  }

  for (let i = 0; i < spine.length - 1; i++) {
    const a = i * 4;
    const b = (i + 1) * 4;
    for (let s = 0; s < 4; s++) {
      const sn = (s + 1) % 4;
      if (sideSign > 0) {
        idx.push(a + s, b + s, a + sn, a + sn, b + s, b + sn);
      } else {
        idx.push(a + s, a + sn, b + s, a + sn, b + sn, b + s);
      }
    }
  }

  const tipIdx = pos.length / 3;
  pos.push(0.455 * scale * sideSign, 0.308 * scale, 0);
  const last = (spine.length - 1) * 4;
  for (let s = 0; s < 4; s++) {
    const sn = (s + 1) % 4;
    if (sideSign > 0) {
      idx.push(last + s, tipIdx, last + sn);
    } else {
      idx.push(last + s, last + sn, tipIdx);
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
 * Builds a vertical jagged faceted lightning-bolt core (`y = 0..height`) for the Tempest spire finial.
 */
function stBuildJaggedBoltGeo(
  height: number,
  ampX: number,
  halfW: number,
  halfD: number,
): THREE.BufferGeometry {
  const knots: ReadonlyArray<readonly [number, number, number]> = [
    [0.00, 0.00, 0.85],
    [0.18, 0.78, 1.00],
    [0.36, -0.68, 0.92],
    [0.56, 0.86, 0.82],
    [0.76, -0.42, 0.62],
    [0.92, 0.22, 0.36],
  ];
  const pos: number[] = [];
  const idx: number[] = [];
  for (let i = 0; i < knots.length; i++) {
    const [v, kX, wMul] = knots[i];
    const x = kX * ampX;
    const y = v * height;
    const wx = halfW * wMul;
    const dz = halfD * wMul;
    pos.push(
      x - wx, y, 0,
      x, y, dz,
      x + wx, y, 0,
      x, y, -dz,
    );
  }
  for (let i = 0; i < knots.length - 1; i++) {
    const a = i * 4;
    const b = (i + 1) * 4;
    for (let s = 0; s < 4; s++) {
      const sn = (s + 1) % 4;
      idx.push(a + s, a + sn, b + s, a + sn, b + sn, b + s);
    }
  }
  const tipIdx = pos.length / 3;
  pos.push(0, height, 0);
  const last = (knots.length - 1) * 4;
  for (let s = 0; s < 4; s++) {
    const sn = (s + 1) % 4;
    idx.push(last + s, last + sn, tipIdx);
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
 * Builds a crisp 8-facet double-ended crystal diamond (octahedral bipyramid) for orbiting sparks & beads.
 */
function stBuildSparkDiamondGeo(
  halfH: number,
  halfW: number,
  shade?: { baseHex: number; rimHex: number; metallicSpec?: number },
): THREE.BufferGeometry {
  const positions = [
    0, halfH, 0,
    halfW, 0, 0,
    0, 0, halfW,
    -halfW, 0, 0,
    0, 0, -halfW,
    0, -halfH, 0,
  ];
  const indices = [
    0, 2, 1, 0, 3, 2, 0, 4, 3, 0, 1, 4,
    5, 1, 2, 5, 2, 3, 5, 3, 4, 5, 4, 1,
  ];
  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  indexed.setIndex(indices);
  const geo = indexed.toNonIndexed();
  indexed.dispose();
  geo.computeVertexNormals();
  if (shade) {
    return bakeBannerSculptedGeo(geo, shade.baseHex, shade.rimHex, {
      aoStrength: 0.18,
      metallicSpec: shade.metallicSpec ?? 0.72,
    });
  }
  return geo;
}

/**
 * Builds a Sovereign counterweight tassel pivot group hanging downward from local `(0, 0, 0)`.
 */
function stCreateSovereignTassel(ctx: RitualBannerBuildCtx): THREE.Group {
  const pivot = new THREE.Group();

  // Braided crimson-gold cord (`y = 0..-0.24`)
  const cord = new THREE.Mesh(
    ctx.trackGeo(stBuildBraidedCordGeo(0.24, 0.012, ST_GILT_BASE, ST_GILT_RIM)),
    ctx.shadedMat,
  );
  pivot.add(cord);

  // Ornate gilt-bronze weighted lotus cap (`y = -0.33..-0.21`)
  const bellCap = new THREE.Mesh(
    ctx.trackGeo(buildBannerLoftGeo(
      [
        { y: -0.325, rx: 0.048, rz: 0.048 },
        { y: -0.295, rx: 0.040, rz: 0.040 },
        { y: -0.258, rx: 0.044, rz: 0.044 },
        { y: -0.232, rx: 0.026, rz: 0.026 },
        { y: -0.212, rx: 0.016, rz: 0.016 },
      ],
      8,
      ST_GILT_BASE,
      ST_GILT_RIM,
      { metallicSpec: 0.74 },
    )),
    ctx.shadedMat,
  );
  pivot.add(bellCap);

  // Glowing gold knot bead collar (`y = -0.278`)
  const glowRing = new THREE.Mesh(
    ctx.trackGeo(stBuildFacetedRingGeo(0.043, 0.008, 0.008, 8, 4, 'xz')),
    ctx.primaryMat,
  );
  glowRing.position.y = -0.278;
  pivot.add(glowRing);

  // Heavy fluted crimson-and-gold tassel skirt (`y = -0.54..-0.315`)
  const skirt = new THREE.Mesh(
    ctx.trackGeo(buildBannerLoftGeo(
      [
        { y: -0.540, rx: 0.018, rz: 0.018 },
        { y: -0.490, rx: 0.056, rz: 0.056 },
        { y: -0.410, rx: 0.050, rz: 0.050 },
        { y: -0.345, rx: 0.036, rz: 0.036 },
        { y: -0.315, rx: 0.042, rz: 0.042 },
      ],
      10,
      ST_CRIMSON_BASE,
      ST_CRIMSON_RIM,
      { aoStrength: 0.30, metallicSpec: 0.26 },
    )),
    ctx.shadedMat,
  );
  pivot.add(skirt);

  // Lower gilt counterweight drop finial (`y = -0.575..-0.515`)
  const drop = new THREE.Mesh(
    ctx.trackGeo(stBuildSparkDiamondGeo(0.032, 0.015, {
      baseHex: ST_GILT_BASE,
      rimHex: ST_GILT_RIM,
      metallicSpec: 0.76,
    })),
    ctx.shadedMat,
  );
  drop.position.y = -0.545;
  pivot.add(drop);

  return pivot;
}

/**
 * Builds a Tempest metallic storm-chime pendulum hanging downward from local `(0, 0, 0)`.
 */
function stCreateStormChime(ctx: RitualBannerBuildCtx): THREE.Group {
  const pivot = new THREE.Group();

  // Hammered-silver suspension stem (`y = 0..-0.18`)
  const stem = new THREE.Mesh(
    ctx.trackGeo(buildBannerLoftGeo(
      [
        { y: -0.185, rx: 0.008, rz: 0.008 },
        { y: -0.095, rx: 0.011, rz: 0.011 },
        { y: 0.000, rx: 0.009, rz: 0.009 },
      ],
      6,
      ST_SILVER_BASE,
      ST_SILVER_RIM,
      { metallicSpec: 0.74 },
    )),
    ctx.shadedMat,
  );
  pivot.add(stem);

  // Faceted hammered-brass storm bell canopy (`y = -0.275..-0.165`)
  const canopy = new THREE.Mesh(
    ctx.trackGeo(buildBannerLoftGeo(
      [
        { y: -0.275, rx: 0.054, rz: 0.054 },
        { y: -0.242, rx: 0.046, rz: 0.046 },
        { y: -0.205, rx: 0.032, rz: 0.032 },
        { y: -0.168, rx: 0.016, rz: 0.016 },
      ],
      6,
      ST_BRASS_BASE,
      ST_BRASS_RIM,
      { metallicSpec: 0.72 },
    )),
    ctx.shadedMat,
  );
  pivot.add(canopy);

  // Glowing cobalt resonance core crystal tucked under bell (`y = -0.275`)
  const coreSpark = new THREE.Mesh(
    ctx.trackGeo(stBuildSparkDiamondGeo(0.030, 0.016)),
    ctx.primaryMat,
  );
  coreSpark.position.y = -0.280;
  pivot.add(coreSpark);

  // Central elongated silver storm-chime blade (`y = -0.50..-0.26`)
  const mainChime = new THREE.Mesh(
    ctx.trackGeo(buildBannerLoftGeo(
      [
        { y: -0.505, rx: 0.004, rz: 0.004 },
        { y: -0.455, rx: 0.016, rz: 0.012 },
        { y: -0.320, rx: 0.014, rz: 0.011 },
        { y: -0.260, rx: 0.010, rz: 0.009 },
      ],
      6,
      ST_SILVER_BASE,
      ST_SILVER_RIM,
      { metallicSpec: 0.78 },
    )),
    ctx.shadedMat,
  );
  pivot.add(mainChime);

  // Twin flanking angled brass chime prongs (`x = ±0.030, y = -0.39..-0.25`)
  const sideChimeGeo = ctx.trackGeo(buildBannerLoftGeo(
    [
      { y: -0.395, rx: 0.004, rz: 0.004 },
      { y: -0.355, rx: 0.011, rz: 0.010 },
      { y: -0.255, rx: 0.009, rz: 0.008 },
    ],
    6,
    ST_BRASS_BASE,
    ST_BRASS_RIM,
    { metallicSpec: 0.72 },
  ));
  for (let s = -1; s <= 1; s += 2) {
    const prong = new THREE.Mesh(sideChimeGeo, ctx.shadedMat);
    prong.position.set(s * 0.030, 0, 0);
    prong.rotation.z = s * 0.075;
    pivot.add(prong);
  }

  return pivot;
}

// ============================================================================
// 1. Sovereign War Standard (`sovereign_war_standard`) — Target Height ~3.57m
// ============================================================================

function buildSovereignStandardSlot(ctx: RitualBannerBuildCtx): void {
  const { root, shadedMat, primaryMat, secondaryMat, darkCoreMat, clothMat, trackGeo, parts } = ctx;

  // --- A. Chamfered Granite Socket Plinth (y = 0.000..0.44, flush grounded) ---
  const plinth = new THREE.Mesh(
    trackGeo(buildBannerLoftGeo(
      [
        { y: 0.000, rx: 0.420, rz: 0.420 },
        { y: 0.068, rx: 0.414, rz: 0.414 },
        { y: 0.118, rx: 0.356, rz: 0.356 },
        { y: 0.190, rx: 0.336, rz: 0.336 },
        { y: 0.242, rx: 0.268, rz: 0.268 },
        { y: 0.315, rx: 0.236, rz: 0.236 },
        { y: 0.368, rx: 0.176, rz: 0.176 },
        { y: 0.440, rx: 0.140, rz: 0.140 },
      ],
      8,
      ST_GRANITE_BASE,
      ST_GRANITE_RIM,
      { aoStrength: 0.36, metallicSpec: 0.24 },
    )),
    shadedMat,
  );
  plinth.name = 'bannerPlinth';
  root.add(plinth);

  // Crisp glowing gold inlay band seated around the granite dado (y = 0.188..0.228)
  const plinthInlay = new THREE.Mesh(
    trackGeo(buildBannerLoftGeo(
      [
        { y: 0.188, rx: 0.339, rz: 0.339 },
        { y: 0.208, rx: 0.352, rz: 0.352 },
        { y: 0.228, rx: 0.334, rz: 0.334 },
      ],
      8,
      ST_GILT_BASE,
      ST_GILT_RIM,
      { bakeColor: false, capTop: false, capBottom: false },
    )),
    primaryMat,
  );
  root.add(plinthInlay);

  // Sculpted bronze socket collar & dark-iron seat ring (y = 0.35..0.52)
  const socketCollar = new THREE.Mesh(
    trackGeo(buildBannerLoftGeo(
      [
        { y: 0.350, rx: 0.188, rz: 0.188 },
        { y: 0.395, rx: 0.172, rz: 0.172 },
        { y: 0.440, rx: 0.150, rz: 0.150 },
        { y: 0.478, rx: 0.106, rz: 0.106 },
        { y: 0.505, rx: 0.118, rz: 0.118 },
        { y: 0.525, rx: 0.082, rz: 0.082 },
      ],
      8,
      ST_GILT_BASE,
      ST_GILT_RIM,
      { metallicSpec: 0.72 },
    )),
    shadedMat,
  );
  root.add(socketCollar);

  const socketCoreBand = new THREE.Mesh(
    trackGeo(buildBannerLoftGeo(
      [
        { y: 0.435, rx: 0.154, rz: 0.154 },
        { y: 0.455, rx: 0.156, rz: 0.156 },
        { y: 0.472, rx: 0.114, rz: 0.114 },
      ],
      8,
      ST_IRON_BASE,
      ST_IRON_RIM,
      { bakeColor: false, capTop: false, capBottom: false },
    )),
    darkCoreMat,
  );
  root.add(socketCoreBand);

  // 4 radial granite & iron anchor buttresses seated strictly flush at y = 0.000
  const graniteButtressGeo = trackGeo(stBuildPlinthButtressGeo(
    [
      { y: 0.000, zIn: 0.24, zOut: 0.485, halfW: 0.088 },
      { y: 0.075, zIn: 0.22, zOut: 0.468, halfW: 0.082 },
      { y: 0.155, zIn: 0.19, zOut: 0.390, halfW: 0.070 },
      { y: 0.265, zIn: 0.16, zOut: 0.295, halfW: 0.056 },
      { y: 0.365, zIn: 0.13, zOut: 0.205, halfW: 0.042 },
    ],
    ST_GRANITE_BASE,
    ST_GRANITE_RIM,
    0.26,
  ));
  const ironStrapGeo = trackGeo(stBuildPlinthButtressGeo(
    [
      { y: 0.000, zIn: 0.41, zOut: 0.496, halfW: 0.036 },
      { y: 0.085, zIn: 0.38, zOut: 0.478, halfW: 0.034 },
      { y: 0.180, zIn: 0.31, zOut: 0.398, halfW: 0.030 },
      { y: 0.295, zIn: 0.21, zOut: 0.285, halfW: 0.026 },
      { y: 0.385, zIn: 0.13, zOut: 0.195, halfW: 0.024 },
    ],
    ST_IRON_BASE,
    ST_IRON_RIM,
    0.60,
  ));
  for (let i = 0; i < 4; i++) {
    const yaw = (i / 4) * TAU;
    const bMesh = new THREE.Mesh(graniteButtressGeo, shadedMat);
    bMesh.rotation.y = yaw;
    root.add(bMesh);
    const sMesh = new THREE.Mesh(ironStrapGeo, shadedMat);
    sMesh.rotation.y = yaw;
    root.add(sMesh);
  }

  // --- B. Fluted Gilt-Bronze & Forged-Iron Shaft (y = 0.40..2.98) ---
  const shaft = new THREE.Mesh(
    trackGeo(stBuildFlutedShaftGeo(0.40, 2.98, 0.068, 0.044, 10, 14, ST_IRON_BASE, ST_GILT_RIM, 0.60)),
    shadedMat,
  );
  root.add(shaft);

  // 3 sculpted gilt-bronze reinforcement collars & dark-iron grip rings
  const collarYs = [0.96, 1.66, 2.30];
  const collarR = [0.072, 0.066, 0.060];
  for (let i = 0; i < collarYs.length; i++) {
    const cy = collarYs[i];
    const cr = collarR[i];
    const collar = new THREE.Mesh(
      trackGeo(buildBannerLoftGeo(
        [
          { y: cy - 0.095, rx: cr * 0.96, rz: cr * 0.96 },
          { y: cy - 0.068, rx: cr * 1.24, rz: cr * 1.24 },
          { y: cy - 0.032, rx: cr * 1.06, rz: cr * 1.06 },
          { y: cy, rx: cr * 1.32, rz: cr * 1.32 },
          { y: cy + 0.032, rx: cr * 1.06, rz: cr * 1.06 },
          { y: cy + 0.068, rx: cr * 1.24, rz: cr * 1.24 },
          { y: cy + 0.095, rx: cr * 0.96, rz: cr * 0.96 },
        ],
        10,
        ST_GILT_BASE,
        ST_GILT_RIM,
        { metallicSpec: 0.76 },
      )),
      shadedMat,
    );
    root.add(collar);

    const gripRing = new THREE.Mesh(
      trackGeo(buildBannerLoftGeo(
        [
          { y: cy - 0.145, rx: cr * 0.99, rz: cr * 0.99 },
          { y: cy - 0.120, rx: cr * 1.08, rz: cr * 1.08 },
          { y: cy - 0.098, rx: cr * 0.98, rz: cr * 0.98 },
        ],
        10,
        ST_IRON_BASE,
        ST_IRON_RIM,
        { bakeColor: false, capTop: false, capBottom: false },
      )),
      darkCoreMat,
    );
    root.add(gripRing);
  }

  // Ornate central crossbar mounting boss (y = 2.54..2.78)
  const crossBoss = new THREE.Mesh(
    trackGeo(buildBannerLoftGeo(
      [
        { y: 2.540, rx: 0.056, rz: 0.056 },
        { y: 2.590, rx: 0.088, rz: 0.082, frontCrest: 0.020, backCrest: 0.020 },
        { y: 2.660, rx: 0.098, rz: 0.092, frontCrest: 0.028, backCrest: 0.028 },
        { y: 2.730, rx: 0.086, rz: 0.080, frontCrest: 0.018, backCrest: 0.018 },
        { y: 2.780, rx: 0.054, rz: 0.054 },
      ],
      8,
      ST_GILT_BASE,
      ST_GILT_RIM,
      { metallicSpec: 0.76 },
    )),
    shadedMat,
  );
  root.add(crossBoss);

  const bossJewel = new THREE.Mesh(
    trackGeo(stBuildSparkDiamondGeo(0.052, 0.032)),
    primaryMat,
  );
  bossJewel.position.set(0, 2.66, 0.098);
  root.add(bossJewel);

  // --- C. Ornate Bronze Crossbar (y = 2.66, halfSpan = 0.64) + End-Caps + Loop Rings + Tassels ---
  const crossbar = new THREE.Mesh(
    trackGeo(buildBannerCrossbarGeo(0.64, 0.056, 0.035, 2.66, 8, {
      archLift: 0.030,
      baseHex: ST_GILT_BASE,
      rimHex: ST_GILT_RIM,
      metallicSpec: 0.74,
    })),
    shadedMat,
  );
  root.add(crossbar);

  // Flared crest end-caps & glowing gold accent rings at crossbar tips
  const endCapGeo = trackGeo(buildBannerLoftGeo(
    [
      { y: 0.000, rx: 0.044, rz: 0.044 },
      { y: 0.035, rx: 0.060, rz: 0.060 },
      { y: 0.075, rx: 0.034, rz: 0.034 },
      { y: 0.145, rx: 0.006, rz: 0.006 },
    ],
    8,
    ST_GILT_BASE,
    ST_GILT_RIM,
    { metallicSpec: 0.78 },
  ));
  const endGlowGeo = trackGeo(stBuildFacetedRingGeo(0.048, 0.009, 0.009, 8, 4, 'yz'));
  for (let side = -1; side <= 1; side += 2) {
    const cap = new THREE.Mesh(endCapGeo, shadedMat);
    cap.position.set(side * 0.645, 2.681, 0);
    cap.rotation.z = -side * Math.PI * 0.5;
    root.add(cap);

    const ring = new THREE.Mesh(endGlowGeo, primaryMat);
    ring.position.set(side * 0.635, 2.681, 0);
    root.add(ring);
  }

  // 5 sculpted hanging loop rings gripping the tapestry top edge
  const loopGeo = trackGeo(stBuildFacetedRingGeo(0.052, 0.011, 0.012, 10, 4, 'yz', {
    baseHex: ST_GILT_BASE,
    rimHex: ST_GILT_RIM,
    metallicSpec: 0.76,
  }));
  const claspTabGeo = trackGeo(buildBannerLoftGeo(
    [
      { y: -0.055, rx: 0.022, rz: 0.012 },
      { y: -0.018, rx: 0.026, rz: 0.014 },
      { y: 0.014, rx: 0.018, rz: 0.012 },
    ],
    6,
    ST_GILT_BASE,
    ST_GILT_RIM,
    { metallicSpec: 0.72 },
  ));
  const loopXs = [-0.46, -0.23, 0.00, 0.23, 0.46];
  for (let i = 0; i < loopXs.length; i++) {
    const lx = loopXs[i];
    const archY = gnCrossbarArchY(lx, 0.64, 2.66, 0.030);
    const loop = new THREE.Mesh(loopGeo, shadedMat);
    loop.position.set(lx, archY - 0.004, 0.016);
    root.add(loop);

    const tab = new THREE.Mesh(claspTabGeo, shadedMat);
    tab.position.set(lx, archY - 0.016, 0.067);
    root.add(tab);
  }

  // 2 hanging braided gold-and-crimson counterweight tassels pivoted at x = +-0.62, y = 2.64
  const tasselL = stCreateSovereignTassel(ctx);
  tasselL.position.set(-0.62, 2.64, 0.0);
  root.add(tasselL);
  parts['tasselL'] = tasselL;

  const tasselR = stCreateSovereignTassel(ctx);
  tasselR.position.set(0.62, 2.64, 0.0);
  root.add(tasselR);
  parts['tasselR'] = tasselR;

  // --- D. Sculpted Solar-Halberd Finial (y = 2.94..3.57) ---
  // Obsidian-bronze socket sleeve uniting shaft to halberd head
  const finialSocket = new THREE.Mesh(
    trackGeo(buildBannerLoftGeo(
      [
        { y: 2.900, rx: 0.048, rz: 0.048 },
        { y: 2.945, rx: 0.076, rz: 0.072 },
        { y: 2.995, rx: 0.062, rz: 0.058 },
        { y: 3.045, rx: 0.078, rz: 0.068, frontCrest: 0.014, backCrest: 0.014 },
        { y: 3.100, rx: 0.052, rz: 0.044 },
      ],
      8,
      ST_IRON_BASE,
      ST_GILT_RIM,
      { metallicSpec: 0.68 },
    )),
    shadedMat,
  );
  root.add(finialSocket);

  const socketDarkBand = new THREE.Mesh(
    trackGeo(buildBannerLoftGeo(
      [
        { y: 2.968, rx: 0.068, rz: 0.065 },
        { y: 2.996, rx: 0.066, rz: 0.063 },
        { y: 3.020, rx: 0.072, rz: 0.066 },
      ],
      8,
      ST_IRON_BASE,
      ST_IRON_RIM,
      { bakeColor: false, capTop: false, capBottom: false },
    )),
    darkCoreMat,
  );
  root.add(socketDarkBand);

  // Central forged gilded spear-blade (y = 3.04..3.570)
  const spearBlade = new THREE.Mesh(
    trackGeo(buildBannerBladeGeo(0.530, 0.088, 0.032, {
      shoulderU: 0.25,
      shade: { baseHex: ST_GILT_BASE, rimHex: ST_GILT_RIM, metallicSpec: 0.78 },
    })),
    shadedMat,
  );
  spearBlade.position.y = 3.040;
  root.add(spearBlade);

  // Recessed forged-iron central fuller & glowing solar vein on spear-blade
  const spearFuller = new THREE.Mesh(
    trackGeo(buildBannerBladeGeo(0.360, 0.032, 0.036, { shoulderU: 0.22 })),
    darkCoreMat,
  );
  spearFuller.position.y = 3.070;
  root.add(spearFuller);

  const spearVein = new THREE.Mesh(
    trackGeo(buildBannerBladeGeo(0.310, 0.015, 0.039, { shoulderU: 0.20 })),
    primaryMat,
  );
  spearVein.position.y = 3.095;
  root.add(spearVein);

  // Swept crescent halberd axe-blade on +X (y = 2.98..3.43) — deeper burnished bronze for crisp contrast vs solarHalo
  const halberdAxe = new THREE.Mesh(
    trackGeo(stBuildHalberdAxeGeo(0x5c421a, 0xe8be64)),
    shadedMat,
  );
  halberdAxe.position.set(0, 3.19, 0);
  root.add(halberdAxe);

  const axeFullerGlow = new THREE.Mesh(
    trackGeo(stBuildHalberdFullerArcGeo()),
    primaryMat,
  );
  axeFullerGlow.position.set(0, 3.19, 0);
  root.add(axeFullerGlow);

  // Curved counter-beak armor-piercing spike on -X
  const counterBeak = new THREE.Mesh(
    trackGeo(stBuildCurvedBeakGeo(ST_IRON_BASE, ST_GILT_RIM)),
    shadedMat,
  );
  counterBeak.position.set(0, 3.20, 0);
  root.add(counterBeak);

  // Radiant beveled golden solar halo ring + 8 sun-ray spikes (animated gently!)
  const solarHalo = new THREE.Group();
  solarHalo.position.set(0, 3.185, 0);
  const haloRing = new THREE.Mesh(
    trackGeo(stBuildFacetedRingGeo(0.208, 0.015, 0.014, 16, 4, 'xy')),
    primaryMat,
  );
  solarHalo.add(haloRing);

  const haloInnerRim = new THREE.Mesh(
    trackGeo(stBuildFacetedRingGeo(0.184, 0.008, 0.009, 16, 4, 'xy', {
      baseHex: ST_GILT_BASE,
      rimHex: ST_GILT_RIM,
      metallicSpec: 0.80,
    })),
    shadedMat,
  );
  solarHalo.add(haloInnerRim);

  const rayGeo = trackGeo(buildBannerBladeGeo(0.088, 0.015, 0.009, { shoulderU: 0.25 }));
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU + Math.PI / 8;
    const ray = new THREE.Mesh(rayGeo, i % 2 === 0 ? primaryMat : secondaryMat);
    ray.position.set(Math.cos(a) * 0.212, Math.sin(a) * 0.212, 0);
    ray.rotation.z = a - Math.PI * 0.5;
    solarHalo.add(ray);
  }
  root.add(solarHalo);
  parts['solarHalo'] = solarHalo;

  // --- E. Heavy Crimson-and-Gold Swallowtail Tapestry ---
  const tapestry = new THREE.Mesh(
    trackGeo(buildBannerClothGeo({
      cut: 'swallowtail',
      widthTop: 1.06,
      widthBottom: 0.94,
      length: 1.86,
      yTop: 2.648,
      zOffset: 0.055,
      topArch: 0.030,
      crossbarHalfSpan: 0.64,
    })),
    clothMat,
  );
  tapestry.name = 'bannerCloth';
  root.add(tapestry);
}

function animateSovereignStandard(slot: RitualBannerSlot, t: number): void {
  const wind = clamp(slot.windStrength, 0.1, 2.2);
  const ph = slot.phaseOffset;
  const gust = 0.72 + 0.28 * Math.sin(t * 1.35 + ph) + 0.14 * Math.cos(t * 2.85 - ph * 0.7);

  // Swing braided counterweight tassels smoothly with wind + slight L/R phase offset
  const tasselL = slot.parts['tasselL'];
  if (tasselL) {
    const wL = t * (2.15 + 0.55 * wind) + ph;
    tasselL.rotation.x = -(0.075 + 0.115 * Math.sin(wL) * gust) * wind;
    tasselL.rotation.z = (0.048 * Math.cos(wL * 0.82) + 0.022 * Math.sin(wL * 1.72)) * wind;
  }
  const tasselR = slot.parts['tasselR'];
  if (tasselR) {
    const wR = t * (2.15 + 0.55 * wind) + ph + 0.68;
    tasselR.rotation.x = -(0.075 + 0.115 * Math.sin(wR) * gust) * wind;
    tasselR.rotation.z = -(0.048 * Math.cos(wR * 0.86) + 0.022 * Math.sin(wR * 1.65)) * wind;
  }

  // Gentle resonant breathing & shimmer on the golden solar halo finial
  const solarHalo = slot.parts['solarHalo'];
  if (solarHalo) {
    const haloPulse = 1 + 0.028 * Math.sin(t * 2.3 + ph);
    solarHalo.scale.set(haloPulse, haloPulse, 1);
    solarHalo.rotation.z = Math.sin(t * 0.75 + ph) * 0.085;
  }

  // Pulse HDR gold & ember accents strictly <= RITUAL_BANNER_MAX_HDR (1.80)
  const pPulse = 0.88 + 0.14 * Math.sin(t * 2.4 + ph);
  const sPulse = 0.84 + 0.18 * Math.cos(t * 3.1 + ph * 1.2);
  setBannerHDR(
    slot.primaryMat.color,
    slot.primaryRgb[0] * pPulse,
    slot.primaryRgb[1] * pPulse,
    slot.primaryRgb[2] * pPulse,
    RITUAL_BANNER_MAX_HDR,
  );
  setBannerHDR(
    slot.secondaryMat.color,
    slot.secondaryRgb[0] * sPulse,
    slot.secondaryRgb[1] * sPulse,
    slot.secondaryRgb[2] * sPulse,
    RITUAL_BANNER_MAX_HDR,
  );
}

// ============================================================================
// 2. Tempest Gale Pennant (`tempest_gale_pennant`) — Target Height ~3.70m
// ============================================================================

function buildTempestPennantSlot(ctx: RitualBannerBuildCtx): void {
  const { root, shadedMat, primaryMat, secondaryMat, darkCoreMat, clothMat, trackGeo, parts, partLists } = ctx;

  // --- A. Stepped Storm-Slate & Hammered-Brass Plinth (y = 0.000..0.42, LOCKED flush!) ---
  const plinth = new THREE.Mesh(
    trackGeo(buildBannerLoftGeo(
      [
        { y: 0.000, rx: 0.430, rz: 0.430 },
        { y: 0.056, rx: 0.424, rz: 0.424 },
        { y: 0.106, rx: 0.364, rz: 0.364 },
        { y: 0.184, rx: 0.340, rz: 0.340 },
        { y: 0.236, rx: 0.262, rz: 0.262 },
        { y: 0.320, rx: 0.220, rz: 0.220 },
        { y: 0.376, rx: 0.164, rz: 0.164 },
        { y: 0.420, rx: 0.132, rz: 0.132 },
      ],
      8,
      ST_SLATE_BASE,
      ST_SLATE_RIM,
      { aoStrength: 0.38, metallicSpec: 0.32 },
    )),
    shadedMat,
  );
  plinth.name = 'bannerPlinth';
  root.add(plinth);

  // Subtle glowing cobalt grounding conductor ring seated in the slate plinth (y = 0.178..0.212)
  const groundRing = new THREE.Mesh(
    trackGeo(buildBannerLoftGeo(
      [
        { y: 0.178, rx: 0.344, rz: 0.344 },
        { y: 0.195, rx: 0.358, rz: 0.358 },
        { y: 0.212, rx: 0.336, rz: 0.336 },
      ],
      8,
      ST_SILVER_BASE,
      ST_SILVER_RIM,
      { bakeColor: false, capTop: false, capBottom: false },
    )),
    primaryMat,
  );
  root.add(groundRing);

  // Hammered-brass plinth socket sleeve & dark-slate recess (y = 0.35..0.51)
  const brassSocket = new THREE.Mesh(
    trackGeo(buildBannerLoftGeo(
      [
        { y: 0.350, rx: 0.176, rz: 0.176 },
        { y: 0.405, rx: 0.154, rz: 0.154 },
        { y: 0.452, rx: 0.116, rz: 0.116 },
        { y: 0.486, rx: 0.124, rz: 0.124 },
        { y: 0.512, rx: 0.080, rz: 0.080 },
      ],
      8,
      ST_BRASS_BASE,
      ST_BRASS_RIM,
      { metallicSpec: 0.72 },
    )),
    shadedMat,
  );
  root.add(brassSocket);

  // 4 hammered-brass storm-anchor clamp ribs seated strictly flush at y = 0.000
  const clampRibGeo = trackGeo(stBuildPlinthButtressGeo(
    [
      { y: 0.000, zIn: 0.26, zOut: 0.470, halfW: 0.056 },
      { y: 0.068, zIn: 0.24, zOut: 0.452, halfW: 0.050 },
      { y: 0.150, zIn: 0.20, zOut: 0.382, halfW: 0.044 },
      { y: 0.260, zIn: 0.16, zOut: 0.278, halfW: 0.036 },
      { y: 0.370, zIn: 0.12, zOut: 0.188, halfW: 0.028 },
    ],
    ST_BRASS_BASE,
    ST_BRASS_RIM,
    0.70,
  ));
  for (let i = 0; i < 4; i++) {
    const yaw = (i / 4) * TAU + Math.PI * 0.25;
    const rib = new THREE.Mesh(clampRibGeo, shadedMat);
    rib.rotation.y = yaw;
    root.add(rib);
  }

  // --- B. Lower Rigid Mast (y = 0.38..1.72) + Stacked Electrostatic Insulator Collars ---
  const lowerMast = new THREE.Mesh(
    trackGeo(stBuildFlutedShaftGeo(0.38, 1.72, 0.064, 0.052, 8, 8, ST_SLATE_BASE, ST_BRASS_RIM, 0.54)),
    shadedMat,
  );
  root.add(lowerMast);

  // Stacked copper-brass electrostatic insulator collars on lower mast (y = 0.90, 1.46)
  const lowerInsYs = [0.90, 1.46];
  for (let i = 0; i < lowerInsYs.length; i++) {
    const iy = lowerInsYs[i];
    const ins = new THREE.Mesh(
      trackGeo(buildBannerLoftGeo(
        [
          { y: iy - 0.100, rx: 0.058, rz: 0.058 },
          { y: iy - 0.078, rx: 0.098, rz: 0.098 },
          { y: iy - 0.048, rx: 0.062, rz: 0.062 },
          { y: iy - 0.015, rx: 0.106, rz: 0.106 },
          { y: iy + 0.018, rx: 0.062, rz: 0.062 },
          { y: iy + 0.052, rx: 0.098, rz: 0.098 },
          { y: iy + 0.078, rx: 0.058, rz: 0.058 },
        ],
        10,
        ST_COPPER_BASE,
        ST_COPPER_RIM,
        { metallicSpec: 0.68 },
      )),
      shadedMat,
    );
    root.add(ins);

    const insGlow = new THREE.Mesh(
      trackGeo(stBuildFacetedRingGeo(0.074, 0.009, 0.009, 10, 4, 'xz')),
      primaryMat,
    );
    insGlow.position.y = iy + 0.018;
    root.add(insGlow);
  }

  // Brass gimbal flex-coupler collar at y = 1.65 (cleanly masking wind-flex pivot)
  const flexCoupler = new THREE.Mesh(
    trackGeo(buildBannerLoftGeo(
      [
        { y: 1.595, rx: 0.058, rz: 0.058 },
        { y: 1.630, rx: 0.082, rz: 0.082 },
        { y: 1.670, rx: 0.082, rz: 0.082 },
        { y: 1.705, rx: 0.056, rz: 0.056 },
      ],
      8,
      ST_BRASS_BASE,
      ST_BRASS_RIM,
      { metallicSpec: 0.72 },
    )),
    shadedMat,
  );
  root.add(flexCoupler);

  // --- C. Wind-Flex Upper Mast Assembly (`poleUpper`, pivoted cleanly at y = 1.65) ---
  const pivotY = 1.65;
  const poleUpper = new THREE.Group();
  poleUpper.position.set(0, pivotY, 0);
  root.add(poleUpper);
  parts['poleUpper'] = poleUpper;

  // Upper hammered-brass & slate pole (local y = -0.02..1.51 -> world y = 1.63..3.16)
  const upperMast = new THREE.Mesh(
    trackGeo(stBuildFlutedShaftGeo(-0.02, 1.51, 0.052, 0.038, 8, 10, ST_BRASS_BASE, ST_SILVER_RIM, 0.68)),
    shadedMat,
  );
  poleUpper.add(upperMast);

  // Upper electrostatic insulator collar (local y = 0.64 -> world y = 2.29)
  const upperIns = new THREE.Mesh(
    trackGeo(buildBannerLoftGeo(
      [
        { y: 0.555, rx: 0.048, rz: 0.048 },
        { y: 0.585, rx: 0.086, rz: 0.086 },
        { y: 0.618, rx: 0.052, rz: 0.052 },
        { y: 0.652, rx: 0.092, rz: 0.092 },
        { y: 0.684, rx: 0.052, rz: 0.052 },
        { y: 0.715, rx: 0.082, rz: 0.082 },
        { y: 0.742, rx: 0.048, rz: 0.048 },
      ],
      10,
      ST_COPPER_BASE,
      ST_COPPER_RIM,
      { metallicSpec: 0.68 },
    )),
    shadedMat,
  );
  poleUpper.add(upperIns);

  const upperInsGlow = new THREE.Mesh(
    trackGeo(stBuildFacetedRingGeo(0.068, 0.008, 0.008, 10, 4, 'xz')),
    primaryMat,
  );
  upperInsGlow.position.y = 0.618;
  poleUpper.add(upperInsGlow);

  // Dark-slate central crossbar node boss (local y = 1.12..1.30 -> world y = 2.77..2.95)
  const crossNode = new THREE.Mesh(
    trackGeo(buildBannerLoftGeo(
      [
        { y: 1.120, rx: 0.048, rz: 0.048 },
        { y: 1.175, rx: 0.082, rz: 0.076, frontCrest: 0.020, backCrest: 0.020 },
        { y: 1.215, rx: 0.092, rz: 0.084, frontCrest: 0.026, backCrest: 0.026 },
        { y: 1.265, rx: 0.076, rz: 0.070 },
        { y: 1.305, rx: 0.048, rz: 0.048 },
      ],
      8,
      ST_SLATE_BASE,
      ST_SILVER_RIM,
      { metallicSpec: 0.64 },
    )),
    shadedMat,
  );
  poleUpper.add(crossNode);

  const nodeCore = new THREE.Mesh(
    trackGeo(stBuildSparkDiamondGeo(0.052, 0.026)),
    primaryMat,
  );
  nodeCore.position.set(0, 1.215, 0.094);
  poleUpper.add(nodeCore);

  // --- D. Twin Swept Lightning-Wing Crossbars + Clasp Rings + Storm-Chime Pendulums ---
  // Main arched brass-slate crossbar (local y = 1.21 -> world y = 2.86, halfSpan = 0.58)
  const mainCrossbar = new THREE.Mesh(
    trackGeo(buildBannerCrossbarGeo(0.58, 0.052, 0.032, 1.21, 8, {
      archLift: 0.044,
      baseHex: ST_BRASS_BASE,
      rimHex: ST_BRASS_RIM,
      metallicSpec: 0.72,
    })),
    shadedMat,
  );
  poleUpper.add(mainCrossbar);

  // Swept silver-brass end-cap horns on main crossbar tips
  const tipHornGeo = trackGeo(bakeBannerSculptedGeo(
    buildCurvedHornGeo(
      0.16,
      0.032,
      0.045,
      0.065,
      0,
      6,
      6,
      srgbHexToLinear(ST_SILVER_BASE),
      srgbHexToLinear(ST_SILVER_RIM),
    ),
    ST_SILVER_BASE,
    ST_SILVER_RIM,
    { aoStrength: 0.22, metallicSpec: 0.68 },
  ));
  for (let side = -1; side <= 1; side += 2) {
    const tip = new THREE.Mesh(tipHornGeo, shadedMat);
    tip.position.set(side * 0.585, 1.242, 0);
    tip.rotation.z = -side * Math.PI * 0.36;
    if (side < 0) tip.scale.x = -1;
    poleUpper.add(tip);
  }

  // 5 hammered-silver clasp rings & proud clasp tabs pinning the forked pennant top edge
  const silverClaspGeo = trackGeo(stBuildFacetedRingGeo(0.052, 0.011, 0.011, 8, 4, 'yz', {
    baseHex: ST_SILVER_BASE,
    rimHex: ST_SILVER_RIM,
    metallicSpec: 0.78,
  }));
  const silverTabGeo = trackGeo(buildBannerLoftGeo(
    [
      { y: -0.052, rx: 0.020, rz: 0.012 },
      { y: -0.016, rx: 0.024, rz: 0.014 },
      { y: 0.014, rx: 0.016, rz: 0.011 },
    ],
    6,
    ST_SILVER_BASE,
    ST_SILVER_RIM,
    { metallicSpec: 0.74 },
  ));
  const claspXs = [-0.40, -0.20, 0.00, 0.20, 0.40];
  for (let i = 0; i < claspXs.length; i++) {
    const cx = claspXs[i];
    const archY = gnCrossbarArchY(cx, 0.58, 1.21, 0.044);
    const clasp = new THREE.Mesh(silverClaspGeo, shadedMat);
    clasp.position.set(cx, archY - 0.004, 0.016);
    poleUpper.add(clasp);

    const tab = new THREE.Mesh(silverTabGeo, shadedMat);
    tab.position.set(cx, archY - 0.016, 0.067);
    poleUpper.add(tab);
  }

  // Secondary swept upward lightning-wing guard blades (local y = 1.38..1.72 -> world y = 3.03..3.37)
  const wingMountCollar = new THREE.Mesh(
    trackGeo(buildBannerLoftGeo(
      [
        { y: 1.355, rx: 0.046, rz: 0.046 },
        { y: 1.395, rx: 0.076, rz: 0.068 },
        { y: 1.445, rx: 0.072, rz: 0.064 },
        { y: 1.485, rx: 0.046, rz: 0.046 },
      ],
      8,
      ST_SLATE_BASE,
      ST_SILVER_RIM,
      { metallicSpec: 0.66 },
    )),
    shadedMat,
  );
  poleUpper.add(wingMountCollar);

  const dischargeTipGeo = trackGeo(buildBannerBladeGeo(0.115, 0.018, 0.014, { shoulderU: 0.22 }));
  const dischargeTips: THREE.Object3D[] = [];
  for (let side = -1; side <= 1; side += 2) {
    const sgn = side as 1 | -1;
    // Upper primary lightning wing blade (brightened storm-silver bevel + inner glow vein)
    const wing = new THREE.Mesh(
      trackGeo(stBuildLightningWingGeo(sgn, 1.0, 0x7c98b8, 0xe6f8ff)),
      shadedMat,
    );
    wing.position.set(0, 1.40, 0);
    poleUpper.add(wing);

    const wingVein = new THREE.Mesh(
      trackGeo(stBuildLightningWingVeinGeo(sgn, 1.0)),
      primaryMat,
    );
    wingVein.position.set(0, 1.40, 0);
    poleUpper.add(wingVein);

    // Lower secondary swept storm barb + inner glow vein
    const subWing = new THREE.Mesh(
      trackGeo(stBuildLightningWingGeo(sgn, 0.64, ST_BRASS_BASE, ST_BRASS_RIM)),
      shadedMat,
    );
    subWing.position.set(0, 1.365, 0);
    subWing.rotation.z = -sgn * 0.22;
    poleUpper.add(subWing);

    const subWingVein = new THREE.Mesh(
      trackGeo(stBuildLightningWingVeinGeo(sgn, 0.64)),
      primaryMat,
    );
    subWingVein.position.set(0, 1.365, 0);
    subWingVein.rotation.z = -sgn * 0.22;
    poleUpper.add(subWingVein);

    // Glowing cobalt discharge tip snapped directly onto primary wing tip
    const tipPri = new THREE.Mesh(dischargeTipGeo, primaryMat);
    tipPri.position.set(sgn * 0.448, 1.706, 0);
    tipPri.rotation.z = -sgn * 1.18;
    poleUpper.add(tipPri);
    dischargeTips.push(tipPri);

    // Glowing silver-blue discharge tip snapped onto exact rotated tip of subWing
    const tipSec = new THREE.Mesh(dischargeTipGeo, secondaryMat);
    tipSec.scale.setScalar(0.74);
    tipSec.position.set(sgn * 0.320, 1.493, 0);
    tipSec.rotation.z = -sgn * 1.42;
    poleUpper.add(tipSec);
    dischargeTips.push(tipSec);
  }
  partLists['dischargeTips'] = dischargeTips;

  // 2 swinging metallic storm-chime pendulums hanging from main crossbar ends (x = +-0.56, world y = 2.84)
  const chimeL = stCreateStormChime(ctx);
  chimeL.position.set(-0.56, 1.19, 0);
  poleUpper.add(chimeL);
  parts['chimeL'] = chimeL;

  const chimeR = stCreateStormChime(ctx);
  chimeR.position.set(0.56, 1.19, 0);
  poleUpper.add(chimeR);
  parts['chimeR'] = chimeR;

  // --- E. Faceted Cobalt Lightning-Spire Finial (local y = 1.49..2.05 -> world y = 3.14..3.70) ---
  const spireSocket = new THREE.Mesh(
    trackGeo(buildBannerLoftGeo(
      [
        { y: 1.470, rx: 0.044, rz: 0.044 },
        { y: 1.505, rx: 0.072, rz: 0.068 },
        { y: 1.548, rx: 0.056, rz: 0.052 },
        { y: 1.592, rx: 0.064, rz: 0.056 },
        { y: 1.630, rx: 0.040, rz: 0.036 },
      ],
      8,
      ST_BRASS_BASE,
      ST_BRASS_RIM,
      { metallicSpec: 0.76 },
    )),
    shadedMat,
  );
  poleUpper.add(spireSocket);

  const spireDarkCollar = new THREE.Mesh(
    trackGeo(buildBannerLoftGeo(
      [
        { y: 1.522, rx: 0.062, rz: 0.058 },
        { y: 1.548, rx: 0.060, rz: 0.056 },
        { y: 1.572, rx: 0.064, rz: 0.059 },
      ],
      8,
      ST_SLATE_BASE,
      ST_SLATE_RIM,
      { bakeColor: false, capTop: false, capBottom: false },
    )),
    darkCoreMat,
  );
  poleUpper.add(spireDarkCollar);

  // Beveled bronze-and-steel storm lance head reaching strictly to local y = 2.050 (world y = 3.700)
  const spireLance = new THREE.Mesh(
    trackGeo(buildBannerBladeGeo(0.560, 0.072, 0.032, {
      shoulderU: 0.24,
      shade: { baseHex: ST_SILVER_BASE, rimHex: ST_SILVER_RIM, metallicSpec: 0.78 },
    })),
    shadedMat,
  );
  spireLance.position.y = 1.490;
  poleUpper.add(spireLance);

  // Dark-slate central recess channel inside the lance
  const lanceDarkChannel = new THREE.Mesh(
    trackGeo(buildBannerBladeGeo(0.410, 0.030, 0.036, { shoulderU: 0.20 })),
    darkCoreMat,
  );
  lanceDarkChannel.position.y = 1.525;
  poleUpper.add(lanceDarkChannel);

  // Jagged beveled glowing cobalt lightning spine weaving up the lance (local y = 1.53..2.02)
  const jaggedCobalt = new THREE.Mesh(
    trackGeo(stBuildJaggedBoltGeo(0.485, 0.042, 0.022, 0.040)),
    primaryMat,
  );
  jaggedCobalt.position.y = 1.535;
  poleUpper.add(jaggedCobalt);

  const jaggedInnerCore = new THREE.Mesh(
    trackGeo(stBuildJaggedBoltGeo(0.430, 0.030, 0.010, 0.043)),
    secondaryMat,
  );
  jaggedInnerCore.position.y = 1.560;
  poleUpper.add(jaggedInnerCore);

  // Twin cheek-fin bronze prongs flanking the spire base
  const cheekGeo = trackGeo(buildBannerBladeGeo(0.245, 0.024, 0.015, {
    shoulderU: 0.28,
    tipShiftX: 0.045,
    shade: { baseHex: ST_BRASS_BASE, rimHex: ST_BRASS_RIM, metallicSpec: 0.74 },
  }));
  for (let side = -1; side <= 1; side += 2) {
    const cheek = new THREE.Mesh(cheekGeo, shadedMat);
    cheek.position.set(side * 0.044, 1.520, 0);
    if (side < 0) cheek.scale.x = -1;
    poleUpper.add(cheek);
  }

  // Orbiting micro-spark diamond ring around the lightning spire (local y = 1.74 -> world y = 3.39)
  const sparkRing = new THREE.Group();
  sparkRing.position.set(0, 1.74, 0);
  sparkRing.rotation.x = 0.24;
  sparkRing.rotation.z = -0.14;
  poleUpper.add(sparkRing);
  parts['sparkRing'] = sparkRing;

  const sparkGeo = trackGeo(stBuildSparkDiamondGeo(0.036, 0.016));
  const sparks: THREE.Object3D[] = [];
  const sparkCount = 6;
  for (let i = 0; i < sparkCount; i++) {
    const a = (i / sparkCount) * TAU;
    const spark = new THREE.Mesh(sparkGeo, i % 2 === 0 ? primaryMat : secondaryMat);
    spark.position.set(Math.cos(a) * 0.165, (i % 2 === 0 ? 0.018 : -0.018), Math.sin(a) * 0.165);
    sparkRing.add(spark);
    sparks.push(spark);
  }
  partLists['sparks'] = sparks;

  // --- F. Elongated Cobalt-and-Silver Forked Storm Pennant (world yTop = 2.848 -> local yTop = 1.198) ---
  const pennant = new THREE.Mesh(
    trackGeo(buildBannerClothGeo({
      cut: 'forked_pennant',
      widthTop: 0.92,
      widthBottom: 0.72,
      length: 2.16,
      yTop: 2.848 - pivotY,
      zOffset: 0.055,
      topArch: 0.044,
      crossbarHalfSpan: 0.58,
    })),
    clothMat,
  );
  pennant.name = 'bannerCloth';
  poleUpper.add(pennant);
}

function animateTempestPennant(slot: RitualBannerSlot, t: number): void {
  const wind = clamp(slot.windStrength, 0.1, 2.2);
  const ph = slot.phaseOffset;
  const gale = 0.68 + 0.32 * Math.sin(t * 1.85 + ph) + 0.16 * Math.cos(t * 3.6 - ph * 0.5);

  // Subtle upper mast wind-flex (pivoted cleanly at y = 1.65 so plinth stays locked at minY = 0.000)
  const poleUpper = slot.parts['poleUpper'];
  if (poleUpper) {
    poleUpper.rotation.x = (0.018 + 0.016 * gale) * wind;
    poleUpper.rotation.z = (0.014 * Math.sin(t * 2.25 + ph) + 0.006 * Math.cos(t * 4.4 - ph)) * wind;
  }

  // Brisk wind-driven metallic storm-chime pendulum swings with shimmering L/R phase lag
  const chimeL = slot.parts['chimeL'];
  if (chimeL) {
    const cL = t * (2.9 + 0.75 * wind) + ph;
    chimeL.rotation.x = -(0.095 + 0.135 * Math.sin(cL) * gale) * wind;
    chimeL.rotation.z = (0.068 * Math.cos(cL * 1.12) + 0.028 * Math.sin(cL * 2.4)) * wind;
    chimeL.rotation.y = Math.sin(cL * 0.75) * 0.32;
  }
  const chimeR = slot.parts['chimeR'];
  if (chimeR) {
    const cR = t * (2.9 + 0.75 * wind) + ph + 1.05;
    chimeR.rotation.x = -(0.095 + 0.135 * Math.sin(cR) * gale) * wind;
    chimeR.rotation.z = -(0.068 * Math.cos(cR * 1.08) + 0.028 * Math.sin(cR * 2.3)) * wind;
    chimeR.rotation.y = -Math.sin(cR * 0.78) * 0.32;
  }

  // Orbiting micro-spark diamond ring + rhythmic per-spark pulse
  const sparkRing = slot.parts['sparkRing'];
  if (sparkRing) {
    sparkRing.rotation.y = t * (1.85 + 0.45 * wind) + ph;
    sparkRing.rotation.x = 0.24 + 0.08 * Math.sin(t * 1.6 + ph);
    sparkRing.rotation.z = -0.14 + 0.07 * Math.cos(t * 1.3 - ph);
  }
  const sparks = slot.partLists['sparks'];
  if (sparks) {
    for (let i = 0; i < sparks.length; i++) {
      const sp = sparks[i];
      const pulse = 0.78 + 0.34 * Math.sin(t * 5.2 + ph + i * 1.047);
      sp.scale.setScalar(pulse);
      sp.position.y = Math.sin(t * 3.8 + ph + i * 1.2) * 0.036;
    }
  }

  // Subtle lightning-wing discharge tip crackle
  const tips = slot.partLists['dischargeTips'];
  if (tips) {
    for (let i = 0; i < tips.length; i++) {
      const tip = tips[i];
      const baseScale = i % 2 === 0 ? 1.0 : 0.74;
      const crackle = baseScale * (0.90 + 0.16 * Math.sin(t * 7.5 + ph + i * 1.7));
      tip.scale.setScalar(crackle);
    }
  }

  // Rhythmic storm-arc HDR pulse strictly clamped <= RITUAL_BANNER_MAX_HDR (1.80)
  const arcPulse = 0.84 + 0.16 * Math.sin(t * 4.4 + ph) + 0.06 * Math.sin(t * 11.2 + ph * 2.1);
  const silverPulse = 0.86 + 0.14 * Math.cos(t * 5.6 + ph * 0.8);
  setBannerHDR(
    slot.primaryMat.color,
    slot.primaryRgb[0] * arcPulse,
    slot.primaryRgb[1] * arcPulse,
    slot.primaryRgb[2] * arcPulse,
    RITUAL_BANNER_MAX_HDR,
  );
  setBannerHDR(
    slot.secondaryMat.color,
    slot.secondaryRgb[0] * silverPulse,
    slot.secondaryRgb[1] * silverPulse,
    slot.secondaryRgb[2] * silverPulse,
    RITUAL_BANNER_MAX_HDR,
  );
}

// ============================================================================
// Glacies Frost Banner & Nightlord Eclipse Banner — Sculpted Builders & Animators
// Spliced directly into Section 3 of src/render/ritualBannersView.ts (zero imports).
// ============================================================================

interface GnIcicleAnchor {
  readonly x0: number;
  readonly y0: number;
  readonly z0: number;
  readonly u: number;
  readonly length: number;
  readonly radius: number;
}

const GN_GLACIES_CLOTH_Y_TOP = 2.608;
const GN_GLACIES_CLOTH_LENGTH = 1.82;
const GN_GLACIES_CLOTH_W_TOP = 0.98;
const GN_GLACIES_CLOTH_W_BOT = 0.88;
const GN_GLACIES_CLOTH_Z_OFF = 0.055;

const GN_GLACIES_ICICLE_ANCHORS: readonly GnIcicleAnchor[] = ((): GnIcicleAnchor[] => {
  const xs = [-0.38, -0.19, 0.0, 0.19, 0.38];
  const lens = [0.19, 0.22, 0.26, 0.22, 0.19];
  const rads = [0.025, 0.029, 0.034, 0.029, 0.025];
  const halfBot = GN_GLACIES_CLOTH_W_BOT * 0.5;
  const sinDrape = Math.sin(Math.PI * 0.85) * 0.035;
  const out: GnIcicleAnchor[] = [];
  for (let i = 0; i < xs.length; i++) {
    const x0 = xs[i];
    const sx = x0 / halfBot;
    const u = (sx + 1) * 0.5;
    const absX = Math.abs(sx);
    const hemMul = 1.04 - 0.26 * Math.pow(absX, 1.15) + 0.04 * Math.cos(absX * Math.PI * 3);
    const y0 = GN_GLACIES_CLOTH_Y_TOP - GN_GLACIES_CLOTH_LENGTH * hemMul;
    const z0 = GN_GLACIES_CLOTH_Z_OFF + sinDrape + (1 - absX * absX) * 0.018;
    out.push({ x0, y0, z0, u, length: lens[i], radius: rads[i] });
  }
  return out;
})();

const GN_GLACIES_CLASP_XS: readonly number[] = [-0.42, -0.21, 0.0, 0.21, 0.42];
const GN_NIGHTLORD_RING_XS: readonly number[] = [-0.44, -0.22, 0.0, 0.22, 0.44];

/**
 * Builds a slanted beveled sapphire crystal buttress resting strictly flat at `y = 0.000`
 * and angling inward toward the pedestal core without any X/Z tilt that could dip below ground.
 */
function gnBuildCrystalButtressGeo(
  rOuter: number,
  rInner: number,
  height: number,
  halfW: number,
  baseHex: number,
  rimHex: number,
  bakeColor = true,
): THREE.BufferGeometry {
  const rings: LoftRing[] = [
    { y: 0.000, rx: halfW * 1.15, rz: halfW * 1.35, zOff: rOuter, frontCrest: halfW * 0.55 },
    { y: height * 0.16, rx: halfW * 1.08, rz: halfW * 1.24, zOff: lerp(rOuter, rInner, 0.14), frontCrest: halfW * 0.62 },
    { y: height * 0.44, rx: halfW * 0.92, rz: halfW * 1.05, zOff: lerp(rOuter, rInner, 0.44), frontCrest: halfW * 0.54 },
    { y: height * 0.74, rx: halfW * 0.68, rz: halfW * 0.78, zOff: lerp(rOuter, rInner, 0.74), frontCrest: halfW * 0.42 },
    { y: height * 0.92, rx: halfW * 0.34, rz: halfW * 0.38, zOff: lerp(rOuter, rInner, 0.92), frontCrest: halfW * 0.18 },
    { y: height, rx: 0.008, rz: 0.008, zOff: rInner },
  ];
  return buildBannerLoftGeo(rings, 6, baseHex, rimHex, {
    capTop: true,
    capBottom: true,
    aoStrength: 0.22,
    metallicSpec: 0.64,
    bakeColor,
  });
}

/**
 * Builds a jagged volcanic obsidian claw-buttress whose heel sits strictly flat at `y = 0.000`,
 * flaring outward into an armored dorsal spur before hooking inward into the upper plinth.
 */
function gnBuildObsidianClawButtressGeo(
  rOuter: number,
  rInner: number,
  height: number,
  halfW: number,
  baseHex: number,
  rimHex: number,
): THREE.BufferGeometry {
  const rings: LoftRing[] = [
    { y: 0.000, rx: halfW * 1.22, rz: halfW * 1.42, zOff: rOuter, frontCrest: halfW * 0.52 },
    { y: height * 0.14, rx: halfW * 1.08, rz: halfW * 1.25, zOff: rOuter * 0.98, frontCrest: halfW * 0.68 },
    { y: height * 0.36, rx: halfW * 0.96, rz: halfW * 1.12, zOff: lerp(rOuter, rInner, 0.20), frontCrest: halfW * 0.88 },
    { y: height * 0.58, rx: halfW * 0.82, rz: halfW * 0.94, zOff: lerp(rOuter, rInner, 0.46), frontCrest: halfW * 0.64 },
    { y: height * 0.78, rx: halfW * 0.58, rz: halfW * 0.68, zOff: lerp(rOuter, rInner, 0.76), frontCrest: halfW * 0.36 },
    { y: height * 0.94, rx: halfW * 0.26, rz: halfW * 0.32, zOff: lerp(rOuter, rInner, 0.94), frontCrest: halfW * 0.14 },
    { y: height, rx: 0.008, rz: 0.008, zOff: rInner },
  ];
  return buildBannerLoftGeo(rings, 6, baseHex, rimHex, {
    capTop: true,
    capBottom: true,
    aoStrength: 0.30,
    metallicSpec: 0.52,
  });
}

/**
 * Builds a faceted downward-pointing icicle / crystal pendant rooted at `y = +0.010` and tapering to `-length`.
 */
function gnBuildFacetedIcicleGeo(
  length: number,
  radius: number,
  baseHex: number,
  rimHex: number,
  bakeColor = true,
): THREE.BufferGeometry {
  const rings: LoftRing[] = [
    { y: -length, rx: 0.003, rz: 0.003 },
    { y: -length * 0.62, rx: radius * 0.52, rz: radius * 0.46, frontCrest: radius * 0.24 },
    { y: -length * 0.28, rx: radius * 0.92, rz: radius * 0.82, frontCrest: radius * 0.34, sideFlare: 0.14 },
    { y: -length * 0.10, rx: radius * 1.05, rz: radius * 0.92, frontCrest: radius * 0.28 },
    { y: 0.000, rx: radius * 0.72, rz: radius * 0.64 },
    { y: 0.014, rx: radius * 0.36, rz: radius * 0.36 },
  ];
  return buildBannerLoftGeo(rings, 5, baseHex, rimHex, {
    capTop: true,
    capBottom: true,
    aoStrength: 0.18,
    metallicSpec: 0.72,
    bakeColor,
  });
}

/**
 * Builds a sculpted 6-sided double-pyramid crystal prism centered vertically around `y = 0`.
 */
function gnBuildCryoPrismGeo(
  halfH: number,
  radius: number,
  baseHex: number,
  rimHex: number,
  bakeColor: boolean,
): THREE.BufferGeometry {
  const rings: LoftRing[] = [
    { y: -halfH, rx: 0.004, rz: 0.004 },
    { y: -halfH * 0.42, rx: radius * 0.84, rz: radius * 0.84 },
    { y: 0.0, rx: radius, rz: radius, frontCrest: radius * 0.16, backCrest: radius * 0.16 },
    { y: halfH * 0.42, rx: radius * 0.84, rz: radius * 0.84 },
    { y: halfH, rx: 0.004, rz: 0.004 },
  ];
  return buildBannerLoftGeo(rings, 6, baseHex, rimHex, {
    capTop: true,
    capBottom: true,
    aoStrength: 0.16,
    metallicSpec: 0.74,
    bakeColor,
  });
}

/**
 * Builds a faceted hexagonal ornamental hoop in the XY plane around the origin (used in the cryo-star halo).
 */
function gnBuildFacetedRingGeo(
  majorR: number,
  tubeR: number,
  radialSegs: number,
  tubularSegs: number,
  baseHex?: number,
  rimHex?: number,
): THREE.BufferGeometry {
  const raw = new THREE.TorusGeometry(majorR, tubeR, radialSegs, tubularSegs);
  const geo = raw.toNonIndexed();
  raw.dispose();
  geo.computeVertexNormals();
  if (baseHex !== undefined && rimHex !== undefined) {
    return bakeBannerSculptedGeo(geo, baseHex, rimHex, {
      aoStrength: 0.20,
      metallicSpec: 0.64,
    });
  }
  return geo;
}

/**
 * Evaluates crossbar vertical arch height at horizontal offset `x` matching `buildBannerCrossbarGeo`.
 */
function gnCrossbarArchY(x: number, halfSpan: number, yCenter: number, archLift: number): number {
  const u = clamp(Math.abs(x) / Math.max(0.01, halfSpan), 0, 1);
  return yCenter + archLift * (0.72 * Math.pow(u, 1.35));
}

/**
 * Builds a wide sweeping beveled lunar-crescent iron horn for the Nightlord finial (`x < 0`,
 * mirrored with `scale.x = -1` for `+X`). Sweeps wide to `x = -0.278m` around the singularity
 * before curving cleanly up to a razor lunar tip at `y = 0.598m` with generous halo clearance.
 */
function gnBuildCrescentHornGeo(baseHex: number, rimHex: number): THREE.BufferGeometry {
  // Stations in crestPivot local space: [x, y, rInPlane, rOutPlane]
  const stations: ReadonlyArray<readonly [number, number, number, number]> = [
    [-0.078, 0.010, 0.044, 0.036],
    [-0.168, 0.058, 0.042, 0.034],
    [-0.242, 0.150, 0.038, 0.030],
    [-0.278, 0.285, 0.032, 0.026],
    [-0.268, 0.425, 0.024, 0.020],
    [-0.218, 0.535, 0.015, 0.013],
    [-0.172, 0.576, 0.008, 0.007],
  ];
  const sides = 6;
  const pos: number[] = [];
  const idx: number[] = [];

  for (let i = 0; i < stations.length; i++) {
    const [cx, cy, rIn, rOut] = stations[i];
    const prev = stations[Math.max(0, i - 1)];
    const next = stations[Math.min(stations.length - 1, i + 1)];
    const tx = next[0] - prev[0];
    const ty = next[1] - prev[1];
    const tLen = Math.hypot(tx, ty) || 1;
    // In-plane outward normal perpendicular to XY tangent
    const nx = ty / tLen;
    const ny = -tx / tLen;

    for (let s = 0; s < sides; s++) {
      const a = (s / sides) * TAU;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      // Slight razor crease along inner/outer crescent edges (ca = ±1)
      const edgeFlare = 1 + 0.18 * Math.pow(Math.abs(ca), 3);
      pos.push(
        cx + nx * ca * rIn * edgeFlare,
        cy + ny * ca * rIn * edgeFlare,
        sa * rOut,
      );
    }
  }

  for (let i = 0; i < stations.length - 1; i++) {
    const a = i * sides;
    const b = (i + 1) * sides;
    for (let s = 0; s < sides; s++) {
      const sn = (s + 1) % sides;
      idx.push(a + s, b + s, a + sn, a + sn, b + s, b + sn);
    }
  }

  // Cap base and razor lunar tip
  const baseCenter = pos.length / 3;
  pos.push(stations[0][0], stations[0][1], 0);
  for (let s = 0; s < sides; s++) {
    const sn = (s + 1) % sides;
    idx.push(baseCenter, sn, s);
  }
  const tipCenter = pos.length / 3;
  pos.push(-0.145, 0.598, 0);
  const lastRow = (stations.length - 1) * sides;
  for (let s = 0; s < sides; s++) {
    const sn = (s + 1) % sides;
    idx.push(tipCenter, lastRow + s, lastRow + sn);
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  indexed.setIndex(idx);
  const geo = indexed.toNonIndexed();
  indexed.dispose();
  geo.computeVertexNormals();
  return bakeBannerSculptedGeo(geo, baseHex, rimHex, {
    aoStrength: 0.24,
    metallicSpec: 0.66,
  });
}

// ============================================================================
// Glacies Frost Banner (`glacies_frost_banner`, target height ~3.45m, minY=0)
// ============================================================================

function buildGlaciesBannerSlot(ctx: RitualBannerBuildCtx): void {
  const { root, shadedMat, primaryMat, secondaryMat, darkCoreMat, clothMat, trackGeo, parts, partLists } = ctx;

  // Palette constants (sRGB hex, decoded linearly by bakeBannerSculptedGeo)
  const STONE_BASE = 0x32465a;
  const STONE_RIM = 0x90cce8;
  const IRON_BASE = 0x26384c;
  const IRON_RIM = 0x9ed8f8;
  const SILVER_BASE = 0x6284a4;
  const SILVER_RIM = 0xd2f2ff;
  const CRYSTAL_BASE = 0x246a9c;
  const CRYSTAL_RIM = 0xb4eeff;

  // 1. Carved Hexagonal Frost-Stone & Glacial Plinth (y = 0.000..0.42)
  const plinthGeo = trackGeo(buildBannerLoftGeo(
    [
      { y: 0.000, rx: 0.37, rz: 0.37 },
      { y: 0.068, rx: 0.365, rz: 0.365 },
      { y: 0.092, rx: 0.315, rz: 0.315 },
      { y: 0.172, rx: 0.295, rz: 0.295 },
      { y: 0.198, rx: 0.245, rz: 0.245 },
      { y: 0.290, rx: 0.215, rz: 0.215 },
      { y: 0.318, rx: 0.162, rz: 0.162 },
      { y: 0.382, rx: 0.140, rz: 0.140 },
      { y: 0.420, rx: 0.102, rz: 0.102 },
    ],
    6,
    STONE_BASE,
    STONE_RIM,
    { aoStrength: 0.30, metallicSpec: 0.38 },
  ));
  const glaciesPlinth = new THREE.Mesh(plinthGeo, shadedMat);
  glaciesPlinth.name = 'bannerPlinth';
  root.add(glaciesPlinth);

  // Frost-iron hexagonal socket collar & glowing sapphire plinth step inlay
  const plinthCrownGeo = trackGeo(buildBannerLoftGeo(
    [
      { y: 0.295, rx: 0.218, rz: 0.218 },
      { y: 0.326, rx: 0.175, rz: 0.175, sideFlare: 0.10 },
      { y: 0.378, rx: 0.148, rz: 0.148 },
      { y: 0.404, rx: 0.114, rz: 0.114 },
    ],
    6,
    IRON_BASE,
    IRON_RIM,
    { aoStrength: 0.24, metallicSpec: 0.60 },
  ));
  root.add(new THREE.Mesh(plinthCrownGeo, shadedMat));

  const plinthRuneBandGeo = trackGeo(buildBannerLoftGeo(
    [
      { y: 0.174, rx: 0.294, rz: 0.294 },
      { y: 0.186, rx: 0.298, rz: 0.298 },
      { y: 0.198, rx: 0.252, rz: 0.252 },
    ],
    6,
    CRYSTAL_BASE,
    CRYSTAL_RIM,
    { bakeColor: false, capTop: false, capBottom: false },
  ));
  root.add(new THREE.Mesh(plinthRuneBandGeo, primaryMat));

  // 4 Angled Beveled Sapphire Crystal Buttresses resting strictly at y = 0.000
  const crystalButtressGeo = trackGeo(
    gnBuildCrystalButtressGeo(0.355, 0.155, 0.355, 0.068, CRYSTAL_BASE, CRYSTAL_RIM, true),
  );
  const clampButtressGeo = trackGeo(
    gnBuildCrystalButtressGeo(0.385, 0.275, 0.165, 0.056, IRON_BASE, IRON_RIM, true),
  );
  const crystalVeinGeo = trackGeo(buildBannerLoftGeo(
    [
      { y: 0.036, rx: 0.016, rz: 0.018, zOff: 0.372 },
      { y: 0.195, rx: 0.014, rz: 0.016, zOff: 0.278 },
      { y: 0.315, rx: 0.008, rz: 0.010, zOff: 0.198 },
    ],
    4,
    CRYSTAL_BASE,
    CRYSTAL_RIM,
    { bakeColor: false },
  ));
  for (let i = 0; i < 4; i++) {
    const ang = (i * Math.PI) * 0.5 + Math.PI * 0.25;
    const buttressGrp = new THREE.Group();
    buttressGrp.rotation.y = ang;
    buttressGrp.add(new THREE.Mesh(crystalButtressGeo, shadedMat));
    buttressGrp.add(new THREE.Mesh(clampButtressGeo, shadedMat));
    buttressGrp.add(new THREE.Mesh(crystalVeinGeo, primaryMat));
    root.add(buttressGrp);
  }

  // 2. Carved Frost-Iron & Pale-Sapphire Spire Shaft (y = 0.38..2.94)
  const shaftGeo = trackGeo(buildBannerLoftGeo(
    [
      { y: 0.380, rx: 0.072, rz: 0.072 },
      { y: 0.520, rx: 0.058, rz: 0.058 },
      { y: 0.560, rx: 0.068, rz: 0.068 },
      { y: 0.610, rx: 0.056, rz: 0.056 },
      { y: 1.140, rx: 0.053, rz: 0.053 },
      { y: 1.185, rx: 0.066, rz: 0.066 },
      { y: 1.235, rx: 0.051, rz: 0.051 },
      { y: 1.780, rx: 0.049, rz: 0.049 },
      { y: 1.825, rx: 0.062, rz: 0.062 },
      { y: 1.875, rx: 0.047, rz: 0.047 },
      { y: 2.400, rx: 0.046, rz: 0.046 },
      { y: 2.445, rx: 0.064, rz: 0.064 },
      { y: 2.500, rx: 0.050, rz: 0.050 },
      { y: 2.620, rx: 0.072, rz: 0.072, frontCrest: 0.018, backCrest: 0.018 },
      { y: 2.740, rx: 0.052, rz: 0.052 },
      { y: 2.860, rx: 0.064, rz: 0.064 },
      { y: 2.940, rx: 0.050, rz: 0.050 },
    ],
    6,
    IRON_BASE,
    IRON_RIM,
    { aoStrength: 0.24, metallicSpec: 0.62 },
  ));
  root.add(new THREE.Mesh(shaftGeo, shadedMat));

  // Pale-sapphire crystalline frost inlay collars along shaft
  const inlayYs = [0.56, 1.185, 1.825, 2.445, 2.86];
  const inlayRs = [0.070, 0.068, 0.064, 0.066, 0.066];
  for (let i = 0; i < inlayYs.length; i++) {
    const iy = inlayYs[i];
    const ir = inlayRs[i];
    const bandGeo = trackGeo(buildBannerLoftGeo(
      [
        { y: iy - 0.022, rx: ir * 0.94, rz: ir * 0.94 },
        { y: iy, rx: ir * 1.05, rz: ir * 1.05 },
        { y: iy + 0.022, rx: ir * 0.94, rz: ir * 0.94 },
      ],
      6,
      CRYSTAL_BASE,
      CRYSTAL_RIM,
      { bakeColor: false, capTop: false, capBottom: false },
    ));
    root.add(new THREE.Mesh(bandGeo, i === inlayYs.length - 1 ? secondaryMat : primaryMat));
  }

  // Sculpted diamond frost escutcheon shielding the crossbar junction (front & back)
  const escutcheonGeo = trackGeo(gnBuildCryoPrismGeo(0.145, 0.088, SILVER_BASE, SILVER_RIM, true));
  const escutcheonCoreGeo = trackGeo(gnBuildCryoPrismGeo(0.082, 0.044, CRYSTAL_BASE, CRYSTAL_RIM, false));
  for (let side = -1; side <= 1; side += 2) {
    const shield = new THREE.Mesh(escutcheonGeo, shadedMat);
    shield.position.set(0, 2.62, side * 0.052);
    shield.scale.set(0.95, 1.0, 0.36);
    root.add(shield);

    const gem = new THREE.Mesh(escutcheonCoreGeo, primaryMat);
    gem.position.set(0, 2.62, side * 0.072);
    gem.scale.set(0.85, 1.0, 0.32);
    root.add(gem);
  }

  // 3. Frost-Iron Crossbar (y = 2.62, halfSpan = 0.62) + Sapphire Finials + 5 Clasps + 2 Ice-Chimes
  const crossbarGeo = trackGeo(buildBannerCrossbarGeo(0.62, 0.052, 0.032, 2.62, 6, {
    archLift: 0.032,
    baseHex: IRON_BASE,
    rimHex: IRON_RIM,
    metallicSpec: 0.66,
  }));
  root.add(new THREE.Mesh(crossbarGeo, shadedMat));

  // Faceted sapphire crystal finials tipping the left & right crossbar ends
  const endCrystalGeo = trackGeo(buildBannerBladeGeo(0.20, 0.048, 0.038, {
    shoulderU: 0.26,
    shade: { baseHex: CRYSTAL_BASE, rimHex: CRYSTAL_RIM, metallicSpec: 0.74 },
  }));
  const endCrystalCoreGeo = trackGeo(buildBannerBladeGeo(0.14, 0.022, 0.024, {
    shoulderU: 0.28,
  }));
  const endCollarGeo = trackGeo(buildBannerLoftGeo(
    [
      { y: 0.00, rx: 0.042, rz: 0.042 },
      { y: 0.04, rx: 0.056, rz: 0.056 },
      { y: 0.08, rx: 0.040, rz: 0.040 },
    ],
    6,
    SILVER_BASE,
    SILVER_RIM,
    { aoStrength: 0.20, metallicSpec: 0.68 },
  ));
  for (let side = -1; side <= 1; side += 2) {
    const tipGrp = new THREE.Group();
    tipGrp.position.set(side * 0.64, 2.642, 0);
    tipGrp.rotation.z = -side * Math.PI * 0.5;
    tipGrp.add(new THREE.Mesh(endCollarGeo, shadedMat));
    const blade = new THREE.Mesh(endCrystalGeo, shadedMat);
    blade.position.y = 0.045;
    tipGrp.add(blade);
    const core = new THREE.Mesh(endCrystalCoreGeo, secondaryMat);
    core.position.y = 0.065;
    tipGrp.add(core);
    root.add(tipGrp);
  }

  // 5 Frost-iron clasp loops gripping the banner top edge (proud tabs sit cleanly in front of cloth)
  const claspRingGeo = trackGeo(gnBuildFacetedRingGeo(0.054, 0.013, 6, 8, SILVER_BASE, SILVER_RIM));
  claspRingGeo.rotateY(Math.PI * 0.5);
  const claspTongueGeo = trackGeo(buildBannerBladeGeo(0.082, 0.024, 0.014, {
    shoulderU: 0.30,
    shade: { baseHex: IRON_BASE, rimHex: SILVER_RIM, metallicSpec: 0.68 },
  }));
  for (let i = 0; i < GN_GLACIES_CLASP_XS.length; i++) {
    const cx = GN_GLACIES_CLASP_XS[i];
    const cy = gnCrossbarArchY(cx, 0.62, 2.62, 0.032);
    const ringMesh = new THREE.Mesh(claspRingGeo, shadedMat);
    ringMesh.position.set(cx, cy - 0.004, 0.014);
    root.add(ringMesh);

    const tongue = new THREE.Mesh(claspTongueGeo, shadedMat);
    tongue.position.set(cx, cy - 0.012, 0.067);
    tongue.rotation.x = Math.PI;
    root.add(tongue);
  }

  // 2 Hanging Faceted Ice-Chime Pendulums at x = +-0.60, y = 2.60
  const chimeCordGeo = trackGeo(buildBannerLoftGeo(
    [
      { y: -0.15, rx: 0.008, rz: 0.008 },
      { y: -0.08, rx: 0.011, rz: 0.011 },
      { y: 0.00, rx: 0.014, rz: 0.014 },
    ],
    5,
    SILVER_BASE,
    SILVER_RIM,
    { aoStrength: 0.20, metallicSpec: 0.66 },
  ));
  const chimeBellGeo = trackGeo(buildBannerLoftGeo(
    [
      { y: -0.21, rx: 0.048, rz: 0.048 },
      { y: -0.175, rx: 0.036, rz: 0.036 },
      { y: -0.145, rx: 0.018, rz: 0.018 },
    ],
    6,
    IRON_BASE,
    IRON_RIM,
    { aoStrength: 0.22, metallicSpec: 0.66 },
  ));
  const chimePrismGeo = trackGeo(gnBuildFacetedIcicleGeo(0.32, 0.038, CRYSTAL_BASE, CRYSTAL_RIM, true));
  const chimeInnerGeo = trackGeo(gnBuildFacetedIcicleGeo(0.24, 0.020, CRYSTAL_BASE, CRYSTAL_RIM, false));
  const chimeSpurGeo = trackGeo(gnBuildFacetedIcicleGeo(0.14, 0.016, SILVER_BASE, SILVER_RIM, true));

  const chimeList: THREE.Object3D[] = [];
  for (let side = -1; side <= 1; side += 2) {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.60, 2.60, 0.0);
    pivot.add(new THREE.Mesh(chimeCordGeo, shadedMat));
    pivot.add(new THREE.Mesh(chimeBellGeo, shadedMat));

    const mainShard = new THREE.Mesh(chimePrismGeo, shadedMat);
    mainShard.position.y = -0.195;
    pivot.add(mainShard);

    const innerShard = new THREE.Mesh(chimeInnerGeo, secondaryMat);
    innerShard.position.y = -0.21;
    pivot.add(innerShard);

    for (let s = -1; s <= 1; s += 2) {
      const spur = new THREE.Mesh(chimeSpurGeo, shadedMat);
      spur.position.set(s * 0.034, -0.20, 0);
      spur.rotation.z = s * 0.14;
      pivot.add(spur);
    }

    pivot.name = side < 0 ? 'glaciesChime_0' : 'glaciesChime_1';
    root.add(pivot);
    chimeList.push(pivot);
  }
  partLists.glaciesChimes = chimeList;

  // 4. Faceted Cryo-Star Finial (y = 2.90..3.48)
  const cradleGeo = trackGeo(buildBannerLoftGeo(
    [
      { y: 2.89, rx: 0.056, rz: 0.056 },
      { y: 2.94, rx: 0.088, rz: 0.082, sideFlare: 0.18 },
      { y: 2.99, rx: 0.104, rz: 0.072, sideFlare: 0.24 },
      { y: 3.03, rx: 0.062, rz: 0.050 },
    ],
    6,
    IRON_BASE,
    IRON_RIM,
    { aoStrength: 0.22, metallicSpec: 0.66 },
  ));
  root.add(new THREE.Mesh(cradleGeo, shadedMat));

  const starCenterY = 3.21;
  const cryoCrest = new THREE.Group();
  cryoCrest.position.set(0, starCenterY, 0);
  root.add(cryoCrest);
  parts.glaciesCrest = cryoCrest;

  // 6 primary beveled cryo-star spokes (top spire reaches y = 3.21 + 0.265 = 3.475m!)
  const topSpokeGeo = trackGeo(buildBannerBladeGeo(0.265, 0.044, 0.030, {
    shoulderU: 0.26,
    shade: { baseHex: SILVER_BASE, rimHex: SILVER_RIM, metallicSpec: 0.72 },
  }));
  const diagSpokeGeo = trackGeo(buildBannerBladeGeo(0.220, 0.038, 0.026, {
    shoulderU: 0.28,
    shade: { baseHex: IRON_BASE, rimHex: CRYSTAL_RIM, metallicSpec: 0.68 },
  }));
  const subRayGeo = trackGeo(buildBannerBladeGeo(0.148, 0.026, 0.020, {
    shoulderU: 0.30,
    shade: { baseHex: CRYSTAL_BASE, rimHex: CRYSTAL_RIM, metallicSpec: 0.74 },
  }));
  const subRayGlowGeo = trackGeo(buildBannerBladeGeo(0.108, 0.013, 0.018, {
    shoulderU: 0.32,
  }));

  for (let i = 0; i < 6; i++) {
    const ang = (i / 6) * TAU;
    const isVertical = i === 0 || i === 3;
    const spoke = new THREE.Mesh(isVertical ? topSpokeGeo : diagSpokeGeo, shadedMat);
    spoke.rotation.z = ang;
    if (i === 3) spoke.scale.set(0.95, 0.84, 0.95); // Bottom tang seats cleanly in cradle
    cryoCrest.add(spoke);

    // 6 interstitial pale-sapphire frost crystal rays between main spokes
    const subAng = ang + Math.PI / 6;
    const subRay = new THREE.Mesh(subRayGeo, shadedMat);
    subRay.rotation.z = subAng;
    cryoCrest.add(subRay);

    const subGlow = new THREE.Mesh(subRayGlowGeo, primaryMat);
    subGlow.rotation.z = subAng;
    cryoCrest.add(subGlow);
  }

  // Hexagonal beveled frost-iron halo uniting the 6 cryo-star spokes
  const hexHaloGeo = trackGeo(gnBuildFacetedRingGeo(0.132, 0.015, 6, 6, IRON_BASE, SILVER_RIM));
  cryoCrest.add(new THREE.Mesh(hexHaloGeo, shadedMat));

  // Inner slowly rotating cryo-ring & central faceted ice octahedron/prism
  const innerCryoRingGeo = trackGeo(gnBuildFacetedRingGeo(0.092, 0.0085, 5, 6));
  const innerCryoRing = new THREE.Mesh(innerCryoRingGeo, primaryMat);
  cryoCrest.add(innerCryoRing);
  parts.glaciesInnerRing = innerCryoRing;

  const cryoCoreGrp = new THREE.Group();
  const coreCrystalGeo = trackGeo(gnBuildCryoPrismGeo(0.088, 0.058, CRYSTAL_BASE, CRYSTAL_RIM, false));
  cryoCoreGrp.add(new THREE.Mesh(coreCrystalGeo, secondaryMat));
  const coreDarkHeartGeo = trackGeo(new THREE.OctahedronGeometry(0.032, 0));
  cryoCoreGrp.add(new THREE.Mesh(coreDarkHeartGeo, darkCoreMat));
  cryoCrest.add(cryoCoreGrp);
  parts.glaciesCore = cryoCoreGrp;

  // 5. Angular Crystalline Ice-Blue Heraldic Cloth + 5 Weighted Icicle Tips
  const clothGeo = trackGeo(buildBannerClothGeo({
    cut: 'angular_chevron',
    widthTop: GN_GLACIES_CLOTH_W_TOP,
    widthBottom: GN_GLACIES_CLOTH_W_BOT,
    length: GN_GLACIES_CLOTH_LENGTH,
    yTop: GN_GLACIES_CLOTH_Y_TOP,
    zOffset: GN_GLACIES_CLOTH_Z_OFF,
    topArch: 0.032,
    crossbarHalfSpan: 0.62,
  }));
  const glaciesCloth = new THREE.Mesh(clothGeo, clothMat);
  glaciesCloth.name = 'bannerCloth';
  root.add(glaciesCloth);

  const stitchBeadGeo = trackGeo(gnBuildCryoPrismGeo(0.018, 0.018, SILVER_BASE, SILVER_RIM, true));
  const icicleList: THREE.Object3D[] = [];
  for (let i = 0; i < GN_GLACIES_ICICLE_ANCHORS.length; i++) {
    const anc = GN_GLACIES_ICICLE_ANCHORS[i];
    const icicleGrp = new THREE.Group();
    icicleGrp.name = `glaciesIcicle_${i}`;
    icicleGrp.position.set(anc.x0, anc.y0, anc.z0);

    const bead = new THREE.Mesh(stitchBeadGeo, shadedMat);
    icicleGrp.add(bead);

    const shardGeo = trackGeo(
      gnBuildFacetedIcicleGeo(anc.length, anc.radius, CRYSTAL_BASE, CRYSTAL_RIM, true),
    );
    icicleGrp.add(new THREE.Mesh(shardGeo, shadedMat));

    const glowSpineGeo = trackGeo(
      gnBuildFacetedIcicleGeo(anc.length * 0.72, anc.radius * 0.48, CRYSTAL_BASE, CRYSTAL_RIM, false),
    );
    const glowSpine = new THREE.Mesh(glowSpineGeo, i === 2 ? secondaryMat : primaryMat);
    glowSpine.position.y = -0.012;
    icicleGrp.add(glowSpine);

    root.add(icicleGrp);
    icicleList.push(icicleGrp);
  }
  partLists.glaciesIcicles = icicleList;
}

function animateGlaciesBanner(slot: RitualBannerSlot, t: number): void {
  const wind = slot.windStrength;
  const phase = slot.phaseOffset;

  // 1. Soft crystalline HDR pulse strictly clamped <= RITUAL_BANNER_MAX_HDR (1.80)
  const pulseP = 0.85 + 0.15 * Math.sin(t * 2.15 + phase);
  const pulseS = 0.87 + 0.13 * Math.cos(t * 2.85 + phase * 1.35);
  setBannerHDR(
    slot.primaryMat.color,
    slot.primaryRgb[0] * pulseP,
    slot.primaryRgb[1] * pulseP,
    slot.primaryRgb[2] * pulseP,
    RITUAL_BANNER_MAX_HDR,
  );
  setBannerHDR(
    slot.secondaryMat.color,
    slot.secondaryRgb[0] * pulseS,
    slot.secondaryRgb[1] * pulseS,
    slot.secondaryRgb[2] * pulseS,
    RITUAL_BANNER_MAX_HDR,
  );

  // 2. Central rotating faceted cryo-star prism & inner frost halo
  const core = slot.parts.glaciesCore;
  if (core) {
    core.rotation.y = t * 1.15 + phase;
    core.rotation.z = Math.sin(t * 1.6 + phase) * 0.12;
    const sc = 0.96 + 0.05 * Math.sin(t * 2.6 + phase);
    core.scale.setScalar(sc);
  }
  const innerRing = slot.parts.glaciesInnerRing;
  if (innerRing) {
    innerRing.rotation.z = -t * 0.55 + phase;
    innerRing.rotation.y = Math.sin(t * 0.95 + phase) * 0.35;
  }
  const crest = slot.parts.glaciesCrest;
  if (crest) {
    crest.rotation.z = Math.sin(t * 1.9 + phase) * 0.012 * clamp(wind, 0.2, 2.0);
  }

  // 3. Hanging ice-chime pendulums swaying forward in +Z wind (negative X rotation) with harmonic twist
  const chimes = slot.partLists.glaciesChimes;
  if (chimes) {
    const wAmp = clamp(wind, 0.15, 2.2);
    for (let i = 0; i < chimes.length; i++) {
      const ch = chimes[i];
      const sign = i === 0 ? -1 : 1;
      const ph = phase + i * 1.75;
      ch.rotation.x =
        -(0.115 + 0.08 * Math.sin(t * (2.4 + 0.55 * wAmp) + ph) + 0.025 * Math.cos(t * 4.1 - ph)) * wAmp;
      ch.rotation.z =
        (sign * 0.04 + 0.11 * Math.cos(t * (1.85 + 0.4 * wAmp) + ph * 0.8)) * wAmp;
      ch.rotation.y = Math.sin(t * 1.45 + ph) * 0.32;
    }
  }

  // 4. 5 weighted hem icicles tracking the exact cloth vertex-shader billow wave at v = 1.0
  const icicles = slot.partLists.glaciesIcicles;
  if (icicles) {
    const wAmpWind = clamp(wind, 0.15, 2.2);
    const wSpeedWind = clamp(wind, 0.2, 2.0);
    const wPushWind = clamp(wind, 0.2, 1.8);
    const amp = 0.21 * wAmpWind;
    const wt = t * (2.6 + 0.9 * wSpeedWind) + phase;
    const dx = Math.sin(5.2 - wt * 0.92) * 0.048 * wPushWind;
    const zPush = 0.022 + 0.075 * wPushWind;

    const count = Math.min(icicles.length, GN_GLACIES_ICICLE_ANCHORS.length);
    for (let i = 0; i < count; i++) {
      const icicle = icicles[i];
      const anc = GN_GLACIES_ICICLE_ANCHORS[i];
      const ph1 = 7.8 - wt + anc.u * 2.1;
      const ph2 = 14.5 - wt * 1.45 - anc.u * 3.8;
      const w1 = Math.sin(ph1);
      const w2 = Math.cos(ph2) * 0.36;
      const w3 = Math.sin(anc.u * 6.2 + 4.2 - wt * 0.85) * 0.22;
      const waveNorm = (w1 + w2 + w3) / 1.58;
      const billow = (0.64 + 0.60 * waveNorm) * amp;
      const zWorld = Math.max(anc.z0 + billow + zPush, 0.072);
      const dy = billow * 0.14;

      const dwDy = (7.8 * Math.cos(ph1) - 14.5 * 0.36 * Math.sin(ph2)) * (0.60 / 1.58) * amp;
      const dwDx = (2.1 * Math.cos(ph1) + 3.8 * 0.36 * Math.sin(ph2)) * (0.60 / 1.58) * amp;

      icicle.position.set(anc.x0 + dx, anc.y0 + dy, zWorld);
      icicle.rotation.x = clamp(-dwDy * 0.12 - billow * 0.95, -0.50, 0.50);
      icicle.rotation.z = clamp(dwDx * 0.30 + dx * 2.2, -0.34, 0.34);
      icicle.rotation.y = Math.sin(wt * 0.65 + i * 1.25) * 0.20;
    }
  }
}

// ============================================================================
// Nightlord Eclipse Banner (`nightlord_eclipse_banner`, target height ~3.62m, minY=0)
// ============================================================================

function buildNightlordBannerSlot(ctx: RitualBannerBuildCtx): void {
  const { root, shadedMat, primaryMat, secondaryMat, darkCoreMat, clothMat, trackGeo, parts, partLists } = ctx;

  // Palette constants (sRGB hex, decoded linearly by bakeBannerSculptedGeo)
  const OBSIDIAN_BASE = 0x16111f;
  const OBSIDIAN_RIM = 0x825cb0;
  const DARK_IRON_BASE = 0x221b2d;
  const DARK_IRON_RIM = 0x9b74c8;
  const GOLD_BASE = 0x9e7730;
  const GOLD_RIM = 0xf4cf72;
  const AMETHYST_BASE = 0x62268e;
  const AMETHYST_RIM = 0xdc94ff;

  // 1. Sundered Obsidian & Tarnished-Gold Plinth (y = 0.000..0.44)
  const plinthGeo = trackGeo(buildBannerLoftGeo(
    [
      { y: 0.000, rx: 0.39, rz: 0.39 },
      { y: 0.068, rx: 0.38, rz: 0.38 },
      { y: 0.096, rx: 0.33, rz: 0.33 },
      { y: 0.185, rx: 0.30, rz: 0.30 },
      { y: 0.214, rx: 0.248, rz: 0.248 },
      { y: 0.315, rx: 0.212, rz: 0.212 },
      { y: 0.346, rx: 0.158, rz: 0.158 },
      { y: 0.410, rx: 0.136, rz: 0.136 },
      { y: 0.440, rx: 0.096, rz: 0.096 },
    ],
    8,
    OBSIDIAN_BASE,
    OBSIDIAN_RIM,
    { aoStrength: 0.32, metallicSpec: 0.46 },
  ));
  const nightlordPlinth = new THREE.Mesh(plinthGeo, shadedMat);
  nightlordPlinth.name = 'bannerPlinth';
  root.add(nightlordPlinth);

  // Tarnished-gold upper eclipse collar molding on plinth
  const plinthGoldGeo = trackGeo(buildBannerLoftGeo(
    [
      { y: 0.316, rx: 0.216, rz: 0.216 },
      { y: 0.346, rx: 0.172, rz: 0.172, sideFlare: 0.08 },
      { y: 0.382, rx: 0.150, rz: 0.150 },
      { y: 0.408, rx: 0.126, rz: 0.126 },
    ],
    8,
    GOLD_BASE,
    GOLD_RIM,
    { aoStrength: 0.22, metallicSpec: 0.72 },
  ));
  root.add(new THREE.Mesh(plinthGoldGeo, shadedMat));

  // Subtle amethyst fissure ring (open top/bottom so no flat shelf protrudes) + 4 narrow recessed fissure seams
  const fissureRingGeo = trackGeo(buildBannerLoftGeo(
    [
      { y: 0.186, rx: 0.298, rz: 0.298 },
      { y: 0.198, rx: 0.303, rz: 0.303 },
      { y: 0.210, rx: 0.262, rz: 0.262 },
    ],
    8,
    AMETHYST_BASE,
    AMETHYST_RIM,
    { bakeColor: false, capTop: false, capBottom: false },
  ));
  root.add(new THREE.Mesh(fissureRingGeo, primaryMat));

  const fissureVeinGeo = trackGeo(buildBannerLoftGeo(
    [
      { y: 0.042, rx: 0.0055, rz: 0.006, zOff: 0.382 },
      { y: 0.096, rx: 0.0060, rz: 0.006, zOff: 0.329 },
      { y: 0.185, rx: 0.0060, rz: 0.006, zOff: 0.299 },
      { y: 0.214, rx: 0.0055, rz: 0.006, zOff: 0.247 },
      { y: 0.295, rx: 0.0045, rz: 0.005, zOff: 0.218 },
    ],
    4,
    AMETHYST_BASE,
    AMETHYST_RIM,
    { bakeColor: false, capTop: false, capBottom: false },
  ));
  for (let i = 0; i < 4; i++) {
    const seam = new THREE.Mesh(fissureVeinGeo, primaryMat);
    seam.rotation.y = (i * Math.PI) * 0.5;
    root.add(seam);
  }

  // 4 Jagged Obsidian-Gold Claw-Buttresses seated strictly flush at y = 0.000
  const clawButtressGeo = trackGeo(
    gnBuildObsidianClawButtressGeo(0.385, 0.160, 0.385, 0.068, DARK_IRON_BASE, DARK_IRON_RIM),
  );
  const clawGoldSpineGeo = trackGeo(buildBannerLoftGeo(
    [
      { y: 0.035, rx: 0.018, rz: 0.022, zOff: 0.425 },
      { y: 0.145, rx: 0.022, rz: 0.026, zOff: 0.405 },
      { y: 0.255, rx: 0.018, rz: 0.020, zOff: 0.315 },
      { y: 0.355, rx: 0.008, rz: 0.010, zOff: 0.205 },
    ],
    4,
    GOLD_BASE,
    GOLD_RIM,
    { aoStrength: 0.20, metallicSpec: 0.74 },
  ));
  for (let i = 0; i < 4; i++) {
    const clawGrp = new THREE.Group();
    clawGrp.rotation.y = (i * Math.PI) * 0.5 + Math.PI * 0.25;
    clawGrp.add(new THREE.Mesh(clawButtressGeo, shadedMat));
    clawGrp.add(new THREE.Mesh(clawGoldSpineGeo, shadedMat));
    root.add(clawGrp);
  }

  // 2. Fluted Obsidian-Iron War Shaft (y = 0.40..3.04) with Tarnished-Gold & Void Rings
  const shaftGeo = trackGeo(buildBannerLoftGeo(
    [
      { y: 0.400, rx: 0.070, rz: 0.070 },
      { y: 0.580, rx: 0.058, rz: 0.058 },
      { y: 1.200, rx: 0.054, rz: 0.054 },
      { y: 1.840, rx: 0.050, rz: 0.050 },
      { y: 2.460, rx: 0.048, rz: 0.048 },
      { y: 2.720, rx: 0.076, rz: 0.076, frontCrest: 0.020, backCrest: 0.020 },
      { y: 2.860, rx: 0.054, rz: 0.054 },
      { y: 3.040, rx: 0.052, rz: 0.052 },
    ],
    8,
    DARK_IRON_BASE,
    DARK_IRON_RIM,
    { aoStrength: 0.28, metallicSpec: 0.56 },
  ));
  root.add(new THREE.Mesh(shaftGeo, shadedMat));

  // Alternating Tarnished-Gold Eclipse Collars + Pitch-Ink Void Rings + Hairline Amethyst Seams
  const collarYs = [0.62, 1.24, 1.88, 2.50, 2.94];
  const collarRs = [0.072, 0.068, 0.064, 0.064, 0.068];
  for (let i = 0; i < collarYs.length; i++) {
    const cy = collarYs[i];
    const cr = collarRs[i];
    const goldBandGeo = trackGeo(buildBannerLoftGeo(
      [
        { y: cy - 0.028, rx: cr * 0.90, rz: cr * 0.90 },
        { y: cy, rx: cr * 1.08, rz: cr * 1.08, sideFlare: 0.08 },
        { y: cy + 0.028, rx: cr * 0.90, rz: cr * 0.90 },
      ],
      8,
      GOLD_BASE,
      GOLD_RIM,
      { aoStrength: 0.20, metallicSpec: 0.76 },
    ));
    root.add(new THREE.Mesh(goldBandGeo, shadedMat));

    if (i < collarYs.length - 1) {
      const voidRingGeo = trackGeo(buildBannerLoftGeo(
        [
          { y: cy + 0.028, rx: cr * 0.88, rz: cr * 0.88 },
          { y: cy + 0.060, rx: cr * 0.96, rz: cr * 0.96 },
          { y: cy + 0.092, rx: cr * 0.86, rz: cr * 0.86 },
        ],
        8,
        OBSIDIAN_BASE,
        OBSIDIAN_RIM,
        { bakeColor: false, capTop: false, capBottom: false },
      ));
      root.add(new THREE.Mesh(voidRingGeo, darkCoreMat));

      const slitGeo = trackGeo(buildBannerLoftGeo(
        [
          { y: cy + 0.052, rx: cr * 0.98, rz: cr * 0.98 },
          { y: cy + 0.068, rx: cr * 0.98, rz: cr * 0.98 },
        ],
        8,
        AMETHYST_BASE,
        AMETHYST_RIM,
        { bakeColor: false, capTop: false, capBottom: false },
      ));
      root.add(new THREE.Mesh(slitGeo, primaryMat));
    }
  }

  // Eclipse Junction Escutcheon straddling crossbar & shaft at y = 2.72
  const bossFrameGeo = trackGeo(gnBuildCryoPrismGeo(0.155, 0.092, GOLD_BASE, GOLD_RIM, true));
  const bossVoidGeo = trackGeo(gnBuildCryoPrismGeo(0.105, 0.056, OBSIDIAN_BASE, OBSIDIAN_RIM, false));
  const bossSlitGeo = trackGeo(buildBannerBladeGeo(0.092, 0.012, 0.016, { shoulderU: 0.50 }));
  for (let side = -1; side <= 1; side += 2) {
    const frame = new THREE.Mesh(bossFrameGeo, shadedMat);
    frame.position.set(0, 2.72, side * 0.054);
    frame.scale.set(0.95, 1.0, 0.34);
    root.add(frame);

    const voidCore = new THREE.Mesh(bossVoidGeo, darkCoreMat);
    voidCore.position.set(0, 2.72, side * 0.072);
    voidCore.scale.set(0.90, 1.0, 0.30);
    root.add(voidCore);

    const slit = new THREE.Mesh(bossSlitGeo, primaryMat);
    slit.position.set(0, 2.674, side * 0.084);
    root.add(slit);
  }

  // 3. Jagged Curved Obsidian Crossbar (y = 2.72, halfSpan = 0.66) + Upturned Horn-Ends + 5 Rings + 2 Censers
  const crossbarGeo = trackGeo(buildBannerCrossbarGeo(0.66, 0.056, 0.035, 2.72, 8, {
    archLift: 0.052,
    baseHex: OBSIDIAN_BASE,
    rimHex: DARK_IRON_RIM,
    metallicSpec: 0.58,
  }));
  root.add(new THREE.Mesh(crossbarGeo, shadedMat));

  // Upturned spiked iron horn-ends + tarnished-gold cuffs & lower barbs
  const tipHornGeo = trackGeo(bakeBannerSculptedGeo(
    buildCurvedHornGeo(
      0.24,
      0.040,
      -0.11,
      0.06,
      0.0,
      7,
      6,
      srgbHexToLinear(DARK_IRON_BASE),
      srgbHexToLinear(DARK_IRON_RIM),
    ),
    DARK_IRON_BASE,
    DARK_IRON_RIM,
    { aoStrength: 0.24, metallicSpec: 0.64 },
  ));
  const tipBarbGeo = trackGeo(buildBannerBladeGeo(0.11, 0.024, 0.018, {
    shoulderU: 0.25,
    shade: { baseHex: GOLD_BASE, rimHex: GOLD_RIM, metallicSpec: 0.74 },
  }));
  const tipCuffGeo = trackGeo(buildBannerLoftGeo(
    [
      { y: -0.025, rx: 0.048, rz: 0.048 },
      { y: 0.015, rx: 0.058, rz: 0.058 },
      { y: 0.048, rx: 0.044, rz: 0.044 },
    ],
    8,
    GOLD_BASE,
    GOLD_RIM,
    { aoStrength: 0.20, metallicSpec: 0.76 },
  ));
  for (let side = -1; side <= 1; side += 2) {
    const endGrp = new THREE.Group();
    endGrp.position.set(side * 0.65, 2.756, 0);

    const cuff = new THREE.Mesh(tipCuffGeo, shadedMat);
    cuff.rotation.z = -side * Math.PI * 0.5;
    endGrp.add(cuff);

    const horn = new THREE.Mesh(tipHornGeo, shadedMat);
    horn.rotation.z = -side * 0.92;
    if (side === -1) horn.scale.x = -1;
    endGrp.add(horn);

    const barb = new THREE.Mesh(tipBarbGeo, shadedMat);
    barb.position.set(side * 0.03, -0.01, 0);
    barb.rotation.z = side * 2.55;
    endGrp.add(barb);

    root.add(endGrp);
  }

  // 5 Obsidian-Gold Hanging Rings clasping the tattered void banner top edge (proud tabs sit cleanly in front of cloth)
  const hangRingGeo = trackGeo(gnBuildFacetedRingGeo(0.056, 0.014, 6, 10, GOLD_BASE, GOLD_RIM));
  hangRingGeo.rotateY(Math.PI * 0.5);
  const rivetTabGeo = trackGeo(buildBannerBladeGeo(0.088, 0.022, 0.014, {
    shoulderU: 0.30,
    shade: { baseHex: DARK_IRON_BASE, rimHex: GOLD_RIM, metallicSpec: 0.64 },
  }));
  for (let i = 0; i < GN_NIGHTLORD_RING_XS.length; i++) {
    const rx = GN_NIGHTLORD_RING_XS[i];
    const ry = gnCrossbarArchY(rx, 0.66, 2.72, 0.052);
    const ring = new THREE.Mesh(hangRingGeo, shadedMat);
    ring.position.set(rx, ry - 0.004, 0.014);
    root.add(ring);

    const tab = new THREE.Mesh(rivetTabGeo, shadedMat);
    tab.position.set(rx, ry - 0.012, 0.067);
    tab.rotation.x = Math.PI;
    root.add(tab);
  }

  // 2 Swinging Obsidian-Gold Censer-Talisman Weights hanging from x = +-0.63, y = 2.70
  const censerChainGeo = trackGeo(buildBannerLoftGeo(
    [
      { y: -0.175, rx: 0.009, rz: 0.009 },
      { y: -0.090, rx: 0.012, rz: 0.012 },
      { y: 0.000, rx: 0.015, rz: 0.015 },
    ],
    6,
    GOLD_BASE,
    GOLD_RIM,
    { aoStrength: 0.20, metallicSpec: 0.72 },
  ));
  const censerCapGeo = trackGeo(buildBannerLoftGeo(
    [
      { y: -0.235, rx: 0.060, rz: 0.060, sideFlare: 0.14 },
      { y: -0.205, rx: 0.044, rz: 0.044 },
      { y: -0.170, rx: 0.020, rz: 0.020 },
    ],
    6,
    GOLD_BASE,
    GOLD_RIM,
    { aoStrength: 0.22, metallicSpec: 0.76 },
  ));
  const censerBaseGeo = trackGeo(buildBannerLoftGeo(
    [
      { y: -0.530, rx: 0.004, rz: 0.004 },
      { y: -0.435, rx: 0.026, rz: 0.026 },
      { y: -0.395, rx: 0.056, rz: 0.056, sideFlare: 0.12 },
      { y: -0.365, rx: 0.048, rz: 0.048 },
    ],
    6,
    DARK_IRON_BASE,
    DARK_IRON_RIM,
    { aoStrength: 0.26, metallicSpec: 0.62 },
  ));
  const censerRibGeo = trackGeo(buildBannerLoftGeo(
    [
      { y: -0.395, rx: 0.010, rz: 0.012, zOff: 0.044 },
      { y: -0.312, rx: 0.011, rz: 0.014, zOff: 0.060 },
      { y: -0.228, rx: 0.010, rz: 0.012, zOff: 0.046 },
    ],
    4,
    OBSIDIAN_BASE,
    GOLD_RIM,
    { aoStrength: 0.22, metallicSpec: 0.64 },
  ));
  const censerCoreGeo = trackGeo(gnBuildCryoPrismGeo(0.072, 0.036, AMETHYST_BASE, AMETHYST_RIM, false));
  const censerRingGeo = trackGeo(gnBuildFacetedRingGeo(0.048, 0.007, 5, 12));
  censerRingGeo.rotateX(Math.PI * 0.5);

  const censerList: THREE.Object3D[] = [];
  for (let side = -1; side <= 1; side += 2) {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.63, 2.70, 0.0);
    pivot.add(new THREE.Mesh(censerChainGeo, shadedMat));
    pivot.add(new THREE.Mesh(censerCapGeo, shadedMat));
    pivot.add(new THREE.Mesh(censerBaseGeo, shadedMat));

    for (let r = 0; r < 4; r++) {
      const rib = new THREE.Mesh(censerRibGeo, shadedMat);
      rib.rotation.y = (r * Math.PI) * 0.5 + Math.PI * 0.25;
      pivot.add(rib);
    }

    const core = new THREE.Mesh(censerCoreGeo, primaryMat);
    core.position.y = -0.312;
    pivot.add(core);

    const goldBelt = new THREE.Mesh(censerRingGeo, secondaryMat);
    goldBelt.position.y = -0.312;
    pivot.add(goldBelt);

    pivot.name = side < 0 ? 'nightlordCenser_0' : 'nightlordCenser_1';
    root.add(pivot);
    censerList.push(pivot);
  }
  partLists.nightlordCensers = censerList;

  // 4. Forked Crescent-Moon Iron Crest Finial (y = 2.98..3.64)
  const chaliceGeo = trackGeo(buildBannerLoftGeo(
    [
      { y: 2.96, rx: 0.056, rz: 0.056 },
      { y: 3.01, rx: 0.096, rz: 0.074, sideFlare: 0.24 },
      { y: 3.07, rx: 0.118, rz: 0.068, sideFlare: 0.30 },
      { y: 3.11, rx: 0.074, rz: 0.052 },
    ],
    8,
    DARK_IRON_BASE,
    DARK_IRON_RIM,
    { aoStrength: 0.24, metallicSpec: 0.64 },
  ));
  root.add(new THREE.Mesh(chaliceGeo, shadedMat));

  const chaliceGoldGeo = trackGeo(buildBannerLoftGeo(
    [
      { y: 3.005, rx: 0.102, rz: 0.078, sideFlare: 0.20 },
      { y: 3.035, rx: 0.116, rz: 0.078, sideFlare: 0.26 },
      { y: 3.065, rx: 0.104, rz: 0.070 },
    ],
    8,
    GOLD_BASE,
    GOLD_RIM,
    { aoStrength: 0.18, metallicSpec: 0.78 },
  ));
  root.add(new THREE.Mesh(chaliceGoldGeo, shadedMat));

  const crestPivot = new THREE.Group();
  crestPivot.position.set(0, 3.02, 0);
  root.add(crestPivot);
  parts.nightlordCrest = crestPivot;

  // Twin wide-sweeping forged-iron lunar crescent horns (x reaching +-0.278m, tips at y = 3.618m!)
  const mainHornGeo = trackGeo(gnBuildCrescentHornGeo(DARK_IRON_BASE, DARK_IRON_RIM));
  // Secondary outer flared gold-rimmed crescent spurs (+0.08m wider outward sweep)
  const spurHornGeo = trackGeo(bakeBannerSculptedGeo(
    buildCurvedHornGeo(
      0.24,
      0.026,
      -0.06,
      0.02,
      0.0,
      7,
      6,
      srgbHexToLinear(GOLD_BASE),
      srgbHexToLinear(GOLD_RIM),
    ),
    GOLD_BASE,
    GOLD_RIM,
    { aoStrength: 0.20, metallicSpec: 0.76 },
  ));
  for (let side = -1; side <= 1; side += 2) {
    const hornWrap = new THREE.Group();
    if (side === 1) hornWrap.scale.x = -1;

    const mainHorn = new THREE.Mesh(mainHornGeo, shadedMat);
    mainHorn.name = side < 0 ? 'nightlordHornL' : 'nightlordHornR';
    hornWrap.add(mainHorn);

    const spur = new THREE.Mesh(spurHornGeo, shadedMat);
    spur.position.set(-0.232, 0.142, 0);
    spur.rotation.z = 0.82;
    hornWrap.add(spur);

    crestPivot.add(hornWrap);
  }

  // Floating pitch-ink eclipse singularity + tightened rotating amethyst-gold halo with crisp dark air-gap
  const eclipseCoreGrp = new THREE.Group();
  eclipseCoreGrp.position.set(0, 0.33, 0); // World y = 3.35 framed cleanly inside crescent horns
  crestPivot.add(eclipseCoreGrp);
  parts.nightlordCore = eclipseCoreGrp;

  const singularityGeo = trackGeo(new THREE.OctahedronGeometry(0.068, 1));
  eclipseCoreGrp.add(new THREE.Mesh(singularityGeo, darkCoreMat));

  // Inner razor tarnished-gold eclipse corona
  const goldCoronaGeo = trackGeo(gnBuildFacetedRingGeo(0.092, 0.0085, 6, 20));
  const goldCorona = new THREE.Mesh(goldCoronaGeo, secondaryMat);
  eclipseCoreGrp.add(goldCorona);
  parts.nightlordGoldCorona = goldCorona;

  // Outer canted razor amethyst eclipse halo (radius 0.116 <= 0.122m) with 4 micro cardinal barbs
  const amethystHaloGrp = new THREE.Group();
  amethystHaloGrp.name = 'nightlordAmethystHalo';
  const amethystRingGeo = trackGeo(gnBuildFacetedRingGeo(0.116, 0.0075, 6, 24));
  amethystHaloGrp.add(new THREE.Mesh(amethystRingGeo, primaryMat));
  const haloPipGeo = trackGeo(buildBannerBladeGeo(0.032, 0.010, 0.008, { shoulderU: 0.35 }));
  for (let p = 0; p < 4; p++) {
    const a = (p * Math.PI) * 0.5;
    const pip = new THREE.Mesh(haloPipGeo, p % 2 === 0 ? secondaryMat : primaryMat);
    pip.position.set(Math.cos(a) * 0.114, Math.sin(a) * 0.114, 0);
    pip.rotation.z = a - Math.PI * 0.5;
    amethystHaloGrp.add(pip);
  }
  eclipseCoreGrp.add(amethystHaloGrp);
  parts.nightlordAmethystHalo = amethystHaloGrp;

  // 5. Tattered Deep-Void Eclipse Cloth
  const clothGeo = trackGeo(buildBannerClothGeo({
    cut: 'tattered_eclipse',
    widthTop: 1.04,
    widthBottom: 0.96,
    length: 1.96,
    yTop: 2.708,
    zOffset: 0.055,
    topArch: 0.052,
    crossbarHalfSpan: 0.66,
  }));
  const nightlordCloth = new THREE.Mesh(clothGeo, clothMat);
  nightlordCloth.name = 'bannerCloth';
  root.add(nightlordCloth);
}

function animateNightlordBanner(slot: RitualBannerSlot, t: number): void {
  const wind = slot.windStrength;
  const phase = slot.phaseOffset;

  // 1. Controlled amethyst & eclipse-gold HDR pulse strictly <= RITUAL_BANNER_MAX_HDR (1.80)
  const pulseP = 0.84 + 0.16 * Math.sin(t * 2.05 + phase);
  const pulseS = 0.86 + 0.14 * Math.sin(t * 2.70 + phase + 1.15);
  setBannerHDR(
    slot.primaryMat.color,
    slot.primaryRgb[0] * pulseP,
    slot.primaryRgb[1] * pulseP,
    slot.primaryRgb[2] * pulseP,
    RITUAL_BANNER_MAX_HDR,
  );
  setBannerHDR(
    slot.secondaryMat.color,
    slot.secondaryRgb[0] * pulseS,
    slot.secondaryRgb[1] * pulseS,
    slot.secondaryRgb[2] * pulseS,
    RITUAL_BANNER_MAX_HDR,
  );

  // 2. Floating pitch-ink eclipse singularity & counter-rotating razor amethyst-gold halos
  const crest = slot.parts.nightlordCrest;
  if (crest) {
    crest.rotation.z = Math.sin(t * 1.75 + phase) * 0.014 * clamp(wind, 0.2, 2.0);
  }
  const core = slot.parts.nightlordCore;
  if (core) {
    core.position.y = 0.33 + Math.sin(t * 2.1 + phase) * 0.022;
    core.rotation.y = t * 0.52 + phase;
  }
  const goldCorona = slot.parts.nightlordGoldCorona;
  if (goldCorona) {
    goldCorona.rotation.z = t * 0.88 + phase;
    goldCorona.rotation.x = 0.24 + Math.sin(t * 1.35 + phase) * 0.16;
  }
  const amethystHalo = slot.parts.nightlordAmethystHalo;
  if (amethystHalo) {
    amethystHalo.rotation.z = -t * 1.18 + phase;
    amethystHalo.rotation.x = -0.32 + Math.cos(t * 1.55 + phase) * 0.18;
    amethystHalo.rotation.y = Math.sin(t * 0.90 + phase) * 0.28;
  }

  // 3. Swinging obsidian-gold censer-talisman weights trailing forward in +Z wind (negative X rotation)
  const censers = slot.partLists.nightlordCensers;
  if (censers) {
    const wAmp = clamp(wind, 0.15, 2.2);
    for (let i = 0; i < censers.length; i++) {
      const cen = censers[i];
      const sign = i === 0 ? -1 : 1;
      const ph = phase + i * 2.05;
      cen.rotation.x =
        -(0.11 + 0.075 * Math.sin(t * (2.15 + 0.50 * wAmp) + ph) + 0.025 * Math.sin(t * 3.8 - ph)) * wAmp;
      cen.rotation.z =
        (sign * 0.035 + 0.105 * Math.cos(t * (1.70 + 0.35 * wAmp) + ph * 0.9)) * wAmp;
      cen.rotation.y = Math.sin(t * 1.25 + ph) * 0.26;
    }
  }
}

// ============================================================================
// 4. Pooled Zero-Allocation RitualBannersView Controller
// ============================================================================

export class RitualBannersView {
  readonly group = new THREE.Group();
  private readonly scene: THREE.Scene;
  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];
  private readonly slots: RitualBannerSlot[] = [];
  private readonly slotsByKind: Record<RitualBannerKind, RitualBannerSlot[]> = {
    sovereign_war_standard: [],
    tempest_gale_pennant: [],
    glacies_frost_banner: [],
    nightlord_eclipse_banner: [],
  };
  private spawnCounter = 0;
  private syncStampCounter = 0;
  private elapsed = 0;
  private disposed = false;

  constructor(scene: THREE.Scene) {
    this.scene = scene;
    this.group.name = 'ritualBannersView';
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
      transparent: false,
      blending: THREE.NormalBlending,
      side: THREE.DoubleSide,
    }));

    let nextId = 0;
    for (let k = 0; k < RITUAL_BANNER_KINDS.length; k++) {
      const kind = RITUAL_BANNER_KINDS[k];
      const spec = SPEC_BY_KIND.get(kind) ?? RITUAL_BANNER_SPECS[0];
      for (let s = 0; s < POOL_PER_KIND; s++) {
        const root = new THREE.Group();
        root.name = `ritual_banner_${kind}_${s}`;
        root.visible = false;
        root.frustumCulled = false;

        const shadedMat = trackMat(baseShadedMat.clone());
        const primaryMat = trackMat(new THREE.MeshBasicMaterial({
          toneMapped: false,
          transparent: true,
          opacity: 0.94,
          blending: THREE.NormalBlending,
          side: THREE.DoubleSide,
        }));
        setBannerHDR(primaryMat.color, spec.primaryHdr[0], spec.primaryHdr[1], spec.primaryHdr[2], 1.78);

        const secondaryMat = trackMat(new THREE.MeshBasicMaterial({
          toneMapped: false,
          transparent: true,
          opacity: 0.90,
          blending: THREE.NormalBlending,
          side: THREE.DoubleSide,
        }));
        setBannerHDR(secondaryMat.color, spec.secondaryHdr[0], spec.secondaryHdr[1], spec.secondaryHdr[2], 1.78);

        const darkCoreMat = trackMat(new THREE.MeshBasicMaterial({
          color: new THREE.Color(0.05, 0.04, 0.07),
          transparent: false,
          blending: THREE.NormalBlending,
          side: THREE.DoubleSide,
        }));

        const clothMat = trackMat(createBannerClothShaderMaterial(spec));

        const parts: Record<string, THREE.Object3D> = {};
        const partLists: Record<string, THREE.Object3D[]> = {};
        const ctx: RitualBannerBuildCtx = {
          kind,
          spec,
          root,
          shadedMat,
          primaryMat,
          secondaryMat,
          darkCoreMat,
          clothMat,
          trackGeo,
          parts,
          partLists,
        };
        switch (kind) {
          case 'sovereign_war_standard': buildSovereignStandardSlot(ctx); break;
          case 'tempest_gale_pennant': buildTempestPennantSlot(ctx); break;
          case 'glacies_frost_banner': buildGlaciesBannerSlot(ctx); break;
          case 'nightlord_eclipse_banner': buildNightlordBannerSlot(ctx); break;
        }

        root.traverse((o) => { o.frustumCulled = false; });
        this.group.add(root);

        const slot: RitualBannerSlot = {
          id: nextId++,
          kind,
          spec,
          root,
          shadedMat,
          primaryMat,
          secondaryMat,
          darkCoreMat,
          clothMat,
          parts,
          partLists,
          active: false,
          entryKey: null,
          syncStamp: 0,
          spawnOrder: 0,
          yaw: 0,
          scale: 1,
          windStrength: 1.0,
          windYaw: 0,
          phaseOffset: (nextId * 1.618) % TAU,
          primaryRgb: [spec.primaryHdr[0], spec.primaryHdr[1], spec.primaryHdr[2]],
          secondaryRgb: [spec.secondaryHdr[0], spec.secondaryHdr[1], spec.secondaryHdr[2]],
        };
        this.slots.push(slot);
        this.slotsByKind[kind].push(slot);
      }
    }

    this.scene.add(this.group);
  }

  private acquireSlot(kind: RitualBannerKind, entryKey: string | number): RitualBannerSlot | null {
    const pool = this.slotsByKind[kind];
    if (!pool || pool.length === 0) return null;
    for (let i = 0; i < pool.length; i++) {
      if (pool[i].active && pool[i].entryKey === entryKey) return pool[i];
    }
    for (let i = 0; i < pool.length; i++) {
      if (!pool[i].active) return pool[i];
    }
    let oldest = pool[0];
    for (let i = 1; i < pool.length; i++) {
      if (pool[i].spawnOrder < oldest.spawnOrder) oldest = pool[i];
    }
    return oldest;
  }

  private configureSlot(
    slot: RitualBannerSlot,
    entryKey: string | number,
    x: number,
    y: number,
    z: number,
    yaw: number,
    opts?: RitualBannerOpts,
  ): void {
    const spec = slot.spec;
    if (!slot.active || slot.entryKey !== entryKey) {
      slot.spawnOrder = ++this.spawnCounter;
    }
    slot.active = true;
    slot.entryKey = entryKey;
    slot.yaw = yaw;
    slot.scale = clamp(opts?.scale ?? 1.0, 0.4, 2.5);
    slot.windStrength = clamp(opts?.windStrength ?? 1.0, 0.1, 2.2);
    slot.windYaw = opts?.windYaw ?? 0;

    const pRgb = resolveBannerColor(opts?.colorHex, spec.primaryHdr);
    slot.primaryRgb[0] = pRgb[0];
    slot.primaryRgb[1] = pRgb[1];
    slot.primaryRgb[2] = pRgb[2];
    if (opts?.colorHex !== undefined && Number.isFinite(opts.colorHex)) {
      slot.secondaryRgb[0] = clamp(pRgb[0] * 0.85 + 0.15, 0, RITUAL_BANNER_MAX_HDR);
      slot.secondaryRgb[1] = clamp(pRgb[1] * 0.85 + 0.15, 0, RITUAL_BANNER_MAX_HDR);
      slot.secondaryRgb[2] = clamp(pRgb[2] * 0.85 + 0.15, 0, RITUAL_BANNER_MAX_HDR);
    } else {
      slot.secondaryRgb[0] = spec.secondaryHdr[0];
      slot.secondaryRgb[1] = spec.secondaryHdr[1];
      slot.secondaryRgb[2] = spec.secondaryHdr[2];
    }

    slot.root.position.set(x, y, z);
    slot.root.rotation.set(0, slot.yaw, 0);
    slot.root.scale.setScalar(slot.scale);
    slot.root.visible = true;
  }

  /**
   * Places or updates a single pooled ritual war-standard keyed by `id` at `(x, y, z)` facing `yaw`.
   * Returns the internal slot id (or -1 if disposed). Zero per-frame allocations.
   */
  setBanner(
    id: string | number,
    kind: RitualBannerKind,
    x: number,
    y: number,
    z: number,
    yaw = 0,
    opts?: RitualBannerOpts,
  ): number {
    if (this.disposed) return -1;
    // Deactivate any active slot with the same id under a different kind
    for (let i = 0; i < this.slots.length; i++) {
      const s = this.slots[i];
      if (s.active && s.entryKey === id && s.kind !== kind) {
        s.active = false;
        s.entryKey = null;
        s.root.visible = false;
      }
    }
    const slot = this.acquireSlot(kind, id);
    if (!slot) return -1;
    this.configureSlot(slot, id, x, y, z, yaw, opts);
    this.animateSlot(slot, this.elapsed);
    return slot.id;
  }

  /**
   * Zero-allocation frame sync of all active arena war-standards & ritual banners.
   * Any previously active banner omitted from `entries` is cleanly hidden and returned to the pool.
   */
  syncBanners(
    entries: readonly RitualBannerEntry[],
    dt: number,
    time?: number,
  ): void {
    if (this.disposed) return;
    const step = clamp(dt, 0, 0.25);
    this.elapsed = time !== undefined ? time : this.elapsed + step;
    const stamp = ++this.syncStampCounter;

    for (let e = 0; e < entries.length; e++) {
      const entry = entries[e];
      for (let i = 0; i < this.slots.length; i++) {
        const s = this.slots[i];
        if (s.active && s.entryKey === entry.id && s.kind !== entry.kind) {
          s.active = false;
          s.entryKey = null;
          s.root.visible = false;
        }
      }
      const slot = this.acquireSlot(entry.kind, entry.id);
      if (!slot) continue;
      this.configureSlot(slot, entry.id, entry.x, entry.y, entry.z, entry.yaw ?? 0, {
        scale: entry.scale,
        windStrength: entry.windStrength,
        windYaw: entry.windYaw,
        colorHex: entry.colorHex,
      });
      slot.syncStamp = stamp;
    }

    for (let i = 0; i < this.slots.length; i++) {
      const slot = this.slots[i];
      if (slot.active && slot.syncStamp !== stamp) {
        slot.active = false;
        slot.entryKey = null;
        slot.root.visible = false;
      }
    }

    this.stepSlots(this.elapsed);
  }

  private animateSlot(slot: RitualBannerSlot, t: number): void {
    // Update live cloth shader uniforms strictly clamped <= 1.80 HDR
    slot.clothMat.uniforms.uTime.value = t;
    slot.clothMat.uniforms.uWindStrength.value = slot.windStrength;
    slot.clothMat.uniforms.uPhase.value = slot.phaseOffset;
    setBannerHDR(
      slot.clothMat.uniforms.uPrimaryHdr.value as THREE.Color,
      slot.primaryRgb[0],
      slot.primaryRgb[1],
      slot.primaryRgb[2],
      RITUAL_BANNER_MAX_HDR,
    );
    setBannerHDR(
      slot.clothMat.uniforms.uSecondaryHdr.value as THREE.Color,
      slot.secondaryRgb[0],
      slot.secondaryRgb[1],
      slot.secondaryRgb[2],
      RITUAL_BANNER_MAX_HDR,
    );
    switch (slot.kind) {
      case 'sovereign_war_standard': animateSovereignStandard(slot, t); break;
      case 'tempest_gale_pennant': animateTempestPennant(slot, t); break;
      case 'glacies_frost_banner': animateGlaciesBanner(slot, t); break;
      case 'nightlord_eclipse_banner': animateNightlordBanner(slot, t); break;
    }
  }

  private stepSlots(t: number): void {
    for (let i = 0; i < this.slots.length; i++) {
      const slot = this.slots[i];
      if (!slot.active) continue;
      this.animateSlot(slot, t);
    }
  }

  /** Advances live cloth billowing and secondary finial/tassel/icicle wind motion with zero allocations. */
  update(dt: number, time?: number): void {
    if (this.disposed) return;
    const step = clamp(dt, 0, 0.25);
    this.elapsed = time !== undefined ? time : this.elapsed + step;
    this.stepSlots(this.elapsed);
  }

  /** Returns the current count of active arena banners. */
  activeCount(): number {
    if (this.disposed) return 0;
    let count = 0;
    for (let i = 0; i < this.slots.length; i++) {
      if (this.slots[i].active) count++;
    }
    return count;
  }

  /** Immediately hides and returns all active banners to the pool. */
  clear(): void {
    for (let i = 0; i < this.slots.length; i++) {
      const slot = this.slots[i];
      slot.active = false;
      slot.entryKey = null;
      slot.root.visible = false;
    }
  }

  /** Idempotently removes the banner group from the scene and frees all GPU resources. */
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
