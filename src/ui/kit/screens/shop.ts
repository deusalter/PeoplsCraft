// The mock of the shop (section 6), drawn by play/shopview.ts from sample stores: what one householder sells under the
// Buy tab; under Sell, what was sold to them this visit, to buy back, with the pack to sell from. A row buys one lot, Shift and a press buys ten; Shift and a press on a pack
// slot sells the stack, and a thing worth keeping asks for the same press again within two and a half seconds.
import { count } from '../font/measure';
import type { Node, TipLine, Ui } from '../node';
import { GRADES } from '../palette';
import { type Stack, stackGrade, stackName, stackTip, thing } from '../sample/play-items';
import { Bench } from './play/common';
import { MOCK_PACK_WORDS } from './play/mock-common';
import { Hand, store } from './play/hand';
import { type ShopRow, shopScreen } from './play/shopview';
import type { NamedScreen } from './index';

/** `per` is how many come in one lot at `price`; left out, one. */
interface Good { key: string; price: number; mod?: string; per?: number }

interface Keeper {
  name: string;
  says: string;
  /** Mūda, when the Deserter deals; lees otherwise. */
  token: boolean;
  goods: Good[];
  lees: number;
  muda: number;
  sold: (Good & { n: number })[];
}

const KEEPERS: Record<string, Keeper> = {
  shop: {
    name: 'Kammār', says: 'Iron lifts with a stone pick, and Hīrak does not.',
    token: false, lees: 12, muda: 0,
    goods: [
      { key: 'iron_bar', price: 14 }, { key: 'coal', price: 4, per: 4 }, { key: 'barbed_arrow', price: 3, per: 8 }, { key: 'iron_bracer', price: 90 },
      { key: 'gold_bar', price: 40 }, { key: 'lantern', price: 12 }, { key: 'cinder_bar', price: 70 }, { key: 'umbrite_bar', price: 140 },
    ],
    sold: [{ key: 'stone_sword', price: 3, n: 1 }],
  },
  'shop-deserter': {
    name: 'Deserter', says: 'I marched with them. I will not again.',
    token: true, lees: 1240, muda: 38,
    goods: [
      { key: 'shadow_cloak', price: 30 }, { key: 'duelists_sigil', price: 45 }, { key: 'greater_salve', price: 3 },
      { key: 'heart_locket', price: 12 }, { key: 'gale_emblem', price: 50 },
    ],
    sold: [],
  },
};

interface State { k: Keeper; hand: Hand; bench: Bench | null; pending: { id: string; t: number } | null; tab: number }
const states = new Map<string, State>();

function open(id: string): State {
  let st = states.get(id);
  if (st) return st;
  const k = KEEPERS[id];
  const hand = new Hand({
    pack: store(27, {
      0: { key: 'iron_ore', n: 31 }, 1: { key: 'coal', n: 12 }, 2: { key: 'hide', n: 7 }, 3: { key: 'bone', n: 14 },
      4: { key: 'chitin', n: 5 }, 5: { key: 'cinder_sword', n: 1, mod: 'blessed' }, 9: { key: 'verdant_idol', n: 1 },
      10: { key: 'gel', n: 9 }, 11: { key: 'feather', n: 20 }, 18: { key: 'iron_melee_2', n: 1, mod: 'brittle' },
    }),
    bar: store(9, { 0: { key: 'iron_pickaxe', n: 1 }, 1: { key: 'iron_sword', n: 1 }, 2: { key: 'iron_bow', n: 1 }, 3: { key: 'arrow', n: 28 }, 6: { key: 'salve', n: 2 }, 7: { key: 'recall_stone', n: 1 } }),
  }, { route: (p) => [p.store === 'pack' ? 'bar' : 'pack'] });
  st = { k: { ...k, sold: k.sold.map((s) => ({ ...s })) }, hand, bench: null, pending: null, tab: 0 };
  states.set(id, st);
  return st;
}

/** What the householder gives for one: half the price they ask, or a little by grade for what they do not stock. */
function worth(k: Keeper, s: Stack): number {
  const g = k.goods.find((x) => x.key === s.key);
  if (g) return Math.max(1, Math.floor(g.price / 2));
  return [1, 3, 8, 20, 45, 90, 200][stackGrade(s)];
}

/** A thing of grade Island or higher, a bait or a Recall Stone asks for a second press before it is sold. */
function precious(s: Stack): boolean {
  const t = thing(s.key);
  return stackGrade(s) >= 4 || t.kind === 'bait' || s.key === 'recall_stone';
}

function purse(k: Keeper): number { return k.token ? k.muda : k.lees; }
function mark(k: Keeper): string { return k.token ? '{muda}' : '{lees}'; }
function priceText(k: Keeper, n: number): string { return `${count(n)} ${mark(k)}`; }

function buy(st: State, g: Good, n: number, fromSold: boolean): boolean {
  const k = st.k;
  let bought = 0;
  for (let i = 0; i < n; i++) {
    if (purse(k) < g.price) break;
    if (st.hand.into({ key: g.key, n: fromSold ? 1 : g.per ?? 1, mod: g.mod }, ['pack', 'bar'])) break;
    if (k.token) k.muda -= g.price; else k.lees -= g.price;
    bought++;
    if (fromSold) {
      const s = k.sold.find((x) => x.key === g.key && x.mod === g.mod);
      if (s && --s.n <= 0) k.sold.splice(k.sold.indexOf(s), 1);
      if (!s || s.n <= 0) break;
    }
  }
  return bought > 0;
}

