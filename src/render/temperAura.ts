// Weapon Tempering Visual Evolution Aura (`TemperAuraView`).
// Renders a compact, sculpted, dark-fantasy weapon tempering aura attachable directly
// to `handGroup` (first-person viewmodel) or any world-space weapon mount:
//   - Level 0: completely hidden (`group.visible = false`)
//   - Level 1..2 (+1 Honed, +2 Tempered): crisp faint metallic glint sparks drifting upward
//   - Level 3..4 (+3 Resonant, +4 Ascended): adds a delicate tilted faceted runic resonance
//     collar ring + rising diamond sparks tinted by the tier color from `TEMPER_TIERS`
//   - Level 5 (+5 Star-Forged): adds dual counter-rotating sculpted star-forged micro-rings
//     + orbiting 4-point diamond star-motes tightly hugging the blade (crosshair-safe)
//
// Craft constraints:
//   - ZERO `BoxGeometry`
//   - ZERO `AdditiveBlending` (strictly `THREE.NormalBlending`)
//   - Strictly clamped HDR `<= 2.0` on all material & vertex colors
//   - Clean, idempotent `dispose()` freeing all owned geometries and materials
import * as THREE from 'three';
import { clamp } from '../core/noise';
import {
  MAX_TEMPER_LEVEL,
  TEMPER_TIERS,
  temperTierOf,
  type TemperLevel,
} from '../data/mastery';
import {
  bakeSculptedGeo,
  buildLoftedArmorGeo,
  setClampedRGB,
  type RGB,
} from './bossRig';

/** Strict upper bound on any RGB channel emitted by TemperAuraView. */
export const MAX_TEMPER_HDR = 2.0;

const DARK_FORGE_BASE: RGB = [0.09, 0.10, 0.14];
const DARK_FORGE_RIM: RGB = [0.34, 0.39, 0.50];
const STAR_FORGE_BASE: RGB = [0.13, 0.12, 0.17];
const STAR_FORGE_RIM: RGB = [0.46, 0.44, 0.56];
const BRIGHT_FACET_BASE: RGB = [0.76, 0.79, 0.84];
const BRIGHT_FACET_RIM: RGB = [0.98, 0.99, 1.0];

const GLINT_COUNT = 8;
const DIAMOND_COUNT = 8;
const STAR_MOTE_COUNT = 6;

const DEFAULT_TIER1_COLOR = TEMPER_TIERS[0]?.color ?? 0xd4d6dc;

interface GlintSlot {
  mesh: THREE.Mesh;
  baseAngle: number;
  radius: number;
  yMin: number;
  ySpan: number;
  speed: number;
  phase: number;
  swayAmp: number;
  baseScale: number;
  spinSpeed: number;
}

interface DiamondSlot {
  mesh: THREE.Mesh;
  baseAngle: number;
  radius: number;
  yMin: number;
  ySpan: number;
  speed: number;
  phase: number;
  helixRate: number;
  baseScale: number;
  tiltX: number;
  tiltZ: number;
}

interface StarMoteSlot {
  mesh: THREE.Mesh;
  orbitRadius: number;
  baseY: number;
  bobAmp: number;
  orbitSpeed: number;
  phase: number;
  dir: number;
  baseScale: number;
  twinkleRate: number;
}

/**
 * Clamps every vertex color channel of a BufferGeometry to `[0, maxVal]`.
 * Keeps HDR accent geometry vertex colors `<= 1.0` so `vertexColor * material.color <= MAX_TEMPER_HDR`.
 */
function clampGeoVertexColors(geo: THREE.BufferGeometry, maxVal = 1.0): THREE.BufferGeometry {
  const attr = geo.attributes.color as THREE.BufferAttribute | undefined;
  if (!attr) return geo;
  const arr = attr.array as Float32Array;
  for (let i = 0; i < arr.length; i++) {
    arr[i] = clamp(arr[i], 0, maxVal);
  }
  attr.needsUpdate = true;
  return geo;
}

/**
 * Sets a THREE.Color from a 24-bit hex and HDR gain while strictly clamping every RGB channel <= MAX_TEMPER_HDR.
 */
function setClampedTierColor(
  target: THREE.Color,
  colorHex: number,
  hdrGain: number,
  whiteLift = 0,
): void {
  const r0 = ((colorHex >> 16) & 0xff) / 255;
  const g0 = ((colorHex >> 8) & 0xff) / 255;
  const b0 = (colorHex & 0xff) / 255;
  const r = (r0 + (1 - r0) * whiteLift) * hdrGain;
  const g = (g0 + (1 - g0) * whiteLift) * hdrGain;
  const b = (b0 + (1 - b0) * whiteLift) * hdrGain;
  setClampedRGB(target, r, g, b, MAX_TEMPER_HDR);
}

/**
 * Sculpted elongated 4-sided faceted diamond glint spark (zero BoxGeometry).
 * Tapered sharp lower tip, raised faceted crown, needle apex for crisp metallic glint motion.
 */
