import { Carving, pivot, type Point, type Section, sides, tau } from './reliquarySculpt';
import type { Animate, WildBossView } from './wildBossView';

const ash = 0x171a27, basalt = 0x303141, granite = 0x515061, slate = 0x71697a;
const umber = 0x67361e, bronze = 0xa86a36, gold = 0xe0a34d, sun = 0xffdc88;
const fire = 0xff7626, ember = 0xffb237, noon = 0xffeda9;
const zero: Point = [0, 0, 0];

// Radii measured to the flat, leaving a level bed for relief work on all eight faces.
function drum(m: Carving, tint: number, profile: number[][], finish = 0, count = 8) {
  m.at(zero, [0, Math.PI / count, 0], () => {
    const f = 1 / Math.cos(Math.PI / count);
    m.loft(tint, profile.map(([h, r]): Section => [h, r * f, r * f]), count, finish);
  });
}

function rim(m: Carving, y: number, r: number, w: number, tint = gold, shine = -0.8) {
  m.moulding(tint, [[y - w, r * 0.94], [y - 0.54 * w, r], [y + w * 0.28, r], [y + w, 0.97 * r],
    [y + w * 0.74, r * 0.88], [y - w * 0.66, r * 0.88]], 8, shine);
}

function cipher(m: Carving, w: number, h: number, c: number, shine: number, style = 0) {
  const d = Math.min(w, h) * 0.152;
  if (style === 1) {
    for (const s of sides) m.cord(c, [[s * w, h, 0], [s * w, 0.34 * h, 0],
      [0, -0.12 * h, 0], [0, -h, 0]], [0.004, d, d, d], shine, 5);
    m.gem(c, [0, h * 0.56, 0], 0.294 * w, h * 0.42, d, shine, 4);
    return;
  }
  if (style === 2) {
    for (let i = -1; i <= 1; i++) m.gem(c, [i * w * 0.83, 0, 0],
      0.258 * w, (i ? 0.59 : 1) * h, d, shine, 4);
    return;
  }
  if (style === 3) {
    for (const s of sides) m.cord(c, [[-w, s * h * 0.75, 0], [0, s * h * 0.18, 0],
      [w, s * h * 0.75, 0]], [d * 0.7, d, d * 0.7], shine, 4);
    return;
  }
  for (const s of sides) {
    m.cord(c, [[0, h, 0], [s * w, 0.26 * h, 0], [0, -0.42 * h, 0]], d, shine, 4);
    m.cord(c, [[s * w, -0.33 * h, 0], [0, -h, 0]], [d, 0.003], shine, 4);
  }
  m.gem(c, [0, 0.25 * h, 0], 0.32 * w, 0.32 * h, d, shine, 4);
}

function seal(m: Carving) {
  m.ring(umber, zero, 0.48, 0.48, 0.097, -0.57, 24);
  m.ring(gold, [0, 0, 0.071], 0.48, 0.48, 0.046, -0.93, 32);
  m.ring(sun, [0, 0, 0.08], 0.287, 0.287, 0.019, -0.81, 20);
  for (let j = 0; j < 16; j++) m.at(zero, [0, 0, j * tau / 16], () => {
    m.gem(j % 2 ? bronze : gold, [0, 0.364, 0.092], 0.067, j % 2 ? 0.068 : 0.139, 0.058, -0.79, 4);
    m.gem(sun, [0, 0.487, 0.123], 0.02, 0.031, 0.024, -0.87);
  });
  m.at([0, 0, 0.104], [0, 0, 0], () => cipher(m, 0.167, 0.248, sun, -0.72));
}

const levels = [
  // height, half-height, apothem, stone
  [0.78, 0.407, 1.45, granite], [1.794, 0.344, 1.126, basalt], [2.694, 0.31, 0.949, granite],
  [3.99, 0.707, 1.204, basalt], [5.204, 0.282, 1.025, granite], [5.98, 0.268, 0.664, basalt],
];

