// The five furnaces (section 6) as a pure screen of a view: one stone layout. A firebox holds the remains built in,
// beside the ore, the flame of the fuel left and the fuel, the arrow and what comes out; a side panel lists what the bed
// works. The mock (screens/furnace.ts) fills the view from sample stores, the game from its open forge
// (src/ui/play/containers.ts).
import type { Node, Tip, Ui } from '../../node';
import type { Colour } from '../../palette';
import { burnGauge, progressArrow } from '../../parts/gauges';
import { slab } from '../../parts/slab';
import { type RowSpec, well } from '../../parts/well';
import { type Bench, type PackWords, STILL, ink, inkRight, overWorld, packRows, place, stackSlot } from './common';

/** The raised stones of a bed: their light edge, face and dark edge. */
export type Stones = [Colour, Colour, Colour];

/** The firebox of a bed: 34 square, its slot of remains 18 square at 8, 8. */
export const BED = 34;
export const BED_SLOT = 8;

/**
 * The firebox's stonework, one character to the unit: K the outline, l f s the arch's lit edge, face and shaded edge
 * in the furnace's stones, z the joints between its stones, 0 the soot in the shadow of the arch, 1 the hearth's
 * floor, and a space where the slot and the coal bricks are drawn over it. A round arch two stones deep springs from
 * the jambs at half height over a sill; its keystone stands between the joints at 80 and 100 degrees.
 */
const FIREBOX: string[] = (() => {
  const N = BED, C = BED / 2;
  const inside = (x: number, y: number, inset: number) => {
    if (x < inset || y < inset || x > N - 1 - inset || y > N - 1 - inset) return false;
    if (y >= C) return true;
    const dx = x + 0.5 - C, dy = y + 0.5 - C, r = C - inset;
    return dx * dx + dy * dy <= r * r;
  };
  const joints = new Set<string>();
  for (const deg of [20, 50, 80, 100, 130, 160]) {
    const t = (deg * Math.PI) / 180;
    for (let r = 13.5; r <= 16.5; r += 0.1) joints.add(`${Math.floor(C + r * Math.cos(t))},${Math.floor(C - r * Math.sin(t))}`);
  }
  const rows: string[] = [];
  for (let y = 0; y < N; y++) {
    let row = '';
    for (let x = 0; x < N; x++) {
      if (!inside(x, y, 0)) { row += '.'; continue; }
      if (!inside(x - 1, y, 0) || !inside(x + 1, y, 0) || !inside(x, y - 1, 0) || !inside(x, y + 1, 0)) { row += 'K'; continue; }
      if (inside(x, y, 3)) { row += !inside(x - 1, y, 3) || !inside(x, y - 1, 3) ? '0' : '1'; continue; }
      const joint = joints.has(`${x},${y}`) || ((x <= 2 || x >= N - 3) && y === 24) || (y >= N - 3 && (x === 11 || x === 22));
      if (joint) { row += 'z'; continue; }
      const out = (dx: number, dy: number) => !inside(x + dx, y + dy, 1);
      row += out(0, -1) || out(-1, 0) ? 'l' : out(0, 1) || out(1, 0) ? 's' : 'f';
    }
    rows.push(row);
  }
  return rows;
})();

/** Where the eight coal bricks lie round the slot, in the order they catch: the floor first, then up the jambs, the top last. */
const BRICKS = [[15, 26], [4, 26], [26, 26], [4, 20], [26, 20], [4, 14], [26, 14], [15, 4]];

/** A coal brick 4 square lit from the top left: a highlight along its top and left, a shade along its bottom and right. */
const BRICK = ['hhhb', 'hbbs', 'hbbs', 'bsss'];
const BRICK_TONES: Record<string, Colour>[] = [
  { h: 'stone.face', b: 'stone.sh', s: 'stone.dk' },
  { h: 'ember.hi', b: 'ember.lt', s: 'ember' },
  { h: 'salt', b: 'ember.hi', s: 'ember.lt' },
];

/**
 * The bed (F2): a firebox of the furnace's stones, a round arch over a hearth, its slot of remains in the middle and
 * eight coal bricks round the slot that show its heat. Each brick goes from cold stone to ember.lt to ember.hi as the
 * heat passes its sixteenth, the floor's first and the top's last.
 */
export function bed(x: number, y: number, stones: Stones, heat: number, tip: (lit: number) => Tip, hearth: Hearth = HEARTHS[1]): Node {
  const key: Record<string, Colour> = { K: hearth[2], l: stones[0], f: stones[1], s: stones[2], z: 'root.0', '0': hearth[0], '1': hearth[1] };
  const half = Math.max(0, Math.min(16, Math.floor(heat * 2)));
  const stage = (i: number) => Math.max(0, Math.min(2, half - 2 * i));
  const lit = BRICKS.filter((_, i) => stage(i) > 0).length;
  return {
    x, y, w: BED, h: BED,
    paint: (s) => {
      FIREBOX.forEach((row, j) => {
        for (let i = 0; i < BED; i++) if (row[i] !== '.') s.fill(i, j, 1, 1, key[row[i]]);
      });
      BRICKS.forEach(([bx, by], k) => {
        const t = BRICK_TONES[stage(k)];
        BRICK.forEach((row, j) => { for (let i = 0; i < 4; i++) s.fill(bx + i, by + j, 1, 1, t[row[i]]); });
      });
    },
    tip: () => tip(lit),
  };
}

export interface FurnaceWords extends PackWords { works: string }

