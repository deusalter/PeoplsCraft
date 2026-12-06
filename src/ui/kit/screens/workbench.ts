// The mocks of the Workbench, the Anvil and the Line Frame (section 6), drawn by play/stationview.ts from sample stores.
// Timber for the Workbench and the Line Frame, stone for the Anvil; the Line Frame's arrow fills in arm blue, because
// the work there is line and crystal.
import type { Node, Ui } from '../node';
import type { Colour, Ramp } from '../palette';
import { PATTERNS } from '../sample/play-patterns';
import { type Stack, stackTip, thing } from '../sample/play-items';
import { Bench } from './play/common';
import { MOCK_PACK_WORDS } from './play/mock-common';
import { Hand, store } from './play/hand';
import { type Grid, type PanelState, type Station, STATION_ICON, STATION_NAME, gridMatch, layOut, mockSource, takeResult } from './play/making-mock';
import { stationScreen } from './play/stationview';
import type { NamedScreen } from './index';

interface Kind {
  name: string;
  station: Station;
  ramp: Ramp;
  arrow: Colour;
  /** The stations whose patterns its panel may read, itself first. */
  stations: Station[];
  pack: Record<number, Stack>;
  bar: Record<number, Stack>;
  /** The pattern laid on the grid when the screen opens. */
  laid: string;
}

const KINDS: Record<string, Kind> = {
  workbench: {
    name: 'Workbench', station: 'workbench', ramp: 'timber', arrow: 'ember', stations: ['workbench', 'hand', 'anvil'],
    pack: {
      0: { key: 'oak_planks', n: 52 }, 1: { key: 'cobble', n: 99 }, 2: { key: 'cobble', n: 12 }, 3: { key: 'stick', n: 14 },
      4: { key: 'fiber', n: 9 }, 5: { key: 'hide', n: 6 }, 6: { key: 'flint', n: 4 }, 7: { key: 'feather', n: 11 },
      9: { key: 'iron_bar', n: 5 }, 10: { key: 'coal', n: 31 }, 11: { key: 'mushroom_red', n: 3 }, 12: { key: 'mushroom_brown', n: 2 },
      13: { key: 'mana_crystal', n: 1 }, 18: { key: 'oak_log', n: 17 }, 19: { key: 'stone', n: 24 }, 20: { key: 'berries', n: 8 },
    },
    bar: { 0: { key: 'stone_pickaxe', n: 1 }, 1: { key: 'stone_sword', n: 1 }, 2: { key: 'iron_axe', n: 1 }, 4: { key: 'torch', n: 30 }, 5: { key: 'apple', n: 4 }, 8: { key: 'oak_planks', n: 64 } },
    laid: 'chest',
  },
  anvil: {
    name: 'Anvil', station: 'anvil', ramp: 'stone', arrow: 'ember', stations: ['anvil', 'workbench', 'runeloom'],
    pack: {
      0: { key: 'iron_bar', n: 26 }, 1: { key: 'gold_bar', n: 4 }, 2: { key: 'lumenite', n: 3 }, 3: { key: 'stick', n: 22 },
      4: { key: 'feather', n: 8 }, 5: { key: 'hide', n: 2 }, 6: { key: 'gel', n: 5 }, 9: { key: 'coal', n: 44 },
      10: { key: 'glass', n: 2 }, 11: { key: 'salve', n: 3 }, 12: { key: 'bone', n: 4 }, 13: { key: 'shade_essence', n: 1 },
      18: { key: 'iron_ore', n: 9 }, 19: { key: 'cobble', n: 63 },
    },
    bar: { 0: { key: 'stone_pickaxe', n: 1 }, 1: { key: 'iron_sword', n: 1 }, 2: { key: 'wood_bow', n: 1 }, 3: { key: 'arrow', n: 40 }, 4: { key: 'torch', n: 12 }, 5: { key: 'cooked_meat', n: 7 } },
    laid: 'iron_pickaxe',
  },
  lineframe: {
    name: 'Line Frame', station: 'runeloom', ramp: 'timber', arrow: 'arm', stations: ['runeloom', 'workbench', 'anvil'],
    pack: {
      0: { key: 'iron_bar', n: 6 }, 1: { key: 'gold_bar', n: 2 }, 2: { key: 'stick', n: 9 }, 3: { key: 'glass', n: 3 },
      4: { key: 'feather', n: 5 }, 5: { key: 'weave', n: 2 }, 6: { key: 'shade_essence', n: 6 }, 9: { key: 'stone', n: 20 },
      10: { key: 'lumenite', n: 1 },
    },
    bar: { 0: { key: 'iron_pickaxe', n: 1 }, 1: { key: 'iron_sword', n: 1 }, 4: { key: 'torch', n: 16 }, 5: { key: 'stew', n: 2 } },
    laid: 'iron_staff',
  },
};

