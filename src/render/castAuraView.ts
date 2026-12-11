// Sculpted 3D Elemental Skill-Casting & Resonance Charge Aura (`CastAuraView`).
// Diegetic casting circle & orbiting resonance halo around any anchor across all 6 elemental
// palettes (`solar`, `frost`, `void`, `lightning`, `verdant`, `aether`):
//   - Ground/Waist Sculpted Arcane Sigil Ring: beveled dark-obsidian outer crown rim, 6 cardinal
//     clasps, razor HDR inner bezel, custom GLSL NormalBlending carved rune disc, & 6 faceted pips.
//   - Twin Counter-Rotating Tilted Resonance Arcs: tapered dual-crescent ribbon rings that tighten
//     inward and accelerate angular velocity as `charge` rises `0 -> 1`.
//   - Release Burst Pulse: `triggerRelease(pos, element)` snaps all rings & pips outward with crisp
//     `easeOutBack` overshoot and fades cleanly over 0.35s.
// ZERO BoxGeometry, ZERO AdditiveBlending (strictly NormalBlending), HDR <= 1.8, zero per-frame allocs.
import * as THREE from 'three';
import { clamp, lerp, smoothstep } from '../core/noise';
import { bakeSculptedGeo, buildLoftedArmorGeo, easeOutBack, easeOutExpo, setClampedRGB, type LoftRing, type RGB } from './bossRig';

export const CAST_AURA_MAX_HDR = 1.8;
export const CAST_AURA_RELEASE_DURATION = 0.35;
export const CAST_AURA_PIP_COUNT = 6;
export const CAST_AURA_ELEMENTS = ['solar', 'frost', 'void', 'lightning', 'verdant', 'aether'] as const;
export type CastAuraElement = (typeof CAST_AURA_ELEMENTS)[number];
export interface CastAuraVec3 { readonly x: number; readonly y: number; readonly z: number; }
export interface CastAuraPalette {
  readonly rimHex: number; readonly accentHex: number; readonly coreHex: number;
  readonly hdrGain: number; readonly accentGain: number; readonly runeStyle: number;
}

export const CAST_AURA_PALETTES: Readonly<Record<CastAuraElement, CastAuraPalette>> = {
  solar:     { rimHex: 0xffb230, accentHex: 0xffe484, coreHex: 0x261108, hdrGain: 1.66, accentGain: 1.78, runeStyle: 0 },
  frost:     { rimHex: 0x58dcff, accentHex: 0xc2f6ff, coreHex: 0x081928, hdrGain: 1.64, accentGain: 1.76, runeStyle: 1 },
  void:      { rimHex: 0xb658ff, accentHex: 0xe6b4ff, coreHex: 0x160824, hdrGain: 1.68, accentGain: 1.78, runeStyle: 2 },
  lightning: { rimHex: 0x2662ff, accentHex: 0x6ea8ff, coreHex: 0x060b2c, hdrGain: 1.74, accentGain: 1.80, runeStyle: 3 },
  verdant:   { rimHex: 0x4ae476, accentHex: 0xbaff9e, coreHex: 0x082012, hdrGain: 1.62, accentGain: 1.74, runeStyle: 4 },
  aether:    { rimHex: 0x66f0d8, accentHex: 0xdcc4ff, coreHex: 0x0c1428, hdrGain: 1.66, accentGain: 1.78, runeStyle: 5 },
};

const DARK_BASE: RGB = [0.065, 0.072, 0.11];
const DARK_RIM: RGB = [0.24, 0.28, 0.38];
const BRIGHT_BASE: RGB = [0.74, 0.78, 0.84];
const BRIGHT_RIM: RGB = [0.98, 0.99, 1.0];

// 1. Custom GLSL Carved Rune Disc Shader (NormalBlending, Strictly Clamped <= 1.8)

