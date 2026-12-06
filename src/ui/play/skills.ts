// uilint: pending books
// The skill tree (lane B, docs/ui/WIRING.md 2.1, 3.10). A stub: the export name and signature are final; the body still
// opens the old web drawing of the Practice tab.
import type { PlayGame } from './game';
import type { PlayWindow } from './host';
import '../web/books';
import { shell, webWindow } from './webwin';

export function skillsWindow(_g: PlayGame): PlayWindow {
  const w = webWindow('skills', 'inv');
  const open = w.opened!;
  w.opened = () => { shell().side = 'skills'; open(); };
  return w;
}
