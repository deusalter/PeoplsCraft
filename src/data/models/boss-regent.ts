import { B, PAT, type Part, dark, mixCol, sym } from './shared';

// Jīmūt (b_regent): Tempest Regent — colossal storm-raptor with aerodynamic feathered fuselage, S-curved
// ruffed neck, crowned eagle head, 3-stage articulated wings with fanned primaries, wedge tail, and diving talons.
const RG_NAVY = 0x202946;
const RG1 = 0x3b4b7c;
const RG2 = 0x5669a0;
const RG3 = 0x8ba4e2;
const RG_W = 0xe8eef8;
const RG_W2 = mixCol(RG_W, RG3, 0.28);
const RG_GOLD = 0xf4c44e;
const RG_GOLD2 = 0xc6861e;
const RG_DARKGOLD = dark(RG_GOLD2, 0.62);
const BOLT_C = 0xfff3a8;
const BOLT_HOT = 0xffd24c;

export const regent: Part[] = [
  // ---- Aerodynamic Raptor Torso (root 'body', breathing pectoral keel & layered mantle) ----
  B(1.42, 1.18, 2.1, 0, 1.55, 0, RG1, { t: PAT.plumes, a: 'breath', n: 'body' }),
  // Tapered chest keel & ventral breastbone
  B(1.22, 0.94, 0.86, 0, 0, 0, RG_W, { o: [0, -0.14, 0.88], r: [-0.22, 0, 0], t: PAT.plumes, a: 'breath', par: 'body' }),
  B(0.84, 0.4, 1.64, 0, 0, 0, RG_W2, { o: [0, -0.56, 0.32], r: [0.08, 0, 0], t: PAT.plumes, a: 'breath', par: 'body' }),
  B(0.44, 0.22, 1.12, 0, 0, 0, RG_W, { o: [0, -0.72, 0.56], r: [-0.14, 0, 0], t: PAT.plumes, a: 'breath', par: 'body' }),
  B(0.96, 0.44, 1.16, 0, 0, 0, RG_W2, { o: [0, -0.44, -0.66], r: [0.24, 0, 0], t: PAT.plumes, par: 'body' }),
  // Deep navy dorsal mantle & sleek tapered rump/pelvis
  B(1.34, 0.28, 1.86, 0, 0, 0, RG_NAVY, { o: [0, 0.56, 0.06], r: [-0.05, 0, 0], t: PAT.plumes, par: 'body' }),
  B(1.08, 0.34, 0.62, 0, 0, 0, dark(RG1, 0.82), { o: [0, 0.48, 0.94], r: [0.22, 0, 0], t: PAT.plumes, par: 'body' }),
  B(1.04, 0.78, 0.96, 0, 0, 0, RG2, { o: [0, 0.16, -1.26], r: [0.1, 0, 0], t: PAT.plumes, par: 'body' }),
  B(0.74, 0.48, 0.66, 0, 0, 0, RG_NAVY, { o: [0, 0.12, -1.78], r: [0.06, 0, 0], t: PAT.plumes, par: 'body' }),
  // Layered scapular shoulder feathers, side flanks, & golden pectoral chevrons
  ...sym([
    B(0.56, 0.3, 1.38, 0, 0, 0, RG_NAVY, { o: [-0.66, 0.46, 0.24], r: [-0.05, 0.12, -0.22], t: PAT.plumes, par: 'body' }),
    B(0.44, 0.26, 1.24, 0, 0, 0, RG2, { o: [-0.74, 0.22, -0.18], r: [0.04, 0.18, -0.35], t: PAT.plumes, par: 'body' }),
    B(0.32, 0.56, 1.28, 0, 0, 0, RG_W2, { o: [-0.64, -0.18, 0.22], r: [0.06, 0.08, 0.18], t: PAT.plumes, par: 'body' }),
    B(0.22, 0.52, 0.18, 0, 0, 0, RG_GOLD, { o: [-0.54, -0.1, 0.82], r: [-0.18, -0.32, 0.24], t: PAT.plate, e: 0.25, par: 'body' }),
  ]),

  // ---- S-Curved Articulated Neck (neck -> neck2), Flaring Ruff (bloom), & Fierce Raptor Head ----
  B(0.76, 0.86, 0.78, 0, 0.3, 1.06, RG_W, { o: [0, 0.26, 0.22], r: [0.68, 0, 0], t: PAT.plumes, a: 'neck', n: 'neck', par: 'body' }),
  B(0.64, 0.74, 0.34, 0, 0, 0, RG2, { o: [0, 0.34, -0.08], r: [0.7, 0, 0], t: PAT.plumes, par: 'neck' }),
  // Layered feathered neck ruff that flares outward when screaming
  B(0.6, 0.24, 0.68, 0, 0.18, 0.14, RG3, { o: [0, 0.36, -0.38], r: [0.74, 0, 0], t: PAT.plumes, a: 'bloom', k: 0.65, par: 'neck' }),
  B(0.68, 0.54, 0.28, 0, 0.18, 0.14, RG_W, { o: [0, -0.34, 0.36], r: [-0.45, 0, 0], t: PAT.plumes, a: 'bloom', k: 0.65, ap: 0.3, par: 'neck' }),
  ...sym([
    B(0.52, 0.22, 0.62, 0, 0.18, 0.14, RG3, { o: [-0.52, 0.24, -0.18], r: [0.48, -0.45, -0.38], t: PAT.plumes, a: 'bloom', k: 0.65, ap: 0.4, par: 'neck' }),
    B(0.54, 0.22, 0.58, 0, 0.18, 0.14, RG_W2, { o: [-0.62, 0.02, 0.04], r: [0.22, -0.62, -0.18], t: PAT.plumes, a: 'bloom', k: 0.65, ap: 0.8, par: 'neck' }),
    B(0.46, 0.2, 0.52, 0, 0.18, 0.14, RG_W, { o: [-0.48, -0.22, 0.22], r: [-0.15, -0.52, 0.25], t: PAT.plumes, a: 'bloom', k: 0.65, ap: 1.2, par: 'neck' }),
  ]),
  // Upper S-curve neck
  B(0.64, 0.68, 0.68, 0, 0.52, 0.44, RG_W, { o: [0, 0.27, 0.08], r: [0.28, 0, 0], t: PAT.plumes, a: 'neck2', n: 'neck2', par: 'neck' }),
  B(0.5, 0.48, 0.28, 0, 0, 0, RG_W2, { o: [0, 0.16, 0.34], r: [-0.12, 0, 0], t: PAT.plumes, par: 'neck2' }),
  // Sculpted eagle skull, navy crown, fierce brow ridges, glowing eyes, hooked beak, & 5-plume golden crown
  B(0.8, 0.68, 0.94, 0, 0.54, 0.16, RG_W, { o: [0, 0.06, 0.12], t: PAT.plumes, a: 'head', n: 'head', par: 'neck2' }),
  B(0.76, 0.18, 0.86, 0, 0, 0, RG_NAVY, { o: [0, 0.38, 0.04], r: [0.12, 0, 0], t: PAT.plumes, par: 'head' }),
  B(0.7, 0.52, 0.42, 0, 0, 0, RG_W2, { o: [0, 0.06, -0.36], r: [-0.18, 0, 0], t: PAT.plumes, par: 'head' }),
  ...sym([
    B(0.18, 0.38, 0.62, 0, 0, 0, RG_W2, { o: [-0.4, -0.08, 0.06], r: [0, -0.14, 0.16], t: PAT.plumes, par: 'head' }),
    B(0.28, 0.13, 0.5, 0, 0, 0, RG_NAVY, { o: [-0.34, 0.25, 0.38], r: [0.22, -0.16, 0.28], t: PAT.plate, par: 'head' }),
    B(0.08, 0.18, 0.26, 0, 0, 0, BOLT_C, { o: [-0.42, 0.1, 0.3], r: [0.06, -0.08, 0], e: 1, par: 'head' }),
  ]),
  // Razor-hooked golden upper beak
  B(0.46, 0.32, 0.32, 0, 0, 0, RG_GOLD, { o: [0, 0.06, 0.66], r: [0.1, 0, 0], t: PAT.plate, par: 'head' }),
  B(0.36, 0.26, 0.58, 0, 0, 0, RG_GOLD, { o: [0, 0.02, 0.98], r: [0.16, 0, 0], t: PAT.plate, par: 'head' }),
  B(0.24, 0.36, 0.26, 0, 0, 0, RG_GOLD2, { o: [0, -0.16, 1.28], r: [0.42, 0, 0], t: PAT.plate, par: 'head' }),
  B(0.14, 0.2, 0.14, 0, 0, 0, RG_DARKGOLD, { o: [0, -0.34, 1.34], r: [0.18, 0, 0], par: 'head' }),
  // Articulated lower beak & storm-lit gullet
  B(0.3, 0.14, 0.68, 0, -0.18, 0.44, RG_GOLD2, { o: [0, -0.02, 0.34], t: PAT.plate, a: 'jawB', k: 0.55, n: 'jaw', par: 'head' }),
  B(0.2, 0.11, 0.22, 0, 0, 0, RG_DARKGOLD, { o: [0, -0.01, 0.72], r: [-0.15, 0, 0], par: 'jaw' }),
  B(0.16, 0.08, 0.34, 0, 0, 0, BOLT_HOT, { o: [0, 0.04, 0.24], e: 0.85, par: 'jaw' }),
  // Sweeping 5-plume golden storm crest crown angled backward
  B(0.16, 0.92, 0.16, 0, 0, 0, RG_GOLD, { o: [0, 0.64, -0.28], r: [-0.72, 0, 0], t: PAT.plumes, e: 0.75, par: 'head' }),
  ...sym([
    B(0.14, 0.78, 0.14, 0, 0, 0, RG_GOLD, { o: [-0.22, 0.56, -0.26], r: [-0.78, 0, 0.36], t: PAT.plumes, e: 0.65, par: 'head' }),
    B(0.13, 0.66, 0.13, 0, 0, 0, RG_GOLD2, { o: [-0.4, 0.42, -0.24], r: [-0.88, 0, 0.62], t: PAT.plumes, e: 0.5, par: 'head' }),
  ]),

  // ---- Monumental 3-Stage Articulated Wings (wingA -> wingA2 -> wingA3) + Phase 2-3 Underwing Arcs ----
  ...sym([
    // Stage 1: Inner arm (humerus, leading spar, layered upper/lower coverts, & 3 trailing inner secondaries)
    B(2.16, 0.26, 1.56, -0.74, 0.42, 0.18, RG1, { o: [-1.05, 0, -0.04], t: PAT.plumes, a: 'wingA', n: 'wing', par: 'body' }),
    B(2.18, 0.32, 0.36, 0, 0, 0, RG_NAVY, { o: [-1.06, 0.08, 0.72], r: [0.14, 0.05, 0], t: PAT.plumes, par: 'wing' }),
    B(2.02, 0.12, 0.88, 0, 0, 0, RG2, { o: [-1.06, 0.14, 0.22], r: [0.06, 0, 0], t: PAT.plumes, par: 'wing' }),
    B(1.96, 0.07, 0.24, 0, 0, 0, RG_GOLD, { o: [-1.08, 0.19, -0.26], t: PAT.plumes, e: 0.3, par: 'wing' }),
    B(1.96, 0.08, 1.24, 0, 0, 0, RG_W2, { o: [-1.04, -0.14, 0.04], t: PAT.plumes, par: 'wing' }),
    B(0.76, 0.09, 0.96, 0, 0, 0, RG2, { o: [-0.42, -0.03, -1.16], r: [0, 0.12, 0], t: PAT.plumes, par: 'wing' }),
    B(0.78, 0.08, 1.04, 0, 0, 0, RG3, { o: [-1.12, -0.04, -1.24], r: [0, 0.08, 0], t: PAT.plumes, par: 'wing' }),
    B(0.76, 0.08, 1.0, 0, 0, 0, RG3, { o: [-1.82, -0.04, -1.22], r: [0, 0.05, 0], t: PAT.plumes, par: 'wing' }),

    // Stage 2: Mid-wing forearm (swept leading edge, contrasting sky-blue/ivory coverts, & 3 outer secondaries)
    B(2.14, 0.2, 1.38, -2.08, 0.02, 0.08, RG2, { o: [-1.04, 0, -0.06], t: PAT.plumes, a: 'wingA2', n: 'mid', par: 'wing' }),
    B(2.16, 0.24, 0.3, 0, 0, 0, RG_NAVY, { o: [-1.06, 0.06, 0.62], r: [0.12, -0.05, 0], t: PAT.plumes, par: 'mid' }),
    B(2.0, 0.1, 0.72, 0, 0, 0, RG3, { o: [-1.05, 0.11, 0.14], t: PAT.plumes, par: 'mid' }),
    B(1.96, 0.08, 0.42, 0, 0, 0, RG_W, { o: [-1.04, 0.09, -0.44], t: PAT.plumes, par: 'mid' }),
    B(1.96, 0.07, 1.08, 0, 0, 0, RG_W, { o: [-1.04, -0.11, -0.02], t: PAT.plumes, par: 'mid' }),
    B(0.74, 0.08, 0.92, 0, 0, 0, RG3, { o: [-0.42, -0.03, -1.06], r: [0, 0.08, 0], t: PAT.plumes, par: 'mid' }),
    B(0.74, 0.08, 0.88, 0, 0, 0, RG_W2, { o: [-1.1, -0.03, -1.04], r: [0, 0.12, 0], t: PAT.plumes, par: 'mid' }),
    B(0.72, 0.07, 0.82, 0, 0, 0, RG_W, { o: [-1.76, -0.03, -0.96], r: [0, 0.18, 0], t: PAT.plumes, par: 'mid' }),

    // Stage 3: Outer wrist & wingtip (carpal wrist, golden alula winglet, & 6 fanned primary flight feathers)
    B(1.1, 0.15, 0.96, -2.08, 0.02, 0.04, RG3, { o: [-0.52, 0, 0.02], t: PAT.plumes, a: 'wingA3', n: 'tip', par: 'mid' }),
    B(1.14, 0.18, 0.24, 0, 0, 0, RG_NAVY, { o: [-0.56, 0.05, 0.48], r: [0.1, -0.1, 0], t: PAT.plumes, par: 'tip' }),
    B(0.68, 0.09, 0.22, 0, 0, 0, RG_GOLD, { o: [-0.36, 0.11, 0.58], r: [0.05, 0.22, -0.08], t: PAT.plumes, e: 0.4, par: 'tip' }),
    B(1.06, 0.08, 0.68, 0, 0, 0, RG_W2, { o: [-0.6, 0.08, -0.02], t: PAT.plumes, par: 'tip' }),
    // 6 sculpted individual primary flight feathers fanned in a natural eagle arc with upward tip curl
    B(1.65, 0.07, 0.28, 0, 0, 0, RG_W, { o: [-1.54, 0.05, 0.44], r: [0, 0.1, -0.1], t: PAT.plumes, par: 'tip' }),
    B(2.12, 0.07, 0.3, 0, 0, 0, RG_W, { o: [-1.84, 0.07, 0.16], r: [0, -0.02, -0.12], t: PAT.plumes, par: 'tip' }),
    B(2.08, 0.07, 0.31, 0, 0, 0, RG_W, { o: [-1.79, 0.05, -0.19], r: [0, -0.16, -0.1], t: PAT.plumes, par: 'tip' }),
    B(1.9, 0.07, 0.32, 0, 0, 0, RG_W2, { o: [-1.58, 0.03, -0.5], r: [0, -0.32, -0.07], t: PAT.plumes, par: 'tip' }),
    B(1.66, 0.07, 0.32, 0, 0, 0, RG_W2, { o: [-1.27, 0.01, -0.74], r: [0, -0.5, -0.04], t: PAT.plumes, par: 'tip' }),
    B(1.38, 0.07, 0.32, 0, 0, 0, RG3, { o: [-0.86, -0.01, -0.89], r: [0, -0.72, 0], t: PAT.plumes, par: 'tip' }),

    // Phase 2-3: Crackling golden-white lightning veins & underwing storm arcs
    B(1.92, 0.06, 0.24, 0, 0, 0, BOLT_C, { o: [-1.05, -0.21, 0.04], r: [0, 0.08, 0], t: PAT.veins, e: 1, ph: [1, 2], a: 'pulse', par: 'wing' }),
    B(1.68, 0.06, 0.18, 0, 0, 0, BOLT_HOT, { o: [-1.08, -0.2, -0.44], r: [0, -0.14, 0], t: PAT.veins, e: 1, ph: [1, 2], a: 'pulse', ap: 1.1, par: 'wing' }),
    B(1.94, 0.06, 0.22, 0, 0, 0, BOLT_C, { o: [-1.04, -0.17, 0.02], r: [0, -0.06, 0], t: PAT.veins, e: 1, ph: [1, 2], a: 'pulse', ap: 2.0, par: 'mid' }),
    B(1.76, 0.06, 0.18, 0, 0, 0, BOLT_C, { o: [-1.22, -0.1, 0.04], r: [0, -0.1, -0.08], t: PAT.veins, e: 1, ph: [1, 2], a: 'pulse', ap: 2.9, par: 'tip' }),
  ]),

  // ---- Articulated Broad 7-Feather Wedge Tail (tail -> tail2) with Golden Chevron Tips ----
  B(0.96, 0.16, 0.72, 0, 0.14, -1.96, RG_NAVY, { o: [0, 0.1, -0.34], t: PAT.plumes, a: 'tail', k: 0.35, n: 'tail', par: 'body' }),
  B(0.76, 0.14, 0.62, 0, 0, 0, RG_W2, { o: [0, -0.1, -0.3], t: PAT.plumes, par: 'tail' }),
  B(0.38, 0.09, 2.25, 0, 0, 0, RG1, { o: [0, 0.02, -1.25], t: PAT.plumes, par: 'tail' }),
  B(0.34, 0.1, 0.42, 0, 0, 0, RG_GOLD, { o: [0, 0.03, -2.32], t: PAT.plumes, e: 0.65, par: 'tail' }),
  ...sym([
    B(0.34, 0.08, 2.12, 0, 0, 0, RG2, { o: [-0.35, 0.01, -1.16], r: [0, 0.2, 0], t: PAT.plumes, par: 'tail' }),
    B(0.3, 0.09, 0.36, 0, 0, 0, RG_GOLD, { o: [-0.55, 0.02, -2.14], r: [0, 0.2, 0], t: PAT.plumes, e: 0.55, par: 'tail' }),
    B(0.32, 0.08, 1.9, 0, 0, 0, RG3, { o: [-0.63, 0, -0.97], r: [0, 0.42, 0], t: PAT.plumes, par: 'tail' }),
    B(0.28, 0.08, 0.32, 0, 0, 0, RG_GOLD, { o: [-1.0, 0.01, -1.78], r: [0, 0.42, 0], t: PAT.plumes, e: 0.45, par: 'tail' }),
    B(0.28, 0.08, 1.58, 0, 0, 0, RG_W, { o: [-0.8, -0.01, -0.68], r: [0, 0.66, 0], t: PAT.plumes, par: 'tail' }),
  ]),
  // Streaming central tail plumes & banner tips (tail2)
  B(0.22, 0.07, 1.48, 0, 0.04, -1.98, RG_W, { o: [0, 0.01, -0.72], t: PAT.plumes, a: 'tail2', k: 0.45, n: 'tail2', par: 'tail' }),
  B(0.18, 0.08, 0.34, 0, 0, 0, RG_GOLD, { o: [0, 0.01, -1.52], e: 0.8, par: 'tail2' }),
  ...sym([
    B(0.14, 0.06, 1.24, 0, 0, 0, RG3, { o: [-0.26, 0, -0.62], r: [0, 0.16, 0], t: PAT.plumes, par: 'tail2' }),
    B(0.14, 0.07, 0.24, 0, 0, 0, RG_GOLD, { o: [-0.36, 0, -1.26], r: [0, 0.16, 0], e: 0.7, par: 'tail2' }),
  ]),

  // ---- Raptorial Legs & Razor Talons (tuck in flight, snap forward on diving stoops) ----
  ...sym([
    B(0.44, 0.52, 0.48, -0.46, -0.44, -0.18, RG_W, { o: [0, -0.22, 0], t: PAT.plumes, a: 'claw', n: 'leg', par: 'body' }),
    B(0.3, 0.26, 0.32, 0, 0, 0, RG_W2, { o: [0, -0.48, 0.02], t: PAT.plumes, par: 'leg' }),
    B(0.19, 0.44, 0.2, 0, 0, 0, RG_GOLD, { o: [0, -0.76, 0.05], t: PAT.scales, par: 'leg' }),
    // 3 forward scaled toes + rear hallux, each tipped with a curved dark-gold razor talon
    B(0.1, 0.1, 0.34, 0, 0, 0, RG_GOLD, { o: [-0.14, -0.96, 0.23], r: [0.12, -0.36, 0], t: PAT.scales, par: 'leg' }),
    B(0.07, 0.2, 0.09, 0, 0, 0, RG_DARKGOLD, { o: [-0.21, -1.04, 0.38], r: [0.35, -0.36, 0], par: 'leg' }),
    B(0.11, 0.11, 0.4, 0, 0, 0, RG_GOLD, { o: [0, -0.96, 0.27], r: [0.1, 0, 0], t: PAT.scales, par: 'leg' }),
    B(0.08, 0.22, 0.1, 0, 0, 0, RG_DARKGOLD, { o: [0, -1.05, 0.45], r: [0.38, 0, 0], par: 'leg' }),
    B(0.1, 0.1, 0.34, 0, 0, 0, RG_GOLD, { o: [0.14, -0.96, 0.23], r: [0.12, 0.36, 0], t: PAT.scales, par: 'leg' }),
    B(0.07, 0.2, 0.09, 0, 0, 0, RG_DARKGOLD, { o: [0.21, -1.04, 0.38], r: [0.35, 0.36, 0], par: 'leg' }),
    B(0.11, 0.1, 0.26, 0, 0, 0, RG_GOLD, { o: [0, -0.96, -0.13], r: [-0.12, 0, 0], t: PAT.scales, par: 'leg' }),
    B(0.08, 0.2, 0.09, 0, 0, 0, RG_DARKGOLD, { o: [0, -1.04, -0.25], r: [-0.36, 0, 0], par: 'leg' }),
  ]),

  // ---- Phase 2-3 Storm Escalation: Chest Keel Vein, Spine & Crest Lightning Hackles, Orbiting Sparks ----
  B(0.24, 0.08, 1.16, 0, 0, 0, BOLT_C, { o: [0, -0.85, 0.56], r: [-0.12, 0, 0], t: PAT.veins, e: 1, ph: [1, 2], a: 'pulse', ap: 0.6, par: 'body' }),
  // Phase 3: Blazing golden lightning hackles erupting along spine, shoulders, & neck crest
  B(0.16, 0.72, 0.18, 0, 0.72, 0.58, BOLT_C, { o: [0, 0.3, -0.08], r: [-0.46, 0, 0], e: 1, ph: [2, 2], a: 'shudder', par: 'body' }),
  B(0.18, 0.88, 0.2, 0, 0.74, -0.12, BOLT_C, { o: [0, 0.38, -0.1], r: [-0.5, 0, 0], e: 1, ph: [2, 2], a: 'shudder', ap: 1.3, par: 'body' }),
  B(0.15, 0.66, 0.16, 0, 0.64, -0.82, BOLT_HOT, { o: [0, 0.28, -0.08], r: [-0.56, 0, 0], e: 1, ph: [2, 2], a: 'shudder', ap: 2.5, par: 'body' }),
  B(0.14, 0.52, 0.14, 0, 0.34, -0.26, BOLT_C, { o: [0, 0.22, -0.14], r: [-0.62, 0, 0], e: 1, ph: [2, 2], a: 'shudder', ap: 0.7, par: 'neck2' }),
  B(0.14, 0.88, 0.14, 0, 0.62, -0.14, BOLT_C, { o: [0, 0.32, -0.22], r: [-0.76, 0, 0], e: 1, ph: [2, 2], a: 'shudder', ap: 1.9, par: 'head' }),
  ...sym([
    B(0.14, 0.56, 0.14, -0.66, 0.56, 0.12, BOLT_HOT, { o: [-0.14, 0.26, -0.12], r: [-0.45, 0, 0.36], e: 1, ph: [2, 2], a: 'shudder', ap: 3.1, par: 'body' }),
  ]),
  // Phase 3: Orbiting storm sparks wheeling behind the wings
  ...[0, 1, 2, 3, 4, 5].map((i) =>
    B(0.18, 0.44, 0.18, 0, 0.26, -0.68, i % 2 ? BOLT_HOT : BOLT_C, {
      o: [0, 2.2 + (i % 2) * 0.4, 0],
      r: [0.45, 0.45, 0.35],
      e: 1,
      ph: [2, 2],
      a: 'orbitZ',
      ap: i * 1.0472,
      par: 'body',
    }),
  ),
];
