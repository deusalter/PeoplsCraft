// The one route every key takes in play (docs/ui/WIRING.md 1.5): a drawn field, then an open window, then the game's
// table. One capture listener on the window, put in before the game's Input, decides.
import type { PlayHost } from './host';
import type { PlayWindows } from './registry';

/** What the key table opens, toggles and asks. */
export interface KeyGame {
  readonly ready: boolean;
  readonly menu: { readonly open: boolean; readonly dead: boolean; pause(): void; escape(): void };
  readonly stats: { readonly dead: boolean };
  readonly input: { readonly locked: boolean };
  readonly win: PlayWindows;
  chatOpen(): boolean;
  openChat(prefix: string): void;
  roster(on: boolean): void;
  ping(): void;
  toggleHud(): void;
  toggleDebug(): void;
  /** Ends the cutscene that is playing; false when none is. Escape asks this before it pauses. */
  skipCutscene(): boolean;
}

/** The keys of play with no window open: what each does. Anything else falls through to Input for the tick. */
export const KEYS: Record<string, string> = {
  Escape: 'pause', KeyE: 'pack', KeyG: 'journal', KeyK: 'known', KeyM: 'map', KeyJ: 'skills',
  Enter: 'chat', KeyT: 'chat', Slash: 'command', KeyP: 'ping', Tab: 'roster', F1: 'hud', F3: 'debug',
};

const typing = (e: KeyboardEvent): boolean => { const t = e.target as HTMLElement | null; return !!t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA'); };

/** One key down: true when something used it. */
export function routeKey(e: KeyboardEvent, host: PlayHost, g: KeyGame): boolean {
  // 1. a field has the keys: the kit's own input and the old windows' fields stop them themselves
  if (typing(e)) return false;
  const w = g.win;
  // 2. a window or a kit menu: the tree, then the window's own keys, then what every window shares
  if (host.modal) {
    // T opens chat over a window, and Enter where the window has no use for it: the entry and the chat's lines stand
    // on the layer over the window, so the crew can be answered from a chest or a shop. Typed into the window, the
    // letters of a line opened and closed windows instead.
    const chat = w.open && !g.chatOpen() && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey;
    if (chat && e.code === 'KeyT') { g.openChat(''); return true; }
    if (host.key(e)) return true;
    if (chat && e.code === 'Enter') { g.openChat(''); return true; }
    if (!w.open) return false;
    const m = w.mode;
    switch (e.code) {
      case 'Escape': w.close('esc'); return true;
      // E closes whatever window is open, as it did in the old game; the skill tree steps jobs with E in its own keys.
      case 'KeyE': w.close('key'); return true;
      case 'KeyG': w.toggleGuide(); return true;
      case 'KeyK': w.toggleCodex(); return true;
      // J and M from any other window go there, as G and K do: the window open is covered as the pack's own buttons
      // cover it. Only the books passed them on before, so a key that worked from the books did nothing from the pack.
      case 'KeyJ': if (m === 'skills') w.close('key'); else w.show('skills'); return true;
      case 'KeyM': if (m === 'map') w.close('key'); else w.show('map'); return true;
    }
    return false;
  }
  // 3. the game's table
  if (!g.ready || g.menu.dead || g.chatOpen()) return false;
  const what = KEYS[e.code];
  if (!what) return false;
  if (g.menu.open) { if (what === 'pause') { g.menu.escape(); return true; } return false; }
  switch (what) {
    // Escape is taken here before the game's Input sees it, so the skip is asked here and not in the tick
    case 'pause': if (!g.skipCutscene()) g.menu.pause(); return true;
    case 'pack': w.show('inv'); return true;
    case 'journal': w.toggleGuide(); return true;
    case 'known': w.toggleCodex(); return true;
    case 'map': w.show('map'); return true;
    case 'skills': w.show('skills'); return true;
    case 'hud': g.toggleHud(); return true;
    case 'debug': g.toggleDebug(); return true;
    case 'roster': g.roster(true); return true;
  }
  if (e.repeat) return false;
  if (what === 'chat') { g.openChat(''); return true; }
  if (what === 'command') { g.openChat('/'); return true; }
  if (what === 'ping' && g.input.locked && !g.stats.dead) { g.ping(); return true; }
  return false;
}

/** Puts the route on the window, ahead of every other key listener. */
export function installKeys(host: PlayHost, g: KeyGame): void {
  window.addEventListener('keydown', (e) => {
    if (!routeKey(e, host, g)) return;
    e.preventDefault();
    e.stopImmediatePropagation();
  }, true);
  window.addEventListener('keyup', (e) => { if (e.code === 'Tab') g.roster(false); }, true);
  window.addEventListener('blur', () => g.roster(false));
}
