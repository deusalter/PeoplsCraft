// The mock of the reworking bench (section 6, to come), drawn by play/benchview.ts from sample stores: the Sealed Bench
// found in a dungeon, built round the remains of the hollow's strongest. With the piece, a bar of its metal and fuel
// in, "Work it" draws its modifier again. A named old thing answers with the refusal frame. Switching to the Temper
// tab opens interactive Weapon Tempering (+1..+5 Mastery) over the carried weapons.
import type { Node, Tip, Ui } from '../node';
import { MODS, type Stack, stackGrade, stackName, stackTip, thing, gradeColour } from '../sample/play-items';
import { type BenchTemperCost, type BenchTemperView, type BenchTemperWeapon, type BenchTemperWords, benchScreen } from './play/benchview';
import { Bench } from './play/common';
import { MOCK_PACK_WORDS } from './play/mock-common';
import { Hand, type Place, store } from './play/hand';
import type { NamedScreen } from './index';

const METAL: Record<string, string> = { iron: 'iron_bar', lumenite: 'lumenite', cinder: 'cinder_bar' };
const WEAPON_MODS = ['keen', 'savage', 'swift', 'heavy', 'dull', 'blessed'];
const ARMOUR_MODS = ['warding', 'brittle', 'radiant'];

function metalOf(key: string): string | null { return METAL[key.split('_')[0]] ?? null; }
function reworkable(s: Stack): boolean { const t = thing(s.key); return !!metalOf(s.key) && (t.kind === 'weapon' || t.kind === 'tool' || t.kind === 'armour') && !s.key.startsWith('find:'); }

interface MockTier {
  level: number;
  label: string;
  dmg: number;
  crit: number;
  res: number;
  costs: readonly (readonly [key: string, icon: string, name: string, need: number])[];
}

const MOCK_TIERS: readonly MockTier[] = [
  { level: 1, label: '+1 Honed', dmg: 8, crit: 2, res: 6, costs: [['iron_bar', 'ingot', 'Iron Bar', 4], ['mana_crystal', 'mana_crystal', 'Crystal', 2]] },
  { level: 2, label: '+2 Tempered', dmg: 16, crit: 4, res: 12, costs: [['cinder_bar', 'cinder_bar', 'Jalit Bar', 4], ['lumenite', 'crystal', 'Hīrak', 3], ['ember_dust', 'ember_dust', 'Ember Dust', 4]] },
  { level: 3, label: '+3 Resonant', dmg: 25, crit: 6, res: 19, costs: [['umbrite_bar', 'umbrite_bar', 'Antar Bar', 4], ['lumenite', 'crystal', 'Seam Essence', 3], ['mana_crystal', 'mana_crystal', 'Shard', 4]] },
  { level: 4, label: '+4 Ascended', dmg: 36, crit: 9, res: 27, costs: [['aether_bar', 'aether_bar', 'Ākās Bar', 4], ['prism_bar', 'prism_bar', 'Patik Bar', 4], ['mana_crystal', 'mana_crystal', 'Star Shard', 3]] },
  { level: 5, label: '+5 Star-Forged', dmg: 48, crit: 12, res: 35, costs: [['eclipse_bar', 'eclipse_bar', 'Gahan Bar', 5], ['mana_crystal', 'mana_crystal', 'Star Shard', 6], ['lumenite', 'crystal', 'Seam Essence', 6], ['aether_bar', 'aether_bar', 'Moon Sliver', 4]] },
];

interface MockWeapon {
  slot: number;
  key: string;
  name: string;
  icon: string;
  level: number;
  capstoneName: string;
  capstoneSummary: string;
}

const MOCK_TEMPER_WORDS: BenchTemperWords = {
  tabRework: 'Rework',
  tabTemper: 'Temper',
  temper: 'Temper',
  empty: 'No weapons to temper in pack',
  hint: 'Carry a weapon in your pack',
  max: 'Max mastery',
  dmg: 'Dmg',
  crit: 'Crit',
  res: 'Res',
  capUnlocked: (name) => `Capstone: ${name}`,
  capNext: (name) => `+5 ${name}`,
  need: (have, need) => `${have} of ${need} carried`,
  short: (n) => `Need ${n} more`,
  ready: 'Ready to temper',
};

interface State {
  hand: Hand;
  bench: Bench | null;
  working: number;
  roll: number;
  mode: 'rework' | 'temper';
  selectedSlot: number;
  weapons: MockWeapon[];
  mats: Record<string, number>;
}

