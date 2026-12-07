// The things family: every other drawn item icon (materials, bars, gems, remains, food, draughts, trinkets, kits),
// and the renderer that draws the block items from their block's tiles. The icons are written in the format of
// docs/art/TEXTURES.md section 3 (no heights, no kinds) and drawn by its section 8: one texel of root.0 round every
// silhouette, light from the top left, each thing drawn as what it is.
import { BLOCKS } from '../../data/blocks';
import { TILES, icon } from './map';
import { STEPS, entry, entryIndex, rampOf } from './ramps';

// ---- the block-icon renderer (docs/art/TEXTURES.md section 8) ----
//
// A block item is drawn from variant 0 of its block's tiles, as the tile families painted them: an iso cube (or a
// full-footprint slab) whose top face is the tile as painted, whose left face is each texel one step darker in its
// own ramp and whose right face is two steps darker, with root.0 round the outside of the whole; a block that is not
// a solid (a plant, a torch, a door, a liquid) is its tile laid flat, outlined. A face whose tile has no map yet is
// still read from the old painter's picture and shaded by multiplying, as before.

/** Steps of a ramp as named in a palette, light to dark (only the steps the palette has). */
const rampSteps = (ramp: string): string[] => STEPS.map((s) => `${ramp}.${s}`).filter((n) => entryIndex(n) !== undefined);
/** Kit colours that stand outside the slab ramps, each in its own short run, light to dark. */
const KIT_RUNS: readonly (readonly string[])[] = [
  ['ink.faded', 'ink'], ['blood.lt', 'blood', 'blood.dk'], ['ember.hi', 'ember.lt', 'ember', 'ember.dk'],
  ['growth.lt', 'growth', 'growth.dk'], ['arm.lt', 'arm', 'arm.dk'], ['rose.lt', 'rose.dk'], ['cyan.lt', 'cyan.dk'],
  ['violet.lt', 'violet.dk'],
];

/** The palette name n steps darker (negative: lighter) than `name` in the ramp it was named in, clamped at its ends. */
export function stepped(name: string, n: number): string {
  if (!n) return name;
  const { ramp, step } = rampOf(name);
  let run: readonly string[] | undefined, at = step;
  if (step >= 0) run = rampSteps(ramp);
  else {
    const canon = entry(name).name;
    run = KIT_RUNS.find((r) => r.includes(canon));
    at = run ? run.indexOf(canon) : -1;
  }
  if (!run || at < 0) return name;
  return run[Math.max(0, Math.min(run.length - 1, at + n))];
}

/** One texel of a face as the renderer needs it: rgb, covered, and tinted. */
interface Face { rgb(x: number, y: number, dark: number): [number, number, number] | null; tinted(x: number, y: number): boolean }

/** A face read from a tile's pixel map: dark steps darker per texel, in the texel's own ramp. */
function mapFace(name: string): Face | undefined {
  const d = TILES.get(name);
  if (!d) return undefined;
  const v = d.v[0], pal = d.pal;
  const nameOf = (ch: string): string => { const e = pal[ch]; return typeof e === 'string' ? e : e.c; };
  const tint = (ch: string): boolean => { const e = pal[ch]; return typeof e !== 'string' && !!e.tint; };
  const cache = new Map<string, [number, number, number]>();
  return {
    rgb(x, y, dark) {
      const ch = v.px[y][x];
      if (ch === '.') return null;
      const k = ch + dark;
      let c = cache.get(k);
      if (!c) { const [r, g, b] = entry(stepped(nameOf(ch), dark)).rgb; c = [r, g, b]; cache.set(k, c); }
      return c;
    },
    tinted: (x, y) => v.px[y][x] !== '.' && tint(v.px[y][x]),
  };
}

/** A face read from the old painter's picture (alpha below 128 on a solid block meant tinted; on others, coverage). */
function oldFace(px: Uint8ClampedArray, opaque: boolean, tintedBlock: boolean): Face {
  const shade = [1, 0.78, 0.58];
  return {
    rgb(x, y, dark) {
      const s = (y * 16 + x) * 4;
      if (!opaque && px[s + 3] < 110) return null;
      const k = shade[Math.min(2, Math.max(0, dark))] * (dark < 0 ? 1.15 : 1);
      return [px[s] * k, px[s + 1] * k, px[s + 2] * k];
    },
    tinted: (x, y) => tintedBlock && (!opaque || px[(y * 16 + x) * 4 + 3] < 128),
  };
}

const OUT = entry('root.0').rgb;

/**
 * Draw block `id` into `out`, a 32 by 32 RGBA cell. `h` is the block's solid height (1 a cube, below 1 a slab, 0 drawn
 * flat), `tint` the 0xrrggbb its tinted texels are multiplied by, `old` the old painter's picture of a tile.
 */
export function drawBlockIcon(id: number, h: number, tint: number, out: Uint8ClampedArray, old: (name: string) => Uint8ClampedArray): void {
  const b = BLOCKS[id], opaque = b.mat === 'opaque';
  const face = (f: number): Face => mapFace(b.faces[f]) ?? oldFace(old(b.faces[f]), opaque, !!b.tint);
  const tr = (tint >> 16) & 255, tg = (tint >> 8) & 255, tb = tint & 255;
  const put = (x: number, y: number, fc: Face, u: number, v: number, dark: number, buf = out, w = 32): void => {
    u = Math.min(15, u | 0); v = Math.min(15, v | 0);
    const c = fc.rgb(u, v, dark);
    if (!c) return;
    const d = (y * w + x) * 4, t = b.tint && fc.tinted(u, v);
    buf[d] = t ? (c[0] * tr) / 255 : c[0]; buf[d + 1] = t ? (c[1] * tg) / 255 : c[1]; buf[d + 2] = t ? (c[2] * tb) / 255 : c[2];
    buf[d + 3] = 255;
  };
  if (!h) {
    // flat: the tile at two pixels a texel, outlined a texel wide like a drawn icon
    const t = face(0), solid = (x: number, y: number): boolean => x >= 0 && y >= 0 && x < 16 && y < 16 && (b.shape === 'liquid' || t.rgb(x, y, 0) !== null);
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
      const ring = !solid(x, y) && (solid(x - 1, y) || solid(x + 1, y) || solid(x, y - 1) || solid(x, y + 1));
      for (let k = 0; k < 4; k++) {
        const px = x * 2 + (k & 1), py = y * 2 + (k >> 1), d = (py * 32 + px) * 4;
        if (solid(x, y)) put(px, py, t, x, y, 0);
        else if (ring) { out[d] = OUT[0]; out[d + 1] = OUT[1]; out[d + 2] = OUT[2]; out[d + 3] = 255; }
      }
    }
    return;
  }
  // iso cube, or a slab of height h whose top face is lowered and whose sides are cut short. Drawn at sixteen pixels a
  // side and shown at two screen pixels a pixel like every drawn icon, each face is not the whole tile squeezed in (that
  // halved its texels and turned every tile to speckle) but a window of seven by seven texels cut from it at one texel a
  // pixel, where the tile says most of what it is: the seams of planks, the mouth of a furnace, the cut of an altar.
  // The cube is laid on whole pixels: a top diamond 14 wide and 7 tall stepping two across for one down, two side faces
  // of 7 columns, the outline round it on the tile's outer ring.
  const top = face(2), left = face(4), right = face(0), S = new Uint8ClampedArray(16 * 16 * 4);
  const wt = cropOf(b.faces[2], 'top'), wl = cropOf(b.faces[4], h < 1 ? 'slab' : 'side'), wr = cropOf(b.faces[0], h < 1 ? 'slab' : 'side');
  const lift = Math.round(7 * (1 - h)), V = 7 - lift;
  // a see-through face (glass) keeps a body on a dark slot: an empty texel takes the face's palest colour four steps darker
  const through = !opaque ? palest(b.faces[2]) : null;
  const putT = (x: number, y: number, fc: Face, u: number, v: number, dark: number, name: string): void => {
    put(x, y, fc, u, v, dark, S, 16);
    if (through && !S[(y * 16 + x) * 4 + 3]) {
      const [r, g, bb] = entry(stepped(through, 4 + dark)).rgb, d = (y * 16 + x) * 4;
      S[d] = r; S[d + 1] = g; S[d + 2] = bb; S[d + 3] = 255;
    }
    void name;
  };
  for (let y = 1; y <= 14; y++) for (let x = 1; x <= 14; x++) {
    const ty = y - lift, half = x <= 7 ? x : 15 - x; // half: 1 at the outer columns, 7 at the middle two
    const rowTop = 4 - ((half - 1) >> 1), rowBot = 4 + ((half - 1) >> 1); // rows of the top diamond in this column
    if (ty >= rowTop && ty <= rowBot) {
      const px = x + 0.5 - 8, py = ty + 0.5 - 1, A = (px / 7 + py / 3.5) / 2, B = (py / 3.5 - px / 7) / 2;
      const i = Math.max(0, Math.min(6, Math.floor(A * 7))), j = Math.max(0, Math.min(6, Math.floor(B * 7)));
      putT(x, y, top, wt[0] + i, wt[1] + j, 0, b.faces[2]);
    } else if (ty > rowBot && ty <= rowBot + V) {
      const j = ty - rowBot - 1 + (7 - V);
      if (x <= 7) putT(x, y, left, wl[0] + x - 1, wl[1] + j, 1, b.faces[4]);
      else putT(x, y, right, wr[0] + x - 8, wr[1] + j, 2, b.faces[0]);
    }
  }
  ring(S);
  for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) {
    const s = (((y >> 1) << 4) | (x >> 1)) << 2, d = (y * 32 + x) << 2;
    out[d] = S[s]; out[d + 1] = S[s + 1]; out[d + 2] = S[s + 2]; out[d + 3] = S[s + 3];
  }
}

/** The palest colour a tile's variant 0 is drawn in, by palette name. */
function palest(name: string): string | null {
  const d = TILES.get(name);
  if (!d) return null;
  let best: string | null = null, bl = -1;
  for (const row of d.v[0].px) for (const ch of row) {
    if (ch === '.') continue;
    const e = d.pal[ch], n = typeof e === 'string' ? e : e.c, l = lum(...entry(n).rgb);
    if (l > bl) { bl = l; best = n; }
  }
  return best;
}

/** Where a face's window is cut from, by tile name, where the search below would pick a weaker place. */
const CROP: Readonly<Record<string, readonly [number, number]>> = {
  // glass from its corner, so its frame runs along the cube's edges and a streak crosses each face
  glass: [0, 0],
};

/**
 * The window of seven by seven texels of a tile's variant 0 that a block icon shows on one face: the one with the most
 * drawn edges in it and the most of the tile's rarer colours (a mark, a mouth, a seam), a little nearer the middle on a
 * tie. A side face keeps its top rows (a turf fringe, a lid) when they hold a colour the rest of the tile does not; a
 * slab's side is cut from the bottom of its tile, where the slab is drawn.
 */
function cropOf(name: string, as: 'top' | 'side' | 'slab'): readonly [number, number] {
  const fixed = CROP[name];
  if (fixed) return fixed;
  const d = TILES.get(name);
  if (!d) return [4, as === 'slab' ? 9 : 4];
  const px = d.v[0].px, pal = d.pal;
  const L = (ch: string): number => { if (ch === '.') return -1; const e = pal[ch]; const [r, g, b] = entry(typeof e === 'string' ? e : e.c).rgb; return lum(r, g, b); };
  const lv: number[][] = px.map((row) => [...row].map(L));
  const freq = new Map<string, number>();
  for (const row of px) for (const ch of row) freq.set(ch, (freq.get(ch) ?? 0) + 1);
  // a texel says more the rarer its colour in the tile and the further that colour is from the tile's main one
  let dom = '.', dn = 0;
  for (const [ch, n] of freq) if (ch !== '.' && n > dn) { dom = ch; dn = n; }
  const LD = L(dom), worth = new Map<string, number>();
  for (const [ch, n] of freq) worth.set(ch, ch === '.' ? 0 : 40 * Math.max(0, 1 - n / 40) * Math.min(1, Math.abs(L(ch) - LD) / 80) ** 2);
  let best: [number, number] = [4, 4], bestS = -1e9;
  const ys = as === 'slab' ? [9] : [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];
  for (const oy of ys) for (let ox = 0; ox <= 9; ox++) {
    let s = 0;
    for (let j = 0; j < 7; j++) for (let i = 0; i < 7; i++) {
      const a = lv[oy + j][ox + i];
      if (i < 6) s += Math.min(15, Math.abs(a - lv[oy + j][ox + i + 1]));
      if (j < 6) s += Math.min(15, Math.abs(a - lv[oy + j + 1][ox + i]));
      s += worth.get(px[oy + j][ox + i]) ?? 0;
    }
    s -= 6 * Math.hypot(ox - 4.5, oy - 4.5);
    if (s > bestS) { bestS = s; best = [ox, oy]; }
  }
  if (as === 'side') {
    // a fringe along the top of a side tile: rows 0 and 1 hold colours rare below them
    let fr = 0;
    for (let j = 0; j < 2; j++) for (let i = 0; i < 16; i++) if (!px.slice(4).some((r) => r.includes(px[j][i]))) fr++;
    if (fr >= 8) best = [best[0], 0];
  }
  return best;
}

/**
 * root.0 round the silhouette: every drawn pixel that touches the outside (a hole inside, as in leaves or glass,
 * is not the outside) becomes the outline, so the cube keeps its size in the cell.
 */
function outline(out: Uint8ClampedArray, N = 32): void {
  const M = N * N, outside = new Uint8Array(M), stack: number[] = [];
  for (let i = 0; i < N; i++) stack.push(i, (N - 1) * N + i, i * N, i * N + N - 1);
  while (stack.length) {
    const p = stack.pop()!;
    if (outside[p] || out[p * 4 + 3]) continue;
    outside[p] = 1;
    const x = p % N, y = (p / N) | 0;
    if (x > 0) stack.push(p - 1);
    if (x < N - 1) stack.push(p + 1);
    if (y > 0) stack.push(p - N);
    if (y < N - 1) stack.push(p + N);
  }
  const edge: number[] = [];
  for (let p = 0; p < M; p++) {
    if (!out[p * 4 + 3]) continue;
    const x = p % N, y = (p / N) | 0;
    if (x === 0 || y === 0 || x === N - 1 || y === N - 1 || outside[p - 1] || outside[p + 1] || outside[p - N] || outside[p + N]) edge.push(p);
  }
  for (const p of edge) { out[p * 4] = OUT[0]; out[p * 4 + 1] = OUT[1]; out[p * 4 + 2] = OUT[2]; }
  rim(out, edge, N);
}