function buildGlintSparkGeo(): THREE.BufferGeometry {
  const geo = buildLoftedArmorGeo(
    [
      { y: -0.011, rx: 0.0005, rz: 0.0005 },
      { y: -0.003, rx: 0.0038, rz: 0.0028, sideFlare: 0.18 },
      { y: 0.0025, rx: 0.0052, rz: 0.0036, sideFlare: 0.24 },
      { y: 0.0085, rx: 0.0026, rz: 0.0020, sideFlare: 0.12 },
      { y: 0.0145, rx: 0.0004, rz: 0.0004 },
    ],
    4,
    BRIGHT_FACET_BASE,
    BRIGHT_FACET_RIM,
    { aoStrength: 0.08, metallicSpec: 0.28 },
  );
  return clampGeoVertexColors(geo, 1.0);
}

/**
 * Sculpted 6-sided faceted runic diamond crystal for +3..+5 rising tier-tinted sparks.
 */
function buildRisingDiamondGeo(): THREE.BufferGeometry {
  const geo = buildLoftedArmorGeo(
    [
      { y: -0.013, rx: 0.0006, rz: 0.0006 },
      { y: -0.004, rx: 0.0058, rz: 0.0048, sideFlare: 0.20 },
      { y: 0.002, rx: 0.0074, rz: 0.0062, sideFlare: 0.26, frontCrest: 0.0012, backCrest: 0.0012 },
      { y: 0.0095, rx: 0.0042, rz: 0.0036, sideFlare: 0.14 },
      { y: 0.017, rx: 0.0005, rz: 0.0005 },
    ],
    6,
    BRIGHT_FACET_BASE,
    BRIGHT_FACET_RIM,
    { aoStrength: 0.06, metallicSpec: 0.30 },
  );
  return clampGeoVertexColors(geo, 1.0);
}

/**
 * Sculpted beveled polygonal metallic collar ring with hexagonal cross-section
 * and subtle alternating cardinal rune-crest bosses (zero BoxGeometry).
 */
