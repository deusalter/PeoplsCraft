// Pooled, sculpted 3D diegetic NPC halo & guild-emblem renderer.
// Displays compact floating dark-obsidian/bronze filigree halos with role-specific sculpted 3D guild
// emblems above active townsfolk (`ai === 'npc'`). Zero per-frame allocations, clamped HDR (<= 1.8).
import * as THREE from 'three';
import { clamp, smoothstep } from '../core/noise';
import {
  bakeSculptedGeo,
  buildCurvedHornGeo,
  buildLoftedArmorGeo,
  setClampedRGB,
  type RGB,
} from './bossRig';

export const MAX_EMOTES = 12;
export const MAX_EMOTE_HDR = 1.8;

const DESERTER_MAX_HDR = 1.15;
const FADE_OUT_DIST = 22;
const FADE_IN_DIST = 15;
const NEAR_FOCUS_DIST = 4.5;
const HEAD_OFFSET_Y = 2.32;

export type EmoteIconKind =
  | 'compass'
  | 'scales'
  | 'anvil'
  | 'herb'
  | 'gear'
  | 'rune'
  | 'antler'
  | 'crest'
  | 'vessel';

export interface NpcEmoteRole {
  readonly role: string;
  readonly primaryHex: number;
  readonly accentHex: number;
  readonly iconKind: EmoteIconKind;
  readonly maxHdr: number;
}

export interface NpcEmoteMob {
  readonly active: boolean;
  readonly id: number;
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly px: number;
  readonly py: number;
  readonly pz: number;
  readonly def: {
    readonly key: string;
    readonly ai: string;
  };
}

export const NPC_EMOTE_ROLES: Readonly<Record<string, NpcEmoteRole>> = {
  n_wayfinder: {
    role: 'wayfinder',
    primaryHex: 0x34d988,
    accentHex: 0xf5ca54,
    iconKind: 'compass',
    maxHdr: MAX_EMOTE_HDR,
  },
  n_provisioner: {
    role: 'provisioner',
    primaryHex: 0xd97a3e,
    accentHex: 0xf5cb58,
    iconKind: 'scales',
    maxHdr: MAX_EMOTE_HDR,
  },
  n_smith: {
    role: 'smith',
    primaryHex: 0xe6642b,
    accentHex: 0xf6b952,
    iconKind: 'anvil',
    maxHdr: MAX_EMOTE_HDR,
  },
  n_apothecary: {
    role: 'apothecary',
    primaryHex: 0x9e54b0,
    accentHex: 0x45e095,
    iconKind: 'herb',
    maxHdr: MAX_EMOTE_HDR,
  },
  n_tinker: {
    role: 'tinker',
    primaryHex: 0xd99b36,
    accentHex: 0x52daf5,
    iconKind: 'gear',
    maxHdr: MAX_EMOTE_HDR,
  },
  n_runescribe: {
    role: 'runescribe',
    primaryHex: 0x4a82eb,
    accentHex: 0xf5cc62,
    iconKind: 'rune',
    maxHdr: MAX_EMOTE_HDR,
  },
  n_beastcaller: {
    role: 'beastcaller',
    primaryHex: 0x34baa8,
    accentHex: 0xe6dcc2,
    iconKind: 'antler',
    maxHdr: MAX_EMOTE_HDR,
  },
  n_deserter: {
    role: 'deserter',
    primaryHex: 0x9e3e44,
    accentHex: 0x9aa4b2,
    iconKind: 'crest',
    maxHdr: DESERTER_MAX_HDR,
  },
  n_walker: {
    role: 'walker',
    primaryHex: 0xd47b38,
    accentHex: 0xffc66b,
    iconKind: 'vessel',
    maxHdr: MAX_EMOTE_HDR,
  },
};

const ALL_ICON_KINDS: readonly EmoteIconKind[] = [
  'compass',
  'scales',
  'anvil',
  'herb',
  'gear',
  'rune',
  'antler',
  'crest',
  'vessel',
];

const BEZEL_BASE: RGB = [0.10, 0.09, 0.13];
const BEZEL_RIM: RGB = [0.40, 0.35, 0.44];
const PRIMARY_GEO_BASE: RGB = [0.76, 0.78, 0.82];
const PRIMARY_GEO_RIM: RGB = [0.96, 0.98, 1.0];
const ACCENT_GEO_BASE: RGB = [0.78, 0.80, 0.84];
const ACCENT_GEO_RIM: RGB = [0.94, 0.96, 0.98];

const scratchCol = new THREE.Color();

function setClampedHex(
  target: THREE.Color,
  hex: number,
  boost: number,
  floor: number,
  maxCap: number,
): void {
  const cap = Math.min(MAX_EMOTE_HDR, maxCap);
  scratchCol.setHex(hex);
  setClampedRGB(
    target,
    scratchCol.r * boost + floor,
    scratchCol.g * boost + floor,
    scratchCol.b * boost + floor,
    cap,
  );
}