/** root.0 on every empty pixel beside the cube (not in a hole of it), so its faces keep every pixel they were laid on. */
function ring(out: Uint8ClampedArray, N = 16): void {
  const M = N * N, outside = new Uint8Array(M), stack: number[] = [];
  for (let i = 0; i < N; i++) stack.push(i, (N - 1) * N + i, i * N, i * N + N - 1);
  while (stack.length) {
    const p = stack.pop()!;
    if (outside[p] || out[p * 4 + 3]) continue;
    outside[p] = 1;
    const x = p % N, y = (p / N) | 0;
    if (x > 0) stack.push(p - 1);
    if (x < N - 1) stack.push(p + 1);
    if (y > 0) stack.push(p - N);
    if (y < N - 1) stack.push(p + N);
  }
  const edge: number[] = [], solid = (x: number, y: number): boolean => x >= 0 && y >= 0 && x < N && y < N && out[(y * N + x) * 4 + 3] > 0;
  for (let p = 0; p < M; p++) {
    if (!outside[p]) continue;
    const x = p % N, y = (p / N) | 0;
    if (solid(x - 1, y) || solid(x + 1, y) || solid(x, y - 1) || solid(x, y + 1)) edge.push(p);
  }
  for (const p of edge) { out[p * 4] = OUT[0]; out[p * 4 + 1] = OUT[1]; out[p * 4 + 2] = OUT[2]; out[p * 4 + 3] = 255; }
  rim(out, edge, N);
}

const lum = (r: number, g: number, b: number): number => r * 0.3 + g * 0.59 + b * 0.11;
const RIM_TOP = entry('root.4').rgb, RIM_SIDE = entry('root.3').rgb, DARK = lum(...entry('root.3').rgb);

/**
 * A dark block (the root, black glass, charred wood, the great stones) drawn in root.1 and root.2 inside a root.0
 * outline on a root.3 slot cannot be told from its outline. Its lit side, the texels just inside the outline on the
 * top and the left, is lifted to a rim of root.4 along the top face and root.3 down the left, as a low light would
 * catch it; the shade side is left to the outline.
 */
function rim(out: Uint8ClampedArray, edge: number[], N = 32): void {
  const M = N * N, isEdge = new Uint8Array(M);
  for (const p of edge) isEdge[p] = 1;
  let sum = 0, n = 0;
  for (let p = 0; p < M; p++) if (out[p * 4 + 3] && !isEdge[p]) { sum += lum(out[p * 4], out[p * 4 + 1], out[p * 4 + 2]); n++; }
  if (!n || sum / n >= DARK) return;
  const lift: [number, readonly number[]][] = [];
  for (let p = 0; p < M; p++) {
    if (!out[p * 4 + 3] || isEdge[p]) continue;
    const x = p % N, y = (p / N) | 0;
    const above = y > 0 && isEdge[p - N], left = x > 0 && isEdge[p - 1];
    if (!above && !left) continue;
    const c = above && y < N / 2 ? RIM_TOP : RIM_SIDE;
    if (lum(out[p * 4], out[p * 4 + 1], out[p * 4 + 2]) < lum(c[0], c[1], c[2])) lift.push([p, c]);
  }
  for (const [p, c] of lift) { out[p * 4] = c[0]; out[p * 4 + 1] = c[1]; out[p * 4 + 2] = c[2]; }
}

// ---- materials ----

// A stick split from a plank: two texels of timber on the diagonal, its upper end split pale where it
// parted along the grain, a side twig left on it and a knot near the foot.
icon('stick', {
  pal: { K: 'root.0', d: 'timber.dk', f: 'timber.face', h: 'timber.hi', l: 'timber.lt', s: 'timber.sh' },
  px: [
    '................',
    '............KK..',
    '...........KlhK.',
    '..........KlflK.',
    '.........KlfsK..',
    '....K...KlfsK...',
    '...KfK.KlfsK....',
    '....KfKlfsK.....',
    '.....KlfsK......',
    '....KlfsK.......',
    '...KlfdsK.......',
    '..KlfsKK........',
    '.KlfsK..........',
    '.KfsK...........',
    '..KK............',
    '................',
  ],
});

// A hank of plant fibre twisted into a short rope and laid on the diagonal, the twist showing as slanted turns down
// its length, both ends frayed out into loose strands going two ways.
icon('fiber', {
  pal: { K: 'root.0', a: 'sap.sh', b: 'straw.face', c: 'straw.lt', d: 'straw.sh' },
  px: [
    '.........KaKcKKK',
    '..........KbbKbc',
    '...........KKbKK',
    '..........KK.Kdb',
    '.........KcbK.KK',
    '........KbcbdK..',
    '.......KbdcdK...',
    '......KcbdbK....',
    '.....KbcbdK.....',
    '....KbdcdK......',
    '...KcbdbK.......',
    'KK.KcbdK........',
    'bdK.KdK.........',
    'KbbK.K..........',
    'bbdK............',
    'KKKaK...........',
  ],
});

// A tanned hide stretched flat: the leg tabs at the four corners, the neck at the top, a line down the
// spine where it was cut open, the skin side pale and lit from the top left.
icon('hide', {
  pal: { K: 'root.0', d: 'clay.dk', f: 'clay.face', l: 'clay.lt', p: 'clay.pit', s: 'clay.sh' },
  px: [
    '................',
    '..KK...KK...KK..',
    '.KllK.KlfK.KlfK.',
    '.KlflKlfffKlfsK.',
    '..KlffffffffsK..',
    '..KlffffsffffsK.',
    '.KlfffffsfffffsK',
    '.KlffffffsffffdK',
    '..KffffffsfffddK',
    '..KlfffffsffdpdK',
    '.KlffffffsfdpdK.',
    '.KfffffffffdpdK.',
    '.KffsKffsddpdK..',
    '.KfsK.KfsKddK...',
    '..KK...KK.KK....',
    '................',
  ],
});

// A long bone left in the pot: a straight shaft on the diagonal and a double knuckle at each end, the
// upper sides lit.
icon('bone', {
  pal: { K: 'root.0', f: 'clay.face', h: 'clay.hi', l: 'clay.lt', s: 'clay.sh' },
  px: [
    '..........KK....',
    '.........KlfKK..',
    '........KlhfflK.',
    '.........KlfflsK',
    '........KlfffssK',
    '.......KlfssKsK.',
    '......KlfsKK.K..',
    '.....KlfsK......',
    '....KlfsK.......',
    '..KKlfsK........',
    '.KlflfsK........',
    'KlhffsK.........',
    '.KlffsK.........',
    '.KlfssK.........',
    '..KssK..........',
    '...KK...........',
  ],
});

// A folded square of Crystal Fiber: a twill of fibre in straw, the cut line laid through it in pale blue,
// the top corner turned back to show the lighter back of the cloth.
icon('weave', {
  pal: { A: 'aether.lt', F: 'straw.lt', K: 'root.0', L: 'straw.hi', d: 'straw.dk', f: 'straw.face', l: 'straw.lt', s: 'straw.sh' },
  px: [
    '................',
    '...........KK...',
    '..KKKKKKKKKllK..',
    '.KllllllllKlflK.',
    '.KlffsffsfLLffK.',
    '.KlfsffsffsFLfK.',
    '.KlsffsffsfAsfK.',
    '.KlffsffsfAfffK.',
    '.KlfsffsfAffsfK.',
    '.KlsffsfAffsfsK.',
    '.KlffsfAffsffsK.',
    '.KlfsfAffsffssK.',
    '.KlsfAffsffsfsK.',
    '.KfssssssssssdK.',
    '..KKKKKKKKKKKK..',
    '................',
  ],
});

// A lump of coal broken from the seam: a top plane catching the light along its outer edge, a front plane and a
// shaded right plane meeting at sharp edges, one glint on the fresh break.
icon('coal', {
  pal: { K: 'root.0', a: 'root.1', b: 'root.2', c: 'root.3', d: 'root.4', e: 'stone.lt' },
  px: [
    '................',
    '................',
    '........KK......',
    '......KKddK.....',
    '....KKddccdK....',
    '...KddcccccdK...',
    '..KdcceccccdbK..',
    '.KdcccccccdbbdK.',
    '.KdccccccdbbbaK.',
    'KdccccccdbbbbaK.',
    'KdcccccdbbbbaaK.',
    '.KdddddbbbbaaaK.',
    '.KbbbbbbbaaaaK..',
    '..KbbbbbaaaaK...',
    '...KKbbbaaKK....',
    '.....KKKKK......',
  ],
});

// A flake of flint struck from a nodule: the striking platform low on the left with the bulb swelling under it,
// a ridge down its back between a lit facet and a dark one, its long edges sharp and lit along the upper left.
icon('flint', {
  pal: { K: 'root.0', a: 'stone.dk', b: 'stone.face', c: 'stone.hi', d: 'stone.lt', e: 'stone.pit', f: 'stone.sh' },
  px: [
    '................',
    '...........KK...',
    '.........KKcdK..',
    '........KcdffbK.',
    '.......KdffffabK',
    '......KdffffaabK',
    '.....KdffffaaabK',
    '....KdffffaaaabK',
    '...KdfffbaaaaaeK',
    '..KdffffbaaaaeK.',
    '.KdfffbbbaaaeK..',
    'KdffbbbbbaaeK...',
    'KdfbffbbaaeK....',
    '.KddffffbaeK....',
    '..KeeeeeeeK.....',
    '...KKKKKKK......',
  ],
});

// A grouse feather on the diagonal: a pale shaft down its middle ending in a bare quill, the barbs slanting toward
// the tip on both sides, the upper vane lit and the lower a step darker, a gap where the barbs have parted.
icon('feather', {
  pal: { K: 'root.0', a: 'clay.dk', b: 'clay.face', c: 'clay.lt', d: 'clay.sh', e: 'salt' },
  px: [
    '................',
    '...........KKK..',
    '.........KKbbcK.',
    '........KdbbcdK.',
    '.......KKdbcdK..',
    '......KbbbcdddK.',
    '.....KdbbcdddK..',
    '....KbdbcdaaaK..',
    '....KbbcddddK...',
    '....KbcddddK....',
    '....KcdaaaK.....',
    '...KeKdKdK......',
    '..KeK.K.K.......',
    '.KeK............',
    '..K.............',
    '................',
  ],
});

// Ember Dust in a steep little heap, the dust an Angar forms round: dark red grit with bright grains in it
// and two sparks rising off the top.
icon('ember_dust', {
  pal: { K: 'root.0', L: 'ember.lt', d: 'cinder.dk', f: 'cinder.face', l: 'cinder.lt', s: 'cinder.sh' },
  px: [
    '................',
    '................',
    '........K.......',
    '.......KLK......',
    '......KLLKK.....',
    '.......KKKlK....',
    '......KlfKK.....',
    '.....KlffsK.....',
    '....KlfLfssK....',
    '...KlfffsfssK...',
    '..KlffsfffLssK..',
    '..KfLfffssfsdK..',
    '.KlfffssffsssdK.',
    '.KfffsssssddddK.',
    '..KKKKKKKKKKKK..',
    '................',
  ],
});

// Moth Dust shed by a Salaha: a low drift of lilac powder in two humps spread wide on the flat, lit on its upper left,
// a few scales in it catching the light.
icon('moth_dust', {
  pal: { K: 'root.0', a: 'salt', b: 'umbra.dk', c: 'umbra.face', d: 'umbra.hi', e: 'umbra.lt', f: 'umbra.sh' },
  px: [
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
    '........KK......',
    '...KK..KdeK.....',
    '..KeeKKdeecKK...',
    '.KdeecdeacccfK..',
    'KdecceeeccbccfK.',
    'deccbcaccccbfffK',
    'eccccccbccccffff',
    'KfffbfffffbffffK',
    '.KKKKKKKKKKKKKK.',
  ],
});

// A plate of Stone Scale: a broad scale grown from the stone a Silahadak ate, its growth ridges curving
// across it, lit along their upper rims, and its lower edge chipped.
icon('chitin', {
  pal: { K: 'root.0', d: 'stone.dk', f: 'stone.face', l: 'stone.lt', s: 'stone.sh' },
  px: [
    '................',
    '.....KKKKKK.....',
    '...KKllllllK....',
    '..KllfffffflK...',
    '.KlfflllllffsK..',
    '.KlflfffffflfsK.',
    '.KlffllllllffsK.',
    '.KlfflffffflfsK.',
    '.KsffflllllfssK.',
    '..KsffffffffsK..',
    '..KdssfffffsdK..',
    '...KddsfffsdK...',
    '....KddsfsdK....',
    '.....KKddKK.....',
    '.......KK.......',
    '................',
  ],
});

// ---- bars ----

// A bar of iron: an ingot seen from above the front, its top face two deep and lit, the front in the face
// step with the smith's stamp, the right end and the foot in shade.
icon('iron_bar', {
  pal: { K: 'root.0', d: 'iron.dk', f: 'iron.face', h: 'iron.hi', l: 'iron.lt', s: 'iron.sh' },
  px: [
    '................',
    '................',
    '................',
    '................',
    '....KKKKKKKKKK..',
    '...KhlllllllllK.',
    '..KlllllllllllK.',
    '..KffffffffffsK.',
    '..KffdddfffffsK.',
    '..KffffffffffsK.',
    '..KssssssssssdK.',
    '...KKKKKKKKKKK..',
    '................',
    '................',
    '................',
    '................',
  ],
});

// A bar of gold, short and deep, its corners gone soft under the hammer and a dent in its top; the stamp
// sits low on the front.
icon('gold_bar', {
  pal: { K: 'root.0', d: 'gold.dk', f: 'gold.face', h: 'gold.hi', l: 'gold.lt', s: 'gold.sh' },
  px: [
    '................',
    '................',
    '................',
    '.....KKKKKKK....',
    '....KhllllllK...',
    '...KlllllflllK..',
    '...KlllllllllsK.',
    '...KfffffffffsK.',
    '...KfffffffffsK.',
    '...KfffffffffsK.',
    '...KfsssfffffsK.',
    '....KsssssssdK..',
    '.....KKKKKKKK...',
    '................',
    '................',
    '................',
  ],
});

// A bar of Jalit, long and heavy, dark through: its top in the face step, its front in shade, and the
// edge between them still hot from the furnace.
icon('cinder_bar', {
  pal: { K: 'root.0', d: 'cinder.dk', f: 'cinder.face', l: 'cinder.lt', p: 'cinder.pit', s: 'cinder.sh' },
  px: [
    '................',
    '................',
    '................',
    '................',
    '................',
    '....KKKKKKKKKK..',
    '...KffffffffffK.',
    '..KfffffffffffK.',
    '.KllllllllllldK.',
    '.KssssssssssddK.',
    '.KssdddsssssddK.',
    '.KssssssssssddK.',
    '.KdddddddddddpK.',
    '..KKKKKKKKKKKK..',
    '................',
    '................',
  ],
});

