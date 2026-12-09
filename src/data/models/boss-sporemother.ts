import { B, dark, mixCol, PAT, type Part, ring, sym } from './shared';

// Guhamāt (b_sporemother): Sporemother — colossal hanging cavern fungus with fluted stalk, glowing gill cathedral,
// swaying spore-veil tendrils, pulsing brood sacs, tentacle limbs, and roots that tear free in its final phase.
const SP_TEAL = 0x3a8d84, SP_TEAL2 = 0x265e5b, SP_PALE = 0xb6c4d6, SP_PALE2 = 0x8a99ad, SP_FRONT = 0x67bda9, SP_ANN = 0xd6cde8;
const SP_RIM = 0x3b2060, SP_CAP1 = 0x572f86, SP_CAP2 = 0x6e3fa0, SP_CAP3 = 0x8654ba, SP_CAP4 = 0x9f6fd2, SP_SHELF = 0x4f7f82;
const SP_VEIL = 0x9668cc, SP_VEIL2 = 0x6c9eb0, SP_ROOT1 = 0x586675, SP_ROOT2 = 0x3d4856, SP_WEB = 0x2a2342;
const SP_GILL = 0x7ef2d4, SP_GLOW = 0x8efae0, SP_SPOT = 0xe2b2ff, SP_FISS = 0xffc8ff, SP_ORB = 0xd496ff;

const BROOD: readonly [number, number, number, number, number, number, number, number][] = [
  [-1.05, 0.24, -1.04, 1.04, 1.04, 0.94, SP_GLOW, 0.0],
  [1.10, -0.06, -0.94, 0.88, 0.92, 0.84, mixCol(SP_GLOW, SP_SPOT, 0.28), 1.3],
  [0.04, -0.34, -1.34, 0.78, 0.78, 0.76, SP_GLOW, 2.5],
  [0.42, 0.62, -1.24, 0.68, 0.64, 0.68, mixCol(SP_GLOW, SP_GILL, 0.5), 3.7],
  [-1.24, -0.42, -0.70, 0.64, 0.68, 0.62, mixCol(SP_GLOW, SP_SPOT, 0.35), 4.9],
];

const SHELVES: readonly [number, number, number, number, number, number, number, number, number][] = [
  [1.92, 1.36, 1.08, 0.92, 0.16, 0.74, 0.08, -0.5, -0.14],
  [-1.84, 1.44, -1.14, 0.84, 0.15, 0.68, -0.06, 0.6, 0.12],
  [-0.54, 1.90, 1.46, 0.72, 0.14, 0.58, 0.12, 0.3, 0.06],
];

