import { B, dark, mixCol, PAT, type Part, ring, SAND_EYE, sym } from './shared';

// Gloomroot Hollows, Skyrift Islands, and World Event creatures (Ashen marches + Dark Night).

// ---- 1. Sporeling (Kavak) — bioluminescent hollow-mushroom hopper (h = 0.8) ----------------
const SP_STEM = 0x3f8f86, SP_STEM2 = 0x2b6b66, SP_PALE = 0x9bc8c2, SP_GILL = 0x8af0d8;
const SP_CAP1 = 0x6a3f9a, SP_CAP2 = 0x7e4eb2, SP_CAP3 = 0x9464c8, SP_RIM = 0x4b2a72, SP_SPOT = 0xe0b4ff;
const sporeling: Part[] = [
  // flared root base & plump striped stem
  B(0.56, 0.08, 0.56, 0, 0.04, 0, SP_STEM2, { t: PAT.blotches, a: 'squash' }),
  ...ring(4, (c, sn) => B(0.14, 0.08, 0.18, c * 0.24, 0.04, sn * 0.24, SP_PALE, { r: [0, Math.atan2(c, sn), 0], a: 'squash' })),
  B(0.52, 0.26, 0.52, 0, 0.20, 0, SP_STEM, { t: PAT.bands, a: 'squash' }),
  B(0.46, 0.22, 0.46, 0, 0.42, 0, mixCol(SP_STEM, SP_PALE, 0.28), { t: PAT.bands, a: 'squash' }),
  // glowing teal bioluminescent stem ribs & cheek pores
  ...sym([
    B(0.06, 0.24, 0.10, -0.26, 0.24, 0.04, SP_GILL, { e: 0.7, a: 'squash' }),
    B(0.06, 0.18, 0.08, -0.22, 0.24, -0.18, SP_GILL, { e: 0.6, a: 'squash' }),
    B(0.08, 0.08, 0.05, -0.12, 0.38, 0.23, 0x101018, { a: 'squash' }),
    B(0.06, 0.05, 0.05, -0.19, 0.30, 0.22, SP_GILL, { e: 0.85, a: 'squash' }),
  ]),
  B(0.28, 0.07, 0.06, 0, 0.22, 0.25, SP_GILL, { e: 0.65, a: 'squash' }),
  // seafoam gill ring anchor + tiered purple spotted dome cap
  B(0.84, 0.08, 0.84, 0, 0.55, 0, SP_GILL, { t: PAT.bands, e: 0.8, a: 'squash', n: 'cap' }),
  B(1.04, 0.08, 1.04, 0, 0.61, 0, SP_RIM, { t: PAT.blotches, e: 0.15, a: 'squash' }),
  B(0.94, 0.11, 0.94, 0, 0.69, 0, SP_CAP1, { t: PAT.blotches, e: 0.25, a: 'squash' }),
  B(0.72, 0.10, 0.72, 0, 0.77, 0, SP_CAP2, { t: PAT.blotches, e: 0.3, a: 'squash' }),
  B(0.42, 0.07, 0.42, 0, 0.83, 0, SP_CAP3, { t: PAT.blotches, e: 0.32, a: 'squash' }),
  // luminous mushroom spots across dome
  ...([
    [0.34, 0.72, 0.28, 0.14], [-0.36, 0.71, 0.18, 0.12], [0.22, 0.72, -0.34, 0.13], [-0.28, 0.72, -0.28, 0.15],
    [0.18, 0.80, 0.16, 0.11], [-0.20, 0.80, -0.12, 0.10], [0.02, 0.86, 0.04, 0.10],
  ] as const).map(([x, y, z, w]) => B(w, 0.05, w, x, y, z, SP_SPOT, { e: 0.85, a: 'squash' })),
  // dangling luminous veil tendrils hanging from cap rim
  ...ring(6, (c, sn, i) => [
    B(0.05, 0.22, 0.05, c * 0.44, -0.02, sn * 0.44, 0x9a6ad0, { o: [0, -0.11, 0], e: 0.35, a: 'tendril', ap: i * 1.05, par: 'cap', n: 'vt' + i }),
    B(0.07, 0.07, 0.07, 0, 0, 0, SP_GILL, { o: [0, -0.23, 0], e: 0.95, par: 'vt' + i }),
  ]).flat(),
];

// ---- 2. Mycelid Knight (Asikavak) — faceless fungal-armored warrior (h = 2.0, NO par!) -----
// Blade pieces on armA use 0x8af0d8 with o[0] = 0 and r[1] = r[2] = 0 so elder_knight mirrors them cleanly.
const MK_ARM = 0x445464, MK_DARK = 0x2d3a46, MK_TRIM = 0x5c7082, MK_SKIN = 0xa8b4c8;
const MK_CAP = 0x6a3f9a, MK_CAP2 = 0x8252b6, MK_RIM = 0x4a2a70, MK_BLADE = 0x8af0d8, MK_SPOT = 0xdcb4ff;
const mycelid_knight: Part[] = [
  // faceless pale fungal head (MUST have a: 'head', NO o; all other head boxes keep o[2] <= 0.06 < 0.20)
  B(0.40, 0.42, 0.40, 0, 1.62, 0, MK_SKIN, { t: PAT.blotches, a: 'head' }),
  // overhanging wide mushroom-cap helm crest & gill underside
  B(0.62, 0.07, 0.56, 0, 1.62, 0, MK_BLADE, { o: [0, 0.19, -0.04], t: PAT.bands, e: 0.65, a: 'head' }),
  B(0.84, 0.09, 0.78, 0, 1.62, 0, MK_RIM, { o: [0, 0.25, -0.05], t: PAT.blotches, a: 'head' }),
  B(0.74, 0.13, 0.68, 0, 1.62, 0, MK_CAP, { o: [0, 0.34, -0.06], t: PAT.blotches, a: 'head' }),
  B(0.46, 0.10, 0.44, 0, 1.62, 0, MK_CAP2, { o: [0, 0.43, -0.07], t: PAT.blotches, a: 'head' }),
  B(0.36, 0.26, 0.12, 0, 1.62, 0, MK_DARK, { o: [0, 0.04, -0.22], t: PAT.plate, a: 'head' }),
  B(0.12, 0.06, 0.12, 0, 1.62, 0, MK_SPOT, { o: [-0.24, 0.36, 0.04], e: 0.7, a: 'head' }),
  B(0.12, 0.06, 0.12, 0, 1.62, 0, MK_SPOT, { o: [0.24, 0.36, 0.02], e: 0.7, a: 'head' }),
  B(0.10, 0.06, 0.10, 0, 1.62, 0, MK_SPOT, { o: [0.02, 0.47, -0.06], e: 0.75, a: 'head' }),
  // layered fungal breastplate, gorget, belt, faulds & spore-ridge backpack
  B(0.66, 0.56, 0.38, 0, 1.14, 0, MK_DARK, { t: PAT.plate }),
  B(0.72, 0.34, 0.44, 0, 1.24, 0.02, MK_ARM, { t: PAT.plate }),
  B(0.56, 0.16, 0.46, 0, 1.00, 0.02, MK_TRIM, { t: PAT.plate }),
  B(0.12, 0.36, 0.08, 0, 1.20, 0.23, MK_BLADE, { t: PAT.veins, e: 0.55 }),
  B(0.48, 0.12, 0.44, 0, 1.44, 0.01, MK_TRIM, { t: PAT.plate }),
  B(0.68, 0.10, 0.42, 0, 0.87, 0, MK_DARK, { t: PAT.plate }),
  B(0.24, 0.24, 0.08, 0, 0.76, 0.20, MK_CAP, { t: PAT.blotches }),
  // spore-ridge backpack shelves
  B(0.46, 0.42, 0.18, 0, 1.18, -0.26, MK_DARK, { t: PAT.blotches }),
  B(0.58, 0.09, 0.26, 0, 1.34, -0.32, MK_CAP, { r: [-0.22, 0, 0], t: PAT.blotches }),
  B(0.48, 0.08, 0.22, 0, 1.16, -0.34, MK_CAP2, { r: [-0.22, 0, 0], t: PAT.blotches }),
  B(0.40, 0.06, 0.16, 0, 1.28, -0.33, MK_BLADE, { e: 0.65 }),
  // armored legs & greaves (shared legA/legB pivot, NO par)
  ...sym([
    B(0.26, 0.42, 0.26, -0.20, 0.84, 0, MK_DARK, { o: [0, -0.21, 0], t: PAT.plate, a: 'legA' }),
    B(0.22, 0.14, 0.12, -0.20, 0.84, 0, MK_TRIM, { o: [0, -0.40, 0.11], t: PAT.plate, a: 'legA' }),
    B(0.28, 0.36, 0.28, -0.20, 0.84, 0, MK_ARM, { o: [0, -0.58, 0], t: PAT.plate, a: 'legA' }),
    B(0.10, 0.28, 0.08, -0.20, 0.84, 0, MK_CAP, { o: [-0.14, -0.56, 0], t: PAT.blotches, a: 'legA' }),
    B(0.30, 0.12, 0.36, -0.20, 0.84, 0, MK_DARK, { o: [0, -0.78, 0.04], t: PAT.plate, a: 'legA' }),
    // towering curved mushroom pauldrons & armored arms (shared armA/armB pivot, NO par)
    B(0.44, 0.11, 0.46, -0.46, 1.38, 0, MK_RIM, { o: [-0.04, 0.06, 0], r: [0, 0, 0.24], t: PAT.blotches, a: 'armA' }),
    B(0.36, 0.13, 0.38, -0.46, 1.38, 0, MK_CAP, { o: [-0.06, 0.15, 0], r: [0, 0, 0.28], t: PAT.blotches, a: 'armA' }),
    B(0.34, 0.06, 0.34, -0.46, 1.38, 0, 0x7ee6cc, { o: [-0.03, 0.01, 0], r: [0, 0, 0.24], e: 0.55, a: 'armA' }),
    B(0.22, 0.34, 0.22, -0.46, 1.38, 0, MK_DARK, { o: [0, -0.18, 0], t: PAT.plate, a: 'armA' }),
    B(0.26, 0.36, 0.26, -0.46, 1.38, 0, MK_ARM, { o: [0, -0.50, 0.02], t: PAT.plate, a: 'armA' }),
    B(0.22, 0.12, 0.22, -0.46, 1.38, 0, MK_SKIN, { o: [0, -0.70, 0.03], t: PAT.blotches, a: 'armA' }),
  ]),
  // sculpted crystal-fungal greatsword on armA (all 0x8af0d8 parts centered on o[0]=0 for elder_knight mirroring)
  B(0.09, 0.09, 0.24, -0.46, 1.38, 0, MK_DARK, { o: [0, -0.68, 0.04], a: 'armA' }),
  B(0.32, 0.09, 0.08, -0.46, 1.38, 0, MK_BLADE, { o: [0, -0.68, 0.18], t: PAT.crystal, e: 0.5, a: 'armA' }),
  B(0.06, 0.17, 0.78, -0.46, 1.38, 0, MK_BLADE, { o: [0, -0.68, 0.60], t: PAT.crystal, e: 0.65, a: 'armA' }),
  B(0.11, 0.07, 0.68, -0.46, 1.38, 0, MK_BLADE, { o: [0, -0.68, 0.56], t: PAT.crystal, e: 0.85, a: 'armA' }),
  B(0.05, 0.11, 0.24, -0.46, 1.38, 0, MK_BLADE, { o: [0, -0.68, 1.08], t: PAT.crystal, e: 0.9, a: 'armA' }),
];

