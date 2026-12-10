// Sundered Moon (domainId = 1), Tempest Eye (domainId = 2) & Solar Crucible (domainId = 3)
// Dimension Cutscene & Persistent Domain Skybox:
// Domain 1: Splits a colossal 3D moon across the sky with a WuWa-inspired horizon cleave,
//   shifting the world into a crimson-violet eclipse domain with orbiting astrolabe rings,
//   an astral rift tear, 18 rising obsidian monoliths, and 72 rising astral embers.
// Domain 2: Giant Tempest Sovereign hurls a 28-unit blazing lightning halberd straight into the clouds,
//   ripping open a persistent overhead Tempest Eye Vortex with 8 crackling sky-to-ground lightning pillars
//   and 16 orbiting storm-glass monolith shards.
// Domain 3: Giant Crucible Titan hoists a 28-unit molten warhammer and SMASHES STRAIGHT INTO THE SUN,
//   cracking it into 5 drifting blazing solar fragments around a dark volcanic eclipse-core with an
//   intense golden corona ring, 6 towering molten obsidian forge-chains, and 14 rising ember monoliths.
import * as THREE from 'three';
import { clamp, hash01, lerp, smoothstep } from '../core/noise';

export type DomainPhase = 'idle' | 'cutscene' | 'active' | 'dissolving';
export type DomainId = 1 | 2 | 3;

export interface DomainAudio {
  play(name: string, vol?: number, pitch?: number): void;
}

export interface DomainBoss {
  id: number;
  key: string;
  hp: number;
  maxHp: number;
  x: number;
  y: number;
  z: number;
}

export interface DomainAtmosphere {
  intensity: number;
  letterbox: number;
  flash: number;
  flashColor?: [number, number, number];
  bloomBoost: number;
  zenith: [number, number, number];
  horizon: [number, number, number];
  skyLight: [number, number, number];
  lightColor: [number, number, number];
  aurora: [number, number, number];
  tint: [number, number, number];
  vignetteBoost: number;
}

const CUTSCENE_DUR = 5.4;
const CLEAVE_START = 2.20;
const CLEAVE_IMPACT = 2.25;
const CLEAVE_END = 2.80;
const SWORD_RISE_END = 1.60;
const SWORD_GLINT_START = 1.85;
const SWORD_GLINT_END = 2.24;
const SWORD_CLEAVE_END = 2.65;
const SWORD_HOLD_END = 3.05;
const SWORD_FADE_END = 3.80;
const DISSOLVE_DUR = 1.4;
const AUTO_BOSS_KEY = 'b_moonsword';
const AUTO_BOSS_MAX_HP = 180;
const AUTO_BOSS_HP_RATIO = 0.55;

const MOON_DIST = 210;
const MOON_R = 42;
const MOON_ELEV = (34 * Math.PI) / 180;
const SWORD_DIST = 95;
const SWORD_ELEV = (30 * Math.PI) / 180;
const CLEAVE_TILT = 0.34;
const MONOLITH_COUNT = 18;
const EMBER_COUNT = 72;
const DEBRIS_COUNT = 10;

// Domain 2: Tempest Eye constants (5.2s skyward halberd throw cutscene + persistent storm vortex)
const TEMPEST_CUTSCENE_DUR = 5.2;
const TEMPEST_RISE_END = 1.25;
const TEMPEST_GLINT_START = 1.38;
const TEMPEST_GLINT_END = 1.92;
const TEMPEST_THROW_START = 1.65;
const TEMPEST_IMPACT = 2.20;
const TEMPEST_THROW_END = 2.26;
const TEMPEST_SIL_FADE_END = 3.55;
const TEMPEST_SOVEREIGN_DIST = 92;
const TEMPEST_SOVEREIGN_ELEV = (24 * Math.PI) / 180;
const TEMPEST_VORTEX_Y = 128;
const TEMPEST_PILLAR_COUNT = 8;
const TEMPEST_SHARD_COUNT = 16;

// Domain 3: Solar Crucible — Shattered Sun constants (5.4s Titan warhammer sun-shatter + 5 solar fragments)
const SOLAR_CUTSCENE_DUR = 5.4;
const SOLAR_RISE_END = 1.35;
const SOLAR_GLINT_START = 1.60;
const SOLAR_GLINT_END = 2.22;
const SOLAR_SMASH_START = 1.95;
const SOLAR_IMPACT = 2.25;
const SOLAR_SMASH_END = 2.48;
const SOLAR_SIL_FADE_END = 3.72;
const SOLAR_SUN_DIST = 205;
const SOLAR_SUN_R = 38;
const SOLAR_SUN_ELEV = (34 * Math.PI) / 180;
const SOLAR_TITAN_DIST = 92;
const SOLAR_TITAN_ELEV = (26 * Math.PI) / 180;
const SOLAR_FRAGMENT_COUNT = 5;
const SOLAR_CHAIN_COUNT = 6;
const SOLAR_MONOLITH_COUNT = 14;

interface SolarFragmentSpec {
  group: THREE.Group;
  angle: number;
  driftDist: number;
  driftZ: number;
  spinX: number;
  spinY: number;
  spinZ: number;
  bobAmp: number;
  phase: number;
}

interface SolarChainSpec {
  group: THREE.Group;
  angle: number;
  radius: number;
  swayAmp: number;
  swayFreq: number;
  phase: number;
  dropDelay: number;
}

interface SolarMonolithSpec {
  group: THREE.Group;
  cap: THREE.Mesh;
  angle: number;
  radius: number;
  yOffset: number;
  riseSpeed: number;
  orbitSpeed: number;
  spinSpeed: number;
  phase: number;
}

interface TempestVortexRingSpec {
  mesh: THREE.Mesh;
  spinSpeed: number;
  baseY: number;
  bobAmp: number;
  phase: number;
}

interface TempestPillarSpec {
  group: THREE.Group;
  coreMesh: THREE.Mesh;
  sheathMesh: THREE.Mesh;
  ringMesh: THREE.Mesh;
  coreMat: THREE.MeshBasicMaterial;
  sheathMat: THREE.MeshBasicMaterial;
  ringMat: THREE.MeshBasicMaterial;
  angle: number;
  radius: number;
  phase: number;
  period: number;
}

interface TempestShardSpec {
  group: THREE.Group;
  core: THREE.Mesh;
  angle: number;
  radius: number;
  baseY: number;
  bobAmp: number;
  bobFreq: number;
  orbitSpeed: number;
  spinSpeed: number;
  phase: number;
  riseDelay: number;
}

interface MonolithSpec {
  group: THREE.Group;
  cap: THREE.Mesh;
  angle: number;
  radius: number;
  baseY: number;
  bobAmp: number;
  bobFreq: number;
  phase: number;
  riseDelay: number;
  orbitSpeed: number;
}

interface EmberSpec {
  angle: number;
  radius: number;
  yOff: number;
  riseSpeed: number;
  orbitSpeed: number;
  scale: number;
  spinSpeed: number;
  phase: number;
}

interface DebrisSpec {
  mesh: THREE.Mesh;
  side: -1 | 1;
  baseY: number;
  baseZ: number;
  driftX: number;
  driftY: number;
  spinX: number;
  spinY: number;
  phase: number;
}

function angleDiff(a: number, b: number): number {
  return Math.atan2(Math.sin(b - a), Math.cos(b - a));
}

function lerpAngle(a: number, b: number, k: number): number {
  return a + angleDiff(a, b) * k;
}

/** Curved tapered crescent ribbon geometry used for the colossal horizon cleave blade. */
function buildCleaveBladeGeo(innerR: number, outerR: number, arcSpan: number, segs: number): THREE.BufferGeometry {
  const verts = (segs + 1) * 2;
  const pos = new Float32Array(verts * 3);
  const col = new Float32Array(verts * 3);
  const idx: number[] = [];

  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const a = (u - 0.5) * arcSpan;
    const taper = Math.pow(Math.sin(u * Math.PI), 0.58);
    const width = (outerR - innerR) * taper;
    const midR = (innerR + outerR) * 0.5;
    const rIn = midR - width * 0.45;
    const rOut = midR + width * 0.55;
    const ca = Math.cos(a), sa = Math.sin(a);
    const zBow = Math.sin(u * Math.PI) * 8.5;

    const i0 = i * 2;
    const i1 = i0 + 1;
    // Inner trailing edge
    pos[i0 * 3] = sa * rIn;
    pos[i0 * 3 + 1] = ca * rIn - midR;
    pos[i0 * 3 + 2] = zBow * 0.5;
    // Outer leading razor edge
    pos[i1 * 3] = sa * rOut;
    pos[i1 * 3 + 1] = ca * rOut - midR;
    pos[i1 * 3 + 2] = zBow;

    const edgeGlow = 0.55 + 0.45 * taper;
    col[i0 * 3] = 0.65 * edgeGlow;
    col[i0 * 3 + 1] = 0.18 * edgeGlow;
    col[i0 * 3 + 2] = 0.48 * edgeGlow;

    col[i1 * 3] = 1.0 * edgeGlow;
    col[i1 * 3 + 1] = 0.92 * edgeGlow;
    col[i1 * 3 + 2] = 1.0 * edgeGlow;

    if (i < segs) {
      idx.push(i0, i1, i0 + 2, i1, i1 + 2, i0 + 2);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.setIndex(idx);
  return geo;
}

/** Tapered diamond spindle geometry for the blazing vertical astral rift tear between the moon halves. */
function buildRiftSpindleGeo(width: number, height: number): THREE.BufferGeometry {
  const segs = 14;
  const pos = new Float32Array((segs + 1) * 2 * 3);
  const col = new Float32Array((segs + 1) * 2 * 3);
  const idx: number[] = [];

  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const y = (u - 0.5) * height;
    const env = Math.pow(Math.sin(u * Math.PI), 0.72);
    const jag = 1 + 0.16 * Math.sin(u * Math.PI * 9);
    const w = width * 0.5 * env * jag;
    const i0 = i * 2, i1 = i0 + 1;
    pos[i0 * 3] = -w; pos[i0 * 3 + 1] = y; pos[i0 * 3 + 2] = 0;
    pos[i1 * 3] = w; pos[i1 * 3 + 1] = y; pos[i1 * 3 + 2] = 0;
    const bright = 0.35 + 0.65 * env;
    col[i0 * 3] = bright; col[i0 * 3 + 1] = bright; col[i0 * 3 + 2] = bright;
    col[i1 * 3] = bright; col[i1 * 3 + 1] = bright; col[i1 * 3 + 2] = bright;
    if (i < segs) idx.push(i0, i1, i0 + 2, i1, i1 + 2, i0 + 2);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.setIndex(idx);
  return geo;
}

/** Builds one sculpted hemisphere of the moon with baked directional lunar shading, mare craters, and seam glow. */
function buildLunarShellGeo(side: -1 | 1, radius: number): THREE.BufferGeometry {
  const phiStart = side < 0 ? -Math.PI * 0.5 : Math.PI * 0.5;
  const geo = new THREE.SphereGeometry(radius, 22, 16, phiStart, Math.PI);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const count = pos.count;
  const col = new Float32Array(count * 3);

  for (let i = 0; i < count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);
    const len = Math.hypot(x, y, z) || 1;
    const nx = x / len, ny = y / len, nz = z / len;

    // Deterministic jagged fracture modulation + faceted lunar relief
    const ridge = Math.sin(ny * 7.2 + nz * 4.8) * 0.45 + Math.cos(nx * 6.5 - ny * 5.1) * 0.35;
    const crater = Math.sin(nx * 3.1 + 1.2) * Math.cos(ny * 3.4 - 0.7) * Math.sin(nz * 2.9 + 0.4);
    const rMul = 1 + ridge * 0.025 - Math.max(0, crater) * 0.04;

    x *= rMul; y *= rMul; z *= rMul;
    // Keep the split plane crisp with slight deterministic tectonic jag
    if (Math.abs(nx) < 0.06) {
      x = side * (0.4 + Math.abs(Math.sin(ny * 11.0 + nz * 6.5)) * 1.4);
    }
    pos.setXYZ(i, x, y, z);

    // Baked lunar shading: silver-lavender sunlit face, bruised obsidian craters, molten seam rim
    const sunDot = clamp(nz * 0.65 + ny * 0.42 - nx * 0.25 * side, -1, 1);
    const lit = 0.45 + 0.55 * smoothstep(-0.35, 0.85, sunDot);
    const mare = 1 - smoothstep(0.15, 0.65, crater) * 0.42;
    const seamGlow = smoothstep(0.24, 0.0, Math.abs(nx));

    const r = (0.34 * lit * mare + 0.92 * seamGlow * 1.35) * 1.2;
    const g = (0.33 * lit * mare + 0.16 * seamGlow) * 1.15;
    const b = (0.46 * lit * mare + 0.48 * seamGlow * 1.2) * 1.25;
    col[i * 3] = r;
    col[i * 3 + 1] = g;
    col[i * 3 + 2] = b;
  }

  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  pos.needsUpdate = true;
  return geo;
}

