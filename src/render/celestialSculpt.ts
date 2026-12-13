import { Carving, pivot, type Point, sides, tau } from './reliquarySculpt';
import { cuirass, greave, helm, pauldron, relic, silver, solar, type Enamel } from './celestialArmor';
import type { Animate, WildBossView } from './wildBossView';

function pinion(m: Carving, p: Enamel, outer: boolean) {
  const bright = p === silver, count = outer ? 9 : 6;
  const spar: Point[] = outer
    ? [[0, 0, 0], [0.509, 0.116, 0], [1.241, 0.176, 0], [2.118, 0.108, -0.17], [3.516, 0.268, -0.416]]
    : [[0, 0, 0], [0.53, 0.258, -0.067], [1.214, 0.519, 0], [1.922, 0.719, 0], [2.39, 0.771, 0]];
  m.cord(p.mail, spar, [0.251, 0.284, 0.207, 0.172, 0.021], -0.56, 8);
  m.cord(p.trim, spar.map(([x, y, z], i) => [x, y + 0.153 - 0.033 * i, z + 0.173 - 0.04 * i]),
    [0.099, 0.146, 0.107, 0.068, 0.006], -0.88);
  // Shingled vanes. The shaft, bevel and notched trailing edge share a sweep.
  for (let row = 0; row < 2; row++) for (let j = count - 1; j >= 0; j--) {
    const f = j / (count - 1), x = f * (outer ? 2.901 : 2.04);
    const y = outer ? 0.09 * Math.sin(f * 3) : f * 0.78;
    const length = (row ? 0.55 : 1) * (outer ? 2.44 - 0.65 * f : 1.37 + f * 0.85);
    const tilt = (outer ? 0.49 + 1.01 * f : 0.19 + 0.277 * f) + row * 0.039;
    const w = row ? 0.217 : 0.282;
    m.at([x, y, 0.125 + 0.126 * row - 0.229 * f], [0.114, 0, tilt], () => {
      const color = row ? (j % 2 ? p.edge : p.plate) : j % 3 === 1 ? p.shadow : bright ? p.plate : p.mail;
      m.loft(color, [[-length, 0.004, 0.003, -0.26, 0.186], [-0.8 * length, w * 0.48, 0.057, -0.131, 0.061],
        [-0.662 * length, w * 0.779, 0.069, -0.067, 0.033], [-0.62 * length, w * 0.587, 0.064, -0.048, 0.062],
        [-0.571 * length, w * 0.905, 0.084, -0.042], [-0.316 * length, w, 0.102],
        [-0.124 * length, w * 0.73, 0.088], [0.086, w * 0.28, 0.043]], 6, -0.58);
      m.cord(row ? p.trim : bright ? p.edge : p.trim, [[0, 0, 0.078], [0, -0.313 * length, 0.117],
        [0.051, -0.672 * length, 0.007], [0.186, -length, -0.26]], [0.032, 0.041, 0.027, 0.002], -0.74, 5);
      if (!row) m.gem(p.fire, [0.052, -0.71 * length, -0.013], 0.039, length * 0.113, 0.033, 0.49, 4);
    });
  }
}

function wheel(m: Carving, p: Enamel, r: number) {
  m.ring(p.trim, [0, 0, 0], r, r, 0.047, -0.84, 48);
  m.ring(p.edge, [0, 0, 0], r * 0.888, r * 0.888, 0.019, -0.81, 48);
  for (let j = 0; j < 24; j++) m.at([0, 0, 0], [0, 0, tau * j / 24], () => {
    const major = j % 3 === 0;
    m.gem(major ? p.plate : p.trim, [0, r, 0], major ? 0.114 : 0.043, major ? 0.29 : 0.099, 0.073, -0.86, 4);
    if (major) m.gem(p.fire, [0, r, 0.072], 0.054, 0.139, 0.026, 0.86, 4);
  });
}

