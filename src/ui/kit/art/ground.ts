import { type Colour } from '../palette';
import { pixmap } from '../pixmap';

// The ground tile (5.21): a wall of dressed stone sunk to about a quarter of its light, so that it recedes behind the
// buttons and the white words on it. Faces `root.2` with a lip of `stone.pit` along their top row and left column,
// joints `root.0` one unit wide. The tile is 160 by 64: eight courses of blocks 8 tall, blocks 12 to 20 long with the
// joint, each length, each course's start and each block's mark (a face a tone darker, a chip off its bottom right
// corner, a crack down from its lip at a place of its own) set by a hash of the block. A tile of 32 with two blocks to
// a course repeated its one crack on the same brick every 32 units, a wallpaper the eye found at 1920. The brightest
// unit is still darker than any button's face.

const W = 160, H = 64, BH = 8;

type Mark = 'plain' | 'dark' | 'chip' | 'crack';

/** Each course: where its first block starts, and its blocks as [length with the joint, mark, the crack's column]. */
function courses(): [number, [number, Mark, number][]][] {
  const out: [number, [number, Mark, number][]][] = [];
  for (let c = 0; c < H / BH; c++) {
    const blocks: [number, Mark, number][] = [];
    let left = W, b = 0;
    while (left > 0) {
      let len = 12 + (hash(c, b, 3) % 9);
      // the last two blocks share what is left, so that no block is shorter than 12 or longer than 20
      if (left - len < 12) len = left <= 20 ? left : Math.ceil(left / 2);
      const m = hash(c, b, 7) % 20;
      const mark: Mark = m < 4 ? 'dark' : m < 6 ? 'chip' : m < 8 ? 'crack' : 'plain';
      blocks.push([len, mark, 3 + (hash(c, b, 11) % Math.max(1, len - 7))]);
      left -= len; b++;
    }
    // each course set along from the last by most of a block, so that no joint stands over the one below it
    out.push([(c * 9 + (hash(c, 0, 5) % 5)) % W, blocks]);
  }
  return out;
}

function build(): string[] {
  const g: string[][] = Array.from({ length: H }, () => Array<string>(W).fill('j'));
  const at = (x: number, y: number, c: string) => { g[y][((x % W) + W) % W] = c; };
  courses().forEach(([start, blocks], ci) => {
    let x0 = start;
    for (const [len, mark, cx] of blocks) {
      for (let v = 0; v < BH; v++) for (let u = 0; u < len; u++) {
        const y = ci * BH + v;
        at(x0 + u, y, v === BH - 1 || u === len - 1 ? 'K' : v === 0 || u === 0 ? 'z' : mark === 'dark' ? 'k' : 'j');
      }
      const y0 = ci * BH;
      if (mark === 'chip') for (let v = 5; v <= 6; v++) for (let u = len - 3; u <= len - 2; u++) at(x0 + u, y0 + v, 'k');
      // The crack runs down from the lip, so it reads as split from the edge and not as a speck on the face.
      if (mark === 'crack') { at(x0 + cx, y0 + 1, 'K'); at(x0 + cx, y0 + 2, 'K'); at(x0 + cx + 1, y0 + 3, 'K'); }
      x0 += len;
    }
  });
  return g.map((r) => r.join(''));
}

export const GROUND = pixmap({ rows: build(), key: { K: 'root.0', z: 'stone.pit', j: 'root.2', k: 'root.1' } }, 'ground');

/** The tile's period, for parts that scroll it. */
export const GROUND_W = W;
export const GROUND_H = H;
/** The height of a course of blocks, its joint on the last row. */
export const GROUND_COURSE = BH;

function hash(a: number, b: number, c = 0): number {
  let h = (a * 73856093) ^ (b * 19349663) ^ (c * 83492791) ^ 0x5bd1e995;
  h = Math.imul(h ^ (h >>> 13), 0x5bd1e995);
  return (h ^ (h >>> 15)) >>> 0;
}

// The floor of the tree (5.20): boards of timber laid lengthwise, 6 tall with a joint of one unit, each 48 to 64
// long so that a row has one butt joint every 56 or so, the joints of neighbouring rows set apart by a fixed hash. A
// board is flat `timber.dk`, the joint and the butt ends `timber.pit`: a grain line on each scattered dashes over the
// floor, the noise refused on slab faces.
// No board is lit along its top: a bright edge on every board made the floor as loud as the nodes on it. Boards 32 long
// with two grain lines each read as a wall of dark red brick, and boards of `timber.pit` jointed in `root.0` lost the
// dark of a locked node.
const PW = 168, PH = 42, BOARD = 7;
const LENGTHS: number[][] = [[48, 56, 64], [56, 64, 48], [64, 48, 56], [48, 64, 56], [56, 48, 64], [64, 56, 48]];

function planks(): string[] {
  const key: Record<Colour, string> = {} as Record<Colour, string>;
  const ch = (c: Colour) => (key[c] ??= 'abcdefgh'[Object.keys(key).length]);
  const grid: Colour[][] = Array.from({ length: PH }, () => Array<Colour>(PW).fill('timber.dk'));
  for (let r = 0; r < PH / BOARD; r++) {
    const y0 = r * BOARD;
    for (let x = 0; x < PW; x++) grid[y0 + BOARD - 1][x] = 'timber.pit';
    // each row starts a third of a board along from the last, so no butt joint stands over the one above it
    let e = (r * 19 + (hash(r, 1, 5) % 8)) % PW;
    for (const len of LENGTHS[hash(r, 2, 5) % LENGTHS.length]) {
      for (let v = 0; v < BOARD - 1; v++) grid[y0 + v][e % PW] = 'timber.pit';
      e += len;
    }
  }
  const out = grid.map((row) => row.map(ch).join(''));
  PKEY = Object.fromEntries(Object.entries(key).map(([c, k]) => [k, c as Colour]));
  return out;
}

let PKEY: Record<string, Colour> = {};
const PROWS = planks();

export const PLANKS = pixmap({ rows: PROWS, key: PKEY }, 'planks');
