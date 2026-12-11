// Pooled, Zero-Allocation Sculpted 3D Elemental Status-Effect & Combat Aura VFX.
// Supports 6 distinct combat status archetypes attaching cleanly around any mob or hero (x, y, z, radius, height):
//   1. `burn`       — Blazing Cinder Orbit (6 rising curled ember tongues + low scorched-gold heat-ring)
//   2. `frost`      — Cryo-Crystal Frostbind Cage (5 jagged angled ice-crystal shards at base + drifting hex frost flakes)
//   3. `shock`      — Arc-Lightning Static Crown (4 jagged faceted electric-cobalt lightning arc prongs crackling asynchronously)
//   4. `venom`      — Blight-Spore Miasma Tendrils (4 sinuous emerald-violet toxic spore ribbons + dark-core spore motes)
//   5. `void_mark`  — Nightlord Eclipse Brand (rotating dark-obsidian & violet-gold sundered-moon sigil ring)
//   6. `ward_aegis` — Golden Sanctuary Barrier (3 tilted hexagonal NormalBlending Fresnel golden protection facets)
// Strict AAA Craft Standard:
//   - Zero raw cubic primitives (curled flame tongues, jagged ice prisms, faceted lightning prongs,
//     sinuous helical spore tendrils, sundered lunar crescents, hexagonal Fresnel ward shields)
//   - Strictly THREE.NormalBlending on every single material (zero additive blowout)
//   - Strictly clamped HDR <= 1.80 across all intensities and materials/uniforms
//   - sRGB-to-linear vertex color decoding (Math.pow(c, 2.2)) with directional key + AO + Fresnel rim
//   - Zero per-frame allocations (pre-allocated slot pool + stamp-based syncEntries) and grounded minY >= -0.05.
import * as THREE from 'three';
import { clamp, lerp, smoothstep } from '../core/noise';
import {
  type LoftRing,
  type RGB,
  buildCurvedHornGeo,
  buildLoftedArmorGeo,
  setClampedRGB,
} from './bossRig';

export type StatusAuraKind =
  | 'burn'
  | 'frost'
  | 'shock'
  | 'venom'
  | 'void_mark'
  | 'ward_aegis';

export const STATUS_AURA_KINDS: readonly StatusAuraKind[] = [
  'burn',
  'frost',
  'shock',
  'venom',
  'void_mark',
  'ward_aegis',
];

export const STATUS_AURA_MAX_HDR = 1.8;

const POOL_PER_KIND = 6;
const TAU = Math.PI * 2;

export interface StatusAuraEntry {
  readonly id: string | number;
  readonly kind: StatusAuraKind;
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly radius?: number;
  readonly height?: number;
  /** Normalized intensity in [0..1] (defaults to 1). */
  readonly intensity?: number;
}

interface StatusAuraSpec {
  readonly key: StatusAuraKind;
  readonly label: string;
  readonly primaryHdr: RGB;
  readonly secondaryHdr: RGB;
}

export const STATUS_AURA_SPECS: readonly StatusAuraSpec[] = [
  {
    key: 'burn',
    label: 'Blazing Cinder Orbit',
    primaryHdr: [1.76, 0.78, 0.16],
    secondaryHdr: [1.74, 0.30, 0.14],
  },
  {
    key: 'frost',
    label: 'Cryo-Crystal Frostbind',
    primaryHdr: [0.46, 1.54, 1.78],
    secondaryHdr: [1.18, 1.62, 1.78],
  },
  {
    key: 'shock',
    label: 'Arc-Lightning Crown',
    primaryHdr: [0.36, 1.32, 1.78],
    secondaryHdr: [1.56, 1.70, 1.78],
  },
  {
    key: 'venom',
    label: 'Blight-Spore Miasma',
    primaryHdr: [0.34, 1.68, 0.68],
    secondaryHdr: [1.34, 0.36, 1.72],
  },
  {
    key: 'void_mark',
    label: 'Nightlord Eclipse Brand',
    primaryHdr: [1.36, 0.24, 1.78],
    secondaryHdr: [1.74, 1.24, 0.36],
  },
  {
    key: 'ward_aegis',
    label: 'Golden Sanctuary Barrier',
    primaryHdr: [1.76, 1.32, 0.36],
    secondaryHdr: [1.74, 1.58, 0.88],
  },
];

const SPEC_BY_KIND = new Map<StatusAuraKind, StatusAuraSpec>(
  STATUS_AURA_SPECS.map((s) => [s.key, s]),
);

// ============================================================================
// 1. sRGB-to-Linear Vertex Decoding & Shared Sculpted Aura Geometry Helpers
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

/** Clamps HDR color channels strictly to <= STATUS_AURA_MAX_HDR (1.80). */
function setAuraHDR(target: THREE.Color, r: number, g: number, b: number, maxVal = STATUS_AURA_MAX_HDR): void {
  setClampedRGB(target, r, g, b, Math.min(maxVal, STATUS_AURA_MAX_HDR));
}

/**
 * Bakes directional key + hemisphere fill + vertical ambient occlusion + grazing Fresnel rim
 * into vertex colors using linear RGB decoded from sRGB hex inputs (Math.pow(c, 2.2)).
 */
function bakeAuraSculptedGeo(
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
  const metallicSpec = opts.metallicSpec ?? 0.36;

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

/** Builds a vertical lofted sculpted geometry with linear sRGB-decoded vertex shading. */
function buildAuraLoftGeo(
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
    metallicSpec: opts.metallicSpec ?? 0.36,
  });
  if (opts.bakeColor === false) {
    geo.deleteAttribute('color');
    return geo;
  }
  return bakeAuraSculptedGeo(geo, baseHex, rimHex, {
    aoStrength: opts.aoStrength ?? 0.26,
    metallicSpec: opts.metallicSpec ?? 0.36,
  });
}

/**
 * Builds a beveled horizontal floor / orbit ring lying in XZ with all vertices at y >= 0.
 */
function buildAuraRingGeo(
  innerR: number,
  outerR: number,
  crestY: number,
  sides = 24,
  opts: {
    crestFreq?: number;
    crestAmp?: number;
    shade?: { baseHex: number; rimHex: number; metallicSpec?: number };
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
    return bakeAuraSculptedGeo(geo, opts.shade.baseHex, opts.shade.rimHex, {
      aoStrength: 0.22,
      metallicSpec: opts.shade.metallicSpec ?? 0.42,
    });
  }
  return geo;
}

/**
 * Builds a tapered helical/sinuous ribbon rising from yStart (>= 0) to yEnd with diamond cross-section.
 */
function buildAuraRibbonGeo(
  rBottom: number,
  rTop: number,
  yStart: number,
  yEnd: number,
  turns: number,
  bandHeight: number,
  bandThick: number,
  segs = 24,
  phaseOffset = 0,
): THREE.BufferGeometry {
  const pos: number[] = [];
  const idx: number[] = [];

  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const a = phaseOffset + u * turns * TAU;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const r = lerp(rBottom, rTop, u) + Math.sin(u * Math.PI * 2) * 0.04;
    const cy = Math.max(0.01, lerp(yStart, yEnd, u));
    const taper = Math.sin(u * Math.PI);
    const hh = Math.max(0.005, bandHeight * 0.5 * (0.20 + 0.80 * taper));
    const ht = Math.max(0.004, bandThick * 0.5 * (0.24 + 0.76 * taper));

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
 * Builds a sleek NormalBlending Fresnel ShaderMaterial for Golden Sanctuary Barrier facets:
 * dark burnished-gold translucent core + razor HDR Fresnel rim (strictly clamped <= 1.80).
 */
const AURA_FRESNEL_VERT = /* glsl */ `
varying vec3 vNormalV;
varying vec3 vViewPos;
void main() {
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vViewPos = -mv.xyz;
  vNormalV = normalize(normalMatrix * normal);
  gl_Position = projectionMatrix * mv;
}
`;

const AURA_FRESNEL_FRAG = /* glsl */ `
uniform vec3 uCoreColor;
uniform vec3 uRimColor;
uniform float uOpacity;
uniform float uTime;
varying vec3 vNormalV;
varying vec3 vViewPos;
void main() {
  vec3 N = normalize(vNormalV);
  vec3 V = normalize(vViewPos);
  float ndv = abs(dot(N, V));
  float fresnel = pow(clamp(1.0 - ndv, 0.0, 1.0), 1.85);
  float shimmer = 0.90 + 0.10 * sin(uTime * 5.0 + ndv * 6.0);
  vec3 col = mix(uCoreColor, uRimColor * shimmer, clamp(fresnel * 1.15 + 0.16, 0.0, 1.0));
  float alpha = clamp(uOpacity * (0.28 + 0.72 * fresnel), 0.0, 0.94);
  gl_FragColor = vec4(col, alpha);
}
`;

function createAuraFresnelMat(core: RGB, rim: RGB): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    vertexShader: AURA_FRESNEL_VERT,
    fragmentShader: AURA_FRESNEL_FRAG,
    uniforms: {
      uCoreColor: { value: new THREE.Color(clamp(core[0], 0, 1.0), clamp(core[1], 0, 1.0), clamp(core[2], 0, 1.0)) },
      uRimColor: { value: new THREE.Color(clamp(rim[0], 0, STATUS_AURA_MAX_HDR), clamp(rim[1], 0, STATUS_AURA_MAX_HDR), clamp(rim[2], 0, STATUS_AURA_MAX_HDR)) },
      uOpacity: { value: 0.86 },
      uTime: { value: 0 },
    },
    transparent: true,
    depthWrite: false,
    blending: THREE.NormalBlending,
    side: THREE.DoubleSide,
    toneMapped: false,
  });
}

// ============================================================================
// 2. Pooled Slot State & Builder Context
// ============================================================================

interface StatusAuraSlot {
  readonly id: number;
  readonly kind: StatusAuraKind;
  readonly spec: StatusAuraSpec;
  readonly root: THREE.Group;
  readonly shadedMat: THREE.MeshBasicMaterial;
  readonly primaryMat: THREE.MeshBasicMaterial;
  readonly secondaryMat: THREE.MeshBasicMaterial;
  readonly darkCoreMat: THREE.MeshBasicMaterial;
  readonly fresnelMat: THREE.ShaderMaterial | null;
  readonly parts: Record<string, THREE.Object3D>;
  readonly partLists: Record<string, THREE.Object3D[]>;
  active: boolean;
  targetId: string | number | null;
  x: number;
  y: number;
  z: number;
  radius: number;
  height: number;
  targetIntensity: number;
  smoothIntensity: number;
  age: number;
  seenStamp: number;
  spawnOrder: number;
}

interface StatusAuraBuildCtx {
  readonly kind: StatusAuraKind;
  readonly spec: StatusAuraSpec;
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
// 3. Sculpted Status-Effect Aura Builders & Animators (Spliced from B15 Artisans)
// ============================================================================

// ============================================================================
// B15 Part A — Burn / Frost / Shock Sculpted Status-Effect Auras
// Splices directly into Section 3 of src/render/statusAuraVfx.ts (no imports).
// ============================================================================

const BFS_FROST_ANGLES: readonly number[] = [0.0, 1.18, 2.48, 3.82, 5.10];
const BFS_FROST_HEIGHTS: readonly number[] = [1.0, 0.82, 0.94, 0.76, 0.88];
const BFS_FROST_LEANS: readonly number[] = [0.18, -0.11, 0.16, -0.13, 0.15];

/** Guarantees every vertex in `geo` sits at y >= targetMinY (strict grounding). */
function bfsEnsureMinY(geo: THREE.BufferGeometry, targetMinY = 0): THREE.BufferGeometry {
  const pos = geo.attributes.position as THREE.BufferAttribute;
  let minY = Infinity;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    if (y < minY) minY = y;
  }
  if (minY < targetMinY && Number.isFinite(minY)) {
    const shift = targetMinY - minY;
    for (let i = 0; i < pos.count; i++) {
      pos.setY(i, pos.getY(i) + shift);
    }
    pos.needsUpdate = true;
    geo.computeBoundingBox();
    geo.computeBoundingSphere();
  }
  return geo;
}

/** Strips vertex colors from meshes rendered with flat HDR / dark-core materials. */
function bfsStripColor(geo: THREE.BufferGeometry): THREE.BufferGeometry {
  if (geo.attributes.color) geo.deleteAttribute('color');
  return geo;
}

/** Deterministic fast hash in [-1, 1] for zero-allocation asynchronous lightning crackle. */
function bfsHash(tick: number, salt: number): number {
  const s = Math.sin(tick * 127.1 + salt * 311.7) * 43758.5453;
  return (s - Math.floor(s)) * 2 - 1;
}

/**
 * Builds a beveled 6-point hexagonal crystal snowflake in XY with faceted diamond ridges.
 */
