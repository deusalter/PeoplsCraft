// Sculpted 3D First-Person Held Props: Combat Flasks & Tonics, Tiered Pickaxes & Axes,
// Torches & Lanterns, Boss Baits, Summoning Relics, and Miniature Dark-Core Boss Trophies.
// Craft invariants:
//   - Zero raw cube/box primitives: strictly LatheGeometry, CylinderGeometry, OctahedronGeometry,
//     TorusGeometry, and custom swept beveled BufferGeometry.
//   - Strictly THREE.NormalBlending on every material (never additive).
//   - Strictly clamped HDR <= 1.8 (HAND_PROP_MAX_HDR) across all vertex colors and materials.
import * as THREE from 'three';
import { clamp, smoothstep } from '../core/noise';
import { TIERS } from '../data/items';
import { BOSS_TROPHIES, resolveBossTrophy, type TrophyArchetype } from '../data/trophies';
import { hasSculptedWeapon } from './weaponModels';

export const HAND_PROP_MAX_HDR = 1.8;

export type HandPropKind = 'flask' | 'pickaxe' | 'axe' | 'torch' | 'lantern' | 'bait' | 'trophy';

export interface HandPropGlow {
  color: number;
  strength: number;
}

type AnimRole = 'liquid' | 'mote' | 'flame' | 'relic';
type RGB = readonly [number, number, number];
type Vec3 = readonly [number, number, number];

interface AnimPivotEntry {
  readonly pivot: THREE.Object3D;
  readonly role: AnimRole;
  readonly basePos: Vec3;
  readonly phase: number;
}

interface FlaskPalette {
  readonly liquid: number;
  readonly accent: number;
  readonly trim: number;
  readonly glass: number;
  readonly hdr: number;
  readonly shape: 'amphora' | 'teardrop' | 'armored' | 'diamond' | 'celestial' | 'chalice' | 'round';
  readonly glowStrength: number;
}

interface ToolTierPalette {
  readonly head: number;
  readonly edge: number;
  readonly haft: number;
  readonly grip: number;
  readonly collar: number;
  readonly hdrEdge: number;
  readonly glow: HandPropGlow | null;
}

interface BaitPalette {
  readonly variant: 'bell' | 'kite' | 'talisman';
  readonly body: number;
  readonly accent: number;
  readonly core: number;
  readonly hdr: number;
  readonly glowStrength: number;
}

const KEY_LX = 0.415227;
const KEY_LY = 0.711818;
const KEY_LZ = 0.563523;

export const COMBAT_FLASK_KEYS = Object.freeze([
  'flask_resonance',
  'flask_gale',
  'flask_aegis',
  'flask_crit',
  'flask_starlight',
  'flask_voidward',
] as const);

const FLASK_PALETTES: Readonly<Record<string, FlaskPalette>> = {
  flask_resonance: { liquid: 0xc07bff, accent: 0x6ce8ff, trim: 0xd8b45c, glass: 0x9ab0ff, hdr: 1.72, shape: 'amphora', glowStrength: 0.78 },
  flask_gale:      { liquid: 0x58e4ff, accent: 0xe2f8ff, trim: 0xc8d4e4, glass: 0xb6ecff, hdr: 1.68, shape: 'teardrop', glowStrength: 0.72 },
  flask_aegis:     { liquid: 0xffc652, accent: 0xffe89c, trim: 0x8e98aa, glass: 0xdcc89a, hdr: 1.68, shape: 'armored', glowStrength: 0.74 },
  flask_crit:      { liquid: 0xff3f6e, accent: 0xffd072, trim: 0xc89a44, glass: 0xff9ab4, hdr: 1.76, shape: 'diamond', glowStrength: 0.80 },
  flask_starlight: { liquid: 0x4eb8ff, accent: 0xffe27a, trim: 0xe6c258, glass: 0x9cd6ff, hdr: 1.74, shape: 'celestial', glowStrength: 0.82 },
  flask_voidward:  { liquid: 0x8a3ef0, accent: 0xff5ce0, trim: 0x584c78, glass: 0xc492ff, hdr: 1.76, shape: 'chalice', glowStrength: 0.82 },
  salve:           { liquid: 0xe54842, accent: 0xff9284, trim: 0xb88b48, glass: 0xf4b6b2, hdr: 1.54, shape: 'round', glowStrength: 0.56 },
  greater_salve:   { liquid: 0xff5e4c, accent: 0xffc89a, trim: 0xdeb254, glass: 0xffc6b8, hdr: 1.68, shape: 'amphora', glowStrength: 0.68 },
  tonic:           { liquid: 0x4a9eff, accent: 0xa4dcff, trim: 0x9aa4b6, glass: 0xb6dcff, hdr: 1.56, shape: 'teardrop', glowStrength: 0.58 },
  greater_tonic:   { liquid: 0x62beff, accent: 0xd8f4ff, trim: 0xd8c26c, glass: 0xc8e8ff, hdr: 1.70, shape: 'celestial', glowStrength: 0.70 },
  ironbark:        { liquid: 0xb67e38, accent: 0xe6c06e, trim: 0x68543c, glass: 0xc8b48e, hdr: 1.44, shape: 'armored', glowStrength: 0.48 },
  swiftroot:       { liquid: 0x68d85c, accent: 0xc8ff98, trim: 0x988048, glass: 0xb8e6b0, hdr: 1.54, shape: 'teardrop', glowStrength: 0.54 },
  seam_elixir:     { liquid: 0x5ab8ff, accent: 0xc07bff, trim: 0xd4b668, glass: 0xb4c4ff, hdr: 1.72, shape: 'chalice', glowStrength: 0.76 },
  cloud_bottle:    { liquid: 0xc8e8ff, accent: 0xf4fbff, trim: 0x9aa8bc, glass: 0xdcf0ff, hdr: 1.58, shape: 'round', glowStrength: 0.56 },
  pot_crystal:     { liquid: 0x4a82f4, accent: 0x98ccff, trim: 0xa8643c, glass: 0xaac4f6, hdr: 1.56, shape: 'round', glowStrength: 0.54 },
  lees_jar:        { liquid: 0xd8c89c, accent: 0xfff0c4, trim: 0x7a5c38, glass: 0xe2d8c0, hdr: 1.36, shape: 'armored', glowStrength: 0.42 },
};

const DEFAULT_FLASK: FlaskPalette = {
  liquid: 0x58b8ff, accent: 0xc8f0ff, trim: 0xd4aa52, glass: 0xb2dcff, hdr: 1.58, shape: 'round', glowStrength: 0.60,
};

const TOOL_TIERS: Readonly<Record<string, ToolTierPalette>> = (() => {
  const out: Record<string, ToolTierPalette> = {};
  TIERS.forEach((t, ti) => {
    const isHigh = ti >= 3;
    const edge = t.trim ?? (ti === 0 ? 0xd2a86c : ti === 1 ? 0xb8bcc6 : ti === 2 ? 0xf2f4f8 : t.color);
    out[t.key] = {
      head: t.color,
      edge,
      haft: ti < 5 ? 0x7c532d : ti < 8 ? 0x3b404e : 0xbac4d4,
      grip: ti < 5 ? 0x4c2d18 : ti < 8 ? 0x262432 : 0x423052,
      collar: ti < 2 ? 0x5c5852 : ti < 5 ? 0x8e929c : 0xcfa44e,
      hdrEdge: isHigh ? Math.min(HAND_PROP_MAX_HDR, 1.48 + ti * 0.03) : 1.0,
      glow: isHigh ? { color: edge, strength: Math.min(0.76, 0.42 + (ti - 3) * 0.05) } : null,
    };
  });
  out.gold = {
    head: 0xe6b832, edge: 0xfff0a4, haft: 0x6c4624, grip: 0x422616, collar: 0x9a6e28,
    hdrEdge: 1.48, glow: { color: 0xffdc66, strength: 0.48 },
  };
  out.void = {
    head: 0x4e2698, edge: 0xff5ce0, haft: 0x241c34, grip: 0x181224, collar: 0x8864c8,
    hdrEdge: 1.74, glow: { color: 0xd85cff, strength: 0.78 },
  };
  return out;
})();

