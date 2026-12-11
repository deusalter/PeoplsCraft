import { B, dark, mixCol, PAT, type Part, type PartX, ring, sym } from './shared';

// Kuranga (b_hart): Moonbound Eclipse Stag-Spirit — contoured midnight-indigo cervid ribcage,
// arched chest, high withers, tucked waist, muscular sloping haunches, chased weathered-silver
// lunar breast-barding & haunch harness straps with broken ritual rings, glowing violet dorsal
// spine crest, star-constellation coat flecks, 4 articulated 3-segment galloping legs planted
// cleanly on y = 0, regal S-arched neck with layered starlit mane & swaying broken silver chain,
// sculpted stag skull, monumental sweeping crystalline antler rack, Phase 2 dark-framed eclipse
// crescent halo & antler star-tips, and Phase 3 spinning eclipse rune-ring & spectral flames.

// Deep midnight-indigo celestial hide (80%+ rich sculpted opaque silhouette)
const IND_VOID = 0x100c1e;
const IND1 = 0x1b1530;
const IND2 = 0x2b204a;
const IND3 = 0x423170;
const IND_D = dark(IND1, 0.62);
const IND_M = mixCol(IND3, 0x9682cc, 0.38);

// Weathered chased-silver lunar ritual barding, fetlock guards, bridle & broken chain
const SILV_DK = 0x5c667a;
const SILV = 0x9eaac0;
const SILV_HI = 0xd6e0f2;

// Surgical clamped lunar crystal, amethyst & star accents (e: 0.40..0.72 for crisp silhouettes)
const VIO_D = 0x5e2892;
const VIO = 0xbc58f4;
const VIO_B = mixCol(VIO, 0xfff0ff, 0.45);
const MOON_DK = 0x9eaac4;
const MOON = 0xffebd0;
const MOON_C = 0xd0e6ff;
const ECLIPSE = 0x8ef2de;
const STAR = 0xfff8ec;

/** Orient a box of thickness `w` x `d` so its Y-axis spans local segment A -> B (exact under `sym`). */
const seg = (
  ax: number, ay: number, az: number,
  bx: number, by: number, bz: number,
  w: number, d: number, c: number,
  x?: PartX,
  p: [number, number, number] = [0, 0, 0],
): Part => {
  const dx = bx - ax, dy = by - ay, dz = bz - az;
  const len = Math.hypot(dx, dy, dz) || 0.01;
  const rx = Math.atan2(dz, dy);
  const rz = -Math.asin(Math.max(-1, Math.min(1, dx / len)));
  return {
    s: [w, +len.toFixed(3), d],
    p,
    o: [+((ax + bx) * 0.5).toFixed(3), +((ay + by) * 0.5).toFixed(3), +((az + bz) * 0.5).toFixed(3)],
    r: [+rx.toFixed(3), 0, +rz.toFixed(3)],
    c,
    ...x,
  };
};