function bfsBuildHexFlakeGeo(
  outerR: number,
  thick: number,
  shade?: { baseHex: number; rimHex: number; metallicSpec?: number },
): THREE.BufferGeometry {
  const pts = 12;
  const pos: number[] = [];
  const idx: number[] = [];

  // 0: front center peak, 1: back center peak
  pos.push(0, 0, thick, 0, 0, -thick);

  // 2..13: front inner bevel ring
  for (let k = 0; k < pts; k++) {
    const a = (k / pts) * TAU;
    const rad = k % 2 === 0 ? outerR * 0.44 : outerR * 0.27;
    pos.push(Math.cos(a) * rad, Math.sin(a) * rad, thick * 0.62);
  }
  // 14..25: back inner bevel ring
  for (let k = 0; k < pts; k++) {
    const a = (k / pts) * TAU;
    const rad = k % 2 === 0 ? outerR * 0.44 : outerR * 0.27;
    pos.push(Math.cos(a) * rad, Math.sin(a) * rad, -thick * 0.62);
  }
  // 26..37: outer sharp 6-point star rim
  for (let k = 0; k < pts; k++) {
    const a = (k / pts) * TAU;
    const rad = k % 2 === 0 ? outerR : outerR * 0.45;
    pos.push(Math.cos(a) * rad, Math.sin(a) * rad, 0);
  }

  const fBase = 2;
  const bBase = 14;
  const oBase = 26;
  for (let k = 0; k < pts; k++) {
    const kn = (k + 1) % pts;
    // Front star center fan (+Z)
    idx.push(0, fBase + k, fBase + kn);
    // Front bevel facets (+Z outward)
    idx.push(fBase + k, oBase + k, oBase + kn);
    idx.push(fBase + k, oBase + kn, fBase + kn);
    // Back star center fan (-Z)
    idx.push(1, bBase + kn, bBase + k);
    // Back bevel facets (-Z outward)
    idx.push(bBase + k, oBase + kn, oBase + k);
    idx.push(bBase + k, bBase + kn, oBase + kn);
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  indexed.setIndex(idx);
  const geo = indexed.toNonIndexed();
  indexed.dispose();
  geo.computeVertexNormals();
  if (shade) {
    return bakeAuraSculptedGeo(geo, shade.baseHex, shade.rimHex, {
      aoStrength: 0.18,
      rimPower: 1.65,
      rimStrength: 0.56,
      metallicSpec: shade.metallicSpec ?? 0.62,
    });
  }
  return geo;
}

/**
 * Builds a jagged multi-segment 3D lightning bolt with a sharp 4-sided diamond cross-section
 * rising strictly from y = 0.0 to y = height.
 */
function bfsBuildJaggedBoltGeo(
  height: number,
  radius: number,
  zigzagAmp: number,
  seed: number,
  shade?: { baseHex: number; rimHex: number },
): THREE.BufferGeometry {
  const segs = 7;
  const sides = 4;
  const pos: number[] = [];
  const idx: number[] = [];

  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const y = u * height;
    const env = Math.sin(u * Math.PI);
    const isEnd = i === 0 || i === segs;
    const dir = i % 2 === 0 ? 1 : -1;
    const cx = isEnd ? 0 : dir * zigzagAmp * (0.58 + 0.42 * Math.sin(seed + i * 2.17)) * Math.pow(env, 0.52);
    const cz = isEnd ? 0 : Math.cos(seed * 1.37 + i * 2.41) * zigzagAmp * 0.42 * env;
    const rad = isEnd ? 0.004 : Math.max(0.006, radius * (0.28 + 0.72 * Math.pow(env, 0.70)));

    for (let s = 0; s < sides; s++) {
      const a = (s / sides) * TAU;
      pos.push(
        cx + Math.sin(a) * rad * 1.18,
        y,
        cz + Math.cos(a) * rad * 0.76,
      );
    }
  }

  for (let i = 0; i < segs; i++) {
    const rowA = i * sides;
    const rowB = (i + 1) * sides;
    for (let s = 0; s < sides; s++) {
      const sn = (s + 1) % sides;
      idx.push(rowA + s, rowA + sn, rowB + s);
      idx.push(rowA + sn, rowB + sn, rowB + s);
    }
  }

  // Cap bottom and top cleanly
  const botC = pos.length / 3;
  pos.push(0, 0, 0);
  for (let s = 0; s < sides; s++) {
    idx.push(botC, (s + 1) % sides, s);
  }
  const topRow = segs * sides;
  const topC = pos.length / 3;
  pos.push(0, height, 0);
  for (let s = 0; s < sides; s++) {
    idx.push(topC, topRow + s, topRow + ((s + 1) % sides));
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  indexed.setIndex(idx);
  const geo = indexed.toNonIndexed();
  indexed.dispose();
  geo.computeVertexNormals();
  if (shade) {
    return bakeAuraSculptedGeo(geo, shade.baseHex, shade.rimHex, {
      aoStrength: 0.20,
      rimStrength: 0.54,
      metallicSpec: 0.48,
    });
  }
  return geo;
}

// ----------------------------------------------------------------------------
// 3.1 BURN — Blazing Cinder Orbit
// ----------------------------------------------------------------------------

function buildBurnAuraSlot(ctx: StatusAuraBuildCtx): void {
  const { root, trackGeo, shadedMat, primaryMat, secondaryMat, darkCoreMat } = ctx;
  const charBase = srgbHexToLinear(0x26110e);
  const charRim = srgbHexToLinear(0xd85a1a);

  // 1. Low Scorched-Gold Heat-Ring (grounded y >= 0.012)
  const heatRing = new THREE.Group();
  heatRing.name = 'burn_heatRing';

  const obsidianRingGeo = trackGeo(bfsEnsureMinY(
    buildAuraRingGeo(0.98, 1.32, 0.076, 36, {
      crestFreq: 12,
      crestAmp: 0.07,
      shade: { baseHex: 0x2a140d, rimHex: 0xf08c24, metallicSpec: 0.52 },
    }),
    0.012,
  ));
  heatRing.add(new THREE.Mesh(obsidianRingGeo, shadedMat));

  const goldCrestGeo = trackGeo(bfsEnsureMinY(
    buildAuraRingGeo(1.06, 1.24, 0.096, 36, {
      crestFreq: 12,
      crestAmp: 0.085,
    }),
    0.020,
  ));
  heatRing.add(new THREE.Mesh(goldCrestGeo, primaryMat));

  // Inner counter-rotating crimson heat-ripple ring
  const heatRipple = new THREE.Group();
  heatRipple.name = 'burn_heatRipple';
  const rippleGeo = trackGeo(bfsEnsureMinY(
    buildAuraRingGeo(0.84, 1.00, 0.056, 24, {
      crestFreq: 6,
      crestAmp: 0.065,
    }),
    0.014,
  ));
  heatRipple.add(new THREE.Mesh(rippleGeo, secondaryMat));
  heatRing.add(heatRipple);

  root.add(heatRing);
  ctx.parts.heatRing = heatRing;
  ctx.parts.heatRipple = heatRipple;

  // 2. Six Rising Sculpted Curled Ember Tongues (local y >= 0.004)
  const tongues: THREE.Object3D[] = [];
  const emberSpireGeo = trackGeo(bfsEnsureMinY(
    bfsStripColor(new THREE.OctahedronGeometry(0.032, 0)),
    0.004,
  ));

  for (let i = 0; i < 6; i++) {
    const parity = i % 2 === 0 ? 1 : -1;
    const tongue = new THREE.Group();
    tongue.name = `burn_tongue_${i}`;

    // Dark volcanic-char sculpted inner flame-horn (~22% broader chord, sleek curled tip)
    const charHornGeo = trackGeo(bfsEnsureMinY(
      bakeAuraSculptedGeo(
        buildCurvedHornGeo(0.56, 0.095, 0.11 * parity, 0.04, 0.14, 9, 6, charBase, charRim),
        0x26110e,
        0xd85a1a,
        { aoStrength: 0.30, rimStrength: 0.52, metallicSpec: 0.32 },
      ),
      0.004,
    ));
    tongue.add(new THREE.Mesh(charHornGeo, shadedMat));

    // Recessed soot-obsidian inner ember heart for dark-core contrast (~22% broader belly, sleek tip)
    const sootCoreGeo = trackGeo(bfsEnsureMinY(
      buildAuraLoftGeo(
        [
          { y: 0.02, rx: 0.022, rz: 0.022 },
          { y: 0.10, rx: 0.063, rz: 0.056, frontCrest: 0.022 },
          { y: 0.24, rx: 0.046, rz: 0.041, xOff: 0.03 * parity, zOff: 0.04 },
          { y: 0.38, rx: 0.008, rz: 0.008, xOff: 0.06 * parity, zOff: 0.08 },
        ],
        6,
        0x140808,
        0x4a160c,
        { bakeColor: false },
      ),
      0.006,
    ));
    tongue.add(new THREE.Mesh(sootCoreGeo, darkCoreMat));

    // Curled molten-gold outer flame tongue wrapping the volcanic horn (~22% broader chord)
    const outerFlameGeo = trackGeo(bfsEnsureMinY(
      bfsStripColor(buildCurvedHornGeo(0.74, 0.108, 0.16 * parity, 0.06, 0.21, 10, 6, charBase, charRim)),
      0.004,
    ));
    const outerFlame = new THREE.Mesh(outerFlameGeo, primaryMat);
    outerFlame.position.set(0.018 * parity, 0.012, 0.022);
    tongue.add(outerFlame);

    // Secondary curled gold side-lick for bold 360-degree mid-torso silhouette volume
    const sideLickGeo = trackGeo(bfsEnsureMinY(
      bfsStripColor(buildCurvedHornGeo(0.46, 0.061, -0.14 * parity, 0.03, -0.11, 8, 5, charBase, charRim)),
      0.004,
    ));
    const sideLick = new THREE.Mesh(sideLickGeo, primaryMat);
    sideLick.position.set(-0.022 * parity, 0.03, -0.016);
    tongue.add(sideLick);

    // Crimson ember spire tip crowning the curled flame (broadened root tapering to sleek pointed tip)
    const tipGeo = trackGeo(bfsEnsureMinY(
      bfsStripColor(buildCurvedHornGeo(0.38, 0.050, 0.11 * parity, 0.05, 0.13, 7, 5, charBase, charRim)),
      0.004,
    ));
    const tipMesh = new THREE.Mesh(tipGeo, secondaryMat);
    tipMesh.position.set(0.095 * parity, 0.44, 0.125);
    tongue.add(tipMesh);

    // Detached rising cinder shard above the spire tip
    const cinder = new THREE.Mesh(emberSpireGeo, secondaryMat);
    cinder.position.set(0.16 * parity, 0.84, 0.20);
    cinder.scale.set(0.65, 1.55, 0.65);
    tongue.add(cinder);

    root.add(tongue);
    tongues.push(tongue);
  }
  ctx.partLists.tongues = tongues;
}

function animateBurnAura(slot: StatusAuraSlot, time: number): void {
  const r = slot.radius;
  const h = slot.height;
  const inten = clamp(slot.smoothIntensity, 0, 1);
  const spec = slot.spec;

  // Clamped HDR ember throb (strictly <= STATUS_AURA_MAX_HDR)
  const firePulse = (0.76 + 0.24 * inten) * (0.88 + 0.12 * Math.sin(time * 9.2 + slot.id * 1.1));
  setAuraHDR(
    slot.primaryMat.color,
    spec.primaryHdr[0] * firePulse,
    spec.primaryHdr[1] * firePulse,
    spec.primaryHdr[2] * firePulse,
  );
  setAuraHDR(
    slot.secondaryMat.color,
    spec.secondaryHdr[0] * firePulse,
    spec.secondaryHdr[1] * firePulse,
    spec.secondaryHdr[2] * firePulse,
  );
  slot.primaryMat.opacity = clamp(0.36 + 0.56 * inten, 0, 0.94);
  slot.secondaryMat.opacity = clamp(0.30 + 0.54 * inten, 0, 0.88);
  slot.shadedMat.opacity = clamp(0.45 + 0.55 * inten, 0, 1.0);
  slot.darkCoreMat.opacity = clamp(0.45 + 0.50 * inten, 0, 0.95);

  // Grounded scorched-gold heat-ring + counter-rotating crimson heat-ripple
  const heatRing = slot.parts.heatRing;
  if (heatRing) {
    heatRing.position.set(0, 0, 0);
    heatRing.rotation.set(0, time * 0.88, 0);
    heatRing.scale.set(r, 0.85 + 0.25 * inten, r);
  }
  const heatRipple = slot.parts.heatRipple;
  if (heatRipple) {
    heatRipple.rotation.set(0, -time * 2.45, 0);
    const ripBreath = 0.96 + 0.06 * Math.sin(time * 6.4);
    heatRipple.scale.set(ripBreath, 1, ripBreath);
  }

  // 6 Rising Sculpted Curled Ember Tongues orbiting outside r * 1.18
  const tongues = slot.partLists.tongues;
  if (tongues) {
    const baseXZ = clamp(r * 0.78, 0.34, Math.min(r * 0.96, h * 0.62));
    const baseY = clamp(h * 0.34, 0.22, Math.min(h * 0.48, r * 1.15));
    for (let i = 0; i < tongues.length; i++) {
      const tongue = tongues[i];
      const rawCycle = (time * 0.64 + i / 6) % 1;
      const cycle = rawCycle < 0 ? rawCycle + 1 : rawCycle;
      const angle = time * 1.95 + i * (TAU / 6) + Math.sin(cycle * Math.PI) * 0.32;
      const orbitR = r * (1.16 + 0.08 * Math.sin(cycle * Math.PI));

      const yLift = Math.max(0.05, lerp(0.08, 0.82, smoothstep(0, 1, cycle)) * h);
      const env = Math.sin(cycle * Math.PI);
      const scaleEnv = (0.30 + 0.70 * Math.pow(env, 0.62)) * (0.45 + 0.55 * inten);
      const flicker = 1 + 0.13 * Math.sin(time * 13.8 + i * 2.1) + 0.07 * Math.cos(time * 21.4 + i * 3.7);

      tongue.position.set(Math.cos(angle) * orbitR, yLift, Math.sin(angle) * orbitR);
      tongue.rotation.set(
        0.07 * Math.cos(time * 5.2 + i),
        -angle + Math.PI * 0.5 + 0.26 * Math.sin(time * 4.4 + i),
        0.10 * Math.sin(time * 6.1 + i * 1.3),
      );
      tongue.scale.set(
        baseXZ * scaleEnv * (0.92 + 0.08 * flicker),
        baseY * scaleEnv * flicker,
        baseXZ * scaleEnv,
      );
    }
  }
}

// ----------------------------------------------------------------------------
// 3.2 FROST — Cryo-Crystal Frostbind Cage
// ----------------------------------------------------------------------------

function buildFrostAuraSlot(ctx: StatusAuraBuildCtx): void {
  const { root, trackGeo, shadedMat, primaryMat, secondaryMat } = ctx;

  // 1. Grounded Hexagonal Frostbind Floor Sigil (y >= 0.01)
  const frostRing = new THREE.Group();
  frostRing.name = 'frost_frostRing';

  const hexBaseGeo = trackGeo(bfsEnsureMinY(
    buildAuraRingGeo(0.94, 1.24, 0.052, 6, {
      shade: { baseHex: 0x10203a, rimHex: 0x76e8ff, metallicSpec: 0.66 },
    }),
    0.010,
  ));
  frostRing.add(new THREE.Mesh(hexBaseGeo, shadedMat));

  const cyanCrestGeo = trackGeo(bfsEnsureMinY(
    buildAuraRingGeo(1.06, 1.28, 0.068, 12, {
      crestFreq: 6,
      crestAmp: 0.08,
    }),
    0.016,
  ));
  frostRing.add(new THREE.Mesh(cyanCrestGeo, primaryMat));

  const innerHexGeo = trackGeo(bfsEnsureMinY(
    buildAuraRingGeo(0.76, 0.86, 0.036, 6),
    0.012,
  ));
  const innerHex = new THREE.Mesh(innerHexGeo, secondaryMat);
  innerHex.rotation.y = Math.PI / 6;
  frostRing.add(innerHex);

  root.add(frostRing);
  ctx.parts.frostRing = frostRing;

  // 2. Five Jagged Angled Ice-Crystal Prism Shards anchored flush at y = 0.0
  const iceShards: THREE.Object3D[] = [];
  for (let i = 0; i < 5; i++) {
    const shard = new THREE.Group();
    shard.name = `frost_iceShard_${i}`;
    const lean = BFS_FROST_LEANS[i];
    const spurSide = i % 2 === 0 ? 1 : -1;

    // Tall faceted sapphire-obsidian inner crystal prism (base flush at y === 0.0)
    const prismRings: LoftRing[] = [
      { y: 0.0, rx: 0.135, rz: 0.115, frontCrest: 0.030, backCrest: 0.022, sideFlare: 0.14 },
      { y: 0.18, rx: 0.142, rz: 0.122, zOff: lean * 0.18, frontCrest: 0.040, backCrest: 0.026, sideFlare: 0.18 },
      { y: 0.50, rx: 0.112, rz: 0.098, zOff: lean * 0.50, frontCrest: 0.036, backCrest: 0.022, sideFlare: 0.16 },
      { y: 0.76, rx: 0.068, rz: 0.060, zOff: lean * 0.76, frontCrest: 0.024, backCrest: 0.016, sideFlare: 0.10 },
      { y: 0.95, rx: 0.008, rz: 0.008, zOff: lean * 0.95 },
    ];
    const prismGeo = trackGeo(bfsEnsureMinY(
      buildAuraLoftGeo(prismRings, 6, 0x11284b, 0x72e6ff, {
        aoStrength: 0.28,
        metallicSpec: 0.68,
      }),
      0.0,
    ));
    shard.add(new THREE.Mesh(prismGeo, shadedMat));

    // Beveled glacial-cyan crystal edge ridge sheath highlighting faceted spine
    const edgeRings: LoftRing[] = [
      { y: 0.04, rx: 0.126, rz: 0.110, zOff: lean * 0.04, frontCrest: 0.056, backCrest: 0.042, sideFlare: 0.24 },
      { y: 0.34, rx: 0.124, rz: 0.108, zOff: lean * 0.34, frontCrest: 0.062, backCrest: 0.044, sideFlare: 0.28 },
      { y: 0.68, rx: 0.078, rz: 0.068, zOff: lean * 0.68, frontCrest: 0.042, backCrest: 0.030, sideFlare: 0.22 },
      { y: 0.97, rx: 0.006, rz: 0.006, zOff: lean * 0.97 },
    ];
    const edgeGeo = trackGeo(bfsEnsureMinY(
      buildAuraLoftGeo(edgeRings, 6, 0x4ae4ff, 0xd4fbff, { bakeColor: false }),
      0.04,
    ));
    shard.add(new THREE.Mesh(edgeGeo, primaryMat));

    // Sharp secondary crystalline frost spur erupting from the shard flank
    const spurRings: LoftRing[] = [
      { y: 0.0, rx: 0.066, rz: 0.058, xOff: 0.045 * spurSide },
      { y: 0.14, rx: 0.062, rz: 0.054, xOff: 0.105 * spurSide, zOff: lean * 0.10, frontCrest: 0.022 },
      { y: 0.34, rx: 0.036, rz: 0.032, xOff: 0.175 * spurSide, zOff: lean * 0.24, frontCrest: 0.016 },
      { y: 0.48, rx: 0.006, rz: 0.006, xOff: 0.225 * spurSide, zOff: lean * 0.34 },
    ];
    const spurGeo = trackGeo(bfsEnsureMinY(
      buildAuraLoftGeo(spurRings, 5, 0x9cf2ff, 0xffffff, { bakeColor: false }),
      0.0,
    ));
    shard.add(new THREE.Mesh(spurGeo, secondaryMat));

    root.add(shard);
    iceShards.push(shard);
  }
  ctx.partLists.iceShards = iceShards;

  // 3. Six Slowly Drifting Sculpted Hexagonal Frost Flakes
  const flakes: THREE.Object3D[] = [];
  const flakeBezelGeo = trackGeo(bfsBuildHexFlakeGeo(0.145, 0.026, {
    baseHex: 0x3a6c9e,
    rimHex: 0xd0f6ff,
    metallicSpec: 0.68,
  }));
  const flakeCoreGeo = trackGeo(bfsBuildHexFlakeGeo(0.092, 0.032));
  const flakeHaloGeo = trackGeo(new THREE.TorusGeometry(0.118, 0.008, 5, 6));

  for (let i = 0; i < 6; i++) {
    const flake = new THREE.Group();
    flake.name = `frost_flake_${i}`;

    flake.add(new THREE.Mesh(flakeBezelGeo, shadedMat));

    const core = new THREE.Mesh(flakeCoreGeo, secondaryMat);
    core.rotation.z = Math.PI / 6;
    flake.add(core);

    flake.add(new THREE.Mesh(flakeHaloGeo, primaryMat));

    root.add(flake);
    flakes.push(flake);
  }
  ctx.partLists.flakes = flakes;
}

function animateFrostAura(slot: StatusAuraSlot, time: number): void {
  const r = slot.radius;
  const h = slot.height;
  const inten = clamp(slot.smoothIntensity, 0, 1);
  const spec = slot.spec;

  // Crisp glacial shimmer clamped strictly <= STATUS_AURA_MAX_HDR
  const shimmer = (0.78 + 0.22 * inten) * (0.91 + 0.09 * Math.sin(time * 4.4 + slot.id * 1.3));
  setAuraHDR(
    slot.primaryMat.color,
    spec.primaryHdr[0] * shimmer,
    spec.primaryHdr[1] * shimmer,
    spec.primaryHdr[2] * shimmer,
  );
  setAuraHDR(
    slot.secondaryMat.color,
    spec.secondaryHdr[0] * shimmer,
    spec.secondaryHdr[1] * shimmer,
    spec.secondaryHdr[2] * shimmer,
  );
  slot.primaryMat.opacity = clamp(0.32 + 0.56 * inten, 0, 0.90);
  slot.secondaryMat.opacity = clamp(0.28 + 0.54 * inten, 0, 0.86);
  slot.shadedMat.opacity = clamp(0.48 + 0.52 * inten, 0, 1.0);

  // Grounded hexagonal frostbind floor sigil
  const frostRing = slot.parts.frostRing;
  if (frostRing) {
    frostRing.position.set(0, 0, 0);
    frostRing.rotation.set(0, time * 0.24, 0);
    frostRing.scale.set(r, 0.85 + 0.20 * inten, r);
  }

  // 5 Jagged Angled Ice-Crystal Prism Shards anchored flush at y = 0.0 around r * 1.08
  const iceShards = slot.partLists.iceShards;
  if (iceShards) {
    const shardXZ = clamp(r * 0.86, 0.36, Math.min(r * 1.04, h * 0.78));
    const shardR = r * 1.08;
    for (let i = 0; i < iceShards.length; i++) {
      const shard = iceShards[i];
      const angle = BFS_FROST_ANGLES[i] + 0.03 * Math.sin(time * 0.7 + i * 1.5);
      const breath = 0.96 + 0.04 * Math.sin(time * 2.5 + i * 1.4);
      const sy = h * 0.48 * BFS_FROST_HEIGHTS[i] * (0.42 + 0.58 * inten) * breath;

      shard.position.set(Math.cos(angle) * shardR, 0.0, Math.sin(angle) * shardR);
      // Pure Y rotation preserves exact flush grounding (minY === 0.0)
      shard.rotation.set(0, -angle + Math.PI * 0.5, 0);
      shard.scale.set(
        shardXZ * (0.55 + 0.45 * inten),
        Math.max(0.12, sy),
        shardXZ * (0.55 + 0.45 * inten),
      );
    }
  }

  // 6 Slowly Drifting Hexagonal Frost Flakes at y = 0.42..0.92 * h, r = 1.32 * r
  const flakes = slot.partLists.flakes;
  if (flakes) {
    const flakeScale = clamp(Math.min(r * 1.15, h * 0.52), 0.36, 1.35) * (0.50 + 0.50 * inten);
    for (let i = 0; i < flakes.length; i++) {
      const flake = flakes[i];
      const angle = time * 0.48 + i * (TAU / 6);
      const orbitR = r * (1.32 + 0.05 * Math.sin(time * 1.3 + i * 2.0));
      const yNorm = lerp(0.42, 0.92, 0.5 + 0.5 * Math.sin(time * 1.05 + i * 1.047));
      const yPos = Math.max(0.18, yNorm * h);

      flake.position.set(Math.cos(angle) * orbitR, yPos, Math.sin(angle) * orbitR);
      flake.rotation.set(
        0.24 * Math.sin(time * 1.2 + i * 1.7),
        time * (0.72 + (i % 3) * 0.22) + i,
        time * 0.52 * (i % 2 === 0 ? 1 : -1),
      );
      flake.scale.setScalar(flakeScale * (0.86 + 0.14 * Math.sin(time * 2.2 + i * 1.9)));
    }
  }
}

// ----------------------------------------------------------------------------
// 3.3 SHOCK — Arc-Lightning Static Crown
// ----------------------------------------------------------------------------

function buildShockAuraSlot(ctx: StatusAuraBuildCtx): void {
  const { root, trackGeo, shadedMat, primaryMat, secondaryMat, darkCoreMat } = ctx;

  // 1. Grounded Electrostatic Static Ring (y >= 0.012)
  const shockRing = new THREE.Group();
  shockRing.name = 'shock_shockRing';

  const baseDischargeGeo = trackGeo(bfsEnsureMinY(
    buildAuraRingGeo(0.96, 1.30, 0.072, 32, {
      crestFreq: 8,
      crestAmp: 0.08,
      shade: { baseHex: 0x10183c, rimHex: 0x4aa8ff, metallicSpec: 0.62 },
    }),
    0.012,
  ));
  shockRing.add(new THREE.Mesh(baseDischargeGeo, shadedMat));

  const cobaltArcRimGeo = trackGeo(bfsEnsureMinY(
    buildAuraRingGeo(1.06, 1.26, 0.088, 32, {
      crestFreq: 8,
      crestAmp: 0.095,
    }),
    0.018,
  ));
  shockRing.add(new THREE.Mesh(cobaltArcRimGeo, primaryMat));

  const insulatorRingGeo = trackGeo(bfsEnsureMinY(
    buildAuraRingGeo(0.86, 0.96, 0.042, 24, {
      crestFreq: 8,
      crestAmp: 0.04,
    }),
    0.012,
  ));
  shockRing.add(new THREE.Mesh(insulatorRingGeo, darkCoreMat));

  root.add(shockRing);
  ctx.parts.shockRing = shockRing;

  // 2. Floating Mid-Height Dark-Indigo Ionized Ring (~16% slimmer so vertical lightning arcs own silhouette)
  const midRing = new THREE.Group();
  midRing.name = 'shock_midRing';

  const midDarkGeo = trackGeo(bfsEnsureMinY(
    buildAuraRingGeo(1.112, 1.228, 0.040, 24, {
      crestFreq: 8,
      crestAmp: 0.055,
    }),
    0.0,
  ));
  midRing.add(new THREE.Mesh(midDarkGeo, darkCoreMat));

  const midCobaltGeo = trackGeo(bfsEnsureMinY(
    buildAuraRingGeo(1.148, 1.222, 0.047, 24, {
      crestFreq: 8,
      crestAmp: 0.068,
    }),
    0.004,
  ));
  midRing.add(new THREE.Mesh(midCobaltGeo, primaryMat));

  root.add(midRing);
  ctx.parts.midRing = midRing;

  // 3. Four Jagged Faceted Electric-Cobalt Lightning Arc Prongs (~20% taller & thicker)
  const prongs: THREE.Object3D[] = [];
  const tipDiamondGeo = trackGeo(bfsEnsureMinY(new THREE.OctahedronGeometry(0.040, 0), 0.002));
  const rootSparkGeo = trackGeo(bfsEnsureMinY(new THREE.OctahedronGeometry(0.026, 0), 0.002));

  for (let i = 0; i < 4; i++) {
    const prong = new THREE.Group();
    prong.name = `shock_prong_${i}`;
    const seed = i * 1.73 + 0.35;
    const forkDir = i % 2 === 0 ? 1 : -1;

    // Dark-indigo jagged core spine (~21% longer & thicker)
    const coreBoltGeo = trackGeo(bfsEnsureMinY(
      bfsBuildJaggedBoltGeo(0.70, 0.044, 0.094, seed),
      0.0,
    ));
    prong.add(new THREE.Mesh(coreBoltGeo, darkCoreMat));

    // Electric-cobalt outer jagged blade (~21% longer & thicker)
    const outerBoltGeo = trackGeo(bfsEnsureMinY(
      bfsBuildJaggedBoltGeo(0.75, 0.075, 0.106, seed),
      0.0,
    ));
    prong.add(new THREE.Mesh(outerBoltGeo, primaryMat));

    // Secondary jagged fork spur snapping off the mid-kink
    const forkGeo = trackGeo(bfsEnsureMinY(
      bfsBuildJaggedBoltGeo(0.34, 0.039, 0.060, seed + 1.4),
      0.0,
    ));
    const fork = new THREE.Mesh(forkGeo, primaryMat);
    fork.position.set(0.052 * forkDir, 0.30, 0.016);
    fork.rotation.set(0.12, 0, -0.46 * forkDir);
    prong.add(fork);

    // Bright cyan-white tip crackle spire & discharge diamonds
    const tipArcGeo = trackGeo(bfsEnsureMinY(
      bfsBuildJaggedBoltGeo(0.265, 0.031, 0.055, seed + 2.7),
      0.0,
    ));
    const tipArc = new THREE.Mesh(tipArcGeo, secondaryMat);
    tipArc.position.set(0, 0.58, 0);
    prong.add(tipArc);

    const topSpark = new THREE.Mesh(tipDiamondGeo, secondaryMat);
    topSpark.position.set(0, 0.82, 0);
    topSpark.scale.set(0.75, 1.55, 0.75);
    prong.add(topSpark);

    const botSpark = new THREE.Mesh(rootSparkGeo, secondaryMat);
    botSpark.position.set(0, 0.02, 0);
    botSpark.scale.set(0.85, 1.25, 0.85);
    prong.add(botSpark);

    root.add(prong);
    prongs.push(prong);
  }
  ctx.partLists.prongs = prongs;

  // 4. Counter-Orbiting Ionized Spark Nodes
  const sparks: THREE.Object3D[] = [];
  const sparkCoreGeo = trackGeo(new THREE.OctahedronGeometry(0.042, 0));
  const sparkCoronaGeo = trackGeo(new THREE.OctahedronGeometry(0.056, 0));
  const sparkCollarGeo = trackGeo(new THREE.TorusGeometry(0.066, 0.008, 4, 6));

  for (let i = 0; i < 4; i++) {
    const spark = new THREE.Group();
    spark.name = `shock_spark_${i}`;
    spark.add(new THREE.Mesh(sparkCoreGeo, darkCoreMat));

    const corona = new THREE.Mesh(sparkCoronaGeo, secondaryMat);
    corona.rotation.set(Math.PI * 0.25, Math.PI * 0.25, 0);
    spark.add(corona);

    const collar = new THREE.Mesh(sparkCollarGeo, primaryMat);
    collar.rotation.x = Math.PI * 0.5;
    spark.add(collar);

    root.add(spark);
    sparks.push(spark);
  }
  ctx.partLists.sparks = sparks;
}

function animateShockAura(slot: StatusAuraSlot, time: number): void {
  const r = slot.radius;
  const h = slot.height;
  const inten = clamp(slot.smoothIntensity, 0, 1);
  const spec = slot.spec;

  // High-frequency crisp electric pulse strictly clamped <= STATUS_AURA_MAX_HDR
  const crackleTick = Math.floor(time * 20 + slot.id * 3.1);
  const boltPulse = (0.76 + 0.24 * inten) * (0.86 + 0.14 * Math.abs(bfsHash(crackleTick, 9.7)));
  setAuraHDR(
    slot.primaryMat.color,
    spec.primaryHdr[0] * boltPulse,
    spec.primaryHdr[1] * boltPulse,
    spec.primaryHdr[2] * boltPulse,
  );
  setAuraHDR(
    slot.secondaryMat.color,
    spec.secondaryHdr[0] * boltPulse,
    spec.secondaryHdr[1] * boltPulse,
    spec.secondaryHdr[2] * boltPulse,
  );
  slot.primaryMat.opacity = clamp(0.36 + 0.56 * inten, 0, 0.94);
  slot.secondaryMat.opacity = clamp(0.32 + 0.56 * inten, 0, 0.90);
  slot.shadedMat.opacity = clamp(0.46 + 0.54 * inten, 0, 1.0);
  slot.darkCoreMat.opacity = clamp(0.46 + 0.50 * inten, 0, 0.96);

  // Grounded electrostatic static ring (y = 0, geometry minY = 0.012)
  const shockRing = slot.parts.shockRing;
  if (shockRing) {
    const ringJitter = bfsHash(Math.floor(time * 16), 2.3) * 0.05;
    shockRing.position.set(0, 0, 0);
    shockRing.rotation.set(0, time * 1.15 + ringJitter, 0);
    shockRing.scale.set(r, 0.85 + 0.22 * inten, r);
  }

  // Floating mid-height dark-indigo ionized ring (tilt clamped to guarantee minY > 0.05)
  const midRing = slot.parts.midRing;
  if (midRing) {
    const midY = Math.max(0.24, 0.52 * h + 0.04 * h * Math.sin(time * 4.2));
    const maxSafeTilt = Math.min(0.16, Math.max(0, (midY - 0.08) / (1.35 * r)));
    midRing.position.set(0, midY, 0);
    midRing.rotation.set(
      Math.sin(time * 3.1) * maxSafeTilt,
      -time * 1.75,
      Math.cos(time * 2.7) * maxSafeTilt,
    );
    midRing.scale.set(r, 0.80 + 0.18 * inten, r);
  }

  // 4 Jagged Faceted Lightning Arc Prongs crackling asynchronously around r * 1.24
  const prongs = slot.partLists.prongs;
  if (prongs) {
    const prongXZ = clamp(r * 0.82, 0.36, Math.min(r * 1.02, h * 0.65));
    const prongY = clamp(h * 0.44, 0.28, Math.min(h * 0.56, r * 1.35));
    for (let i = 0; i < prongs.length; i++) {
      const prong = prongs[i];
      const tick = Math.floor(time * (13 + i * 3.5) + i * 7.13);
      const jAng = bfsHash(tick, i * 1.9 + 1.1);
      const jRoll = bfsHash(tick, i * 2.7 + 4.3);
      const jPitch = bfsHash(tick, i * 3.3 + 8.1);

      const angle = time * (1.85 + (i % 2) * 0.35) + i * (TAU / 4) + jAng * 0.18;
      const orbitR = r * (1.24 + 0.06 * jRoll);
      const baseHeightNorm = lerp(0.30, 0.48, 0.5 + 0.5 * Math.sin(time * (3.6 + i * 0.7) + i * 1.8));
      const yPos = Math.max(0.16, baseHeightNorm * h);

      const snapWave = Math.pow(0.5 + 0.5 * Math.sin(time * (21 + i * 5.3) + i * 2.1), 4);
      const snapScale = (0.76 + 0.38 * snapWave) * (0.48 + 0.52 * inten);

      prong.position.set(Math.cos(angle) * orbitR, yPos, Math.sin(angle) * orbitR);
      prong.rotation.set(
        jPitch * 0.20,
        -angle + Math.PI * 0.5 + jAng * 0.32,
        jRoll * 0.22,
      );
      prong.scale.set(
        prongXZ * snapScale * (0.88 + 0.24 * Math.abs(jRoll)),
        prongY * snapScale,
        prongXZ * snapScale,
      );
    }
  }

  // Counter-orbiting ionized spark nodes
  const sparks = slot.partLists.sparks;
  if (sparks) {
    const sparkScale = clamp(Math.min(r * 0.95, h * 0.46), 0.32, 1.25) * (0.48 + 0.52 * inten);
    for (let i = 0; i < sparks.length; i++) {
      const spark = sparks[i];
      const sTick = Math.floor(time * (18 + i * 4.1) + i * 5.7);
      const jitter = bfsHash(sTick, i * 4.1 + 2.2);
      const angle = -time * 2.95 + i * (TAU / 4) + 0.42 + jitter * 0.12;
      const orbitR = r * (1.30 + 0.05 * Math.sin(time * 7.5 + i));
      const yPos = Math.max(0.18, lerp(0.38, 0.78, 0.5 + 0.5 * Math.sin(time * 5.1 + i * 1.9)) * h);
      const pulse = 0.78 + 0.34 * Math.abs(jitter);

      spark.position.set(Math.cos(angle) * orbitR, yPos, Math.sin(angle) * orbitR);
      spark.rotation.set(time * 5.5 + i, -time * 7.2 + jitter, time * 4.1);
      spark.scale.setScalar(sparkScale * pulse);
    }
  }
}

// ============================================================================
// B15 Part 2: Venom (Blight-Spore Miasma), Void-Mark (Nightlord Eclipse Brand),
//             Ward-Aegis (Golden Sanctuary Barrier)
// Splices directly into Section 3 of src/render/statusAuraVfx.ts.
// ============================================================================

/**
 * Builds a single curved, faceted botanical-blight petal tapering from base to hooked tip.
 * Local origin sits at the petal root; flares along +Z and curls upward along +Y.
 */
function vvwBuildSporePetalGeo(
  length = 0.125,
  width = 0.056,
  curlY = 0.052,
  thick = 0.016,
): THREE.BufferGeometry {
  const segs = 5;
  const pos: number[] = [];
  const idx: number[] = [];

  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const w = width * Math.sin(u * Math.PI * 0.92 + 0.08) * (1 - u * 0.25);
    const h = thick * (1 - u * 0.72);
    const cz = u * length;
    const cy = Math.sin(u * Math.PI * 0.85) * curlY + u * u * curlY * 0.35;

    // 4-point diamond blade cross-section
    pos.push(
      0, cy + h * 0.65, cz,
      w * 0.5, cy, cz,
      0, cy - h * 0.45, cz,
      -w * 0.5, cy, cz,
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

  // Cap tapered tip
  const tipIdx = (segs + 1) * 4;
  pos.push(0, curlY * 1.18, length * 1.08);
  const lastRow = segs * 4;
  for (let s = 0; s < 4; s++) {
    const sn = (s + 1) % 4;
    idx.push(lastRow + s, tipIdx, lastRow + sn);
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
 * Builds a forged, beveled crescent-blade arc lying in the XZ plane, tapering sharply to
 * razor lunar horns at both startAngle and endAngle.
 */
function vvwBuildCrescentArcGeo(
  innerR: number,
  outerR: number,
  halfHeight: number,
  startAngle: number,
  endAngle: number,
  segs = 24,
  shade?: { baseHex: number; rimHex: number; metallicSpec?: number },
): THREE.BufferGeometry {
  const pos: number[] = [];
  const idx: number[] = [];
  const midBase = (innerR + outerR) * 0.5;
  const maxHalfW = (outerR - innerR) * 0.5;

  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const a = lerp(startAngle, endAngle, u);
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const taper = Math.pow(Math.max(0, Math.sin(u * Math.PI)), 0.62);
    const rCenter = midBase + maxHalfW * 0.22 * taper;
    const hw = Math.max(0.005, maxHalfW * (0.08 + 0.92 * taper));
    const hh = Math.max(0.004, halfHeight * (0.14 + 0.86 * taper));
    const rSpine = rCenter + hw * 0.22;

    // 4-point hollow-grind crescent blade cross-section
    pos.push(
      ca * (rCenter + hw), 0, sa * (rCenter + hw),
      ca * rSpine, hh, sa * rSpine,
      ca * Math.max(0.04, rCenter - hw), 0, sa * Math.max(0.04, rCenter - hw),
      ca * rSpine, -hh, sa * rSpine,
    );
  }

  for (let i = 0; i < segs; i++) {
    const rowA = i * 4;
    const rowB = (i + 1) * 4;
    for (let s = 0; s < 4; s++) {
      const sn = (s + 1) % 4;
      idx.push(rowA + s, rowB + s, rowA + sn, rowA + sn, rowB + s, rowB + sn);
    }
  }

  // Cap both razor tips
  const tipStartIdx = (segs + 1) * 4;
  const tipEndIdx = tipStartIdx + 1;
  const a0 = startAngle - 0.035;
  const a1 = endAngle + 0.035;
  pos.push(
    Math.cos(a0) * (midBase + maxHalfW * 0.16), 0, Math.sin(a0) * (midBase + maxHalfW * 0.16),
    Math.cos(a1) * (midBase + maxHalfW * 0.16), 0, Math.sin(a1) * (midBase + maxHalfW * 0.16),
  );
  for (let s = 0; s < 4; s++) {
    const sn = (s + 1) % 4;
    idx.push(tipStartIdx, s, sn);
    idx.push(segs * 4 + s, tipEndIdx, segs * 4 + sn);
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  indexed.setIndex(idx);
  const geo = indexed.toNonIndexed();
  indexed.dispose();
  geo.computeVertexNormals();
  if (shade) {
    return bakeAuraSculptedGeo(geo, shade.baseHex, shade.rimHex, {
      aoStrength: 0.20,
      rimStrength: 0.56,
      metallicSpec: shade.metallicSpec ?? 0.54,
    });
  }
  return geo;
}

/**
 * Builds one cleaved beveled half-moon wedge for the Nightlord sundered eclipse emblem.
 * Lies in the XY plane facing +Z, shifted along `side` (+1 or -1) perpendicular to the rift angle.
 */
function vvwBuildSunderedDiscHalfGeo(
  radius: number,
  halfDepth: number,
  gapOffset: number,
  side: 1 | -1,
  segs = 10,
): THREE.BufferGeometry {
  const pos: number[] = [];
  const idx: number[] = [];
  const cleftAngle = 0.52; // ~30 deg dramatic diagonal sunder line
  const nx = -Math.sin(cleftAngle) * side;
  const ny = Math.cos(cleftAngle) * side;
  const ox = nx * gapOffset;
  const oy = ny * gapOffset;
  const startA = cleftAngle + (side > 0 ? 0 : Math.PI);

  // Center front (0) & center back (1)
  pos.push(ox + nx * radius * 0.28, oy + ny * radius * 0.28, halfDepth);
  pos.push(ox + nx * radius * 0.28, oy + ny * radius * 0.28, -halfDepth);

  // Outer beveled arc vertices: front bevel (2 + i*3), rim edge (3 + i*3), back bevel (4 + i*3)
  for (let i = 0; i <= segs; i++) {
    const a = startA + (i / segs) * Math.PI;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const rBevel = radius * 0.84;
    pos.push(
      ox + ca * rBevel, oy + sa * rBevel, halfDepth,
      ox + ca * radius, oy + sa * radius, 0,
      ox + ca * rBevel, oy + sa * rBevel, -halfDepth,
    );
  }

  for (let i = 0; i < segs; i++) {
    const fA = 2 + i * 3;
    const rA = fA + 1;
    const bA = fA + 2;
    const fB = 2 + (i + 1) * 3;
    const rB = fB + 1;
    const bB = fB + 2;

    // Front face & front bevel
    idx.push(0, fA, fB);
    idx.push(fA, rA, rB, fA, rB, fB);
    // Back face & back bevel
    idx.push(1, bB, bA);
    idx.push(bA, rB, rA, bA, bB, rB);
  }

  // Cleaved straight edge closing cap between i = 0 and i = segs
  const f0 = 2;
  const r0 = 3;
  const b0 = 4;
  const fN = 2 + segs * 3;
  const rN = fN + 1;
  const bN = fN + 2;
  idx.push(0, fN, f0);
  idx.push(1, b0, bN);
  idx.push(f0, fN, rN, f0, rN, r0);
  idx.push(r0, rN, bN, r0, bN, b0);

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  indexed.setIndex(idx);
  const geo = indexed.toNonIndexed();
  indexed.dispose();
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a sharp double-ended diamond rift blade slicing diagonally through the sundered eclipse.
 */
function vvwBuildRiftBladeGeo(
  length: number,
  width: number,
  depth: number,
  tiltAngle = 0.52,
): THREE.BufferGeometry {
  const halfL = length * 0.5;
  const halfW = width * 0.5;
  const halfD = depth * 0.5;
  const ct = Math.cos(tiltAngle);
  const st = Math.sin(tiltAngle);

  const raw: readonly [number, number, number][] = [
    [halfL, 0, 0],       // 0: +tip
    [-halfL, 0, 0],      // 1: -tip
    [0, halfW, 0],       // 2: +side
    [0, 0, halfD],       // 3: +front
    [0, -halfW, 0],      // 4: -side
    [0, 0, -halfD],      // 5: -back
  ];
  const pos: number[] = [];
  for (let i = 0; i < raw.length; i++) {
    const x = raw[i][0];
    const y = raw[i][1];
    pos.push(x * ct - y * st, x * st + y * ct, raw[i][2]);
  }
  const idx = [
    0, 2, 3, 0, 3, 4, 0, 4, 5, 0, 5, 2,
    1, 3, 2, 1, 4, 3, 1, 5, 4, 1, 2, 5,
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
 * Builds a low-profile grounded floor chevron notch with all vertices strictly at y >= 0.
 */
function vvwBuildFloorChevronGeo(
  length: number,
  width: number,
  crestY: number,
): THREE.BufferGeometry {
  const hw = width * 0.5;
  const pos = [
    0, 0.008, length,          // 0: inner tip
    hw, 0.004, 0,              // 1: right wing
    0, crestY, length * 0.34,  // 2: raised dorsal crest
    -hw, 0.004, 0,             // 3: left wing
    0, 0.004, -length * 0.22,  // 4: rear notch tail
  ];
  const idx = [
    0, 1, 2,
    0, 2, 3,
    2, 1, 4,
    2, 4, 3,
    0, 3, 4,
    0, 4, 1,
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
 * Builds a domed, beveled point-up hexagonal shield face in the XY plane (+Z outward)
 * engineered so grazing bevels ignite bright golden-amber Fresnel highlights under NormalBlending.
 */
function vvwBuildHexShieldGeo(
  innerR: number,
  outerR: number,
  frontPeakZ: number,
  frontBevelZ: number,
  rimZ: number,
  backBevelZ: number,
): THREE.BufferGeometry {
  const pos: number[] = [];
  const idx: number[] = [];

  // 0: front center apex, 1: back center apex
  pos.push(0, 0, frontPeakZ);
  pos.push(0, 0, backBevelZ - 0.008);

  // Per hex corner (6 corners, point-up at +90 deg and -90 deg):
  // frontInner (2 + s*3), outerRim (3 + s*3), backInner (4 + s*3)
  for (let s = 0; s < 6; s++) {
    const a = (s / 6) * TAU + Math.PI / 6;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    pos.push(
      ca * innerR, sa * innerR, frontBevelZ,
      ca * outerR, sa * outerR, rimZ,
      ca * innerR, sa * innerR, backBevelZ,
    );
  }

  for (let s = 0; s < 6; s++) {
    const sn = (s + 1) % 6;
    const fA = 2 + s * 3;
    const rA = fA + 1;
    const bA = fA + 2;
    const fB = 2 + sn * 3;
    const rB = fB + 1;
    const bB = fB + 2;

    // Front dome plateau + outer Fresnel bevel
    idx.push(0, fA, fB);
    idx.push(fA, rA, rB, fA, rB, fB);
    // Back dome + back bevel
    idx.push(1, bB, bA);
    idx.push(bA, rB, rA, bA, bB, rB);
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
 * Builds a gothic-sanctuary beveled hexagonal armor outer rim frame in the XY plane (+Z outward)
 * with flared corner flanges at each of the 6 hexagonal apexes.
 */
function vvwBuildHexFrameGeo(
  innerR: number,
  outerR: number,
  frontZ: number,
  backZ: number,
  cornerFlare = 0.024,
  shade?: { baseHex: number; rimHex: number; metallicSpec?: number },
): THREE.BufferGeometry {
  const pos: number[] = [];
  const idx: number[] = [];
  const steps = 12; // 6 corners + 6 edge midpoints for flared gothic bevels

  for (let i = 0; i < steps; i++) {
    const cornerIdx = Math.floor(i / 2);
    const isCorner = (i % 2) === 0;
    const a0 = (cornerIdx / 6) * TAU + Math.PI / 6;
    const a1 = (((cornerIdx + 1) % 6) / 6) * TAU + Math.PI / 6;

    const x0 = Math.cos(a0);
    const y0 = Math.sin(a0);
    const x1 = Math.cos(a1);
    const y1 = Math.sin(a1);

    // Exact hexagonal edge interpolation so edges remain crisp straight lines
    const vx = isCorner ? x0 : (x0 + x1) * 0.5;
    const vy = isCorner ? y0 : (y0 + y1) * 0.5;
    const flare = isCorner ? cornerFlare : 0;
    const crestBoost = isCorner ? 0.008 : 0;

    const rIn = innerR;
    const rMid = lerp(innerR, outerR, 0.46) + flare * 0.55;
    const rOut = outerR + flare;
    const zMid = (frontZ + backZ) * 0.5;

    pos.push(
      vx * rIn, vy * rIn, zMid + 0.004,
      vx * rMid, vy * rMid, frontZ + crestBoost,
      vx * rOut, vy * rOut, zMid,
      vx * rMid, vy * rMid, backZ,
    );
  }

  for (let i = 0; i < steps; i++) {
    const inx = (i + 1) % steps;
    const rowA = i * 4;
    const rowB = inx * 4;
    for (let p = 0; p < 4; p++) {
      const pn = (p + 1) % 4;
      idx.push(rowA + p, rowB + p, rowA + pn, rowA + pn, rowB + p, rowB + pn);
    }
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  indexed.setIndex(idx);
  const geo = indexed.toNonIndexed();
  indexed.dispose();
  geo.computeVertexNormals();
  if (shade) {
    return bakeAuraSculptedGeo(geo, shade.baseHex, shade.rimHex, {
      aoStrength: 0.22,
      rimStrength: 0.58,
      metallicSpec: shade.metallicSpec ?? 0.64,
    });
  }
  return geo;
}

/**
 * Builds an embossed 4-point sanctuary star/chevron crest proud on the +Z face of a ward facet.
 */
function vvwBuildSanctuaryCrestGeo(
  verticalLen: number,
  horizLen: number,
  waistR: number,
  baseZ: number,
  peakZ: number,
): THREE.BufferGeometry {
  const pos: number[] = [];
  const idx: number[] = [];

  // 0: front center peak, 1: back base center
  pos.push(0, 0, peakZ);
  pos.push(0, 0, baseZ);

  const ring: readonly [number, number][] = [
    [0, verticalLen],
    [-waistR, waistR],
    [-horizLen, 0],
    [-waistR, -waistR],
    [0, -verticalLen * 0.94],
    [waistR, -waistR],
    [horizLen, 0],
    [waistR, waistR],
  ];

  const midZ = lerp(baseZ, peakZ, 0.28);
  for (let i = 0; i < ring.length; i++) {
    pos.push(ring[i][0], ring[i][1], midZ);
  }

  for (let i = 0; i < ring.length; i++) {
    const cur = 2 + i;
    const nxt = 2 + ((i + 1) % ring.length);
    idx.push(0, cur, nxt);
    idx.push(1, nxt, cur);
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
// 3.4 VENOM — Blight-Spore Miasma Tendrils
// ============================================================================

function buildVenomAuraSlot(ctx: StatusAuraBuildCtx): void {
  // 1. Grounded Blight Floor Ring (all vertices strictly y >= 0.012)
  const venomRing = new THREE.Group();
  venomRing.name = 'venomRing';

  const outerChitinGeo = ctx.trackGeo(buildAuraRingGeo(1.08, 1.33, 0.052, 32, {
    crestFreq: 4,
    crestAmp: 0.072,
    shade: { baseHex: 0x17251c, rimHex: 0x35d674, metallicSpec: 0.44 },
  }));
  venomRing.add(new THREE.Mesh(outerChitinGeo, ctx.shadedMat));

  const darkShadowRingGeo = ctx.trackGeo(buildAuraRingGeo(1.02, 1.13, 0.024, 28));
  venomRing.add(new THREE.Mesh(darkShadowRingGeo, ctx.darkCoreMat));

  const toxinVeinRingGeo = ctx.trackGeo(buildAuraRingGeo(1.14, 1.24, 0.062, 32, {
    crestFreq: 4,
    crestAmp: 0.06,
  }));
  venomRing.add(new THREE.Mesh(toxinVeinRingGeo, ctx.primaryMat));

  // 8 sculpted outward-curling blight thorns rising cleanly from the floor ring
  const floorThornGeo = ctx.trackGeo(bakeAuraSculptedGeo(
    buildCurvedHornGeo(
      0.13,
      0.022,
      0.02,
      0.012,
      0.045,
      6,
      5,
      srgbHexToLinear(0x18261d),
      srgbHexToLinear(0x42e07c),
    ),
    0x18261d,
    0x42e07c,
    { aoStrength: 0.24, metallicSpec: 0.42 },
  ));
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    const thorn = new THREE.Mesh(floorThornGeo, ctx.shadedMat);
    thorn.position.set(Math.cos(a) * 1.24, 0.032, Math.sin(a) * 1.24);
    thorn.rotation.y = Math.PI * 0.5 - a;
    venomRing.add(thorn);
  }

  venomRing.position.y = 0.012;
  ctx.parts.venomRing = venomRing;
  ctx.root.add(venomRing);

  // 2. EXACTLY 4 Sinuous Sculpted Emerald-Violet Toxic Spore Ribbons
  const tendrils: THREE.Object3D[] = [];
  const tipCalyxGeo = ctx.trackGeo(buildAuraLoftGeo(
    [
      { y: 0.0, rx: 0.038, rz: 0.038 },
      { y: 0.045, rx: 0.052, rz: 0.052 },
      { y: 0.10, rx: 0.012, rz: 0.012 },
    ],
    6,
    0x1b242c,
    0x44e27a,
    { aoStrength: 0.24, metallicSpec: 0.42 },
  ));

  for (let i = 0; i < 4; i++) {
    const tendril = new THREE.Group();
    tendril.name = `venomTendril_${i}`;
    const isEmerald = (i % 2) === 0;
    const phase = (i / 4) * TAU;
    const rBot = isEmerald ? 1.15 : 1.26;
    const rTop = isEmerald ? 1.30 : 1.16;
    const turns = isEmerald ? 0.68 : 0.60;

    // Primary/Secondary sculpted toxin ribbon (r = 1.15..1.32, y = 0.04..0.92)
    const ribbonGeo = ctx.trackGeo(buildAuraRibbonGeo(
      rBot,
      rTop,
      0.04,
      0.92,
      turns,
      0.115,
      0.048,
      26,
      phase,
    ));
    tendril.add(new THREE.Mesh(ribbonGeo, isEmerald ? ctx.primaryMat : ctx.secondaryMat));

    // Contrasting edge-fillet wisp hugging the outer crest
    const filletGeo = ctx.trackGeo(buildAuraRibbonGeo(
      rBot + 0.025,
      rTop + 0.02,
      0.09,
      0.86,
      turns * 0.96,
      0.044,
      0.022,
      22,
      phase + 0.14,
    ));
    tendril.add(new THREE.Mesh(filletGeo, isEmerald ? ctx.secondaryMat : ctx.primaryMat));

    // Slim dark-chitin spine tendril grounding the silhouette
    const spineGeo = ctx.trackGeo(buildAuraRibbonGeo(
      rBot - 0.032,
      rTop - 0.026,
      0.04,
      0.90,
      turns,
      0.046,
      0.036,
      24,
      phase,
    ));
    tendril.add(new THREE.Mesh(spineGeo, ctx.darkCoreMat));

    // Sculpted chitin tip bud crowning the rising tendril
    const endA = phase + turns * TAU;
    const tipBud = new THREE.Mesh(tipCalyxGeo, ctx.shadedMat);
    tipBud.position.set(Math.cos(endA) * rTop, 0.87, Math.sin(endA) * rTop);
    tendril.add(tipBud);

    tendrils.push(tendril);
    ctx.root.add(tendril);
  }
  ctx.partLists.tendrils = tendrils;

  // 3. EXACTLY 6 Dark-Core Spore Motes ringed by sculpted emerald/violet toxin petals
  const spores: THREE.Object3D[] = [];
  const podGeo = ctx.trackGeo(new THREE.IcosahedronGeometry(0.068, 0));
  const petalGeo = ctx.trackGeo(vvwBuildSporePetalGeo(0.118, 0.054, 0.048, 0.016));
  const calyxCupGeo = ctx.trackGeo(buildAuraLoftGeo(
    [
      { y: -0.056, rx: 0.026, rz: 0.026 },
      { y: -0.022, rx: 0.062, rz: 0.062 },
      { y: 0.008, rx: 0.048, rz: 0.048 },
    ],
    6,
    0x1a1c2a,
    0x9a4de8,
    { aoStrength: 0.24, metallicSpec: 0.40 },
  ));
  const crownPipGeo = ctx.trackGeo(new THREE.OctahedronGeometry(0.034, 0));

  for (let i = 0; i < 6; i++) {
    const spore = new THREE.Group();
    spore.name = `venomSpore_${i}`;
    const isEmerald = (i % 2) === 0;

    // Dark-indigo faceted inner spore pod
    const pod = new THREE.Mesh(podGeo, ctx.darkCoreMat);
    pod.scale.set(0.88, 1.18, 0.88);
    spore.add(pod);

    // Sculpted dark-chitin base calyx cup
    spore.add(new THREE.Mesh(calyxCupGeo, ctx.shadedMat));

    // 4 sculpted toxin petals ringing the dark pod
    const petalMat = isEmerald ? ctx.primaryMat : ctx.secondaryMat;
    for (let p = 0; p < 4; p++) {
      const petal = new THREE.Mesh(petalGeo, petalMat);
      petal.rotation.y = (p / 4) * TAU + (isEmerald ? 0 : Math.PI * 0.25);
      petal.position.y = -0.006;
      spore.add(petal);
    }

    // Contrasting luminous crown spore seed
    const crown = new THREE.Mesh(crownPipGeo, isEmerald ? ctx.secondaryMat : ctx.primaryMat);
    crown.position.y = 0.072;
    spore.add(crown);

    spores.push(spore);
    ctx.root.add(spore);
  }
  ctx.partLists.spores = spores;
}

function animateVenomAura(slot: StatusAuraSlot, time: number): void {
  const intensity = clamp(slot.smoothIntensity, 0, 1);
  const r = slot.radius;
  const h = slot.height;
  const spec = slot.spec;

  const pulseA = 0.86 + 0.14 * Math.sin(time * 3.4);
  const pulseB = 0.86 + 0.14 * Math.sin(time * 2.9 + 1.8);
  const hdrScale = (0.72 + 0.28 * intensity);
  setAuraHDR(
    slot.primaryMat.color,
    spec.primaryHdr[0] * hdrScale * pulseA,
    spec.primaryHdr[1] * hdrScale * pulseA,
    spec.primaryHdr[2] * hdrScale * pulseA,
    STATUS_AURA_MAX_HDR,
  );
  setAuraHDR(
    slot.secondaryMat.color,
    spec.secondaryHdr[0] * hdrScale * pulseB,
    spec.secondaryHdr[1] * hdrScale * pulseB,
    spec.secondaryHdr[2] * hdrScale * pulseB,
    STATUS_AURA_MAX_HDR,
  );
  slot.primaryMat.opacity = clamp(0.88 * intensity, 0, 0.92);
  slot.secondaryMat.opacity = clamp(0.82 * intensity, 0, 0.88);
  slot.shadedMat.opacity = clamp(0.95 * intensity, 0, 0.98);
  slot.darkCoreMat.opacity = clamp(0.94 * intensity, 0, 0.96);

  // Grounded Blight Floor Ring
  const ring = slot.parts.venomRing;
  if (ring) {
    const ringBreath = 0.985 + 0.03 * Math.sin(time * 2.5);
    ring.position.set(0, 0.012, 0);
    ring.rotation.set(0, time * 0.42, 0);
    ring.scale.set(
      r * ringBreath,
      clamp(h * 0.55, 0.65, 1.8) * (0.85 + 0.15 * intensity),
      r * ringBreath,
    );
  }

  // 4 Sinuous Sculpted Emerald-Violet Ribbons
  const tendrils = slot.partLists.tendrils;
  if (tendrils) {
    for (let i = 0; i < tendrils.length; i++) {
      const t = tendrils[i];
      const isEven = (i % 2) === 0;
      const sway = Math.sin(time * 2.8 + i * 1.57);
      const lift = Math.sin(time * 2.3 + i * 1.9);
      const radMul = r * (0.98 + 0.045 * sway);
      const hMul = h * (0.84 + 0.16 * intensity) * (0.94 + 0.06 * lift);
      t.position.set(0, 0.012 + Math.max(0, lift * 0.016), 0);
      t.rotation.set(0, time * (isEven ? 0.92 : -0.68) + i * 0.35, 0);
      t.scale.set(radMul, hMul, radMul);
    }
  }

  // 6 Dark-Core Spore Motes spiraling lazily upward (y = 0.20..0.95 * h, strictly grounded)
  const spores = slot.partLists.spores;
  if (spores) {
    const baseSporeScale = clamp(Math.min(h * 0.36, r * 0.85 + 0.22), 0.24, 1.45);
    for (let i = 0; i < spores.length; i++) {
      const s = spores[i];
      const speed = 0.24 + (i % 3) * 0.045;
      const rawPhase = time * speed + i * (1 / 6);
      const cycle = rawPhase - Math.floor(rawPhase);
      const env = smoothstep(0, 0.14, cycle) * (1 - smoothstep(0.84, 1.0, cycle));
      const sc = baseSporeScale * (0.55 + 0.55 * env) * (0.78 + 0.22 * intensity);
      const orbitA = time * (0.85 + (i % 2) * 0.28) + i * (TAU / 6) + cycle * 2.4;
      const orbitR = r * (1.14 + 0.16 * Math.sin(cycle * Math.PI) + 0.04 * Math.cos(time * 2.2 + i));
      const minSafeY = sc * 0.16 + 0.04;
      const sy = Math.max(minSafeY, lerp(0.20, 0.95, cycle) * h);

      s.position.set(Math.cos(orbitA) * orbitR, sy, Math.sin(orbitA) * orbitR);
      s.rotation.set(
        0.26 * Math.sin(time * 1.9 + i * 1.1),
        time * 1.8 + i * 1.05,
        0.22 * Math.cos(time * 1.6 + i * 0.9),
      );
      s.scale.setScalar(sc);
    }
  }
}

// ============================================================================
// 3.5 VOID-MARK — Nightlord Eclipse Brand
// ============================================================================

function buildVoidMarkAuraSlot(ctx: StatusAuraBuildCtx): void {
  // 1. Rotating Dark-Obsidian & Violet-Gold Sundered-Moon Sigil Ring
  const eclipseRing = new THREE.Group();
  eclipseRing.name = 'eclipseRing';

  // Twin sculpted split dark-obsidian crescent arcs with gilded bevel trim
  const arcGap = 0.26;
  const arcBodyAGeo = ctx.trackGeo(vvwBuildCrescentArcGeo(
    1.15,
    1.34,
    0.054,
    arcGap,
    Math.PI - arcGap,
    24,
    { baseHex: 0x150f24, rimHex: 0xd9a13c, metallicSpec: 0.58 },
  ));
  const arcBodyBGeo = ctx.trackGeo(vvwBuildCrescentArcGeo(
    1.15,
    1.34,
    0.054,
    Math.PI + arcGap,
    TAU - arcGap,
    24,
    { baseHex: 0x150f24, rimHex: 0xd9a13c, metallicSpec: 0.58 },
  ));
  eclipseRing.add(new THREE.Mesh(arcBodyAGeo, ctx.shadedMat));
  eclipseRing.add(new THREE.Mesh(arcBodyBGeo, ctx.shadedMat));

  // Gilded outer bevel edge arcs crowning the twin obsidian crescents (obsidian-gold outer rim)
  const arcTrimAGeo = ctx.trackGeo(vvwBuildCrescentArcGeo(1.30, 1.355, 0.026, arcGap + 0.04, Math.PI - arcGap - 0.04, 20));
  const arcTrimBGeo = ctx.trackGeo(vvwBuildCrescentArcGeo(1.30, 1.355, 0.026, Math.PI + arcGap + 0.04, TAU - arcGap - 0.04, 20));
  const trimA = new THREE.Mesh(arcTrimAGeo, ctx.secondaryMat);
  trimA.position.y = 0.016;
  const trimB = new THREE.Mesh(arcTrimBGeo, ctx.secondaryMat);
  trimB.position.y = 0.016;
  eclipseRing.add(trimA, trimB);

  // Luminous Nightlord amethyst-violet inner crescent rune arcs lining the tilted sundered-moon ring
  const violetInnerArcAGeo = ctx.trackGeo(vvwBuildCrescentArcGeo(1.11, 1.185, 0.036, arcGap + 0.03, Math.PI - arcGap - 0.03, 22));
  const violetInnerArcBGeo = ctx.trackGeo(vvwBuildCrescentArcGeo(1.11, 1.185, 0.036, Math.PI + arcGap + 0.03, TAU - arcGap - 0.03, 22));
  const violetInnerA = new THREE.Mesh(violetInnerArcAGeo, ctx.primaryMat);
  violetInnerA.name = 'voidInnerArcA';
  violetInnerA.position.y = 0.014;
  const violetInnerB = new THREE.Mesh(violetInnerArcBGeo, ctx.primaryMat);
  violetInnerB.name = 'voidInnerArcB';
  violetInnerB.position.y = 0.014;
  eclipseRing.add(violetInnerA, violetInnerB);

  // 8 Luminous amethyst-violet etched inner rune sigils flanking the crescent arcs
  const innerRuneGeo = ctx.trackGeo(vvwBuildRiftBladeGeo(0.115, 0.036, 0.038, 0.0));
  const runeAngles: readonly number[] = [
    0.66, 1.24, 1.90, 2.48,
    Math.PI + 0.66, Math.PI + 1.24, Math.PI + 1.90, Math.PI + 2.48,
  ];
  for (let i = 0; i < runeAngles.length; i++) {
    const ra = runeAngles[i];
    const rune = new THREE.Mesh(innerRuneGeo, ctx.primaryMat);
    rune.name = `voidInnerRune_${i}`;
    rune.position.set(Math.cos(ra) * 1.135, 0.022, Math.sin(ra) * 1.135);
    rune.rotation.set(Math.PI * 0.5, -ra, 0);
    eclipseRing.add(rune);
  }

  // Dark-core crimson-violet sundered eclipse emblem mounted at the front cleft (+X / a = 0)
  const emblem = new THREE.Group();
  emblem.name = 'vvwEclipseEmblem';
  const discHalfPosGeo = ctx.trackGeo(vvwBuildSunderedDiscHalfGeo(0.145, 0.024, 0.018, 1, 10));
  const discHalfNegGeo = ctx.trackGeo(vvwBuildSunderedDiscHalfGeo(0.145, 0.024, 0.018, -1, 10));
  const riftSeamGeo = ctx.trackGeo(vvwBuildRiftBladeGeo(0.36, 0.036, 0.048, 0.52));
  const emblemHaloGeo = ctx.trackGeo(bakeAuraSculptedGeo(
    new THREE.TorusGeometry(0.165, 0.016, 6, 18),
    0x1c1428,
    0xe5b246,
    { aoStrength: 0.18, metallicSpec: 0.62 },
  ));

  emblem.add(new THREE.Mesh(discHalfPosGeo, ctx.darkCoreMat));
  emblem.add(new THREE.Mesh(discHalfNegGeo, ctx.darkCoreMat));
  emblem.add(new THREE.Mesh(riftSeamGeo, ctx.primaryMat));
  emblem.add(new THREE.Mesh(emblemHaloGeo, ctx.shadedMat));
  emblem.position.set(1.24, 0, 0);
  emblem.rotation.y = Math.PI * 0.5; // Face outward along +X
  eclipseRing.add(emblem);
  ctx.parts.vvwEmblem = emblem;

  // Rear opposing smaller sundered eclipse crest at -X (a = PI) for 360-deg silhouette clarity
  const rearEmblem = new THREE.Group();
  rearEmblem.add(new THREE.Mesh(discHalfPosGeo, ctx.darkCoreMat));
  rearEmblem.add(new THREE.Mesh(discHalfNegGeo, ctx.darkCoreMat));
  rearEmblem.add(new THREE.Mesh(riftSeamGeo, ctx.primaryMat));
  rearEmblem.position.set(-1.24, 0, 0);
  rearEmblem.rotation.y = -Math.PI * 0.5;
  rearEmblem.scale.setScalar(0.76);
  eclipseRing.add(rearEmblem);
  ctx.parts.vvwRearEmblem = rearEmblem;

  // Counter-rotating obsidian-gold & luminous amethyst-violet rune astrolabe band studded with 6 diamond eclipse shards
  const astrolabe = new THREE.Group();
  astrolabe.name = 'vvwAstrolabe';

  const astroBandGeo = ctx.trackGeo(buildAuraRingGeo(1.105, 1.155, 0.030, 36));
  const astroBand = new THREE.Mesh(astroBandGeo, ctx.secondaryMat);
  astroBand.position.y = -0.015;
  astrolabe.add(astroBand);

  const astroVioletRuneGeo = ctx.trackGeo(buildAuraRingGeo(1.03, 1.10, 0.042, 36, {
    crestFreq: 12,
    crestAmp: 0.09,
  }));
  const astroVioletRune = new THREE.Mesh(astroVioletRuneGeo, ctx.primaryMat);
  astroVioletRune.name = 'voidAstrolabeVioletRune';
  astroVioletRune.position.y = -0.008;
  astrolabe.add(astroVioletRune);

  const astroCoreRailGeo = ctx.trackGeo(buildAuraRingGeo(1.00, 1.045, 0.022, 32));
  const astroCoreRail = new THREE.Mesh(astroCoreRailGeo, ctx.darkCoreMat);
  astroCoreRail.position.y = -0.011;
  astrolabe.add(astroCoreRail);

  const voidPips: THREE.Object3D[] = [];
  const shardGemGeo = ctx.trackGeo(new THREE.OctahedronGeometry(0.062, 0));
  const shardBezelGeo = ctx.trackGeo(new THREE.OctahedronGeometry(0.052, 0));
  const shardCollarGeo = ctx.trackGeo(new THREE.TorusGeometry(0.044, 0.009, 5, 6));

  for (let i = 0; i < 6; i++) {
    const pip = new THREE.Group();
    pip.name = `voidPip_${i}`;
    const a = (i / 6) * TAU;

    const gem = new THREE.Mesh(shardGemGeo, ctx.primaryMat);
    gem.scale.set(0.50, 1.48, 0.50);
    pip.add(gem);

    const bezel = new THREE.Mesh(shardBezelGeo, ctx.darkCoreMat);
    bezel.scale.set(0.76, 0.68, 0.76);
    pip.add(bezel);

    const collar = new THREE.Mesh(shardCollarGeo, ctx.secondaryMat);
    collar.rotation.x = Math.PI * 0.5;
    pip.add(collar);

    pip.position.set(Math.cos(a) * 1.15, 0, Math.sin(a) * 1.15);
    voidPips.push(pip);
    astrolabe.add(pip);
  }
  ctx.partLists.voidPips = voidPips;
  ctx.parts.vvwAstrolabe = astrolabe;
  eclipseRing.add(astrolabe);

  ctx.parts.eclipseRing = eclipseRing;
  ctx.root.add(eclipseRing);

  // 2. Grounded Eclipse Shadow Tether Ring (y >= 0.012, r = 1.08..1.34)
  const voidFloorRing = new THREE.Group();
  voidFloorRing.name = 'voidFloorRing';

  const floorObsidianGeo = ctx.trackGeo(buildAuraRingGeo(1.08, 1.34, 0.048, 36, {
    crestFreq: 6,
    crestAmp: 0.055,
    shade: { baseHex: 0x140e22, rimHex: 0xcf9438, metallicSpec: 0.52 },
  }));
  voidFloorRing.add(new THREE.Mesh(floorObsidianGeo, ctx.shadedMat));

  const floorShadowGeo = ctx.trackGeo(buildAuraRingGeo(1.02, 1.13, 0.022, 32));
  voidFloorRing.add(new THREE.Mesh(floorShadowGeo, ctx.darkCoreMat));

  const floorRiftSeamGeo = ctx.trackGeo(buildAuraRingGeo(1.14, 1.25, 0.062, 36, {
    crestFreq: 6,
    crestAmp: 0.052,
  }));
  voidFloorRing.add(new THREE.Mesh(floorRiftSeamGeo, ctx.primaryMat));

  const chevronGeo = ctx.trackGeo(vvwBuildFloorChevronGeo(0.12, 0.095, 0.042));
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU;
    const chev = new THREE.Mesh(chevronGeo, ctx.secondaryMat);
    chev.position.set(Math.cos(a) * 1.29, 0.012, Math.sin(a) * 1.29);
    // Point chevron tip (+Z) inward toward the target center
    chev.rotation.y = Math.PI * 0.5 - a + Math.PI;
    voidFloorRing.add(chev);
  }

  voidFloorRing.position.y = 0.012;
  ctx.parts.voidFloorRing = voidFloorRing;
  ctx.root.add(voidFloorRing);
}

function animateVoidMarkAura(slot: StatusAuraSlot, time: number): void {
  const intensity = clamp(slot.smoothIntensity, 0, 1);
  const r = slot.radius;
  const h = slot.height;
  const spec = slot.spec;

  const riftPulse = 0.85 + 0.15 * Math.sin(time * 4.1);
  const goldPulse = 0.88 + 0.12 * Math.sin(time * 2.6 + 1.1);
  const hdrScale = 0.72 + 0.28 * intensity;
  setAuraHDR(
    slot.primaryMat.color,
    spec.primaryHdr[0] * hdrScale * riftPulse,
    spec.primaryHdr[1] * hdrScale * riftPulse,
    spec.primaryHdr[2] * hdrScale * riftPulse,
    STATUS_AURA_MAX_HDR,
  );
  setAuraHDR(
    slot.secondaryMat.color,
    spec.secondaryHdr[0] * hdrScale * goldPulse,
    spec.secondaryHdr[1] * hdrScale * goldPulse,
    spec.secondaryHdr[2] * hdrScale * goldPulse,
    STATUS_AURA_MAX_HDR,
  );
  slot.primaryMat.opacity = clamp(0.90 * intensity, 0, 0.94);
  slot.secondaryMat.opacity = clamp(0.84 * intensity, 0, 0.90);
  slot.shadedMat.opacity = clamp(0.96 * intensity, 0, 0.98);
  slot.darkCoreMat.opacity = clamp(0.96 * intensity, 0, 0.98);

  // Hovering Sundered-Moon Sigil Ring (y = 0.68 * h, tilt safely bounded so minY >= 0.04)
  const eclipseRing = slot.parts.eclipseRing;
  if (eclipseRing) {
    const ringScaleY = clamp(r, 0.50, 2.0);
    const halfExtY = 0.19 * ringScaleY;
    const bob = Math.sin(time * 2.2) * Math.min(0.05, h * 0.04);
    const ringY = Math.max(halfExtY + 0.06, h * 0.68 + bob);
    const outerReach = r * 1.40;
    const availClearance = Math.max(0, ringY - halfExtY - 0.04);
    const maxSafeTilt = Math.asin(clamp(availClearance / Math.max(0.15, outerReach), 0, 0.27));
    const tilt = Math.min(0.24, maxSafeTilt);
    const ringBreath = 0.985 + 0.03 * Math.sin(time * 2.8);

    eclipseRing.position.set(0, ringY, 0);
    eclipseRing.rotation.order = 'YXZ';
    eclipseRing.rotation.y = time * 0.94;
    eclipseRing.rotation.x = tilt * Math.cos(time * 0.65);
    eclipseRing.rotation.z = tilt * Math.sin(time * 0.65);
    eclipseRing.scale.set(
      r * ringBreath * (0.90 + 0.10 * intensity),
      ringScaleY * (0.88 + 0.12 * intensity),
      r * ringBreath * (0.90 + 0.10 * intensity),
    );
  }

  // Counter-rotating gilded astrolabe band
  const astrolabe = slot.parts.vvwAstrolabe;
  if (astrolabe) {
    astrolabe.rotation.y = -time * 2.05;
  }

  // Pulsing front & rear sundered eclipse emblems
  const emblem = slot.parts.vvwEmblem;
  if (emblem) {
    const emPulse = 0.96 + 0.10 * Math.sin(time * 3.8);
    emblem.scale.setScalar(emPulse);
  }
  const rearEmblem = slot.parts.vvwRearEmblem;
  if (rearEmblem) {
    const rPulse = 0.74 + 0.06 * Math.sin(time * 3.8 + Math.PI);
    rearEmblem.scale.setScalar(rPulse);
  }

  // 6 Diamond Eclipse Shards breathing along the astrolabe rim
  const pips = slot.partLists.voidPips;
  if (pips) {
    for (let i = 0; i < pips.length; i++) {
      const pip = pips[i];
      const wave = Math.sin(time * 4.2 + i * 1.0472);
      pip.position.y = 0.022 * wave;
      pip.rotation.y = time * 2.6 + i * 0.9;
      pip.scale.setScalar(0.90 + 0.16 * wave);
    }
  }

  // Grounded Eclipse Shadow Tether Floor Ring
  const floorRing = slot.parts.voidFloorRing;
  if (floorRing) {
    const fBreath = 0.99 + 0.024 * Math.sin(time * 2.8 + 0.8);
    floorRing.position.set(0, 0.012, 0);
    floorRing.rotation.set(0, -time * 0.44, 0);
    floorRing.scale.set(
      r * fBreath,
      clamp(h * 0.55, 0.65, 1.8) * (0.86 + 0.14 * intensity),
      r * fBreath,
    );
  }
}

// ============================================================================
// 3.6 WARD-AEGIS — Golden Sanctuary Barrier
// ============================================================================

function buildWardAegisAuraSlot(ctx: StatusAuraBuildCtx): void {
  // 1. EXACTLY 3 Tilted Hexagonal NormalBlending Fresnel Golden Protection Facets
  const facets: THREE.Object3D[] = [];
  const shieldMat: THREE.Material = ctx.fresnelMat ?? ctx.primaryMat;

  const shieldFaceGeo = ctx.trackGeo(vvwBuildHexShieldGeo(0.215, 0.335, 0.048, 0.036, 0.008, -0.022));
  const outerFrameGeo = ctx.trackGeo(vvwBuildHexFrameGeo(
    0.318,
    0.395,
    0.042,
    -0.028,
    0.026,
    { baseHex: 0x261d14, rimHex: 0xf4c44e, metallicSpec: 0.64 },
  ));
  const innerBezelGeo = ctx.trackGeo(vvwBuildHexFrameGeo(0.285, 0.322, 0.026, -0.018, 0.008));
  const crestStarGeo = ctx.trackGeo(vvwBuildSanctuaryCrestGeo(0.168, 0.118, 0.042, 0.038, 0.068));
  const crestCoreGeo = ctx.trackGeo(new THREE.OctahedronGeometry(0.052, 0));
  const cornerFiligreeGeo = ctx.trackGeo(new THREE.OctahedronGeometry(0.026, 0));

  for (let i = 0; i < 3; i++) {
    const facet = new THREE.Group();
    facet.name = `wardFacet_${i}`;

    // Domed beveled hexagonal Fresnel field
    facet.add(new THREE.Mesh(shieldFaceGeo, shieldMat));

    // Crisp beveled dark-obsidian & burnished-gold hexagonal outer armor frame
    facet.add(new THREE.Mesh(outerFrameGeo, ctx.shadedMat));

    // Dark-obsidian inner contrast bezel framing the Fresnel edge
    facet.add(new THREE.Mesh(innerBezelGeo, ctx.darkCoreMat));

    // Embossed central golden sanctuary chevron/star crest + luminous heart
    facet.add(new THREE.Mesh(crestStarGeo, ctx.primaryMat));
    const core = new THREE.Mesh(crestCoreGeo, ctx.secondaryMat);
    core.position.z = 0.056;
    core.scale.set(0.82, 1.15, 0.42);
    facet.add(core);

    // 6 gilded sanctuary corner pins studding the outer hexagonal vertices
    for (let c = 0; c < 6; c++) {
      const ca = (c / 6) * TAU + Math.PI / 6;
      const pin = new THREE.Mesh(cornerFiligreeGeo, ctx.secondaryMat);
      pin.position.set(Math.cos(ca) * 0.376, Math.sin(ca) * 0.376, 0.034);
      pin.scale.set(0.75, 0.75, 0.55);
      facet.add(pin);
    }

    facets.push(facet);
    ctx.root.add(facet);
  }
  ctx.partLists.facets = facets;

  // 2. Grounded Golden Sanctuary Ward Ring (beveled hexagonal obsidian-gold floor ring, y >= 0.012)
  const wardRing = new THREE.Group();
  wardRing.name = 'wardRing';

  const hexOuterGeo = ctx.trackGeo(buildAuraRingGeo(1.06, 1.32, 0.052, 6, {
    shade: { baseHex: 0x261d14, rimHex: 0xf4c44e, metallicSpec: 0.62 },
  }));
  wardRing.add(new THREE.Mesh(hexOuterGeo, ctx.shadedMat));

  const hexCoreGeo = ctx.trackGeo(buildAuraRingGeo(1.02, 1.12, 0.024, 6));
  wardRing.add(new THREE.Mesh(hexCoreGeo, ctx.darkCoreMat));

  const hexGoldRidgeGeo = ctx.trackGeo(buildAuraRingGeo(1.14, 1.24, 0.060, 6));
  wardRing.add(new THREE.Mesh(hexGoldRidgeGeo, ctx.primaryMat));

  // 6 embossed sanctuary corner nodes resting on the hexagonal floor ring vertices
  const nodeGeo = ctx.trackGeo(new THREE.OctahedronGeometry(0.056, 0));
  for (let s = 0; s < 6; s++) {
    const a = (s / 6) * TAU;
    const node = new THREE.Mesh(nodeGeo, ctx.secondaryMat);
    node.position.set(Math.cos(a) * 1.20, 0.044, Math.sin(a) * 1.20);
    node.scale.set(1.0, 0.55, 1.0);
    wardRing.add(node);
  }

  wardRing.position.y = 0.012;
  ctx.parts.wardRing = wardRing;
  ctx.root.add(wardRing);
}

function animateWardAegisAura(slot: StatusAuraSlot, time: number): void {
  const intensity = clamp(slot.smoothIntensity, 0, 1);
  const r = slot.radius;
  const h = slot.height;
  const spec = slot.spec;

  const syncPulse = 0.5 + 0.5 * Math.sin(time * 2.6);
  const rimPulse = 0.88 + 0.12 * syncPulse;
  const hdrScale = 0.74 + 0.26 * intensity;

  setAuraHDR(
    slot.primaryMat.color,
    spec.primaryHdr[0] * hdrScale * rimPulse,
    spec.primaryHdr[1] * hdrScale * rimPulse,
    spec.primaryHdr[2] * hdrScale * rimPulse,
    STATUS_AURA_MAX_HDR,
  );
  setAuraHDR(
    slot.secondaryMat.color,
    spec.secondaryHdr[0] * hdrScale * rimPulse,
    spec.secondaryHdr[1] * hdrScale * rimPulse,
    spec.secondaryHdr[2] * hdrScale * rimPulse,
    STATUS_AURA_MAX_HDR,
  );
  slot.primaryMat.opacity = clamp(0.88 * intensity, 0, 0.92);
  slot.secondaryMat.opacity = clamp(0.84 * intensity, 0, 0.90);
  slot.shadedMat.opacity = clamp(0.96 * intensity, 0, 0.98);
  slot.darkCoreMat.opacity = clamp(0.95 * intensity, 0, 0.97);

  // Update NormalBlending Fresnel ShaderMaterial uniforms (clamped <= STATUS_AURA_MAX_HDR)
  const fMat = slot.fresnelMat;
  if (fMat) {
    fMat.uniforms.uTime.value = time;
    fMat.uniforms.uOpacity.value = clamp(0.86 * intensity, 0, 0.92);
    setAuraHDR(
      fMat.uniforms.uRimColor.value as THREE.Color,
      spec.primaryHdr[0] * hdrScale * rimPulse,
      spec.primaryHdr[1] * hdrScale * rimPulse,
      spec.primaryHdr[2] * hdrScale * rimPulse,
      STATUS_AURA_MAX_HDR,
    );
  }

  const baseOrbit = time * 0.72;

  // 3 Tilted Hexagonal Fresnel Protection Facets orbiting at y = 0.48 * h, r = 1.28 * slot.radius
  const facets = slot.partLists.facets;
  if (facets) {
    const facetScale = clamp(Math.min(h * 0.44, r * 0.88 + 0.16), 0.22, 2.2) * (0.86 + 0.14 * intensity);
    const minSafeY = facetScale * 0.44 + 0.04;
    for (let i = 0; i < facets.length; i++) {
      const facet = facets[i];
      const phase = i * (TAU / 3);
      const a = baseOrbit + phase;
      const wave = Math.sin(time * 2.6 + phase);
      const orbitR = r * (1.28 + 0.03 * wave);
      const bob = Math.sin(time * 2.2 + phase) * Math.min(0.055, h * 0.042);
      const fy = Math.max(minSafeY, h * 0.48 + bob);

      facet.position.set(Math.cos(a) * orbitR, fy, Math.sin(a) * orbitR);
      facet.rotation.order = 'YXZ';
      facet.rotation.y = Math.PI * 0.5 - a;
      // Protective ~14 deg inward cup tilt with subtle poised breathing
      facet.rotation.x = -0.244 + 0.032 * wave;
      facet.rotation.z = 0.036 * Math.cos(time * 1.8 + phase);
      facet.scale.setScalar(facetScale);
    }
  }

  // Grounded Golden Sanctuary Ward Ring pulsing gently in sync with the 3 facets
  const wardRing = slot.parts.wardRing;
  if (wardRing) {
    const ringScaleXZ = r * (0.985 + 0.03 * syncPulse);
    wardRing.position.set(0, 0.012, 0);
    wardRing.rotation.set(0, baseOrbit * 0.5, 0);
    wardRing.scale.set(
      ringScaleXZ,
      clamp(h * 0.55, 0.65, 1.8) * (0.88 + 0.12 * intensity),
      ringScaleXZ,
    );
  }
}

// ============================================================================
// 4. Pooled Zero-Allocation StatusAuraVfxView Controller
// ============================================================================

export class StatusAuraVfxView {
  readonly group = new THREE.Group();
  private readonly scene: THREE.Scene;
  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];
  private readonly slots: StatusAuraSlot[] = [];
  private readonly slotsByKind: Record<StatusAuraKind, StatusAuraSlot[]> = {
    burn: [],
    frost: [],
    shock: [],
    venom: [],
    void_mark: [],
    ward_aegis: [],
  };
  private spawnCounter = 0;
  private syncStamp = 0;
  private lastTime = 0;
  private disposed = false;

  constructor(scene: THREE.Scene) {
    this.scene = scene;
    this.group.name = 'statusAuraVfxView';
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
    for (let k = 0; k < STATUS_AURA_KINDS.length; k++) {
      const kind = STATUS_AURA_KINDS[k];
      const spec = SPEC_BY_KIND.get(kind) ?? STATUS_AURA_SPECS[0];
      for (let s = 0; s < POOL_PER_KIND; s++) {
        const root = new THREE.Group();
        root.name = `status_${kind}_${s}`;
        root.visible = false;
        root.frustumCulled = false;

        const shadedMat = trackMat(baseShadedMat.clone());
        const primaryMat = trackMat(new THREE.MeshBasicMaterial({
          toneMapped: false,
          transparent: true,
          opacity: 0.90,
          blending: THREE.NormalBlending,
          depthWrite: false,
          side: THREE.DoubleSide,
        }));
        setAuraHDR(primaryMat.color, spec.primaryHdr[0], spec.primaryHdr[1], spec.primaryHdr[2], 1.78);

        const secondaryMat = trackMat(new THREE.MeshBasicMaterial({
          toneMapped: false,
          transparent: true,
          opacity: 0.82,
          blending: THREE.NormalBlending,
          depthWrite: false,
          side: THREE.DoubleSide,
        }));
        setAuraHDR(secondaryMat.color, spec.secondaryHdr[0], spec.secondaryHdr[1], spec.secondaryHdr[2], 1.78);

        const darkCoreMat = trackMat(new THREE.MeshBasicMaterial({
          color: new THREE.Color(0.05, 0.03, 0.08),
          transparent: true,
          opacity: 0.94,
          blending: THREE.NormalBlending,
          side: THREE.DoubleSide,
        }));

        const fresnelMat = kind === 'ward_aegis'
          ? trackMat(createAuraFresnelMat([0.14, 0.09, 0.03], spec.primaryHdr))
          : null;

        const parts: Record<string, THREE.Object3D> = {};
        const partLists: Record<string, THREE.Object3D[]> = {};
        const ctx: StatusAuraBuildCtx = {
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
          case 'burn':
            buildBurnAuraSlot(ctx);
            break;
          case 'frost':
            buildFrostAuraSlot(ctx);
            break;
          case 'shock':
            buildShockAuraSlot(ctx);
            break;
          case 'venom':
            buildVenomAuraSlot(ctx);
            break;
          case 'void_mark':
            buildVoidMarkAuraSlot(ctx);
            break;
          case 'ward_aegis':
            buildWardAegisAuraSlot(ctx);
            break;
        }

        root.traverse((o) => { o.frustumCulled = false; });
        this.group.add(root);

        const slot: StatusAuraSlot = {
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
          targetId: null,
          x: 0,
          y: 0,
          z: 0,
          radius: 0.65,
          height: 1.8,
          targetIntensity: 0,
          smoothIntensity: 0,
          age: 0,
          seenStamp: 0,
          spawnOrder: 0,
        };
        this.slots.push(slot);
        this.slotsByKind[kind].push(slot);
      }
    }

    this.scene.add(this.group);
  }

  /**
   * Assigns or updates a pooled status aura around a target entity at (x, y, z) with given footprint
   * radius & height. Pass intensity <= 0 to remove the target's aura cleanly. Zero allocations.
   */
  setTarget(
    id: string | number,
    kind: StatusAuraKind,
    x: number,
    y: number,
    z: number,
    radius = 0.65,
    height = 1.8,
    intensity = 1.0,
  ): void {
    if (this.disposed) return;
    const pool = this.slotsByKind[kind];
    if (!pool || pool.length === 0) return;

    let slot: StatusAuraSlot | null = null;
    for (let i = 0; i < pool.length; i++) {
      if (pool[i].active && pool[i].targetId === id) {
        slot = pool[i];
        break;
      }
    }

    const clampedInt = clamp(intensity, 0, 1);
    if (clampedInt <= 0.001) {
      if (slot) {
        slot.active = false;
        slot.targetId = null;
        slot.targetIntensity = 0;
        slot.smoothIntensity = 0;
        slot.root.visible = false;
      }
      return;
    }

    let fresh = false;
    if (!slot) {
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
      fresh = true;
    }

    slot.active = true;
    slot.targetId = id;
    slot.x = x;
    slot.y = y;
    slot.z = z;
    slot.radius = clamp(radius, 0.25, 5.0);
    slot.height = clamp(height, 0.5, 8.0);
    slot.targetIntensity = clampedInt;
    slot.seenStamp = this.syncStamp;
    if (fresh) {
      slot.age = 0;
      slot.smoothIntensity = clampedInt;
      slot.spawnOrder = ++this.spawnCounter;
    }

    slot.root.position.set(x, y, z);
    slot.root.visible = true;
    if (fresh) {
      this.animateSlot(slot, this.lastTime);
    }
  }

  /**
   * Declarative per-frame sync: activates/updates every entry in `entries`, hides any absent slots,
   * and advances animation with strictly zero per-frame allocations.
   */
  syncEntries(entries: readonly StatusAuraEntry[], dt: number, time: number): void {
    if (this.disposed) return;
    const stamp = ++this.syncStamp;
    for (let i = 0; i < entries.length; i++) {
      const e = entries[i];
      this.setTarget(
        e.id,
        e.kind,
        e.x,
        e.y,
        e.z,
        e.radius ?? 0.65,
        e.height ?? 1.8,
        e.intensity ?? 1.0,
      );
    }
    for (let i = 0; i < this.slots.length; i++) {
      const slot = this.slots[i];
      if (slot.active && slot.seenStamp !== stamp) {
        slot.active = false;
        slot.targetId = null;
        slot.targetIntensity = 0;
        slot.smoothIntensity = 0;
        slot.root.visible = false;
      }
    }
    this.update(dt, time);
  }

  private animateSlot(slot: StatusAuraSlot, time: number): void {
    switch (slot.kind) {
      case 'burn':
        animateBurnAura(slot, time);
        break;
      case 'frost':
        animateFrostAura(slot, time);
        break;
      case 'shock':
        animateShockAura(slot, time);
        break;
      case 'venom':
        animateVenomAura(slot, time);
        break;
      case 'void_mark':
        animateVoidMarkAura(slot, time);
        break;
      case 'ward_aegis':
        animateWardAegisAura(slot, time);
        break;
    }
  }

  /** Advances all active pooled status auras with zero per-frame allocations. */
  update(dt: number, time: number): void {
    if (this.disposed) return;
    const step = clamp(dt, 0, 0.25);
    this.lastTime = time;
    const damp = step > 0 ? 1 - Math.exp(-step * 10) : 1;

    for (let i = 0; i < this.slots.length; i++) {
      const slot = this.slots[i];
      if (!slot.active) continue;
      slot.age += step;
      slot.smoothIntensity = lerp(slot.smoothIntensity, slot.targetIntensity, damp);
      slot.root.position.set(slot.x, slot.y, slot.z);
      this.animateSlot(slot, time);
    }
  }

  /** Returns the current count of active status auras. */
  activeCount(): number {
    if (this.disposed) return 0;
    let count = 0;
    for (let i = 0; i < this.slots.length; i++) {
      if (this.slots[i].active) count++;
    }
    return count;
  }

  /** Immediately hides and returns all active auras to the pool. */
  clear(): void {
    for (let i = 0; i < this.slots.length; i++) {
      const slot = this.slots[i];
      slot.active = false;
      slot.targetId = null;
      slot.targetIntensity = 0;
      slot.smoothIntensity = 0;
      slot.age = 0;
      slot.root.visible = false;
    }
  }

  /** Idempotently removes the aura group from the scene and frees all GPU resources. */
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
