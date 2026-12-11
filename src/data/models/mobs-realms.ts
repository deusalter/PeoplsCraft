import { B, dark, mixCol, PAT, type Part, ring, SAND_EYE, sym } from './shared';

// Gloomroot Hollows, Skyrift Islands, and World Event creatures (Ashen marches + Dark Night).

// ---- 1. Sporeling (Kavak) — bioluminescent hollow-mushroom hopper (h = 0.8) ----------------
const SP_STEM = 0x3f8f86, SP_STEM2 = 0x286460, SP_PALE = 0x9bc8c2, SP_GILL = 0x8af0d8;
const SP_CAP1 = 0x6a3f9a, SP_CAP2 = 0x7e4eb2, SP_CAP3 = 0x9464c8, SP_RIM = 0x48266e, SP_SPOT = 0xe4b8ff;
const sporeling: Part[] = [
  // Flared mycelial root-base & plump fluted striped stem grounded at y = 0
  B(0.56, 0.08, 0.56, 0, 0.04, 0, SP_STEM2, { t: PAT.blotches, a: 'squash' }),
  ...ring(6, (c, sn) => B(0.12, 0.075, 0.19, c * 0.25, 0.038, sn * 0.25, SP_PALE, { r: [0, Math.atan2(c, sn), 0], t: PAT.streaks, a: 'squash' })),
  B(0.52, 0.26, 0.52, 0, 0.20, 0, SP_STEM, { t: PAT.bands, a: 'squash' }),
  B(0.44, 0.24, 0.44, 0, 0.20, 0, mixCol(SP_STEM, SP_STEM2, 0.4), { r: [0, 0.785, 0], t: PAT.bands, a: 'squash' }),
  B(0.46, 0.22, 0.46, 0, 0.42, 0, mixCol(SP_STEM, SP_PALE, 0.28), { t: PAT.bands, a: 'squash' }),
  // Glowing teal bioluminescent stem ribs, recessed dark eyes & cheek pores
  ...sym([
    B(0.065, 0.24, 0.10, -0.265, 0.24, 0.05, SP_GILL, { r: [0, 0, 0.12], e: 0.75, a: 'squash' }),
    B(0.06, 0.19, 0.085, -0.225, 0.24, -0.18, SP_GILL, { r: [0, -0.22, 0.12], e: 0.65, a: 'squash' }),
    B(0.105, 0.105, 0.04, -0.12, 0.38, 0.225, SP_STEM2, { a: 'squash' }),
    B(0.08, 0.085, 0.05, -0.12, 0.38, 0.235, 0x101018, { a: 'squash' }),
    B(0.03, 0.03, 0.055, -0.105, 0.405, 0.24, SP_GILL, { e: 0.9, a: 'squash' }),
    B(0.065, 0.05, 0.05, -0.195, 0.30, 0.225, SP_GILL, { e: 0.85, a: 'squash' }),
  ]),
  B(0.28, 0.07, 0.06, 0, 0.22, 0.255, SP_GILL, { e: 0.7, a: 'squash' }),
  // Fluted seafoam gill ring anchor + 4-tier undulating royal-purple spotted dome cap
  B(0.84, 0.08, 0.84, 0, 0.55, 0, SP_GILL, { t: PAT.bands, e: 0.85, a: 'squash', n: 'cap' }),
  ...ring(4, (_c, _s, i) => B(0.96, 0.045, 0.08, 0, 0.54, 0, mixCol(SP_GILL, SP_STEM, 0.35), { r: [0, i * 0.785, 0], e: 0.65, a: 'squash' })),
  B(1.06, 0.085, 1.06, 0, 0.61, 0, SP_RIM, { t: PAT.blotches, e: 0.18, a: 'squash' }),
  B(0.92, 0.08, 0.92, 0, 0.615, 0, SP_RIM, { r: [0, 0.785, 0], t: PAT.blotches, e: 0.2, a: 'squash' }),
  B(0.94, 0.11, 0.94, 0, 0.69, 0, SP_CAP1, { t: PAT.blotches, e: 0.28, a: 'squash' }),
  B(0.72, 0.10, 0.72, 0, 0.77, 0, SP_CAP2, { t: PAT.blotches, e: 0.32, a: 'squash' }),
  B(0.44, 0.075, 0.44, 0, 0.835, 0, SP_CAP3, { r: [0, 0.785, 0], t: PAT.blotches, e: 0.35, a: 'squash' }),
  // Tiny budding satellite shroom on cap flank
  B(0.08, 0.14, 0.08, -0.34, 0.78, -0.22, SP_PALE, { r: [-0.22, 0, 0.38], a: 'squash' }),
  B(0.22, 0.07, 0.22, -0.38, 0.85, -0.24, SP_CAP3, { r: [-0.22, 0.4, 0.38], t: PAT.blotches, e: 0.4, a: 'squash' }),
  // Raised luminous mushroom spore pustules across dome
  ...([
    [0.35, 0.72, 0.29, 0.14], [-0.36, 0.71, 0.19, 0.12], [0.23, 0.72, -0.35, 0.13], [-0.28, 0.72, -0.29, 0.15],
    [0.19, 0.80, 0.17, 0.11], [-0.20, 0.80, -0.13, 0.10], [0.02, 0.87, 0.04, 0.11],
  ] as const).map(([x, y, z, w]) => B(w, 0.055, w, x, y, z, SP_SPOT, { e: 0.9, a: 'squash' })),
  // Dangling luminous veil tendrils hanging from cap rim tipped with glowing spore-beads
  ...ring(6, (c, sn, i) => [
    B(0.05, 0.23, 0.05, c * 0.45, -0.02, sn * 0.45, 0x9a6ad0, { o: [0, -0.115, 0], e: 0.4, a: 'tendril', ap: i * 1.05, par: 'cap', n: 'vt' + i }),
    B(0.075, 0.075, 0.075, 0, 0, 0, SP_GILL, { o: [0, -0.24, 0], r: [0.4, 0.78, 0], e: 1.0, par: 'vt' + i }),
  ]).flat(),
];

