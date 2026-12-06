// The chest (section 6): twenty-seven slots of timber over the pack, and the buttons that move whole kinds at once.
// `chestScreen` is a pure screen of a `ChestView`; the mock fills the view from sample stores, the game from its open
// chest (src/ui/play/containers.ts).
import type { Node, Tip, Ui } from '../node';
import { measure } from '../font/measure';
import { button } from '../parts/button';
import { slab } from '../parts/slab';
import { Bench, type PackWords, overWorld, packRows, place, small, stackGrid } from './play/common';
import { MOCK_PACK_WORDS } from './play/mock-common';
import { Hand, store } from './play/hand';
import type { NamedScreen } from './index';

export interface ChestWords extends PackWords {
  sortChest: string;
  takeAll: string; takeAllTip: string;
  stash: string; stashTip: string;
}

export interface ChestView {
  b: Bench;
  /** "Chest", or what the chest is called where it stands. */
  title: string;
  words: ChestWords;
  sortChest(): void;
  takeAll(): void;
  stash(): void;
  sortPack(): void;
  outside(): void;
}

/**
 * The side panel: two small buttons 46 by 14 on rows 4 apart, 4 in from its edges, so each says what it does in words.
 * Its top is the slab's top: hung 17 down it was fastened to nothing.
 */
const PANEL_W = 54, PANEL_H = 4 + 14 + 4 + 14 + 4;

/** The chest's slots: store `box`, as the host's open box holds them (docs/ui/WIRING.md 1.6). */
export const CHEST_STORE = 'box';

export function chestScreen(v: ChestView, ui: Ui): Node {
  const b = v.b, w = v.words;
  const sortW = measure(w.sortChest) + 10;
  const win = place(ui, 176 + PANEL_W - 1, 172);
  const kids: Node[] = [
    small('btn:sort-chest', 168 - sortW, 3, sortW, w.sortChest, () => { b.ui.cue('press'); v.sortChest(); b.after(); }, 'timber'),
    stackGrid(b, { store: CHEST_STORE, x: 8, y: 18, cols: 9, rows: 3, ramp: 'timber' }),
    ...packRows(b, 'timber', 76, 88, w, () => { b.ui.cue('press'); v.sortPack(); b.after(); }),
  ];
  // Take all and Stash stand on a small panel fastened to the slab's right side, beside the chest's own slots. Bare
  // arrows on them did not say which way each one moved things.
  const says = (name: string, line: string) => (): Tip => ({ lines: [{ text: name, c: 'salt' }, { text: line, c: 'root.4' }], delay: 0.4 });
  const panel = slab({
    x: 175, y: 0, w: PANEL_W, h: PANEL_H, ramp: 'timber',
    kids: [
      button({ id: 'btn:take-all', x: 4, y: 4, w: 46, h: 14, ramp: 'timber', label: w.takeAll, tip: says(w.takeAll, w.takeAllTip), onPress: () => { v.takeAll(); b.after(); } }),
      button({ id: 'btn:stash', x: 4, y: 22, w: 46, h: 14, ramp: 'timber', label: w.stash, tip: says(w.stash, w.stashTip), onPress: () => { v.stash(); b.after(); } }),
    ],
  });
  // Where the two tops meet, each slab's left-out corner would leave a notch in one straight outline.
  const join: Node = { x: 175, y: 0, w: 1, h: 1, paint: (s) => s.fill(0, 0, 1, 1, 'root.0') };
  return overWorld(ui, win, [slab({ x: 0, y: 0, w: 176, h: 172, ramp: 'timber', title: v.title, titleRoom: sortW + 4, kids }), panel, join], {
    outside: () => { v.outside(); b.after(); },
  });
}

// ---- the mock