const RUNE_DISC_VERT = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const RUNE_DISC_FRAG = /* glsl */ `
uniform vec3 uRimColor;
uniform vec3 uAccentColor;
uniform vec3 uCoreColor;
uniform float uTime;
uniform float uCharge;
uniform float uRelease;
uniform float uOpacity;
uniform float uStyle;
varying vec2 vUv;

float hexDist(vec2 p) {
  p = abs(p);
  return max(dot(p, normalize(vec2(1.0, 1.7320508))), p.x);
}
float triDist(vec2 p) {
  float k = 1.7320508;
  p.x = abs(p.x);
  p.y += 0.3333333;
  if (p.x + k * p.y > 0.0) p = vec2(p.x - k * p.y, -k * p.x - p.y) * 0.5;
  p.x -= clamp(p.x, -1.0, 1.0);
  return -length(p) * sign(p.y);
}
mat2 rot2(float a) {
  float c = cos(a), s = sin(a);
  return mat2(c, -s, s, c);
}

void main() {
  vec2 p = (vUv - 0.5) * 2.0;
  float r = length(p);
  if (r > 1.0) discard;

  float a = atan(p.y, p.x);
  float charge = clamp(uCharge, 0.0, 1.0);
  float rel = clamp(uRelease, 0.0, 1.0);
  float spinRate = 0.55 + charge * 1.45 + rel * 1.8;

  // Dark obsidian negative-space shadow & ink framing (zero milky wash)
  float groundVeil = (1.0 - smoothstep(0.46, 0.98, r)) * (0.20 + 0.10 * charge);
  float inkHalo = (1.0 - smoothstep(0.014, 0.058, abs(r - 0.93))) * 0.36
                + (1.0 - smoothstep(0.012, 0.045, abs(r - 0.58))) * 0.24;

  // Concentric arcane rings & rotating engraved degree ticks
  float rOuter1 = 1.0 - smoothstep(0.005, 0.015, abs(r - 0.93));
  float rOuter2 = 1.0 - smoothstep(0.004, 0.012, abs(r - 0.84));
  float rMid = 1.0 - smoothstep(0.005, 0.014, abs(r - 0.58));
  float rInner = 1.0 - smoothstep(0.004, 0.012, abs(r - 0.29));
  float ticksOuter = smoothstep(0.82, 0.95, cos((a + uTime * spinRate * 0.65) * 24.0))
                   * step(0.845, r) * step(r, 0.925);
  float ticksMid = smoothstep(0.86, 0.97, cos((a - uTime * spinRate * 1.05) * 12.0))
                 * step(0.588, r) * step(r, 0.665);

  // Counter-rotating hexagram & star filigree
  vec2 pr1 = rot2(uTime * spinRate * 0.52) * p;
  vec2 pr2 = rot2(-uTime * spinRate * 0.52) * p;
  float hexLine = (1.0 - smoothstep(0.005, 0.016, abs(hexDist(pr1) - 0.72))) * step(r, 0.84);
  float tri1 = 1.0 - smoothstep(0.007, 0.020, abs(triDist(pr1 * 1.38)));
  float tri2 = 1.0 - smoothstep(0.007, 0.020, abs(triDist(vec2(pr2.x, -pr2.y) * 1.38)));
  float starLines = max(tri1, tri2) * step(r, 0.82);

  // Per-element carved motif (0:solar, 1:frost, 2:void, 3:lightning, 4:verdant, 5:aether)
  float motif = 0.0;
  if (uStyle < 0.5) {
    motif = pow(max(0.0001, cos((a + uTime * 0.4) * 12.0)), 22.0)
          * smoothstep(0.28, 0.42, r) * (1.0 - smoothstep(0.76, 0.86, r));
  } else if (uStyle < 1.5) {
    float hexSpoke = pow(max(0.0001, cos((a - uTime * 0.35) * 6.0)), 36.0) * step(0.24, r) * step(r, 0.82);
    motif = max(hexSpoke, (1.0 - smoothstep(0.005, 0.015, abs(hexDist(pr2) - 0.44))) * 0.85);
  } else if (uStyle < 2.5) {
    motif = pow(max(0.0001, cos(a * 3.0 + r * 9.5 - uTime * 2.4)), 24.0)
          * smoothstep(0.18, 0.34, r) * (1.0 - smoothstep(0.76, 0.90, r));
  } else if (uStyle < 3.5) {
    float zig = sin(r * 26.0 - uTime * 7.0) * 0.085;
    motif = pow(max(0.0001, cos((a + zig) * 6.0)), 32.0)
          * smoothstep(0.22, 0.32, r) * (1.0 - smoothstep(0.80, 0.92, r));
  } else if (uStyle < 4.5) {
    float petalR = 0.58 + 0.18 * cos((a + uTime * 0.45) * 6.0);
    motif = (1.0 - smoothstep(0.006, 0.018, abs(r - petalR))) * step(r, 0.84);
  } else {
    float compass = pow(max(0.0001, cos((a + uTime * 0.5) * 4.0)), 44.0) * step(0.16, r) * step(r, 0.88);
    motif = max(compass, (1.0 - smoothstep(0.004, 0.013, abs(r - 0.43))) * 0.85);
  }

  // Inward charge convergence pulse & outward release shock wave
  float convergeR = 0.92 - fract(uTime * (0.55 + charge * 0.95)) * 0.68;
  float convergeWave = (1.0 - smoothstep(0.0, 0.032, abs(r - convergeR))) * (0.28 + 0.55 * charge);
  float releaseR = 0.18 + rel * 0.84;
  float releaseWave = rel > 0.001 ? (1.0 - smoothstep(0.0, 0.065, abs(r - releaseR))) * (1.0 - rel * 0.65) : 0.0;

  float innerWake = smoothstep(0.08, 0.72, charge + rel * 0.85);
  float baseLines = rOuter1 * 1.15 + rOuter2 * 0.85 + ticksOuter * 0.88 + rMid * 0.82;
  float chargedLines = (rInner * 0.85 + ticksMid * 0.8 + hexLine * 0.78 + starLines * 0.82 + motif * 0.95)
                     * (0.35 + 0.65 * innerWake);
  float sharpLine = smoothstep(0.18, 0.74, clamp(baseLines + chargedLines + convergeWave * 0.42 + releaseWave * 1.15, 0.0, 1.0));
  float hotHighlight = clamp(releaseWave * 0.85 + pow(sharpLine, 2.4) * (0.28 + 0.42 * charge), 0.0, 1.0);

  vec3 col = clamp(mix(uCoreColor * 0.45, mix(uRimColor, uAccentColor, hotHighlight), sharpLine), vec3(0.0), vec3(1.8));
  float alpha = clamp(groundVeil + inkHalo + sharpLine * 0.92, 0.0, 0.96) * clamp(uOpacity, 0.0, 1.0);
  if (alpha < 0.01) discard;
  gl_FragColor = vec4(col, alpha);
}
`;