// A bar of Antar, cast hollow: seen from its end, a tube whose lit rim rings the dark bore, the body running back
// to the right with its top lit and a stamp on its side.
icon('umbrite_bar', {
  pal: { K: 'root.0', h: 'umbra.hi', l: 'umbra.lt', f: 'umbra.face', s: 'umbra.sh', d: 'umbra.dk', p: 'umbra.pit' },
  px: [
    '................',
    '................',
    '................',
    '................',
    '......KKKKKKK...',
    '...KKKllllllK...',
    '..KhllKllllllK..',
    '..KlppfKffffsK..',
    '..KlppsKfddfsK..',
    '..KfssdKffffsK..',
    '..KsdddKssssdK..',
    '...KKKKKKKKKK...',
    '................',
    '................',
    '................',
    '................',
  ],
});

// A bar of Tala, longer and thinner than any other, its ends drawn out to hard points; a short stamp near
// the left end.
icon('noctrium_bar', {
  pal: { K: 'root.0', d: 'noct.dk', f: 'noct.face', h: 'noct.hi', l: 'noct.lt', s: 'noct.sh' },
  px: [
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
    '...KKKKKKKKKKK..',
    '..KhllllllllllK.',
    '.KllllllllllllfK',
    'KlffffffffffffsK',
    '.KffsssfffffssK.',
    '..KsssssssssdK..',
    '...KKKKKKKKKK...',
    '................',
    '................',
    '................',
  ],
});

// A bar of Akas, long and light: a slot is sunk along its front so the bar weighs less, its floor in shade and its lower lip catching the light, and the top is
// lit pale.
icon('aether_bar', {
  pal: { K: 'root.0', d: 'aether.dk', f: 'aether.face', h: 'aether.hi', l: 'aether.lt', s: 'aether.sh' },
  px: [
    '................',
    '................',
    '................',
    '................',
    '...KKKKKKKKKKK..',
    '..KhllllllllllK.',
    '.KlllllllllllllK',
    '.KffffffffffffsK',
    '.KffsdddddsfffsK',
    '.KffflllllffffsK',
    '.KfdddfffffffssK',
    '.KssssssssssssdK',
    '..KKKKKKKKKKKKK.',
    '................',
    '................',
    '................',
  ],
});

// A bar of Patik with the crystal showing through it: a pale spire of crystal set slantwise across the
// front and breaking out above the top.
icon('prism_bar', {
  pal: { K: 'root.0', d: 'prism.dk', f: 'prism.face', h: 'prism.hi', l: 'prism.lt', p: 'prism.pit', s: 'prism.sh' },
  px: [
    '................',
    '................',
    '.........KK.....',
    '........KhlK....',
    '....KKKKKlsKKK..',
    '...KffffKlsfffK.',
    '..KfffffflsfffK.',
    '..KssssslsssssK.',
    '..KsssslssssddK.',
    '..KssslsssssssK.',
    '..KshlsddssssdK.',
    '..KdddddddddpdK.',
    '...KKKKKKKKKKK..',
    '................',
    '................',
    '................',
  ],
});

// A bar of Gahan, the hardest metal worked, long and low: two pieces forged into one with the seam across its
// middle, its top edge ground to a bevel, a pale vein of the lees run through it.
icon('eclipse_bar', {
  pal: { K: 'root.0', d: 'eclipse.dk', f: 'eclipse.face', h: 'eclipse.hi', l: 'eclipse.lt', s: 'eclipse.sh', p: 'eclipse.pit' },
  px: [
    '................',
    '................',
    '................',
    '................',
    '................',
    '..KKKKKKKKKKK...',
    '.KhllllslllllK..',
    '.KfffffsfffffsK.',
    '.KflffpsfffffsK.',
    '.KffllfsffllfsK.',
    '.KsssssdssssssK.',
    '..KKKKKKKKKKKK..',
    '................',
    '................',
    '................',
    '................',
  ],
});

// ---- gems ----

// Hirak, the clear gem of the deep rock, cleaved flat: a tilted tablet whose top shows two cleavage
// planes, its thickness dark along the lower edges.
icon('lumenite', {
  pal: { K: 'root.0', d: 'lumen.dk', f: 'lumen.face', h: 'lumen.hi', l: 'lumen.lt', s: 'lumen.sh' },
  px: [
    '................',
    '................',
    '................',
    '.......KK.......',
    '......KhlK......',
    '.....KllllKK....',
    '....KllllfffKK..',
    '...KlllfffffffK.',
    '..KllffffffffdK.',
    '.KffffffffffdK..',
    '.KssfffffffdK...',
    '..KKssffffdK....',
    '....KKssfdK.....',
    '......KsdK......',
    '.......KK.......',
    '................',
  ],
});

// A piece of crystal grown as a spire: six-sided, its left facet lit, its point up and a little to the
// right, its foot broken off flat.
icon('mana_crystal', {
  pal: { K: 'root.0', d: 'arm.dk', f: 'arm', h: 'aether.hi', l: 'arm.lt', p: 'aether.pit' },
  px: [
    '........K.......',
    '.......KhK......',
    '......KhlK......',
    '......KllfK.....',
    '.....KlllffK....',
    '.....KllffdK....',
    '....KlllffdK....',
    '....KllfffddK...',
    '....KllfffddK...',
    '...KlllfffddK...',
    '...KllffffddK...',
    '...KllffffddK...',
    '...KllffffddK...',
    '...KppppppppK...',
    '....KKKKKKKK....',
    '................',
  ],
});

// A shard: a splinter of a Sakal, thin and uneven, broken square at the foot and to a sharp point at the
// top, a lit edge along its upper side.
icon('shard', {
  pal: { K: 'root.0', f: 'aether.face', l: 'aether.lt', s: 'aether.sh' },
  px: [
    '.............K..',
    '............KlK.',
    '...........KlfK.',
    '..........KlfsK.',
    '.........KllfsK.',
    '........KlffsK..',
    '.......KlffsK...',
    '......KlfssK....',
    '......KlfsK.....',
    '.....KlffsK.....',
    '....KlfssK......',
    '...KlffsK.......',
    '...KlfsK........',
    '..KlfsK.........',
    '..KssK..........',
    '...KK...........',
  ],
});

// Ratan Remains: a set cluster of crystal, three spires grown out of one foot, the middle one tallest,
// each lit on its left facet.
icon('prism_heart', {
  pal: { K: 'root.0', d: 'prism.dk', f: 'prism.face', h: 'prism.hi', l: 'prism.lt', s: 'prism.sh' },
  px: [
    '................',
    '........K.......',
    '.......KhK......',
    '......KlfK......',
    '..K...KlfsK.....',
    '.KlK..KlfsK..K..',
    '.KlfK.KlfsK.KfK.',
    '.KlfsKKlfsKKlfsK',
    '..KlfsKlfsKlfsK.',
    '..KlfsslfsslfsK.',
    '...KlfslfsllfsK.',
    '...KlfslfslfsK..',
    '...KdssssssssdK.',
    '....KddddddddK..',
    '.....KKKKKKKK...',
    '................',
  ],
});

// Nihan Remains: a broken piece of its dressed housing, the first comers' tooling on the dressed face, and at
// the break the set lees of its middle, bright as an ember.
icon('cairn_heart', {
  pal: { E: 'ember.lt', H: 'ember.hi', K: 'root.0', d: 'stone.dk', e: 'ember', f: 'stone.face', l: 'stone.lt', s: 'stone.sh' },
  px: [
    '................',
    '.....KKKKKK.....',
    '...KKllllllKKK..',
    '..KllllllllllsK.',
    '.KlflllllllllK..',
    '.KfsffffffEeK...',
    '.KfffsffffEHsK..',
    '.KffffffsEHEesK.',
    '.KfsffffEHeKsK..',
    '.KfffsffEeK.K...',
    '.KffffsfeesK....',
    '.KfffffseessK...',
    '..KssssdddddK...',
    '...KKKKKKKKK....',
    '................',
    '................',
  ],
});

// Ratan Crystal, denser than any crystal cut: a double point, its upper facets lit, its lower facets
// sunk deep in shade below the girdle.
icon('prism_core', {
  pal: { K: 'root.0', d: 'prism.dk', f: 'prism.face', h: 'prism.hi', l: 'prism.lt', p: 'prism.pit', s: 'prism.sh' },
  px: [
    '................',
    '.......K........',
    '......KlK.......',
    '.....KlhfK......',
    '....KllffsK.....',
    '...KlllffssK....',
    '..KllllfffssK...',
    '.KlllllffffddK..',
    '.KsssssddddppK..',
    '..KssssdddppK...',
    '...KsssddppK....',
    '....KssdppK.....',
    '.....KsdpK......',
    '......KpK.......',
    '.......K........',
    '................',
  ],
});

// A Crystal Jar: the crystal that grew in a clay pot, three spires stood up out of its mouth, each cut in three
// faces, lit, mid and shade, with a glint at the tallest tip; the pot's rim lit along the front.
icon('pot_crystal', {
  pal: { K: 'root.0', h: 'aether.hi', l: 'arm.lt', f: 'arm', d: 'arm.dk', C: 'brick.lt', B: 'brick.face', b: 'brick.sh' },
  px: [
    '................',
    '.......KK.......',
    '......KhlK......',
    '......KlfdK.....',
    '..KK..KlfdK.....',
    '.KldK.KlfdK.KK..',
    '.KlfdKKlfdK.Kld.',
    '..KlfdKlfdK.Klf.',
    '..KlfdKlfdKlfdK.',
    '...KlfKlfdKlfdK.',
    '..KCCCCCCCCCCCK.',
    '..KBBBBBBBBBBbK.',
    '...KBBBBBBBBbK..',
    '...KbBBBBBBbbK..',
    '....KKKKKKKKK...',
    '................',
  ],
});

// ---- remains raw ----

// Gel: a slab of the slime's stuff that sags as it lies, lit wet along its top, thinning to drips at its
// foot.
icon('gel', {
  pal: { K: 'root.0', a: 'sap.face', b: 'sap.hi', c: 'sap.lt', d: 'sap.sh' },
  px: [
    '................',
    '................',
    '................',
    '.....KKKK.......',
    '...KKccccKK.....',
    '..KcbbccaaaK....',
    '.KcbcaaaaaaaK...',
    '.KcaaaaaaaaaaK..',
    'KcaaaaaaaaaaadK.',
    'KcaaaaaaaaadddK.',
    '.KdaaaadddddddK.',
    '..KdddddKdddKdK.',
    '...KKddK.KdK.K..',
    '.....KK..KdK....',
    '..........K.....',
    '................',
  ],
});

// Shade Flesh, the dark matter of a Tama, raw: a soft dark lump whose top frays away into the air in
// ragged tails.
icon('shade_essence', {
  pal: { K: 'root.0', d: 'ink', f: 'umbra.face', l: 'umbra.lt', s: 'umbra.sh' },
  px: [
    '................',
    '....K.....K.....',
    '...KlK.K.KfK.K..',
    '..KlK.KfKKfKKsK.',
    '..KlfKKffKfsKsK.',
    '...KlfKfffsssK..',
    '...KllffffsssK..',
    '..KllffffffssK..',
    '.KlffffffsfssdK.',
    '.KlffffsffffddK.',
    '.KfffffffffsddK.',
    '..KffsffffsddK..',
    '...KssssddddK...',
    '....KKdddKKK....',
    '......KKK.......',
    '................',
  ],
});

// A Lees Lump: lees set hard in the mud of the bog, small and dark violet with one pale glint, a smear of
// mud still on its foot.
icon('bog_pearl', {
  pal: { K: 'root.0', b: 'clay.dk', c: 'clay.pit', d: 'umbra.pit', f: 'umbra.sh', h: 'salt', l: 'umbra.face', s: 'umbra.dk' },
  px: [
    '................',
    '................',
    '................',
    '................',
    '.......KK.......',
    '.....KKllK......',
    '....KlhlffK.....',
    '....KlffffsK....',
    '...KlffffsssK...',
    '...KffffssssK...',
    '...KfffsssddK...',
    '....KbsssddK....',
    '....KbbbcbK.....',
    '.....KKKKK......',
    '................',
    '................',
  ],
});

// A Kavak's spore sac: a pale bag with its neck pinched shut at the top, the spore inside showing through
// the skin as dark specks.
icon('spore_sac', {
  pal: { K: 'root.0', d: 'gloom.dk', f: 'gloom.face', l: 'gloom.lt', s: 'gloom.sh' },
  px: [
    '................',
    '........KK......',
    '.......KllK.....',
    '......KlfsK.....',
    '......KKfKK.....',
    '.....KllffsK....',
    '....KlfffffsK...',
    '...KlffdfffssK..',
    '...KlffffdfssK..',
    '..KlfdffffffsK..',
    '..KlffffdffssK..',
    '..KfffffffsssK..',
    '...KfdffssssK...',
    '....KsssssKK....',
    '.....KKKKK......',
    '................',
  ],
});

// A thorn of a Kantak: one dark spine, broad where it broke from the stem and hooked over at its point,
// // lit along its back.
icon('thorn', {
  pal: { D: 'timber.dk', H: 'timber.face', I: 'ink', K: 'root.0', L: 'timber.sh', P: 'timber.pit' },
  px: [
    '................',
    '................',
    '................',
    '......KKKK......',
    '.....KHLLDKK....',
    '....KLDDDIIIK...',
    '....KLDKKKKIIK..',
    '...KLDIK...KIK..',
    '...KLDIK....KK..',
    '..KLDDIK........',
    '..KLDDIK........',
    '..KLDDIIK.......',
    '.KLDDDIIK.......',
    '.KPIPIIPK.......',
    '..KKKKKK........',
    '................',
  ],
});

// A Vaka's tooth: a long curved canine, cold white, its point down and to the left, the root broad and
// open at the top where it left the jaw.
icon('frost_fang', {
  pal: { K: 'root.0', R: 'clay.face', f: 'snow.face', h: 'snow.hi', l: 'snow.lt', r: 'clay.sh', s: 'snow.sh' },
  px: [
    '................',
    '.....KKKK.......',
    '....KRRRRK......',
    '....KRrrRK......',
    '....KlffsK......',
    '....KlhfsK......',
    '....KlffsK......',
    '....KlffsK......',
    '.....KlfsK......',
    '.....KlffsK.....',
    '......KlfsK.....',
    '......KlfsK.....',
    '.......KlsK.....',
    '........KsK.....',
    '.........K......',
    '................',
  ],
});

// A Moon Sliver: a thin crescent of a Chandasavak's body, lees set hard and pale, lit along its outer curve.
icon('moon_sliver', {
  pal: { K: 'root.0', f: 'rift.face', l: 'rift.lt', s: 'rift.sh' },
  px: [
    '................',
    '.....KKK........',
    '...KKlllK.......',
    '..KllfffK.......',
    '.KlffKKK........',
    '.KlfK...........',
    'KlffK...........',
    'KlfK............',
    'KlfK............',
    'KlffK...........',
    '.KlfK...........',
    '.KlfsKK.........',
    '..KsfssK........',
    '...KssssK.......',
    '....KKKK........',
    '................',
  ],
});

