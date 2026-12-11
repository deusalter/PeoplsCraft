import { B, PAT, type Part, dark, mixCol, ring, sym } from './shared';

// Jīmūt (b_regent): Tempest Regent — majestic, razor-aerodynamic Sovereign Storm-Raptor with contoured
// layered falcon fuselage, storm-navy dorsal armor-plumes, hammered antique-gold storm-harness chestplate,
// multi-tiered flaring tempest neck ruff, crowned eagle skull & 7-plume crest, colossal 3-stage articulated
// wings (~14.5-block span), 9-feather gilded wedge tail, curved razor talons, and Phase 2–3 lightning arcs.
const RG_OBS = 0x13192c;
const RG_NAVY = 0x1d2744;
const RG1 = 0x304170;
const RG2 = 0x4b619a;
const RG3 = 0x7e9ad8;
const RG_W = 0xe4ebf6;
const RG_W2 = mixCol(RG_W, RG3, 0.3);
const RG_GOLD_HI = 0xf2cb5c;
const RG_GOLD = 0xd69f2e;
const RG_GOLD2 = 0xa8711a;
const RG_DARKGOLD = dark(RG_GOLD2, 0.58);
const BOLT_C = 0xfff0a0;
const BOLT_HOT = 0xffc83e;
const BOLT_ARC = 0x8ae0ff;

