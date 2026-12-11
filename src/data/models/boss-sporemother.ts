import { B, dark, mixCol, PAT, type Part, ring, sym } from './shared';

// Guhamāt (b_sporemother): Bioluminescent Mycelial Matriarch — colossal hanging cavern fungus with
// octagonal/12-sided domed cathedral mushroom cap, 16 glowing radial gill lamellae, organic shelf-fungi
// & warty ridges, richly fluted 12-ribbed stalk with ruffled mycelium annulus collar, swaying dew-spore
// veil tendrils, multi-jointed tentacle arms with suction-nodes & flanged spore-mace tips, asymmetric
// pulsing brood sacs in dark mycelium webbing, Phase 1-2 gnarled roots, and Phase 3 torn oozing stumps
// + flaring bioluminescent whip-tendrils & curved cap split-fissures.

const SP_TEAL = 0x2e7570;
const SP_TEAL2 = 0x1e4c4b;
const SP_TEAL_HI = 0x4ca397;
const SP_PALE = 0x9eb0c4;
const SP_PALE2 = 0x738399;
const SP_ANN = 0xc9bedd;
const SP_ANN2 = 0x8f7eb0;

const SP_RIM = 0x2a1447;
const SP_CAP1 = 0x43206d;
const SP_CAP2 = 0x5b308e;
const SP_CAP3 = 0x7446ab;
const SP_CAP4 = 0x8c5cc4;
const SP_SHELF = 0x3b696e;

const SP_VEIL = 0x7f54b8;
const SP_VEIL2 = 0x54859a;
const SP_ROOT1 = 0x485463;
const SP_ROOT2 = 0x2e3744;
const SP_WEB = 0x1e1733;

// Clamped bioluminescent accents (e <= 0.58 so deep amethyst dome stays rich and crisp under windup/rage bloom)
const SP_GILL = 0x62e2c4;
const SP_GLOW = 0x7df5d8;
const SP_SPOT = 0xd69eff;
const SP_FISS = 0xd888f5;
const SP_CHIM = 0xb858e8;
const SP_ORB = 0xc682ff;

const TAU = Math.PI * 2;
const r3 = (v: number): number => +v.toFixed(3);

// Asymmetric brood sacs clustered across dorsal/flank stalk (z < -0.5, cradled in dark webbing)
const BROOD: readonly [number, number, number, number, number, number, number, number][] = [
  [-1.02, 0.26, -1.00, 0.98, 1.02, 0.90, SP_GLOW, 0.0],
  [1.06, -0.04, -0.92, 0.86, 0.90, 0.82, mixCol(SP_GLOW, SP_SPOT, 0.30), 1.1],
  [0.06, -0.34, -1.28, 0.78, 0.76, 0.74, SP_GLOW, 2.2],
  [0.44, 0.62, -1.20, 0.68, 0.64, 0.66, mixCol(SP_GLOW, SP_GILL, 0.45), 3.3],
  [-1.20, -0.44, -0.68, 0.62, 0.66, 0.60, mixCol(SP_GLOW, SP_SPOT, 0.38), 4.4],
  [-0.48, 0.64, -1.16, 0.60, 0.58, 0.58, mixCol(SP_SPOT, SP_GILL, 0.40), 5.4],
];

// Angled bioluminescent spore spots placed flush onto the curved mushroom dome: [angle, rad, y, slope, size]
const SPOTS: readonly [number, number, number, number, number][] = [
  [0.36, 2.24, 1.08, 0.58, 0.62],
  [1.22, 2.18, 1.12, 0.58, 0.56],
  [2.16, 2.22, 1.08, 0.58, 0.52],
  [3.04, 2.26, 1.06, 0.58, 0.58],
  [4.02, 2.20, 1.10, 0.58, 0.54],
  [5.08, 2.24, 1.08, 0.58, 0.60],
  [0.82, 1.48, 1.66, 0.46, 0.46],
  [2.62, 1.46, 1.68, 0.46, 0.44],
  [4.48, 1.48, 1.66, 0.46, 0.46],
  [5.72, 0.94, 2.02, 0.32, 0.40],
];