/** A furnace as the screen draws it: the game's open forge, or the mock's sample. */
export interface FurnaceView {
  b: Bench;
  /** The furnace's kind, for the ids of its parts: `furnace-stone` ... `furnace-kuranga`. */
  id: string;
  title: string;
  words: FurnaceWords;
  stones: Stones;
  /** What the bed burns on (HEARTHS); the Stone Furnace's soot when left out. */
  hearth?: Hearth;
  /** "2 of 7": how many of the works the pack holds the ore for, in the Works title row. */
  worksCount?: string;
  /** The remains built into the bed, or null for the Stone Furnace's empty hollow. */
  remains: string | null;
  remainsTip(): Tip;
  bedTip(lit: number): Tip;
  /** The bed's heat in eighths, 0 to 8. */
  heat: number;
  /** The fuel left in what burns, 0 to 1, and the flame's tooltip. */
  burn: number;
  burnTip(): Tip;
  /** How far the present piece has gone, 0 to 1, and whether it is moving now. */
  progress: number;
  running: boolean;
  /** The refusal under the arrow while there is work and room but no fire and no fuel. */
  unfed: string | null;
  works: RowSpec[];
  /** The work under way, drawn chosen; -1 for none. */
  active: number;
  sortPack(): void;
  outside(): void;
}

/** The furnace's three places: stores `ore`, `fuel` and `out`, each of one slot (docs/ui/WIRING.md 1.6). */
export function furnaceScreen(v: FurnaceView, ui: Ui): Node {
  const b = v.b, w = v.words;
  const main: Node[] = [
    bed(10, 29, v.stones, v.heat, (lit) => v.bedTip(lit), v.hearth),
    stackSlot(b, { store: 'bed', i: 0 }, { x: 10 + BED_SLOT, y: 29 + BED_SLOT, ramp: 'stone', locked: v.remains ? { key: v.remains, n: 1 } : null, noLock: !v.remains, missing: 'scorched_core', tip: () => v.remainsTip() }),
    stackSlot(b, { store: 'ore', i: 0 }, { x: 70, y: 19, ramp: 'stone', silhouette: 'work', showAccepts: true }),
    { ...burnGauge({ x: 71, y: 38, f: v.burn, ramp: 'stone' }), id: `${v.id}.flame`, takes: true, tip: () => v.burnTip() },
    stackSlot(b, { store: 'fuel', i: 0 }, { x: 70, y: 55, ramp: 'stone', silhouette: 'fuel', showAccepts: true }),
    { ...progressArrow({ x: 96, y: 38, f: v.progress, ramp: 'stone' }), anim: v.running && !STILL },
    // what comes out stands 2 above the arrow's middle, as the bench's result does, so that the refusal under it keeps
    // clear of Sort pack
    stackSlot(b, { store: 'out', i: 0 }, { x: 128, y: 29, ramp: 'stone', large: true }),
    // Nothing runs while there is work and room but no fire and no fuel, so the slab says why under the arrow, as a
    // refusal: in faded ink it read as a hint. It stands at 57, under the arrow and 2 clear of Sort pack.
    ...(v.unfed ? [ink(92, 57, v.unfed, 'blood.dk', 168 - 92)] : []),
    // Sort pack on the pack's row, as on every bench and the chest: on the title row of the furnaces alone it was a
    // second place to look for the same button.
    ...packRows(b, 'stone', 73, 84, w, () => { b.ui.cue('press'); v.sortPack(); b.after(); }),
  ];
  const side: Node[] = [well({ id: `${v.id}.works`, x: 8, y: 18, w: 100, h: 128, host: 'stone', rows: v.works, chosen: v.active, ui })];
  // how many works the pack has the ore for, once in the title row, as the pattern lists count theirs
  if (v.worksCount) side.push(inkRight(108, 6, v.worksCount, 'ink.faded'));
  const win = place(ui, 291, 166);
  return overWorld(ui, win, [
    slab({ x: 0, y: 0, w: 176, h: 166, ramp: 'stone', title: v.title, kids: main }),
    slab({ x: 175, y: 0, w: 116, h: 166, ramp: 'stone', title: w.works, kids: side }),
  ], { outside: () => { v.outside(); b.after(); } });
}

/** A bed's hearth: the soot in the arch's shadow, its floor, and the outline round the firebox. */
export type Hearth = [Colour, Colour, Colour];
/**
 * The hearth of each furnace by its level, what its bed burns on: the Stone Furnace's cold soot; the Maruhar's scoria
 * glowing through (blood.pit, ember.dk); the Guhamāt's spore-dark (arm.dk, root.1); the Ratan's glassy floor (cyan.dk);
 * the Kuranga's night (rose.dk under violet.dk). With one soot and one outline the five arches were told apart only by
 * the stones' tone and read as one furnace retitled; the outline takes the hearth's darkest tone where it is not root.0.
 */
export const HEARTHS: Record<number, Hearth> = {
  1: ['root.0', 'root.1', 'root.0'], 2: ['blood.pit', 'ember.dk', 'blood.pit'], 3: ['root.1', 'arm.dk', 'root.0'],
  4: ['cyan.dk', 'root.2', 'root.0'], 5: ['violet.dk', 'rose.dk', 'root.0'],
};

/** The stones of each furnace's bed, by its level: plain stone, scoria, gloomstone, riftstone, nightglass. */
export const FURNACE_STONES: Record<number, Stones> = {
  1: ['stone.hi', 'stone.lt', 'stone.sh'], 2: ['stone.sh', 'stone.dk', 'stone.pit'], 3: ['root.4', 'root.3', 'root.2'],
  4: ['salt', 'clay.lt', 'clay.sh'], 5: ['violet.dk', 'root.1', 'root.0'],
};