// ---- 3. Umbral Moth (Salaha) — eerie Hollow Luna-moth flyer (h = 0.5) ----------------------
const UM_BODY = 0x32224e, UM_DARK = 0x201536, UM_RUFF = 0x8668b8;
const UM_W1 = 0x5c3696, UM_W2 = 0x9a5af0, UM_EYE = 0xf0e0ff, UM_SPOT = 0xe8c4ff, UM_TEAL = 0x8af0d8;
const umbral_moth: Part[] = [
  // fuzzy velvet thorax, plush ruff & segmented abdomen
  B(0.28, 0.24, 0.34, 0, 0.34, 0.06, UM_BODY, { t: PAT.streaks }),
  B(0.34, 0.22, 0.14, 0, 0.36, 0.18, UM_RUFF, { t: PAT.plumes }),
  B(0.22, 0.18, 0.22, 0, 0.31, -0.18, UM_DARK, { t: PAT.bands }),
  B(0.17, 0.15, 0.20, 0, 0.28, -0.36, UM_BODY, { t: PAT.bands }),
  B(0.11, 0.11, 0.14, 0, 0.26, -0.50, UM_RUFF, { e: 0.35 }),
  B(0.24, 0.04, 0.06, 0, 0.32, -0.20, UM_SPOT, { e: 0.5 }),
  B(0.19, 0.04, 0.05, 0, 0.29, -0.36, UM_SPOT, { e: 0.45 }),
  // head, glowing violet eyes & feathery sweeping antennae
  B(0.22, 0.20, 0.20, 0, 0.36, 0.30, UM_DARK, { t: PAT.streaks, a: 'head', n: 'head' }),
  B(0.05, 0.08, 0.08, 0, 0, 0, UM_RUFF, { o: [0, -0.11, 0.09], r: [0.5, 0, 0], par: 'head' }),
  ...sym([
    B(0.07, 0.09, 0.09, 0, 0, 0, UM_EYE, { o: [-0.10, 0.02, 0.08], e: 1, par: 'head' }),
    B(0.04, 0.04, 0.26, -0.07, 0.09, 0.08, 0xc8a4f8, { o: [-0.08, 0.06, 0.12], r: [-0.35, -0.45, 0], e: 0.45, a: 'earA', par: 'head', n: 'ant' }),
    B(0.12, 0.03, 0.22, 0, 0, 0, UM_SPOT, { o: [-0.11, 0.08, 0.14], r: [-0.35, -0.45, 0.2], t: PAT.plumes, e: 0.55, par: 'ant' }),
    // tucked fuzzy moth legs
    B(0.04, 0.12, 0.04, -0.10, 0.20, 0.10, UM_DARK, { r: [0.4, 0, 0.2] }),
    B(0.04, 0.12, 0.04, -0.10, 0.20, -0.04, UM_DARK, { r: [-0.3, 0, 0.2] }),
    // two-stage articulated sweeping moth wings + swallowtail streamers
    B(0.46, 0.04, 0.38, -0.14, 0.36, 0.06, UM_W1, { o: [-0.23, 0, 0.02], t: PAT.plumes, e: 0.25, a: 'wingA', n: 'wing' }),
    B(0.48, 0.05, 0.08, 0, 0, 0, UM_DARK, { o: [-0.24, 0.01, 0.21], par: 'wing' }),
    B(0.36, 0.04, 0.34, 0, 0, 0, UM_W1, { o: [-0.19, -0.01, -0.26], r: [0, 0.15, 0], t: PAT.blotches, e: 0.25, par: 'wing' }),
    B(0.14, 0.05, 0.12, 0, 0, 0, UM_TEAL, { o: [-0.22, 0.01, -0.22], e: 0.75, par: 'wing' }),
    // outer wingtip stage with glowing eyespot & trailing swallowtail streamer
    B(0.44, 0.04, 0.42, -0.46, 0, 0.04, UM_W2, { o: [-0.22, 0, 0.04], r: [0, -0.14, 0], t: PAT.plumes, e: 0.4, a: 'wingA2', par: 'wing', n: 'tip' }),
    B(0.42, 0.05, 0.07, 0, 0, 0, UM_RUFF, { o: [-0.22, 0.01, 0.24], r: [0, -0.14, 0], e: 0.35, par: 'tip' }),
    B(0.18, 0.05, 0.18, 0, 0, 0, UM_DARK, { o: [-0.20, 0.01, 0.02], par: 'tip' }),
    B(0.11, 0.06, 0.11, 0, 0, 0, UM_SPOT, { o: [-0.20, 0.01, 0.02], e: 0.95, par: 'tip' }),
    B(0.10, 0.03, 0.44, 0, 0, 0, UM_W2, { o: [-0.08, -0.01, -0.40], r: [0, 0.22, 0], t: PAT.plumes, e: 0.45, par: 'tip' }),
    B(0.07, 0.03, 0.22, 0, 0, 0, UM_TEAL, { o: [-0.14, -0.01, -0.66], r: [0, 0.26, 0], e: 0.85, par: 'tip' }),
  ]),
];

