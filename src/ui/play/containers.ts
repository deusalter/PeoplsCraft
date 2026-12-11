// The chest, the furnaces, the stations, the Joining Bench and the Sealed Bench (lane A, docs/ui/WIRING.md 2.1), each a
// kit screen fed from the client's open box and pack, every press sent as the op the web window sent.
import { tx } from '../../core/text';
import { BLOCKS } from '../../data/blocks';
import { item, matches } from '../../data/items';
import type { NpcDef } from '../../data/npcs';
import { RECIPES, SMELTS, STATION_NAMES } from '../../data/recipes';
import { tagName } from '../../data/sources';
import type { ForgeData } from '../../net/invsync';
import type { Slot } from '../../sim/inventory';
import { clock } from '../kit/font/measure';
import type { Node, Ui } from '../kit/node';
import { type Colour, GRADES, type Ramp } from '../kit/palette';
import type { RowSpec } from '../kit/parts/well';
import { heldStack } from '../kit/root';
import { type ChestView, chestScreen } from '../kit/screens/play/chestview';
import { FURNACE_STONES, type FurnaceView, HEARTHS, furnaceScreen } from '../kit/screens/play/furnaceview';
import { type BenchTemperWeapon, type BenchTemperWords, type BenchView, benchScreen } from '../kit/screens/play/benchview';
import { Bench } from '../kit/screens/play/common';
import { type JoiningParts, type StationView, stationScreen } from '../kit/screens/play/stationview';
import { type BenchBox, reworkModel } from '../models/rework';
import { temperCompareModel } from '../models/gearCompare';
import { temperModel } from '../models/temper';
import { BENCH_REMAINS } from '../../data/rework';
import type { PlayGame } from './game';
import { GameHand } from './hand';
import { gridView, makingSource, makingState } from './making';
import { itemTip } from './stack';
import { TONE } from './tones';
import { type PlayWindow, sendClosed } from './host';
import type { BlockEnt } from '../../sim/voxels';

/** The words of the pack block under every container. */
export const packWords = (): { pack: string; sortPack: string } => ({ pack: tx('ui.core:pack'), sortPack: tx('ui.benches:sort_pack') });

/** A slot array's signature: what its slots hold, for a window's rev. */
export const slotsSig = (s: readonly Slot[]): string => s.map((q) => (q ? `${q.k}:${q.n}:${q.m ?? ''}:${q.t ?? 0}` : '')).join(',');

/** What every container window shares: its hand on the real stores, the bench of its slots, the held stack drawn on the
 *  pointer, and `close` sent on closing (what is held and what lies on a grid go back to the pack, by the host). */
export function containerWindow(g: PlayGame, name: string, hand: GameHand, sig: () => string, view: (b: Bench, ui: Ui) => Node, local: { n: number } = { n: 0 }): PlayWindow {
  let bench: Bench | null = null;
  return {
    name,
    build: (ui) => {
      if (!bench || bench.ui !== ui) bench = new Bench(hand, ui);
      const c = g.inv.cursor;
      ui.held = c ? heldStack(c.k, c.n) : null;
      return view(bench, ui);
    },
    rev: () => `${g.inv.rev}|${sig()}|${local.n}`,
    closed: sendClosed((op) => g.invc.send(op)),
    outside: () => hand.dropHeld(),
  };
}

/** Who else stands at the chest at `at` with it before their eyes: a friend within reach whose look meets the box. The
 *  host knows who has it open but does not say (needs-sim.md, chest openers); one who stands at it looking into it is
 *  as good as opening it, and nothing else warns that the stacks may move between one look and the next. */
