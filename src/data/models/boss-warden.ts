import { B, PAT, type Part, dark, mixCol, ring, sym } from './shared';

// Kankāl (b_warden): The Pale Warden — towering gothic cathedral bell-robed sentinel of the shade-kind,
// bodied in weathered pale bone-stone, deep slate-iron architectural drapery, antique cathedral gold,
// and surgical clamped blue-white lumenite. Articulated torso root ('body' at y = 3.82) driving a
// 12-faceted double-tiered gothic bell-drape, iron-caged crystal clapper, V-tapered reliquary chest &
// cathedral-spire pauldrons, faceless alabaster mask beneath a deep pointed cowl (zero head glow),
// layered pagoda vestment sleeves, counter-rotating antique-gold seals, and four wrought-iron lanterns.

const ROBE_HI = 0xb4bfd4;
const ROBE1 = 0x8e9bb5;
const ROBE2 = 0x657392;
const ROBE3 = 0x424d6b;
const ROBE4 = 0x262d42;
const IRON = 0x1a1f2e;
const IRON_HI = 0x333c54;
const VOID = 0x0f131f;

const PALE = 0xe8e0cb;
const PALE2 = 0xc9c2b2;
const PALE_DK = mixCol(PALE2, ROBE3, 0.25);

const GOLD = 0xcfa43e;
const GOLD_HI = 0xe8c460;
const GOLD2 = dark(GOLD, 0.72);

// Clamped surgical lumenite accents (e <= 0.72 so wrought iron, bone-stone & gold stay razor-sharp under windup/rage bloom)
const WGLOW = 0x5ab4f6;
const WICE = mixCol(WGLOW, 0xffffff, 0.45);
const WCORE = mixCol(WGLOW, 0xffffff, 0.76);

const TAU = Math.PI * 2;
const r3 = (v: number): number => +v.toFixed(3);

