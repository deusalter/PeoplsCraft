import { B, dark, mixCol, PAT, type Part, ring, SAND_EYE, sym } from './shared';

// Minions (all 9), Townsfolk (all 9), and Older Animal (Elder) bespoke model builders.

// ============================================================================
// PART 1: TOWNSFOLK (NPC_MODELS, h = 1.8)
// ============================================================================
interface TownspersonOpt {
  tunic: number;
  shirt?: number;
  tunicPat?: number;
  legs: number;
  boots: number;
  bootTrim?: number;
  belt?: number;
  buckle?: number;
  skin: number;
  hair: number;
  eye?: number;
  browTilt?: number;
  sleeves?: number;
  forearm?: number;
  bracer?: number;
  collar?: number;
  hem?: number;
  armScale?: number;
  extra?: Part[];
}

function townsperson(o: TownspersonOpt): Part[] {
  const skin = o.skin;
  const tunic = o.tunic;
  const shirt = o.shirt ?? mixCol(tunic, 0xede6d4, 0.6);
  const tPat = o.tunicPat ?? PAT.streaks;
  const sleeves = o.sleeves ?? tunic;
  const forearm = o.forearm ?? sleeves;
  const bracer = o.bracer ?? dark(o.boots, 1.1);
  const belt = o.belt ?? 0x4a301c;
  const buckle = o.buckle ?? 0xd6ae46;
  const collar = o.collar ?? dark(tunic, 0.78);
  const hem = o.hem ?? dark(tunic, 0.85);
  const bootTrim = o.bootTrim ?? dark(o.boots, 1.2);
  const eye = o.eye ?? 0x1a1620;
  const browTilt = o.browTilt ?? 0.04;
  const as = o.armScale ?? 1;

  return [
    // Articulated legs: hip -> thigh (legA/B) -> knee -> shin & layered boot (shinA/B) standing on y = 0
    ...sym([
      B(0.20, 0.38, 0.21, -0.125, 0.76, 0, o.legs, { o: [0, -0.19, 0], t: PAT.streaks, a: 'legA', n: 'leg' }),
      B(0.215, 0.055, 0.225, 0, 0, 0, dark(o.legs, 0.85), { o: [0, -0.35, 0.008], par: 'leg' }),
      B(0.185, 0.20, 0.195, 0, -0.38, 0, o.legs, { o: [0, -0.10, 0], t: PAT.streaks, a: 'shinA', n: 'shin', par: 'leg' }),
      B(0.22, 0.055, 0.23, 0, 0, 0, bootTrim, { o: [0, -0.17, 0.005], par: 'shin' }),
      B(0.205, 0.16, 0.215, 0, 0, 0, o.boots, { o: [0, -0.25, 0.005], t: PAT.plate, par: 'shin' }),
      B(0.21, 0.085, 0.29, 0, 0, 0, dark(o.boots, 0.86), { o: [0, -0.325, 0.04], par: 'shin' }),
      B(0.22, 0.025, 0.30, 0, 0, 0, 0x1e1916, { o: [0, -0.3675, 0.04], par: 'shin' }),
    ]),

    // Pelvis, tunic hem, and belt (root 'body')
    B(0.46, 0.14, 0.26, 0, 0.76, 0, o.legs, { o: [0, 0.06, 0], t: PAT.streaks, a: 'body', n: 'body' }),
    B(0.50, 0.18, 0.30, 0, 0, 0, hem, { o: [0, 0.02, 0], t: tPat, par: 'body' }),
    B(0.52, 0.08, 0.315, 0, 0, 0, belt, { o: [0, 0.13, 0], par: 'body' }),
    B(0.10, 0.09, 0.04, 0, 0, 0, buckle, { o: [0, 0.13, 0.155], par: 'body' }),

    // Breathing upper torso ('chest' on 'body') with layered shirt front, lapels, yoke, and collar
    B(0.48, 0.44, 0.28, 0, 0.17, 0, tunic, { o: [0, 0.22, 0], t: tPat, a: 'breath', n: 'chest', par: 'body' }),
    B(0.16, 0.38, 0.03, 0, 0, 0, shirt, { o: [0, 0.23, 0.138], par: 'chest' }),
    ...sym([
      B(0.165, 0.42, 0.045, -0.155, 0.22, 0.135, dark(tunic, 0.94), { t: tPat, par: 'chest' }),
    ]),
    B(0.52, 0.085, 0.30, 0, 0, 0, dark(tunic, 0.86), { o: [0, 0.415, 0], t: tPat, par: 'chest' }),
    B(0.34, 0.095, 0.09, 0, 0, 0, collar, { o: [0, 0.455, -0.09], par: 'chest' }),
    ...sym([
      B(0.06, 0.085, 0.22, -0.15, 0.45, 0.01, collar, { par: 'chest' }),
    ]),

    // Articulated arms: shoulder -> upper sleeve (armA/B) -> elbow -> forearm, bracer & hand (foreA/B)
    ...sym([
      B(0.19 * as, 0.11, 0.20 * as, -0.32, 0.39, 0, sleeves, { o: [0, -0.01, 0], t: tPat, a: 'armA', n: 'arm', par: 'chest' }),
      B(0.165 * as, 0.28, 0.175 * as, 0, 0, 0, sleeves, { o: [0, -0.14, 0], t: tPat, par: 'arm' }),
      B(0.18 * as, 0.055, 0.19 * as, 0, 0, 0, dark(sleeves, 0.82), { o: [0, -0.265, 0], par: 'arm' }),
      B(0.145 * as, 0.23, 0.155 * as, 0, -0.28, 0, forearm, { o: [0, -0.115, 0], a: 'foreA', n: 'fore', par: 'arm' }),
      B(0.165 * as, 0.08, 0.175 * as, 0, 0, 0, bracer, { o: [0, -0.16, 0], t: PAT.plate, par: 'fore' }),
      B(0.13 * as, 0.11, 0.13 * as, 0, 0, 0, skin, { o: [0, -0.26, 0.005], par: 'fore' }),
      B(0.125 * as, 0.045, 0.055 * as, 0, 0, 0, dark(skin, 0.88), { o: [0, -0.295, 0.04], par: 'fore' }),
    ]),

    // Neck and expressive head ('head' on 'chest')
    B(0.15, 0.09, 0.15, 0, 0.46, 0, dark(skin, 0.92), { par: 'chest' }),
    B(0.38, 0.38, 0.38, 0, 0.49, 0, skin, { o: [0, 0.19, 0], a: 'head', n: 'head', par: 'chest' }),
    B(0.065, 0.085, 0.065, 0, 0.165, 0.20, dark(skin, 0.92), { par: 'head' }),
    ...sym([
      B(0.045, 0.095, 0.065, -0.20, 0.18, -0.01, dark(skin, 0.92), { par: 'head' }),
      B(0.08, 0.06, 0.025, -0.092, 0.215, 0.188, 0xebe6dc, { par: 'head' }),
      B(0.052, 0.054, 0.028, -0.086, 0.215, 0.193, eye, { par: 'head' }),
      B(0.095, 0.032, 0.032, -0.092, 0.262, 0.196, o.hair, { r: [0, 0, browTilt], par: 'head' }),
    ]),

    ...(o.extra ?? []),
  ];
}