// ---- 2. Mycelid Knight (Asikavak) — faceless fungal-armored warrior (h = 2.0, NO par!) -----
// Blade pieces on armA use 0x8af0d8 with o[0] = 0 and r[1] = r[2] = 0 so elder_knight mirrors them cleanly.
// Never use 0x4ae6b8, never use s[2] === 0.04, never use par!
const MK_ARM = 0x445464, MK_DARK = 0x2b3844, MK_TRIM = 0x62788c, MK_SKIN = 0xa8b4c8;
const MK_CAP = 0x6a3f9a, MK_CAP2 = 0x8454b8, MK_RIM = 0x48266e, MK_BLADE = 0x8af0d8, MK_SPOT = 0xdcb4ff;
const mycelid_knight: Part[] = [
  // Faceless pale fungal head (MUST have a: 'head', NO o; all other head boxes keep o[2] <= 0.05 < 0.20)
  B(0.40, 0.42, 0.40, 0, 1.62, 0, MK_SKIN, { t: PAT.blotches, a: 'head' }),
  // Overhanging wide-brimmed royal mushroom-cap helm dome, glowing radial gills & armored rear neck-lame
  B(0.66, 0.075, 0.60, 0, 1.62, 0, MK_BLADE, { o: [0, 0.195, -0.04], t: PAT.bands, e: 0.7, a: 'head' }),
  B(0.88, 0.095, 0.80, 0, 1.62, 0, MK_RIM, { o: [0, 0.255, -0.05], r: [-0.06, 0, 0], t: PAT.blotches, a: 'head' }),
  B(0.76, 0.135, 0.70, 0, 1.62, 0, MK_CAP, { o: [0, 0.345, -0.06], r: [-0.06, 0, 0], t: PAT.blotches, a: 'head' }),
  B(0.48, 0.11, 0.46, 0, 1.62, 0, MK_CAP2, { o: [0, 0.435, -0.07], r: [-0.08, 0.785, 0], t: PAT.blotches, a: 'head' }),
  B(0.38, 0.28, 0.12, 0, 1.62, 0, MK_DARK, { o: [0, 0.04, -0.22], r: [0.10, 0, 0], t: PAT.plate, a: 'head' }),
  B(0.13, 0.06, 0.13, 0, 1.62, 0, MK_SPOT, { o: [-0.25, 0.36, 0.03], r: [0, 0, 0.3], e: 0.75, a: 'head' }),
  B(0.13, 0.06, 0.13, 0, 1.62, 0, MK_SPOT, { o: [0.25, 0.36, 0.02], r: [0, 0, -0.3], e: 0.75, a: 'head' }),
  B(0.11, 0.06, 0.11, 0, 1.62, 0, MK_SPOT, { o: [0.02, 0.485, -0.07], e: 0.8, a: 'head' }),
  // V-tapered layered fungal breastplate, beveled gorget, waist belt, faulds & spore-shelf backpack
  B(0.66, 0.56, 0.38, 0, 1.14, 0, MK_DARK, { t: PAT.plate }),
  B(0.74, 0.34, 0.44, 0, 1.25, 0.02, MK_ARM, { r: [0.06, 0, 0], t: PAT.plate }),
  B(0.56, 0.16, 0.46, 0, 0.99, 0.02, MK_TRIM, { t: PAT.plate }),
  B(0.12, 0.38, 0.08, 0, 1.20, 0.235, MK_BLADE, { t: PAT.veins, e: 0.7 }),
  B(0.52, 0.13, 0.45, 0, 1.44, 0.01, MK_TRIM, { t: PAT.plate }),
  B(0.68, 0.10, 0.42, 0, 0.87, 0, MK_DARK, { t: PAT.plate }),
  B(0.26, 0.28, 0.08, 0, 0.74, 0.20, MK_CAP, { r: [-0.08, 0, 0], t: PAT.blotches }),
  B(0.18, 0.18, 0.06, 0, 0.75, 0.23, MK_RIM, { r: [-0.08, 0, 0], t: PAT.plate }),
  // Layered fungal shelf-mushroom backpack
  B(0.46, 0.44, 0.18, 0, 1.18, -0.26, MK_DARK, { t: PAT.blotches }),
  B(0.62, 0.095, 0.28, 0, 1.35, -0.33, MK_CAP, { r: [-0.24, 0, 0], t: PAT.blotches }),
  B(0.50, 0.085, 0.24, 0, 1.16, -0.35, MK_CAP2, { r: [-0.24, 0, 0], t: PAT.blotches }),
  B(0.38, 0.075, 0.20, 0, 0.98, -0.33, MK_RIM, { r: [-0.24, 0, 0], t: PAT.blotches }),
  B(0.42, 0.06, 0.18, 0, 1.29, -0.34, MK_BLADE, { e: 0.72 }),
  B(0.32, 0.055, 0.15, 0, 1.11, -0.35, MK_BLADE, { e: 0.65 }),
  ...sym([
    // Angled chest bevel plates & layered armored hip tassets
    B(0.18, 0.28, 0.14, -0.28, 1.24, 0.18, MK_TRIM, { r: [0.08, -0.32, 0.12], t: PAT.plate }),
    B(0.22, 0.24, 0.34, -0.30, 0.76, 0.02, MK_ARM, { r: [0, 0, 0.18], t: PAT.plate }),
    // Armored greaves with beveled knee cops, fungal shin crests & sabatons grounded at y = 0 (NO par)
    B(0.26, 0.42, 0.26, -0.20, 0.84, 0, MK_DARK, { o: [0, -0.21, 0], t: PAT.plate, a: 'legA' }),
    B(0.23, 0.15, 0.13, -0.20, 0.84, 0, MK_TRIM, { o: [0, -0.40, 0.12], r: [-0.16, 0, 0], t: PAT.plate, a: 'legA' }),
    B(0.28, 0.36, 0.28, -0.20, 0.84, 0, MK_ARM, { o: [0, -0.58, 0], t: PAT.plate, a: 'legA' }),
    B(0.11, 0.30, 0.09, -0.20, 0.84, 0, MK_CAP, { o: [-0.15, -0.56, 0], r: [0, 0, 0.12], t: PAT.blotches, a: 'legA' }),
    B(0.30, 0.12, 0.38, -0.20, 0.84, 0, MK_DARK, { o: [0, -0.78, 0.05], t: PAT.plate, a: 'legA' }),
    // Towering 3-tier sweeping mushroom pauldrons & beveled vambraces (shared armA/armB pivot, NO par)
    B(0.48, 0.11, 0.48, -0.46, 1.38, 0, MK_RIM, { o: [-0.04, 0.06, 0], r: [0, 0, 0.26], t: PAT.blotches, a: 'armA' }),
    B(0.38, 0.14, 0.40, -0.46, 1.38, 0, MK_CAP, { o: [-0.07, 0.16, 0], r: [0, 0, 0.30], t: PAT.blotches, a: 'armA' }),
    B(0.24, 0.09, 0.26, -0.46, 1.38, 0, MK_CAP2, { o: [-0.10, 0.24, 0], r: [0, 0, 0.34], t: PAT.blotches, a: 'armA' }),
    B(0.36, 0.06, 0.36, -0.46, 1.38, 0, 0x7ee6cc, { o: [-0.03, 0.01, 0], r: [0, 0, 0.26], e: 0.6, a: 'armA' }),
    B(0.22, 0.34, 0.22, -0.46, 1.38, 0, MK_DARK, { o: [0, -0.18, 0], t: PAT.plate, a: 'armA' }),
    B(0.24, 0.12, 0.12, -0.46, 1.38, 0, MK_TRIM, { o: [-0.08, -0.34, -0.06], r: [0.18, 0, 0.22], t: PAT.plate, a: 'armA' }),
    B(0.26, 0.36, 0.26, -0.46, 1.38, 0, MK_ARM, { o: [0, -0.50, 0.02], t: PAT.plate, a: 'armA' }),
    B(0.22, 0.12, 0.22, -0.46, 1.38, 0, MK_SKIN, { o: [0, -0.70, 0.03], t: PAT.blotches, a: 'armA' }),
  ]),
  // Armored outer forearm buckler on armB (o[2] = 0 so elder_knight's mirrored sword still sits cleanly in fist!)
  B(0.08, 0.42, 0.30, 0.46, 1.38, 0, MK_RIM, { o: [0.16, -0.48, 0], t: PAT.plate, a: 'armB' }),
  B(0.06, 0.28, 0.20, 0.46, 1.38, 0, MK_CAP2, { o: [0.20, -0.48, 0], t: PAT.blotches, a: 'armB' }),
  // Sculpted crystal-fungal greatsword on armA (all 0x8af0d8 parts centered on o[0]=0, r[1]=r[2]=0 for elder_knight mirroring)
  B(0.11, 0.11, 0.11, -0.46, 1.38, 0, MK_TRIM, { o: [0, -0.68, -0.12], t: PAT.plate, a: 'armA' }),
  B(0.09, 0.09, 0.26, -0.46, 1.38, 0, MK_DARK, { o: [0, -0.68, 0.04], a: 'armA' }),
  B(0.38, 0.10, 0.09, -0.46, 1.38, 0, MK_BLADE, { o: [0, -0.68, 0.20], t: PAT.crystal, e: 0.55, a: 'armA' }),
  B(0.065, 0.19, 0.84, -0.46, 1.38, 0, MK_BLADE, { o: [0, -0.68, 0.64], t: PAT.crystal, e: 0.7, a: 'armA' }),
  B(0.12, 0.08, 0.72, -0.46, 1.38, 0, MK_BLADE, { o: [0, -0.68, 0.60], t: PAT.crystal, e: 0.9, a: 'armA' }),
  B(0.055, 0.12, 0.28, -0.46, 1.38, 0, MK_BLADE, { o: [0, -0.68, 1.14], t: PAT.crystal, e: 0.95, a: 'armA' }),
  B(0.045, 0.07, 0.16, -0.46, 1.38, 0, MK_BLADE, { o: [0, -0.68, 1.32], t: PAT.crystal, e: 1.05, a: 'armA' }),
];

// ---- 3. Umbral Moth (Salaha) — eerie Hollow Luna-moth flyer (h = 0.5) ----------------------
const UM_BODY = 0x32224e, UM_DARK = 0x1e1334, UM_RUFF = 0x8e6ec2;
const UM_W1 = 0x5c3696, UM_W2 = 0x9c5cf4, UM_EYE = 0xf2e2ff, UM_SPOT = 0xecc8ff, UM_TEAL = 0x8af0d8;
const umbral_moth: Part[] = [
  // Plush velvet thorax, sculpted lavender mane collar & 4-segment glowing-banded abdomen
  B(0.28, 0.24, 0.34, 0, 0.34, 0.06, UM_BODY, { t: PAT.streaks, a: 'breath' }),
  B(0.36, 0.24, 0.16, 0, 0.36, 0.18, UM_RUFF, { r: [0.16, 0, 0], t: PAT.plumes, a: 'breath' }),
  B(0.24, 0.19, 0.22, 0, 0.31, -0.18, UM_DARK, { r: [-0.08, 0, 0], t: PAT.bands }),
  B(0.18, 0.15, 0.20, 0, 0.28, -0.36, UM_BODY, { r: [-0.14, 0, 0], t: PAT.bands }),
  B(0.12, 0.11, 0.16, 0, 0.25, -0.52, UM_RUFF, { r: [-0.22, 0, 0], e: 0.4 }),
  B(0.26, 0.045, 0.06, 0, 0.32, -0.20, UM_SPOT, { e: 0.55 }),
  B(0.20, 0.045, 0.055, 0, 0.29, -0.36, UM_TEAL, { e: 0.65 }),
  B(0.14, 0.04, 0.05, 0, 0.26, -0.50, UM_SPOT, { e: 0.6 }),
  // Head, glowing amethyst compound eyes, coiled proboscis & sweeping bipectinate antennae
  B(0.22, 0.20, 0.20, 0, 0.36, 0.30, UM_DARK, { t: PAT.streaks, a: 'head', n: 'head' }),
  B(0.05, 0.09, 0.09, 0, 0, 0, UM_RUFF, { o: [0, -0.11, 0.09], r: [0.55, 0, 0], par: 'head' }),
  B(0.04, 0.055, 0.055, 0, 0, 0, UM_TEAL, { o: [0, -0.14, 0.12], r: [1.1, 0, 0], e: 0.45, par: 'head' }),
  ...sym([
    B(0.075, 0.095, 0.095, 0, 0, 0, UM_EYE, { o: [-0.10, 0.02, 0.085], e: 1.05, par: 'head' }),
    B(0.04, 0.04, 0.28, -0.07, 0.09, 0.08, 0xc8a4f8, { o: [-0.085, 0.065, 0.13], r: [-0.36, -0.46, 0], e: 0.5, a: 'earA', par: 'head', n: 'ant' }),
    B(0.13, 0.032, 0.24, 0, 0, 0, UM_SPOT, { o: [-0.12, 0.085, 0.15], r: [-0.36, -0.46, 0.22], t: PAT.plumes, e: 0.6, par: 'ant' }),
    B(0.08, 0.03, 0.10, 0, 0, 0, UM_TEAL, { o: [-0.17, 0.13, 0.24], r: [-0.36, -0.46, 0.22], e: 0.85, par: 'ant' }),
    // Tucked fuzzy moth legs
    B(0.042, 0.13, 0.042, -0.10, 0.20, 0.11, UM_DARK, { r: [0.42, 0, 0.22] }),
    B(0.042, 0.13, 0.042, -0.10, 0.20, -0.03, UM_DARK, { r: [-0.32, 0, 0.22] }),
    // Two-stage sweeping Luna-moth wings + glowing crescent eyespots + twin swallowtail streamers
    B(0.48, 0.04, 0.40, -0.14, 0.36, 0.06, UM_W1, { o: [-0.24, 0, 0.02], t: PAT.plumes, e: 0.28, a: 'wingA', n: 'wing' }),
    B(0.50, 0.055, 0.085, 0, 0, 0, UM_DARK, { o: [-0.25, 0.01, 0.22], par: 'wing' }),
    B(0.38, 0.04, 0.36, 0, 0, 0, UM_W1, { o: [-0.20, -0.01, -0.27], r: [0, 0.16, 0], t: PAT.blotches, e: 0.28, par: 'wing' }),
    B(0.15, 0.055, 0.13, 0, 0, 0, UM_TEAL, { o: [-0.22, 0.01, -0.23], r: [0, 0.78, 0], e: 0.8, par: 'wing' }),
    // Outer wingtip stage with glowing violet-teal eyespot & trailing Luna swallowtail streamer
    B(0.46, 0.04, 0.44, -0.46, 0, 0.04, UM_W2, { o: [-0.23, 0, 0.04], r: [0, -0.15, 0], t: PAT.plumes, e: 0.45, a: 'wingA2', par: 'wing', n: 'tip' }),
    B(0.44, 0.05, 0.075, 0, 0, 0, UM_RUFF, { o: [-0.23, 0.01, 0.25], r: [0, -0.15, 0], e: 0.4, par: 'tip' }),
    B(0.20, 0.05, 0.20, 0, 0, 0, UM_DARK, { o: [-0.21, 0.01, 0.02], r: [0, 0.785, 0], par: 'tip' }),
    B(0.12, 0.06, 0.12, 0, 0, 0, UM_SPOT, { o: [-0.21, 0.012, 0.02], r: [0, 0.785, 0], e: 1.0, par: 'tip' }),
    B(0.10, 0.032, 0.48, 0, 0, 0, UM_W2, { o: [-0.08, -0.01, -0.42], r: [0, 0.22, 0], t: PAT.plumes, e: 0.5, par: 'tip' }),
    B(0.075, 0.035, 0.24, 0, 0, 0, UM_TEAL, { o: [-0.15, -0.01, -0.70], r: [0, 0.26, 0], e: 0.9, par: 'tip' }),
    B(0.12, 0.035, 0.12, 0, 0, 0, UM_EYE, { o: [-0.18, -0.008, -0.82], r: [0, 0.785, 0], e: 1.0, par: 'tip' }),
  ]),
];

