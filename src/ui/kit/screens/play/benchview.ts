// The reworking benches (section 6, "Reworking bench", corrected in docs/ui/WIRING.md 3.11) as a pure screen of a view:
// the piece, the remains built in and the bars on one row joined by cut lines, the fire under the piece, the quench
// beside the arrow, the piece as it comes out and "Work it", with what a working costs written under the remains. The
// mock (screens/rework.ts) fills the view from sample stores, the game from its open bench (src/ui/play/containers.ts).
import { measure } from '../../font/measure';
import { box, cut } from '../../font/wrap';
import type { Node, Tip, Ui } from '../../node';
import type { Colour } from '../../palette';
import { button } from '../../parts/button';
import { burnGauge, progressArrow } from '../../parts/gauges';
import { slab } from '../../parts/slab';
import { type Bench, type PackWords, STILL, cutLine, overWorld, packRows, place, stackSlot } from './common';
import type { Stack } from './port';

export interface BenchWords extends PackWords { work: string }

export interface BenchView {
  b: Bench;
  /** The bench's name, and "11 left" right-aligned on the title row with "11 workings left" its tooltip. */
  title: string;
  left: { short: string; whole: string } | null;
  words: BenchWords;
  /** The remains built into the bench, and the tooltip of its locked slot. */
  remains: string;
  remainsTip(): Tip | null;
  /** Fuel laid in, for the flame, and the flame's tooltip. */
  fuel: number;
  fuelTip(): Tip | null;
  /** The quench slot's tooltip while it is empty. */
  quenchTip(): Tip | null;
  /** A `work` sent and not yet answered, and since when (the view's own clock, seconds). */
  working: boolean;
  since: number;
  /** "Work it" can be pressed. */
  can: boolean;
  /** The piece as it would come out, drawn as a silhouette in the large slot while a working can be pressed. */
  preview: Stack | null;
  /** The piece as the last working left it, drawn whole in the large slot until it is taken off the bench. */
  came?: Stack | null;
  previewTip(): Tip | null;
  /** What a working costs, and what the quench does; or the refusal in their place. */
  costs: string | null;
  quench: string | null;
  why: string | null;
  work(): void;
  outside(): void;
}

/** The pack's heading, a row clear under the quench's second row. */
const PACK_Y = 106;
const SLAB_H = 199;

/** How long the arrow runs while a working waits for the host. */
const WORK_S = 0.6;

// The bench on the slab's margin of 8, as the Joining Bench is: the chain of piece, remains and bars on the margin's
// row with the fire and fuel under its first slot, the arrow and the quench under it in the middle, and the result with
// "Work it" under it in one column ending 8 in from the right edge. Set 13 in, the chain left the margin under the
// title empty and the result's button stood 3 from the slab's edge.
const ROW = 28, PIECE = 8, REMAINS = 34, BARS = 60, ARROW = 99, OUT = 142, TEXT = REMAINS, TEXT_Y = 72;

