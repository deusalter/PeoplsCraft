import { B, PAT, type Part, type PartX, dark, ring, sym } from './shared';

// Nihān (b_sovereign): The Cairn Sovereign — six chamfered octagonal temple-stone monolith tiers
// levitating around an obsidian-caged column of kept golden-amber light, angled dark-basalt gothic
// flying-buttress ribs, hammered antique-gold corner pilasters, detached floating runed-basalt
// monolith arms, an orbiting temple-ring of 8 standing rune-menhirs, a dual dark-basalt & antique-gold
// mechanical astrolabe, weathered floating rubble, and escalating golden-amber flares across 3 phases.
// Strictly preserves facelessFaults() invariants: zero emissives on s4 or any par:'s4' part,
// no hand/jaw/fist part names, and all par:'fore' children strictly within fore's vertical span.

// Architectural dark-basalt & stepped temple-slate gradation (80%+ solid sculpted stone & metal)
const BASALT = 0x1e222e;
const TRIM = 0x2b3142;
const CS0 = 0x353c4c;
const CS1 = 0x485064;
const CS2 = 0x5c657a;
const CS3 = 0x70798f;
const CS4 = 0x868fa6;
const CS5 = 0x9fa8bc;

// Hammered antique gold & burnished bronze architectural metalwork (non-emissive)
const BRONZE_DK = 0x765422;
const GILT = 0xc6963c;
const GILT_HI = 0xe4b856;

// Clamped warm golden-amber sacred light (e <= 0.66 — razor-sharp silhouettes, zero white-out)
const AMBER = 0xdc8824;
const RUNE = 0xf4ae3e;
const KEPT = 0xffcf6e;
const SOLAR = 0xffe49c;
const TAU = Math.PI * 2;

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

/** Four symmetrical corner pilasters on a yawed tier. */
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

/** Four angled dark-basalt gothic flying-buttress ribs sloping along the cardinal faces of a yawed tier. */
const buttresses = (
  par: string,
  yaw: number,
  w: number,
  h: number,
  d: number,
  rx: number,
  distX: number,
  dy: number,
  distZ: number,
  c: number,
): Part[] => [
  onTier(par, yaw, w, h, d, 0, dy, distZ, c, { r: [-rx, 0, 0], t: PAT.plate }),
  onTier(par, yaw, w, h, d, 0, dy, -distZ, c, { r: [rx, 0, 0], t: PAT.plate }),
  onTier(par, yaw, d, h, w, -distX, dy, 0, c, { r: [0, 0, -rx], t: PAT.plate }),
  onTier(par, yaw, d, h, w, distX, dy, 0, c, { r: [0, 0, rx], t: PAT.plate }),
];

const Y1 = 0.18;
const Y2 = -0.32;
const Y3 = 0.42;
const Y4 = 0.0;
const Y5 = 0.58;
const Y6 = 0.25;

