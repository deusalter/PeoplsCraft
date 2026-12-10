// GPU-friendly 3D HDR Combat Arts & Signature Heavy Attack VFX Renderer:
// Renders real animated multi-mesh 3D geometric spectacles in linear HDR bloom (`toneMapped: false`,
// `AdditiveBlending`, `depthWrite: false`) for both Signature Heavy Weapon Attacks
// (`['hart', kind, x, y, z, dx, dy, dz, color, scale]`) and Discoverable Active Skills
// (`['art', skillKey, x, y, z, dx, dy, dz, color]`).
import * as THREE from 'three';
import { clamp, lerp, smoothstep } from '../core/noise';

const MAX_ACTIVE_EFFECTS = 48;
const UP_AXIS = new THREE.Vector3(0, 1, 0);
const FWD_NEG_Z = new THREE.Vector3(0, 0, -1);
const X_AXIS = new THREE.Vector3(1, 0, 0);
const GOLDEN_ANGLE = 2.399963229728653;

export type ArtCategory =
  | 'sheath'
  | 'scythe'
  | 'rail'
  | 'tempest'
  | 'constellation'
  | 'sunder'
  | 'eruption'
  | 'whirl'
  | 'joust'
  | 'aegis'
  | 'well'
  | 'spore_nova'
  | 'mirage'
  | 'sand'
  | 'tether'
  | 'tailwind'
  | 'bloom'
  | 'cinder'
  | 'beacon'
  | 'fallback';

export type ArtSource = 'heavy' | 'skill';

interface ActiveArtEffect {
  kind: string;
  category: ArtCategory;
  source: ArtSource;
  age: number;
  dur: number;
  root: THREE.Group;
  materials: THREE.Material[];
  update: (age: number, dt: number, u: number) => void;
}

/** Resolves any heavy attack kind or active skill key to its bespoke 3D VFX category. */
export function resolveArtCategory(rawKey: string): ArtCategory {
  const k = rawKey.trim().toLowerCase();
  switch (k) {
    case 'dim_sheath':
    case 'lunar_rift':
    case 'ember_draw':
      return 'sheath';
    case 'spore_throw':
    case 'soul_guillotine':
    case 'shrapnel_spiral':
      return 'scythe';
    case 'prism_rail':
    case 'pierce_shot':
      return 'rail';
    case 'tempest_spear':
      return 'tempest';
    case 'constellation':
    case 'arrow_rain':
    case 'comet_barrage':
      return 'constellation';
    case 'crescent_sunder':
      return 'sunder';
    case 'tectonic_shatter':
    case 'briar_eruption':
    case 'root_snare':
      return 'eruption';
    case 'solar_whirl':
      return 'whirl';
    case 'meteor_joust':
    case 'guard_lunge':
      return 'joust';
    case 'solar_aegis':
      return 'aegis';
    case 'astral_well':
    case 'nova_collapse':
      return 'well';
    case 'spore_nova':
      return 'spore_nova';
    case 'prism_clone':
    case 'mirror_ambush':
      return 'mirage';
    case 'sand_step':
      return 'sand';
    case 'abyssal_reel':
    case 'vine_vault':
      return 'tether';
    case 'tailwind_jump':
      return 'tailwind';
    case 'bloom_ring':
    case 'arcane_pulse':
      return 'bloom';
    case 'cinder_cluster':
      return 'cinder';
    case 'pack_execute':
      return 'beacon';
    default:
      return 'fallback';
  }
}

// ============================================================================
// Procedural 3D HDR Geometry Builders (built once per ArtVfxView, shared across effects)
// ============================================================================

/** Tapered razor-thin arched slash plane spanning `length` along local X with vertex brightness falloff. */
function buildSlashRibbonGeo(length: number, width: number, archZ: number, segs = 16): THREE.BufferGeometry {
  const pos = new Float32Array((segs + 1) * 2 * 3);
  const col = new Float32Array((segs + 1) * 2 * 3);
  const idx: number[] = [];

  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const s = (u - 0.5) * 2;
    const env = Math.pow(Math.max(0, 1 - s * s), 0.72);
    const x = s * (length * 0.5);
    const hw = width * 0.5 * env;
    const z = Math.cos(s * Math.PI * 0.5) * archZ;

    const i0 = i * 2;
    const i1 = i0 + 1;
    pos[i0 * 3] = x;
    pos[i0 * 3 + 1] = -hw;
    pos[i0 * 3 + 2] = z;

    pos[i1 * 3] = x;
    pos[i1 * 3 + 1] = hw;
    pos[i1 * 3 + 2] = z;

    const bright = 0.28 + 0.72 * env;
    col[i0 * 3] = bright;
    col[i0 * 3 + 1] = bright;
    col[i0 * 3 + 2] = bright;
    col[i1 * 3] = bright;
    col[i1 * 3 + 1] = bright;
    col[i1 * 3 + 2] = bright;

    if (i < segs) idx.push(i0, i1, i0 + 2, i1, i1 + 2, i0 + 2);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.setIndex(idx);
  return geo;
}

/** Curved 3D crescent scythe / blade ribbon in XZ plane around local -Z with blazing razor leading edge. */
function buildCrescentArcGeo(
  arcSpan: number,
  innerR: number,
  outerR: number,
  cupY: number,
  segs = 28,
): THREE.BufferGeometry {
  const pos = new Float32Array((segs + 1) * 2 * 3);
  const col = new Float32Array((segs + 1) * 2 * 3);
  const idx: number[] = [];

  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const a = (u - 0.5) * arcSpan;
    const taper = Math.pow(Math.sin(u * Math.PI), 0.58) * (0.48 + 0.52 * u);
    const rOut = outerR;
    const rIn = lerp(outerR, innerR, taper);
    const sa = Math.sin(a);
    const ca = Math.cos(a);
    const yCup = Math.sin(u * Math.PI) * cupY;

    const i0 = i * 2;
    const i1 = i0 + 1;
    pos[i0 * 3] = sa * rIn;
    pos[i0 * 3 + 1] = -yCup * 0.35;
    pos[i0 * 3 + 2] = -ca * rIn;

    pos[i1 * 3] = sa * rOut;
    pos[i1 * 3 + 1] = yCup;
    pos[i1 * 3 + 2] = -ca * rOut;

    const wake = 0.24 + 0.76 * Math.pow(u, 0.75);
    col[i0 * 3] = 0.42 * wake;
    col[i0 * 3 + 1] = 0.38 * wake;
    col[i0 * 3 + 2] = 0.52 * wake;
    col[i1 * 3] = wake;
    col[i1 * 3 + 1] = wake;
    col[i1 * 3 + 2] = wake;

    if (i < segs) idx.push(i0, i1, i0 + 2, i1, i1 + 2, i0 + 2);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.setIndex(idx);
  return geo;
}

