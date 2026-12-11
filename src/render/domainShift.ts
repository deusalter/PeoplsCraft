// Sundered Moon (domainId = 1), Tempest Eye (domainId = 2), Solar Crucible (domainId = 3),
// Glacial Abyssal Spire (domainId = 4) & The Astral Singularity (domainId = 5) Cutscene & Skybox:
// Domain 1: Splits a colossal 3D moon across the sky with a WuWa-inspired horizon cleave,
//   shifting the world into a crimson-violet eclipse domain with orbiting astrolabe rings,
//   an astral rift tear, 18 rising obsidian monoliths, and 72 rising astral embers.
// Domain 2: Giant Tempest Sovereign hurls a 28-unit blazing lightning halberd straight into the clouds,
//   ripping open a persistent overhead Tempest Eye Vortex with 8 crackling sky-to-ground lightning pillars
//   and 16 orbiting storm-glass monolith shards.
// Domain 3: Giant Crucible Titan hoists a 28-unit molten warhammer and SMASHES STRAIGHT INTO THE SUN,
//   cracking it into 5 drifting blazing solar fragments around a dark volcanic eclipse-core with an
//   intense golden corona ring, 6 towering molten obsidian forge-chains, and 14 rising ember monoliths.
// Domain 4: Glacial Abyssal Spire (Nāga-Śīta — Frost-Reign Sovereign): Sculpted crystalline Frost Sovereign
//   with 6 fanned dorsal wing-blades ascends before a giant Frozen Aurora Eclipse Crown, raises a colossal
//   30-unit Glacial Halberd-Scythe overhead with a diamond star-glint, and cleaves the heavens at t = 2.25s,
//   unleashing a persistent Frozen Crown Ring & Aurora Borealis Halo, 14 rising faceted crystalline Glacier
//   Spire Monoliths, and 64 swirling frost-diamond sky shards.
// Domain 5: The Astral Singularity / Nightlord Sky-Rift Cleave (Kāla-Nāśa — Void-Rift Sovereign):
//   Tall gaunt 3-armed Nightlord silhouette (tarnished blackened-silver gothic plate, crooked shattered crown
//   over a deep hooded cowl, 3rd gaunt skeletal arm channeling a Fractured Night-Tear Orb) ascends and raises
//   a colossal 30-unit chipped & rune-engraved Night-Greatsword, literally slicing open a towering jagged
//   dimensional sky-rift overhead at t = 2.25s — tearing the sky into an exposed dark-core starry cosmos gash
//   edged in radiant astral-violet, pale moonlight-cyan, and crimson fractures, surrounded by 16 floating
//   shattered sky-shards and 68 swirling starry cosmos shards.
import * as THREE from 'three';
import { clamp, hash01, lerp, smoothstep } from '../core/noise';
import {
  applyBossPose,
  bakeSculptedGeo,
  buildClothSegmentGeo,
  buildCurvedHornGeo,
  buildCurvedPlateGeo,
  buildLoftedArmorGeo,
  createBossSkeleton,
  createNeutralPose,
  setClampedRGB,
  type BossPoseTarget,
  type BossProportions,
  type BossSkeleton,
  type RGB,
} from './bossRig';

export type DomainPhase = 'idle' | 'cutscene' | 'active' | 'dissolving';
export type DomainId = 1 | 2 | 3 | 4 | 5;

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
const DOMAIN_MAX_HDR = 1.80;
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

// Domain 4: Glacial Abyssal Spire — Nāga-Śīta (Frost-Reign Sovereign) constants
// 5.4s colossal sculpted crystalline Frost Sovereign + 30-unit Glacial Halberd-Scythe sky-cleave
const GLACIAL_CUTSCENE_DUR = 5.4;
const GLACIAL_RISE_END = 1.40;
const GLACIAL_GLINT_START = 1.65;
const GLACIAL_GLINT_END = 2.22;
const GLACIAL_CLEAVE_START = 1.98;
const GLACIAL_IMPACT = 2.25;
const GLACIAL_CLEAVE_END = 2.52;
const GLACIAL_SIL_FADE_END = 3.76;
const GLACIAL_CROWN_DIST = 200;
const GLACIAL_CROWN_R = 40;
const GLACIAL_CROWN_ELEV = (35 * Math.PI) / 180;
const GLACIAL_SOVEREIGN_DIST = 92;
const GLACIAL_SOVEREIGN_ELEV = (26 * Math.PI) / 180;
const GLACIAL_SPIRE_COUNT = 14;
const GLACIAL_SHARD_COUNT = 64;
const GLACIAL_CROWN_SPIKE_COUNT = 12;

// Domain 5: The Astral Singularity — Kāla-Nāśa (Void-Rift Sovereign) constants
// 5.4s colossal sculpted Void-Rift Sovereign + 30-unit Twin-Crescent Halberd/Odachi splitting a giant dark-core Event-Horizon Eclipse Ring
const VOID_CUTSCENE_DUR = 5.4;
const VOID_RISE_END = 1.40;
const VOID_GLINT_START = 1.65;
const VOID_GLINT_END = 2.22;
const VOID_CLEAVE_START = 1.98;
const VOID_IMPACT = 2.25;
const VOID_CLEAVE_END = 2.52;
const VOID_SIL_FADE_END = 3.76;
const VOID_ECLIPSE_DIST = 200;
const VOID_ECLIPSE_R = 42;
const VOID_ECLIPSE_ELEV = (35 * Math.PI) / 180;
const VOID_SOVEREIGN_DIST = 92;
const VOID_SOVEREIGN_ELEV = (26 * Math.PI) / 180;
const VOID_MONOLITH_COUNT = 16;
const VOID_SHARD_COUNT = 68;

interface VoidMonolithSpec {
  group: THREE.Group;
  cap: THREE.Mesh;
  ring: THREE.Mesh;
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

interface VoidShardSpec {
  angle: number;
  radius: number;
  yOff: number;
  riseSpeed: number;
  orbitSpeed: number;
  scale: number;
  spinSpeed: number;
  phase: number;
}

interface GlacialSpireSpec {
  group: THREE.Group;
  crystalCap: THREE.Mesh;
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

interface GlacialShardSpec {
  angle: number;
  radius: number;
  yOff: number;
  riseSpeed: number;
  orbitSpeed: number;
  scale: number;
  spinSpeed: number;
  phase: number;
}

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

/** Explicit IEC 61966-2-1 sRGB channel decode to linear light space for vertex-color baking. */
function srgbChannelToLinear(c: number): number {
  const s = clamp(c, 0, 1);
  return s <= 0.04045 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
}

function srgbToLinearRGB(r: number, g: number, b: number): RGB {
  return [srgbChannelToLinear(r), srgbChannelToLinear(g), srgbChannelToLinear(b)];
}

/** Sculpted 7-sided beveled lunar crater ridge plate (oriented along +Z for radial lookAt placement). */
function buildLunarCraterPlateGeo(): THREE.BufferGeometry {
  const base = srgbToLinearRGB(0.32, 0.28, 0.44);
  const rim = srgbToLinearRGB(0.62, 0.56, 0.78);
  const geo = buildLoftedArmorGeo(
    [
      { y: -0.45, rx: 0.54, rz: 0.50 },
      { y: -0.10, rx: 0.50, rz: 0.46, sideFlare: 0.08 },
      { y: 0.22, rx: 0.43, rz: 0.40, frontCrest: 0.05, backCrest: 0.04 },
      { y: 0.44, rx: 0.30, rz: 0.28 },
      { y: 0.28, rx: 0.14, rz: 0.13 },
    ],
    7,
    base,
    rim,
    { aoStrength: 0.32, metallicSpec: 0.14 },
  );
  geo.rotateX(Math.PI * 0.5);
  return geo;
}

/** Sculpted 5-sided double-tapered crystalline fracture fang along the cleaved moon seam. */
function buildLunarSeamToothGeo(): THREE.BufferGeometry {
  const geo = buildLoftedArmorGeo(
    [
      { y: -3.0, rx: 0.14, rz: 0.16 },
      { y: -1.45, rx: 1.08, rz: 1.38, frontCrest: 0.36, backCrest: 0.24, sideFlare: 0.16 },
      { y: 0.15, rx: 1.32, rz: 1.62, frontCrest: 0.44, backCrest: 0.30, sideFlare: 0.20 },
      { y: 1.65, rx: 0.88, rz: 1.10, frontCrest: 0.28, sideFlare: 0.12 },
      { y: 3.05, rx: 0.12, rz: 0.14 },
    ],
    5,
    [1, 1, 1],
    [1, 1, 1],
    { aoStrength: 0, metallicSpec: 0 },
  );
  geo.deleteAttribute('color');
  return geo;
}

/** Sculpted beveled celestial astrolabe diamond-chevron finial pointer along local +Y. */
function buildAstrolabePipGeo(): THREE.BufferGeometry {
  const geo = buildLoftedArmorGeo(
    [
      { y: -2.65, rx: 0.16, rz: 0.14 },
      { y: -1.35, rx: 1.12, rz: 0.68, frontCrest: 0.24, backCrest: 0.24, sideFlare: 0.18 },
      { y: -0.15, rx: 1.34, rz: 0.78, frontCrest: 0.30, backCrest: 0.30, sideFlare: 0.24 },
      { y: 1.10, rx: 0.78, rz: 0.48, frontCrest: 0.18, backCrest: 0.18 },
      { y: 2.75, rx: 0.12, rz: 0.10 },
    ],
    6,
    [1, 1, 1],
    [1, 1, 1],
    { aoStrength: 0, metallicSpec: 0 },
  );
  geo.deleteAttribute('color');
  return geo;
}

/** Curved diamond-section glowing fuller rune channel hugging the moon-cleaver greatsword belly. */
function buildSwordFullerRuneGeo(bladeLength: number): THREE.BufferGeometry {
  const segs = 16;
  const ringVerts = 4;
  const pos = new Float32Array((segs + 1) * ringVerts * 3);
  const idx: number[] = [];

  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const u = lerp(0.08, 0.84, t);
    const y = u * bladeLength;
    const curveX = Math.sin(u * Math.PI * 0.92) * 2.15 - u * u * 1.4;
    const env = Math.pow(Math.sin(t * Math.PI), 0.52);
    const hw = 0.24 * env;
    const hd = 0.16 * env;
    const base = i * ringVerts;
    const cx = curveX + 0.16;
    const cz = 0.56;

    pos[base * 3] = cx - hw; pos[base * 3 + 1] = y; pos[base * 3 + 2] = cz;
    pos[(base + 1) * 3] = cx; pos[(base + 1) * 3 + 1] = y; pos[(base + 1) * 3 + 2] = cz + hd;
    pos[(base + 2) * 3] = cx + hw; pos[(base + 2) * 3 + 1] = y; pos[(base + 2) * 3 + 2] = cz;
    pos[(base + 3) * 3] = cx; pos[(base + 3) * 3 + 1] = y; pos[(base + 3) * 3 + 2] = cz - hd * 0.6;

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
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

/** Sculpted swept beveled crescent quillion crossguard wing extending along +X (side=1) or -X (side=-1). */
function buildSwordGuardWingGeo(side: -1 | 1): THREE.BufferGeometry {
  const goldBase = srgbToLinearRGB(0.86, 0.72, 0.40);
  const goldRim = srgbToLinearRGB(1.0, 0.92, 0.66);
  const geo = buildLoftedArmorGeo(
    [
      { y: 0.0, rx: 0.66, rz: 0.58, frontCrest: 0.16, backCrest: 0.14 },
      { y: 1.25, rx: 0.58, rz: 0.52, xOff: -0.16 * side, frontCrest: 0.22, backCrest: 0.16, sideFlare: 0.18 },
      { y: 2.65, rx: 0.44, rz: 0.40, xOff: -0.46 * side, frontCrest: 0.20, backCrest: 0.12, sideFlare: 0.16 },
      { y: 3.90, rx: 0.24, rz: 0.24, xOff: -0.92 * side, frontCrest: 0.12 },
      { y: 4.75, rx: 0.06, rz: 0.07, xOff: -1.35 * side },
    ],
    6,
    goldBase,
    goldRim,
    { aoStrength: 0.26, metallicSpec: 0.36 },
  );
  geo.rotateZ(side > 0 ? -Math.PI * 0.5 : Math.PI * 0.5);
  return geo;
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

    const r = Math.min(1.76, (0.34 * lit * mare + 0.92 * seamGlow * 1.25) * 1.15);
    const g = Math.min(1.76, (0.33 * lit * mare + 0.16 * seamGlow) * 1.12);
    const b = Math.min(1.76, (0.46 * lit * mare + 0.48 * seamGlow * 1.15) * 1.2);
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
    0.34, 0.32, 0.38,
    0.82, 0.80, 0.86,
    0.34, 0.32, 0.38,
    0.82, 0.80, 0.86,
  ]);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.setIndex([0, 1, 2, 0, 2, 3, 0, 3, 4, 0, 4, 1]);
  return geo;
}

/** Razor-sharp angled V-visor slit geometry for colossal cutscene helms (zero BoxGeometry). */
function buildCutsceneVisorVGeo(halfSpan: number, height: number, tilt: number, zCurve: number): THREE.BufferGeometry {
  const inner = halfSpan * 0.14;
  const pos = new Float32Array([
    // Left angled slit (+X)
    inner, 0, zCurve,
    halfSpan, tilt, -zCurve * 0.8,
    halfSpan * 1.06, tilt - height * 0.9, -zCurve * 1.1,
    inner, -height, zCurve * 0.85,
    // Right angled slit (-X)
    -inner, 0, zCurve,
    -halfSpan, tilt, -zCurve * 0.8,
    -halfSpan * 1.06, tilt - height * 0.9, -zCurve * 1.1,
    -inner, -height, zCurve * 0.85,
  ]);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setIndex([0, 1, 2, 0, 2, 3, 4, 6, 5, 4, 7, 6]);
  return geo;
}

/** Faceted furnace T-visor cross geometry for the colossal Solar Crucible Titan helm (zero BoxGeometry). */
function buildCutsceneVisorTGeo(w: number, hBar: number, vW: number, vH: number, zCurve: number): THREE.BufferGeometry {
  const hw = w * 0.5;
  const hh = hBar * 0.5;
  const hvw = vW * 0.5;
  const pos = new Float32Array([
    // Left brow wing (+X)
    0, hh, zCurve,
    hw, hh * 1.15, -zCurve * 0.7,
    hw * 0.94, -hh * 0.85, -zCurve * 0.7,
    0, -hh, zCurve,
    // Right brow wing (-X)
    0, hh, zCurve,
    -hw, hh * 1.15, -zCurve * 0.7,
    -hw * 0.94, -hh * 0.85, -zCurve * 0.7,
    0, -hh, zCurve,
    // Vertical nose-guard furnace slit
    -hvw, -hh * 0.4, zCurve * 0.9,
    hvw, -hh * 0.4, zCurve * 0.9,
    hvw * 0.72, -vH, zCurve * 0.5,
    -hvw * 0.72, -vH, zCurve * 0.5,
  ]);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setIndex([
    0, 2, 1, 0, 3, 2,
    4, 5, 6, 4, 6, 7,
    8, 10, 9, 8, 11, 10,
  ]);
  return geo;
}

/** Sculpted pointed armored sabaton extending forward along +Z via lofted rings. */
function buildCutsceneSabatonGeo(base: RGB, rim: RGB, bulk = 1): THREE.BufferGeometry {
  const geo = buildLoftedArmorGeo(
    [
      { y: -0.14 * bulk, rx: 0.11 * bulk, rz: 0.095 * bulk, zOff: -0.01, backCrest: 0.04 * bulk },
      { y: -0.02, rx: 0.138 * bulk, rz: 0.11 * bulk, zOff: 0.01 },
      { y: 0.13 * bulk, rx: 0.132 * bulk, rz: 0.098 * bulk, zOff: 0.02, frontCrest: 0.032 * bulk },
      { y: 0.27 * bulk, rx: 0.105 * bulk, rz: 0.072 * bulk, zOff: 0.03, frontCrest: 0.042 * bulk },
      { y: 0.38 * bulk, rx: 0.034 * bulk, rz: 0.030 * bulk, zOff: 0.045 },
    ],
    8,
    base,
    rim,
    { aoStrength: 0.28, metallicSpec: 0.28 },
  );
  geo.rotateX(Math.PI * 0.5);
  geo.translate(0, -0.07 * bulk, 0.04 * bulk);
  return geo;
}

/** Populates articulated sculpted upper/lower arms and legs on a colossal cutscene BossSkeleton. */
function populateCutsceneLimbs(
  skel: BossSkeleton,
  trackGeo: <T extends THREE.BufferGeometry>(g: T) => T,
  armorMat: THREE.Material,
  trimMat: THREE.Material,
  base: RGB,
  dark: RGB,
  trim: RGB,
  rim: RGB,
  trimRim: RGB,
  bulk: number,
): void {
  const p = skel.props;
  // Upper arm (tapered deltoid -> muscular bicep -> elbow joint)
  const upperArmGeo = trackGeo(buildLoftedArmorGeo(
    [
      { y: -p.upperArmLen, rx: 0.115 * bulk, rz: 0.11 * bulk },
      { y: -p.upperArmLen * 0.65, rx: 0.145 * bulk, rz: 0.135 * bulk, frontCrest: 0.025 * bulk },
      { y: -p.upperArmLen * 0.28, rx: 0.175 * bulk, rz: 0.16 * bulk, sideFlare: 0.12 },
      { y: 0.04, rx: 0.155 * bulk, rz: 0.145 * bulk },
    ],
    7,
    dark,
    rim,
  ));
  const elbowCopGeo = trackGeo(buildCurvedPlateGeo(0.24 * bulk, 0.22 * bulk, 0.08 * bulk, 0.035 * bulk, trim, trimRim, {
    taperBot: 0.58, flareOut: 0.14, notchBot: 0.06,
  }));
  // Flared armored vambrace forearm + sculpted gauntlet fist
  const forearmGeo = trackGeo(buildLoftedArmorGeo(
    [
      { y: -p.forearmLen - 0.10 * bulk, rx: 0.095 * bulk, rz: 0.10 * bulk, frontCrest: 0.035 * bulk },
      { y: -p.forearmLen * 0.84, rx: 0.135 * bulk, rz: 0.128 * bulk, frontCrest: 0.045 * bulk, sideFlare: 0.14 },
      { y: -p.forearmLen * 0.42, rx: 0.148 * bulk, rz: 0.138 * bulk, backCrest: 0.04 * bulk, sideFlare: 0.12 },
      { y: 0.02, rx: 0.12 * bulk, rz: 0.115 * bulk },
    ],
    7,
    base,
    rim,
    { metallicSpec: 0.28 },
  ));

  // Thigh (broad armored cuisse tapering into articulated knee)
  const thighGeo = trackGeo(buildLoftedArmorGeo(
    [
      { y: -p.thighLen, rx: 0.145 * bulk, rz: 0.145 * bulk, frontCrest: 0.03 * bulk },
      { y: -p.thighLen * 0.62, rx: 0.195 * bulk, rz: 0.19 * bulk, frontCrest: 0.055 * bulk, sideFlare: 0.10 },
      { y: -p.thighLen * 0.22, rx: 0.225 * bulk, rz: 0.215 * bulk, frontCrest: 0.05 * bulk, sideFlare: 0.14 },
      { y: 0.05, rx: 0.19 * bulk, rz: 0.18 * bulk },
    ],
    8,
    dark,
    rim,
  ));
  const kneeCopGeo = trackGeo(buildCurvedPlateGeo(0.28 * bulk, 0.26 * bulk, 0.11 * bulk, 0.04 * bulk, trim, trimRim, {
    taperBot: 0.56, flareOut: 0.16, notchBot: 0.08,
  }));
  // Armored greave shin with sharp front keel ridge + calf swell
  const shinGeo = trackGeo(buildLoftedArmorGeo(
    [
      { y: -p.shinLen, rx: 0.115 * bulk, rz: 0.115 * bulk, frontCrest: 0.03 * bulk },
      { y: -p.shinLen * 0.68, rx: 0.155 * bulk, rz: 0.155 * bulk, zOff: -0.02, frontCrest: 0.065 * bulk, backCrest: 0.04 * bulk },
      { y: -p.shinLen * 0.28, rx: 0.18 * bulk, rz: 0.175 * bulk, zOff: -0.025, frontCrest: 0.075 * bulk, sideFlare: 0.12 },
      { y: 0.04, rx: 0.15 * bulk, rz: 0.145 * bulk, frontCrest: 0.04 * bulk },
    ],
    8,
    base,
    rim,
    { metallicSpec: 0.30 },
  ));
  const sabatonGeo = trackGeo(buildCutsceneSabatonGeo(dark, rim, bulk));

  for (const side of [1, -1] as const) {
    const sh = side > 0 ? skel.shoulderL : skel.shoulderR;
    const el = side > 0 ? skel.elbowL : skel.elbowR;
    const hip = side > 0 ? skel.hipL : skel.hipR;
    const knee = side > 0 ? skel.kneeL : skel.kneeR;
    const ankle = side > 0 ? skel.ankleL : skel.ankleR;

    sh.add(new THREE.Mesh(upperArmGeo, armorMat));
    el.add(new THREE.Mesh(forearmGeo, armorMat));
    const eCop = new THREE.Mesh(elbowCopGeo, trimMat);
    eCop.position.set(0, 0.07 * bulk, -0.10 * bulk);
    eCop.rotation.y = Math.PI;
    el.add(eCop);

    hip.add(new THREE.Mesh(thighGeo, armorMat));
    knee.add(new THREE.Mesh(shinGeo, armorMat));
    const kCop = new THREE.Mesh(kneeCopGeo, trimMat);
    kCop.position.set(0, 0.11 * bulk, 0.12 * bulk);
    knee.add(kCop);
    ankle.add(new THREE.Mesh(sabatonGeo, armorMat));
  }
}

const MOON_SIL_PROPS: BossProportions = {
  pelvisY: 1.66,
  hipX: 0.22,
  thighLen: 0.72,
  shinLen: 0.72,
  spineLen: 0.36,
  chestLen: 0.78,
  shoulderX: 0.62,
  shoulderY: 0.64,
  upperArmLen: 0.56,
  forearmLen: 0.54,
  neckY: 0.78,
  capeY: 0.72,
  capeZ: -0.26,
  capeSegLen: 0.76,
};

const TEMPEST_SIL_PROPS: BossProportions = {
  pelvisY: 1.72,
  hipX: 0.22,
  thighLen: 0.74,
  shinLen: 0.74,
  spineLen: 0.38,
  chestLen: 0.80,
  shoulderX: 0.66,
  shoulderY: 0.66,
  upperArmLen: 0.58,
  forearmLen: 0.56,
  neckY: 0.80,
  capeY: 0.74,
  capeZ: -0.26,
  capeSegLen: 0.80,
};

const SOLAR_SIL_PROPS: BossProportions = {
  pelvisY: 1.66,
  hipX: 0.28,
  thighLen: 0.72,
  shinLen: 0.70,
  spineLen: 0.38,
  chestLen: 0.90,
  shoulderX: 0.80,
  shoulderY: 0.72,
  upperArmLen: 0.62,
  forearmLen: 0.58,
  neckY: 0.88,
  capeY: 0.78,
  capeZ: -0.32,
  capeSegLen: 0.78,
};

const FROST_SIL_PROPS: BossProportions = {
  pelvisY: 1.74,
  hipX: 0.21,
  thighLen: 0.76,
  shinLen: 0.76,
  spineLen: 0.40,
  chestLen: 0.82,
  shoulderX: 0.64,
  shoulderY: 0.68,
  upperArmLen: 0.60,
  forearmLen: 0.58,
  neckY: 0.82,
  capeY: 0.74,
  capeZ: -0.26,
  capeSegLen: 0.82,
};

const VOID_SIL_PROPS: BossProportions = {
  pelvisY: 1.76,
  hipX: 0.22,
  thighLen: 0.76,
  shinLen: 0.76,
  spineLen: 0.40,
  chestLen: 0.84,
  shoulderX: 0.66,
  shoulderY: 0.70,
  upperArmLen: 0.60,
  forearmLen: 0.58,
  neckY: 0.84,
  capeY: 0.76,
  capeZ: -0.27,
  capeSegLen: 0.84,
};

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

    // Crisp volcanic dark-vs-gold contrast: scorched obsidian-crimson outer crust -> glowing molten gold core (<= 1.76)
    const rim = clamp(Math.abs(nx) * 0.55 + Math.abs(ny) * 0.55, 0, 1);
    const heat = 1 - smoothstep(0.28, 0.88, rim);
    const front = smoothstep(-0.35, 0.75, nz);
    const shade = 0.58 + 0.42 * front;
    col[i * 3] = lerp(0.14, 1.76, heat) * shade;
    col[i * 3 + 1] = lerp(0.032, 0.98, heat) * shade;
    col[i * 3 + 2] = lerp(0.014, 0.20, heat) * shade;
  }

  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  pos.needsUpdate = true;
  return geo;
}

/**
 * Sweeping crystalline crescent blade for Nāga-Śīta's colossal 30-unit Glacial Halberd-Scythe.
 * 4-point beveled crystal diamond cross-section with glacial-sapphire spine and bright frost-cyan cutting belly.
 */
