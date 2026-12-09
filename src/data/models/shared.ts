// Shared creature/boss box-model primitives, pattern constants, and symmetry helpers.
// Every model stands on y = 0 and faces +z. Units are blocks, angles are radians.
// Every box is placed as: Base * [parent joint] * T(p) * Ranim(a) * T(o) * R(r) * S(s).

/**
 * Procedural surface pattern IDs rendered in `BoxBatch` (`src/render/batches.ts`):
 *   0  speckle (default organic/stone grain)
 *   1  bands (horizontal strata / stripes)
 *   2  blotches (moss / dappled hide / spotted cap)
 *   3  masonry (coursed cut stone / brick joints)
 *   4  glowing veins (mineral seams with emissive flecks)
 *   5  scales (overlapping diamond/shingle scales)
 *   6  plate (beveled armor frame with dark inset border)
 *   7  streaks (vertical fur / bark / woven cloth)
 *   8  crystal (faceted prism diagonals with specular shimmer)
 *   9  ember (dark cracked crust with glowing fissures)
 *  10  runes (carved geometric glyph inlays)
 *  11  plumes (layered chevron feather barbs)
 *  12  chitin (ribbed segmented carapace with suture grooves)
 */
export const PAT = {
  speckle: 0,
  bands: 1,
  blotches: 2,
  masonry: 3,
  veins: 4,
  scales: 5,
  plate: 6,
  streaks: 7,
  crystal: 8,
  ember: 9,
  runes: 10,
  plumes: 11,
  chitin: 12,
} as const;

export interface Part {
  s: [number, number, number];
  p: [number, number, number];
  o?: [number, number, number];
  c: number;
  a?: string;
  e?: number;
  r?: [number, number, number];
  t?: number;
  ph?: [number, number];
  n?: string;
  par?: string;
  ap?: number;
  k?: number;
}

export type PartX = Omit<Partial<Part>, 's' | 'p' | 'c'>;

/** Most boxes one model may have (the renderer keeps one joint matrix per box). */
export const MAX_PARTS = 256;

const RIGS = new WeakMap<Part[], Int16Array | null>();
/** Parent box index for every box of a model (-1 = none), or null when it has no `par` links at all. */
export function rigOf(parts: Part[]): Int16Array | null {
  let r = RIGS.get(parts);
  if (r !== undefined) return r;
  r = null;
  if (parts.some((q) => q.par)) {
    r = new Int16Array(parts.length).fill(-1);
    for (let i = 0; i < parts.length; i++) {
      const par = parts[i].par;
      if (par) for (let j = i - 1; j >= 0; j--) if (parts[j].n === par) { r[i] = j; break; }
    }
  }
  RIGS.set(parts, r);
  return r;
}

/** Shorthand for one box: size, joint, colour, then any other Part fields. */
export const B = (sx: number, sy: number, sz: number, px: number, py: number, pz: number, c: number, x?: PartX): Part =>
  ({ s: [sx, sy, sz], p: [px, py, pz], c, ...x });

/** Darken (k < 1) or brighten (k > 1, clamped) a 0xRRGGBB colour. */
export const dark = (c: number, k = 0.7): number =>
  (Math.min(255, ((c >> 16) * k) | 0) << 16)
  | (Math.min(255, (((c >> 8) & 255) * k) | 0) << 8)
  | Math.min(255, ((c & 255) * k) | 0);

/** Linear blend between two 0xRRGGBB colours (t in 0..1). */
export const mixCol = (a: number, b: number, t: number): number => {
  const r = (((a >> 16) * (1 - t) + (b >> 16) * t) | 0) & 255;
  const g = ((((a >> 8) & 255) * (1 - t) + ((b >> 8) & 255) * t) | 0) & 255;
  const bl = (((a & 255) * (1 - t) + (b & 255) * t) | 0) & 255;
  return (r << 16) | (g << 8) | bl;
};

/** Evenly spaced circle helper for rings of spires, tendrils, runes, or orbiting shards. */
export const ring = <T>(n: number, f: (cos: number, sin: number, i: number) => T): T[] =>
  Array.from({ length: n }, (_, i) => f(Math.cos((i / n) * 6.2832), Math.sin((i / n) * 6.2832), i));

/** The boxes followed by their mirror image across x = 0 (a left limb and its right twin). Mirrored joints get a "'" on their
 *  name, tags ending in A / B (with optional digit) swap, and `ap` is added to the twin's animation phase. */
export function sym(ps: Part[], ap = 0): Part[] {
  const names = new Set(ps.map((q) => q.n));
  const flip = (q: Part): Part => ({
    ...q,
    p: [-q.p[0], q.p[1], q.p[2]],
    o: q.o && [-q.o[0], q.o[1], q.o[2]],
    r: q.r && [q.r[0], -q.r[1], -q.r[2]],
    a: q.a && (/A\d?$/.test(q.a) ? q.a.replace(/A(\d?)$/, 'B$1') : /B\d?$/.test(q.a) ? q.a.replace(/B(\d?)$/, 'A$1') : q.a),
    n: q.n && q.n + "'",
    par: q.par && (names.has(q.par) ? q.par + "'" : q.par),
    ap: (q.ap ?? 0) + ap || undefined,
  });
  return [...ps, ...ps.map(flip)];
}

/** A pair of eyes at height `y`, depth `z`. Pass the head's joint as `piv` so they turn with the head. */
export const eyes = (y: number, z: number, gap: number, c: number, e = 0, s = 0.09, piv?: [number, number, number]): Part[] => piv
  ? [{ s: [s, s, 0.04], p: piv, o: [-gap, y - piv[1], z - piv[2]], c, e, a: 'head' }, { s: [s, s, 0.04], p: piv, o: [gap, y - piv[1], z - piv[2]], c, e, a: 'head' }]
  : [{ s: [s, s, 0.04], p: [-gap, y, z], c, e, a: 'head' }, { s: [s, s, 0.04], p: [gap, y, z], c, e, a: 'head' }];

/** The sand-country fighters are people: dark eyes, and nothing on them glows (plan C.1 row 6). */
export const SAND_EYE = 0x3a2616;
