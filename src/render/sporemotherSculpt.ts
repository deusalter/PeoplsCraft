import * as THREE from 'three';
import { Carving, pivot, type Point, type Section, sides, tau } from './reliquarySculpt';
import type { Animate, WildBossView } from './wildBossView';

const plum = 0x2a143f, aubergine = 0x452060, grape = 0x622a80, mauve = 0x9c55ae;
const rose = 0xf994df, blush = 0xffcee4, milk = 0xe0ccda, mint = 0x83ffe1;
const dark = 0x112331, deep = 0x19434c, teal = 0x2c7777, jade = 0x57afa3;

// Match every spot, split and gill to the same uneven radial cap profile.
const dome: [number, number][] = [[2.68, 0.14], [2.54, 0.39], [2.22, 0.64], [1.99, 1.11],
  [1.68, 1.46], [1.27, 1.78], [0.79, 1.99], [0.34, 2.08], [0.02, 2.12]];
function ripple(a: number, r: number) {
  return (0.115 * Math.cos(a * 12) + 0.089 * Math.sin(a * 3 + 0.4) + 0.042 * Math.sin(7 * a)) * (r / 2.68) ** 3;
}
function surface(a: number, r: number, y: number): Point {
  return [Math.sin(a) * r, y + ripple(a, r), Math.cos(a) * r];
}
function warp(p: THREE.Vector3, a: number) {
  p.y += ripple(a, Math.hypot(p.x, p.z));
}
function bead(m: Carving, c: number, [x, y, z]: Point, r: number, glow: number, stretch = 1) {
  const h = r * stretch;
  m.loft(c, [[y - h, r * 0.29, r * 0.29, z, x], [y - h * 0.72, r * 0.72, r * 0.72, z, x],
    [y - h * 0.18, r, r, z, x], [y + h * 0.49, r * 0.88, r * 0.88, z, x],
    [y + h * 0.87, r * 0.47, r * 0.47, z, x], [y + h, r * 0.08, r * 0.08, z, x]], 8, glow);
}

function cap(m: Carving) {
  m.loft(grape, dome.map(([r, y]): Section => [y, r, r]), 72, 0, 0.009, warp);
  m.loft(plum, [[-0.18, 2.32, 2.32], [-0.13, 2.59, 2.59], [0, 2.76, 2.76],
    [0.13, 2.72, 2.72], [0.26, 2.59, 2.59]], 72, 0, 0.012, warp);
  const hem = (r: number, y: number) => Array.from({ length: 96 }, (_, i) => surface(i * tau / 96, r, y));
  m.cord(mauve, hem(2.734, 0.072), 0.069, 0, 6, true);
  m.cord(rose, hem(2.706, -0.041), 0.025, 0.48, 5, true);
  // A dark throat between luminous gill edges keeps the channels legible.
  for (let i = 0; i < 48; i++) {
    const a = tau * i / 48, short = i % 2 === 1;
    const path: Point[] = [surface(a - 0.21, short ? 1.14 : 0.66, short ? -0.17 : -0.54),
      surface(a - 0.105, 1.37, -0.24), surface(a - 0.04, 1.88, -0.18),
      surface(a, 2.25, -0.21), surface(a, 2.57, -0.136)];
    m.cord(short ? teal : jade, path, [0.061, 0.088, 0.11, 0.114, 0.051], 0, 6);
    m.cord(short ? milk : mint, path.map(([x, y, z]) => [x, y - 0.091, z]), [0.021, 0.039, 0.051, 0.049, 0.012],
      short ? 0.18 : 0.64, 5);
    if (i % 4 === 0) {
      const ridge = dome.slice(0, 7).map(([r, y], j) => surface(a - j * 0.046, r, y));
      m.cord(aubergine, ridge, [0.02, 0.065, 0.067, 0.081, 0.08, 0.07, 0.011]);
      m.cord(mauve, ridge.map(([x, y, z]) => [x, y + 0.036, z]), [0.016, 0.036, 0.044, 0.051, 0.048, 0.034, 0.012]);
    }
  }
  // Pustules embedded normal to the cap, with a recessed dark lip around each pearl.
  for (let j = 0; j < 7; j++) {
    const [r, h] = dome[j], [r2, h2] = dome[j + 1];
    const n = [36, 24, 24, 18, 15, 11, 7][j];
    for (let i = 0; i < n; i++) {
      const a = (i + 0.21 + j * 0.39 + m.random() * 0.32) * tau / n;
      const t = 0.19 + m.random() * 0.59, radius = r + t * (r2 - r);
      const size = (0.061 + m.random() * 0.109) * (j === 0 ? 0.57 : 1);
      const tilt = Math.atan2(h2 - h, r - r2);
      m.at(surface(a, radius - 0.012, h + (h2 - h) * t), [tilt, a, 0], () => {
        bead(m, plum, [0, -0.009, 0], size * 1.29, 0, 0.54);
        bead(m, i % 3 ? rose : blush, [0, 0.017, 0], size, i % 3 ? 0.31 : 0.48, 0.69);
        if (j > 0 && i % 2 === 0) bead(m, milk, [size * 1.42, 0, 0], size * 0.37, 0.25);
      });
    }
  }
}

