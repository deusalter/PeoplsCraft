// The pack (section 6): the body panel fastened to the left, the main slab with what is worn, the two by two grid and
// the pack, and the recipe panel of what two hands can make fastened to the right. Under 400 units of width the
// panels leave the sides and the main slab carries three side tabs: Pack, Body, Making.
import { clock, count } from '../font/measure';
import type { Node, Ui } from '../node';
import { PATTERNS } from '../sample/play-patterns';
import { type Stack, stackTip, thing } from '../sample/play-items';
import { Bench } from './play/common';
import { BARE, type Part, type Tones } from './play/figure';
import { Hand, type Place, store } from './play/hand';
import { type Grid, type PanelState, gridMatch, mockSource, takeResult } from './play/making-mock';
import { type PackLoadoutView, type PackView, WEAR_SLOTS, packScreen } from './play/packview';
import { seat } from '../sample/crew';
import { BODY_STATES } from '../sample/states';
import { type NamedScreen, SCREEN_FILES } from './index';


interface PackState {
  kind: 'mid' | 'empty' | 'full';
  hand: Hand;
  grid: Grid;
  panel: PanelState;
  bench: Bench | null;
  name: string;
  level: number;
  practice: [number, number];
  attrs: number[];
  points: number;
  lees: number;
  bodyTab: number;
  narrowTab: number;
  /** The attribute whose "+" is under the pointer: its next value and what it changes below are shown before it is spent. */
  preview: number | null;
}

const ATTRS = ['Strength', 'Agility', 'Vitality', 'Arm'];
/** What a point in each attribute raises, as its tooltip says; "Arm" is the game's word and is read off this line. */
const ATTR_RAISES = [
  ['+2% melee harm per point', '+1% mining speed per point'],
  ['+1.5% ranged harm per point', '+0.5% critical chance per point'],
  ['+6 life per point', '+0.25 defence per point'],
  ['+2% crystal-work and totem harm', '+6 arm per point'],
];

function takesFor(p: Place, s: Stack): boolean {
  const t = thing(s.key);
  if (p.store === 'wear') return t.wear === WEAR_SLOTS[p.i];
  if (p.store === 'trinket') return t.wear === 'trinket';
  return true;
}

function routeFor(h: Hand, p: Place): string[] {
  if (p.store === 'wear' || p.store === 'trinket' || p.store === 'grid') return ['pack', 'bar'];
  const s = h.get(p);
  const w = s ? thing(s.key).wear : undefined;
  const first = w === 'trinket' ? ['trinket'] : w ? ['wear'] : [];
  return [...first, p.store === 'pack' ? 'bar' : 'pack'];
}

function sample(kind: 'mid' | 'empty' | 'full'): PackState {
  const full: Record<number, Stack> = {};
  const fill = ['cobble', 'dirt', 'oak_log', 'oak_planks', 'stick', 'coal', 'iron_ore', 'iron_bar', 'gold_ore', 'sand', 'glass', 'clay',
    'bricks', 'fiber', 'feather', 'hide', 'bone', 'flint', 'gel', 'shade_essence', 'chitin', 'mushroom_red', 'mushroom_brown', 'glowshroom',
    'apple', 'raw_meat', 'raw_fish'];
  fill.forEach((k, i) => { full[i] = { key: k, n: Math.min(thing(k).stack, [99, 64, 32, 87, 45, 99, 23, 17, 9, 64, 12, 40][i % 12]) }; });
  const mid: Record<number, Stack> = {
    0: { key: 'cobble', n: 99 }, 1: { key: 'cobble', n: 37 }, 2: { key: 'dirt', n: 18 }, 3: { key: 'iron_ore', n: 6 }, 4: { key: 'coal', n: 23 },
    6: { key: 'oak_log', n: 3 }, 7: { key: 'mushroom_red', n: 1 }, 9: { key: 'gel', n: 4 }, 10: { key: 'feather', n: 7 },
    11: { key: 'strider_boots', n: 1 }, 12: { key: 'iron_melee_2', n: 1, mod: 'warding' }, 14: { key: 'shade_essence', n: 2 },
    18: { key: 'lumenite_sword', n: 1, mod: 'savage' }, 19: { key: 'stone_pickaxe', n: 1 }, 22: { key: 'berries', n: 5 }, 23: { key: 'fiber', n: 11 },
    26: { key: 'warden_bell', n: 1 },
  };
  const hand = new Hand({
    pack: store(27, kind === 'mid' ? mid : kind === 'full' ? full : {}),
    bar: store(9, kind === 'empty' ? {} : {
      0: { key: 'iron_pickaxe', n: 1 }, 1: { key: 'iron_sword', n: 1, mod: 'keen' }, 2: { key: 'iron_bow', n: 1 }, 3: { key: 'arrow', n: 64 },
      4: { key: 'torch', n: 41 }, 5: { key: 'cooked_meat', n: 12 }, 6: { key: 'salve', n: 5 }, 7: { key: 'recall_stone', n: 1 }, 8: { key: 'oak_planks', n: 48 },
    }),
    wear: kind === 'empty' ? store(3) : store(3, { 0: { key: 'iron_melee_0', n: 1 }, 1: { key: 'iron_melee_1', n: 1 } }),
    trinket: kind === 'empty' ? store(5) : store(5, { 0: { key: 'heart_locket', n: 1 }, 1: { key: 'warriors_band', n: 1 } }),
    grid: store(4),
    trash: store(1),
  }, { closed: ['grid'] });
  hand.rules.takes = takesFor;
  hand.rules.route = (p) => routeFor(hand, p);
  const grid: Grid = { store: 'grid', w: 2, ghost: Array(4).fill(null), among: PATTERNS.filter((p) => p.station === 'hand') };
  if (kind === 'mid') { hand.stores.grid[0] = { key: 'oak_log', n: 1 }; }
  return {
    kind,
    hand, grid, bench: null,
    panel: { search: '', canMake: false, tab: 0 },
    name: seat(1).name,
    level: kind === 'empty' ? 1 : 14,
    practice: kind === 'empty' ? [0, 40] : [320, 900],
    attrs: kind === 'empty' ? [0, 0, 0, 0] : [6, 3, 5, 2],
    points: kind === 'empty' ? 0 : 3,
    lees: kind === 'empty' ? 0 : 1240,
    bodyTab: 0, narrowTab: 0, preview: null,
  };
}