function sample(): Hand {
  return new Hand({
    box: store(27, {
      0: { key: 'cobble', n: 99 }, 1: { key: 'cobble', n: 99 }, 2: { key: 'cobble', n: 41 }, 3: { key: 'oak_log', n: 32 },
      4: { key: 'oak_planks', n: 87 }, 6: { key: 'iron_ore', n: 23 }, 7: { key: 'coal', n: 58 }, 17: { key: 'bog_pearl', n: 999 },
      9: { key: 'sand', n: 64 }, 10: { key: 'glass', n: 12 }, 12: { key: 'hide', n: 9 }, 13: { key: 'feather', n: 17 },
      14: { key: 'bone', n: 6 }, 15: { key: 'gel', n: 14 }, 18: { key: 'verdant_idol', n: 1 }, 19: { key: 'heartroot', n: 1 },
      20: { key: 'hide_0', n: 1 }, 21: { key: 'hide_2', n: 1 }, 24: { key: 'mushroom_red', n: 5 }, 25: { key: 'mushroom_brown', n: 7 },
      26: { key: 'gloomcap_violet', n: 3 },
    }),
    pack: store(27, {
      0: { key: 'cobble', n: 34 }, 1: { key: 'dirt', n: 61 }, 2: { key: 'iron_ore', n: 7 }, 3: { key: 'coal', n: 12 },
      5: { key: 'stick', n: 19 }, 6: { key: 'fiber', n: 22 }, 9: { key: 'raw_meat', n: 4 }, 10: { key: 'apple', n: 6 },
      13: { key: 'flint', n: 3 }, 14: { key: 'feather', n: 2 }, 18: { key: 'stone_sword', n: 1 }, 20: { key: 'oak_log', n: 9 },
      26: { key: 'iron_bar', n: 3 },
    }),
    bar: store(9, {
      0: { key: 'iron_pickaxe', n: 1 }, 1: { key: 'iron_sword', n: 1, mod: 'keen' }, 2: { key: 'wood_bow', n: 1 }, 3: { key: 'arrow', n: 37 },
      4: { key: 'torch', n: 23 }, 5: { key: 'cooked_meat', n: 11 }, 6: { key: 'salve', n: 4 }, 8: { key: 'oak_planks', n: 40 },
    }),
  }, {
    route: (p) => (p.store === CHEST_STORE ? ['pack', 'bar'] : [CHEST_STORE]),
  });
}

let hand: Hand | null = null;
let bench: Bench | null = null;

/** Moves every stack of the chest into the pack, then the hotbar. */
function takeAll(h: Hand): void {
  h.stores.box.forEach((s, i) => { if (s) { s.n = h.into(s, ['pack', 'bar']); if (!s.n) h.stores.box[i] = null; } });
}

/** Moves out of the pack every kind the chest already holds. */
function stash(h: Hand): void {
  const kinds = new Set(h.stores.box.filter((s) => s).map((s) => s!.key));
  h.stores.pack.forEach((s, i) => { if (s && kinds.has(s.key)) { s.n = h.into(s, [CHEST_STORE]); if (!s.n) h.stores.pack[i] = null; } });
}

const MOCK_WORDS: ChestWords = {
  ...MOCK_PACK_WORDS, sortChest: 'Sort chest',
  takeAll: 'Take all', takeAllTip: 'Into the pack, then the hotbar',
  stash: 'Stash', stashTip: 'Every kind the chest already holds',
};

function build(ui: Ui, title: string): Node {
  hand ??= sample();
  if (!bench || bench.ui !== ui) bench = new Bench(hand, ui);
  const h = hand;
  return chestScreen({
    b: bench, title, words: MOCK_WORDS,
    sortChest: () => h.sort(CHEST_STORE), takeAll: () => takeAll(h), stash: () => stash(h), sortPack: () => h.sort('pack'),
    outside: () => h.dropHeld(),
  }, ui);
}

export const SCREENS: NamedScreen[] = [
  { name: 'chest', title: 'Chest', world: true, build: (ui) => build(ui, 'Chest') },
];
