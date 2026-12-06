// Tone across blocks (docs/art/TEXTURES.md, Round 4). A ground tile's variants may be put in tone groups, which differ
// by broad areas of one ramp step; which group a cell shows is read from a small repeating 3D table of patches, so
// that uneven patches some 5 to 40 blocks across form on a field and on a cliff face alike, and inside a patch the
// cell's own hash picks among the group's variants. A variant marked rare is shown on about one cell in `rare`.
// The table is made once at page start; it chooses pictures, it paints no texel.
import type { TileDef } from './map';

/** Side of the cubic table in cells; a cell is two blocks on each axis, so the patches repeat every 128 blocks while
 *  the table stays a quarter of a MiB. */
export const TONE = 64;
/** Lattice spacings of the octaves, in table cells (twice that in blocks), and their weights: the broad patches and
 *  their ragged edges. */
const OCTAVES: readonly [number, number][] = [[16, 1], [8, 0.55], [4, 0.3], [2, 0.16]];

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
  if (d.v.findIndex((v) => v.rare) < common.length) bad.push(`${name}: rare variants must come after every grouped one`);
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

let table: Uint8Array | undefined;

/**
 * The patch table, TONE cubed, one byte a cell: smooth noise that repeats every TONE cells on each axis, its values
 * spread evenly over 0..255 so that a tile of n groups gives each the same share of the ground.
 */
export function toneTable(): Uint8Array {
  if (table) return table;
  const N = TONE, raw = new Float32Array(N * N * N);
  let seed = 0x6d2b79f5;
  const rnd = (): number => { seed = (seed + 0x6d2b79f5) | 0; let t = seed; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  // each octave: random values on a lattice that wraps, eased between lattice points one axis at a time
  const ease = (t: number): number => t * t * (3 - 2 * t);
  for (const [step, w] of OCTAVES) {
    const L = N / step, lat = new Float32Array(L * L * L);
    for (let i = 0; i < lat.length; i++) lat[i] = rnd();
    const i0 = new Int32Array(N), i1 = new Int32Array(N), f = new Float32Array(N);
    for (let x = 0; x < N; x++) { i0[x] = Math.floor(x / step); i1[x] = (i0[x] + 1) % L; f[x] = ease((x % step) / step); }
    const ax = new Float32Array(L * L * N), ay = new Float32Array(L * N * N);
    for (let z = 0; z < L; z++) for (let y = 0; y < L; y++) for (let x = 0; x < N; x++) {
      const r = (z * L + y) * L;
      ax[(z * L + y) * N + x] = lat[r + i0[x]] + (lat[r + i1[x]] - lat[r + i0[x]]) * f[x];
    }
    for (let z = 0; z < L; z++) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const a = ax[(z * L + i0[y]) * N + x], b = ax[(z * L + i1[y]) * N + x];
      ay[(z * N + y) * N + x] = a + (b - a) * f[y];
    }
    for (let z = 0; z < N; z++) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const a = ay[(i0[z] * N + y) * N + x], b = ay[(i1[z] * N + y) * N + x];
      raw[(z * N + y) * N + x] += (a + (b - a) * f[z]) * w;
    }
  }
  // spread by rank through a histogram, so every byte value covers the same share of cells
  let lo = Infinity, hi = -Infinity;
  for (const v of raw) { lo = Math.min(lo, v); hi = Math.max(hi, v); }
  const B = 4096, hist = new Uint32Array(B), bin = (v: number): number => Math.min(B - 1, Math.floor(((v - lo) / (hi - lo)) * B));
  for (const v of raw) hist[bin(v)]++;
  const cum = new Float64Array(B);
  let run = 0;
  for (let i = 0; i < B; i++) { cum[i] = (run + hist[i] / 2) / raw.length; run += hist[i]; }
  table = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) table[i] = Math.min(255, Math.floor(cum[bin(raw[i])] * 256));
  return table;
}

/** Where a tile's patches lie in the table: the same table, shifted by the tile's layer, so two tiles never share them. */
export const toneShift = (layer: number): [number, number, number] => [(layer * 37) & (TONE - 1), (layer * 23) & (TONE - 1), (layer * 53) & (TONE - 1)];

/**
 * The variant a cell shows, as the chunk shader picks it, for the gallery: the cell's block position, the tile's
 * layer and its tone, and two hashes of the cell in 0..1 (the variant hash and the rarity hash).
 */
export function toneVariant(t: Tone, layer: number, x: number, y: number, z: number, hv: number, hr: number): number {
  if (t.rares && hr * t.every < 1) return t.groups * t.per + Math.min(t.rares - 1, Math.floor(hr * t.every * t.rares));
  const [ox, oy, oz] = toneShift(layer), m = TONE - 1, T = toneTable();
  const u = T[(((((z >> 1) + oz) & m) * TONE + (((y >> 1) + oy) & m)) * TONE) + (((x >> 1) + ox) & m)] / 256 + (fract(hv * 61.7) - 0.5) * JITTER;
  const g = Math.max(0, Math.min(t.groups - 1, Math.floor(u * t.groups)));
  return g * t.per + (Math.floor(hv * 512) % t.per);
}
/** How far a cell's own hash moves it across a patch border: the border breaks into single cells, ragged, not smooth. */
export const JITTER = 0.06;
const fract = (v: number): number => v - Math.floor(v);
