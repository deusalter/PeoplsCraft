// The mock of a fire's window (docs/ui/WIRING.md 3.4), drawn by play/fireview.ts from sample data: fuel traded for
// tokens, a night inside the light, and two of the fire's people who walk with the player by day.
import type { Node, Ui } from '../node';
import { Bench } from './play/common';
import { type FireView, fireScreen } from './play/fireview';
import { MOCK_PACK_WORDS } from './play/mock-common';
import { Hand, store } from './play/hand';
import type { ShopRow } from './play/shopview';
import type { NamedScreen } from './index';

let hand: Hand | null = null;
let bench: Bench | null = null;

const say = (a: string, b: string, c?: string): ShopRow['tip'] => () => ({ lines: [{ text: a, c: 'salt' }, { text: b, c: 'root.4' }, ...(c ? [{ text: c, c: 'blood.lt' as const }] : [])], delay: 0.2 });

function build(ui: Ui, night: boolean): Node {
  hand ??= new Hand({
    pack: store(27, { 0: { key: 'coal', n: 40 }, 1: { key: 'oak_log', n: 12 }, 2: { key: 'ash_token', n: 3 }, 9: { key: 'iron_ore', n: 6 } }),
    bar: store(9, { 0: { key: 'iron_pickaxe', n: 1 }, 1: { key: 'iron_sword', n: 1 }, 4: { key: 'torch', n: 12 } }),
  });
  if (!bench || bench.ui !== ui) bench = new Bench(hand, ui);
  const v: FireView = {
    b: bench, title: 'Fire of the Ashen', titleTip: () => ({ lines: [{ text: 'Fire of the Ashen', c: 'salt' }, { text: 'Sit, if you have brought something to burn.', c: 'root.4' }], delay: 0.4 }),
    tokens: '3 ash tokens', words: MOCK_PACK_WORDS,
    rows: [
      { id: 'row:fire.fuel', icon: 'coal', name: 'Fuel for tokens', colour: 'salt', right: { text: '16 {right} 1', c: 'salt' }, tip: say('Fuel for tokens', 'You carry 52 that burns', '16 for each token'), press: () => true },
      { id: 'row:fire.night', icon: 'ash_token', name: 'A night inside the light', colour: 'salt', right: { text: '1', c: 'salt' }, off: !night, tip: say('A night inside the light', 'One token', night ? undefined : 'By night, for one token'), press: () => night },
      { id: 'row:fire.walk', icon: 'mark:crew', name: 'Walk with me', colour: 'salt', off: night, tip: say('Walk with me', 'Two of them walk with you by day', night ? 'By day only' : undefined), press: () => !night },
    ],
    empty: 'Nothing to trade with them yet', legend: '{lmb} trade',
    sortPack: () => hand!.sort('pack'), outside: () => hand!.dropHeld(),
  };
  return fireScreen(v, ui);
}

export const SCREENS: NamedScreen[] = [
  { name: 'fire', title: 'Fire of the Ashen', world: true, build: (ui) => build(ui, false) },
  { name: 'fire-night', title: 'Fire of the Ashen, by night', world: true, build: (ui) => build(ui, true) },
];