// A tooth of Maruhar, harder than its plates: the crown pale and curving to one side at its point, the root
// // split in two prongs and stained dark where it sat in the jaw.
icon('maw_fang', {
  pal: { K: 'root.0', S: 'clay.sh', d: 'clay.dk', f: 'clay.face', h: 'salt', l: 'clay.lt', p: 'clay.pit', s: 'clay.sh' },
  px: [
    '................',
    '...KK....KK.....',
    '..KSdK..KSdK....',
    '..KSdK..KSpK....',
    '..KSdpKKSdpK....',
    '..KSddddddpK....',
    '..KSdddddppK....',
    '..KhllllllsK....',
    '..KhlllllfsK....',
    '..KlllllffsK....',
    '...KllllfsK.....',
    '...KlllfssK.....',
    '..KlllfsKK......',
    '..KllfsK........',
    '.KlfsK..........',
    '.KKKK...........',
  ],
});

// A Kuranga tine: one pale prong of its antler, curved and drawn to a point, a short snag off its inner side, a vein
// of lees set hard down it, the base broken jagged from the crown with the dark pith showing.
icon('eclipse_shard', {
  pal: { K: 'root.0', a: 'clay.dk', b: 'clay.face', c: 'clay.lt', d: 'clay.sh', e: 'eclipse.dk', f: 'eclipse.face', g: 'salt', h: 'violet.lt' },
  px: [
    '................',
    '................',
    '...........KKK..',
    '.........KKccgK.',
    '........KccbbdaK',
    '...K...KcbbfdaK.',
    '..KcK.KcbfdaKK..',
    '..KbdKcbfdaK....',
    '...KbdcbfdaK....',
    '....KcbfdaK.....',
    '...KcbdfdaK.....',
    '...KcbhddaK.....',
    '..KcbdfdaK......',
    '..KcbddfaK......',
    '..KaeaeaK.......',
    '...KKKKK........',
  ],
});

// A scale of a Vihanga: a shield of horn broad at its root and drawn to a blunt point, a keel ridge straight down its
// middle lit on its left, two growth lines laid round the point, the root cut square where it sat in the skin.
icon('rift_scale', {
  pal: { K: 'root.0', a: 'aether.dk', b: 'aether.face', c: 'aether.hi', d: 'aether.lt', e: 'aether.pit', f: 'aether.sh' },
  px: [
    '......KKKK......',
    '.....KddcfK.....',
    '....KdbbcffK....',
    '...KdbbdffaK....',
    '...KdbfdafaK....',
    '..KdbfbbdafaK...',
    '..KdfbbbdffaaK..',
    '..KdbbbbbdffaK..',
    '..KdbbbfdaffaK..',
    '..KdbbfbdfafaK..',
    '..KdbfbbdffaaK..',
    '..KdbbbbbdfffaK.',
    '..KdbbbbbdfffaK.',
    '..KaaaaaaeaaaaK.',
    '...KKaaaaaaKKK..',
    '.....KKKKKK.....',
  ],
});

// A Rust Lump out of a Nihirakka: the harness it ate rusted into one knobbly mass, a buckle's square frame still
// standing out of its top and a link of chain hanging off its side.
icon('rust_core', {
  pal: { K: 'root.0', a: 'brick.dk', b: 'brick.face', c: 'brick.lt', d: 'brick.sh', e: 'iron.face', f: 'iron.lt', g: 'iron.sh' },
  px: [
    '................',
    '.........KKKKK..',
    '........KfffffK.',
    '....KK..KfKKKgK.',
    '..KKccK.KfKKKgK.',
    '.KcccccKccegggK.',
    'KccccbccccbbbdK.',
    'KccbbbbccbabddK.',
    'eeKcbabbbbabddK.',
    'eKecbbbabbbbddK.',
    'eKecbabbbbbdddK.',
    'KeeKbbbbabdddK..',
    '.KKKcbbbaddddK..',
    '....KdddadaaK...',
    '.....KKKKKKK....',
    '................',
  ],
});

// Jimut Remains: a plume of the pale stuff that hangs under the islands, curling like cloud from a
// thin grey stem.
icon('storm_plume', {
  pal: { K: 'root.0', d: 'snow.dk', f: 'snow.face', l: 'snow.lt', s: 'snow.sh' },
  px: [
    '.......KKK......',
    '.....KKlllKK....',
    '....KllfffflK...',
    '...KlffKKlffsK..',
    '..KlffKllKfsK...',
    '..KlfKlffKfsK...',
    '..KlfKlfsKfsK...',
    '..KlffKsfsKK....',
    '...KlffKssK.....',
    '....KlfffK......',
    '.....KKfsK......',
    '.....KsdK.......',
    '....KsdK........',
    '...KddK.........',
    '....KK..........',
    '................',
  ],
});

// A Jimut Feather: long and almost weightless, its vane broad and pale and parted into wisps along its
// lower edge, its quill grey.
icon('tempest_feather', {
  pal: { K: 'root.0', d: 'snow.dk', f: 'snow.face', h: 'snow.hi', l: 'snow.lt', s: 'snow.sh' },
  px: [
    '..........KKK...',
    '.........KllhK..',
    '........KlfffsK.',
    '.......KlfffsK..',
    '.....KKlfffssK..',
    '....KlKlffssK...',
    '....KKlfffsK....',
    '...KlKlffssK....',
    '...KKlffssK.....',
    '..KlKlffsK......',
    '...KlfssK.......',
    '..KlfsKK........',
    '..KdsK..........',
    '.KddK...........',
    'KddK............',
    '.KK.............',
  ],
});

// Kuranga Remains: one lump of it, black and cracked through, the cracks still holding the violet light of
// // its kind.
icon('eclipse_ember', {
  pal: { 1: 'root.1', 2: 'root.2', 3: 'root.3', 4: 'root.4', E: 'eclipse.hi', K: 'root.0', c: 'eclipse.face', e: 'eclipse.lt' },
  px: [
    '................',
    '................',
    '................',
    '......KKKKK.....',
    '....KK33322KK...',
    '...K3342c2222K..',
    '..K334222e2221K.',
    '..K3222222eE21K.',
    '.K32cee222e2211K',
    '.K322ceeEee2211K',
    '.K222222c22e211K',
    '.K2222222222c11K',
    '..K12222221111K.',
    '...KK111111KKK..',
    '.....KKKKKK.....',
    '................',
  ],
});

// A Muda: a small token of pressed ash, grey and dull, with a square hole through it and its rim chipped in two
// places, the broken ash pale; it charges no pot.
icon('ash_token', {
  pal: { K: 'root.0', f: 'stone.face', h: 'stone.hi', l: 'stone.lt', s: 'stone.sh' },
  px: [
    '................',
    '......KKKK......',
    '....KKllllK.....',
    '...KlllsflhK....',
    '..KllfffffhKK...',
    '..KlffsssshhhK..',
    '.KllfsKKKKlfssK.',
    '.KlfssK..KlffsK.',
    '.KlffsK..KlffsK.',
    '.KllfsKKKKlsssK.',
    '..KhffllllffsK..',
    '...KhffffffssK..',
    '...KhssfssssK...',
    '....KKssssKK....',
    '......KKKK......',
    '................',
  ],
});

// Carved Bone: a small figure carved from bone, raw Tama flesh bound to its middle with cord.
icon('effigy', {
  pal: { A: 'umbra.sh', C: 'straw.face', D: 'ink', K: 'root.0', f: 'clay.face', h: 'salt', l: 'clay.lt', s: 'clay.sh' },
  px: [
    '.......KK.......',
    '......KllK......',
    '.....KlhlfK.....',
    '.....KllffK.....',
    '.....KKlfKK.....',
    '....KllffffK....',
    '...KlfffffsK....',
    '...KlAAAAAsK....',
    '...KCDDCDDsK....',
    '...KlAAAAAsK....',
    '....KlffsKK.....',
    '....KlffsK......',
    '....KlfKfsK.....',
    '...KlffKfsK.....',
    '...KffKKssK.....',
    '....KK..KK......',
  ],
});

// The Vanahar Likeness: a short log carved into a standing figure, a crown of pine leaves on its head with the
// red flower set in it, its arms cut free down its sides, Kinva jelly bound to its chest with a cross of fibre.
icon('verdant_idol', {
  pal: { B: 'blood', C: 'straw.lt', J: 'sap.lt', K: 'root.0', P: 'pine.lt', d: 'timber.dk', f: 'timber.face', j: 'sap.hi', l: 'timber.lt', p: 'pine.face', q: 'pine.sh', s: 'timber.sh' },
  px: [
    '..KPKKPKKPK.....',
    '.KPpqKPpKpPK....',
    '..KppqpBqpqK....',
    '...KqpqqpqK.....',
    '...KlfffffsK....',
    '...KldffdfsK....',
    '...KlfffffsK....',
    '...KKlfddsdKK...',
    '..KlfKlffsKfsK..',
    '.KlffKCJJCKfssK.',
    '.KlfsKJjJJKfssK.',
    '.KlfsKCJJCKssK..',
    '..KssKlffsKsK...',
    '...KKKlfKfsK....',
    '.....KlfKssK....',
    '.....KssKssK....',
  ],
});

// ---- remains great ----

// Vanahar Remains: a gnarled knot of root cut from its body, lit along its crown, four thick rootlets curling down off
// it, and one pale shoot still standing up out of it with a leaf.
icon('heartroot', {
  pal: { K: 'root.0', a: 'sap.face', b: 'sap.lt', c: 'sap.sh', d: 'timber.dk', e: 'timber.face', f: 'timber.lt', g: 'timber.sh' },
  px: [
    '..........KccK..',
    '.........KcbacK.',
    '........KcaacK..',
    '.......KbccKK...',
    '.....KKbKKK.....',
    '....KffbKffK....',
    '...KffffffffK...',
    '..KffffeeeeefK..',
    '..KfffeedeeegK..',
    '.KfffeeeeedegK..',
    '.KfeeedeeeeggK..',
    '.KgeeeeeeegggK..',
    'KggKgeegKgggK...',
    'KgK.KggK.KggK...',
    'gK...KgK..KgK...',
    'K.....K....K....',
  ],
});

// Maruhar Remains: its middle, a lumpy round of grit and deep rock fused in the heat, lit grey along its upper left,
// split open on a seam whose inside still holds a dull red.
icon('scorched_core', {
  pal: { K: 'root.0', a: 'cinder.face', b: 'cinder.lt', c: 'root.1', d: 'root.2', e: 'root.3', f: 'stone.dk', g: 'stone.face', h: 'stone.sh' },
  px: [
    '.....KKK.KK.....',
    '...KKhhhKhhK....',
    '..KhhffhhffhK...',
    '.KhfgfffffffeK..',
    '.KhffffffcaeeeK.',
    'KhffffffcabeeedK',
    'KhfffffecbaeeddK',
    'KhffffeecaeeeddK',
    'KhfffeeecabeeddK',
    '.KffeeecabeedddK',
    '.KfeeecaeeeddddK',
    '..KeecaeedddddK.',
    '..KeecaeddddddK.',
    '...KeedddddddK..',
    '....KKdddddKK...',
    '......KKKKK.....',
  ],
});

// Guhamat Remains: a piece of its cap, dark violet with pale spots, and the threads it grew from hanging
// under it.
icon('queen_spore', {
  pal: { K: 'root.0', d: 'umbra.dk', f: 'umbra.face', l: 'umbra.lt', s: 'umbra.sh', t: 'gloom.lt', w: 'lumen.lt' },
  px: [
    '................',
    '................',
    '.....KKKKK......',
    '...KKlllllK.....',
    '..KllffffffK....',
    '.KlfffwfffssK...',
    'KlffwfffffwssK..',
    'KlffffffwffssK..',
    'KsssssssssssdK..',
    '.KKtKttKtKtKK...',
    '..KtKKtKtKKtK...',
    '.KtK.KtKKtKtK...',
    '.KtKKtK.KtKK....',
    '..K.KtK..K......',
    '.....K..........',
    '................',
  ],
});

// Kankal Remains: one vertebra of the pale shade strongest, its floor's pillars being stacked bone; the
// // spine standing up from the arch, the canal through it, the round body below.
icon('warden_sigil', {
  pal: { K: 'root.0', a: 'snow.dk', b: 'snow.face', c: 'snow.hi', d: 'snow.lt', e: 'snow.pit', f: 'snow.sh' },
  px: [
    '.......KK.......',
    '......KddK......',
    '......KdbK......',
    '.....KddddK.....',
    '..KKKKdddbKKKK..',
    '.KcddddbbdddddK.',
    'KcdbbdfeeddbbddK',
    'KdfKKdeeeedKKdfK',
    '.KK.KdbeedfK.KK.',
    '....KaaaaaaK....',
    '...KdddddddbK...',
    '..KdbbbbbbbbbK..',
    '..KdbbbbbbbbfK..',
    '..KbbbbbbbbbaK..',
    '...KbffffffaK...',
    '....KKKKKKKK....',
  ],
});

// ---- food ----

// An apple off the oak: round and red, a dimple at the top with its stem and one leaf, lit on the upper
// left.
icon('apple', {
  pal: { K: 'root.0', L: 'growth', d: 'ink', f: 'blood', h: 'blood.lt', l: 'blood.lt', s: 'blood.dk', t: 'timber.dk' },
  px: [
    '................',
    '........K.KK....',
    '.......KtKLLK...',
    '....KKKKtLLK....',
    '...KlllKtllK....',
    '..KlhlflfffsK...',
    '.KllffffffffsK..',
    '.KlfffffffffsK..',
    '.KlffffffffssK..',
    '.KfffffffffssK..',
    '.KfffffffffsdK..',
    '..KfffffffsddK..',
    '...KsfsssddKK...',
    '....KssKddK.....',
    '.....KK.KK......',
    '................',
  ],
});

// An Island Fruit, which neither ripens nor rots: long and pale green-blue, a dry crown at its foot and a
// curled tendril at its top.
icon('skyfruit', {
  pal: { C: 'straw.sh', K: 'root.0', d: 'sky.dk', f: 'sky.face', h: 'sky.hi', l: 'sky.lt', s: 'sky.sh', t: 'pine.face' },
  px: [
    '........KK......',
    '.......KttK.....',
    '......KtKKtK....',
    '......KtK.K.....',
    '.....KllfK......',
    '....KlhlfsK.....',
    '...KllfffsK.....',
    '...KlffffssK....',
    '...KlffffssK....',
    '...KlfffsssK....',
    '...KffffssdK....',
    '....KffssdK.....',
    '....KsCsCsK.....',
    '.....KCKCK......',
    '......K.K.......',
    '................',
  ],
});

