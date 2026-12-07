// The reworking benches (section 6, "Reworking bench", corrected in docs/ui/WIRING.md 3.11) as a pure screen of a view:
// the piece, the remains built in and the bars on one row joined by cut lines, the fire under the piece, the quench
// beside the arrow, the piece as it comes out and "Work it", with what a working costs written under the remains. The
// mock (screens/rework.ts) fills the view from sample stores, the game from its open bench (src/ui/play/containers.ts).
import { measure, rightX } from '../../font/measure';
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

/** The pack's heading, a row clear under the quench's second row, which stood beside it at 81 and read on from it. */
const PACK_Y = 91;
const SLAB_H = 184;

/** How long the arrow runs while a working waits for the host. */
const WORK_S = 0.6;

/** The four places of the bench's open box: `piece`, `bars`, `fuel`, `quench` (docs/ui/WIRING.md 1.6). */
export function benchScreen(v: BenchView, ui: Ui): Node {
  const b = v.b, w = v.words;
  // a line cut short says itself whole in its tooltip
  const line = (text: string, y: number, c: Colour): Node => {
    const t = cut(text, 168 - 47);
    return { x: 47, y, w: measure(t), h: 10, read: { text: t }, paint: (s) => { s.text(t, 0, 0, c); }, ...(t !== text ? { tip: () => ({ lines: [{ text, c: 'salt' }], delay: 0.4 }) } : {}) };
  };
  const main: Node[] = [
    // One row read left to right: the piece, the remains built into the bench, the bars, joined by cut lines, then the
    // arrow and what comes out. The fire stands under the piece, as under a furnace's ore.
    stackSlot(b, { store: 'piece', i: 0 }, { x: 21, y: 17, ramp: 'stone', silhouette: 'rework', showAccepts: true }),
    cutLine(39, 25, 8, 'stone'),
    stackSlot(b, { store: 'remains', i: 0 }, { x: 47, y: 17, ramp: 'stone', locked: { key: v.remains, n: 1 }, tip: () => v.remainsTip() }),
    cutLine(65, 25, 8, 'stone'),
    stackSlot(b, { store: 'bars', i: 0 }, { x: 73, y: 17, ramp: 'stone', silhouette: 'bar', showAccepts: true }),
    { ...burnGauge({ x: 24, y: 36, f: v.fuel, ramp: 'stone' }), id: 'bench.flame', takes: true, tip: () => v.fuelTip() },
    stackSlot(b, { store: 'fuel', i: 0 }, { x: 21, y: 53, ramp: 'stone', silhouette: 'fuel', showAccepts: true }),
    {
      x: 97, y: 19, w: 22, h: 15, anim: v.working && !STILL,
      paint: (s, live) => progressArrow({ x: 0, y: 0, f: v.working ? Math.min(1, (live.t - v.since) / WORK_S) : 0, ramp: 'stone' }).paint!(s, live),
    },
    // the quench, joined to nothing: it may be left empty, as the pot's salt is
    stackSlot(b, { store: 'quench', i: 0 }, { x: 99, y: 37, ramp: 'stone', silhouette: 'quench', showAccepts: true, tip: () => (b.hand.get({ store: 'quench', i: 0 }) ? b.hand.tip(b.hand.get({ store: 'quench', i: 0 })!, 'slot', [], { store: 'quench', i: 0 }) : v.quenchTip()) }),
    // What comes out: before a working the piece's silhouette; after one the piece whole as the working left it, in its
    // grade, so that a working is seen to have done something. Drawn flat both times, a working changed only "12 left".
    v.came
      ? stackSlot(b, { store: 'out', i: 0 }, { x: 128, y: 13, ramp: 'stone', large: true, show: v.came, hint: 'none', press: () => true })
      : stackSlot(b, { store: 'out', i: 0 }, { x: 128, y: 13, ramp: 'stone', large: true, show: null, missing: v.preview?.key, tip: () => v.previewTip(), press: () => true }),
    button({ id: 'btn:work', x: 128, y: 43, w: 40, h: 14, ramp: 'stone', label: w.work, disabled: !v.can, onPress: () => { v.work(); b.after(); } }),
    // What a working takes and what it gives, under the remains, so that it is weighed before it is pressed.
    ...(v.why ? [line('{cross} ' + v.why, 59, 'blood.dk')] : v.costs ? [line(v.costs, 59, 'ink')] : []),
    // what the quench does, on two rows whole: cut at one, "No quench: the hamme…" said nothing
    ...(v.quench ? box(v.quench, 168 - 47, 2).lines.map((l) => line(l.text, 69 + l.y, 'ink.faded')) : []),
    // No Sort pack here (the diagram has none): the costs and the quench's lines hold the band where it stands
    // elsewhere, and the title row holds the workings left. The pack window sorts.
    ...packRows(b, 'stone', PACK_Y, PACK_Y + 11, w, null),
  ];
  // While a working waits for the host, the piece wears the refusal frame's shape in ember: a working that runs.
  if (v.working) main.push({ x: 22, y: 18, w: 16, h: 16, paint: (s) => { s.fill(0, 0, 16, 1, 'ember'); s.fill(0, 15, 16, 1, 'ember'); s.fill(0, 1, 1, 14, 'ember'); s.fill(15, 1, 1, 14, 'ember'); } });
  // The workings left end 4 short of the large slot, whose top stands at 13 inside the title row; the whole line is the
  // tooltip.
  const left = v.left;
  if (left) main.push({ id: 'bench.left', x: rightX(left.short, 124), y: 6, w: measure(left.short), h: 10, read: { text: left.short }, paint: (s) => { s.text(left.short, 0, 0, 'ink.faded'); }, tip: () => ({ lines: [{ text: left.whole, c: 'salt' }], delay: 0.4 }) });
  const win = place(ui, 176, SLAB_H);
  return overWorld(ui, win, [slab({ x: 0, y: 0, w: 176, h: SLAB_H, ramp: 'stone', title: v.title, titleRoom: left ? 176 - rightX(left.short, 124) - 8 + 4 : 0, kids: main })], {
    outside: () => { v.outside(); b.after(); },
  });
}