const states = new Map<string, PackState>();

function materialTones(s: Stack | null): Tones {
  if (!s) return BARE;
  if (s.key.startsWith('hide')) return ['timber.lt', 'timber.face', 'timber.sh'];
  if (s.key.startsWith('lumenite')) return ['cyan.lt', 'cyan.lt', 'cyan.dk'];
  return ['stone.lt', 'stone.face', 'stone.sh'];
}

/** The seven totals of the body panel, from what is worn and carried in the trinket slots. */
function totals(st: PackState, attrs = st.attrs): [string, string][] {
  const worn = [...st.hand.stores.wear, ...st.hand.stores.trinket].filter((s): s is Stack => !!s);
  const def = worn.reduce((a, s) => a + (thing(s.key).def ?? 0) + (s.mod === 'warding' ? 2 : 0), 0) + (worn.some((s) => s.key === 'iron_bracer') ? 3 : 0);
  const melee = worn.some((s) => s.key === 'warriors_band') ? 8 : 0;
  const ironSet = st.hand.stores.wear.every((s) => s?.key.startsWith('iron_melee'));
  return [
    ['Defence', String(def + (ironSet ? 4 : 0))],
    ['Melee', `+${melee + attrs[0] * 2 + (ironSet ? 8 : 0)}%`],
    ['Ranged', `+${attrs[1] * 2}%`],
    ['Crystal-work', `+${attrs[3] * 2}%`],
    ['Totem', '+0%'],
    ['Critical', `${4 + attrs[1]}%`],
    ['Speed', `+${attrs[1]}%`],
  ];
}

function goSkills(): void {
  const name = Object.keys(SCREEN_FILES).find((n) => n === 'tree' || n.startsWith('tree') || n.includes('skill'));
  if (name) location.search = `?screen=${name}`;
}