function tier(m: Carving, index: number) {
  const [, h, w, color] = levels[index], temple = index === 3;
  drum(m, color, [[-h, w * 0.77], [-h * 0.86, w * 0.946], [-h * 0.74, w * 0.946],
    [-h * 0.61, w * 0.856], [h * 0.47, w * 0.856], [h * 0.67, w * 0.951],
    [h * 0.79, w], [h * 0.94, w], [h, w * 0.911]]);
  rim(m, -0.74 * h, w * 0.977, 0.044, ash, 0);
  rim(m, 0.728 * h, w * 0.986, 0.038, bronze);
  rim(m, 0.9 * h, w * 1.012, 0.031);
  rim(m, h + 0.005, w * 0.782, 0.024, ash, 0);
  rim(m, h + 0.026, w * 0.681, 0.039, bronze);
  if (!temple) rim(m, -0.922 * h, w * 0.849, 0.024, fire, 0.62);
  for (let j = 0; j < 8; j++) m.at(zero, [0, j * tau / 8, 0], () => {
    const z = w * 0.856;
    m.at([0, 0, z], [0, 0, 0], () => {
      const span = 0.307 * w;
      m.loft(ash, [[-h * 0.65, span, 0.026], [-h * 0.39, span, 0.063],
        [0.28 * h, 0.94 * span, 0.063], [h * 0.59, 0.72 * span, 0.038]], 6);
      if (temple && j % 2 === 0) {
        m.at([0, -0.026, 0.12], [0, 0, 0], () => seal(m));
      } else {
        m.at([0, -0.036, 0.083], [0, 0, 0], () =>
          cipher(m, 0.12 * w, 0.491 * h, temple ? gold : ember, temple ? -0.7 : 0.38,
            temple ? 1 : (index + j % 2) % 4));
        for (const s of sides) m.cord(bronze, [[s * span, -0.54 * h, 0.067],
          [s * span * 0.86, 0.21 * h, 0.074], [0, 0.574 * h, 0.082]], [0.031, 0.029, 0.017], -0.77);
      }
    });
    // Buttress on the arris, with a weathered stone foot and a metal spine.
    m.at([z * Math.tan(Math.PI / 8), 0, z], [0, Math.PI / 8, 0], () => {
      const r = temple ? 0.182 : 0.115;
      m.loft(j % 2 ? granite : slate, [[-h * 0.93, r, 0.111], [-h * 0.71, r * 1.13, 0.142, 0.039],
        [-h * 0.36, r, 0.097], [h * 0.32, r * 0.77, 0.104], [h * 0.69, r * 1.21, 0.119],
        [h * 0.89, r * 0.86, 0.082]], 6);
      m.cord(gold, [[0, -0.77 * h, 0.184], [0, -0.25 * h, 0.097],
        [0, 0.28 * h, 0.103], [0, 0.81 * h, 0.162]], [0.064, 0.041, 0.031, 0.067], -0.84);
      if (temple || !index) {
        m.cord(basalt, [[0, h * 0.46, 0.071], [0, h * 0.73, 0.243], [0, h * 1.26, 0.39]],
          [0.15, 0.139, 0.007], 0, 6);
        m.cord(gold, [[0, h * 0.56, 0.209], [0, h * 0.79, 0.376], [0, h * 1.26, 0.397]],
          [0.039, 0.041, 0.002], -0.7);
      }
    });
  });
}

function crown(m: Carving) {
  m.gem(fire, [0, 0.572, 0], 0.308, 0.72, 0.308, 0.71, 8);
  for (let j = 0; j < 8; j++) m.at(zero, [0, j * tau / 8, 0], () => {
    const y = j % 2 ? 0.78 : 1.09;
    m.loft(j % 2 ? bronze : granite, [[0.17, 0.143, 0.151, 0.48], [0.41, 0.201, 0.126, 0.412],
      [0.61, 0.124, 0.107, 0.381], [y, 0.006, 0.006, 0.53]], 6, -0.56);
    m.cord(sun, [[0, 0.221, 0.618], [0, 0.47, 0.513], [0, 0.62, 0.47],
      [0, y, 0.53]], [0.059, 0.046, 0.035, 0.005], -0.86);
    m.gem(noon, [0, 0.664, 0.251], 0.043, 0.44, 0.054, 0.67);
  });
}

