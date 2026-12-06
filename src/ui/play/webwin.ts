// uilint: pending integrator
// A window still drawn by the old web shell (docs/ui/WIRING.md 4.1), mounted through the play host like any other so
// that the keys, the pointer lock and what is sent on closing go one way. Gone when the last stub is.
import type { BlockEnt } from '../../sim/voxels';
import type { Slot } from '../../sim/inventory';
import { type WinMode, type WinOpts, Windows, page } from '../web/shell';
import type { CloseWhy, PlayWindow } from './host';

let shellOf: Windows | null = null;

/** The one web shell of the page, made by the registry when the game starts. */
export function setShell(w: Windows): void { shellOf = w; }
export function shell(): Windows { return shellOf!; }

export function webWindow(name: string, mode: WinMode, o: WinOpts = {}): PlayWindow {
  const w: PlayWindow = {
    name, web: true, page: page(mode) || undefined,
    build: () => ({ x: 0, y: 0, w: 0, h: 0 }),
    rev: () => 0,
    opened: () => shell().show(mode, o),
    key: (e) => shell().key(e.code, { ctrlKey: e.ctrl, metaKey: false } as KeyboardEvent),
    closed: (why: CloseWhy, next) => shell().shut(why === 'host' ? null : why === 'cover' ? { o: 'tidy', cover: !!next?.page } : { o: 'close' }),
  };
  return w;
}

export type { BlockEnt, Slot };
