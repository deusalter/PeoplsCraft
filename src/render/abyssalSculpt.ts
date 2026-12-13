import { Carving, pivot, type Point, sides } from './reliquarySculpt';
import type { Animate, WildBossView } from './wildBossView';

const ink = 0x110f21, shell = 0x292036, slate = 0x523a68, muscle = 0x5f2467;
const ivory = 0xf5dbb1, bone = 0xb19991, hot = 0xff235e, violet = 0xbe46ff;

function segment(m: Carving, l: number, r: number, spines: boolean) {
  m.loft(muscle, [[-0.18, r * 0.57, r * 0.51], [0, r * 0.796, r * 0.717],
    [0.241 * l, r * 0.68, r * 0.697], [0.6 * l, r * 0.71, r * 0.68],
    [0.81 * l, r * 0.59, r * 0.57], [l + 0.112, r * 0.58, r * 0.54]]);
  m.loft(shell, [[0.04, r * 0.718, r * 0.69], [l * 0.16, r, r],
    [l * 0.38, r * 1.06, r * 0.985], [l * 0.576, r * 1.02, r * 0.938],
    [l * 0.817, r * 0.749, r * 0.781], [l * 0.921, r * 0.619, r * 0.552]], 8, -0.57);
  m.ring(slate, [0, 0.23 * l, 0], r, r, 0.061, -0.62, 8, true);
  m.ring(violet, [0, 0.874 * l, 0], r * 0.692, r * 0.684, 0.026, 0.528, 8, true);
  for (const s of sides) {
    m.cord(slate, [[0, 0.088 * l, r * 0.775], [s * r * 0.73, l * 0.327, r * 0.762],
      [s * r, 0.664 * l, 0], [s * r * 0.71, l * 0.893, -0.224]], [0.046, 0.098, 0.084, 0.003], -0.68);
    if (spines) m.cord(bone, [[s * r * 0.481, 0.221 * l, -r * 0.621], [s * r * 0.712, 0.485 * l, -r],
      [s * r * 0.816, l * 0.854, -r - 0.34]], [0.167, 0.121, 0.004], -0.38);
  }
}

function carapace(m: Carving) {
  m.at([0, 0, 0], [Math.PI / 2, 0, 0], () => {
    m.loft(ink, [[-2.37, 0.423, 0.374], [-2.151, 0.894, 0.674], [-1.574, 1.296, 0.814],
      [-0.786, 1.435, 0.921], [0.312, 1.456, 1.011], [1.052, 1.248, 0.867], [1.69, 0.826, 0.634]], 12);
  });
  for (let j = 0; j < 6; j++) {
    const z = 1.336 - j * 0.596, w = 1.485 - (j - 2) ** 2 * 0.048, y = 1.118 - (j - 2) ** 2 * 0.037;
    m.at([0, 0, z], [Math.PI / 2, 0, 0], () =>
      m.loft(j % 2 ? shell : slate, [[-0.671, w * 0.731, y * 0.747], [-0.471, w * 0.931, y * 0.981],
        [-0.236, w, y], [0.035, w * 0.981, y * 0.935], [0.304, w * 0.835, y * 0.729]], 10, -0.59));
    m.cord(bone, [[0, y * 0.77, z], [0, y + 0.066, z - 0.157], [0, y + 0.41, z - 0.702]],
      [0.227, 0.171, 0.004], -0.37);
    for (const s of sides) {
      const rib: Point[] = [[0, y * 0.99, z - 0.126], [s * w * 0.567, y * 0.892, z - 0.245],
        [s * w * 0.887, y * 0.491, z - 0.19], [s * w, -0.063, z], [s * w * 0.809, -y * 0.602, z + 0.197]];
      m.cord(bone, rib, [0.041, 0.139, 0.124, 0.11, 0.009], -0.37);
      m.cord(hot, rib.map(([x, h, d]) => [x, h, d + 0.168]), [0.019, 0.049, 0.051, 0.042, 0.003], 0.61);
    }
  }
}

