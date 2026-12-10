import { B, PAT, type Part, type PartX, mixCol, ring, sym } from './shared';

// Sūryānt (b_arbiter): The Solar Arbiter — colossal six-winged solar-cairn god-construct uniting
// ancient carved temple-stone monoliths, burnished sun-gold armor, a blinding miniature star furnace,
// 6 articulated flaming solar wings (18-block wingspan), twin floating Judgement Greatsword monoliths,
// dual gyroscopic astrolabe rings with 8 sun-lantern beacons (Phase 2), and an apocalyptic 16-ray
// celestial corona wheel with towering white-gold light-spears (Phase 3).

const SL0 = 0x1e222e;
const SL1 = 0x2c3242;
const SL2 = 0x3e465a;
const SL3 = 0x566078;
const MARBLE = 0xf2ece0;
const MARBLE_SH = 0xd6cdb8;

const BRONZE = 0x8f6224;
const GOLD_D = 0xb88428;
const GOLD = 0xe6b43c;
const GOLD_HI = 0xffd966;

const EMBER_D = 0x9c2810;
const CRIMSON = 0xd93c14;
const FLARE = 0xff6a18;
const AMBER = 0xffa624;
const SUN = 0xffdc64;
const SOLAR_W = 0xfff3c4;
const STAR = 0xffffff;

const TAU = Math.PI * 2;
const CORE_Y = 3.55;

/** Rotate a local offset around Y by `yaw` so child stone/rune pieces stay flush on a yawed tier. */
const rotY = (yaw: number, x: number, y: number, z: number): [number, number, number] => {
  const c = Math.cos(yaw), s = Math.sin(yaw);
  return [+(x * c + z * s).toFixed(3), y, +(-x * s + z * c).toFixed(3)];
};

/** Place a dressed-stone bevel, buttress, or rune relief flush on a yawed monolith tier `par`. */
const onTier = (
  par: string,
  yaw: number,
  sx: number,
  sy: number,
  sz: number,
  lx: number,
  ly: number,
  lz: number,
  c: number,
  x?: PartX,
): Part => {
  const rr = x?.r;
  return B(sx, sy, sz, 0, 0, 0, c, {
    ...x,
    o: rotY(yaw, lx, ly, lz),
    r: rr ? [rr[0], rr[1] + yaw, rr[2]] : [0, yaw, 0],
    par,
  });
};

/** Four symmetrical corner pilasters / buttresses on a yawed tier. */
const corners = (
  par: string,
  yaw: number,
  w: number,
  h: number,
  dx: number,
  dy: number,
  dz: number,
  c: number,
  x?: PartX,
): Part[] => [
  onTier(par, yaw, w, h, w, -dx, dy, dz, c, x),
  onTier(par, yaw, w, h, w, dx, dy, dz, c, x),
  onTier(par, yaw, w, h, w, -dx, dy, -dz, c, x),
  onTier(par, yaw, w, h, w, dx, dy, -dz, c, x),
];

/** Tilted octagonal solar astrolabe ring with 4 mounted sun-lantern beacons, rigidly bound to one rotating joint. */
function solarAstrolabe(
  name: string,
  radius: number,
  tiltX: number,
  thick: number,
  height: number,
  anim: string,
  k: number,
  cols: readonly [number, number],
  em: readonly [number, number],
  lanternPhase: number,
  lanternCol: number,
  lanternEm: number,
): Part[] {
  const apothem = radius * Math.cos(Math.PI / 8);
  const sideLen = 2 * radius * Math.sin(Math.PI / 8) + thick * 0.42;
  const sinT = Math.sin(tiltX), cosT = Math.cos(tiltX);
  const segs = ring(8, (_c, _s, i) => {
    const phi = (i + 0.5) * (Math.PI / 4);
    const x = +(apothem * Math.cos(phi)).toFixed(3);
    const z0 = apothem * Math.sin(phi);
    const y = +(-z0 * sinT).toFixed(3);
    const z = +(z0 * cosT).toFixed(3);
    const col = cols[i % 2], e = em[i % 2];
    const t = i % 2 === 0 ? PAT.runes : PAT.plate;
    return i === 0
      ? B(thick, height, sideLen, 0, CORE_Y, 0, col, {
          o: [x, y, z], r: [tiltX, -phi, 0], e, t, a: anim, k, ph: [1, 2], n: name,
        })
      : B(thick, height, sideLen, 0, 0, 0, col, {
          o: [x, y, z], r: [tiltX, -phi, 0], e, t, ph: [1, 2], par: name,
        });
  });
  const lanterns = ring(4, (_c, _s, j) => {
    const phi = j * (Math.PI / 2) + lanternPhase;
    const lr = radius + 0.18;
    const x = +(lr * Math.cos(phi)).toFixed(3);
    const z0 = lr * Math.sin(phi);
    const y = +(-z0 * sinT).toFixed(3);
    const z = +(z0 * cosT).toFixed(3);
    return B(0.42, 0.42, 0.42, 0, 0, 0, lanternCol, {
      o: [x, y, z], r: [0.62, 0.785, 0], t: PAT.crystal, e: lanternEm, ph: [1, 2], par: name,
    });
  });
  return [...segs, ...lanterns];
}