export const NPC_MODELS: Record<string, Part[]> = {
  // 1. Desik (Wayfinder): forest-green traveler's tunic, feathered explorer hat, leather backpack + bedroll, compass/map satchel
  n_wayfinder: townsperson({
    tunic: 0x346f4e, shirt: 0xd8ceb4, legs: 0x4c4034, boots: 0x6a4628, bootTrim: 0x865c36,
    belt: 0x52341c, buckle: 0xdcb44c, skin: 0xe0b088, hair: 0x4e3622, bracer: 0x6e4a2a, collar: 0x244e36,
    extra: [
      // Hair under brim & explorer goatee
      B(0.40, 0.14, 0.40, 0, 0.31, -0.02, 0x4e3622, { t: PAT.streaks, par: 'head' }),
      B(0.40, 0.22, 0.09, 0, 0.17, -0.17, 0x4e3622, { t: PAT.streaks, par: 'head' }),
      B(0.11, 0.06, 0.05, 0, 0.055, 0.18, 0x4e3622, { par: 'head' }),
      // Wide-brimmed weathered explorer hat with leather band and crimson-gold feather
      B(0.66, 0.045, 0.66, 0, 0.365, 0, 0x7c542c, { r: [-0.05, 0, 0.04], t: PAT.streaks, par: 'head' }),
      B(0.40, 0.19, 0.40, 0, 0.47, -0.01, 0x8a5f34, { t: PAT.streaks, par: 'head' }),
      B(0.32, 0.08, 0.34, 0, 0.56, -0.01, 0x744d28, { par: 'head' }),
      B(0.42, 0.055, 0.42, 0, 0.405, -0.01, 0x3c2614, { par: 'head' }),
      B(0.055, 0.24, 0.04, -0.22, 0.46, -0.02, 0xd85230, { o: [0, 0.10, 0], r: [-0.15, 0, 0.35], a: 'sway', k: 0.45, par: 'head' }),
      B(0.045, 0.09, 0.035, -0.26, 0.64, -0.04, 0xf2be4e, { r: [-0.15, 0, 0.35], par: 'head' }),
      // Detailed leather backpack + strapped rolled bedroll on top
      B(0.36, 0.40, 0.20, 0, 0.23, -0.24, 0x7c5630, { t: PAT.plate, par: 'chest' }),
      B(0.38, 0.10, 0.22, 0, 0.39, -0.24, 0x5c3c1e, { par: 'chest' }),
      B(0.06, 0.18, 0.03, -0.10, 0.28, -0.345, 0x422a14, { par: 'chest' }),
      B(0.06, 0.18, 0.03, 0.10, 0.28, -0.345, 0x422a14, { par: 'chest' }),
      B(0.07, 0.05, 0.04, -0.10, 0.22, -0.35, 0xdcb44c, { par: 'chest' }),
      B(0.07, 0.05, 0.04, 0.10, 0.22, -0.35, 0xdcb44c, { par: 'chest' }),
      B(0.46, 0.14, 0.14, 0, 0.49, -0.25, 0xc8bc98, { t: PAT.bands, par: 'chest' }),
      B(0.04, 0.16, 0.16, -0.13, 0.49, -0.25, 0x4a2e16, { par: 'chest' }),
      B(0.04, 0.16, 0.16, 0.13, 0.49, -0.25, 0x4a2e16, { par: 'chest' }),
      // Cross-body strap & swinging compass/map satchel at right hip
      B(0.06, 0.44, 0.31, -0.08, 0.24, 0, 0x56381c, { r: [0, 0, 0.55], par: 'chest' }),
      B(0.11, 0.19, 0.18, -0.29, 0.10, 0.04, 0x6e4a28, { o: [0, -0.08, 0], a: 'sway', k: 0.4, n: 'satchel', par: 'body' }),
      B(0.12, 0.09, 0.19, 0, 0, 0, 0x523418, { o: [0, -0.02, 0], par: 'satchel' }),
      B(0.03, 0.08, 0.08, 0, 0, 0, 0xdcb44c, { o: [-0.065, -0.05, 0.02], par: 'satchel' }),
      B(0.065, 0.065, 0.24, 0, 0, 0, 0xe8dcbe, { o: [-0.01, 0.03, 0.04], r: [0.25, 0, 0], par: 'satchel' }),
    ],
  }),

  // 2. Vāhak (Provisioner): terracotta merchant coat, woven straw market cap, cream apron with pocket, brass coin pouch, rolled sleeves
  n_provisioner: townsperson({
    tunic: 0xb85e32, shirt: 0xeee4cc, legs: 0x4c4036, boots: 0x3e2c1e, bootTrim: 0x5c422c,
    belt: 0x5c3a20, buckle: 0xe2ba4a, skin: 0xe0b088, hair: 0x5a3c24,
    forearm: 0xe0b088, bracer: 0xeee4cc, collar: 0x8e4420,
    extra: [
      // Jovial merchant mustache & hair beneath cap
      B(0.18, 0.045, 0.045, 0, 0.11, 0.195, 0x5a3c24, { par: 'head' }),
      B(0.40, 0.15, 0.40, 0, 0.30, -0.02, 0x5a3c24, { par: 'head' }),
      // Woven straw/linen market cap with terracotta ribbon
      B(0.46, 0.06, 0.48, 0, 0.36, 0.02, 0xe2cf98, { t: PAT.bands, par: 'head' }),
      B(0.42, 0.15, 0.42, 0, 0.44, -0.01, 0xead8a4, { t: PAT.bands, par: 'head' }),
      B(0.44, 0.045, 0.44, 0, 0.39, -0.01, 0x9e4824, { par: 'head' }),
      // Crisp cream grocer/butcher apron (bib + skirt + stitched front pocket + wooden scoop)
      B(0.32, 0.32, 0.04, 0, 0.18, 0.155, 0xede6d4, { t: PAT.streaks, par: 'chest' }),
      B(0.44, 0.34, 0.05, 0, -0.04, 0.158, 0xede6d4, { t: PAT.streaks, par: 'body' }),
      B(0.24, 0.14, 0.035, 0, -0.02, 0.182, 0xd8ceb8, { t: PAT.plate, par: 'body' }),
      B(0.045, 0.12, 0.03, 0.06, 0.06, 0.186, 0x8a5c32, { r: [0, 0, -0.25], par: 'body' }),
      // Brass-clasped coin pouch & tied spice sack swinging at belt
      B(0.11, 0.14, 0.12, -0.28, 0.12, 0.06, 0x7c5028, { o: [0, -0.07, 0], a: 'sway', k: 0.45, n: 'pouch', par: 'body' }),
      B(0.09, 0.04, 0.10, 0, 0, 0, 0xe2ba4a, { o: [0, -0.01, 0], par: 'pouch' }),
      B(0.12, 0.15, 0.12, 0.28, 0.12, -0.02, 0xcab892, { o: [0, -0.07, 0], a: 'sway', k: 0.4, par: 'body' }),
    ],
  }),

  // 3. Kammār (Smith): charcoal soot-stained tunic, dark smith's cap/headband, heavy scorched leather apron, tool belt with hammer & tongs, muscular tanned forearms
  n_smith: townsperson({
    tunic: 0x484a52, shirt: 0x32343a, tunicPat: PAT.streaks, legs: 0x3e3a36, boots: 0x2c2420, bootTrim: 0x565a64,
    belt: 0x362216, buckle: 0x8a8e98, skin: 0xc48f68, hair: 0x282220, browTilt: -0.08,
    sleeves: 0x3c3e46, forearm: 0xc48f68, bracer: 0x3c2416, collar: 0x2a2c32, armScale: 1.14,
    extra: [
      // Dark smith's cap/headband with trailing knot & full smith's beard
      B(0.41, 0.11, 0.41, 0, 0.34, 0, 0x26262e, { t: PAT.bands, par: 'head' }),
      B(0.39, 0.10, 0.39, 0, 0.41, -0.01, 0x32323c, { par: 'head' }),
      B(0.06, 0.16, 0.04, 0.08, 0.28, -0.21, 0x26262e, { r: [0.2, 0, -0.2], a: 'sway', k: 0.4, par: 'head' }),
      B(0.28, 0.13, 0.10, 0, 0.04, 0.16, 0x282220, { t: PAT.streaks, par: 'head' }),
      B(0.18, 0.07, 0.07, 0, -0.02, 0.165, 0x221c1a, { par: 'head' }),
      // Heavy scorched leather blacksmith apron (PAT.plate) with cross straps & brass rivets
      B(0.36, 0.38, 0.055, 0, 0.20, 0.155, 0x4e3220, { t: PAT.plate, par: 'chest' }),
      B(0.46, 0.36, 0.06, 0, -0.06, 0.16, 0x442a1a, { t: PAT.plate, par: 'body' }),
      B(0.46, 0.06, 0.065, 0, -0.22, 0.162, 0x2c1a10, { par: 'body' }),
      ...sym([
        B(0.055, 0.14, 0.04, -0.14, 0.39, 0.145, 0x362012, { par: 'chest' }),
        B(0.035, 0.035, 0.03, -0.13, 0.33, 0.18, 0xc8a048, { par: 'chest' }),
      ]),
      // Blacksmith hammer tucked at right hip
      B(0.045, 0.30, 0.045, -0.28, 0.06, 0.06, 0x7a502c, { r: [0.22, 0, 0.12], par: 'body' }),
      B(0.11, 0.095, 0.17, -0.29, 0.20, 0.09, 0x666c78, { r: [0.22, 0, 0.12], t: PAT.plate, par: 'body' }),
      // Iron smithing tongs tucked at left hip
      B(0.035, 0.32, 0.035, 0.28, 0.04, 0.04, 0x464a54, { r: [-0.15, 0, -0.12], par: 'body' }),
      B(0.035, 0.32, 0.035, 0.31, 0.04, 0.08, 0x464a54, { r: [-0.15, 0, -0.04], par: 'body' }),
      B(0.08, 0.06, 0.09, 0.295, 0.19, 0.04, 0x5c606c, { par: 'body' }),
    ],
  }),

  // 4. Vejja (Apothecary): plum herbalist robes, layered emerald-green tied hair with herb-sprig ornament (no hat!), shawl collar, linen apron, potion-vial rack
  n_apothecary: townsperson({
    tunic: 0x6f3e80, shirt: 0xd8cee6, legs: 0x42304e, boots: 0x344246, bootTrim: 0x526a6e,
    belt: 0x4c2858, buckle: 0xc8a44a, skin: 0xe0b088, hair: 0x3c8f3e, browTilt: 0.06,
    sleeves: 0x865698, bracer: 0xdfd6ea, collar: 0x583068,
    extra: [
      // Layered emerald-green tied hair (no hat!) + rear hair bun + herb-sprig ornament
      B(0.42, 0.13, 0.42, 0, 0.34, -0.01, 0x3c8f3e, { t: PAT.streaks, par: 'head' }),
      B(0.42, 0.28, 0.12, 0, 0.18, -0.17, 0x327c34, { t: PAT.streaks, par: 'head' }),
      ...sym([
        B(0.075, 0.24, 0.11, -0.20, 0.20, 0.04, 0x3c8f3e, { t: PAT.streaks, par: 'head' }),
      ]),
      B(0.18, 0.17, 0.15, 0, 0.27, -0.26, 0x2e7230, { t: PAT.blotches, par: 'head' }),
      B(0.20, 0.045, 0.05, 0, 0.27, -0.22, 0xc8a44a, { par: 'head' }),
      // Herb-sprig & blossom tucked into tied hair
      B(0.035, 0.14, 0.035, 0.13, 0.39, 0.06, 0x5ec84c, { r: [0.15, 0, -0.45], par: 'head' }),
      B(0.08, 0.04, 0.04, 0.18, 0.44, 0.07, 0x76e05e, { r: [0, 0, -0.35], par: 'head' }),
      B(0.055, 0.055, 0.055, 0.20, 0.46, 0.08, 0xf2c852, { par: 'head' }),
      // Layered herbalist shawl collar draped over shoulders
      B(0.58, 0.11, 0.34, 0, 0.39, -0.01, 0x583068, { t: PAT.streaks, par: 'chest' }),
      B(0.54, 0.04, 0.36, 0, 0.34, 0, 0x5e9a62, { par: 'chest' }),
      // Pale linen apron
      B(0.42, 0.38, 0.045, 0, -0.06, 0.158, 0xdfd6ea, { t: PAT.streaks, par: 'body' }),
      B(0.30, 0.24, 0.035, 0, 0.14, 0.152, 0xdfd6ea, { t: PAT.streaks, par: 'chest' }),
      // Colorful potion-vial rack strapped across waist
      B(0.40, 0.055, 0.07, 0, 0.12, 0.185, 0x5a3c24, { par: 'body' }),
      B(0.05, 0.10, 0.05, -0.14, 0.15, 0.195, 0xd8424a, { t: PAT.crystal, par: 'body' }),
      B(0.05, 0.11, 0.05, -0.05, 0.155, 0.195, 0x42c86a, { t: PAT.crystal, par: 'body' }),
      B(0.05, 0.10, 0.05, 0.05, 0.15, 0.195, 0x4298e0, { t: PAT.crystal, par: 'body' }),
      B(0.05, 0.11, 0.05, 0.14, 0.155, 0.195, 0xe8b238, { t: PAT.crystal, par: 'body' }),
      ...[-0.14, -0.05, 0.05, 0.14].map((vx) => B(0.036, 0.03, 0.036, vx, 0.215, 0.195, 0x9c764c, { par: 'body' })),
    ],
  }),

  // 5. Kāru (Tinker): ochre-gold craftsman vest, steel-rimmed cap with brass goggles, iron-bound mechanical backpack with protruding brass gear/wrench, belted pouches
  n_tinker: townsperson({
    tunic: 0xb88e32, shirt: 0x464c58, tunicPat: PAT.plate, legs: 0x3e4048, boots: 0x4a382a, bootTrim: 0x626672,
    belt: 0x4c341e, buckle: 0xd8aa3e, skin: 0xd0a078, hair: 0x3c2e24,
    sleeves: 0x464c58, bracer: 0x684c2c, collar: 0x866620,
    extra: [
      // Dark steel-rimmed tinker's cap + brass workshop goggles pushed onto brim
      B(0.41, 0.14, 0.41, 0, 0.34, -0.01, 0x444854, { t: PAT.plate, par: 'head' }),
      B(0.43, 0.045, 0.48, 0, 0.31, 0.04, 0x323640, { t: PAT.plate, par: 'head' }),
      B(0.43, 0.04, 0.43, 0, 0.35, 0, 0x3c2818, { par: 'head' }),
      ...sym([
        B(0.12, 0.11, 0.06, -0.095, 0.36, 0.21, 0xd4a63a, { t: PAT.plate, par: 'head' }),
        B(0.08, 0.075, 0.068, -0.095, 0.36, 0.214, 0x76c4d6, { t: PAT.crystal, par: 'head' }),
      ]),
      B(0.06, 0.035, 0.04, 0, 0.36, 0.21, 0xd4a63a, { par: 'head' }),
      // Heavy mechanical iron-bound backpack with protruding brass gear & steel wrench
      B(0.38, 0.42, 0.22, 0, 0.23, -0.25, 0x4e525c, { t: PAT.plate, par: 'chest' }),
      B(0.41, 0.06, 0.24, 0, 0.36, -0.25, 0x323640, { par: 'chest' }),
      B(0.41, 0.06, 0.24, 0, 0.10, -0.25, 0x323640, { par: 'chest' }),
      // Protruding notched brass gear silhouette on backpack
      B(0.22, 0.22, 0.05, -0.14, 0.44, -0.31, 0xd6a83c, { r: [0, 0, 0.4], t: PAT.plate, a: 'spinz', k: 0.35, n: 'gear', par: 'chest' }),
      B(0.26, 0.07, 0.045, 0, 0, 0, 0xd6a83c, { par: 'gear' }),
      B(0.07, 0.26, 0.045, 0, 0, 0, 0xd6a83c, { par: 'gear' }),
      B(0.08, 0.08, 0.07, 0, 0, 0, 0x525660, { par: 'gear' }),
      // Protruding steel wrench sticking up over right-back shoulder
      B(0.05, 0.30, 0.04, 0.15, 0.46, -0.24, 0x9aa2b0, { r: [0.1, 0, -0.22], t: PAT.plate, par: 'chest' }),
      B(0.13, 0.09, 0.045, 0.19, 0.60, -0.22, 0x9aa2b0, { r: [0.1, 0, -0.22], par: 'chest' }),
      // Belted mechanical pouches on both hips
      ...sym([
        B(0.10, 0.15, 0.16, -0.28, 0.11, 0.02, 0x6a4a2a, { t: PAT.plate, par: 'body' }),
        B(0.04, 0.045, 0.05, -0.33, 0.13, 0.04, 0xd6a83c, { par: 'body' }),
      ]),
    ],
  }),

  // 6. Rehakār (Runescribe): deep cobalt scholar's robes (PAT.runes + dark-gold trim), flowing silver-white hair (no hat!), draped midnight cape with gilded clasp, scroll case at hip
  n_runescribe: townsperson({
    tunic: 0x2e3f8c, shirt: 0x1e2858, tunicPat: PAT.runes, legs: 0x26326a, boots: 0x262638, bootTrim: 0xc8a042,
    belt: 0x1c2654, buckle: 0xe0b84a, skin: 0xe0b088, hair: 0xdce0ea, browTilt: 0.05,
    sleeves: 0x2e3f8c, bracer: 0xc8a042, collar: 0x1e2a62, hem: 0x243476,
    extra: [
      // Flowing silver-white hair (no hat!) cascading down neck and framing temples
      B(0.42, 0.13, 0.42, 0, 0.34, -0.02, 0xdce0ea, { t: PAT.streaks, par: 'head' }),
      B(0.42, 0.38, 0.13, 0, 0.14, -0.18, 0xc8cedc, { t: PAT.streaks, par: 'head' }),
      B(0.34, 0.24, 0.10, 0, -0.06, -0.19, 0xb8bfd0, { t: PAT.streaks, par: 'head' }),
      ...sym([
        B(0.075, 0.26, 0.12, -0.20, 0.18, 0.02, 0xdce0ea, { t: PAT.streaks, par: 'head' }),
      ]),
      B(0.12, 0.09, 0.06, 0, 0.03, 0.17, 0xd4d8e4, { par: 'head' }),
      // Subtle dark-gold scholar stole trim down the robe front
      ...sym([
        B(0.055, 0.42, 0.03, -0.09, 0.22, 0.155, 0xc8a042, { par: 'chest' }),
        B(0.055, 0.22, 0.03, -0.09, 0.0, 0.16, 0xc8a042, { par: 'body' }),
      ]),
      // Draped scholarly midnight cape with gilded clasp
      B(0.54, 0.78, 0.065, 0, 0.41, -0.16, 0x1f2b62, { o: [0, -0.39, 0], t: PAT.runes, a: 'cape', n: 'cape', par: 'chest' }),
      B(0.56, 0.07, 0.07, 0, 0, 0, 0xc8a042, { o: [0, -0.76, 0], par: 'cape' }),
      B(0.14, 0.075, 0.05, 0, 0.41, 0.16, 0xe0b84a, { t: PAT.plate, par: 'chest' }),
      // Scroll case slung at the hip with parchment peeking out
      B(0.09, 0.09, 0.34, -0.29, 0.08, -0.02, 0x623c20, { r: [0.35, 0, 0.1], a: 'sway', k: 0.35, n: 'scase', par: 'body' }),
      B(0.105, 0.105, 0.045, 0, 0, 0, 0xd4ac44, { o: [0, 0, 0.13], par: 'scase' }),
      B(0.065, 0.065, 0.10, 0, 0, 0, 0xede2c4, { o: [0, 0, 0.18], par: 'scase' }),
    ],
  }),

  // 7. Posak (Beastcaller): sea-teal hunter coat, pale carved bone-rimmed hood/hat, fur shoulder pelt & trailing hunter's cape, bone charm necklace, utility belt
  n_beastcaller: townsperson({
    tunic: 0x287c6e, shirt: 0x463a2e, tunicPat: PAT.streaks, legs: 0x463c32, boots: 0x4a3422, bootTrim: 0x7c5c3c,
    belt: 0x442e1c, buckle: 0xe6dec8, skin: 0xb88860, hair: 0x2a2018, browTilt: -0.05,
    sleeves: 0x246e62, bracer: 0x5c3e24, collar: 0x68482c,
    extra: [
      // Pale carved bone-rimmed hood/hat with twin small carved horn crests
      B(0.43, 0.22, 0.44, 0, 0.31, -0.03, 0x226256, { t: PAT.streaks, par: 'head' }),
      B(0.46, 0.08, 0.47, 0, 0.36, 0.01, 0xece4d0, { t: PAT.plate, par: 'head' }),
      B(0.16, 0.09, 0.08, 0, 0.37, 0.22, 0xece4d0, { par: 'head' }),
      ...sym([
        B(0.055, 0.14, 0.055, -0.21, 0.44, 0.04, 0xece4d0, { r: [0.2, 0, 0.42], par: 'head' }),
      ]),
      // Fur-trimmed brown shoulder pelt draped across shoulders
      B(0.62, 0.14, 0.36, 0, 0.40, -0.02, 0x6a482c, { t: PAT.blotches, par: 'chest' }),
      B(0.58, 0.08, 0.38, 0, 0.34, -0.01, 0x8a6646, { t: PAT.streaks, par: 'chest' }),
      // Trailing hunter's cape with fur hem
      B(0.52, 0.72, 0.065, 0, 0.39, -0.17, 0x5c3e24, { o: [0, -0.36, 0], t: PAT.streaks, a: 'cape', n: 'h_cape', par: 'chest' }),
      B(0.54, 0.08, 0.075, 0, 0, 0, 0x7e5c3c, { o: [0, -0.70, 0], t: PAT.blotches, par: 'h_cape' }),
      // Bone charm necklace across chest
      B(0.28, 0.035, 0.03, 0, 0.33, 0.155, 0x4c3420, { par: 'chest' }),
      ...[-0.09, -0.03, 0.03, 0.09].map((bx, i) =>
        B(0.032, 0.075 + (i === 1 || i === 2 ? 0.025 : 0), 0.032, bx, 0.29, 0.162, 0xece4d0, { r: [0, 0, bx * 1.4], par: 'chest' })),
      // Hunting knife sheath & snare coil on utility belt
      B(0.065, 0.22, 0.08, -0.28, 0.04, 0.06, 0x4e321c, { r: [0.2, 0, 0.15], par: 'body' }),
      B(0.045, 0.09, 0.045, -0.29, 0.17, 0.08, 0xe6dec8, { r: [0.2, 0, 0.15], par: 'body' }),
      B(0.08, 0.14, 0.14, 0.28, 0.09, 0.02, 0xb49c74, { t: PAT.bands, par: 'body' }),
    ],
  }),

  // 8. Deserter: weathered ash-grey sand-country survivor armor (PAT.plate), crimson desert headscarf/helm, mismatched iron pauldrons, belted rations, rugged cloak hem (ZERO glowing boxes!)
  n_deserter: townsperson({
    tunic: 0x585a62, shirt: 0x86765c, tunicPat: PAT.plate, legs: 0x464442, boots: 0x383840, bootTrim: 0x5a5c66,
    belt: 0x3c2e22, buckle: 0x7a7c86, skin: 0xa8a4a6, hair: 0x2c2828, eye: SAND_EYE, browTilt: -0.1,
    sleeves: 0x4c4e56, bracer: 0x42444c, collar: 0x8a2820, hem: 0x44464e,
    extra: [
      // Crimson desert headscarf/helm with iron skullcap & trailing scarf tail (no glow!)
      B(0.43, 0.15, 0.43, 0, 0.35, 0, 0x8a2820, { t: PAT.bands, par: 'head' }),
      B(0.36, 0.10, 0.36, 0, 0.43, -0.01, 0x464852, { t: PAT.plate, par: 'head' }),
      B(0.41, 0.12, 0.14, 0, 0.07, 0.14, 0x78221a, { t: PAT.bands, par: 'head' }),
      B(0.14, 0.34, 0.05, 0.10, 0.24, -0.21, 0x8a2820, { o: [0, -0.16, 0], t: PAT.streaks, a: 'sway', k: 0.45, par: 'head' }),
      // Mismatched iron pauldrons (heavy layered left plate vs smaller strapped right guard)
      B(0.26, 0.16, 0.27, 0.02, 0.04, 0, 0x4e525c, { t: PAT.plate, par: 'arm' + "'" }),
      B(0.22, 0.11, 0.23, 0.04, 0.11, 0, 0x3c3e46, { t: PAT.plate, par: 'arm' + "'" }),
      B(0.21, 0.11, 0.22, -0.01, 0.03, 0, 0x6c5844, { t: PAT.plate, par: 'arm' }),
      B(0.05, 0.08, 0.05, -0.08, 0.10, 0, 0x5c5e68, { r: [0, 0, 0.35], par: 'arm' }),
      // Weathered breastplate rib strap & belted desert rations + waterskin
      B(0.42, 0.24, 0.055, 0, 0.26, 0.15, 0x4e505a, { t: PAT.plate, par: 'chest' }),
      B(0.11, 0.15, 0.14, -0.28, 0.10, 0.03, 0x7a664c, { t: PAT.bands, par: 'body' }),
      B(0.10, 0.14, 0.12, 0.28, 0.09, 0.04, 0x5e422c, { par: 'body' }),
      // Rugged scarred desert cloak hem
      B(0.48, 0.68, 0.055, 0, 0.39, -0.16, 0x483834, { o: [0, -0.34, 0], t: PAT.streaks, a: 'cape', n: 'd_cape', par: 'chest' }),
      B(0.22, 0.14, 0.055, 0, 0, 0, 0x3c2e2a, { o: [-0.12, -0.71, 0], par: 'd_cape' }),
    ],
  }),

  // 9. Householder (n_walker): earthy traveler's tunic & cap, clay pot carried on back with cut stone slab hung over it (plan C row 18!), travel cloak/apron
  n_walker: townsperson({
    tunic: 0x6a5840, shirt: 0xbfb298, tunicPat: PAT.streaks, legs: 0x4a4640, boots: 0x443424, bootTrim: 0x624e38,
    belt: 0x523c26, buckle: 0x989488, skin: 0xe0b088, hair: 0x544434, browTilt: 0.06,
    sleeves: 0x62503a, bracer: 0x7c6a52, collar: 0x544432,
    extra: [
      // Weathered traveler's cloth cap & hair
      B(0.40, 0.16, 0.40, 0, 0.32, -0.02, 0x544434, { par: 'head' }),
      B(0.43, 0.13, 0.44, 0, 0.35, 0, 0x5a4a34, { t: PAT.streaks, par: 'head' }),
      B(0.45, 0.045, 0.47, 0, 0.31, 0.03, 0x4a3c2a, { par: 'head' }),
      // Layered grey-linen travel apron & short shoulder mantle
      B(0.42, 0.38, 0.05, 0, -0.06, 0.158, 0x7a7e88, { t: PAT.streaks, par: 'body' }),
      B(0.56, 0.12, 0.34, 0, 0.40, -0.01, 0x5a4c3a, { t: PAT.streaks, par: 'chest' }),
      // Hemp carrying straps over shoulders
      ...sym([
        B(0.05, 0.42, 0.31, -0.14, 0.24, 0, 0xbca882, { par: 'chest' }),
      ]),
      // Clay pot carried on the back (bulbous earthenware vessel + neck + rim + dark opening)
      B(0.28, 0.28, 0.26, 0, 0.22, -0.27, 0xa8643c, { t: PAT.bands, par: 'chest' }),
      B(0.22, 0.08, 0.22, 0, 0.06, -0.27, 0x8e502c, { par: 'chest' }),
      B(0.18, 0.08, 0.18, 0, 0.38, -0.27, 0x985832, { par: 'chest' }),
      B(0.22, 0.045, 0.22, 0, 0.43, -0.27, 0xb47046, { par: 'chest' }),
      B(0.14, 0.025, 0.14, 0, 0.445, -0.27, 0x3e2214, { par: 'chest' }),
      // Cut slab of hard stone with lines cut in it, hung & lashed over the clay pot
      B(0.34, 0.32, 0.075, 0, 0.24, -0.43, 0x888c94, { r: [0.06, 0, 0], t: PAT.runes, par: 'chest' }),
      B(0.36, 0.05, 0.09, 0, 0.38, -0.42, 0x9c9ea6, { t: PAT.masonry, par: 'chest' }),
      B(0.36, 0.04, 0.28, 0, 0.24, -0.32, 0xbca882, { par: 'chest' }),
      B(0.04, 0.34, 0.10, 0, 0.24, -0.425, 0xbca882, { par: 'chest' }),
    ],
  }),
};

