// Sculpted 3D Crucible Trial & Boss Rush view:
// 1. Pooled nearby `trial_altar` obsidian & brushed-gold sculpted pedestals with hovering keystones.
// 2. Active Holographic Challenge Gate: twin floating obsidian-gold obelisk pylons, curved arch
//    crown horns, floating winged apex keystone, dark-core HDR arched portal curtain, 3 tilted
//    gyroscopic astrolabe rune rings with 4 modifier crest crystals, up to 6 diegetic wave-counter
//    energy pillars, and pulsing dark-core ground arena boundary ring.
// 3. Dark-core + HDR-rim activation & clear burst pool (expanding shockwave ring, rising vertical
//    shock-sheath, and 8 radial sculpted obsidian-gold energy shards).
import * as THREE from 'three';
import { clamp, lerp, smoothstep } from '../core/noise';
import { B } from '../data/blocks';
import { makeRuneFieldMat } from './artView';
import {
  bakeSculptedGeo,
  buildCurvedHornGeo,
  buildCurvedPlateGeo,
  buildLoftedArmorGeo,
  easeOutBack,
  easeOutExpo,
  setClampedRGB,
  type RGB,
} from './bossRig';

export interface TrialSyncState {
  active: boolean;
  tierIdx: number;
  wave: number;
  totalWaves: number;
  x: number;
  y: number;
  z: number;
  radius: number;
  modMask: number;
  colorHex: number;
}

export interface TrialWorldReader {
  getBlock(x: number, y: number, z: number): number;
}

const MAX_PEDESTALS = 12;
const MAX_WAVE_PILLARS = 6;
const MAX_BURSTS = 4;
const BURST_SHARD_COUNT = 8;
const SCAN_R = 22;
const SCAN_Y = 8;
const SCAN_INTERVAL = 0.6;
const DISSOLVE_DURATION = 2.5;
const EMERGE_DURATION = 0.72;
const BURST_DURATION = 1.15;

// Tier accent palette: Meadow, Hollow, Rift, Mythic, Boss Rush
const TIER_COLORS: readonly number[] = [
  0x5ee88a,
  0xc86aff,
  0x58e4ff,
  0xffc448,
  0xff5a6a,
];

const DEFAULT_AMBER_HEX = 0xffc448;

// Sculpted armor / architecture vertex-bake palettes
const OBSIDIAN_BASE: RGB = [0.075, 0.072, 0.115];
const OBSIDIAN_RIM: RGB = [0.34, 0.30, 0.44];
const OBSIDIAN_DEEP_BASE: RGB = [0.055, 0.052, 0.088];
const OBSIDIAN_DEEP_RIM: RGB = [0.29, 0.25, 0.40];
const GOLD_BASE: RGB = [0.64, 0.45, 0.16];
const GOLD_RIM: RGB = [1.0, 0.87, 0.48];
const CRYSTAL_BASE: RGB = [0.80, 0.86, 0.94];
const CRYSTAL_RIM: RGB = [1.0, 1.0, 1.0];

const scratchCol = new THREE.Color();

function resolveTierColor(tierIdx: number, colorHex: number): number {
  if (colorHex > 0) return colorHex;
  return TIER_COLORS[clamp(Math.floor(tierIdx), 0, TIER_COLORS.length - 1)];
}

function setClampedHex(
  target: THREE.Color,
  hex: number,
  boost: number,
  floor = 0.04,
  maxVal = 2.2,
): void {
  scratchCol.setHex(hex);
  const cap = Math.min(maxVal, 2.2);
  setClampedRGB(
    target,
    scratchCol.r * boost + floor,
    scratchCol.g * boost + floor,
    scratchCol.b * boost + floor,
    cap,
  );
}

function setDarkCoreHex(target: THREE.Color, hex: number, scale = 0.14): void {
  scratchCol.setHex(hex);
  setClampedRGB(
    target,
    0.025 + scratchCol.r * scale,
    0.02 + scratchCol.g * scale,
    0.04 + scratchCol.b * scale,
    0.45,
  );
}

function countModBits(mask: number): number {
  let m = mask & 0xf;
  let n = 0;
  while (m > 0) {
    n += m & 1;
    m >>= 1;
  }
  return n;
}

// ============================================================================
// Dark-Core + Clamped HDR-Rim Custom GLSL Shaders (NormalBlending Only)
// ============================================================================

const PORTAL_CURTAIN_VERT = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const PORTAL_CURTAIN_FRAG = /* glsl */ `
uniform vec3 uAccentColor;
uniform vec3 uCoreColor;
uniform float uTime;
uniform float uProgress;
uniform float uOpacity;
uniform float uIntensity;
varying vec2 vUv;

float hash21(vec2 p) {
  p = fract(p * vec2(127.1, 311.7));
  p += dot(p, p + 34.53);
  return fract(p.x * p.y);
}

float vnoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float a = hash21(i);
  float b = hash21(i + vec2(1.0, 0.0));
  float c = hash21(i + vec2(0.0, 1.0));
  float d = hash21(i + vec2(1.0, 1.0));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}

float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.52;
  for (int i = 0; i < 3; i++) {
    v += a * vnoise(p);
    p = p * 2.05 + vec2(11.3, 7.1);
    a *= 0.5;
  }
  return v;
}

mat2 rot2(float a) {
  float c = cos(a);
  float s = sin(a);
  return mat2(c, -s, s, c);
}

void main() {
  // Arched Gothic/Crucible portal silhouette inside the twin obelisk pylons
  float px = (vUv.x - 0.5) * 2.0;
  float py = vUv.y;
  if (py < 0.03 || py > 0.98) discard;

  float shoulderY = 0.56;
  float halfW = mix(0.84, 0.94, smoothstep(0.03, shoulderY, py));
  if (py > shoulderY) {
    float t = clamp((py - shoulderY) / (0.97 - shoulderY), 0.0, 1.0);
    halfW = 0.94 * pow(max(0.0, 1.0 - t * t), 0.72);
  }
  float dSide = abs(px) - halfW;
  float dBot = 0.03 - py;
  float dTop = py - 0.97;
  float sdf = max(dSide, max(dBot, dTop));
  if (sdf > 0.0) discard;

  float inDist = -sdf;
  float speed = 1.0 + uIntensity * 0.65;

  // Swirling dark-obsidian vortex core
  vec2 cp = vec2(px, (py - 0.47) * 1.18);
  float rad = length(cp);
  float ang = atan(cp.y, cp.x);
  float swirlA = ang + (2.6 - rad * 2.1) - uTime * 1.35 * speed;
  float vortexN = fbm(vec2(cos(swirlA) * 2.2 + rad * 3.0, sin(swirlA) * 2.2 - uTime * 0.85 * speed));
  float spiralVein = pow(max(0.0, sin(swirlA * 4.0 + vortexN * 3.6) * 0.5 + 0.5), 5.0);

  // Concentric geometric rune rings & rotating tick filigree
  float ring1 = 1.0 - smoothstep(0.005, 0.018, abs(rad - 0.25));
  float ring2 = 1.0 - smoothstep(0.005, 0.016, abs(rad - 0.44));
  float ring3 = 1.0 - smoothstep(0.004, 0.015, abs(rad - 0.62));
  float ticks1 = smoothstep(0.84, 0.96, cos((ang + uTime * 0.75 * speed) * 16.0)) *
                 step(0.26, rad) * step(rad, 0.31);
  float ticks2 = smoothstep(0.86, 0.97, cos((ang - uTime * 0.95 * speed) * 24.0)) *
                 step(0.45, rad) * step(rad, 0.50);

  // Subtle octagonal rune diamond inside the center
  vec2 rp = rot2(uTime * 0.42 * speed) * cp;
  float oct = max(max(abs(rp.x), abs(rp.y)), (abs(rp.x) + abs(rp.y)) * 0.7071);
  float octRing = (1.0 - smoothstep(0.005, 0.016, abs(oct - 0.34))) * step(rad, 0.52);

  // Vertical holographic energy scanlines rising cleanly
  float scanFine = 0.5 + 0.5 * sin(py * 96.0 - uTime * 8.0 * speed);
  float scanBand = pow(max(0.0, sin(py * 18.0 - uTime * 3.2 * speed) * 0.5 + 0.5), 4.0);
  float scanLines = (scanFine * 0.14 + scanBand * 0.22) * smoothstep(0.02, 0.16, inDist);

  // Razor-sharp HDR-rimmed arch boundary & inset border
  float outerRim = 1.0 - smoothstep(0.0, 0.055, inDist);
  float innerTrim = 1.0 - smoothstep(0.004, 0.016, abs(inDist - 0.095));
  float apexFlare = (1.0 - smoothstep(0.0, 0.24, length(vec2(px, py - 0.93)))) * outerRim;

  // Clean procedural dissolve erosion as uProgress advances 0 -> 1
  float erode = clamp(uProgress, 0.0, 1.0);
  float erodeField = vortexN * 0.65 + (1.0 - py) * 0.35;
  float erodeMask = smoothstep(erode * 1.12 - 0.12, erode * 1.12 + 0.08, erodeField);
  float erodeRim = smoothstep(0.0, 0.22, erodeMask) * (1.0 - smoothstep(0.22, 0.65, erodeMask)) * step(0.01, erode);

  float runeMask = clamp(
    ring1 * 0.9 + ring2 * 0.85 + ring3 * 0.65 +
    ticks1 * 0.8 + ticks2 * 0.75 + octRing * 0.85,
    0.0, 1.0
  );
  float accentMask = clamp(
    outerRim * 1.15 + innerTrim * 0.72 + runeMask * 0.92 +
    spiralVein * 0.42 + scanLines + apexFlare * 0.5 + erodeRim * 1.25,
    0.0, 1.0
  );

  // Dark obsidian void interior contrasted against crisp clamped HDR edges
  vec3 obsidianCore = uCoreColor * (0.36 + 0.32 * vortexN) * (0.65 + 0.35 * smoothstep(0.0, 0.55, rad));
  vec3 hdrRim = uAccentColor * (1.42 + 0.22 * uIntensity + outerRim * 0.32);
  vec3 col = mix(obsidianCore, hdrRim, smoothstep(0.14, 0.82, accentMask));
  col = min(col, vec3(2.05));

  float coreAlpha = 0.58 + 0.16 * vortexN;
  float alpha = clamp(mix(coreAlpha, 0.96, accentMask), 0.0, 0.97) * erodeMask * clamp(uOpacity, 0.0, 1.0);
  if (alpha < 0.01) discard;
  gl_FragColor = vec4(col, alpha);
}
`;