function skull(m: Carving) {
  m.loft(ink, [[-0.831, 0.412, 0.384, 0.186], [-0.612, 0.831, 0.611, 0.173],
    [-0.196, 1.043, 0.824], [0.264, 1.094, 0.857], [0.652, 0.826, 0.684, -0.144],
    [0.849, 0.435, 0.354, -0.312]], 10, -0.37);
  for (const s of sides) {
    for (let j = 0; j < 3; j++) {
      const x = s * (0.306 + 0.248 * j), y = 0.119 + 0.139 * j, z = 0.8 - 0.076 * j - j * j * 0.042;
      m.at([x, y, z], [0, s * (0.285 + j * 0.221), s * 0.421], () => {
        m.gem(shell, [0, 0, 0], 0.262, 0.162, 0.129, -0.478, 8);
        m.gem(hot, [0, 0, 0.107], 0.201 - j * 0.029, 0.079, 0.063, 1.07, 8);
        m.gem(0xffce9a, [0, 0, 0.164], 0.023, 0.072, 0.019, 1.02, 4);
      });
    }
    m.cord(slate, [[0, 0.215, 0.816], [s * 0.481, 0.481, 0.65], [s * 0.777, 0.584, 0.394],
      [s * 1.091, 0.74, -0.142]], [0.102, 0.196, 0.176, 0.006], -0.72);
    m.cord(ivory, [[s * 0.68, 0.363, 0.123], [s * 1.092, 0.64, -0.084],
      [s * 1.36, 0.912, -0.432], [s * 1.491, 1.241, -0.894], [s * 1.384, 1.498, -1.23]],
      [0.301, 0.263, 0.196, 0.124, 0.003], -0.33, 8);
    for (let i = 0; i < 4; i++) m.cord(i === 3 ? ivory : bone, [[s * (0.082 + i * 0.152), -0.219, 0.791],
      [s * (0.087 + i * 0.148), -0.406, 0.974], [s * (0.068 + i * 0.144), -0.63 - (i === 3 ? 0.31 : 0.083 * (i % 2)), 0.932]],
      [0.078, 0.058, 0.003]);
    m.cord(slate, [[s * 0.021, 0.612, 0.543], [s * 0.451, 0.763, 0.124],
      [s * 0.547, 0.927, -0.464], [s * 0.56, 1.208, -0.966]], [0.121, 0.196, 0.158, 0.003], -0.67);
  }
  m.gem(slate, [0, 0.266, 0.758], 0.189, 0.637, 0.176, -0.72, 5);
  m.gem(violet, [0, 0.339, 0.909], 0.059, 0.271, 0.049, 0.86, 4);
}

const clawTip: Point = [-0.421, 2.171, 0];
function claw(m: Carving) {
  m.loft(shell, [[-0.219, 0.261, 0.294], [0.081, 0.489, 0.395], [0.471, 0.606, 0.473],
    [0.861, 0.592, 0.453, 0, 0.127], [1.167, 0.351, 0.308, 0, 0.321],
    [1.538, 0.126, 0.199, 0, 0.487]], 10, -0.61);
  for (const s of sides) {
    m.cord(slate, [[-0.318, 0.061, 0], [0.096, 0.376, s * 0.469], [0.32, 0.869, s * 0.47],
      [0.479, 1.558, s * 0.163]], [0.135, 0.176, 0.131, 0.018], -0.74);
    m.cord(hot, [[-0.381, 0.257, s * 0.295], [-0.233, 0.563, s * 0.457],
      [0.166, 1.04, s * 0.399]], [0.031, 0.067, 0.003], 0.824);
  }
  m.cord(ivory, [[0.368, 1.036, 0], [0.49, 1.388, 0], [0.429, 1.702, 0],
    [0.186, 1.972, 0], clawTip], [0.281, 0.247, 0.183, 0.109, 0.005], -0.39, 8);
  for (let i = 0; i < 4; i++) m.gem(bone, [0.169 - i * i * 0.025, 1.236 + i * 0.196, 0],
    0.163, 0.143, 0.073);
}