// ---- 4. Glowmaw (Sagāl) — bioluminescent cavern hound (h = 1.0) ----------------------------
const GM_HIDE = 0x203038, GM_DARK = 0x132028, GM_LIMB = 0x2b444c;
const GM_FIN = 0x2f8a86, GM_GLOW = 0x3fe6c8, GM_FANG = 0xc2fff2;
const glowmaw: Part[] = [
  // hunched muscular torso with breathing motion & dorsal fin ridge
  B(0.64, 0.52, 0.66, 0, 0.68, 0.22, GM_HIDE, { t: PAT.scales, a: 'breath', n: 'body' }),
  B(0.54, 0.42, 0.62, 0, -0.04, -0.52, GM_DARK, { t: PAT.scales, par: 'body' }),
  B(0.46, 0.14, 0.96, 0, -0.22, -0.18, GM_LIMB, { par: 'body' }),
  // glowing cyan-teal dorsal fin ridge along spine
  ...([
    [0.24, 0.30, 0.18, 0.36, -0.25], [0.28, 0.32, 0.16, 0.08, -0.35],
    [0.24, 0.26, 0.14, -0.20, -0.40], [0.18, 0.22, 0.12, -0.46, -0.45],
  ] as const).map(([h, l, w, z, rx]) => B(w * 0.5, h, l, 0, 0.30, z, GM_GLOW, { r: [rx, 0, 0], t: PAT.scales, e: 0.85, par: 'body' })),
  ...sym([
    B(0.05, 0.14, 0.36, -0.32, 0.02, 0.12, GM_FIN, { e: 0.55, par: 'body' }),
    B(0.05, 0.08, 0.26, -0.28, -0.02, -0.40, GM_GLOW, { e: 0.65, par: 'body' }),
  ]),
  // sculpted wolfish/reptilian head + hinged glowing-fanged lower jaw + swept ears
  B(0.48, 0.40, 0.48, 0, 0.74, 0.68, GM_HIDE, { t: PAT.scales, a: 'head', n: 'head' }),
  B(0.34, 0.20, 0.38, 0, 0, 0, GM_DARK, { o: [0, 0.01, 0.36], t: PAT.scales, par: 'head' }),
  B(0.28, 0.08, 0.12, 0, 0, 0, GM_FIN, { o: [0, 0.10, 0.50], e: 0.45, par: 'head' }),
  // hinged lower jaw with glowing fangs
  B(0.30, 0.11, 0.38, 0, -0.11, 0.14, GM_DARK, { o: [0, -0.02, 0.18], t: PAT.scales, a: 'jawB', par: 'head', n: 'jaw' }),
  B(0.18, 0.05, 0.24, 0, 0, 0, GM_GLOW, { o: [0, 0.03, 0.16], e: 0.85, par: 'jaw' }),
  ...sym([
    // upper & lower glowing fangs
    B(0.05, 0.11, 0.05, 0, 0, 0, GM_FANG, { o: [-0.11, -0.10, 0.46], e: 0.95, par: 'head' }),
    B(0.05, 0.09, 0.05, 0, 0, 0, GM_FANG, { o: [-0.10, 0.06, 0.32], e: 0.95, par: 'jaw' }),
    // piercing cyan eyes & heavy brow
    B(0.07, 0.09, 0.12, 0, 0, 0, GM_GLOW, { o: [-0.23, 0.07, 0.14], e: 1, par: 'head' }),
    B(0.09, 0.06, 0.18, 0, 0, 0, GM_DARK, { o: [-0.21, 0.14, 0.14], r: [0.18, 0, 0], par: 'head' }),
    // swept fin-ears
    B(0.10, 0.28, 0.14, -0.20, 0.18, -0.08, GM_FIN, { o: [-0.06, 0.10, -0.06], r: [-0.45, 0, 0.42], e: 0.5, a: 'earA', par: 'head' }),
    // articulated 2-segment forelegs
    B(0.18, 0.28, 0.20, -0.26, 0.48, 0.38, GM_LIMB, { o: [0, -0.12, 0], t: PAT.scales, a: 'legA', n: 'fl' }),
    B(0.14, 0.26, 0.15, 0, -0.22, 0, GM_DARK, { o: [0, -0.12, 0.02], t: PAT.scales, a: 'shinA', par: 'fl', n: 'fls' }),
    B(0.16, 0.08, 0.22, 0, 0, 0, GM_FIN, { o: [0, -0.22, 0.06], e: 0.4, par: 'fls' }),
    // articulated 2-segment hindlegs
    B(0.20, 0.28, 0.24, -0.25, 0.48, -0.38, GM_LIMB, { o: [0, -0.12, -0.02], t: PAT.scales, a: 'legB', n: 'hl' }),
    B(0.14, 0.26, 0.15, 0, -0.22, -0.04, GM_DARK, { o: [0, -0.12, 0.02], t: PAT.scales, a: 'shinB', par: 'hl', n: 'hls' }),
    B(0.16, 0.08, 0.22, 0, 0, 0, GM_FIN, { o: [0, -0.22, 0.06], e: 0.4, par: 'hls' }),
  ]),
  // bioluminescent 2-stage whip tail
  B(0.14, 0.13, 0.44, 0, 0.62, -0.60, GM_DARK, { o: [0, 0, -0.22], t: PAT.scales, a: 'tail', n: 'tail' }),
  B(0.06, 0.08, 0.38, 0, 0, 0, GM_GLOW, { o: [0, 0.07, -0.22], e: 0.8, par: 'tail' }),
  B(0.10, 0.09, 0.46, 0, 0, -0.42, GM_FIN, { o: [0, 0, -0.22], e: 0.6, a: 'tail2', par: 'tail', n: 'tail2' }),
  B(0.16, 0.06, 0.22, 0, 0, 0, GM_GLOW, { o: [0, 0, -0.48], e: 0.95, par: 'tail2' }),
];