// Wild berries: a truss of small red berries, each on its own short stalk along a hanging stem, under
// the leaf of the bush it was picked from.
icon('berries', {
  pal: { K: 'root.0', a: 'blood', b: 'blood.dk', c: 'blood.lt', d: 'pine.lt', e: 'pine.hi', f: 'pine.sh', g: 'pine.face' },
  px: [
    '..KK............',
    '.KdeK...........',
    'KdedfK..........',
    '.KfdggK.........',
    '..KfKKgKK.......',
    '...KKcaKgK......',
    '....KabKKgK.....',
    '...KKKKKcagK....',
    '..KcaK.KabKgK...',
    '..KabgK.KKKcaK..',
    '...KKKgKcaKabK..',
    '......KgabKgK...',
    '.....KcaKKcaK...',
    '.....KabKKabK...',
    '......KK..KK....',
    '................',
  ],
});

// Raw meat: a cut off the flank, red and lit along its top, a rim of white fat round its upper edge, a fleck
// of fat in it and the end of a rib standing out below.
icon('raw_meat', {
  pal: { K: 'root.0', a: 'blood', b: 'blood.dk', c: 'blood.lt', d: 'clay.lt', e: 'clay.sh', f: 'salt' },
  px: [
    '................',
    '................',
    '................',
    '.....KKK........',
    '....KdddKK......',
    '...KdfddddK.....',
    '..KdcccaddeK....',
    '..KcaaaacaeK....',
    '..KcaadaabaKK...',
    '..KaaaaaaabbfK..',
    '...KabaaabbbddK.',
    '....KbbbbbeedeK.',
    '.....KKKKKKKeK..',
    '............K...',
    '................',
    '................',
  ],
});

// Cooked meat: the raw flank's own cut off the fire, its red gone under a brown crust lit along the top, the
// fat rim browned, two char lines laid across it by the grill, and the meat shrunk back off the rib so the bone
// stands bare below.
icon('cooked_meat', {
  pal: { K: 'root.0', g: 'clay.face', l: 'timber.lt', f: 'timber.face', s: 'timber.sh', d: 'timber.dk', B: 'clay.lt', b: 'clay.sh' },
  px: [
    '................',
    '................',
    '................',
    '....KKKK........',
    '...KggggKK......',
    '..KglllggsK.....',
    '.KglldlflssK....',
    '.KlffdffdfsK....',
    '.KlfdffdffsKK...',
    '.KffdffffssKBK..',
    '..KsffdssssKBBK.',
    '...KsssssssKbBK.',
    '....KKKKKKKKKBK.',
    '............KbK.',
    '.............K..',
    '................',
  ],
});

// A raw fish from open water: silver along its back, pale belly, the tail fin spread, one dark eye.
icon('raw_fish', {
  pal: { G: 'clay.lt', K: 'root.0', f: 'snow.face', g: 'root.1', l: 'snow.lt', s: 'snow.sh' },
  px: [
    '................',
    '................',
    '................',
    '.....KKK........',
    '...KKlllKK..K...',
    '..KlllffllKKlK..',
    '.KlgllffflllfK..',
    '.KlllfffffsfsK..',
    '.KfffffffssfK...',
    '..KGGGGGssKfsK..',
    '...KGGGsKK.KsK..',
    '....KKKK....K...',
    '................',
    '................',
    '................',
    '................',
  ],
});

// A roast fish: its front half whole under a browned, split crust with a char line across it from the
// fire, the back half eaten down to the spine and one pair of ribs, the tail fin charred black.
icon('cooked_fish', {
  pal: { K: 'root.0', a: 'clay.lt', b: 'clay.sh', c: 'root.1', d: 'timber.dk', e: 'timber.face', f: 'timber.lt', g: 'timber.sh' },
  px: [
    '................',
    '................',
    '................',
    '....KK.K........',
    '....ffKf....K...',
    '...KeedfK.KKdK..',
    '..KfedeegKaddK..',
    '..KfdeeeaaadgK..',
    '..KedeegKbKgdK..',
    '...Kgggg.K.KgK..',
    '....KKKK....K...',
    '................',
    '................',
    '................',
    '................',
    '................',
  ],
});

// Mushroom stew in a turned wooden bowl: brown broth heaped with pieces of the red and the brown cap.
icon('stew', {
  pal: { C: 'clay.face', K: 'root.0', L: 'timber.lt', R: 'blood', c: 'clay.dk', f: 'timber.face', l: 'timber.lt', r: 'blood.lt', s: 'timber.sh' },
  px: [
    '................',
    '................',
    '................',
    '................',
    '.....KKKK.......',
    '...KKRrcCKKK....',
    '..KccRrccCccK...',
    '.KlccccCCcccsK..',
    '.KLLLLLLLLLLsK..',
    '.KlfffffffffsK..',
    '..KlffffffssK...',
    '...KlfffsssK....',
    '....KsssssK.....',
    '.....KKKKK......',
    '................',
    '................',
  ],
});

// Fungus Broth in a clay crock with two ears: the pale broth of the hollow's growth, a frond tip standing
// out of it.
icon('glow_broth', {
  pal: { B: 'lumen.face', K: 'root.0', W: 'lumen.hi', b: 'lumen.sh', f: 'clay.face', l: 'clay.lt', s: 'clay.sh', w: 'lumen.lt' },
  px: [
    '................',
    '................',
    '........K.......',
    '.......KbK......',
    '....KKKbBKK.....',
    '...KwwwBwwwK....',
    '..KlwWWWwwwsKK..',
    '.KlKlffffffsKsK.',
    '.KllffffffffssK.',
    '..KlfffffffssK..',
    '..KlfffffffssK..',
    '...KfffffsssK...',
    '....KsssssKK....',
    '.....KKKKK......',
    '................',
    '................',
  ],
});

// ---- draughts ----

// A Healing Salve: berry and red mushroom crushed and bundled in a clean cloth, its neck gathered and tied
// with fibre, the red seeping through the cloth.
icon('salve', {
  pal: { K: 'root.0', a: 'blood', b: 'blood.lt', c: 'clay.dk', d: 'clay.face', e: 'clay.lt', f: 'clay.sh', g: 'straw.lt', h: 'straw.sh' },
  px: [
    '................',
    '.....K..K.......',
    '....KeKKeK......',
    '.....KedeK......',
    '.....KghgKK.....',
    '....KeddddcK....',
    '...KeddddddfK...',
    '..KeddddbdddfK..',
    '..KedbaaddddfK..',
    '..KeddbdbddffK..',
    '...KdddddddfK...',
    '....KfffffcK....',
    '.....KKKKKK.....',
    '................',
    '................',
    '................',
  ],
});

// A Greater Salve: a salve bundled again, broader, its fibre tied three ways round its neck and once round
// its middle, the spore sac and glowing mushroom worked in showing pale blue through the red.
icon('greater_salve', {
  pal: { K: 'root.0', a: 'blood.lt', b: 'clay.dk', c: 'clay.face', d: 'clay.lt', e: 'clay.sh', f: 'lumen.face', g: 'lumen.lt', h: 'straw.lt', i: 'straw.sh' },
  px: [
    '....K...K...K...',
    '...KdKKKdK.KdK..',
    '....KdcKdcKdcK..',
    '....KKdcccccK...',
    '...KhiihiihiiK..',
    '..KdcccccccccbK.',
    '.KdccccgcccccceK',
    '.KdcccgafccccceK',
    '.KhiihiafihiihiK',
    '.KdcccccfacccceK',
    '.KdccccccfccceeK',
    '..KccccccccceeK.',
    '...KeeeeeeeeeK..',
    '....KKKKKKKKK...',
    '................',
    '................',
  ],
});

// A Tonic in a round flask: berry juice with ground crystal in it, a wooden stopper in the neck.
icon('tonic', {
  pal: { C: 'timber.sh', G: 'snow.lt', K: 'root.0', Q: 'snow.sh', c: 'timber.lt', d: 'prism.dk', f: 'prism.face', g: 'snow.hi', h: 'prism.lt', q: 'snow.face', s: 'prism.sh' },
  px: [
    '................',
    '.......KK.......',
    '......KccK......',
    '......KCCK......',
    '......KgqK......',
    '.....KKGqK......',
    '....KGGGqqK.....',
    '...KGffffqQK....',
    '..KGhffffssQK...',
    '..KGffffsssQK...',
    '..KqfffsssdQK...',
    '...KqsssddQK....',
    '....KQQQQQK.....',
    '.....KKKKK......',
    '................',
    '................',
  ],
});

// A Greater Tonic in a bigger flask with a long neck, its stopper sealed with red wax, Salaha dust
// clouding the juice.
icon('greater_tonic', {
  pal: { G: 'snow.lt', K: 'root.0', Q: 'snow.sh', W: 'blood.dk', c: 'timber.lt', d: 'prism.dk', f: 'prism.face', g: 'snow.hi', h: 'prism.lt', q: 'snow.face', r: 'rift.lt', s: 'prism.sh', w: 'blood' },
  px: [
    '......KKK.......',
    '.....KwWwK......',
    '......KcWK......',
    '......KgqK......',
    '......KGqK......',
    '....KKGGqqKK....',
    '...KGGffffqQK...',
    '..KGhffffffsQK..',
    '.KGffrffffsssQK.',
    '.KGfffffrfsssQK.',
    '.KqffffffsssdQK.',
    '.KqffrfsssdddQK.',
    '..KqsssssdddQK..',
    '...KQQQQQQQQK...',
    '....KKKKKKKK....',
    '................',
  ],
});

// A Bark Draught in a cup of rolled bark, its seam pinned, the dark draught of bark, mushroom and flint
// inside.
icon('ironbark', {
  pal: { D: 'timber.pit', K: 'root.0', L: 'timber.lt', b: 'ink', c: 'ink.faded', d: 'timber.dk', f: 'timber.sh', l: 'timber.face', s: 'timber.pit' },
  px: [
    '................',
    '................',
    '................',
    '...KKKKKKKKK....',
    '..KLLLLLLLLLK...',
    '.KLccccbccccLK..',
    '.KlLLLLLLLLLsK..',
    '.KlfffDfffffsK..',
    '..KlffDffffsK...',
    '..KlfdDfffdsK...',
    '..KlffDffffsK...',
    '..KlffDfffssK...',
    '...KfffDfssK....',
    '...KssssssK.....',
    '....KKKKKK......',
    '................',
  ],
});

// Flower Tea in a cup of fired clay, a yellow flower floating on the pale tea.
icon('swiftroot', {
  pal: { K: 'root.0', T: 'straw.face', Y: 'gold.lt', d: 'brick.dk', f: 'brick.face', g: 'gold.face', h: 'brick.hi', r: 'brick.lt', s: 'brick.sh', t: 'straw.lt', y: 'gold.hi', z: 'turf.face' },
  px: [
    '................',
    '................',
    '................',
    '................',
    '....KKKKKKKK....',
    '..KKrrrrrrrrKK..',
    '.KrtttyYtttTTsK.',
    '.KrttyYgYzTTTsK.',
    '.KhrtTyYTTTTssK.',
    '.KhfrrrrrrrrssK.',
    '.KrffffffffssdK.',
    '..KrfffffffsdK..',
    '..KrffffffssdK..',
    '...KssssssddK...',
    '....KKKKKKKK....',
    '................',
  ],
});

// A Cloud Bottle: a stoppered glass with a long neck, a pale wad of the islands' stuff sealed in it with
// two specks of crystal.
icon('cloud_bottle', {
  pal: { C: 'timber.sh', G: 'snow.lt', K: 'root.0', Q: 'snow.sh', W: 'snow.hi', a: 'arm.lt', c: 'timber.lt', g: 'snow.hi', q: 'snow.face', w: 'snow.lt' },
  px: [
    '.......KK.......',
    '......KccK......',
    '......KCCK......',
    '......KgqK......',
    '......KGqK......',
    '......KGqK......',
    '.....KGGqqKK....',
    '....KGwwwwqQK...',
    '...KGwWwwwaQK...',
    '...KGWwwwwwQK...',
    '...KGwwawwwQK...',
    '...KqwwwwwqQK...',
    '...KqqqqqqqQK...',
    '....KQQQQQQK....',
    '.....KKKKKK.....',
    '................',
  ],
});

// ---- trinkets ----

// Walking Boots: a close-cut boot of hide, the toe low and long, feather lining showing pale at the top
// of the shaft.
icon('strider_boots', {
  pal: { K: 'root.0', W: 'salt', d: 'timber.dk', f: 'timber.face', l: 'timber.lt', s: 'timber.sh', w: 'clay.lt' },
  px: [
    '................',
    '.....KKKK.......',
    '....KWWWwK......',
    '....KlffsK......',
    '....KlffsK......',
    '....KlffsK......',
    '....KlffsK......',
    '....KlfdsK......',
    '....KlffsK......',
    '...KllffslKKK...',
    '...KlffffffflKK.',
    '...KlfffffffffsK',
    '...KssssssssssdK',
    '....KKKKKKKKKKK.',
    '................',
    '................',
  ],
});

// Spring Boots: the Walking Boot with an Anklet pressed into its heel, a gold coil standing out behind
// and a pad of jelly under the heel.
icon('bounding_boots', {
  pal: { J: 'sap.lt', K: 'root.0', W: 'salt', Y: 'gold.lt', d: 'timber.dk', f: 'timber.face', j: 'sap.sh', l: 'timber.lt', s: 'timber.sh', u: 'gold.sh', w: 'clay.lt', y: 'gold.face' },
  px: [
    '......KKKK......',
    '.....KWWWwK.....',
    '.....KlffsK.....',
    '.....KlffsK.....',
    '.....KlffsK.....',
    '.....KlffsK.....',
    '...KKKlffsK.....',
    '..KYYKlffsK.....',
    '.KyKKylffsK.....',
    '..KYYKlffffKKK..',
    '.KyKKylfffffflK.',
    '..KuuKlfffffffsK',
    '...KKKJJssssssdK',
    '.....KjjKKKKKKK.',
    '......KK........',
    '................',
  ],
});

// Cloud Treads: pale boots with a thick soft sole, the Cloud Emblem pressed into the heel and a tuft of
// the islands' stuff curling off it.
icon('skyrunner_treads', {
  pal: { A: 'arm.lt', C: 'snow.sh', K: 'root.0', W: 'snow.hi', c: 'snow.face', f: 'aether.face', l: 'aether.lt', s: 'aether.sh', w: 'snow.lt' },
  px: [
    '................',
    '......KKKK......',
    '.....KlffsK.....',
    '..K..KlffsK.....',
    '.KwK.KlffsK.....',
    'KwWwKKlffsK.....',
    '.KwwWKlffsK.....',
    '..KwwAlffsKK....',
    '...KKAlfffflKK..',
    '....KlffffffflK.',
    '....KlffffffffsK',
    '....KccccccccccK',
    '.....KCCCCCCCCCK',
    '......KKKKKKKKK.',
    '................',
    '................',
  ],
});