interface EmoteGeoLib {
  readonly all: THREE.BufferGeometry[];
  readonly bezelRing: THREE.BufferGeometry;
  readonly bezelStud: THREE.BufferGeometry;
  readonly haloRim: THREE.BufferGeometry;
  readonly orbiterDiamond: THREE.BufferGeometry;
  // Compass
  readonly compassNeedleLong: THREE.BufferGeometry;
  readonly compassNeedleShort: THREE.BufferGeometry;
  readonly compassInnerRing: THREE.BufferGeometry;
  readonly jewelOcta: THREE.BufferGeometry;
  // Scales
  readonly coinDisc: THREE.BufferGeometry;
  readonly coinRim: THREE.BufferGeometry;
  readonly scalePillar: THREE.BufferGeometry;
  readonly scaleArm: THREE.BufferGeometry;
  readonly scalePan: THREE.BufferGeometry;
  // Anvil
  readonly anvilBody: THREE.BufferGeometry;
  readonly anvilHorn: THREE.BufferGeometry;
  readonly hammerHead: THREE.BufferGeometry;
  readonly hammerHaft: THREE.BufferGeometry;
  // Herb
  readonly herbLeaf: THREE.BufferGeometry;
  readonly herbStem: THREE.BufferGeometry;
  readonly herbDrop: THREE.BufferGeometry;
  // Gear
  readonly gearRim: THREE.BufferGeometry;
  readonly gearTooth: THREE.BufferGeometry;
  readonly gearSpoke: THREE.BufferGeometry;
  readonly gearInnerRing: THREE.BufferGeometry;
  // Rune
  readonly runeCrystal: THREE.BufferGeometry;
  readonly runeArc: THREE.BufferGeometry;
  // Antler
  readonly antlerHorn: THREE.BufferGeometry;
  readonly antlerTine: THREE.BufferGeometry;
  readonly totemCore: THREE.BufferGeometry;
  // Crest
  readonly crestBlade: THREE.BufferGeometry;
  readonly crestBoss: THREE.BufferGeometry;
  readonly crestChevronArc: THREE.BufferGeometry;
  // Vessel
  readonly vesselBody: THREE.BufferGeometry;
  readonly vesselHandle: THREE.BufferGeometry;
  readonly vesselLipRing: THREE.BufferGeometry;
}

function bakeNonIndexed(
  src: THREE.BufferGeometry,
  base: RGB,
  rim: RGB,
  aoStrength = 0.20,
  metallicSpec = 0.28,
): THREE.BufferGeometry {
  const geo = src.index ? src.toNonIndexed() : src;
  if (geo !== src) src.dispose();
  geo.computeVertexNormals();
  return bakeSculptedGeo(geo, base, rim, {
    aoStrength,
    metallicSpec,
    rimStrength: 0.30,
  });
}

