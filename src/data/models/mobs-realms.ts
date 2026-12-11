import { B, dark, mixCol, PAT, type Part, type PartX, ring, SAND_EYE, sym } from './shared';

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

// Gloomroot Hollows, Skyrift Islands, and World Event creatures (Ashen marches + Dark Night).

// ---- 1. Sporeling (Kavak) — bioluminescent hollow-mushroom hopper (h = 0.8) ----------------
const SP_STEM = 0x3f8f86, SP_STEM2 = 0x286460, SP_PALE = 0x9bc8c2, SP_GILL = 0x8af0d8;
const SP_CAP1 = 0x6a3f9a, SP_CAP2 = 0x7e4eb2, SP_CAP3 = 0x9464c8, SP_RIM = 0x48266e, SP_SPOT = 0xe4b8ff;
const sporeling: Part[] = [
  // Flared mycelial root-base & 8-spoke gripping fungal rootlets grounded cleanly at y = 0
  B(0.56, 0.08, 0.56, 0, 0.04, 0, SP_STEM2, { t: PAT.blotches, a: 'squash' }),
  B(0.50, 0.075, 0.50, 0, 0.042, 0, dark(SP_STEM2, 0.85), { r: [0, 0.785, 0], t: PAT.blotches, a: 'squash' }),
  ...ring(8, (c, sn, i) => [
    B(0.11, 0.072, 0.19, c * 0.24, 0.042, sn * 0.24, i % 2 ? SP_PALE : mixCol(SP_STEM, SP_PALE, 0.5), {
      r: [0.16, Math.atan2(c, sn), 0], t: PAT.streaks, a: 'squash',
    }),
    B(0.07, 0.052, 0.13, c * 0.34, 0.026, sn * 0.34, SP_PALE, {
      r: [0.06, Math.atan2(c, sn), 0], t: PAT.streaks, a: 'squash',
    }),
  ]).flat(),
  // Plump fluted striped octagonal stem with tapered collar
  B(0.52, 0.24, 0.52, 0, 0.19, 0, SP_STEM, { t: PAT.bands, a: 'squash' }),
  B(0.46, 0.23, 0.46, 0, 0.195, 0, mixCol(SP_STEM, SP_STEM2, 0.42), { r: [0, 0.785, 0], t: PAT.bands, a: 'squash' }),
  B(0.48, 0.22, 0.48, 0, 0.36, 0, mixCol(SP_STEM, SP_PALE, 0.22), { t: PAT.bands, a: 'squash' }),
  B(0.42, 0.20, 0.42, 0, 0.365, 0, mixCol(SP_STEM, SP_PALE, 0.36), { r: [0, 0.785, 0], t: PAT.bands, a: 'squash' }),
  B(0.40, 0.12, 0.40, 0, 0.48, 0, SP_PALE, { t: PAT.bands, a: 'squash' }),
  B(0.36, 0.11, 0.36, 0, 0.485, 0, mixCol(SP_PALE, SP_GILL, 0.3), { r: [0, 0.785, 0], t: PAT.bands, a: 'squash' }),
  ...ring(8, (c, sn, i) => B(0.065, 0.34, 0.075, c * 0.23, 0.28, sn * 0.23, i % 2 ? SP_STEM2 : mixCol(SP_STEM, SP_PALE, 0.3), {
    r: [0.08, Math.atan2(c, sn), 0], t: PAT.streaks, a: 'squash',
  })),
  // Glowing teal stem ribs, recessed dark eyes with subtle seafoam gleams & cheek pores
  ...sym([
    B(0.06, 0.24, 0.095, -0.265, 0.24, 0.06, SP_GILL, { r: [0.08, 0.18, 0.14], e: 0.78, a: 'squash' }),
    B(0.055, 0.21, 0.085, -0.245, 0.26, -0.14, SP_GILL, { r: [-0.08, -0.26, 0.14], e: 0.70, a: 'squash' }),
    B(0.05, 0.16, 0.075, -0.15, 0.24, -0.24, SP_GILL, { r: [-0.14, -0.52, 0.08], e: 0.65, a: 'squash' }),
    B(0.115, 0.115, 0.05, -0.12, 0.375, 0.222, SP_STEM2, { r: [0, -0.14, 0.06], a: 'squash' }),
    B(0.082, 0.088, 0.055, -0.12, 0.375, 0.234, 0x101018, { r: [0, -0.14, 0], a: 'squash' }),
    B(0.032, 0.032, 0.058, -0.105, 0.40, 0.242, SP_GILL, { e: 0.85, a: 'squash' }),
    B(0.10, 0.035, 0.055, -0.12, 0.435, 0.235, SP_STEM2, { r: [0.18, -0.12, -0.16], a: 'squash' }),
    B(0.065, 0.05, 0.05, -0.195, 0.30, 0.222, SP_GILL, { r: [0, -0.28, 0.12], e: 0.82, a: 'squash' }),
    B(0.048, 0.042, 0.045, -0.225, 0.35, 0.175, SP_GILL, { r: [0, -0.45, 0.10], e: 0.74, a: 'squash' }),
    B(0.06, 0.055, 0.06, -0.20, 0.15, 0.19, SP_PALE, { r: [0.18, -0.4, 0.22], t: PAT.blotches, a: 'squash' }),
  ]),
  B(0.26, 0.065, 0.055, 0, 0.22, 0.255, SP_GILL, { r: [0.12, 0, 0], e: 0.72, a: 'squash' }),
  B(0.14, 0.042, 0.05, 0, 0.29, 0.248, SP_STEM2, { a: 'squash' }),
  // Fluted radial seafoam gill fan (n: 'cap') & 5-tier undulating royal-purple spotted dome cap
  B(0.84, 0.075, 0.84, 0, 0.545, 0, SP_GILL, { t: PAT.bands, e: 0.82, a: 'squash', n: 'cap' }),
  ...ring(8, (c, sn, i) => B(0.065, 0.048, 0.46, c * 0.26, 0.535, sn * 0.26, i % 2 ? SP_GILL : mixCol(SP_GILL, SP_STEM, 0.35), {
    r: [0.10, Math.atan2(c, sn), 0], e: i % 2 ? 0.72 : 0.58, a: 'squash',
  })),
  B(1.06, 0.08, 1.06, 0, 0.605, 0, SP_RIM, { t: PAT.blotches, e: 0.16, a: 'squash' }),
  B(0.94, 0.08, 0.94, 0, 0.61, 0, SP_RIM, { r: [0, 0.785, 0], t: PAT.blotches, e: 0.18, a: 'squash' }),
  ...ring(8, (c, sn, i) => B(0.32, 0.075, 0.20, c * 0.48, 0.585 + (i % 2) * 0.015, sn * 0.48, i % 2 ? SP_RIM : SP_CAP1, {
    r: [0.34, Math.atan2(c, sn), 0], t: PAT.blotches, e: 0.22, a: 'squash',
  })),
  B(0.94, 0.10, 0.94, 0, 0.675, 0, SP_CAP1, { t: PAT.blotches, e: 0.25, a: 'squash' }),
  B(0.82, 0.095, 0.82, 0, 0.68, 0, mixCol(SP_CAP1, SP_CAP2, 0.5), { r: [0, 0.785, 0], t: PAT.blotches, e: 0.28, a: 'squash' }),
  B(0.74, 0.095, 0.74, 0, 0.75, 0, SP_CAP2, { t: PAT.blotches, e: 0.30, a: 'squash' }),
  B(0.60, 0.085, 0.60, 0, 0.76, 0, mixCol(SP_CAP2, SP_CAP3, 0.5), { r: [0, 0.785, 0], t: PAT.blotches, e: 0.32, a: 'squash' }),
  B(0.46, 0.075, 0.46, 0, 0.82, 0, SP_CAP3, { r: [0, 0.39, 0], t: PAT.blotches, e: 0.35, a: 'squash' }),
  B(0.26, 0.055, 0.26, 0, 0.865, 0, mixCol(SP_CAP3, SP_SPOT, 0.35), { r: [0, 0.785, 0], t: PAT.blotches, e: 0.42, a: 'squash' }),
  // Twin budding satellite shrooms sprouting from cap flanks
  B(0.075, 0.14, 0.075, -0.35, 0.77, -0.22, SP_PALE, { r: [-0.24, 0, 0.42], a: 'squash' }),
  B(0.18, 0.035, 0.18, -0.39, 0.825, -0.245, SP_GILL, { r: [-0.24, 0.4, 0.42], e: 0.78, a: 'squash' }),
  B(0.23, 0.065, 0.23, -0.40, 0.855, -0.25, SP_CAP3, { r: [-0.24, 0.4, 0.42], t: PAT.blotches, e: 0.38, a: 'squash' }),
  B(0.14, 0.05, 0.14, -0.42, 0.895, -0.26, SP_CAP2, { r: [-0.24, 0.8, 0.42], t: PAT.blotches, e: 0.42, a: 'squash' }),
  B(0.065, 0.035, 0.065, -0.43, 0.92, -0.265, SP_SPOT, { r: [-0.24, 0.4, 0.42], e: 0.86, a: 'squash' }),
  B(0.06, 0.11, 0.06, 0.34, 0.74, 0.20, SP_PALE, { r: [0.26, 0, -0.46], a: 'squash' }),
  B(0.15, 0.032, 0.15, 0.38, 0.785, 0.225, SP_GILL, { r: [0.26, -0.3, -0.46], e: 0.76, a: 'squash' }),
  B(0.19, 0.055, 0.19, 0.39, 0.81, 0.23, SP_CAP3, { r: [0.26, -0.3, -0.46], t: PAT.blotches, e: 0.4, a: 'squash' }),
  B(0.06, 0.032, 0.06, 0.40, 0.84, 0.235, SP_SPOT, { r: [0.26, 0.5, -0.46], e: 0.86, a: 'squash' }),
  // Raised luminous spore pustules contoured across the 5-tier dome (e <= 0.88)
  ...([
    [0.36, 0.70, 0.30, 0.135, 0.34, -0.38], [-0.37, 0.69, 0.21, 0.125, 0.24, 0.42],
    [0.24, 0.70, -0.36, 0.13, -0.38, -0.26], [-0.29, 0.70, -0.30, 0.14, -0.32, 0.34],
    [0.02, 0.68, 0.43, 0.12, 0.46, 0.04], [-0.04, 0.69, -0.42, 0.12, -0.46, -0.04],
    [0.21, 0.785, 0.18, 0.11, 0.22, -0.24], [-0.21, 0.785, -0.15, 0.105, -0.20, 0.24],
    [0.14, 0.83, -0.13, 0.095, -0.16, -0.18], [-0.02, 0.895, 0.03, 0.105, 0.06, 0.04],
  ] as const).map(([x, y, z, w, rx, rz]) => B(w, 0.05, w, x, y, z, SP_SPOT, { r: [rx, 0.4, rz], e: 0.88, a: 'squash' })),
  // 8 dangling veil tendrils hanging from cap rim tipped with glowing faceted spore-beads (e <= 0.92)
  ...ring(8, (c, sn, i) => [
    B(0.048, 0.22, 0.048, c * 0.46, -0.02, sn * 0.46, i % 2 ? 0x9a6ad0 : 0x7e4eb2, {
      o: [0, -0.11, 0], e: 0.42, a: 'tendril', ap: i * 0.785, par: 'cap', n: 'vt' + i,
    }),
    B(0.036, 0.12, 0.036, 0, 0, 0, SP_SPOT, {
      o: [c * 0.02, -0.18, sn * 0.02], r: [sn * 0.18, 0.785, -c * 0.18], e: 0.62, par: 'vt' + i,
    }),
    B(0.072, 0.072, 0.072, 0, 0, 0, i % 2 ? SP_GILL : SP_SPOT, {
      o: [0, -0.24, 0], r: [0.42, 0.785, 0.24], e: 0.92, par: 'vt' + i,
    }),
  ]).flat(),
];

// ---- 2. Mycelid Knight (Asikavak) — faceless fungal-armored warrior (h = 2.0, NO par!) -----
// Blade pieces on armA use 0x8af0d8 with o[0] = 0 and r[1] = r[2] = 0 so elder_knight mirrors them cleanly.
// Never use 0x4ae6b8, never use s[2] === 0.04, never use par!
const MK_ARM = 0x445464, MK_DARK = 0x2b3844, MK_TRIM = 0x62788c, MK_SKIN = 0xa8b4c8;
const MK_CAP = 0x6a3f9a, MK_CAP2 = 0x8454b8, MK_RIM = 0x48266e, MK_BLADE = 0x8af0d8, MK_SPOT = 0xdcb4ff;
const MK_GILL = 0x7ee6cc;
const mycelid_knight: Part[] = [
  // Faceless pale fungal head (MUST have a: 'head', NO o; all other head boxes keep o[2] <= 0.08 < 0.20)
  B(0.40, 0.42, 0.40, 0, 1.62, 0, MK_SKIN, { t: PAT.blotches, a: 'head' }),
  // Overhanging wide-brimmed royal mushroom-cap helm dome, glowing radial gills & armored rear neck-lame
  B(0.66, 0.072, 0.60, 0, 1.62, 0, MK_GILL, { o: [0, 0.195, -0.04], t: PAT.bands, e: 0.72, a: 'head' }),
  B(0.74, 0.05, 0.09, 0, 1.62, 0, MK_GILL, { o: [0, 0.19, -0.04], r: [0, 0.45, 0], e: 0.65, a: 'head' }),
  B(0.74, 0.05, 0.09, 0, 1.62, 0, MK_GILL, { o: [0, 0.19, -0.04], r: [0, -0.45, 0], e: 0.65, a: 'head' }),
  B(0.88, 0.09, 0.80, 0, 1.62, 0, MK_RIM, { o: [0, 0.255, -0.05], r: [-0.06, 0, 0], t: PAT.blotches, a: 'head' }),
  B(0.80, 0.085, 0.72, 0, 1.62, 0, MK_RIM, { o: [0, 0.26, -0.05], r: [-0.06, 0.785, 0], t: PAT.blotches, a: 'head' }),
  B(0.76, 0.13, 0.70, 0, 1.62, 0, MK_CAP, { o: [0, 0.34, -0.06], r: [-0.06, 0, 0], t: PAT.blotches, a: 'head' }),
  B(0.62, 0.115, 0.58, 0, 1.62, 0, MK_CAP2, { o: [0, 0.405, -0.065], r: [-0.07, 0.785, 0], t: PAT.blotches, a: 'head' }),
  B(0.42, 0.09, 0.40, 0, 1.62, 0, MK_CAP2, { o: [0, 0.46, -0.075], r: [-0.08, 0.35, 0], t: PAT.blotches, a: 'head' }),
  B(0.38, 0.24, 0.11, 0, 1.62, 0, MK_DARK, { o: [0, 0.07, -0.22], r: [0.12, 0, 0], t: PAT.plate, a: 'head' }),
  B(0.34, 0.16, 0.10, 0, 1.62, 0, MK_ARM, { o: [0, -0.08, -0.24], r: [0.22, 0, 0], t: PAT.plate, a: 'head' }),
  B(0.11, 0.055, 0.11, 0, 1.62, 0, MK_SPOT, { o: [0.02, 0.505, -0.07], r: [-0.08, 0.4, 0], e: 0.78, a: 'head' }),
  B(0.12, 0.055, 0.12, 0, 1.62, 0, MK_SPOT, { o: [-0.04, 0.38, -0.28], r: [-0.42, 0.3, 0], e: 0.74, a: 'head' }),
  // Symmetrical helm cheek flanges, scalloped brim lobes & cap spots (all o[2] <= 0.05 < 0.20)
  ...sym([
    B(0.085, 0.24, 0.18, 0, 1.62, 0, MK_ARM, { o: [-0.22, -0.02, 0.02], r: [0.06, -0.18, 0.14], t: PAT.plate, a: 'head' }),
    B(0.14, 0.085, 0.16, 0, 1.62, 0, MK_RIM, { o: [-0.38, 0.245, -0.10], r: [-0.14, 0.22, 0.34], t: PAT.blotches, a: 'head' }),
    B(0.13, 0.055, 0.13, 0, 1.62, 0, MK_SPOT, { o: [-0.25, 0.36, 0.03], r: [0.12, 0.3, 0.34], e: 0.75, a: 'head' }),
    B(0.11, 0.055, 0.11, 0, 1.62, 0, MK_SPOT, { o: [-0.20, 0.41, -0.18], r: [-0.28, 0.4, 0.28], e: 0.72, a: 'head' }),
  ]),
  // V-tapered layered fungal plate cuirass, beveled gorget, waist belt & layered faulds
  B(0.64, 0.54, 0.36, 0, 1.14, 0, MK_DARK, { t: PAT.plate }),
  B(0.74, 0.32, 0.44, 0, 1.26, 0.02, MK_ARM, { r: [0.07, 0, 0], t: PAT.plate }),
  B(0.60, 0.18, 0.42, 0, 1.03, 0.015, MK_DARK, { r: [-0.06, 0, 0], t: PAT.plate }),
  B(0.54, 0.14, 0.46, 0, 0.96, 0.025, MK_TRIM, { r: [0.04, 0, 0], t: PAT.plate }),
  B(0.11, 0.38, 0.08, 0, 1.20, 0.238, MK_BLADE, { t: PAT.veins, e: 0.74 }),
  B(0.15, 0.15, 0.08, 0, 1.26, 0.245, MK_GILL, { r: [0, 0, 0.785], t: PAT.crystal, e: 0.80 }),
  B(0.54, 0.12, 0.45, 0, 1.43, 0.02, MK_TRIM, { r: [0.08, 0, 0], t: PAT.plate }),
  B(0.46, 0.10, 0.14, 0, 1.46, -0.18, MK_DARK, { r: [-0.22, 0, 0], t: PAT.plate }),
  B(0.66, 0.10, 0.42, 0, 0.87, 0, MK_DARK, { t: PAT.plate }),
  B(0.18, 0.13, 0.08, 0, 0.87, 0.215, MK_TRIM, { r: [0, 0, 0.785], t: PAT.plate }),
  B(0.28, 0.16, 0.08, 0, 0.77, 0.20, MK_CAP, { r: [-0.08, 0, 0], t: PAT.blotches }),
  B(0.24, 0.16, 0.075, 0, 0.65, 0.215, MK_RIM, { r: [-0.10, 0, 0], t: PAT.plate }),
  B(0.18, 0.14, 0.07, 0, 0.54, 0.225, MK_CAP2, { r: [-0.12, 0, 0], t: PAT.blotches }),
  B(0.36, 0.24, 0.09, 0, 0.74, -0.20, MK_DARK, { r: [0.14, 0, 0], t: PAT.plate }),
  // Lush 4-tier fungal shelf-mushroom backpack with glowing undersides
  B(0.46, 0.48, 0.18, 0, 1.18, -0.25, MK_DARK, { t: PAT.blotches }),
  B(0.66, 0.095, 0.30, 0, 1.38, -0.33, MK_CAP, { r: [-0.24, 0, 0], t: PAT.blotches }),
  B(0.48, 0.06, 0.22, 0, 1.32, -0.33, MK_GILL, { r: [-0.24, 0, 0], e: 0.72 }),
  B(0.56, 0.085, 0.26, 0, 1.22, -0.36, MK_CAP2, { r: [-0.26, 0, 0], t: PAT.blotches }),
  B(0.40, 0.055, 0.19, 0, 1.17, -0.36, MK_GILL, { r: [-0.26, 0, 0], e: 0.68 }),
  B(0.46, 0.08, 0.22, 0, 1.07, -0.35, MK_RIM, { r: [-0.24, 0, 0], t: PAT.blotches }),
  B(0.32, 0.055, 0.16, 0, 1.02, -0.35, MK_GILL, { r: [-0.24, 0, 0], e: 0.62 }),
  B(0.34, 0.07, 0.18, 0, 0.93, -0.32, MK_CAP, { r: [-0.22, 0, 0], t: PAT.blotches }),
  B(0.11, 0.05, 0.11, -0.18, 1.43, -0.36, MK_SPOT, { r: [-0.24, 0.4, 0.2], e: 0.76 }),
  B(0.10, 0.05, 0.10, 0.16, 1.42, -0.38, MK_SPOT, { r: [-0.24, -0.4, -0.2], e: 0.76 }),
  ...sym([
    // Angled chest bevel lames, collarbone guard & layered hip tassets
    B(0.20, 0.26, 0.13, -0.27, 1.27, 0.17, MK_TRIM, { r: [0.08, -0.34, 0.14], t: PAT.plate }),
    B(0.16, 0.18, 0.11, -0.24, 1.04, 0.16, MK_ARM, { r: [-0.06, -0.30, -0.10], t: PAT.plate }),
    B(0.18, 0.09, 0.14, -0.28, 1.43, 0.08, MK_DARK, { r: [0.16, -0.24, 0.26], t: PAT.plate }),
    B(0.22, 0.16, 0.34, -0.31, 0.80, 0.02, MK_ARM, { r: [0, 0, 0.20], t: PAT.plate }),
    B(0.20, 0.16, 0.30, -0.34, 0.66, 0.03, MK_TRIM, { r: [0, 0, 0.24], t: PAT.plate }),
    B(0.16, 0.18, 0.14, -0.26, 0.75, -0.18, MK_DARK, { r: [0.18, 0.28, 0.16], t: PAT.plate }),
    // Banded armored greaves with beveled knee-cops, fungal shin crests & sabatons at y = 0 (NO par)
    B(0.26, 0.42, 0.26, -0.20, 0.84, 0, MK_DARK, { o: [0, -0.21, 0], t: PAT.plate, a: 'legA' }),
    B(0.11, 0.28, 0.22, -0.20, 0.84, 0, MK_ARM, { o: [-0.13, -0.21, 0.02], r: [0, 0.12, 0.14], t: PAT.plate, a: 'legA' }),
    B(0.24, 0.15, 0.14, -0.20, 0.84, 0, MK_TRIM, { o: [0, -0.39, 0.12], r: [-0.18, 0, 0], t: PAT.plate, a: 'legA' }),
    B(0.10, 0.12, 0.14, -0.20, 0.84, 0, MK_CAP, { o: [-0.14, -0.39, 0.06], r: [-0.12, -0.24, 0.22], t: PAT.blotches, a: 'legA' }),
    B(0.28, 0.36, 0.28, -0.20, 0.84, 0, MK_ARM, { o: [0, -0.58, 0], t: PAT.plate, a: 'legA' }),
    B(0.12, 0.30, 0.09, -0.20, 0.84, 0, MK_TRIM, { o: [0, -0.57, 0.14], r: [-0.08, 0, 0], t: PAT.plate, a: 'legA' }),
    B(0.11, 0.30, 0.10, -0.20, 0.84, 0, MK_CAP, { o: [-0.15, -0.56, 0], r: [0, 0, 0.16], t: PAT.blotches, a: 'legA' }),
    B(0.18, 0.24, 0.10, -0.20, 0.84, 0, MK_DARK, { o: [0, -0.58, -0.14], r: [0.12, 0, 0], t: PAT.plate, a: 'legA' }),
    B(0.30, 0.12, 0.34, -0.20, 0.84, 0, MK_DARK, { o: [0, -0.78, 0.03], t: PAT.plate, a: 'legA' }),
    B(0.24, 0.09, 0.16, -0.20, 0.84, 0, MK_TRIM, { o: [0, -0.795, 0.20], r: [0.12, 0, 0], t: PAT.plate, a: 'legA' }),
    // Towering 3-tier sweeping mushroom pauldrons, elbow couters & beveled vambraces (NO par)
    B(0.48, 0.105, 0.48, -0.46, 1.38, 0, MK_RIM, { o: [-0.04, 0.06, 0], r: [0, 0, 0.26], t: PAT.blotches, a: 'armA' }),
    B(0.38, 0.135, 0.40, -0.46, 1.38, 0, MK_CAP, { o: [-0.07, 0.155, 0], r: [0, 0, 0.30], t: PAT.blotches, a: 'armA' }),
    B(0.24, 0.09, 0.26, -0.46, 1.38, 0, MK_CAP2, { o: [-0.10, 0.24, 0], r: [0, 0.45, 0.34], t: PAT.blotches, a: 'armA' }),
    B(0.38, 0.06, 0.38, -0.46, 1.38, 0, MK_GILL, { o: [-0.03, 0.01, 0], r: [0, 0, 0.26], e: 0.64, a: 'armA' }),
    B(0.11, 0.05, 0.11, -0.46, 1.38, 0, MK_SPOT, { o: [-0.14, 0.22, 0.08], r: [0.2, 0, 0.34], e: 0.75, a: 'armA' }),
    B(0.22, 0.34, 0.22, -0.46, 1.38, 0, MK_DARK, { o: [0, -0.18, 0], t: PAT.plate, a: 'armA' }),
    B(0.10, 0.24, 0.18, -0.46, 1.38, 0, MK_ARM, { o: [-0.12, -0.18, 0], r: [0, 0, 0.14], t: PAT.plate, a: 'armA' }),
    B(0.24, 0.13, 0.14, -0.46, 1.38, 0, MK_TRIM, { o: [-0.08, -0.34, -0.06], r: [0.20, 0, 0.24], t: PAT.plate, a: 'armA' }),
    B(0.08, 0.14, 0.11, -0.46, 1.38, 0, MK_CAP, { o: [-0.15, -0.34, -0.09], r: [-0.28, 0, 0.42], t: PAT.blotches, a: 'armA' }),
    B(0.26, 0.36, 0.26, -0.46, 1.38, 0, MK_ARM, { o: [0, -0.50, 0.02], t: PAT.plate, a: 'armA' }),
    B(0.10, 0.30, 0.14, -0.46, 1.38, 0, MK_TRIM, { o: [-0.13, -0.50, 0.04], r: [0, 0.18, 0.12], t: PAT.plate, a: 'armA' }),
    B(0.25, 0.09, 0.25, -0.46, 1.38, 0, MK_DARK, { o: [0, -0.64, 0.03], r: [0, 0.785, 0], t: PAT.plate, a: 'armA' }),
    B(0.22, 0.12, 0.22, -0.46, 1.38, 0, MK_SKIN, { o: [0, -0.71, 0.03], t: PAT.blotches, a: 'armA' }),
  ]),
  // Layered mushroom-rimmed forearm buckler on armB (ALL o[2] = 0 for clean elder_knight mirroring!)
  B(0.08, 0.46, 0.34, 0.46, 1.38, 0, MK_RIM, { o: [0.16, -0.48, 0], t: PAT.plate, a: 'armB' }),
  B(0.065, 0.24, 0.28, 0.46, 1.38, 0, MK_ARM, { o: [0.18, -0.34, 0], r: [0, 0, -0.18], t: PAT.plate, a: 'armB' }),
  B(0.065, 0.24, 0.28, 0.46, 1.38, 0, MK_ARM, { o: [0.18, -0.62, 0], r: [0, 0, 0.18], t: PAT.plate, a: 'armB' }),
  B(0.06, 0.30, 0.22, 0.46, 1.38, 0, MK_CAP2, { o: [0.21, -0.48, 0], t: PAT.blotches, a: 'armB' }),
  B(0.055, 0.36, 0.26, 0.46, 1.38, 0, MK_GILL, { o: [0.195, -0.48, 0], r: [0.785, 0, 0], e: 0.68, a: 'armB' }),
  B(0.09, 0.12, 0.12, 0.46, 1.38, 0, MK_TRIM, { o: [0.24, -0.48, 0], r: [0.785, 0, 0], t: PAT.plate, a: 'armB' }),
  // Sculpted ornate crystal-fungal greatsword on armA (all MK_BLADE parts have o[0]=0, r[1]=r[2]=0!)
  B(0.12, 0.12, 0.12, -0.46, 1.38, 0, MK_TRIM, { o: [0, -0.68, -0.13], r: [0.785, 0, 0], t: PAT.plate, a: 'armA' }),
  B(0.09, 0.09, 0.26, -0.46, 1.38, 0, MK_DARK, { o: [0, -0.68, 0.04], a: 'armA' }),
  B(0.38, 0.10, 0.09, -0.46, 1.38, 0, MK_BLADE, { o: [0, -0.68, 0.20], t: PAT.crystal, e: 0.42, a: 'armA' }),
  B(0.14, 0.12, 0.09, -0.46, 1.38, 0, MK_TRIM, { o: [-0.21, -0.68, 0.23], r: [0, -0.36, 0.16], t: PAT.plate, a: 'armA' }),
  B(0.14, 0.12, 0.09, -0.46, 1.38, 0, MK_TRIM, { o: [0.21, -0.68, 0.23], r: [0, 0.36, -0.16], t: PAT.plate, a: 'armA' }),
  B(0.065, 0.19, 0.84, -0.46, 1.38, 0, MK_BLADE, { o: [0, -0.68, 0.64], t: PAT.crystal, e: 0.48, a: 'armA' }),
  B(0.12, 0.08, 0.72, -0.46, 1.38, 0, MK_BLADE, { o: [0, -0.68, 0.60], t: PAT.crystal, e: 0.62, a: 'armA' }),
  B(0.085, 0.14, 0.22, -0.46, 1.38, 0, MK_BLADE, { o: [0, -0.62, 0.34], r: [0.28, 0, 0], t: PAT.crystal, e: 0.54, a: 'armA' }),
  B(0.085, 0.14, 0.22, -0.46, 1.38, 0, MK_BLADE, { o: [0, -0.74, 0.34], r: [-0.28, 0, 0], t: PAT.crystal, e: 0.54, a: 'armA' }),
  B(0.075, 0.11, 0.24, -0.46, 1.38, 0, MK_BLADE, { o: [0, -0.68, 0.90], r: [0.18, 0, 0], t: PAT.crystal, e: 0.60, a: 'armA' }),
  B(0.055, 0.12, 0.28, -0.46, 1.38, 0, MK_BLADE, { o: [0, -0.68, 1.14], t: PAT.crystal, e: 0.66, a: 'armA' }),
  B(0.048, 0.07, 0.17, -0.46, 1.38, 0, MK_BLADE, { o: [0, -0.68, 1.33], r: [0.14, 0, 0], t: PAT.crystal, e: 0.72, a: 'armA' }),
];

