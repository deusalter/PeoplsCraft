// The play host: the one kit root of the page, the windows and menus mounted on it, and the route every key takes
// (docs/ui/WIRING.md 1). The game reaches the interface through it; nothing here knows the game.
import { Root } from '../kit/root';
import type { IconSource } from '../kit/surface';
import type { Cue, KeyEv, Node, PointerEv, Ui } from '../kit/node';

export type CloseWhy = 'esc' | 'key' | 'host' | 'cover';

export interface PlayWindow {
  /** 'pack', 'chest', 'station:workbench', 'shop', 'map', ...: the name the readout gives. */
  name: string;
  build(ui: Ui): Node;
  /** Cheap; compared with Object.is every frame, and the window is built again when it changes. */
  rev(): unknown;
  /** Keys the tree did not take. */
  key?(e: KeyEv): boolean;
  /** The window came down: what to send for it. `next` is the window it gave way to. */
  closed?(why: CloseWhy, next: PlayWindow | null): void;
  /** A press outside every slab. */
  outside?(e: PointerEv): void;
  /** The window was mounted. */
  opened?(): void;
  /** A line the host told this player while the window stands: true when the window says it in its own place (a
   *  keeper's answer in the shop), so no toast waits behind the slab for room to show it. */
  told?(text: string): boolean;
  /** A page (the journal, Known): it lies over the window it was opened from, which the host only covers. */
  page?: true;
}

/** What a window sends the host as it comes down (WIRING 1.4): `close` when it is shut, or when it gives way to a window
 *  that is not a page, since nothing but a page is ever left for the window under it; `tidy` while a page lies over
 *  it. A page giving way sends `tidy`, as the window it was opened from may be the one that comes back. A chest given
 *  way to the map once stayed open on the host, and the pack opened after it moved a Shift-pressed stack into it. */
export function sendClosed(send: (op: { o: 'close' } | { o: 'tidy'; cover: boolean }) => unknown, page = false): NonNullable<PlayWindow['closed']> {
  return (why, next) => {
    if (why === 'esc' || why === 'key' || (why === 'cover' && !page && !next?.page)) send({ o: 'close' });
    else if (why === 'cover') send({ o: 'tidy', cover: !!next?.page });
  };
}

export interface PlayMenu {
  name: string;
  build(ui: Ui): Node;
  rev(): unknown;
  key?(e: KeyEv): boolean;
  esc?(): void;
}

export interface HostOptions {
  icons?: IconSource;
  small?: string;
}

const keyEv = (e: KeyboardEvent): KeyEv => ({ key: e.key, code: e.code, shift: e.shiftKey, ctrl: e.ctrlKey || e.metaKey, alt: e.altKey, repeat: e.repeat });

export class PlayHost {
  readonly root: Root;
  private win: PlayWindow | null = null;
  private menuM: PlayMenu | null = null;
  private overs = new Map<string, PlayMenu>();
  private modalWas = false;
  private modalCbs: ((on: boolean) => void)[] = [];
  /** Called after each step, for the readout's cache. */
  framed: (() => void) | null = null;
  /** The sound of what the interface did: a press, a tab, a refusal. */
  onCue: ((c: Cue) => void) | null = null;

  constructor(o: HostOptions = {}) {
    this.root = new Root({ icons: o.icons, keys: 'host', pointer: 'modal', words: o.small ? { small: o.small } : undefined, onCue: (c) => this.onCue?.(c) });
    // over the world, and the pointer over all
    this.root.canvas.style.zIndex = '10';
    this.root.pointerCanvas.style.zIndex = '65';
  }

  /** The HUD's tree, built again whenever `rev` changes. */
  hud(build: (ui: Ui) => Node, rev: () => unknown): void { this.root.mount('hud', { build, rev }); }
  clearHud(): void { this.root.unmount('hud'); }

  get window(): PlayWindow | null { return this.win; }
  /** What the open window covers on the screen, as last placed, or null. */
  windowRect(): { x: number; y: number; w: number; h: number } | null { return this.win ? this.root.bounds('window') : null; }

  /** Mounts a window, modal. A window already open gives way first. */
  open(w: PlayWindow): void {
    const old = this.win;
    if (old) {
      this.win = null;
      this.root.unmount('window');
      this.root.held = null;
      old.closed?.('cover', w);
    }
    this.win = w;
    this.root.mount('window', {
      build: (ui) => w.build(ui), rev: () => w.rev(), modal: true,
      close: () => this.close('esc'), outside: (e) => w.outside?.(e),
    });
    w.opened?.();
    this.sync();
  }

  close(why: Exclude<CloseWhy, 'cover'> = 'key'): void {
    const w = this.win;
    if (!w) return;
    this.win = null;
    this.root.unmount('window');
    this.root.held = null;
    w.closed?.(why, null);
    this.sync();
  }

  menu(m: PlayMenu | null): void {
    this.menuM = m;
    if (m) this.root.mount('menu', { build: (ui) => m.build(ui), rev: () => m.rev(), modal: true, close: () => m.esc?.() });
    else this.root.unmount('menu');
    this.sync();
  }

  over(id: string, m: PlayMenu | null): void {
    if (m) this.overs.set(id, m); else this.overs.delete(id);
    if (!this.overs.size) { this.root.unmount('over'); return; }
    const list = [...this.overs.values()];
    this.root.mount('over', {
      build: (ui) => ({ x: 0, y: 0, w: ui.w, h: ui.h, takes: false, kids: list.map((o) => o.build(ui)) }),
      rev: () => list.map((o) => String(o.rev())).join('|'),
    });
  }

  overs_(): string[] { return [...this.overs.keys()]; }
  get menuOpen(): PlayMenu | null { return this.menuM; }

  /** A window or a menu is up and has the keys and the pointer. */
  get modal(): boolean { return !!this.win || !!this.menuM; }

  /** Called when the host goes modal or stops being so: the game frees the pointer lock or asks for it back. */
  onModal(cb: (on: boolean) => void): void { this.modalCbs.push(cb); }

  private sync(): void {
    const on = this.modal;
    if (on === this.modalWas) return;
    this.modalWas = on;
    for (const cb of this.modalCbs) cb(on);
  }

  /** Steps 1 and 2 of the route (WIRING 1.5): a drawn field, then an open window. True when the key was used or
   *  swallowed; the caller then stops it. */
  key(e: KeyboardEvent): boolean {
    const w = this.win;
    if (!w && !this.menuM) return false;
    if (this.root.offerKey(e)) return true;
    if (w?.key?.(keyEv(e))) { e.preventDefault(); return true; }
    if (this.menuM?.key?.(keyEv(e))) { e.preventDefault(); return true; }
    return false;
  }

  /** From the game's frame: build what is stale and paint, so the HUD shows the frame just drawn. */
  frame(): void {
    this.root.step();
    this.framed?.();
  }
}

let host: PlayHost | null = null;

/** The page's one host, made on first use and kept for the life of the page. */
export function makeHost(o: HostOptions = {}): PlayHost {
  if (!host) host = new PlayHost(o);
  else if (o.icons) host.root.setIcons(o.icons);
  return host;
}
