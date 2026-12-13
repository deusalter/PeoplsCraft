import { Carving, pivot, type Point, sides, tau } from './reliquarySculpt';
import type { Animate, WildBossView } from './wildBossView';

const voidBlue = 0x0b0921, iron = 0x212049, iris = 0x463d84, enamel = 0x6754af;
const brass = 0x996039, gold = 0xe4b465, gilt = 0xffe5ac;
const glass = [0x49ceff, 0x8066ff, 0xf64bcb, 0xff96dd], ice = 0xadfaff;
const origin: Point = [0, 0, 0];

// A brilliant cut with a dark bezel. Keep the pupil completely unlit.
function lens(m: Carving) {
  m.gem(iron, origin, 1.12, 1.22, 0.81, -0.47, 8);
  m.at([0, 0, 0.18], [Math.PI / 2, 0, 0], () => {
    m.loft(voidBlue, [[-0.82, 0.21, 0.21], [-0.26, 0.84, 0.84], [0.31, 0.92, 0.92],
      [0.53, 0.77, 0.77], [0.61, 0.648, 0.648]], 16, -0.42);
    m.loft(0x5b159d, [[0.59, 0.63, 0.63], [0.76, 0.49, 0.49],
      [0.906, 0.31, 0.31], [0.922, 0.23, 0.23]], 16, 0.16);
  });
  m.ring(gold, [0, 0, 0.77], 0.675, 0.675, 0.056, -0.9, 32);
  m.ring(glass[2], [0, 0, 0.8], 0.595, 0.595, 0.024, 0.65, 32);
  for (let j = 0; j < 32; j++) m.at(origin, [0, 0, j * tau / 32], () => {
    m.cord(j % 4 ? glass[2] : glass[3], [[0, 0.22, 1.105], [0.034, 0.396, 1.04], [0, 0.595, 0.831]],
      [0.032, j % 2 ? 0.029 : 0.055, 0.012], j % 3 ? 0.37 : 0.94, 4);
    if (j % 4) return;
    const h = j % 8 ? 1.12 : 1.38;
    m.loft(iris, [[0.68, 0.12, 0.09, 0.7], [0.785, 0.214, 0.22, 0.554],
      [0.96, 0.134, 0.231, 0.46], [h, 0.004, 0.007, 0.35]], 6, -0.67);
    for (const s of sides) m.cord(gold, [[0, 0.663, 0.81], [s * 0.157, 0.813, 0.714],
      [0, h, 0.35]], [0.032, 0.04, 0.006], -0.82);
    m.gem(j % 8 ? glass[2] : ice, [0, 0.83, 0.775], 0.058, 0.101, 0.046, 0.91, 4);
  });
}

function spire(m: Carving, h: number, w: number, c: number) {
  m.loft(iron, [[-h, w * 0.12, w * 0.19], [-h * 0.61, w, w], [-h * 0.53, w * 0.82, w * 0.83],
    [h * 0.24, w * 0.78, w * 0.76], [h * 0.36, w, w], [h * 0.53, w * 0.73, w * 0.71],
    [h * 0.66, w * 0.53, w * 0.53]], 8, -0.54);
  for (const y of [-0.61, -0.55, 0.31, 0.39, 0.51]) {
    const r = w * (y === 0.51 ? 0.8 : 1);
    m.ring(y === 0.31 || y === -0.55 ? brass : gold, [0, h * y, 0], r, r, 0.031, -0.71, 8, true);
  }
  for (let j = 0; j < 4; j++) m.at(origin, [0, j * tau / 4, 0], () => {
    m.gem(c, [0, -0.114 * h, 0.794 * w], 0.32 * w, 0.393 * h, 0.27 * w, 0.36, 4);
    m.cord(gold, [[w * 0.69, -0.6 * h, w * 0.69], [w * 0.56, 0.22 * h, w * 0.56],
      [w * 0.73, 0.38 * h, w * 0.73], [w * 0.55, 0.64 * h, w * 0.55]], [0.034, 0.029, 0.047, 0.004], -0.74);
  });
  m.gem(c, [0, 0.734 * h, 0], 0.63 * w, 0.316 * h, 0.63 * w, 0.34);
  m.gem(ice, [0, -0.93 * h, 0], 0.48 * w, 0.23 * h, 0.48 * w, 0.43);
}