// ---- 3. Umbral Moth (Salaha) — eerie Hollow Luna-moth flyer (h = 0.5) ----------------------
const UM_BODY = 0x32224e, UM_DARK = 0x1e1334, UM_RUFF = 0x8e6ec2;
const UM_W1 = 0x5c3696, UM_W2 = 0x9c5cf4, UM_EYE = 0xf2e2ff, UM_SPOT = 0xecc8ff, UM_TEAL = 0x8af0d8;
const umbral_moth: Part[] = [
  // Plush velvet thorax (breath), sculpted lavender mane collar & 5-segment glowing-banded abdomen
  B(0.28, 0.24, 0.34, 0, 0.34, 0.06, UM_BODY, { t: PAT.streaks, a: 'breath' }),
  B(0.22, 0.12, 0.30, 0, 0.44, 0.04, UM_DARK, { r: [-0.08, 0, 0], t: PAT.plumes, a: 'breath' }),
  B(0.20, 0.10, 0.28, 0, 0.22, 0.06, UM_DARK, { r: [0.10, 0, 0], t: PAT.streaks, a: 'breath' }),
  B(0.38, 0.24, 0.16, 0, 0.37, 0.19, UM_RUFF, { r: [0.22, 0, 0], t: PAT.plumes, a: 'breath' }),
  B(0.32, 0.14, 0.14, 0, 0.44, 0.14, mixCol(UM_RUFF, UM_SPOT, 0.3), { r: [0.34, 0, 0], t: PAT.plumes, a: 'breath' }),
  B(0.24, 0.19, 0.19, 0, 0.32, -0.16, UM_DARK, { r: [-0.06, 0, 0], t: PAT.bands }),
  B(0.21, 0.17, 0.18, 0, 0.30, -0.31, UM_BODY, { r: [-0.12, 0, 0], t: PAT.bands }),
  B(0.17, 0.14, 0.16, 0, 0.27, -0.44, UM_DARK, { r: [-0.18, 0, 0], t: PAT.bands }),
  B(0.13, 0.11, 0.14, 0, 0.24, -0.56, UM_BODY, { r: [-0.24, 0, 0], t: PAT.bands }),
  B(0.095, 0.085, 0.12, 0, 0.20, -0.66, UM_RUFF, { r: [-0.30, 0, 0], e: 0.42 }),
  B(0.26, 0.045, 0.055, 0, 0.33, -0.17, UM_SPOT, { r: [-0.06, 0, 0], e: 0.56 }),
  B(0.22, 0.045, 0.052, 0, 0.31, -0.31, UM_TEAL, { r: [-0.12, 0, 0], e: 0.66 }),
  B(0.18, 0.042, 0.048, 0, 0.28, -0.44, UM_SPOT, { r: [-0.18, 0, 0], e: 0.60 }),
  B(0.14, 0.038, 0.045, 0, 0.25, -0.56, UM_TEAL, { r: [-0.24, 0, 0], e: 0.68 }),
  B(0.14, 0.055, 0.10, 0, 0.19, -0.72, UM_RUFF, { r: [-0.36, 0, 0], t: PAT.plumes, e: 0.38 }),
  // Head, coiled proboscis & dorsal crest
  B(0.22, 0.20, 0.20, 0, 0.36, 0.30, UM_DARK, { t: PAT.streaks, a: 'head', n: 'head' }),
  B(0.18, 0.08, 0.14, 0, 0, 0, UM_RUFF, { o: [0, 0.10, 0.02], r: [0.22, 0, 0], t: PAT.plumes, par: 'head' }),
  B(0.05, 0.09, 0.075, 0, 0, 0, UM_RUFF, { o: [0, -0.10, 0.09], r: [0.55, 0, 0], par: 'head' }),
  B(0.042, 0.065, 0.06, 0, 0, 0, UM_W2, { o: [0, -0.14, 0.12], r: [1.15, 0, 0], e: 0.42, par: 'head' }),
  B(0.036, 0.045, 0.048, 0, 0, 0, UM_TEAL, { o: [0, -0.13, 0.145], r: [1.95, 0, 0], e: 0.55, par: 'head' }),
  ...sym([
    // Faceted glowing amethyst compound eyes (e <= 0.92) & sweeping bipectinate feathery antennae
    B(0.085, 0.11, 0.105, 0, 0, 0, UM_BODY, { o: [-0.092, 0.02, 0.075], r: [0, -0.22, 0], par: 'head' }),
    B(0.075, 0.095, 0.092, 0, 0, 0, UM_EYE, { o: [-0.102, 0.02, 0.088], r: [0.16, -0.24, 0.12], t: PAT.crystal, e: 0.92, par: 'head' }),
    B(0.042, 0.052, 0.045, 0, 0, 0, UM_TEAL, { o: [-0.118, 0.045, 0.115], r: [0.25, -0.3, 0.25], e: 0.86, par: 'head' }),
    B(0.038, 0.038, 0.30, -0.07, 0.09, 0.08, 0xc8a4f8, { o: [-0.09, 0.07, 0.14], r: [-0.36, -0.46, 0], e: 0.52, a: 'earA', par: 'head', n: 'ant' }),
    B(0.11, 0.028, 0.09, 0, 0, 0, UM_SPOT, { o: [-0.06, 0.04, 0.07], r: [-0.34, -0.46, 0.32], t: PAT.plumes, e: 0.58, par: 'ant' }),
    B(0.135, 0.028, 0.11, 0, 0, 0, UM_SPOT, { o: [-0.11, 0.075, 0.14], r: [-0.36, -0.46, 0.26], t: PAT.plumes, e: 0.65, par: 'ant' }),
    B(0.11, 0.028, 0.10, 0, 0, 0, UM_RUFF, { o: [-0.15, 0.11, 0.21], r: [-0.38, -0.46, 0.20], t: PAT.plumes, e: 0.72, par: 'ant' }),
    B(0.075, 0.028, 0.09, 0, 0, 0, UM_TEAL, { o: [-0.18, 0.14, 0.27], r: [-0.40, -0.46, 0.18], e: 0.85, par: 'ant' }),
    // Dorsal wing-hinge scale (tegula) & plush shoulder mane tuft
    B(0.11, 0.09, 0.22, -0.15, 0.41, 0.08, UM_W1, { r: [-0.14, 0.18, 0.34], t: PAT.plumes, a: 'breath' }),
    B(0.12, 0.12, 0.14, -0.17, 0.36, 0.20, UM_RUFF, { r: [0.24, -0.26, 0.28], t: PAT.plumes, a: 'breath' }),
    B(0.065, 0.065, 0.14, -0.13, 0.44, -0.02, UM_SPOT, { r: [-0.22, 0.18, 0.36], e: 0.56, a: 'breath' }),
    B(0.08, 0.05, 0.16, -0.13, 0.30, -0.24, UM_W2, { r: [-0.16, 0.24, 0.28], e: 0.44 }),
    // 3 pairs of tucked fuzzy articulated moth legs
    B(0.04, 0.11, 0.04, -0.10, 0.22, 0.14, UM_DARK, { r: [0.46, 0, 0.24] }),
    B(0.032, 0.095, 0.032, -0.12, 0.15, 0.18, UM_RUFF, { r: [-0.28, 0, 0.16] }),
    B(0.04, 0.11, 0.04, -0.11, 0.21, 0.02, UM_DARK, { r: [-0.14, 0, 0.26] }),
    B(0.032, 0.095, 0.032, -0.13, 0.14, 0.00, UM_RUFF, { r: [-0.52, 0, 0.16] }),
    B(0.038, 0.11, 0.038, -0.10, 0.20, -0.10, UM_DARK, { r: [-0.46, 0, 0.24] }),
    B(0.03, 0.095, 0.03, -0.12, 0.14, -0.16, UM_RUFF, { r: [-0.72, 0, 0.14] }),
    // Two-stage sweeping Luna-moth wings (wingA -> wingA2) with veined scalloped forewings & hindwings
    B(0.48, 0.038, 0.42, -0.14, 0.36, 0.06, UM_W1, { o: [-0.24, 0, 0.02], t: PAT.plumes, e: 0.28, a: 'wingA', n: 'wing' }),
    B(0.50, 0.055, 0.085, 0, 0, 0, UM_DARK, { o: [-0.25, 0.012, 0.22], r: [0, -0.05, 0], par: 'wing' }),
    B(0.42, 0.032, 0.042, 0, 0, 0, UM_RUFF, { o: [-0.23, 0.016, 0.11], r: [0, -0.12, 0], e: 0.46, par: 'wing' }),
    B(0.40, 0.032, 0.04, 0, 0, 0, UM_W2, { o: [-0.23, 0.016, -0.02], r: [0, 0.08, 0], e: 0.48, par: 'wing' }),
    B(0.36, 0.032, 0.038, 0, 0, 0, UM_RUFF, { o: [-0.22, 0.014, -0.13], r: [0, 0.26, 0], e: 0.44, par: 'wing' }),
    B(0.40, 0.038, 0.38, 0, 0, 0, UM_W1, { o: [-0.20, -0.01, -0.28], r: [0, 0.18, 0], t: PAT.blotches, e: 0.28, par: 'wing' }),
    B(0.24, 0.035, 0.16, 0, 0, 0, UM_W2, { o: [-0.30, -0.01, -0.44], r: [0, 0.36, 0], t: PAT.plumes, e: 0.36, par: 'wing' }),
    B(0.18, 0.045, 0.16, 0, 0, 0, UM_DARK, { o: [-0.22, 0.008, -0.24], r: [0, 0.785, 0], par: 'wing' }),
    B(0.125, 0.052, 0.11, 0, 0, 0, UM_TEAL, { o: [-0.22, 0.012, -0.24], r: [0, 0.785, 0], e: 0.85, par: 'wing' }),
    B(0.30, 0.03, 0.036, 0, 0, 0, UM_RUFF, { o: [-0.18, 0.01, -0.32], r: [0, 0.56, 0], e: 0.42, par: 'wing' }),
    // Outer wingtip stage with scalloped pinions, concentric eyespot (<=0.92) & twin Luna swallowtail streamers
    B(0.46, 0.038, 0.44, -0.46, 0, 0.04, UM_W2, { o: [-0.23, 0, 0.04], r: [0, -0.16, 0], t: PAT.plumes, e: 0.44, a: 'wingA2', par: 'wing', n: 'tip' }),
    B(0.45, 0.05, 0.075, 0, 0, 0, UM_RUFF, { o: [-0.23, 0.012, 0.25], r: [0, -0.16, 0], e: 0.42, par: 'tip' }),
    B(0.24, 0.036, 0.18, 0, 0, 0, UM_W2, { o: [-0.46, 0.004, 0.16], r: [0, -0.32, 0], t: PAT.plumes, e: 0.54, par: 'tip' }),
    B(0.18, 0.034, 0.14, 0, 0, 0, UM_W1, { o: [-0.44, 0, 0.01], r: [0, -0.12, 0], t: PAT.plumes, e: 0.40, par: 'tip' }),
    B(0.16, 0.034, 0.14, 0, 0, 0, UM_W1, { o: [-0.40, -0.004, -0.14], r: [0, 0.14, 0], t: PAT.plumes, e: 0.38, par: 'tip' }),
    B(0.34, 0.03, 0.038, 0, 0, 0, UM_SPOT, { o: [-0.26, 0.014, 0.13], r: [0, -0.24, 0], e: 0.56, par: 'tip' }),
    B(0.32, 0.03, 0.036, 0, 0, 0, UM_TEAL, { o: [-0.25, 0.014, -0.04], r: [0, 0.06, 0], e: 0.58, par: 'tip' }),
    B(0.22, 0.048, 0.22, 0, 0, 0, UM_DARK, { o: [-0.21, 0.01, 0.02], r: [0, 0.785, 0], par: 'tip' }),
    B(0.145, 0.054, 0.145, 0, 0, 0, UM_SPOT, { o: [-0.21, 0.013, 0.02], r: [0, 0.785, 0], e: 0.88, par: 'tip' }),
    B(0.075, 0.058, 0.075, 0, 0, 0, UM_TEAL, { o: [-0.21, 0.016, 0.02], r: [0, 0.785, 0], e: 0.92, par: 'tip' }),
    B(0.10, 0.032, 0.30, 0, 0, 0, UM_W2, { o: [-0.07, -0.01, -0.32], r: [0, 0.18, 0], t: PAT.plumes, e: 0.48, par: 'tip' }),
    B(0.08, 0.032, 0.26, 0, 0, 0, UM_W2, { o: [-0.12, -0.01, -0.54], r: [0, 0.24, 0], t: PAT.plumes, e: 0.56, par: 'tip' }),
    B(0.072, 0.034, 0.22, 0, 0, 0, UM_TEAL, { o: [-0.16, -0.01, -0.72], r: [0, 0.28, 0], e: 0.85, par: 'tip' }),
    B(0.12, 0.036, 0.12, 0, 0, 0, UM_EYE, { o: [-0.19, -0.008, -0.84], r: [0, 0.785, 0], e: 0.92, par: 'tip' }),
    B(0.055, 0.028, 0.24, 0, 0, 0, UM_RUFF, { o: [-0.24, -0.01, -0.34], r: [0, 0.34, 0], e: 0.52, par: 'tip' }),
    B(0.045, 0.028, 0.18, 0, 0, 0, UM_SPOT, { o: [-0.31, -0.01, -0.52], r: [0, 0.40, 0], e: 0.78, par: 'tip' }),
  ]),
];

