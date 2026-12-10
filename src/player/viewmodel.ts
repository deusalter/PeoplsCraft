// First-person right arm viewmodels: a bare fist and a gripping hand sculpted around a grip channel,
// built from vertex-coloured boxes matching data/playerModel.ts so they share the held-item material and lighting.
import * as THREE from 'three';

type Part = [x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, rgb: number];

const SHIRT = 0x4a6a82, HEM = 0x385468, SEAM = 0x5f849c;
const BRACER = 0x9a6b3c, BRACER_TRIM = 0x78502a, STRAP = 0x5c3e22, BUCKLE = 0xc8a45c;
const SKIN = 0xdba27a, SKIN_WRIST = 0xd39a72, SKIN_HI = 0xe6b48c, SKIN_SH = 0xc48e68, SKIN_DK = 0xb47e59, THUMB = 0xcf9a72;

/** Centre of the gripping fist's handle pocket in unscaled arm space (x runs pinky -> thumb, -z is forward). */
export const GRIP_POINT: readonly [number, number, number] = [0, -0.052, -0.315];

// -z is the far end of the arm (the fist), +z runs back towards the shoulder; -x is the thumb side of a right hand.
const FOREARM: Part[] = [
  [-0.12, -0.12, -0.02, 0.12, 0.12, 0.82, SHIRT],             // sleeve extending off-screen toward shoulder
  [-0.126, -0.126, -0.052, 0.126, 0.126, 0.02, HEM],          // sleeve hem tucked into bracer
  [-0.028, 0.12, 0.02, 0.028, 0.128, 0.82, SEAM],             // seam along the top of the sleeve
  [-0.136, -0.136, -0.152, 0.136, 0.136, -0.052, BRACER],     // leather bracer
  [-0.14, -0.14, -0.156, 0.14, 0.14, -0.144, BRACER_TRIM],    // bracer front trim
  [-0.14, -0.14, -0.06, 0.14, 0.14, -0.048, BRACER_TRIM],     // bracer back trim
  [-0.144, -0.144, -0.124, 0.144, 0.144, -0.094, STRAP],      // bracer strap
  [-0.044, 0.144, -0.13, 0.044, 0.154, -0.088, BUCKLE],       // brass bracer buckle
  [-0.02, 0.154, -0.118, 0.02, 0.158, -0.1, STRAP],           // leather strap tongue through buckle
  [-0.104, -0.104, -0.184, 0.104, 0.104, -0.152, SKIN_WRIST], // wrist emerging from bracer
];

const KNUCKLES: Part[] = [
  [-0.112, 0.072, -0.304, 0.112, 0.116, -0.268, SKIN_HI],     // knuckle ridge
  [-0.106, 0.116, -0.302, -0.06, 0.122, -0.274, SKIN_HI],     // index knuckle
  [-0.05, 0.116, -0.304, -0.004, 0.123, -0.274, SKIN_HI],     // middle knuckle
  [0.006, 0.116, -0.302, 0.052, 0.121, -0.274, SKIN_HI],      // ring knuckle
  [0.062, 0.116, -0.298, 0.104, 0.119, -0.274, SKIN_HI],      // pinky knuckle
];

const BARE_HAND: Part[] = [
  [-0.11, -0.106, -0.292, 0.11, 0.108, -0.184, SKIN],         // back of hand and palm
  ...KNUCKLES,
  [-0.11, -0.086, -0.384, -0.058, 0.088, -0.292, SKIN_SH],    // curled index finger
  [-0.054, -0.088, -0.388, -0.002, 0.09, -0.292, SKIN_SH],    // curled middle finger
  [0.002, -0.086, -0.384, 0.054, 0.086, -0.292, SKIN_SH],     // curled ring finger
  [0.058, -0.082, -0.376, 0.108, 0.078, -0.292, SKIN_SH],     // curled pinky finger
  [-0.106, -0.116, -0.354, 0.104, -0.082, -0.27, SKIN_DK],    // tucked fingertips
  [-0.156, -0.072, -0.29, -0.11, 0.04, -0.188, THUMB],        // thumb base
  [-0.152, -0.086, -0.356, -0.094, 0.016, -0.29, SKIN_SH],    // thumb tip
];

