import { B, PAT, dark, mixCol, ring, sym, type Part } from './shared';

// Marīci (b_seraph): Skyrift Armored Valkyrie-Seraph — forged of deep midnight-navy cathedral steel,
// gleaming polished silver-alabaster & burnished ivory armor and feathered wings, hammered antique
// gold filigree, and surgical sapphire crystal inlays. Root 'body' at y = 3.30, facing +Z.

const NAVY_VOID = 0x101726;
const NAVY_DARK = 0x182135;
const NAVY_MID = 0x24314c;
const NAVY_LIGHT = 0x34466a;
const STEEL_BLUE = 0x566c94;

const SILVER_DARK = 0x7e8fa8;
const SILVER_MID = 0x9aa8be;
const SILVER = 0xc6d2e4;
const IVORY = 0xdce4f0;

const GOLD_DARK = dark(0xc89a38, 0.7);
const GOLD = 0xc89a38;
const GOLD_HI = 0xe2b858;

// Surgical emissive accents only (chest crystal star, visor slit, small halo/ophanim gems, thin blade edges)
const SAPPHIRE_HI = 0x7ce4ff;
const STAR_CORE = mixCol(SAPPHIRE_HI, 0xffffff, 0.65);
const ROSE_GEM = 0xd858a8;

const TAU = Math.PI * 2;
const CY = 3.3;

/** Solid dark-gold & obsidian-navy mechanical Ophanim wheel in YZ plane (spins cleanly via orbitX, Phase 2+). */
function ophanimWheelYZ(
  name: string,
  radius: number,
  cy: number,
  cz: number,
  thick: number,
  height: number,
  cols: readonly [number, number],
  gemCol: number,
): Part[] {
  const apothem = radius * Math.cos(Math.PI / 8);
  const sideLen = 2 * radius * Math.sin(Math.PI / 8) + thick * 0.42;
  const parts: Part[] = ring(8, (_c, _s, i) => {
    const phi = (i + 0.5) * (Math.PI / 4);
    const y = apothem * Math.cos(phi);
    const z = apothem * Math.sin(phi);
    const col = cols[i % 2];
    const pat = i % 2 === 0 ? PAT.plate : PAT.runes;
    return i === 0
      ? B(thick, height, sideLen, 0, cy, cz, col, {
        o: [0, y, z], r: [phi, 0, 0], t: pat, a: 'orbitX', k: 0.78, n: name, par: 'body', ph: [1, 2],
      })
      : B(thick, height, sideLen, 0, y, z, col, {
        r: [phi, 0, 0], t: pat, par: name, ph: [1, 2],
      });
  });
  for (let j = 0; j < 4; j++) {
    const phi = (j * 2 + 0.5) * (Math.PI / 4);
    const rGem = apothem + 0.12;
    parts.push(
      B(0.14, 0.20, 0.20, 0, rGem * Math.cos(phi), rGem * Math.sin(phi), gemCol, {
        r: [phi + 0.7854, 0, 0], e: 0.95, t: PAT.crystal, par: name, ph: [1, 2],
      }),
    );
  }
  return parts;
}