// ---- 5. Rift Ray (Vihanga) — celestial sky-manta flyer (h = 0.5) ---------------------------
const RR_BODY = 0x3b4da8, RR_DEEP = 0x243072, RR_BELLY = 0xb8d0ff;
const RR_WING = 0x7494e8, RR_RIM = 0x9ab6ff, RR_STAR = 0xeef6ff, RR_GOLD = 0xffe8a0;
const rift_ray: Part[] = [
  // diamond-sculpted central body & pale celestial belly
  B(0.56, 0.20, 0.88, 0, 0.30, 0.02, RR_BODY, { t: PAT.scales }),
  B(0.42, 0.12, 0.72, 0, 0.22, 0.04, RR_BELLY, { t: PAT.scales }),
  B(0.36, 0.14, 0.36, 0, 0.31, 0.50, RR_DEEP, { t: PAT.scales }),
  // glowing celestial spine markings & dorsal fin keel
  B(0.12, 0.07, 0.76, 0, 0.41, 0.04, RR_RIM, { t: PAT.crystal, e: 0.8 }),
  B(0.06, 0.14, 0.44, 0, 0.45, -0.06, RR_STAR, { r: [-0.22, 0, 0], t: PAT.crystal, e: 0.95 }),
  B(0.14, 0.06, 0.14, 0, 0.42, 0.34, RR_GOLD, { r: [0, 0.79, 0], e: 0.9 }),
  B(0.12, 0.06, 0.12, 0, 0.42, 0.02, RR_GOLD, { r: [0, 0.79, 0], e: 0.9 }),
  ...sym([
    // wide-set radiant eyes & twin cephalic horn-fins
    B(0.08, 0.07, 0.10, -0.22, 0.34, 0.48, RR_STAR, { e: 1 }),
    B(0.10, 0.07, 0.36, -0.22, 0.30, 0.66, RR_DEEP, { r: [0, 0.18, 0], t: PAT.scales }),
    B(0.06, 0.05, 0.26, -0.26, 0.31, 0.84, RR_RIM, { r: [0, 0.26, 0], t: PAT.crystal, e: 0.85 }),
    // 3-stage undulating manta wings (wingA -> wingA2 -> wingA3)
    B(0.48, 0.08, 0.78, -0.26, 0.31, 0.04, RR_BODY, { o: [-0.24, 0, -0.02], t: PAT.scales, a: 'wingA', n: 'w1' }),
    B(0.48, 0.06, 0.12, 0, 0, 0, RR_RIM, { o: [-0.24, 0.02, 0.36], t: PAT.crystal, e: 0.75, par: 'w1' }),
    B(0.16, 0.05, 0.16, 0, 0, 0, RR_STAR, { o: [-0.24, 0.05, 0.02], r: [0, 0.79, 0], e: 0.85, par: 'w1' }),
    B(0.44, 0.06, 0.56, -0.46, 0, -0.06, RR_WING, { o: [-0.22, 0, -0.04], r: [0, 0.14, 0], t: PAT.scales, e: 0.25, a: 'wingA2', par: 'w1', n: 'w2' }),
    B(0.44, 0.05, 0.10, 0, 0, 0, RR_RIM, { o: [-0.22, 0.01, 0.24], r: [0, 0.14, 0], t: PAT.crystal, e: 0.85, par: 'w2' }),
    B(0.28, 0.04, 0.18, 0, 0, 0, RR_DEEP, { o: [-0.14, -0.01, -0.34], r: [0, 0.25, 0], par: 'w2' }),
    B(0.40, 0.04, 0.32, -0.42, 0, -0.10, RR_RIM, { o: [-0.20, 0, -0.06], r: [0, 0.24, 0], t: PAT.crystal, e: 0.7, a: 'wingA3', par: 'w2', n: 'w3' }),
    B(0.26, 0.04, 0.10, 0, 0, 0, RR_STAR, { o: [-0.24, 0.01, 0.08], r: [0, 0.24, 0], e: 0.95, par: 'w3' }),
  ]),
  // multi-jointed celestial whip tail (tail -> tail2)
  B(0.11, 0.09, 0.62, 0, 0.29, -0.42, RR_DEEP, { o: [0, 0, -0.31], t: PAT.scales, a: 'tail', n: 'tail' }),
  B(0.06, 0.06, 0.52, 0, 0, 0, RR_RIM, { o: [0, 0.05, -0.28], e: 0.75, par: 'tail' }),
  B(0.07, 0.06, 0.66, 0, 0, -0.60, RR_RIM, { o: [0, 0, -0.33], t: PAT.crystal, e: 0.75, a: 'tail2', par: 'tail', n: 'tail2' }),
  B(0.20, 0.04, 0.26, 0, 0, 0, RR_STAR, { o: [0, 0, -0.70], r: [0, 0.79, 0], t: PAT.crystal, e: 1, par: 'tail2' }),
];

// ---- 6. Shardling (Sakal) — faceless crystalline golem warrior (h = 1.7, NO par!) ----------
// Never use 0xf6a0f0, never use s[2] === 0.04, never use par!
const SH_MAIN = 0xd8d0f6, SH_ICE = 0xf0ecff, SH_DEEP = 0x8e80cc, SH_DARK = 0x5d509a;
const SH_CYAN = 0x78c8ff, SH_ROSE = 0xd684ec;
const shardling: Part[] = [
  // smooth faceless crystal head (MUST have a: 'head', NO o; crown sits at o[2] <= 0.02 < 0.19)
  B(0.38, 0.40, 0.38, 0, 1.44, 0, SH_ICE, { t: PAT.crystal, e: 0.3, a: 'head' }),
  // jagged crystal crown rising from top/back
  B(0.14, 0.36, 0.14, 0, 1.44, 0, SH_CYAN, { o: [0, 0.30, -0.04], r: [-0.20, 0.79, 0], t: PAT.crystal, e: 0.4, a: 'head' }),
  B(0.12, 0.28, 0.12, 0, 1.44, 0, SH_ROSE, { o: [-0.15, 0.24, -0.03], r: [-0.18, 0.4, 0.38], t: PAT.crystal, e: 0.38, a: 'head' }),
  B(0.12, 0.28, 0.12, 0, 1.44, 0, SH_ROSE, { o: [0.15, 0.24, -0.03], r: [-0.18, -0.4, -0.38], t: PAT.crystal, e: 0.38, a: 'head' }),
  B(0.24, 0.26, 0.12, 0, 1.44, 0, SH_DEEP, { o: [0, 0.08, -0.20], r: [-0.16, 0, 0], t: PAT.crystal, e: 0.28, a: 'head' }),
  // faceted angular crystal torso & luminous prism heart
  B(0.66, 0.50, 0.40, 0, 1.00, 0, SH_MAIN, { t: PAT.crystal, e: 0.26 }),
  B(0.46, 0.22, 0.34, 0, 0.78, 0, SH_DARK, { t: PAT.crystal, e: 0.25 }),
  B(0.20, 0.20, 0.14, 0, 1.04, 0.18, SH_CYAN, { r: [0, 0, 0.79], t: PAT.crystal, e: 0.4 }),
  B(0.42, 0.14, 0.36, 0, 1.24, -0.02, SH_DEEP, { t: PAT.crystal, e: 0.28 }),
  // floating halo-like back crystal prisms (a: 'bob')
  ...([
    [0, 1.56, -0.34, SH_CYAN, 0.14, 0.34, 0, 0],
    [-0.38, 1.44, -0.32, SH_ROSE, 0.12, 0.30, 0.45, 1.1],
    [0.38, 1.44, -0.32, SH_ROSE, 0.12, 0.30, -0.45, 2.2],
    [-0.50, 1.14, -0.28, SH_ICE, 0.11, 0.26, 0.82, 3.3],
    [0.50, 1.14, -0.28, SH_ICE, 0.11, 0.26, -0.82, 4.4],
  ] as const).map(([x, y, z, c, w, h, rz, ap]) =>
    B(w, h, w, x, y, z, c, { r: [-0.2, 0.79, rz], t: PAT.crystal, e: 0.4, a: 'bob', ap })),
  // symmetrical angular torso facets, shoulder spires, prismatic forearms & crystal legs (NO par!)
  ...sym([
    B(0.24, 0.30, 0.14, -0.22, 1.04, 0.16, SH_DEEP, { r: [0, -0.32, 0.12], t: PAT.crystal, e: 0.3 }),
    // tilted crystalline shoulder spires + faceted arms
    B(0.18, 0.42, 0.18, -0.46, 1.22, 0, SH_CYAN, { o: [-0.08, 0.16, 0], r: [0, 0.4, 0.42], t: PAT.crystal, e: 0.38, a: 'armA' }),
    B(0.24, 0.20, 0.24, -0.46, 1.22, 0, SH_DEEP, { o: [-0.02, 0.02, 0], r: [0, 0.3, 0.2], t: PAT.crystal, e: 0.3, a: 'armA' }),
    B(0.20, 0.30, 0.20, -0.46, 1.22, 0, SH_MAIN, { o: [0, -0.18, 0], t: PAT.crystal, e: 0.28, a: 'armA' }),
    B(0.24, 0.36, 0.26, -0.46, 1.22, 0, SH_ICE, { o: [-0.02, -0.44, 0.04], r: [0.12, 0.2, 0], t: PAT.crystal, e: 0.34, a: 'armA' }),
    B(0.14, 0.26, 0.20, -0.46, 1.22, 0, SH_ROSE, { o: [-0.05, -0.62, 0.10], r: [0.22, 0, 0.12], t: PAT.crystal, e: 0.4, a: 'armA' }),
    // angular leg crystals grounded at y = 0
    B(0.24, 0.36, 0.24, -0.20, 0.72, 0, SH_DEEP, { o: [0, -0.18, 0], t: PAT.crystal, e: 0.26, a: 'legA' }),
    B(0.20, 0.16, 0.16, -0.20, 0.72, 0, SH_CYAN, { o: [0, -0.34, 0.08], r: [0.25, 0.4, 0], t: PAT.crystal, e: 0.36, a: 'legA' }),
    B(0.22, 0.34, 0.22, -0.20, 0.72, 0, SH_MAIN, { o: [0, -0.52, 0], t: PAT.crystal, e: 0.28, a: 'legA' }),
    B(0.26, 0.10, 0.30, -0.20, 0.72, 0, SH_DARK, { o: [0, -0.67, 0.04], t: PAT.crystal, e: 0.25, a: 'legA' }),
  ]),
];

