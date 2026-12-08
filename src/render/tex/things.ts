// The things family: every other drawn item icon (materials, bars, gems, remains, food, draughts, trinkets, kits),
// and the renderer that draws the block items from their block's tiles. The icons are written in the format of
// docs/art/TEXTURES.md section 3 (no heights, no kinds) and drawn by its section 8: one texel of root.0 round every
// silhouette, light from the top left, each thing drawn as what it is.
import { BLOCKS } from '../../data/blocks';
import { type IconDef, TILES, icon } from './map';
import { STEPS, entry, entryIndex, rampOf } from './ramps';

// ---- the block-icon renderer (docs/art/TEXTURES.md section 8) ----
//
// A block item is drawn from variant 0 of its block's tiles, as the tile families painted them: an iso cube (or a
// full-footprint slab) whose top face is the tile as painted (a step lighter when it is painted dark), whose left
// face takes 0.8 of its light and whose right face 0.62, with root.0 round the outside of the whole; a block that is not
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

/** The run of steps `name` stands in (its ramp light to dark, or its kit colour's short run) and its place there. */
function runOf(name: string): [readonly string[], number] | null {
  const { ramp, step } = rampOf(name);
  if (step >= 0) return [rampSteps(ramp), step];
  const canon = entry(name).name, run = KIT_RUNS.find((r) => r.includes(canon));
  return run ? [run, run.indexOf(canon)] : null;
}

/** The palette name n steps darker (negative: lighter) than `name` in the ramp it was named in, clamped at its ends. */
export function stepped(name: string, n: number): string {
  if (!n) return name;
  const r = runOf(name);
  if (!r) return name;
  const [run, at] = r;
  return run[Math.max(0, Math.min(run.length - 1, at + n))];
}

/** One texel of a face as the renderer needs it: rgb, covered, and tinted. */
interface Face { rgb(x: number, y: number, dark: number): [number, number, number] | null; tinted(x: number, y: number): boolean }

/**
 * A face read from a tile's pixel map: each texel moved `dark` steps in its own ramp. A tile with a drawing of its own
 * for a block icon's face (FACE, below) is read from that drawing instead, at its own seven by seven.
 */
function mapFace(name: string): Face | undefined {
  const d = TILES.get(name);
  if (!d) return undefined;
  const own = FACE.get(name), px = own ? own.px : d.v[0].px, pal: Record<string, string | { c: string; tint?: boolean }> = own ? { ...d.pal, ...own.pal } : d.pal;
  const nameOf = (ch: string): string => { const e = pal[ch]; return typeof e === 'string' ? e : e.c; };
  const tint = (ch: string): boolean => { const e = pal[ch]; return typeof e !== 'string' && !!e.tint; };
  const cache = new Map<string, [number, number, number]>();
  return {
    rgb(x, y, dark) {
      const ch = px[y][x];
      if (ch === '.') return null;
      const k = ch + dark;
      let c = cache.get(k);
      if (!c) { c = shaded(nameOf(ch), dark); cache.set(k, c); }
      return c;
    },
    tinted: (x, y) => px[y][x] !== '.' && tint(px[y][x]),
  };
}

/** `name` moved n steps in its run (clamped at its ends), as rgb. */
function shaded(name: string, n: number): [number, number, number] {
  const [a, b, c] = entry(n ? stepped(name, n) : name).rgb;
  return [a, b, c];
}

/** The commonest colour of a tile's variant 0, by palette name. */
function groundOf(name: string): string | null {
  const d = TILES.get(name);
  if (!d) return null;
  const n = new Map<string, number>();
  for (const row of d.v[0].px) for (const ch of row) if (ch !== '.') n.set(ch, (n.get(ch) ?? 0) + 1);
  let dom = '', dn = 0;
  for (const [ch, k] of n) if (k > dn) { dom = ch; dn = k; }
  if (!dom) return null;
  const e = d.pal[dom];
  return typeof e === 'string' ? e : e.c;
}

/**
 * How many steps lighter a face's tile is laid on a cube: one for a tile painted on a dark step (under 80, where
 * root.0's outline and a root.1 slot would swallow it), and `lift` more for a block still lost on the slot as a
 * whole; but never onto a step lighter than 125, so a dark material (deep rock, the root's greys, whose next step is
 * the pale root.4) stays dark and is not turned into another stone.
 */
function raise(name: string, lift: number): number {
  const g = groundOf(name);
  if (!g || lum(...entry(g).rgb) >= 80) return lift ? raise1(g, lift) : 0;
  return raise1(g, 1 + lift);
}
function raise1(g: string | null, n: number): number {
  let k = 0;
  while (g && k < n && lum(...entry(stepped(g, -(k + 1))).rgb) <= 125 && stepped(g, -(k + 1)) !== stepped(g, -k)) k++;
  return -k;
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
  const put = (x: number, y: number, fc: Face, u: number, v: number, dark: number, buf = out, w = 32, k = 1): void => {
    u = Math.min(15, u | 0); v = Math.min(15, v | 0);
    const c = fc.rgb(u, v, dark);
    if (!c) return;
    const d = (y * w + x) * 4, t = b.tint && fc.tinted(u, v), r = t ? tr / 255 : 1, g = t ? tg / 255 : 1, bl = t ? tb / 255 : 1;
    buf[d] = c[0] * r * k; buf[d + 1] = c[1] * g * k; buf[d + 2] = c[2] * bl * k;
    buf[d + 3] = 255;
  };
  const own = FLAT.get(b.key);
  if (own) {
    // a flat block whose tile is too small a picture for a slot, drawn again at a slot's size in its tile's colours
    for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) {
      const ch = own.px[y >> 1][x >> 1];
      if (ch === '.') continue;
      const [r, g, bb] = entry(own.pal[ch]).rgb, d = (y * 32 + x) * 4;
      out[d] = r; out[d + 1] = g; out[d + 2] = bb; out[d + 3] = 255;
    }
    return;
  }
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
  const top = face(2), left = face(4), right = face(0);
  const win = (name: string, as: 'top' | 'side' | 'slab'): readonly [number, number] => (FACE.has(name) && TILES.has(name) ? [0, 0] : cropOf(name, as));
  const wt = win(b.faces[2], 'top'), wl = win(b.faces[4], h < 1 ? 'slab' : 'side'), wr = win(b.faces[0], h < 1 ? 'slab' : 'side');
  const lift = Math.round(7 * (1 - h)), V = 7 - lift;
  // a see-through face (glass) keeps a body on a dark slot: an empty texel takes the face's palest colour four steps darker
  const through = !opaque ? palest(b.faces[2]) : null;
  const draw = (up: number): Uint8ClampedArray => {
    const S = new Uint8ClampedArray(16 * 16 * 4);
    // a face with a map is laid as painted (raised a step if dark) and shaded by its role, the left at 0.8 and the right
    // at 0.62 of the top's light, so the three faces part on any tile however its own steps run; an old picture keeps
    // its old shading
    const role = (f: number, k: number): [number, number] => (TILES.has(b.faces[f]) ? [raise(b.faces[f], up), [1, 0.8, 0.62][k]] : [k, 1]);
    const [dl, kl] = role(4, 1), [dr, kr] = role(0, 2);
    let [dt, kt] = role(2, 0);
    // a top painted darker than the sides under it (a furnace's lid over its lighter walls) is raised until it is not
    const gl = (f: number, d: number): number => { const g = groundOf(b.faces[f]); return g ? lum(...entry(stepped(g, d)).rgb) : 0; };
    const sides = Math.max(gl(4, dl), gl(0, dr));
    while (TILES.has(b.faces[2]) && gl(2, dt) < sides && gl(2, dt - 1) > gl(2, dt)) dt--;
    const putT = (x: number, y: number, fc: Face, u: number, v: number, dark: number, k: number): void => {
      put(x, y, fc, u, v, dark, S, 16, k);
      if (through && !S[(y * 16 + x) * 4 + 3]) {
        const [r, g, bb] = entry(stepped(through, 4 + dark)).rgb, d = (y * 16 + x) * 4;
        S[d] = r; S[d + 1] = g; S[d + 2] = bb; S[d + 3] = 255;
      }
    };
    for (let y = 1; y <= 14; y++) for (let x = 1; x <= 14; x++) {
      const ty = y - lift, half = x <= 7 ? x : 15 - x; // half: 1 at the outer columns, 7 at the middle two
      const rowTop = 4 - ((half - 1) >> 1), rowBot = 4 + ((half - 1) >> 1); // rows of the top diamond in this column
      if (ty >= rowTop && ty <= rowBot) {
        const px = x + 0.5 - 8, py = ty + 0.5 - 1, A = (px / 7 + py / 3.5) / 2, B = (py / 3.5 - px / 7) / 2;
        const i = Math.max(0, Math.min(6, Math.floor(A * 7))), j = Math.max(0, Math.min(6, Math.floor(B * 7)));
        putT(x, y, top, wt[0] + i, wt[1] + j, dt, kt);
      } else if (ty > rowBot && ty <= rowBot + V) {
        const j = ty - rowBot - 1 + (7 - V);
        if (x <= 7) putT(x, y, left, wl[0] + x - 1, wl[1] + j, dl, kl);
        else putT(x, y, right, wr[0] + x - 8, wr[1] + j, dr, kr);
      }
    }
    return S;
  };
  // a block still darker on the whole than a mean of 60 (root.3 is 72) after its faces are shaded by role is lifted a step at a time (at
  // most two), so it stands off a root.1 slot and its own root.0 outline
  let S = draw(0);
  for (let up = 1; up <= 2 && meanLum(S) < LOST; up++) S = draw(up);
  const on = TOPPER.get(b.key);
  if (on) for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
    const ch = on.px[y][x];
    if (ch === '.') continue;
    const [r, g, bb] = entry(on.pal[ch]).rgb, d = (y * 16 + x) * 4;
    S[d] = r; S[d + 1] = g; S[d + 2] = bb; S[d + 3] = 255;
  }
  ring(S);
  for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) {
    const s = (((y >> 1) << 4) | (x >> 1)) << 2, d = (y * 32 + x) << 2;
    out[d] = S[s]; out[d + 1] = S[s + 1]; out[d + 2] = S[s + 2]; out[d + 3] = S[s + 3];
  }
}

