import * as THREE from 'three';
import { Carving, pivot, type Point, sides, tau } from './reliquarySculpt';
import type { Animate, WildBossView } from './wildBossView';

const coal = 0x201520, basalt = 0x42292a, rust = 0x83432a, bronze = 0xc37a36;
const gold = 0xffc667, bone = 0xffedc1, ash = 0xb88a63, lava = 0xff3909, fire = 0xff921c;
const halfPi = Math.PI / 2;

// The rear lip of each shell overlaps the next vertebra even on tight bends.
function scute(m: Carving) {
  m.at([0, 0, 0], [halfPi, 0, 0], () => {
    m.loft(coal, [[-0.91, 0.49, 0.48], [-0.64, 0.73, 0.68], [-0.17, 0.84, 0.8],
      [0.36, 0.86, 0.8], [0.73, 0.68, 0.65], [0.98, 0.47, 0.42]], 12);
    m.loft(rust, [[-0.62, 0.97, 0.91], [-0.53, 1.02, 0.94], [-0.34, 1, 0.92],
      [0.13, 0.93, 0.88], [0.39, 0.8, 0.75], [0.51, 0.68, 0.65]], 12, -0.42, 0.05,
      (p, a) => { p.y -= 0.21 * Math.cos(3 * a); });
  });
  for (const s of sides) {
    const ridge: Point[] = [[0, 0.94, -0.29], [s * 0.5, 0.81, -0.48], [s * 0.85, 0.51, -0.8],
      [s, 0, -0.48], [s * 0.84, -0.45, -0.32], [s * 0.51, -0.72, -0.6]];
    m.cord(bronze, ridge, [0.106, 0.113, 0.14, 0.076, 0.067, 0.015], -0.68);
    m.cord(lava, ridge.map(([x, y, z]) => [x * 0.98, y, z + 0.23]), [0.007, 0.043, 0.062, 0.052, 0.032, 0.003], 0.71);
    m.cord(ash, [[s * 0.69, 0.26, -0.06], [s * 0.92, 0.39, -0.35],
      [s * 1.17, 0.5, -0.86], [s * 1.21, 0.49, -1.33]], [0.21, 0.165, 0.092, 0.002], -0.28);
  }
  m.cord(bronze, [[0, 0.71, 0.28], [0, 0.96, -0.08], [0, 1.12, -0.49],
    [0, 1.29, -1.15]], [0.22, 0.26, 0.152, 0.004], -0.61);
  m.cord(gold, [[0, 0.99, 0.16], [0, 1.22, -0.19], [0, 1.29, -1.15]], [0.023, 0.063, 0.002], -0.35);
}

// The simulation supplies world-space knots. Cancel the head's transform once
// so that the body follows those hit volumes through a breach or a tight turn.
export class MawSpine {
  private readonly mount: THREE.Group;
  private readonly links: THREE.Group[] = [];
  phase = 0;

  constructor(view: WildBossView, count: number) {
    this.mount = pivot(view.root, 'spine');
    this.mount.matrixAutoUpdate = false;
    const first = pivot(this.mount, 'vertebra0');
    const shell = view.carve(first, scute);
    for (let i = 0; i < count; i++) {
      const link = i ? pivot(this.mount, 'vertebra' + i) : first;
      link.matrixAutoUpdate = false;
      if (i) link.add(shell.clone(false));
      this.links.push(link);
    }
    view.carve(this.links[count - 1], m => {
      for (const s of sides) {
        m.cord(bone, [[s * 0.48, 0, 0], [s * 1.01, 0.16, -0.82], [s * 1.24, 0.27, -1.63],
          [s * 0.86, 0.35, -2.48]], [0.37, 0.32, 0.19, 0.006], -0.48);
      }
      m.cord(gold, [[0, 0, 0], [0, 0.16, -1], [0, 0.31, -2.33], [0, 0.61, -3.42]],
        [0.68, 0.54, 0.28, 0.002], -0.55, 8);
    });
  }

  begin(dt: number, rate: number) {
    this.phase += dt * rate;
    this.mount.matrix.copy(this.mount.parent!.matrix).invert();
    this.mount.matrixWorldNeedsUpdate = true;
    for (const link of this.links) link.visible = false;
  }

  place(i: number, world: THREE.Matrix4) {
    const link = this.links[i];
    link.visible = true;
    link.matrix.copy(world);
    link.matrixWorldNeedsUpdate = true;
  }
}