function chestOthers(g: PlayGame, at: [number, number, number] | undefined): { seat: number; name: string }[] {
  if (!at) return [];
  const out: { seat: number; name: string }[] = [];
  const cx = at[0] + 0.5, cy = at[1] + 0.5, cz = at[2] + 0.5;
  for (const pv of g.ents.players) {
    if (!pv.active || pv.deadT >= 0) continue;
    const m = g.social.member(pv.slot);
    const ex = pv.x, ey = pv.y + pv.h * 0.9, ez = pv.z, dx = cx - ex, dy = cy - ey, dz = cz - ez, d = Math.hypot(dx, dy, dz);
    if (!m || d > OTHER_REACH || d < 0.01) continue;
    const c = Math.cos(pv.pitch), lx = -Math.sin(pv.yaw) * c, ly = Math.sin(pv.pitch), lz = -Math.cos(pv.yaw) * c;
    // the box seen within its own half width of the line of sight, and never less than a few degrees
    if ((lx * dx + ly * dy + lz * dz) / d < Math.cos(Math.max(0.12, Math.atan(0.75 / d)))) continue;
    out.push({ seat: (pv.slot % 8) + 1, name: m.name });
  }
  return out.sort((a, b) => a.seat - b.seat);
}
/** How near a friend stands to a chest to be counted at it: a player's reach. */
const OTHER_REACH = 6;

export function chestWindow(g: PlayGame, chest: Slot[], at?: [number, number, number]): PlayWindow {
  const hand = new GameHand(g, { box: { slots: chest, places: { box: { at: 0, kind: 'chest' } } } });
  const words = { ...packWords(), sortChest: tx('ui.benches:sort_chest'), takeAll: tx('win:take_all'), takeAllTip: tx('win:chest.take_tip'), stash: tx('win:stash'), stashTip: tx('win:chest.stack_tip'),
    openToo: (name: string) => tx('ui.benches:open_too', { name }) };
  // A refusal of Take all or Stash is written on their panel: a toast had no room clear of the window and waited
  // until the window closed. It stands until the next press or until the chest or the pack changes.
  let said: { text: string; at: string } | null = null;
  const stores = (): string => `${slotsSig(chest)}|${slotsSig(g.inv.slots)}`;
  const say = (msg: string | null): void => { said = msg ? { text: msg, at: stores() } : null; };
  const refused = (): string | null => (said && said.at === stores() ? said.text : null);
  return containerWindow(g, 'chest', hand, () => `${slotsSig(chest)}|${chestOthers(g, at).map((o) => o.seat).join(',')}|${refused() ?? ''}`, (b, ui) => {
    const v: ChestView = {
      b, title: tx('win:chest'), words, others: chestOthers(g, at), refused: refused(),
      sortChest: () => hand.sort(1), takeAll: () => hand.button({ o: 'takeAll' }, undefined, say), stash: () => hand.button({ o: 'stash' }, tx('ui.benches:stash_none'), say),
      sortPack: () => hand.sort(0), outside: () => hand.dropHeld(),
    };
    return chestScreen(v, ui);
  });
}

const FURNACE_IDS = ['furnace-stone', 'furnace-maruhar', 'furnace-guhamat', 'furnace-ratan', 'furnace-kuranga'];

/** The remains built into a furnace of `level`: the middle of the pattern its block is made by; none for plain stone. */
function bedRemains(level: number): string | null {
  const key = BLOCKS.find((b) => b.use === 'forge' + level)?.key, r = key ? RECIPES.find((q) => q.out === key && q.shape) : undefined;
  const mid = r?.shape?.[1]?.[1];
  return level > 1 && mid && r?.key?.[mid] ? r.key[mid] : null;
}

const wantName = (want: string): string => (want[0] === '#' ? tagName(want.slice(1)) : item(want).name);