function bloom(m: Carving) {
  for (let i = 0; i < 9; i++) {
    const a = i * tau / 9;
    const path = dome.slice(0, 8).map(([r, y], j) =>
      surface(a + 0.07 * Math.sin(j * 2.4 + i), r + 0.021, y + 0.032));
    m.cord(rose, path, [0.01, 0.03, 0.023, 0.05, 0.032, 0.055, 0.027, 0.014], 0.98, 5);
    m.at(surface(a, 0.78, 1.94), [0.49, a, 0], () => {
      m.loft(aubergine, [[-0.14, 0.253, 0.253], [0, 0.211, 0.211],
        [0.24, 0.103, 0.103], [0.48, 0.214, 0.214], [0.55, 0.249, 0.249],
        [0.56, 0.173, 0.173], [0.395, 0.089, 0.089]], 12);
      m.ring(rose, [0, 0.545, 0], 0.231, 0.231, 0.033, 0.65, 12, true);
      bead(m, mint, [0, 0.47, 0], 0.147, 0.95);
    });
  }
}

function stalk(m: Carving) {
  m.loft(deep, [[-1.11, 0.46, 0.48], [-0.79, 0.85, 0.81], [-0.37, 1.01, 0.97],
    [0.04, 0.962, 0.932], [0.43, 0.741, 0.73], [0.81, 0.83, 0.82],
    [1.22, 1.04, 1.04], [1.478, 1.21, 1.21]], 24, 0, 0.094);
  for (let i = 0; i < 16; i++) {
    const a = i * tau / 16, h = i % 2 ? 0.04 : -0.124;
    m.at([0, 0, 0], [0, a, 0], () => {
      m.cord(i % 2 ? teal : jade, [[0.104, -1.01, 0.44], [0, -0.49, 0.928], [-0.097, -0.12, 0.979],
        [-0.186, 0.46, 0.734], [-0.074, 0.87, 0.84], [0, 1.26, 1.1]],
        [0.044, 0.106, 0.099, 0.072, 0.113, 0.056]);
      m.loft(i % 2 ? milk : 0xb0a2d2, [[0.03 + h, 0.041, 0.041, 1.336],
        [0.287 + h, 0.269, 0.111, 1.254], [0.471, 0.279, 0.106, 1.192],
        [0.716, 0.232, 0.14, 0.976], [0.866, 0.151, 0.117, 0.844]], 8);
      m.cord(0x736491, [[0, 0.064 + h, 1.359], [0, 0.364, 1.362], [0, 0.636, 1.182],
        [0, 0.78, 1.011]], [0.009, 0.043, 0.037, 0.018]);
      bead(m, mint, [0, 0.121 + h, 1.382], 0.045, 0.8, 1.44);
    });
  }
  // Small shelves nest in the fluted stem.
  for (const s of sides) {
    for (let i = 0; i < 4; i++) m.at([0, 0, 0], [0, s * (1.08 + i * 0.42), 0], () => {
      const y = -0.62 + 0.136 * i;
      m.loft(grape, [[y, 0.26, 0.208, 0.946], [y + 0.08, 0.38, 0.371, 0.99],
        [y + 0.15, 0.394, 0.377, 0.99], [y + 0.262, 0.222, 0.216, 0.91]]);
      m.ring(rose, [0, y + 0.089, 0.998], 0.389, 0.373, 0.026, 0.32, 12, true);
    });
  }
}