const BAIT_PALETTES: Readonly<Record<string, BaitPalette>> = {
  warden_bell:     { variant: 'bell',     body: 0xb6843c, accent: 0x505a72, core: 0x5cb8ff, hdr: 1.72, glowStrength: 0.72 },
  storm_kite:      { variant: 'kite',     body: 0x3b4d78, accent: 0xd8b45c, core: 0x6ce8ff, hdr: 1.74, glowStrength: 0.76 },
  verdant_idol:    { variant: 'talisman', body: 0x5c4228, accent: 0xa48040, core: 0x6ae85a, hdr: 1.66, glowStrength: 0.68 },
  sunken_lure:     { variant: 'talisman', body: 0xb68234, accent: 0x5c361c, core: 0xffa634, hdr: 1.72, glowStrength: 0.72 },
  spore_censer:    { variant: 'bell',     body: 0x3c4c56, accent: 0xb69448, core: 0x4ae6b8, hdr: 1.70, glowStrength: 0.74 },
  prism_lens:      { variant: 'talisman', body: 0xc29e4c, accent: 0x625a82, core: 0xf4a4ff, hdr: 1.76, glowStrength: 0.80 },
  eclipse_mask:    { variant: 'talisman', body: 0x241c38, accent: 0xc69844, core: 0xd86af6, hdr: 1.74, glowStrength: 0.78 },
  cairn_key:       { variant: 'talisman', body: 0xc89a3c, accent: 0x4c5264, core: 0xffe074, hdr: 1.76, glowStrength: 0.82 },
  recall_stone:    { variant: 'talisman', body: 0x5a6272, accent: 0x98a4b8, core: 0x66c4ff, hdr: 1.68, glowStrength: 0.68 },
  warband_horn:    { variant: 'bell',     body: 0x7c4824, accent: 0xd8aa42, core: 0xff8a2a, hdr: 1.66, glowStrength: 0.66 },
  hollow_gate_kit: { variant: 'talisman', body: 0x261d3a, accent: 0x6c5a92, core: 0xa45eff, hdr: 1.74, glowStrength: 0.76 },
  rift_gate_kit:   { variant: 'talisman', body: 0x564c66, accent: 0xdca844, core: 0xffd25a, hdr: 1.76, glowStrength: 0.78 },
};

export const BOSS_TROPHY_KEYS: readonly string[] = Object.freeze(BOSS_TROPHIES.map((t) => t.id));

const hasOwn = <T extends object>(obj: T, key: string): boolean => Object.prototype.hasOwnProperty.call(obj, key);

function resolveToolTier(itemKey: string): ToolTierPalette {
  const k = itemKey.toLowerCase();
  for (const tierKey of Object.keys(TOOL_TIERS)) {
    if (k.startsWith(tierKey + '_') || k.includes('_' + tierKey + '_') || k === tierKey) {
      return TOOL_TIERS[tierKey];
    }
  }
  return TOOL_TIERS.iron;
}

function resolveFlaskPalette(itemKey: string): FlaskPalette {
  if (hasOwn(FLASK_PALETTES, itemKey)) return FLASK_PALETTES[itemKey];
  const k = itemKey.toLowerCase();
  if (k.includes('heal') || k.includes('blood') || k.includes('crimson')) return FLASK_PALETTES.salve;
  if (k.includes('mana') || k.includes('tonic')) return FLASK_PALETTES.tonic;
  if (k.includes('elixir')) return FLASK_PALETTES.seam_elixir;
  if (k.includes('void') || k.includes('shadow')) return FLASK_PALETTES.flask_voidward;
  return DEFAULT_FLASK;
}

function resolveBaitPalette(itemKey: string): BaitPalette {
  if (hasOwn(BAIT_PALETTES, itemKey)) return BAIT_PALETTES[itemKey];
  const k = itemKey.toLowerCase();
  if (k.includes('bell')) return BAIT_PALETTES.warden_bell;
  if (k.includes('kite')) return BAIT_PALETTES.storm_kite;
  if (k.includes('seal')) return { variant: 'talisman', body: 0x3b4462, accent: 0xdcb452, core: 0x6ce8ff, hdr: 1.72, glowStrength: 0.74 };
  return { variant: 'talisman', body: 0x2c2444, accent: 0xd8aa4c, core: 0xc07bff, hdr: 1.72, glowStrength: 0.74 };
}

/**
 * Resolve which sculpted hand-prop archetype handles `itemKey`, or `null` if it is already
 * owned by `weaponModels.ts` or should fall back to standard block/icon rendering.
 */
export function resolveHandPropKind(itemKey: string): HandPropKind | null {
  if (!itemKey || typeof itemKey !== 'string' || hasSculptedWeapon(itemKey)) return null;
  const k = itemKey.toLowerCase();
  if (hasOwn(FLASK_PALETTES, k) || /(?:^|_)(?:flask|tonic|potion|elixir)(?:$|_)/.test(k)) return 'flask';
  if (k.includes('pick')) return 'pickaxe';
  if (k === 'cutter_saw' || /(?:^|_)axe(?:$|_)|hatchet/.test(k)) return 'axe';
  if (k === 'lantern' || k.includes('lantern')) return 'lantern';
  if (k === 'torch' || k === 'wall_torch' || k.includes('torch') || k.startsWith('glow')) return 'torch';
  if (k.includes('trophy')) return 'trophy';
  if (hasOwn(BAIT_PALETTES, k) || /(?:bell|kite|seal|bait|relic)/.test(k)) return 'bait';
  return null;
}

export function hasSculptedHandProp(itemKey: string): boolean {
  return resolveHandPropKind(itemKey) !== null;
}

export function handPropGlow(itemKey: string): HandPropGlow | null {
  const kind = resolveHandPropKind(itemKey);
  if (!kind) return null;
  switch (kind) {
    case 'flask': {
      const p = resolveFlaskPalette(itemKey);
      return { color: p.liquid, strength: p.glowStrength };
    }
    case 'pickaxe':
    case 'axe': {
      if (itemKey === 'cutter_saw') return null;
      const g = resolveToolTier(itemKey).glow;
      return g ? { color: g.color, strength: g.strength } : null;
    }
    case 'torch': return { color: 0xffa83c, strength: 0.80 };
    case 'lantern': return { color: 0xffcf6a, strength: 0.76 };
    case 'bait': {
      const b = resolveBaitPalette(itemKey);
      return { color: b.core, strength: b.glowStrength };
    }
    case 'trophy': {
      const t = resolveBossTrophy(itemKey);
      return { color: t?.accentHex ?? 0xffd27a, strength: 0.74 };
    }
  }
}

// ============================================================================
// Vertex Shading & Strict HDR Clamping (<= 1.8) + Zero-Box Geometry Primitives
// ============================================================================

function srgbToLinear(c: number): number {
  return Math.pow(clamp(c, 0, 1), 2.2);
}