const lum = (r: number, g: number, b: number): number => r * 0.3 + g * 0.59 + b * 0.11;
const LOST = 60;
function meanLum(S: Uint8ClampedArray): number {
  let sum = 0, n = 0;
  for (let p = 0; p < S.length; p += 4) if (S[p + 3]) { sum += lum(S[p], S[p + 1], S[p + 2]); n++; }
  return n ? sum / n : 255;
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

/**
 * Flat blocks whose icon is drawn here rather than laid from their tile, because the tile holds the thing small in
 * its middle (a torch is two texels wide in a block): the icon is the same thing in the same colours, at a slot's size.
 */
const FLAT = new Map<string, IconDef>();
const flat = (key: string, def: IconDef): void => { FLAT.set(key, def); };

/**
 * A tile's face as a block icon shows it, drawn again at seven by seven where no window of the tile says what the block
 * is (a log's whole sawn end, a furnace's mouth, a seam of coal): letters of the tile's own palette, and `pal` for any
 * the drawing adds. The shading by role is laid over it as over any face.
 */
const FACE = new Map<string, { pal: Readonly<Record<string, string>>; px: readonly string[] }>();
const face7 = (name: string, px: readonly string[], pal: Readonly<Record<string, string>> = {}): void => { FACE.set(name, { pal, px }); };

/** A thing standing on a block's top in its icon (the remains a bench is built round), drawn over the cube in the 16 grid. */
const TOPPER = new Map<string, IconDef>();
const topper = (key: string, def: IconDef): void => { TOPPER.set(key, def); };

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

// A hank of plant fibre laid on the diagonal and tied round its middle with a twist of green cord, both ends
// frayed out into loose strands.
icon('fiber', {
  pal: { K: 'root.0', a: 'sap.face', b: 'straw.face', c: 'straw.lt', d: 'straw.sh', e: 'sap.sh' },
  px: [
    '................',
    '...........K.K..',
    '..........KcKbK.',
    '.........KcbKbK.',
    '.........KcbdK..',
    '........KcbdK...',
    '......KKbddK....',
    '.....KaaaaaK....',
    '....KeeeeeK.....',
    '....KcbdKK......',
    '...KbddK........',
    '..KcbdK.........',
    '.KcbKdK.........',
    '.KbKdK..........',
    '..K.K...........',
    '................',
  ],
});

// A hide pegged out flat: the four leg stubs at its corners, its edges wavering, a fold shaded across it.
icon('hide', {
  pal: { K: 'root.0', d: 'clay.dk', f: 'clay.face', l: 'clay.lt', s: 'clay.sh' },
  px: [
    '................',
    '................',
    '..KK........KK..',
    '.KlfKKKKKKKKsdK.',
    '..KlllllfffssK..',
    '...KllffffffsK..',
    '...KlfffsffssK..',
    '..KllffffffsdK..',
    '..KlfffsffssdK..',
    '...KfffffssdK...',
    '...KlfffsssdK...',
    '..KlfffssssddK..',
    '.KfsKKKKKKKKsdK.',
    '..KK........KK..',
    '................',
    '................',
  ],
});

// A long bone, the knuckle at each end swelling into two knobs, its shaft lit along its upper side.
icon('bone', {
  pal: { K: 'root.0', f: 'clay.face', h: 'clay.hi', l: 'clay.lt', s: 'clay.sh' },
  px: [
    '................',
    '..........KK....',
    '.........KhlK...',
    '........KhllfK..',
    '.........KlflsK.',
    '........KlfsKK..',
    '.......KlfsK....',
    '......KlfsK.....',
    '.....KlfsK......',
    '....KlfsK.......',
    '..KKlfsK........',
    '.KhlfsK.........',
    '..KlffsK........',
    '..KfsKK.........',
    '...KK...........',
    '................',
  ],
});

// Crystal Fiber: a bolt of the cloth rolled up, its end showing the turns of the roll, the crystal thread run
// through it catching the light in a pale line round the bolt.
icon('weave', {
  pal: { K: 'root.0', A: 'aether.lt', F: 'straw.lt', L: 'straw.hi', d: 'straw.dk', f: 'straw.face', l: 'straw.lt', s: 'straw.sh' },
  px: [
    '................',
    '................',
    '................',
    '...KKKKKKKKKK...',
    '..KfffLLLLLLLK..',
    '.KfsddflllllllK.',
    '.KsdffdlllAlllK.',
    '.KsdfsdFFFAFFFK.',
    '.KsdssdfffAfffK.',
    '.KfsddsfffAffsK.',
    '..KfsssssssssK..',
    '...KddddddddK...',
    '....KKKKKKKK....',
    '................',
    '................',
    '................',
  ],
});

// A lump of coal: black and broken into flat facets, the facets toward the light a step paler, one glint on an edge.
icon('coal', {
  pal: { K: 'root.0', a: 'root.1', b: 'root.2', c: 'root.3', d: 'root.4', e: 'stone.lt' },
  px: [
    '................',
    '................',
    '................',
    '......KKK.......',
    '....KKdcbKK.....',
    '...KedccbbaK....',
    '..KdccccbbaaK...',
    '..KcccbbbaabK...',
    '.KbccbbaabaaK...',
    '.KbbbaabaaaaK...',
    '..KbbaaaaaKK....',
    '...KaaaaKK......',
    '....KKKK........',
    '................',
    '................',
    '................',
  ],
});

// A knapped flake of flint: dark and glassy, a long triangle drawn to a point, its struck edge lit down the left,
// the ripples of the blow crossing it from the bulb at its foot, the foot nibbled where it was trimmed.
icon('flint', {
  pal: { K: 'root.0', d: 'stone.pit', f: 'stone.sh', h: 'stone.lt', l: 'stone.face', s: 'stone.dk' },
  px: [
    '................',
    '................',
    '...........K....',
    '..........KhK...',
    '.........KhlK...',
    '........KhllsK..',
    '.......KhllfsK..',
    '......KhlffssK..',
    '.....KhlffdssK..',
    '....KhlfdffsdK..',
    '...KhlfdfffsdK..',
    '..KhlldfffssdK..',
    '.KsllsdfssddK...',
    '..KsKKsddKKK....',
    '...K..KKK.......',
    '................',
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

// Moth Dust: a small heap of the pale violet scales a Salaha sheds, a few loose ones caught in the air above it.
icon('moth_dust', {
  pal: { K: 'root.0', a: 'salt', b: 'umbra.dk', c: 'umbra.face', d: 'umbra.hi', e: 'umbra.lt', f: 'umbra.sh' },
  px: [
    '................',
    '................',
    '................',
    '................',
    '..........K.....',
    '...K.....KdK....',
    '..KeK..KK.K.....',
    '...K..KeeK......',
    '.....KeeefK.....',
    '....KeeaeffK....',
    '...KeceeeffcK...',
    '..KeeecefffcbK..',
    '.KceeeeffcfcbbK.',
    '..KKKKKKKKKKKK..',
    '................',
    '................',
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

// An iron bar as a furnace casts it: a square-cut box, top lit, a three-texel stamp sunk in its face.
icon('iron_bar', {
  pal: { K: 'root.0', d: 'iron.dk', f: 'iron.face', h: 'iron.hi', l: 'iron.lt', s: 'iron.sh' },
  px: [
    '................',
    '................',
    '................',
    '................',
    '....KKKKKKKKKK..',
    '...KhlllllllllK.',
    '..KllllllllllsK.',
    '.KffffffffffssK.',
    '.KffdddfffffsdK.',
    '.KssssssssssdK..',
    '..KKKKKKKKKKK...',
    '................',
    '................',
    '................',
    '................',
    '................',
  ],
});

// Gold stays soft under the hammer: a short, tall bar with its corners rounded off and a hammer's dent in its top.
icon('gold_bar', {
  pal: { K: 'root.0', d: 'gold.dk', f: 'gold.face', h: 'gold.hi', l: 'gold.lt', s: 'gold.sh' },
  px: [
    '................',
    '................',
    '................',
    '......KKKKKK....',
    '....KKhlllllKK..',
    '...KllllfflllsK.',
    '..KffffffffssK..',
    '..KffdddfffssK..',
    '..KffffffffssK..',
    '...KsssssssdK...',
    '....KKKKKKKK....',
    '................',
    '................',
    '................',
    '................',
    '................',
  ],
});

// Jalit is heavy and dark: the widest, tallest bar, rough along its back edge and pitted on top, its near top edge
// still hot in the lit step.
icon('cinder_bar', {
  pal: { K: 'root.0', d: 'cinder.dk', f: 'cinder.face', l: 'cinder.lt', p: 'cinder.pit', s: 'cinder.sh' },
  px: [
    '................',
    '................',
    '....KKKKKK.KKK..',
    '...KffsfffKfffK.',
    '..KllllllfflfdK.',
    '.KssssssssssddK.',
    '.KsssdddssssddK.',
    '.KssssssssssdpK.',
    '.KsdssssssdsdpK.',
    '.KdddddddddddpK.',
    '..KKKKKKKKKKKK..',
    '................',
    '................',
    '................',
    '................',
    '................',
  ],
});

// Antar is hollow metal: a rounded bar with a dark channel running the length of its top.
icon('umbrite_bar', {
  pal: { K: 'root.0', d: 'umbra.dk', f: 'umbra.face', h: 'umbra.hi', l: 'umbra.lt', s: 'umbra.sh' },
  px: [
    '................',
    '................',
    '................',
    '......KKKKKKKK..',
    '....KKllllllllK.',
    '...KldddddddlsK.',
    '..KhllllllllssK.',
    '..KfffffffffsdK.',
    '..KffsssffffsdK.',
    '...KssssssssdK..',
    '....KKKKKKKKK...',
    '................',
    '................',
    '................',
    '................',
    '................',
  ],
});

// Tala set harder and lay lower: a thin bar leaning on its long slanted ends, sharp at every corner.
icon('noctrium_bar', {
  pal: { K: 'root.0', d: 'noct.dk', f: 'noct.face', h: 'noct.hi', l: 'noct.lt', s: 'noct.sh' },
  px: [
    '................',
    '................',
    '................',
    '................',
    '................',
    '......KKKKKKKK..',
    '.....KhlllllllK.',
    '....KllllllllsK.',
    '...KffffffffssK.',
    '..KsssddssssdK..',
    '.KdddddddddKK...',
    '..KKKKKKKKK.....',
    '................',
    '................',
    '................',
    '................',
  ],
});

// Ākās is light and long and worked open: a low bar with a long window let through its face.
icon('aether_bar', {
  pal: { K: 'root.0', d: 'aether.dk', f: 'aether.face', h: 'aether.hi', l: 'aether.lt', s: 'aether.sh' },
  px: [
    '................',
    '................',
    '................',
    '................',
    '................',
    '...KKKKKKKKKKK..',
    '..KhlllllllllsK.',
    '.KffffffffffssK.',
    '.KffKKKKKfffssK.',
    '..KsssssssssdK..',
    '...KKKKKKKKKK...',
    '................',
    '................',
    '................',
    '................',
    '................',
  ],
});

// Patik runs with crystal in it: a bar like iron's with two spires of the crystal broken up through its top at one
// end and a pale vein of it showing in its face.
icon('prism_bar', {
  pal: { K: 'root.0', d: 'prism.dk', f: 'prism.face', h: 'prism.hi', l: 'prism.lt', s: 'prism.sh' },
  px: [
    '................',
    '................',
    '..........K.....',
    '.........KhKK...',
    '........KhlKhK..',
    '....KKKKKlslsK..',
    '...KhlllllsllsK.',
    '..KllllllllllsK.',
    '.KfffffffffffsK.',
    '.KffdddffhffsdK.',
    '.KssssssslssdK..',
    '..KKKKKKKKKKK...',
    '................',
    '................',
    '................',
    '................',
  ],
});

// Gahan has lees set all through it: a long, low ingot whose ends slope in, a pale vein of the lees crossing it.
icon('eclipse_bar', {
  pal: { K: 'root.0', d: 'eclipse.dk', f: 'eclipse.face', h: 'eclipse.hi', p: 'eclipse.pit', s: 'eclipse.sh', v: 'eclipse.lt' },
  px: [
    '................',
    '................',
    '................',
    '................',
    '................',
    '......KKKKKK....',
    '.....KhffffvK...',
    '....KffffvfffK..',
    '...KsssvssssdK..',
    '..KssssvssssddK.',
    '.KdddddvdddddpK.',
    '..KKKKKKKKKKKK..',
    '................',
    '................',
    '................',
    '................',
  ],
});

// ---- gems ----

// Hīrak as it comes from the ore: a clear tablet cleaved flat, its broad face pale and lit, its thick edges shaded,
// the strong blue-green only along the facets of its right edge.
icon('lumenite', {
  pal: { K: 'root.0', d: 'lumen.dk', f: 'lumen.face', h: 'lumen.hi', l: 'lumen.lt', s: 'lumen.sh' },
  px: [
    '................',
    '................',
    '.......KK.......',
    '.....KKhlKK.....',
    '...KKhlllllKK...',
    '..KhllllllllfK..',
    '.KsllllhllllffK.',
    '.KssllllllllfdK.',
    '.KsssllllllfddK.',
    '..KsssslllfddK..',
    '...KssssddddK...',
    '....KsddddKK....',
    '.....KKKKK......',
    '................',
    '................',
    '................',
  ],
});

// A piece of crystal grown as a spire: six-sided, its left facet lit, its point up and a little to the
// right, its foot broken off flat.
icon('mana_crystal', {
  pal: { K: 'root.0', d: 'arm.dk', f: 'arm', h: 'aether.hi', l: 'arm.lt', p: 'aether.pit' },
  px: [
    '................',
    '........K.......',
    '.......KhK......',
    '......KhlK......',
    '......KllfK.....',
    '.....KlllffK....',
    '.....KllffdK....',
    '....KlllffdK....',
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

// A splinter of a Sakal: a sliver of crystal three and four texels across, lit on its left facets, broken off in two
// jagged points at its foot.
icon('shard', {
  pal: { K: 'root.0', d: 'rift.dk', f: 'rift.face', h: 'rift.hi', l: 'rift.lt', s: 'rift.sh' },
  px: [
    '................',
    '...........K....',
    '..........KhK...',
    '.........KhlK...',
    '........KllfsK..',
    '.......KllfsK...',
    '.......KlfssK...',
    '......KllfsK....',
    '.....KllfsdK....',
    '.....KlfssdK....',
    '....KllfsdK.....',
    '...KllfssdK.....',
    '...KlfKsdK......',
    '..KfKK.KdK......',
    '...K....K.......',
    '................',
  ],
});

// Ratan Remains: a set cluster of crystal, three spires grown out of one foot, the middle one tallest,
// each lit on its left facet.
icon('prism_heart', {
  pal: { K: 'root.0', d: 'prism.dk', f: 'prism.face', l: 'prism.lt', s: 'prism.sh' },
  px: [
    '................',
    '.......KK.......',
    '......KlK.......',
    '..K...KlsK......',
    '.KlK..KlsK..K...',
    '.KlfK.KlsK.KfK..',
    '.KlfsKKlsKKlfsK.',
    '..KlfsKlsKlfsK..',
    '..KlfsslsslfsK..',
    '...KlfslsllfsK..',
    '...KlfslslfsK...',
    '...KdsssssssdK..',
    '....KdddddddK...',
    '.....KKKKKKK....',
    '................',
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

// Ratan Crystal: a short, dense column of the crystal cut flat at both ends, stood up, its hexagonal top lit and a
// crack running down its shaded side.
icon('prism_core', {
  pal: { K: 'root.0', d: 'prism.dk', f: 'prism.face', h: 'prism.hi', l: 'prism.lt', s: 'prism.sh' },
  px: [
    '................',
    '................',
    '.....KKKKKK.....',
    '...KKhlllllKK...',
    '..KllllllllllK..',
    '..KffllllllssK..',
    '..KfffllllsssK..',
    '..KhffflsssssK..',
    '..KffffldssssK..',
    '..KffffldsdssK..',
    '..KffffldssdsK..',
    '..KffffldsssdK..',
    '...KfffldsssK...',
    '....KKfldsKK....',
    '......KKKK......',
    '................',
  ],
});

// A Crystal Jar: the crystal that grew in a clay pot, three spires stood up out of its mouth, each cut in three
// faces, lit, mid and shade, with a glint at the tallest tip; the pot's rim lit along the front.
icon('pot_crystal', {
  pal: { K: 'root.0', l: 'arm.lt', f: 'arm', d: 'arm.dk', C: 'brick.lt', B: 'brick.face', b: 'brick.sh' },
  px: [
    '................',
    '.......K........',
    '......KlK.......',
    '......KfdK......',
    '..KK..KfdK......',
    '.KldK.KfdK.KKK..',
    '.KlfdKKfdK.KldK.',
    '..KlfdKfdKKKlfK.',
    '..KlfdKfdKlfdK..',
    '...KlfKfdKlfdK..',
    '..KCCCCCCCCCCK..',
    '..KBBBBBBBBBbK..',
    '...KBBBBBBBbK...',
    '...KbBBBBBbbK...',
    '....KKKKKKKK....',
    '................',
  ],
});

// ---- remains raw ----

// Jelly: a soft slab of it slumped where it was set down, lit and clear on top, sagging into two drips below.
icon('gel', {
  pal: { K: 'root.0', a: 'sap.face', b: 'sap.hi', c: 'sap.lt', d: 'sap.sh' },
  px: [
    '................',
    '................',
    '................',
    '................',
    '.....KKKKK......',
    '...KKccbccKK....',
    '..KcccbccccaK...',
    '.KccbcccccaadK..',
    '.KccccccaaaadK..',
    '.KccccaaaaaddK..',
    '.KacaaaaaadddK..',
    '..KaadKadKddK...',
    '...KdK.KdKKK....',
    '....K...K.......',
    '................',
    '................',
  ],
});

// Shade Flesh: a raw slab of the Tama's dark matter, its grain running across it, a thin dark breath rising off it.
icon('shade_essence', {
  pal: { K: 'root.0', d: 'ink', f: 'umbra.sh', l: 'umbra.face', s: 'umbra.dk' },
  px: [
    '................',
    '.....K....K.....',
    '....KfK..KfK....',
    '.....KfKKfK.....',
    '....KfKKKKfK....',
    '...KKlllffKK....',
    '..KlllfffffsK...',
    '.KllfffsffsssK..',
    '.KlffsfffssddK..',
    '.KfffssffssddK..',
    '..KfsffssssddK..',
    '...KssdssddddK..',
    '....KddddddKK...',
    '.....KKKKKK.....',
    '................',
    '................',
  ],
});

// A Lees Lump: lees set hard in the bog, a knobbly violet nodule with two glints, dried mud still crusted on its
// lower side.
icon('bog_pearl', {
  pal: { K: 'root.0', b: 'clay.dk', c: 'clay.pit', f: 'umbra.sh', h: 'umbra.hi', l: 'umbra.face', s: 'umbra.dk' },
  px: [
    '................',
    '................',
    '................',
    '.....KK.KK......',
    '....KllKllK.....',
    '...KlhllfffK....',
    '..KllllffffsK...',
    '..KlhlfffssbK...',
    '..KllfffssbbcK..',
    '...KfffssbbccK..',
    '...KbfssbbbccK..',
    '....KbbbcccKK...',
    '.....KKKKKK.....',
    '................',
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

// A thorn of a Kantak: a single hooked spike lying on the diagonal, broad and ragged at its foot where it tore from
// the cane with a scrap of bark, curving to a needle point, lit along its upper edge.
icon('thorn', {
  pal: { K: 'root.0', D: 'timber.dk', H: 'timber.face', L: 'timber.sh', P: 'timber.pit', c: 'straw.sh' },
  px: [
    '................',
    '................',
    '................',
    '...........KK...',
    '..........KHDK..',
    '.........KHDDK..',
    '........KHDDPK..',
    '.......KHDDLPK..',
    '......KHDDLPK...',
    '....KKHDDLLPK...',
    '...KcHDDLLPK....',
    '..KcLDDLLPPK....',
    '..KcLLLPPPK.....',
    '...KPPKKKK......',
    '....KK..........',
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
    '........KKK.....',
    '......KKlllK....',
    '.....KllfffK....',
    '....KlffKKK.....',
    '....KlfK........',
    '...KlffK........',
    '...KlfK.........',
    '...KlfK.........',
    '...KlffK........',
    '....KlfK........',
    '....KlfsKK......',
    '.....KsfssK.....',
    '......KssssK....',
    '.......KKKK.....',
    '................',
  ],
});

// A tooth of Maruhar: its two roots dark where they sat in the jaw, the crown pale and hard, curving to its point.
icon('maw_fang', {
  pal: { K: 'root.0', d: 'clay.dk', f: 'clay.face', h: 'salt', l: 'clay.lt', p: 'clay.pit', s: 'clay.sh' },
  px: [
    '................',
    '...KK...KK......',
    '..KsdK.KsdK.....',
    '..KsdK.KspK.....',
    '..KsdpKsdpK.....',
    '..KsdddddpK.....',
    '..KhlllllsdK....',
    '..KhllllfsdK....',
    '..KllllffsdK....',
    '...KlllfsdK.....',
    '...KllfssK......',
    '..KllfsKK.......',
    '..KlfsK.........',
    '..KfsK..........',
    '...KK...........',
    '................',
  ],
});

// A Kuranga tine: one pale prong of its antler, curved and drawn to a point, ridged along its length, broken off
// jagged where it met the beam.
icon('eclipse_shard', {
  pal: { K: 'root.0', d: 'eclipse.dk', f: 'eclipse.face', h: 'eclipse.hi', l: 'violet.lt', s: 'violet.dk' },
  px: [
    '................',
    '............K...',
    '...........KhK..',
    '..........KhlK..',
    '..........KlsK..',
    '.........KhlsK..',
    '........KhllsK..',
    '.......KhllfsK..',
    '......KhllfsK...',
    '.....KhllffsK...',
    '....KhllffsK....',
    '...KhllffssK....',
    '...KlfsdsdsK....',
    '....KdKdKdK.....',
    '.....K.K.K......',
    '................',
  ],
});

// A Vihanga scale: pale and broad where it grew from the skin, narrowing to a point, two growth ridges round it.
icon('rift_scale', {
  pal: { K: 'root.0', a: 'aether.dk', b: 'aether.face', c: 'aether.hi', d: 'aether.lt', f: 'aether.sh' },
  px: [
    '................',
    '................',
    '....KKKKKKKK....',
    '...KaffffffaK...',
    '..KddddddddbbK..',
    '..KdcdffffdbbK..',
    '..KddfddddfbbK..',
    '..KddfdffdfbfK..',
    '...KdfdfdfbfK...',
    '...KdfdffbbfK...',
    '....KffbbbfK....',
    '.....KbbbfK.....',
    '......KbfK......',
    '.......KK.......',
    '................',
    '................',
  ],
});

// A Rust Lump out of a Nihirakka: flaking layers of rust round a strap of the harness it ate, a rivet still in it.
icon('rust_core', {
  pal: { K: 'root.0', a: 'brick.dk', b: 'brick.face', c: 'brick.lt', d: 'brick.sh', e: 'iron.face', f: 'iron.lt', g: 'iron.sh' },
  px: [
    '................',
    '................',
    '.....KKK.KK.....',
    '....KcbbKcbK....',
    '...KcbbbbbbdK...',
    '..KcbffebbbddK..',
    '.KcbbbgffebdddK.',
    '.KbbdbbbgfebdaK.',
    '.KbbbdbbbbgddaK.',
    '..KdbbbdbbddaaK.',
    '..KddbbddddaaK..',
    '...KddaddaKaK...',
    '....KaaKKaKK....',
    '.....KK..K......',
    '................',
    '................',
  ],
});

// Jīmūt Remains: a torn piece of the pale stuff that hangs under the islands, heaped soft on top, shaded under, and
// coming apart below in loose wisps.
icon('storm_plume', {
  pal: { K: 'root.0', d: 'snow.dk', f: 'snow.face', l: 'snow.lt', s: 'snow.sh' },
  px: [
    '................',
    '................',
    '.....KK.........',
    '...KKllK.KK.....',
    '..KlllllKllK....',
    '.KllfllllllfK...',
    '.KlfffflllffsK..',
    '.KfffsffffsssK..',
    '..KssfsssssdK...',
    '...KsKssKsdK....',
    '...KsKKsKKdK....',
    '..KsK.KsK.K.....',
    '...K...K........',
    '................',
    '................',
    '................',
  ],
});

// A Jimut Feather: long and almost weightless, its vane broad and pale and parted into wisps along its
// lower edge, its quill grey.
icon('tempest_feather', {
  pal: { K: 'root.0', d: 'snow.dk', f: 'snow.face', h: 'snow.hi', l: 'snow.lt', s: 'snow.sh' },
  px: [
    '................',
    '..........KKK...',
    '.........KllhK..',
    '........KlfffsK.',
    '.......KlfffsK..',
    '......KKfffssK..',
    '.....KlKffssK...',
    '....KKKlffsK....',
    '...KlKlfsKK.....',
    '....KlfsK.......',
    '...KlfsK........',
    '...KdsK.........',
    '..KddK..........',
    '.KddK...........',
    '..KK............',
    '................',
  ],
});

// Kuranga Remains: a lump of black cracked through, the violet light of its kind still in the cracks.
icon('eclipse_ember', {
  pal: { K: 'root.0', 1: 'root.1', 2: 'root.2', 3: 'root.3', 4: 'root.4', E: 'eclipse.hi', c: 'eclipse.face', e: 'violet.lt' },
  px: [
    '................',
    '................',
    '................',
    '......KKKK......',
    '....KK3332KK....',
    '...K33422c22K...',
    '..K3342e2222K...',
    '..K3222222eE2K..',
    '.K32cee222e221K.',
    '.K322ceeEee221K.',
    '.K22222c22e211K.',
    '..K2222222c11K..',
    '...K11222111K...',
    '....KKKKKKKK....',
    '................',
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

// Carved Bone: a small figure cut from bone, Tama flesh bound round its middle with two turns of cord.
icon('effigy', {
  pal: { K: 'root.0', A: 'umbra.sh', C: 'straw.face', D: 'ink', f: 'clay.face', h: 'salt', l: 'clay.lt', s: 'clay.sh' },
  px: [
    '................',
    '.......KK.......',
    '......KllK......',
    '.....KlhlfK.....',
    '.....KllffK.....',
    '.....KKlfKK.....',
    '....KllffffK....',
    '...KllfffffsK...',
    '...KlAAAAAAsK...',
    '...KCDDCDDCsK...',
    '...KlAAAAAAsK...',
    '....KlffffsK....',
    '....KlfKKfsK....',
    '....KffKKssK....',
    '.....KK..KK.....',
    '................',
  ],
});

// The Vanahar Likeness: a short log carved into a standing figure, a crown of pine leaves on its head with the red
// flower set in it, arms cut free down its sides, Kinva jelly bound to its chest with a cross of fibre.
icon('verdant_idol', {
  pal: { K: 'root.0', B: 'blood', C: 'straw.lt', J: 'sap.lt', P: 'pine.lt', d: 'timber.dk', f: 'timber.face', j: 'sap.hi', l: 'timber.lt', p: 'pine.face', q: 'pine.sh', s: 'timber.sh' },
  px: [
    '................',
    '.....KKKKKK.....',
    '....KPpPpPpK....',
    '...KPpqBqpqPK...',
    '....KqlffsqK....',
    '.....KlfdsK.....',
    '....KKlffsKK....',
    '...KldlffsdsK...',
    '...KldCjJCdsK...',
    '...KldJCCJdsK...',
    '...KldCjJCdsK...',
    '....KlfffssK....',
    '....KlfdlfsK....',
    '....KlfKKfsK....',
    '.....KK..KK.....',
    '................',
  ],
});

// ---- remains great ----

// Vanahar Remains: a twisted piece of its root, still putting out rootlets below and a green shoot above.
icon('heartroot', {
  pal: { K: 'root.0', a: 'sap.face', b: 'sap.lt', c: 'sap.sh', d: 'timber.dk', e: 'timber.face', f: 'timber.lt', g: 'timber.sh' },
  px: [
    '................',
    '...........K....',
    '..........KbK...',
    '.........KbabK..',
    '......KKKKcKK...',
    '....KKffeecK....',
    '...KffeeeeggK...',
    '..KfeeggeeeggK..',
    '..KeeeeggeegdK..',
    '.KgKeeeeggggdK..',
    '.KdKKgeeeegddK..',
    '..KdKKggeeddKdK.',
    '...K.KdKgdKKdK..',
    '......K.KdK.K...',
    '.........K......',
    '................',
  ],
});

// Maruhar Remains: a rough chunk of its middle, deep rock fused with grit, a seam still glowing through it.
icon('scorched_core', {
  pal: { K: 'root.0', a: 'cinder.face', b: 'cinder.lt', d: 'root.2', e: 'root.1', f: 'stone.dk', g: 'stone.face', h: 'stone.sh' },
  px: [
    '................',
    '................',
    '......KKK.......',
    '....KKghhKK.....',
    '...KgghhhffK....',
    '..KghhdhhffeK...',
    '.KghhhfhffbaeK..',
    '.KhhdhffbaffeK..',
    '.KhhhfbafffdeK..',
    '.KfhhfaffdfdeK..',
    '..KffbafdddeK...',
    '...KfafdddeeK...',
    '....KdddeeKK....',
    '.....KKKKK......',
    '................',
    '................',
  ],
});

// Guhamat Remains: a piece of its cap, dark violet with pale spots, and the threads it grew from hanging
// under it.
icon('queen_spore', {
  pal: { K: 'root.0', d: 'umbra.dk', f: 'umbra.face', l: 'umbra.lt', s: 'umbra.sh', t: 'gloom.lt', w: 'lumen.lt' },
  px: [
    '................',
    '................',
    '......KKKKK.....',
    '....KKlllllK....',
    '...KllffffffK...',
    '..KlfffwfffssK..',
    '.KlffwfffffwssK.',
    '.KlffffffwffssK.',
    '.KsssssssssssdK.',
    '..KKtKttKtKtKK..',
    '...KtKKtKtKKtK..',
    '..KtK.KtKKtKtK..',
    '..KtKKtK.KtKK...',
    '...K.KtK..K.....',
    '......K.........',
    '................',
  ],
});

// Kankāl's remains: a length of its back with the ribs on it, the spine down the middle in knuckled bones and
// two pairs of ribs curving out and down from it and in at their ends, pale as old bone, the dark seen between them.
icon('warden_sigil', {
  pal: { K: 'root.0', a: 'snow.dk', b: 'snow.face', c: 'snow.hi', d: 'snow.lt', f: 'snow.sh' },
  px: [
    '................',
    '.......KK.......',
    '......KcdK......',
    '...KKKdbbfKKK...',
    '..KdddbffbaaaK..',
    '.KdKKKKbfKKKKaK.',
    '.KdKKKdbbfKKKaK.',
    '.KdKKdbffbaKKaK.',
    '.KdKdKKbfKKaKaK.',
    '.KdKdKdbbfKaKaK.',
    '.KbKdKbffbKaKaK.',
    '..KbKKKbfKKKaK..',
    '...KbKdbbfKaK...',
    '....KKKffKKK....',
    '.......KK.......',
    '................',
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
  pal: { K: 'root.0', C: 'straw.sh', d: 'sky.dk', f: 'sky.face', h: 'sky.hi', l: 'sky.lt', s: 'sky.sh', t: 'pine.face' },
  px: [
    '................',
    '.......KKKK.....',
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

// Wild Berries: a sprig with two leaves, six berries hanging off it on short stalks, each lit at its upper left.
icon('berries', {
  pal: { K: 'root.0', a: 'blood', b: 'blood.dk', c: 'blood.lt', d: 'pine.lt', e: 'pine.hi', f: 'pine.sh', g: 'pine.face' },
  px: [
    '................',
    '...KK...........',
    '..KdeK..........',
    '.KdedfK.........',
    '..KfdgK.........',
    '...KKKgK........',
    '...KcaKgKK......',
    '...KabKgcaK.....',
    '....KKgKabKK....',
    '....KcaKgKcaK...',
    '....KabKKgabK...',
    '.....KKcaKcaK...',
    '......KabKabK...',
    '.......KK.KK....',
    '................',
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

// A fish on its side, head to the left: lit back, pale belly, a dark eye, the dorsal fin raised and the tail forked.
icon('raw_fish', {
  pal: { K: 'root.0', G: 'clay.lt', d: 'snow.dk', f: 'snow.face', g: 'root.1', l: 'snow.lt', s: 'snow.sh' },
  px: [
    '................',
    '................',
    '................',
    '.....KKK.....K..',
    '...KKfllKK..KsK.',
    '..KlllllllKKsfK.',
    '.KlglllfffsssK..',
    '.KlllfffffsssK..',
    '.KffffdffsssK...',
    '..KGGGGGsKKsfK..',
    '...KGGsKK..KsdK.',
    '....KKK.....KK..',
    '................',
    '................',
    '................',
    '................',
  ],
});

// The same fish roasted: its outline kept, the skin crusted brown with char lines across it, the eye gone white,
// the flesh eaten off the back half down to the spine and ribs.
icon('cooked_fish', {
  pal: { K: 'root.0', a: 'clay.lt', b: 'clay.sh', d: 'timber.dk', e: 'timber.face', f: 'timber.lt', g: 'timber.sh' },
  px: [
    '................',
    '................',
    '................',
    '.....KKK.....K..',
    '...KKefeKK..KgK.',
    '..KfedfeedKKgdK.',
    '.KfaeedgbgbggK..',
    '.KfeedeaaaaagK..',
    '.KeedeegbgbgK...',
    '..KggdgggKKgdK..',
    '...KgdgKK..KgdK.',
    '....KKK.....KK..',
    '................',
    '................',
    '................',
    '................',
  ],
});

// Mushroom Stew: a wide wooden bowl, its rim lit, the brown stew in it with a slice of red cap and pale mushroom,
// a wooden spoon standing in it.
icon('stew', {
  pal: { K: 'root.0', B: 'timber.dk', L: 'timber.hi', M: 'clay.lt', R: 'blood', f: 'timber.face', l: 'timber.lt', s: 'timber.sh' },
  px: [
    '................',
    '............K...',
    '...........KLK..',
    '..........KLsK..',
    '...KKKKKKKLsK...',
    '..KffffffLsfK...',
    '.KfBBMBBRLsBfK..',
    '.KlBRBBMBBBBsK..',
    '.KLLLLLLLLLLLsK.',
    '.KlfffffffffsK..',
    '..KlffffffssK...',
    '...KlfffsssK....',
    '....KsssssK.....',
    '.....KKKKK......',
    '................',
    '................',
  ],
});

// Fungus Broth: a round clay pot with a lug on each side, the broth in it pale with the light of the hollow's
// growth, a frond standing out of it.
icon('glow_broth', {
  pal: { K: 'root.0', B: 'lumen.face', W: 'lumen.hi', b: 'lumen.sh', f: 'clay.face', l: 'clay.lt', s: 'clay.sh', w: 'lumen.lt' },
  px: [
    '................',
    '........K.......',
    '.......KbK......',
    '.....KKbBKK.....',
    '....KwwBwwwK....',
    '...KlwWWwwwsK...',
    '..KKllllllssKK..',
    '.KslffffffffssK.',
    '.KllfffffffsssK.',
    '..KlffffffffsK..',
    '..KlfffffffssK..',
    '...KlfffffssK...',
    '....KssssssK....',
    '.....KKKKKK.....',
    '................',
    '................',
  ],
});

// ---- draughts ----

// Healing Salve: a poultice of berries and red cap folded in cloth, its four flaps drawn in and tied with a cross
// of fibre, the green of the herbs pushing out where the cord is knotted.
icon('salve', {
  pal: { K: 'root.0', N: 'pine.face', a: 'blood.lt', c: 'clay.dk', d: 'clay.face', e: 'clay.lt', f: 'clay.sh', m: 'pine.sh', t: 'straw.sh' },
  px: [
    '................',
    '................',
    '......KKK.......',
    '...KKKNmNKKKK...',
    '..KeeeeteeeefK..',
    '..KedeeteeedfK..',
    '..KeedeteedffK..',
    '..KeeedtdeeffK..',
    '..KtttttttttfK..',
    '..KeeedtdeaffK..',
    '..KeedeteedffK..',
    '..KedeeteeedfK..',
    '..KffffcffffcK..',
    '...KKKKKKKKKK...',
    '................',
    '................',
  ],
});

// Greater Salve: the salve worked up in a fired-clay pot, a cloth tied over its mouth with cord, a glowing
// mushroom of the hollow standing up out of the cloth.
icon('greater_salve', {
  pal: { K: 'root.0', G: 'lumen.hi', b: 'clay.face', c: 'clay.lt', d: 'clay.sh', f: 'brick.face', g: 'lumen.lt', h: 'straw.lt', i: 'straw.sh', k: 'brick.dk', r: 'brick.lt', s: 'brick.sh' },
  px: [
    '................',
    '......KKK.......',
    '.....KgGgK......',
    '....KKKhKKK.....',
    '...KcccccccK....',
    '..KcbbbbbbbdK...',
    '..KiiiiiiiiiK...',
    '...KdbbbbbdKK...',
    '..KrffffffffsK..',
    '.KrrfffffffssK..',
    '.KrfffffffsssK..',
    '.KrffffffssssK..',
    '..KfffffssskK...',
    '...KsssskkkK....',
    '....KKKKKKK.....',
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
  pal: { K: 'root.0', G: 'snow.lt', Q: 'snow.sh', W: 'blood.dk', c: 'timber.lt', d: 'prism.dk', f: 'prism.face', g: 'snow.hi', h: 'prism.lt', q: 'snow.face', r: 'rift.lt', s: 'prism.sh' },
  px: [
    '................',
    '......KKK.......',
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

// Bark Draught: a cup cut from a slab of bark, its outside furrowed deep, its lip the pale inner wood, the dark
// draught standing in it.
icon('ironbark', {
  pal: { K: 'root.0', D: 'timber.pit', L: 'straw.lt', b: 'ink', c: 'ink.faded', d: 'timber.dk', f: 'timber.sh', l: 'timber.face', s: 'timber.pit' },
  px: [
    '................',
    '................',
    '................',
    '....KKKKKKKK....',
    '...KLLLLLLLLK...',
    '..KLcccbcccbLK..',
    '..KLLLLLLLLLLK..',
    '..KldDlfDlfDsK..',
    '...KldDlfDlsK...',
    '...KldDlfDlsK...',
    '....KdDlfDsK....',
    '....KdDlfDsK....',
    '....KssssssK....',
    '.....KKKKKK.....',
    '................',
    '................',
  ],
});

// Flower Tea: a small fired-clay cup with a handle, the pale tea in it and a yellow flower floating on the tea.
icon('swiftroot', {
  pal: { K: 'root.0', T: 'straw.face', Y: 'gold.lt', d: 'brick.sh', g: 'gold.face', h: 'brick.lt', f: 'brick.face', r: 'brick.hi', s: 'brick.dk', t: 'straw.lt' },
  px: [
    '................',
    '................',
    '................',
    '................',
    '...KKKKKKKK.....',
    '..KrrrrrrrrK....',
    '..KrtYgYtTdKK...',
    '..KhffffffddsK..',
    '..KhffffffdKKsK.',
    '..KhffffffdKKsK.',
    '..KhfffffddKdsK.',
    '...KfffdddK.KK..',
    '....KdsssK......',
    '.....KKKK.......',
    '................',
    '................',
  ],
});

// A Cloud Bottle: a stoppered glass with a long neck, a pale wad of the islands' stuff sealed in it with
// two specks of crystal.
icon('cloud_bottle', {
  pal: { K: 'root.0', C: 'timber.sh', G: 'snow.lt', Q: 'snow.sh', W: 'snow.hi', a: 'arm.lt', c: 'timber.lt', q: 'snow.face', w: 'snow.lt' },
  px: [
    '................',
    '.......KK.......',
    '......KccK......',
    '......KCCK......',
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
    '....KKKK........',
    '...KWWWwK.......',
    '...KlffsK.......',
    '...KlffsK.......',
    '...KlffsK.......',
    '...KlffsK.......',
    '...KlfdsK.......',
    '...KlffsK.......',
    '..KllffslKKK....',
    '..KlffffffflKK..',
    '..KlfffffffffsK.',
    '..KssssssssssdK.',
    '...KKKKKKKKKKK..',
    '................',
    '................',
  ],
});

// Spring Boots: the Walking Boot with an Anklet pressed into its heel, a gold coil standing out behind
// and a pad of jelly under the heel.
icon('bounding_boots', {
  pal: { K: 'root.0', J: 'sap.lt', W: 'salt', Y: 'gold.lt', d: 'timber.dk', f: 'timber.face', j: 'sap.sh', l: 'timber.lt', s: 'timber.sh', u: 'gold.sh', w: 'clay.lt', y: 'gold.face' },
  px: [
    '................',
    '......KKK.......',
    '.....KWWwK......',
    '.....KlfsK......',
    '.....KlfsK......',
    '.....KlfsK......',
    '.....KlfsK......',
    '..KKKKlfsK......',
    '.KyKKylfsK......',
    '..KYYKlfffKKK...',
    '.KyKKylffffflK..',
    '..KuuKlffffffsK.',
    '...KKKJJsssssdK.',
    '.....KjjKKKKKK..',
    '......KK........',
    '................',
  ],
});

// Cloud Treads: pale boots with a thick soft sole, the Cloud Emblem pressed into the heel and a tuft of
// the islands' stuff curling off it.
icon('skyrunner_treads', {
  pal: { K: 'root.0', A: 'arm.lt', C: 'snow.sh', W: 'snow.hi', c: 'snow.face', f: 'aether.face', l: 'aether.lt', s: 'aether.sh', w: 'snow.lt' },
  px: [
    '................',
    '.......KK.......',
    '......KlfK......',
    '...K..KlfK......',
    '..KwK.KlfK......',
    '.KwWwKKlfK......',
    '..KwwWKlfK......',
    '...KwwAlfKK.....',
    '....KKAlfflKK...',
    '.....KlffffflK..',
    '.....KlffffffsK.',
    '.....KccccccccK.',
    '......KCCCCCCCK.',
    '.......KKKKKKK..',
    '................',
    '................',
  ],
});

// Fins: webbed hide tied over the foot with fibre, the web stretched between five ribs, a Lees Lump
// worked into the strap.
icon('tide_fins', {
  pal: { K: 'root.0', O: 'umbra.face', c: 'straw.face', f: 'noct.face', l: 'noct.lt', r: 'noct.sh', s: 'noct.dk' },
  px: [
    '................',
    '..K...K..K...K..',
    '.KrK.KrKKrK.KrK.',
    '.KrlKKrlrlKKrlK.',
    '.KrllKrlrllKrlK.',
    '.KrlllrlrlllrsK.',
    '..KrllrlrllrsK..',
    '..KrllrlrllrsK..',
    '...KrlrlrlrsK...',
    '...KrllllrssK...',
    '....KccOccKK....',
    '....KlllfsK.....',
    '.....KffsK......',
    '......KKK.......',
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

// An Arm Ring: a band of iron between two gold rims, seen at a slant so its open middle shows dark, flint thorns
// standing out from its sides and two more hanging under it.
icon('warriors_band', {
  pal: { K: 'root.0', a: 'gold.lt', b: 'gold.face', c: 'gold.sh', d: 'iron.face', e: 'iron.lt', f: 'iron.sh', h: 'root.1', n: 'stone.face' },
  px: [
    '................',
    '................',
    '................',
    '.....KKKKKK.....',
    '...KKaaaaaaKK...',
    '..KaabbbbbbccK..',
    '.KaeffffffffdcK.',
    '.KneddhhhhddfnK.',
    '..KeddddddddfK..',
    '..KaabbbbbbccK..',
    '...KnKccccKnK...',
    '....K.KKKK.K....',
    '................',
    '................',
    '................',
    '................',
  ],
});

// A Crystal Ring: a slender gold ring with a blue crystal held on a short line above it.
icon('sages_ring', {
  pal: { K: 'root.0', A: 'arm', Y: 'gold.lt', a: 'arm.dk', h: 'aether.hi', l: 'arm.lt', u: 'gold.sh', y: 'gold.face' },
  px: [
    '................',
    '........K.......',
    '.......KhK......',
    '......KlAaK.....',
    '......KAAaK.....',
    '.......KaK......',
    '.......KuK......',
    '......KKYKK.....',
    '.....KYYyyuK....',
    '....KYyKKKuuK...',
    '...KYKK...KuK...',
    '...KyK....KuK...',
    '....KuKKKKuK....',
    '.....KuuuuK.....',
    '......KKKK......',
    '................',
  ],
});

// Four grouse feathers fanned and bound at the quill in a band of gold on a gold pin.
icon('feather_charm', {
  pal: { K: 'root.0', D: 'gold.dk', G: 'gold.lt', d: 'gold.sh', g: 'gold.face', l: 'clay.lt', r: 'clay.sh', s: 'clay.face' },
  px: [
    '................',
    '...K..K..K..K...',
    '..KlKKlKKlKKlK..',
    '.KlrslrslrslrsK.',
    '.KlrslrslrslrsK.',
    '..KlrlrslrlrsK..',
    '...KlrrslrrsK...',
    '....KlrrrrsK....',
    '....KGggggdK....',
    '....KgddddDK....',
    '.....KKgdKK.....',
    '......KgdK......',
    '......KdK.......',
    '.......K........',
    '................',
    '................',
  ],
});

// A Cloud Emblem: a pale glass boss with the cloud sealed in it, set in gold, two feathers spread behind.
icon('gale_emblem', {
  pal: { K: 'root.0', G: 'snow.lt', W: 'snow.hi', Y: 'gold.lt', f: 'clay.face', l: 'clay.lt', q: 'snow.sh', u: 'gold.sh', w: 'snow.face', y: 'gold.face' },
  px: [
    '................',
    '..K..........K..',
    '.KlK.......KKlK.',
    '.KlfK.KKKKKlfK..',
    '..KlfKYYYYKlfK..',
    '..KlfYyGGyulfK..',
    '...KYyGwwGyuK...',
    '...KyGwWwwquK...',
    '...KyGwwwqquK...',
    '...KyuGqqquuK...',
    '...KKyuuuuuK....',
    '..KlfKKKKKlfK...',
    '.KlfK.....KlfK..',
    '..KK.......KK...',
    '................',
    '................',
  ],
});

// The wrist scale: a hide strap closed round the wrist, seen from a little above so its dark inside shows, with
// one scale of the stone-eating kind riveted on its front, pointed at the foot and lit along its upper left.
icon('delvers_charm', {
  pal: { K: 'root.0', f: 'timber.face', l: 'timber.lt', m: 'stone.hi', n: 'stone.lt', o: 'stone.face', p: 'timber.pit', q: 'stone.sh', r: 'stone.dk', s: 'timber.sh' },
  px: [
    '................',
    '................',
    '.....KKKKKK.....',
    '...KKllllllKK...',
    '..KllfppppfssK..',
    '.KlfpKKKKKKpfsK.',
    '.KlfKKnnnoKKfsK.',
    '.KlfKnmnooqKfsK.',
    '.KlfKnoooqqKfsK.',
    '..KlKnoooqrKsK..',
    '...KKnooqqrKK...',
    '.....KoqqrK.....',
    '......KqrK......',
    '.......KK.......',
    '................',
    '................',
  ],
});

// An Arm Guard: a cuff shaped to the forearm, narrow at the wrist and wide at the elbow, three iron plates overlapping
// down its length, each with a rivet, the hide lining showing at the open elbow end.
icon('iron_bracer', {
  pal: { K: 'root.0', B: 'timber.lt', b: 'timber.face', d: 'iron.dk', f: 'iron.face', h: 'iron.hi', l: 'iron.lt', s: 'iron.sh', t: 'timber.sh' },
  px: [
    '................',
    '................',
    '................',
    '.........KKKK...',
    '.......KKlhlBK..',
    '.....KKllhllBbK.',
    '...KKllhllfsBtK.',
    '..KlllfllfssBtK.',
    '..KffsffsfssBtK.',
    '..KfhsfhsfhsBtK.',
    '..KssdssdsdsbtK.',
    '...KKdddddddbtK.',
    '.....KKKKdddKK..',
    '.........KKK....',
    '................',
    '................',
  ],
});

// A Thorned Guard: the iron cuff of an Arm Guard with Kantak thorn pressed through it, the thorns standing out dark
// along its back and its belly.
icon('briar_bracer', {
  pal: { K: 'root.0', B: 'timber.lt', b: 'timber.face', d: 'iron.dk', f: 'iron.face', h: 'iron.hi', l: 'iron.lt', s: 'iron.sh', t: 'timber.sh', u: 'timber.dk' },
  px: [
    '................',
    '..........K.....',
    '.....K...KuK....',
    '....KuK.KuuKK...',
    '....KuuKKlhlBK..',
    '.....KKllhllBbK.',
    '...KKllhllfsBtK.',
    '..KlllfllfssBtK.',
    '..KffsffsfssBtK.',
    '..KfhsfhsfhsBtK.',
    '..KssdssdsdsbtK.',
    '...KudddudddbtK.',
    '...KuKKKKddKKK..',
    '....K...KuK.....',
    '.........K......',
    '................',
  ],
});

// A Long Glove of hide that runs to the elbow, its four fingers plated in dark Jalit.
icon('reach_gauntlet', {
  pal: { K: 'root.0', C: 'cinder.sh', c: 'cinder.lt', d: 'timber.dk', f: 'timber.face', l: 'timber.lt', s: 'timber.sh' },
  px: [
    '................',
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
    '...KdddddK......',
    '....KKKKK.......',
    '................',
  ],
});

// A Locket: a small hinged case of gold in the shape of a heart, its seam running down the middle, hung by an iron
// bail from a chain.
icon('heart_locket', {
  pal: { K: 'root.0', I: 'iron.lt', Y: 'gold.lt', i: 'iron.sh', u: 'gold.sh', y: 'gold.face' },
  px: [
    '................',
    '.....K....K.....',
    '....KiK..KiK....',
    '.....KiKKiK.....',
    '....KKKiiKKK....',
    '...KYYyIIYyuK...',
    '..KYYyyyYyyyuK..',
    '..KYyyyuyyyyuK..',
    '..KyyyyuyyyuuK..',
    '...KyyyuyyuuK...',
    '....KyyuyuuK....',
    '.....KyuuuK.....',
    '......KuuK......',
    '.......KK.......',
    '................',
    '................',
  ],
});

// A Crystal Charm: a blue crystal in an iron mount of four claws, hung from a cord.
icon('mana_charm', {
  pal: { K: 'root.0', A: 'arm', I: 'iron.lt', a: 'arm.dk', c: 'straw.sh', h: 'aether.hi', i: 'iron.sh', l: 'arm.lt' },
  px: [
    '................',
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
  ],
});

// A Crystal Pendant: the Locket and the Crystal Charm hung one below the other from a single chain.
icon('soul_reliquary', {
  pal: { K: 'root.0', A: 'arm', I: 'iron.lt', Y: 'gold.lt', a: 'arm.dk', c: 'iron.sh', h: 'aether.hi', i: 'iron.sh', l: 'arm.lt', u: 'gold.sh', y: 'gold.face' },
  px: [
    '................',
    '....K.....K.....',
    '...KcKKKKKcK....',
    '....KKcYcKK.....',
    '.....KYYuK......',
    '....KYyyyuK.....',
    '....KYyyyuK.....',
    '.....KuuuK......',
    '.....KiIiK......',
    '....KiAaAiK.....',
    '....KlAAaaK.....',
    '....KhAAaaK.....',
    '.....KAaaK......',
    '......KaK.......',
    '.......K........',
    '................',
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
  pal: { K: 'root.0', G: 'growth.lt', g: 'growth', r: 'timber.dk', t: 'timber.sh' },
  px: [
    '................',
    '.........KK.....',
    '........KGGK....',
    '....KK.KGgGK....',
    '...KGGKKGgK.....',
    '..KGgGGKtK......',
    '...KGgtKtK......',
    '....KKttKKK.....',
    '.....KtKKGGK....',
    '.....KtKGgGGK...',
    '.....KttGgKK....',
    '....KrtrKK......',
    '...KrKrKrK......',
    '..KrKKrKK.......',
    '...K..K.........',
    '................',
  ],
});

// The knuckle band: four iron rings in a row, one for each finger, their tops rounded and lit from the left and
// the light seen through each, welded on a gilt bar that the palm closes on.
icon('duelists_sigil', {
  pal: { K: 'root.0', a: 'gold.lt', b: 'gold.face', c: 'gold.sh', d: 'iron.dk', f: 'iron.face', h: 'iron.hi', l: 'iron.lt', s: 'iron.sh' },
  px: [
    '................',
    '................',
    '...K..K..K..K...',
    '..KhKKlKKlKKlK..',
    '.KlhflfslfslfsK.',
    '.KlKflKslKslKsK.',
    '.KlKflKslKslKsK.',
    '.KlffflffsfffsK.',
    '.KdaaaaaaaaaabK.',
    '..KbbbbbbbbbcK..',
    '...KccccccccK...',
    '....KKKKKKKK....',
    '................',
    '................',
    '................',
    '................',
  ],
});

// A Ratan Lens: a round glass in a rim of Ākās, the glass darkening to its lower right with a glint high on the left,
// two angular slivers of pink Sakal held flat inside it.
icon('prism_lens', {
  pal: { K: 'root.0', a: 'aether.dk', b: 'aether.face', c: 'aether.lt', d: 'aether.sh', e: 'prism.lt', f: 'prism.sh', g: 'snow.sh', h: 'snow.hi', i: 'snow.face', j: 'snow.dk' },
  px: [
    '................',
    '................',
    '.....KKKK.......',
    '....KcccbKK.....',
    '...KcihiigbK....',
    '..KcihiggggbK...',
    '..KciiegggjbK...',
    '..KcigeefgjdK...',
    '..KcgggfejjdK...',
    '..KbgggjjjjdK...',
    '...KbgjjjjdK....',
    '....KbdddaK.....',
    '.....KKKKK......',
    '................',
    '................',
    '................',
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

// The Guhamāt cap: a piece cut from the great cap, domed and lit on its crown, the edge of its gills showing
// dark under the rim, with three young caps of the low feeders standing on it on their stems, as they formed on
// every piece that fell.
icon('mycelial_crown', {
  pal: { K: 'root.0', d: 'umbra.pit', f: 'umbra.face', g: 'umbra.dk', h: 'umbra.hi', l: 'umbra.lt', s: 'umbra.sh', t: 'gloom.lt', u: 'gloom.face', v: 'gloom.sh', w: 'lumen.lt' },
  px: [
    '................',
    '....KKK.........',
    '...KwtuK...KK...',
    '..KwuuuvK.KwtK..',
    '...KKvKKKKtuuvK.',
    '....KvKKtuKKvK..',
    '...KlllluvlllK..',
    '..KllhffffffsK..',
    '.KlhfffffffffsK.',
    '.KlfffffffffssK.',
    '.KfffffffffsssK.',
    '.KgsgsgsgsgsgdK.',
    '..KddddddddddK..',
    '...KKKKKKKKKK...',
    '................',
    '................',
  ],
});

// Cairn Gem: a piece of the housing broken off below a pointed niche, its lamp gem still set in it, bright
// // and not lit; a course line across its foot.
icon('sovereign_light', {
  pal: { K: 'root.0', a: 'ember.dk', b: 'ember.hi', c: 'ember.lt', d: 'stone.dk', e: 'stone.face', f: 'stone.hi', g: 'stone.lt', h: 'stone.sh' },
  px: [
    '................',
    '.......KK.......',
    '......KfeK......',
    '.....KgeeeK.....',
    '....KgehheeK....',
    '...KgedaaeeeK...',
    '...KgdabcaehK...',
    '..KghacccaaghK..',
    '..KgeeaaaagehK..',
    '..KgeeggggeehK..',
    '.KghhhheehheeeK.',
    '.KgeeeeeeeeeedK.',
    '.KeeeeeeeehhdK..',
    '..KehhhhhdKKK...',
    '...KKKKKKK......',
    '................',
  ],
});

// A Whistle: a tube of bone on the diagonal, its mouth end thick and pale with the window cut dark behind
// it, two finger holes along its body, the lower end packed with dark Tama flesh.
icon('binders_whistle', {
  pal: { K: 'root.0', b: 'clay.face', c: 'clay.lt', d: 'clay.sh', f: 'salt', g: 'umbra.dk', h: 'root.1', u: 'umbra.pit' },
  px: [
    '................',
    '..........KK....',
    '.........KcfK...',
    '........KcffcK..',
    '.......KcfcbbdK.',
    '.......KchhbddK.',
    '......KcbhddKK..',
    '....KKcbbddK....',
    '...KcbbbdKK.....',
    '..KcbhbdK.......',
    '.KcbbbddK.......',
    '.KgbbddK........',
    '.KugddK.........',
    '..KuuK..........',
    '...KK...........',
    '................',
  ],
});

// The shell: a snail's coil seen from the side, its whorls wound in to a pale point at the middle, the open
// mouth with its pale lip at the lower right, and a bloom of rust on the shoulder where it draws loose iron in.
icon('magnet_shell', {
  pal: { K: 'root.0', D: 'clay.dk', F: 'clay.face', H: 'salt', L: 'clay.lt', P: 'clay.pit', R: 'brick.face', S: 'clay.sh', r: 'brick.lt' },
  px: [
    '................',
    '................',
    '.....KKKKKK.....',
    '...KKLLLLrRK....',
    '..KLLFFFFrRSK...',
    '.KLFDDDDDDRSSK..',
    '.KLDFFFFFFDSSK..',
    '.KLDFDDDDFDSSKK.',
    '.KLDFDHSDFDSLLK.',
    '.KLDFDSSDFDLPLK.',
    '.KFDFFDDFFDLPLK.',
    '.KFFDFFFFDSLLK..',
    '..KSFDDDDSSLLK..',
    '...KSSSSSSKKK...',
    '....KKKKKK......',
    '................',
  ],
});

// A Dark Cloak hung up by its hood: the hood's opening black, the cloth falling in folds to a hem that frays out
// into loose ends, its edges lost in the dark.
icon('shadow_cloak', {
  pal: { K: 'root.0', d: 'umbra.pit', f: 'umbra.dk', p: 'ink', s: 'umbra.sh' },
  px: [
    '................',
    '.......KK.......',
    '......KssK......',
    '.....KsffsK.....',
    '....KsfddfsK....',
    '....KfdppdfK....',
    '...KsfdppdfsK...',
    '...KffsddsffK...',
    '..KsffsffsffdK..',
    '..KffdffdffddK..',
    '.KsffdffdffddK..',
    '.KffdsfdsffdddK.',
    '.KfdKfdKfdKddK..',
    '.KdKKdKKdK.KdK..',
    '..K..K..K...K...',
    '................',
  ],
});

// A Kankal Plate: a broad plate of its pale dense matter, worn smooth on the face, the layers of it
// showing along the broken lower edge.
icon('wardens_aegis', {
  pal: { K: 'root.0', d: 'clay.pit', f: 'clay.face', h: 'salt', l: 'clay.lt', s: 'clay.dk', w: 'clay.sh' },
  px: [
    '................',
    '..KKKKKKKKKKKK..',
    '.KhlllllllllllK.',
    '.KlffffwfffffsK.',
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
    '................',
    '.......K........',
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
    '................',
  ],
});

// A Kankal Bell: a cup of iron cast with a Hirak gem in its wall, its lip flared, hung from a loop.
icon('warden_bell', {
  pal: { K: 'root.0', G: 'lumen.lt', d: 'iron.dk', f: 'iron.face', g: 'lumen.face', l: 'iron.lt', s: 'iron.sh' },
  px: [
    '................',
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
  ],
});

// A Guhamat Smoker: a cup of Antar on three chains, the Kavak sacs in it smouldering, their smoke
// rising thin.
icon('spore_censer', {
  pal: { K: 'root.0', c: 'umbra.dk', f: 'umbra.face', g: 'lumen.lt', l: 'umbra.lt', s: 'umbra.sh', w: 'rift.lt' },
  px: [
    '................',
    '.......K........',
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
    '................',
  ],
});

// A Jimut Kite: a diamond of Crystal Fiber on a Tala spar, a grouse feather tied to its tail and its cord
// running off below.
icon('storm_kite', {
  pal: { K: 'root.0', F: 'clay.lt', G: 'clay.dk', c: 'clay.face', f: 'straw.face', l: 'straw.lt', o: 'noct.face', p: 'noct.sh', s: 'straw.sh' },
  px: [
    '................',
    '.......K........',
    '.....KKpKK......',
    '....KllpffK.....',
    '...KlllpffsK....',
    '..KllllpfffsK...',
    '.KoooooooooooK..',
    '..KlllfpffssK...',
    '...KllfpfssK....',
    '....KlfpfsK.....',
    '.....KfpsK......',
    '......KpKK......',
    '.....KKcKFK.....',
    '....KcKKKGK.....',
    '.....K...K......',
    '................',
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
    '................',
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
    '..KddddddddddK..',
    '...KKKKKKKKKK...',
    '................',
  ],
});

// The Cairn Key: a block of Hirak bound in bands of Gahan for its bow, a Gahan shaft, and a bit cut with
// the slivers and shards set in it.
icon('cairn_key', {
  pal: { K: 'root.0', E: 'eclipse.dk', L: 'lumen.lt', e: 'eclipse.face', h: 'lumen.hi', l: 'lumen.face', s: 'aether.lt', w: 'rift.hi' },
  px: [
    '................',
    '.....KKKKKK.....',
    '....KeeeeeeK....',
    '...KeLLeLLeK....',
    '...KeLhelLEK....',
    '...KeeeeeeEK....',
    '...KeLLeLlEK....',
    '...KeLlelLEK....',
    '....KEEeEEEK....',
    '.....KKKeEKK....',
    '.......KeEwEK...',
    '.......KeEKK....',
    '.......KeEeeK...',
    '.......KeEsEK...',
    '........KKKK....',
    '................',
  ],
});

// A Steel Saw: a cutter's long crosscut blade, lit along its back, its teeth set along the lower edge, an upright
// wooden grip at each end for the two who pull it.
icon('cutter_saw', {
  pal: { K: 'root.0', T: 'timber.dk', d: 'iron.dk', f: 'iron.face', l: 'iron.lt', s: 'iron.sh', t: 'timber.face' },
  px: [
    '................',
    '................',
    '................',
    '..K..........K..',
    '.KtK........KtK.',
    '.KtKKKKKKKKKKtK.',
    '.KtlllllllllsTK.',
    '.KtffffffffssTK.',
    '.KtfffffffsssTK.',
    '.KTsdsdsdsdsdTK.',
    '..KdKdKdKdKdKK..',
    '...K.K.K.K.K....',
    '................',
    '................',
    '................',
    '................',
  ],
});

// A Hollow Gate as it is carried: three slabs of Black Glass stacked crosswise, lit along their edges, and the pale
// lump of Kankāl Remains lashed on top with cord.
icon('hollow_gate_kit', {
  pal: { K: 'root.0', W: 'clay.lt', w: 'clay.face', x: 'clay.sh', b: 'umbra.dk', c: 'umbra.pit', g: 'umbra.sh', h: 'umbra.lt', t: 'straw.face' },
  px: [
    '................',
    '................',
    '......KKK.......',
    '.....KWWwK......',
    '....KWWwwxK.....',
    '...KtWwwxxtKK...',
    '..KggggtggggbK..',
    '..KbbhbtbbbbcK..',
    '...KgggtgggggbK.',
    '..KKbbbtbhbbbcK.',
    '.KgggggtgggbKK..',
    '.KbbhbbtbbbcK...',
    '.KccccccccccK...',
    '..KKKKKKKKKK....',
    '................',
    '................',
  ],
});

// An Island Gate as it is carried: two bars of Tala crossed and lashed where they cross, a tuft of the pale Jīmūt
// Remains caught in the crook above the lashing.
icon('rift_gate_kit', {
  pal: { K: 'root.0', b: 'noct.face', c: 'noct.lt', d: 'noct.sh', f: 'snow.hi', g: 'snow.lt', h: 'snow.sh', i: 'straw.lt', j: 'straw.sh' },
  px: [
    '................',
    '................',
    '..KK.....KK.KK..',
    '.KcbK...KggKbdK.',
    '..KcbK.KgfgghdK.',
    '...KcbKggghbdK..',
    '....KcbghhbdK...',
    '.....KijijdK....',
    '.....KjijiK.....',
    '....KbdcbdK.....',
    '...KbdKKcbdK....',
    '..KbdK..KcbdK...',
    '.KbdK....KcbdK..',
    '..KK......KKK...',
    '................',
    '................',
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
    '.....OOOOOOO....',
    '................',
  ],
});

// Lava held as a thing: a lump of it crusted dark on the outside, the crust split and the molten rock glowing in
// the cracks.
icon('lava', {
  pal: { K: 'root.0', e: 'ember', f: 'cinder.face', h: 'ember.hi', k: 'cinder.dk', l: 'ember.lt', s: 'cinder.sh' },
  px: [
    '................',
    '................',
    '......KKKK......',
    '....KKssssKK....',
    '...KsffsffskK...',
    '..KsffelfffskK..',
    '.KsfffehfffsskK.',
    '.KsffelleffsskK.',
    '.KsssellessskkK.',
    '.KsselsslesskkK.',
    '..KselsssellkkK.',
    '..KkkekkkkekkK..',
    '...KKkkkkkkKK...',
    '.....KKKKKK.....',
    '................',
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
    '.......KK.......',
    '......KhsK......',
    '.....KhfssK.....',
    '....KhfhsdsK....',
    '....KhfhsdsK....',
    '...KhffhsdssK...',
    '...KhfhfsdsdK...',
    '..KhffhfsddsdK..',
    '..KhfrhfsdrsdK..',
    '.KhffrhfsdrsddK.',
    '.KhfrrhfddrrsdK.',
    '.KffrKhfdKrsddK.',
    '..KfK.KfK.KsdK..',
    '...K...K...KK...',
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

// The dressed plate: a slab of the dressed stone the Silahādak ate and grew as its armour, its top edge worn
// smooth and lit, its face still showing the slanted strokes of the tool that first dressed it, its foot bitten in two
// places by the teeth of its kind.
icon('elder_gnawer_remains', {
  pal: { K: 'root.0', d: 'stone.dk', f: 'stone.face', h: 'stone.hi', l: 'stone.lt', p: 'stone.pit', s: 'stone.sh' },
  px: [
    '................',
    '....KKKKKKKK....',
    '...KhlllllllK...',
    '..KlhlllllllfK..',
    '.KlflllllllfsdK.',
    '.KlfsfffsffffdK.',
    '.KlffsfffsfffdK.',
    '.KlfffsfffsffdK.',
    '.KlsfffsfffsfdK.',
    '.KlfsfffsfffsdK.',
    '.KlffsfffsfffdK.',
    '..KsssssssssdK..',
    '...KdddddddpK...',
    '....KppKKppK....',
    '.....KK..KK.....',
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
    '................',
    '............KK..',
    '........K..KlsK.',
    '.......KtKKlsK..',
    '........KtlsK...',
    '........KlsK....',
    '.......KlsK.....',
    '.......KstK.....',
    '......KlKKtK....',
    '..K..KlsK.K.....',
    '.KtKKlsK........',
    '..KtlsK.........',
    '..KlsK..........',
    '.KlsK...........',
    '..KK............',
    '................',
  ],
});

// Mahajat Remains: one wing of the roost's oldest, spread: the arm bone along its top, two finger bones down and out,
// and the dark skin between them ending in a scalloped edge.
icon('elder_bat_remains', {
  pal: { K: 'root.0', b: 'clay.lt', c: 'clay.sh', l: 'brick.face', m: 'brick.sh', n: 'brick.dk' },
  px: [
    '................',
    '..KKKKKKKKKKKK..',
    '.KbbbbbbbbbbbbK.',
    '.KcbllmmmmmmmcK.',
    '..KblbmmmmmmmnK.',
    '..KbllbmmmmmnK..',
    '..KblmlbmmmmnK..',
    '..KblmmlbmmnnK..',
    '..KbmmmmlbmnK...',
    '..KbmmmmmlbnK...',
    '..KbmmmmnKlbK...',
    '..KbmmnnK.KbK...',
    '..KbnnKK..KK....',
    '..KbKK..........',
    '...K............',
    '................',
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

// A torch: a stick with a wrap of pitch-soaked cloth at its head and the flame standing on it.
flat('torch', {
  pal: { K: 'root.0', d: 'timber.dk', e: 'ember', f: 'timber.sh', k: 'ink', l: 'timber.face', o: 'ember.lt', y: 'ember.hi', c: 'root.2' },
  px: [
    '................',
    '.......K........',
    '......KoK.......',
    '.....KooeK......',
    '.....KoyoeK.....',
    '.....KyyoeK.....',
    '.....KoyyeK.....',
    '.....KkkkkK.....',
    '.....KkckkK.....',
    '......KldK......',
    '......KlfK......',
    '......KlfK......',
    '......KlfK......',
    '......KffK......',
    '.......KK.......',
    '................',
  ],
});

// An anvil: drawn from the side rather than as a cube, which read as a block of iron: the horn tapering to a point on
// the left, the flat face lit along its top, the waist forged narrow and the foot spread on two feet with an arch between.
flat('anvil', {
  pal: { K: 'root.0', h: 'iron.hi', l: 'iron.lt', f: 'iron.face', s: 'iron.sh', d: 'iron.dk' },
  px: [
    '................',
    '................',
    '................',
    '..KKKKKKKKKKKK..',
    '.KhhhhhhhhllllK.',
    '..KlllffffffssK.',
    '...KKsffffssddK.',
    '.....KlffssdKK..',
    '......KlfsdK....',
    '......KlfsdK....',
    '....KKlffssdKK..',
    '...KhlllllffsK..',
    '..KlfffffffsssK.',
    '..KsssKKKKKdddK.',
    '...KKK.....KKK..',
    '................',
  ],
});

// A lantern: an iron frame on a ring, its cap and foot shaded to the right, the flame standing in its glass.
flat('lantern', {
  pal: { K: 'root.0', e: 'ember', f: 'iron.face', k: 'iron.dk', l: 'iron.lt', o: 'ember.lt', s: 'iron.sh', y: 'ember.hi' },
  px: [
    '................',
    '.......KK.......',
    '......KssK......',
    '.....KsKKsK.....',
    '....KKsKKsKK....',
    '...KlllffffsK...',
    '....KleooesK....',
    '....KloyyosK....',
    '....KlyyyosK....',
    '....KleyoesK....',
    '....KleooesK....',
    '...KlffffffsK...',
    '....KssssskK....',
    '.....KKKKKK.....',
    '................',
    '................',
  ],
});

// ---- block icon faces and toppers (generated block: keep between the markers) ----
// oak_log_top: the whole sawn end: one ring not quite round about a pith off the middle, a lit ray fleck
face7('oak_log_top', ['bbbkbbb', 'bwwwwwk', 'bwrrrwb', 'kwrpwrb', 'bwrrrlb', 'blwwwwb', 'bkbbbbb']);
// pine_log_top: close rings round the pith, no heartwood
face7('pine_log_top', ['bbkbbbb', 'brrrrrb', 'krwwwrk', 'brwprrb', 'brwwwrb', 'brrrrwb', 'bbbkbbb']);
// pale_log_top: a dark false heart in pale wood under grey bark
face7('pale_log_top', ['bkbbbkb', 'bwwrwwb', 'kwsssrb', 'brspswb', 'bwsssrk', 'bwrwwwb', 'bbkbbbb']);
// kapok_log_top: thick bark at the corners round two faint rings
face7('kapok_log_top', ['bbkbbbb', 'bbwwwbk', 'bwrwwwb', 'kwwlrwb', 'bwrwwwb', 'kbwrwbb', 'bbbkbbb']);
// rose_log_top: a wide dark heartwood
face7('rose_log_top', ['kkikkik', 'iwlwwwk', 'kwrrrwi', 'krrprwk', 'kwrrrrk', 'iwwrwlk', 'kkkikkk']);
// star_log_top: the pith thrown to one side and the rings crowding there
face7('star_log_top', ['bbkbbbb', 'brrwwwb', 'krpwrwb', 'brswrwk', 'brrwwrb', 'bwrrrwb', 'bbbkbbk']);
// furnace_front: the mouth nearly as wide as the face under its lit lintel, black inside with ash on its floor
face7('furnace_front', ['hhhhhha', 'bjjjjjb', 'jrrrrrj', 'jrrrrrj', 'jrrrrrj', 'jrxrxrj', 'jjjjjjj']);
// coal_ore: a seam of coal in the rock, and a second lump
face7('coal_ore', ['fflffff', 'fsssfff', 'siikisf', 'siiiisl', 'fssssff', 'ffffsis', 'flfffss']);
// wardstone: a tall course and a short one, the joints broken
face7('wardstone', ['hhhhchH', 'aaaacha', 'aaaacha', 'bbbbcab', 'ccccdcc', 'hhchHha', 'abchaab']);

// bench2: the scorched core it is built round: a charred lump split by one ember crack
topper('bench2', {
  pal: { K: 'root.0', g: 'stone.face', h: 'stone.sh', f: 'stone.dk', b: 'cinder.lt', a: 'cinder.face', d: 'root.2' },
  px: [
    '......KKKK......',
    '.....KghhfK.....',
    '....KghbafdK....',
    '....KhhbaddK....',
    '....KfaddddK....',
    '.....KKKKKK.....',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
  ],
});
// bench3: the queen spore: a domed cap with a pale glint, its tendrils trailing on the board
topper('bench3', {
  pal: { K: 'root.0', l: 'umbra.lt', f: 'umbra.face', s: 'umbra.sh', d: 'umbra.dk', w: 'lumen.lt', t: 'gloom.lt' },
  px: [
    '.....KKKKKK.....',
    '....KllfffsK....',
    '....KlfwffsK....',
    '....KssssddK....',
    '.....KtKKtK.....',
    '.....KtKKtK.....',
    '......K..K......',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
  ],
});
// bench4: the prism heart: a cluster of three crystal points of different heights on a dark foot
topper('bench4', {
  pal: { K: 'root.0', l: 'prism.lt', f: 'prism.face', s: 'prism.sh', d: 'prism.dk' },
  px: [
    '.......K........',
    '......KlK..K....',
    '...K..KlsKKfK...',
    '..KlK.KlsKlfK...',
    '..KlfKKlslsfK...',
    '...KdsssssdK....',
    '....KKKKKKK.....',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
  ],
});
// bench5: the eclipse ember: a dark disc ringed in violet with one bright point, stood on edge in a wooden cradle
topper('bench5', {
  pal: { K: 'root.0', 2: 'root.2', 1: 'root.1', e: 'violet.lt', E: 'eclipse.hi', f: 'timber.sh' },
  px: [
    '......KKKK......',
    '.....K2eeEK.....',
    '.....Ke11eK.....',
    '.....Ke11eK.....',
    '.....K2ee2K.....',
    '.....KfKKfK.....',
    '......K..K......',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
  ],
});
// ---- end block icon faces ----