// Fins: webbed hide tied over the foot with fibre, the web stretched between five ribs, a Lees Lump
// worked into the strap.
icon('tide_fins', {
  pal: { K: 'root.0', O: 'umbra.face', c: 'straw.face', f: 'noct.face', l: 'noct.lt', o: 'umbra.dk', r: 'noct.sh', s: 'noct.dk' },
  px: [
    '................',
    '..K...K...K...K.',
    '.KrK.KrK.KrK.KrK',
    '.KrlKKrlKrlKKrlK',
    '.KrllKrllrllKrlK',
    '.KrlllrllrlllrsK',
    '..KrllrllrllrsK.',
    '..KrllrllrllrsK.',
    '...KrlrllrlrsK..',
    '...KrlllllrssK..',
    '....KccOoccKK...',
    '....KlllffsK....',
    '.....KfffsK.....',
    '......KKKK......',
    '................',
    '................',
  ],
});

// An Anklet: a band of gold bent open round the ankle, a green pad of Kinva jelly held in the gap.
icon('spring_anklet', {
  pal: { J: 'sap.lt', K: 'root.0', Y: 'gold.lt', j: 'sap.sh', u: 'gold.sh', y: 'gold.face' },
  px: [
    '................',
    '................',
    '................',
    '.....KKKKK......',
    '...KKYYYYYKK....',
    '..KYYyyyyyYyK...',
    '.KYyuKKKKKuyuK..',
    '.KYuK.....KuuK..',
    '.KyuK.....KuuK..',
    '.KyuuKKKKKuuK...',
    '..KuuuJJJuuK....',
    '...KKJjJjJK.....',
    '.....KjjjK......',
    '......KKK.......',
    '................',
    '................',
  ],
});

// An Arm Ring: a band of iron seen at a slant from above, a gold rim round its top, its dark inside showing,
// its face lit on the left, two thorns of flint standing out from its sides.
icon('warriors_band', {
  pal: { K: 'root.0', a: 'gold.lt', b: 'gold.face', c: 'gold.sh', d: 'iron.face', e: 'iron.lt', f: 'iron.sh', g: 'iron.dk', h: 'root.1', m: 'stone.lt', n: 'stone.face', o: 'stone.sh' },
  px: [
    '................',
    '................',
    '.......KKKKK....',
    '.....KKaaabbK...',
    '....KaaahhbbbK..',
    '...KaahhhhhccKK.',
    '..KaahhhhhccfnoK',
    '..KabgggccffcoK.',
    '..KebbcccdffKK..',
    '..KeedddddfcK...',
    '.KmceddddcKK....',
    '.KnKcccccK......',
    '..K.KKKKK.......',
    '................',
    '................',
    '................',
  ],
});

// A Crystal Ring: a slender gold ring with a blue crystal held on a short line above it.
icon('sages_ring', {
  pal: { A: 'arm', K: 'root.0', Y: 'gold.lt', a: 'arm.dk', h: 'aether.hi', l: 'arm.lt', u: 'gold.sh', y: 'gold.face' },
  px: [
    '.......K........',
    '......KhK.......',
    '.....KlAaK......',
    '.....KAAaK......',
    '......KaK.......',
    '......KuK.......',
    '.....KKYKK......',
    '....KYYyyuK.....',
    '...KYyKKKuuK....',
    '..KYyK...KuK....',
    '..KYK....KuK....',
    '..KyK....KuK....',
    '...KuKKKKuK.....',
    '....KuuuuK......',
    '.....KKKK.......',
    '................',
  ],
});

// A Feather Charm: three feathers bound in a fan, each with its shaft and its vane lit on the left, wound to a gold pin
// with a wrap of gold wire, the pin running down to a bead.
icon('feather_charm', {
  pal: { K: 'root.0', a: 'clay.face', b: 'clay.lt', c: 'clay.sh', d: 'gold.dk', e: 'gold.face', f: 'gold.lt', g: 'gold.sh', h: 'salt' },
  px: [
    '......KbbK......',
    '.....KbbaaK.....',
    '.KKK.KbbaaK.KKK.',
    'KhaaKKbbaaKKbbhK',
    'bhaaaKbbaaKbbbhb',
    'bbhaaabbaabbbhaa',
    'KbbhaabbaabbhaaK',
    'KbbbhabbaabhaaaK',
    '.KbbbhababhaaaK.',
    '..KbbbcbacaaaK..',
    '...KKKcfgcKKK...',
    '......KfgK......',
    '......KeK.......',
    '......KeK.......',
    '.....KfedK......',
    '......KdK.......',
  ],
});

// A Cloud Emblem: a pale glass boss with the cloud sealed in it, set in gold, two feathers spread behind.
icon('gale_emblem', {
  pal: { G: 'snow.lt', K: 'root.0', W: 'snow.hi', Y: 'gold.lt', f: 'clay.face', l: 'clay.lt', q: 'snow.sh', u: 'gold.sh', w: 'snow.face', y: 'gold.face' },
  px: [
    '................',
    '.K..........K...',
    'KlK.......KKlK..',
    'KlfK.KKKKKlfK...',
    '.KlfKYYYYKlfK...',
    '.KlfYyGGyulfK...',
    '..KYyGwwGyuK....',
    '..KyGwWwwquK....',
    '..KyGwwwqquK....',
    '..KyuGqqquuK....',
    '..KKyuuuuuK.....',
    '.KlfKKKKKlfK....',
    'KlfK.....KlfK...',
    '.KK.......KK....',
    '................',
    '................',
  ],
});

// A Wrist Scale: a plate that narrows toward the wrist, under a gold rim, covered in rows of grey Stone Scale
// laid over each other like a fish's, each scale lit along its top and dark at its lower edge, the last row hanging loose.
icon('delvers_charm', {
  pal: { K: 'root.0', a: 'gold.lt', b: 'gold.face', c: 'gold.sh', h: 'root.1', m: 'stone.hi', n: 'stone.lt', o: 'stone.face', p: 'stone.sh', q: 'stone.dk' },
  px: [
    '................',
    '................',
    '...KKKKKKKKKK...',
    '..KaabbbbbbbcK..',
    '..KabbbbcbbccK..',
    '..KnmmonmmonmpK.',
    '..KooqpooqpooqK.',
    '..KpnmmonmmonqK.',
    '..KqooqpooqpoqK.',
    '...KnmmonmmopK..',
    '...KooqpooqpqK..',
    '...KpnmmonmmqK..',
    '...KqooqpooqqK..',
    '....KoqKoqKoqK..',
    '.....KK.KK.KK...',
    '................',
  ],
});

// An Arm Guard: a cuff of iron lying on its side, its open end toward the eye showing the hide lining, a
// // strap round its waist and two rivets.
icon('iron_bracer', {
  pal: { B: 'timber.lt', K: 'root.0', T: 'timber.dk', b: 'timber.face', d: 'iron.dk', f: 'iron.face', h: 'iron.hi', l: 'iron.lt', p: 'iron.pit', s: 'iron.sh', t: 'timber.sh' },
  px: [
    '..........K.....',
    '........KKlK....',
    '.......KlllfK...',
    '......KlllfhfK..',
    '....KKBBBfffdsK.',
    '...KlllBbbfssdK.',
    '..KllhlfbbbsddK.',
    '.KhllfdffbtsddK.',
    'KhhhlfffssttdK..',
    'KhttTlfsssttK...',
    '.KTTppfssddK....',
    '.KlpppfsddK.....',
    '..KlpTTsdK......',
    '...KfsssK.......',
    '....KKsK........',
    '......K.........',
  ],
});

// A Thorned Guard: a cuff of bramble stems wound round and round, their cut ends at the open mouth, the
// // thorns standing out of the turns.
icon('briar_bracer', {
  pal: { I: 'ink', K: 'root.0', T: 'timber.dk', d: 'pine.dk', f: 'pine.face', h: 'pine.hi', l: 'pine.lt', s: 'pine.sh', t: 'timber.sh', w: 'timber.face' },
  px: [
    '..........K.....',
    '.....K..KKfK....',
    '....KwKKThlfK...',
    '.....KtlfThfsK..',
    '.K..KKThlfTlfdK.',
    'KwKKhlfTlfsTfsTK',
    '.KtfThlsTlfdIfKt',
    '.KwlfTlfsTfsdIKK',
    'KwwwwsTlfdIfsK..',
    'KwttTtsTfsdITK..',
    '.KTTTTtdIfsKKtK.',
    '.KtTTITsdIK..K..',
    '..KtIIITsK......',
    '...KTTTTK.......',
    '....KKTK........',
    '......K.........',
  ],
});

// A Long Glove of hide that runs to the elbow, its four fingers plated in dark Jalit.
icon('reach_gauntlet', {
  pal: { C: 'cinder.sh', K: 'root.0', c: 'cinder.lt', d: 'timber.dk', f: 'timber.face', l: 'timber.lt', s: 'timber.sh' },
  px: [
    '...K.K.K.K......',
    '..KcKcKcKcK.....',
    '..KCKCKCKCK.....',
    '..KCcCcCcCKK....',
    '..KCCCCCCCKcK...',
    '..KlffffffCcK...',
    '..KlffffffCsK...',
    '..KlfffffffsK...',
    '...KlffffsKK....',
    '...KlffffsK.....',
    '...KlffffsK.....',
    '...KlffffsK.....',
    '...KlffffsK.....',
    '...KdddddK......',
    '....KKKKK.......',
    '................',
  ],
});

// A Locket: a small hinged case of gold hung on a fine chain, its hinge on the left and its catch on
// the right.
icon('heart_locket', {
  pal: { K: 'root.0', Y: 'gold.lt', c: 'iron.sh', h: 'gold.hi', u: 'gold.sh', y: 'gold.face' },
  px: [
    '..K.........K...',
    '.KcK.......KcK..',
    '..KcK.....KcK...',
    '...KcK...KcK....',
    '....KcKKKcK.....',
    '.....KcYcK......',
    '.....KYYuK......',
    '....KhyyyuK.....',
    '...KYyyyyyuK....',
    '...KYyuyyyuK....',
    '...KYyyyyyuuK...',
    '....KyyyyuuK....',
    '.....KuuuuK.....',
    '......KKKK......',
    '................',
    '................',
  ],
});

// A Crystal Charm: a blue crystal in an iron mount of four claws, hung from a cord.
icon('mana_charm', {
  pal: { A: 'arm', I: 'iron.lt', K: 'root.0', a: 'arm.dk', c: 'straw.sh', h: 'aether.hi', i: 'iron.sh', l: 'arm.lt' },
  px: [
    '.......K........',
    '......KcK.......',
    '.....KcKcK......',
    '....KcKKKcK.....',
    '.....KcicK......',
    '......KiK.......',
    '.....KiIiK......',
    '....KiAaAiK.....',
    '....KlAAaaK.....',
    '....KhAAaaK.....',
    '....KiAAaiK.....',
    '.....KiaiK......',
    '......KiK.......',
    '.......K........',
    '................',
    '................',
  ],
});

// A Crystal Pendant: the Locket and the Crystal Charm hung one below the other from a single chain.
icon('soul_reliquary', {
  pal: { A: 'arm', I: 'iron.lt', K: 'root.0', Y: 'gold.lt', a: 'arm.dk', c: 'iron.sh', h: 'aether.hi', i: 'iron.sh', l: 'arm.lt', u: 'gold.sh', y: 'gold.face' },
  px: [
    '....K.....K.....',
    '...KcK...KcK....',
    '....KcKKKcK.....',
    '.....KcYcK......',
    '.....KYYuK......',
    '....KYyyyuK.....',
    '....KYyyyuK.....',
    '.....KuuuK......',
    '......KiK.......',
    '.....KiIiK......',
    '....KiAaAiK.....',
    '....KlAAaaK.....',
    '....KhAAaaK.....',
    '.....KAaaK......',
    '......KaK.......',
    '.......K........',
  ],
});

// A Worn Coin: a disc of gold with a head stamped on its face, worn soft, and a bite out of its edge where
// someone tried it with their teeth.
icon('lucky_coin', {
  pal: { K: 'root.0', d: 'gold.dk', f: 'gold.face', h: 'gold.hi', l: 'gold.lt', s: 'gold.sh' },
  px: [
    '................',
    '......KKKK......',
    '....KKllllKK....',
    '...KllhffllfK...',
    '..KllffffffddK..',
    '..KlffhllffdK...',
    '.KllfflllsdK....',
    '.KlfflllsffdK...',
    '.KlfffllsffdK...',
    '.KllffflsffdK...',
    '..KlfflllsdK....',
    '..KffffffffdK...',
    '...KfssffssdK...',
    '....KKssssKK....',
    '......KKKK......',
    '................',
  ],
});

// A Vanahar Sprig: a shoot off Vanahar's body, three leaves still opening on it and a knot of root at
// its foot.
icon('mossheart_sprig', {
  pal: { G: 'growth.lt', K: 'root.0', g: 'growth', r: 'timber.dk', t: 'timber.sh' },
  px: [
    '..........KK....',
    '.........KGGK...',
    '.....KK.KGgGK...',
    '....KGGKKGgK....',
    '...KGgGGKtK.....',
    '....KGgtKtK.....',
    '.....KKttKKK....',
    '......KtKKGGK...',
    '......KtKGgGGK..',
    '......KttGgKK...',
    '......KtKKK.....',
    '.....KrtrK......',
    '....KrKrKrK.....',
    '...KrKKrKK......',
    '....K..K........',
    '................',
  ],
});

// A Knuckle Band: four iron rings in a row rising to the right, their finger holes open, a gold grip bar
// along their lower side, and the Eyeglass's blue lens set in the first ring with a glint.
icon('duelists_sigil', {
  pal: { K: 'root.0', a: 'gold.lt', b: 'gold.face', c: 'gold.sh', d: 'iron.face', e: 'iron.lt', f: 'iron.sh', g: 'iron.dk', j: 'snow.hi', v: 'aether.face', w: 'aether.lt' },
  px: [
    '................',
    '..........KKK...',
    '.........KeedK..',
    '.......KKeeKddK.',
    '.....KKeeeK.KfK.',
    '....KeeeKddKffK.',
    '...KeeeeKKdffbcK',
    '..KeeeKddffbccK.',
    '.KejedKKffbccK..',
    '.KewvdfffccKK...',
    '.KddvffbccK.....',
    '..KdffbccK......',
    '...KKccKK.......',
    '.....KK.........',
    '................',
    '................',
  ],
});