// Organic warty cap-ridge nodules flush on lower-mid dome: [angle, rad, y, slope, sx, sy, sz]
const WARTS: readonly [number, number, number, number, number, number, number][] = [
  [0.14, 2.54, 0.72, 0.46, 0.42, 0.32, 0.64],
  [1.92, 2.52, 0.74, 0.46, 0.38, 0.30, 0.58],
  [3.68, 2.56, 0.70, 0.46, 0.44, 0.34, 0.66],
  [5.22, 1.82, 1.42, 0.52, 0.36, 0.28, 0.56],
];

// Parasitic shelf-fungi brackets gripping the domed cap: [angle, rad, y, sx, sy, sz, pitch]
const SHELVES: readonly [number, number, number, number, number, number, number][] = [
  [0.52, 2.14, 1.24, 0.92, 0.16, 0.74, -0.14],
  [2.56, 2.12, 1.32, 0.84, 0.15, 0.68, -0.12],
  [4.38, 1.78, 1.68, 0.74, 0.14, 0.60, -0.16],
  [5.64, 2.38, 0.88, 0.80, 0.15, 0.64, -0.10],
];

export const sporemother: Part[] = [
  // ---- 1. Richly Fluted 12-Ribbed Stalk & Undulating Mycelium Annulus Collar (32 parts) ----
  // Tapered octagonal stalk core (0° + 45° rotated courses eliminate boxy square column)
  B(2.14, 1.72, 2.14, 0, 1.85, 0, SP_TEAL, { o: [0, 0.26, 0], t: PAT.blotches, a: 'breath', k: 0.7, n: 'stalk' }),
  B(2.14, 1.66, 2.14, 0, 0, 0, SP_TEAL2, { o: [0, 0.24, 0], r: [0, 0.7854, 0], t: PAT.streaks, par: 'stalk' }),
  B(1.74, 1.06, 1.74, 0, 0, 0, SP_PALE, { o: [0, -0.78, 0], t: PAT.streaks, par: 'stalk' }),
  B(1.74, 1.02, 1.74, 0, 0, 0, mixCol(SP_PALE, SP_TEAL, 0.32), { o: [0, -0.78, 0], r: [0, 0.7854, 0], t: PAT.streaks, par: 'stalk' }),
  B(1.28, 0.48, 1.28, 0, 0, 0, SP_PALE2, { o: [0, -1.40, 0], t: PAT.streaks, par: 'stalk' }),
  B(1.28, 0.46, 1.28, 0, 0, 0, SP_TEAL2, { o: [0, -1.40, 0], r: [0, 0.7854, 0], t: PAT.streaks, par: 'stalk' }),

  // 12 organic vertical fluted stalk ribs flaring upward toward the annulus collar
  ...ring(12, (c, sn, i) => {
    const ang = (i / 12) * TAU;
    const ridge = i % 2 === 0;
    const rad = ridge ? 1.12 : 1.06;
    return B(ridge ? 0.28 : 0.22, ridge ? 2.12 : 1.98, ridge ? 0.24 : 0.20, 0, 0, 0, ridge ? SP_TEAL_HI : SP_TEAL2, {
      o: [r3(c * rad), 0.04, r3(sn * rad)],
      r: [0, r3(-ang), -0.14],
      t: PAT.streaks,
      par: 'stalk',
    });
  }),

  // Octagonal inner annulus deck + 12 undulating ruffled mycelium collar frills
  B(2.74, 0.20, 2.74, 0, 0, 0, SP_ANN, { o: [0, 1.16, 0], t: PAT.blotches, par: 'stalk' }),
  B(2.74, 0.18, 2.74, 0, 0, 0, SP_ANN2, { o: [0, 1.15, 0], r: [0, 0.7854, 0], t: PAT.blotches, par: 'stalk' }),
  ...ring(12, (c, sn, i) => {
    const ang = (i / 12) * TAU;
    const wave = i % 2;
    return B(0.74, 0.13, 0.86, 0, 0, 0, wave ? SP_ANN : mixCol(SP_ANN2, SP_TEAL_HI, 0.30), {
      o: [r3(c * 1.46), r3(1.04 - wave * 0.10), r3(sn * 1.46)],
      r: [0, r3(-ang), r3(-0.44 - wave * 0.18)],
      t: PAT.streaks,
      par: 'stalk',
    });
  }),

  // ---- 2. Octagonal/12-Sided Domed Cathedral Mushroom Cap & 16 Radial Gill Lamellae (58 parts) ----
  // Octagonal glowing gill ceiling ('cap' pivot at world y = 3.40)
  B(3.92, 0.24, 3.92, 0, 3.40, 0, SP_GILL, { e: 0.36, t: PAT.bands, a: 'bob', k: 0.5, n: 'cap' }),
  B(3.92, 0.22, 3.92, 0, 0, 0, mixCol(SP_GILL, SP_TEAL, 0.22), { o: [0, 0.01, 0], r: [0, 0.7854, 0], e: 0.34, t: PAT.bands, par: 'cap' }),

  // 16 glowing radial gill lamellae (alternating deep primary & recessed secondary gills)
  ...ring(16, (c, sn, i) => {
    const ang = (i / 16) * TAU;
    const major = i % 2 === 0;
    const rad = major ? 1.56 : 1.78;
    return B(major ? 2.18 : 1.66, major ? 0.30 : 0.24, major ? 0.11 : 0.09, 0, 0, 0, major ? SP_GILL : mixCol(SP_GILL, SP_GLOW, 0.45), {
      o: [r3(c * rad), major ? -0.05 : -0.03, r3(sn * rad)],
      r: [0, r3(-ang), -0.08],
      e: major ? 0.42 : 0.36,
      t: PAT.bands,
      par: 'cap',
    });
  }),

  // Octagonal inner dome courses (0° + 45° rotated pairs eliminate square ziggurat corners)
  B(4.64, 0.48, 4.64, 0, 0, 0, SP_CAP1, { o: [0, 0.54, 0], t: PAT.blotches, par: 'cap' }),
  B(4.64, 0.46, 4.64, 0, 0, 0, dark(SP_CAP1, 0.90), { o: [0, 0.54, 0], r: [0, 0.7854, 0], t: PAT.blotches, par: 'cap' }),
  B(3.74, 0.52, 3.74, 0, 0, 0, SP_CAP2, { o: [0, 1.08, 0], t: PAT.blotches, par: 'cap' }),
  B(3.74, 0.50, 3.74, 0, 0, 0, mixCol(SP_CAP1, SP_CAP2, 0.55), { o: [0, 1.08, 0], r: [0, 0.7854, 0], t: PAT.blotches, par: 'cap' }),
  B(2.58, 0.48, 2.58, 0, 0, 0, SP_CAP3, { o: [0, 1.62, 0], t: PAT.blotches, par: 'cap' }),
  B(2.58, 0.46, 2.58, 0, 0, 0, mixCol(SP_CAP2, SP_CAP3, 0.55), { o: [0, 1.62, 0], r: [0, 0.7854, 0], t: PAT.blotches, par: 'cap' }),
  B(1.42, 0.34, 1.42, 0, 0, 0, SP_CAP4, { o: [0, 2.04, 0], t: PAT.blotches, par: 'cap' }),
  B(1.42, 0.32, 1.42, 0, 0, 0, SP_CAP3, { o: [0, 2.04, 0], r: [0, 0.7854, 0], t: PAT.blotches, par: 'cap' }),

  // 12-sided pitched scalloped rim lappets (drooping curved umbrella brim)
  ...ring(12, (c, sn, i) => {
    const ang = (i / 12) * TAU;
    const alt = i % 2;
    return B(1.16, 0.30, 1.56, 0, 0, 0, alt ? SP_RIM : dark(SP_CAP1, 0.84), {
      o: [r3(c * 2.74), r3(0.28 + alt * 0.07), r3(sn * 2.74)],
      r: [0, r3(-ang), r3(-0.34 - alt * 0.06)],
      t: PAT.blotches,
      par: 'cap',
    });
  }),

  // 12-sided pitched mid-slope canopy plates (sculpting curved parabolic dome shoulders)
  ...ring(12, (_c, _sn, i) => {
    const ang = ((i + 0.5) / 12) * TAU;
    const c = Math.cos(ang), sn = Math.sin(ang);
    return B(1.32, 0.28, 1.24, 0, 0, 0, i % 2 === 0 ? SP_CAP1 : SP_CAP2, {
      o: [r3(c * 2.02), 1.02, r3(sn * 2.02)],
      r: [0, r3(-ang), -0.58],
      t: PAT.blotches,
      par: 'cap',
    });
  }),

  // 8-sided pitched upper crown canopy plates (smooth tapered apex dome)
  ...ring(8, (c, sn, i) => {
    const ang = (i / 8) * TAU;
    return B(1.08, 0.24, 1.04, 0, 0, 0, i % 2 === 0 ? SP_CAP3 : SP_CAP4, {
      o: [r3(c * 1.10), 1.72, r3(sn * 1.10)],
      r: [0, r3(-ang), -0.44],
      t: PAT.blotches,
      par: 'cap',
    });
  }),

  // ---- 3. Luminous Spore Spots, Warty Cap Ridges & Parasitic Shelf-Fungi Brackets (22 parts) ----
  ...SPOTS.map(([ang, rad, y, slope, s], i) =>
    B(s, 0.11, s, 0, 0, 0, i % 3 === 0 ? mixCol(SP_SPOT, SP_GLOW, 0.36) : SP_SPOT, {
      o: [r3(Math.cos(ang) * rad), y, r3(Math.sin(ang) * rad)],
      r: [0, r3(-ang), -slope],
      e: i % 3 === 0 ? 0.52 : 0.46,
      par: 'cap',
    }),
  ),
  ...WARTS.map(([ang, rad, y, slope, sx, sy, sz], i) =>
    B(sx, sy, sz, 0, 0, 0, i % 2 === 0 ? SP_RIM : dark(SP_CAP1, 0.88), {
      o: [r3(Math.cos(ang) * rad), y, r3(Math.sin(ang) * rad)],
      r: [0, r3(-ang), -slope],
      t: PAT.blotches,
      par: 'cap',
    }),
  ),
  ...SHELVES.flatMap(([ang, rad, y, sx, sy, sz, pitch], i) => {
    const ox = r3(Math.cos(ang) * rad), oz = r3(Math.sin(ang) * rad);
    return [
      B(sx, sy, sz, 0, 0, 0, i % 2 === 1 ? mixCol(SP_SHELF, SP_CAP2, 0.35) : SP_SHELF, {
        o: [ox, y, oz], r: [0, r3(-ang), pitch], t: PAT.bands, par: 'cap',
      }),
      B(r3(sx * 0.82), 0.08, r3(sz * 0.82), 0, 0, 0, SP_GILL, {
        o: [ox, r3(y - 0.10), oz], r: [0, r3(-ang), pitch], e: 0.38, par: 'cap',
      }),
    ];
  }),

  // ---- 4. Flowing Two-Segment Spore Veil Tipped with Glowing Dew-Spores (30 parts, par: 'cap') ----
  ...ring(10, (c, sn, i) => {
    const len1 = 0.96 + (i % 3) * 0.12;
    const len2 = 0.78 + ((i + 1) % 3) * 0.10;
    return [
      B(0.16, len1, 0.16, r3(c * 2.68), 0.12, r3(sn * 2.68), SP_VEIL, {
        o: [0, r3(-len1 / 2), 0], t: PAT.streaks, a: 'tendril', ap: r3(i * 0.63), par: 'cap', n: 'veil' + i,
      }),
      B(0.11, len2, 0.11, 0, r3(-len1), 0, SP_VEIL2, {
        o: [0, r3(-len2 / 2), 0], t: PAT.streaks, a: 'tendril2', ap: r3(i * 0.63 + 0.85), par: 'veil' + i, n: 'veilB' + i,
      }),
      B(0.22, 0.26, 0.22, 0, 0, 0, i % 2 ? SP_GLOW : SP_SPOT, {
        o: [0, r3(-len2 - 0.10), 0], r: [0.35, r3(i * 0.6), 0.35], e: 0.52, t: PAT.crystal, par: 'veilB' + i,
      }),
    ];
  }).flat(),

  // ---- 5. Multi-Jointed Tentacle Arms with Suction-Nodes & Flanged Spore-Mace Tips (24 parts) ----
  ...sym([
    B(0.46, 1.26, 0.46, -1.42, 0.96, 0.16, SP_TEAL2, { o: [0, -0.62, 0], t: PAT.streaks, a: 'armA', par: 'stalk', n: 'arm' }),
    B(0.64, 0.32, 0.64, 0, 0, 0, SP_TEAL, { o: [0, -0.10, 0], r: [0, 0.7854, 0.18], t: PAT.blotches, par: 'arm' }),
    B(0.22, 1.06, 0.24, 0, 0, 0, SP_CAP1, { o: [-0.18, -0.60, -0.14], r: [0, 0.50, 0.08], t: PAT.blotches, par: 'arm' }),
    B(0.16, 0.22, 0.22, 0, 0, 0, SP_GILL, { o: [-0.26, -0.52, 0.10], e: 0.48, par: 'arm' }),
    B(0.14, 0.20, 0.20, 0, 0, 0, SP_GILL, { o: [-0.24, -0.94, 0.12], e: 0.48, par: 'arm' }),
    // Forearm tentacle (bottom bound = -0.64 - 1.28/2 = -1.28; all par: 'fore' children keep y0 >= -1.20)
    B(0.34, 1.28, 0.34, 0, -1.24, 0, SP_TEAL, { o: [0, -0.64, 0], t: PAT.streaks, a: 'foreA', par: 'arm', n: 'fore' }),
    B(0.14, 0.18, 0.18, 0, 0, 0, SP_GILL, { o: [-0.20, -0.38, 0.09], e: 0.50, par: 'fore' }),
    B(0.13, 0.16, 0.16, 0, 0, 0, SP_GILL, { o: [-0.18, -0.74, 0.09], e: 0.50, par: 'fore' }),
    B(0.52, 0.24, 0.52, 0, 0, 0, SP_CAP1, { o: [0, -0.98, 0], r: [0, 0.7854, 0], t: PAT.blotches, par: 'fore' }),
    B(0.54, 0.54, 0.54, 0, 0, 0, SP_GLOW, { o: [0, -1.20, 0], r: [0.35, 0.7854, 0.35], e: 0.54, t: PAT.blotches, par: 'fore' }),
    B(0.76, 0.36, 0.16, 0, 0, 0, SP_CAP2, { o: [0, -1.16, 0], r: [0, 0.35, 0], t: PAT.bands, par: 'fore' }),
    B(0.16, 0.36, 0.76, 0, 0, 0, SP_CAP2, { o: [0, -1.16, 0], r: [0, 0.35, 0], t: PAT.bands, par: 'fore' }),
  ], 2),

  // ---- 6. Asymmetric Cluster of 6 Pulsing Brood Sacs in Dark Mycelium Webbing (12 parts) ----
  ...BROOD.flatMap(([x, y, z, sx, sy, sz, c, ap], i) => [
    B(sx, sy, sz, x, y, z, c, { e: i % 2 === 0 ? 0.38 : 0.33, t: PAT.blotches, a: 'pulse', ap, par: 'stalk' }),
    B(r3(sx + 0.10), 0.14, r3(sz + 0.08), 0, 0, 0, SP_WEB, {
      o: [x, r3(y - 0.06), z], r: [0.18, r3(i * 0.5), (i % 2 ? 1 : -1) * 0.34], t: PAT.streaks, par: 'stalk',
    }),
  ]),

  // ---- 7. Phase 1-2 Gnarled Root-Mass & Phase 3 Torn Oozing Stumps + Whip-Tendrils (42 parts) ----
  ...ring(6, (c, sn, i) => {
    const rx = r3(c * 0.78 - sn * 0.18);
    const rz = r3(sn * 0.78 + c * 0.18);
    return [
      B(0.38, 1.24, 0.38, rx, -1.32, rz, SP_ROOT1, {
        o: [0, -0.62, 0], r: [r3(sn * 0.14), r3(i * 0.6), r3(-c * 0.14)], t: PAT.streaks, a: 'tendril', ap: r3(i * 1.15), ph: [0, 1], par: 'stalk', n: 'root' + i,
      }),
      B(0.22, 1.28, 0.22, 0, -1.16, 0, SP_ROOT2, {
        o: [0, -0.64, 0], r: [r3(-sn * 0.20), r3(i * 1.1), r3(c * 0.20)], t: PAT.streaks, a: 'tendril2', ap: r3(i * 1.15 + 0.9), ph: [0, 1], par: 'root' + i,
      }),
      B(0.40, 0.56, 0.40, rx, -1.32, rz, SP_ROOT1, {
        o: [0, -0.24, 0], r: [r3(sn * 0.24), r3(i * 0.8), r3(-c * 0.24)], t: PAT.streaks, ph: [2, 2], par: 'stalk',
      }),
      B(0.28, 0.22, 0.28, rx, -1.32, rz, SP_GLOW, {
        o: [0, -0.58, 0], e: 0.55, a: 'pulse', ap: r3(i * 1.05), ph: [2, 2], par: 'stalk',
      }),
      B(0.16, 0.42, 0.16, r3(rx * 1.15), -1.30, r3(rz * 1.15), SP_ROOT2, {
        o: [0, -0.22, 0], r: [r3(sn * 0.42), r3(i * 0.9), r3(-c * 0.42)], t: PAT.streaks, ph: [2, 2], par: 'stalk',
      }),
    ];
  }).flat(),
  ...ring(6, (_c, _sn, i) => {
    const ang = (i / 6) * TAU + 0.52;
    const c = Math.cos(ang), sn = Math.sin(ang);
    return [
      B(0.16, 1.24, 0.16, r3(c * 0.96), -1.02, r3(sn * 0.96), SP_FISS, {
        o: [0, -0.60, 0], r: [0, r3(-ang), -0.48], e: 0.55, t: PAT.crystal, a: 'tendril', k: 1.4, ap: r3(i * 1.05), ph: [2, 2], par: 'stalk', n: 'whip' + i,
      }),
      B(0.11, 0.94, 0.11, 0, -1.12, 0, SP_GLOW, {
        o: [0, -0.46, 0], r: [0, r3(-ang), -0.28], e: 0.55, t: PAT.crystal, a: 'tendril2', k: 1.4, ap: r3(i * 1.05 + 0.7), ph: [2, 2], par: 'whip' + i,
      }),
    ];
  }).flat(),

  // ---- 8. Phase 2-3 Curved Cap Split-Fissures & Blooming Crown Spore Vents (14 parts, par: 'cap') ----
  ...ring(6, (_c, _sn, i) => {
    const ang = (i / 6) * TAU + 0.26;
    return B(1.54, 0.16, 0.18, 0, 0, 0, SP_FISS, {
      o: [r3(Math.cos(ang) * 2.09), 1.13, r3(Math.sin(ang) * 2.09)],
      r: [0, r3(-ang), -0.58],
      e: 0.50,
      t: PAT.crystal,
      ph: [1, 2],
      par: 'cap',
    });
  }),
  B(1.56, 0.13, 0.22, 0, 0, 0, SP_FISS, { o: [0, 2.22, 0], e: 0.50, t: PAT.crystal, ph: [1, 2], par: 'cap' }),
  B(0.22, 0.13, 1.56, 0, 0, 0, SP_FISS, { o: [0, 2.22, 0], e: 0.50, t: PAT.crystal, ph: [1, 2], par: 'cap' }),
  ...ring(6, (_c, _sn, i) => {
    const ang = (i / 6) * TAU + 0.52;
    const c = Math.cos(ang), sn = Math.sin(ang);
    return B(0.30, 0.72, 0.30, r3(c * 1.04), 1.94, r3(sn * 1.04), i % 2 === 0 ? SP_CHIM : mixCol(SP_CHIM, SP_GILL, 0.42), {
      o: [0, 0.34, 0], r: [0, r3(-ang), -0.34], e: 0.56, t: PAT.crystal, a: 'bloom', ap: r3(i * 1.05), ph: [1, 2], par: 'cap',
    });
  }),

  // ---- 9. Orbiting Bioluminescent Spore-Crystals (10 parts) ----
  ...[0, 1, 2, 3, 4, 5].map((i) =>
    B(0.36, 0.46, 0.36, 0, 2.38, 0, i % 2 ? SP_ORB : SP_GLOW, {
      o: [3.85, r3(Math.sin(i * 1.8) * 0.72), 0], r: [0.55, 0.65, 0.30], e: 0.52, t: PAT.crystal, a: 'halo', ap: r3(i * (TAU / 6)),
    }),
  ),
  ...[0, 1, 2, 3].map((i) =>
    B(0.28, 0.36, 0.28, 0, 3.35, 0, i % 2 ? SP_CHIM : SP_GLOW, {
      o: [2.68, r3(Math.cos(i * 1.9) * 0.45), 0], r: [0.40, 0.80, 0.50], e: 0.56, t: PAT.crystal, a: 'orbitY', k: 1.5, ap: r3(i * 1.5708), ph: [1, 2],
    }),
  ),
];