function hexToRgb(hex: number): RGB {
  return [
    srgbToLinear(((hex >> 16) & 255) / 255),
    srgbToLinear(((hex >> 8) & 255) / 255),
    srgbToLinear((hex & 255) / 255),
  ];
}

function mixRgb(a: RGB, b: RGB, t: number): RGB {
  const u = clamp(t, 0, 1);
  return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u];
}

function clampHdr(v: number): number {
  return clamp(v, 0, HAND_PROP_MAX_HDR);
}

interface ShadeOpts {
  topHex?: number;
  rimHex?: number;
  rimStrength?: number;
  hdrBoost?: number;
  spec?: number;
}

function bakeColors(geo: THREE.BufferGeometry, baseHex: number, opts: ShadeOpts = {}): THREE.BufferGeometry {
  if (!geo.attributes.normal) geo.computeVertexNormals();
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const nrm = geo.attributes.normal as THREE.BufferAttribute;
  const count = pos.count;
  let minY = Infinity, maxY = -Infinity;
  for (let i = 0; i < count; i++) {
    const y = pos.getY(i);
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }
  const invSpan = maxY > minY + 1e-4 ? 1 / (maxY - minY) : 0;
  const base = hexToRgb(baseHex);
  const top = opts.topHex !== undefined ? hexToRgb(opts.topHex) : base;
  const rim = hexToRgb(opts.rimHex ?? baseHex);
  const rimStr = opts.rimStrength ?? 0.24;
  const specStr = opts.spec ?? 0.16;
  const hdrBoost = opts.hdrBoost ?? 1.0;

  const colors = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    let nx = nrm.getX(i), ny = nrm.getY(i), nz = nrm.getZ(i);
    const len = Math.hypot(nx, ny, nz);
    if (!Number.isFinite(len) || len < 1e-5) { nx = 0; ny = 1; nz = 0; }
    else { nx /= len; ny /= len; nz /= len; }
    nrm.setXYZ(i, nx, ny, nz);

    const yNorm = invSpan > 0 ? clamp((pos.getY(i) - minY) * invSpan, 0, 1) : 0.5;
    const c = opts.topHex !== undefined ? mixRgb(base, top, yNorm) : base;
    const ndl = clamp(nx * KEY_LX + ny * KEY_LY + nz * KEY_LZ, -1, 1);

    if (hdrBoost > 1.02) {
      const gain = Math.min(HAND_PROP_MAX_HDR, hdrBoost) * (0.86 + 0.14 * smoothstep(-0.5, 0.9, ndl));
      colors[i * 3]     = clampHdr(c[0] * gain + rim[0] * 0.06);
      colors[i * 3 + 1] = clampHdr(c[1] * gain + rim[1] * 0.06);
      colors[i * 3 + 2] = clampHdr(c[2] * gain + rim[2] * 0.06);
    } else {
      const diff = 0.48 + 0.54 * smoothstep(-0.55, 0.9, ndl);
      const ao = 1 - 0.22 * (1 - yNorm) * (1 - Math.max(0, ny) * 0.5);
      const spec = Math.pow(clamp(nx * 0.28 + ny * 0.66 + nz * 0.70, 0, 1), 10) * specStr;
      const grazing = Math.pow(clamp(1 - Math.abs(nz), 0, 1), 1.9) * rimStr;
      const lit = (diff * 0.86 + (0.5 + 0.5 * ny) * 0.14) * ao;
      colors[i * 3]     = clamp(c[0] * lit + rim[0] * grazing + spec, 0, 1.15);
      colors[i * 3 + 1] = clamp(c[1] * lit + rim[1] * grazing + spec, 0, 1.15);
      colors[i * 3 + 2] = clamp(c[2] * lit + rim[2] * grazing + spec, 0, 1.15);
    }
  }
  nrm.needsUpdate = true;
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  return geo;
}

function makeMat(hdr = false, transparent = false, opacity = 1): THREE.MeshBasicMaterial {
  return new THREE.MeshBasicMaterial({
    color: 0xffffff,
    vertexColors: true,
    blending: THREE.NormalBlending,
    transparent,
    opacity,
    depthWrite: !transparent,
    toneMapped: !hdr,
    side: transparent ? THREE.DoubleSide : THREE.FrontSide,
  });
}

function latheGeo(profile: readonly [r: number, y: number][], segs: number): THREE.BufferGeometry {
  const pts = profile.map(([r, y]) => new THREE.Vector2(Math.max(0.0006, r), y));
  const raw = new THREE.LatheGeometry(pts, Math.max(5, segs));
  const geo = raw.toNonIndexed();
  raw.dispose();
  geo.computeVertexNormals();
  return geo;
}