export const warden: Part[] = [
  // ---- 1. Articulated Torso Root & Gothic Waist Girdle (4 parts, world root y = 3.82) ----
  B(1.16, 0.62, 0.94, 0, 3.82, 0, ROBE3, { t: PAT.plate, a: 'body', n: 'body' }),
  B(1.38, 0.20, 1.12, 0, 0, 0, IRON_HI, { o: [0, -0.34, 0], t: PAT.plate, par: 'body' }),
  B(1.36, 0.14, 1.14, 0, 0, 0, GOLD, { o: [0, -0.34, 0], r: [0, 0.7854, 0], t: PAT.runes, par: 'body' }),
  B(0.36, 0.36, 0.18, 0, 0, 0, GOLD_HI, { o: [0, -0.34, 0.60], r: [0, 0, 0.7854], t: PAT.plate, par: 'body' }),

  // ---- 2. 12-Faceted Double-Tiered Gothic Cathedral Bell-Robe (76 parts, par: 'body') ----
  // Shadowed inner bell void core (bell pivot at world y = 3.30, hovering clear at bottom y >= 0.85)
  B(1.24, 0.96, 1.12, 0, -0.52, 0, VOID, { o: [0, -0.52, 0], t: PAT.speckle, a: 'robe', n: 'bell', par: 'body' }),
  B(1.96, 1.16, 1.84, 0, 0, 0, VOID, { o: [0, -1.66, 0], r: [0, 0.7854, 0], t: PAT.speckle, par: 'bell' }),

  // Upper bell-drape course: 12 angled fluted panels flaring cleanly from waist
  ...ring(12, (c, s, i) => {
    const ang = (i / 12) * TAU;
    const rad = 0.88;
    return B(0.16, 1.32, 0.56, 0, 0, 0, i % 2 === 0 ? ROBE1 : ROBE2, {
      o: [r3(c * rad), -0.76, r3(s * rad)],
      r: [0, r3(-ang), 0.32],
      t: PAT.streaks,
      par: 'bell',
    });
  }),

  // Lower bell-skirt course: 12 wider flared panels forming a true curved cathedral bell silhouette
  ...ring(12, (c, s, i) => {
    const ang = (i / 12) * TAU;
    const rad = 1.30;
    return B(0.18, 1.34, 0.82, 0, 0, 0, i % 2 === 0 ? ROBE2 : ROBE3, {
      o: [r3(c * rad), -1.74, r3(s * rad)],
      r: [0, r3(-ang), 0.40],
      t: PAT.streaks,
      par: 'bell',
    });
  }),

  // 12 gothic flying-buttress arch ribs along the 12 seams (dark slate-iron & antique bronze-gold)
  ...ring(12, (_c, _s, i) => {
    const ang = ((i + 0.5) / 12) * TAU;
    const c = Math.cos(ang), s = Math.sin(ang);
    const rad = 1.16;
    const major = i % 3 === 0;
    return B(major ? 0.14 : 0.11, 2.34, major ? 0.15 : 0.11, 0, 0, 0, major ? IRON_HI : IRON, {
      o: [r3(c * rad), -1.24, r3(s * rad)],
      r: [0, r3(-ang), 0.36],
      t: major ? PAT.plate : PAT.masonry,
      par: 'bell',
    });
  }),

  // 6 hexagonal antique-gold & iron gothic mid-bell frieze arches
  ...ring(6, (c, s, i) => {
    const ang = (i / 6) * TAU;
    const rad = 1.18;
    return B(0.12, 0.18, 1.24, 0, 0, 0, i % 2 === 0 ? GOLD2 : IRON_HI, {
      o: [r3(c * rad), -1.24, r3(s * rad)],
      r: [0, r3(-ang), 0.34],
      t: PAT.runes,
      par: 'bell',
    });
  }),

  // 12 beveled wrought-iron & aged-gold cathedral bell-lip rim segments
  ...ring(12, (c, s, i) => {
    const ang = (i / 12) * TAU;
    const rad = 1.56;
    return B(0.18, 0.22, 0.84, 0, 0, 0, i % 2 === 0 ? ROBE4 : GOLD2, {
      o: [r3(c * rad), -2.28, r3(s * rad)],
      r: [0, r3(-ang), 0.24],
      t: i % 2 === 0 ? PAT.plate : PAT.runes,
      par: 'bell',
    });
  }),

  // 12 recessed glowing lumenite bell-mouth rune segments (clamped e = 0.48)
  ...ring(12, (c, s, i) => {
    const ang = (i / 12) * TAU;
    const rad = 1.48;
    return B(0.13, 0.09, 0.78, 0, 0, 0, i % 2 === 0 ? WGLOW : WICE, {
      o: [r3(c * rad), -2.42, r3(s * rad)],
      r: [0, r3(-ang), 0],
      e: 0.48,
      t: PAT.runes,
      par: 'bell',
    });
  }),

  // Front & back central liturgical stoles with antique-gold rune embroidery
  B(0.42, 2.20, 0.09, 0, 0, 0, ROBE_HI, { o: [0, -1.28, 1.18], r: [-0.36, 0, 0], t: PAT.streaks, par: 'bell' }),
  B(0.18, 2.08, 0.06, 0, 0, 0, GOLD, { o: [0, -1.30, 1.23], r: [-0.36, 0, 0], t: PAT.runes, par: 'bell' }),
  B(0.42, 2.20, 0.09, 0, 0, 0, ROBE_HI, { o: [0, -1.28, -1.18], r: [0.36, 0, 0], t: PAT.streaks, par: 'bell' }),
  B(0.16, 2.04, 0.06, 0, 0, 0, GOLD2, { o: [0, -1.30, -1.23], r: [0.36, 0, 0], t: PAT.runes, par: 'bell' }),

  // Phase 2 ignited diagonal lumenite rune filaments along the bell drape
  ...sym([
    B(0.08, 1.84, 0.08, 0, 0, 0, WGLOW, { o: [-0.62, -1.32, 1.06], r: [-0.34, -0.52, -0.14], e: 0.52, t: PAT.runes, ph: [1, 2], par: 'bell' }),
    B(0.08, 1.84, 0.08, 0, 0, 0, WGLOW, { o: [-0.62, -1.32, -1.06], r: [0.34, 0.52, -0.14], e: 0.52, t: PAT.runes, ph: [1, 2], par: 'bell' }),
  ]),

  // ---- 3. Ornate Wrought-Iron & Faceted Lumenite Crystal Clapper (8 parts, par: 'bell') ----
  B(0.14, 1.56, 0.14, 0, -0.82, 0, IRON, { o: [0, -0.78, 0], t: PAT.plate, a: 'clap', par: 'bell', n: 'clap' }),
  B(0.36, 0.14, 0.36, 0, 0, 0, GOLD, { o: [0, -1.44, 0], r: [0, 0.7854, 0], t: PAT.runes, par: 'clap' }),
  B(0.42, 0.12, 0.42, 0, 0, 0, IRON_HI, { o: [0, -1.58, 0], t: PAT.plate, par: 'clap' }),
  B(0.58, 0.10, 0.14, 0, 0, 0, IRON_HI, { o: [0, -1.88, 0], r: [0, 0.7854, 0], t: PAT.plate, par: 'clap' }),
  B(0.14, 0.10, 0.58, 0, 0, 0, IRON_HI, { o: [0, -1.88, 0], r: [0, 0.7854, 0], t: PAT.plate, par: 'clap' }),
  B(0.46, 0.56, 0.46, 0, 0, 0, WCORE, { o: [0, -1.88, 0], e: 0.70, t: PAT.crystal, a: 'pulse', par: 'clap' }),
  B(0.42, 0.42, 0.42, 0, 0, 0, WGLOW, { o: [0, -1.88, 0], r: [0.7854, 0.7854, 0], e: 0.62, t: PAT.crystal, a: 'pulse', par: 'clap' }),
  B(0.22, 0.32, 0.22, 0, 0, 0, WICE, { o: [0, -2.24, 0], r: [0, 0.7854, 0], e: 0.68, t: PAT.crystal, a: 'pulse', par: 'clap' }),

  // ---- 4. Articulated Chest Reliquary, V-Tapered Bone-Stone Mantle & Spire Pauldrons (35 parts, par: 'body') ----
  B(1.34, 1.04, 0.92, 0, 0, 0, ROBE2, { o: [0, 0.04, -0.04], t: PAT.streaks, a: 'breath', k: 0.65, n: 'chest', par: 'body' }),
  B(0.84, 0.82, 0.16, 0, 0, 0, VOID, { o: [0, 0.03, 0.46], t: PAT.masonry, par: 'chest' }),
  // Recessed chest lumenite reliquary sigil (world y = 3.85, aligned with cast: 3.85)
  B(0.34, 0.52, 0.12, 0, 0, 0, WCORE, { o: [0, 0.03, 0.52], e: 0.72, t: PAT.crystal, a: 'pulse', par: 'chest' }),
  B(0.34, 0.34, 0.09, 0, 0, 0, WGLOW, { o: [0, 0.03, 0.56], r: [0, 0, 0.7854], e: 0.60, t: PAT.crystal, a: 'pulse', par: 'chest' }),
  B(0.92, 0.09, 0.10, 0, 0, 0, GOLD, { o: [0, 0.03, 0.58], t: PAT.runes, par: 'chest' }),
  B(0.68, 0.14, 0.18, 0, 0, 0, GOLD_HI, { o: [0, 0.46, 0.52], r: [-0.24, 0, 0], t: PAT.plate, par: 'chest' }),
  B(0.54, 0.24, 0.18, 0, 0, 0, PALE2, { o: [0, -0.38, 0.50], r: [0.22, 0, 0], t: PAT.plate, par: 'chest' }),
  // Dorsal carved bone-stone reliquary spine & iron rib ridge
  B(0.82, 1.04, 0.22, 0, 0, 0, PALE2, { o: [0, 0.08, -0.54], t: PAT.masonry, par: 'chest' }),
  B(0.24, 1.06, 0.16, 0, 0, 0, IRON_HI, { o: [0, 0.14, -0.66], t: PAT.plate, par: 'chest' }),
  // V-tapered pale bone-stone mantle yoke & soaring gothic cathedral back-collar
  B(1.62, 0.34, 1.18, 0, 0, 0, PALE, { o: [0, 0.58, 0.04], r: [0.06, 0, 0], t: PAT.plate, par: 'chest' }),
  B(1.26, 0.24, 1.02, 0, 0, 0, ROBE3, { o: [0, 0.84, -0.04], t: PAT.plate, par: 'chest' }),
  B(1.04, 0.76, 0.20, 0, 0, 0, PALE, { o: [0, 1.24, -0.62], r: [-0.22, 0, 0], t: PAT.masonry, par: 'chest' }),
  B(0.76, 0.26, 0.16, 0, 0, 0, GOLD, { o: [0, 1.62, -0.70], r: [-0.22, 0, 0.7854], t: PAT.runes, par: 'chest' }),
  // Symmetric sculpted V-taper pectorals, reliquary collar fans & 3-tier cathedral-spire pauldrons
  ...sym([
    B(0.48, 0.86, 0.44, 0, 0, 0, PALE, { o: [-0.58, 0.08, 0.34], r: [0, -0.28, -0.14], t: PAT.plate, par: 'chest' }),
    B(0.10, 0.80, 0.12, 0, 0, 0, GOLD2, { o: [-0.42, 0.04, 0.56], r: [0, -0.14, -0.08], t: PAT.runes, par: 'chest' }),
    B(0.32, 0.76, 0.72, 0, 0, 0, ROBE3, { o: [-0.72, -0.10, -0.06], r: [0, 0.12, 0.18], t: PAT.plate, par: 'chest' }),
    B(0.76, 0.36, 1.24, 0, 0, 0, PALE, { o: [-0.94, 0.56, 0.02], r: [0, -0.12, 0.18], t: PAT.plate, par: 'chest' }),
    B(0.22, 0.86, 0.66, 0, 0, 0, PALE2, { o: [-0.68, 1.14, -0.26], r: [-0.14, 0.42, -0.24], t: PAT.plate, par: 'chest' }),
    B(0.09, 0.84, 0.14, 0, 0, 0, GOLD_HI, { o: [-0.76, 1.18, 0.06], r: [-0.14, 0.42, -0.24], t: PAT.runes, par: 'chest' }),
    // Tier 1-3 Cathedral-Spire Pauldron
    B(0.76, 0.32, 1.18, 0, 0, 0, PALE, { o: [-1.42, 0.68, 0.02], r: [0, 0, 0.30], t: PAT.plate, par: 'chest' }),
    B(0.54, 0.24, 0.94, 0, 0, 0, ROBE4, { o: [-1.36, 0.94, -0.02], r: [0, 0, 0.38], t: PAT.runes, par: 'chest' }),
    B(0.22, 0.68, 0.36, 0, 0, 0, PALE_DK, { o: [-1.52, 1.26, -0.06], r: [-0.14, 0.12, 0.28], t: PAT.plate, par: 'chest' }),
    B(0.09, 0.56, 0.12, 0, 0, 0, GOLD, { o: [-1.58, 1.38, 0.08], r: [-0.14, 0.12, 0.28], t: PAT.runes, par: 'chest' }),
    B(0.18, 0.58, 0.86, 0, 0, 0, ROBE2, { o: [-1.74, 0.36, 0.02], r: [0, 0, 0.16], t: PAT.streaks, par: 'chest' }),
  ]),

  // ---- 5. Articulated Hanging Keys, Censer-Chain & Waist Medallion (10 parts, par: 'body') ----
  B(0.40, 0.40, 0.08, 0.74, -0.46, 0.68, GOLD, { o: [0, -0.22, 0], t: PAT.plate, a: 'sway', k: 0.65, n: 'keys', par: 'body' }),
  B(0.09, 0.68, 0.07, 0, 0, 0, GOLD, { o: [-0.12, -0.76, 0], par: 'keys' }),
  B(0.18, 0.10, 0.07, 0, 0, 0, GOLD_HI, { o: [-0.20, -1.02, 0], par: 'keys' }),
  B(0.09, 0.56, 0.07, 0, 0, 0, PALE, { o: [0.02, -0.68, 0.03], par: 'keys' }),
  B(0.08, 0.44, 0.07, 0, 0, 0, IRON_HI, { o: [0.14, -0.62, -0.02], par: 'keys' }),
  B(0.10, 0.56, 0.10, -0.74, -0.46, 0.68, IRON_HI, { o: [0, -0.28, 0], t: PAT.plate, a: 'tendril', ap: 1.4, n: 'chainL', par: 'body' }),
  B(0.09, 0.50, 0.09, 0, 0, 0, GOLD2, { o: [0, -0.76, 0.02], t: PAT.plate, par: 'chainL' }),
  B(0.30, 0.16, 0.30, 0, 0, 0, IRON, { o: [0, -1.04, 0.02], t: PAT.plate, par: 'chainL' }),
  B(0.22, 0.28, 0.22, 0, 0, 0, WGLOW, { o: [0, -1.20, 0.02], r: [0, 0.7854, 0], e: 0.58, t: PAT.crystal, par: 'chainL' }),
  B(0.32, 0.36, 0.09, 0, -0.48, 0.72, PALE, { o: [0, -0.42, 0], r: [0, 0, 0.7854], t: PAT.runes, a: 'sway', k: 0.45, ap: 2.3, par: 'body' }),

  // ---- 6. Faceless Deep-Hooded Gothic Shroud (19 parts, par: 'chest', STRICTLY ZERO EMISSIVES) ----
  B(0.64, 0.98, 0.52, 0, 1.20, 0.12, PALE, { t: PAT.speckle, a: 'head', n: 'head', par: 'chest' }),
  B(0.09, 0.84, 0.10, 0, 0, 0, PALE2, { o: [0, 0.02, 0.25], t: PAT.plate, par: 'head' }),
  B(0.42, 0.28, 0.34, 0, 0, 0, PALE2, { o: [0, -0.42, 0.10], r: [0.22, 0, 0], t: PAT.speckle, par: 'head' }),
  B(0.92, 1.12, 0.46, 0, 0, 0, VOID, { o: [0, 0.04, -0.08], par: 'head' }),
  B(1.18, 1.24, 0.98, 0, 0, 0, ROBE4, { o: [0, 0.16, -0.34], t: PAT.streaks, par: 'head' }),
  B(0.76, 0.72, 0.72, 0, 0, 0, ROBE4, { o: [0, 0.86, -0.44], r: [-0.38, 0, 0], t: PAT.streaks, par: 'head' }),
  B(0.38, 0.62, 0.38, 0, 0, 0, IRON, { o: [0, 1.24, -0.72], r: [-0.72, 0, 0], t: PAT.streaks, par: 'head' }),
  B(1.02, 0.18, 0.68, 0, 0, 0, ROBE3, { o: [0, 0.64, 0.18], r: [0.20, 0, 0], t: PAT.plate, par: 'head' }),
  B(0.76, 0.08, 0.12, 0, 0, 0, GOLD, { o: [0, 0.58, 0.50], r: [0.12, 0, 0], t: PAT.runes, par: 'head' }),
  B(1.06, 0.86, 0.52, 0, 0, 0, ROBE3, { o: [0, -0.24, -0.60], r: [0.24, 0, 0], t: PAT.streaks, par: 'head' }),
  B(0.10, 0.96, 0.12, 0, 0, 0, GOLD2, { o: [0, 0.74, -0.68], r: [-0.42, 0, 0], t: PAT.runes, par: 'head' }),
  ...sym([
    B(0.18, 0.82, 0.28, 0, 0, 0, PALE2, { o: [-0.26, -0.02, 0.18], r: [0, -0.36, 0.06], t: PAT.speckle, par: 'head' }),
    B(0.18, 1.18, 0.74, 0, 0, 0, ROBE4, { o: [-0.52, 0.04, 0.08], r: [0, 0.18, 0.08], t: PAT.streaks, par: 'head' }),
    B(0.38, 0.16, 0.58, 0, 0, 0, ROBE3, { o: [-0.42, 0.56, 0.16], r: [0.16, 0.12, 0.42], t: PAT.plate, par: 'head' }),
    B(0.08, 1.06, 0.09, 0, 0, 0, GOLD, { o: [-0.46, 0.04, 0.44], r: [0, 0.18, 0.06], t: PAT.runes, par: 'head' }),
  ]),

  // ---- 7. Sweeping Handless Layered Pagoda Vestment Sleeves (22 parts, par: 'chest') ----
  ...sym([
    B(0.50, 1.26, 0.58, -1.48, 0.50, 0.02, ROBE1, { o: [0, -0.62, 0], t: PAT.streaks, a: 'armA', n: 'arm', par: 'chest' }),
    B(0.22, 1.18, 0.50, 0, 0, 0, ROBE2, { o: [-0.26, -0.60, -0.04], r: [0, 0, 0.12], t: PAT.streaks, par: 'arm' }),
    B(0.28, 0.68, 0.18, 0, 0, 0, PALE2, { o: [-0.22, -0.44, 0.24], r: [0, -0.34, 0.08], t: PAT.plate, par: 'arm' }),
    B(0.62, 0.12, 0.68, 0, 0, 0, GOLD, { o: [0, -1.10, 0], t: PAT.runes, par: 'arm' }),
    // Forearm pagoda cuff (bottom bound = -0.48 - 1.08/2 = -1.02; all children keep y0 >= -0.92)
    B(0.76, 1.08, 0.84, -0.04, -1.24, 0.02, ROBE2, { o: [0, -0.48, 0], t: PAT.streaks, a: 'foreA', par: 'arm', n: 'fore' }),
    B(0.96, 0.68, 1.02, 0, 0, 0, ROBE3, { o: [0, -0.60, -0.04], r: [0.06, 0, 0.06], t: PAT.streaks, par: 'fore' }),
    B(0.68, 0.24, 0.74, 0, 0, 0, VOID, { o: [0, -0.84, -0.02], par: 'fore' }),
    B(0.18, 0.74, 0.88, 0, 0, 0, ROBE1, { o: [-0.46, -0.64, -0.06], r: [0, 0, 0.22], t: PAT.streaks, par: 'fore' }),
    B(1.04, 0.10, 1.10, 0, 0, 0, GOLD, { o: [0, -0.74, -0.04], t: PAT.runes, par: 'fore' }),
    B(1.02, 0.10, 1.08, 0, 0, 0, WGLOW, { o: [0, -0.92, -0.04], e: 0.46, t: PAT.runes, par: 'fore' }),
    B(0.10, 0.68, 0.12, 0, 0, 0, WICE, { o: [-0.46, -0.48, 0.24], r: [0, -0.20, 0.12], e: 0.56, t: PAT.crystal, ph: [1, 2], par: 'fore' }),
  ], 1.3),

  // ---- 8. Monumental Counter-Rotating Antique-Gold & Lumenite Geometric Seals (24 parts) ----
  // Outer geometric square & inscribed antique-gold diamond halo (lower-right shatters in Phase 3)
  B(4.24, 0.18, 0.16, 0, 4.55, -1.12, WGLOW, { o: [0, 2.04, 0], e: 0.52, t: PAT.runes, a: 'seal', n: 'seal' }),
  B(4.24, 0.18, 0.16, 0, 0, 0, WGLOW, { o: [0, -2.04, 0], e: 0.52, t: PAT.runes, ph: [0, 1], par: 'seal' }),
  B(0.18, 4.24, 0.16, 0, 0, 0, WGLOW, { o: [-2.04, 0, 0], e: 0.52, t: PAT.runes, par: 'seal' }),
  B(0.18, 4.24, 0.16, 0, 0, 0, WGLOW, { o: [2.04, 0, 0], e: 0.52, t: PAT.runes, ph: [0, 1], par: 'seal' }),
  B(0.46, 0.46, 0.22, 0, 0, 0, GOLD, { o: [-2.04, 2.04, 0], r: [0, 0, 0.7854], t: PAT.plate, par: 'seal' }),
  B(0.46, 0.46, 0.22, 0, 0, 0, GOLD, { o: [2.04, 2.04, 0], r: [0, 0, 0.7854], t: PAT.plate, par: 'seal' }),
  B(0.46, 0.46, 0.22, 0, 0, 0, GOLD, { o: [-2.04, -2.04, 0], r: [0, 0, 0.7854], t: PAT.plate, par: 'seal' }),
  B(0.46, 0.46, 0.22, 0, 0, 0, GOLD, { o: [2.04, -2.04, 0], r: [0, 0, 0.7854], t: PAT.plate, ph: [0, 1], par: 'seal' }),
  B(2.88, 0.14, 0.14, 0, 0, 0, GOLD2, { o: [-1.02, 1.02, 0.04], r: [0, 0, 0.7854], t: PAT.runes, par: 'seal' }),
  B(2.88, 0.14, 0.14, 0, 0, 0, GOLD2, { o: [1.02, 1.02, 0.04], r: [0, 0, -0.7854], t: PAT.runes, ph: [0, 1], par: 'seal' }),
  B(2.88, 0.14, 0.14, 0, 0, 0, GOLD2, { o: [-1.02, -1.02, 0.04], r: [0, 0, -0.7854], t: PAT.runes, ph: [0, 1], par: 'seal' }),
  B(2.88, 0.14, 0.14, 0, 0, 0, GOLD2, { o: [1.02, -1.02, 0.04], r: [0, 0, 0.7854], t: PAT.runes, ph: [0, 1], par: 'seal' }),

  // Counter-rotating octagonal antique-gold & lumenite inner astrolabe ring (8 parts)
  ...ring(8, (_c, _s, i) => {
    const rad = 1.48;
    const apothem = rad * Math.cos(Math.PI / 8);
    const sideLen = 2 * rad * Math.sin(Math.PI / 8) + 0.10;
    const phi = (i + 0.5) * (TAU / 8);
    const ox = r3(apothem * Math.cos(phi));
    const oy = r3(apothem * Math.sin(phi));
    const lit = i % 2 === 0;
    return i === 0
      ? B(0.13, sideLen, 0.13, 0, 4.55, -0.94, WICE, {
          o: [ox, oy, 0], r: [0, 0, r3(phi)], e: 0.55, t: PAT.crystal, a: 'seal', k: -1.6, n: 'seal2',
        })
      : B(0.13, sideLen, 0.13, 0, 0, 0, lit ? WICE : GOLD, {
          o: [ox, oy, 0], r: [0, 0, r3(phi)], e: lit ? 0.55 : 0, t: lit ? PAT.crystal : PAT.runes, par: 'seal2',
        });
  }),

  // Phase 3 flaring inner spectral diamond ring (4 parts)
  B(2.44, 0.14, 0.10, 0, 4.55, -0.78, WCORE, { o: [-0.86, 0.86, 0.015], r: [0, 0, 0.7854], e: 0.58, t: PAT.crystal, a: 'orbitZ', k: 2.0, ph: [2, 2], n: 'seal3' }),
  B(2.44, 0.14, 0.10, 0, 0, 0, WCORE, { o: [0.86, 0.86, -0.015], r: [0, 0, -0.7854], e: 0.58, t: PAT.crystal, ph: [2, 2], par: 'seal3' }),
  B(2.44, 0.14, 0.10, 0, 0, 0, WCORE, { o: [-0.86, -0.86, -0.015], r: [0, 0, -0.7854], e: 0.58, t: PAT.crystal, ph: [2, 2], par: 'seal3' }),
  B(2.44, 0.14, 0.10, 0, 0, 0, WCORE, { o: [0.86, -0.86, 0.015], r: [0, 0, 0.7854], e: 0.58, t: PAT.crystal, ph: [2, 2], par: 'seal3' }),

  // ---- 9. Four Orbiting Wrought-Iron & Lumenite Cathedral Lanterns (32 parts) ----
  ...[0, 1, 2, 3].flatMap((i): Part[] => {
    const dy = i % 2 === 0 ? 0.34 : -0.34;
    const id = `lan${i}`;
    return [
      B(0.30, 0.44, 0.30, 0, 3.45, 0, WCORE, { o: [2.68, dy, 0], e: 0.65, t: PAT.crystal, a: 'halo', ap: i * 1.5708, n: id }),
      B(0.52, 0.13, 0.52, 0, 0, 0, IRON, { o: [2.68, dy + 0.27, 0], r: [0, 0.7854, 0], t: PAT.plate, par: id }),
      B(0.22, 0.24, 0.22, 0, 0, 0, GOLD, { o: [2.68, dy + 0.44, 0], r: [0, 0.7854, 0], t: PAT.plate, par: id }),
      B(0.48, 0.11, 0.48, 0, 0, 0, IRON, { o: [2.68, dy - 0.27, 0], r: [0, 0.7854, 0], t: PAT.plate, par: id }),
      B(0.07, 0.46, 0.07, 0, 0, 0, IRON_HI, { o: [2.68 + 0.18, dy, 0.18], par: id }),
      B(0.07, 0.46, 0.07, 0, 0, 0, IRON_HI, { o: [2.68 - 0.18, dy, 0.18], par: id }),
      B(0.07, 0.46, 0.07, 0, 0, 0, IRON_HI, { o: [2.68 + 0.18, dy, -0.18], par: id }),
      B(0.07, 0.46, 0.07, 0, 0, 0, IRON_HI, { o: [2.68 - 0.18, dy, -0.18], par: id }),
    ];
  }),

  // ---- 10. Phase 2 Orbiting Lumenite Crystal Shards (6 parts) ----
  ...ring(6, (c, s, i): Part => {
    const dy = i % 2 === 0 ? 0.34 : -0.26;
    const ang = (i / 6) * TAU;
    return i === 0
      ? B(0.18, 0.56, 0.18, 0, 2.30, 0, WICE, { o: [2.08, dy, 0], r: [0.28, r3(-ang), 0.22], e: 0.58, t: PAT.crystal, a: 'orbitY', k: 0.85, ph: [1, 2], n: 'shards' })
      : B(0.18, 0.56, 0.18, r3(c * 2.08), dy, r3(s * 2.08), i % 2 === 0 ? WICE : WGLOW, { r: [0.28, r3(-ang), 0.22], e: 0.58, t: PAT.crystal, a: 'bloom', ap: i * 1.05, ph: [1, 2], par: 'shards' });
  }),

  // ---- 11. Phase 3 Blazing Lumenite Fracture Lines (6 parts, parented to chest & bell) ----
  B(0.09, 0.92, 0.08, 0, 0, 0, WCORE, { o: [0.34, 0.08, 0.62], r: [0, 0, -0.44], e: 0.60, t: PAT.crystal, a: 'shudder', ph: [2, 2], par: 'chest' }),
  B(0.09, 0.82, 0.08, 0, 0, 0, WCORE, { o: [-0.42, 0.34, 0.68], r: [0, 0, 0.52], e: 0.60, t: PAT.crystal, a: 'shudder', ph: [2, 2], par: 'chest' }),
  B(0.08, 0.70, 0.08, 0, 0, 0, WCORE, { o: [1.34, 0.72, 0.58], r: [0, 0, -0.62], e: 0.60, t: PAT.crystal, a: 'shudder', ph: [2, 2], par: 'chest' }),
  B(0.10, 1.16, 0.09, 0, 0, 0, WCORE, { o: [-0.52, -1.26, 1.18], r: [-0.36, 0, 0.46], e: 0.60, t: PAT.crystal, a: 'shudder', ph: [2, 2], par: 'bell' }),
  B(0.10, 0.96, 0.09, 0, 0, 0, WCORE, { o: [0.74, -1.84, 1.34], r: [-0.36, 0, -0.56], e: 0.60, t: PAT.crystal, a: 'shudder', ph: [2, 2], par: 'bell' }),
  B(0.10, 1.12, 0.09, 0, 0, 0, WCORE, { o: [0.44, -1.52, -1.20], r: [0.36, 0, 0.48], e: 0.60, t: PAT.crystal, a: 'shudder', ph: [2, 2], par: 'bell' }),
];