// Sculpted fist with a channel across x at GRIP_POINT so tool handles pass squarely through the palm and curled fingers.
const GRIP_HAND: Part[] = [
  [-0.11, -0.016, -0.292, 0.11, 0.108, -0.184, SKIN],         // upper palm and back of hand
  [-0.108, -0.106, -0.27, 0.108, -0.016, -0.184, SKIN_WRIST], // heel of palm behind the grip channel
  ...KNUCKLES,
  // proximal fingers bridging forward over the handle
  [-0.11, 0.004, -0.384, -0.058, 0.092, -0.292, SKIN],
  [-0.054, 0.004, -0.388, -0.002, 0.094, -0.292, SKIN],
  [0.002, 0.004, -0.384, 0.054, 0.09, -0.292, SKIN],
  [0.058, 0.004, -0.376, 0.108, 0.084, -0.292, SKIN],
  // middle phalanges wrapping down in front of the handle
  [-0.11, -0.092, -0.39, -0.058, 0.004, -0.348, SKIN_SH],
  [-0.054, -0.094, -0.394, -0.002, 0.004, -0.348, SKIN_SH],
  [0.002, -0.092, -0.39, 0.054, 0.004, -0.348, SKIN_SH],
  [0.058, -0.088, -0.382, 0.108, 0.004, -0.348, SKIN_SH],
  // distal fingertips hooking back under the handle toward the palm
  [-0.108, -0.128, -0.378, -0.058, -0.086, -0.276, SKIN_DK],
  [-0.054, -0.13, -0.382, -0.002, -0.086, -0.276, SKIN_DK],
  [0.002, -0.128, -0.378, 0.054, -0.086, -0.276, SKIN_DK],
  [0.058, -0.124, -0.372, 0.106, -0.084, -0.276, SKIN_DK],
  // thumb wrapping around the index side and clamping across the front of the grip
  [-0.156, -0.072, -0.298, -0.11, 0.036, -0.188, THUMB],
  [-0.158, -0.086, -0.362, -0.11, 0.002, -0.298, SKIN],
  [-0.146, -0.102, -0.396, -0.044, -0.03, -0.354, SKIN_SH],
];

const SHADE = [0.9, 0.9, 1, 0.74, 0.84, 0.84];               // per box face: +x -x +y -y +z -z

function buildParts(parts: readonly Part[]): THREE.BufferGeometry {
  const pos: number[] = [], nor: number[] = [], col: number[] = [], idx: number[] = [];
  for (const [x0, y0, z0, x1, y1, z1, c] of parts) {
    const b = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), p = b.getAttribute('position'), n = b.getAttribute('normal'), ix = b.getIndex()!, base = pos.length / 3;
    for (let i = 0; i < p.count; i++) {
      const sh = SHADE[i >> 2];   // BoxGeometry emits four vertices per face, in the order above
      pos.push(p.getX(i) + (x0 + x1) / 2, p.getY(i) + (y0 + y1) / 2, p.getZ(i) + (z0 + z1) / 2);
      nor.push(n.getX(i), n.getY(i), n.getZ(i));
      col.push((c >> 16) * sh, ((c >> 8) & 255) * sh, (c & 255) * sh);
    }
    for (let i = 0; i < ix.count; i++) idx.push(base + ix.getX(i));
    b.dispose();
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.BufferAttribute(new Uint8Array(col), 3, true));
  g.setIndex(idx);
  g.computeBoundingSphere();
  return g;
}

/** Bare first-person right arm and closed fist. */
export function buildArm(): THREE.BufferGeometry { return buildParts([...FOREARM, ...BARE_HAND]); }

/** First-person right arm with curled fingers and thumb sculpted to grip a held handle or cradle a block. */
export function buildGripArm(): THREE.BufferGeometry { return buildParts([...FOREARM, ...GRIP_HAND]); }

/** Mirror a list of boxes across X so the thumb sits on the inner (+x) side for a first-person left arm. */
function mirrorX(parts: readonly Part[]): Part[] {
  return parts.map(([x0, y0, z0, x1, y1, z1, c]) => [-x1, y0, z0, -x0, y1, z1, c]);
}

