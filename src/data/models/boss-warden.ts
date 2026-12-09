import { B, PAT, type Part, dark, mixCol, ring, sym } from './shared';

// Kankāl (b_warden): The Pale Warden — towering gothic cathedral bell-robed sentinel of the shade-kind,
// bodied in pale bone-stone and cold blue-white lumenite, faceless beneath a pointed shroud, with articulated
// clapper, hanging keys, sweeping pagoda sleeves, counter-rotating geometric seals, and four iron lanterns.
const ROBE_HI = 0xb4bfd4;
const ROBE1 = 0x9aa6be;
const ROBE2 = 0x7683a0;
const ROBE3 = 0x515d7c;
const ROBE4 = 0x2c3348;
const IRON = dark(ROBE4, 0.72);
const VOID = dark(ROBE4, 0.45);
const PALE = 0xece5d2;
const PALE2 = mixCol(PALE, ROBE2, 0.22);
const WGLOW = 0x6ab8f6;
const WICE = mixCol(WGLOW, 0xffffff, 0.5);
const WCORE = mixCol(WGLOW, 0xffffff, 0.78);
const GOLD = 0xd8b44a;
const GOLD2 = dark(GOLD, 0.76);

export const warden: Part[] = [
  // ---- Cathedral Bell Robe & Articulated Crystal Clapper ----
  B(1.56, 0.72, 1.28, 0, 3.3, 0, ROBE2, { o: [0, -0.34, 0], t: PAT.streaks, a: 'robe', n: 'bell' }),
  B(2.02, 0.68, 1.70, 0, 0, 0, ROBE1, { o: [0, -0.94, 0], t: PAT.streaks, par: 'bell' }),
  B(2.48, 0.66, 2.14, 0, 0, 0, ROBE2, { o: [0, -1.52, 0], t: PAT.streaks, par: 'bell' }),
  B(2.90, 0.56, 2.54, 0, 0, 0, ROBE3, { o: [0, -2.02, 0], t: PAT.streaks, par: 'bell' }),
  B(3.16, 0.30, 2.80, 0, 0, 0, ROBE4, { o: [0, -2.30, 0], t: PAT.plate, par: 'bell' }),
  B(2.56, 0.12, 2.20, 0, 0, 0, VOID, { o: [0, -2.41, 0], t: PAT.speckle, par: 'bell' }),

  // Octagonal fluted corner drapery ribs & side pleats
  ...sym([
    B(0.22, 1.98, 0.44, 0, 0, 0, ROBE1, { o: [-1.06, -1.32, 0.95], r: [0, 0.7854, -0.40], t: PAT.streaks, par: 'bell' }),
    B(0.22, 1.98, 0.44, 0, 0, 0, ROBE2, { o: [-1.06, -1.32, -0.95], r: [0, -0.7854, -0.40], t: PAT.streaks, par: 'bell' }),
    B(0.14, 1.96, 0.44, 0, 0, 0, ROBE_HI, { o: [-1.24, -1.32, 0], r: [0, 0, -0.39], t: PAT.streaks, par: 'bell' }),
  ]),

  // Front & back central liturgical stoles with gilded rune embroidery
  B(0.46, 2.02, 0.10, 0, 0, 0, ROBE_HI, { o: [0, -1.32, 1.08], r: [-0.37, 0, 0], t: PAT.streaks, par: 'bell' }),
  B(0.22, 1.92, 0.06, 0, 0, 0, GOLD, { o: [0, -1.34, 1.13], r: [-0.37, 0, 0], t: PAT.runes, par: 'bell' }),
  B(0.46, 2.02, 0.10, 0, 0, 0, ROBE_HI, { o: [0, -1.32, -1.08], r: [0.37, 0, 0], t: PAT.streaks, par: 'bell' }),

  // Stepped dark iron & gilded cathedral bell bands
  B(1.68, 0.13, 1.40, 0, 0, 0, GOLD, { o: [0, -0.58, 0], t: PAT.plate, par: 'bell' }),
  B(2.58, 0.24, 2.24, 0, 0, 0, ROBE4, { o: [0, -1.50, 0], t: PAT.runes, par: 'bell' }),
  B(2.64, 0.08, 2.30, 0, 0, 0, GOLD, { o: [0, -1.36, 0], t: PAT.plate, par: 'bell' }),
  B(3.24, 0.10, 2.88, 0, 0, 0, GOLD2, { o: [0, -2.36, 0], t: PAT.runes, par: 'bell' }),

  // Hollow glowing lumenite bell mouth rim
  B(3.14, 0.10, 0.16, 0, 0, 0, WGLOW, { o: [0, -2.46, 1.32], e: 0.8, t: PAT.runes, par: 'bell' }),
  B(3.14, 0.10, 0.16, 0, 0, 0, WGLOW, { o: [0, -2.46, -1.32], e: 0.8, t: PAT.runes, par: 'bell' }),
  B(0.16, 0.10, 2.48, 0, 0, 0, WGLOW, { o: [1.49, -2.46, 0], e: 0.8, t: PAT.runes, par: 'bell' }),
  B(0.16, 0.10, 2.48, 0, 0, 0, WGLOW, { o: [-1.49, -2.46, 0], e: 0.8, t: PAT.runes, par: 'bell' }),

  // Phase 2 ignited vertical rune filaments along the bell drape
  ...sym([
    B(0.08, 1.72, 0.08, 0, 0, 0, WGLOW, { o: [-0.46, -1.38, 1.12], r: [-0.37, 0, -0.10], e: 0.9, t: PAT.runes, ph: [1, 2], par: 'bell' }),
    B(0.08, 1.72, 0.08, 0, 0, 0, WGLOW, { o: [-0.46, -1.38, -1.12], r: [0.37, 0, -0.10], e: 0.9, t: PAT.runes, ph: [1, 2], par: 'bell' }),
  ]),

  // Articulated wrought-iron clapper & faceted glowing lumenite crystal heart
  B(0.15, 1.62, 0.15, 0, -0.85, 0, IRON, { o: [0, -0.81, 0], t: PAT.plate, a: 'clap', par: 'bell', n: 'clap' }),
  B(0.36, 0.14, 0.36, 0, 0, 0, GOLD, { o: [0, -1.56, 0], t: PAT.plate, par: 'clap' }),
  B(0.50, 0.56, 0.50, 0, 0, 0, WCORE, { o: [0, -1.94, 0], e: 1, t: PAT.crystal, a: 'pulse', par: 'clap' }),
  B(0.42, 0.42, 0.42, 0, 0, 0, WGLOW, { o: [0, -1.94, 0], r: [0.7854, 0.7854, 0], e: 0.95, t: PAT.crystal, a: 'pulse', par: 'clap' }),
  B(0.22, 0.28, 0.22, 0, 0, 0, WICE, { o: [0, -2.26, 0], r: [0, 0.7854, 0], e: 1, t: PAT.crystal, a: 'pulse', par: 'clap' }),

  // ---- Torso, Chest Reliquary, Bone-Stone Mantle & Stepped Pauldrons ----
  B(1.52, 1.06, 1.04, 0, 3.82, 0, ROBE1, { t: PAT.streaks }),
  B(0.94, 0.84, 0.14, 0, 3.85, 0.50, VOID, { t: PAT.plate }),
  B(0.86, 0.96, 0.20, 0, 3.88, -0.54, PALE2, { t: PAT.plate }),

  // Recessed chest lumenite sigil (aligned with cast height 3.85)
  B(0.36, 0.56, 0.10, 0, 3.85, 0.56, WCORE, { e: 1, t: PAT.crystal, a: 'pulse' }),
  B(0.34, 0.34, 0.08, 0, 3.85, 0.59, WGLOW, { r: [0, 0, 0.7854], e: 0.9, t: PAT.crystal, a: 'pulse' }),
  B(0.96, 0.10, 0.10, 0, 3.85, 0.61, GOLD, { t: PAT.plate }),
  ...sym([
    B(0.10, 0.78, 0.12, -0.46, 3.85, 0.58, GOLD2, { t: PAT.runes }),
  ]),

  // Layered pale bone-stone mantle, high liturgical collar & stepped cathedral pauldrons
  B(2.56, 0.42, 1.44, 0, 4.38, 0, PALE, { t: PAT.plate }),
  B(1.92, 0.26, 1.22, 0, 4.66, -0.04, ROBE3, { t: PAT.plate }),
  B(1.22, 0.62, 0.22, 0, 5.02, -0.58, PALE, { r: [-0.18, 0, 0], t: PAT.plate }),
  B(1.28, 0.10, 0.24, 0, 5.32, -0.62, GOLD, { r: [-0.18, 0, 0], t: PAT.runes }),
  ...sym([
    B(0.24, 0.76, 0.68, -0.74, 4.94, -0.22, PALE2, { r: [-0.12, 0.35, -0.22], t: PAT.plate }),
    B(0.10, 0.74, 0.16, -0.82, 4.96, 0.10, GOLD, { r: [-0.12, 0.35, -0.22] }),
    B(0.78, 0.36, 1.18, -1.42, 4.50, 0, PALE, { r: [0, 0, 0.26], t: PAT.plate }),
    B(0.56, 0.26, 0.96, -1.36, 4.74, -0.02, ROBE4, { r: [0, 0, 0.34], t: PAT.runes }),
    B(0.18, 0.54, 0.86, -1.76, 4.18, 0, ROBE2, { r: [0, 0, 0.14], t: PAT.streaks }),
  ]),

  // Articulated waist key-ring, hanging chains & bone-stone medallion
  B(0.42, 0.42, 0.08, 0.68, 3.36, 0.68, GOLD, { o: [0, -0.24, 0], t: PAT.plate, a: 'sway', k: 0.65, n: 'keys' }),
  B(0.09, 0.68, 0.07, 0, 0, 0, GOLD, { o: [-0.12, -0.78, 0], par: 'keys' }),
  B(0.18, 0.10, 0.07, 0, 0, 0, GOLD, { o: [-0.20, -1.04, 0], par: 'keys' }),
  B(0.09, 0.54, 0.07, 0, 0, 0, PALE, { o: [0.02, -0.70, 0.03], par: 'keys' }),
  B(0.08, 0.44, 0.07, 0, 0, 0, IRON, { o: [0.15, -0.64, -0.02], par: 'keys' }),
  B(0.10, 0.56, 0.10, -0.68, 3.36, 0.68, IRON, { o: [0, -0.28, 0], t: PAT.plate, a: 'tendril', ap: 1.4, n: 'chainL' }),
  B(0.09, 0.52, 0.09, 0, 0, 0, GOLD2, { o: [0, -0.78, 0.02], t: PAT.plate, par: 'chainL' }),
  B(0.22, 0.28, 0.22, 0, 0, 0, WGLOW, { o: [0, -1.16, 0.02], r: [0, 0.7854, 0], e: 0.85, t: PAT.crystal, par: 'chainL' }),
  B(0.32, 0.36, 0.09, 0, 3.32, 0.72, PALE, { o: [0, -0.44, 0], r: [0, 0, 0.7854], t: PAT.runes, a: 'sway', k: 0.45, ap: 2.3 }),

  // ---- Faceless Deep-Hooded Shroud (strictly non-emissive) ----
  B(0.72, 1.04, 0.58, 0, 5.02, 0.12, PALE, { t: PAT.speckle, a: 'head', n: 'head' }),
  B(0.10, 0.92, 0.10, 0, 0, 0, PALE2, { o: [0, 0.02, 0.28], t: PAT.plate, par: 'head' }),
  B(0.94, 1.12, 0.48, 0, 0, 0, VOID, { o: [0, 0.04, -0.10], par: 'head' }),
  B(1.24, 1.32, 1.04, 0, 0, 0, ROBE4, { o: [0, 0.14, -0.36], t: PAT.streaks, par: 'head' }),
  B(0.78, 0.68, 0.74, 0, 0, 0, ROBE4, { o: [0, 0.88, -0.44], r: [-0.36, 0, 0], t: PAT.streaks, par: 'head' }),
  B(0.42, 0.54, 0.42, 0, 0, 0, IRON, { o: [0, 1.20, -0.68], r: [-0.66, 0, 0], t: PAT.streaks, par: 'head' }),
  B(1.06, 0.18, 0.66, 0, 0, 0, ROBE3, { o: [0, 0.64, 0.16], r: [0.16, 0, 0], t: PAT.plate, par: 'head' }),
  B(1.10, 0.07, 0.10, 0, 0, 0, GOLD, { o: [0, 0.59, 0.48], t: PAT.runes, par: 'head' }),
  B(1.08, 0.82, 0.56, 0, 0, 0, ROBE3, { o: [0, -0.22, -0.62], r: [0.22, 0, 0], t: PAT.streaks, par: 'head' }),
  ...sym([
    B(0.18, 1.18, 0.72, 0, 0, 0, ROBE4, { o: [-0.54, 0.04, 0.06], r: [0, 0.14, 0.06], t: PAT.streaks, par: 'head' }),
    B(0.08, 1.08, 0.09, 0, 0, 0, GOLD, { o: [-0.47, 0.04, 0.44], r: [0, 0.14, 0.05], t: PAT.runes, par: 'head' }),
  ]),

  // ---- Sweeping Handless Vestment Sleeves & Draped Pagoda Cuffs ----
  ...sym([
    B(0.54, 1.32, 0.62, -1.46, 4.30, 0, ROBE1, { o: [0, -0.64, 0], t: PAT.streaks, a: 'armA', n: 'arm' }),
    B(0.22, 1.18, 0.52, 0, 0, 0, ROBE2, { o: [-0.26, -0.62, -0.04], r: [0, 0, 0.08], t: PAT.streaks, par: 'arm' }),
    B(0.64, 0.12, 0.72, 0, 0, 0, GOLD, { o: [0, -1.14, 0], t: PAT.runes, par: 'arm' }),
    B(0.84, 1.04, 0.92, 0, -1.28, 0, ROBE2, { o: [0, -0.46, 0], t: PAT.streaks, a: 'foreA', par: 'arm', n: 'fore' }),
    B(0.98, 0.66, 1.04, 0, 0, 0, ROBE3, { o: [0, -0.60, -0.04], t: PAT.streaks, par: 'fore' }),
    B(1.06, 0.10, 1.12, 0, 0, 0, GOLD, { o: [0, -0.72, -0.04], t: PAT.runes, par: 'fore' }),
    B(1.04, 0.12, 1.10, 0, 0, 0, WGLOW, { o: [0, -0.90, -0.04], e: 0.72, t: PAT.runes, par: 'fore' }),
    B(0.10, 0.70, 0.12, 0, 0, 0, WICE, { o: [-0.44, -0.48, 0.22], e: 0.9, t: PAT.crystal, ph: [1, 2], par: 'fore' }),
  ], 1.3),

  // ---- Monumental Counter-Rotating Concentric Lumenite Seals ----
  // Outer geometric square & inscribed diamond halo (lower-right shatters in Phase 3)
  B(4.20, 0.18, 0.16, 0, 4.55, -1.04, WGLOW, { o: [0, 2.02, 0], e: 0.9, t: PAT.runes, a: 'seal', n: 'seal' }),
  B(4.20, 0.18, 0.16, 0, 0, 0, WGLOW, { o: [0, -2.02, 0], e: 0.9, t: PAT.runes, ph: [0, 1], par: 'seal' }),
  B(0.18, 4.20, 0.16, 0, 0, 0, WGLOW, { o: [-2.02, 0, 0], e: 0.9, t: PAT.runes, par: 'seal' }),
  B(0.18, 4.20, 0.16, 0, 0, 0, WGLOW, { o: [2.02, 0, 0], e: 0.9, t: PAT.runes, ph: [0, 1], par: 'seal' }),
  B(0.44, 0.44, 0.22, 0, 0, 0, GOLD, { o: [-2.02, 2.02, 0], t: PAT.plate, par: 'seal' }),
  B(0.44, 0.44, 0.22, 0, 0, 0, GOLD, { o: [2.02, 2.02, 0], t: PAT.plate, par: 'seal' }),
  B(0.44, 0.44, 0.22, 0, 0, 0, GOLD, { o: [-2.02, -2.02, 0], t: PAT.plate, par: 'seal' }),
  B(0.44, 0.44, 0.22, 0, 0, 0, GOLD, { o: [2.02, -2.02, 0], t: PAT.plate, ph: [0, 1], par: 'seal' }),
  B(2.86, 0.12, 0.12, 0, 0, 0, GOLD2, { o: [-1.01, 1.01, 0.04], r: [0, 0, 0.7854], e: 0.45, t: PAT.runes, par: 'seal' }),
  B(2.86, 0.12, 0.12, 0, 0, 0, GOLD2, { o: [1.01, 1.01, 0.04], r: [0, 0, -0.7854], e: 0.45, t: PAT.runes, ph: [0, 1], par: 'seal' }),
  B(2.86, 0.12, 0.12, 0, 0, 0, GOLD2, { o: [-1.01, -1.01, 0.04], r: [0, 0, -0.7854], e: 0.45, t: PAT.runes, ph: [0, 1], par: 'seal' }),
  B(2.86, 0.12, 0.12, 0, 0, 0, GOLD2, { o: [1.01, -1.01, 0.04], r: [0, 0, 0.7854], e: 0.45, t: PAT.runes, ph: [0, 1], par: 'seal' }),

  // Counter-rotating inner filigree ring
  B(2.66, 0.12, 0.12, 0, 4.55, -0.88, WICE, { o: [0, 1.28, 0], e: 0.85, t: PAT.crystal, a: 'seal', k: -1.6, n: 'seal2' }),
  B(2.66, 0.12, 0.12, 0, 0, 0, WICE, { o: [0, -1.28, 0], e: 0.85, t: PAT.crystal, par: 'seal2' }),
  B(0.12, 2.66, 0.12, 0, 0, 0, WICE, { o: [-1.28, 0, 0], e: 0.85, t: PAT.crystal, par: 'seal2' }),
  B(0.12, 2.66, 0.12, 0, 0, 0, WICE, { o: [1.28, 0, 0], e: 0.85, t: PAT.crystal, par: 'seal2' }),
  B(0.28, 0.28, 0.18, 0, 0, 0, GOLD, { o: [-1.28, 1.28, 0.02], r: [0, 0, 0.7854], t: PAT.plate, par: 'seal2' }),
  B(0.28, 0.28, 0.18, 0, 0, 0, GOLD, { o: [1.28, 1.28, 0.02], r: [0, 0, 0.7854], t: PAT.plate, par: 'seal2' }),
  B(0.28, 0.28, 0.18, 0, 0, 0, GOLD, { o: [-1.28, -1.28, 0.02], r: [0, 0, 0.7854], t: PAT.plate, par: 'seal2' }),
  B(0.28, 0.28, 0.18, 0, 0, 0, GOLD, { o: [1.28, -1.28, 0.02], r: [0, 0, 0.7854], t: PAT.plate, par: 'seal2' }),

  // Phase 3 flaring inner spectral diamond ring
  B(2.46, 0.14, 0.10, 0, 4.55, -0.76, WCORE, { o: [-0.86, 0.86, 0.015], r: [0, 0, 0.7854], e: 1, t: PAT.crystal, a: 'orbitZ', k: 2.0, ph: [2, 2], n: 'seal3' }),
  B(2.46, 0.14, 0.10, 0, 0, 0, WCORE, { o: [0.86, 0.86, -0.015], r: [0, 0, -0.7854], e: 1, t: PAT.crystal, ph: [2, 2], par: 'seal3' }),
  B(2.46, 0.14, 0.10, 0, 0, 0, WCORE, { o: [-0.86, -0.86, -0.015], r: [0, 0, -0.7854], e: 1, t: PAT.crystal, ph: [2, 2], par: 'seal3' }),
  B(2.46, 0.14, 0.10, 0, 0, 0, WCORE, { o: [0.86, -0.86, 0.015], r: [0, 0, 0.7854], e: 1, t: PAT.crystal, ph: [2, 2], par: 'seal3' }),

  // ---- Four Orbiting Wrought-Iron & Lumenite Lanterns ----
  ...[0, 1, 2, 3].flatMap((i): Part[] => {
    const dy = i % 2 === 0 ? 0.34 : -0.34;
    const id = `lan${i}`;
    return [
      B(0.32, 0.46, 0.32, 0, 3.45, 0, WCORE, { o: [2.65, dy, 0], e: 1, t: PAT.crystal, a: 'halo', ap: i * 1.5708, n: id }),
      B(0.50, 0.12, 0.50, 0, 0, 0, IRON, { o: [2.65, dy + 0.27, 0], t: PAT.plate, par: id }),
      B(0.22, 0.22, 0.22, 0, 0, 0, GOLD, { o: [2.65, dy + 0.42, 0], t: PAT.plate, par: id }),
      B(0.48, 0.10, 0.48, 0, 0, 0, IRON, { o: [2.65, dy - 0.27, 0], t: PAT.plate, par: id }),
      B(0.07, 0.46, 0.07, 0, 0, 0, IRON, { o: [2.65 + 0.18, dy, 0.18], par: id }),
      B(0.07, 0.46, 0.07, 0, 0, 0, IRON, { o: [2.65 - 0.18, dy, 0.18], par: id }),
      B(0.07, 0.46, 0.07, 0, 0, 0, IRON, { o: [2.65 + 0.18, dy, -0.18], par: id }),
      B(0.07, 0.46, 0.07, 0, 0, 0, IRON, { o: [2.65 - 0.18, dy, -0.18], par: id }),
    ];
  }),

  // ---- Phase 2 Orbiting Lumenite Crystal Shards ----
  ...ring(6, (c, s, i): Part => {
    const dy = i % 2 === 0 ? 0.34 : -0.26;
    const ang = (i / 6) * 6.2832;
    return i === 0
      ? B(0.18, 0.56, 0.18, 0, 2.30, 0, WICE, { o: [2.05, dy, 0], r: [0.28, -ang, 0.22], e: 0.95, t: PAT.crystal, a: 'orbitY', k: 0.85, ph: [1, 2], n: 'shards' })
      : B(0.18, 0.56, 0.18, c * 2.05, dy, s * 2.05, i % 2 === 0 ? WICE : WGLOW, { r: [0.28, -ang, 0.22], e: 0.95, t: PAT.crystal, a: 'bloom', ap: i * 1.05, ph: [1, 2], par: 'shards' });
  }),

  // ---- Phase 3 Blazing Lumenite Fracture Lines ----
  B(0.09, 0.96, 0.08, 0.34, 3.88, 0.63, WCORE, { r: [0, 0, -0.44], e: 1, t: PAT.crystal, a: 'shudder', ph: [2, 2] }),
  B(0.09, 0.84, 0.08, -0.42, 4.18, 0.70, WCORE, { r: [0, 0, 0.52], e: 1, t: PAT.crystal, a: 'shudder', ph: [2, 2] }),
  B(0.08, 0.72, 0.08, 1.34, 4.52, 0.60, WCORE, { r: [0, 0, -0.62], e: 1, t: PAT.crystal, a: 'shudder', ph: [2, 2] }),
  B(0.10, 1.18, 0.09, 0, 0, 0, WCORE, { o: [-0.52, -1.26, 1.12], r: [-0.37, 0, 0.46], e: 1, t: PAT.crystal, a: 'shudder', ph: [2, 2], par: 'bell' }),
  B(0.10, 0.96, 0.09, 0, 0, 0, WCORE, { o: [0.72, -1.86, 1.32], r: [-0.37, 0, -0.56], e: 1, t: PAT.crystal, a: 'shudder', ph: [2, 2], par: 'bell' }),
  B(0.10, 1.12, 0.09, 0, 0, 0, WCORE, { o: [0.44, -1.52, -1.18], r: [0.37, 0, 0.48], e: 1, t: PAT.crystal, a: 'shudder', ph: [2, 2], par: 'bell' }),
];