// ============================================================================
// PART 2: MINIONS (MINION_MODELS, h = 0.5)
// ============================================================================
export const MINION_MODELS: Record<string, Part[]> = {
  // Sūlak: leafy emerald sprite with blooming crimson flower crown & orbiting leaf-sparks (20 parts)
  m_thornling: [
    B(0.28, 0.28, 0.26, 0, 0.24, 0, 0x4c9436, { t: PAT.blotches, a: 'squash', n: 'core' }),
    B(0.18, 0.16, 0.06, 0, 0.0, 0.125, 0x7ef266, { e: 0.75, a: 'pulse', par: 'core' }),
    ...sym([
      B(0.08, 0.10, 0.09, -0.09, -0.14, 0.01, 0x5c3e24, { a: 'legA', par: 'core' }),
      B(0.08, 0.12, 0.08, -0.16, 0.02, 0.02, 0x5aa83e, { r: [0, 0, 0.35], a: 'armA', par: 'core' }),
      B(0.065, 0.065, 0.03, -0.075, 0.06, 0.132, 0xffe46a, { e: 1, par: 'core' }),
      B(0.085, 0.028, 0.03, -0.075, 0.105, 0.135, 0x2d6420, { r: [0, 0, -0.15], par: 'core' }),
    ]),
    // Leafy collar petals & stem
    ...ring(4, (cx, sz) => B(0.13, 0.04, 0.10, cx * 0.14, 0.14, sz * 0.14, 0x3c822a, { r: [sz * 0.35, 0, -cx * 0.35], t: PAT.plumes, par: 'core' })),
    // Blooming crimson flower crown
    B(0.06, 0.09, 0.06, 0, 0.18, 0, 0x3e8028, { par: 'core' }),
    B(0.09, 0.07, 0.09, 0, 0.24, 0, 0xffd84a, { e: 0.9, a: 'pulse', par: 'core' }),
    ...ring(4, (cx, sz) => B(0.10, 0.05, 0.09, cx * 0.09, 0.24, sz * 0.09, 0xe63b2e, { r: [sz * 0.55, 0, -cx * 0.55], e: 0.4, t: PAT.plumes, par: 'core' })),
    // Orbiting leaf-sparks
    ...ring(4, (cx, sz, i) => B(0.055, 0.03, 0.07, 0, 0.30, 0, i % 2 ? 0x86ff6a : 0xffe46a, { o: [cx * 0.30, (i % 2 ? 0.05 : -0.04), sz * 0.30], r: [0.3, i * 0.8, 0.4], e: 0.95, a: 'orbitY' })),
  ],

  // Kanik: cyan crystal lantern-sprite with spinning geometric halo ring (19 parts)
  m_wisp: [
    B(0.18, 0.24, 0.18, 0, 0.32, 0, 0x3ae2e0, { r: [0, 0.785, 0], e: 0.9, t: PAT.crystal, a: 'bob', n: 'core' }),
    B(0.12, 0.14, 0.12, 0, 0, 0, 0xe8fffe, { r: [0.62, 0.785, 0], e: 1, a: 'pulse', par: 'core' }),
    // Miniature iron-silver lantern cage & finial
    B(0.24, 0.04, 0.24, 0, 0.14, 0, 0x4c6278, { t: PAT.plate, par: 'core' }),
    B(0.12, 0.08, 0.12, 0, 0.20, 0, 0x9ef8f4, { e: 0.85, t: PAT.crystal, par: 'core' }),
    B(0.20, 0.04, 0.20, 0, -0.14, 0, 0x4c6278, { t: PAT.plate, par: 'core' }),
    B(0.08, 0.09, 0.08, 0, -0.20, 0, 0x4fe6e0, { e: 0.8, par: 'core' }),
    ...ring(4, (cx, sz) => B(0.03, 0.26, 0.03, cx * 0.11, 0, sz * 0.11, 0x5c768e, { par: 'core' })),
    // Spinning geometric halo ring + tilted orbital crystal motes
    ...ring(4, (cx, sz) => B(0.07, 0.07, 0.07, 0, 0.32, 0, 0xa8fff8, { o: [cx * 0.29, 0, sz * 0.29], r: [0.62, 0.78, 0], e: 0.95, t: PAT.crystal, a: 'orbitY' })),
    ...ring(4, (cx, sz) => B(0.13, 0.025, 0.025, 0, 0.32, 0, 0x5af0ec, { o: [cx * 0.29, 0, sz * 0.29], r: [0, Math.atan2(cx, sz), 0], e: 0.8, a: 'orbitY' })),
    B(0.05, 0.05, 0.05, 0, 0.32, 0, 0xffffff, { o: [0, 0.28, 0], r: [0.5, 0.5, 0], e: 1, a: 'orbitX' }),
  ],

  // Jālak: floating iron-caged fire spirit with blazing ember flame core & orbiting sparks (20 parts)
  m_brazier: [
    B(0.24, 0.06, 0.24, 0, 0.18, 0, 0x302e38, { t: PAT.plate, a: 'bob', n: 'cage' }),
    B(0.16, 0.06, 0.16, 0, -0.05, 0, 0x24222c, { par: 'cage' }),
    B(0.26, 0.045, 0.26, 0, 0.26, 0, 0x3c3a44, { t: PAT.plate, par: 'cage' }),
    ...ring(4, (cx, sz) => B(0.035, 0.24, 0.035, cx * 0.115, 0.13, sz * 0.115, 0x36343e, { par: 'cage' })),
    // Blazing ember flame core + flickering flame tongues
    B(0.18, 0.20, 0.18, 0, 0.13, 0, 0xff6a1a, { r: [0, 0.785, 0], e: 0.95, t: PAT.ember, a: 'pulse', par: 'cage' }),
    B(0.11, 0.14, 0.11, 0, 0.14, 0, 0xfff098, { e: 1, a: 'pulse', par: 'cage' }),
    B(0.12, 0.14, 0.12, 0, 0.27, 0, 0xff8c24, { o: [0, 0.06, 0], r: [0.1, 0.4, 0], e: 0.95, t: PAT.ember, a: 'sway', par: 'cage' }),
    B(0.07, 0.12, 0.07, 0, 0.34, 0, 0xffe468, { o: [0, 0.05, 0], e: 1, a: 'sway', ap: 1.4, par: 'cage' }),
    B(0.06, 0.08, 0.06, 0, -0.10, 0, 0xff7a22, { e: 0.9, a: 'pulse', par: 'cage' }),
    // Orbiting fire sparks
    ...ring(4, (cx, sz, i) => B(0.055, 0.055, 0.055, 0, 0.34, 0, i % 2 ? 0xffe46a : 0xff7e26, { o: [cx * 0.28, (i % 2 ? 0.07 : -0.05), sz * 0.28], r: [0.6, 0.6, 0], e: 1, a: 'orbitY' })),
    ...ring(4, (cx, sz, i) => B(0.04, 0.04, 0.04, 0, 0.34, 0, 0xfff2a8, { o: [(i % 2 ? 0.04 : -0.04), cx * 0.26, sz * 0.26], e: 1, a: 'orbitX' })),
  ],

  // Jatuk: miniature violet shadow-bat/moth with articulated twin wings & glowing crest (19 parts)
  m_shade: [
    B(0.20, 0.18, 0.28, 0, 0.32, 0, 0x2e1f4c, { t: PAT.streaks, a: 'bob', n: 'body' }),
    B(0.22, 0.14, 0.14, 0, 0.03, 0.10, 0x4c327a, { t: PAT.plumes, par: 'body' }),
    B(0.16, 0.15, 0.16, 0, 0.06, 0.16, 0x342456, { par: 'body' }),
    // Glowing amethyst forehead crest & bright eyes + pointed moth-bat ears
    B(0.06, 0.11, 0.05, 0, 0.16, 0.20, 0xd496ff, { r: [-0.25, 0, 0], e: 1, t: PAT.crystal, a: 'pulse', par: 'body' }),
    ...sym([
      B(0.055, 0.055, 0.03, -0.055, 0.08, 0.24, 0xe4c4ff, { e: 1, par: 'body' }),
      B(0.055, 0.11, 0.04, -0.08, 0.16, 0.13, 0x462e72, { r: [-0.15, 0, 0.42], par: 'body' }),
      // Articulated twin wings (wingA -> wingA2) + glowing wing vein & lower lobe
      B(0.24, 0.035, 0.22, -0.10, 0.04, 0.02, 0x7c46d6, { o: [-0.12, 0, 0], t: PAT.plumes, e: 0.4, a: 'wingA', n: 'w1', par: 'body' }),
      B(0.22, 0.038, 0.04, 0, 0, 0, 0xc890ff, { o: [-0.11, 0.01, 0.09], e: 0.85, par: 'w1' }),
      B(0.22, 0.03, 0.18, -0.24, 0, 0, 0x9e64f8, { o: [-0.11, 0, -0.02], t: PAT.plumes, e: 0.6, a: 'wingA2', par: 'w1' }),
      B(0.12, 0.03, 0.14, 0, 0, 0, 0x5c34a4, { o: [-0.10, -0.01, -0.14], e: 0.35, par: 'w1' }),
    ]),
    // Trailing shadow-wisp tail
    B(0.06, 0.05, 0.18, 0, -0.02, -0.14, 0x583496, { o: [0, 0, -0.09], e: 0.5, a: 'tail', n: 't1', par: 'body' }),
    B(0.04, 0.04, 0.16, 0, 0, -0.18, 0xaa74ff, { o: [0, 0, -0.08], e: 0.85, a: 'tail2', par: 't1' }),
  ],

  // Chattak: glowing bioluminescent baby mushroom spirit with spotted purple cap & drifting spores (20 parts)
  m_mycelid: [
    B(0.24, 0.24, 0.24, 0, 0.20, 0, 0x368c82, { t: PAT.streaks, a: 'squash', n: 'stalk' }),
    B(0.28, 0.06, 0.28, 0, 0.12, 0, 0x7cf8de, { e: 0.9, a: 'pulse', par: 'stalk' }),
    ...sym([
      B(0.08, 0.09, 0.09, -0.08, -0.12, 0.01, 0x2a7068, { a: 'legA', par: 'stalk' }),
      B(0.055, 0.06, 0.03, -0.065, 0.02, 0.122, 0x101420, { par: 'stalk' }),
      B(0.022, 0.022, 0.034, -0.055, 0.035, 0.124, 0xb8fff0, { e: 1, par: 'stalk' }),
    ]),
    // Tiered spotted purple cap
    B(0.46, 0.10, 0.46, 0, 0.19, 0, 0x683c9c, { t: PAT.blotches, e: 0.45, par: 'stalk' }),
    B(0.36, 0.11, 0.36, 0, 0.28, 0, 0x7a4ab4, { t: PAT.blotches, e: 0.55, par: 'stalk' }),
    B(0.20, 0.06, 0.20, 0, 0.35, 0, 0x8e5ec8, { e: 0.6, par: 'stalk' }),
    // Bioluminescent spots on cap
    ...ring(4, (cx, sz, i) => B(0.07, 0.05, 0.07, cx * 0.16, 0.24 + (i % 2) * 0.05, sz * 0.16, 0x9ef8e8, { e: 0.95, par: 'stalk' })),
    // Drifting luminous spores
    ...ring(4, (cx, sz, i) => B(0.045, 0.045, 0.045, 0, 0.34, 0, i % 2 ? 0x88ffe8 : 0xd8a6ff, { o: [cx * 0.32, (i % 2 ? 0.12 : -0.02), sz * 0.32], e: 0.95, a: 'orbitY' })),
  ],

  // Setasalaha: miniature silver-blue wind-hawk/moth with graceful layered wings & trailing wind ribbons (19 parts)
  m_zephyr: [
    B(0.20, 0.16, 0.32, 0, 0.34, 0, 0xdfeeff, { t: PAT.plumes, e: 0.4, a: 'bob', n: 'body' }),
    B(0.15, 0.14, 0.16, 0, 0.05, 0.18, 0xf2f8ff, { e: 0.55, par: 'body' }),
    B(0.06, 0.05, 0.10, 0, 0.03, 0.28, 0x7ec8ff, { r: [0.2, 0, 0], e: 0.9, par: 'body' }),
    B(0.06, 0.08, 0.14, 0, 0.13, 0.14, 0xa8d4ff, { r: [-0.35, 0, 0], e: 0.75, t: PAT.plumes, par: 'body' }),
    ...sym([
      B(0.045, 0.045, 0.03, -0.06, 0.07, 0.23, 0xffffff, { e: 1, par: 'body' }),
      // Graceful layered articulated wings (wingA -> wingA2)
      B(0.28, 0.032, 0.20, -0.10, 0.04, 0.02, 0x9cc0ff, { o: [-0.14, 0, 0], t: PAT.plumes, e: 0.55, a: 'wingA', n: 'w1', par: 'body' }),
      B(0.26, 0.036, 0.05, 0, 0, 0, 0xf0f8ff, { o: [-0.13, 0.01, 0.09], e: 0.85, par: 'w1' }),
      B(0.26, 0.028, 0.15, -0.28, 0, -0.02, 0x7ca6f8, { o: [-0.13, 0, -0.03], t: PAT.plumes, e: 0.65, a: 'wingA2', par: 'w1' }),
      // Trailing twin wind ribbons
      B(0.05, 0.025, 0.24, -0.06, -0.01, -0.16, 0xbce0ff, { o: [0, 0, -0.12], e: 0.8, a: 'tail', n: 'rib', par: 'body' }),
      B(0.035, 0.02, 0.22, 0, 0, -0.24, 0xe8f6ff, { o: [0, 0, -0.11], e: 0.9, a: 'tail2', par: 'rib' }),
    ]),
  ],

  // Sakalak: floating magenta-white prismatic crystal diamond with orbiting crystal shards (17 parts)
  m_shardling: [
    B(0.20, 0.28, 0.20, 0, 0.38, 0, 0xf498f0, { r: [0, 0.785, 0], e: 0.85, t: PAT.crystal, a: 'bob', n: 'core' }),
    B(0.12, 0.14, 0.12, 0, 0, 0, 0xffffff, { r: [0.62, 0.785, 0], e: 1, a: 'pulse', par: 'core' }),
    B(0.13, 0.15, 0.13, 0, 0.18, 0, 0xf8c8ff, { r: [0, 0.785, 0], e: 0.9, t: PAT.crystal, par: 'core' }),
    B(0.07, 0.10, 0.07, 0, 0.28, 0, 0xffffff, { r: [0, 0.785, 0], e: 1, t: PAT.crystal, par: 'core' }),
    B(0.13, 0.15, 0.13, 0, -0.18, 0, 0xc870e8, { r: [0, 0.785, 0], e: 0.8, t: PAT.crystal, par: 'core' }),
    B(0.07, 0.10, 0.07, 0, -0.27, 0, 0xf6a0f0, { r: [0, 0.785, 0], e: 0.9, t: PAT.crystal, par: 'core' }),
    // Inner horizontal orbiting crystal shards
    ...ring(4, (cx, sz) => B(0.06, 0.14, 0.06, 0, 0.38, 0, 0xf6a4f8, { o: [cx * 0.28, 0, sz * 0.28], r: [0.35, 0.78, 0.2], e: 0.9, t: PAT.crystal, a: 'orbitY' })),
    // Outer tilted orbiting prismatic slivers
    ...ring(4, (cx, sz, i) => B(0.045, 0.11, 0.045, 0, 0.38, 0, i % 2 ? 0xffffff : 0xd684ff, { o: [(i % 2 ? 0.06 : -0.06), cx * 0.30, sz * 0.30], r: [0.5, 0.4, 0.3], e: 0.95, t: PAT.crystal, a: 'orbitX' })),
    // Floating crown spark
    B(0.055, 0.055, 0.055, 0, 0.36, 0, 0xffffff, { r: [0.6, 0.8, 0], e: 1, a: 'pulse', par: 'core' }),
  ],

  // Harinak: adorable miniature glowing-antlered celestial fawn with starry flanks & bounding legs (24 parts)
  m_moon: [
    B(0.24, 0.20, 0.44, 0, 0.29, 0, 0x241a3e, { t: PAT.blotches, a: 'body', n: 'body' }),
    B(0.18, 0.09, 0.32, 0, -0.065, 0, 0x38285e, { par: 'body' }),
    // Bounding legs with glowing silver-moon hooves standing on y = 0 + starry flank flecks
    ...sym([
      B(0.06, 0.15, 0.06, -0.085, 0.21, 0.15, 0x201638, { o: [0, -0.075, 0], a: 'legA', n: 'fl' }),
      B(0.068, 0.065, 0.072, 0, 0, 0, 0xffecc0, { o: [0, -0.1775, 0.005], e: 0.65, par: 'fl' }),
      B(0.06, 0.15, 0.06, -0.085, 0.21, -0.15, 0x201638, { o: [0, -0.075, 0], a: 'legB', n: 'hl' }),
      B(0.068, 0.065, 0.072, 0, 0, 0, 0xffecc0, { o: [0, -0.1775, 0.005], e: 0.65, par: 'hl' }),
      B(0.024, 0.042, 0.042, -0.122, 0.025, -0.05, 0xfff2cc, { e: 0.95, par: 'body' }),
      B(0.024, 0.032, 0.032, -0.122, -0.02, 0.07, 0xd8c8ff, { e: 0.85, par: 'body' }),
    ]),
    // Arched neck, head, snout, ears, eyes, and glowing celestial antlers
    B(0.13, 0.14, 0.13, 0, 0.09, 0.20, 0x2c204a, { r: [0.35, 0, 0], par: 'body' }),
    B(0.19, 0.18, 0.19, 0, 0.16, 0.26, 0x2c204a, { a: 'head', n: 'head', par: 'body' }),
    B(0.11, 0.085, 0.095, 0, -0.03, 0.115, 0x3a2c5e, { par: 'head' }),
    B(0.042, 0.042, 0.042, 0, 0.21, 0.02, 0xfff6d8, { r: [0.6, 0.78, 0], e: 1, a: 'pulse', par: 'head' }),
    ...sym([
      B(0.052, 0.054, 0.03, -0.064, 0.025, 0.094, 0xfff2cc, { e: 1, par: 'head' }),
      B(0.048, 0.085, 0.038, -0.095, 0.095, -0.04, 0x42306c, { r: [0, 0, 0.55], par: 'head' }),
      B(0.038, 0.14, 0.038, -0.07, 0.14, 0, 0xfff0c4, { r: [-0.15, 0, 0.28], e: 0.95, t: PAT.crystal, par: 'head' }),
      B(0.03, 0.095, 0.03, -0.11, 0.20, 0.03, 0xfff6d8, { r: [0.25, 0, 0.65], e: 1, t: PAT.crystal, par: 'head' }),
    ]),
    // Luminous celestial tail
    B(0.075, 0.075, 0.20, 0, 0.04, -0.21, 0xfff0cc, { o: [0, 0.02, -0.10], e: 0.85, a: 'tail', n: 'mt', par: 'body' }),
    B(0.05, 0.05, 0.16, 0, 0.02, -0.20, 0xffffff, { o: [0, 0, -0.08], e: 0.95, a: 'tail2', par: 'mt' }),
  ],

  // Dīpik: miniature floating golden stone-lantern cairn with orbiting golden runes & blazing heart flame (21 parts)
  m_cairn: [
    B(0.28, 0.07, 0.28, 0, 0.18, 0, 0x4e5466, { t: PAT.masonry, a: 'bob', n: 'cairn' }),
    B(0.20, 0.06, 0.20, 0, -0.055, 0, 0x3e4454, { t: PAT.masonry, par: 'cairn' }),
    B(0.10, 0.06, 0.10, 0, -0.10, 0, 0xffd27a, { e: 0.9, par: 'cairn' }),
    ...ring(4, (cx, sz) => B(0.045, 0.22, 0.045, cx * 0.105, 0.14, sz * 0.105, 0x626a80, { t: PAT.masonry, par: 'cairn' })),
    // Stepped stone lantern roof & gilded finial spire
    B(0.32, 0.065, 0.32, 0, 0.26, 0, 0x6e768e, { t: PAT.plate, par: 'cairn' }),
    B(0.22, 0.06, 0.22, 0, 0.32, 0, 0x828aa2, { t: PAT.masonry, par: 'cairn' }),
    B(0.09, 0.12, 0.09, 0, 0.40, 0, 0xffd478, { r: [0, 0.785, 0], e: 0.95, t: PAT.crystal, par: 'cairn' }),
    // Blazing heart flame inside open stone chamber
    B(0.14, 0.16, 0.14, 0, 0.14, 0, 0xffc444, { r: [0, 0.785, 0], e: 1, t: PAT.ember, a: 'pulse', par: 'cairn' }),
    B(0.085, 0.11, 0.085, 0, 0.14, 0, 0xffffff, { e: 1, a: 'pulse', par: 'cairn' }),
    // Orbiting golden runes + upper golden sparks
    ...ring(4, (cx, sz) => B(0.08, 0.11, 0.03, 0, 0.32, 0, 0xffc852, { o: [cx * 0.31, 0, sz * 0.31], r: [0, Math.atan2(cx, sz), 0], e: 0.95, t: PAT.runes, a: 'orbitY' })),
    ...ring(4, (cx, sz, i) => B(0.045, 0.045, 0.045, 0, 0.36, 0, i % 2 ? 0xfff4c8 : 0xffd27a, { o: [(i % 2 ? 0.05 : -0.05), cx * 0.28, sz * 0.28], e: 1, a: 'orbitX' })),
  ],
};