export function furnaceWindow(g: PlayGame, forge: BlockEnt): PlayWindow {
  const d = forge.data as ForgeData;
  const level = d.level, remains = bedRemains(level);
  const hand = new GameHand(g, { box: { slots: d.s, places: { ore: { at: 0, kind: 'fin' }, fuel: { at: 1, kind: 'ffuel' }, out: { at: 2, kind: 'fout' } } }, forgeLevel: level });
  const id = FURNACE_IDS[level - 1] ?? FURNACE_IDS[0];
  const words = { ...packWords(), works: tx('ui.benches:works') };
  // what moves on the slab is drawn a unit at a time: the arrow 22 wide, the flame 15 tall, the bed in sixteenths
  const sig = (): string => `${slotsSig(d.s)}|${Math.floor((d.need ? d.prog / d.need : 0) * 22)}|${Math.ceil((d.burnMax ? d.burn / d.burnMax : 0) * 16)}|${Math.ceil(d.burn)}`;
  return containerWindow(g, 'furnace', hand, sig, (b, ui) => {
    const inv = g.inv, ore = d.s[0];
    const works = SMELTS.filter((q) => q.forge === level).concat(SMELTS.filter((q) => q.forge < level));
    const work = ore ? works.find((q) => matches(q.in, ore.k)) : undefined;
    const carried = [ore, ...inv.slots].filter((x): x is NonNullable<Slot> => !!x);
    const has = (want: string): boolean => carried.some((x) => matches(want, x.k));
    const ctx = { inv, stats: g.stats, flags: g.flags, kind: 'none' as const, i: 0 };
    const rows: RowSpec[] = works.map((q) => {
      const own = level > 1 && q.forge === level, can = has(q.in), secs = Math.round(q.time / (1 + (level - q.forge) * 0.6));
      return {
        id: [id, 'work', q.out, q.in].join('.'), icon: q.out, name: item(q.out).name, colour: GRADES[item(q.out).rarity].dark, disabled: !can,
        // the bed mark is a flame: in root.4 at 1x it was a grey mound; greyed with the row when the ore is not carried
        ...(own ? { num: '{bed}', numColour: can ? 'ember.lt' as const : 'root.4' as const } : {}),
        tip: () => {
          const t = itemTip({ k: q.out, n: 1 }, ctx);
          return { ...t, lines: [
            ...t.lines.slice(0, 2),
            { text: tx('ui.benches:from', { item: wantName(q.in) }), c: 'salt' },
            { text: tx('ui.benches:secs', { n: secs }), c: 'root.4' },
            ...(own && remains ? [{ text: tx('ui.benches:only_bed', { item: item(remains).name }), c: 'root.4' as const }] : []),
            ...(!can ? [{ text: '{cross} ' + tx('ui.benches:no_ore', { item: wantName(q.in) }), c: 'blood.lt' as const }] : []),
          ] };
        },
      };
    });
    const burning = d.burn > 0;
    const v: FurnaceView = {
      b, id, title: BLOCKS[g.world.getBlock(forge.x, forge.y, forge.z)]?.name || tx('win:forge'), words,
      stones: FURNACE_STONES[level] ?? FURNACE_STONES[1], hearth: HEARTHS[level] ?? HEARTHS[1], remains,
      worksCount: tx('ui.core:of', { n: rows.filter((r) => !r.disabled).length, of: rows.length }),
      remainsTip: () => (remains ? itemTip({ k: remains, n: 1 }, ctx, [{ text: tx('ui.benches:built_in'), c: 'root.4' }])
        : { lines: [{ text: tx('ui.benches:hollow'), c: 'salt' }, { text: tx('ui.benches:hollow_tip'), c: 'root.4' }], delay: 0.4 }),
      bedTip: (lit) => ({ lines: [{ text: lit ? tx('ui.benches:bed_lit', { n: lit }) : tx('ui.benches:bed_cold'), c: 'salt' }, { text: tx('ui.benches:bed_heats'), c: 'root.4' }], delay: 0.4 }),
      heat: burning && d.burnMax ? (8 * d.burn) / d.burnMax : 0,
      burn: d.burnMax ? Math.max(0, Math.min(1, d.burn / d.burnMax)) : 0,
      burnTip: () => ({ lines: burning ? [{ text: tx('ui.benches:fuel_for', { time: clock(d.burn) }), c: 'salt' }] : [{ text: tx('ui.benches:no_fire'), c: 'salt' }, { text: tx('ui.benches:fuel_below'), c: 'root.4' }], delay: 0.4 }),
      progress: d.need ? Math.max(0, Math.min(1, d.prog / d.need)) : 0,
      running: burning && !!work,
      unfed: work && !burning && !d.s[1] ? '{cross} ' + tx('ui.benches:needs_fuel') : null,
      works: rows, active: work ? works.indexOf(work) : -1,
      sortPack: () => hand.sort(0), outside: () => hand.dropHeld(),
    };
    return furnaceScreen(v, ui);
  });
}
const STATION_LOOK: Record<string, { id: string; ramp: Ramp; arrow: Colour }> = {
  workbench: { id: 'workbench', ramp: 'timber', arrow: 'ember' }, anvil: { id: 'anvil', ramp: 'stone', arrow: 'ember' },
  runeloom: { id: 'lineframe', ramp: 'timber', arrow: 'arm' }, tinker: { id: 'joining', ramp: 'timber', arrow: 'ember' },
};

