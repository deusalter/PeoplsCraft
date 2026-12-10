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
