// uilint: pending benches
// The chest, the furnaces, the stations, the Joining Bench and the Sealed Bench (lane A, docs/ui/WIRING.md 2.1). A stub:
// the export names and signatures are final; the bodies still open the old web window.
import type { NpcDef } from '../../data/npcs';
import type { BenchBox } from '../models/rework';
import type { PlayGame } from './game';
import type { PlayWindow } from './host';
import '../web/containers';
import { type BlockEnt, type Slot, webWindow } from './webwin';

export function chestWindow(_g: PlayGame, chest: Slot[]): PlayWindow { return webWindow('chest', 'chest', { chest }); }
export function furnaceWindow(_g: PlayGame, forge: BlockEnt): PlayWindow { return webWindow('furnace', 'forge', { forge }); }
export function stationWindow(_g: PlayGame, station: string): PlayWindow { return webWindow('station:' + station, 'station', { station }); }
export function joiningWindow(g: PlayGame): PlayWindow { return stationWindow(g, 'joining'); }
export function benchWindow(_g: PlayGame, bench: BenchBox): PlayWindow { return webWindow('bench', 'bench', { bench }); }
export type { NpcDef };
