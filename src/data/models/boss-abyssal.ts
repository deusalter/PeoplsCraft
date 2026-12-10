import { B, dark, mixCol, PAT, type Part, type PartX, ring, sym } from './shared';

// Kālarātri (abyssal): The Eclipse Weaver — Post-Nihān endgame void-eclipse cathedral arachnid-wraith.
// A floating black-hole singularity caged in obsidian ribs and blazing accretion rings, crowned by a
// shattered cathedral mask with 4-way razor mandibles, six towering veined spider-wraith scythe legs,
// twin overhead crescent void-scythe arms, trailing abyssal tendrils, orbiting obsidian moon-shards,
// and a colossal expanding Phase-3 eclipse starburst halo.

const VOID = 0x07060d;
const OBS0 = 0x100d1c;
const OBS1 = 0x1b1430;
const OBS2 = 0x2a1f49;
const OBS3 = 0x3f2e6b;
const IRON = 0x2b2c3d;
const NIGHT = 0x1c223c;
const AMETH = 0x9b38f5;
const MAG = 0xd926b8;
const CRIM = 0xf21d58;
const CRIM_W = mixCol(CRIM, 0xfff0fa, 0.34);
const VIO_H = mixCol(AMETH, 0xfff0fa, 0.45);
const SOL_W = 0xfff0fa;
const DARK_OBS = dark(OBS1, 0.65);

/** Orient a box of thickness `w` x `d` so its Y-axis spans exact local segment A -> B (mirrors cleanly under `sym`). */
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

// Three towering spider-wraith legs per side: [hipX, hipY, hipZ, kneeDX, kneeDY, kneeDZ, tipDX, tipDY, tipDZ, ap]
const LEGS: readonly [number, number, number, number, number, number, number, number, number, number][] = [
  [-1.18, 0.22, 0.52, -1.68, 1.32, 0.96, -1.48, -4.18, 0.80, 0.0],
  [-1.26, 0.04, -0.18, -1.88, 1.42, -0.14, -1.66, -4.18, -0.10, 2.1],
  [-1.14, -0.14, -0.84, -1.62, 1.34, -0.96, -1.44, -3.92, -0.84, 4.2],
];