// ---- 4. Glowmaw (Sagāl) — bioluminescent cavern drake-hound (h = 1.0) ----------------------
const GM_HIDE = 0x1e2e36, GM_DARK = 0x121e26, GM_LIMB = 0x2a444c;
const GM_FIN = 0x2e8e8a, GM_GLOW = 0x3ceec8, GM_FANG = 0xc8fff4;
const glowmaw: Part[] = [
  // Deep V-tapered armored reptilian drake torso (body, breath), waist & haunches
  B(0.66, 0.50, 0.64, 0, 0.68, 0.22, GM_HIDE, { t: PAT.scales, a: 'breath', n: 'body' }),
  B(0.56, 0.16, 0.54, 0, 0.24, 0.16, GM_DARK, { r: [-0.14, 0, 0], t: PAT.scales, par: 'body' }),
  B(0.46, 0.14, 0.44, 0, -0.22, 0.16, GM_LIMB, { r: [0.10, 0, 0], t: PAT.bands, par: 'body' }),
  B(0.14, 0.08, 0.46, 0, -0.26, 0.18, GM_FIN, { r: [0.08, 0, 0], e: 0.72, par: 'body' }),
  B(0.52, 0.40, 0.46, 0, -0.04, -0.34, GM_DARK, { r: [-0.08, 0, 0], t: PAT.scales, par: 'body' }),
  B(0.48, 0.38, 0.36, 0, -0.06, -0.66, GM_HIDE, { r: [-0.12, 0, 0], t: PAT.scales, par: 'body' }),
  B(0.38, 0.12, 0.56, 0, -0.22, -0.44, GM_LIMB, { r: [-0.06, 0, 0], t: PAT.bands, par: 'body' }),
  // 7-spine serrated bioluminescent cyan-teal dorsal fin ridge + webbed membranes
  ...([
    [0.20, 0.20, 0.11, 0.44, -0.22], [0.28, 0.26, 0.13, 0.26, -0.30],
    [0.32, 0.28, 0.14, 0.06, -0.36], [0.30, 0.26, 0.13, -0.14, -0.42],
    [0.25, 0.24, 0.12, -0.34, -0.46], [0.20, 0.20, 0.10, -0.52, -0.50],
    [0.15, 0.16, 0.09, -0.68, -0.54],
  ] as const).map(([h, l, w, z, rx], i) => B(w * 0.5, h, l, 0, 0.30, z, i % 2 ? GM_GLOW : GM_FIN, {
    r: [rx, 0, 0], t: PAT.scales, e: i % 2 ? 0.86 : 0.68, par: 'body',
  })),
  B(0.036, 0.15, 0.34, 0, 0.25, 0.24, GM_FIN, { r: [-0.16, 0, 0], e: 0.62, par: 'body' }),
  B(0.034, 0.16, 0.38, 0, 0.24, -0.10, GM_FIN, { r: [-0.22, 0, 0], e: 0.64, par: 'body' }),
  B(0.030, 0.13, 0.34, 0, 0.21, -0.46, GM_FIN, { r: [-0.26, 0, 0], e: 0.60, par: 'body' }),
  // Sculpted neck -> head predator drake skull + hinged glowing-throated jawB
  B(0.42, 0.36, 0.34, 0, 0.04, 0.30, GM_HIDE, { t: PAT.scales, par: 'body', n: 'neck' }),
  B(0.28, 0.12, 0.26, 0, -0.15, 0.06, GM_FIN, { r: [0.24, 0, 0], e: 0.72, par: 'neck' }),
  B(0.32, 0.11, 0.24, 0, 0.18, 0.02, GM_DARK, { r: [-0.28, 0, 0], t: PAT.scales, par: 'neck' }),
  B(0.48, 0.38, 0.46, 0, 0.04, 0.18, GM_HIDE, { t: PAT.scales, a: 'head', par: 'neck', n: 'head' }),
  B(0.36, 0.19, 0.42, 0, 0, 0, GM_DARK, { o: [0, 0.01, 0.36], t: PAT.scales, par: 'head' }),
  B(0.24, 0.09, 0.34, 0, 0, 0, GM_HIDE, { o: [0, 0.12, 0.34], r: [0.16, 0, 0], t: PAT.scales, par: 'head' }),
  B(0.26, 0.08, 0.14, 0, 0, 0, GM_FIN, { o: [0, 0.105, 0.52], r: [0.18, 0, 0], e: 0.56, par: 'head' }),
  B(0.14, 0.06, 0.12, 0, 0, 0, GM_DARK, { o: [0, 0.11, 0.56], r: [0.28, 0, 0], par: 'head' }),
  B(0.24, 0.055, 0.28, 0, 0, 0, GM_GLOW, { o: [0, -0.075, 0.34], e: 0.84, par: 'head' }),
  // Hinged lower jaw with glowing throat & armored chin keel
  B(0.32, 0.11, 0.40, 0, -0.11, 0.14, GM_DARK, { o: [0, -0.02, 0.18], t: PAT.scales, a: 'jawB', par: 'head', n: 'jaw' }),
  B(0.20, 0.05, 0.26, 0, 0, 0, GM_GLOW, { o: [0, 0.035, 0.17], e: 0.88, par: 'jaw' }),
  B(0.22, 0.075, 0.26, 0, 0, 0, GM_LIMB, { o: [0, -0.06, 0.22], r: [-0.14, 0, 0], t: PAT.scales, par: 'jaw' }),
  ...sym([
    // Beveled flank gill-plates, glowing cyan gill vents (<=0.78) & muscular haunch plates
    B(0.085, 0.26, 0.44, -0.34, 0.06, 0.16, GM_DARK, { r: [0.06, -0.12, 0.22], t: PAT.scales, par: 'body' }),
    B(0.075, 0.20, 0.36, -0.32, -0.04, 0.12, GM_HIDE, { r: [0.04, -0.10, -0.16], t: PAT.scales, par: 'body' }),
    B(0.048, 0.12, 0.10, -0.345, 0.04, 0.26, GM_GLOW, { r: [0, -0.14, 0.18], e: 0.78, par: 'body' }),
    B(0.048, 0.12, 0.10, -0.345, 0.03, 0.12, GM_GLOW, { r: [0, -0.12, 0.18], e: 0.76, par: 'body' }),
    B(0.045, 0.11, 0.10, -0.340, 0.02, -0.02, GM_FIN, { r: [0, -0.10, 0.18], e: 0.72, par: 'body' }),
    B(0.08, 0.24, 0.34, -0.27, -0.02, -0.52, GM_DARK, { r: [-0.10, 0.14, 0.20], t: PAT.scales, par: 'body' }),
    B(0.048, 0.085, 0.28, -0.295, -0.01, -0.44, GM_GLOW, { r: [-0.08, 0.12, 0.14], e: 0.74, par: 'body' }),
    B(0.07, 0.16, 0.22, -0.22, 0.04, 0.04, GM_DARK, { r: [0, -0.20, 0.24], t: PAT.scales, par: 'neck' }),
    // Head cheek armor, recessed glowing eyes (<=0.92), heavy angled brow, 2-seg brow horns & fin-ears
    B(0.08, 0.16, 0.28, 0, 0, 0, GM_DARK, { o: [-0.23, -0.05, 0.18], r: [0.06, -0.24, 0.16], t: PAT.scales, par: 'head' }),
    B(0.075, 0.105, 0.14, 0, 0, 0, GM_DARK, { o: [-0.225, 0.07, 0.14], r: [0, -0.14, 0], par: 'head' }),
    B(0.068, 0.082, 0.115, 0, 0, 0, GM_GLOW, { o: [-0.238, 0.07, 0.148], r: [0, -0.14, 0], e: 0.92, par: 'head' }),
    B(0.105, 0.068, 0.22, 0, 0, 0, GM_DARK, { o: [-0.21, 0.148, 0.15], r: [0.22, -0.12, -0.18], t: PAT.scales, par: 'head' }),
    B(0.075, 0.22, 0.085, 0, 0, 0, GM_LIMB, { o: [-0.19, 0.22, 0.01], r: [-0.56, 0, 0.34], t: PAT.scales, par: 'head' }),
    B(0.052, 0.20, 0.06, 0, 0, 0, GM_FIN, { o: [-0.25, 0.34, -0.12], r: [-0.78, 0, 0.42], e: 0.62, par: 'head' }),
    B(0.095, 0.28, 0.14, -0.20, 0.16, -0.08, GM_FIN, { o: [-0.06, 0.09, -0.05], r: [-0.46, 0, 0.44], e: 0.60, a: 'earA', par: 'head', n: 'ear' }),
    B(0.045, 0.22, 0.12, 0, 0, 0, GM_GLOW, { o: [-0.11, 0.16, -0.10], r: [-0.54, 0, 0.52], e: 0.78, par: 'ear' }),
    // Interlocking upper & lower glowing crystal fangs (<=0.90)
    B(0.05, 0.125, 0.05, 0, 0, 0, GM_FANG, { o: [-0.115, -0.10, 0.50], r: [0.12, 0, 0.08], e: 0.90, par: 'head' }),
    B(0.042, 0.09, 0.042, 0, 0, 0, GM_FANG, { o: [-0.135, -0.09, 0.38], r: [0.08, 0, 0.06], e: 0.86, par: 'head' }),
    B(0.038, 0.075, 0.038, 0, 0, 0, GM_FANG, { o: [-0.145, -0.08, 0.27], r: [0.06, 0, 0.06], e: 0.80, par: 'head' }),
    B(0.046, 0.105, 0.046, 0, 0, 0, GM_FANG, { o: [-0.105, 0.065, 0.34], r: [-0.10, 0, -0.08], e: 0.90, par: 'jaw' }),
    B(0.038, 0.075, 0.038, 0, 0, 0, GM_FANG, { o: [-0.125, 0.055, 0.22], r: [-0.08, 0, -0.06], e: 0.82, par: 'jaw' }),
    // 3-joint articulated muscular forelegs (legA -> shinA -> footA) with forearm fins & 3-clawed paws at y = 0
    B(0.20, 0.28, 0.22, -0.26, 0.48, 0.38, GM_LIMB, { o: [0, -0.12, 0], t: PAT.scales, a: 'legA', n: 'fl' }),
    B(0.11, 0.22, 0.18, 0, 0, 0, GM_DARK, { o: [-0.09, -0.08, 0.02], r: [0, 0, 0.22], t: PAT.scales, par: 'fl' }),
    B(0.145, 0.24, 0.155, 0, -0.22, 0, GM_DARK, { o: [0, -0.11, 0.02], t: PAT.scales, a: 'shinA', par: 'fl', n: 'fls' }),
    B(0.048, 0.20, 0.11, 0, 0, 0, GM_FIN, { o: [-0.085, -0.08, -0.06], r: [-0.36, 0, 0.26], e: 0.62, par: 'fls' }),
    B(0.04, 0.15, 0.085, 0, 0, 0, GM_GLOW, { o: [-0.095, -0.14, -0.09], r: [-0.46, 0, 0.32], e: 0.78, par: 'fls' }),
    B(0.15, 0.075, 0.16, 0, 0, 0, GM_LIMB, { o: [0, -0.19, 0.03], r: [0.10, 0, 0], t: PAT.scales, par: 'fls' }),
    B(0.165, 0.08, 0.22, 0, -0.22, 0.04, GM_FIN, { o: [0, 0, 0.02], e: 0.46, a: 'footA', par: 'fls', n: 'flf' }),
    B(0.032, 0.042, 0.095, 0, 0, 0, GM_FANG, { o: [-0.058, -0.015, 0.14], r: [0.14, -0.20, 0], e: 0.74, par: 'flf' }),
    B(0.034, 0.044, 0.105, 0, 0, 0, GM_FANG, { o: [0, -0.015, 0.155], r: [0.14, 0, 0], e: 0.78, par: 'flf' }),
    B(0.032, 0.042, 0.095, 0, 0, 0, GM_FANG, { o: [0.058, -0.015, 0.14], r: [0.14, 0.20, 0], e: 0.74, par: 'flf' }),
    // 3-joint articulated muscular hindlegs (legB -> shinB -> footB) with 3-clawed paws at y = 0
    B(0.22, 0.28, 0.26, -0.25, 0.48, -0.38, GM_LIMB, { o: [0, -0.12, -0.02], t: PAT.scales, a: 'legB', n: 'hl' }),
    B(0.11, 0.20, 0.20, 0, 0, 0, GM_DARK, { o: [-0.10, -0.08, -0.02], r: [-0.14, 0, 0.20], t: PAT.scales, par: 'hl' }),
    B(0.045, 0.16, 0.08, 0, 0, 0, GM_GLOW, { o: [-0.115, -0.10, -0.04], r: [-0.18, 0, 0.18], e: 0.68, par: 'hl' }),
    B(0.145, 0.24, 0.155, 0, -0.22, -0.04, GM_DARK, { o: [0, -0.11, 0.02], t: PAT.scales, a: 'shinB', par: 'hl', n: 'hls' }),
    B(0.045, 0.16, 0.095, 0, 0, 0, GM_FIN, { o: [-0.08, -0.08, -0.07], r: [-0.42, 0, 0.24], e: 0.62, par: 'hls' }),
    B(0.165, 0.08, 0.22, 0, -0.22, 0.04, GM_FIN, { o: [0, 0, 0.02], e: 0.46, a: 'footB', par: 'hls', n: 'hlf' }),
    B(0.032, 0.042, 0.09, 0, 0, 0, GM_FANG, { o: [-0.056, -0.015, 0.135], r: [0.14, -0.18, 0], e: 0.72, par: 'hlf' }),
    B(0.034, 0.044, 0.10, 0, 0, 0, GM_FANG, { o: [0, -0.015, 0.15], r: [0.14, 0, 0], e: 0.76, par: 'hlf' }),
    B(0.032, 0.042, 0.09, 0, 0, 0, GM_FANG, { o: [0.056, -0.015, 0.135], r: [0.14, 0.18, 0], e: 0.72, par: 'hlf' }),
  ]),
  // Bioluminescent 2-stage whip tail (tail -> tail2) with dorsal fin spines & forked luminous spade tip
  B(0.155, 0.14, 0.48, 0, 0.62, -0.60, GM_DARK, { o: [0, 0, -0.24], t: PAT.scales, a: 'tail', n: 'tail' }),
  B(0.055, 0.14, 0.14, 0, 0, 0, GM_FIN, { o: [0, 0.095, -0.10], r: [-0.42, 0, 0], e: 0.72, par: 'tail' }),
  B(0.052, 0.14, 0.14, 0, 0, 0, GM_GLOW, { o: [0, 0.095, -0.25], r: [-0.46, 0, 0], e: 0.84, par: 'tail' }),
  B(0.048, 0.12, 0.13, 0, 0, 0, GM_FIN, { o: [0, 0.085, -0.39], r: [-0.50, 0, 0], e: 0.76, par: 'tail' }),
  B(0.11, 0.06, 0.40, 0, 0, 0, GM_LIMB, { o: [0, -0.06, -0.22], r: [0.08, 0, 0], t: PAT.bands, par: 'tail' }),
  B(0.105, 0.095, 0.50, 0, 0, -0.46, GM_FIN, { o: [0, 0, -0.25], e: 0.66, a: 'tail2', par: 'tail', n: 'tail2' }),
  B(0.042, 0.11, 0.16, 0, 0, 0, GM_GLOW, { o: [0, 0.075, -0.16], r: [-0.52, 0, 0], e: 0.84, par: 'tail2' }),
  B(0.038, 0.10, 0.15, 0, 0, 0, GM_FIN, { o: [0, 0.07, -0.34], r: [-0.56, 0, 0], e: 0.78, par: 'tail2' }),
  B(0.20, 0.05, 0.24, 0, 0, 0, GM_GLOW, { o: [0, 0, -0.52], r: [0, 0.785, 0], e: 0.92, par: 'tail2' }),
  B(0.075, 0.042, 0.24, 0, 0, 0, GM_FANG, { o: [-0.10, 0, -0.60], r: [0, 0.42, 0], e: 0.90, par: 'tail2' }),
  B(0.075, 0.042, 0.24, 0, 0, 0, GM_FANG, { o: [0.10, 0, -0.60], r: [0, -0.42, 0], e: 0.90, par: 'tail2' }),
];

// ---- 5. Rift Ray (Vihanga) — celestial sky-manta flyer (h = 0.5) ---------------------------
const RR_BODY = 0x283884, RR_DEEP = 0x161f4e, RR_BELLY = 0x7c9ad8;
const RR_WING = 0x4864bc, RR_RIM = 0x6f94e8, RR_STAR = 0xc6e2ff, RR_GOLD = 0xf0c966;
const rift_ray: Part[] = [
  // Hydrodynamic diamond-beveled central manta body (n: 'body') & pale starlight belly
  B(0.56, 0.20, 0.88, 0, 0.30, 0.02, RR_BODY, { t: PAT.scales, n: 'body' }),
  B(0.46, 0.13, 0.68, 0, 0.36, 0.02, RR_DEEP, { r: [0.06, 0.785, 0], t: PAT.scales }),
  B(0.44, 0.12, 0.74, 0, 0.22, 0.04, RR_BELLY, { t: PAT.scales }),
  B(0.32, 0.09, 0.42, 0, 0.21, -0.34, mixCol(RR_BELLY, RR_WING, 0.35), { r: [0.12, 0, 0], t: PAT.scales }),
  B(0.38, 0.14, 0.40, 0, 0.31, 0.50, RR_DEEP, { t: PAT.scales }),
  B(0.26, 0.06, 0.15, 0, 0.25, 0.68, RR_STAR, { e: 0.52 }),
  // Glowing celestial spine, constellation rune-plates & sweeping crystalline dorsal keel
  B(0.12, 0.07, 0.82, 0, 0.41, 0.04, RR_RIM, { t: PAT.runes, e: 0.48 }),
  B(0.06, 0.16, 0.28, 0, 0.47, 0.16, RR_STAR, { r: [-0.22, 0, 0], t: PAT.crystal, e: 0.58 }),
  B(0.058, 0.18, 0.34, 0, 0.48, -0.08, RR_STAR, { r: [-0.28, 0, 0], t: PAT.crystal, e: 0.60 }),
  B(0.048, 0.13, 0.26, 0, 0.44, -0.30, RR_RIM, { r: [-0.36, 0, 0], t: PAT.crystal, e: 0.52 }),
  B(0.04, 0.09, 0.20, 0, 0.40, -0.46, RR_GOLD, { r: [-0.42, 0, 0], t: PAT.crystal, e: 0.64 }),
  B(0.15, 0.055, 0.15, 0, 0.425, 0.38, RR_GOLD, { r: [0, 0.785, 0], t: PAT.runes, e: 0.68 }),
  B(0.14, 0.055, 0.14, 0, 0.43, 0.12, RR_GOLD, { r: [0, 0.785, 0], t: PAT.runes, e: 0.68 }),
  B(0.12, 0.055, 0.12, 0, 0.425, -0.14, RR_GOLD, { r: [0, 0.785, 0], t: PAT.runes, e: 0.64 }),
  B(0.10, 0.05, 0.10, 0, 0.41, -0.36, RR_STAR, { r: [0, 0.785, 0], e: 0.56 }),
  ...sym([
    // Beveled dorsal carapace flank ridges & ventral gill slits
    B(0.13, 0.085, 0.70, -0.25, 0.36, 0.0, RR_DEEP, { r: [0, 0, 0.38], t: PAT.scales }),
    B(0.09, 0.06, 0.56, -0.32, 0.32, -0.04, RR_WING, { r: [0, 0.08, 0.48], t: PAT.crystal, e: 0.22 }),
    B(0.09, 0.04, 0.34, -0.20, 0.21, 0.16, RR_RIM, { r: [0, 0.18, -0.26], e: 0.38 }),
    // Wide-set radiant star-eyes (<=0.82) under dark brow ridges & twin curving 3-segment cephalic horn-fins
    B(0.11, 0.045, 0.14, -0.22, 0.385, 0.48, RR_DEEP, { r: [0.08, -0.12, -0.22], t: PAT.scales }),
    B(0.08, 0.068, 0.10, -0.225, 0.34, 0.48, RR_STAR, { r: [0, -0.14, 0], e: 0.78 }),
    B(0.08, 0.06, 0.18, -0.24, 0.29, 0.46, RR_BODY, { r: [0, 0.22, 0.30], t: PAT.crystal }),
    B(0.11, 0.07, 0.34, -0.22, 0.30, 0.64, RR_DEEP, { r: [0, 0.18, 0], t: PAT.scales }),
    B(0.07, 0.052, 0.26, -0.265, 0.31, 0.84, RR_RIM, { r: [0, 0.26, 0.08], t: PAT.crystal, e: 0.52 }),
    B(0.048, 0.042, 0.18, -0.23, 0.32, 1.00, RR_GOLD, { r: [0, -0.26, 0.12], t: PAT.crystal, e: 0.68 }),
    B(0.08, 0.036, 0.24, -0.17, 0.29, 0.72, RR_WING, { r: [0, 0.14, -0.16], e: 0.24 }),
    // Rear pelvic stabilizer fins
    B(0.20, 0.042, 0.26, -0.22, 0.28, -0.44, RR_DEEP, { r: [0, 0.34, -0.10], t: PAT.scales }),
    B(0.16, 0.035, 0.10, -0.28, 0.29, -0.54, RR_GOLD, { r: [0, 0.42, -0.10], e: 0.56 }),
    // 3-stage undulating manta wings (wingA -> wingA2 -> wingA3) with crystal spars, chevrons & scallops
    B(0.50, 0.08, 0.80, -0.26, 0.31, 0.04, RR_BODY, { o: [-0.25, 0, -0.02], t: PAT.scales, a: 'wingA', n: 'w1' }),
    B(0.50, 0.06, 0.12, 0, 0, 0, RR_RIM, { o: [-0.25, 0.022, 0.37], r: [0, -0.05, 0], t: PAT.crystal, e: 0.46, par: 'w1' }),
    B(0.48, 0.07, 0.09, 0, 0, 0, RR_DEEP, { o: [-0.24, 0.005, 0.30], r: [0, -0.05, 0], t: PAT.scales, par: 'w1' }),
    B(0.44, 0.04, 0.16, 0, 0, 0, RR_WING, { o: [-0.24, -0.006, -0.42], r: [0, 0.16, 0], t: PAT.scales, e: 0.16, par: 'w1' }),
    B(0.32, 0.035, 0.08, 0, 0, 0, RR_GOLD, { o: [-0.25, 0.006, -0.48], r: [0, 0.18, 0], e: 0.48, par: 'w1' }),
    B(0.20, 0.055, 0.20, 0, 0, 0, RR_STAR, { o: [-0.25, 0.05, 0.04], r: [0, 0.785, 0], t: PAT.crystal, e: 0.54, par: 'w1' }),
    B(0.11, 0.06, 0.11, 0, 0, 0, RR_GOLD, { o: [-0.25, 0.06, 0.04], r: [0, 0.785, 0], e: 0.68, par: 'w1' }),
    B(0.12, 0.048, 0.12, 0, 0, 0, RR_STAR, { o: [-0.14, 0.048, -0.22], r: [0, 0.785, 0], t: PAT.crystal, e: 0.52, par: 'w1' }),
    B(0.10, 0.045, 0.10, 0, 0, 0, RR_RIM, { o: [-0.38, 0.045, -0.18], r: [0, 0.785, 0], e: 0.48, par: 'w1' }),
    B(0.42, 0.032, 0.04, 0, 0, 0, RR_RIM, { o: [-0.25, 0.045, 0.18], r: [0, -0.16, 0], e: 0.44, par: 'w1' }),
    B(0.40, 0.032, 0.04, 0, 0, 0, RR_RIM, { o: [-0.25, 0.045, -0.12], r: [0, 0.18, 0], e: 0.42, par: 'w1' }),
    B(0.46, 0.05, 0.10, 0, 0, 0, RR_DEEP, { o: [-0.25, 0.04, -0.02], r: [0, 0.06, 0.12], t: PAT.scales, par: 'w1' }),
    B(0.38, 0.04, 0.36, 0, 0, 0, RR_BELLY, { o: [-0.24, -0.035, 0.02], r: [0, 0.06, 0], t: PAT.scales, par: 'w1' }),
    B(0.24, 0.038, 0.16, 0, 0, 0, RR_DEEP, { o: [-0.16, -0.01, -0.44], r: [0, 0.28, 0], par: 'w1' }),
    // Stage 2 mid wing (wingA2)
    B(0.46, 0.06, 0.58, -0.46, 0, -0.06, RR_WING, { o: [-0.23, 0, -0.04], r: [0, 0.14, 0], t: PAT.scales, e: 0.16, a: 'wingA2', par: 'w1', n: 'w2' }),
    B(0.46, 0.05, 0.10, 0, 0, 0, RR_RIM, { o: [-0.23, 0.014, 0.25], r: [0, 0.14, 0], t: PAT.crystal, e: 0.50, par: 'w2' }),
    B(0.18, 0.042, 0.08, 0, 0, 0, RR_STAR, { o: [-0.36, 0.024, 0.29], r: [0, 0.32, 0], t: PAT.crystal, e: 0.56, par: 'w2' }),
    B(0.28, 0.04, 0.18, 0, 0, 0, RR_DEEP, { o: [-0.14, -0.01, -0.34], r: [0, 0.26, 0], par: 'w2' }),
    B(0.22, 0.038, 0.16, 0, 0, 0, RR_BODY, { o: [-0.34, -0.01, -0.32], r: [0, 0.36, 0], par: 'w2' }),
    B(0.30, 0.032, 0.06, 0, 0, 0, RR_GOLD, { o: [-0.24, 0.005, -0.38], r: [0, 0.28, 0], e: 0.52, par: 'w2' }),
    B(0.15, 0.048, 0.15, 0, 0, 0, RR_STAR, { o: [-0.25, 0.038, -0.02], r: [0, 0.785, 0], t: PAT.crystal, e: 0.54, par: 'w2' }),
    B(0.10, 0.052, 0.10, 0, 0, 0, RR_GOLD, { o: [-0.25, 0.046, -0.02], r: [0, 0.785, 0], e: 0.68, par: 'w2' }),
    B(0.09, 0.042, 0.09, 0, 0, 0, RR_STAR, { o: [-0.12, 0.036, 0.12], r: [0, 0.785, 0], e: 0.52, par: 'w2' }),
    B(0.09, 0.042, 0.09, 0, 0, 0, RR_GOLD, { o: [-0.36, 0.036, -0.14], r: [0, 0.785, 0], e: 0.62, par: 'w2' }),
    B(0.38, 0.032, 0.038, 0, 0, 0, RR_RIM, { o: [-0.23, 0.036, 0.08], r: [0, 0.10, 0], e: 0.44, par: 'w2' }),
    B(0.36, 0.04, 0.08, 0, 0, 0, RR_DEEP, { o: [-0.23, 0.032, -0.10], r: [0, 0.22, 0.10], t: PAT.scales, par: 'w2' }),
    B(0.36, 0.036, 0.34, 0, 0, 0, RR_BELLY, { o: [-0.22, -0.028, -0.04], r: [0, 0.14, 0], par: 'w2' }),
    // Stage 3 sweeping outer crystal wingtip (wingA3)
    B(0.42, 0.042, 0.34, -0.42, 0, -0.10, RR_RIM, { o: [-0.21, 0, -0.06], r: [0, 0.24, 0], t: PAT.crystal, e: 0.42, a: 'wingA3', par: 'w2', n: 'w3' }),
    B(0.32, 0.038, 0.10, 0, 0, 0, RR_STAR, { o: [-0.25, 0.012, 0.08], r: [0, 0.24, 0], t: PAT.crystal, e: 0.58, par: 'w3' }),
    B(0.24, 0.034, 0.14, 0, 0, 0, RR_STAR, { o: [-0.44, 0.008, -0.10], r: [0, 0.34, 0], t: PAT.crystal, e: 0.60, par: 'w3' }),
    B(0.22, 0.035, 0.14, 0, 0, 0, RR_WING, { o: [-0.18, -0.006, -0.24], r: [0, 0.38, 0], t: PAT.scales, e: 0.24, par: 'w3' }),
    B(0.11, 0.042, 0.11, 0, 0, 0, RR_GOLD, { o: [-0.28, 0.024, -0.06], r: [0, 0.785, 0], e: 0.66, par: 'w3' }),
    B(0.08, 0.03, 0.26, 0, 0, 0, RR_RIM, { o: [-0.34, -0.004, -0.28], r: [0, 0.48, 0], t: PAT.crystal, e: 0.50, par: 'w3' }),
    B(0.08, 0.036, 0.08, 0, 0, 0, RR_GOLD, { o: [-0.48, 0.01, -0.14], r: [0, 0.785, 0], e: 0.70, par: 'w3' }),
  ]),
  // Multi-jointed celestial whip tail (tail -> tail2) with dorsal crystal fin & star-blade tip
  B(0.115, 0.095, 0.64, 0, 0.29, -0.42, RR_DEEP, { o: [0, 0, -0.32], t: PAT.scales, a: 'tail', n: 'tail' }),
  B(0.055, 0.11, 0.18, 0, 0, 0, RR_RIM, { o: [0, 0.08, -0.14], r: [-0.34, 0, 0], t: PAT.crystal, e: 0.48, par: 'tail' }),
  B(0.052, 0.10, 0.18, 0, 0, 0, RR_STAR, { o: [0, 0.075, -0.34], r: [-0.38, 0, 0], t: PAT.crystal, e: 0.54, par: 'tail' }),
  B(0.046, 0.085, 0.16, 0, 0, 0, RR_RIM, { o: [0, 0.065, -0.52], r: [-0.42, 0, 0], t: PAT.crystal, e: 0.48, par: 'tail' }),
  B(0.045, 0.06, 0.38, 0, 0, 0, RR_DEEP, { o: [0, -0.05, -0.28], r: [0.16, 0, 0], t: PAT.scales, par: 'tail' }),
  B(0.085, 0.045, 0.085, 0, 0, 0, RR_GOLD, { o: [0, 0.055, -0.24], r: [0, 0.785, 0], e: 0.62, par: 'tail' }),
  B(0.075, 0.042, 0.075, 0, 0, 0, RR_GOLD, { o: [0, 0.05, -0.46], r: [0, 0.785, 0], e: 0.62, par: 'tail' }),
  B(0.075, 0.06, 0.68, 0, 0, -0.62, RR_RIM, { o: [0, 0, -0.34], t: PAT.crystal, e: 0.48, a: 'tail2', par: 'tail', n: 'tail2' }),
  B(0.042, 0.075, 0.34, 0, 0, 0, RR_STAR, { o: [0, 0.055, -0.30], r: [-0.18, 0, 0], t: PAT.crystal, e: 0.54, par: 'tail2' }),
  B(0.22, 0.045, 0.28, 0, 0, 0, RR_STAR, { o: [0, 0, -0.72], r: [0, 0.785, 0], t: PAT.crystal, e: 0.66, par: 'tail2' }),
  B(0.11, 0.052, 0.14, 0, 0, 0, RR_GOLD, { o: [0, 0.012, -0.72], r: [0, 0.785, 0], e: 0.72, par: 'tail2' }),
  B(0.06, 0.036, 0.24, 0, 0, 0, RR_GOLD, { o: [-0.11, 0, -0.68], r: [0, 0.46, 0], t: PAT.crystal, e: 0.66, par: 'tail2' }),
  B(0.06, 0.036, 0.24, 0, 0, 0, RR_GOLD, { o: [0.11, 0, -0.68], r: [0, -0.46, 0], t: PAT.crystal, e: 0.66, par: 'tail2' }),
];

