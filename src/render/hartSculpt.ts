import * as THREE from 'three';
import { Carving, pivot, type Point, sides, tau } from './reliquarySculpt';
import type { Animate, WildBossView } from './wildBossView';

const ink = 0x110e29, midnight = 0x221937, hide = 0x342653, iris = 0x574280;
const mane = 0x7960b0, amethyst = 0x8041bd, violet = 0xd266ff, lilac = 0xe3cfff;
const pewter = 0x53617d, silver = 0xa2b9d6, moon = 0xf4ebca, frost = 0xbbf4ff;

// Body origin is the hind leg pivot. Sweep from haunch to brisket, leaving
// a high abdominal tuck and a distinct ridge at the withers.
function body(m: Carving) {
  m.at([0, 0, 0], [Math.PI / 2, 0, 0], () => {
    m.loft(hide, [[-0.71, 0.18, 0.25, -0.48], [-0.58, 0.47, 0.5, -0.43],
      [-0.28, 0.63, 0.63, -0.36], [0.15, 0.645, 0.7, -0.34], [0.6, 0.51, 0.53, -0.41],
      [0.94, 0.49, 0.54, -0.4], [1.32, 0.594, 0.66, -0.35], [1.81, 0.704, 0.81, -0.38],
      [2.12, 0.66, 0.82, -0.43], [2.36, 0.53, 0.63, -0.39], [2.56, 0.26, 0.44, -0.46]], 12);
    m.loft(midnight, [[0.1, 0.14, 0.09, 0.17], [0.73, 0.31, 0.14, 0.04],
      [1.4, 0.42, 0.19, 0.22], [1.92, 0.51, 0.24, 0.26], [2.27, 0.22, 0.14, 0.28]]);
  });
  for (const s of sides) {
    // A chased harness wraps over the rump and meets at a broken moon ring.
    const strap: Point[] = [[0, 1.03, -0.28], [0.48 * s, 0.89, -0.22], [0.65 * s, 0.55, -0.13],
      [0.67 * s, 0.3, 0.14], [0.53 * s, 0.1, 0.69], [0.5 * s, 0.13, 1.22], [0.66 * s, 0.51, 1.62]];
    m.cord(pewter, strap, 0.067, -0.65, 8);
    m.cord(silver, strap.map(([x, y, z]) => [x + 0.04 * s, y + 0.037, z]), 0.024, -0.89);
    m.at([s * 0.678, 0.39, 0.1], [0, s * 1.57, 0], () => {
      m.ring(moon, [0, 0, 0.029], 0.197, 0.197, 0.026, -0.8, 20);
      m.gem(ink, [0, 0, 0], 0.15, 0.17, 0.07);
      m.gem(violet, [0, 0, 0.069], 0.055, 0.116, 0.033, 0.78, 4);
    });
    // Constellation with a fine silver thread between selected points.
    const stars: Point[] = [[s * 0.61, 0.64, 0.24], [s * 0.535, 0.47, 0.56], [s * 0.49, 0.59, 0.81],
      [s * 0.52, 0.37, 1.02], [s * 0.59, 0.29, 1.27], [s * 0.63, 0.56, 1.44]];
    m.cord(mane, stars, 0.009, 0.21, 4);
    stars.forEach((pt, i) => m.gem(lilac, pt, 0.026, i % 2 ? 0.055 : 0.035, 0.033, 0.9, 4));
    for (let i = 0; i < 3; i++) {
      const h = 0.08 + i * 0.25;
      m.cord(i === 1 ? pewter : silver, [[0, h - 0.26, 2.61], [0.32 * s, h - 0.11, 2.51],
        [0.59 * s, h + 0.1, 2.31], [0.73 * s, h + 0.23, 1.99], [0.6 * s, h + 0.39, 1.57]],
        [0.063, 0.117, 0.151, 0.107, 0.018], -0.67, 8);
      m.cord(moon, [[0, h - 0.337, 2.64], [0.34 * s, h - 0.17, 2.59],
        [0.64 * s, h, 2.39], [0.8 * s, h + 0.18, 2.04]], 0.021, -0.85);
    }
  }
  for (const [z, w, h, c, f] of [[2.6, 0.276, 0.541, pewter, -0.8], [2.69, 0.217, 0.46, moon, -0.7],
    [2.735, 0.17, 0.39, ink, 0], [2.805, 0.088, 0.273, violet, 0.87]]) {
    m.gem(c, [0, 0.19, z], w, h, 0.089, f, 4);
  }
  for (let i = 0; i < 11; i++) {
    const z = i * 0.185, y = 0.91 + 0.105 * Math.cos(3.2 * z) + 0.1 * z;
    m.loft(i % 2 ? mane : iris, [[y - 0.22, 0.079, 0.11, z], [y, 0.109, 0.16, z - 0.08],
      [y + 0.18, 0.061, 0.12, z - 0.25], [y + 0.24, 0.004, 0.01, z - 0.44]], 6);
  }
}

