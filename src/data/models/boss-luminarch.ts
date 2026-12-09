import { B, PAT, dark, mixCol, ring, sym, type Part } from './shared';

// Ratan (b_luminarch): The Luminarch — blazing star-core with vertical void iris hung inside a
// faceted gothic crystal gate, ringed by gyroscopic astrolabes, focusing prism lances, and a sunburst wheel.
const LM0 = 0xebe6ff;
const LM1 = 0xd8d0f6;
const LM2 = 0xb4a4ea;
const LM3 = dark(LM2, 0.76);
const LM_D = 0x5a46a8;
const LM_DD = dark(LM_D, 0.54);
const VOID = 0x160e2e;
const VOID_IN = 0x070412;

const WHITE = 0xffffff;
const CORE = 0xf6f2ff;
const MAG = 0xf06ce2;
const CYAN = 0x5ab8ff;
const GOLD = 0xffe262;
const ROSE = mixCol(MAG, WHITE, 0.42);
const AQUA = mixCol(CYAN, WHITE, 0.36);
const GOLD_HI = mixCol(GOLD, WHITE, 0.45);
const GOLD_LAV = mixCol(GOLD, LM1, 0.42);
const LANCE_COLS = [MAG, CYAN, GOLD] as const;
const RAY_COLS = [GOLD, MAG, CYAN, GOLD, CYAN, MAG] as const;
const PETAL_COLS = [MAG, CYAN, GOLD, ROSE] as const;

const CY = 2.8;

/** Tilted octagonal crystal astrolabe ring rigidly bound to a single rotating joint. */
function astrolabeRing(
  name: string,
  radius: number,
  tiltX: number,
  thick: number,
  height: number,
  anim: string,
  k: number | undefined,
  cols: readonly [number, number],
  em: readonly [number, number],
): Part[] {
  const apothem = radius * Math.cos(Math.PI / 8);
  const sideLen = 2 * radius * Math.sin(Math.PI / 8) + thick * 0.35;
  const sinT = Math.sin(tiltX), cosT = Math.cos(tiltX);
  return ring(8, (_c, _s, i) => {
    const phi = (i + 0.5) * (Math.PI / 4);
    const x = apothem * Math.cos(phi);
    const z0 = apothem * Math.sin(phi);
    const y = -z0 * sinT;
    const z = z0 * cosT;
    const col = cols[i % 2], e = em[i % 2];
    return i === 0
      ? B(thick, height, sideLen, 0, CY, 0, col, { o: [x, y, z], r: [tiltX, -phi, 0], e, t: PAT.crystal, a: anim, k, n: name })
      : B(thick, height, sideLen, x, y, z, col, { r: [tiltX, -phi, 0], e, t: PAT.crystal, par: name });
  });
}

/** Nested hexagonal crystal cage orbiting tightly around the star-core. */
function coreCage(): Part[] {
  const apothem = 1.18;
  const sideLen = 2 * apothem * Math.tan(Math.PI / 6) + 0.04;
  const tiltY = 0.32;
  const cosT = Math.cos(tiltY), sinT = Math.sin(tiltY);
  return ring(6, (_c, _s, i) => {
    const phi = (i + 0.5) * (Math.PI / 3);
    const x0 = apothem * Math.cos(phi);
    const y = apothem * Math.sin(phi);
    const x = x0 * cosT;
    const z = -x0 * sinT;
    const col = i % 2 ? ROSE : MAG;
    return i === 0
      ? B(0.085, sideLen, 0.085, 0, 0, 0, col, { o: [x, y, z], r: [0, tiltY, phi], e: 0.72, t: PAT.crystal, a: 'orbitX', par: 'core', n: 'cage' })
      : B(0.085, sideLen, 0.085, x, y, z, col, { r: [0, tiltY, phi], e: 0.72, t: PAT.crystal, par: 'cage' });
  });
}