function mantle(m: Carving) {
  drum(m, granite, [[-0.509, 0.386], [-0.39, 0.53], [-0.158, 0.65], [0.229, 0.714],
    [0.38, 0.781], [0.501, 0.697], [0.571, 0.492]]);
  rim(m, 0.336, 0.784, 0.061);
  rim(m, -0.281, 0.629, 0.037, bronze);
  for (let i = 0; i < 8; i++) m.at(zero, [0, i * tau / 8, 0], () => {
    m.loft(ash, [[-0.49, 0.024, 0.041, 0.573], [-0.176, 0.228, 0.084, 0.633],
      [0.211, 0.241, 0.073, 0.715], [0.27, 0.192, 0.071, 0.727]]);
    m.at([0, -0.03, 0.788], [-0.16, 0, 0], () => cipher(m, 0.138, 0.241, gold, -0.72, 1 + i % 2));
    m.loft(basalt, [[0.461, 0.199, 0.221, 0.431], [0.649, 0.169, 0.142, 0.529],
      [0.91, 0.108, 0.101, 0.62], [1.321, 0.005, 0.005, 0.82]], 6);
    m.cord(bronze, [[0, 0.514, 0.68], [0, 0.672, 0.68], [0, 0.931, 0.703],
      [0, 1.321, 0.82]], [0.043, 0.058, 0.034, 0.003], -0.76);
  });
  rim(m, 0.581, 0.428, 0.054, bronze);
  m.gem(ember, [0, 0.532, 0], 0.31, 0.414, 0.31, 0.38, 8);
}

function pillar(m: Carving) {
  drum(m, basalt, [[-1.58, 0.267], [-1.463, 0.375], [-1.221, 0.421], [-0.831, 0.36],
    [-0.602, 0.425], [-0.477, 0.395], [-0.32, 0.281]]);
  rim(m, -0.659, 0.453, 0.064);
  rim(m, -1.365, 0.431, 0.063);
  for (let i = 0; i < 8; i++) m.at(zero, [0, i * tau / 8, 0], () => {
    m.cord(i % 2 ? bronze : slate, [[0, -1.351, 0.408], [0, -1.123, 0.404],
      [0, -0.832, 0.364], [0, -0.673, 0.413]], [0.081, 0.068, 0.062, 0.082], -0.62);
  });
  m.gem(ember, [0, -1.614, 0], 0.34, 0.426, 0.34, 0.65, 8);
}

function tablet(m: Carving) {
  drum(m, granite, [[-1.373, 0.527], [-1.342, 0.56], [-1.131, 0.589], [-0.922, 0.53],
    [-0.43, 0.58], [-0.286, 0.636], [-0.153, 0.578], [-0.113, 0.386]]);
  rim(m, -0.288, 0.654, 0.064);
  rim(m, -1.29, 0.6, 0.055, bronze);
  rim(m, -1.377, 0.572, 0.037, ember, 0.69);
  for (let i = 0; i < 4; i++) m.at(zero, [0, i * tau / 4, 0], () => {
    m.loft(ash, [[-1.264, 0.211, 0.084, 0.558], [-1.11, 0.31, 0.09, 0.589],
      [-0.793, 0.321, 0.126, 0.578], [-0.454, 0.289, 0.112, 0.599], [-0.246, 0.22, 0.074, 0.604]], 6);
    m.at([0, -0.797, 0.72], [0, 0, 0], () => cipher(m, 0.192, 0.39, ember, 0.62));
    for (const s of sides) m.cord(gold, [[0, -1.365, 0.571], [s * 0.273, -1.124, 0.643],
      [s * 0.298, -0.57, 0.632], [s * 0.197, -0.305, 0.632]], [0.028, 0.036, 0.043, 0.017], -0.86);
  });
  // Recess the seal inside a hollow lip. Even the high points stay within the tablet.
  m.moulding(ash, [[-1.44, 0.461], [-1.391, 0.551], [-1.334, 0.507],
    [-1.36, 0.31], [-1.422, 0.339]], 8, -0.35);
  m.ring(gold, [0, -1.421, 0], 0.389, 0.389, 0.019, -0.68, 16, true);
  m.ring(fire, [0, -1.391, 0], 0.272, 0.272, 0.018, 0.52, 16, true);
  m.at([0, -1.392, 0], [Math.PI / 2, 0, 0], () => cipher(m, 0.157, 0.241, noon, 0.74));
}