// ---- 7. Aether Wisp (Kajjot) — celestial astrolabe spirit (h = 0.6, glow: true) ------------
const AW_CORE = 0x6fc0f0, AW_ICE = 0xf4fcff, AW_RING = 0xd4eaff, AW_GOLD = 0xfff0b0, AW_MOTE = 0x9ce2ff;
const AW_CY = 0.50;
const aether_wisp: Part[] = [
  // faceted ice-blue diamond star core (a: 'pulse')
  B(0.26, 0.26, 0.26, 0, AW_CY, 0, AW_CORE, { r: [0.62, 0.79, 0], t: PAT.crystal, e: 1, a: 'pulse' }),
  B(0.20, 0.20, 0.20, 0, AW_CY, 0, AW_ICE, { r: [0, 0.79, 0.62], t: PAT.crystal, e: 1, a: 'pulse' }),
  B(0.50, 0.07, 0.07, 0, AW_CY, 0, 0xffffff, { e: 1, a: 'pulse' }),
  B(0.07, 0.50, 0.07, 0, AW_CY, 0, 0xffffff, { e: 1, a: 'pulse' }),
  B(0.07, 0.07, 0.50, 0, AW_CY, 0, 0xffffff, { e: 1, a: 'pulse' }),
  // outer sky-silver gyroscopic ring in XY plane (a: 'orbitX') + cardinal gold star-pins
  ...ring(8, (c, sn, i) => B(0.045, 0.27, 0.055, 0, AW_CY, 0, AW_RING, {
    o: [c * 0.35, sn * 0.35, 0], r: [0, 0, (i / 8) * 6.2832], t: PAT.crystal, e: 0.75, a: 'orbitX',
  })),
  ...ring(4, (c, sn) => B(0.08, 0.08, 0.08, 0, AW_CY, 0, AW_GOLD, {
    o: [c * 0.37, sn * 0.37, 0], r: [0.6, 0.6, 0], e: 1, a: 'orbitX',
  })),
  // inner counter-rotating gyroscopic ring in YZ plane (a: 'orbitY', k: -1) + polar pins
  ...ring(8, (c, sn, i) => B(0.05, 0.045, 0.23, 0, AW_CY, 0, mixCol(AW_RING, AW_CORE, 0.35), {
    o: [0, c * 0.29, sn * 0.29], r: [(i / 8) * 6.2832, 0, 0], t: PAT.crystal, e: 0.85, a: 'orbitY', k: -1,
  })),
  B(0.08, 0.08, 0.08, 0, AW_CY, 0, AW_GOLD, { o: [0, 0.31, 0], r: [0.6, 0.6, 0], e: 1, a: 'orbitY', k: -1 }),
  B(0.08, 0.08, 0.08, 0, AW_CY, 0, AW_GOLD, { o: [0, -0.31, 0], r: [0.6, 0.6, 0], e: 1, a: 'orbitY', k: -1 }),
  // 6 orbiting starlight motes (a: 'spin')
  ...ring(6, (_c, _sn, i) => B(0.08, 0.08, 0.08, 0, AW_CY, 0, i % 2 ? AW_MOTE : AW_ICE, {
    o: [0.46, Math.sin(i * 2.094) * 0.14, 0], r: [0.62, 0.79, 0], t: PAT.crystal, e: 0.95, a: 'spin', ap: i * 1.0472,
  })),
];

// ---- 8. Ashen Raider (Shūra) — sand-country desert warrior (h = 1.8, ZERO glow!) -----------
const AR_SKIN = 0xa8846a, AR_CRIM = 0x8a2a22, AR_CRIM2 = 0x641b16, AR_CLOTH = 0x4c4850;
const AR_IRON = 0x525560, AR_DARK = 0x353740, AR_LEATH = 0x765236, AR_STEEL = 0xc8ccd4, AR_BRASS = 0x9c7b42;
const ashen_raider: Part[] = [
  // torso tunic, leather-and-iron harness, diagonal sash, shoulder scarf, belt & pouch
  B(0.52, 0.60, 0.30, 0, 1.08, 0, AR_CLOTH, { t: PAT.streaks }),
  B(0.54, 0.34, 0.34, 0, 1.18, 0.01, AR_IRON, { t: PAT.plate }),
  B(0.12, 0.56, 0.36, 0, 1.12, 0.01, AR_LEATH, { r: [0, 0, 0.55], t: PAT.streaks }),
  B(0.56, 0.10, 0.34, 0, 1.35, 0.02, AR_CRIM, { t: PAT.streaks }),
  B(0.56, 0.09, 0.34, 0, 0.82, 0, AR_LEATH, { t: PAT.plate }),
  B(0.12, 0.10, 0.06, 0, 0.82, 0.18, AR_BRASS, { t: PAT.plate }),
  B(0.14, 0.16, 0.12, 0.24, 0.78, 0.12, dark(AR_LEATH, 0.8), { t: PAT.streaks }),
  B(0.18, 0.24, 0.07, -0.14, 0.68, 0.15, AR_CRIM2, { t: PAT.streaks }),
  // head, SAND_EYE dark eyes, desert face-wrap, crimson turban & tail drape
  B(0.38, 0.38, 0.38, 0, 1.56, 0, AR_SKIN, { a: 'head', n: 'head' }),
  B(0.40, 0.15, 0.40, 0, 0, 0, AR_CRIM2, { o: [0, -0.12, 0.01], t: PAT.streaks, par: 'head' }),
  B(0.44, 0.12, 0.44, 0, 0, 0, AR_CRIM, { o: [0, 0.15, 0], t: PAT.streaks, par: 'head' }),
  B(0.46, 0.10, 0.46, 0, 0, 0, AR_CRIM2, { o: [0, 0.21, -0.02], r: [-0.08, 0, 0], t: PAT.streaks, par: 'head' }),
  B(0.36, 0.09, 0.36, 0, 0, 0, AR_CRIM, { o: [0, 0.27, -0.02], t: PAT.streaks, par: 'head' }),
  B(0.10, 0.09, 0.06, 0, 0, 0, AR_IRON, { o: [0, 0.17, 0.22], t: PAT.plate, par: 'head' }),
  B(0.24, 0.44, 0.06, 0, 0.12, -0.22, AR_CRIM, { o: [0, -0.22, -0.02], t: PAT.streaks, a: 'cape', k: 0.55, par: 'head' }),
  ...sym([
    B(0.07, 0.06, 0.04, 0, 0, 0, SAND_EYE, { o: [-0.09, 0.02, 0.19], par: 'head' }),
    B(0.10, 0.04, 0.05, 0, 0, 0, 0x302016, { o: [-0.09, 0.07, 0.19], r: [0, 0, -0.14], par: 'head' }),
    // articulated arms (armA -> foreA)
    B(0.18, 0.32, 0.18, -0.35, 1.34, 0, AR_CLOTH, { o: [0, -0.15, 0], t: PAT.streaks, a: 'armA', n: 'arm' }),
    B(0.24, 0.12, 0.24, 0, 0, 0, AR_IRON, { o: [-0.02, 0.01, 0], r: [0, 0, 0.2], t: PAT.plate, par: 'arm' }),
    B(0.16, 0.32, 0.16, 0, -0.30, 0, AR_LEATH, { o: [0, -0.15, 0], t: PAT.plate, a: 'foreA', par: 'arm', n: 'fore' }),
    B(0.14, 0.10, 0.14, 0, 0, 0, AR_SKIN, { o: [0, -0.32, 0], par: 'fore' }),
    // articulated legs (legA -> shinA)
    B(0.20, 0.40, 0.20, -0.14, 0.78, 0, AR_DARK, { o: [0, -0.20, 0], t: PAT.streaks, a: 'legA', n: 'leg' }),
    B(0.18, 0.38, 0.18, 0, -0.38, 0, AR_LEATH, { o: [0, -0.19, 0], t: PAT.plate, a: 'shinA', par: 'leg', n: 'shin' }),
    B(0.20, 0.10, 0.26, 0, 0, 0, dark(AR_LEATH, 0.7), { o: [0, -0.35, 0.04], par: 'shin' }),
  ]),
  // curved desert scimitar held in foreA (par: 'fore')
  B(0.06, 0.06, 0.20, 0, -0.32, 0.04, AR_LEATH, { par: 'fore' }),
  B(0.16, 0.05, 0.06, 0, -0.32, 0.14, AR_BRASS, { par: 'fore' }),
  B(0.04, 0.09, 0.34, 0, -0.31, 0.32, AR_STEEL, { r: [-0.08, 0, 0], t: PAT.plate, par: 'fore' }),
  B(0.04, 0.10, 0.28, 0, -0.26, 0.60, AR_STEEL, { r: [-0.30, 0, 0], t: PAT.plate, par: 'fore' }),
  B(0.04, 0.07, 0.18, 0, -0.17, 0.78, 0xdce0e8, { r: [-0.52, 0, 0], par: 'fore' }),
];