function makeState(initialMode: 'rework' | 'temper'): State {
  const hand = new Hand({
    piece: [{ key: 'iron_sword', n: 1, mod: 'dull' }], bars: [{ key: 'iron_bar', n: 3 }], fuel: [{ key: 'coal', n: 5 }], quench: [null],
    pack: store(27, {
      0: { key: 'find:stone_staff', n: 1 }, 1: { key: 'lumenite_sword', n: 1, mod: 'heavy' }, 2: { key: 'iron_melee_1', n: 1, mod: 'brittle' },
      3: { key: 'lumenite', n: 6 }, 4: { key: 'iron_bar', n: 8 }, 5: { key: 'coal', n: 22 }, 9: { key: 'cinder_bar', n: 5 },
      10: { key: 'umbrite_bar', n: 6 }, 11: { key: 'mana_crystal', n: 7 }, 18: { key: 'oak_log', n: 11 },
    }),
    bar: store(9, { 0: { key: 'iron_pickaxe', n: 1 }, 1: { key: 'cinder_sword', n: 1, mod: 'keen' }, 2: { key: 'iron_bow', n: 1 }, 3: { key: 'arrow', n: 18 }, 5: { key: 'stew', n: 2 } }),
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
  return {
    hand,
    bench: null,
    working: -1,
    roll: 0,
    mode: initialMode,
    selectedSlot: 1,
    weapons: [
      {
        slot: 0, key: 'iron_sword', name: 'Iron Sword', icon: 'blade', level: 0,
        capstoneName: 'Sunder Edge',
        capstoneSummary: 'Critical and heavy melee strikes shred 25% armor and unleash a 35% crescent cleave shockwave.',
      },
      {
        slot: 1, key: 'cinder_sword', name: 'Keen Jalit Sword', icon: 'blade', level: 2,
        capstoneName: 'Sunder Edge',
        capstoneSummary: 'Critical and heavy melee strikes shred 25% armor and unleash a 35% crescent cleave shockwave.',
      },
      {
        slot: 10, key: 'lumenite_sword', name: 'Heavy Hīrak Sword', icon: 'blade', level: 4,
        capstoneName: 'Sunder Edge',
        capstoneSummary: 'Critical and heavy melee strikes shred 25% armor and unleash a 35% crescent cleave shockwave.',
      },
      {
        slot: 2, key: 'iron_bow', name: 'Iron Bow', icon: 'bow', level: 5,
        capstoneName: 'Pierce Cascade',
        capstoneSummary: 'Projectiles pierce +1 extra target and fracture on critical hits into 2 star-splinters for 30% damage.',
      },
    ],
    mats: {
      iron_bar: 8,
      mana_crystal: 7,
      cinder_bar: 5,
      lumenite: 6,
      ember_dust: 6,
      umbrite_bar: 6,
      aether_bar: 4,
      prism_bar: 2,
      eclipse_bar: 5,
    },
  };
}

let reworkState: State | null = null;
let temperState: State | null = null;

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

function buildTemperView(st: State, ui: Ui): BenchTemperView {
  const weapons: BenchTemperWeapon[] = st.weapons.map((w) => {
    const cur = w.level > 0 ? MOCK_TIERS[w.level - 1] : null;
    const next = w.level < 5 ? MOCK_TIERS[w.level] : null;
    const costs: BenchTemperCost[] = (next?.costs ?? []).map(([itemKey, icon, itemName, need]) => {
      const have = st.mats[itemKey] ?? 0;
      return { itemKey, icon, itemName, need, have, ok: have >= need };
    });
    const isMax = w.level >= 5;
    const canTemper = !isMax && costs.every((c) => c.ok);
    return {
      slot: w.slot,
      key: w.key,
      icon: w.icon,
      name: w.name,
      level: w.level,
      tierLabel: cur ? cur.label : '+0',
      nextLevel: next ? next.level : null,
      nextTierLabel: next ? next.label : '',
      isMax,
      canTemper,
      curDamagePct: cur?.dmg ?? 0,
      nextDamagePct: next?.dmg ?? cur?.dmg ?? 0,
      curCritPct: cur?.crit ?? 0,
      nextCritPct: next?.crit ?? cur?.crit ?? 0,
      curResPct: cur?.res ?? 0,
      nextResPct: next?.res ?? cur?.res ?? 0,
      costs,
      capstoneName: w.capstoneName,
      capstoneSummary: w.capstoneSummary,
      capstoneUnlocked: isMax,
    };
  });

  return {
    words: MOCK_TEMPER_WORDS,
    weapons,
    selectedSlot: st.selectedSlot,
    onSelect: (slot) => { st.selectedSlot = slot; ui.invalidate(); },
    onTemper: (slot) => {
      const target = st.weapons.find((w) => w.slot === slot);
      if (!target || target.level >= 5) return;
      const next = MOCK_TIERS[target.level];
      if (!next.costs.every(([k, , , need]) => (st.mats[k] ?? 0) >= need)) return;
      for (const [k, , , need] of next.costs) st.mats[k] = (st.mats[k] ?? 0) - need;
      target.level += 1;
      ui.cue('press');
      ui.invalidate();
    },
  };
}

const say = (a: string, b: string) => (): Tip => ({ lines: [{ text: a, c: 'salt' }, { text: b, c: 'root.4' }] });

function renderBench(st: State, ui: Ui): Node {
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
    mode: st.mode,
    onMode: (m) => { st.mode = m; ui.invalidate(); },
    temper: buildTemperView(st, ui),
  }, ui);
}

function build(ui: Ui): Node {
  if (!reworkState) reworkState = makeState('rework');
  return renderBench(reworkState, ui);
}

function buildTemper(ui: Ui): Node {
  if (!temperState) temperState = makeState('temper');
  return renderBench(temperState, ui);
}

export const SCREENS: NamedScreen[] = [
  { name: 'rework', title: 'Sealed Bench', world: true, build },
  { name: 'temper', title: 'Weapon Tempering', world: true, build: buildTemper },
];