/** Solid dark-gold & steel mechanical Ophanim wheel in tilted XZ plane (spins cleanly via orbitY, Phase 2+). */
function ophanimWheelXZ(
  name: string,
  radius: number,
  tiltX: number,
  cy: number,
  cz: number,
  thick: number,
  height: number,
  cols: readonly [number, number],
  gemCols: readonly [number, number],
): Part[] {
  const apothem = radius * Math.cos(Math.PI / 8);
  const sideLen = 2 * radius * Math.sin(Math.PI / 8) + thick * 0.42;
  const sinT = Math.sin(tiltX), cosT = Math.cos(tiltX);
  const parts: Part[] = ring(8, (_c, _s, i) => {
    const phi = (i + 0.5) * (Math.PI / 4);
    const x = apothem * Math.cos(phi);
    const z0 = apothem * Math.sin(phi);
    const y = -z0 * sinT;
    const z = z0 * cosT;
    const col = cols[i % 2];
    const pat = i % 2 === 0 ? PAT.runes : PAT.plate;
    return i === 0
      ? B(thick, height, sideLen, 0, cy, cz, col, {
        o: [x, y, z], r: [tiltX, -phi, 0], t: pat, a: 'orbitY', k: -0.72, n: name, par: 'body', ph: [1, 2],
      })
      : B(thick, height, sideLen, x, y, z, col, {
        r: [tiltX, -phi, 0], t: pat, par: name, ph: [1, 2],
      });
  });
  for (let j = 0; j < 4; j++) {
    const phi = (j * 2 + 0.5) * (Math.PI / 4);
    const rGem = apothem + 0.12;
    const x = rGem * Math.cos(phi);
    const z0 = rGem * Math.sin(phi);
    parts.push(
      B(0.14, 0.19, 0.19, x, -z0 * sinT, z0 * cosT, gemCols[j % 2], {
        r: [tiltX, -phi, 0.7854], e: 0.90, t: PAT.crystal, par: name, ph: [1, 2],
      }),
    );
  }
  return parts;
}

/** Phase 3 spinning hexagonal antique-gold & navy war-halo focusing ring behind the shoulders (orbitZ). */
function warHaloRing(name: string, radius: number, cy: number, cz: number): Part[] {
  const apothem = radius * Math.cos(Math.PI / 6);
  const sideLen = 2 * radius * Math.sin(Math.PI / 6) + 0.08;
  return ring(6, (_c, _s, i) => {
    const phi = (i + 0.5) * (TAU / 6);
    const x = apothem * Math.cos(phi);
    const y = apothem * Math.sin(phi);
    const col = i % 2 === 0 ? GOLD : NAVY_MID;
    const pat = i % 2 === 0 ? PAT.runes : PAT.plate;
    return i === 0
      ? B(0.11, sideLen, 0.12, 0, cy, cz, col, {
        o: [x, y, 0], r: [0, 0, phi], t: pat, a: 'orbitZ', k: 0.65, n: name, par: 'body', ph: [2, 2],
      })
      : B(0.11, sideLen, 0.12, x, y, 0, col, {
        r: [0, 0, phi], t: pat, par: name, ph: [2, 2],
      });
  });
}

