// Tone across blocks (docs/art/TEXTURES.md, Round 4). A ground tile's variants may be put in tone groups, which differ
// by broad areas of one ramp step; which group a cell shows is a smooth value noise of the block's position, computed
// in the chunk shader, so that uneven patches some 5 to 40 blocks across form on a field and on a cliff face alike,
// and inside a patch the cell's own hash picks among the group's variants. A variant marked rare is shown on about
// one cell in `rare`. The noise chooses pictures, it paints no texel.
import type { TileDef } from './map';

/** Lattice spacings of the eased octaves in blocks, and their weights: the broad patches and their lobes. Each is
 *  four hashes a fragment of a grouped tile; a third eased octave cost too much (TEXTURES.md R4.5). */
export const OCT: readonly (readonly [number, number])[] = [[30, 1], [12, 0.5]];
/** The ragged edge, for one hash: a value per square of CLUMP[0] blocks, not eased, of weight CLUMP[1]; each row of
 *  squares is set over by one block from the last, like a bond, so the squares never line up into a grid. */
export const CLUMP: readonly [number, number] = [2, 0.18];
const WSUM = OCT.reduce((a, o) => a + o[1], 0) + CLUMP[1];

/** What the chunk shader needs of a tile's tone: groups, variants per group, rare variants, one cell in `every`. */
export interface Tone { groups: number; per: number; rares: number; every: number }

/** The tone of a tile, or undefined if it declares no groups and no rare variant (it then picks as before). */
export function toneOf(d: TileDef): Tone | undefined {
  const rares = d.v.filter((v) => v.rare).length, grouped = d.v.filter((v) => !v.rare);
  if (!rares && !d.v.some((v) => v.g !== undefined)) return undefined;
  const groups = grouped.some((v) => v.g !== undefined) ? Math.max(...grouped.map((v) => v.g ?? 0)) + 1 : 1;
  return { groups, per: grouped.length / groups, rares, every: rares ? d.rare ?? 0 : 0 };
}

/** Everything wrong with a tile's groups and rarity: the layout the shader reads must hold exactly. */
export function toneErrors(name: string, d: TileDef): string[] {
  const t = toneOf(d);
  if (!t) return d.rare !== undefined ? [`${name}: rare ${d.rare} but no variant is marked rare`] : [];
  const bad: string[] = [], common = d.v.filter((v) => !v.rare);
  const firstRare = d.v.findIndex((v) => v.rare);
  if (firstRare >= 0 && firstRare < common.length) bad.push(`${name}: rare variants must come after every grouped one`);
  if (!common.length) bad.push(`${name}: no variant that is not rare`);
  if (d.v[0].rare || (d.v[0].g ?? 0) !== 0) bad.push(`${name}: v[0] must be in group 0 and not rare (icons show it)`);
  if (common.some((v) => v.g === undefined) && common.some((v) => v.g !== undefined)) bad.push(`${name}: every variant that is not rare needs its group`);
  let last = 0;
  for (const v of common) {
    const g = v.g ?? 0;
    if (g < last || g > last + 1) bad.push(`${name}: groups must be written in order 0, 1, 2 .. with no gap`);
    last = g;
  }
  if (!Number.isInteger(t.per)) bad.push(`${name}: ${common.length} grouped variants do not split into ${t.groups} groups of one size`);
  if (t.groups > 7 || t.per > 15 || t.rares > 7) bad.push(`${name}: at most 7 groups of 15 and 7 rare variants`);
  if (t.rares && (!Number.isInteger(d.rare) || d.rare! < 2 || d.rare! > 63)) bad.push(`${name}: rare must be a whole number from 2 to 63 (one cell in that many)`);
  if (common.some((v) => v.g !== undefined) && t.groups < 2) bad.push(`${name}: one group is no grouping; leave g out`);
  return bad;
}

/** The tone as the shader reads it in one float: groups + 8 per + 128 rares + 1024 every (0 for none). */
export function tonePacked(d: TileDef): number {
  const t = toneOf(d);
  return t ? t.groups + 8 * t.per + 128 * t.rares + 1024 * t.every : 0;
}