function buildEmoteGeoLib(): EmoteGeoLib {
  const all: THREE.BufferGeometry[] = [];
  const track = (g: THREE.BufferGeometry): THREE.BufferGeometry => {
    all.push(g);
    return g;
  };

  // Outer sculpted obsidian/bronze filigree bezel + cardinal studs + inner HDR halo + orbiter diamonds
  const bezelRing = track(
    bakeNonIndexed(new THREE.TorusGeometry(0.24, 0.021, 6, 16), BEZEL_BASE, BEZEL_RIM, 0.24, 0.36),
  );
  const bezelStud = track(
    buildLoftedArmorGeo(
      [
        { y: -0.026, rx: 0.005, rz: 0.005 },
        { y: 0.0, rx: 0.024, rz: 0.020, sideFlare: 0.18 },
        { y: 0.026, rx: 0.005, rz: 0.005 },
      ],
      4,
      BEZEL_BASE,
      BEZEL_RIM,
      { aoStrength: 0.20, metallicSpec: 0.38 },
    ),
  );
  const haloRim = track(new THREE.TorusGeometry(0.205, 0.0085, 5, 24));
  const orbiterDiamond = track(
    buildLoftedArmorGeo(
      [
        { y: -0.036, rx: 0.004, rz: 0.004 },
        { y: 0.0, rx: 0.021, rz: 0.021, sideFlare: 0.16 },
        { y: 0.036, rx: 0.004, rz: 0.004 },
      ],
      4,
      ACCENT_GEO_BASE,
      ACCENT_GEO_RIM,
      { aoStrength: 0.10, metallicSpec: 0.20 },
    ),
  );

  // Shared faceted jewel octahedron
  const jewelOcta = track(
    bakeNonIndexed(new THREE.OctahedronGeometry(0.032, 0), ACCENT_GEO_BASE, ACCENT_GEO_RIM, 0.10, 0.20),
  );

  // 1. Compass (n_wayfinder)
  const compassNeedleLong = track(
    buildLoftedArmorGeo(
      [
        { y: 0.0, rx: 0.024, rz: 0.015, sideFlare: 0.14 },
        { y: 0.045, rx: 0.020, rz: 0.013, sideFlare: 0.12 },
        { y: 0.145, rx: 0.004, rz: 0.004 },
      ],
      4,
      ACCENT_GEO_BASE,
      ACCENT_GEO_RIM,
      { aoStrength: 0.10, metallicSpec: 0.22 },
    ),
  );
  const compassNeedleShort = track(
    buildLoftedArmorGeo(
      [
        { y: 0.0, rx: 0.021, rz: 0.013, sideFlare: 0.14 },
        { y: 0.038, rx: 0.016, rz: 0.011, sideFlare: 0.10 },
        { y: 0.118, rx: 0.004, rz: 0.004 },
      ],
      4,
      PRIMARY_GEO_BASE,
      PRIMARY_GEO_RIM,
      { aoStrength: 0.18, metallicSpec: 0.28 },
    ),
  );
  const compassInnerRing = track(
    bakeNonIndexed(
      new THREE.TorusGeometry(0.082, 0.008, 5, 16),
      PRIMARY_GEO_BASE,
      PRIMARY_GEO_RIM,
      0.16,
      0.30,
    ),
  );

  // 2. Scales & Coin Medallion (n_provisioner)
  const coinDiscRaw = new THREE.CylinderGeometry(0.052, 0.052, 0.020, 8);
  coinDiscRaw.rotateX(Math.PI * 0.5);
  const coinDisc = track(
    bakeNonIndexed(coinDiscRaw, PRIMARY_GEO_BASE, PRIMARY_GEO_RIM, 0.18, 0.30),
  );
  const coinRim = track(new THREE.TorusGeometry(0.054, 0.0085, 5, 16));
  const scalePillar = track(
    buildLoftedArmorGeo(
      [
        { y: -0.115, rx: 0.034, rz: 0.022, sideFlare: 0.12 },
        { y: -0.090, rx: 0.014, rz: 0.012 },
        { y: 0.085, rx: 0.012, rz: 0.012 },
        { y: 0.118, rx: 0.004, rz: 0.004 },
      ],
      6,
      PRIMARY_GEO_BASE,
      PRIMARY_GEO_RIM,
      { aoStrength: 0.20, metallicSpec: 0.28 },
    ),
  );
  const scaleArm = track(
    buildCurvedHornGeo(0.115, 0.014, 0.048, -0.028, 0.008, 5, 5, ACCENT_GEO_BASE, ACCENT_GEO_RIM),
  );
  const scalePan = track(
    buildLoftedArmorGeo(
      [
        { y: -0.020, rx: 0.006, rz: 0.006 },
        { y: -0.006, rx: 0.034, rz: 0.026, sideFlare: 0.12 },
        { y: 0.006, rx: 0.040, rz: 0.030 },
      ],
      6,
      ACCENT_GEO_BASE,
      ACCENT_GEO_RIM,
      { aoStrength: 0.12, metallicSpec: 0.22 },
    ),
  );

  // 3. Anvil & Hammer Crest (n_smith)
  const anvilBody = track(
    buildLoftedArmorGeo(
      [
        { y: -0.095, rx: 0.072, rz: 0.036, sideFlare: 0.16 },
        { y: -0.068, rx: 0.052, rz: 0.028, sideFlare: 0.12 },
        { y: -0.036, rx: 0.036, rz: 0.022 },
        { y: -0.010, rx: 0.082, rz: 0.038, sideFlare: 0.18, frontCrest: 0.012 },
        { y: 0.016, rx: 0.092, rz: 0.040, sideFlare: 0.20 },
      ],
      6,
      PRIMARY_GEO_BASE,
      PRIMARY_GEO_RIM,
      { aoStrength: 0.24, metallicSpec: 0.34 },
    ),
  );
  const anvilHorn = track(
    buildCurvedHornGeo(0.082, 0.024, 0.012, 0.018, 0.0, 5, 5, PRIMARY_GEO_BASE, PRIMARY_GEO_RIM),
  );
  const hammerHead = track(
    buildLoftedArmorGeo(
      [
        { y: -0.054, rx: 0.022, rz: 0.020, sideFlare: 0.14 },
        { y: -0.024, rx: 0.028, rz: 0.024, sideFlare: 0.18 },
        { y: 0.024, rx: 0.028, rz: 0.024, sideFlare: 0.18 },
        { y: 0.056, rx: 0.018, rz: 0.016, sideFlare: 0.16 },
      ],
      6,
      ACCENT_GEO_BASE,
      ACCENT_GEO_RIM,
      { aoStrength: 0.12, metallicSpec: 0.26 },
    ),
  );
  const hammerHaft = track(
    bakeNonIndexed(
      new THREE.CylinderGeometry(0.009, 0.012, 0.125, 6),
      PRIMARY_GEO_BASE,
      PRIMARY_GEO_RIM,
      0.18,
      0.24,
    ),
  );

  // 4. Botanical 3-Leaf Sprig & Alchemical Teardrop (n_apothecary)
  const herbLeaf = track(
    buildLoftedArmorGeo(
      [
        { y: 0.0, rx: 0.008, rz: 0.006 },
        { y: 0.034, rx: 0.034, rz: 0.012, zOff: 0.008, sideFlare: 0.18 },
        { y: 0.078, rx: 0.030, rz: 0.010, zOff: 0.012, sideFlare: 0.16 },
        { y: 0.118, rx: 0.014, rz: 0.006, zOff: 0.006 },
        { y: 0.142, rx: 0.003, rz: 0.003, zOff: -0.002 },
      ],
      6,
      ACCENT_GEO_BASE,
      ACCENT_GEO_RIM,
      { aoStrength: 0.12, metallicSpec: 0.20 },
    ),
  );
  const herbStem = track(
    buildCurvedHornGeo(0.075, 0.011, 0.012, 0.0, 0.006, 4, 5, PRIMARY_GEO_BASE, PRIMARY_GEO_RIM),
  );
  const herbDrop = track(
    buildLoftedArmorGeo(
      [
        { y: -0.052, rx: 0.006, rz: 0.006 },
        { y: -0.034, rx: 0.038, rz: 0.032, sideFlare: 0.14 },
        { y: -0.004, rx: 0.044, rz: 0.036, sideFlare: 0.16, frontCrest: 0.010 },
        { y: 0.032, rx: 0.024, rz: 0.020 },
        { y: 0.068, rx: 0.004, rz: 0.004 },
      ],
      6,
      PRIMARY_GEO_BASE,
      PRIMARY_GEO_RIM,
      { aoStrength: 0.18, metallicSpec: 0.34 },
    ),
  );

  // 5. Clockwork Cogwheel (n_tinker)
  const gearRim = track(
    bakeNonIndexed(
      new THREE.TorusGeometry(0.092, 0.018, 6, 12),
      PRIMARY_GEO_BASE,
      PRIMARY_GEO_RIM,
      0.20,
      0.34,
    ),
  );
  const gearTooth = track(
    buildLoftedArmorGeo(
      [
        { y: -0.005, rx: 0.024, rz: 0.016, sideFlare: 0.10 },
        { y: 0.022, rx: 0.019, rz: 0.014, sideFlare: 0.12 },
        { y: 0.038, rx: 0.013, rz: 0.010 },
      ],
      6,
      PRIMARY_GEO_BASE,
      PRIMARY_GEO_RIM,
      { aoStrength: 0.18, metallicSpec: 0.34 },
    ),
  );
  const gearSpoke = track(
    bakeNonIndexed(
      new THREE.CylinderGeometry(0.008, 0.008, 0.17, 5),
      PRIMARY_GEO_BASE,
      PRIMARY_GEO_RIM,
      0.18,
      0.30,
    ),
  );
  const gearInnerRing = track(new THREE.TorusGeometry(0.050, 0.0075, 5, 16));

  // 6. Floating Runic Octa-Diamond & Twin Scribe Arcs (n_runescribe)
  const runeCrystal = track(
    buildLoftedArmorGeo(
      [
        { y: -0.130, rx: 0.004, rz: 0.004 },
        { y: -0.045, rx: 0.048, rz: 0.034, sideFlare: 0.22 },
        { y: 0.018, rx: 0.054, rz: 0.038, sideFlare: 0.24, frontCrest: 0.010, backCrest: 0.010 },
        { y: 0.068, rx: 0.034, rz: 0.024, sideFlare: 0.16 },
        { y: 0.132, rx: 0.004, rz: 0.004 },
      ],
      4,
      PRIMARY_GEO_BASE,
      PRIMARY_GEO_RIM,
      { aoStrength: 0.16, metallicSpec: 0.34 },
    ),
  );
  const runeArc = track(new THREE.TorusGeometry(0.114, 0.0085, 5, 18, Math.PI * 1.18));

  // 7. Twin Curved Antler Horns & Totem Core (n_beastcaller)
  const antlerHorn = track(
    buildCurvedHornGeo(0.148, 0.022, 0.064, -0.012, 0.018, 6, 5, ACCENT_GEO_BASE, ACCENT_GEO_RIM),
  );
  const antlerTine = track(
    buildCurvedHornGeo(0.068, 0.012, -0.024, 0.008, 0.010, 4, 5, ACCENT_GEO_BASE, ACCENT_GEO_RIM),
  );
  const totemCore = track(
    buildLoftedArmorGeo(
      [
        { y: -0.100, rx: 0.006, rz: 0.006 },
        { y: -0.054, rx: 0.038, rz: 0.028, sideFlare: 0.16 },
        { y: 0.006, rx: 0.046, rz: 0.032, sideFlare: 0.20, frontCrest: 0.014 },
        { y: 0.056, rx: 0.026, rz: 0.020 },
        { y: 0.088, rx: 0.005, rz: 0.005 },
      ],
      6,
      PRIMARY_GEO_BASE,
      PRIMARY_GEO_RIM,
      { aoStrength: 0.20, metallicSpec: 0.28 },
    ),
  );

  // 8. Crossed Desert Crescent / Chevron Crest (n_deserter)
  const crestBlade = track(
    buildCurvedHornGeo(0.165, 0.020, 0.046, -0.018, 0.010, 6, 5, ACCENT_GEO_BASE, ACCENT_GEO_RIM),
  );
  const crestBoss = track(
    buildLoftedArmorGeo(
      [
        { y: -0.088, rx: 0.005, rz: 0.005 },
        { y: -0.030, rx: 0.046, rz: 0.022, sideFlare: 0.18, frontCrest: 0.014 },
        { y: 0.032, rx: 0.056, rz: 0.024, sideFlare: 0.22, frontCrest: 0.016 },
        { y: 0.072, rx: 0.036, rz: 0.018, sideFlare: 0.12 },
        { y: 0.086, rx: 0.008, rz: 0.008 },
      ],
      6,
      PRIMARY_GEO_BASE,
      PRIMARY_GEO_RIM,
      { aoStrength: 0.24, metallicSpec: 0.30 },
    ),
  );
  const crestChevronArc = track(new THREE.TorusGeometry(0.098, 0.008, 5, 14, Math.PI * 0.85));

  // 9. Hearth-Amber Amphora / Waystone Lantern Vessel (n_walker)
  const vesselBody = track(
    buildLoftedArmorGeo(
      [
        { y: -0.118, rx: 0.034, rz: 0.030 },
        { y: -0.094, rx: 0.024, rz: 0.022 },
        { y: -0.032, rx: 0.068, rz: 0.058, sideFlare: 0.12 },
        { y: 0.030, rx: 0.062, rz: 0.052, sideFlare: 0.10 },
        { y: 0.074, rx: 0.028, rz: 0.026 },
        { y: 0.106, rx: 0.046, rz: 0.042, sideFlare: 0.10 },
        { y: 0.118, rx: 0.038, rz: 0.034 },
      ],
      8,
      PRIMARY_GEO_BASE,
      PRIMARY_GEO_RIM,
      { aoStrength: 0.22, metallicSpec: 0.28 },
    ),
  );
  const vesselHandle = track(
    buildCurvedHornGeo(0.082, 0.010, 0.032, -0.012, 0.0, 5, 5, PRIMARY_GEO_BASE, PRIMARY_GEO_RIM),
  );
  const vesselLipRing = track(new THREE.TorusGeometry(0.048, 0.0075, 5, 14));

  return {
    all,
    bezelRing,
    bezelStud,
    haloRim,
    orbiterDiamond,
    compassNeedleLong,
    compassNeedleShort,
    compassInnerRing,
    jewelOcta,
    coinDisc,
    coinRim,
    scalePillar,
    scaleArm,
    scalePan,
    anvilBody,
    anvilHorn,
    hammerHead,
    hammerHaft,
    herbLeaf,
    herbStem,
    herbDrop,
    gearRim,
    gearTooth,
    gearSpoke,
    gearInnerRing,
    runeCrystal,
    runeArc,
    antlerHorn,
    antlerTine,
    totemCore,
    crestBlade,
    crestBoss,
    crestChevronArc,
    vesselBody,
    vesselHandle,
    vesselLipRing,
  };
}