// ============================================================================
// PART 3: OLDER ANIMALS / ELDERS (buildElderModel)
// ============================================================================
const WARD_PLATE = 0x9a9690;

const scaleParts = (base: Part[], k: number, f?: (p: Part) => Part): Part[] => base.map((q) => {
  const g: Part = {
    ...q,
    s: [q.s[0] * k, q.s[1] * k, q.s[2] * k],
    p: [q.p[0] * k, q.p[1] * k, q.p[2] * k],
    o: q.o ? [q.o[0] * k, q.o[1] * k, q.o[2] * k] : undefined,
  };
  return f ? f(g) : g;
});

/** Ensure a key anchor part on the cloned elder copy has a name so bespoke elder parts ride cleanly on its joint. */
function anchor(ps: Part[], pred: (q: Part) => boolean, fallback: string): { part: Part; name: string; c: [number, number, number]; s: [number, number, number] } | null {
  const part = ps.find(pred);
  if (!part) return null;
  if (!part.n) part.n = fallback;
  return { part, name: part.n, c: part.o ? [part.o[0], part.o[1], part.o[2]] : [0, 0, 0], s: part.s };
}

const findHead = (ps: Part[]) =>
  anchor(ps, (q) => q.n === 'head', 'e_head') ?? anchor(ps, (q) => q.a === 'head' && !q.o, 'e_head') ?? anchor(ps, (q) => q.a === 'head', 'e_head');

