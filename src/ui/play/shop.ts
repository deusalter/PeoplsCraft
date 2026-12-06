// uilint: pending benches
// A townsperson's shop and a fire's window (lane A, docs/ui/WIRING.md 2.1, 3.4, 3.5). A stub: the export names and
// signatures are final; the bodies still open the old web window.
import type { NpcDef } from '../../data/npcs';
import type { PlayGame } from './game';
import type { PlayWindow } from './host';
import '../web/containers';
import { webWindow } from './webwin';

export function shopWindow(_g: PlayGame, shop: NpcDef, said?: string): PlayWindow { return webWindow('shop', 'shop', { shop, said }); }
export function fireWindow(_g: PlayGame, fire: NpcDef, said?: string): PlayWindow { return webWindow('fire', 'shop', { shop: fire, said }); }
