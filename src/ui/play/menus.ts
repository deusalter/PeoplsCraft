// uilint: pending menus
// The menus in play and on the title, the loading screen, the debug plate and the reconnecting line (lane D,
// docs/ui/WIRING.md 2.2). A stub: the export names are final; the bodies are still the old web views, which lane D
// redraws on the kit's `menu` layer.
import { gameName } from '../../core/text';
import { el } from '../web/el';
import { DebugOverlay } from '../debug';
import { GameMenu, TitleMenu } from '../menus';

/** The loading screen while the world is raised or a crossing is made: the name of the game, a bar, a line of what is
 *  happening. */
export interface LoadingView {
  /** Shows it (again) with a line. */
  show(msg: string): void;
  /** How far the place is meshed, 0 to 1, and the line. */
  progress(f: number, msg: string): void;
  /** Takes it away. */
  hide(): void;
  readonly shown: boolean;
}

export function loadingMenu(ui: HTMLElement): LoadingView {
  let box: HTMLElement | null = null;
  const make = (): HTMLElement => { const b = el('div', '#loading', ui); b.innerHTML = `<h1>${gameName()}</h1><div class="bar"><i></i></div><div class="msg"></div>`; return b; };
  return {
    get shown() { return box !== null; },
    show: (msg) => { if (!box) box = make(); (box.querySelector('.msg') as HTMLElement).textContent = msg; },
    progress: (f, msg) => {
      if (!box) return;
      (box.querySelector('i') as HTMLElement).style.width = Math.min(100, f * 100) + '%';
      (box.querySelector('.msg') as HTMLElement).textContent = msg;
    },
    hide: () => {
      const l = box; box = null;
      if (l) { const rm = (): void => l.remove(); l.classList.add('out'); l.addEventListener('transitionend', rm, { once: true }); setTimeout(rm, 700); }
    },
  };
}

/** The menus in play: pause, settings, controls and the fall. Keeps `dead`, `open`, `pause()`, `escape()` for the
 *  scripts that read them (WIRING 1.9). Still the old web menu. */
export function createGameMenu(ui: HTMLElement, g: ConstructorParameters<typeof GameMenu>[1]): GameMenu { return new GameMenu(ui, g); }

/** The F3 plate. Still the old web one. */
export function debugPlate(ui: HTMLElement): DebugOverlay { return new DebugOverlay(ui); }

export { TitleMenu as createTitle };