function plume(m: Carving, s: number, i: number, h: number) {
  const x = s * (0.24 + 0.038 * Math.sin(i * 2.3)), z = h * 0.4 - 0.12;
  m.loft([iris, mane, hide][i % 3], [[h - 0.38, 0.004, 0.007, z - 0.79, x * 1.47],
    [h - 0.24, 0.083, 0.186, z - 0.43, x * 1.55], [h - 0.09, 0.134, 0.34, z - 0.12, x * 1.28],
    [h + 0.1, 0.108, 0.256, z + 0.04, x], [h + 0.23, 0.04, 0.09, z + 0.11, x]], 6);
  m.cord(i % 3 === 0 ? lilac : amethyst, [[x * 1.29, h, z + 0.14], [x * 1.88, h - 0.17, z - 0.28],
    [x * 1.47, h - 0.38, z - 0.79]], [0.012, 0.023, 0.002], 0.23, 4);
}

function neck(m: Carving, upper: boolean) {
  const w = upper ? 0.334 : 0.45;
  m.loft(hide, [[-0.22, w * 0.93, w * 1.03, -0.12], [0, w, w * 1.21],
    [0.17, w, w * 1.3, 0.12], [0.39, w * 0.92, w * 1.14, 0.22],
    [0.63, w * 0.82, w, 0.29], [0.87, w * 0.76, w * 0.9, 0.34], [0.97, w * 0.6, w * 0.74, 0.36]]);
  for (const s of sides) {
    for (let i = 0; i < 5; i++) plume(m, s, i, 0.125 + 0.158 * i);
    m.cord(upper ? iris : silver, [[0, -0.07, w * 1.22], [s * 0.23, 0.16, w * 1.21 + 0.08],
      [s * w, 0.41, 0.28], [s * 0.25, 0.58, -0.085]], [0.055, 0.095, 0.072, 0.03], -0.57);
  }
  if (!upper) m.ring(moon, [0, 0.072, 0.659], 0.127, 0.137, 0.027, -0.9, 16);
}