// The noise, as the shader computes it (CHUNK_FRAG in render/shaders.ts): a 32-bit hash of a lattice point and a
// seed (multiply, xor, multiply and the top bits: the cheapest that showed no rows or diagonals in the field), eased between lattice points. The block's position is first put on a plane, x + 0.6 y and z - 0.8 y, which
// keeps it two-dimensional and cheap while every axis face (a top and the sides of a cliff alike) still sees it vary
// both ways along the face, since no face's plane holds the one slant along which it is constant.
const hash = (x: number, y: number, s: number): number => {
  const h = Math.imul(Math.imul(x, 0x8da6b343) ^ Math.imul(y, 0xd8163841) ^ s, 0x2c1b3c6d) >>> 0;
  return (h >>> 8) / 16777216;
};
const ease = (t: number): number => t * t * (3 - 2 * t);
function vnoise(x: number, y: number, s: number): number {
  const ix = Math.floor(x), iy = Math.floor(y), fx = ease(x - ix), fy = ease(y - iy);
  const a = hash(ix, iy, s), b = hash(ix + 1, iy, s), c = hash(ix, iy + 1, s), d = hash(ix + 1, iy + 1, s);
  return a + (b - a) * fx + (c + (d - c) * fx - a - (b - a) * fx) * fy;
}
/** The seed of a tile's noise from its layer, so two tiles never share their patches. */
const seedOf = (layer: number): number => Math.imul(layer, 0x9e3779b9) >>> 0;
/** The raw noise at a block, 0..1 but not even: most of it lies near the middle. */
export function toneRaw(layer: number, x: number, y: number, z: number): number {
  const s = seedOf(layer), qx = x + 0.6 * y, qy = z - 0.8 * y;
  let v = 0;
  for (let k = 0; k < OCT.length; k++) v += OCT[k][1] * vnoise(qx / OCT[k][0], qy / OCT[k][0], (s ^ Math.imul(k, 0x5bd1e995)) >>> 0);
  const cy = Math.floor(qy / CLUMP[0]);
  v += CLUMP[1] * hash(Math.floor((qx + cy) / CLUMP[0]), cy, (s ^ 0x7f4a7c15) >>> 0);
  return v / WSUM;
}

/** The noise's median and steepness, measured once on a wide sample of positions and seeds: a logistic through its
 *  median and quartiles spreads it near evenly over 0..1, so that n groups share the ground near evenly. A table of
 *  knots read at a computed index spread it exactly, for a tenth of a millisecond more. */
export const SPREAD: readonly [number, number] = (() => {
  const v: number[] = [];
  for (let l = 0; l < 8; l++) for (let z = 0; z < 160; z++) for (let x = 0; x < 160; x++) v.push(toneRaw(l * 13 + 5, x * 3 + l * 911, (l * 7) % 40, z * 3 - l * 577));
  v.sort((a, b) => a - b);
  const at = (f: number): number => v[Math.floor(f * (v.length - 1))];
  return [+at(0.5).toFixed(4), +((2 * Math.log(3)) / (at(0.75) - at(0.25))).toFixed(3)];
})();
/** The noise spread evenly over 0..1. */
export const toneEven = (raw: number): number => 1 / (1 + Math.exp(-(raw - SPREAD[0]) * SPREAD[1]));

/**
 * The variant a cell shows, as the chunk shader picks it, for the gallery: the cell's block position, the tile's
 * layer and its tone, and two hashes of the cell in 0..1 (the variant hash and the rarity hash).
 */
export function toneVariant(t: Tone, layer: number, x: number, y: number, z: number, hv: number, hr: number): number {
  if (t.rares && hr * t.every < 1) return t.groups * t.per + Math.min(t.rares - 1, Math.floor(hr * t.every * t.rares));
  if (t.groups < 2) return Math.floor(hv * 512) % t.per;
  const u = toneEven(toneRaw(layer, x, y, z)) + (fract(hv * 61.7) - 0.5) * JITTER;
  const g = Math.max(0, Math.min(t.groups - 1, Math.floor(u * t.groups)));
  return g * t.per + (Math.floor(hv * 512) % t.per);
}
/** How far a cell's own hash moves it across a patch border: the border breaks into single cells, ragged, not smooth. */
export const JITTER = 0.06;
const fract = (v: number): number => v - Math.floor(v);