// ---- 6. Shardling (Sakal) — faceless crystalline golem warrior (h = 1.7, NO par!) ----------
// Never use 0xf6a0f0, never use s[2] === 0.04, never use par! Deep jewel-amethyst body so prism core & shards pop crisply!
const SH_MAIN = 0x7664b8, SH_ICE = 0xa89ce0, SH_DEEP = 0x483a82, SH_DARK = 0x2c2058;
const SH_CYAN = 0x3ea6e8, SH_ROSE = 0xa84cd4, SH_CORE = 0x76e0ff;
const shardling: Part[] = [
  // Smooth faceless crystal head (MUST have a: 'head', NO o; all other head boxes keep o[2] <= 0.04 < 0.19)
  B(0.38, 0.40, 0.38, 0, 1.44, 0, SH_ICE, { t: PAT.crystal, e: 0.12, a: 'head' }),
  // Sweeping 7-spire asymmetric crystalline tiara & sculpted rear crystal crest
  B(0.14, 0.44, 0.14, 0, 1.44, 0, SH_CYAN, { o: [0.01, 0.34, -0.04], r: [-0.20, 0.785, -0.06], t: PAT.crystal, e: 0.48, a: 'head' }),
  B(0.12, 0.34, 0.12, 0, 1.44, 0, SH_ROSE, { o: [-0.14, 0.28, -0.03], r: [-0.18, 0.4, 0.36], t: PAT.crystal, e: 0.40, a: 'head' }),
  B(0.11, 0.30, 0.11, 0, 1.44, 0, SH_ROSE, { o: [0.15, 0.25, -0.04], r: [-0.18, -0.4, -0.42], t: PAT.crystal, e: 0.38, a: 'head' }),
  B(0.095, 0.25, 0.095, 0, 1.44, 0, SH_ICE, { o: [-0.22, 0.18, -0.08], r: [-0.26, 0.3, 0.64], t: PAT.crystal, e: 0.26, a: 'head' }),
  B(0.095, 0.24, 0.095, 0, 1.44, 0, SH_ICE, { o: [0.22, 0.17, -0.08], r: [-0.26, -0.3, -0.68], t: PAT.crystal, e: 0.26, a: 'head' }),
  B(0.08, 0.20, 0.08, 0, 1.44, 0, SH_CYAN, { o: [-0.25, 0.07, -0.12], r: [-0.36, 0.25, 0.92], t: PAT.crystal, e: 0.42, a: 'head' }),
  B(0.08, 0.20, 0.08, 0, 1.44, 0, SH_CYAN, { o: [0.25, 0.07, -0.12], r: [-0.36, -0.25, -0.92], t: PAT.crystal, e: 0.42, a: 'head' }),
  B(0.28, 0.26, 0.12, 0, 1.44, 0, SH_DEEP, { o: [0, 0.08, -0.20], r: [-0.16, 0, 0], t: PAT.crystal, e: 0.10, a: 'head' }),
  B(0.16, 0.28, 0.10, 0, 1.44, 0, SH_DARK, { o: [0, 0.20, -0.22], r: [-0.38, 0.785, 0], t: PAT.crystal, e: 0.12, a: 'head' }),
  B(0.10, 0.18, 0.12, 0, 1.44, 0, SH_DEEP, { o: [-0.18, 0.02, -0.04], r: [0.10, -0.22, 0.28], t: PAT.crystal, e: 0.10, a: 'head' }),
  B(0.10, 0.18, 0.12, 0, 1.44, 0, SH_DEEP, { o: [0.18, 0.02, -0.04], r: [0.10, 0.22, -0.28], t: PAT.crystal, e: 0.10, a: 'head' }),
  B(0.11, 0.12, 0.09, 0, 1.44, 0, SH_MAIN, { o: [-0.12, 0.20, 0.02], r: [0.14, 0.32, 0.22], t: PAT.crystal, e: 0.14, a: 'head' }),
  B(0.11, 0.12, 0.09, 0, 1.44, 0, SH_MAIN, { o: [0.12, 0.20, 0.02], r: [0.14, -0.32, -0.22], t: PAT.crystal, e: 0.14, a: 'head' }),
  // V-tapered faceted crystal cuirass, collar shards & pulsing luminous prism heart-core (<=0.74)
  B(0.66, 0.50, 0.40, 0, 1.00, 0, SH_MAIN, { t: PAT.crystal, e: 0.08 }),
  B(0.46, 0.24, 0.34, 0, 0.77, 0, SH_DARK, { t: PAT.crystal, e: 0.06 }),
  B(0.36, 0.14, 0.30, 0, 0.67, 0, SH_DEEP, { r: [0, 0.785, 0], t: PAT.crystal, e: 0.08 }),
  B(0.26, 0.26, 0.14, 0, 1.04, 0.17, SH_DARK, { r: [0, 0, 0.785], t: PAT.crystal, e: 0.12 }),
  B(0.18, 0.18, 0.15, 0, 1.04, 0.205, SH_CORE, { r: [0, 0, 0.785], t: PAT.crystal, e: 0.72, a: 'pulse' }),
  B(0.11, 0.24, 0.11, 0, 1.04, 0.215, SH_ICE, { r: [0, 0.785, 0], t: PAT.crystal, e: 0.58, a: 'pulse' }),
  B(0.44, 0.13, 0.38, 0, 1.24, -0.02, SH_DEEP, { r: [0.06, 0, 0], t: PAT.crystal, e: 0.10 }),
  B(0.28, 0.16, 0.12, 0, 1.28, -0.21, SH_DARK, { r: [-0.28, 0, 0], t: PAT.crystal, e: 0.10 }),
  B(0.11, 0.22, 0.11, 0, 1.16, -0.23, SH_CYAN, { r: [-0.36, 0.785, 0], t: PAT.crystal, e: 0.42 }),
  B(0.10, 0.20, 0.10, 0, 0.98, -0.22, SH_ROSE, { r: [-0.42, 0.785, 0], t: PAT.crystal, e: 0.36 }),
  B(0.085, 0.16, 0.085, 0, 0.82, -0.20, SH_CYAN, { r: [-0.48, 0.785, 0], t: PAT.crystal, e: 0.36 }),
  B(0.18, 0.22, 0.10, 0, 0.68, 0.17, SH_DEEP, { r: [-0.14, 0, 0.785], t: PAT.crystal, e: 0.12 }),
  B(0.12, 0.18, 0.085, 0, 0.58, 0.19, SH_CYAN, { r: [-0.20, 0, 0.785], t: PAT.crystal, e: 0.38 }),
  // 9 floating halo crystal prisms fanning behind shoulders (a: 'bob')
  ...([
    [0, 1.64, -0.36, SH_CYAN, 0.14, 0.40, 0, 0],
    [-0.28, 1.56, -0.35, SH_ROSE, 0.12, 0.34, 0.30, 0.7],
    [0.28, 1.56, -0.35, SH_ROSE, 0.12, 0.34, -0.30, 1.4],
    [-0.50, 1.38, -0.33, SH_ICE, 0.11, 0.30, 0.58, 2.1],
    [0.50, 1.38, -0.33, SH_ICE, 0.11, 0.30, -0.58, 2.8],
    [-0.60, 1.12, -0.30, SH_CYAN, 0.10, 0.26, 0.86, 3.5],
    [0.60, 1.12, -0.30, SH_CYAN, 0.10, 0.26, -0.86, 4.2],
    [-0.46, 0.86, -0.28, SH_ROSE, 0.095, 0.22, 1.14, 4.9],
    [0.46, 0.86, -0.28, SH_ROSE, 0.095, 0.22, -1.14, 5.6],
  ] as const).map(([x, y, z, c, w, h, rz, ap]) =>
    B(w, h, w, x, y, z, c, { r: [-0.22, 0.785, rz], t: PAT.crystal, e: 0.44, a: 'bob', ap })),
  // Symmetrical faceted torso plates, hip crystal skirts, shoulder spires, prism-blade arms & legs (NO par!)
  ...sym([
    B(0.24, 0.32, 0.14, -0.23, 1.06, 0.16, SH_DEEP, { r: [0.06, -0.36, 0.16], t: PAT.crystal, e: 0.10 }),
    B(0.16, 0.20, 0.11, -0.21, 0.88, 0.14, SH_MAIN, { r: [-0.08, -0.32, -0.14], t: PAT.crystal, e: 0.10 }),
    B(0.16, 0.12, 0.14, -0.24, 1.25, 0.10, SH_ICE, { r: [0.16, -0.26, 0.30], t: PAT.crystal, e: 0.16 }),
    B(0.18, 0.24, 0.12, -0.22, 1.08, -0.17, SH_DEEP, { r: [-0.14, 0.30, 0.18], t: PAT.crystal, e: 0.10 }),
    B(0.11, 0.16, 0.11, -0.18, 1.24, -0.16, SH_CYAN, { r: [-0.24, 0.42, 0.26], t: PAT.crystal, e: 0.32 }),
    B(0.14, 0.24, 0.12, -0.22, 0.73, 0.14, SH_CYAN, { r: [-0.18, -0.28, 0.22], t: PAT.crystal, e: 0.28 }),
    B(0.18, 0.26, 0.24, -0.27, 0.72, 0.01, SH_DEEP, { r: [0, 0.24, 0.26], t: PAT.crystal, e: 0.10 }),
    B(0.14, 0.22, 0.16, -0.24, 0.70, -0.14, SH_DARK, { r: [0.20, 0.34, 0.22], t: PAT.crystal, e: 0.08 }),
    B(0.10, 0.18, 0.10, -0.32, 0.62, 0.04, SH_ROSE, { r: [-0.12, 0.45, 0.34], t: PAT.crystal, e: 0.32 }),
    // Towering tilted crystalline shoulder spires + faceted prism-blade forearms (armA/armB)
    B(0.24, 0.20, 0.24, -0.46, 1.22, 0, SH_DEEP, { o: [-0.02, 0.02, 0], r: [0, 0.30, 0.20], t: PAT.crystal, e: 0.10, a: 'armA' }),
    B(0.18, 0.48, 0.18, -0.46, 1.22, 0, SH_CYAN, { o: [-0.09, 0.20, 0], r: [0, 0.42, 0.44], t: PAT.crystal, e: 0.40, a: 'armA' }),
    B(0.12, 0.34, 0.12, -0.46, 1.22, 0, SH_ROSE, { o: [-0.19, 0.10, -0.06], r: [-0.22, 0.50, 0.78], t: PAT.crystal, e: 0.36, a: 'armA' }),
    B(0.10, 0.24, 0.10, -0.46, 1.22, 0, SH_ICE, { o: [-0.12, 0.14, 0.10], r: [0.24, 0.35, 0.52], t: PAT.crystal, e: 0.22, a: 'armA' }),
    B(0.09, 0.24, 0.09, -0.46, 1.22, 0, SH_CYAN, { o: [-0.08, 0.16, -0.12], r: [-0.34, 0.40, 0.48], t: PAT.crystal, e: 0.36, a: 'armA' }),
    B(0.085, 0.22, 0.085, -0.46, 1.22, 0, SH_ROSE, { o: [-0.16, -0.04, 0.08], r: [0.22, 0.38, 0.56], t: PAT.crystal, e: 0.32, a: 'armA' }),
    B(0.20, 0.30, 0.20, -0.46, 1.22, 0, SH_MAIN, { o: [0, -0.18, 0], t: PAT.crystal, e: 0.08, a: 'armA' }),
    B(0.10, 0.24, 0.12, -0.46, 1.22, 0, SH_DEEP, { o: [-0.10, -0.18, 0.02], r: [0, 0.35, 0.16], t: PAT.crystal, e: 0.10, a: 'armA' }),
    B(0.10, 0.20, 0.11, -0.46, 1.22, 0, SH_ROSE, { o: [-0.12, -0.34, -0.08], r: [-0.40, 0.42, 0.36], t: PAT.crystal, e: 0.34, a: 'armA' }),
    B(0.14, 0.12, 0.14, -0.46, 1.22, 0, SH_CYAN, { o: [-0.04, -0.34, 0.04], r: [0.16, 0.785, 0.18], t: PAT.crystal, e: 0.32, a: 'armA' }),
    B(0.24, 0.36, 0.26, -0.46, 1.22, 0, SH_DEEP, { o: [-0.02, -0.46, 0.04], r: [0.12, 0.22, 0], t: PAT.crystal, e: 0.14, a: 'armA' }),
    B(0.08, 0.32, 0.10, -0.46, 1.22, 0, SH_CORE, { o: [-0.11, -0.48, 0.06], r: [0.14, 0.42, 0.10], t: PAT.crystal, e: 0.56, a: 'armA' }),
    B(0.10, 0.30, 0.16, -0.46, 1.22, 0, SH_DARK, { o: [-0.12, -0.52, -0.02], r: [0.18, 0.20, 0.18], t: PAT.crystal, e: 0.14, a: 'armA' }),
    B(0.08, 0.20, 0.10, -0.46, 1.22, 0, SH_CYAN, { o: [0.06, -0.48, 0.08], r: [0.16, -0.32, -0.16], t: PAT.crystal, e: 0.36, a: 'armA' }),
    B(0.14, 0.30, 0.22, -0.46, 1.22, 0, SH_ROSE, { o: [-0.05, -0.66, 0.12], r: [0.24, 0, 0.12], t: PAT.crystal, e: 0.42, a: 'armA' }),
    B(0.09, 0.26, 0.14, -0.46, 1.22, 0, SH_CYAN, { o: [-0.07, -0.80, 0.18], r: [0.30, 0, 0.14], t: PAT.crystal, e: 0.56, a: 'armA' }),
    B(0.07, 0.18, 0.10, -0.46, 1.22, 0, SH_ICE, { o: [-0.13, -0.68, 0.08], r: [0.22, 0.35, 0.38], t: PAT.crystal, e: 0.38, a: 'armA' }),
    B(0.07, 0.15, 0.09, -0.46, 1.22, 0, SH_CYAN, { o: [0.04, -0.66, 0.14], r: [0.28, -0.3, -0.22], t: PAT.crystal, e: 0.44, a: 'armA' }),
    // Angular faceted leg crystals with protruding knee-prisms, calf spurs & beveled sabatons at y = 0
    B(0.24, 0.36, 0.24, -0.20, 0.72, 0, SH_DEEP, { o: [0, -0.18, 0], t: PAT.crystal, e: 0.08, a: 'legA' }),
    B(0.10, 0.28, 0.16, -0.20, 0.72, 0, SH_MAIN, { o: [-0.11, -0.18, 0.02], r: [0, 0.24, 0.16], t: PAT.crystal, e: 0.10, a: 'legA' }),
    B(0.14, 0.24, 0.10, -0.20, 0.72, 0, SH_ICE, { o: [0, -0.17, 0.11], r: [-0.12, 0, 0], t: PAT.crystal, e: 0.14, a: 'legA' }),
    B(0.10, 0.16, 0.10, -0.20, 0.72, 0, SH_ROSE, { o: [-0.14, -0.22, -0.06], r: [-0.28, 0.45, 0.32], t: PAT.crystal, e: 0.30, a: 'legA' }),
    B(0.20, 0.19, 0.18, -0.20, 0.72, 0, SH_CYAN, { o: [0, -0.34, 0.095], r: [0.28, 0.42, 0], t: PAT.crystal, e: 0.38, a: 'legA' }),
    B(0.09, 0.14, 0.10, -0.20, 0.72, 0, SH_ICE, { o: [-0.12, -0.35, 0.06], r: [0.16, -0.30, 0.28], t: PAT.crystal, e: 0.20, a: 'legA' }),
    B(0.085, 0.13, 0.095, -0.20, 0.72, 0, SH_DEEP, { o: [0.10, -0.35, 0.05], r: [0.16, 0.30, -0.24], t: PAT.crystal, e: 0.12, a: 'legA' }),
    B(0.22, 0.34, 0.22, -0.20, 0.72, 0, SH_MAIN, { o: [0, -0.52, 0], t: PAT.crystal, e: 0.08, a: 'legA' }),
    B(0.10, 0.26, 0.09, -0.20, 0.72, 0, SH_ICE, { o: [0, -0.51, 0.11], r: [-0.10, 0, 0], t: PAT.crystal, e: 0.18, a: 'legA' }),
    B(0.095, 0.22, 0.095, -0.20, 0.72, 0, SH_ROSE, { o: [-0.08, -0.48, -0.11], r: [-0.38, 0.42, 0.24], t: PAT.crystal, e: 0.32, a: 'legA' }),
    B(0.08, 0.16, 0.09, -0.20, 0.72, 0, SH_CYAN, { o: [-0.12, -0.60, 0.02], r: [0.12, 0.35, 0.34], t: PAT.crystal, e: 0.34, a: 'legA' }),
    B(0.075, 0.12, 0.09, -0.20, 0.72, 0, SH_ROSE, { o: [0, -0.63, -0.12], r: [-0.42, 0.42, 0], t: PAT.crystal, e: 0.30, a: 'legA' }),
    B(0.26, 0.10, 0.30, -0.20, 0.72, 0, SH_DARK, { o: [0, -0.67, 0.03], t: PAT.crystal, e: 0.06, a: 'legA' }),
    B(0.18, 0.08, 0.16, -0.20, 0.72, 0, SH_DEEP, { o: [0, -0.675, 0.19], r: [0.14, 0.42, 0], t: PAT.crystal, e: 0.12, a: 'legA' }),
  ]),
];

// ---- 7. Aether Wisp (Kajjot) — celestial astrolabe spirit (h = 0.6, glow: true) ------------
const AW_CORE = 0x4aa4e8, AW_SAPPHIRE = 0x223e8c, AW_INDIGO = 0x162256;
const AW_ICE = 0xc8e8ff, AW_RING = 0x6288cc, AW_GOLD = 0xe8c45c, AW_MOTE = 0x6ec8f8;
const AW_CY = 0.52;
const aether_wisp: Part[] = [
  // Multi-faceted ice-blue & deep-sapphire crystalline star core + crisp starburst needles
  B(0.26, 0.26, 0.26, 0, AW_CY, 0, AW_CORE, { r: [0.62, 0.785, 0], t: PAT.crystal, e: 0.62, a: 'pulse' }),
  B(0.22, 0.22, 0.22, 0, AW_CY, 0, AW_SAPPHIRE, { r: [-0.52, 0.39, 0.52], t: PAT.crystal, e: 0.34, a: 'pulse' }),
  B(0.18, 0.18, 0.18, 0, AW_CY, 0, AW_ICE, { r: [0, 0.785, 0.62], t: PAT.crystal, e: 0.74, a: 'pulse' }),
  ...ring(4, (c, sn, i) => B(0.08, 0.14, 0.06, 0, AW_CY, 0, AW_INDIGO, {
    o: [c * 0.16, sn * 0.16, 0], r: [0.35, 0.785, i * 1.5708], t: PAT.plate, e: 0.16, a: 'pulse',
  })),
  B(0.50, 0.048, 0.048, 0, AW_CY, 0, AW_ICE, { e: 0.68, a: 'pulse' }),
  B(0.048, 0.50, 0.048, 0, AW_CY, 0, AW_ICE, { e: 0.68, a: 'pulse' }),
  B(0.048, 0.048, 0.50, 0, AW_CY, 0, AW_ICE, { e: 0.68, a: 'pulse' }),
  B(0.38, 0.036, 0.036, 0, AW_CY, 0, AW_MOTE, { r: [0, 0.785, 0.785], e: 0.58, a: 'pulse' }),
  B(0.38, 0.036, 0.036, 0, AW_CY, 0, AW_MOTE, { r: [0, -0.785, 0.785], e: 0.58, a: 'pulse' }),
  B(0.38, 0.036, 0.036, 0, AW_CY, 0, AW_MOTE, { r: [0, 0.785, -0.785], e: 0.58, a: 'pulse' }),
  B(0.38, 0.036, 0.036, 0, AW_CY, 0, AW_MOTE, { r: [0, -0.785, -0.785], e: 0.58, a: 'pulse' }),
  // Outer sky-steel & deep-indigo gyroscopic astrolabe ring (orbitX) with rune inlays & gilded compass finials
  ...ring(12, (c, sn, i) => B(0.044, 0.20, 0.056, 0, AW_CY, 0, i % 2 ? AW_INDIGO : AW_RING, {
    o: [c * 0.36, sn * 0.36, 0], r: [0, 0, (i / 12) * 6.2832], t: i % 2 ? PAT.runes : PAT.crystal, e: i % 2 ? 0.16 : 0.38, a: 'orbitX',
  })),
  ...ring(8, (c, sn, i) => B(0.036, 0.11, 0.068, 0, AW_CY, 0, AW_GOLD, {
    o: [c * 0.335, sn * 0.335, 0], r: [0, 0, (i / 8) * 6.2832], t: PAT.runes, e: 0.52, a: 'orbitX',
  })),
  ...ring(4, (c, sn, i) => [
    B(0.08, 0.08, 0.08, 0, AW_CY, 0, AW_GOLD, {
      o: [c * 0.39, sn * 0.39, 0], r: [0, 0.785, i * 1.5708 - 1.5708], t: PAT.crystal, e: 0.58, a: 'orbitX',
    }),
    B(0.052, 0.14, 0.052, 0, AW_CY, 0, AW_ICE, {
      o: [c * 0.45, sn * 0.45, 0], r: [0, 0.785, i * 1.5708 - 1.5708], t: PAT.crystal, e: 0.66, a: 'orbitX',
    }),
  ]).flat(),
  // Inner counter-rotating meridian ring (orbitY, k: -1) with gilded nodes & polar crystal spires
  ...ring(12, (c, sn, i) => B(0.05, 0.042, 0.17, 0, AW_CY, 0, i % 2 ? AW_SAPPHIRE : AW_RING, {
    o: [0, c * 0.29, sn * 0.29], r: [(i / 12) * 6.2832, 0, 0], t: PAT.crystal, e: i % 2 ? 0.22 : 0.44, a: 'orbitY', k: -1,
  })),
  ...ring(4, (c, sn, i) => B(0.068, 0.068, 0.068, 0, AW_CY, 0, AW_GOLD, {
    o: [0, c * 0.295, sn * 0.295], r: [i * 1.5708 + 0.785, 0.785, 0], t: PAT.crystal, e: 0.58, a: 'orbitY', k: -1,
  })),
  B(0.09, 0.055, 0.09, 0, AW_CY, 0, AW_GOLD, { o: [0, 0.33, 0], r: [0, 0.785, 0], t: PAT.runes, e: 0.56, a: 'orbitY', k: -1 }),
  B(0.055, 0.14, 0.055, 0, AW_CY, 0, AW_SAPPHIRE, { o: [0, 0.40, 0], r: [0, 0.785, 0], t: PAT.crystal, e: 0.40, a: 'orbitY', k: -1 }),
  B(0.036, 0.08, 0.036, 0, AW_CY, 0, AW_ICE, { o: [0, 0.47, 0], r: [0, 0.785, 0], e: 0.72, a: 'orbitY', k: -1 }),
  B(0.09, 0.055, 0.09, 0, AW_CY, 0, AW_GOLD, { o: [0, -0.33, 0], r: [0, 0.785, 0], t: PAT.runes, e: 0.56, a: 'orbitY', k: -1 }),
  B(0.055, 0.14, 0.055, 0, AW_CY, 0, AW_SAPPHIRE, { o: [0, -0.40, 0], r: [0, 0.785, 0], t: PAT.crystal, e: 0.40, a: 'orbitY', k: -1 }),
  B(0.036, 0.08, 0.036, 0, AW_CY, 0, AW_ICE, { o: [0, -0.47, 0], r: [0, 0.785, 0], e: 0.72, a: 'orbitY', k: -1 }),
  // Tilted floating rune-plate equatorial arc (orbitZ)
  ...ring(8, (c, sn, i) => [
    B(0.13, 0.042, 0.072, 0, AW_CY, 0, i % 2 ? AW_INDIGO : AW_GOLD, {
      o: [c * 0.43, 0, sn * 0.43], r: [0.32, -(i / 8) * 6.2832, 0.28], t: PAT.runes, e: i % 2 ? 0.28 : 0.54, a: 'orbitZ',
    }),
    B(0.09, 0.026, 0.032, 0, AW_CY, 0, AW_RING, {
      o: [c * 0.41, 0.03, sn * 0.41], r: [0.22, -(i / 8) * 6.2832 + 0.39, 0.18], e: 0.38, a: 'orbitZ',
    }),
  ]).flat(),
  // Trailing starlight ribbon tendrils (tendril)
  ...ring(6, (c, sn, i) => [
    B(0.036, 0.18, 0.048, c * 0.15, AW_CY - 0.16, sn * 0.15, i % 2 ? AW_MOTE : AW_SAPPHIRE, {
      o: [0, -0.09, 0], r: [sn * 0.22, Math.atan2(c, sn), -c * 0.22], t: PAT.crystal, e: i % 2 ? 0.48 : 0.28, a: 'tendril', ap: i * 1.0472,
    }),
    B(0.042, 0.11, 0.042, c * 0.17, AW_CY - 0.16, sn * 0.17, i % 2 ? AW_ICE : AW_GOLD, {
      o: [0, -0.22, 0], r: [0.42, 0.785, 0.25], t: PAT.crystal, e: 0.64, a: 'tendril', ap: i * 1.0472,
    }),
  ]).flat(),
  // 8 orbiting faceted starlight motes (spin) + 4 drifting gilded sparks (drift)
  ...ring(8, (_c, _sn, i) => B(0.070, 0.070, 0.070, 0, AW_CY, 0, i % 2 ? AW_MOTE : AW_ICE, {
    o: [0.49, Math.sin(i * 1.5708) * 0.14, 0], r: [0.62, 0.785, 0.35], t: PAT.crystal, e: 0.66, a: 'spin', ap: i * 0.7854,
  })),
  ...ring(4, (c, sn, i) => B(0.054, 0.054, 0.054, c * 0.54, AW_CY + (i % 2 ? 0.16 : -0.14), sn * 0.54, AW_GOLD, {
    r: [0.55, 0.785, 0.4], t: PAT.crystal, e: 0.68, a: 'drift', ap: i * 1.5708,
  })),
];

