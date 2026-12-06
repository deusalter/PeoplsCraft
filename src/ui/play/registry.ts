// Every window a player can open in play, by name, and the game's one way to open, cover and close them through the
// play host (docs/ui/WIRING.md 1.2). The lanes fill the opener files; this table does not change after the core.
import { tx } from '../../core/text';
import type { NpcDef } from '../../data/npcs';
import { STATION_NAMES } from '../../data/recipes';
import type { Slot } from '../../sim/inventory';
import type { BlockEnt } from '../../sim/voxels';
import type { BenchBox } from '../models/rework';
import { type WinMode, Windows } from '../web/shell';
import { journalWindow, knownWindow } from './books';
import { benchWindow, chestWindow, furnaceWindow, stationWindow } from './containers';
import type { PlayGame } from './game';
import type { CloseWhy, PlayHost, PlayWindow } from './host';
import { mapWindow } from './map';
import { packWindow } from './pack';
import { fireWindow, shopWindow } from './shop';
import { skillsWindow } from './skills';
import { setShell, shell } from './webwin';

export type Mode = WinMode | 'map' | 'skills';
export interface OpenOpts { station?: string; chest?: Slot[]; forge?: BlockEnt; shop?: NpcDef; bench?: BenchBox; said?: string }

const isPage = (m: Mode | null): boolean => m === 'guide' || m === 'codex';

/** The game's face of the windows: what `Game.win` was, now opening each window through the host. */
export class PlayWindows {
  private cur: { mode: Mode; o: OpenOpts; w: PlayWindow } | null = null;
  /** The window a page was opened from, which Back (or the page's key) returns to. */
  private back: { mode: Mode; o: OpenOpts } | null = null;

  constructor(private host: PlayHost, private g: PlayGame, ui: HTMLElement) {
    const sh = new Windows(ui, g as never);
    sh.channel = g.invc;
    sh.go = (m) => this.show(m);
    sh.leave = () => this.leave();
    sh.backTo = () => this.backLabel();
    setShell(sh);
  }

  get open(): boolean { return this.host.window !== null; }
  get mode(): Mode | null { return this.host.window && this.cur ? this.cur.mode : null; }

  private make(mode: Mode, o: OpenOpts): PlayWindow {
    const g = this.g;
    switch (mode) {
      case 'inv': return packWindow(g, null, { skills: () => this.show('skills'), guide: () => this.show('guide'), known: () => this.show('codex') });
      case 'station': return stationWindow(g, o.station!);
      case 'chest': return chestWindow(g, o.chest!);
      case 'forge': return furnaceWindow(g, o.forge!);
      case 'bench': return benchWindow(g, o.bench!);
      case 'shop': return o.shop!.key === 'fire' ? fireWindow(g, o.shop!, o.said) : shopWindow(g, o.shop!, o.said);
      case 'guide': return journalWindow(g);
      case 'codex': return knownWindow(g);
      case 'map': return mapWindow(g, () => this.close('key'));
      case 'skills': return skillsWindow(g);
    }
  }

  show(mode: Mode, o: OpenOpts = {}): void {
    const from = this.mode;
    if (isPage(mode)) { if (from && !isPage(from)) this.back = { mode: from, o: this.cur!.o }; else if (!from) this.back = null; }
    else this.back = null;
    const w = this.make(mode, o);
    this.cur = { mode, o, w };
    this.host.open(w);
  }

  /** G and K: open the page, or leave it for the window it was opened from (closing when there was none). */
  togglePage(mode: 'guide' | 'codex'): void {
    if (this.mode !== mode) this.show(mode);
    else if (this.back) this.leave();
    else this.close('key');
  }
  toggleGuide(): void { this.togglePage('guide'); }
  toggleCodex(): void { this.togglePage('codex'); }

  /** Back from a page: the window it lay over, else the pack. */
  leave(): void { const b = this.back; this.back = null; this.show(b?.mode ?? 'inv', b?.o ?? {}); }

  private backLabel(): string {
    const b = this.back;
    return !b || b.mode === 'inv' ? tx('win:back_crafting') : b.mode === 'station' ? tx('win:back_to', { window: STATION_NAMES[b.o.station!] }) : tx('menu:back');
  }

  close(why: Exclude<CloseWhy, 'cover'> | true = 'key'): void { this.host.close(why === true ? 'key' : why); }

  /** The host ended the window: its container went away, the player walked off, a station was refused. Under a page the
   *  remembered window is forgotten and Back leads to the pack; otherwise the window comes down with nothing sent. */
  ended(): void {
    if (!this.open) return;
    if (isPage(this.mode)) { this.back = null; return; }
    this.host.close('host');
  }

  /** Every frame while a web window is open: what it draws from the stores. */
  refresh(): void { if (this.host.window?.web && shell().open) shell().refresh(); }
}