function skull(m: Carving) {
  m.at([0, 0, 0], [halfPi, 0, 0], () => {
    m.loft(basalt, [[-1.45, 0.64, 0.62], [-1.05, 1.06, 0.96], [-0.68, 1.21, 1.04],
      [-0.26, 1.25, 1.09], [0.18, 1.14, 1], [0.42, 0.93, 0.84]], 16, -0.28);
    m.moulding(coal, [[0.27, 0.96], [0.52, 1.02], [0.64, 0.87], [0.57, 0.76], [0.31, 0.64]], 16, -0.48);
  });
  for (const s of sides) {
    for (let j = 0; j < 3; j++) {
      const z = 0.15 - j * 0.43;
      m.cord(j === 0 ? gold : bronze, [[0, 0.98, z], [s * 0.62, 1.01, z - 0.15],
        [s * 1.09, 0.67, z - 0.31], [s * 1.31, 0.22, z - 0.58],
        [s * 1.36, -0.37, z - 0.95]], [0.12, 0.225, 0.217, 0.125, 0.002], -0.63, 8);
      const x = 0.65 + j * 0.245, y = 0.79 - j * 0.127;
      m.at([s * x, y, 0.49 - j * 0.19], [0, s * (0.29 + 0.32 * j), s * 0.31], () => {
        m.gem(coal, [0, 0, 0], 0.285, 0.18, 0.18, -0.52, 8);
        m.gem(lava, [0, 0, 0.124], 0.217, 0.103, 0.083, 0.97, 8);
        m.gem(0xffdf76, [0, 0.01, 0.188], 0.137, 0.048, 0.029, 1.1);
        m.gem(coal, [0, 0, 0.213], 0.019, 0.076, 0.019);
      });
    }
    m.cord(bone, [[s * 0.61, 0.76, -0.03], [s * 0.95, 1.13, -0.34], [s * 1.27, 1.38, -0.85],
      [s * 1.39, 1.57, -1.42], [s * 1.3, 1.73, -1.87], [s * 1.09, 1.98, -2.21]],
      [0.32, 0.282, 0.199, 0.131, 0.071, 0.003], -0.3, 9);
    m.cord(rust, [[s * 0.56, 0.69, 0.21], [s * 0.93, 1.07, -0.29], [s * 1.06, 1.21, -0.45]],
      [0.23, 0.34, 0.296], -0.49, 9);
    m.cord(gold, [[s * 0.98, 1.14, -0.38], [s * 1.06, 1.21, -0.45]], [0.329, 0.307], -0.66, 9);
    // Interlocking cheek shields run down into the plough under the chin.
    for (let j = 0; j < 3; j++) {
      const z = 0.41 - j * 0.42;
      const plate: Point[] = [[0, -0.87, z], [s * 0.61, -0.85, z - 0.12],
        [s * 1.04, -0.56, z - 0.25], [s * 1.23, -0.23, z - 0.46], [s * 1.46, -0.11, z - 0.97]];
      m.cord(j ? rust : bronze, plate, [0.142, 0.209, 0.208, 0.158, 0.004], -0.57, 8);
      m.cord(j ? lava : gold, plate.map(([x, y, d]) => [x * 1.115, y * 1.143, d + 0.109]),
        [0.005, 0.041, 0.056, 0.041, 0.002], j ? 0.89 : -0.55);
    }
    m.cord(bone, [[s * 0.71, -0.54, 0.07], [s * 0.99, -0.67, 0.31],
      [s * 1.23, -0.63, 0.65], [s * 1.41, -0.46, 0.96], [s * 1.43, -0.26, 1.12]],
      [0.183, 0.179, 0.117, 0.061, 0.003], -0.26, 8);
  }
  m.ring(lava, [0, 0, 0.578], 0.733, 0.733, 0.057, 0.97, 20);
  m.gem(coal, [0, 0, 0.427], 0.76, 0.76, 0.108, 0, 12);
}

// Each quadrant has its own hinge and a second, curling terminal hook.
const fang: Point = [0, -0.55, 0.62];
function jaw(m: Carving) {
  m.at([0, 0, 0], [halfPi, 0, 0], () => {
    m.loft(rust, [[-0.34, 0.37, 0.21], [-0.12, 0.58, 0.29], [0.17, 0.64, 0.275],
      [0.52, 0.53, 0.23, 0.044], [0.82, 0.32, 0.164, 0.11], [0.96, 0.18, 0.108, 0.15]], 8, -0.47);
  });
  for (const s of sides) {
    m.cord(bronze, [[s * 0.52, 0.034, -0.26], [s * 0.58, 0.111, 0.17],
      [s * 0.37, 0.122, 0.59], [0, 0.051, 1.01]], [0.094, 0.134, 0.102, 0.008], -0.67);
    for (let j = 0; j < 4; j++) {
      const z = 0.007 + j * 0.203, x = s * (0.47 - j * 0.065);
      m.cord(j % 2 ? bone : ash, [[x, -0.056, z], [x * 0.93, -0.27, z + 0.071],
        [x * 0.74, -0.36 - 0.069 * (j % 2), z + 0.06]], [0.094, 0.054, 0.003], -0.28);
    }
  }
  m.cord(gold, [[0, 0.35, -0.48], [0, 0.32, 0.01], [0, 0.18, 0.56], [0, 0.028, 0.98]],
    [0.005, 0.189, 0.134, 0.003], -0.61, 8);
  m.cord(lava, [[0, 0.497, -0.029], [0, 0.361, 0.39], [0, 0.159, 0.66]], [0.007, 0.049, 0.003], 0.97);
}