// ---- 4. Glowmaw (Sagāl) — bioluminescent cavern drake-hound (h = 1.0) ----------------------
const GM_HIDE = 0x1e2e36, GM_DARK = 0x121e26, GM_LIMB = 0x2a444c;
const GM_FIN = 0x2e8e8a, GM_GLOW = 0x3ceec8, GM_FANG = 0xc8fff4;
const glowmaw: Part[] = [
  // Deep V-tapered armored reptilian torso with breathing motion & serrated dorsal fin ridge
  B(0.66, 0.52, 0.66, 0, 0.68, 0.22, GM_HIDE, { t: PAT.scales, a: 'breath', n: 'body' }),
  B(0.54, 0.42, 0.64, 0, -0.04, -0.52, GM_DARK, { r: [-0.08, 0, 0], t: PAT.scales, par: 'body' }),
  B(0.46, 0.14, 0.96, 0, -0.22, -0.18, GM_LIMB, { t: PAT.bands, par: 'body' }),
  // 5-spine serrated bioluminescent cyan-teal dorsal fin ridge marching down spine
  ...([
    [0.24, 0.26, 0.14, 0.42, -0.26], [0.30, 0.30, 0.16, 0.18, -0.34],
    [0.28, 0.28, 0.14, -0.08, -0.40], [0.22, 0.24, 0.12, -0.34, -0.45],
    [0.16, 0.20, 0.10, -0.56, -0.50],
  ] as const).map(([h, l, w, z, rx], i) => B(w * 0.5, h, l, 0, 0.30, z, i % 2 ? GM_GLOW : GM_FIN, { r: [rx, 0, 0], t: PAT.scales, e: i % 2 ? 0.9 : 0.7, par: 'body' })),
  ...sym([
    // Beveled flank gill-plates & glowing cyan gill vents
    B(0.08, 0.26, 0.44, -0.34, 0.04, 0.14, GM_DARK, { r: [0, 0, 0.20], t: PAT.scales, par: 'body' }),
    B(0.05, 0.14, 0.36, -0.345, 0.03, 0.14, GM_FIN, { e: 0.65, par: 'body' }),
    B(0.05, 0.08, 0.28, -0.29, -0.02, -0.40, GM_GLOW, { e: 0.72, par: 'body' }),
  ]),
  // Sculpted predator drake skull + brow-horns + hinged glowing-fanged lower jaw + swept fin-ears
  B(0.48, 0.40, 0.48, 0, 0.74, 0.68, GM_HIDE, { t: PAT.scales, a: 'head', n: 'head' }),
  B(0.36, 0.20, 0.40, 0, 0, 0, GM_DARK, { o: [0, 0.01, 0.36], t: PAT.scales, par: 'head' }),
  B(0.28, 0.08, 0.14, 0, 0, 0, GM_FIN, { o: [0, 0.105, 0.50], e: 0.5, par: 'head' }),
  B(0.24, 0.055, 0.28, 0, 0, 0, GM_GLOW, { o: [0, -0.075, 0.34], e: 0.85, par: 'head' }),
  // Hinged lower jaw with glowing throat & fangs
  B(0.32, 0.11, 0.40, 0, -0.11, 0.14, GM_DARK, { o: [0, -0.02, 0.18], t: PAT.scales, a: 'jawB', par: 'head', n: 'jaw' }),
  B(0.20, 0.05, 0.26, 0, 0, 0, GM_GLOW, { o: [0, 0.035, 0.17], e: 0.9, par: 'jaw' }),
  ...sym([
    // Interlocking upper & lower glowing crystal fangs (2 pairs upper + 1 lower)
    B(0.05, 0.12, 0.05, 0, 0, 0, GM_FANG, { o: [-0.115, -0.10, 0.48], e: 1.0, par: 'head' }),
    B(0.04, 0.085, 0.04, 0, 0, 0, GM_FANG, { o: [-0.135, -0.09, 0.34], e: 0.9, par: 'head' }),
    B(0.048, 0.10, 0.048, 0, 0, 0, GM_FANG, { o: [-0.105, 0.065, 0.33], e: 1.0, par: 'jaw' }),
    // Recessed piercing cyan eyes, heavy angled brow ridge & swept brow-horns
    B(0.08, 0.105, 0.14, 0, 0, 0, GM_DARK, { o: [-0.225, 0.07, 0.14], par: 'head' }),
    B(0.07, 0.085, 0.12, 0, 0, 0, GM_GLOW, { o: [-0.235, 0.07, 0.145], e: 1.1, par: 'head' }),
    B(0.10, 0.065, 0.20, 0, 0, 0, GM_DARK, { o: [-0.21, 0.145, 0.14], r: [0.20, 0, -0.14], par: 'head' }),
    B(0.07, 0.22, 0.08, 0, 0, 0, GM_LIMB, { o: [-0.20, 0.24, -0.02], r: [-0.62, 0, 0.34], t: PAT.scales, par: 'head' }),
    // Swept bioluminescent fin-ears
    B(0.10, 0.30, 0.15, -0.20, 0.18, -0.08, GM_FIN, { o: [-0.06, 0.10, -0.06], r: [-0.46, 0, 0.44], e: 0.55, a: 'earA', par: 'head' }),
    // Articulated 2-segment muscular forelegs with armored forearm fins & clawed paws (y = 0)
    B(0.19, 0.28, 0.21, -0.26, 0.48, 0.38, GM_LIMB, { o: [0, -0.12, 0], t: PAT.scales, a: 'legA', n: 'fl' }),
    B(0.145, 0.26, 0.155, 0, -0.22, 0, GM_DARK, { o: [0, -0.12, 0.02], t: PAT.scales, a: 'shinA', par: 'fl', n: 'fls' }),
    B(0.05, 0.18, 0.10, 0, 0, 0, GM_FIN, { o: [-0.08, -0.10, -0.06], r: [-0.35, 0, 0.25], e: 0.55, par: 'fls' }),
    B(0.165, 0.08, 0.23, 0, 0, 0, GM_FIN, { o: [0, -0.22, 0.06], e: 0.45, par: 'fls' }),
    B(0.032, 0.045, 0.08, 0, 0, 0, GM_FANG, { o: [-0.05, -0.24, 0.18], e: 0.7, par: 'fls' }),
    B(0.032, 0.045, 0.08, 0, 0, 0, GM_FANG, { o: [0.05, -0.24, 0.18], e: 0.7, par: 'fls' }),
    // Articulated 2-segment hindlegs grounded at y = 0
    B(0.21, 0.28, 0.25, -0.25, 0.48, -0.38, GM_LIMB, { o: [0, -0.12, -0.02], t: PAT.scales, a: 'legB', n: 'hl' }),
    B(0.145, 0.26, 0.155, 0, -0.22, -0.04, GM_DARK, { o: [0, -0.12, 0.02], t: PAT.scales, a: 'shinB', par: 'hl', n: 'hls' }),
    B(0.165, 0.08, 0.23, 0, 0, 0, GM_FIN, { o: [0, -0.22, 0.06], e: 0.45, par: 'hls' }),
  ]),
  // Bioluminescent 2-stage whip tail with dorsal fin & forked luminous tail-spade
  B(0.15, 0.135, 0.46, 0, 0.62, -0.60, GM_DARK, { o: [0, 0, -0.23], t: PAT.scales, a: 'tail', n: 'tail' }),
  B(0.06, 0.10, 0.40, 0, 0, 0, GM_GLOW, { o: [0, 0.08, -0.22], e: 0.85, par: 'tail' }),
  B(0.105, 0.095, 0.48, 0, 0, -0.44, GM_FIN, { o: [0, 0, -0.24], e: 0.65, a: 'tail2', par: 'tail', n: 'tail2' }),
  B(0.20, 0.055, 0.26, 0, 0, 0, GM_GLOW, { o: [0, 0, -0.52], r: [0, 0.785, 0], e: 1.0, par: 'tail2' }),
];

