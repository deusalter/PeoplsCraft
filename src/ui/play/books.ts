// uilint: pending books
// The journal and Known (lane B, docs/ui/WIRING.md 2.1, 3.1 to 3.3). A stub: the export names and signatures are final;
// the bodies still open the old web pages.
import type { PlayGame } from './game';
import type { PlayWindow } from './host';
import '../web/books';
import { webWindow } from './webwin';

export function journalWindow(_g: PlayGame): PlayWindow { return webWindow('journal', 'guide'); }
export function knownWindow(_g: PlayGame): PlayWindow { return webWindow('known', 'codex'); }