function skull(m: Carving) {
  m.loft(hide, [[-0.32, 0.16, 0.26, 0.12], [-0.22, 0.297, 0.39, 0.16],
    [-0.04, 0.369, 0.47, 0.12], [0.15, 0.366, 0.439, 0.087],
    [0.3, 0.31, 0.34, 0.05], [0.39, 0.22, 0.246, 0]]);
  m.at([0, -0.01, 0.32], [1.94, 0, 0], () => {
    m.loft(iris, [[-0.1, 0.29, 0.24], [0.09, 0.27, 0.24], [0.24, 0.224, 0.197],
      [0.46, 0.176, 0.143], [0.62, 0.182, 0.132], [0.73, 0.125, 0.094]]);
    m.loft(ink, [[0.58, 0.184, 0.143], [0.655, 0.183, 0.151], [0.738, 0.149, 0.124],
      [0.77, 0.088, 0.059]], 8, -0.25);
  });
  for (const s of sides) {
    m.at([s * 0.292, 0.041, 0.369], [0, s * 0.84, s * 0.23], () => {
      m.gem(ink, [0, 0, 0], 0.212, 0.128, 0.089, 0, 8);
      m.gem(violet, [0, 0.009, 0.071], 0.149, 0.066, 0.058, 1.05);
      m.gem(frost, [0, 0.01, 0.118], 0.05, 0.057, 0.018, 0.97, 4);
    });
    m.cord(silver, [[s * 0.067, 0.13, 0.611], [s * 0.24, 0.19, 0.494],
      [s * 0.407, 0.22, 0.21], [s * 0.52, 0.39, -0.074]], [0.037, 0.061, 0.062, 0.004], -0.86);
    m.cord(pewter, [[s * 0.12, -0.19, 0.79], [s * 0.23, -0.101, 0.53],
      [s * 0.376, -0.07, 0.2], [s * 0.32, 0.09, -0.16]], [0.017, 0.038, 0.055, 0.024], -0.77);
    m.gem(midnight, [s * 0.124, -0.213, 1.006], 0.038, 0.031, 0.036);
  }
  m.cord(silver, [[0, 0.352, 0.211], [0, 0.234, 0.438], [0, 0.115, 0.608],
    [0, -0.045, 0.793], [0, -0.09, 0.878]], [0.154, 0.168, 0.109, 0.06, 0.005], -0.75, 8);
  m.gem(moon, [0, 0.26, 0.568], 0.104, 0.24, 0.058, -0.86, 4);
  m.gem(amethyst, [0, 0.26, 0.615], 0.068, 0.152, 0.032, 0.59, 4);
}

// Each tine forks at a point on the main beam. The trailing edge shares
// the same terminal vertex used by the strike ribbon.
const beam: Point[] = [[0, 0, 0], [0.12, 0.3, -0.065], [0.31, 0.56, -0.18],
  [0.63, 0.71, -0.34], [1.06, 0.81, -0.46], [1.39, 1.03, -0.51],
  [1.63, 1.4, -0.51], [1.71, 1.82, -0.42], [1.61, 2.21, -0.23]];
function antler(m: Carving) {
  m.cord(pewter, beam, [0.176, 0.148, 0.13, 0.12, 0.107, 0.095, 0.07, 0.046, 0.004], -0.71, 8);
  m.cord(lilac, beam.map(([x, y, z], i) => [x, y, z + 0.151 - i * 0.018]),
    [0.039, 0.059, 0.06, 0.056, 0.052, 0.046, 0.036, 0.028, 0.003], 0.43);
  for (const [i, dx, h, d] of [[1, 0.34, 0.83, 0.74], [2, 0.03, 1.07, 0.12],
    [3, 0.13, 1.62, 0.02], [4, 0.09, 1.16, -0.14], [5, 0.85, 0.98, -0.23],
    [6, 0.79, 0.48, 0.04], [7, 0.39, 0.83, 0.13]]) {
    const [x, y, z] = beam[i];
    const path: Point[] = [beam[i], [x + dx * 0.33 - 0.074, y + 0.29 * h, z + d * 0.34],
      [x + dx * 0.77 - 0.1, y + 0.61 * h, z + d * 0.65], [x + dx, y + h, z + d]];
    m.cord(silver, path, [0.099, 0.084, 0.061, 0.002], -0.67, 7);
    m.cord(violet, path.map(([xx, yy, zz], j) => [xx, yy, zz + (3 - j) * 0.029]),
      [0.017, 0.034, 0.036, 0.002], 0.78, 5);
    if (i === 3 || i === 5) m.cord(lilac, [path[2], [x + dx + 0.31, y + h * 0.93, z + 0.09]],
      [0.062, 0.003], 0.36);
  }
  for (let i = 0; i < 3; i++) m.ring(i === 1 ? moon : silver, [i * 0.034, 0.08 * i, -0.017 * i],
    0.176 - i * 0.008, 0.171, 0.027, -0.82, 12, true);
}