// Half a pointed arch, split along the keystone so each jamb can breathe outward.
function gate(m: Carving) {
  m.at([1.78, 0, 0], [0, 0, 0], () => spire(m, 2.04, 0.271, glass[2]));
  m.at([2.44, -0.087, -0.22], [0, 0, -0.135], () => spire(m, 1.43, 0.186, glass[0]));
  const lintel: Point[] = [[1.76, 0.1, 0], [1.71, 0.91, 0], [1.49, 1.39, 0], [1.16, 1.72, 0],
    [0.724, 1.96, 0], [0.34, 2.14, 0], [0, 2.54, 0]];
  for (const s of sides) {
    const rib = lintel.map(([x, y, z]): Point => [x, y * s, z]);
    m.cord(iron, rib, [0.133, 0.191, 0.162, 0.176, 0.137, 0.111, 0.057], -0.32, 8);
    for (const edge of sides) m.cord(edge > 0 ? gold : glass[0],
      rib.map(([x, y]) => [x * (1 + edge * 0.044), y * (1 + edge * 0.041), 0.125]),
      [0.035, 0.037, 0.038, 0.043, 0.036, 0.029, 0.012], edge > 0 ? -0.82 : 0.31);
    m.cord(brass, [[1.78, 1.33 * s, 0], [2.01, 0.83 * s, -0.1], [2.42, 0.58 * s, -0.22],
      [2.76, 0.29 * s, -0.24]], [0.12, 0.076, 0.092, 0.01], -0.67);
    m.ring(gold, [2.11, 0.39 * s, -0.07], 0.148, 0.24, 0.029, -0.72, 12);
    m.gem(glass[s < 0 ? 0 : 3], [2.11, 0.39 * s, -0.07], 0.081, 0.144, 0.084, 0.66, 4);
    m.at([1.22, s * 1.82, 0], [0, 0, -s * 0.19], () => spire(m, 0.572, 0.129, glass[1]));
  }
}

function astrolabe(m: Carving, r: number) {
  m.ring(brass, origin, r, r, 0.067, -0.75, 48);
  m.ring(gilt, [0, 0, 0.05], r, r, 0.022, -0.89, 48);
  for (let i = 0; i < 24; i++) m.at(origin, [0, 0, i * tau / 24], () => {
    if (i % 6 === 0) {
      m.gem(iron, [0, r, 0], 0.194, 0.234, 0.16, -0.67, 4);
      m.gem(ice, [0, r, 0.13], 0.079, 0.127, 0.064, 0.74, 4);
    } else m.cord(gold, [[0, r - 0.049, 0.061], [0, r + (i % 2 ? 0.039 : 0.094), 0.061]], 0.017, -0.62, 4);
  });
}

function pane(m: Carving, c: number, h: number) {
  const path: Point[] = [[0, 0, 0], [0.2, 0.36 * h, 0], [0.206, 0.556 * h, 0],
    [0.15, 0.762 * h, 0], [0, h, 0]];
  for (const s of sides) {
    m.cord(iron, path.map(([x, y]) => [x * s, y, 0]), [0.061, 0.061, 0.055, 0.05, 0.004], -0.41);
    m.cord(gold, path.map(([x, y]) => [x * s, y, 0.045]), [0.014, 0.021, 0.024, 0.018, 0.002], -0.81);
  }
  m.loft(c, [[0.05, 0.011, 0.01], [0.36 * h, 0.188, 0.06], [0.57 * h, 0.192, 0.082],
    [0.76 * h, 0.126, 0.043], [h - 0.05, 0.004, 0.003]], 4, 0.17);
  m.gem(iron, [0, 0.48 * h, 0.078], 0.136, 0.255 * h, 0.042, -0.32, 4);
  m.gem(ice, [0, 0.48 * h, 0.119], 0.067, 0.181 * h, 0.025, 0.48, 4);
}