function makeMesh(geo: THREE.BufferGeometry, mat: THREE.Material): THREE.Mesh {
  const m = new THREE.Mesh(geo, mat);
  m.frustumCulled = false;
  return m;
}

function buildRoleIcons(
  geos: EmoteGeoLib,
  primaryMat: THREE.MeshBasicMaterial,
  accentMat: THREE.MeshBasicMaterial,
): Record<EmoteIconKind, THREE.Group> {
  // 1. Compass (n_wayfinder)
  const compass = new THREE.Group();
  compass.frustumCulled = false;
  const nN = makeMesh(geos.compassNeedleLong, accentMat);
  const nS = makeMesh(geos.compassNeedleLong, accentMat);
  nS.rotation.z = Math.PI;
  const nE = makeMesh(geos.compassNeedleShort, primaryMat);
  nE.rotation.z = -Math.PI * 0.5;
  const nW = makeMesh(geos.compassNeedleShort, primaryMat);
  nW.rotation.z = Math.PI * 0.5;
  const cRing = makeMesh(geos.compassInnerRing, primaryMat);
  const cJewel = makeMesh(geos.jewelOcta, accentMat);
  cJewel.position.z = 0.012;
  compass.add(nN, nS, nE, nW, cRing, cJewel);

  // 2. Scales (n_provisioner)
  const scales = new THREE.Group();
  scales.frustumCulled = false;
  const sPillar = makeMesh(geos.scalePillar, primaryMat);
  const sCoin = makeMesh(geos.coinDisc, primaryMat);
  sCoin.position.set(0, -0.015, 0.010);
  const sCoinRim = makeMesh(geos.coinRim, accentMat);
  sCoinRim.position.set(0, -0.015, 0.014);
  const armR = makeMesh(geos.scaleArm, accentMat);
  armR.position.set(0.008, 0.072, 0);
  armR.rotation.z = -1.32;
  const armL = makeMesh(geos.scaleArm, accentMat);
  armL.position.set(-0.008, 0.072, 0);
  armL.scale.x = -1;
  armL.rotation.z = 1.32;
  const panR = makeMesh(geos.scalePan, accentMat);
  panR.position.set(0.104, -0.018, 0);
  const panL = makeMesh(geos.scalePan, accentMat);
  panL.position.set(-0.104, -0.018, 0);
  scales.add(sPillar, sCoin, sCoinRim, armR, armL, panR, panL);

  // 3. Anvil (n_smith)
  const anvil = new THREE.Group();
  anvil.frustumCulled = false;
  const aBody = makeMesh(geos.anvilBody, primaryMat);
  aBody.position.y = -0.012;
  const aHorn = makeMesh(geos.anvilHorn, primaryMat);
  aHorn.position.set(0.068, -0.006, 0);
  aHorn.rotation.z = -Math.PI * 0.48;
  const hammerPivot = new THREE.Group();
  hammerPivot.frustumCulled = false;
  hammerPivot.position.set(-0.010, 0.072, 0.008);
  hammerPivot.rotation.z = -0.52;
  const hHead = makeMesh(geos.hammerHead, accentMat);
  hHead.rotation.z = Math.PI * 0.5;
  hHead.position.y = 0.022;
  const hHaft = makeMesh(geos.hammerHaft, primaryMat);
  hHaft.position.y = -0.036;
  hammerPivot.add(hHead, hHaft);
  const spark = makeMesh(geos.jewelOcta, accentMat);
  spark.position.set(0.026, 0.030, 0.020);
  spark.scale.setScalar(0.68);
  anvil.add(aBody, aHorn, hammerPivot, spark);

  // 4. Herb (n_apothecary)
  const herb = new THREE.Group();
  herb.frustumCulled = false;
  const stem = makeMesh(geos.herbStem, primaryMat);
  stem.position.set(0, -0.115, 0);
  const leafC = makeMesh(geos.herbLeaf, accentMat);
  leafC.position.set(0, -0.020, -0.008);
  const leafL = makeMesh(geos.herbLeaf, accentMat);
  leafL.position.set(-0.014, -0.034, -0.006);
  leafL.rotation.z = 0.62;
  leafL.scale.setScalar(0.88);
  const leafR = makeMesh(geos.herbLeaf, accentMat);
  leafR.position.set(0.014, -0.034, -0.006);
  leafR.rotation.z = -0.62;
  leafR.scale.setScalar(0.88);
  const drop = makeMesh(geos.herbDrop, primaryMat);
  drop.position.set(0, -0.022, 0.022);
  const dropCore = makeMesh(geos.jewelOcta, accentMat);
  dropCore.position.set(0, -0.028, 0.044);
  dropCore.scale.setScalar(0.56);
  herb.add(stem, leafC, leafL, leafR, drop, dropCore);

  // 5. Gear (n_tinker)
  const gear = new THREE.Group();
  gear.frustumCulled = false;
  const gRim = makeMesh(geos.gearRim, primaryMat);
  gear.add(gRim);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const tooth = makeMesh(geos.gearTooth, primaryMat);
    tooth.position.set(Math.cos(a) * 0.104, Math.sin(a) * 0.104, 0);
    tooth.rotation.z = a - Math.PI * 0.5;
    gear.add(tooth);
  }
  for (let i = 0; i < 3; i++) {
    const spoke = makeMesh(geos.gearSpoke, primaryMat);
    spoke.rotation.z = (i / 3) * Math.PI;
    gear.add(spoke);
  }
  const gInner = makeMesh(geos.gearInnerRing, accentMat);
  const gAxle = makeMesh(geos.jewelOcta, accentMat);
  gAxle.scale.setScalar(1.08);
  gear.add(gInner, gAxle);

  // 6. Rune (n_runescribe)
  const rune = new THREE.Group();
  rune.frustumCulled = false;
  const rCrys = makeMesh(geos.runeCrystal, primaryMat);
  const rArcA = makeMesh(geos.runeArc, accentMat);
  rArcA.rotation.set(0.45, 0.35, 0.35);
  const rArcB = makeMesh(geos.runeArc, accentMat);
  rArcB.rotation.set(-0.45, -0.35, Math.PI + 0.35);
  const rTop = makeMesh(geos.jewelOcta, accentMat);
  rTop.position.set(0, 0.146, 0);
  rTop.scale.setScalar(0.52);
  const rBot = makeMesh(geos.jewelOcta, accentMat);
  rBot.position.set(0, -0.146, 0);
  rBot.scale.setScalar(0.52);
  rune.add(rCrys, rArcA, rArcB, rTop, rBot);

  // 7. Antler (n_beastcaller)
  const antler = new THREE.Group();
  antler.frustumCulled = false;
  const hornR = makeMesh(geos.antlerHorn, accentMat);
  hornR.position.set(0.026, -0.028, 0);
  hornR.rotation.z = -0.16;
  const tineR = makeMesh(geos.antlerTine, accentMat);
  tineR.position.set(0.072, 0.036, 0.006);
  tineR.rotation.z = 0.24;
  const hornL = makeMesh(geos.antlerHorn, accentMat);
  hornL.position.set(-0.026, -0.028, 0);
  hornL.scale.x = -1;
  hornL.rotation.z = 0.16;
  const tineL = makeMesh(geos.antlerTine, accentMat);
  tineL.position.set(-0.072, 0.036, 0.006);
  tineL.scale.x = -1;
  tineL.rotation.z = -0.24;
  const tCore = makeMesh(geos.totemCore, primaryMat);
  tCore.position.set(0, -0.015, 0.006);
  const tGem = makeMesh(geos.jewelOcta, accentMat);
  tGem.position.set(0, -0.008, 0.034);
  tGem.scale.setScalar(0.62);
  antler.add(hornR, tineR, hornL, tineL, tCore, tGem);

  // 8. Crest (n_deserter)
  const crest = new THREE.Group();
  crest.frustumCulled = false;
  const bladeR = makeMesh(geos.crestBlade, accentMat);
  bladeR.position.set(-0.056, -0.088, -0.008);
  bladeR.rotation.z = -0.48;
  const bladeL = makeMesh(geos.crestBlade, accentMat);
  bladeL.position.set(0.056, -0.088, -0.008);
  bladeL.scale.x = -1;
  bladeL.rotation.z = 0.48;
  const boss = makeMesh(geos.crestBoss, primaryMat);
  boss.position.set(0, 0.002, 0.012);
  const chev = makeMesh(geos.crestChevronArc, accentMat);
  chev.position.set(0, -0.012, 0.004);
  chev.rotation.z = Math.PI + 0.24;
  crest.add(bladeR, bladeL, boss, chev);

  // 9. Vessel (n_walker)
  const vessel = new THREE.Group();
  vessel.frustumCulled = false;
  const vBody = makeMesh(geos.vesselBody, primaryMat);
  const vHandleR = makeMesh(geos.vesselHandle, primaryMat);
  vHandleR.position.set(0.048, -0.016, 0);
  vHandleR.rotation.z = -0.18;
  const vHandleL = makeMesh(geos.vesselHandle, primaryMat);
  vHandleL.position.set(-0.048, -0.016, 0);
  vHandleL.scale.x = -1;
  vHandleL.rotation.z = 0.18;
  const vLip = makeMesh(geos.vesselLipRing, accentMat);
  vLip.position.set(0, 0.106, 0);
  vLip.rotation.x = Math.PI * 0.5;
  const vFlame = makeMesh(geos.jewelOcta, accentMat);
  vFlame.position.set(0, 0.005, 0.054);
  vFlame.scale.set(0.75, 1.25, 0.65);
  vessel.add(vBody, vHandleR, vHandleL, vLip, vFlame);

  const map: Record<EmoteIconKind, THREE.Group> = {
    compass,
    scales,
    anvil,
    herb,
    gear,
    rune,
    antler,
    crest,
    vessel,
  };
  for (let i = 0; i < ALL_ICON_KINDS.length; i++) {
    map[ALL_ICON_KINDS[i]].visible = false;
  }
  return map;
}