const findBody = (ps: Part[]) =>
  anchor(ps, (q) => q.n === 'body' || q.n === 'chest' || q.n === 'torso', 'e_body')
  ?? anchor(ps, (q) => q.a === 'body', 'e_body')
  ?? anchor(ps, (q) => !q.a && !q.par, 'e_body');

/** Compute world-space Y center of a part across any `par` chain (works for both flat and hierarchical base rigs). */
function worldY(ps: Part[], q: Part): number {
  let y = q.p[1] + (q.o?.[1] ?? 0), cur = q.par;
  while (cur) {
    const p = ps.find((x) => x.n === cur);
    if (!p) break;
    y += p.p[1];
    cur = p.par;
  }
  return y;
}

/** Mirror armA/foreA weapon parts onto armB/foreB cleanly for dual-wielding elders (works on flat or hierarchical rigs). */
function mirrorArmWeapon(ps: Part[], isWeapon: (q: Part) => boolean): Part[] {
  const byName = new Map<string, Part>();
  for (const q of ps) if (q.n) byName.set(q.n, q);
  const armB = ps.find((q) => q.a === 'armB');
  const foreB = ps.find((q) => q.a === 'foreB');
  const onArmA = (q: Part): boolean => {
    if (q.a === 'armA' || q.a === 'foreA') return true;
    let cur = q.par;
    while (cur) {
      const p = byName.get(cur);
      if (!p) break;
      if (p.a === 'armA' || p.a === 'foreA') return true;
      cur = p.par;
    }
    return false;
  };
  const out: Part[] = [];
  for (const q of ps) {
    if (!onArmA(q) || !isWeapon(q)) continue;
    let par = q.par;
    if (par) {
      const p = byName.get(par);
      if (p?.a === 'foreA' && foreB) { if (!foreB.n) foreB.n = 'e_foreB'; par = foreB.n; }
      else if (p?.a === 'armA' && armB) { if (!armB.n) armB.n = 'e_armB'; par = armB.n; }
      else if (byName.has(par + "'")) par = par + "'";
    }
    out.push({
      ...q,
      n: undefined,
      par,
      p: [-q.p[0], q.p[1], q.p[2]],
      o: q.o ? [-q.o[0], q.o[1], q.o[2]] : undefined,
      r: q.r ? [q.r[0], -q.r[1], -q.r[2]] : undefined,
      a: q.a === 'armA' ? 'armB' : q.a === 'foreA' ? 'foreB' : q.a,
    });
  }
  return out;
}

