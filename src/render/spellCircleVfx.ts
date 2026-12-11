// Pooled, Zero-Allocation Sculpted 3D Elemental Spell-Cast Circles, Ground Mandalas & Invocation Seals.
// Covers 4 arcane ground-mandala archetypes with crisp cast-in unfold (0..0.18) -> active arcane rotation/pulse
// (0.18..0.82) -> harmonic dissolve (0.82..1.00) choreography:
//   1. `solar_sanctum`     — Concentric engraved brass-gold alchemical sun-mandala with 8 orbiting tapered
//                            sun-lance border pylons, rising warm-amber faceted embers, and a sculpted low
//                            NormalBlending Fresnel sanctuary rim (<= 1.80 HDR)
//   2. `frost_domain`      — Crystalline octagonal snowflake rune circle with 6 rising beveled glacial-ice
//                            border obelisks and counter-rotating pale-sapphire inner filigree rings
//   3. `storm_conduit`     — Star-polygon electrostatic ward with 4 hovering brass-cobalt Tesla relay spires
//                            connected by jagged faceted cobalt lightning arc-segments around a pulsing surge ring
//   4. `eclipse_rift_seal` — Nightlord Kala-Nasa invocation seal: dark-obsidian sundered-moon mandala etched
//                            with luminous amethyst-gold runes, 6 tilting angular void-stone monolith shards
//                            orbiting the rim, and a twisting dark-ink core vortex disc
// Strict AAA Craft Standard:
//   - Zero raw cubic primitives (faceted mandalas, star polygons, tapered pylons, glacial obelisks,
//     Tesla relay spires, angular void monoliths, jagged lightning arc ribbons, dark-core vortex discs)
//   - Strictly THREE.NormalBlending on every single material (zero bloom washout)
//   - Strictly clamped HDR <= 1.80 (`SPELL_CIRCLE_MAX_HDR = 1.8`) across all phases, uniforms & custom tints
//   - sRGB-to-linear vertex color decoding (Math.pow(c, 2.2)) with directional key + AO + Fresnel rim
//   - Cleanly grounded above floor (`minY >= 0.005`, stepped layer elevations to eliminate floor z-fighting)
//   - Zero per-frame allocations (pre-allocated slot pool + stamp-based syncCircles).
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

export type SpellCircleKind =
  | 'solar_sanctum'
  | 'frost_domain'
  | 'storm_conduit'
  | 'eclipse_rift_seal';

export const SPELL_CIRCLE_KINDS: readonly SpellCircleKind[] = [
  'solar_sanctum',
  'frost_domain',
  'storm_conduit',
  'eclipse_rift_seal',
];

export const SPELL_CIRCLE_MAX_HDR = 1.8;

const POOL_PER_KIND = 4;
const TAU = Math.PI * 2;
const SYNC_UNFOLD_DURATION = 0.48;
const SYNC_DISSOLVE_DURATION = 0.36;

export interface SpellCircleSpec {
  readonly key: SpellCircleKind;
  readonly label: string;
  readonly subtitle: string;
  readonly defaultRadius: number;
  readonly defaultDuration: number;
  readonly primaryHdr: RGB;
  readonly secondaryHdr: RGB;
  readonly darkCoreRgb: RGB;
}

export const SPELL_CIRCLE_SPECS: readonly SpellCircleSpec[] = [
  {
    key: 'solar_sanctum',
    label: 'Solar Sanctum',
    subtitle: 'Brass-Gold Sun Mandala, 8 Sun-Lances & Fresnel Rim',
    defaultRadius: 2.35,
    defaultDuration: 3.4,
    primaryHdr: [1.76, 1.24, 0.28],
    secondaryHdr: [1.74, 0.72, 0.18],
    darkCoreRgb: [0.09, 0.05, 0.02],
  },
  {
    key: 'frost_domain',
    label: 'Frost Domain',
    subtitle: 'Octagonal Snowflake Seal, 6 Glacial Obelisks & Filigree',
    defaultRadius: 2.35,
    defaultDuration: 3.6,
    primaryHdr: [0.54, 1.48, 1.78],
    secondaryHdr: [1.26, 1.66, 1.78],
    darkCoreRgb: [0.03, 0.07, 0.13],
  },
  {
    key: 'storm_conduit',
    label: 'Storm Conduit',
    subtitle: 'Electrostatic Star Ward, 4 Tesla Spires & Arc-Links',
    defaultRadius: 2.40,
    defaultDuration: 3.2,
    primaryHdr: [0.42, 1.26, 1.78],
    secondaryHdr: [1.74, 1.38, 0.46],
    darkCoreRgb: [0.04, 0.06, 0.12],
  },
  {
    key: 'eclipse_rift_seal',
    label: 'Eclipse Rift Seal',
    subtitle: 'Kala-Nasa Sundered-Moon Seal, 6 Void Monoliths & Vortex',
    defaultRadius: 2.45,
    defaultDuration: 3.8,
    primaryHdr: [1.36, 0.44, 1.78],
    secondaryHdr: [1.74, 1.26, 0.36],
    darkCoreRgb: [0.03, 0.015, 0.06],
  },
];

const SPEC_BY_KIND = new Map<SpellCircleKind, SpellCircleSpec>(
  SPELL_CIRCLE_SPECS.map((s) => [s.key, s]),
);

export interface SpellCircleSpawnOpts {
  readonly yaw?: number;
  readonly colorHex?: number;
  readonly intensity?: number;
}

export interface SpellCircleSyncEntry {
  readonly id: string | number;
  readonly kind: SpellCircleKind;
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly radius?: number;
  readonly yaw?: number;
  readonly intensity?: number;
  readonly colorHex?: number;
}

// ============================================================================
// 1. sRGB-to-Linear Vertex Shading & Grounded Sculpted Mandala Geometry Helpers
// ============================================================================

/** Decodes packed sRGB hex (0xRRGGBB) into linear RGB via Math.pow(c, 2.2). */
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

/** Strictly clamps every HDR channel to <= SPELL_CIRCLE_MAX_HDR (1.80). */
function setCircleHDR(
  target: THREE.Color,
  r: number,
  g: number,
  b: number,
  maxVal = SPELL_CIRCLE_MAX_HDR,
): void {
  setClampedRGB(target, r, g, b, Math.min(maxVal, SPELL_CIRCLE_MAX_HDR));
}

function resolveCircleColor(
  colorHex: number | undefined,
  fallback: RGB,
): [number, number, number] {
  if (colorHex === undefined || !Number.isFinite(colorHex)) {
    return [
      clamp(fallback[0], 0, SPELL_CIRCLE_MAX_HDR),
      clamp(fallback[1], 0, SPELL_CIRCLE_MAX_HDR),
      clamp(fallback[2], 0, SPELL_CIRCLE_MAX_HDR),
    ];
  }
  const lin = srgbHexToLinear(colorHex);
  const peak = Math.max(lin[0], lin[1], lin[2], 0.01);
  const boost = Math.min(1.74 / peak, 2.4);
  return [
    clamp(lin[0] * boost, 0, SPELL_CIRCLE_MAX_HDR),
    clamp(lin[1] * boost, 0, SPELL_CIRCLE_MAX_HDR),
    clamp(lin[2] * boost, 0, SPELL_CIRCLE_MAX_HDR),
  ];
}

/**
 * Bakes directional key + hemisphere fill + vertical ambient occlusion + grazing Fresnel rim
 * into vertex colors using linear RGB decoded from sRGB hex inputs (Math.pow(c, 2.2)).
 */