interface EmoteSlot {
  mobId: number;
  iconKind: EmoteIconKind | null;
  focus: number;
  root: THREE.Group;
  frame: THREE.Group;
  emblemPivot: THREE.Group;
  orbiterA: THREE.Mesh;
  orbiterB: THREE.Mesh;
  icons: Record<EmoteIconKind, THREE.Group>;
  bezelMat: THREE.MeshBasicMaterial;
  haloMat: THREE.MeshBasicMaterial;
  primaryMat: THREE.MeshBasicMaterial;
  accentMat: THREE.MeshBasicMaterial;
}

export class NpcEmoteView {
  readonly group = new THREE.Group();
  private readonly geos: EmoteGeoLib;
  private readonly mats: THREE.Material[] = [];
  private readonly slots: EmoteSlot[] = [];
  private readonly candMobs: (NpcEmoteMob | null)[] = new Array<NpcEmoteMob | null>(MAX_EMOTES).fill(null);
  private readonly candDists = new Float32Array(MAX_EMOTES);
  private readonly candPriority = new Uint8Array(MAX_EMOTES);
  private _activeCount = 0;

  constructor() {
    this.group.frustumCulled = false;
    this.geos = buildEmoteGeoLib();

    for (let i = 0; i < MAX_EMOTES; i++) {
      const bezelMat = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        vertexColors: true,
        transparent: true,
        opacity: 0.92,
      });
      const haloMat = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.62,
        depthWrite: false,
        toneMapped: false,
      });
      const primaryMat = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        vertexColors: true,
        transparent: true,
        opacity: 0.94,
      });
      const accentMat = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        vertexColors: true,
        transparent: true,
        opacity: 0.84,
        depthWrite: false,
        toneMapped: false,
      });
      this.mats.push(bezelMat, haloMat, primaryMat, accentMat);

      const root = new THREE.Group();
      root.frustumCulled = false;
      root.visible = false;

      // Sculpted dark-core outer bezel + cardinal clasps + thin inner HDR halo rim
      const frame = new THREE.Group();
      frame.frustumCulled = false;
      const bezelMesh = makeMesh(this.geos.bezelRing, bezelMat);
      frame.add(bezelMesh);
      for (let c = 0; c < 4; c++) {
        const ang = c * Math.PI * 0.5;
        const stud = makeMesh(this.geos.bezelStud, bezelMat);
        stud.position.set(Math.cos(ang) * 0.246, Math.sin(ang) * 0.246, 0.008);
        stud.rotation.z = ang;
        frame.add(stud);
      }
      const haloMesh = makeMesh(this.geos.haloRim, haloMat);
      frame.add(haloMesh);
      root.add(frame);

      // Two tiny orbiting faceted filigree diamonds
      const orbiterA = makeMesh(this.geos.orbiterDiamond, accentMat);
      const orbiterB = makeMesh(this.geos.orbiterDiamond, accentMat);
      root.add(orbiterA, orbiterB);

      // Pre-built role-specific sculpted 3D guild emblems
      const emblemPivot = new THREE.Group();
      emblemPivot.frustumCulled = false;
      const icons = buildRoleIcons(this.geos, primaryMat, accentMat);
      for (let k = 0; k < ALL_ICON_KINDS.length; k++) {
        emblemPivot.add(icons[ALL_ICON_KINDS[k]]);
      }
      root.add(emblemPivot);

      this.group.add(root);
      this.slots.push({
        mobId: 0,
        iconKind: null,
        focus: 0,
        root,
        frame,
        emblemPivot,
        orbiterA,
        orbiterB,
        icons,
        bezelMat,
        haloMat,
        primaryMat,
        accentMat,
      });
    }
  }

  get activeCount(): number {
    return this._activeCount;
  }

  update(
    dt: number,
    time: number,
    mobs: readonly NpcEmoteMob[],
    alpha: number,
    px: number,
    py: number,
    pz: number,
    targetMobId = 0,
  ): void {
    const a = clamp(alpha, 0, 1);
    let count = 0;

    // Gather up to MAX_EMOTES eligible townsfolk within FADE_OUT_DIST (zero per-frame allocations)
    for (let i = 0; i < mobs.length; i++) {
      const m = mobs[i];
      if (!m.active || m.def.ai !== 'npc') continue;
      if (!NPC_EMOTE_ROLES[m.def.key]) continue;

      const mx = m.px + (m.x - m.px) * a;
      const my = m.py + (m.y - m.py) * a;
      const mz = m.pz + (m.z - m.pz) * a;
      const dist = Math.hypot(mx - px, my - py, mz - pz);
      if (dist >= FADE_OUT_DIST) continue;

      const pri = m.id === targetMobId ? 1 : 0;
      if (count < MAX_EMOTES) {
        this.candMobs[count] = m;
        this.candDists[count] = dist;
        this.candPriority[count] = pri;
        count++;
      } else {
        // Replace farthest non-priority candidate if this NPC is closer or targeted
        let worstIdx = -1;
        let worstDist = -1;
        for (let j = 0; j < MAX_EMOTES; j++) {
          if (this.candPriority[j] > pri) continue;
          if (pri > this.candPriority[j] || this.candDists[j] > worstDist) {
            worstDist = this.candDists[j];
            worstIdx = j;
            if (pri > this.candPriority[j]) break;
          }
        }
        if (worstIdx >= 0 && (pri > this.candPriority[worstIdx] || dist < worstDist)) {
          this.candMobs[worstIdx] = m;
          this.candDists[worstIdx] = dist;
          this.candPriority[worstIdx] = pri;
        }
      }
    }

    this._activeCount = count;
    const easeK = dt > 0 ? 1 - Math.exp(-dt * 9) : 1;

    for (let i = 0; i < count; i++) {
      const m = this.candMobs[i]!;
      const dist = this.candDists[i];
      const role = NPC_EMOTE_ROLES[m.def.key];
      const slot = this.slots[i];

      const mx = m.px + (m.x - m.px) * a;
      const my = m.py + (m.y - m.py) * a;
      const mz = m.pz + (m.z - m.pz) * a;

      const distT = smoothstep(FADE_OUT_DIST, FADE_IN_DIST, dist);
      const nearT = smoothstep(NEAR_FOCUS_DIST, 2.2, dist);
      const targetFocus = Math.max(m.id === targetMobId ? 1 : 0, nearT * 0.85);

      if (slot.mobId !== m.id || dt <= 0) {
        slot.mobId = m.id;
        slot.focus = targetFocus;
      } else {
        slot.focus += (targetFocus - slot.focus) * easeK;
      }

      if (slot.iconKind !== role.iconKind) {
        if (slot.iconKind !== null) slot.icons[slot.iconKind].visible = false;
        slot.icons[role.iconKind].visible = true;
        slot.iconKind = role.iconKind;
      }

      const focus = slot.focus;
      const phase = ((m.id * 1.6180339) % 1) * Math.PI * 2;
      const bob = Math.sin(time * 2.1 + phase) * 0.045;
      const focusLift = focus * 0.085;

      slot.root.position.set(mx, my + HEAD_OFFSET_Y + bob + focusLift, mz);

      // Smoothly orient toward player XZ with gentle harmonic breathing sway
      const yawToPlayer = Math.atan2(px - mx, pz - mz);
      slot.root.rotation.set(
        Math.sin(time * 1.2 + phase) * 0.05,
        yawToPlayer + Math.sin(time * 1.45 + phase) * 0.14,
        Math.cos(time * 1.1 + phase) * 0.035,
      );

      // Compact mid-range scale (~0.85), rising gracefully to ~1.04 when targeted or close
      const baseScale = 0.85 + 0.19 * focus;
      slot.root.scale.setScalar(baseScale * (0.25 + 0.75 * distT));

      // Subtle frame tilt & emblem poise
      slot.frame.rotation.z = Math.sin(time * 0.85 + phase) * 0.06;
      if (role.iconKind === 'gear') {
        slot.emblemPivot.rotation.set(0, Math.sin(time * 1.5 + phase) * 0.12, time * 0.55 + phase);
      } else {
        slot.emblemPivot.rotation.set(
          Math.sin(time * 1.3 + phase) * 0.06,
          Math.sin(time * 1.7 + phase) * 0.18,
          0,
        );
      }

      // Two tiny orbiting faceted filigree diamonds drifting around the bezel
      const orbAng = time * 1.35 + phase;
      const orbRad = 0.292 + focus * 0.018;
      slot.orbiterA.position.set(
        Math.cos(orbAng) * orbRad,
        Math.sin(orbAng) * orbRad,
        Math.sin(orbAng * 2.0) * 0.036,
      );
      slot.orbiterA.rotation.set(time * 1.9 + phase, orbAng, time * 1.4);

      const orbAngB = orbAng + Math.PI;
      slot.orbiterB.position.set(
        Math.cos(orbAngB) * orbRad,
        Math.sin(orbAngB) * orbRad,
        Math.sin(orbAngB * 2.0) * 0.036,
      );
      slot.orbiterB.rotation.set(-time * 1.7 - phase, orbAngB, -time * 1.3);

      // Apply opacity & strictly clamped HDR colors (<= role.maxHdr <= MAX_EMOTE_HDR)
      const hdrScale = role.maxHdr / MAX_EMOTE_HDR;
      slot.bezelMat.opacity = 0.92 * distT;
      slot.primaryMat.opacity = 0.94 * distT;
      slot.haloMat.opacity = (0.62 + 0.24 * focus) * distT;
      slot.accentMat.opacity = (0.82 + 0.16 * focus) * distT;

      // Primary sculpted body stays crisp & tone-mapped (no bloom washout)
      setClampedHex(slot.primaryMat.color, role.primaryHex, 0.96 + 0.12 * focus, 0.04, 1.10);
      // Inner HDR halo rim & filigree accent strictly clamped <= role.maxHdr (<= 1.8, deserter <= 1.15)
      setClampedHex(
        slot.haloMat.color,
        role.accentHex,
        (1.16 + 0.34 * focus) * hdrScale,
        0.04 * hdrScale,
        role.maxHdr,
      );
      setClampedHex(
        slot.accentMat.color,
        role.accentHex,
        (1.24 + 0.34 * focus) * hdrScale,
        0.05 * hdrScale,
        role.maxHdr,
      );

      slot.root.visible = true;
    }

    for (let i = count; i < MAX_EMOTES; i++) {
      const slot = this.slots[i];
      if (slot.root.visible) slot.root.visible = false;
      slot.mobId = 0;
      this.candMobs[i] = null;
    }
  }

  /** Dispose all instance-owned geometries and materials cleanly. */
  dispose(): void {
    for (let i = 0; i < this.geos.all.length; i++) {
      this.geos.all[i].dispose();
    }
    for (let i = 0; i < this.mats.length; i++) {
      this.mats[i].dispose();
    }
    this._activeCount = 0;
  }
}
