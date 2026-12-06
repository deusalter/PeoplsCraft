// The pack: Body, States, Making and the Skills tab (docs/ui/WIRING.md 2.1). Still the web window until the kit pack lands.
import type { PlayGame } from './game';
import type { PlayWindow } from './host';
import { webWindow } from './webwin';

export type PackTab = 'body' | 'states' | 'making' | null;

export function packWindow(_g: PlayGame, _tab: PackTab): PlayWindow { return webWindow('pack', 'inv'); }