// ---- 8. Ashen Raider (Shūra) — sand-country desert warrior (h = 1.8, ZERO glow!) -----------
const AR_SKIN = 0xa8846a, AR_SKIN_D = dark(AR_SKIN, 0.82);
const AR_CRIM = 0x942c24, AR_CRIM2 = 0x621814, AR_CRIM_HI = 0xb63d30;
const AR_CLOTH = 0x48444e, AR_CLOTH2 = 0x302c36;
const AR_IRON = 0x5c6270, AR_IRON_HI = 0x848b9c, AR_DARK = 0x2e313c, AR_STEEL = 0xc8ced8, AR_EDGE = 0xe4e8f0;
const AR_LEATH = 0x765034, AR_LEATH2 = 0x4e3320, AR_BRASS = 0xb48c46, AR_BRASS2 = 0x7c5d28;
const ashen_raider: Part[] = [
  // ---- 1. Articulated Pelvis, War-Belt, Sash & Layered Lamellar Tassets (20 parts) ----
  B(0.42, 0.16, 0.26, 0, 0.84, 0, AR_CLOTH2, { t: PAT.streaks, a: 'body', n: 'body' }),
  // Studded leather war-belt wrapping pelvis + faceted brass sun-buckle & studs
  B(0.47, 0.09, 0.30, 0, 0, 0, AR_LEATH, { o: [0, 0.01, 0], t: PAT.plate, par: 'body' }),
  B(0.13, 0.105, 0.06, 0, 0, 0, AR_BRASS, { o: [0, 0.01, 0.16], r: [0, 0, 0.12], t: PAT.plate, par: 'body' }),
  B(0.065, 0.065, 0.065, 0, 0, 0, AR_BRASS2, { o: [0, 0.01, 0.17], r: [0, 0, 0.785], par: 'body' }),
  // Hip utility pouch (+x) & rear leather scabbard loop
  B(0.12, 0.14, 0.11, 0, 0, 0, AR_LEATH2, { o: [0.23, -0.04, 0.09], r: [0.06, -0.18, -0.14], t: PAT.streaks, par: 'body' }),
  B(0.125, 0.045, 0.115, 0, 0, 0, AR_LEATH, { o: [0.23, 0.02, 0.095], r: [0.06, -0.18, -0.14], t: PAT.plate, par: 'body' }),
  B(0.14, 0.10, 0.10, 0, 0, 0, AR_LEATH2, { o: [-0.15, -0.02, -0.16], r: [-0.12, 0.22, 0.08], t: PAT.streaks, par: 'body' }),
  // Layered crimson desert waist sash (knotted front fold + swaying hanging sash tail + rear drape)
  B(0.49, 0.065, 0.315, 0, 0, 0, AR_CRIM, { o: [0, -0.045, 0.005], r: [0.05, 0, -0.06], t: PAT.streaks, par: 'body' }),
  B(0.15, 0.30, 0.055, -0.13, -0.05, 0.15, AR_CRIM2, { o: [0, -0.14, 0], r: [-0.08, 0.10, 0.08], t: PAT.streaks, a: 'sway', k: 0.45, par: 'body' }),
  B(0.09, 0.22, 0.045, -0.07, -0.05, 0.16, AR_CRIM_HI, { o: [0, -0.10, 0], r: [-0.10, 0.04, -0.06], t: PAT.streaks, a: 'sway', k: 0.55, ap: 0.7, par: 'body' }),
  B(0.20, 0.24, 0.055, 0, -0.06, -0.14, AR_CRIM2, { o: [0, -0.12, 0], t: PAT.streaks, a: 'cape', k: 0.42, par: 'body' }),
  // Central beveled lamellar front apron plate
  B(0.18, 0.16, 0.06, 0, 0, 0, AR_IRON, { o: [0, -0.12, 0.145], r: [-0.12, 0, 0], t: PAT.plate, par: 'body' }),
  ...sym([
    // 2-tier overlapping angled lamellar hip tassets + brass edge trim & belt studs
    B(0.15, 0.16, 0.26, 0, 0, 0, AR_IRON, { o: [-0.23, -0.08, 0.01], r: [0.04, 0.08, 0.24], t: PAT.plate, par: 'body' }),
    B(0.155, 0.045, 0.27, 0, 0, 0, AR_BRASS, { o: [-0.245, -0.15, 0.01], r: [0.04, 0.08, 0.26], t: PAT.plate, par: 'body' }),
    B(0.13, 0.13, 0.22, 0, 0, 0, AR_DARK, { o: [-0.26, -0.20, 0.01], r: [0.05, 0.10, 0.30], t: PAT.plate, par: 'body' }),
    B(0.045, 0.045, 0.04, 0, 0, 0, AR_BRASS, { o: [-0.15, 0.01, 0.155], r: [0, 0, 0.785], par: 'body' }),
  ]),

  // ---- 2. V-Tapered Layered Lamellar Cuirass, Bandolier, Tucked Dagger & Scarf (27 parts) ----
  B(0.44, 0.38, 0.26, 0, 0.24, 0, AR_CLOTH, { o: [0, 0.04, 0], t: PAT.streaks, a: 'breath', k: 0.65, n: 'chest', par: 'body' }),
  // Overlapping beveled lamellar chest lames tapering cleanly from narrow waist to heroic shoulders
  B(0.45, 0.11, 0.30, 0, 0, 0, AR_DARK, { o: [0, -0.09, 0.01], r: [-0.04, 0, 0], t: PAT.plate, par: 'chest' }),
  B(0.50, 0.13, 0.325, 0, 0, 0, AR_IRON, { o: [0, 0.02, 0.018], r: [0.04, 0, 0], t: PAT.plate, par: 'chest' }),
  B(0.54, 0.16, 0.34, 0, 0, 0, AR_IRON_HI, { o: [0, 0.15, 0.022], r: [0.08, 0, 0], t: PAT.plate, par: 'chest' }),
  B(0.48, 0.04, 0.345, 0, 0, 0, AR_BRASS, { o: [0, 0.075, 0.022], t: PAT.plate, par: 'chest' }),
  B(0.10, 0.26, 0.07, 0, 0, 0, AR_DARK, { o: [0, 0.11, 0.175], r: [0.08, 0, 0], t: PAT.plate, par: 'chest' }),
  // Dorsal back-plate & spine keel
  B(0.44, 0.30, 0.10, 0, 0, 0, AR_IRON, { o: [0, 0.11, -0.14], r: [-0.06, 0, 0], t: PAT.plate, par: 'chest' }),
  B(0.11, 0.32, 0.08, 0, 0, 0, AR_DARK, { o: [0, 0.10, -0.175], r: [-0.06, 0, 0], t: PAT.plate, par: 'chest' }),
  // Diagonal studded leather bandolier across front chest & back + brass studs
  seg(-0.22, 0.27, 0.175, 0.20, -0.13, 0.165, 0.085, 0.045, AR_LEATH, { t: PAT.streaks, par: 'chest' }),
  seg(-0.22, 0.27, -0.165, 0.20, -0.13, -0.155, 0.085, 0.045, AR_LEATH2, { t: PAT.streaks, par: 'chest' }),
  B(0.055, 0.055, 0.045, 0, 0, 0, AR_BRASS, { o: [-0.11, 0.16, 0.19], r: [0, 0, 0.785], par: 'chest' }),
  B(0.055, 0.055, 0.045, 0, 0, 0, AR_BRASS, { o: [0.08, -0.02, 0.185], r: [0, 0, 0.785], par: 'chest' }),
  // Tucked curved desert dagger (khanjar) strapped across the front bandolier
  B(0.045, 0.09, 0.045, 0, 0, 0, AR_LEATH2, { o: [-0.15, 0.12, 0.20], r: [0, 0, -0.78], par: 'chest' }),
  B(0.055, 0.04, 0.05, 0, 0, 0, AR_BRASS, { o: [-0.19, 0.155, 0.205], r: [0, 0, -0.78], par: 'chest' }),
  B(0.05, 0.14, 0.042, 0, 0, 0, AR_DARK, { o: [-0.07, 0.055, 0.20], r: [0, 0, -0.92], t: PAT.plate, par: 'chest' }),
  B(0.04, 0.09, 0.038, 0, 0, 0, AR_BRASS, { o: [0.01, 0.02, 0.195], r: [0, 0, -1.25], t: PAT.plate, par: 'chest' }),
  // Draped crimson shoulder scarf wrapping the collar & high pectorals
  B(0.52, 0.10, 0.35, 0, 0, 0, AR_CRIM, { o: [0, 0.26, 0.01], r: [0.10, 0, 0], t: PAT.streaks, par: 'chest' }),
  B(0.28, 0.11, 0.09, 0, 0, 0, AR_CRIM_HI, { o: [0.02, 0.21, 0.165], r: [0.18, 0, -0.12], t: PAT.streaks, par: 'chest' }),
  B(0.40, 0.14, 0.09, 0, 0, 0, AR_CRIM2, { o: [0, 0.22, -0.16], r: [-0.16, 0, 0], t: PAT.streaks, par: 'chest' }),
  ...sym([
    // Angled pectoral bevel plates, flank rib armor, shoulder scarf folds & dorsal scapula plates
    B(0.17, 0.20, 0.12, 0, 0, 0, AR_IRON, { o: [-0.20, 0.13, 0.135], r: [0.08, -0.32, 0.14], t: PAT.plate, par: 'chest' }),
    B(0.11, 0.22, 0.24, 0, 0, 0, AR_DARK, { o: [-0.255, 0.07, 0.0], r: [0.04, 0.10, -0.14], t: PAT.plate, par: 'chest' }),
    B(0.16, 0.10, 0.28, 0, 0, 0, AR_CRIM, { o: [-0.22, 0.265, 0.0], r: [0.06, 0.08, 0.22], t: PAT.streaks, par: 'chest' }),
    B(0.16, 0.20, 0.10, 0, 0, 0, AR_IRON_HI, { o: [-0.17, 0.15, -0.135], r: [-0.08, 0.28, -0.12], t: PAT.plate, par: 'chest' }),
  ]),

  // ---- 3. Articulated Neck & Scarf Collar (4 parts) ----
  B(0.16, 0.14, 0.16, 0, 0.28, 0, AR_SKIN_D, { o: [0, 0.05, 0], a: 'neck', n: 'neck', par: 'chest' }),
  B(0.26, 0.085, 0.26, 0, 0, 0, AR_CRIM2, { o: [0, 0.03, 0.01], r: [0.06, 0, -0.05], t: PAT.streaks, par: 'neck' }),
  B(0.22, 0.065, 0.23, 0, 0, 0, AR_CRIM, { o: [0, 0.07, 0.015], r: [0.08, 0, 0.06], t: PAT.streaks, par: 'neck' }),
  B(0.08, 0.08, 0.06, 0, 0, 0, AR_BRASS, { o: [0, 0.045, 0.14], r: [0, 0, 0.785], par: 'neck' }),

  // ---- 4. Sculpted Head, Dark Eyes, Face-Wrap, Multi-Fold Gilded Turban & Crest (22 parts) ----
  B(0.34, 0.34, 0.34, 0, 0.18, 0.01, AR_SKIN, { a: 'head', n: 'head', par: 'neck' }),
  // Subtle sculpted nose bridge & desert lower face-wrap (litham)
  B(0.06, 0.09, 0.06, 0, 0, 0, AR_SKIN_D, { o: [0, -0.01, 0.175], par: 'head' }),
  B(0.37, 0.13, 0.37, 0, 0, 0, AR_CRIM2, { o: [0, -0.11, 0.02], r: [0.06, 0, 0], t: PAT.streaks, par: 'head' }),
  B(0.35, 0.075, 0.375, 0, 0, 0, AR_CRIM, { o: [0, -0.065, 0.025], r: [0.08, 0, 0.05], t: PAT.streaks, par: 'head' }),
  B(0.36, 0.24, 0.11, 0, 0, 0, AR_CRIM2, { o: [0, 0.01, -0.155], r: [0.08, 0, 0], t: PAT.streaks, par: 'head' }),
  // Multi-fold gilded crimson desert turban (5 tilted interlocking wraps + gilded brass cord)
  B(0.41, 0.10, 0.41, 0, 0, 0, AR_CRIM, { o: [0, 0.135, 0.005], r: [-0.04, 0.06, 0.08], t: PAT.streaks, par: 'head' }),
  B(0.44, 0.095, 0.43, 0, 0, 0, AR_CRIM2, { o: [-0.02, 0.19, -0.01], r: [-0.08, -0.08, -0.14], t: PAT.streaks, par: 'head' }),
  B(0.43, 0.09, 0.42, 0, 0, 0, AR_CRIM_HI, { o: [0.025, 0.215, -0.015], r: [-0.06, 0.10, 0.12], t: PAT.streaks, par: 'head' }),
  B(0.34, 0.085, 0.35, 0, 0, 0, AR_CRIM, { o: [0, 0.26, -0.025], r: [-0.10, 0.38, 0], t: PAT.streaks, par: 'head' }),
  B(0.425, 0.038, 0.425, 0, 0, 0, AR_BRASS, { o: [0, 0.155, 0.005], r: [-0.05, 0, 0.07], t: PAT.plate, par: 'head' }),
  // Faceted iron & brass crescent crest pin on front of turban
  B(0.10, 0.11, 0.055, 0, 0, 0, AR_IRON_HI, { o: [0, 0.175, 0.215], r: [-0.08, 0, 0.785], t: PAT.plate, par: 'head' }),
  B(0.055, 0.055, 0.06, 0, 0, 0, AR_BRASS, { o: [0, 0.175, 0.222], r: [-0.08, 0, 0.785], par: 'head' }),
  B(0.035, 0.09, 0.04, 0, 0, 0, AR_BRASS, { o: [-0.05, 0.225, 0.21], r: [-0.10, 0, 0.38], par: 'head' }),
  B(0.035, 0.09, 0.04, 0, 0, 0, AR_BRASS, { o: [0.05, 0.225, 0.21], r: [-0.10, 0, -0.38], par: 'head' }),
  // Billowing double-layered turban tail drapes trailing behind head
  B(0.22, 0.48, 0.05, 0, 0.11, -0.20, AR_CRIM, { o: [0, -0.24, -0.02], t: PAT.streaks, a: 'cape', k: 0.58, par: 'head' }),
  B(0.14, 0.38, 0.045, 0.07, 0.09, -0.21, AR_CRIM2, { o: [0, -0.19, -0.02], r: [0, 0, -0.08], t: PAT.streaks, a: 'cape', k: 0.68, ap: 0.55, par: 'head' }),
  ...sym([
    // Dark mortal eyes (SAND_EYE, ZERO glow), fierce angled brows & cheek-wrap folds
    B(0.065, 0.055, 0.04, 0, 0, 0, SAND_EYE, { o: [-0.085, 0.025, 0.17], par: 'head' }),
    B(0.095, 0.038, 0.05, 0, 0, 0, 0x2c1c12, { o: [-0.085, 0.07, 0.174], r: [0, 0, -0.18], par: 'head' }),
    B(0.075, 0.18, 0.28, 0, 0, 0, AR_CRIM2, { o: [-0.17, -0.02, -0.01], r: [0, 0.08, 0.10], t: PAT.streaks, par: 'head' }),
  ]),

  // ---- 5. Articulated Arms (armA -> foreA) with Layered Pauldrons & Studded Bracers (26 parts) ----
  ...sym([
    B(0.165, 0.30, 0.165, -0.34, 0.23, 0, AR_CLOTH, { o: [0, -0.14, 0], t: PAT.streaks, a: 'armA', n: 'arm', par: 'chest' }),
    // 3-tier angled iron & brass lamellar pauldron
    B(0.27, 0.11, 0.27, 0, 0, 0, AR_IRON_HI, { o: [-0.025, 0.045, 0], r: [0, 0, 0.28], t: PAT.plate, par: 'arm' }),
    B(0.065, 0.07, 0.29, 0, 0, 0, AR_BRASS, { o: [-0.025, 0.095, 0], r: [0, 0, 0.28], t: PAT.plate, par: 'arm' }),
    B(0.24, 0.075, 0.25, 0, 0, 0, AR_IRON, { o: [-0.055, -0.03, 0], r: [0, 0, 0.22], t: PAT.plate, par: 'arm' }),
    B(0.21, 0.05, 0.22, 0, 0, 0, AR_BRASS, { o: [-0.075, -0.085, 0], r: [0, 0, 0.16], t: PAT.plate, par: 'arm' }),
    B(0.18, 0.055, 0.18, 0, 0, 0, AR_LEATH2, { o: [0, -0.19, 0], t: PAT.plate, par: 'arm' }),
    // Forearm joint (foreA) with elbow cop, splinted leather bracer, brass cuff & hand
    B(0.15, 0.28, 0.15, 0, -0.28, 0, AR_LEATH, { o: [0, -0.14, 0], t: PAT.plate, a: 'foreA', par: 'arm', n: 'fore' }),
    B(0.14, 0.095, 0.10, 0, 0, 0, AR_IRON_HI, { o: [-0.05, 0.0, -0.055], r: [0.22, 0, 0.24], t: PAT.plate, par: 'fore' }),
    B(0.06, 0.22, 0.11, 0, 0, 0, AR_IRON, { o: [-0.075, -0.14, 0], r: [0, 0, 0.08], t: PAT.plate, par: 'fore' }),
    B(0.17, 0.05, 0.17, 0, 0, 0, AR_BRASS, { o: [0, -0.22, 0], t: PAT.plate, par: 'fore' }),
    B(0.13, 0.09, 0.13, 0, 0, 0, AR_SKIN, { o: [0, -0.29, 0.01], par: 'fore' }),
    B(0.14, 0.055, 0.10, 0, 0, 0, AR_LEATH2, { o: [0, -0.295, 0.035], t: PAT.plate, par: 'fore' }),
    B(0.05, 0.05, 0.05, 0, 0, 0, AR_BRASS, { o: [-0.085, -0.14, 0.04], r: [0, 0, 0.785], par: 'fore' }),
  ]),

  // ---- 6. Sculpted Curved Shamshir / Scimitar on Right Forearm (par: 'fore', 12 parts) ----
  B(0.075, 0.075, 0.075, 0, -0.30, -0.10, AR_BRASS, { r: [0, 0, 0.785], t: PAT.plate, par: 'fore' }),
  B(0.055, 0.06, 0.20, 0, -0.30, 0.02, AR_LEATH2, { t: PAT.streaks, par: 'fore' }),
  B(0.062, 0.065, 0.045, 0, -0.30, 0.02, AR_BRASS2, { par: 'fore' }),
  // Flared swept brass S-crossguard
  B(0.19, 0.05, 0.065, 0, -0.30, 0.13, AR_BRASS, { t: PAT.plate, par: 'fore' }),
  B(0.045, 0.085, 0.045, 0, -0.24, 0.145, AR_BRASS, { r: [0.32, 0, 0], par: 'fore' }),
  B(0.045, 0.08, 0.045, 0, -0.36, 0.115, AR_BRASS, { r: [-0.32, 0, 0], par: 'fore' }),
  // 4-segment sweeping curved fuller steel blade + keen silver cutting edge
  B(0.042, 0.085, 0.26, 0, -0.295, 0.27, AR_IRON_HI, { r: [-0.06, 0, 0], t: PAT.plate, par: 'fore' }),
  B(0.032, 0.045, 0.26, 0, -0.335, 0.27, AR_EDGE, { r: [-0.06, 0, 0], par: 'fore' }),
  B(0.04, 0.095, 0.26, 0, -0.265, 0.50, AR_STEEL, { r: [-0.22, 0, 0], t: PAT.plate, par: 'fore' }),
  B(0.03, 0.045, 0.26, 0, -0.308, 0.51, AR_EDGE, { r: [-0.22, 0, 0], par: 'fore' }),
  B(0.038, 0.085, 0.22, 0, -0.19, 0.70, AR_STEEL, { r: [-0.42, 0, 0], t: PAT.plate, par: 'fore' }),
  B(0.032, 0.06, 0.17, 0, -0.09, 0.85, AR_EDGE, { r: [-0.64, 0, 0], par: 'fore' }),

  // ---- 7. Layered Faceted Octagonal Iron-Rimmed Desert Buckler on Off-Hand (par: 'fore' + "'", 10 parts) ----
  B(0.055, 0.34, 0.34, 0.11, -0.19, 0.04, AR_LEATH, { t: PAT.streaks, par: 'fore' + "'" }),
  B(0.052, 0.34, 0.34, 0.11, -0.19, 0.04, AR_LEATH2, { r: [0.785, 0, 0], t: PAT.streaks, par: 'fore' + "'" }),
  // Outer beveled iron rim frame
  B(0.065, 0.38, 0.055, 0.115, -0.19, 0.20, AR_IRON_HI, { t: PAT.plate, par: 'fore' + "'" }),
  B(0.065, 0.38, 0.055, 0.115, -0.19, -0.12, AR_IRON_HI, { t: PAT.plate, par: 'fore' + "'" }),
  B(0.065, 0.055, 0.38, 0.115, -0.03, 0.04, AR_IRON_HI, { t: PAT.plate, par: 'fore' + "'" }),
  B(0.065, 0.055, 0.38, 0.115, -0.35, 0.04, AR_IRON_HI, { t: PAT.plate, par: 'fore' + "'" }),
  // Crimson emblem disc & domed brass central boss + perimeter studs
  B(0.065, 0.22, 0.22, 0.125, -0.19, 0.04, AR_CRIM, { r: [0.785, 0, 0], t: PAT.plate, par: 'fore' + "'" }),
  B(0.075, 0.13, 0.13, 0.14, -0.19, 0.04, AR_BRASS, { r: [0.785, 0, 0], t: PAT.plate, par: 'fore' + "'" }),
  B(0.065, 0.065, 0.065, 0.16, -0.19, 0.04, AR_BRASS2, { t: PAT.plate, par: 'fore' + "'" }),
  B(0.05, 0.20, 0.06, 0.075, -0.19, 0.04, AR_LEATH2, { par: 'fore' + "'" }),

  // ---- 8. Articulated Legs (legA -> shinA -> footA) with Knee Cops, Puttees & Upturned Boots (24 parts) ----
  ...sym([
    // Baggy desert trouser thigh + tapered knee-tuck
    B(0.21, 0.38, 0.21, -0.14, 0.78, 0, AR_DARK, { o: [0, -0.19, 0], t: PAT.streaks, a: 'legA', n: 'leg' }),
    B(0.23, 0.22, 0.23, 0, 0, 0, AR_CLOTH, { o: [-0.01, -0.16, 0.01], r: [0.04, 0, 0.06], t: PAT.streaks, par: 'leg' }),
    B(0.18, 0.08, 0.18, 0, 0, 0, AR_LEATH2, { o: [0, -0.33, 0], t: PAT.plate, par: 'leg' }),
    // Shin (shinA) with faceted iron knee-cop, beveled greave & wrapped leather puttees
    B(0.16, 0.34, 0.17, 0, -0.36, 0, AR_LEATH, { o: [0, -0.17, 0], t: PAT.streaks, a: 'shinA', par: 'leg', n: 'shin' }),
    B(0.15, 0.11, 0.095, 0, 0, 0, AR_IRON_HI, { o: [0, 0.01, 0.095], r: [-0.18, 0, 0], t: PAT.plate, par: 'shin' }),
    B(0.11, 0.05, 0.07, 0, 0, 0, AR_BRASS, { o: [0, 0.05, 0.105], r: [-0.24, 0, 0], t: PAT.plate, par: 'shin' }),
    B(0.125, 0.24, 0.075, 0, 0, 0, AR_IRON, { o: [0, -0.17, 0.075], r: [-0.05, 0, 0], t: PAT.plate, par: 'shin' }),
    seg(-0.085, -0.07, 0.05, 0.085, -0.16, 0.07, 0.04, 0.04, AR_LEATH2, { par: 'shin' }),
    seg(-0.085, -0.18, 0.05, 0.085, -0.27, 0.07, 0.04, 0.04, AR_LEATH2, { par: 'shin' }),
    // Articulated foot (footA) grounded cleanly at y = 0 with upturned desert boot toe & cuff
    B(0.17, 0.08, 0.22, 0, -0.34, 0, AR_LEATH2, { o: [0, -0.04, 0.02], t: PAT.plate, a: 'footA', par: 'shin', n: 'foot' }),
    B(0.14, 0.065, 0.12, 0, 0, 0, AR_LEATH, { o: [0, -0.022, 0.145], r: [-0.36, 0, 0], t: PAT.plate, par: 'foot' }),
    B(0.085, 0.05, 0.08, 0, 0, 0, AR_BRASS, { o: [0, 0.01, 0.205], r: [-0.68, 0, 0], t: PAT.plate, par: 'foot' }),
  ]),
];