function sampleLoadout(kind: 'mid' | 'empty' | 'full'): PackLoadoutView {
  if (kind === 'empty') {
    return {
      set: { tag: 'Set', value: 'No set', accent: 'clay.dk', tone: 'ink.faded', tip: { lines: [{ text: 'No set', c: 'salt' }, { text: 'Wear 3 matching pieces for a set bonus', c: 'root.4' }], delay: 0.15, place: 'above' } },
      wing: { tag: 'Wing', value: 'None', accent: 'clay.dk', tone: 'ink.faded', tip: { lines: [{ text: 'No wings worn', c: 'salt' }, { text: 'Equip wings in a trinket slot to glide', c: 'root.4' }], delay: 0.15, place: 'above' } },
      echo: { tag: 'Echo', value: 'None', accent: 'clay.dk', tone: 'ink.faded', tip: { lines: [{ text: 'No echo carried', c: 'salt' }, { text: 'Carry an Echo in a trinket or bar slot', c: 'root.4' }], delay: 0.15, place: 'above' } },
      weapon: { tag: 'Art', value: 'No arm', accent: 'clay.dk', tone: 'ink.faded', tip: { lines: [{ text: 'No weapon held', c: 'salt' }, { text: 'Hold a weapon to see element and art', c: 'root.4' }], delay: 0.15, place: 'above' } },
    };
  }
  if (kind === 'full') {
    return {
      set: {
        tag: 'Set', value: 'Solar Crucible', accent: 'ember', tone: 'ember.dk',
        tip: { frame: 'ember.lt', lines: [{ text: 'Solar Crucible (3/3)', c: 'ember.lt' }, { text: 'Heavy hits or blows taken erupt a healing molten nova', c: 'salt' }], delay: 0.15, place: 'above' },
      },
      wing: {
        tag: 'Wing', value: 'T6 5.5s', accent: 'ember', tone: 'ember.dk',
        tip: { frame: 'ember.lt', lines: [{ text: 'Solar Cairn Wings (T6)', c: 'ember.lt' }, { text: 'Flight: 5.5s, air speed 1.65x', c: 'salt' }, { text: 'Hover: Sneak + Space', c: 'root.4' }], delay: 0.15, place: 'above' },
      },
      echo: {
        tag: 'Echo', value: 'T5 Moon', accent: 'rose.dk', tone: 'rose.dk',
        tip: { frame: 'rose.lt', lines: [{ text: 'Sundered-Moon Echo (T5)', c: 'rose.lt' }, { text: 'Pulse every 2.6s, range 24', c: 'root.4' }, { text: '78 damage, +4 resonance', c: 'salt' }], delay: 0.15, place: 'above' },
      },
      weapon: {
        tag: 'Art', value: 'Veil Sheath', accent: 'violet.dk', tone: 'violet.dk',
        tip: { frame: 'violet.lt', lines: [{ text: 'Veil Odachi', c: 'violet.lt' }, { text: 'Element: Rift', c: 'violet.lt' }, { text: 'Heavy art: Veil Sheath', c: 'salt', rule: true }, { text: '1.75x power, 5.5s, 16 arm', c: 'root.4' }], delay: 0.15, place: 'above' },
      },
    };
  }
  return {
    set: {
      tag: 'Set', value: 'Skydancer', accent: 'cyan.dk', tone: 'cyan.dk',
      tip: { frame: 'cyan.lt', lines: [{ text: 'Skydancer (3/3)', c: 'cyan.lt' }, { text: '+28% airborne power (+38% gliding), kills refill wings', c: 'salt' }], delay: 0.15, place: 'above' },
    },
    wing: {
      tag: 'Wing', value: 'T4 3.4s', accent: 'cyan.dk', tone: 'cyan.dk',
      tip: { frame: 'cyan.lt', lines: [{ text: 'Stormplume Wings (T4)', c: 'cyan.lt' }, { text: 'Flight: 3.4s, air speed 1.38x', c: 'salt' }, { text: 'Glide: hold Space', c: 'root.4' }], delay: 0.15, place: 'above' },
    },
    echo: {
      tag: 'Echo', value: 'T3 Owl', accent: 'arm', tone: 'arm.dk',
      tip: { frame: 'arm.lt', lines: [{ text: 'Tempest Owl Echo (T3)', c: 'arm.lt' }, { text: 'Pulse every 4s, range 18', c: 'root.4' }, { text: '34 damage, 2 chain jumps', c: 'salt' }], delay: 0.15, place: 'above' },
    },
    weapon: {
      tag: 'Art', value: 'Ember Draw', accent: 'ember', tone: 'ember.dk',
      tip: { frame: 'ember.lt', lines: [{ text: 'Ashen Katana', c: 'ember.lt' }, { text: 'Element: Ember', c: 'ember.lt' }, { text: 'Heavy art: Ember Draw', c: 'salt', rule: true }, { text: '1.5x power, 4.5s, 12 arm', c: 'root.4' }], delay: 0.15, place: 'above' },
    },
  };
}

