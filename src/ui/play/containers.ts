// uilint: pending benches
// The chest, the furnaces, the stations, the Joining Bench and the Sealed Bench (lane A, docs/ui/WIRING.md 2.1), each a
// kit screen fed from the client's open box and pack, every press sent as the op the web window sent.
import { tx } from '../../core/text';
import { BLOCKS } from '../../data/blocks';
import { item, matches } from '../../data/items';
import type { NpcDef } from '../../data/npcs';
import { RECIPES, SMELTS } from '../../data/recipes';
import { tagName } from '../../data/sources';
import type { ForgeData } from '../../net/invsync';
import type { Slot } from '../../sim/inventory';
import { clock } from '../kit/font/measure';
import type { Node, Ui } from '../kit/node';
import { GRADES } from '../kit/palette';
import type { RowSpec } from '../kit/parts/well';
import { heldStack } from '../kit/root';
import { type ChestView, chestScreen } from '../kit/screens/play/chestview';
import { FURNACE_STONES, type FurnaceView, furnaceScreen } from '../kit/screens/play/furnaceview';
import { Bench } from '../kit/screens/play/common';
import type { BenchBox } from '../models/rework';
import type { PlayGame } from './game';
import { GameHand } from './hand';
import { itemTip } from './stack';
import type { PlayWindow } from './host';
import '../web/containers';
import { type BlockEnt, webWindow } from './webwin';

/** The words of the pack block under every container. */
export const packWords = (): { pack: string; sortPack: string } => ({ pack: tx('ui.core:pack'), sortPack: tx('ui.benches:sort_pack') });

/** A slot array's signature: what its slots hold, for a window's rev. */
export const slotsSig = (s: readonly Slot[]): string => s.map((q) => (q ? `${q.k}:${q.n}:${q.m ?? ''}` : '')).join(',');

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
    closed: (why, next) => { if (why === 'esc' || why === 'key') g.invc.send({ o: 'close' }); else if (why === 'cover') g.invc.send({ o: 'tidy', cover: !!next?.page }); },
    outside: () => hand.dropHeld(),
  };
}

export function chestWindow(g: PlayGame, chest: Slot[]): PlayWindow {
  const hand = new GameHand(g, { box: { slots: chest, places: { box: { at: 0, kind: 'chest' } } } });
  const words = { ...packWords(), sortChest: tx('ui.benches:sort_chest'), takeAll: tx('win:take_all'), takeAllTip: tx('win:chest.take_tip'), stash: tx('win:stash'), stashTip: tx('win:chest.stack_tip') };
  return containerWindow(g, 'chest', hand, () => slotsSig(chest), (b, ui) => {
    const v: ChestView = {
      b, title: tx('win:chest'), words,
      sortChest: () => hand.sort(1), takeAll: () => hand.button({ o: 'takeAll' }), stash: () => hand.button({ o: 'stash' }),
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
        ...(own ? { num: '{bed}', numColour: 'root.4' as const } : {}),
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
      stones: FURNACE_STONES[level] ?? FURNACE_STONES[1], remains,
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
export function stationWindow(_g: PlayGame, station: string): PlayWindow { return webWindow('station:' + station, 'station', { station }); }
export function joiningWindow(g: PlayGame): PlayWindow { return stationWindow(g, 'joining'); }
export function benchWindow(_g: PlayGame, bench: BenchBox): PlayWindow { return webWindow('bench', 'bench', { bench }); }
export type { NpcDef };