export const sovereign: Part[] = [
  // ---- 1. Obsidian-Caged Central Column of Kept Golden Light & Base Seal (13 parts) ----
  B(1.04, 5.05, 1.04, 0, 3.22, 0, KEPT, { t: PAT.crystal, e: 0.48 }),
  B(0.42, 5.26, 0.42, 0, 3.24, 0, SOLAR, { r: [0, 0.785, 0], t: PAT.crystal, e: 0.60, a: 'pulse' }),
  // 4 dark-obsidian vertical containment ribs framing the central column of kept light
  ...ring(4, (c, s) => B(0.14, 5.08, 0.14, 0, 3.22, 0, BASALT, {
    o: [+(c * 0.58).toFixed(3), 0, +(s * 0.58).toFixed(3)],
    r: [0, 0.785, 0],
    t: PAT.plate,
  })),
  // Stepped golden-amber inter-tier core resonance collars
  B(1.22, 0.56, 1.22, 0, 3.56, 0, SOLAR, { r: [0, 0.785, 0], t: PAT.crystal, e: 0.54, a: 'pulse' }),
  B(1.28, 0.30, 1.28, 0, 2.52, 0, KEPT, { r: [0, 0.785, 0], t: PAT.runes, e: 0.50, a: 'pulse', ap: 0.5 }),
  B(1.36, 0.30, 1.36, 0, 1.48, 0, RUNE, { r: [0, 0.785, 0], e: 0.52, a: 'pulse', ap: 1.0 }),
  // Base levitation plinth seal & nadir prism beneath s1
  B(2.26, 0.16, 2.26, 0, 0.36, 0, BASALT, { t: PAT.plate }),
  B(2.04, 0.18, 2.04, 0, 0.28, 0, KEPT, { t: PAT.runes, e: 0.50 }),
  B(1.18, 0.14, 1.18, 0, 0.14, 0, SOLAR, { r: [0, 0.785, 0], e: 0.56, a: 'pulse' }),
  B(0.52, 0.54, 0.52, 0, -0.16, 0, SOLAR, { r: [0, 0.785, 0], t: PAT.crystal, e: 0.58, a: 'pulse', ap: 1.5 }),

  // ---- 2. Tier 1 (s1): Chamfered Octagonal Foundation Plinth with Gothic Buttresses (21 parts) ----
  B(3.26, 0.88, 3.06, 0, 0.92, 0, CS1, { r: [0, Y1, 0], t: PAT.masonry, a: 'float', n: 's1' }),
  onTier('s1', Y1, 2.66, 0.82, 2.66, 0, 0, 0, CS0, { r: [0, 0.785, 0], t: PAT.masonry }),
  onTier('s1', Y1, 2.86, 0.18, 2.68, 0, 0.48, 0, CS2, { t: PAT.plate }),
  onTier('s1', Y1, 3.46, 0.22, 3.26, 0, -0.40, 0, BASALT, { t: PAT.masonry }),
  ...corners('s1', Y1, 0.36, 1.02, 1.58, 0.02, 1.48, GILT, { t: PAT.plate }),
  ...buttresses('s1', Y1, 0.30, 0.96, 0.28, 0.24, 1.72, -0.04, 1.62, BASALT),
  // Dark recessed temple alcoves framing warm golden carved runes
  onTier('s1', Y1, 1.78, 0.56, 0.10, 0, 0.02, 1.53, BASALT, { t: PAT.masonry }),
  onTier('s1', Y1, 0.10, 0.52, 1.56, -1.63, 0.02, 0, BASALT, { t: PAT.masonry }),
  onTier('s1', Y1, 0.10, 0.52, 1.56, 1.63, 0.02, 0, BASALT, { t: PAT.masonry }),
  onTier('s1', Y1, 0.14, 0.48, 0.08, 0, 0.02, 1.58, RUNE, { e: 0.50 }),
  onTier('s1', Y1, 0.52, 0.11, 0.08, 0.64, 0.12, 1.58, RUNE, { e: 0.48 }),
  onTier('s1', Y1, 0.52, 0.11, 0.08, -0.64, -0.08, 1.58, RUNE, { e: 0.48 }),
  onTier('s1', Y1, 0.62, 0.12, 0.08, 0, 0.02, -1.56, RUNE, { e: 0.48 }),
  onTier('s1', Y1, 0.08, 0.12, 0.88, -1.68, 0.04, 0, RUNE, { e: 0.48 }),
  onTier('s1', Y1, 0.08, 0.12, 0.88, 1.68, 0.04, 0, RUNE, { e: 0.48 }),

  // ---- 3. Tier 2 (s2): Carved Octagonal Lower Sanctuary Drum (20 parts) ----
  B(2.74, 0.86, 2.74, 0.10, 1.98, -0.04, CS2, { r: [0, Y2, 0], t: PAT.masonry, a: 'float', n: 's2' }),
  onTier('s2', Y2, 2.34, 0.80, 2.34, 0, 0, 0, CS1, { r: [0, 0.785, 0], t: PAT.masonry }),
  onTier('s2', Y2, 2.94, 0.16, 2.94, 0, 0.42, 0, CS3, { t: PAT.plate }),
  onTier('s2', Y2, 2.40, 0.16, 2.40, 0, -0.44, 0, BASALT, { t: PAT.masonry }),
  onTier('s2', Y2, 2.86, 0.10, 2.86, 0, 0.30, 0, GILT, { t: PAT.runes }),
  ...corners('s2', Y2, 0.32, 0.90, 1.36, 0, 1.36, GILT, { t: PAT.runes }),
  ...buttresses('s2', Y2, 0.26, 0.88, 0.24, 0.22, 1.44, -0.02, 1.44, BASALT),
  onTier('s2', Y2, 1.54, 0.50, 0.10, 0, 0.02, 1.37, BASALT, { t: PAT.masonry }),
  onTier('s2', Y2, 1.54, 0.50, 0.10, 0, 0.02, -1.37, BASALT, { t: PAT.masonry }),
  onTier('s2', Y2, 0.54, 0.11, 0.08, 0.34, 0.14, 1.42, RUNE, { e: 0.50 }),
  onTier('s2', Y2, 0.13, 0.44, 0.08, 0.34, -0.02, 1.42, RUNE, { e: 0.50 }),
  onTier('s2', Y2, 0.44, 0.11, 0.08, -0.52, -0.08, 1.42, RUNE, { e: 0.48 }),
  onTier('s2', Y2, 0.08, 0.42, 0.13, -1.42, 0.02, 0.16, RUNE, { e: 0.48 }),
  onTier('s2', Y2, 0.08, 0.42, 0.13, 1.42, 0.02, -0.16, RUNE, { e: 0.48 }),

  // ---- 4. Tier 3 (s3): Rune-Inscribed Octagonal Mid-Monolith (20 parts) ----
  B(2.38, 0.88, 2.24, -0.08, 3.02, 0.04, CS3, { r: [0, Y3, 0], t: PAT.runes, a: 'float', n: 's3' }),
  onTier('s3', Y3, 2.00, 0.82, 2.00, 0, 0, 0, CS2, { r: [0, 0.785, 0], t: PAT.masonry }),
  onTier('s3', Y3, 2.58, 0.18, 2.44, 0, 0.44, 0, CS4, { t: PAT.plate }),
  onTier('s3', Y3, 2.06, 0.14, 1.94, 0, -0.46, 0, BASALT, { t: PAT.masonry }),
  onTier('s3', Y3, 2.48, 0.10, 2.34, 0, -0.32, 0, GILT, { t: PAT.runes }),
  ...corners('s3', Y3, 0.30, 0.96, 1.19, 0.02, 1.13, GILT, { t: PAT.plate }),
  ...buttresses('s3', Y3, 0.24, 0.88, 0.22, 0.20, 1.26, 0, 1.20, BASALT),
  onTier('s3', Y3, 1.38, 0.52, 0.10, 0, 0.02, 1.12, BASALT, { t: PAT.masonry }),
  onTier('s3', Y3, 1.38, 0.52, 0.10, 0, 0.02, -1.12, BASALT, { t: PAT.masonry }),
  onTier('s3', Y3, 0.13, 0.48, 0.08, -0.46, 0, 1.17, RUNE, { e: 0.50 }),
  onTier('s3', Y3, 0.44, 0.11, 0.08, -0.46, 0.12, 1.17, RUNE, { e: 0.50 }),
  onTier('s3', Y3, 0.13, 0.44, 0.08, 0.46, 0, 1.17, RUNE, { e: 0.50 }),
  onTier('s3', Y3, 0.08, 0.13, 0.66, -1.24, 0.04, 0, RUNE, { e: 0.48 }),
  onTier('s3', Y3, 0.08, 0.13, 0.66, 1.24, 0.04, 0, RUNE, { e: 0.48 }),

  // ---- 5. Tier 4 (s4): Majestic Upper Sovereign Monolith — STRICTLY ZERO EMISSIVES (22 parts) ----
  B(2.08, 1.18, 1.96, 0.02, 4.20, 0, CS4, { r: [0, Y4, 0], t: PAT.plate, a: 'float', k: 0.5, n: 's4' }),
  onTier('s4', Y4, 1.76, 1.10, 1.76, 0, 0, 0, CS3, { r: [0, 0.785, 0], t: PAT.masonry }),
  onTier('s4', Y4, 2.38, 0.20, 2.26, 0, 0.58, 0, CS5, { t: PAT.plate }),
  onTier('s4', Y4, 2.28, 0.18, 2.16, 0, -0.56, 0, BASALT, { t: PAT.masonry }),
  // 4 heavy dark-basalt corner piers + 4 hammered antique-gold vertical corner flutes
  ...corners('s4', Y4, 0.34, 1.28, 1.04, 0, 0.98, TRIM, { t: PAT.plate }),
  ...corners('s4', Y4, 0.14, 1.16, 1.14, 0, 1.08, GILT, { t: PAT.plate }),
  // Sculpted front sanctuary facade: recessed dark alcove, stepped lintels & antique-gold temple seal
  onTier('s4', Y4, 1.44, 0.68, 0.12, 0, 0, 0.97, BASALT, { t: PAT.masonry }),
  onTier('s4', Y4, 1.62, 0.18, 0.20, 0, 0.40, 0.98, TRIM, { t: PAT.masonry }),
  onTier('s4', Y4, 1.62, 0.16, 0.20, 0, -0.40, 0.98, TRIM, { t: PAT.masonry }),
  onTier('s4', Y4, 0.22, 0.66, 0.12, 0, 0, 1.02, GILT_HI, { t: PAT.runes }),
  onTier('s4', Y4, 0.12, 0.56, 0.10, -0.48, 0, 1.01, GILT, { t: PAT.plate }),
  onTier('s4', Y4, 0.12, 0.56, 0.10, 0.48, 0, 1.01, GILT, { t: PAT.plate }),
  // Side antique-gold rune friezes & rear carved slate sanctuary tablet
  onTier('s4', Y4, 0.10, 0.22, 1.54, -1.07, 0, 0, GILT, { t: PAT.runes }),
  onTier('s4', Y4, 0.10, 0.22, 1.54, 1.07, 0, 0, GILT, { t: PAT.runes }),
  onTier('s4', Y4, 1.44, 0.84, 0.12, 0, 0, -1.00, CS2, { t: PAT.runes }),
  onTier('s4', Y4, 0.24, 0.54, 0.10, 0, 0, -1.04, GILT, { t: PAT.plate }),

  // ---- 6. Tier 5 (s5): Crown Temple-Collar Stone with Basalt-Framed Lamp-Gems (14 parts) ----
  B(1.42, 0.54, 1.46, -0.04, 5.28, 0, CS5, { r: [0, Y5, 0], t: PAT.masonry, a: 'float', n: 's5' }),
  onTier('s5', Y5, 1.24, 0.48, 1.24, 0, 0, 0, CS4, { r: [0, 0.785, 0], t: PAT.masonry }),
  onTier('s5', Y5, 1.64, 0.14, 1.68, 0, 0.26, 0, GILT, { t: PAT.plate }),
  onTier('s5', Y5, 1.18, 0.14, 1.22, 0, -0.28, 0, BASALT, { t: PAT.masonry }),
  ...corners('s5', Y5, 0.28, 0.36, 0.68, 0.02, 0.70, BASALT, { t: PAT.plate }),
  ...corners('s5', Y5, 0.18, 0.24, 0.72, 0.02, 0.74, KEPT, { t: PAT.crystal, e: 0.52 }),
  onTier('s5', Y5, 0.56, 0.11, 0.08, 0, 0, 0.76, RUNE, { e: 0.50 }),
  onTier('s5', Y5, 0.56, 0.11, 0.08, 0, 0, -0.76, RUNE, { e: 0.50 }),

  // ---- 7. Tier 6 (s6): Stepped Temple-Gable Crown & Dark-Gilt-Framed Solar Prism Flame (13 parts) ----
  B(0.96, 0.44, 0.96, 0, 5.92, 0, CS5, { r: [0, Y6, 0], t: PAT.plate, a: 'float', n: 's6' }),
  onTier('s6', Y6, 1.14, 0.14, 1.14, 0, 0.22, 0, BASALT, { t: PAT.plate }),
  onTier('s6', Y6, 1.02, 0.09, 1.02, 0, 0.31, 0, GILT_HI, { t: PAT.runes }),
  // 4 stepped angled basalt & gilt temple-gable spires cradling the apex solar prism
  onTier('s6', Y6, 0.24, 0.66, 0.14, 0, 0.58, 0.52, BASALT, { r: [-0.28, 0, 0], t: PAT.plate }),
  onTier('s6', Y6, 0.24, 0.66, 0.14, 0, 0.58, -0.52, BASALT, { r: [0.28, 0, 0], t: PAT.plate }),
  onTier('s6', Y6, 0.14, 0.66, 0.24, -0.52, 0.58, 0, GILT, { r: [0, 0, -0.28], t: PAT.plate }),
  onTier('s6', Y6, 0.14, 0.66, 0.24, 0.52, 0.58, 0, GILT, { r: [0, 0, 0.28], t: PAT.plate }),
  // Dark-gilt-framed golden-amber solar prism flame (clamped <= 0.66)
  onTier('s6', Y6, 0.72, 0.12, 0.72, 0, 0.38, 0, RUNE, { e: 0.52 }),
  B(0.84, 0.10, 0.84, 0, 0, 0, GILT, { o: [0, 0.70, 0], r: [0, 0.785, 0], t: PAT.runes, par: 's6' }),
  B(0.76, 0.10, 0.76, 0, 0, 0, SOLAR, { o: [0, 0.64, 0], r: [0, 0.785, 0], e: 0.54, par: 's6' }),
  B(0.62, 0.62, 0.62, 0, 0, 0, KEPT, { o: [0, 0.88, 0], r: [0.62, 0.79, 0], t: PAT.crystal, e: 0.56, par: 's6' }),
  B(0.44, 0.84, 0.44, 0, 0, 0, SOLAR, { o: [0, 0.98, 0], r: [-0.45, 0.25, 0.45], t: PAT.crystal, e: 0.60, par: 's6' }),
  B(0.22, 1.18, 0.22, 0, 0, 0, SOLAR, { o: [0, 1.10, 0], r: [0, 0.785, 0], t: PAT.crystal, e: 0.64, a: 'pulse', par: 's6' }),

  // ---- 8. Detached Floating Runed-Basalt Monolith Arms (sym: 2 x 20 = 40 parts) ----
  // All par:'fore' children satisfy y0 >= fore.o[1] - fore.s[1]/2 = -0.72 - 0.72 = -1.44!
  ...sym([
    // Upper floating monolith pauldron & chamfered basalt arm pillar (armA, 12 parts/side)
    B(1.22, 0.98, 1.22, -2.90, 4.72, 0, CS3, { o: [0, -0.06, 0], r: [0, 0.26, 0], t: PAT.masonry, a: 'armA', n: 'arm' }),
    B(1.38, 0.22, 1.38, 0, 0, 0, CS4, { o: [0, 0.48, 0], r: [0, 0.26, 0], t: PAT.plate, par: 'arm' }),
    B(0.66, 0.48, 1.14, 0, 0, 0, BASALT, { o: [-0.30, 0.72, 0], r: [0, 0.26, 0.22], t: PAT.plate, par: 'arm' }),
    B(1.32, 0.14, 1.32, 0, 0, 0, GILT, { o: [0, 0.34, 0], r: [0, 0.26, 0], t: PAT.runes, par: 'arm' }),
    B(0.14, 0.62, 0.76, 0, 0, 0, GILT_HI, { o: [-0.66, 0.14, 0], r: [0, 0.26, 0.10], t: PAT.plate, par: 'arm' }),
    B(0.10, 0.48, 0.54, 0, 0, 0, RUNE, { o: [-0.68, -0.08, 0], r: [0, 0.26, 0], e: 0.50, par: 'arm' }),
    // Faceted golden-crystal upper levitation joint + basalt collar
    B(0.70, 0.20, 0.70, 0, 0, 0, KEPT, { o: [0, -0.68, 0], r: [0, 0.785, 0], t: PAT.crystal, e: 0.54, par: 'arm' }),
    B(0.86, 0.10, 0.86, 0, 0, 0, BASALT, { o: [0, -0.68, 0], r: [0, 0.26, 0], t: PAT.plate, par: 'arm' }),
    // Chamfered basalt bicep pillar + 45-deg fluted dark sleeve + antique-gold band + golden elbow core
    B(0.88, 0.96, 0.88, 0, 0, 0, CS2, { o: [0, -1.24, 0], r: [0, -0.15, 0], t: PAT.masonry, par: 'arm' }),
    B(0.76, 0.84, 0.76, 0, 0, 0, BASALT, { o: [0, -1.24, 0], r: [0, 0.635, 0], t: PAT.plate, par: 'arm' }),
    B(0.96, 0.14, 0.96, 0, 0, 0, GILT, { o: [0, -1.24, 0], r: [0, -0.15, 0], t: PAT.runes, par: 'arm' }),
    B(0.64, 0.26, 0.64, 0, 0, 0, SOLAR, { o: [0, -1.86, 0], r: [0, 0.785, 0], t: PAT.crystal, e: 0.56, par: 'arm' }),

    // Armored monolith temple-gauntlet shield-vanbrace (foreA, 8 parts/side; span [-1.44, 0])
    B(1.02, 1.44, 1.02, 0, -2.06, 0, CS3, { o: [0, -0.72, 0], t: PAT.runes, a: 'foreA', par: 'arm', n: 'fore' }),
    B(1.16, 0.22, 1.16, 0, 0, 0, CS4, { o: [0, -0.14, 0], t: PAT.plate, par: 'fore' }),
    B(1.12, 0.14, 1.12, 0, 0, 0, GILT, { o: [0, -0.32, 0], t: PAT.runes, par: 'fore' }),
    B(0.24, 1.10, 0.70, 0, 0, 0, BASALT, { o: [-0.56, -0.68, 0], r: [0, 0, 0.06], t: PAT.plate, par: 'fore' }),
    B(0.62, 1.00, 0.22, 0, 0, 0, TRIM, { o: [0, -0.68, 0.54], t: PAT.masonry, par: 'fore' }),
    B(0.14, 0.88, 0.12, 0, 0, 0, GILT_HI, { o: [0, -0.68, 0.64], t: PAT.plate, par: 'fore' }),
    B(0.08, 0.68, 0.24, 0, 0, 0, RUNE, { o: [-0.67, -0.68, 0], e: 0.50, par: 'fore' }),
    B(1.10, 0.22, 1.10, 0, 0, 0, KEPT, { o: [0, -1.22, 0], r: [0, 0.785, 0], t: PAT.crystal, e: 0.54, par: 'fore' }),
  ], 1.6),

  // ---- 9. Orbiting Temple-Ring of 8 Sculpted Standing Rune-Menhirs (8 x 3 = 24 parts) ----
  ...Array.from({ length: 8 }, (_, i): Part[] => {
    const ap = i * (TAU / 8), tall = i % 2 === 0;
    return [
      B(0.38, tall ? 1.18 : 0.86, 0.38, 0, 6.32, 0, tall ? BASALT : CS3, {
        o: [2.36, tall ? 0.12 : 0, 0], t: PAT.runes, a: 'halo', ap,
      }),
      B(0.46, 0.16, 0.46, 0, 6.32, 0, tall ? GILT : RUNE, {
        o: [2.36, tall ? 0.18 : 0.04, 0], e: tall ? 0 : 0.50, t: PAT.runes, a: 'halo', ap,
      }),
      B(0.28, tall ? 0.48 : 0.36, 0.28, 0, 6.32, 0, tall ? SOLAR : KEPT, {
        o: [2.36, tall ? 0.90 : 0.56, 0], r: [0, 0.785, 0], t: PAT.crystal, e: 0.56, a: 'halo', ap,
      }),
    ];
  }).flat(),

  // ---- 10. Floating Weathered Rubble & Swallowed Lamp-Gems Beneath s1 (9 parts) ----
  B(0.54, 0.48, 0.52, -1.06, -0.08, 0.52, CS2, { r: [0.42, 0.32, 0.12], t: PAT.masonry, a: 'drift' }),
  B(0.44, 0.42, 0.46, 0.98, -0.26, -0.44, CS3, { r: [0.22, 0.62, 0.34], t: PAT.masonry, a: 'drift', ap: 1.4 }),
  B(0.38, 0.34, 0.38, 0.14, -0.56, 0.32, BASALT, { r: [0.54, 0.14, 0.42], t: PAT.plate, a: 'drift', ap: 2.8 }),
  B(0.48, 0.36, 0.42, -1.50, 0.24, -0.82, CS1, { r: [-0.28, 0.76, 0.20], t: PAT.masonry, a: 'drift', ap: 3.9 }),
  B(0.40, 0.32, 0.42, 1.44, 0.18, 0.78, CS2, { r: [0.30, -0.48, -0.26], t: PAT.plate, a: 'drift', ap: 4.9 }),
  B(0.32, 0.28, 0.34, -0.24, -0.44, -1.08, dark(CS0, 0.85), { r: [0.64, 0.24, -0.36], t: PAT.speckle, a: 'drift', ap: 5.6 }),
  B(0.24, 0.24, 0.24, -0.74, -0.32, -0.46, KEPT, { r: [0.62, 0.78, 0], t: PAT.crystal, e: 0.52, a: 'drift', ap: 0.9 }),
  B(0.22, 0.22, 0.22, 0.86, 0.04, 0.66, SOLAR, { r: [0.48, 0.65, 0.30], t: PAT.crystal, e: 0.56, a: 'drift', ap: 2.3 }),
  B(0.20, 0.20, 0.20, 0.28, -0.48, -0.56, RUNE, { r: [0.35, 0.78, 0.22], t: PAT.crystal, e: 0.50, a: 'drift', ap: 4.1 }),

  // ---- 11. Monumental Dark-Basalt & Antique-Gold Dual Mechanical Astrolabe (13 + 9 = 22 parts) ----
  B(0.40, 0.40, 0.20, 0, 3.85, -1.68, SOLAR, { r: [0, 0, 0.785], t: PAT.crystal, e: 0.54, a: 'seal', k: 0.42, n: 'astro' }),
  ...ring(8, (c, s, i) => {
    const gilt = i % 2 === 0;
    return B(0.26, 2.34, 0.20, 0, 0, 0, gilt ? GILT : BASALT, {
      o: [+(c * 3.12).toFixed(3), +(s * 3.12).toFixed(3), 0],
      r: [0, 0, +(i * (TAU / 8)).toFixed(4)],
      t: gilt ? PAT.runes : PAT.plate,
      par: 'astro',
    });
  }),
  ...ring(4, (c, s) => B(0.32, 0.32, 0.22, 0, 0, 0, KEPT, {
    o: [+(c * 3.24).toFixed(3), +(s * 3.24).toFixed(3), 0.06],
    r: [0, 0, 0.785],
    t: PAT.crystal,
    e: 0.52,
    par: 'astro',
  })),
  B(0.34, 0.34, 0.16, 0, 3.85, -1.44, GILT_HI, { r: [0, 0, 0.785], t: PAT.runes, a: 'orbitZ', k: -0.75, n: 'gyro' }),
  ...ring(4, (_c, _s, i) => {
    const a = i * (TAU / 4) + 0.7854;
    return B(0.16, 2.88, 0.16, 0, 0, 0, i % 2 === 0 ? RUNE : BRONZE_DK, {
      o: [+(Math.cos(a) * 1.68).toFixed(3), +(Math.sin(a) * 1.68).toFixed(3), 0],
      r: [0, 0, +a.toFixed(4)],
      t: PAT.runes,
      e: i % 2 === 0 ? 0.48 : 0,
      par: 'gyro',
    });
  }),
  ...ring(4, (c, s) => B(0.30, 0.30, 0.20, 0, 0, 0, SOLAR, {
    o: [+(c * 2.36).toFixed(3), +(s * 2.36).toFixed(3), 0],
    r: [0, 0, 0.785],
    t: PAT.crystal,
    e: 0.56,
    par: 'gyro',
  })),

  // ---- 12. Phase 2 (1-2): Flaring Obsidian-Gilt Obelisks & Golden Crystal Ribs (14 parts) ----
  ...sym([
    B(0.28, 1.58, 0.28, 0, 3.20, 0, SOLAR, {
      o: [-2.20, 0.86, 0.44], r: [0.14, 0.32, 0.46], t: PAT.crystal, e: 0.54, a: 'bloom', ph: [1, 2],
    }),
    B(0.26, 1.40, 0.26, 0, 3.20, 0, KEPT, {
      o: [-2.08, -0.78, 0.36], r: [-0.12, 0.28, -0.52], t: PAT.crystal, e: 0.50, a: 'bloom', ap: 1.1, ph: [1, 2],
    }),
    B(0.48, 1.66, 0.48, 0, 3.20, 0, BASALT, {
      o: [-4.14, 1.48, -0.62], r: [0.10, 0.42, 0.18], t: PAT.runes, a: 'bloom', k: 0.65, ap: 0.5, ph: [1, 2],
    }),
    B(0.56, 0.16, 0.56, 0, 3.20, 0, GILT, {
      o: [-4.22, 2.18, -0.62], r: [0.10, 0.42, 0.18], t: PAT.plate, a: 'bloom', k: 0.65, ap: 0.5, ph: [1, 2],
    }),
    B(0.34, 0.70, 0.34, 0, 3.20, 0, KEPT, {
      o: [-4.28, 2.60, -0.62], r: [0.10, 1.20, 0.18], t: PAT.crystal, e: 0.54, a: 'bloom', k: 0.65, ap: 0.5, ph: [1, 2],
    }),
    B(0.44, 1.36, 0.44, 0, 3.20, 0, CS3, {
      o: [-3.84, -1.06, -0.52], r: [-0.08, -0.34, -0.22], t: PAT.runes, a: 'bloom', k: 0.65, ap: 1.9, ph: [1, 2],
    }),
    B(0.30, 0.58, 0.30, 0, 3.20, 0, SOLAR, {
      o: [-4.00, -1.98, -0.52], r: [-0.08, 0.44, -0.22], t: PAT.crystal, e: 0.56, a: 'bloom', k: 0.65, ap: 1.9, ph: [1, 2],
    }),
  ], 1.2),

  // ---- 13. Phase 3 (2): Radiant Golden-Amber Inter-Tier Seam Rings & Counter-Rotating Solar Lances (14 parts) ----
  B(3.06, 0.11, 2.88, 0, 1.48, 0, AMBER, { r: [0, 0.785, 0], t: PAT.runes, e: 0.50, a: 'float', ph: [2, 2] }),
  B(2.62, 0.11, 2.52, 0, 2.52, 0, RUNE, { r: [0, 0.785, 0], t: PAT.runes, e: 0.54, a: 'float', ph: [2, 2] }),
  B(2.22, 0.11, 2.12, 0, 3.56, 0, KEPT, { r: [0, 0.785, 0], t: PAT.runes, e: 0.56, a: 'float', ph: [2, 2] }),
  B(1.66, 0.11, 1.66, 0, 4.92, 0, SOLAR, { r: [0, 0.785, 0], t: PAT.runes, e: 0.58, a: 'float', ph: [2, 2] }),
  B(1.16, 0.11, 1.16, 0, 5.65, 0, SOLAR, { r: [0, 0.785, 0], t: PAT.runes, e: 0.60, a: 'float', ph: [2, 2] }),

  B(0.50, 0.50, 0.50, 0, 3.60, 0, SOLAR, { r: [0.785, 0, 0], t: PAT.crystal, e: 0.58, a: 'orbitX', ph: [2, 2], n: 'lances' }),
  ...ring(6, (c, s, i) => B(0.18, 1.48, 0.18, 0, 0, 0, i % 2 === 0 ? SOLAR : KEPT, {
    o: [0, +(c * 3.30).toFixed(3), +(s * 3.30).toFixed(3)],
    r: [+(i * (TAU / 6) + 0.35).toFixed(4), 0, 0],
    t: PAT.crystal,
    e: i % 2 === 0 ? 0.60 : 0.52,
    ph: [2, 2],
    par: 'lances',
  })),

  ...sym([
    B(0.16, 1.92, 0.16, -1.74, 2.58, 0.96, SOLAR, { r: [0, 0, 0.24], t: PAT.crystal, e: 0.58, a: 'shudder', ph: [2, 2] }),
  ], 0.9),
];