function calendar(m: Carving) {
  for (const r of [2.214, 2.55]) {
    m.ring(bronze, zero, r, r, 0.074, -0.66, 64);
    m.ring(sun, [0, 0, 0.061], r, r, 0.021, -0.86, 64);
  }
  for (let i = 0; i < 48; i++) m.at(zero, [0, 0, i * tau / 48], () => {
    if (i % 4) {
      m.cord(gold, [[0, 2.22, 0], [0, i % 2 ? 2.346 : 2.476, 0]], 0.023, -0.69);
      return;
    }
    m.gem(ash, [0, 2.431, 0], 0.247, 0.45, 0.15, -0.55, 4);
    m.gem(gold, [0, 2.431, 0.126], 0.163, 0.318, 0.077, -0.86, 4);
    m.gem(fire, [0, 2.431, 0.197], 0.083, 0.183, 0.043, 0.68, 4);
  });
}

function menhir(m: Carving) {
  m.loft(basalt, [[-0.621, 0.03, 0.061], [-0.41, 0.187, 0.118], [-0.276, 0.198, 0.14],
    [0.297, 0.194, 0.128], [0.42, 0.167, 0.114], [0.659, 0.03, 0.052]], 6);
  for (const s of sides) {
    m.at([0, 0, s * 0.136], [0, 0, 0], () => cipher(m, 0.109, 0.234, sun, 0.45, 3));
    m.gem(gold, [0, s * 0.413, 0], 0.207, 0.127, 0.161, -0.81);
    m.gem(ember, [0, s * 0.6, 0], 0.072, 0.18, 0.064, 0.52);
  }
}