export const hart: Part[] = [
  // ---- 1. Contoured Cervid Torso, Chased-Silver Lunar Barding, Spine Crest & Star Flanks (49 parts) ----
  // Deep breathing ribcage core
  B(1.16, 1.38, 1.22, 0, 2.48, 0, IND1, { o: [0, 0.02, 0.68], t: PAT.streaks, a: 'breath', n: 'torso' }),
  // High sculpted withers, arched deep brisket prow, sternum keel, tucked athletic waist & sloping haunches
  B(0.74, 0.42, 0.94, 0, 0, 0, IND2, { o: [0, 0.70, 0.74], r: [0.22, 0, 0], t: PAT.streaks, par: 'torso' }),
  B(0.98, 1.14, 0.48, 0, 0, 0, IND2, { o: [0, -0.04, 1.26], r: [0.16, 0, 0], t: PAT.streaks, par: 'torso' }),
  B(0.78, 0.34, 1.06, 0, 0, 0, IND_VOID, { o: [0, -0.60, 0.62], r: [-0.14, 0, 0], t: PAT.streaks, par: 'torso' }),
  B(0.94, 1.08, 0.98, 0, 0, 0, IND1, { o: [0, 0.06, -0.18], t: PAT.streaks, par: 'torso' }),
  B(0.72, 0.38, 0.88, 0, 0, 0, IND_VOID, { o: [0, -0.34, -0.36], r: [-0.28, 0, 0], t: PAT.streaks, par: 'torso' }),
  B(1.08, 1.22, 1.08, 0, 0, 0, IND1, { o: [0, 0.06, -1.04], r: [-0.08, 0, 0], t: PAT.streaks, par: 'torso' }),
  B(0.84, 0.90, 0.42, 0, 0, 0, IND2, { o: [0, 0.14, -1.52], r: [-0.26, 0, 0], t: PAT.streaks, par: 'torso' }),
  // Chased weathered-silver lunar breast-barding & dorsal ritual crupper ring
  B(0.88, 0.66, 0.18, 0, 0, 0, SILV, { o: [0, -0.04, 1.48], r: [0.18, 0, 0], t: PAT.plate, par: 'torso' }),
  B(0.98, 0.18, 0.22, 0, 0, 0, SILV_DK, { o: [0, 0.28, 1.42], r: [0.20, 0, 0], t: PAT.runes, par: 'torso' }),
  B(0.68, 0.22, 0.20, 0, 0, 0, SILV_HI, { o: [0, -0.38, 1.44], r: [0.10, 0, 0], t: PAT.plate, par: 'torso' }),
  B(0.28, 0.28, 0.10, 0, 0, 0, ECLIPSE, { o: [0, -0.02, 1.58], r: [0.18, 0, 0.785], e: 0.54, t: PAT.crystal, a: 'pulse', par: 'torso' }),
  B(0.72, 0.12, 0.48, 0, 0, 0, SILV_DK, { o: [0, 0.66, -1.24], r: [-0.14, 0, 0], t: PAT.runes, par: 'torso' }),
  B(0.32, 0.10, 0.32, 0, 0, 0, SILV_HI, { o: [0, 0.73, -1.26], r: [-0.14, 0.785, 0], t: PAT.plate, par: 'torso' }),
  // Luminous violet dorsal spine crest (segmented along withers -> loin -> croup)
  B(0.22, 0.18, 0.86, 0, 0, 0, VIO, { o: [0, 0.86, 0.66], r: [0.18, 0, 0], e: 0.46, t: PAT.veins, par: 'torso' }),
  B(0.20, 0.16, 0.94, 0, 0, 0, VIO, { o: [0, 0.69, -0.16], e: 0.44, t: PAT.veins, par: 'torso' }),
  B(0.18, 0.14, 0.76, 0, 0, 0, VIO, { o: [0, 0.68, -0.94], r: [-0.12, 0, 0], e: 0.42, t: PAT.veins, par: 'torso' }),
  B(0.12, 0.24, 0.34, 0, 0, 0, IND3, { o: [0, 0.88, 0.94], r: [0.34, 0, 0], t: PAT.plumes, par: 'torso' }),
  B(0.12, 0.20, 0.36, 0, 0, 0, IND3, { o: [0, 0.74, 0.20], r: [0.08, 0, 0], t: PAT.plumes, par: 'torso' }),
  // Symmetric sculpted shoulders, muscular haunches, lunar harness straps & star-constellation flecks
  ...sym([
    B(0.22, 0.82, 0.70, 0, 0, 0, IND2, { o: [-0.56, 0.26, 0.84], r: [0.20, 0.10, 0.12], t: PAT.streaks, par: 'torso' }),
    B(0.16, 0.64, 0.88, 0, 0, 0, IND3, { o: [-0.54, 0.26, 0.16], r: [0.06, -0.06, 0.14], t: PAT.streaks, par: 'torso' }),
    B(0.22, 0.80, 0.78, 0, 0, 0, IND2, { o: [-0.54, 0.16, -1.04], r: [-0.16, -0.10, -0.10], t: PAT.streaks, par: 'torso' }),
    B(0.14, 0.42, 0.66, 0, 0, 0, IND_VOID, { o: [-0.48, -0.24, -0.32], r: [-0.18, 0.08, -0.14], t: PAT.streaks, par: 'torso' }),
    // Chased-silver shoulder crescent barding, girth strap & broken haunch harness ring
    B(0.14, 0.56, 0.54, 0, 0, 0, SILV, { o: [-0.66, 0.18, 1.06], r: [0.22, 0.28, 0.12], t: PAT.plate, par: 'torso' }),
    B(0.10, 0.14, 0.62, 0, 0, 0, SILV_HI, { o: [-0.68, 0.44, 1.02], r: [0.24, 0.26, 0.16], t: PAT.runes, par: 'torso' }),
    B(0.10, 1.18, 0.14, 0, 0, 0, SILV_DK, { o: [-0.56, 0.04, 0.34], r: [-0.18, 0, 0.06], t: PAT.runes, par: 'torso' }),
    B(0.10, 0.14, 0.82, 0, 0, 0, SILV, { o: [-0.63, 0.14, -1.16], r: [-0.28, -0.16, 0], t: PAT.runes, par: 'torso' }),
    B(0.12, 0.24, 0.24, 0, 0, 0, SILV_HI, { o: [-0.66, 0.02, -0.82], r: [0.785, -0.12, 0], t: PAT.plate, par: 'torso' }),
    // Star-constellation coat flecks (crisp pinpoint diamonds along shoulder, flank & haunch)
    B(0.05, 0.14, 0.14, 0, 0, 0, STAR, { o: [-0.69, 0.40, 0.90], r: [0.785, 0, 0], e: 0.62, par: 'torso' }),
    B(0.05, 0.09, 0.09, 0, 0, 0, MOON_C, { o: [-0.67, -0.06, 0.66], r: [0.785, 0, 0], e: 0.58, par: 'torso' }),
    B(0.05, 0.12, 0.12, 0, 0, 0, MOON, { o: [-0.54, 0.34, 0.04], r: [0.785, 0, 0], e: 0.58, par: 'torso' }),
    B(0.05, 0.09, 0.09, 0, 0, 0, ECLIPSE, { o: [-0.52, -0.10, -0.34], r: [0.785, 0, 0], e: 0.58, par: 'torso' }),
    B(0.05, 0.14, 0.14, 0, 0, 0, STAR, { o: [-0.65, 0.30, -0.96], r: [0.785, 0, 0], e: 0.62, par: 'torso' }),
    B(0.05, 0.10, 0.10, 0, 0, 0, MOON_C, { o: [-0.62, -0.14, -1.26], r: [0.785, 0, 0], e: 0.58, par: 'torso' }),
  ]),

  // ---- 2. Four Articulated 3-Segment Galloping Legs (planted cleanly on y = 0, 58 parts) ----
  ...sym([
    // Foreleg (14 parts/side): muscular shoulder/arm -> fluted cannon + silver fetlock guard -> cloven hooves
    B(0.34, 0.96, 0.44, -0.46, 2.02, 0.96, IND2, { o: [0, -0.44, 0.02], r: [-0.08, 0, 0], t: PAT.streaks, a: 'legA', n: 'fl' }),
    B(0.32, 0.48, 0.50, 0, 0, 0, IND3, { o: [-0.06, -0.10, 0.04], r: [0.16, 0, 0.08], t: PAT.streaks, par: 'fl' }),
    B(0.24, 0.24, 0.26, 0, 0, 0, IND1, { o: [0, -0.92, 0.05], t: PAT.plate, par: 'fl' }),
    B(0.27, 0.14, 0.29, 0, 0, 0, SILV, { o: [0, -0.90, 0.06], r: [0.08, 0, 0], t: PAT.plate, par: 'fl' }),
    // Fore cannon + chased-silver fetlock greave + feathered spectral tuft
    B(0.16, 0.88, 0.18, 0, -0.94, 0.04, IND_D, { o: [0, -0.44, -0.02], t: PAT.streaks, a: 'shinA', par: 'fl', n: 'flk' }),
    B(0.21, 0.42, 0.22, 0, 0, 0, SILV, { o: [0, -0.46, 0.01], t: PAT.runes, par: 'flk' }),
    B(0.23, 0.10, 0.24, 0, 0, 0, SILV_DK, { o: [0, -0.68, 0.01], t: PAT.plate, par: 'flk' }),
    B(0.22, 0.38, 0.16, 0, 0, 0, IND3, { o: [0, -0.64, -0.14], r: [0.30, 0, 0], t: PAT.plumes, par: 'flk' }),
    B(0.16, 0.26, 0.12, 0, 0, 0, IND_M, { o: [0, -0.78, -0.18], r: [0.42, 0, 0], t: PAT.plumes, par: 'flk' }),
    B(0.14, 0.48, 0.14, 0, -0.72, -0.16, VIO_B, { o: [0, 0.20, -0.14], r: [-0.46, 0, 0], e: 0.56, a: 'shudder', ph: [2, 2], par: 'flk' }),
    // Fore pastern coronet + silver dewclaw + cloven moon-glow hooves (minY = 0.00)
    B(0.21, 0.08, 0.23, 0, -0.88, 0, VIO, { o: [0, -0.03, 0.02], e: 0.42, t: PAT.crystal, a: 'footA', par: 'flk', n: 'flf' }),
    B(0.10, 0.10, 0.14, 0, 0, 0, SILV_HI, { o: [0, -0.05, -0.10], r: [-0.32, 0, 0], t: PAT.plate, par: 'flf' }),
    B(0.11, 0.18, 0.28, 0, 0, 0, MOON, { o: [-0.068, -0.102, 0.07], r: [0.06, -0.08, 0], e: 0.48, t: PAT.crystal, par: 'flf' }),
    B(0.11, 0.18, 0.28, 0, 0, 0, MOON, { o: [0.068, -0.102, 0.07], r: [0.06, 0.08, 0], e: 0.48, t: PAT.crystal, par: 'flf' }),

    // Hindleg (15 parts/side): muscular thigh & true angled cervid hock -> fluted cannon + fetlock -> hooves
    B(0.38, 0.98, 0.62, -0.48, 2.06, -1.04, IND1, { o: [0, -0.44, -0.04], r: [0.22, 0, 0], t: PAT.streaks, a: 'legB', n: 'hl' }),
    B(0.36, 0.56, 0.68, 0, 0, 0, IND2, { o: [-0.06, -0.08, -0.10], r: [0.10, 0, 0.06], t: PAT.streaks, par: 'hl' }),
    B(0.24, 0.44, 0.30, 0, 0, 0, IND1, { o: [0, -0.82, -0.18], r: [-0.54, 0, 0], t: PAT.streaks, par: 'hl' }),
    B(0.20, 0.22, 0.28, 0, 0, 0, IND3, { o: [0, -0.94, -0.32], r: [-0.36, 0, 0], t: PAT.plate, par: 'hl' }),
    B(0.25, 0.13, 0.28, 0, 0, 0, SILV, { o: [0, -0.94, -0.22], r: [-0.34, 0, 0], t: PAT.plate, par: 'hl' }),
    // Hind cannon + chased-silver fetlock guard + feathered spectral tuft
    B(0.16, 0.88, 0.18, 0, -0.98, -0.24, IND_D, { o: [0, -0.44, 0.04], r: [-0.08, 0, 0], t: PAT.streaks, a: 'shinB', par: 'hl', n: 'hlk' }),
    B(0.21, 0.42, 0.22, 0, 0, 0, SILV, { o: [0, -0.46, 0.04], r: [-0.08, 0, 0], t: PAT.runes, par: 'hlk' }),
    B(0.23, 0.10, 0.24, 0, 0, 0, SILV_DK, { o: [0, -0.68, 0.06], r: [-0.08, 0, 0], t: PAT.plate, par: 'hlk' }),
    B(0.22, 0.38, 0.16, 0, 0, 0, IND3, { o: [0, -0.64, -0.10], r: [0.30, 0, 0], t: PAT.plumes, par: 'hlk' }),
    B(0.16, 0.26, 0.12, 0, 0, 0, IND_M, { o: [0, -0.78, -0.14], r: [0.42, 0, 0], t: PAT.plumes, par: 'hlk' }),
    B(0.14, 0.48, 0.14, 0, -0.72, -0.12, VIO_B, { o: [0, 0.20, -0.14], r: [-0.46, 0, 0], e: 0.56, a: 'shudder', ap: 1.4, ph: [2, 2], par: 'hlk' }),
    // Hind pastern coronet + silver dewclaw + cloven moon-glow hooves (minY = 0.00)
    B(0.21, 0.08, 0.23, 0, -0.88, 0.06, VIO, { o: [0, -0.03, 0.02], e: 0.42, t: PAT.crystal, a: 'footB', par: 'hlk', n: 'hlf' }),
    B(0.10, 0.10, 0.14, 0, 0, 0, SILV_HI, { o: [0, -0.05, -0.10], r: [-0.32, 0, 0], t: PAT.plate, par: 'hlf' }),
    B(0.11, 0.18, 0.28, 0, 0, 0, MOON, { o: [-0.068, -0.102, 0.07], r: [0.06, -0.08, 0], e: 0.48, t: PAT.crystal, par: 'hlf' }),
    B(0.11, 0.18, 0.28, 0, 0, 0, MOON, { o: [0.068, -0.102, 0.07], r: [0.06, 0.08, 0], e: 0.48, t: PAT.crystal, par: 'hlf' }),
  ]),

  // ---- 3. Flowing Starlit Plumed Stag Tail (8 parts) ----
  B(0.28, 0.48, 0.26, 0, 0.44, -1.62, IND3, { o: [0, -0.16, -0.16], r: [0.42, 0, 0], t: PAT.plumes, a: 'tail', k: 0.55, par: 'torso', n: 'tail' }),
  B(0.32, 0.10, 0.28, 0, 0, 0, SILV, { o: [0, -0.06, -0.10], r: [0.42, 0, 0], t: PAT.plate, par: 'tail' }),
  B(0.22, 0.44, 0.20, 0, 0, 0, IND_M, { o: [0, -0.22, -0.22], r: [0.38, 0, 0], t: PAT.plumes, par: 'tail' }),
  B(0.12, 0.42, 0.10, 0, 0, 0, VIO, { o: [0, -0.18, -0.28], r: [0.42, 0, 0], e: 0.44, par: 'tail' }),
  B(0.24, 0.56, 0.22, 0, -0.36, -0.30, IND_M, { o: [0, -0.24, -0.12], r: [0.28, 0, 0], t: PAT.plumes, a: 'tail2', par: 'tail', n: 'tail2' }),
  B(0.20, 0.44, 0.16, 0, 0, 0, MOON_C, { o: [0, -0.48, -0.18], r: [0.20, 0, 0], e: 0.40, t: PAT.plumes, par: 'tail2' }),
  B(0.16, 0.34, 0.14, 0, 0, 0, MOON, { o: [0, -0.66, -0.22], r: [0.14, 0, 0], e: 0.48, t: PAT.plumes, par: 'tail2' }),
  B(0.10, 0.18, 0.10, 0, 0, 0, STAR, { o: [0, -0.84, -0.24], r: [0, 0.785, 0], e: 0.56, par: 'tail2' }),

  // ---- 4. Regal S-Arched Neck, Layered Starlit Mane & Broken Chased-Silver Halter/Chain (25 parts) ----
  B(0.68, 0.98, 0.74, 0, 0.46, 1.18, IND2, { o: [0, 0.36, 0.24], r: [0.56, 0, 0], t: PAT.streaks, a: 'neck', par: 'torso', n: 'neck' }),
  // Layered cascading starlit ruff & chest-bib mane
  B(0.94, 0.76, 0.52, 0, 0, 0, IND3, { o: [0, -0.06, 0.34], r: [0.44, 0, 0], t: PAT.plumes, par: 'neck' }),
  B(0.76, 0.56, 0.36, 0, 0, 0, IND_M, { o: [0, -0.38, 0.44], r: [0.30, 0, 0], t: PAT.plumes, par: 'neck' }),
  B(0.48, 0.38, 0.22, 0, 0, 0, MOON_C, { o: [0, -0.58, 0.48], r: [0.18, 0, 0], e: 0.34, t: PAT.plumes, par: 'neck' }),
  // Flowing dorsal neck mane & glowing violet vein
  B(0.24, 0.90, 0.34, 0, 0, 0, IND3, { o: [0, 0.48, -0.14], r: [0.52, 0, 0], t: PAT.plumes, par: 'neck' }),
  B(0.16, 0.82, 0.22, 0, 0, 0, IND_M, { o: [0, 0.50, -0.24], r: [0.52, 0, 0], t: PAT.plumes, par: 'neck' }),
  B(0.11, 0.84, 0.12, 0, 0, 0, VIO, { o: [0, 0.52, -0.32], r: [0.52, 0, 0], e: 0.44, t: PAT.veins, par: 'neck' }),
  // Chased-silver lunar ritual collar & broken halter rings
  B(0.82, 0.18, 0.86, 0, 0, 0, SILV, { o: [0, 0.46, 0.28], r: [0.56, 0, 0], t: PAT.runes, par: 'neck' }),
  B(0.86, 0.07, 0.90, 0, 0, 0, SILV_DK, { o: [0, 0.38, 0.32], r: [0.56, 0, 0], t: PAT.plate, par: 'neck' }),
  B(0.24, 0.24, 0.14, 0, 0, 0, SILV_HI, { o: [0, 0.28, 0.70], r: [0.25, 0, 0.785], t: PAT.plate, par: 'neck' }),
  ...sym([
    B(0.12, 0.18, 0.22, 0, 0, 0, SILV_HI, { o: [-0.46, 0.42, 0.26], r: [0.56, 0, 0.32], t: PAT.plate, par: 'neck' }),
  ]),
  // Swaying multi-link broken silver chain (chain1 -> chain2 + torn side strand)
  B(0.11, 0.26, 0.06, 0, 0.22, 0.72, SILV, { o: [0, -0.14, 0.02], t: PAT.plate, a: 'tendril', k: 0.55, par: 'neck', n: 'chain1' }),
  B(0.06, 0.24, 0.11, 0, 0, 0, SILV_DK, { o: [0, -0.34, 0.02], t: PAT.plate, par: 'chain1' }),
  B(0.11, 0.24, 0.06, 0, -0.44, 0.02, SILV, { o: [0, -0.12, 0], t: PAT.plate, a: 'tendril2', k: 0.7, par: 'chain1', n: 'chain2' }),
  B(0.07, 0.24, 0.11, 0, 0, 0, SILV_HI, { o: [0, -0.32, 0.02], r: [0.22, 0.30, 0.18], t: PAT.plate, par: 'chain2' }),
  B(0.08, 0.30, 0.08, 0.18, 0.24, 0.66, SILV_DK, { o: [0.04, -0.18, 0.02], r: [0.12, 0, -0.22], t: PAT.plate, a: 'tendril', ap: 1.8, k: 0.6, par: 'neck' }),
  B(0.07, 0.24, 0.07, -0.18, 0.24, 0.66, SILV, { o: [-0.04, -0.14, 0.02], r: [0.16, 0, 0.26], t: PAT.plate, a: 'tendril', ap: 3.1, k: 0.55, par: 'neck' }),
  // Upper arched neck segment (neck2) + layered mane + silver poll strap
  B(0.54, 0.86, 0.58, 0, 0.76, 0.44, IND2, { o: [0, 0.32, 0.10], r: [0.26, 0, 0], t: PAT.streaks, a: 'neck2', par: 'neck', n: 'neck2' }),
  B(0.36, 0.52, 0.24, 0, 0, 0, IND3, { o: [0, 0.20, 0.36], r: [0.22, 0, 0], t: PAT.plumes, par: 'neck2' }),
  B(0.22, 0.80, 0.30, 0, 0, 0, IND3, { o: [0, 0.36, -0.22], r: [0.24, 0, 0], t: PAT.plumes, par: 'neck2' }),
  B(0.15, 0.74, 0.20, 0, 0, 0, IND_M, { o: [0, 0.38, -0.32], r: [0.24, 0, 0], t: PAT.plumes, par: 'neck2' }),
  B(0.10, 0.74, 0.12, 0, 0, 0, VIO, { o: [0, 0.38, -0.38], r: [0.24, 0, 0], e: 0.46, t: PAT.veins, par: 'neck2' }),
  B(0.60, 0.12, 0.64, 0, 0, 0, SILV, { o: [0, 0.60, 0.18], r: [0.26, 0, 0], t: PAT.runes, par: 'neck2' }),

  // ---- 5. Sculpted Stag Skull, Silver Chamfron, Jaw, Ears & Monumental Crystalline Antler Rack (60 parts) ----
  // Proud sculpted cervid skull (head joint at world y = 4.44, z = 1.86)
  B(0.62, 0.58, 0.78, 0, 0.74, 0.24, IND2, { o: [0, 0.08, 0.16], t: PAT.streaks, a: 'head', par: 'neck2', n: 'head' }),
  B(0.48, 0.26, 0.58, 0, 0, 0, IND3, { o: [0, 0.28, 0.44], r: [0.30, 0, 0], t: PAT.streaks, par: 'head' }),
  B(0.38, 0.30, 0.68, 0, 0, 0, IND2, { o: [0, 0.00, 0.80], r: [0.12, 0, 0], t: PAT.streaks, par: 'head' }),
  B(0.14, 0.09, 0.64, 0, 0, 0, MOON, { o: [0, 0.15, 0.84], r: [0.14, 0, 0], e: 0.46, t: PAT.crystal, par: 'head' }),
  B(0.32, 0.22, 0.16, 0, 0, 0, IND_VOID, { o: [0, -0.02, 1.15], par: 'head' }),
  // Chased-silver lunar noseband / brow diadem & star brow-sigil
  B(0.44, 0.12, 0.16, 0, 0, 0, SILV, { o: [0, 0.06, 0.78], r: [0.12, 0, 0], t: PAT.runes, par: 'head' }),
  B(0.46, 0.14, 0.14, 0, 0, 0, SILV_HI, { o: [0, 0.32, 0.46], r: [0.34, 0, 0], t: PAT.plate, par: 'head' }),
  B(0.12, 0.16, 0.07, 0, 0, 0, STAR, { o: [0, 0.35, 0.54], r: [0.35, 0, 0.785], e: 0.62, par: 'head' }),
  // Articulated lower jaw & flowing frost-lit moon-beard
  B(0.30, 0.16, 0.68, 0, -0.14, 0.36, IND1, { o: [0, -0.06, 0.36], t: PAT.streaks, a: 'jawB', k: 0.45, par: 'head', n: 'jaw' }),
  B(0.20, 0.34, 0.18, 0, 0, 0, IND_M, { o: [0, -0.24, 0.40], r: [0.20, 0, 0], t: PAT.plumes, par: 'jaw' }),
  B(0.14, 0.28, 0.14, 0, 0, 0, MOON_C, { o: [0, -0.38, 0.44], r: [0.14, 0, 0], e: 0.38, t: PAT.plumes, par: 'jaw' }),
  B(0.10, 0.16, 0.10, 0, 0, 0, MOON, { o: [0, -0.52, 0.48], e: 0.48, par: 'jaw' }),
  ...sym([
    // Sculpted cheekbone, beveled brow ridge, blazing moon-white eye, bridle cheek-strap & alert ear (8 parts/side)
    B(0.15, 0.26, 0.50, 0, 0, 0, IND3, { o: [-0.28, 0.04, 0.28], r: [0.10, -0.12, 0], t: PAT.streaks, par: 'head' }),
    B(0.12, 0.10, 0.34, 0, 0, 0, IND_VOID, { o: [-0.28, 0.24, 0.32], r: [0.16, -0.14, 0.18], t: PAT.plate, par: 'head' }),
    B(0.07, 0.15, 0.22, 0, 0, 0, STAR, { o: [-0.32, 0.15, 0.36], r: [0.08, -0.12, 0], e: 0.72, par: 'head' }),
    B(0.06, 0.08, 0.22, 0, 0, 0, VIO, { o: [-0.30, 0.17, 0.16], r: [0.16, -0.08, 0], e: 0.52, par: 'head' }),
    B(0.07, 0.10, 0.58, 0, 0, 0, SILV, { o: [-0.32, -0.02, 0.44], r: [0.10, -0.14, 0], t: PAT.plate, par: 'head' }),
    B(0.14, 0.44, 0.16, -0.28, 0.30, -0.08, IND2, { o: [-0.16, 0.16, -0.04], r: [-0.22, -0.24, 0.72], t: PAT.streaks, a: 'earA', par: 'head', n: 'ear' }),
    B(0.08, 0.32, 0.06, 0, 0, 0, IND_M, { o: [-0.14, 0.16, 0.02], r: [-0.22, -0.24, 0.72], par: 'ear' }),
    B(0.07, 0.14, 0.07, 0, 0, 0, MOON_C, { o: [-0.30, 0.30, -0.06], r: [-0.22, -0.24, 0.72], e: 0.36, par: 'ear' }),

    // ---- Monumental Crystalline Antler Rack (16 parts/side; connected multi-segment beams & royal forks) ----
    // Pedicle socket + chased-silver burr ring
    B(0.24, 0.16, 0.24, 0, 0, 0, VIO_D, { o: [-0.22, 0.40, 0.08], r: [-0.16, 0, 0.32], e: 0.38, t: PAT.crystal, par: 'head' }),
    B(0.26, 0.09, 0.26, 0, 0, 0, SILV_DK, { o: [-0.24, 0.46, 0.07], r: [-0.16, 0, 0.32], t: PAT.runes, par: 'head' }),
    // 4-segment sweeping curved main beam (pedicle -> grand outer sweep -> royal crown apex)
    seg(-0.22, 0.44, 0.06, -0.62, 0.96, -0.08, 0.16, 0.16, MOON_DK, { e: 0.42, t: PAT.crystal, par: 'head' }),
    seg(-0.62, 0.96, -0.08, -1.18, 1.56, -0.32, 0.14, 0.14, MOON, { e: 0.46, t: PAT.crystal, par: 'head' }),
    seg(-1.18, 1.56, -0.32, -1.56, 2.22, -0.54, 0.12, 0.12, MOON, { e: 0.48, t: PAT.crystal, par: 'head' }),
    seg(-1.56, 2.22, -0.54, -1.42, 2.96, -0.68, 0.10, 0.10, MOON_C, { e: 0.52, t: PAT.crystal, par: 'head' }),
    // Chased-silver ritual rune cuff clasped around main beam 2
    B(0.20, 0.12, 0.20, 0, 0, 0, SILV, { o: [-0.90, 1.26, -0.20], r: [-0.28, 0, 0.62], t: PAT.runes, par: 'head' }),
    // 2-segment forward-curving brow tine sweeping over the eyes
    seg(-0.36, 0.62, 0.02, -0.42, 0.74, 0.52, 0.11, 0.11, MOON, { e: 0.46, t: PAT.crystal, par: 'head' }),
    seg(-0.42, 0.74, 0.52, -0.34, 1.04, 0.88, 0.08, 0.08, MOON_C, { e: 0.52, t: PAT.crystal, par: 'head' }),
    // Bez tine (sweeping forward-upward)
    seg(-0.62, 0.96, -0.08, -0.78, 1.50, 0.42, 0.10, 0.10, MOON_C, { e: 0.50, t: PAT.crystal, par: 'head' }),
    // Trez tine (bold wide outward lance)
    seg(-1.18, 1.56, -0.32, -1.82, 1.98, -0.02, 0.10, 0.10, MOON, { e: 0.50, t: PAT.crystal, par: 'head' }),
    // Inner guardian tine curving gently toward the eclipse halo
    seg(-0.90, 1.26, -0.20, -0.56, 1.92, -0.26, 0.09, 0.09, MOON_C, { e: 0.48, t: PAT.crystal, par: 'head' }),
    // Royal crown forks (inner fork, rear sweep, outer lance, inner eclipse spire)
    seg(-1.36, 1.88, -0.44, -0.92, 2.68, -0.50, 0.09, 0.09, MOON_C, { e: 0.52, t: PAT.crystal, par: 'head' }),
    seg(-1.56, 2.22, -0.54, -1.88, 2.54, -1.04, 0.09, 0.09, MOON, { e: 0.50, t: PAT.crystal, par: 'head' }),
    seg(-1.52, 2.40, -0.58, -1.94, 2.96, -0.44, 0.08, 0.08, MOON, { e: 0.54, t: PAT.crystal, par: 'head' }),
    seg(-1.48, 2.62, -0.62, -1.08, 3.16, -0.74, 0.08, 0.08, ECLIPSE, { e: 0.54, t: PAT.crystal, par: 'head' }),
  ]),

  // ---- 6. Phase 2 (1-2): Dark-Framed Eclipse Crescent Halo & Antler Star-Tips (20 parts) ----
  B(0.46, 0.46, 0.10, 0, 1.92, -0.36, IND_VOID, { r: [0, 0, 0.785], t: PAT.plate, a: 'pulse', ph: [1, 2], par: 'head', n: 'crescent' }),
  B(0.54, 0.54, 0.06, 0, 0, -0.04, SILV_DK, { r: [0, 0, 0.785], t: PAT.runes, a: 'pulse', ph: [1, 2], par: 'crescent' }),
  B(0.24, 0.24, 0.12, 0, 0, 0.02, ECLIPSE, { r: [0, 0, 0.785], e: 0.56, t: PAT.crystal, a: 'pulse', ph: [1, 2], par: 'crescent' }),
  B(0.56, 0.15, 0.12, 0, 0, 0, MOON, { o: [0, -0.52, 0], e: 0.54, t: PAT.crystal, a: 'bloom', k: 0.35, ph: [1, 2], par: 'crescent' }),
  ...sym([
    // Dark-silver bezel framing the luminous eclipse crescent horns
    B(0.40, 0.18, 0.08, 0, 0, 0, SILV_DK, { o: [-0.40, -0.40, -0.05], r: [0, 0, -0.68], t: PAT.plate, a: 'bloom', k: 0.35, ph: [1, 2], par: 'crescent' }),
    B(0.36, 0.14, 0.12, 0, 0, 0, MOON, { o: [-0.38, -0.38, 0.01], r: [0, 0, -0.68], e: 0.54, t: PAT.crystal, a: 'bloom', k: 0.35, ph: [1, 2], par: 'crescent' }),
    B(0.14, 0.42, 0.11, 0, 0, 0, ECLIPSE, { o: [-0.54, -0.06, 0.01], r: [0, 0, -0.06], e: 0.58, t: PAT.crystal, a: 'bloom', k: 0.35, ph: [1, 2], par: 'crescent' }),
    B(0.11, 0.38, 0.10, 0, 0, 0, VIO_B, { o: [-0.44, 0.28, 0.01], r: [0, 0, -0.58], e: 0.56, t: PAT.crystal, a: 'bloom', k: 0.35, ph: [1, 2], par: 'crescent' }),
    // Star-tips igniting cleanly at the major crystalline antler tips
    B(0.14, 0.14, 0.14, -0.34, 1.04, 0.88, STAR, { r: [0.785, 0.785, 0], e: 0.62, a: 'pulse', ph: [1, 2], par: 'head' }),
    B(0.18, 0.18, 0.18, -1.82, 1.98, -0.02, ECLIPSE, { r: [0.785, 0.785, 0], e: 0.58, a: 'pulse', ap: 1.1, ph: [1, 2], par: 'head' }),
    B(0.20, 0.20, 0.20, -1.42, 2.96, -0.68, STAR, { r: [0.785, 0.785, 0], e: 0.62, a: 'pulse', ap: 2.2, ph: [1, 2], par: 'head' }),
    B(0.17, 0.17, 0.17, -0.92, 2.68, -0.50, VIO_B, { r: [0.785, 0.785, 0], e: 0.58, a: 'pulse', ap: 3.3, ph: [1, 2], par: 'head' }),
  ], 0.9),

  // ---- 7. Phase 3 (2): Spinning Silver-and-Eclipse Rune-Ring & Spectral Violet Flames (25 parts) ----
  B(0.16, 0.16, 0.14, 0, 1.92, -0.58, ECLIPSE, { r: [0, 0, 0.785], e: 0.54, t: PAT.crystal, a: 'orbitZ', ph: [2, 2], par: 'head', n: 'ering' }),
  ...ring(8, (c, s, i) => {
    const gilt = i % 2 === 0;
    return B(
      gilt ? 0.13 : 0.10,
      0.74,
      0.09,
      0, 0, 0,
      gilt ? SILV : (i % 4 === 1 ? VIO_B : ECLIPSE),
      {
        o: [+(c * 1.14).toFixed(3), +(s * 1.14).toFixed(3), 0],
        r: [0, 0, +((i / 8) * Math.PI * 2).toFixed(4)],
        e: gilt ? 0 : 0.54,
        t: gilt ? PAT.runes : PAT.crystal,
        ph: [2, 2],
        par: 'ering',
      },
    );
  }),
  ...ring(4, (c, s, i) => B(0.18, 0.18, 0.10, 0, 0, 0, i % 2 === 0 ? STAR : ECLIPSE, {
    o: [+(c * 1.38).toFixed(3), +(s * 1.38).toFixed(3), 0],
    r: [0, 0, 0.785],
    e: 0.58,
    t: PAT.crystal,
    ph: [2, 2],
    par: 'ering',
  })),
  // Flowing spectral violet flames along spine, mane, chest & flanks
  B(0.22, 0.92, 0.24, 0, 0.88, 0.72, VIO, { o: [0, 0.42, -0.10], r: [-0.28, 0, 0], e: 0.52, a: 'tendril', ph: [2, 2], par: 'torso' }),
  B(0.12, 0.58, 0.14, 0, 0.88, 0.66, VIO_B, { o: [0, 0.28, -0.06], r: [-0.22, 0, 0], e: 0.58, a: 'shudder', ap: 0.6, ph: [2, 2], par: 'torso' }),
  B(0.24, 1.08, 0.26, 0, 0.74, 0.02, VIO, { o: [0, 0.50, -0.14], r: [-0.34, 0, 0], e: 0.52, a: 'tendril', ap: 1.4, ph: [2, 2], par: 'torso' }),
  B(0.12, 0.66, 0.14, 0, 0.74, -0.04, MOON_C, { o: [0, 0.32, -0.08], r: [-0.28, 0, 0], e: 0.58, a: 'shudder', ap: 2.1, ph: [2, 2], par: 'torso' }),
  B(0.20, 0.86, 0.22, 0, 0.72, -0.82, VIO_B, { o: [0, 0.40, -0.16], r: [-0.42, 0, 0], e: 0.54, a: 'tendril', ap: 2.8, ph: [2, 2], par: 'torso' }),
  B(0.18, 0.74, 0.18, 0, 0.44, -0.28, VIO, { o: [0, 0.26, -0.26], r: [-0.72, 0, 0], e: 0.52, a: 'tendril', ap: 0.9, ph: [2, 2], par: 'neck' }),
  B(0.16, 0.70, 0.16, 0, 0.36, -0.34, VIO_B, { o: [0, 0.24, -0.26], r: [-0.82, 0, 0], e: 0.56, a: 'tendril', ap: 2.2, ph: [2, 2], par: 'neck2' }),
  B(0.28, 0.44, 0.12, 0, -0.08, 0.56, VIO_B, { o: [0, -0.16, 0.16], r: [0.35, 0, 0], e: 0.54, a: 'shudder', ap: 1.7, ph: [2, 2], par: 'neck' }),
  ...sym([
    B(0.12, 0.56, 0.14, -0.62, 0.42, 0.76, VIO_B, { o: [-0.14, 0.28, -0.18], r: [-0.52, 0, 0.32], e: 0.54, a: 'shudder', ap: 0.5, ph: [2, 2], par: 'torso' }),
    B(0.12, 0.52, 0.14, -0.60, 0.32, -1.04, VIO, { o: [-0.12, 0.26, -0.20], r: [-0.58, 0, 0.28], e: 0.52, a: 'tendril', ap: 2.5, ph: [2, 2], par: 'torso' }),
  ], 1.1),
];
