import { B, PAT, type Part, dark, mixCol, ring, sym } from './shared';

// Vanahar (b_colossus): Mossback Colossus — hunched hill of ancient mossy masonry, gnarled oak roots,
// shoulder-borne living oak tree, tilted standing-stone menhir, and caged bioluminescent Heartroot core.
const ST0 = 0x97958b;
const ST1 = 0x828076;
const ST2 = 0x69685f;
const ST3 = 0x4f4f47;
const ST4 = dark(ST3, 0.72);
const ST_MOSS = mixCol(ST2, 0x3b6e27, 0.38);

const MOSS_DEEP = 0x264b1d;
const MOSS2 = 0x356426;
const MOSS = 0x4b8730;
const MOSS3 = 0x67a73e;
const MOSS_TIP = 0x84bd4c;
const LICHEN = 0x7b8f62;

const WOOD_DARK = 0x3a2716;
const WOOD2 = 0x513821;
const WOOD = 0x6c4c2c;
const WOOD_HI = 0x825f3a;

const CAVITY = 0x141c11;
const CORE = 0x88ff64;
const CORE2 = 0x4ce042;
const SPORE = 0xa8ff7a;

export const colossus: Part[] = [
  // ---- Grounded Pelvis & Root-Girdle (9 parts) ----
  B(2.6, 0.86, 1.86, 0, 2.02, -0.04, ST3, { t: PAT.masonry }),
  B(1.48, 0.94, 0.46, 0, 1.92, 0.88, ST2, { r: [0.08, 0, 0], t: PAT.plate }),
  B(2.12, 0.84, 0.54, 0, 2.06, -0.96, ST3, { r: [-0.12, 0, 0], t: PAT.masonry }),
  B(2.88, 0.28, 2.1, 0, 2.44, 0, WOOD, { t: PAT.streaks }),
  B(0.76, 0.44, 0.34, 0, 2.42, 1.04, WOOD2, { r: [0, 0, 0.08], t: PAT.streaks }),
  ...sym([
    B(0.46, 0.66, 1.36, -1.42, 2.18, 0, ST2, { r: [0, 0, 0.14], t: PAT.plate }),
    B(0.42, 0.56, 0.18, -0.82, 2.16, 1.02, MOSS2, { o: [0, -0.25, 0], t: PAT.blotches, a: 'sway', k: 0.35 }),
  ], 1.9),

  // ---- Articulated Monolithic Legs: hip -> knee -> ankle, feet planted at y = 0 (24 parts) ----
  ...sym([
    B(1.18, 1.22, 1.28, -1.02, 1.92, 0, ST2, { o: [0, -0.48, 0], t: PAT.masonry, a: 'legA', n: 'hip' }),
    B(0.32, 0.98, 1.02, 0, 0, 0, ST1, { o: [-0.62, -0.45, 0.04], r: [0, 0, 0.08], t: PAT.plate, par: 'hip' }),
    B(1.26, 0.26, 1.34, 0, 0, 0, WOOD2, { o: [0, -0.22, 0], r: [0.06, 0, -0.1], t: PAT.streaks, par: 'hip' }),

    B(1.28, 0.96, 1.36, 0, -0.94, 0, ST1, { o: [0, -0.34, 0.04], t: PAT.masonry, a: 'shinA', par: 'hip', n: 'knee' }),
    B(0.96, 0.56, 0.42, 0, 0, 0, ST0, { o: [-0.04, 0.02, 0.72], r: [-0.14, 0, 0], t: PAT.plate, par: 'knee' }),
    B(0.86, 0.2, 0.46, 0, 0, 0, MOSS, { o: [-0.04, 0.28, 0.68], t: PAT.blotches, par: 'knee' }),
    B(0.65, 0.78, 0.36, 0, 0, 0, WOOD, { o: [0, -0.32, -0.66], r: [0.1, 0, 0], t: PAT.streaks, par: 'knee' }),

    B(1.52, 0.4, 1.96, 0, -0.74, 0.04, ST3, { o: [0, -0.04, 0.26], t: PAT.masonry, a: 'footA', par: 'knee', n: 'ankle' }),
    B(0.46, 0.3, 0.54, 0, 0, 0, ST2, { o: [-0.46, -0.09, 1.18], r: [0.06, 0.12, 0], t: PAT.plate, par: 'ankle' }),
    B(0.48, 0.32, 0.58, 0, 0, 0, ST2, { o: [0.36, -0.08, 1.2], r: [0.05, -0.08, 0], t: PAT.plate, par: 'ankle' }),
    B(0.95, 0.34, 0.48, 0, 0, 0, ST3, { o: [0, -0.07, -0.78], t: PAT.masonry, par: 'ankle' }),
    B(1.24, 0.2, 0.78, 0, 0, 0, MOSS, { o: [-0.04, 0.22, 0.78], t: PAT.blotches, par: 'ankle' }),
  ]),

  // ---- Multi-Layered Tectonic Torso, Hunched Back, Moss Mantle & Landmarks (26 parts) ----
  B(3.4, 1.95, 2.25, 0, 2.4, 0, ST1, { o: [0, 1.72, 0.08], r: [0.15, 0, 0], t: PAT.masonry, a: 'body', n: 'torso' }),
  B(2.38, 1.08, 1.68, 0, 0, 0, ST2, { o: [0, 0.48, 0], t: PAT.masonry, par: 'torso' }),
  B(0.28, 1.25, 0.26, 0, 0, 0, WOOD2, { o: [-0.78, 0.72, 0.88], r: [0.18, 0, -0.32], t: PAT.streaks, par: 'torso' }),
  B(0.28, 1.25, 0.26, 0, 0, 0, WOOD2, { o: [0.78, 0.72, 0.88], r: [0.18, 0, 0.32], t: PAT.streaks, par: 'torso' }),
  B(1.12, 1.38, 0.56, 0, 0, 0, ST0, { o: [-1.18, 1.72, 1.06], r: [0.12, 0.16, 0.05], t: PAT.plate, par: 'torso' }),
  B(1.16, 1.44, 0.58, 0, 0, 0, ST0, { o: [1.2, 1.76, 1.06], r: [0.12, -0.16, -0.05], t: PAT.plate, par: 'torso' }),
  B(2.15, 0.44, 0.64, 0, 0, 0, ST1, { o: [0, 2.52, 0.96], r: [0.16, 0, 0], t: PAT.plate, par: 'torso' }),
  B(1.75, 0.36, 0.52, 0, 0, 0, ST2, { o: [0, 0.94, 0.96], r: [0.1, 0, 0], t: PAT.masonry, par: 'torso' }),
  B(0.55, 1.55, 1.65, 0, 0, 0, ST_MOSS, { o: [-1.82, 1.62, -0.05], r: [0.08, 0, -0.12], t: PAT.masonry, par: 'torso' }),
  B(0.58, 1.62, 1.72, 0, 0, 0, ST_MOSS, { o: [1.85, 1.68, -0.05], r: [0.08, 0, 0.12], t: PAT.masonry, par: 'torso' }),
  B(2.85, 1.65, 1.15, 0, 0, 0, ST2, { o: [0, 2.15, -0.92], r: [0.28, 0, 0], t: PAT.masonry, par: 'torso' }),
  B(2.35, 1.05, 0.72, 0, 0, 0, ST3, { o: [0, 0.95, -0.92], r: [-0.1, 0, 0], t: PAT.masonry, par: 'torso' }),
  B(0.52, 2.1, 0.38, 0, 0, 0, WOOD, { o: [0, 1.65, -1.42], r: [0.12, 0, 0], t: PAT.streaks, par: 'torso' }),

  // Tiered moss mantle & hanging curtains
  B(4.05, 0.48, 2.7, 0, 0, 0, MOSS, { o: [0.06, 2.86, -0.1], r: [0.08, 0, 0.03], t: PAT.blotches, par: 'torso' }),
  B(3.15, 0.46, 2.15, 0, 0, 0, MOSS3, { o: [0.12, 3.24, -0.32], r: [0.1, 0, 0.05], t: PAT.blotches, par: 'torso' }),
  B(2.05, 0.34, 1.42, 0, 0, 0, MOSS_TIP, { o: [0.25, 3.54, -0.52], r: [0.08, 0, 0.06], t: PAT.blotches, par: 'torso' }),
  B(2.95, 1.75, 0.24, 0, 0, 0, MOSS2, { o: [0, 1.82, -1.52], r: [0.1, 0, 0], t: PAT.streaks, par: 'torso' }),
  B(2.45, 0.75, 0.16, 0, 1.05, -1.58, MOSS_DEEP, { o: [0, -0.35, 0], t: PAT.streaks, a: 'sway', k: 0.3, ap: 1.1, par: 'torso' }),
  B(0.36, 0.92, 0.14, -1.48, 2.68, 1.32, MOSS2, { o: [0, -0.45, 0], t: PAT.streaks, a: 'sway', k: 0.45, par: 'torso' }),
  B(0.32, 0.68, 0.14, 1.38, 2.72, 1.34, MOSS, { o: [0, -0.32, 0], t: PAT.streaks, a: 'sway', k: 0.45, ap: 2.1, par: 'torso' }),
  B(0.28, 0.85, 0.22, -2.02, 2.55, 0.55, MOSS_DEEP, { o: [0, -0.42, 0], t: PAT.streaks, a: 'sway', k: 0.5, ap: 0.8, par: 'torso' }),
  B(0.3, 1.05, 0.22, 2.12, 2.65, 0.48, MOSS2, { o: [0, -0.52, 0], t: PAT.streaks, a: 'sway', k: 0.5, ap: 3.4, par: 'torso' }),

  // Left-back broken ancient oak stump & tilted weathered standing-stone menhir
  B(0.54, 0.92, 0.54, 0, 0, 0, WOOD2, { o: [-1.28, 3.68, -0.62], r: [-0.08, 0.25, 0.12], t: PAT.streaks, par: 'torso' }),
  B(0.22, 0.48, 0.24, 0, 0, 0, WOOD_HI, { o: [-1.42, 4.18, -0.52], r: [0.12, 0, 0.22], t: PAT.streaks, par: 'torso' }),
  B(0.62, 1.52, 0.46, 0, 0, 0, ST3, { o: [-0.34, 3.82, -1.04], r: [-0.32, 0.14, 0.22], t: PAT.masonry, par: 'torso' }),
  B(0.56, 0.22, 0.42, 0, 0, 0, LICHEN, { o: [-0.48, 4.52, -1.26], r: [-0.32, 0.14, 0.22], t: PAT.blotches, par: 'torso' }),

  // ---- Breathing Chest Cavity & Caged Bioluminescent Heartroot Core (13 parts) ----
  B(1.38, 1.28, 0.24, 0, 1.72, 1.18, CAVITY, { a: 'breath', par: 'torso', n: 'chest' }),
  B(1.06, 0.98, 0.16, 0, 0, 0, 0x0b1008, { o: [0, 0, 0.08], par: 'chest' }),
  B(0.84, 0.72, 0.26, 0, 0, 0.12, CORE2, { e: 0.75, a: 'pulse', ap: 0.6, par: 'chest' }),
  B(0.56, 0.48, 0.34, 0, 0, 0.18, CORE, { e: 1, a: 'pulse', par: 'chest' }),
  B(0.28, 0.32, 0.22, 0, 0.14, 0.26, SPORE, { e: 1, a: 'pulse', ap: 1.4, par: 'chest' }),
  B(1.56, 0.18, 0.24, 0, 0, 0, WOOD, { o: [0, 0.44, 0.24], r: [0, 0, 0.04], t: PAT.streaks, par: 'chest' }),
  B(1.54, 0.18, 0.24, 0, 0, 0, WOOD, { o: [0, -0.44, 0.22], r: [0, 0, -0.05], t: PAT.streaks, par: 'chest' }),
  B(0.16, 1.06, 0.18, 0, 0, 0, WOOD2, { o: [-0.48, 0, 0.3], r: [0, 0.15, 0.16], t: PAT.streaks, par: 'chest' }),
  B(0.16, 1.06, 0.18, 0, 0, 0, WOOD2, { o: [0.48, 0, 0.3], r: [0, -0.15, -0.16], t: PAT.streaks, par: 'chest' }),
  B(0.13, 0.98, 0.14, 0, 0, 0, WOOD_DARK, { o: [-0.18, 0.02, 0.36], r: [0, 0, 0.28], t: PAT.streaks, par: 'chest' }),
  B(0.13, 0.98, 0.14, 0, 0, 0, WOOD_DARK, { o: [0.16, -0.02, 0.36], r: [0, 0, -0.26], t: PAT.streaks, par: 'chest' }),
  B(0.46, 0.11, 0.14, 0, 0, 0, WOOD, { o: [-0.52, -0.12, 0.34], r: [0, 0, 0.22], t: PAT.streaks, par: 'chest' }),
  B(0.46, 0.11, 0.14, 0, 0, 0, WOOD, { o: [0.52, 0.14, 0.34], r: [0, 0, -0.22], t: PAT.streaks, par: 'chest' }),

  // ---- Faceless Monolithic Stone Head — zero eyes, zero glow (8 parts) ----
  B(1.36, 1.18, 1.38, 0, 2.92, 0.86, ST1, { t: PAT.masonry, a: 'head', par: 'torso', n: 'head' }),
  B(1.48, 0.34, 0.56, 0, 0, 0, ST0, { o: [0, 0.36, 0.56], r: [0.12, 0, 0], t: PAT.plate, par: 'head' }),
  B(1.02, 0.62, 0.22, 0, 0, 0, ST4, { o: [0, -0.12, 0.64], t: PAT.masonry, par: 'head' }),
  B(0.28, 0.78, 0.96, 0, 0, 0, ST2, { o: [-0.7, -0.06, 0.08], r: [0, 0, -0.08], t: PAT.plate, par: 'head' }),
  B(0.28, 0.78, 0.96, 0, 0, 0, ST2, { o: [0.7, -0.06, 0.08], r: [0, 0, 0.08], t: PAT.plate, par: 'head' }),
  B(1.48, 0.28, 1.44, 0, 0, 0, MOSS3, { o: [0, 0.68, -0.04], t: PAT.blotches, par: 'head' }),
  B(0.96, 0.22, 0.88, 0, 0, 0, LICHEN, { o: [0.12, 0.86, -0.14], r: [0.06, 0.15, 0], t: PAT.blotches, par: 'head' }),
  B(0.26, 0.58, 0.14, 0, 0, 0, MOSS2, { o: [0.56, 0.18, 0.74], r: [0, 0, -0.08], t: PAT.streaks, par: 'head' }),

  // ---- Massive Asymmetrical Shoulders: Left Terrace & Right Oak-Citadel (15 parts) ----
  // Left shoulder terrace with cracked stonework & arching ferns
  B(1.78, 1.56, 1.88, 0, 0, 0, ST2, { o: [-2.42, 2.48, 0], r: [0, 0, 0.1], t: PAT.masonry, par: 'torso' }),
  B(1.24, 0.86, 1.48, 0, 0, 0, ST0, { o: [-2.96, 2.72, 0.08], r: [0, 0, 0.22], t: PAT.plate, par: 'torso' }),
  B(0.32, 1.32, 0.26, 0, 0, 0, WOOD, { o: [-2.12, 2.38, 0.96], r: [0.12, 0, -0.25], t: PAT.streaks, par: 'torso' }),
  B(1.66, 0.32, 1.72, 0, 0, 0, MOSS, { o: [-2.48, 3.36, -0.02], r: [0, 0, 0.1], t: PAT.blotches, par: 'torso' }),
  B(1.06, 0.26, 1.12, 0, 0, 0, MOSS3, { o: [-2.28, 3.6, -0.14], t: PAT.blotches, par: 'torso' }),
  B(0.24, 0.12, 0.78, 0, 0, 0, MOSS_TIP, { o: [-2.75, 3.68, 0.36], r: [-0.42, -0.35, 0.15], t: PAT.streaks, par: 'torso' }),
  B(0.22, 0.12, 0.72, 0, 0, 0, MOSS3, { o: [-2.92, 3.58, -0.24], r: [0.35, -0.5, 0.28], t: PAT.streaks, par: 'torso' }),

  // Right shoulder towering citadel with root buttresses cradling the ancient oak
  B(2.05, 1.88, 2.15, 0, 0, 0, ST2, { o: [2.52, 2.66, -0.04], r: [0, 0, -0.08], t: PAT.masonry, par: 'torso' }),
  B(1.68, 0.62, 1.78, 0, 0, 0, ST1, { o: [2.36, 3.62, -0.18], r: [0, 0, -0.06], t: PAT.plate, par: 'torso' }),
  B(0.68, 1.15, 1.48, 0, 0, 0, ST3, { o: [3.48, 2.62, 0.04], r: [0, 0, -0.24], t: PAT.masonry, par: 'torso' }),
  B(1.92, 0.34, 1.98, 0, 0, 0, MOSS2, { o: [2.42, 3.92, -0.22], t: PAT.blotches, par: 'torso' }),
  B(1.52, 0.26, 0.76, 0, 0, 0, MOSS3, { o: [2.58, 3.72, 0.78], r: [0.22, 0, -0.1], t: PAT.blotches, par: 'torso' }),
  B(0.38, 1.62, 0.34, 0, 0, 0, WOOD, { o: [2.05, 2.95, 1.04], r: [0.16, 0, 0.22], t: PAT.streaks, par: 'torso' }),
  B(0.36, 1.54, 0.36, 0, 0, 0, WOOD2, { o: [3.32, 3.12, -0.12], r: [0, 0, -0.34], t: PAT.streaks, par: 'torso' }),
  B(0.4, 1.68, 0.36, 0, 0, 0, WOOD_DARK, { o: [2.15, 2.98, -1.12], r: [-0.24, 0, 0.16], t: PAT.streaks, par: 'torso' }),

  // ---- Articulated Boulder-Arms: arm -> fore (all fore details stay above fore bottom -1.50) (18 parts) ----
  ...sym([
    B(1.06, 1.58, 1.08, -2.58, 2.22, 0.04, ST2, { o: [0, -0.82, 0], t: PAT.masonry, a: 'armA', par: 'torso', n: 'arm' }),
    B(0.32, 1.12, 0.88, 0, 0, 0, ST1, { o: [-0.58, -0.78, 0.04], r: [0, 0, 0.08], t: PAT.plate, par: 'arm' }),
    B(1.18, 0.28, 1.18, 0, 0, 0, WOOD, { o: [0, -1.18, 0], r: [0.08, 0, -0.12], t: PAT.streaks, par: 'arm' }),

    B(1.42, 1.56, 1.44, 0, -1.58, 0.04, ST1, { o: [0, -0.72, 0], t: PAT.masonry, a: 'foreA', par: 'arm', n: 'fore' }),
    B(1.22, 0.36, 1.18, 0, 0, 0, ST0, { o: [-0.08, -0.06, -0.18], r: [-0.12, 0, 0.08], t: PAT.plate, par: 'fore' }),
    B(1.54, 0.26, 1.54, 0, 0, 0, WOOD, { o: [0, -0.32, 0], r: [0.06, 0, 0.1], t: PAT.streaks, par: 'fore' }),
    B(0.34, 1.18, 1.24, 0, 0, 0, ST2, { o: [-0.74, -0.78, 0.04], t: PAT.plate, par: 'fore' }),
    B(1.52, 0.38, 1.54, 0, 0, 0, ST3, { o: [0, -1.26, 0.02], t: PAT.masonry, par: 'fore' }),
    B(1.18, 0.24, 0.56, 0, 0, 0, MOSS, { o: [-0.06, -1.14, 0.58], t: PAT.blotches, par: 'fore' }),
  ]),

  // ---- Sculpted Ancient Living Oak Tree Bursting From Right Shoulder (21 parts) ----
  B(0.56, 1.32, 0.56, 1.92, 3.68, -0.38, WOOD, { o: [0.09, 0.65, -0.04], r: [-0.06, 0, -0.14], t: PAT.streaks, a: 'sway', k: 0.22, par: 'torso', n: 'tree' }),
  B(0.84, 0.44, 0.82, 0, 0, 0, WOOD2, { o: [0.02, 0.16, 0], r: [0, 0.3, -0.1], t: PAT.streaks, par: 'tree' }),
  B(0.42, 0.96, 0.42, 0, 0, 0, WOOD, { o: [0.26, 1.62, -0.06], r: [0.06, 0, -0.2], t: PAT.streaks, par: 'tree' }),
  B(0.28, 0.26, 1.14, 0, 0, 0, WOOD2, { o: [0.74, 1.36, 0.3], r: [0.35, 0.65, -0.28], t: PAT.streaks, par: 'tree' }),
  B(0.26, 0.22, 1.04, 0, 0, 0, WOOD2, { o: [0.18, 1.28, 0.52], r: [0.48, 0.08, -0.1], t: PAT.streaks, par: 'tree' }),
  B(0.24, 0.22, 0.98, 0, 0, 0, WOOD_DARK, { o: [-0.34, 1.54, 0.16], r: [0.18, -0.82, 0.24], t: PAT.streaks, par: 'tree' }),
  B(0.24, 0.22, 0.88, 0, 0, 0, WOOD_DARK, { o: [0.34, 1.42, -0.48], r: [-0.46, 0.25, -0.2], t: PAT.streaks, par: 'tree' }),

  // Multi-tiered canopy clusters in 5 woodland greens
  B(2.24, 0.66, 2.14, 0, 0, 0, MOSS_DEEP, { o: [0.32, 1.84, 0.04], r: [0.04, 0.2, -0.06], t: PAT.blotches, par: 'tree' }),
  B(2.04, 0.76, 2.0, 0, 0, 0, MOSS2, { o: [0.24, 2.32, 0.08], r: [0, 0.42, -0.05], t: PAT.blotches, par: 'tree' }),
  B(1.5, 0.64, 1.54, 0, 0, 0, MOSS, { o: [0.16, 2.8, 0.02], r: [0.06, -0.25, 0], t: PAT.blotches, par: 'tree' }),
  B(0.96, 0.46, 0.94, 0, 0, 0, MOSS3, { o: [0.32, 3.22, -0.06], r: [0, 0.35, -0.08], t: PAT.blotches, par: 'tree' }),
  B(0.56, 0.3, 0.56, 0, 0, 0, MOSS_TIP, { o: [0.22, 3.48, 0.04], t: PAT.blotches, par: 'tree' }),
  B(1.24, 0.64, 1.22, 0, 0, 0, MOSS, { o: [1.26, 1.78, 0.36], r: [0.1, 0.32, -0.18], t: PAT.blotches, par: 'tree' }),
  B(0.84, 0.38, 0.82, 0, 0, 0, MOSS3, { o: [1.36, 2.18, 0.4], r: [0, 0.15, -0.14], t: PAT.blotches, par: 'tree' }),
  B(1.16, 0.56, 1.04, 0, 0, 0, MOSS, { o: [0.12, 1.98, 1.02], r: [0.16, 0.12, 0], t: PAT.blotches, par: 'tree' }),
  B(1.14, 0.6, 1.1, 0, 0, 0, MOSS2, { o: [-0.8, 2.12, 0.24], r: [0, -0.22, 0.14], t: PAT.blotches, par: 'tree' }),
  B(1.22, 0.62, 1.06, 0, 0, 0, MOSS_DEEP, { o: [0.48, 1.88, -0.94], r: [-0.14, 0.2, -0.08], t: PAT.blotches, par: 'tree' }),

  // Hanging canopy vine tendrils
  B(0.14, 1.24, 0.14, 1.46, 1.58, 0.6, MOSS2, { o: [0, -0.6, 0], t: PAT.streaks, a: 'tendril', k: 0.7, ap: 0.4, par: 'tree' }),
  B(0.12, 0.98, 0.12, 0.38, 1.74, 1.28, MOSS, { o: [0, -0.48, 0], t: PAT.streaks, a: 'tendril', k: 0.8, ap: 1.9, par: 'tree' }),
  B(0.12, 0.86, 0.12, -0.96, 1.9, 0.4, MOSS_DEEP, { o: [0, -0.42, 0], t: PAT.streaks, a: 'tendril', k: 0.65, ap: 3.3, par: 'tree' }),
  B(0.14, 1.12, 0.14, 0.8, 1.68, -1.08, MOSS2, { o: [0, -0.54, 0], t: PAT.streaks, a: 'tendril', k: 0.75, ap: 4.8, par: 'tree' }),

  // ---- Phase 2 (<50% HP): Torn Loose — Writhing Roots, Bioluminescent Veins & Blooming Oak Spore-Buds (22 parts) ----
  // Articulated writhing back & shoulder roots
  B(0.32, 1.9, 0.32, -1.32, 3.05, -0.92, WOOD, { o: [-0.39, 0.77, -0.4], r: [-0.48, 0, 0.42], t: PAT.streaks, a: 'tendril', ap: 0.2, ph: [1, 1], par: 'torso', n: 'rootL1' }),
  B(0.2, 1.25, 0.2, -0.74, 1.46, -0.76, WOOD2, { o: [-0.33, 0.5, -0.18], r: [-0.35, 0, 0.55], t: PAT.streaks, a: 'tendril2', ap: 0.9, ph: [1, 1], par: 'rootL1' }),
  B(0.34, 2.25, 0.34, 0.24, 3.1, -1.16, WOOD, { o: [0.09, 0.84, -0.74], r: [-0.72, 0, -0.08], t: PAT.streaks, a: 'tendril', ap: 1.7, ph: [1, 1], par: 'torso', n: 'rootC' }),
  B(0.2, 1.25, 0.2, 0.17, 1.6, -1.4, CORE2, { o: [0.11, 0.55, -0.27], r: [-0.45, 0, -0.18], e: 0.6, t: PAT.veins, a: 'tendril2', ap: 2.4, ph: [1, 1], par: 'rootC' }),
  B(0.26, 1.65, 0.26, -2.55, 3.22, -0.34, WOOD2, { o: [-0.54, 0.6, -0.15], r: [-0.24, 0, 0.72], t: PAT.streaks, a: 'tendril', ap: 3.1, ph: [1, 1], par: 'torso' }),
  B(0.28, 1.85, 0.28, 1.52, 2.95, -1.16, WOOD, { o: [0.43, 0.67, -0.48], r: [-0.62, 0, -0.48], t: PAT.streaks, a: 'tendril', ap: 4.3, ph: [1, 1], par: 'torso' }),
  B(0.24, 1.55, 0.24, -1.88, 1.72, -0.82, WOOD_DARK, { o: [-0.46, 0.44, -0.44], r: [-0.78, 0, 0.64], t: PAT.streaks, a: 'tendril2', ap: 1.2, ph: [1, 1], par: 'torso' }),
  B(0.24, 1.55, 0.24, 1.9, 1.76, -0.84, WOOD_DARK, { o: [0.45, 0.46, -0.43], r: [-0.76, 0, -0.62], t: PAT.streaks, a: 'tendril2', ap: 3.8, ph: [1, 1], par: 'torso' }),

  // Bioluminescent emerald root veins & fissures cracking across chest, shoulders & flanks (never on head)
  B(0.24, 0.78, 0.12, 0, 0, 0, CORE, { o: [-0.94, 2.18, 1.36], r: [0.12, 0.14, 0.36], e: 1, t: PAT.veins, a: 'pulse', ap: 0.4, ph: [1, 1], par: 'torso' }),
  B(0.22, 0.82, 0.12, 0, 0, 0, CORE, { o: [0.96, 1.32, 1.36], r: [0.12, -0.14, -0.32], e: 1, t: PAT.veins, a: 'pulse', ap: 1.5, ph: [1, 1], par: 'torso' }),
  B(0.76, 0.18, 0.22, 0, 0, 0, CORE2, { o: [-2.46, 2.68, 0.96], r: [0, 0, 0.24], e: 1, t: PAT.veins, a: 'pulse', ap: 2.2, ph: [1, 1], par: 'torso' }),
  B(0.84, 0.2, 0.22, 0, 0, 0, CORE2, { o: [2.56, 2.86, 1.08], r: [0, 0, -0.22], e: 1, t: PAT.veins, a: 'pulse', ap: 0.9, ph: [1, 1], par: 'torso' }),
  B(0.14, 0.88, 0.32, 0, 0, 0, CORE, { o: [-2.12, 1.62, 0.18], r: [0.18, 0, -0.1], e: 0.95, t: PAT.veins, ph: [1, 1], par: 'torso' }),
  B(0.14, 0.92, 0.32, 0, 0, 0, CORE, { o: [2.16, 1.68, 0.14], r: [-0.14, 0, 0.1], e: 0.95, t: PAT.veins, ph: [1, 1], par: 'torso' }),
  B(0.28, 1.15, 0.16, 0, 0, 0, CORE2, { o: [-0.42, 2.25, -1.48], r: [0.22, 0, 0.18], e: 0.9, t: PAT.veins, ph: [1, 1], par: 'torso' }),
  B(0.28, 1.1, 0.16, 0, 0, 0, CORE2, { o: [0.46, 1.95, -1.48], r: [0.22, 0, -0.18], e: 0.9, t: PAT.veins, ph: [1, 1], par: 'torso' }),

  // Glowing emerald spore-buds blooming around the oak canopy
  ...ring(5, (c, s, i) =>
    B(0.3, 0.3, 0.3, 0.28 + c * 1.18, 2.18 + (i % 2) * 0.42, 0.08 + s * 1.1, i % 2 ? CORE : SPORE, { e: 1, a: 'bloom', ap: i * 1.25, ph: [1, 1], par: 'tree' })),
  B(0.28, 0.28, 0.28, 0.26, 3.36, 0.02, SPORE, { e: 1, a: 'bloom', ap: 0.6, ph: [1, 1], par: 'tree' }),
];