export function buildAbyssal(rig: WildBossView): Animate {
  const trunk = pivot(rig.root, 'thorax', 0, 1.79);
  rig.carve(trunk, carapace);
  const neck = pivot(trunk, 'neck', 0, 0.132, 1.29);
  const head = pivot(neck, 'head', 0, 0.062, 0.661);
  rig.carve(head, skull);
  const jaws = sides.map(s => {
    const jaw = pivot(head, 'mandible' + s, s * 0.733, -0.246, 0.358);
    rig.carve(jaw, m => {
      m.cord(slate, [[0, 0, 0], [s * 0.143, -0.22, 0.44], [s * 0.064, -0.539, 0.685]],
        [0.21, 0.19, 0.157], -0.6);
      m.cord(ivory, [[s * 0.096, -0.423, 0.63], [0, -0.669, 0.849],
        [-s * 0.218, -0.716, 0.971], [-s * 0.423, -0.494, 1.064]], [0.159, 0.131, 0.083, 0.004]);
    });
    return { jaw, s };
  });
  const legs = [-3, -2, -1, 1, 2, 3].map(i => {
    const s = Math.sign(i), row = Math.abs(i) - 2;
    const socket = pivot(trunk, 'coxa' + i, s * 1.029, -0.21, -0.349 + row * 1.24);
    const thigh = pivot(socket, 'leg' + i), knee = pivot(thigh, 'knee' + i, 0, 1.573);
    const ankle = pivot(knee, 'ankle' + i, 0, 1.56);
    rig.carve(thigh, m => segment(m, 1.573, 0.31, false));
    rig.carve(knee, m => segment(m, 1.56, 0.27, true));
    rig.carve(ankle, m => {
      m.loft(shell, [[-0.08, 0.164, 0.148], [0.07, 0.243, 0.257], [0.307, 0.206, 0.201],
        [0.529, 0.177, 0.164], [0.928, 0.102, 0.139], [1.149, 0.061, 0.059]], 7, -0.43);
      m.cord(ivory, [[0, 0.889, 0], [0, 1.184, 0], [-0.213, 1.511, 0]], [0.139, 0.092, 0.003]);
    });
    return { socket, thigh, knee, ankle, row, s };
  });
  const pincers = sides.map(s => {
    const shoulder = pivot(trunk, 'shoulder' + s, s * 1.027, 0.049, 1.099);
    const elbow = pivot(shoulder, 'elbow' + s, 0, 1.432);
    const palm = pivot(elbow, 'claw' + s, 0, 1.102);
    rig.carve(shoulder, m => segment(m, 1.432, 0.441, true));
    rig.carve(elbow, m => segment(m, 1.102, 0.359, false));
    palm.scale.x = s;
    rig.carve(palm, claw);
    const thumb = pivot(palm, 'thumb' + s, -0.411, 0.491);
    rig.carve(thumb, m => {
      m.cord(slate, [[0, 0, 0], [-0.263, 0.373, 0], [-0.32, 0.834, 0]], [0.201, 0.227, 0.142], -0.61);
      m.cord(ivory, [[-0.301, 0.659, 0], [-0.306, 1.08, 0], [-0.211, 1.329, 0],
        [0.089, 1.511, 0]], [0.183, 0.126, 0.087, 0.004], -0.34);
    });
    rig.trace(palm, [0.484, 1.28, 0], clawTip, [2.03, 0.128, 0.559]);
    return { shoulder, elbow, palm, thumb, s };
  });
  const links = [pivot(trunk, 'tail0', 0, 0.122, -1.924)];
  for (let i = 1; i < 6; i++) links.push(pivot(links[i - 1], 'tail' + i, 0, 1.142));
  links.forEach((link, i) => rig.carve(link, m => segment(m, 1.142, 0.669 - i * 0.059, true)));
  const sting = pivot(links[5], 'stinger', 0, 1.122);
  const barb: Point = [0, 1.612, 0.797];
  rig.carve(sting, m => {
    m.gem(shell, [0, 0.297, 0], 0.556, 0.841, 0.602, -0.69, 8);
    for (const s of sides) {
      m.gem(hot, [s * 0.469, 0.314, 0], 0.147, 0.383, 0.22, 0.83);
      m.cord(bone, [[s * 0.313, -0.027, 0], [s * 0.504, 0.377, -0.287],
        [s * 0.169, 0.959, -0.079]], [0.114, 0.108, 0.004]);
    }
    m.cord(ivory, [[0, 0.521, 0], [0, 0.975, 0.093], [0, 1.302, 0.264],
      [0, 1.515, 0.487], barb], [0.354, 0.251, 0.174, 0.104, 0.003], -0.32, 8);
  });
  rig.trace(sting, [0, 0.741, 0], barb, [1.345, 0.306, 2.02]);
  const rifts = pivot(trunk, 'rifts');
  rig.carve(rifts, m => {
    for (const s of sides) for (let j = 0; j < 5; j++) {
      const z = 0.981 - j * 0.596;
      m.cord(violet, [[s * 0.818, 0.631, z], [s * 1.178, 1.062, z - 0.419],
        [s * 1.51, 1.54 - j * 0.08, z - 0.821]], [0.186, 0.118, 0.003], 0.37, 5);
    }
  });
  const split = pivot(sting, 'fork');
  rig.carve(split, m => {
    for (const s of sides) m.cord(violet, [[s * 0.27, 0.13, 0], [s * 0.776, 0.764, -0.139],
      [s * 0.831, 1.332, 0.054], [s * 0.61, 1.696, 0.531]], [0.228, 0.157, 0.087, 0.007], 0.52);
  });
  const angles = [-0.878, 0.47, 0.566, 0.568, 0.598, 0.573];
  return (p, { coil, hit, follow, sway, lag, bloom, flare }) => {
    const pulse = Math.sin(p.time * 2.61), well = p.kind === 'gravityWell', charge = p.kind === 'charge' ? p.open : 0;
    trunk.position.y = 1.816 + 0.056 * pulse - 0.157 * coil - 0.131 * hit;
    trunk.rotation.y = -0.196 * coil + 0.232 * hit;
    neck.rotation.x = -0.238 * coil + 0.274 * hit + 0.163 * p.stagger;
    head.rotation.set(0.04 * pulse, p.aim * 0.49 + 0.071 * pulse + 0.096 * coil, 0.14 * sway);
    jaws.forEach(({ jaw, s }) => jaw.rotation.y = s * (0.03 + 0.161 * pulse + 0.55 * coil - 0.216 * follow));
    for (const { socket, thigh, knee, ankle, row, s } of legs) {
      const a = p.stride + row * Math.PI + s * 1.57, step = Math.max(0, Math.sin(a)) * p.walk;
      socket.rotation.y = -row * 0.554 * s + 0.105 * Math.sin(p.time * 2.63 + row) + 0.21 * p.walk * Math.cos(a);
      thigh.rotation.z = -s * (1.034 - 0.215 * step - 0.153 * coil + 0.082 * hit + 0.041 * pulse);
      knee.rotation.z = -s * (1.13 + 0.226 * coil - 0.121 * step + 0.091 * hit);
      ankle.rotation.z = -s * (0.653 - 0.186 * hit + 0.114 * lag);
    }
    for (const { shoulder, elbow, palm, thumb, s } of pincers) {
      const wave = 0.094 * Math.sin(p.time * 2.05 + s), grab = well ? -1 : 1;
      shoulder.rotation.set(1.814 + wave - 0.452 * coil - 0.04 * hit, s * (1.17 + 0.27 * grab * coil - 0.34 * grab * hit), 0, 'YXZ');
      elbow.rotation.set(-0.284 + wave - 0.289 * coil - 0.08 * hit, 0, s * (0.672 - 0.198 * charge));
      palm.rotation.set(-0.127 + 0.184 * lag + 0.167 * follow, s * 0.808, s * (0.611 + 0.187 * follow - 0.113 * coil), 'ZXY');
      thumb.rotation.z = 0.312 + 0.519 * coil - 0.443 * follow + wave;
    }
    links.forEach((link, i) => {
      const wave = p.time * 2.176 - 0.547 * i;
      link.rotation.set(angles[i] + 0.042 * Math.sin(wave) + 0.063 * lag - 0.09 * coil
        + (i < 3 ? 0.189 * hit : -0.173 * follow) + 0.026 * charge,
        0.046 * Math.sin(wave + 0.214), 0.055 * Math.cos(wave) + sway * 0.091 + 0.059 * coil - 0.08 * follow);
    });
    sting.rotation.x = 0.27 + 0.24 * lag + 0.284 * follow;
    rifts.visible = bloom > 0;
    rifts.scale.set(1, Math.max(0.001, bloom), 1);
    split.visible = flare > 0;
    split.scale.setScalar(Math.max(0.001, flare));
  };
}
