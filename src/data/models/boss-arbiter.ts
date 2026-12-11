import { B, PAT, type Part, dark, mixCol, ring, sym } from './shared';

// Sūryānt (b_arbiter): Four-Armed Sun-Forged Dragon-Emperor Titan — heavy volcanic charcoal-iron &
// temple-basalt god-king armor chased with hammered imperial bronze, burnished antique gold, and a
// deep-crimson war-mantle. Sculpted horned dragon-knight helm with mechanical Sun-Wheel Halo, four
// articulated armored arms (colossal 4.8-block obsidian Sun-Cleaver Greatsword, towering Solar Aegis
// Shield-Lance, and twin curved Solar War-Scythes), four broad bronze-and-iron cathedral wings
// (~16-block span), Phase 2 counter-rotating solid bronze astrolabe rings + molten cuirass cracks,
// and Phase 3 celestial wheel of 8 runed obsidian-and-gold Judgement Blades.

// ---- High-Contrast God-King Palette (85%+ solid sculpted armor, surgical emissives only) ----
const IRON_DEEP = 0x1b1817;
const IRON_MID = 0x2a2422;
const IRON_HI = 0x3b322e;
const OBS_BLADE = 0x151318;

const BRONZE_DK = 0x6e4b1a;
const BRONZE = 0x9e6e24;
const GOLD = 0xc89232;
const GOLD_HI = 0xe6b84c;

const CRIMSON_DK = dark(0x6e1818, 0.72);
const CRIMSON = 0x6e1818;
const CRIMSON_HI = 0x8c2220;

const EMBER_DEEP = 0xd94810;
const EMBER = 0xff9628;
const EMBER_CORE = 0xffd268;

const TAU = Math.PI * 2;
const CORE_Y = 4.48;

/** Solid dark-bronze & gold octagonal mechanical astrolabe ring with 4 subtle ember sun-beacons. */
function astrolabeRing(
  name: string,
  radius: number,
  tiltX: number,
  thick: number,
  height: number,
  anim: string,
  k: number,
  cols: readonly [number, number],
  beaconPhase: number,
  beaconCol: number,
  beaconEm: number,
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
    const col = cols[i % 2];
    const t = i % 2 === 0 ? PAT.runes : PAT.plate;
    return i === 0
      ? B(thick, height, sideLen, 0, CORE_Y, -0.10, col, {
          o: [x, y, z], r: [tiltX, -phi, 0], t, a: anim, k, ph: [1, 2], n: name,
        })
      : B(thick, height, sideLen, 0, 0, 0, col, {
          o: [x, y, z], r: [tiltX, -phi, 0], t, ph: [1, 2], par: name,
        });
  });
  const beacons = ring(4, (_c, _s, j) => {
    const phi = j * (Math.PI / 2) + beaconPhase;
    const lr = radius + 0.14;
    const x = +(lr * Math.cos(phi)).toFixed(3);
    const z0 = lr * Math.sin(phi);
    const y = +(-z0 * sinT).toFixed(3);
    const z = +(z0 * cosT).toFixed(3);
    return B(0.32, 0.32, 0.32, 0, 0, 0, beaconCol, {
      o: [x, y, z], r: [0.62, 0.785, 0], t: PAT.crystal, e: beaconEm, ph: [1, 2], par: name,
    });
  });
  return [...segs, ...beacons];
}