// ---- 9. Ashen Hexer (Dāhaga) — hooded desert ash-mystic (h = 1.8, ZERO glow!) --------------
const AH_ROBE = 0x3c2a4e, AH_DARK = 0x201530, AH_MANTLE = 0x563c72, AH_MANTLE_HI = 0x6e508e;
const AH_RUNE = 0xa292b2, AH_STONE = 0x7c6a8c, AH_STONE_HI = 0xa290b6;
const AH_SASH = 0x862a28, AH_SASH2 = 0x5c1a18;
const AH_SKIN = 0x9c7c68, AH_SKIN_D = dark(AH_SKIN, 0.8);
const AH_WOOD = 0x543824, AH_WOOD2 = 0x3a2516, AH_IRON = 0x5c606c, AH_BRASS = 0xa88446, AH_BRASS2 = 0x765a28;
const ashen_hexer: Part[] = [
  // ---- 1. Articulated Pelvis, Crimson Sash, Split Robe Skirts & Swinging Brass Censer (19 parts) ----
  B(0.42, 0.16, 0.26, 0, 0.84, 0, AH_DARK, { t: PAT.streaks, a: 'body', n: 'body' }),
  // Layered crimson ceremonial waist sash + bronze waist medallion
  B(0.47, 0.095, 0.30, 0, 0, 0, AH_SASH, { o: [0, 0.01, 0], t: PAT.streaks, par: 'body' }),
  B(0.48, 0.04, 0.31, 0, 0, 0, AH_SASH2, { o: [0, -0.035, 0.005], r: [0.04, 0, -0.05], t: PAT.streaks, par: 'body' }),
  B(0.11, 0.11, 0.055, 0, 0, 0, AH_BRASS, { o: [0, 0.01, 0.16], r: [0, 0, 0.785], t: PAT.runes, par: 'body' }),
  // Carved rune ceremonial lower apron panel & rear under-skirt
  B(0.22, 0.44, 0.05, 0, 0, 0, AH_RUNE, { o: [0, -0.24, 0.145], r: [-0.07, 0, 0], t: PAT.runes, par: 'body' }),
  B(0.26, 0.05, 0.055, 0, 0, 0, AH_BRASS, { o: [0, -0.45, 0.16], r: [-0.07, 0, 0], t: PAT.plate, par: 'body' }),
  B(0.32, 0.42, 0.055, 0, 0, 0, AH_ROBE, { o: [0, -0.22, -0.14], r: [0.08, 0, 0], t: PAT.streaks, par: 'body' }),
  // Asymmetric billowing crimson sash tails
  B(0.12, 0.38, 0.045, 0.17, -0.04, 0.145, AH_SASH, { o: [0, -0.19, 0], r: [-0.08, -0.12, -0.06], t: PAT.streaks, a: 'sway', k: 0.45, par: 'body' }),
  B(0.08, 0.28, 0.04, 0.21, -0.04, 0.12, AH_SASH2, { o: [0, -0.14, 0], r: [-0.06, -0.18, -0.10], t: PAT.streaks, a: 'sway', k: 0.55, ap: 0.65, par: 'body' }),
  // Swinging faceted brass incense censer hanging from left hip (-x)
  B(0.032, 0.11, 0.032, -0.24, -0.02, 0.11, AH_IRON, { o: [0, -0.055, 0], a: 'sway', k: 0.58, par: 'body', n: 'censer' }),
  B(0.095, 0.11, 0.095, 0, 0, 0, AH_BRASS, { o: [0, -0.145, 0], r: [0, 0.785, 0], t: PAT.runes, par: 'censer' }),
  B(0.075, 0.055, 0.075, 0, 0, 0, AH_BRASS2, { o: [0, -0.09, 0], r: [0, 0.39, 0], t: PAT.plate, par: 'censer' }),
  B(0.045, 0.065, 0.045, 0, 0, 0, AH_SASH, { o: [0, -0.22, 0], par: 'censer' }),
  ...sym([
    // Angled layered split robe skirt panels with bronze hem trim
    B(0.15, 0.44, 0.25, 0, 0, 0, AH_DARK, { o: [-0.21, -0.22, 0.0], r: [0.02, 0.08, 0.15], t: PAT.streaks, par: 'body' }),
    B(0.16, 0.05, 0.26, 0, 0, 0, AH_MANTLE, { o: [-0.24, -0.43, 0.0], r: [0.02, 0.08, 0.15], t: PAT.runes, par: 'body' }),
    B(0.055, 0.34, 0.05, 0, 0, 0, AH_BRASS2, { o: [-0.14, -0.19, 0.14], r: [-0.06, 0.18, 0.08], t: PAT.plate, par: 'body' }),
  ]),

  // ---- 2. Ceremonial Robe Bodice, Rune Stole, Multi-Tier Mantle & Split 3-Panel Cloak (29 parts) ----
  B(0.44, 0.38, 0.26, 0, 0.24, 0, AH_ROBE, { o: [0, 0.04, 0], t: PAT.streaks, a: 'breath', k: 0.6, n: 'chest', par: 'body' }),
  // Surplice cross-robe folds & carved rune stole down chest
  B(0.22, 0.38, 0.055, 0, 0, 0, AH_RUNE, { o: [0, 0.03, 0.14], r: [0.04, 0, 0], t: PAT.runes, par: 'chest' }),
  seg(-0.18, 0.22, 0.145, 0.12, -0.11, 0.155, 0.075, 0.04, AH_DARK, { t: PAT.streaks, par: 'chest' }),
  seg(0.18, 0.22, 0.145, -0.12, -0.11, 0.155, 0.075, 0.04, AH_MANTLE, { t: PAT.streaks, par: 'chest' }),
  // Multi-tiered angled bronze-trimmed shoulder mantle yoke & raised ceremonial collar
  B(0.60, 0.16, 0.36, 0, 0, 0, AH_MANTLE, { o: [0, 0.21, -0.01], r: [0.06, 0, 0], t: PAT.streaks, par: 'chest' }),
  B(0.54, 0.055, 0.38, 0, 0, 0, AH_BRASS, { o: [0, 0.13, 0.0], r: [0.05, 0, 0], t: PAT.runes, par: 'chest' }),
  B(0.46, 0.10, 0.32, 0, 0, 0, AH_MANTLE_HI, { o: [0, 0.28, -0.02], r: [0.08, 0, 0], t: PAT.runes, par: 'chest' }),
  B(0.38, 0.18, 0.08, 0, 0, 0, AH_DARK, { o: [0, 0.30, -0.17], r: [-0.26, 0, 0], t: PAT.streaks, par: 'chest' }),
  B(0.10, 0.10, 0.06, 0, 0, 0, AH_BRASS, { o: [0, 0.22, 0.18], r: [0, 0, 0.785], t: PAT.plate, par: 'chest' }),
  // Split billowing 3-panel ceremonial cloak (center panel + sym outer wing panels)
  B(0.30, 0.86, 0.05, 0, 0.25, -0.17, AH_DARK, { o: [0, -0.43, 0], t: PAT.streaks, a: 'cape', par: 'chest', n: 'cloakC' }),
  B(0.31, 0.09, 0.055, 0, 0, 0, AH_RUNE, { o: [0, -0.82, 0], t: PAT.runes, par: 'cloakC' }),
  B(0.31, 0.04, 0.058, 0, 0, 0, AH_BRASS, { o: [0, -0.76, 0], t: PAT.plate, par: 'cloakC' }),
  ...sym([
    // Stole brass trim strips & angled 2-tier mantle wing-flaps
    B(0.04, 0.36, 0.05, 0, 0, 0, AH_BRASS, { o: [-0.115, 0.03, 0.145], r: [0.04, 0, 0], t: PAT.plate, par: 'chest' }),
    B(0.22, 0.12, 0.34, 0, 0, 0, AH_MANTLE, { o: [-0.30, 0.21, 0.0], r: [0.04, 0.06, 0.26], t: PAT.runes, par: 'chest' }),
    B(0.23, 0.04, 0.35, 0, 0, 0, AH_BRASS, { o: [-0.33, 0.145, 0.0], r: [0.04, 0.06, 0.26], t: PAT.plate, par: 'chest' }),
    B(0.18, 0.08, 0.28, 0, 0, 0, AH_MANTLE_HI, { o: [-0.28, 0.275, -0.01], r: [0.06, 0.08, 0.34], t: PAT.streaks, par: 'chest' }),
    // Split outer ceremonial cloak wing panels with rune hem
    B(0.20, 0.78, 0.048, -0.21, 0.23, -0.155, AH_MANTLE, { o: [0, -0.39, 0], r: [0, 0.14, 0.09], t: PAT.streaks, a: 'cape', ap: 0.4, par: 'chest', n: 'cloakS' }),
    B(0.21, 0.08, 0.052, 0, 0, 0, AH_BRASS, { o: [0, -0.74, 0], r: [0, 0.14, 0.09], t: PAT.runes, par: 'cloakS' }),
  ]),

  // ---- 3. Articulated Neck & Hooded Throat Wrap (3 parts) ----
  B(0.15, 0.14, 0.15, 0, 0.28, 0, AH_SKIN_D, { o: [0, 0.05, 0], a: 'neck', n: 'neck', par: 'chest' }),
  B(0.28, 0.09, 0.27, 0, 0, 0, AH_DARK, { o: [0, 0.035, 0.0], t: PAT.streaks, par: 'neck' }),
  B(0.24, 0.045, 0.25, 0, 0, 0, AH_BRASS, { o: [0, 0.075, 0.015], t: PAT.runes, par: 'neck' }),

  // ---- 4. Sculpted Head, Lower Veil, Shadowed Hood, Bronze Filigree & 6-Tier Swept Cowl (23 parts) ----
  B(0.32, 0.32, 0.32, 0, 0.18, 0.01, AH_SKIN, { a: 'head', n: 'head', par: 'neck' }),
  // Lower ash face-veil & embroidered rune veil-band
  B(0.35, 0.125, 0.35, 0, 0, 0, AH_ROBE, { o: [0, -0.105, 0.02], r: [0.06, 0, 0], t: PAT.streaks, par: 'head' }),
  B(0.355, 0.04, 0.36, 0, 0, 0, AH_RUNE, { o: [0, -0.055, 0.025], r: [0.06, 0, 0], t: PAT.runes, par: 'head' }),
  // Deep dark rear hood interior
  B(0.40, 0.36, 0.14, 0, 0, 0, AH_DARK, { o: [0, 0.02, -0.14], t: PAT.streaks, par: 'head' }),
  // Gilded bronze brow filigree arch across hood lip
  B(0.14, 0.055, 0.06, 0, 0, 0, AH_BRASS, { o: [0, 0.135, 0.205], r: [-0.08, 0, 0.785], t: PAT.runes, par: 'head' }),
  B(0.44, 0.04, 0.44, 0, 0, 0, AH_BRASS, { o: [0, 0.115, 0.02], r: [-0.04, 0, 0], t: PAT.runes, par: 'head' }),
  // 6-tier sculpted swept peaked desert cowl tapering organically backward
  B(0.45, 0.11, 0.45, 0, 0, 0, AH_DARK, { o: [0, 0.165, -0.005], r: [-0.08, 0, 0], t: PAT.streaks, par: 'head' }),
  B(0.40, 0.11, 0.41, 0, 0, 0, AH_ROBE, { o: [0, 0.225, -0.04], r: [-0.22, 0, 0], t: PAT.streaks, par: 'head' }),
  B(0.32, 0.115, 0.34, 0, 0, 0, AH_MANTLE, { o: [0, 0.28, -0.095], r: [-0.40, 0, 0], t: PAT.runes, par: 'head' }),
  B(0.24, 0.12, 0.26, 0, 0, 0, AH_DARK, { o: [0, 0.325, -0.165], r: [-0.62, 0, 0], t: PAT.streaks, par: 'head' }),
  B(0.16, 0.115, 0.18, 0, 0, 0, AH_ROBE, { o: [0, 0.355, -0.24], r: [-0.86, 0, 0], t: PAT.streaks, par: 'head' }),
  B(0.10, 0.11, 0.12, 0, 0, 0, AH_MANTLE_HI, { o: [0, 0.365, -0.315], r: [-1.10, 0, 0], t: PAT.streaks, par: 'head' }),
  B(0.055, 0.075, 0.055, 0, 0, 0, AH_BRASS, { o: [0, 0.35, -0.375], r: [-1.25, 0.785, 0], par: 'head' }),
  ...sym([
    // Dark human eyes (SAND_EYE, ZERO glow), subtle brows, shadowed hood cheek drapes & side brow filigree
    B(0.06, 0.055, 0.04, 0, 0, 0, SAND_EYE, { o: [-0.075, 0.025, 0.16], par: 'head' }),
    B(0.085, 0.032, 0.045, 0, 0, 0, 0x2a1c14, { o: [-0.075, 0.065, 0.164], r: [0, 0, -0.14], par: 'head' }),
    B(0.085, 0.33, 0.34, 0, 0, 0, AH_DARK, { o: [-0.175, 0.01, -0.005], r: [0, 0.08, 0.08], t: PAT.streaks, par: 'head' }),
    B(0.065, 0.24, 0.12, 0, 0, 0, AH_MANTLE, { o: [-0.195, -0.01, 0.115], r: [0.06, -0.18, 0.10], t: PAT.runes, par: 'head' }),
    B(0.14, 0.035, 0.055, 0, 0, 0, AH_BRASS, { o: [-0.12, 0.12, 0.19], r: [-0.04, -0.22, -0.22], par: 'head' }),
  ]),

  // ---- 5. Articulated Wide-Sleeved Arms (armA -> foreA) with Flared Rune Cuffs & Bangles (22 parts) ----
  ...sym([
    B(0.16, 0.30, 0.16, -0.33, 0.21, 0, AH_ROBE, { o: [0, -0.14, 0], t: PAT.streaks, a: 'armA', n: 'arm', par: 'chest' }),
    B(0.19, 0.09, 0.19, 0, 0, 0, AH_MANTLE, { o: [-0.02, -0.02, 0], r: [0, 0, 0.22], t: PAT.runes, par: 'arm' }),
    B(0.175, 0.045, 0.175, 0, 0, 0, AH_BRASS, { o: [0, -0.19, 0], t: PAT.plate, par: 'arm' }),
    // Wide flared bell-sleeve forearm (foreA) with crimson inner drape & twin bronze bangles
    B(0.17, 0.28, 0.17, 0, -0.28, 0, AH_MANTLE, { o: [0, -0.13, 0], t: PAT.runes, a: 'foreA', par: 'arm', n: 'fore' }),
    B(0.22, 0.18, 0.24, 0, 0, 0, AH_ROBE, { o: [-0.015, -0.18, -0.02], r: [0.16, 0, 0.12], t: PAT.streaks, par: 'fore' }),
    B(0.18, 0.14, 0.18, 0, 0, 0, AH_SASH2, { o: [-0.01, -0.21, -0.01], r: [0.14, 0, 0.08], t: PAT.streaks, par: 'fore' }),
    B(0.23, 0.042, 0.25, 0, 0, 0, AH_BRASS, { o: [-0.015, -0.255, -0.02], r: [0.16, 0, 0.12], t: PAT.runes, par: 'fore' }),
    B(0.155, 0.036, 0.155, 0, 0, 0, AH_BRASS, { o: [0, -0.245, 0.01], t: PAT.plate, par: 'fore' }),
    B(0.148, 0.032, 0.148, 0, 0, 0, AH_BRASS2, { o: [0, -0.275, 0.01], t: PAT.plate, par: 'fore' }),
    B(0.12, 0.085, 0.12, 0, 0, 0, AH_SKIN, { o: [0, -0.31, 0.015], par: 'fore' }),
    B(0.10, 0.055, 0.07, 0, 0, 0, AH_SKIN_D, { o: [0, -0.32, 0.06], r: [0.22, 0, 0], par: 'fore' }),
  ]),

  // ---- 6. Sculpted Desert Hexer Staff on Right Forearm (par: 'fore', 17 parts, ZERO glow!) ----
  // Tapered carved wooden shaft with leather grip wrap & iron ferrule
  B(0.052, 0.62, 0.052, 0, -0.29, 0.14, AH_WOOD2, { o: [0, -0.22, -0.04], r: [0.20, 0, 0], t: PAT.streaks, par: 'fore' }),
  B(0.062, 0.78, 0.062, 0, -0.29, 0.14, AH_WOOD, { o: [0, 0.34, 0.075], r: [0.20, 0, 0], t: PAT.streaks, par: 'fore' }),
  B(0.072, 0.18, 0.072, 0, -0.29, 0.14, AH_SASH2, { o: [0, 0.02, 0.01], r: [0.20, 0, 0], t: PAT.bands, par: 'fore' }),
  B(0.076, 0.14, 0.076, 0, -0.29, 0.14, AH_IRON, { o: [0, -0.54, -0.105], r: [0.20, 0, 0], t: PAT.plate, par: 'fore' }),
  B(0.045, 0.10, 0.045, 0, -0.29, 0.14, AH_BRASS, { o: [0, -0.64, -0.125], r: [0.20, 0.785, 0], par: 'fore' }),
  // Ornate brass & iron staff collar
  B(0.10, 0.09, 0.10, 0, -0.29, 0.14, AH_BRASS, { o: [0, 0.66, 0.14], r: [0.20, 0.785, 0], t: PAT.runes, par: 'fore' }),
  B(0.125, 0.055, 0.125, 0, -0.29, 0.14, AH_IRON, { o: [0, 0.72, 0.152], r: [0.20, 0, 0], t: PAT.plate, par: 'fore' }),
  // Curved twin crescent iron-and-brass prongs cradling the rune-stone finial
  B(0.06, 0.22, 0.06, 0, -0.29, 0.14, AH_IRON, { o: [-0.10, 0.81, 0.17], r: [0.20, 0, 0.56], t: PAT.plate, par: 'fore' }),
  B(0.06, 0.22, 0.06, 0, -0.29, 0.14, AH_IRON, { o: [0.10, 0.81, 0.17], r: [0.20, 0, -0.56], t: PAT.plate, par: 'fore' }),
  B(0.052, 0.20, 0.052, 0, -0.29, 0.14, AH_BRASS, { o: [-0.155, 0.96, 0.20], r: [0.20, 0, -0.14], t: PAT.plate, par: 'fore' }),
  B(0.052, 0.20, 0.052, 0, -0.29, 0.14, AH_BRASS, { o: [0.155, 0.96, 0.20], r: [0.20, 0, 0.14], t: PAT.plate, par: 'fore' }),
  B(0.042, 0.12, 0.042, 0, -0.29, 0.14, AH_BRASS2, { o: [-0.10, 1.07, 0.222], r: [0.20, 0, -0.78], par: 'fore' }),
  B(0.042, 0.12, 0.042, 0, -0.29, 0.14, AH_BRASS2, { o: [0.10, 1.07, 0.222], r: [0.20, 0, 0.78], par: 'fore' }),
  // Faceted carved rune-stone finial (dual rotated octahedron, ZERO glow!)
  B(0.155, 0.155, 0.155, 0, -0.29, 0.14, AH_STONE, { o: [0, 0.92, 0.192], r: [0.62, 0.785, 0], t: PAT.runes, par: 'fore' }),
  B(0.115, 0.20, 0.115, 0, -0.29, 0.14, AH_STONE_HI, { o: [0, 0.92, 0.192], r: [0.20, 0.785, 0], t: PAT.runes, par: 'fore' }),
  // Fluttering crimson prayer ribbons hanging from staff collar (a: 'sway')
  B(0.05, 0.30, 0.032, 0.03, 0.34, 0.28, AH_SASH, { o: [0, -0.15, 0], t: PAT.streaks, a: 'sway', k: 0.55, par: 'fore' }),
  B(0.038, 0.22, 0.028, -0.04, 0.34, 0.27, AH_SASH2, { o: [0, -0.11, 0], t: PAT.streaks, a: 'sway', k: 0.65, ap: 0.85, par: 'fore' }),

  // ---- 7. Articulated Robed Legs (legA -> shinA -> footA) & Pointed Desert Slippers (18 parts) ----
  ...sym([
    B(0.19, 0.38, 0.19, -0.13, 0.78, 0, AH_DARK, { o: [0, -0.19, 0], t: PAT.streaks, a: 'legA', n: 'leg' }),
    B(0.205, 0.22, 0.205, 0, 0, 0, AH_ROBE, { o: [0, -0.16, 0.01], t: PAT.streaks, par: 'leg' }),
    B(0.16, 0.34, 0.165, 0, -0.36, 0, AH_ROBE, { o: [0, -0.17, 0], t: PAT.streaks, a: 'shinA', par: 'leg', n: 'shin' }),
    B(0.175, 0.055, 0.18, 0, 0, 0, AH_MANTLE, { o: [0, -0.27, 0], t: PAT.runes, par: 'shin' }),
    B(0.175, 0.038, 0.18, 0, 0, 0, AH_BRASS, { o: [0, -0.31, 0], t: PAT.plate, par: 'shin' }),
    // Pointed desert slipper grounded cleanly at y = 0 with curled gilded toe-cap
    B(0.16, 0.08, 0.22, 0, -0.34, 0, 0x261c30, { o: [0, -0.04, 0.02], t: PAT.plate, a: 'footA', par: 'shin', n: 'foot' }),
    B(0.13, 0.06, 0.11, 0, 0, 0, AH_ROBE, { o: [0, -0.025, 0.14], r: [-0.32, 0, 0], t: PAT.runes, par: 'foot' }),
    B(0.075, 0.045, 0.085, 0, 0, 0, AH_BRASS, { o: [0, 0.008, 0.20], r: [-0.66, 0, 0], t: PAT.plate, par: 'foot' }),
    B(0.095, 0.055, 0.06, 0, 0, 0, AH_SASH, { o: [0, 0.005, 0.08], r: [0.18, 0, 0], par: 'foot' }),
  ]),
];