export function buildCelestial(rig: WildBossView): Animate {
  const emperor = rig.key === 'b_arbiter', p = emperor ? solar : silver;
  const mount = pivot(rig.root, 'mount');
  mount.scale.setScalar(emperor ? 1.34 : 1);
  const pelvis = pivot(mount, 'pelvis', 0, 2.519);
  const spine = pivot(pelvis, 'spine', 0, 0.223);
  const chest = pivot(spine, 'chest', 0, 0.859);
  const neck = pivot(chest, 'neck', 0, 0.627);
  const head = pivot(neck, 'head', 0, 0.361, 0.071);
  rig.carve(chest, m => cuirass(m, p));
  if (emperor) chest.scale.x = 1.109;
  rig.carve(head, m => helm(m, p));
  rig.carve(neck, m => m.loft(p.mail, [[-0.14, 0.306, 0.24], [0, 0.314, 0.316],
    [0.21, 0.237, 0.26], [0.34, 0.261, 0.275], [0.474, 0.268, 0.261]], 8, -0.57));
  rig.carve(spine, m => {
    m.loft(p.dark, [[-0.26, 0.44, 0.36], [-0.1, 0.46, 0.38], [0.17, 0.411, 0.326],
      [0.36, 0.462, 0.391], [0.62, 0.56, 0.43]], 10);
    for (let j = 0; j < 4; j++) m.ring(j % 2 ? p.plate : p.trim, [0, j * 0.13, 0],
      0.48 + 0.008 * j, 0.39 + 0.01 * j, 0.079, -0.64, 10, true);
  });
  rig.carve(pelvis, m => {
    m.loft(p.cloth, [[-0.53, 0.745, 0.463], [-0.31, 0.622, 0.449], [-0.149, 0.58, 0.42],
      [0.02, 0.544, 0.406], [0.18, 0.481, 0.347]], 10);
    m.ring(p.trim, [0, 0.067, 0], 0.556, 0.438, 0.084, -0.72, 12, true);
    m.gem(p.plate, [0, 0, 0.462], 0.223, 0.314, 0.098, -0.73, 4);
    m.gem(p.fire, [0, 0, 0.541], 0.097, 0.176, 0.052, 0.67, 4);
  });
  const legs = sides.map(s => {
    const id = s < 0 ? 'L' : 'R', hip = pivot(pelvis, 'hip' + id, s * 0.334);
    const thigh = pivot(hip, 'thigh' + id), knee = pivot(thigh, 'knee' + id, 0, -1);
    const shin = pivot(knee, 'shin' + id), ankle = pivot(shin, 'ankle' + id, 0, -1);
    const foot = pivot(ankle, 'foot' + id);
    rig.carve(thigh, m => greave(m, p, false, true));
    rig.carve(shin, m => greave(m, p, true, true));
    rig.carve(foot, m => {
      m.loft(p.mail, [[-0.286, 0.176, 0.36, 0.167], [-0.241, 0.217, 0.458, 0.214], [-0.137, 0.231, 0.34, 0.113],
        [-0.075, 0.192, 0.26, 0.063], [0.128, 0.159, 0.17]], 8, -0.66);
      m.cord(p.plate, [[0, 0.018, 0.129], [0, -0.114, 0.344], [0, -0.159, 0.532],
        [0, -0.166, 0.764]], [0.186, 0.212, 0.133, 0.006], -0.77, 6);
    });
    const skirt = pivot(pelvis, 'tasset' + id, 0.4 * s, 0.027, 0.186);
    rig.carve(skirt, m => {
      for (let i = 0; i < 3; i++) {
        const y = -0.22 * i;
        m.loft(i === 1 ? p.shadow : p.plate, [[y - 0.535, 0.032, 0.051, 0.29], [y - 0.302, 0.29, 0.097, 0.257],
          [y - 0.18, 0.328, 0.117, 0.241], [y, 0.242, 0.079, 0.123]], 6, -0.68);
        m.cord(p.trim, [[-0.29, y - 0.238, 0.276], [0, y - 0.516, 0.34], [0.29, y - 0.238, 0.276]], 0.026, -0.83);
      }
    });
    return { s, hip, thigh, knee, shin, ankle, foot, skirt };
  });
  const arms = (emperor ? [-1, 1, -2, 2] : [-1, 1]).map(i => {
    const s = Math.sign(i), extra = Math.abs(i) === 2, id = (extra ? 'Aux' : '') + (s < 0 ? 'L' : 'R');
    const shoulder = pivot(chest, 'shoulder' + id, s * (extra ? 0.81 : 0.971), extra ? -0.144 : 0.321, extra ? -0.289 : 0);
    const arm = pivot(shoulder, 'upperArm' + id);
    const elbow = pivot(arm, 'elbow' + id, 0, -0.888);
    const fore = pivot(elbow, 'forearm' + id);
    const wrist = pivot(fore, 'wrist' + id, 0, -0.888);
    const grip = pivot(wrist, 'weapon' + id, 0, -0.206, 0.066);
    const guard = pivot(shoulder, 'pauldron' + id, 0, 0.112);
    rig.carve(arm, m => greave(m, p, false, false));
    rig.carve(fore, m => greave(m, p, true, false));
    rig.carve(guard, m => pauldron(m, p, s));
    if (extra) guard.scale.setScalar(0.641);
    rig.carve(wrist, m => {
      m.loft(p.mail, [[-0.42, 0.119, 0.136], [-0.339, 0.197, 0.17], [-0.174, 0.201, 0.204],
        [-0.044, 0.147, 0.168], [0.086, 0.162, 0.169]], 8);
      for (let j = 0; j < 4; j++) {
        const y = -0.104 - j * 0.075;
        m.cord(p.plate, [[s * 0.109, y, -0.022], [s * 0.146, y, 0.134],
          [s * 0.063, y, 0.202], [-s * 0.065, y, 0.176]], [0.07, 0.059, 0.049, 0.037], -0.72);
      }
    });
    const type = extra ? 'sickle' : !emperor ? 'glaive' : s < 0 ? 'aegis' : 'cleaver';
    grip.scale.x = s;
    rig.carve(grip, m => {
      const tip = relic(m, p, type);
      rig.trace(grip, extra ? [0.474, 1.422, 0] : [0, tip[1] * 0.604, 0], tip,
        emperor ? [2.08, 0.567, 0.084] : [0.269, 1.231, 2.07]);
    });
    return { s, extra, shoulder, arm, elbow, fore, wrist, grip, guard };
  });
  const wings = [-1, 1, -2, 2].map(i => {
    const s = Math.sign(i), low = Math.abs(i) === 2;
    const dock = pivot(chest, 'socket' + i, 0.404 * s, low ? -0.061 : 0.35, -0.43);
    dock.scale.set(s * (low ? 0.783 : 1), low ? 0.769 : 1, 1);
    const wing = pivot(dock, 'wing' + i), tip = pivot(wing, 'pinion' + i, 2.39, 0.771);
    rig.carve(wing, m => pinion(m, p, false));
    rig.carve(tip, m => pinion(m, p, true));
    return { s, low, wing, tip };
  });
  const cape = [pivot(chest, 'capeRoot', 0, 0.368, -0.519)];
  for (let j = 0; j < 3; j++) cape.push(pivot(cape[j], 'capeSeg' + (j + 1), 0, -0.819));
  cape.forEach((part, j) => rig.carve(part, m => {
    for (let i = -4; i <= 4; i++) {
      const q = i * 0.174, z = i % 2 ? -0.121 : 0, w = 1 + j * 0.196;
      const length = j === 3 ? 0.95 - 0.093 * Math.abs(i) : 0.897;
      m.loft(Math.abs(i) === 4 ? p.trim : i % 2 ? p.cloth : p.lining, [
        [-length, j === 3 ? 0.009 : 0.164 * w, 0.071, z, q * (w + 0.194)],
        [-0.56, 0.177 * w, 0.074, z - 0.031, q * (w + 0.12)],
        [-0.214, 0.166 * w, 0.089, z, q * (w + 0.047)], [0.076, 0.164 * w, 0.073, z, q * w]], 5);
    }
  }));
  const halo = pivot(neck, 'halo', 0, 0.51, -0.598);
  rig.carve(halo, m => wheel(m, p, emperor ? 1.176 : 0.991));
  const orbit = pivot(chest, 'ophanim', 0, 0.68, -0.984);
  rig.carve(orbit, m => {
    for (const s of sides) m.at([s * 1.741, 0, 0], [0, 0.31 * s, 0], () => wheel(m, p, 1.236));
  });
  const judgement = pivot(chest, 'judgement', 0, 0.307, -1.061);
  rig.carve(judgement, m => {
    for (let i = 0; i < 8; i++) m.at([0, 0, 0], [0, 0, i * tau / 8], () => {
      m.gem(p.plate, [0, 2.598, 0], 0.207, 0.916, 0.154, -0.74, 5);
      m.gem(p.fire, [0, 2.668, 0.121], 0.064, 0.619, 0.044, 0.69, 4);
      m.cord(p.trim, [[-0.31, 2.343, 0], [0, 2.179, 0.158], [0.31, 2.343, 0]], 0.051, -0.78);
    });
  });
  return (pose, { coil, hit, follow, lag, sway, bloom, flare }) => {
    const { time, kind, stagger, spin } = pose;
    const breath = Math.sin(time * 2.31), beat = time * (emperor ? 2.79 : 3.61);
    const spread = kind === 'crossGrid' || kind === 'solarOrbital', slam = kind === 'slam';
    const thrust = (kind === 'charge' ? pose.open : kind === 'beam' ? pose.focus ?? 0 : 0) * (1 - stagger);
    pelvis.position.set(0.069 * breath, 2.549 + 0.069 * Math.sin(beat) - 0.275 * coil - 0.15 * hit - 0.21 * stagger, 0);
    pelvis.rotation.set(-0.104 * coil + 0.149 * hit, -0.151 - 0.271 * coil + 0.362 * hit, 0.061 * breath);
    spine.rotation.set(-0.143 * coil + 0.211 * hit + 0.246 * stagger, 0.057 - 0.218 * coil + 0.328 * hit, -0.064 * breath);
    chest.rotation.set(-0.064 * coil + 0.134 * follow + 0.138 * thrust, 0.171 - 0.19 * coil + 0.341 * follow, 0.096 * coil - 0.133 * hit);
    neck.rotation.set(0.059 + 0.078 * coil, 0.351 * coil - 0.391 * hit, 0);
    head.rotation.set(0.047 * breath + 0.211 * stagger - 0.174 * follow, pose.aim * 0.51 - 0.105 + 0.26 * coil - 0.374 * follow, -0.041 * breath);
    for (const { s, hip, thigh, knee, shin, ankle, foot, skirt } of legs) {
      const raised = s < 0 ? 1 : 0;
      hip.rotation.set(-0.14 * hit, 0.147 * s, 0.16 * s);
      thigh.rotation.x = -0.294 - 0.486 * raised - 0.27 * coil + (raised ? -0.36 : 0.306) * hit + 0.043 * breath;
      knee.rotation.x = 0.53 + 0.44 * raised + 0.41 * coil + 0.264 * hit + 0.091 * breath;
      shin.rotation.y = 0.064 * s * breath;
      ankle.rotation.x = 0.13 + 0.18 * hit + 0.057 * breath;
      foot.rotation.y = s * (0.107 + 0.09 * coil);
      skirt.rotation.set(thigh.rotation.x - 0.034 - lag * 0.25, 0.14 * s, s * (0.28 + 0.108 * hit) - sway);
    }
    for (const { s, extra, shoulder, arm, elbow, fore, wrist, grip, guard } of arms) {
      const lead = s > 0 ? 1 : 0.63, opening = spread ? 1 : lead;
      shoulder.rotation.y = -s * (0.142 + 0.146 * coil - 0.291 * hit);
      const cock = extra ? 0.63 : slam ? 1.934 : 1.326 * opening;
      arm.rotation.set(-0.108 - cock * coil - (extra ? 0.648 : slam ? 0.514 : 1.106 * opening) * hit
        - 0.72 * thrust + (extra ? 0.41 : 0) + 0.062 * s * breath,
        -s * 0.13, s * ((extra ? 0.891 : 0.472) + 0.29 * coil + (spread ? 0.733 : 0.086) * hit));
      elbow.rotation.x = -0.967 + 0.111 * s - 0.46 * coil + 0.519 * follow - 0.068 * breath;
      fore.rotation.y = s * (0.138 + 0.19 * coil - 0.413 * hit);
      wrist.rotation.set(0.291 - 0.206 * coil + 0.419 * follow, s * 0.113, s * 0.113 * lag);
      // Target an absolute edge pitch so elbow flex cannot flip the weapon backwards.
      const pitch = (extra ? 2.81 : 0.177 - 0.263 * s) + (extra ? -0.73 : -0.697) * coil
        + (extra ? -1.182 : slam ? 1.669 : 1.068 * opening) * follow + 0.542 * thrust;
      grip.rotation.set(pitch - arm.rotation.x - elbow.rotation.x - wrist.rotation.x,
        -s * (extra ? 0.183 : 0.31), -s * ((extra ? 0.489 : 0.579) + 0.134 * coil + 0.117 * follow));
      guard.rotation.set(-0.28 * coil + 0.223 * lag, 0.092 * s * breath, -s * (0.091 + 0.253 * coil - 0.127 * follow));
    }
    for (const { s, low, wing, tip } of wings) {
      const flap = beat - (low ? 0.938 : 0) + s * 0.142;
      wing.rotation.set(0.059 * lag, 0.24 + 0.279 * Math.sin(flap) + 0.173 * coil - 0.333 * hit + s * sway,
        (low ? -0.57 : 0.346) + 0.117 * Math.cos(flap) + 0.187 * coil - 0.176 * follow - 0.194 * stagger, 'ZYX');
      tip.rotation.set(0.12 * lag, 0.18 + 0.329 * Math.sin(flap - 0.717) + 0.19 * lag,
        (low ? 0.087 : -0.261) + 0.12 * Math.cos(flap - 0.67) - 0.26 * follow + 0.184 * bloom);
    }
    cape.forEach((part, i) => part.rotation.set((i ? 0.053 : 0.359) + 0.088 * Math.sin(beat - i * 0.611)
      + lag * 0.281 + (i ? follow : hit) * 0.161, -0.15 * sway, -sway * 0.45 + 0.046 * Math.cos(beat - i * 0.911)));
    halo.rotation.z = time * 0.26 + spin * 0.18;
    orbit.visible = bloom > 0;
    orbit.scale.setScalar(Math.max(0.001, bloom));
    orbit.rotation.z = -0.181 * spin;
    judgement.visible = flare > 0;
    judgement.scale.setScalar(Math.max(0.001, flare));
    judgement.rotation.z = 0.326 * spin + 0.38 * time;
  };
}