export const luminarch: Part[] = [
  // ---- Blazing Star-Core (faceted polyhedron, pulsing light spikes, dark-void vertical iris, nested cage) ----
  B(1.06, 1.06, 1.06, 0, CY, 0, CORE, { r: [0.62, 0.79, 0], e: 0.95, t: PAT.crystal, a: 'bob', n: 'core' }),
  B(0.92, 0.92, 0.92, 0, 0, 0, mixCol(CORE, GOLD, 0.28), { r: [-0.62, 0.39, 0.79], e: 0.9, t: PAT.crystal, par: 'core' }),
  B(0.74, 1.26, 0.74, 0, 0, 0, GOLD, { r: [0, 0.79, 0], e: 0.95, t: PAT.crystal, a: 'pulse', par: 'core' }),
  // Cardinal & diagonal white-gold light spikes
  B(2.26, 0.24, 0.24, 0, 0, 0, WHITE, { e: 1, a: 'pulse', par: 'core' }),
  B(0.24, 2.44, 0.24, 0, 0, 0, WHITE, { e: 1, a: 'pulse', ap: 0.5, par: 'core' }),
  B(0.24, 0.24, 2.04, 0, 0, 0, WHITE, { e: 1, a: 'pulse', ap: 1.0, par: 'core' }),
  B(1.66, 0.14, 0.14, 0, 0, 0, GOLD, { r: [0, 0, 0.79], e: 0.95, a: 'pulse', ap: 1.6, par: 'core' }),
  B(1.66, 0.14, 0.14, 0, 0, 0, GOLD, { r: [0, 0, -0.79], e: 0.95, a: 'pulse', ap: 2.2, par: 'core' }),
  B(0.14, 1.56, 0.14, 0, 0, 0, GOLD_HI, { r: [0.79, 0, 0], e: 0.95, a: 'pulse', ap: 2.8, par: 'core' }),
  // Stark dark-void vertical iris slit framed by white-gold edge glints
  B(0.19, 0.86, 0.14, 0, 0, 0, VOID, { o: [0, 0, 1.04], par: 'core' }),
  B(0.09, 0.62, 0.1, 0, 0, 0, VOID_IN, { o: [0, 0, 1.09], par: 'core' }),
  B(0.055, 0.92, 0.08, 0, 0, 0, GOLD, { o: [-0.14, 0, 1.05], e: 1, par: 'core' }),
  B(0.055, 0.92, 0.08, 0, 0, 0, GOLD, { o: [0.14, 0, 1.05], e: 1, par: 'core' }),
  B(0.07, 0.18, 0.08, 0, 0, 0, WHITE, { o: [0, 0.52, 1.06], e: 1, par: 'core' }),
  B(0.07, 0.18, 0.08, 0, 0, 0, WHITE, { o: [0, -0.52, 1.06], e: 1, par: 'core' }),
  // Inner nested violet-pink crystal cage
  ...coreCage(),

  // ---- Cathedral Crystal Gate (spreads dramatically apart with boss phase via 'arch') ----
  ...sym([
    // Faceted main crystal pylon shaft with chamfered sleeve, rune groove, and vertical conduits
    B(0.68, 2.55, 0.68, 0, CY, 0, LM2, { o: [-1.95, -0.15, 0], e: 0.14, t: PAT.crystal, a: 'arch' }),
    B(0.56, 2.28, 0.56, 0, CY, 0, LM3, { o: [-1.95, -0.15, 0], r: [0, 0.79, 0], e: 0.1, t: PAT.crystal, a: 'arch' }),
    B(0.32, 2.26, 0.1, 0, CY, 0, LM_DD, { o: [-1.95, -0.15, 0.33], t: PAT.runes, a: 'arch' }),
    B(0.14, 2.18, 0.08, 0, CY, 0, WHITE, { o: [-1.95, -0.15, 0.38], e: 1, a: 'arch' }),
    B(0.14, 2.08, 0.08, 0, CY, 0, LM1, { o: [-1.95, -0.15, -0.37], e: 0.72, a: 'arch' }),
    B(0.12, 2.04, 0.22, 0, CY, 0, GOLD_LAV, { o: [-1.58, -0.15, 0], e: 0.52, t: PAT.plate, a: 'arch' }),
    // Stepped obsidian-violet capital plinth & crystal spire finial
    B(1.02, 0.36, 1.02, 0, CY, 0, LM_D, { o: [-1.95, 1.24, 0], t: PAT.plate, a: 'arch' }),
    B(0.84, 0.2, 0.84, 0, CY, 0, LM_DD, { o: [-1.95, 1.48, 0], t: PAT.runes, a: 'arch' }),
    B(0.46, 0.74, 0.46, 0, CY, 0, MAG, { o: [-1.95, 1.92, 0], r: [0, 0.79, 0], e: 0.65, t: PAT.crystal, a: 'arch' }),
    // Stepped obsidian-violet base plinth & hanging cyan stalactite finial
    B(1.04, 0.38, 1.04, 0, CY, 0, LM_D, { o: [-1.95, -1.56, 0], t: PAT.plate, a: 'arch' }),
    B(0.82, 0.22, 0.82, 0, CY, 0, LM_DD, { o: [-1.95, -1.84, 0], t: PAT.runes, a: 'arch' }),
    B(0.36, 0.76, 0.36, 0, CY, 0, CYAN, { o: [-1.95, -2.26, 0], r: [0, 0.79, 0], e: 0.6, t: PAT.crystal, a: 'arch' }),
    // Outer crystal flying-buttress fins & floating miniature crystal obelisk
    B(0.3, 1.88, 0.34, 0, CY, 0, MAG, { o: [-2.74, 0.48, -0.18], r: [0, 0, 0.24], e: 0.46, t: PAT.crystal, a: 'arch' }),
    B(0.76, 0.22, 0.32, 0, CY, 0, LM_D, { o: [-2.36, 0.14, -0.12], r: [0, 0, -0.28], t: PAT.plate, a: 'arch' }),
    B(0.24, 1.18, 0.28, 0, CY, 0, CYAN, { o: [-2.68, -0.94, -0.16], r: [0, 0, -0.22], e: 0.5, t: PAT.crystal, a: 'arch' }),
    B(0.26, 1.12, 0.26, 0, CY, 0, LM1, { o: [-3.12, -0.12, -0.24], r: [0, 0.79, 0.08], e: 0.35, t: PAT.crystal, a: 'arch' }),
    B(0.14, 1.44, 0.14, 0, CY, 0, GOLD, { o: [-3.12, -0.12, -0.24], r: [0, 0.79, 0.08], e: 0.85, t: PAT.crystal, a: 'arch' }),
    // Slanted double-layered gothic crystal arch lintels & crocket spire
    B(2.38, 0.44, 0.52, 0, CY, 0, LM2, { o: [-0.98, 2.1, 0], r: [0, 0, 0.6], e: 0.16, t: PAT.crystal, a: 'arch' }),
    B(1.96, 0.24, 0.38, 0, CY, 0, LM_D, { o: [-0.94, 1.82, 0], r: [0, 0, 0.6], t: PAT.plate, a: 'arch' }),
    B(2.04, 0.13, 0.2, 0, CY, 0, LM0, { o: [-0.98, 2.34, 0.14], r: [0, 0, 0.6], e: 0.85, t: PAT.crystal, a: 'arch' }),
    B(0.24, 0.68, 0.24, 0, CY, 0, CYAN, { o: [-1.18, 2.58, -0.04], r: [0, 0.79, -0.35], e: 0.55, t: PAT.crystal, a: 'arch' }),
    // Floating lower threshold crystal brackets
    B(1.36, 0.28, 0.34, 0, CY, 0, LM3, { o: [-1.06, -1.82, 0], r: [0, 0, -0.42], e: 0.22, t: PAT.crystal, a: 'arch' }),
    B(0.22, 0.48, 0.22, 0, CY, 0, MAG, { o: [-0.62, -2.14, 0.08], r: [0, 0.79, 0.2], e: 0.65, t: PAT.crystal, a: 'arch' }),
  ]),
  // Multi-faceted golden-prismatic Keystone & obsidian-violet bezel cradle
  B(0.76, 0.76, 0.68, 0, CY, 0, GOLD, { o: [0, 2.86, 0], r: [0, 0, 0.79], e: 0.95, t: PAT.crystal, a: 'arch' }),
  B(0.92, 0.3, 0.78, 0, CY, 0, LM_D, { o: [0, 2.64, 0], t: PAT.runes, a: 'arch' }),
  B(0.22, 1.28, 0.22, 0, CY, 0, WHITE, { o: [0, 3.22, 0], r: [0, 0.79, 0], e: 1, t: PAT.crystal, a: 'arch' }),
  B(0.42, 0.42, 0.14, 0, CY, 0, WHITE, { o: [0, 2.86, 0.38], r: [0, 0, 0.79], e: 0.95, a: 'arch' }),
  B(0.42, 0.42, 0.14, 0, CY, 0, MAG, { o: [0, 2.86, -0.38], r: [0, 0, 0.79], e: 0.85, a: 'arch' }),
  // Lower suspended pendulum drop crystal
  B(0.36, 0.54, 0.36, 0, CY, 0, CYAN, { o: [0, -2.08, 0], r: [0, 0.79, 0], e: 0.65, t: PAT.crystal, a: 'arch' }),
  B(0.16, 0.78, 0.16, 0, CY, 0, GOLD, { o: [0, -2.1, 0], e: 0.9, a: 'arch' }),
  // Levitating crown shards flaring outward on attacks
  B(0.16, 0.54, 0.16, 0, CY, 0, WHITE, { o: [0, 4.02, 0], r: [0, 0.79, 0], e: 0.95, t: PAT.crystal, a: 'bloom' }),
  ...sym([
    B(0.2, 0.6, 0.2, 0, CY, 0, GOLD, { o: [-0.56, 3.66, 0.04], r: [0, 0.79, 0.34], e: 0.85, t: PAT.crystal, a: 'bloom', ap: 0.4 }),
    B(0.18, 0.52, 0.18, 0, CY, 0, MAG, { o: [-1.06, 3.3, -0.06], r: [0, 0.79, 0.64], e: 0.75, t: PAT.crystal, a: 'bloom', ap: 0.8 }),
  ]),

  // ---- Focusing Prism Array (8 multi-piece crystal lances tilting into a laser barrel when aiming) ----
  ...ring(8, (_c, _s, i) => {
    const ap = i * 0.7854;
    const col = LANCE_COLS[i % 3];
    return [
      B(0.36, 1.48, 0.36, 0, CY, 0, col, { o: [2.48, 0, 0], r: [0, 0.79, 0], e: 0.55, t: PAT.crystal, a: 'halo', ap }),
      B(0.15, 1.9, 0.15, 0, CY, 0, WHITE, { o: [2.48, 0, 0], e: 0.95, a: 'halo', ap }),
      B(0.46, 0.28, 0.46, 0, CY, 0, LM_D, { o: [2.48, 0.42, 0], r: [0, 0.79, 0], t: PAT.plate, a: 'halo', ap }),
    ];
  }).flat(),

  // ---- Gyroscopic Counter-Rotating Astrolabe Rings ----
  ...astrolabeRing('astro1', 1.66, 0.46, 0.1, 0.12, 'orbitY', 0.85, [LM1, GOLD_LAV], [0.45, 0.72]),
  ...astrolabeRing('astro2', 2.08, -0.52, 0.09, 0.13, 'spin2', undefined, [LM1, AQUA], [0.42, 0.68]),

  // ---- Sunburst Wheel of Crystal Rays & Inner Sacred Halo ----
  ...ring(12, (_c, _s, i) => {
    const major = i % 2 === 0;
    const col = major ? RAY_COLS[(i / 2) | 0] : (i % 4 === 1 ? ROSE : AQUA);
    return B(
      major ? 0.2 : 0.14,
      major ? 1.82 : 1.24,
      0.16,
      0, CY, -0.72,
      col,
      { o: [0, major ? 2.52 : 2.16, 0], e: major ? 0.72 : 0.56, t: PAT.crystal, a: 'seal', k: 0.32, ap: (i * 0.5236) / 0.32 },
    );
  }),
  ...ring(6, (_c, _s, i) =>
    B(1.52, 0.1, 0.1, 0, CY, -0.62, i % 2 ? LM1 : GOLD_LAV, {
      o: [0, 1.46, 0], e: 0.52, t: PAT.crystal, a: 'seal', k: -0.22, ap: (i * 1.0472) / -0.22,
    }),
  ),

  // ---- Phase 2 Escalations (inner blooming petals & outer igniting crown shards) ----
  ...ring(8, (c, s, i) => {
    const angle = (i / 8) * 6.2832;
    return B(0.22, 0.94, 0.14, 0, CY, -0.24, PETAL_COLS[i % 4], {
      o: [1.56 * c, 1.56 * s, 0],
      r: [0, 0, angle - 1.5708],
      e: 0.82,
      t: PAT.crystal,
      a: 'bloom',
      ap: i * 0.4,
      ph: [1, 2],
    });
  }),
  ...sym([
    B(0.22, 0.94, 0.22, 0, CY, 0, GOLD, { o: [-2.4, 2.48, 0.08], r: [0, 0.79, 0.42], e: 0.92, t: PAT.crystal, a: 'bloom', ap: 0.6, ph: [1, 2] }),
    B(0.18, 0.8, 0.18, 0, CY, 0, CYAN, { o: [-3.06, 1.66, -0.05], r: [0, 0.79, 0.72], e: 0.88, t: PAT.crystal, a: 'bloom', ap: 1.2, ph: [1, 2] }),
  ]),

  // ---- Phase 3 Escalations (counter-rotating supernova rays & fracturing prism arcs) ----
  ...ring(6, (_c, _s, i) =>
    B(0.16, 2.52, 0.14, 0, CY, -0.88, i % 2 ? WHITE : GOLD_HI, {
      o: [0, 3.24, 0], e: 1, t: PAT.crystal, a: 'seal', k: -0.6, ap: (i * 1.0472 + 0.26) / -0.6, ph: [2, 2],
    }),
  ),
  ...sym([
    B(0.1, 1.14, 0.1, 0, CY, 0, AQUA, { o: [-0.95, 2.78, 0.28], r: [0.15, 0, 0.95], e: 1, a: 'shudder', ap: 0.3, ph: [2, 2] }),
    B(0.1, 1.24, 0.1, 0, CY, 0, WHITE, { o: [-1.45, 0.4, 0.24], r: [0, 0.2, 1.18], e: 1, a: 'shudder', ap: 1.4, ph: [2, 2] }),
    B(0.09, 1.04, 0.09, 0, CY, 0, ROSE, { o: [-1.52, -1.28, 0.22], r: [-0.15, 0, -0.88], e: 0.95, a: 'shudder', ap: 2.5, ph: [2, 2] }),
  ]),

  // ---- Drifting Lower Prism Splinters & Suspended Threshold Shards ----
  B(0.28, 0.62, 0.28, -0.95, 0.86, 0.42, CYAN, { r: [0.32, 0.55, 0.12], e: 0.6, t: PAT.crystal, a: 'drift', ap: 0.4 }),
  B(0.26, 0.56, 0.26, 0.88, 0.76, -0.45, MAG, { r: [0.22, 0.35, 0.45], e: 0.6, t: PAT.crystal, a: 'drift', ap: 1.8 }),
  B(0.24, 0.46, 0.24, 0.05, 0.44, 0.15, GOLD, { r: [0.55, 0.79, 0.25], e: 0.8, t: PAT.crystal, a: 'drift', ap: 3.1 }),
  B(0.2, 0.5, 0.2, -1.35, 0.56, -0.35, LM1, { r: [-0.28, 0.4, -0.35], e: 0.45, t: PAT.crystal, a: 'drift', ap: 4.3 }),
  B(0.22, 0.44, 0.22, 1.28, 0.62, 0.36, GOLD_LAV, { r: [0.4, -0.3, 0.28], e: 0.55, t: PAT.crystal, a: 'drift', ap: 5.2 }),
  B(0.32, 0.22, 0.32, -0.25, 0.94, -0.28, LM_D, { r: [0.18, 0.79, -0.15], t: PAT.plate, a: 'drift', ap: 2.4 }),
  B(0.14, 0.32, 0.14, 0.48, 0.36, -0.08, WHITE, { r: [0.2, 0.79, -0.25], e: 0.95, a: 'drift', ap: 0.9 }),
];