interface State { hand: Hand; grid: Grid; panel: PanelState; bench: Bench | null; side: number }
const states = new Map<string, State>();

function open(id: string, k: Kind): State {
  let st = states.get(id);
  if (st) return st;
  const hand = new Hand({ pack: store(27, k.pack), bar: store(9, k.bar), grid: store(9) }, {
    route: (p) => (p.store === 'pack' ? ['bar'] : p.store === 'bar' ? ['pack'] : ['pack', 'bar']),
    closed: ['grid'],
  });
  const grid: Grid = { store: 'grid', w: 3, ghost: Array(9).fill(null), among: PATTERNS.filter((p) => p.station === k.station || p.station === 'hand') };
  const first = PATTERNS.find((p) => p.out === k.laid);
  if (first) layOut(hand, grid, first);
  st = { hand, grid, panel: { search: '', canMake: false, tab: 0 }, bench: null, side: 0 };
  states.set(id, st);
  return st;
}

function build(ui: Ui, id: string): Node {
  const k = KINDS[id];
  const st = open(id, k);
  if (!st.bench || st.bench.ui !== ui) st.bench = new Bench(st.hand, ui);
  const b = st.bench, g = st.grid, h = st.hand;
  const matched = gridMatch(h, g);
  const laid = h.stores.grid.some((s) => s);
  // What a laid pattern lacks, else that nothing joins, while pieces lie on the grid and make nothing.
  const gaps = g.ghost.filter((x, i): x is string => !!x && !h.stores.grid[i]);
  const kinds = new Set(gaps);
  const why = !gaps.length ? '{cross} Nothing joins'
    : kinds.size > 1 ? `{cross} ${gaps.length} pieces short`
    : `{cross} ${gaps.length > 1 ? `${gaps.length} ` : ''}${thing(gaps[0]).name} short`;
  const out: Stack | null = matched ? { key: matched.out, n: matched.n } : null;
  const name = STATION_NAME[k.station];
  return stationScreen({
    b, id, title: name, icon: STATION_ICON[k.station], ramp: k.ramp, arrow: k.arrow,
    words: { ...MOCK_PACK_WORDS, patterns: 'Patterns', patternsTitle: `${name}: patterns` },
    grid: {
      store: 'grid', ghost: g.ghost.map((x, i) => (h.stores.grid[i] ? null : x)), result: out, matched: !!matched,
      resultTip: () => (out ? stackTip(out, '{lmb} take   Shift {lmb} take all') : null),
      take: (shift) => takeResult(h, g, shift),
    },
    why: !matched && laid ? why : null, joining: null,
    making: { src: mockSource(b, k.stations, g), st: st.panel },
    side: st.side, onSide: (i) => { st.side = i; },
    sortPack: () => h.sort('pack'), outside: () => h.dropHeld(),
  }, ui);
}

export const SCREENS: NamedScreen[] = [
  { name: 'workbench', title: 'Workbench', world: true, build: (ui) => build(ui, 'workbench') },
  { name: 'anvil', title: 'Anvil', world: true, build: (ui) => build(ui, 'anvil') },
  { name: 'lineframe', title: 'Line Frame', world: true, build: (ui) => build(ui, 'lineframe') },
];