// ---- 5. Rift Ray (Vihanga) — celestial sky-manta flyer (h = 0.5) ---------------------------
const RR_BODY = 0x3b4da8, RR_DEEP = 0x222e6e, RR_BELLY = 0xb8d0ff;
const RR_WING = 0x7494e8, RR_RIM = 0x9cb8ff, RR_STAR = 0xeef6ff, RR_GOLD = 0xffe89c;
const rift_ray: Part[] = [
  // Hydrodynamic diamond-beveled central body & pale starlight belly
  B(0.56, 0.20, 0.88, 0, 0.30, 0.02, RR_BODY, { t: PAT.scales }),
  B(0.44, 0.12, 0.74, 0, 0.22, 0.04, RR_BELLY, { t: PAT.scales }),
  B(0.38, 0.14, 0.38, 0, 0.31, 0.50, RR_DEEP, { t: PAT.scales }),
  B(0.26, 0.06, 0.14, 0, 0.25, 0.66, RR_STAR, { e: 0.85 }),
  // Glowing celestial spine, constellation rune-plates & sweeping crystalline dorsal keel
  B(0.12, 0.075, 0.78, 0, 0.41, 0.04, RR_RIM, { t: PAT.runes, e: 0.85 }),
  B(0.06, 0.16, 0.48, 0, 0.46, -0.06, RR_STAR, { r: [-0.24, 0, 0], t: PAT.crystal, e: 1.0 }),
  B(0.045, 0.11, 0.28, 0, 0.43, -0.34, RR_RIM, { r: [-0.34, 0, 0], t: PAT.crystal, e: 0.85 }),
  B(0.15, 0.06, 0.15, 0, 0.425, 0.34, RR_GOLD, { r: [0, 0.785, 0], t: PAT.runes, e: 0.95 }),
  B(0.13, 0.06, 0.13, 0, 0.425, 0.02, RR_GOLD, { r: [0, 0.785, 0], t: PAT.runes, e: 0.95 }),
  B(0.10, 0.055, 0.10, 0, 0.415, -0.26, RR_GOLD, { r: [0, 0.785, 0], e: 0.85 }),
  ...sym([
    // Beveled dorsal carapace flank ridges
    B(0.12, 0.08, 0.68, -0.26, 0.36, 0.0, RR_DEEP, { r: [0, 0, 0.38], t: PAT.scales }),
    // Wide-set radiant star-eyes, dark brow ridge & twin curving 2-segment cephalic horn-fins
    B(0.10, 0.04, 0.12, -0.22, 0.385, 0.48, RR_DEEP, { r: [0, 0, -0.18] }),
    B(0.08, 0.07, 0.10, -0.22, 0.34, 0.48, RR_STAR, { e: 1.05 }),
    B(0.105, 0.07, 0.36, -0.22, 0.30, 0.66, RR_DEEP, { r: [0, 0.18, 0], t: PAT.scales }),
    B(0.065, 0.05, 0.28, -0.26, 0.31, 0.86, RR_RIM, { r: [0, 0.28, 0], t: PAT.crystal, e: 0.9 }),
    B(0.045, 0.04, 0.14, -0.22, 0.31, 1.00, RR_GOLD, { r: [0, -0.22, 0], t: PAT.crystal, e: 0.95 }),
    // 3-stage undulating manta wings (wingA -> wingA2 -> wingA3) with starlight chevrons
    B(0.50, 0.08, 0.80, -0.26, 0.31, 0.04, RR_BODY, { o: [-0.25, 0, -0.02], t: PAT.scales, a: 'wingA', n: 'w1' }),
    B(0.50, 0.06, 0.12, 0, 0, 0, RR_RIM, { o: [-0.25, 0.02, 0.37], t: PAT.crystal, e: 0.8, par: 'w1' }),
    B(0.18, 0.055, 0.18, 0, 0, 0, RR_STAR, { o: [-0.25, 0.05, 0.02], r: [0, 0.785, 0], t: PAT.crystal, e: 0.9, par: 'w1' }),
    B(0.10, 0.055, 0.10, 0, 0, 0, RR_GOLD, { o: [-0.25, 0.06, 0.02], r: [0, 0.785, 0], e: 1.0, par: 'w1' }),
    B(0.46, 0.06, 0.58, -0.46, 0, -0.06, RR_WING, { o: [-0.23, 0, -0.04], r: [0, 0.14, 0], t: PAT.scales, e: 0.28, a: 'wingA2', par: 'w1', n: 'w2' }),
    B(0.46, 0.05, 0.10, 0, 0, 0, RR_RIM, { o: [-0.23, 0.01, 0.25], r: [0, 0.14, 0], t: PAT.crystal, e: 0.9, par: 'w2' }),
    B(0.30, 0.04, 0.20, 0, 0, 0, RR_DEEP, { o: [-0.15, -0.01, -0.35], r: [0, 0.26, 0], par: 'w2' }),
    B(0.12, 0.045, 0.12, 0, 0, 0, RR_GOLD, { o: [-0.26, 0.04, -0.04], r: [0, 0.785, 0], e: 0.9, par: 'w2' }),
    B(0.42, 0.04, 0.34, -0.42, 0, -0.10, RR_RIM, { o: [-0.21, 0, -0.06], r: [0, 0.24, 0], t: PAT.crystal, e: 0.75, a: 'wingA3', par: 'w2', n: 'w3' }),
    B(0.28, 0.04, 0.11, 0, 0, 0, RR_STAR, { o: [-0.25, 0.01, 0.08], r: [0, 0.24, 0], e: 1.0, par: 'w3' }),
  ]),
  // Multi-jointed celestial whip tail (tail -> tail2) with dorsal crystal fin & star-blade tip
  B(0.115, 0.095, 0.64, 0, 0.29, -0.42, RR_DEEP, { o: [0, 0, -0.32], t: PAT.scales, a: 'tail', n: 'tail' }),
  B(0.06, 0.08, 0.54, 0, 0, 0, RR_RIM, { o: [0, 0.06, -0.29], t: PAT.crystal, e: 0.8, par: 'tail' }),
  B(0.075, 0.06, 0.68, 0, 0, -0.62, RR_RIM, { o: [0, 0, -0.34], t: PAT.crystal, e: 0.8, a: 'tail2', par: 'tail', n: 'tail2' }),
  B(0.22, 0.045, 0.28, 0, 0, 0, RR_STAR, { o: [0, 0, -0.72], r: [0, 0.785, 0], t: PAT.crystal, e: 1.05, par: 'tail2' }),
  B(0.11, 0.05, 0.14, 0, 0, 0, RR_GOLD, { o: [0, 0.01, -0.72], r: [0, 0.785, 0], e: 1.0, par: 'tail2' }),
];

// ---- 6. Shardling (Sakal) — faceless crystalline golem warrior (h = 1.7, NO par!) ----------
// Never use 0xf6a0f0, never use s[2] === 0.04, never use par!
const SH_MAIN = 0xd8d0f6, SH_ICE = 0xf0ecff, SH_DEEP = 0x8e80cc, SH_DARK = 0x594c96;
const SH_CYAN = 0x76ccff, SH_ROSE = 0xd480ec, SH_CORE = 0x9cf0ff;
const shardling: Part[] = [
  // Smooth faceless crystal head (MUST have a: 'head', NO o; crown sits at o[2] <= 0.02 < 0.19)
  B(0.38, 0.40, 0.38, 0, 1.44, 0, SH_ICE, { t: PAT.crystal, e: 0.32, a: 'head' }),
  // 5-spire sweeping asymmetric crystalline tiara behind/atop cranium
  B(0.14, 0.40, 0.14, 0, 1.44, 0, SH_CYAN, { o: [0, 0.32, -0.04], r: [-0.20, 0.785, 0], t: PAT.crystal, e: 0.55, a: 'head' }),
  B(0.12, 0.30, 0.12, 0, 1.44, 0, SH_ROSE, { o: [-0.15, 0.25, -0.03], r: [-0.18, 0.4, 0.40], t: PAT.crystal, e: 0.48, a: 'head' }),
  B(0.12, 0.30, 0.12, 0, 1.44, 0, SH_ROSE, { o: [0.15, 0.25, -0.03], r: [-0.18, -0.4, -0.40], t: PAT.crystal, e: 0.48, a: 'head' }),
  B(0.09, 0.22, 0.09, 0, 1.44, 0, SH_ICE, { o: [-0.22, 0.16, -0.09], r: [-0.28, 0.3, 0.68], t: PAT.crystal, e: 0.42, a: 'head' }),
  B(0.09, 0.22, 0.09, 0, 1.44, 0, SH_ICE, { o: [0.22, 0.16, -0.09], r: [-0.28, -0.3, -0.68], t: PAT.crystal, e: 0.42, a: 'head' }),
  B(0.26, 0.28, 0.12, 0, 1.44, 0, SH_DEEP, { o: [0, 0.08, -0.20], r: [-0.16, 0, 0], t: PAT.crystal, e: 0.3, a: 'head' }),
  // V-tapered faceted crystal torso & pulsing luminous prism heart-core
  B(0.66, 0.50, 0.40, 0, 1.00, 0, SH_MAIN, { t: PAT.crystal, e: 0.28 }),
  B(0.46, 0.22, 0.34, 0, 0.78, 0, SH_DARK, { t: PAT.crystal, e: 0.25 }),
  B(0.24, 0.24, 0.14, 0, 1.04, 0.17, SH_DEEP, { r: [0, 0, 0.785], t: PAT.crystal, e: 0.35 }),
  B(0.17, 0.17, 0.15, 0, 1.04, 0.20, SH_CORE, { r: [0, 0, 0.785], t: PAT.crystal, e: 0.85, a: 'pulse' }),
  B(0.44, 0.14, 0.38, 0, 1.24, -0.02, SH_DEEP, { t: PAT.crystal, e: 0.3 }),
  // 7 floating halo crystal prisms fanning behind shoulders (a: 'bob')
  ...([
    [0, 1.60, -0.36, SH_CYAN, 0.14, 0.38, 0, 0],
    [-0.36, 1.50, -0.34, SH_ROSE, 0.12, 0.32, 0.42, 0.9],
    [0.36, 1.50, -0.34, SH_ROSE, 0.12, 0.32, -0.42, 1.8],
    [-0.54, 1.24, -0.30, SH_ICE, 0.11, 0.28, 0.78, 2.7],
    [0.54, 1.24, -0.30, SH_ICE, 0.11, 0.28, -0.78, 3.6],
    [-0.44, 0.92, -0.28, SH_CYAN, 0.10, 0.24, 1.08, 4.5],
    [0.44, 0.92, -0.28, SH_CYAN, 0.10, 0.24, -1.08, 5.4],
  ] as const).map(([x, y, z, c, w, h, rz, ap]) =>
    B(w, h, w, x, y, z, c, { r: [-0.22, 0.785, rz], t: PAT.crystal, e: 0.55, a: 'bob', ap })),
  // Symmetrical angular torso facets, hip crystal skirts, shoulder spires, prism-blade forearms & legs (NO par!)
  ...sym([
    B(0.24, 0.32, 0.14, -0.23, 1.05, 0.16, SH_DEEP, { r: [0, -0.34, 0.14], t: PAT.crystal, e: 0.34 }),
    B(0.18, 0.24, 0.24, -0.26, 0.72, 0.02, SH_DEEP, { r: [0, 0.25, 0.24], t: PAT.crystal, e: 0.32 }),
    // Towering tilted crystalline shoulder spires + faceted prism-blade arms
    B(0.18, 0.46, 0.18, -0.46, 1.22, 0, SH_CYAN, { o: [-0.09, 0.18, 0], r: [0, 0.42, 0.44], t: PAT.crystal, e: 0.5, a: 'armA' }),
    B(0.12, 0.32, 0.12, -0.46, 1.22, 0, SH_ROSE, { o: [-0.18, 0.08, -0.06], r: [-0.22, 0.5, 0.78], t: PAT.crystal, e: 0.46, a: 'armA' }),
    B(0.24, 0.20, 0.24, -0.46, 1.22, 0, SH_DEEP, { o: [-0.02, 0.02, 0], r: [0, 0.3, 0.2], t: PAT.crystal, e: 0.32, a: 'armA' }),
    B(0.20, 0.30, 0.20, -0.46, 1.22, 0, SH_MAIN, { o: [0, -0.18, 0], t: PAT.crystal, e: 0.3, a: 'armA' }),
    B(0.24, 0.36, 0.26, -0.46, 1.22, 0, SH_ICE, { o: [-0.02, -0.44, 0.04], r: [0.12, 0.22, 0], t: PAT.crystal, e: 0.4, a: 'armA' }),
    B(0.14, 0.30, 0.22, -0.46, 1.22, 0, SH_ROSE, { o: [-0.05, -0.64, 0.11], r: [0.24, 0, 0.12], t: PAT.crystal, e: 0.55, a: 'armA' }),
    B(0.08, 0.22, 0.14, -0.46, 1.22, 0, SH_CYAN, { o: [-0.07, -0.78, 0.16], r: [0.30, 0, 0.14], t: PAT.crystal, e: 0.65, a: 'armA' }),
    // Angular leg crystals with protruding knee-prisms grounded at y = 0
    B(0.24, 0.36, 0.24, -0.20, 0.72, 0, SH_DEEP, { o: [0, -0.18, 0], t: PAT.crystal, e: 0.28, a: 'legA' }),
    B(0.20, 0.18, 0.18, -0.20, 0.72, 0, SH_CYAN, { o: [0, -0.34, 0.09], r: [0.28, 0.42, 0], t: PAT.crystal, e: 0.48, a: 'legA' }),
    B(0.22, 0.34, 0.22, -0.20, 0.72, 0, SH_MAIN, { o: [0, -0.52, 0], t: PAT.crystal, e: 0.3, a: 'legA' }),
    B(0.26, 0.10, 0.32, -0.20, 0.72, 0, SH_DARK, { o: [0, -0.67, 0.05], t: PAT.crystal, e: 0.26, a: 'legA' }),
  ]),
];