// Open bracing/channeling left hand (fingers gently splayed for bow support, crystal channeling, and two-handed brace).
const OPEN_HAND: Part[] = [
  [-0.11, -0.095, -0.292, 0.11, 0.105, -0.184, SKIN],         // palm & back of hand
  ...KNUCKLES,
  [-0.108, -0.015, -0.404, -0.06, 0.088, -0.292, SKIN],       // extended index finger
  [-0.052, -0.01, -0.418, -0.004, 0.094, -0.292, SKIN],       // extended middle finger
  [0.004, -0.02, -0.408, 0.052, 0.086, -0.292, SKIN_SH],      // slightly curled ring finger
  [0.06, -0.035, -0.39, 0.106, 0.076, -0.292, SKIN_SH],       // curled pinky
  [-0.16, -0.055, -0.34, -0.11, 0.04, -0.195, THUMB],         // thumb bracing inward
];

/** First-person left arm for dual-hand combat choreography (bow draw, crystal channeling, heavy melee brace). */
export function buildLeftArm(): THREE.BufferGeometry { return buildParts(mirrorX([...FOREARM, ...OPEN_HAND])); }

// ---- Sculpted First-Person Armored Gauntlet & HDR Trim Band Builders ----

type Pt2 = readonly [number, number];
type Pt3 = readonly [number, number, number];

// View-space lighting vectors tuned for the right arm sitting bottom-right of the camera:
// Key light from upper-left-back; view vector points from handGroup (+0.43, -0.32, -0.56) to camera (0, 0, 0).
const G_LX = -0.45, G_LY = 0.82, G_LZ = 0.35;
const G_VX = -0.55, G_VY = 0.41, G_VZ = 0.72;
const G_HLEN = Math.hypot(G_LX + G_VX, G_LY + G_VY, G_LZ + G_VZ);
const G_HX = (G_LX + G_VX) / G_HLEN, G_HY = (G_LY + G_VY) / G_HLEN, G_HZ = (G_LZ + G_VZ) / G_HLEN;

function octProfile(rx: number, ry: number, chamfer = 0.72): Pt2[] {
  const bx = rx * chamfer, by = ry * chamfer;
  // Counter-clockwise when viewed from +Z toward -Z so lofted quads face outward.
  return [
    [rx, by], [bx, ry], [-bx, ry], [-rx, by],
    [-rx, -by], [-bx, -ry], [bx, -ry], [rx, -by],
  ];
}

class SculptedGauntletBuilder {
  private pos: number[] = [];
  private nor: number[] = [];
  private col: number[] = [];
  private idx: number[] = [];

  constructor(
    private readonly minShade: number,
    private readonly maxShade: number,
    private readonly specStrength: number,
    private readonly rimStrength: number,
    private readonly aoStrength: number,
  ) {}

  private shade(nx: number, ny: number, nz: number, y: number): number {
    const ndl = nx * G_LX + ny * G_LY + nz * G_LZ;
    const t = Math.max(0, Math.min(1, (ndl + 0.65) / 1.55));
    const smooth = t * t * (3 - 2 * t);
    const yNorm = Math.max(0, Math.min(1, (y + 0.09) / 0.2));
    const ao = 1 - this.aoStrength * (1 - yNorm) * (1 - Math.max(0, ny) * 0.55);
    const ndh = Math.max(0, nx * G_HX + ny * G_HY + nz * G_HZ);
    const spec = Math.pow(ndh, 9) * this.specStrength;
    const ndv = Math.abs(nx * G_VX + ny * G_VY + nz * G_VZ);
    const rim = Math.pow(Math.max(0, 1 - ndv), 2.1) * this.rimStrength;
    const base = this.minShade + (this.maxShade - this.minShade) * smooth;
    return Math.max(0, Math.min(1.16, base * ao + spec + rim));
  }

  private pushTri(a: Pt3, b: Pt3, c: Pt3): void {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
    const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const len = Math.hypot(nx, ny, nz);
    if (len < 1e-8) return;
    const inv = 1 / len, fnx = nx * inv, fny = ny * inv, fnz = nz * inv;
    const base = this.pos.length / 3;
    const pts: readonly Pt3[] = [a, b, c];
    for (const p of pts) {
      const sh = this.shade(fnx, fny, fnz, p[1]);
      this.pos.push(p[0], p[1], p[2]);
      this.nor.push(fnx, fny, fnz);
      this.col.push(sh, sh, sh);
    }
    this.idx.push(base, base + 1, base + 2);
  }