// 2. Clamped Math & Sculpted Procedural Geometry Builders (Zero BoxGeometry)

function finiteOr(v: number, fallback: number): number {
  return Number.isFinite(v) ? v : fallback;
}

function isValidVec3(v: CastAuraVec3 | null | undefined): v is CastAuraVec3 {
  return v != null && Number.isFinite(v.x) && Number.isFinite(v.y) && Number.isFinite(v.z);
}

function normalizeElement(el: string | null | undefined): CastAuraElement {
  return el && Object.prototype.hasOwnProperty.call(CAST_AURA_PALETTES, el)
    ? (el as CastAuraElement)
    : 'aether';
}

function clampGeoVertexColors(geo: THREE.BufferGeometry, maxVal = 1.0): THREE.BufferGeometry {
  const attr = geo.attributes.color as THREE.BufferAttribute | undefined;
  if (!attr) return geo;
  const arr = attr.array as Float32Array;
  for (let i = 0; i < arr.length; i++) arr[i] = clamp(arr[i], 0, maxVal);
  attr.needsUpdate = true;
  return geo;
}

function setClampedHexHDR(target: THREE.Color, hex: number, gain: number, maxHdr = CAST_AURA_MAX_HDR): void {
  const cap = clamp(finiteOr(maxHdr, CAST_AURA_MAX_HDR), 0, CAST_AURA_MAX_HDR);
  const g = clamp(finiteOr(gain, 1), 0, cap);
  setClampedRGB(target, (((hex >> 16) & 0xff) / 255) * g, (((hex >> 8) & 0xff) / 255) * g, ((hex & 0xff) / 255) * g, cap);
}

function finalizeSculptedGeo(
  positions: number[], indices: number[], base: RGB, rim: RGB, aoStrength: number, metallicSpec: number,
): THREE.BufferGeometry {
  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  indexed.setIndex(indices);
  const geo = indexed.toNonIndexed();
  indexed.dispose();
  geo.computeVertexNormals();
  return clampGeoVertexColors(bakeSculptedGeo(geo, base, rim, { aoStrength, metallicSpec }), 1.0);
}

/** Lofts a closed 6-point chamfered hexagonal-crown ring in the XZ plane. */
function buildBeveledRingGeo(
  radius: number, halfWidth: number, halfHeight: number, segs: number, base: RGB, rim: RGB,
): THREE.BufferGeometry {
  const profile: readonly (readonly [number, number])[] = [
    [-halfWidth, 0], [-halfWidth * 0.58, halfHeight], [halfWidth * 0.58, halfHeight],
    [halfWidth, 0], [halfWidth * 0.58, -halfHeight], [-halfWidth * 0.58, -halfHeight],
  ];
  const pLen = profile.length, positions: number[] = [], indices: number[] = [];
  for (let i = 0; i < segs; i++) {
    const a = (i / segs) * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a);
    for (let p = 0; p < pLen; p++) positions.push(ca * (radius + profile[p][0]), profile[p][1], sa * (radius + profile[p][0]));
  }
  for (let i = 0; i < segs; i++) {
    const rowA = i * pLen, rowB = ((i + 1) % segs) * pLen;
    for (let p = 0; p < pLen; p++) {
      const pNext = (p + 1) % pLen;
      indices.push(rowA + p, rowB + p, rowA + pNext, rowA + pNext, rowB + p, rowB + pNext);
    }
  }
  return finalizeSculptedGeo(positions, indices, base, rim, 0.24, 0.36);
}

