// The chest (section 6) as a pure screen of a view: twenty-seven slots of timber over the pack, and the buttons that
// move whole kinds at once. The mock (screens/chest.ts) fills the view from sample stores, the game from its open chest
// (src/ui/play/containers.ts).
import type { Node, Tip, Ui } from '../../node';
import { HEADS, HEAD_SIZE } from '../../art/heads';
import { measure } from '../../font/measure';
import { wrap } from '../../font/wrap';
import { button } from '../../parts/button';
import { slab } from '../../parts/slab';
import { type Bench, type PackWords, overWorld, packRows, place, small, stackGrid } from './common';

export interface ChestWords extends PackWords {
  sortChest: string;
  /** The tooltip of another opener's head: "{name} has this chest open too". */
  openToo(name: string): string;
  takeAll: string; takeAllTip: string;
  stash: string; stashTip: string;
}

export interface ChestView {
  b: Bench;
  /** "Chest", or what the chest is called where it stands. */
  title: string;
  /** The others who have this chest open now, by seat (1 to 8); none drawn when empty. */
  others?: { seat: number; name: string }[];
  words: ChestWords;
  /** Why the last press of Take all or Stash did nothing, written under them; none when it went through. */
  refused?: string | null;
  sortChest(): void;
  takeAll(): void;
  stash(): void;
  sortPack(): void;
  outside(): void;
}

/**
 * The side panel: two small buttons on rows 4 apart, as wide as the longer label and 6 to either side of it, standing
 * the slab's own 6 in from the panel's edges, so each says what it does in words. Its top is the slab's top: hung 17
 * down it was fastened to nothing. Buttons 4 in stood on the frame's bevel, and 46 wide "Take all" filled its stone.
 */
const PANEL_M = 6, PANEL_H = PANEL_M + 14 + 4 + 14 + PANEL_M;

/** The chest's slots: store `box`, as the host's open box holds them (docs/ui/WIRING.md 1.6). */
export const CHEST_STORE = 'box';

export function chestScreen(v: ChestView, ui: Ui): Node {
  const b = v.b, w = v.words;
  const sortW = measure(w.sortChest) + 10;
  const bw = Math.max(measure(w.takeAll), measure(w.stash)) + 12, PANEL_W = PANEL_M + bw + PANEL_M;
  const win = place(ui, 176 + PANEL_W - 1, 176);
  const kids: Node[] = [
    // The header row: the button at 4, its label on the title's line at 6, and 4 clear under it to the slots at 22.
    // At 3 over slots at 18 its top met the slab's light edge and its foot the first row of slots.
    small('btn:sort-chest', 168 - sortW, 4, sortW, w.sortChest, () => { b.ui.cue('press'); v.sortChest(); b.after(); }, 'timber'),
    stackGrid(b, { store: CHEST_STORE, x: 8, y: 22, cols: 9, rows: 3, ramp: 'timber' }),
    ...packRows(b, 'timber', 80, 92, w, () => { b.ui.cue('press'); v.sortPack(); b.after(); }),
  ];
  // Another who has the chest open stands as their head in their seat's colour after the title, 4 clear, on the title's
  // row: what they take is gone from these slots between one look and the next, and nothing else says why.
  // With bodies alike in the world a face alone did not say who: one other's name stands after their head, 2 clear,
  // in faded ink where the row has room; with two or more the heads stand alone and each names itself in its tooltip.
  let hx = 8 + measure(v.title) + 4;
  const others = v.others ?? [], room = 168 - sortW - 4;
  for (const o of others) {
    if (hx + HEAD_SIZE > room) break;
    const head = HEADS[o.seat - 1];
    const named = others.length === 1 && hx + HEAD_SIZE + 2 + measure(o.name) <= room;
    const nw = named ? 2 + measure(o.name) : 0;
    if (head) kids.push({
      id: `chest.other.${o.seat}`, x: hx, y: 5, w: HEAD_SIZE + nw, h: HEAD_SIZE, takes: true, read: named ? { text: o.name } : undefined,
      paint: (s) => { s.map(head, 0, 0); if (named) s.text(o.name, HEAD_SIZE + 2, 1, 'ink.faded'); },
      tip: () => ({ lines: [{ text: w.openToo(o.name), c: 'salt' }], delay: 0.4 }),
    });
    hx += HEAD_SIZE + 2;
  }
  // Take all and Stash stand on a small panel fastened to the slab's right side, beside the chest's own slots. Bare
  // arrows on them did not say which way each one moved things.
  const says = (name: string, line: string) => (): Tip => ({ lines: [{ text: name, c: 'salt' }, { text: line, c: 'root.4' }], delay: 0.4 });
  // A refusal stands under the buttons it answers, wrapped to their width, the panel growing down to hold it: as a
  // toast it found no room clear of the window and was read only after the window closed.
  const said = v.refused ? wrap('{cross} ' + v.refused, bw) : [];
  const saidH = said.length ? 4 + said.length * 10 : 0;
  const panel = slab({
    x: 175, y: 0, w: PANEL_W, h: PANEL_H + saidH, ramp: 'timber',
    kids: [
      ...said.map((l, i): Node => ({ id: i === 0 ? 'chest.refused' : undefined, x: PANEL_M, y: PANEL_M + 36 + i * 10, w: bw, h: 10, read: { text: l.text }, paint: (s) => { s.text(l.text, 0, 0, 'blood.dk'); } })),
      button({ id: 'btn:take-all', x: PANEL_M, y: PANEL_M, w: bw, h: 14, ramp: 'timber', label: w.takeAll, tip: says(w.takeAll, w.takeAllTip), onPress: () => { v.takeAll(); b.after(); } }),
      button({ id: 'btn:stash', x: PANEL_M, y: PANEL_M + 18, w: bw, h: 14, ramp: 'timber', label: w.stash, tip: says(w.stash, w.stashTip), onPress: () => { v.stash(); b.after(); } }),
    ],
  });
  // Where the two tops meet, each slab's left-out corner would leave a notch in one straight outline.
  const join: Node = { x: 175, y: 0, w: 1, h: 1, paint: (s) => s.fill(0, 0, 1, 1, 'root.0') };
  return overWorld(ui, win, [slab({ x: 0, y: 0, w: 176, h: 176, ramp: 'timber', title: v.title, titleRoom: sortW + 4, kids }), panel, join], {
    outside: () => { v.outside(); b.after(); },
  });
}