const Y1 = 0.16;
const Y2 = -0.22;

export const arbiter: Part[] = [
  // ---- Blazing Miniature Star Furnace & Central Solar Axis (9 parts) ----
  B(0.96, 0.96, 0.96, 0, CORE_Y, 0.04, STAR, { r: [0.62, 0.785, 0], t: PAT.crystal, e: 1.8, a: 'pulse', n: 'core' }),
  B(1.16, 1.16, 1.16, 0, 0, 0, SOLAR_W, { r: [-0.55, 0.4, 0.785], t: PAT.crystal, e: 1.55, a: 'pulse', ap: 0.7, par: 'core' }),
  B(2.24, 0.20, 0.20, 0, 0, 0, STAR, { e: 1.75, a: 'pulse', ap: 0.3, par: 'core' }),
  B(0.20, 2.18, 0.20, 0, 0, 0, STAR, { e: 1.75, a: 'pulse', ap: 0.9, par: 'core' }),
  B(0.20, 0.20, 1.72, 0, 0, 0, SOLAR_W, { e: 1.7, a: 'pulse', ap: 1.5, par: 'core' }),
  B(0.64, 5.24, 0.64, 0, 3.16, 0, SUN, { r: [0, 0.785, 0], t: PAT.crystal, e: 1.2 }),
  B(0.26, 5.46, 0.26, 0, 3.20, 0, STAR, { e: 1.75, a: 'pulse', ap: 1.2 }),
  B(1.94, 0.18, 1.94, 0, 0.26, 0, GOLD_HI, { t: PAT.runes, e: 1.05 }),
  B(0.72, 0.42, 0.72, 0, 0.14, 0, SOLAR_W, { r: [0, 0.785, 0], t: PAT.crystal, e: 1.6, a: 'pulse', ap: 2.0 }),

  // ---- Tier 1 (t1): Stepped Dark-Slate & Burnished-Gold Sanctuary Plinth (9 parts) ----
  B(2.84, 0.78, 2.64, 0, 1.02, 0, SL1, { r: [0, Y1, 0], t: PAT.masonry, a: 'float', n: 't1' }),
  onTier('t1', Y1, 3.04, 0.18, 2.84, 0, 0.44, 0, GOLD_D, { t: PAT.plate }),
  onTier('t1', Y1, 2.38, 0.22, 2.22, 0, -0.44, 0, SL0, { t: PAT.masonry }),
  ...corners('t1', Y1, 0.44, 0.94, 1.38, 0.02, 1.28, mixCol(SL2, GOLD_D, 0.45), { t: PAT.plate }),
  onTier('t1', Y1, 0.86, 0.34, 0.10, 0, 0, 1.34, SUN, { t: PAT.runes, e: 1.2 }),
  onTier('t1', Y1, 0.86, 0.34, 0.10, 0, 0, -1.34, AMBER, { t: PAT.runes, e: 1.1 }),

  // ---- Tier 2 (t2): Tapered Solar Waist-Altar & Gilded Tabard (9 parts) ----
  B(2.26, 0.84, 2.14, 0, 2.08, 0, SL2, { r: [0, Y2, 0], t: PAT.runes, a: 'float', n: 't2' }),
  onTier('t2', Y2, 2.48, 0.22, 2.34, 0, 0.42, 0, GOLD, { t: PAT.plate }),
  onTier('t2', Y2, 0.86, 0.98, 0.18, 0, -0.34, 1.12, GOLD_D, { t: PAT.runes }),
  onTier('t2', Y2, 0.34, 0.68, 0.10, 0, -0.34, 1.22, AMBER, { t: PAT.crystal, e: 1.25 }),
  ...corners('t2', Y2, 0.36, 0.82, 1.12, 0.02, 1.06, SL1, { t: PAT.plate }),
  onTier('t2', Y2, 0.76, 0.26, 0.10, 0, 0, -1.10, AMBER, { t: PAT.runes, e: 1.1 }),

  // ---- Tier 3 (t3): Open-Heart Cathedral Ribcage & Star-Furnace Cradle (9 parts) ----
  B(2.44, 1.34, 0.68, 0, CORE_Y, 0, SL2, { o: [0, 0, -0.84], t: PAT.plate, a: 'float', k: 0.45, n: 't3' }),
  B(1.76, 0.24, 1.18, 0, 0, 0, GOLD, { o: [0, -0.68, 0.18], t: PAT.plate, par: 't3' }),
  B(2.24, 0.28, 1.22, 0, 0, 0, GOLD, { o: [0, 0.68, 0.14], t: PAT.plate, par: 't3' }),
  ...sym([
    B(0.56, 1.34, 1.28, 0, 0, 0, SL2, { o: [-1.18, 0, -0.06], r: [0, -0.18, 0], t: PAT.runes, par: 't3' }),
    B(0.68, 1.18, 0.46, 0, 0, 0, GOLD, { o: [-0.94, 0.04, 0.64], r: [0, -0.34, -0.08], t: PAT.plate, par: 't3' }),
    B(0.18, 1.06, 0.26, 0, 0, 0, SUN, { o: [-0.68, 0, 0.68], r: [0, -0.24, 0], t: PAT.crystal, e: 1.4, par: 't3' }),
  ]),

  // ---- Tier 4 (t4): Temple-Gold Shoulder Mantle & Cathedral Pauldrons (9 parts) ----
  B(3.16, 0.74, 1.94, 0, 4.92, 0, SL3, { t: PAT.plate, a: 'float', k: 0.5, n: 't4' }),
  B(3.42, 0.22, 2.14, 0, 0, 0, GOLD, { o: [0, 0.42, 0], t: PAT.plate, par: 't4' }),
  B(1.48, 0.30, 1.48, 0, 0, 0, GOLD_HI, { o: [0, 0.56, 0.06], t: PAT.runes, e: 0.75, par: 't4' }),
  ...sym([
    B(1.06, 0.72, 1.62, 0, 0, 0, SL1, { o: [-1.84, 0.18, 0], r: [0, 0, -0.20], t: PAT.runes, par: 't4' }),
    B(1.18, 0.28, 1.78, 0, 0, 0, GOLD, { o: [-1.92, 0.56, 0], r: [0, 0, -0.24], t: PAT.plate, par: 't4' }),
    B(0.32, 0.96, 0.36, 0, 0, 0, GOLD_HI, { o: [-2.28, 0.88, -0.14], r: [-0.14, 0, -0.32], t: PAT.plate, e: 0.65, par: 't4' }),
  ]),

  // ---- Radiant Solar-Crown Monolith Head, Featureless Marble Mask, 7-Ray Diadem & Eclipse Halo (21 parts) ----
  B(1.12, 1.24, 1.06, 0, 6.02, 0.10, SL2, { t: PAT.plate, a: 'head', n: 'head' }),
  B(0.86, 1.02, 0.24, 0, 0, 0, MARBLE, { o: [0, -0.02, 0.52], t: PAT.plate, par: 'head' }),
  B(0.54, 0.34, 0.22, 0, 0, 0, MARBLE_SH, { o: [0, -0.52, 0.48], t: PAT.plate, par: 'head' }),
  B(0.12, 0.96, 0.12, 0, 0, 0, GOLD_HI, { o: [0, 0.04, 0.64], t: PAT.plate, e: 0.55, par: 'head' }),
  B(1.08, 0.22, 0.36, 0, 0, 0, GOLD, { o: [0, 0.46, 0.46], t: PAT.runes, e: 0.5, par: 'head' }),
  B(0.92, 1.04, 0.32, 0, 0, 0, SL1, { o: [0, 0.06, -0.52], t: PAT.runes, par: 'head' }),
  ...sym([
    B(0.20, 0.92, 0.62, 0, 0, 0, GOLD_D, { o: [-0.58, -0.04, 0.16], r: [0, -0.14, 0.08], t: PAT.runes, par: 'head' }),
  ]),
  // 7-ray rising sunburst diadem crowning the temple mask
  B(0.16, 1.54, 0.14, 0, 0, 0, SOLAR_W, { o: [0, 1.34, 0.16], t: PAT.crystal, e: 1.65, par: 'head' }),
  ...sym([
    B(0.14, 1.26, 0.13, 0, 0, 0, SUN, { o: [-0.36, 1.22, 0.14], r: [0, 0, 0.38], t: PAT.crystal, e: 1.55, par: 'head' }),
    B(0.13, 1.06, 0.12, 0, 0, 0, SUN, { o: [-0.68, 0.98, 0.10], r: [0, 0, 0.78], t: PAT.crystal, e: 1.5, par: 'head' }),
    B(0.12, 0.86, 0.12, 0, 0, 0, AMBER, { o: [-0.88, 0.64, 0.04], r: [0, 0, 1.18], t: PAT.crystal, e: 1.45, par: 'head' }),
  ]),
  // Blazing 6-node golden eclipse halo orbiting the Arbiter's crown
  ...ring(6, (_c, _s, i) => {
    const ap = i * (TAU / 6), pearl = i % 2 === 0;
    return B(pearl ? 0.24 : 0.16, pearl ? 0.24 : 0.76, pearl ? 0.24 : 0.16, 0, 6.56, 0.04, pearl ? SOLAR_W : GOLD_HI, {
      o: [1.46, pearl ? 0.06 : 0, 0],
      r: pearl ? [0.62, 0.785, 0] : [0.785, 0, 0],
      t: pearl ? PAT.crystal : PAT.runes,
      e: pearl ? 1.6 : 1.45,
      a: 'halo',
      ap,
    });
  }),

  // ---- SIX MONUMENTAL FLAMING SOLAR WINGS (18-block span: Upper 3-stage, Middle 2-stage, Lower 2-stage = 58 parts) ----
  ...sym([
    // Upper Sun-Wing Stage 1: Architectural gold-ribbed cathedral inner spar
    B(2.60, 0.34, 0.36, -1.38, 5.12, -0.78, GOLD, {
      o: [-1.24, 0.32, -0.04], r: [0, -0.12, -0.24], t: PAT.plate, a: 'wingA', n: 'uWing',
    }),
    B(2.44, 0.42, 0.24, 0, 0, 0, SL2, { o: [-1.22, 0.12, -0.18], r: [0, -0.12, -0.24], t: PAT.runes, par: 'uWing' }),
    B(1.56, 0.14, 0.44, 0, 0, 0, AMBER, { o: [-0.86, -0.44, -0.28], r: [0, -0.16, 0.56], t: PAT.plumes, e: 1.2, par: 'uWing' }),
    B(1.78, 0.14, 0.44, 0, 0, 0, SUN, { o: [-1.74, -0.18, -0.34], r: [0, -0.14, 0.42], t: PAT.plumes, e: 1.3, par: 'uWing' }),

    // Upper Sun-Wing Stage 2: Sweeping mid-wing cathedral arch & tiered molten-amber flame blades
    B(2.70, 0.28, 0.30, -2.40, 0.58, -0.26, GOLD_HI, {
      o: [-1.32, 0.20, -0.06], r: [0, -0.10, -0.14], t: PAT.plate, e: 0.45, a: 'wingA2', n: 'uMid', par: 'uWing',
    }),
    B(2.52, 0.26, 0.22, 0, 0, 0, SL1, { o: [-1.28, 0.04, -0.18], r: [0, -0.10, -0.14], t: PAT.ember, e: 0.55, par: 'uMid' }),
    B(1.94, 0.14, 0.42, 0, 0, 0, AMBER, { o: [-0.66, -0.58, -0.28], r: [0, -0.18, 0.52], t: PAT.plumes, e: 1.3, par: 'uMid' }),
    B(2.14, 0.14, 0.42, 0, 0, 0, SUN, { o: [-1.42, -0.46, -0.32], r: [0, -0.14, 0.38], t: PAT.plumes, e: 1.4, par: 'uMid' }),
    B(2.26, 0.14, 0.40, 0, 0, 0, SOLAR_W, { o: [-2.12, -0.24, -0.34], r: [0, -0.12, 0.24], t: PAT.plumes, e: 1.48, par: 'uMid' }),

    // Upper Sun-Wing Stage 3: Monumental outer pinions reaching x = +/-9.10 (18.2-block wingspan!)
    B(1.52, 0.20, 0.24, -2.56, 0.36, -0.24, GOLD_HI, {
      o: [-0.74, 0.10, 0.04], r: [0, -0.08, -0.14], t: PAT.plate, e: 0.85, a: 'wingA3', n: 'uTip', par: 'uMid',
    }),
    B(2.82, 0.16, 0.32, 0, 0, 0, SOLAR_W, { o: [-1.36, 0.24, 0.08], r: [0, -0.06, -0.14], t: PAT.plumes, e: 1.6, par: 'uTip' }),
    B(2.68, 0.14, 0.34, 0, 0, 0, SOLAR_W, { o: [-1.32, -0.06, -0.12], r: [0, -0.12, 0.02], t: PAT.plumes, e: 1.55, par: 'uTip' }),
    B(2.44, 0.14, 0.34, 0, 0, 0, SUN, { o: [-1.14, -0.42, -0.30], r: [0, -0.18, 0.18], t: PAT.plumes, e: 1.45, par: 'uTip' }),
    B(2.14, 0.13, 0.32, 0, 0, 0, AMBER, { o: [-0.96, -0.46, -0.38], r: [0, -0.24, 0.36], t: PAT.plumes, e: 1.35, par: 'uTip' }),
    B(1.80, 0.13, 0.30, 0, 0, 0, FLARE, { o: [-0.72, -0.52, -0.48], r: [0, -0.30, 0.54], t: PAT.ember, e: 1.25, par: 'uTip' }),

    // Middle Flare-Wing (ap: 1.0): Wide horizontal blazing solar-orange & gold crystal-fire plumes
    B(2.42, 0.26, 0.28, -1.34, 4.18, -0.96, GOLD_D, {
      o: [-1.18, -0.04, -0.12], r: [0, -0.18, 0.02], t: PAT.plate, e: 0.4, a: 'wingA', ap: 1.0, n: 'mWing',
    }),
    B(1.96, 0.14, 0.36, 0, 0, 0, FLARE, { o: [-0.94, -0.34, -0.26], r: [0, -0.20, 0.22], t: PAT.plumes, e: 1.28, par: 'mWing' }),
    B(2.14, 0.14, 0.36, 0, 0, 0, AMBER, { o: [-1.68, -0.24, -0.32], r: [0, -0.18, 0.14], t: PAT.crystal, e: 1.36, par: 'mWing' }),

    B(1.98, 0.20, 0.24, -2.30, -0.06, -0.38, GOLD, {
      o: [-0.98, -0.02, -0.04], r: [0, -0.14, 0.02], t: PAT.crystal, e: 0.95, a: 'wingA2', ap: 1.0, n: 'mMid', par: 'mWing',
    }),
    B(2.62, 0.14, 0.32, 0, 0, 0, SUN, { o: [-2.28, 0.06, -0.10], r: [0, -0.10, -0.04], t: PAT.crystal, e: 1.5, par: 'mMid' }),
    B(2.44, 0.14, 0.32, 0, 0, 0, AMBER, { o: [-2.06, -0.22, -0.22], r: [0, -0.14, 0.10], t: PAT.plumes, e: 1.42, par: 'mMid' }),
    B(2.14, 0.13, 0.30, 0, 0, 0, FLARE, { o: [-1.68, -0.36, -0.30], r: [0, -0.20, 0.26], t: PAT.plumes, e: 1.32, par: 'mMid' }),
    B(1.78, 0.13, 0.28, 0, 0, 0, CRIMSON, { o: [-1.24, -0.44, -0.36], r: [0, -0.26, 0.42], t: PAT.ember, e: 1.2, par: 'mMid' }),

    // Lower Mantle-Wing (ap: 2.0): Sweeping downward in deep ember-crimson & gold runed stone vanes
    B(2.14, 0.30, 0.28, -1.18, 3.08, -1.04, SL1, {
      o: [-0.92, -0.56, -0.14], r: [0, -0.20, 0.56], t: PAT.runes, a: 'wingA', ap: 2.0, n: 'lWing',
    }),
    B(1.94, 0.16, 0.34, 0, 0, 0, EMBER_D, { o: [-0.88, -0.78, -0.26], r: [0, -0.22, 0.68], t: PAT.ember, e: 1.05, par: 'lWing' }),
    B(1.88, 0.15, 0.32, 0, 0, 0, CRIMSON, { o: [-1.36, -0.94, -0.30], r: [0, -0.20, 0.78], t: PAT.plumes, e: 1.18, par: 'lWing' }),

    B(1.56, 0.24, 0.24, -1.74, -1.08, -0.34, GOLD_D, {
      o: [-0.62, -0.48, -0.08], r: [0, -0.16, 0.68], t: PAT.runes, e: 0.45, a: 'wingA2', ap: 2.0, n: 'lMid', par: 'lWing',
    }),
    B(2.18, 0.14, 0.32, 0, 0, 0, CRIMSON, { o: [-1.28, -1.02, -0.18], r: [0, -0.14, 0.72], t: PAT.ember, e: 1.28, par: 'lMid' }),
    B(1.68, 0.14, 0.30, 0, 0, 0, FLARE, { o: [-0.82, -1.04, -0.26], r: [0, -0.18, 0.96], t: PAT.plumes, e: 1.35, par: 'lMid' }),
  ]),

  // ---- Twin Detached Judgement Greatsword-Monolith Arms (armA/B -> foreA/B = 24 parts) ----
  ...sym([
    B(1.04, 1.10, 1.04, -3.06, 4.72, 0.52, SL2, { o: [0, -0.06, 0], r: [0, 0.22, 0], t: PAT.runes, a: 'armA', n: 'arm' }),
    B(1.24, 0.26, 1.22, 0, 0, 0, GOLD, { o: [0, 0.52, 0], r: [0, 0.22, 0], t: PAT.plate, par: 'arm' }),
    B(0.76, 0.86, 0.76, 0, 0, 0, SL1, { o: [0, -1.16, 0], r: [0, -0.14, 0], t: PAT.masonry, par: 'arm' }),
    B(0.62, 0.26, 0.62, 0, 0, 0, AMBER, { o: [0, -1.72, 0], r: [0, 0.785, 0], t: PAT.crystal, e: 1.35, par: 'arm' }),

    B(0.94, 1.24, 0.94, 0, -1.94, 0.08, GOLD_D, { o: [0, -0.58, 0], t: PAT.runes, a: 'foreA', n: 'fore', par: 'arm' }),
    B(0.24, 1.04, 0.72, 0, 0, 0, SL1, { o: [-0.52, -0.58, 0.04], t: PAT.plate, par: 'fore' }),
    B(1.06, 0.20, 1.06, 0, 0, 0, SUN, { o: [0, -1.14, 0], t: PAT.crystal, e: 1.3, par: 'fore' }),
    // Blazing Judgement Greatsword Monolith welded into the golden gauntlet
    B(1.16, 0.24, 0.28, 0, 0, 0, GOLD, { o: [0, -1.32, 0.56], t: PAT.plate, e: 0.45, par: 'fore' }),
    B(0.32, 0.32, 0.32, 0, 0, 0, SOLAR_W, { o: [0, -1.32, -0.52], r: [0.62, 0.785, 0], t: PAT.crystal, e: 1.4, par: 'fore' }),
    B(0.22, 0.28, 2.84, 0, 0, 0, SL0, { o: [0, -1.34, 2.06], t: PAT.runes, par: 'fore' }),
    B(0.14, 0.54, 3.16, 0, 0, 0, AMBER, { o: [0, -1.34, 2.22], t: PAT.ember, e: 1.4, par: 'fore' }),
    B(0.08, 0.34, 3.52, 0, 0, 0, SOLAR_W, { o: [0, -1.34, 2.42], t: PAT.crystal, e: 1.55, par: 'fore' }),
  ], 1.4),

  // ---- Phase 2 (1-2): Colossal Dual Gyroscopic Astrolabe Rings + 8 Sun-Lantern Beacons + Ignited Tier Runes (28 parts) ----
  ...solarAstrolabe('astroX', 4.35, 0.34, 0.18, 0.24, 'orbitX', 0.62, [GOLD, SL1], [0.95, 0.35], 0, SOLAR_W, 1.65),
  ...solarAstrolabe('astroY', 4.95, -0.46, 0.16, 0.22, 'orbitY', -0.74, [GOLD_HI, BRONZE], [1.05, 0.45], Math.PI / 4, STAR, 1.75),
  // Ignited blazing solar runes wrapping every torso monolith tier
  onTier('t1', Y1, 2.94, 0.14, 2.74, 0, 0.04, 0, SOLAR_W, { t: PAT.runes, e: 1.5, a: 'pulse', ph: [1, 2] }),
  onTier('t2', Y2, 2.38, 0.14, 2.26, 0, 0.04, 0, SOLAR_W, { t: PAT.runes, e: 1.5, a: 'pulse', ap: 0.7, ph: [1, 2] }),
  B(2.36, 0.14, 1.32, 0, 0, 0, SUN, { o: [0, 0.68, 0.14], t: PAT.runes, e: 1.55, a: 'pulse', ap: 1.4, ph: [1, 2], par: 't3' }),
  B(3.32, 0.16, 2.08, 0, 0, 0, SOLAR_W, { o: [0, 0.04, 0], t: PAT.runes, e: 1.55, a: 'pulse', ap: 2.1, ph: [1, 2], par: 't4' }),

  // ---- Phase 3 (2): Apocalyptic 16-Ray Celestial Corona Wheel & Towering White-Gold Light-Spears (23 parts) ----
  B(0.84, 0.84, 0.24, 0, 4.45, -1.88, STAR, {
    r: [0, 0, 0.785], t: PAT.crystal, e: 1.85, a: 'orbitZ', k: 0.45, ph: [2, 2], n: 'corona',
  }),
  ...ring(16, (c, s, i) => {
    const major = i % 2 === 0;
    const rad = major ? 4.45 : 3.65;
    const len = major ? 3.50 : 2.35;
    const ang = +(i * (TAU / 16) - Math.PI / 2).toFixed(4);
    return B(major ? 0.24 : 0.16, len, 0.14, 0, 0, 0, major ? STAR : SUN, {
      o: [+(c * rad).toFixed(3), +(s * rad).toFixed(3), major ? -0.10 : 0.06],
      r: [0, 0, ang],
      t: PAT.crystal,
      e: major ? 1.75 : 1.5,
      a: 'bloom',
      k: 0.4,
      ap: +(i * 0.35).toFixed(2),
      ph: [2, 2],
      par: 'corona',
    });
  }),
  // Towering white-gold light-spears erupting in a divine halo arc behind the Arbiter
  ...sym([
    B(0.20, 3.85, 0.20, -2.85, 7.35, -2.32, STAR, { r: [0.06, 0, 0.24], t: PAT.crystal, e: 1.8, a: 'shudder', ph: [2, 2] }),
    B(0.18, 3.55, 0.18, -4.75, 6.15, -2.42, SOLAR_W, { r: [0.08, 0, 0.56], t: PAT.crystal, e: 1.75, a: 'shudder', ap: 1.1, ph: [2, 2] }),
    B(0.16, 3.15, 0.16, -6.25, 4.35, -2.48, SUN, { r: [0.10, 0, 0.88], t: PAT.crystal, e: 1.65, a: 'shudder', ap: 2.2, ph: [2, 2] }),
  ], 0.8),
];