export const arbiter: Part[] = [
  // ---- Armored Titan Waist, Imperial Belt, War-Tassets & Hovering Sovereign Greaves (13 parts) ----
  B(1.38, 0.76, 1.04, 0, 3.65, 0, IRON_MID, { t: PAT.plate, a: 'body', n: 'body' }),
  B(1.56, 0.26, 1.20, 0, 0, 0, BRONZE, { o: [0, -0.12, 0], t: PAT.runes, par: 'body' }),
  B(0.46, 0.38, 0.20, 0, 0, 0, GOLD, { o: [0, -0.10, 0.62], r: [0, 0, 0.785], t: PAT.plate, par: 'body' }),

  // Articulated war-tassets, flowing crimson imperial tabard & hovering armored legs (minY >= 0.55)
  B(0.76, 2.24, 0.14, 0, -0.32, 0, CRIMSON, { o: [0, -1.24, 0.62], r: [-0.08, 0, 0], t: PAT.streaks, a: 'robe', n: 'tasset', par: 'body' }),
  B(0.32, 2.10, 0.08, 0, 0, 0, GOLD, { o: [0, -1.24, 0.68], r: [-0.08, 0, 0], t: PAT.runes, par: 'tasset' }),
  ...sym([
    // Flared charcoal-iron & gold hip fauld/tasset plates
    B(0.28, 1.56, 0.94, 0, 0, 0, IRON_HI, { o: [-0.90, -0.78, 0.04], r: [0, 0.08, -0.24], t: PAT.plate, par: 'tasset' }),
    // Sculpted hovering armored legs: thigh cuisse, horned bronze knee-cop, fluted greave & pointed sabaton
    B(0.56, 1.12, 0.62, 0, 0, 0, IRON_MID, { o: [-0.52, -0.58, 0.04], r: [0.16, 0, -0.10], t: PAT.plate, par: 'tasset' }),
    B(0.46, 0.44, 0.46, 0, 0, 0, BRONZE, { o: [-0.56, -1.16, 0.24], r: [0.42, 0, -0.08], t: PAT.plate, par: 'tasset' }),
    B(0.46, 1.24, 0.52, 0, 0, 0, IRON_DEEP, { o: [-0.62, -1.84, -0.12], r: [-0.26, 0, -0.06], t: PAT.plate, par: 'tasset' }),
    B(0.42, 0.28, 0.64, 0, 0, 0, GOLD, { o: [-0.64, -2.50, -0.08], r: [0.34, 0, -0.06], t: PAT.plate, par: 'tasset' }),
  ]),

  // ---- Sweeping Deep-Crimson & Gold-Trimmed Imperial Battle-Cape (6 parts, minY >= 0.9) ----
  B(2.14, 2.34, 0.14, 0, 1.56, -0.78, CRIMSON, { o: [0, -1.22, -0.14], r: [0.12, 0, 0], t: PAT.streaks, a: 'cape', n: 'cape', par: 'body' }),
  B(1.86, 2.04, 0.12, 0, 0, 0, CRIMSON_DK, { o: [0, -3.22, -0.46], r: [0.22, 0, 0], t: PAT.streaks, par: 'cape' }),
  ...sym([
    B(0.48, 3.68, 0.12, 0, 0, 0, CRIMSON_HI, { o: [-1.06, -1.96, -0.22], r: [0.16, -0.22, -0.08], t: PAT.streaks, par: 'cape' }),
    B(0.14, 3.58, 0.08, 0, 0, 0, GOLD, { o: [-1.22, -1.96, -0.16], r: [0.16, -0.22, -0.08], t: PAT.runes, par: 'cape' }),
  ]),

  // ---- Heroic V-Tapered Cuirass, Recessed Sun-Furnace Core & Dragon-Crest Pauldrons (23 parts) ----
  B(2.14, 1.52, 0.72, 0, 0.85, 0, IRON_MID, { o: [0, 0, -0.32], t: PAT.plate, a: 'breath', k: 0.65, n: 'chest', par: 'body' }),
  B(0.46, 1.44, 0.34, 0, 0, 0, IRON_HI, { o: [0, 0.04, -0.72], t: PAT.masonry, par: 'chest' }),
  // Stepped burnished-gold imperial breastplate ribs & collar gorget
  B(1.86, 0.24, 1.18, 0, 0, 0, GOLD, { o: [0, 0.68, 0.08], t: PAT.plate, par: 'chest' }),
  B(1.48, 0.22, 1.06, 0, 0, 0, BRONZE, { o: [0, -0.58, 0.08], t: PAT.plate, par: 'chest' }),
  B(1.18, 0.44, 0.96, 0, 0, 0, IRON_HI, { o: [0, 0.96, -0.06], t: PAT.plate, par: 'chest' }),
  B(1.28, 0.22, 0.34, 0, 0, 0, GOLD, { o: [0, 1.20, -0.46], r: [-0.26, 0, 0], t: PAT.runes, par: 'chest' }),
  // Recessed chest furnace cavity & pulsing molten miniature sun (aligned with cast: 4.5)
  B(0.84, 0.92, 0.22, 0, 0, 0, IRON_DEEP, { o: [0, 0.02, 0.44], t: PAT.masonry, par: 'chest' }),
  B(0.50, 0.50, 0.30, 0, 0, 0, EMBER_CORE, { o: [0, 0.02, 0.52], r: [0, 0, 0.785], t: PAT.crystal, e: 1.15, a: 'pulse', par: 'chest' }),
  B(0.66, 0.66, 0.16, 0, 0, 0, EMBER, { o: [0, 0.02, 0.48], r: [0, 0, 0.785], t: PAT.ember, e: 0.85, a: 'pulse', ap: 0.8, par: 'chest' }),
  // Sculpted V-taper pectorals, dark iron furnace bars, & massive dragon-crest shoulder pauldrons
  ...sym([
    B(0.76, 1.24, 0.88, 0, 0, 0, IRON_HI, { o: [-0.88, 0.04, 0.22], r: [0, -0.22, -0.14], t: PAT.plate, par: 'chest' }),
    B(0.72, 0.22, 0.34, 0, 0, 0, GOLD, { o: [-0.72, 0.34, 0.62], r: [0.06, -0.26, -0.28], t: PAT.runes, par: 'chest' }),
    B(0.14, 0.88, 0.14, 0, 0, 0, IRON_DEEP, { o: [-0.30, 0.02, 0.64], r: [0, -0.16, 0.10], t: PAT.plate, par: 'chest' }),
    // Massive layered dragon-crest shoulder pauldrons
    B(1.06, 0.68, 1.38, 0, 0, 0, IRON_MID, { o: [-1.58, 0.66, 0.04], r: [0, 0, -0.22], t: PAT.plate, par: 'chest' }),
    B(1.16, 0.26, 1.48, 0, 0, 0, BRONZE, { o: [-1.66, 0.98, 0.04], r: [0, 0, -0.26], t: PAT.plate, par: 'chest' }),
    B(0.24, 1.04, 0.86, 0, 0, 0, GOLD, { o: [-1.96, 1.26, -0.14], r: [-0.32, 0.12, -0.34], t: PAT.plate, par: 'chest' }),
    B(0.18, 0.64, 0.26, 0, 0, 0, OBS_BLADE, { o: [-2.18, 0.68, 0.44], r: [0.38, 0.22, -0.44], t: PAT.crystal, par: 'chest' }),
  ]),

  // ---- Horned Draconic-Emperor Knight Helm & Mechanical Sun-Wheel Halo (28 parts, top y ~ 7.65) ----
  B(0.64, 0.56, 0.62, 0, 0, 0, IRON_DEEP, { o: [0, 1.22, 0.02], t: PAT.chitin, par: 'chest' }),
  // Sculpted gothic dragon-knight greathelm ('head' pivot at world y = 6.02)
  B(0.94, 1.02, 1.04, 0, 1.52, 0.08, IRON_MID, { t: PAT.plate, a: 'head', n: 'head', par: 'chest' }),
  B(0.58, 0.36, 0.54, 0, 0, 0, IRON_DEEP, { o: [0, -0.44, 0.32], r: [0.18, 0, 0], t: PAT.plate, par: 'head' }),
  B(0.16, 0.86, 0.24, 0, 0, 0, GOLD, { o: [0, -0.04, 0.56], r: [0.06, 0, 0], t: PAT.plate, par: 'head' }),
  B(0.96, 0.18, 0.44, 0, 0, 0, IRON_HI, { o: [0, 0.26, 0.44], r: [0.20, 0, 0], t: PAT.plate, par: 'head' }),
  // Narrow blazing molten visor eye-slit recessed beneath the iron brow
  B(0.68, 0.11, 0.14, 0, 0, 0, EMBER_CORE, { o: [0, 0.08, 0.52], e: 1.1, a: 'pulse', par: 'head' }),
  // Regal burnished-gold solar diadem circlet & central gothic crown spire
  B(1.04, 0.18, 1.12, 0, 0, 0, GOLD, { o: [0, 0.46, 0.02], t: PAT.runes, par: 'head' }),
  B(0.18, 1.06, 0.16, 0, 0, 0, GOLD_HI, { o: [0, 1.06, 0.34], r: [0.12, 0, 0], t: PAT.plate, par: 'head' }),
  ...sym([
    // Angled gothic armet cheek-guards
    B(0.32, 0.72, 0.54, 0, 0, 0, IRON_HI, { o: [-0.36, -0.14, 0.36], r: [0.04, -0.44, 0.08], t: PAT.plate, par: 'head' }),
    // Flanking gothic crown spikes (solid antique gold)
    B(0.14, 0.76, 0.14, 0, 0, 0, GOLD, { o: [-0.36, 0.88, 0.24], r: [0.10, 0, 0.34], t: PAT.plate, par: 'head' }),
    // Twin sweeping upward-curved burnished-gold dragon horns (3 sculpted segments each)
    B(0.20, 0.58, 0.20, 0, 0, 0, BRONZE, { o: [-0.48, 0.44, -0.06], r: [-0.22, 0, 0.78], t: PAT.chitin, par: 'head' }),
    B(0.16, 0.66, 0.16, 0, 0, 0, GOLD, { o: [-0.82, 0.86, -0.02], r: [0.12, 0, 0.34], t: PAT.chitin, par: 'head' }),
    B(0.11, 0.62, 0.11, 0, 0, 0, GOLD_HI, { o: [-0.90, 1.38, 0.12], r: [0.28, 0, -0.08], t: PAT.plate, par: 'head' }),
  ]),
  // Solid dark-bronze & antique-gold mechanical Sun-Wheel Halo orbiting cleanly behind the crown (10 parts)
  ...ring(6, (_c, _s, i) => {
    const ap = i * (TAU / 6);
    const gilt = i % 2 === 0;
    return B(0.16, 0.18, 1.32, 0, 2.72, -0.26, gilt ? GOLD : BRONZE_DK, {
      o: [1.30, 0, 0],
      t: gilt ? PAT.runes : PAT.plate,
      a: 'halo',
      ap,
      par: 'chest',
    });
  }),
  ...ring(4, (_c, _s, i) => {
    const ap = i * (TAU / 4) + 0.3927;
    return B(0.36, 0.14, 0.20, 0, 2.72, -0.26, EMBER, {
      o: [1.46, 0, 0],
      t: PAT.runes,
      e: 0.75,
      a: 'halo',
      ap,
      par: 'chest',
    });
  }),

  // ---- UPPER RIGHT ARM (-X, armA -> foreA) + COLOSSAL 4.8-BLOCK SUN-CLEAVER GREATSWORD (12 parts) ----
  B(0.66, 1.24, 0.68, -1.74, 0.56, 0.08, IRON_MID, { o: [-0.14, -0.56, 0], r: [0, 0, -0.14], t: PAT.plate, a: 'armA', n: 'uArmR', par: 'chest' }),
  B(0.76, 0.36, 0.78, 0, 0, 0, BRONZE, { o: [-0.24, -1.14, -0.04], r: [0, 0, -0.10], t: PAT.plate, par: 'uArmR' }),
  B(0.62, 1.18, 0.66, -0.26, -1.20, 0.04, IRON_HI, { o: [0, -0.56, 0.08], t: PAT.plate, a: 'foreA', n: 'uForeR', par: 'uArmR' }),
  B(0.68, 0.44, 0.72, 0, 0, 0, BRONZE, { o: [0, -1.16, 0.16], t: PAT.runes, par: 'uForeR' }),
  // Colossal 4.8-block Obsidian-and-Gold Sun-Cleaver Greatsword (z = -0.82 .. +4.02)
  B(0.26, 0.28, 1.18, 0, 0, 0, BRONZE_DK, { o: [0, -1.22, -0.18], t: PAT.bands, par: 'uForeR' }),
  B(0.36, 0.38, 0.34, 0, 0, 0, GOLD, { o: [0, -1.22, -0.82], r: [0.785, 0, 0], t: PAT.plate, par: 'uForeR' }),
  B(0.34, 1.38, 0.34, 0, 0, 0, GOLD, { o: [0, -1.22, 0.44], t: PAT.plate, par: 'uForeR' }),
  B(0.24, 0.68, 0.44, 0, 0, 0, BRONZE, { o: [0, -1.22, 0.80], t: PAT.runes, par: 'uForeR' }),
  B(0.20, 0.44, 2.86, 0, 0, 0, IRON_HI, { o: [0, -1.22, 2.18], t: PAT.plate, par: 'uForeR' }),
  B(0.11, 0.86, 2.78, 0, 0, 0, OBS_BLADE, { o: [0, -1.22, 2.16], t: PAT.plate, par: 'uForeR' }),
  B(0.10, 0.56, 0.56, 0, 0, 0, OBS_BLADE, { o: [0, -1.22, 3.62], r: [0.785, 0, 0], t: PAT.crystal, par: 'uForeR' }),
  B(0.15, 0.15, 2.46, 0, 0, 0, EMBER, { o: [0, -1.22, 2.24], t: PAT.runes, e: 0.95, par: 'uForeR' }),

  // ---- UPPER LEFT ARM (+X, armB -> foreB) + TOWERING SOLAR AEGIS SHIELD-LANCE (13 parts) ----
  B(0.66, 1.24, 0.68, 1.74, 0.56, 0.08, IRON_MID, { o: [0.14, -0.56, 0], r: [0, 0, 0.14], t: PAT.plate, a: 'armB', n: 'uArmL', par: 'chest' }),
  B(0.76, 0.36, 0.78, 0, 0, 0, BRONZE, { o: [0.24, -1.14, -0.04], r: [0, 0, 0.10], t: PAT.plate, par: 'uArmL' }),
  B(0.62, 1.18, 0.66, 0.26, -1.20, 0.04, IRON_HI, { o: [0, -0.56, 0.08], t: PAT.plate, a: 'foreB', n: 'uForeL', par: 'uArmL' }),
  B(0.68, 0.44, 0.72, 0, 0, 0, BRONZE, { o: [0, -1.16, 0.16], t: PAT.runes, par: 'uForeL' }),
  // Towering Hexagonal Cathedral Solar Aegis Shield (height ~3.14 blocks) + Forward Spear-Lance
  B(0.24, 2.08, 1.48, 0, 0, 0, IRON_MID, { o: [0.46, -0.86, 0.30], r: [0, 0.22, 0.06], t: PAT.plate, par: 'uForeL' }),
  B(0.22, 0.80, 0.80, 0, 0, 0, IRON_HI, { o: [0.46, 0.14, 0.30], r: [0.785, 0.22, 0.06], t: PAT.plate, par: 'uForeL' }),
  B(0.22, 0.80, 0.80, 0, 0, 0, IRON_HI, { o: [0.46, -1.86, 0.30], r: [0.785, 0.22, 0.06], t: PAT.plate, par: 'uForeL' }),
  B(0.29, 2.38, 0.22, 0, 0, 0, GOLD, { o: [0.48, -0.86, 0.30], r: [0, 0.22, 0.06], t: PAT.runes, par: 'uForeL' }),
  B(0.29, 0.24, 1.54, 0, 0, 0, GOLD, { o: [0.48, -0.86, 0.30], r: [0, 0.22, 0.06], t: PAT.runes, par: 'uForeL' }),
  B(0.16, 0.56, 0.56, 0, 0, 0, EMBER_CORE, { o: [0.60, -0.86, 0.34], r: [0.785, 0.22, 0.06], t: PAT.crystal, e: 0.95, a: 'pulse', par: 'uForeL' }),
  // Forward Solar Lance-Tip projecting from the Aegis Shield
  B(0.26, 0.26, 0.92, 0, 0, 0, BRONZE, { o: [0.46, -1.08, 1.18], t: PAT.plate, par: 'uForeL' }),
  B(0.16, 0.34, 1.48, 0, 0, 0, OBS_BLADE, { o: [0.46, -1.08, 2.24], t: PAT.crystal, par: 'uForeL' }),
  B(0.18, 0.10, 1.10, 0, 0, 0, EMBER, { o: [0.46, -1.08, 2.16], t: PAT.runes, e: 0.9, par: 'uForeL' }),

  // ---- LOWER PAIR OF ARMS (sym, armA/B -> foreA/B, ap: 1.1) + TWIN CURVED SOLAR WAR-SCYTHES (20 parts) ----
  ...sym([
    B(0.54, 0.42, 0.68, 0, 0, 0, BRONZE, { o: [-1.22, -0.32, 0.24], r: [0, 0, -0.44], t: PAT.plate, par: 'chest' }),
    B(0.48, 1.08, 0.50, -1.26, -0.44, 0.26, IRON_MID, { o: [-0.34, -0.46, 0.12], r: [-0.20, 0, -0.58], t: PAT.plate, a: 'armA', ap: 1.1, n: 'lArm', par: 'chest' }),
    B(0.44, 0.98, 0.48, -0.74, -0.92, 0.24, IRON_HI, { o: [-0.20, -0.42, 0.22], r: [-0.42, 0.14, -0.32], t: PAT.plate, a: 'foreA', ap: 1.1, n: 'lFore', par: 'lArm' }),
    B(0.50, 0.34, 0.54, 0, 0, 0, BRONZE, { o: [-0.38, -0.84, 0.44], t: PAT.runes, par: 'lFore' }),
    // Curved Bronze-and-Obsidian Solar War-Scythe sweeping cleanly outward & forward
    B(0.16, 0.16, 2.16, 0, 0, 0, BRONZE_DK, { o: [-0.62, -0.92, 1.04], r: [0.06, -0.34, 0], t: PAT.bands, par: 'lFore' }),
    B(0.24, 0.30, 0.42, 0, 0, 0, GOLD, { o: [-0.96, -0.98, 1.94], r: [0.06, -0.34, 0], t: PAT.plate, par: 'lFore' }),
    B(0.96, 0.30, 0.14, 0, 0, 0, OBS_BLADE, { o: [-1.36, -1.02, 2.02], r: [0.14, 0.26, -0.08], t: PAT.plate, par: 'lFore' }),
    B(0.98, 0.12, 0.18, 0, 0, 0, BRONZE, { o: [-1.34, -0.88, 2.04], r: [0.14, 0.26, -0.08], t: PAT.plate, par: 'lFore' }),
    B(0.86, 0.22, 0.11, 0, 0, 0, OBS_BLADE, { o: [-1.88, -1.10, 1.72], r: [0.16, 1.02, -0.14], t: PAT.crystal, par: 'lFore' }),
    B(0.78, 0.08, 0.13, 0, 0, 0, EMBER, { o: [-1.38, -1.10, 1.96], r: [0.14, 0.26, -0.08], t: PAT.veins, e: 0.8, par: 'lFore' }),
  ]),

  // ---- FOUR BROAD SCULPTED BRONZE & IRON CATHEDRAL WINGS (~16.2-block span, 50 parts) ----
  ...sym([
    // Upper Great-Wing Stage 1 (uw1, wingA): thick charcoal-iron & gold spar + broad bronze feather-plates
    B(2.32, 0.34, 0.42, -0.88, 0.56, -0.62, IRON_MID, {
      o: [-1.04, 0.50, -0.14], r: [0.06, -0.16, -0.44], t: PAT.plate, a: 'wingA', n: 'uw1', par: 'chest',
    }),
    B(2.24, 0.18, 0.26, 0, 0, 0, GOLD, { o: [-1.04, 0.70, -0.10], r: [0.06, -0.16, -0.44], t: PAT.plate, par: 'uw1' }),
    B(2.18, 0.96, 0.20, 0, 0, 0, BRONZE, { o: [-1.02, 0.04, -0.24], r: [0.08, -0.16, -0.40], t: PAT.plumes, par: 'uw1' }),
    B(0.88, 1.48, 0.14, 0, 0, 0, IRON_HI, { o: [-0.66, -0.62, -0.32], r: [0.08, -0.18, -0.14], t: PAT.plumes, par: 'uw1' }),
    B(0.92, 1.64, 0.14, 0, 0, 0, BRONZE_DK, { o: [-1.48, -0.32, -0.42], r: [0.08, -0.16, -0.18], t: PAT.plumes, par: 'uw1' }),

    // Upper Great-Wing Stage 2 (uw2, wingA2): arched cathedral mid-wing & broad overlapping plume plates
    B(2.46, 0.28, 0.36, -2.04, 1.00, -0.32, IRON_MID, {
      o: [-1.18, 0.26, -0.10], r: [0.04, -0.12, -0.22], t: PAT.plate, a: 'wingA2', n: 'uw2', par: 'uw1',
    }),
    B(2.40, 0.14, 0.22, 0, 0, 0, GOLD_HI, { o: [-1.18, 0.44, -0.06], r: [0.04, -0.12, -0.22], t: PAT.plate, par: 'uw2' }),
    B(2.34, 0.88, 0.18, 0, 0, 0, BRONZE, { o: [-1.16, -0.14, -0.18], r: [0.06, -0.12, -0.20], t: PAT.plumes, par: 'uw2' }),
    B(0.94, 1.66, 0.13, 0, 0, 0, GOLD, { o: [-0.68, -0.82, -0.28], r: [0.06, -0.14, -0.06], t: PAT.plumes, par: 'uw2' }),
    B(0.96, 1.78, 0.13, 0, 0, 0, IRON_HI, { o: [-1.58, -0.66, -0.34], r: [0.06, -0.12, -0.10], t: PAT.plumes, par: 'uw2' }),
    B(1.86, 0.09, 0.12, 0, 0, 0, EMBER, { o: [-1.16, 0.06, -0.04], r: [0.04, -0.12, -0.22], t: PAT.veins, e: 0.65, par: 'uw2' }),

    // Upper Great-Wing Stage 3 (uw3, wingA3): gilded carpal wrist, obsidian spur & 4 broad cathedral pinions (~8.1 half-span)
    B(0.86, 0.42, 0.34, -2.36, 0.52, -0.24, GOLD, {
      o: [-0.36, 0.06, 0.02], t: PAT.plate, a: 'wingA3', n: 'uw3', par: 'uw2',
    }),
    B(0.72, 0.18, 0.18, 0, 0, 0, OBS_BLADE, { o: [-0.28, 0.34, 0.14], r: [0.08, 0.18, -0.48], t: PAT.crystal, par: 'uw3' }),
    B(2.78, 0.38, 0.14, 0, 0, 0, GOLD, { o: [-1.46, 0.32, 0.04], r: [0, -0.06, -0.16], t: PAT.plumes, par: 'uw3' }),
    B(2.86, 0.42, 0.14, 0, 0, 0, BRONZE, { o: [-1.52, -0.08, -0.06], r: [0, -0.10, 0.04], t: PAT.plumes, par: 'uw3' }),
    B(2.48, 0.40, 0.14, 0, 0, 0, IRON_HI, { o: [-1.28, -0.52, -0.16], r: [0, -0.14, 0.26], t: PAT.plumes, par: 'uw3' }),
    B(2.04, 0.38, 0.13, 0, 0, 0, BRONZE_DK, { o: [-0.96, -0.92, -0.24], r: [0, -0.18, 0.48], t: PAT.plumes, par: 'uw3' }),
    B(1.84, 0.08, 0.10, 0, 0, 0, EMBER, { o: [-1.24, 0.14, 0.02], r: [0, -0.08, -0.10], t: PAT.veins, e: 0.65, par: 'uw3' }),

    // Lower Swept Mantle-Wing Stage 1 (lw1, wingA ap: 1.15): broad dark-bronze & crimson-trimmed lower wing
    B(1.88, 0.26, 0.32, -0.82, -0.16, -0.74, BRONZE_DK, {
      o: [-0.84, -0.34, -0.14], r: [0.06, -0.22, 0.36], t: PAT.plate, a: 'wingA', ap: 1.15, n: 'lw1', par: 'chest',
    }),
    B(1.78, 0.80, 0.16, 0, 0, 0, IRON_MID, { o: [-0.82, -0.68, -0.22], r: [0.06, -0.22, 0.38], t: PAT.plumes, par: 'lw1' }),
    B(1.68, 0.22, 0.14, 0, 0, 0, CRIMSON_HI, { o: [-0.84, -0.50, -0.12], r: [0.06, -0.22, 0.36], t: PAT.streaks, par: 'lw1' }),
    B(0.86, 1.24, 0.12, 0, 0, 0, BRONZE, { o: [-1.06, -1.16, -0.28], r: [0.06, -0.20, 0.44], t: PAT.plumes, par: 'lw1' }),

    // Lower Swept Mantle-Wing Stage 2 (lw2, wingA2 ap: 1.15): broad outer mantle pinions
    B(1.48, 0.22, 0.24, -1.68, -0.68, -0.34, BRONZE, {
      o: [-0.66, -0.28, -0.08], r: [0.04, -0.18, 0.40], t: PAT.plate, a: 'wingA2', ap: 1.15, n: 'lw2', par: 'lw1',
    }),
    B(1.98, 0.36, 0.12, 0, 0, 0, GOLD, { o: [-1.18, -0.58, -0.16], r: [0, -0.14, 0.42], t: PAT.plumes, par: 'lw2' }),
    B(1.78, 0.36, 0.12, 0, 0, 0, mixCol(CRIMSON, IRON_MID, 0.25), { o: [-1.02, -0.94, -0.22], r: [0, -0.18, 0.62], t: PAT.plumes, par: 'lw2' }),
  ]),

  // ---- PHASE 2 (ph: [1, 2]): Solid Bronze-and-Gold Gyroscopic Astrolabe Rings + Molten Cuirass Cracks (28 parts) ----
  ...astrolabeRing('astroX', 3.92, 0.34, 0.20, 0.26, 'orbitX', 0.58, [BRONZE_DK, GOLD], 0, EMBER, 0.9),
  ...astrolabeRing('astroY', 4.62, -0.44, 0.18, 0.24, 'orbitY', -0.68, [IRON_HI, BRONZE], Math.PI / 4, EMBER_CORE, 0.95),
  // Molten cracks splitting across the charcoal-iron breastplate & dorsal spine
  ...sym([
    B(0.09, 0.98, 0.10, 0, 0, 0, EMBER, { o: [-0.76, 0.04, 0.68], r: [0, -0.22, -0.34], t: PAT.ember, e: 0.9, a: 'pulse', ph: [1, 2], par: 'chest' }),
    B(0.09, 0.84, 0.10, 0, 0, 0, EMBER_DEEP, { o: [-0.52, -0.02, -0.70], r: [0, 0.14, 0.28], t: PAT.ember, e: 0.85, a: 'pulse', ap: 0.9, ph: [1, 2], par: 'chest' }),
  ]),

  // ---- PHASE 3 (ph: [2, 2]): Celestial Wheel of 8 Runed Obsidian-and-Gold Judgement Blades (17 parts) ----
  B(0.88, 0.88, 0.22, 0, 4.58, -1.72, BRONZE, {
    r: [0, 0, 0.785], t: PAT.runes, a: 'orbitZ', k: 0.42, ph: [2, 2], n: 'jWheel',
  }),
  ...ring(8, (c, s, i) => {
    const rad = 3.16;
    const ang = +(i * (TAU / 8) - Math.PI / 2).toFixed(4);
    const ox = +(c * rad).toFixed(3);
    const oy = +(s * rad).toFixed(3);
    const ap = +(i * 0.42).toFixed(2);
    return [
      B(0.34, 2.04, 0.11, 0, 0, 0, i % 2 ? OBS_BLADE : IRON_MID, {
        o: [ox, oy, 0],
        r: [0, 0, ang],
        t: PAT.plate,
        a: 'bloom',
        k: 0.35,
        ap,
        ph: [2, 2],
        par: 'jWheel',
      }),
      B(0.13, 1.54, 0.15, 0, 0, 0, i % 2 ? EMBER : GOLD_HI, {
        o: [ox, oy, 0],
        r: [0, 0, ang],
        t: PAT.runes,
        e: i % 2 ? 0.95 : 0.75,
        a: 'bloom',
        k: 0.35,
        ap,
        ph: [2, 2],
        par: 'jWheel',
      }),
    ];
  }).flat(),
];