// ---- 9. Ashen Hexer (Dāhaga) — hooded desert ash-mystic (h = 1.8, ZERO glow!) --------------
const AH_ROBE = 0x3a2a4a, AH_DARK = 0x241834, AH_MANTLE = 0x4e3866, AH_RUNE = 0x9c8ea8;
const AH_SASH = 0x7c2a28, AH_SKIN = 0x9c7c68, AH_WOOD = 0x523824, AH_IRON = 0x5c5e68;
const ashen_hexer: Part[] = [
  // ceremonial ash-purple robe, rune stole, mantle & crimson waist sash
  B(0.48, 0.62, 0.28, 0, 1.06, 0, AH_ROBE, { t: PAT.streaks }),
  B(0.24, 0.60, 0.06, 0, 1.04, 0.15, AH_RUNE, { t: PAT.runes }),
  B(0.64, 0.22, 0.36, 0, 1.32, -0.01, AH_MANTLE, { t: PAT.streaks }),
  B(0.52, 0.10, 0.32, 0, 0.82, 0, AH_SASH, { t: PAT.streaks }),
  B(0.14, 0.34, 0.06, 0.18, 0.64, 0.15, AH_SASH, { t: PAT.streaks }),
  // flowing split ceremonial cloak (cape)
  B(0.32, 0.86, 0.06, 0, 1.34, -0.18, AH_DARK, { o: [0, -0.43, 0], t: PAT.streaks, a: 'cape' }),
  // head, SAND_EYE dark eyes & tall peaked desert cowl
  B(0.36, 0.36, 0.36, 0, 1.56, 0, AH_SKIN, { a: 'head', n: 'head' }),
  B(0.42, 0.38, 0.14, 0, 0, 0, AH_DARK, { o: [0, 0.02, -0.14], t: PAT.streaks, par: 'head' }),
  B(0.44, 0.12, 0.44, 0, 0, 0, AH_DARK, { o: [0, 0.16, -0.01], t: PAT.streaks, par: 'head' }),
  B(0.34, 0.14, 0.36, 0, 0, 0, AH_ROBE, { o: [0, 0.24, -0.05], r: [-0.22, 0, 0], t: PAT.streaks, par: 'head' }),
  B(0.20, 0.16, 0.24, 0, 0, 0, AH_DARK, { o: [0, 0.32, -0.13], r: [-0.46, 0, 0], t: PAT.streaks, par: 'head' }),
  ...sym([
    B(0.06, 0.06, 0.04, 0, 0, 0, SAND_EYE, { o: [-0.08, 0.02, 0.18], par: 'head' }),
    B(0.08, 0.34, 0.32, 0, 0, 0, AH_DARK, { o: [-0.18, 0.01, -0.01], t: PAT.streaks, par: 'head' }),
    // split outer cloak wing panels
    B(0.22, 0.78, 0.06, -0.22, 1.32, -0.17, AH_MANTLE, { o: [0, -0.39, 0], r: [0, 0, 0.08], t: PAT.streaks, a: 'cape', ap: 0.4 }),
    // articulated sleeved arms (armA -> foreA)
    B(0.18, 0.32, 0.18, -0.33, 1.32, 0, AH_ROBE, { o: [0, -0.15, 0], t: PAT.streaks, a: 'armA', n: 'arm' }),
    B(0.20, 0.32, 0.20, 0, -0.30, 0, AH_MANTLE, { o: [0, -0.14, 0], t: PAT.runes, a: 'foreA', par: 'arm', n: 'fore' }),
    B(0.13, 0.09, 0.13, 0, 0, 0, AH_SKIN, { o: [0, -0.31, 0], par: 'fore' }),
    // articulated robed legs (legA -> shinA)
    B(0.20, 0.40, 0.20, -0.13, 0.78, 0, AH_DARK, { o: [0, -0.20, 0], t: PAT.streaks, a: 'legA', n: 'leg' }),
    B(0.17, 0.38, 0.17, 0, -0.38, 0, AH_ROBE, { o: [0, -0.19, 0], t: PAT.streaks, a: 'shinA', par: 'leg', n: 'shin' }),
    B(0.18, 0.08, 0.24, 0, 0, 0, 0x261d2e, { o: [0, -0.36, 0.04], par: 'shin' }),
  ]),
  // carved wooden/iron ash-staff held in foreA (ZERO glow!)
  B(0.06, 1.38, 0.06, 0, -0.28, 0.14, AH_WOOD, { o: [0, 0.12, 0.04], r: [0.22, 0, 0], t: PAT.streaks, par: 'fore' }),
  B(0.08, 0.14, 0.08, 0, -0.28, 0.14, AH_IRON, { o: [0, -0.54, -0.10], r: [0.22, 0, 0], t: PAT.plate, par: 'fore' }),
  B(0.07, 0.24, 0.07, 0, -0.28, 0.14, AH_IRON, { o: [-0.11, 0.80, 0.21], r: [0.22, 0, 0.35], t: PAT.plate, par: 'fore' }),
  B(0.07, 0.24, 0.07, 0, -0.28, 0.14, AH_IRON, { o: [0.11, 0.80, 0.21], r: [0.22, 0, -0.35], t: PAT.plate, par: 'fore' }),
  B(0.15, 0.15, 0.15, 0, -0.28, 0.14, 0x7a6886, { o: [0, 0.88, 0.22], r: [0.6, 0.79, 0], t: PAT.runes, par: 'fore' }),
  B(0.05, 0.26, 0.05, 0, -0.28, 0.14, AH_SASH, { o: [0, 0.56, 0.22], t: PAT.streaks, par: 'fore' }),
];

