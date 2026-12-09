// The mock of the Joining Bench (section 6), drawn by play/stationview.ts from sample stores: two worked pieces laid
// against the remains built into the bench, joined along cut lines into one piece.
import type { Node, Ui } from '../node';
import { PATTERNS } from '../sample/play-patterns';
import { type Stack, stackTip, thing } from '../sample/play-items';
import { Bench } from './play/common';
import { MOCK_PACK_WORDS } from './play/mock-common';
import { Hand, type Place, store } from './play/hand';
import { type Grid, type PanelState, gridMatch, mockSource, takeResult } from './play/making-mock';
import { type JoiningParts, joinLine, stationScreen } from './play/stationview';
import type { NamedScreen } from './index';

interface State { hand: Hand; grid: Grid; panel: PanelState; bench: Bench | null; side: number }
let state: State | null = null;

function open(): State {
  if (state) return state;
  const hand = new Hand({
    piece: [{ key: 'strider_boots', n: 1 }, { key: 'spring_anklet', n: 1 }, null, null],
    pack: store(27, {
      0: { key: 'cloud_bottle', n: 1 }, 1: { key: 'feather_charm', n: 1 }, 2: { key: 'warriors_band', n: 1 }, 3: { key: 'marksman_lens', n: 1 },
      4: { key: 'heart_locket', n: 1 }, 5: { key: 'mana_charm', n: 1 }, 6: { key: 'iron_bracer', n: 1 }, 9: { key: 'flint', n: 7 },
      10: { key: 'iron_bar', n: 12 }, 11: { key: 'oak_planks', n: 30 }, 18: { key: 'strider_boots', n: 1 }, 19: { key: 'gold_bar', n: 3 },
    }),
    bar: store(9, { 0: { key: 'iron_pickaxe', n: 1 }, 1: { key: 'lumenite_sword', n: 1 }, 2: { key: 'iron_bow', n: 1 }, 3: { key: 'arrow', n: 52 }, 5: { key: 'cooked_meat', n: 9 } }),
  }, { closed: ['piece'] });
  hand.rules.takes = (p: Place, s: Stack) => p.store !== 'piece' || thing(s.key).wear === 'trinket' || thing(s.key).kind === 'material';
  hand.rules.route = (p) => {
    if (p.store === 'piece') return ['pack', 'bar'];
    const s = hand.get(p);
    if (s && thing(s.key).wear === 'trinket') return ['piece'];
    return [p.store === 'pack' ? 'bar' : 'pack'];
  };
  const grid: Grid = { store: 'piece', w: 2, ghost: Array(4).fill(null), among: PATTERNS.filter((p) => p.station === 'tinker') };
  state = { hand, grid, panel: { search: '', canMake: false, tab: 0 }, bench: null, side: 0 };
  return state;
}

/** The cut line, as the gallery of parts draws it. */
export const cutLine = joinLine;

function build(ui: Ui): Node {
  const st = open();
  if (!st.bench || st.bench.ui !== ui) st.bench = new Bench(st.hand, ui);
  const b = st.bench, g = st.grid, h = st.hand;
  const made = gridMatch(h, g);
  const laid = h.stores.piece.slice(0, 2).filter((x) => x).length;
  // What the bench says under the chain, in words and not as a key to the cut lines: what the pieces make, in ink;
  // what is missing, as a refusal in blood after a cross; or, with nothing laid, what to do, in faded ink.
  const said: JoiningParts['said'] = made ? { text: `Ready to join: ${thing(made.out).name}`, c: 'ink' }
    : laid === 2 ? { text: '{cross} These two do not join', c: 'blood.dk' }
    : laid === 1 ? { text: '{cross} A second piece short', c: 'blood.dk' }
    : { text: 'Lay two pieces against the remains', c: 'ink.faded' };
  const out: Stack | null = made ? { key: made.out, n: made.n } : null;
  return stationScreen({
    b, id: 'joining', title: 'Joining Bench', icon: 'tinker_bench', ramp: 'timber', arrow: 'ember',
    words: { ...MOCK_PACK_WORDS, patterns: 'Patterns', patternsTitle: 'Joining Bench: patterns' },
    grid: {
      store: 'piece', ghost: g.ghost, result: out, matched: !!made,
      resultTip: () => (out ? stackTip(out, '{lmb} take   Shift {lmb} take all') : null),
      take: (shift) => takeResult(h, g, shift),
    },
    why: null, joining: { remains: 'heartroot', said },
    making: { src: mockSource(b, ['tinker', 'workbench', 'anvil'], g), st: st.panel },
    side: st.side, onSide: (i) => { st.side = i; },
    sortPack: () => h.sort('pack'), outside: () => h.dropHeld(),
  }, ui);
}

export const SCREENS: NamedScreen[] = [{ name: 'joining', title: 'Joining Bench', world: true, build }];