/** Circular carved rune disc in the XZ plane with planar `[0..1]` UVs. */
function buildRuneDiscGeo(radius: number, segs = 32): THREE.BufferGeometry {
  const positions: number[] = [], normals: number[] = [], uvs: number[] = [], colors: number[] = [];
  for (let i = 0; i < segs; i++) {
    const a0 = (i / segs) * Math.PI * 2, a1 = ((i + 1) / segs) * Math.PI * 2;
    const c0 = Math.cos(a0), s0 = Math.sin(a0), c1 = Math.cos(a1), s1 = Math.sin(a1);
    positions.push(0, 0, 0, c1 * radius, 0, s1 * radius, c0 * radius, 0, s0 * radius);
    normals.push(0, 1, 0, 0, 1, 0, 0, 1, 0);
    uvs.push(0.5, 0.5, 0.5 + c1 * 0.5, 0.5 + s1 * 0.5, 0.5 + c0 * 0.5, 0.5 + s0 * 0.5);
    colors.push(1, 1, 1, 1, 1, 1, 1, 1, 1);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  return geo;
}

/** Builds twin opposing swept crescent-blade ribbon arcs with a beveled diamond cross-section. */
function buildTaperedRibbonArcGeo(
  radius: number, arcSpanRad: number, maxHalfWidth: number, maxHalfThickness: number,
  segsPerArc: number, base: RGB, rim: RGB,
): THREE.BufferGeometry {
  const positions: number[] = [];
  const indices: number[] = [];
  let vertOffset = 0;
  for (let twin = 0; twin < 2; twin++) {
    const startAngle = twin * Math.PI - arcSpanRad * 0.5;
    for (let i = 0; i <= segsPerArc; i++) {
      const u = i / segsPerArc;
      const a = startAngle + u * arcSpanRad;
      const ca = Math.cos(a), sa = Math.sin(a);
      const taper = Math.pow(Math.max(0.002, Math.sin(u * Math.PI)), 0.62);
      const hw = maxHalfWidth * taper;
      const ht = maxHalfThickness * (0.2 + 0.8 * taper);
      const rMid = radius + hw * 0.14;
      positions.push(
        ca * (rMid + hw), 0, sa * (rMid + hw),
        ca * rMid, ht, sa * rMid,
        ca * (rMid - hw), 0, sa * (rMid - hw),
        ca * rMid, -ht, sa * rMid,
      );
    }
    for (let i = 0; i < segsPerArc; i++) {
      const rowA = vertOffset + i * 4, rowB = vertOffset + (i + 1) * 4;
      for (let p = 0; p < 4; p++) {
        const pNext = (p + 1) % 4;
        indices.push(rowA + p, rowB + p, rowA + pNext, rowA + pNext, rowB + p, rowB + pNext);
      }
    }
    vertOffset += (segsPerArc + 1) * 4;
  }
  return finalizeSculptedGeo(positions, indices, base, rim, 0.16, 0.34);
}

function buildLoftedPart(rings: readonly LoftRing[], base: RGB, rim: RGB, aoStrength: number, metallicSpec: number): THREE.BufferGeometry {
  return clampGeoVertexColors(buildLoftedArmorGeo(rings, 6, base, rim, { aoStrength, metallicSpec }), 1.0);
}

const PIP_SHARD_RINGS: readonly LoftRing[] = [
  { y: -0.15, rx: 0.004, rz: 0.004 },
  { y: -0.05, rx: 0.046, rz: 0.046, sideFlare: 0.14 },
  { y: 0.03, rx: 0.062, rz: 0.062, sideFlare: 0.18 },
  { y: 0.11, rx: 0.036, rz: 0.036, sideFlare: 0.10 },
  { y: 0.21, rx: 0.004, rz: 0.004 },
];
const PIP_COLLAR_RINGS: readonly LoftRing[] = [
  { y: -0.11, rx: 0.036, rz: 0.036 },
  { y: -0.055, rx: 0.072, rz: 0.072, sideFlare: 0.18 },
  { y: -0.015, rx: 0.064, rz: 0.064, sideFlare: 0.12 },
  { y: 0.015, rx: 0.044, rz: 0.044 },
];
const RIM_CLASP_RINGS: readonly LoftRing[] = [
  { y: -0.048, rx: 0.055, rz: 0.078 },
  { y: 0.0, rx: 0.088, rz: 0.118, sideFlare: 0.16, frontCrest: 0.025 },
  { y: 0.048, rx: 0.050, rz: 0.072 },
];

// 3. CastAuraView — Diegetic 3D Elemental Casting Circle & Resonance Halo

export class CastAuraView {
  readonly group = new THREE.Group();

  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];

  private readonly sigilGroup: THREE.Group;
  private readonly pipOrbitGroup: THREE.Group;
  private readonly pipGroups: THREE.Group[] = [];
  private readonly resonanceGroup: THREE.Group;
  private readonly arcGroupA: THREE.Group;
  private readonly arcGroupB: THREE.Group;
  private readonly releaseGroup: THREE.Group;

  private readonly darkRimMat: THREE.MeshBasicMaterial;
  private readonly hdrRimMat: THREE.MeshBasicMaterial;
  private readonly pipShardMat: THREE.MeshBasicMaterial;
  private readonly arcRimMat: THREE.MeshBasicMaterial;
  private readonly releaseRimMat: THREE.MeshBasicMaterial;
  private readonly runeDiscMat: THREE.ShaderMaterial;

  private anchorX = 0; private anchorY = 0; private anchorZ = 0;
  private _element: CastAuraElement = 'aether';
  private targetCharge = 0; private smoothCharge = 0;
  private releaseActive = false; private releaseAge = 0; private releasePower = 0;
  private sigilAngle = 0; private pipOrbitAngle = 0; private arcAngleA = 0; private arcAngleB = 0;
  private clockFallback = 0; private _disposed = false;
  private readonly runeRimCol = new THREE.Color();
  private readonly runeAccentCol = new THREE.Color();
  private readonly runeCoreCol = new THREE.Color();

  constructor(scene?: THREE.Scene) {
    this.group.name = 'cast_aura_view';
    this.group.visible = false;
    this.group.frustumCulled = false;

    this.darkRimMat = this.makeBasicMat(0xffffff, 0.92);
    this.hdrRimMat = this.makeBasicMat(0xffffff, 0.94);
    this.pipShardMat = this.makeBasicMat(0xffffff, 0.95);
    this.arcRimMat = this.makeBasicMat(0xffffff, 0.92);
    this.releaseRimMat = this.makeBasicMat(0xffffff, 0.0);
    this.runeDiscMat = this.trackMat(new THREE.ShaderMaterial({
      vertexShader: RUNE_DISC_VERT,
      fragmentShader: RUNE_DISC_FRAG,
      uniforms: {
        uRimColor: { value: this.runeRimCol }, uAccentColor: { value: this.runeAccentCol },
        uCoreColor: { value: this.runeCoreCol }, uTime: { value: 0 },
        uCharge: { value: 0 }, uRelease: { value: 0 },
        uOpacity: { value: 0 }, uStyle: { value: CAST_AURA_PALETTES.aether.runeStyle },
      },
      blending: THREE.NormalBlending, transparent: true, depthWrite: false,
      side: THREE.DoubleSide, toneMapped: false,
    }));

    // Sculpted procedural geometries (zero BoxGeometry)
    const runeDiscGeo = this.trackGeo(buildRuneDiscGeo(1.16, 32));
    const outerRimGeo = this.trackGeo(buildBeveledRingGeo(1.18, 0.068, 0.042, 24, DARK_BASE, DARK_RIM));
    const innerHdrRimGeo = this.trackGeo(buildBeveledRingGeo(1.10, 0.022, 0.024, 24, BRIGHT_BASE, BRIGHT_RIM));
    const claspGeo = this.trackGeo(buildLoftedPart(RIM_CLASP_RINGS, DARK_BASE, DARK_RIM, 0.24, 0.42));
    const pipCollarGeo = this.trackGeo(buildLoftedPart(PIP_COLLAR_RINGS, DARK_BASE, DARK_RIM, 0.24, 0.40));
    const pipShardGeo = this.trackGeo(buildLoftedPart(PIP_SHARD_RINGS, BRIGHT_BASE, BRIGHT_RIM, 0.10, 0.38));

    // 1. Ground/Waist Sculpted Arcane Sigil Ring + 6 Cardinal Clasps + 6 Orbiting Crystal Pips
    this.sigilGroup = this.makeGroup('cast_sigil_group');
    const innerRim = this.makeMesh(innerHdrRimGeo, this.hdrRimMat, 'sigil_hdr_rim', 6);
    innerRim.position.y = 0.016;
    this.sigilGroup.add(
      this.makeMesh(runeDiscGeo, this.runeDiscMat, 'sigil_rune_disc', 4),
      this.makeMesh(outerRimGeo, this.darkRimMat, 'sigil_beveled_rim', 5),
      innerRim,
    );
    this.pipOrbitGroup = this.makeGroup('sigil_pip_orbit');
    for (let i = 0; i < CAST_AURA_PIP_COUNT; i++) {
      const a = (i / CAST_AURA_PIP_COUNT) * Math.PI * 2;
      const clasp = this.makeMesh(claspGeo, this.darkRimMat, `sigil_clasp_${i}`, 6);
      clasp.position.set(Math.cos(a) * 1.18, 0.008, Math.sin(a) * 1.18);
      clasp.rotation.y = -a + Math.PI * 0.5;
      this.sigilGroup.add(clasp);

      const pip = this.makeGroup(`sigil_pip_${i}`);
      pip.add(
        this.makeMesh(pipCollarGeo, this.darkRimMat, `sigil_pip_collar_${i}`, 6),
        this.makeMesh(pipShardGeo, this.pipShardMat, `sigil_pip_shard_${i}`, 7),
      );
      this.pipOrbitGroup.add(pip);
      this.pipGroups.push(pip);
    }
    this.sigilGroup.add(this.pipOrbitGroup);
    this.group.add(this.sigilGroup);

    // 2. Twin Counter-Rotating Tilted Resonance Arcs
    this.resonanceGroup = this.makeGroup('cast_resonance_group');
    this.resonanceGroup.position.y = 0.68;
    this.arcGroupA = this.buildArcAssembly('resonance_arc_a', 1.06, 1.02, 2.52, 2.60, 0.044, 0.064, 0.024, 0.015);
    this.arcGroupB = this.buildArcAssembly('resonance_arc_b', 0.92, 0.88, 2.46, 2.54, 0.040, 0.058, 0.022, 0.014);
    this.resonanceGroup.add(this.arcGroupA, this.arcGroupB);
    this.group.add(this.resonanceGroup);

    // 3. Release Burst Pulse Shock-Crest Ring
    this.releaseGroup = this.makeGroup('cast_release_group');
    this.releaseGroup.visible = false;
    this.releaseGroup.position.y = 0.14;
    this.releaseGroup.add(
      this.makeMesh(this.trackGeo(buildBeveledRingGeo(1.12, 0.042, 0.028, 24, DARK_BASE, DARK_RIM)), this.darkRimMat, 'release_pulse_core', 6),
      this.makeMesh(this.trackGeo(buildBeveledRingGeo(1.18, 0.036, 0.022, 24, BRIGHT_BASE, BRIGHT_RIM)), this.releaseRimMat, 'release_pulse_rim', 7),
    );
    this.group.add(this.releaseGroup);

    this.applyElementPalette(this._element, 0, 0);
    if (scene) scene.add(this.group);
  }

  private buildArcAssembly(
    name: string, rCore: number, rRim: number, spanCore: number, spanRim: number,
    wCore: number, wRim: number, tCore: number, tRim: number,
  ): THREE.Group {
    const g = this.makeGroup(name);
    g.add(
      this.makeMesh(this.trackGeo(buildTaperedRibbonArcGeo(rCore, spanCore, wCore, tCore, 18, DARK_BASE, DARK_RIM)), this.darkRimMat, `${name}_core`, 6),
      this.makeMesh(this.trackGeo(buildTaperedRibbonArcGeo(rRim, spanRim, wRim, tRim, 18, BRIGHT_BASE, BRIGHT_RIM)), this.arcRimMat, `${name}_rim`, 7),
    );
    return g;
  }

  private makeGroup(name: string): THREE.Group {
    const g = new THREE.Group();
    g.name = name;
    g.frustumCulled = false;
    return g;
  }

  private trackGeo<T extends THREE.BufferGeometry>(geo: T): T { this.geometries.push(geo); return geo; }
  private trackMat<T extends THREE.Material>(mat: T): T { this.materials.push(mat); return mat; }

  private makeBasicMat(colorHex: number, opacity: number): THREE.MeshBasicMaterial {
    return this.trackMat(new THREE.MeshBasicMaterial({
      color: colorHex, vertexColors: true, transparent: true, opacity,
      depthWrite: false, blending: THREE.NormalBlending, toneMapped: false,
    }));
  }

  private makeMesh(geo: THREE.BufferGeometry, mat: THREE.Material, name: string, renderOrder: number): THREE.Mesh {
    const mesh = new THREE.Mesh(geo, mat);
    mesh.name = name;
    mesh.frustumCulled = false;
    mesh.renderOrder = renderOrder;
    return mesh;
  }

  private setAnchor(pos: CastAuraVec3): void {
    if (!isValidVec3(pos)) return;
    this.anchorX = pos.x;
    this.anchorY = pos.y;
    this.anchorZ = pos.z;
    this.group.position.set(this.anchorX, this.anchorY, this.anchorZ);
  }

  get active(): boolean { return this.group.visible; }
  get element(): CastAuraElement { return this._element; }
  get charge(): number { return this.smoothCharge; }
  get releasing(): boolean { return this.releaseActive; }
  get isDisposed(): boolean { return this._disposed; }

  private applyElementPalette(element: CastAuraElement, charge01: number, releaseFlash: number): void {
    const pal = CAST_AURA_PALETTES[element];
    const intensity = clamp(0.76 + 0.24 * clamp(finiteOr(charge01, 0), 0, 1) + 0.14 * clamp(finiteOr(releaseFlash, 0), 0, 1), 0, 1.05);
    const rimGain = Math.min(CAST_AURA_MAX_HDR, pal.hdrGain * intensity);
    const accentGain = Math.min(CAST_AURA_MAX_HDR, pal.accentGain * intensity);

    setClampedHexHDR(this.hdrRimMat.color, pal.rimHex, rimGain, CAST_AURA_MAX_HDR);
    setClampedHexHDR(this.pipShardMat.color, pal.accentHex, accentGain, CAST_AURA_MAX_HDR);
    setClampedHexHDR(this.arcRimMat.color, pal.rimHex, Math.min(CAST_AURA_MAX_HDR, rimGain * 1.04), CAST_AURA_MAX_HDR);
    setClampedHexHDR(this.releaseRimMat.color, pal.accentHex, accentGain, CAST_AURA_MAX_HDR);
    setClampedHexHDR(this.runeRimCol, pal.rimHex, rimGain, CAST_AURA_MAX_HDR);
    setClampedHexHDR(this.runeAccentCol, pal.accentHex, accentGain, CAST_AURA_MAX_HDR);
    setClampedHexHDR(this.runeCoreCol, pal.coreHex, 0.95, 0.45);
    this.runeDiscMat.uniforms.uStyle.value = pal.runeStyle;
  }

  /** Drives active charge state (`charge01` in `[0, 1]`) around `pos` using one of the 6 elemental palettes. */
  setCharge(pos: CastAuraVec3, charge01: number, element: CastAuraElement = 'aether'): void {
    if (this._disposed) return;
    const c = clamp(finiteOr(charge01, 0), 0, 1);
    this.setAnchor(pos);

    if (c > 1e-4) {
      this._element = normalizeElement(element);
      this.targetCharge = c;
      if (this.releaseActive && this.releaseAge > 0.04) {
        this.releaseActive = false;
        this.releaseAge = 0;
        this.releaseGroup.visible = false;
      }
      this.group.visible = true;
      this.applyElementPalette(this._element, Math.max(this.smoothCharge, c), 0);
    } else {
      this.targetCharge = 0;
      if (!this.releaseActive && this.smoothCharge <= 1e-4) this.group.visible = false;
    }
  }

  /** Snaps all rings & pips outward with crisp overshoot and fades cleanly over 0.35s. */
  triggerRelease(pos: CastAuraVec3, element?: CastAuraElement): void {
    if (this._disposed) return;
    this.setAnchor(pos);
    if (element !== undefined) this._element = normalizeElement(element);

    this.releasePower = Math.max(0.62, this.smoothCharge, this.targetCharge);
    this.targetCharge = 0;
    this.smoothCharge = 0;
    this.releaseActive = true;
    this.releaseAge = 0;
    this.group.visible = true;
    this.releaseGroup.visible = true;
    this.applyElementPalette(this._element, this.releasePower, 1.0);
    this.applyVisualState(this.clockFallback);
  }

  /** Advances charge convergence, counter-rotating arcs, crystal pips, and release burst. Zero allocations. */
  update(dt: number, time: number): void {
    if (this._disposed) return;
    const safeDt = Number.isFinite(dt) ? clamp(dt, 0, 0.5) : 0;
    const safeTime = Number.isFinite(time) ? time : this.clockFallback + safeDt;
    this.clockFallback = safeTime;
    if (!this.group.visible && this.targetCharge <= 1e-4 && !this.releaseActive) return;

    const rate = this.targetCharge > this.smoothCharge ? 14.0 : 10.5;
    this.smoothCharge = lerp(this.smoothCharge, this.targetCharge, 1 - Math.exp(-safeDt * rate));
    if (this.targetCharge <= 1e-4 && this.smoothCharge < 0.004) this.smoothCharge = 0;

    if (this.releaseActive) {
      this.releaseAge += safeDt;
      if (this.releaseAge >= CAST_AURA_RELEASE_DURATION) {
        this.releaseActive = false;
        this.releaseAge = 0;
        this.releasePower = 0;
        this.releaseGroup.visible = false;
        if (this.targetCharge <= 1e-4) { this.clear(); return; }
      }
    } else if (this.targetCharge <= 1e-4 && this.smoothCharge <= 0) {
      this.clear();
      return;
    }

    const effCharge = this.releaseActive ? this.releasePower : this.smoothCharge;
    const relBoost = this.releaseActive ? 1.0 - clamp(this.releaseAge / CAST_AURA_RELEASE_DURATION, 0, 1) : 0;
    const arcSpeed = 1.65 + 6.0 * effCharge + 6.8 * relBoost;
    this.sigilAngle += safeDt * (0.55 + 1.45 * effCharge + 2.4 * relBoost);
    this.pipOrbitAngle -= safeDt * (0.95 + 2.25 * effCharge + 4.2 * relBoost);
    this.arcAngleA += safeDt * arcSpeed;
    this.arcAngleB -= safeDt * (arcSpeed * 1.18);

    this.applyVisualState(safeTime);
  }

  private applyVisualState(time: number): void {
    const c = clamp(this.smoothCharge, 0, 1);
    const relU = this.releaseActive ? clamp(this.releaseAge / CAST_AURA_RELEASE_DURATION, 0, 1) : 0;
    const relSnap = this.releaseActive ? easeOutBack(clamp(relU / 0.54, 0, 1), 1.92) : 0;
    const relFade = this.releaseActive ? 1 - smoothstep(0.36, 1.0, relU) : 1;
    const alpha = this.releaseActive ? relFade : smoothstep(0.0, 0.14, c);
    const effCharge = this.releaseActive ? this.releasePower : c;
    const relFlash = this.releaseActive ? Math.max(0, 1 - relU * 2.2) : 0;

    this.group.position.set(this.anchorX, this.anchorY, this.anchorZ);
    this.applyElementPalette(this._element, effCharge, relFlash);

    // 1. Ground/Waist Arcane Sigil Ring + 6 Orbiting Crystal Pips
    const sigilChargeScale = 0.54 + 0.52 * smoothstep(0, 1, effCharge);
    const sigilScale = this.releaseActive
      ? sigilChargeScale + 0.56 * relSnap
      : sigilChargeScale + Math.sin(time * 4.4) * 0.022 * effCharge;
    this.sigilGroup.position.set(0, 0.06 + 0.07 * effCharge + Math.sin(time * 3.6) * 0.015, 0);
    this.sigilGroup.rotation.set(0, this.sigilAngle, 0);
    this.sigilGroup.scale.setScalar(sigilScale);

    const pipRadius = this.releaseActive ? lerp(1.06, 1.72, relSnap) : lerp(1.26, 1.04, effCharge);
    const pipScale = this.releaseActive ? (0.95 + 0.35 * relFlash) * (0.35 + 0.65 * relFade) : 0.58 + 0.52 * effCharge;
    this.pipOrbitGroup.rotation.set(0, this.pipOrbitAngle, 0);
    for (let i = 0; i < CAST_AURA_PIP_COUNT; i++) {
      const pip = this.pipGroups[i];
      const a = (i / CAST_AURA_PIP_COUNT) * Math.PI * 2;
      const bob = Math.sin(time * 4.2 + i * 1.0472) * (0.04 + 0.03 * effCharge);
      const lift = 0.22 + 0.16 * effCharge + (this.releaseActive ? 0.24 * relSnap : 0);
      pip.position.set(Math.cos(a) * pipRadius, lift + bob, Math.sin(a) * pipRadius);
      pip.rotation.set(this.releaseActive ? -0.45 * relSnap : 0.16 + 0.26 * effCharge, -a + time * (1.8 + 2.4 * effCharge), Math.sin(time * 3.2 + i) * 0.14);
      pip.scale.setScalar(pipScale);
    }

    // 2. Twin Counter-Rotating Tilted Resonance Arcs (tighten & accelerate with charge, snap out on release)
    const tightenedScale = lerp(1.34, 0.82, effCharge);
    const arcScaleA = this.releaseActive ? tightenedScale + 0.78 * relSnap : tightenedScale * (1 + Math.sin(time * 5.2) * 0.025);
    const arcScaleB = this.releaseActive ? tightenedScale * 0.94 + 0.88 * relSnap : tightenedScale * (0.96 - Math.sin(time * 5.2) * 0.025);
    const wobble = Math.sin(time * 2.4) * 0.08;
    this.resonanceGroup.position.set(0, 0.68 + 0.10 * effCharge, 0);
    this.arcGroupA.rotation.set(0.42 + 0.14 * effCharge + wobble, this.arcAngleA, 0.26 - wobble * 0.6);
    this.arcGroupA.scale.setScalar(arcScaleA);
    this.arcGroupB.rotation.set(-0.48 - 0.14 * effCharge - wobble, this.arcAngleB, -0.32 + wobble * 0.6);
    this.arcGroupB.scale.setScalar(arcScaleB);

    // 3. Release Burst Shock-Crest Ring
    if (this.releaseActive) {
      const pulseScale = 0.62 + 1.38 * (easeOutExpo(clamp(relU / 0.78, 0, 1)) + Math.sin(relU * Math.PI) * 0.14);
      this.releaseGroup.visible = true;
      this.releaseGroup.position.set(0, 0.12 + 0.16 * relU, 0);
      this.releaseGroup.rotation.set(0, -this.sigilAngle * 1.4, 0);
      this.releaseGroup.scale.set(pulseScale, 1.0 + 0.45 * relFlash, pulseScale);
      this.releaseRimMat.opacity = clamp(relFade * 0.96, 0, 1);
    } else {
      this.releaseGroup.visible = false;
      this.releaseGroup.scale.set(1, 1, 1);
      this.releaseRimMat.opacity = 0;
    }

    this.darkRimMat.opacity = clamp(0.92 * alpha, 0, 1);
    this.hdrRimMat.opacity = clamp(0.95 * alpha, 0, 1);
    this.pipShardMat.opacity = clamp(0.96 * alpha, 0, 1);
    this.arcRimMat.opacity = clamp((0.68 + 0.28 * effCharge) * alpha, 0, 1);
    const u = this.runeDiscMat.uniforms;
    u.uTime.value = time;
    u.uCharge.value = effCharge;
    u.uRelease.value = relU;
    u.uOpacity.value = clamp(alpha, 0, 1);
  }

  /** Immediately resets and hides the aura without disposing GPU resources. */
  clear(): void {
    this.targetCharge = this.smoothCharge = this.releaseAge = this.releasePower = 0;
    this.releaseActive = this.group.visible = this.releaseGroup.visible = false;
    this.releaseGroup.scale.set(1, 1, 1);
    this.darkRimMat.opacity = this.hdrRimMat.opacity = this.pipShardMat.opacity = 0;
    this.arcRimMat.opacity = this.releaseRimMat.opacity = 0;
    const u = this.runeDiscMat.uniforms;
    u.uOpacity.value = u.uCharge.value = u.uRelease.value = 0;
  }

  /** Cleanly disposes all owned geometries & materials and detaches from parent. Idempotent. */
  dispose(): void {
    if (this._disposed) return;
    this._disposed = true;
    this.clear();
    if (this.group.parent) this.group.parent.remove(this.group);
    for (const geo of this.geometries) geo.dispose();
    this.geometries.length = 0;
    for (const mat of this.materials) mat.dispose();
    this.materials.length = 0;
    this.group.clear();
  }
}