function brood(m: Carving) {
  for (const [x, y, z, r] of [[0, -0.43, 1, 0.409], [0.51, -0.36, 0.824, 0.24],
    [-0.491, -0.48, 0.88, 0.21], [0.336, -0.8, 0.616, 0.196],
    [-0.303, -0.825, 0.634, 0.231], [0, -0.437, -0.952, 0.369]]) {
    m.at([x, y, z], [0, Math.atan2(x, z), -x * 0.6], () => {
      bead(m, dark, [0, 0, -0.4 * r], r * 1.15, 0, 1.19);
      bead(m, mint, [0, 0, 0.01], r, 0.54, 1.24);
      for (const s of sides) m.cord(deep, [[0, -1.29 * r, 0.028], [s * 0.61 * r, -0.57 * r, r * 0.781],
        [s * 0.73 * r, 0.12 * r, r * 0.771], [s * 0.39 * r, 0.967 * r, 0.581 * r], [0, 1.283 * r, 0]],
        [0.03, 0.042, 0.031, 0.02, 0.044]);
      bead(m, 0xe2ffcc, [-0.19 * r, 0.31 * r, 0.975 * r], 0.19 * r, 0.99);
    });
  }
}

function bulb(m: Carving) {
  bead(m, plum, [0, -0.38, 0], 0.458, 0, 1.15);
  for (let i = 0; i < 9; i++) m.at([0, 0, 0], [0, i * tau / 9, 0], () => {
    m.loft(i % 2 ? grape : mauve, [[-0.94, 0.03, 0.048, 0.14], [-0.67, 0.137, 0.138, 0.31],
      [-0.356, 0.173, 0.152, 0.411], [-0.112, 0.144, 0.144, 0.298], [0.074, 0.066, 0.044, 0.133]], 6);
    bead(m, rose, [0, -0.37, 0.541], 0.093, 0.69, 1.28);
    m.cord(milk, [[0, -0.54, 0.41], [0, -0.73, 0.483], [0, -0.87, 0.46]], [0.084, 0.063, 0.003]);
  });
  bead(m, mint, [0, -0.865, 0], 0.21, 0.9, 1.02);
}