// ---- 7. Aether Wisp (Kajjot) — celestial astrolabe spirit (h = 0.6, glow: true) ------------
const AW_CORE = 0x6fc0f0, AW_ICE = 0xf4fcff, AW_RING = 0xd4eaff, AW_GOLD = 0xfff0aa, AW_MOTE = 0x9ce2ff;
const AW_CY = 0.50;
const aether_wisp: Part[] = [
  // Multi-faceted ice-blue diamond star core + 3-axis celestial starburst (a: 'pulse')
  B(0.26, 0.26, 0.26, 0, AW_CY, 0, AW_CORE, { r: [0.62, 0.785, 0], t: PAT.crystal, e: 1.05, a: 'pulse' }),
  B(0.20, 0.20, 0.20, 0, AW_CY, 0, AW_ICE, { r: [0, 0.785, 0.62], t: PAT.crystal, e: 1.15, a: 'pulse' }),
  B(0.52, 0.065, 0.065, 0, AW_CY, 0, 0xffffff, { e: 1.15, a: 'pulse' }),
  B(0.065, 0.52, 0.065, 0, AW_CY, 0, 0xffffff, { e: 1.15, a: 'pulse' }),
  B(0.065, 0.065, 0.52, 0, AW_CY, 0, 0xffffff, { e: 1.15, a: 'pulse' }),
  // Outer sky-silver gyroscopic astrolabe ring in XY plane (a: 'orbitX') + gilded compass spikes
  ...ring(8, (c, sn, i) => B(0.045, 0.27, 0.055, 0, AW_CY, 0, AW_RING, {
    o: [c * 0.35, sn * 0.35, 0], r: [0, 0, (i / 8) * 6.2832], t: PAT.crystal, e: 0.78, a: 'orbitX',
  })),
  ...ring(4, (c, sn, i) => B(0.075, 0.14, 0.075, 0, AW_CY, 0, AW_GOLD, {
    o: [c * 0.40, sn * 0.40, 0], r: [0, 0.785, i * 1.5708 - 1.5708], t: PAT.crystal, e: 1.05, a: 'orbitX',
  })),
  // Inner counter-rotating meridian ring in YZ plane (a: 'orbitY', k: -1) + polar finials
  ...ring(8, (c, sn, i) => B(0.05, 0.045, 0.23, 0, AW_CY, 0, mixCol(AW_RING, AW_CORE, 0.35), {
    o: [0, c * 0.29, sn * 0.29], r: [(i / 8) * 6.2832, 0, 0], t: PAT.crystal, e: 0.85, a: 'orbitY', k: -1,
  })),
  B(0.08, 0.11, 0.08, 0, AW_CY, 0, AW_GOLD, { o: [0, 0.33, 0], r: [0, 0.785, 0], e: 1.05, a: 'orbitY', k: -1 }),
  B(0.08, 0.11, 0.08, 0, AW_CY, 0, AW_GOLD, { o: [0, -0.33, 0], r: [0, 0.785, 0], e: 1.05, a: 'orbitY', k: -1 }),
  // Tilted floating rune-plate arc (a: 'orbitZ')
  ...ring(4, (c, sn, i) => B(0.14, 0.04, 0.07, 0, AW_CY, 0, AW_GOLD, {
    o: [c * 0.42, 0, sn * 0.42], r: [0.35, -i * 1.5708, 0.35], t: PAT.runes, e: 0.85, a: 'orbitZ',
  })),
  // 6 orbiting faceted starlight motes (a: 'spin')
  ...ring(6, (_c, _sn, i) => B(0.08, 0.08, 0.08, 0, AW_CY, 0, i % 2 ? AW_MOTE : AW_ICE, {
    o: [0.47, Math.sin(i * 2.094) * 0.14, 0], r: [0.62, 0.785, 0], t: PAT.crystal, e: 1.0, a: 'spin', ap: i * 1.0472,
  })),
];

// ---- 8. Ashen Raider (Shūra) — sand-country desert warrior (h = 1.8, ZERO glow!) -----------
const AR_SKIN = 0xa8846a, AR_CRIM = 0x8c2a22, AR_CRIM2 = 0x621a16, AR_CLOTH = 0x4c4850;
const AR_IRON = 0x545864, AR_DARK = 0x343640, AR_LEATH = 0x765236, AR_STEEL = 0xc8ccd4, AR_BRASS = 0xa68244;
const ashen_raider: Part[] = [
  // V-tapered desert lamellar cuirass, cross-bandolier, crimson shoulder scarf, belt & hip pouch
  B(0.50, 0.60, 0.30, 0, 1.08, 0, AR_CLOTH, { t: PAT.streaks }),
  B(0.56, 0.36, 0.35, 0, 1.19, 0.01, AR_IRON, { r: [0.04, 0, 0], t: PAT.plate }),
  B(0.46, 0.12, 0.36, 0, 1.01, 0.01, AR_DARK, { t: PAT.plate }),
  B(0.11, 0.58, 0.37, 0, 1.12, 0.01, AR_LEATH, { r: [0, 0, 0.55], t: PAT.streaks }),
  B(0.06, 0.16, 0.05, -0.14, 1.18, 0.19, AR_STEEL, { r: [0, 0, 0.55], t: PAT.plate }),
  B(0.58, 0.11, 0.36, 0, 1.36, 0.02, AR_CRIM, { r: [0.08, 0, 0], t: PAT.streaks }),
  B(0.56, 0.095, 0.35, 0, 0.82, 0, AR_LEATH, { t: PAT.plate }),
  B(0.13, 0.105, 0.06, 0, 0.82, 0.185, AR_BRASS, { t: PAT.plate }),
  B(0.14, 0.16, 0.12, 0.24, 0.78, 0.12, dark(AR_LEATH, 0.78), { t: PAT.streaks }),
  B(0.20, 0.28, 0.07, -0.14, 0.66, 0.15, AR_CRIM2, { r: [-0.08, 0, 0], t: PAT.streaks }),
  // Sculpted head, SAND_EYE dark eyes, desert face-wrap, multi-fold crimson turban, crest pin & tail drape
  B(0.38, 0.38, 0.38, 0, 1.56, 0, AR_SKIN, { a: 'head', n: 'head' }),
  B(0.41, 0.16, 0.41, 0, 0, 0, AR_CRIM2, { o: [0, -0.115, 0.015], t: PAT.streaks, par: 'head' }),
  B(0.45, 0.12, 0.45, 0, 0, 0, AR_CRIM, { o: [0, 0.15, 0], r: [-0.04, 0, 0.04], t: PAT.streaks, par: 'head' }),
  B(0.48, 0.10, 0.47, 0, 0, 0, AR_CRIM2, { o: [0, 0.215, -0.02], r: [-0.09, 0, -0.04], t: PAT.streaks, par: 'head' }),
  B(0.38, 0.095, 0.38, 0, 0, 0, AR_CRIM, { o: [0, 0.275, -0.02], t: PAT.streaks, par: 'head' }),
  B(0.11, 0.11, 0.06, 0, 0, 0, AR_IRON, { o: [0, 0.175, 0.23], r: [0, 0, 0.785], t: PAT.plate, par: 'head' }),
  B(0.06, 0.06, 0.065, 0, 0, 0, AR_BRASS, { o: [0, 0.175, 0.235], r: [0, 0, 0.785], par: 'head' }),
  B(0.24, 0.46, 0.06, 0, 0.12, -0.22, AR_CRIM, { o: [0, -0.23, -0.02], t: PAT.streaks, a: 'cape', k: 0.55, par: 'head' }),
  ...sym([
    // Angled lamellar hip tassets
    B(0.16, 0.22, 0.28, -0.26, 0.73, 0.02, AR_IRON, { r: [0, 0, 0.18], t: PAT.plate }),
    // Dark human eyes & fierce furrowed brows
    B(0.07, 0.06, 0.04, 0, 0, 0, SAND_EYE, { o: [-0.09, 0.02, 0.19], par: 'head' }),
    B(0.105, 0.04, 0.05, 0, 0, 0, 0x302016, { o: [-0.09, 0.072, 0.192], r: [0, 0, -0.16], par: 'head' }),
    // Articulated arms (armA -> foreA) with layered iron pauldrons & studded bracers
    B(0.18, 0.32, 0.18, -0.35, 1.34, 0, AR_CLOTH, { o: [0, -0.15, 0], t: PAT.streaks, a: 'armA', n: 'arm' }),
    B(0.26, 0.13, 0.26, 0, 0, 0, AR_IRON, { o: [-0.025, 0.02, 0], r: [0, 0, 0.24], t: PAT.plate, par: 'arm' }),
    B(0.22, 0.07, 0.24, 0, 0, 0, AR_BRASS, { o: [-0.05, -0.06, 0], r: [0, 0, 0.18], t: PAT.plate, par: 'arm' }),
    B(0.165, 0.32, 0.165, 0, -0.30, 0, AR_LEATH, { o: [0, -0.15, 0], t: PAT.plate, a: 'foreA', par: 'arm', n: 'fore' }),
    B(0.18, 0.06, 0.18, 0, 0, 0, AR_BRASS, { o: [0, -0.22, 0], t: PAT.plate, par: 'fore' }),
    B(0.14, 0.10, 0.14, 0, 0, 0, AR_SKIN, { o: [0, -0.32, 0], par: 'fore' }),
    // Articulated legs (legA -> shinA) with knee cops, leather puttees & upturned desert boots (y = 0)
    B(0.20, 0.40, 0.20, -0.14, 0.78, 0, AR_DARK, { o: [0, -0.20, 0], t: PAT.streaks, a: 'legA', n: 'leg' }),
    B(0.18, 0.38, 0.18, 0, -0.38, 0, AR_LEATH, { o: [0, -0.19, 0], t: PAT.plate, a: 'shinA', par: 'leg', n: 'shin' }),
    B(0.16, 0.10, 0.10, 0, 0, 0, AR_IRON, { o: [0, -0.02, 0.09], r: [-0.14, 0, 0], t: PAT.plate, par: 'shin' }),
    B(0.20, 0.10, 0.27, 0, 0, 0, dark(AR_LEATH, 0.7), { o: [0, -0.35, 0.045], par: 'shin' }),
  ]),
  // Curved desert shamshir/scimitar held in foreA (par: 'fore')
  B(0.07, 0.07, 0.07, 0, -0.32, -0.08, AR_BRASS, { r: [0, 0, 0.785], par: 'fore' }),
  B(0.06, 0.06, 0.22, 0, -0.32, 0.04, AR_LEATH, { par: 'fore' }),
  B(0.18, 0.055, 0.07, 0, -0.32, 0.15, AR_BRASS, { t: PAT.plate, par: 'fore' }),
  B(0.042, 0.10, 0.36, 0, -0.31, 0.34, AR_STEEL, { r: [-0.08, 0, 0], t: PAT.plate, par: 'fore' }),
  B(0.042, 0.11, 0.30, 0, -0.26, 0.62, AR_STEEL, { r: [-0.30, 0, 0], t: PAT.plate, par: 'fore' }),
  B(0.04, 0.075, 0.20, 0, -0.16, 0.81, 0xdce0e8, { r: [-0.54, 0, 0], par: 'fore' }),
  // Strapped iron-rimmed wooden desert buckler on off-hand foreB
  B(0.065, 0.34, 0.34, 0.12, -0.20, 0.04, AR_LEATH, { r: [0.785, 0, 0], t: PAT.plate, par: 'fore' + "'" }),
  B(0.075, 0.14, 0.14, 0.14, -0.20, 0.04, AR_BRASS, { r: [0.785, 0, 0], t: PAT.plate, par: 'fore' + "'" }),
];