export function buildMaw(view: WildBossView): Animate {
  const neck = pivot(view.root, 'neck', 0, 1.18, -0.71);
  const head = pivot(neck, 'head', 0, 0, 0.71);
  view.carve(head, skull);
  const throat = pivot(head, 'gullet', 0, 0, 0.56);
  view.carve(throat, m => {
    m.ring(fire, [0, 0, 0.01], 0.34, 0.34, 0.036, 1.17, 16);
    m.ring(lava, [0, 0, 0.02], 0.23, 0.23, 0.093, 0.87, 14);
    m.ring(fire, [0, 0, 0.022], 0.136, 0.136, 0.026, 1.1, 12);
    for (let i = 0; i < 20; i++) m.at([0, 0, 0], [0, 0, i * tau / 20], () =>
      m.cord(i % 2 ? ash : bone, [[0, 0.73, -0.03], [0.036, 0.61, 0.19], [0.103, 0.41, 0.23]],
        [0.086, 0.071, 0.004], -0.29));
  });
  const vents = pivot(head, 'fissures');
  view.carve(vents, m => {
    for (const s of sides) for (let i = 0; i < 3; i++) {
      const z = -0.12 - i * 0.423;
      m.cord(fire, [[s * 0.21, 1.11, z], [s * 0.73, 1.07, z - 0.14],
        [s * 1.18, 0.71, z - 0.31], [s * 1.36, 0.28, z - 0.52]], [0.012, 0.079, 0.084, 0.014], 1.06);
    }
  });
  const jaws = Array.from({ length: 4 }, (_, i) => {
    const socket = pivot(head, 'socket' + i);
    socket.rotation.z = halfPi * i;
    const hinge = pivot(socket, 'jaw' + i, 0, 0.868, 0.52);
    view.carve(hinge, jaw);
    const hook = pivot(hinge, 'fang' + i, 0, -0.111, 0.78);
    view.carve(hook, m => m.cord(bone, [[0, 0, -0.17], [0, 0, 0.09], [0, -0.071, 0.348],
      [0, -0.257, 0.546], fang], [0.113, 0.182, 0.151, 0.092, 0.003], -0.34, 8));
    if (i % 2) view.trace(hook, [0, -0.071, 0.348], fang, [2.2, 0.39, 0.026]);
    return { hinge, hook };
  });
  return (p, { coil, hit, follow, bloom, sway, lag }) => {
    const breath = Math.sin(p.time * 2.6), vortex = p.kind === 'vortex';
    const cast = vortex || p.kind === 'volley';
    const gape = (1 - p.stagger) * Math.max(0, coil * (vortex ? 1.14 : 0.91), p.open * (cast ? 0.84 : 0.34));
    neck.position.y = 1.474 + 0.042 * breath + 0.205 * coil + 0.331 * hit + 0.395 * p.stagger;
    neck.rotation.set(-0.148 * coil + 0.042 * hit + 0.037 * p.stagger, 0.136 * p.turn - 0.21 * coil + 0.22 * hit, -sway * 0.42);
    head.position.z = 0.71 - 0.19 * coil + 0.39 * hit;
    head.rotation.set(-0.053 * coil + 0.049 * follow, 0.23 * p.aim + 0.082 * breath - 0.077 * follow,
      0.08 * breath + 0.144 * coil - 0.127 * follow + (vortex ? 0.101 * gape : 0));
    throat.rotation.z = -p.spin * 0.74;
    throat.scale.setScalar(0.81 + 0.17 * gape + 0.048 * bloom + 0.021 * breath);
    vents.visible = bloom > 0;
    vents.scale.setScalar(0.84 + 0.22 * bloom);
    jaws.forEach(({ hinge, hook }, i) => {
      const spread = i === 2 ? 0.42 : i === 0 ? 0.83 : 0.97;
      hinge.rotation.x = 0.054 + 0.034 * Math.sin(p.time * 3 + i) - spread * gape
        + (cast ? (i === 2 ? -0.135 : -0.51) : 0.127) * hit - 0.072 * bloom - 0.04 * p.stagger;
      hook.rotation.x = -0.36 - 0.32 * gape + 0.31 * follow - 0.19 * lag + 0.035 * Math.cos(p.time * 3 + i);
    });
  };
}