/** The sample's pack as the screen's view. */
function view(st: PackState, b: Bench, ui: Ui): PackView {
  const h = st.hand;
  const next = st.preview !== null && st.points > 0 ? st.attrs.map((v, k) => (k === st.preview ? v + 1 : v)) : null;
  const rows = totals(st), after = next ? totals(st, next) : rows;
  const matched = gridMatch(h, st.grid);
  const pr = `${count(st.practice[0])} of ${count(st.practice[1])} to level ${st.level + 1}`;
  const wear = h.stores.wear;
  return {
    b, words: { pack: 'Pack', sort: 'Sort', body: 'Body', states: 'States', making: 'Making', skills: 'Skills', lees: 'Lees carried', guide: 'Guide', known: 'Known', trash: 'Trash', trashDoes: 'A thing put here is thrown away', trashKept: 'Gone when the next thing is put here' },
    name: st.name, nameTip: { lines: [{ text: st.name, c: 'salt' }, { text: `Level ${st.level}`, c: 'root.4' }], delay: 0.2 },
    level: `Level ${st.level}`,
    practice: { f: st.practice[0] / st.practice[1], figures: `${st.practice[0]}/${st.practice[1]}`, tip: { lines: [{ text: 'Practice', c: 'growth.lt' }, { text: pr, c: 'root.4' }], delay: 0.2 } },
    attrs: ATTRS.map((a, i) => ({
      name: a, value: String(st.attrs[i]), next: next ? String(next[i]) : null,
      tip: { lines: [{ text: a, c: 'salt' }, ...ATTR_RAISES[i].map((t) => ({ text: t, c: 'root.4' as const }))], delay: 0.2 },
      plus: st.points > 0 ? () => { st.attrs[i]++; st.points--; ui.cue('press'); ui.invalidate(); } : null,
    })),
    toSpend: st.points > 0 ? `${st.points} to spend` : null,
    preview: st.preview, setPreview: (i) => { st.preview = i; ui.invalidate(); },
    totals: rows.map(([k, v], i) => [k, v, after[i][1]]),
    totalTips: rows.map((_, i) => (i === 4 ? { lines: [{ text: 'Totem', c: 'salt' }, { text: 'Up to 1 small feeder at once', c: 'root.4' }], delay: 0.2 } : null)),
    setBonus: st.points > 0 ? null : '+1 defence, +4% speed', setTip: { lines: [{ text: 'Whole set worn', c: 'arm.lt' }, { text: '+1 defence, +4% speed', c: 'root.4' }], delay: 0.2 },
    openGuide: () => ui.cue('press'), openKnown: () => ui.cue('press'),
    worn: { head: materialTones(wear[0]), body: materialTones(wear[1]), legs: materialTones(wear[2]) }, seat: 1,
    lees: `{lees} ${count(st.lees)}`,
    tab: st.bodyTab, onTab: (i) => { if (i === 3) { goSkills(); return; } st.bodyTab = i; ui.cue('tab'); ui.invalidate(); },
    narrowTab: st.narrowTab, onNarrowTab: (i) => { st.narrowTab = i; ui.cue('tab'); ui.invalidate(); },
    statesTitle: 'States', noStates: 'Nothing holds the body', moreStates: (n: number) => `${n} more, all on the HUD`,
    states: BODY_STATES.map((s, i) => ({
      id: `states.row.${i}`, icon: s.icon, name: s.name, does: s.does, time: clock(s.seconds), good: s.good, low: s.seconds <= 10,
      tip: { lines: [{ text: s.name, c: s.good ? 'growth.lt' : 'blood.lt' }, { text: s.ends, c: 'root.4' }], delay: 0 },
    })),
    grid: {
      store: 'grid', ghost: st.grid.ghost, result: matched ? { key: matched.out, n: matched.n } : null, matched: !!matched,
      resultTip: () => (matched ? stackTip({ key: matched.out, n: matched.n }, '{lmb} take   Shift {lmb} take all') : null),
      take: (shift) => takeResult(h, st.grid, shift),
    },
    making: { src: mockSource(b, ['hand'], st.grid), st: st.panel },
    outside: () => { h.dropHeld(); b.after(); },
    sort: () => { h.sort('pack'); b.after(); },
    loadout: sampleLoadout(st.kind),
  };
}

function build(ui: Ui, id: string, kind: 'mid' | 'empty' | 'full', bodyTab = 0): Node {
  let st = states.get(id);
  if (!st) { st = sample(kind); st.bodyTab = bodyTab; states.set(id, st); }
  if (!st.bench || st.bench.ui !== ui) st.bench = new Bench(st.hand, ui);
  return packScreen(view(st, st.bench, ui), ui);
}

export const SCREENS: NamedScreen[] = [
  { name: 'pack', title: 'Pack', world: true, build: (ui) => build(ui, 'pack', 'mid') },
  { name: 'pack-empty', title: 'Pack, empty', world: true, build: (ui) => build(ui, 'pack-empty', 'empty') },
  { name: 'pack-full', title: 'Pack, full', world: true, build: (ui) => build(ui, 'pack-full', 'full') },
  { name: 'pack-states', title: 'Pack: states of the body', world: true, build: (ui) => build(ui, 'pack-states', 'mid', 1) },
  { name: 'pack-making', title: 'Pack: the patterns two hands can make, opened', world: true, build: (ui) => build(ui, 'pack-making', 'mid', 2) },
];
