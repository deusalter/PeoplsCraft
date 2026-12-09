import { B, dark, mixCol, PAT, type Part, ring, sym } from './shared';

// Kuranga (b_hart): Moonbound Hart — towering night-indigo stag with luminous violet spine,
// star-constellation flanks, weathered silver broken halter, moon-glow cloven hooves,
// monumental crystalline antler rack, eclipse crescent halo, and spectral mane flames.
const IND1 = 0x1b152e;
const IND2 = 0x2a2046;
const IND3 = 0x3e2e66;
const IND_D = dark(IND1, 0.62);
const IND_M = mixCol(IND3, 0x8a74b8, 0.35);
const VIO = 0xc864f8;
const VIO_D = dark(VIO, 0.64);
const VIO_B = mixCol(VIO, 0xffffff, 0.52);
const SILV = 0xcad4e6;
const SILV_D = dark(SILV, 0.64);
const MOON = 0xfff0d4;
const MOON_C = 0xdceeff;
const ECLIPSE = 0x9ef6e4;
const STAR = 0xffffff;

export const hart: Part[] = [
  // ---- Sculpted Cervid Body (breathing ribcage, high withers, lean flank, powerful croup) ----
  B(1.14, 1.38, 1.18, 0, 2.48, 0, IND1, { o: [0, 0.02, 0.68], t: PAT.streaks, a: 'breath', n: 'torso' }),
  B(0.76, 0.36, 0.88, 0, 0, 0, IND2, { o: [0, 0.68, 0.72], r: [0.18, 0, 0], t: PAT.streaks, par: 'torso' }),
  B(0.96, 1.12, 0.44, 0, 0, 0, IND2, { o: [0, -0.06, 1.24], r: [0.14, 0, 0], t: PAT.streaks, par: 'torso' }),
  B(0.82, 0.28, 1.04, 0, 0, 0, IND_D, { o: [0, -0.58, 0.62], r: [-0.14, 0, 0], t: PAT.streaks, par: 'torso' }),
  B(0.98, 1.14, 0.96, 0, 0, 0, IND1, { o: [0, 0.04, -0.18], t: PAT.streaks, par: 'torso' }),
  B(0.76, 0.42, 0.86, 0, 0, 0, IND_D, { o: [0, -0.32, -0.36], r: [-0.22, 0, 0], t: PAT.streaks, par: 'torso' }),
  B(1.08, 1.22, 1.06, 0, 0, 0, IND1, { o: [0, 0.06, -1.04], r: [-0.08, 0, 0], t: PAT.streaks, par: 'torso' }),
  B(0.86, 0.88, 0.38, 0, 0, 0, IND2, { o: [0, 0.14, -1.52], r: [-0.24, 0, 0], t: PAT.streaks, par: 'torso' }),
  // Luminous violet dorsal spine crest
  B(0.24, 0.16, 0.86, 0, 0, 0, VIO, { o: [0, 0.82, 0.64], r: [0.14, 0, 0], e: 0.72, t: PAT.veins, par: 'torso' }),
  B(0.22, 0.14, 0.96, 0, 0, 0, VIO, { o: [0, 0.67, -0.18], e: 0.7, t: PAT.veins, par: 'torso' }),
  B(0.2, 0.13, 0.84, 0, 0, 0, VIO, { o: [0, 0.68, -1.0], r: [-0.12, 0, 0], e: 0.65, t: PAT.veins, par: 'torso' }),
  // Shoulder blades, sculpted haunches, and star-constellation coat flecks
  ...sym([
    B(0.18, 0.78, 0.66, 0, 0, 0, IND2, { o: [-0.56, 0.28, 0.82], r: [0.18, 0.08, 0.1], t: PAT.streaks, par: 'torso' }),
    B(0.18, 0.76, 0.74, 0, 0, 0, IND2, { o: [-0.54, 0.18, -1.04], r: [-0.14, -0.08, -0.08], t: PAT.streaks, par: 'torso' }),
    B(0.05, 0.15, 0.15, 0, 0, 0, STAR, { o: [-0.66, 0.36, 0.94], r: [0.785, 0, 0], e: 1, par: 'torso' }),
    B(0.05, 0.09, 0.09, 0, 0, 0, MOON_C, { o: [-0.65, -0.04, 0.66], r: [0.785, 0, 0], e: 1, par: 'torso' }),
    B(0.05, 0.12, 0.12, 0, 0, 0, MOON, { o: [-0.52, 0.34, 0.04], r: [0.785, 0, 0], e: 1, par: 'torso' }),
    B(0.05, 0.09, 0.09, 0, 0, 0, ECLIPSE, { o: [-0.51, -0.12, -0.34], r: [0.785, 0, 0], e: 1, par: 'torso' }),
    B(0.05, 0.15, 0.15, 0, 0, 0, STAR, { o: [-0.63, 0.28, -0.96], r: [0.785, 0, 0], e: 1, par: 'torso' }),
    B(0.05, 0.1, 0.1, 0, 0, 0, MOON_C, { o: [-0.6, -0.14, -1.24], r: [0.785, 0, 0], e: 1, par: 'torso' }),
  ]),

  // ---- Articulated 3-Segment Galloping Legs (grounded cleanly on y = 0) ----
  ...sym([
    // Foreleg: muscular shoulder/arm -> slender cannon + feathered fetlock -> cloven moon-glow hoof
    B(0.34, 0.96, 0.44, -0.46, 2.02, 0.96, IND2, { o: [0, -0.44, 0.02], r: [-0.08, 0, 0], t: PAT.streaks, a: 'legA', n: 'fl' }),
    B(0.32, 0.44, 0.48, 0, 0, 0, IND3, { o: [-0.05, -0.08, 0.04], r: [0.15, 0, 0.06], t: PAT.streaks, par: 'fl' }),
    B(0.24, 0.22, 0.26, 0, 0, 0, IND1, { o: [0, -0.92, 0.05], par: 'fl' }),
    B(0.16, 0.88, 0.18, 0, -0.94, 0.04, IND_D, { o: [0, -0.44, -0.02], t: PAT.streaks, a: 'shinA', par: 'fl', n: 'flk' }),
    B(0.22, 0.36, 0.16, 0, 0, 0, IND3, { o: [0, -0.66, -0.14], r: [0.28, 0, 0], t: PAT.plumes, par: 'flk' }),
    B(0.14, 0.44, 0.14, 0, -0.72, -0.16, VIO_B, { o: [0, 0.18, -0.14], r: [-0.45, 0, 0], e: 1, a: 'shudder', ph: [2, 2], par: 'flk' }),
    B(0.2, 0.08, 0.22, 0, -0.88, 0, VIO, { o: [0, -0.03, 0.02], e: 0.7, t: PAT.crystal, a: 'footA', par: 'flk', n: 'flf' }),
    B(0.11, 0.18, 0.28, 0, 0, 0, MOON, { o: [-0.068, -0.102, 0.07], r: [0.06, -0.08, 0], e: 0.9, t: PAT.crystal, par: 'flf' }),
    B(0.11, 0.18, 0.28, 0, 0, 0, MOON, { o: [0.068, -0.102, 0.07], r: [0.06, 0.08, 0], e: 0.9, t: PAT.crystal, par: 'flf' }),

    // Hindleg: sculpted thigh & angled cervid hock -> cannon + fetlock -> cloven moon-glow hoof
    B(0.38, 0.98, 0.62, -0.48, 2.06, -1.04, IND1, { o: [0, -0.44, -0.04], r: [0.22, 0, 0], t: PAT.streaks, a: 'legB', n: 'hl' }),
    B(0.36, 0.54, 0.66, 0, 0, 0, IND2, { o: [-0.06, -0.08, -0.1], r: [0.1, 0, 0.05], t: PAT.streaks, par: 'hl' }),
    B(0.22, 0.38, 0.3, 0, 0, 0, IND1, { o: [0, -0.84, -0.18], r: [-0.52, 0, 0], par: 'hl' }),
    B(0.16, 0.88, 0.18, 0, -0.98, -0.24, IND_D, { o: [0, -0.44, 0.04], r: [-0.08, 0, 0], t: PAT.streaks, a: 'shinB', par: 'hl', n: 'hlk' }),
    B(0.22, 0.36, 0.16, 0, 0, 0, IND3, { o: [0, -0.66, -0.1], r: [0.28, 0, 0], t: PAT.plumes, par: 'hlk' }),
    B(0.14, 0.44, 0.14, 0, -0.72, -0.12, VIO_B, { o: [0, 0.18, -0.14], r: [-0.45, 0, 0], e: 1, a: 'shudder', ap: 1.4, ph: [2, 2], par: 'hlk' }),
    B(0.2, 0.08, 0.22, 0, -0.88, 0.06, VIO, { o: [0, -0.03, 0.02], e: 0.7, t: PAT.crystal, a: 'footB', par: 'hlk', n: 'hlf' }),
    B(0.11, 0.18, 0.28, 0, 0, 0, MOON, { o: [-0.068, -0.102, 0.07], r: [0.06, -0.08, 0], e: 0.9, t: PAT.crystal, par: 'hlf' }),
    B(0.11, 0.18, 0.28, 0, 0, 0, MOON, { o: [0.068, -0.102, 0.07], r: [0.06, 0.08, 0], e: 0.9, t: PAT.crystal, par: 'hlf' }),
  ]),

  // ---- Flowing Starlit Tail (multi-segment plumed stag tail) ----
  B(0.28, 0.48, 0.26, 0, 0.44, -1.62, IND3, { o: [0, -0.16, -0.16], r: [0.42, 0, 0], t: PAT.plumes, a: 'tail', k: 0.55, par: 'torso', n: 'tail' }),
  B(0.14, 0.42, 0.1, 0, 0, 0, VIO, { o: [0, -0.18, -0.26], r: [0.42, 0, 0], e: 0.65, par: 'tail' }),
  B(0.24, 0.56, 0.22, 0, -0.36, -0.3, IND_M, { o: [0, -0.24, -0.12], r: [0.28, 0, 0], t: PAT.plumes, a: 'tail2', par: 'tail', n: 'tail2' }),
  B(0.18, 0.4, 0.16, 0, 0, 0, MOON, { o: [0, -0.56, -0.2], r: [0.16, 0, 0], e: 0.85, t: PAT.plumes, par: 'tail2' }),
  B(0.1, 0.18, 0.1, 0, 0, 0, STAR, { o: [0, -0.8, -0.22], r: [0, 0.785, 0], e: 1, par: 'tail2' }),

  // ---- Arched Regal Neck, Flowing Mane & Broken Silver Halter ----
  B(0.68, 0.96, 0.74, 0, 0.46, 1.18, IND2, { o: [0, 0.36, 0.24], r: [0.56, 0, 0], t: PAT.streaks, a: 'neck', par: 'torso', n: 'neck' }),
  B(0.92, 0.76, 0.52, 0, 0, 0, IND3, { o: [0, -0.06, 0.34], r: [0.44, 0, 0], t: PAT.plumes, par: 'neck' }),
  B(0.66, 0.46, 0.32, 0, 0, 0, IND_M, { o: [0, -0.44, 0.42], r: [0.26, 0, 0], t: PAT.plumes, par: 'neck' }),
  B(0.22, 0.88, 0.32, 0, 0, 0, IND3, { o: [0, 0.48, -0.14], r: [0.52, 0, 0], t: PAT.streaks, par: 'neck' }),
  B(0.12, 0.84, 0.14, 0, 0, 0, VIO, { o: [0, 0.52, -0.28], r: [0.52, 0, 0], e: 0.65, t: PAT.veins, par: 'neck' }),
  // Weathered silver collar ring and swaying multi-link broken chain
  B(0.8, 0.16, 0.84, 0, 0, 0, SILV, { o: [0, 0.46, 0.28], r: [0.56, 0, 0], t: PAT.plate, par: 'neck' }),
  B(0.83, 0.06, 0.87, 0, 0, 0, SILV_D, { o: [0, 0.39, 0.32], r: [0.56, 0, 0], t: PAT.plate, par: 'neck' }),
  B(0.22, 0.22, 0.14, 0, 0, 0, SILV, { o: [0, 0.28, 0.68], r: [0.25, 0, 0], t: PAT.plate, par: 'neck' }),
  B(0.11, 0.26, 0.06, 0, 0.22, 0.72, SILV, { o: [0, -0.14, 0.02], t: PAT.plate, a: 'tendril', k: 0.55, par: 'neck', n: 'chain1' }),
  B(0.06, 0.24, 0.11, 0, 0, 0, SILV_D, { o: [0, -0.34, 0.02], t: PAT.plate, par: 'chain1' }),
  B(0.11, 0.24, 0.06, 0, -0.44, 0.02, SILV, { o: [0, -0.12, 0], t: PAT.plate, a: 'tendril2', k: 0.7, par: 'chain1', n: 'chain2' }),
  B(0.07, 0.22, 0.11, 0, 0, 0, SILV, { o: [0, -0.32, 0.02], r: [0.22, 0.3, 0.18], t: PAT.plate, par: 'chain2' }),
  B(0.07, 0.32, 0.07, 0.16, 0.24, 0.66, SILV_D, { o: [0.04, -0.18, 0.02], r: [0.12, 0, -0.22], t: PAT.plate, a: 'tendril', ap: 1.8, k: 0.6, par: 'neck' }),
  // Upper arched neck segment
  B(0.54, 0.84, 0.58, 0, 0.76, 0.44, IND2, { o: [0, 0.32, 0.1], r: [0.26, 0, 0], t: PAT.streaks, a: 'neck2', par: 'neck', n: 'neck2' }),
  B(0.2, 0.78, 0.28, 0, 0, 0, IND3, { o: [0, 0.36, -0.22], r: [0.24, 0, 0], t: PAT.streaks, par: 'neck2' }),
  B(0.11, 0.74, 0.12, 0, 0, 0, VIO, { o: [0, 0.38, -0.34], r: [0.24, 0, 0], e: 0.75, t: PAT.veins, par: 'neck2' }),
  B(0.34, 0.46, 0.22, 0, 0, 0, IND3, { o: [0, 0.22, 0.34], r: [0.2, 0, 0], t: PAT.plumes, par: 'neck2' }),

  // ---- Sculpted Noble Stag Head, Jaw, Ears & Eyes ----
  B(0.6, 0.58, 0.78, 0, 0.74, 0.24, IND2, { o: [0, 0.08, 0.16], t: PAT.streaks, a: 'head', par: 'neck2', n: 'head' }),
  B(0.46, 0.24, 0.56, 0, 0, 0, IND2, { o: [0, 0.28, 0.44], r: [0.3, 0, 0], t: PAT.streaks, par: 'head' }),
  B(0.38, 0.3, 0.66, 0, 0, 0, IND3, { o: [0, 0, 0.8], r: [0.12, 0, 0], t: PAT.streaks, par: 'head' }),
  B(0.14, 0.09, 0.62, 0, 0, 0, MOON, { o: [0, 0.14, 0.84], r: [0.14, 0, 0], e: 0.75, t: PAT.crystal, par: 'head' }),
  B(0.32, 0.22, 0.14, 0, 0, 0, IND_D, { o: [0, -0.02, 1.14], par: 'head' }),
  B(0.12, 0.18, 0.06, 0, 0, 0, STAR, { o: [0, 0.34, 0.52], r: [0.35, 0, 0], e: 1, par: 'head' }),
  // Articulated lower jaw and moon-tipped throat beard
  B(0.3, 0.16, 0.66, 0, -0.14, 0.36, IND1, { o: [0, -0.06, 0.36], t: PAT.streaks, a: 'jawB', k: 0.45, par: 'head', n: 'jaw' }),
  B(0.18, 0.32, 0.16, 0, 0, 0, MOON_C, { o: [0, -0.26, 0.42], r: [0.18, 0, 0], e: 0.45, t: PAT.plumes, par: 'jaw' }),
  B(0.1, 0.16, 0.1, 0, 0, 0, MOON, { o: [0, -0.44, 0.46], e: 0.8, par: 'jaw' }),
  ...sym([
    // Cheekbone ridge, blazing moon-white eyes, alert articulated ears, antler pedicle
    B(0.14, 0.26, 0.48, 0, 0, 0, IND3, { o: [-0.28, 0.04, 0.28], r: [0.1, -0.12, 0], t: PAT.streaks, par: 'head' }),
    B(0.07, 0.16, 0.24, 0, 0, 0, STAR, { o: [-0.31, 0.15, 0.36], r: [0.08, -0.12, 0], e: 1, par: 'head' }),
    B(0.06, 0.08, 0.22, 0, 0, 0, VIO, { o: [-0.3, 0.18, 0.18], r: [0.16, -0.08, 0], e: 0.9, par: 'head' }),
    B(0.14, 0.42, 0.16, -0.28, 0.3, -0.08, IND2, { o: [-0.16, 0.16, -0.04], r: [-0.22, -0.24, 0.72], t: PAT.streaks, a: 'earA', par: 'head', n: 'ear' }),
    B(0.08, 0.3, 0.06, 0, 0, 0, IND_M, { o: [-0.14, 0.16, 0.02], r: [-0.22, -0.24, 0.72], par: 'ear' }),
    B(0.22, 0.16, 0.22, 0, 0, 0, VIO_D, { o: [-0.22, 0.4, 0.08], r: [-0.15, 0, 0.32], e: 0.6, t: PAT.crystal, par: 'head' }),

    // ---- Monumental Crystalline Antler Rack (9 branching beams & tines per side) ----
    B(0.15, 1.04, 0.15, 0, 0, 0, MOON, { o: [-0.46, 0.86, -0.04], r: [-0.26, 0, 0.46], e: 0.9, t: PAT.crystal, par: 'head' }),
    B(0.11, 0.78, 0.11, 0, 0, 0, MOON, { o: [-0.36, 0.74, 0.42], r: [1.22, -0.1, 0.08], e: 0.9, t: PAT.crystal, par: 'head' }),
    B(0.1, 0.76, 0.1, 0, 0, 0, MOON_C, { o: [-0.66, 1.32, 0.22], r: [0.8, -0.15, 0.28], e: 0.9, t: PAT.crystal, par: 'head' }),
    B(0.13, 1.16, 0.13, 0, 0, 0, MOON, { o: [-1.06, 1.72, -0.34], r: [-0.3, 0, 0.62], e: 0.9, t: PAT.crystal, par: 'head' }),
    B(0.1, 0.84, 0.1, 0, 0, 0, MOON, { o: [-1.42, 1.78, -0.22], r: [0.18, 0, 1.22], e: 0.9, t: PAT.crystal, par: 'head' }),
    B(0.1, 0.96, 0.1, 0, 0, 0, MOON, { o: [-1.48, 2.62, -0.62], r: [-0.22, 0, 0.16], e: 0.95, t: PAT.crystal, par: 'head' }),
    B(0.1, 0.94, 0.1, 0, 0, 0, MOON_C, { o: [-0.94, 2.26, -0.44], r: [-0.14, 0, -0.38], e: 0.92, t: PAT.crystal, par: 'head' }),
    B(0.09, 0.78, 0.09, 0, 0, 0, MOON, { o: [-1.44, 2.28, -0.82], r: [-0.88, 0, 0.34], e: 0.9, t: PAT.crystal, par: 'head' }),
    B(0.08, 0.62, 0.08, 0, 0, 0, MOON_C, { o: [-0.54, 1.56, -0.22], r: [-0.18, 0, -0.46], e: 0.9, t: PAT.crystal, par: 'head' }),
  ]),

  // ---- Phase 2 (1-2): Suspended Eclipse Crescent Halo & Blazing Antler Star-Tips ----
  B(0.24, 0.24, 0.1, 0, 1.86, -0.32, ECLIPSE, { r: [0, 0, 0.785], e: 1, a: 'pulse', ph: [1, 2], par: 'head', n: 'crescent' }),
  B(0.46, 0.46, 0.08, 0, 0, -0.04, IND_D, { r: [0, 0, 0.785], a: 'pulse', ph: [1, 2], par: 'crescent' }),
  B(0.54, 0.16, 0.12, 0, 0, 0, STAR, { o: [0, -0.52, 0], e: 1, t: PAT.crystal, a: 'bloom', k: 0.35, ph: [1, 2], par: 'crescent' }),
  ...sym([
    B(0.36, 0.15, 0.12, 0, 0, 0, MOON, { o: [-0.38, -0.38, 0], r: [0, 0, -0.68], e: 1, t: PAT.crystal, a: 'bloom', k: 0.35, ph: [1, 2], par: 'crescent' }),
    B(0.14, 0.4, 0.11, 0, 0, 0, STAR, { o: [-0.52, -0.06, 0], r: [0, 0, -0.06], e: 1, t: PAT.crystal, a: 'bloom', k: 0.35, ph: [1, 2], par: 'crescent' }),
    B(0.11, 0.36, 0.1, 0, 0, 0, ECLIPSE, { o: [-0.42, 0.26, 0], r: [0, 0, -0.58], e: 1, t: PAT.crystal, a: 'bloom', k: 0.35, ph: [1, 2], par: 'crescent' }),
    // Star-tips igniting at the major antler tine points
    B(0.14, 0.14, 0.14, -0.38, 0.88, 0.78, STAR, { r: [0.785, 0.785, 0], e: 1, a: 'pulse', ph: [1, 2], par: 'head' }),
    B(0.18, 0.18, 0.18, -1.8, 1.9, -0.14, ECLIPSE, { r: [0.785, 0.785, 0], e: 1, a: 'pulse', ap: 1.1, ph: [1, 2], par: 'head' }),
    B(0.22, 0.22, 0.22, -1.56, 3.08, -0.72, STAR, { r: [0.785, 0.785, 0], e: 1, a: 'pulse', ap: 2.2, ph: [1, 2], par: 'head' }),
    B(0.18, 0.18, 0.18, -0.76, 2.7, -0.5, VIO_B, { r: [0.785, 0.785, 0], e: 1, a: 'pulse', ap: 3.3, ph: [1, 2], par: 'head' }),
  ], 0.9),

  // ---- Phase 3 (2): Spinning Eclipse Ring Behind Antlers & Wild Spectral Flames ----
  B(0.14, 0.14, 0.14, 0, 1.86, -0.56, STAR, { r: [0, 0, 0.785], e: 1, t: PAT.crystal, a: 'orbitZ', ph: [2, 2], par: 'head', n: 'ering' }),
  ...ring(8, (c, s, i) => B(
    0.11, 0.72, 0.08, 0, 0, 0,
    i % 2 === 0 ? VIO_B : ECLIPSE,
    { o: [c * 1.12, s * 1.12, 0], r: [0, 0, (i / 8) * Math.PI * 2], e: 1, t: PAT.crystal, ph: [2, 2], par: 'ering' },
  )),
  B(0.18, 0.18, 0.1, 0, 0, 0, STAR, { o: [0, 1.34, 0], r: [0, 0, 0.785], e: 1, ph: [2, 2], par: 'ering' }),
  B(0.18, 0.18, 0.1, 0, 0, 0, STAR, { o: [0, -1.34, 0], r: [0, 0, 0.785], e: 1, ph: [2, 2], par: 'ering' }),
  // Spectral violet-white flames along spine, mane, and flanks
  B(0.22, 0.92, 0.24, 0, 0.88, 0.72, VIO, { o: [0, 0.42, -0.1], r: [-0.28, 0, 0], e: 1, a: 'tendril', ph: [2, 2], par: 'torso' }),
  B(0.12, 0.58, 0.14, 0, 0.88, 0.66, VIO_B, { o: [0, 0.28, -0.06], r: [-0.22, 0, 0], e: 1, a: 'shudder', ap: 0.6, ph: [2, 2], par: 'torso' }),
  B(0.24, 1.08, 0.26, 0, 0.74, 0.02, VIO, { o: [0, 0.5, -0.14], r: [-0.34, 0, 0], e: 1, a: 'tendril', ap: 1.4, ph: [2, 2], par: 'torso' }),
  B(0.12, 0.66, 0.14, 0, 0.74, -0.04, STAR, { o: [0, 0.32, -0.08], r: [-0.28, 0, 0], e: 1, a: 'shudder', ap: 2.1, ph: [2, 2], par: 'torso' }),
  B(0.2, 0.86, 0.22, 0, 0.72, -0.82, VIO_B, { o: [0, 0.4, -0.16], r: [-0.42, 0, 0], e: 1, a: 'tendril', ap: 2.8, ph: [2, 2], par: 'torso' }),
  B(0.18, 0.72, 0.18, 0, 0.44, -0.28, VIO, { o: [0, 0.26, -0.26], r: [-0.72, 0, 0], e: 1, a: 'tendril', ap: 0.9, ph: [2, 2], par: 'neck' }),
  B(0.16, 0.68, 0.16, 0, 0.36, -0.34, VIO_B, { o: [0, 0.24, -0.26], r: [-0.82, 0, 0], e: 1, a: 'tendril', ap: 2.2, ph: [2, 2], par: 'neck2' }),
  B(0.3, 0.44, 0.12, 0, -0.08, 0.56, VIO_B, { o: [0, -0.16, 0.16], r: [0.35, 0, 0], e: 1, a: 'shudder', ap: 1.7, ph: [2, 2], par: 'neck' }),
  ...sym([
    B(0.12, 0.56, 0.14, -0.62, 0.42, 0.76, VIO_B, { o: [-0.14, 0.28, -0.18], r: [-0.52, 0, 0.32], e: 1, a: 'shudder', ap: 0.5, ph: [2, 2], par: 'torso' }),
    B(0.12, 0.5, 0.14, -0.6, 0.32, -1.04, VIO, { o: [-0.12, 0.26, -0.2], r: [-0.58, 0, 0.28], e: 1, a: 'tendril', ap: 2.5, ph: [2, 2], par: 'torso' }),
  ], 1.1),
];
