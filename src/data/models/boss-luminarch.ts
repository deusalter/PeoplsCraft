import { B, PAT, dark, mixCol, ring, sym, type Part } from './shared';

// Ratan (b_luminarch): The Luminarch — hovering crystalline cathedral sovereign framed in dark
// obsidian-indigo & hammered antique gold for razor-sharp silhouette contrast (zero whiteout bloom).
// Features a stellated dark-framed prismatic star-core with vertical void iris, monumental gothic crystal
// gate ('arch'), 8 armored focusing prism lances ('halo'), dual mechanical astrolabe rings ('astro1',
// 'astro2'), 12-ray sunburst wheel ('seal'), Phase 2–3 blooming petals/supernova rays, & drifting splinters.
const VOID_IN = 0x06040f;
const OBS_INDIGO = 0x120d26;
const INDIGO_DK = 0x1e1640;
const INDIGO_MID = 0x322666;
const INDIGO_HI = 0x4e3d94;

const GOLD_DK = dark(0xc99630, 0.65);
const GOLD = 0xc99630;
const GOLD_HI = 0xe8bc54;

const LM_BASE = 0x907fd4;
const LM_FACET = 0xb6a6eb;
const MAG = 0xe658d8;
const CYAN = 0x4cb2ff;
const ROSE = mixCol(MAG, 0xffffff, 0.34);
const AQUA = mixCol(CYAN, 0xffffff, 0.3);
const STAR_GLINT = 0xfff0c8;

const LANCE_COLS = [MAG, CYAN, GOLD_HI] as const;
const RAY_COLS = [GOLD_HI, MAG, CYAN, GOLD_HI, CYAN, MAG] as const;
const PETAL_COLS = [MAG, CYAN, GOLD_HI, ROSE] as const;

const CY = 2.8;

/** Tilted mechanical dark-gold & obsidian-indigo octagonal astrolabe ring with 4 surgical prism gems. */
function astrolabeRing(
  name: string,
  radius: number,
  tiltX: number,
  thick: number,
  height: number,
  anim: string,
  k: number | undefined,
  cols: readonly [number, number],
  gemCols: readonly [number, number],
): Part[] {
  const apothem = radius * Math.cos(Math.PI / 8);
  const sideLen = 2 * radius * Math.sin(Math.PI / 8) + thick * 0.4;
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
      ? B(thick, height, sideLen, 0, CY, 0, col, { o: [x, y, z], r: [tiltX, -phi, 0], t: pat, a: anim, k, n: name })
      : B(thick, height, sideLen, x, y, z, col, { r: [tiltX, -phi, 0], t: pat, par: name });
  });
  for (let j = 0; j < 4; j++) {
    const phi = (j * 2 + 0.5) * (Math.PI / 4);
    const rGem = apothem + 0.1;
    const x = rGem * Math.cos(phi);
    const z0 = rGem * Math.sin(phi);
    parts.push(
      B(0.13, 0.18, 0.18, x, -z0 * sinT, z0 * cosT, gemCols[j % 2], {
        r: [tiltX, -phi, 0.7854], e: 0.55, t: PAT.crystal, par: name,
      }),
    );
  }
  return parts;
}

/** Nested hexagonal dark-gold & magenta crystal cage orbiting tightly around the star-core. */
function coreCage(): Part[] {
  const apothem = 1.18;
  const sideLen = 2 * apothem * Math.tan(Math.PI / 6) + 0.06;
  const tiltY = 0.32;
  const cosT = Math.cos(tiltY), sinT = Math.sin(tiltY);
  return ring(6, (_c, _s, i) => {
    const phi = (i + 0.5) * (Math.PI / 3);
    const x0 = apothem * Math.cos(phi);
    const y = apothem * Math.sin(phi);
    const x = x0 * cosT;
    const z = -x0 * sinT;
    const glowing = i % 2 === 1;
    return i === 0
      ? B(0.09, sideLen, 0.09, 0, 0, 0, GOLD, { o: [x, y, z], r: [0, tiltY, phi], t: PAT.runes, a: 'orbitX', par: 'core', n: 'cage' })
      : B(0.085, sideLen, 0.085, x, y, z, glowing ? MAG : INDIGO_MID, {
        r: [0, tiltY, phi], e: glowing ? 0.48 : undefined, t: glowing ? PAT.crystal : PAT.plate, par: 'cage',
      });
  });
}

