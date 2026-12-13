import { Carving, type Point, sides, tau } from './reliquarySculpt';

const basalt = 0x242e2e, crevice = 0x111d1b, slate = 0x43504d, ash = 0x68736a;
const granite = 0x879184, edge = 0xb4b8a0, lichen = 0x9da96c;
const bark = 0x543422, cork = 0x956135, soil = 0x32251b;
const fern = 0x528b30, moss = 0x315b27, sun = 0xa8c945, heart = 0x55de46;

// Broken octagonal courses with a chamfer above and an undercut shadow below.
function course(m: Carving, c: number, [x, y, z]: Point, w: number, h: number, d: number, lean = 0) {
  m.loft(c, [[y - h, w * 0.7, d * 0.72, z, x], [y - h * 0.68, w * 0.95, d * 0.92, z, x],
    [y - h * 0.22, w, d, z, x], [y + h * 0.6, w * 0.98, d * 0.97, z, x + lean],
    [y + h, w * 0.78, d * 0.79, z, x + lean]], 8);
}

function tuft(m: Carving, x: number, y: number, z: number, r: number) {
  course(m, moss, [x, y, z], r, r * 0.26, r * 0.82);
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4, h = r * (0.35 + m.random() * 0.6), dx = Math.cos(a) * r, dz = Math.sin(a) * r;
    const c = i % 4 === 1 ? sun : i % 2 ? fern : 0x75a434;
    m.loft(c, [[y, 0.01, 0.01, z, x], [y + h * 0.46, r * 0.23, r * 0.13, z + dz * 0.38, x + dx * 0.42],
      [y + h, 0.004, 0.004, z + dz * 0.85, x + dx * 0.88]], 4);
  }
}

function ivy(m: Carving, x: number, y: number, z: number, len: number) {
  const path: Point[] = [];
  for (let i = 0; i <= 8; i++) {
    const t = i / 8, xx = x + Math.sin(i * 1.23) * 0.035, zz = z + 0.09 * Math.sin(t * 3.1);
    path.push([xx, y - len * t, zz]);
    const r = (0.12 - t * 0.062) * Math.min(1, len);
    m.gem(i % 3 ? fern : lichen, [xx + (i % 2 ? r : -r), y - len * t - r, zz], r, r * 1.52, r * 0.4, 0, 4);
  }
  m.cord(moss, path, 0.018, 0, 4);
}

function fracture(m: Carving, x: number, y: number, z: number, s: number, h: number) {
  const p: Point[] = [[x, y, z], [x - 0.12 * s, y - h * 0.32, z + 0.045],
    [x + 0.03 * s, y - h * 0.55, z + 0.075], [x - 0.16 * s, y - h, z]];
  m.cord(basalt, p, [0.018, 0.037, 0.024, 0.003], 0, 4);
  m.cord(slate, [p[2], [x + 0.15 * s, y - h * 0.57, z], [x + 0.22 * s, y - h * 0.74, z - 0.04]], [0.024, 0.016, 0.002], 0, 4);
}