// ---- 10. Siege Brute (Bedaga) — heavy armored breaker (h = 1.95, ZERO glow!) ---------------
// Highest naive box top p[1] + o[1] + s[1]/2 is 1.91 (head), within 0.2 of 1.95!
const SB_IRON = 0x4c505c, SB_DARK = 0x2a2c35, SB_TRIM = 0x7c8292, SB_STEEL = 0x9ea5b4;
const SB_CRIM = 0x8e2820, SB_CRIM2 = 0x5c1814, SB_CRIM_HI = 0xb2382c;
const SB_SKIN = 0x8e6e58, SB_BEARD = 0x2c1e16, SB_BEARD2 = 0x1e140e;
const SB_WOOD = 0x6a4828, SB_WOOD2 = 0x462e18, SB_LEATH = 0x5c3c24, SB_BRASS = 0xa88444, SB_BRASS2 = 0x745828;
const siege_brute: Part[] = [
  // ---- 1. Heavy War-Belt, Riveted Surcoat Tails & 2-Tier Angled Hip Tassets (19 parts) ----
  B(0.68, 0.18, 0.42, 0, 0.84, 0, SB_DARK, { t: PAT.plate, n: 'pelvis' }),
  B(0.76, 0.125, 0.47, 0, 0, 0, SB_LEATH, { o: [0, 0.0, 0], t: PAT.plate, par: 'pelvis' }),
  // Faceted brass war-buckle & flanking belt bosses
  B(0.18, 0.145, 0.08, 0, 0, 0, SB_BRASS, { o: [0, 0.0, 0.245], t: PAT.plate, par: 'pelvis' }),
  B(0.09, 0.09, 0.085, 0, 0, 0, SB_BRASS2, { o: [0, 0.0, 0.255], r: [0, 0, 0.785], par: 'pelvis' }),
  // Front & rear riveted crimson war-surcoat tabard panels
  B(0.30, 0.34, 0.065, 0, 0, 0, SB_CRIM, { o: [0, -0.17, 0.22], r: [-0.08, 0, 0], t: PAT.streaks, par: 'pelvis' }),
  B(0.32, 0.055, 0.07, 0, 0, 0, SB_BRASS, { o: [0, -0.32, 0.235], r: [-0.08, 0, 0], t: PAT.plate, par: 'pelvis' }),
  B(0.32, 0.36, 0.065, 0, -0.02, -0.22, SB_CRIM2, { o: [0, -0.18, 0], t: PAT.streaks, a: 'cape', k: 0.38, par: 'pelvis' }),
  ...sym([
    // 2-tier overlapping beveled iron & crimson hip tassets + leather suspension straps & brass rivets
    B(0.24, 0.22, 0.34, 0, 0, 0, SB_CRIM2, { o: [-0.34, -0.11, 0.02], r: [0.04, 0.08, 0.18], t: PAT.plate, par: 'pelvis' }),
    B(0.25, 0.05, 0.35, 0, 0, 0, SB_TRIM, { o: [-0.36, -0.20, 0.02], r: [0.04, 0.08, 0.18], t: PAT.plate, par: 'pelvis' }),
    B(0.20, 0.16, 0.28, 0, 0, 0, SB_DARK, { o: [-0.38, -0.27, 0.02], r: [0.05, 0.10, 0.25], t: PAT.plate, par: 'pelvis' }),
    B(0.14, 0.18, 0.10, 0, 0, 0, SB_IRON, { o: [-0.23, -0.12, 0.18], r: [-0.10, -0.22, 0.12], t: PAT.plate, par: 'pelvis' }),
    B(0.06, 0.06, 0.05, 0, 0, 0, SB_BRASS, { o: [-0.21, 0.0, 0.24], r: [0, 0, 0.785], par: 'pelvis' }),
    seg(-0.34, 0.02, 0.14, -0.37, -0.15, 0.16, 0.045, 0.04, SB_LEATH, { par: 'pelvis' }),
  ]),

  // ---- 2. Massive Banded Iron War-Cuirass, Beveled Flanges, Surcoat & Heavy Gorget (25 parts) ----
  B(0.70, 0.56, 0.42, 0, 1.20, 0, SB_IRON, { t: PAT.plate, a: 'breath', k: 0.35, n: 'chest' }),
  // 3-tier banded iron cuirass lames flaring upward into massive shoulders
  B(0.74, 0.14, 0.46, 0, 0, 0, SB_DARK, { o: [0, -0.20, 0.01], r: [-0.04, 0, 0], t: PAT.plate, par: 'chest' }),
  B(0.78, 0.15, 0.48, 0, 0, 0, SB_TRIM, { o: [0, -0.04, 0.02], r: [0.03, 0, 0], t: PAT.plate, par: 'chest' }),
  B(0.84, 0.20, 0.50, 0, 0, 0, SB_IRON, { o: [0, 0.15, 0.025], r: [0.08, 0, 0], t: PAT.plate, par: 'chest' }),
  B(0.82, 0.055, 0.51, 0, 0, 0, SB_STEEL, { o: [0, 0.235, 0.03], r: [0.08, 0, 0], t: PAT.plate, par: 'chest' }),
  // Riveted crimson war-surcoat chest tabard & central iron sternum keel
  B(0.30, 0.48, 0.065, 0, 0, 0, SB_CRIM, { o: [0, -0.02, 0.245], r: [0.04, 0, 0], t: PAT.streaks, par: 'chest' }),
  B(0.08, 0.34, 0.075, 0, 0, 0, SB_TRIM, { o: [0, 0.08, 0.26], r: [0.06, 0, 0], t: PAT.plate, par: 'chest' }),
  B(0.30, 0.44, 0.065, 0, 0, 0, SB_CRIM2, { o: [0, -0.02, -0.235], t: PAT.streaks, par: 'chest' }),
  // Heavy riveted dorsal back-plate & spine keel
  B(0.62, 0.40, 0.12, 0, 0, 0, SB_DARK, { o: [0, 0.08, -0.21], r: [-0.08, 0, 0], t: PAT.plate, par: 'chest' }),
  B(0.14, 0.46, 0.10, 0, 0, 0, SB_TRIM, { o: [0, 0.08, -0.255], r: [-0.08, 0, 0], t: PAT.plate, par: 'chest' }),
  // Heavy multi-plate armored gorget & beveled chin-shield collar
  B(0.54, 0.13, 0.44, 0, 0, 0, SB_DARK, { o: [0, 0.30, 0.015], t: PAT.plate, par: 'chest' }),
  B(0.36, 0.11, 0.10, 0, 0, 0, SB_TRIM, { o: [0, 0.31, 0.215], r: [0.22, 0, 0], t: PAT.plate, par: 'chest' }),
  B(0.42, 0.12, 0.10, 0, 0, 0, SB_IRON, { o: [0, 0.32, -0.195], r: [-0.20, 0, 0], t: PAT.plate, par: 'chest' }),
  ...sym([
    // Sweeping beveled pectoral flange plates, iron cross-straps, brass rivets & dorsal shoulder-blade shields
    B(0.24, 0.34, 0.16, 0, 0, 0, SB_IRON, { o: [-0.32, 0.06, 0.19], r: [0.08, -0.32, 0.12], t: PAT.plate, par: 'chest' }),
    B(0.18, 0.14, 0.12, 0, 0, 0, SB_STEEL, { o: [-0.33, 0.19, 0.22], r: [0.14, -0.34, 0.18], t: PAT.plate, par: 'chest' }),
    B(0.14, 0.34, 0.30, 0, 0, 0, SB_DARK, { o: [-0.39, 0.04, 0.0], r: [0.04, 0.10, -0.14], t: PAT.plate, par: 'chest' }),
    B(0.22, 0.28, 0.12, 0, 0, 0, SB_TRIM, { o: [-0.26, 0.12, -0.20], r: [-0.10, 0.28, -0.14], t: PAT.plate, par: 'chest' }),
    seg(-0.34, 0.26, 0.21, -0.14, -0.18, 0.24, 0.06, 0.045, SB_LEATH, { par: 'chest' }),
    B(0.055, 0.055, 0.05, 0, 0, 0, SB_BRASS, { o: [-0.24, 0.14, 0.255], r: [0, 0, 0.785], par: 'chest' }),
  ]),

  // ---- 3. Rugged Head (naive top = 1.70 + 0.21 = 1.91), Braided Beard & Riveted Kettle-Helm (26 parts) ----
  B(0.42, 0.42, 0.42, 0, 1.70, 0, SB_SKIN, { a: 'head', n: 'head' }),
  // Sculpted nose, heavy jaw & multi-strand braided war-beard with brass rings
  B(0.07, 0.10, 0.065, 0, 0, 0, dark(SB_SKIN, 0.85), { o: [0, -0.01, 0.215], par: 'head' }),
  B(0.44, 0.14, 0.16, 0, 0, 0, SB_BEARD, { o: [0, -0.145, 0.16], t: PAT.streaks, par: 'head' }),
  B(0.26, 0.11, 0.13, 0, 0, 0, SB_BEARD2, { o: [0, -0.23, 0.17], r: [0.12, 0, 0], t: PAT.streaks, par: 'head' }),
  B(0.11, 0.14, 0.09, 0, 0, 0, SB_BEARD, { o: [0, -0.31, 0.185], r: [0.16, 0, 0], t: PAT.streaks, par: 'head' }),
  B(0.12, 0.045, 0.10, 0, 0, 0, SB_BRASS, { o: [0, -0.285, 0.185], t: PAT.plate, par: 'head' }),
  // Riveted iron kettle-helm: wide pitched octagonal brim, domed reinforced bowl, nasal bar, comb & neck-guard
  B(0.56, 0.065, 0.20, 0, 0, 0, SB_DARK, { o: [0, 0.115, 0.22], r: [0.22, 0, 0], t: PAT.plate, par: 'head' }),
  B(0.56, 0.065, 0.20, 0, 0, 0, SB_DARK, { o: [0, 0.115, -0.22], r: [-0.22, 0, 0], t: PAT.plate, par: 'head' }),
  B(0.50, 0.065, 0.50, 0, 0, 0, SB_TRIM, { o: [0, 0.145, 0], t: PAT.plate, par: 'head' }),
  B(0.46, 0.13, 0.46, 0, 0, 0, SB_IRON, { o: [0, 0.215, 0], t: PAT.plate, par: 'head' }),
  B(0.34, 0.08, 0.34, 0, 0, 0, SB_TRIM, { o: [0, 0.275, 0], r: [0, 0.785, 0], t: PAT.plate, par: 'head' }),
  // Crossed raised steel reinforcing crown bands
  B(0.08, 0.16, 0.49, 0, 0, 0, SB_STEEL, { o: [0, 0.225, 0], t: PAT.plate, par: 'head' }),
  B(0.49, 0.16, 0.08, 0, 0, 0, SB_STEEL, { o: [0, 0.225, 0], t: PAT.plate, par: 'head' }),
  // Riveted iron nasal bar + brass brow stud
  B(0.065, 0.19, 0.065, 0, 0, 0, SB_STEEL, { o: [0, 0.015, 0.23], t: PAT.plate, par: 'head' }),
  B(0.06, 0.06, 0.06, 0, 0, 0, SB_BRASS, { o: [0, 0.125, 0.245], r: [0, 0, 0.785], par: 'head' }),
  // Ridged crimson war-comb crest atop kettle-helm
  B(0.095, 0.095, 0.48, 0, 0, 0, SB_CRIM, { o: [0, 0.305, -0.02], t: PAT.streaks, par: 'head' }),
  B(0.065, 0.075, 0.38, 0, 0, 0, SB_CRIM_HI, { o: [0, 0.35, -0.04], r: [-0.08, 0, 0], t: PAT.streaks, par: 'head' }),
  // Articulated rear lobster-tail neck-guard
  B(0.42, 0.14, 0.085, 0, 0, 0, SB_DARK, { o: [0, 0.01, -0.225], r: [0.14, 0, 0], t: PAT.plate, par: 'head' }),
  B(0.46, 0.12, 0.085, 0, 0, 0, SB_IRON, { o: [0, -0.095, -0.245], r: [0.24, 0, 0], t: PAT.plate, par: 'head' }),
  ...sym([
    // Dark mortal eyes (SAND_EYE, ZERO glow), scowling heavy brows, braided side-locks, side helm brim & cheek-guards
    B(0.07, 0.055, 0.04, 0, 0, 0, SAND_EYE, { o: [-0.10, 0.02, 0.21], par: 'head' }),
    B(0.115, 0.048, 0.065, 0, 0, 0, SB_BEARD, { o: [-0.10, 0.07, 0.214], r: [0, 0, -0.22], par: 'head' }),
    B(0.08, 0.16, 0.08, 0, 0, 0, SB_BEARD2, { o: [-0.15, -0.22, 0.14], r: [0.08, 0, 0.14], t: PAT.streaks, par: 'head' }),
    B(0.088, 0.04, 0.088, 0, 0, 0, SB_BRASS, { o: [-0.16, -0.26, 0.145], par: 'head' }),
    B(0.20, 0.065, 0.56, 0, 0, 0, SB_DARK, { o: [-0.22, 0.115, 0], r: [0, 0, 0.22], t: PAT.plate, par: 'head' }),
    B(0.08, 0.18, 0.18, 0, 0, 0, SB_IRON, { o: [-0.215, -0.04, 0.03], r: [0, 0.12, 0.14], t: PAT.plate, par: 'head' }),
  ]),

  // ---- 4. Towering Spiked 2-Tier Pauldrons & Articulated Heavy Arms (armA -> foreA, 32 parts) ----
  ...sym([
    B(0.25, 0.38, 0.25, -0.52, 1.44, 0, SB_DARK, { o: [0, -0.19, 0], t: PAT.plate, a: 'armA', n: 'arm' }),
    // Towering 2-tier crimson-and-iron pauldron with beveled steel crest & triple iron spikes
    B(0.40, 0.21, 0.40, 0, 0, 0, SB_CRIM, { o: [-0.04, 0.07, 0], r: [0, 0, 0.22], t: PAT.plate, par: 'arm' }),
    B(0.44, 0.075, 0.43, 0, 0, 0, SB_STEEL, { o: [-0.04, 0.16, 0], r: [0, 0, 0.22], t: PAT.plate, par: 'arm' }),
    B(0.09, 0.08, 0.44, 0, 0, 0, SB_TRIM, { o: [-0.02, 0.20, 0], r: [0, 0, 0.22], t: PAT.plate, par: 'arm' }),
    B(0.36, 0.12, 0.36, 0, 0, 0, SB_IRON, { o: [-0.08, -0.06, 0], r: [0, 0, 0.16], t: PAT.plate, par: 'arm' }),
    B(0.37, 0.045, 0.37, 0, 0, 0, SB_BRASS, { o: [-0.09, -0.115, 0], r: [0, 0, 0.16], t: PAT.plate, par: 'arm' }),
    // Triple faceted shoulder spikes
    B(0.08, 0.18, 0.08, 0, 0, 0, SB_STEEL, { o: [-0.15, 0.26, 0], r: [0, 0.785, 0.34], t: PAT.plate, par: 'arm' }),
    B(0.06, 0.13, 0.06, 0, 0, 0, SB_TRIM, { o: [-0.14, 0.22, 0.13], r: [0.32, 0.785, 0.36], t: PAT.plate, par: 'arm' }),
    B(0.06, 0.13, 0.06, 0, 0, 0, SB_TRIM, { o: [-0.14, 0.22, -0.13], r: [-0.32, 0.785, 0.36], t: PAT.plate, par: 'arm' }),
    B(0.27, 0.11, 0.27, 0, 0, 0, SB_IRON, { o: [0, -0.23, 0], t: PAT.plate, par: 'arm' }),
    // Articulated heavy forearm (foreA) with elbow couter, flanged vambrace, brass cuff & armored gauntlet
    B(0.24, 0.38, 0.24, 0, -0.38, 0, SB_IRON, { o: [0, -0.18, 0], t: PAT.plate, a: 'foreA', par: 'arm', n: 'fore' }),
    B(0.20, 0.13, 0.14, 0, 0, 0, SB_STEEL, { o: [-0.08, 0.02, -0.07], r: [0.20, 0, 0.26], t: PAT.plate, par: 'fore' }),
    B(0.085, 0.30, 0.15, 0, 0, 0, SB_TRIM, { o: [-0.12, -0.18, 0], r: [0, 0, 0.10], t: PAT.plate, par: 'fore' }),
    B(0.27, 0.07, 0.27, 0, 0, 0, SB_BRASS, { o: [0, -0.27, 0], t: PAT.plate, par: 'fore' }),
    B(0.26, 0.13, 0.26, 0, 0, 0, SB_DARK, { o: [0, -0.37, 0.02], t: PAT.plate, par: 'fore' }),
    B(0.27, 0.065, 0.10, 0, 0, 0, SB_STEEL, { o: [0, -0.39, 0.13], t: PAT.plate, par: 'fore' }),
  ]),

  // ---- 5. Spiked Octagonal Iron Siege-Ram Buckler on Off-Hand (par: 'fore' + "'", 8 parts) ----
  B(0.085, 0.40, 0.34, 0.17, -0.24, 0.06, SB_DARK, { t: PAT.plate, par: 'fore' + "'" }),
  B(0.08, 0.36, 0.34, 0.17, -0.24, 0.06, SB_IRON, { r: [0.785, 0, 0], t: PAT.plate, par: 'fore' + "'" }),
  B(0.075, 0.24, 0.22, 0.21, -0.24, 0.06, SB_CRIM, { r: [0.785, 0, 0], t: PAT.plate, par: 'fore' + "'" }),
  B(0.085, 0.42, 0.06, 0.18, -0.24, 0.22, SB_TRIM, { t: PAT.plate, par: 'fore' + "'" }),
  B(0.085, 0.42, 0.06, 0.18, -0.24, -0.10, SB_TRIM, { t: PAT.plate, par: 'fore' + "'" }),
  // Triple protruding faceted iron ram-spikes
  B(0.13, 0.11, 0.11, 0.27, -0.24, 0.06, SB_STEEL, { r: [0.785, 0, 0], t: PAT.plate, par: 'fore' + "'" }),
  B(0.09, 0.07, 0.07, 0.24, -0.10, 0.06, SB_TRIM, { r: [0.785, 0, 0], t: PAT.plate, par: 'fore' + "'" }),
  B(0.09, 0.07, 0.07, 0.24, -0.38, 0.06, SB_TRIM, { r: [0.785, 0, 0], t: PAT.plate, par: 'fore' + "'" }),

  // ---- 6. Sculpted Flanged Iron Siege-Maul / War-Breaker in Right Hand (par: 'fore', 15 parts) ----
  // Heavy iron-bound oak war-haft, leather grip & spiked iron pommel
  B(0.11, 0.11, 1.06, 0, -0.38, 0.35, SB_WOOD, { t: PAT.streaks, par: 'fore' }),
  B(0.125, 0.125, 0.26, 0, -0.38, 0.04, SB_LEATH, { t: PAT.bands, par: 'fore' }),
  B(0.15, 0.15, 0.065, 0, -0.38, 0.22, SB_BRASS, { r: [0, 0, 0.785], t: PAT.plate, par: 'fore' }),
  B(0.17, 0.17, 0.10, 0, -0.38, -0.16, SB_DARK, { r: [0, 0, 0.785], t: PAT.plate, par: 'fore' }),
  B(0.09, 0.09, 0.12, 0, -0.38, -0.24, SB_STEEL, { r: [0, 0, 0.785], t: PAT.plate, par: 'fore' }),
  // Heavy iron socket collar & brass bracing bands
  B(0.19, 0.19, 0.14, 0, -0.38, 0.62, SB_DARK, { r: [0, 0, 0.785], t: PAT.plate, par: 'fore' }),
  B(0.20, 0.20, 0.055, 0, -0.38, 0.56, SB_BRASS, { t: PAT.plate, par: 'fore' }),
  // Forged octagonal iron-and-oak siege warhead with clamping bands & 6 beveled steel striking flanges
  B(0.32, 0.32, 0.44, 0, -0.38, 0.89, SB_WOOD2, { t: PAT.streaks, par: 'fore' }),
  B(0.35, 0.35, 0.40, 0, -0.38, 0.89, SB_DARK, { r: [0, 0, 0.785], t: PAT.plate, par: 'fore' }),
  B(0.39, 0.39, 0.085, 0, -0.38, 0.72, SB_IRON, { t: PAT.plate, par: 'fore' }),
  B(0.39, 0.39, 0.085, 0, -0.38, 1.06, SB_IRON, { t: PAT.plate, par: 'fore' }),
  B(0.47, 0.095, 0.34, 0, -0.38, 0.89, SB_STEEL, { t: PAT.plate, par: 'fore' }),
  B(0.095, 0.47, 0.34, 0, -0.38, 0.89, SB_STEEL, { t: PAT.plate, par: 'fore' }),
  B(0.44, 0.08, 0.30, 0, -0.38, 0.89, SB_TRIM, { r: [0, 0, 0.785], t: PAT.plate, par: 'fore' }),
  // Forward faceted iron breaching beak / siege spike
  B(0.19, 0.19, 0.16, 0, -0.38, 1.16, SB_STEEL, { r: [0, 0, 0.785], t: PAT.plate, par: 'fore' }),

  // ---- 7. Articulated Heavy Legs (legA -> shinA -> footA) with Knee Cops & Beveled Sabatons (24 parts) ----
  ...sym([
    // Heavy armored thigh + beveled front cuisse & outer flange
    B(0.27, 0.40, 0.27, -0.21, 0.82, 0, SB_DARK, { o: [0, -0.20, 0], t: PAT.plate, a: 'legA', n: 'leg' }),
    B(0.22, 0.32, 0.10, 0, 0, 0, SB_IRON, { o: [0, -0.18, 0.125], r: [-0.08, 0, 0], t: PAT.plate, par: 'leg' }),
    B(0.10, 0.28, 0.20, 0, 0, 0, SB_TRIM, { o: [-0.14, -0.18, 0.0], r: [0, 0.10, 0.14], t: PAT.plate, par: 'leg' }),
    // Heavy greave (shinA) with faceted steel knee-cop, winged knee-fan & shin keel
    B(0.24, 0.34, 0.25, 0, -0.38, 0, SB_IRON, { o: [0, -0.18, 0], t: PAT.plate, a: 'shinA', par: 'leg', n: 'shin' }),
    B(0.24, 0.15, 0.13, 0, 0, 0, SB_TRIM, { o: [0, 0.015, 0.13], r: [-0.18, 0, 0], t: PAT.plate, par: 'shin' }),
    B(0.10, 0.12, 0.08, 0, 0, 0, SB_STEEL, { o: [0, 0.025, 0.175], r: [-0.22, 0, 0], t: PAT.plate, par: 'shin' }),
    B(0.10, 0.13, 0.14, 0, 0, 0, SB_CRIM, { o: [-0.14, 0.01, 0.04], r: [0, 0.22, 0.20], t: PAT.plate, par: 'shin' }),
    B(0.11, 0.26, 0.085, 0, 0, 0, SB_STEEL, { o: [0, -0.18, 0.115], r: [-0.04, 0, 0], t: PAT.plate, par: 'shin' }),
    B(0.26, 0.065, 0.27, 0, 0, 0, SB_DARK, { o: [0, -0.31, 0], t: PAT.plate, par: 'shin' }),
    // Articulated beveled iron sabaton (footA) grounded cleanly at y = 0
    B(0.28, 0.10, 0.26, 0, -0.34, 0, SB_DARK, { o: [0, -0.05, 0.02], t: PAT.plate, a: 'footA', par: 'shin', n: 'foot' }),
    B(0.25, 0.085, 0.13, 0, 0, 0, SB_IRON, { o: [0, -0.048, 0.15], r: [0.10, 0, 0], t: PAT.plate, par: 'foot' }),
    B(0.20, 0.072, 0.10, 0, 0, 0, SB_TRIM, { o: [0, -0.052, 0.215], r: [0.16, 0, 0], t: PAT.plate, par: 'foot' }),
  ]),
];