// ---- 10. Siege Brute (Bedaga) — heavy armored breaker (h = 1.95, ZERO glow!) ---------------
// Highest naive box top p[1] + o[1] + s[1]/2 is 1.91 (head), within 0.2 of 1.95!
const SB_IRON = 0x4a4c56, SB_DARK = 0x2e3038, SB_TRIM = 0x727684;
const SB_CRIM = 0x8a2a22, SB_CRIM2 = 0x5c1a16, SB_SKIN = 0x8e6e58, SB_WOOD = 0x6a4a2a;
const siege_brute: Part[] = [
  // broad banded chest cuirass, war belt, crimson surcoat & thick gorget
  B(0.76, 0.68, 0.44, 0, 1.16, 0, SB_IRON, { t: PAT.plate }),
  B(0.80, 0.16, 0.48, 0, 1.36, 0.01, SB_TRIM, { t: PAT.plate }),
  B(0.78, 0.14, 0.47, 0, 1.14, 0.01, SB_DARK, { t: PAT.plate }),
  B(0.74, 0.14, 0.46, 0, 0.94, 0.01, SB_TRIM, { t: PAT.plate }),
  B(0.32, 0.54, 0.07, 0, 1.00, 0.24, SB_CRIM, { t: PAT.streaks }),
  B(0.76, 0.11, 0.46, 0, 0.83, 0, SB_DARK, { t: PAT.plate }),
  B(0.50, 0.12, 0.42, 0, 1.49, 0.02, SB_DARK, { t: PAT.plate }),
  // rugged head (top = 1.70 + 0.21 = 1.91) + riveted iron kettle-helm (par: 'head')
  B(0.42, 0.42, 0.42, 0, 1.70, 0, SB_SKIN, { a: 'head', n: 'head' }),
  B(0.44, 0.12, 0.14, 0, 0, 0, 0x30221a, { o: [0, -0.14, 0.16], t: PAT.streaks, par: 'head' }),
  B(0.06, 0.16, 0.06, 0, 0, 0, SB_TRIM, { o: [0, 0.02, 0.22], t: PAT.plate, par: 'head' }),
  B(0.56, 0.07, 0.56, 0, 0, 0, SB_DARK, { o: [0, 0.12, 0], t: PAT.plate, par: 'head' }),
  B(0.46, 0.14, 0.46, 0, 0, 0, SB_IRON, { o: [0, 0.20, 0], t: PAT.plate, par: 'head' }),
  B(0.09, 0.07, 0.44, 0, 0, 0, SB_CRIM, { o: [0, 0.27, 0], t: PAT.plate, par: 'head' }),
  ...sym([
    B(0.07, 0.06, 0.04, 0, 0, 0, SAND_EYE, { o: [-0.10, 0.02, 0.21], par: 'head' }),
    B(0.11, 0.05, 0.06, 0, 0, 0, 0x2e2018, { o: [-0.10, 0.07, 0.21], r: [0, 0, -0.18], par: 'head' }),
    // hip armored tassets
    B(0.24, 0.26, 0.34, -0.34, 0.72, 0.02, SB_CRIM2, { r: [0, 0, 0.12], t: PAT.plate }),
    // broad riveted crimson-and-iron pauldrons + articulated heavy arms (armA -> foreA)
    B(0.26, 0.40, 0.26, -0.52, 1.44, 0, SB_DARK, { o: [0, -0.20, 0], t: PAT.plate, a: 'armA', n: 'arm' }),
    B(0.38, 0.22, 0.38, 0, 0, 0, SB_CRIM, { o: [-0.04, 0.06, 0], r: [0, 0, 0.18], t: PAT.plate, par: 'arm' }),
    B(0.42, 0.08, 0.40, 0, 0, 0, SB_TRIM, { o: [-0.04, 0.14, 0], r: [0, 0, 0.18], t: PAT.plate, par: 'arm' }),
    B(0.26, 0.42, 0.26, 0, -0.38, 0, SB_IRON, { o: [0, -0.20, 0], t: PAT.plate, a: 'foreA', par: 'arm', n: 'fore' }),
    B(0.28, 0.14, 0.28, 0, 0, 0, SB_DARK, { o: [0, -0.40, 0], t: PAT.plate, par: 'fore' }),
    // heavy articulated legs (legA -> shinA, grounded at y = 0)
    B(0.28, 0.42, 0.28, -0.21, 0.82, 0, SB_DARK, { o: [0, -0.21, 0], t: PAT.plate, a: 'legA', n: 'leg' }),
    B(0.26, 0.40, 0.26, 0, -0.40, 0, SB_IRON, { o: [0, -0.20, 0], t: PAT.plate, a: 'shinA', par: 'leg', n: 'shin' }),
    B(0.24, 0.14, 0.12, 0, 0, 0, SB_TRIM, { o: [0, -0.02, 0.12], t: PAT.plate, par: 'shin' }),
    B(0.30, 0.12, 0.36, 0, 0, 0, SB_DARK, { o: [0, -0.36, 0.04], t: PAT.plate, par: 'shin' }),
  ]),
  // massive iron-banded wooden siege maul / war-club in foreA (par: 'fore')
  B(0.12, 0.12, 0.96, 0, -0.42, 0.36, SB_WOOD, { t: PAT.streaks, par: 'fore' }),
  B(0.16, 0.16, 0.10, 0, -0.42, -0.12, SB_DARK, { t: PAT.plate, par: 'fore' }),
  B(0.34, 0.34, 0.44, 0, -0.42, 0.88, dark(SB_WOOD, 0.78), { t: PAT.streaks, par: 'fore' }),
  B(0.38, 0.38, 0.08, 0, -0.42, 0.74, SB_DARK, { t: PAT.plate, par: 'fore' }),
  B(0.38, 0.38, 0.08, 0, -0.42, 1.02, SB_DARK, { t: PAT.plate, par: 'fore' }),
  B(0.18, 0.18, 0.10, 0, -0.42, 1.13, SB_TRIM, { r: [0, 0, 0.79], t: PAT.plate, par: 'fore' }),
];

// ---- 11. Moonspawn (Chandasāvak) — faceless nocturnal deep-kind hunter (h = 1.9, NO par!) --
// Never use 0xfff0d0, never use s[2] === 0.04, never use par!
const MS_BODY = 0x1a142a, MS_VOID = 0x0e0a18, MS_MID = 0x2e224a, MS_VIO = 0x483272, MS_WISP = 0x7c64b4;
const moonspawn: Part[] = [
  // tall gaunt faceless dark head (MUST have a: 'head', NO o; horns sit at o[2] <= -0.04 < 0.17)
  B(0.34, 0.42, 0.34, 0, 1.62, 0.04, MS_MID, { t: PAT.streaks, a: 'head' }),
  B(0.22, 0.28, 0.10, 0, 1.62, 0.04, MS_VOID, { o: [0, 0.04, -0.18], t: PAT.streaks, a: 'head' }),
  // swept-back crescent horns behind head
  ...sym([
    B(0.08, 0.22, 0.08, 0, 1.62, 0.04, MS_VIO, { o: [-0.14, 0.20, -0.06], r: [-0.45, 0, 0.36], a: 'head' }),
    B(0.07, 0.24, 0.07, 0, 1.62, 0.04, MS_VIO, { o: [-0.24, 0.36, -0.14], r: [-0.55, 0, 0.12], a: 'head' }),
    B(0.05, 0.20, 0.05, 0, 1.62, 0.04, MS_WISP, { o: [-0.18, 0.50, -0.18], r: [-0.30, 0, -0.45], e: 0.25, a: 'head' }),
  ]),
  // gaunt hunched ribcage, narrow waist & jagged dorsal spines
  B(0.48, 0.50, 0.28, 0, 1.18, 0.02, MS_BODY, { r: [0.08, 0, 0], t: PAT.streaks }),
  B(0.32, 0.26, 0.22, 0, 0.90, 0, MS_VOID, { t: PAT.streaks }),
  B(0.10, 0.24, 0.12, 0, 1.38, -0.16, MS_VIO, { r: [-0.55, 0, 0] }),
  B(0.09, 0.20, 0.10, 0, 1.16, -0.18, MS_VIO, { r: [-0.65, 0, 0] }),
  B(0.08, 0.16, 0.09, 0, 0.96, -0.16, MS_WISP, { r: [-0.70, 0, 0], e: 0.2 }),
  // shredded night-cloak streamers (cape & tendril)
  B(0.34, 0.96, 0.06, 0, 1.38, -0.15, MS_VOID, { o: [0, -0.48, 0], t: PAT.streaks, a: 'cape' }),
  ...sym([
    B(0.18, 0.10, 0.06, -0.14, 1.24, 0.16, MS_MID, { r: [0, 0, -0.2] }),
    B(0.16, 0.09, 0.06, -0.12, 1.10, 0.15, MS_MID, { r: [0, 0, -0.15] }),
    // jagged curved violet-black shoulder spines
    B(0.14, 0.34, 0.12, -0.32, 1.44, -0.02, MS_MID, { r: [-0.25, 0, 0.52], t: PAT.streaks }),
    B(0.09, 0.26, 0.09, -0.44, 1.62, -0.08, MS_WISP, { r: [-0.35, 0, 0.32], e: 0.2 }),
    // shredded cloak & shadow tendrils
    B(0.14, 0.84, 0.05, -0.22, 1.36, -0.14, MS_BODY, { o: [0, -0.42, 0], r: [0, 0, 0.12], t: PAT.streaks, a: 'cape', ap: 0.5 }),
    B(0.08, 0.62, 0.05, -0.30, 1.24, -0.12, MS_VIO, { o: [0, -0.31, 0], a: 'tendril', ap: 1.2 }),
    // elongated predatory arms & shadow claws (shared armA/armB pivot, NO par)
    B(0.14, 0.46, 0.14, -0.34, 1.36, 0.02, MS_BODY, { o: [0, -0.22, 0.02], t: PAT.streaks, a: 'armA' }),
    B(0.13, 0.48, 0.13, -0.34, 1.36, 0.02, MS_VOID, { o: [-0.02, -0.64, 0.08], r: [-0.14, 0, 0], t: PAT.streaks, a: 'armA' }),
    B(0.05, 0.24, 0.05, -0.34, 1.36, 0.02, MS_WISP, { o: [-0.06, -0.94, 0.14], r: [-0.25, 0, 0.12], e: 0.28, a: 'armA' }),
    B(0.05, 0.26, 0.05, -0.34, 1.36, 0.02, MS_WISP, { o: [0.02, -0.96, 0.15], r: [-0.25, 0, -0.08], e: 0.28, a: 'armA' }),
    // slender shadow legs grounded at y = 0 (shared legA/legB pivot, NO par)
    B(0.16, 0.44, 0.16, -0.15, 0.86, 0, MS_BODY, { o: [0, -0.22, 0], t: PAT.streaks, a: 'legA' }),
    B(0.13, 0.42, 0.13, -0.15, 0.86, 0, MS_VOID, { o: [0, -0.62, 0], t: PAT.streaks, a: 'legA' }),
    B(0.15, 0.08, 0.24, -0.15, 0.86, 0, MS_MID, { o: [0, -0.82, 0.05], a: 'legA' }),
  ]),
];