function bakeCircleSculptedGeo(
  geo: THREE.BufferGeometry,
  baseHex: number,
  rimHex: number,
  opts: {
    aoStrength?: number;
    rimPower?: number;
    rimStrength?: number;
    rimTopBoost?: number;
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
  const ly = 0.82;
  const lz = 0.44;
  const hx = 0.24;
  const hy = 0.74;
  const hz = 0.62;
  const aoStrength = opts.aoStrength ?? 0.24;
  const rimPower = opts.rimPower ?? 1.85;
  const rimStrength = opts.rimStrength ?? 0.48;
  const rimTopBoost = opts.rimTopBoost ?? 0.10;
  const metallicSpec = opts.metallicSpec ?? 0.42;

  const col = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const nx = nrm.getX(i);
    const ny = nrm.getY(i);
    const nz = nrm.getZ(i);
    const yNorm = invSpan > 0 ? clamp((pos.getY(i) - minY) * invSpan, 0, 1) : 0.6;

    const ndl = clamp(nx * lx + ny * ly + nz * lz, -1, 1);
    const diffuse = 0.34 + 0.72 * smoothstep(-0.52, 0.88, ndl);
    const hemi = 0.10 * (0.5 + 0.5 * ny);
    const ao = 1 - aoStrength * (1 - yNorm) * (1 - Math.max(0, ny) * 0.55);
    const spec = Math.pow(clamp(nx * hx + ny * hy + nz * hz, 0, 1), 10) * metallicSpec;
    const rimAmt =
      Math.pow(clamp(1 - Math.abs(ny), 0, 1), rimPower) * rimStrength +
      Math.max(0, ny) * rimTopBoost;

    const lit = (diffuse + hemi) * ao;
    col[i * 3] = clamp(base[0] * lit + rim[0] * rimAmt + spec * (0.34 + base[0]), 0, 1.32);
    col[i * 3 + 1] = clamp(base[1] * lit + rim[1] * rimAmt + spec * (0.34 + base[1]), 0, 1.32);
    col[i * 3 + 2] = clamp(base[2] * lit + rim[2] * rimAmt + spec * (0.34 + base[2]), 0, 1.32);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return geo;
}

/** Builds a vertical lofted sculpted geometry grounded above y >= 0.008 with linear vertex colors. */
function buildCircleLoftGeo(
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
  return bakeCircleSculptedGeo(geo, baseHex, rimHex, {
    aoStrength: opts.aoStrength ?? 0.24,
    metallicSpec: opts.metallicSpec ?? 0.44,
  });
}

/**
 * Builds a grounded beveled concentric ring directly in the XZ plane with bottom vertices at
 * `yBase` (>= 0.008) and peaked top ridge at `yBase + height`, preventing any floor z-fighting.
 */
function buildGroundRingXZGeo(
  innerR: number,
  outerR: number,
  yBase: number,
  height: number,
  sides = 32,
  opts: {
    crestFreq?: number;
    crestAmp?: number;
    ridgeBias?: number;
    angleStart?: number;
    angleEnd?: number;
    shade?: {
      baseHex: number;
      rimHex: number;
      metallicSpec?: number;
      rimPower?: number;
      rimStrength?: number;
      rimTopBoost?: number;
    };
  } = {},
): THREE.BufferGeometry {
  const y0 = Math.max(0.008, yBase);
  const yTop = y0 + Math.max(0.004, height);
  const ridgeBias = opts.ridgeBias ?? 0.5;
  const freq = opts.crestFreq ?? 0;
  const amp = opts.crestAmp ?? 0;
  const closed = opts.angleStart === undefined && opts.angleEnd === undefined;
  const a0 = opts.angleStart ?? 0;
  const a1 = opts.angleEnd ?? TAU;
  const segCount = closed ? sides : sides;
  const ringVerts = closed ? sides : sides + 1;

  const pos: number[] = [];
  const idx: number[] = [];

  for (let s = 0; s < ringVerts; s++) {
    const u = closed ? s / sides : s / segCount;
    const a = lerp(a0, a1, u);
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const mod = freq > 0 ? 1 + amp * Math.cos(a * freq) : 1;
    const ri = Math.max(0.01, innerR * lerp(1, mod, 0.45));
    const ro = Math.max(ri + 0.006, outerR * mod);
    const rm = lerp(ri, ro, ridgeBias);

    // 4-point beveled trapezoidal-diamond cross-section sitting cleanly on y0..yTop
    pos.push(
      ca * ri, y0, sa * ri,
      ca * rm, yTop, sa * rm,
      ca * ro, y0, sa * ro,
      ca * rm, y0 + height * 0.14, sa * rm,
    );
  }

  for (let s = 0; s < segCount; s++) {
    const sn = closed ? (s + 1) % sides : s + 1;
    const a = s * 4;
    const b = sn * 4;
    for (let p = 0; p < 4; p++) {
      const pn = (p + 1) % 4;
      idx.push(a + p, a + pn, b + p, a + pn, b + pn, b + p);
    }
  }

  if (!closed) {
    // Cap start and end of open crescent arcs cleanly
    idx.push(0, 2, 1, 0, 3, 2);
    const e = segCount * 4;
    idx.push(e, e + 1, e + 2, e, e + 2, e + 3);
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  indexed.setIndex(idx);
  const geo = indexed.toNonIndexed();
  indexed.dispose();
  geo.computeVertexNormals();
  if (opts.shade) {
    return bakeCircleSculptedGeo(geo, opts.shade.baseHex, opts.shade.rimHex, {
      aoStrength: 0.22,
      metallicSpec: opts.shade.metallicSpec ?? 0.52,
      rimPower: opts.shade.rimPower,
      rimStrength: opts.shade.rimStrength,
      rimTopBoost: opts.shade.rimTopBoost,
    });
  }
  return geo;
}

/**
 * Builds a grounded star-polygon / interlaced alchemical geometric band in the XZ plane
 * connecting vertices `k -> (k + step) % points` around `radius` with beveled raised ridges.
 */
function buildStarPolygonXZGeo(
  points: number,
  step: number,
  radius: number,
  halfWidth: number,
  yBase: number,
  height: number,
  opts: {
    angleOffset?: number;
    shade?: { baseHex: number; rimHex: number; metallicSpec?: number };
  } = {},
): THREE.BufferGeometry {
  const y0 = Math.max(0.008, yBase);
  const yTop = y0 + Math.max(0.004, height);
  const aOff = opts.angleOffset ?? 0;
  const pos: number[] = [];
  const idx: number[] = [];

  for (let i = 0; i < points; i++) {
    const a0 = aOff + (i / points) * TAU;
    const a1 = aOff + (((i + step) % points) / points) * TAU;
    const x0 = Math.cos(a0) * radius;
    const z0 = Math.sin(a0) * radius;
    const x1 = Math.cos(a1) * radius;
    const z1 = Math.sin(a1) * radius;

    const dx = x1 - x0;
    const dz = z1 - z0;
    const len = Math.hypot(dx, dz) || 1;
    const nx = -dz / len;
    const nz = dx / len;
    const tx = dx / len;
    const tz = dz / len;

    // Extend bar tips slightly to miter star corners crisply
    const miter = halfWidth * 0.85;
    const sx0 = x0 - tx * miter;
    const sz0 = z0 - tz * miter;
    const sx1 = x1 + tx * miter;
    const sz1 = z1 + tz * miter;

    const baseV = pos.length / 3;
    pos.push(
      sx0 + nx * halfWidth, y0, sz0 + nz * halfWidth, // 0: start left
      sx0, yTop, sz0,                                 // 1: start ridge
      sx0 - nx * halfWidth, y0, sz0 - nz * halfWidth, // 2: start right
      sx1 + nx * halfWidth, y0, sz1 + nz * halfWidth, // 3: end left
      sx1, yTop, sz1,                                 // 4: end ridge
      sx1 - nx * halfWidth, y0, sz1 - nz * halfWidth, // 5: end right
    );
    idx.push(
      baseV + 0, baseV + 1, baseV + 3, baseV + 1, baseV + 4, baseV + 3,
      baseV + 1, baseV + 2, baseV + 4, baseV + 2, baseV + 5, baseV + 4,
      baseV + 2, baseV + 0, baseV + 5, baseV + 0, baseV + 3, baseV + 5,
      baseV + 0, baseV + 2, baseV + 1,
      baseV + 3, baseV + 4, baseV + 5,
    );
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  indexed.setIndex(idx);
  const geo = indexed.toNonIndexed();
  indexed.dispose();
  geo.computeVertexNormals();
  if (opts.shade) {
    return bakeCircleSculptedGeo(geo, opts.shade.baseHex, opts.shade.rimHex, {
      aoStrength: 0.20,
      metallicSpec: opts.shade.metallicSpec ?? 0.54,
    });
  }
  return geo;
}

/**
 * Builds `count` beveled radial diamond-spokes / rune teeth in the XZ plane between
 * `innerR..outerR` cleanly elevated at `yBase..yBase+height`.
 */
function buildRadialRuneSpokeGeo(
  innerR: number,
  outerR: number,
  halfWidth: number,
  yBase: number,
  height: number,
  count: number,
  opts: {
    angleOffset?: number;
    midBias?: number;
    shade?: { baseHex: number; rimHex: number; metallicSpec?: number };
  } = {},
): THREE.BufferGeometry {
  const y0 = Math.max(0.008, yBase);
  const yTop = y0 + Math.max(0.004, height);
  const aOff = opts.angleOffset ?? 0;
  const midR = lerp(innerR, outerR, opts.midBias ?? 0.48);
  const pos: number[] = [];
  const idx: number[] = [];

  for (let i = 0; i < count; i++) {
    const a = aOff + (i / count) * TAU;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const px = -sa;
    const pz = ca;
    const baseV = i * 5;
    pos.push(
      ca * innerR, y0, sa * innerR,                              // 0: inner tip
      ca * midR + px * halfWidth, y0, sa * midR + pz * halfWidth,// 1: left shoulder
      ca * outerR, y0, sa * outerR,                              // 2: outer razor tip
      ca * midR - px * halfWidth, y0, sa * midR - pz * halfWidth,// 3: right shoulder
      ca * midR, yTop, sa * midR,                                // 4: raised facet peak
    );
    idx.push(
      baseV + 4, baseV + 1, baseV + 0,
      baseV + 4, baseV + 2, baseV + 1,
      baseV + 4, baseV + 3, baseV + 2,
      baseV + 4, baseV + 0, baseV + 3,
      baseV + 0, baseV + 1, baseV + 2,
      baseV + 0, baseV + 2, baseV + 3,
    );
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  indexed.setIndex(idx);
  const geo = indexed.toNonIndexed();
  indexed.dispose();
  geo.computeVertexNormals();
  if (opts.shade) {
    return bakeCircleSculptedGeo(geo, opts.shade.baseHex, opts.shade.rimHex, {
      aoStrength: 0.20,
      metallicSpec: opts.shade.metallicSpec ?? 0.56,
    });
  }
  return geo;
}

/**
 * Builds a low sculpted fluted sanctuary perimeter skirt in XZ with UV.y = 0 at base (`yBase`)
 * and UV.y = 1 at top (`yBase + height`) for crisp NormalBlending Fresnel rim shaders.
 */
function buildFresnelRimSkirtGeo(
  radius: number,
  yBase: number,
  height: number,
  flareOut = 0.08,
  sides = 32,
  crestFreq = 8,
  crestAmp = 0.06,
): THREE.BufferGeometry {
  const y0 = Math.max(0.008, yBase);
  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  const rings = 4;

  for (let r = 0; r <= rings; r++) {
    const v = r / rings;
    const y = y0 + v * height;
    const flare = flareOut * Math.pow(v, 1.35);
    for (let s = 0; s <= sides; s++) {
      const u = s / sides;
      const a = u * TAU;
      const crown = crestFreq > 0 ? 1 + crestAmp * Math.cos(a * crestFreq) * v : 1;
      const rad = (radius + flare) * crown;
      pos.push(Math.cos(a) * rad, y, Math.sin(a) * rad);
      uv.push(u, v);
    }
  }

  const stride = sides + 1;
  for (let r = 0; r < rings; r++) {
    for (let s = 0; s < sides; s++) {
      const a = r * stride + s;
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
 * Creates a strictly THREE.NormalBlending Fresnel sanctuary rim ShaderMaterial clamped <= 1.80 HDR.
 */
function createFresnelSanctumRimMaterial(primaryHdr: RGB): THREE.ShaderMaterial {
  const col = new THREE.Color();
  setCircleHDR(col, primaryHdr[0], primaryHdr[1], primaryHdr[2], SPELL_CIRCLE_MAX_HDR);
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.NormalBlending,
    toneMapped: false,
    uniforms: {
      uColor: { value: col },
      uTime: { value: 0 },
      uOpacity: { value: 0.72 },
      uMaxHdr: { value: SPELL_CIRCLE_MAX_HDR },
    },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewDir;
      void main() {
        vUv = uv;
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vNormalView = normalize(normalMatrix * normal);
        vViewDir = normalize(-mvPos.xyz);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      uniform float uTime;
      uniform float uOpacity;
      uniform float uMaxHdr;
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewDir;
      void main() {
        float ndv = abs(dot(normalize(vNormalView), normalize(vViewDir)));
        float fresnel = pow(clamp(1.0 - ndv, 0.0, 1.0), 1.65);
        float baseBand = smoothstep(0.0, 0.14, vUv.y) * (1.0 - smoothstep(0.55, 1.0, vUv.y));
        float runeWave = 0.76 + 0.24 * sin(vUv.x * 50.2655 - uTime * 2.4 + vUv.y * 5.0);
        float rimLip = smoothstep(0.04, 0.18, vUv.y) * (1.0 - smoothstep(0.18, 0.36, vUv.y));
        float alpha = clamp((fresnel * 0.65 + 0.24 + rimLip * 0.45) * baseBand * runeWave * uOpacity, 0.0, 0.88);
        vec3 darkEdge = vec3(0.08, 0.04, 0.02);
        vec3 lit = mix(darkEdge, uColor, clamp(0.45 + fresnel * 0.55 + rimLip * 0.40, 0.0, 1.0));
        gl_FragColor = vec4(min(lit, vec3(uMaxHdr)), alpha);
      }
    `,
  });
}

/**
 * Evaluates the 3 canonical spell-circle lifecycle weights for normalized lifetime u in [0..1]:
 * - Cast-In Unfold (with overshoot): 0.00 <= u < 0.18
 * - Active Arcane Rotation/Pulse:    0.18 <= u < 0.82
 * - Harmonic Dissolve:               0.82 <= u <= 1.00
 */
function evalSpellCirclePhase(u: number): {
  unfold: number;
  unfoldOvershoot: number;
  active: number;
  dissolve: number;
  visibility: number;
  phaseIndex: 0 | 1 | 2;
} {
  const c = clamp(u, 0, 1);
  if (c < 0.18) {
    const a = c / 0.18;
    return {
      unfold: easeOutExpo(a),
      unfoldOvershoot: easeOutBack(a, 1.75),
      active: smoothstep(0.35, 1.0, a),
      dissolve: 0,
      visibility: lerp(0.28, 1.0, smoothstep(0, 0.45, a)),
      phaseIndex: 0,
    };
  }
  if (c < 0.82) {
    const a = (c - 0.18) / 0.64;
    return {
      unfold: 1.0,
      unfoldOvershoot: 1.0,
      active: 1.0,
      dissolve: 0,
      visibility: 1.0,
      phaseIndex: a >= 0 ? 1 : 1,
    };
  }
  const d = (c - 0.82) / 0.18;
  return {
    unfold: 1.0,
    unfoldOvershoot: lerp(1.0, 0.35, smoothstep(0, 1, d)),
    active: 1 - smoothstep(0, 1, d),
    dissolve: d,
    visibility: Math.pow(Math.max(0, 1 - d), 1.45),
    phaseIndex: 2,
  };
}

// ============================================================================
// 2. Pooled Slot State & Builder Context
// ============================================================================

interface SpellCircleSlot {
  readonly id: number;
  readonly kind: SpellCircleKind;
  readonly spec: SpellCircleSpec;
  readonly root: THREE.Group;
  readonly shadedMat: THREE.MeshBasicMaterial;
  readonly primaryMat: THREE.MeshBasicMaterial;
  readonly secondaryMat: THREE.MeshBasicMaterial;
  readonly darkCoreMat: THREE.MeshBasicMaterial;
  readonly fresnelMat: THREE.ShaderMaterial | null;
  readonly parts: Record<string, THREE.Object3D>;
  readonly partLists: Record<string, THREE.Object3D[]>;
  active: boolean;
  mode: 'timed' | 'synced';
  syncKey: string | number | null;
  syncStamp: number;
  syncState: 'unfolding' | 'active' | 'dissolving';
  age: number;
  duration: number;
  radius: number;
  yaw: number;
  intensity: number;
  spawnOrder: number;
  primaryRgb: [number, number, number];
  secondaryRgb: [number, number, number];
}

interface SpellCircleBuildCtx {
  readonly kind: SpellCircleKind;
  readonly spec: SpellCircleSpec;
  readonly root: THREE.Group;
  readonly shadedMat: THREE.MeshBasicMaterial;
  readonly primaryMat: THREE.MeshBasicMaterial;
  readonly secondaryMat: THREE.MeshBasicMaterial;
  readonly darkCoreMat: THREE.MeshBasicMaterial;
  readonly fresnelMat: THREE.ShaderMaterial | null;
  readonly trackGeo: <T extends THREE.BufferGeometry>(g: T) => T;
  readonly parts: Record<string, THREE.Object3D>;
  readonly partLists: Record<string, THREE.Object3D[]>;
}

// ============================================================================
// 3. Sculpted Spell-Circle Builders & Animators (Spliced from B17 Artisans)
// ============================================================================

// ============================================================================
// Solar Sanctum & Frost Domain Sculpted Spell Circles (B17 Artisan Fragment)
// Zero-import fragment spliced into Section 3 of src/render/spellCircleVfx.ts
// ============================================================================

const SF_SOLAR_PYLON_COUNT = 8;
const SF_SOLAR_EMBER_COUNT = 10;
const SF_FROST_OBELISK_COUNT = 6;
const SF_FROST_FLAKE_COUNT = 8;

const SF_EMBER_PHASES: readonly number[] = [
  0.03, 0.14, 0.27, 0.38, 0.49, 0.61, 0.72, 0.83, 0.91, 0.55,
];
const SF_EMBER_RADII: readonly number[] = [
  0.34, 0.76, 0.52, 0.84, 0.42, 0.68, 0.29, 0.80, 0.58, 0.46,
];
const SF_EMBER_SPEEDS: readonly number[] = [
  0.34, 0.28, 0.39, 0.31, 0.36, 0.29, 0.42, 0.33, 0.37, 0.30,
];
const SF_EMBER_ANGLES: readonly number[] = [
  0.0, 0.68, 1.32, 1.98, 2.61, 3.24, 3.89, 4.52, 5.18, 5.79,
];

const SF_FLAKE_PHASES: readonly number[] = [
  0.05, 0.19, 0.33, 0.47, 0.60, 0.74, 0.86, 0.96,
];
const SF_FLAKE_RADII: readonly number[] = [
  0.28, 0.66, 0.44, 0.78, 0.36, 0.72, 0.54, 0.84,
];
const SF_FLAKE_SPEEDS: readonly number[] = [
  0.24, 0.19, 0.27, 0.21, 0.25, 0.20, 0.28, 0.22,
];
const SF_FLAKE_ANGLES: readonly number[] = [
  0.25, 1.05, 1.84, 2.62, 3.41, 4.19, 4.98, 5.76,
];

/** Helper to attach a mesh with frustumCulled disabled and tracked geometry. */
function sfAddMesh(
  ctx: SpellCircleBuildCtx,
  parent: THREE.Object3D,
  geo: THREE.BufferGeometry,
  mat: THREE.Material,
  name: string,
): THREE.Mesh {
  const mesh = new THREE.Mesh(ctx.trackGeo(geo), mat);
  mesh.name = name;
  mesh.frustumCulled = false;
  parent.add(mesh);
  return mesh;
}

/** Pushes a single grounded beveled triangular-ridge bar in the XZ plane between (x0,z0) and (x1,z1). */
function sfPushBeveledBarXZ(
  pos: number[],
  idx: number[],
  x0: number,
  z0: number,
  x1: number,
  z1: number,
  halfWidth: number,
  y0: number,
  yTop: number,
  tipTaper = 0.85,
): void {
  const dx = x1 - x0;
  const dz = z1 - z0;
  const len = Math.hypot(dx, dz) || 1;
  const nx = -dz / len;
  const nz = dx / len;
  const hw0 = halfWidth;
  const hw1 = halfWidth * tipTaper;

  const b = pos.length / 3;
  pos.push(
    x0 + nx * hw0, y0, z0 + nz * hw0,
    x0, yTop, z0,
    x0 - nx * hw0, y0, z0 - nz * hw0,
    x1 + nx * hw1, y0, z1 + nz * hw1,
    x1, yTop, z1,
    x1 - nx * hw1, y0, z1 - nz * hw1,
  );
  idx.push(
    b + 0, b + 1, b + 3, b + 1, b + 4, b + 3,
    b + 1, b + 2, b + 4, b + 2, b + 5, b + 4,
    b + 2, b + 0, b + 5, b + 0, b + 3, b + 5,
    b + 0, b + 2, b + 1,
    b + 3, b + 4, b + 5,
  );
}

/** Builds a grounded beveled medallion disc in XZ sitting cleanly at yBase..yBase+height. */
function sfBuildMedallionDiscGeo(
  radius: number,
  yBase: number,
  height: number,
  sides: number,
  shade?: { baseHex: number; rimHex: number; metallicSpec?: number },
): THREE.BufferGeometry {
  const y0 = Math.max(0.008, yBase);
  const yTop = y0 + Math.max(0.004, height);
  const topR = radius * 0.84;
  const pos: number[] = [];
  const idx: number[] = [];

  // Ring 0: outer bottom skirt; Ring 1: beveled top plateau; center top & bottom
  for (let s = 0; s < sides; s++) {
    const a = (s / sides) * TAU;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    pos.push(ca * radius, y0, sa * radius);
  }
  for (let s = 0; s < sides; s++) {
    const a = (s / sides) * TAU;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    pos.push(ca * topR, yTop, sa * topR);
  }
  const cTop = sides * 2;
  const cBot = cTop + 1;
  pos.push(0, yTop + height * 0.12, 0);
  pos.push(0, y0, 0);

  for (let s = 0; s < sides; s++) {
    const sn = (s + 1) % sides;
    // Bevel wall
    idx.push(s, sides + s, sn, sn, sides + s, sides + sn);
    // Top cap
    idx.push(cTop, sides + sn, sides + s);
    // Bottom cap
    idx.push(cBot, s, sn);
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  indexed.setIndex(idx);
  const geo = indexed.toNonIndexed();
  indexed.dispose();
  geo.computeVertexNormals();
  if (shade) {
    return bakeCircleSculptedGeo(geo, shade.baseHex, shade.rimHex, {
      aoStrength: 0.22,
      metallicSpec: shade.metallicSpec ?? 0.52,
    });
  }
  return geo;
}

/** Builds a faceted diamond-section floating halo ringlet centered at local y = 0. */
function sfBuildFloatingHaloRingGeo(
  innerR: number,
  outerR: number,
  thickness: number,
  sides = 16,
): THREE.BufferGeometry {
  const halfT = thickness * 0.5;
  const midR = (innerR + outerR) * 0.5;
  const pos: number[] = [];
  const idx: number[] = [];

  for (let s = 0; s < sides; s++) {
    const a = (s / sides) * TAU;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    pos.push(
      ca * innerR, 0, sa * innerR,
      ca * midR, halfT, sa * midR,
      ca * outerR, 0, sa * outerR,
      ca * midR, -halfT, sa * midR,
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
  return geo;
}

/** Builds a sharp faceted double-ended bipyramid crystal mote centered at local origin. */
function sfBuildFacetedCrystalMoteGeo(
  radius: number,
  halfHeight: number,
  sides = 6,
): THREE.BufferGeometry {
  const pos: number[] = [];
  const idx: number[] = [];

  const topIdx = 0;
  const botIdx = 1;
  pos.push(0, halfHeight, 0);
  pos.push(0, -halfHeight, 0);

  for (let s = 0; s < sides; s++) {
    const a = (s / sides) * TAU;
    const waistMod = s % 2 === 0 ? 1.06 : 0.88;
    const yOff = s % 2 === 0 ? halfHeight * 0.14 : -halfHeight * 0.10;
    pos.push(Math.cos(a) * radius * waistMod, yOff, Math.sin(a) * radius * waistMod);
  }

  for (let s = 0; s < sides; s++) {
    const sn = (s + 1) % sides;
    const curr = 2 + s;
    const next = 2 + sn;
    idx.push(topIdx, next, curr);
    idx.push(botIdx, curr, next);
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
 * Builds an 8-spoke sculpted bifurcated snowflake branch mandala in XZ with two tiers
 * of angled V-chevrons per spoke, elevated cleanly at yBase..yBase+height.
 */
function sfBuildSnowflakeBranchesGeo(
  spokes: number,
  innerR: number,
  outerR: number,
  halfWidth: number,
  yBase: number,
  height: number,
  shade?: { baseHex: number; rimHex: number; metallicSpec?: number },
): THREE.BufferGeometry {
  const y0 = Math.max(0.008, yBase);
  const yTop = y0 + Math.max(0.004, height);
  const span = outerR - innerR;
  const pos: number[] = [];
  const idx: number[] = [];

  for (let i = 0; i < spokes; i++) {
    const a = (i / spokes) * TAU;
    const ca = Math.cos(a);
    const sa = Math.sin(a);

    // Primary crystalline radial spoke
    sfPushBeveledBarXZ(
      pos,
      idx,
      ca * innerR,
      sa * innerR,
      ca * outerR,
      sa * outerR,
      halfWidth,
      y0,
      yTop,
      0.52,
    );

    // Inner bifurcated V-chevron branches (r = 0.40 along spoke)
    const rIn = innerR + span * 0.38;
    const lenIn = span * 0.24;
    const ix0 = ca * rIn;
    const iz0 = sa * rIn;
    for (let side = -1; side <= 1; side += 2) {
      const ba = a + side * 0.80;
      sfPushBeveledBarXZ(
        pos,
        idx,
        ix0,
        iz0,
        ix0 + Math.cos(ba) * lenIn,
        iz0 + Math.sin(ba) * lenIn,
        halfWidth * 0.78,
        y0,
        yTop * 0.96,
        0.42,
      );
    }

    // Outer bifurcated V-chevron branches (r = 0.68 along spoke)
    const rOut = innerR + span * 0.68;
    const lenOut = span * 0.21;
    const ox0 = ca * rOut;
    const oz0 = sa * rOut;
    for (let side = -1; side <= 1; side += 2) {
      const ba = a + side * 0.74;
      sfPushBeveledBarXZ(
        pos,
        idx,
        ox0,
        oz0,
        ox0 + Math.cos(ba) * lenOut,
        oz0 + Math.sin(ba) * lenOut,
        halfWidth * 0.70,
        y0,
        yTop * 0.94,
        0.38,
      );
    }
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  indexed.setIndex(idx);
  const geo = indexed.toNonIndexed();
  indexed.dispose();
  geo.computeVertexNormals();
  if (shade) {
    return bakeCircleSculptedGeo(geo, shade.baseHex, shade.rimHex, {
      aoStrength: 0.18,
      metallicSpec: shade.metallicSpec ?? 0.64,
    });
  }
  return geo;
}

/** Builds a sculpted 6-pointed star-crystal hexagonal frost-flake mote centered at local origin. */
function sfBuildHexFrostFlakeGeo(
  radius: number,
  halfThickness: number,
): THREE.BufferGeometry {
  const pts = 12;
  const pos: number[] = [];
  const idx: number[] = [];

  const topIdx = 0;
  const botIdx = 1;
  pos.push(0, halfThickness, 0);
  pos.push(0, -halfThickness, 0);

  for (let i = 0; i < pts; i++) {
    const a = (i / pts) * TAU;
    const r = i % 2 === 0 ? radius : radius * 0.42;
    pos.push(Math.cos(a) * r, 0, Math.sin(a) * r);
  }

  for (let i = 0; i < pts; i++) {
    const inext = (i + 1) % pts;
    const c = 2 + i;
    const n = 2 + inext;
    idx.push(topIdx, n, c);
    idx.push(botIdx, c, n);
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  indexed.setIndex(idx);
  const geo = indexed.toNonIndexed();
  indexed.dispose();
  geo.computeVertexNormals();
  return geo;
}

// ----------------------------------------------------------------------------
// 3A. `solar_sanctum` — Brass-Gold Alchemical Sun-Mandala
// ----------------------------------------------------------------------------

function buildSolarSanctumSlot(ctx: SpellCircleBuildCtx): void {
  const { root, shadedMat, primaryMat, secondaryMat, darkCoreMat, fresnelMat } = ctx;

  // 1. Outer grounded concentric dark-bronze & burnished-gold plinth (yBase = 0.008..0.035)
  const outerRingGroup = new THREE.Group();
  outerRingGroup.name = 'solar_outer_ring_group';
  root.add(outerRingGroup);

  sfAddMesh(
    ctx,
    outerRingGroup,
    buildGroundRingXZGeo(0.86, 1.00, 0.008, 0.016, 48, {
      crestFreq: 8,
      crestAmp: 0.022,
      ridgeBias: 0.46,
      shade: { baseHex: 0x3b2511, rimHex: 0xdfa244, metallicSpec: 0.58 },
    }),
    shadedMat,
    'solar_bronze_outer_plinth',
  );
  sfAddMesh(
    ctx,
    outerRingGroup,
    buildGroundRingXZGeo(0.64, 0.85, 0.008, 0.009, 32),
    darkCoreMat,
    'solar_obsidian_channel',
  );
  sfAddMesh(
    ctx,
    outerRingGroup,
    buildGroundRingXZGeo(0.922, 0.950, 0.025, 0.010, 48, {
      crestFreq: 8,
      crestAmp: 0.020,
    }),
    primaryMat,
    'solar_hdr_corona_inlay',
  );
  sfAddMesh(
    ctx,
    outerRingGroup,
    buildGroundRingXZGeo(0.725, 0.768, 0.018, 0.011, 48, {
      crestFreq: 16,
      crestAmp: 0.014,
      shade: { baseHex: 0x7b521a, rimHex: 0xffd570, metallicSpec: 0.64 },
    }),
    shadedMat,
    'solar_mid_gold_caliper',
  );

  // 2. Interlaced 8-point alchemical sun-star + 16 radial sun-ray diamond spokes (yBase = 0.018..0.045)
  const starMandalaGroup = new THREE.Group();
  starMandalaGroup.name = 'solar_star_mandala_group';
  root.add(starMandalaGroup);

  sfAddMesh(
    ctx,
    starMandalaGroup,
    buildStarPolygonXZGeo(8, 3, 0.855, 0.024, 0.018, 0.016, {
      shade: { baseHex: 0x8f621f, rimHex: 0xffe084, metallicSpec: 0.64 },
    }),
    shadedMat,
    'solar_star_polygon_brass',
  );
  sfAddMesh(
    ctx,
    starMandalaGroup,
    buildStarPolygonXZGeo(8, 3, 0.855, 0.0085, 0.030, 0.009),
    primaryMat,
    'solar_star_polygon_hdr',
  );
  sfAddMesh(
    ctx,
    starMandalaGroup,
    buildRadialRuneSpokeGeo(0.44, 0.895, 0.024, 0.030, 0.015, 16, {
      midBias: 0.44,
      shade: { baseHex: 0x9c6d24, rimHex: 0xffe696, metallicSpec: 0.66 },
    }),
    shadedMat,
    'solar_16_sunray_spokes',
  );
  sfAddMesh(
    ctx,
    starMandalaGroup,
    buildRadialRuneSpokeGeo(0.43, 0.915, 0.010, 0.037, 0.009, 8, {
      midBias: 0.36,
    }),
    primaryMat,
    'solar_8_cardinal_hdr_rays',
  );

  // 3. Inner dark-core solar compass dial with razor gold inner bezel (yBase = 0.008..0.066)
  const compassDialGroup = new THREE.Group();
  compassDialGroup.name = 'solar_compass_dial_group';
  root.add(compassDialGroup);

  sfAddMesh(
    ctx,
    compassDialGroup,
    sfBuildMedallionDiscGeo(0.36, 0.009, 0.012, 24),
    darkCoreMat,
    'solar_compass_dark_core',
  );
  sfAddMesh(
    ctx,
    compassDialGroup,
    buildGroundRingXZGeo(0.355, 0.435, 0.008, 0.018, 32, {
      shade: { baseHex: 0x4f3214, rimHex: 0xf0b84e, metallicSpec: 0.60 },
    }),
    shadedMat,
    'solar_compass_bronze_collar',
  );
  sfAddMesh(
    ctx,
    compassDialGroup,
    buildGroundRingXZGeo(0.320, 0.358, 0.030, 0.011, 32),
    primaryMat,
    'solar_compass_razor_bezel',
  );
  sfAddMesh(
    ctx,
    compassDialGroup,
    buildRadialRuneSpokeGeo(0.06, 0.315, 0.034, 0.030, 0.015, 4, {
      midBias: 0.34,
      shade: { baseHex: 0xa57428, rimHex: 0xffeb9e, metallicSpec: 0.68 },
    }),
    shadedMat,
    'solar_compass_cardinal_rose',
  );
  sfAddMesh(
    ctx,
    compassDialGroup,
    buildRadialRuneSpokeGeo(0.08, 0.255, 0.015, 0.034, 0.010, 4, {
      angleOffset: Math.PI / 4,
      midBias: 0.36,
    }),
    secondaryMat,
    'solar_compass_diagonal_cross',
  );
  const centerBossRings: readonly LoftRing[] = [
    { y: 0.020, rx: 0.092, rz: 0.092 },
    { y: 0.036, rx: 0.082, rz: 0.082, sideFlare: 0.14 },
    { y: 0.056, rx: 0.044, rz: 0.044 },
    { y: 0.068, rx: 0.008, rz: 0.008 },
  ];
  sfAddMesh(
    ctx,
    compassDialGroup,
    buildCircleLoftGeo(centerBossRings, 8, 0x704a18, 0xffe082, { metallicSpec: 0.68 }),
    shadedMat,
    'solar_compass_center_boss',
  );

  // 4. 8 Orbiting Tapered Sun-Lance Border Pylons (pivoted at y = 0.008, local y >= 0)
  const pylonBodyRings: readonly LoftRing[] = [
    { y: 0.00, rx: 0.086, rz: 0.094, frontCrest: 0.018, backCrest: 0.016 },
    { y: 0.09, rx: 0.070, rz: 0.078, frontCrest: 0.016, backCrest: 0.014 },
    { y: 0.20, rx: 0.044, rz: 0.052, sideFlare: 0.12 },
    { y: 0.42, rx: 0.060, rz: 0.072, frontCrest: 0.022, backCrest: 0.020, sideFlare: 0.18 },
    { y: 0.62, rx: 0.036, rz: 0.046, frontCrest: 0.016, backCrest: 0.014 },
    { y: 0.78, rx: 0.005, rz: 0.007 },
  ];
  const pylonEdgeRings: readonly LoftRing[] = [
    { y: 0.14, rx: 0.016, rz: 0.062, frontCrest: 0.020, backCrest: 0.018 },
    { y: 0.42, rx: 0.022, rz: 0.086, frontCrest: 0.028, backCrest: 0.024 },
    { y: 0.64, rx: 0.014, rz: 0.054, frontCrest: 0.018, backCrest: 0.016 },
    { y: 0.82, rx: 0.003, rz: 0.006 },
  ];

  const sharedPylonBodyGeo = ctx.trackGeo(
    buildCircleLoftGeo(pylonBodyRings, 6, 0x3c2410, 0xedb34c, {
      aoStrength: 0.28,
      metallicSpec: 0.62,
    }),
  );
  const sharedPylonEdgeGeo = ctx.trackGeo(
    buildCircleLoftGeo(pylonEdgeRings, 6, 0xffd060, 0xfff0a0, {
      bakeColor: false,
    }),
  );
  const sharedHaloGeo = ctx.trackGeo(sfBuildFloatingHaloRingGeo(0.082, 0.106, 0.018, 16));

  const pylons: THREE.Object3D[] = [];
  const pylonHalos: THREE.Object3D[] = [];
  for (let i = 0; i < SF_SOLAR_PYLON_COUNT; i++) {
    const pylon = new THREE.Group();
    pylon.name = `solar_sun_lance_${i}`;
    pylon.position.set(0, 0.008, 0);
    pylon.frustumCulled = false;

    const bodyMesh = new THREE.Mesh(sharedPylonBodyGeo, shadedMat);
    bodyMesh.name = `solar_lance_body_${i}`;
    bodyMesh.frustumCulled = false;
    pylon.add(bodyMesh);

    const edgeMesh = new THREE.Mesh(sharedPylonEdgeGeo, primaryMat);
    edgeMesh.name = `solar_lance_edge_${i}`;
    edgeMesh.frustumCulled = false;
    pylon.add(edgeMesh);

    const haloMesh = new THREE.Mesh(sharedHaloGeo, primaryMat);
    haloMesh.name = `solar_lance_halo_${i}`;
    haloMesh.position.set(0, 0.56, 0);
    haloMesh.frustumCulled = false;
    pylon.add(haloMesh);

    root.add(pylon);
    pylons.push(pylon);
    pylonHalos.push(haloMesh);
  }

  // 5. 10 Rising Warm-Amber Faceted Ember Crystals (~+35% bolder silhouette for crisp read)
  const sharedEmberGeo = ctx.trackGeo(sfBuildFacetedCrystalMoteGeo(0.043, 0.076, 6));
  const embers: THREE.Object3D[] = [];
  for (let i = 0; i < SF_SOLAR_EMBER_COUNT; i++) {
    const emberMat = i % 3 === 0 ? primaryMat : secondaryMat;
    const ember = new THREE.Mesh(sharedEmberGeo, emberMat);
    ember.name = `solar_ember_${i}`;
    ember.position.set(0, 0.14, 0);
    ember.frustumCulled = false;
    root.add(ember);
    embers.push(ember);
  }

  // 6. Sculpted Low NormalBlending Fresnel Sanctuary Rim (local y in 0..0.44, mounted at y = 0.014)
  if (fresnelMat) {
    const skirtGeo = buildFresnelRimSkirtGeo(0.94, 0.008, 0.44, 0.07, 40, 8, 0.035);
    skirtGeo.translate(0, -0.008, 0);
    const skirtMesh = sfAddMesh(ctx, root, skirtGeo, fresnelMat, 'solar_fresnel_sanctum_rim');
    skirtMesh.position.set(0, 0.014, 0);
    ctx.parts.fresnelSkirt = skirtMesh;
  }

  ctx.parts.outerRingGroup = outerRingGroup;
  ctx.parts.starMandalaGroup = starMandalaGroup;
  ctx.parts.compassDialGroup = compassDialGroup;
  ctx.partLists.pylons = pylons;
  ctx.partLists.pylonHalos = pylonHalos;
  ctx.partLists.embers = embers;
}

function animateSolarSanctum(slot: SpellCircleSlot, u: number, t: number): void {
  const phase = evalSpellCirclePhase(u);
  const vis = phase.visibility;
  const rScale = slot.radius;
  const hScale = clamp(slot.radius / slot.spec.defaultRadius, 0.58, 1.85);

  const outerRingGroup = slot.parts.outerRingGroup;
  const starMandalaGroup = slot.parts.starMandalaGroup;
  const compassDialGroup = slot.parts.compassDialGroup;
  const fresnelSkirt = slot.parts.fresnelSkirt;
  const pylons = slot.partLists.pylons;
  const pylonHalos = slot.partLists.pylonHalos;
  const embers = slot.partLists.embers;

  // Unfold radial burst with overshoot -> active harmonic breath -> dissolve contraction
  const breathe = 1.0 + Math.sin(t * 2.6) * 0.016 * phase.active;
  const unfoldOuter = phase.phaseIndex === 2
    ? lerp(1.0, 0.72, smoothstep(0, 1, phase.dissolve))
    : lerp(0.22, 1.0, phase.unfoldOvershoot);
  const unfoldStar = phase.phaseIndex === 2
    ? lerp(1.0, 0.56, smoothstep(0, 1, phase.dissolve))
    : lerp(0.14, 1.0, phase.unfoldOvershoot);
  const unfoldCompass = phase.phaseIndex === 2
    ? lerp(1.0, 0.44, smoothstep(0, 1, phase.dissolve))
    : lerp(0.18, 1.0, phase.unfold);

  if (outerRingGroup) {
    const s = Math.max(0.05, rScale * unfoldOuter * breathe);
    outerRingGroup.scale.set(s, 1, s);
    outerRingGroup.rotation.y = t * 0.16;
  }
  if (starMandalaGroup) {
    const s = Math.max(0.05, rScale * unfoldStar);
    starMandalaGroup.scale.set(s, 1, s);
    starMandalaGroup.rotation.y = -t * 0.28 + (1 - phase.unfold) * 0.65;
  }
  if (compassDialGroup) {
    const s = Math.max(0.05, rScale * unfoldCompass * (1 + Math.sin(t * 3.8) * 0.022 * phase.active));
    compassDialGroup.scale.set(s, 1, s);
    compassDialGroup.rotation.y = t * 0.42;
  }

  // 8 orbiting tapered sun-lance border pylons (grounded cleanly at y = 0.008)
  if (pylons) {
    const orbitSpin = t * 0.34;
    const pylonOrbitR = rScale * 0.96 * (phase.phaseIndex === 2
      ? lerp(1.0, 0.68, smoothstep(0, 1, phase.dissolve))
      : lerp(0.45, 1.0, phase.unfold));

    for (let i = 0; i < pylons.length; i++) {
      const pylon = pylons[i];
      const baseAngle = (i / SF_SOLAR_PYLON_COUNT) * TAU;
      const a = baseAngle + orbitSpin;
      pylon.position.set(Math.cos(a) * pylonOrbitR, 0.008, Math.sin(a) * pylonOrbitR);
      // Orient lance crests tangent-radial toward sanctuary center
      pylon.rotation.set(0, -a + Math.PI * 0.5, 0);

      let rise = 1.0;
      if (phase.phaseIndex === 0) {
        const stagger = (i % 4) * 0.07;
        const p = clamp((u / 0.18 - stagger) / Math.max(0.1, 1 - stagger), 0, 1);
        rise = Math.max(0.015, easeOutBack(p, 1.45));
      } else if (phase.phaseIndex === 2) {
        rise = Math.max(0.015, lerp(1.0, 0.015, smoothstep(0, 1, phase.dissolve)));
      }
      const bob = 1.0 + Math.sin(t * 3.1 + i * 0.785) * 0.065 * phase.active;
      const wScale = hScale * lerp(0.55, 1.0, clamp(rise, 0, 1));
      pylon.scale.set(wScale, Math.max(0.015, hScale * rise * bob), wScale);

      if (pylonHalos && i < pylonHalos.length) {
        const halo = pylonHalos[i];
        halo.position.y = 0.56 + Math.sin(t * 4.2 + i * 0.9) * 0.045 * phase.active;
        halo.rotation.set(
          Math.sin(t * 2.1 + i) * 0.24,
          t * 1.4 + i * 0.7,
          Math.cos(t * 1.9 + i) * 0.22,
        );
      }
    }
  }

  // 10 rising warm-amber faceted ember crystals spiraling upward (extended +15% arc: y = 0.14..1.10)
  if (embers) {
    const emberVis = phase.active * vis;
    for (let i = 0; i < embers.length; i++) {
      const ember = embers[i];
      const rawPh = t * SF_EMBER_SPEEDS[i] + SF_EMBER_PHASES[i];
      const ph = rawPh - Math.floor(rawPh);
      const env = Math.sin(ph * Math.PI) * emberVis;
      const rad = rScale * SF_EMBER_RADII[i] * lerp(1.06, 0.82, ph);
      const ang = SF_EMBER_ANGLES[i] + ph * 2.15 + t * 0.22;
      const yPos = 0.14 + ph * 0.96 * hScale;

      ember.position.set(Math.cos(ang) * rad, yPos, Math.sin(ang) * rad);
      ember.rotation.set(t * 1.8 + i * 0.7, t * 2.6 + i * 1.1, t * 1.3 + i * 0.5);
      const es = Math.max(0.001, env * hScale * (0.78 + 0.28 * Math.sin(t * 5.0 + i)));
      ember.scale.setScalar(es);
      ember.visible = env > 0.02;
    }
  }

  // Sculpted NormalBlending Fresnel sanctuary rim (anchored at y = 0.014, clamped <= 1.80 HDR)
  const pulse = 0.88 + 0.12 * Math.sin(t * 4.2);
  const hdrFactor = clamp(slot.intensity * pulse * lerp(0.45, 1.0, phase.active) * vis, 0, 1.15);

  if (fresnelSkirt && slot.fresnelMat) {
    const rimExpand = phase.phaseIndex === 2
      ? lerp(1.0, 0.76, smoothstep(0, 1, phase.dissolve))
      : lerp(0.32, 1.0, phase.unfoldOvershoot);
    const rimHeight = phase.phaseIndex === 2
      ? Math.max(0.02, lerp(1.0, 0.04, smoothstep(0, 1, phase.dissolve)))
      : Math.max(0.02, phase.unfold);
    fresnelSkirt.scale.set(
      Math.max(0.05, rScale * rimExpand),
      Math.max(0.02, hScale * rimHeight * (1 + Math.sin(t * 2.8) * 0.05 * phase.active)),
      Math.max(0.05, rScale * rimExpand),
    );
    fresnelSkirt.rotation.y = -t * 0.12;
    slot.fresnelMat.uniforms.uTime.value = t;
    slot.fresnelMat.uniforms.uOpacity.value = clamp(0.76 * vis * slot.intensity, 0, 0.88);
    setCircleHDR(
      slot.fresnelMat.uniforms.uColor.value as THREE.Color,
      slot.primaryRgb[0] * hdrFactor,
      slot.primaryRgb[1] * hdrFactor,
      slot.primaryRgb[2] * hdrFactor,
      SPELL_CIRCLE_MAX_HDR,
    );
  }

  // Update slot materials cleanly with strict <= 1.80 HDR clamping
  setCircleHDR(
    slot.primaryMat.color,
    slot.primaryRgb[0] * hdrFactor,
    slot.primaryRgb[1] * hdrFactor,
    slot.primaryRgb[2] * hdrFactor,
    SPELL_CIRCLE_MAX_HDR,
  );
  setCircleHDR(
    slot.secondaryMat.color,
    slot.secondaryRgb[0] * hdrFactor,
    slot.secondaryRgb[1] * hdrFactor,
    slot.secondaryRgb[2] * hdrFactor,
    SPELL_CIRCLE_MAX_HDR,
  );
  slot.shadedMat.opacity = clamp(vis, 0, 1);
  slot.darkCoreMat.opacity = clamp(0.96 * vis, 0, 0.96);
  slot.primaryMat.opacity = clamp(0.94 * vis, 0, 0.94);
  slot.secondaryMat.opacity = clamp(0.90 * vis, 0, 0.90);
}

// ----------------------------------------------------------------------------
// 3B. `frost_domain` — Octagonal Cryo-Crystal Snowflake Seal
// ----------------------------------------------------------------------------

function buildFrostDomainSlot(ctx: SpellCircleBuildCtx): void {
  const { root, shadedMat, primaryMat, secondaryMat, darkCoreMat } = ctx;

  // 1. Grounded dark-slate & frosted-obsidian octagonal perimeter ring (sides = 8, yBase = 0.008)
  //    topped by razor pale-sapphire HDR frost rim (yBase = 0.022)
  const outerOctagonGroup = new THREE.Group();
  outerOctagonGroup.name = 'frost_outer_octagon_group';
  root.add(outerOctagonGroup);

  sfAddMesh(
    ctx,
    outerOctagonGroup,
    buildGroundRingXZGeo(0.84, 1.00, 0.008, 0.013, 8, {
      ridgeBias: 0.45,
      shade: { baseHex: 0x162436, rimHex: 0x8cdbff, metallicSpec: 0.62 },
    }),
    shadedMat,
    'frost_obsidian_octagon_ring',
  );
  sfAddMesh(
    ctx,
    outerOctagonGroup,
    buildGroundRingXZGeo(0.68, 0.84, 0.008, 0.009, 8),
    darkCoreMat,
    'frost_dark_cryo_trench',
  );
  sfAddMesh(
    ctx,
    outerOctagonGroup,
    buildGroundRingXZGeo(0.905, 0.944, 0.022, 0.010, 8),
    primaryMat,
    'frost_sapphire_hdr_rim',
  );
  sfAddMesh(
    ctx,
    outerOctagonGroup,
    buildGroundRingXZGeo(0.968, 0.992, 0.018, 0.008, 8),
    secondaryMat,
    'frost_outer_ice_bezel',
  );

  // 2. Crisp crystalline 8-spoke snowflake rune mandala (y = 0.018..0.044)
  const snowflakeGroup = new THREE.Group();
  snowflakeGroup.name = 'frost_snowflake_mandala_group';
  root.add(snowflakeGroup);

  sfAddMesh(
    ctx,
    snowflakeGroup,
    buildStarPolygonXZGeo(8, 3, 0.85, 0.019, 0.018, 0.011, {
      shade: { baseHex: 0x1f4468, rimHex: 0xb6ecff, metallicSpec: 0.66 },
    }),
    shadedMat,
    'frost_8pt_star_polygon',
  );
  sfAddMesh(
    ctx,
    snowflakeGroup,
    buildStarPolygonXZGeo(8, 2, 0.72, 0.010, 0.024, 0.008, {
      angleOffset: Math.PI / 8,
    }),
    primaryMat,
    'frost_inner_crystal_lattice',
  );
  sfAddMesh(
    ctx,
    snowflakeGroup,
    sfBuildSnowflakeBranchesGeo(8, 0.14, 0.88, 0.020, 0.022, 0.014, {
      baseHex: 0x26527a,
      rimHex: 0xd0f5ff,
      metallicSpec: 0.72,
    }),
    shadedMat,
    'frost_snowflake_branches_sculpt',
  );
  sfAddMesh(
    ctx,
    snowflakeGroup,
    sfBuildSnowflakeBranchesGeo(8, 0.16, 0.89, 0.0075, 0.032, 0.011),
    primaryMat,
    'frost_snowflake_branches_hdr',
  );

  // Central frosted dark-core octagonal sigil jewel
  sfAddMesh(
    ctx,
    snowflakeGroup,
    sfBuildMedallionDiscGeo(0.20, 0.009, 0.013, 8),
    darkCoreMat,
    'frost_center_dark_core',
  );
  sfAddMesh(
    ctx,
    snowflakeGroup,
    buildRadialRuneSpokeGeo(0.04, 0.25, 0.024, 0.028, 0.015, 8, {
      midBias: 0.42,
      shade: { baseHex: 0x326a96, rimHex: 0xe2f8ff, metallicSpec: 0.74 },
    }),
    shadedMat,
    'frost_center_star_gem',
  );
  const coreCrystalRings: readonly LoftRing[] = [
    { y: 0.020, rx: 0.072, rz: 0.072 },
    { y: 0.038, rx: 0.056, rz: 0.056, sideFlare: 0.16 },
    { y: 0.056, rx: 0.008, rz: 0.008 },
  ];
  sfAddMesh(
    ctx,
    snowflakeGroup,
    buildCircleLoftGeo(coreCrystalRings, 6, 0x8ad8ff, 0xe8fbff, { bakeColor: false }),
    secondaryMat,
    'frost_center_crystal_crown',
  );

  // 3. 2 Counter-Rotating Pale-Sapphire Inner Filigree Rings
  const filigreeInnerGroup = new THREE.Group();
  filigreeInnerGroup.name = 'frost_filigree_inner_group';
  root.add(filigreeInnerGroup);

  sfAddMesh(
    ctx,
    filigreeInnerGroup,
    buildGroundRingXZGeo(0.285, 0.345, 0.026, 0.011, 32, {
      crestFreq: 8,
      crestAmp: 0.075,
    }),
    primaryMat,
    'frost_filigree_inner_lace',
  );
  sfAddMesh(
    ctx,
    filigreeInnerGroup,
    buildRadialRuneSpokeGeo(0.22, 0.39, 0.014, 0.030, 0.010, 8, {
      angleOffset: Math.PI / 8,
      midBias: 0.46,
    }),
    secondaryMat,
    'frost_filigree_inner_teeth',
  );

  const filigreeMidGroup = new THREE.Group();
  filigreeMidGroup.name = 'frost_filigree_mid_group';
  root.add(filigreeMidGroup);

  sfAddMesh(
    ctx,
    filigreeMidGroup,
    buildGroundRingXZGeo(0.50, 0.568, 0.022, 0.012, 32, {
      crestFreq: 16,
      crestAmp: 0.055,
      shade: { baseHex: 0x244d73, rimHex: 0xc2f2ff, metallicSpec: 0.68 },
    }),
    shadedMat,
    'frost_filigree_mid_band',
  );
  sfAddMesh(
    ctx,
    filigreeMidGroup,
    buildGroundRingXZGeo(0.520, 0.546, 0.030, 0.009, 32, {
      crestFreq: 8,
      crestAmp: 0.050,
    }),
    primaryMat,
    'frost_filigree_mid_hdr',
  );
  sfAddMesh(
    ctx,
    filigreeMidGroup,
    buildRadialRuneSpokeGeo(0.555, 0.675, 0.016, 0.026, 0.010, 8, {
      midBias: 0.42,
    }),
    secondaryMat,
    'frost_filigree_mid_teeth',
  );

  // 4. 6 Rising Beveled Glacial-Ice Border Obelisks (pivoted at y = 0.008, local y >= 0)
  //    Each cluster: dark-slate footing + main hexagonal spire + HDR sapphire ridge + 2 leaning flank shards
  const obeliskFootRings: readonly LoftRing[] = [
    { y: 0.00, rx: 0.140, rz: 0.132, sideFlare: 0.12 },
    { y: 0.06, rx: 0.122, rz: 0.114 },
    { y: 0.12, rx: 0.095, rz: 0.088 },
  ];
  const obeliskMainRings: readonly LoftRing[] = [
    { y: 0.00, rx: 0.094, rz: 0.086, frontCrest: 0.018, backCrest: 0.014 },
    { y: 0.24, rx: 0.104, rz: 0.092, xOff: 0.008, frontCrest: 0.024, backCrest: 0.018, sideFlare: 0.16 },
    { y: 0.58, rx: 0.072, rz: 0.064, xOff: 0.014, frontCrest: 0.020, backCrest: 0.014 },
    { y: 0.78, rx: 0.036, rz: 0.032, xOff: 0.018 },
    { y: 0.90, rx: 0.005, rz: 0.005, xOff: 0.020 },
  ];
  const obeliskRimRings: readonly LoftRing[] = [
    { y: 0.08, rx: 0.022, rz: 0.098, frontCrest: 0.024, backCrest: 0.020 },
    { y: 0.34, rx: 0.026, rz: 0.106, xOff: 0.010, frontCrest: 0.028, backCrest: 0.022 },
    { y: 0.66, rx: 0.016, rz: 0.070, xOff: 0.015, frontCrest: 0.020, backCrest: 0.014 },
    { y: 0.92, rx: 0.003, rz: 0.005, xOff: 0.020 },
  ];
  // Tilted flank shards built via progressive loft xOff/zOff so base stays flat at y = 0.0 (never dips < 0!)
  const flankLeftRings: readonly LoftRing[] = [
    { y: 0.00, rx: 0.062, rz: 0.056, xOff: 0.045, zOff: 0.015 },
    { y: 0.16, rx: 0.064, rz: 0.054, xOff: 0.105, zOff: 0.038, sideFlare: 0.14 },
    { y: 0.36, rx: 0.038, rz: 0.034, xOff: 0.168, zOff: 0.062 },
    { y: 0.50, rx: 0.005, rz: 0.005, xOff: 0.212, zOff: 0.078 },
  ];
  const flankLeftGlintRings: readonly LoftRing[] = [
    { y: 0.12, rx: 0.014, rz: 0.058, xOff: 0.090, zOff: 0.032 },
    { y: 0.36, rx: 0.012, rz: 0.040, xOff: 0.168, zOff: 0.062 },
    { y: 0.52, rx: 0.003, rz: 0.005, xOff: 0.216, zOff: 0.080 },
  ];
  const flankRightRings: readonly LoftRing[] = [
    { y: 0.00, rx: 0.054, rz: 0.050, xOff: -0.042, zOff: 0.022 },
    { y: 0.14, rx: 0.052, rz: 0.046, xOff: -0.092, zOff: 0.048, sideFlare: 0.12 },
    { y: 0.28, rx: 0.030, rz: 0.028, xOff: -0.136, zOff: 0.072 },
    { y: 0.38, rx: 0.005, rz: 0.005, xOff: -0.166, zOff: 0.088 },
  ];

  const sharedFootGeo = ctx.trackGeo(
    buildCircleLoftGeo(obeliskFootRings, 6, 0x0e1928, 0x5ca8e0, {
      aoStrength: 0.30,
      metallicSpec: 0.48,
    }),
  );
  const sharedMainSpireGeo = ctx.trackGeo(
    buildCircleLoftGeo(obeliskMainRings, 6, 0x163452, 0x9ce8ff, {
      aoStrength: 0.26,
      metallicSpec: 0.72,
    }),
  );
  const sharedSpireRimGeo = ctx.trackGeo(
    buildCircleLoftGeo(obeliskRimRings, 6, 0x76d6ff, 0xe8fbff, { bakeColor: false }),
  );
  const sharedFlankLeftGeo = ctx.trackGeo(
    buildCircleLoftGeo(flankLeftRings, 6, 0x1c4064, 0xb2eeff, {
      aoStrength: 0.24,
      metallicSpec: 0.70,
    }),
  );
  const sharedFlankGlintGeo = ctx.trackGeo(
    buildCircleLoftGeo(flankLeftGlintRings, 6, 0xc0f2ff, 0xffffff, { bakeColor: false }),
  );
  const sharedFlankRightGeo = ctx.trackGeo(
    buildCircleLoftGeo(flankRightRings, 6, 0x193858, 0xa0e6ff, {
      aoStrength: 0.24,
      metallicSpec: 0.68,
    }),
  );

  const obelisks: THREE.Object3D[] = [];
  for (let i = 0; i < SF_FROST_OBELISK_COUNT; i++) {
    const obelisk = new THREE.Group();
    obelisk.name = `frost_glacial_obelisk_${i}`;
    obelisk.position.set(0, 0.008, 0);
    obelisk.frustumCulled = false;

    const footMesh = new THREE.Mesh(sharedFootGeo, shadedMat);
    footMesh.name = `frost_obelisk_foot_${i}`;
    footMesh.frustumCulled = false;
    obelisk.add(footMesh);

    const spireMesh = new THREE.Mesh(sharedMainSpireGeo, shadedMat);
    spireMesh.name = `frost_obelisk_spire_${i}`;
    spireMesh.frustumCulled = false;
    obelisk.add(spireMesh);

    const rimMesh = new THREE.Mesh(sharedSpireRimGeo, primaryMat);
    rimMesh.name = `frost_obelisk_rim_${i}`;
    rimMesh.frustumCulled = false;
    obelisk.add(rimMesh);

    const flankL = new THREE.Mesh(sharedFlankLeftGeo, shadedMat);
    flankL.name = `frost_obelisk_flankL_${i}`;
    flankL.frustumCulled = false;
    obelisk.add(flankL);

    const flankGlint = new THREE.Mesh(sharedFlankGlintGeo, secondaryMat);
    flankGlint.name = `frost_obelisk_glint_${i}`;
    flankGlint.frustumCulled = false;
    obelisk.add(flankGlint);

    const flankR = new THREE.Mesh(sharedFlankRightGeo, shadedMat);
    flankR.name = `frost_obelisk_flankR_${i}`;
    flankR.frustumCulled = false;
    obelisk.add(flankR);

    root.add(obelisk);
    obelisks.push(obelisk);
  }

  // 5. 8 Drifting Hexagonal Frost-Flake Motes
  const sharedFlakeGeo = ctx.trackGeo(sfBuildHexFrostFlakeGeo(0.052, 0.012));
  const flakes: THREE.Object3D[] = [];
  for (let i = 0; i < SF_FROST_FLAKE_COUNT; i++) {
    const flakeMat = i % 2 === 0 ? primaryMat : secondaryMat;
    const flake = new THREE.Mesh(sharedFlakeGeo, flakeMat);
    flake.name = `frost_flake_mote_${i}`;
    flake.position.set(0, 0.14, 0);
    flake.frustumCulled = false;
    root.add(flake);
    flakes.push(flake);
  }

  ctx.parts.outerOctagonGroup = outerOctagonGroup;
  ctx.parts.snowflakeGroup = snowflakeGroup;
  ctx.parts.filigreeInnerGroup = filigreeInnerGroup;
  ctx.parts.filigreeMidGroup = filigreeMidGroup;
  ctx.partLists.obelisks = obelisks;
  ctx.partLists.flakes = flakes;
}

function animateFrostDomain(slot: SpellCircleSlot, u: number, t: number): void {
  const phase = evalSpellCirclePhase(u);
  const vis = phase.visibility;
  const rScale = slot.radius;
  const hScale = clamp(slot.radius / slot.spec.defaultRadius, 0.58, 1.85);

  const outerOctagonGroup = slot.parts.outerOctagonGroup;
  const snowflakeGroup = slot.parts.snowflakeGroup;
  const filigreeInnerGroup = slot.parts.filigreeInnerGroup;
  const filigreeMidGroup = slot.parts.filigreeMidGroup;
  const obelisks = slot.partLists.obelisks;
  const flakes = slot.partLists.flakes;

  const crystalPulse = 1.0 + Math.sin(t * 2.2) * 0.014 * phase.active;
  const unfoldOuter = phase.phaseIndex === 2
    ? lerp(1.0, 0.74, smoothstep(0, 1, phase.dissolve))
    : lerp(0.20, 1.0, phase.unfoldOvershoot);
  const unfoldSnow = phase.phaseIndex === 2
    ? lerp(1.0, 0.58, smoothstep(0, 1, phase.dissolve))
    : lerp(0.14, 1.0, phase.unfoldOvershoot);
  const unfoldFiligree = phase.phaseIndex === 2
    ? lerp(1.0, 0.48, smoothstep(0, 1, phase.dissolve))
    : lerp(0.16, 1.0, phase.unfold);

  if (outerOctagonGroup) {
    const s = Math.max(0.05, rScale * unfoldOuter * crystalPulse);
    outerOctagonGroup.scale.set(s, 1, s);
    outerOctagonGroup.rotation.y = Math.PI / 8 + t * 0.06;
  }
  if (snowflakeGroup) {
    const s = Math.max(0.05, rScale * unfoldSnow);
    snowflakeGroup.scale.set(s, 1, s);
    snowflakeGroup.rotation.y = -t * 0.14 + (1 - phase.unfold) * 0.52;
  }
  // 2 counter-rotating pale-sapphire inner filigree rings
  if (filigreeInnerGroup) {
    const s = Math.max(0.05, rScale * unfoldFiligree * (1 + Math.sin(t * 3.4) * 0.02 * phase.active));
    filigreeInnerGroup.scale.set(s, 1, s);
    filigreeInnerGroup.rotation.y = -t * 0.58;
  }
  if (filigreeMidGroup) {
    const s = Math.max(0.05, rScale * unfoldFiligree * (1 - Math.sin(t * 3.4) * 0.016 * phase.active));
    filigreeMidGroup.scale.set(s, 1, s);
    filigreeMidGroup.rotation.y = t * 0.38;
  }

  // 6 rising beveled glacial-ice border obelisks (grounded cleanly at y = 0.008)
  if (obelisks) {
    const obeliskR = rScale * 0.94 * (phase.phaseIndex === 2
      ? lerp(1.0, 0.72, smoothstep(0, 1, phase.dissolve))
      : lerp(0.55, 1.0, phase.unfold));
    const ringDrift = t * 0.06;

    for (let i = 0; i < obelisks.length; i++) {
      const obelisk = obelisks[i];
      const a = (i / SF_FROST_OBELISK_COUNT) * TAU + Math.PI / 6 + ringDrift;
      obelisk.position.set(Math.cos(a) * obeliskR, 0.008, Math.sin(a) * obeliskR);
      // Face sculpted crystal front inward toward seal center
      obelisk.rotation.set(0, -a - Math.PI * 0.5, 0);

      let surge = 1.0;
      if (phase.phaseIndex === 0) {
        const stagger = (i % 3) * 0.09;
        const p = clamp((u / 0.18 - stagger) / Math.max(0.1, 1 - stagger), 0, 1);
        surge = Math.max(0.015, easeOutBack(p, 1.65));
      } else if (phase.phaseIndex === 2) {
        surge = Math.max(0.015, lerp(1.0, 0.015, smoothstep(0, 1, phase.dissolve)));
      }
      const crystalBreathe = 1.0 + Math.sin(t * 2.5 + i * 1.047) * 0.048 * phase.active;
      const heightVariant = i % 2 === 0 ? 1.04 : 0.92;
      const xzScale = hScale * lerp(0.62, 1.0, clamp(surge, 0, 1));
      obelisk.scale.set(
        xzScale,
        Math.max(0.015, hScale * heightVariant * surge * crystalBreathe),
        xzScale,
      );
    }
  }

  // 8 drifting hexagonal frost-flake motes rising and spiraling gently above the seal
  if (flakes) {
    const flakeVis = phase.active * vis;
    for (let i = 0; i < flakes.length; i++) {
      const flake = flakes[i];
      const rawPh = t * SF_FLAKE_SPEEDS[i] + SF_FLAKE_PHASES[i];
      const ph = rawPh - Math.floor(rawPh);
      const env = Math.sin(ph * Math.PI) * flakeVis;
      const driftR = rScale * SF_FLAKE_RADII[i] * (0.94 + 0.12 * Math.sin(ph * TAU + i));
      const ang = SF_FLAKE_ANGLES[i] - ph * 1.45 - t * 0.18;
      const yPos = 0.12 + ph * 0.84 * hScale;

      flake.position.set(Math.cos(ang) * driftR, yPos, Math.sin(ang) * driftR);
      flake.rotation.set(
        Math.sin(t * 1.5 + i * 0.9) * 0.42,
        t * 1.6 + i * 0.8,
        Math.cos(t * 1.3 + i * 1.1) * 0.36,
      );
      const fs = Math.max(0.001, env * hScale * (0.82 + 0.22 * Math.cos(t * 3.8 + i)));
      flake.scale.setScalar(fs);
      flake.visible = env > 0.02;
    }
  }

  // Update slot materials cleanly with strict <= 1.80 HDR clamping
  const frostShimmer = 0.88 + 0.12 * Math.sin(t * 3.6);
  const hdrFactor = clamp(slot.intensity * frostShimmer * lerp(0.42, 1.0, phase.active) * vis, 0, 1.15);

  setCircleHDR(
    slot.primaryMat.color,
    slot.primaryRgb[0] * hdrFactor,
    slot.primaryRgb[1] * hdrFactor,
    slot.primaryRgb[2] * hdrFactor,
    SPELL_CIRCLE_MAX_HDR,
  );
  setCircleHDR(
    slot.secondaryMat.color,
    slot.secondaryRgb[0] * hdrFactor,
    slot.secondaryRgb[1] * hdrFactor,
    slot.secondaryRgb[2] * hdrFactor,
    SPELL_CIRCLE_MAX_HDR,
  );
  slot.shadedMat.opacity = clamp(vis, 0, 1);
  slot.darkCoreMat.opacity = clamp(0.96 * vis, 0, 0.96);
  slot.primaryMat.opacity = clamp(0.94 * vis, 0, 0.94);
  slot.secondaryMat.opacity = clamp(0.90 * vis, 0, 0.90);
}

// ============================================================================
// 3B. Storm Conduit & Eclipse Rift Seal — Sculpted Builders & Animators
// ============================================================================

const SE_MONOLITH_SCALES: readonly number[] = [1.08, 0.88, 1.14, 0.92, 1.05, 0.96];
const SE_MONOLITH_TILT_SIGN: readonly number[] = [1, -1, 1, -1, 1, -1];
const SE_ARC_FREQ: readonly number[] = [10.4, 12.1, 9.3, 11.6, 13.2, 9.8, 11.9, 10.7];
const SE_ARC_PHASE: readonly number[] = [0.0, 1.37, 2.81, 4.19, 0.73, 2.15, 3.64, 5.11];

/**
 * Builds a faceted beveled torus ring in XZ centered at `yCenter` with crisp diamond cross-section.
 */
function seBuildBeveledTorusGeo(
  majorR: number,
  minorR: number,
  radialSegs: number,
  yCenter: number,
  shade?: { baseHex: number; rimHex: number; metallicSpec?: number },
): THREE.BufferGeometry {
  const pos: number[] = [];
  const idx: number[] = [];
  const tubular = 4;

  for (let i = 0; i < radialSegs; i++) {
    const a = (i / radialSegs) * TAU;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    for (let j = 0; j < tubular; j++) {
      const b = (j / tubular) * TAU;
      const r = majorR + Math.cos(b) * minorR;
      const y = yCenter + Math.sin(b) * minorR * 0.86;
      pos.push(ca * r, y, sa * r);
    }
  }

  for (let i = 0; i < radialSegs; i++) {
    const inext = (i + 1) % radialSegs;
    const rowA = i * tubular;
    const rowB = inext * tubular;
    for (let j = 0; j < tubular; j++) {
      const jnext = (j + 1) % tubular;
      idx.push(rowA + j, rowB + j, rowA + jnext);
      idx.push(rowA + jnext, rowB + j, rowB + jnext);
    }
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  indexed.setIndex(idx);
  const geo = indexed.toNonIndexed();
  indexed.dispose();
  geo.computeVertexNormals();
  if (shade) {
    return bakeCircleSculptedGeo(geo, shade.baseHex, shade.rimHex, {
      aoStrength: 0.22,
      metallicSpec: shade.metallicSpec ?? 0.68,
    });
  }
  return geo;
}

/**
 * Builds 3 razor-faceted swept brass discharge fins arrayed 120 deg around a Tesla relay spire.
 */
function seBuildTeslaFinGeo(
  shade: { baseHex: number; rimHex: number; metallicSpec?: number },
): THREE.BufferGeometry {
  const pos: number[] = [];
  const idx: number[] = [];
  const finCount = 3;

  // Profile stations from lower collar to sharp upper barb tip: [y, rInner, rOuter, halfThick]
  const stations: readonly (readonly [number, number, number, number])[] = [
    [0.14, 0.056, 0.088, 0.011],
    [0.24, 0.050, 0.132, 0.012],
    [0.36, 0.048, 0.156, 0.010],
    [0.47, 0.054, 0.142, 0.008],
    [0.56, 0.042, 0.096, 0.004],
  ];

  for (let f = 0; f < finCount; f++) {
    const a = (f / finCount) * TAU + Math.PI / 6;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const px = -sa;
    const pz = ca;
    const baseV = pos.length / 3;

    for (let s = 0; s < stations.length; s++) {
      const [y, ri, ro, ht] = stations[s];
      const rm = lerp(ri, ro, 0.52);
      pos.push(
        ca * ri, y, sa * ri,                   // 0: inner root edge
        ca * rm + px * ht, y, sa * rm + pz * ht, // 1: left bevel ridge
        ca * ro, y, sa * ro,                   // 2: razor outer edge
        ca * rm - px * ht, y, sa * rm - pz * ht, // 3: right bevel ridge
      );
    }

    for (let s = 0; s < stations.length - 1; s++) {
      const rA = baseV + s * 4;
      const rB = baseV + (s + 1) * 4;
      for (let p = 0; p < 4; p++) {
        const pn = (p + 1) % 4;
        idx.push(rA + p, rA + pn, rB + p);
        idx.push(rA + pn, rB + pn, rB + p);
      }
    }

    // Cap bottom and razor apex cleanly
    const topV = baseV + (stations.length - 1) * 4;
    idx.push(baseV + 0, baseV + 2, baseV + 1, baseV + 0, baseV + 3, baseV + 2);
    idx.push(topV + 0, topV + 1, topV + 2, topV + 0, topV + 2, topV + 3);
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  indexed.setIndex(idx);
  const geo = indexed.toNonIndexed();
  indexed.dispose();
  geo.computeVertexNormals();
  return bakeCircleSculptedGeo(geo, shade.baseHex, shade.rimHex, {
    aoStrength: 0.22,
    metallicSpec: shade.metallicSpec ?? 0.74,
  });
}

/**
 * Builds a sharp faceted crystal discharge orb centered at `(0, yCenter, 0)`.
 */
function seBuildFacetedCrownOrbGeo(radius: number, yCenter: number): THREE.BufferGeometry {
  const src = new THREE.IcosahedronGeometry(radius, 0);
  const geo = src.index ? src.toNonIndexed() : src.clone();
  src.dispose();
  geo.translate(0, yCenter, 0);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a unit-length (`z = 0..1`) jagged 3D faceted diamond-section lightning arc ribbon.
 * Endpoints are pinned at `(0, 0, 0)` and `(0, 0, 1)` so `scale.z` spans any exact distance.
 */
function seBuildLightningArcGeo(
  segments: number,
  zigAmp: number,
  halfWidth: number,
  seed: number,
): THREE.BufferGeometry {
  const pos: number[] = [];
  const idx: number[] = [];
  const ringPts = 4;

  for (let i = 0; i <= segments; i++) {
    const u = i / segments;
    const env = Math.sin(u * Math.PI);
    const sign = i % 2 === 0 ? 1 : -1;
    const jx =
      i === 0 || i === segments
        ? 0
        : sign * zigAmp * env * (0.68 + 0.32 * Math.sin(seed * 7.3 + i * 2.9));
    const jy =
      i === 0 || i === segments
        ? 0
        : zigAmp * 0.42 * env * Math.cos(seed * 5.1 + i * 3.7);
    const w = Math.max(0.003, halfWidth * (0.28 + 0.85 * Math.pow(env, 0.55)));

    pos.push(
      jx, jy + w, u,
      jx + w, jy, u,
      jx, jy - w, u,
      jx - w, jy, u,
    );
  }

  for (let i = 0; i < segments; i++) {
    const a = i * ringPts;
    const b = (i + 1) * ringPts;
    for (let p = 0; p < ringPts; p++) {
      const pn = (p + 1) % ringPts;
      idx.push(a + p, b + p, a + pn);
      idx.push(a + pn, b + p, b + pn);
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
 * Builds jagged beveled arcane fracture lines in the XZ plane for the sundered-moon cleft gaps.
 */
function seBuildArcaneFractureGeo(
  angles: readonly number[],
  rStart: number,
  rEnd: number,
  halfWidth: number,
  yBase: number,
  height: number,
): THREE.BufferGeometry {
  const y0 = Math.max(0.008, yBase);
  const yTop = y0 + Math.max(0.004, height);
  const pos: number[] = [];
  const idx: number[] = [];
  const segs = 5;

  const pushStrip = (ptsX: readonly number[], ptsZ: readonly number[], widthScale: number): void => {
    const n = ptsX.length;
    const baseV = pos.length / 3;
    for (let i = 0; i < n; i++) {
      const u = i / Math.max(1, n - 1);
      const prev = Math.max(0, i - 1);
      const next = Math.min(n - 1, i + 1);
      const dx = ptsX[next] - ptsX[prev];
      const dz = ptsZ[next] - ptsZ[prev];
      const len = Math.hypot(dx, dz) || 1;
      const nx = -dz / len;
      const nz = dx / len;
      const w = halfWidth * widthScale * (0.28 + 0.82 * Math.sin(u * Math.PI));
      const h = lerp(y0 + 0.003, yTop, 0.35 + 0.65 * Math.sin(u * Math.PI));
      pos.push(
        ptsX[i] + nx * w, y0, ptsZ[i] + nz * w,
        ptsX[i], h, ptsZ[i],
        ptsX[i] - nx * w, y0, ptsZ[i] - nz * w,
      );
    }
    for (let i = 0; i < n - 1; i++) {
      const a = baseV + i * 3;
      const b = baseV + (i + 1) * 3;
      idx.push(
        a + 0, a + 1, b + 0, a + 1, b + 1, b + 0,
        a + 1, a + 2, b + 1, a + 2, b + 2, b + 1,
        a + 2, a + 0, b + 2, a + 0, b + 0, b + 2,
      );
    }
  };

  for (let k = 0; k < angles.length; k++) {
    const a = angles[k];
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const px = -sa;
    const pz = ca;
    const mainX: number[] = [];
    const mainZ: number[] = [];
    for (let s = 0; s <= segs; s++) {
      const u = s / segs;
      const r = lerp(rStart, rEnd, u);
      const zig =
        s === 0 || s === segs
          ? 0
          : (s % 2 === 0 ? 1 : -1) * 0.028 * Math.sin(u * Math.PI) * (k % 2 === 0 ? 1 : -1);
      mainX.push(ca * r + px * zig);
      mainZ.push(sa * r + pz * zig);
    }
    pushStrip(mainX, mainZ, 1.0);

    // Secondary fractured fork branching off the midpoint
    const midX = mainX[2];
    const midZ = mainZ[2];
    const forkDir = k % 2 === 0 ? 1 : -1;
    const forkA = a + forkDir * 0.24;
    const forkX = [
      midX,
      midX + Math.cos(forkA) * 0.11,
      midX + Math.cos(forkA + forkDir * 0.12) * 0.20,
    ];
    const forkZ = [
      midZ,
      midZ + Math.sin(forkA) * 0.11,
      midZ + Math.sin(forkA + forkDir * 0.12) * 0.20,
    ];
    pushStrip(forkX, forkZ, 0.72);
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
 * Builds an asymmetric sculpted angular void-stone monolith shard (`y >= 0.018`).
 */
function seBuildVoidMonolithGeo(
  height: number,
  width: number,
  variant: number,
): THREE.BufferGeometry {
  const leanX = (variant - 1) * 0.026;
  const leanZ = variant === 1 ? -0.028 : 0.024;
  const rings: LoftRing[] = [
    { y: 0.018, rx: width * 0.22, rz: width * 0.18, xOff: -leanX * 0.35, zOff: -leanZ * 0.35 },
    {
      y: height * 0.18,
      rx: width * 0.68,
      rz: width * 0.56,
      xOff: -leanX * 0.15,
      zOff: leanZ * 0.25,
      frontCrest: width * 0.22,
      backCrest: width * 0.16,
      sideFlare: 0.12,
    },
    {
      y: height * 0.44,
      rx: width * 0.96,
      rz: width * 0.78,
      xOff: leanX * 0.35,
      zOff: leanZ * 0.55,
      frontCrest: width * 0.34,
      backCrest: width * 0.24,
      sideFlare: 0.18,
    },
    {
      y: height * 0.68,
      rx: width * 0.84,
      rz: width * 0.64,
      xOff: leanX * 0.75,
      zOff: leanZ * 0.35,
      frontCrest: width * 0.28,
      backCrest: width * 0.18,
      sideFlare: 0.14,
    },
    {
      y: height * 0.88,
      rx: width * 0.44,
      rz: width * 0.32,
      xOff: leanX * 1.15,
      zOff: -leanZ * 0.15,
      frontCrest: width * 0.16,
    },
    {
      y: height,
      rx: width * 0.09,
      rz: width * 0.07,
      xOff: leanX * 1.4,
      zOff: -leanZ * 0.32,
    },
  ];
  return buildCircleLoftGeo(rings, 6, 0x150c24, 0x8e56cc, {
    aoStrength: 0.28,
    metallicSpec: 0.58,
  });
}

/**
 * Builds luminous amethyst rune-seam bevel inlays hugging the monolith's front & back knife crests.
 */
function seBuildMonolithRuneSeamGeo(
  height: number,
  width: number,
  variant: number,
): THREE.BufferGeometry {
  const leanX = (variant - 1) * 0.026;
  const leanZ = variant === 1 ? -0.028 : 0.024;
  const pos: number[] = [];
  const idx: number[] = [];

  const stations: readonly (readonly [number, number, number, number])[] = [
    [height * 0.14, width * 0.66, -leanX * 0.15, leanZ * 0.25],
    [height * 0.44, width * 1.06, leanX * 0.35, leanZ * 0.55],
    [height * 0.68, width * 0.90, leanX * 0.75, leanZ * 0.35],
    [height * 0.85, width * 0.46, leanX * 1.10, -leanZ * 0.12],
  ];

  // Two vertical rune-seam crystals (front +Z crest and back -Z crest)
  for (let side = -1; side <= 1; side += 2) {
    const baseV = pos.length / 3;
    for (let i = 0; i < stations.length; i++) {
      const [y, r, xo, zo] = stations[i];
      const hw = i === 0 || i === stations.length - 1 ? 0.005 : 0.014;
      const zFace = zo + side * (r * 0.94);
      const zPeak = zo + side * (r * 1.12);
      pos.push(
        xo - hw, y, zFace,
        xo, y, zPeak,
        xo + hw, y, zFace,
      );
    }
    for (let i = 0; i < stations.length - 1; i++) {
      const a = baseV + i * 3;
      const b = baseV + (i + 1) * 3;
      idx.push(
        a + 0, a + 1, b + 0, a + 1, b + 1, b + 0,
        a + 1, a + 2, b + 1, a + 2, b + 2, b + 1,
        a + 2, a + 0, b + 2, a + 0, b + 0, b + 2,
      );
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
 * Builds the stark pitch-ink beveled obsidian core vortex disc at center (`y >= 0.012`).
 */
function seBuildVortexCoreDiscGeo(
  radius: number,
  yBase: number,
  height: number,
  sides = 24,
): THREE.BufferGeometry {
  const y0 = Math.max(0.010, yBase);
  const yRim = y0 + height;
  const yBasin = y0 + height * 0.56;
  const rInner = radius * 0.72;
  const pos: number[] = [];
  const idx: number[] = [];

  // Center vertex at bottom basin (0) and top basin (1)
  pos.push(0, y0, 0);
  pos.push(0, yBasin, 0);

  for (let s = 0; s < sides; s++) {
    const a = (s / sides) * TAU;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const flute = 1 + 0.025 * Math.cos(a * 6);
    const ro = radius * flute;
    const ri = rInner * flute;
    pos.push(
      ca * ro, y0, sa * ro,     // +0: outer grounded base
      ca * ro * 0.94, yRim, sa * ro * 0.94, // +1: raised beveled rim
      ca * ri, yBasin, sa * ri, // +2: recessed obsidian basin lip
    );
  }

  for (let s = 0; s < sides; s++) {
    const sn = (s + 1) % sides;
    const a = 2 + s * 3;
    const b = 2 + sn * 3;
    // Outer bevel slope
    idx.push(a + 0, b + 0, a + 1, a + 1, b + 0, b + 1);
    // Inner basin slope
    idx.push(a + 1, b + 1, a + 2, a + 2, b + 1, b + 2);
    // Top recessed pitch-ink core cap
    idx.push(1, a + 2, b + 2);
    // Grounded underside
    idx.push(0, b + 0, a + 0);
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
 * Builds `count` spiraling razor-beveled eclipse-vortex vanes sweeping around the pitch-ink core
 * without obscuring the dark singularity center.
 */
function seBuildSpiralVortexVaneGeo(
  innerR: number,
  outerR: number,
  arcSweep: number,
  maxHalfWidth: number,
  yBase: number,
  height: number,
  segs: number,
  count: number,
  angleOffset = 0,
): THREE.BufferGeometry {
  const y0 = Math.max(0.010, yBase);
  const yTop = y0 + Math.max(0.005, height);
  const pos: number[] = [];
  const idx: number[] = [];

  for (let v = 0; v < count; v++) {
    const aBase = angleOffset + (v / count) * TAU;
    const baseV = pos.length / 3;

    for (let s = 0; s <= segs; s++) {
      const u = s / segs;
      const r = lerp(innerR, outerR, Math.pow(u, 0.88));
      const a = aBase + u * arcSweep;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const profile = Math.sin(u * Math.PI);
      const hw = Math.max(0.003, maxHalfWidth * Math.pow(profile, 0.72));
      const yPeak = lerp(y0 + 0.004, yTop, 0.25 + 0.75 * profile);

      pos.push(
        ca * Math.max(0.04, r - hw), y0, sa * Math.max(0.04, r - hw),
        ca * r, yPeak, sa * r,
        ca * (r + hw), y0, sa * (r + hw),
      );
    }

    for (let s = 0; s < segs; s++) {
      const a = baseV + s * 3;
      const b = baseV + (s + 1) * 3;
      idx.push(
        a + 0, a + 1, b + 0, a + 1, b + 1, b + 0,
        a + 1, a + 2, b + 1, a + 2, b + 2, b + 1,
        a + 2, a + 0, b + 2, a + 0, b + 0, b + 2,
      );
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

/** Helper to attach a descriptively named mesh with frustumCulled disabled (uses pre-tracked geo). */
function seAddMesh(
  parent: THREE.Object3D,
  geo: THREE.BufferGeometry,
  mat: THREE.Material,
  name: string,
): THREE.Mesh {
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = name;
  mesh.frustumCulled = false;
  parent.add(mesh);
  return mesh;
}

// ----------------------------------------------------------------------------
// Storm Conduit (`storm_conduit`) Builder & Animator
// ----------------------------------------------------------------------------

function buildStormConduitSlot(ctx: SpellCircleBuildCtx): void {
  const { root, shadedMat, primaryMat, secondaryMat, darkCoreMat, trackGeo, parts, partLists } = ctx;

  // 1. Grounded Outer Ward Ring Assembly (gunmetal + burnished brass + cobalt HDR trace)
  const wardGroup = new THREE.Group();
  wardGroup.name = 'storm_ward_ring';

  const outerSteelGeo = trackGeo(
    buildGroundRingXZGeo(0.89, 1.0, 0.008, 0.024, 48, {
      crestFreq: 8,
      crestAmp: 0.022,
      ridgeBias: 0.48,
      shade: { baseHex: 0x1b2333, rimHex: 0x628ec8, metallicSpec: 0.66 },
    }),
  );
  seAddMesh(wardGroup, outerSteelGeo, shadedMat, 'storm_outer_steel_ring');

  const brassCollarGeo = trackGeo(
    buildGroundRingXZGeo(0.815, 0.895, 0.012, 0.022, 48, {
      crestFreq: 16,
      crestAmp: 0.016,
      ridgeBias: 0.52,
      shade: { baseHex: 0x997332, rimHex: 0xedd082, metallicSpec: 0.74 },
    }),
  );
  seAddMesh(wardGroup, brassCollarGeo, shadedMat, 'storm_brass_collar_ring');

  const outerTraceGeo = trackGeo(
    buildGroundRingXZGeo(0.935, 0.964, 0.022, 0.014, 48, {
      crestFreq: 8,
      crestAmp: 0.02,
      ridgeBias: 0.5,
    }),
  );
  seAddMesh(wardGroup, outerTraceGeo, primaryMat, 'storm_outer_cobalt_trace');

  const brassSpokesGeo = trackGeo(
    buildRadialRuneSpokeGeo(0.73, 0.99, 0.026, 0.012, 0.022, 8, {
      angleOffset: Math.PI / 8,
      midBias: 0.55,
      shade: { baseHex: 0x8e692c, rimHex: 0xefcd7e, metallicSpec: 0.72 },
    }),
  );
  seAddMesh(wardGroup, brassSpokesGeo, shadedMat, 'storm_brass_radial_spokes');

  const cobaltTicksGeo = trackGeo(
    buildRadialRuneSpokeGeo(0.835, 0.945, 0.011, 0.024, 0.012, 16, {
      angleOffset: Math.PI / 16,
      midBias: 0.52,
    }),
  );
  seAddMesh(wardGroup, cobaltTicksGeo, primaryMat, 'storm_cobalt_ward_ticks');

  root.add(wardGroup);
  parts.wardGroup = wardGroup;

  // 2. Counter-Rotating Star-Polygon Electrostatic Ward ({8/3} octagram + twin capacitor squares)
  const starGroup = new THREE.Group();
  starGroup.name = 'storm_star_ward';

  const darkOctagramGeo = trackGeo(
    buildStarPolygonXZGeo(8, 3, 0.84, 0.025, 0.016, 0.018, {
      shade: { baseHex: 0x202a3c, rimHex: 0x6ea8ec, metallicSpec: 0.64 },
    }),
  );
  seAddMesh(starGroup, darkOctagramGeo, shadedMat, 'storm_dark_octagram');

  const brassSquareGeo = trackGeo(
    buildStarPolygonXZGeo(4, 1, 0.78, 0.018, 0.020, 0.014, {
      angleOffset: Math.PI / 4,
      shade: { baseHex: 0x9e7734, rimHex: 0xf4d588, metallicSpec: 0.74 },
    }),
  );
  seAddMesh(starGroup, brassSquareGeo, shadedMat, 'storm_brass_capacitor_square');

  const goldSquareTraceGeo = trackGeo(
    buildStarPolygonXZGeo(4, 1, 0.78, 0.0085, 0.026, 0.010, {
      angleOffset: 0,
    }),
  );
  seAddMesh(starGroup, goldSquareTraceGeo, secondaryMat, 'storm_gold_square_trace');

  const cobaltOctagramTraceGeo = trackGeo(
    buildStarPolygonXZGeo(8, 3, 0.84, 0.0105, 0.028, 0.010),
  );
  seAddMesh(starGroup, cobaltOctagramTraceGeo, primaryMat, 'storm_cobalt_octagram_trace');

  root.add(starGroup);
  parts.starGroup = starGroup;

  // 3. Pulsing Inner Surge Ring & Central Dynamo Hub
  const surgeGroup = new THREE.Group();
  surgeGroup.name = 'storm_surge_ring';

  const coreGroundDiscGeo = trackGeo(seBuildVortexCoreDiscGeo(0.28, 0.010, 0.014, 16));
  seAddMesh(surgeGroup, coreGroundDiscGeo, darkCoreMat, 'storm_core_ground_disc');

  const statorRingGeo = trackGeo(
    buildGroundRingXZGeo(0.32, 0.445, 0.010, 0.026, 36, {
      crestFreq: 12,
      crestAmp: 0.032,
      ridgeBias: 0.5,
      shade: { baseHex: 0x1a2232, rimHex: 0x5c8ac2, metallicSpec: 0.68 },
    }),
  );
  seAddMesh(surgeGroup, statorRingGeo, shadedMat, 'storm_stator_ring');

  const surgeCrestGeo = trackGeo(
    buildGroundRingXZGeo(0.355, 0.408, 0.028, 0.018, 36, {
      crestFreq: 8,
      crestAmp: 0.038,
      ridgeBias: 0.5,
    }),
  );
  const surgeCrestMesh = seAddMesh(surgeGroup, surgeCrestGeo, primaryMat, 'storm_surge_crest_ring');

  const innerGoldCoilGeo = trackGeo(buildGroundRingXZGeo(0.235, 0.268, 0.022, 0.012, 24));
  seAddMesh(surgeGroup, innerGoldCoilGeo, secondaryMat, 'storm_inner_gold_coil');

  const hubRings: LoftRing[] = [
    { y: 0.012, rx: 0.145, rz: 0.145 },
    { y: 0.034, rx: 0.115, rz: 0.115, sideFlare: 0.12 },
    { y: 0.056, rx: 0.068, rz: 0.068 },
    { y: 0.072, rx: 0.026, rz: 0.026 },
  ];
  const centerHubGeo = trackGeo(
    buildCircleLoftGeo(hubRings, 8, 0x8f6b2e, 0xf2d184, {
      aoStrength: 0.22,
      metallicSpec: 0.74,
    }),
  );
  seAddMesh(surgeGroup, centerHubGeo, shadedMat, 'storm_center_dynamo_hub');

  root.add(surgeGroup);
  parts.surgeGroup = surgeGroup;
  parts.surgeCrest = surgeCrestMesh;

  // 4. 4 Grounded Bronze Socket Pedestals + 4 Hovering Brass-Cobalt Tesla Relay Spires
  const pedestalRings: LoftRing[] = [
    { y: 0.010, rx: 0.195, rz: 0.195, sideFlare: 0.08 },
    { y: 0.038, rx: 0.162, rz: 0.162, sideFlare: 0.1 },
    { y: 0.068, rx: 0.122, rz: 0.122 },
    { y: 0.090, rx: 0.092, rz: 0.092 },
  ];
  const pedestalGeo = trackGeo(
    buildCircleLoftGeo(pedestalRings, 8, 0x5d4420, 0xd8b062, {
      aoStrength: 0.26,
      metallicSpec: 0.7,
    }),
  );
  const pedestalEmitGeo = trackGeo(buildGroundRingXZGeo(0.064, 0.094, 0.082, 0.014, 16));

  const spireShaftRings: LoftRing[] = [
    { y: 0.010, rx: 0.016, rz: 0.016 },
    { y: 0.095, rx: 0.086, rz: 0.086, sideFlare: 0.14 },
    { y: 0.170, rx: 0.064, rz: 0.064 },
    { y: 0.285, rx: 0.048, rz: 0.048 },
    { y: 0.405, rx: 0.056, rz: 0.056 },
    { y: 0.475, rx: 0.078, rz: 0.078, sideFlare: 0.12 },
    { y: 0.555, rx: 0.038, rz: 0.038 },
  ];
  const spireShaftGeo = trackGeo(
    buildCircleLoftGeo(spireShaftRings, 8, 0x1e2738, 0x7cb4ee, {
      aoStrength: 0.24,
      metallicSpec: 0.68,
    }),
  );
  const copperRingLowGeo = trackGeo(
    seBuildBeveledTorusGeo(0.084, 0.022, 12, 0.22, {
      baseHex: 0xa87530,
      rimHex: 0xf6d382,
      metallicSpec: 0.78,
    }),
  );
  const copperRingHighGeo = trackGeo(
    seBuildBeveledTorusGeo(0.078, 0.020, 12, 0.36, {
      baseHex: 0xa87530,
      rimHex: 0xf6d382,
      metallicSpec: 0.78,
    }),
  );
  const spireGoldCollarGeo = trackGeo(seBuildBeveledTorusGeo(0.068, 0.011, 12, 0.29));
  const spireFinsGeo = trackGeo(
    seBuildTeslaFinGeo({ baseHex: 0x9c722e, rimHex: 0xf4d284, metallicSpec: 0.76 }),
  );
  const crownOrbGeo = trackGeo(seBuildFacetedCrownOrbGeo(0.092, 0.64));
  const crownGyroGeo = trackGeo(seBuildBeveledTorusGeo(0.132, 0.012, 16, 0.0));

  const pedestals: THREE.Object3D[] = [];
  const spires: THREE.Object3D[] = [];
  const crownGyros: THREE.Object3D[] = [];

  for (let i = 0; i < 4; i++) {
    const ped = new THREE.Group();
    ped.name = `storm_pedestal_${i}`;
    seAddMesh(ped, pedestalGeo, shadedMat, `storm_pedestal_base_${i}`);
    seAddMesh(ped, pedestalEmitGeo, primaryMat, `storm_pedestal_emitter_${i}`);
    root.add(ped);
    pedestals.push(ped);

    const spire = new THREE.Group();
    spire.name = `storm_tesla_spire_${i}`;
    seAddMesh(spire, spireShaftGeo, shadedMat, `storm_spire_shaft_${i}`);
    seAddMesh(spire, copperRingLowGeo, shadedMat, `storm_spire_coil_low_${i}`);
    seAddMesh(spire, copperRingHighGeo, shadedMat, `storm_spire_coil_high_${i}`);
    seAddMesh(spire, spireGoldCollarGeo, secondaryMat, `storm_spire_gold_collar_${i}`);
    seAddMesh(spire, spireFinsGeo, shadedMat, `storm_spire_discharge_fins_${i}`);
    seAddMesh(spire, crownOrbGeo, primaryMat, `storm_spire_crown_orb_${i}`);

    const gyro = seAddMesh(spire, crownGyroGeo, secondaryMat, `storm_spire_crown_gyro_${i}`);
    gyro.position.set(0, 0.64, 0);
    crownGyros.push(gyro);

    root.add(spire);
    spires.push(spire);
  }
  partLists.pedestals = pedestals;
  partLists.spires = spires;
  partLists.crownGyros = crownGyros;

  // 5. 4 Perimeter + 4 Cross/Inner Jagged Faceted Cobalt Lightning Arc-Segments
  const arcVariants = [
    trackGeo(seBuildLightningArcGeo(7, 0.085, 0.022, 1.3)),
    trackGeo(seBuildLightningArcGeo(7, 0.092, 0.022, 2.7)),
    trackGeo(seBuildLightningArcGeo(6, 0.078, 0.020, 4.1)),
    trackGeo(seBuildLightningArcGeo(6, 0.084, 0.020, 5.9)),
  ];

  const perimArcs: THREE.Object3D[] = [];
  const innerArcs: THREE.Object3D[] = [];
  for (let i = 0; i < 4; i++) {
    const pArc = new THREE.Mesh(arcVariants[i % 2], primaryMat);
    pArc.name = `storm_perim_arc_${i}`;
    pArc.rotation.order = 'YXZ';
    root.add(pArc);
    perimArcs.push(pArc);

    const iArc = new THREE.Mesh(arcVariants[2 + (i % 2)], i % 2 === 0 ? primaryMat : secondaryMat);
    iArc.name = `storm_inner_arc_${i}`;
    iArc.rotation.order = 'YXZ';
    root.add(iArc);
    innerArcs.push(iArc);
  }
  partLists.perimArcs = perimArcs;
  partLists.innerArcs = innerArcs;
}

function animateStormConduit(slot: SpellCircleSlot, u: number, t: number): void {
  const ph = evalSpellCirclePhase(u);
  const R = slot.radius;
  const propBase = clamp(R / slot.spec.defaultRadius, 0.65, 1.75);

  const radialScale =
    ph.phaseIndex === 0
      ? Math.max(0.14, lerp(0.14, 1.0, ph.unfoldOvershoot))
      : ph.phaseIndex === 1
        ? 1.0 + 0.012 * Math.sin(t * 4.2)
        : lerp(1.0, 0.34, smoothstep(0, 1, ph.dissolve));

  // Ground ward, counter-rotating star polygon & pulsing surge ring
  const wardGroup = slot.parts.wardGroup;
  const starGroup = slot.parts.starGroup;
  const surgeGroup = slot.parts.surgeGroup;
  const surgeCrest = slot.parts.surgeCrest;

  const wardSpin = t * 0.28 + (1 - ph.unfold) * 0.55;
  if (wardGroup) {
    wardGroup.scale.set(R * radialScale, 1, R * radialScale);
    wardGroup.rotation.y = wardSpin;
  }

  if (starGroup) {
    const starScale =
      ph.phaseIndex === 0
        ? Math.max(0.12, lerp(0.12, 1.0, ph.unfoldOvershoot))
        : radialScale;
    starGroup.scale.set(R * starScale, 1, R * starScale);
    starGroup.rotation.y = -t * 0.62 - ph.dissolve * 0.9;
  }

  const surgeBeat = 0.5 + 0.5 * Math.sin(t * 7.2);
  const surgeRadial = radialScale * (0.96 + 0.08 * surgeBeat * ph.active);
  if (surgeGroup) {
    surgeGroup.scale.set(R * surgeRadial, 1, R * surgeRadial);
    surgeGroup.rotation.y = t * 1.15;
  }
  if (surgeCrest) {
    surgeCrest.scale.set(1, lerp(0.92, 1.42, surgeBeat * ph.active), 1);
  }

  // 4 Grounded Pedestals & 4 Hovering Tesla Relay Spires
  const pedestals = slot.partLists.pedestals;
  const spires = slot.partLists.spires;
  const crownGyros = slot.partLists.crownGyros;
  const spireRingR = R * 0.92 * radialScale;
  const spireScale =
    propBase *
    (ph.phaseIndex === 0
      ? lerp(0.32, 1.0, ph.unfoldOvershoot)
      : ph.phaseIndex === 1
        ? 1.0
        : lerp(1.0, 0.42, smoothstep(0, 1, ph.dissolve)));
  const pedScaleXZ = propBase * lerp(0.45, 1.0, ph.unfold) * lerp(1.0, 0.55, ph.dissolve);
  const pedScaleY = clamp(propBase * lerp(0.85, 1.0, ph.unfold), 0.82, 1.65);

  const spireOrbitYaw = t * 0.22;
  const baseHoverY =
    ph.phaseIndex === 0
      ? lerp(0.11, 0.21, ph.unfoldOvershoot)
      : ph.phaseIndex === 1
        ? 0.21
        : lerp(0.21, 0.105, smoothstep(0, 1, ph.dissolve));

  // Track crown positions in scalars (zero allocations) for exact lightning arc endpoints
  let c0x = 0; let c0y = 0.6; let c0z = 0;
  let c1x = 0; let c1y = 0.6; let c1z = 0;
  let c2x = 0; let c2y = 0.6; let c2z = 0;
  let c3x = 0; let c3y = 0.6; let c3z = 0;

  for (let i = 0; i < 4; i++) {
    const a = spireOrbitYaw + (i * Math.PI) / 2;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const sx = ca * spireRingR;
    const sz = sa * spireRingR;

    const ped = pedestals?.[i];
    if (ped) {
      ped.position.set(sx, 0, sz);
      ped.rotation.y = -a;
      ped.scale.set(pedScaleXZ, pedScaleY, pedScaleXZ);
    }

    const bob = 0.036 * Math.sin(t * 3.1 + i * 1.57) * ph.active;
    const hoverY = Math.max(0.095, baseHoverY + bob);
    const spire = spires?.[i];
    if (spire) {
      spire.position.set(sx, hoverY, sz);
      spire.rotation.set(
        0.045 * Math.sin(t * 2.4 + i * 1.9) * ph.active,
        -a + t * 0.9,
        0.045 * Math.cos(t * 2.7 + i * 1.3) * ph.active,
      );
      spire.scale.setScalar(Math.max(0.25, spireScale));
    }

    const gyro = crownGyros?.[i];
    if (gyro) {
      gyro.rotation.set(
        0.65 + t * 2.8 + i * 0.8,
        t * 2.1 + i * 1.1,
        0.45 * Math.sin(t * 3.2 + i),
      );
    }

    const crownY = hoverY + 0.64 * Math.max(0.25, spireScale);
    if (i === 0) { c0x = sx; c0y = crownY; c0z = sz; }
    else if (i === 1) { c1x = sx; c1y = crownY; c1z = sz; }
    else if (i === 2) { c2x = sx; c2y = crownY; c2z = sz; }
    else { c3x = sx; c3y = crownY; c3z = sz; }
  }

  // 4 Perimeter + 4 Cross/Inner Jagged Lightning Arc-Segments
  const perimArcs = slot.partLists.perimArcs;
  const innerArcs = slot.partLists.innerArcs;
  const arcActive = ph.phaseIndex === 0 ? smoothstep(0.32, 0.95, u / 0.18) : ph.active;
  const surgeAttachR = R * 0.38 * surgeRadial;

  for (let i = 0; i < 4; i++) {
    const ax = i === 0 ? c0x : i === 1 ? c1x : i === 2 ? c2x : c3x;
    const ay = i === 0 ? c0y : i === 1 ? c1y : i === 2 ? c2y : c3y;
    const az = i === 0 ? c0z : i === 1 ? c1z : i === 2 ? c2z : c3z;
    const bx = i === 0 ? c1x : i === 1 ? c2x : i === 2 ? c3x : c0x;
    const by = i === 0 ? c1y : i === 1 ? c2y : i === 2 ? c3y : c0y;
    const bz = i === 0 ? c1z : i === 1 ? c2z : i === 2 ? c3z : c0z;

    const pArc = perimArcs?.[i];
    if (pArc) {
      const snap = Math.floor(t * SE_ARC_FREQ[i] + SE_ARC_PHASE[i]);
      const rnd = Math.sin(snap * 12.9898 + i * 78.233);
      const ripple = 0.5 + 0.5 * Math.sin(t * (SE_ARC_FREQ[i] * 2.3) + SE_ARC_PHASE[i] * 1.7);
      const crackle = clamp(0.68 * (0.5 + 0.5 * rnd) + 0.32 * ripple, 0, 1);
      // Continuous 4-spire Tesla circuit: modulate thickness/intensity across 0.38..1.0 without dropout
      const crackleMod = lerp(0.38, 1.0, crackle);
      const show = arcActive > 0.05;
      pArc.visible = show;
      if (show) {
        const dx = bx - ax;
        const dy = by - ay;
        const dz = bz - az;
        const horiz = Math.hypot(dx, dz) || 1e-4;
        const dist = Math.hypot(horiz, dy) || 1e-4;
        const thick = propBase * 1.38 * crackleMod * arcActive;
        pArc.position.set(ax, ay, az);
        pArc.rotation.set(
          -Math.atan2(dy, horiz),
          Math.atan2(dx, dz),
          rnd * 2.4 + Math.sin(t * 16.0 + i * 1.9) * 0.25,
        );
        pArc.scale.set(thick, thick, dist);
      }
    }

    const iArc = innerArcs?.[i];
    if (iArc) {
      const snap = Math.floor(t * SE_ARC_FREQ[4 + i] + SE_ARC_PHASE[4 + i]);
      const rnd = Math.sin(snap * 17.431 + i * 51.917);
      const crackle = 0.5 + 0.5 * rnd;
      const show = arcActive > 0.08 && crackle > 0.24;
      iArc.visible = show;
      if (show) {
        const a = spireOrbitYaw + (i * Math.PI) / 2 + 0.18 * Math.sin(t * 2.5 + i);
        const ix = Math.cos(a) * surgeAttachR;
        const iy = 0.054;
        const iz = Math.sin(a) * surgeAttachR;
        const dx = ax - ix;
        const dy = ay - iy;
        const dz = az - iz;
        const horiz = Math.hypot(dx, dz) || 1e-4;
        const dist = Math.hypot(horiz, dy) || 1e-4;
        const thick = propBase * lerp(0.46, 1.18, crackle) * arcActive;
        iArc.position.set(ix, iy, iz);
        iArc.rotation.set(
          -Math.atan2(dy, horiz),
          Math.atan2(dx, dz),
          rnd * 2.1,
        );
        iArc.scale.set(thick, thick, dist);
      }
    }
  }

  // Strictly clamped HDR <= 1.80 & smooth opacity lifecycle
  const cracklePulse = 0.86 + 0.14 * Math.sin(t * 14.5) * ph.active;
  const hdrMul = slot.intensity * ph.visibility * cracklePulse;
  setCircleHDR(
    slot.primaryMat.color,
    slot.primaryRgb[0] * hdrMul,
    slot.primaryRgb[1] * hdrMul,
    slot.primaryRgb[2] * hdrMul,
    SPELL_CIRCLE_MAX_HDR,
  );
  setCircleHDR(
    slot.secondaryMat.color,
    slot.secondaryRgb[0] * hdrMul * (0.9 + 0.1 * surgeBeat),
    slot.secondaryRgb[1] * hdrMul * (0.9 + 0.1 * surgeBeat),
    slot.secondaryRgb[2] * hdrMul * (0.9 + 0.1 * surgeBeat),
    SPELL_CIRCLE_MAX_HDR,
  );

  slot.shadedMat.opacity = clamp(ph.visibility, 0, 1);
  slot.darkCoreMat.opacity = clamp(0.95 * ph.visibility, 0, 0.95);
  slot.primaryMat.opacity = clamp(0.94 * ph.visibility * (0.72 + 0.28 * slot.intensity), 0, 0.95);
  slot.secondaryMat.opacity = clamp(0.88 * ph.visibility * (0.72 + 0.28 * slot.intensity), 0, 0.90);
}

// ----------------------------------------------------------------------------
// Eclipse Rift Seal (`eclipse_rift_seal`) Builder & Animator
// ----------------------------------------------------------------------------

function buildEclipseRiftSealSlot(ctx: SpellCircleBuildCtx): void {
  const { root, shadedMat, primaryMat, secondaryMat, darkCoreMat, trackGeo, parts, partLists } = ctx;

  // 1. Grounded Pitch-Obsidian & Tarnished-Gold Sundered-Moon Mandala
  const mandalaGroup = new THREE.Group();
  mandalaGroup.name = 'eclipse_sundered_mandala';

  // Major broken crescent arc A (with dramatic cleft moon gaps & crisp amethyst bevel rim)
  const majorObsidianArcGeo = trackGeo(
    buildGroundRingXZGeo(0.78, 1.0, 0.008, 0.030, 36, {
      angleStart: 0.24,
      angleEnd: Math.PI * 1.18,
      crestFreq: 6,
      crestAmp: 0.024,
      ridgeBias: 0.46,
      shade: {
        baseHex: 0x24143a,
        rimHex: 0xb672ff,
        metallicSpec: 0.72,
        rimPower: 0.82,
        rimStrength: 0.92,
        rimTopBoost: 0.16,
      },
    }),
  );
  seAddMesh(mandalaGroup, majorObsidianArcGeo, shadedMat, 'eclipse_major_obsidian_arc');

  const majorGoldTrimGeo = trackGeo(
    buildGroundRingXZGeo(0.945, 0.996, 0.018, 0.020, 32, {
      angleStart: 0.28,
      angleEnd: Math.PI * 1.15,
      crestFreq: 6,
      crestAmp: 0.018,
      shade: { baseHex: 0x8e6b2a, rimHex: 0xf0ca70, metallicSpec: 0.74 },
    }),
  );
  seAddMesh(mandalaGroup, majorGoldTrimGeo, shadedMat, 'eclipse_major_gold_trim');

  const majorAmethystTraceGeo = trackGeo(
    buildGroundRingXZGeo(0.805, 0.838, 0.026, 0.014, 32, {
      angleStart: 0.26,
      angleEnd: Math.PI * 1.16,
    }),
  );
  seAddMesh(mandalaGroup, majorAmethystTraceGeo, primaryMat, 'eclipse_major_amethyst_trace');

  // Minor sundered crescent arc B (opposite cleft half & crisp amethyst bevel rim)
  const minorObsidianArcGeo = trackGeo(
    buildGroundRingXZGeo(0.82, 0.985, 0.008, 0.028, 28, {
      angleStart: Math.PI * 1.34,
      angleEnd: TAU - 0.16,
      crestFreq: 6,
      crestAmp: 0.022,
      ridgeBias: 0.52,
      shade: {
        baseHex: 0x26163e,
        rimHex: 0xc280ff,
        metallicSpec: 0.74,
        rimPower: 0.82,
        rimStrength: 0.96,
        rimTopBoost: 0.17,
      },
    }),
  );
  seAddMesh(mandalaGroup, minorObsidianArcGeo, shadedMat, 'eclipse_minor_obsidian_arc');

  const minorGoldTraceGeo = trackGeo(
    buildGroundRingXZGeo(0.885, 0.916, 0.024, 0.014, 24, {
      angleStart: Math.PI * 1.36,
      angleEnd: TAU - 0.18,
    }),
  );
  seAddMesh(mandalaGroup, minorGoldTraceGeo, secondaryMat, 'eclipse_minor_gold_trace');

  // Arcane rift fracture lines radiating across the two sundered-moon cleft gaps
  const cleftAmethystGeo = trackGeo(
    seBuildArcaneFractureGeo([0.04, Math.PI * 1.26], 0.48, 0.99, 0.020, 0.020, 0.015),
  );
  seAddMesh(mandalaGroup, cleftAmethystGeo, primaryMat, 'eclipse_cleft_amethyst_fractures');

  const cleftGoldGeo = trackGeo(
    seBuildArcaneFractureGeo([0.14, Math.PI * 1.21, Math.PI * 0.72, Math.PI * 1.72], 0.52, 0.92, 0.013, 0.024, 0.012),
  );
  seAddMesh(mandalaGroup, cleftGoldGeo, secondaryMat, 'eclipse_cleft_gold_fractures');

  // Etched radial amethyst & gilded-gold rune teeth
  const amethystTeethGeo = trackGeo(
    buildRadialRuneSpokeGeo(0.65, 0.855, 0.016, 0.022, 0.014, 12, {
      angleOffset: Math.PI / 12,
      midBias: 0.42,
    }),
  );
  seAddMesh(mandalaGroup, amethystTeethGeo, primaryMat, 'eclipse_amethyst_rune_teeth');

  const goldTeethGeo = trackGeo(
    buildRadialRuneSpokeGeo(0.84, 1.01, 0.014, 0.024, 0.015, 12, {
      angleOffset: 0,
      midBias: 0.56,
    }),
  );
  seAddMesh(mandalaGroup, goldTeethGeo, secondaryMat, 'eclipse_gold_rune_teeth');

  root.add(mandalaGroup);
  parts.mandalaGroup = mandalaGroup;

  // 2. Counter-Rotating Sundered Inner Eclipse Ring
  const innerMoonGroup = new THREE.Group();
  innerMoonGroup.name = 'eclipse_inner_lunar_ring';

  const innerObsidianArcGeo = trackGeo(
    buildGroundRingXZGeo(0.555, 0.675, 0.010, 0.022, 32, {
      angleStart: 0.42,
      angleEnd: TAU - 0.34,
      crestFreq: 8,
      crestAmp: 0.02,
      shade: { baseHex: 0x1b112a, rimHex: 0xc29244, metallicSpec: 0.64 },
    }),
  );
  seAddMesh(innerMoonGroup, innerObsidianArcGeo, shadedMat, 'eclipse_inner_obsidian_arc');

  const innerAmethystGeo = trackGeo(
    buildGroundRingXZGeo(0.588, 0.618, 0.024, 0.012, 28, {
      angleStart: 0.44,
      angleEnd: TAU - 0.36,
    }),
  );
  seAddMesh(innerMoonGroup, innerAmethystGeo, primaryMat, 'eclipse_inner_amethyst_trace');

  const innerGoldHairlineGeo = trackGeo(
    buildGroundRingXZGeo(0.646, 0.668, 0.022, 0.011, 28, {
      angleStart: 0.46,
      angleEnd: TAU - 0.38,
    }),
  );
  seAddMesh(innerMoonGroup, innerGoldHairlineGeo, secondaryMat, 'eclipse_inner_gold_hairline');

  root.add(innerMoonGroup);
  parts.innerMoonGroup = innerMoonGroup;

  // 3. Twisting Dark-Ink Core Vortex Disc & 3 Spiraling Razor Amethyst/Gold Vanes
  const vortexGroup = new THREE.Group();
  vortexGroup.name = 'eclipse_core_vortex';

  const coreDiscGeo = trackGeo(seBuildVortexCoreDiscGeo(0.425, 0.012, 0.032, 24));
  seAddMesh(vortexGroup, coreDiscGeo, darkCoreMat, 'eclipse_vortex_core_disc');

  const coreBezelGeo = trackGeo(
    buildGroundRingXZGeo(0.405, 0.472, 0.012, 0.028, 32, {
      crestFreq: 6,
      crestAmp: 0.03,
      ridgeBias: 0.5,
      shade: { baseHex: 0x170e24, rimHex: 0xc89846, metallicSpec: 0.66 },
    }),
  );
  seAddMesh(vortexGroup, coreBezelGeo, shadedMat, 'eclipse_vortex_core_bezel');

  const spiralVanesGroup = new THREE.Group();
  spiralVanesGroup.name = 'eclipse_spiral_vanes';

  const amethystVanesGeo = trackGeo(
    seBuildSpiralVortexVaneGeo(0.185, 0.465, 2.15, 0.034, 0.032, 0.024, 14, 3, 0),
  );
  seAddMesh(spiralVanesGroup, amethystVanesGeo, primaryMat, 'eclipse_amethyst_spiral_vanes');

  const goldVanesGeo = trackGeo(
    seBuildSpiralVortexVaneGeo(0.215, 0.445, 1.95, 0.020, 0.028, 0.020, 12, 3, 0.52),
  );
  seAddMesh(spiralVanesGroup, goldVanesGeo, secondaryMat, 'eclipse_gold_spiral_vanes');

  vortexGroup.add(spiralVanesGroup);
  root.add(vortexGroup);
  parts.vortexGroup = vortexGroup;
  parts.spiralVanesGroup = spiralVanesGroup;

  // 4. 6 Grounded Void-Fracture Pads + 6 Orbiting Tilting Void-Stone Monolith Shards
  const padRings: LoftRing[] = [
    { y: 0.010, rx: 0.168, rz: 0.152, sideFlare: 0.14 },
    { y: 0.026, rx: 0.138, rz: 0.126, frontCrest: 0.025 },
    { y: 0.038, rx: 0.098, rz: 0.092 },
  ];
  const padGeo = trackGeo(
    buildCircleLoftGeo(padRings, 6, 0x140c20, 0x7444ad, {
      aoStrength: 0.28,
      metallicSpec: 0.54,
    }),
  );
  const padGlowGeo = trackGeo(buildGroundRingXZGeo(0.062, 0.114, 0.026, 0.012, 6));

  const monoVariants = [
    trackGeo(seBuildVoidMonolithGeo(0.76, 0.122, 0)),
    trackGeo(seBuildVoidMonolithGeo(0.72, 0.118, 1)),
    trackGeo(seBuildVoidMonolithGeo(0.80, 0.126, 2)),
  ];
  const seamVariants = [
    trackGeo(seBuildMonolithRuneSeamGeo(0.76, 0.122, 0)),
    trackGeo(seBuildMonolithRuneSeamGeo(0.72, 0.118, 1)),
    trackGeo(seBuildMonolithRuneSeamGeo(0.80, 0.126, 2)),
  ];
  const goldCollarGeo = trackGeo(seBuildBeveledTorusGeo(0.118, 0.013, 6, 0.0));

  const fracturePads: THREE.Object3D[] = [];
  const monoliths: THREE.Object3D[] = [];
  for (let i = 0; i < 6; i++) {
    const pad = new THREE.Group();
    pad.name = `eclipse_fracture_pad_${i}`;
    seAddMesh(pad, padGeo, shadedMat, `eclipse_fracture_pad_base_${i}`);
    seAddMesh(pad, padGlowGeo, primaryMat, `eclipse_fracture_pad_glow_${i}`);
    root.add(pad);
    fracturePads.push(pad);

    const shard = new THREE.Group();
    shard.name = `eclipse_void_monolith_${i}`;
    const vIdx = i % 3;
    seAddMesh(shard, monoVariants[vIdx], shadedMat, `eclipse_monolith_body_${i}`);
    seAddMesh(shard, seamVariants[vIdx], primaryMat, `eclipse_monolith_rune_seam_${i}`);
    const collar = seAddMesh(shard, goldCollarGeo, secondaryMat, `eclipse_monolith_gold_collar_${i}`);
    collar.position.set(0, 0.36, 0);
    collar.rotation.set(0.22 * SE_MONOLITH_TILT_SIGN[i], 0, 0.16);
    root.add(shard);
    monoliths.push(shard);
  }
  partLists.fracturePads = fracturePads;
  partLists.monoliths = monoliths;
}

function animateEclipseRiftSeal(slot: SpellCircleSlot, u: number, t: number): void {
  const ph = evalSpellCirclePhase(u);
  const R = slot.radius;
  const propBase = clamp(R / slot.spec.defaultRadius, 0.65, 1.75);

  const radialScale =
    ph.phaseIndex === 0
      ? Math.max(0.14, lerp(0.14, 1.0, ph.unfoldOvershoot))
      : ph.phaseIndex === 1
        ? 1.0 + 0.014 * Math.sin(t * 2.4)
        : lerp(1.0, 0.34, smoothstep(0, 1, ph.dissolve));

  // Sundered-Moon outer mandala & counter-rotating inner lunar arc
  const mandalaGroup = slot.parts.mandalaGroup;
  const innerMoonGroup = slot.parts.innerMoonGroup;
  const vortexGroup = slot.parts.vortexGroup;
  const spiralVanesGroup = slot.parts.spiralVanesGroup;

  const mandalaYaw = t * 0.20 + (1 - ph.unfold) * 0.65;
  if (mandalaGroup) {
    mandalaGroup.scale.set(R * radialScale, 1, R * radialScale);
    mandalaGroup.rotation.y = mandalaYaw;
  }

  if (innerMoonGroup) {
    const innerScale =
      ph.phaseIndex === 0
        ? Math.max(0.12, lerp(0.12, 1.0, ph.unfoldOvershoot))
        : radialScale;
    innerMoonGroup.scale.set(R * innerScale, 1, R * innerScale);
    innerMoonGroup.rotation.y = -t * 0.48 - ph.dissolve * 0.8;
  }

  // Dark-ink core vortex & relentless twisting eclipse vanes
  if (vortexGroup) {
    const vortexScale =
      ph.phaseIndex === 0
        ? Math.max(0.16, lerp(0.16, 1.0, ph.unfold))
        : radialScale;
    vortexGroup.scale.set(R * vortexScale, 1, R * vortexScale);
  }
  if (spiralVanesGroup) {
    const twistBreath = 0.96 + 0.06 * Math.sin(t * 4.4) * ph.active;
    spiralVanesGroup.rotation.y = -t * 2.15 - ph.dissolve * 1.4;
    spiralVanesGroup.scale.set(twistBreath, 1, twistBreath);
  }

  // 6 Grounded Void-Fracture Pads & 6 Orbiting Tilting Void-Stone Monolith Shards
  const fracturePads = slot.partLists.fracturePads;
  const monoliths = slot.partLists.monoliths;
  const orbitR = R * 0.96 * radialScale;
  const monoScale =
    propBase *
    (ph.phaseIndex === 0
      ? lerp(0.32, 1.0, ph.unfoldOvershoot)
      : ph.phaseIndex === 1
        ? 1.0
        : lerp(1.0, 0.42, smoothstep(0, 1, ph.dissolve)));
  const padScaleXZ = propBase * lerp(0.45, 1.0, ph.unfold) * lerp(1.0, 0.52, ph.dissolve);
  const padScaleY = clamp(propBase * lerp(0.85, 1.0, ph.unfold), 0.82, 1.6);

  const monoOrbitYaw = -t * 0.34;
  const baseHoverY =
    ph.phaseIndex === 0
      ? lerp(0.10, 0.19, ph.unfoldOvershoot)
      : ph.phaseIndex === 1
        ? 0.19
        : lerp(0.19, 0.095, smoothstep(0, 1, ph.dissolve));
  const tiltWeight = ph.phaseIndex === 2 ? 1 - smoothstep(0, 1, ph.dissolve) : ph.unfold;

  for (let i = 0; i < 6; i++) {
    const a = monoOrbitYaw + (i / 6) * TAU;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const mx = ca * orbitR;
    const mz = sa * orbitR;

    const pad = fracturePads?.[i];
    if (pad) {
      pad.position.set(mx, 0, mz);
      pad.rotation.y = -a + i * 0.4;
      pad.scale.set(padScaleXZ, padScaleY, padScaleXZ);
    }

    const shard = monoliths?.[i];
    if (shard) {
      const bob = 0.044 * Math.sin(t * 2.15 + i * 1.05) * ph.active;
      const hoverY = Math.max(0.09, baseHoverY + bob);
      const radialTilt =
        (SE_MONOLITH_TILT_SIGN[i] * 0.22 + 0.12 * Math.sin(t * 1.85 + i * 1.25)) * tiltWeight;
      const sideCant = 0.10 * Math.cos(t * 1.55 + i * 1.7) * tiltWeight;
      const s = Math.max(0.24, monoScale * SE_MONOLITH_SCALES[i]);

      shard.position.set(mx, hoverY, mz);
      shard.rotation.order = 'YXZ';
      shard.rotation.set(radialTilt, Math.atan2(mx, mz) + 0.15 * Math.sin(t * 1.1 + i), sideCant);
      shard.scale.setScalar(s);
    }
  }

  // Strictly clamped HDR <= 1.80 & smooth opacity lifecycle
  const eclipsePulse = 0.88 + 0.12 * Math.sin(t * 3.8) * ph.active;
  const hdrMul = slot.intensity * ph.visibility * eclipsePulse;
  setCircleHDR(
    slot.primaryMat.color,
    slot.primaryRgb[0] * hdrMul,
    slot.primaryRgb[1] * hdrMul,
    slot.primaryRgb[2] * hdrMul,
    SPELL_CIRCLE_MAX_HDR,
  );
  setCircleHDR(
    slot.secondaryMat.color,
    slot.secondaryRgb[0] * hdrMul * (0.92 + 0.08 * Math.cos(t * 3.1)),
    slot.secondaryRgb[1] * hdrMul * (0.92 + 0.08 * Math.cos(t * 3.1)),
    slot.secondaryRgb[2] * hdrMul * (0.92 + 0.08 * Math.cos(t * 3.1)),
    SPELL_CIRCLE_MAX_HDR,
  );

  slot.shadedMat.opacity = clamp(ph.visibility, 0, 1);
  slot.darkCoreMat.opacity = clamp(0.97 * ph.visibility, 0, 0.97);
  slot.primaryMat.opacity = clamp(0.94 * ph.visibility * (0.72 + 0.28 * slot.intensity), 0, 0.95);
  slot.secondaryMat.opacity = clamp(0.88 * ph.visibility * (0.72 + 0.28 * slot.intensity), 0, 0.90);
}

// ============================================================================
// 4. Pooled Zero-Allocation SpellCircleVfxView Controller
// ============================================================================

export class SpellCircleVfxView {
  readonly group = new THREE.Group();
  private readonly scene: THREE.Scene;
  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];
  private readonly slots: SpellCircleSlot[] = [];
  private readonly slotsByKind: Record<SpellCircleKind, SpellCircleSlot[]> = {
    solar_sanctum: [],
    frost_domain: [],
    storm_conduit: [],
    eclipse_rift_seal: [],
  };
  private spawnCounter = 0;
  private syncStampCounter = 0;
  private elapsed = 0;
  private disposed = false;

  constructor(scene: THREE.Scene) {
    this.scene = scene;
    this.group.name = 'spellCircleVfxView';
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
    for (let k = 0; k < SPELL_CIRCLE_KINDS.length; k++) {
      const kind = SPELL_CIRCLE_KINDS[k];
      const spec = SPEC_BY_KIND.get(kind) ?? SPELL_CIRCLE_SPECS[0];
      for (let s = 0; s < POOL_PER_KIND; s++) {
        const root = new THREE.Group();
        root.name = `spell_circle_${kind}_${s}`;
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
        setCircleHDR(primaryMat.color, spec.primaryHdr[0], spec.primaryHdr[1], spec.primaryHdr[2], 1.78);

        const secondaryMat = trackMat(new THREE.MeshBasicMaterial({
          toneMapped: false,
          transparent: true,
          opacity: 0.88,
          blending: THREE.NormalBlending,
          depthWrite: false,
          side: THREE.DoubleSide,
        }));
        setCircleHDR(secondaryMat.color, spec.secondaryHdr[0], spec.secondaryHdr[1], spec.secondaryHdr[2], 1.78);

        const darkCoreMat = trackMat(new THREE.MeshBasicMaterial({
          color: new THREE.Color(spec.darkCoreRgb[0], spec.darkCoreRgb[1], spec.darkCoreRgb[2]),
          transparent: true,
          opacity: 0.96,
          blending: THREE.NormalBlending,
          side: THREE.DoubleSide,
        }));

        const fresnelMat =
          kind === 'solar_sanctum'
            ? trackMat(createFresnelSanctumRimMaterial(spec.primaryHdr))
            : null;

        const parts: Record<string, THREE.Object3D> = {};
        const partLists: Record<string, THREE.Object3D[]> = {};
        const ctx: SpellCircleBuildCtx = {
          kind,
          spec,
          root,
          shadedMat,
          primaryMat,
          secondaryMat,
          darkCoreMat,
          fresnelMat,
          trackGeo,
          parts,
          partLists,
        };
        switch (kind) {
          case 'solar_sanctum': buildSolarSanctumSlot(ctx); break;
          case 'frost_domain': buildFrostDomainSlot(ctx); break;
          case 'storm_conduit': buildStormConduitSlot(ctx); break;
          case 'eclipse_rift_seal': buildEclipseRiftSealSlot(ctx); break;
        }

        root.traverse((o) => { o.frustumCulled = false; });
        this.group.add(root);

        const slot: SpellCircleSlot = {
          id: nextId++,
          kind,
          spec,
          root,
          shadedMat,
          primaryMat,
          secondaryMat,
          darkCoreMat,
          fresnelMat,
          parts,
          partLists,
          active: false,
          mode: 'timed',
          syncKey: null,
          syncStamp: 0,
          syncState: 'unfolding',
          age: 0,
          duration: spec.defaultDuration,
          radius: spec.defaultRadius,
          yaw: 0,
          intensity: 1,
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

  private acquireSlot(kind: SpellCircleKind): SpellCircleSlot | null {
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

  private applySlotTint(slot: SpellCircleSlot, colorHex: number | undefined): void {
    const spec = slot.spec;
    const pRgb = resolveCircleColor(colorHex, spec.primaryHdr);
    slot.primaryRgb[0] = pRgb[0];
    slot.primaryRgb[1] = pRgb[1];
    slot.primaryRgb[2] = pRgb[2];
    if (colorHex !== undefined && Number.isFinite(colorHex)) {
      slot.secondaryRgb[0] = clamp(pRgb[0] * 0.85 + 0.15, 0, SPELL_CIRCLE_MAX_HDR);
      slot.secondaryRgb[1] = clamp(pRgb[1] * 0.85 + 0.15, 0, SPELL_CIRCLE_MAX_HDR);
      slot.secondaryRgb[2] = clamp(pRgb[2] * 0.85 + 0.15, 0, SPELL_CIRCLE_MAX_HDR);
    } else {
      slot.secondaryRgb[0] = spec.secondaryHdr[0];
      slot.secondaryRgb[1] = spec.secondaryHdr[1];
      slot.secondaryRgb[2] = spec.secondaryHdr[2];
    }
  }

  /**
   * Spawns (or recycles) a timed sculpted ground spell-circle at `(x, y, z)` with the given radius & duration.
   * Returns the slot id (or -1 if disposed). Zero per-frame allocations.
   */
  spawn(
    kind: SpellCircleKind,
    x: number,
    y: number,
    z: number,
    radius?: number,
    duration?: number,
    opts?: SpellCircleSpawnOpts,
  ): number {
    if (this.disposed) return -1;
    const slot = this.acquireSlot(kind);
    if (!slot) return -1;

    const spec = slot.spec;
    slot.active = true;
    slot.mode = 'timed';
    slot.syncKey = null;
    slot.syncStamp = 0;
    slot.syncState = 'unfolding';
    slot.age = 0;
    slot.duration = clamp(duration ?? spec.defaultDuration, 0.25, 30.0);
    slot.radius = clamp(radius ?? spec.defaultRadius, 0.5, 10.0);
    slot.yaw = opts?.yaw ?? 0;
    slot.intensity = clamp(opts?.intensity ?? 1.0, 0.1, 1.0);
    slot.spawnOrder = ++this.spawnCounter;

    this.applySlotTint(slot, opts?.colorHex);

    slot.root.position.set(x, y, z);
    slot.root.rotation.set(0, slot.yaw, 0);
    slot.root.scale.setScalar(1);
    slot.root.visible = true;

    this.animateSlot(slot, 0, this.elapsed);
    return slot.id;
  }

  /**
   * Zero-allocation continuous synchronization of active ground spell circles (e.g. boss channel zones,
   * player sanctuaries, lingering rift seals). Unseen entries dissolve harmonically before returning to the pool.
   */
  syncCircles(
    entries: readonly SpellCircleSyncEntry[],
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

      let slot: SpellCircleSlot | null = null;
      for (let i = 0; i < pool.length; i++) {
        const candidate = pool[i];
        if (candidate.active && candidate.mode === 'synced' && candidate.syncKey === entry.id) {
          slot = candidate;
          break;
        }
      }
      if (!slot) {
        slot = this.acquireSlot(entry.kind);
        if (!slot) continue;
        slot.active = true;
        slot.mode = 'synced';
        slot.syncKey = entry.id;
        slot.syncState = 'unfolding';
        slot.age = 0;
        slot.duration = SYNC_UNFOLD_DURATION;
        slot.spawnOrder = ++this.spawnCounter;
        slot.root.scale.setScalar(1);
        slot.root.visible = true;
      } else if (slot.syncState === 'dissolving') {
        slot.syncState = 'unfolding';
        slot.age = SYNC_UNFOLD_DURATION * 0.45;
      }

      slot.syncStamp = stamp;
      slot.radius = clamp(entry.radius ?? slot.spec.defaultRadius, 0.5, 10.0);
      slot.yaw = entry.yaw ?? slot.yaw;
      slot.intensity = clamp(entry.intensity ?? 1.0, 0.1, 1.0);
      this.applySlotTint(slot, entry.colorHex);

      slot.root.position.set(entry.x, entry.y, entry.z);
      slot.root.rotation.set(0, slot.yaw, 0);
    }

    // Mark synced slots omitted from this frame as dissolving
    for (let i = 0; i < this.slots.length; i++) {
      const slot = this.slots[i];
      if (
        slot.active &&
        slot.mode === 'synced' &&
        slot.syncStamp !== stamp &&
        slot.syncState !== 'dissolving'
      ) {
        slot.syncState = 'dissolving';
        slot.age = 0;
        slot.duration = SYNC_DISSOLVE_DURATION;
      }
    }

    this.stepSlots(step, this.elapsed);
  }

  private animateSlot(slot: SpellCircleSlot, u: number, t: number): void {
    switch (slot.kind) {
      case 'solar_sanctum': animateSolarSanctum(slot, u, t); break;
      case 'frost_domain': animateFrostDomain(slot, u, t); break;
      case 'storm_conduit': animateStormConduit(slot, u, t); break;
      case 'eclipse_rift_seal': animateEclipseRiftSeal(slot, u, t); break;
    }
  }

  private stepSlots(step: number, t: number): void {
    for (let i = 0; i < this.slots.length; i++) {
      const slot = this.slots[i];
      if (!slot.active) continue;

      if (slot.mode === 'timed') {
        slot.age += step;
        if (slot.age >= slot.duration) {
          slot.active = false;
          slot.age = 0;
          slot.root.visible = false;
          continue;
        }
        const u = clamp(slot.age / slot.duration, 0, 1);
        this.animateSlot(slot, u, t);
      } else {
        if (slot.syncState === 'unfolding') {
          slot.age += step;
          const p = clamp(slot.age / SYNC_UNFOLD_DURATION, 0, 1);
          const u = p * 0.18;
          if (p >= 1) {
            slot.syncState = 'active';
            slot.age = 0;
            this.animateSlot(slot, 0.5, t);
          } else {
            this.animateSlot(slot, u, t);
          }
        } else if (slot.syncState === 'active') {
          this.animateSlot(slot, 0.5, t);
        } else {
          slot.age += step;
          const d = clamp(slot.age / SYNC_DISSOLVE_DURATION, 0, 1);
          if (d >= 1) {
            slot.active = false;
            slot.syncKey = null;
            slot.age = 0;
            slot.root.visible = false;
            continue;
          }
          const u = 0.82 + d * 0.18;
          this.animateSlot(slot, u, t);
        }
      }
    }
  }

  /** Advances all active timed & synced spell circles with zero per-frame allocations. */
  update(dt: number, time?: number): void {
    if (this.disposed) return;
    const step = clamp(dt, 0, 0.25);
    this.elapsed = time !== undefined ? time : this.elapsed + step;
    this.stepSlots(step, this.elapsed);
  }

  /** Returns the current count of active spell circles. */
  activeCount(): number {
    if (this.disposed) return 0;
    let count = 0;
    for (let i = 0; i < this.slots.length; i++) {
      if (this.slots[i].active) count++;
    }
    return count;
  }

  /** Immediately hides and returns all active spell circles to the pool. */
  clear(): void {
    for (let i = 0; i < this.slots.length; i++) {
      const slot = this.slots[i];
      slot.active = false;
      slot.syncKey = null;
      slot.age = 0;
      slot.root.visible = false;
    }
  }

  /** Idempotently removes the spell circle group from the scene and frees all GPU resources. */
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