// A Ratan Lens: a round glass in a thick rim of Akas with a loop for a cord, a glint across the glass, two slivers of
// Sakal laid flat inside it, angular and pink.
icon('prism_lens', {
  pal: { K: 'root.0', a: 'aether.dk', b: 'aether.face', c: 'aether.lt', d: 'aether.sh', e: 'prism.lt', f: 'prism.sh', g: 'snow.face', h: 'snow.hi', i: 'snow.lt' },
  px: [
    '...........KK...',
    '.....KKKKKKcbK..',
    '....KcccccKcKdK.',
    '...KccccccbKadK.',
    '..KcciiiiibbKK..',
    '.KcciihiiiiddK..',
    'KcciihiiiiggaaK.',
    'KccihiiiigggaaK.',
    'KcciiiiiggggaaK.',
    'KcciiiiegggeaaK.',
    'KcciiiefggegaaK.',
    '.KbbiefggefaaK..',
    '..KbdgggggaaK...',
    '...KdaaaaaaK....',
    '....KaaaaaK.....',
    '.....KKKKK......',
  ],
});

// An Eyeglass: ground glass in a gold rim with a short handle to hold it to the eye.
icon('marksman_lens', {
  pal: { G: 'snow.lt', K: 'root.0', Y: 'gold.lt', g: 'snow.hi', q: 'snow.face', u: 'gold.sh', y: 'gold.face' },
  px: [
    '................',
    '......KKKK......',
    '.....KYYYYK.....',
    '....KYGGGGyK....',
    '...KYGgGGGGuK...',
    '...KYGGGGGGuK...',
    '...KyGGGGGquK...',
    '...KyGGGGqquK...',
    '....KyGqqquK....',
    '....KuuyuuuK....',
    '...KuuKKKKK.....',
    '..KuuK..........',
    '.KuuK...........',
    '.KuK............',
    '..K.............',
    '................',
  ],
});

// Guhamat Cap: a ring of the cap's flesh with three small caps standing on it, the feeders that form on
// // it, each lit on its crown with its gills dark under the rim, spores settled on them.
icon('mycelial_crown', {
  pal: { K: 'root.0', a: 'umbra.dk', b: 'umbra.face', c: 'umbra.lt', d: 'umbra.pit', e: 'umbra.sh', x: 'lumen.lt' },
  px: [
    '................',
    '......KKKK......',
    '..K..KccccK..K..',
    '.KcKKccxcccKKcK.',
    'KcxcKccccxeKcccK',
    'KcbbbKcbbeKcxbeK',
    'KddddKddddKddddK',
    '.KcbK.KcbK.KcbK.',
    '.KceK.KceK.KceK.',
    '.KbaKKKbaKKKbaK.',
    'KbbbbbbbbbbbbbeK',
    'KbeeeeeeeeeeeeaK',
    'KeeeeeeeeeeeeedK',
    '.KeaaaaaaaaaadK.',
    '..KKKKKKKKKKKK..',
    '................',
  ],
});

// Cairn Gem: a piece of the housing broken off below a pointed niche, its lamp gem still set in it, bright
// // and not lit; a course line across its foot.
icon('sovereign_light', {
  pal: { K: 'root.0', a: 'ember.dk', b: 'ember.hi', c: 'ember.lt', d: 'stone.dk', e: 'stone.face', f: 'stone.hi', g: 'stone.lt', h: 'stone.sh' },
  px: [
    '.......KK.......',
    '......KfeK......',
    '.....KgeeeK.....',
    '....KgehheeK....',
    '...KgedaaeeeK...',
    '...KgdabcaehK...',
    '..KghabbccageK..',
    '..KghabcccaghK..',
    '..KghacccaaghK..',
    '..KgeeaaaagehK..',
    '..KgeeggggeehK..',
    '.KghhhheehheeeK.',
    '.KgeeeeeeeeeedK.',
    '.KeeeeeeeehhdK..',
    '..KehhhhhdKKK...',
    '...KKKKKKK......',
  ],
});

// A Whistle: a tube of bone on the diagonal, its mouth end thick and pale with the window cut dark behind
// it, two finger holes along its body, the lower end packed with dark Tama flesh.
icon('binders_whistle', {
  pal: { K: 'root.0', a: 'clay.dk', b: 'clay.face', c: 'clay.lt', d: 'clay.sh', f: 'salt', g: 'umbra.dk', h: 'root.1', u: 'umbra.pit' },
  px: [
    '................',
    '...........KK...',
    '..........KcfK..',
    '.........KcffcK.',
    '........KcfcbbdK',
    '.......KcchhbddK',
    '......KcbbhddKK.',
    '.....KcbbbddK...',
    '....KcbhbddK....',
    '...KcbbbddK.....',
    '..KcbhbddK......',
    '.KcbbbddK.......',
    '.KgbbddK........',
    '.KugddK.........',
    '..KuuK..........',
    '...KK...........',
  ],
});

// A Shell: iron beaten into the fan of a scallop round a lump of rust, its plates raised in ribs that spread from the
// hinge, each lit on its left, the rust showing red in the seams where the plates part.
icon('magnet_shell', {
  pal: { K: 'root.0', a: 'brick.face', b: 'brick.sh', c: 'iron.dk', d: 'iron.face', e: 'iron.lt', f: 'iron.sh' },
  px: [
    '................',
    '................',
    '......KKK.......',
    '..KKKKfeeKKKK...',
    '.KfeaffddaffeK..',
    'KKfddafddffddKK.',
    'afffdafddffdaacK',
    'daffdafdafddaccd',
    'ddaffdfdafdaccdd',
    'ffdafdbdfdbccdda',
    'fffdbfbdfdcddaaK',
    'KKKffbdddcdbKKK.',
    '...KKfddcdKK....',
    '....KffccccK....',
    '...KfccKKcccK...',
    '....KKK..KKK....',
  ],
});

// A Dark Cloak hung by its hood: Crystal Fiber woven with Tama flesh, so dark it nearly vanishes, only the hood's crown
// and its left edge catching the light, the hood's mouth black, the hem fraying away in tongues of different lengths.
icon('shadow_cloak', {
  pal: { K: 'root.0', a: 'ink', b: 'umbra.dk', c: 'umbra.face', d: 'umbra.pit', e: 'umbra.sh' },
  px: [
    '......KKK.......',
    '.....KcccK......',
    '....KceeedK.....',
    '...KceaaaabK....',
    '...KceaaaabK....',
    '..KceebaabddK...',
    '..KcebbbbbbdK...',
    '.KcebbbdbbbddK..',
    '.KcebbdbbbdddK..',
    '.KcebbdbbbbddK..',
    'KcebbbdbbbddddK.',
    'KcebbdbbbbdbddK.',
    'KcebbdbbbdbbddK.',
    'KceKbbdbKdbKdK..',
    '.KeKKbdK.KbKK...',
    '..K.KbK...K.....',
  ],
});

// A Kankal Plate: a broad plate of its pale dense matter, worn smooth on the face, the layers of it
// showing along the broken lower edge.
icon('wardens_aegis', {
  pal: { K: 'root.0', d: 'clay.pit', f: 'clay.face', h: 'salt', l: 'clay.lt', s: 'clay.dk', w: 'clay.sh' },
  px: [
    '..KKKKKKKKKKKK..',
    '.KhlllllllllllK.',
    '.KlffffwfffffsK.',
    '.KlfffflwffffsK.',
    '.KlfffflwffffsK.',
    '.KlfffflwffffsK.',
    '.KlfffflwffffsK.',
    '.KlfffflwffffsK.',
    '..KlffflwfffsK..',
    '..KlffflwfffsK..',
    '...KlfflwffsK...',
    '....KlflwfsK....',
    '.....KlwssK.....',
    '......KddK......',
    '.......KK.......',
    '................',
  ],
});

// A Maruhar Lure: a ball of sandstone bound round with gold bands, raw meat showing in the gap, hung on a
// cord.
icon('sunken_lure', {
  pal: { K: 'root.0', R: 'blood', Y: 'gold.lt', c: 'straw.sh', f: 'clay.face', l: 'clay.lt', r: 'blood.dk', s: 'clay.sh', u: 'gold.sh', y: 'gold.face' },
  px: [
    '.......K........',
    '......KcK.......',
    '......KcK.......',
    '......KcK.......',
    '.....KYYuK......',
    '....KlYyfsK.....',
    '...KlflYyfsK....',
    '..KlfffYyffsK...',
    '..KYYYYYYYYuK...',
    '..KlffRryffsK...',
    '..KlffRryfssK...',
    '..KffffYyfssK...',
    '...KfffYyssK....',
    '....KssYusK.....',
    '.....KuuKK......',
    '......KK........',
  ],
});

// A Kankal Bell: a cup of iron cast with a Hirak gem in its wall, its lip flared, hung from a loop.
icon('warden_bell', {
  pal: { G: 'lumen.lt', K: 'root.0', d: 'iron.dk', f: 'iron.face', g: 'lumen.face', l: 'iron.lt', s: 'iron.sh' },
  px: [
    '.......KK.......',
    '......KllK......',
    '.....KlKKsK.....',
    '.....KlffsK.....',
    '....KlfffssK....',
    '....KlfffssK....',
    '...KlffGgfssK...',
    '...KlfGGgssK....',
    '...KlffgfsssK...',
    '..KlfffffsssK...',
    '.KlffffffssssK..',
    '.KssssssssssdK..',
    '..KKKKKddKKKK...',
    '.......KK.......',
    '................',
    '................',
  ],
});

// A Guhamat Smoker: a cup of Antar on three chains, the Kavak sacs in it smouldering, their smoke
// rising thin.
icon('spore_censer', {
  pal: { K: 'root.0', c: 'umbra.dk', f: 'umbra.face', g: 'lumen.lt', l: 'umbra.lt', s: 'umbra.sh', w: 'rift.lt' },
  px: [
    '.......K........',
    '......KwK.......',
    '.....KwK........',
    '.....KKwKK......',
    '....KcKwKcK.....',
    '...KcK.K.KcK....',
    '..KcKKKKKKKcK...',
    '..KlllllllllK...',
    '.KlfgfgfgfffsK..',
    '.KlffffffffssK..',
    '..KlfffffffsK...',
    '...KlffffssK....',
    '....KsssssK.....',
    '.....KKsKK......',
    '.....KsssK......',
    '......KKK.......',
  ],
});

// A Jimut Kite: a diamond of Crystal Fiber on a Tala spar, a grouse feather tied to its tail and its cord
// running off below.
icon('storm_kite', {
  pal: { F: 'clay.lt', G: 'clay.dk', K: 'root.0', c: 'clay.face', f: 'straw.face', l: 'straw.lt', o: 'noct.face', p: 'noct.sh', s: 'straw.sh' },
  px: [
    '.......K........',
    '......KpK.......',
    '.....KlpfK......',
    '....KllpffK.....',
    '...KlllpffsK....',
    '..KllllpfffsK...',
    '.KoooooooooooK..',
    '..KlllfpffssK...',
    '...KllfpfssK....',
    '....KlfpfsK.....',
    '.....KfpsK......',
    '......KpKK......',
    '......KcKFK.....',
    '.....KcKFGK.....',
    '....KcK.KGK.....',
    '.....K...K......',
  ],
});

// ---- kits ----

// A Recall Stone: stone cut to flat facets, its top dressed level, lines cut from its corners in to a
// Hirak gem of the deep rock set where they meet.
icon('recall_stone', {
  pal: { K: 'root.0', a: 'lumen.face', b: 'lumen.hi', c: 'lumen.sh', d: 'stone.dk', e: 'stone.face', f: 'stone.hi', g: 'stone.lt', h: 'stone.sh' },
  px: [
    '................',
    '................',
    '.....KKKKKK.....',
    '....KfggggeK....',
    '...KfgggggehK...',
    '..KggdggggdehK..',
    '.KgeeedgggdehhK.',
    '.KgeeeedbadehhK.',
    '.KgeeeeeacehhhK.',
    '.KeeeeedeedhhhK.',
    '..KeeddeeeedhK..',
    '...KdhhhhhhhK...',
    '....KhhhhhhK....',
    '.....KKKKKK.....',
    '................',
    '................',
  ],
});

// A Door: three planks on a frame, a brace across them, iron strap hinges across the rails from the left and a ring to pull it on
// the right.
icon('door', {
  pal: { K: 'root.0', b: 'timber.lt', c: 'timber.face', d: 'timber.sh', e: 'iron.lt', f: 'iron.sh', g: 'timber.dk' },
  px: [
    '...KKKKKKKKKK...',
    '..KbbbbbbbbbbK..',
    '..KcccdccdccdK..',
    '..KeefbbbbbbdK..',
    '..KdddgdddgdgK..',
    '..KcccdccdbgdK..',
    '..KcccdccbgcdK..',
    '..KcccdcbgdedK..',
    '..KcccdbgcdcdK..',
    '..KcccbgccdcdK..',
    '..KeefbbbbbbdK..',
    '..KdddgdddgdgK..',
    '..KcccdccdccdK..',
    '..KddddddddddK..',
    '...KKKKKKKKKK...',
    '................',
  ],
});

// The Cairn Key: a block of Hirak bound in bands of Gahan for its bow, a Gahan shaft, and a bit cut with
// the slivers and shards set in it.
icon('cairn_key', {
  pal: { E: 'eclipse.dk', K: 'root.0', L: 'lumen.lt', e: 'eclipse.face', h: 'lumen.hi', l: 'lumen.face', s: 'aether.lt', w: 'rift.hi' },
  px: [
    '..KKKKKK........',
    '.KeeeeeeK.......',
    'KeLLeLLeK.......',
    'KeLhelLEK.......',
    'KeeeeeeEK.......',
    'KeLLeLlEK.......',
    'KeLlelLEK.......',
    '.KEEeEEEK.......',
    '..KKKeEK........',
    '....KeEKK.......',
    '....KeEeeK......',
    '....KeEwEK......',
    '....KeEKK.......',
    '....KeEeeK......',
    '....KeEsEK......',
    '.....KKKK.......',
  ],
});

// A Steel Saw for two: a long blade, its back straight and its toothed edge bellied, big teeth along the whole of it,
// and a wooden grip standing up at each end in an iron ferrule.
icon('cutter_saw', {
  pal: { K: 'root.0', a: 'iron.dk', b: 'iron.face', c: 'iron.lt', d: 'iron.sh', e: 'timber.face', f: 'timber.lt', g: 'timber.sh' },
  px: [
    '........KgK.....',
    '........KfgKK...',
    '.........KacbK..',
    '.........KcbdaK.',
    '........KcbdaK..',
    '.......KcbbaK...',
    '......KcbbdK....',
    '.....KcbbdK.....',
    '..KKKcbbdK......',
    '.KffcbbbdK......',
    'KffegbbdaK......',
    'ffeKegdaK.......',
    'KfeKKegK........',
    '.KfeeggK........',
    '..KfggK.........',
    '...KfK..........',
  ],
});