export function colossusCore(m: Carving) {
  m.loft(basalt, [[-1.17, 0.81, 0.63], [-0.76, 1.08, 0.76], [-0.32, 1.32, 0.93],
    [0.16, 1.63, 1.08], [0.62, 1.9, 1.14], [1.02, 1.97, 1.11, -0.04],
    [1.39, 1.71, 1, -0.18], [1.61, 1.24, 0.87, -0.21]]);
  for (const s of sides) {
    for (let i = 0; i < 4; i++) {
      const y = -0.59 + 0.48 * i;
      m.at([s * (0.81 + i * 0.13), y, 0.39], [0, 0.28 * s, 0.31 * s], () => {
        course(m, [ash, slate, granite, ash][i], [0, 0, 0], 0.65 + i * 0.06, 0.32, 0.63);
        course(m, i % 2 ? ash : granite, [0, 0.16, 0.11], 0.59 + i * 0.06, 0.116, 0.57);
        fracture(m, 0, 0.25, 0.595, s, 0.47);
      });
      course(m, i % 2 ? slate : ash, [s * (0.49 + i * 0.14), y, -0.59], 0.75, 0.33, 0.57);
    }
    // Forking oak sinews crossing between the rib plates.
    for (let j = 0; j < 3; j++) {
      const d = j * 0.09;
      m.cord(j === 1 ? cork : bark, [[s * 0.4, -1.04, 0.5], [s * (0.67 + d), -0.58, 0.93],
        [s * (1.28 + d), -0.1, 0.96 - d], [s * (1.37 + d), 0.54, 0.97 - d],
        [s * 1.91, 1.33, 0.55], [s * 2.21, 1.47, -0.1]], [0.09, 0.104, 0.08, 0.071, 0.085, 0.016]);
    }
    tuft(m, 1.41 * s, 1.42, 0.51, 0.38);
    ivy(m, 1.52 * s, 1.34, 0.85, 0.69);
  }
  for (let i = 0; i < 5; i++) course(m, ash, [0, -0.6 + i * 0.48, -0.98], 0.38, 0.3, 0.34);
  // Concentric recessed heartwood window and eight radial voussoirs.
  m.at([0, 0.33, 1.02], [0, 0, 0], () => {
    m.gem(crevice, [0, 0, 0.09], 0.91, 0.96, 0.22, 0, 12);
    m.ring(soil, [0, 0, 0.19], 0.72, 0.76, 0.16);
    m.ring(cork, [0, 0, 0.31], 0.59, 0.61, 0.048);
    m.ring(heart, [0, 0, 0.3], 0.5, 0.52, 0.027, 0.7, 12);
    for (let i = 0; i < 8; i++) {
      m.at([0, 0, 0], [0, 0, i * tau / 8], () => {
        course(m, i % 2 ? ash : granite, [0, 0.785, 0.24], 0.303, 0.19, 0.19);
        m.gem(i % 2 ? lichen : edge, [0, 0.78, 0.42], 0.073, 0.128, 0.045, 0, 4);
      });
    }
    m.gem(0x218952, [0, 0, 0.32], 0.26, 0.45, 0.17, 0.58);
    m.gem(heart, [0, 0, 0.49], 0.094, 0.245, 0.061, 1.13, 4);
    for (const s of sides) {
      m.cord(cork, [[0, -0.59, 0.37], [s * 0.29, -0.31, 0.34], [s * 0.36, 0.04, 0.33],
        [s * 0.3, 0.29, 0.34], [s * 0.44, 0.47, 0.41]], [0.074, 0.048, 0.03, 0.021, 0.005]);
      m.cord(fern, [[s * 0.33, -0.12, 0.35], [s * 0.46, -0.018, 0.35], [s * 0.48, 0.12, 0.35]],
        [0.011, 0.057, 0.004], 0.3, 4);
      m.cord(0xd6ffa1, [[0, -0.22, 0.47], [0.113 * s, 0.07, 0.49], [0, 0.31, 0.43]], [0.013, 0.035, 0.005], 0.6);
    }
  });
}

export function dolmen(m: Carving) {
  m.loft(slate, [[-0.62, 0.34, 0.38, 0.11], [-0.44, 0.57, 0.51, 0.08],
    [-0.16, 0.65, 0.61], [0.23, 0.73, 0.64], [0.54, 0.67, 0.57], [0.67, 0.48, 0.45]]);
  // Featureless standing stone with a central raised keel and inset labyrinth carving.
  m.loft(granite, [[-0.58, 0.23, 0.12, 0.5], [-0.41, 0.43, 0.2, 0.52],
    [0.17, 0.55, 0.22, 0.49], [0.43, 0.58, 0.22, 0.47], [0.54, 0.42, 0.14, 0.42]]);
  for (const s of sides) {
    course(m, ash, [0.55 * s, -0.05, 0.21], 0.18, 0.51, 0.34, 0.06 * s);
    m.cord(slate, [[0, -0.36, 0.722], [s * 0.26, -0.09, 0.682], [s * 0.26, 0.24, 0.664],
      [s * 0.09, 0.34, 0.682], [s * 0.09, -0.04, 0.708]], 0.023, 0, 4);
    m.cord(lichen, [[s * 0.36, -0.25, 0.65], [s * 0.4, 0.19, 0.63], [s * 0.34, 0.41, 0.63]], 0.032);
  }
  course(m, ash, [0, 0.55, -0.02], 0.81, 0.17, 0.72);
  course(m, moss, [-0.08, 0.685, -0.03], 0.71, 0.108, 0.63);
  tuft(m, -0.33, 0.78, 0.12, 0.31);
  tuft(m, 0.24, 0.746, -0.21, 0.21);
  ivy(m, -0.58, 0.68, 0.53, 0.59);
}