/** Custom diamond-beveled 3D blade/tine/petal lofted along [x, y, z, halfW, halfT] stations. */
function sweptBladeGeo(pts: readonly [number, number, number, number, number][]): THREE.BufferGeometry {
  const pos: number[] = [], nor: number[] = [], idx: number[] = [];
  const pushTri = (a: Vec3, b: Vec3, c: Vec3): void => {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
    const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const len = Math.hypot(nx, ny, nz);
    if (len < 1e-8) return;
    const base = pos.length / 3;
    pos.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
    for (let k = 0; k < 3; k++) nor.push(nx / len, ny / len, nz / len);
    idx.push(base, base + 1, base + 2);
  };
  const pushQuad = (a: Vec3, b: Vec3, c: Vec3, d: Vec3): void => {
    pushTri(a, b, c);
    pushTri(a, c, d);
  };

  const frames: { p: Vec3; w: number; t: number; ring: [Vec3, Vec3, Vec3, Vec3] }[] = [];
  for (let i = 0; i < pts.length; i++) {
    const [x, y, z, w, t] = pts[i];
    const p0 = pts[Math.max(0, i - 1)];
    const p1 = pts[Math.min(pts.length - 1, i + 1)];
    let tx = p1[0] - p0[0], ty = p1[1] - p0[1], tz = p1[2] - p0[2];
    const tl = Math.hypot(tx, ty, tz) || 1;
    tx /= tl; ty /= tl; tz /= tl;
    // Build orthonormal frame with blade-width in XY plane and bevel thickness along Z
    let wx = -ty, wy = tx, wz = 0;
    const wl = Math.hypot(wx, wy);
    if (wl < 1e-4) { wx = 1; wy = 0; } else { wx /= wl; wy /= wl; }
    let bx = ty * wz - tz * wy, by = tz * wx - tx * wz, bz = tx * wy - ty * wx;
    const bl = Math.hypot(bx, by, bz) || 1;
    bx /= bl; by /= bl; bz /= bl;
    frames.push({
      p: [x, y, z], w, t,
      ring: [
        [x + wx * w, y + wy * w, z + wz * w],
        [x + bx * t, y + by * t, z + bz * t],
        [x - wx * w, y - wy * w, z - wz * w],
        [x - bx * t, y - by * t, z - bz * t],
      ],
    });
  }

  for (let i = 0; i < frames.length - 1; i++) {
    const a = frames[i], b = frames[i + 1];
    const aTip = a.w < 1e-5 && a.t < 1e-5;
    const bTip = b.w < 1e-5 && b.t < 1e-5;
    for (let k = 0; k < 4; k++) {
      const kn = (k + 1) % 4;
      if (aTip && !bTip) pushTri(a.p, b.ring[kn], b.ring[k]);
      else if (bTip && !aTip) pushTri(a.ring[k], a.ring[kn], b.p);
      else if (!aTip && !bTip) pushQuad(a.ring[k], a.ring[kn], b.ring[kn], b.ring[k]);
    }
  }
  const first = frames[0], last = frames[frames.length - 1];
  if (first.w > 1e-5 || first.t > 1e-5) {
    pushTri(first.ring[0], first.ring[3], first.ring[2]);
    pushTri(first.ring[0], first.ring[2], first.ring[1]);
  }
  if (last.w > 1e-5 || last.t > 1e-5) {
    pushTri(last.ring[0], last.ring[1], last.ring[2]);
    pushTri(last.ring[0], last.ring[2], last.ring[3]);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  geo.setIndex(idx);
  return geo;
}

function addPart(
  parent: THREE.Object3D,
  name: string,
  geo: THREE.BufferGeometry,
  baseHex: number,
  opts: ShadeOpts & {
    hdr?: boolean;
    transparent?: boolean;
    opacity?: number;
    pos?: Vec3;
    rot?: Vec3;
    scale?: Vec3;
    skipInMerged?: boolean;
    mergedLiquidHex?: number;
    mergedHdr?: number;
  } = {},
): THREE.Mesh {
  bakeColors(geo, baseHex, opts);
  const mesh = new THREE.Mesh(geo, makeMat(opts.hdr, opts.transparent, opts.opacity));
  mesh.name = name;
  mesh.frustumCulled = false;
  if (opts.pos) mesh.position.set(opts.pos[0], opts.pos[1], opts.pos[2]);
  if (opts.rot) mesh.rotation.set(opts.rot[0], opts.rot[1], opts.rot[2]);
  if (opts.scale) mesh.scale.set(opts.scale[0], opts.scale[1], opts.scale[2]);
  if (opts.skipInMerged) mesh.userData.skipInMerged = true;
  if (opts.mergedLiquidHex !== undefined) {
    mesh.userData.mergedLiquidHex = opts.mergedLiquidHex;
    mesh.userData.mergedHdr = opts.mergedHdr ?? 1.65;
  }
  parent.add(mesh);
  return mesh;
}

function makeAnimPivot(root: THREE.Group, name: string, role: AnimRole, basePos: Vec3, phase = 0): THREE.Group {
  const pivot = new THREE.Group();
  pivot.name = name;
  pivot.position.set(basePos[0], basePos[1], basePos[2]);
  root.add(pivot);
  const list = (root.userData.animPivots ??= []) as AnimPivotEntry[];
  list.push({ pivot, role, basePos, phase });
  return pivot;
}

// ============================================================================
// Archetype 1: Combat Flasks & Alchemical Tonics
// ============================================================================

function flaskProfile(shape: FlaskPalette['shape']): [number, number][] {
  switch (shape) {
    case 'amphora':   return [[0.001, -0.35], [0.13, -0.35], [0.11, -0.24], [0.23, -0.07], [0.23, 0.05], [0.14, 0.16], [0.082, 0.22], [0.082, 0.29], [0.112, 0.315], [0.086, 0.325]];
    case 'teardrop':  return [[0.001, -0.34], [0.14, -0.34], [0.24, -0.20], [0.22, -0.04], [0.14, 0.11], [0.078, 0.21], [0.076, 0.29], [0.105, 0.32], [0.08, 0.33]];
    case 'armored':   return [[0.001, -0.35], [0.20, -0.35], [0.24, -0.25], [0.24, -0.01], [0.20, 0.12], [0.095, 0.20], [0.092, 0.28], [0.12, 0.31], [0.095, 0.32]];
    case 'diamond':   return [[0.001, -0.35], [0.11, -0.34], [0.26, -0.10], [0.20, 0.07], [0.095, 0.19], [0.078, 0.28], [0.108, 0.31], [0.082, 0.325]];
    case 'celestial': return [[0.001, -0.36], [0.15, -0.36], [0.12, -0.29], [0.23, -0.13], [0.22, 0.06], [0.12, 0.18], [0.078, 0.28], [0.11, 0.315], [0.084, 0.325]];
    case 'chalice':   return [[0.001, -0.35], [0.16, -0.35], [0.09, -0.26], [0.21, -0.11], [0.24, 0.05], [0.14, 0.16], [0.082, 0.28], [0.112, 0.315], [0.088, 0.325]];
    default:          return [[0.001, -0.34], [0.13, -0.34], [0.23, -0.19], [0.24, -0.04], [0.18, 0.10], [0.085, 0.20], [0.082, 0.28], [0.11, 0.31], [0.085, 0.32]];
  }
}

function buildFlaskGroup(root: THREE.Group, itemKey: string): void {
  const pal = resolveFlaskPalette(itemKey);
  const segs = pal.shape === 'armored' ? 6 : pal.shape === 'diamond' ? 8 : 10;
  const prof = flaskProfile(pal.shape);

  // Glowing inner tinted liquid core (animated subtle slosh)
  const coreProf: [number, number][] = [];
  for (const [r, y] of prof) if (y <= 0.10) coreProf.push([Math.max(0.001, r * 0.83), y + 0.014]);
  coreProf.push([0.11, 0.11], [0.001, 0.11]);
  const liquidPivot = makeAnimPivot(root, 'flaskLiquidPivot', 'liquid', [0, -0.10, 0]);
  addPart(liquidPivot, 'flaskLiquidCore', latheGeo(coreProf, segs), pal.liquid, {
    topHex: pal.accent, rimHex: pal.accent, hdrBoost: pal.hdr, hdr: true,
    pos: [0, 0.10, 0], skipInMerged: true,
  });

  // Turned translucent crystal bottle shell (re-tinted luminous crystal in merged ItemModels)
  addPart(root, 'flaskCrystalShell', latheGeo(prof, segs), pal.glass, {
    rimHex: pal.accent, rimStrength: 0.42, spec: 0.34,
    transparent: true, opacity: 0.34, mergedLiquidHex: pal.liquid, mergedHdr: Math.min(HAND_PROP_MAX_HDR, pal.hdr * 0.96),
  });

  // Gilded neck collar, waist ring, foot pedestal, and sculpted cork stopper
  addPart(root, 'flaskNeckCollar', new THREE.TorusGeometry(0.102, 0.022, 6, Math.max(10, segs)), pal.trim, {
    rimHex: 0xfff0b8, spec: 0.34, pos: [0, 0.225, 0], rot: [Math.PI / 2, 0, 0],
  });
  addPart(root, 'flaskWaistRing', new THREE.TorusGeometry(0.242, 0.015, 6, Math.max(10, segs)), pal.trim, {
    rimHex: pal.accent, spec: 0.30, pos: [0, -0.05, 0], rot: [Math.PI / 2, 0, 0],
  });
  addPart(root, 'flaskBaseFoot', latheGeo([[0.001, -0.37], [0.16, -0.37], [0.175, -0.335], [0.145, -0.305], [0.001, -0.305]], Math.max(8, segs)), pal.trim, {
    rimHex: 0xffe8b0, spec: 0.26,
  });
  addPart(root, 'flaskCorkStopper', latheGeo([[0.001, 0.28], [0.056, 0.28], [0.068, 0.35], [0.075, 0.395], [0.058, 0.415], [0.001, 0.415]], 8), 0x9b6b3e, {
    topHex: 0xba8854, rimHex: 0xdcb07c, spec: 0.05,
  });

  // 4 sculpted filigree harness ribs hugging the crystal vessel
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const rib = sweptBladeGeo([
      [Math.cos(a) * 0.145, -0.32, Math.sin(a) * 0.145, 0.013, 0.011],
      [Math.cos(a) * 0.252, -0.10, Math.sin(a) * 0.252, 0.016, 0.013],
      [Math.cos(a) * 0.236,  0.06, Math.sin(a) * 0.236, 0.014, 0.012],
      [Math.cos(a) * 0.108,  0.21, Math.sin(a) * 0.108, 0.012, 0.010],
    ]);
    addPart(root, `flaskFiligreeRib_${i}`, rib, pal.trim, { rimHex: pal.accent, spec: 0.28 });
  }

  // Orbiting faceted shimmer mote hovering beside the neck
  const motePivot = makeAnimPivot(root, 'flaskMotePivot', 'mote', [0, 0.44, 0]);
  addPart(motePivot, 'flaskShimmerMote', new THREE.OctahedronGeometry(0.044, 0), pal.accent, {
    rimHex: pal.liquid, hdrBoost: Math.min(HAND_PROP_MAX_HDR, pal.hdr + 0.04), hdr: true,
    pos: [0.12, 0.02, 0.04], scale: [0.82, 1.32, 0.82],
  });
}