export const seraph: Part[] = [
  // ---- 1. Armored Valkyrie-Seraph Torso & Recessed Chest Sanctuary (21 parts) ----
  // Root broad dark-navy cathedral iron cuirass
  B(1.12, 1.02, 0.72, 0, CY, 0, NAVY_MID, { t: PAT.plate, a: 'body', n: 'body' }),
  // Fluted polished silver upper breastplate & carved sternum keel
  B(1.04, 0.44, 0.24, 0, 0, 0, SILVER, { o: [0, 0.34, 0.34], r: [-0.14, 0, 0], t: PAT.plate, par: 'body' }),
  B(0.72, 0.48, 0.20, 0, 0, 0, SILVER_MID, { o: [0, -0.26, 0.32], r: [0.12, 0, 0], t: PAT.runes, par: 'body' }),
  // Tapered dark-navy waist corset, hammered antique-gold girdle, & gothic belt clasp
  B(0.78, 0.56, 0.56, 0, 0, 0, NAVY_DARK, { o: [0, -0.68, 0], t: PAT.plate, par: 'body' }),
  B(0.88, 0.16, 0.64, 0, 0, 0, GOLD, { o: [0, -0.50, 0], t: PAT.runes, par: 'body' }),
  B(0.24, 0.26, 0.12, 0, 0, 0, GOLD_HI, { o: [0, -0.50, 0.34], r: [0, 0, 0.7854], t: PAT.plate, par: 'body' }),
  // Armored gothic gorget collar & sculpted dorsal wing-mount spine block
  B(0.88, 0.24, 0.70, 0, 0, 0, NAVY_DARK, { o: [0, 0.60, 0.02], t: PAT.plate, par: 'body' }),
  B(0.82, 1.14, 0.34, 0, 0, 0, NAVY_DARK, { o: [0, 0.08, -0.44], t: PAT.plate, par: 'body' }),
  B(0.22, 1.06, 0.18, 0, 0, 0, SILVER_DARK, { o: [0, 0.10, -0.58], t: PAT.runes, par: 'body' }),
  // Symmetric fluted pectoral ribs, dark-steel flank plates, & deep tiered shoulder pauldrons with gilded ridges
  ...sym([
    B(0.38, 0.62, 0.22, 0, 0, 0, SILVER, { o: [-0.46, 0.10, 0.28], r: [0, -0.22, -0.14], t: PAT.plate, par: 'body' }),
    B(0.26, 0.66, 0.56, 0, 0, 0, NAVY_LIGHT, { o: [-0.56, -0.12, 0.02], r: [0, 0, 0.14], t: PAT.plate, par: 'body' }),
    B(0.60, 0.30, 0.80, 0, 0, 0, SILVER, { o: [-0.76, 0.48, 0.02], r: [0, 0, -0.26], t: PAT.plate, par: 'body' }),
    B(0.46, 0.14, 0.86, 0, 0, 0, GOLD_HI, { o: [-0.82, 0.62, 0.02], r: [0, 0, -0.34], t: PAT.runes, par: 'body' }),
  ]),
  // Recessed chest sanctuary bezel cradling a single crisp sapphire-white crystal star
  B(0.54, 0.54, 0.16, 0, 0, 0, NAVY_VOID, { o: [0, 0.06, 0.36], r: [0, 0, 0.7854], t: PAT.plate, par: 'body' }),
  B(0.62, 0.62, 0.09, 0, 0, 0, GOLD, { o: [0, 0.06, 0.34], r: [0, 0, 0.7854], t: PAT.runes, par: 'body' }),
  B(0.24, 0.24, 0.22, 0, 0.06, 0.42, STAR_CORE, { r: [0, 0, 0.7854], e: 1.15, t: PAT.crystal, a: 'pulse', par: 'body' }),
  B(0.14, 0.42, 0.14, 0, 0.06, 0.44, SAPPHIRE_HI, { e: 0.85, t: PAT.crystal, a: 'pulse', ap: 0.8, par: 'body' }),

  // ---- 2. Segmented Waist Tassets & Pleated Midnight-and-Silver Cathedral Battle-Skirt (16 parts) ----
  // Articulated pleated midnight-navy & armored battle-skirt core (bottom y ≈ 0.95 >= 0.4)
  B(0.98, 0.62, 0.80, 0, -0.82, 0, NAVY_MID, { o: [0, -0.30, 0], t: PAT.streaks, a: 'robe', n: 'robe', par: 'body' }),
  B(1.26, 0.66, 1.02, 0, 0, 0, NAVY_DARK, { o: [0, -0.84, 0], t: PAT.streaks, par: 'robe' }),
  B(1.44, 0.36, 1.16, 0, 0, 0, NAVY_LIGHT, { o: [0, -1.28, 0], t: PAT.plate, par: 'robe' }),
  B(1.12, 0.14, 0.88, 0, 0, 0, NAVY_VOID, { o: [0, -1.46, 0], par: 'robe' }),
  // Front ivory liturgical tabard & rear silver-slate pleated cloak panel with carved gold rune inlays
  B(0.38, 1.56, 0.09, 0, 0, 0, IVORY, { o: [0, -0.88, 0.54], r: [-0.16, 0, 0], t: PAT.streaks, par: 'robe' }),
  B(0.14, 1.44, 0.06, 0, 0, 0, GOLD, { o: [0, -0.88, 0.58], r: [-0.16, 0, 0], t: PAT.runes, par: 'robe' }),
  B(0.52, 1.66, 0.10, 0, 0, 0, SILVER_MID, { o: [0, -0.94, -0.54], r: [0.22, 0, 0], t: PAT.streaks, par: 'robe' }),
  B(0.16, 1.52, 0.06, 0, 0, 0, GOLD_DARK, { o: [0, -0.94, -0.59], r: [0.22, 0, 0], t: PAT.runes, par: 'robe' }),
  // Symmetric overlapping armored hip tassets & sculpted silver battle-skirt pleats
  ...sym([
    B(0.38, 0.44, 0.64, 0, 0, 0, SILVER, { o: [-0.62, -0.22, 0.06], r: [0, 0.12, -0.24], t: PAT.plate, par: 'robe' }),
    B(0.34, 0.42, 0.68, 0, 0, 0, NAVY_LIGHT, { o: [-0.74, -0.58, 0.04], r: [0, 0.10, -0.28], t: PAT.plate, par: 'robe' }),
    B(0.26, 1.42, 0.24, 0, 0, 0, SILVER, { o: [-0.46, -0.84, 0.46], r: [-0.14, 0.36, -0.16], t: PAT.streaks, par: 'robe' }),
    B(0.20, 1.48, 0.34, 0, 0, 0, IVORY, { o: [-0.82, -0.92, -0.06], r: [0.04, 0.12, -0.28], t: PAT.plate, par: 'robe' }),
  ]),

  // ---- 3. Gothic Winged Valkyrie Helm & Solid Antique-Gold Astrolabe Halo (25 parts) ----
  // Armored neck column
  B(0.38, 0.34, 0.38, 0, 0, 0, NAVY_MID, { o: [0, 0.80, 0.02], t: PAT.plate, par: 'body' }),
  // Sculpted silver-and-navy medieval knight-seraph helm
  B(0.64, 0.74, 0.72, 0, 1.18, 0.04, SILVER, { o: [0, 0.10, 0], t: PAT.plate, a: 'head', n: 'head', par: 'body' }),
  // Deep dark recessed faceplate, beveled silver bevor, razor sapphire visor slit, & vertical gold crest
  B(0.50, 0.56, 0.16, 0, 0, 0, NAVY_VOID, { o: [0, 0.02, 0.32], r: [0.08, 0, 0], t: PAT.plate, par: 'head' }),
  B(0.46, 0.24, 0.24, 0, 0, 0, SILVER_MID, { o: [0, -0.22, 0.30], r: [0.16, 0, 0], t: PAT.plate, par: 'head' }),
  B(0.36, 0.05, 0.06, 0, 0, 0, SAPPHIRE_HI, { o: [0, 0.12, 0.40], r: [0.08, 0, 0], e: 0.90, t: PAT.crystal, par: 'head' }),
  B(0.08, 0.62, 0.12, 0, 0, 0, GOLD_HI, { o: [0, 0.08, 0.42], r: [0.08, 0, 0], t: PAT.plate, par: 'head' }),
  // Sculpted hammered-gold brow diadem & tall gothic cathedral crown spire
  B(0.74, 0.16, 0.56, 0, 0, 0, GOLD, { o: [0, 0.44, 0.14], r: [0.14, 0, 0], t: PAT.runes, par: 'head' }),
  B(0.12, 0.62, 0.56, 0, 0, 0, NAVY_DARK, { o: [0, 0.66, -0.06], r: [-0.22, 0, 0], t: PAT.plate, par: 'head' }),
  B(0.16, 0.92, 0.18, 0, 0, 0, IVORY, { o: [0, 0.94, 0.10], r: [-0.10, 0.7854, 0], t: PAT.plate, par: 'head' }),
  // Sweeping sculpted silver & ivory Valkyrie cheek-wings
  ...sym([
    B(0.10, 0.80, 0.24, 0, 0, 0, IVORY, { o: [-0.42, 0.44, -0.16], r: [-0.88, -0.16, 0.34], t: PAT.plumes, par: 'head' }),
    B(0.11, 0.62, 0.26, 0, 0, 0, SILVER, { o: [-0.42, 0.20, -0.02], r: [-0.62, -0.20, 0.36], t: PAT.plumes, par: 'head' }),
  ]),
  // Solid antique-gold astrolabe halo ring (8 solid hammered-gold segments + 4 small glowing sapphire gems)
  ...ring(8, (_c, _s, i) =>
    B(0.10, 0.11, 0.78, 0, 1.98, -0.06, i % 2 === 0 ? GOLD : GOLD_DARK, {
      o: [0.96, 0, 0], t: i % 2 === 0 ? PAT.runes : PAT.plate, a: 'halo', ap: i * (TAU / 8), par: 'body',
    }),
  ),
  ...ring(4, (_c, _s, j) =>
    B(0.12, 0.16, 0.16, 0, 1.98, -0.06, SAPPHIRE_HI, {
      o: [1.06, 0, 0], r: [0.7854, 0, 0], e: 0.85, t: PAT.crystal, a: 'halo', ap: (j * 2 + 0.5) * (TAU / 8), par: 'body',
    }),
  ),

  // ---- 4. FOUR Broad, Sculpted, Multi-Layered Feathered Armored Wings (62 parts, ~15.7-block span) ----
  ...sym([
    // === UPPER GREAT-WING STAGE 1 (uw1, wingA): ascending dark-steel/gold spar, covert deck, & 3 opaque feathers ===
    B(2.32, 0.28, 0.34, -0.56, 0.54, -0.44, NAVY_MID, {
      o: [-1.08, 0.40, -0.08], r: [0.06, -0.10, -0.36], t: PAT.plate, a: 'wingA', n: 'uw1', par: 'body',
    }),
    B(2.22, 0.11, 0.18, 0, 0, 0, GOLD, {
      o: [-1.08, 0.54, -0.04], r: [0.06, -0.10, -0.36], t: PAT.runes, par: 'uw1',
    }),
    B(0.54, 0.34, 0.42, 0, 0, 0, NAVY_DARK, {
      o: [-0.24, 0.20, 0.02], r: [0, -0.10, -0.46], t: PAT.plate, par: 'uw1',
    }),
    B(2.18, 0.58, 0.22, 0, 0, 0, STEEL_BLUE, {
      o: [-1.10, 0.12, -0.14], r: [0.06, -0.10, -0.34], t: PAT.plumes, par: 'uw1',
    }),
    B(0.78, 1.38, 0.15, 0, 0, 0, SILVER, {
      o: [-0.54, -0.36, -0.18], r: [0.08, -0.08, -0.22], t: PAT.plumes, par: 'uw1',
    }),
    B(0.82, 1.56, 0.15, 0, 0, 0, IVORY, {
      o: [-1.14, -0.22, -0.24], r: [0.08, -0.08, -0.18], t: PAT.plumes, par: 'uw1',
    }),
    B(0.80, 1.64, 0.15, 0, 0, 0, SILVER_MID, {
      o: [-1.76, -0.04, -0.30], r: [0.08, -0.08, -0.14], t: PAT.plumes, par: 'uw1',
    }),

    // === UPPER GREAT-WING STAGE 2 (uw2, wingA2): sweeping mid-arch spar, covert deck, & 4 cathedral secondaries ===
    B(2.42, 0.24, 0.30, -2.14, 0.80, -0.18, NAVY_MID, {
      o: [-1.18, 0.19, -0.10], r: [0.05, -0.08, -0.16], t: PAT.plate, a: 'wingA2', n: 'uw2', par: 'uw1',
    }),
    B(2.34, 0.10, 0.16, 0, 0, 0, GOLD_HI, {
      o: [-1.18, 0.31, -0.06], r: [0.05, -0.08, -0.16], t: PAT.runes, par: 'uw2',
    }),
    B(2.28, 0.56, 0.20, 0, 0, 0, STEEL_BLUE, {
      o: [-1.16, -0.06, -0.16], r: [0.05, -0.08, -0.16], t: PAT.plumes, par: 'uw2',
    }),
    B(0.68, 1.72, 0.14, 0, 0, 0, IVORY, {
      o: [-0.36, -0.68, -0.18], r: [0.08, -0.06, -0.12], t: PAT.plumes, par: 'uw2',
    }),
    B(0.70, 1.88, 0.14, 0, 0, 0, SILVER, {
      o: [-0.94, -0.66, -0.22], r: [0.08, -0.06, -0.20], t: PAT.plumes, par: 'uw2',
    }),
    B(0.68, 1.94, 0.14, 0, 0, 0, IVORY, {
      o: [-1.52, -0.58, -0.26], r: [0.08, -0.08, -0.28], t: PAT.plumes, par: 'uw2',
    }),
    B(0.64, 1.82, 0.14, 0, 0, 0, SILVER_DARK, {
      o: [-2.06, -0.44, -0.30], r: [0.08, -0.08, -0.38], t: PAT.plumes, par: 'uw2',
    }),

    // === UPPER GREAT-WING STAGE 3 (uw3, wingA3): armored wrist, gold spur, 5 fanned primaries, & tiny tip filigree ===
    B(1.02, 0.22, 0.32, -2.34, 0.38, -0.18, NAVY_DARK, {
      o: [-0.48, 0.02, -0.04], r: [0.04, -0.08, -0.04], t: PAT.plate, a: 'wingA3', n: 'uw3', par: 'uw2',
    }),
    B(0.72, 0.14, 0.18, 0, 0, 0, GOLD_HI, {
      o: [-0.40, 0.18, 0.10], r: [0.04, 0.22, -0.34], t: PAT.plate, par: 'uw3',
    }),
    B(2.28, 0.36, 0.12, 0, 0, 0, IVORY, {
      o: [-1.54, 0.32, -0.04], r: [0.04, -0.06, -0.26], t: PAT.plumes, par: 'uw3',
    }),
    B(2.46, 0.38, 0.12, 0, 0, 0, SILVER, {
      o: [-1.68, 0.06, -0.08], r: [0.04, -0.06, -0.06], t: PAT.plumes, par: 'uw3',
    }),
    B(2.24, 0.36, 0.12, 0, 0, 0, IVORY, {
      o: [-1.52, -0.24, -0.12], r: [0.04, -0.08, 0.16], t: PAT.plumes, par: 'uw3',
    }),
    B(1.96, 0.34, 0.12, 0, 0, 0, STEEL_BLUE, {
      o: [-1.26, -0.50, -0.16], r: [0.04, -0.10, 0.40], t: PAT.plumes, par: 'uw3',
    }),
    B(1.62, 0.32, 0.12, 0, 0, 0, NAVY_LIGHT, {
      o: [-0.90, -0.66, -0.20], r: [0.04, -0.12, 0.66], t: PAT.plumes, par: 'uw3',
    }),
    // Surgical sapphire crystal filigree edge strip ONLY on the outermost leading wingtip
    B(1.14, 0.07, 0.07, 0, 0, 0, SAPPHIRE_HI, {
      o: [-1.98, 0.54, 0.00], r: [0.04, -0.06, -0.26], e: 0.58, t: PAT.crystal, par: 'uw3',
    }),

    // === LOWER SWEPT BATTLE-WING STAGE 1 (lw1, wingA ap: 1.15): fanned cleanly outward & back, clear of skirt ===
    B(1.92, 0.22, 0.28, -0.52, -0.12, -0.52, NAVY_DARK, {
      o: [-0.91, -0.21, -0.20], r: [0.08, -0.22, 0.22], t: PAT.plate, a: 'wingA', ap: 1.15, n: 'lw1', par: 'body',
    }),
    B(1.84, 0.09, 0.14, 0, 0, 0, GOLD, {
      o: [-0.91, -0.11, -0.14], r: [0.08, -0.22, 0.22], t: PAT.runes, par: 'lw1',
    }),
    B(0.84, 1.24, 0.14, 0, 0, 0, NAVY_LIGHT, {
      o: [-0.62, -0.66, -0.24], r: [0.12, -0.22, 0.16], t: PAT.plumes, par: 'lw1',
    }),
    B(0.86, 1.38, 0.14, 0, 0, 0, SILVER, {
      o: [-1.30, -0.80, -0.38], r: [0.12, -0.24, 0.22], t: PAT.plumes, par: 'lw1',
    }),

    // === LOWER SWEPT BATTLE-WING STAGE 2 (lw2, wingA2 ap: 1.15): 4 swept midnight-indigo & silver battle-quills ===
    B(1.54, 0.18, 0.22, -1.80, -0.40, -0.38, NAVY_MID, {
      o: [-0.74, -0.09, -0.20], r: [0.06, -0.26, 0.12], t: PAT.plate, a: 'wingA2', ap: 1.15, n: 'lw2', par: 'lw1',
    }),
    B(2.14, 0.30, 0.11, 0, 0, 0, IVORY, {
      o: [-1.34, -0.16, -0.32], r: [0.04, -0.26, 0.10], t: PAT.plumes, par: 'lw2',
    }),
    B(1.98, 0.30, 0.11, 0, 0, 0, SILVER_MID, {
      o: [-1.20, -0.46, -0.36], r: [0.04, -0.28, 0.30], t: PAT.plumes, par: 'lw2',
    }),
    B(1.74, 0.28, 0.11, 0, 0, 0, STEEL_BLUE, {
      o: [-0.94, -0.74, -0.40], r: [0.04, -0.30, 0.52], t: PAT.plumes, par: 'lw2',
    }),
    B(1.44, 0.26, 0.11, 0, 0, 0, NAVY_LIGHT, {
      o: [-0.60, -0.94, -0.42], r: [0.04, -0.32, 0.76], t: PAT.plumes, par: 'lw2',
    }),
  ]),

  // ---- 5. Articulated Armored Arms Wielding Twin Sculpted Cathedral Halberds (armA/B -> foreA/B, 26 parts) ----
  ...sym([
    // Armored upper arm & fluted silver rerebrace plate
    B(0.34, 0.84, 0.36, -0.84, 0.32, 0.04, NAVY_MID, {
      o: [0, -0.40, 0], r: [0.06, 0, -0.10], t: PAT.plate, a: 'armA', n: 'arm', par: 'body',
    }),
    B(0.22, 0.66, 0.40, 0, 0, 0, SILVER, {
      o: [-0.14, -0.38, 0], r: [0.06, 0, -0.10], t: PAT.plate, par: 'arm',
    }),
    // Articulated silver vambrace, dark-steel gauntlet, & ornate Winged Cathedral Halberd
    B(0.32, 0.76, 0.34, -0.06, -0.82, 0.04, SILVER, {
      o: [0, -0.34, 0.06], r: [-0.22, 0, 0], t: PAT.plate, a: 'foreA', n: 'fore', par: 'arm',
    }),
    B(0.36, 0.28, 0.36, 0, 0, 0, NAVY_DARK, {
      o: [0, -0.68, 0.14], r: [-0.22, 0, 0], t: PAT.plate, par: 'fore',
    }),
    // Solid dark-steel halberd shaft, socket collar, gilded cross-guard, & weighted gold rear spike
    B(0.13, 0.13, 3.20, 0, 0, 0, NAVY_DARK, {
      o: [-0.08, -0.74, 0.62], r: [-0.18, 0, 0], t: PAT.plate, par: 'fore',
    }),
    B(0.22, 0.24, 0.38, 0, 0, 0, NAVY_MID, {
      o: [-0.08, -0.54, 1.68], r: [-0.18, 0, 0], t: PAT.plate, par: 'fore',
    }),
    B(0.54, 0.16, 0.20, 0, 0, 0, GOLD_HI, {
      o: [-0.08, -0.50, 1.88], r: [-0.18, 0, 0.7854], t: PAT.runes, par: 'fore',
    }),
    B(0.18, 0.18, 0.56, 0, 0, 0, GOLD, {
      o: [-0.08, -1.04, -1.06], r: [-0.18, 0, 0.7854], t: PAT.plate, par: 'fore',
    }),
    // Broad sculpted silver spearhead, crescent halberd axe-blade, & gothic back-fluke
    B(0.14, 0.26, 1.18, 0, 0, 0, IVORY, {
      o: [-0.08, -0.34, 2.68], r: [-0.18, 0, 0], t: PAT.plate, par: 'fore',
    }),
    B(0.10, 0.86, 0.66, 0, 0, 0, SILVER, {
      o: [-0.08, -0.86, 2.24], r: [-0.36, 0, 0], t: PAT.plate, par: 'fore',
    }),
    B(0.10, 0.42, 0.30, 0, 0, 0, NAVY_LIGHT, {
      o: [-0.08, -0.22, 2.16], r: [0.42, 0, 0], t: PAT.plate, par: 'fore',
    }),
    // Thin razor-glowing cyan cutting edge strips along spearhead & crescent axe edge
    B(0.05, 0.12, 1.12, 0, 0, 0, SAPPHIRE_HI, {
      o: [-0.08, -0.32, 2.78], r: [-0.18, 0, 0], e: 0.95, t: PAT.crystal, par: 'fore',
    }),
    B(0.05, 0.84, 0.12, 0, 0, 0, SAPPHIRE_HI, {
      o: [-0.08, -0.92, 2.54], r: [-0.36, 0, 0], e: 0.90, t: PAT.crystal, par: 'fore',
    }),
  ]),

  // ---- 6. Phase 2 (ph: [1, 2]): Solid Dark-Gold & Obsidian Mechanical Ophanim Ring Wheels (24 parts) ----
  ...ophanimWheelYZ('ophanim1', 2.40, 0.22, -0.28, 0.13, 0.16, [NAVY_DARK, GOLD], SAPPHIRE_HI),
  ...ophanimWheelXZ('ophanim2', 2.82, -0.46, 0.16, -0.14, 0.12, 0.15, [GOLD_DARK, NAVY_MID], [SAPPHIRE_HI, ROSE_GEM]),

  // ---- 7. Phase 3 (ph: [2, 2]): 8 Floating Sculpted Silver-and-Sapphire Spear-Blades + War-Halo Ring (22 parts) ----
  ...warHaloRing('warhalo', 1.44, 0.56, -0.76),
  // 8 sculpted floating spear-blades arrayed in an upper crescent war-halo behind the shoulders (bloom)
  ...Array.from({ length: 8 }, (_, i) => {
    const ang = Math.PI / 2 + ((i - 3.5) / 3.5) * 1.92;
    const c = Math.cos(ang), s = Math.sin(ang);
    const dist = i % 2 === 0 ? 2.26 : 2.52;
    const ox = dist * c, oy = dist * s;
    const rot: [number, number, number] = [0.14, 0, ang - Math.PI / 2];
    const ap = i * 0.28;
    return [
      // Solid sculpted silver-steel spear housing
      B(0.20, 1.52, 0.10, 0, 0.56, -0.84, i % 2 === 0 ? SILVER : SILVER_MID, {
        o: [ox, oy, 0], r: rot, t: PAT.plate, a: 'bloom', ap, ph: [2, 2], par: 'body',
      }),
      // Thin glowing sapphire crystal edge-core moving in rigid lockstep
      B(0.07, 1.74, 0.13, 0, 0.56, -0.84, SAPPHIRE_HI, {
        o: [ox, oy, 0], r: rot, e: 0.90, t: PAT.crystal, a: 'bloom', ap, ph: [2, 2], par: 'body',
      }),
    ];
  }).flat(),
];