const PILLAR_BEAM_VERT = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const PILLAR_BEAM_FRAG = /* glsl */ `
uniform vec3 uAccentColor;
uniform vec3 uCoreColor;
uniform float uTime;
uniform float uActive;
uniform float uOpacity;
varying vec2 vUv;

void main() {
  float vFade = smoothstep(0.0, 0.10, vUv.y) * (1.0 - smoothstep(0.68, 1.0, vUv.y));
  if (vFade < 0.01) discard;

  float a = vUv.x * 6.2831853;
  float h1 = sin(a * 2.0 + vUv.y * 11.0 - uTime * 5.2) * 0.5 + 0.5;
  float h2 = sin(a * 3.0 - vUv.y * 8.0 - uTime * 3.8) * 0.5 + 0.5;
  float ribbon = pow(max(h1, 0.0001), 4.0) * 0.85 + pow(max(h2, 0.0001), 5.0) * 0.55;
  float verticalRibs = pow(max(abs(cos(a * 4.0)), 0.0001), 6.0) * 0.45;
  float pulse = 0.5 + 0.5 * sin(vUv.y * 16.0 - uTime * 7.5);

  float rimAmt = clamp(ribbon + verticalRibs * (0.45 + 0.55 * pulse), 0.0, 1.0);
  float lit = clamp(uActive, 0.0, 1.0);

  vec3 darkBody = uCoreColor * (0.34 + 0.18 * lit);
  vec3 brightRim = uAccentColor * (0.42 + 1.24 * lit);
  vec3 col = mix(darkBody, brightRim, smoothstep(0.18, 0.82, rimAmt));
  col = min(col, vec3(2.0));

  float baseAlpha = mix(0.10, 0.72, lit);
  float alpha = vFade * clamp(baseAlpha * (0.48 + 0.72 * rimAmt), 0.0, 0.92) * clamp(uOpacity, 0.0, 1.0);
  if (alpha < 0.01) discard;
  gl_FragColor = vec4(col, alpha);
}
`;

const BURST_RING_VERT = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const BURST_RING_FRAG = /* glsl */ `
uniform vec3 uAccentColor;
uniform vec3 uCoreColor;
uniform float uTime;
uniform float uProgress;
uniform float uOpacity;
varying vec2 vUv;

void main() {
  vec2 p = (vUv - 0.5) * 2.0;
  float r = length(p);
  if (r > 1.0 || r < 0.44) discard;

  float a = atan(p.y, p.x);
  float prog = clamp(uProgress, 0.0, 1.0);
  float bandIn = mix(0.56, 0.78, prog);
  float bandOut = 0.98;
  float bandMask = smoothstep(bandIn - 0.05, bandIn + 0.03, r) * (1.0 - smoothstep(bandOut - 0.03, bandOut, r));

  // Pitch-obsidian shock trough flanked by razor-sharp HDR leading & trailing rims
  float outerRim = smoothstep(bandOut - 0.09, bandOut - 0.025, r) * (1.0 - smoothstep(bandOut - 0.02, bandOut, r));
  float innerRim = 1.0 - smoothstep(0.0, 0.045, abs(r - (bandIn + 0.035)));
  float teeth = smoothstep(0.68, 0.95, cos(a * 16.0 + uTime * 7.0)) *
                smoothstep(bandIn, bandOut - 0.04, r) * (1.0 - smoothstep(bandOut - 0.06, bandOut, r));

  float edgeMask = clamp(outerRim * 1.2 + innerRim * 0.85 + teeth * 0.72, 0.0, 1.0);
  vec3 col = mix(uCoreColor * 0.34, uAccentColor * 1.68, smoothstep(0.12, 0.78, edgeMask));
  col = min(col, vec3(2.05));

  float fade = 1.0 - smoothstep(0.55, 1.0, prog);
  float alpha = bandMask * mix(0.76, 0.96, edgeMask) * fade * clamp(uOpacity, 0.0, 1.0);
  if (alpha < 0.01) discard;
  gl_FragColor = vec4(col, alpha);
}
`;

const BURST_SHEATH_VERT = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const BURST_SHEATH_FRAG = /* glsl */ `
uniform vec3 uAccentColor;
uniform vec3 uCoreColor;
uniform float uTime;
uniform float uProgress;
uniform float uOpacity;
varying vec2 vUv;

void main() {
  float prog = clamp(uProgress, 0.0, 1.0);
  float a = vUv.x * 6.2831853;
  float streak = pow(max(0.0, sin(a * 8.0 + vUv.y * 6.0 - uTime * 9.0) * 0.5 + 0.5), 4.0);
  float crestY = mix(0.12, 0.94, prog);
  float crest = 1.0 - smoothstep(0.0, 0.14, abs(vUv.y - crestY));
  float vMask = smoothstep(0.0, 0.08, vUv.y) * (1.0 - smoothstep(crestY + 0.04, min(1.0, crestY + 0.24), vUv.y));
  float tailFade = smoothstep(max(0.0, crestY - 0.62), crestY, vUv.y);
  float mask = vMask * tailFade;
  if (mask < 0.01) discard;

  float rimAmt = clamp(crest * 0.95 + streak * 0.72, 0.0, 1.0);
  vec3 col = mix(uCoreColor * 0.22, uAccentColor * 1.55, smoothstep(0.28, 0.88, rimAmt));
  col = min(col, vec3(1.95));

  float fade = 1.0 - smoothstep(0.58, 1.0, prog);
  float alpha = mask * mix(0.52, 0.92, rimAmt) * fade * clamp(uOpacity, 0.0, 1.0);
  if (alpha < 0.01) discard;
  gl_FragColor = vec4(col, alpha);
}
`;

// ============================================================================
// Internal Slot Types
// ============================================================================

interface PedestalSlot {
  active: boolean;
  x: number;
  y: number;
  z: number;
  group: THREE.Group;
  keystone: THREE.Group;
  collar: THREE.Group;
  coreMat: THREE.MeshBasicMaterial;
  ringGlowMat: THREE.MeshBasicMaterial;
}

interface WavePillarSlot {
  root: THREE.Group;
  crystal: THREE.Mesh;
  beam: THREE.Mesh;
  ring: THREE.Mesh;
  crystalMat: THREE.MeshBasicMaterial;
  beamMat: THREE.ShaderMaterial;
  ringMat: THREE.MeshBasicMaterial;
  ignited: boolean;
  igniteLerp: number;
}

interface BurstShard {
  mesh: THREE.Mesh;
  angle: number;
  pitch: number;
  speed: number;
  spin: number;
}

interface BurstSlot {
  active: boolean;
  age: number;
  duration: number;
  scale: number;
  group: THREE.Group;
  ring: THREE.Mesh;
  ringMat: THREE.ShaderMaterial;
  sheath: THREE.Mesh;
  sheathMat: THREE.ShaderMaterial;
  shardMat: THREE.MeshBasicMaterial;
  shards: BurstShard[];
}

export class TrialView {
  readonly group = new THREE.Group();

  private scene: THREE.Scene;
  private ownedGeos: THREE.BufferGeometry[] = [];
  private ownedMats: THREE.Material[] = [];

  private sculptedMat: THREE.MeshBasicMaterial;

  // Nearby `trial_altar` pedestal scanner pool
  private pedestals: PedestalSlot[] = [];
  private scanT = 0;
  private lastDim = -999;
  private lastScanX = NaN;
  private lastScanY = NaN;
  private lastScanZ = NaN;

  // Active Gate super-structure
  private gateRoot = new THREE.Group();
  private pylonL = new THREE.Group();
  private pylonR = new THREE.Group();
  private apexKeystone = new THREE.Group();
  private portalCurtain: THREE.Mesh;
  private portalMat: THREE.ShaderMaterial;
  private gateAccentMat: THREE.MeshBasicMaterial;
  private gateTrimMat: THREE.MeshBasicMaterial;
  private gyroRoot = new THREE.Group();
  private gyroRings: THREE.Group[] = [];
  private modCrests: { mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial }[] = [];

  // Wave-counter energy pillars
  private wavePillars: WavePillarSlot[] = [];

  // Ground arena boundary ring
  private arenaRing: THREE.Mesh;
  private arenaRingMat: THREE.ShaderMaterial;

  // Dark-core activation / clear burst pool
  private bursts: BurstSlot[] = [];

  // Runtime sync & animation state
  private state: TrialSyncState = {
    active: false,
    tierIdx: 0,
    wave: 0,
    totalWaves: 3,
    x: 0,
    y: 0,
    z: 0,
    radius: 10,
    modMask: 0,
    colorHex: TIER_COLORS[0],
  };
  private emergeT = 1;
  private dissolving = false;
  private dissolveT = 0;