function sell(st: State, store: string, i: number): void {
  const b = st.bench!, h = st.hand, k = st.k;
  const s = h.stores[store][i];
  if (!s) return;
  const id = `${store}.${i}`;
  if (precious(s) && !(st.pending && st.pending.id === id && b.ui.t - st.pending.t < 2.5)) {
    st.pending = { id, t: b.ui.t };
    b.refuse(id);
    return;
  }
  st.pending = null;
  const gain = worth(k, s) * s.n;
  k.lees += gain;
  const same = k.sold.find((x) => x.key === s.key && x.mod === s.mod);
  if (same) same.n += s.n; else k.sold.unshift({ key: s.key, mod: s.mod, n: s.n, price: worth(k, s) });
  h.stores[store][i] = null;
  b.ui.cue('put');
}

const TAB_NAMES = ['buy', 'buy back'];
/** Under the well: what a press does here, with the mouse marks the Patterns panel uses. */
const LEGEND = ['{lmb} buy one   Shift {lmb} buy ten', '{lmb} buy back'];

function rows(st: State): ShopRow[] {
  const k = st.k;
  const list = st.tab === 1 ? k.sold.map((g) => ({ id: `row:sold.${g.key}.${g.mod ?? ''}`, g, sold: true, n: g.n })) : k.goods.map((g) => ({ id: `row:goods.${g.key}`, g, sold: false, n: g.per ?? 1 }));
  return list.map(({ id, g, sold, n }) => {
    const can = purse(k) >= g.price, st0: Stack = { key: g.key, n: 1, mod: g.mod };
    return {
      id, icon: thing(g.key).icon, name: stackName(st0), colour: GRADES[stackGrade(st0)].dark,
      tail: n > 1 ? ` ×${n}` : undefined,
      price: { figure: count(g.price), mark: mark(k), can, back: sold },
      tip: () => {
        const extra: TipLine[] = [{ text: can ? `${priceText(k, g.price)} ${(g.per ?? 1) > 1 && !sold ? `for ${g.per}` : 'each'}` : `${priceText(k, g.price)}: you carry ${count(purse(k))}`, c: can ? 'growth.lt' : 'blood.lt' }];
        return stackTip(st0, sold ? '{lmb} buy one back   Shift {lmb} buy ten back' : '{lmb} buy one   Shift {lmb} buy ten', extra);
      },
      press: (shift) => buy(st, g, shift ? 10 : 1, sold),
    };
  });
}

function build(ui: Ui, id: string): Node {
  const st = open(id);
  if (!st.bench || st.bench.ui !== ui) st.bench = new Bench(st.hand, ui);
  const b = st.bench, k = st.k;
  // Only what this keeper takes is shown, so the purse and every price carry the same mark.
  return shopScreen({
    b, tab: st.tab, onTab: (i) => { st.tab = i; },
    tabs: [{ id: 'tab:buy', icon: 'mark:coin', name: 'Buy' }, { id: 'tab:sell', icon: 'mark:back', name: 'Buy back' }],
    title: `${k.name}, ${TAB_NAMES[st.tab]}`, titleTip: () => ({ lines: [{ text: k.name, c: 'salt' }, { text: k.says, c: 'root.4' }], delay: 0.4 }),
    purse: k.token ? `${count(k.muda)} {muda}` : `${count(k.lees)} {lees}`,
    purseTip: () => ({ lines: [{ text: k.token ? 'Mūda' : 'Lees', c: 'salt' }, { text: k.token ? 'The one coin the Deserter takes' : `The coin ${k.name} takes`, c: 'root.4' }], delay: 0.4 }),
    words: { ...MOCK_PACK_WORDS, give: 'Give' },
    rows: rows(st), empty: 'Nothing sold yet. Shift {lmb} a thing in the pack to sell it.', ask: null,
    legend: LEGEND[st.tab], said: null, saidBefore: k.says, packLegend: 'Shift {lmb} sells',
    sortPack: () => st.hand.sort('pack'), outside: () => st.hand.dropHeld(),
    packEach: (store, i) => {
      const s = st.hand.stores[store][i];
      const asking = !!st.pending && st.pending.id === `${store}.${i}` && ui.t - st.pending.t < 2.5;
      return {
        press: (e) => { if (e.shift && e.button === 0) { sell(st, store, i); return true; } return false; },
        extra: s ? [{ text: asking ? 'Again to sell' : `Sells for ${priceText({ ...k, token: false }, worth(k, s) * s.n)}`, c: asking ? 'blood.lt' : 'root.4' }] : [],
        hint: s ? '{lmb} take   Shift {lmb} sell' : undefined,
      };
    },
  }, ui);
}

export const SCREENS: NamedScreen[] = [
  { name: 'shop', title: 'Shop: Kammār', world: true, build: (ui) => build(ui, 'shop') },
  { name: 'shop-deserter', title: 'Shop: the Deserter', world: true, build: (ui) => build(ui, 'shop-deserter') },
];