/** Colossal vertical curved cleft-moon blade wave sweeping forward along local -Z in the YZ plane. */
function buildVerticalCrescentWaveGeo(height: number, depth: number, thickness: number, segs = 22): THREE.BufferGeometry {
  // 3 vertices per cross-section: trailing inner edge, left/right flaring hull, razor leading nose (-Z)
  const vertsPerRing = 4;
  const pos = new Float32Array((segs + 1) * vertsPerRing * 3);
  const col = new Float32Array((segs + 1) * vertsPerRing * 3);
  const idx: number[] = [];

  for (let i = 0; i <= segs; i++) {
    const u = i / segs; // 0 = bottom tip, 1 = top tip
    const s = (u - 0.5) * 2; // -1..1
    const sinEnv = Math.sin(u * Math.PI);
    const belly = Math.pow(sinEnv, 0.65);
    const y = s * (height * 0.5);
    // Curved crescent bow protruding forward (-Z) at center, sweeping backward (+Z) at horns
    const leadZ = -Math.cos(s * Math.PI * 0.5) * depth * 0.65 + s * s * depth * 0.25;
    const trailZ = leadZ + depth * (0.28 + 0.72 * belly);
    const midZ = lerp(leadZ, trailZ, 0.34);
    const hx = thickness * 0.5 * Math.pow(sinEnv, 0.8);

    const b = i * vertsPerRing;
    // 0: razor leading edge (-Z)
    pos[b * 3] = 0;
    pos[b * 3 + 1] = y;
    pos[b * 3 + 2] = leadZ;
    col[b * 3] = 1.0;
    col[b * 3 + 1] = 1.0;
    col[b * 3 + 2] = 1.0;
    // 1: right side flank (+X)
    pos[(b + 1) * 3] = hx;
    pos[(b + 1) * 3 + 1] = y;
    pos[(b + 1) * 3 + 2] = midZ;
    col[(b + 1) * 3] = 0.78 * (0.35 + 0.65 * belly);
    col[(b + 1) * 3 + 1] = 0.75 * (0.35 + 0.65 * belly);
    col[(b + 1) * 3 + 2] = 0.92 * (0.35 + 0.65 * belly);
    // 2: trailing wake edge (+Z)
    pos[(b + 2) * 3] = 0;
    pos[(b + 2) * 3 + 1] = y;
    pos[(b + 2) * 3 + 2] = trailZ;
    col[(b + 2) * 3] = 0.22 * belly;
    col[(b + 2) * 3 + 1] = 0.18 * belly;
    col[(b + 2) * 3 + 2] = 0.32 * belly;
    // 3: left side flank (-X)
    pos[(b + 3) * 3] = -hx;
    pos[(b + 3) * 3 + 1] = y;
    pos[(b + 3) * 3 + 2] = midZ;
    col[(b + 3) * 3] = 0.78 * (0.35 + 0.65 * belly);
    col[(b + 3) * 3 + 1] = 0.75 * (0.35 + 0.65 * belly);
    col[(b + 3) * 3 + 2] = 0.92 * (0.35 + 0.65 * belly);

    if (i < segs) {
      const nb = (i + 1) * vertsPerRing;
      for (let k = 0; k < vertsPerRing; k++) {
        const k2 = (k + 1) % vertsPerRing;
        idx.push(b + k, b + k2, nb + k, b + k2, nb + k2, nb + k);
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.setIndex(idx);
  return geo;
}

/** Elongated 3D 4-point cross-glint diamond star centered at origin (visible from any angle). */
function buildGlintStarGeo(len: number, wid: number): THREE.BufferGeometry {
  const pos: number[] = [];
  const col: number[] = [];
  const idx: number[] = [];
  let vBase = 0;

  const addDiamond = (
    ax: number,
    ay: number,
    az: number,
    bx: number,
    by: number,
    bz: number,
    l: number,
    w: number,
  ): void => {
    const hl = l * 0.5;
    const hw = w * 0.5;
    pos.push(
      0, 0, 0,
      -ax * hl, -ay * hl, -az * hl,
      bx * hw, by * hw, bz * hw,
      ax * hl, ay * hl, az * hl,
      -bx * hw, -by * hw, -bz * hw,
    );
    col.push(
      1.0, 1.0, 1.0,
      0.16, 0.14, 0.2,
      0.72, 0.72, 0.78,
      0.16, 0.14, 0.2,
      0.72, 0.72, 0.78,
    );
    idx.push(
      vBase, vBase + 1, vBase + 2,
      vBase, vBase + 2, vBase + 3,
      vBase, vBase + 3, vBase + 4,
      vBase, vBase + 4, vBase + 1,
    );
    vBase += 5;
  };

  // Horizontal, vertical, and depth cross-glint blades so the star reads cleanly in 3D
  addDiamond(1, 0, 0, 0, 1, 0, len, wid);
  addDiamond(0, 1, 0, 1, 0, 0, len * 0.92, wid * 0.9);
  addDiamond(0, 0, 1, 0, 1, 0, len * 0.72, wid * 0.8);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.setIndex(idx);
  return geo;
}

/** Trailing additive spiral halo ribbon circling Y for Reaper Scythe Vortex & Shrapnel Spiral. */
function buildSpiralHaloGeo(turns: number, innerR: number, outerR: number, segs = 36): THREE.BufferGeometry {
  const pos = new Float32Array((segs + 1) * 2 * 3);
  const col = new Float32Array((segs + 1) * 2 * 3);
  const idx: number[] = [];

  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const ang = u * Math.PI * 2 * turns;
    const rCenter = lerp(innerR, outerR, u);
    const halfW = lerp(0.12, 0.42, Math.sin(u * Math.PI));
    const yOff = (u - 0.5) * 0.32;
    const ca = Math.cos(ang);
    const sa = Math.sin(ang);

    const i0 = i * 2;
    const i1 = i0 + 1;
    pos[i0 * 3] = ca * Math.max(0.1, rCenter - halfW);
    pos[i0 * 3 + 1] = yOff - 0.05;
    pos[i0 * 3 + 2] = sa * Math.max(0.1, rCenter - halfW);

    pos[i1 * 3] = ca * (rCenter + halfW);
    pos[i1 * 3 + 1] = yOff + 0.05;
    pos[i1 * 3 + 2] = sa * (rCenter + halfW);

    const bright = Math.pow(Math.sin(u * Math.PI), 0.7) * (0.35 + 0.65 * u);
    col[i0 * 3] = bright * 0.55;
    col[i0 * 3 + 1] = bright * 0.55;
    col[i0 * 3 + 2] = bright * 0.65;
    col[i1 * 3] = bright;
    col[i1 * 3 + 1] = bright;
    col[i1 * 3 + 2] = bright;

    if (i < segs) idx.push(i0, i1, i0 + 2, i1, i1 + 2, i0 + 2);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.setIndex(idx);
  return geo;
}

/** 6-point glowing star-polygon (hexagram) sigil flat in the XZ plane for Constellation Sigil Array. */
function buildStarPolygonGeo(radius: number, thickness: number): THREE.BufferGeometry {
  const pos: number[] = [];
  const idx: number[] = [];
  let vBase = 0;

  const addBar = (x0: number, z0: number, x1: number, z1: number): void => {
    const dx = x1 - x0;
    const dz = z1 - z0;
    const len = Math.hypot(dx, dz) || 1;
    const nx = (-dz / len) * (thickness * 0.5);
    const nz = (dx / len) * (thickness * 0.5);
    pos.push(
      x0 + nx, 0, z0 + nz,
      x0 - nx, 0, z0 - nz,
      x1 + nx, 0, z1 + nz,
      x1 - nx, 0, z1 - nz,
    );
    idx.push(vBase, vBase + 1, vBase + 2, vBase + 1, vBase + 3, vBase + 2);
    vBase += 4;
  };

  for (let tri = 0; tri < 2; tri++) {
    const offset = tri * (Math.PI / 3);
    for (let k = 0; k < 3; k++) {
      const a0 = offset + (k * Math.PI * 2) / 3;
      const a1 = offset + ((k + 1) * Math.PI * 2) / 3;
      addBar(Math.cos(a0) * radius, Math.sin(a0) * radius, Math.cos(a1) * radius, Math.sin(a1) * radius);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  return geo;
}

/** Vertical tapered orbital beam / comet streak along +Y from impact tip `y = 0` to tail `y = length`. */
function buildLanceStreakGeo(length: number, radius: number): THREE.BufferGeometry {
  const segs = 7;
  const ringVerts = 5;
  const pos = new Float32Array((segs + 1) * ringVerts * 3);
  const col = new Float32Array((segs + 1) * ringVerts * 3);
  const idx: number[] = [];

  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const y = u * length;
    const r = u < 0.14
      ? radius * (0.2 + (u / 0.14) * 1.1)
      : radius * 1.3 * Math.pow(1 - (u - 0.14) / 0.86, 0.82);
    const bright = u < 0.22 ? 1.0 : Math.pow(1 - (u - 0.22) / 0.78, 1.2);

    const b = i * ringVerts;
    for (let k = 0; k < ringVerts; k++) {
      const a = (k / ringVerts) * Math.PI * 2;
      const vi = (b + k) * 3;
      pos[vi] = Math.cos(a) * r;
      pos[vi + 1] = y;
      pos[vi + 2] = Math.sin(a) * r;
      col[vi] = bright;
      col[vi + 1] = bright;
      col[vi + 2] = bright;
    }

    if (i < segs) {
      const nb = (i + 1) * ringVerts;
      for (let k = 0; k < ringVerts; k++) {
        const k2 = (k + 1) % ringVerts;
        idx.push(b + k, b + k2, nb + k, b + k2, nb + k2, nb + k);
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.setIndex(idx);
  return geo;
}

/** Glowing jagged ground rift fissure ribbon extending from `z = 0` to `z = -1` (scalable in Z). */
function buildGroundFissureGeo(width: number, segs = 16): THREE.BufferGeometry {
  // 3 verts across width: left edge, blazing jagged centerline, right edge
  const pos = new Float32Array((segs + 1) * 3 * 3);
  const col = new Float32Array((segs + 1) * 3 * 3);
  const idx: number[] = [];

  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const z = -u;
    const env = Math.pow(Math.sin(u * Math.PI), 0.45);
    const zig = Math.sin(i * 2.35) * width * 0.28 * env;
    const hw = width * 0.5 * (0.28 + 0.72 * env);

    const b = i * 3;
    // 0: left outer fade
    pos[b * 3] = zig - hw;
    pos[b * 3 + 1] = 0;
    pos[b * 3 + 2] = z;
    col[b * 3] = 0.22 * env;
    col[b * 3 + 1] = 0.18 * env;
    col[b * 3 + 2] = 0.26 * env;
    // 1: blazing center rift
    pos[(b + 1) * 3] = zig;
    pos[(b + 1) * 3 + 1] = 0.04;
    pos[(b + 1) * 3 + 2] = z;
    col[(b + 1) * 3] = 1.0;
    col[(b + 1) * 3 + 1] = 1.0;
    col[(b + 1) * 3 + 2] = 1.0;
    // 2: right outer fade
    pos[(b + 2) * 3] = zig + hw;
    pos[(b + 2) * 3 + 1] = 0;
    pos[(b + 2) * 3 + 2] = z;
    col[(b + 2) * 3] = 0.22 * env;
    col[(b + 2) * 3 + 1] = 0.18 * env;
    col[(b + 2) * 3 + 2] = 0.26 * env;

    if (i < segs) {
      const nb = (i + 1) * 3;
      idx.push(b, b + 1, nb, b + 1, nb + 1, nb);
      idx.push(b + 1, b + 2, nb + 1, b + 2, nb + 2, nb + 1);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.setIndex(idx);
  return geo;
}

/** Faceted jagged 3D pyramid/thorn spire erupting upward from `y = 0` to `y = height`. */
function buildJaggedSpireGeo(radius: number, height: number): THREE.BufferGeometry {
  const sides = 5;
  const levels = 3; // base, mid-crag, razor tip
  const pos: number[] = [];
  const col: number[] = [];
  const idx: number[] = [];

  for (let lv = 0; lv < levels; lv++) {
    const u = lv / (levels - 1);
    const y = lv === 0 ? 0 : lv === 1 ? height * 0.48 : height;
    const r = lv === 0 ? radius : lv === 1 ? radius * 0.62 : 0.02;
    const skewX = lv === 1 ? radius * 0.16 : lv === 2 ? radius * 0.26 : 0;
    const bright = lerp(0.32, 1.0, Math.pow(u, 0.75));
    for (let k = 0; k < sides; k++) {
      const a = (k / sides) * Math.PI * 2 + lv * 0.22;
      const jagged = 1 + ((k & 1) ? 0.18 : -0.12);
      pos.push(Math.cos(a) * r * jagged + skewX, y, Math.sin(a) * r * jagged);
      col.push(bright, bright * (0.85 + 0.15 * u), bright);
    }
  }

  for (let lv = 0; lv < levels - 1; lv++) {
    const b = lv * sides;
    const nb = (lv + 1) * sides;
    for (let k = 0; k < sides; k++) {
      const k2 = (k + 1) % sides;
      idx.push(b + k, b + k2, nb + k, b + k2, nb + k2, nb + k);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.setIndex(idx);
  return geo;
}

/** Blazing undulating 3D flame crown ribbon circling Y for Solar Whirlwind. */
function buildFlameRingGeo(radius: number, height: number, segs = 32): THREE.BufferGeometry {
  const pos = new Float32Array((segs + 1) * 2 * 3);
  const col = new Float32Array((segs + 1) * 2 * 3);
  const idx: number[] = [];

  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const a = u * Math.PI * 2;
    const tongue = 0.55 + 0.45 * Math.sin(u * Math.PI * 12) * Math.sin(u * Math.PI * 12);
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const rBot = radius;
    const rTop = radius * (1.08 + tongue * 0.14);

    const i0 = i * 2;
    const i1 = i0 + 1;
    pos[i0 * 3] = ca * rBot;
    pos[i0 * 3 + 1] = 0;
    pos[i0 * 3 + 2] = sa * rBot;

    pos[i1 * 3] = ca * rTop;
    pos[i1 * 3 + 1] = height * tongue;
    pos[i1 * 3 + 2] = sa * rTop;

    col[i0 * 3] = 1.0;
    col[i0 * 3 + 1] = 0.92;
    col[i0 * 3 + 2] = 0.65;
    col[i1 * 3] = 0.55 * tongue;
    col[i1 * 3 + 1] = 0.22 * tongue;
    col[i1 * 3 + 2] = 0.08 * tongue;

    if (i < segs) idx.push(i0, i1, i0 + 2, i1, i1 + 2, i0 + 2);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.setIndex(idx);
  return geo;
}

/** Curved beveled hexagonal shield plate facing outward (+Z) for Solar Aegis. */
function buildShieldPlateGeo(w: number, h: number, curve: number): THREE.BufferGeometry {
  const hw = w * 0.5;
  const hh = h * 0.5;
  const pos = new Float32Array([
    // 0: center bulge
    0, 0, curve,
    // 1..6: hexagonal perimeter
    0, hh, 0,
    hw, hh * 0.52, -curve * 0.5,
    hw * 0.85, -hh * 0.58, -curve * 0.4,
    0, -hh, 0,
    -hw * 0.85, -hh * 0.58, -curve * 0.4,
    -hw, hh * 0.52, -curve * 0.5,
  ]);
  const col = new Float32Array([
    1.0, 0.98, 0.85,
    0.88, 0.72, 0.42,
    0.72, 0.55, 0.35,
    0.65, 0.45, 0.3,
    0.9, 0.68, 0.38,
    0.65, 0.45, 0.3,
    0.72, 0.55, 0.35,
  ]);
  const idx = [
    0, 1, 2,
    0, 2, 3,
    0, 3, 4,
    0, 4, 5,
    0, 5, 6,
    0, 6, 1,
  ];
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.setIndex(idx);
  return geo;
}

/** Crystalline silhouette prism body (faceted torso + diamond head + twin crystal shoulders) for Prism Mirage Clone. */
function buildPrismSilhouetteGeo(): THREE.BufferGeometry {
  const pos: number[] = [];
  const col: number[] = [];
  const idx: number[] = [];
  let vBase = 0;

  const addDiamondPrism = (
    cx: number,
    cy: number,
    cz: number,
    rx: number,
    ry: number,
    rz: number,
    bright: number,
  ): void => {
    const b = vBase;
    pos.push(
      cx, cy + ry, cz, // top
      cx + rx, cy, cz, // +x
      cx, cy, cz + rz, // +z
      cx - rx, cy, cz, // -x
      cx, cy, cz - rz, // -z
      cx, cy - ry, cz, // bot
    );
    col.push(
      1.0, 1.0, 1.0,
      bright, bright * 0.95, 1.0,
      bright * 0.9, bright, 1.0,
      bright, bright * 0.95, 1.0,
      bright * 0.85, bright * 0.92, 1.0,
      0.45 * bright, 0.5 * bright, 0.75 * bright,
    );
    idx.push(
      b, b + 1, b + 2, b, b + 2, b + 3, b, b + 3, b + 4, b, b + 4, b + 1,
      b + 5, b + 2, b + 1, b + 5, b + 3, b + 2, b + 5, b + 4, b + 3, b + 5, b + 1, b + 4,
    );
    vBase += 6;
  };

  // Faceted torso core, crystal head, twin angular wing-fins
  addDiamondPrism(0, 1.02, 0, 0.34, 0.78, 0.24, 0.86);
  addDiamondPrism(0, 1.98, 0, 0.2, 0.28, 0.2, 1.0);
  addDiamondPrism(-0.46, 1.38, -0.06, 0.22, 0.56, 0.1, 0.78);
  addDiamondPrism(0.46, 1.38, -0.06, 0.22, 0.56, 0.1, 0.78);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.setIndex(idx);
  return geo;
}

/** Twisting golden sand vortex funnel extending from `y = 0` to `y = height`. */
function buildSandFunnelGeo(
  botR: number,
  topR: number,
  height: number,
  radialSegs = 24,
  heightSegs = 8,
): THREE.BufferGeometry {
  const pos = new Float32Array((heightSegs + 1) * (radialSegs + 1) * 3);
  const col = new Float32Array((heightSegs + 1) * (radialSegs + 1) * 3);
  const idx: number[] = [];

  for (let iy = 0; iy <= heightSegs; iy++) {
    const v = iy / heightSegs;
    const y = v * height;
    const rBase = lerp(botR, topR, Math.pow(v, 0.85));
    const twist = v * Math.PI * 1.8;
    const fade = Math.sin(v * Math.PI);

    for (let ix = 0; ix <= radialSegs; ix++) {
      const u = ix / radialSegs;
      const a = u * Math.PI * 2 + twist;
      const ridge = 1 + 0.14 * Math.sin(u * Math.PI * 8 + v * 6);
      const r = rBase * ridge;
      const vi = (iy * (radialSegs + 1) + ix) * 3;
      pos[vi] = Math.cos(a) * r;
      pos[vi + 1] = y;
      pos[vi + 2] = Math.sin(a) * r;

      const glow = (0.35 + 0.65 * fade) * (0.75 + 0.25 * Math.sin(u * Math.PI * 6));
      col[vi] = glow;
      col[vi + 1] = glow * 0.9;
      col[vi + 2] = glow * 0.65;
    }
  }

  for (let iy = 0; iy < heightSegs; iy++) {
    for (let ix = 0; ix < radialSegs; ix++) {
      const a = iy * (radialSegs + 1) + ix;
      const b = a + 1;
      const c = a + radialSegs + 1;
      const d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.setIndex(idx);
  return geo;
}

/** Jagged helical lightning bolt sheath running from `y = 0` to `y = length`. */
function buildLightningBoltGeo(length: number, radius: number, segs = 18): THREE.BufferGeometry {
  const pos = new Float32Array((segs + 1) * 2 * 3);
  const col = new Float32Array((segs + 1) * 2 * 3);
  const idx: number[] = [];

  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const y = u * length;
    const ang = u * Math.PI * 6.5;
    const jag = Math.sin(i * 3.7) * radius * 0.65;
    const cx = Math.cos(ang) * radius + jag;
    const cz = Math.sin(ang) * radius - jag * 0.6;
    const hw = lerp(0.22, 0.08, u);

    const i0 = i * 2;
    const i1 = i0 + 1;
    pos[i0 * 3] = cx - hw;
    pos[i0 * 3 + 1] = y;
    pos[i0 * 3 + 2] = cz;
    pos[i1 * 3] = cx + hw;
    pos[i1 * 3 + 1] = y;
    pos[i1 * 3 + 2] = cz + hw * 0.4;

    const bright = 0.55 + 0.45 * (1 - u * 0.4);
    col[i0 * 3] = bright;
    col[i0 * 3 + 1] = bright;
    col[i0 * 3 + 2] = 1.0;
    col[i1 * 3] = 1.0;
    col[i1 * 3 + 1] = 1.0;
    col[i1 * 3 + 2] = 1.0;

    if (i < segs) idx.push(i0, i1, i0 + 2, i1, i1 + 2, i0 + 2);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.setIndex(idx);
  return geo;
}

/** Helical tether ribbon extending from `z = 0` to `z = -length` for Abyssal Reel & Vine Vault. */
function buildHelixTetherGeo(length: number, radius: number, segs = 24): THREE.BufferGeometry {
  const pos = new Float32Array((segs + 1) * 2 * 3);
  const col = new Float32Array((segs + 1) * 2 * 3);
  const idx: number[] = [];

  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const z = -u * length;
    const ang = u * Math.PI * 8;
    const env = Math.sin(u * Math.PI);
    const r = radius * (0.35 + 0.65 * env);
    const ca = Math.cos(ang);
    const sa = Math.sin(ang);

    const i0 = i * 2;
    const i1 = i0 + 1;
    pos[i0 * 3] = ca * (r * 0.45);
    pos[i0 * 3 + 1] = sa * (r * 0.45);
    pos[i0 * 3 + 2] = z;

    pos[i1 * 3] = ca * (r * 1.15);
    pos[i1 * 3 + 1] = sa * (r * 1.15);
    pos[i1 * 3 + 2] = z;

    const bright = 0.4 + 0.6 * env;
    col[i0 * 3] = bright;
    col[i0 * 3 + 1] = bright;
    col[i0 * 3 + 2] = bright;
    col[i1 * 3] = 1.0;
    col[i1 * 3 + 1] = 1.0;
    col[i1 * 3 + 2] = 1.0;

    if (i < segs) idx.push(i0, i1, i0 + 2, i1, i1 + 2, i0 + 2);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.setIndex(idx);
  return geo;
}

interface SharedGeos {
  all: THREE.BufferGeometry[];
  slashOuter: THREE.BufferGeometry;
  slashCore: THREE.BufferGeometry;
  crescentOuter: THREE.BufferGeometry;
  crescentCore: THREE.BufferGeometry;
  windCrescent: THREE.BufferGeometry;
  vertWaveOuter: THREE.BufferGeometry;
  vertWaveCore: THREE.BufferGeometry;
  glintStar: THREE.BufferGeometry;
  spiralHalo: THREE.BufferGeometry;
  starPoly: THREE.BufferGeometry;
  lanceOuter: THREE.BufferGeometry;
  lanceCore: THREE.BufferGeometry;
  fissureOuter: THREE.BufferGeometry;
  fissureCore: THREE.BufferGeometry;
  spire: THREE.BufferGeometry;
  flameRing: THREE.BufferGeometry;
  shieldPlate: THREE.BufferGeometry;
  prismClone: THREE.BufferGeometry;
  sandFunnel: THREE.BufferGeometry;
  lightningBolt: THREE.BufferGeometry;
  helixTether: THREE.BufferGeometry;
  unitSphere: THREE.BufferGeometry;
  unitDome: THREE.BufferGeometry;
  unitTorus: THREE.BufferGeometry;
  thinTorus: THREE.BufferGeometry;
  thickTorus: THREE.BufferGeometry;
  unitRingDisc: THREE.BufferGeometry;
  beamCylZ: THREE.BufferGeometry;
  prismCylZ: THREE.BufferGeometry;
  unitCylY: THREE.BufferGeometry;
  hexBeaconY: THREE.BufferGeometry;
  lanceConeZ: THREE.BufferGeometry;
  octaShard: THREE.BufferGeometry;
}

function createSharedGeos(): SharedGeos {
  const all: THREE.BufferGeometry[] = [];
  const track = <T extends THREE.BufferGeometry>(g: T): T => {
    all.push(g);
    return g;
  };

  // Beam cylinder aligned from z = 0 to z = -1 along local -Z
  const beamCylZ = new THREE.CylinderGeometry(1, 1, 1, 12, 1, true);
  beamCylZ.rotateX(Math.PI * 0.5);
  beamCylZ.translate(0, 0, -0.5);

  // Hexagonal prism sheath aligned from z = 0 to z = -1 along local -Z
  const prismCylZ = new THREE.CylinderGeometry(1, 1, 1, 6, 1, true);
  prismCylZ.rotateX(Math.PI * 0.5);
  prismCylZ.translate(0, 0, -0.5);

  // Forward lance energy cone with sharp tip at z = -1 and flared base at z = 0
  const lanceConeZ = new THREE.ConeGeometry(1, 1, 12, 1, true);
  lanceConeZ.rotateX(-Math.PI * 0.5);
  lanceConeZ.translate(0, 0, -0.5);

  // Vertical unit cylinder from y = 0 to y = 1
  const unitCylY = new THREE.CylinderGeometry(1, 1, 1, 10, 1, true);
  unitCylY.translate(0, 0.5, 0);

  // Vertical hexagonal beacon column from y = 0 to y = 1
  const hexBeaconY = new THREE.CylinderGeometry(0.85, 1.0, 1, 6, 1, true);
  hexBeaconY.translate(0, 0.5, 0);

  return {
    all,
    slashOuter: track(buildSlashRibbonGeo(7.6, 0.72, 0.34, 16)),
    slashCore: track(buildSlashRibbonGeo(7.2, 0.24, 0.36, 16)),
    crescentOuter: track(buildCrescentArcGeo((185 * Math.PI) / 180, 1.05, 2.35, 0.22, 28)),
    crescentCore: track(buildCrescentArcGeo((175 * Math.PI) / 180, 1.92, 2.4, 0.24, 24)),
    windCrescent: track(buildCrescentArcGeo((155 * Math.PI) / 180, 0.9, 2.15, 0.34, 20)),
    vertWaveOuter: track(buildVerticalCrescentWaveGeo(5.6, 2.35, 0.72, 22)),
    vertWaveCore: track(buildVerticalCrescentWaveGeo(5.2, 1.4, 0.28, 20)),
    glintStar: track(buildGlintStarGeo(3.6, 0.34)),
    spiralHalo: track(buildSpiralHaloGeo(1.75, 0.65, 2.95, 36)),
    starPoly: track(buildStarPolygonGeo(4.35, 0.16)),
    lanceOuter: track(buildLanceStreakGeo(8.2, 0.26)),
    lanceCore: track(buildLanceStreakGeo(7.8, 0.105)),
    fissureOuter: track(buildGroundFissureGeo(2.2, 16)),
    fissureCore: track(buildGroundFissureGeo(0.75, 16)),
    spire: track(buildJaggedSpireGeo(0.55, 3.1)),
    flameRing: track(buildFlameRingGeo(2.4, 1.35, 32)),
    shieldPlate: track(buildShieldPlateGeo(1.25, 1.55, 0.24)),
    prismClone: track(buildPrismSilhouetteGeo()),
    sandFunnel: track(buildSandFunnelGeo(0.55, 2.6, 4.4, 24, 8)),
    lightningBolt: track(buildLightningBoltGeo(1.0, 0.42, 18)),
    helixTether: track(buildHelixTetherGeo(1.0, 0.42, 24)),
    unitSphere: track(new THREE.SphereGeometry(1, 18, 14)),
    unitDome: track(new THREE.SphereGeometry(1, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.5)),
    unitTorus: track(new THREE.TorusGeometry(1, 0.08, 8, 36)),
    thinTorus: track(new THREE.TorusGeometry(1, 0.045, 8, 36)),
    thickTorus: track(new THREE.TorusGeometry(1, 0.135, 10, 36)),
    unitRingDisc: track(new THREE.RingGeometry(0.46, 1.0, 36)),
    beamCylZ: track(beamCylZ),
    prismCylZ: track(prismCylZ),
    unitCylY: track(unitCylY),
    hexBeaconY: track(hexBeaconY),
    lanceConeZ: track(lanceConeZ),
    octaShard: track(new THREE.OctahedronGeometry(0.32, 0)),
  };
}

/**
 * Pooled-geometry, HDR-blooming 3D Combat Arts & Heavy Weapon Attacks VFX View.
 * Call `spawnHeavy` for Signature Heavy Attacks (`['hart', ...]`) and `spawnSkill`
 * for Discoverable Active Skills (`['art', ...]`), then tick `update(dt)` each frame.
 */
export class ArtVfxView {
  readonly group = new THREE.Group();

  private readonly scene: THREE.Scene | null;
  private readonly geos: SharedGeos;
  private readonly effects: ActiveArtEffect[] = [];

  // Pre-allocated scratch math objects (zero per-frame heap allocations)
  private readonly tmpColor = new THREE.Color();
  private readonly tmpDir = new THREE.Vector3();
  private readonly tmpQuat = new THREE.Quaternion();
  private disposed = false;

  constructor(scene?: THREE.Scene) {
    this.scene = scene ?? null;
    this.group.name = 'ArtVfxView';
    this.group.frustumCulled = false;
    this.geos = createSharedGeos();
    if (this.scene) {
      this.scene.add(this.group);
    }
  }

  /**
   * Spawns a 3D HDR VFX spectacle for a Signature Heavy Weapon Attack
   * (`['hart', kind, x, y, z, dx, dy, dz, color, scale]`).
   */
  spawnHeavy(
    kind: string,
    x: number,
    y: number,
    z: number,
    dx: number,
    dy: number,
    dz: number,
    color: number,
    scale = 1,
  ): void {
    this.spawnInternal('heavy', kind, x, y, z, dx, dy, dz, color, scale);
  }

  /**
   * Spawns a 3D HDR VFX spectacle for a Discoverable Active Skill
   * (`['art', skillKey, x, y, z, dx, dy, dz, color]`).
   */
  spawnSkill(
    skillKey: string,
    x: number,
    y: number,
    z: number,
    dx: number,
    dy: number,
    dz: number,
    color: number,
  ): void {
    this.spawnInternal('skill', skillKey, x, y, z, dx, dy, dz, color, 1);
  }

  /** Advances all active 3D VFX animations by `dt` seconds and disposes expired effects. */
  update(dt: number): void {
    if (this.disposed) return;
    const step = Number.isFinite(dt) && dt > 0 ? dt : 0;

    for (let i = this.effects.length - 1; i >= 0; i--) {
      const fx = this.effects[i];
      fx.age += step;
      if (fx.age >= fx.dur) {
        this.destroyEffectAt(i);
        continue;
      }
      const u = clamp(fx.age / fx.dur, 0, 1);
      fx.update(fx.age, step, u);
    }
  }

  /** Immediately removes and disposes all active 3D VFX instances (keeps view usable for new spawns). */
  clear(): void {
    for (let i = this.effects.length - 1; i >= 0; i--) {
      this.destroyEffectAt(i);
    }
  }

  /** Returns the count of currently active 3D VFX spectacles. */
  activeCount(): number {
    return this.effects.length;
  }

  /** Disposes all active effects and shared GPU geometries, and detaches from scene if attached. */
  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.clear();
    this.group.visible = false;
    if (this.scene) {
      this.scene.remove(this.group);
    }
    for (let i = 0; i < this.geos.all.length; i++) {
      this.geos.all[i].dispose();
    }
    this.geos.all.length = 0;
  }

  // ============================================================================
  // Internal Spawn & Material Helpers
  // ============================================================================

  private destroyEffectAt(index: number): void {
    const fx = this.effects[index];
    this.group.remove(fx.root);
    for (let i = 0; i < fx.materials.length; i++) {
      fx.materials[i].dispose();
    }
    fx.materials.length = 0;
    const last = this.effects.length - 1;
    if (index !== last) {
      this.effects[index] = this.effects[last];
    }
    this.effects.pop();
  }

  private extractRgb(colorHex: number): readonly [number, number, number] {
    this.tmpColor.setHex(Number.isFinite(colorHex) ? colorHex : 0x66ccff);
    // Guarantee non-black luminance so HDR bloom always triggers cleanly
    const r = Math.max(0.18, this.tmpColor.r);
    const g = Math.max(0.18, this.tmpColor.g);
    const b = Math.max(0.18, this.tmpColor.b);
    return [r, g, b] as const;
  }

  private normalizeDir(dx: number, dy: number, dz: number): THREE.Vector3 {
    const vx = Number.isFinite(dx) ? dx : 0;
    const vy = Number.isFinite(dy) ? dy : 0;
    const vz = Number.isFinite(dz) ? dz : 0;
    const len = Math.hypot(vx, vy, vz);
    if (len < 1e-4) {
      return this.tmpDir.set(0, 0, -1);
    }
    return this.tmpDir.set(vx / len, vy / len, vz / len);
  }

  private yawFromDir(dx: number, dz: number): number {
    const hLen = Math.hypot(dx, dz);
    return hLen > 1e-4 ? Math.atan2(-dx, -dz) : 0;
  }

  private setQuatFromNegZ(target: THREE.Quaternion, dir: THREE.Vector3): void {
    const dot = FWD_NEG_Z.dot(dir);
    if (dot < -0.9999) {
      target.setFromAxisAngle(X_AXIS, Math.PI);
    } else {
      target.setFromUnitVectors(FWD_NEG_Z, dir);
    }
  }

  private makeHdrMat(
    mats: THREE.Material[],
    r: number,
    g: number,
    b: number,
    opts?: { vertexColors?: boolean; doubleSide?: boolean; opacity?: number },
  ): THREE.MeshBasicMaterial {
    const mat = new THREE.MeshBasicMaterial({
      vertexColors: opts?.vertexColors ?? false,
      toneMapped: false,
      transparent: true,
      opacity: opts?.opacity ?? 1,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: opts?.doubleSide === false ? THREE.FrontSide : THREE.DoubleSide,
    });
    mat.color.setRGB(r, g, b);
    mats.push(mat);
    return mat;
  }

  private spawnInternal(
    source: ArtSource,
    rawKey: string,
    x: number,
    y: number,
    z: number,
    dx: number,
    dy: number,
    dz: number,
    color: number,
    scale: number,
  ): void {
    if (this.disposed) return;

    // Cap concurrent GPU effects by evicting the oldest active effect
    if (this.effects.length >= MAX_ACTIVE_EFFECTS) {
      let oldestIdx = 0;
      let oldestAge = -1;
      for (let i = 0; i < this.effects.length; i++) {
        if (this.effects[i].age > oldestAge) {
          oldestAge = this.effects[i].age;
          oldestIdx = i;
        }
      }
      this.destroyEffectAt(oldestIdx);
    }

    const kind = rawKey.trim().toLowerCase() || 'fallback';
    const category = resolveArtCategory(kind);
    const sc = Number.isFinite(scale) && scale > 0 ? scale : 1;
    const px = Number.isFinite(x) ? x : 0;
    const py = Number.isFinite(y) ? y : 0;
    const pz = Number.isFinite(z) ? z : 0;
    const dir = this.normalizeDir(dx, dy, dz);
    const dirX = dir.x;
    const dirY = dir.y;
    const dirZ = dir.z;
    const yaw = this.yawFromDir(dirX, dirZ);
    const [cr, cg, cb] = this.extractRgb(color);

    const root = new THREE.Group();
    root.name = `art:${kind}`;
    root.userData = { kind, category, source };
    root.position.set(px, py, pz);

    const mats: THREE.Material[] = [];
    let dur = 1.0;
    let tick: (age: number, dt: number, u: number) => void;

    switch (category) {
      case 'sheath':
        ({ dur, tick } = this.buildSheathEffect(root, mats, kind, yaw, sc, cr, cg, cb));
        break;
      case 'scythe':
        ({ dur, tick } = this.buildScytheEffect(root, mats, kind, dirX, dirY, dirZ, yaw, sc, cr, cg, cb));
        break;
      case 'rail':
        ({ dur, tick } = this.buildPrismRailEffect(root, mats, dir, sc, cr, cg, cb));
        break;
      case 'tempest':
        ({ dur, tick } = this.buildTempestSpearEffect(root, mats, sc, cr, cg, cb));
        break;
      case 'constellation':
        ({ dur, tick } = this.buildConstellationEffect(root, mats, kind, sc, cr, cg, cb));
        break;
      case 'sunder':
        ({ dur, tick } = this.buildCrescentSunderEffect(root, mats, yaw, sc, cr, cg, cb));
        break;
      case 'eruption':
        ({ dur, tick } = this.buildEruptionEffect(root, mats, kind, yaw, sc, cr, cg, cb));
        break;
      case 'whirl':
        ({ dur, tick } = this.buildSolarWhirlEffect(root, mats, sc, cr, cg, cb));
        break;
      case 'joust':
        ({ dur, tick } = this.buildMeteorJoustEffect(root, mats, dir, sc, cr, cg, cb));
        break;
      case 'aegis':
        ({ dur, tick } = this.buildSolarAegisEffect(root, mats, sc, cr, cg, cb));
        break;
      case 'well':
        ({ dur, tick } = this.buildGravityWellEffect(root, mats, kind, sc, cr, cg, cb));
        break;
      case 'spore_nova':
        ({ dur, tick } = this.buildSporeNovaEffect(root, mats, sc, cr, cg, cb));
        break;
      case 'mirage':
        ({ dur, tick } = this.buildPrismMirageEffect(root, mats, yaw, sc, cr, cg, cb));
        break;
      case 'sand':
        ({ dur, tick } = this.buildSandStepEffect(root, mats, sc, cr, cg, cb));
        break;
      case 'tether':
        ({ dur, tick } = this.buildTetherLanceEffect(root, mats, kind, dir, sc, cr, cg, cb));
        break;
      case 'tailwind':
        ({ dur, tick } = this.buildTailwindEffect(root, mats, yaw, sc, cr, cg, cb));
        break;
      case 'bloom':
        ({ dur, tick } = this.buildBloomRingEffect(root, mats, sc, cr, cg, cb));
        break;
      case 'cinder':
        ({ dur, tick } = this.buildCinderClusterEffect(root, mats, yaw, sc, cr, cg, cb));
        break;
      case 'beacon':
        ({ dur, tick } = this.buildPackExecuteEffect(root, mats, yaw, sc, cr, cg, cb));
        break;
      default:
        ({ dur, tick } = this.buildFallbackEffect(root, mats, yaw, sc, cr, cg, cb));
        break;
    }

    root.traverse((obj) => {
      obj.frustumCulled = false;
    });
    // Run initial frame at age=0 so meshes start in their clean pose immediately
    tick(0, 0, 0);

    this.group.add(root);
    this.effects.push({
      kind,
      category,
      source,
      age: 0,
      dur,
      root,
      materials: mats,
      update: tick,
    });
  }

  // ============================================================================
  // 1. Dimension Sheath / Lunar Rift / Ember Draw
  // ============================================================================
  private buildSheathEffect(
    root: THREE.Group,
    mats: THREE.Material[],
    kind: string,
    yaw: number,
    sc: number,
    cr: number,
    cg: number,
    cb: number,
  ): { dur: number; tick: (age: number, dt: number, u: number) => void } {
    const dur = 0.88;
    const detonateAt = 0.35;
    root.rotation.y = yaw;

    const isEmber = kind === 'ember_draw';
    const isLunar = kind === 'lunar_rift';
    const baseR = isEmber ? lerp(cr * 3.8, 4.8, 0.45) : isLunar ? lerp(cr * 3.4, 3.6, 0.35) : cr * 3.2 + 0.5;
    const baseG = isEmber ? lerp(cg * 2.4, 2.2, 0.45) : isLunar ? lerp(cg * 2.6, 1.8, 0.35) : cg * 3.2 + 0.4;
    const baseB = isEmber ? lerp(cb * 1.6, 0.9, 0.45) : isLunar ? lerp(cb * 4.2, 4.8, 0.35) : cb * 3.8 + 0.7;

    const slashMat = this.makeHdrMat(mats, baseR, baseG, baseB, { vertexColors: true });
    const coreMat = this.makeHdrMat(mats, 4.8, 4.6, 5.4, { vertexColors: true });
    const glintMat = this.makeHdrMat(mats, 5.4, 4.8, 5.8, { vertexColors: true });
    const ringMat = this.makeHdrMat(mats, baseR * 1.15, baseG * 1.15, baseB * 1.15);

    // 3 angled, suspended razor-thin HDR crescent/slash planes along the forward dash corridor
    const slashes: THREE.Group[] = [];
    const slashDefs: ReadonlyArray<readonly [number, number, number, number, number, number]> = [
      [0, 1.25, -2.4, 0.2, -0.28, 0.62],
      [0, 1.45, -5.2, -0.16, 0.3, -0.58],
      [0, 1.32, -8.2, 0.14, -0.12, 0.18],
    ];
    for (let i = 0; i < 3; i++) {
      const [ox, oy, oz, rx, ry, rz] = slashDefs[i];
      const sg = new THREE.Group();
      sg.name = `sheathSlash${i}`;
      sg.position.set(ox * sc, oy * sc, oz * sc);
      sg.rotation.set(rx, ry, rz);
      const outer = new THREE.Mesh(this.geos.slashOuter, slashMat);
      const core = new THREE.Mesh(this.geos.slashCore, coreMat);
      core.position.z = 0.03;
      sg.add(outer, core);
      root.add(sg);
      slashes.push(sg);
    }

    // Bright 4-point cross-glint star suspended at the corridor focus
    const glint = new THREE.Mesh(this.geos.glintStar, glintMat);
    glint.name = 'sheathGlintStar';
    glint.position.set(0, 1.45 * sc, -5.2 * sc);
    root.add(glint);

    // Twin violent detonation rings at the rift center
    const ringA = new THREE.Mesh(this.geos.unitTorus, ringMat);
    const ringB = new THREE.Mesh(this.geos.thinTorus, ringMat);
    ringA.position.set(0, 1.35 * sc, -5.2 * sc);
    ringB.position.set(0, 1.35 * sc, -5.2 * sc);
    ringA.rotation.set(Math.PI * 0.5 + 0.5, 0.25, 0);
    ringB.rotation.set(Math.PI * 0.5 - 0.5, -0.25, 0);
    ringA.visible = false;
    ringB.visible = false;
    root.add(ringA, ringB);

    return {
      dur,
      tick: (age) => {
        if (age < detonateAt) {
          // Hang & shimmer phase (~0.35s)
          const p = clamp(age / detonateAt, 0, 1);
          const snap = 1 - Math.exp(-p * 16);
          const shimmer = 1 + Math.sin(age * 52) * 0.18 + p * 0.35;
          slashMat.color.setRGB(baseR * shimmer, baseG * shimmer, baseB * shimmer);
          coreMat.color.setRGB(4.6 * shimmer, 4.4 * shimmer, 5.2 * shimmer);
          slashMat.opacity = 0.92;
          coreMat.opacity = 1.0;

          for (let i = 0; i < slashes.length; i++) {
            const sg = slashes[i];
            const jitter = Math.sin(age * 64 + i * 2.2) * 0.04 * p;
            sg.scale.set(sc * lerp(0.18, 1.05, snap), sc * (0.28 + 0.22 * p), sc);
            sg.position.y = (slashDefs[i][1] + jitter) * sc;
          }

          glint.visible = true;
          glint.rotation.z = age * 4.2;
          glint.rotation.y = age * 2.4;
          const gs = sc * lerp(0.35, 1.45, Math.pow(p, 0.65)) * (1 + Math.sin(age * 45) * 0.12);
          glint.scale.setScalar(gs);
          glintMat.opacity = 0.95;
          ringA.visible = false;
          ringB.visible = false;
        } else {
          // Violent flash-white detonation!
          const p = clamp((age - detonateAt) / (dur - detonateAt), 0, 1);
          const ease = 1 - Math.exp(-p * 7.4);
          const flash = p < 0.16 ? 1.0 : Math.exp(-(p - 0.16) * 4.8);
          const fade = Math.pow(1 - p, 1.75);

          // Flash-white burst blending back into HDR tint
          const wr = lerp(baseR * 1.25, 6.6, flash);
          const wg = lerp(baseG * 1.25, 6.4, flash);
          const wb = lerp(baseB * 1.25, 6.8, flash);
          slashMat.color.setRGB(wr, wg, wb);
          coreMat.color.setRGB(6.8 * (0.55 + 0.65 * flash), 6.5 * (0.55 + 0.65 * flash), 7.0 * (0.55 + 0.65 * flash));
          slashMat.opacity = fade * 0.96;
          coreMat.opacity = Math.pow(1 - p, 2.2);

          // Violently widen on detonation, then slice razor-thin
          const widenY = p < 0.22 ? lerp(0.55, 2.9, p / 0.22) : lerp(2.9, 0.08, (p - 0.22) / 0.78);
          for (let i = 0; i < slashes.length; i++) {
            slashes[i].scale.set(sc * (1.05 + ease * 0.55), sc * widenY, sc);
          }

          glint.scale.setScalar(sc * lerp(2.4, 0.2, ease));
          glint.rotation.z += 0.18;
          glintMat.color.setRGB(6.5, 6.4, 6.8);
          glintMat.opacity = Math.pow(1 - p, 2.4);

          ringA.visible = true;
          ringB.visible = true;
          const rs = sc * lerp(0.6, 5.4, ease);
          ringA.scale.setScalar(rs);
          ringB.scale.setScalar(rs * 0.86);
          ringA.rotation.z = p * 3.2;
          ringB.rotation.z = -p * 3.8;
          ringMat.color.setRGB(wr * 0.95, wg * 0.95, wb * 0.95);
          ringMat.opacity = fade * 0.92;
        }
      },
    };
  }

  // ============================================================================
  // 2. Reaper Scythe Vortex / Soul Guillotine / Shrapnel Spiral
  // ============================================================================
  private buildScytheEffect(
    root: THREE.Group,
    mats: THREE.Material[],
    kind: string,
    dx: number,
    dy: number,
    dz: number,
    yaw: number,
    sc: number,
    cr: number,
    cg: number,
    cb: number,
  ): { dur: number; tick: (age: number, dt: number, u: number) => void } {
    const dur = 1.15;
    const isGuillotine = kind === 'soul_guillotine';
    const isShrapnel = kind === 'shrapnel_spiral';

    const bladeMat = this.makeHdrMat(mats, cr * 3.2 + 0.4, cg * 3.0 + 0.3, cb * 3.4 + 0.4, { vertexColors: true });
    const coreMat = this.makeHdrMat(mats, 5.2, 4.6, 5.6, { vertexColors: true });
    const spiralMat = this.makeHdrMat(mats, cr * 2.5 + 0.3, cg * 2.5 + 0.3, cb * 2.9 + 0.4, { vertexColors: true });
    const flareMat = this.makeHdrMat(mats, cr * 4.2 + 1.0, cg * 3.6 + 0.8, cb * 4.2 + 1.0);

    const carrier = new THREE.Group();
    carrier.name = 'scytheCarrier';
    carrier.position.set(0, 1.35 * sc, 0);
    root.add(carrier);

    // Giant fast-spinning twin-crescent 3D scythe-blade ring
    const rotor = new THREE.Group();
    rotor.name = 'scytheRotor';
    rotor.rotation.set(isGuillotine ? 0.22 : 0.14, yaw, isGuillotine ? 0.16 : 0.08);
    for (let k = 0; k < 2; k++) {
      const bladeWrap = new THREE.Group();
      bladeWrap.rotation.y = k * Math.PI;
      const outer = new THREE.Mesh(this.geos.crescentOuter, bladeMat);
      const core = new THREE.Mesh(this.geos.crescentCore, coreMat);
      core.position.y = 0.03;
      bladeWrap.add(outer, core);
      rotor.add(bladeWrap);
    }

    // Trailing additive spiral halo + inner energy torus
    const spiral = new THREE.Mesh(this.geos.spiralHalo, spiralMat);
    spiral.name = 'scytheSpiralHalo';
    const innerRing = new THREE.Mesh(this.geos.thinTorus, flareMat);
    innerRing.rotation.x = Math.PI * 0.5;
    innerRing.scale.setScalar(1.35);
    rotor.add(spiral, innerRing);
    carrier.add(rotor);

    // Orbiting shrapnel/spore shards or vertical guillotine execution blade
    const shards: THREE.Mesh[] = [];
    const shardCount = isShrapnel ? 8 : 6;
    for (let k = 0; k < shardCount; k++) {
      const sh = new THREE.Mesh(this.geos.octaShard, flareMat);
      sh.scale.set(0.7, 1.65, 0.7);
      carrier.add(sh);
      shards.push(sh);
    }

    const flareRing = new THREE.Mesh(this.geos.unitTorus, flareMat);
    flareRing.rotation.x = Math.PI * 0.5;
    flareRing.visible = false;
    carrier.add(flareRing);

    const travelDist = (isGuillotine ? 7.5 : 10.5) * sc;

    return {
      dur,
      tick: (age, dt, u) => {
        // Boomerang travel curve: shoots forward to apex at u = 0.52, flares, then whips back
        const distK = u < 0.52
          ? Math.sin((u / 0.52) * Math.PI * 0.5)
          : Math.cos(((u - 0.52) / 0.48) * Math.PI * 0.5);
        const dist = distK * travelDist;
        carrier.position.set(dx * dist, 1.35 * sc + dy * dist * 0.5, dz * dist);

        // Blistering rotor spin
        rotor.rotation.y += dt * (isGuillotine ? 20.0 : 25.0);
        spiral.rotation.y -= dt * 11.0;

        // Apex execution / return flare around u = 0.48..0.78
        const flareAmt = smoothstep(0.42, 0.56, u) * (1 - smoothstep(0.62, 0.92, u));
        const inFade = smoothstep(0, 0.08, u);
        const outFade = 1 - smoothstep(0.76, 1.0, u);
        const alpha = inFade * outFade;

        const rotorScale = sc * (0.95 + 0.55 * flareAmt) * (0.85 + 0.25 * Math.sin(u * Math.PI));
        rotor.scale.setScalar(rotorScale);

        const boost = 1 + flareAmt * 1.15;
        bladeMat.color.setRGB((cr * 3.2 + 0.4) * boost, (cg * 3.0 + 0.3) * boost, (cb * 3.4 + 0.4) * boost);
        coreMat.color.setRGB(5.2 * boost, 4.8 * boost, 5.6 * boost);
        bladeMat.opacity = alpha * 0.94;
        coreMat.opacity = alpha;
        spiralMat.opacity = alpha * 0.82;

        // Orbiting spiral shards widen on flare
        const shardRad = sc * lerp(1.65, 3.65, flareAmt);
        for (let k = 0; k < shards.length; k++) {
          const ang = age * 9.5 + (k / shards.length) * Math.PI * 2;
          const sh = shards[k];
          sh.position.set(Math.cos(ang) * shardRad, Math.sin(age * 7 + k) * 0.45 * sc, Math.sin(ang) * shardRad);
          sh.rotation.set(age * 8 + k, -ang, age * 6);
        }

        if (flareAmt > 0.02) {
          flareRing.visible = true;
          flareRing.scale.setScalar(sc * lerp(1.2, 4.8, smoothstep(0.45, 0.85, u)));
          flareMat.opacity = flareAmt * 0.95;
        } else {
          flareRing.visible = false;
          flareMat.opacity = alpha * 0.78;
        }
      },
    };
  }

  // ============================================================================
  // 3A. Prism Rail-Beam (`prism_rail`)
  // ============================================================================
  private buildPrismRailEffect(
    root: THREE.Group,
    mats: THREE.Material[],
    dir: THREE.Vector3,
    sc: number,
    cr: number,
    cg: number,
    cb: number,
  ): { dur: number; tick: (age: number, dt: number, u: number) => void } {
    const dur = 0.95;
    const beamLen = 20 * sc;

    // Orient root local -Z along full 3D aim direction
    this.setQuatFromNegZ(this.tmpQuat, dir);
    root.quaternion.copy(this.tmpQuat);

    const coreMat = this.makeHdrMat(mats, 5.8, 5.9, 6.5);
    const sheathMat = this.makeHdrMat(mats, cr * 3.1 + 0.5, cg * 3.1 + 0.5, cb * 3.8 + 0.8);
    const ringMat = this.makeHdrMat(mats, cr * 4.0 + 0.8, cg * 4.2 + 0.8, cb * 4.8 + 1.0);
    const sideMatL = this.makeHdrMat(mats, 1.5, 4.6, 5.8);
    const sideMatR = this.makeHdrMat(mats, 5.2, 1.6, 5.4);
    const glintMat = this.makeHdrMat(mats, 6.0, 5.8, 6.5, { vertexColors: true });

    // Blazing 20-block cylindrical HDR core beam + outer translucent prism sheath
    const coreBeam = new THREE.Mesh(this.geos.beamCylZ, coreMat);
    coreBeam.name = 'railCoreBeam';
    const sheathBeam = new THREE.Mesh(this.geos.prismCylZ, sheathMat);
    sheathBeam.name = 'railPrismSheath';
    root.add(coreBeam, sheathBeam);

    // 4 expanding energy shock-rings along the 20-block beam axis
    const shockRings: THREE.Mesh[] = [];
    const ringDists = [2.4, 6.8, 11.8, 16.8];
    for (let i = 0; i < 4; i++) {
      const r = new THREE.Mesh(this.geos.unitTorus, ringMat);
      r.name = `railShockRing${i}`;
      r.position.set(0, 0, -ringDists[i] * sc);
      root.add(r);
      shockRings.push(r);
    }

    // 2 angled refracted prismatic side-beams splitting off at +-14 degrees
    const sideL = new THREE.Mesh(this.geos.beamCylZ, sideMatL);
    sideL.name = 'railRefractBeamL';
    sideL.position.set(0, 0, -1.6 * sc);
    sideL.rotation.set(0.06, 0.24, 0);

    const sideR = new THREE.Mesh(this.geos.beamCylZ, sideMatR);
    sideR.name = 'railRefractBeamR';
    sideR.position.set(0, 0, -1.6 * sc);
    sideR.rotation.set(-0.06, -0.24, 0);
    root.add(sideL, sideR);

    // Muzzle prism glint star
    const muzzleStar = new THREE.Mesh(this.geos.glintStar, glintMat);
    muzzleStar.position.set(0, 0, -0.4 * sc);
    root.add(muzzleStar);

    return {
      dur,
      tick: (age, dt, u) => {
        const punch = 1 - Math.exp(-u * 18);
        const fade = u < 0.14 ? 1 : Math.pow(1 - (u - 0.14) / 0.86, 1.75);
        const flash = 1 + Math.exp(-u * 10) * 0.9;

        const coreRad = sc * lerp(0.42, 0.08, smoothstep(0.18, 1.0, u)) * (0.92 + 0.08 * Math.sin(age * 48));
        const sheathRad = sc * lerp(0.95, 0.22, smoothstep(0.22, 1.0, u));
        coreBeam.scale.set(coreRad, coreRad, beamLen * punch);
        sheathBeam.scale.set(sheathRad, sheathRad, beamLen * punch);
        sheathBeam.rotation.z += dt * 7.5;

        const sideLen = beamLen * 0.72 * smoothstep(0.04, 0.24, u);
        const sideRad = sc * lerp(0.24, 0.04, smoothstep(0.2, 1.0, u));
        sideL.scale.set(sideRad, sideRad, Math.max(0.01, sideLen));
        sideR.scale.set(sideRad, sideRad, Math.max(0.01, sideLen));

        coreMat.color.setRGB(5.8 * flash, 5.9 * flash, 6.5 * flash);
        coreMat.opacity = fade;
        sheathMat.opacity = fade * 0.62;
        sideMatL.opacity = fade * 0.78;
        sideMatR.opacity = fade * 0.78;
        ringMat.opacity = fade * 0.92;
        glintMat.opacity = Math.pow(1 - u, 2.0);
        muzzleStar.rotation.z += dt * 9.0;
        muzzleStar.scale.setScalar(sc * lerp(1.6, 0.25, u));

        for (let i = 0; i < shockRings.length; i++) {
          const delay = i * 0.055;
          const ru = clamp((u - delay) / (1 - delay), 0, 1);
          const rease = 1 - Math.exp(-ru * 8.5);
          const sr = shockRings[i];
          sr.visible = ru > 0;
          sr.scale.setScalar(sc * lerp(0.35, 3.1 + i * 0.25, rease));
          sr.rotation.z = age * (i % 2 === 0 ? 5.0 : -5.0);
        }
      },
    };
  }

  // ============================================================================
  // 3B. Tempest Rail-Spear (`tempest_spear`)
  // ============================================================================
  private buildTempestSpearEffect(
    root: THREE.Group,
    mats: THREE.Material[],
    sc: number,
    cr: number,
    cg: number,
    cb: number,
  ): { dur: number; tick: (age: number, dt: number, u: number) => void } {
    const dur = 1.05;
    const skyH = 24 * sc;

    const coreMat = this.makeHdrMat(mats, 5.2, 6.0, 6.8);
    const boltMat = this.makeHdrMat(mats, lerp(cr * 3.5, 1.8, 0.5), lerp(cg * 4.5, 4.8, 0.5), lerp(cb * 5.2, 6.4, 0.5), {
      vertexColors: true,
    });
    const ringMat = this.makeHdrMat(mats, 2.2, 4.8, 6.2);

    // Vertical sky-to-ground blazing lightning spear core
    const spearCore = new THREE.Mesh(this.geos.unitCylY, coreMat);
    spearCore.name = 'tempestSkySpear';
    root.add(spearCore);

    // Outer helical jagged lightning bolts wrapping the spear
    const boltA = new THREE.Mesh(this.geos.lightningBolt, boltMat);
    const boltB = new THREE.Mesh(this.geos.lightningBolt, boltMat);
    boltB.rotation.y = Math.PI;
    root.add(boltA, boltB);

    // Impact star glint at ground zero
    const impactStar = new THREE.Mesh(this.geos.glintStar, boltMat);
    impactStar.position.y = 0.6 * sc;
    root.add(impactStar);

    // 3 crackling ground storm shock-rings
    const stormRings: THREE.Mesh[] = [];
    for (let i = 0; i < 3; i++) {
      const r = new THREE.Mesh(i === 1 ? this.geos.thickTorus : this.geos.unitTorus, ringMat);
      r.name = `tempestStormRing${i}`;
      r.rotation.set(Math.PI * 0.5 + (i - 1) * 0.14, i * 0.5, 0);
      r.position.y = (0.16 + i * 0.35) * sc;
      root.add(r);
      stormRings.push(r);
    }

    return {
      dur,
      tick: (age, dt, u) => {
        // Sky-to-ground plunge finishes rapidly in first 16% of duration
        const plunge = smoothstep(0, 0.16, u);
        const impactU = clamp((u - 0.12) / 0.88, 0, 1);
        const flicker = 0.72 + 0.48 * Math.abs(Math.sin(age * 68));
        const fade = Math.pow(1 - impactU, 1.55);

        const shaftRad = sc * lerp(0.58, 0.1, impactU) * (0.85 + 0.3 * flicker);
        spearCore.position.y = lerp(skyH * 0.7, 0, plunge);
        spearCore.scale.set(shaftRad, skyH * lerp(0.45, 1.0, plunge), shaftRad);

        boltA.scale.set(sc * 1.4, skyH, sc * 1.4);
        boltB.scale.set(sc * 1.85, skyH, sc * 1.85);
        boltA.rotation.y += dt * 16;
        boltB.rotation.y -= dt * 19;

        coreMat.color.setRGB(5.2 * flicker, 6.0 * flicker, 6.8 * flicker);
        coreMat.opacity = fade;
        boltMat.opacity = fade * 0.94;
        ringMat.opacity = Math.pow(1 - impactU, 1.4) * 0.95;

        impactStar.visible = u >= 0.1;
        impactStar.scale.setScalar(sc * lerp(2.2, 0.3, impactU) * flicker);
        impactStar.rotation.y += dt * 12;

        for (let i = 0; i < stormRings.length; i++) {
          const r = stormRings[i];
          const ru = clamp((impactU - i * 0.08) / (1 - i * 0.08), 0, 1);
          const rease = 1 - Math.exp(-ru * 7.2);
          r.visible = ru > 0;
          r.scale.setScalar(sc * lerp(0.45, 5.8 + i * 1.1, rease));
          r.rotation.z += dt * (i % 2 === 0 ? 5.5 : -6.2);
        }
      },
    };
  }

  // ============================================================================
  // 4. Constellation Sigil Array (`constellation`, `arrow_rain`, `comet_barrage`)
  // ============================================================================
  private buildConstellationEffect(
    root: THREE.Group,
    mats: THREE.Material[],
    kind: string,
    sc: number,
    cr: number,
    cg: number,
    cb: number,
  ): { dur: number; tick: (age: number, dt: number, u: number) => void } {
    const dur = 1.45;
    const isComet = kind === 'comet_barrage';
    const isArrows = kind === 'arrow_rain';
    const sigilHeight = 6.5 * sc;

    const ringOuterMat = this.makeHdrMat(mats, cr * 3.4 + 0.5, cg * 3.6 + 0.6, cb * 4.6 + 0.8);
    const ringInnerMat = this.makeHdrMat(mats, 4.8, 3.8, 1.5);
    const beamOuterMat = this.makeHdrMat(mats, cr * 3.2 + 0.4, cg * 3.4 + 0.5, cb * 4.4 + 0.8, { vertexColors: true });
    const beamCoreMat = this.makeHdrMat(mats, 5.2, 5.4, 6.2, { vertexColors: true });

    // Elevated rotating 3D glowing double-ring + star-polygon sigil hovering 6.5 blocks above target
    const sigilGroup = new THREE.Group();
    sigilGroup.name = 'constellationSigil';
    sigilGroup.position.set(0, sigilHeight, 0);

    const outerRing = new THREE.Mesh(this.geos.unitTorus, ringOuterMat);
    outerRing.rotation.x = Math.PI * 0.5;
    outerRing.scale.setScalar(4.6 * sc);

    const innerRing = new THREE.Mesh(this.geos.thinTorus, ringInnerMat);
    innerRing.rotation.x = Math.PI * 0.5;
    innerRing.scale.setScalar(3.15 * sc);

    const starPoly = new THREE.Mesh(this.geos.starPoly, ringInnerMat);
    starPoly.scale.setScalar(sc);

    const centerGem = new THREE.Mesh(this.geos.octaShard, beamCoreMat);
    centerGem.scale.setScalar(1.35 * sc);

    sigilGroup.add(outerRing, innerRing, starPoly, centerGem);
    root.add(sigilGroup);

    // 6 blazing vertical HDR orbital beams / comet streaks dropping to ground with impact rings
    const beamCount = 6;
    interface OrbitalDrop {
      beam: THREE.Group;
      impactRing: THREE.Mesh;
      impactMat: THREE.MeshBasicMaterial;
      ox: number;
      oz: number;
      delay: number;
      fallDur: number;
      impactDur: number;
    }
    const drops: OrbitalDrop[] = [];
    for (let k = 0; k < beamCount; k++) {
      const frac = (k + 0.45) / beamCount;
      const rad = Math.sqrt(frac) * 3.9 * sc;
      const ang = k * GOLDEN_ANGLE;
      const ox = Math.cos(ang) * rad;
      const oz = Math.sin(ang) * rad;

      const bg = new THREE.Group();
      bg.name = `constellationBeam${k}`;
      bg.visible = false;
      const outer = new THREE.Mesh(this.geos.lanceOuter, beamOuterMat);
      const core = new THREE.Mesh(this.geos.lanceCore, beamCoreMat);
      if (isComet) {
        const cometHead = new THREE.Mesh(this.geos.octaShard, beamCoreMat);
        cometHead.scale.setScalar(1.3);
        bg.add(cometHead);
      }
      bg.add(outer, core);
      if (isArrows) {
        bg.rotation.z = 0.08 * (k % 2 === 0 ? 1 : -1);
      }
      root.add(bg);

      const impactMat = this.makeHdrMat(mats, cr * 3.8 + 0.8, cg * 3.8 + 0.8, cb * 4.6 + 0.9, { opacity: 0 });
      const impactRing = new THREE.Mesh(this.geos.unitTorus, impactMat);
      impactRing.rotation.x = Math.PI * 0.5;
      impactRing.position.set(ox, 0.14, oz);
      impactRing.visible = false;
      root.add(impactRing);

      drops.push({
        beam: bg,
        impactRing,
        impactMat,
        ox,
        oz,
        delay: 0.08 + k * 0.11,
        fallDur: isArrows ? 0.2 : 0.26,
        impactDur: 0.46,
      });
    }

    return {
      dur,
      tick: (age, dt, u) => {
        const sigilIn = smoothstep(0, 0.12, u);
        const sigilOut = 1 - smoothstep(0.76, 1.0, u);
        const sigilAlpha = sigilIn * sigilOut;
        const sigilPop = lerp(0.4, 1.0, 1 - Math.exp(-age * 12));

        sigilGroup.scale.setScalar(sigilPop);
        outerRing.rotation.z += dt * 1.4;
        innerRing.rotation.z -= dt * 2.3;
        starPoly.rotation.y += dt * 1.25;
        centerGem.rotation.y -= dt * 3.8;
        centerGem.rotation.x += dt * 2.1;

        ringOuterMat.opacity = sigilAlpha * 0.94;
        ringInnerMat.opacity = sigilAlpha * 0.92;
        beamOuterMat.opacity = sigilOut * 0.95;
        beamCoreMat.opacity = sigilOut;

        for (let k = 0; k < drops.length; k++) {
          const d = drops[k];
          const lt = age - d.delay;
          if (lt < 0) {
            d.beam.visible = false;
            d.impactRing.visible = false;
            continue;
          }

          if (lt <= d.fallDur) {
            const fu = lt / d.fallDur;
            const dropY = lerp(sigilHeight, 0, fu * fu);
            d.beam.visible = true;
            d.beam.position.set(d.ox, dropY, d.oz);
            d.beam.scale.set(sc * (isComet ? 1.4 : 1.0), sc * (0.85 + fu * 0.35), sc * (isComet ? 1.4 : 1.0));
          } else if (lt <= d.fallDur + 0.12) {
            const embed = 1 - (lt - d.fallDur) / 0.12;
            d.beam.visible = true;
            d.beam.position.set(d.ox, 0, d.oz);
            d.beam.scale.set(sc * (1 + (1 - embed) * 0.8), sc * Math.max(0.15, embed), sc * (1 + (1 - embed) * 0.8));
          } else {
            d.beam.visible = false;
          }

          const it = lt - d.fallDur;
          if (it >= 0 && it < d.impactDur) {
            const iu = it / d.impactDur;
            const iease = 1 - Math.exp(-iu * 6.8);
            d.impactRing.visible = true;
            d.impactRing.scale.setScalar(sc * lerp(0.35, isComet ? 3.2 : 2.35, iease));
            d.impactMat.opacity = Math.pow(1 - iu, 1.55) * 0.94;
          } else {
            d.impactRing.visible = false;
            d.impactMat.opacity = 0;
          }
        }
      },
    };
  }

  // ============================================================================
  // 5. Crescent Sundering (`crescent_sunder`)
  // ============================================================================
  private buildCrescentSunderEffect(
    root: THREE.Group,
    mats: THREE.Material[],
    yaw: number,
    sc: number,
    cr: number,
    cg: number,
    cb: number,
  ): { dur: number; tick: (age: number, dt: number, u: number) => void } {
    const dur = 1.1;
    const travelBlocks = 16 * sc;
    root.rotation.y = yaw;

    const waveMat = this.makeHdrMat(mats, cr * 3.5 + 0.5, cg * 3.1 + 0.4, cb * 4.0 + 0.7, { vertexColors: true });
    const coreMat = this.makeHdrMat(mats, 5.6, 5.0, 6.2, { vertexColors: true });
    const fissureMat = this.makeHdrMat(mats, cr * 3.8 + 0.6, cg * 2.8 + 0.4, cb * 4.2 + 0.7, { vertexColors: true });
    const fissureCoreMat = this.makeHdrMat(mats, 6.0, 5.2, 6.4, { vertexColors: true });

    // Colossal vertical curved HDR cleft-moon wave traveling forward 16 blocks
    const waveGroup = new THREE.Group();
    waveGroup.name = 'crescentSunderWave';
    waveGroup.position.set(0, 2.55 * sc, 0);

    const waveOuter = new THREE.Mesh(this.geos.vertWaveOuter, waveMat);
    const waveCore = new THREE.Mesh(this.geos.vertWaveCore, coreMat);
    waveCore.position.z = -0.18;

    // Twin flanking energy wing arcs
    const wingL = new THREE.Mesh(this.geos.slashOuter, waveMat);
    wingL.position.set(-0.65, 0, 0.8);
    wingL.rotation.set(0, Math.PI * 0.5 - 0.22, Math.PI * 0.5);
    wingL.scale.set(0.65, 0.75, 0.65);

    const wingR = new THREE.Mesh(this.geos.slashOuter, waveMat);
    wingR.position.set(0.65, 0, 0.8);
    wingR.rotation.set(0, Math.PI * 0.5 + 0.22, Math.PI * 0.5);
    wingR.scale.set(0.65, 0.75, 0.65);

    waveGroup.add(waveOuter, waveCore, wingL, wingR);
    root.add(waveGroup);

    // Glowing ground rift fissure ribbon pulsing underneath the carved path
    const fissureGroup = new THREE.Group();
    fissureGroup.name = 'crescentGroundRift';
    fissureGroup.position.set(0, 0.12, 0);
    const fissureOuter = new THREE.Mesh(this.geos.fissureOuter, fissureMat);
    const fissureCore = new THREE.Mesh(this.geos.fissureCore, fissureCoreMat);
    fissureCore.position.y = 0.03;
    fissureGroup.add(fissureOuter, fissureCore);
    root.add(fissureGroup);

    return {
      dur,
      tick: (age, _dt, u) => {
        const travelEase = 1 - Math.pow(1 - u, 1.85);
        const dist = travelEase * travelBlocks;

        waveGroup.position.set(0, (2.55 + Math.sin(u * Math.PI) * 0.35) * sc, -dist);
        const grow = lerp(0.55, 1.32, smoothstep(0, 0.22, u)) * lerp(1.0, 0.72, smoothstep(0.75, 1.0, u));
        waveGroup.scale.set(sc * grow, sc * grow, sc * (0.9 + 0.35 * smoothstep(0, 0.3, u)));

        const waveFade = smoothstep(0, 0.08, u) * Math.pow(1 - smoothstep(0.68, 1.0, u), 1.4);
        waveMat.opacity = waveFade * 0.96;
        coreMat.opacity = waveFade;

        // Ground rift elongates behind the wave and pulses intensely
        const pulse = 0.82 + 0.26 * Math.sin(age * 28);
        fissureGroup.scale.set(sc * (0.85 + 0.3 * pulse), 1, Math.max(0.25, dist));
        const riftFade = smoothstep(0, 0.06, u) * Math.pow(1 - smoothstep(0.58, 1.0, u), 1.5);
        fissureMat.opacity = riftFade * 0.9 * pulse;
        fissureCoreMat.opacity = riftFade * pulse;
      },
    };
  }

  // ============================================================================
  // 6. Tectonic Shatter / Briar Eruption / Root Snare
  // ============================================================================
  private buildEruptionEffect(
    root: THREE.Group,
    mats: THREE.Material[],
    kind: string,
    yaw: number,
    sc: number,
    cr: number,
    cg: number,
    cb: number,
  ): { dur: number; tick: (age: number, dt: number, u: number) => void } {
    const dur = 1.18;
    const isRoot = kind === 'root_snare';
    const isBriar = kind === 'briar_eruption';
    root.rotation.y = yaw;

    const ringMat = this.makeHdrMat(mats, cr * 3.6 + 0.5, cg * 3.4 + 0.4, cb * 3.2 + 0.4);
    const spireMat = this.makeHdrMat(mats, cr * 3.0 + 0.4, cg * 3.0 + 0.4, cb * 2.8 + 0.3, { vertexColors: true });
    const discMat = this.makeHdrMat(mats, cr * 2.6 + 0.3, cg * 2.6 + 0.3, cb * 2.4 + 0.3);

    // 3 expanding concentric HDR shockwave toruses
    const rings: THREE.Mesh[] = [];
    for (let i = 0; i < 3; i++) {
      const r = new THREE.Mesh(i === 0 ? this.geos.thickTorus : this.geos.unitTorus, ringMat);
      r.name = `eruptionShockRing${i}`;
      r.rotation.x = Math.PI * 0.5;
      r.position.y = (0.14 + i * 0.08) * sc;
      root.add(r);
      rings.push(r);
    }

    // Glowing ground core ring
    const groundDisc = new THREE.Mesh(this.geos.unitRingDisc, discMat);
    groundDisc.rotation.x = -Math.PI * 0.5;
    groundDisc.position.y = 0.09;
    root.add(groundDisc);

    // 8 rising jagged 3D pyramid/thorn spires erupting upward out of the ground
    const spireCount = 8;
    const spires: { mesh: THREE.Mesh; delay: number; maxH: number; maxW: number }[] = [];
    for (let k = 0; k < spireCount; k++) {
      const a = (k / spireCount) * Math.PI * 2 + (isBriar ? 0.25 : 0);
      const rad = (isRoot ? 2.45 : isBriar ? 2.2 + (k % 2) * 1.25 : 1.9 + (k % 2) * 1.65) * sc;
      const m = new THREE.Mesh(this.geos.spire, spireMat);
      m.name = `eruptionSpire${k}`;
      m.position.set(Math.cos(a) * rad, 0, Math.sin(a) * rad);
      // Root snare leans inward like a thorny cage; tectonic/briar erupt outward dramatically
      const tilt = isRoot ? -0.32 : isBriar ? 0.36 : 0.28;
      m.rotation.set(Math.sin(a) * tilt, -a, -Math.cos(a) * tilt);
      root.add(m);
      spires.push({
        mesh: m,
        delay: (k % 2) * 0.07 + (k / spireCount) * 0.08,
        maxH: sc * (isBriar ? 1.25 : isRoot ? 1.35 : 1.05 + (k % 3) * 0.22),
        maxW: sc * (isRoot ? 0.72 : isBriar ? 0.85 : 1.25),
      });
    }

    // Optional waist-level binding rune torus for root_snare
    let cageRing: THREE.Mesh | null = null;
    if (isRoot) {
      cageRing = new THREE.Mesh(this.geos.thinTorus, ringMat);
      cageRing.rotation.x = Math.PI * 0.5;
      cageRing.position.y = 1.25 * sc;
      root.add(cageRing);
    }

    return {
      dur,
      tick: (_age, dt, u) => {
        const fade = Math.pow(1 - smoothstep(0.55, 1.0, u), 1.5);
        ringMat.opacity = Math.pow(1 - u, 1.35) * 0.95;
        spireMat.opacity = fade * 0.94;
        discMat.opacity = Math.pow(1 - u, 1.6) * 0.72;

        groundDisc.scale.setScalar(sc * lerp(0.5, 4.4, 1 - Math.exp(-u * 6.5)));
        groundDisc.rotation.z += dt * 1.8;

        for (let i = 0; i < rings.length; i++) {
          const ru = clamp((u - i * 0.08) / (1 - i * 0.08), 0, 1);
          const rease = 1 - Math.exp(-ru * 6.8);
          const r = rings[i];
          r.visible = ru > 0;
          r.scale.setScalar(sc * lerp(0.45, 6.2 - i * 0.75, rease));
        }

        for (let k = 0; k < spires.length; k++) {
          const sp = spires[k];
          const su = clamp((u - sp.delay) / (1 - sp.delay), 0, 1);
          const erupt = 1 - Math.exp(-su * 14);
          const sink = smoothstep(0.68, 1.0, su);
          const hScale = lerp(0.05, sp.maxH, erupt) * lerp(1.0, 0.22, sink);
          sp.mesh.visible = su > 0;
          sp.mesh.scale.set(sp.maxW, Math.max(0.04, hScale), sp.maxW);
        }

        if (cageRing) {
          cageRing.scale.setScalar(sc * lerp(3.1, 2.35, 1 - Math.exp(-u * 8)));
          cageRing.rotation.z += dt * 3.4;
        }
      },
    };
  }

  // ============================================================================
  // 7A. Solar Whirlwind (`solar_whirl`)
  // ============================================================================
  private buildSolarWhirlEffect(
    root: THREE.Group,
    mats: THREE.Material[],
    sc: number,
    cr: number,
    cg: number,
    cb: number,
  ): { dur: number; tick: (age: number, dt: number, u: number) => void } {
    const dur = 1.05;
    const flameMat = this.makeHdrMat(mats, lerp(cr * 4.2, 5.4, 0.5), lerp(cg * 2.8, 2.6, 0.5), lerp(cb * 1.4, 0.7, 0.5), {
      vertexColors: true,
    });
    const coreRingMat = this.makeHdrMat(mats, 6.0, 4.2, 1.4);
    const crescentMat = this.makeHdrMat(mats, 5.6, 2.8, 0.85, { vertexColors: true });

    const whirlGroup = new THREE.Group();
    whirlGroup.name = 'solarWhirlGroup';
    root.add(whirlGroup);

    const flameLow = new THREE.Mesh(this.geos.flameRing, flameMat);
    flameLow.position.y = 0.28 * sc;
    const flameHigh = new THREE.Mesh(this.geos.flameRing, flameMat);
    flameHigh.position.y = 1.18 * sc;
    flameHigh.rotation.y = Math.PI * 0.5;
    flameHigh.scale.set(0.84, 1.12, 0.84);

    const ringA = new THREE.Mesh(this.geos.thickTorus, coreRingMat);
    ringA.rotation.set(Math.PI * 0.5 + 0.16, 0, 0);
    ringA.position.y = 0.9 * sc;

    const ringB = new THREE.Mesh(this.geos.thinTorus, coreRingMat);
    ringB.rotation.set(Math.PI * 0.5 - 0.18, 0, 0);
    ringB.position.y = 1.65 * sc;

    const outerArc = new THREE.Mesh(this.geos.crescentOuter, crescentMat);
    outerArc.position.y = 1.15 * sc;

    whirlGroup.add(flameLow, flameHigh, ringA, ringB, outerArc);

    return {
      dur,
      tick: (age, dt, u) => {
        const inA = smoothstep(0, 0.1, u);
        const outA = 1 - smoothstep(0.68, 1.0, u);
        const alpha = inA * outA;
        const exp = lerp(0.55, 1.45, 1 - Math.exp(-u * 6.5));

        flameLow.rotation.y += dt * 13.5;
        flameHigh.rotation.y -= dt * 16.0;
        outerArc.rotation.y += dt * 21.0;
        ringA.rotation.z += dt * 11.0;
        ringB.rotation.z -= dt * 14.0;

        whirlGroup.scale.set(sc * exp, sc * (0.9 + 0.35 * Math.sin(u * Math.PI)), sc * exp);
        ringA.scale.setScalar(2.45 + 0.25 * Math.sin(age * 24));
        ringB.scale.setScalar(1.95 + 0.2 * Math.cos(age * 26));
        outerArc.scale.setScalar(1.38);

        flameMat.opacity = alpha * 0.94;
        coreRingMat.opacity = alpha * 0.96;
        crescentMat.opacity = alpha * 0.9;
      },
    };
  }

  // ============================================================================
  // 7B. Meteor Joust (`meteor_joust`)
  // ============================================================================
  private buildMeteorJoustEffect(
    root: THREE.Group,
    mats: THREE.Material[],
    dir: THREE.Vector3,
    sc: number,
    cr: number,
    cg: number,
    cb: number,
  ): { dur: number; tick: (age: number, dt: number, u: number) => void } {
    const dur = 0.92;
    this.setQuatFromNegZ(this.tmpQuat, dir);
    root.quaternion.copy(this.tmpQuat);

    const coneMat = this.makeHdrMat(mats, lerp(cr * 4.0, 5.4, 0.45), lerp(cg * 2.8, 2.5, 0.45), lerp(cb * 1.6, 0.8, 0.45));
    const coreMat = this.makeHdrMat(mats, 6.2, 5.1, 2.2);
    const ringMat = this.makeHdrMat(mats, 5.4, 3.2, 1.1);

    const lance = new THREE.Group();
    lance.name = 'meteorJoustLance';
    lance.position.set(0, 1.25 * sc, 0);

    // Forward lance energy cone + white-hot inner spear needle
    const outerCone = new THREE.Mesh(this.geos.lanceConeZ, coneMat);
    outerCone.scale.set(1.45 * sc, 1.45 * sc, 5.8 * sc);
    const innerCone = new THREE.Mesh(this.geos.lanceConeZ, coreMat);
    innerCone.scale.set(0.65 * sc, 0.65 * sc, 6.6 * sc);

    // 4 blazing aerodynamic lance fins
    for (let k = 0; k < 4; k++) {
      const fin = new THREE.Mesh(this.geos.slashCore, coreMat);
      fin.rotation.set(0, Math.PI * 0.5, (k * Math.PI) / 2);
      fin.position.set(0, 0, -2.2 * sc);
      fin.scale.set(0.62 * sc, 1.4 * sc, 0.62 * sc);
      lance.add(fin);
    }
    lance.add(outerCone, innerCone);
    root.add(lance);

    // 3 trailing Mach shock-rings along the lunge path
    const machRings: THREE.Mesh[] = [];
    for (let i = 0; i < 3; i++) {
      const r = new THREE.Mesh(this.geos.unitTorus, ringMat);
      r.position.set(0, 1.25 * sc, -(1.5 + i * 3.1) * sc);
      r.visible = false;
      root.add(r);
      machRings.push(r);
    }

    return {
      dur,
      tick: (_age, dt, u) => {
        const surge = 1 - Math.pow(1 - u, 2.2);
        const fade = smoothstep(0, 0.08, u) * Math.pow(1 - smoothstep(0.55, 1.0, u), 1.6);

        lance.position.z = -surge * 9.5 * sc;
        lance.rotation.z += dt * 11.5;
        lance.scale.setScalar(lerp(0.8, 1.22, smoothstep(0, 0.25, u)));

        coneMat.opacity = fade * 0.85;
        coreMat.opacity = fade;
        ringMat.opacity = fade * 0.94;

        for (let i = 0; i < machRings.length; i++) {
          const ru = clamp((u - i * 0.1) / (1 - i * 0.1), 0, 1);
          const mr = machRings[i];
          mr.visible = ru > 0;
          mr.scale.setScalar(sc * lerp(0.55, 3.3, 1 - Math.exp(-ru * 7.5)));
          mr.rotation.z -= dt * 6;
        }
      },
    };
  }

  // ============================================================================
  // 7C. Solar Aegis (`solar_aegis`)
  // ============================================================================
  private buildSolarAegisEffect(
    root: THREE.Group,
    mats: THREE.Material[],
    sc: number,
    cr: number,
    cg: number,
    cb: number,
  ): { dur: number; tick: (age: number, dt: number, u: number) => void } {
    const dur = 1.6;
    const plateMat = this.makeHdrMat(mats, lerp(cr * 3.8, 5.2, 0.5), lerp(cg * 3.0, 3.2, 0.5), lerp(cb * 1.5, 0.85, 0.5), {
      vertexColors: true,
    });
    const crestMat = this.makeHdrMat(mats, 6.0, 4.8, 1.9);
    const haloMat = this.makeHdrMat(mats, 4.8, 3.1, 0.95);

    const orbitGroup = new THREE.Group();
    orbitGroup.name = 'solarAegisOrbit';
    orbitGroup.position.set(0, 1.2 * sc, 0);
    root.add(orbitGroup);

    // 4 orbiting molten shield plates around the caster
    const plates: THREE.Group[] = [];
    for (let k = 0; k < 4; k++) {
      const pg = new THREE.Group();
      pg.name = `aegisShieldPlate${k}`;
      const plate = new THREE.Mesh(this.geos.shieldPlate, plateMat);
      const crest = new THREE.Mesh(this.geos.octaShard, crestMat);
      crest.position.z = 0.24;
      crest.scale.set(0.65, 1.25, 0.45);
      pg.add(plate, crest);
      orbitGroup.add(pg);
      plates.push(pg);
    }

    const eqRing = new THREE.Mesh(this.geos.thinTorus, haloMat);
    eqRing.rotation.x = Math.PI * 0.5;
    const crownRing = new THREE.Mesh(this.geos.unitTorus, haloMat);
    crownRing.rotation.x = Math.PI * 0.5;
    crownRing.position.y = 0.85 * sc;
    orbitGroup.add(eqRing, crownRing);

    return {
      dur,
      tick: (age, dt, u) => {
        const inA = smoothstep(0, 0.14, u);
        const outA = 1 - smoothstep(0.75, 1.0, u);
        const alpha = inA * outA;
        const rad = sc * lerp(0.75, 2.05, 1 - Math.exp(-u * 9.0));

        for (let k = 0; k < plates.length; k++) {
          const ang = age * 3.8 + (k * Math.PI) / 2;
          const pg = plates[k];
          pg.position.set(Math.cos(ang) * rad, Math.sin(age * 4.5 + k * 1.57) * 0.18 * sc, Math.sin(ang) * rad);
          pg.rotation.set(0.14, -ang + Math.PI * 0.5, 0);
          pg.scale.setScalar(sc * (0.85 + 0.2 * inA));
        }

        eqRing.scale.setScalar(rad * 1.02);
        crownRing.scale.setScalar(rad * 0.65);
        eqRing.rotation.z += dt * 2.5;
        crownRing.rotation.z -= dt * 3.8;

        plateMat.opacity = alpha * 0.92;
        crestMat.opacity = alpha;
        haloMat.opacity = alpha * 0.86;
      },
    };
  }

  // ============================================================================
  // 8A. Astral Gravity Well / Nova Collapse (`astral_well`, `nova_collapse`)
  // ============================================================================
  private buildGravityWellEffect(
    root: THREE.Group,
    mats: THREE.Material[],
    kind: string,
    sc: number,
    cr: number,
    cg: number,
    cb: number,
  ): { dur: number; tick: (age: number, dt: number, u: number) => void } {
    const isNova = kind === 'nova_collapse';
    const pullDur = isNova ? 1.35 : 2.0;
    const dur = pullDur + 0.48;

    const coreCenter = new THREE.Group();
    coreCenter.name = 'gravityWellCenter';
    coreCenter.position.set(0, 1.65 * sc, 0);
    root.add(coreCenter);

    // Pitch-black void sphere (NormalBlending + depthWrite so it punches an unmistakable black hole!)
    const voidMat = new THREE.MeshBasicMaterial({
      color: 0x000000,
      toneMapped: false,
      depthWrite: true,
    });
    mats.push(voidMat);
    const voidSphere = new THREE.Mesh(this.geos.unitSphere, voidMat);
    voidSphere.name = 'gravityVoidCore';
    coreCenter.add(voidSphere);

    const discMat = this.makeHdrMat(mats, cr * 3.4 + 0.6, cg * 2.0 + 0.3, cb * 4.8 + 0.8);
    const rimMat = this.makeHdrMat(mats, 5.4, 3.8, 5.8);
    const collapseMat = this.makeHdrMat(mats, cr * 3.8 + 0.7, cg * 2.5 + 0.4, cb * 5.0 + 0.9);
    const burstMat = this.makeHdrMat(mats, 6.2, 4.6, 6.4);
    const shockMat = this.makeHdrMat(mats, cr * 4.5 + 1.0, cg * 3.2 + 0.6, cb * 5.5 + 1.2);

    // Accretion disc + photon rim
    const accretionGroup = new THREE.Group();
    accretionGroup.rotation.set(0.28, 0, 0.16);
    const disc = new THREE.Mesh(this.geos.unitRingDisc, discMat);
    disc.rotation.x = Math.PI * 0.5;
    disc.scale.setScalar(3.4 * sc);
    const rim = new THREE.Mesh(this.geos.thickTorus, rimMat);
    rim.rotation.x = Math.PI * 0.5;
    rim.scale.setScalar(1.45 * sc);
    accretionGroup.add(disc, rim);
    coreCenter.add(accretionGroup);

    // 3 tilted counter-rotating HDR accretion/collapse rings that pull inward
    const tilts: ReadonlyArray<readonly [number, number, number]> = [
      [Math.PI * 0.5, 0, 0],
      [Math.PI * 0.28, 0.55, 0.35],
      [-Math.PI * 0.28, -0.48, 0.42],
    ];
    const rings: THREE.Mesh[] = [];
    for (let k = 0; k < 3; k++) {
      const r = new THREE.Mesh(this.geos.unitTorus, collapseMat);
      r.name = `gravityAccretionRing${k}`;
      r.rotation.set(tilts[k][0], tilts[k][1], tilts[k][2]);
      coreCenter.add(r);
      rings.push(r);
    }

    // Implosion supernova burst sphere + outward shockwave torus
    const burstSphere = new THREE.Mesh(this.geos.unitSphere, burstMat);
    const shockTorus = new THREE.Mesh(this.geos.thickTorus, shockMat);
    shockTorus.rotation.x = Math.PI * 0.5;
    burstSphere.visible = false;
    shockTorus.visible = false;
    coreCenter.add(burstSphere, shockTorus);

    return {
      dur,
      tick: (age, dt) => {
        if (age < pullDur) {
          const p = clamp(age / pullDur, 0, 1);
          const grow = 1 - Math.exp(-p * 10);
          const crush = smoothstep(0.82, 1.0, p);

          voidSphere.visible = true;
          voidSphere.scale.setScalar(sc * lerp(1.15 * grow, 0.24, crush) * (1 + Math.sin(age * 16) * 0.04));

          accretionGroup.visible = true;
          accretionGroup.rotation.y += dt * (4.6 + p * 8.5);
          accretionGroup.scale.setScalar(lerp(grow, 0.3, crush));
          discMat.opacity = 0.85 * grow;
          rimMat.opacity = 0.96 * grow;
          collapseMat.opacity = 0.92 * (1 - crush * 0.45);

          // Rings repeatedly & steadily pull inward into the singularity
          for (let k = 0; k < rings.length; k++) {
            const r = rings[k];
            r.visible = true;
            const cycle = (p * 1.45 + k * 0.33) % 1;
            const pull = Math.max(cycle, p);
            const rad = sc * lerp(5.4, 0.55, Math.pow(pull, 1.35));
            r.scale.setScalar(rad);
            r.rotation.z += dt * (k % 2 === 0 ? 4.2 + k : -(4.8 + k));
          }

          burstSphere.visible = false;
          shockTorus.visible = false;
        } else {
          // Violent flash-implode outward detonation!
          const p = clamp((age - pullDur) / (dur - pullDur), 0, 1);
          const ease = 1 - Math.exp(-p * 7.2);
          const fade = Math.pow(1 - p, 1.65);
          const flash = 1 + Math.exp(-p * 9.0) * 1.1;

          voidSphere.visible = false;
          accretionGroup.visible = false;
          for (let k = 0; k < rings.length; k++) rings[k].visible = false;

          burstSphere.visible = true;
          shockTorus.visible = true;
          burstSphere.scale.setScalar(sc * lerp(0.55, 4.8, ease));
          shockTorus.scale.setScalar(sc * lerp(0.85, 7.6, ease));
          shockTorus.rotation.z += dt * 4.0;

          burstMat.color.setRGB(6.2 * flash, 4.8 * flash, 6.5 * flash);
          burstMat.opacity = Math.pow(1 - p, 2.0) * 0.92;
          shockMat.color.setRGB((cr * 4.5 + 1.0) * flash, (cg * 3.4 + 0.7) * flash, (cb * 5.5 + 1.2) * flash);
          shockMat.opacity = fade * 0.96;
        }
      },
    };
  }

  // ============================================================================
  // 8B. Spore Nova (`spore_nova`)
  // ============================================================================
  private buildSporeNovaEffect(
    root: THREE.Group,
    mats: THREE.Material[],
    sc: number,
    cr: number,
    cg: number,
    cb: number,
  ): { dur: number; tick: (age: number, dt: number, u: number) => void } {
    const dur = 1.45;
    const domeMat = this.makeHdrMat(mats, lerp(cr * 2.2, 1.1, 0.45), lerp(cg * 3.8, 4.4, 0.45), lerp(cb * 3.0, 2.8, 0.45));
    const innerDomeMat = this.makeHdrMat(mats, 2.2, 5.2, 3.8);
    const moteMat = this.makeHdrMat(mats, 3.6, 6.0, 4.2);

    // Expanding translucent bioluminescent dome + harmonic inner dome + ground ring
    const outerDome = new THREE.Mesh(this.geos.unitDome, domeMat);
    outerDome.name = 'sporeNovaDome';
    const innerDome = new THREE.Mesh(this.geos.unitDome, innerDomeMat);
    const groundRing = new THREE.Mesh(this.geos.unitTorus, innerDomeMat);
    groundRing.rotation.x = Math.PI * 0.5;
    groundRing.position.y = 0.14;
    root.add(outerDome, innerDome, groundRing);

    // 12 rising bioluminescent healing motes
    const motes: { mesh: THREE.Mesh; ang: number; rad: number; speed: number; phase: number }[] = [];
    for (let k = 0; k < 12; k++) {
      const m = new THREE.Mesh(this.geos.octaShard, moteMat);
      m.name = `sporeMote${k}`;
      root.add(m);
      motes.push({
        mesh: m,
        ang: k * GOLDEN_ANGLE,
        rad: (0.7 + ((k * 37) % 100) / 100 * 3.4) * sc,
        speed: 1.8 + (k % 4) * 0.55,
        phase: k * 0.7,
      });
    }

    return {
      dur,
      tick: (age, dt, u) => {
        const ease = 1 - Math.exp(-u * 5.2);
        const fade = smoothstep(0, 0.12, u) * Math.pow(1 - smoothstep(0.55, 1.0, u), 1.45);
        const r = sc * lerp(0.5, 5.0, ease);

        outerDome.scale.setScalar(r);
        innerDome.scale.setScalar(r * 0.78);
        outerDome.rotation.y += dt * 0.9;
        innerDome.rotation.y -= dt * 1.4;
        groundRing.scale.setScalar(r * 1.03);

        domeMat.opacity = fade * 0.44;
        innerDomeMat.opacity = fade * 0.65;
        moteMat.opacity = fade * 0.96;

        for (let k = 0; k < motes.length; k++) {
          const mt = motes[k];
          const a = mt.ang + age * 1.45;
          const mr = mt.rad * (0.55 + 0.55 * ease);
          const my = (0.25 + age * mt.speed) * sc;
          mt.mesh.position.set(Math.cos(a) * mr, my, Math.sin(a) * mr);
          mt.mesh.rotation.set(age * 3 + mt.phase, age * 4, 0);
          mt.mesh.scale.setScalar(sc * (0.55 + 0.3 * Math.sin(age * 10 + mt.phase)));
        }
      },
    };
  }

  // ============================================================================
  // 9A. Prism Mirage Clone / Mirror Ambush (`prism_clone`, `mirror_ambush`)
  // ============================================================================
  private buildPrismMirageEffect(
    root: THREE.Group,
    mats: THREE.Material[],
    yaw: number,
    sc: number,
    cr: number,
    cg: number,
    cb: number,
  ): { dur: number; tick: (age: number, dt: number, u: number) => void } {
    const dur = 1.15;
    const shatterAt = 0.52;
    root.rotation.y = yaw;

    const cloneMat = this.makeHdrMat(mats, cr * 3.4 + 0.6, cg * 3.6 + 0.7, cb * 4.6 + 0.9, { vertexColors: true });
    const ringMat = this.makeHdrMat(mats, 3.2, 4.8, 6.0);
    const shardMat = this.makeHdrMat(mats, cr * 4.2 + 0.8, cg * 4.4 + 0.9, cb * 5.2 + 1.0);

    // Glowing crystalline silhouette clone
    const silhouette = new THREE.Mesh(this.geos.prismClone, cloneMat);
    silhouette.name = 'prismSilhouetteClone';
    root.add(silhouette);

    const baseRing = new THREE.Mesh(this.geos.thinTorus, ringMat);
    baseRing.rotation.x = Math.PI * 0.5;
    baseRing.position.y = 0.14;
    root.add(baseRing);

    // 10 flying HDR prism shards that burst outward when the mirage shatters
    const shards: { mesh: THREE.Mesh; vx: number; vy: number; vz: number }[] = [];
    for (let k = 0; k < 10; k++) {
      const m = new THREE.Mesh(this.geos.octaShard, shardMat);
      m.name = `prismShard${k}`;
      m.visible = false;
      root.add(m);
      const a = k * GOLDEN_ANGLE;
      const spd = (3.4 + (k % 3) * 1.4) * sc;
      shards.push({
        mesh: m,
        vx: Math.cos(a) * spd,
        vy: (1.2 + (k % 4) * 0.85) * sc,
        vz: Math.sin(a) * spd,
      });
    }

    return {
      dur,
      tick: (age, dt) => {
        if (age < shatterAt) {
          const p = clamp(age / shatterAt, 0, 1);
          const pulse = 1 + Math.sin(age * 36) * 0.14 + p * 0.3;
          silhouette.visible = true;
          silhouette.scale.setScalar(sc * (0.94 + 0.12 * Math.sin(age * 24)));
          silhouette.position.y = Math.sin(age * 7) * 0.1 * sc;
          cloneMat.color.setRGB((cr * 3.4 + 0.6) * pulse, (cg * 3.6 + 0.7) * pulse, (cb * 4.6 + 0.9) * pulse);
          cloneMat.opacity = 0.92;
          baseRing.scale.setScalar(sc * (1.2 + 0.25 * Math.sin(age * 16)));
          baseRing.rotation.z += dt * 3.2;
          ringMat.opacity = 0.88;
        } else {
          const p = clamp((age - shatterAt) / (dur - shatterAt), 0, 1);
          const ease = 1 - Math.exp(-p * 6.2);
          const fade = Math.pow(1 - p, 1.65);

          silhouette.visible = p < 0.12;
          if (silhouette.visible) {
            silhouette.scale.setScalar(sc * (1 + p * 5));
            cloneMat.opacity = (1 - p / 0.12) * 0.95;
          }

          baseRing.scale.setScalar(sc * lerp(1.3, 5.2, ease));
          ringMat.opacity = fade * 0.95;
          shardMat.opacity = fade;

          for (let k = 0; k < shards.length; k++) {
            const sh = shards[k];
            sh.mesh.visible = true;
            sh.mesh.position.set(
              sh.vx * ease,
              1.15 * sc + sh.vy * ease - p * p * 1.4 * sc,
              sh.vz * ease,
            );
            sh.mesh.rotation.set(age * 9 + k, age * 11, age * 7);
            sh.mesh.scale.set(sc * 0.75 * (1 - p * 0.5), sc * 1.45 * (1 - p * 0.5), sc * 0.45 * (1 - p * 0.5));
          }
        }
      },
    };
  }

  // ============================================================================
  // 9B. Sand Step (`sand_step`)
  // ============================================================================
  private buildSandStepEffect(
    root: THREE.Group,
    mats: THREE.Material[],
    sc: number,
    cr: number,
    cg: number,
    cb: number,
  ): { dur: number; tick: (age: number, dt: number, u: number) => void } {
    const dur = 0.95;
    const outerMat = this.makeHdrMat(mats, lerp(cr * 3.5, 4.6, 0.55), lerp(cg * 2.8, 3.3, 0.55), lerp(cb * 1.2, 1.1, 0.55), {
      vertexColors: true,
    });
    const innerMat = this.makeHdrMat(mats, 5.4, 4.2, 1.6, { vertexColors: true });
    const ringMat = this.makeHdrMat(mats, 4.8, 3.5, 1.2);

    // Golden sand vortex funnel (dual counter-rotating twisting cones)
    const funnelOuter = new THREE.Mesh(this.geos.sandFunnel, outerMat);
    funnelOuter.name = 'sandVortexOuter';
    const funnelInner = new THREE.Mesh(this.geos.sandFunnel, innerMat);
    funnelInner.name = 'sandVortexInner';
    funnelInner.scale.set(0.62, 1.08, 0.62);

    const dustRing = new THREE.Mesh(this.geos.thickTorus, ringMat);
    dustRing.rotation.x = Math.PI * 0.5;
    dustRing.position.y = 0.14;
    root.add(funnelOuter, funnelInner, dustRing);

    const grains: THREE.Mesh[] = [];
    for (let k = 0; k < 8; k++) {
      const m = new THREE.Mesh(this.geos.octaShard, ringMat);
      root.add(m);
      grains.push(m);
    }

    return {
      dur,
      tick: (age, dt, u) => {
        const inA = smoothstep(0, 0.12, u);
        const outA = 1 - smoothstep(0.62, 1.0, u);
        const alpha = inA * outA;
        const flare = lerp(0.55, 1.25, 1 - Math.exp(-u * 7.5));

        funnelOuter.rotation.y += dt * 11.5;
        funnelInner.rotation.y -= dt * 15.0;
        funnelOuter.scale.set(sc * flare, sc * (0.75 + 0.45 * inA), sc * flare);
        funnelInner.scale.set(sc * flare * 0.62, sc * (0.85 + 0.45 * inA), sc * flare * 0.62);

        dustRing.scale.setScalar(sc * lerp(0.7, 3.8, 1 - Math.exp(-u * 6.0)));
        outerMat.opacity = alpha * 0.88;
        innerMat.opacity = alpha * 0.92;
        ringMat.opacity = alpha * 0.9;

        for (let k = 0; k < grains.length; k++) {
          const h = ((u * 1.4 + k / grains.length) % 1);
          const ang = age * 10 + k * GOLDEN_ANGLE;
          const r = sc * lerp(0.6, 2.9, h);
          grains[k].position.set(Math.cos(ang) * r, h * 4.2 * sc, Math.sin(ang) * r);
          grains[k].rotation.set(age * 7 + k, age * 9, 0);
          grains[k].scale.setScalar(sc * 0.65);
        }
      },
    };
  }

  // ============================================================================
  // 9C. Abyssal Reel / Vine Vault (`abyssal_reel`, `vine_vault`)
  // ============================================================================
  private buildTetherLanceEffect(
    root: THREE.Group,
    mats: THREE.Material[],
    kind: string,
    dir: THREE.Vector3,
    sc: number,
    cr: number,
    cg: number,
    cb: number,
  ): { dur: number; tick: (age: number, dt: number, u: number) => void } {
    const dur = 0.85;
    const isVine = kind === 'vine_vault';
    const len = 14 * sc;

    this.setQuatFromNegZ(this.tmpQuat, dir);
    root.quaternion.copy(this.tmpQuat);

    const coreMat = this.makeHdrMat(mats, isVine ? 3.0 : 2.6, isVine ? 5.8 : 4.6, isVine ? 2.4 : 6.0);
    const helixMat = this.makeHdrMat(mats, cr * 3.4 + 0.5, cg * 3.6 + 0.5, cb * 4.0 + 0.6, { vertexColors: true });
    const ringMat = this.makeHdrMat(mats, 5.2, 5.4, 5.8);

    // Taut glowing tether lance beam + twisted helical energy sheath
    const cable = new THREE.Mesh(this.geos.beamCylZ, coreMat);
    cable.name = 'tetherCoreBeam';
    const helix = new THREE.Mesh(this.geos.helixTether, helixMat);
    helix.name = 'tetherHelix';
    const anchorStar = new THREE.Mesh(this.geos.glintStar, helixMat);
    anchorStar.name = 'tetherAnchor';
    root.add(cable, helix, anchorStar);

    // 3 pulsing rings zipping along the taut tether
    const zipRings: THREE.Mesh[] = [];
    for (let i = 0; i < 3; i++) {
      const r = new THREE.Mesh(this.geos.thinTorus, ringMat);
      root.add(r);
      zipRings.push(r);
    }

    return {
      dur,
      tick: (age, dt, u) => {
        const extend = smoothstep(0, 0.16, u);
        const curLen = Math.max(0.2, len * extend);
        const fade = Math.pow(1 - smoothstep(0.55, 1.0, u), 1.5);

        const rad = sc * lerp(0.18, 0.06, u);
        cable.scale.set(rad, rad, curLen);
        helix.scale.set(sc * 0.9, sc * 0.9, curLen);
        helix.rotation.z += dt * (isVine ? 10 : -12);

        anchorStar.position.set(0, 0, -curLen);
        anchorStar.rotation.z += dt * 9;
        anchorStar.scale.setScalar(sc * 0.72 * (0.85 + 0.25 * Math.sin(age * 32)));

        for (let i = 0; i < zipRings.length; i++) {
          const frac = (u * 2.2 + i / 3) % 1;
          const zFrac = isVine ? frac : 1 - frac; // vine vaults forward, abyssal reels inward!
          const zr = zipRings[i];
          zr.position.set(0, 0, -zFrac * curLen);
          zr.scale.setScalar(sc * (0.45 + 0.65 * Math.sin(frac * Math.PI)));
        }

        coreMat.opacity = fade;
        helixMat.opacity = fade * 0.92;
        ringMat.opacity = fade * 0.9;
      },
    };
  }

  // ============================================================================
  // 9D. Tailwind Jump (`tailwind_jump`)
  // ============================================================================
  private buildTailwindEffect(
    root: THREE.Group,
    mats: THREE.Material[],
    yaw: number,
    sc: number,
    cr: number,
    cg: number,
    cb: number,
  ): { dur: number; tick: (age: number, dt: number, u: number) => void } {
    const dur = 0.85;
    root.rotation.y = yaw;

    const wingMat = this.makeHdrMat(mats, lerp(cr * 2.6, 1.6, 0.45), lerp(cg * 4.4, 5.2, 0.45), lerp(cb * 4.2, 4.8, 0.45), {
      vertexColors: true,
    });
    const ringMat = this.makeHdrMat(mats, 2.8, 5.4, 5.2);

    // Twin swept wind-crescent blast blades
    const crescentL = new THREE.Mesh(this.geos.windCrescent, wingMat);
    crescentL.name = 'tailwindCrescentL';
    crescentL.rotation.set(0.32, 0.55, 0.45);
    const crescentR = new THREE.Mesh(this.geos.windCrescent, wingMat);
    crescentR.name = 'tailwindCrescentR';
    crescentR.rotation.set(0.32, -0.55, -0.45);
    crescentR.scale.x = -1;

    // 2 expanding updraft gale toruses rising vertically
    const ringLow = new THREE.Mesh(this.geos.unitTorus, ringMat);
    ringLow.rotation.x = Math.PI * 0.5;
    const ringHigh = new THREE.Mesh(this.geos.thinTorus, ringMat);
    ringHigh.rotation.x = Math.PI * 0.5;

    root.add(crescentL, crescentR, ringLow, ringHigh);

    return {
      dur,
      tick: (_age, dt, u) => {
        const ease = 1 - Math.exp(-u * 7.2);
        const fade = smoothstep(0, 0.08, u) * Math.pow(1 - u, 1.45);

        const spread = sc * lerp(0.45, 2.35, ease);
        const lift = sc * lerp(0.35, 3.6, ease);
        crescentL.position.set(-spread * 0.45, lift * 0.55, 0);
        crescentR.position.set(spread * 0.45, lift * 0.55, 0);
        crescentL.scale.setScalar(sc * lerp(0.6, 1.4, ease));
        crescentR.scale.set(-sc * lerp(0.6, 1.4, ease), sc * lerp(0.6, 1.4, ease), sc * lerp(0.6, 1.4, ease));

        ringLow.position.y = lift * 0.32;
        ringHigh.position.y = lift * 0.82;
        ringLow.scale.setScalar(sc * lerp(0.6, 4.2, ease));
        ringHigh.scale.setScalar(sc * lerp(0.4, 3.0, ease));
        ringLow.rotation.z += dt * 7.0;
        ringHigh.rotation.z -= dt * 9.5;

        wingMat.opacity = fade * 0.95;
        ringMat.opacity = fade * 0.92;
      },
    };
  }

  // ============================================================================
  // 9E. Bloom Ring (`bloom_ring`)
  // ============================================================================
  private buildBloomRingEffect(
    root: THREE.Group,
    mats: THREE.Material[],
    sc: number,
    cr: number,
    cg: number,
    cb: number,
  ): { dur: number; tick: (age: number, dt: number, u: number) => void } {
    const dur = 1.2;
    const petalMat = this.makeHdrMat(mats, cr * 3.8 + 0.6, cg * 3.6 + 0.5, cb * 3.6 + 0.6);
    const domeMat = this.makeHdrMat(mats, cr * 2.4 + 0.4, cg * 3.4 + 0.6, cb * 2.8 + 0.5);

    const outerRing = new THREE.Mesh(this.geos.unitTorus, petalMat);
    outerRing.rotation.x = Math.PI * 0.5;
    outerRing.position.y = 0.16;

    const innerStar = new THREE.Mesh(this.geos.starPoly, petalMat);
    innerStar.position.y = 0.2;

    const dome = new THREE.Mesh(this.geos.unitDome, domeMat);
    root.add(outerRing, innerStar, dome);

    const petals: THREE.Mesh[] = [];
    for (let k = 0; k < 8; k++) {
      const m = new THREE.Mesh(this.geos.octaShard, petalMat);
      m.scale.set(0.8, 1.4, 0.3);
      root.add(m);
      petals.push(m);
    }

    return {
      dur,
      tick: (age, dt, u) => {
        const ease = 1 - Math.exp(-u * 5.8);
        const fade = smoothstep(0, 0.1, u) * Math.pow(1 - smoothstep(0.55, 1.0, u), 1.5);
        const r = sc * lerp(0.5, 4.6, ease);

        outerRing.scale.setScalar(r);
        innerStar.scale.setScalar(r * 0.22);
        innerStar.rotation.y += dt * 2.4;
        dome.scale.setScalar(r * 0.85);

        petalMat.opacity = fade * 0.94;
        domeMat.opacity = fade * 0.36;

        for (let k = 0; k < petals.length; k++) {
          const a = (k / petals.length) * Math.PI * 2 + age * 1.6;
          petals[k].position.set(Math.cos(a) * r * 0.78, (0.35 + u * 2.6) * sc, Math.sin(a) * r * 0.78);
          petals[k].rotation.set(age * 4 + k, -a, age * 3);
        }
      },
    };
  }

  // ============================================================================
  // 9F. Cinder Cluster (`cinder_cluster`)
  // ============================================================================
  private buildCinderClusterEffect(
    root: THREE.Group,
    mats: THREE.Material[],
    yaw: number,
    sc: number,
    cr: number,
    cg: number,
    cb: number,
  ): { dur: number; tick: (age: number, dt: number, u: number) => void } {
    const dur = 1.02;
    root.rotation.y = yaw;

    const coreMat = this.makeHdrMat(mats, lerp(cr * 4.5, 5.8, 0.5), lerp(cg * 2.8, 2.9, 0.5), lerp(cb * 1.4, 0.7, 0.5));
    const ringMat = this.makeHdrMat(mats, 5.6, 2.2, 0.65);

    interface Bomblet {
      orb: THREE.Mesh;
      ring: THREE.Mesh;
      tx: number;
      tz: number;
      peakH: number;
      detAt: number;
    }
    const bomblets: Bomblet[] = [];
    for (let k = 0; k < 6; k++) {
      const a = ((k - 2.5) / 5) * 1.45;
      const dist = (2.8 + (k % 3) * 1.65) * sc;
      const orb = new THREE.Mesh(this.geos.octaShard, coreMat);
      const ring = new THREE.Mesh(this.geos.unitTorus, ringMat);
      ring.rotation.x = Math.PI * 0.5;
      ring.position.set(Math.sin(a) * dist, 0.14, -Math.cos(a) * dist);
      ring.visible = false;
      root.add(orb, ring);
      bomblets.push({
        orb,
        ring,
        tx: Math.sin(a) * dist,
        tz: -Math.cos(a) * dist,
        peakH: (2.2 + (k % 2) * 0.9) * sc,
        detAt: 0.34 + (k % 3) * 0.08,
      });
    }

    return {
      dur,
      tick: (age, _dt, u) => {
        coreMat.opacity = Math.pow(1 - u, 1.35);
        ringMat.opacity = Math.pow(1 - u, 1.45) * 0.95;

        for (let k = 0; k < bomblets.length; k++) {
          const b = bomblets[k];
          if (u < b.detAt) {
            const fu = u / b.detAt;
            b.orb.visible = true;
            b.orb.position.set(b.tx * fu, 1.1 * sc * (1 - fu) + Math.sin(fu * Math.PI) * b.peakH, b.tz * fu);
            b.orb.rotation.set(age * 10 + k, age * 8, 0);
            b.orb.scale.setScalar(sc * 1.15);
            b.ring.visible = false;
          } else {
            const du = clamp((u - b.detAt) / (1 - b.detAt), 0, 1);
            const ease = 1 - Math.exp(-du * 7.5);
            b.orb.visible = du < 0.35;
            if (b.orb.visible) {
              b.orb.position.set(b.tx, 0.35 * sc, b.tz);
              b.orb.scale.setScalar(sc * lerp(2.2, 0.2, du / 0.35));
            }
            b.ring.visible = true;
            b.ring.scale.setScalar(sc * lerp(0.35, 2.45, ease));
          }
        }
      },
    };
  }

  // ============================================================================
  // 9G. Pack Execute (`pack_execute`)
  // ============================================================================
  private buildPackExecuteEffect(
    root: THREE.Group,
    mats: THREE.Material[],
    yaw: number,
    sc: number,
    cr: number,
    cg: number,
    cb: number,
  ): { dur: number; tick: (age: number, dt: number, u: number) => void } {
    const dur = 1.15;
    root.rotation.y = yaw;

    const beaconMat = this.makeHdrMat(mats, lerp(cr * 3.8, 5.2, 0.55), lerp(cg * 3.6, 4.1, 0.55), lerp(cb * 1.6, 1.0, 0.55));
    const slashMat = this.makeHdrMat(mats, 5.8, 4.6, 1.4, { vertexColors: true });

    // Vibrant golden hexagonal command beacon sky-pillar
    const pillar = new THREE.Mesh(this.geos.hexBeaconY, beaconMat);
    pillar.name = 'packCommandBeacon';
    const outerRing = new THREE.Mesh(this.geos.unitTorus, beaconMat);
    outerRing.rotation.x = Math.PI * 0.5;
    outerRing.position.y = 0.16;
    const innerRing = new THREE.Mesh(this.geos.thinTorus, beaconMat);
    innerRing.rotation.x = Math.PI * 0.5;
    innerRing.position.y = 0.22;
    root.add(pillar, outerRing, innerRing);

    // 4 converging execution slash arcs snapping inward onto the marked target
    const slashes: THREE.Group[] = [];
    for (let k = 0; k < 4; k++) {
      const sg = new THREE.Group();
      const arc = new THREE.Mesh(this.geos.slashOuter, slashMat);
      arc.rotation.z = k % 2 === 0 ? 0.52 : -0.52;
      sg.add(arc);
      root.add(sg);
      slashes.push(sg);
    }

    return {
      dur,
      tick: (age, dt, u) => {
        const inA = smoothstep(0, 0.1, u);
        const outA = 1 - smoothstep(0.68, 1.0, u);
        const alpha = inA * outA;

        const rad = sc * lerp(1.4, 0.42, smoothstep(0.15, 0.9, u));
        pillar.scale.set(rad, 12.5 * sc * inA, rad);
        pillar.rotation.y += dt * 3.5;

        outerRing.scale.setScalar(sc * lerp(0.8, 4.2, 1 - Math.exp(-u * 6.5)));
        innerRing.scale.setScalar(sc * lerp(3.4, 1.1, 1 - Math.exp(-u * 6.0)));
        outerRing.rotation.z += dt * 2.8;
        innerRing.rotation.z -= dt * 4.2;

        const snap = 1 - Math.exp(-u * 9.5);
        const slashR = sc * lerp(4.2, 0.65, snap);
        for (let k = 0; k < slashes.length; k++) {
          const a = (k / 4) * Math.PI * 2 + age * 2.2;
          slashes[k].position.set(Math.cos(a) * slashR, (1.1 + (k % 2) * 0.45) * sc, Math.sin(a) * slashR);
          slashes[k].rotation.y = -a + Math.PI * 0.5;
          slashes[k].scale.setScalar(sc * 0.55 * (1 - u * 0.3));
        }

        beaconMat.opacity = alpha * 0.85;
        slashMat.opacity = alpha * 0.96;
      },
    };
  }

  // ============================================================================
  // 9H. Fallback Combat Art Spectacle (unknown keys still render rich multi-mesh HDR VFX)
  // ============================================================================
  private buildFallbackEffect(
    root: THREE.Group,
    mats: THREE.Material[],
    yaw: number,
    sc: number,
    cr: number,
    cg: number,
    cb: number,
  ): { dur: number; tick: (age: number, dt: number, u: number) => void } {
    const dur = 0.85;
    root.rotation.y = yaw;

    const mainMat = this.makeHdrMat(mats, cr * 3.5 + 0.5, cg * 3.5 + 0.5, cb * 3.5 + 0.5, { vertexColors: true });
    const ringMat = this.makeHdrMat(mats, cr * 4.2 + 0.8, cg * 4.2 + 0.8, cb * 4.2 + 0.8);

    const crescent = new THREE.Mesh(this.geos.crescentOuter, mainMat);
    crescent.position.y = 1.25 * sc;
    const star = new THREE.Mesh(this.geos.glintStar, mainMat);
    star.position.y = 1.25 * sc;
    const ringA = new THREE.Mesh(this.geos.unitTorus, ringMat);
    ringA.rotation.x = Math.PI * 0.5;
    ringA.position.y = 0.18;
    const ringB = new THREE.Mesh(this.geos.thinTorus, ringMat);
    ringB.rotation.set(Math.PI * 0.35, 0.4, 0);
    ringB.position.y = 1.25 * sc;

    root.add(crescent, star, ringA, ringB);

    return {
      dur,
      tick: (_age, dt, u) => {
        const ease = 1 - Math.exp(-u * 7.0);
        const fade = smoothstep(0, 0.08, u) * Math.pow(1 - u, 1.5);

        crescent.rotation.y += dt * 10;
        crescent.scale.setScalar(sc * lerp(0.65, 1.45, ease));
        star.rotation.z += dt * 8;
        star.scale.setScalar(sc * lerp(1.3, 0.25, ease));
        ringA.scale.setScalar(sc * lerp(0.45, 3.8, ease));
        ringB.scale.setScalar(sc * lerp(0.55, 2.9, ease));
        ringB.rotation.z -= dt * 5;

        mainMat.opacity = fade * 0.95;
        ringMat.opacity = fade * 0.9;
      },
    };
  }
}