/** The remains built into a station: the one kind its block's pattern takes a single piece of (the Joining Bench's
 *  Vanahar Remains). */
function stationRemains(station: string): string {
  const key = BLOCKS.find((b) => b.use === station)?.key, r = key ? RECIPES.find((q) => q.out === key && q.shape) : undefined;
  const chars = (r?.shape ?? []).join('');
  const once = Object.keys(r?.key ?? {}).find((c) => chars.split(c).length === 2);
  return (once && r?.key?.[once]) || 'heartroot';
}

/** What a laid pattern still lacks, else that nothing joins: the refusal under a station's arrow. */
function shortOf(ghost: (string | null)[]): string {
  const gaps = ghost.filter((x): x is string => !!x), kinds = new Set(gaps);
  const why = !gaps.length ? tx('ui.benches:nothing_joins')
    : kinds.size > 1 ? tx('ui.benches:pieces_short', { n: gaps.length })
    : gaps.length > 1 ? tx('ui.benches:n_short', { n: gaps.length, item: item(gaps[0]).name })
    : tx('ui.benches:one_short', { item: item(gaps[0]).name });
  return '{cross} ' + why;
}

export function stationWindow(g: PlayGame, station: string): PlayWindow {
  const hand = new GameHand(g);
  const ms = makingState();
  const look = STATION_LOOK[station] ?? STATION_LOOK.workbench;
  const joining = station === 'tinker', remains = joining ? stationRemains(station) : '';
  const local = { n: 0 };
  let side = 0;
  const name = STATION_NAMES[station] ?? station;
  const words = { ...packWords(), patterns: tx('ui.core:patterns'), patternsTitle: tx('ui.benches:station_patterns', { station: name }) };
  return containerWindow(g, 'station:' + station, hand, () => `${g.flags.size}`, (b, ui) => {
    const grid = gridView(g, hand, station, 3, ms);
    const cells = g.inv.craft.slice(0, 9), laid = cells.filter((x) => x).length;
    let parts: JoiningParts | null = null;
    if (joining) {
      const said: JoiningParts['said'] = grid.result ? { text: tx('ui.benches:ready_to_join', { item: item(grid.result.key).name }), c: 'ink' }
        : laid >= 2 ? { text: '{cross} ' + tx('ui.benches:no_join'), c: 'blood.dk' }
        : laid === 1 ? { text: '{cross} ' + tx('ui.benches:second_short'), c: 'blood.dk' }
        : { text: tx('ui.benches:lay_two'), c: 'ink.faded' };
      parts = { remains, said };
    }
    const v: StationView = {
      b, id: look.id, title: name, icon: BLOCKS.find((q) => q.use === station)?.key ?? station, ramp: look.ramp, arrow: look.arrow, words,
      grid, why: !joining && !grid.matched && laid ? shortOf(grid.ghost) : null, joining: parts,
      making: { src: makingSource(g, station, 3, ms), st: ms.panel },
      side, onSide: (i) => { side = i; local.n++; },
      sortPack: () => hand.sort(0), outside: () => hand.dropHeld(),
    };
    return stationScreen(v, ui);
  }, local);
}
export function joiningWindow(g: PlayGame): PlayWindow { return stationWindow(g, 'tinker'); }
export function benchWindow(g: PlayGame, bx: BenchBox): PlayWindow {
  const hand = new GameHand(g, { box: { slots: bx.s, places: { piece: { at: 0, kind: 'bench' }, bars: { at: 1, kind: 'bench' }, fuel: { at: 2, kind: 'bench' }, quench: { at: 3, kind: 'bench' } } } });
  // the remains the block is built round (src/data/rework.ts): by the tier alone, a Sealed Bench of tier 7 found no
  // "bench7" and drew the Heartroot's figure in its locked slot
  const key = BLOCKS[g.world.getBlock(bx.x, bx.y, bx.z)]?.key ?? '';
  const remains = BENCH_REMAINS[key] ?? stationRemains('bench' + bx.tier);
  const words = { ...packWords(), work: tx('rework.ui:work') };
  const temperWords: BenchTemperWords = {
    tabRework: tx('ui.benches:tab_rework'),
    tabTemper: tx('ui.benches:tab_temper'),
    temper: tx('ui.benches:temper_btn'),
    empty: tx('ui.benches:temper_empty'),
    hint: tx('ui.benches:temper_hint'),
    max: tx('ui.benches:temper_max'),
    dmg: tx('ui.benches:temper_dmg'),
    crit: tx('ui.benches:temper_crit'),
    res: tx('ui.benches:temper_res'),
    capUnlocked: (capName) => tx('ui.benches:temper_cap', { name: capName }),
    capNext: (capName) => tx('ui.benches:temper_cap_next', { name: capName }),
    need: (have, need) => tx('ui.benches:temper_need', { have, need }),
    short: (n) => tx('ui.benches:temper_short', { n }),
    ready: tx('ui.benches:temper_ready'),
  };
  const waiting = (): boolean => g.invc.sync.waiting('work');
  let since = 0, was = false;
  // the piece as the last working left it, until it is taken off the bench
  let came: { key: string; n: number; mod?: string } | null = null;
  const local = { n: 0 };
  let mode: 'rework' | 'temper' = 'rework';
  let selectedSlot: number | undefined;
  return containerWindow(g, 'bench', hand, () => `${slotsSig(bx.s)}|${slotsSig(g.inv.slots)}|${bx.u}|${bx.tier}|${waiting()}`, (b, ui) => {
    const working = waiting(), p0 = bx.s[0];
    if (working && !was) since = ui.t;
    if (!working && was && p0) came = { key: p0.k, n: 1, mod: p0.m };
    was = working;
    if (came && (!p0 || p0.k !== came.key)) came = null;
    else if (came && p0) came = { key: p0.k, n: 1, mod: p0.m };
    const name = BLOCKS[g.world.getBlock(bx.x, bx.y, bx.z)]?.name ?? '';
    const m = reworkModel(bx, g.inv, name, working);
    const ctx = { inv: g.inv, stats: g.stats, flags: g.flags, kind: 'none' as const, i: 0 };
    const piece = m.piece;
    const tm = temperModel(g.inv, selectedSlot);
    const weapons: BenchTemperWeapon[] = tm.weapons.map((wpn) => {
      const stack = g.inv.slots[wpn.slot];
      const cmp = stack ? temperCompareModel(stack, true) : null;
      return {
        slot: wpn.slot,
        key: wpn.key,
        icon: wpn.key,
        name: wpn.name,
        level: wpn.level,
        tierLabel: wpn.tierLabel,
        nextLevel: wpn.nextLevel,
        nextTierLabel: wpn.nextTierLabel,
        isMax: wpn.isMax,
        canTemper: wpn.canTemper,
        curDamagePct: wpn.curDamagePct,
        nextDamagePct: wpn.nextDamagePct,
        curCritPct: wpn.curCritPct,
        nextCritPct: wpn.nextCritPct,
        curResPct: wpn.curResPct,
        nextResPct: wpn.nextResPct,
        costs: wpn.costs.map((c) => ({
          itemKey: c.itemKey,
          icon: c.itemKey,
          itemName: c.itemName,
          need: c.need,
          have: c.have,
          ok: c.ok,
        })),
        capstoneName: wpn.capstone.name,
        capstoneSummary: wpn.capstone.summary,
        capstoneUnlocked: wpn.capstoneUnlocked,
        compareVerdict: cmp?.verdictLabel,
        compareTone: cmp?.verdictTone,
        deltaChips: cmp ? cmp.deltas.map((r) => ({ label: r.label, formatted: r.formatted, sign: r.sign })) : undefined,
        tip: () => {
          const st = g.inv.slots[wpn.slot];
          return st ? itemTip(st, { ...ctx, kind: 'inv', i: wpn.slot }) : null;
        },
      };
    });
    const v: BenchView = {
      b, title: name || tx('rework.ui:title'), left: { short: tx('ui.benches:left', { n: m.left }), whole: tx('rework.ui:left', { n: m.left }) }, words,
      remains, remainsTip: () => itemTip({ k: remains, n: 1 }, ctx, [{ text: tx('ui.benches:built_in'), c: 'root.4' }]),
      fuel: m.fuel ? 1 : 0,
      fuelTip: () => ({ lines: [{ text: tx('win:slot.fuel'), c: 'salt' }, { text: m.fuel ? item(m.fuel.k).name : tx('rework.ui:no_fuel'), c: 'root.4' }], delay: 0.4 }),
      quenchTip: () => ({ lines: [{ text: tx('rework.ui:slot_quench'), c: 'salt' }, { text: tx('rework.ui:quench_none'), c: 'root.4' }], delay: 0.4 }),
      working, since, can: m.can,
      preview: m.can && piece ? { key: piece.k, n: 1 } : null,
      came,
      previewTip: () => {
        if (!m.can || !piece) return null;
        const t = itemTip(piece, ctx);
        return { ...t, lines: [
          t.lines[0],
          { text: tx('rework.ui:odds', { hazard: Math.round(m.odds.hazard * 100), plain: Math.round(m.odds.plain * 100) }), c: 'root.4' },
          ...(m.odds.likely.length ? [{ text: tx('rework.ui:likely', { list: m.odds.likely.join(', ') }), c: 'root.4' as const }] : []),
        ] };
      },
      // with nothing on the bench, what to lay on it; what a working costs and what the quench does once there is a piece
      costs: !piece ? tx('rework.ui:not_piece') : m.barKey && m.needBars ? tx('rework.ui:costs', { n: m.needBars, bar: item(m.barKey).name, fuel: item('coal').name }) : null,
      quench: piece ? tx('rework.ui:quench_' + m.quenchKind) : null,
      why: m.why,
      work: () => {
        if (!m.can) return;
        const r = g.invc.send({ o: 'work' });
        if (r.msg) g.toast(r.msg, TONE.refused);
        g.audio.play(r.ok ? 'click' : 'error', r.ok ? 0.5 : 0.4);
      },
      outside: () => hand.dropHeld(),
      mode,
      onMode: (next) => { if (mode !== next) { mode = next; local.n++; } },
      temper: {
        words: temperWords,
        weapons,
        selectedSlot: tm.selectedSlot,
        onSelect: (slot) => { selectedSlot = slot; local.n++; },
        onTemper: (slot) => {
          g.session.send({ t: 'temper', slot });
          g.audio.play('craft', 0.85, 1.15);
          local.n++;
        },
      },
    };
    return benchScreen(v, ui);
  }, local);
}
export type { NpcDef };