export function colossusHip(m: Carving) {
  course(m, basalt, [0, 0, 0], 1.34, 0.49, 0.87);
  course(m, slate, [0, 0.29, 0], 1.41, 0.21, 0.96);
  for (let i = 0; i < 3; i++) {
    const path: Point[] = [];
    for (let j = 0; j < 28; j++) {
      const a = j * tau / 28, b = i * tau / 3 + 4 * a;
      path.push([1.33 * Math.sin(a), 0.24 + 0.13 * Math.sin(b), (0.93 + 0.055 * Math.cos(b)) * Math.cos(a)]);
    }
    m.cord(i === 1 ? cork : bark, path, 0.077, 0, 6, true);
  }
  course(m, ash, [0, -0.02, 0.84], 0.63, 0.48, 0.21);
  m.gem(lichen, [0, 0.03, 1.03], 0.21, 0.31, 0.08, 0, 4);
}

export function stoneLimb(m: Carving, arm: boolean, distal: boolean, side: number) {
  const len = arm ? (distal ? 1.21 : 1.46) : 1.02;
  const w = arm ? (distal ? 0.76 : 0.54) : (distal ? 0.65 : 0.59);
  m.loft(basalt, [[-len - 0.12, w * 0.53, w * 0.55], [-len, w * 0.79, w * 0.8],
    [-len * 0.68, w, w], [-len * 0.31, w * 0.96, w], [0, w * 0.82, w * 0.82], [0.17, w * 0.52, w * 0.5]]);
  for (let i = 0; i < 3; i++) {
    const r = w * (distal ? 1.1 - i * 0.085 : 0.89 + i * 0.085);
    const y = -len * (0.83 - 0.32 * i);
    course(m, [ash, slate, granite][i], [0, y, 0], r, len * 0.205, r * 1.04, 0.035 * side);
  }
  if (distal) {
    m.loft(granite, [[-len, w * 0.31, 0.08, w], [-len * 0.7, w * 0.6, 0.18, w],
      [-0.22, w * 0.7, 0.21, w * 0.89], [0, w * 0.62, 0.22, w * 0.88],
      [0.28, w * 0.29, 0.09, w * 0.68]]);
    fracture(m, 0, 0.04, w * 0.88 + 0.22, side, 0.74);
    // Inlaid borders follow the bevel down each side of the joint guard.
    for (const s of sides) {
      m.cord(lichen, [[s * 0.21 * w, 0.19, 0.74 * w + 0.139],
        [s * 0.46 * w, -0.06, 0.9 * w + 0.175], [s * 0.44 * w, -0.44 * len, 0.96 * w + 0.154],
        [s * 0.31 * w, -0.71 * len, w + 0.151], [0, -len * 0.91, w + 0.146]],
        [0.017, 0.032, 0.026, 0.022, 0.009], -0.24, 5);
    }
    if (arm) {
      for (const y of [-0.85, -1.04]) m.ring(cork, [0, y, 0], w * 1.1, w * 1.09, 0.054, 0, 8, true);
      m.gem(0xc6b479, [0, -0.9, w + 0.185], 0.116, 0.161, 0.045, -0.42, 4);
    }
    tuft(m, side * w * 0.55, 0.09, w * 0.33, 0.31);
    ivy(m, side * w * 0.72, 0, w * 0.65, 0.58);
  }
  for (const s of sides) {
    m.cord(bark, [[s * w * 0.6, 0.09, 0.17], [s * w * 0.91, -0.2, w * 0.4],
      [s * w * 0.62, -len * 0.59, w * 0.88], [s * w * 0.82, -len, w * 0.53]],
      [0.061, 0.11, 0.08, 0.035]);
  }
}