// ============================================================================
// Archetype 2: Tiered Pickaxes & Axes
// ============================================================================

function addToolHaft(root: THREE.Group, pal: ToolTierPalette): void {
  // Tapered wooden/metallic haft + pommel cap + 3 leather/metal grip wraps + head ferrule
  addPart(root, 'toolHaft', new THREE.CylinderGeometry(0.036, 0.026, 0.86, 8, 1), pal.haft, {
    topHex: pal.haft, rimHex: pal.collar, spec: 0.12, pos: [0, -0.02, 0],
  });
  addPart(root, 'toolPommel', latheGeo([[0.001, -0.49], [0.048, -0.47], [0.056, -0.44], [0.036, -0.41], [0.001, -0.41]], 8), pal.collar, {
    rimHex: pal.edge, spec: 0.30,
  });
  for (let i = 0; i < 3; i++) {
    addPart(root, `toolGripWrap_${i}`, new THREE.TorusGeometry(0.033 + i * 0.0015, 0.011, 6, 10), pal.grip, {
      rimHex: pal.collar, spec: 0.10, pos: [0, -0.34 + i * 0.075, 0], rot: [Math.PI / 2, 0, 0],
    });
  }
  addPart(root, 'toolSocketCollar', latheGeo([[0.034, 0.31], [0.062, 0.34], [0.070, 0.40], [0.064, 0.45], [0.038, 0.47], [0.001, 0.47]], 8), pal.collar, {
    rimHex: pal.edge, spec: 0.34,
  });
}

function buildPickaxeGroup(root: THREE.Group, itemKey: string): void {
  const pal = resolveToolTier(itemKey);
  addToolHaft(root, pal);

  // Dual-tapered curved pickaxe tines (swept beveled diamond cross-section)
  for (const s of [-1, 1] as const) {
    const tine = sweptBladeGeo([
      [s * 0.03, 0.41, 0, 0.052, 0.042],
      [s * 0.14, 0.425, 0, 0.048, 0.036],
      [s * 0.27, 0.385, 0, 0.036, 0.026],
      [s * 0.38, 0.305, 0, 0.021, 0.015],
      [s * 0.46, 0.215, 0, 0.0, 0.0],
    ]);
    addPart(root, `pickaxeTine_${s > 0 ? 'R' : 'L'}`, tine, pal.head, {
      topHex: pal.edge, rimHex: pal.edge, spec: 0.36,
    });
    // Honed HDR/metallic underside edge inlay
    const edgeInlay = sweptBladeGeo([
      [s * 0.15, 0.398, 0, 0.014, 0.018],
      [s * 0.29, 0.352, 0, 0.013, 0.015],
      [s * 0.44, 0.228, 0, 0.0, 0.0],
    ]);
    addPart(root, `pickaxeEdge_${s > 0 ? 'R' : 'L'}`, edgeInlay, pal.edge, {
      rimHex: pal.edge, hdrBoost: pal.hdrEdge, hdr: pal.hdrEdge > 1.02, spec: 0.42,
    });
  }

  // Sculpted crown finial crystal seated above the pickaxe eye
  addPart(root, 'pickaxeCrownGem', new THREE.OctahedronGeometry(0.052, 0), pal.edge, {
    rimHex: pal.head, hdrBoost: pal.hdrEdge, hdr: pal.hdrEdge > 1.02,
    pos: [0, 0.485, 0], scale: [0.85, 1.25, 0.72],
  });
}

function buildAxeGroup(root: THREE.Group, itemKey: string): void {
  const pal = itemKey === 'cutter_saw'
    ? { head: 0xb8bec8, edge: 0xeaf0f8, haft: 0x6c4826, grip: 0x422814, collar: 0x767c86, hdrEdge: 1.0, glow: null }
    : resolveToolTier(itemKey);
  addToolHaft(root, pal);

  // Swept beveled crescent axe blade on +X side
  const crescent = sweptBladeGeo([
    [0.05, 0.39, 0, 0.048, 0.040],
    [0.16, 0.41, 0, 0.105, 0.034],
    [0.29, 0.40, 0, 0.175, 0.024],
    [0.37, 0.38, 0, 0.205, 0.011],
    [0.41, 0.37, 0, 0.185, 0.002],
  ]);
  addPart(root, 'axeCrescentBlade', crescent, pal.head, {
    topHex: pal.edge, rimHex: pal.edge, spec: 0.38,
  });

  // Glowing / honed crescent cutting bevel along outer arc
  const cuttingEdge = sweptBladeGeo([
    [0.34, 0.54, 0, 0.015, 0.009],
    [0.40, 0.46, 0, 0.020, 0.011],
    [0.425, 0.37, 0, 0.022, 0.012],
    [0.39, 0.27, 0, 0.018, 0.010],
    [0.32, 0.19, 0, 0.0, 0.0],
  ]);
  addPart(root, 'axeCuttingBevel', cuttingEdge, pal.edge, {
    rimHex: pal.edge, hdrBoost: pal.hdrEdge, hdr: pal.hdrEdge > 1.02, spec: 0.44,
  });

  // Sculpted rear counter-spike / poll on -X side
  const rearSpike = sweptBladeGeo([
    [-0.04, 0.40, 0, 0.046, 0.036],
    [-0.14, 0.415, 0, 0.032, 0.026],
    [-0.24, 0.40, 0, 0.0, 0.0],
  ]);
  addPart(root, 'axeRearSpike', rearSpike, pal.collar, {
    topHex: pal.edge, rimHex: pal.edge, spec: 0.34,
  });
}

// ============================================================================
// Archetype 3: Torches & Iron-Cage Lanterns (Animated Multi-Petal Flame)
// ============================================================================

function addFlameCluster(parent: THREE.Object3D, baseY: number, scale: number, coolTint: boolean): void {
  const outerHex = coolTint ? 0x3ce8d0 : 0xff6e24;
  const midHex = coolTint ? 0x86fff0 : 0xffb83c;
  const coreHex = coolTint ? 0xd8fffc : 0xfff0a4;

  // Inner HDR flame core
  addPart(parent, 'flameInnerCore', new THREE.OctahedronGeometry(0.068 * scale, 0), coreHex, {
    rimHex: midHex, hdrBoost: 1.76, hdr: true,
    pos: [0, baseY + 0.075 * scale, 0], scale: [0.75, 1.45, 0.75],
  });

  // 4 sculpted curving outer flame petals
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + 0.35;
    const ca = Math.cos(a), sa = Math.sin(a);
    const petal = sweptBladeGeo([
      [ca * 0.035 * scale, baseY, sa * 0.035 * scale, 0.022 * scale, 0.016 * scale],
      [ca * 0.078 * scale, baseY + 0.09 * scale, sa * 0.078 * scale, 0.036 * scale, 0.022 * scale],
      [ca * 0.045 * scale, baseY + 0.19 * scale, sa * 0.045 * scale, 0.024 * scale, 0.014 * scale],
      [ca * 0.015 * scale, baseY + 0.27 * scale, sa * 0.015 * scale, 0.0, 0.0],
    ]);
    addPart(parent, `flamePetal_${i}`, petal, outerHex, {
      topHex: midHex, rimHex: coreHex, hdrBoost: 1.72, hdr: true,
    });
  }
}