/** The four places of the bench's open box: `piece`, `bars`, `fuel`, `quench` (docs/ui/WIRING.md 1.6). */
export function benchScreen(v: BenchView, ui: Ui): Node {
  const b = v.b, w = v.words;
  // a line cut short says itself whole in its tooltip
  const line = (text: string, y: number, c: Colour): Node => {
    const t = cut(text, 168 - TEXT);
    return { x: TEXT, y, w: measure(t), h: 10, read: { text: t }, paint: (s) => { s.text(t, 0, 0, c); }, ...(t !== text ? { tip: () => ({ lines: [{ text, c: 'salt' }], delay: 0.4 }) } : {}) };
  };
  const main: Node[] = [
    // One row read left to right: the piece, the remains built into the bench, the bars, joined by cut lines, then the
    // arrow and what comes out. The fire stands under the piece, as under a furnace's ore.
    // After a working the piece is drawn once, whole in the large slot it came out to; here it stands as its outline,
    // and a press on either takes it. Whole in both, two swords stood where there was one.
    stackSlot(b, { store: 'piece', i: 0 }, { x: PIECE, y: ROW, ramp: 'stone', silhouette: 'rework', showAccepts: true, ...(v.came ? { show: null, missing: v.came.key } : {}) }),
    cutLine(PIECE + 18, ROW + 8, 8, 'stone'),
    stackSlot(b, { store: 'remains', i: 0 }, { x: REMAINS, y: ROW, ramp: 'stone', locked: { key: v.remains, n: 1 }, tip: () => v.remainsTip() }),
    cutLine(REMAINS + 18, ROW + 8, 8, 'stone'),
    stackSlot(b, { store: 'bars', i: 0 }, { x: BARS, y: ROW, ramp: 'stone', silhouette: 'bar', showAccepts: true }),
    { ...burnGauge({ x: PIECE + 2, y: ROW + 20, f: v.fuel, ramp: 'stone' }), id: 'bench.flame', takes: true, tip: () => v.fuelTip() },
    stackSlot(b, { store: 'fuel', i: 0 }, { x: PIECE, y: ROW + 37, ramp: 'stone', silhouette: 'fuel', showAccepts: true }),
    {
      x: ARROW, y: ROW + 2, w: 22, h: 15, anim: v.working && !STILL,
      paint: (s, live) => progressArrow({ x: 0, y: 0, f: v.working ? Math.min(1, (live.t - v.since) / WORK_S) : 0, ramp: 'stone' }).paint!(s, live),
    },
    // the quench under the arrow, joined to nothing: it may be left empty, as the pot's salt is
    stackSlot(b, { store: 'quench', i: 0 }, { x: ARROW + 2, y: ROW + 20, ramp: 'stone', silhouette: 'quench', showAccepts: true, tip: () => (b.hand.get({ store: 'quench', i: 0 }) ? b.hand.tip(b.hand.get({ store: 'quench', i: 0 })!, 'slot', [], { store: 'quench', i: 0 }) : v.quenchTip()) }),
    // What comes out: before a working the piece's silhouette; after one the piece whole as the working left it, in its
    // grade, so that a working is seen to have done something. Drawn flat both times, a working changed only "12 left".
    v.came
      ? stackSlot(b, { store: 'out', i: 0 }, {
        x: OUT, y: ROW - 4, ramp: 'stone', large: true, show: v.came, hint: 'none',
        press: (e) => { if (e.button === 0) b.hand.left({ store: 'piece', i: 0 }, e.shift, e.double); else b.hand.right({ store: 'piece', i: 0 }); b.ui.cue('take'); return true; },
      })
      : stackSlot(b, { store: 'out', i: 0 }, { x: OUT, y: ROW - 4, ramp: 'stone', large: true, show: null, missing: v.preview?.key, tip: () => v.previewTip(), press: () => true }),
    // the label with the buttons' padding of 6 a side, 4 clear under the large slot: 40 wide, "Work it" filled it edge to edge
    button({ id: 'btn:work', x: 168 - (measure(w.work) + 12), y: ROW + 26, w: measure(w.work) + 12, h: 14, ramp: 'stone', label: w.work, disabled: !v.can, onPress: () => { v.work(); b.after(); } }),
    // What a working takes and what it gives, under the remains, so that it is weighed before it is pressed.
    ...(v.why ? [line('{cross} ' + v.why, TEXT_Y, 'blood.dk')] : v.costs ? [line(v.costs, TEXT_Y, 'ink')] : []),
    // what the quench does, on two rows whole: cut at one, "No quench: the hamme…" said nothing
    ...(v.quench ? box(v.quench, 168 - TEXT, 2).lines.map((l) => line(l.text, TEXT_Y + 10 + l.y, 'ink.faded')) : []),
    // No Sort pack here (the diagram has none): the pack window sorts.
    ...packRows(b, 'stone', PACK_Y, PACK_Y + 11, w, null),
  ];
  // While a working waits for the host, the piece wears the refusal frame's shape in ember: a working that runs.
  if (v.working) main.push({ x: PIECE + 1, y: ROW + 1, w: 16, h: 16, paint: (s) => { s.fill(0, 0, 16, 1, 'ember'); s.fill(0, 15, 16, 1, 'ember'); s.fill(0, 1, 1, 14, 'ember'); s.fill(15, 1, 1, 14, 'ember'); } });
  // The workings left on a line of their own under the title, in faded ink; the whole line is the tooltip. On the
  // title's baseline it was crammed against the slab's top edge and read as part of the name.
  const left = v.left;
  // Written whole, "11 workings left": "11 left" had no noun and could not be told.
  if (left) main.push({ id: 'bench.left', x: 8, y: 16, w: measure(left.whole), h: 10, read: { text: left.whole }, paint: (s) => { s.text(left.whole, 0, 0, 'ink.faded'); } });
  const win = place(ui, 176, SLAB_H);
  return overWorld(ui, win, [slab({ x: 0, y: 0, w: 176, h: SLAB_H, ramp: 'stone', title: v.title, kids: main })], {
    outside: () => { v.outside(); b.after(); },
  });
}