/** Sculpted 3D obsidian-indigo crescent greatsword blade with fuller bevel shading and curved belly. */
function buildMoonCleaverBladeGeo(length: number, maxWidth: number, thickness: number): THREE.BufferGeometry {
  const segs = 20;
  // 4-point diamond cross section per station: spine (-x), front ridge (+z), cutting edge (+x), back ridge (-z)
  const ringVerts = 4;
  const pos = new Float32Array((segs + 1) * ringVerts * 3);
  const col = new Float32Array((segs + 1) * ringVerts * 3);
  const idx: number[] = [];

  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const y = u * length;
    // Sweeping crescent curvature & flared moon-belly silhouette tapering to a needle point
    const curveX = Math.sin(u * Math.PI * 0.92) * 2.15 - u * u * 1.4;
    const widthProfile = u < 0.72
      ? lerp(0.76, 1.15, Math.sin((u / 0.72) * Math.PI * 0.65))
      : Math.pow(Math.max(0, 1 - (u - 0.72) / 0.28), 0.78) * 1.15;
    const w = maxWidth * widthProfile;
    const th = thickness * Math.pow(1 - u * 0.88, 0.65);

    const spineX = curveX - w * 0.36;
    const midX = curveX + w * 0.04;
    const edgeX = curveX + w * 0.64;

    const base = i * ringVerts;
    // 0: dark obsidian spine
    pos[base * 3] = spineX; pos[base * 3 + 1] = y; pos[base * 3 + 2] = 0;
    col[base * 3] = 0.045; col[base * 3 + 1] = 0.035; col[base * 3 + 2] = 0.11;
    // 1: front beveled fuller ridge
    pos[(base + 1) * 3] = midX; pos[(base + 1) * 3 + 1] = y; pos[(base + 1) * 3 + 2] = th;
    col[(base + 1) * 3] = 0.24 + u * 0.12; col[(base + 1) * 3 + 1] = 0.18 + u * 0.08; col[(base + 1) * 3 + 2] = 0.44 + u * 0.14;
    // 2: razor cutting belly edge
    pos[(base + 2) * 3] = edgeX; pos[(base + 2) * 3 + 1] = y; pos[(base + 2) * 3 + 2] = 0;
    col[(base + 2) * 3] = 0.68; col[(base + 2) * 3 + 1] = 0.22; col[(base + 2) * 3 + 2] = 0.52;
    // 3: back beveled fuller ridge
    pos[(base + 3) * 3] = midX; pos[(base + 3) * 3 + 1] = y; pos[(base + 3) * 3 + 2] = -th;
    col[(base + 3) * 3] = 0.12; col[(base + 3) * 3 + 1] = 0.09; col[(base + 3) * 3 + 2] = 0.26;

    if (i < segs) {
      const next = (i + 1) * ringVerts;
      for (let k = 0; k < ringVerts; k++) {
        const k2 = (k + 1) % ringVerts;
        idx.push(base + k, base + k2, next + k, base + k2, next + k2, next + k);
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.setIndex(idx);
  return geo;
}

/** Blazing HDR razor-edge crescent strip hugging the curved cutting belly of the colossal greatsword. */
function buildMoonCleaverEdgeGeo(length: number, maxWidth: number): THREE.BufferGeometry {
  const segs = 20;
  const pos = new Float32Array((segs + 1) * 2 * 3);
  const col = new Float32Array((segs + 1) * 2 * 3);
  const idx: number[] = [];

  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const y = u * length;
    const curveX = Math.sin(u * Math.PI * 0.92) * 2.15 - u * u * 1.4;
    const widthProfile = u < 0.72
      ? lerp(0.76, 1.15, Math.sin((u / 0.72) * Math.PI * 0.65))
      : Math.pow(Math.max(0, 1 - (u - 0.72) / 0.28), 0.78) * 1.15;
    const w = maxWidth * widthProfile;
    const edgeIn = curveX + w * 0.42;
    const edgeOut = curveX + w * 0.78 + (1 - u) * 0.28;
    const bright = 0.6 + 0.4 * Math.sin(u * Math.PI);

    const i0 = i * 2, i1 = i0 + 1;
    pos[i0 * 3] = edgeIn; pos[i0 * 3 + 1] = y; pos[i0 * 3 + 2] = 0.14;
    pos[i1 * 3] = edgeOut; pos[i1 * 3 + 1] = y + (u > 0.92 ? 0.35 : 0); pos[i1 * 3 + 2] = 0.14;
    col[i0 * 3] = 0.55 * bright; col[i0 * 3 + 1] = 0.35 * bright; col[i0 * 3 + 2] = 0.65 * bright;
    col[i1 * 3] = 1.0 * bright; col[i1 * 3 + 1] = 0.96 * bright; col[i1 * 3 + 2] = 1.0 * bright;
    if (i < segs) idx.push(i0, i1, i0 + 2, i1, i1 + 2, i0 + 2);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.setIndex(idx);
  return geo;
}

/** Elongated glowing diamond flare beam for the 4-point HDR crossguard star-glint. */
function buildDiamondBeamGeo(len: number, wid: number): THREE.BufferGeometry {
  const hl = len * 0.5, hw = wid * 0.5;
  const pos = new Float32Array([
    0, 0, 0,
    -hl, 0, 0,
    0, hw, 0,
    hl, 0, 0,
    0, -hw, 0,
  ]);
  const col = new Float32Array([
    1.0, 1.0, 1.0,
    0.15, 0.06, 0.14,
    0.65, 0.45, 0.62,
    0.15, 0.06, 0.14,
    0.65, 0.45, 0.62,
  ]);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.setIndex([0, 1, 2, 0, 2, 3, 0, 3, 4, 0, 4, 1]);
  return geo;
}

/** Ethereal draped obsidian-violet cloak mantle for the looming swordsman silhouette. */
function buildMantleCloakGeo(topW: number, botW: number, height: number): THREE.BufferGeometry {
  const segsX = 8;
  const segsY = 6;
  const pos = new Float32Array((segsX + 1) * (segsY + 1) * 3);
  const col = new Float32Array((segsX + 1) * (segsY + 1) * 3);
  const idx: number[] = [];

  for (let iy = 0; iy <= segsY; iy++) {
    const v = iy / segsY; // 0 = shoulders, 1 = tattered hem
    const w = lerp(topW, botW, Math.pow(v, 0.82));
    for (let ix = 0; ix <= segsX; ix++) {
      const u = ix / segsX;
      const sx = (u - 0.5) * 2; // -1..1
      const jag = v > 0.82 ? Math.abs(Math.sin(u * Math.PI * 5)) * 2.4 * ((v - 0.82) / 0.18) : 0;
      const x = sx * w * 0.5;
      const y = -v * height - jag;
      const z = -Math.cos(sx * Math.PI * 0.5) * (1.2 + v * 2.2) + Math.sin(u * Math.PI * 6) * 0.45 * v;
      const i = iy * (segsX + 1) + ix;
      pos[i * 3] = x; pos[i * 3 + 1] = y; pos[i * 3 + 2] = z;

      const rim = Math.pow(Math.abs(sx), 2.1) * 0.55 + Math.pow(v, 1.8) * 0.55;
      col[i * 3] = 0.045 + rim * 0.42;
      col[i * 3 + 1] = 0.025 + rim * 0.08;
      col[i * 3 + 2] = 0.11 + rim * 0.36;
    }
  }

  for (let iy = 0; iy < segsY; iy++) {
    for (let ix = 0; ix < segsX; ix++) {
      const a = iy * (segsX + 1) + ix;
      const b = a + 1;
      const c = a + segsX + 1;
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

/** Sculpted curved Vajra lightning halberd prong for the colossal 28-unit Tempest Eye cutscene weapon. */
function buildTempestHalberdProngGeo(sideX: -1 | 1, length: number, spread: number, width: number, thickness: number): THREE.BufferGeometry {
  const segs = 16;
  const ringVerts = 4;
  const pos = new Float32Array((segs + 1) * ringVerts * 3);
  const col = new Float32Array((segs + 1) * ringVerts * 3);
  const idx: number[] = [];

  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const y = u * length;
    const xCurve = sideX * (Math.sin(u * Math.PI * 0.86) * spread + u * 0.85 - Math.pow(u, 3.0) * spread * 0.28);
    const wProfile = u < 0.58
      ? lerp(0.54, 1.18, Math.sin((u / 0.58) * Math.PI * 0.62))
      : Math.pow(Math.max(0, 1 - (u - 0.58) / 0.42), 0.78) * 1.18;
    const w = width * wProfile;
    const th = thickness * Math.pow(1 - u * 0.84, 0.62);

    const innerX = xCurve - sideX * w * 0.36;
    const midX = xCurve + sideX * w * 0.06;
    const outerX = xCurve + sideX * w * 0.64;

    const base = i * ringVerts;
    pos[base * 3] = innerX; pos[base * 3 + 1] = y; pos[base * 3 + 2] = 0;
    col[base * 3] = 0.22; col[base * 3 + 1] = 0.72; col[base * 3 + 2] = 1.0;

    pos[(base + 1) * 3] = midX; pos[(base + 1) * 3 + 1] = y; pos[(base + 1) * 3 + 2] = th;
    col[(base + 1) * 3] = 0.55 + u * 0.24; col[(base + 1) * 3 + 1] = 0.72 + u * 0.20; col[(base + 1) * 3 + 2] = 0.90 + u * 0.10;

    pos[(base + 2) * 3] = outerX; pos[(base + 2) * 3 + 1] = y; pos[(base + 2) * 3 + 2] = 0;
    col[(base + 2) * 3] = 0.14 + u * 0.35; col[(base + 2) * 3 + 1] = 0.56 + u * 0.34; col[(base + 2) * 3 + 2] = 0.92 + u * 0.08;

    pos[(base + 3) * 3] = midX; pos[(base + 3) * 3 + 1] = y; pos[(base + 3) * 3 + 2] = -th;
    col[(base + 3) * 3] = 0.20; col[(base + 3) * 3 + 1] = 0.34; col[(base + 3) * 3 + 2] = 0.56;

    if (i < segs) {
      const next = (i + 1) * ringVerts;
      for (let k = 0; k < ringVerts; k++) {
        const k2 = (k + 1) % ringVerts;
        idx.push(base + k, base + k2, next + k, base + k2, next + k2, next + k);
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.setIndex(idx);
  return geo;
}

/** Blazing cyan-white HDR edge strip along each colossal halberd prong. */
function buildTempestHalberdEdgeGeo(sideX: -1 | 1, length: number, spread: number, width: number): THREE.BufferGeometry {
  const segs = 16;
  const pos = new Float32Array((segs + 1) * 2 * 3);
  const col = new Float32Array((segs + 1) * 2 * 3);
  const idx: number[] = [];

  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const y = u * length;
    const xCurve = sideX * (Math.sin(u * Math.PI * 0.86) * spread + u * 0.85 - Math.pow(u, 3.0) * spread * 0.28);
    const wProfile = u < 0.58
      ? lerp(0.54, 1.18, Math.sin((u / 0.58) * Math.PI * 0.62))
      : Math.pow(Math.max(0, 1 - (u - 0.58) / 0.42), 0.78) * 1.18;
    const w = width * wProfile;
    const xIn = xCurve + sideX * w * 0.42;
    const xOut = xCurve + sideX * (w * 0.86 + (1 - u) * 0.24);
    const bright = 0.62 + 0.38 * Math.sin(u * Math.PI);

    const i0 = i * 2, i1 = i0 + 1;
    pos[i0 * 3] = xIn; pos[i0 * 3 + 1] = y; pos[i0 * 3 + 2] = 0.16;
    pos[i1 * 3] = xOut; pos[i1 * 3 + 1] = y + (u > 0.9 ? 0.35 : 0); pos[i1 * 3 + 2] = 0.16;
    col[i0 * 3] = 0.35 * bright; col[i0 * 3 + 1] = 0.86 * bright; col[i0 * 3 + 2] = 1.0 * bright;
    col[i1 * 3] = 0.96 * bright; col[i1 * 3 + 1] = 1.0 * bright; col[i1 * 3 + 2] = 1.0 * bright;
    if (i < segs) idx.push(i0, i1, i0 + 2, i1, i1 + 2, i0 + 2);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.setIndex(idx);
  return geo;
}

/** 3D crossed jagged lightning bolt geometry used for sky-to-ground lightning pillars and vortex arcs. */
function buildJaggedBoltGeo(height: number, width: number, amp: number, segs: number, seed: number): THREE.BufferGeometry {
  const vertsPerRibbon = (segs + 1) * 2;
  const pos = new Float32Array(vertsPerRibbon * 2 * 3);
  const col = new Float32Array(vertsPerRibbon * 2 * 3);
  const idx: number[] = [];

  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const y = (u - 0.5) * height;
    const env = Math.sin(u * Math.PI);
    const jagX = (hash01(i, 1, seed, 11) - 0.5) * 2 * amp * (0.25 + 0.75 * env);
    const jagZ = (hash01(i, 2, seed, 17) - 0.5) * 2 * amp * (0.25 + 0.75 * env);
    const hw = width * 0.5 * (0.55 + 0.45 * env);
    const bright = 0.55 + 0.45 * env;

    const a0 = i * 2, a1 = a0 + 1;
    pos[a0 * 3] = jagX - hw; pos[a0 * 3 + 1] = y; pos[a0 * 3 + 2] = jagZ;
    pos[a1 * 3] = jagX + hw; pos[a1 * 3 + 1] = y; pos[a1 * 3 + 2] = jagZ;
    col[a0 * 3] = 0.65 * bright; col[a0 * 3 + 1] = 0.94 * bright; col[a0 * 3 + 2] = 1.0 * bright;
    col[a1 * 3] = 0.95 * bright; col[a1 * 3 + 1] = 0.98 * bright; col[a1 * 3 + 2] = 1.0 * bright;
    if (i < segs) idx.push(a0, a1, a0 + 2, a1, a1 + 2, a0 + 2);

    const b0 = vertsPerRibbon + i * 2, b1 = b0 + 1;
    pos[b0 * 3] = jagX; pos[b0 * 3 + 1] = y; pos[b0 * 3 + 2] = jagZ - hw;
    pos[b1 * 3] = jagX; pos[b1 * 3 + 1] = y; pos[b1 * 3 + 2] = jagZ + hw;
    col[b0 * 3] = 0.65 * bright; col[b0 * 3 + 1] = 0.94 * bright; col[b0 * 3 + 2] = 1.0 * bright;
    col[b1 * 3] = 0.95 * bright; col[b1 * 3 + 1] = 0.98 * bright; col[b1 * 3 + 2] = 1.0 * bright;
    if (i < segs) idx.push(b0, b1, b0 + 2, b1, b1 + 2, b0 + 2);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.setIndex(idx);
  return geo;
}

/**
 * Jagged, volumetric-looking faceted storm-cloud wedges arranged in a churning broken eyewall spiral
 * (replaces smooth donut tori with angular dark thunderhead banks & subtle cyan eyewall underlighting).
 */
function buildVortexCloudRingGeo(radius: number, tube: number, innerRimGlow: number, seed: number): THREE.BufferGeometry {
  const wedges = Math.max(14, Math.min(26, Math.round(radius / 4.2)));
  const pos: number[] = [];
  const col: number[] = [];

  const pushTri = (
    ax: number, ay: number, az: number,
    bx: number, by: number, bz: number,
    cx: number, cy: number, cz: number,
    r: number, g: number, b: number,
  ): void => {
    pos.push(ax, ay, az, bx, by, bz, cx, cy, cz);
    col.push(r, g, b, r, g, b, r, g, b);
  };

  const pushQuad = (
    a: readonly [number, number, number],
    b: readonly [number, number, number],
    c: readonly [number, number, number],
    d: readonly [number, number, number],
    r: number, g: number, bl: number,
  ): void => {
    pushTri(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2], r, g, bl);
    pushTri(a[0], a[1], a[2], c[0], c[1], c[2], d[0], d[1], d[2], r, g, bl);
  };

  for (let i = 0; i < wedges; i++) {
    const aCenter = (i / wedges) * Math.PI * 2 + (hash01(i, 1, seed, 5) - 0.5) * 0.14;
    const span = ((Math.PI * 2) / wedges) * (0.68 + hash01(i, 2, seed, 9) * 0.42);
    const a0 = aCenter - span * 0.52;
    const a1 = aCenter + span * 0.52;
    const aMid = aCenter + (hash01(i, 3, seed, 13) - 0.5) * span * 0.25;

    const rJitter = (hash01(i, 4, seed, 17) - 0.5) * tube * 0.65;
    const rIn0 = Math.max(12, radius - tube * (0.85 + hash01(i, 5, seed, 21) * 0.35) + rJitter);
    const rIn1 = Math.max(12, radius - tube * (0.72 + hash01(i, 6, seed, 25) * 0.40) + rJitter);
    const rOut0 = radius + tube * (0.78 + hash01(i, 7, seed, 29) * 0.52) + rJitter;
    const rOut1 = radius + tube * (0.68 + hash01(i, 8, seed, 33) * 0.56) + rJitter;
    const rRidge = lerp(rIn0, rOut0, 0.42);

    const yBase = (hash01(i, 9, seed, 37) - 0.5) * tube * 0.48;
    const hLow = tube * (0.42 + hash01(i, 10, seed, 41) * 0.34);
    const hHigh = tube * (0.65 + hash01(i, 11, seed, 45) * 0.48);

    const pt = (ang: number, rad: number, y: number): [number, number, number] => [
      Math.cos(ang) * rad,
      y,
      Math.sin(ang) * rad,
    ];

    // Angular thunderhead wedge with low hanging inner shelf, jagged ridge keel, and dark anvil back
    const inBot0 = pt(a0, rIn0, yBase - hLow * 0.72);
    const inBot1 = pt(a1, rIn1, yBase - hLow * 0.62);
    const inTop0 = pt(a0, rIn0 * 1.04, yBase + hHigh * 0.35);
    const inTop1 = pt(a1, rIn1 * 1.04, yBase + hHigh * 0.45);
    const outBot0 = pt(a0, rOut0, yBase - hLow * 0.25);
    const outBot1 = pt(a1, rOut1, yBase - hLow * 0.32);
    const outTop0 = pt(a0, rOut0 * 1.06, yBase + hHigh * 0.82);
    const outTop1 = pt(a1, rOut1 * 1.06, yBase + hHigh * 0.74);
    const keelMid = pt(aMid, rRidge, yBase - hLow * 1.08);
    const crownMid = pt(aMid, rRidge * 1.05, yBase + hHigh * 1.05);

    const shade = 0.72 + hash01(i, 12, seed, 49) * 0.38;
    // Inner eyewall face catches sharp electric-cyan stormlight against dark charcoal thunderheads
    const rimR = 0.014 * shade + innerRimGlow * 0.055;
    const rimG = 0.026 * shade + innerRimGlow * 0.24;
    const rimB = 0.058 * shade + innerRimGlow * 0.42;

    // Dark thunderhead underside facets (visible looking up from the arena)
    const underR = 0.011 * shade + innerRimGlow * 0.024;
    const underG = 0.019 * shade + innerRimGlow * 0.11;
    const underB = 0.044 * shade + innerRimGlow * 0.21;

    // Deep slate-charcoal shadowed flanks & anvil caps
    const darkR = 0.009 * shade;
    const darkG = 0.015 * shade;
    const darkB = 0.036 * shade;

    // Inner storm cliff wall (glowing cyan rim)
    pushQuad(inBot0, inBot1, inTop1, inTop0, rimR, rimG, rimB);
    // Faceted volumetric under-keel triangles (jagged cloud belly)
    pushTri(inBot0[0], inBot0[1], inBot0[2], keelMid[0], keelMid[1], keelMid[2], inBot1[0], inBot1[1], inBot1[2], rimR * 0.86, rimG * 0.86, rimB * 0.90);
    pushTri(inBot0[0], inBot0[1], inBot0[2], outBot0[0], outBot0[1], outBot0[2], keelMid[0], keelMid[1], keelMid[2], underR, underG, underB);
    pushTri(inBot1[0], inBot1[1], inBot1[2], keelMid[0], keelMid[1], keelMid[2], outBot1[0], outBot1[1], outBot1[2], underR * 0.85, underG * 0.88, underB * 0.92);
    pushTri(outBot0[0], outBot0[1], outBot0[2], outBot1[0], outBot1[1], outBot1[2], keelMid[0], keelMid[1], keelMid[2], darkR * 1.15, darkG * 1.15, darkB * 1.2);
    // Outer wall & jagged upper anvil crown
    pushQuad(outBot1, outBot0, outTop0, outTop1, darkR, darkG, darkB);
    pushTri(inTop0[0], inTop0[1], inTop0[2], inTop1[0], inTop1[1], inTop1[2], crownMid[0], crownMid[1], crownMid[2], underR * 0.9, underG * 0.95, underB * 1.05);
    pushTri(outTop0[0], outTop0[1], outTop0[2], crownMid[0], crownMid[1], crownMid[2], outTop1[0], outTop1[1], outTop1[2], darkR * 0.85, darkG * 0.9, darkB * 0.95);
    // Jagged end caps so gaps between cloud banks read as thick volumetric slabs
    pushQuad(inBot0, inTop0, outTop0, outBot0, darkR * 1.1, darkG * 1.15, darkB * 1.25);
    pushQuad(outBot1, outTop1, inTop1, inBot1, darkR * 1.25, darkG * 1.35, darkB * 1.45);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return geo;
}

/** Tattered obsidian-navy sovereign cloak mantle for the giant Tempest Eye cutscene silhouette. */
function buildTempestMantleGeo(topW: number, botW: number, height: number): THREE.BufferGeometry {
  const segsX = 8;
  const segsY = 6;
  const pos = new Float32Array((segsX + 1) * (segsY + 1) * 3);
  const col = new Float32Array((segsX + 1) * (segsY + 1) * 3);
  const idx: number[] = [];

  for (let iy = 0; iy <= segsY; iy++) {
    const v = iy / segsY;
    const w = lerp(topW, botW, Math.pow(v, 0.82));
    for (let ix = 0; ix <= segsX; ix++) {
      const u = ix / segsX;
      const sx = (u - 0.5) * 2;
      const tatter = v > 0.76 ? Math.abs(Math.sin(u * Math.PI * 5.5)) * 2.8 * ((v - 0.76) / 0.24) : 0;
      const x = sx * w * 0.5;
      const y = -v * height - tatter;
      const z = -Math.cos(sx * Math.PI * 0.5) * (1.2 + v * 2.2) + Math.sin(u * Math.PI * 6) * 0.5 * v;
      const i = iy * (segsX + 1) + ix;
      pos[i * 3] = x; pos[i * 3 + 1] = y; pos[i * 3 + 2] = z;

      const rim = Math.pow(Math.abs(sx), 3.0) * 0.36 + Math.pow(v, 2.5) * 0.42;
      col[i * 3] = 0.012 + rim * 0.07;
      col[i * 3 + 1] = 0.018 + rim * 0.28;
      col[i * 3 + 2] = 0.044 + rim * 0.46;
    }
  }

  for (let iy = 0; iy < segsY; iy++) {
    for (let ix = 0; ix < segsX; ix++) {
      const a = iy * (segsX + 1) + ix;
      const b = a + 1;
      const c = a + segsX + 1;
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

/** Sculpted jagged solar fragment shard with scorched obsidian outer crust and rich molten-gold fractured core. */
function buildSolarFragmentGeo(radius: number, seed: number): THREE.BufferGeometry {
  const geo = new THREE.IcosahedronGeometry(radius, 1);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const count = pos.count;
  const col = new Float32Array(count * 3);

  for (let i = 0; i < count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);
    const len = Math.hypot(x, y, z) || 1;
    const nx = x / len, ny = y / len, nz = z / len;
    const jag = 0.72 + hash01(i, 1, seed, 13) * 0.52;
    x *= jag * 1.15;
    y *= jag * 0.92;
    z *= jag * 0.54;
    pos.setXYZ(i, x, y, z);

    // Crisp volcanic dark-vs-gold contrast: scorched obsidian-crimson outer crust -> glowing molten gold core (<= 2.2)
    const rim = clamp(Math.abs(nx) * 0.55 + Math.abs(ny) * 0.55, 0, 1);
    const heat = 1 - smoothstep(0.28, 0.88, rim);
    const front = smoothstep(-0.35, 0.75, nz);
    const shade = 0.58 + 0.42 * front;
    col[i * 3] = lerp(0.14, 2.12, heat) * shade;
    col[i * 3 + 1] = lerp(0.032, 1.16, heat) * shade;
    col[i * 3 + 2] = lerp(0.014, 0.22, heat) * shade;
  }

  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  pos.needsUpdate = true;
  return geo;
}

export class DomainShift {
  readonly root = new THREE.Group();
  phase: DomainPhase = 'idle';
  cutsceneT = 0;
  intensity = 0;
  splitAmt = 0;
  letterbox = 0;
  flash = 0;
  sourceId: string | number | null = null;
  readonly triggeredIds = new Set<string | number>();

  private readonly scene: THREE.Scene;
  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];

  private readonly moonPivot = new THREE.Group();
  private readonly moonGroup = new THREE.Group();
  private readonly leftHalf = new THREE.Group();
  private readonly rightHalf = new THREE.Group();
  private readonly ringA = new THREE.Group();
  private readonly ringB = new THREE.Group();
  private readonly cleaveGroup = new THREE.Group();
  private readonly cleaveBlade: THREE.Mesh;
  private readonly cleaveTrail: THREE.Mesh;
  private readonly shockA: THREE.Mesh;
  private readonly shockB: THREE.Mesh;
  private readonly cutsceneSwordRoot = new THREE.Group();
  private readonly swordPivot = new THREE.Group();
  private readonly swordGroup = new THREE.Group();
  private readonly swordMoonRing: THREE.Mesh;
  private readonly glintGroup = new THREE.Group();
  private readonly swordSwingArc: THREE.Mesh;
  private readonly mantleGroup = new THREE.Group();
  private readonly riftBeam: THREE.Mesh;
  private readonly riftCore: THREE.Mesh;
  private readonly auraHalo: THREE.Mesh;
  private readonly monolithRoot = new THREE.Group();
  private readonly monoliths: MonolithSpec[] = [];
  private readonly emberMesh: THREE.InstancedMesh;
  private readonly embers: EmberSpec[] = [];
  private readonly debris: DebrisSpec[] = [];

  // Domain 2: Tempest Eye scene graph
  private readonly tempestRoot = new THREE.Group();
  private readonly tempestPivot = new THREE.Group();
  private readonly tempestCutsceneRoot = new THREE.Group();
  private readonly tempestSovereignGroup = new THREE.Group();
  private readonly tempestSovereignHalo = new THREE.Group();
  private readonly tempestHalberdPivot = new THREE.Group();
  private readonly tempestHalberdGroup = new THREE.Group();
  private readonly tempestHalberdRing: THREE.Mesh;
  private readonly tempestGlintGroup = new THREE.Group();
  private readonly tempestVortexGroup = new THREE.Group();
  private readonly tempestVortexRings: TempestVortexRingSpec[] = [];
  private readonly tempestEyeCore: THREE.Mesh;
  private readonly tempestEyeRim: THREE.Mesh;
  private readonly tempestVortexArcsGroup = new THREE.Group();
  private readonly tempestShockA: THREE.Mesh;
  private readonly tempestShockB: THREE.Mesh;
  private readonly tempestFractureGroup = new THREE.Group();
  private readonly tempestPillarRoot = new THREE.Group();
  private readonly tempestPillars: TempestPillarSpec[] = [];
  private readonly tempestShardRoot = new THREE.Group();
  private readonly tempestShards: TempestShardSpec[] = [];

  // Domain 2 animated materials
  private readonly tCloakMat: THREE.MeshBasicMaterial;
  private readonly tArmorMat: THREE.MeshBasicMaterial;
  private readonly tCrownMat: THREE.MeshBasicMaterial;
  private readonly tVisorMat: THREE.MeshBasicMaterial;
  private readonly tHaloMat: THREE.MeshBasicMaterial;
  private readonly tHalberdBodyMat: THREE.MeshBasicMaterial;
  private readonly tHalberdEdgeMat: THREE.MeshBasicMaterial;
  private readonly tHalberdGoldMat: THREE.MeshBasicMaterial;
  private readonly tHalberdShaftMat: THREE.MeshBasicMaterial;
  private readonly tHalberdCoreMat: THREE.MeshBasicMaterial;
  private readonly tGlintMat: THREE.MeshBasicMaterial;
  private readonly tCloudMat: THREE.MeshBasicMaterial;
  private readonly tEyeCoreMat: THREE.MeshBasicMaterial;
  private readonly tEyeRimMat: THREE.MeshBasicMaterial;
  private readonly tVortexArcMat: THREE.MeshBasicMaterial;
  private readonly tShockAMat: THREE.MeshBasicMaterial;
  private readonly tShockBMat: THREE.MeshBasicMaterial;
  private readonly tFractureMat: THREE.MeshBasicMaterial;
  private readonly tShardGlassMat: THREE.MeshBasicMaterial;
  private readonly tShardCoreMat: THREE.MeshBasicMaterial;

  // Domain 3: Solar Crucible — Shattered Sun scene graph
  private readonly solarRoot = new THREE.Group();
  private readonly solarPivot = new THREE.Group();
  private readonly solarSunGroup = new THREE.Group();
  private readonly solarWholeSun: THREE.Mesh;
  private readonly solarEclipseCore: THREE.Mesh;
  private readonly solarCoronaRing: THREE.Mesh;
  private readonly solarCoronaHalo: THREE.Mesh;
  private readonly solarFragments: SolarFragmentSpec[] = [];
  private readonly solarShockA: THREE.Mesh;
  private readonly solarShockB: THREE.Mesh;
  private readonly solarCrackGroup = new THREE.Group();
  private readonly solarCutsceneRoot = new THREE.Group();
  private readonly solarTitanGroup = new THREE.Group();
  private readonly solarTitanRingL = new THREE.Group();
  private readonly solarTitanRingR = new THREE.Group();
  private readonly solarHammerPivot = new THREE.Group();
  private readonly solarHammerGroup = new THREE.Group();
  private readonly solarHammerCoreRing: THREE.Mesh;
  private readonly solarGlintGroup = new THREE.Group();
  private readonly solarChainRoot = new THREE.Group();
  private readonly solarChains: SolarChainSpec[] = [];
  private readonly solarMonolithRoot = new THREE.Group();
  private readonly solarMonoliths: SolarMonolithSpec[] = [];

  // Domain 3 animated materials
  private readonly sWholeSunMat: THREE.MeshBasicMaterial;
  private readonly sEclipseCoreMat: THREE.MeshBasicMaterial;
  private readonly sCoronaRingMat: THREE.MeshBasicMaterial;
  private readonly sCoronaHaloMat: THREE.MeshBasicMaterial;
  private readonly sFragmentMat: THREE.MeshBasicMaterial;
  private readonly sShockAMat: THREE.MeshBasicMaterial;
  private readonly sShockBMat: THREE.MeshBasicMaterial;
  private readonly sCrackMat: THREE.MeshBasicMaterial;
  private readonly sTitanArmorMat: THREE.MeshBasicMaterial;
  private readonly sTitanGoldMat: THREE.MeshBasicMaterial;
  private readonly sTitanVisorMat: THREE.MeshBasicMaterial;
  private readonly sTitanMagmaMat: THREE.MeshBasicMaterial;
  private readonly sHammerShaftMat: THREE.MeshBasicMaterial;
  private readonly sHammerHeadMat: THREE.MeshBasicMaterial;
  private readonly sHammerMagmaMat: THREE.MeshBasicMaterial;
  private readonly sGlintMat: THREE.MeshBasicMaterial;
  private readonly sChainDarkMat: THREE.MeshBasicMaterial;
  private readonly sChainMagmaMat: THREE.MeshBasicMaterial;
  private readonly sMonolithMat: THREE.MeshBasicMaterial;
  private readonly sMonolithEmberMat: THREE.MeshBasicMaterial;

  private _domainId: DomainId = 1;

  // Materials whose opacity/HDR brightness animate per frame
  private readonly moonShellMat: THREE.MeshBasicMaterial;
  private readonly craterMat: THREE.MeshBasicMaterial;
  private readonly fractureMat: THREE.MeshBasicMaterial;
  private readonly fractureCoreMat: THREE.MeshBasicMaterial;
  private readonly ringAMat: THREE.MeshBasicMaterial;
  private readonly ringBMat: THREE.MeshBasicMaterial;
  private readonly cleaveBladeMat: THREE.MeshBasicMaterial;
  private readonly cleaveTrailMat: THREE.MeshBasicMaterial;
  private readonly shockAMat: THREE.MeshBasicMaterial;
  private readonly shockBMat: THREE.MeshBasicMaterial;
  private readonly swordBladeMat: THREE.MeshBasicMaterial;
  private readonly swordEdgeMat: THREE.MeshBasicMaterial;
  private readonly swordGoldMat: THREE.MeshBasicMaterial;
  private readonly swordHiltMat: THREE.MeshBasicMaterial;
  private readonly swordRingMat: THREE.MeshBasicMaterial;
  private readonly swordGlintMat: THREE.MeshBasicMaterial;
  private readonly swordArcMat: THREE.MeshBasicMaterial;
  private readonly mantleCloakMat: THREE.MeshBasicMaterial;
  private readonly mantleEyeMat: THREE.MeshBasicMaterial;
  private readonly mantleCrownMat: THREE.MeshBasicMaterial;
  private readonly riftBeamMat: THREE.MeshBasicMaterial;
  private readonly riftCoreMat: THREE.MeshBasicMaterial;
  private readonly auraHaloMat: THREE.MeshBasicMaterial;
  private readonly monolithMat: THREE.MeshBasicMaterial;
  private readonly runeMat: THREE.MeshBasicMaterial;
  private readonly emberMat: THREE.MeshBasicMaterial;
  private readonly debrisMat: THREE.MeshBasicMaterial;

  private _swordProgress = 0;
  private origin = { x: 0, y: 0, z: 0 };
  private facingYaw = 0;
  private cleavePlayed = false;
  private dissolveT = 0;
  private dissolveStartIntensity = 1;
  private dissolveStartSplit = 1;
  private activeT = 0;
  private maxActiveSec: number | null = null;
  private disposed = false;

  // Scratch math objects for zero per-frame allocations
  private readonly tmpM = new THREE.Matrix4();
  private readonly tmpPos = new THREE.Vector3();
  private readonly tmpQuat = new THREE.Quaternion();
  private readonly tmpScale = new THREE.Vector3();
  private readonly tmpEuler = new THREE.Euler();

  constructor(scene: THREE.Scene) {
    this.scene = scene;
    this.root.frustumCulled = false;
    this.root.visible = false;

    const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => { this.geometries.push(g); return g; };
    const trackMat = <T extends THREE.Material>(m: T): T => { this.materials.push(m); return m; };

    // ---- Shared HDR materials ----
    this.moonShellMat = trackMat(new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, transparent: true, opacity: 1 }));
    this.craterMat = trackMat(new THREE.MeshBasicMaterial({ toneMapped: false, transparent: true, opacity: 1 }));
    this.craterMat.color.setRGB(0.16, 0.14, 0.24);

    // Blazing HDR molten crimson-violet fracture inner face
    this.fractureMat = trackMat(new THREE.MeshBasicMaterial({ toneMapped: false, side: THREE.DoubleSide, transparent: true, opacity: 1 }));
    this.fractureMat.color.setRGB(3.6, 0.35, 0.85);

    this.fractureCoreMat = trackMat(new THREE.MeshBasicMaterial({ toneMapped: false, side: THREE.DoubleSide, transparent: true, opacity: 1 }));
    this.fractureCoreMat.color.setRGB(5.4, 1.45, 2.25);

    this.ringAMat = trackMat(new THREE.MeshBasicMaterial({ toneMapped: false, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false }));
    this.ringAMat.color.setRGB(2.4, 1.85, 3.6);

    this.ringBMat = trackMat(new THREE.MeshBasicMaterial({ toneMapped: false, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false }));
    this.ringBMat.color.setRGB(3.2, 0.55, 1.95);

    this.cleaveBladeMat = trackMat(new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    this.cleaveBladeMat.color.setRGB(6.0, 1.4, 2.2);

    this.cleaveTrailMat = trackMat(new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    this.cleaveTrailMat.color.setRGB(3.8, 0.32, 1.45);

    this.shockAMat = trackMat(new THREE.MeshBasicMaterial({ toneMapped: false, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    this.shockAMat.color.setRGB(5.6, 1.3, 2.1);

    this.shockBMat = trackMat(new THREE.MeshBasicMaterial({ toneMapped: false, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    this.shockBMat.color.setRGB(3.2, 0.45, 2.5);

    this.riftBeamMat = trackMat(new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    this.riftBeamMat.color.setRGB(2.8, 0.28, 1.35);

    this.riftCoreMat = trackMat(new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    this.riftCoreMat.color.setRGB(5.5, 1.65, 2.85);

    this.auraHaloMat = trackMat(new THREE.MeshBasicMaterial({ toneMapped: false, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    this.auraHaloMat.color.setRGB(1.85, 0.22, 0.92);

    this.monolithMat = trackMat(new THREE.MeshBasicMaterial({ toneMapped: false, transparent: true, opacity: 1 }));
    this.monolithMat.color.setRGB(0.06, 0.04, 0.11);

    this.runeMat = trackMat(new THREE.MeshBasicMaterial({ toneMapped: false, transparent: true, opacity: 1 }));
    this.runeMat.color.setRGB(3.4, 0.36, 1.35);

    this.emberMat = trackMat(new THREE.MeshBasicMaterial({ toneMapped: false, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false }));
    this.emberMat.color.setRGB(1, 1, 1);

    this.debrisMat = trackMat(new THREE.MeshBasicMaterial({ toneMapped: false, transparent: true, opacity: 1 }));
    this.debrisMat.color.setRGB(2.4, 0.38, 0.92);

    // Colossal 3D Moon-Cleaver Greatsword + Glint + Swordsman Mantle Silhouette materials
    this.swordBladeMat = trackMat(new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, transparent: true, opacity: 1, side: THREE.DoubleSide }));
    this.swordEdgeMat = trackMat(new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, transparent: true, opacity: 1, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    this.swordEdgeMat.color.setRGB(4.8, 0.85, 1.5);
    this.swordGoldMat = trackMat(new THREE.MeshBasicMaterial({ toneMapped: false, transparent: true, opacity: 1 }));
    this.swordGoldMat.color.setRGB(1.15, 0.86, 0.38);
    this.swordHiltMat = trackMat(new THREE.MeshBasicMaterial({ toneMapped: false, transparent: true, opacity: 1 }));
    this.swordHiltMat.color.setRGB(0.11, 0.08, 0.19);
    this.swordRingMat = trackMat(new THREE.MeshBasicMaterial({ toneMapped: false, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false }));
    this.swordRingMat.color.setRGB(4.2, 1.25, 2.25);
    this.swordGlintMat = trackMat(new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    this.swordGlintMat.color.setRGB(6.5, 2.2, 3.0);
    this.swordArcMat = trackMat(new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    this.swordArcMat.color.setRGB(5.2, 1.05, 2.05);
    this.mantleCloakMat = trackMat(new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, transparent: true, opacity: 0.92, side: THREE.DoubleSide }));
    this.mantleEyeMat = trackMat(new THREE.MeshBasicMaterial({ toneMapped: false, transparent: true, opacity: 1 }));
    this.mantleEyeMat.color.setRGB(6.2, 0.55, 1.15);
    this.mantleCrownMat = trackMat(new THREE.MeshBasicMaterial({ toneMapped: false, transparent: true, opacity: 0.96 }));
    this.mantleCrownMat.color.setRGB(0.95, 0.72, 0.34);

    // ---- 1. Colossal 3D Sculpted Split Moon ----
    this.moonGroup.position.set(0, Math.sin(MOON_ELEV) * MOON_DIST, -Math.cos(MOON_ELEV) * MOON_DIST);
    this.moonGroup.rotation.set(MOON_ELEV, 0, CLEAVE_TILT, 'XYZ');

    const leftShellGeo = trackGeo(buildLunarShellGeo(-1, MOON_R));
    const rightShellGeo = trackGeo(buildLunarShellGeo(1, MOON_R));
    const fractureCapGeo = trackGeo(new THREE.CircleGeometry(MOON_R * 0.985, 20));
    const fractureCoreGeo = trackGeo(new THREE.CircleGeometry(MOON_R * 0.58, 16));
    const craterBoxGeo = trackGeo(new THREE.BoxGeometry(1, 1, 1));
    const seamToothGeo = trackGeo(new THREE.BoxGeometry(2.6, 5.8, 3.2));

    const populateHalf = (half: THREE.Group, shellGeo: THREE.BufferGeometry, side: -1 | 1): void => {
      half.add(new THREE.Mesh(shellGeo, this.moonShellMat));

      const cap = new THREE.Mesh(fractureCapGeo, this.fractureMat);
      cap.rotation.y = side < 0 ? Math.PI * 0.5 : -Math.PI * 0.5;
      cap.position.x = side * 0.35;
      half.add(cap);

      const core = new THREE.Mesh(fractureCoreGeo, this.fractureCoreMat);
      core.rotation.y = side < 0 ? Math.PI * 0.5 : -Math.PI * 0.5;
      core.position.x = side * 0.05;
      half.add(core);

      // Sculpted dark lunar crater ridges & plates
      for (let i = 0; i < 6; i++) {
        const seed = side < 0 ? 11 + i * 7 : 53 + i * 7;
        const lat = (hash01(i, 1, seed, 3) - 0.5) * 1.9;
        const lon = (0.25 + hash01(i, 2, seed, 5) * 0.65) * Math.PI * 0.5;
        const clat = Math.cos(lat);
        const cx = side * Math.sin(lon) * clat * (MOON_R - 0.8);
        const cy = Math.sin(lat) * (MOON_R - 0.8);
        const cz = Math.cos(lon) * clat * (MOON_R - 0.8);
        const crater = new THREE.Mesh(craterBoxGeo, this.craterMat);
        const w = 4.2 + hash01(i, 3, seed, 9) * 6.5;
        crater.scale.set(w, w * 0.72, 2.4);
        crater.position.set(cx, cy, cz);
        crater.lookAt(cx * 2, cy * 2, cz * 2);
        half.add(crater);
      }

      // Glowing jagged fracture teeth along the cleaved edge
      for (let i = 0; i < 6; i++) {
        const a = ((i + 0.5) / 6 - 0.5) * Math.PI * 0.82;
        const tooth = new THREE.Mesh(seamToothGeo, this.fractureCoreMat);
        tooth.position.set(side * 0.8, Math.sin(a) * (MOON_R * 0.93), Math.cos(a) * (MOON_R * 0.93));
        tooth.rotation.set(a * 0.4, 0, side * 0.25);
        half.add(tooth);
      }
    };

    populateHalf(this.leftHalf, leftShellGeo, -1);
    populateHalf(this.rightHalf, rightShellGeo, 1);
    this.moonGroup.add(this.leftHalf, this.rightHalf);

    // Fractured lunar debris drifting in the split seam
    const debrisGeo = trackGeo(new THREE.IcosahedronGeometry(2.6, 0));
    for (let i = 0; i < DEBRIS_COUNT; i++) {
      const side: -1 | 1 = i % 2 === 0 ? -1 : 1;
      const mesh = new THREE.Mesh(debrisGeo, this.debrisMat);
      const sc = 0.55 + hash01(i, 4, 17, 13) * 1.15;
      mesh.scale.set(sc * 0.7, sc * 1.35, sc * 0.85);
      mesh.visible = false;
      this.moonGroup.add(mesh);
      this.debris.push({
        mesh,
        side,
        baseY: (hash01(i, 1, 19, 7) - 0.5) * MOON_R * 1.65,
        baseZ: (hash01(i, 2, 23, 11) - 0.5) * MOON_R * 0.7,
        driftX: 3.5 + hash01(i, 3, 29, 17) * 13,
        driftY: (hash01(i, 5, 31, 19) - 0.5) * 14,
        spinX: (hash01(i, 6, 37, 23) - 0.5) * 1.8,
        spinY: (hash01(i, 7, 41, 29) - 0.5) * 1.8,
        phase: hash01(i, 8, 43, 31) * Math.PI * 2,
      });
    }

    // Concentric Rotating Celestial Astrolabe Rings
    const ringAGeo = trackGeo(new THREE.TorusGeometry(MOON_R * 1.46, 0.95, 8, 64));
    const ringBGeo = trackGeo(new THREE.TorusGeometry(MOON_R * 1.82, 0.72, 8, 72));
    const pipGeo = trackGeo(new THREE.BoxGeometry(2.4, 5.2, 1.4));

    this.ringA.add(new THREE.Mesh(ringAGeo, this.ringAMat));
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const pip = new THREE.Mesh(pipGeo, this.ringAMat);
      pip.position.set(Math.cos(a) * MOON_R * 1.46, Math.sin(a) * MOON_R * 1.46, 0);
      pip.rotation.z = a + Math.PI * 0.5;
      this.ringA.add(pip);
    }

    this.ringB.add(new THREE.Mesh(ringBGeo, this.ringBMat));
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const pip = new THREE.Mesh(pipGeo, this.ringBMat);
      pip.scale.set(0.85, 0.75, 0.85);
      pip.position.set(Math.cos(a) * MOON_R * 1.82, Math.sin(a) * MOON_R * 1.82, 0);
      pip.rotation.z = a + Math.PI * 0.5;
      this.ringB.add(pip);
    }
    this.moonGroup.add(this.ringA, this.ringB);

    // Distant eclipse aura ring behind the moon
    const auraGeo = trackGeo(new THREE.RingGeometry(MOON_R * 1.05, MOON_R * 2.55, 48));
    this.auraHalo = new THREE.Mesh(auraGeo, this.auraHaloMat);
    this.auraHalo.position.set(0, 0, -28);
    this.moonGroup.add(this.auraHalo);

    // ---- 3a. Persistent Astral Rift Tear between the split moon halves ----
    const riftBeamGeo = trackGeo(buildRiftSpindleGeo(24, MOON_R * 4.4));
    const riftCoreGeo = trackGeo(buildRiftSpindleGeo(7.5, MOON_R * 4.1));
    this.riftBeam = new THREE.Mesh(riftBeamGeo, this.riftBeamMat);
    this.riftCore = new THREE.Mesh(riftCoreGeo, this.riftCoreMat);
    this.riftCore.position.z = 1.5;
    this.riftBeam.visible = false;
    this.riftCore.visible = false;
    this.moonGroup.add(this.riftBeam, this.riftCore);

    // ---- 2. Colossal 3D Horizon Cleave Slash Blade & Shockwave Rings ----
    this.cleaveGroup.position.copy(this.moonGroup.position);
    this.cleaveGroup.rotation.copy(this.moonGroup.rotation);

    const bladeGeo = trackGeo(buildCleaveBladeGeo(145, 168, Math.PI * 0.88, 36));
    const trailGeo = trackGeo(buildCleaveBladeGeo(128, 162, Math.PI * 0.96, 36));
    this.cleaveBlade = new THREE.Mesh(bladeGeo, this.cleaveBladeMat);
    this.cleaveTrail = new THREE.Mesh(trailGeo, this.cleaveTrailMat);
    // Align crescent sweep along the moon's local vertical cleave line (X = 0)
    this.cleaveBlade.rotation.z = Math.PI * 0.5;
    this.cleaveTrail.rotation.z = Math.PI * 0.5;
    this.cleaveBlade.position.z = 26;
    this.cleaveTrail.position.z = 22;

    const shockGeoA = trackGeo(new THREE.RingGeometry(0.84, 1.0, 56));
    const shockGeoB = trackGeo(new THREE.RingGeometry(0.88, 1.0, 56));
    this.shockA = new THREE.Mesh(shockGeoA, this.shockAMat);
    this.shockB = new THREE.Mesh(shockGeoB, this.shockBMat);
    this.shockA.position.z = 16;
    this.shockB.position.z = 12;
    this.shockB.rotation.set(0.32, -0.24, 0);

    this.cleaveGroup.add(this.cleaveTrail, this.cleaveBlade, this.shockA, this.shockB);
    this.cleaveGroup.visible = false;

    // ---- 2b. Colossal 3D Moon-Cleaver Greatsword + Glint + Cloaked Swordsman Silhouette ----
    this.cutsceneSwordRoot.position.set(0, Math.sin(SWORD_ELEV) * SWORD_DIST, -Math.cos(SWORD_ELEV) * SWORD_DIST);
    this.cutsceneSwordRoot.rotation.set(SWORD_ELEV, 0, 0, 'XYZ');

    // Sculpted 26-unit Crescent Greatsword (`swordGroup`)
    const moonBladeGeo = trackGeo(buildMoonCleaverBladeGeo(26, 3.6, 0.72));
    const moonEdgeGeo = trackGeo(buildMoonCleaverEdgeGeo(26, 3.6));
    const fullerRuneGeo = trackGeo(new THREE.BoxGeometry(0.32, 18.5, 0.22));
    const guardWingGeo = trackGeo(new THREE.BoxGeometry(4.4, 1.05, 1.1));
    const guardCoreGeo = trackGeo(new THREE.OctahedronGeometry(1.45, 0));
    const moonRingGeo = trackGeo(new THREE.TorusGeometry(2.35, 0.24, 8, 32));
    const hiltShaftGeo = trackGeo(new THREE.CylinderGeometry(0.54, 0.62, 6.2, 8));
    const hiltBandGeo = trackGeo(new THREE.TorusGeometry(0.66, 0.12, 6, 16));
    const pommelGeo = trackGeo(new THREE.OctahedronGeometry(1.18, 0));

    this.swordGroup.add(new THREE.Mesh(moonBladeGeo, this.swordBladeMat));
    this.swordGroup.add(new THREE.Mesh(moonEdgeGeo, this.swordEdgeMat));
    const fullerRune = new THREE.Mesh(fullerRuneGeo, this.swordRingMat);
    fullerRune.position.set(0.55, 11.2, 0.56);
    this.swordGroup.add(fullerRune);

    // Gilded eclipse crossguard with swept crescent wings & rotating glowing moon-ring
    const guardL = new THREE.Mesh(guardWingGeo, this.swordGoldMat);
    guardL.position.set(-2.35, 0.35, 0);
    guardL.rotation.z = -0.34;
    const guardR = new THREE.Mesh(guardWingGeo, this.swordGoldMat);
    guardR.position.set(2.35, 0.35, 0);
    guardR.rotation.z = 0.34;
    const guardCore = new THREE.Mesh(guardCoreGeo, this.swordGoldMat);
    guardCore.position.set(0, 0.1, 0);
    this.swordMoonRing = new THREE.Mesh(moonRingGeo, this.swordRingMat);
    this.swordMoonRing.position.set(0, 0.15, 0.15);
    this.swordGroup.add(guardL, guardR, guardCore, this.swordMoonRing);

    // Wrapped hilt + gilded wrap rings + heavy pommel
    const hilt = new THREE.Mesh(hiltShaftGeo, this.swordHiltMat);
    hilt.position.set(0, -3.2, 0);
    this.swordGroup.add(hilt);
    for (let i = 0; i < 4; i++) {
      const band = new THREE.Mesh(hiltBandGeo, this.swordGoldMat);
      band.position.set(0, -1.2 - i * 1.3, 0);
      band.rotation.x = Math.PI * 0.5;
      this.swordGroup.add(band);
    }
    const pommel = new THREE.Mesh(pommelGeo, this.swordGoldMat);
    pommel.position.set(0, -6.7, 0);
    this.swordGroup.add(pommel);

    // 4-point HDR Crossguard Star-Glint Flare (`glintGroup`)
    const glintHorizGeo = trackGeo(buildDiamondBeamGeo(26, 2.2));
    const glintVertGeo = trackGeo(buildDiamondBeamGeo(22, 1.9));
    const glintCoreGeo = trackGeo(new THREE.OctahedronGeometry(1.6, 0));
    const glintH = new THREE.Mesh(glintHorizGeo, this.swordGlintMat);
    const glintV = new THREE.Mesh(glintVertGeo, this.swordGlintMat);
    glintV.rotation.z = Math.PI * 0.5;
    const glintCore = new THREE.Mesh(glintCoreGeo, this.swordGlintMat);
    this.glintGroup.add(glintH, glintV, glintCore);
    this.glintGroup.position.set(0, 0.25, 1.35);
    this.glintGroup.visible = false;
    this.swordGroup.add(this.glintGroup);

    // Sword swing afterimage arc ribbon
    const swordArcGeo = trackGeo(buildCleaveBladeGeo(18, 28, Math.PI * 0.86, 24));
    this.swordSwingArc = new THREE.Mesh(swordArcGeo, this.swordArcMat);
    this.swordSwingArc.position.set(0, 4, 1.2);
    this.swordSwingArc.rotation.z = -0.32;
    this.swordSwingArc.visible = false;

    this.swordPivot.position.set(0, -3.5, 2.5);
    this.swordPivot.add(this.swordGroup);

    // Looming dark astral Swordsman Mantle Silhouette behind the hilt
    const cloakGeo = trackGeo(buildMantleCloakGeo(11.5, 20.5, 23.5));
    const hoodGeo = trackGeo(new THREE.ConeGeometry(4.4, 7.6, 7));
    const shoulderGeo = trackGeo(new THREE.BoxGeometry(5.8, 2.4, 3.2));
    const eyeGeo = trackGeo(new THREE.BoxGeometry(1.45, 0.34, 0.3));
    const hornGeo = trackGeo(new THREE.ConeGeometry(0.62, 5.4, 5));

    const cloak = new THREE.Mesh(cloakGeo, this.mantleCloakMat);
    cloak.position.set(0, 7.2, 0);
    const hood = new THREE.Mesh(hoodGeo, this.mantleCloakMat);
    hood.position.set(0, 10.6, 0.4);
    const shL = new THREE.Mesh(shoulderGeo, this.mantleCloakMat);
    shL.position.set(-5.8, 6.9, 0.4);
    shL.rotation.z = 0.28;
    const shR = new THREE.Mesh(shoulderGeo, this.mantleCloakMat);
    shR.position.set(5.8, 6.9, 0.4);
    shR.rotation.z = -0.28;

    // Blazing twin crimson eyes inside the dark hood
    const eyeL = new THREE.Mesh(eyeGeo, this.mantleEyeMat);
    eyeL.position.set(-1.15, 9.5, 2.45);
    eyeL.rotation.z = -0.18;
    const eyeR = new THREE.Mesh(eyeGeo, this.mantleEyeMat);
    eyeR.position.set(1.15, 9.5, 2.45);
    eyeR.rotation.z = 0.18;

    // Crescent horn crown above the silhouette
    const hornL = new THREE.Mesh(hornGeo, this.mantleCrownMat);
    hornL.position.set(-2.55, 13.6, 0.9);
    hornL.rotation.z = 0.42;
    const hornR = new THREE.Mesh(hornGeo, this.mantleCrownMat);
    hornR.position.set(2.55, 13.6, 0.9);
    hornR.rotation.z = -0.42;
    const crownHalo = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(2.8, 0.18, 6, 28, Math.PI * 1.25)), this.swordRingMat);
    crownHalo.position.set(0, 14.2, 0.5);
    crownHalo.rotation.z = Math.PI * 0.875;

    this.mantleGroup.add(cloak, hood, shL, shR, eyeL, eyeR, hornL, hornR, crownHalo);
    this.mantleGroup.position.set(0, -8.5, -7.5);

    this.cutsceneSwordRoot.add(this.mantleGroup, this.swordPivot, this.swordSwingArc);
    this.cutsceneSwordRoot.visible = false;

    this.moonPivot.add(this.moonGroup, this.cleaveGroup, this.cutsceneSwordRoot);
    this.root.add(this.moonPivot);

    // ---- 3b. 18 Floating Obsidian Domain Monoliths circling the horizon ----
    const pillarGeo = trackGeo(new THREE.CylinderGeometry(2.3, 4.1, 1, 6));
    const capGeo = trackGeo(new THREE.OctahedronGeometry(3.0, 0));
    const bandGeo = trackGeo(new THREE.CylinderGeometry(3.45, 3.65, 1.5, 6));

    for (let i = 0; i < MONOLITH_COUNT; i++) {
      const g = new THREE.Group();
      const angle = (i / MONOLITH_COUNT) * Math.PI * 2 + (hash01(i, 1, 71, 3) - 0.5) * 0.16;
      const radius = 115 + hash01(i, 2, 73, 5) * 45;
      const height = 24 + hash01(i, 3, 79, 7) * 26;

      const spire = new THREE.Mesh(pillarGeo, this.monolithMat);
      spire.scale.set(1, height, 1);
      g.add(spire);

      const bandLow = new THREE.Mesh(bandGeo, this.runeMat);
      bandLow.position.y = -height * 0.14;
      const bandHigh = new THREE.Mesh(bandGeo, this.runeMat);
      bandHigh.scale.set(0.82, 0.9, 0.82);
      bandHigh.position.y = height * 0.24;
      g.add(bandLow, bandHigh);

      const cap = new THREE.Mesh(capGeo, this.runeMat);
      cap.position.y = height * 0.5 + 4.4;
      g.add(cap);

      g.rotation.z = (hash01(i, 4, 83, 11) - 0.5) * 0.14;
      this.monolithRoot.add(g);
      this.monoliths.push({
        group: g,
        cap,
        angle,
        radius,
        baseY: -12 + hash01(i, 5, 89, 13) * 20,
        bobAmp: 1.6 + hash01(i, 6, 97, 17) * 2.4,
        bobFreq: 0.45 + hash01(i, 7, 101, 19) * 0.45,
        phase: hash01(i, 8, 103, 23) * Math.PI * 2,
        riseDelay: hash01(i, 9, 107, 29) * 0.65,
        orbitSpeed: (i % 2 === 0 ? 1 : -1) * (0.012 + hash01(i, 10, 109, 31) * 0.014),
      });
    }
    this.root.add(this.monolithRoot);

    // ---- 3c. 72 Rising Glowing Astral Embers ----
    const emberGeo = trackGeo(new THREE.OctahedronGeometry(0.42, 0));
    this.emberMesh = new THREE.InstancedMesh(emberGeo, this.emberMat, EMBER_COUNT);
    this.emberMesh.frustumCulled = false;
    const c = new THREE.Color();
    for (let i = 0; i < EMBER_COUNT; i++) {
      const warm = hash01(i, 1, 131, 7) > 0.45;
      if (warm) c.setRGB(3.6, 0.55, 1.55);
      else c.setRGB(2.4, 1.45, 3.8);
      this.emberMesh.setColorAt(i, c);
      this.embers.push({
        angle: hash01(i, 2, 137, 11) * Math.PI * 2,
        radius: 18 + hash01(i, 3, 139, 13) * 76,
        yOff: hash01(i, 4, 149, 17) * 92,
        riseSpeed: 3.8 + hash01(i, 5, 151, 19) * 7.2,
        orbitSpeed: (hash01(i, 6, 157, 23) - 0.5) * 0.24,
        scale: 0.55 + hash01(i, 7, 163, 29) * 0.95,
        spinSpeed: 1.2 + hash01(i, 8, 167, 31) * 2.4,
        phase: hash01(i, 9, 173, 37) * Math.PI * 2,
      });
    }
    if (this.emberMesh.instanceColor) this.emberMesh.instanceColor.needsUpdate = true;
    this.root.add(this.emberMesh);

    // =========================================================================
    // DOMAIN 2: TEMPEST EYE (Sovereign + 28-unit Halberd + Overhead Storm Vortex
    //           + 8 Sky-to-Ground Lightning Pillars + 16 Orbiting Storm-Glass Shards)
    // =========================================================================
    this.tCloakMat = trackMat(new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, transparent: true, opacity: 0.96, side: THREE.DoubleSide }));
    this.tArmorMat = trackMat(new THREE.MeshBasicMaterial({ toneMapped: false, transparent: true, opacity: 0.98 }));
    this.tArmorMat.color.setRGB(0.024, 0.036, 0.078);
    this.tCrownMat = trackMat(new THREE.MeshBasicMaterial({ toneMapped: false, transparent: true, opacity: 0.98 }));
    this.tCrownMat.color.setRGB(0.42, 0.52, 0.68);
    this.tVisorMat = trackMat(new THREE.MeshBasicMaterial({ toneMapped: false, transparent: true, opacity: 1 }));
    this.tVisorMat.color.setRGB(0.55, 1.72, 2.12);
    this.tHaloMat = trackMat(new THREE.MeshBasicMaterial({ toneMapped: false, transparent: true, opacity: 0.88, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    this.tHaloMat.color.setRGB(0.28, 1.42, 1.98);

    this.tHalberdBodyMat = trackMat(new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, transparent: true, opacity: 1, side: THREE.DoubleSide }));
    this.tHalberdEdgeMat = trackMat(new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, transparent: true, opacity: 1, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    this.tHalberdEdgeMat.color.setRGB(0.40, 1.50, 2.02);
    this.tHalberdGoldMat = trackMat(new THREE.MeshBasicMaterial({ toneMapped: false, transparent: true, opacity: 1 }));
    this.tHalberdGoldMat.color.setRGB(0.76, 0.58, 0.20);
    this.tHalberdShaftMat = trackMat(new THREE.MeshBasicMaterial({ toneMapped: false, transparent: true, opacity: 1 }));
    this.tHalberdShaftMat.color.setRGB(0.024, 0.038, 0.082);
    this.tHalberdCoreMat = trackMat(new THREE.MeshBasicMaterial({ toneMapped: false, transparent: true, opacity: 1, blending: THREE.AdditiveBlending, depthWrite: false }));
    this.tHalberdCoreMat.color.setRGB(1.88, 1.48, 0.46);
    this.tGlintMat = trackMat(new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    this.tGlintMat.color.setRGB(0.62, 1.78, 2.15);

    this.tCloudMat = trackMat(new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, transparent: true, opacity: 0.96, side: THREE.DoubleSide }));
    this.tEyeCoreMat = trackMat(new THREE.MeshBasicMaterial({ toneMapped: false, transparent: true, opacity: 0.88, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    this.tEyeCoreMat.color.setRGB(0.22, 0.82, 1.28);
    this.tEyeRimMat = trackMat(new THREE.MeshBasicMaterial({ toneMapped: false, transparent: true, opacity: 0.92, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    this.tEyeRimMat.color.setRGB(1.58, 1.32, 0.48);
    this.tVortexArcMat = trackMat(new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, transparent: true, opacity: 0.90, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    this.tVortexArcMat.color.setRGB(0.48, 1.60, 2.05);
    this.tShockAMat = trackMat(new THREE.MeshBasicMaterial({ toneMapped: false, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    this.tShockAMat.color.setRGB(0.55, 1.68, 2.10);
    this.tShockBMat = trackMat(new THREE.MeshBasicMaterial({ toneMapped: false, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    this.tShockBMat.color.setRGB(1.62, 1.32, 0.46);
    this.tFractureMat = trackMat(new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    this.tFractureMat.color.setRGB(0.62, 1.76, 2.15);

    this.tShardGlassMat = trackMat(new THREE.MeshBasicMaterial({ toneMapped: false, transparent: true, opacity: 0.92 }));
    this.tShardGlassMat.color.setRGB(0.022, 0.046, 0.095);
    this.tShardCoreMat = trackMat(new THREE.MeshBasicMaterial({ toneMapped: false, transparent: true, opacity: 0.92, blending: THREE.AdditiveBlending, depthWrite: false }));
    this.tShardCoreMat.color.setRGB(0.36, 1.36, 1.88);

    // ---- 2A. Giant 3D Tempest Sovereign Silhouette + 28-unit Blazing Lightning Halberd ----
    this.tempestCutsceneRoot.position.set(
      0,
      Math.sin(TEMPEST_SOVEREIGN_ELEV) * TEMPEST_SOVEREIGN_DIST,
      -Math.cos(TEMPEST_SOVEREIGN_ELEV) * TEMPEST_SOVEREIGN_DIST,
    );
    this.tempestCutsceneRoot.rotation.set(TEMPEST_SOVEREIGN_ELEV * 0.72, 0, 0, 'XYZ');

    // Giant Tempest Sovereign Silhouette
    const tCloakGeo = trackGeo(buildTempestMantleGeo(12.5, 22.0, 26.0));
    const tTorsoGeo = trackGeo(new THREE.BoxGeometry(9.2, 11.5, 4.6));
    const tHelmGeo = trackGeo(new THREE.BoxGeometry(4.6, 5.4, 4.8));
    const tVisorGeo = trackGeo(new THREE.BoxGeometry(3.8, 0.72, 0.45));
    const tShoulderGeo = trackGeo(new THREE.BoxGeometry(6.8, 3.0, 3.8));
    const tCoilGeo = trackGeo(new THREE.TorusGeometry(1.85, 0.34, 6, 16));
    const tHornGeo = trackGeo(new THREE.ConeGeometry(0.76, 6.4, 5));
    const tHaloSegGeo = trackGeo(new THREE.TorusGeometry(12.5, 0.48, 6, 12, (Math.PI * 2) / 8 - 0.18));

    const tCloak = new THREE.Mesh(tCloakGeo, this.tCloakMat);
    tCloak.position.set(0, 8.2, -1.8);
    const tTorso = new THREE.Mesh(tTorsoGeo, this.tArmorMat);
    tTorso.position.set(0, 3.2, 0);
    const tHelm = new THREE.Mesh(tHelmGeo, this.tArmorMat);
    tHelm.position.set(0, 11.4, 0.5);
    const tVisor = new THREE.Mesh(tVisorGeo, this.tVisorMat);
    tVisor.position.set(0, 11.5, 3.0);

    const tShL = new THREE.Mesh(tShoulderGeo, this.tArmorMat);
    tShL.position.set(-7.2, 7.8, 0.4);
    tShL.rotation.z = 0.28;
    const tShR = new THREE.Mesh(tShoulderGeo, this.tArmorMat);
    tShR.position.set(7.2, 7.8, 0.4);
    tShR.rotation.z = -0.28;

    const tCoilL = new THREE.Mesh(tCoilGeo, this.tHaloMat);
    tCoilL.position.set(-9.4, 10.2, 0.4);
    tCoilL.rotation.set(Math.PI * 0.5, 0.34, 0);
    const tCoilR = new THREE.Mesh(tCoilGeo, this.tHaloMat);
    tCoilR.position.set(9.4, 10.2, 0.4);
    tCoilR.rotation.set(Math.PI * 0.5, -0.34, 0);

    const tHornL = new THREE.Mesh(tHornGeo, this.tCrownMat);
    tHornL.position.set(-2.9, 15.6, 0.8);
    tHornL.rotation.z = 0.44;
    const tHornR = new THREE.Mesh(tHornGeo, this.tCrownMat);
    tHornR.position.set(2.9, 15.6, 0.8);
    tHornR.rotation.z = -0.44;

    for (let i = 0; i < 8; i++) {
      const seg = new THREE.Mesh(tHaloSegGeo, this.tHaloMat);
      seg.rotation.z = (i / 8) * Math.PI * 2 + 0.09;
      this.tempestSovereignHalo.add(seg);
    }
    this.tempestSovereignHalo.position.set(0, 8.8, -4.5);

    this.tempestSovereignGroup.add(
      tCloak, tTorso, tHelm, tVisor, tShL, tShR, tCoilL, tCoilR, tHornL, tHornR, this.tempestSovereignHalo,
    );
    this.tempestSovereignGroup.position.set(0, -9.0, -7.0);

    // Colossal 28-unit Blazing Twin-Pronged Lightning Halberd (`tempestHalberdGroup`)
    // Butt spike (-6.5..-4.5) + shaft (-4.5..+11.5) + inductor (+11.5) + twin prongs & core (+11.5..+21.5) = 28.0 units!
    const tShaftGeo = trackGeo(new THREE.CylinderGeometry(0.46, 0.54, 16.0, 8));
    const tButtGeo = trackGeo(new THREE.ConeGeometry(0.85, 2.0, 5));
    const tShaftBandGeo = trackGeo(new THREE.TorusGeometry(0.62, 0.12, 6, 14));
    const tCollarGeo = trackGeo(new THREE.OctahedronGeometry(1.55, 0));
    const tInductorGeo = trackGeo(new THREE.TorusGeometry(2.65, 0.28, 8, 28));
    const tCoreSpireGeo = trackGeo(new THREE.ConeGeometry(0.82, 10.0, 6));
    const tProngLGeo = trackGeo(buildTempestHalberdProngGeo(-1, 9.8, 2.65, 2.05, 0.52));
    const tProngRGeo = trackGeo(buildTempestHalberdProngGeo(1, 9.8, 2.65, 2.05, 0.52));
    const tEdgeLGeo = trackGeo(buildTempestHalberdEdgeGeo(-1, 9.8, 2.65, 2.05));
    const tEdgeRGeo = trackGeo(buildTempestHalberdEdgeGeo(1, 9.8, 2.65, 2.05));

    const tShaft = new THREE.Mesh(tShaftGeo, this.tHalberdShaftMat);
    tShaft.position.set(0, 3.5, 0);
    this.tempestHalberdGroup.add(tShaft);

    for (let i = 0; i < 4; i++) {
      const band = new THREE.Mesh(tShaftBandGeo, this.tHalberdGoldMat);
      band.position.set(0, -2.5 + i * 3.8, 0);
      band.rotation.x = Math.PI * 0.5;
      this.tempestHalberdGroup.add(band);
    }

    const tButt = new THREE.Mesh(tButtGeo, this.tHalberdGoldMat);
    tButt.position.set(0, -5.5, 0);
    tButt.rotation.x = Math.PI;
    const tCollar = new THREE.Mesh(tCollarGeo, this.tHalberdGoldMat);
    tCollar.position.set(0, 11.5, 0);
    this.tempestHalberdRing = new THREE.Mesh(tInductorGeo, this.tHaloMat);
    this.tempestHalberdRing.position.set(0, 11.5, 0);

    const tCoreSpire = new THREE.Mesh(tCoreSpireGeo, this.tHalberdCoreMat);
    tCoreSpire.position.set(0, 16.5, 0);
    const tProngL = new THREE.Mesh(tProngLGeo, this.tHalberdBodyMat);
    tProngL.position.set(0, 11.5, 0);
    const tProngR = new THREE.Mesh(tProngRGeo, this.tHalberdBodyMat);
    tProngR.position.set(0, 11.5, 0);
    const tEdgeL = new THREE.Mesh(tEdgeLGeo, this.tHalberdEdgeMat);
    tEdgeL.position.set(0, 11.5, 0);
    const tEdgeR = new THREE.Mesh(tEdgeRGeo, this.tHalberdEdgeMat);
    tEdgeR.position.set(0, 11.5, 0);

    // 4-point electric star-glint at the halberd inductor collar
    const tGlintH = new THREE.Mesh(trackGeo(buildDiamondBeamGeo(28, 2.4)), this.tGlintMat);
    const tGlintV = new THREE.Mesh(trackGeo(buildDiamondBeamGeo(24, 2.0)), this.tGlintMat);
    tGlintV.rotation.z = Math.PI * 0.5;
    const tGlintCore = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(1.7, 0)), this.tGlintMat);
    this.tempestGlintGroup.add(tGlintH, tGlintV, tGlintCore);
    this.tempestGlintGroup.position.set(0, 11.8, 1.6);
    this.tempestGlintGroup.visible = false;

    this.tempestHalberdGroup.add(
      tButt, tCollar, this.tempestHalberdRing, tCoreSpire,
      tProngL, tProngR, tEdgeL, tEdgeR, this.tempestGlintGroup,
    );
    this.tempestHalberdPivot.position.set(4.5, -4.0, 2.5);
    this.tempestHalberdPivot.add(this.tempestHalberdGroup);

    this.tempestCutsceneRoot.add(this.tempestSovereignGroup, this.tempestHalberdPivot);
    this.tempestCutsceneRoot.visible = false;
    this.tempestPivot.add(this.tempestCutsceneRoot);
    this.tempestRoot.add(this.tempestPivot);

    // ---- 2B. Persistent Overhead Tempest Eye Vortex (multi-ring cloud funnel + blazing eye + rotating lightning arcs) ----
    this.tempestVortexGroup.position.set(0, TEMPEST_VORTEX_Y, 0);
    this.tempestVortexGroup.rotation.set(0.06, 0, -0.04);

    const vortexRingSpecs = [
      { radius: 26, tube: 7.5, y: -12, rimGlow: 1.05, spin: 0.78, bob: 1.1 },
      { radius: 44, tube: 10.5, y: -5, rimGlow: 0.78, spin: -0.52, bob: 1.5 },
      { radius: 66, tube: 13.5, y: 3, rimGlow: 0.52, spin: 0.36, bob: 1.9 },
      { radius: 92, tube: 16.5, y: 12, rimGlow: 0.32, spin: -0.24, bob: 2.3 },
      { radius: 122, tube: 20.0, y: 22, rimGlow: 0.18, spin: 0.16, bob: 2.8 },
    ];
    for (let i = 0; i < vortexRingSpecs.length; i++) {
      const s = vortexRingSpecs[i];
      const ringGeo = trackGeo(buildVortexCloudRingGeo(s.radius, s.tube, s.rimGlow, 19 + i * 17));
      const mesh = new THREE.Mesh(ringGeo, this.tCloudMat);
      mesh.position.y = s.y;
      this.tempestVortexGroup.add(mesh);
      this.tempestVortexRings.push({
        mesh,
        spinSpeed: s.spin,
        baseY: s.y,
        bobAmp: s.bob,
        phase: i * 1.35,
      });
    }

    // Blazing cyan-gold electric eye core directly overhead (facing downward toward arena)
    const eyeCoreGeo = trackGeo(new THREE.CircleGeometry(21.5, 32));
    eyeCoreGeo.rotateX(Math.PI * 0.5);
    this.tempestEyeCore = new THREE.Mesh(eyeCoreGeo, this.tEyeCoreMat);
    this.tempestEyeCore.position.y = -15;

    const eyeRimGeo = trackGeo(new THREE.TorusGeometry(22.5, 1.55, 8, 48));
    eyeRimGeo.rotateX(Math.PI * 0.5);
    this.tempestEyeRim = new THREE.Mesh(eyeRimGeo, this.tEyeRimMat);
    this.tempestEyeRim.position.y = -14.5;
    this.tempestVortexGroup.add(this.tempestEyeCore, this.tempestEyeRim);

    // 8 Rotating jagged lightning arcs spiraling inside the overhead Tempest Eye Vortex
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const arcGeo = trackGeo(buildJaggedBoltGeo(46 + (i % 3) * 14, 1.65, 5.2, 10, 211 + i * 19));
      const arc = new THREE.Mesh(arcGeo, this.tVortexArcMat);
      const r = 34 + (i % 3) * 18;
      arc.position.set(Math.cos(a) * r, -9 + (i % 3) * 5, Math.sin(a) * r);
      arc.rotation.set(Math.PI * 0.44, -a + 0.65, 0.28);
      this.tempestVortexArcsGroup.add(arc);
    }
    this.tempestVortexGroup.add(this.tempestVortexArcsGroup);

    // Impact sky-fracture shockwave rings & radial fracture bolts overhead
    const tShockAGeo = trackGeo(new THREE.RingGeometry(0.84, 1.0, 56));
    tShockAGeo.rotateX(Math.PI * 0.5);
    const tShockBGeo = trackGeo(new THREE.RingGeometry(0.88, 1.0, 56));
    tShockBGeo.rotateX(Math.PI * 0.5);
    this.tempestShockA = new THREE.Mesh(tShockAGeo, this.tShockAMat);
    this.tempestShockA.position.y = -18;
    this.tempestShockA.visible = false;
    this.tempestShockB = new THREE.Mesh(tShockBGeo, this.tShockBMat);
    this.tempestShockB.position.y = -16;
    this.tempestShockB.visible = false;

    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + 0.25;
      const rayGeo = trackGeo(buildJaggedBoltGeo(110, 2.8, 7.5, 12, 311 + i * 23));
      const ray = new THREE.Mesh(rayGeo, this.tFractureMat);
      ray.position.set(Math.cos(a) * 58, -16, Math.sin(a) * 58);
      ray.rotation.set(Math.PI * 0.5, -a + Math.PI * 0.5, 0);
      this.tempestFractureGroup.add(ray);
    }
    this.tempestFractureGroup.visible = false;

    this.tempestVortexGroup.add(this.tempestShockA, this.tempestShockB, this.tempestFractureGroup);
    this.tempestRoot.add(this.tempestVortexGroup);

    // ---- 2C. 8 Towering Jagged Sky-to-Ground Lightning Pillars around the Arena Perimeter ----
    const pillarRingGeo = trackGeo(new THREE.RingGeometry(3.2, 7.6, 24));
    pillarRingGeo.rotateX(-Math.PI * 0.5);

    for (let i = 0; i < TEMPEST_PILLAR_COUNT; i++) {
      const g = new THREE.Group();
      const angle = (i / TEMPEST_PILLAR_COUNT) * Math.PI * 2 + (hash01(i, 1, 401, 5) - 0.5) * 0.18;
      const radius = 74 + hash01(i, 2, 409, 7) * 28;
      const height = 156;

      const coreMat = trackMat(new THREE.MeshBasicMaterial({
        vertexColors: true, toneMapped: false, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
      }));
      coreMat.color.setRGB(0.66, 1.78, 2.15);

      const sheathMat = trackMat(new THREE.MeshBasicMaterial({
        vertexColors: true, toneMapped: false, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
      }));
      sheathMat.color.setRGB(0.18, 0.86, 1.56);

      const ringMat = trackMat(new THREE.MeshBasicMaterial({
        toneMapped: false, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
      }));
      ringMat.color.setRGB(0.42, 1.42, 1.96);

      const coreGeo = trackGeo(buildJaggedBoltGeo(height, 1.35, 5.4, 14, 503 + i * 29));
      const sheathGeo = trackGeo(buildJaggedBoltGeo(height, 4.2, 6.6, 12, 541 + i * 31));
      const coreMesh = new THREE.Mesh(coreGeo, coreMat);
      coreMesh.position.y = 48;
      const sheathMesh = new THREE.Mesh(sheathGeo, sheathMat);
      sheathMesh.position.y = 48;
      const ringMesh = new THREE.Mesh(pillarRingGeo, ringMat);
      ringMesh.position.y = -24;

      g.add(sheathMesh, coreMesh, ringMesh);
      g.position.set(Math.cos(angle) * radius, 0, Math.sin(angle) * radius);
      this.tempestPillarRoot.add(g);

      this.tempestPillars.push({
        group: g,
        coreMesh,
        sheathMesh,
        ringMesh,
        coreMat,
        sheathMat,
        ringMat,
        angle,
        radius,
        phase: (i / TEMPEST_PILLAR_COUNT) * 3.2 + hash01(i, 3, 419, 11) * 0.6,
        period: 2.6 + hash01(i, 4, 421, 13) * 1.4,
      });
    }
    this.tempestRoot.add(this.tempestPillarRoot);

    // ---- 2D. 16 Floating Storm-Glass Monolith Shards Slowly Orbiting the Arena ----
    const shardOuterGeo = trackGeo(new THREE.OctahedronGeometry(3.8, 0));
    const shardCoreGeo = trackGeo(new THREE.OctahedronGeometry(1.75, 0));
    const shardRingGeo = trackGeo(new THREE.TorusGeometry(4.4, 0.24, 6, 18));

    for (let i = 0; i < TEMPEST_SHARD_COUNT; i++) {
      const g = new THREE.Group();
      const angle = (i / TEMPEST_SHARD_COUNT) * Math.PI * 2 + (hash01(i, 1, 601, 3) - 0.5) * 0.16;
      const radius = 96 + hash01(i, 2, 607, 5) * 48;
      const hScale = 2.6 + hash01(i, 3, 613, 7) * 2.8;
      const wScale = 0.72 + hash01(i, 4, 617, 11) * 0.55;

      const crystal = new THREE.Mesh(shardOuterGeo, this.tShardGlassMat);
      crystal.scale.set(wScale, hScale, wScale);
      const core = new THREE.Mesh(shardCoreGeo, this.tShardCoreMat);
      core.scale.set(wScale * 0.7, hScale * 0.85, wScale * 0.7);
      const ring = new THREE.Mesh(shardRingGeo, this.tShardCoreMat);
      ring.scale.set(wScale * 0.9, wScale * 0.9, wScale * 0.9);
      ring.rotation.set(Math.PI * 0.45, 0.3, 0);

      g.add(crystal, core, ring);
      g.rotation.z = (hash01(i, 5, 619, 13) - 0.5) * 0.22;
      this.tempestShardRoot.add(g);

      this.tempestShards.push({
        group: g,
        core,
        angle,
        radius,
        baseY: -4 + hash01(i, 6, 631, 17) * 34,
        bobAmp: 1.8 + hash01(i, 7, 641, 19) * 2.8,
        bobFreq: 0.42 + hash01(i, 8, 643, 23) * 0.46,
        orbitSpeed: (i % 2 === 0 ? 1 : -1) * (0.014 + hash01(i, 9, 647, 29) * 0.016),
        spinSpeed: (i % 2 === 0 ? 1 : -1) * (0.35 + hash01(i, 10, 653, 31) * 0.45),
        phase: hash01(i, 11, 659, 37) * Math.PI * 2,
        riseDelay: hash01(i, 12, 661, 41) * 0.55,
      });
    }
    this.tempestRoot.add(this.tempestShardRoot);
    this.tempestRoot.visible = false;
    this.root.add(this.tempestRoot);

    // =========================================================================
    // DOMAIN 3: SOLAR CRUCIBLE — SHATTERED SUN (Crucible Titan + 28-unit Molten Warhammer
    //           + 5 Drifting Solar Fragments around Volcanic Eclipse-Core & Golden Corona
    //           + 6 Towering Molten Obsidian Forge-Chains + 14 Rising Ember Monoliths)
    // =========================================================================
    this.sWholeSunMat = trackMat(new THREE.MeshBasicMaterial({ toneMapped: false, transparent: true, opacity: 1 }));
    this.sWholeSunMat.color.setRGB(2.15, 1.24, 0.26);

    this.sEclipseCoreMat = trackMat(new THREE.MeshBasicMaterial({ toneMapped: false, transparent: true, opacity: 0.98 }));
    this.sEclipseCoreMat.color.setRGB(0.016, 0.006, 0.006);

    this.sCoronaRingMat = trackMat(new THREE.MeshBasicMaterial({
      toneMapped: false, transparent: true, opacity: 0.92, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
    }));
    this.sCoronaRingMat.color.setRGB(2.15, 1.12, 0.20);

    this.sCoronaHaloMat = trackMat(new THREE.MeshBasicMaterial({
      toneMapped: false, transparent: true, opacity: 0.54, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
    }));
    this.sCoronaHaloMat.color.setRGB(1.24, 0.38, 0.06);

    this.sFragmentMat = trackMat(new THREE.MeshBasicMaterial({
      vertexColors: true, toneMapped: false, transparent: true, opacity: 1, side: THREE.DoubleSide,
    }));

    this.sShockAMat = trackMat(new THREE.MeshBasicMaterial({
      toneMapped: false, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
    }));
    this.sShockAMat.color.setRGB(2.20, 1.16, 0.22);

    this.sShockBMat = trackMat(new THREE.MeshBasicMaterial({
      toneMapped: false, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
    }));
    this.sShockBMat.color.setRGB(1.82, 0.54, 0.09);

    this.sCrackMat = trackMat(new THREE.MeshBasicMaterial({
      vertexColors: true, toneMapped: false, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
    }));
    this.sCrackMat.color.setRGB(2.22, 1.32, 0.28);

    this.sTitanArmorMat = trackMat(new THREE.MeshBasicMaterial({ toneMapped: false, transparent: true, opacity: 0.98 }));
    this.sTitanArmorMat.color.setRGB(0.032, 0.020, 0.022);

    this.sTitanGoldMat = trackMat(new THREE.MeshBasicMaterial({ toneMapped: false, transparent: true, opacity: 0.98 }));
    this.sTitanGoldMat.color.setRGB(0.86, 0.58, 0.18);

    this.sTitanVisorMat = trackMat(new THREE.MeshBasicMaterial({ toneMapped: false, transparent: true, opacity: 1 }));
    this.sTitanVisorMat.color.setRGB(2.05, 1.52, 0.48);

    this.sTitanMagmaMat = trackMat(new THREE.MeshBasicMaterial({
      toneMapped: false, transparent: true, opacity: 0.92, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
    }));
    this.sTitanMagmaMat.color.setRGB(1.92, 0.70, 0.12);

    this.sHammerShaftMat = trackMat(new THREE.MeshBasicMaterial({ toneMapped: false, transparent: true, opacity: 1 }));
    this.sHammerShaftMat.color.setRGB(0.036, 0.022, 0.024);

    this.sHammerHeadMat = trackMat(new THREE.MeshBasicMaterial({ toneMapped: false, transparent: true, opacity: 1 }));
    this.sHammerHeadMat.color.setRGB(0.044, 0.026, 0.028);

    this.sHammerMagmaMat = trackMat(new THREE.MeshBasicMaterial({
      toneMapped: false, transparent: true, opacity: 1, blending: THREE.AdditiveBlending, depthWrite: false,
    }));
    this.sHammerMagmaMat.color.setRGB(2.05, 0.78, 0.14);

    this.sGlintMat = trackMat(new THREE.MeshBasicMaterial({
      vertexColors: true, toneMapped: false, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
    }));
    this.sGlintMat.color.setRGB(2.20, 1.50, 0.42);

    this.sChainDarkMat = trackMat(new THREE.MeshBasicMaterial({ toneMapped: false, transparent: true, opacity: 0.96 }));
    this.sChainDarkMat.color.setRGB(0.030, 0.018, 0.020);

    this.sChainMagmaMat = trackMat(new THREE.MeshBasicMaterial({
      toneMapped: false, transparent: true, opacity: 0.90, blending: THREE.AdditiveBlending, depthWrite: false,
    }));
    this.sChainMagmaMat.color.setRGB(1.82, 0.56, 0.09);

    this.sMonolithMat = trackMat(new THREE.MeshBasicMaterial({ toneMapped: false, transparent: true, opacity: 0.96 }));
    this.sMonolithMat.color.setRGB(0.026, 0.016, 0.018);

    this.sMonolithEmberMat = trackMat(new THREE.MeshBasicMaterial({
      toneMapped: false, transparent: true, opacity: 0.92, blending: THREE.AdditiveBlending, depthWrite: false,
    }));
    this.sMonolithEmberMat.color.setRGB(1.88, 0.64, 0.10);

    // ---- 3A. Overhead Shattered Sun: Whole Sun -> 5 Drifting Solar Fragments + Dark Volcanic Eclipse-Core + Golden Corona ----
    this.solarSunGroup.position.set(
      0,
      Math.sin(SOLAR_SUN_ELEV) * SOLAR_SUN_DIST,
      -Math.cos(SOLAR_SUN_ELEV) * SOLAR_SUN_DIST,
    );
    this.solarSunGroup.rotation.set(SOLAR_SUN_ELEV, 0, 0, 'XYZ');

    const wholeSunGeo = trackGeo(new THREE.SphereGeometry(SOLAR_SUN_R, 24, 18));
    this.solarWholeSun = new THREE.Mesh(wholeSunGeo, this.sWholeSunMat);
    this.solarSunGroup.add(this.solarWholeSun);

    const eclipseCoreGeo = trackGeo(new THREE.SphereGeometry(SOLAR_SUN_R * 0.72, 22, 16));
    this.solarEclipseCore = new THREE.Mesh(eclipseCoreGeo, this.sEclipseCoreMat);
    this.solarEclipseCore.visible = false;
    this.solarSunGroup.add(this.solarEclipseCore);

    const coronaRingGeo = trackGeo(new THREE.TorusGeometry(SOLAR_SUN_R * 0.92, 3.2, 10, 56));
    this.solarCoronaRing = new THREE.Mesh(coronaRingGeo, this.sCoronaRingMat);
    this.solarSunGroup.add(this.solarCoronaRing);

    const coronaHaloGeo = trackGeo(new THREE.RingGeometry(SOLAR_SUN_R * 0.98, SOLAR_SUN_R * 2.35, 48));
    this.solarCoronaHalo = new THREE.Mesh(coronaHaloGeo, this.sCoronaHaloMat);
    this.solarCoronaHalo.position.z = -18;
    this.solarSunGroup.add(this.solarCoronaHalo);

    // 5 Drifting Blazing Solar Fragments cracking radially outward around the eclipse-core
    for (let i = 0; i < SOLAR_FRAGMENT_COUNT; i++) {
      const fg = new THREE.Group();
      const angle = (i / SOLAR_FRAGMENT_COUNT) * Math.PI * 2 + 0.32;
      const fragR = 14.5 + hash01(i, 1, 701, 5) * 6.5;
      const fragGeo = trackGeo(buildSolarFragmentGeo(fragR, 719 + i * 29));
      const shard = new THREE.Mesh(fragGeo, this.sFragmentMat);
      fg.add(shard);
      // Glowing ember tail rib attached to each fragment
      const tailGeo = trackGeo(new THREE.OctahedronGeometry(fragR * 0.42, 0));
      const tail = new THREE.Mesh(tailGeo, this.sCoronaRingMat);
      tail.position.set(-Math.cos(angle) * fragR * 0.55, -Math.sin(angle) * fragR * 0.55, -2.5);
      fg.add(tail);
      fg.visible = false;
      this.solarSunGroup.add(fg);

      this.solarFragments.push({
        group: fg,
        angle,
        driftDist: SOLAR_SUN_R * (1.28 + hash01(i, 2, 727, 7) * 0.48),
        driftZ: (hash01(i, 3, 733, 11) - 0.5) * 24,
        spinX: (i % 2 === 0 ? 1 : -1) * (0.28 + hash01(i, 4, 739, 13) * 0.25),
        spinY: (i % 2 === 0 ? -1 : 1) * (0.34 + hash01(i, 5, 743, 17) * 0.28),
        spinZ: (hash01(i, 6, 751, 19) - 0.5) * 0.45,
        bobAmp: 2.2 + hash01(i, 7, 757, 23) * 2.4,
        phase: hash01(i, 8, 761, 29) * Math.PI * 2,
      });
    }

    // Impact golden-amber shockwave rings & 5-way solar shatter crack rays
    const sShockAGeo = trackGeo(new THREE.RingGeometry(0.84, 1.0, 56));
    const sShockBGeo = trackGeo(new THREE.RingGeometry(0.88, 1.0, 56));
    this.solarShockA = new THREE.Mesh(sShockAGeo, this.sShockAMat);
    this.solarShockA.position.z = 16;
    this.solarShockA.visible = false;
    this.solarShockB = new THREE.Mesh(sShockBGeo, this.sShockBMat);
    this.solarShockB.position.z = 12;
    this.solarShockB.rotation.set(0.28, -0.22, 0);
    this.solarShockB.visible = false;

    for (let i = 0; i < SOLAR_FRAGMENT_COUNT; i++) {
      const a = (i / SOLAR_FRAGMENT_COUNT) * Math.PI * 2 + 0.32;
      const crackGeo = trackGeo(buildJaggedBoltGeo(118, 3.2, 6.4, 12, 809 + i * 23));
      const ray = new THREE.Mesh(crackGeo, this.sCrackMat);
      ray.position.set(Math.cos(a) * 46, Math.sin(a) * 46, 14);
      ray.rotation.z = a - Math.PI * 0.5;
      this.solarCrackGroup.add(ray);
    }
    this.solarCrackGroup.visible = false;
    this.solarSunGroup.add(this.solarShockA, this.solarShockB, this.solarCrackGroup);

    // ---- 3B. Giant 3D Crucible Titan Silhouette + 28-unit Molten Warhammer ----
    this.solarCutsceneRoot.position.set(
      0,
      Math.sin(SOLAR_TITAN_ELEV) * SOLAR_TITAN_DIST,
      -Math.cos(SOLAR_TITAN_ELEV) * SOLAR_TITAN_DIST,
    );
    this.solarCutsceneRoot.rotation.set(SOLAR_TITAN_ELEV * 0.72, 0, 0, 'XYZ');

    const sTorsoGeo = trackGeo(new THREE.BoxGeometry(12.2, 13.5, 6.2));
    const sFurnaceGeo = trackGeo(new THREE.OctahedronGeometry(3.2, 1));
    const sHelmGeo = trackGeo(new THREE.BoxGeometry(5.6, 6.4, 5.8));
    const sVisorHGeo = trackGeo(new THREE.BoxGeometry(4.2, 0.78, 0.55));
    const sVisorVGeo = trackGeo(new THREE.BoxGeometry(0.84, 3.4, 0.55));
    const sPauldronGeo = trackGeo(new THREE.BoxGeometry(8.2, 5.2, 6.8));
    const sSpikeGeo = trackGeo(new THREE.ConeGeometry(0.95, 5.8, 5));
    const sChainRingGeo = trackGeo(new THREE.TorusGeometry(9.2, 0.52, 6, 28));

    const sTorso = new THREE.Mesh(sTorsoGeo, this.sTitanArmorMat);
    sTorso.position.set(0, 3.6, 0);
    const sFurnace = new THREE.Mesh(sFurnaceGeo, this.sTitanMagmaMat);
    sFurnace.position.set(0, 5.0, 3.5);
    const sHelm = new THREE.Mesh(sHelmGeo, this.sTitanArmorMat);
    sHelm.position.set(0, 13.0, 0.4);
    const sVisorH = new THREE.Mesh(sVisorHGeo, this.sTitanVisorMat);
    sVisorH.position.set(0, 13.6, 3.4);
    const sVisorV = new THREE.Mesh(sVisorVGeo, this.sTitanVisorMat);
    sVisorV.position.set(0, 12.1, 3.4);

    const sPaulL = new THREE.Mesh(sPauldronGeo, this.sTitanArmorMat);
    sPaulL.position.set(-8.8, 8.6, 0.3);
    sPaulL.rotation.z = 0.22;
    const sPaulR = new THREE.Mesh(sPauldronGeo, this.sTitanArmorMat);
    sPaulR.position.set(8.8, 8.6, 0.3);
    sPaulR.rotation.z = -0.22;

    const sCrownCenter = new THREE.Mesh(sSpikeGeo, this.sTitanGoldMat);
    sCrownCenter.position.set(0, 18.2, 1.0);
    const sCrownL = new THREE.Mesh(sSpikeGeo, this.sTitanGoldMat);
    sCrownL.scale.setScalar(0.8);
    sCrownL.position.set(-2.6, 17.4, 0.8);
    sCrownL.rotation.z = 0.32;
    const sCrownR = new THREE.Mesh(sSpikeGeo, this.sTitanGoldMat);
    sCrownR.scale.setScalar(0.8);
    sCrownR.position.set(2.6, 17.4, 0.8);
    sCrownR.rotation.z = -0.32;

    const sSpL = new THREE.Mesh(sSpikeGeo, this.sTitanGoldMat);
    sSpL.position.set(-12.6, 11.4, 0.3);
    sSpL.rotation.z = 0.65;
    const sSpR = new THREE.Mesh(sSpikeGeo, this.sTitanGoldMat);
    sSpR.position.set(12.6, 11.4, 0.3);
    sSpR.rotation.z = -0.65;

    this.solarTitanRingL.add(new THREE.Mesh(sChainRingGeo, this.sTitanMagmaMat));
    this.solarTitanRingL.position.set(-9.4, 10.6, -5.2);
    this.solarTitanRingR.add(new THREE.Mesh(sChainRingGeo, this.sTitanMagmaMat));
    this.solarTitanRingR.position.set(9.4, 10.6, -5.2);

    this.solarTitanGroup.add(
      sTorso, sFurnace, sHelm, sVisorH, sVisorV, sPaulL, sPaulR,
      sCrownCenter, sCrownL, sCrownR, sSpL, sSpR,
      this.solarTitanRingL, this.solarTitanRingR,
    );
    this.solarTitanGroup.position.set(0, -10.5, -7.5);

    // Colossal 28-unit Molten Crucible Warhammer (`solarHammerGroup`)
    // Pommel (-6.5..-4.5) + shaft (-4.5..+14.5) + twin anvil head (+14.5..+19.5) + top spike (+19.5..+21.5) = 28.0 units!
    const sShaftGeo = trackGeo(new THREE.CylinderGeometry(0.56, 0.66, 19.0, 8));
    const sPommelGeo = trackGeo(new THREE.ConeGeometry(1.0, 2.0, 5));
    const sBandGeo = trackGeo(new THREE.TorusGeometry(0.76, 0.16, 6, 14));
    const sHeadGeo = trackGeo(new THREE.BoxGeometry(10.8, 5.2, 4.6));
    const sHeadTrimGeo = trackGeo(new THREE.BoxGeometry(1.2, 5.6, 5.0));
    const sHeadFaceGeo = trackGeo(new THREE.BoxGeometry(0.5, 4.2, 3.8));
    const sHeadVeinGeo = trackGeo(new THREE.BoxGeometry(9.2, 0.9, 4.9));
    const sCoreRingGeo = trackGeo(new THREE.TorusGeometry(3.2, 0.34, 8, 28));
    const sTopPikeGeo = trackGeo(new THREE.ConeGeometry(1.25, 2.4, 4));

    const sShaft = new THREE.Mesh(sShaftGeo, this.sHammerShaftMat);
    sShaft.position.set(0, 5.0, 0);
    this.solarHammerGroup.add(sShaft);

    for (let i = 0; i < 4; i++) {
      const band = new THREE.Mesh(sBandGeo, this.sTitanGoldMat);
      band.position.set(0, -2.5 + i * 4.4, 0);
      band.rotation.x = Math.PI * 0.5;
      this.solarHammerGroup.add(band);
    }

    const sPommel = new THREE.Mesh(sPommelGeo, this.sTitanGoldMat);
    sPommel.position.set(0, -5.5, 0);
    sPommel.rotation.x = Math.PI;

    const sHead = new THREE.Mesh(sHeadGeo, this.sHammerHeadMat);
    sHead.position.set(0, 17.0, 0);
    const sTrimL = new THREE.Mesh(sHeadTrimGeo, this.sTitanGoldMat);
    sTrimL.position.set(-3.4, 17.0, 0);
    const sTrimR = new THREE.Mesh(sHeadTrimGeo, this.sTitanGoldMat);
    sTrimR.position.set(3.4, 17.0, 0);
    const sFaceL = new THREE.Mesh(sHeadFaceGeo, this.sHammerMagmaMat);
    sFaceL.position.set(-5.55, 17.0, 0);
    const sFaceR = new THREE.Mesh(sHeadFaceGeo, this.sHammerMagmaMat);
    sFaceR.position.set(5.55, 17.0, 0);
    const sVein = new THREE.Mesh(sHeadVeinGeo, this.sHammerMagmaMat);
    sVein.position.set(0, 17.0, 0);

    this.solarHammerCoreRing = new THREE.Mesh(sCoreRingGeo, this.sHammerMagmaMat);
    this.solarHammerCoreRing.position.set(0, 17.0, 0);

    const sTopPike = new THREE.Mesh(sTopPikeGeo, this.sTitanGoldMat);
    sTopPike.position.set(0, 20.6, 0);

    const sGlintH = new THREE.Mesh(trackGeo(buildDiamondBeamGeo(30, 2.6)), this.sGlintMat);
    const sGlintV = new THREE.Mesh(trackGeo(buildDiamondBeamGeo(25, 2.2)), this.sGlintMat);
    sGlintV.rotation.z = Math.PI * 0.5;
    const sGlintCore = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(1.9, 0)), this.sGlintMat);
    this.solarGlintGroup.add(sGlintH, sGlintV, sGlintCore);
    this.solarGlintGroup.position.set(0, 17.0, 2.8);
    this.solarGlintGroup.visible = false;

    this.solarHammerGroup.add(
      sPommel, sHead, sTrimL, sTrimR, sFaceL, sFaceR, sVein,
      this.solarHammerCoreRing, sTopPike, this.solarGlintGroup,
    );
    this.solarHammerPivot.position.set(5.2, -5.0, 3.0);
    this.solarHammerPivot.add(this.solarHammerGroup);

    this.solarCutsceneRoot.add(this.solarTitanGroup, this.solarHammerPivot);
    this.solarCutsceneRoot.visible = false;

    this.solarPivot.add(this.solarSunGroup, this.solarCutsceneRoot);
    this.solarRoot.add(this.solarPivot);

    // ---- 3C. 6 Towering Molten Obsidian Forge-Chains Descending from the Sky around Arena Perimeter ----
    const chainLinkOuterGeo = trackGeo(new THREE.TorusGeometry(3.4, 0.95, 6, 14));
    const chainLinkCoreGeo = trackGeo(new THREE.TorusGeometry(3.4, 0.36, 5, 14));
    const chainAnchorGeo = trackGeo(new THREE.OctahedronGeometry(5.2, 0));

    for (let i = 0; i < SOLAR_CHAIN_COUNT; i++) {
      const g = new THREE.Group();
      const angle = (i / SOLAR_CHAIN_COUNT) * Math.PI * 2 + (hash01(i, 1, 821, 5) - 0.5) * 0.16;
      const radius = 82 + hash01(i, 2, 823, 7) * 26;
      const linkCount = 24;
      const spacing = 7.4;

      for (let k = 0; k < linkCount; k++) {
        const y = -28 + k * spacing;
        const link = new THREE.Mesh(chainLinkOuterGeo, this.sChainDarkMat);
        link.position.y = y;
        link.scale.set(0.85, 1.35, 0.85);
        link.rotation.y = (k % 2) * (Math.PI * 0.5);
        g.add(link);

        if (k % 3 === 0) {
          const glow = new THREE.Mesh(chainLinkCoreGeo, this.sChainMagmaMat);
          glow.position.y = y;
          glow.scale.set(0.88, 1.38, 0.88);
          glow.rotation.y = (k % 2) * (Math.PI * 0.5);
          g.add(glow);
        }
      }

      const anchor = new THREE.Mesh(chainAnchorGeo, this.sChainMagmaMat);
      anchor.position.y = -28;
      g.add(anchor);
      g.position.set(Math.cos(angle) * radius, 0, Math.sin(angle) * radius);
      this.solarChainRoot.add(g);

      this.solarChains.push({
        group: g,
        angle,
        radius,
        swayAmp: 0.03 + hash01(i, 3, 827, 11) * 0.03,
        swayFreq: 0.45 + hash01(i, 4, 829, 13) * 0.35,
        phase: hash01(i, 5, 839, 17) * Math.PI * 2,
        dropDelay: hash01(i, 6, 853, 19) * 0.5,
      });
    }
    this.solarRoot.add(this.solarChainRoot);

    // ---- 3D. 14 Floating Glowing Ember Monoliths Slowly Drifting Upward ----
    const sMonoPillarGeo = trackGeo(new THREE.CylinderGeometry(2.0, 3.6, 1, 6));
    const sMonoBandGeo = trackGeo(new THREE.CylinderGeometry(3.0, 3.2, 1.4, 6));
    const sMonoCapGeo = trackGeo(new THREE.OctahedronGeometry(2.7, 0));

    for (let i = 0; i < SOLAR_MONOLITH_COUNT; i++) {
      const g = new THREE.Group();
      const angle = (i / SOLAR_MONOLITH_COUNT) * Math.PI * 2 + (hash01(i, 1, 907, 3) - 0.5) * 0.18;
      const radius = 98 + hash01(i, 2, 911, 5) * 52;
      const height = 18 + hash01(i, 3, 919, 7) * 22;

      const body = new THREE.Mesh(sMonoPillarGeo, this.sMonolithMat);
      body.scale.set(1, height, 1);
      g.add(body);

      const bandLow = new THREE.Mesh(sMonoBandGeo, this.sMonolithEmberMat);
      bandLow.position.y = -height * 0.16;
      const bandHigh = new THREE.Mesh(sMonoBandGeo, this.sMonolithEmberMat);
      bandHigh.scale.set(0.84, 0.85, 0.84);
      bandHigh.position.y = height * 0.22;
      g.add(bandLow, bandHigh);

      const cap = new THREE.Mesh(sMonoCapGeo, this.sMonolithEmberMat);
      cap.position.y = height * 0.5 + 3.8;
      g.add(cap);

      g.rotation.z = (hash01(i, 4, 929, 11) - 0.5) * 0.16;
      this.solarMonolithRoot.add(g);

      this.solarMonoliths.push({
        group: g,
        cap,
        angle,
        radius,
        yOffset: hash01(i, 5, 937, 13) * 96,
        riseSpeed: 2.2 + hash01(i, 6, 941, 17) * 2.6,
        orbitSpeed: (i % 2 === 0 ? 1 : -1) * (0.010 + hash01(i, 7, 947, 19) * 0.012),
        spinSpeed: (i % 2 === 0 ? 1 : -1) * (0.28 + hash01(i, 8, 953, 23) * 0.35),
        phase: hash01(i, 9, 967, 29) * Math.PI * 2,
      });
    }
    this.solarRoot.add(this.solarMonolithRoot);
    this.solarRoot.visible = false;
    this.root.add(this.solarRoot);

    this.root.traverse((obj) => { obj.frustumCulled = false; });
    this.scene.add(this.root);
  }

  /** Active bespoke domain ID: 1 = Sundered Moon, 2 = Tempest Eye, 3 = Solar Crucible. */
  get domainId(): DomainId {
    return this._domainId;
  }

  /** 0..1 cleave swing / halberd throw progress during the cutscene. */
  get swordProgress(): number {
    return this._swordProgress;
  }

  trigger(
    origin: { x: number; y: number; z: number },
    facingYaw: number,
    sourceId: string | number,
    audio?: DomainAudio,
    maxActiveSec?: number,
    domainId: DomainId = 1,
  ): boolean {
    if (this.disposed) return false;
    if (this.phase === 'cutscene' || this.phase === 'active') return false;
    if (typeof sourceId === 'number' && this.triggeredIds.has(sourceId)) return false;

    this._domainId = domainId;
    this.phase = 'cutscene';
    this.cutsceneT = 0;
    this.dissolveT = 0;
    this.activeT = 0;
    this.cleavePlayed = false;
    this._swordProgress = 0;
    this.intensity = 0;
    this.splitAmt = 0;
    this.letterbox = 0;
    this.flash = 0;
    this.origin.x = origin.x;
    this.origin.y = origin.y;
    this.origin.z = origin.z;
    // Boss callers emit faceYaw = atan2(boss.x - player.x, boss.z - player.z) where (sin, cos) points player -> boss.
    // Three.js camera & domain skybox pivots treat local -Z as forward (-sin(yaw), -cos(yaw)), so add PI to align.
    this.facingYaw = facingYaw + Math.PI;
    this.sourceId = sourceId;
    this.maxActiveSec = maxActiveSec ?? null;
    if (typeof sourceId === 'number') this.triggeredIds.add(sourceId);

    const isTempest = domainId === 2;
    const isSolar = domainId === 3;
    this.moonPivot.visible = domainId === 1;
    this.monolithRoot.visible = domainId === 1;
    this.emberMesh.visible = domainId === 1;
    this.tempestRoot.visible = isTempest;
    this.solarRoot.visible = isSolar;

    this.root.visible = true;
    audio?.play('moon_charge', 0.95, isTempest ? 1.15 : isSolar ? 0.85 : 1);
    return true;
  }

  endDomain(audio?: DomainAudio): void {
    if (this.phase !== 'active' && this.phase !== 'cutscene') return;
    this.phase = 'dissolving';
    this.dissolveT = 0;
    this.dissolveStartIntensity = this.intensity;
    this.dissolveStartSplit = this.splitAmt;
    this.letterbox = 0;
    this.flash = 0;
    audio?.play('domain_shatter', 0.9, 1);
  }

  update(
    dt: number,
    time: number,
    camPos: { x: number; y: number; z: number },
    activeBoss: DomainBoss | null,
    audio?: DomainAudio,
  ): void {
    if (this.disposed) return;
    const step = Math.max(0, dt);

    // Auto-trigger ONLY when the Cleft-Moon Duelist (`b_moonsword`) drops to <= 55% HP
    if (
      this.phase === 'idle' &&
      activeBoss &&
      activeBoss.key === AUTO_BOSS_KEY &&
      activeBoss.hp > 0 &&
      activeBoss.maxHp >= AUTO_BOSS_MAX_HP &&
      activeBoss.hp / activeBoss.maxHp <= AUTO_BOSS_HP_RATIO &&
      !this.triggeredIds.has(activeBoss.id)
    ) {
      const yaw = Math.atan2(activeBoss.x - camPos.x, activeBoss.z - camPos.z);
      this.trigger({ x: activeBoss.x, y: activeBoss.y, z: activeBoss.z }, yaw, activeBoss.id, audio);
    }

    if (this.phase === 'idle') {
      if (this.root.visible) this.root.visible = false;
      this.intensity = 0;
      this.splitAmt = 0;
      this.letterbox = 0;
      this.flash = 0;
      this._swordProgress = 0;
      return;
    }

    if (this.phase === 'cutscene') {
      this.cutsceneT += step;
      const t = this.cutsceneT;
      const isTempest = this._domainId === 2;
      const isSolar = this._domainId === 3;
      const cutsceneDur = isTempest ? TEMPEST_CUTSCENE_DUR : isSolar ? SOLAR_CUTSCENE_DUR : CUTSCENE_DUR;

      if (isTempest) {
        if (!this.cleavePlayed && t >= TEMPEST_IMPACT) {
          this.cleavePlayed = true;
          audio?.play('moon_cleave', 1.0, 1.15);
        }

        // Halberd skyward hurl progress (0..1 across 1.88s -> 2.28s)
        if (t < TEMPEST_THROW_START) {
          this._swordProgress = 0;
        } else if (t < TEMPEST_THROW_END) {
          const tu = clamp((t - TEMPEST_THROW_START) / (TEMPEST_THROW_END - TEMPEST_THROW_START), 0, 1);
          this._swordProgress = 1 - Math.pow(1 - tu, 3.0);
        } else {
          this._swordProgress = 1;
        }

        const preStorm = smoothstep(0, 1.45, t) * 0.56 + smoothstep(1.45, TEMPEST_IMPACT, t) * 0.16;
        const postStorm = smoothstep(TEMPEST_IMPACT, 3.25, t) * 0.28;
        this.intensity = clamp(preStorm + postStorm, 0, 1);

        // Overhead Tempest Eye vortex rip-open expansion after sky impact (2.20s -> 4.25s)
        if (t >= TEMPEST_IMPACT) {
          const u = clamp((t - TEMPEST_IMPACT) / 2.05, 0, 1);
          this.splitAmt = 1 - Math.pow(1 - u, 3);
        } else {
          this.splitAmt = 0;
        }

        // Blinding electric-cyan sky fracture flash on impact (~2.20s)
        if (t >= TEMPEST_THROW_START && t < TEMPEST_IMPACT) {
          this.flash = smoothstep(TEMPEST_THROW_START, TEMPEST_IMPACT, t) * 0.32;
        } else if (t >= TEMPEST_IMPACT && t < 3.00) {
          this.flash = Math.exp(-(t - TEMPEST_IMPACT) * 5.8);
        } else {
          this.flash = 0;
        }

        // Smooth cinema letterbox bars (0..0.115 across 5.2s)
        if (t < 0.52) this.letterbox = 0.115 * smoothstep(0, 0.52, t);
        else if (t <= 4.38) this.letterbox = 0.115;
        else this.letterbox = 0.115 * (1 - smoothstep(4.38, TEMPEST_CUTSCENE_DUR, t));
      } else if (isSolar) {
        if (!this.cleavePlayed && t >= SOLAR_IMPACT) {
          this.cleavePlayed = true;
          audio?.play('moon_cleave', 1.0, 0.78);
        }

        // Giant Crucible Warhammer overhead smash into the sun (0..1 across 1.95s -> 2.48s)
        if (t < SOLAR_SMASH_START) {
          this._swordProgress = 0;
        } else if (t < SOLAR_SMASH_END) {
          const su = clamp((t - SOLAR_SMASH_START) / (SOLAR_SMASH_END - SOLAR_SMASH_START), 0, 1);
          this._swordProgress = 1 - Math.pow(1 - su, 3.2);
        } else {
          this._swordProgress = 1;
        }

        const preForge = smoothstep(0, 1.55, t) * 0.55 + smoothstep(1.55, SOLAR_IMPACT, t) * 0.17;
        const postForge = smoothstep(SOLAR_IMPACT, 3.35, t) * 0.28;
        this.intensity = clamp(preForge + postForge, 0, 1);

        // Sun cracks into 5 drifting blazing solar fragments after impact (~2.25s -> 4.45s)
        if (t >= SOLAR_IMPACT) {
          const u = clamp((t - SOLAR_IMPACT) / 2.20, 0, 1);
          this.splitAmt = 1 - Math.pow(1 - u, 3);
        } else {
          this.splitAmt = 0;
        }

        // Golden-amber solar fracture flash spike on impact (~2.25s)
        if (t >= SOLAR_SMASH_START && t < SOLAR_IMPACT) {
          this.flash = smoothstep(SOLAR_SMASH_START, SOLAR_IMPACT, t) * 0.34;
        } else if (t >= SOLAR_IMPACT && t < 3.05) {
          this.flash = Math.exp(-(t - SOLAR_IMPACT) * 5.8);
        } else {
          this.flash = 0;
        }

        // Smooth cinema letterbox bars (0..0.115 across 5.4s)
        if (t < 0.55) this.letterbox = 0.115 * smoothstep(0, 0.55, t);
        else if (t <= 4.55) this.letterbox = 0.115;
        else this.letterbox = 0.115 * (1 - smoothstep(4.55, SOLAR_CUTSCENE_DUR, t));
      } else {
        if (!this.cleavePlayed && t >= CLEAVE_IMPACT) {
          this.cleavePlayed = true;
          audio?.play('moon_cleave', 1.0, 1);
        }

        // Colossal Moon-Cleaver swing progress (0..1 across 2.20s -> 2.65s)
        if (t < CLEAVE_START) {
          this._swordProgress = 0;
        } else if (t < SWORD_CLEAVE_END) {
          const su = clamp((t - CLEAVE_START) / (SWORD_CLEAVE_END - CLEAVE_START), 0, 1);
          this._swordProgress = 1 - Math.pow(1 - su, 3.6);
        } else {
          this._swordProgress = 1;
        }

        // Smooth atmosphere ramp + dramatic snap at cleave impact
        const preDark = smoothstep(0, 1.6, t) * 0.54 + smoothstep(1.6, CLEAVE_IMPACT, t) * 0.18;
        const postDark = smoothstep(CLEAVE_IMPACT, 3.35, t) * 0.28;
        this.intensity = clamp(preDark + postDark, 0, 1);

        // Moon split separation after cleave impact
        if (t >= CLEAVE_IMPACT) {
          const u = clamp((t - CLEAVE_IMPACT) / 2.25, 0, 1);
          this.splitAmt = 1 - Math.pow(1 - u, 3);
        } else {
          this.splitAmt = 0;
        }

        // Hit-stop flash spike at cleave impact
        if (t >= CLEAVE_START && t < CLEAVE_IMPACT) {
          this.flash = smoothstep(CLEAVE_START, CLEAVE_IMPACT, t) * 0.35;
        } else if (t >= CLEAVE_IMPACT && t < 3.05) {
          this.flash = Math.exp(-(t - CLEAVE_IMPACT) * 6.0);
        } else {
          this.flash = 0;
        }

        // Smooth cinema letterbox bars (0..0.115)
        if (t < 0.55) this.letterbox = 0.115 * smoothstep(0, 0.55, t);
        else if (t <= 4.55) this.letterbox = 0.115;
        else this.letterbox = 0.115 * (1 - smoothstep(4.55, CUTSCENE_DUR, t));
      }

      if (t >= cutsceneDur) {
        this.phase = 'active';
        this.cutsceneT = cutsceneDur;
        this.intensity = 1;
        this.splitAmt = 1;
        this.letterbox = 0;
        this.flash = 0;
        this._swordProgress = 0;
        this.activeT = 0;
      }
    } else if (this.phase === 'active') {
      this.activeT += step;
      this.intensity = 1;
      this.splitAmt = 1;
      this.letterbox = 0;
      this.flash = 0;
      this._swordProgress = 0;

      if (typeof this.sourceId === 'number') {
        if (!activeBoss || activeBoss.id !== this.sourceId || activeBoss.hp <= 0) {
          this.endDomain(audio);
        }
      } else if (this.maxActiveSec !== null && this.activeT >= this.maxActiveSec) {
        this.endDomain(audio);
      }
    } else if (this.phase === 'dissolving') {
      this.dissolveT += step;
      const p = clamp(this.dissolveT / DISSOLVE_DUR, 0, 1);
      const remain = 1 - smoothstep(0, 1, p);
      this.intensity = this.dissolveStartIntensity * remain;
      this.splitAmt = this.dissolveStartSplit * remain;
      this.letterbox = 0;
      this.flash = 0;
      this._swordProgress = 0;
      if (p >= 1) {
        this.phase = 'idle';
        this.intensity = 0;
        this.splitAmt = 0;
        this.sourceId = null;
        this.root.visible = false;
        return;
      }
    }

    if (this._domainId === 2) {
      this.updateTempestVisuals(time, camPos);
    } else if (this._domainId === 3) {
      this.updateSolarVisuals(time, camPos);
    } else {
      this.updateVisuals(time, camPos);
    }
  }

  private updateSolarVisuals(time: number, camPos: { x: number; y: number; z: number }): void {
    this.root.visible = true;
    this.root.position.set(camPos.x, camPos.y, camPos.z);
    this.moonPivot.visible = false;
    this.monolithRoot.visible = false;
    this.emberMesh.visible = false;
    this.tempestRoot.visible = false;
    this.solarRoot.visible = true;
    this.solarPivot.rotation.y = this.facingYaw;

    const visAlpha = this.phase === 'cutscene'
      ? smoothstep(0, 0.85, this.cutsceneT)
      : this.phase === 'dissolving'
        ? this.intensity
        : 1;
    const dissolveP = this.phase === 'dissolving' ? clamp(this.dissolveT / DISSOLVE_DUR, 0, 1) : 0;

    // 1. Overhead Sun -> Cracks into 5 Drifting Blazing Solar Fragments around Dark Volcanic Eclipse-Core + Golden Corona
    const split = this.splitAmt;
    const sunScale = this.phase === 'cutscene'
      ? lerp(0.62, 1.0, smoothstep(0, 1.4, this.cutsceneT)) + this.flash * 0.06
      : lerp(1.0, 0.72, dissolveP);
    this.solarSunGroup.scale.setScalar(sunScale);

    const shattered = split > 0.01;
    this.solarWholeSun.visible = !shattered && visAlpha > 0.01;
    this.sWholeSunMat.opacity = visAlpha;
    if (this.solarWholeSun.visible) {
      const prePulse = 1 + Math.sin(time * 3.8) * 0.04 + this.flash * 0.25;
      this.solarWholeSun.scale.setScalar(prePulse);
    }

    this.solarEclipseCore.visible = shattered && visAlpha > 0.01;
    this.sEclipseCoreMat.opacity = visAlpha * smoothstep(0, 0.16, split);

    // Intense Golden Corona Ring + Volcanic Halo
    this.solarCoronaRing.rotation.z = time * 0.55;
    const coronaPulse = 0.96 + Math.sin(time * 3.2) * 0.05 + this.flash * 0.24;
    this.solarCoronaRing.scale.setScalar(coronaPulse);
    this.sCoronaRingMat.opacity = visAlpha * (0.72 + 0.26 * Math.min(1, split + this.flash));

    this.solarCoronaHalo.rotation.z = -time * 0.14;
    this.solarCoronaHalo.scale.setScalar(1.0 + Math.sin(time * 1.9) * 0.04 + this.flash * 0.28);
    this.sCoronaHaloMat.opacity = visAlpha * (0.28 + 0.34 * this.intensity + this.flash * 0.35);

    // 5 Drifting Blazing Solar Fragments
    this.sFragmentMat.opacity = visAlpha * smoothstep(0.0, 0.18, split);
    for (let i = 0; i < this.solarFragments.length; i++) {
      const f = this.solarFragments[i];
      f.group.visible = shattered && visAlpha > 0.01;
      if (f.group.visible) {
        const spread = split * (1 + dissolveP * 0.85);
        const orbitAng = f.angle + time * 0.09;
        const r = f.driftDist * spread;
        const bob = Math.sin(time * 0.85 + f.phase) * f.bobAmp * split;
        f.group.position.set(
          Math.cos(orbitAng) * r,
          Math.sin(orbitAng) * r + bob,
          f.driftZ * spread + Math.cos(time * 0.6 + f.phase) * 2.2,
        );
        f.group.rotation.set(time * f.spinX + f.phase, time * f.spinY, time * f.spinZ);
      }
    }

    // Golden-amber impact shockwave rings & 5-way solar shatter crack burst (2.25s -> 3.90s)
    const showImpact = this.phase === 'cutscene' && this.cutsceneT >= SOLAR_IMPACT && this.cutsceneT <= 3.95;
    if (showImpact) {
      const dtImp = this.cutsceneT - SOLAR_IMPACT;
      const uA = clamp(dtImp / 1.25, 0, 1);
      const eA = 1 - Math.pow(1 - uA, 3);
      this.solarShockA.visible = uA < 1;
      this.solarShockA.scale.setScalar(lerp(16, 260, eA));
      this.sShockAMat.opacity = Math.pow(1 - uA, 1.65) * 0.94;

      const uB = clamp(dtImp / 1.65, 0, 1);
      const eB = 1 - Math.pow(1 - uB, 2.5);
      this.solarShockB.visible = uB < 1;
      this.solarShockB.scale.setScalar(lerp(10, 305, eB));
      this.solarShockB.rotation.z = time * 0.7;
      this.sShockBMat.opacity = Math.pow(1 - uB, 1.55) * 0.74;

      const uC = clamp(dtImp / 0.90, 0, 1);
      this.solarCrackGroup.visible = uC < 1;
      this.solarCrackGroup.scale.setScalar(lerp(0.42, 1.4, 1 - Math.pow(1 - uC, 2.4)));
      this.sCrackMat.opacity = Math.pow(1 - uC, 1.45) * 0.95;
    } else {
      this.solarShockA.visible = false;
      this.solarShockB.visible = false;
      this.solarCrackGroup.visible = false;
    }

    // 2. Giant Crucible Titan Silhouette + 28-unit Molten Warhammer smashing into the sun (0.0s -> 3.72s)
    const showCutscene = this.phase === 'cutscene' && this.cutsceneT < SOLAR_SIL_FADE_END;
    this.solarCutsceneRoot.visible = showCutscene;
    if (showCutscene) {
      const t = this.cutsceneT;
      let silAlpha = 1;
      let silRise = 0;
      let hammerAlpha = 1;
      let hammerX = 5.2;
      let hammerY = -5.0;
      let hammerZ = 3.0;
      let hammerXRot = 0;
      let hammerZRot = -0.18;
      let energyBoost = 1;

      if (t < SOLAR_RISE_END) {
        // 0.00s - 1.35s: Crucible Titan rises against scorching obsidian sky gripping the 28-unit warhammer
        const rise = smoothstep(0, SOLAR_RISE_END, t);
        const eased = 1 - Math.pow(1 - rise, 2.3);
        silAlpha = smoothstep(0, 0.72, t);
        silRise = lerp(-26, 0, eased);
        hammerAlpha = silAlpha;
        hammerY = lerp(-28, -4.5, eased);
        hammerZRot = lerp(-0.34, -0.10, eased);
        energyBoost = lerp(0.7, 1.3, rise);
      } else if (t < SOLAR_SMASH_START) {
        // 1.35s - 1.95s: Hoists blazing 28-unit warhammer high overhead aiming straight at the sun
        const hoist = smoothstep(SOLAR_RISE_END, SOLAR_SMASH_START, t);
        hammerX = lerp(5.2, 0.0, hoist);
        hammerY = lerp(-4.5, 11.5, hoist);
        hammerZ = lerp(3.0, 1.2, hoist);
        hammerXRot = lerp(0, -0.58, hoist);
        hammerZRot = lerp(-0.10, 0.0, hoist);
        energyBoost = lerp(1.3, 2.25, hoist);
      } else if (t < SOLAR_SMASH_END) {
        // 1.95s - 2.48s: SMASHES STRAIGHT INTO THE SUN!
        const sw = this._swordProgress;
        hammerX = 0;
        hammerY = lerp(11.5, 22.0, sw);
        hammerZ = lerp(1.2, -52.0, Math.pow(sw, 1.4));
        hammerXRot = lerp(-0.58, 1.42, sw);
        hammerZRot = 0;
        energyBoost = 2.35 + Math.sin(sw * Math.PI) * 1.15;
        hammerAlpha = 1 - smoothstep(0.78, 1.0, sw);
      } else {
        // 2.48s - 3.72s: Sun shattered; Titan silhouette dissolves into volcanic embers
        hammerAlpha = 0;
        const fadeP = smoothstep(2.52, SOLAR_SIL_FADE_END, t);
        silAlpha = 1 - fadeP;
        silRise = fadeP * 9.0;
        energyBoost = lerp(1.8, 0.45, fadeP);
      }

      this.solarTitanGroup.visible = silAlpha > 0.01;
      if (this.solarTitanGroup.visible) {
        this.solarTitanGroup.position.set(0, -10.5 + silRise, -7.5);
        this.solarTitanRingL.rotation.z = time * (2.0 + energyBoost * 1.6);
        this.solarTitanRingR.rotation.z = -time * (2.2 + energyBoost * 1.6);
        this.sTitanArmorMat.opacity = silAlpha * 0.96;
        this.sTitanGoldMat.opacity = silAlpha * 0.98;
        this.sTitanVisorMat.opacity = silAlpha;
        const visorK = 0.85 + clamp(energyBoost - 1.0, 0, 1.8) * 0.14;
        this.sTitanVisorMat.color.setRGB(
          clamp(2.05 * visorK, 0, 2.25),
          clamp(1.52 * visorK, 0, 1.85),
          clamp(0.48 * visorK, 0, 0.68),
        );
        this.sTitanMagmaMat.opacity = silAlpha * 0.92;
      }

      this.solarHammerPivot.visible = hammerAlpha > 0.01;
      if (this.solarHammerPivot.visible) {
        this.solarHammerPivot.position.set(hammerX, hammerY, hammerZ);
        this.solarHammerGroup.rotation.set(hammerXRot, 0, hammerZRot);
        this.solarHammerCoreRing.rotation.z = time * (3.2 + energyBoost * 2.4);
        this.sHammerShaftMat.opacity = hammerAlpha;
        this.sHammerHeadMat.opacity = hammerAlpha;
        this.sHammerMagmaMat.opacity = hammerAlpha;
        const magmaK = 0.85 + clamp(energyBoost - 1.0, 0, 2.0) * 0.15;
        this.sHammerMagmaMat.color.setRGB(
          clamp(2.05 * magmaK, 0, 2.25),
          clamp(0.78 * magmaK, 0, 1.05),
          clamp(0.14 * magmaK, 0, 0.24),
        );

        const showGlint = t >= SOLAR_GLINT_START && t <= SOLAR_GLINT_END;
        this.solarGlintGroup.visible = showGlint;
        if (showGlint) {
          const gu = clamp((t - SOLAR_GLINT_START) / (SOLAR_GLINT_END - SOLAR_GLINT_START), 0, 1);
          const peak = 0.65;
          const env = gu < peak ? Math.pow(smoothstep(0, peak, gu), 0.7) : Math.pow(1 - (gu - peak) / (1 - peak), 1.4);
          this.solarGlintGroup.scale.setScalar(0.38 + env * 1.5);
          this.solarGlintGroup.rotation.z = gu * 0.65;
          this.sGlintMat.opacity = clamp(env * 1.1, 0, 1);
        }
      }
    }

    // 3. 6 Towering Molten Obsidian Forge-Chains Descending from the Sky around Arena Perimeter
    const chainMaster = visAlpha * smoothstep(0.06, 0.52, split);
    this.solarChainRoot.visible = chainMaster > 0.01;
    if (this.solarChainRoot.visible) {
      this.sChainDarkMat.opacity = chainMaster * 0.94;
      this.sChainMagmaMat.opacity = chainMaster * (0.74 + 0.24 * Math.sin(time * 3.4));
      for (let i = 0; i < this.solarChains.length; i++) {
        const ch = this.solarChains[i];
        let drop = 1;
        if (this.phase === 'cutscene') {
          drop = smoothstep(1.85 + ch.dropDelay, 4.15 + ch.dropDelay, this.cutsceneT);
        } else if (this.phase === 'dissolving') {
          drop = 1 - smoothstep(0, 1, dissolveP);
        }
        const yOff = lerp(128, 0, drop);
        ch.group.position.set(Math.cos(ch.angle) * ch.radius, yOff, Math.sin(ch.angle) * ch.radius);
        ch.group.rotation.z = Math.sin(time * ch.swayFreq + ch.phase) * ch.swayAmp;
        ch.group.rotation.x = Math.cos(time * ch.swayFreq * 0.8 + ch.phase) * ch.swayAmp;
      }
    }

    // 4. 14 Floating Glowing Ember Monoliths Slowly Drifting Upward
    const monoAlpha = visAlpha * smoothstep(0.08, 0.65, this.intensity);
    this.solarMonolithRoot.visible = monoAlpha > 0.01;
    this.sMonolithMat.opacity = monoAlpha * 0.94;
    this.sMonolithEmberMat.opacity = monoAlpha * (0.74 + 0.24 * Math.sin(time * 2.8));
    if (this.solarMonolithRoot.visible) {
      for (let i = 0; i < this.solarMonoliths.length; i++) {
        const m = this.solarMonoliths[i];
        const a = m.angle + time * m.orbitSpeed;
        // Continuous slow upward drift looping smoothly from -36 to +60
        const y = ((m.yOffset + time * m.riseSpeed) % 96) - 36 - dissolveP * 32;
        m.group.position.set(Math.cos(a) * m.radius, y, Math.sin(a) * m.radius);
        m.group.rotation.y = time * m.spinSpeed + m.phase;
        m.cap.rotation.y = -time * 1.5 + m.phase;
      }
    }
  }

  private updateTempestVisuals(time: number, camPos: { x: number; y: number; z: number }): void {
    this.root.visible = true;
    this.root.position.set(camPos.x, camPos.y, camPos.z);
    this.moonPivot.visible = false;
    this.monolithRoot.visible = false;
    this.emberMesh.visible = false;
    this.tempestRoot.visible = true;
    this.solarRoot.visible = false;
    this.tempestPivot.rotation.y = this.facingYaw;

    const visAlpha = this.phase === 'cutscene'
      ? smoothstep(0, 0.85, this.cutsceneT)
      : this.phase === 'dissolving'
        ? this.intensity
        : 1;
    const dissolveP = this.phase === 'dissolving' ? clamp(this.dissolveT / DISSOLVE_DUR, 0, 1) : 0;

    // 1. Cutscene Giant Tempest Sovereign + 28-unit Blazing Lightning Halberd Throw (0.0s -> 3.55s)
    const showCutscene = this.phase === 'cutscene' && this.cutsceneT < TEMPEST_SIL_FADE_END;
    this.tempestCutsceneRoot.visible = showCutscene;
    if (showCutscene) {
      const t = this.cutsceneT;
      let silAlpha = 1;
      let silRise = 0;
      let halberdAlpha = 1;
      let halberdX = 4.5;
      let halberdY = -4.0;
      let halberdZ = 2.5;
      let halberdZRot = -0.18;
      let halberdXRot = 0;
      let energyBoost = 1;

      if (t < TEMPEST_RISE_END) {
        // 0.00s - 1.35s: Sovereign rises out of storm clouds holding the 28-unit halberd
        const rise = smoothstep(0, TEMPEST_RISE_END, t);
        const eased = 1 - Math.pow(1 - rise, 2.3);
        silAlpha = smoothstep(0, 0.72, t);
        silRise = lerp(-24, 0, eased);
        halberdAlpha = silAlpha;
        halberdY = lerp(-26, -3.5, eased);
        halberdZRot = lerp(-0.32, -0.12, eased);
        energyBoost = lerp(0.65, 1.25, rise);
      } else if (t < TEMPEST_THROW_START) {
        // 1.35s - 1.88s: Draws back & aims colossal lightning halberd straight skyward
        const coil = smoothstep(TEMPEST_RISE_END, TEMPEST_THROW_START, t);
        halberdX = lerp(4.5, 6.2, coil);
        halberdY = lerp(-3.5, -10.5, coil);
        halberdZRot = lerp(-0.12, -0.34, coil);
        halberdXRot = lerp(0, -0.22, coil);
        energyBoost = lerp(1.25, 2.1, coil);
      } else if (t < TEMPEST_THROW_END) {
        // 1.65s - 2.26s (~0.55s pre-impact): HURLS the 28-unit lightning halberd cleanly skyward into the clouds!
        const u = this._swordProgress;
        const launch = Math.pow(u, 1.22);
        halberdX = lerp(6.2, 0.0, u);
        halberdY = lerp(-9.5, 96.0, launch);
        halberdZ = lerp(2.5, 28.0, launch);
        halberdZRot = lerp(-0.34, 0.0, u);
        halberdXRot = lerp(-0.22, 0.14, u);
        energyBoost = 1.6 + Math.sin(u * Math.PI) * 0.55;
        halberdAlpha = 1 - smoothstep(0.88, 1.0, u);
      } else {
        // 2.26s - 3.55s: Halberd has pierced the clouds; Sovereign dissolves into storm mist
        halberdAlpha = 0;
        const fadeP = smoothstep(2.35, TEMPEST_SIL_FADE_END, t);
        silAlpha = 1 - fadeP;
        silRise = fadeP * 8.5;
        energyBoost = lerp(1.5, 0.4, fadeP);
      }

      this.tempestSovereignGroup.visible = silAlpha > 0.01;
      if (this.tempestSovereignGroup.visible) {
        this.tempestSovereignGroup.position.set(0, -9.0 + silRise, -7.0);
        this.tempestSovereignGroup.rotation.z = t >= TEMPEST_RISE_END && t < TEMPEST_THROW_START ? -0.10 : 0;
        this.tempestSovereignHalo.rotation.z = time * (2.4 + energyBoost * 1.6);
        this.tCloakMat.opacity = silAlpha * 0.96;
        this.tArmorMat.opacity = silAlpha * 0.98;
        this.tCrownMat.opacity = silAlpha * 0.98;
        this.tVisorMat.opacity = silAlpha;
        const visorK = 0.85 + clamp(energyBoost - 1.0, 0, 1.5) * 0.16;
        this.tVisorMat.color.setRGB(
          clamp(0.55 * visorK, 0, 0.80),
          clamp(1.72 * visorK, 0, 1.98),
          clamp(2.08 * visorK, 0, 2.20),
        );
        this.tHaloMat.opacity = silAlpha * 0.88;
      }

      this.tempestHalberdPivot.visible = halberdAlpha > 0.01;
      if (this.tempestHalberdPivot.visible) {
        this.tempestHalberdPivot.position.set(halberdX, halberdY, halberdZ);
        this.tempestHalberdGroup.rotation.set(halberdXRot, 0, halberdZRot);
        this.tempestHalberdRing.rotation.z = time * (3.2 + energyBoost * 2.5);
        this.tHalberdBodyMat.opacity = halberdAlpha;
        this.tHalberdGoldMat.opacity = halberdAlpha;
        this.tHalberdShaftMat.opacity = halberdAlpha;
        this.tHalberdEdgeMat.opacity = halberdAlpha;
        const edgeK = 0.86 + clamp(energyBoost - 1.0, 0, 1.5) * 0.16;
        this.tHalberdEdgeMat.color.setRGB(
          clamp(0.40 * edgeK, 0, 0.65),
          clamp(1.50 * edgeK, 0, 1.88),
          clamp(1.98 * edgeK, 0, 2.15),
        );
        this.tHalberdCoreMat.opacity = halberdAlpha;
        this.tHalberdCoreMat.color.setRGB(
          clamp(1.88 * edgeK, 0, 2.15),
          clamp(1.48 * edgeK, 0, 1.78),
          clamp(0.46 * edgeK, 0, 0.68),
        );

        const showGlint = t >= TEMPEST_GLINT_START && t <= TEMPEST_GLINT_END;
        this.tempestGlintGroup.visible = showGlint;
        if (showGlint) {
          const gu = clamp((t - TEMPEST_GLINT_START) / (TEMPEST_GLINT_END - TEMPEST_GLINT_START), 0, 1);
          const peak = 0.65;
          const env = gu < peak ? Math.pow(smoothstep(0, peak, gu), 0.7) : Math.pow(1 - (gu - peak) / (1 - peak), 1.4);
          this.tempestGlintGroup.scale.setScalar(0.35 + env * 1.45);
          this.tempestGlintGroup.rotation.z = -halberdZRot + gu * 0.6;
          this.tGlintMat.opacity = clamp(env * 1.1, 0, 1);
        }
      }
    }

    // 2. Persistent Overhead Tempest Eye Vortex (rips open at ~2.20s & stays overhead throughout Phase 2)
    const open = this.splitAmt;
    const vortexScale = this.phase === 'cutscene'
      ? lerp(0.18, 1.0, smoothstep(0, 0.85, open)) + this.flash * 0.08
      : lerp(1.0, 0.65, dissolveP);
    const vortexVis = (open > 0.01 || this.phase !== 'cutscene') && visAlpha > 0.01;
    this.tempestVortexGroup.visible = vortexVis;
    if (vortexVis) {
      this.tempestVortexGroup.scale.setScalar(vortexScale);
      const vortexAlpha = visAlpha * smoothstep(0.0, 0.22, open);

      for (let i = 0; i < this.tempestVortexRings.length; i++) {
        const r = this.tempestVortexRings[i];
        r.mesh.rotation.y = time * r.spinSpeed;
        r.mesh.position.y = r.baseY + Math.sin(time * 1.1 + r.phase) * r.bobAmp;
      }
      this.tCloudMat.opacity = vortexAlpha * 0.90;

      const eyePulse = 0.92 + Math.sin(time * 3.6) * 0.08 + this.flash * 0.35;
      this.tempestEyeCore.scale.setScalar(eyePulse);
      this.tempestEyeRim.rotation.y = -time * 1.4;
      this.tempestEyeRim.scale.setScalar(0.96 + Math.cos(time * 4.2) * 0.05);
      this.tEyeCoreMat.opacity = vortexAlpha * 0.86;
      this.tEyeRimMat.opacity = vortexAlpha * 0.94;

      this.tempestVortexArcsGroup.rotation.y = time * 1.35;
      const arcFlicker = 0.65 + 0.35 * Math.sin(time * 15.0);
      this.tVortexArcMat.opacity = vortexAlpha * arcFlicker * 0.90;

      // Sky-fracture impact shockwave rings & radial lightning crack burst (2.20s -> 3.85s)
      const showImpact = this.phase === 'cutscene' && this.cutsceneT >= TEMPEST_IMPACT && this.cutsceneT <= 3.90;
      if (showImpact) {
        const dtImp = this.cutsceneT - TEMPEST_IMPACT;
        const uA = clamp(dtImp / 1.25, 0, 1);
        const eA = 1 - Math.pow(1 - uA, 3);
        this.tempestShockA.visible = uA < 1;
        this.tempestShockA.scale.setScalar(lerp(14, 240, eA));
        this.tShockAMat.opacity = Math.pow(1 - uA, 1.65) * 0.92;

        const uB = clamp(dtImp / 1.65, 0, 1);
        const eB = 1 - Math.pow(1 - uB, 2.5);
        this.tempestShockB.visible = uB < 1;
        this.tempestShockB.scale.setScalar(lerp(10, 285, eB));
        this.tShockBMat.opacity = Math.pow(1 - uB, 1.6) * 0.72;

        const uF = clamp(dtImp / 0.85, 0, 1);
        this.tempestFractureGroup.visible = uF < 1;
        this.tempestFractureGroup.scale.setScalar(lerp(0.45, 1.35, 1 - Math.pow(1 - uF, 2.4)));
        this.tFractureMat.opacity = Math.pow(1 - uF, 1.5) * 0.95;
      } else {
        this.tempestShockA.visible = false;
        this.tempestShockB.visible = false;
        this.tempestFractureGroup.visible = false;
      }
    }

    // 3. 8 Towering Jagged Sky-to-Ground Lightning Pillars crackling periodically around perimeter
    const pillarMaster = visAlpha * smoothstep(0.08, 0.55, open);
    this.tempestPillarRoot.visible = pillarMaster > 0.01;
    if (this.tempestPillarRoot.visible) {
      for (let i = 0; i < this.tempestPillars.length; i++) {
        const p = this.tempestPillars[i];
        const cycle = ((time + p.phase) % p.period) / p.period;
        // Sharp lightning strike surge followed by electric ionized afterglow
        let strike = 0.22;
        if (cycle < 0.08) {
          strike = lerp(0.22, 1.0, cycle / 0.08);
        } else if (cycle < 0.28) {
          const d = (cycle - 0.08) / 0.20;
          strike = 0.22 + (1 - d) * 0.78 * (0.72 + 0.28 * Math.sin(time * 42 + i * 3.1));
        } else {
          strike = 0.18 + 0.08 * Math.sin(time * 5.2 + p.phase);
        }
        const a = p.angle + time * 0.008;
        p.group.position.set(Math.cos(a) * p.radius, 0, Math.sin(a) * p.radius);
        p.coreMesh.rotation.y = Math.floor(time * 12 + i * 3) * 1.1;
        p.sheathMesh.rotation.y = time * 0.9 + p.phase;
        p.coreMat.opacity = pillarMaster * strike * 0.95;
        p.sheathMat.opacity = pillarMaster * strike * 0.52;
        p.ringMat.opacity = pillarMaster * strike * 0.75;
        p.ringMesh.scale.setScalar(0.85 + strike * 0.65);
      }
    }

    // 4. 16 Floating Storm-Glass Monolith Shards slowly orbiting the arena
    const shardMaster = visAlpha;
    this.tempestShardRoot.visible = shardMaster > 0.01;
    this.tShardGlassMat.opacity = shardMaster * 0.88;
    this.tShardCoreMat.opacity = shardMaster * (0.70 + 0.26 * Math.sin(time * 3.2));
    for (let i = 0; i < this.tempestShards.length; i++) {
      const s = this.tempestShards[i];
      let rise = 1;
      if (this.phase === 'cutscene') {
        rise = smoothstep(1.20 + s.riseDelay, 3.65 + s.riseDelay, this.cutsceneT);
      } else if (this.phase === 'dissolving') {
        rise = 1 - smoothstep(0, 1, dissolveP);
      }
      const a = s.angle + time * s.orbitSpeed;
      const bob = Math.sin(time * s.bobFreq + s.phase) * s.bobAmp * rise;
      const y = lerp(-76, s.baseY, rise) + bob;
      s.group.position.set(Math.cos(a) * s.radius, y, Math.sin(a) * s.radius);
      s.group.rotation.y = time * s.spinSpeed + s.phase;
      s.core.rotation.y = -time * 1.6 + s.phase;
    }
  }

  private updateVisuals(time: number, camPos: { x: number; y: number; z: number }): void {
    this.root.visible = true;
    this.root.position.set(camPos.x, camPos.y, camPos.z);
    this.moonPivot.visible = true;
    this.monolithRoot.visible = true;
    this.tempestRoot.visible = false;
    this.solarRoot.visible = false;
    this.moonPivot.rotation.y = this.facingYaw;

    const visAlpha = this.phase === 'cutscene'
      ? smoothstep(0, 0.95, this.cutsceneT)
      : this.phase === 'dissolving'
        ? this.intensity
        : 1;

    const dissolveP = this.phase === 'dissolving' ? clamp(this.dissolveT / DISSOLVE_DUR, 0, 1) : 0;

    // Moon scale-in during cutscene arrival, gentle scale-down during dissolve
    const moonScale = this.phase === 'cutscene'
      ? lerp(0.58, 1.0, smoothstep(0, 1.45, this.cutsceneT)) + this.flash * 0.04
      : lerp(1.0, 0.72, dissolveP);
    this.moonGroup.scale.setScalar(moonScale);

    // Split halves drift apart along local X + subtle eternal orbital bobbing
    const split = this.splitAmt;
    const bobL = Math.sin(time * 0.65) * 1.45 * split;
    const bobR = Math.sin(time * 0.65 + Math.PI) * 1.45 * split;
    const sep = split * 18.5 + dissolveP * 24;
    this.leftHalf.position.set(-sep, bobL, Math.sin(time * 0.42) * 1.1 * split);
    this.rightHalf.position.set(sep, bobR, -Math.sin(time * 0.42) * 1.1 * split);
    this.leftHalf.rotation.set(0, -split * 0.14, split * 0.11);
    this.rightHalf.rotation.set(0, split * 0.14, -split * 0.11);

    this.moonShellMat.opacity = visAlpha;
    this.craterMat.opacity = visAlpha;
    this.fractureMat.opacity = visAlpha * (0.25 + 0.75 * smoothstep(0.0, 0.25, split + (this.phase === 'cutscene' && this.cutsceneT > 1.8 ? 0.5 : 0)));
    this.fractureCoreMat.opacity = visAlpha * (0.35 + 0.65 * Math.min(1, split * 1.3 + this.flash));

    // Fractured lunar debris peeling out along the split seam
    for (let i = 0; i < this.debris.length; i++) {
      const d = this.debris[i];
      if (split > 0.02) {
        d.mesh.visible = true;
        const spread = split * (1 + dissolveP * 1.5);
        d.mesh.position.set(
          d.side * d.driftX * spread + Math.sin(time * 0.9 + d.phase) * 1.2,
          d.baseY + d.driftY * spread + Math.cos(time * 0.75 + d.phase) * 1.6,
          d.baseZ + Math.sin(time * 0.5 + d.phase) * 2.2,
        );
        d.mesh.rotation.set(time * d.spinX + d.phase, time * d.spinY, d.phase);
      } else {
        d.mesh.visible = false;
      }
    }
    this.debrisMat.opacity = visAlpha * smoothstep(0.02, 0.35, split);

    // Concentric rotating Celestial Astrolabe Rings: accelerate during charge-up, fracture/tilt after cleave
    const chargeBoost = this.phase === 'cutscene' && this.cutsceneT < CLEAVE_IMPACT
      ? 1 + smoothstep(0.4, CLEAVE_IMPACT, this.cutsceneT) * 5.2
      : 1;
    const ringSpin = time * (0.45 * chargeBoost);
    const fractureTilt = split * 0.42;
    this.ringA.rotation.set(0.32 + fractureTilt, -0.22 + split * 0.28, ringSpin);
    this.ringB.rotation.set(-0.48 - fractureTilt * 0.9, 0.36 - split * 0.34, -ringSpin * 0.72);
    const ringTight = this.phase === 'cutscene' && this.cutsceneT < CLEAVE_IMPACT
      ? lerp(1.18, 0.92, smoothstep(0.8, CLEAVE_IMPACT, this.cutsceneT))
      : 1 + split * 0.12 + dissolveP * 0.35;
    this.ringA.scale.setScalar(ringTight);
    this.ringB.scale.setScalar(ringTight * 1.02);
    this.ringAMat.opacity = visAlpha * 0.85;
    this.ringBMat.opacity = visAlpha * 0.78;

    // Eclipse aura halo behind the moon
    this.auraHalo.rotation.z = time * 0.08;
    const haloPulse = 1 + Math.sin(time * 1.8) * 0.04 + this.flash * 0.22;
    this.auraHalo.scale.setScalar(haloPulse);
    this.auraHaloMat.opacity = visAlpha * (0.28 + 0.36 * this.intensity + this.flash * 0.4);

    // Persistent Astral Rift Tear between the halves
    const riftVis = split > 0.01 && visAlpha > 0.01;
    this.riftBeam.visible = riftVis;
    this.riftCore.visible = riftVis;
    if (riftVis) {
      const shimmer = 0.88 + Math.sin(time * 5.2) * 0.12;
      const beamW = (0.35 + 0.85 * split) * shimmer;
      const coreW = (0.4 + 0.7 * split) * (0.9 + Math.cos(time * 7.4) * 0.1);
      this.riftBeam.scale.set(beamW, 0.55 + 0.45 * split, 1);
      this.riftCore.scale.set(coreW, 0.5 + 0.5 * split, 1);
      this.riftBeamMat.opacity = visAlpha * smoothstep(0, 0.25, split) * 0.72;
      this.riftCoreMat.opacity = visAlpha * smoothstep(0, 0.2, split) * 0.95;
    }

    // Colossal 3D Horizon Cleave Slash Blade (2.20s -> 2.80s) & Dual Shockwave Rings (2.25s -> 3.85s)
    const showCleave = this.phase === 'cutscene' && this.cutsceneT >= CLEAVE_START && this.cutsceneT <= 3.95;
    this.cleaveGroup.visible = showCleave;
    if (showCleave) {
      const t = this.cutsceneT;
      if (t <= CLEAVE_END) {
        const u = clamp((t - CLEAVE_START) / (CLEAVE_END - CLEAVE_START), 0, 1);
        const sweep = 1 - Math.pow(1 - u, 3);
        const fade = u < 0.15 ? smoothstep(0, 0.15, u) : Math.pow(1 - (u - 0.15) / 0.85, 1.6);
        this.cleaveBlade.visible = true;
        this.cleaveTrail.visible = true;
        // Sweep vertically/diagonally down across the moon face
        this.cleaveBlade.position.y = lerp(115, -105, sweep);
        this.cleaveTrail.position.y = lerp(130, -88, Math.max(0, sweep - 0.06));
        this.cleaveBlade.scale.set(1.0 + sweep * 0.25, 0.85 + Math.sin(u * Math.PI) * 0.35, 1);
        this.cleaveTrail.scale.set(1.05 + sweep * 0.3, 0.9 + Math.sin(u * Math.PI) * 0.4, 1);
        this.cleaveBladeMat.opacity = fade;
        this.cleaveTrailMat.opacity = fade * 0.72;
      } else {
        this.cleaveBlade.visible = false;
        this.cleaveTrail.visible = false;
      }

      if (t >= CLEAVE_IMPACT) {
        const uA = clamp((t - CLEAVE_IMPACT) / 1.25, 0, 1);
        const eA = 1 - Math.pow(1 - uA, 3);
        this.shockA.visible = uA < 1;
        this.shockA.scale.setScalar(lerp(12, 265, eA));
        this.shockAMat.opacity = Math.pow(1 - uA, 1.7) * 0.95;

        const uB = clamp((t - CLEAVE_IMPACT) / 1.65, 0, 1);
        const eB = 1 - Math.pow(1 - uB, 2.6);
        this.shockB.visible = uB < 1;
        this.shockB.scale.setScalar(lerp(8, 310, eB));
        this.shockB.rotation.z = time * 0.8;
        this.shockBMat.opacity = Math.pow(1 - uB, 1.6) * 0.72;
      } else {
        this.shockA.visible = false;
        this.shockB.visible = false;
      }
    }

    // Colossal 3D Moon-Cleaver Greatsword + Glint + Cloaked Swordsman Silhouette (0.0s -> 3.80s)
    const showSword = this.phase === 'cutscene' && this.cutsceneT < SWORD_FADE_END;
    this.cutsceneSwordRoot.visible = showSword;
    if (showSword) {
      const t = this.cutsceneT;
      let swordAlpha = 1;
      let swordScale = 1;
      let zRot = 0;
      let xOff = 0;
      let yOff = 0;
      let edgeBoost = 1;

      if (t < SWORD_RISE_END) {
        // 0.0s - 1.60s: Rises vertically out of astral mist in front of the full moon
        const rise = smoothstep(0, SWORD_RISE_END, t);
        const eased = 1 - Math.pow(1 - rise, 2.4);
        swordAlpha = smoothstep(0, 0.78, t);
        yOff = lerp(-24, 0, eased);
        zRot = 0;
        edgeBoost = lerp(0.55, 1.1, rise);
      } else if (t < CLEAVE_START) {
        // 1.60s - 2.20s: Coils back smoothly into dramatic high diagonal guard (-1.05 rad)
        const coil = smoothstep(SWORD_RISE_END, CLEAVE_START, t);
        zRot = lerp(0, -1.05, coil);
        xOff = lerp(0, 4.2, coil);
        yOff = lerp(0, 3.6, coil);
        edgeBoost = lerp(1.1, 1.9, coil);
      } else if (t < SWORD_CLEAVE_END) {
        // 2.20s - 2.65s: THE MOON-CLEAVE! Blistering 165-deg diagonal arc (-1.05 -> +1.85 rad)
        const sw = this._swordProgress;
        zRot = lerp(-1.05, 1.85, sw);
        xOff = lerp(4.2, -5.4, sw);
        yOff = lerp(3.6, -2.6, sw);
        edgeBoost = 1.9 + Math.sin(sw * Math.PI) * 0.95;
      } else {
        // 2.65s - 3.80s: Holds follow-through briefly, then smoothly dissolves into the astral rift
        const fadeP = smoothstep(SWORD_HOLD_END, SWORD_FADE_END, t);
        swordAlpha = 1 - fadeP;
        swordScale = lerp(1.0, 0.56, fadeP);
        zRot = 1.85 + fadeP * 0.16;
        xOff = -5.4 - fadeP * 2.4;
        yOff = -2.6 + fadeP * 7.8;
        edgeBoost = lerp(1.45, 0.35, fadeP);
      }

      this.swordPivot.position.set(xOff, -3.5 + yOff, 2.5);
      this.swordGroup.rotation.set(0, 0, zRot);
      this.swordGroup.scale.setScalar(swordScale);
      this.swordMoonRing.rotation.set(Math.sin(time * 2.2) * 0.2, Math.cos(time * 1.9) * 0.25, time * (2.6 + edgeBoost * 2.4));

      // Blazing HDR white-crimson razor edge overdrive
      this.swordBladeMat.opacity = swordAlpha;
      this.swordGoldMat.opacity = swordAlpha;
      this.swordHiltMat.opacity = swordAlpha;
      this.swordRingMat.opacity = swordAlpha * 0.95;
      this.swordEdgeMat.color.setRGB(4.8 * edgeBoost, 0.85 * edgeBoost, 1.5 * edgeBoost);
      this.swordEdgeMat.opacity = swordAlpha;

      // 4-point HDR Crossguard Star-Glint Flare (1.85s -> 2.24s)
      const showGlint = t >= SWORD_GLINT_START && t <= SWORD_GLINT_END;
      this.glintGroup.visible = showGlint;
      if (showGlint) {
        const gu = clamp((t - SWORD_GLINT_START) / (SWORD_GLINT_END - SWORD_GLINT_START), 0, 1);
        const peak = 0.68;
        const env = gu < peak ? Math.pow(smoothstep(0, peak, gu), 0.7) : Math.pow(1 - (gu - peak) / (1 - peak), 1.5);
        this.glintGroup.scale.set(0.32 + env * 1.48, 0.32 + env * 1.48, 1);
        this.glintGroup.rotation.z = -zRot + gu * 0.42;
        this.swordGlintMat.opacity = clamp(env * 1.1, 0, 1);
      }

      // Kinetic sword-arc flash during the 165-deg cleave whip (2.20s -> 2.75s)
      const showArc = t >= CLEAVE_START && t <= 2.75;
      this.swordSwingArc.visible = showArc;
      if (showArc) {
        const au = clamp((t - CLEAVE_START) / (2.75 - CLEAVE_START), 0, 1);
        const afade = au < 0.18 ? smoothstep(0, 0.18, au) : Math.pow(1 - (au - 0.18) / 0.82, 1.7);
        this.swordSwingArc.rotation.z = lerp(-0.85, 0.62, this._swordProgress);
        this.swordSwingArc.scale.setScalar(lerp(0.85, 1.25, au));
        this.swordArcMat.opacity = afade * 0.9;
      }

      // Looming dark astral Swordsman Mantle Silhouette rising with the sword & dissolving post-cleave
      const mantleRise = t < SWORD_RISE_END ? lerp(-22, 0, 1 - Math.pow(1 - smoothstep(0, SWORD_RISE_END, t), 2.2)) : 0;
      const mantleDissolve = smoothstep(SWORD_CLEAVE_END, 3.65, t);
      const mantleAlpha = swordAlpha * (1 - mantleDissolve);
      this.mantleGroup.visible = mantleAlpha > 0.01;
      if (this.mantleGroup.visible) {
        this.mantleGroup.position.set(xOff * 0.35, -8.5 + mantleRise + mantleDissolve * 9.5, -7.5);
        this.mantleGroup.rotation.z = zRot * 0.14;
        this.mantleGroup.scale.setScalar(lerp(1.0, 1.18, mantleDissolve));
        this.mantleCloakMat.opacity = mantleAlpha * 0.92;
        this.mantleCrownMat.opacity = mantleAlpha * 0.96;
        const eyeBoost = showGlint || (t >= CLEAVE_START && t < SWORD_CLEAVE_END) ? 1.5 : 1.0;
        this.mantleEyeMat.color.setRGB(6.2 * eyeBoost, 0.55 * eyeBoost, 1.15 * eyeBoost);
        this.mantleEyeMat.opacity = mantleAlpha;
      }
    }

    // 18 Floating Obsidian Domain Monoliths rising around the arena horizon
    this.monolithMat.opacity = visAlpha;
    this.runeMat.opacity = visAlpha * (0.72 + 0.28 * Math.sin(time * 2.6));
    for (let i = 0; i < this.monoliths.length; i++) {
      const m = this.monoliths[i];
      let rise = 1;
      if (this.phase === 'cutscene') {
        rise = smoothstep(1.35 + m.riseDelay, 3.85 + m.riseDelay, this.cutsceneT);
      } else if (this.phase === 'dissolving') {
        rise = 1 - smoothstep(0, 1, dissolveP);
      }
      const a = m.angle + time * m.orbitSpeed;
      const bob = Math.sin(time * m.bobFreq + m.phase) * m.bobAmp * rise;
      const y = lerp(-86, m.baseY, rise) + bob;
      m.group.position.set(Math.cos(a) * m.radius, y, Math.sin(a) * m.radius);
      m.group.rotation.y = -a + Math.PI * 0.5;
      m.cap.rotation.y = time * 1.4 + m.phase;
    }

    // 72 Rising Glowing Astral Embers
    const emberAlpha = visAlpha * smoothstep(0.15, 0.85, this.intensity);
    this.emberMesh.visible = emberAlpha > 0.01;
    this.emberMat.opacity = emberAlpha * 0.92;
    if (this.emberMesh.visible) {
      for (let i = 0; i < EMBER_COUNT; i++) {
        const e = this.embers[i];
        const a = e.angle + time * e.orbitSpeed;
        const y = ((e.yOff + time * e.riseSpeed) % 92) - 24;
        const flicker = 0.75 + 0.25 * Math.sin(time * 4.5 + e.phase);
        const s = e.scale * flicker * (0.5 + 0.5 * emberAlpha);
        this.tmpPos.set(Math.cos(a) * e.radius, y, Math.sin(a) * e.radius);
        this.tmpEuler.set(time * e.spinSpeed + e.phase, time * e.spinSpeed * 0.7, e.phase);
        this.tmpQuat.setFromEuler(this.tmpEuler);
        this.tmpScale.set(s * 0.75, s * 1.55, s * 0.75);
        this.tmpM.compose(this.tmpPos, this.tmpQuat, this.tmpScale);
        this.emberMesh.setMatrixAt(i, this.tmpM);
      }
      this.emberMesh.instanceMatrix.needsUpdate = true;
    }
  }

  /** Overrides the camera during the cutscene (5.4s Sundered Moon, 5.2s Tempest Eye, or 5.4s Solar Crucible). Returns true while overriding. */
  applyCamera(
    cam: THREE.PerspectiveCamera,
    basePos: { x: number; y: number; z: number },
    baseYaw: number,
    basePitch: number,
    baseFov: number,
  ): boolean {
    const cutsceneDur = this._domainId === 2 ? TEMPEST_CUTSCENE_DUR : this._domainId === 3 ? SOLAR_CUTSCENE_DUR : CUTSCENE_DUR;
    if (this.phase !== 'cutscene' || this.cutsceneT >= cutsceneDur) return false;
    const t = this.cutsceneT;

    if (this._domainId === 3) {
      // Solar Crucible 5.4s choreography: pulls back & tilts skyward watching the Titan smash the sun into 5 fragments
      const inBlend = smoothstep(0, 1.30, t);
      const outBlend = smoothstep(3.45, 5.35, t);
      const weight = inBlend * (1 - outBlend);

      const fx = -Math.sin(this.facingYaw);
      const fz = -Math.cos(this.facingYaw);
      const rx = Math.cos(this.facingYaw);
      const rz = -Math.sin(this.facingYaw);

      const pullback = 5.0 + smoothstep(SOLAR_IMPACT, 2.95, t) * 4.0;
      const sweepSide = Math.sin(t * 0.82) * 2.2;
      const lowDip = -0.40 + smoothstep(SOLAR_IMPACT, 3.3, t) * 0.55;

      const cineX = basePos.x - fx * pullback + rx * sweepSide;
      const cineY = basePos.y + lowDip;
      const cineZ = basePos.z - fz * pullback + rz * sweepSide;

      const orbitYaw = this.facingYaw + Math.sin(t * 0.82) * 0.08;
      const targetPitch = lerp(0.44, 0.56, smoothstep(1.0, SOLAR_IMPACT, t));

      let cineFov = baseFov;
      if (t < SOLAR_IMPACT) {
        cineFov = baseFov - 11 * smoothstep(1.45, 2.20, t);
      } else if (t < 2.90) {
        const punch = smoothstep(SOLAR_IMPACT, 2.34, t);
        const settle = smoothstep(2.40, 2.90, t);
        cineFov = lerp(baseFov - 11, baseFov + 15, punch) - settle * 6;
      } else {
        cineFov = lerp(baseFov + 9, baseFov, smoothstep(2.90, 5.15, t));
      }

      let shakePitch = 0;
      let shakeYaw = 0;
      let shakeRoll = 0;
      if (t >= SOLAR_IMPACT && t < 3.15) {
        const dtImpact = t - SOLAR_IMPACT;
        const env = Math.exp(-dtImpact * 5.8);
        shakePitch = env * 0.062 * Math.sin(dtImpact * 56);
        shakeYaw = env * 0.050 * Math.cos(dtImpact * 47);
        shakeRoll = env * 0.074 * Math.sin(dtImpact * 42 + 0.6);
      }

      const px = lerp(basePos.x, cineX, weight);
      const py = lerp(basePos.y, cineY, weight);
      const pz = lerp(basePos.z, cineZ, weight);
      const yaw = lerpAngle(baseYaw, orbitYaw, weight) + shakeYaw;
      const pitch = lerp(basePitch, targetPitch, weight) + shakePitch;
      const roll = (-0.048 * Math.sin(t * 0.82) * weight) + shakeRoll;
      const fov = lerp(baseFov, cineFov, Math.max(weight, smoothstep(1.45, 2.35, t) * (1 - outBlend)));

      cam.position.set(px, py, pz);
      cam.rotation.set(pitch, yaw, roll, 'YXZ');
      if (Math.abs(cam.fov - fov) > 0.01) {
        cam.fov = fov;
        cam.updateProjectionMatrix();
      }
      return true;
    }

    if (this._domainId === 2) {
      // Tempest Eye 5.2s choreography: dramatic pullback & skyward tilt tracking the hurled halberd into the overhead vortex
      const inBlend = smoothstep(0, 1.25, t);
      const outBlend = smoothstep(3.40, 5.15, t);
      const weight = inBlend * (1 - outBlend);

      const fx = -Math.sin(this.facingYaw);
      const fz = -Math.cos(this.facingYaw);
      const rx = Math.cos(this.facingYaw);
      const rz = -Math.sin(this.facingYaw);

      const pullback = 5.2 + smoothstep(TEMPEST_IMPACT, 2.85, t) * 4.2;
      const sweepSide = Math.sin(t * 0.92) * 2.4;
      const lowDip = -0.45 + smoothstep(TEMPEST_IMPACT, 3.2, t) * 0.65;

      const cineX = basePos.x - fx * pullback + rx * sweepSide;
      const cineY = basePos.y + lowDip;
      const cineZ = basePos.z - fz * pullback + rz * sweepSide;

      const orbitYaw = this.facingYaw + Math.sin(t * 0.92) * 0.09;
      // Tilts progressively skyward to track the hurled 28-unit halberd ripping open the overhead Tempest Eye
      const targetPitch = lerp(0.42, 0.56, smoothstep(0.9, TEMPEST_THROW_START, t))
        + smoothstep(TEMPEST_THROW_START, TEMPEST_IMPACT + 0.35, t) * 0.16;

      let cineFov = baseFov;
      if (t < TEMPEST_IMPACT) {
        cineFov = baseFov - 10 * smoothstep(1.35, 2.15, t);
      } else if (t < 2.80) {
        const punch = smoothstep(TEMPEST_IMPACT, 2.30, t);
        const settle = smoothstep(2.35, 2.80, t);
        cineFov = lerp(baseFov - 10, baseFov + 15, punch) - settle * 6;
      } else {
        cineFov = lerp(baseFov + 9, baseFov, smoothstep(2.80, 5.00, t));
      }

      let shakePitch = 0;
      let shakeYaw = 0;
      let shakeRoll = 0;
      if (t >= TEMPEST_IMPACT && t < 3.05) {
        const dtImpact = t - TEMPEST_IMPACT;
        const env = Math.exp(-dtImpact * 6.2);
        shakePitch = env * 0.056 * Math.sin(dtImpact * 62);
        shakeYaw = env * 0.048 * Math.cos(dtImpact * 52);
        shakeRoll = env * 0.072 * Math.sin(dtImpact * 46 + 0.5);
      }

      const px = lerp(basePos.x, cineX, weight);
      const py = lerp(basePos.y, cineY, weight);
      const pz = lerp(basePos.z, cineZ, weight);
      const yaw = lerpAngle(baseYaw, orbitYaw, weight) + shakeYaw;
      const pitch = lerp(basePitch, targetPitch, weight) + shakePitch;
      const roll = (-0.05 * Math.sin(t * 0.92) * weight) + shakeRoll;
      const fov = lerp(baseFov, cineFov, Math.max(weight, smoothstep(1.35, 2.32, t) * (1 - outBlend)));

      cam.position.set(px, py, pz);
      cam.rotation.set(pitch, yaw, roll, 'YXZ');
      if (Math.abs(cam.fov - fov) > 0.01) {
        cam.fov = fov;
        cam.updateProjectionMatrix();
      }
      return true;
    }

    // Master blend in (0..1.35s) and smooth return to player view (3.35..5.35s)
    const inBlend = smoothstep(0, 1.35, t);
    const outBlend = smoothstep(3.35, 5.35, t);
    const weight = inBlend * (1 - outBlend);

    // Dramatic low-angle sweeping orbit around basePos facing the moon
    const fx = -Math.sin(this.facingYaw);
    const fz = -Math.cos(this.facingYaw);
    const rx = Math.cos(this.facingYaw);
    const rz = -Math.sin(this.facingYaw);

    const pullback = 4.4 + smoothstep(CLEAVE_IMPACT, 2.85, t) * 3.4;
    const sweepSide = Math.sin(t * 0.85) * 2.1;
    const lowDip = -0.35 + smoothstep(CLEAVE_IMPACT, 3.3, t) * 0.55;

    const cineX = basePos.x - fx * pullback + rx * sweepSide;
    const cineY = basePos.y + lowDip;
    const cineZ = basePos.z - fz * pullback + rz * sweepSide;

    // Target orientation: look skyward toward the 34°-elevated moon
    const orbitYaw = this.facingYaw + Math.sin(t * 0.85) * 0.08;
    const targetPitch = lerp(0.46, 0.53, smoothstep(1.2, CLEAVE_IMPACT, t));

    // Dynamic FOV choreography:
    // 1.6..2.25s tight zoom-in (baseFov - 12),
    // 2.25..2.85s cleave impact punch (baseFov + 14),
    // 2.85..5.4s settles cleanly back to baseFov.
    let cineFov = baseFov;
    if (t < CLEAVE_IMPACT) {
      cineFov = baseFov - 12 * smoothstep(1.55, 2.22, t);
    } else if (t < 2.85) {
      const punch = smoothstep(CLEAVE_IMPACT, 2.33, t);
      const settle = smoothstep(2.38, 2.85, t);
      cineFov = lerp(baseFov - 12, baseFov + 14, punch) - settle * 6;
    } else {
      cineFov = lerp(baseFov + 8, baseFov, smoothstep(2.85, 5.15, t));
    }

    // Crisp damped camera shake on cleave impact (2.25..2.95s)
    let shakePitch = 0;
    let shakeYaw = 0;
    let shakeRoll = 0;
    if (t >= CLEAVE_IMPACT && t < 3.1) {
      const dtImpact = t - CLEAVE_IMPACT;
      const env = Math.exp(-dtImpact * 6.5);
      shakePitch = env * 0.052 * Math.sin(dtImpact * 58);
      shakeYaw = env * 0.046 * Math.cos(dtImpact * 49);
      shakeRoll = env * 0.068 * Math.sin(dtImpact * 43 + 0.7);
    }

    const px = lerp(basePos.x, cineX, weight);
    const py = lerp(basePos.y, cineY, weight);
    const pz = lerp(basePos.z, cineZ, weight);
    const yaw = lerpAngle(baseYaw, orbitYaw, weight) + shakeYaw;
    const pitch = lerp(basePitch, targetPitch, weight) + shakePitch;
    const roll = (-0.045 * Math.sin(t * 0.85) * weight) + shakeRoll;
    const fov = lerp(baseFov, cineFov, Math.max(weight, smoothstep(1.55, 2.35, t) * (1 - outBlend)));

    cam.position.set(px, py, pz);
    cam.rotation.set(pitch, yaw, roll, 'YXZ');
    if (Math.abs(cam.fov - fov) > 0.01) {
      cam.fov = fov;
      cam.updateProjectionMatrix();
    }
    return true;
  }

  getAtmosphere(): DomainAtmosphere {
    if (this._domainId === 3) {
      // Solar Crucible: deep volcanic obsidian-crimson zenith, molten amber-gold horizon, warm ember skyLight, controlled bloom (0.40)
      return {
        intensity: this.intensity,
        letterbox: this.letterbox,
        flash: this.flash,
        flashColor: [1.0, 0.72, 0.22],
        bloomBoost: this.intensity * 0.40 + this.flash * 0.24,
        zenith: [0.08, 0.018, 0.012],
        horizon: [0.34, 0.12, 0.03],
        skyLight: [0.28, 0.14, 0.06],
        lightColor: [0.72, 0.36, 0.12],
        aurora: [0.82, 0.32, 0.08],
        tint: [1.08, 0.94, 0.86],
        vignetteBoost: this.intensity * 0.24 + (this.phase === 'cutscene' ? 0.14 : 0),
      };
    }

    if (this._domainId === 2) {
      // Tempest Eye: stormy midnight-indigo zenith, electric slate-cyan horizon, moody fog, rich contrast & controlled bloom (0.38)
      return {
        intensity: this.intensity,
        letterbox: this.letterbox,
        flash: this.flash,
        flashColor: [0.38, 0.86, 1.0],
        bloomBoost: this.intensity * 0.38 + this.flash * 0.22,
        zenith: [0.015, 0.028, 0.085],
        horizon: [0.055, 0.14, 0.24],
        skyLight: [0.10, 0.18, 0.28],
        lightColor: [0.28, 0.48, 0.68],
        aurora: [0.14, 0.48, 0.68],
        tint: [0.92, 0.98, 1.06],
        vignetteBoost: this.intensity * 0.24 + (this.phase === 'cutscene' ? 0.14 : 0),
      };
    }

    return {
      intensity: this.intensity,
      letterbox: this.letterbox,
      flash: this.flash,
      flashColor: [0.92, 0.26, 0.70],
      bloomBoost: this.intensity * 0.28 + this.flash * 0.35,
      zenith: [0.025, 0.008, 0.065],
      horizon: [0.22, 0.045, 0.14],
      skyLight: [0.18, 0.09, 0.24],
      lightColor: [0.55, 0.24, 0.42],
      aurora: [0.65, 0.14, 0.48],
      tint: [1.06, 0.90, 1.04],
      vignetteBoost: this.intensity * 0.22 + (this.phase === 'cutscene' ? 0.14 : 0),
    };
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.root.visible = false;
    this.scene.remove(this.root);
    for (let i = 0; i < this.geometries.length; i++) this.geometries[i].dispose();
    for (let i = 0; i < this.materials.length; i++) this.materials[i].dispose();
    this.geometries.length = 0;
    this.materials.length = 0;
  }
}