export const sporemother: Part[] = [
  // Sculpted ribbed stalk & ruffled mycelium collar
  B(2.42, 1.78, 2.42, 0, 1.85, 0, SP_TEAL, { o: [0, 0.3, 0], t: PAT.blotches, a: 'breath', k: 0.7, n: 'stalk' }),
  B(1.92, 1.06, 1.92, 0, 0, 0, SP_PALE, { o: [0, -0.78, 0], t: PAT.streaks, par: 'stalk' }),
  B(1.38, 0.44, 1.38, 0, 0, 0, SP_PALE2, { o: [0, -1.42, 0], t: PAT.streaks, par: 'stalk' }),
  B(1.5, 1.28, 0.18, 0, 0, 0, SP_FRONT, { o: [0, 0.22, 1.18], t: PAT.streaks, par: 'stalk' }),
  ...ring(8, (c, sn, i) => {
    const ang = (i / 8) * 6.2832;
    return B(0.32, 2.04, 0.26, 0, 0, 0, i % 2 ? SP_TEAL2 : mixCol(SP_TEAL, SP_PALE, 0.3), {
      o: [c * 1.14, 0.06, sn * 1.14], r: [0, -ang, -0.12], t: PAT.streaks, par: 'stalk',
    });
  }),
  B(3.08, 0.24, 3.08, 0, 0, 0, SP_ANN, { o: [0, 1.18, 0], t: PAT.blotches, par: 'stalk' }),
  ...ring(8, (c, sn, i) => {
    const ang = (i / 8) * 6.2832;
    return B(0.68, 0.14, 1.05, 0, 0, 0, i % 2 ? SP_ANN : mixCol(SP_ANN, SP_TEAL, 0.35), {
      o: [c * 1.48, 1.04 - (i % 2) * 0.08, sn * 1.48], r: [0, -ang, -0.45 - (i % 2) * 0.14], t: PAT.streaks, par: 'stalk',
    });
  }),

  // Cathedral dome mushroom cap & 12 glowing radial gill lamellae
  B(4.3, 0.26, 4.3, 0, 3.4, 0, SP_GILL, { e: 0.72, t: PAT.bands, a: 'bob', k: 0.5, n: 'cap' }),
  ...ring(12, (c, sn, i) => {
    const ang = (i / 12) * 6.2832;
    return B(2.25, 0.3, 0.12, 0, 0, 0, i % 2 ? SP_GILL : mixCol(SP_GILL, SP_GLOW, 0.45), {
      o: [c * 1.48, -0.05, sn * 1.48], r: [0, -ang, -0.05], e: i % 2 ? 0.85 : 0.78, t: PAT.bands, par: 'cap',
    });
  }),
  B(5.7, 0.3, 5.7, 0, 0, 0, SP_RIM, { o: [0, 0.26, 0], t: PAT.blotches, par: 'cap' }),
  B(5.35, 0.58, 5.35, 0, 0, 0, SP_CAP1, { o: [0, 0.66, 0], t: PAT.blotches, par: 'cap' }),
  B(4.35, 0.62, 4.35, 0, 0, 0, SP_CAP2, { o: [0, 1.24, 0], t: PAT.blotches, par: 'cap' }),
  B(3.1, 0.58, 3.1, 0, 0, 0, SP_CAP3, { o: [0, 1.78, 0], t: PAT.blotches, par: 'cap' }),
  B(1.7, 0.42, 1.7, 0, 0, 0, SP_CAP4, { o: [0, 2.22, 0], t: PAT.blotches, par: 'cap' }),
  ...ring(8, (c, sn, i) => {
    const ang = (i / 8) * 6.2832;
    return B(1.05, 0.34, 1.75, 0, 0, 0, i % 2 ? SP_RIM : dark(SP_CAP1, 0.84), {
      o: [c * 2.74, 0.2 + (i % 2) * 0.09, sn * 2.74], r: [0, -ang, -0.26], t: PAT.blotches, par: 'cap',
    });
  }),

  // Bioluminescent spore spots, warty cap ridges, and parasitic shelf-fungi
  ...([[2.28, 0.96, 0.92, 0.66], [-2.32, 0.96, -0.62, 0.54], [0.78, 0.96, 2.34, 0.64], [-1.18, 0.96, -2.28, 0.5],
    [2.16, 0.96, -1.72, 0.58], [-2.12, 0.96, 1.82, 0.52],
    [1.76, 1.56, -0.45, 0.48], [-0.36, 1.56, 1.8, 0.46], [-1.72, 1.56, 0.66, 0.44], [0.92, 2.08, 0.56, 0.42]] as const).map(([x, y, z, s], i) =>
    B(s, 0.12, s, 0, 0, 0, i % 3 === 0 ? mixCol(SP_SPOT, SP_GLOW, 0.32) : SP_SPOT, { o: [x, y, z], e: 0.86, par: 'cap' })),
  ...([[2.55, 0.72, -0.58, 0.42, 0.38, 0.68], [-2.55, 0.76, 0.92, 0.4, 0.34, 0.62], [0.42, 1.28, -2.14, 0.66, 0.36, 0.38]] as const).map(([x, y, z, sx, sy, sz]) =>
    B(sx, sy, sz, 0, 0, 0, SP_RIM, { o: [x, y, z], t: PAT.blotches, par: 'cap' })),
  ...SHELVES.flatMap(([x, y, z, sx, sy, sz, rx, ry, rz], i) => [
    B(sx, sy, sz, 0, 0, 0, i === 1 ? mixCol(SP_SHELF, SP_CAP2, 0.35) : SP_SHELF, { o: [x, y, z], r: [rx, ry, rz], t: PAT.bands, par: 'cap' }),
    B(sx * 0.82, 0.08, sz * 0.82, 0, 0, 0, SP_GILL, { o: [x, y - 0.1, z], r: [rx, ry, rz], e: 0.85, par: 'cap' }),
  ]),

  // Flowing two-segment spore veil tipped with glowing dew-spores
  ...ring(10, (c, sn, i) => {
    const len1 = 0.96 + (i % 3) * 0.12, len2 = 0.78 + ((i + 1) % 3) * 0.1;
    return [
      B(0.16, len1, 0.16, c * 2.66, 0.14, sn * 2.66, SP_VEIL, { o: [0, -len1 / 2, 0], t: PAT.streaks, a: 'tendril', ap: i * 0.63, par: 'cap', n: 'veil' + i }),
      B(0.11, len2, 0.11, 0, -len1, 0, SP_VEIL2, { o: [0, -len2 / 2, 0], t: PAT.streaks, a: 'tendril2', ap: i * 0.63 + 0.85, par: 'veil' + i, n: 'veilB' + i }),
      B(0.22, 0.26, 0.22, 0, 0, 0, i % 2 ? SP_GLOW : SP_SPOT, { o: [0, -len2 - 0.1, 0], r: [0.25, i * 0.6, 0.25], e: 0.95, par: 'veilB' + i }),
    ];
  }).flat(),

  // Multi-jointed fungal tentacle arms with suction-node ridges and terminal spore-pods
  ...sym([
    B(0.46, 1.28, 0.46, -1.46, 1.02, 0.16, SP_TEAL2, { o: [0, -0.64, 0], t: PAT.streaks, a: 'armA', par: 'stalk', n: 'arm' }),
    B(0.62, 0.3, 0.62, 0, 0, 0, SP_TEAL, { o: [0, -0.14, 0], t: PAT.blotches, par: 'arm' }),
    B(0.16, 0.24, 0.22, 0, 0, 0, SP_GILL, { o: [-0.26, -0.56, 0.08], e: 0.78, par: 'arm' }),
    B(0.15, 0.22, 0.2, 0, 0, 0, SP_GILL, { o: [-0.25, -0.96, 0.1], e: 0.78, par: 'arm' }),
    B(0.36, 1.26, 0.36, 0, -1.26, 0, SP_TEAL, { o: [0, -0.63, 0], t: PAT.streaks, a: 'foreA', par: 'arm', n: 'fore' }),
    B(0.14, 0.2, 0.18, 0, 0, 0, SP_GILL, { o: [-0.2, -0.42, 0.08], e: 0.82, par: 'fore' }),
    B(0.13, 0.18, 0.16, 0, 0, 0, SP_GILL, { o: [-0.19, -0.8, 0.08], e: 0.82, par: 'fore' }),
    B(0.6, 0.6, 0.6, 0, 0, 0, SP_GLOW, { o: [0, -1.22, 0], r: [0.2, 0.4, 0.2], e: 0.9, t: PAT.blotches, par: 'fore' }),
  ], 2),

  // Asymmetric cluster of 5 pulsing brood sacs cradled in dark mycelium webbing
  ...BROOD.flatMap(([x, y, z, sx, sy, sz, c, ap], i) => [
    B(sx, sy, sz, x, y, z, c, { e: 0.66, t: PAT.blotches, a: 'pulse', ap, par: 'stalk' }),
    B(sx + 0.1, 0.14, sz + 0.08, 0, 0, 0, SP_WEB, { o: [x, y - 0.06, z], r: [0.18, i * 0.5, (i % 2 ? 1 : -1) * 0.34], t: PAT.streaks, par: 'stalk' }),
  ]),

  // Phase 1-2 gnarled trailing roots; Phase 3 torn stumps oozing sap and flaring tendrils
  ...ring(6, (c, sn, i) => {
    const rx = c * 0.78 - sn * 0.18, rz = sn * 0.78 + c * 0.18;
    return [
      B(0.38, 1.24, 0.38, rx, -1.32, rz, SP_ROOT1, { o: [0, -0.62, 0], r: [sn * 0.12, i * 0.6, -c * 0.12], t: PAT.streaks, a: 'tendril', ap: i * 1.15, ph: [0, 1], par: 'stalk', n: 'root' + i }),
      B(0.22, 1.28, 0.22, 0, -1.16, 0, SP_ROOT2, { o: [0, -0.64, 0], r: [-sn * 0.18, i * 1.1, c * 0.18], t: PAT.streaks, a: 'tendril2', ap: i * 1.15 + 0.9, ph: [0, 1], par: 'root' + i }),
      B(0.4, 0.54, 0.4, rx, -1.32, rz, SP_ROOT1, { o: [0, -0.24, 0], r: [sn * 0.22, i * 0.8, -c * 0.22], t: PAT.streaks, ph: [2, 2], par: 'stalk' }),
      B(0.28, 0.2, 0.28, rx, -1.32, rz, SP_GLOW, { o: [0, -0.56, 0], e: 1, a: 'pulse', ap: i * 1.05, ph: [2, 2], par: 'stalk' }),
    ];
  }).flat(),
  ...ring(4, (_c, _sn, i) => {
    const ang = (i / 4) * 6.2832 + 0.785, c = Math.cos(ang), sn = Math.sin(ang);
    return B(0.16, 1.38, 0.16, c * 0.96, -1.02, sn * 0.96, SP_FISS, {
      o: [0, -0.65, 0], r: [0, -ang, -0.52], e: 1, t: PAT.crystal, a: 'tendril', k: 1.4, ap: i * 1.57, ph: [2, 2], par: 'stalk',
    });
  }),

  // Phase 2-3 cap split fissures and blooming crown spore vents
  B(1.88, 0.14, 0.3, 0, 0, 0, SP_FISS, { o: [0, 2.42, 0], e: 1, ph: [1, 2], par: 'cap' }),
  B(0.3, 0.14, 1.88, 0, 0, 0, SP_FISS, { o: [0, 2.42, 0], e: 1, ph: [1, 2], par: 'cap' }),
  B(4.48, 0.54, 0.22, 0, 0, 0, SP_FISS, { o: [0, 1.26, 0], e: 1, ph: [1, 2], par: 'cap' }),
  B(0.22, 0.54, 4.48, 0, 0, 0, SP_FISS, { o: [0, 1.26, 0], e: 1, ph: [1, 2], par: 'cap' }),
  B(5.78, 0.14, 5.78, 0, 0, 0, SP_FISS, { o: [0, 0.4, 0], e: 0.95, ph: [1, 2], par: 'cap' }),
  ...ring(4, (_c, _sn, i) => {
    const ang = (i / 4) * 6.2832 + 0.785, c = Math.cos(ang), sn = Math.sin(ang);
    return B(0.34, 0.74, 0.34, c * 1.05, 1.96, sn * 1.05, SP_FISS, {
      o: [0, 0.36, 0], r: [0, -ang, -0.34], e: 1, t: PAT.crystal, a: 'bloom', ap: i * 1.57, ph: [1, 2], par: 'cap',
    });
  }),

  // Orbiting luminescent spore-crystals (outer halo + accelerating Phase 2-3 inner orbit)
  ...[0, 1, 2, 3, 4].map((i) =>
    B(0.38, 0.48, 0.38, 0, 2.35, 0, i % 2 ? SP_ORB : SP_GLOW, { o: [3.8, Math.sin(i * 2.1) * 0.72, 0], r: [0.55, 0.65, 0.3], e: 0.92, t: PAT.crystal, a: 'halo', ap: i * 1.2566 })),
  ...[0, 1, 2, 3].map((i) =>
    B(0.28, 0.36, 0.28, 0, 3.3, 0, i % 2 ? SP_FISS : SP_GLOW, { o: [2.62, Math.cos(i * 1.9) * 0.45, 0], r: [0.4, 0.8, 0.5], e: 1, t: PAT.crystal, a: 'orbitY', k: 1.5, ap: i * 1.5708, ph: [1, 2] })),
];