function buildTorchGroup(root: THREE.Group, itemKey: string): void {
  const coolTint = itemKey.toLowerCase().startsWith('glow');
  // Carved sconce handle + flared ember cup + iron pommel
  addPart(root, 'torchHandle', new THREE.CylinderGeometry(0.048, 0.028, 0.62, 8), 0x6e4724, {
    topHex: 0x8a5b32, rimHex: 0xa47442, spec: 0.10, pos: [0, -0.11, 0],
  });
  addPart(root, 'torchPommel', latheGeo([[0.001, -0.45], [0.044, -0.43], [0.048, -0.40], [0.032, -0.38], [0.001, -0.38]], 8), 0x464a56, {
    rimHex: 0x868c9a, spec: 0.28,
  });
  addPart(root, 'torchSconceCup', latheGeo([[0.040, 0.14], [0.068, 0.18], [0.115, 0.23], [0.125, 0.26], [0.088, 0.26], [0.001, 0.21]], 8), 0x3c404c, {
    rimHex: 0xb68642, spec: 0.32,
  });
  // Iron fire-cage: lower & upper rings + 4 angled struts
  addPart(root, 'torchCageRingLo', new THREE.TorusGeometry(0.112, 0.013, 6, 10), 0x363a44, {
    rimHex: 0x8a92a4, spec: 0.30, pos: [0, 0.26, 0], rot: [Math.PI / 2, 0, 0],
  });
  addPart(root, 'torchCageRingHi', new THREE.TorusGeometry(0.128, 0.012, 6, 10), 0x363a44, {
    rimHex: 0x8a92a4, spec: 0.30, pos: [0, 0.36, 0], rot: [Math.PI / 2, 0, 0],
  });
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    addPart(root, `torchCageBar_${i}`, new THREE.CylinderGeometry(0.010, 0.012, 0.14, 5), 0x2e323c, {
      rimHex: 0x7e8698, spec: 0.28, pos: [Math.cos(a) * 0.118, 0.31, Math.sin(a) * 0.118],
    });
  }
  // Glowing ember bed + animated multi-petal flame
  addPart(root, 'torchEmberBed', new THREE.OctahedronGeometry(0.072, 0), coolTint ? 0x3ce8d0 : 0xff5a1c, {
    rimHex: coolTint ? 0xb4fff6 : 0xffc84c, hdrBoost: 1.62, hdr: true,
    pos: [0, 0.24, 0], scale: [1.1, 0.65, 1.1],
  });
  const flamePivot = makeAnimPivot(root, 'torchFlamePivot', 'flame', [0, 0.25, 0]);
  addFlameCluster(flamePivot, 0, 1.0, coolTint);
}

function buildLanternGroup(root: THREE.Group): void {
  // Turned bronze base & domed hood
  addPart(root, 'lanternBase', latheGeo([[0.001, -0.34], [0.16, -0.34], [0.18, -0.30], [0.15, -0.25], [0.001, -0.25]], 8), 0x48424a, {
    rimHex: 0xc89a48, spec: 0.32,
  });
  addPart(root, 'lanternCap', latheGeo([[0.001, 0.29], [0.055, 0.28], [0.115, 0.23], [0.185, 0.16], [0.165, 0.14], [0.001, 0.14]], 8), 0x48424a, {
    rimHex: 0xc89a48, spec: 0.34,
  });
  // Arched hanging bail handle
  addPart(root, 'lanternBail', new THREE.TorusGeometry(0.115, 0.014, 6, 12, Math.PI), 0xc69a46, {
    rimHex: 0xffe498, spec: 0.36, pos: [0, 0.27, 0],
  });
  // 4 iron cage pillars + translucent lantern glass sleeve
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    addPart(root, `lanternPillar_${i}`, new THREE.CylinderGeometry(0.012, 0.013, 0.42, 6), 0x36343e, {
      rimHex: 0xb68e46, spec: 0.30, pos: [Math.cos(a) * 0.145, -0.05, Math.sin(a) * 0.145],
    });
  }
  addPart(root, 'lanternGlass', new THREE.CylinderGeometry(0.125, 0.125, 0.38, 8, 1, true), 0xffe4a8, {
    rimHex: 0xfff6d4, transparent: true, opacity: 0.28, pos: [0, -0.05, 0], skipInMerged: true,
  });
  const flamePivot = makeAnimPivot(root, 'lanternFlamePivot', 'flame', [0, -0.19, 0]);
  addFlameCluster(flamePivot, 0, 0.88, false);
}

// ============================================================================
// Archetype 4: Boss Baits, Summoning Relics & Miniature Boss Trophies
// ============================================================================

function buildBaitGroup(root: THREE.Group, itemKey: string): void {
  const pal = resolveBaitPalette(itemKey);
  if (pal.variant === 'bell') {
    // Ornate gilded bronze bell with flared skirt, sound-bow ring, arched yoke, clapper & rune core
    addPart(root, 'bellBody', latheGeo([
      [0.001, 0.20], [0.068, 0.18], [0.095, 0.10], [0.135, -0.05], [0.195, -0.19], [0.22, -0.24], [0.19, -0.24], [0.001, -0.18],
    ], 10), pal.body, { topHex: 0xe6be62, rimHex: pal.core, spec: 0.38 });
    addPart(root, 'bellRimBand', new THREE.TorusGeometry(0.205, 0.018, 6, 12), pal.accent, {
      rimHex: pal.core, spec: 0.34, pos: [0, -0.205, 0], rot: [Math.PI / 2, 0, 0],
    });
    addPart(root, 'bellYoke', new THREE.TorusGeometry(0.088, 0.017, 6, 10, Math.PI), pal.accent, {
      rimHex: 0xffe498, spec: 0.34, pos: [0, 0.19, 0],
    });
    addPart(root, 'bellHandle', new THREE.CylinderGeometry(0.028, 0.024, 0.16, 8), pal.accent, {
      rimHex: 0xffe498, spec: 0.28, pos: [0, 0.33, 0],
    });
    const clapperPivot = makeAnimPivot(root, 'bellClapperPivot', 'relic', [0, -0.14, 0]);
    addPart(clapperPivot, 'bellClapperOrb', new THREE.OctahedronGeometry(0.058, 0), pal.core, {
      rimHex: 0xffffff, hdrBoost: pal.hdr, hdr: true, pos: [0, -0.16, 0],
    });
  } else if (pal.variant === 'kite') {
    // Storm-kite / crystal talisman kite with 4 beveled spars, faceted core & gilded halo ring
    const relicPivot = makeAnimPivot(root, 'kiteRelicPivot', 'relic', [0, 0.06, 0]);
    const vSpar = sweptBladeGeo([[0, -0.34, 0, 0.024, 0.018], [0, 0.04, 0, 0.19, 0.024], [0, 0.34, 0, 0.0, 0.0]]);
    addPart(relicPivot, 'kiteFrame', vSpar, pal.body, { topHex: pal.accent, rimHex: pal.core, spec: 0.34 });
    addPart(relicPivot, 'kiteHalo', new THREE.TorusGeometry(0.22, 0.014, 6, 16), pal.accent, {
      rimHex: pal.core, spec: 0.36, pos: [0, 0.04, 0], rot: [0.32, 0.24, 0],
    });
    addPart(relicPivot, 'kiteCoreCrystal', new THREE.OctahedronGeometry(0.088, 0), pal.core, {
      rimHex: 0xffffff, hdrBoost: pal.hdr, hdr: true, pos: [0, 0.04, 0], scale: [0.85, 1.35, 0.72],
    });
    addPart(root, 'kiteGrip', new THREE.CylinderGeometry(0.024, 0.020, 0.28, 7), pal.accent, {
      rimHex: pal.core, spec: 0.26, pos: [0, -0.28, 0],
    });
  } else {
    // Faceted crystal talisman / summoning seal with dual astrolabe rings & finial grip
    addPart(root, 'talismanGrip', latheGeo([[0.001, -0.36], [0.065, -0.34], [0.042, -0.26], [0.055, -0.12], [0.095, -0.07], [0.001, -0.07]], 8), pal.body, {
      rimHex: pal.accent, spec: 0.30,
    });
    const relicPivot = makeAnimPivot(root, 'talismanRelicPivot', 'relic', [0, 0.14, 0]);
    addPart(relicPivot, 'talismanOuterRing', new THREE.TorusGeometry(0.175, 0.016, 6, 14), pal.accent, {
      rimHex: pal.core, spec: 0.38, rot: [0.22, 0.3, 0],
    });
    addPart(relicPivot, 'talismanInnerRing', new THREE.TorusGeometry(0.125, 0.012, 6, 12), pal.body, {
      rimHex: pal.core, spec: 0.34, rot: [-0.45, 0.85, 0.3],
    });
    addPart(relicPivot, 'talismanCrystal', new THREE.OctahedronGeometry(0.092, 0), pal.core, {
      rimHex: 0xffffff, hdrBoost: pal.hdr, hdr: true, scale: [0.82, 1.38, 0.82],
    });
  }
}

