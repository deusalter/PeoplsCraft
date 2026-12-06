// uilint: pending benches
// The chest, the furnaces, the stations, the Joining Bench and the Sealed Bench (lane A, docs/ui/WIRING.md 2.1), each a
// kit screen fed from the client's open box and pack, every press sent as the op the web window sent.
import { tx } from '../../core/text';
import type { NpcDef } from '../../data/npcs';
import type { Slot } from '../../sim/inventory';
import type { Node, Ui } from '../kit/node';
import { heldStack } from '../kit/root';
import { type ChestView, chestScreen } from '../kit/screens/chest';
import { Bench } from '../kit/screens/play/common';
import type { BenchBox } from '../models/rework';
import type { PlayGame } from './game';
import { GameHand } from './hand';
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

export function furnaceWindow(_g: PlayGame, forge: BlockEnt): PlayWindow { return webWindow('furnace', 'forge', { forge }); }
export function stationWindow(_g: PlayGame, station: string): PlayWindow { return webWindow('station:' + station, 'station', { station }); }
export function joiningWindow(g: PlayGame): PlayWindow { return stationWindow(g, 'joining'); }
export function benchWindow(_g: PlayGame, bench: BenchBox): PlayWindow { return webWindow('bench', 'bench', { bench }); }
export type { NpcDef };