  private pushQuad(a: Pt3, b: Pt3, c: Pt3, d: Pt3): void {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
    const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const len = Math.hypot(nx, ny, nz);
    if (len < 1e-8) return;
    const inv = 1 / len, fnx = nx * inv, fny = ny * inv, fnz = nz * inv;
    const base = this.pos.length / 3;
    const pts: readonly Pt3[] = [a, b, c, d];
    for (const p of pts) {
      const sh = this.shade(fnx, fny, fnz, p[1]);
      this.pos.push(p[0], p[1], p[2]);
      this.nor.push(fnx, fny, fnz);
      this.col.push(sh, sh, sh);
    }
    this.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }

  /** Loft a sequence of CCW XY rings ordered from front (-Z) to rear (+Z), with optional solid end caps. */
  loft(rings: readonly { z: number; pts: readonly Pt2[] }[], capEnds = true): void {
    const n = rings[0].pts.length;
    for (let r = 0; r < rings.length - 1; r++) {
      const a = rings[r], b = rings[r + 1];
      for (let i = 0; i < n; i++) {
        const j = (i + 1) % n;
        this.pushQuad(
          [a.pts[i][0], a.pts[i][1], a.z],
          [a.pts[j][0], a.pts[j][1], a.z],
          [b.pts[j][0], b.pts[j][1], b.z],
          [b.pts[i][0], b.pts[i][1], b.z],
        );
      }
    }
    if (capEnds) {
      const first = rings[0], last = rings[rings.length - 1];
      let fx = 0, fy = 0, lx = 0, ly = 0;
      for (let i = 0; i < n; i++) { fx += first.pts[i][0]; fy += first.pts[i][1]; lx += last.pts[i][0]; ly += last.pts[i][1]; }
      const fc: Pt3 = [fx / n, fy / n, first.z], lc: Pt3 = [lx / n, ly / n, last.z];
      for (let i = 0; i < n; i++) {
        const j = (i + 1) % n;
        this.pushTri(fc, [first.pts[j][0], first.pts[j][1], first.z], [first.pts[i][0], first.pts[i][1], first.z]);
        this.pushTri(lc, [last.pts[i][0], last.pts[i][1], last.z], [last.pts[j][0], last.pts[j][1], last.z]);
      }
    }
  }

  /** Cap an open tubular collar between outer and inner CCW profiles at front (`flip=true`) or rear (`flip=false`). */
  capRing(z: number, outer: readonly Pt2[], inner: readonly Pt2[], front: boolean): void {
    const n = outer.length;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      const o0: Pt3 = [outer[i][0], outer[i][1], z], o1: Pt3 = [outer[j][0], outer[j][1], z];
      const i0: Pt3 = [inner[i][0], inner[i][1], z], i1: Pt3 = [inner[j][0], inner[j][1], z];
      if (front) this.pushQuad(o1, o0, i0, i1);
      else this.pushQuad(o0, o1, i1, i0);
    }
  }

  build(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.setIndex(this.idx);
    g.computeBoundingSphere();
    return g;
  }
}

/**
 * Tapered, beveled octagonal armored vambrace/gauntlet cuff with a raised dorsal ridge,
 * flared wrist lip, lateral armor ribs, and baked directional + rim + AO vertex shading.
 */
