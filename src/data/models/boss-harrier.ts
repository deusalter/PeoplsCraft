import { B, PAT, type Part, dark, mixCol, ring, sym } from './shared';

// Vāyuha (Desert Harrier Sovereign): ancient razor-sleek 4-winged desert kite-wyvern forged of
// sun-bleached sandstone scales, hammered desert bronze, volcanic obsidian talons, and blazing
// amber thermal wind-turbines. Centered around y = 2.4, facing +Z.
const SAND_LIGHT = 0xe8d4ad;
const SAND_MID = 0xcba874;
const SAND_DARK = 0x9c7848;
const SAND_PALE = mixCol(SAND_LIGHT, 0xfff6e0, 0.35);
const BRONZE_HI = 0xd89b44;
const BRONZE_MID = 0xa66b28;
const BRONZE_DK = dark(BRONZE_MID, 0.62);
const OBSIDIAN = 0x1e1a22;
const OBS_EDGE = 0x3a3144;
const EMBER_CORE = 0xfff0a0;
const EMBER_HOT = 0xff9a24;
const EMBER_DEEP = 0xe04f10;

export const harrier: Part[] = [
  // ---- Sleek Swept Wyvern Torso (root 'body' at y = 2.4, armored breastplate & amber chest furnace) ----
  B(1.16, 0.92, 2.3, 0, 2.4, 0, SAND_MID, { t: PAT.scales, a: 'breath', n: 'body' }),
  // Hammered bronze pectoral prow, ventral keel plate, dorsal armor deck, & tapered rear pelvis
  B(1.0, 0.72, 0.88, 0, 0, 0, BRONZE_MID, { o: [0, -0.1, 0.92], r: [-0.2, 0, 0], t: PAT.plate, a: 'breath', par: 'body' }),
  B(0.76, 0.34, 1.72, 0, 0, 0, BRONZE_DK, { o: [0, -0.46, 0.14], r: [0.06, 0, 0], t: PAT.plate, a: 'breath', par: 'body' }),
  B(1.06, 0.24, 1.98, 0, 0, 0, BRONZE_MID, { o: [0, 0.48, 0.04], r: [-0.04, 0, 0], t: PAT.plate, par: 'body' }),
  B(0.78, 0.56, 0.92, 0, 0, 0, SAND_DARK, { o: [0, 0.08, -1.22], r: [0.08, 0, 0], t: PAT.scales, par: 'body' }),
  // Blazing amber thermal-updraft chest furnace & bronze louver collar
  B(0.58, 0.44, 0.36, 0, 0, 0, EMBER_DEEP, { o: [0, -0.22, 1.24], r: [-0.26, 0, 0], t: PAT.ember, e: 1.3, a: 'breath', par: 'body' }),
  B(0.36, 0.22, 0.22, 0, 0, 0, EMBER_CORE, { o: [0, -0.24, 1.38], r: [-0.26, 0, 0], t: PAT.ember, e: 1.35, a: 'pulse', par: 'body' }),
  B(0.76, 0.14, 0.42, 0, 0, 0, BRONZE_HI, { o: [0, -0.46, 1.12], r: [-0.34, 0, 0], t: PAT.plate, par: 'body' }),
  // Dorsal volcanic obsidian ridge spines swept sharply backward
  B(0.14, 0.58, 0.24, 0, 0, 0, OBSIDIAN, { o: [0, 0.68, 0.72], r: [-0.54, 0, 0], t: PAT.crystal, par: 'body' }),
  B(0.16, 0.72, 0.28, 0, 0, 0, OBSIDIAN, { o: [0, 0.74, 0.1], r: [-0.6, 0, 0], t: PAT.crystal, par: 'body' }),
  B(0.14, 0.62, 0.24, 0, 0, 0, OBSIDIAN, { o: [0, 0.66, -0.52], r: [-0.66, 0, 0], t: PAT.crystal, par: 'body' }),
  B(0.12, 0.46, 0.2, 0, 0, 0, OBS_EDGE, { o: [0, 0.52, -1.08], r: [-0.72, 0, 0], t: PAT.crystal, par: 'body' }),
  // Symmetric bronze shoulder cowlings, flank scales, lateral thermal gills, & rear wing mounts
  ...sym([
    B(0.46, 0.34, 1.12, 0, 0, 0, BRONZE_MID, { o: [-0.62, 0.32, 0.38], r: [-0.06, 0.14, -0.24], t: PAT.plate, par: 'body' }),
    B(0.32, 0.48, 1.44, 0, 0, 0, SAND_LIGHT, { o: [-0.56, -0.1, 0.08], r: [0.04, 0.06, 0.16], t: PAT.scales, par: 'body' }),
    B(0.28, 0.28, 0.68, 0, 0, 0, BRONZE_HI, { o: [-0.66, 0.04, 0.62], r: [-0.1, -0.22, 0.12], t: PAT.plate, par: 'body' }),
    B(0.14, 0.22, 0.62, 0, 0, 0, EMBER_HOT, { o: [-0.62, -0.02, 0.28], r: [0, -0.12, 0], t: PAT.ember, e: 1.25, a: 'pulse', ap: 0.4, par: 'body' }),
    B(0.36, 0.32, 0.76, 0, 0, 0, BRONZE_DK, { o: [-0.48, -0.02, -0.78], r: [0.06, -0.18, -0.18], t: PAT.plate, par: 'body' }),
    B(0.12, 0.52, 0.16, 0, 0, 0, OBSIDIAN, { o: [-0.68, 0.52, 0.24], r: [-0.58, 0, 0.42], t: PAT.crystal, par: 'body' }),
  ]),

  // ---- Serpentine Swept Neck (neck -> neck2), Flared Sand-Crest Ruff, & Crested Raptor-Dragon Head ----
  B(0.62, 0.78, 0.66, 0, 0.24, 1.04, SAND_MID, { o: [0, 0.24, 0.26], r: [0.74, 0, 0], t: PAT.scales, a: 'neck', n: 'neck', par: 'body' }),
  B(0.54, 0.62, 0.24, 0, 0, 0, BRONZE_MID, { o: [0, 0.1, 0.44], r: [0.76, 0, 0], t: PAT.plate, par: 'neck' }),
  B(0.12, 0.42, 0.18, 0, 0, 0, OBSIDIAN, { o: [0, 0.52, 0.08], r: [-0.48, 0, 0], t: PAT.crystal, par: 'neck' }),
  // Upper arched serpentine neck
  B(0.52, 0.7, 0.58, 0, 0.46, 0.52, SAND_LIGHT, { o: [0, 0.26, 0.14], r: [0.34, 0, 0], t: PAT.scales, a: 'neck2', n: 'neck2', par: 'neck' }),
  B(0.11, 0.38, 0.16, 0, 0, 0, OBSIDIAN, { o: [0, 0.44, -0.12], r: [-0.52, 0, 0], t: PAT.crystal, par: 'neck2' }),
  // Flared desert-plume sand-crest neck ruff (blooms outward on roars and gusts)
  B(0.46, 0.18, 0.66, 0, 0.38, 0.06, BRONZE_HI, { o: [0, 0.28, -0.36], r: [0.68, 0, 0], t: PAT.plumes, a: 'bloom', k: 0.6, par: 'neck2' }),
  ...sym([
    B(0.44, 0.16, 0.64, 0, 0.36, 0.08, SAND_PALE, { o: [-0.44, 0.2, -0.22], r: [0.46, -0.44, -0.36], t: PAT.plumes, a: 'bloom', k: 0.6, ap: 0.4, par: 'neck2' }),
    B(0.42, 0.16, 0.58, 0, 0.32, 0.12, SAND_LIGHT, { o: [-0.48, -0.04, -0.08], r: [0.16, -0.58, -0.14], t: PAT.plumes, a: 'bloom', k: 0.6, ap: 0.85, par: 'neck2' }),
  ]),
  // Sculpted raptor-dragon skull, bronze crown, twin swept obsidian horns, blazing gold eyes, & flared plumes
  B(0.66, 0.52, 0.92, 0, 0.54, 0.26, SAND_LIGHT, { o: [0, 0.06, 0.18], t: PAT.scales, a: 'head', n: 'head', par: 'neck2' }),
  B(0.58, 0.16, 0.86, 0, 0, 0, BRONZE_MID, { o: [0, 0.32, 0.14], r: [0.1, 0, 0], t: PAT.plate, par: 'head' }),
  B(0.14, 0.18, 0.64, 0, 0, 0, OBSIDIAN, { o: [0, 0.34, 0.36], r: [0.16, 0, 0], t: PAT.crystal, par: 'head' }),
  B(0.14, 0.86, 0.18, 0, 0, 0, BRONZE_HI, { o: [0, 0.56, -0.34], r: [-0.82, 0, 0], t: PAT.plumes, e: 0.45, a: 'bloom', k: 0.5, par: 'head' }),
  ...sym([
    B(0.24, 0.12, 0.48, 0, 0, 0, OBSIDIAN, { o: [-0.3, 0.24, 0.34], r: [0.2, -0.16, 0.26], t: PAT.plate, par: 'head' }),
    B(0.08, 0.14, 0.26, 0, 0, 0, EMBER_CORE, { o: [-0.35, 0.1, 0.32], r: [0.06, -0.08, 0], e: 1.35, par: 'head' }),
    B(0.16, 0.22, 0.54, 0, 0, 0, BRONZE_HI, { o: [-0.34, -0.08, 0.12], r: [0, -0.14, 0.16], t: PAT.plate, par: 'head' }),
    // Twin swept volcanic obsidian horns (base + needle tip)
    B(0.13, 0.64, 0.14, 0, 0, 0, OBSIDIAN, { o: [-0.26, 0.34, -0.22], r: [-0.95, 0, 0.32], t: PAT.chitin, par: 'head' }),
    B(0.09, 0.56, 0.1, 0, 0, 0, OBS_EDGE, { o: [-0.46, 0.56, -0.66], r: [-1.14, 0, 0.46], t: PAT.crystal, par: 'head' }),
    // Flared side sand-crest ear-plume
    B(0.12, 0.68, 0.2, 0, 0, 0, SAND_PALE, { o: [-0.36, 0.26, -0.32], r: [-0.88, -0.18, 0.58], t: PAT.plumes, a: 'bloom', k: 0.55, ap: 0.3, par: 'head' }),
  ]),
  // Articulated razor desert-bronze upper beak/snout (jawA) & obsidian hook tip
  B(0.38, 0.24, 0.64, 0, 0.04, 0.52, BRONZE_HI, { o: [0, 0.04, 0.3], r: [0.1, 0, 0], t: PAT.plate, a: 'jawA', k: 0.25, n: 'upperJaw', par: 'head' }),
  B(0.22, 0.34, 0.24, 0, 0, 0, OBSIDIAN, { o: [0, -0.12, 0.64], r: [0.46, 0, 0], t: PAT.crystal, par: 'upperJaw' }),
  B(0.24, 0.08, 0.42, 0, 0, 0, EMBER_HOT, { o: [0, -0.06, 0.26], e: 1.15, par: 'upperJaw' }),
  // Articulated lower bronze beak/jaw (jawB) & blazing furnace gullet
  B(0.28, 0.14, 0.64, 0, -0.16, 0.44, BRONZE_MID, { o: [0, -0.02, 0.3], t: PAT.plate, a: 'jawB', k: 0.45, n: 'lowerJaw', par: 'head' }),
  B(0.18, 0.11, 0.22, 0, 0, 0, OBSIDIAN, { o: [0, 0, 0.64], r: [-0.18, 0, 0], t: PAT.crystal, par: 'lowerJaw' }),
  B(0.18, 0.08, 0.38, 0, 0, 0, EMBER_CORE, { o: [0, 0.05, 0.24], e: 1.25, par: 'lowerJaw' }),

  // ---- FOUR Articulated Swept Wings (Primary Fore-Wings ~14.4-block span + Secondary Rear-Wings ap: 1.2) ----
  ...sym([
    // Primary Fore-Wing Stage 1 (fw1, wingA): broad bronze leading spar, covert deck, ember vent, & 3 sail feathers
    B(2.24, 0.22, 0.42, -0.62, 0.28, 0.36, BRONZE_MID, { o: [-1.12, 0, 0.48], r: [0.08, 0.12, -0.04], t: PAT.plate, a: 'wingA', n: 'fw1', par: 'body' }),
    B(2.2, 0.16, 0.2, 0, 0, 0, OBSIDIAN, { o: [-1.14, 0.06, 0.72], r: [0.12, 0.12, -0.04], t: PAT.plate, par: 'fw1' }),
    B(2.16, 0.14, 1.05, 0, 0, 0, SAND_MID, { o: [-1.1, 0.04, 0.04], r: [0.04, 0.04, 0], t: PAT.plumes, par: 'fw1' }),
    B(1.68, 0.08, 0.22, 0, 0, 0, EMBER_HOT, { o: [-1.08, -0.06, 0.12], t: PAT.ember, e: 1.2, a: 'pulse', ap: 0.3, par: 'fw1' }),
    B(0.76, 0.08, 1.12, 0, 0, 0, SAND_PALE, { o: [-0.46, -0.02, -0.84], r: [0, 0.14, 0], t: PAT.plumes, par: 'fw1' }),
    B(0.78, 0.08, 1.18, 0, 0, 0, SAND_LIGHT, { o: [-1.14, -0.02, -0.92], r: [0, 0.08, 0], t: PAT.plumes, par: 'fw1' }),
    B(0.76, 0.08, 1.14, 0, 0, 0, BRONZE_HI, { o: [-1.82, -0.02, -0.88], r: [0, 0.04, 0], t: PAT.plumes, par: 'fw1' }),

    // Primary Fore-Wing Stage 2 (fw2, wingA2): swept bronze forearm, obsidian scythe-guard, & 3 outer secondaries
    B(2.26, 0.18, 0.34, -2.18, 0.06, 0.22, BRONZE_HI, { o: [-1.12, 0, 0.36], r: [0.06, -0.08, 0], t: PAT.plate, a: 'wingA2', n: 'fw2', par: 'fw1' }),
    B(2.22, 0.14, 0.18, 0, 0, 0, OBSIDIAN, { o: [-1.14, 0.05, 0.56], r: [0.1, -0.08, 0], t: PAT.plate, par: 'fw2' }),
    B(2.14, 0.11, 0.92, 0, 0, 0, SAND_LIGHT, { o: [-1.1, 0.03, -0.04], r: [0.03, -0.06, 0], t: PAT.plumes, par: 'fw2' }),
    B(0.74, 0.07, 1.06, 0, 0, 0, SAND_PALE, { o: [-0.44, -0.02, -0.86], r: [0, 0.06, 0], t: PAT.plumes, par: 'fw2' }),
    B(0.74, 0.07, 1.0, 0, 0, 0, SAND_MID, { o: [-1.12, -0.02, -0.82], r: [0, 0.12, 0], t: PAT.plumes, par: 'fw2' }),
    B(0.72, 0.07, 0.92, 0, 0, 0, SAND_DARK, { o: [-1.78, -0.02, -0.76], r: [0, 0.18, 0], t: PAT.plumes, par: 'fw2' }),

    // Primary Fore-Wing Stage 3 (fw3, wingA3): carpal wrist, obsidian spur, ember-gold wingtip vent, & 5 razor primaries
    B(0.92, 0.16, 0.46, -2.18, 0.02, 0.04, BRONZE_HI, { o: [-0.44, 0, 0.16], t: PAT.plate, a: 'wingA3', n: 'fw3', par: 'fw2' }),
    B(0.62, 0.12, 0.16, 0, 0, 0, OBSIDIAN, { o: [-0.28, 0.07, 0.44], r: [0.04, 0.42, -0.06], t: PAT.crystal, par: 'fw3' }),
    B(0.84, 0.12, 0.24, 0, 0, 0, EMBER_CORE, { o: [-0.56, 0.06, 0.28], r: [0, -0.08, -0.06], t: PAT.ember, e: 1.3, a: 'pulse', ap: 0.9, par: 'fw3' }),
    // 5 fanned desert-kite primary feathers curving sleekly outward (~7.2-block half-span -> ~14.4 full span)
    B(2.12, 0.07, 0.26, 0, 0, 0, SAND_PALE, { o: [-1.52, 0.06, 0.34], r: [0, 0.06, -0.12], t: PAT.plumes, par: 'fw3' }),
    B(2.32, 0.07, 0.28, 0, 0, 0, BRONZE_HI, { o: [-1.72, 0.07, 0.04], r: [0, -0.06, -0.14], t: PAT.plumes, par: 'fw3' }),
    B(2.14, 0.07, 0.28, 0, 0, 0, SAND_LIGHT, { o: [-1.58, 0.05, -0.28], r: [0, -0.2, -0.1], t: PAT.plumes, par: 'fw3' }),
    B(1.86, 0.07, 0.28, 0, 0, 0, SAND_MID, { o: [-1.32, 0.02, -0.56], r: [0, -0.38, -0.06], t: PAT.plumes, par: 'fw3' }),
    B(1.52, 0.07, 0.28, 0, 0, 0, SAND_DARK, { o: [-0.96, 0, -0.76], r: [0, -0.58, -0.02], t: PAT.plumes, par: 'fw3' }),
    B(1.48, 0.05, 0.14, 0, 0, 0, EMBER_HOT, { o: [-1.36, 0.04, 0.44], r: [0, 0.08, -0.12], t: PAT.veins, e: 1.15, par: 'fw3' }),

    // Secondary Rear-Wing Stage 1 (rw1, wingA with ap: 1.2): sleek dragonfly/harrier tail-wings behind torso
    B(1.72, 0.16, 0.28, -0.48, -0.04, -0.68, BRONZE_MID, { o: [-0.84, -0.02, 0.04], r: [0.06, -0.24, 0.06], t: PAT.plate, a: 'wingA', ap: 1.2, n: 'rw1', par: 'body' }),
    B(1.66, 0.11, 0.14, 0, 0, 0, OBSIDIAN, { o: [-0.84, 0.02, 0.22], r: [0.08, -0.24, 0.06], t: PAT.plate, par: 'rw1' }),
    B(1.62, 0.1, 0.68, 0, 0, 0, SAND_MID, { o: [-0.82, 0, -0.24], r: [0.04, -0.24, 0.05], t: PAT.plumes, par: 'rw1' }),
    B(0.68, 0.06, 0.94, 0, 0, 0, SAND_LIGHT, { o: [-0.48, -0.02, -0.78], r: [0, -0.14, 0.04], t: PAT.plumes, par: 'rw1' }),
    B(0.68, 0.06, 0.9, 0, 0, 0, BRONZE_HI, { o: [-1.18, -0.04, -0.94], r: [0, -0.22, 0.04], t: PAT.plumes, par: 'rw1' }),

    // Secondary Rear-Wing Stage 2 (rw2, wingA2 with ap: 1.2): swept outer harrier tail-wing blades & amber vent
    B(1.48, 0.12, 0.24, -1.62, -0.08, -0.36, BRONZE_HI, { o: [-0.72, 0, 0.02], r: [0.04, -0.28, 0], t: PAT.plate, a: 'wingA2', ap: 1.2, n: 'rw2', par: 'rw1' }),
    B(0.76, 0.09, 0.18, 0, 0, 0, EMBER_HOT, { o: [-0.74, 0.04, 0.1], r: [0, -0.28, -0.04], t: PAT.ember, e: 1.25, a: 'pulse', ap: 1.2, par: 'rw2' }),
    B(1.88, 0.06, 0.22, 0, 0, 0, SAND_PALE, { o: [-1.34, 0.02, -0.26], r: [0, -0.24, -0.08], t: PAT.plumes, par: 'rw2' }),
    B(1.74, 0.06, 0.24, 0, 0, 0, BRONZE_HI, { o: [-1.22, 0, -0.54], r: [0, -0.38, -0.05], t: PAT.plumes, par: 'rw2' }),
    B(1.46, 0.06, 0.24, 0, 0, 0, SAND_DARK, { o: [-0.94, -0.02, -0.74], r: [0, -0.56, -0.02], t: PAT.plumes, par: 'rw2' }),
    B(0.58, 0.08, 0.12, 0, 0, 0, OBSIDIAN, { o: [-0.46, 0.04, 0.22], r: [0, 0.26, -0.04], t: PAT.crystal, par: 'rw2' }),

    // ---- Phase 2 (ph: [1, 2]): Molten-Amber Wind-Shear Ribbons & Thermal Turbine Rings on ALL 4 Wings ----
    B(1.96, 0.06, 0.22, 0, 0, 0, EMBER_HOT, { o: [-1.1, -0.14, 0.14], r: [0, 0.08, 0], t: PAT.veins, e: 1.3, ph: [1, 2], a: 'pulse', ap: 0.2, par: 'fw1' }),
    B(1.92, 0.08, 0.26, 0, 0, 0, EMBER_CORE, { o: [-1.12, -0.12, 0.18], r: [0, -0.08, 0], t: PAT.ember, e: 1.35, ph: [1, 2], a: 'pulse', ap: 1.1, par: 'fw2' }),
    B(2.04, 0.06, 0.18, 0, 0, 0, EMBER_DEEP, { o: [-1.14, 0.12, 0.64], r: [0.06, -0.08, 0], t: PAT.veins, e: 1.3, ph: [1, 2], a: 'shudder', ap: 0.6, par: 'fw2' }),
    B(2.14, 0.06, 0.2, 0, 0, 0, EMBER_HOT, { o: [-1.54, 0.1, 0.22], r: [0, -0.04, -0.12], t: PAT.veins, e: 1.4, ph: [1, 2], a: 'shudder', ap: 1.7, par: 'fw3' }),
    B(1.54, 0.06, 0.2, 0, 0, 0, EMBER_HOT, { o: [-0.82, -0.1, -0.08], r: [0, -0.24, 0.04], t: PAT.veins, e: 1.3, ph: [1, 2], a: 'pulse', ap: 1.2, par: 'rw1' }),
    B(1.66, 0.06, 0.2, 0, 0, 0, EMBER_CORE, { o: [-1.16, 0.06, -0.24], r: [0, -0.28, -0.06], t: PAT.ember, e: 1.35, ph: [1, 2], a: 'shudder', ap: 2.1, par: 'rw2' }),
  ]),

  // ---- Whip-Like Bladed Kite Tail (tail -> tail2) with Broad Diamond Desert-Kite Stabilizer Rudder ----
  B(0.34, 0.26, 1.85, 0, 0.08, -1.26, BRONZE_MID, { o: [0, -0.02, -0.9], t: PAT.chitin, a: 'tail', k: 0.45, n: 'tail', par: 'body' }),
  B(0.42, 0.22, 0.92, 0, 0, 0, SAND_DARK, { o: [0, 0, -0.46], t: PAT.scales, par: 'tail' }),
  B(0.1, 0.36, 0.18, 0, 0, 0, OBSIDIAN, { o: [0, 0.24, -0.68], r: [-0.62, 0, 0], t: PAT.crystal, par: 'tail' }),
  B(0.09, 0.32, 0.16, 0, 0, 0, OBS_EDGE, { o: [0, 0.2, -1.36], r: [-0.68, 0, 0], t: PAT.crystal, par: 'tail' }),
  ...sym([
    B(0.42, 0.07, 0.56, 0, 0, 0, BRONZE_HI, { o: [-0.34, 0.02, -1.16], r: [0, 0.42, 0], t: PAT.plate, par: 'tail' }),
  ]),
  // Distal whip spine & broad diamond desert-kite stabilizer rudder (tail2)
  B(0.22, 0.16, 2.3, 0, -0.02, -1.8, BRONZE_DK, { o: [0, 0, -1.12], t: PAT.chitin, a: 'tail2', k: 0.55, n: 'tail2', par: 'tail' }),
  B(0.28, 0.12, 1.82, 0, 0, 0, BRONZE_HI, { o: [0, 0.02, -1.68], t: PAT.plate, par: 'tail2' }),
  B(0.08, 0.38, 1.24, 0, 0, 0, OBSIDIAN, { o: [0, 0.2, -1.72], r: [-0.14, 0, 0], t: PAT.crystal, par: 'tail2' }),
  ...sym([
    B(0.92, 0.07, 0.96, 0, 0, 0, SAND_PALE, { o: [-0.46, 0.01, -1.36], r: [0, 0.56, 0], t: PAT.plumes, par: 'tail2' }),
    B(0.84, 0.07, 0.96, 0, 0, 0, SAND_MID, { o: [-0.44, 0.01, -2.02], r: [0, -0.56, 0], t: PAT.plumes, par: 'tail2' }),
    B(0.14, 0.08, 1.28, 0, 0, 0, EMBER_HOT, { o: [-0.88, 0.02, -1.68], r: [0, 0.12, 0], t: PAT.veins, e: 1.2, par: 'tail2' }),
  ]),

  // ---- Twin Swept Grappling Talons (claw: tucked under thorax in flight, snap forward on dive-bombs) ----
  ...sym([
    B(0.38, 0.48, 0.44, -0.46, -0.34, -0.05, SAND_MID, { o: [0, -0.22, 0], t: PAT.scales, a: 'claw', n: 'leg', par: 'body' }),
    B(0.22, 0.52, 0.24, 0, 0, 0, BRONZE_MID, { o: [0, -0.64, 0.04], t: PAT.plate, par: 'leg' }),
    // Three heavy volcanic obsidian scythe-talons + rear locking hallux
    B(0.09, 0.36, 0.14, 0, 0, 0, OBSIDIAN, { o: [-0.16, -0.96, 0.24], r: [0.42, -0.32, 0], t: PAT.crystal, par: 'leg' }),
    B(0.11, 0.44, 0.16, 0, 0, 0, OBSIDIAN, { o: [0, -1.0, 0.32], r: [0.46, 0, 0], t: PAT.crystal, par: 'leg' }),
    B(0.09, 0.36, 0.14, 0, 0, 0, OBS_EDGE, { o: [0.16, -0.96, 0.24], r: [0.42, 0.32, 0], t: PAT.crystal, par: 'leg' }),
    B(0.09, 0.3, 0.12, 0, 0, 0, OBSIDIAN, { o: [0, -0.94, -0.18], r: [-0.44, 0, 0], t: PAT.crystal, par: 'leg' }),
  ]),

  // ---- Phase 2 (ph: [1, 2]): Superheated Tail Vents ----
  B(0.18, 0.12, 1.36, 0, 0, 0, EMBER_DEEP, { o: [0, 0.18, -0.92], t: PAT.ember, e: 1.35, ph: [1, 2], a: 'pulse', ap: 0.7, par: 'tail' }),
  ...sym([
    B(0.16, 0.1, 0.94, 0, 0, 0, EMBER_CORE, { o: [-0.36, 0.06, -1.72], r: [0, 0.24, 0], t: PAT.ember, e: 1.4, ph: [1, 2], a: 'shudder', ap: 1.4, par: 'tail2' }),
  ]),

  // ---- Phase 3 (ph: [2, 2]): Orbiting Golden Desert-Wind Rings (orbitZ / orbitY) & Blazing Solar Crest Halo (bloom) ----
  ...ring(6, (_c, _s, i) =>
    B(0.2, 0.68, 0.16, 0, 0.34, -0.45, i % 2 ? EMBER_HOT : EMBER_CORE, {
      o: [0, 2.35 + (i % 2) * 0.28, 0],
      r: [0.22, 0.35, 0.45],
      t: PAT.runes,
      e: 1.35,
      ph: [2, 2],
      a: 'orbitZ',
      ap: i * 1.0472,
      par: 'body',
    }),
  ),
  ...ring(4, (_c, _s, i) =>
    B(0.76, 0.12, 0.2, 0, 0.98, 0.12, i % 2 ? BRONZE_HI : EMBER_HOT, {
      o: [1.72, 0, 0],
      r: [0.18, 0, 0.24],
      t: PAT.veins,
      e: 1.3,
      ph: [2, 2],
      a: 'orbitY',
      ap: i * 1.5708,
      par: 'body',
    }),
  ),
  // Blazing solar crest halo fanning behind the horned head (bloom)
  B(0.14, 1.18, 0.16, 0, 0.38, -0.26, EMBER_CORE, { o: [0, 0.54, -0.18], r: [-0.52, 0, 0], t: PAT.crystal, e: 1.45, ph: [2, 2], a: 'bloom', k: 0.85, par: 'head' }),
  ...sym([
    B(0.13, 1.04, 0.14, 0, 0.36, -0.26, EMBER_HOT, { o: [-0.34, 0.48, -0.2], r: [-0.58, 0, 0.46], t: PAT.crystal, e: 1.4, ph: [2, 2], a: 'bloom', k: 0.85, ap: 0.4, par: 'head' }),
    B(0.12, 0.88, 0.14, 0, 0.3, -0.24, EMBER_DEEP, { o: [-0.62, 0.32, -0.22], r: [-0.66, 0, 0.88], t: PAT.crystal, e: 1.35, ph: [2, 2], a: 'bloom', k: 0.85, ap: 0.8, par: 'head' }),
  ]),
];