export const luminarch: Part[] = [
  // ---- 1. Stellated Dark-Framed Prismatic Star-Core, Vertical Void Iris & Nested Cage (24 parts) ----
  // Outer dark obsidian-indigo octahedral core shell & hammered antique-gold diamond frame
  B(1.06, 1.06, 1.06, 0, CY, 0, OBS_INDIGO, { r: [0.62, 0.79, 0], t: PAT.plate, a: 'bob', n: 'core' }),
  B(0.96, 0.96, 0.96, 0, 0, 0, GOLD, { r: [-0.62, 0.39, 0.79], t: PAT.runes, par: 'core' }),
  // Recessed pulsing prismatic amethyst & magenta crystal core facets (clamped e <= 0.52)
  B(0.76, 1.24, 0.76, 0, 0, 0, LM_FACET, { r: [0, 0.79, 0], e: 0.50, t: PAT.crystal, a: 'pulse', par: 'core' }),
  B(1.16, 0.68, 0.68, 0, 0, 0, MAG, { r: [0.79, 0, 0], e: 0.48, t: PAT.crystal, a: 'pulse', ap: 0.9, par: 'core' }),
  // Dark-gold framed 6-axis star spikes with razor-sharp inner prism glints (zero whiteout blobs)
  B(2.26, 0.22, 0.22, 0, 0, 0, INDIGO_DK, { t: PAT.plate, par: 'core' }),
  B(0.22, 2.44, 0.22, 0, 0, 0, INDIGO_DK, { t: PAT.plate, par: 'core' }),
  B(0.22, 0.22, 1.98, 0, 0, 0, GOLD_DK, { t: PAT.runes, par: 'core' }),
  B(2.34, 0.1, 0.1, 0, 0, 0, STAR_GLINT, { e: 0.60, t: PAT.crystal, a: 'pulse', par: 'core' }),
  B(0.1, 2.52, 0.1, 0, 0, 0, STAR_GLINT, { e: 0.60, t: PAT.crystal, a: 'pulse', ap: 0.6, par: 'core' }),
  B(0.1, 0.1, 2.06, 0, 0, 0, CYAN, { e: 0.58, t: PAT.crystal, a: 'pulse', ap: 1.2, par: 'core' }),
  B(1.74, 0.13, 0.13, 0, 0, 0, GOLD_HI, { r: [0, 0, 0.79], e: 0.54, t: PAT.crystal, a: 'pulse', ap: 1.8, par: 'core' }),
  B(1.74, 0.13, 0.13, 0, 0, 0, GOLD_HI, { r: [0, 0, -0.79], e: 0.54, t: PAT.crystal, a: 'pulse', ap: 2.4, par: 'core' }),
  // Razor-sharp dark-void vertical iris slit with obsidian socket & surgical gold-rimmed glints
  B(0.32, 0.98, 0.14, 0, 0, 0, OBS_INDIGO, { o: [0, 0, 0.88], t: PAT.plate, par: 'core' }),
  B(0.11, 0.74, 0.1, 0, 0, 0, VOID_IN, { o: [0, 0, 0.95], par: 'core' }),
  B(0.055, 0.86, 0.08, 0, 0, 0, GOLD_HI, { o: [-0.14, 0, 0.96], e: 0.62, t: PAT.crystal, par: 'core' }),
  B(0.055, 0.86, 0.08, 0, 0, 0, GOLD_HI, { o: [0.14, 0, 0.96], e: 0.62, t: PAT.crystal, par: 'core' }),
  B(0.07, 0.16, 0.08, 0, 0, 0, STAR_GLINT, { o: [0, 0.48, 0.97], e: 0.64, t: PAT.crystal, par: 'core' }),
  B(0.07, 0.16, 0.08, 0, 0, 0, STAR_GLINT, { o: [0, -0.48, 0.97], e: 0.64, t: PAT.crystal, par: 'core' }),
  // Nested dark-gold & magenta crystal cage
  ...coreCage(),

  // ---- 2. Monumental Gothic Cathedral Crystal Gate (79 parts, expands with phase via 'arch') ----
  ...sym([
    // Chamfered diamond-rotated crystal pillar + engraved obsidian-indigo rune buttresses & gold ribs
    B(0.66, 2.58, 0.66, 0, CY, 0, LM_BASE, { o: [-1.96, -0.15, 0], e: 0.14, t: PAT.crystal, a: 'arch' }),
    B(0.56, 2.32, 0.56, 0, CY, 0, LM_FACET, { o: [-1.96, -0.15, 0], r: [0, 0.7854, 0], e: 0.12, t: PAT.crystal, a: 'arch' }),
    B(0.36, 2.34, 0.14, 0, CY, 0, INDIGO_DK, { o: [-1.96, -0.15, 0.34], t: PAT.runes, a: 'arch' }),
    B(0.36, 2.34, 0.14, 0, CY, 0, INDIGO_DK, { o: [-1.96, -0.15, -0.34], t: PAT.runes, a: 'arch' }),
    B(0.11, 2.16, 0.08, 0, CY, 0, CYAN, { o: [-1.96, -0.15, 0.42], e: 0.54, t: PAT.crystal, a: 'arch' }),
    B(0.14, 2.22, 0.24, 0, CY, 0, GOLD, { o: [-1.58, -0.15, 0], t: PAT.runes, a: 'arch' }),
    B(0.18, 2.3, 0.44, 0, CY, 0, OBS_INDIGO, { o: [-2.32, -0.15, 0], t: PAT.plate, a: 'arch' }),
    B(0.84, 0.18, 0.84, 0, CY, 0, GOLD, { o: [-1.96, 0.28, 0], t: PAT.runes, a: 'arch' }),
    B(0.82, 0.18, 0.82, 0, CY, 0, INDIGO_DK, { o: [-1.96, -0.68, 0], t: PAT.plate, a: 'arch' }),
    // Ornate stepped gothic capitals & gilded magenta crystal spire finial
    B(1.06, 0.34, 1.06, 0, CY, 0, INDIGO_DK, { o: [-1.96, 1.24, 0], t: PAT.plate, a: 'arch' }),
    B(0.96, 0.16, 0.96, 0, CY, 0, GOLD_HI, { o: [-1.96, 1.46, 0], t: PAT.runes, a: 'arch' }),
    B(0.82, 0.22, 0.82, 0, CY, 0, OBS_INDIGO, { o: [-1.96, 1.62, 0], t: PAT.plate, a: 'arch' }),
    B(0.46, 0.78, 0.46, 0, CY, 0, MAG, { o: [-1.96, 2.06, 0], r: [0, 0.7854, 0], e: 0.46, t: PAT.crystal, a: 'arch' }),
    B(0.14, 1.06, 0.14, 0, CY, 0, GOLD_HI, { o: [-1.96, 2.26, 0], r: [0, 0.7854, 0], e: 0.54, t: PAT.crystal, a: 'arch' }),
    // Stepped gothic base plinth & twin hanging cyan stalactites
    B(1.08, 0.34, 1.08, 0, CY, 0, INDIGO_DK, { o: [-1.96, -1.56, 0], t: PAT.plate, a: 'arch' }),
    B(0.94, 0.16, 0.94, 0, CY, 0, GOLD, { o: [-1.96, -1.78, 0], t: PAT.runes, a: 'arch' }),
    B(0.74, 0.22, 0.74, 0, CY, 0, OBS_INDIGO, { o: [-1.96, -1.94, 0], t: PAT.plate, a: 'arch' }),
    B(0.36, 0.84, 0.36, 0, CY, 0, CYAN, { o: [-1.96, -2.38, 0], r: [0, 0.7854, 0], e: 0.44, t: PAT.crystal, a: 'arch' }),
    B(0.22, 0.56, 0.22, 0, CY, 0, AQUA, { o: [-2.34, -2.14, -0.08], r: [0, 0.7854, -0.14], e: 0.46, t: PAT.crystal, a: 'arch' }),
    // Outer gothic flying-buttress ribs, prismatic fins, & floating armored rune obelisk
    B(0.84, 0.22, 0.34, 0, CY, 0, OBS_INDIGO, { o: [-2.42, 0.16, -0.12], r: [0, 0, -0.3], t: PAT.plate, a: 'arch' }),
    B(0.88, 0.16, 0.28, 0, CY, 0, GOLD_DK, { o: [-2.44, 0.82, -0.12], r: [0, 0, -0.42], t: PAT.runes, a: 'arch' }),
    B(0.3, 1.88, 0.34, 0, CY, 0, MAG, { o: [-2.78, 0.48, -0.18], r: [0, 0, 0.24], e: 0.36, t: PAT.crystal, a: 'arch' }),
    B(0.24, 1.24, 0.28, 0, CY, 0, CYAN, { o: [-2.72, -0.94, -0.16], r: [0, 0, -0.22], e: 0.38, t: PAT.crystal, a: 'arch' }),
    B(0.32, 1.14, 0.32, 0, CY, 0, INDIGO_DK, { o: [-3.16, -0.12, -0.24], r: [0, 0.7854, 0.08], t: PAT.runes, a: 'arch' }),
    B(0.14, 1.48, 0.14, 0, CY, 0, GOLD_HI, { o: [-3.16, -0.12, -0.24], r: [0, 0.7854, 0.08], e: 0.54, t: PAT.crystal, a: 'arch' }),
    // Arched stained-glass ribbed gothic lintels & cyan crocket spire
    B(2.4, 0.42, 0.56, 0, CY, 0, INDIGO_DK, { o: [-0.98, 2.12, 0], r: [0, 0, 0.6], t: PAT.plate, a: 'arch' }),
    B(2.08, 0.26, 0.26, 0, CY, 0, MAG, { o: [-0.98, 2.12, 0.18], r: [0, 0, 0.6], e: 0.34, t: PAT.crystal, a: 'arch' }),
    B(2.26, 0.14, 0.44, 0, CY, 0, GOLD, { o: [-1.02, 2.36, 0], r: [0, 0, 0.6], t: PAT.runes, a: 'arch' }),
    B(1.94, 0.16, 0.38, 0, CY, 0, GOLD_DK, { o: [-0.94, 1.84, 0], r: [0, 0, 0.6], t: PAT.plate, a: 'arch' }),
    B(0.24, 0.72, 0.24, 0, CY, 0, CYAN, { o: [-1.22, 2.66, -0.04], r: [0, 0.7854, -0.35], e: 0.42, t: PAT.crystal, a: 'arch' }),
    // Lower dark-indigo threshold arch brackets & magenta prism drops
    B(1.42, 0.28, 0.36, 0, CY, 0, INDIGO_MID, { o: [-1.06, -1.84, 0], r: [0, 0, -0.42], t: PAT.plate, a: 'arch' }),
    B(0.24, 0.54, 0.24, 0, CY, 0, MAG, { o: [-0.62, -2.18, 0.08], r: [0, 0.7854, 0.2], e: 0.44, t: PAT.crystal, a: 'arch' }),
  ]),
  // Gilded prismatic gothic keystone crown & obsidian-indigo cradle
  B(0.98, 0.34, 0.82, 0, CY, 0, OBS_INDIGO, { o: [0, 2.62, 0], t: PAT.plate, a: 'arch' }),
  B(0.86, 0.86, 0.72, 0, CY, 0, GOLD, { o: [0, 2.9, 0], r: [0, 0, 0.7854], t: PAT.runes, a: 'arch' }),
  B(0.62, 0.62, 0.76, 0, CY, 0, GOLD_HI, { o: [0, 2.9, 0], r: [0, 0, 0.7854], e: 0.54, t: PAT.crystal, a: 'arch' }),
  B(0.36, 0.76, 0.36, 0, CY, 0, INDIGO_DK, { o: [0, 3.36, 0], r: [0, 0.7854, 0], t: PAT.plate, a: 'arch' }),
  B(0.14, 1.38, 0.14, 0, CY, 0, STAR_GLINT, { o: [0, 3.52, 0], r: [0, 0.7854, 0], e: 0.58, t: PAT.crystal, a: 'arch' }),
  B(0.32, 0.32, 0.12, 0, CY, 0, CYAN, { o: [0, 2.9, 0.42], r: [0, 0, 0.7854], e: 0.56, t: PAT.crystal, a: 'arch' }),
  B(0.32, 0.32, 0.12, 0, CY, 0, MAG, { o: [0, 2.9, -0.42], r: [0, 0, 0.7854], e: 0.50, t: PAT.crystal, a: 'arch' }),
  // Lower suspended cathedral pendulum drop crystal
  B(0.46, 0.24, 0.46, 0, CY, 0, OBS_INDIGO, { o: [0, -1.86, 0], r: [0, 0.7854, 0], t: PAT.plate, a: 'arch' }),
  B(0.34, 0.56, 0.34, 0, CY, 0, CYAN, { o: [0, -2.14, 0], r: [0, 0.7854, 0], e: 0.44, t: PAT.crystal, a: 'arch' }),
  B(0.14, 0.84, 0.14, 0, CY, 0, GOLD_HI, { o: [0, -2.2, 0], e: 0.54, t: PAT.crystal, a: 'arch' }),
  // Levitating crown shards flaring outward on attacks
  B(0.16, 0.56, 0.16, 0, CY, 0, STAR_GLINT, { o: [0, 4.18, 0], r: [0, 0.7854, 0], e: 0.58, t: PAT.crystal, a: 'bloom' }),
  ...sym([
    B(0.2, 0.62, 0.2, 0, CY, 0, GOLD_HI, { o: [-0.58, 3.74, 0.04], r: [0, 0.7854, 0.34], e: 0.54, t: PAT.crystal, a: 'bloom', ap: 0.4 }),
    B(0.18, 0.54, 0.18, 0, CY, 0, MAG, { o: [-1.08, 3.36, -0.06], r: [0, 0.7854, 0.64], e: 0.48, t: PAT.crystal, a: 'bloom', ap: 0.8 }),
  ]),

  // ---- 3. 8 Focusing Prism Lances (32 parts — armored housings + gold collars, tilt forward on aim) ----
  ...ring(8, (_c, _s, i) => {
    const ap = i * 0.7854;
    const col = LANCE_COLS[i % 3];
    return [
      // Dark-violet armored exterior housing
      B(0.24, 1.56, 0.4, 0, CY, 0, OBS_INDIGO, { o: [2.58, 0, 0], t: PAT.plate, a: 'halo', ap }),
      // Glowing faceted magenta/cyan/gold prism core
      B(0.26, 1.82, 0.26, 0, CY, 0, col, { o: [2.46, 0, 0], r: [0, 0.7854, 0], e: 0.48, t: PAT.crystal, a: 'halo', ap }),
      // Upper hammered antique-gold focusing collar
      B(0.46, 0.24, 0.46, 0, CY, 0, GOLD, { o: [2.48, 0.44, 0], r: [0, 0.7854, 0], t: PAT.runes, a: 'halo', ap }),
      // Lower antique-gold counter-collar
      B(0.44, 0.22, 0.44, 0, CY, 0, GOLD_DK, { o: [2.48, -0.44, 0], r: [0, 0.7854, 0], t: PAT.plate, a: 'halo', ap }),
    ];
  }).flat(),

  // ---- 4. Dual Dark-Gold & Obsidian Mechanical Astrolabe Rings (24 parts: astro1 & astro2) ----
  ...astrolabeRing('astro1', 1.66, 0.46, 0.11, 0.14, 'orbitY', 0.85, [GOLD, OBS_INDIGO], [CYAN, GOLD_HI]),
  ...astrolabeRing('astro2', 2.12, -0.52, 0.1, 0.14, 'spin2', undefined, [INDIGO_DK, GOLD_DK], [MAG, AQUA]),

  // ---- 5. 12-Ray Sunburst Wheel & Sacred Inner Dark-Gold Halo (24 parts, 'seal') ----
  ...ring(12, (_c, _s, i) => {
    const major = i % 2 === 0;
    const col = major ? RAY_COLS[(i / 2) | 0] : (i % 4 === 1 ? ROSE : AQUA);
    return B(
      major ? 0.18 : 0.13,
      major ? 1.84 : 1.24,
      0.14,
      0, CY, -0.72,
      col,
      { o: [0, major ? 2.54 : 2.16, 0], e: major ? 0.46 : 0.36, t: PAT.crystal, a: 'seal', k: 0.32, ap: (i * 0.5236) / 0.32 },
    );
  }),
  // 6 solid dark-gold gothic back-spines framing the major sunburst rays
  ...ring(6, (_c, _s, i) =>
    B(0.28, 1.68, 0.12, 0, CY, -0.82, i % 2 === 0 ? OBS_INDIGO : GOLD_DK, {
      o: [0, 2.48, 0], t: PAT.runes, a: 'seal', k: 0.32, ap: (i * 1.0472) / 0.32,
    }),
  ),
  // Inner counter-rotating sacred hexagonal dark-gold halo
  ...ring(6, (_c, _s, i) =>
    B(1.54, 0.11, 0.12, 0, CY, -0.62, i % 2 ? GOLD : INDIGO_MID, {
      o: [0, 1.46, 0], t: i % 2 ? PAT.runes : PAT.plate, a: 'seal', k: -0.22, ap: (i * 1.0472) / -0.22,
    }),
  ),

  // ---- 6. Phase 2 Escalations: Dark-Framed Blooming Crystal Petals & Spire-Shards (22 parts) ----
  ...ring(8, (c, s, i) => {
    const angle = (i / 8) * 6.2832;
    const ox = 1.58 * c, oy = 1.58 * s;
    const rot: [number, number, number] = [0, 0, angle - 1.5708];
    const ap = i * 0.4;
    return [
      B(0.3, 0.9, 0.12, 0, CY, -0.3, OBS_INDIGO, {
        o: [ox, oy, 0], r: rot, t: PAT.plate, a: 'bloom', ap, ph: [1, 2],
      }),
      B(0.18, 1.02, 0.14, 0, CY, -0.22, PETAL_COLS[i % 4], {
        o: [ox, oy, 0], r: rot, e: 0.48, t: PAT.crystal, a: 'bloom', ap, ph: [1, 2],
      }),
    ];
  }).flat(),
  ...sym([
    B(0.22, 0.98, 0.22, 0, CY, 0, GOLD_HI, { o: [-2.42, 2.5, 0.08], r: [0, 0.7854, 0.42], e: 0.56, t: PAT.crystal, a: 'bloom', ap: 0.6, ph: [1, 2] }),
    B(0.18, 0.84, 0.18, 0, CY, 0, CYAN, { o: [-3.08, 1.68, -0.05], r: [0, 0.7854, 0.72], e: 0.52, t: PAT.crystal, a: 'bloom', ap: 1.2, ph: [1, 2] }),
    B(0.26, 0.78, 0.24, 0, CY, 0, INDIGO_HI, { o: [-2.74, 2.08, -0.14], r: [0, 0.7854, 0.56], t: PAT.plate, a: 'bloom', ap: 0.9, ph: [1, 2] }),
  ]),

  // ---- 7. Phase 3 Escalations: Counter-Rotating Supernova Rays & Shuddering Fractures (18 parts) ----
  ...ring(6, (_c, _s, i) => {
    const ap = (i * 1.0472 + 0.26) / -0.6;
    return [
      B(0.26, 2.24, 0.12, 0, CY, -0.96, GOLD_DK, {
        o: [0, 3.16, 0], t: PAT.plate, a: 'seal', k: -0.6, ap, ph: [2, 2],
      }),
      B(0.12, 2.62, 0.14, 0, CY, -0.88, i % 2 ? STAR_GLINT : CYAN, {
        o: [0, 3.26, 0], e: 0.60, t: PAT.crystal, a: 'seal', k: -0.6, ap, ph: [2, 2],
      }),
    ];
  }).flat(),
  ...sym([
    B(0.1, 1.16, 0.1, 0, CY, 0, AQUA, { o: [-0.96, 2.8, 0.28], r: [0.15, 0, 0.95], e: 0.58, t: PAT.crystal, a: 'shudder', ap: 0.3, ph: [2, 2] }),
    B(0.1, 1.26, 0.1, 0, CY, 0, STAR_GLINT, { o: [-1.46, 0.4, 0.24], r: [0, 0.2, 1.18], e: 0.60, t: PAT.crystal, a: 'shudder', ap: 1.4, ph: [2, 2] }),
    B(0.09, 1.06, 0.09, 0, CY, 0, ROSE, { o: [-1.54, -1.28, 0.22], r: [-0.15, 0, -0.88], e: 0.56, t: PAT.crystal, a: 'shudder', ap: 2.5, ph: [2, 2] }),
  ]),

  // ---- 8. Suspended Lower Crystal Splinters & Carved Obsidian Fragments (9 parts, 'drift') ----
  B(0.28, 0.64, 0.28, -0.95, 0.86, 0.42, CYAN, { r: [0.32, 0.55, 0.12], e: 0.42, t: PAT.crystal, a: 'drift', ap: 0.4 }),
  B(0.26, 0.58, 0.26, 0.88, 0.76, -0.45, MAG, { r: [0.22, 0.35, 0.45], e: 0.42, t: PAT.crystal, a: 'drift', ap: 1.8 }),
  B(0.24, 0.48, 0.24, 0.05, 0.44, 0.15, GOLD_HI, { r: [0.55, 0.7854, 0.25], e: 0.50, t: PAT.crystal, a: 'drift', ap: 3.1 }),
  B(0.24, 0.54, 0.24, -1.35, 0.56, -0.35, INDIGO_DK, { r: [-0.28, 0.4, -0.35], t: PAT.runes, a: 'drift', ap: 4.3 }),
  B(0.24, 0.46, 0.24, 1.28, 0.62, 0.36, GOLD, { r: [0.4, -0.3, 0.28], t: PAT.plate, a: 'drift', ap: 5.2 }),
  B(0.34, 0.24, 0.34, -0.25, 0.94, -0.28, OBS_INDIGO, { r: [0.18, 0.7854, -0.15], t: PAT.plate, a: 'drift', ap: 2.4 }),
  B(0.14, 0.36, 0.14, 0.48, 0.36, -0.08, STAR_GLINT, { r: [0.2, 0.7854, -0.25], e: 0.52, t: PAT.crystal, a: 'drift', ap: 0.9 }),
  B(0.22, 0.42, 0.22, -0.58, 0.42, -0.52, LM_FACET, { r: [0.36, 0.62, -0.22], e: 0.36, t: PAT.crystal, a: 'drift', ap: 3.7 }),
  B(0.2, 0.4, 0.2, 0.74, 0.92, 0.56, INDIGO_MID, { r: [-0.24, 0.7854, 0.3], t: PAT.runes, a: 'drift', ap: 5.8 }),
];