function buildFacetedRingFrameGeo(
  innerR: number,
  outerR: number,
  halfH: number,
  sides: number,
  prowCount: number,
  prowLen: number,
  base: RGB,
  rim: RGB,
): THREE.BufferGeometry {
  // 4-point beveled diamond/chamfer cross-section around the ring loop:
  // 0: inner edge, 1: top ridge, 2: outer edge (with optional sculpted prow), 3: bottom ridge
  const midR = (innerR + outerR) * 0.5;
  const profileCount = 4;
  const positions: number[] = [];
  const indices: number[] = [];

  for (let s = 0; s < sides; s++) {
    const a = (s / sides) * Math.PI * 2;
    const ca = Math.cos(a);
    const sa = Math.sin(a);

    // Sculpted cardinal prows / rune bosses around the outer silhouette
    let prow = 0;
    let hBoost = 1.0;
    if (prowCount > 0 && prowLen > 0) {
      const step = sides / prowCount;
      const mod = s % step;
      if (mod === 0) {
        prow = prowLen;
        hBoost = 1.18;
      }
    }

    const rOuter = outerR + prow;
    const rMid = midR + prow * 0.32;
    const hh = halfH * hBoost;

    // 0: inner bevel apex
    positions.push(ca * innerR, 0, sa * innerR);
    // 1: upper ridge bevel
    positions.push(ca * rMid, hh, sa * rMid);
    // 2: outer bevel apex
    positions.push(ca * rOuter, 0, sa * rOuter);
    // 3: lower ridge bevel
    positions.push(ca * rMid, -hh, sa * rMid);
  }

  for (let s = 0; s < sides; s++) {
    const sNext = (s + 1) % sides;
    const rowA = s * profileCount;
    const rowB = sNext * profileCount;
    for (let p = 0; p < profileCount; p++) {
      const pNext = (p + 1) % profileCount;
      indices.push(rowA + p, rowB + p, rowA + pNext);
      indices.push(rowA + pNext, rowB + p, rowB + pNext);
    }
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  indexed.setIndex(indices);
  const geo = indexed.toNonIndexed();
  indexed.dispose();
  geo.computeVertexNormals();
  return clampGeoVertexColors(
    bakeSculptedGeo(geo, base, rim, { aoStrength: 0.22, metallicSpec: 0.36 }),
    1.35,
  );
}

/**
 * Segmented faceted runic inlay arcs nestled along the collar ring's beveled upper/outer seam.
 * Creates crisp dark-core + clamped-HDR runic contrast without any washed-out glow blob.
 */
function buildCollarRuneInlayGeo(
  innerR: number,
  outerR: number,
  halfH: number,
  segCount: number,
): THREE.BufferGeometry {
  const positions: number[] = [];
  const indices: number[] = [];
  const arcStep = (Math.PI * 2) / segCount;
  const arcSpan = arcStep * 0.56;
  const subDivs = 2;

  for (let seg = 0; seg < segCount; seg++) {
    const aStart = seg * arcStep + (arcStep - arcSpan) * 0.5;
    const baseVertex = positions.length / 3;
    const rings = subDivs + 1;

    for (let k = 0; k <= subDivs; k++) {
      const u = k / subDivs;
      const a = aStart + u * arcSpan;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      // Taper ends of each rune segment into faceted points
      const taper = 1 - Math.abs(u - 0.5) * 0.55;
      const rMid = (innerR + outerR) * 0.5;
      const rHalf = (outerR - innerR) * 0.5 * taper;
      const hh = halfH * taper;

      // 4-point diamond cross-section
      positions.push(ca * (rMid - rHalf), 0, sa * (rMid - rHalf));
      positions.push(ca * rMid, hh, sa * rMid);
      positions.push(ca * (rMid + rHalf), 0, sa * (rMid + rHalf));
      positions.push(ca * rMid, -hh, sa * rMid);
    }

    for (let k = 0; k < subDivs; k++) {
      const rA = baseVertex + k * 4;
      const rB = baseVertex + (k + 1) * 4;
      for (let p = 0; p < 4; p++) {
        const pn = (p + 1) % 4;
        indices.push(rA + p, rB + p, rA + pn);
        indices.push(rA + pn, rB + p, rB + pn);
      }
    }

    // End caps
    const first = baseVertex;
    indices.push(first, first + 1, first + 2, first, first + 2, first + 3);
    const last = baseVertex + (rings - 1) * 4;
    indices.push(last, last + 2, last + 1, last, last + 3, last + 2);
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  indexed.setIndex(indices);
  const geo = indexed.toNonIndexed();
  indexed.dispose();
  geo.computeVertexNormals();
  return clampGeoVertexColors(
    bakeSculptedGeo(geo, BRIGHT_FACET_BASE, BRIGHT_FACET_RIM, { aoStrength: 0.05, metallicSpec: 0.25 }),
    1.0,
  );
}

/**
 * Razor-thin faceted diamond-profile luminous trim loop for the +5 Star-Forged micro-rings.
 */
function buildRazorRimLoopGeo(radius: number, tubeR: number, sides: number): THREE.BufferGeometry {
  const positions: number[] = [];
  const indices: number[] = [];

  for (let s = 0; s < sides; s++) {
    const a = (s / sides) * Math.PI * 2;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    positions.push(ca * (radius - tubeR), 0, sa * (radius - tubeR));
    positions.push(ca * radius, tubeR * 1.15, sa * radius);
    positions.push(ca * (radius + tubeR), 0, sa * (radius + tubeR));
    positions.push(ca * radius, -tubeR * 1.15, sa * radius);
  }

  for (let s = 0; s < sides; s++) {
    const sn = (s + 1) % sides;
    const rA = s * 4;
    const rB = sn * 4;
    for (let p = 0; p < 4; p++) {
      const pn = (p + 1) % 4;
      indices.push(rA + p, rB + p, rA + pn);
      indices.push(rA + pn, rB + p, rB + pn);
    }
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  indexed.setIndex(indices);
  const geo = indexed.toNonIndexed();
  indexed.dispose();
  geo.computeVertexNormals();
  return clampGeoVertexColors(
    bakeSculptedGeo(geo, BRIGHT_FACET_BASE, BRIGHT_FACET_RIM, { aoStrength: 0.04, metallicSpec: 0.22 }),
    1.0,
  );
}

/**
 * Sculpted 3D 4-pointed celestial star-diamond crystal for +5 Star-Forged orbiting star-motes.
 */
function buildStarMoteGeo(): THREE.BufferGeometry {
  const yTip = 0.0135;
  const xTip = 0.0102;
  const zPeak = 0.0036;
  const diag = 0.0034;

  // 10 vertices: 2 Z-axis facet peaks + 4 outer star tips + 4 inner diagonal waist notches
  const verts: readonly [number, number, number][] = [
    [0, 0, zPeak],        // 0: front center peak
    [0, 0, -zPeak],       // 1: back center peak
    [0, yTip, 0],         // 2: top star tip
    [diag, diag, 0],      // 3: top-right waist
    [xTip, 0, 0],         // 4: right star tip
    [diag, -diag, 0],     // 5: bottom-right waist
    [0, -yTip, 0],        // 6: bottom star tip
    [-diag, -diag, 0],    // 7: bottom-left waist
    [-xTip, 0, 0],        // 8: left star tip
    [-diag, diag, 0],     // 9: top-left waist
  ];

  const positions: number[] = [];
  for (const v of verts) positions.push(v[0], v[1], v[2]);

  const indices: number[] = [];
  const ring = [2, 3, 4, 5, 6, 7, 8, 9];
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i];
    const b = ring[(i + 1) % ring.length];
    // Front (+Z) facets
    indices.push(0, b, a);
    // Back (-Z) facets
    indices.push(1, a, b);
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  indexed.setIndex(indices);
  const geo = indexed.toNonIndexed();
  indexed.dispose();
  geo.computeVertexNormals();
  return clampGeoVertexColors(
    bakeSculptedGeo(geo, BRIGHT_FACET_BASE, BRIGHT_FACET_RIM, { aoStrength: 0.05, metallicSpec: 0.34 }),
    1.0,
  );
}

/**
 * Weapon Tempering Visual Evolution Aura (`TemperAuraView`).
 * Attach `view.group` directly to `handGroup` (or a world-space weapon mount) and drive via
 * `setLevel(level, colorHex?)` and `update(dt, time)`.
 */
export class TemperAuraView {
  readonly group = new THREE.Group();

  private readonly auraAnchor = new THREE.Group();
  private readonly glintGroup = new THREE.Group();
  private readonly collarGroup = new THREE.Group();
  private readonly collarSpinGroup = new THREE.Group();
  private readonly diamondGroup = new THREE.Group();
  private readonly starRingsGroup = new THREE.Group();
  private readonly starRingUpperPivot = new THREE.Group();
  private readonly starRingUpperSpin = new THREE.Group();
  private readonly starRingLowerPivot = new THREE.Group();
  private readonly starRingLowerSpin = new THREE.Group();
  private readonly starMotesGroup = new THREE.Group();

  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];

  private readonly glintMat: THREE.MeshBasicMaterial;
  private readonly collarFrameMat: THREE.MeshBasicMaterial;
  private readonly collarRuneMat: THREE.MeshBasicMaterial;
  private readonly diamondMat: THREE.MeshBasicMaterial;
  private readonly starRingFrameMat: THREE.MeshBasicMaterial;
  private readonly starRingRimMat: THREE.MeshBasicMaterial;
  private readonly starMoteMat: THREE.MeshBasicMaterial;

  private readonly glints: GlintSlot[] = [];
  private readonly diamonds: DiamondSlot[] = [];
  private readonly starMotes: StarMoteSlot[] = [];

  private _level: TemperLevel = 0;
  private _colorHex: number = DEFAULT_TIER1_COLOR;
  private _collarSpinAngle = 0;
  private _starSpinUpper = 0;
  private _starSpinLower = 0;
  private _disposed = false;

  constructor() {
    this.group.name = 'temper_aura_root';
    this.group.visible = false;
    this.group.frustumCulled = false;

    // Positioned cleanly around the held weapon's hilt-to-blade collar inside `handGroup`
    // (grip center sits at (0, -0.026, -0.1575); blade extends upward & slightly forward along -Z).
    // Compact radii keep the entire aura hugging the weapon silhouette, far clear of the crosshair.
    this.auraAnchor.name = 'temper_aura_anchor';
    this.auraAnchor.position.set(0.068, 0.068, -0.192);
    this.auraAnchor.rotation.set(-0.22, 0.06, -0.28);
    this.auraAnchor.frustumCulled = false;
    this.group.add(this.auraAnchor);

    // 1. Owned Materials — strictly THREE.NormalBlending (ZERO AdditiveBlending), toneMapped: false
    this.glintMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(1, 1, 1),
        vertexColors: true,
        transparent: true,
        opacity: 0.62,
        blending: THREE.NormalBlending,
        depthWrite: false,
        toneMapped: false,
      }),
    );

    this.collarFrameMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(1, 1, 1),
        vertexColors: true,
        transparent: true,
        opacity: 0.90,
        blending: THREE.NormalBlending,
        depthWrite: true,
        toneMapped: false,
      }),
    );

    this.collarRuneMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(1, 1, 1),
        vertexColors: true,
        transparent: true,
        opacity: 0.88,
        blending: THREE.NormalBlending,
        depthWrite: false,
        toneMapped: false,
      }),
    );

    this.diamondMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(1, 1, 1),
        vertexColors: true,
        transparent: true,
        opacity: 0.84,
        blending: THREE.NormalBlending,
        depthWrite: false,
        toneMapped: false,
      }),
    );

    this.starRingFrameMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(1, 1, 1),
        vertexColors: true,
        transparent: true,
        opacity: 0.92,
        blending: THREE.NormalBlending,
        depthWrite: true,
        toneMapped: false,
      }),
    );

    this.starRingRimMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(1, 1, 1),
        vertexColors: true,
        transparent: true,
        opacity: 0.90,
        blending: THREE.NormalBlending,
        depthWrite: false,
        toneMapped: false,
      }),
    );

    this.starMoteMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(1, 1, 1),
        vertexColors: true,
        transparent: true,
        opacity: 0.92,
        blending: THREE.NormalBlending,
        depthWrite: false,
        toneMapped: false,
      }),
    );

    // 2. Level 1..2+: Metallic Glint Sparks drifting slowly upward along the weapon silhouette
    this.glintGroup.name = 'temper_glint_sparks';
    this.glintGroup.visible = false;
    this.glintGroup.frustumCulled = false;
    this.auraAnchor.add(this.glintGroup);

    const glintGeo = this.trackGeo(buildGlintSparkGeo());
    for (let i = 0; i < GLINT_COUNT; i++) {
      const mesh = new THREE.Mesh(glintGeo, this.glintMat);
      mesh.name = `temper_glint_${i}`;
      mesh.frustumCulled = false;
      this.glintGroup.add(mesh);

      const golden = i * 2.399963229728653; // golden angle spacing
      this.glints.push({
        mesh,
        baseAngle: golden,
        radius: 0.028 + (i % 4) * 0.009,
        yMin: -0.025 + (i % 3) * 0.015,
        ySpan: 0.25 + (i % 2) * 0.045,
        speed: 0.26 + (i % 4) * 0.055,
        phase: (i / GLINT_COUNT) + (i % 2) * 0.07,
        swayAmp: 0.006 + (i % 3) * 0.002,
        baseScale: 0.72 + (i % 3) * 0.16,
        spinSpeed: (i % 2 === 0 ? 1 : -1) * (1.8 + (i % 3) * 0.65),
      });
    }

    // 3. Level 3..4+: Delicate Tilted Faceted Runic Resonance Collar Ring
    this.collarGroup.name = 'temper_resonance_collar';
    this.collarGroup.visible = false;
    this.collarGroup.frustumCulled = false;
    this.collarGroup.position.set(0, 0.015, 0);
    this.collarGroup.rotation.set(0.28, 0, -0.16);
    this.auraAnchor.add(this.collarGroup);

    this.collarSpinGroup.name = 'temper_collar_spin';
    this.collarSpinGroup.frustumCulled = false;
    this.collarGroup.add(this.collarSpinGroup);

    const collarFrameGeo = this.trackGeo(
      buildFacetedRingFrameGeo(0.054, 0.066, 0.0072, 12, 4, 0.0075, DARK_FORGE_BASE, DARK_FORGE_RIM),
    );
    const collarFrameMesh = new THREE.Mesh(collarFrameGeo, this.collarFrameMat);
    collarFrameMesh.name = 'temper_collar_frame';
    collarFrameMesh.frustumCulled = false;
    this.collarSpinGroup.add(collarFrameMesh);

    const collarRuneGeo = this.trackGeo(buildCollarRuneInlayGeo(0.056, 0.065, 0.0086, 8));
    const collarRuneMesh = new THREE.Mesh(collarRuneGeo, this.collarRuneMat);
    collarRuneMesh.name = 'temper_collar_runes';
    collarRuneMesh.frustumCulled = false;
    this.collarSpinGroup.add(collarRuneMesh);

    // 4. Level 3..4+: Rising Tier-Tinted Faceted Diamond Sparks
    this.diamondGroup.name = 'temper_diamond_sparks';
    this.diamondGroup.visible = false;
    this.diamondGroup.frustumCulled = false;
    this.auraAnchor.add(this.diamondGroup);

    const diamondGeo = this.trackGeo(buildRisingDiamondGeo());
    for (let i = 0; i < DIAMOND_COUNT; i++) {
      const mesh = new THREE.Mesh(diamondGeo, this.diamondMat);
      mesh.name = `temper_diamond_${i}`;
      mesh.frustumCulled = false;
      this.diamondGroup.add(mesh);

      const angle = (i / DIAMOND_COUNT) * Math.PI * 2 + 0.35;
      this.diamonds.push({
        mesh,
        baseAngle: angle,
        radius: 0.044 + (i % 3) * 0.011,
        yMin: -0.01 + (i % 2) * 0.02,
        ySpan: 0.28 + (i % 3) * 0.025,
        speed: 0.34 + (i % 4) * 0.06,
        phase: (i / DIAMOND_COUNT) + 0.13,
        helixRate: (i % 2 === 0 ? 1 : -1) * (1.15 + (i % 3) * 0.28),
        baseScale: 0.68 + (i % 3) * 0.16,
        tiltX: ((i % 3) - 1) * 0.22,
        tiltZ: (((i + 1) % 3) - 1) * 0.20,
      });
    }

    // 5. Level 5 (+5 Star-Forged): Dual Counter-Rotating Sculpted Star-Forged Micro-Rings
    this.starRingsGroup.name = 'temper_star_rings';
    this.starRingsGroup.visible = false;
    this.starRingsGroup.frustumCulled = false;
    this.auraAnchor.add(this.starRingsGroup);

    // Lower-mid sculpted star-forged micro-ring (clockwise spin)
    this.starRingLowerPivot.name = 'temper_star_ring_lower_pivot';
    this.starRingLowerPivot.position.set(0, 0.072, 0);
    this.starRingLowerPivot.rotation.set(0.36, 0, 0.24);
    this.starRingLowerPivot.frustumCulled = false;
    this.starRingsGroup.add(this.starRingLowerPivot);

    this.starRingLowerSpin.name = 'temper_star_ring_lower_spin';
    this.starRingLowerSpin.frustumCulled = false;
    this.starRingLowerPivot.add(this.starRingLowerSpin);

    const starLowerFrameGeo = this.trackGeo(
      buildFacetedRingFrameGeo(0.064, 0.073, 0.0052, 16, 4, 0.013, STAR_FORGE_BASE, STAR_FORGE_RIM),
    );
    const starLowerFrameMesh = new THREE.Mesh(starLowerFrameGeo, this.starRingFrameMat);
    starLowerFrameMesh.name = 'temper_star_ring_lower_frame';
    starLowerFrameMesh.frustumCulled = false;
    this.starRingLowerSpin.add(starLowerFrameMesh);

    const starLowerRimGeo = this.trackGeo(buildRazorRimLoopGeo(0.0745, 0.0021, 16));
    const starLowerRimMesh = new THREE.Mesh(starLowerRimGeo, this.starRingRimMat);
    starLowerRimMesh.name = 'temper_star_ring_lower_rim';
    starLowerRimMesh.frustumCulled = false;
    this.starRingLowerSpin.add(starLowerRimMesh);

    // Upper-mid sculpted star-forged micro-ring (counter-clockwise spin)
    this.starRingUpperPivot.name = 'temper_star_ring_upper_pivot';
    this.starRingUpperPivot.position.set(0, 0.145, 0);
    this.starRingUpperPivot.rotation.set(-0.38, 0, -0.26);
    this.starRingUpperPivot.frustumCulled = false;
    this.starRingsGroup.add(this.starRingUpperPivot);

    this.starRingUpperSpin.name = 'temper_star_ring_upper_spin';
    this.starRingUpperSpin.frustumCulled = false;
    this.starRingUpperPivot.add(this.starRingUpperSpin);

    const starUpperFrameGeo = this.trackGeo(
      buildFacetedRingFrameGeo(0.050, 0.058, 0.0046, 16, 4, 0.011, STAR_FORGE_BASE, STAR_FORGE_RIM),
    );
    const starUpperFrameMesh = new THREE.Mesh(starUpperFrameGeo, this.starRingFrameMat);
    starUpperFrameMesh.name = 'temper_star_ring_upper_frame';
    starUpperFrameMesh.frustumCulled = false;
    this.starRingUpperSpin.add(starUpperFrameMesh);

    const starUpperRimGeo = this.trackGeo(buildRazorRimLoopGeo(0.0595, 0.0019, 16));
    const starUpperRimMesh = new THREE.Mesh(starUpperRimGeo, this.starRingRimMat);
    starUpperRimMesh.name = 'temper_star_ring_upper_rim';
    starUpperRimMesh.frustumCulled = false;
    this.starRingUpperSpin.add(starUpperRimMesh);

    // 6. Level 5 (+5 Star-Forged): Orbiting 4-Point Diamond Star-Motes along the blade
    this.starMotesGroup.name = 'temper_star_motes';
    this.starMotesGroup.visible = false;
    this.starMotesGroup.frustumCulled = false;
    this.auraAnchor.add(this.starMotesGroup);

    const starMoteGeo = this.trackGeo(buildStarMoteGeo());
    for (let i = 0; i < STAR_MOTE_COUNT; i++) {
      const mesh = new THREE.Mesh(starMoteGeo, this.starMoteMat);
      mesh.name = `temper_star_mote_${i}`;
      mesh.frustumCulled = false;
      this.starMotesGroup.add(mesh);

      const u = i / STAR_MOTE_COUNT;
      this.starMotes.push({
        mesh,
        orbitRadius: 0.052 + (i % 3) * 0.014,
        baseY: 0.042 + u * 0.195,
        bobAmp: 0.012 + (i % 2) * 0.006,
        orbitSpeed: 1.55 + (i % 3) * 0.35,
        phase: u * Math.PI * 2,
        dir: i % 2 === 0 ? 1 : -1,
        baseScale: 0.78 + (i % 3) * 0.14,
        twinkleRate: 3.2 + (i % 3) * 0.85,
      });
    }
  }

  /** Current normalized tempering level (0..5). */
  get level(): TemperLevel {
    return this._level;
  }

  /** Active resolved accent hex color. */
  get colorHex(): number {
    return this._colorHex;
  }

  /** Whether this view has been disposed. */
  get disposed(): boolean {
    return this._disposed;
  }

  private trackGeo<T extends THREE.BufferGeometry>(geo: T): T {
    this.geometries.push(geo);
    return geo;
  }

  private trackMat<T extends THREE.Material>(mat: T): T {
    this.materials.push(mat);
    return mat;
  }

  /**
   * Configure the tempering tier (0..5) and optional override accent hex color.
   * When `colorHex` is omitted, resolves the canonical tier color from `TEMPER_TIERS`.
   */
  setLevel(level: number, colorHex?: number): void {
    if (this._disposed) return;

    const raw = Number.isFinite(level) ? Math.floor(level) : 0;
    const clamped = clamp(raw, 0, MAX_TEMPER_LEVEL) as TemperLevel;
    this._level = clamped;

    const tierDef = temperTierOf(clamped);
    if (colorHex !== undefined && Number.isFinite(colorHex)) {
      this._colorHex = colorHex & 0xffffff;
    } else if (tierDef) {
      this._colorHex = tierDef.color;
    } else {
      this._colorHex = DEFAULT_TIER1_COLOR;
    }

    if (clamped === 0) {
      this.group.visible = false;
      this.glintGroup.visible = false;
      this.collarGroup.visible = false;
      this.diamondGroup.visible = false;
      this.starRingsGroup.visible = false;
      this.starMotesGroup.visible = false;
      return;
    }

    this.group.visible = true;

    // Tier 1..2+: metallic glint sparks (5 sparks at +1, all 8 at +2..+5)
    this.glintGroup.visible = true;
    const activeGlints = clamped === 1 ? 5 : GLINT_COUNT;
    for (let i = 0; i < this.glints.length; i++) {
      this.glints[i].mesh.visible = i < activeGlints;
    }

    // Tier 3..4+: tilted faceted runic resonance collar + rising tier-tinted diamond sparks
    const hasResonance = clamped >= 3;
    this.collarGroup.visible = hasResonance;
    this.diamondGroup.visible = hasResonance;
    if (hasResonance) {
      const activeDiamonds = clamped === 3 ? 5 : DIAMOND_COUNT;
      for (let i = 0; i < this.diamonds.length; i++) {
        this.diamonds[i].mesh.visible = i < activeDiamonds;
      }
    }

    // Tier 5 (+5 Star-Forged): dual counter-rotating micro-rings + orbiting diamond star-motes
    const isStarForged = clamped >= 5;
    this.starRingsGroup.visible = isStarForged;
    this.starMotesGroup.visible = isStarForged;

    this.applyTierMaterialStyling(0);
    this.applyElementTransforms(0);
  }

  /**
   * Applies strictly clamped HDR (<= 2.0) tier styling & opacity tuned to the current temper level.
   */
  private applyTierMaterialStyling(time: number): void {
    const lv = this._level;
    const hex = this._colorHex;
    const pulse = 0.5 + 0.5 * Math.sin(time * 2.8);

    // Glint sparks: crisp faint metallic sheen at +1..+2, richer shimmer at +3..+5
    const glintGain = lv === 1 ? 1.18 : lv === 2 ? 1.40 : lv === 3 ? 1.54 : lv === 4 ? 1.66 : 1.76;
    const glintLift = lv === 1 ? 0.35 : lv === 2 ? 0.18 : 0.22;
    setClampedTierColor(this.glintMat.color, hex, glintGain + pulse * 0.08, glintLift);
    this.glintMat.opacity = lv === 1 ? 0.58 : lv === 2 ? 0.72 : 0.78;

    // Collar rune inlay & rising diamond sparks (+3..+5)
    if (lv >= 3) {
      const runeGain = lv === 3 ? 1.55 : lv === 4 ? 1.72 : 1.82;
      setClampedTierColor(this.collarRuneMat.color, hex, runeGain + pulse * 0.12, 0.12);
      this.collarRuneMat.opacity = lv === 3 ? 0.84 : lv === 4 ? 0.90 : 0.92;

      const diamondGain = lv === 3 ? 1.58 : lv === 4 ? 1.74 : 1.84;
      setClampedTierColor(this.diamondMat.color, hex, diamondGain + pulse * 0.10, 0.16);
      this.diamondMat.opacity = lv === 3 ? 0.80 : lv === 4 ? 0.86 : 0.90;
    }

    // Star-forged micro-ring razor rims & orbiting star-motes (+5)
    if (lv >= 5) {
      const rimGain = 1.78 + pulse * 0.14; // <= 1.92 < 2.0
      setClampedTierColor(this.starRingRimMat.color, hex, rimGain, 0.18);
      this.starRingRimMat.opacity = 0.90;

      const moteGain = 1.82 + (0.5 + 0.5 * Math.cos(time * 3.4)) * 0.13; // <= 1.95 < 2.0
      setClampedTierColor(this.starMoteMat.color, hex, moteGain, 0.24);
      this.starMoteMat.opacity = 0.92;
    }
  }

  /**
   * Updates animated positions, scales, and rotations of all active tier elements.
   */
  private applyElementTransforms(time: number): void {
    const lv = this._level;

    // 1. Metallic glint sparks drifting gently upward along the weapon silhouette
    const glintScaleBoost = lv === 1 ? 0.86 : lv === 2 ? 1.0 : 1.05;
    for (let i = 0; i < this.glints.length; i++) {
      const g = this.glints[i];
      if (!g.mesh.visible) continue;
      const u = ((time * g.speed + g.phase) % 1 + 1) % 1;
      const env = Math.sin(u * Math.PI);
      const angle = g.baseAngle + Math.sin(time * 0.9 + i) * 0.22;
      const r = g.radius + Math.sin(u * Math.PI * 2 + i) * g.swayAmp;

      g.mesh.position.set(
        Math.cos(angle) * r,
        g.yMin + u * g.ySpan,
        Math.sin(angle) * r,
      );
      g.mesh.rotation.set(0.12 * Math.sin(time * 1.6 + i), time * g.spinSpeed + i, 0.08 * Math.cos(time * 1.4 + i));
      const sc = Math.max(0.001, g.baseScale * glintScaleBoost * (0.25 + 0.75 * env));
      g.mesh.scale.set(sc, sc * (0.85 + 0.35 * env), sc);
    }

    // 2. Resonance collar ring & rising diamond sparks (+3..+5)
    if (lv >= 3) {
      const tiltBoost = lv >= 4 ? 0.035 : 0;
      this.collarGroup.rotation.set(
        0.28 + tiltBoost + Math.sin(time * 1.4) * 0.045,
        0,
        -0.16 + Math.cos(time * 1.15) * 0.04,
      );
      this.collarSpinGroup.rotation.y = this._collarSpinAngle;

      const diamondScaleBoost = lv === 3 ? 0.92 : lv === 4 ? 1.04 : 1.10;
      for (let i = 0; i < this.diamonds.length; i++) {
        const d = this.diamonds[i];
        if (!d.mesh.visible) continue;
        const u = ((time * d.speed + d.phase) % 1 + 1) % 1;
        const env = Math.pow(Math.max(0, Math.sin(u * Math.PI)), 0.78);
        const angle = d.baseAngle + u * d.helixRate + time * 0.32;
        const r = d.radius * (1 - u * 0.16); // subtly tapers inward toward blade tip

        d.mesh.position.set(
          Math.cos(angle) * r,
          d.yMin + u * d.ySpan,
          Math.sin(angle) * r,
        );
        d.mesh.rotation.set(
          d.tiltX + Math.sin(time * 2.1 + i) * 0.16,
          angle + time * 2.4,
          d.tiltZ + Math.cos(time * 1.8 + i) * 0.14,
        );
        const sc = Math.max(0.001, d.baseScale * diamondScaleBoost * (0.2 + 0.8 * env));
        d.mesh.scale.setScalar(sc);
      }
    }

    // 3. Dual counter-rotating star-forged micro-rings & orbiting star-motes (+5)
    if (lv >= 5) {
      // Complementary counter-tilting precession
      this.starRingLowerPivot.rotation.set(
        0.36 + Math.sin(time * 1.25) * 0.06,
        0,
        0.24 + Math.cos(time * 1.05) * 0.05,
      );
      this.starRingLowerSpin.rotation.y = this._starSpinLower;

      this.starRingUpperPivot.rotation.set(
        -0.38 + Math.cos(time * 1.35) * 0.06,
        0,
        -0.26 + Math.sin(time * 1.15) * 0.05,
      );
      this.starRingUpperSpin.rotation.y = this._starSpinUpper;

      for (let i = 0; i < this.starMotes.length; i++) {
        const m = this.starMotes[i];
        const angle = m.phase + time * m.orbitSpeed * m.dir;
        const y = m.baseY + Math.sin(time * 2.1 + m.phase) * m.bobAmp;
        const r = m.orbitRadius + Math.sin(time * 1.7 + i * 1.3) * 0.006;

        m.mesh.position.set(Math.cos(angle) * r, y, Math.sin(angle) * r);
        // Face tangentially while gently tumbling so sculpted star facets catch the light
        m.mesh.rotation.set(
          Math.sin(time * 1.8 + i) * 0.28,
          -angle + time * 1.9 * m.dir,
          Math.cos(time * 1.6 + i) * 0.24,
        );
        const twinkle = 0.72 + 0.34 * (0.5 + 0.5 * Math.sin(time * m.twinkleRate + m.phase * 2.0));
        m.mesh.scale.setScalar(m.baseScale * twinkle);
      }
    }
  }

  /**
   * Advances smooth deterministic aura motion. Safe to call every frame regardless of level.
   */
  update(dt: number, time: number): void {
    if (this._disposed || this._level <= 0) return;

    const safeDt = Number.isFinite(dt) ? clamp(dt, 0, 0.1) : 0;
    const safeTime = Number.isFinite(time) ? time : 0;

    if (this._level >= 3) {
      const collarSpeed = this._level === 3 ? 0.95 : this._level === 4 ? 1.25 : 1.40;
      this._collarSpinAngle += safeDt * collarSpeed;
    }

    if (this._level >= 5) {
      // Strictly counter-rotating star-forged micro-rings
      this._starSpinLower += safeDt * 1.55;
      this._starSpinUpper -= safeDt * 1.95;
    }

    this.applyTierMaterialStyling(safeTime);
    this.applyElementTransforms(safeTime);
  }

  /**
   * Cleanly disposes every owned BufferGeometry and Material and detaches from parent.
   * Safe to call multiple times (idempotent).
   */
  dispose(): void {
    if (this._disposed) return;
    this._disposed = true;

    this.group.visible = false;
    if (this.group.parent) {
      this.group.parent.remove(this.group);
    }

    for (const geo of this.geometries) {
      geo.dispose();
    }
    this.geometries.length = 0;

    for (const mat of this.materials) {
      mat.dispose();
    }
    this.materials.length = 0;

    this.group.clear();
  }
}