export function buildLuminarch(rig: WildBossView): Animate {
  const hub = pivot(rig.root, 'arch', 0, 2.8);
  const eye = pivot(hub, 'oculus', 0, 0, 0.27);
  rig.carve(eye, lens);
  const pupil = pivot(eye, 'pupil', 0, 0, 1.136);
  rig.carve(pupil, m => {
    m.gem(ice, origin, 0.196, 0.51, 0.065, 0.94, 8);
    m.gem(0x050315, [0, 0, 0.058], 0.141, 0.452, 0.096, 0, 8);
    m.gem(gilt, [-0.083, 0.164, 0.113], 0.033, 0.093, 0.044, 0.82, 4);
  });
  const gates = sides.map(s => {
    const wing = pivot(hub, 'gate' + s);
    wing.scale.x = s;
    rig.carve(wing, gate);
    const petals = pivot(wing, 'petals', 2.34, 0, -0.41);
    rig.carve(petals, m => {
      for (let i = -2; i <= 2; i++) m.at([0, i * 0.18, -Math.abs(i) * 0.074],
        [0, 0, -Math.PI / 2 + i * 0.391], () => pane(m, glass[Math.abs(i)], 1.62 - Math.abs(i) * 0.24));
    });
    const chain = pivot(wing, 'chain' + s, 2.38, -1.03, -0.19);
    const drop = pivot(chain, 'pendant' + s, 0, -0.558);
    for (const link of [chain, drop]) rig.carve(link, m => {
      for (let i = 0; i < 5; i++) m.at([0, -i * 0.111, 0], [0, i * Math.PI / 2, 0], () =>
        m.ring(gold, origin, 0.041, 0.074, 0.015, -0.84, 8));
      if (link === drop) {
        m.gem(gold, [0, -0.503, 0], 0.126, 0.131, 0.129, -0.73);
        m.gem(glass[1], [0, -0.714, 0], 0.117, 0.301, 0.117, 0.34);
        m.gem(ice, [0, -0.711, 0.102], 0.033, 0.142, 0.028, 0.6, 4);
      }
    });
    return { wing, petals, chain, drop, s };
  });
  rig.carve(hub, m => {
    for (const s of sides) {
      m.gem(iron, [0, 2.395 * s, 0], 0.359, 0.576, 0.324, -0.51, 4);
      m.gem(gold, [0, 2.395 * s, 0.29], 0.241, 0.444, 0.105, -0.88, 4);
      m.gem(glass[2], [0, 2.395 * s, 0.387], 0.144, 0.326, 0.071, 0.55, 4);
    }
  });
  const rings = sides.map(s => {
    const ring = pivot(hub, 'astro' + s, 0, 0, -0.15);
    rig.carve(ring, m => astrolabe(m, s > 0 ? 1.54 : 1.286));
    return ring;
  });
  const rose = pivot(hub, 'rose', 0, 0, -0.75);
  rig.carve(rose, m => {
    m.ring(brass, origin, 1.558, 1.558, 0.042, -0.72, 48);
    for (let i = 0; i < 12; i++) m.at(origin, [0, 0, i * tau / 12], () => {
      m.at([0, 0.542, 0], [0, 0, 0], () => pane(m, glass[i % 3], 1.52));
      m.gem(enamel, [0, 0.54, -0.068], 0.134, 0.41, 0.103, 0.12);
    });
  });
  const nova = pivot(rose, 'nova', 0, 0, -0.15);
  rig.carve(nova, m => {
    for (let j = 0; j < 24; j++) m.at(origin, [0, 0, j * tau / 24], () => {
      const h = j % 2 ? 0.39 : 0.77;
      m.gem(j % 2 ? gold : glass[2], [0, 2.06, 0], 0.086, h, 0.089, j % 2 ? -0.73 : 0.5, 4);
      m.gem(ice, [0, 2.02 + h, 0], 0.038, 0.112, 0.038, 0.86);
    });
  });
  const wheel = pivot(hub, 'halo', 0, 0, 0.57);
  const lances = Array.from({ length: 8 }, (_, i) => {
    const bearing = pivot(wheel, 'bearing' + i);
    bearing.rotation.z = tau * i / 8;
    const lance = pivot(bearing, 'prism' + i, 0, 1.57);
    rig.carve(lance, m => {
      m.gem(iron, [0, 0.164, 0], 0.219, 0.626, 0.223, -0.52);
      m.gem(glass[i % 2 ? 2 : 0], [0, 0.564, 0], 0.16, 0.71, 0.169, 0.46, 5);
      for (const s of sides) m.cord(gold, [[0, -0.421, 0], [s * 0.192, 0.062, 0.037],
        [s * 0.145, 0.392, 0.096], [s * 0.083, 0.83, 0.032]], [0.012, 0.049, 0.037, 0.002], -0.86);
      m.ring(gilt, [0, 0.27, 0], 0.191, 0.208, 0.035, -0.82, 8, true);
      m.gem(ice, [0, 0.059, 0.212], 0.061, 0.184, 0.034, 0.64, 4);
    });
    if (i === 2 || i === 6) rig.trace(lance, [0, 0.34, 0], [0, 1.274, 0], [0.29, 1.13, 1.86]);
    return lance;
  });
  return (p, { coil, hit, follow, lag, sway, bloom, flare }) => {
    const { time, spin, kind, stagger } = p;
    const breath = Math.sin(2.07 * time), cross = kind === 'crossGrid';
    const aim = kind === 'beam' ? (p.focus ?? 0) * (1 - stagger) * Math.max(0, 1 - coil - hit) : 0;
    hub.rotation.set(0.11 * lag, -0.15 * coil + 0.23 * hit, 0.046 * breath - 0.13 * sway);
    eye.position.z = 0.27 - 0.19 * coil + 0.41 * hit + 0.19 * aim;
    eye.rotation.set(0.097 * breath + 0.21 * stagger, p.aim * 0.68 + 0.1 * Math.sin(time * 1.8), -0.13 * sway);
    pupil.scale.x = 0.94 + 0.14 * breath + 0.64 * coil - 0.51 * hit - 0.33 * aim;
    gates.forEach(({ wing, petals, chain, drop, s }) => {
      wing.position.x = s * (0.13 * bloom + 0.24 * hit - 0.105 * coil);
      wing.rotation.set(0.09 * lag, s * (0.12 + 0.35 * coil - 0.47 * hit),
        s * (0.029 * breath - 0.08 * coil + 0.06 * hit));
      petals.visible = bloom > 0;
      petals.scale.setScalar(Math.max(0.001, bloom) * (1 + 0.19 * follow));
      petals.rotation.y = 0.23 + 0.54 * lag + 0.21 * Math.sin(2.66 * time + s) + 0.29 * coil;
      chain.rotation.set(lag * 0.78, 0, 0.27 + 0.19 * breath + s * 0.56 * sway - 0.24 * hit);
      drop.rotation.set(lag - 0.25 * follow, time * 0.82, 0.26 * Math.sin(time * 2.07 - 0.91) + s * sway);
    });
    rings[0].rotation.set(0.63 + 0.48 * Math.sin(spin * 0.33), 0.39 * Math.sin(time), -spin * 0.63);
    rings[1].rotation.set(-0.43 + 0.29 * lag, 0.79 * Math.sin(time * 1.31) + 0.32 * coil, spin * 0.53);
    rose.rotation.z = -spin * 0.17 - time * 0.16;
    nova.visible = flare > 0;
    nova.scale.setScalar(Math.max(0.001, flare) * (1.07 + 0.14 * hit));
    nova.rotation.z = spin * 0.41;
    wheel.rotation.z = 0.21 * spin + 0.23 * time - 0.37 * coil + 0.76 * follow;
    lances.forEach((lance, i) => {
      const alternate = i % 2 ? 1 : -1;
      lance.position.y = 1.58 + 0.092 * Math.sin(time * 2.2 + i) + 0.11 * bloom
        - 0.43 * coil + (cross ? 0.52 : 0.19) * hit - 0.31 * aim;
      lance.position.z = 0.26 + 0.14 * alternate + 0.21 * coil + 0.53 * follow + 0.33 * aim;
      lance.rotation.set(0.14 + 0.18 * alternate + 0.19 * lag + 1.13 * coil +
        (cross ? -0.36 : 1.32) * hit + 1.13 * aim, 0, 0.13 * sway + 0.22 * alternate * follow);
    });
  };
}
