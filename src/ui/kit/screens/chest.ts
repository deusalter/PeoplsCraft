// The mock of the chest (section 6), drawn by play/chestview.ts from sample stores.
import type { Node, Ui } from '../node';
import { Bench } from './play/common';
import { CHEST_STORE, type ChestWords, chestScreen } from './play/chestview';
import { MOCK_PACK_WORDS } from './play/mock-common';
import { Hand, store } from './play/hand';
import type { NamedScreen } from './index';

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
  ...MOCK_PACK_WORDS, sortChest: 'Sort chest', openToo: (name) => `${name} has this chest open too`,
  takeAll: 'Take all', takeAllTip: 'Into the pack, then the hotbar',
  stash: 'Stash', stashTip: 'Every kind the chest already holds',
};

function build(ui: Ui, title: string): Node {
  hand ??= sample();
  if (!bench || bench.ui !== ui) bench = new Bench(hand, ui);
  const h = hand;
  return chestScreen({
    b: bench, title, words: MOCK_WORDS, others: [{ seat: 2, name: 'Wren' }],
    sortChest: () => h.sort(CHEST_STORE), takeAll: () => takeAll(h), stash: () => stash(h), sortPack: () => h.sort('pack'),
    outside: () => h.dropHeld(),
  }, ui);
}

export const SCREENS: NamedScreen[] = [
  { name: 'chest', title: 'Chest', world: true, build: (ui) => build(ui, 'Chest') },
];