export function buildSovereign(rig: WildBossView): Animate {
  const plinth = pivot(rig.root, 'plinth', 0, 0.78);
  const axis = pivot(plinth, 'axis', 0, 1.914);
  const vault = pivot(axis, 'vault', 0, 1.296);
  rig.carve(axis, m => {
    drum(m, fire, [[-2.49, 0.231], [-2.206, 0.51], [-1.105, 0.419], [0, 0.48],
      [1.37, 0.564], [2.39, 0.451], [3.28, 0.367]], 0.61);
    for (let j = 0; j < 8; j++) m.at(zero, [0, j * tau / 8, 0], () => {
      m.cord(j % 2 ? noon : ash, [[0, -2.244, 0.52], [0, -1.428, 0.524], [0, 0.473, 0.559],
        [0, 2.941, 0.479]], j % 2 ? 0.04 : 0.114, j % 2 ? 0.63 : 0, 6);
    });
  });
  const tiers = levels.map(([height], i) => {
    const parent = i === 0 ? plinth : i < 3 ? axis : vault;
    const y = height - levels[i === 0 ? 0 : i < 3 ? 2 : 3][0];
    const part = pivot(parent, 's' + (i + 1), 0, y);
    rig.carve(part, m => {
      tier(m, i);
      if (i === 5) crown(m);
    });
    return { part, y };
  });
  const sunDial = pivot(vault, 'astrolabe', 0, 0.048, -1.245);
  rig.carve(sunDial, calendar);
  const meridian = pivot(axis, 'meridian', 0, 0.012);
  rig.carve(meridian, m => {
    m.ring(gold, zero, 1.889, 1.889, 0.045, -0.69, 48, true);
    m.ring(fire, zero, 1.963, 1.963, 0.014, 0.57, 48, true);
    for (let i = 0; i < 16; i++) m.at(zero, [0, i * tau / 16, 0], () =>
      m.gem(i % 2 ? gold : ember, [0, 0, 1.89], 0.06, 0.146, 0.06, i % 2 ? -0.82 : 0.42, 4));
  });
  const rays = pivot(sunDial, 'corona', 0, 0, -0.254);
  rig.carve(rays, m => {
    for (let j = 0; j < 24; j++) m.at(zero, [0, 0, tau * j / 24], () => {
      const h = j % 2 ? 0.34 : 0.689;
      m.gem(bronze, [0, 2.711, 0], 0.151, h, 0.168, -0.72, 4);
      m.gem(ember, [0, 2.794, 0.104], 0.054, h, 0.067, 0.49, 4);
    });
  });
  const stones = Array.from({ length: 8 }, (_, i) => {
    const part = pivot(axis, 'menhir' + i);
    rig.carve(part, menhir);
    return part;
  });
  // Chipped fragments ride the lower eddy in two counter-rotating bands.
  const debris = sides.map(s => {
    const band = pivot(plinth, 'rubble' + s);
    rig.carve(band, m => {
      for (let i = 0; i < 17; i++) {
        const r = 1.28 + m.random() * 0.82, a = i * tau / 17, w = 0.03 + m.random() * 0.086;
        m.at([r * Math.cos(a), 0.34 * Math.sin(a * 4) + m.random() * 0.12, r * Math.sin(a)],
          [a, a * 0.62, m.random()], () => {
            if (i % 3) m.loft(i % 2 ? granite : basalt, [[-w, 0.4 * w, 0.27 * w], [0, w, w],
              [w * 1.3, 0.71 * w, 0.39 * w, 0, 0.34 * w]], 5);
            else m.gem(ember, zero, w * 0.39, w, w * 0.39, 0.63);
          });
      }
    });
    return { band, s };
  });
  const arms = sides.map(s => {
    const side = s < 0 ? 'L' : 'R';
    const shoulder = pivot(vault, 'shoulder' + side, s * 2.57, 0.387);
    const guard = pivot(shoulder, 'pauldron' + side);
    rig.carve(guard, mantle);
    const arm = pivot(shoulder, 'upperArm' + side);
    rig.carve(arm, pillar);
    const elbow = pivot(arm, 'elbow' + side, 0, -1.614);
    const fore = pivot(elbow, 'forearm' + side);
    rig.carve(fore, tablet);
    rig.trace(fore, [0, -0.347, 0.678], [0, -1.44, 0], [1.98, 0.75, 0.09]);
    const fan = pivot(guard, 'crest' + side, 0, 0.46);
    rig.carve(fan, m => {
      for (let i = -1; i <= 1; i++) m.at([s * 0.43, 0, i * 0.281], [i * 0.28, 0, -s * 0.63], () => {
        m.gem(ash, [0, 0.494, 0], 0.181, i ? 0.861 : 1.224, 0.185, -0.56, 5);
        m.gem(ember, [s * 0.119, 0.619, 0], 0.074, i ? 0.564 : 0.98, 0.071, 0.52);
        m.ring(gold, [0, 0.693, 0], 0.173, 0.174, 0.033, -0.83, 8, true);
      });
    });
    return { s, shoulder, guard, arm, elbow, fore, fan };
  });

  return (p, { coil, hit, follow, lag, sway, bloom, flare }) => {
    const { time, kind, spin, stagger } = p;
    const slam = kind === 'slam', orbit = kind === 'solarOrbital', beam = kind === 'beam';
    const drive = (kind === 'charge' ? p.open : beam ? p.focus ?? 0 : 0)
      * (1 - stagger) * Math.max(0, 1 - coil - hit);
    const pulse = Math.sin(time * 1.93);
    plinth.rotation.set(0.035 * pulse, 0.18 * coil - 0.19 * hit, 0.053 * sway);
    axis.rotation.set(-0.082 * coil + 0.047 * hit, -0.24 * coil + 0.238 * hit, 0.043 * pulse);
    vault.rotation.set(-0.076 * coil + 0.067 * hit + 0.106 * stagger, -0.17 * coil + 0.16 * follow + 0.31 * p.aim, -0.16 * sway);
    tiers.forEach(({ part, y }, i) => {
      const alt = i % 2 ? 1 : -1;
      part.rotation.y = 0.071 * Math.sin(time * 1.46 + i) + (i === 3 ? 0 : alt * (0.093 * spin + 0.23 * coil - 0.394 * hit));
      part.position.y = y + 0.037 * Math.sin(2.21 * time + i) + (i - 2.5) * (0.058 * bloom + 0.066 * flare + 0.124 * hit - 0.033 * coil);
    });
    sunDial.rotation.set(0.123 * lag, 0.18 * sway, 0.184 * spin + 0.117 * time);
    meridian.rotation.set(0.201 + 0.21 * lag, -0.388 * spin, 0.22 * pulse + 0.27 * sway, 'ZXY');
    rays.visible = flare > 0;
    rays.scale.setScalar(Math.max(0.001, flare) * (1 + 0.15 * hit));
    rays.rotation.z = -0.31 * spin;
    debris.forEach(({ band, s }) => {
      band.position.y = -0.197 + 0.144 * s * pulse + 0.211 * coil;
      band.rotation.set(0.041 * s * pulse, s * (spin * 0.28 + time * 0.49), lag * 0.21);
      band.scale.setScalar(1 + 0.27 * follow);
    });
    stones.forEach((stone, i) => {
      const a = i * tau / 8 + spin * 0.251 + 0.19 * time;
      const r = 2.173 + 0.26 * bloom + (orbit ? 1.17 : 0.59) * hit - 0.417 * coil;
      stone.position.set(r * Math.sin(a), -1.57 + 0.24 * Math.sin(a * 3 + time) +
        (orbit ? 1.76 : 0.49) * coil + 0.82 * hit, r * Math.cos(a));
      stone.rotation.set(-0.18 + 0.39 * lag + 0.21 * follow, a, 0.179 * Math.sin(time + i) - 0.31 * sway, 'YXZ');
      stone.scale.setScalar(0.74 + 0.24 * bloom);
    });
    arms.forEach(({ s, shoulder, guard, arm, elbow, fore, fan }) => {
      const lead = s > 0 ? 1 : 0.76;
      const wave = Math.sin(time * 2.21 + s * 0.82);
      shoulder.position.set(s * (2.57 + 0.147 * pulse + 0.31 * coil), 0.387 + 0.087 * wave +
        0.33 * coil - (slam ? 0.94 : 0.09) * hit, 0.111 * s + 0.3 * hit);
      shoulder.rotation.y = -s * (0.123 + 0.32 * coil - 0.18 * hit);
      guard.position.z = -0.36 * coil;
      guard.rotation.set(0.13 * lag - 0.67 * coil, -0.186 * s * follow, -s * (0.14 + 0.296 * coil + 0.083 * wave));
      arm.rotation.set(-0.06 + 0.068 * wave - (slam ? 1.52 : 1.21 * lead) * coil
        - (slam ? 0.481 : orbit ? 0.22 : 1.08 * lead) * hit - 0.671 * drive + 0.14 * stagger,
        -s * (0.076 + 0.22 * coil), s * (0.077 + 0.21 * coil + (orbit ? 1.127 : 0.113) * hit));
      elbow.rotation.x = -0.53 - 0.14 * s - 0.086 * pulse - 0.23 * coil + 0.246 * follow;
      fore.rotation.set(-0.072 * lag, s * (0.14 * pulse - 0.36 * follow), -s * (0.197 + 0.21 * coil - 0.16 * hit));
      fan.visible = bloom > 0;
      fan.scale.setScalar(Math.max(0.001, bloom));
      fan.rotation.set(-0.17 * lag, 0.063 * wave, s * (0.247 * lag + 0.182 * follow));
    });
  };
}