// ---- 12. Lunar Howler (Ulūk) — moonlit nocturnal owl-raptor flyer (h = 0.6) ----------------
const LH_DARK = 0x221a36, LH_DEEP = 0x150f24, LH_PLUM = 0x3b2c5a;
const LH_GOLD = 0xfff0d0, LH_CREAM = 0xe4d2a4, LH_BEAK = 0x30263c;
const lunar_howler: Part[] = [
  // feathered owl-raptor torso & pale moon-gold speckled breast
  B(0.36, 0.30, 0.56, 0, 0.34, 0, LH_DARK, { t: PAT.plumes }),
  B(0.28, 0.22, 0.36, 0, 0.27, 0.12, LH_CREAM, { t: PAT.plumes }),
  B(0.32, 0.10, 0.46, 0, 0.47, -0.04, LH_DEEP, { t: PAT.plumes }),
  B(0.24, 0.18, 0.20, 0, 0.32, -0.32, LH_PLUM, { t: PAT.plumes }),
  // owl head, wide pale moon-gold facial disc, hooked beak, glowing eyes & tufted ear-plumes
  B(0.34, 0.30, 0.32, 0, 0.44, 0.30, LH_DARK, { t: PAT.plumes, a: 'head', n: 'head' }),
  B(0.34, 0.24, 0.08, 0, 0, 0, LH_CREAM, { o: [0, -0.01, 0.15], t: PAT.plumes, par: 'head' }),
  B(0.09, 0.09, 0.14, 0, 0, 0, LH_BEAK, { o: [0, -0.05, 0.22], r: [0.3, 0, 0], par: 'head' }),
  B(0.06, 0.09, 0.06, 0, 0, 0, LH_DEEP, { o: [0, -0.10, 0.26], par: 'head' }),
  // central fanned tail feather
  B(0.14, 0.04, 0.38, 0, 0.30, -0.36, LH_DARK, { o: [0, 0, -0.19], t: PAT.plumes, a: 'tail', n: 'tail' }),
  B(0.14, 0.05, 0.08, 0, 0, 0, LH_GOLD, { o: [0, 0, -0.38], e: 0.2, par: 'tail' }),
  ...sym([
    // fierce glowing eyes & dark owl brow tufts
    B(0.08, 0.08, 0.05, 0, 0, 0, LH_GOLD, { o: [-0.09, 0.02, 0.19], e: 1, par: 'head' }),
    B(0.12, 0.05, 0.07, 0, 0, 0, LH_DEEP, { o: [-0.10, 0.08, 0.19], r: [0, 0, -0.26], par: 'head' }),
    // tufted owl ear-plumes
    B(0.07, 0.20, 0.08, -0.13, 0.13, 0.02, LH_PLUM, { o: [-0.04, 0.08, -0.02], r: [-0.28, 0, 0.45], t: PAT.plumes, a: 'earA', par: 'head', n: 'ear' }),
    B(0.06, 0.08, 0.06, 0, 0, 0, LH_GOLD, { o: [-0.08, 0.18, -0.04], r: [-0.28, 0, 0.45], e: 0.25, par: 'ear' }),
    // tucked feathered legs & grasping talons (a: 'claw')
    B(0.11, 0.16, 0.12, -0.12, 0.22, -0.02, LH_CREAM, { o: [0, -0.08, 0], t: PAT.plumes, a: 'claw', n: 'claw' }),
    B(0.05, 0.05, 0.14, 0, 0, 0, LH_BEAK, { o: [-0.03, -0.18, 0.06], r: [0.35, -0.25, 0], par: 'claw' }),
    B(0.05, 0.05, 0.14, 0, 0, 0, LH_BEAK, { o: [0.03, -0.18, 0.06], r: [0.35, 0.25, 0], par: 'claw' }),
    // two-stage wide silent owl wings (wingA -> wingA2) with pale moon-gold barred wingtips
    B(0.46, 0.06, 0.44, -0.18, 0.38, 0.04, LH_DARK, { o: [-0.23, 0, -0.02], t: PAT.plumes, a: 'wingA', n: 'wing' }),
    B(0.46, 0.07, 0.10, 0, 0, 0, LH_DEEP, { o: [-0.23, 0.01, 0.19], par: 'wing' }),
    B(0.42, 0.05, 0.12, 0, 0, 0, LH_CREAM, { o: [-0.22, 0, -0.22], t: PAT.plumes, par: 'wing' }),
    B(0.46, 0.05, 0.36, -0.44, 0, -0.02, LH_PLUM, { o: [-0.23, 0, -0.02], t: PAT.plumes, a: 'wingA2', par: 'wing', n: 'tip' }),
    B(0.32, 0.04, 0.09, 0, 0, 0, LH_GOLD, { o: [-0.52, 0, 0.10], r: [0, -0.12, 0], t: PAT.plumes, e: 0.25, par: 'tip' }),
    B(0.36, 0.04, 0.09, 0, 0, 0, LH_GOLD, { o: [-0.54, 0, -0.01], t: PAT.plumes, e: 0.25, par: 'tip' }),
    B(0.30, 0.04, 0.09, 0, 0, 0, LH_GOLD, { o: [-0.48, 0, -0.12], r: [0, 0.18, 0], t: PAT.plumes, e: 0.2, par: 'tip' }),
    // fanned outer tail feathers
    B(0.12, 0.04, 0.34, 0, 0, 0, LH_PLUM, { o: [-0.12, 0, -0.16], r: [0, 0.30, 0], t: PAT.plumes, par: 'tail' }),
    B(0.11, 0.04, 0.08, 0, 0, 0, LH_GOLD, { o: [-0.18, 0, -0.32], r: [0, 0.30, 0], e: 0.2, par: 'tail' }),
  ]),
];

export const REALM_MODELS: Record<string, Part[]> = {
  sporeling,
  mycelid_knight,
  umbral_moth,
  glowmaw,
  rift_ray,
  shardling,
  aether_wisp,
  ashen_raider,
  ashen_hexer,
  siege_brute,
  moonspawn,
  lunar_howler,
};
