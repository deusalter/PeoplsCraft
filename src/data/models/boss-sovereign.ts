import { B, PAT, type Part, type PartX, dark, mixCol, ring, sym } from './shared';

// Nihān (b_sovereign): Cairn Sovereign — six stepped dressed-stone monolith tiers levitating around a pillar
// of kept golden-white light, detached floating monolith arms, an orbiting temple-ring of standing rune-menhirs,
// a wheeling astrolabe behind the stack, and escalating solar crystal flares across three phases.

const CS0 = 0x353b4a;
const CS1 = 0x4a5162;
const CS2 = 0x5d6578;
const CS3 = 0x6e768a;
const CS4 = 0x838b9f;
const CS5 = 0x9aa1b3;
const TRIM = 0x2a2f3d;
const GILT = 0xc99c42;
const KEPT = 0xffd27a;
const RUNE = 0xffb84a;
const SOLAR = 0xffe8a6;
const WHITE = 0xffffff;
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

/** Four symmetrical corner pilasters / buttresses on a tier. */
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

const Y1 = 0.18;
const Y2 = -0.32;
const Y3 = 0.42;
const Y4 = 0.0;
const Y5 = 0.58;
const Y6 = 0.25;

export const sovereign: Part[] = [
  // ---- Central column of kept golden-white light & base radiance (7 parts) ----
  B(1.06, 5.05, 1.06, 0, 3.22, 0, KEPT, { t: PAT.crystal, e: 0.9 }),
  B(0.46, 5.28, 0.46, 0, 3.24, 0, WHITE, { e: 1, a: 'pulse' }),
  B(1.24, 0.64, 1.24, 0, 3.56, 0, SOLAR, { r: [0, 0.785, 0], t: PAT.crystal, e: 1, a: 'pulse' }),
  B(1.36, 0.30, 1.36, 0, 1.48, 0, RUNE, { r: [0, 0.785, 0], e: 0.9, a: 'pulse', ap: 0.8 }),
  B(2.12, 0.22, 2.12, 0, 0.34, 0, KEPT, { t: PAT.runes, e: 0.95 }),
  B(1.24, 0.14, 1.24, 0, 0.16, 0, WHITE, { r: [0, 0.785, 0], e: 1, a: 'pulse' }),
  B(0.54, 0.52, 0.54, 0, -0.14, 0, SOLAR, { r: [0, 0.785, 0], t: PAT.crystal, e: 1, a: 'pulse', ap: 1.5 }),

  // ---- Tier 1 (s1): massive stepped foundation plinth (13 parts) ----
  B(3.26, 0.88, 3.06, 0, 0.92, 0, CS1, { r: [0, Y1, 0], t: PAT.masonry, a: 'float', n: 's1' }),
  onTier('s1', Y1, 2.74, 0.20, 2.58, 0, 0.48, 0, CS2, { t: PAT.plate }),
  onTier('s1', Y1, 3.44, 0.22, 3.24, 0, -0.40, 0, CS0, { t: PAT.masonry }),
  ...corners('s1', Y1, 0.46, 1.00, 1.56, 0, 1.46, dark(CS1, 0.82), { t: PAT.plate }),
  onTier('s1', Y1, 0.14, 0.52, 0.08, 0, 0, 1.55, RUNE, { e: 0.85 }),
  onTier('s1', Y1, 0.54, 0.12, 0.08, 0.78, 0.12, 1.55, RUNE, { e: 0.85 }),
  onTier('s1', Y1, 0.54, 0.12, 0.08, -0.78, -0.10, 1.55, RUNE, { e: 0.85 }),
  onTier('s1', Y1, 0.62, 0.14, 0.08, 0, 0.02, -1.55, RUNE, { e: 0.85 }),
  onTier('s1', Y1, 0.08, 0.14, 0.92, -1.65, 0.04, 0, RUNE, { e: 0.85 }),
  onTier('s1', Y1, 0.08, 0.14, 0.92, 1.65, 0.04, 0, RUNE, { e: 0.85 }),

  // ---- Tier 2 (s2): carved lower drum (12 parts) ----
  B(2.74, 0.86, 2.74, 0.10, 1.98, -0.04, CS2, { r: [0, Y2, 0], t: PAT.masonry, a: 'float', n: 's2' }),
  onTier('s2', Y2, 2.94, 0.16, 2.94, 0, 0.42, 0, CS3, { t: PAT.plate }),
  onTier('s2', Y2, 2.38, 0.16, 2.38, 0, -0.44, 0, CS0, { t: PAT.masonry }),
  ...corners('s2', Y2, 0.38, 0.84, 1.34, 0, 1.34, CS1, { t: PAT.runes }),
  onTier('s2', Y2, 0.56, 0.12, 0.08, 0.34, 0.16, 1.39, RUNE, { e: 0.85 }),
  onTier('s2', Y2, 0.14, 0.46, 0.08, 0.34, -0.02, 1.39, RUNE, { e: 0.85 }),
  onTier('s2', Y2, 0.42, 0.12, 0.08, -0.56, -0.10, 1.39, RUNE, { e: 0.85 }),
  onTier('s2', Y2, 0.08, 0.44, 0.14, -1.39, 0.02, 0.16, RUNE, { e: 0.85 }),
  onTier('s2', Y2, 0.08, 0.44, 0.14, 1.39, 0.02, -0.16, RUNE, { e: 0.85 }),

  // ---- Tier 3 (s3): rune-inscribed mid-monolith (12 parts) ----
  B(2.38, 0.88, 2.24, -0.08, 3.02, 0.04, CS3, { r: [0, Y3, 0], t: PAT.runes, a: 'float', n: 's3' }),
  onTier('s3', Y3, 2.56, 0.18, 2.42, 0, 0.44, 0, CS4, { t: PAT.plate }),
  onTier('s3', Y3, 2.04, 0.14, 1.92, 0, -0.46, 0, CS1, { t: PAT.masonry }),
  ...corners('s3', Y3, 0.36, 0.94, 1.18, 0.02, 1.12, CS2, { t: PAT.plate }),
  onTier('s3', Y3, 0.14, 0.50, 0.08, -0.50, 0, 1.14, RUNE, { e: 0.85 }),
  onTier('s3', Y3, 0.46, 0.12, 0.08, -0.50, 0.12, 1.14, RUNE, { e: 0.85 }),
  onTier('s3', Y3, 0.14, 0.44, 0.08, 0.50, 0, 1.14, RUNE, { e: 0.85 }),
  onTier('s3', Y3, 0.08, 0.14, 0.68, -1.21, 0.04, 0, RUNE, { e: 0.85 }),
  onTier('s3', Y3, 0.08, 0.14, 0.68, 1.21, 0.04, 0, RUNE, { e: 0.85 }),

  // ---- Tier 4 (s4): majestic upper monolith stone — strictly non-emissive carved stone & gilt (13 parts) ----
  B(2.08, 1.18, 1.96, 0.02, 4.20, 0, CS4, { r: [0, Y4, 0], t: PAT.plate, a: 'float', k: 0.5, n: 's4' }),
  onTier('s4', Y4, 2.34, 0.20, 2.22, 0, 0.58, 0, CS5, { t: PAT.plate }),
  onTier('s4', Y4, 2.24, 0.18, 2.12, 0, -0.56, 0, CS2, { t: PAT.masonry }),
  ...corners('s4', Y4, 0.34, 1.26, 1.04, 0, 0.98, TRIM, { t: PAT.plate }),
  onTier('s4', Y4, 1.56, 0.18, 0.18, 0, 0.38, 0.98, TRIM, { t: PAT.masonry }),
  onTier('s4', Y4, 1.56, 0.16, 0.18, 0, -0.38, 0.98, TRIM, { t: PAT.masonry }),
  onTier('s4', Y4, 0.18, 0.62, 0.10, 0, 0, 0.99, GILT, { t: PAT.plate }),
  onTier('s4', Y4, 0.10, 0.20, 1.54, -1.06, 0, 0, GILT, { t: PAT.runes }),
  onTier('s4', Y4, 0.10, 0.20, 1.54, 1.06, 0, 0, GILT, { t: PAT.runes }),
  onTier('s4', Y4, 1.42, 0.82, 0.12, 0, 0, -1.00, CS3, { t: PAT.runes }),

  // ---- Tier 5 (s5): crown neck stone with corner lamp-gems (8 parts) ----
  B(1.42, 0.54, 1.46, -0.04, 5.28, 0, CS5, { r: [0, Y5, 0], t: PAT.masonry, a: 'float', n: 's5' }),
  onTier('s5', Y5, 1.62, 0.14, 1.66, 0, 0.26, 0, CS4, { t: PAT.plate }),
  onTier('s5', Y5, 1.16, 0.14, 1.20, 0, -0.28, 0, CS2, { t: PAT.masonry }),
  ...corners('s5', Y5, 0.22, 0.28, 0.68, 0.02, 0.70, KEPT, { t: PAT.crystal, e: 0.85 }),
  onTier('s5', Y5, 0.58, 0.12, 0.08, 0, 0, 0.75, RUNE, { e: 0.85 }),

  // ---- Tier 6 (s6): apex capstone & blazing faceted solar flame (7 parts) ----
  B(0.94, 0.44, 0.94, 0, 5.92, 0, CS5, { r: [0, Y6, 0], t: PAT.plate, a: 'float', n: 's6' }),
  onTier('s6', Y6, 1.10, 0.12, 1.10, 0, 0.22, 0, TRIM, { t: PAT.plate }),
  onTier('s6', Y6, 0.78, 0.12, 0.78, 0, 0.32, 0, RUNE, { e: 0.9 }),
  B(0.96, 0.10, 0.96, 0, 0, 0, SOLAR, { o: [0, 0.68, 0], r: [0, 0.785, 0], e: 0.95, par: 's6' }),
  B(0.66, 0.66, 0.66, 0, 0, 0, KEPT, { o: [0, 0.86, 0], r: [0.62, 0.79, 0], t: PAT.crystal, e: 1, par: 's6' }),
  B(0.46, 0.86, 0.46, 0, 0, 0, SOLAR, { o: [0, 0.96, 0], r: [-0.45, 0.25, 0.45], t: PAT.crystal, e: 1, par: 's6' }),
  B(0.24, 1.22, 0.24, 0, 0, 0, WHITE, { o: [0, 1.08, 0], r: [0, 0.785, 0], t: PAT.crystal, e: 1, par: 's6' }),

  // ---- Detached floating monolith arms (sym: 2 x 13 = 26 parts; all fore children strictly within fore's span) ----
  ...sym([
    B(1.22, 0.98, 1.22, -2.85, 4.72, 0, CS3, { o: [0, -0.06, 0], r: [0, 0.26, 0], t: PAT.masonry, a: 'armA', n: 'arm' }),
    B(1.36, 0.22, 1.36, 0, 0, 0, CS4, { o: [0, 0.46, 0], r: [0, 0.26, 0], t: PAT.plate, par: 'arm' }),
    B(0.62, 0.44, 1.12, 0, 0, 0, TRIM, { o: [-0.26, 0.68, 0], r: [0, 0.26, 0.18], t: PAT.plate, par: 'arm' }),
    B(0.10, 0.46, 0.56, 0, 0, 0, RUNE, { o: [-0.66, -0.02, 0], r: [0, 0.26, 0], e: 0.85, par: 'arm' }),
    B(0.76, 0.18, 0.76, 0, 0, 0, KEPT, { o: [0, -0.68, 0], r: [0, 0.785, 0], t: PAT.crystal, e: 1, par: 'arm' }),
    B(0.86, 0.96, 0.86, 0, 0, 0, CS2, { o: [0, -1.24, 0], r: [0, -0.15, 0], t: PAT.masonry, par: 'arm' }),
    B(0.64, 0.24, 0.64, 0, 0, 0, SOLAR, { o: [0, -1.86, 0], r: [0, 0.785, 0], t: PAT.crystal, e: 1, par: 'arm' }),
    B(0.98, 1.36, 0.98, 0, -2.06, 0, CS3, { o: [0, -0.68, 0], t: PAT.runes, a: 'foreA', par: 'arm', n: 'fore' }),
    B(1.12, 0.22, 1.12, 0, 0, 0, CS4, { o: [0, -0.14, 0], t: PAT.plate, par: 'fore' }),
    B(0.24, 1.06, 0.62, 0, 0, 0, CS1, { o: [-0.52, -0.66, 0], t: PAT.plate, par: 'fore' }),
    B(0.58, 0.96, 0.22, 0, 0, 0, TRIM, { o: [0, -0.66, 0.50], t: PAT.masonry, par: 'fore' }),
    B(0.08, 0.64, 0.26, 0, 0, 0, RUNE, { o: [-0.62, -0.66, 0], e: 0.85, par: 'fore' }),
    B(1.08, 0.22, 1.08, 0, 0, 0, KEPT, { o: [0, -1.16, 0], t: PAT.crystal, e: 1, par: 'fore' }),
  ], 1.6),

  // ---- Orbiting temple-ring of 8 multi-piece standing rune-menhirs (8 x 3 = 24 parts) ----
  ...Array.from({ length: 8 }, (_, i): Part[] => {
    const ap = i * (TAU / 8), tall = i % 2 === 0;
    return [
      B(0.36, tall ? 1.16 : 0.84, 0.36, 0, 6.30, 0, tall ? CS3 : CS4, {
        o: [2.32, tall ? 0.12 : 0, 0], t: PAT.runes, a: 'halo', ap,
      }),
      B(0.44, 0.16, 0.44, 0, 6.30, 0, RUNE, {
        o: [2.32, tall ? 0.18 : 0.04, 0], e: 0.95, a: 'halo', ap,
      }),
      B(0.28, tall ? 0.46 : 0.34, 0.28, 0, 6.30, 0, tall ? SOLAR : KEPT, {
        o: [2.32, tall ? 0.88 : 0.54, 0], r: [0, 0.785, 0], t: PAT.crystal, e: 1, a: 'halo', ap,
      }),
    ];
  }).flat(),

  // ---- Floating weathered rubble & swallowed housing lamp-gems beneath s1 (9 parts) ----
  B(0.52, 0.48, 0.50, -1.05, -0.08, 0.52, CS2, { r: [0.42, 0.32, 0.12], t: PAT.masonry, a: 'drift' }),
  B(0.44, 0.42, 0.44, 0.96, -0.26, -0.44, CS3, { r: [0.22, 0.62, 0.34], t: PAT.masonry, a: 'drift', ap: 1.4 }),
  B(0.36, 0.34, 0.36, 0.14, -0.56, 0.32, CS1, { r: [0.54, 0.14, 0.42], t: PAT.speckle, a: 'drift', ap: 2.8 }),
  B(0.46, 0.36, 0.40, -1.48, 0.24, -0.82, CS1, { r: [-0.28, 0.76, 0.20], t: PAT.masonry, a: 'drift', ap: 3.9 }),
  B(0.38, 0.32, 0.42, 1.42, 0.18, 0.78, CS2, { r: [0.30, -0.48, -0.26], t: PAT.plate, a: 'drift', ap: 4.9 }),
  B(0.30, 0.28, 0.32, -0.24, -0.44, -1.08, CS0, { r: [0.64, 0.24, -0.36], t: PAT.speckle, a: 'drift', ap: 5.6 }),
  B(0.24, 0.24, 0.24, -0.74, -0.32, -0.46, KEPT, { r: [0.62, 0.78, 0], t: PAT.crystal, e: 0.95, a: 'drift', ap: 0.9 }),
  B(0.22, 0.22, 0.22, 0.86, 0.04, 0.66, SOLAR, { r: [0.48, 0.65, 0.30], t: PAT.crystal, e: 1, a: 'drift', ap: 2.3 }),
  B(0.20, 0.20, 0.20, 0.28, -0.48, -0.56, RUNE, { r: [0.35, 0.78, 0.22], t: PAT.crystal, e: 0.9, a: 'drift', ap: 4.1 }),

  // ---- Massive gyroscopic golden-rune astrolabe wheeling behind the cairn (9 + 9 = 18 parts) ----
  B(0.36, 0.36, 0.18, 0, 3.85, -1.65, SOLAR, { r: [0, 0, 0.785], t: PAT.crystal, e: 1, a: 'seal', k: 0.42, n: 'astro' }),
  ...ring(8, (c, s, i) => B(0.24, 2.26, 0.18, 0, 0, 0, i % 2 === 0 ? KEPT : mixCol(TRIM, GILT, 0.35), {
    o: [+(c * 3.05).toFixed(3), +(s * 3.05).toFixed(3), 0],
    r: [0, 0, +(i * (TAU / 8)).toFixed(4)],
    t: i % 2 === 0 ? PAT.runes : PAT.plate,
    e: i % 2 === 0 ? 0.92 : 0,
    par: 'astro',
  })),
  B(0.28, 0.28, 0.14, 0, 3.85, -1.42, WHITE, { r: [0, 0, 0.785], t: PAT.crystal, e: 1, a: 'orbitZ', k: -0.75, n: 'gyro' }),
  ...ring(4, (_c, _s, i) => {
    const a = i * (TAU / 4) + 0.7854;
    return B(0.14, 2.86, 0.14, 0, 0, 0, RUNE, {
      o: [+(Math.cos(a) * 1.65).toFixed(3), +(Math.sin(a) * 1.65).toFixed(3), 0],
      r: [0, 0, +a.toFixed(4)],
      t: PAT.runes,
      e: 0.95,
      par: 'gyro',
    });
  }),
  ...ring(4, (c, s) => B(0.30, 0.30, 0.20, 0, 0, 0, SOLAR, {
    o: [+(c * 2.33).toFixed(3), +(s * 2.33).toFixed(3), 0],
    r: [0, 0, 0.785],
    t: PAT.crystal,
    e: 1,
    par: 'gyro',
  })),

  // ---- Phase 2 (1-2): blazing golden crystal ribs & floating flanking obelisks flare outward (12 parts) ----
  ...sym([
    B(0.28, 1.56, 0.28, 0, 3.20, 0, SOLAR, {
      o: [-2.18, 0.86, 0.44], r: [0.14, 0.32, 0.46], t: PAT.crystal, e: 1, a: 'bloom', ph: [1, 2],
    }),
    B(0.26, 1.38, 0.26, 0, 3.20, 0, KEPT, {
      o: [-2.06, -0.78, 0.36], r: [-0.12, 0.28, -0.52], t: PAT.crystal, e: 0.95, a: 'bloom', ap: 1.1, ph: [1, 2],
    }),
    B(0.46, 1.62, 0.46, 0, 3.20, 0, CS4, {
      o: [-4.12, 1.48, -0.62], r: [0.10, 0.42, 0.18], t: PAT.runes, a: 'bloom', k: 0.65, ap: 0.5, ph: [1, 2],
    }),
    B(0.34, 0.68, 0.34, 0, 3.20, 0, KEPT, {
      o: [-4.26, 2.54, -0.62], r: [0.10, 1.20, 0.18], t: PAT.crystal, e: 1, a: 'bloom', k: 0.65, ap: 0.5, ph: [1, 2],
    }),
    B(0.42, 1.34, 0.42, 0, 3.20, 0, CS3, {
      o: [-3.82, -1.06, -0.52], r: [-0.08, -0.34, -0.22], t: PAT.runes, a: 'bloom', k: 0.65, ap: 1.9, ph: [1, 2],
    }),
    B(0.30, 0.56, 0.30, 0, 3.20, 0, SOLAR, {
      o: [-3.98, -1.96, -0.52], r: [-0.08, 0.44, -0.22], t: PAT.crystal, e: 1, a: 'bloom', k: 0.65, ap: 1.9, ph: [1, 2],
    }),
  ], 1.2),

  // ---- Phase 3 (2): blinding inter-tier light sheets, counter-rotating solar lances & shuddering flares (15 parts) ----
  B(3.08, 0.11, 2.90, 0, 1.48, 0, WHITE, { e: 1, a: 'float', ph: [2, 2] }),
  B(2.64, 0.11, 2.54, 0, 2.52, 0, WHITE, { e: 1, a: 'float', ph: [2, 2] }),
  B(2.24, 0.11, 2.14, 0, 3.56, 0, WHITE, { e: 1, a: 'float', ph: [2, 2] }),
  B(1.66, 0.11, 1.66, 0, 4.92, 0, WHITE, { e: 1, a: 'float', ph: [2, 2] }),
  B(1.16, 0.11, 1.16, 0, 5.65, 0, WHITE, { e: 1, a: 'float', ph: [2, 2] }),

  B(0.52, 0.52, 0.52, 0, 3.60, 0, WHITE, { r: [0.785, 0, 0], t: PAT.crystal, e: 1, a: 'orbitX', ph: [2, 2], n: 'lances' }),
  ...ring(6, (c, s, i) => B(0.18, 1.42, 0.18, 0, 0, 0, i % 2 === 0 ? WHITE : SOLAR, {
    o: [0, +(c * 3.26).toFixed(3), +(s * 3.26).toFixed(3)],
    r: [+(i * (TAU / 6) + 0.35).toFixed(4), 0, 0],
    t: PAT.crystal,
    e: 1,
    ph: [2, 2],
    par: 'lances',
  })),

  B(0.68, 5.55, 0.68, 0, 3.25, 0, WHITE, { r: [0, 0.785, 0], t: PAT.crystal, e: 1, a: 'shudder', ph: [2, 2] }),
  ...sym([
    B(0.16, 1.88, 0.16, -1.72, 2.56, 0.96, WHITE, { r: [0, 0, 0.24], t: PAT.crystal, e: 1, a: 'shudder', ph: [2, 2] }),
  ], 0.9),
];