export function buildSculptedGauntletGeo(): THREE.BufferGeometry {
  const b = new SculptedGauntletBuilder(0.42, 0.96, 0.18, 0.14, 0.2);

  // Main 6-ring beveled octagonal vambrace body (wrist flare at -Z -> recessed trim seat -> elbow taper at +Z)
  const frontOuter = octProfile(0.08, 0.079, 0.72);
  const rearOuter = octProfile(0.072, 0.071, 0.72);
  b.loft([
    { z: -0.128, pts: frontOuter },                        // front wrist bevel lip
    { z: -0.114, pts: octProfile(0.085, 0.083, 0.72) },    // flared wrist guard peak
    { z: -0.095, pts: octProfile(0.076, 0.075, 0.72) },    // recessed channel beneath HDR rune band
    { z: -0.042, pts: octProfile(0.081, 0.079, 0.72) },    // sculpted mid-forearm swell
    { z: 0.068,  pts: octProfile(0.075, 0.074, 0.72) },    // tapered forearm plate
    { z: 0.132,  pts: rearOuter },                         // elbow cuff bevel
  ], false);
  b.capRing(-0.128, frontOuter, octProfile(0.068, 0.067, 0.72), true);
  b.capRing(0.132, rearOuter, octProfile(0.061, 0.06, 0.72), false);

  // Raised faceted dorsal armored spine ridge running along +Y
  const ridge = (w0: number, w1: number, y0: number, y1: number): Pt2[] => [
    [w0, y0], [w1, y1], [-w1, y1], [-w0, y0],
  ];
  b.loft([
    { z: -0.125, pts: ridge(0.024, 0.005, 0.076, 0.094) }, // beveled wrist prow
    { z: -0.076, pts: ridge(0.032, 0.01,  0.074, 0.099) }, // proud dorsal crest peak
    { z: 0.025,  pts: ridge(0.029, 0.009, 0.075, 0.095) }, // armored forearm spine
    { z: 0.126,  pts: ridge(0.021, 0.004, 0.069, 0.082) }, // tapered rear tail
  ], true);

  // Sculpted lateral armor lame ribs on both inner (-X, thumb-facing) and outer (+X) flanks
  const ribR = (xi: number, xo: number, hb: number, ht: number): Pt2[] => [
    [xo, ht], [xi, hb], [xi, -hb], [xo, -ht],
  ];
  const ribL = (xi: number, xo: number, hb: number, ht: number): Pt2[] => [
    [-xi, hb], [-xo, ht], [-xo, -ht], [-xi, -hb],
  ];
  b.loft([
    { z: -0.116, pts: ribR(0.076, 0.088, 0.026, 0.013) },
    { z: -0.062, pts: ribR(0.075, 0.089, 0.032, 0.017) },
    { z: 0.024,  pts: ribR(0.074, 0.085, 0.028, 0.014) },
    { z: 0.082,  pts: ribR(0.072, 0.079, 0.018, 0.007) },
  ], true);
  b.loft([
    { z: -0.116, pts: ribL(0.076, 0.088, 0.026, 0.013) },
    { z: -0.062, pts: ribL(0.075, 0.089, 0.032, 0.017) },
    { z: 0.024,  pts: ribL(0.074, 0.085, 0.028, 0.014) },
    { z: 0.082,  pts: ribL(0.072, 0.079, 0.018, 0.007) },
  ], true);

  return b.build();
}

/**
 * Matching beveled octagonal HDR rune-band collar and faceted dorsal wrist crest
 * designed to hug `buildSculptedGauntletGeo()` cleanly around the wrist cuff.
 */
export function buildSculptedGauntletTrimGeo(): THREE.BufferGeometry {
  const b = new SculptedGauntletBuilder(0.84, 1.03, 0.08, 0.06, 0.06);

  // Matching beveled octagonal rune-band collar (solid chamfered ring)
  const fRing = octProfile(0.083, 0.081, 0.72);
  const rRing = octProfile(0.082, 0.08, 0.72);
  b.loft([
    { z: -0.024, pts: fRing },
    { z: -0.015, pts: octProfile(0.089, 0.087, 0.72) },
    { z: 0.015,  pts: octProfile(0.088, 0.086, 0.72) },
    { z: 0.024,  pts: rRing },
  ], false);
  b.capRing(-0.024, fRing, octProfile(0.075, 0.074, 0.72), true);
  b.capRing(0.024, rRing, octProfile(0.075, 0.074, 0.72), false);

  // Sculpted diamond-faceted dorsal wrist crest perched atop +Y of the rune band
  const crest = (w0: number, w1: number, y0: number, y1: number): Pt2[] => [
    [w0, y0], [w1, y1], [-w1, y1], [-w0, y0],
  ];
  b.loft([
    { z: -0.044, pts: crest(0.005, 0.001, 0.086, 0.095) }, // sharp forward rune point
    { z: -0.006, pts: crest(0.028, 0.008, 0.084, 0.111) }, // central diamond crown peak
    { z: 0.034,  pts: crest(0.005, 0.001, 0.084, 0.093) }, // sharp rear rune tail
  ], true);

  return b.build();
}