/** Build an older animal's (elder's) bespoke model from its base creature's parts and scale `k`. */
export function buildElderModel(key: string, base: Part[], k: number): Part[] {
  // 1. Mahatam (elder_shade): deepened midnight-void palette, towering shadow-horn mantle behind head, elongated shadow tendrils, FACELESS
  if (key === 'elder_shade') {
    const ps = scaleParts(base, k, (q) => ({ ...q, c: mixCol(dark(q.c, 0.5), 0x100c22, 0.35), t: q.t ?? PAT.streaks }));
    const hd = findHead(ps), bd = findBody(ps);
    const extra: Part[] = [];
    if (bd) {
      const [cx, cy, cz] = bd.c, [sx, sy, sz] = bd.s;
      // Jagged shadow-mantle collar & dorsal spine behind shoulders
      extra.push(
        B(sx * 1.38, sy * 0.28, sz * 1.1, cx, cy + sy * 0.42, cz - sz * 0.22, 0x161028, { t: PAT.streaks, par: bd.name }),
        B(sx * 0.30, sy * 0.70, sz * 0.35, cx, cy + sy * 0.62, cz - sz * 0.60, 0x1c1434, { r: [-0.25, 0, 0], t: PAT.streaks, par: bd.name }),
      );
      // Towering curved void-horn mantle sweeping upward & outward behind the head (strictly behind z < 0)
      for (const s of [-1, 1]) {
        extra.push(
          B(0.16 * k, 0.65 * k, 0.16 * k, cx + s * sx * 0.56, cy + sy * 0.55, cz - sz * 0.52, 0x1a1230, { r: [-0.28, 0, -s * 0.32], t: PAT.streaks, par: bd.name }),
          B(0.12 * k, 0.58 * k, 0.12 * k, cx + s * sx * 0.78, cy + sy * 0.98, cz - sz * 0.72, 0x261a44, { r: [-0.15, 0, -s * 0.12], t: PAT.streaks, par: bd.name }),
          B(0.08 * k, 0.38 * k, 0.08 * k, cx + s * sx * 0.84, cy + sy * 1.36, cz - sz * 0.76, 0x482c78, { r: [0.12, 0, s * 0.18], e: 0.35, t: PAT.crystal, par: bd.name }),
          B(0.11 * k, 0.42 * k, 0.11 * k, cx + s * sx * 0.38, cy + sy * 0.82, cz - sz * 0.64, 0x22183c, { r: [-0.35, 0, -s * 0.22], par: bd.name }),
        );
      }
      // Ragged elongated drifting shadow tendrils hanging from shoulders, ribs, and back hem (clamped above floor)
      const byW = worldY(ps, bd.part);
      for (let i = 0; i < 6; i++) {
        const tx = ((i - 2.5) / 2.5) * sx * 0.62;
        const tz = cz - sz * (0.45 + (i % 2) * 0.2);
        const dy = i % 2 ? sy * 0.30 : -sy * 0.12;
        const maxLen = Math.max(0.28 * k, byW + dy - 0.10 * k);
        const len = Math.min((0.72 + (i % 3) * 0.22) * k, maxLen);
        extra.push(B(0.09 * k, len, 0.06 * k, cx + tx, cy + dy, tz, i % 2 ? 0x161028 : 0x241840, { o: [0, -len * 0.5, 0], t: PAT.streaks, a: 'tendril', ap: i * 1.05, par: bd.name }));
      }
    }
    if (hd) {
      const [cx, cy, cz] = hd.c, [sx, sy, sz] = hd.s;
      // Rear void-crest horns strictly behind cranium (never front of head!)
      for (const s of [-1, 1]) {
        extra.push(B(0.09 * k, 0.34 * k, 0.10 * k, cx + s * sx * 0.42, cy + sy * 0.48, cz - sz * 0.45, 0x22183a, { r: [-0.45, 0, -s * 0.35], par: hd.name }));
      }
    }
    return [...ps, ...extra];
  }

  // 2. Mahakaddam (elder_lurker): ancient peat-moss palette, gnarled sunken driftwood spikes, glowing bog-pearls on shoulders/back, hanging kelp vines, FACELESS
  if (key === 'elder_lurker') {
    const ps = scaleParts(base, k, (q) => ({ ...q, c: mixCol(dark(q.c, 0.62), 0x263218, 0.42), t: q.t ?? PAT.blotches }));
    const bd = findBody(ps), hd = findHead(ps);
    const extra: Part[] = [];
    if (bd) {
      const [cx, cy, cz] = bd.c, [sx, sy, sz] = bd.s;
      // Broad ancient peat-moss hump across back and shoulders
      extra.push(
        B(sx * 1.18, sy * 0.36, sz * 1.15, cx, cy + sy * 0.40, cz - sz * 0.18, 0x2a381c, { t: PAT.blotches, par: bd.name }),
        B(sx * 0.85, sy * 0.26, sz * 0.72, cx, cy + sy * 0.58, cz - sz * 0.34, 0x364a22, { t: PAT.blotches, par: bd.name }),
      );
      // Gnarled sunken driftwood spikes erupting from shoulders and hunched upper back
      for (const s of [-1, 1]) {
        extra.push(
          B(0.14 * k, 0.52 * k, 0.14 * k, cx + s * sx * 0.56, cy + sy * 0.52, cz - sz * 0.10, 0x4a3624, { r: [-0.22, 0, -s * 0.48], t: PAT.streaks, par: bd.name }),
          B(0.10 * k, 0.38 * k, 0.10 * k, cx + s * sx * 0.38, cy + sy * 0.62, cz - sz * 0.45, 0x5c442e, { r: [-0.45, 0, -s * 0.25], t: PAT.streaks, par: bd.name }),
        );
      }
      extra.push(B(0.13 * k, 0.48 * k, 0.13 * k, cx, cy + sy * 0.66, cz - sz * 0.52, 0x423020, { r: [-0.52, 0, 0.08], t: PAT.streaks, par: bd.name }));
      // Glowing bog-pearls embedded in mossy peat sockets along broad shoulders and back
      for (const [px, py, pz] of [[-0.44, 0.46, 0.05], [0.44, 0.46, 0.05], [-0.24, 0.56, -0.42], [0.24, 0.56, -0.42], [0, 0.34, -0.58]]) {
        extra.push(
          B(0.15 * k, 0.15 * k, 0.15 * k, cx + px * sx, cy + py * sy, cz + pz * sz, 0x243018, { par: bd.name }),
          B(0.11 * k, 0.11 * k, 0.11 * k, cx + px * sx, cy + (py + 0.05) * sy, cz + (pz + (pz < 0 ? -0.06 : 0.06)) * sz, 0x8ef8b0, { e: 0.85, t: PAT.crystal, a: 'pulse', ap: px * 4, par: bd.name }),
        );
      }
      // Hanging swamp kelp vines (tendril, clamped above floor)
      const byW = worldY(ps, bd.part);
      for (let i = 0; i < 6; i++) {
        const kx = ((i - 2.5) / 2.5) * sx * 0.68;
        const dy = i % 2 ? sy * 0.34 : -sy * 0.08;
        const maxLen = Math.max(0.24 * k, byW + dy - 0.10 * k);
        const len = Math.min((0.58 + (i % 3) * 0.16) * k, maxLen);
        extra.push(B(0.08 * k, len, 0.045 * k, cx + kx, cy + dy, cz - sz * (0.35 + (i % 2) * 0.25), i % 2 ? 0x2f4e22 : 0x3f662b, { o: [0, -len * 0.5, 0], t: PAT.streaks, a: 'tendril', ap: i * 0.95, par: bd.name }));
      }
    }
    if (hd) {
      // Sunken peat-moss cap atop head (strictly on top/rear, never front!)
      const [cx, cy, cz] = hd.c, [sx, sy, sz] = hd.s;
      extra.push(B(sx * 1.12, sy * 0.24, sz * 1.05, cx, cy + sy * 0.52, cz - sz * 0.08, 0x364a22, { t: PAT.blotches, par: hd.name }));
    }
    return [...ps, ...extra];
  }

  // 3. Store Silahādak (elder_gnawer): weathered wardstone armor plates (0x9a9690, PAT.plate), jagged crystal-veined dorsal ridge spikes, reinforced mandibles
  if (key === 'elder_gnawer') {
    const ps = scaleParts(base, k, (q) => (q.c === 0x7a6e62 || (q.t === PAT.plate && !q.e) ? { ...q, c: WARD_PLATE, t: PAT.plate } : q));
    const bd = findBody(ps), hd = findHead(ps);
    const extra: Part[] = [];
    if (bd) {
      const [cx, cy, cz] = bd.c, [sx, sy, sz] = bd.s;
      // Heavy dressed-stone flank shields & reinforced wardstone carapace trim
      for (const s of [-1, 1]) {
        extra.push(
          B(0.12 * k, sy * 0.72, sz * 0.78, cx + s * (sx * 0.52), cy + sy * 0.08, cz, WARD_PLATE, { r: [0, 0, -s * 0.18], t: PAT.plate, par: bd.name }),
          B(0.08 * k, sy * 0.45, sz * 0.52, cx + s * (sx * 0.58), cy + sy * 0.14, cz + sz * 0.05, 0x84807a, { r: [0, 0, -s * 0.22], t: PAT.masonry, par: bd.name }),
        );
      }
      // Ancient jagged crystal-veined dorsal ridge spikes marching along the spine
      for (let i = 0; i < 5; i++) {
        const dz = (0.38 - i * 0.19) * sz;
        const h = (0.24 + (i === 1 || i === 2 ? 0.10 : 0)) * k;
        extra.push(
          B(0.14 * k, h, 0.16 * k, cx, cy + sy * 0.62 + h * 0.35, cz + dz, WARD_PLATE, { r: [-0.28, 0, 0], t: PAT.veins, par: bd.name }),
          B(0.07 * k, h * 0.78, 0.07 * k, cx, cy + sy * 0.66 + h * 0.45, cz + dz - 0.02 * k, 0xd8a84a, { r: [-0.28, 0, 0], e: 0.45, t: PAT.crystal, par: bd.name }),
        );
      }
    }
    if (hd) {
      const [cx, cy, cz] = hd.c, [sx, sy, sz] = hd.s;
      // Reinforced wardstone brow crest & heavy serrated pincer mandibles
      extra.push(B(sx * 1.12, sy * 0.28, sz * 0.88, cx, cy + sy * 0.48, cz + sz * 0.05, WARD_PLATE, { r: [0.15, 0, 0], t: PAT.plate, par: hd.name }));
      for (const s of [-1, 1]) {
        extra.push(
          B(0.11 * k, 0.11 * k, 0.34 * k, cx + s * sx * 0.46, cy - sy * 0.24, cz + sz * 0.48, WARD_PLATE, { o: [-s * 0.04 * k, 0, 0.16 * k], r: [0.08, -s * 0.28, 0], t: PAT.plate, a: s < 0 ? 'mandA' : 'mandB', par: hd.name }),
          B(0.07 * k, 0.08 * k, 0.18 * k, cx + s * sx * 0.36, cy - sy * 0.22, cz + sz * 0.76, 0xbcb6ac, { o: [-s * 0.05 * k, 0, 0.08 * k], r: [0.08, -s * 0.58, 0], t: PAT.plate, a: s < 0 ? 'mandA' : 'mandB', par: hd.name }),
        );
      }
    }
    return [...ps, ...extra];
  }

  // 4. Vault Asikavak (elder_knight): mirrors armA crystal-fungal greatsword onto armB (dual-wielding!), towering royal purple fungal crown, glowing spore-sac pauldrons, FACELESS
  if (key === 'elder_knight') {
    const ps = scaleParts(base, k);
    const guardCol = dark(0x8af0d8, 0.5);
    const mirroredSword = mirrorArmWeapon(ps, (q) => q.c === 0x8af0d8 || q.c === guardCol || (q.o !== undefined && q.o[2] > 0.15 * k) || q.p[2] > 0.15 * k);
    const hd = findHead(ps), bd = findBody(ps);
    const extra: Part[] = [...mirroredSword];
    // Luminous crystal edge sheen on both greatsword blades
    for (const q of [...ps, ...mirroredSword]) {
      if (q.c === 0x8af0d8) {
        q.t = PAT.crystal;
        q.e = Math.max(q.e ?? 0, 0.55);
      }
    }
    if (hd) {
      const [cx, cy, cz] = hd.c, [sx, sy, sz] = hd.s;
      // Towering layered royal purple fungal crown strictly atop cranium (never front of head!)
      extra.push(
        B(sx * 1.65, sy * 0.24, sz * 1.65, cx, cy + sy * 0.62, cz - sz * 0.04, 0x5c2e8c, { t: PAT.blotches, e: 0.25, par: hd.name }),
        B(sx * 1.45, sy * 0.10, sz * 1.45, cx, cy + sy * 0.49, cz - sz * 0.04, 0x6ef0d2, { e: 0.8, par: hd.name }),
        B(sx * 1.28, sy * 0.26, sz * 1.28, cx, cy + sy * 0.88, cz - sz * 0.05, 0x7a42b4, { t: PAT.blotches, e: 0.35, par: hd.name }),
        B(sx * 0.82, sy * 0.26, sz * 0.82, cx, cy + sy * 1.14, cz - sz * 0.06, 0x9458d0, { t: PAT.blotches, e: 0.4, par: hd.name }),
        B(sx * 0.40, sy * 0.28, sz * 0.40, cx, cy + sy * 1.38, cz - sz * 0.06, 0x68f4d4, { e: 0.85, t: PAT.crystal, par: hd.name }),
      );
      for (const s of [-1, 1]) {
        extra.push(B(0.11 * k, 0.24 * k, 0.11 * k, cx + s * sx * 0.62, cy + sy * 0.84, cz - sz * 0.18, 0x68f4d4, { r: [-0.15, 0, -s * 0.35], e: 0.8, t: PAT.crystal, par: hd.name }));
      }
    }
    if (bd) {
      const [cx, cy, cz] = bd.c, [sx, sy, sz] = bd.s;
      // Regal spore-sac pauldrons & dorsal fungal mantle
      for (const s of [-1, 1]) {
        extra.push(
          B(0.32 * k, 0.22 * k, 0.34 * k, cx + s * sx * 0.66, cy + sy * 0.44, cz, 0x663698, { r: [0, 0, -s * 0.22], t: PAT.blotches, par: bd.name }),
          B(0.14 * k, 0.14 * k, 0.14 * k, cx + s * sx * 0.72, cy + sy * 0.56, cz + 0.06 * k, 0x68f4d4, { e: 0.9, t: PAT.crystal, a: 'pulse', ap: s * 1.5, par: bd.name }),
          B(0.11 * k, 0.11 * k, 0.11 * k, cx + s * sx * 0.64, cy + sy * 0.54, cz - 0.10 * k, 0x8af8e0, { e: 0.85, a: 'pulse', ap: s * 2.5, par: bd.name }),
        );
      }
      extra.push(B(sx * 0.72, sy * 0.30, sz * 0.42, cx, cy + sy * 0.32, cz - sz * 0.62, 0x5c2e8c, { t: PAT.blotches, par: bd.name }));
    }
    return [...ps, ...extra];
  }

  // 5. Mahavak (elder_stalker): ancient frost-white alpha dire-wolf, jagged glowing glacial ice-crystal mane & back spikes (PAT.crystal, e: 0.7), scarred frost snout
  if (key === 'elder_stalker') {
    const ps = scaleParts(base, k, (q) => (q.e ? q : { ...q, c: mixCol(q.c, 0xe8f4ff, 0.28), t: q.t ?? PAT.streaks }));
    const bd = findBody(ps), hd = findHead(ps);
    const extra: Part[] = [];
    if (bd) {
      const [cx, cy, cz] = bd.c, [sx, sy, sz] = bd.s;
      // Frosted alpha shoulder ruff + jagged glowing glacial ice-crystal mane
      extra.push(B(sx * 1.24, sy * 1.08, sz * 0.38, cx, cy + sy * 0.08, cz + sz * 0.30, 0xe2f0fa, { t: PAT.streaks, par: bd.name }));
      for (const s of [-1, 1]) {
        extra.push(
          B(0.10 * k, 0.36 * k, 0.12 * k, cx + s * sx * 0.54, cy + sy * 0.48, cz + sz * 0.34, 0x8ee2ff, { r: [-0.35, 0, -s * 0.55], e: 0.7, t: PAT.crystal, par: bd.name }),
          B(0.09 * k, 0.32 * k, 0.10 * k, cx + s * sx * 0.58, cy + sy * 0.22, cz + sz * 0.22, 0xbef2ff, { r: [-0.45, 0, -s * 0.85], e: 0.7, t: PAT.crystal, par: bd.name }),
          B(0.08 * k, 0.28 * k, 0.09 * k, cx + s * sx * 0.34, cy + sy * 0.58, cz + sz * 0.20, 0x76d6ff, { r: [-0.38, 0, -s * 0.26], e: 0.7, t: PAT.crystal, par: bd.name }),
        );
      }
      // Serrated glowing glacial back spikes marching down the spine
      for (let i = 0; i < 5; i++) {
        const h = (0.34 - i * 0.04) * k;
        const dz = (0.28 - i * 0.18) * sz;
        extra.push(B(0.085 * k, h, 0.12 * k, cx, cy + sy * 0.52 + h * 0.35, cz + dz, i % 2 ? 0xbef2ff : 0x7ed8ff, { r: [-0.42, 0, 0], e: 0.7, t: PAT.crystal, par: bd.name }));
      }
    }
    if (hd) {
      const [cx, cy, cz] = hd.c, [sx, sy, sz] = hd.s;
      // Scarred frost snout, glacial alpha fangs, and fierce ice-brow crests
      extra.push(
        B(sx * 0.64, sy * 0.38, sz * 0.42, cx, cy - sy * 0.16, cz + sz * 0.64, 0xd0e4f4, { t: PAT.streaks, par: hd.name }),
        B(sx * 0.44, 0.045 * k, 0.05 * k, cx + sx * 0.06, cy + sy * 0.02, cz + sz * 0.68, 0x5c7088, { r: [0, 0, 0.38], par: hd.name }),
      );
      for (const s of [-1, 1]) {
        extra.push(
          B(0.05 * k, 0.14 * k, 0.05 * k, cx + s * sx * 0.22, cy - sy * 0.36, cz + sz * 0.74, 0xeefaff, { r: [0.15, 0, 0], e: 0.6, t: PAT.crystal, par: hd.name }),
          B(0.11 * k, 0.05 * k, 0.08 * k, cx + s * sx * 0.26, cy + sy * 0.30, cz + sz * 0.46, 0x7ce0ff, { r: [0, 0, s * 0.22], e: 0.7, t: PAT.crystal, par: hd.name }),
        );
      }
    }
    return [...ps, ...extra];
  }

  // 6. Mahakantak (elder_thorn): towering bramble-lord with crown of 3 crimson rose buds, mossy bark shoulder crests, thorny vine tendrils, FACELESS
  if (key === 'elder_thorn') {
    const ps = scaleParts(base, k, (q) => (q.c === 0xe2452f ? q : { ...q, c: mixCol(q.c, 0x2c4e1e, 0.22), t: q.t ?? PAT.streaks }));
    const hd = findHead(ps), bd = findBody(ps);
    const extra: Part[] = [];
    if (hd) {
      const [cx, cy, cz] = hd.c, [sx, sy, sz] = hd.s;
      // Majestic crown of 3 sculpted crimson rose buds atop the head
      for (const [rx, ry, tilt] of [[-0.56, 0.60, 0.30], [0, 0.76, 0], [0.56, 0.60, -0.30]]) {
        const bx = cx + rx * sx, by = cy + ry * sy, bz = cz - sz * 0.04;
        extra.push(
          B(0.16 * k, 0.14 * k, 0.16 * k, bx, by - 0.08 * k, bz, 0x326422, { r: [0, 0, tilt], t: PAT.blotches, par: hd.name }),
          B(0.20 * k, 0.22 * k, 0.20 * k, bx, by + 0.06 * k, bz, 0xc62824, { r: [0, 0.4, tilt], t: PAT.plumes, par: hd.name }),
          B(0.12 * k, 0.18 * k, 0.12 * k, bx, by + 0.16 * k, bz, 0xf24a38, { r: [0, 0.78, tilt], e: 0.3, t: PAT.plumes, par: hd.name }),
        );
      }
    }
    if (bd) {
      const [cx, cy, cz] = bd.c, [sx, sy, sz] = bd.s;
      // Hulking gnarled mossy bark shoulder crests with protruding bramble thorns
      for (const s of [-1, 1]) {
        extra.push(
          B(0.24 * k, 0.22 * k, 0.28 * k, cx + s * sx * 0.62, cy + sy * 0.42, cz, 0x563a22, { r: [0, 0, -s * 0.22], t: PAT.streaks, par: bd.name }),
          B(0.26 * k, 0.08 * k, 0.30 * k, cx + s * sx * 0.64, cy + sy * 0.54, cz, 0x44822e, { r: [0, 0, -s * 0.22], t: PAT.blotches, par: bd.name }),
          B(0.06 * k, 0.22 * k, 0.06 * k, cx + s * sx * 0.76, cy + sy * 0.62, cz - 0.04 * k, 0x7e4c2a, { r: [-0.2, 0, -s * 0.52], par: bd.name }),
        );
      }
      // Thorny vine tendrils cascading from shoulders, back, and waist (clamped above floor)
      const byW = worldY(ps, bd.part);
      for (let i = 0; i < 6; i++) {
        const vx = ((i - 2.5) / 2.5) * sx * 0.66;
        const dy = i % 2 ? sy * 0.30 : -sy * 0.08;
        const maxLen = Math.max(0.20 * k, byW + dy - 0.08 * k);
        const len = Math.min((0.42 + (i % 3) * 0.12) * k, maxLen);
        extra.push(B(0.055 * k, len, 0.055 * k, cx + vx, cy + dy, cz - sz * (0.42 + (i % 2) * 0.18), i % 2 ? 0x2e5e20 : 0x467a2e, { o: [0, -len * 0.5, 0], t: PAT.streaks, a: 'tendril', ap: i * 1.1, par: bd.name }));
      }
    }
    return [...ps, ...extra];
  }

  // 7. Mahajat (elder_bat): huge nocturnal alpha bat with crimson-veined ragged wing crests, jagged dorsal spikes, fierce glowing golden eyes
  if (key === 'elder_bat') {
    const ps = scaleParts(base, k, (q) => (q.e ? { ...q, c: 0xffd84a, e: 1 } : { ...q, c: dark(q.c, 0.72), t: q.t ?? PAT.streaks }));
    const bd = findBody(ps);
    const wA = anchor(ps, (q) => q.a === 'wingA2', 'e_wA') ?? anchor(ps, (q) => q.a === 'wingA', 'e_wA');
    const wB = anchor(ps, (q) => q.a === 'wingB2', 'e_wB') ?? anchor(ps, (q) => q.a === 'wingB', 'e_wB');
    const extra: Part[] = [];
    if (bd) {
      const [cx, cy, cz] = bd.c, [sx, sy, sz] = bd.s;
      // Jagged dorsal spine spikes + fierce tufted alpha bat ears + scowling brows over glowing golden eyes
      for (let i = 0; i < 4; i++) {
        const h = (0.14 - i * 0.02) * k;
        extra.push(B(0.055 * k, h, 0.09 * k, cx, cy + sy * 0.56 + h * 0.3, cz + (0.28 - i * 0.22) * sz, i % 2 ? 0x281e2c : 0x9c2234, { r: [-0.38, 0, 0], e: i % 2 ? 0 : 0.35, par: bd.name }));
      }
      for (const s of [-1, 1]) {
        extra.push(
          B(0.07 * k, 0.22 * k, 0.06 * k, cx + s * sx * 0.36, cy + sy * 0.52, cz + sz * 0.24, 0x2a1e30, { r: [-0.2, 0, -s * 0.38], par: bd.name }),
          B(0.04 * k, 0.14 * k, 0.04 * k, cx + s * sx * 0.36, cy + sy * 0.50, cz + sz * 0.27, 0x862034, { r: [-0.2, 0, -s * 0.38], par: bd.name }),
          B(0.10 * k, 0.04 * k, 0.05 * k, cx + s * sx * 0.22, cy + sy * 0.28, cz + sz * 0.54, 0x1c1420, { r: [0, 0, s * 0.28], par: bd.name }),
          B(0.065 * k, 0.065 * k, 0.03 * k, cx + s * sx * 0.22, cy + sy * 0.16, cz + sz * 0.52, 0xffd84a, { e: 1, par: bd.name }),
        );
      }
    }
    // Crimson-veined ragged wing crests & curved wing-thumb talons on both wings
    for (const [w, s] of [[wA, -1], [wB, 1]] as const) {
      if (!w) continue;
      const [wx, wy, wz] = w.c, [wsx, , wsz] = w.s;
      const tipX = wx + s * wsx * 0.52;
      extra.push(
        B(wsx * 0.92, 0.035 * k, 0.055 * k, wx, wy + 0.02 * k, wz + wsz * 0.36, 0xb82438, { e: 0.45, t: PAT.veins, par: w.name }),
        B(wsx * 0.72, 0.03 * k, 0.045 * k, wx + s * wsx * 0.10, wy + 0.015 * k, wz - wsz * 0.08, 0x9c2032, { r: [0, s * 0.24, 0], e: 0.4, par: w.name }),
        B(wsx * 0.34, 0.03 * k, wsz * 0.48, tipX + s * wsx * 0.14, wy, wz - wsz * 0.18, 0x3e1e2c, { r: [0, s * 0.22, 0], t: PAT.streaks, par: w.name }),
        B(wsx * 0.26, 0.03 * k, wsz * 0.42, wx + s * wsx * 0.12, wy, wz - wsz * 0.62, 0x361a28, { t: PAT.streaks, par: w.name }),
        B(0.05 * k, 0.05 * k, 0.16 * k, wx + s * wsx * 0.38, wy + 0.03 * k, wz + wsz * 0.52, 0xd8ccb8, { r: [-0.25, -s * 0.2, 0], par: w.name }),
      );
    }
    return [...ps, ...extra];
  }

  // 8. Rim Vihanga (elder_ray): enormous tempest sky-manta with golden lightning-charged wingtip arcs (e: 0.9) and double trailing storm streamers
  if (key === 'elder_ray') {
    const ps = scaleParts(base, k, (q) => (q.e ? q : { ...q, c: mixCol(q.c, 0x263478, 0.22), t: q.t ?? PAT.plumes }));
    const bd = findBody(ps);
    const wA = anchor(ps, (q) => q.a === 'wingA2', 'e_wA') ?? anchor(ps, (q) => q.a === 'wingA', 'e_wA');
    const wB = anchor(ps, (q) => q.a === 'wingB2', 'e_wB') ?? anchor(ps, (q) => q.a === 'wingB', 'e_wB');
    const extra: Part[] = [];
    if (bd) {
      const [cx, cy, cz] = bd.c, [sx, sy, sz] = bd.s;
      // Tempest dorsal fin crest & charged storm spine
      extra.push(
        B(0.08 * k, 0.24 * k, sz * 0.82, cx, cy + sy * 0.58, cz - sz * 0.05, 0x3a52a8, { t: PAT.plumes, par: bd.name }),
        B(0.05 * k, 0.10 * k, sz * 0.92, cx, cy + sy * 0.72, cz - sz * 0.05, 0xffe878, { e: 0.9, t: PAT.crystal, par: bd.name }),
      );
      // Double trailing luminous storm streamers (tail -> tail2)
      for (const s of [-1, 1]) {
        const tn = s < 0 ? 'ray_sA' : 'ray_sB';
        extra.push(
          B(0.065 * k, 0.04 * k, 0.85 * k, cx + s * sx * 0.36, cy, cz - sz * 0.52, 0x8ab2ff, { o: [0, 0, -0.42 * k], e: 0.75, a: 'tail', ap: s * 0.7, n: tn, par: bd.name }),
          B(0.045 * k, 0.03 * k, 0.78 * k, 0, 0, -0.85 * k, 0xffe880, { o: [0, 0, -0.39 * k], e: 0.9, a: 'tail2', ap: s * 0.7, par: tn }),
        );
      }
    }
    // Golden lightning-charged wingtip arcs (e: 0.9) & storm-vein ribs on both wings
    for (const [w, s] of [[wA, -1], [wB, 1]] as const) {
      if (!w) continue;
      const [wx, wy, wz] = w.c, [wsx, , wsz] = w.s;
      const tipX = wx + s * wsx * 0.52;
      extra.push(
        B(wsx * 0.88, 0.035 * k, 0.06 * k, wx, wy + 0.025 * k, wz + wsz * 0.34, 0xaec8ff, { e: 0.65, par: w.name }),
        B(wsx * 0.38, 0.04 * k, 0.07 * k, tipX + s * wsx * 0.14, wy + 0.02 * k, wz + wsz * 0.22, 0xffe878, { r: [0, s * 0.35, -s * 0.15], e: 0.9, t: PAT.crystal, par: w.name }),
        B(wsx * 0.34, 0.04 * k, 0.06 * k, tipX + s * wsx * 0.34, wy + 0.05 * k, wz - wsz * 0.04, 0xfff6c0, { r: [0, -s * 0.38, s * 0.18], e: 0.9, t: PAT.crystal, a: 'pulse', ap: s, par: w.name }),
        B(wsx * 0.28, 0.035 * k, 0.06 * k, tipX + s * wsx * 0.16, wy - 0.01 * k, wz - wsz * 0.32, 0xffe066, { r: [0, s * 0.45, 0], e: 0.9, t: PAT.crystal, par: w.name }),
      );
    }
    return [...ps, ...extra];
  }

  // 9. Spire Sakal (elder_shard): towering prismatic spire-golem with orbiting crown of amethyst/prism shards (a: 'halo', PAT.crystal, e: 0.8) & glowing crystalline dorsal spires, FACELESS
  if (key === 'elder_shard') {
    const ps = scaleParts(base, k, (q) => ({ ...q, t: q.t ?? PAT.crystal, e: Math.max(q.e ?? 0, 0.32) }));
    const bd = findBody(ps), hd = findHead(ps);
    const extra: Part[] = [];
    const haloY = hd ? worldY(ps, hd.part) + hd.s[1] * 0.35 : 1.55 * k;
    // Orbiting crown of 6 floating amethyst & prism crystal shards (a: 'halo', PAT.crystal, e: 0.8)
    const shardCols = [0xc468f2, 0xf498f0, 0xf6f0ff, 0xa858e6, 0xf8b4ff, 0xdc94ff];
    for (let i = 0; i < 6; i++) {
      extra.push(
        B(0.14 * k, (0.42 + (i % 2) * 0.14) * k, 0.14 * k, 0, haloY, 0, shardCols[i], {
          o: [0.76 * k, (i % 2 ? 0.10 : -0.06) * k, 0],
          r: [0.22, 0.785, 0.18],
          e: 0.8,
          t: PAT.crystal,
          a: 'halo',
          ap: i * 1.0472,
        }),
      );
    }
    if (bd) {
      const [cx, cy, cz] = bd.c, [sx, sy, sz] = bd.s;
      // Glowing crystalline dorsal spires erupting from upper back & shoulders
      extra.push(
        B(0.20 * k, 0.92 * k, 0.20 * k, cx, cy + sy * 0.56, cz - sz * 0.62, 0xd888f8, { r: [-0.28, 0.785, 0], e: 0.8, t: PAT.crystal, par: bd.name }),
      );
      for (const s of [-1, 1]) {
        extra.push(
          B(0.18 * k, 0.78 * k, 0.18 * k, cx + s * sx * 0.44, cy + sy * 0.52, cz - sz * 0.48, 0xf6b8ff, { r: [-0.22, 0.785, -s * 0.34], e: 0.78, t: PAT.crystal, par: bd.name }),
          B(0.14 * k, 0.56 * k, 0.14 * k, cx + s * sx * 0.68, cy + sy * 0.34, cz - sz * 0.20, 0x9e58dc, { r: [-0.15, 0.785, -s * 0.58], e: 0.75, t: PAT.crystal, par: bd.name }),
          B(0.16 * k, 0.28 * k, 0.18 * k, cx + s * sx * 0.54, cy + sy * 0.40, cz + sz * 0.08, 0xe8d8ff, { r: [0, 0, -s * 0.24], e: 0.55, t: PAT.crystal, par: bd.name }),
        );
      }
    }
    if (hd) {
      // Faceted crystalline crown peak atop head (strictly on top, never front!)
      const [cx, cy, cz] = hd.c, [sx, sy, sz] = hd.s;
      extra.push(B(sx * 0.52, sy * 0.62, sz * 0.52, cx, cy + sy * 0.72, cz - sz * 0.06, 0xf6c8ff, { r: [0, 0.785, 0], e: 0.8, t: PAT.crystal, par: hd.name }));
    }
    return [...ps, ...extra];
  }

  return scaleParts(base, k);
}