// ---- 9. Ashen Hexer (Dāhaga) — hooded desert ash-mystic (h = 1.8, ZERO glow!) --------------
const AH_ROBE = 0x3a2a4a, AH_DARK = 0x221632, AH_MANTLE = 0x523a6c, AH_RUNE = 0x9e90aa;
const AH_SASH = 0x7e2a28, AH_SKIN = 0x9c7c68, AH_WOOD = 0x523824, AH_IRON = 0x5c5e68, AH_BRASS = 0x9e7d44;
const ashen_hexer: Part[] = [
  // Ceremonial ash-purple robe, carved rune stole, layered mantle, crimson waist sash & hanging censer charm
  B(0.48, 0.62, 0.28, 0, 1.06, 0, AH_ROBE, { t: PAT.streaks }),
  B(0.24, 0.60, 0.06, 0, 1.04, 0.15, AH_RUNE, { t: PAT.runes }),
  B(0.66, 0.22, 0.38, 0, 1.32, -0.01, AH_MANTLE, { r: [0.05, 0, 0], t: PAT.streaks }),
  B(0.56, 0.07, 0.40, 0, 1.22, 0.0, AH_BRASS, { t: PAT.runes }),
  B(0.52, 0.10, 0.33, 0, 0.82, 0, AH_SASH, { t: PAT.streaks }),
  B(0.14, 0.36, 0.06, 0.18, 0.64, 0.15, AH_SASH, { r: [-0.08, 0, 0], t: PAT.streaks }),
  B(0.08, 0.14, 0.08, -0.22, 0.78, 0.12, AH_BRASS, { o: [0, -0.07, 0], r: [0, 0.785, 0], t: PAT.plate, a: 'sway', k: 0.45 }),
  // Flowing split ceremonial cloak (cape)
  B(0.32, 0.88, 0.06, 0, 1.34, -0.18, AH_DARK, { o: [0, -0.44, 0], t: PAT.streaks, a: 'cape' }),
  // Head, SAND_EYE dark eyes, lower ash-veil & 5-tier swept peaked desert cowl
  B(0.36, 0.36, 0.36, 0, 1.56, 0, AH_SKIN, { a: 'head', n: 'head' }),
  B(0.38, 0.12, 0.38, 0, 0, 0, AH_ROBE, { o: [0, -0.11, 0.015], t: PAT.streaks, par: 'head' }),
  B(0.42, 0.38, 0.14, 0, 0, 0, AH_DARK, { o: [0, 0.02, -0.14], t: PAT.streaks, par: 'head' }),
  B(0.46, 0.12, 0.46, 0, 0, 0, AH_DARK, { o: [0, 0.16, -0.01], t: PAT.streaks, par: 'head' }),
  B(0.47, 0.04, 0.46, 0, 0, 0, AH_BRASS, { o: [0, 0.11, 0.02], par: 'head' }),
  B(0.36, 0.14, 0.38, 0, 0, 0, AH_ROBE, { o: [0, 0.24, -0.05], r: [-0.22, 0, 0], t: PAT.streaks, par: 'head' }),
  B(0.22, 0.16, 0.26, 0, 0, 0, AH_DARK, { o: [0, 0.32, -0.14], r: [-0.48, 0, 0], t: PAT.streaks, par: 'head' }),
  B(0.12, 0.14, 0.16, 0, 0, 0, AH_MANTLE, { o: [0, 0.37, -0.25], r: [-0.78, 0, 0], t: PAT.streaks, par: 'head' }),
  ...sym([
    B(0.06, 0.06, 0.04, 0, 0, 0, SAND_EYE, { o: [-0.08, 0.02, 0.18], par: 'head' }),
    B(0.09, 0.35, 0.34, 0, 0, 0, AH_DARK, { o: [-0.185, 0.01, -0.01], r: [0, 0, 0.06], t: PAT.streaks, par: 'head' }),
    // Angled shoulder mantle flaps & split outer cloak wing panels
    B(0.20, 0.16, 0.34, -0.33, 1.32, 0, AH_MANTLE, { r: [0, 0, 0.26], t: PAT.runes }),
    B(0.22, 0.80, 0.06, -0.22, 1.32, -0.17, AH_MANTLE, { o: [0, -0.40, 0], r: [0, 0, 0.08], t: PAT.streaks, a: 'cape', ap: 0.4 }),
    // Articulated wide-sleeved arms (armA -> foreA) with rune-embroidered flared cuffs & bronze bangles
    B(0.18, 0.32, 0.18, -0.33, 1.32, 0, AH_ROBE, { o: [0, -0.15, 0], t: PAT.streaks, a: 'armA', n: 'arm' }),
    B(0.21, 0.32, 0.21, 0, -0.30, 0, AH_MANTLE, { o: [0, -0.14, 0], t: PAT.runes, a: 'foreA', par: 'arm', n: 'fore' }),
    B(0.23, 0.06, 0.23, 0, 0, 0, AH_BRASS, { o: [0, -0.25, 0], t: PAT.plate, par: 'fore' }),
    B(0.13, 0.09, 0.13, 0, 0, 0, AH_SKIN, { o: [0, -0.31, 0], par: 'fore' }),
    // Articulated robed legs (legA -> shinA) grounded at y = 0
    B(0.20, 0.40, 0.20, -0.13, 0.78, 0, AH_DARK, { o: [0, -0.20, 0], t: PAT.streaks, a: 'legA', n: 'leg' }),
    B(0.175, 0.38, 0.175, 0, -0.38, 0, AH_ROBE, { o: [0, -0.19, 0], t: PAT.streaks, a: 'shinA', par: 'leg', n: 'shin' }),
    B(0.18, 0.08, 0.24, 0, 0, 0, 0x261d2e, { o: [0, -0.36, 0.04], par: 'shin' }),
  ]),
  // Carved iron-and-wood desert ash-staff with crescent bronze prongs & rune-stone held in foreA (ZERO glow!)
  B(0.06, 1.42, 0.06, 0, -0.28, 0.14, AH_WOOD, { o: [0, 0.12, 0.04], r: [0.22, 0, 0], t: PAT.streaks, par: 'fore' }),
  B(0.085, 0.16, 0.085, 0, -0.28, 0.14, AH_IRON, { o: [0, -0.56, -0.10], r: [0.22, 0, 0], t: PAT.plate, par: 'fore' }),
  B(0.09, 0.10, 0.09, 0, -0.28, 0.14, AH_BRASS, { o: [0, 0.64, 0.18], r: [0.22, 0, 0], t: PAT.plate, par: 'fore' }),
  B(0.07, 0.26, 0.07, 0, -0.28, 0.14, AH_IRON, { o: [-0.12, 0.80, 0.21], r: [0.22, 0, 0.38], t: PAT.plate, par: 'fore' }),
  B(0.07, 0.26, 0.07, 0, -0.28, 0.14, AH_IRON, { o: [0.12, 0.80, 0.21], r: [0.22, 0, -0.38], t: PAT.plate, par: 'fore' }),
  B(0.055, 0.14, 0.055, 0, -0.28, 0.14, AH_BRASS, { o: [-0.15, 0.94, 0.24], r: [0.22, 0, -0.32], par: 'fore' }),
  B(0.055, 0.14, 0.055, 0, -0.28, 0.14, AH_BRASS, { o: [0.15, 0.94, 0.24], r: [0.22, 0, 0.32], par: 'fore' }),
  B(0.16, 0.16, 0.16, 0, -0.28, 0.14, 0x7a6886, { o: [0, 0.89, 0.23], r: [0.6, 0.785, 0], t: PAT.runes, par: 'fore' }),
  B(0.055, 0.28, 0.05, 0, -0.28, 0.14, AH_SASH, { o: [0, 0.54, 0.22], t: PAT.streaks, par: 'fore' }),
];