function buildGlacialScytheBladeGeo(length: number, sweepX: number, maxWidth: number, thickness: number): THREE.BufferGeometry {
  const segs = 20;
  const ringVerts = 4;
  const pos = new Float32Array((segs + 1) * ringVerts * 3);
  const col = new Float32Array((segs + 1) * ringVerts * 3);
  const idx: number[] = [];

  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    // Curves upward then hooks dramatically outward like a frost-reaper scythe crescent
    const cx = Math.pow(u, 0.88) * sweepX + Math.sin(u * Math.PI) * 1.45;
    const cy = Math.sin(u * Math.PI * 0.72) * length - Math.pow(u, 2.3) * length * 0.62;
    const wProfile = u < 0.45
      ? lerp(0.52, 1.18, Math.sin((u / 0.45) * Math.PI * 0.5))
      : Math.pow(Math.max(0, 1 - (u - 0.45) / 0.55), 0.72) * 1.18;
    const w = maxWidth * wProfile;
    const th = thickness * Math.pow(1 - u * 0.82, 0.62);

    // Local tangent & outward normal in XY plane for crisp beveled scythe profile
    const dx = sweepX * 0.88 * Math.pow(Math.max(u, 0.02), -0.12) + Math.cos(u * Math.PI) * Math.PI * 1.45;
    const dy = Math.cos(u * Math.PI * 0.72) * Math.PI * 0.72 * length - 2.3 * Math.pow(Math.max(u, 0.01), 1.3) * length * 0.62;
    const tLen = Math.hypot(dx, dy) || 1;
    const nx = -dy / tLen;
    const ny = dx / tLen;

    const spineX = cx + nx * w * 0.36;
    const spineY = cy + ny * w * 0.36;
    const midX = cx - nx * w * 0.06;
    const midY = cy - ny * w * 0.06;
    const edgeX = cx - nx * w * 0.68;
    const edgeY = cy - ny * w * 0.68;

    const base = i * ringVerts;
    // 0: deep abyssal glacial spine
    pos[base * 3] = spineX; pos[base * 3 + 1] = spineY; pos[base * 3 + 2] = 0;
    col[base * 3] = 0.06; col[base * 3 + 1] = 0.16; col[base * 3 + 2] = 0.34;
    // 1: front faceted crystal ridge
    pos[(base + 1) * 3] = midX; pos[(base + 1) * 3 + 1] = midY; pos[(base + 1) * 3 + 2] = th;
    col[(base + 1) * 3] = 0.36 + u * 0.22; col[(base + 1) * 3 + 1] = 0.76 + u * 0.16; col[(base + 1) * 3 + 2] = 0.96;
    // 2: razor frost-diamond inner cutting edge
    pos[(base + 2) * 3] = edgeX; pos[(base + 2) * 3 + 1] = edgeY; pos[(base + 2) * 3 + 2] = 0;
    col[(base + 2) * 3] = 0.65; col[(base + 2) * 3 + 1] = 0.94; col[(base + 2) * 3 + 2] = 1.0;
    // 3: back faceted crystal ridge
    pos[(base + 3) * 3] = midX; pos[(base + 3) * 3 + 1] = midY; pos[(base + 3) * 3 + 2] = -th;
    col[(base + 3) * 3] = 0.14; col[(base + 3) * 3 + 1] = 0.38; col[(base + 3) * 3 + 2] = 0.64;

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

/** Razor-bright ice-cyan HDR cutting edge strip hugging the colossal Glacial Halberd-Scythe curve. */
function buildGlacialScytheEdgeGeo(length: number, sweepX: number, maxWidth: number): THREE.BufferGeometry {
  const segs = 20;
  const pos = new Float32Array((segs + 1) * 2 * 3);
  const col = new Float32Array((segs + 1) * 2 * 3);
  const idx: number[] = [];

  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const cx = Math.pow(u, 0.88) * sweepX + Math.sin(u * Math.PI) * 1.45;
    const cy = Math.sin(u * Math.PI * 0.72) * length - Math.pow(u, 2.3) * length * 0.62;
    const wProfile = u < 0.45
      ? lerp(0.52, 1.18, Math.sin((u / 0.45) * Math.PI * 0.5))
      : Math.pow(Math.max(0, 1 - (u - 0.45) / 0.55), 0.72) * 1.18;
    const w = maxWidth * wProfile;

    const dx = sweepX * 0.88 * Math.pow(Math.max(u, 0.02), -0.12) + Math.cos(u * Math.PI) * Math.PI * 1.45;
    const dy = Math.cos(u * Math.PI * 0.72) * Math.PI * 0.72 * length - 2.3 * Math.pow(Math.max(u, 0.01), 1.3) * length * 0.62;
    const tLen = Math.hypot(dx, dy) || 1;
    const nx = -dy / tLen;
    const ny = dx / tLen;

    const bright = 0.58 + 0.42 * Math.sin(u * Math.PI);
    const i0 = i * 2, i1 = i0 + 1;
    pos[i0 * 3] = cx - nx * w * 0.48; pos[i0 * 3 + 1] = cy - ny * w * 0.48; pos[i0 * 3 + 2] = 0.16;
    pos[i1 * 3] = cx - nx * (w * 0.92 + (1 - u) * 0.28); pos[i1 * 3 + 1] = cy - ny * (w * 0.92 + (1 - u) * 0.28); pos[i1 * 3 + 2] = 0.16;
    col[i0 * 3] = 0.35 * bright; col[i0 * 3 + 1] = 0.85 * bright; col[i0 * 3 + 2] = 1.0 * bright;
    col[i1 * 3] = 0.92 * bright; col[i1 * 3 + 1] = 0.98 * bright; col[i1 * 3 + 2] = 1.0 * bright;
    if (i < segs) idx.push(i0, i1, i0 + 2, i1, i1 + 2, i0 + 2);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.setIndex(idx);
  return geo;
}

/**
 * Undulating 3D Aurora Borealis Halo curtain ribbon orbiting the Frozen Aurora Eclipse Crown.
 * Vertex colors shimmer across glacial teal, aurora cyan, and pale frost-violet without washing out.
 */
function buildAuroraRibbonGeo(radius: number, depth: number, waves: number, segs: number): THREE.BufferGeometry {
  const pos = new Float32Array((segs + 1) * 2 * 3);
  const col = new Float32Array((segs + 1) * 2 * 3);
  const idx: number[] = [];

  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const a = u * Math.PI * 2;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const ripple = Math.sin(a * waves) * 4.5 + Math.cos(a * (waves * 2 - 1) + 0.7) * 2.2;
    const rIn = radius + ripple * 0.55;
    const rOut = radius + depth * 0.72 + ripple * 1.15;
    const zWave = Math.cos(a * waves + 0.5) * depth * 0.42;

    const i0 = i * 2;
    const i1 = i0 + 1;
    pos[i0 * 3] = ca * rIn;
    pos[i0 * 3 + 1] = sa * rIn;
    pos[i0 * 3 + 2] = zWave - depth * 0.35;

    pos[i1 * 3] = ca * rOut;
    pos[i1 * 3 + 1] = sa * rOut;
    pos[i1 * 3 + 2] = zWave + depth * 0.45;

    const shimmer = 0.55 + 0.45 * Math.sin(a * waves + 1.1);
    // Inner luminous aurora-cyan/emerald edge
    col[i0 * 3] = 0.18 + 0.22 * shimmer;
    col[i0 * 3 + 1] = 0.72 + 0.18 * shimmer;
    col[i0 * 3 + 2] = 0.92;
    // Outer deep glacial-indigo mist wisp (prevents opaque cyan donut under NormalBlending)
    col[i1 * 3] = 0.04 + 0.06 * (1 - shimmer);
    col[i1 * 3 + 1] = 0.16 + 0.10 * shimmer;
    col[i1 * 3 + 2] = 0.36;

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

/**
 * Sculpted faceted crystalline dorsal wing-blade for Nāga-Śīta's 6 fanned frost-crystal wings.
 * Built with buildLoftedArmorGeo (zero BoxGeometry) for crisp faceted diamond cross-sections.
 */
function buildFrostWingBladeGeo(length: number, width: number, thickness: number, base: RGB, rim: RGB): THREE.BufferGeometry {
  return buildLoftedArmorGeo(
    [
      { y: 0, rx: width * 0.22, rz: thickness * 0.45 },
      { y: length * 0.16, rx: width * 0.46, rz: thickness * 0.92, frontCrest: thickness * 0.42, backCrest: thickness * 0.32, sideFlare: 0.22 },
      { y: length * 0.44, rx: width * 0.56, rz: thickness * 0.84, frontCrest: thickness * 0.48, backCrest: thickness * 0.30, sideFlare: 0.28 },
      { y: length * 0.74, rx: width * 0.36, rz: thickness * 0.54, frontCrest: thickness * 0.30, sideFlare: 0.22 },
      { y: length * 0.92, rx: width * 0.14, rz: thickness * 0.24, frontCrest: thickness * 0.14 },
      { y: length, rx: 0.015, rz: 0.015 },
    ],
    6,
    base,
    rim,
    { aoStrength: 0.20, metallicSpec: 0.38 },
  );
}

/**
 * Faceted asymmetrical crystalline Glacier Spire Monolith via lofted hexagonal crystal rings.
 */
function buildGlacialSpireGeo(height: number, baseR: number, seed: number): THREE.BufferGeometry {
  const j1 = (hash01(1, 1, seed, 7) - 0.5) * 0.45;
  const j2 = (hash01(2, 1, seed, 11) - 0.5) * 0.45;
  const baseCol: RGB = [0.048, 0.125, 0.245];
  const rimCol: RGB = [0.36, 0.86, 1.05];
  return buildLoftedArmorGeo(
    [
      { y: -height * 0.50, rx: baseR * 0.55, rz: baseR * 0.52 },
      { y: -height * 0.28, rx: baseR * 1.05, rz: baseR * 0.96, xOff: j1, frontCrest: baseR * 0.26, sideFlare: 0.16 },
      { y: 0.0, rx: baseR * 0.88, rz: baseR * 0.82, zOff: j2, frontCrest: baseR * 0.22, backCrest: baseR * 0.18, sideFlare: 0.18 },
      { y: height * 0.26, rx: baseR * 0.62, rz: baseR * 0.58, xOff: -j1 * 0.6, frontCrest: baseR * 0.16, sideFlare: 0.14 },
      { y: height * 0.44, rx: baseR * 0.26, rz: baseR * 0.24, zOff: -j2 * 0.4 },
      { y: height * 0.52, rx: 0.12, rz: 0.12 },
    ],
    6,
    baseCol,
    rimCol,
    { aoStrength: 0.22, metallicSpec: 0.36 },
  );
}

/**
 * Undulating crimson-violet gravitational lensing accretion ribbon orbiting the Astral Singularity eclipse ring.
 */
function buildVoidAccretionRibbonGeo(radius: number, depth: number, waves: number, segs: number): THREE.BufferGeometry {
  const pos = new Float32Array((segs + 1) * 2 * 3);
  const col = new Float32Array((segs + 1) * 2 * 3);
  const idx: number[] = [];

  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const a = u * Math.PI * 2;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const ripple = Math.sin(a * waves) * 4.2 + Math.cos(a * (waves * 2 - 1) + 0.5) * 2.0;
    const rIn = radius + ripple * 0.45;
    const rOut = radius + depth * 0.78 + ripple * 1.15;
    const zWave = Math.cos(a * waves + 0.8) * depth * 0.38;

    const i0 = i * 2;
    const i1 = i0 + 1;
    pos[i0 * 3] = ca * rIn;
    pos[i0 * 3 + 1] = sa * rIn;
    pos[i0 * 3 + 2] = zWave - depth * 0.28;

    pos[i1 * 3] = ca * rOut;
    pos[i1 * 3 + 1] = sa * rOut;
    pos[i1 * 3 + 2] = zWave + depth * 0.36;

    const shimmer = 0.55 + 0.45 * Math.sin(a * waves + 0.9);
    // Inner blazing crimson-violet lensing edge
    col[i0 * 3] = 0.84 + 0.16 * shimmer;
    col[i0 * 3 + 1] = 0.14 + 0.14 * shimmer;
    col[i0 * 3 + 2] = 0.82 + 0.18 * (1 - shimmer);
    // Outer deep astral-indigo mist wisp
    col[i1 * 3] = 0.22 + 0.18 * shimmer;
    col[i1 * 3 + 1] = 0.04 + 0.08 * shimmer;
    col[i1 * 3 + 2] = 0.56 + 0.24 * (1 - shimmer);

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

const SOFT_CORONA_VERT = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const SOFT_CORONA_FRAG = /* glsl */ `
uniform vec3 uColor;
uniform vec3 uOuterColor;
uniform float uOpacity;
varying vec2 vUv;
void main() {
  // vUv.y: 0.0 at inner eclipse rim -> 1.0 at outer fade boundary
  float r = clamp(vUv.y, 0.0, 1.0);
  float innerSoft = smoothstep(0.0, 0.14, r);
  float outerFalloff = pow(max(0.0, 1.0 - r), 2.35);
  float shimmer = 0.88 + 0.12 * sin(vUv.x * 37.6991);
  float a = innerSoft * outerFalloff * shimmer * uOpacity;
  if (a <= 0.005) discard;
  vec3 col = mix(uColor, uOuterColor, smoothstep(0.08, 0.85, r));
  col = min(col, vec3(1.80));
  gl_FragColor = vec4(col, clamp(a, 0.0, 0.92));
}
`;

/** Radial ring strip with UVs (u = angle 0..1, v = radial 0..1) for smooth NormalBlending eclipse corona falloff. */
function buildSoftCoronaRingGeo(innerR: number, outerR: number, segs = 56): THREE.BufferGeometry {
  const pos = new Float32Array((segs + 1) * 2 * 3);
  const uv = new Float32Array((segs + 1) * 2 * 2);
  const idx: number[] = [];
  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const a = u * Math.PI * 2;
    const ca = Math.cos(a), sa = Math.sin(a);
    const i0 = i * 2, i1 = i0 + 1;
    pos[i0 * 3] = ca * innerR; pos[i0 * 3 + 1] = sa * innerR; pos[i0 * 3 + 2] = 0;
    uv[i0 * 2] = u; uv[i0 * 2 + 1] = 0;
    pos[i1 * 3] = ca * outerR; pos[i1 * 3 + 1] = sa * outerR; pos[i1 * 3 + 2] = 0;
    uv[i1 * 2] = u; uv[i1 * 2 + 1] = 1;
    if (i < segs) idx.push(i0, i1, i0 + 2, i1, i1 + 2, i0 + 2);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geo.setIndex(idx);
  return geo;
}

// Starry Cosmic-Void Sky-Rift GLSL Shader for Domain 5 (*The Astral Singularity* / Sky-Rift Cleave)
const COSMOS_RIFT_VERT = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const COSMOS_RIFT_FRAG = /* glsl */ `
uniform float uTime;
uniform float uOpacity;
varying vec2 vUv;

float hash21(vec2 p) {
  p = fract(p * vec2(127.1, 311.7));
  p += dot(p, p + 34.53);
  return fract(p.x * p.y);
}

void main() {
  // Distance from vertical center seam (0 at core, 1 at jagged torn sky-lip)
  float edgeDist = abs(vUv.x - 0.5) * 2.0;
  float endFade = smoothstep(0.0, 0.08, vUv.y) * smoothstep(1.0, 0.92, vUv.y);
  float alpha = endFade * smoothstep(1.0, 0.88, edgeDist) * uOpacity;
  if (alpha <= 0.01) discard;

  // Exposed pitch-black starry deep-space cosmos inside the torn sky-gash
  vec2 st = vec2(vUv.x * 7.0, vUv.y * 16.0 - uTime * 0.08);
  vec2 cell = floor(st * 4.5);
  vec2 f = fract(st * 4.5) - 0.5;
  float r = hash21(cell);
  vec2 off = vec2(hash21(cell + 13.7) - 0.5, hash21(cell + 29.1) - 0.5) * 0.64;
  float d = length(f - off);
  float tw = 0.55 + 0.45 * sin(uTime * (2.2 + r * 4.2) + r * 51.0);
  float star = step(0.76, r) * smoothstep(0.18, 0.02, d) * tw;

  // Secondary micro-star dust layer
  vec2 cell2 = floor(st * 11.0);
  vec2 f2 = fract(st * 11.0) - 0.5;
  float r2 = hash21(cell2 + 71.3);
  float micro = step(0.86, r2) * smoothstep(0.18, 0.03, length(f2)) * (0.55 + 0.45 * cos(uTime * 3.6 + r2 * 37.0));

  // Swirling cosmic nebula bands inside the dark rift
  float neb = 0.5 + 0.5 * sin(vUv.y * 12.0 + vUv.x * 6.0 - uTime * 0.7) * cos(vUv.y * 9.0 - vUv.x * 8.0 + uTime * 0.45);
  vec3 cosmos = vec3(0.008, 0.006, 0.022)
    + vec3(0.14, 0.04, 0.28) * neb * (0.5 + 0.5 * edgeDist)
    + vec3(0.05, 0.14, 0.26) * (1.0 - neb) * 0.42;

  // Crisp stars in pale moonlight-cyan, starlight-white, and crimson-violet (<= 1.78)
  vec3 starCol = r > 0.94 ? vec3(1.66, 0.42, 1.24) : r > 0.85 ? vec3(0.72, 1.44, 1.78) : vec3(1.38, 1.52, 1.78);
  cosmos += starCol * (star * 1.12 + micro * 0.58);

  // Radiant jagged sky-tear edge framing: astral-violet -> pale moonlight-cyan -> crimson fracture rim (<= 1.80)
  float rimBand = smoothstep(0.64, 0.96, edgeDist);
  float hotLip = smoothstep(0.84, 0.99, edgeDist);
  float wave = 0.5 + 0.5 * sin(vUv.y * 28.0 - uTime * 3.8);
  vec3 rimViolet = mix(vec3(1.12, 0.24, 1.74), vec3(0.60, 1.38, 1.78), wave);
  vec3 rimCrimson = vec3(1.76, 0.30, 1.04);
  vec3 col = mix(cosmos, rimViolet, rimBand * 0.88);
  col = mix(col, rimCrimson, hotLip * 0.72);
  col = clamp(col, 0.0, 1.80);
  gl_FragColor = vec4(col, alpha);
}
`;

/**
 * Towering jagged dimensional Sky-Rift Cosmos Gash geometry with UVs for COSMOS_RIFT_FRAG.
 */
function buildSkyRiftGashGeo(maxWidth: number, height: number): THREE.BufferGeometry {
  const segs = 28;
  const pos = new Float32Array((segs + 1) * 2 * 3);
  const uv = new Float32Array((segs + 1) * 2 * 2);
  const idx: number[] = [];

  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const y = (u - 0.5) * height;
    const env = Math.pow(Math.sin(u * Math.PI), 0.62);
    const spineJag = Math.sin(u * Math.PI * 5.0) * 6.5 + Math.cos(u * Math.PI * 11.0 + 0.7) * 3.2;
    const widthJagL = 1 + 0.24 * Math.sin(u * Math.PI * 13.0 + 0.4);
    const widthJagR = 1 + 0.24 * Math.cos(u * Math.PI * 15.0 + 1.1);
    const hw = maxWidth * 0.5 * env;

    const i0 = i * 2;
    const i1 = i0 + 1;
    pos[i0 * 3] = spineJag - hw * widthJagL; pos[i0 * 3 + 1] = y; pos[i0 * 3 + 2] = 0;
    pos[i1 * 3] = spineJag + hw * widthJagR; pos[i1 * 3 + 1] = y; pos[i1 * 3 + 2] = 0;
    uv[i0 * 2] = 0; uv[i0 * 2 + 1] = u;
    uv[i1 * 2] = 1; uv[i1 * 2 + 1] = u;

    if (i < segs) idx.push(i0, i1, i0 + 2, i1, i1 + 2, i0 + 2);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geo.setIndex(idx);
  return geo;
}

/**
 * Jagged radiant tear-lip ribbon along the left (-1) or right (+1) edge of the Sky-Rift Cleave.
 */
function buildSkyRiftLipGeo(side: -1 | 1, height: number, thickness: number): THREE.BufferGeometry {
  const segs = 28;
  const pos = new Float32Array((segs + 1) * 2 * 3);
  const col = new Float32Array((segs + 1) * 2 * 3);
  const idx: number[] = [];

  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const y = (u - 0.5) * height;
    const env = Math.pow(Math.sin(u * Math.PI), 0.58);
    const spineJag = Math.sin(u * Math.PI * 5.0) * 6.5 + Math.cos(u * Math.PI * 11.0 + 0.7) * 3.2;
    const jag = side < 0
      ? 1 + 0.24 * Math.sin(u * Math.PI * 13.0 + 0.4)
      : 1 + 0.24 * Math.cos(u * Math.PI * 15.0 + 1.1);
    const xInner = spineJag + side * (2.0 * env * jag);
    const xOuter = xInner + side * (thickness * (0.45 + 0.55 * env) * jag);
    const bright = 0.45 + 0.55 * env;

    const i0 = i * 2;
    const i1 = i0 + 1;
    pos[i0 * 3] = xInner; pos[i0 * 3 + 1] = y; pos[i0 * 3 + 2] = 1.5;
    pos[i1 * 3] = xOuter; pos[i1 * 3 + 1] = y; pos[i1 * 3 + 2] = -1.0;

    // Inner razor edge: pale moonlight-cyan / crimson-violet blend
    const wave = 0.5 + 0.5 * Math.sin(u * Math.PI * 9.0);
    col[i0 * 3] = lerp(0.75, 1.0, wave) * bright;
    col[i0 * 3 + 1] = lerp(0.88, 0.32, wave) * bright;
    col[i0 * 3 + 2] = 1.0 * bright;
    // Outer feathered astral-violet crack edge
    col[i1 * 3] = 0.48 * bright;
    col[i1 * 3 + 1] = 0.14 * bright;
    col[i1 * 3 + 2] = 0.88 * bright;

    if (i < segs) idx.push(i0, i1, i0 + 2, i1, i1 + 2, i0 + 2);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.setIndex(idx);
  return geo;
}

/**
 * Colossal 30-unit Chipped & Rune-Engraved Night-Greatsword blade for Kāla-Nāśa's Domain 5 Sky-Rift Cleave.
 */
function buildVoidCutsceneOdachiGeo(length: number, _sweepX: number, maxWidth: number, thickness: number): THREE.BufferGeometry {
  const segs = 24;
  const ringVerts = 4;
  const pos = new Float32Array((segs + 1) * ringVerts * 3);
  const col = new Float32Array((segs + 1) * ringVerts * 3);
  const idx: number[] = [];

  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const cy = u * length;
    const wProfile = u < 0.16
      ? lerp(0.86, 1.06, u / 0.16)
      : u < 0.78
        ? lerp(1.06, 0.72, (u - 0.16) / 0.62)
        : Math.pow(Math.max(0, 1 - (u - 0.78) / 0.22), 0.72) * 0.72;
    const chipR = (Math.abs(u - 0.30) < 0.04 ? 0.30 : 0) + (Math.abs(u - 0.62) < 0.035 ? 0.24 : 0);
    const chipL = (Math.abs(u - 0.46) < 0.04 ? 0.28 : 0);
    const hwR = Math.max(0.05, maxWidth * 0.5 * wProfile * (1 - chipR));
    const hwL = Math.max(0.05, maxWidth * 0.5 * wProfile * (1 - chipL));
    const th = thickness * Math.pow(1 - u * 0.82, 0.64);

    const base = i * ringVerts;
    pos[base * 3] = -hwL; pos[base * 3 + 1] = cy; pos[base * 3 + 2] = 0;
    col[base * 3] = 0.44 + u * 0.18; col[base * 3 + 1] = 0.48 + u * 0.16; col[base * 3 + 2] = 0.64 + u * 0.16;

    pos[(base + 1) * 3] = 0; pos[(base + 1) * 3 + 1] = cy; pos[(base + 1) * 3 + 2] = th;
    col[(base + 1) * 3] = 0.26 + u * 0.14; col[(base + 1) * 3 + 1] = 0.28 + u * 0.14; col[(base + 1) * 3 + 2] = 0.40 + u * 0.16;

    pos[(base + 2) * 3] = hwR; pos[(base + 2) * 3 + 1] = cy; pos[(base + 2) * 3 + 2] = 0;
    col[(base + 2) * 3] = 0.56 + u * 0.16; col[(base + 2) * 3 + 1] = 0.60 + u * 0.16; col[(base + 2) * 3 + 2] = 0.76 + u * 0.16;

    pos[(base + 3) * 3] = 0; pos[(base + 3) * 3 + 1] = cy; pos[(base + 3) * 3 + 2] = -th;
    col[(base + 3) * 3] = 0.06; col[(base + 3) * 3 + 1] = 0.06; col[(base + 3) * 3 + 2] = 0.11;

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

/** Jagged astral-indigo / crimson-violet glowing rune-crack vein running down the 30-unit Night-Greatsword. */
function buildVoidCutsceneEdgeGeo(length: number, _sweepX: number, maxWidth: number): THREE.BufferGeometry {
  const segs = 24;
  const pos = new Float32Array((segs + 1) * 2 * 3);
  const col = new Float32Array((segs + 1) * 2 * 3);
  const idx: number[] = [];

  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const cy = lerp(0.6, length * 0.94, u);
    const zig = Math.sin(u * Math.PI * 10.0) * (maxWidth * 0.16) + Math.cos(u * Math.PI * 17.0) * (maxWidth * 0.08);
    const hw = lerp(maxWidth * 0.12, maxWidth * 0.03, u);
    const bright = 0.60 + 0.40 * Math.sin(u * Math.PI);

    const i0 = i * 2;
    const i1 = i0 + 1;
    pos[i0 * 3] = zig - hw; pos[i0 * 3 + 1] = cy; pos[i0 * 3 + 2] = 0.68;
    pos[i1 * 3] = zig + hw; pos[i1 * 3 + 1] = cy; pos[i1 * 3 + 2] = 0.68;

    col[i0 * 3] = 0.62 * bright; col[i0 * 3 + 1] = 0.44 * bright; col[i0 * 3 + 2] = 1.0 * bright;
    col[i1 * 3] = 0.98 * bright; col[i1 * 3 + 1] = 0.68 * bright; col[i1 * 3 + 2] = 1.0 * bright;

    if (i < segs) idx.push(i0, i1, i0 + 2, i1, i1 + 2, i0 + 2);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.setIndex(idx);
  return geo;
}

/** Faceted shattered floating Sky-Shard / Gothic Rift-Spire Fragment via lofted rings (zero BoxGeometry). */
function buildVoidMonolithGeo(height: number, baseR: number, seed: number): THREE.BufferGeometry {
  const j1 = (hash01(1, 1, seed, 7) - 0.5) * 0.48;
  const j2 = (hash01(2, 1, seed, 11) - 0.5) * 0.48;
  const baseCol: RGB = [0.036, 0.032, 0.068];
  const rimCol: RGB = [0.56, 0.72, 0.98];
  return buildLoftedArmorGeo(
    [
      { y: -height * 0.52, rx: 0.14, rz: 0.14 },
      { y: -height * 0.30, rx: baseR * 0.78, rz: baseR * 0.58, xOff: j1, frontCrest: baseR * 0.32, sideFlare: 0.24 },
      { y: 0.02, rx: baseR * 1.04, rz: baseR * 0.66, zOff: j2, frontCrest: baseR * 0.34, backCrest: baseR * 0.22, sideFlare: 0.28 },
      { y: height * 0.28, rx: baseR * 0.62, rz: baseR * 0.46, xOff: -j1 * 0.6, frontCrest: baseR * 0.20, sideFlare: 0.18 },
      { y: height * 0.46, rx: baseR * 0.22, rz: baseR * 0.18, zOff: -j2 * 0.4 },
      { y: height * 0.56, rx: 0.08, rz: 0.08 },
    ],
    5,
    baseCol,
    rimCol,
    { aoStrength: 0.24, metallicSpec: 0.38 },
  );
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
  private readonly moonSkel: BossSkeleton;
  private readonly moonPose: BossPoseTarget = createNeutralPose();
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
  private readonly tempestSkel: BossSkeleton;
  private readonly tempestPose: BossPoseTarget = createNeutralPose();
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
  private readonly solarSkel: BossSkeleton;
  private readonly solarPose: BossPoseTarget = createNeutralPose();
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
  private readonly sCoronaHaloMat: THREE.ShaderMaterial;
  private readonly sFragmentMat: THREE.MeshBasicMaterial;
  private readonly sShockAMat: THREE.MeshBasicMaterial;
  private readonly sShockBMat: THREE.MeshBasicMaterial;
  private readonly sCrackMat: THREE.MeshBasicMaterial;
  private readonly sTitanArmorMat: THREE.MeshBasicMaterial;
  private readonly sTitanTrimMat: THREE.MeshBasicMaterial;
  private readonly sTitanCloakMat: THREE.MeshBasicMaterial;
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

  // Domain 4: Glacial Abyssal Spire — Nāga-Śīta (Frost-Reign Sovereign) scene graph
  private readonly glacialRoot = new THREE.Group();
  private readonly glacialPivot = new THREE.Group();
  private readonly glacialCrownGroup = new THREE.Group();
  private readonly glacialEclipseCore: THREE.Mesh;
  private readonly glacialCrownRing = new THREE.Group();
  private readonly glacialCrownOuterRing = new THREE.Group();
  private readonly glacialAuroraHalo: THREE.Mesh;
  private readonly glacialAuroraInner: THREE.Mesh;
  private readonly glacialShockA: THREE.Mesh;
  private readonly glacialShockB: THREE.Mesh;
  private readonly glacialFractureGroup = new THREE.Group();
  private readonly glacialCutsceneRoot = new THREE.Group();
  private readonly glacialSovereignGroup = new THREE.Group();
  private readonly frostSkel: BossSkeleton;
  private readonly frostPose: BossPoseTarget = createNeutralPose();
  private readonly glacialWingBlades: THREE.Group[] = [];
  private readonly glacialWeaponPivot = new THREE.Group();
  private readonly glacialWeaponGroup = new THREE.Group();
  private readonly glacialWeaponRing: THREE.Mesh;
  private readonly glacialGlintGroup = new THREE.Group();
  private readonly glacialCleaveArc: THREE.Mesh;
  private readonly glacialSpireRoot = new THREE.Group();
  private readonly glacialSpires: GlacialSpireSpec[] = [];
  private readonly glacialShardMesh: THREE.InstancedMesh;
  private readonly glacialShards: GlacialShardSpec[] = [];

  // Domain 4 animated materials (all HDR strictly clamped <= 2.2)
  private readonly gEclipseCoreMat: THREE.MeshBasicMaterial;
  private readonly gCrownRingMat: THREE.MeshBasicMaterial;
  private readonly gCrownOuterMat: THREE.MeshBasicMaterial;
  private readonly gAuroraMat: THREE.MeshBasicMaterial;
  private readonly gShockAMat: THREE.MeshBasicMaterial;
  private readonly gShockBMat: THREE.MeshBasicMaterial;
  private readonly gFractureMat: THREE.MeshBasicMaterial;
  private readonly gArmorMat: THREE.MeshBasicMaterial;
  private readonly gTrimMat: THREE.MeshBasicMaterial;
  private readonly gCloakMat: THREE.MeshBasicMaterial;
  private readonly gWingMat: THREE.MeshBasicMaterial;
  private readonly gVisorMat: THREE.MeshBasicMaterial;
  private readonly gCoreGlowMat: THREE.MeshBasicMaterial;
  private readonly gWeaponShaftMat: THREE.MeshBasicMaterial;
  private readonly gWeaponBladeMat: THREE.MeshBasicMaterial;
  private readonly gWeaponEdgeMat: THREE.MeshBasicMaterial;
  private readonly gWeaponSilverMat: THREE.MeshBasicMaterial;
  private readonly gGlintMat: THREE.MeshBasicMaterial;
  private readonly gCleaveArcMat: THREE.MeshBasicMaterial;
  private readonly gSpireMat: THREE.MeshBasicMaterial;
  private readonly gSpireGlowMat: THREE.MeshBasicMaterial;
  private readonly gShardMat: THREE.MeshBasicMaterial;

  // Domain 5: The Astral Singularity — Kāla-Nāśa (Void-Rift Sovereign) scene graph
  private readonly voidRoot = new THREE.Group();
  private readonly voidPivot = new THREE.Group();
  private readonly voidEclipseGroup = new THREE.Group();
  private readonly voidBlackCore: THREE.Mesh;
  private readonly voidEclipseHalfL = new THREE.Group();
  private readonly voidEclipseHalfR = new THREE.Group();
  private readonly voidOrbitRingOuter = new THREE.Group();
  private readonly voidOrbitRingInner = new THREE.Group();
  private readonly voidAccretionOuter: THREE.Mesh;
  private readonly voidAccretionInner: THREE.Mesh;
  private readonly voidRiftBeam: THREE.Mesh;
  private readonly voidRiftCore: THREE.Mesh;
  private readonly voidCosmosGash: THREE.Mesh;
  private readonly voidThirdArm = new THREE.Group();
  private readonly voidShockA: THREE.Mesh;
  private readonly voidShockB: THREE.Mesh;
  private readonly voidFractureGroup = new THREE.Group();
  private readonly voidCutsceneRoot = new THREE.Group();
  private readonly voidSovereignGroup = new THREE.Group();
  private readonly voidSkel: BossSkeleton;
  private readonly voidPose: BossPoseTarget = createNeutralPose();
  private readonly voidSovHaloOuter = new THREE.Group();
  private readonly voidSovHaloInner = new THREE.Group();
  private readonly voidSovRingL = new THREE.Group();
  private readonly voidSovRingR = new THREE.Group();
  private readonly voidWeaponPivot = new THREE.Group();
  private readonly voidWeaponGroup = new THREE.Group();
  private readonly voidWeaponRing: THREE.Mesh;
  private readonly voidGlintGroup = new THREE.Group();
  private readonly voidCleaveArc: THREE.Mesh;
  private readonly voidMonolithRoot = new THREE.Group();
  private readonly voidMonoliths: VoidMonolithSpec[] = [];
  private readonly voidShardMesh: THREE.InstancedMesh;
  private readonly voidShards: VoidShardSpec[] = [];

  // Domain 5 animated materials (ALL HDR strictly clamped <= 2.2, dark-core contrast with zero whiteout)
  private readonly vBlackCoreMat: THREE.MeshBasicMaterial;
  private readonly vEclipseRingMat: THREE.MeshBasicMaterial;
  private readonly vEclipseInnerMat: THREE.MeshBasicMaterial;
  private readonly vOrbitOuterMat: THREE.MeshBasicMaterial;
  private readonly vOrbitInnerMat: THREE.MeshBasicMaterial;
  private readonly vAccretionMat: THREE.MeshBasicMaterial;
  private readonly vRiftBeamMat: THREE.MeshBasicMaterial;
  private readonly vRiftCoreMat: THREE.MeshBasicMaterial;
  private readonly vCosmosGashMat: THREE.ShaderMaterial;
  private readonly vCyanFractureMat: THREE.MeshBasicMaterial;
  private readonly vShockAMat: THREE.MeshBasicMaterial;
  private readonly vShockBMat: THREE.MeshBasicMaterial;
  private readonly vFractureMat: THREE.MeshBasicMaterial;
  private readonly vArmorMat: THREE.MeshBasicMaterial;
  private readonly vTrimMat: THREE.MeshBasicMaterial;
  private readonly vCloakMat: THREE.MeshBasicMaterial;
  private readonly vVisorMat: THREE.MeshBasicMaterial;
  private readonly vHaloMat: THREE.MeshBasicMaterial;
  private readonly vWeaponShaftMat: THREE.MeshBasicMaterial;
  private readonly vWeaponBladeMat: THREE.MeshBasicMaterial;
  private readonly vWeaponEdgeMat: THREE.MeshBasicMaterial;
  private readonly vWeaponTrimMat: THREE.MeshBasicMaterial;
  private readonly vGlintMat: THREE.MeshBasicMaterial;
  private readonly vCleaveArcMat: THREE.MeshBasicMaterial;
  private readonly vMonolithMat: THREE.MeshBasicMaterial;
  private readonly vMonolithGlowMat: THREE.MeshBasicMaterial;
  private readonly vShardMat: THREE.MeshBasicMaterial;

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
  private readonly mantleArmorMat: THREE.MeshBasicMaterial;
  private readonly mantleEyeMat: THREE.MeshBasicMaterial;
  private readonly mantleCrownMat: THREE.MeshBasicMaterial;
  private readonly riftBeamMat: THREE.MeshBasicMaterial;
  private readonly riftCoreMat: THREE.MeshBasicMaterial;
  private readonly auraHaloMat: THREE.ShaderMaterial;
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

    // ---- Shared HDR materials (NormalBlending only, strictly clamped <= 1.80) ----
    this.moonShellMat = trackMat(new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, transparent: true, opacity: 1 }));
    this.craterMat = trackMat(new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, transparent: true, opacity: 1 }));
    this.craterMat.color.setRGB(1, 1, 1);

    // Blazing HDR molten crimson-violet fracture inner face (clamped <= 1.80)
    this.fractureMat = trackMat(new THREE.MeshBasicMaterial({ toneMapped: false, side: THREE.DoubleSide, transparent: true, opacity: 1 }));
    setClampedRGB(this.fractureMat.color, 1.62, 0.20, 0.56, DOMAIN_MAX_HDR);

    this.fractureCoreMat = trackMat(new THREE.MeshBasicMaterial({ toneMapped: false, side: THREE.DoubleSide, transparent: true, opacity: 1 }));
    setClampedRGB(this.fractureCoreMat.color, 1.78, 0.54, 0.92, DOMAIN_MAX_HDR);

    this.ringAMat = trackMat(new THREE.MeshBasicMaterial({ toneMapped: false, transparent: true, opacity: 0.88, blending: THREE.NormalBlending, depthWrite: false }));
    setClampedRGB(this.ringAMat.color, 1.36, 0.96, 1.76, DOMAIN_MAX_HDR);

    this.ringBMat = trackMat(new THREE.MeshBasicMaterial({ toneMapped: false, transparent: true, opacity: 0.82, blending: THREE.NormalBlending, depthWrite: false }));
    setClampedRGB(this.ringBMat.color, 1.68, 0.30, 1.12, DOMAIN_MAX_HDR);

    this.cleaveBladeMat = trackMat(new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, transparent: true, opacity: 0, blending: THREE.NormalBlending, depthWrite: false, side: THREE.DoubleSide }));
    setClampedRGB(this.cleaveBladeMat.color, 1.78, 0.44, 0.88, DOMAIN_MAX_HDR);

    this.cleaveTrailMat = trackMat(new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, transparent: true, opacity: 0, blending: THREE.NormalBlending, depthWrite: false, side: THREE.DoubleSide }));
    setClampedRGB(this.cleaveTrailMat.color, 1.56, 0.18, 0.84, DOMAIN_MAX_HDR);

    this.shockAMat = trackMat(new THREE.MeshBasicMaterial({ toneMapped: false, transparent: true, opacity: 0, blending: THREE.NormalBlending, depthWrite: false, side: THREE.DoubleSide }));
    setClampedRGB(this.shockAMat.color, 1.78, 0.42, 0.86, DOMAIN_MAX_HDR);

    this.shockBMat = trackMat(new THREE.MeshBasicMaterial({ toneMapped: false, transparent: true, opacity: 0, blending: THREE.NormalBlending, depthWrite: false, side: THREE.DoubleSide }));
    setClampedRGB(this.shockBMat.color, 1.48, 0.24, 1.38, DOMAIN_MAX_HDR);

    this.riftBeamMat = trackMat(new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, transparent: true, opacity: 0, blending: THREE.NormalBlending, depthWrite: false, side: THREE.DoubleSide }));
    setClampedRGB(this.riftBeamMat.color, 1.48, 0.18, 0.88, DOMAIN_MAX_HDR);

    this.riftCoreMat = trackMat(new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, transparent: true, opacity: 0, blending: THREE.NormalBlending, depthWrite: false, side: THREE.DoubleSide }));
    setClampedRGB(this.riftCoreMat.color, 1.78, 0.62, 1.24, DOMAIN_MAX_HDR);

    this.auraHaloMat = trackMat(new THREE.ShaderMaterial({
      vertexShader: SOFT_CORONA_VERT,
      fragmentShader: SOFT_CORONA_FRAG,
      uniforms: {
        uColor: { value: new THREE.Color(1.48, 0.22, 0.82) },
        uOuterColor: { value: new THREE.Color(0.32, 0.05, 0.26) },
        uOpacity: { value: 0 },
      },
      blending: THREE.NormalBlending,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      toneMapped: false,
    }));

    this.monolithMat = trackMat(new THREE.MeshBasicMaterial({ toneMapped: false, transparent: true, opacity: 1 }));
    this.monolithMat.color.setRGB(0.06, 0.04, 0.11);

    this.runeMat = trackMat(new THREE.MeshBasicMaterial({ toneMapped: false, transparent: true, opacity: 1 }));
    setClampedRGB(this.runeMat.color, 1.68, 0.24, 0.86, DOMAIN_MAX_HDR);

    this.emberMat = trackMat(new THREE.MeshBasicMaterial({ toneMapped: false, transparent: true, opacity: 0.92, blending: THREE.NormalBlending, depthWrite: false }));
    this.emberMat.color.setRGB(1, 1, 1);

    this.debrisMat = trackMat(new THREE.MeshBasicMaterial({ toneMapped: false, transparent: true, opacity: 1 }));
    setClampedRGB(this.debrisMat.color, 1.58, 0.26, 0.68, DOMAIN_MAX_HDR);

    // Colossal 3D Moon-Cleaver Greatsword + Glint + Swordsman Mantle Silhouette materials
    this.swordBladeMat = trackMat(new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, transparent: true, opacity: 1, side: THREE.DoubleSide }));
    this.swordEdgeMat = trackMat(new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, transparent: true, opacity: 1, blending: THREE.NormalBlending, depthWrite: false, side: THREE.DoubleSide }));
    setClampedRGB(this.swordEdgeMat.color, 1.72, 0.34, 0.74, DOMAIN_MAX_HDR);
    this.swordGoldMat = trackMat(new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, transparent: true, opacity: 1 }));
    this.swordGoldMat.color.setRGB(1, 1, 1);
    this.swordHiltMat = trackMat(new THREE.MeshBasicMaterial({ toneMapped: false, transparent: true, opacity: 1 }));
    this.swordHiltMat.color.setRGB(0.11, 0.08, 0.19);
    this.swordRingMat = trackMat(new THREE.MeshBasicMaterial({ toneMapped: false, transparent: true, opacity: 0.92, blending: THREE.NormalBlending, depthWrite: false }));
    setClampedRGB(this.swordRingMat.color, 1.68, 0.48, 1.08, DOMAIN_MAX_HDR);
    this.swordGlintMat = trackMat(new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, transparent: true, opacity: 0, blending: THREE.NormalBlending, depthWrite: false, side: THREE.DoubleSide }));
    setClampedRGB(this.swordGlintMat.color, 1.78, 0.72, 1.18, DOMAIN_MAX_HDR);
    this.swordArcMat = trackMat(new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, transparent: true, opacity: 0, blending: THREE.NormalBlending, depthWrite: false, side: THREE.DoubleSide }));
    setClampedRGB(this.swordArcMat.color, 1.74, 0.38, 0.92, DOMAIN_MAX_HDR);
    this.mantleCloakMat = trackMat(new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, transparent: true, opacity: 0.92, side: THREE.DoubleSide }));
    this.mantleArmorMat = trackMat(new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, transparent: true, opacity: 0.96 }));
    this.mantleEyeMat = trackMat(new THREE.MeshBasicMaterial({ toneMapped: false, transparent: true, opacity: 1, side: THREE.DoubleSide }));
    setClampedRGB(this.mantleEyeMat.color, 1.76, 0.22, 0.56, DOMAIN_MAX_HDR);
    this.mantleCrownMat = trackMat(new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, transparent: true, opacity: 0.96 }));

    // ---- 1. Colossal 3D Sculpted Split Moon ----
    this.moonGroup.name = 'moonGroup';
    this.leftHalf.name = 'moonLeftHalf';
    this.rightHalf.name = 'moonRightHalf';
    this.moonGroup.position.set(0, Math.sin(MOON_ELEV) * MOON_DIST, -Math.cos(MOON_ELEV) * MOON_DIST);
    this.moonGroup.rotation.set(MOON_ELEV, 0, CLEAVE_TILT, 'XYZ');

    const leftShellGeo = trackGeo(buildLunarShellGeo(-1, MOON_R));
    const rightShellGeo = trackGeo(buildLunarShellGeo(1, MOON_R));
    const fractureCapGeo = trackGeo(new THREE.CircleGeometry(MOON_R * 0.985, 20));
    const fractureCoreGeo = trackGeo(new THREE.CircleGeometry(MOON_R * 0.58, 16));
    const craterPlateGeo = trackGeo(buildLunarCraterPlateGeo());
    const seamToothGeo = trackGeo(buildLunarSeamToothGeo());

    const populateHalf = (half: THREE.Group, shellGeo: THREE.BufferGeometry, side: -1 | 1): void => {
      const sideTag = side < 0 ? 'L' : 'R';
      const shellMesh = new THREE.Mesh(shellGeo, this.moonShellMat);
      shellMesh.name = `moonShell_${sideTag}`;
      half.add(shellMesh);

      const cap = new THREE.Mesh(fractureCapGeo, this.fractureMat);
      cap.name = `moonFractureCap_${sideTag}`;
      cap.rotation.y = side < 0 ? Math.PI * 0.5 : -Math.PI * 0.5;
      cap.position.x = side * 0.35;
      half.add(cap);

      const core = new THREE.Mesh(fractureCoreGeo, this.fractureCoreMat);
      core.name = `moonFractureCore_${sideTag}`;
      core.rotation.y = side < 0 ? Math.PI * 0.5 : -Math.PI * 0.5;
      core.position.x = side * 0.05;
      half.add(core);

      // Sculpted dark lunar crater ridges & beveled plates
      for (let i = 0; i < 6; i++) {
        const seed = side < 0 ? 11 + i * 7 : 53 + i * 7;
        const lat = (hash01(i, 1, seed, 3) - 0.5) * 1.9;
        const lon = (0.25 + hash01(i, 2, seed, 5) * 0.65) * Math.PI * 0.5;
        const clat = Math.cos(lat);
        const cx = side * Math.sin(lon) * clat * (MOON_R - 0.8);
        const cy = Math.sin(lat) * (MOON_R - 0.8);
        const cz = Math.cos(lon) * clat * (MOON_R - 0.8);
        const crater = new THREE.Mesh(craterPlateGeo, this.craterMat);
        crater.name = `moonCrater_${sideTag}_${i}`;
        const w = 4.2 + hash01(i, 3, seed, 9) * 6.5;
        crater.scale.set(w, w * 0.72, 2.4);
        crater.position.set(cx, cy, cz);
        crater.lookAt(cx * 2, cy * 2, cz * 2);
        half.add(crater);
      }

      // Glowing jagged crystalline fracture fangs along the cleaved edge
      for (let i = 0; i < 6; i++) {
        const a = ((i + 0.5) / 6 - 0.5) * Math.PI * 0.82;
        const tooth = new THREE.Mesh(seamToothGeo, this.fractureCoreMat);
        tooth.name = `moonSeamTooth_${sideTag}_${i}`;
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
    const pipGeo = trackGeo(buildAstrolabePipGeo());

    const ringAMesh = new THREE.Mesh(ringAGeo, this.ringAMat);
    ringAMesh.name = 'astrolabeRingA';
    this.ringA.add(ringAMesh);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const pip = new THREE.Mesh(pipGeo, this.ringAMat);
      pip.name = `astrolabePipA_${i}`;
      pip.position.set(Math.cos(a) * MOON_R * 1.46, Math.sin(a) * MOON_R * 1.46, 0);
      pip.rotation.z = a + Math.PI * 0.5;
      this.ringA.add(pip);
    }

    const ringBMesh = new THREE.Mesh(ringBGeo, this.ringBMat);
    ringBMesh.name = 'astrolabeRingB';
    this.ringB.add(ringBMesh);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const pip = new THREE.Mesh(pipGeo, this.ringBMat);
      pip.name = `astrolabePipB_${i}`;
      pip.scale.set(0.85, 0.75, 0.85);
      pip.position.set(Math.cos(a) * MOON_R * 1.82, Math.sin(a) * MOON_R * 1.82, 0);
      pip.rotation.z = a + Math.PI * 0.5;
      this.ringB.add(pip);
    }
    this.moonGroup.add(this.ringA, this.ringB);

    // Distant eclipse aura ring behind the moon (soft radial shader falloff under NormalBlending)
    const auraGeo = trackGeo(buildSoftCoronaRingGeo(MOON_R * 0.96, MOON_R * 2.55, 56));
    this.auraHalo = new THREE.Mesh(auraGeo, this.auraHaloMat);
    this.auraHalo.name = 'moonEclipseCoronaHalo';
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
    const swordGoldBase = srgbToLinearRGB(0.86, 0.72, 0.40);
    const swordGoldRim = srgbToLinearRGB(1.0, 0.92, 0.66);
    const moonBladeGeo = trackGeo(buildMoonCleaverBladeGeo(26, 3.6, 0.72));
    const moonEdgeGeo = trackGeo(buildMoonCleaverEdgeGeo(26, 3.6));
    const fullerRuneGeo = trackGeo(buildSwordFullerRuneGeo(26));
    const guardWingLGeo = trackGeo(buildSwordGuardWingGeo(-1));
    const guardWingRGeo = trackGeo(buildSwordGuardWingGeo(1));
    const guardCoreGeo = trackGeo(bakeSculptedGeo(new THREE.OctahedronGeometry(1.45, 0), swordGoldBase, swordGoldRim, { metallicSpec: 0.36 }));
    const moonRingGeo = trackGeo(new THREE.TorusGeometry(2.35, 0.24, 8, 32));
    const hiltShaftGeo = trackGeo(new THREE.CylinderGeometry(0.54, 0.62, 6.2, 8));
    const hiltBandGeo = trackGeo(bakeSculptedGeo(new THREE.TorusGeometry(0.66, 0.12, 6, 16), swordGoldBase, swordGoldRim, { metallicSpec: 0.34 }));
    const pommelGeo = trackGeo(bakeSculptedGeo(new THREE.OctahedronGeometry(1.18, 0), swordGoldBase, swordGoldRim, { metallicSpec: 0.38 }));

    const bladeMesh = new THREE.Mesh(moonBladeGeo, this.swordBladeMat);
    bladeMesh.name = 'moonSwordBlade';
    const edgeMesh = new THREE.Mesh(moonEdgeGeo, this.swordEdgeMat);
    edgeMesh.name = 'moonSwordEdge';
    this.swordGroup.add(bladeMesh, edgeMesh);
    const fullerRune = new THREE.Mesh(fullerRuneGeo, this.swordRingMat);
    fullerRune.name = 'moonSwordFullerRune';
    this.swordGroup.add(fullerRune);

    // Gilded eclipse crossguard with swept crescent quillion wings & rotating glowing moon-ring
    const guardL = new THREE.Mesh(guardWingLGeo, this.swordGoldMat);
    guardL.name = 'moonSwordGuardL';
    guardL.position.set(-0.35, 0.25, 0);
    guardL.rotation.z = -0.18;
    const guardR = new THREE.Mesh(guardWingRGeo, this.swordGoldMat);
    guardR.name = 'moonSwordGuardR';
    guardR.position.set(0.35, 0.25, 0);
    guardR.rotation.z = 0.18;
    const guardCore = new THREE.Mesh(guardCoreGeo, this.swordGoldMat);
    guardCore.name = 'moonSwordGuardCore';
    guardCore.position.set(0, 0.1, 0);
    this.swordMoonRing = new THREE.Mesh(moonRingGeo, this.swordRingMat);
    this.swordMoonRing.name = 'moonSwordRing';
    this.swordMoonRing.position.set(0, 0.15, 0.15);
    this.swordGroup.add(guardL, guardR, guardCore, this.swordMoonRing);

    // Wrapped hilt + gilded wrap rings + heavy pommel
    const hilt = new THREE.Mesh(hiltShaftGeo, this.swordHiltMat);
    hilt.name = 'moonSwordHilt';
    hilt.position.set(0, -3.2, 0);
    this.swordGroup.add(hilt);
    for (let i = 0; i < 4; i++) {
      const band = new THREE.Mesh(hiltBandGeo, this.swordGoldMat);
      band.name = `moonSwordHiltBand_${i}`;
      band.position.set(0, -1.2 - i * 1.3, 0);
      band.rotation.x = Math.PI * 0.5;
      this.swordGroup.add(band);
    }
    const pommel = new THREE.Mesh(pommelGeo, this.swordGoldMat);
    pommel.name = 'moonSwordPommel';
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

    // Colossal Sculpted Articulated Cleft-Moon Swordsman Silhouette (zero raw BoxGeometry!)
    const mBase: RGB = [0.095, 0.072, 0.195];
    const mDark: RGB = [0.052, 0.038, 0.118];
    const mGold: RGB = [0.92, 0.70, 0.30];
    const mRim: RGB = [0.52, 0.20, 0.64];
    const mGoldRim: RGB = [0.64, 0.42, 0.18];
    const mCloakBase: RGB = [0.048, 0.026, 0.115];
    const mCloakTrim: RGB = [0.58, 0.14, 0.42];

    this.moonSkel = createBossSkeleton(MOON_SIL_PROPS);
    const moonRigMount = new THREE.Group();
    moonRigMount.position.set(0, -11.2, 0);
    moonRigMount.scale.setScalar(6.8);
    moonRigMount.add(this.moonSkel.rig);

    // Sculpted pelvis, belt & articulated hip tassets
    const mPelvisGeo = trackGeo(buildLoftedArmorGeo(
      [
        { y: -0.14, rx: 0.18, rz: 0.15, frontCrest: 0.05 },
        { y: -0.04, rx: 0.28, rz: 0.22, frontCrest: 0.07, backCrest: 0.04 },
        { y: 0.06, rx: 0.34, rz: 0.25, frontCrest: 0.07, sideFlare: 0.14 },
        { y: 0.14, rx: 0.29, rz: 0.22, frontCrest: 0.04 },
      ],
      8, mDark, mRim,
    ));
    const mBeltGeo = trackGeo(buildLoftedArmorGeo(
      [
        { y: 0.02, rx: 0.36, rz: 0.27, frontCrest: 0.09, sideFlare: 0.12 },
        { y: 0.08, rx: 0.37, rz: 0.28, frontCrest: 0.11, sideFlare: 0.14 },
        { y: 0.14, rx: 0.33, rz: 0.24, frontCrest: 0.06 },
      ],
      8, mGold, mGoldRim, { metallicSpec: 0.36 },
    ));
    this.moonSkel.pelvis.add(
      new THREE.Mesh(mPelvisGeo, this.mantleArmorMat),
      new THREE.Mesh(mBeltGeo, this.mantleCrownMat),
    );

    const mTassetGeo = trackGeo(buildCurvedPlateGeo(0.44, 0.68, 0.14, 0.045, mBase, mRim, {
      taperBot: 0.58, flareOut: 0.24, notchBot: 0.14,
    }));
    for (const sign of [1, -1] as const) {
      const holder = new THREE.Group();
      holder.rotation.y = sign * Math.PI * 0.5;
      holder.add(new THREE.Mesh(mTassetGeo, this.mantleArmorMat));
      (sign > 0 ? this.moonSkel.tassetL : this.moonSkel.tassetR).add(holder);
    }
    const mFrontTabardGeo = trackGeo(buildClothSegmentGeo(0.28, 0.36, 0.78, mCloakBase, mCloakTrim, {
      tattered: true, pleatDepth: 0.032, hemGlow: true,
    }));
    const mFrontTabard = new THREE.Mesh(mFrontTabardGeo, this.mantleCloakMat);
    mFrontTabard.position.set(0, -0.02, 0.05);
    this.moonSkel.tassetFront.add(mFrontTabard);

    // Narrow sculpted waist & V-tapered eclipse cuirass
    const mWaistGeo = trackGeo(buildLoftedArmorGeo(
      [
        { y: -0.02, rx: 0.27, rz: 0.21, frontCrest: 0.04, backCrest: 0.03 },
        { y: 0.12, rx: 0.24, rz: 0.19, frontCrest: 0.05, backCrest: 0.04 },
        { y: 0.25, rx: 0.28, rz: 0.22, frontCrest: 0.06, backCrest: 0.05 },
        { y: 0.38, rx: 0.34, rz: 0.24, frontCrest: 0.07, backCrest: 0.05 },
      ],
      8, mDark, mRim,
    ));
    this.moonSkel.spine.add(new THREE.Mesh(mWaistGeo, this.mantleArmorMat));

    const mChestGeo = trackGeo(buildLoftedArmorGeo(
      [
        { y: -0.04, rx: 0.32, rz: 0.23, frontCrest: 0.06, backCrest: 0.05 },
        { y: 0.18, rx: 0.42, rz: 0.28, zOff: 0.02, frontCrest: 0.11, backCrest: 0.07, sideFlare: 0.10 },
        { y: 0.42, rx: 0.56, rz: 0.32, zOff: 0.04, frontCrest: 0.15, backCrest: 0.09, sideFlare: 0.18 },
        { y: 0.62, rx: 0.60, rz: 0.30, zOff: 0.02, frontCrest: 0.12, backCrest: 0.08, sideFlare: 0.20 },
        { y: 0.76, rx: 0.34, rz: 0.22, zOff: 0.0 },
      ],
      8, mBase, mRim, { aoStrength: 0.26, metallicSpec: 0.28 },
    ));
    const mGorgetGeo = trackGeo(buildCurvedPlateGeo(0.56, 0.28, 0.18, 0.045, mGold, mGoldRim, {
      taperBot: 0.72, flareOut: 0.16, notchBot: 0.08,
    }));
    const mGorget = new THREE.Mesh(mGorgetGeo, this.mantleCrownMat);
    mGorget.position.set(0, 0.78, 0.16);
    mGorget.rotation.x = -0.22;
    this.moonSkel.chest.add(new THREE.Mesh(mChestGeo, this.mantleArmorMat), mGorget);

    // Swept dual-layered curved pauldrons (zero BoxGeometry!)
    const mPaulUpperGeo = trackGeo(buildCurvedPlateGeo(0.58, 0.48, 0.22, 0.05, mBase, mRim, {
      taperBot: 0.66, flareOut: 0.28, notchBot: 0.10,
    }));
    const mPaulTrimGeo = trackGeo(buildCurvedPlateGeo(0.62, 0.22, 0.24, 0.045, mGold, mGoldRim, {
      taperBot: 0.84, flareOut: 0.22, notchBot: 0.06,
    }));
    const mPaulFinGeo = trackGeo(buildCurvedHornGeo(0.46, 0.065, 0.22, 0.08, -0.08, 6, 5, mGold, mGoldRim));
    for (const sign of [1, -1] as const) {
      const pGrp = sign > 0 ? this.moonSkel.pauldronL : this.moonSkel.pauldronR;
      const shell = new THREE.Group();
      shell.rotation.y = sign * Math.PI * 0.5;
      shell.add(new THREE.Mesh(mPaulUpperGeo, this.mantleArmorMat));
      const trim = new THREE.Mesh(mPaulTrimGeo, this.mantleCrownMat);
      trim.position.set(0, 0.04, 0.02);
      shell.add(trim);
      pGrp.add(shell);
      const fin = new THREE.Mesh(mPaulFinGeo, this.mantleCrownMat);
      fin.position.set(sign * 0.18, 0.06, 0);
      fin.scale.x = sign;
      pGrp.add(fin);
    }

    // Sculpted pointed Gothic Greathelm + hooded cowl + blazing V-visor eyes + swept lunar horns + crown halo
    const mHelmGeo = trackGeo(buildLoftedArmorGeo(
      [
        { y: -0.06, rx: 0.20, rz: 0.21, frontCrest: 0.05 },
        { y: 0.12, rx: 0.26, rz: 0.28, zOff: 0.02, frontCrest: 0.12, backCrest: 0.06 },
        { y: 0.30, rx: 0.28, rz: 0.30, zOff: 0.01, frontCrest: 0.13, backCrest: 0.09, sideFlare: 0.10 },
        { y: 0.48, rx: 0.22, rz: 0.25, zOff: -0.02, frontCrest: 0.08, backCrest: 0.14 },
        { y: 0.64, rx: 0.08, rz: 0.12, zOff: -0.08, backCrest: 0.12 },
      ],
      8, mBase, mRim, { aoStrength: 0.28, metallicSpec: 0.32 },
    ));
    const mEyeVisorGeo = trackGeo(buildCutsceneVisorVGeo(0.24, 0.058, 0.052, 0.05));
    const mEyeVisor = new THREE.Mesh(mEyeVisorGeo, this.mantleEyeMat);
    mEyeVisor.position.set(0, 0.24, 0.35);

    const mHornGeo = trackGeo(buildCurvedHornGeo(0.84, 0.078, 0.34, 0.16, -0.14, 8, 6, mGold, mGoldRim));
    const mHornL = new THREE.Mesh(mHornGeo, this.mantleCrownMat);
    mHornL.position.set(0.20, 0.38, 0.04);
    const mHornR = new THREE.Mesh(mHornGeo, this.mantleCrownMat);
    mHornR.position.set(-0.20, 0.38, 0.04);
    mHornR.scale.x = -1;

    const crownHalo = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(0.42, 0.028, 6, 28, Math.PI * 1.25)),
      this.swordRingMat,
    );
    crownHalo.position.set(0, 0.72, -0.04);
    crownHalo.rotation.z = Math.PI * 0.875;
    this.moonSkel.head.add(new THREE.Mesh(mHelmGeo, this.mantleArmorMat), mEyeVisor, mHornL, mHornR, crownHalo);

    // 3-segment velocity-whipped tattered eclipse cloak
    const mCape1Geo = trackGeo(buildClothSegmentGeo(1.24, 1.62, MOON_SIL_PROPS.capeSegLen, mCloakBase, mCloakTrim, {
      tattered: false, pleatDepth: 0.06, hemGlow: false,
    }));
    const mCape2Geo = trackGeo(buildClothSegmentGeo(1.60, 2.08, MOON_SIL_PROPS.capeSegLen, mCloakBase, mCloakTrim, {
      tattered: false, pleatDepth: 0.075, hemGlow: false,
    }));
    const mCape3Geo = trackGeo(buildClothSegmentGeo(2.04, 2.62, MOON_SIL_PROPS.capeSegLen * 1.15, mCloakBase, mCloakTrim, {
      tattered: true, pleatDepth: 0.09, hemGlow: true,
    }));
    this.moonSkel.cape1.add(new THREE.Mesh(mCape1Geo, this.mantleCloakMat));
    this.moonSkel.cape2.add(new THREE.Mesh(mCape2Geo, this.mantleCloakMat));
    this.moonSkel.cape3.add(new THREE.Mesh(mCape3Geo, this.mantleCloakMat));

    // Sculpted articulated arms & legs
    populateCutsceneLimbs(
      this.moonSkel, trackGeo, this.mantleArmorMat, this.mantleCrownMat,
      mBase, mDark, mGold, mRim, mGoldRim, 1.0,
    );

    this.mantleGroup.add(moonRigMount);
    this.mantleGroup.position.set(0, -8.5, -7.8);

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
      if (warm) setClampedRGB(c, 1.74, 0.32, 0.88, DOMAIN_MAX_HDR);
      else setClampedRGB(c, 1.28, 0.78, 1.76, DOMAIN_MAX_HDR);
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
    this.tArmorMat = trackMat(new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, transparent: true, opacity: 0.98 }));
    this.tCrownMat = trackMat(new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, transparent: true, opacity: 0.98 }));
    this.tVisorMat = trackMat(new THREE.MeshBasicMaterial({ toneMapped: false, transparent: true, opacity: 1, side: THREE.DoubleSide }));
    setClampedRGB(this.tVisorMat.color, 0.46, 1.44, 1.76, DOMAIN_MAX_HDR);
    this.tHaloMat = trackMat(new THREE.MeshBasicMaterial({ toneMapped: false, transparent: true, opacity: 0.86, blending: THREE.NormalBlending, depthWrite: false, side: THREE.DoubleSide }));
    setClampedRGB(this.tHaloMat.color, 0.24, 1.26, 1.72, DOMAIN_MAX_HDR);

    this.tHalberdBodyMat = trackMat(new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, transparent: true, opacity: 1, side: THREE.DoubleSide }));
    this.tHalberdEdgeMat = trackMat(new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, transparent: true, opacity: 1, blending: THREE.NormalBlending, depthWrite: false, side: THREE.DoubleSide }));
    setClampedRGB(this.tHalberdEdgeMat.color, 0.34, 1.32, 1.74, DOMAIN_MAX_HDR);
    this.tHalberdGoldMat = trackMat(new THREE.MeshBasicMaterial({ toneMapped: false, transparent: true, opacity: 1 }));
    this.tHalberdGoldMat.color.setRGB(0.76, 0.58, 0.20);
    this.tHalberdShaftMat = trackMat(new THREE.MeshBasicMaterial({ toneMapped: false, transparent: true, opacity: 1 }));
    this.tHalberdShaftMat.color.setRGB(0.024, 0.038, 0.082);
    this.tHalberdCoreMat = trackMat(new THREE.MeshBasicMaterial({ toneMapped: false, transparent: true, opacity: 0.96, blending: THREE.NormalBlending, depthWrite: false }));
    setClampedRGB(this.tHalberdCoreMat.color, 1.72, 1.36, 0.42, DOMAIN_MAX_HDR);
    this.tGlintMat = trackMat(new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, transparent: true, opacity: 0, blending: THREE.NormalBlending, depthWrite: false, side: THREE.DoubleSide }));
    setClampedRGB(this.tGlintMat.color, 0.52, 1.52, 1.78, DOMAIN_MAX_HDR);

    this.tCloudMat = trackMat(new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, transparent: true, opacity: 0.96, side: THREE.DoubleSide }));
    this.tEyeCoreMat = trackMat(new THREE.MeshBasicMaterial({ toneMapped: false, transparent: true, opacity: 0.56, blending: THREE.NormalBlending, depthWrite: false, side: THREE.DoubleSide }));
    setClampedRGB(this.tEyeCoreMat.color, 0.18, 0.68, 1.12, DOMAIN_MAX_HDR);
    this.tEyeRimMat = trackMat(new THREE.MeshBasicMaterial({ toneMapped: false, transparent: true, opacity: 0.90, blending: THREE.NormalBlending, depthWrite: false, side: THREE.DoubleSide }));
    setClampedRGB(this.tEyeRimMat.color, 1.58, 1.32, 0.48, DOMAIN_MAX_HDR);
    this.tVortexArcMat = trackMat(new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, transparent: true, opacity: 0.88, blending: THREE.NormalBlending, depthWrite: false, side: THREE.DoubleSide }));
    setClampedRGB(this.tVortexArcMat.color, 0.42, 1.40, 1.76, DOMAIN_MAX_HDR);
    this.tShockAMat = trackMat(new THREE.MeshBasicMaterial({ toneMapped: false, transparent: true, opacity: 0, blending: THREE.NormalBlending, depthWrite: false, side: THREE.DoubleSide }));
    setClampedRGB(this.tShockAMat.color, 0.48, 1.46, 1.78, DOMAIN_MAX_HDR);
    this.tShockBMat = trackMat(new THREE.MeshBasicMaterial({ toneMapped: false, transparent: true, opacity: 0, blending: THREE.NormalBlending, depthWrite: false, side: THREE.DoubleSide }));
    setClampedRGB(this.tShockBMat.color, 1.62, 1.32, 0.46, DOMAIN_MAX_HDR);
    this.tFractureMat = trackMat(new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, transparent: true, opacity: 0, blending: THREE.NormalBlending, depthWrite: false, side: THREE.DoubleSide }));
    setClampedRGB(this.tFractureMat.color, 0.52, 1.50, 1.78, DOMAIN_MAX_HDR);

    this.tShardGlassMat = trackMat(new THREE.MeshBasicMaterial({ toneMapped: false, transparent: true, opacity: 0.92 }));
    this.tShardGlassMat.color.setRGB(0.022, 0.046, 0.095);
    this.tShardCoreMat = trackMat(new THREE.MeshBasicMaterial({ toneMapped: false, transparent: true, opacity: 0.90, blending: THREE.NormalBlending, depthWrite: false }));
    setClampedRGB(this.tShardCoreMat.color, 0.32, 1.24, 1.72, DOMAIN_MAX_HDR);

    // ---- 2A. Giant 3D Tempest Sovereign Silhouette + 28-unit Blazing Lightning Halberd ----
    this.tempestCutsceneRoot.position.set(
      0,
      Math.sin(TEMPEST_SOVEREIGN_ELEV) * TEMPEST_SOVEREIGN_DIST,
      -Math.cos(TEMPEST_SOVEREIGN_ELEV) * TEMPEST_SOVEREIGN_DIST,
    );
    this.tempestCutsceneRoot.rotation.set(TEMPEST_SOVEREIGN_ELEV * 0.72, 0, 0, 'XYZ');

    // Giant Sculpted Articulated Storm-Valkyrie Sovereign Silhouette (zero raw BoxGeometry!)
    const tBase: RGB = [0.055, 0.088, 0.175];
    const tDark: RGB = [0.026, 0.042, 0.095];
    const tSteel: RGB = [0.46, 0.58, 0.76];
    const tRim: RGB = [0.16, 0.64, 0.96];
    const tGoldRim: RGB = [0.68, 0.54, 0.24];
    const tCloakBase: RGB = [0.018, 0.030, 0.072];
    const tCloakTrim: RGB = [0.16, 0.72, 1.05];

    this.tempestSkel = createBossSkeleton(TEMPEST_SIL_PROPS);
    const tempestRigMount = new THREE.Group();
    tempestRigMount.position.set(0, -11.0, 0);
    tempestRigMount.scale.setScalar(7.0);
    tempestRigMount.add(this.tempestSkel.rig);

    // Sculpted waist-pelvis & winged storm faulds
    const tPelvisGeo = trackGeo(buildLoftedArmorGeo(
      [
        { y: -0.15, rx: 0.19, rz: 0.16, frontCrest: 0.05 },
        { y: -0.04, rx: 0.29, rz: 0.23, frontCrest: 0.08, backCrest: 0.04 },
        { y: 0.07, rx: 0.35, rz: 0.26, frontCrest: 0.08, sideFlare: 0.16 },
        { y: 0.15, rx: 0.30, rz: 0.23, frontCrest: 0.05 },
      ],
      8, tDark, tRim,
    ));
    const tBeltGeo = trackGeo(buildLoftedArmorGeo(
      [
        { y: 0.02, rx: 0.37, rz: 0.28, frontCrest: 0.10, sideFlare: 0.14 },
        { y: 0.09, rx: 0.38, rz: 0.29, frontCrest: 0.12, sideFlare: 0.16 },
        { y: 0.15, rx: 0.34, rz: 0.25, frontCrest: 0.07 },
      ],
      8, tSteel, tGoldRim, { metallicSpec: 0.36 },
    ));
    this.tempestSkel.pelvis.add(
      new THREE.Mesh(tPelvisGeo, this.tArmorMat),
      new THREE.Mesh(tBeltGeo, this.tCrownMat),
    );

    const tTassetGeo = trackGeo(buildCurvedPlateGeo(0.46, 0.72, 0.15, 0.048, tBase, tRim, {
      taperBot: 0.54, flareOut: 0.26, notchBot: 0.15,
    }));
    for (const sign of [1, -1] as const) {
      const holder = new THREE.Group();
      holder.rotation.y = sign * Math.PI * 0.5;
      holder.add(new THREE.Mesh(tTassetGeo, this.tArmorMat));
      (sign > 0 ? this.tempestSkel.tassetL : this.tempestSkel.tassetR).add(holder);
    }
    const tFrontTabardGeo = trackGeo(buildClothSegmentGeo(0.30, 0.40, 0.84, tCloakBase, tCloakTrim, {
      tattered: true, pleatDepth: 0.036, hemGlow: true,
    }));
    const tFrontTabard = new THREE.Mesh(tFrontTabardGeo, this.tCloakMat);
    tFrontTabard.position.set(0, -0.02, 0.05);
    this.tempestSkel.tassetFront.add(tFrontTabard);

    // Sculpted waist + broad Storm-Valkyrie cuirass + glowing chest inductor
    const tWaistGeo = trackGeo(buildLoftedArmorGeo(
      [
        { y: -0.02, rx: 0.28, rz: 0.22, frontCrest: 0.05 },
        { y: 0.13, rx: 0.25, rz: 0.20, frontCrest: 0.06, backCrest: 0.04 },
        { y: 0.27, rx: 0.30, rz: 0.23, frontCrest: 0.08, backCrest: 0.05 },
        { y: 0.40, rx: 0.36, rz: 0.26, frontCrest: 0.09, backCrest: 0.06 },
      ],
      8, tDark, tRim,
    ));
    this.tempestSkel.spine.add(new THREE.Mesh(tWaistGeo, this.tArmorMat));

    const tChestGeo = trackGeo(buildLoftedArmorGeo(
      [
        { y: -0.04, rx: 0.34, rz: 0.25, frontCrest: 0.08, backCrest: 0.05 },
        { y: 0.18, rx: 0.46, rz: 0.30, zOff: 0.02, frontCrest: 0.13, backCrest: 0.08, sideFlare: 0.12 },
        { y: 0.44, rx: 0.60, rz: 0.34, zOff: 0.04, frontCrest: 0.16, backCrest: 0.10, sideFlare: 0.20 },
        { y: 0.64, rx: 0.64, rz: 0.32, zOff: 0.02, frontCrest: 0.13, backCrest: 0.08, sideFlare: 0.22 },
        { y: 0.78, rx: 0.36, rz: 0.24, zOff: 0.0 },
      ],
      8, tBase, tRim, { aoStrength: 0.26, metallicSpec: 0.32 },
    ));
    const tChestCore = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.16, 0)), this.tVisorMat);
    tChestCore.position.set(0, 0.46, 0.42);
    tChestCore.scale.set(0.9, 1.45, 0.45);
    this.tempestSkel.chest.add(new THREE.Mesh(tChestGeo, this.tArmorMat), tChestCore);

    // Sweeping Valkyrie storm-wing shoulder vanes mounted on chest back
    const tWingVaneGeo = trackGeo(buildCurvedPlateGeo(0.54, 1.28, 0.22, 0.042, tSteel, tRim, {
      taperBot: 0.32, flareOut: 0.35, notchBot: 0.22,
    }));
    for (const sign of [1, -1] as const) {
      const vane = new THREE.Mesh(tWingVaneGeo, this.tCrownMat);
      vane.position.set(sign * 0.42, 0.78, -0.26);
      vane.rotation.set(-0.34, sign * 0.48, sign * -2.28);
      this.tempestSkel.chest.add(vane);
    }

    // Layered Storm-Valkyrie curved pauldrons + glowing Tesla inductor rings
    const tPaulGeo = trackGeo(buildCurvedPlateGeo(0.68, 0.52, 0.24, 0.055, tBase, tRim, {
      taperBot: 0.62, flareOut: 0.32, notchBot: 0.12,
    }));
    const tPaulTrimGeo = trackGeo(buildCurvedPlateGeo(0.72, 0.24, 0.26, 0.05, tSteel, tRim, {
      taperBot: 0.82, flareOut: 0.24, notchBot: 0.06,
    }));
    const tCoilGeo = trackGeo(new THREE.TorusGeometry(0.26, 0.048, 6, 16));
    for (const sign of [1, -1] as const) {
      const pGrp = sign > 0 ? this.tempestSkel.pauldronL : this.tempestSkel.pauldronR;
      const shell = new THREE.Group();
      shell.rotation.y = sign * Math.PI * 0.5;
      shell.add(new THREE.Mesh(tPaulGeo, this.tArmorMat));
      const trim = new THREE.Mesh(tPaulTrimGeo, this.tCrownMat);
      trim.position.set(0, 0.04, 0.02);
      shell.add(trim);
      pGrp.add(shell);
      const coil = new THREE.Mesh(tCoilGeo, this.tHaloMat);
      coil.position.set(sign * 0.34, 0.26, 0.02);
      coil.rotation.set(Math.PI * 0.5, -sign * 0.36, 0);
      pGrp.add(coil);
    }

    // Sculpted Valkyrie Storm Warhelm + angled cyan V-visor + curved lightning antler horns
    const tHelmGeo = trackGeo(buildLoftedArmorGeo(
      [
        { y: -0.06, rx: 0.21, rz: 0.22, frontCrest: 0.06 },
        { y: 0.12, rx: 0.27, rz: 0.29, zOff: 0.02, frontCrest: 0.13, backCrest: 0.06 },
        { y: 0.32, rx: 0.29, rz: 0.31, zOff: 0.01, frontCrest: 0.14, backCrest: 0.10, sideFlare: 0.12 },
        { y: 0.50, rx: 0.24, rz: 0.27, zOff: -0.02, frontCrest: 0.10, backCrest: 0.15 },
        { y: 0.66, rx: 0.10, rz: 0.15, zOff: -0.06, frontCrest: 0.06, backCrest: 0.14 },
      ],
      8, tBase, tRim, { aoStrength: 0.24, metallicSpec: 0.34 },
    ));
    const tVisorGeo = trackGeo(buildCutsceneVisorVGeo(0.28, 0.068, 0.064, 0.055));
    const tVisor = new THREE.Mesh(tVisorGeo, this.tVisorMat);
    tVisor.position.set(0, 0.24, 0.38);

    const tHornGeo = trackGeo(buildCurvedHornGeo(0.98, 0.092, 0.44, 0.20, -0.14, 8, 6, tSteel, tRim));
    const tHornL = new THREE.Mesh(tHornGeo, this.tCrownMat);
    tHornL.position.set(0.22, 0.38, 0.06);
    const tHornR = new THREE.Mesh(tHornGeo, this.tCrownMat);
    tHornR.position.set(-0.22, 0.38, 0.06);
    tHornR.scale.x = -1;
    this.tempestSkel.head.add(new THREE.Mesh(tHelmGeo, this.tArmorMat), tVisor, tHornL, tHornR);

    // 8-segment rotating storm halo attached to backMount so it arches with the Valkyrie torso
    const tHaloSegGeo = trackGeo(new THREE.TorusGeometry(1.78, 0.068, 6, 12, (Math.PI * 2) / 8 - 0.18));
    for (let i = 0; i < 8; i++) {
      const seg = new THREE.Mesh(tHaloSegGeo, this.tHaloMat);
      seg.rotation.z = (i / 8) * Math.PI * 2 + 0.09;
      this.tempestSovereignHalo.add(seg);
    }
    this.tempestSovereignHalo.position.set(0, 0.16, -0.22);
    this.tempestSkel.backMount.add(this.tempestSovereignHalo);

    // 3-segment velocity-whipped tattered storm cape
    const tCape1Geo = trackGeo(buildClothSegmentGeo(1.32, 1.72, TEMPEST_SIL_PROPS.capeSegLen, tCloakBase, tCloakTrim, {
      tattered: false, pleatDepth: 0.065, hemGlow: false,
    }));
    const tCape2Geo = trackGeo(buildClothSegmentGeo(1.70, 2.22, TEMPEST_SIL_PROPS.capeSegLen, tCloakBase, tCloakTrim, {
      tattered: false, pleatDepth: 0.08, hemGlow: false,
    }));
    const tCape3Geo = trackGeo(buildClothSegmentGeo(2.18, 2.86, TEMPEST_SIL_PROPS.capeSegLen * 1.18, tCloakBase, tCloakTrim, {
      tattered: true, pleatDepth: 0.095, hemGlow: true,
    }));
    this.tempestSkel.cape1.add(new THREE.Mesh(tCape1Geo, this.tCloakMat));
    this.tempestSkel.cape2.add(new THREE.Mesh(tCape2Geo, this.tCloakMat));
    this.tempestSkel.cape3.add(new THREE.Mesh(tCape3Geo, this.tCloakMat));

    // Articulated sculpted storm limbs
    populateCutsceneLimbs(
      this.tempestSkel, trackGeo, this.tArmorMat, this.tCrownMat,
      tBase, tDark, tSteel, tRim, tGoldRim, 1.04,
    );

    this.tempestSovereignGroup.add(tempestRigMount);
    this.tempestSovereignGroup.position.set(0, -9.0, -7.2);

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
        vertexColors: true, toneMapped: false, transparent: true, opacity: 0, blending: THREE.NormalBlending, depthWrite: false, side: THREE.DoubleSide,
      }));
      setClampedRGB(coreMat.color, 0.54, 1.48, 1.78, DOMAIN_MAX_HDR);

      const sheathMat = trackMat(new THREE.MeshBasicMaterial({
        vertexColors: true, toneMapped: false, transparent: true, opacity: 0, blending: THREE.NormalBlending, depthWrite: false, side: THREE.DoubleSide,
      }));
      setClampedRGB(sheathMat.color, 0.16, 0.78, 1.42, DOMAIN_MAX_HDR);

      const ringMat = trackMat(new THREE.MeshBasicMaterial({
        toneMapped: false, transparent: true, opacity: 0, blending: THREE.NormalBlending, depthWrite: false, side: THREE.DoubleSide,
      }));
      setClampedRGB(ringMat.color, 0.36, 1.26, 1.72, DOMAIN_MAX_HDR);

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
    setClampedRGB(this.sWholeSunMat.color, 1.76, 1.02, 0.22, DOMAIN_MAX_HDR);

    this.sEclipseCoreMat = trackMat(new THREE.MeshBasicMaterial({ toneMapped: false, transparent: true, opacity: 0.98 }));
    this.sEclipseCoreMat.color.setRGB(0.016, 0.006, 0.006);

    this.sCoronaRingMat = trackMat(new THREE.MeshBasicMaterial({
      toneMapped: false, transparent: true, opacity: 0.90, blending: THREE.NormalBlending, depthWrite: false, side: THREE.DoubleSide,
    }));
    setClampedRGB(this.sCoronaRingMat.color, 1.78, 0.94, 0.18, DOMAIN_MAX_HDR);

    this.sCoronaHaloMat = trackMat(new THREE.ShaderMaterial({
      vertexShader: SOFT_CORONA_VERT,
      fragmentShader: SOFT_CORONA_FRAG,
      uniforms: {
        uColor: { value: new THREE.Color(1.62, 0.64, 0.12) },
        uOuterColor: { value: new THREE.Color(0.38, 0.09, 0.02) },
        uOpacity: { value: 0.44 },
      },
      blending: THREE.NormalBlending,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      toneMapped: false,
    }));

    this.sFragmentMat = trackMat(new THREE.MeshBasicMaterial({
      vertexColors: true, toneMapped: false, transparent: true, opacity: 1, side: THREE.DoubleSide,
    }));

    this.sShockAMat = trackMat(new THREE.MeshBasicMaterial({
      toneMapped: false, transparent: true, opacity: 0, blending: THREE.NormalBlending, depthWrite: false, side: THREE.DoubleSide,
    }));
    setClampedRGB(this.sShockAMat.color, 1.78, 0.96, 0.18, DOMAIN_MAX_HDR);

    this.sShockBMat = trackMat(new THREE.MeshBasicMaterial({
      toneMapped: false, transparent: true, opacity: 0, blending: THREE.NormalBlending, depthWrite: false, side: THREE.DoubleSide,
    }));
    setClampedRGB(this.sShockBMat.color, 1.64, 0.48, 0.08, DOMAIN_MAX_HDR);

    this.sCrackMat = trackMat(new THREE.MeshBasicMaterial({
      vertexColors: true, toneMapped: false, transparent: true, opacity: 0, blending: THREE.NormalBlending, depthWrite: false, side: THREE.DoubleSide,
    }));
    setClampedRGB(this.sCrackMat.color, 1.78, 1.08, 0.24, DOMAIN_MAX_HDR);

    this.sTitanArmorMat = trackMat(new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, transparent: true, opacity: 0.98 }));
    this.sTitanTrimMat = trackMat(new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, transparent: true, opacity: 0.98 }));
    this.sTitanCloakMat = trackMat(new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, transparent: true, opacity: 0.94, side: THREE.DoubleSide }));

    this.sTitanGoldMat = trackMat(new THREE.MeshBasicMaterial({ toneMapped: false, transparent: true, opacity: 0.98 }));
    this.sTitanGoldMat.color.setRGB(0.86, 0.58, 0.18);

    this.sTitanVisorMat = trackMat(new THREE.MeshBasicMaterial({ toneMapped: false, transparent: true, opacity: 1, side: THREE.DoubleSide }));
    setClampedRGB(this.sTitanVisorMat.color, 1.72, 1.28, 0.40, DOMAIN_MAX_HDR);

    this.sTitanMagmaMat = trackMat(new THREE.MeshBasicMaterial({
      toneMapped: false, transparent: true, opacity: 0.90, blending: THREE.NormalBlending, depthWrite: false, side: THREE.DoubleSide,
    }));
    setClampedRGB(this.sTitanMagmaMat.color, 1.68, 0.62, 0.10, DOMAIN_MAX_HDR);

    this.sHammerShaftMat = trackMat(new THREE.MeshBasicMaterial({ toneMapped: false, transparent: true, opacity: 1 }));
    this.sHammerShaftMat.color.setRGB(0.036, 0.022, 0.024);

    this.sHammerHeadMat = trackMat(new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, transparent: true, opacity: 1 }));

    this.sHammerMagmaMat = trackMat(new THREE.MeshBasicMaterial({
      toneMapped: false, transparent: true, opacity: 0.96, blending: THREE.NormalBlending, depthWrite: false,
    }));
    setClampedRGB(this.sHammerMagmaMat.color, 1.74, 0.68, 0.12, DOMAIN_MAX_HDR);

    this.sGlintMat = trackMat(new THREE.MeshBasicMaterial({
      vertexColors: true, toneMapped: false, transparent: true, opacity: 0, blending: THREE.NormalBlending, depthWrite: false, side: THREE.DoubleSide,
    }));
    setClampedRGB(this.sGlintMat.color, 1.78, 1.24, 0.34, DOMAIN_MAX_HDR);

    this.sChainDarkMat = trackMat(new THREE.MeshBasicMaterial({ toneMapped: false, transparent: true, opacity: 0.96 }));
    this.sChainDarkMat.color.setRGB(0.030, 0.018, 0.020);

    this.sChainMagmaMat = trackMat(new THREE.MeshBasicMaterial({
      toneMapped: false, transparent: true, opacity: 0.88, blending: THREE.NormalBlending, depthWrite: false,
    }));
    setClampedRGB(this.sChainMagmaMat.color, 1.62, 0.50, 0.08, DOMAIN_MAX_HDR);

    this.sMonolithMat = trackMat(new THREE.MeshBasicMaterial({ toneMapped: false, transparent: true, opacity: 0.96 }));
    this.sMonolithMat.color.setRGB(0.026, 0.016, 0.018);

    this.sMonolithEmberMat = trackMat(new THREE.MeshBasicMaterial({
      toneMapped: false, transparent: true, opacity: 0.90, blending: THREE.NormalBlending, depthWrite: false,
    }));
    setClampedRGB(this.sMonolithEmberMat.color, 1.68, 0.58, 0.10, DOMAIN_MAX_HDR);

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

    const coronaHaloGeo = trackGeo(buildSoftCoronaRingGeo(SOLAR_SUN_R * 0.92, SOLAR_SUN_R * 2.45, 56));
    this.solarCoronaHalo = new THREE.Mesh(coronaHaloGeo, this.sCoronaHaloMat);
    this.solarCoronaHalo.name = 'solarEclipseCoronaHalo';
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

    // Colossal Sculpted Articulated Crucible Forge-Titan Silhouette (zero raw BoxGeometry!)
    const sBase: RGB = [0.095, 0.046, 0.038];
    const sDark: RGB = [0.048, 0.024, 0.022];
    const sGold: RGB = [0.88, 0.56, 0.18];
    const sRim: RGB = [0.82, 0.34, 0.08];
    const sGoldRim: RGB = [0.96, 0.62, 0.16];
    const sCloakBase: RGB = [0.042, 0.016, 0.014];
    const sCloakTrim: RGB = [0.92, 0.36, 0.07];

    this.solarSkel = createBossSkeleton(SOLAR_SIL_PROPS);
    const solarRigMount = new THREE.Group();
    solarRigMount.position.set(0, -11.2, 0);
    solarRigMount.scale.setScalar(7.4);
    solarRigMount.add(this.solarSkel.rig);

    // Massive forge-plated pelvis, heavy belt & layered volcanic faulds
    const sPelvisGeo = trackGeo(buildLoftedArmorGeo(
      [
        { y: -0.16, rx: 0.24, rz: 0.20, frontCrest: 0.06 },
        { y: -0.04, rx: 0.38, rz: 0.30, frontCrest: 0.09, backCrest: 0.05 },
        { y: 0.08, rx: 0.46, rz: 0.34, frontCrest: 0.10, sideFlare: 0.18 },
        { y: 0.18, rx: 0.40, rz: 0.30, frontCrest: 0.06 },
      ],
      8, sDark, sRim,
    ));
    const sBeltGeo = trackGeo(buildLoftedArmorGeo(
      [
        { y: 0.02, rx: 0.48, rz: 0.36, frontCrest: 0.12, sideFlare: 0.16 },
        { y: 0.10, rx: 0.50, rz: 0.38, frontCrest: 0.14, sideFlare: 0.18 },
        { y: 0.18, rx: 0.44, rz: 0.33, frontCrest: 0.08 },
      ],
      8, sGold, sGoldRim, { metallicSpec: 0.38 },
    ));
    this.solarSkel.pelvis.add(
      new THREE.Mesh(sPelvisGeo, this.sTitanArmorMat),
      new THREE.Mesh(sBeltGeo, this.sTitanTrimMat),
    );

    const sTassetGeo = trackGeo(buildCurvedPlateGeo(0.56, 0.74, 0.20, 0.065, sBase, sRim, {
      taperBot: 0.68, flareOut: 0.26, notchBot: 0.12,
    }));
    for (const sign of [1, -1] as const) {
      const holder = new THREE.Group();
      holder.rotation.y = sign * Math.PI * 0.5;
      holder.add(new THREE.Mesh(sTassetGeo, this.sTitanArmorMat));
      (sign > 0 ? this.solarSkel.tassetL : this.solarSkel.tassetR).add(holder);
    }
    const sFrontFauldGeo = trackGeo(buildCurvedPlateGeo(0.46, 0.64, 0.14, 0.055, sGold, sGoldRim, {
      taperBot: 0.62, flareOut: 0.16, notchBot: 0.12,
    }));
    this.solarSkel.tassetFront.add(new THREE.Mesh(sFrontFauldGeo, this.sTitanTrimMat));

    // Hulking abdomen & barrel-chested volcanic forge cuirass + glowing chest furnace core
    const sWaistGeo = trackGeo(buildLoftedArmorGeo(
      [
        { y: -0.02, rx: 0.38, rz: 0.30, frontCrest: 0.06, backCrest: 0.05 },
        { y: 0.14, rx: 0.36, rz: 0.28, frontCrest: 0.08, backCrest: 0.06 },
        { y: 0.28, rx: 0.42, rz: 0.32, frontCrest: 0.10, backCrest: 0.07 },
        { y: 0.40, rx: 0.50, rz: 0.36, frontCrest: 0.12, backCrest: 0.08 },
      ],
      8, sDark, sRim,
    ));
    this.solarSkel.spine.add(new THREE.Mesh(sWaistGeo, this.sTitanArmorMat));

    const sChestGeo = trackGeo(buildLoftedArmorGeo(
      [
        { y: -0.04, rx: 0.48, rz: 0.35, frontCrest: 0.10, backCrest: 0.08 },
        { y: 0.22, rx: 0.64, rz: 0.42, zOff: 0.03, frontCrest: 0.16, backCrest: 0.10, sideFlare: 0.16 },
        { y: 0.50, rx: 0.80, rz: 0.48, zOff: 0.05, frontCrest: 0.20, backCrest: 0.14, sideFlare: 0.22 },
        { y: 0.72, rx: 0.82, rz: 0.44, zOff: 0.03, frontCrest: 0.15, backCrest: 0.12, sideFlare: 0.24 },
        { y: 0.88, rx: 0.48, rz: 0.32, zOff: 0.0 },
      ],
      8, sBase, sRim, { aoStrength: 0.28, metallicSpec: 0.32 },
    ));
    const sFurnace = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.32, 1)), this.sTitanMagmaMat);
    sFurnace.position.set(0, 0.48, 0.54);
    sFurnace.scale.set(1.05, 1.15, 0.55);
    const sPecGeo = trackGeo(buildCurvedPlateGeo(0.46, 0.52, 0.14, 0.06, sGold, sGoldRim, {
      taperBot: 0.66, flareOut: 0.12, notchBot: 0.08,
    }));
    const sPecL = new THREE.Mesh(sPecGeo, this.sTitanTrimMat);
    sPecL.position.set(0.38, 0.72, 0.34);
    sPecL.rotation.set(-0.08, 0.42, -0.16);
    const sPecR = new THREE.Mesh(sPecGeo, this.sTitanTrimMat);
    sPecR.position.set(-0.38, 0.72, 0.34);
    sPecR.rotation.set(-0.08, -0.42, 0.16);
    this.solarSkel.chest.add(new THREE.Mesh(sChestGeo, this.sTitanArmorMat), sFurnace, sPecL, sPecR);

    // Colossal domed volcanic forge pauldrons + swept lava-gold horns
    const sPaulGeo = trackGeo(buildCurvedPlateGeo(0.88, 0.68, 0.34, 0.08, sBase, sRim, {
      taperBot: 0.68, flareOut: 0.30, notchBot: 0.14,
    }));
    const sPaulTrimGeo = trackGeo(buildCurvedPlateGeo(0.92, 0.28, 0.36, 0.075, sGold, sGoldRim, {
      taperBot: 0.84, flareOut: 0.22, notchBot: 0.08,
    }));
    const sPaulSpikeGeo = trackGeo(buildCurvedHornGeo(0.76, 0.115, 0.36, 0.12, -0.08, 7, 6, sGold, sGoldRim));
    for (const sign of [1, -1] as const) {
      const pGrp = sign > 0 ? this.solarSkel.pauldronL : this.solarSkel.pauldronR;
      const shell = new THREE.Group();
      shell.rotation.y = sign * Math.PI * 0.5;
      shell.add(new THREE.Mesh(sPaulGeo, this.sTitanArmorMat));
      const trim = new THREE.Mesh(sPaulTrimGeo, this.sTitanTrimMat);
      trim.position.set(0, 0.05, 0.02);
      shell.add(trim);
      pGrp.add(shell);
      const spike = new THREE.Mesh(sPaulSpikeGeo, this.sTitanTrimMat);
      spike.position.set(sign * 0.32, 0.14, 0.02);
      spike.scale.x = sign;
      pGrp.add(spike);
    }

    // Sculpted Horned Crucible Furnace Greathelm + faceted molten T-visor + 3 curved solar-crown horns
    const sHelmGeo = trackGeo(buildLoftedArmorGeo(
      [
        { y: -0.08, rx: 0.28, rz: 0.28, frontCrest: 0.08 },
        { y: 0.14, rx: 0.35, rz: 0.36, zOff: 0.02, frontCrest: 0.14, backCrest: 0.08 },
        { y: 0.38, rx: 0.37, rz: 0.38, zOff: 0.01, frontCrest: 0.16, backCrest: 0.10, sideFlare: 0.14 },
        { y: 0.58, rx: 0.30, rz: 0.32, zOff: -0.02, frontCrest: 0.12, backCrest: 0.14 },
        { y: 0.72, rx: 0.16, rz: 0.20, zOff: -0.04, frontCrest: 0.08 },
      ],
      8, sBase, sRim, { aoStrength: 0.28, metallicSpec: 0.34 },
    ));
    const sVisorGeo = trackGeo(buildCutsceneVisorTGeo(0.54, 0.095, 0.11, 0.38, 0.06));
    const sVisor = new THREE.Mesh(sVisorGeo, this.sTitanVisorMat);
    sVisor.position.set(0, 0.36, 0.46);

    const sCrownCenterGeo = trackGeo(buildCurvedHornGeo(0.76, 0.105, 0.0, 0.10, -0.14, 7, 5, sGold, sGoldRim));
    const sCrownSideGeo = trackGeo(buildCurvedHornGeo(0.84, 0.098, 0.34, 0.16, -0.12, 7, 6, sGold, sGoldRim));
    const sCrownCenter = new THREE.Mesh(sCrownCenterGeo, this.sTitanTrimMat);
    sCrownCenter.position.set(0, 0.62, 0.12);
    const sCrownL = new THREE.Mesh(sCrownSideGeo, this.sTitanTrimMat);
    sCrownL.position.set(0.24, 0.50, 0.06);
    const sCrownR = new THREE.Mesh(sCrownSideGeo, this.sTitanTrimMat);
    sCrownR.position.set(-0.24, 0.50, 0.06);
    sCrownR.scale.x = -1;
    this.solarSkel.head.add(
      new THREE.Mesh(sHelmGeo, this.sTitanArmorMat), sVisor, sCrownCenter, sCrownL, sCrownR,
    );

    // Twin spinning molten forge chain rings mounted to backMount
    const sChainRingGeo = trackGeo(new THREE.TorusGeometry(1.24, 0.072, 6, 28));
    this.solarTitanRingL.add(new THREE.Mesh(sChainRingGeo, this.sTitanMagmaMat));
    this.solarTitanRingL.position.set(-1.18, 0.24, -0.26);
    this.solarTitanRingR.add(new THREE.Mesh(sChainRingGeo, this.sTitanMagmaMat));
    this.solarTitanRingR.position.set(1.18, 0.24, -0.26);
    this.solarSkel.backMount.add(this.solarTitanRingL, this.solarTitanRingR);

    // 3-segment scorched ember-trimmed volcanic cape
    const sCape1Geo = trackGeo(buildClothSegmentGeo(1.52, 1.92, SOLAR_SIL_PROPS.capeSegLen, sCloakBase, sCloakTrim, {
      tattered: false, pleatDepth: 0.07, hemGlow: false,
    }));
    const sCape2Geo = trackGeo(buildClothSegmentGeo(1.90, 2.38, SOLAR_SIL_PROPS.capeSegLen, sCloakBase, sCloakTrim, {
      tattered: false, pleatDepth: 0.085, hemGlow: false,
    }));
    const sCape3Geo = trackGeo(buildClothSegmentGeo(2.34, 2.94, SOLAR_SIL_PROPS.capeSegLen * 1.12, sCloakBase, sCloakTrim, {
      tattered: true, pleatDepth: 0.10, hemGlow: true,
    }));
    this.solarSkel.cape1.add(new THREE.Mesh(sCape1Geo, this.sTitanCloakMat));
    this.solarSkel.cape2.add(new THREE.Mesh(sCape2Geo, this.sTitanCloakMat));
    this.solarSkel.cape3.add(new THREE.Mesh(sCape3Geo, this.sTitanCloakMat));

    // Heavy juggernaut sculpted articulated limbs
    populateCutsceneLimbs(
      this.solarSkel, trackGeo, this.sTitanArmorMat, this.sTitanTrimMat,
      sBase, sDark, sGold, sRim, sGoldRim, 1.24,
    );

    this.solarTitanGroup.add(solarRigMount);
    this.solarTitanGroup.position.set(0, -10.5, -7.8);

    // Colossal 28-unit Molten Crucible Warhammer (`solarHammerGroup`)
    // Pommel (-6.5..-4.5) + shaft (-4.5..+14.5) + beveled twin anvil head (+14.5..+19.5) + top spike (+19.5..+21.5) = 28.0 units!
    const sShaftGeo = trackGeo(new THREE.CylinderGeometry(0.56, 0.66, 19.0, 8));
    const sPommelGeo = trackGeo(new THREE.ConeGeometry(1.0, 2.0, 5));
    const sBandGeo = trackGeo(new THREE.TorusGeometry(0.76, 0.16, 6, 14));
    const sHeadGeo = trackGeo(buildLoftedArmorGeo(
      [
        { y: -5.5, rx: 2.35, rz: 2.05, frontCrest: 0.24, backCrest: 0.24 },
        { y: -4.2, rx: 2.75, rz: 2.45, frontCrest: 0.35, backCrest: 0.35, sideFlare: 0.12 },
        { y: -1.8, rx: 2.45, rz: 2.20, frontCrest: 0.22, backCrest: 0.22 },
        { y: 0.0, rx: 2.65, rz: 2.38, frontCrest: 0.30, backCrest: 0.30, sideFlare: 0.14 },
        { y: 1.8, rx: 2.45, rz: 2.20, frontCrest: 0.22, backCrest: 0.22 },
        { y: 4.2, rx: 2.75, rz: 2.45, frontCrest: 0.35, backCrest: 0.35, sideFlare: 0.12 },
        { y: 5.5, rx: 2.35, rz: 2.05, frontCrest: 0.24, backCrest: 0.24 },
      ],
      8, sBase, sRim, { aoStrength: 0.26, metallicSpec: 0.32 },
    ));
    sHeadGeo.rotateZ(Math.PI * 0.5);
    const sHeadTrimGeo = trackGeo(new THREE.CylinderGeometry(2.95, 2.95, 1.15, 8));
    sHeadTrimGeo.rotateZ(Math.PI * 0.5);
    const sHeadFaceGeo = trackGeo(new THREE.CylinderGeometry(2.15, 2.45, 0.65, 8));
    sHeadFaceGeo.rotateZ(Math.PI * 0.5);
    const sHeadVeinGeo = trackGeo(new THREE.CylinderGeometry(0.58, 0.58, 9.6, 6));
    sHeadVeinGeo.rotateZ(Math.PI * 0.5);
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
    sFaceL.position.set(-5.65, 17.0, 0);
    const sFaceR = new THREE.Mesh(sHeadFaceGeo, this.sHammerMagmaMat);
    sFaceR.position.set(5.65, 17.0, 0);
    const sVein = new THREE.Mesh(sHeadVeinGeo, this.sHammerMagmaMat);
    sVein.position.set(0, 17.0, 2.35);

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

    // =========================================================================
    // DOMAIN 4: GLACIAL ABYSSAL SPIRE — NĀGA-ŚĪTA (FROST-REIGN SOVEREIGN)
    //           (Sculpted Crystalline Frost Sovereign w/ 6 Fanned Dorsal Wing-Blades
    //           + 30-unit Glacial Halberd-Scythe + Frozen Aurora Eclipse Crown
    //           + 14 Rising Faceted Glacier Spire Monoliths + 64 Frost-Diamond Sky Shards)
    // =========================================================================
    this.glacialRoot.name = 'glacialRoot';
    this.glacialCrownGroup.name = 'glacialCrownGroup';
    this.glacialSovereignGroup.name = 'glacialSovereignGroup';
    this.glacialWeaponGroup.name = 'glacialWeaponGroup';
    this.glacialSpireRoot.name = 'glacialSpireRoot';

    this.gEclipseCoreMat = trackMat(new THREE.MeshBasicMaterial({ toneMapped: false, transparent: true, opacity: 0.98 }));
    this.gEclipseCoreMat.color.setRGB(0.012, 0.024, 0.058);

    this.gCrownRingMat = trackMat(new THREE.MeshBasicMaterial({
      toneMapped: false, transparent: true, opacity: 0.90, blending: THREE.NormalBlending, depthWrite: false, side: THREE.DoubleSide,
    }));
    setClampedRGB(this.gCrownRingMat.color, 0.38, 1.40, 1.78, DOMAIN_MAX_HDR);

    this.gCrownOuterMat = trackMat(new THREE.MeshBasicMaterial({
      toneMapped: false, transparent: true, opacity: 0.82, blending: THREE.NormalBlending, depthWrite: false, side: THREE.DoubleSide,
    }));
    setClampedRGB(this.gCrownOuterMat.color, 0.28, 1.20, 1.70, DOMAIN_MAX_HDR);

    this.gAuroraMat = trackMat(new THREE.MeshBasicMaterial({
      vertexColors: true, toneMapped: false, transparent: true, opacity: 0.64, blending: THREE.NormalBlending, depthWrite: false, side: THREE.DoubleSide,
    }));
    setClampedRGB(this.gAuroraMat.color, 0.36, 1.44, 1.76, DOMAIN_MAX_HDR);

    this.gShockAMat = trackMat(new THREE.MeshBasicMaterial({
      toneMapped: false, transparent: true, opacity: 0, blending: THREE.NormalBlending, depthWrite: false, side: THREE.DoubleSide,
    }));
    setClampedRGB(this.gShockAMat.color, 0.46, 1.52, 1.78, DOMAIN_MAX_HDR);

    this.gShockBMat = trackMat(new THREE.MeshBasicMaterial({
      toneMapped: false, transparent: true, opacity: 0, blending: THREE.NormalBlending, depthWrite: false, side: THREE.DoubleSide,
    }));
    setClampedRGB(this.gShockBMat.color, 0.26, 1.22, 1.74, DOMAIN_MAX_HDR);

    this.gFractureMat = trackMat(new THREE.MeshBasicMaterial({
      vertexColors: true, toneMapped: false, transparent: true, opacity: 0, blending: THREE.NormalBlending, depthWrite: false, side: THREE.DoubleSide,
    }));
    setClampedRGB(this.gFractureMat.color, 0.50, 1.54, 1.78, DOMAIN_MAX_HDR);

    this.gArmorMat = trackMat(new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, transparent: true, opacity: 0.98 }));
    this.gTrimMat = trackMat(new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, transparent: true, opacity: 0.98 }));
    this.gCloakMat = trackMat(new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, transparent: true, opacity: 0.94, side: THREE.DoubleSide }));
    this.gWingMat = trackMat(new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, transparent: true, opacity: 0.95 }));

    this.gVisorMat = trackMat(new THREE.MeshBasicMaterial({ toneMapped: false, transparent: true, opacity: 1, side: THREE.DoubleSide }));
    setClampedRGB(this.gVisorMat.color, 0.50, 1.52, 1.76, DOMAIN_MAX_HDR);

    this.gCoreGlowMat = trackMat(new THREE.MeshBasicMaterial({
      toneMapped: false, transparent: true, opacity: 0.90, blending: THREE.NormalBlending, depthWrite: false, side: THREE.DoubleSide,
    }));
    setClampedRGB(this.gCoreGlowMat.color, 0.38, 1.44, 1.76, DOMAIN_MAX_HDR);

    this.gWeaponShaftMat = trackMat(new THREE.MeshBasicMaterial({ toneMapped: false, transparent: true, opacity: 1 }));
    this.gWeaponShaftMat.color.setRGB(0.028, 0.062, 0.135);

    this.gWeaponBladeMat = trackMat(new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, transparent: true, opacity: 1, side: THREE.DoubleSide }));
    this.gWeaponEdgeMat = trackMat(new THREE.MeshBasicMaterial({
      vertexColors: true, toneMapped: false, transparent: true, opacity: 0.96, blending: THREE.NormalBlending, depthWrite: false, side: THREE.DoubleSide,
    }));
    setClampedRGB(this.gWeaponEdgeMat.color, 0.40, 1.46, 1.76, DOMAIN_MAX_HDR);

    this.gWeaponSilverMat = trackMat(new THREE.MeshBasicMaterial({ toneMapped: false, transparent: true, opacity: 1 }));
    this.gWeaponSilverMat.color.setRGB(0.66, 0.84, 1.04);

    this.gGlintMat = trackMat(new THREE.MeshBasicMaterial({
      vertexColors: true, toneMapped: false, transparent: true, opacity: 0, blending: THREE.NormalBlending, depthWrite: false, side: THREE.DoubleSide,
    }));
    setClampedRGB(this.gGlintMat.color, 0.58, 1.58, 1.78, DOMAIN_MAX_HDR);

    this.gCleaveArcMat = trackMat(new THREE.MeshBasicMaterial({
      vertexColors: true, toneMapped: false, transparent: true, opacity: 0, blending: THREE.NormalBlending, depthWrite: false, side: THREE.DoubleSide,
    }));
    setClampedRGB(this.gCleaveArcMat.color, 0.46, 1.50, 1.78, DOMAIN_MAX_HDR);

    this.gSpireMat = trackMat(new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, transparent: true, opacity: 0.95 }));
    this.gSpireGlowMat = trackMat(new THREE.MeshBasicMaterial({
      toneMapped: false, transparent: true, opacity: 0.88, blending: THREE.NormalBlending, depthWrite: false,
    }));
    setClampedRGB(this.gSpireGlowMat.color, 0.34, 1.36, 1.74, DOMAIN_MAX_HDR);

    this.gShardMat = trackMat(new THREE.MeshBasicMaterial({
      toneMapped: false, transparent: true, opacity: 0.92, blending: THREE.NormalBlending, depthWrite: false,
    }));
    this.gShardMat.color.setRGB(1, 1, 1);

    // ---- 4A. Overhead Giant Frozen Aurora Eclipse Crown & Aurora Borealis Halo ----
    this.glacialCrownGroup.position.set(
      0,
      Math.sin(GLACIAL_CROWN_ELEV) * GLACIAL_CROWN_DIST,
      -Math.cos(GLACIAL_CROWN_ELEV) * GLACIAL_CROWN_DIST,
    );
    this.glacialCrownGroup.rotation.set(GLACIAL_CROWN_ELEV, 0, 0, 'XYZ');

    const gCoreGeo = trackGeo(new THREE.SphereGeometry(GLACIAL_CROWN_R * 0.68, 22, 16));
    this.glacialEclipseCore = new THREE.Mesh(gCoreGeo, this.gEclipseCoreMat);
    this.glacialCrownGroup.add(this.glacialEclipseCore);

    // Sculpted Crystalline Frozen Crown Ring + 12 Radiating Ice Diadem Spikes
    const gCrownRingGeo = trackGeo(new THREE.TorusGeometry(GLACIAL_CROWN_R * 0.96, 2.15, 8, 56));
    this.glacialCrownRing.add(new THREE.Mesh(gCrownRingGeo, this.gCrownRingMat));
    const gCrownSpikeGeo = trackGeo(new THREE.ConeGeometry(2.6, 15.5, 5));
    const gCrownSpikeSmallGeo = trackGeo(new THREE.ConeGeometry(1.75, 9.5, 5));
    for (let i = 0; i < GLACIAL_CROWN_SPIKE_COUNT; i++) {
      const a = (i / GLACIAL_CROWN_SPIKE_COUNT) * Math.PI * 2;
      const major = i % 2 === 0;
      const spike = new THREE.Mesh(major ? gCrownSpikeGeo : gCrownSpikeSmallGeo, this.gCrownRingMat);
      const rSp = GLACIAL_CROWN_R * 0.96 + (major ? 7.2 : 4.4);
      spike.position.set(Math.cos(a) * rSp, Math.sin(a) * rSp, 0);
      spike.rotation.z = a - Math.PI * 0.5;
      this.glacialCrownRing.add(spike);
    }
    this.glacialCrownGroup.add(this.glacialCrownRing);

    // Counter-rotating Outer Crystalline Rune Ring with 12 Diamond Nodes
    const gOuterRingGeo = trackGeo(new THREE.TorusGeometry(GLACIAL_CROWN_R * 1.46, 0.95, 6, 56));
    const gOuterNodeGeo = trackGeo(new THREE.OctahedronGeometry(2.8, 0));
    this.glacialCrownOuterRing.add(new THREE.Mesh(gOuterRingGeo, this.gCrownOuterMat));
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const node = new THREE.Mesh(gOuterNodeGeo, this.gCrownRingMat);
      node.position.set(Math.cos(a) * GLACIAL_CROWN_R * 1.46, Math.sin(a) * GLACIAL_CROWN_R * 1.46, 0);
      node.scale.set(0.75, 1.45, 0.75);
      node.rotation.z = a + Math.PI * 0.5;
      this.glacialCrownOuterRing.add(node);
    }
    this.glacialCrownGroup.add(this.glacialCrownOuterRing);

    // Undulating Dual-Layer Aurora Borealis Halo Curtains
    const gAuroraOuterGeo = trackGeo(buildAuroraRibbonGeo(GLACIAL_CROWN_R * 1.68, 28, 6, 64));
    const gAuroraInnerGeo = trackGeo(buildAuroraRibbonGeo(GLACIAL_CROWN_R * 1.18, 18, 5, 48));
    this.glacialAuroraHalo = new THREE.Mesh(gAuroraOuterGeo, this.gAuroraMat);
    this.glacialAuroraHalo.position.z = -14;
    this.glacialAuroraInner = new THREE.Mesh(gAuroraInnerGeo, this.gAuroraMat);
    this.glacialAuroraInner.position.z = -8;
    this.glacialCrownGroup.add(this.glacialAuroraHalo, this.glacialAuroraInner);

    // Sky-shattering Glacial Shockwave Rings & 6 Frost-Fracture Rays on impact (t = 2.25s)
    const gShockAGeo = trackGeo(new THREE.RingGeometry(0.84, 1.0, 56));
    const gShockBGeo = trackGeo(new THREE.RingGeometry(0.88, 1.0, 56));
    this.glacialShockA = new THREE.Mesh(gShockAGeo, this.gShockAMat);
    this.glacialShockA.position.z = 16;
    this.glacialShockA.visible = false;
    this.glacialShockB = new THREE.Mesh(gShockBGeo, this.gShockBMat);
    this.glacialShockB.position.z = 12;
    this.glacialShockB.rotation.set(0.26, -0.22, 0);
    this.glacialShockB.visible = false;

    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + 0.18;
      const fracGeo = trackGeo(buildJaggedBoltGeo(122, 2.9, 6.2, 12, 971 + i * 29));
      const ray = new THREE.Mesh(fracGeo, this.gFractureMat);
      ray.position.set(Math.cos(a) * 50, Math.sin(a) * 50, 14);
      ray.rotation.z = a - Math.PI * 0.5;
      this.glacialFractureGroup.add(ray);
    }
    this.glacialFractureGroup.visible = false;
    this.glacialCrownGroup.add(this.glacialShockA, this.glacialShockB, this.glacialFractureGroup);

    // ---- 4B. Colossal Sculpted Crystalline Frost Sovereign (Nāga-Śīta) + 30-unit Glacial Halberd-Scythe ----
    this.glacialCutsceneRoot.position.set(
      0,
      Math.sin(GLACIAL_SOVEREIGN_ELEV) * GLACIAL_SOVEREIGN_DIST,
      -Math.cos(GLACIAL_SOVEREIGN_ELEV) * GLACIAL_SOVEREIGN_DIST,
    );
    this.glacialCutsceneRoot.rotation.set(GLACIAL_SOVEREIGN_ELEV * 0.72, 0, 0, 'XYZ');

    // Deep abyssal glacier armor + diamond frost-silver trim + aurora-cyan rim shading (ZERO BoxGeometry!)
    const fBase: RGB = [0.058, 0.118, 0.235];
    const fDark: RGB = [0.024, 0.052, 0.125];
    const fCrystal: RGB = [0.52, 0.80, 0.98];
    const fRim: RGB = [0.34, 0.88, 1.05];
    const fCrystalRim: RGB = [0.72, 0.96, 1.12];
    const fCloakBase: RGB = [0.018, 0.044, 0.105];
    const fCloakTrim: RGB = [0.34, 0.92, 1.12];

    this.frostSkel = createBossSkeleton(FROST_SIL_PROPS);
    this.frostSkel.rig.name = 'frostSkelRig';
    const frostRigMount = new THREE.Group();
    frostRigMount.position.set(0, -11.2, 0);
    frostRigMount.scale.setScalar(7.1);
    frostRigMount.add(this.frostSkel.rig);

    // Sculpted pelvis, crystalline frost girdle & layered armored hip tassets
    const fPelvisGeo = trackGeo(buildLoftedArmorGeo(
      [
        { y: -0.15, rx: 0.18, rz: 0.15, frontCrest: 0.05 },
        { y: -0.04, rx: 0.28, rz: 0.22, frontCrest: 0.08, backCrest: 0.04 },
        { y: 0.07, rx: 0.34, rz: 0.25, frontCrest: 0.09, sideFlare: 0.16 },
        { y: 0.15, rx: 0.29, rz: 0.22, frontCrest: 0.05 },
      ],
      8, fDark, fRim,
    ));
    const fBeltGeo = trackGeo(buildLoftedArmorGeo(
      [
        { y: 0.02, rx: 0.36, rz: 0.27, frontCrest: 0.10, sideFlare: 0.15 },
        { y: 0.09, rx: 0.38, rz: 0.28, frontCrest: 0.13, sideFlare: 0.18 },
        { y: 0.15, rx: 0.33, rz: 0.24, frontCrest: 0.07 },
      ],
      8, fCrystal, fCrystalRim, { metallicSpec: 0.40 },
    ));
    this.frostSkel.pelvis.add(
      new THREE.Mesh(fPelvisGeo, this.gArmorMat),
      new THREE.Mesh(fBeltGeo, this.gTrimMat),
    );

    const fTassetGeo = trackGeo(buildCurvedPlateGeo(0.46, 0.74, 0.16, 0.046, fBase, fRim, {
      taperBot: 0.50, flareOut: 0.28, notchBot: 0.18,
    }));
    for (const sign of [1, -1] as const) {
      const holder = new THREE.Group();
      holder.rotation.y = sign * Math.PI * 0.5;
      holder.add(new THREE.Mesh(fTassetGeo, this.gArmorMat));
      (sign > 0 ? this.frostSkel.tassetL : this.frostSkel.tassetR).add(holder);
    }
    const fFrontTabardGeo = trackGeo(buildClothSegmentGeo(0.28, 0.38, 0.88, fCloakBase, fCloakTrim, {
      tattered: true, pleatDepth: 0.036, hemGlow: true,
    }));
    const fFrontTabard = new THREE.Mesh(fFrontTabardGeo, this.gCloakMat);
    fFrontTabard.position.set(0, -0.02, 0.05);
    this.frostSkel.tassetFront.add(fFrontTabard);

    // Sculpted serpentine waist & V-tapered crystalline cuirass + glowing frost-diamond heart core + high frost gorget
    const fWaistGeo = trackGeo(buildLoftedArmorGeo(
      [
        { y: -0.02, rx: 0.27, rz: 0.21, frontCrest: 0.05, backCrest: 0.04 },
        { y: 0.14, rx: 0.24, rz: 0.19, frontCrest: 0.06, backCrest: 0.05 },
        { y: 0.28, rx: 0.29, rz: 0.22, frontCrest: 0.08, backCrest: 0.06 },
        { y: 0.42, rx: 0.35, rz: 0.25, frontCrest: 0.09, backCrest: 0.06 },
      ],
      8, fDark, fRim,
    ));
    this.frostSkel.spine.add(new THREE.Mesh(fWaistGeo, this.gArmorMat));

    const fChestGeo = trackGeo(buildLoftedArmorGeo(
      [
        { y: -0.04, rx: 0.33, rz: 0.24, frontCrest: 0.08, backCrest: 0.06 },
        { y: 0.18, rx: 0.45, rz: 0.29, zOff: 0.02, frontCrest: 0.13, backCrest: 0.08, sideFlare: 0.14 },
        { y: 0.44, rx: 0.59, rz: 0.33, zOff: 0.04, frontCrest: 0.16, backCrest: 0.10, sideFlare: 0.22 },
        { y: 0.66, rx: 0.62, rz: 0.31, zOff: 0.02, frontCrest: 0.13, backCrest: 0.09, sideFlare: 0.24 },
        { y: 0.80, rx: 0.35, rz: 0.23, zOff: 0.0 },
      ],
      8, fBase, fRim, { aoStrength: 0.24, metallicSpec: 0.36 },
    ));
    const fGorgetGeo = trackGeo(buildCurvedPlateGeo(0.58, 0.30, 0.19, 0.046, fCrystal, fCrystalRim, {
      taperBot: 0.70, flareOut: 0.18, notchBot: 0.10,
    }));
    const fGorget = new THREE.Mesh(fGorgetGeo, this.gTrimMat);
    fGorget.position.set(0, 0.82, 0.16);
    fGorget.rotation.x = -0.24;
    const fHeartCore = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.18, 0)), this.gCoreGlowMat);
    fHeartCore.position.set(0, 0.48, 0.43);
    fHeartCore.scale.set(0.85, 1.55, 0.45);
    this.frostSkel.chest.add(new THREE.Mesh(fChestGeo, this.gArmorMat), fGorget, fHeartCore);

    // Layered Crystalline Pauldrons + Swept Ice-Spire Shoulder Crests
    const fPaulGeo = trackGeo(buildCurvedPlateGeo(0.64, 0.52, 0.24, 0.052, fBase, fRim, {
      taperBot: 0.60, flareOut: 0.32, notchBot: 0.14,
    }));
    const fPaulTrimGeo = trackGeo(buildCurvedPlateGeo(0.68, 0.24, 0.26, 0.048, fCrystal, fCrystalRim, {
      taperBot: 0.82, flareOut: 0.24, notchBot: 0.08,
    }));
    const fPaulCrystalGeo = trackGeo(buildCurvedHornGeo(0.62, 0.075, 0.26, 0.14, -0.08, 7, 5, fCrystal, fCrystalRim));
    for (const sign of [1, -1] as const) {
      const pGrp = sign > 0 ? this.frostSkel.pauldronL : this.frostSkel.pauldronR;
      const shell = new THREE.Group();
      shell.rotation.y = sign * Math.PI * 0.5;
      shell.add(new THREE.Mesh(fPaulGeo, this.gArmorMat));
      const trim = new THREE.Mesh(fPaulTrimGeo, this.gTrimMat);
      trim.position.set(0, 0.04, 0.02);
      shell.add(trim);
      pGrp.add(shell);
      const crest = new THREE.Mesh(fPaulCrystalGeo, this.gTrimMat);
      crest.position.set(sign * 0.22, 0.10, 0);
      crest.scale.x = sign;
      pGrp.add(crest);
    }

    // Sculpted Nāga-Śīta Sovereign Ice-Crown Greathelm + Angled Ice-Cyan V-Visor + 3 Swept Frost Crown Horns
    const fHelmGeo = trackGeo(buildLoftedArmorGeo(
      [
        { y: -0.06, rx: 0.20, rz: 0.21, frontCrest: 0.06 },
        { y: 0.12, rx: 0.26, rz: 0.28, zOff: 0.02, frontCrest: 0.14, backCrest: 0.06 },
        { y: 0.32, rx: 0.28, rz: 0.30, zOff: 0.01, frontCrest: 0.15, backCrest: 0.10, sideFlare: 0.12 },
        { y: 0.52, rx: 0.22, rz: 0.25, zOff: -0.02, frontCrest: 0.10, backCrest: 0.16 },
        { y: 0.68, rx: 0.08, rz: 0.12, zOff: -0.06, frontCrest: 0.06, backCrest: 0.14 },
      ],
      8, fBase, fRim, { aoStrength: 0.22, metallicSpec: 0.38 },
    ));
    const fVisorGeo = trackGeo(buildCutsceneVisorVGeo(0.27, 0.064, 0.060, 0.055));
    const fVisor = new THREE.Mesh(fVisorGeo, this.gVisorMat);
    fVisor.position.set(0, 0.24, 0.38);

    const fCrownSpireGeo = trackGeo(buildCurvedHornGeo(0.88, 0.072, 0.0, 0.12, -0.10, 7, 5, fCrystal, fCrystalRim));
    const fHornGeo = trackGeo(buildCurvedHornGeo(1.06, 0.085, 0.42, 0.24, -0.16, 8, 6, fCrystal, fCrystalRim));
    const fCrownSpire = new THREE.Mesh(fCrownSpireGeo, this.gTrimMat);
    fCrownSpire.position.set(0, 0.56, 0.08);
    const fHornL = new THREE.Mesh(fHornGeo, this.gTrimMat);
    fHornL.position.set(0.20, 0.40, 0.04);
    const fHornR = new THREE.Mesh(fHornGeo, this.gTrimMat);
    fHornR.position.set(-0.20, 0.40, 0.04);
    fHornR.scale.x = -1;
    this.frostSkel.head.add(new THREE.Mesh(fHelmGeo, this.gArmorMat), fVisor, fCrownSpire, fHornL, fHornR);

    // 6 Fanned Dorsal Crystalline Wing-Blades (3 tiers per side mounted on frostSkel.backMount)
    const wingBladeSpecs = [
      { len: 2.35, wid: 0.38, th: 0.10, yOff: 0.32, baseZRot: 0.58, baseYRot: 0.28 },
      { len: 2.05, wid: 0.34, th: 0.09, yOff: 0.12, baseZRot: 1.06, baseYRot: 0.36 },
      { len: 1.65, wid: 0.28, th: 0.08, yOff: -0.08, baseZRot: 1.54, baseYRot: 0.42 },
    ];
    for (let tier = 0; tier < wingBladeSpecs.length; tier++) {
      const ws = wingBladeSpecs[tier];
      const bladeGeo = trackGeo(buildFrostWingBladeGeo(ws.len, ws.wid, ws.th, fCrystal, fCrystalRim));
      const spineGeo = trackGeo(new THREE.ConeGeometry(ws.wid * 0.14, ws.len * 0.86, 4));
      for (const sign of [1, -1] as const) {
        const wingPivot = new THREE.Group();
        wingPivot.name = `frostWingBlade_${sign > 0 ? 'L' : 'R'}_${tier}`;
        wingPivot.position.set(sign * 0.26, ws.yOff, -0.14 - tier * 0.05);
        wingPivot.rotation.set(-0.18, sign * ws.baseYRot, -sign * ws.baseZRot);
        wingPivot.add(new THREE.Mesh(bladeGeo, this.gWingMat));
        const glowSpine = new THREE.Mesh(spineGeo, this.gCoreGlowMat);
        glowSpine.position.set(0, ws.len * 0.46, 0.04);
        wingPivot.add(glowSpine);
        this.frostSkel.backMount.add(wingPivot);
        this.glacialWingBlades.push(wingPivot);
      }
    }

    // 3-segment velocity-whipped tattered glacial sovereign cape
    const fCape1Geo = trackGeo(buildClothSegmentGeo(1.30, 1.72, FROST_SIL_PROPS.capeSegLen, fCloakBase, fCloakTrim, {
      tattered: false, pleatDepth: 0.065, hemGlow: false,
    }));
    const fCape2Geo = trackGeo(buildClothSegmentGeo(1.70, 2.24, FROST_SIL_PROPS.capeSegLen, fCloakBase, fCloakTrim, {
      tattered: false, pleatDepth: 0.080, hemGlow: false,
    }));
    const fCape3Geo = trackGeo(buildClothSegmentGeo(2.20, 2.88, FROST_SIL_PROPS.capeSegLen * 1.18, fCloakBase, fCloakTrim, {
      tattered: true, pleatDepth: 0.095, hemGlow: true,
    }));
    this.frostSkel.cape1.add(new THREE.Mesh(fCape1Geo, this.gCloakMat));
    this.frostSkel.cape2.add(new THREE.Mesh(fCape2Geo, this.gCloakMat));
    this.frostSkel.cape3.add(new THREE.Mesh(fCape3Geo, this.gCloakMat));

    // Articulated sculpted crystalline arms & legs
    populateCutsceneLimbs(
      this.frostSkel, trackGeo, this.gArmorMat, this.gTrimMat,
      fBase, fDark, fCrystal, fRim, fCrystalRim, 1.02,
    );

    this.glacialSovereignGroup.add(frostRigMount);
    this.glacialSovereignGroup.position.set(0, -9.2, -7.6);

    // Colossal 30-unit Crystalline Glacial Halberd-Scythe (`glacialWeaponGroup`)
    // Butt crystal spike (-8.5..-6.5) + faceted shaft (-6.5..+14.5) + crystal collar (+14.5) + top lance (+14.5..+21.5) = 30.0 units!
    const gShaftGeo = trackGeo(new THREE.CylinderGeometry(0.42, 0.52, 21.0, 6));
    const gButtGeo = trackGeo(new THREE.ConeGeometry(0.88, 2.0, 6));
    const gBandGeo = trackGeo(new THREE.TorusGeometry(0.60, 0.12, 6, 14));
    const gCollarGeo = trackGeo(new THREE.OctahedronGeometry(1.65, 0));
    const gWeaponRingGeo = trackGeo(new THREE.TorusGeometry(2.85, 0.25, 6, 28));
    const gTopLanceGeo = trackGeo(new THREE.ConeGeometry(0.95, 7.0, 6));
    const gScytheBladeGeo = trackGeo(buildGlacialScytheBladeGeo(9.2, 11.4, 2.55, 0.56));
    const gScytheEdgeGeo = trackGeo(buildGlacialScytheEdgeGeo(9.2, 11.4, 2.55));
    const gBackPickGeo = trackGeo(buildCurvedHornGeo(5.6, 0.72, -3.4, 0.8, 0, 7, 5, fCrystal, fCrystalRim));

    const gShaft = new THREE.Mesh(gShaftGeo, this.gWeaponShaftMat);
    gShaft.position.set(0, 4.0, 0);
    this.glacialWeaponGroup.add(gShaft);

    for (let i = 0; i < 5; i++) {
      const band = new THREE.Mesh(gBandGeo, this.gWeaponSilverMat);
      band.position.set(0, -4.5 + i * 4.4, 0);
      band.rotation.x = Math.PI * 0.5;
      this.glacialWeaponGroup.add(band);
    }

    const gButt = new THREE.Mesh(gButtGeo, this.gWeaponSilverMat);
    gButt.position.set(0, -7.5, 0);
    gButt.rotation.x = Math.PI;
    const gCollar = new THREE.Mesh(gCollarGeo, this.gWeaponSilverMat);
    gCollar.position.set(0, 14.5, 0);
    this.glacialWeaponRing = new THREE.Mesh(gWeaponRingGeo, this.gCoreGlowMat);
    this.glacialWeaponRing.position.set(0, 14.5, 0);
    const gTopLance = new THREE.Mesh(gTopLanceGeo, this.gCoreGlowMat);
    gTopLance.position.set(0, 18.0, 0);

    const gScytheBlade = new THREE.Mesh(gScytheBladeGeo, this.gWeaponBladeMat);
    gScytheBlade.position.set(0.3, 13.8, 0);
    const gScytheEdge = new THREE.Mesh(gScytheEdgeGeo, this.gWeaponEdgeMat);
    gScytheEdge.position.set(0.3, 13.8, 0);
    const gBackPick = new THREE.Mesh(gBackPickGeo, this.gTrimMat);
    gBackPick.position.set(-0.4, 14.2, 0);
    gBackPick.rotation.z = 0.72;

    // Crisp 4-point Diamond Star-Glint at the Halberd-Scythe collar
    const gGlintH = new THREE.Mesh(trackGeo(buildDiamondBeamGeo(30, 2.3)), this.gGlintMat);
    const gGlintV = new THREE.Mesh(trackGeo(buildDiamondBeamGeo(26, 2.0)), this.gGlintMat);
    gGlintV.rotation.z = Math.PI * 0.5;
    const gGlintCore = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(1.85, 0)), this.gGlintMat);
    this.glacialGlintGroup.add(gGlintH, gGlintV, gGlintCore);
    this.glacialGlintGroup.position.set(0, 14.6, 1.8);
    this.glacialGlintGroup.visible = false;

    this.glacialWeaponGroup.add(
      gButt, gCollar, this.glacialWeaponRing, gTopLance,
      gScytheBlade, gScytheEdge, gBackPick, this.glacialGlintGroup,
    );
    this.glacialWeaponPivot.position.set(4.4, -5.2, 2.8);
    this.glacialWeaponPivot.add(this.glacialWeaponGroup);

    // Sweeping ice-cyan sky-cleave crescent ribbon during plunge/cleave
    const gArcGeo = trackGeo(buildCleaveBladeGeo(20, 32, Math.PI * 0.90, 28));
    this.glacialCleaveArc = new THREE.Mesh(gArcGeo, this.gCleaveArcMat);
    this.glacialCleaveArc.position.set(0, 4.5, 1.6);
    this.glacialCleaveArc.rotation.z = -0.35;
    this.glacialCleaveArc.visible = false;

    this.glacialCutsceneRoot.add(this.glacialSovereignGroup, this.glacialWeaponPivot, this.glacialCleaveArc);
    this.glacialCutsceneRoot.visible = false;

    this.glacialPivot.add(this.glacialCrownGroup, this.glacialCutsceneRoot);
    this.glacialRoot.add(this.glacialPivot);

    // ---- 4C. 14 Rising Faceted Crystalline Glacier Spire Monoliths orbiting the Arena Perimeter ----
    const gSpireBandGeo = trackGeo(new THREE.TorusGeometry(4.2, 0.28, 6, 18));
    const gSpireCapGeo = trackGeo(new THREE.OctahedronGeometry(2.9, 0));
    const gBasalCrystalGeo = trackGeo(buildLoftedArmorGeo(
      [
        { y: -5.5, rx: 1.65, rz: 1.55 },
        { y: -1.8, rx: 1.85, rz: 1.72, frontCrest: 0.36, sideFlare: 0.16 },
        { y: 2.2, rx: 1.12, rz: 1.04, frontCrest: 0.22 },
        { y: 5.8, rx: 0.08, rz: 0.08 },
      ],
      5,
      [0.055, 0.145, 0.28],
      [0.42, 0.90, 1.08],
      { aoStrength: 0.20, metallicSpec: 0.36 },
    ));

    for (let i = 0; i < GLACIAL_SPIRE_COUNT; i++) {
      const g = new THREE.Group();
      const angle = (i / GLACIAL_SPIRE_COUNT) * Math.PI * 2 + (hash01(i, 1, 977, 5) - 0.5) * 0.16;
      const radius = 94 + hash01(i, 2, 983, 7) * 52;
      const height = 24 + hash01(i, 3, 991, 11) * 26;
      const baseR = 3.2 + hash01(i, 4, 997, 13) * 1.6;

      const spireGeo = trackGeo(buildGlacialSpireGeo(height, baseR, 1009 + i * 17));
      const spireMesh = new THREE.Mesh(spireGeo, this.gSpireMat);
      g.add(spireMesh);

      const bandLow = new THREE.Mesh(gSpireBandGeo, this.gSpireGlowMat);
      bandLow.position.y = -height * 0.14;
      bandLow.rotation.x = Math.PI * 0.5;
      bandLow.scale.setScalar(baseR / 3.6);
      const bandHigh = new THREE.Mesh(gSpireBandGeo, this.gSpireGlowMat);
      bandHigh.position.y = height * 0.18;
      bandHigh.rotation.x = Math.PI * 0.5;
      bandHigh.scale.setScalar((baseR / 3.6) * 0.78);
      g.add(bandLow, bandHigh);

      // 3 angled faceted crystal buttresses around the spire base
      for (let k = 0; k < 3; k++) {
        const ka = (k / 3) * Math.PI * 2 + i * 0.7;
        const buttress = new THREE.Mesh(gBasalCrystalGeo, this.gSpireMat);
        buttress.position.set(Math.cos(ka) * baseR * 0.82, -height * 0.24, Math.sin(ka) * baseR * 0.82);
        buttress.rotation.set(Math.sin(ka) * 0.26, ka, -Math.cos(ka) * 0.26);
        g.add(buttress);
      }

      const crystalCap = new THREE.Mesh(gSpireCapGeo, this.gSpireGlowMat);
      crystalCap.position.y = height * 0.56 + 3.6;
      crystalCap.scale.set(0.75, 1.55, 0.75);
      g.add(crystalCap);

      g.rotation.z = (hash01(i, 5, 1013, 17) - 0.5) * 0.15;
      this.glacialSpireRoot.add(g);

      this.glacialSpires.push({
        group: g,
        crystalCap,
        angle,
        radius,
        baseY: -10 + hash01(i, 6, 1019, 19) * 24,
        bobAmp: 1.5 + hash01(i, 7, 1021, 23) * 2.4,
        bobFreq: 0.44 + hash01(i, 8, 1031, 29) * 0.44,
        orbitSpeed: (i % 2 === 0 ? 1 : -1) * (0.011 + hash01(i, 9, 1033, 31) * 0.014),
        spinSpeed: (i % 2 === 0 ? 1 : -1) * (0.24 + hash01(i, 10, 1039, 37) * 0.34),
        phase: hash01(i, 11, 1049, 41) * Math.PI * 2,
        riseDelay: hash01(i, 12, 1051, 43) * 0.58,
      });
    }
    this.glacialRoot.add(this.glacialSpireRoot);

    // ---- 4D. 64 Swirling Frost-Diamond Sky Shards ----
    const gShardGeo = trackGeo(new THREE.OctahedronGeometry(0.56, 0));
    this.glacialShardMesh = new THREE.InstancedMesh(gShardGeo, this.gShardMat, GLACIAL_SHARD_COUNT);
    this.glacialShardMesh.frustumCulled = false;
    const gc = new THREE.Color();
    for (let i = 0; i < GLACIAL_SHARD_COUNT; i++) {
      const tintPick = hash01(i, 1, 1061, 7);
      if (tintPick < 0.38) setClampedRGB(gc, 0.38, 1.46, 1.76, DOMAIN_MAX_HDR);
      else if (tintPick < 0.74) setClampedRGB(gc, 0.24, 1.28, 1.70, DOMAIN_MAX_HDR);
      else setClampedRGB(gc, 0.58, 1.58, 1.78, DOMAIN_MAX_HDR);
      this.glacialShardMesh.setColorAt(i, gc);
      this.glacialShards.push({
        angle: hash01(i, 2, 1063, 11) * Math.PI * 2,
        radius: 18 + hash01(i, 3, 1069, 13) * 80,
        yOff: hash01(i, 4, 1087, 17) * 96,
        riseSpeed: 3.2 + hash01(i, 5, 1091, 19) * 6.4,
        orbitSpeed: (hash01(i, 6, 1093, 23) - 0.5) * 0.34,
        scale: 0.55 + hash01(i, 7, 1097, 29) * 1.05,
        spinSpeed: 1.4 + hash01(i, 8, 1103, 31) * 2.6,
        phase: hash01(i, 9, 1109, 37) * Math.PI * 2,
      });
    }
    if (this.glacialShardMesh.instanceColor) this.glacialShardMesh.instanceColor.needsUpdate = true;
    this.glacialRoot.add(this.glacialShardMesh);

    this.glacialRoot.visible = false;
    this.root.add(this.glacialRoot);

    // =========================================================================
    // DOMAIN 5: THE ASTRAL SINGULARITY — KĀLA-NĀŚA (VOID-RIFT SOVEREIGN)
    //           (Sculpted Obsidian-Violet Void-Rift Sovereign w/ Nested Counter-Rotating
    //           Event-Horizon Rings + 30-unit Twin-Crescent Void-Rift Halberd/Odachi
    //           splitting a Giant Floating Dark-Core Event-Horizon Eclipse Ring overhead
    //           + 16 Rising Faceted Singularity Monoliths + 68 Swirling Astral Void Shards)
    // =========================================================================
    this.voidRoot.name = 'voidRoot';
    this.voidEclipseGroup.name = 'voidEclipseGroup';
    this.voidEclipseHalfL.name = 'voidEclipseHalfL';
    this.voidEclipseHalfR.name = 'voidEclipseHalfR';
    this.voidSovereignGroup.name = 'voidSovereignGroup';
    this.voidWeaponGroup.name = 'voidWeaponGroup';
    this.voidMonolithRoot.name = 'voidMonolithRoot';
    this.voidSovHaloOuter.name = 'voidHaloOuter';
    this.voidSovHaloInner.name = 'voidHaloInner';

    // Dark-core pitch obsidian black-hole material (non-additive so dark core stays crisp against sky)
    this.vBlackCoreMat = trackMat(new THREE.MeshBasicMaterial({ toneMapped: false, transparent: true, opacity: 0.99 }));
    this.vBlackCoreMat.color.setRGB(0.012, 0.005, 0.028);

    // Clamped HDR crimson-violet singularity materials (ALL strictly <= 1.80, NormalBlending only)
    this.vEclipseRingMat = trackMat(new THREE.MeshBasicMaterial({
      toneMapped: false, transparent: true, opacity: 0.95, side: THREE.DoubleSide,
    }));
    setClampedRGB(this.vEclipseRingMat.color, 1.68, 0.24, 1.34, DOMAIN_MAX_HDR);

    this.vEclipseInnerMat = trackMat(new THREE.MeshBasicMaterial({
      toneMapped: false, transparent: true, opacity: 0.92, side: THREE.DoubleSide,
    }));
    setClampedRGB(this.vEclipseInnerMat.color, 1.18, 0.18, 1.76, DOMAIN_MAX_HDR);

    this.vOrbitOuterMat = trackMat(new THREE.MeshBasicMaterial({
      toneMapped: false, transparent: true, opacity: 0.88, side: THREE.DoubleSide,
    }));
    setClampedRGB(this.vOrbitOuterMat.color, 1.08, 0.22, 1.72, DOMAIN_MAX_HDR);

    this.vOrbitInnerMat = trackMat(new THREE.MeshBasicMaterial({
      toneMapped: false, transparent: true, opacity: 0.86, side: THREE.DoubleSide,
    }));
    setClampedRGB(this.vOrbitInnerMat.color, 1.64, 0.26, 1.12, DOMAIN_MAX_HDR);

    this.vAccretionMat = trackMat(new THREE.MeshBasicMaterial({
      vertexColors: true, toneMapped: false, transparent: true, opacity: 0.72, side: THREE.DoubleSide, depthWrite: false,
    }));
    setClampedRGB(this.vAccretionMat.color, 1.56, 0.28, 1.70, DOMAIN_MAX_HDR);

    this.vRiftBeamMat = trackMat(new THREE.MeshBasicMaterial({
      vertexColors: true, toneMapped: false, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false,
    }));
    setClampedRGB(this.vRiftBeamMat.color, 1.34, 0.20, 1.74, DOMAIN_MAX_HDR);

    this.vRiftCoreMat = trackMat(new THREE.MeshBasicMaterial({
      vertexColors: true, toneMapped: false, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false,
    }));
    setClampedRGB(this.vRiftCoreMat.color, 1.78, 0.36, 1.40, DOMAIN_MAX_HDR);

    // Exposed Dark-Core Starry Cosmos Sky-Rift Shader (clamped <= 1.80, zero whiteout)
    this.vCosmosGashMat = trackMat(new THREE.ShaderMaterial({
      vertexShader: COSMOS_RIFT_VERT,
      fragmentShader: COSMOS_RIFT_FRAG,
      uniforms: {
        uTime: { value: 0 },
        uOpacity: { value: 0 },
      },
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      toneMapped: false,
    }));

    this.vCyanFractureMat = trackMat(new THREE.MeshBasicMaterial({
      vertexColors: true, toneMapped: false, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false,
    }));
    setClampedRGB(this.vCyanFractureMat.color, 0.64, 1.44, 1.78, DOMAIN_MAX_HDR);

    this.vShockAMat = trackMat(new THREE.MeshBasicMaterial({
      toneMapped: false, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false,
    }));
    setClampedRGB(this.vShockAMat.color, 1.76, 0.28, 1.34, DOMAIN_MAX_HDR);

    this.vShockBMat = trackMat(new THREE.MeshBasicMaterial({
      toneMapped: false, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false,
    }));
    setClampedRGB(this.vShockBMat.color, 1.10, 0.20, 1.76, DOMAIN_MAX_HDR);

    this.vFractureMat = trackMat(new THREE.MeshBasicMaterial({
      vertexColors: true, toneMapped: false, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false,
    }));
    setClampedRGB(this.vFractureMat.color, 1.74, 0.30, 1.60, DOMAIN_MAX_HDR);

    this.vArmorMat = trackMat(new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, transparent: true, opacity: 0.98 }));
    this.vTrimMat = trackMat(new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, transparent: true, opacity: 0.98 }));
    this.vCloakMat = trackMat(new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, transparent: true, opacity: 0.94, side: THREE.DoubleSide }));

    this.vVisorMat = trackMat(new THREE.MeshBasicMaterial({ toneMapped: false, transparent: true, opacity: 1, side: THREE.DoubleSide }));
    setClampedRGB(this.vVisorMat.color, 1.72, 0.26, 1.38, DOMAIN_MAX_HDR);

    this.vHaloMat = trackMat(new THREE.MeshBasicMaterial({
      toneMapped: false, transparent: true, opacity: 0.92, side: THREE.DoubleSide,
    }));
    setClampedRGB(this.vHaloMat.color, 1.44, 0.22, 1.74, DOMAIN_MAX_HDR);

    this.vWeaponShaftMat = trackMat(new THREE.MeshBasicMaterial({ toneMapped: false, transparent: true, opacity: 1 }));
    this.vWeaponShaftMat.color.setRGB(0.036, 0.018, 0.088);

    this.vWeaponBladeMat = trackMat(new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, transparent: true, opacity: 1, side: THREE.DoubleSide }));
    this.vWeaponEdgeMat = trackMat(new THREE.MeshBasicMaterial({
      vertexColors: true, toneMapped: false, transparent: true, opacity: 1, side: THREE.DoubleSide,
    }));
    setClampedRGB(this.vWeaponEdgeMat.color, 1.72, 0.28, 1.50, DOMAIN_MAX_HDR);

    this.vWeaponTrimMat = trackMat(new THREE.MeshBasicMaterial({ toneMapped: false, transparent: true, opacity: 1 }));
    this.vWeaponTrimMat.color.setRGB(0.56, 0.38, 0.78);

    this.vGlintMat = trackMat(new THREE.MeshBasicMaterial({
      vertexColors: true, toneMapped: false, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false,
    }));
    setClampedRGB(this.vGlintMat.color, 1.78, 0.38, 1.56, DOMAIN_MAX_HDR);

    this.vCleaveArcMat = trackMat(new THREE.MeshBasicMaterial({
      vertexColors: true, toneMapped: false, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false,
    }));
    setClampedRGB(this.vCleaveArcMat.color, 1.72, 0.28, 1.50, DOMAIN_MAX_HDR);

    this.vMonolithMat = trackMat(new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, transparent: true, opacity: 0.95 }));
    this.vMonolithGlowMat = trackMat(new THREE.MeshBasicMaterial({
      toneMapped: false, transparent: true, opacity: 0.90, side: THREE.DoubleSide,
    }));
    setClampedRGB(this.vMonolithGlowMat.color, 1.50, 0.22, 1.70, DOMAIN_MAX_HDR);

    this.vShardMat = trackMat(new THREE.MeshBasicMaterial({
      toneMapped: false, transparent: true, opacity: 0.92,
    }));
    this.vShardMat.color.setRGB(1, 1, 1);

    // ---- 5A. Giant Floating Dark-Core Event-Horizon Eclipse Ring Overhead (Splits in Two at t = 2.25s!) ----
    this.voidEclipseGroup.position.set(
      0,
      Math.sin(VOID_ECLIPSE_ELEV) * VOID_ECLIPSE_DIST,
      -Math.cos(VOID_ECLIPSE_ELEV) * VOID_ECLIPSE_DIST,
    );
    this.voidEclipseGroup.rotation.set(VOID_ECLIPSE_ELEV, 0, 0, 'XYZ');

    // Pitch-black singularity event-horizon dark core sphere
    const vCoreGeo = trackGeo(new THREE.SphereGeometry(VOID_ECLIPSE_R * 0.64, 24, 18));
    this.voidBlackCore = new THREE.Mesh(vCoreGeo, this.vBlackCoreMat);
    this.voidEclipseGroup.add(this.voidBlackCore);

    // Two separable Event-Horizon Eclipse Semi-Rings that cleave cleanly apart at t = 2.25s!
    const vHalfRingOuterGeo = trackGeo(new THREE.TorusGeometry(VOID_ECLIPSE_R * 0.98, 2.65, 8, 32, Math.PI));
    const vHalfRingDarkGeo = trackGeo(new THREE.TorusGeometry(VOID_ECLIPSE_R * 0.86, 3.25, 8, 32, Math.PI));
    const vHalfRingInnerGeo = trackGeo(new THREE.TorusGeometry(VOID_ECLIPSE_R * 0.72, 1.25, 6, 32, Math.PI));
    const vHalfSpikeGeo = trackGeo(new THREE.ConeGeometry(2.4, 13.5, 5));

    // Left half spans [PI/2 .. 3*PI/2], Right half spans [-PI/2 .. PI/2]
    const buildEclipseHalf = (halfGrp: THREE.Group, startAngle: number): void => {
      const darkRim = new THREE.Mesh(vHalfRingDarkGeo, this.vBlackCoreMat);
      darkRim.rotation.z = startAngle;
      const outerRim = new THREE.Mesh(vHalfRingOuterGeo, this.vEclipseRingMat);
      outerRim.rotation.z = startAngle;
      const innerRim = new THREE.Mesh(vHalfRingInnerGeo, this.vEclipseInnerMat);
      innerRim.rotation.z = startAngle;
      halfGrp.add(darkRim, outerRim, innerRim);

      for (let i = 0; i < 6; i++) {
        const a = startAngle + ((i + 0.5) / 6) * Math.PI;
        const sp = new THREE.Mesh(vHalfSpikeGeo, i % 2 === 0 ? this.vEclipseRingMat : this.vEclipseInnerMat);
        const rSp = VOID_ECLIPSE_R * 1.04 + (i % 2 === 0 ? 5.6 : 3.2);
        sp.position.set(Math.cos(a) * rSp, Math.sin(a) * rSp, 0);
        sp.rotation.z = a - Math.PI * 0.5;
        halfGrp.add(sp);
      }
    };
    buildEclipseHalf(this.voidEclipseHalfL, Math.PI * 0.5);
    buildEclipseHalf(this.voidEclipseHalfR, -Math.PI * 0.5);

    // Jagged radiant sky-tear lips attached to the separating left & right halves
    const vLipLGeo = trackGeo(buildSkyRiftLipGeo(-1, 186, 12.5));
    const vLipRGeo = trackGeo(buildSkyRiftLipGeo(1, 186, 12.5));
    const vLipL = new THREE.Mesh(vLipLGeo, this.vRiftCoreMat);
    vLipL.rotation.z = -0.24;
    const vLipR = new THREE.Mesh(vLipRGeo, this.vCyanFractureMat);
    vLipR.rotation.z = -0.24;
    this.voidEclipseHalfL.add(vLipL);
    this.voidEclipseHalfR.add(vLipR);
    this.voidEclipseGroup.add(this.voidEclipseHalfL, this.voidEclipseHalfR);

    // Towering Exposed Dark-Core Starry Cosmos Sky-Rift Gash torn open overhead at t = 2.25s!
    const vCosmosGashGeo = trackGeo(buildSkyRiftGashGeo(68, 192));
    this.voidCosmosGash = new THREE.Mesh(vCosmosGashGeo, this.vCosmosGashMat);
    this.voidCosmosGash.name = 'voidCosmosGash';
    this.voidCosmosGash.position.z = 3;
    this.voidCosmosGash.rotation.z = -0.24;
    this.voidCosmosGash.visible = false;
    this.voidEclipseGroup.add(this.voidCosmosGash);

    // Blazing Astral Singularity Rift Tear framing the exposed starry cosmos gash
    const vRiftBeamGeo = trackGeo(buildRiftSpindleGeo(26, 178));
    const vRiftCoreGeo = trackGeo(buildRiftSpindleGeo(10.5, 162));
    this.voidRiftBeam = new THREE.Mesh(vRiftBeamGeo, this.vRiftBeamMat);
    this.voidRiftBeam.position.z = 5;
    this.voidRiftBeam.rotation.z = -0.24;
    this.voidRiftBeam.visible = false;
    this.voidRiftCore = new THREE.Mesh(vRiftCoreGeo, this.vCyanFractureMat);
    this.voidRiftCore.position.z = 7;
    this.voidRiftCore.rotation.z = -0.24;
    this.voidRiftCore.visible = false;
    this.voidEclipseGroup.add(this.voidRiftBeam, this.voidRiftCore);

    // Counter-rotating Outer & Inner Astral Singularity Astrolabe Rings with octahedral nodes
    const vOrbitOutGeo = trackGeo(new THREE.TorusGeometry(VOID_ECLIPSE_R * 1.50, 1.05, 6, 56));
    const vOrbitInGeo = trackGeo(new THREE.TorusGeometry(VOID_ECLIPSE_R * 1.24, 0.82, 6, 48));
    const vOrbitNodeGeo = trackGeo(new THREE.OctahedronGeometry(2.9, 0));

    this.voidOrbitRingOuter.add(new THREE.Mesh(vOrbitOutGeo, this.vOrbitOuterMat));
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const nd = new THREE.Mesh(vOrbitNodeGeo, i % 2 === 0 ? this.vEclipseRingMat : this.vOrbitOuterMat);
      nd.position.set(Math.cos(a) * VOID_ECLIPSE_R * 1.50, Math.sin(a) * VOID_ECLIPSE_R * 1.50, 0);
      nd.scale.set(0.75, 1.48, 0.75);
      nd.rotation.z = a + Math.PI * 0.5;
      this.voidOrbitRingOuter.add(nd);
    }
    this.voidOrbitRingInner.add(new THREE.Mesh(vOrbitInGeo, this.vOrbitInnerMat));
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const nd = new THREE.Mesh(vOrbitNodeGeo, this.vEclipseInnerMat);
      nd.position.set(Math.cos(a) * VOID_ECLIPSE_R * 1.24, Math.sin(a) * VOID_ECLIPSE_R * 1.24, 0);
      nd.scale.setScalar(0.68);
      nd.rotation.z = a;
      this.voidOrbitRingInner.add(nd);
    }
    this.voidEclipseGroup.add(this.voidOrbitRingOuter, this.voidOrbitRingInner);

    // Undulating Dual-Layer Crimson-Violet Gravitational Lensing Accretion Halo
    const vAccOutGeo = trackGeo(buildVoidAccretionRibbonGeo(VOID_ECLIPSE_R * 1.66, 26, 6, 64));
    const vAccInGeo = trackGeo(buildVoidAccretionRibbonGeo(VOID_ECLIPSE_R * 1.14, 18, 5, 48));
    this.voidAccretionOuter = new THREE.Mesh(vAccOutGeo, this.vAccretionMat);
    this.voidAccretionOuter.position.z = -14;
    this.voidAccretionInner = new THREE.Mesh(vAccInGeo, this.vAccretionMat);
    this.voidAccretionInner.position.z = -8;
    this.voidEclipseGroup.add(this.voidAccretionOuter, this.voidAccretionInner);

    // Sky-splitting Singularity Shockwave Rings & 6 Dimensional Void-Rift Fracture Rays at t = 2.25s
    const vShockAGeo = trackGeo(new THREE.RingGeometry(0.84, 1.0, 56));
    const vShockBGeo = trackGeo(new THREE.RingGeometry(0.88, 1.0, 56));
    this.voidShockA = new THREE.Mesh(vShockAGeo, this.vShockAMat);
    this.voidShockA.position.z = 16;
    this.voidShockA.visible = false;
    this.voidShockB = new THREE.Mesh(vShockBGeo, this.vShockBMat);
    this.voidShockB.position.z = 12;
    this.voidShockB.rotation.set(0.28, -0.24, 0);
    this.voidShockB.visible = false;

    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + 0.22;
      const fracGeo = trackGeo(buildJaggedBoltGeo(132, 2.9, 6.6, 12, 1117 + i * 31));
      const ray = new THREE.Mesh(fracGeo, i % 2 === 0 ? this.vFractureMat : this.vCyanFractureMat);
      ray.position.set(Math.cos(a) * 50, Math.sin(a) * 50, 14);
      ray.rotation.z = a - Math.PI * 0.5;
      this.voidFractureGroup.add(ray);
    }
    this.voidFractureGroup.visible = false;
    this.voidEclipseGroup.add(this.voidShockA, this.voidShockB, this.voidFractureGroup);

    // ---- 5B. Colossal Sculpted Nightlord Silhouette (Kāla-Nāśa) + 30-unit Chipped Rune Night-Greatsword ----
    this.voidCutsceneRoot.position.set(
      0,
      Math.sin(VOID_SOVEREIGN_ELEV) * VOID_SOVEREIGN_DIST,
      -Math.cos(VOID_SOVEREIGN_ELEV) * VOID_SOVEREIGN_DIST,
    );
    this.voidCutsceneRoot.rotation.set(VOID_SOVEREIGN_ELEV * 0.72, 0, 0, 'XYZ');

    // Tarnished blackened-silver / charcoal-obsidian Nightlord gothic plate palette
    const vBase: RGB = [0.044, 0.046, 0.064];
    const vDark: RGB = [0.020, 0.022, 0.036];
    const vTrim: RGB = [0.46, 0.48, 0.58];
    const vRim: RGB = [0.48, 0.62, 0.90];
    const vTrimRim: RGB = [0.76, 0.44, 0.96];
    const vCloakBase: RGB = [0.020, 0.018, 0.042];
    const vCloakTrim: RGB = [0.64, 0.44, 0.94];

    this.voidSkel = createBossSkeleton(VOID_SIL_PROPS);
    this.voidSkel.rig.name = 'voidSkelRig';
    const voidRigMount = new THREE.Group();
    voidRigMount.position.set(0, -11.4, 0);
    voidRigMount.scale.setScalar(7.2);
    voidRigMount.add(this.voidSkel.rig);

    // Sculpted pelvis, celestial belt & layered armored hip tassets
    const vPelvisGeo = trackGeo(buildLoftedArmorGeo(
      [
        { y: -0.15, rx: 0.19, rz: 0.16, frontCrest: 0.05 },
        { y: -0.04, rx: 0.29, rz: 0.23, frontCrest: 0.08, backCrest: 0.04 },
        { y: 0.07, rx: 0.35, rz: 0.26, frontCrest: 0.09, sideFlare: 0.16 },
        { y: 0.15, rx: 0.30, rz: 0.23, frontCrest: 0.05 },
      ],
      8, vDark, vRim,
    ));
    const vBeltGeo = trackGeo(buildLoftedArmorGeo(
      [
        { y: 0.02, rx: 0.37, rz: 0.28, frontCrest: 0.10, sideFlare: 0.16 },
        { y: 0.09, rx: 0.39, rz: 0.29, frontCrest: 0.13, sideFlare: 0.18 },
        { y: 0.15, rx: 0.34, rz: 0.25, frontCrest: 0.07 },
      ],
      8, vTrim, vTrimRim, { metallicSpec: 0.40 },
    ));
    this.voidSkel.pelvis.add(
      new THREE.Mesh(vPelvisGeo, this.vArmorMat),
      new THREE.Mesh(vBeltGeo, this.vTrimMat),
    );

    const vTassetGeo = trackGeo(buildCurvedPlateGeo(0.48, 0.76, 0.16, 0.048, vBase, vRim, {
      taperBot: 0.48, flareOut: 0.28, notchBot: 0.18,
    }));
    for (const sign of [1, -1] as const) {
      const holder = new THREE.Group();
      holder.rotation.y = sign * Math.PI * 0.5;
      holder.add(new THREE.Mesh(vTassetGeo, this.vArmorMat));
      (sign > 0 ? this.voidSkel.tassetL : this.voidSkel.tassetR).add(holder);
    }
    const vFrontTabardGeo = trackGeo(buildClothSegmentGeo(0.30, 0.40, 0.90, vCloakBase, vCloakTrim, {
      tattered: true, pleatDepth: 0.038, hemGlow: true,
    }));
    const vFrontTabard = new THREE.Mesh(vFrontTabardGeo, this.vCloakMat);
    vFrontTabard.position.set(0, -0.02, 0.05);
    this.voidSkel.tassetFront.add(vFrontTabard);

    // Waist & V-tapered obsidian-violet celestial cuirass + dark-core sternum singularity
    const vWaistGeo = trackGeo(buildLoftedArmorGeo(
      [
        { y: -0.02, rx: 0.28, rz: 0.22, frontCrest: 0.05, backCrest: 0.04 },
        { y: 0.14, rx: 0.25, rz: 0.20, frontCrest: 0.06, backCrest: 0.05 },
        { y: 0.28, rx: 0.30, rz: 0.23, frontCrest: 0.08, backCrest: 0.06 },
        { y: 0.42, rx: 0.36, rz: 0.26, frontCrest: 0.09, backCrest: 0.06 },
      ],
      8, vDark, vRim,
    ));
    this.voidSkel.spine.add(new THREE.Mesh(vWaistGeo, this.vArmorMat));

    const vChestGeo = trackGeo(buildLoftedArmorGeo(
      [
        { y: -0.04, rx: 0.34, rz: 0.25, frontCrest: 0.08, backCrest: 0.06 },
        { y: 0.18, rx: 0.46, rz: 0.30, zOff: 0.02, frontCrest: 0.13, backCrest: 0.08, sideFlare: 0.14 },
        { y: 0.44, rx: 0.61, rz: 0.34, zOff: 0.04, frontCrest: 0.16, backCrest: 0.10, sideFlare: 0.22 },
        { y: 0.66, rx: 0.64, rz: 0.32, zOff: 0.02, frontCrest: 0.13, backCrest: 0.09, sideFlare: 0.24 },
        { y: 0.82, rx: 0.36, rz: 0.24, zOff: 0.0 },
      ],
      8, vBase, vRim, { aoStrength: 0.24, metallicSpec: 0.36 },
    ));
    const vGorgetGeo = trackGeo(buildCurvedPlateGeo(0.60, 0.30, 0.20, 0.048, vTrim, vTrimRim, {
      taperBot: 0.70, flareOut: 0.18, notchBot: 0.10,
    }));
    const vGorget = new THREE.Mesh(vGorgetGeo, this.vTrimMat);
    vGorget.position.set(0, 0.84, 0.16);
    vGorget.rotation.x = -0.24;
    const vChestBlack = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.14, 12, 10)), this.vBlackCoreMat);
    vChestBlack.position.set(0, 0.49, 0.43);
    const vChestRing = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.22, 0.032, 6, 20)), this.vVisorMat);
    vChestRing.position.set(0, 0.49, 0.44);
    this.voidSkel.chest.add(new THREE.Mesh(vChestGeo, this.vArmorMat), vGorget, vChestBlack, vChestRing);

    // Layered Crescent Pauldrons + Counter-Rotating Floating Shoulder Event-Horizon Rings
    const vPaulGeo = trackGeo(buildCurvedPlateGeo(0.66, 0.54, 0.25, 0.054, vBase, vRim, {
      taperBot: 0.60, flareOut: 0.34, notchBot: 0.14,
    }));
    const vPaulTrimGeo = trackGeo(buildCurvedPlateGeo(0.70, 0.25, 0.27, 0.050, vTrim, vTrimRim, {
      taperBot: 0.82, flareOut: 0.24, notchBot: 0.08,
    }));
    const vPaulHornGeo = trackGeo(buildCurvedHornGeo(0.66, 0.078, 0.28, 0.15, -0.09, 7, 5, vTrim, vTrimRim));
    const vShRingGeo = trackGeo(new THREE.TorusGeometry(0.38, 0.032, 6, 22));
    for (const sign of [1, -1] as const) {
      const pGrp = sign > 0 ? this.voidSkel.pauldronL : this.voidSkel.pauldronR;
      const shRing = sign > 0 ? this.voidSovRingL : this.voidSovRingR;
      const shell = new THREE.Group();
      shell.rotation.y = sign * Math.PI * 0.5;
      shell.add(new THREE.Mesh(vPaulGeo, this.vArmorMat));
      const trim = new THREE.Mesh(vPaulTrimGeo, this.vTrimMat);
      trim.position.set(0, 0.04, 0.02);
      shell.add(trim);
      pGrp.add(shell);
      const horn = new THREE.Mesh(vPaulHornGeo, this.vTrimMat);
      horn.position.set(sign * 0.22, 0.10, 0);
      horn.scale.x = sign;
      pGrp.add(horn);

      shRing.position.set(sign * 0.34, 0.36, -0.02);
      shRing.rotation.set(Math.PI * 0.38, sign * 0.40, 0);
      shRing.add(new THREE.Mesh(vShRingGeo, this.vHaloMat));
      pGrp.add(shRing);
    }

    // Deep Sculpted Gothic Cowl/Hood, Hollow Faceplate w/ Two Astral Eye-Slits & Crooked Shattered Crown
    const vHelmGeo = trackGeo(buildLoftedArmorGeo(
      [
        { y: -0.06, rx: 0.25, rz: 0.26, zOff: -0.04, backCrest: 0.12 },
        { y: 0.14, rx: 0.29, rz: 0.31, zOff: -0.02, frontCrest: 0.05, backCrest: 0.18, sideFlare: 0.10 },
        { y: 0.34, rx: 0.31, rz: 0.34, zOff: -0.01, frontCrest: 0.10, backCrest: 0.22, sideFlare: 0.12 },
        { y: 0.54, rx: 0.22, rz: 0.28, zOff: -0.06, frontCrest: 0.08, backCrest: 0.24 },
        { y: 0.70, rx: 0.07, rz: 0.14, zOff: -0.14, backCrest: 0.18 },
      ],
      8, vDark, vRim, { aoStrength: 0.24, metallicSpec: 0.20 },
    ));
    const vHollowFace = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.18, 10, 8)), this.vBlackCoreMat);
    vHollowFace.position.set(0, 0.24, 0.18);
    const vEyeSlitGeo = trackGeo(new THREE.OctahedronGeometry(0.045, 0));
    const vEyeL = new THREE.Mesh(vEyeSlitGeo, this.vVisorMat);
    vEyeL.position.set(0.085, 0.26, 0.35);
    vEyeL.scale.set(1.75, 0.42, 0.45);
    const vEyeR = new THREE.Mesh(vEyeSlitGeo, this.vVisorMat);
    vEyeR.position.set(-0.085, 0.26, 0.35);
    vEyeR.scale.set(1.75, 0.42, 0.45);

    const vCrownGrp = new THREE.Group();
    vCrownGrp.position.set(0.01, 0.50, 0.04);
    vCrownGrp.rotation.set(0.08, 0.04, -0.16); // crooked shattered silver-obsidian crown
    const vCrownSpireGeo = trackGeo(buildCurvedHornGeo(0.92, 0.072, 0.0, 0.12, -0.10, 7, 5, vTrim, vTrimRim));
    const vHornGeo = trackGeo(buildCurvedHornGeo(0.86, 0.068, 0.34, 0.18, -0.14, 8, 5, vTrim, vTrimRim));
    const vCrownSpire = new THREE.Mesh(vCrownSpireGeo, this.vTrimMat);
    vCrownSpire.position.set(0, 0.02, 0.14);
    const vHornL = new THREE.Mesh(vHornGeo, this.vTrimMat);
    vHornL.position.set(0.20, 0.0, 0.08);
    const vHornR = new THREE.Mesh(vHornGeo, this.vTrimMat);
    vHornR.position.set(-0.20, 0.0, 0.08);
    vHornR.scale.x = -1;
    vCrownGrp.add(vCrownSpire, vHornL, vHornR);
    this.voidSkel.head.add(new THREE.Mesh(vHelmGeo, this.vArmorMat), vHollowFace, vEyeL, vEyeR, vCrownGrp);

    // Articulated Third Gaunt Skeletal-Armored Arm emerging beneath the left mantle holding a Fractured Night-Tear Orb!
    this.voidThirdArm.name = 'voidThirdArm';
    this.voidThirdArm.position.set(0.48, 0.44, -0.04);
    const v3rdLimbGeo = trackGeo(buildLoftedArmorGeo([
      { y: -1.06, rx: 0.056, rz: 0.062 },
      { y: -0.54, rx: 0.078, rz: 0.084, frontCrest: 0.024 },
      { y: 0.02, rx: 0.092, rz: 0.098 },
    ], 7, vDark, vRim));
    const v3rdOrbCore = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.20, 12, 10)), this.vBlackCoreMat);
    v3rdOrbCore.position.set(0, -1.24, 0.14);
    const v3rdOrbRing = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.32, 0.026, 6, 22)), this.vHaloMat);
    v3rdOrbRing.position.set(0, -1.24, 0.14);
    this.voidThirdArm.add(new THREE.Mesh(v3rdLimbGeo, this.vArmorMat), v3rdOrbCore, v3rdOrbRing);
    this.voidSkel.chest.add(this.voidThirdArm);

    // Nested Counter-Rotating Dorsal Event-Horizon Halo Rings mounted on voidSkel.backMount
    const vSovDisc = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.62, 14, 12)), this.vBlackCoreMat);
    vSovDisc.position.set(0, 0.22, -0.24);
    vSovDisc.scale.set(1.0, 1.0, 0.30);
    const vSovOuterSegGeo = trackGeo(new THREE.TorusGeometry(1.94, 0.072, 6, 12, (Math.PI * 2) / 8 - 0.18));
    for (let i = 0; i < 8; i++) {
      const seg = new THREE.Mesh(vSovOuterSegGeo, this.vHaloMat);
      seg.rotation.z = (i / 8) * Math.PI * 2 + 0.09;
      this.voidSovHaloOuter.add(seg);
    }
    this.voidSovHaloOuter.position.set(0, 0.22, -0.24);
    const vSovInnerGeo = trackGeo(new THREE.TorusGeometry(1.34, 0.056, 6, 32));
    this.voidSovHaloInner.add(new THREE.Mesh(vSovInnerGeo, this.vVisorMat));
    this.voidSovHaloInner.position.set(0, 0.22, -0.20);
    this.voidSovHaloInner.rotation.set(0.26, -0.22, 0);
    this.voidSkel.backMount.add(vSovDisc, this.voidSovHaloOuter, this.voidSovHaloInner);

    // 3-segment velocity-whipped tattered void-silk cape
    const vCape1Geo = trackGeo(buildClothSegmentGeo(1.34, 1.76, VOID_SIL_PROPS.capeSegLen, vCloakBase, vCloakTrim, {
      tattered: false, pleatDepth: 0.068, hemGlow: false,
    }));
    const vCape2Geo = trackGeo(buildClothSegmentGeo(1.74, 2.28, VOID_SIL_PROPS.capeSegLen, vCloakBase, vCloakTrim, {
      tattered: true, pleatDepth: 0.084, hemGlow: false,
    }));
    const vCape3Geo = trackGeo(buildClothSegmentGeo(2.24, 2.94, VOID_SIL_PROPS.capeSegLen * 1.18, vCloakBase, vCloakTrim, {
      tattered: true, pleatDepth: 0.098, hemGlow: true,
    }));
    this.voidSkel.cape1.add(new THREE.Mesh(vCape1Geo, this.vCloakMat));
    this.voidSkel.cape2.add(new THREE.Mesh(vCape2Geo, this.vCloakMat));
    this.voidSkel.cape3.add(new THREE.Mesh(vCape3Geo, this.vCloakMat));

    populateCutsceneLimbs(
      this.voidSkel, trackGeo, this.vArmorMat, this.vTrimMat,
      vBase, vDark, vTrim, vRim, vTrimRim, 1.04,
    );

    this.voidSovereignGroup.add(voidRigMount);
    this.voidSovereignGroup.position.set(0, -9.2, -7.6);

    // Colossal 30-unit Chipped & Rune-Engraved Night-Greatsword (`voidWeaponGroup`)
    const vShaftGeo = trackGeo(new THREE.CylinderGeometry(0.42, 0.50, 7.6, 6));
    const vButtGeo = trackGeo(new THREE.ConeGeometry(0.88, 2.2, 6));
    const vBandGeo = trackGeo(new THREE.TorusGeometry(0.60, 0.12, 6, 14));
    const vCollarGeo = trackGeo(new THREE.OctahedronGeometry(1.70, 0));
    const vWeaponRingGeo = trackGeo(new THREE.TorusGeometry(3.0, 0.26, 6, 28));
    const vPrimaryOdachiGeo = trackGeo(buildVoidCutsceneOdachiGeo(21.5, 0, 3.6, 0.62));
    const vPrimaryEdgeGeo = trackGeo(buildVoidCutsceneEdgeGeo(21.5, 0, 3.6));
    const vQuillonGeo = trackGeo(buildCurvedHornGeo(5.8, 0.66, 2.8, 1.0, 0, 7, 5, vTrim, vTrimRim));

    const vShaft = new THREE.Mesh(vShaftGeo, this.vWeaponShaftMat);
    vShaft.position.set(0, -3.2, 0);
    this.voidWeaponGroup.add(vShaft);
    for (let i = 0; i < 4; i++) {
      const band = new THREE.Mesh(vBandGeo, this.vWeaponTrimMat);
      band.position.set(0, -6.4 + i * 2.1, 0);
      band.rotation.x = Math.PI * 0.5;
      this.voidWeaponGroup.add(band);
    }
    const vButt = new THREE.Mesh(vButtGeo, this.vWeaponTrimMat);
    vButt.position.set(0, -8.1, 0);
    vButt.rotation.x = Math.PI;
    const vCollar = new THREE.Mesh(vCollarGeo, this.vWeaponTrimMat);
    vCollar.position.set(0, 0.8, 0);
    const vWeaponCore = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(1.05, 12, 10)), this.vBlackCoreMat);
    vWeaponCore.position.set(0, 0.8, 0);
    this.voidWeaponRing = new THREE.Mesh(vWeaponRingGeo, this.vHaloMat);
    this.voidWeaponRing.position.set(0, 0.8, 0);

    const vPrimaryOdachi = new THREE.Mesh(vPrimaryOdachiGeo, this.vWeaponBladeMat);
    vPrimaryOdachi.position.set(0, 0.8, 0);
    const vPrimaryEdge = new THREE.Mesh(vPrimaryEdgeGeo, this.vWeaponEdgeMat);
    vPrimaryEdge.position.set(0, 0.8, 0);
    for (const qSign of [1, -1] as const) {
      const q = new THREE.Mesh(vQuillonGeo, this.vTrimMat);
      q.position.set(qSign * 0.8, 0.8, 0);
      q.scale.x = qSign;
      q.rotation.z = -qSign * 1.15;
      this.voidWeaponGroup.add(q);
    }

    const vGlintH = new THREE.Mesh(trackGeo(buildDiamondBeamGeo(30, 2.4)), this.vGlintMat);
    const vGlintV = new THREE.Mesh(trackGeo(buildDiamondBeamGeo(26, 2.1)), this.vGlintMat);
    vGlintV.rotation.z = Math.PI * 0.5;
    const vGlintCore = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(1.85, 0)), this.vGlintMat);
    this.voidGlintGroup.add(vGlintH, vGlintV, vGlintCore);
    this.voidGlintGroup.position.set(0, 1.4, 1.8);
    this.voidGlintGroup.visible = false;

    this.voidWeaponGroup.add(
      vButt, vCollar, vWeaponCore, this.voidWeaponRing,
      vPrimaryOdachi, vPrimaryEdge, this.voidGlintGroup,
    );
    this.voidWeaponPivot.position.set(4.4, -5.2, 2.8);
    this.voidWeaponPivot.add(this.voidWeaponGroup);

    const vArcGeo = trackGeo(buildCleaveBladeGeo(20, 32, Math.PI * 0.92, 28));
    this.voidCleaveArc = new THREE.Mesh(vArcGeo, this.vCleaveArcMat);
    this.voidCleaveArc.position.set(0, 4.5, 1.6);
    this.voidCleaveArc.rotation.z = -0.35;
    this.voidCleaveArc.visible = false;

    this.voidCutsceneRoot.add(this.voidSovereignGroup, this.voidWeaponPivot, this.voidCleaveArc);
    this.voidCutsceneRoot.visible = false;

    this.voidPivot.add(this.voidEclipseGroup, this.voidCutsceneRoot);
    this.voidRoot.add(this.voidPivot);

    // ---- 5C. 16 Rising Faceted Obsidian-Violet Singularity Monolith Pylons (ZERO BoxGeometry!) ----
    const vMonoRingGeo = trackGeo(new THREE.TorusGeometry(4.6, 0.30, 6, 20));
    const vMonoCapGeo = trackGeo(new THREE.OctahedronGeometry(2.8, 0));

    for (let i = 0; i < VOID_MONOLITH_COUNT; i++) {
      const g = new THREE.Group();
      const angle = (i / VOID_MONOLITH_COUNT) * Math.PI * 2 + (hash01(i, 1, 1123, 5) - 0.5) * 0.15;
      const radius = 92 + hash01(i, 2, 1129, 7) * 54;
      const height = 25 + hash01(i, 3, 1151, 11) * 28;
      const baseR = 3.1 + hash01(i, 4, 1153, 13) * 1.6;

      const monoGeo = trackGeo(buildVoidMonolithGeo(height, baseR, 1163 + i * 19));
      g.add(new THREE.Mesh(monoGeo, this.vMonolithMat));

      const haloRing = new THREE.Mesh(vMonoRingGeo, this.vMonolithGlowMat);
      haloRing.position.y = height * 0.16;
      haloRing.rotation.set(Math.PI * 0.42, 0.25, 0);
      haloRing.scale.setScalar(baseR / 3.5);
      g.add(haloRing);

      const cap = new THREE.Mesh(vMonoCapGeo, this.vMonolithGlowMat);
      cap.position.y = height * 0.58 + 3.6;
      cap.scale.set(0.76, 1.58, 0.76);
      g.add(cap);

      g.rotation.z = (hash01(i, 5, 1171, 17) - 0.5) * 0.16;
      this.voidMonolithRoot.add(g);

      this.voidMonoliths.push({
        group: g,
        cap,
        ring: haloRing,
        angle,
        radius,
        baseY: -10 + hash01(i, 6, 1181, 19) * 24,
        bobAmp: 1.6 + hash01(i, 7, 1187, 23) * 2.5,
        bobFreq: 0.44 + hash01(i, 8, 1193, 29) * 0.44,
        orbitSpeed: (i % 2 === 0 ? 1 : -1) * (0.011 + hash01(i, 9, 1201, 31) * 0.014),
        spinSpeed: (i % 2 === 0 ? 1 : -1) * (0.24 + hash01(i, 10, 1213, 37) * 0.34),
        phase: hash01(i, 11, 1217, 41) * Math.PI * 2,
        riseDelay: hash01(i, 12, 1223, 43) * 0.58,
      });
    }
    this.voidRoot.add(this.voidMonolithRoot);

    // ---- 5D. 68 Swirling Astral Void Shards (clamped <= 2.18) ----
    const vShardGeo = trackGeo(new THREE.OctahedronGeometry(0.56, 0));
    this.voidShardMesh = new THREE.InstancedMesh(vShardGeo, this.vShardMat, VOID_SHARD_COUNT);
    this.voidShardMesh.frustumCulled = false;
    const vc = new THREE.Color();
    for (let i = 0; i < VOID_SHARD_COUNT; i++) {
      const pick = hash01(i, 1, 1229, 7);
      if (pick < 0.36) setClampedRGB(vc, 1.68, 0.26, 1.36, DOMAIN_MAX_HDR); // crimson-violet fracture shard
      else if (pick < 0.70) setClampedRGB(vc, 0.64, 1.40, 1.76, DOMAIN_MAX_HDR); // pale moonlight-cyan sky shard
      else setClampedRGB(vc, 1.08, 0.24, 1.76, DOMAIN_MAX_HDR); // radiant astral-violet cosmos shard
      this.voidShardMesh.setColorAt(i, vc);
      this.voidShards.push({
        angle: hash01(i, 2, 1231, 11) * Math.PI * 2,
        radius: 18 + hash01(i, 3, 1237, 13) * 82,
        yOff: hash01(i, 4, 1249, 17) * 96,
        riseSpeed: 3.4 + hash01(i, 5, 1259, 19) * 6.6,
        orbitSpeed: (hash01(i, 6, 1277, 23) - 0.5) * 0.36,
        scale: 0.55 + hash01(i, 7, 1279, 29) * 1.08,
        spinSpeed: 1.4 + hash01(i, 8, 1283, 31) * 2.6,
        phase: hash01(i, 9, 1289, 37) * Math.PI * 2,
      });
    }
    if (this.voidShardMesh.instanceColor) this.voidShardMesh.instanceColor.needsUpdate = true;
    this.voidRoot.add(this.voidShardMesh);

    this.voidRoot.visible = false;
    this.root.add(this.voidRoot);

    this.root.traverse((obj) => { obj.frustumCulled = false; });
    this.scene.add(this.root);
  }

  /** Active bespoke domain ID: 1 = Sundered Moon, 2 = Tempest Eye, 3 = Solar Crucible, 4 = Glacial Abyssal Spire, 5 = The Astral Singularity. */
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
    const isGlacial = domainId === 4;
    const isVoid = domainId === 5;
    this.moonPivot.visible = domainId === 1;
    this.monolithRoot.visible = domainId === 1;
    this.emberMesh.visible = domainId === 1;
    this.tempestRoot.visible = isTempest;
    this.solarRoot.visible = isSolar;
    this.glacialRoot.visible = isGlacial;
    this.voidRoot.visible = isVoid;

    this.root.visible = true;
    audio?.play('moon_charge', 0.95, isVoid ? 0.78 : isGlacial ? 1.25 : isTempest ? 1.15 : isSolar ? 0.85 : 1);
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
      const isGlacial = this._domainId === 4;
      const isVoid = this._domainId === 5;
      const cutsceneDur = isTempest
        ? TEMPEST_CUTSCENE_DUR
        : isSolar
          ? SOLAR_CUTSCENE_DUR
          : isGlacial
            ? GLACIAL_CUTSCENE_DUR
            : isVoid
              ? VOID_CUTSCENE_DUR
              : CUTSCENE_DUR;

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
      } else if (isGlacial) {
        if (!this.cleavePlayed && t >= GLACIAL_IMPACT) {
          this.cleavePlayed = true;
          audio?.play('moon_cleave', 1.0, 1.28);
        }

        // Colossal 30-unit Glacial Halberd-Scythe overhead plunge/cleave (0..1 across 1.98s -> 2.52s)
        if (t < GLACIAL_CLEAVE_START) {
          this._swordProgress = 0;
        } else if (t < GLACIAL_CLEAVE_END) {
          const gu = clamp((t - GLACIAL_CLEAVE_START) / (GLACIAL_CLEAVE_END - GLACIAL_CLEAVE_START), 0, 1);
          this._swordProgress = 1 - Math.pow(1 - gu, 3.4);
        } else {
          this._swordProgress = 1;
        }

        const preFrost = smoothstep(0, 1.55, t) * 0.55 + smoothstep(1.55, GLACIAL_IMPACT, t) * 0.17;
        const postFrost = smoothstep(GLACIAL_IMPACT, 3.35, t) * 0.28;
        this.intensity = clamp(preFrost + postFrost, 0, 1);

        // Heavens shatter into the Frozen Crown Ring & Aurora Borealis Halo after impact (2.25s -> 4.45s)
        if (t >= GLACIAL_IMPACT) {
          const u = clamp((t - GLACIAL_IMPACT) / 2.20, 0, 1);
          this.splitAmt = 1 - Math.pow(1 - u, 3);
        } else {
          this.splitAmt = 0;
        }

        // Crisp glacial ice-cyan flash spike on impact (t = 2.25s)
        if (t >= GLACIAL_CLEAVE_START && t < GLACIAL_IMPACT) {
          this.flash = smoothstep(GLACIAL_CLEAVE_START, GLACIAL_IMPACT, t) * 0.34;
        } else if (t >= GLACIAL_IMPACT && t < 3.05) {
          this.flash = Math.exp(-(t - GLACIAL_IMPACT) * 5.9);
        } else {
          this.flash = 0;
        }

        // Smooth cinema letterbox bars (0..0.115 across 5.4s)
        if (t < 0.55) this.letterbox = 0.115 * smoothstep(0, 0.55, t);
        else if (t <= 4.55) this.letterbox = 0.115;
        else this.letterbox = 0.115 * (1 - smoothstep(4.55, GLACIAL_CUTSCENE_DUR, t));
      } else if (isVoid) {
        if (!this.cleavePlayed && t >= VOID_IMPACT) {
          this.cleavePlayed = true;
          audio?.play('moon_cleave', 1.0, 0.86);
        }

        // Colossal 30-unit Twin-Crescent Void-Rift Halberd/Odachi cleave (0..1 across 1.98s -> 2.52s)
        if (t < VOID_CLEAVE_START) {
          this._swordProgress = 0;
        } else if (t < VOID_CLEAVE_END) {
          const vu = clamp((t - VOID_CLEAVE_START) / (VOID_CLEAVE_END - VOID_CLEAVE_START), 0, 1);
          this._swordProgress = 1 - Math.pow(1 - vu, 3.4);
        } else {
          this._swordProgress = 1;
        }

        const preVoid = smoothstep(0, 1.55, t) * 0.55 + smoothstep(1.55, VOID_IMPACT, t) * 0.17;
        const postVoid = smoothstep(VOID_IMPACT, 3.35, t) * 0.28;
        this.intensity = clamp(preVoid + postVoid, 0, 1);

        // Giant dark-core Event-Horizon Eclipse Ring splits apart after cleave impact (2.25s -> 4.45s)
        if (t >= VOID_IMPACT) {
          const u = clamp((t - VOID_IMPACT) / 2.20, 0, 1);
          this.splitAmt = 1 - Math.pow(1 - u, 3);
        } else {
          this.splitAmt = 0;
        }

        // Crimson-violet singularity flash spike on impact (t = 2.25s)
        if (t >= VOID_CLEAVE_START && t < VOID_IMPACT) {
          this.flash = smoothstep(VOID_CLEAVE_START, VOID_IMPACT, t) * 0.34;
        } else if (t >= VOID_IMPACT && t < 3.05) {
          this.flash = Math.exp(-(t - VOID_IMPACT) * 5.8);
        } else {
          this.flash = 0;
        }

        // Smooth cinema letterbox bars (0..0.115 across 5.4s)
        if (t < 0.55) this.letterbox = 0.115 * smoothstep(0, 0.55, t);
        else if (t <= 4.55) this.letterbox = 0.115;
        else this.letterbox = 0.115 * (1 - smoothstep(4.55, VOID_CUTSCENE_DUR, t));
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
    } else if (this._domainId === 4) {
      this.updateGlacialVisuals(time, camPos);
    } else if (this._domainId === 5) {
      this.updateVoidVisuals(time, camPos);
    } else {
      this.updateVisuals(time, camPos);
    }
  }

  private updateVoidVisuals(time: number, camPos: { x: number; y: number; z: number }): void {
    this.root.visible = true;
    this.root.position.set(camPos.x, camPos.y, camPos.z);
    this.moonPivot.visible = false;
    this.monolithRoot.visible = false;
    this.emberMesh.visible = false;
    this.tempestRoot.visible = false;
    this.solarRoot.visible = false;
    this.glacialRoot.visible = false;
    this.voidRoot.visible = true;
    this.voidPivot.rotation.y = this.facingYaw;

    const visAlpha = this.phase === 'cutscene'
      ? smoothstep(0, 0.85, this.cutsceneT)
      : this.phase === 'dissolving'
        ? this.intensity
        : 1;
    const dissolveP = this.phase === 'dissolving' ? clamp(this.dissolveT / DISSOLVE_DUR, 0, 1) : 0;

    // 1. Giant Floating Dark-Core Event-Horizon Eclipse Ring overhead (splits in two at t = 2.25s!)
    const split = this.splitAmt;
    const eclipseScale = this.phase === 'cutscene'
      ? lerp(0.58, 1.0, smoothstep(0, 1.45, this.cutsceneT)) + this.flash * 0.06
      : lerp(1.0, 0.72, dissolveP);
    this.voidEclipseGroup.scale.setScalar(eclipseScale);

    this.voidBlackCore.visible = visAlpha > 0.01;
    this.vBlackCoreMat.opacity = visAlpha * 0.99;

    const chargeSpin = this.phase === 'cutscene' && this.cutsceneT < VOID_IMPACT
      ? 1 + smoothstep(0.4, VOID_IMPACT, this.cutsceneT) * 3.8
      : 1;

    // Split event-horizon semi-ring halves drift apart cleanly along cleave axis + gentle cosmic drift
    const sep = split * 16.5 + dissolveP * 20;
    const bobL = Math.sin(time * 0.72) * 1.35 * split;
    const bobR = Math.sin(time * 0.72 + Math.PI) * 1.35 * split;
    this.voidEclipseHalfL.position.set(sep === 0 ? 0 : -sep, bobL + sep * 0.22, Math.sin(time * 0.45) * 1.2 * split);
    this.voidEclipseHalfR.position.set(sep, bobR - sep * 0.22, -Math.sin(time * 0.45) * 1.2 * split);
    this.voidEclipseHalfL.rotation.set(0, -split * 0.14, split * 0.12);
    this.voidEclipseHalfR.rotation.set(0, split * 0.14, -split * 0.12);
    this.vEclipseRingMat.opacity = visAlpha * (0.76 + 0.22 * Math.min(1, split + this.flash));
    this.vEclipseInnerMat.opacity = visAlpha * (0.72 + 0.24 * Math.min(1, split + this.flash));

    // Exposed Towering Jagged Dark-Core Starry Cosmos Sky-Rift Gash torn open at t = 2.25s!
    const riftVis = split > 0.01 && visAlpha > 0.01;
    this.voidCosmosGash.visible = riftVis;
    this.voidRiftBeam.visible = riftVis;
    this.voidRiftCore.visible = riftVis;
    if (riftVis) {
      const shimmer = 0.88 + Math.sin(time * 5.4) * 0.12;
      this.voidCosmosGash.scale.set(0.18 + 0.94 * split, 0.42 + 0.62 * split, 1);
      this.vCosmosGashMat.uniforms.uTime.value = time;
      this.vCosmosGashMat.uniforms.uOpacity.value = visAlpha * smoothstep(0, 0.18, split) * 0.98;
      this.voidRiftBeam.scale.set((0.36 + 0.84 * split) * shimmer, 0.56 + 0.44 * split, 1);
      this.voidRiftCore.scale.set((0.40 + 0.68 * split) * (0.90 + Math.cos(time * 7.2) * 0.10), 0.50 + 0.50 * split, 1);
      this.vRiftBeamMat.opacity = visAlpha * smoothstep(0, 0.24, split) * 0.72;
      this.vRiftCoreMat.opacity = visAlpha * smoothstep(0, 0.20, split) * 0.92;
      this.vCyanFractureMat.opacity = visAlpha * smoothstep(0, 0.20, split) * 0.90;
    }

    // Counter-rotating Astral Astrolabe Orbit Rings
    this.voidOrbitRingOuter.rotation.set(0.28 + split * 0.24, -0.20 + split * 0.18, time * 0.24 * chargeSpin);
    this.voidOrbitRingOuter.scale.setScalar(0.94 + split * 0.16 + dissolveP * 0.26);
    this.vOrbitOuterMat.opacity = visAlpha * (0.50 + 0.42 * this.intensity);

    this.voidOrbitRingInner.rotation.set(-0.34 - split * 0.20, 0.26 - split * 0.22, -time * 0.34 * chargeSpin);
    this.voidOrbitRingInner.scale.setScalar(0.92 + split * 0.12 + this.flash * 0.12);
    this.vOrbitInnerMat.opacity = visAlpha * (0.54 + 0.38 * this.intensity);

    // Undulating Dual-Layer Crimson-Violet Gravitational Lensing Accretion Halo
    const accExp = 0.68 + 0.44 * split + this.flash * 0.20;
    this.voidAccretionOuter.rotation.z = time * 0.16;
    this.voidAccretionOuter.rotation.x = Math.sin(time * 0.68) * 0.12;
    this.voidAccretionOuter.scale.setScalar(accExp);
    this.voidAccretionInner.rotation.z = -time * 0.26;
    this.voidAccretionInner.rotation.y = Math.cos(time * 0.82) * 0.14;
    this.voidAccretionInner.scale.setScalar(0.74 + 0.34 * split + Math.sin(time * 2.5) * 0.04);
    this.vAccretionMat.opacity = visAlpha * (0.18 + 0.30 * Math.min(1, split + this.intensity * 0.5) + this.flash * 0.16);

    // Sky-splitting Singularity Shockwave Rings & 6 Dimensional Void-Rift Fracture Rays (2.25s -> 3.95s)
    const showImpact = this.phase === 'cutscene' && this.cutsceneT >= VOID_IMPACT && this.cutsceneT <= 3.95;
    if (showImpact) {
      const dtImp = this.cutsceneT - VOID_IMPACT;
      const uA = clamp(dtImp / 1.25, 0, 1);
      const eA = 1 - Math.pow(1 - uA, 3);
      this.voidShockA.visible = uA < 1;
      this.voidShockA.scale.setScalar(lerp(16, 268, eA));
      this.vShockAMat.opacity = Math.pow(1 - uA, 1.65) * 0.94;

      const uB = clamp(dtImp / 1.65, 0, 1);
      const eB = 1 - Math.pow(1 - uB, 2.5);
      this.voidShockB.visible = uB < 1;
      this.voidShockB.scale.setScalar(lerp(10, 312, eB));
      this.voidShockB.rotation.z = -time * 0.78;
      this.vShockBMat.opacity = Math.pow(1 - uB, 1.55) * 0.78;

      const uF = clamp(dtImp / 0.92, 0, 1);
      this.voidFractureGroup.visible = uF < 1;
      this.voidFractureGroup.scale.setScalar(lerp(0.42, 1.44, 1 - Math.pow(1 - uF, 2.4)));
      this.vFractureMat.opacity = Math.pow(1 - uF, 1.45) * 0.94;
    } else {
      this.voidShockA.visible = false;
      this.voidShockB.visible = false;
      this.voidFractureGroup.visible = false;
    }

    // 2. Colossal Sculpted Void-Rift Sovereign (Kāla-Nāśa) + 30-unit Twin-Crescent Void-Rift Halberd/Odachi (0.0s -> 3.76s)
    const showCutscene = this.phase === 'cutscene' && this.cutsceneT < VOID_SIL_FADE_END;
    this.voidCutsceneRoot.visible = showCutscene;
    if (showCutscene) {
      const t = this.cutsceneT;
      let silAlpha = 1;
      let silRise = 0;
      let weaponAlpha = 1;
      let weaponX = 4.4;
      let weaponY = -5.2;
      let weaponZ = 2.8;
      let weaponXRot = 0;
      let weaponZRot = -0.22;
      let energyBoost = 1;

      if (t < VOID_RISE_END) {
        const rise = smoothstep(0, VOID_RISE_END, t);
        const eased = 1 - Math.pow(1 - rise, 2.3);
        silAlpha = smoothstep(0, 0.72, t);
        silRise = lerp(-26, 0, eased);
        weaponAlpha = silAlpha;
        weaponY = lerp(-29, -5.0, eased);
        weaponZRot = lerp(-0.38, -0.14, eased);
        energyBoost = lerp(0.74, 1.30, rise);
      } else if (t < VOID_CLEAVE_START) {
        const raise = smoothstep(VOID_RISE_END, VOID_CLEAVE_START, t);
        weaponX = lerp(4.4, 2.8, raise);
        weaponY = lerp(-5.0, 10.2, raise);
        weaponZ = lerp(2.8, 1.4, raise);
        weaponXRot = lerp(0, -0.46, raise);
        weaponZRot = lerp(-0.14, -0.92, raise);
        energyBoost = lerp(1.30, 2.12, raise);
      } else if (t < VOID_CLEAVE_END) {
        const sw = this._swordProgress;
        weaponX = lerp(2.8, -7.4, sw);
        weaponY = lerp(10.2, -4.8, sw);
        weaponZ = lerp(1.4, -12.2, Math.sin(sw * Math.PI * 0.7));
        weaponXRot = lerp(-0.46, 0.60, sw);
        weaponZRot = lerp(-0.92, 1.82, sw);
        energyBoost = 1.92 + Math.sin(sw * Math.PI) * 0.82;
        weaponAlpha = 1 - smoothstep(0.84, 1.0, sw);
      } else {
        weaponAlpha = 0;
        const fadeP = smoothstep(2.58, VOID_SIL_FADE_END, t);
        silAlpha = 1 - fadeP;
        silRise = fadeP * 9.4;
        energyBoost = lerp(1.65, 0.45, fadeP);
      }

      this.voidSovereignGroup.visible = silAlpha > 0.01;
      if (this.voidSovereignGroup.visible) {
        this.voidSovereignGroup.position.set(0, -9.2 + silRise, -7.6);
        this.vArmorMat.opacity = silAlpha * 0.98;
        this.vTrimMat.opacity = silAlpha * 0.98;
        this.vCloakMat.opacity = silAlpha * 0.94;
        this.vHaloMat.opacity = silAlpha * 0.92;
        this.vVisorMat.opacity = silAlpha;
        const visorK = 0.86 + clamp(energyBoost - 1.0, 0, 1.6) * 0.14;
        setClampedRGB(
          this.vVisorMat.color,
          1.64 * visorK,
          0.25 * visorK,
          1.34 * visorK,
          DOMAIN_MAX_HDR,
        );

        // Counter-rotating dorsal & shoulder rings + gestural 3rd skeletal-armored arm holding Fractured Night-Tear Orb
        this.voidSovHaloOuter.rotation.z = time * (2.2 + energyBoost * 1.4);
        this.voidSovHaloInner.rotation.z = -time * (3.2 + energyBoost * 1.8);
        this.voidSovRingL.rotation.z = time * (2.8 + energyBoost * 1.5);
        this.voidSovRingR.rotation.z = -time * (2.8 + energyBoost * 1.5);
        this.voidThirdArm.rotation.x = t < VOID_CLEAVE_START
          ? lerp(-0.62, -1.78, smoothstep(0, VOID_CLEAVE_START, t))
          : lerp(-1.78, -0.96, this._swordProgress);
        this.voidThirdArm.rotation.z = 0.66 + Math.sin(time * 4.2) * 0.12;

        const p = this.voidPose;
        const hover = Math.sin(time * 3.2) * 0.05;
        p.rigY = hover; p.rigRx = 0; p.rigRy = 0; p.rigRz = 0;
        p.pelvisDrop = 0; p.elLRz = 0; p.elRRz = 0;
        p.wrLRx = 0; p.wrLRy = 0; p.wrLRz = 0; p.wrRRx = 0; p.wrRRy = 0; p.wrRRz = 0;
        p.weaponRx = 0; p.weaponRy = 0; p.weaponRz = 0;
        p.hipLRy = 0.15; p.hipRRy = -0.15; p.headRz = 0;

        if (t < VOID_RISE_END) {
          const r = smoothstep(0, VOID_RISE_END, t);
          p.pelvisRx = -0.05; p.pelvisRy = lerp(0.10, 0.18, r); p.pelvisRz = 0;
          p.spineRx = -0.06; p.spineRy = 0.12; p.spineRz = 0;
          p.chestRx = -0.04; p.chestRy = lerp(0.12, 0.20, r); p.chestRz = 0;
          p.headRx = -0.14; p.headRy = -0.26;
          p.shLRx = -0.78; p.shLRy = 0.10; p.shLRz = 0.36; p.elLRx = -1.04;
          p.shRRx = -0.72; p.shRRy = -0.12; p.shRRz = -0.28; p.elRRx = -0.98;
          p.hipLRx = -0.14; p.hipLRz = 0.16; p.kneeLRx = 0.50; p.ankleLRx = 0.34;
          p.hipRRx = -0.80; p.hipRRz = -0.18; p.kneeRRx = 1.26; p.ankleRRx = 0.44;
          p.capeLift = 0.64; p.capeWaveAmp = 0.18;
        } else if (t < VOID_CLEAVE_START) {
          const h = smoothstep(VOID_RISE_END, VOID_CLEAVE_START, t);
          p.pelvisRx = lerp(-0.05, -0.16, h); p.pelvisRy = lerp(0.18, 0.36, h); p.pelvisRz = lerp(0, -0.10, h);
          p.spineRx = lerp(-0.06, -0.26, h); p.spineRy = lerp(0.12, 0.24, h); p.spineRz = lerp(0, -0.10, h);
          p.chestRx = lerp(-0.04, -0.24, h); p.chestRy = lerp(0.20, 0.42, h); p.chestRz = lerp(0, -0.12, h);
          p.headRx = lerp(-0.14, -0.44, h); p.headRy = lerp(-0.26, -0.58, h);
          p.shLRx = lerp(-0.78, -2.70, h); p.shLRy = lerp(0.10, 0.22, h); p.shLRz = lerp(0.36, -0.14, h); p.elLRx = lerp(-1.04, -0.74, h);
          p.shRRx = lerp(-0.72, -2.76, h); p.shRRy = lerp(-0.12, -0.20, h); p.shRRz = lerp(-0.28, 0.18, h); p.elRRx = lerp(-0.98, -0.74, h);
          p.hipLRx = lerp(-0.14, 0.22, h); p.hipLRz = 0.20; p.kneeLRx = lerp(0.50, 0.70, h); p.ankleLRx = 0.40;
          p.hipRRx = lerp(-0.80, -0.96, h); p.hipRRz = -0.20; p.kneeRRx = lerp(1.26, 1.42, h); p.ankleRRx = 0.46;
          p.capeLift = lerp(0.64, 1.08, h); p.capeWaveAmp = 0.24;
        } else if (t < VOID_CLEAVE_END) {
          const sw = this._swordProgress;
          const ov = sw + Math.sin(sw * Math.PI) * 0.13;
          p.pelvisDrop = lerp(0, -0.44, sw);
          p.pelvisRx = lerp(-0.16, 0.28, ov); p.pelvisRy = lerp(0.36, -0.60, ov); p.pelvisRz = lerp(-0.10, 0.16, sw);
          p.spineRx = lerp(-0.26, 0.46, ov); p.spineRy = lerp(0.24, -0.38, ov); p.spineRz = lerp(-0.10, 0.16, sw);
          p.chestRx = lerp(-0.24, 0.36, ov); p.chestRy = lerp(0.42, -0.68, ov); p.chestRz = lerp(-0.12, 0.20, sw);
          p.headRx = lerp(-0.44, -0.10, sw); p.headRy = lerp(-0.58, 0.70, sw);
          p.shLRx = lerp(-2.70, -0.68, ov); p.shLRy = lerp(0.22, -0.74, ov); p.shLRz = lerp(-0.14, -0.38, ov); p.elLRx = lerp(-0.74, -0.52, sw);
          p.shRRx = lerp(-2.76, -0.44, ov); p.shRRy = lerp(-0.20, -0.60, ov); p.shRRz = lerp(0.18, -0.86, ov); p.elRRx = lerp(-0.74, -0.64, sw);
          p.hipLRx = lerp(0.22, -0.78, sw); p.hipLRz = 0.24; p.kneeLRx = lerp(0.70, 1.20, sw); p.ankleLRx = 0.32;
          p.hipRRx = lerp(-0.96, 0.24, sw); p.hipRRz = -0.22; p.kneeRRx = lerp(1.42, 0.62, sw); p.ankleRRx = 0.34;
          p.capeLift = 1.34; p.capeWaveAmp = 0.30;
        } else {
          const f = smoothstep(VOID_CLEAVE_END, VOID_SIL_FADE_END, t);
          p.pelvisDrop = lerp(-0.44, -0.24, f);
          p.pelvisRx = lerp(0.28, 0.14, f); p.pelvisRy = lerp(-0.60, -0.42, f); p.pelvisRz = 0.12;
          p.spineRx = lerp(0.46, 0.24, f); p.spineRy = lerp(-0.38, -0.24, f); p.spineRz = 0.10;
          p.chestRx = lerp(0.36, 0.18, f); p.chestRy = lerp(-0.68, -0.48, f); p.chestRz = 0.14;
          p.headRx = -0.14; p.headRy = lerp(0.70, 0.48, f);
          p.shLRx = -0.64; p.shLRy = -0.64; p.shLRz = -0.30; p.elLRx = -0.62;
          p.shRRx = -0.42; p.shRRy = -0.50; p.shRRz = -0.74; p.elRRx = -0.72;
          p.hipLRx = -0.66; p.hipLRz = 0.22; p.kneeLRx = 1.06; p.ankleLRx = 0.30;
          p.hipRRx = 0.18; p.hipRRz = -0.20; p.kneeRRx = 0.56; p.ankleRRx = 0.30;
          p.capeLift = lerp(1.34, 0.94, f); p.capeWaveAmp = 0.22;
        }
        applyBossPose(this.voidSkel, p, 0, time, 0, 3.6);
      }

      this.voidWeaponPivot.visible = weaponAlpha > 0.01;
      if (this.voidWeaponPivot.visible) {
        this.voidWeaponPivot.position.set(weaponX, weaponY, weaponZ);
        this.voidWeaponGroup.rotation.set(weaponXRot, 0, weaponZRot);
        this.voidWeaponRing.rotation.z = time * (3.2 + energyBoost * 2.4);
        this.vWeaponShaftMat.opacity = weaponAlpha;
        this.vWeaponBladeMat.opacity = weaponAlpha;
        this.vWeaponTrimMat.opacity = weaponAlpha;
        this.vWeaponEdgeMat.opacity = weaponAlpha;
        const edgeK = 0.88 + clamp(energyBoost - 1.0, 0, 1.5) * 0.14;
        setClampedRGB(
          this.vWeaponEdgeMat.color,
          1.64 * edgeK,
          0.26 * edgeK,
          1.44 * edgeK,
          DOMAIN_MAX_HDR,
        );

        const showGlint = t >= VOID_GLINT_START && t <= VOID_GLINT_END;
        this.voidGlintGroup.visible = showGlint;
        if (showGlint) {
          const gu = clamp((t - VOID_GLINT_START) / (VOID_GLINT_END - VOID_GLINT_START), 0, 1);
          const peak = 0.66;
          const env = gu < peak ? Math.pow(smoothstep(0, peak, gu), 0.7) : Math.pow(1 - (gu - peak) / (1 - peak), 1.45);
          this.voidGlintGroup.scale.setScalar(0.36 + env * 1.52);
          this.voidGlintGroup.rotation.z = -weaponZRot + gu * 0.58;
          this.vGlintMat.opacity = clamp(env * 1.05, 0, 0.96);
        }
      }

      const showArc = t >= VOID_CLEAVE_START && t <= 2.75;
      this.voidCleaveArc.visible = showArc;
      if (showArc) {
        const au = clamp((t - VOID_CLEAVE_START) / (2.75 - VOID_CLEAVE_START), 0, 1);
        const afade = au < 0.18 ? smoothstep(0, 0.18, au) : Math.pow(1 - (au - 0.18) / 0.82, 1.65);
        this.voidCleaveArc.rotation.z = lerp(-0.84, 0.70, this._swordProgress);
        this.voidCleaveArc.scale.setScalar(lerp(0.86, 1.30, au));
        this.vCleaveArcMat.opacity = afade * 0.92;
      }
    }

    // 3. 16 Rising Faceted Obsidian-Violet Singularity Monolith Pylons orbiting the Arena Perimeter
    const monoMaster = visAlpha * smoothstep(0.06, 0.58, this.intensity);
    this.voidMonolithRoot.visible = monoMaster > 0.01;
    this.vMonolithMat.opacity = monoMaster * 0.95;
    this.vMonolithGlowMat.opacity = monoMaster * (0.74 + 0.22 * Math.sin(time * 2.9));
    if (this.voidMonolithRoot.visible) {
      for (let i = 0; i < this.voidMonoliths.length; i++) {
        const m = this.voidMonoliths[i];
        let rise = 1;
        if (this.phase === 'cutscene') {
          rise = smoothstep(1.30 + m.riseDelay, 3.85 + m.riseDelay, this.cutsceneT);
        } else if (this.phase === 'dissolving') {
          rise = 1 - smoothstep(0, 1, dissolveP);
        }
        const a = m.angle + time * m.orbitSpeed;
        const bob = Math.sin(time * m.bobFreq + m.phase) * m.bobAmp * rise;
        const y = lerp(-84, m.baseY, rise) + bob;
        m.group.position.set(Math.cos(a) * m.radius, y, Math.sin(a) * m.radius);
        m.group.rotation.y = time * m.spinSpeed + m.phase;
        m.cap.rotation.y = -time * 1.6 + m.phase;
        m.ring.rotation.z = time * 1.4 + m.phase;
      }
    }

    // 4. 68 Swirling Astral Void Shards
    const shardAlpha = visAlpha * smoothstep(0.12, 0.78, this.intensity);
    this.voidShardMesh.visible = shardAlpha > 0.01;
    this.vShardMat.opacity = shardAlpha * 0.92;
    if (this.voidShardMesh.visible) {
      for (let i = 0; i < VOID_SHARD_COUNT; i++) {
        const sh = this.voidShards[i];
        const a = sh.angle + time * sh.orbitSpeed;
        const y = ((sh.yOff + time * sh.riseSpeed) % 96) - 24;
        const glint = 0.72 + 0.28 * Math.sin(time * 4.8 + sh.phase);
        const sc = sh.scale * glint * (0.5 + 0.5 * shardAlpha);
        this.tmpPos.set(Math.cos(a) * sh.radius, y, Math.sin(a) * sh.radius);
        this.tmpEuler.set(time * sh.spinSpeed + sh.phase, time * sh.spinSpeed * 0.8, sh.phase);
        this.tmpQuat.setFromEuler(this.tmpEuler);
        this.tmpScale.set(sc * 0.70, sc * 1.68, sc * 0.70);
        this.tmpM.compose(this.tmpPos, this.tmpQuat, this.tmpScale);
        this.voidShardMesh.setMatrixAt(i, this.tmpM);
      }
      this.voidShardMesh.instanceMatrix.needsUpdate = true;
    }
  }

  private updateGlacialVisuals(time: number, camPos: { x: number; y: number; z: number }): void {
    this.root.visible = true;
    this.root.position.set(camPos.x, camPos.y, camPos.z);
    this.moonPivot.visible = false;
    this.monolithRoot.visible = false;
    this.emberMesh.visible = false;
    this.tempestRoot.visible = false;
    this.solarRoot.visible = false;
    this.glacialRoot.visible = true;
    this.voidRoot.visible = false;
    this.glacialPivot.rotation.y = this.facingYaw;

    const visAlpha = this.phase === 'cutscene'
      ? smoothstep(0, 0.85, this.cutsceneT)
      : this.phase === 'dissolving'
        ? this.intensity
        : 1;
    const dissolveP = this.phase === 'dissolving' ? clamp(this.dissolveT / DISSOLVE_DUR, 0, 1) : 0;

    // 1. Giant Frozen Aurora Eclipse Crown & Aurora Borealis Halo overhead
    const split = this.splitAmt;
    const crownScale = this.phase === 'cutscene'
      ? lerp(0.58, 1.0, smoothstep(0, 1.45, this.cutsceneT)) + this.flash * 0.06
      : lerp(1.0, 0.72, dissolveP);
    this.glacialCrownGroup.scale.setScalar(crownScale);

    this.glacialEclipseCore.visible = visAlpha > 0.01;
    this.gEclipseCoreMat.opacity = visAlpha * (0.72 + 0.26 * Math.min(1, split + 0.35));

    const chargeSpin = this.phase === 'cutscene' && this.cutsceneT < GLACIAL_IMPACT
      ? 1 + smoothstep(0.4, GLACIAL_IMPACT, this.cutsceneT) * 3.8
      : 1;
    this.glacialCrownRing.rotation.z = time * 0.28 * chargeSpin;
    const ringPulse = 0.96 + Math.sin(time * 2.8) * 0.04 + this.flash * 0.18 + split * 0.08;
    this.glacialCrownRing.scale.setScalar(ringPulse);
    this.gCrownRingMat.opacity = visAlpha * (0.68 + 0.28 * Math.min(1, split + this.flash));

    this.glacialCrownOuterRing.rotation.set(
      0.24 + split * 0.22,
      -0.18 + split * 0.18,
      -time * 0.22 * chargeSpin,
    );
    this.glacialCrownOuterRing.scale.setScalar(0.92 + split * 0.16 + dissolveP * 0.28);
    this.gCrownOuterMat.opacity = visAlpha * (0.45 + 0.42 * this.intensity);

    // Dual-layer undulating Aurora Borealis Halo expands dramatically after sky-cleave
    const auroraExp = 0.65 + 0.45 * split + this.flash * 0.22;
    this.glacialAuroraHalo.rotation.z = time * 0.14;
    this.glacialAuroraHalo.rotation.x = Math.sin(time * 0.7) * 0.12;
    this.glacialAuroraHalo.scale.setScalar(auroraExp);
    this.glacialAuroraInner.rotation.z = -time * 0.22;
    this.glacialAuroraInner.rotation.y = Math.cos(time * 0.85) * 0.14;
    this.glacialAuroraInner.scale.setScalar(0.72 + 0.36 * split + Math.sin(time * 2.4) * 0.04);
    this.gAuroraMat.opacity = visAlpha * (0.14 + 0.26 * Math.min(1, split + this.intensity * 0.5) + this.flash * 0.16);

    // Sky-shattering Glacial Shockwave Rings & 6 Frost-Fracture Rays (2.25s -> 3.95s)
    const showImpact = this.phase === 'cutscene' && this.cutsceneT >= GLACIAL_IMPACT && this.cutsceneT <= 3.95;
    if (showImpact) {
      const dtImp = this.cutsceneT - GLACIAL_IMPACT;
      const uA = clamp(dtImp / 1.25, 0, 1);
      const eA = 1 - Math.pow(1 - uA, 3);
      this.glacialShockA.visible = uA < 1;
      this.glacialShockA.scale.setScalar(lerp(16, 265, eA));
      this.gShockAMat.opacity = Math.pow(1 - uA, 1.65) * 0.94;

      const uB = clamp(dtImp / 1.65, 0, 1);
      const eB = 1 - Math.pow(1 - uB, 2.5);
      this.glacialShockB.visible = uB < 1;
      this.glacialShockB.scale.setScalar(lerp(10, 310, eB));
      this.glacialShockB.rotation.z = -time * 0.75;
      this.gShockBMat.opacity = Math.pow(1 - uB, 1.55) * 0.76;

      const uF = clamp(dtImp / 0.92, 0, 1);
      this.glacialFractureGroup.visible = uF < 1;
      this.glacialFractureGroup.scale.setScalar(lerp(0.42, 1.42, 1 - Math.pow(1 - uF, 2.4)));
      this.gFractureMat.opacity = Math.pow(1 - uF, 1.45) * 0.95;
    } else {
      this.glacialShockA.visible = false;
      this.glacialShockB.visible = false;
      this.glacialFractureGroup.visible = false;
    }

    // 2. Colossal Sculpted Crystalline Frost Sovereign + 30-unit Glacial Halberd-Scythe (0.0s -> 3.76s)
    const showCutscene = this.phase === 'cutscene' && this.cutsceneT < GLACIAL_SIL_FADE_END;
    this.glacialCutsceneRoot.visible = showCutscene;
    if (showCutscene) {
      const t = this.cutsceneT;
      let silAlpha = 1;
      let silRise = 0;
      let weaponAlpha = 1;
      let weaponX = 4.4;
      let weaponY = -5.2;
      let weaponZ = 2.8;
      let weaponXRot = 0;
      let weaponZRot = -0.22;
      let energyBoost = 1;
      let wingFlare = 0;

      if (t < GLACIAL_RISE_END) {
        // 0.00s - 1.40s: Frost Sovereign ascends regally before the Frozen Aurora Eclipse Crown
        const rise = smoothstep(0, GLACIAL_RISE_END, t);
        const eased = 1 - Math.pow(1 - rise, 2.3);
        silAlpha = smoothstep(0, 0.72, t);
        silRise = lerp(-26, 0, eased);
        weaponAlpha = silAlpha;
        weaponY = lerp(-29, -5.0, eased);
        weaponZRot = lerp(-0.38, -0.14, eased);
        energyBoost = lerp(0.72, 1.28, rise);
        wingFlare = lerp(-0.22, 0.08, eased);
      } else if (t < GLACIAL_CLEAVE_START) {
        // 1.40s - 1.98s: Hoists colossal 30-unit Glacial Halberd-Scythe high overhead with diamond star-glint
        const raise = smoothstep(GLACIAL_RISE_END, GLACIAL_CLEAVE_START, t);
        weaponX = lerp(4.4, 2.6, raise);
        weaponY = lerp(-5.0, 9.8, raise);
        weaponZ = lerp(2.8, 1.4, raise);
        weaponXRot = lerp(0, -0.44, raise);
        weaponZRot = lerp(-0.14, -0.88, raise);
        energyBoost = lerp(1.28, 2.15, raise);
        wingFlare = lerp(0.08, 0.42, raise);
      } else if (t < GLACIAL_CLEAVE_END) {
        // 1.98s - 2.52s: PLUNGES & CLEAVES THE 30-UNIT GLACIAL HALBERD-SCYTHE ACROSS THE SKY!
        const sw = this._swordProgress;
        weaponX = lerp(2.6, -7.2, sw);
        weaponY = lerp(9.8, -4.6, sw);
        weaponZ = lerp(1.4, -12.0, Math.sin(sw * Math.PI * 0.7));
        weaponXRot = lerp(-0.44, 0.58, sw);
        weaponZRot = lerp(-0.88, 1.78, sw);
        energyBoost = 1.95 + Math.sin(sw * Math.PI) * 0.85;
        weaponAlpha = 1 - smoothstep(0.84, 1.0, sw);
        wingFlare = 0.42 + Math.sin(sw * Math.PI) * 0.24;
      } else {
        // 2.52s - 3.76s: Heavens shattered; Frost Sovereign dissolves upward into swirling frost shards
        weaponAlpha = 0;
        const fadeP = smoothstep(2.58, GLACIAL_SIL_FADE_END, t);
        silAlpha = 1 - fadeP;
        silRise = fadeP * 9.2;
        energyBoost = lerp(1.65, 0.45, fadeP);
        wingFlare = lerp(0.36, 0.55, fadeP);
      }

      this.glacialSovereignGroup.visible = silAlpha > 0.01;
      if (this.glacialSovereignGroup.visible) {
        this.glacialSovereignGroup.position.set(0, -9.2 + silRise, -7.6);
        this.gArmorMat.opacity = silAlpha * 0.98;
        this.gTrimMat.opacity = silAlpha * 0.98;
        this.gCloakMat.opacity = silAlpha * 0.94;
        this.gWingMat.opacity = silAlpha * 0.95;
        this.gCoreGlowMat.opacity = silAlpha * 0.94;
        this.gVisorMat.opacity = silAlpha;
        const visorK = 0.86 + clamp(energyBoost - 1.0, 0, 1.6) * 0.14;
        setClampedRGB(
          this.gVisorMat.color,
          0.48 * visorK,
          1.46 * visorK,
          1.68 * visorK,
          DOMAIN_MAX_HDR,
        );

        // Animate all 6 fanned dorsal crystalline wing-blades with dynamic splay & shimmer
        const baseZ = [0.58, 1.06, 1.54];
        const baseY = [0.28, 0.36, 0.42];
        for (let i = 0; i < this.glacialWingBlades.length; i++) {
          const tier = Math.floor(i / 2);
          const sign = i % 2 === 0 ? 1 : -1;
          const blade = this.glacialWingBlades[i];
          const wave = Math.sin(time * 3.4 + tier * 0.85) * 0.06;
          blade.rotation.set(
            -0.18 + wingFlare * 0.20,
            sign * (baseY[tier] - wingFlare * 0.18),
            -sign * (baseZ[tier] + wingFlare * (0.34 + tier * 0.12) + wave),
          );
        }

        // Articulated Nāga-Śīta Frost Sovereign choreography:
        // Regal hovering ascent -> arched overhead halberd-scythe hoist -> explosive sky-cleaving plunge!
        const p = this.frostPose;
        const hover = Math.sin(time * 3.4) * 0.05;
        p.rigY = hover; p.rigRx = 0; p.rigRy = 0; p.rigRz = 0;
        p.pelvisDrop = 0; p.elLRz = 0; p.elRRz = 0;
        p.wrLRx = 0; p.wrLRy = 0; p.wrLRz = 0; p.wrRRx = 0; p.wrRRy = 0; p.wrRRz = 0;
        p.weaponRx = 0; p.weaponRy = 0; p.weaponRz = 0;
        p.hipLRy = 0.15; p.hipRRy = -0.15; p.headRz = 0;

        if (t < GLACIAL_RISE_END) {
          const r = smoothstep(0, GLACIAL_RISE_END, t);
          p.pelvisRx = -0.05; p.pelvisRy = lerp(0.10, 0.18, r); p.pelvisRz = 0;
          p.spineRx = -0.06; p.spineRy = 0.12; p.spineRz = 0;
          p.chestRx = -0.04; p.chestRy = lerp(0.12, 0.20, r); p.chestRz = 0;
          p.headRx = -0.14; p.headRy = -0.26;
          p.shLRx = -0.78; p.shLRy = 0.10; p.shLRz = 0.34; p.elLRx = -1.04;
          p.shRRx = -0.72; p.shRRy = -0.12; p.shRRz = -0.28; p.elRRx = -0.98;
          p.hipLRx = -0.14; p.hipLRz = 0.16; p.kneeLRx = 0.48; p.ankleLRx = 0.34;
          p.hipRRx = -0.78; p.hipRRz = -0.18; p.kneeRRx = 1.24; p.ankleRRx = 0.44;
          p.capeLift = 0.62; p.capeWaveAmp = 0.16;
        } else if (t < GLACIAL_CLEAVE_START) {
          const h = smoothstep(GLACIAL_RISE_END, GLACIAL_CLEAVE_START, t);
          p.pelvisRx = lerp(-0.05, -0.16, h); p.pelvisRy = lerp(0.18, 0.34, h); p.pelvisRz = lerp(0, -0.10, h);
          p.spineRx = lerp(-0.06, -0.26, h); p.spineRy = lerp(0.12, 0.24, h); p.spineRz = lerp(0, -0.10, h);
          p.chestRx = lerp(-0.04, -0.24, h); p.chestRy = lerp(0.20, 0.40, h); p.chestRz = lerp(0, -0.12, h);
          p.headRx = lerp(-0.14, -0.44, h); p.headRy = lerp(-0.26, -0.58, h);
          p.shLRx = lerp(-0.78, -2.68, h); p.shLRy = lerp(0.10, 0.22, h); p.shLRz = lerp(0.34, -0.14, h); p.elLRx = lerp(-1.04, -0.74, h);
          p.shRRx = lerp(-0.72, -2.74, h); p.shRRy = lerp(-0.12, -0.20, h); p.shRRz = lerp(-0.28, 0.18, h); p.elRRx = lerp(-0.98, -0.74, h);
          p.hipLRx = lerp(-0.14, 0.22, h); p.hipLRz = 0.20; p.kneeLRx = lerp(0.48, 0.68, h); p.ankleLRx = 0.40;
          p.hipRRx = lerp(-0.78, -0.94, h); p.hipRRz = -0.20; p.kneeRRx = lerp(1.24, 1.40, h); p.ankleRRx = 0.46;
          p.capeLift = lerp(0.62, 1.06, h); p.capeWaveAmp = 0.24;
        } else if (t < GLACIAL_CLEAVE_END) {
          const sw = this._swordProgress;
          const ov = sw + Math.sin(sw * Math.PI) * 0.12;
          p.pelvisDrop = lerp(0, -0.42, sw);
          p.pelvisRx = lerp(-0.16, 0.28, ov); p.pelvisRy = lerp(0.34, -0.58, ov); p.pelvisRz = lerp(-0.10, 0.16, sw);
          p.spineRx = lerp(-0.26, 0.44, ov); p.spineRy = lerp(0.24, -0.36, ov); p.spineRz = lerp(-0.10, 0.16, sw);
          p.chestRx = lerp(-0.24, 0.34, ov); p.chestRy = lerp(0.40, -0.66, ov); p.chestRz = lerp(-0.12, 0.20, sw);
          p.headRx = lerp(-0.44, -0.10, sw); p.headRy = lerp(-0.58, 0.68, sw);
          p.shLRx = lerp(-2.68, -0.68, ov); p.shLRy = lerp(0.22, -0.72, ov); p.shLRz = lerp(-0.14, -0.38, ov); p.elLRx = lerp(-0.74, -0.52, sw);
          p.shRRx = lerp(-2.74, -0.44, ov); p.shRRy = lerp(-0.20, -0.58, ov); p.shRRz = lerp(0.18, -0.84, ov); p.elRRx = lerp(-0.74, -0.64, sw);
          p.hipLRx = lerp(0.22, -0.76, sw); p.hipLRz = 0.24; p.kneeLRx = lerp(0.68, 1.18, sw); p.ankleLRx = 0.32;
          p.hipRRx = lerp(-0.94, 0.24, sw); p.hipRRz = -0.22; p.kneeRRx = lerp(1.40, 0.62, sw); p.ankleRRx = 0.34;
          p.capeLift = 1.32; p.capeWaveAmp = 0.30;
        } else {
          const f = smoothstep(GLACIAL_CLEAVE_END, GLACIAL_SIL_FADE_END, t);
          p.pelvisDrop = lerp(-0.42, -0.24, f);
          p.pelvisRx = lerp(0.28, 0.14, f); p.pelvisRy = lerp(-0.58, -0.42, f); p.pelvisRz = 0.12;
          p.spineRx = lerp(0.44, 0.24, f); p.spineRy = lerp(-0.36, -0.24, f); p.spineRz = 0.10;
          p.chestRx = lerp(0.34, 0.18, f); p.chestRy = lerp(-0.66, -0.48, f); p.chestRz = 0.14;
          p.headRx = -0.14; p.headRy = lerp(0.68, 0.48, f);
          p.shLRx = -0.64; p.shLRy = -0.64; p.shLRz = -0.30; p.elLRx = -0.62;
          p.shRRx = -0.42; p.shRRy = -0.50; p.shRRz = -0.74; p.elRRx = -0.72;
          p.hipLRx = -0.66; p.hipLRz = 0.22; p.kneeLRx = 1.06; p.ankleLRx = 0.30;
          p.hipRRx = 0.18; p.hipRRz = -0.20; p.kneeRRx = 0.56; p.ankleRRx = 0.30;
          p.capeLift = lerp(1.32, 0.92, f); p.capeWaveAmp = 0.22;
        }
        applyBossPose(this.frostSkel, p, 0, time, 0, 3.4);
      }

      this.glacialWeaponPivot.visible = weaponAlpha > 0.01;
      if (this.glacialWeaponPivot.visible) {
        this.glacialWeaponPivot.position.set(weaponX, weaponY, weaponZ);
        this.glacialWeaponGroup.rotation.set(weaponXRot, 0, weaponZRot);
        this.glacialWeaponRing.rotation.z = time * (3.0 + energyBoost * 2.2);
        this.gWeaponShaftMat.opacity = weaponAlpha;
        this.gWeaponBladeMat.opacity = weaponAlpha;
        this.gWeaponSilverMat.opacity = weaponAlpha;
        this.gWeaponEdgeMat.opacity = weaponAlpha;
        const edgeK = 0.88 + clamp(energyBoost - 1.0, 0, 1.5) * 0.14;
        setClampedRGB(
          this.gWeaponEdgeMat.color,
          0.38 * edgeK,
          1.42 * edgeK,
          1.68 * edgeK,
          DOMAIN_MAX_HDR,
        );

        const showGlint = t >= GLACIAL_GLINT_START && t <= GLACIAL_GLINT_END;
        this.glacialGlintGroup.visible = showGlint;
        if (showGlint) {
          const gu = clamp((t - GLACIAL_GLINT_START) / (GLACIAL_GLINT_END - GLACIAL_GLINT_START), 0, 1);
          const peak = 0.66;
          const env = gu < peak ? Math.pow(smoothstep(0, peak, gu), 0.7) : Math.pow(1 - (gu - peak) / (1 - peak), 1.45);
          this.glacialGlintGroup.scale.setScalar(0.36 + env * 1.52);
          this.glacialGlintGroup.rotation.z = -weaponZRot + gu * 0.58;
          this.gGlintMat.opacity = clamp(env * 1.1, 0, 1);
        }
      }

      // Sweeping glacial sky-cleave crescent ribbon during plunge/cleave (1.98s -> 2.75s)
      const showArc = t >= GLACIAL_CLEAVE_START && t <= 2.75;
      this.glacialCleaveArc.visible = showArc;
      if (showArc) {
        const au = clamp((t - GLACIAL_CLEAVE_START) / (2.75 - GLACIAL_CLEAVE_START), 0, 1);
        const afade = au < 0.18 ? smoothstep(0, 0.18, au) : Math.pow(1 - (au - 0.18) / 0.82, 1.65);
        this.glacialCleaveArc.rotation.z = lerp(-0.82, 0.68, this._swordProgress);
        this.glacialCleaveArc.scale.setScalar(lerp(0.86, 1.28, au));
        this.gCleaveArcMat.opacity = afade * 0.92;
      }
    }

    // 3. 14 Rising Faceted Crystalline Glacier Spire Monoliths orbiting the Arena Perimeter
    const spireMaster = visAlpha * smoothstep(0.06, 0.58, this.intensity);
    this.glacialSpireRoot.visible = spireMaster > 0.01;
    this.gSpireMat.opacity = spireMaster * 0.95;
    this.gSpireGlowMat.opacity = spireMaster * (0.72 + 0.24 * Math.sin(time * 2.9));
    if (this.glacialSpireRoot.visible) {
      for (let i = 0; i < this.glacialSpires.length; i++) {
        const s = this.glacialSpires[i];
        let rise = 1;
        if (this.phase === 'cutscene') {
          rise = smoothstep(1.30 + s.riseDelay, 3.85 + s.riseDelay, this.cutsceneT);
        } else if (this.phase === 'dissolving') {
          rise = 1 - smoothstep(0, 1, dissolveP);
        }
        const a = s.angle + time * s.orbitSpeed;
        const bob = Math.sin(time * s.bobFreq + s.phase) * s.bobAmp * rise;
        const y = lerp(-82, s.baseY, rise) + bob;
        s.group.position.set(Math.cos(a) * s.radius, y, Math.sin(a) * s.radius);
        s.group.rotation.y = time * s.spinSpeed + s.phase;
        s.crystalCap.rotation.y = -time * 1.6 + s.phase;
      }
    }

    // 4. 64 Swirling Frost-Diamond Sky Shards
    const shardAlpha = visAlpha * smoothstep(0.12, 0.78, this.intensity);
    this.glacialShardMesh.visible = shardAlpha > 0.01;
    this.gShardMat.opacity = shardAlpha * 0.92;
    if (this.glacialShardMesh.visible) {
      for (let i = 0; i < GLACIAL_SHARD_COUNT; i++) {
        const sh = this.glacialShards[i];
        const a = sh.angle + time * sh.orbitSpeed;
        const y = ((sh.yOff + time * sh.riseSpeed) % 96) - 24;
        const glint = 0.72 + 0.28 * Math.sin(time * 4.8 + sh.phase);
        const sc = sh.scale * glint * (0.5 + 0.5 * shardAlpha);
        this.tmpPos.set(Math.cos(a) * sh.radius, y, Math.sin(a) * sh.radius);
        this.tmpEuler.set(time * sh.spinSpeed + sh.phase, time * sh.spinSpeed * 0.8, sh.phase);
        this.tmpQuat.setFromEuler(this.tmpEuler);
        this.tmpScale.set(sc * 0.68, sc * 1.72, sc * 0.68);
        this.tmpM.compose(this.tmpPos, this.tmpQuat, this.tmpScale);
        this.glacialShardMesh.setMatrixAt(i, this.tmpM);
      }
      this.glacialShardMesh.instanceMatrix.needsUpdate = true;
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
    this.glacialRoot.visible = false;
    this.voidRoot.visible = false;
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
    this.sCoronaHaloMat.uniforms.uOpacity.value = visAlpha * Math.min(0.88, 0.36 + 0.36 * this.intensity + this.flash * 0.24);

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
        this.solarTitanGroup.position.set(0, -10.5 + silRise, -7.8);
        this.solarTitanRingL.rotation.z = time * (2.0 + energyBoost * 1.6);
        this.solarTitanRingR.rotation.z = -time * (2.2 + energyBoost * 1.6);
        this.sTitanArmorMat.opacity = silAlpha * 0.96;
        this.sTitanTrimMat.opacity = silAlpha * 0.98;
        this.sTitanCloakMat.opacity = silAlpha * 0.94;
        this.sTitanGoldMat.opacity = silAlpha * 0.98;
        this.sTitanVisorMat.opacity = silAlpha;
        const visorK = 0.85 + clamp(energyBoost - 1.0, 0, 1.8) * 0.14;
        setClampedRGB(
          this.sTitanVisorMat.color,
          1.64 * visorK,
          1.22 * visorK,
          0.38 * visorK,
          DOMAIN_MAX_HDR,
        );
        this.sTitanMagmaMat.opacity = silAlpha * 0.92;

        // Articulated Crucible Forge-Titan choreography:
        // Hunched emergence -> roaring arched overhead hoist -> cataclysmic hunched smash into the sun!
        const p = this.solarPose;
        const breath = Math.sin(time * 3.4) * 0.04;
        p.rigY = 0; p.rigRx = 0; p.rigRy = 0; p.rigRz = 0;
        p.pelvisRz = 0; p.spineRy = 0; p.spineRz = 0; p.chestRz = 0; p.headRz = 0;
        p.shLRy = 0; p.shRRy = 0; p.elLRz = 0; p.elRRz = 0;
        p.wrLRx = 0; p.wrLRy = 0; p.wrLRz = 0; p.wrRRx = 0; p.wrRRy = 0; p.wrRRz = 0;
        p.weaponRx = 0; p.weaponRy = 0; p.weaponRz = 0; p.hipLRy = 0.16; p.hipRRy = -0.16;

        if (t < SOLAR_RISE_END) {
          const r = smoothstep(0, SOLAR_RISE_END, t);
          p.pelvisDrop = lerp(-0.28, -0.22, r) + breath * 0.5;
          p.pelvisRx = 0.14;
          p.pelvisRy = lerp(0.18, 0.12, r);
          p.spineRx = 0.24 + breath;
          p.chestRx = 0.20;
          p.chestRy = lerp(0.18, 0.14, r);
          p.headRx = -0.14;
          p.headRy = -0.18;
          p.shLRx = lerp(-0.48, -0.62, r);
          p.shLRz = 0.28;
          p.elLRx = -0.98;
          p.shRRx = lerp(-0.42, -0.54, r);
          p.shRRz = -0.26;
          p.elRRx = -1.04;
          p.hipLRx = -0.36; p.hipLRz = 0.24; p.kneeLRx = 0.72; p.ankleLRx = -0.28;
          p.hipRRx = -0.26; p.hipRRz = -0.24; p.kneeRRx = 0.64; p.ankleRRx = -0.28;
          p.capeLift = 0.36; p.capeWaveAmp = 0.12;
        } else if (t < SOLAR_SMASH_START) {
          const h = smoothstep(SOLAR_RISE_END, SOLAR_SMASH_START, t);
          p.pelvisDrop = lerp(-0.22, -0.12, h);
          p.pelvisRx = lerp(0.14, -0.14, h);
          p.pelvisRy = lerp(0.12, 0.0, h);
          p.spineRx = lerp(0.24, -0.30, h);
          p.chestRx = lerp(0.20, -0.24, h);
          p.chestRy = lerp(0.14, 0.0, h);
          p.headRx = lerp(-0.14, -0.52, h);
          p.headRy = lerp(-0.18, 0.0, h);
          p.shLRx = lerp(-0.62, -2.76, h);
          p.shLRz = lerp(0.28, -0.18, h);
          p.elLRx = lerp(-0.98, -0.78, h);
          p.shRRx = lerp(-0.54, -2.76, h);
          p.shRRz = lerp(-0.26, 0.18, h);
          p.elRRx = lerp(-1.04, -0.78, h);
          p.hipLRx = lerp(-0.36, -0.44, h); p.hipLRz = 0.28; p.kneeLRx = lerp(0.72, 0.84, h); p.ankleLRx = -0.32;
          p.hipRRx = lerp(-0.26, -0.34, h); p.hipRRz = -0.28; p.kneeRRx = lerp(0.64, 0.74, h); p.ankleRRx = -0.30;
          p.capeLift = lerp(0.36, 0.84, h); p.capeWaveAmp = 0.20;
        } else if (t < SOLAR_SMASH_END) {
          const sw = this._swordProgress;
          const ov = sw + Math.sin(sw * Math.PI) * 0.10;
          p.pelvisDrop = lerp(-0.12, -0.56, sw);
          p.pelvisRx = lerp(-0.14, 0.34, ov);
          p.pelvisRy = lerp(0.0, -0.16, sw);
          p.spineRx = lerp(-0.30, 0.56, ov);
          p.chestRx = lerp(-0.24, 0.46, ov);
          p.chestRy = lerp(0.0, -0.20, sw);
          p.headRx = lerp(-0.52, 0.24, sw);
          p.headRy = lerp(0.0, 0.14, sw);
          p.shLRx = lerp(-2.76, -0.76, ov);
          p.shLRz = lerp(-0.18, 0.16, sw);
          p.elLRx = lerp(-0.78, -0.48, sw);
          p.shRRx = lerp(-2.76, -0.76, ov);
          p.shRRz = lerp(0.18, -0.16, sw);
          p.elRRx = lerp(-0.78, -0.48, sw);
          p.hipLRx = lerp(-0.44, -0.82, sw); p.hipLRz = 0.30; p.kneeLRx = lerp(0.84, 1.24, sw); p.ankleLRx = -0.38;
          p.hipRRx = lerp(-0.34, 0.12, sw); p.hipRRz = -0.30; p.kneeRRx = lerp(0.74, 0.86, sw); p.ankleRRx = -0.34;
          p.capeLift = 1.26; p.capeWaveAmp = 0.28;
        } else {
          const f = smoothstep(SOLAR_SMASH_END, SOLAR_SIL_FADE_END, t);
          p.pelvisDrop = lerp(-0.56, -0.40, f);
          p.pelvisRx = lerp(0.34, 0.24, f);
          p.pelvisRy = -0.16;
          p.spineRx = lerp(0.56, 0.44, f);
          p.chestRx = lerp(0.46, 0.34, f);
          p.chestRy = -0.20;
          p.headRx = lerp(0.24, 0.08, f);
          p.headRy = 0.14;
          p.shLRx = lerp(-0.76, -0.64, f); p.shLRz = 0.22; p.elLRx = -0.62;
          p.shRRx = lerp(-0.76, -0.64, f); p.shRRz = -0.22; p.elRRx = -0.62;
          p.hipLRx = -0.74; p.hipLRz = 0.28; p.kneeLRx = 1.12; p.ankleLRx = -0.34;
          p.hipRRx = 0.08; p.hipRRz = -0.28; p.kneeRRx = 0.78; p.ankleRRx = -0.30;
          p.capeLift = lerp(1.26, 0.85, f); p.capeWaveAmp = 0.22;
        }
        applyBossPose(this.solarSkel, p, 0, time, 0, 2.2);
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
        setClampedRGB(
          this.sHammerMagmaMat.color,
          1.64 * magmaK,
          0.64 * magmaK,
          0.11 * magmaK,
          DOMAIN_MAX_HDR,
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
    this.glacialRoot.visible = false;
    this.voidRoot.visible = false;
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
        this.tempestSovereignGroup.position.set(0, -9.0 + silRise, -7.2);
        this.tempestSovereignGroup.rotation.z = 0;
        this.tempestSovereignHalo.rotation.z = time * (2.4 + energyBoost * 1.6);
        this.tCloakMat.opacity = silAlpha * 0.96;
        this.tArmorMat.opacity = silAlpha * 0.98;
        this.tCrownMat.opacity = silAlpha * 0.98;
        this.tVisorMat.opacity = silAlpha;
        const visorK = 0.85 + clamp(energyBoost - 1.0, 0, 1.5) * 0.16;
        setClampedRGB(
          this.tVisorMat.color,
          0.44 * visorK,
          1.38 * visorK,
          1.68 * visorK,
          DOMAIN_MAX_HDR,
        );
        this.tHaloMat.opacity = silAlpha * 0.88;

        // Articulated Storm-Valkyrie Sovereign choreography:
        // Ascending hover -> arched Valkyrie javelin draw-back -> explosive skyward hurl into the clouds!
        const p = this.tempestPose;
        const hover = Math.sin(time * 3.8) * 0.05;
        p.rigY = hover; p.rigRx = 0; p.rigRy = 0; p.rigRz = 0;
        p.pelvisDrop = 0; p.elLRz = 0; p.elRRz = 0;
        p.wrLRx = 0; p.wrLRy = 0; p.wrLRz = 0; p.wrRRx = 0; p.wrRRy = 0; p.wrRRz = 0;
        p.weaponRx = 0; p.weaponRy = 0; p.weaponRz = 0;
        p.hipLRy = 0.14; p.hipRRy = -0.14; p.headRz = 0;

        if (t < TEMPEST_RISE_END) {
          const r = smoothstep(0, TEMPEST_RISE_END, t);
          p.pelvisRx = -0.06; p.pelvisRy = lerp(0.08, 0.14, r); p.pelvisRz = 0;
          p.spineRx = -0.08; p.spineRy = 0.10; p.spineRz = 0;
          p.chestRx = -0.06; p.chestRy = lerp(0.10, 0.16, r); p.chestRz = 0;
          p.headRx = -0.14; p.headRy = -0.22;
          p.shLRx = -0.82; p.shLRy = 0.12; p.shLRz = 0.38; p.elLRx = -1.08;
          p.shRRx = -0.78; p.shRRy = -0.10; p.shRRz = -0.32; p.elRRx = -0.96;
          p.hipLRx = -0.12; p.hipLRz = 0.16; p.kneeLRx = 0.52; p.ankleLRx = 0.35;
          p.hipRRx = -0.74; p.hipRRz = -0.18; p.kneeRRx = 1.18; p.ankleRRx = 0.42;
          p.capeLift = 0.65; p.capeWaveAmp = 0.18;
        } else if (t < TEMPEST_THROW_START) {
          const c = smoothstep(TEMPEST_RISE_END, TEMPEST_THROW_START, t);
          p.pelvisRx = lerp(-0.06, -0.18, c); p.pelvisRy = lerp(0.14, 0.38, c); p.pelvisRz = lerp(0, -0.12, c);
          p.spineRx = lerp(-0.08, -0.34, c); p.spineRy = lerp(0.10, 0.26, c); p.spineRz = lerp(0, -0.10, c);
          p.chestRx = lerp(-0.06, -0.26, c); p.chestRy = lerp(0.16, 0.46, c); p.chestRz = lerp(0, -0.12, c);
          p.headRx = lerp(-0.14, -0.44, c); p.headRy = lerp(-0.22, -0.62, c);
          p.shLRx = lerp(-0.82, -0.38, c); p.shLRy = lerp(0.12, 0.35, c); p.shLRz = lerp(0.38, 1.08, c); p.elLRx = lerp(-1.08, -1.36, c);
          p.shRRx = lerp(-0.78, -2.28, c); p.shRRy = lerp(-0.10, -0.22, c); p.shRRz = lerp(-0.32, -0.36, c); p.elRRx = lerp(-0.96, -0.46, c);
          p.hipLRx = lerp(-0.12, 0.34, c); p.hipLRz = 0.18; p.kneeLRx = lerp(0.52, 0.68, c); p.ankleLRx = 0.42;
          p.hipRRx = lerp(-0.74, -0.92, c); p.hipRRz = -0.20; p.kneeRRx = lerp(1.18, 1.38, c); p.ankleRRx = 0.46;
          p.capeLift = lerp(0.65, 1.05, c); p.capeWaveAmp = 0.24;
        } else if (t < TEMPEST_THROW_END) {
          const u = this._swordProgress;
          const ov = u + Math.sin(u * Math.PI) * 0.10;
          p.pelvisRx = lerp(-0.18, 0.12, u); p.pelvisRy = lerp(0.38, -0.44, ov); p.pelvisRz = lerp(-0.12, 0.14, u);
          p.spineRx = lerp(-0.34, 0.14, u); p.spineRy = lerp(0.26, -0.32, ov); p.spineRz = lerp(-0.10, 0.12, u);
          p.chestRx = lerp(-0.26, -0.24, u); p.chestRy = lerp(0.46, -0.58, ov); p.chestRz = lerp(-0.12, 0.10, u);
          p.headRx = lerp(-0.44, -0.52, u); p.headRy = lerp(-0.62, 0.42, u);
          p.shLRx = lerp(-0.38, -2.92, ov); p.shLRy = lerp(0.35, -0.28, u); p.shLRz = lerp(1.08, 0.18, u); p.elLRx = lerp(-1.36, -0.32, u);
          p.shRRx = lerp(-2.28, 0.48, ov); p.shRRy = -0.18; p.shRRz = lerp(-0.36, -0.58, u); p.elRRx = lerp(-0.46, -0.92, u);
          p.hipLRx = lerp(0.34, -0.68, u); p.hipLRz = 0.20; p.kneeLRx = lerp(0.68, 1.16, u); p.ankleLRx = 0.40;
          p.hipRRx = lerp(-0.92, 0.24, u); p.hipRRz = -0.18; p.kneeRRx = lerp(1.38, 0.58, u); p.ankleRRx = 0.36;
          p.capeLift = 1.32; p.capeWaveAmp = 0.30;
        } else {
          const f = smoothstep(TEMPEST_THROW_END, TEMPEST_SIL_FADE_END, t);
          p.pelvisRx = lerp(0.12, 0.04, f); p.pelvisRy = lerp(-0.44, -0.32, f); p.pelvisRz = 0.10;
          p.spineRx = lerp(0.14, 0.06, f); p.spineRy = -0.24; p.spineRz = 0.08;
          p.chestRx = -0.22; p.chestRy = lerp(-0.58, -0.42, f); p.chestRz = 0.08;
          p.headRx = -0.46; p.headRy = 0.34;
          p.shLRx = lerp(-2.92, -2.68, f); p.shLRy = -0.22; p.shLRz = 0.24; p.elLRx = -0.42;
          p.shRRx = 0.38; p.shRRy = -0.16; p.shRRz = -0.52; p.elRRx = -0.88;
          p.hipLRx = -0.62; p.hipLRz = 0.20; p.kneeLRx = 1.08; p.ankleLRx = 0.38;
          p.hipRRx = 0.20; p.hipRRz = -0.18; p.kneeRRx = 0.54; p.ankleRRx = 0.34;
          p.capeLift = lerp(1.32, 0.96, f); p.capeWaveAmp = 0.24;
        }
        applyBossPose(this.tempestSkel, p, 0, time, 0, 3.6);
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
        setClampedRGB(
          this.tHalberdEdgeMat.color,
          0.32 * edgeK,
          1.26 * edgeK,
          1.66 * edgeK,
          DOMAIN_MAX_HDR,
        );
        this.tHalberdCoreMat.opacity = halberdAlpha * 0.95;
        setClampedRGB(
          this.tHalberdCoreMat.color,
          1.62 * edgeK,
          1.28 * edgeK,
          0.40 * edgeK,
          DOMAIN_MAX_HDR,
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
      this.tEyeCoreMat.opacity = vortexAlpha * 0.56;
      this.tEyeRimMat.opacity = vortexAlpha * 0.92;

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
    this.glacialRoot.visible = false;
    this.voidRoot.visible = false;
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
    this.auraHaloMat.uniforms.uOpacity.value = visAlpha * Math.min(0.88, 0.34 + 0.38 * this.intensity + this.flash * 0.24);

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
        this.cleaveBladeMat.opacity = fade * 0.88;
        this.cleaveTrailMat.opacity = fade * 0.48;
      } else {
        this.cleaveBlade.visible = false;
        this.cleaveTrail.visible = false;
      }

      if (t >= CLEAVE_IMPACT) {
        const uA = clamp((t - CLEAVE_IMPACT) / 1.25, 0, 1);
        const eA = 1 - Math.pow(1 - uA, 3);
        this.shockA.visible = uA < 1;
        this.shockA.scale.setScalar(lerp(12, 265, eA));
        this.shockAMat.opacity = Math.pow(1 - uA, 1.7) * 0.74;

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
      this.swordRingMat.opacity = swordAlpha * 0.92;
      setClampedRGB(this.swordEdgeMat.color, 1.48 * edgeBoost, 0.30 * edgeBoost, 0.68 * edgeBoost, DOMAIN_MAX_HDR);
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

      // Colossal Articulated Cleft-Moon Duelist Silhouette:
      // Coiled iaijutsu crouch -> explosive moon-splitting horizon slash -> low-lunge follow-through!
      const mantleRise = t < SWORD_RISE_END ? lerp(-22, 0, 1 - Math.pow(1 - smoothstep(0, SWORD_RISE_END, t), 2.2)) : 0;
      const mantleDissolve = smoothstep(SWORD_CLEAVE_END, 3.65, t);
      const mantleAlpha = swordAlpha * (1 - mantleDissolve);
      this.mantleGroup.visible = mantleAlpha > 0.01;
      if (this.mantleGroup.visible) {
        this.mantleGroup.position.set(xOff * 0.35, -8.5 + mantleRise + mantleDissolve * 9.5, -7.8);
        this.mantleGroup.rotation.z = 0;
        this.mantleGroup.scale.setScalar(lerp(1.0, 1.18, mantleDissolve));
        this.mantleCloakMat.opacity = mantleAlpha * 0.92;
        this.mantleArmorMat.opacity = mantleAlpha * 0.96;
        this.mantleCrownMat.opacity = mantleAlpha * 0.96;
        const eyeBoost = showGlint || (t >= CLEAVE_START && t < SWORD_CLEAVE_END) ? 1.25 : 1.0;
        setClampedRGB(this.mantleEyeMat.color, 1.52 * eyeBoost, 0.20 * eyeBoost, 0.52 * eyeBoost, DOMAIN_MAX_HDR);
        this.mantleEyeMat.opacity = mantleAlpha;

        const p = this.moonPose;
        const breath = Math.sin(time * 3.6) * 0.03;
        p.rigY = 0; p.rigRx = 0; p.rigRy = 0; p.rigRz = 0;
        p.pelvisRz = 0; p.elLRz = 0; p.elRRz = 0;
        p.wrLRx = 0; p.wrLRy = 0; p.wrLRz = 0; p.wrRRx = 0; p.wrRRy = 0; p.wrRRz = 0;
        p.weaponRx = 0; p.weaponRy = 0; p.weaponRz = 0;
        p.hipLRy = 0.18; p.hipRRy = -0.18; p.headRz = 0;

        if (t < SWORD_RISE_END) {
          const r = smoothstep(0, SWORD_RISE_END, t);
          p.pelvisDrop = lerp(-0.18, -0.24, r) + breath;
          p.pelvisRx = 0.08; p.pelvisRy = lerp(0.10, 0.20, r);
          p.spineRx = 0.14; p.spineRy = lerp(0.08, 0.14, r); p.spineRz = 0;
          p.chestRx = 0.08; p.chestRy = lerp(0.10, 0.18, r); p.chestRz = 0;
          p.headRx = -0.10; p.headRy = -0.35;
          p.shLRx = -0.72; p.shLRy = 0.08; p.shLRz = 0.24; p.elLRx = -1.05;
          p.shRRx = -0.68; p.shRRy = 0.14; p.shRRz = -0.22; p.elRRx = -1.02;
          p.hipLRx = -0.38; p.hipLRz = 0.18; p.kneeLRx = 0.68; p.ankleLRx = -0.26;
          p.hipRRx = 0.12; p.hipRRz = -0.18; p.kneeRRx = 0.54; p.ankleRRx = -0.30;
          p.capeLift = 0.48; p.capeWaveAmp = 0.14;
        } else if (t < CLEAVE_START) {
          const c = smoothstep(SWORD_RISE_END, CLEAVE_START, t);
          p.pelvisDrop = lerp(-0.24, -0.52, c);
          p.pelvisRx = lerp(0.08, 0.22, c); p.pelvisRy = lerp(0.20, 0.42, c);
          p.spineRx = lerp(0.14, 0.28, c); p.spineRy = lerp(0.14, 0.28, c); p.spineRz = lerp(0, -0.14, c);
          p.chestRx = lerp(0.08, 0.18, c); p.chestRy = lerp(0.18, 0.44, c); p.chestRz = lerp(0, -0.16, c);
          p.headRx = lerp(-0.10, -0.26, c); p.headRy = lerp(-0.35, -0.78, c);
          p.shLRx = lerp(-0.72, -1.95, c); p.shLRy = lerp(0.08, 0.35, c); p.shLRz = lerp(0.24, 0.62, c); p.elLRx = lerp(-1.05, -1.28, c);
          p.shRRx = lerp(-0.68, -1.55, c); p.shRRy = lerp(0.14, 0.68, c); p.shRRz = lerp(-0.22, 0.48, c); p.elRRx = lerp(-1.02, -1.35, c);
          p.hipLRx = lerp(-0.38, -0.78, c); p.hipLRz = lerp(0.18, 0.28, c); p.kneeLRx = lerp(0.68, 1.24, c); p.ankleLRx = lerp(-0.26, -0.42, c);
          p.hipRRx = lerp(0.12, -0.24, c); p.hipRRz = lerp(-0.18, -0.26, c); p.kneeRRx = lerp(0.54, 1.02, c); p.ankleRRx = lerp(-0.30, -0.45, c);
          p.capeLift = lerp(0.48, 0.90, c); p.capeWaveAmp = 0.20;
        } else if (t < SWORD_CLEAVE_END) {
          const sw = this._swordProgress;
          const ov = sw + Math.sin(sw * Math.PI) * 0.12;
          p.pelvisDrop = lerp(-0.52, -0.34, sw);
          p.pelvisRx = lerp(0.22, 0.26, sw); p.pelvisRy = lerp(0.42, -0.62, ov);
          p.spineRx = lerp(0.28, 0.34, sw); p.spineRy = lerp(0.28, -0.38, ov); p.spineRz = lerp(-0.14, 0.20, sw);
          p.chestRx = lerp(0.18, 0.22, sw); p.chestRy = lerp(0.44, -0.68, ov); p.chestRz = lerp(-0.16, 0.24, sw);
          p.headRx = lerp(-0.26, -0.14, sw); p.headRy = lerp(-0.78, 0.82, sw);
          p.shLRx = lerp(-1.95, -0.62, ov); p.shLRy = lerp(0.35, -0.85, ov); p.shLRz = lerp(0.62, -0.42, ov); p.elLRx = lerp(-1.28, -0.62, sw);
          p.shRRx = lerp(-1.55, -0.38, ov); p.shRRy = lerp(0.68, -0.65, ov); p.shRRz = lerp(0.48, -0.92, ov); p.elRRx = lerp(-1.35, -0.74, sw);
          p.hipLRx = lerp(-0.78, 0.26, sw); p.hipLRz = 0.28; p.kneeLRx = lerp(1.24, 0.56, sw); p.ankleLRx = -0.24;
          p.hipRRx = lerp(-0.24, -0.72, sw); p.hipRRz = -0.28; p.kneeRRx = lerp(1.02, 1.08, sw); p.ankleRRx = -0.34;
          p.capeLift = 1.18; p.capeWaveAmp = 0.28;
        } else {
          const f = smoothstep(SWORD_CLEAVE_END, SWORD_FADE_END, t);
          p.pelvisDrop = lerp(-0.34, -0.24, f);
          p.pelvisRx = lerp(0.26, 0.16, f); p.pelvisRy = lerp(-0.62, -0.48, f);
          p.spineRx = lerp(0.34, 0.22, f); p.spineRy = lerp(-0.38, -0.28, f); p.spineRz = lerp(0.20, 0.14, f);
          p.chestRx = lerp(0.22, 0.14, f); p.chestRy = lerp(-0.68, -0.52, f); p.chestRz = lerp(0.24, 0.16, f);
          p.headRx = -0.14; p.headRy = lerp(0.82, 0.64, f);
          p.shLRx = -0.62; p.shLRy = -0.76; p.shLRz = -0.34; p.elLRx = -0.68;
          p.shRRx = -0.42; p.shRRy = -0.56; p.shRRz = -0.84; p.elRRx = -0.78;
          p.hipLRx = 0.22; p.hipLRz = 0.26; p.kneeLRx = 0.54; p.ankleLRx = -0.22;
          p.hipRRx = -0.66; p.hipRRz = -0.26; p.kneeRRx = 0.98; p.ankleRRx = -0.30;
          p.capeLift = lerp(1.18, 0.86, f); p.capeWaveAmp = 0.22;
        }
        applyBossPose(this.moonSkel, p, 0, time, 0, 3.2);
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

  /** Overrides the camera during the cutscene (5.4s Sundered Moon, 5.2s Tempest Eye, 5.4s Solar Crucible, 5.4s Glacial Abyssal Spire, or 5.4s The Astral Singularity). Returns true while overriding. */
  applyCamera(
    cam: THREE.PerspectiveCamera,
    basePos: { x: number; y: number; z: number },
    baseYaw: number,
    basePitch: number,
    baseFov: number,
  ): boolean {
    const cutsceneDur = this._domainId === 2
      ? TEMPEST_CUTSCENE_DUR
      : this._domainId === 3
        ? SOLAR_CUTSCENE_DUR
        : this._domainId === 4
          ? GLACIAL_CUTSCENE_DUR
          : this._domainId === 5
            ? VOID_CUTSCENE_DUR
            : CUTSCENE_DUR;
    if (this.phase !== 'cutscene' || this.cutsceneT >= cutsceneDur) return false;
    const t = this.cutsceneT;

    if (this._domainId === 5) {
      // The Astral Singularity 5.4s choreography: sweeps low & gazes skyward as Kāla-Nāśa splits the Event-Horizon Eclipse Ring
      const inBlend = smoothstep(0, 1.30, t);
      const outBlend = smoothstep(3.45, 5.35, t);
      const weight = inBlend * (1 - outBlend);

      const fx = -Math.sin(this.facingYaw);
      const fz = -Math.cos(this.facingYaw);
      const rx = Math.cos(this.facingYaw);
      const rz = -Math.sin(this.facingYaw);

      const pullback = 4.9 + smoothstep(VOID_IMPACT, 2.95, t) * 3.9;
      const sweepSide = Math.sin(t * 0.88) * 2.3;
      const lowDip = -0.40 + smoothstep(VOID_IMPACT, 3.3, t) * 0.58;

      const cineX = basePos.x - fx * pullback + rx * sweepSide;
      const cineY = basePos.y + lowDip;
      const cineZ = basePos.z - fz * pullback + rz * sweepSide;

      const orbitYaw = this.facingYaw + Math.sin(t * 0.88) * 0.09;
      const targetPitch = lerp(0.46, 0.58, smoothstep(1.0, VOID_IMPACT, t));

      let cineFov = baseFov;
      if (t < VOID_IMPACT) {
        cineFov = baseFov - 11.5 * smoothstep(1.45, 2.20, t);
      } else if (t < 2.90) {
        const punch = smoothstep(VOID_IMPACT, 2.34, t);
        const settle = smoothstep(2.40, 2.90, t);
        cineFov = lerp(baseFov - 11.5, baseFov + 15.5, punch) - settle * 6;
      } else {
        cineFov = lerp(baseFov + 9.5, baseFov, smoothstep(2.90, 5.15, t));
      }

      let shakePitch = 0;
      let shakeYaw = 0;
      let shakeRoll = 0;
      if (t >= VOID_IMPACT && t < 3.15) {
        const dtImpact = t - VOID_IMPACT;
        const env = Math.exp(-dtImpact * 5.9);
        shakePitch = env * 0.060 * Math.sin(dtImpact * 58);
        shakeYaw = env * 0.050 * Math.cos(dtImpact * 49);
        shakeRoll = env * 0.074 * Math.sin(dtImpact * 44 + 0.5);
      }

      const px = lerp(basePos.x, cineX, weight);
      const py = lerp(basePos.y, cineY, weight);
      const pz = lerp(basePos.z, cineZ, weight);
      const yaw = lerpAngle(baseYaw, orbitYaw, weight) + shakeYaw;
      const pitch = lerp(basePitch, targetPitch, weight) + shakePitch;
      const roll = (-0.048 * Math.sin(t * 0.88) * weight) + shakeRoll;
      const fov = lerp(baseFov, cineFov, Math.max(weight, smoothstep(1.45, 2.35, t) * (1 - outBlend)));

      cam.position.set(px, py, pz);
      cam.rotation.set(pitch, yaw, roll, 'YXZ');
      if (Math.abs(cam.fov - fov) > 0.01) {
        cam.fov = fov;
        cam.updateProjectionMatrix();
      }
      return true;
    }

    if (this._domainId === 4) {
      // Glacial Abyssal Spire 5.4s choreography: sweeps low & tilts skyward as Nāga-Śīta cleaves the Frozen Aurora Eclipse Crown
      const inBlend = smoothstep(0, 1.30, t);
      const outBlend = smoothstep(3.45, 5.35, t);
      const weight = inBlend * (1 - outBlend);

      const fx = -Math.sin(this.facingYaw);
      const fz = -Math.cos(this.facingYaw);
      const rx = Math.cos(this.facingYaw);
      const rz = -Math.sin(this.facingYaw);

      const pullback = 4.8 + smoothstep(GLACIAL_IMPACT, 2.95, t) * 3.8;
      const sweepSide = Math.sin(t * 0.86) * 2.2;
      const lowDip = -0.38 + smoothstep(GLACIAL_IMPACT, 3.3, t) * 0.56;

      const cineX = basePos.x - fx * pullback + rx * sweepSide;
      const cineY = basePos.y + lowDip;
      const cineZ = basePos.z - fz * pullback + rz * sweepSide;

      const orbitYaw = this.facingYaw + Math.sin(t * 0.86) * 0.085;
      const targetPitch = lerp(0.46, 0.58, smoothstep(1.0, GLACIAL_IMPACT, t));

      let cineFov = baseFov;
      if (t < GLACIAL_IMPACT) {
        cineFov = baseFov - 11 * smoothstep(1.45, 2.20, t);
      } else if (t < 2.90) {
        const punch = smoothstep(GLACIAL_IMPACT, 2.34, t);
        const settle = smoothstep(2.40, 2.90, t);
        cineFov = lerp(baseFov - 11, baseFov + 15, punch) - settle * 6;
      } else {
        cineFov = lerp(baseFov + 9, baseFov, smoothstep(2.90, 5.15, t));
      }

      let shakePitch = 0;
      let shakeYaw = 0;
      let shakeRoll = 0;
      if (t >= GLACIAL_IMPACT && t < 3.15) {
        const dtImpact = t - GLACIAL_IMPACT;
        const env = Math.exp(-dtImpact * 6.0);
        shakePitch = env * 0.058 * Math.sin(dtImpact * 58);
        shakeYaw = env * 0.048 * Math.cos(dtImpact * 49);
        shakeRoll = env * 0.072 * Math.sin(dtImpact * 44 + 0.5);
      }

      const px = lerp(basePos.x, cineX, weight);
      const py = lerp(basePos.y, cineY, weight);
      const pz = lerp(basePos.z, cineZ, weight);
      const yaw = lerpAngle(baseYaw, orbitYaw, weight) + shakeYaw;
      const pitch = lerp(basePitch, targetPitch, weight) + shakePitch;
      const roll = (-0.046 * Math.sin(t * 0.86) * weight) + shakeRoll;
      const fov = lerp(baseFov, cineFov, Math.max(weight, smoothstep(1.45, 2.35, t) * (1 - outBlend)));

      cam.position.set(px, py, pz);
      cam.rotation.set(pitch, yaw, roll, 'YXZ');
      if (Math.abs(cam.fov - fov) > 0.01) {
        cam.fov = fov;
        cam.updateProjectionMatrix();
      }
      return true;
    }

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
    if (this._domainId === 5) {
      // The Astral Singularity: abyssal obsidian-violet zenith, crimson-violet horizon & aurora, dark-core contrast & controlled bloom
      return {
        intensity: this.intensity,
        letterbox: this.letterbox,
        flash: this.flash,
        flashColor: [0.88, 0.24, 0.96],
        bloomBoost: this.intensity * 0.36 + this.flash * 0.24,
        zenith: [0.018, 0.006, 0.048],
        horizon: [0.16, 0.032, 0.19],
        skyLight: [0.14, 0.065, 0.22],
        lightColor: [0.58, 0.20, 0.66],
        aurora: [0.76, 0.16, 0.84],
        tint: [1.04, 0.92, 1.08],
        vignetteBoost: this.intensity * 0.26 + (this.phase === 'cutscene' ? 0.14 : 0),
      };
    }

    if (this._domainId === 4) {
      // Glacial Abyssal Spire: deep glacial-midnight zenith, aurora-cyan horizon, crisp frost skyLight & controlled bloom
      return {
        intensity: this.intensity,
        letterbox: this.letterbox,
        flash: this.flash,
        flashColor: [0.45, 0.92, 1.0],
        bloomBoost: this.intensity * 0.36 + this.flash * 0.24,
        zenith: [0.012, 0.032, 0.095],
        horizon: [0.065, 0.24, 0.34],
        skyLight: [0.12, 0.28, 0.38],
        lightColor: [0.34, 0.72, 0.88],
        aurora: [0.22, 0.84, 0.96],
        tint: [0.88, 0.98, 1.08],
        vignetteBoost: this.intensity * 0.24 + (this.phase === 'cutscene' ? 0.14 : 0),
      };
    }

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