export const regent: Part[] = [
  // ---- 1. Contoured Layered Falcon Fuselage & Hammered Antique-Gold Storm-Harness (28 parts) ----
  // Root aerodynamic raptor torso ('body' at y = 1.55)
  B(1.42, 1.16, 2.12, 0, 1.55, 0, RG1, { t: PAT.plumes, a: 'breath', n: 'body' }),
  // Contoured ivory breastbone keel & tapered ventral sternum ridge
  B(1.22, 0.92, 0.88, 0, 0, 0, RG_W, { o: [0, -0.14, 0.88], r: [-0.24, 0, 0], t: PAT.plumes, a: 'breath', par: 'body' }),
  B(0.84, 0.38, 1.66, 0, 0, 0, RG_W2, { o: [0, -0.56, 0.3], r: [0.08, 0, 0], t: PAT.plumes, a: 'breath', par: 'body' }),
  B(0.42, 0.24, 1.18, 0, 0, 0, RG_W, { o: [0, -0.72, 0.56], r: [-0.14, 0, 0], t: PAT.plumes, a: 'breath', par: 'body' }),
  B(0.94, 0.42, 1.18, 0, 0, 0, RG_W2, { o: [0, -0.44, -0.68], r: [0.24, 0, 0], t: PAT.plumes, par: 'body' }),
  // Layered deep storm-navy dorsal armor-plumes & sleek tapered rump/pelvis
  B(1.34, 0.26, 1.88, 0, 0, 0, RG_NAVY, { o: [0, 0.56, 0.06], r: [-0.05, 0, 0], t: PAT.plumes, par: 'body' }),
  B(1.12, 0.3, 0.72, 0, 0, 0, RG_OBS, { o: [0, 0.5, 0.92], r: [0.22, 0, 0], t: PAT.plate, par: 'body' }),
  B(1.06, 0.22, 0.96, 0, 0, 0, RG_NAVY, { o: [0, 0.64, -0.26], r: [-0.1, 0, 0], t: PAT.plumes, par: 'body' }),
  B(1.02, 0.76, 0.96, 0, 0, 0, RG2, { o: [0, 0.16, -1.26], r: [0.1, 0, 0], t: PAT.plumes, par: 'body' }),
  B(0.74, 0.48, 0.68, 0, 0, 0, RG_NAVY, { o: [0, 0.12, -1.78], r: [0.06, 0, 0], t: PAT.plumes, par: 'body' }),
  // Hammered antique-gold storm-harness sternum shield & recessed thunderbolt crest
  B(0.68, 0.68, 0.18, 0, 0, 0, RG_OBS, { o: [0, -0.14, 1.28], r: [-0.24, 0, 0.7854], t: PAT.plate, a: 'breath', par: 'body' }),
  B(0.58, 0.58, 0.14, 0, 0, 0, RG_GOLD, { o: [0, -0.15, 1.35], r: [-0.24, 0, 0.7854], t: PAT.runes, a: 'breath', par: 'body' }),
  B(0.2, 0.34, 0.1, 0, 0, 0, BOLT_HOT, { o: [0, -0.15, 1.42], r: [-0.24, 0, 0.7854], t: PAT.crystal, e: 0.78, a: 'pulse', par: 'body' }),
  B(0.26, 0.14, 1.24, 0, 0, 0, RG_GOLD2, { o: [0, -0.78, 0.52], r: [-0.12, 0, 0], t: PAT.plate, a: 'breath', par: 'body' }),
  // Symmetric scapular armor-plumes, contoured flanks, & hammered antique-gold pectoral gorget chevrons
  ...sym([
    B(0.56, 0.28, 1.4, 0, 0, 0, RG_NAVY, { o: [-0.66, 0.46, 0.24], r: [-0.05, 0.12, -0.22], t: PAT.plumes, par: 'body' }),
    B(0.44, 0.26, 1.24, 0, 0, 0, RG2, { o: [-0.74, 0.22, -0.18], r: [0.04, 0.18, -0.34], t: PAT.plumes, par: 'body' }),
    B(0.32, 0.56, 1.28, 0, 0, 0, RG_W2, { o: [-0.64, -0.18, 0.22], r: [0.06, 0.08, 0.18], t: PAT.plumes, par: 'body' }),
    B(0.32, 0.58, 0.16, 0, 0, 0, RG_GOLD, { o: [-0.54, -0.12, 0.9], r: [-0.2, -0.34, 0.28], t: PAT.plate, par: 'body' }),
    B(0.24, 0.18, 0.92, 0, 0, 0, RG_GOLD_HI, { o: [-0.56, 0.26, 0.78], r: [-0.22, -0.26, -0.2], t: PAT.runes, par: 'body' }),
    B(0.42, 0.24, 0.68, 0, 0, 0, RG_OBS, { o: [-0.72, 0.42, 0.52], r: [-0.08, 0.18, -0.32], t: PAT.plate, par: 'body' }),
    B(0.36, 0.3, 0.84, 0, 0, 0, RG_NAVY, { o: [-0.56, -0.04, -0.96], r: [0.08, -0.16, -0.18], t: PAT.plumes, par: 'body' }),
  ]),

  // ---- 2. S-Curved Neck, Multi-Tiered Flaring Tempest Ruff, Crowned Eagle Skull & 7-Plume Crest (55 parts) ----
  // Lower S-curve neck & hammered antique-gold gorget collar
  B(0.76, 0.86, 0.78, 0, 0.3, 1.06, RG_W, { o: [0, 0.26, 0.22], r: [0.68, 0, 0], t: PAT.plumes, a: 'neck', n: 'neck', par: 'body' }),
  B(0.64, 0.74, 0.34, 0, 0, 0, RG_NAVY, { o: [0, 0.34, -0.08], r: [0.7, 0, 0], t: PAT.plumes, par: 'neck' }),
  B(0.84, 0.24, 0.72, 0, 0, 0, RG_GOLD, { o: [0, 0.04, 0.2], r: [0.62, 0, 0], t: PAT.runes, par: 'neck' }),
  // Lush multi-tiered flaring tempest neck ruff (blooms dramatically on roars & dives)
  B(0.62, 0.22, 0.72, 0, 0.18, 0.14, RG_NAVY, { o: [0, 0.42, -0.4], r: [0.78, 0, 0], t: PAT.plumes, a: 'bloom', k: 0.65, par: 'neck' }),
  B(0.52, 0.18, 0.62, 0, 0.18, 0.14, RG3, { o: [0, 0.32, -0.34], r: [0.64, 0, 0], t: PAT.plumes, a: 'bloom', k: 0.65, ap: 0.2, par: 'neck' }),
  B(0.7, 0.54, 0.26, 0, 0.18, 0.14, RG_W, { o: [0, -0.34, 0.36], r: [-0.46, 0, 0], t: PAT.plumes, a: 'bloom', k: 0.65, ap: 0.3, par: 'neck' }),
  B(0.46, 0.38, 0.18, 0, 0.18, 0.14, RG_GOLD_HI, { o: [0, -0.38, 0.46], r: [-0.48, 0, 0], t: PAT.runes, a: 'bloom', k: 0.65, ap: 0.45, par: 'neck' }),
  ...sym([
    B(0.54, 0.2, 0.66, 0, 0.18, 0.14, RG3, { o: [-0.52, 0.28, -0.2], r: [0.5, -0.45, -0.4], t: PAT.plumes, a: 'bloom', k: 0.65, ap: 0.35, par: 'neck' }),
    B(0.56, 0.2, 0.62, 0, 0.18, 0.14, RG_W2, { o: [-0.64, 0.08, -0.02], r: [0.28, -0.58, -0.24], t: PAT.plumes, a: 'bloom', k: 0.65, ap: 0.65, par: 'neck' }),
    B(0.54, 0.2, 0.58, 0, 0.18, 0.14, RG_W, { o: [-0.6, -0.1, 0.14], r: [0.06, -0.62, -0.04], t: PAT.plumes, a: 'bloom', k: 0.65, ap: 0.95, par: 'neck' }),
    B(0.46, 0.18, 0.52, 0, 0.18, 0.14, RG_W2, { o: [-0.48, -0.26, 0.24], r: [-0.2, -0.5, 0.24], t: PAT.plumes, a: 'bloom', k: 0.65, ap: 1.25, par: 'neck' }),
    B(0.24, 0.14, 0.72, 0, 0.18, 0.14, RG_GOLD, { o: [-0.66, 0.22, -0.24], r: [0.46, -0.5, -0.44], t: PAT.plumes, e: 0.32, a: 'bloom', k: 0.65, ap: 0.5, par: 'neck' }),
  ]),
  // Upper S-curve neck
  B(0.64, 0.68, 0.68, 0, 0.52, 0.44, RG_W, { o: [0, 0.27, 0.08], r: [0.28, 0, 0], t: PAT.plumes, a: 'neck2', n: 'neck2', par: 'neck' }),
  B(0.5, 0.48, 0.28, 0, 0, 0, RG_W2, { o: [0, 0.16, 0.34], r: [-0.12, 0, 0], t: PAT.plumes, par: 'neck2' }),
  B(0.48, 0.56, 0.24, 0, 0, 0, RG_NAVY, { o: [0, 0.3, -0.24], r: [0.26, 0, 0], t: PAT.plumes, par: 'neck2' }),
  ...sym([
    B(0.2, 0.48, 0.42, 0, 0, 0, RG_W2, { o: [-0.34, 0.22, 0.06], r: [0.24, -0.14, 0.12], t: PAT.plumes, par: 'neck2' }),
  ]),
  // Fierce crowned eagle skull, beveled armored brow ridges, & blazing lightning eyes
  B(0.8, 0.68, 0.94, 0, 0.54, 0.16, RG_W, { o: [0, 0.06, 0.12], t: PAT.plumes, a: 'head', n: 'head', par: 'neck2' }),
  B(0.76, 0.2, 0.88, 0, 0, 0, RG_NAVY, { o: [0, 0.38, 0.04], r: [0.12, 0, 0], t: PAT.plate, par: 'head' }),
  B(0.32, 0.18, 0.68, 0, 0, 0, RG_GOLD, { o: [0, 0.44, 0.26], r: [0.16, 0, 0], t: PAT.runes, par: 'head' }),
  B(0.7, 0.52, 0.44, 0, 0, 0, RG_W2, { o: [0, 0.06, -0.36], r: [-0.18, 0, 0], t: PAT.plumes, par: 'head' }),
  ...sym([
    B(0.18, 0.38, 0.62, 0, 0, 0, RG_W2, { o: [-0.4, -0.08, 0.06], r: [0, -0.14, 0.16], t: PAT.plumes, par: 'head' }),
    B(0.3, 0.14, 0.56, 0, 0, 0, RG_OBS, { o: [-0.34, 0.26, 0.36], r: [0.24, -0.18, 0.3], t: PAT.plate, par: 'head' }),
    B(0.24, 0.07, 0.48, 0, 0, 0, RG_GOLD_HI, { o: [-0.36, 0.33, 0.38], r: [0.24, -0.18, 0.3], t: PAT.plate, par: 'head' }),
    B(0.09, 0.16, 0.26, 0, 0, 0, BOLT_C, { o: [-0.42, 0.1, 0.32], r: [0.06, -0.08, 0], e: 0.95, t: PAT.crystal, par: 'head' }),
    B(0.14, 0.44, 0.24, 0, 0, 0, RG3, { o: [-0.44, 0.12, -0.32], r: [-0.72, -0.22, 0.42], t: PAT.plumes, par: 'head' }),
  ]),
  // Multi-piece curved golden war-beak with armored cere & razor hook
  B(0.48, 0.32, 0.34, 0, 0, 0, RG_GOLD2, { o: [0, 0.08, 0.64], r: [0.1, 0, 0], t: PAT.plate, par: 'head' }),
  B(0.38, 0.26, 0.58, 0, 0, 0, RG_GOLD, { o: [0, 0.04, 0.96], r: [0.16, 0, 0], t: PAT.plate, par: 'head' }),
  B(0.24, 0.16, 0.54, 0, 0, 0, RG_GOLD_HI, { o: [0, 0.14, 0.92], r: [0.18, 0, 0], t: PAT.plate, par: 'head' }),
  B(0.24, 0.38, 0.26, 0, 0, 0, RG_GOLD2, { o: [0, -0.16, 1.28], r: [0.44, 0, 0], t: PAT.plate, par: 'head' }),
  B(0.14, 0.22, 0.14, 0, 0, 0, RG_DARKGOLD, { o: [0, -0.36, 1.34], r: [0.18, 0, 0], t: PAT.crystal, par: 'head' }),
  ...sym([
    B(0.12, 0.2, 0.52, 0, 0, 0, RG_GOLD2, { o: [-0.2, -0.04, 0.86], r: [0.12, -0.14, 0.1], t: PAT.plate, par: 'head' }),
  ]),
  // Articulated lower war-jaw & crackling storm gullet
  B(0.32, 0.14, 0.68, 0, -0.18, 0.44, RG_GOLD2, { o: [0, -0.02, 0.34], t: PAT.plate, a: 'jawB', k: 0.55, n: 'jaw', par: 'head' }),
  B(0.2, 0.11, 0.24, 0, 0, 0, RG_DARKGOLD, { o: [0, -0.01, 0.72], r: [-0.15, 0, 0], t: PAT.plate, par: 'jaw' }),
  B(0.18, 0.08, 0.38, 0, 0, 0, BOLT_HOT, { o: [0, 0.04, 0.24], e: 0.85, t: PAT.ember, par: 'jaw' }),
  B(0.1, 0.06, 0.34, 0, 0, 0, BOLT_ARC, { o: [0, 0.08, 0.32], e: 0.9, t: PAT.veins, par: 'jaw' }),
  // Sweeping 7-plume golden tempest crest crown angled backward
  B(0.18, 1.04, 0.16, 0, 0, 0, RG_GOLD_HI, { o: [0, 0.68, -0.26], r: [-0.68, 0, 0], t: PAT.plumes, e: 0.55, par: 'head' }),
  B(0.22, 0.42, 0.2, 0, 0, 0, RG_NAVY, { o: [0, 0.46, -0.14], r: [-0.62, 0, 0], t: PAT.plate, par: 'head' }),
  ...sym([
    B(0.15, 0.9, 0.14, 0, 0, 0, RG_GOLD_HI, { o: [-0.19, 0.6, -0.26], r: [-0.74, 0, 0.28], t: PAT.plumes, e: 0.48, par: 'head' }),
    B(0.14, 0.78, 0.13, 0, 0, 0, RG_GOLD, { o: [-0.36, 0.48, -0.26], r: [-0.82, 0, 0.52], t: PAT.plumes, e: 0.4, par: 'head' }),
    B(0.12, 0.66, 0.12, 0, 0, 0, RG_GOLD2, { o: [-0.5, 0.34, -0.24], r: [-0.9, 0, 0.76], t: PAT.plumes, e: 0.3, par: 'head' }),
  ]),

  // ---- 3. Colossal 3-Stage Articulated Wings (~14.5-block span) + Phase 2–3 Lightning Veins (82 parts) ----
  ...sym([
    // Stage 1: Inner wing humerus (dark-navy & antique-gold beveled leading spar, terraced coverts, 4 inner secondaries)
    B(2.1, 0.26, 1.54, -0.74, 0.42, 0.18, RG1, { o: [-1.02, 0, -0.04], t: PAT.plumes, a: 'wingA', n: 'wing', par: 'body' }),
    B(2.14, 0.32, 0.36, 0, 0, 0, RG_NAVY, { o: [-1.04, 0.08, 0.7], r: [0.16, 0.06, 0], t: PAT.plate, par: 'wing' }),
    B(2.04, 0.12, 0.2, 0, 0, 0, RG_GOLD, { o: [-1.04, 0.22, 0.74], r: [0.16, 0.06, 0], t: PAT.runes, par: 'wing' }),
    B(1.98, 0.13, 0.88, 0, 0, 0, RG2, { o: [-1.04, 0.15, 0.22], r: [0.06, 0, 0], t: PAT.plumes, par: 'wing' }),
    B(1.94, 0.1, 0.56, 0, 0, 0, RG3, { o: [-1.04, 0.12, -0.34], r: [0.02, 0, 0], t: PAT.plumes, par: 'wing' }),
    B(1.94, 0.07, 0.2, 0, 0, 0, RG_GOLD2, { o: [-1.06, 0.2, -0.18], t: PAT.plate, par: 'wing' }),
    B(1.94, 0.08, 1.24, 0, 0, 0, RG_W2, { o: [-1.02, -0.14, 0.04], t: PAT.plumes, par: 'wing' }),
    B(0.58, 0.09, 0.94, 0, 0, 0, RG2, { o: [-0.34, -0.03, -1.12], r: [0, 0.14, 0], t: PAT.plumes, par: 'wing' }),
    B(0.6, 0.08, 1.02, 0, 0, 0, RG3, { o: [-0.84, -0.04, -1.2], r: [0, 0.1, 0], t: PAT.plumes, par: 'wing' }),
    B(0.6, 0.08, 1.04, 0, 0, 0, RG3, { o: [-1.36, -0.04, -1.22], r: [0, 0.07, 0], t: PAT.plumes, par: 'wing' }),
    B(0.58, 0.08, 0.98, 0, 0, 0, RG_W2, { o: [-1.86, -0.04, -1.18], r: [0, 0.04, 0], t: PAT.plumes, par: 'wing' }),
    B(0.46, 0.24, 0.34, 0, 0, 0, RG_OBS, { o: [-1.96, 0.12, 0.78], r: [0.12, 0.28, -0.08], t: PAT.plate, par: 'wing' }),

    // Stage 2: Mid-wing forearm (swept beveled spar, antique-gold trim, terraced sky-blue/ivory coverts, 4 outer secondaries)
    B(2.1, 0.2, 1.38, -2.02, 0.02, 0.08, RG2, { o: [-1.02, 0, -0.06], t: PAT.plumes, a: 'wingA2', n: 'mid', par: 'wing' }),
    B(2.12, 0.24, 0.3, 0, 0, 0, RG_NAVY, { o: [-1.04, 0.06, 0.6], r: [0.12, -0.05, 0], t: PAT.plate, par: 'mid' }),
    B(2.04, 0.1, 0.16, 0, 0, 0, RG_GOLD_HI, { o: [-1.04, 0.17, 0.64], r: [0.12, -0.05, 0], t: PAT.plate, par: 'mid' }),
    B(1.98, 0.11, 0.72, 0, 0, 0, RG3, { o: [-1.03, 0.11, 0.14], t: PAT.plumes, par: 'mid' }),
    B(1.94, 0.08, 0.44, 0, 0, 0, RG_W, { o: [-1.02, 0.09, -0.44], t: PAT.plumes, par: 'mid' }),
    B(1.94, 0.07, 1.08, 0, 0, 0, RG_W, { o: [-1.02, -0.11, -0.02], t: PAT.plumes, par: 'mid' }),
    B(0.56, 0.08, 0.94, 0, 0, 0, RG3, { o: [-0.32, -0.03, -1.06], r: [0, 0.06, 0], t: PAT.plumes, par: 'mid' }),
    B(0.58, 0.08, 0.92, 0, 0, 0, RG_W2, { o: [-0.82, -0.03, -1.06], r: [0, 0.1, 0], t: PAT.plumes, par: 'mid' }),
    B(0.58, 0.08, 0.88, 0, 0, 0, RG_W, { o: [-1.32, -0.03, -1.02], r: [0, 0.14, 0], t: PAT.plumes, par: 'mid' }),
    B(0.54, 0.07, 0.82, 0, 0, 0, RG_W, { o: [-1.8, -0.03, -0.94], r: [0, 0.2, 0], t: PAT.plumes, par: 'mid' }),
    B(0.36, 0.18, 0.34, 0, 0, 0, RG_GOLD2, { o: [-0.16, 0.09, 0.62], r: [0.06, -0.22, 0], t: PAT.plate, par: 'mid' }),

    // Stage 3: Carpal wrist & wingtip (~7.25 half-span -> ~14.5-block full wingspan) + 7 splayed curled primaries
    B(1.06, 0.15, 0.94, -2.02, 0.02, 0.04, RG3, { o: [-0.5, 0, 0.02], t: PAT.plumes, a: 'wingA3', n: 'tip', par: 'mid' }),
    B(1.1, 0.18, 0.24, 0, 0, 0, RG_NAVY, { o: [-0.54, 0.05, 0.46], r: [0.1, -0.1, 0], t: PAT.plate, par: 'tip' }),
    B(0.72, 0.1, 0.22, 0, 0, 0, RG_GOLD_HI, { o: [-0.36, 0.12, 0.56], r: [0.05, 0.24, -0.08], t: PAT.plate, e: 0.35, par: 'tip' }),
    B(0.52, 0.08, 0.18, 0, 0, 0, RG_OBS, { o: [-0.46, 0.09, 0.62], r: [0.04, 0.34, -0.06], t: PAT.plumes, par: 'tip' }),
    B(1.02, 0.08, 0.68, 0, 0, 0, RG_W2, { o: [-0.56, 0.08, -0.02], t: PAT.plumes, par: 'tip' }),
    B(0.98, 0.06, 0.62, 0, 0, 0, RG_W, { o: [-0.54, -0.09, -0.02], t: PAT.plumes, par: 'tip' }),
    // 7 splayed curled primary flight feathers fanned cleanly from carpal wrist
    B(1.66, 0.07, 0.24, 0, 0, 0, RG_W, { o: [-1.22, 0.06, 0.48], r: [0, 0.12, -0.11], t: PAT.plumes, par: 'tip' }),
    B(2.1, 0.07, 0.26, 0, 0, 0, RG_W, { o: [-1.42, 0.08, 0.22], r: [0, 0.02, -0.14], t: PAT.plumes, par: 'tip' }),
    B(2.12, 0.07, 0.27, 0, 0, 0, RG_GOLD_HI, { o: [-1.42, 0.07, -0.08], r: [0, -0.1, -0.12], t: PAT.plumes, par: 'tip' }),
    B(1.96, 0.07, 0.28, 0, 0, 0, RG_W, { o: [-1.32, 0.05, -0.36], r: [0, -0.24, -0.09], t: PAT.plumes, par: 'tip' }),
    B(1.76, 0.07, 0.28, 0, 0, 0, RG_W2, { o: [-1.14, 0.03, -0.6], r: [0, -0.38, -0.06], t: PAT.plumes, par: 'tip' }),
    B(1.52, 0.07, 0.28, 0, 0, 0, RG3, { o: [-0.9, 0.01, -0.78], r: [0, -0.54, -0.03], t: PAT.plumes, par: 'tip' }),
    B(1.26, 0.07, 0.28, 0, 0, 0, RG2, { o: [-0.62, -0.01, -0.9], r: [0, -0.72, 0], t: PAT.plumes, par: 'tip' }),

    // Phase 2–3: Crackling underwing lightning veins & leading storm arcs (clamped e <= 0.95)
    B(1.88, 0.06, 0.22, 0, 0, 0, BOLT_C, { o: [-1.02, -0.21, 0.04], r: [0, 0.08, 0], t: PAT.veins, e: 0.92, ph: [1, 2], a: 'pulse', par: 'wing' }),
    B(1.64, 0.06, 0.18, 0, 0, 0, BOLT_HOT, { o: [-1.05, -0.2, -0.44], r: [0, -0.14, 0], t: PAT.veins, e: 0.88, ph: [1, 2], a: 'pulse', ap: 1.1, par: 'wing' }),
    B(1.9, 0.06, 0.2, 0, 0, 0, BOLT_C, { o: [-1.02, -0.17, 0.02], r: [0, -0.06, 0], t: PAT.veins, e: 0.94, ph: [1, 2], a: 'pulse', ap: 2.0, par: 'mid' }),
    B(1.82, 0.05, 0.14, 0, 0, 0, BOLT_ARC, { o: [-1.04, 0.12, 0.74], r: [0.06, -0.05, 0], t: PAT.veins, e: 0.88, ph: [1, 2], a: 'shudder', ap: 0.7, par: 'mid' }),
    B(1.68, 0.06, 0.16, 0, 0, 0, BOLT_C, { o: [-1.18, -0.1, 0.04], r: [0, -0.1, -0.08], t: PAT.veins, e: 0.95, ph: [1, 2], a: 'pulse', ap: 2.9, par: 'tip' }),
  ]),

  // ---- 4. Broad 9-Feather Gilded Wedge Tail (tail) + Trailing Storm Banners (tail2) (29 parts) ----
  B(0.98, 0.16, 0.74, 0, 0.14, -1.96, RG_NAVY, { o: [0, 0.1, -0.34], t: PAT.plumes, a: 'tail', k: 0.35, n: 'tail', par: 'body' }),
  B(0.76, 0.14, 0.62, 0, 0, 0, RG_W2, { o: [0, -0.1, -0.3], t: PAT.plumes, par: 'tail' }),
  B(0.68, 0.12, 0.32, 0, 0, 0, RG_GOLD, { o: [0, 0.18, -0.18], t: PAT.runes, par: 'tail' }),
  // Center feather (#5 of 9) + gilded chevron tip
  B(0.36, 0.09, 2.3, 0, 0, 0, RG1, { o: [0, 0.02, -1.26], t: PAT.plumes, par: 'tail' }),
  B(0.32, 0.1, 0.44, 0, 0, 0, RG_GOLD_HI, { o: [0, 0.03, -2.36], t: PAT.plumes, e: 0.52, par: 'tail' }),
  // 4 symmetric pairs of wedge tail feathers (#1–#4 & #6–#9) with gilded chevron tips
  ...sym([
    B(0.32, 0.08, 2.18, 0, 0, 0, RG2, { o: [-0.28, 0.01, -1.2], r: [0, 0.16, 0], t: PAT.plumes, par: 'tail' }),
    B(0.28, 0.09, 0.38, 0, 0, 0, RG_GOLD, { o: [-0.45, 0.02, -2.22], r: [0, 0.16, 0], t: PAT.plumes, e: 0.45, par: 'tail' }),
    B(0.3, 0.08, 2.0, 0, 0, 0, RG3, { o: [-0.54, 0, -1.06], r: [0, 0.34, 0], t: PAT.plumes, par: 'tail' }),
    B(0.26, 0.08, 0.34, 0, 0, 0, RG_GOLD, { o: [-0.84, 0.01, -1.94], r: [0, 0.34, 0], t: PAT.plumes, e: 0.4, par: 'tail' }),
    B(0.28, 0.08, 1.78, 0, 0, 0, RG_W2, { o: [-0.74, -0.01, -0.86], r: [0, 0.52, 0], t: PAT.plumes, par: 'tail' }),
    B(0.24, 0.08, 0.3, 0, 0, 0, RG_GOLD2, { o: [-1.14, 0, -1.58], r: [0, 0.52, 0], t: PAT.plumes, e: 0.35, par: 'tail' }),
    B(0.26, 0.08, 1.5, 0, 0, 0, RG_W, { o: [-0.84, -0.02, -0.62], r: [0, 0.72, 0], t: PAT.plumes, par: 'tail' }),
    B(0.12, 0.08, 1.44, 0, 0, 0, RG_NAVY, { o: [-0.94, -0.01, -0.56], r: [0, 0.72, 0], t: PAT.plumes, par: 'tail' }),
  ]),
  // Trailing storm banners & forked gilded pennants (tail2)
  B(0.22, 0.07, 1.56, 0, 0.04, -2.02, RG_W, { o: [0, 0.01, -0.76], t: PAT.plumes, a: 'tail2', k: 0.45, n: 'tail2', par: 'tail' }),
  B(0.18, 0.08, 0.38, 0, 0, 0, RG_GOLD_HI, { o: [0, 0.01, -1.6], t: PAT.plate, e: 0.62, par: 'tail2' }),
  ...sym([
    B(0.14, 0.06, 1.32, 0, 0, 0, RG3, { o: [-0.26, 0, -0.64], r: [0, 0.16, 0], t: PAT.plumes, par: 'tail2' }),
    B(0.14, 0.07, 0.28, 0, 0, 0, RG_GOLD_HI, { o: [-0.36, 0, -1.32], r: [0, 0.16, 0], t: PAT.plate, e: 0.55, par: 'tail2' }),
    B(0.12, 0.06, 1.04, 0, 0, 0, RG_W2, { o: [-0.46, -0.01, -0.46], r: [0, 0.32, 0], t: PAT.plumes, par: 'tail2' }),
  ]),

  // ---- 5. Feathered Raptorial Thighs, Scaled Golden Tarsi & 4-Toed Curved Razor Talons (28 parts) ----
  ...sym([
    B(0.46, 0.54, 0.5, -0.46, -0.44, -0.18, RG_W, { o: [0, -0.22, 0], t: PAT.plumes, a: 'claw', n: 'leg', par: 'body' }),
    B(0.42, 0.32, 0.44, 0, 0, 0, RG_NAVY, { o: [-0.04, -0.12, -0.06], r: [0.1, 0, -0.1], t: PAT.plumes, par: 'leg' }),
    B(0.32, 0.28, 0.34, 0, 0, 0, RG_W2, { o: [0, -0.5, 0.02], t: PAT.plumes, par: 'leg' }),
    B(0.19, 0.46, 0.2, 0, 0, 0, RG_GOLD, { o: [0, -0.78, 0.05], t: PAT.scales, par: 'leg' }),
    B(0.24, 0.12, 0.24, 0, 0, 0, RG_GOLD2, { o: [0, -0.64, 0.05], t: PAT.plate, par: 'leg' }),
    B(0.22, 0.12, 0.22, 0, 0, 0, RG_GOLD2, { o: [0, -0.96, 0.06], t: PAT.scales, par: 'leg' }),
    // 3 forward scaled golden toes + rear locking hallux, each with curved dark-obsidian/gold razor talon
    B(0.1, 0.1, 0.36, 0, 0, 0, RG_GOLD, { o: [-0.14, -0.98, 0.24], r: [0.12, -0.36, 0], t: PAT.scales, par: 'leg' }),
    B(0.08, 0.24, 0.1, 0, 0, 0, RG_OBS, { o: [-0.22, -1.07, 0.4], r: [0.4, -0.36, 0], t: PAT.crystal, par: 'leg' }),
    B(0.11, 0.11, 0.42, 0, 0, 0, RG_GOLD, { o: [0, -0.98, 0.28], r: [0.1, 0, 0], t: PAT.scales, par: 'leg' }),
    B(0.09, 0.26, 0.11, 0, 0, 0, RG_DARKGOLD, { o: [0, -1.08, 0.47], r: [0.42, 0, 0], t: PAT.crystal, par: 'leg' }),
    B(0.1, 0.1, 0.36, 0, 0, 0, RG_GOLD, { o: [0.14, -0.98, 0.24], r: [0.12, 0.36, 0], t: PAT.scales, par: 'leg' }),
    B(0.08, 0.24, 0.1, 0, 0, 0, RG_OBS, { o: [0.22, -1.07, 0.4], r: [0.4, 0.36, 0], t: PAT.crystal, par: 'leg' }),
    B(0.11, 0.1, 0.28, 0, 0, 0, RG_GOLD, { o: [0, -0.98, -0.14], r: [-0.12, 0, 0], t: PAT.scales, par: 'leg' }),
    B(0.08, 0.22, 0.1, 0, 0, 0, RG_DARKGOLD, { o: [0, -1.07, -0.27], r: [-0.4, 0, 0], t: PAT.crystal, par: 'leg' }),
  ]),

  // ---- 6. Phase 2–3 Storm Escalations: Keel/Harness Veins, Dorsal Hackles & Orbiting Sparks (19 parts) ----
  // Phase 2 (ph: [1, 2]): Charged chest keel, tail seam, & harness storm surges
  B(0.22, 0.08, 1.18, 0, 0, 0, BOLT_C, { o: [0, -0.86, 0.56], r: [-0.12, 0, 0], t: PAT.veins, e: 0.92, ph: [1, 2], a: 'pulse', ap: 0.6, par: 'body' }),
  B(0.16, 0.08, 1.38, 0, 0, 0, BOLT_HOT, { o: [0, 0.14, -1.16], t: PAT.veins, e: 0.9, ph: [1, 2], a: 'pulse', ap: 1.5, par: 'tail' }),
  ...sym([
    B(0.14, 0.42, 0.12, 0, 0, 0, BOLT_ARC, { o: [-0.58, 0.08, 0.96], r: [-0.22, -0.32, 0.26], t: PAT.veins, e: 0.88, ph: [1, 2], a: 'pulse', ap: 0.9, par: 'body' }),
  ]),
  // Phase 3 (ph: [2, 2]): Dorsal lightning hackles erupting along spine, shoulders, nape & crown
  B(0.15, 0.74, 0.16, 0, 0.72, 0.58, BOLT_C, { o: [0, 0.3, -0.08], r: [-0.46, 0, 0], t: PAT.crystal, e: 0.94, ph: [2, 2], a: 'shudder', par: 'body' }),
  B(0.17, 0.9, 0.18, 0, 0.74, -0.12, BOLT_C, { o: [0, 0.38, -0.1], r: [-0.5, 0, 0], t: PAT.crystal, e: 0.95, ph: [2, 2], a: 'shudder', ap: 1.3, par: 'body' }),
  B(0.14, 0.68, 0.15, 0, 0.64, -0.82, BOLT_HOT, { o: [0, 0.28, -0.08], r: [-0.56, 0, 0], t: PAT.crystal, e: 0.92, ph: [2, 2], a: 'shudder', ap: 2.5, par: 'body' }),
  B(0.13, 0.54, 0.14, 0, 0.34, -0.26, BOLT_ARC, { o: [0, 0.22, -0.14], r: [-0.62, 0, 0], t: PAT.crystal, e: 0.92, ph: [2, 2], a: 'shudder', ap: 0.7, par: 'neck2' }),
  B(0.13, 0.9, 0.14, 0, 0.62, -0.14, BOLT_C, { o: [0, 0.34, -0.22], r: [-0.74, 0, 0], t: PAT.crystal, e: 0.95, ph: [2, 2], a: 'shudder', ap: 1.9, par: 'head' }),
  ...sym([
    B(0.13, 0.58, 0.14, -0.66, 0.56, 0.12, BOLT_HOT, { o: [-0.14, 0.26, -0.12], r: [-0.45, 0, 0.36], t: PAT.crystal, e: 0.92, ph: [2, 2], a: 'shudder', ap: 3.1, par: 'body' }),
    B(0.11, 0.48, 0.12, -0.58, 0.38, -0.68, BOLT_ARC, { o: [-0.16, 0.22, -0.14], r: [-0.56, 0, 0.48], t: PAT.crystal, e: 0.9, ph: [2, 2], a: 'shudder', ap: 2.2, par: 'body' }),
  ]),
  // Phase 3 (ph: [2, 2]): Orbiting tempest sparks wheeling behind the wings
  ...ring(6, (_c, _s, i) =>
    B(0.18, 0.48, 0.16, 0, 0.26, -0.68, i % 3 === 0 ? BOLT_C : i % 3 === 1 ? BOLT_HOT : BOLT_ARC, {
      o: [0, 2.25 + (i % 2) * 0.38, 0],
      r: [0.45, 0.45, 0.35],
      t: PAT.crystal,
      e: 0.94,
      ph: [2, 2],
      a: 'orbitZ',
      ap: i * 1.0472,
      par: 'body',
    }),
  ),
];