// ---- 11. Moonspawn (Chandasāvak) — faceless nocturnal deep-kind hunter (h = 1.9, NO par!) --
// Never use 0xfff0d0, never use s[2] === 0.04, never use par! All e <= 0.75!
const MS_BODY = 0x1a142a, MS_VOID = 0x0d0916, MS_MID = 0x2e224c, MS_VIO = 0x4c3478, MS_WISP = 0x846ac0;
const moonspawn: Part[] = [
  // Tall gaunt faceless obsidian-violet head (MUST have a: 'head', NO o; all other head boxes keep o[2] <= 0.00 < 0.17)
  B(0.34, 0.42, 0.34, 0, 1.62, 0.04, MS_MID, { t: PAT.streaks, a: 'head' }),
  B(0.24, 0.32, 0.12, 0, 1.62, 0.04, MS_VOID, { o: [0, 0.04, -0.18], t: PAT.streaks, a: 'head' }),
  B(0.08, 0.26, 0.16, 0, 1.62, 0.04, MS_VIO, { o: [0, 0.25, -0.09], r: [-0.34, 0, 0], t: PAT.streaks, a: 'head' }),
  B(0.065, 0.22, 0.14, 0, 1.62, 0.04, MS_WISP, { o: [0, 0.14, -0.22], r: [-0.62, 0, 0], e: 0.36, a: 'head' }),
  B(0.055, 0.16, 0.11, 0, 1.62, 0.04, MS_VIO, { o: [0, -0.02, -0.23], r: [-0.82, 0, 0], a: 'head' }),
  // Swept 5-segment crescent eclipse horns & gaunt cheek cowls behind cranium (all o[2] <= -0.02 < 0.17)
  ...sym([
    B(0.088, 0.20, 0.088, 0, 1.62, 0.04, MS_VIO, { o: [-0.14, 0.19, -0.05], r: [-0.42, 0, 0.42], t: PAT.streaks, a: 'head' }),
    B(0.078, 0.22, 0.078, 0, 1.62, 0.04, MS_VIO, { o: [-0.24, 0.32, -0.12], r: [-0.54, 0, 0.24], t: PAT.streaks, a: 'head' }),
    B(0.066, 0.21, 0.066, 0, 1.62, 0.04, MS_MID, { o: [-0.26, 0.46, -0.17], r: [-0.40, 0, -0.16], t: PAT.streaks, a: 'head' }),
    B(0.055, 0.18, 0.055, 0, 1.62, 0.04, MS_WISP, { o: [-0.18, 0.56, -0.19], r: [-0.24, 0, -0.62], e: 0.48, a: 'head' }),
    B(0.045, 0.13, 0.05, 0, 1.62, 0.04, MS_WISP, { o: [-0.08, 0.62, -0.20], r: [-0.12, 0, -1.04], e: 0.58, a: 'head' }),
    B(0.075, 0.24, 0.14, 0, 1.62, 0.04, MS_BODY, { o: [-0.17, -0.02, -0.02], r: [0.12, -0.20, 0.16], t: PAT.streaks, a: 'head' }),
    B(0.055, 0.16, 0.07, 0, 1.62, 0.04, MS_VIO, { o: [-0.18, 0.08, -0.12], r: [-0.56, 0.22, 0.54], a: 'head' }),
  ]),
  // Gaunt hunched V-tapered ribcage, hollow waist, armored belt & 6 serrated dorsal spine-blades
  B(0.50, 0.50, 0.28, 0, 1.18, 0.02, MS_BODY, { r: [0.10, 0, 0], t: PAT.streaks }),
  B(0.14, 0.36, 0.09, 0, 1.19, 0.15, MS_MID, { r: [0.10, 0, 0], t: PAT.plate }),
  B(0.065, 0.24, 0.06, 0, 1.21, 0.175, MS_WISP, { r: [0.10, 0, 0], e: 0.52 }),
  B(0.30, 0.26, 0.21, 0, 0.90, 0, MS_VOID, { t: PAT.streaks }),
  B(0.42, 0.12, 0.28, 0, 0.84, 0.01, MS_MID, { t: PAT.plate }),
  B(0.14, 0.14, 0.07, 0, 0.84, 0.15, MS_VIO, { r: [0, 0, 0.785], t: PAT.plate }),
  B(0.18, 0.52, 0.055, 0, 0.82, 0.14, MS_VOID, { o: [0, -0.26, 0], r: [-0.08, 0, 0], t: PAT.streaks, a: 'cape' }),
  B(0.10, 0.26, 0.12, 0, 1.44, -0.15, MS_VIO, { r: [-0.48, 0, 0] }),
  B(0.095, 0.25, 0.11, 0, 1.32, -0.18, MS_WISP, { r: [-0.56, 0, 0], e: 0.38 }),
  B(0.09, 0.23, 0.105, 0, 1.19, -0.20, MS_VIO, { r: [-0.62, 0, 0] }),
  B(0.085, 0.21, 0.10, 0, 1.07, -0.20, MS_WISP, { r: [-0.68, 0, 0], e: 0.34 }),
  B(0.08, 0.18, 0.09, 0, 0.95, -0.18, MS_VIO, { r: [-0.74, 0, 0] }),
  B(0.07, 0.15, 0.08, 0, 0.84, -0.16, MS_MID, { r: [-0.80, 0, 0] }),
  // Shredded multi-panel night-cloak center streamers (cape)
  B(0.36, 0.98, 0.06, 0, 1.38, -0.15, MS_VOID, { o: [0, -0.49, 0], t: PAT.streaks, a: 'cape' }),
  B(0.24, 0.56, 0.055, 0, 1.38, -0.17, MS_BODY, { o: [0, -0.28, 0], r: [0.06, 0, 0], t: PAT.streaks, a: 'cape', ap: 0.25 }),
  B(0.14, 0.72, 0.05, 0, 1.38, -0.18, MS_MID, { o: [0, -0.36, 0], r: [0.08, 0, 0], t: PAT.streaks, a: 'cape', ap: 0.4 }),
  ...sym([
    // Curved external bone-violet rib plates wrapping the chest & armored waist plates
    B(0.20, 0.088, 0.07, -0.15, 1.30, 0.16, MS_MID, { r: [0.06, -0.28, -0.24] }),
    B(0.19, 0.085, 0.07, -0.15, 1.19, 0.16, MS_VIO, { r: [0.04, -0.24, -0.20] }),
    B(0.17, 0.08, 0.068, -0.13, 1.09, 0.15, MS_MID, { r: [0.02, -0.20, -0.16] }),
    B(0.14, 0.072, 0.062, -0.11, 0.99, 0.14, MS_VIO, { r: [0, -0.16, -0.12] }),
    B(0.12, 0.26, 0.08, -0.24, 1.18, -0.06, MS_MID, { r: [0.10, 0.34, 0.20], t: PAT.streaks }),
    B(0.15, 0.22, 0.18, -0.21, 0.80, 0.01, MS_BODY, { r: [0, 0.18, 0.26], t: PAT.plate }),
    // Sweeping jagged horned shoulder-spires
    B(0.16, 0.34, 0.14, -0.32, 1.43, -0.02, MS_MID, { r: [-0.24, 0, 0.56], t: PAT.streaks }),
    B(0.12, 0.28, 0.11, -0.44, 1.59, -0.08, MS_VIO, { r: [-0.34, 0, 0.38], t: PAT.streaks }),
    B(0.08, 0.24, 0.08, -0.50, 1.75, -0.13, MS_WISP, { r: [-0.42, 0, 0.18], e: 0.50 }),
    B(0.08, 0.22, 0.08, -0.28, 1.52, -0.09, MS_VIO, { r: [-0.52, 0, 0.28] }),
    // Shredded cloak wings & writhing shadow tendrils
    B(0.16, 0.88, 0.055, -0.23, 1.36, -0.14, MS_BODY, { o: [0, -0.44, 0], r: [0, 0, 0.14], t: PAT.streaks, a: 'cape', ap: 0.5 }),
    B(0.11, 0.68, 0.052, -0.30, 1.34, -0.15, MS_MID, { o: [0, -0.34, 0], r: [0.06, 0, 0.24], t: PAT.streaks, a: 'cape', ap: 0.8 }),
    B(0.085, 0.68, 0.055, -0.32, 1.24, -0.11, MS_VIO, { o: [0, -0.34, 0], r: [0, 0, 0.18], a: 'tendril', ap: 1.2 }),
    B(0.06, 0.54, 0.05, -0.24, 1.18, -0.16, MS_WISP, { o: [0, -0.27, 0], r: [0.08, 0, 0.26], e: 0.42, a: 'tendril', ap: 2.1 }),
    B(0.075, 0.46, 0.05, -0.18, 0.84, 0.08, MS_VOID, { o: [0, -0.23, 0], r: [-0.10, 0, 0.22], t: PAT.streaks, a: 'cape', ap: 1.0 }),
    // Elongated predatory arms with elbow-blades, forearm fin-spurs & 3 curved scythe-talons (NO par)
    B(0.14, 0.46, 0.14, -0.34, 1.36, 0.02, MS_BODY, { o: [0, -0.22, 0.02], t: PAT.streaks, a: 'armA' }),
    B(0.12, 0.16, 0.16, -0.34, 1.36, 0.02, MS_MID, { o: [-0.06, -0.06, 0.02], r: [0, 0, 0.34], t: PAT.plate, a: 'armA' }),
    B(0.065, 0.28, 0.09, -0.34, 1.36, 0.02, MS_VIO, { o: [-0.08, -0.24, 0.01], r: [0, 0, 0.14], a: 'armA' }),
    B(0.065, 0.22, 0.09, -0.34, 1.36, 0.02, MS_VIO, { o: [-0.085, -0.42, -0.06], r: [-0.54, 0, 0.34], a: 'armA' }),
    B(0.05, 0.16, 0.07, -0.34, 1.36, 0.02, MS_WISP, { o: [-0.12, -0.49, -0.12], r: [-0.68, 0, 0.44], e: 0.44, a: 'armA' }),
    B(0.135, 0.48, 0.135, -0.34, 1.36, 0.02, MS_VOID, { o: [-0.02, -0.64, 0.08], r: [-0.15, 0, 0], t: PAT.streaks, a: 'armA' }),
    B(0.055, 0.24, 0.085, -0.34, 1.36, 0.02, MS_VIO, { o: [-0.09, -0.62, 0.02], r: [-0.46, 0, 0.36], a: 'armA' }),
    B(0.048, 0.20, 0.075, -0.34, 1.36, 0.02, MS_WISP, { o: [-0.095, -0.74, 0.05], r: [-0.52, 0, 0.42], e: 0.42, a: 'armA' }),
    B(0.14, 0.10, 0.14, -0.34, 1.36, 0.02, MS_MID, { o: [-0.02, -0.84, 0.12], r: [-0.18, 0.785, 0], t: PAT.plate, a: 'armA' }),
    B(0.13, 0.12, 0.11, -0.34, 1.36, 0.02, MS_BODY, { o: [-0.02, -0.90, 0.14], r: [-0.22, 0, 0], a: 'armA' }),
    B(0.05, 0.19, 0.055, -0.34, 1.36, 0.02, MS_VIO, { o: [-0.065, -0.96, 0.15], r: [-0.26, 0, 0.18], e: 0.38, a: 'armA' }),
    B(0.042, 0.17, 0.05, -0.34, 1.36, 0.02, MS_WISP, { o: [-0.085, -1.10, 0.20], r: [-0.52, 0, 0.24], e: 0.56, a: 'armA' }),
    B(0.052, 0.22, 0.058, -0.34, 1.36, 0.02, MS_WISP, { o: [0.0, -0.98, 0.17], r: [-0.28, 0, 0.0], e: 0.46, a: 'armA' }),
    B(0.042, 0.19, 0.05, -0.34, 1.36, 0.02, MS_WISP, { o: [0.0, -1.14, 0.23], r: [-0.58, 0, 0.0], e: 0.62, a: 'armA' }),
    B(0.048, 0.18, 0.052, -0.34, 1.36, 0.02, MS_VIO, { o: [0.06, -0.95, 0.14], r: [-0.22, 0, -0.16], e: 0.36, a: 'armA' }),
    B(0.04, 0.15, 0.05, -0.34, 1.36, 0.02, MS_WISP, { o: [0.075, -1.07, 0.19], r: [-0.48, 0, -0.22], e: 0.52, a: 'armA' }),
    // Slender digitigrade-feel shadow legs with knee spurs, calf blades & clawed boots at y = 0 (NO par)
    B(0.165, 0.44, 0.165, -0.15, 0.86, 0, MS_BODY, { o: [0, -0.22, 0.02], r: [-0.10, 0, 0], t: PAT.streaks, a: 'legA' }),
    B(0.075, 0.28, 0.11, -0.15, 0.86, 0, MS_MID, { o: [-0.085, -0.20, 0.02], r: [-0.10, 0, 0.16], t: PAT.streaks, a: 'legA' }),
    B(0.11, 0.18, 0.10, -0.15, 0.86, 0, MS_VIO, { o: [0, -0.39, 0.09], r: [-0.36, 0, 0], a: 'legA' }),
    B(0.07, 0.14, 0.08, -0.15, 0.86, 0, MS_WISP, { o: [-0.08, -0.40, 0.06], r: [-0.28, 0, 0.28], e: 0.40, a: 'legA' }),
    B(0.13, 0.42, 0.13, -0.15, 0.86, 0, MS_VOID, { o: [0, -0.62, -0.02], r: [0.12, 0, 0], t: PAT.streaks, a: 'legA' }),
    B(0.06, 0.22, 0.08, -0.15, 0.86, 0, MS_VIO, { o: [-0.05, -0.56, -0.10], r: [-0.44, 0, 0.22], a: 'legA' }),
    B(0.05, 0.16, 0.07, -0.15, 0.86, 0, MS_WISP, { o: [-0.06, -0.67, -0.11], r: [-0.54, 0, 0.26], e: 0.38, a: 'legA' }),
    B(0.055, 0.12, 0.08, -0.15, 0.86, 0, MS_MID, { o: [0, -0.78, -0.09], r: [-0.46, 0, 0], a: 'legA' }),
    B(0.16, 0.08, 0.24, -0.15, 0.86, 0, MS_MID, { o: [0, -0.82, 0.05], t: PAT.plate, a: 'legA' }),
    B(0.048, 0.05, 0.11, -0.15, 0.86, 0, MS_WISP, { o: [-0.055, -0.835, 0.18], r: [0.14, -0.22, 0], e: 0.42, a: 'legA' }),
    B(0.048, 0.05, 0.11, -0.15, 0.86, 0, MS_WISP, { o: [0.055, -0.835, 0.18], r: [0.14, 0.22, 0], e: 0.42, a: 'legA' }),
  ]),
];

// ---- 12. Lunar Howler (Ulūk) — moonlit nocturnal owl-raptor flyer (h = 0.6) ----------------
const LH_DARK = 0x221a36, LH_DEEP = 0x140e24, LH_PLUM = 0x3e2e60;
const LH_GOLD = 0xfff0d0, LH_CREAM = 0xe6d4a6, LH_BEAK = 0x30263c;
const lunar_howler: Part[] = [
  // Sculpted feathered owl-raptor torso (breath), puffed moon-cream breast, plum mantle & rump
  B(0.36, 0.30, 0.56, 0, 0.34, 0, LH_DARK, { t: PAT.plumes, a: 'breath' }),
  B(0.31, 0.22, 0.36, 0, 0.29, 0.15, LH_CREAM, { r: [0.14, 0, 0], t: PAT.plumes, a: 'breath' }),
  B(0.24, 0.14, 0.34, 0, 0.20, 0.02, mixCol(LH_CREAM, LH_DARK, 0.28), { r: [-0.10, 0, 0], t: PAT.plumes, a: 'breath' }),
  B(0.35, 0.11, 0.40, 0, 0.47, 0.02, LH_DEEP, { r: [-0.08, 0, 0], t: PAT.plumes, a: 'breath' }),
  B(0.30, 0.10, 0.30, 0, 0.44, -0.20, LH_PLUM, { r: [-0.14, 0, 0], t: PAT.plumes }),
  B(0.24, 0.18, 0.24, 0, 0.32, -0.32, LH_PLUM, { r: [0.14, 0, 0], t: PAT.plumes }),
  B(0.18, 0.12, 0.16, 0, 0.34, -0.44, LH_DARK, { r: [0.22, 0, 0], t: PAT.plumes }),
  // Sculpted owl head with layered heart-shaped moon-gold facial disc & hooked two-part raptor beak
  B(0.35, 0.30, 0.32, 0, 0.44, 0.30, LH_DARK, { t: PAT.plumes, a: 'head', n: 'head' }),
  B(0.30, 0.10, 0.28, 0, 0, 0, LH_DEEP, { o: [0, 0.14, -0.02], r: [-0.12, 0, 0], t: PAT.plumes, par: 'head' }),
  B(0.38, 0.12, 0.18, 0, 0, 0, LH_PLUM, { o: [0, -0.10, -0.08], r: [0.24, 0, 0], t: PAT.plumes, par: 'head' }),
  B(0.12, 0.18, 0.075, 0, 0, 0, LH_CREAM, { o: [0, -0.01, 0.155], t: PAT.plumes, par: 'head' }),
  B(0.14, 0.07, 0.085, 0, 0, 0, LH_DEEP, { o: [0, 0.105, 0.16], r: [0.22, 0, 0], par: 'head' }),
  B(0.16, 0.08, 0.08, 0, 0, 0, LH_CREAM, { o: [0, -0.12, 0.13], r: [-0.22, 0, 0], t: PAT.plumes, par: 'head' }),
  B(0.095, 0.08, 0.13, 0, 0, 0, LH_BEAK, { o: [0, -0.035, 0.215], r: [0.26, 0, 0], par: 'head' }),
  B(0.058, 0.11, 0.065, 0, 0, 0, LH_DEEP, { o: [0, -0.10, 0.265], r: [0.34, 0, 0], par: 'head' }),
  B(0.065, 0.048, 0.10, 0, 0, 0, LH_BEAK, { o: [0, -0.085, 0.195], r: [-0.14, 0, 0], par: 'head' }),
  // Central fanned tail feather with moon-gold tip bar & covert plume
  B(0.14, 0.04, 0.42, 0, 0.30, -0.38, LH_DARK, { o: [0, 0, -0.21], t: PAT.plumes, a: 'tail', n: 'tail' }),
  B(0.14, 0.048, 0.09, 0, 0, 0, LH_GOLD, { o: [0, 0.004, -0.41], e: 0.36, par: 'tail' }),
  B(0.12, 0.045, 0.18, 0, 0, 0, LH_PLUM, { o: [0, 0.025, -0.08], r: [-0.10, 0, 0], t: PAT.plumes, par: 'tail' }),
  ...sym([
    // Layered heart-shaped moon-gold facial disc, recessed fierce eyes (<=0.92), scowling brows & 3-seg ear-plumes
    B(0.16, 0.16, 0.065, 0, 0, 0, LH_CREAM, { o: [-0.105, 0.02, 0.15], r: [0, -0.20, 0.18], t: PAT.plumes, par: 'head' }),
    B(0.13, 0.13, 0.06, 0, 0, 0, LH_GOLD, { o: [-0.09, -0.06, 0.152], r: [0.10, -0.18, -0.34], t: PAT.plumes, e: 0.22, par: 'head' }),
    B(0.055, 0.22, 0.075, 0, 0, 0, LH_DEEP, { o: [-0.18, -0.01, 0.13], r: [0, -0.32, 0.14], t: PAT.plumes, par: 'head' }),
    B(0.105, 0.105, 0.042, 0, 0, 0, LH_DEEP, { o: [-0.095, 0.02, 0.18], par: 'head' }),
    B(0.082, 0.082, 0.05, 0, 0, 0, LH_GOLD, { o: [-0.095, 0.02, 0.192], r: [0, -0.12, 0], e: 0.92, par: 'head' }),
    B(0.135, 0.055, 0.075, 0, 0, 0, LH_DEEP, { o: [-0.10, 0.084, 0.195], r: [0.08, -0.14, -0.30], par: 'head' }),
    B(0.075, 0.045, 0.06, 0, 0, 0, LH_CREAM, { o: [-0.06, 0.075, 0.20], r: [0.12, -0.10, -0.44], par: 'head' }),
    B(0.078, 0.16, 0.082, -0.13, 0.13, 0.02, LH_PLUM, { o: [-0.035, 0.07, -0.01], r: [-0.24, 0, 0.42], t: PAT.plumes, a: 'earA', par: 'head', n: 'ear' }),
    B(0.065, 0.14, 0.068, 0, 0, 0, LH_DARK, { o: [-0.08, 0.16, -0.04], r: [-0.30, 0, 0.48], t: PAT.plumes, par: 'ear' }),
    B(0.052, 0.11, 0.052, 0, 0, 0, LH_GOLD, { o: [-0.12, 0.24, -0.07], r: [-0.36, 0, 0.54], e: 0.42, par: 'ear' }),
    // Torso flank plumage & scapular mantle feathers
    B(0.12, 0.18, 0.40, -0.18, 0.34, 0.02, LH_PLUM, { r: [-0.08, -0.12, 0.24], t: PAT.plumes, a: 'breath' }),
    B(0.14, 0.08, 0.30, -0.15, 0.44, -0.08, LH_DEEP, { r: [-0.16, 0.14, 0.28], t: PAT.plumes, a: 'breath' }),
    // Feathered legs with 4-taloned grasping raptor claws (a: 'claw')
    B(0.12, 0.16, 0.13, -0.12, 0.22, -0.02, LH_CREAM, { o: [0, -0.08, 0], t: PAT.plumes, a: 'claw', n: 'claw' }),
    B(0.095, 0.085, 0.10, 0, 0, 0, LH_GOLD, { o: [0, -0.15, 0.01], r: [0.12, 0, 0], t: PAT.plumes, par: 'claw' }),
    B(0.04, 0.04, 0.13, 0, 0, 0, LH_BEAK, { o: [-0.048, -0.19, 0.055], r: [0.36, -0.34, 0], par: 'claw' }),
    B(0.032, 0.05, 0.055, 0, 0, 0, LH_DEEP, { o: [-0.068, -0.22, 0.105], r: [0.95, -0.34, 0], par: 'claw' }),
    B(0.042, 0.042, 0.145, 0, 0, 0, LH_BEAK, { o: [0, -0.19, 0.07], r: [0.38, 0, 0], par: 'claw' }),
    B(0.032, 0.052, 0.055, 0, 0, 0, LH_DEEP, { o: [0, -0.225, 0.125], r: [0.98, 0, 0], par: 'claw' }),
    B(0.04, 0.04, 0.13, 0, 0, 0, LH_BEAK, { o: [0.048, -0.19, 0.055], r: [0.36, 0.34, 0], par: 'claw' }),
    B(0.038, 0.038, 0.11, 0, 0, 0, LH_DEEP, { o: [0, -0.19, -0.055], r: [-0.52, 0, 0], par: 'claw' }),
    // Grand two-stage wide silent-flight owl wings (wingA -> wingA2) with alula, coverts & 6 barred primaries
    B(0.48, 0.058, 0.44, -0.18, 0.38, 0.04, LH_DARK, { o: [-0.24, 0, -0.02], t: PAT.plumes, a: 'wingA', n: 'wing' }),
    B(0.48, 0.072, 0.11, 0, 0, 0, LH_DEEP, { o: [-0.24, 0.014, 0.20], r: [0, -0.04, 0], par: 'wing' }),
    B(0.18, 0.045, 0.09, 0, 0, 0, LH_GOLD, { o: [-0.36, 0.025, 0.22], r: [0, -0.26, 0.08], t: PAT.plumes, e: 0.28, par: 'wing' }),
    B(0.44, 0.05, 0.16, 0, 0, 0, LH_PLUM, { o: [-0.23, 0.022, 0.08], r: [0.08, 0.04, 0], t: PAT.plumes, par: 'wing' }),
    B(0.44, 0.048, 0.14, 0, 0, 0, LH_CREAM, { o: [-0.23, 0.014, -0.08], r: [0.06, 0.06, 0], t: PAT.plumes, par: 'wing' }),
    B(0.42, 0.045, 0.14, 0, 0, 0, LH_DARK, { o: [-0.23, 0.004, -0.22], r: [0.04, 0.08, 0], t: PAT.plumes, par: 'wing' }),
    B(0.11, 0.036, 0.22, 0, 0, 0, LH_PLUM, { o: [-0.08, -0.006, -0.32], r: [0, 0.08, 0], t: PAT.plumes, par: 'wing' }),
    B(0.11, 0.036, 0.24, 0, 0, 0, LH_DARK, { o: [-0.19, -0.006, -0.34], r: [0, 0.10, 0], t: PAT.plumes, par: 'wing' }),
    B(0.11, 0.036, 0.24, 0, 0, 0, LH_PLUM, { o: [-0.30, -0.006, -0.34], r: [0, 0.12, 0], t: PAT.plumes, par: 'wing' }),
    B(0.11, 0.036, 0.22, 0, 0, 0, LH_DARK, { o: [-0.41, -0.006, -0.32], r: [0, 0.14, 0], t: PAT.plumes, par: 'wing' }),
    B(0.20, 0.038, 0.065, 0, 0, 0, LH_GOLD, { o: [-0.14, 0.002, -0.43], r: [0, 0.08, 0], e: 0.30, par: 'wing' }),
    B(0.20, 0.038, 0.065, 0, 0, 0, LH_GOLD, { o: [-0.35, 0.002, -0.43], r: [0, 0.12, 0], e: 0.30, par: 'wing' }),
    B(0.42, 0.035, 0.32, 0, 0, 0, LH_CREAM, { o: [-0.24, -0.026, -0.02], r: [0, 0.04, 0], t: PAT.plumes, par: 'wing' }),
    // Outer wing stage (wingA2) with 6 fanned golden-barred primary pinions
    B(0.48, 0.05, 0.38, -0.44, 0, -0.02, LH_PLUM, { o: [-0.24, 0, -0.02], r: [0, -0.04, 0], t: PAT.plumes, a: 'wingA2', par: 'wing', n: 'tip' }),
    B(0.46, 0.058, 0.095, 0, 0, 0, LH_DEEP, { o: [-0.24, 0.012, 0.16], r: [0, -0.08, 0], par: 'tip' }),
    B(0.36, 0.042, 0.13, 0, 0, 0, LH_CREAM, { o: [-0.22, 0.018, 0.03], r: [0.06, -0.04, 0], t: PAT.plumes, par: 'tip' }),
    B(0.38, 0.038, 0.075, 0, 0, 0, LH_DARK, { o: [-0.52, 0.004, 0.17], r: [0, -0.24, 0], t: PAT.plumes, par: 'tip' }),
    B(0.14, 0.042, 0.068, 0, 0, 0, LH_GOLD, { o: [-0.66, 0.008, 0.21], r: [0, -0.24, 0], e: 0.40, par: 'tip' }),
    B(0.42, 0.038, 0.078, 0, 0, 0, LH_PLUM, { o: [-0.56, 0.002, 0.09], r: [0, -0.14, 0], t: PAT.plumes, par: 'tip' }),
    B(0.14, 0.042, 0.070, 0, 0, 0, LH_GOLD, { o: [-0.71, 0.006, 0.11], r: [0, -0.14, 0], e: 0.42, par: 'tip' }),
    B(0.42, 0.038, 0.078, 0, 0, 0, LH_DARK, { o: [-0.56, 0, 0.00], r: [0, -0.04, 0], t: PAT.plumes, par: 'tip' }),
    B(0.14, 0.042, 0.070, 0, 0, 0, LH_GOLD, { o: [-0.71, 0.004, 0.01], r: [0, -0.04, 0], e: 0.40, par: 'tip' }),
    B(0.38, 0.038, 0.078, 0, 0, 0, LH_PLUM, { o: [-0.53, -0.002, -0.09], r: [0, 0.08, 0], t: PAT.plumes, par: 'tip' }),
    B(0.13, 0.042, 0.068, 0, 0, 0, LH_GOLD, { o: [-0.66, 0.002, -0.11], r: [0, 0.08, 0], e: 0.36, par: 'tip' }),
    B(0.34, 0.038, 0.078, 0, 0, 0, LH_DARK, { o: [-0.46, -0.004, -0.17], r: [0, 0.20, 0], t: PAT.plumes, par: 'tip' }),
    B(0.28, 0.038, 0.078, 0, 0, 0, LH_CREAM, { o: [-0.38, -0.006, -0.24], r: [0, 0.32, 0], t: PAT.plumes, par: 'tip' }),
    // Layered 5-feather fanned outer tail feathers with moon-gold tip bars
    B(0.12, 0.04, 0.38, 0, 0, 0, LH_PLUM, { o: [-0.11, 0, -0.18], r: [0, 0.24, 0], t: PAT.plumes, par: 'tail' }),
    B(0.115, 0.044, 0.085, 0, 0, 0, LH_GOLD, { o: [-0.16, 0.004, -0.36], r: [0, 0.24, 0], e: 0.34, par: 'tail' }),
    B(0.11, 0.04, 0.33, 0, 0, 0, LH_DARK, { o: [-0.20, -0.004, -0.14], r: [0, 0.48, 0], t: PAT.plumes, par: 'tail' }),
    B(0.105, 0.044, 0.08, 0, 0, 0, LH_GOLD, { o: [-0.28, 0.002, -0.29], r: [0, 0.48, 0], e: 0.32, par: 'tail' }),
    B(0.10, 0.04, 0.16, 0, 0, 0, LH_CREAM, { o: [-0.10, 0.022, -0.06], r: [-0.08, 0.28, 0], t: PAT.plumes, par: 'tail' }),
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
