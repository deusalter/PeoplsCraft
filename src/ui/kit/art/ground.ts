import { type Colour } from '../palette';
import { pixmap } from '../pixmap';

// The ground tile (5.21): a wall of dressed stone sunk to about a quarter of its light, so that it recedes behind the
// buttons and the white words on it. Faces `root.2` with a lip of `stone.pit` along their top row and left column,
// joints `root.0` one unit wide. The tile is 32 by 32: four courses of blocks 8 tall, two blocks to a course, faces 13,
// 15 and 17 long so that no joint stands over the one two courses down. Two blocks are a tone darker (`root.1` faces),
// one has a chip knocked off its bottom right corner and one a crack of three units, so that the wall reads as laid
// stone and not as one block printed over and over. The brightest unit is still darker than any button's face.

const W = 32, H = 32, BH = 8;

type Mark = 'plain' | 'dark' | 'chip' | 'crack';
/** Each course: where its first block starts, and its two blocks as [length with the joint, mark]. */
const COURSES: [start: number, blocks: [number, Mark][]][] = [
  [0, [[14, 'dark'], [18, 'plain']]],
  [7, [[16, 'plain'], [16, 'chip']]],
  [1, [[18, 'plain'], [14, 'dark']]],
  [11, [[16, 'plain'], [16, 'crack']]],
];

function build(): string[] {
  const g: string[][] = Array.from({ length: H }, () => Array<string>(W).fill('j'));
  const at = (x: number, y: number, c: string) => { g[y][((x % W) + W) % W] = c; };
  COURSES.forEach(([start, blocks], ci) => {
    let x0 = start;
    for (const [len, mark] of blocks) {
      for (let v = 0; v < BH; v++) for (let u = 0; u < len; u++) {
        const y = ci * BH + v;
        at(x0 + u, y, v === BH - 1 || u === len - 1 ? 'K' : v === 0 || u === 0 ? 'z' : mark === 'dark' ? 'k' : 'j');
      }
      const y0 = ci * BH;
      if (mark === 'chip') for (let v = 5; v <= 6; v++) for (let u = len - 3; u <= len - 2; u++) at(x0 + u, y0 + v, 'k');
      // The crack runs down from the lip, so it reads as split from the edge and not as a speck on the face.
      if (mark === 'crack') { at(x0 + 5, y0 + 1, 'K'); at(x0 + 5, y0 + 2, 'K'); at(x0 + 6, y0 + 3, 'K'); }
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
// board is flat `timber.dk` with one grain line of `timber.pit` 8 to 17 long, the joint and the butt ends `timber.pit`.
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
      const gx = e + 6 + (hash(r, e, 9) % (len - 26)), gy = y0 + 1 + (hash(r, e, 13) % 4), gl = 8 + (hash(r, e, 17) % 10);
      for (let d = 0; d < gl; d++) grid[gy][(gx + d) % PW] = 'timber.pit';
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