export function stoneEnd(m: Carving, fist: boolean, s: number) {
  if (fist) {
    course(m, slate, [0, -0.12, 0], 0.73, 0.44, 0.67);
    for (let i = 0; i < 4; i++) {
      const x = (i - 1.5) * 0.325, y = -0.35 + Math.abs(x) * 0.15;
      course(m, i % 2 ? granite : ash, [x, y, 0.29], 0.19, 0.39, 0.43);
      course(m, i % 2 ? ash : granite, [x, y + 0.069, 0.661], 0.128, 0.17, 0.083);
      course(m, slate, [x, y - 0.12, -0.18], 0.17, 0.195, 0.27);
    }
    course(m, ash, [-s * 0.58, -0.04, -0.2], 0.23, 0.42, 0.31, -s * 0.08);
  } else {
    m.loft(ash, [[-0.32, 0.65, 0.9, 0.19], [-0.22, 0.76, 1.01, 0.23],
      [0, 0.74, 0.94, 0.24], [0.17, 0.62, 0.73, 0.08], [0.32, 0.48, 0.52]]);
    for (let i = -1; i <= 1; i++) course(m, granite, [i * 0.43, -0.11, 0.92 - Math.abs(i) * 0.1], 0.247, 0.21, 0.46);
  }
}

export function terrace(m: Carving, s: number) {
  for (let i = 0; i < 3; i++) {
    const y = i * 0.34, w = 1.13 - i * 0.108;
    course(m, i === 1 ? granite : ash, [0, y, 0], w, 0.32, w * 1.06, s * 0.075);
    course(m, i === 2 ? moss : slate, [0, y + 0.17, 0], w + 0.045, 0.114, w * 1.1);
  }
  if (s < 0) {
    for (let i = -1; i <= 1; i++) {
      const h = i === 0 ? 0.76 : 0.43;
      course(m, granite, [i * 0.45, 0.79 + h, -0.12], 0.28, h, 0.39, -0.18);
      course(m, moss, [i * 0.45 - 0.17, 0.78 + 2 * h, -0.12], 0.26, 0.09, 0.34);
      fracture(m, i * 0.45 - 0.13, 0.68 + 2 * h, 0.19, 0.55, h);
    }
  }
  for (let i = 0; i < 10; i++) {
    const a = tau * i / 10;
    tuft(m, Math.sin(a) * 0.67, 0.94, Math.cos(a) * 0.7, 0.22 + m.random() * 0.21);
    if (i % 2 === 0) {
      m.cord(moss, [[Math.sin(a) * 0.61, 0.94, Math.cos(a) * 0.67],
        [Math.sin(a), 0.62, Math.cos(a) * 1.09]], [0.106, 0.046]);
      ivy(m, Math.sin(a), 0.62, Math.cos(a) * 1.09, 0.68 + m.random() * 0.74);
    }
  }
  for (let i = -2; i <= 2; i++) {
    m.at([0, 0.27, 0], [0, i * tau / 8, 0], () => {
      m.cord(lichen, [[-0.21, 0.17, 1.035], [0, 0.01, 1.12], [0.21, 0.17, 1.035]], 0.035);
    });
  }
}