// ---- 10. Siege Brute (Bedaga) — heavy armored breaker (h = 1.95, ZERO glow!) ---------------
// Highest naive box top p[1] + o[1] + s[1]/2 is 1.91 (head), within 0.2 of 1.95!
const SB_IRON = 0x4a4c56, SB_DARK = 0x2c2e36, SB_TRIM = 0x767a88;
const SB_CRIM = 0x8a2a22, SB_CRIM2 = 0x5c1a16, SB_SKIN = 0x8e6e58, SB_WOOD = 0x6a4a2a, SB_BRASS = 0x9c7c42;
const siege_brute: Part[] = [
  // Massive V-tapered banded iron cuirass, studded crimson war-surcoat, war-belt & thick gorget
  B(0.76, 0.68, 0.44, 0, 1.16, 0, SB_IRON, { t: PAT.plate }),
  B(0.82, 0.18, 0.49, 0, 1.36, 0.02, SB_TRIM, { r: [0.06, 0, 0], t: PAT.plate }),
  B(0.80, 0.14, 0.48, 0, 1.14, 0.01, SB_DARK, { t: PAT.plate }),
  B(0.74, 0.14, 0.46, 0, 0.94, 0.01, SB_TRIM, { t: PAT.plate }),
  B(0.32, 0.56, 0.07, 0, 0.98, 0.24, SB_CRIM, { t: PAT.streaks }),
  B(0.30, 0.46, 0.07, 0, 0.96, -0.23, SB_CRIM2, { t: PAT.streaks }),
  B(0.78, 0.12, 0.47, 0, 0.83, 0, SB_DARK, { t: PAT.plate }),
  B(0.18, 0.14, 0.08, 0, 0.83, 0.24, SB_BRASS, { t: PAT.plate }),
  B(0.54, 0.13, 0.44, 0, 1.49, 0.02, SB_DARK, { t: PAT.plate }),
  // Rugged head (naive top = 1.70 + 0.21 = 1.91) + braided beard + riveted iron kettle-helm (par: 'head')
  B(0.42, 0.42, 0.42, 0, 1.70, 0, SB_SKIN, { a: 'head', n: 'head' }),
  B(0.44, 0.13, 0.15, 0, 0, 0, 0x2e2018, { o: [0, -0.14, 0.16], t: PAT.streaks, par: 'head' }),
  B(0.24, 0.10, 0.12, 0, 0, 0, 0x241812, { o: [0, -0.23, 0.17], t: PAT.streaks, par: 'head' }),
  B(0.065, 0.17, 0.065, 0, 0, 0, SB_TRIM, { o: [0, 0.02, 0.22], t: PAT.plate, par: 'head' }),
  B(0.58, 0.075, 0.58, 0, 0, 0, SB_DARK, { o: [0, 0.12, 0], t: PAT.plate, par: 'head' }),
  B(0.48, 0.14, 0.48, 0, 0, 0, SB_IRON, { o: [0, 0.20, 0], t: PAT.plate, par: 'head' }),
  B(0.10, 0.08, 0.46, 0, 0, 0, SB_CRIM, { o: [0, 0.275, 0], t: PAT.plate, par: 'head' }),
  B(0.44, 0.22, 0.09, 0, 0, 0, SB_DARK, { o: [0, -0.02, -0.22], r: [0.12, 0, 0], t: PAT.plate, par: 'head' }),
  ...sym([
    B(0.07, 0.06, 0.04, 0, 0, 0, SAND_EYE, { o: [-0.10, 0.02, 0.21], par: 'head' }),
    B(0.115, 0.05, 0.065, 0, 0, 0, 0x2c1e16, { o: [-0.10, 0.072, 0.212], r: [0, 0, -0.20], par: 'head' }),
    // Angled armored chest flange plates & 2-tier hip tassets
    B(0.22, 0.34, 0.16, -0.34, 1.24, 0.18, SB_IRON, { r: [0.08, -0.28, 0.10], t: PAT.plate }),
    B(0.26, 0.26, 0.36, -0.34, 0.72, 0.02, SB_CRIM2, { r: [0, 0, 0.14], t: PAT.plate }),
    B(0.22, 0.16, 0.30, -0.38, 0.58, 0.02, SB_DARK, { r: [0, 0, 0.22], t: PAT.plate }),
    // Towering riveted spiked crimson-and-iron pauldrons + articulated heavy arms (armA -> foreA)
    B(0.26, 0.40, 0.26, -0.52, 1.44, 0, SB_DARK, { o: [0, -0.20, 0], t: PAT.plate, a: 'armA', n: 'arm' }),
    B(0.40, 0.24, 0.40, 0, 0, 0, SB_CRIM, { o: [-0.04, 0.06, 0], r: [0, 0, 0.20], t: PAT.plate, par: 'arm' }),
    B(0.44, 0.085, 0.42, 0, 0, 0, SB_TRIM, { o: [-0.04, 0.15, 0], r: [0, 0, 0.20], t: PAT.plate, par: 'arm' }),
    B(0.08, 0.14, 0.08, 0, 0, 0, SB_TRIM, { o: [-0.16, 0.23, 0], r: [0, 0.785, 0.32], t: PAT.plate, par: 'arm' }),
    B(0.26, 0.42, 0.26, 0, -0.38, 0, SB_IRON, { o: [0, -0.20, 0], t: PAT.plate, a: 'foreA', par: 'arm', n: 'fore' }),
    B(0.28, 0.08, 0.28, 0, 0, 0, SB_BRASS, { o: [0, -0.28, 0], t: PAT.plate, par: 'fore' }),
    B(0.28, 0.14, 0.28, 0, 0, 0, SB_DARK, { o: [0, -0.40, 0], t: PAT.plate, par: 'fore' }),
    // Heavy articulated legs (legA -> shinA, grounded at y = 0) with beveled knee cops & iron sabatons
    B(0.28, 0.42, 0.28, -0.21, 0.82, 0, SB_DARK, { o: [0, -0.21, 0], t: PAT.plate, a: 'legA', n: 'leg' }),
    B(0.26, 0.40, 0.26, 0, -0.40, 0, SB_IRON, { o: [0, -0.20, 0], t: PAT.plate, a: 'shinA', par: 'leg', n: 'shin' }),
    B(0.25, 0.15, 0.14, 0, 0, 0, SB_TRIM, { o: [0, -0.02, 0.13], r: [-0.16, 0, 0], t: PAT.plate, par: 'shin' }),
    B(0.30, 0.12, 0.38, 0, 0, 0, SB_DARK, { o: [0, -0.36, 0.05], t: PAT.plate, par: 'shin' }),
  ]),
  // Spiked iron siege-ram gauntlet shield on off-hand foreB
  B(0.10, 0.36, 0.30, 0.18, -0.26, 0.06, SB_DARK, { t: PAT.plate, par: 'fore' + "'" }),
  B(0.08, 0.22, 0.20, 0.23, -0.26, 0.06, SB_CRIM, { t: PAT.plate, par: 'fore' + "'" }),
  B(0.10, 0.10, 0.10, 0.26, -0.26, 0.06, SB_TRIM, { r: [0.785, 0, 0], t: PAT.plate, par: 'fore' + "'" }),
  // Massive flanged iron-banded oak siege maul / war-breaker in foreA (par: 'fore')
  B(0.12, 0.12, 1.00, 0, -0.42, 0.36, SB_WOOD, { t: PAT.streaks, par: 'fore' }),
  B(0.17, 0.17, 0.11, 0, -0.42, -0.14, SB_DARK, { r: [0, 0, 0.785], t: PAT.plate, par: 'fore' }),
  B(0.35, 0.35, 0.46, 0, -0.42, 0.88, dark(SB_WOOD, 0.76), { t: PAT.streaks, par: 'fore' }),
  B(0.40, 0.40, 0.085, 0, -0.42, 0.72, SB_DARK, { t: PAT.plate, par: 'fore' }),
  B(0.40, 0.40, 0.085, 0, -0.42, 1.04, SB_DARK, { t: PAT.plate, par: 'fore' }),
  B(0.44, 0.10, 0.36, 0, -0.42, 0.88, SB_TRIM, { t: PAT.plate, par: 'fore' }),
  B(0.10, 0.44, 0.36, 0, -0.42, 0.88, SB_TRIM, { t: PAT.plate, par: 'fore' }),
  B(0.20, 0.20, 0.12, 0, -0.42, 1.15, SB_TRIM, { r: [0, 0, 0.785], t: PAT.plate, par: 'fore' }),
];