// A Hollow Gate: an arch of the hollow's grey-green stone, lit down its left jamb and shaded down its right, raised
// round an opening on the far side's violet dark, with a piece of Kankal Remains pale in its middle.
icon('hollow_gate_kit', {
  pal: { K: 'root.0', l: 'gloom.lt', f: 'gloom.face', s: 'gloom.sh', d: 'umbra.dk', W: 'clay.lt', w: 'clay.face' },
  px: [
    '......KKKKK.....',
    '....KKllllfKK...',
    '...KllffffffsK..',
    '..KlffsKKKsfssK.',
    '.KlfsKKddddKKssK',
    '.KlfKdddddddKssK',
    '.KlfKddWWWddKfsK',
    '.KlfKddWwwddKfsK',
    '.KlfKdddwwddKfsK',
    '.KlfKdddddddKfsK',
    '.KlfKdddddddKfsK',
    '.KlfKdddddddKfsK',
    '.KlfKKKKKKKKKfsK',
    '.KlffffffffffssK',
    '..KKKKKKKKKKKKK.',
    '................',
  ],
});

// An Island Gate: four bars of Tala crossed at the corners and lashed there, each bar running a texel past the lashing,
// the pale Jimut Remains filling the square between them and curling in on itself.
icon('rift_gate_kit', {
  pal: { K: 'root.0', a: 'noct.dk', b: 'noct.face', c: 'noct.lt', d: 'noct.sh', e: 'snow.face', f: 'snow.hi', g: 'snow.lt', h: 'snow.sh', i: 'straw.lt', j: 'straw.sh' },
  px: [
    '..KK........KK..',
    '.KcbKKKKKKKKbdK.',
    'KcijccccccccijcK',
    'KdjjddddddddjjdK',
    '.KcbggggggggbdK.',
    '.KcbgghhhgggbdK.',
    '.KcbgggfghggbdK.',
    '.KcbgheegghgbdK.',
    '.KcbgheghehgbdK.',
    '.KcbgghgghggbdK.',
    '.KcbggghhgggbdK.',
    '.KcbggggggggbdK.',
    'KbijbbbbbbbbijbK',
    'KajjaaaaaaaajjaK',
    '.KcbKKKKKKKKbdK.',
    '..KK........KK..',
  ],
});

// Water held in the hand: a drop, lit down its left side with a glint, the deep blue gathering on its right and
// under it a little of the sky's paler blue; outlined like any thing, not the tile laid flat.
icon('water', {
  pal: { O: 'root.0', H: 'snow.hi', L: 'arm.lt', b: 'arm', d: 'arm.dk', a: 'aether.lt' },
  px: [
    '................',
    '.......OO.......',
    '......OLbO......',
    '......OLbO......',
    '.....OLbbdO.....',
    '.....OLbbdO.....',
    '....OLLbbbdO....',
    '....OLbbbbdO....',
    '...OLHbbbbbdO...',
    '...OLHbbbbbdO...',
    '...OLLbbbbbdO...',
    '...OLbbbbbddO...',
    '...ObbbbbaddO...',
    '....ObbbbaddO...',
    '.....OOOOOO.....',
    '................',
  ],
});

// Lava held in the hand: a lump of crust, the plate on the lit side paler, the melt glowing in the crack that forks
// through it, brightest where the crack meets itself.
icon('lava', {
  pal: { O: 'root.0', f: 'cinder.face', s: 'cinder.sh', k: 'cinder.dk', e: 'ember', l: 'ember.lt', h: 'ember.hi' },
  px: [
    '................',
    '................',
    '................',
    '.....OOOOOOO....',
    '....OffffflsOO..',
    '...OffffffelssO.',
    '..OfffffffelsssO',
    '.OffffffffelsssO',
    '.OfffffffehlsssO',
    '.OfffssseellsskO',
    '.OsssselsselsskO',
    '.OssselsssslekkO',
    '..OsselsskkklekO',
    '...OkekkkkkkkkO.',
    '....OOOOOOOOOO..',
    '................',
  ],
});

// ---- step 5: the older animals' remains, the Spent Charge, and two of the first comers' old things ----

// Mahatam Remains: the shed skin of the old shade, a sheet of its dark hanging from one point, folded down its length
// and torn into three tatters at the foot, the folds' hollows near black.
icon('elder_shade_remains', {
  pal: { K: 'root.0', h: 'umbra.lt', f: 'umbra.face', s: 'umbra.sh', d: 'umbra.dk', r: 'root.2' },
  px: [
    '................',
    '......KKK.......',
    '.....KhfsK......',
    '....KhffssK.....',
    '...KhfhfsdsK....',
    '...KhfhfsdsK....',
    '..KhffhfsdssK...',
    '..KhfhffsdsdK...',
    '.KhffhffsddsdK..',
    '.KhfrhffsdrsdK..',
    'KhffrhfssdrsddK.',
    'KhfrrhfsddrrsdK.',
    'KffrKhfsdKrsddK.',
    '.KfK.KfsK.KsdK..',
    '..K...KK...KK...',
    '................',
  ],
});

// Mahakaddam Remains: its jaw seen from above, a horseshoe of mossed hide with blunt bone pegs set along the inside,
// left and right in turn, the way it closes on what walks into the mud.
icon('elder_lurker_remains', {
  pal: { K: 'root.0', m: 'pine.lt', g: 'pine.face', s: 'pine.sh', d: 'pine.dk', t: 'clay.lt' },
  px: [
    '................',
    '..KKK......KKK..',
    '.KmgsK....KmgsK.',
    '.KmgsKK...KmgsK.',
    '.KmgggtK.KKmgsK.',
    '.KmgsKK.KtgggsK.',
    '.KmgsKK..KKmgsK.',
    '.KmgggtK.KKmgsK.',
    '.KmgsKK.KtgggsK.',
    '.KmgsK...KKmgsK.',
    '.KmgsKKKKKKmgsK.',
    '.KmggggggggggsK.',
    '..KssgggggggsdK.',
    '...KdddddddddK..',
    '....KKKKKKKKK...',
    '................',
  ],
});

// Dressed Plate: a plate off the store's stone-eater, dressed stone it ate and grew back as its hide: a thick slab
// with the first comers' three pressed strokes still on it, and a bite out of its right edge.
icon('elder_gnawer_remains', {
  pal: { K: 'root.0', h: 'stone.hi', l: 'stone.lt', f: 'stone.face', s: 'stone.sh', d: 'stone.dk', p: 'stone.pit' },
  px: [
    '................',
    '................',
    '.....KKKKKK.....',
    '...KKhllllfKK...',
    '..KhllfffffffK..',
    '.KhlfdfdfdfffsK.',
    '.KlffffffffffsK.',
    '.KlffffffffsKK..',
    '.KlffffffffsK...',
    '.KffffffffffsK..',
    '.KssssssssssdK..',
    '.KdddddddddddK..',
    '..KppppppppppK..',
    '...KKKKKKKKKK...',
    '................',
    '................',
  ],
});

// Grown Edge: the vault knight's limb, grown to an edge: a hooked blade of teal growth, its inner curve the edge,
// rising from the grey knot of stem it grew out of.
icon('elder_knight_remains', {
  pal: { K: 'root.0', h: 'noct.hi', l: 'noct.lt', f: 'noct.face', s: 'noct.sh', d: 'noct.dk', g: 'gloom.face', i: 'gloom.lt' },
  px: [
    '................',
    '...KK...........',
    '..KhlK..........',
    '..KhfK..........',
    '.KhlfK..........',
    '.KhlfdK.........',
    '.KhffsdK........',
    '.KhlffsdK.......',
    '..KhlffsdK......',
    '..KKhlffsdKK....',
    '...KKhlfffsdKK..',
    '.....KKhffgggsK.',
    '.......KKgiigsK.',
    '.........KggssK.',
    '..........KKKK..',
    '................',
  ],
});

// Mahavak Remains: a forepaw of the stalker of the heights, white fur thick down the leg and three hooked claws of
// pale horn at the foot.
icon('elder_stalker_remains', {
  pal: { K: 'root.0', h: 'snow.hi', l: 'snow.lt', f: 'snow.face', s: 'snow.sh', d: 'snow.dk', c: 'clay.lt' },
  px: [
    '................',
    '..KKK...........',
    '.KhlfK..........',
    '.KhlfsK.........',
    '..KhlfsK........',
    '..KhlffsK.......',
    '...KhlffsK......',
    '...KhlfffsKK....',
    '...KhllfffssKK..',
    '..KhllfffffssdK.',
    '..KlfffffffssdK.',
    '..KsffssffsssdK.',
    '...KcKKcKKcKKK..',
    '....KcKKcKKcK...',
    '.....K..K..K....',
    '................',
  ],
});

// Mahakantak Remains: a length of the walking thicket's stem, dark wood, with three of its great hooked thorns still
// on it, set by turns along it, two on one side and one on the other.
icon('elder_thorn_remains', {
  pal: { K: 'root.0', l: 'timber.face', s: 'timber.dk', t: 'straw.lt' },
  px: [
'............KK..',
    '........K..KlsK.',
    '.......KtKKlsK..',
    '........KtlsK...',
    '........KlsK....',
    '.......KlsK.....',
    '......KlstK.....',
    '.....KlsKKtK....',
    '.K..KlsK..K.....',
    'KtKKlsK.........',
    '.KtlsK..........',
    '.KlsK...........',
    'KlsK............',
    '.KK.............',
    '................',
    '................',
  ],
});

// Mahajat Remains: one wing of the roost's oldest, spread: the arm bone along its top, two finger bones down and out,
// and the dark skin between them ending in a scalloped edge.
icon('elder_bat_remains', {
  pal: { K: 'root.0', b: 'clay.lt', c: 'clay.sh', l: 'brick.face', m: 'brick.sh', n: 'brick.dk' },
  px: [
    '................',
    '................',
    '.KKKKKKKKKKKK...',
    'KbbbbbbbbbbbbK..',
    'KcbllmmmmmmmcK..',
    '.KblbmmmmmmmnK..',
    '.KbllbmmmmmnK...',
    '.KblmlbmmmmnK...',
    '.KblmmlbmmnnK...',
    '.KbmmmmlbmnK....',
    '.KbmmmmmlbnK....',
    '.KbmmmmnKlbK....',
    '.KbmmnnK.KbK....',
    '.KbnnKK..KK.....',
    '.KbKK...........',
    '..K.............',
  ],
});

// Broad Scale: one of the rim flier's scales, as wide as a hand, pale with its rings of growth round the root it
// grew from, the root a short stub at its foot.
icon('elder_ray_remains', {
  pal: { K: 'root.0', h: 'aether.hi', l: 'aether.lt', f: 'aether.face', s: 'aether.sh', d: 'aether.dk', r: 'rift.lt' },
  px: [
    '................',
    '................',
    '................',
    '.....KKKKKK.....',
    '...KKhllllfKK...',
    '..KhllffffffsK..',
    '.KhlffddddffssK.',
    '.KlfddffffddfsK.',
    '.KlfdffrrffdfsK.',
    '.KlfdfrffrfdssK.',
    '.KfsdfrffrfdsdK.',
    '..KsddrffrddsK..',
    '...KKsdssdsKK...',
    '.....KKddKK.....',
    '.......KK.......',
    '................',
  ],
});

// Spire Crystal: the stand's oldest spire, broken off at its root and stood up: one tall six-sided crystal with its
// sides parallel and its point cut in facets, a lit face, a middle face and a shaded face, the break dark at its foot.
icon('elder_shard_remains', {
  pal: { K: 'root.0', h: 'rift.hi', l: 'rift.lt', f: 'rift.face', s: 'rift.sh', d: 'rift.dk', p: 'rift.pit' },
  px: [
    '................',
    '.......KK.......',
    '......KhfK......',
    '.....KlhfsK.....',
    '....KlhffsdK....',
    '....KlhffsdK....',
    '....KlhffsdK....',
    '....KlfffsdK....',
    '....KlhfssdK....',
    '....KlhffsdK....',
    '....KlhffsdK....',
    '....KlhffsdK....',
    '....KlhffsdK....',
    '....KpdpdpdK....',
    '.....KKKKKK.....',
    '................',
  ],
});

// Spent Charge: what a held night leaves in the great stone, the lees burned through: a cake of pale crust cracked
// from its middle outward, a last dull red where the cracks meet.
icon('spent_charge', {
  pal: { K: 'root.0', l: 'clay.lt', f: 'clay.face', s: 'clay.sh', d: 'clay.dk', c: 'clay.pit', e: 'ember.dk' },
  px: [
    '................',
    '................',
    '................',
    '................',
    '.....KKKKKK.....',
    '...KKllllffKK...',
    '..KllffcffffsK..',
    '.KlfffcffcfffsK.',
    '.KlffcceffcffsK.',
    '.KffcfeecffcfsK.',
    '.KsfcffcffffssK.',
    '.KdsssssssssddK.',
    '..KddddddddddK..',
    '...KKKKKKKKKK...',
    '................',
    '................',
  ],
});

// Wire Net: a net of drawn wire gathered to an iron ring, the mesh opening as it hangs with the dark showing
// through it, three lead weights on its foot to carry it over a flier when it is thrown.
icon('flier_net', {
  pal: { K: 'root.0', i: 'iron.lt', f: 'iron.face', s: 'iron.sh', w: 'root.3' },
  px: [
    '................',
    '......KKKK......',
    '.....KiKKsK.....',
    '.....KisssK.....',
    '......KfsK......',
    '.....KKiKsK.....',
    '....KKiKKKsK....',
    '...KKiKiKsKsK...',
    '..KKiKKKsKKKsK..',
    '.KKiKiKiKsKsKsK.',
    '.KiKKKiKKKsKKKK.',
    '.KKiKiKiKsKsKsK.',
    '.KwwKKKwwKKKwwK.',
    '..KK...KK...KK..',
    '................',
    '................',
  ],
});

// Sealed Jar: a jar of fired clay with a lid of stone, the lid bound down with cord round the neck, and a band of
// pressed marks round its shoulder where the first comers sealed it.
icon('lees_jar', {
  pal: { K: 'root.0', l: 'clay.lt', f: 'clay.face', s: 'clay.sh', d: 'clay.dk', h: 'stone.lt', g: 'stone.face', c: 'straw.sh' },
  px: [
    '................',
    '......KKKK......',
    '.....KhggsK.....',
    '....KccccccK....',
    '.....KlffsK.....',
    '...KKllfffsKK...',
    '..KllffffffsK...',
    '.KlffffffffssK..',
    '.KlfdfdfdffssK..',
    '.KlfffffffsssK..',
    '.KffffffffsssK..',
    '..KfffffsssdK...',
    '...KssssssdK....',
    '....KKKKKKK.....',
    '................',
    '................',
  ],
});