export function oak(m: Carving) {
  const trunk: Point[] = [[0, -0.25, 0], [-0.12, 0.26, 0.09], [0.09, 0.67, 0],
    [0.44, 0.94, -0.11], [0.59, 1.32, -0.14], [0.37, 1.68, -0.22], [0.34, 2.12, -0.24]];
  m.cord(bark, trunk, [0.48, 0.38, 0.32, 0.24, 0.2, 0.11, 0.045], 0, 9);
  for (let i = 0; i < 8; i++) {
    const a = tau * i / 8;
    m.cord(i % 2 ? cork : soil, [[Math.cos(a) * 0.97, -0.41, Math.sin(a)],
      [Math.cos(a) * 0.7, 0, Math.sin(a) * 0.72],
      ...trunk.slice(1, 5).map(([x, y, z], j): Point =>
        [x + (0.37 - 0.064 * j) * Math.cos(a + j * 0.42), y, z + (0.37 - 0.064 * j) * Math.sin(a + j * 0.42)])],
      [0.015, 0.13, 0.095, 0.073, 0.06, 0.012]);
  }
  // Staggered, flattened canopy pads with a sunlit upper tier and hanging lianas.
  for (const [x, y, z, r] of [[-0.79, 1.35, 0.12, 0.84], [1.36, 1.53, 0.16, 1.03],
    [0.78, 1.72, -0.88, 0.92], [0.04, 1.96, 0.35, 0.84], [0.38, 2.3, -0.21, 0.92]]) {
    m.cord(bark, [trunk[2], [x * 0.56, y - 0.65, z * 0.53], [x * 0.89, y - 0.47, z], [x, y, z]],
      [0.17, 0.12, 0.089, 0.043]);
    for (let i = 0; i < 15; i++) {
      const a = i * 2.4, d = Math.sqrt(i / 15) * r, w = (0.34 + m.random() * 0.26) * r;
      const xx = x + Math.sin(a) * d, zz = z + Math.cos(a) * d;
      const yy = y + 0.19 - d * 0.31 + m.random() * 0.12;
      m.gem(i % 3 ? moss : 0x244a2c, [xx, yy, zz], w, 0.38 * r, w * 0.96, 0, 7);
      m.gem(i % 4 === 0 ? 0x8eb638 : i % 2 ? fern : 0x649b2d, [xx, yy + r * 0.144, zz], w * 0.95, 0.238 * r, w * 0.85);
      if (i % 3 === 1) tuft(m, xx, yy + 0.24 * r, zz, 0.19);
      // Individual leaf sprays break the outlines of the larger canopy masses.
      for (let j = 0; j < 7; j++) {
        const angle = a + j * 2.4, dx = Math.sin(angle) * w, dz = Math.cos(angle) * w;
        const y0 = yy + (m.random() - 0.23) * 0.32;
        m.loft([0x3d732a, 0x709c25, 0xa2c63e, 0x54862c][j % 4], [
          [y0 - 0.076, 0.018, 0.018, zz + dz * 0.51, xx + dx * 0.51],
          [y0, 0.157, 0.126, zz + dz * 0.91, xx + dx * 0.91],
          [y0 + 0.124, 0.005, 0.005, zz + dz * 1.25, xx + dx * 1.25]], 4);
      }
    }
    ivy(m, x + r * 0.51, y - 0.1, z + r * 0.64, 0.55 + m.random() * 0.65);
  }
}

export function briar(m: Carving, s: number) {
  const p: Point[] = [[0, -0.12, 0], [0.22 * s, 0.44, -0.24], [0.63 * s, 0.83, -0.41],
    [0.77 * s, 1.34, -0.28], [0.65 * s, 1.81, 0.1], [0.34 * s, 2.04, 0.44]];
  m.cord(bark, p, [0.24, 0.21, 0.15, 0.12, 0.07, 0.008]);
  m.cord(heart, p.map(([x, y, z], i) => [x, y, z + 0.23 - i * 0.044]), 0.029, 1);
  for (let i = 1; i < 5; i++) {
    const [x, y, z] = p[i];
    m.cord(lichen, [p[i], [x + s * 0.36, y + 0.34, z]], [0.12, 0.004]);
  }
}
