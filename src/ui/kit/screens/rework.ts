// The mock of the reworking bench (section 6, to come), drawn by play/benchview.ts from sample stores: the Sealed Bench
// found in a dungeon, built round the remains of the hollow's strongest. With the piece, a bar of its metal and fuel
// in, "Work it" draws its modifier again. A named old thing answers with the refusal frame.
import type { Node, Tip, Ui } from '../node';
import { MODS, type Stack, stackGrade, stackName, stackTip, thing, gradeColour } from '../sample/play-items';
import { benchScreen } from './play/benchview';
import { Bench } from './play/common';
import { MOCK_PACK_WORDS } from './play/mock-common';
import { Hand, type Place, store } from './play/hand';
import type { NamedScreen } from './index';

const METAL: Record<string, string> = { iron: 'iron_bar', lumenite: 'lumenite', cinder: 'cinder_bar' };
const WEAPON_MODS = ['keen', 'savage', 'swift', 'heavy', 'dull', 'blessed'];
const ARMOUR_MODS = ['warding', 'brittle', 'radiant'];

function metalOf(key: string): string | null { return METAL[key.split('_')[0]] ?? null; }
function reworkable(s: Stack): boolean { const t = thing(s.key); return !!metalOf(s.key) && (t.kind === 'weapon' || t.kind === 'tool' || t.kind === 'armour') && !s.key.startsWith('find:'); }

interface State { hand: Hand; bench: Bench | null; working: number; roll: number }
let state: State | null = null;

function open(): State {
  if (state) return state;
  const hand = new Hand({
    piece: [{ key: 'iron_sword', n: 1, mod: 'dull' }], bars: [{ key: 'iron_bar', n: 3 }], fuel: [{ key: 'coal', n: 5 }], quench: [null],
    pack: store(27, {
      0: { key: 'find:stone_staff', n: 1 }, 1: { key: 'lumenite_sword', n: 1, mod: 'heavy' }, 2: { key: 'iron_melee_1', n: 1, mod: 'brittle' },
      3: { key: 'lumenite', n: 2 }, 4: { key: 'iron_bar', n: 8 }, 5: { key: 'coal', n: 22 }, 9: { key: 'cinder_bar', n: 1 },
      10: { key: 'iron_pickaxe', n: 1 }, 18: { key: 'oak_log', n: 11 },
    }),
    bar: store(9, { 0: { key: 'iron_pickaxe', n: 1 }, 1: { key: 'cinder_sword', n: 1, mod: 'keen' }, 3: { key: 'arrow', n: 18 }, 5: { key: 'stew', n: 2 } }),
  });
  hand.rules.takes = (p: Place, s: Stack) => {
    if (p.store === 'piece') return reworkable(s);
    if (p.store === 'bars') return Object.values(METAL).includes(s.key);
    if (p.store === 'fuel') return !!thing(s.key).fuel;
    return true;
  };
  hand.rules.route = (p) => {
    if (['piece', 'bars', 'fuel', 'quench'].includes(p.store)) return ['pack', 'bar'];
    const s = hand.get(p);
    if (s && reworkable(s)) return ['piece'];
    if (s && Object.values(METAL).includes(s.key)) return ['bars'];
    if (s && thing(s.key).fuel) return ['fuel'];
    return [p.store === 'pack' ? 'bar' : 'pack'];
  };
  state = { hand, bench: null, working: -1, roll: 0 };
  return state;
}

function ready(h: Hand): boolean {
  const p = h.stores.piece[0], b = h.stores.bars[0];
  return !!p && !!b && !!h.stores.fuel[0] && metalOf(p.key) === b.key;
}

/** A working: the piece stays where it lies and takes a new modifier; a bar and a fuel are spent. */
function work(st: State, ui: Ui): void {
  const h = st.hand;
  if (!ready(h) || st.working >= 0) return;
  st.working = ui.t;
  ui.cue('press');
  setTimeout(() => {
    const piece = h.stores.piece[0];
    if (piece) {
      const pool = thing(piece.key).kind === 'armour' ? ARMOUR_MODS : WEAPON_MODS;
      piece.mod = pool[(++st.roll * 7 + Math.floor(ui.t * 13)) % pool.length];
    }
    for (const k of ['bars', 'fuel']) { const s = h.stores[k][0]; if (s) { s.n -= 1; if (!s.n) h.stores[k][0] = null; } }
    st.working = -1;
    st.bench?.after();
  }, 1600);
  ui.invalidate();
}

const say = (a: string, b: string) => (): Tip => ({ lines: [{ text: a, c: 'salt' }, { text: b, c: 'root.4' }] });

function build(ui: Ui): Node {
  const st = open();
  if (!st.bench || st.bench.ui !== ui) st.bench = new Bench(st.hand, ui);
  const b = st.bench, h = st.hand;
  const piece = h.stores.piece[0], bar = h.stores.bars[0], fuel = h.stores.fuel[0];
  const can = ready(h);
  const metal = piece ? metalOf(piece.key) : null;
  return benchScreen({
    b, title: 'Sealed Bench', left: { short: '11 left', whole: '11 workings left' }, words: { ...MOCK_PACK_WORDS, work: 'Work it' },
    remains: 'queen_spore', remainsTip: () => stackTip({ key: 'queen_spore', n: 1 }, 'Built into the bench'),
    fuel: fuel ? 0.8 : 0, fuelTip: say('Fuel', 'Coal or ember dust, one to a working'),
    quenchTip: say('Quench', 'No quench: the hammer closes the edge'),
    working: st.working >= 0, since: st.working, can: can && st.working < 0,
    preview: can && piece ? piece : null,
    previewTip: () => (can && piece ? { lines: [
      { text: stackName(piece), c: gradeColour(stackGrade(piece)) },
      { text: piece.mod ? `Now ${MODS[piece.mod].name}: a new modifier is drawn` : 'A modifier is drawn', c: 'salt' },
      { text: 'Comes out worse 30%, plain 20%', c: 'root.4' },
      { text: 'Most likely: Keen, Lean, Heavy', c: 'root.4' },
    ] } : null),
    costs: piece && metal ? `Costs 1 ${thing(metal).name}, 1 ${fuel ? thing(fuel.key).name : 'Coal'}` : null,
    quench: piece ? 'No quench: the hammer closes the edge' : null,
    why: piece && bar && metal !== bar.key ? 'Not enough bars of its metal.' : null,
    work: () => work(st, ui), outside: () => h.dropHeld(),
  }, ui);
}

export const SCREENS: NamedScreen[] = [{ name: 'rework', title: 'Sealed Bench', world: true, build }];