  constructor(scene: THREE.Scene) {
    this.scene = scene;
    this.group.frustumCulled = false;

    this.sculptedMat = this.trackMat(
      new THREE.MeshBasicMaterial({ color: 0xffffff, vertexColors: true }),
    );
    this.gateAccentMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(),
        vertexColors: true,
        transparent: true,
        opacity: 0.94,
        blending: THREE.NormalBlending,
        toneMapped: false,
      }),
    );
    this.gateTrimMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(),
        transparent: true,
        opacity: 0.88,
        blending: THREE.NormalBlending,
        depthWrite: false,
        toneMapped: false,
      }),
    );
    setClampedHex(this.gateAccentMat.color, TIER_COLORS[0], 1.75, 0.08, 2.2);
    setClampedHex(this.gateTrimMat.color, TIER_COLORS[0], 1.62, 0.06, 2.2);

    // Build shared sculpted geometries (ZERO raw cube primitives anywhere!)
    const pedPlinthGeo = this.buildPedestalPlinthGeo();
    const pedGoldLowerGeo = this.buildPedestalGoldLowerGeo();
    const pedGoldUpperGeo = this.buildPedestalGoldUpperGeo();
    const pedClawGeo = this.trackGeo(
      buildCurvedHornGeo(0.32, 0.038, 0.075, -0.04, 0.025, 6, 5, GOLD_BASE, GOLD_RIM),
    );
    const pedKeystoneGeo = this.buildKeystoneShardGeo(0.15, 0.30, OBSIDIAN_BASE, OBSIDIAN_RIM);
    const pedKeystoneBandGeo = this.buildKeystoneBandGeo(0.175);
    const pedKeystoneCoreGeo = this.buildKeystoneShardGeo(0.085, 0.19, CRYSTAL_BASE, CRYSTAL_RIM);
    const pedFiligreeTorusGeo = this.trackGeo(
      bakeSculptedGeo(
        new THREE.TorusGeometry(0.43, 0.026, 6, 8).toNonIndexed(),
        GOLD_BASE,
        GOLD_RIM,
        { aoStrength: 0.16, metallicSpec: 0.45 },
      ),
    );
    const pedInnerRingGeo = this.trackGeo(new THREE.TorusGeometry(0.35, 0.014, 5, 16));
    const pedNodeGeo = this.buildDiamondNodeGeo(0.042, 0.065);

    // 1. Pool of 12 sculpted world `trial_altar` pedestals
    for (let i = 0; i < MAX_PEDESTALS; i++) {
      const coreMat = this.trackMat(
        new THREE.MeshBasicMaterial({
          color: new THREE.Color(),
          vertexColors: true,
          transparent: true,
          opacity: 0.94,
          blending: THREE.NormalBlending,
          toneMapped: false,
        }),
      );
      const ringGlowMat = this.trackMat(
        new THREE.MeshBasicMaterial({
          color: new THREE.Color(),
          transparent: true,
          opacity: 0.84,
          blending: THREE.NormalBlending,
          depthWrite: false,
          toneMapped: false,
        }),
      );
      setClampedHex(coreMat.color, DEFAULT_AMBER_HEX, 1.72, 0.1, 2.2);
      setClampedHex(ringGlowMat.color, DEFAULT_AMBER_HEX, 1.55, 0.08, 2.2);

      const g = new THREE.Group();
      g.visible = false;
      g.frustumCulled = false;

      const plinth = new THREE.Mesh(pedPlinthGeo, this.sculptedMat);
      const goldLower = new THREE.Mesh(pedGoldLowerGeo, this.sculptedMat);
      const goldUpper = new THREE.Mesh(pedGoldUpperGeo, this.sculptedMat);
      plinth.frustumCulled = false;
      goldLower.frustumCulled = false;
      goldUpper.frustumCulled = false;
      g.add(plinth, goldLower, goldUpper);

      // 4 curved brushed-gold horn claws gripping the floating keystone
      for (let c = 0; c < 4; c++) {
        const ang = c * Math.PI * 0.5 + Math.PI * 0.25;
        const claw = new THREE.Mesh(pedClawGeo, this.sculptedMat);
        claw.position.set(Math.cos(ang) * 0.40, 0.92, Math.sin(ang) * 0.40);
        claw.rotation.y = -ang + Math.PI * 0.5;
        claw.rotation.z = 0.24;
        claw.frustumCulled = false;
        g.add(claw);
      }

      // Hovering faceted obsidian + gold keystone shard
      const keystone = new THREE.Group();
      keystone.position.set(0, 1.54, 0);
      keystone.frustumCulled = false;
      const shardBody = new THREE.Mesh(pedKeystoneGeo, this.sculptedMat);
      const shardBand = new THREE.Mesh(pedKeystoneBandGeo, this.sculptedMat);
      const shardCore = new THREE.Mesh(pedKeystoneCoreGeo, coreMat);
      shardCore.scale.set(1.12, 0.72, 1.12);
      shardBody.frustumCulled = false;
      shardBand.frustumCulled = false;
      shardCore.frustumCulled = false;
      shardCore.renderOrder = 5;
      keystone.add(shardBody, shardBand, shardCore);
      g.add(keystone);

      // Floating runic filigree collar
      const collar = new THREE.Group();
      collar.position.set(0, 1.18, 0);
      collar.frustumCulled = false;
      const outerFiligree = new THREE.Mesh(pedFiligreeTorusGeo, this.sculptedMat);
      outerFiligree.rotation.x = Math.PI * 0.5;
      outerFiligree.frustumCulled = false;
      const innerGlowRing = new THREE.Mesh(pedInnerRingGeo, ringGlowMat);
      innerGlowRing.rotation.x = Math.PI * 0.5;
      innerGlowRing.frustumCulled = false;
      innerGlowRing.renderOrder = 5;
      collar.add(outerFiligree, innerGlowRing);
      for (let n = 0; n < 4; n++) {
        const a = n * Math.PI * 0.5;
        const node = new THREE.Mesh(pedNodeGeo, coreMat);
        node.position.set(Math.cos(a) * 0.43, 0, Math.sin(a) * 0.43);
        node.frustumCulled = false;
        node.renderOrder = 5;
        collar.add(node);
      }
      g.add(collar);

      this.group.add(g);
      this.pedestals.push({
        active: false,
        x: 0,
        y: 0,
        z: 0,
        group: g,
        keystone,
        collar,
        coreMat,
        ringGlowMat,
      });
    }

    // 2. Active Crucible Trial / Boss Rush Holographic Challenge Gate & Arena Ring
    this.gateRoot.visible = false;
    this.gateRoot.frustumCulled = false;
    this.group.add(this.gateRoot);

    this.buildTwinObeliskPylons();
    this.buildFloatingApexKeystone();

    // Holographic Challenge Portal Curtain inside the twin obelisk arch
    const portalGeo = this.trackGeo(new THREE.PlaneGeometry(4.65, 5.95, 1, 1));
    const accentCol = new THREE.Color();
    const coreCol = new THREE.Color();
    setClampedHex(accentCol, TIER_COLORS[0], 1.35, 0.02, 2.0);
    setDarkCoreHex(coreCol, TIER_COLORS[0], 0.14);
    this.portalMat = this.trackMat(
      new THREE.ShaderMaterial({
        vertexShader: PORTAL_CURTAIN_VERT,
        fragmentShader: PORTAL_CURTAIN_FRAG,
        uniforms: {
          uAccentColor: { value: accentCol },
          uCoreColor: { value: coreCol },
          uTime: { value: 0 },
          uProgress: { value: 0 },
          uOpacity: { value: 0.96 },
          uIntensity: { value: 0.25 },
        },
        blending: THREE.NormalBlending,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        toneMapped: false,
      }),
    );
    this.portalCurtain = new THREE.Mesh(portalGeo, this.portalMat);
    this.portalCurtain.position.set(0, 3.55, 0);
    this.portalCurtain.frustumCulled = false;
    this.portalCurtain.renderOrder = 6;
    this.gateRoot.add(this.portalCurtain);

    // 3 Orbiting Gyroscopic Rune Rings + 4 Modifier Crest Crystals encircling gate apex
    this.buildGyroscopicRings();

    // Wave-counter energy pillars (pool of 6)
    this.buildWavePillars();

    // Pulsing dark-core ground arena boundary ring
    const arenaGeo = this.trackGeo(new THREE.PlaneGeometry(1, 1, 1, 1));
    this.arenaRingMat = this.trackMat(
      makeRuneFieldMat(TIER_COLORS[0], undefined, { style: 1, opacity: 0.92 }),
    );
    this.arenaRing = new THREE.Mesh(arenaGeo, this.arenaRingMat);
    this.arenaRing.rotation.x = -Math.PI * 0.5;
    this.arenaRing.position.set(0, 0.08, 0);
    this.arenaRing.frustumCulled = false;
    this.arenaRing.renderOrder = 3;
    this.gateRoot.add(this.arenaRing);

    // 3. Dark-Core Shader Activation & Clear Burst Pool
    this.buildBurstPool();

    this.scene.add(this.group);
  }

  private trackGeo<T extends THREE.BufferGeometry>(geo: T): T {
    this.ownedGeos.push(geo);
    return geo;
  }

  private trackMat<T extends THREE.Material>(mat: T): T {
    this.ownedMats.push(mat);
    return mat;
  }

  // ==========================================================================
  // Sculpted Geometry Builders (100% Lofted / Curved / Baked — Zero Cubes)
  // ==========================================================================

  private buildPedestalPlinthGeo(): THREE.BufferGeometry {
    return this.trackGeo(
      buildLoftedArmorGeo(
        [
          { y: 0.0, rx: 0.54, rz: 0.54, sideFlare: 0.08 },
          { y: 0.14, rx: 0.51, rz: 0.51, sideFlare: 0.08 },
          { y: 0.24, rx: 0.45, rz: 0.45, sideFlare: 0.06 },
          { y: 0.42, rx: 0.42, rz: 0.42, frontCrest: 0.035, backCrest: 0.035 },
          { y: 0.64, rx: 0.43, rz: 0.43, frontCrest: 0.04, backCrest: 0.04 },
          { y: 0.78, rx: 0.48, rz: 0.48, sideFlare: 0.08 },
          { y: 0.89, rx: 0.53, rz: 0.53, sideFlare: 0.10 },
          { y: 0.96, rx: 0.47, rz: 0.47 },
        ],
        8,
        OBSIDIAN_BASE,
        OBSIDIAN_RIM,
        { aoStrength: 0.30, metallicSpec: 0.28 },
      ),
    );
  }

  private buildPedestalGoldLowerGeo(): THREE.BufferGeometry {
    return this.trackGeo(
      buildLoftedArmorGeo(
        [
          { y: 0.12, rx: 0.53, rz: 0.53, sideFlare: 0.10 },
          { y: 0.21, rx: 0.48, rz: 0.48, sideFlare: 0.10 },
          { y: 0.28, rx: 0.43, rz: 0.43 },
        ],
        8,
        GOLD_BASE,
        GOLD_RIM,
        { aoStrength: 0.20, metallicSpec: 0.44 },
      ),
    );
  }

  private buildPedestalGoldUpperGeo(): THREE.BufferGeometry {
    return this.trackGeo(
      buildLoftedArmorGeo(
        [
          { y: 0.79, rx: 0.47, rz: 0.47, sideFlare: 0.10 },
          { y: 0.88, rx: 0.55, rz: 0.55, sideFlare: 0.12, frontCrest: 0.05, backCrest: 0.05 },
          { y: 0.95, rx: 0.51, rz: 0.51, sideFlare: 0.10 },
          { y: 0.985, rx: 0.44, rz: 0.44 },
        ],
        8,
        GOLD_BASE,
        GOLD_RIM,
        { aoStrength: 0.18, metallicSpec: 0.46 },
      ),
    );
  }

  private buildKeystoneShardGeo(
    radius: number,
    halfH: number,
    base: RGB,
    rim: RGB,
  ): THREE.BufferGeometry {
    return this.trackGeo(
      buildLoftedArmorGeo(
        [
          { y: -halfH, rx: 0.008, rz: 0.008 },
          { y: -halfH * 0.36, rx: radius * 0.82, rz: radius * 0.82, sideFlare: 0.16 },
          { y: halfH * 0.12, rx: radius, rz: radius, sideFlare: 0.20, frontCrest: radius * 0.18, backCrest: radius * 0.18 },
          { y: halfH * 0.58, rx: radius * 0.68, rz: radius * 0.68, sideFlare: 0.12 },
          { y: halfH * 1.15, rx: 0.008, rz: 0.008 },
        ],
        6,
        base,
        rim,
        { aoStrength: 0.14, metallicSpec: 0.38 },
      ),
    );
  }

  private buildKeystoneBandGeo(radius: number): THREE.BufferGeometry {
    return this.trackGeo(
      buildLoftedArmorGeo(
        [
          { y: -0.055, rx: radius * 0.88, rz: radius * 0.88, sideFlare: 0.14 },
          { y: 0.0, rx: radius, rz: radius, sideFlare: 0.18, frontCrest: 0.025, backCrest: 0.025 },
          { y: 0.055, rx: radius * 0.88, rz: radius * 0.88, sideFlare: 0.14 },
        ],
        6,
        GOLD_BASE,
        GOLD_RIM,
        { aoStrength: 0.16, metallicSpec: 0.46 },
      ),
    );
  }

  private buildDiamondNodeGeo(radius: number, halfH: number): THREE.BufferGeometry {
    return this.trackGeo(
      buildLoftedArmorGeo(
        [
          { y: -halfH, rx: 0.005, rz: 0.005 },
          { y: 0.0, rx: radius, rz: radius, sideFlare: 0.16 },
          { y: halfH, rx: 0.005, rz: 0.005 },
        ],
        4,
        CRYSTAL_BASE,
        CRYSTAL_RIM,
        { aoStrength: 0.08, metallicSpec: 0.38 },
      ),
    );
  }

  private buildTwinObeliskPylons(): void {
    // Tapered faceted monolith shaft spanning y = 0.0 to y = 5.65 (mounted at y = 0.6 -> 6.25+)
    const shaftGeo = this.trackGeo(
      buildLoftedArmorGeo(
        [
          { y: 0.0, rx: 0.14, rz: 0.14 },
          { y: 0.45, rx: 0.46, rz: 0.42, sideFlare: 0.14, frontCrest: 0.06, backCrest: 0.06 },
          { y: 1.25, rx: 0.56, rz: 0.48, sideFlare: 0.18, frontCrest: 0.08, backCrest: 0.08 },
          { y: 2.45, rx: 0.44, rz: 0.39, sideFlare: 0.14, frontCrest: 0.06, backCrest: 0.06 },
          { y: 3.75, rx: 0.52, rz: 0.44, sideFlare: 0.18, frontCrest: 0.09, backCrest: 0.09 },
          { y: 4.65, rx: 0.40, rz: 0.36, sideFlare: 0.14, frontCrest: 0.06, backCrest: 0.06 },
          { y: 5.35, rx: 0.24, rz: 0.22, sideFlare: 0.10 },
          { y: 5.82, rx: 0.03, rz: 0.03 },
        ],
        6,
        OBSIDIAN_DEEP_BASE,
        OBSIDIAN_DEEP_RIM,
        { aoStrength: 0.30, metallicSpec: 0.32 },
      ),
    );

    const bandLowGeo = this.trackGeo(
      buildLoftedArmorGeo(
        [
          { y: 1.05, rx: 0.58, rz: 0.50, sideFlare: 0.18 },
          { y: 1.28, rx: 0.64, rz: 0.54, sideFlare: 0.22, frontCrest: 0.10, backCrest: 0.10 },
          { y: 1.48, rx: 0.54, rz: 0.46, sideFlare: 0.14 },
        ],
        6,
        GOLD_BASE,
        GOLD_RIM,
        { aoStrength: 0.18, metallicSpec: 0.46 },
      ),
    );

    const bandMidGeo = this.trackGeo(
      buildLoftedArmorGeo(
        [
          { y: 2.85, rx: 0.48, rz: 0.42, sideFlare: 0.16 },
          { y: 3.08, rx: 0.55, rz: 0.48, sideFlare: 0.20, frontCrest: 0.08, backCrest: 0.08 },
          { y: 3.26, rx: 0.48, rz: 0.42, sideFlare: 0.15 },
        ],
        6,
        GOLD_BASE,
        GOLD_RIM,
        { aoStrength: 0.18, metallicSpec: 0.46 },
      ),
    );

    const bandCrownGeo = this.trackGeo(
      buildLoftedArmorGeo(
        [
          { y: 4.52, rx: 0.46, rz: 0.40, sideFlare: 0.16 },
          { y: 4.78, rx: 0.54, rz: 0.46, sideFlare: 0.22, frontCrest: 0.10, backCrest: 0.10 },
          { y: 5.02, rx: 0.42, rz: 0.36, sideFlare: 0.14 },
        ],
        6,
        GOLD_BASE,
        GOLD_RIM,
        { aoStrength: 0.16, metallicSpec: 0.48 },
      ),
    );

    const slitGeo = this.trackGeo(
      buildLoftedArmorGeo(
        [
          { y: 0.85, rx: 0.015, rz: 0.015 },
          { y: 1.40, rx: 0.068, rz: 0.095, sideFlare: 0.12 },
          { y: 3.10, rx: 0.075, rz: 0.11, sideFlare: 0.14 },
          { y: 4.65, rx: 0.055, rz: 0.085, sideFlare: 0.10 },
          { y: 5.20, rx: 0.012, rz: 0.012 },
        ],
        4,
        CRYSTAL_BASE,
        CRYSTAL_RIM,
        { aoStrength: 0.08, metallicSpec: 0.40 },
      ),
    );

    // Sweeping inward arch crown horn + outward crest horn
    const archHornGeo = this.trackGeo(
      buildCurvedHornGeo(1.72, 0.14, 1.05, 0.24, 0.08, 8, 6, GOLD_BASE, GOLD_RIM),
    );
    const outerHornGeo = this.trackGeo(
      buildCurvedHornGeo(1.18, 0.11, -0.58, 0.16, -0.06, 7, 5, OBSIDIAN_BASE, OBSIDIAN_RIM),
    );
    const shoulderPlateGeo = this.trackGeo(
      buildCurvedPlateGeo(0.76, 1.38, 0.22, 0.08, OBSIDIAN_BASE, OBSIDIAN_RIM, {
        taperBot: 0.56,
        flareOut: 0.18,
        notchBot: 0.14,
      }),
    );
    const shoulderTrimPlateGeo = this.trackGeo(
      buildCurvedPlateGeo(0.58, 0.86, 0.18, 0.06, GOLD_BASE, GOLD_RIM, {
        taperBot: 0.62,
        flareOut: 0.14,
        notchBot: 0.10,
      }),
    );

    const buildOnePylon = (sideSign: -1 | 1, target: THREE.Group): void => {
      target.position.set(sideSign * 2.6, 0.6, 0);
      target.frustumCulled = false;

      const shaft = new THREE.Mesh(shaftGeo, this.sculptedMat);
      const bandLow = new THREE.Mesh(bandLowGeo, this.sculptedMat);
      const bandMid = new THREE.Mesh(bandMidGeo, this.sculptedMat);
      const bandCrown = new THREE.Mesh(bandCrownGeo, this.sculptedMat);
      const innerSlit = new THREE.Mesh(slitGeo, this.gateAccentMat);
      innerSlit.position.set(-sideSign * 0.42, 0, 0);
      innerSlit.renderOrder = 5;

      // Inward-sweeping gold crown horn framing the open arch
      const archHorn = new THREE.Mesh(archHornGeo, this.sculptedMat);
      archHorn.position.set(-sideSign * 0.14, 4.92, 0);
      if (sideSign > 0) archHorn.scale.x = -1;

      // Secondary outward obsidian crest horn
      const outerHorn = new THREE.Mesh(outerHornGeo, this.sculptedMat);
      outerHorn.position.set(sideSign * 0.24, 4.72, 0);
      if (sideSign > 0) outerHorn.scale.x = -1;

      // Layered curved flank wing-guards on the outer face of each obelisk
      const flankPlate = new THREE.Mesh(shoulderPlateGeo, this.sculptedMat);
      flankPlate.position.set(sideSign * 0.44, 4.45, 0);
      flankPlate.rotation.y = sideSign * Math.PI * 0.5;
      flankPlate.rotation.x = -0.14;

      const flankTrim = new THREE.Mesh(shoulderTrimPlateGeo, this.sculptedMat);
      flankTrim.position.set(sideSign * 0.52, 4.60, 0);
      flankTrim.rotation.y = sideSign * Math.PI * 0.5;
      flankTrim.rotation.x = -0.22;

      for (const m of [
        shaft,
        bandLow,
        bandMid,
        bandCrown,
        innerSlit,
        archHorn,
        outerHorn,
        flankPlate,
        flankTrim,
      ]) {
        m.frustumCulled = false;
        target.add(m);
      }
      this.gateRoot.add(target);
    };

    buildOnePylon(-1, this.pylonL);
    buildOnePylon(1, this.pylonR);
  }

  private buildFloatingApexKeystone(): void {
    this.apexKeystone.position.set(0, 6.6, 0);
    this.apexKeystone.frustumCulled = false;

    const coreBodyGeo = this.buildKeystoneShardGeo(0.46, 0.72, OBSIDIAN_DEEP_BASE, OBSIDIAN_DEEP_RIM);
    const goldCollarGeo = this.trackGeo(
      buildLoftedArmorGeo(
        [
          { y: -0.18, rx: 0.44, rz: 0.42, sideFlare: 0.16 },
          { y: 0.04, rx: 0.54, rz: 0.50, sideFlare: 0.22, frontCrest: 0.09, backCrest: 0.09 },
          { y: 0.24, rx: 0.42, rz: 0.40, sideFlare: 0.14 },
        ],
        6,
        GOLD_BASE,
        GOLD_RIM,
        { aoStrength: 0.16, metallicSpec: 0.48 },
      ),
    );
    const coreSlitGeo = this.buildKeystoneShardGeo(0.22, 0.52, CRYSTAL_BASE, CRYSTAL_RIM);
    const wingPlateGeo = this.trackGeo(
      buildCurvedPlateGeo(0.88, 0.92, 0.20, 0.065, GOLD_BASE, GOLD_RIM, {
        taperBot: 0.48,
        flareOut: 0.22,
        notchBot: 0.14,
      }),
    );
    const wingObsGeo = this.trackGeo(
      buildCurvedPlateGeo(1.08, 0.62, 0.16, 0.055, OBSIDIAN_BASE, OBSIDIAN_RIM, {
        taperBot: 0.42,
        flareOut: 0.24,
        notchBot: 0.10,
      }),
    );

    const body = new THREE.Mesh(coreBodyGeo, this.sculptedMat);
    const collar = new THREE.Mesh(goldCollarGeo, this.sculptedMat);
    const slitFront = new THREE.Mesh(coreSlitGeo, this.gateAccentMat);
    slitFront.scale.set(0.55, 1.0, 1.48);
    slitFront.renderOrder = 6;

    // Symmetric curved wing plates flaring left and right from the floating apex keystone
    const wingL = new THREE.Mesh(wingPlateGeo, this.sculptedMat);
    wingL.position.set(-0.46, 0.30, 0);
    wingL.rotation.set(0.08, 0.22, -0.96);

    const wingR = new THREE.Mesh(wingPlateGeo, this.sculptedMat);
    wingR.position.set(0.46, 0.30, 0);
    wingR.rotation.set(0.08, -0.22, 0.96);

    const lowerWingL = new THREE.Mesh(wingObsGeo, this.sculptedMat);
    lowerWingL.position.set(-0.42, -0.08, -0.05);
    lowerWingL.rotation.set(-0.1, 0.18, -1.24);

    const lowerWingR = new THREE.Mesh(wingObsGeo, this.sculptedMat);
    lowerWingR.position.set(0.42, -0.08, -0.05);
    lowerWingR.rotation.set(-0.1, -0.18, 1.24);

    for (const m of [body, collar, slitFront, wingL, wingR, lowerWingL, lowerWingR]) {
      m.frustumCulled = false;
      this.apexKeystone.add(m);
    }
    this.gateRoot.add(this.apexKeystone);
  }

  private buildGyroscopicRings(): void {
    this.gyroRoot.position.set(0, 6.6, 0);
    this.gyroRoot.frustumCulled = false;

    const ringSpecs: readonly { r: number; tube: number; tiltX: number; tiltZ: number; nodes: number }[] = [
      { r: 1.48, tube: 0.042, tiltX: 0.42, tiltZ: 0.18, nodes: 4 },
      { r: 1.18, tube: 0.034, tiltX: 1.06, tiltZ: -0.34, nodes: 6 },
      { r: 0.92, tube: 0.028, tiltX: -0.78, tiltZ: 0.56, nodes: 4 },
    ];

    const smallNodeGeo = this.buildDiamondNodeGeo(0.058, 0.095);
    const crestSocketGeo = this.trackGeo(
      buildLoftedArmorGeo(
        [
          { y: -0.07, rx: 0.09, rz: 0.09, sideFlare: 0.12 },
          { y: 0.02, rx: 0.13, rz: 0.13, sideFlare: 0.16 },
          { y: 0.08, rx: 0.09, rz: 0.09 },
        ],
        6,
        GOLD_BASE,
        GOLD_RIM,
        { aoStrength: 0.16, metallicSpec: 0.46 },
      ),
    );
    const crestCrystalGeo = this.buildKeystoneShardGeo(0.11, 0.22, CRYSTAL_BASE, CRYSTAL_RIM);

    for (let i = 0; i < ringSpecs.length; i++) {
      const spec = ringSpecs[i];
      const ringGroup = new THREE.Group();
      ringGroup.rotation.set(spec.tiltX, 0, spec.tiltZ);
      ringGroup.frustumCulled = false;

      const sculptedTorusGeo = this.trackGeo(
        bakeSculptedGeo(
          new THREE.TorusGeometry(spec.r, spec.tube, 6, 16).toNonIndexed(),
          i === 1 ? OBSIDIAN_BASE : GOLD_BASE,
          i === 1 ? OBSIDIAN_RIM : GOLD_RIM,
          { aoStrength: 0.18, metallicSpec: 0.44 },
        ),
      );
      const trimTorusGeo = this.trackGeo(
        new THREE.TorusGeometry(spec.r - spec.tube * 1.45, spec.tube * 0.42, 5, 24),
      );

      const frameMesh = new THREE.Mesh(sculptedTorusGeo, this.sculptedMat);
      frameMesh.rotation.x = Math.PI * 0.5;
      frameMesh.frustumCulled = false;

      const trimMesh = new THREE.Mesh(trimTorusGeo, this.gateTrimMat);
      trimMesh.rotation.x = Math.PI * 0.5;
      trimMesh.frustumCulled = false;
      trimMesh.renderOrder = 5;

      ringGroup.add(frameMesh, trimMesh);

      if (i === 0) {
        // Outer gyro ring carries 4 modifier crest crystals mapped to bits 0..3 of modMask
        for (let m = 0; m < 4; m++) {
          const a = m * Math.PI * 0.5;
          const cx = Math.cos(a) * spec.r;
          const cz = Math.sin(a) * spec.r;
          const socket = new THREE.Mesh(crestSocketGeo, this.sculptedMat);
          socket.position.set(cx, 0, cz);
          socket.frustumCulled = false;
          ringGroup.add(socket);

          const crestMat = this.trackMat(
            new THREE.MeshBasicMaterial({
              color: new THREE.Color(0.14, 0.13, 0.18),
              vertexColors: true,
              transparent: true,
              opacity: 0.92,
              blending: THREE.NormalBlending,
              toneMapped: false,
            }),
          );
          const crystal = new THREE.Mesh(crestCrystalGeo, crestMat);
          crystal.position.set(cx, 0.14, cz);
          crystal.frustumCulled = false;
          crystal.renderOrder = 6;
          ringGroup.add(crystal);
          this.modCrests.push({ mesh: crystal, mat: crestMat });
        }
      } else {
        for (let n = 0; n < spec.nodes; n++) {
          const a = (n / spec.nodes) * Math.PI * 2;
          const node = new THREE.Mesh(smallNodeGeo, this.gateAccentMat);
          node.position.set(Math.cos(a) * spec.r, 0, Math.sin(a) * spec.r);
          node.frustumCulled = false;
          node.renderOrder = 5;
          ringGroup.add(node);
        }
      }

      this.gyroRings.push(ringGroup);
      this.gyroRoot.add(ringGroup);
    }

    this.gateRoot.add(this.gyroRoot);
  }

  private buildWavePillars(): void {
    const baseGeo = this.trackGeo(
      buildLoftedArmorGeo(
        [
          { y: 0.0, rx: 0.52, rz: 0.52, sideFlare: 0.08 },
          { y: 0.16, rx: 0.46, rz: 0.46, sideFlare: 0.08 },
          { y: 0.34, rx: 0.34, rz: 0.34 },
          { y: 0.66, rx: 0.30, rz: 0.30, frontCrest: 0.04, backCrest: 0.04 },
          { y: 0.86, rx: 0.42, rz: 0.42, sideFlare: 0.10 },
          { y: 0.96, rx: 0.36, rz: 0.36 },
        ],
        8,
        OBSIDIAN_DEEP_BASE,
        OBSIDIAN_DEEP_RIM,
        { aoStrength: 0.28, metallicSpec: 0.30 },
      ),
    );
    const collarGeo = this.trackGeo(
      buildLoftedArmorGeo(
        [
          { y: 0.78, rx: 0.38, rz: 0.38, sideFlare: 0.10 },
          { y: 0.88, rx: 0.46, rz: 0.46, sideFlare: 0.14 },
          { y: 0.98, rx: 0.38, rz: 0.38, sideFlare: 0.10 },
        ],
        8,
        GOLD_BASE,
        GOLD_RIM,
        { aoStrength: 0.18, metallicSpec: 0.46 },
      ),
    );
    const prongGeo = this.trackGeo(
      buildCurvedHornGeo(0.42, 0.044, 0.08, -0.04, 0.02, 6, 5, GOLD_BASE, GOLD_RIM),
    );
    const crystalGeo = this.buildKeystoneShardGeo(0.22, 0.46, CRYSTAL_BASE, CRYSTAL_RIM);
    const beamGeo = this.trackGeo(new THREE.CylinderGeometry(0.14, 0.34, 4.8, 8, 1, true));
    const ringGeo = this.trackGeo(new THREE.TorusGeometry(0.46, 0.018, 5, 16));

    for (let i = 0; i < MAX_WAVE_PILLARS; i++) {
      const root = new THREE.Group();
      root.visible = false;
      root.frustumCulled = false;

      const base = new THREE.Mesh(baseGeo, this.sculptedMat);
      const collar = new THREE.Mesh(collarGeo, this.sculptedMat);
      base.frustumCulled = false;
      collar.frustumCulled = false;
      root.add(base, collar);

      for (let p = 0; p < 3; p++) {
        const a = (p / 3) * Math.PI * 2;
        const prong = new THREE.Mesh(prongGeo, this.sculptedMat);
        prong.position.set(Math.cos(a) * 0.32, 0.88, Math.sin(a) * 0.32);
        prong.rotation.y = -a + Math.PI * 0.5;
        prong.rotation.z = 0.18;
        prong.frustumCulled = false;
        root.add(prong);
      }

      const crystalMat = this.trackMat(
        new THREE.MeshBasicMaterial({
          color: new THREE.Color(0.14, 0.14, 0.2),
          vertexColors: true,
          transparent: true,
          opacity: 0.94,
          blending: THREE.NormalBlending,
          toneMapped: false,
        }),
      );
      const crystal = new THREE.Mesh(crystalGeo, crystalMat);
      crystal.position.set(0, 1.35, 0);
      crystal.frustumCulled = false;
      crystal.renderOrder = 5;
      root.add(crystal);

      const accent = new THREE.Color();
      const core = new THREE.Color();
      setClampedHex(accent, TIER_COLORS[0], 1.4, 0.02, 2.0);
      setDarkCoreHex(core, TIER_COLORS[0], 0.14);
      const beamMat = this.trackMat(
        new THREE.ShaderMaterial({
          vertexShader: PILLAR_BEAM_VERT,
          fragmentShader: PILLAR_BEAM_FRAG,
          uniforms: {
            uAccentColor: { value: accent },
            uCoreColor: { value: core },
            uTime: { value: 0 },
            uActive: { value: 0 },
            uOpacity: { value: 1 },
          },
          blending: THREE.NormalBlending,
          transparent: true,
          depthWrite: false,
          side: THREE.DoubleSide,
          toneMapped: false,
        }),
      );
      const beam = new THREE.Mesh(beamGeo, beamMat);
      beam.position.set(0, 3.25, 0);
      beam.frustumCulled = false;
      beam.renderOrder = 4;
      root.add(beam);

      const ringMat = this.trackMat(
        new THREE.MeshBasicMaterial({
          color: new THREE.Color(0.16, 0.15, 0.22),
          transparent: true,
          opacity: 0.45,
          blending: THREE.NormalBlending,
          depthWrite: false,
          toneMapped: false,
        }),
      );
      const ring = new THREE.Mesh(ringGeo, ringMat);
      ring.rotation.x = Math.PI * 0.5;
      ring.position.set(0, 1.04, 0);
      ring.frustumCulled = false;
      ring.renderOrder = 5;
      root.add(ring);

      this.gateRoot.add(root);
      this.wavePillars.push({
        root,
        crystal,
        beam,
        ring,
        crystalMat,
        beamMat,
        ringMat,
        ignited: false,
        igniteLerp: 0,
      });
    }
  }

  private buildBurstPool(): void {
    const ringGeo = this.trackGeo(new THREE.PlaneGeometry(2, 2, 1, 1));
    const sheathGeo = this.trackGeo(new THREE.CylinderGeometry(0.55, 1.35, 8.5, 10, 1, true));
    const shardGeo = this.trackGeo(
      buildLoftedArmorGeo(
        [
          { y: -0.45, rx: 0.01, rz: 0.01 },
          { y: -0.10, rx: 0.14, rz: 0.08, sideFlare: 0.18 },
          { y: 0.20, rx: 0.18, rz: 0.09, sideFlare: 0.22, frontCrest: 0.04, backCrest: 0.04 },
          { y: 0.72, rx: 0.01, rz: 0.01 },
        ],
        4,
        GOLD_BASE,
        GOLD_RIM,
        { aoStrength: 0.12, metallicSpec: 0.46 },
      ),
    );

    for (let i = 0; i < MAX_BURSTS; i++) {
      const g = new THREE.Group();
      g.visible = false;
      g.frustumCulled = false;

      const rAccent = new THREE.Color();
      const rCore = new THREE.Color();
      setClampedHex(rAccent, TIER_COLORS[0], 1.5, 0.02, 2.05);
      setDarkCoreHex(rCore, TIER_COLORS[0], 0.14);

      const ringMat = this.trackMat(
        new THREE.ShaderMaterial({
          vertexShader: BURST_RING_VERT,
          fragmentShader: BURST_RING_FRAG,
          uniforms: {
            uAccentColor: { value: rAccent },
            uCoreColor: { value: rCore },
            uTime: { value: 0 },
            uProgress: { value: 0 },
            uOpacity: { value: 1 },
          },
          blending: THREE.NormalBlending,
          transparent: true,
          depthWrite: false,
          side: THREE.DoubleSide,
          toneMapped: false,
        }),
      );
      const ring = new THREE.Mesh(ringGeo, ringMat);
      ring.rotation.x = -Math.PI * 0.5;
      ring.position.set(0, 0.14, 0);
      ring.frustumCulled = false;
      ring.renderOrder = 7;
      g.add(ring);

      const sAccent = rAccent.clone();
      const sCore = rCore.clone();
      const sheathMat = this.trackMat(
        new THREE.ShaderMaterial({
          vertexShader: BURST_SHEATH_VERT,
          fragmentShader: BURST_SHEATH_FRAG,
          uniforms: {
            uAccentColor: { value: sAccent },
            uCoreColor: { value: sCore },
            uTime: { value: 0 },
            uProgress: { value: 0 },
            uOpacity: { value: 1 },
          },
          blending: THREE.NormalBlending,
          transparent: true,
          depthWrite: false,
          side: THREE.DoubleSide,
          toneMapped: false,
        }),
      );
      const sheath = new THREE.Mesh(sheathGeo, sheathMat);
      sheath.position.set(0, 4.25, 0);
      sheath.frustumCulled = false;
      sheath.renderOrder = 7;
      g.add(sheath);

      const shardMat = this.trackMat(
        new THREE.MeshBasicMaterial({
          color: new THREE.Color(),
          vertexColors: true,
          transparent: true,
          opacity: 0.94,
          blending: THREE.NormalBlending,
          toneMapped: false,
        }),
      );
      setClampedHex(shardMat.color, TIER_COLORS[0], 1.7, 0.08, 2.2);

      const shards: BurstShard[] = [];
      for (let s = 0; s < BURST_SHARD_COUNT; s++) {
        const angle = (s / BURST_SHARD_COUNT) * Math.PI * 2 + 0.18;
        const mesh = new THREE.Mesh(shardGeo, shardMat);
        mesh.frustumCulled = false;
        mesh.renderOrder = 7;
        g.add(mesh);
        shards.push({
          mesh,
          angle,
          pitch: 0.55 + (s % 2) * 0.25,
          speed: 4.8 + (s % 3) * 1.15,
          spin: (s % 2 === 0 ? 1 : -1) * (3.2 + (s % 3) * 0.8),
        });
      }

      this.group.add(g);
      this.bursts.push({
        active: false,
        age: 0,
        duration: BURST_DURATION,
        scale: 1,
        group: g,
        ring,
        ringMat,
        sheath,
        sheathMat,
        shardMat,
        shards,
      });
    }
  }

  // ==========================================================================
  // Public API
  // ==========================================================================

  /** Synchronize Crucible Trial / Boss Rush 3D gate, wave pillars, arena ring, and bursts. */
  sync(
    state: number,
    tierIdx: number,
    wave: number,
    totalWaves: number,
    x: number,
    y: number,
    z: number,
    radius: number,
    modMask: number,
    colorHex: number,
  ): void {
    const resolvedHex = resolveTierColor(tierIdx, colorHex);
    const safeRadius = Math.max(3, Number.isFinite(radius) ? radius : 10);
    const safeTotal = clamp(Math.round(totalWaves || 3), 1, MAX_WAVE_PILLARS);
    const safeWave = clamp(Math.round(wave || 0), 0, safeTotal);

    if (state === 0) {
      this.state.active = false;
      this.dissolving = false;
      this.dissolveT = 0;
      this.gateRoot.visible = false;
      return;
    }

    const wasVisible = this.gateRoot.visible && !this.dissolving;
    this.state.tierIdx = clamp(Math.round(tierIdx || 0), 0, TIER_COLORS.length - 1);
    this.state.wave = safeWave;
    this.state.totalWaves = safeTotal;
    this.state.x = x;
    this.state.y = y;
    this.state.z = z;
    this.state.radius = safeRadius;
    this.state.modMask = modMask | 0;
    this.state.colorHex = resolvedHex;

    this.gateRoot.position.set(x, y, z);
    this.gateRoot.visible = true;

    const visualWave = state === 3 ? safeTotal : safeWave;
    this.applyGateVisualTheme(resolvedHex, visualWave, safeTotal, safeRadius, this.state.modMask);

    if (state === 3) {
      // Grand clear celebration burst + graceful ~2.5s dissolve back to idle pedestal
      this.state.active = false;
      this.dissolving = true;
      this.dissolveT = DISSOLVE_DURATION;
      this.emergeT = 1;
      this.triggerBurst(x, y, z, resolvedHex, 1.48);
      return;
    }

    // Active trial (state === 1 or state === 2)
    this.state.active = true;
    this.dissolving = false;
    this.dissolveT = 0;
    if (!wasVisible) {
      this.emergeT = 0;
    }
    if (state === 2) {
      this.triggerBurst(x, y, z, resolvedHex, 1.05);
    }
  }

  /** Trigger a dark-core + HDR-rim ground shockwave, vertical shock-sheath, and radial crystal burst. */
  triggerBurst(x: number, y: number, z: number, colorHex: number, scale = 1): void {
    const resolvedHex = colorHex > 0 ? colorHex : DEFAULT_AMBER_HEX;
    let slot = this.bursts.find((b) => !b.active);
    if (!slot) {
      // Recycle oldest active burst slot
      slot = this.bursts.reduce((a, b) => (a.age >= b.age ? a : b));
    }
    slot.active = true;
    slot.age = 0;
    slot.duration = scale > 1.2 ? 1.45 : BURST_DURATION;
    slot.scale = Math.max(0.4, scale);
    slot.group.position.set(x, y, z);
    slot.group.visible = true;

    setClampedHex(slot.ringMat.uniforms.uAccentColor.value as THREE.Color, resolvedHex, 1.55, 0.02, 2.05);
    setDarkCoreHex(slot.ringMat.uniforms.uCoreColor.value as THREE.Color, resolvedHex, 0.14);
    slot.ringMat.uniforms.uProgress.value = 0;
    slot.ringMat.uniforms.uOpacity.value = 1;

    setClampedHex(slot.sheathMat.uniforms.uAccentColor.value as THREE.Color, resolvedHex, 1.50, 0.02, 2.0);
    setDarkCoreHex(slot.sheathMat.uniforms.uCoreColor.value as THREE.Color, resolvedHex, 0.14);
    slot.sheathMat.uniforms.uProgress.value = 0;
    slot.sheathMat.uniforms.uOpacity.value = 1;

    setClampedHex(slot.shardMat.color, resolvedHex, 1.75, 0.08, 2.2);
    slot.shardMat.opacity = 0.96;

    // Position initial frame cleanly
    slot.ring.scale.setScalar(1.2 * slot.scale);
    slot.sheath.scale.set(slot.scale, 0.45 * slot.scale, slot.scale);
    for (const sh of slot.shards) {
      sh.mesh.position.set(Math.cos(sh.angle) * 0.4, 0.85, Math.sin(sh.angle) * 0.4);
      sh.mesh.scale.setScalar(0.5 * slot.scale);
    }
  }

  /** Readonly snapshot of the current synchronized Crucible Trial state. */
  getState(): Readonly<TrialSyncState> {
    return { ...this.state };
  }

  /** Animate pedestals, active challenge gate, wave pillars, gyroscopic rings, arena ring, and bursts. */
  update(
    dt: number,
    time: number,
    world?: TrialWorldReader | null,
    px?: number,
    py?: number,
    pz?: number,
    dim?: number,
  ): void {
    const safeDt = clamp(Number.isFinite(dt) ? dt : 0, 0, 0.15);

    // 1. Scan nearby world voxels for `B.trial_altar` pedestals
    if (dim !== undefined && dim !== this.lastDim) {
      this.lastDim = dim;
      this.scanT = 0;
      for (const p of this.pedestals) {
        p.active = false;
        p.group.visible = false;
      }
    }
    if (world && px !== undefined && py !== undefined && pz !== undefined) {
      this.scanT -= safeDt;
      const movedFar =
        !Number.isFinite(this.lastScanX) ||
        Math.hypot(px - this.lastScanX, pz - this.lastScanZ) > 10 ||
        Math.abs(py - this.lastScanY) > 6;
      if (this.scanT <= 0 || movedFar) {
        this.scanT = SCAN_INTERVAL;
        this.lastScanX = px;
        this.lastScanY = py;
        this.lastScanZ = pz;
        this.scanNearbyAltars(world, px, py, pz);
      }
    }

    // Animate nearby sculpted pedestals
    const hasGate = this.gateRoot.visible;
    for (let i = 0; i < MAX_PEDESTALS; i++) {
      const p = this.pedestals[i];
      if (!p.active) continue;
      const matched =
        hasGate &&
        Math.hypot(p.x - this.state.x, p.z - this.state.z) < 0.85 &&
        Math.abs(p.y - this.state.y) < 1.25;
      const ph = time * (matched ? 3.1 : 1.85) + i * 1.07;
      const bob = Math.sin(ph) * (matched ? 0.12 : 0.08);
      p.keystone.position.y = (matched ? 1.72 : 1.54) + bob;
      p.keystone.rotation.y = time * (matched ? 2.1 : 0.95) + i * 0.6;
      p.keystone.rotation.z = Math.sin(ph * 0.5) * 0.07;

      p.collar.position.y = 1.18 + Math.sin(ph + 0.8) * 0.035;
      p.collar.rotation.y = -time * (matched ? 1.65 : 0.72) + i * 0.4;
      const pulse = 0.96 + 0.07 * Math.sin(time * 2.6 + i);
      p.collar.scale.setScalar(pulse);

      const accentHex = matched ? this.state.colorHex : DEFAULT_AMBER_HEX;
      const boost = matched ? 1.92 : 1.68;
      setClampedHex(p.coreMat.color, accentHex, boost, 0.08, 2.2);
      setClampedHex(p.ringGlowMat.color, accentHex, matched ? 1.72 : 1.48, 0.06, 2.2);
    }

    // 2. Animate Active Gate, Portal Curtain, Gyroscopic Rings, Wave Pillars & Arena Ring
    if (this.gateRoot.visible) {
      let gateAlpha = 1;
      let dissolveProgress = 0;
      let riseScale = 1;

      if (this.dissolving) {
        this.dissolveT = Math.max(0, this.dissolveT - safeDt);
        dissolveProgress = 1 - this.dissolveT / DISSOLVE_DURATION;
        const easeFade = 1 - smoothstep(0.15, 1.0, dissolveProgress);
        gateAlpha = easeFade;
        riseScale = lerp(1.0, 0.22, smoothstep(0.2, 1.0, dissolveProgress));
        if (this.dissolveT <= 0) {
          this.dissolving = false;
          this.gateRoot.visible = false;
        }
      } else if (this.emergeT < 1) {
        this.emergeT = Math.min(1, this.emergeT + safeDt / EMERGE_DURATION);
        riseScale = Math.max(0.08, easeOutBack(this.emergeT, 1.15));
        gateAlpha = smoothstep(0.0, 0.55, this.emergeT);
      }

      if (this.gateRoot.visible) {
        const waveFrac = this.state.wave / Math.max(1, this.state.totalWaves);
        const modCount = countModBits(this.state.modMask);
        const speedMult = 1 + waveFrac * 0.95 + modCount * 0.28;
        const floatY = Math.sin(time * 1.9) * 0.14;
        const swayY = Math.sin(time * 1.9 + Math.PI) * 0.12;

        // Twin floating obelisk pylons breathe & hover gracefully above pedestal
        this.pylonL.position.set(-2.6, 0.6 * riseScale + floatY * gateAlpha, 0);
        this.pylonR.position.set(2.6, 0.6 * riseScale + swayY * gateAlpha, 0);
        this.pylonL.scale.set(1, Math.max(0.05, riseScale), 1);
        this.pylonR.scale.set(1, Math.max(0.05, riseScale), 1);

        // Floating arch keystone hovers & gently tilts
        this.apexKeystone.position.set(0, 6.6 * riseScale + Math.sin(time * 2.4 + 0.6) * 0.16, 0);
        this.apexKeystone.rotation.y = Math.sin(time * 0.85) * 0.22;
        this.apexKeystone.scale.setScalar(Math.max(0.05, Math.min(1.08, riseScale)));

        // Holographic portal curtain shader
        this.portalCurtain.position.y = 3.55 * riseScale;
        this.portalCurtain.scale.set(1, Math.max(0.05, riseScale), 1);
        this.portalMat.uniforms.uTime.value = time;
        this.portalMat.uniforms.uProgress.value = dissolveProgress;
        this.portalMat.uniforms.uOpacity.value = 0.96 * gateAlpha;
        this.portalMat.uniforms.uIntensity.value = clamp(waveFrac * 0.7 + modCount * 0.15, 0, 1.4);

        this.gateAccentMat.opacity = 0.94 * gateAlpha;
        this.gateTrimMat.opacity = 0.88 * gateAlpha;

        // 3 Orbiting Gyroscopic Rune Rings accelerating with wave progress & modMask
        this.gyroRoot.position.y = this.apexKeystone.position.y;
        this.gyroRoot.scale.setScalar(Math.max(0.05, riseScale));
        if (this.gyroRings.length >= 3) {
          this.gyroRings[0].rotation.y = time * 0.72 * speedMult;
          this.gyroRings[0].rotation.x = 0.42 + Math.sin(time * 0.9) * 0.12;
          this.gyroRings[1].rotation.y = -time * 1.08 * speedMult;
          this.gyroRings[1].rotation.z = -0.34 + Math.cos(time * 1.1) * 0.18;
          this.gyroRings[2].rotation.y = time * 1.55 * speedMult;
          this.gyroRings[2].rotation.x = -0.78 + Math.sin(time * 1.35) * 0.22;
        }
        for (let m = 0; m < this.modCrests.length; m++) {
          const lit = (this.state.modMask & (1 << m)) !== 0;
          const crest = this.modCrests[m];
          crest.mesh.rotation.y = time * (lit ? 2.6 : 0.6) + m;
          crest.mesh.scale.setScalar(lit ? 1.12 + Math.sin(time * 4.5 + m) * 0.1 : 0.78);
          crest.mat.opacity = (lit ? 0.96 : 0.72) * gateAlpha;
        }

        // Wave-counter energy pillars
        for (let i = 0; i < MAX_WAVE_PILLARS; i++) {
          const wp = this.wavePillars[i];
          if (!wp.root.visible) continue;
          const targetIgnite = wp.ignited ? 1 : 0;
          wp.igniteLerp = lerp(wp.igniteLerp, targetIgnite, clamp(safeDt * 6.5, 0, 1));
          const lit = wp.igniteLerp;
          const ph = time * (1.8 + lit * 1.6) + i * 1.15;

          wp.root.scale.set(1, Math.max(0.08, riseScale), 1);
          wp.crystal.position.y = lerp(1.32, 2.08, lit) + Math.sin(ph) * (0.07 + 0.08 * lit);
          wp.crystal.rotation.y = time * (0.8 + lit * 1.8) + i * 0.7;
          wp.crystal.scale.setScalar(lerp(0.84, 1.12, lit));
          wp.crystalMat.opacity = 0.94 * gateAlpha;

          wp.beam.visible = lit > 0.03;
          wp.beam.scale.set(lerp(0.75, 1.08, lit), lerp(0.35, 1.0, lit), lerp(0.75, 1.08, lit));
          wp.beamMat.uniforms.uTime.value = time + i * 0.5;
          wp.beamMat.uniforms.uActive.value = lit;
          wp.beamMat.uniforms.uOpacity.value = gateAlpha;

          wp.ring.position.y = 1.04 + lit * 0.18 + Math.sin(ph * 0.7) * 0.03;
          wp.ring.rotation.z = time * (0.6 + lit * 1.4) * (i % 2 === 0 ? 1 : -1);
          wp.ring.scale.setScalar(lerp(0.88, 1.16, lit));
          wp.ringMat.opacity = lerp(0.35, 0.88, lit) * gateAlpha;
        }

        // Pulsing dark-core ground arena boundary ring
        const arenaDiameter = this.state.radius * 2.15;
        const pulseScale = 1 + Math.sin(time * 2.4) * 0.012;
        this.arenaRing.scale.set(arenaDiameter * pulseScale, arenaDiameter * pulseScale, 1);
        this.arenaRingMat.uniforms.uTime.value = time * (0.85 + waveFrac * 0.35);
        this.arenaRingMat.uniforms.uProgress.value = dissolveProgress;
        this.arenaRingMat.uniforms.uOpacity.value = (0.82 + 0.12 * Math.sin(time * 2.8)) * gateAlpha;
      }
    }

    // 3. Animate active dark-core activation / clear bursts
    for (let i = 0; i < MAX_BURSTS; i++) {
      const b = this.bursts[i];
      if (!b.active) continue;
      b.age += safeDt;
      const u = clamp(b.age / b.duration, 0, 1);
      if (u >= 1) {
        b.active = false;
        b.group.visible = false;
        continue;
      }
      const expand = easeOutExpo(u);
      const ringRadius = lerp(1.1, 12.2, expand) * b.scale;
      b.ring.scale.set(ringRadius, ringRadius, 1);
      b.ringMat.uniforms.uTime.value = time;
      b.ringMat.uniforms.uProgress.value = u;
      b.ringMat.uniforms.uOpacity.value = 1 - smoothstep(0.65, 1.0, u);

      const sheathW = lerp(0.95, 2.35, expand) * b.scale;
      const sheathH = lerp(0.45, 1.38, expand) * b.scale;
      b.sheath.scale.set(sheathW, sheathH, sheathW);
      b.sheath.position.y = 4.25 * sheathH * 0.55;
      b.sheathMat.uniforms.uTime.value = time;
      b.sheathMat.uniforms.uProgress.value = u;
      b.sheathMat.uniforms.uOpacity.value = 1 - smoothstep(0.62, 1.0, u);

      const shardAlpha = 1 - smoothstep(0.55, 1.0, u);
      b.shardMat.opacity = 0.96 * shardAlpha;
      const shardSize = (0.45 + 0.78 * Math.sin(Math.min(1, u * 1.35) * Math.PI)) * b.scale;
      for (const sh of b.shards) {
        const dist = (0.65 + sh.speed * expand) * b.scale;
        const height = (0.9 + Math.sin(u * Math.PI * 0.85) * 3.1 * sh.pitch) * b.scale;
        sh.mesh.position.set(Math.cos(sh.angle) * dist, height, Math.sin(sh.angle) * dist);
        sh.mesh.rotation.set(sh.pitch + u * 1.4, -sh.angle + Math.PI * 0.5, u * sh.spin);
        sh.mesh.scale.setScalar(Math.max(0.02, shardSize));
      }
    }
  }

  /** Hide active gate, clear burst pool, and reset scanner cache (e.g. on realm switch). */
  clear(): void {
    this.state.active = false;
    this.dissolving = false;
    this.dissolveT = 0;
    this.emergeT = 1;
    this.gateRoot.visible = false;

    for (const b of this.bursts) {
      b.active = false;
      b.age = 0;
      b.group.visible = false;
    }
    this.scanT = 0;
    this.lastDim = -999;
    for (const p of this.pedestals) {
      p.active = false;
      p.group.visible = false;
    }
  }

  /** Remove view group from scene and dispose every tracked geometry and material. */
  dispose(): void {
    this.clear();
    this.scene.remove(this.group);
    for (const geo of this.ownedGeos) geo.dispose();
    this.ownedGeos.length = 0;
    for (const mat of this.ownedMats) mat.dispose();
    this.ownedMats.length = 0;
  }

  // ==========================================================================
  // Internal Helpers
  // ==========================================================================

  private applyGateVisualTheme(
    colorHex: number,
    wave: number,
    totalWaves: number,
    radius: number,
    modMask: number,
  ): void {
    setClampedHex(this.gateAccentMat.color, colorHex, 1.78, 0.08, 2.2);
    setClampedHex(this.gateTrimMat.color, colorHex, 1.62, 0.06, 2.2);

    setClampedHex(this.portalMat.uniforms.uAccentColor.value as THREE.Color, colorHex, 1.42, 0.02, 2.05);
    setDarkCoreHex(this.portalMat.uniforms.uCoreColor.value as THREE.Color, colorHex, 0.14);

    setClampedHex(this.arenaRingMat.uniforms.uRingColor.value as THREE.Color, colorHex, 1.38, 0.02, 1.95);
    setDarkCoreHex(this.arenaRingMat.uniforms.uCoreColor.value as THREE.Color, colorHex, 0.14);

    // Update 4 modifier crest crystals around the outer gyroscopic ring
    for (let m = 0; m < this.modCrests.length; m++) {
      const lit = (modMask & (1 << m)) !== 0;
      const mat = this.modCrests[m].mat;
      if (lit) {
        setClampedHex(mat.color, colorHex, 1.95, 0.10, 2.2);
      } else {
        setClampedRGB(mat.color, 0.13, 0.12, 0.18, 2.2);
      }
    }

    // Position and theme the diegetic wave-counter energy pillars evenly around `radius`
    for (let i = 0; i < MAX_WAVE_PILLARS; i++) {
      const wp = this.wavePillars[i];
      if (i >= totalWaves) {
        wp.root.visible = false;
        wp.ignited = false;
        continue;
      }
      const angle = (i / totalWaves) * Math.PI * 2 + Math.PI * 0.25;
      wp.root.position.set(Math.cos(angle) * radius, 0, Math.sin(angle) * radius);
      wp.root.rotation.y = -angle + Math.PI * 0.5;
      wp.root.visible = true;

      // Pillars 0 .. wave-1 ignite brightly; upcoming waves remain in dark obsidian standby
      const ignited = i < wave;
      wp.ignited = ignited;
      if (ignited) {
        setClampedHex(wp.crystalMat.color, colorHex, 1.88, 0.10, 2.2);
        setClampedHex(wp.ringMat.color, colorHex, 1.65, 0.06, 2.2);
      } else {
        setClampedRGB(wp.crystalMat.color, 0.14, 0.14, 0.20, 2.2);
        setClampedRGB(wp.ringMat.color, 0.18, 0.16, 0.24, 2.2);
      }
      setClampedHex(wp.beamMat.uniforms.uAccentColor.value as THREE.Color, colorHex, 1.48, 0.02, 2.0);
      setDarkCoreHex(wp.beamMat.uniforms.uCoreColor.value as THREE.Color, colorHex, 0.14);
    }
  }

  private scanNearbyAltars(world: TrialWorldReader, px: number, py: number, pz: number): void {
    const altarId = B.trial_altar;
    if (!altarId) return;
    const bx = Math.floor(px);
    const by = Math.floor(py);
    const bz = Math.floor(pz);
    const y0 = Math.max(1, by - SCAN_Y);
    const y1 = by + SCAN_Y;

    let count = 0;
    for (let y = y0; y <= y1 && count < MAX_PEDESTALS; y++) {
      for (let dz = -SCAN_R; dz <= SCAN_R && count < MAX_PEDESTALS; dz++) {
        for (let dx = -SCAN_R; dx <= SCAN_R && count < MAX_PEDESTALS; dx++) {
          if (world.getBlock(bx + dx, y, bz + dz) !== altarId) continue;
          const slot = this.pedestals[count++];
          slot.active = true;
          slot.x = bx + dx + 0.5;
          slot.y = y;
          slot.z = bz + dz + 0.5;
          slot.group.position.set(slot.x, slot.y, slot.z);
          slot.group.visible = true;
        }
      }
    }
    for (let i = count; i < MAX_PEDESTALS; i++) {
      this.pedestals[i].active = false;
      this.pedestals[i].group.visible = false;
    }
  }
}