function addTrophyCrest(pivot: THREE.Object3D, arch: TrophyArchetype, accentHex: number, coreHex: number, hdr: number): void {
  const darkCore = 0x1c182a;
  const gilded = 0xd6aa48;
  // Dark-core faceted boss relic center with HDR rim
  addPart(pivot, 'trophyDarkCore', new THREE.OctahedronGeometry(0.092, 0), darkCore, {
    rimHex: accentHex, rimStrength: 0.44, spec: 0.36, pos: [0, 0.12, 0], scale: [0.95, 1.15, 0.85],
  });
  addPart(pivot, 'trophyInnerGlow', new THREE.OctahedronGeometry(0.054, 0), coreHex, {
    rimHex: accentHex, hdrBoost: hdr, hdr: true, pos: [0, 0.12, 0.048], scale: [0.75, 1.1, 0.6],
  });

  if (arch === 'iron_horn' || arch === 'antler_crown' || arch === 'serpent_fang') {
    for (const s of [-1, 1] as const) {
      const horn = sweptBladeGeo([
        [s * 0.06, 0.10, 0, 0.044, 0.034],
        [s * 0.16, 0.19, 0.02, 0.036, 0.026],
        [s * 0.21, 0.31, -0.01, 0.020, 0.015],
        [s * 0.15, 0.39, 0, 0.0, 0.0],
      ]);
      addPart(pivot, `trophyHorn_${s > 0 ? 'R' : 'L'}`, horn, darkCore, { topHex: accentHex, rimHex: coreHex, spec: 0.38 });
    }
  } else if (arch === 'tidal_trident' || arch === 'tempest_halberd' || arch === 'obsidian_blade') {
    const spire = sweptBladeGeo([[0, 0.02, 0, 0.068, 0.036], [0, 0.22, 0, 0.082, 0.030], [0, 0.42, 0, 0.0, 0.0]]);
    addPart(pivot, 'trophyBladeSpire', spire, darkCore, { topHex: accentHex, rimHex: coreHex, spec: 0.42 });
    for (const s of [-1, 1] as const) {
      const wing = sweptBladeGeo([[s * 0.05, 0.10, 0, 0.042, 0.024], [s * 0.17, 0.22, 0, 0.030, 0.018], [s * 0.14, 0.34, 0, 0.0, 0.0]]);
      addPart(pivot, `trophyWing_${s > 0 ? 'R' : 'L'}`, wing, gilded, { rimHex: accentHex, spec: 0.40 });
    }
  } else if (arch === 'prism_shard' || arch === 'frost_spire') {
    for (const [x, y, rz, sc] of [[0, 0.22, 0, 1.0], [-0.12, 0.15, 0.36, 0.72], [0.12, 0.15, -0.36, 0.72]] as const) {
      addPart(pivot, `trophySpire_${x}`, new THREE.OctahedronGeometry(0.075 * sc, 0), accentHex, {
        rimHex: coreHex, hdrBoost: hdr, hdr: true, pos: [x, y, 0], rot: [0, 0, rz], scale: [0.68, 1.95, 0.68],
      });
    }
  } else {
    // Solar halo / bone crest / mire skull / shattered night-crown
    addPart(pivot, 'trophyHaloRing', new THREE.TorusGeometry(0.165, 0.018, 6, 14), arch === 'solar_halo' ? gilded : darkCore, {
      rimHex: accentHex, spec: 0.42, pos: [0, 0.14, 0],
    });
    const rays = arch === 'solar_halo' ? 6 : 5;
    for (let i = 0; i < rays; i++) {
      const a = (i / rays) * Math.PI * 2 + Math.PI / 2;
      const ca = Math.cos(a), sa = Math.sin(a);
      const ray = sweptBladeGeo([
        [ca * 0.15, 0.14 + sa * 0.15, 0, 0.036, 0.022],
        [ca * 0.27, 0.14 + sa * 0.27, 0, 0.0, 0.0],
      ]);
      addPart(pivot, `trophyRay_${i}`, ray, accentHex, { rimHex: coreHex, hdrBoost: hdr, hdr: true });
    }
  }
}

function buildTrophyGroup(root: THREE.Group, itemKey: string): void {
  const def = resolveBossTrophy(itemKey);
  const accentHex = def?.accentHex ?? 0xffd27a;
  const coreHex = def?.coreHex ?? 0x6ce8ff;
  const arch: TrophyArchetype = def?.archetype ?? 'shattered_night_crown';
  const hdr = Math.min(HAND_PROP_MAX_HDR, 1.58 + (def?.tier ?? 3) * 0.03);

  // Turned obsidian & gold handheld relic plinth
  addPart(root, 'trophyPlinth', latheGeo([
    [0.001, -0.36], [0.13, -0.36], [0.15, -0.30], [0.088, -0.23], [0.082, -0.12], [0.165, -0.06], [0.18, -0.02], [0.001, -0.02],
  ], 8), 0x222030, { rimHex: 0xc89e48, spec: 0.30 });
  addPart(root, 'trophyPlinthRing', new THREE.TorusGeometry(0.172, 0.016, 6, 12), 0xd4a644, {
    rimHex: accentHex, spec: 0.40, pos: [0, -0.04, 0], rot: [Math.PI / 2, 0, 0],
  });

  const relicPivot = makeAnimPivot(root, 'trophyRelicPivot', 'relic', [0, 0.02, 0]);
  addTrophyCrest(relicPivot, arch, accentHex, coreHex, hdr);

  const motePivot = makeAnimPivot(root, 'trophyMotePivot', 'mote', [0, 0.20, 0], 1.1);
  addPart(motePivot, 'trophyOrbitMote', new THREE.OctahedronGeometry(0.036, 0), coreHex, {
    rimHex: accentHex, hdrBoost: Math.min(HAND_PROP_MAX_HDR, hdr + 0.04), hdr: true, pos: [0.21, 0.03, 0.05],
  });
}