export function buildSporemother(rig: WildBossView): Animate {
  const stem = pivot(rig.root, 'stem', 0, 2.04);
  const crown = pivot(stem, 'cap', 0, 1.42);
  rig.carve(stem, stalk);
  rig.carve(crown, cap);
  const vents = rig.carve(crown, bloom);
  vents.name = 'vents';
  const spores = pivot(stem, 'spores', 0, 0.19);
  rig.carve(spores, m => {
    for (let i = 0; i < 27; i++) {
      const a = i * tau / 27, r = 1.54 + m.random() * 1.17;
      const h = 0.54 * Math.cos(a * 3) + 0.29 * Math.sin(a * 7);
      const size = 0.02 + m.random() ** 2 * 0.054;
      m.gem(i % 3 ? mint : blush, [r * Math.sin(a), h, r * Math.cos(a)], size, size * 1.48, size, 0.81, 5);
    }
  });
  const sacs = pivot(stem, 'brood');
  rig.carve(sacs, brood);
  const fringe = Array.from({ length: 12 }, (_, i) => {
    const a = (i + 0.5) * tau / 12, len = 0.43 + 0.14 * Math.cos(i * 2.6);
    const base = pivot(crown, 'veil' + i, ...surface(a, 2.43, -0.099));
    const tip = pivot(base, 'dew' + i, 0, -len, 0);
    rig.carve(base, m => {
      m.cord(mauve, [[0, 0.079, 0], [0.04, -0.44 * len, 0.023], [0, -len, 0]], [0.061, 0.027, 0.032]);
      bead(m, milk, [0, -len, 0], 0.052, 0.14);
    });
    rig.carve(tip, m => {
      m.cord(jade, [[0, 0, 0], [0, -len, 0]], [0.026, 0.016], 0.21);
      bead(m, i % 3 ? mint : rose, [0, -len, 0], 0.084, 0.91, 1.58);
    });
    return { a, base, tip };
  });
  const roots = Array.from({ length: 9 }, (_, i) => {
    const a = i * tau / 9, len = 0.46 + 0.086 * Math.sin(i * 2.87);
    const base = pivot(stem, 'root' + i, ...surface(a, 0.631, -0.648));
    const tip = pivot(base, 'radicle' + i, 0, -len, 0);
    rig.carve(base, m => {
      m.cord(i % 2 ? teal : deep, [[0, 0.171, 0], [0.021, -len * 0.19, 0.047], [0, -len * 0.49, 0.072],
        [0, -len * 0.76, 0.041], [0, -len, 0]], [0.218, 0.193, 0.163, 0.151, 0.113], 0, 8);
    });
    rig.carve(tip, m => {
      m.cord(deep, [[0, 0.064, 0], [-0.06, -0.21, 0.073], [0, -0.4, 0.125],
        [0.121, -0.53, 0.089], [0.224, -0.61, -0.037]], [0.125, 0.11, 0.071, 0.049, 0.005]);
      m.cord(jade, [[0, -0.19, 0.092], [-0.186, -0.35, 0.197], [-0.24, -0.53, 0.19]], [0.063, 0.034, 0.003]);
    });
    const whip = rig.carve(tip, m => {
      m.cord(rose, [[0, 0, 0], [-0.02, -0.26, 0.126], [0.054, -0.44, 0.179],
        [0.184, -0.61, 0.194], [0.22, -0.79, 0.238], [0.185, -0.98, 0.337],
        [0.091, -1.16, 0.51], [0, -1.26, 0.73]], [0.092, 0.082, 0.072, 0.061, 0.049, 0.036, 0.022, 0.003], 0.64);
    });
    whip.name = 'whip' + i;
    return { a, base, tip, whip };
  });
  const arms = sides.map(s => {
    const upper = pivot(stem, 'arm' + s, s * 0.91, 0.72, 0.13);
    const elbow = pivot(upper, 'elbow' + s, 0, -1.29);
    const end = pivot(elbow, 'pod' + s, 0, -1.31);
    for (const part of [upper, elbow]) rig.carve(part, m => {
      const w = part === upper ? 0.33 : 0.227;
      m.loft(teal, [[-1.42, 0.129, 0.139], [-1.24, 0.218, 0.216], [-1.02, w * 0.84, w * 0.84, -0.061],
        [-0.68, w * 0.93, w * 0.91, -0.12], [-0.31, w, w, -0.089], [-0.07, w, w], [0.16, w * 0.69, w * 0.71]]);
      for (let j = 0; j < 5; j++) {
        const y = -0.19 - 0.215 * j, r = 0.127 - 0.008 * j;
        const z = w - 0.08 - 0.047 * Math.sin(j * 0.9);
        m.ring(deep, [0, y, z], r, r * 0.91, 0.04, 0, 9);
        bead(m, mint, [0, y, z + 0.023], r * 0.61, 0.58);
      }
      for (const d of sides) m.cord(jade, [[d * w, 0, 0], [d * w, -0.39, -0.079],
        [d * w * 0.95, -0.68, -0.133], [d * w * 0.89, -1, -0.11], [d * 0.19, -1.31, 0]],
        [0.05, 0.056, 0.033, 0.043, 0.021]);
    });
    rig.carve(end, bulb);
    rig.trace(end, [0, -0.13, -0.22], [0, -1.071, 0], [0.22, 1.55, 1.12]);
    return { upper, elbow, end, s };
  });
  return (p, { coil, hit, follow, lag, sway }) => {
    const { time, phase, kind, stagger, spin } = p;
    const inhale = Math.sin(time * 2.42), pull = kind === 'gravityWell', slam = kind === 'slam';
    const burst = pull ? -1 : 1;
    stem.rotation.set(0.045 * inhale - coil * 0.11 + hit * 0.17 + stagger * 0.21,
      -0.27 * coil + 0.36 * hit + (kind === 'spiral' ? spin * 0.21 : 0.07 * Math.sin(time)), sway * 0.17);
    stem.position.y = 2.04 + 0.05 * inhale - 0.16 * coil - 0.18 * stagger;
    const pulse = 1 + 0.036 * inhale + 0.12 * coil - 0.07 * hit;
    sacs.scale.setScalar(pulse);
    crown.position.y = 1.42 - 0.096 * inhale - 0.18 * coil + 0.126 * hit;
    crown.rotation.set(-0.092 + 0.32 * lag + 0.11 * coil, 0.06 * Math.sin(time * 0.83), 0.058 * Math.cos(time * 1.63) - sway);
    crown.scale.set(1 + 0.05 * coil - 0.031 * hit, 1 - 0.12 * coil + 0.089 * hit, 1 + 0.05 * coil - 0.031 * hit);
    vents.visible = phase > 0;
    spores.visible = phase > 0;
    spores.rotation.y = time * 0.89 + spin * 0.48 + 0.52 * follow;
    spores.position.y = 0.19 + 0.16 * inhale - 0.24 * lag;
    const spread = 1 - 0.18 * burst * coil + 0.33 * burst * follow;
    spores.scale.set(spread, 1, spread);
    for (const { a, base, tip } of fringe) {
      base.rotation.set(0.139 * Math.cos(time * 2.6 + a) + lag + 0.29 * follow, a, 0.12 * Math.sin(time * 2 + a) - sway, 'YXZ');
      tip.rotation.set(0.24 * Math.cos(time * 2.6 + a - 0.71) + 0.82 * lag, 0, 0.24 * Math.sin(time * 2 + a - 0.58));
    }
    for (const { a, base, tip, whip } of roots) {
      const flare = phase > 1 ? 0.93 : 0;
      base.rotation.set(-0.29 - flare - 0.42 * hit + 0.18 * Math.sin(time * 2.6 + a), a,
        0.26 * Math.sin(time * 2.4 + a) + sway, 'YXZ');
      tip.rotation.x = 0.26 * Math.cos(time * 3.34 + a) - 0.45 * follow + 0.72 * lag;
      whip.visible = phase > 1;
    }
    for (const { upper, elbow, end, s } of arms) {
      const wave = 0.116 * Math.sin(time * 2.2 + s * 0.8);
      upper.rotation.set(-0.22 + wave - 0.56 * coil - (slam ? -0.31 : 0.44) * hit + stagger * 0.27,
        s * (0.081 - 0.27 * coil + 0.11 * hit), s * (0.61 + wave + (pull ? 0.58 : -0.164) * coil +
          (slam ? -0.24 : 0.59 * burst) * hit + 0.051 * phase));
      elbow.rotation.set(-0.64 - 0.38 * coil + 0.38 * follow - wave, s * 0.18, s * (0.36 - wave + 0.43 * burst * hit));
      end.rotation.set(0.09 + wave + lag * 0.77 - 0.38 * follow, time * 0.74 * s, s * (0.17 * inhale - 0.38 * coil));
    }
  };
}