export const abyssal: Part[] = [
  // ---- 1. Floating Black-Hole Singularity Core, Accretion Rings & Gothic Rib-Cage (32 parts) ----
  // Root dorsal cathedral spine pillar (carriers for the whole floating core & limbs)
  B(0.68, 2.34, 0.48, 0, 3.2, 0, OBS0, { o: [0, 0.08, -0.96], t: PAT.plate, a: 'body', n: 'core' }),

  // Pitch-black singularity sphere (layered faceted void orb + tight glowing event-horizon corona)
  B(1.04, 1.04, 1.04, 0, 0, 0, VOID, { a: 'pulse', par: 'core', n: 'sing' }),
  B(0.92, 0.92, 0.92, 0, 0, 0, VOID, { r: [0.785, 0.785, 0], a: 'shudder', par: 'sing' }),
  B(0.86, 0.86, 0.86, 0, 0, 0, VOID, { r: [0.45, 0.55, 0.785], a: 'pulse', ap: 1.5, par: 'sing' }),
  B(1.24, 0.09, 1.24, 0, 0, 0, CRIM, { r: [0.16, 0.785, -0.14], e: 1.5, a: 'shudder', par: 'sing' }),
  B(0.09, 1.24, 1.24, 0, 0, 0, MAG, { r: [-0.22, 0.35, 0.18], e: 1.5, a: 'shudder', ap: 1.1, par: 'sing' }),

  // Blazing violet-crimson accretion ring X (orbitX in YZ plane, e: 1.5)
  ...ring(6, (c, s, i) => {
    const ang = (i / 6) * 6.2832;
    return B(0.09, 0.11, 1.16, 0, 0, 0, i % 2 === 0 ? CRIM : MAG, {
      o: [0, +(c * 1.18).toFixed(3), +(s * 1.18).toFixed(3)],
      r: [+ang.toFixed(3), 0, 0],
      e: 1.5,
      t: PAT.crystal,
      ...(i === 0 ? { a: 'orbitX', par: 'core', n: 'accX' } : { par: 'accX' }),
    });
  }),

  // Blazing amethyst-crimson accretion ring Z (orbitZ in XY plane, e: 1.5)
  ...ring(6, (c, s, i) => {
    const ang = (i / 6) * 6.2832;
    return B(0.11, 1.36, 0.09, 0, 0, 0, i % 2 === 0 ? AMETH : CRIM, {
      o: [+(c * 1.38).toFixed(3), +(s * 1.38).toFixed(3), 0],
      r: [0, 0, +ang.toFixed(3)],
      e: 1.5,
      t: PAT.crystal,
      ...(i === 0 ? { a: 'orbitZ', ap: 0.52, par: 'core', n: 'accZ' } : { par: 'accZ' }),
    });
  }),

  // Open gothic rib-cage of dark iron, obsidian runes & nightglass framing the singularity
  B(0.36, 1.24, 0.44, 0, 0, 0, OBS3, { o: [0, 1.06, -1.24], r: [-0.26, 0, 0], t: PAT.runes, par: 'core' }),
  B(0.16, 1.94, 0.14, 0, 0, 0, AMETH, { o: [0, 0.08, -1.22], e: 1.15, t: PAT.veins, par: 'core' }),
  B(1.68, 0.34, 0.88, 0, 0, 0, OBS2, { o: [0, 1.38, -0.32], r: [0.16, 0, 0], t: PAT.runes, par: 'core' }),
  B(0.84, 0.72, 0.92, 0, 0, 0, OBS1, { o: [0, -1.28, -0.22], r: [-0.12, 0, 0], t: PAT.plate, par: 'core' }),
  ...sym([
    B(0.24, 0.28, 1.56, 0, 0, 0, IRON, { o: [-1.18, 0.86, -0.14], r: [0.18, 0.42, -0.28], t: PAT.plate, par: 'core' }),
    B(0.26, 0.34, 1.82, 0, 0, 0, OBS2, { o: [-1.42, 0.10, -0.06], r: [0.04, 0.46, -0.12], t: PAT.runes, par: 'core' }),
    B(0.22, 0.26, 1.48, 0, 0, 0, IRON, { o: [-1.14, -0.68, -0.12], r: [-0.22, 0.44, 0.24], t: PAT.plate, par: 'core' }),
    B(0.26, 1.98, 0.34, 0, 0, 0, OBS1, { o: [-1.36, 0.12, -0.68], r: [0, 0.24, 0.08], t: PAT.plate, par: 'core' }),
    B(0.12, 1.48, 0.56, 0, 0, 0, NIGHT, { o: [-0.94, 0.14, -0.86], r: [0, -0.38, 0], t: PAT.crystal, par: 'core' }),
  ]),

  // ---- 2. Shattered Eclipse Crown, Horned Cathedral Mask & 4-Way Razor Mandibles (32 parts) ----
  B(0.78, 1.06, 0.64, 0, 1.62, 0.24, OBS1, { o: [0, 0.22, 0.18], t: PAT.plate, a: 'head', par: 'core', n: 'head' }),
  B(0.54, 0.56, 0.46, 0, 0, 0, OBS2, { o: [0, 0.78, 0.22], r: [-0.18, 0, 0], t: PAT.runes, par: 'head' }),
  B(0.08, 0.38, 0.08, 0, 0, 0, SOL_W, { o: [0, 0.74, 0.46], r: [-0.18, 0, 0], e: 1.5, par: 'head' }),
  B(0.84, 0.92, 0.52, 0, 0, 0, OBS0, { o: [0, 0.32, -0.26], r: [-0.14, 0, 0], t: PAT.plate, par: 'head' }),
  ...sym([
    // Sculpted cheek armor, twin vertical glowing eclipse eye slits & towering cathedral horns
    B(0.30, 0.68, 0.58, 0, 0, 0, OBS2, { o: [-0.42, 0.14, 0.14], r: [0.06, -0.28, 0.12], t: PAT.plate, par: 'head' }),
    B(0.07, 0.40, 0.06, 0, 0, 0, SOL_W, { o: [-0.24, 0.32, 0.52], r: [0, -0.18, 0.10], e: 1.5, par: 'head' }),
    B(0.14, 0.48, 0.04, 0, 0, 0, CRIM, { o: [-0.24, 0.32, 0.49], r: [0, -0.18, 0.10], e: 1.3, par: 'head' }),
    B(0.22, 0.74, 0.24, 0, 0, 0, OBS1, { o: [-0.46, 0.84, 0.02], r: [-0.22, 0, 0.42], t: PAT.chitin, par: 'head' }),
    B(0.15, 0.78, 0.17, 0, 0, 0, OBS3, { o: [-0.68, 1.38, -0.12], r: [-0.18, 0, 0.12], t: PAT.runes, par: 'head' }),
  ]),
  // Floating shattered eclipse crown spires
  B(0.20, 0.74, 0.18, 0, 1.34, 0.04, OBS2, { t: PAT.runes, a: 'shudder', par: 'head' }),
  B(0.18, 0.18, 0.18, 0, 1.18, 0.18, CRIM, { r: [0.785, 0.785, 0], e: 1.5, t: PAT.crystal, a: 'pulse', par: 'head' }),
  ...sym([
    B(0.14, 0.62, 0.14, -0.36, 1.24, 0.08, OBS3, { r: [-0.10, 0, 0.20], t: PAT.plate, a: 'shudder', ap: 1.1, par: 'head' }),
    B(0.11, 0.44, 0.12, -0.66, 1.06, 0.14, AMETH, { r: [-0.14, 0, 0.46], e: 1.2, t: PAT.crystal, a: 'shudder', ap: 2.3, par: 'head' }),
  ], 1.4),
  // Articulated 4-way razor violet-edged mandibles (upper jawA, lower jawB, left mandA, right mandB)
  B(0.42, 0.18, 0.52, 0, 0.06, 0.42, OBS1, { o: [0, 0.06, 0.24], r: [0.18, 0, 0], t: PAT.chitin, a: 'jawA', par: 'head', n: 'ujaw' }),
  B(0.30, 0.08, 0.48, 0, 0, 0, MAG, { o: [0, -0.02, 0.28], r: [0.22, 0, 0], e: 1.35, t: PAT.crystal, par: 'ujaw' }),
  B(0.40, 0.20, 0.56, 0, -0.22, 0.40, OBS1, { o: [0, -0.08, 0.26], r: [-0.14, 0, 0], t: PAT.chitin, a: 'jawB', par: 'head', n: 'ljaw' }),
  B(0.28, 0.09, 0.50, 0, 0, 0, CRIM, { o: [0, 0.02, 0.30], r: [-0.12, 0, 0], e: 1.4, t: PAT.crystal, par: 'ljaw' }),
  ...sym([
    B(0.20, 0.24, 0.62, -0.42, -0.08, 0.36, OBS1, { o: [-0.12, 0, 0.28], r: [0.06, 0.34, 0], t: PAT.chitin, a: 'mandA', par: 'head', n: 'mand' }),
    B(0.16, 0.20, 0.56, 0, 0, 0, OBS2, { o: [-0.12, -0.04, 0.72], r: [0.12, -0.44, 0], t: PAT.plate, par: 'mand' }),
    B(0.07, 0.14, 0.58, 0, 0, 0, MAG, { o: [-0.04, -0.02, 0.44], r: [0.08, 0.22, 0], e: 1.35, t: PAT.crystal, par: 'mand' }),
    B(0.08, 0.14, 0.42, 0, 0, 0, CRIM, { o: [-0.04, -0.05, 0.84], r: [0.14, -0.52, 0], e: 1.45, t: PAT.crystal, par: 'mand' }),
  ]),

  // ---- 3. SIX Giant Articulated Spider-Wraith Scythe Limbs + Phase-2 Leg Rifts (54 parts) ----
  ...sym(
    LEGS.flatMap(([hx, hy, hz, kx, ky, kz, tx, ty, tz, ap], idx) => {
      const legN = 'leg' + idx;
      const shinN = 'shin' + idx;
      const cAx = tx * 0.72, cAy = ty * 0.72, cAz = tz * 0.72;
      const tipX = tx * 1.08, tipY = ty - 0.38, tipZ = tz * 1.06;
      return [
        // Upper femur arching high & outward from the ribcage (crawlerA on -X -> crawlerB on +X)
        seg(0, 0, 0, kx, ky, kz, 0.34, 0.38, OBS1, { t: PAT.chitin, a: 'crawlerA', ap, par: 'core', n: legN }, [hx, hy, hz]),
        // Blazing amethyst energy conduit veined along the upper femur
        seg(kx * 0.12, ky * 0.12 + 0.14, kz * 0.12, kx * 0.88, ky * 0.88 + 0.14, kz * 0.88, 0.12, 0.12, AMETH, { e: 1.15, t: PAT.veins, par: legN }),
        // Gothic arched knee spur & glowing magenta joint node
        B(0.32, 0.74, 0.34, 0, 0, 0, OBS3, { o: [kx, ky + 0.28, kz], r: [0.14 * (idx - 1), 0, 0.34], t: PAT.plate, par: legN }),
        B(0.28, 0.28, 0.28, 0, 0, 0, MAG, { o: [kx, ky, kz], r: [0.785, 0.785, 0], e: 1.25, t: PAT.crystal, par: legN }),
        // Phase 2-3 blazing crimson-violet rift crack splitting across every femur/knee
        seg(kx * 0.24, ky * 0.24 - 0.14, kz * 0.24, kx * 0.96, ky * 0.96 + 0.04, kz * 0.96, 0.14, 0.44, idx % 2 === 0 ? CRIM : MAG, {
          e: 1.45, t: PAT.crystal, ph: [1, 2], par: legN,
        }),
        // Sweeping lower chitin scythe-shin (taut tendril sway hovering over the arena)
        seg(0, 0, 0, cAx, cAy, cAz, 0.28, 0.32, OBS2, { t: PAT.chitin, a: 'tendril', k: 0.28, ap: ap + 0.7, par: legN, n: shinN }, [kx, ky, kz]),
        // Blazing magenta energy conduit running down the outer shin
        seg(cAx * 0.08 - 0.12, cAy * 0.08, cAz * 0.08, cAx * 0.94 - 0.10, cAy * 0.94, cAz * 0.94, 0.10, 0.11, MAG, { e: 1.2, t: PAT.veins, par: shinN }),
        // Terminal obsidian razor scythe claw tip reaching toward y ≈ 0.1
        seg(cAx, cAy, cAz, tipX, tipY, tipZ, 0.20, 0.26, DARK_OBS, { t: PAT.plate, par: shinN }),
        // Blazing crimson-violet inner razor scythe edge
        seg(cAx * 0.88 + 0.12, cAy * 0.88, cAz * 0.88, tipX + 0.06, tipY - 0.04, tipZ, 0.09, 0.16, CRIM, { e: 1.35, t: PAT.crystal, par: shinN }),
      ];
    }),
    1.05,
  ),

  // ---- 4. TWO Massive Overhead Eclipse Scythe Arms (armA/armB -> foreA/foreB, 24 parts) ----
  ...sym([
    // Floating gothic cathedral pauldron & upper void-arm shaft
    B(0.86, 0.56, 0.88, -1.72, 2.02, 0.08, OBS2, { o: [-0.18, 0.14, 0], r: [0, 0.16, 0.24], t: PAT.plate, a: 'armA', par: 'core', n: 'sarm' }),
    B(0.26, 0.84, 0.32, 0, 0, 0, OBS3, { o: [-0.42, 0.68, -0.10], r: [-0.18, 0.12, 0.32], t: PAT.runes, par: 'sarm' }),
    seg(-0.08, -0.12, 0, -0.36, -1.44, 0.18, 0.32, 0.34, OBS1, { t: PAT.chitin, par: 'sarm' }),

    // Articulated forearm vambrace + massive curved crescent void-scythe (e: 1.2 violet-crimson blades)
    seg(0, 0, 0, -0.18, -1.04, 0.34, 0.30, 0.34, OBS2, { t: PAT.plate, a: 'foreA', par: 'sarm', n: 'sfore' }, [-0.36, -1.46, 0.18]),
    seg(-0.08, -0.10, 0.08, -0.24, -0.96, 0.38, 0.11, 0.11, CRIM, { e: 1.2, t: PAT.veins, par: 'sfore' }),
    seg(-0.08, -0.68, -0.35, -0.34, -1.52, 1.38, 0.16, 0.18, OBS0, { t: PAT.runes, par: 'sfore' }),
    B(0.32, 0.34, 0.38, 0, 0, 0, OBS3, { o: [-0.34, -1.52, 1.38], r: [0.32, -0.24, 0.18], t: PAT.plate, par: 'sfore' }),
    // Curved crescent scythe spine (dark beveled obsidian)
    seg(-0.34, -1.52, 1.38, -0.92, -1.16, 1.98, 0.14, 0.30, OBS1, { t: PAT.plate, par: 'sfore' }),
    seg(-0.92, -1.16, 1.98, -1.28, -1.72, 2.38, 0.12, 0.26, OBS0, { t: PAT.plate, par: 'sfore' }),
    // Blazing violet-crimson crescent blade edge (3 sweeping tapered arcs)
    seg(-0.26, -1.58, 1.48, -0.80, -1.28, 2.04, 0.09, 0.36, MAG, { e: 1.2, t: PAT.crystal, par: 'sfore' }),
    seg(-0.80, -1.28, 2.04, -1.18, -1.86, 2.40, 0.08, 0.34, CRIM, { e: 1.25, t: PAT.crystal, par: 'sfore' }),
    seg(-1.18, -1.86, 2.40, -0.98, -2.56, 2.08, 0.07, 0.24, CRIM_W, { e: 1.4, t: PAT.crystal, par: 'sfore' }),
  ]),

  // ---- 5. Trailing Abyssal Tendril Curtain (tendril -> tendril2, 6 tendrils x 3 = 18 parts) ----
  ...ring(6, (c, s, i) => {
    const len1 = 0.78 + (i % 2) * 0.12;
    const len2 = 0.68 + ((i + 1) % 2) * 0.10;
    const tenN = 'ten' + i;
    const tenBN = 'tenB' + i;
    return [
      B(0.18, len1, 0.09, +(c * 0.78).toFixed(3), -1.20, +(s * 0.78 - 0.16).toFixed(3), OBS0, {
        o: [0, +(-len1 * 0.5).toFixed(3), 0],
        r: [0, +(-((i / 6) * 6.2832)).toFixed(3), 0],
        t: PAT.streaks,
        a: 'tendril',
        ap: +(i * 1.05).toFixed(2),
        par: 'core',
        n: tenN,
      }),
      B(0.13, len2, 0.07, 0, -len1, 0, OBS2, {
        o: [0, +(-len2 * 0.5).toFixed(3), 0],
        t: PAT.streaks,
        a: 'tendril2',
        ap: +(i * 1.05 + 0.85).toFixed(2),
        par: tenN,
        n: tenBN,
      }),
      B(0.20, 0.24, 0.20, 0, 0, 0, i % 2 === 0 ? CRIM : MAG, {
        o: [0, +(-len2 - 0.10).toFixed(3), 0],
        r: [0.58, 0.785, 0.34],
        e: 1.4,
        t: PAT.crystal,
        par: tenBN,
      }),
    ];
  }).flat(),

  // ---- 6. Phase 2 Escalation (ph: [1, 2]): Orbiting Ring of 8 Obsidian Moon-Shards & Rib Rifts (16 parts) ----
  ...ring(8, (c, s, i) => {
    const ang = (i / 8) * 6.2832;
    const wave = (i % 2 === 0 ? 0.38 : -0.34);
    const h = 0.82 + (i % 3) * 0.18;
    const w = 0.42 + (i % 2) * 0.10;
    const rad = 3.45;
    return B(w, h, 0.32, 0, i === 0 ? 0.24 : 0, 0, i % 2 === 0 ? OBS1 : OBS2, {
      o: [+(c * rad).toFixed(3), +wave.toFixed(3), +(s * rad).toFixed(3)],
      r: [+(0.22 * (i % 2 ? 1 : -1)).toFixed(2), +(-ang).toFixed(3), +(0.18 * (i % 3 - 1)).toFixed(2)],
      t: PAT.ember,
      ph: [1, 2],
      ...(i === 0 ? { a: 'orbitY', k: 1.1, par: 'core', n: 'moons' } : { par: 'moons' }),
    });
  }),
  // Blazing crimson-violet crystal cores embedded in 4 alternating moon-shards
  ...ring(4, (c, s, i) => {
    const ang = (i / 4) * 6.2832;
    const rad = 3.24;
    return B(0.18, 0.56, 0.18, 0, 0, 0, i % 2 === 0 ? CRIM : AMETH, {
      o: [+(c * rad).toFixed(3), 0.38, +(s * rad).toFixed(3)],
      r: [0.22, +(-ang).toFixed(3), 0.42],
      e: 1.35,
      t: PAT.crystal,
      ph: [1, 2],
      par: 'moons',
    });
  }),
  // Blazing crimson-violet rift cracks splitting across the gothic rib-cage
  ...sym([
    B(0.12, 0.14, 1.72, 0, 0, 0, CRIM, { o: [-1.46, 0.12, -0.02], r: [0.06, 0.46, -0.12], e: 1.45, t: PAT.crystal, a: 'shudder', ph: [1, 2], par: 'core' }),
    B(0.12, 1.56, 0.14, 0, 0, 0, MAG, { o: [-1.38, 0.14, -0.66], r: [0, 0.24, 0.08], e: 1.4, t: PAT.crystal, a: 'shudder', ap: 1.3, ph: [1, 2], par: 'core' }),
  ], 0.9),

  // ---- 7. Phase 3 Escalation (ph: [2, 2]): Colossal Expanding Abyssal Eclipse Halo Starburst (18 parts) ----
  // Spinning central eclipse starburst hub behind the core
  B(0.42, 0.42, 0.14, 0, 0.46, -1.28, SOL_W, {
    r: [0, 0, 0.785],
    e: 1.5,
    t: PAT.crystal,
    a: 'orbitZ',
    k: 1.3,
    ph: [2, 2],
    par: 'core',
    n: 'halo3',
  }),
  // 12 giant jagged radial crimson-and-white void spikes exploding outward on bloom
  ...ring(12, (c, s, i) => {
    const ang = (i / 12) * 6.2832;
    const major = i % 2 === 0;
    const rad = major ? 2.58 : 2.12;
    const len = major ? 2.48 : 1.56;
    const w = major ? 0.22 : 0.15;
    const col = i % 4 === 0 ? SOL_W : (major ? CRIM : (i % 4 === 1 ? MAG : VIO_H));
    return B(w, len, 0.13, 0, 0, 0, col, {
      o: [+(c * rad).toFixed(3), +(s * rad).toFixed(3), major ? -0.04 : 0.06],
      r: [0, 0, +(ang - 1.5708).toFixed(3)],
      e: major ? 1.5 : 1.35,
      t: PAT.crystal,
      a: 'bloom',
      k: major ? 1.35 : 1.05,
      ap: +(i * 0.52).toFixed(2),
      ph: [2, 2],
      par: 'halo3',
    });
  }),
  // 4 inner glowing eclipse corona arcs framing the starburst core
  ...ring(4, (c, s, i) => {
    const ang = (i / 4) * 6.2832 + 0.7854;
    const cx = Math.cos(ang), sy = Math.sin(ang);
    return B(0.14, 1.32, 0.10, 0, 0, 0, i % 2 === 0 ? SOL_W : CRIM_W, {
      o: [+(cx * 1.48).toFixed(3), +(sy * 1.48).toFixed(3), 0.08],
      r: [0, 0, +ang.toFixed(3)],
      e: 1.5,
      t: PAT.crystal,
      a: 'bloom',
      k: 0.75,
      ap: +(i * 1.57).toFixed(2),
      ph: [2, 2],
      par: 'halo3',
    });
  }),
  // Blazing supernova crown flare crowning the shattered eclipse mask
  B(0.32, 0.96, 0.14, 0, 0, 0, SOL_W, {
    o: [0, 1.82, -0.06],
    r: [0, 0, 0.785],
    e: 1.5,
    t: PAT.crystal,
    a: 'bloom',
    k: 1.1,
    ph: [2, 2],
    par: 'head',
  }),
];