// ============================================================================
// Public API: Build, Animate, Dispose & Merged BufferGeometry Bridge
// ============================================================================

/** Build a sculpted animated 3D `THREE.Group` for a supported held prop, or `null`. */
export function buildHandPropMesh(itemKey: string): THREE.Group | null {
  const kind = resolveHandPropKind(itemKey);
  if (!kind) return null;
  const root = new THREE.Group();
  root.name = `handProp_${itemKey}`;
  root.userData.itemKey = itemKey;
  root.userData.kind = kind;
  root.userData.animPivots = [] as AnimPivotEntry[];

  switch (kind) {
    case 'flask':   buildFlaskGroup(root, itemKey); break;
    case 'pickaxe': buildPickaxeGroup(root, itemKey); break;
    case 'axe':     buildAxeGroup(root, itemKey); break;
    case 'torch':   buildTorchGroup(root, itemKey); break;
    case 'lantern': buildLanternGroup(root); break;
    case 'bait':    buildBaitGroup(root, itemKey); break;
    case 'trophy':  buildTrophyGroup(root, itemKey); break;
  }
  return root;
}

/** Animate liquid slosh, orbiting shimmer motes, swaying flames, and hovering relics. */
export function animateHandProp(group: THREE.Group, time: number): void {
  const pivots = group.userData.animPivots as AnimPivotEntry[] | undefined;
  if (!pivots || pivots.length === 0) return;
  for (const e of pivots) {
    const t = time + e.phase;
    if (e.role === 'liquid') {
      e.pivot.position.set(e.basePos[0], e.basePos[1] + Math.sin(t * 2.8) * 0.008, e.basePos[2]);
      e.pivot.rotation.set(Math.sin(t * 2.2) * 0.07, 0, Math.cos(t * 1.9) * 0.07);
    } else if (e.role === 'mote') {
      e.pivot.position.set(e.basePos[0], e.basePos[1] + Math.sin(t * 3.1) * 0.018, e.basePos[2]);
      e.pivot.rotation.set(Math.sin(t * 1.7) * 0.14, t * 1.85, Math.cos(t * 2.3) * 0.12);
    } else if (e.role === 'flame') {
      const sx = Math.sin(t * 7.4) * 0.10 + Math.sin(t * 12.1) * 0.04;
      const sz = Math.cos(t * 6.5) * 0.09;
      const fy = 1.0 + Math.sin(t * 13.2) * 0.08 + Math.cos(t * 8.7) * 0.04;
      e.pivot.rotation.set(sz, t * 0.45, sx);
      e.pivot.scale.set(1 - (fy - 1) * 0.35, fy, 1 - (fy - 1) * 0.35);
    } else if (e.role === 'relic') {
      e.pivot.position.set(e.basePos[0], e.basePos[1] + Math.sin(t * 2.5) * 0.016, e.basePos[2]);
      e.pivot.rotation.set(0, Math.sin(t * 1.45) * 0.28, Math.sin(t * 2.1) * 0.06);
    }
  }
}

/** Dispose every unique geometry and material in a sculpted hand prop group and clear it. */
export function disposeHandProp(group: THREE.Group): void {
  const geos = new Set<THREE.BufferGeometry>();
  const mats = new Set<THREE.Material>();
  group.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      if (obj.geometry) geos.add(obj.geometry);
      const m = obj.material;
      if (Array.isArray(m)) m.forEach((mm) => mats.add(mm));
      else if (m) mats.add(m);
    }
  });
  geos.forEach((g) => g.dispose());
  mats.forEach((m) => m.dispose());
  group.userData.animPivots = [];
  group.clear();
}

/**
 * Bake `buildHandPropMesh(itemKey)` into a single indexed, vertex-colored `THREE.BufferGeometry`
 * compatible with `ItemModels.get(key)` and `makeItemMaterial(true)` (first-person hand, drops,
 * pedestals, and third-person player rigs), with pickaxes/axes aligned to the diagonal tool grip.
 */
export function buildSculptedHandProp(itemKey: string): THREE.BufferGeometry | null {
  const group = buildHandPropMesh(itemKey);
  if (!group) return null;
  const kind = group.userData.kind as HandPropKind;
  if (kind === 'pickaxe' || kind === 'axe') {
    // Match weaponModels.ts diagonal grip convention: handle at (-0.22, -0.22), head toward (+, +)
    group.position.set(-0.01, -0.01, 0);
    group.rotation.z = -Math.PI / 4;
  }
  group.updateMatrixWorld(true);

  const pos: number[] = [], nor: number[] = [], col: number[] = [], idx: number[] = [];
  const v = new THREE.Vector3();
  const n = new THREE.Vector3();
  const nMat = new THREE.Matrix3();

  group.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh) || obj.userData.skipInMerged) return;
    const g = obj.geometry;
    const pAttr = g.getAttribute('position') as THREE.BufferAttribute;
    const nAttr = g.getAttribute('normal') as THREE.BufferAttribute;
    const cAttr = g.getAttribute('color') as THREE.BufferAttribute;
    const gIdx = g.getIndex();
    nMat.getNormalMatrix(obj.matrixWorld);
    const base = pos.length / 3;

    // For translucent crystal flask shells in the opaque ItemModels pipeline, tint with luminous elixir
    const mergedHex = obj.userData.mergedLiquidHex as number | undefined;
    const mergedHdr = (obj.userData.mergedHdr as number | undefined) ?? 1.62;
    const liqRgb = mergedHex !== undefined ? hexToRgb(mergedHex) : null;

    for (let i = 0; i < pAttr.count; i++) {
      v.fromBufferAttribute(pAttr, i).applyMatrix4(obj.matrixWorld);
      pos.push(v.x, v.y, v.z);

      n.fromBufferAttribute(nAttr, i).applyMatrix3(nMat);
      const len = n.length();
      if (!Number.isFinite(len) || len < 1e-5) n.set(0, 1, 0);
      else n.divideScalar(len);
      nor.push(n.x, n.y, n.z);

      if (liqRgb) {
        const facet = 0.84 + 0.16 * smoothstep(-0.5, 0.9, n.x * KEY_LX + n.y * KEY_LY + n.z * KEY_LZ);
        const gain = Math.min(HAND_PROP_MAX_HDR, mergedHdr) * facet;
        col.push(clampHdr(liqRgb[0] * gain), clampHdr(liqRgb[1] * gain), clampHdr(liqRgb[2] * gain));
      } else {
        col.push(clampHdr(cAttr.getX(i)), clampHdr(cAttr.getY(i)), clampHdr(cAttr.getZ(i)));
      }
    }

    if (gIdx) {
      for (let i = 0; i < gIdx.count; i++) idx.push(base + gIdx.getX(i));
    } else {
      for (let i = 0; i < pAttr.count; i++) idx.push(base + i);
    }
  });

  disposeHandProp(group);

  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  merged.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  merged.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  merged.setIndex(idx);
  merged.computeBoundingBox();
  merged.computeBoundingSphere();
  return merged;
}