// ---- 11. Moonspawn (Chandasāvak) — faceless nocturnal deep-kind hunter (h = 1.9, NO par!) --
// Never use 0xfff0d0, never use s[2] === 0.04, never use par!
const MS_BODY = 0x1a142a, MS_VOID = 0x0d0916, MS_MID = 0x2e224c, MS_VIO = 0x4c3478, MS_WISP = 0x846ac0;
const moonspawn: Part[] = [
  // Tall gaunt faceless obsidian-violet head (MUST have a: 'head', NO o; horns sit at o[2] <= -0.04 < 0.17)
  B(0.34, 0.42, 0.34, 0, 1.62, 0.04, MS_MID, { t: PAT.streaks, a: 'head' }),
  B(0.24, 0.30, 0.11, 0, 1.62, 0.04, MS_VOID, { o: [0, 0.04, -0.18], t: PAT.streaks, a: 'head' }),
  B(0.08, 0.24, 0.16, 0, 1.62, 0.04, MS_VIO, { o: [0, 0.24, -0.10], r: [-0.35, 0, 0], t: PAT.streaks, a: 'head' }),
  // Swept-back 4-segment crescent eclipse horns behind cranium
  ...sym([
    B(0.085, 0.22, 0.085, 0, 1.62, 0.04, MS_VIO, { o: [-0.14, 0.20, -0.06], r: [-0.45, 0, 0.38], t: PAT.streaks, a: 'head' }),
    B(0.075, 0.24, 0.075, 0, 1.62, 0.04, MS_VIO, { o: [-0.25, 0.36, -0.14], r: [-0.55, 0, 0.14], t: PAT.streaks, a: 'head' }),
    B(0.055, 0.22, 0.055, 0, 1.62, 0.04, MS_WISP, { o: [-0.19, 0.51, -0.18], r: [-0.30, 0, -0.46], e: 0.42, a: 'head' }),
    B(0.045, 0.14, 0.05, 0, 1.62, 0.04, MS_WISP, { o: [-0.09, 0.59, -0.19], r: [-0.15, 0, -0.85], e: 0.5, a: 'head' }),
  ]),
  // Gaunt hunched V-tapered ribcage, hollow waist & 5 serrated dorsal spine-blades
  B(0.50, 0.50, 0.28, 0, 1.18, 0.02, MS_BODY, { r: [0.10, 0, 0], t: PAT.streaks }),
  B(0.32, 0.26, 0.22, 0, 0.90, 0, MS_VOID, { t: PAT.streaks }),
  B(0.42, 0.12, 0.28, 0, 0.84, 0.01, MS_MID, { t: PAT.plate }),
  B(0.10, 0.26, 0.12, 0, 1.40, -0.16, MS_VIO, { r: [-0.52, 0, 0] }),
  B(0.095, 0.24, 0.11, 0, 1.24, -0.19, MS_VIO, { r: [-0.62, 0, 0] }),
  B(0.09, 0.20, 0.10, 0, 1.08, -0.19, MS_WISP, { r: [-0.68, 0, 0], e: 0.32 }),
  B(0.08, 0.16, 0.09, 0, 0.94, -0.17, MS_VIO, { r: [-0.74, 0, 0] }),
  // Shredded night-cloak streamers (cape & tendril)
  B(0.36, 0.98, 0.06, 0, 1.38, -0.15, MS_VOID, { o: [0, -0.49, 0], t: PAT.streaks, a: 'cape' }),
  ...sym([
    // Curved external bone-violet rib plates wrapping the chest
    B(0.19, 0.09, 0.07, -0.15, 1.28, 0.16, MS_MID, { r: [0, -0.25, -0.22] }),
    B(0.18, 0.085, 0.07, -0.14, 1.15, 0.16, MS_VIO, { r: [0, -0.22, -0.18] }),
    B(0.15, 0.08, 0.065, -0.12, 1.03, 0.15, MS_MID, { r: [0, -0.18, -0.14] }),
    // Sweeping jagged horned shoulder-spires
    B(0.16, 0.36, 0.14, -0.33, 1.44, -0.02, MS_MID, { r: [-0.25, 0, 0.54], t: PAT.streaks }),
    B(0.10, 0.30, 0.10, -0.46, 1.64, -0.09, MS_WISP, { r: [-0.36, 0, 0.34], e: 0.38 }),
    // Shredded cloak wings & writhing shadow tendrils
    B(0.15, 0.86, 0.055, -0.23, 1.36, -0.14, MS_BODY, { o: [0, -0.43, 0], r: [0, 0, 0.14], t: PAT.streaks, a: 'cape', ap: 0.5 }),
    B(0.085, 0.66, 0.055, -0.31, 1.24, -0.12, MS_VIO, { o: [0, -0.33, 0], a: 'tendril', ap: 1.2 }),
    // Elongated predatory arms with elbow-blades & 3 sweeping scythe-talons (shared armA/armB pivot, NO par)
    B(0.14, 0.46, 0.14, -0.34, 1.36, 0.02, MS_BODY, { o: [0, -0.22, 0.02], t: PAT.streaks, a: 'armA' }),
    B(0.065, 0.18, 0.09, -0.34, 1.36, 0.02, MS_VIO, { o: [-0.08, -0.42, -0.05], r: [-0.52, 0, 0.32], a: 'armA' }),
    B(0.135, 0.48, 0.135, -0.34, 1.36, 0.02, MS_VOID, { o: [-0.02, -0.64, 0.08], r: [-0.15, 0, 0], t: PAT.streaks, a: 'armA' }),
    B(0.05, 0.26, 0.05, -0.34, 1.36, 0.02, MS_WISP, { o: [-0.065, -0.95, 0.14], r: [-0.26, 0, 0.16], e: 0.42, a: 'armA' }),
    B(0.05, 0.30, 0.05, -0.34, 1.36, 0.02, MS_WISP, { o: [0.0, -0.98, 0.17], r: [-0.28, 0, 0.0], e: 0.48, a: 'armA' }),
    B(0.048, 0.24, 0.05, -0.34, 1.36, 0.02, MS_VIO, { o: [0.06, -0.93, 0.13], r: [-0.22, 0, -0.14], e: 0.35, a: 'armA' }),
    // Slender digitigrade-feel shadow legs with knee spurs & clawed feet grounded at y = 0 (NO par)
    B(0.165, 0.44, 0.165, -0.15, 0.86, 0, MS_BODY, { o: [0, -0.22, 0], t: PAT.streaks, a: 'legA' }),
    B(0.12, 0.14, 0.10, -0.15, 0.86, 0, MS_VIO, { o: [0, -0.40, 0.08], r: [-0.22, 0, 0], a: 'legA' }),
    B(0.13, 0.42, 0.13, -0.15, 0.86, 0, MS_VOID, { o: [0, -0.62, 0], t: PAT.streaks, a: 'legA' }),
    B(0.16, 0.08, 0.26, -0.15, 0.86, 0, MS_MID, { o: [0, -0.82, 0.06], a: 'legA' }),
  ]),
];

// ---- 12. Lunar Howler (Ulūk) — moonlit nocturnal owl-raptor flyer (h = 0.6) ----------------
const LH_DARK = 0x221a36, LH_DEEP = 0x140e24, LH_PLUM = 0x3e2e60;
const LH_GOLD = 0xfff0d0, LH_CREAM = 0xe6d4a6, LH_BEAK = 0x30263c;
const lunar_howler: Part[] = [
  // Sculpted feathered owl-raptor torso, puffed moon-cream breast & dark back mantle
  B(0.36, 0.30, 0.56, 0, 0.34, 0, LH_DARK, { t: PAT.plumes, a: 'breath' }),
  B(0.29, 0.23, 0.38, 0, 0.27, 0.13, LH_CREAM, { r: [0.10, 0, 0], t: PAT.plumes, a: 'breath' }),
  B(0.34, 0.11, 0.48, 0, 0.47, -0.04, LH_DEEP, { r: [-0.08, 0, 0], t: PAT.plumes }),
  B(0.24, 0.18, 0.22, 0, 0.32, -0.32, LH_PLUM, { r: [0.14, 0, 0], t: PAT.plumes }),
  // Owl head, layered heart-shaped pale moon-gold facial disc, hooked raptor beak & ear-plumes
  B(0.35, 0.30, 0.32, 0, 0.44, 0.30, LH_DARK, { t: PAT.plumes, a: 'head', n: 'head' }),
  B(0.36, 0.24, 0.08, 0, 0, 0, LH_CREAM, { o: [0, -0.01, 0.15], t: PAT.plumes, par: 'head' }),
  B(0.28, 0.07, 0.10, 0, 0, 0, LH_DEEP, { o: [0, 0.12, 0.14], r: [0.14, 0, 0], par: 'head' }),
  B(0.095, 0.09, 0.14, 0, 0, 0, LH_BEAK, { o: [0, -0.05, 0.22], r: [0.32, 0, 0], par: 'head' }),
  B(0.06, 0.10, 0.06, 0, 0, 0, LH_DEEP, { o: [0, -0.105, 0.265], r: [0.22, 0, 0], par: 'head' }),
  // Central fanned tail feather with moon-gold tip bar
  B(0.14, 0.04, 0.40, 0, 0.30, -0.36, LH_DARK, { o: [0, 0, -0.20], t: PAT.plumes, a: 'tail', n: 'tail' }),
  B(0.14, 0.05, 0.085, 0, 0, 0, LH_GOLD, { o: [0, 0, -0.40], e: 0.3, par: 'tail' }),
  ...sym([
    // Recessed dark socket, fierce glowing moon-gold owl eyes & scowling feather brows
    B(0.105, 0.105, 0.04, 0, 0, 0, LH_DEEP, { o: [-0.095, 0.02, 0.18], par: 'head' }),
    B(0.082, 0.082, 0.05, 0, 0, 0, LH_GOLD, { o: [-0.095, 0.02, 0.192], e: 1.05, par: 'head' }),
    B(0.13, 0.055, 0.075, 0, 0, 0, LH_DEEP, { o: [-0.10, 0.082, 0.195], r: [0, 0, -0.28], par: 'head' }),
    // Tall 2-segment tufted owl ear-plumes
    B(0.075, 0.22, 0.08, -0.13, 0.13, 0.02, LH_PLUM, { o: [-0.045, 0.09, -0.02], r: [-0.28, 0, 0.46], t: PAT.plumes, a: 'earA', par: 'head', n: 'ear' }),
    B(0.06, 0.10, 0.06, 0, 0, 0, LH_GOLD, { o: [-0.09, 0.20, -0.05], r: [-0.32, 0, 0.50], e: 0.35, par: 'ear' }),
    // Feathered legs & 3-taloned grasping raptor claws (a: 'claw')
    B(0.115, 0.16, 0.125, -0.12, 0.22, -0.02, LH_CREAM, { o: [0, -0.08, 0], t: PAT.plumes, a: 'claw', n: 'claw' }),
    B(0.045, 0.045, 0.15, 0, 0, 0, LH_BEAK, { o: [-0.038, -0.18, 0.065], r: [0.38, -0.28, 0], par: 'claw' }),
    B(0.045, 0.045, 0.15, 0, 0, 0, LH_BEAK, { o: [0.038, -0.18, 0.065], r: [0.38, 0.28, 0], par: 'claw' }),
    B(0.04, 0.04, 0.10, 0, 0, 0, LH_DEEP, { o: [0, -0.18, -0.05], r: [-0.45, 0, 0], par: 'claw' }),
    // Two-stage wide silent-flight owl wings (wingA -> wingA2) with alula & 5 fanned golden-barred pinions
    B(0.48, 0.06, 0.45, -0.18, 0.38, 0.04, LH_DARK, { o: [-0.24, 0, -0.02], t: PAT.plumes, a: 'wingA', n: 'wing' }),
    B(0.48, 0.075, 0.11, 0, 0, 0, LH_DEEP, { o: [-0.24, 0.012, 0.20], par: 'wing' }),
    B(0.44, 0.05, 0.13, 0, 0, 0, LH_CREAM, { o: [-0.23, 0, -0.23], t: PAT.plumes, par: 'wing' }),
    B(0.48, 0.05, 0.38, -0.44, 0, -0.02, LH_PLUM, { o: [-0.24, 0, -0.02], t: PAT.plumes, a: 'wingA2', par: 'wing', n: 'tip' }),
    B(0.36, 0.04, 0.085, 0, 0, 0, LH_GOLD, { o: [-0.54, 0, 0.13], r: [0, -0.16, 0], t: PAT.plumes, e: 0.32, par: 'tip' }),
    B(0.38, 0.04, 0.085, 0, 0, 0, LH_GOLD, { o: [-0.56, 0, 0.03], r: [0, -0.06, 0], t: PAT.plumes, e: 0.32, par: 'tip' }),
    B(0.36, 0.04, 0.085, 0, 0, 0, LH_GOLD, { o: [-0.54, 0, -0.07], r: [0, 0.08, 0], t: PAT.plumes, e: 0.28, par: 'tip' }),
    B(0.30, 0.04, 0.085, 0, 0, 0, LH_CREAM, { o: [-0.46, 0, -0.16], r: [0, 0.22, 0], t: PAT.plumes, par: 'tip' }),
    // Layered fanned outer tail feathers
    B(0.12, 0.04, 0.36, 0, 0, 0, LH_PLUM, { o: [-0.11, 0, -0.17], r: [0, 0.26, 0], t: PAT.plumes, par: 'tail' }),
    B(0.11, 0.04, 0.08, 0, 0, 0, LH_GOLD, { o: [-0.17, 0, -0.34], r: [0, 0.26, 0], e: 0.28, par: 'tail' }),
    B(0.10, 0.04, 0.30, 0, 0, 0, LH_DARK, { o: [-0.19, 0, -0.13], r: [0, 0.50, 0], t: PAT.plumes, par: 'tail' }),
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