function buildLeg(rig: WildBossView, torso: THREE.Group, s: number, fore: boolean) {
  const id = (fore ? 'front' : 'hind') + (s > 0 ? 'R' : 'L');
  const socket = new THREE.Vector3(s * 0.432, 0, fore ? 2.03 : 0);
  const hip = pivot(rig.root, id + 'Hip');
  const knee = pivot(hip, id + 'Knee', 0, -1.02);
  const ankle = pivot(knee, id + 'Ankle', 0, -1.01);
  const hoof = pivot(ankle, id + 'Hoof');
  rig.carve(hip, m => {
    const w = fore ? 0.286 : 0.346;
    m.loft(hide, [[-1.12, 0.098, 0.121], [-1, 0.136, 0.163], [-0.77, 0.136, 0.154, 0.031],
      [-0.51, w * 0.72, w * 1.01, 0.039], [-0.16, w, w * 1.39],
      [0.16, w * 1.06, w * 1.46], [0.418, w * 0.76, w * 1.09], [0.57, w * 0.33, w * 0.53]]);
    m.at([s * w * 0.75, 0.02, 0], [0, s * 1.57, 0], () => {
      for (let i = 0; i < 3; i++) {
        const y = -0.14 * i, r = 0.31 - i * 0.053;
        const z = 0.134 - i * 0.047;
        m.loft(i === 0 ? pewter : iris, [[y - 0.34, r * 0.24, 0.048, z],
          [y - 0.18, r * 0.85, 0.094, z], [y, r, 0.118, z - 0.034],
          [y + 0.162, r * 0.78, 0.086], [y + 0.29, r * 0.39, 0.053]], 8, -0.45);
        m.cord(silver, [[-r, y, z], [-r * 0.71, y - 0.174, z + 0.062], [0, y - 0.321, z + 0.06],
          [r * 0.71, y - 0.174, z + 0.062], [r, y, z]], 0.023, -0.84);
      }
      m.gem(lilac, [0, 0, 0.216], 0.062, 0.164, 0.043, 0.53, 4);
    });
  });
  rig.carve(knee, m => {
    m.loft(midnight, [[-1.085, 0.111, 0.105], [-0.91, 0.123, 0.11], [-0.58, 0.08, 0.092],
      [-0.31, 0.095, 0.108], [-0.125, 0.12, 0.131], [0, 0.151, 0.173], [0.125, 0.103, 0.115]]);
    m.loft(pewter, [[-0.85, 0.104, 0.115], [-0.72, 0.12, 0.127], [-0.45, 0.112, 0.124, 0, 0, 0.05],
      [-0.22, 0.164, 0.172], [-0.084, 0.143, 0.156], [0.14, 0.052, 0.065, 0.128]], 8, -0.75);
    for (const y of [-0.77, -0.68, -0.24]) m.ring(silver, [0, y, 0], y < -0.5 ? 0.12 : 0.16,
      y < -0.5 ? 0.13 : 0.17, 0.02, -0.8, 10, true);
    m.gem(violet, [0, -0.218, 0.179], 0.047, 0.143, 0.034, 0.63, 4);
  });
  rig.carve(hoof, m => {
    m.ring(lilac, [0, -0.023, 0], 0.132, 0.133, 0.023, 0.62, 10, true);
    for (const j of sides) {
      m.loft(ink, [[-0.21, 0.072, 0.179, 0.094, j * 0.087], [-0.185, 0.089, 0.206, 0.09, j * 0.091],
        [-0.12, 0.092, 0.189, 0.066, j * 0.08], [-0.045, 0.076, 0.134, 0.021, j * 0.065],
        [0.031, 0.067, 0.108, 0, j * 0.05]], 8, -0.58);
    }
  });
  // Inverse kinematics in the vertical plane. The front carpus and rear
  // hock flex in opposite directions. Toe pitch is independent of the shin.
  return (stride: number, walk: number, rear: number, air: boolean, stagger: number) => {
    hip.position.copy(socket).applyMatrix4(torso.matrix);
    const phase = stride + (s < 0 ? Math.PI : 0) + (fore ? 0 : Math.PI);
    const reach = (fore ? 0.12 : -0.084) * s + 0.55 * walk * Math.sin(phase) + (fore ? 0.43 * rear : 0);
    const tuck = (fore ? rear * (0.81 + s * 0.12) : 0) + (air ? 0.28 + 0.13 * s : 0);
    const lift = Math.max(0, Math.cos(phase)) ** 2 * 0.5 * walk + tuck;
    const depth = Math.min(hip.position.y - 0.21, 1.95) - lift;
    const bend = Math.acos(THREE.MathUtils.clamp((depth * depth + reach * reach - 1.02 ** 2 - 1.01 ** 2)
      / (2 * 1.02 * 1.01), -1, 1)) * (fore ? 1 : -1);
    hip.rotation.x = -Math.atan2(reach, depth) - Math.atan2(1.01 * Math.sin(bend), 1.02 + 1.01 * Math.cos(bend));
    knee.rotation.x = bend;
    ankle.rotation.x = -hip.rotation.x - bend + (fore ? 0.68 : 0.24) * lift;
    hoof.rotation.y = s * (0.09 + stagger * 0.12);
  };
}

export function buildHart(rig: WildBossView): Animate {
  const torso = pivot(rig.root, 'haunch');
  rig.carve(torso, body);
  const legs = sides.flatMap(s => [buildLeg(rig, torso, s, true), buildLeg(rig, torso, s, false)]);
  const base = pivot(torso, 'neck', 0, 0.69, 2.04);
  const poll = pivot(base, 'poll', 0, 0.812, 0.336);
  const head = pivot(poll, 'head', 0, 0.77, 0.326);
  rig.carve(base, m => neck(m, false));
  rig.carve(poll, m => neck(m, true));
  rig.carve(head, skull);
  const jaw = pivot(head, 'jaw', 0, -0.19, 0.24);
  rig.carve(jaw, m => m.cord(midnight, [[0, 0, 0], [0, -0.09, 0.27], [0, -0.18, 0.57], [0, -0.19, 0.746]],
    [0.156, 0.136, 0.094, 0.051], 0, 8));
  const ears = sides.map(s => {
    const ear = pivot(head, 'ear' + s, s * 0.26, 0.194, -0.085);
    rig.carve(ear, m => {
      m.loft(iris, [[0, 0.073, 0.098], [0.13, 0.146, 0.095], [0.31, 0.155, 0.069],
        [0.47, 0.114, 0.051], [0.654, 0.007, 0.009, -0.043]]);
      m.gem(mane, [0, 0.313, 0.068], 0.103, 0.239, 0.032);
    });
    const rack = pivot(head, 'antler' + s, s * 0.213, 0.268, 0.04);
    rack.scale.x = s;
    rig.carve(rack, antler);
    rig.trace(rack, beam[6], beam[8], [1.25, 0.37, 1.58]);
    return ear;
  });
  const chain = pivot(base, 'chain', 0, -0.03, 0.69);
  rig.carve(chain, m => {
    for (let j = 0; j < 6; j++) m.at([0, -0.103 * j, 0], [0, j * 1.57, 0],
      () => m.ring(silver, [0, 0, 0], 0.046, 0.079, 0.014, -0.7, 8));
    m.gem(moon, [0, -0.69, 0], 0.1, 0.185, 0.076, -0.8, 4);
  });
  const tail = pivot(torso, 'tail', 0, 0.66, -0.49);
  const tuft = pivot(tail, 'tuft', 0, -0.422, -0.366);
  for (const part of [tail, tuft]) rig.carve(part, m => {
    for (let i = -2; i <= 2; i++) {
      m.cord([iris, mane, silver, iris, mane][i + 2], [[0, 0, 0], [i * 0.064, -0.167, -0.194],
        [i * 0.102, -0.378, -0.304], [i * 0.136, -0.721 + Math.abs(i) * 0.085, -0.415]],
        [0.079, 0.106, 0.097, 0.002]);
    }
  });
  const eclipse = pivot(head, 'eclipse', 0, 1.69, -0.32);
  rig.carve(eclipse, m => {
    const arc: Point[] = [], radii: number[] = [];
    for (let j = 0; j <= 24; j++) {
      const t = j / 24, a = (t - 0.5) * 4.74;
      arc.push([0.544 * Math.sin(a), -0.566 * Math.cos(a), 0]);
      radii.push(0.006 + 0.111 * Math.sin(Math.PI * t));
    }
    m.cord(moon, arc, radii, -0.87, 8);
    m.gem(frost, [0, 0, 0.02], 0.123, 0.29, 0.12, 1.05, 4);
  });
  const zodiac = pivot(eclipse, 'zodiac', 0, 0, -0.093);
  rig.carve(zodiac, m => {
    m.ring(silver, [0, 0, 0], 0.726, 0.726, 0.024, -0.87, 48);
    for (let j = 0; j < 16; j++) m.at([0, 0, 0], [0, 0, j * tau / 16],
      () => m.gem(j % 2 ? violet : frost, [0, 0.734, 0], 0.033, j % 2 ? 0.071 : 0.143, 0.032, 0.91, 4));
  });

  return (p, { coil, hit, follow, lag, sway }) => {
    const { time, kind, open, phase, stride, walk, stagger } = p;
    const rear = ['slam', 'voidRifts', 'ring', 'rain', 'summon'].includes(kind) ? Math.max(0, coil) : 0;
    const thrust = kind === 'charge' ? open * (1 - stagger) : 0;
    const breath = Math.sin(time * 2.27);
    torso.position.set(0.029 * breath, 2.085 + 0.022 * breath - 0.18 * coil - 0.14 * hit
      - 0.27 * stagger - 0.107 * Math.abs(Math.sin(stride)) * walk, -1.04);
    torso.rotation.set(-0.54 * rear + 0.087 * hit + 0.14 * stagger + 0.04 * walk * Math.sin(stride),
      -0.08 * coil + 0.086 * hit, 0.023 * breath);
    torso.updateMatrix();
    for (const leg of legs) leg(stride, walk, rear, p.air, stagger);
    base.rotation.set(-0.14 * coil + 0.46 * hit + 0.54 * thrust + 0.24 * stagger + 0.032 * breath,
      -0.21 * coil + 0.27 * hit + 0.072 * p.turn, 0.051 * walk * Math.cos(stride));
    poll.rotation.x = 0.03 * breath + 0.16 * coil + 0.18 * follow + 0.14 * stagger;
    head.rotation.set(0.057 + 0.19 * rear - 0.23 * coil + 0.234 * follow + 0.17 * thrust,
      0.61 * p.aim + 0.053 * Math.sin(time * 1.3) - 0.18 * coil + 0.25 * follow, -0.12 * sway);
    jaw.rotation.x = 0.024 + 0.19 * coil + 0.21 * hit;
    ears.forEach((ear, i) => ear.rotation.set(-0.21 - thrust * 0.97 - hit * 0.38,
      0.19 * Math.sin(4 * time + i), (i ? -1 : 1) * (0.98 + 0.09 * Math.sin(time * 3 + i))));
    chain.rotation.set(-0.36 - lag - 0.21 * follow, 0, sway + 0.16 * Math.sin(time * 2.7));
    tail.rotation.set(0.23 + 0.16 * breath + 0.61 * walk + 0.39 * hit, sway, 0.25 * Math.cos(time * 2.46));
    tuft.rotation.set(-0.31 + lag + 0.12 * Math.sin(time * 3), sway * 0.8, 0.27 * Math.cos(time * 2.46 - 0.8));
    eclipse.visible = phase > 0;
    zodiac.visible = phase > 1;
    zodiac.rotation.z = time * 0.68 + p.spin * 0.21;
  };
}
