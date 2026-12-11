// The menus in play and on the title, the loading screen, the debug plate and the reconnecting line (docs/ui/WIRING.md
// 2.2, lane D), drawn by the kit on the play host's root: the title and its screens and the menus of play on the `menu`
// layer, the loading screen, the debug plate and the reconnecting line on `over`. Each screen is the kit's pure screen
// fed from the settings, the saved worlds and the session; each press does what the old web menu's did.
import { tx } from '../../core/text';
import { strSeed } from '../../core/noise';
import { BIOMES } from '../../data/biomes';
import { groundKind } from '../../data/map';
import { findSpawn } from '../../sim/rules';
import { Climate } from '../../world/gen/climate';
import { KeptPicture, groundJob } from '../kit/parts/chart';
import { TONES } from './map';
import { NAME_RE, TOKEN_KEY } from '../../net/protocol';
import { serverUrl } from '../../net/ws-client';
import { type GfxSettings, PRESETS } from '../../render/gfx';
import { type WorldSummary, deleteWorld, listWorlds } from '../../storage/idb';
import { claimWorld } from '../../storage/lock';
import { TEXT } from '../kit/font/face';
import { count, measure } from '../kit/font/measure';
import { wrap } from '../kit/font/wrap';
import type { Node, Ui } from '../kit/node';
import { fit } from '../kit/scale';
import { STILL } from '../kit/screens/play/common';
import { TAB_MARKS } from '../kit/art/icons';
import type { IconSource } from '../kit/surface';
import type { RpgMirror } from '../../client/rpg';
import { type ControlCategoryId, audioGraphicsSummaryModel, bountyQuickTrackerModel, controlsSheetModel } from '../models/controlsSheet';
import { type Binding, type ControlsCategoryTab, type ControlsWords, controlsScreen } from '../kit/screens/menus/controls';
import { fallScreen } from '../kit/screens/menus/fall';
import { type JoinField, type ServerAnswer, joinScreen } from '../kit/screens/menus/join';
import { loadingScreen } from '../kit/screens/menus/loading';
import { hostScreen } from '../kit/screens/menus/host';
import { newWorldScreen } from '../kit/screens/menus/new-world';
import { type PauseBountySummary, type PauseStatusSummary, pauseScreen } from '../kit/screens/menus/pause';
import { type Setting, type SettingsSummary, type SettingsTab, settingsScreen } from '../kit/screens/menus/settings';
import { titleScreen } from '../kit/screens/menus/title';
import { type WorldRow, worldsScreen } from '../kit/screens/menus/worlds';
import { TitleWorld } from '../titleworld';
import type { PlayHost, PlayMenu } from './host';
import { makeHost } from './host';
import { since } from '../kit/screens/play/common';

// ---- the settings, kept where the game kept them ------------------------------------------------------------------

export interface Settings { preset: string; gfx: GfxSettings; sens: number; sfx: number; music: number;
  master?: number; sfxBase?: number; musicBase?: number;
  bob: boolean; shake: number; autoJump: boolean; autoTool: boolean; flyToggle: boolean; rawMouse: boolean;
  /** The interface's scale: 0 for Auto, else a whole number of pixels to the unit. */
  uiScale: number;
  /** Whether the place is written under the compass: off at first (H2). */
  coords: boolean }
const KEY = 'cairnlight.settings' /* working name kept so saved settings survive the rename */;
const clamp01 = (v: number): number => Math.max(0, Math.min(1, v));
export function loadSettings(): Settings {
  const def: Settings = { preset: 'medium', gfx: { ...PRESETS.medium }, sens: 1, master: 1, sfx: 0.8, music: 0.45,
    sfxBase: 0.8, musicBase: 0.45, bob: true, shake: 1, autoJump: false, autoTool: true, flyToggle: true,
    rawMouse: false, uiScale: 0, coords: false };
  let s: Settings = def;
  let raw: Record<string, unknown> | null = null;
  try {
    const j = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (j && typeof j === 'object') { raw = j as Record<string, unknown>; s = { ...def, ...j, gfx: { ...def.gfx, ...(j.gfx || {}) } }; }
  } catch { /* first run */ }
  const master = typeof raw?.master === 'number' && Number.isFinite(raw.master) ? clamp01(raw.master) : 1;
  s.master = master;
  s.sfxBase = typeof raw?.sfxBase === 'number' && Number.isFinite(raw.sfxBase)
    ? clamp01(raw.sfxBase)
    : master > 0 ? clamp01(s.sfx / master) : clamp01(s.sfx);
  s.musicBase = typeof raw?.musicBase === 'number' && Number.isFinite(raw.musicBase)
    ? clamp01(raw.musicBase)
    : master > 0 ? clamp01(s.music / master) : clamp01(s.music);
  // the web menus kept the scale as a fraction to zoom by (0.625 to 2); the drawn interface takes a whole number, and an
  // old fraction is read as Auto
  if (!Number.isInteger(s.uiScale) || s.uiScale < 0) s.uiScale = 0;
  return s;
}
export const saveSettings = (s: Settings): void => { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* storage unavailable */ } };

/** Why this page cannot save, as the title menu, the banner in the game and the pause screen each say it. `code` is the
 *  StorageError's: 'version' when the database was written by a newer build, anything else when the browser refuses it. */
export function noSaveText(code: string | undefined): { menu: string; banner: string; pause: string } {
  return code === 'version'
    ? { menu: tx('error:newer.menu'), banner: tx('error:newer.banner'), pause: tx('error:newer.pause') }
    : { menu: tx('error:blocked.menu'), banner: tx('error:blocked.banner'), pause: tx('error:blocked.pause') };
}

/** The world the title menu was asked to open: one of the list, or a new one that exists once it is first saved. */
export interface WorldChoice { id: string; name: string; seed: number; seedText: string }

/** What a server answers at `GET ./info`. */
export interface ServerInfo {
  server: true; name: string; players: number; max: number; password: boolean;
  /** Present only on a server started with `--harness`: its pages give the test harness `window.T`. */
  harness?: true;
}
/** A server the title menu was asked to join. `address` as the player typed it, or the page's own origin. */
export interface JoinChoice { address: string; name: string; password?: string }
export interface JoinMenu {
  /** The server that served this page, when one did: its address is the page's own and is not asked for. */
  here: ServerInfo | null;
  /** Re-reads `/info` from the server that served this page, so a restart or password change is seen on opening Join. */
  refresh?: () => Promise<ServerInfo | null>;
  /** An address to offer (the last one joined, or `?server=`). */
  address: string;
  /** Start joining. What it returns gives the attempt up. */
  onJoin: (j: JoinChoice) => () => void;
  /** Open on the join screen rather than the title. */
  open?: boolean;
}
const NAME_KEY = 'peopls.name', SERVER_KEY = 'peopls.server';
const remembered = (k: string): string => { try { return localStorage.getItem(k) ?? ''; } catch { return ''; } };
const remember = (k: string, v: string): void => { try { localStorage.setItem(k, v); } catch { /* storage unavailable */ } };
/** The name this browser last joined with. */
export const savedName = (): string => remembered(NAME_KEY);
/** This browser's token (4.2): 32 random hex characters, made once and kept. A page that cannot keep it is a new player
 *  each time it loads. */
export function playerToken(): string {
  const t = remembered(TOKEN_KEY);
  if (/^[0-9a-f]{32}$/.test(t)) return t;
  const n = Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join('');
  remember(TOKEN_KEY, n);
  return n;
}

/** The interface's own marks, for the title page, before the game's icons are there: the settings' tab marks. */
export const markIcons: IconSource = (key) => (key.startsWith('mark:') ? TAB_MARKS[key.slice(5)] ?? null : null);

// ---- a menu on the root ---------------------------------------------------------------------------------------------

/** A menu whose screen is built again whenever `bump` is called, as a PlayMenu's rev. */
class Mounted {
  private n = 0;
  constructor(readonly name: string, private build: (ui: Ui) => Node, private extra: () => unknown = () => 0, private onEsc?: () => void) {}
  bump(): void { this.n++; }
  menu(): PlayMenu {
    return { name: this.name, build: (ui) => this.build(ui), rev: () => `${this.n}|${String(this.extra())}`, esc: this.onEsc };
  }
}

// ---- settings and controls, shared by the title and the pause ------------------------------------------------------

type Row =
  | { kind: 'switch'; key: string; label: string; get(s: Settings): boolean; set(s: Settings, v: boolean): void; tip?: string }
  | { kind: 'measure'; key: string; label: string; min: number; max: number; step: number; get(s: Settings): number; set(s: Settings, v: number): void;
      said?(v: number): string; zero?: string; outOf?: boolean; tip?: string }
  | { kind: 'choice'; key: string; label: string; values(s: Settings): string[]; at(s: Settings): number; set(s: Settings, at: number): void; tip?: string };

const PRESET_KEYS = ['low', 'medium', 'high'] as const;
const ANISO = [1, 2, 4, 8, 16];

/** A setting of the picture: switching it makes the preset the player's own. */
function gfxSwitch(key: keyof GfxSettings, label: string, tip?: string): Row {
  return { kind: 'switch', key, label, tip, get: (s) => !!s.gfx[key], set: (s, v) => { (s.gfx as unknown as Record<string, boolean>)[key] = v; s.preset = 'custom'; } };
}

/** The four tabs of the settings, as the game has them. A volume or a shake is a figure out of ten, and a scale of the
 *  picture a figure out of twenty: written in hundredths they were the web page's percentages (map fault 7). */
/** The whole scales offered after Auto, largest first: from what the window holds down to 2, or 1 where only 1 fits. */
const scaleSteps = (fit: number): number[] => { const top = Math.max(1, fit), low = Math.min(top, 2); return Array.from({ length: top - low + 1 }, (_, i) => top - i); };

function settingRows(scales: () => number): { key: string; name: string; icon: string; rows: Row[] }[] {
  const tenths = (get: (s: Settings) => number, set: (s: Settings, v: number) => void, key: string, label: string): Row =>
    ({ kind: 'measure', key, label, min: 0, max: 10, step: 1, outOf: true, zero: tx('menu:off'), get: (s) => Math.round(get(s) * 10), set: (s, v) => set(s, v / 10) });
  return [
    {
      key: 'picture', name: tx('menu:tab.picture'), icon: 'mark:picture', rows: [
        {
          kind: 'choice', key: 'preset', label: tx('menu:preset'),
          values: (s) => [tx('menu:preset.low'), tx('menu:preset.medium'), tx('menu:preset.high'), ...(s.preset === 'custom' ? [tx('ui.menus:preset_own')] : [])],
          at: (s) => { const i = PRESET_KEYS.indexOf(s.preset as never); return i < 0 ? PRESET_KEYS.length : i; },
          // stepping on from the player's own goes round to the first preset
          set: (s, at) => { const p = PRESET_KEYS[at % PRESET_KEYS.length]; s.preset = p; s.gfx = { ...PRESETS[p] }; },
        },
        { kind: 'measure', key: 'distance', label: tx('menu:render_distance'), min: 4, max: 16, step: 1, get: (s) => s.gfx.renderDist, set: (s, v) => { s.gfx.renderDist = v; s.preset = 'custom'; }, said: (v) => tx('menu:unit.chunks', { n: v }) },
        { kind: 'measure', key: 'fov', label: tx('menu:fov'), min: 60, max: 100, step: 1, get: (s) => s.gfx.fov, set: (s, v) => { s.gfx.fov = v; } },
        { kind: 'measure', key: 'resolution', label: tx('menu:resolution'), min: 10, max: 20, step: 1, outOf: true, tip: tx('ui.menus:tip.resolution'), get: (s) => Math.round(s.gfx.scale * 20), set: (s, v) => { s.gfx.scale = v / 20; s.preset = 'custom'; } },
        gfxSwitch('autoScale', tx('menu:adaptive'), tx('ui.menus:tip.adaptive')),
        {
          kind: 'choice', key: 'filtering', label: tx('menu:filtering'), tip: tx('ui.menus:tip.filtering'),
          values: () => ANISO.map((a) => (a === 1 ? tx('menu:off') : tx('menu:unit.times', { n: a }))),
          at: (s) => Math.max(0, ANISO.indexOf(s.gfx.aniso || 1)), set: (s, at) => { s.gfx.aniso = ANISO[at]; s.preset = 'custom'; },
        },
        gfxSwitch('msaa', tx('menu:msaa'), tx('ui.menus:tip.msaa')), gfxSwitch('fxaa', tx('menu:fxaa'), tx('ui.menus:tip.fxaa')),
        gfxSwitch('shadows', tx('menu:shadows')), gfxSwitch('bloom', tx('menu:bloom'), tx('ui.menus:tip.bloom')),
        gfxSwitch('tonemap', tx('menu:tonemap'), tx('ui.menus:tip.tonemap')), gfxSwitch('adapt', tx('menu:adapt')),
        gfxSwitch('vignette', tx('menu:vignette')), gfxSwitch('clouds', tx('menu:clouds')), gfxSwitch('sway', tx('menu:sway')),
      ],
    },
    {
      key: 'play', name: tx('menu:tab.play'), icon: 'mark:play', rows: [
        { kind: 'measure', key: 'sensitivity', label: tx('menu:sensitivity'), min: 30, max: 250, step: 5, get: (s) => Math.round(s.sens * 100), set: (s, v) => { s.sens = v / 100; } },
        { kind: 'switch', key: 'raw', label: tx('menu:raw_mouse'), get: (s) => s.rawMouse, set: (s, v) => { s.rawMouse = v; } },
        { kind: 'switch', key: 'bob', label: tx('menu:bob'), get: (s) => s.bob, set: (s, v) => { s.bob = v; } },
        tenths((s) => s.shake, (s, v) => { s.shake = v; }, 'shake', tx('menu:shake')),
        { kind: 'switch', key: 'autojump', label: tx('menu:auto_jump'), get: (s) => s.autoJump, set: (s, v) => { s.autoJump = v; } },
        { kind: 'switch', key: 'autotool', label: tx('menu:auto_tool'), get: (s) => s.autoTool, set: (s, v) => { s.autoTool = v; } },
        { kind: 'switch', key: 'fly', label: tx('menu:fly_toggle'), get: (s) => s.flyToggle, set: (s, v) => { s.flyToggle = v; } },
      ],
    },
    {
      key: 'sound', name: tx('menu:tab.sound'), icon: 'mark:sound', rows: [
        tenths(
          (s) => s.master ?? 1,
          (s, v) => {
            const m = clamp01(v);
            const sfxB = s.sfxBase ?? s.sfx;
            const musB = s.musicBase ?? s.music;
            s.master = m;
            s.sfxBase = sfxB;
            s.musicBase = musB;
            s.sfx = Math.round(clamp01(sfxB * m) * 10) / 10;
            s.music = Math.round(clamp01(musB * m) * 10) / 10;
          },
          'master',
          tx('ui.menus:mix_master'),
        ),
        tenths(
          (s) => s.sfx,
          (s, v) => {
            const val = clamp01(v);
            s.sfx = val;
            const m = (s.master ?? 1) === 0 && val > 0 ? 1 : (s.master ?? 1);
            s.master = m;
            s.sfxBase = m > 0 ? Math.min(1, val / m) : val;
          },
          'effects',
          tx('menu:sfx'),
        ),
        tenths(
          (s) => s.music,
          (s, v) => {
            const val = clamp01(v);
            s.music = val;
            const m = (s.master ?? 1) === 0 && val > 0 ? 1 : (s.master ?? 1);
            s.master = m;
            s.musicBase = m > 0 ? Math.min(1, val / m) : val;
          },
          'music',
          tx('menu:music'),
        ),
      ],
    },
    {
      key: 'interface', name: tx('ui.menus:tab.interface'), icon: 'mark:interface', rows: [
        {
          // Auto, then each whole scale this window can hold from the largest down, and none under 2 where 2 fits: the
          // first step from Auto went to 1, a slab of letters 7 pixels tall with its way back 80 by 12 pixels.
          kind: 'choice', key: 'scale', label: tx('menu:ui_scale'),
          values: () => [tx('menu:ui_auto'), ...scaleSteps(scales()).map(String)],
          at: (s) => { if (!s.uiScale) return 0; const st = scaleSteps(scales()); const i = st.findIndex((n) => n <= s.uiScale); return 1 + (i < 0 ? st.length - 1 : i); },
          set: (s, at) => { s.uiScale = at ? scaleSteps(scales())[at - 1] : 0; },
        },
        { kind: 'switch', key: 'coords', label: tx('ui.menus:coords'), tip: tx('ui.menus:tip.coords'), get: (s) => s.coords, set: (s, v) => { s.coords = v; } },
      ],
    },
  ];
}

/** The settings screen's state, for the title or the pause: the tab last open, kept for the next time. */
let settingsTab = 0;

/** Builds the settings screen from the game's settings; a change is applied at once and saved at once. */
function settingsMenu(ui: Ui, s: Settings, over: 'ground' | 'world', o: { applied(scaleChanged: boolean): void; done(): void; bump(): void }): Node {
  const scales = () => fit(ui.layout.W, ui.layout.H);
  const tabs = settingRows(scales);
  const shown: SettingsTab[] = tabs.map((t) => ({
    key: t.key, name: t.name, icon: t.icon,
    rows: t.rows.map((r): Setting => {
      if (r.kind === 'switch') return { kind: 'switch', key: r.key, label: r.label, on: r.get(s), tip: r.tip };
      if (r.kind === 'measure') { const v = r.get(s); return { kind: 'measure', key: r.key, label: r.label, min: r.min, max: r.max, step: r.step, value: v, zero: r.zero, outOf: r.outOf, said: r.said?.(v), tip: r.tip }; }
      return { kind: 'choice', key: r.key, label: r.label, values: r.values(s), at: r.at(s), tip: r.tip };
    }),
  }));
  const ag = audioGraphicsSummaryModel(s);
  const summary: SettingsSummary = {
    audioTitle: tx('ui.menus:mix_title'),
    audioBars: ag.audio.map((bar) => ({
      key: bar.key,
      label: bar.label,
      fraction: bar.fraction,
      readout: bar.readout,
      muted: bar.muted,
    })),
    gfxLine: ag.graphics.summaryLine,
    gfxDetail: ag.graphics.detailLine,
  };
  return settingsScreen({
    tabs: shown, tab: Math.min(settingsTab, shown.length - 1), over, done: tx('ui.menus:done'),
    summary,
    onTab: (i) => { settingsTab = i; ui.cue('tab'); o.bump(); },
    onChange: (ti, ri, n) => {
      const r = tabs[ti].rows[ri];
      const scaleWas = s.uiScale;
      if (r.kind === 'switch' && n.kind === 'switch') r.set(s, n.on);
      else if (r.kind === 'measure' && n.kind === 'measure') { if (n.value === r.get(s)) return; r.set(s, Math.max(r.min, Math.min(r.max, n.value))); }
      else if (r.kind === 'choice' && n.kind === 'choice') r.set(s, n.at);
      saveSettings(s);
      o.applied(s.uiScale !== scaleWas);
      o.bump();
    },
    onDone: o.done,
  }, ui);
}

/** The keys of play, a fixed list: the game binds them in code (src/ui/play/keys.ts, src/player/input.ts), so they are
 *  shown and not changed. Each pair is the key as words and what it does, as the text files have them; `CAPS` draws
 *  the key. */
const KEYS: [string, string][] = [['key:press.move', 'key:move'], ['key:press.jump_swim_up', 'key:jump_swim_up'], ['key:press.sneak', 'key:sneak'], ['key:press.sprint', 'key:sprint'], ['key:press.mine_attack', 'key:mine_attack'], ['key:press.use_place', 'key:use_place'], ['key:press.pick_block', 'key:pick_block'],
  ['key:press.hotbar', 'key:hotbar'], ['key:press.drop_item', 'key:drop_item'], ['key:press.drop_stack', 'key:drop_stack'], ['key:press.use_best_salve', 'key:use_best_salve'],
  ['key:press.inventory_and_crafting', 'key:inventory_and_crafting'], ['key:press.guide', 'key:guide'], ['key:press.codex', 'key:codex'], ['key:press.map', 'key:map'], ['key:press.skills', 'key:skills'], ['key:press.command_line', 'key:command_line'],
  ['key:press.roster', 'key:roster'], ['key:press.ping', 'key:ping'], ['key:press.hide_hud', 'key:hide_hud'], ['key:press.debug_overlay', 'key:debug_overlay'], ['key:press.pause', 'key:pause']];
void KEYS;

/** Active controls category tab, kept across openings of the controls sheet. */
let controlsCategory: ControlCategoryId = 'movement';

function controlsMenu(ui: Ui, over: 'ground' | 'world', opening: number, done: () => void, bump: () => void): Node {
  const sheet = controlsSheetModel(controlsCategory);
  const toBinding = (entry: (typeof sheet.entries)[number]): Binding => ({
    caps: entry.caps.map((c) => (typeof c === 'string' ? c : { mouse: c.mouse })),
    does: entry.label,
    tip: entry.detail,
    fixed: entry.fixed,
  });
  const categories: ControlsCategoryTab[] = sheet.categories.map((c) => ({
    id: c.id,
    label: c.shortLabel,
    count: c.count,
  }));
  const activeSummary = sheet.categories.find((c) => c.id === sheet.activeCategory);
  const words: ControlsWords = { title: tx('menu:controls'), done: tx('ui.menus:done'), mouse: { left: tx('ui.menus:mouse.left'), right: tx('ui.menus:mouse.right'), middle: tx('ui.menus:mouse.middle') } };
  return controlsScreen({
    words, still: true, left: sheet.left.map(toBinding), right: sheet.right.map(toBinding), over, listen: null, opening,
    categories,
    activeCategory: sheet.activeCategory,
    categoryBanner: activeSummary ? activeSummary.label : undefined,
    onCategory: (id) => {
      if (id === 'movement' || id === 'combat' || id === 'world') {
        controlsCategory = id;
        bump();
      }
    },
    onListen: () => {}, onSet: () => {}, onDone: done,
  }, ui);
}

// ---- the loading screen, in play -------------------------------------------------------------------------------------

/** The loading screen while the world is raised or a crossing is made: the mark, the strip, a line of what is
 *  happening. On the `over` layer: it takes no pointer, so a press on the world under it still asks for the lock, as the
 *  web box let it, and its going leaves the lock as it was. */
export interface LoadingView {
  /** Shows it (again) with a line. */
  show(msg: string): void;
  /** How far the place is meshed, 0 to 1, and the line; and which stage of the wait that is, of how many. */
  progress(f: number, msg: string, stage?: [number, number]): void;
  /** Takes it away. */
  hide(): void;
  readonly shown: boolean;
}

interface Wait { msg: string; f: number; done: boolean; here?: string; stage?: [number, number] }
interface Door { label: string; onPress(): void }

/** The one loading screen of the page, for a connection lost for good to give its way back. */
let loading: { door(d: Door): void; readonly shown: boolean } | null = null;

export function loadingMenu(): LoadingView {
  const host = makeHost();
  // once the connection is gone for good the screen keeps its door, whatever the game says on it after
  const st = { wait: null as Wait | null, door: null as Door | null };
  const m = new Mounted('loading', (ui) => {
    const w = st.wait!, d = st.door;
    return loadingScreen({
      done: w.done && !d ? () => w.f : undefined, doing: () => w.msg, here: w.here,
      stage: w.stage && !d ? () => tx('ui.core:of', { n: w.stage![0], of: w.stage![1] }) : undefined,
      door: d ? { id: 'btn:back', label: d.label, onPress: d.onPress } : undefined,
    }, ui);
  });
  let modal = false;
  const mount = (): void => {
    m.bump();
    // with its way back it is a menu, which takes the pointer for the door
    if (st.door) { if (!modal) { host.over('loading', null); host.menu(m.menu()); modal = true; } }
    else host.over('loading', m.menu());
  };
  loading = {
    get shown() { return st.wait !== null; },
    door: (d) => { st.door = d; if (!st.wait) st.wait = { msg: tx('error:closed'), f: 0, done: false }; mount(); },
  };
  return {
    get shown() { return st.wait !== null; },
    show: (msg) => { st.wait = { msg, f: 0, done: true }; mount(); },
    progress: (f, msg, stage) => {
      const w = st.wait;
      if (!w) return;
      // the strip moves a unit at a time: a new fraction that is no further on the strip builds nothing
      const was = Math.floor(w.f * 182), now = Math.floor(Math.min(1, Math.max(w.f, f)) * 182);
      if (now === was && msg === w.msg && String(stage) === String(w.stage)) return;
      w.f = Math.min(1, Math.max(w.f, f)); w.msg = msg; w.stage = stage;
      mount();
    },
    hide: () => {
      // the way back stays until it is taken: a game cannot be taken down in place
      if (st.door) return;
      st.wait = null;
      host.over('loading', null);
      if (modal) { host.menu(null); modal = false; }
    },
  };
}

// ---- the reconnecting line and the way back -----------------------------------------------------------------------

export interface LostLine {
  /** The line that says the connection is lost and is being made again, at the top of the screen. */
  lost(on: boolean): void;
  /** The connection is gone for good: the loading screen says why, and offers the way back to the title. */
  ended(onBack: () => void): void;
}

/** The line's top, a quarter down the screen in its middle: clear of the compass and the place line (H1, H2) and of the
 *  toasts beside them. At the screen's top edge it lay across the compass's strip, and under the place line a toast
 *  covered its end. */
const lostY = (h: number): number => Math.floor(h / 4);

export function lostLine(host: PlayHost): LostLine {
  const line = new Mounted('lost', (ui) => {
    const t = tx('error:reconnecting');
    const w = measure(t) + 1, x = Math.floor((ui.w - w) / 2);
    return { x: 0, y: 0, w: ui.w, h: ui.h, kids: [{ id: 'lost', x, y: lostY(ui.h), w, h: 11, read: { text: t }, paint: (s) => { s.text(t, 0, 0, 'blood.lt', true); } }] };
  });
  return {
    lost: (on) => host.over('lost', on ? line.menu() : null),
    ended: (onBack) => {
      host.over('lost', null);
      const door = { label: tx('menu:back_title'), onPress: onBack };
      if (!loading) loadingMenu();
      loading?.door(door);
    },
  };
}

// ---- the debug plate -----------------------------------------------------------------------------------------------

/** F3: frame timing, chunk and draw statistics, position; lines of the text face on a plain dark plate at the top left. */
export class DebugOverlay {
  visible = false;
  private frames = 0; private acc = 0; private worst = 0; private fps = 0; private ms = 0; private worstShown = 0; private t = 0;
  private lines: string[] = [];
  private n = 0;
  constructor(private host: PlayHost) {}
  toggle(): void {
    this.visible = !this.visible;
    this.host.over('debug', this.visible ? { name: 'debug', build: (ui) => this.build(ui), rev: () => this.n } : null);
  }
  /** Call once per frame with the frame's delta in seconds. Returns true when the text should refresh. */
  frame(dt: number): boolean {
    this.frames++; this.acc += dt; this.t += dt;
    if (dt > this.worst) this.worst = dt;
    if (this.t < 0.25) return false;
    this.fps = this.frames / this.acc; this.ms = (this.acc / this.frames) * 1000; this.worstShown = this.worst * 1000;
    this.frames = 0; this.acc = 0; this.worst = 0; this.t = 0;
    return this.visible;
  }
  get currentFps(): number { return this.fps; }
  get frameMs(): number { return this.ms; }
  set(lines: string[]): void {
    this.lines = [`${this.fps.toFixed(0)} fps  ${this.ms.toFixed(2)} ms avg  ${this.worstShown.toFixed(1)} ms worst`, ...lines];
    this.n++;
  }
  private build(ui: Ui): Node {
    // wrapped to the screen, so that no figure is cut off a narrow one
    const w = Math.min(ui.w - 8, 420), rows = this.lines.flatMap((l) => wrap(l, w - 8).map((x) => x.text));
    const h = rows.length * 10 + 6;
    return {
      id: 'debug', x: 4, y: 4, w, h, read: { text: this.lines.join('\n') },
      paint: (s) => { s.wash(0, 0, w, h, 'root.0', 3); rows.forEach((r, i) => s.text(r, 4, 3 + i * 10, 'salt', true, TEXT)); },
    };
  }
}

export function debugPlate(): DebugOverlay { return new DebugOverlay(makeHost()); }

// ---- the menus in play ------------------------------------------------------------------------------------------------

/** What the menus in play ask of the game. `Game` is one. */
export interface MenuGame {
  paused: boolean;
  readonly input: { readonly locked: boolean; lock(): Promise<boolean> };
  readonly hud: { setPrompt(p: string | null): void; setVisible(v: boolean): void; readonly shown: boolean; readonly roster: { show(on: boolean): void } };
  readonly session: { readonly local: boolean; readonly transport: unknown };
  readonly social: { list(): unknown[] };
  readonly cfg: { settings: Settings; canSave?: boolean; noSave?: string };
  readonly rpg?: RpgMirror;
  readonly worldName: string;
  readonly lastSave: number;
  readonly deathAt: [number, number, number, number] | null;
  applySettings(): void;
  save(): Promise<void>;
  quit(): Promise<void>;
  respawn(): void;
}

/** The menus in play: pause, settings, controls and the fall. Keeps `dead`, `open`, `pause()` and `escape()` for the
 *  game and the scripts that read them (WIRING 1.9). */
export interface GameMenu {
  readonly open: boolean;
  readonly dead: boolean;
  pause(): void;
  escape(): void;
  close(): void;
  death(cause: string, lost: number, at?: string): void;
}

type InPlay = 'pause' | 'settings' | 'controls' | 'fall';

export function createGameMenu(g: MenuGame): GameMenu {
  const host = makeHost();
  const st = {
    on: null as InPlay | null, opening: 0, saved: null as { text: string; ok: boolean } | null, failed: false, crew: false,
    fall: null as { by: string; lost: number; at: string; t: number } | null,
  };
  let uiNow: Ui | null = null;
  // the HUD's chat and friends' tags are drawn again over the fall's wash; the fall is built again when the HUD is
  const hudMarks = (): { n: Node; x: number; y: number }[] => host.root.tree('hud').filter((p) => p.n.id === 'chat' || /^tag\.\d+$/.test(p.n.id ?? '')).map((p) => ({ n: p.n, x: p.x, y: p.y }));
  // where the body fell comes in the step after the fall itself: the fall is built again when it does
  const marksRev = (): string => (st.on === 'fall' ? String(g.deathAt?.join()) + hudMarks().map((p) => `${p.n.id}@${p.x},${p.y}`).join(';') : '');
  const m = new Mounted('pause', (ui) => build(ui), marksRev, () => api.escape());
  const remote = (): boolean => !g.session.local;
  const where = (): string => {
    const t = g.session.transport as { url?: string };
    try { return t.url ? new URL(t.url).host : ''; } catch { return ''; }
  };
  // a slider dragged across its steps applies once it rests: the view's distance rebuilds the world's shell each time
  let applyT: ReturnType<typeof setTimeout> | null = null;
  const applied = (scale: boolean): void => {
    if (applyT) clearTimeout(applyT);
    applyT = setTimeout(() => { applyT = null; g.applySettings(); }, 150);
    if (scale) host.root.setScale(g.cfg.settings.uiScale || 'auto');
  };
  // The HUD is not drawn under the pause and its screens: its banner, prompt and toasts stood among the menu's lines. It
  // is drawn under the fall, whose friends' tags and chat stand over the wash.
  let hudWas: boolean | null = null;
  const hud = (on: InPlay | null): void => {
    const hide = on !== null && on !== 'fall';
    if (hide && hudWas === null) { hudWas = g.hud.shown; g.hud.setVisible(false); g.hud.setPrompt(null); }
    else if (!hide && hudWas !== null) { g.hud.setVisible(hudWas); hudWas = null; }
  };
  const show = (on: InPlay): void => {
    if (st.on !== on) st.opening++;
    st.on = on;
    hud(on);
    m.bump();
    if (host.menuOpen?.name !== 'pause') host.menu(m.menu());
  };
  const roster = (on: boolean): void => { if (st.crew !== on) { st.crew = on; g.hud.roster.show(on); } };
  /** Saves, then says when it was saved, or that it could not be. */
  const save = (): void => {
    st.saved = { text: tx('menu:saving'), ok: true };
    void g.save().then(() => {
      if (st.on !== 'pause' && st.on !== 'settings' && st.on !== 'controls') return;
      const ok = g.lastSave > Date.now() - 5000;
      st.failed = !ok;
      st.saved = ok ? { text: tx('menu:saved'), ok: true } : { text: tx('menu:save_late'), ok: false };
      m.bump();
    });
  };
  const build = (ui: Ui): Node => {
    uiNow = ui;
    if (st.on === 'settings') return settingsMenu(ui, g.cfg.settings, 'world', { applied, done: () => show('pause'), bump: () => m.bump() });
    if (st.on === 'controls') return controlsMenu(ui, 'world', st.opening, () => show('pause'), () => m.bump());
    if (st.on === 'fall') {
      const f = st.fall!, at = g.deathAt;
      const xz = at ? { x: Math.floor(at[1]), z: Math.floor(at[3]) } : null;
      return fallScreen({
        words: { title: tx('fall:title'), rise: tx('fall:rise'), leave: tx('ui.menus:leave'), leaveServer: tx('ui.menus:leave_server') },
        by: f.by,
        shed: f.lost > 0 ? `{lees} ${tx('ui.menus:shed', { n: count(f.lost) })}` : undefined,
        where: xz ? (f.lost > 0 ? tx('ui.menus:lie', xz) : tx('ui.menus:fell_at', xz)) : f.at,
        server: remote(), fellAt: f.t,
        over: hudMarks().map((p) => ({ ...p.n, x: p.x, y: p.y })),
        onRise: () => { if (!st.fall) return; st.fall = null; dead = false; g.respawn(); api.close(); },
        onLeave: () => { g.respawn(); void g.quit(); },
      }, ui);
    }
    // the pause
    const server = remote();
    const unsaved = g.cfg.canSave === false;
    const saved = server ? undefined : unsaved ? { text: noSaveText(g.cfg.noSave).pause, ok: false } : st.saved ?? undefined;
    const addr = server ? where() : '';
    const ag = audioGraphicsSummaryModel(g.cfg.settings);
    const status: PauseStatusSummary = {
      audioLine: ag.audioCompactLine,
      gfxLine: ag.graphics.summaryLine,
    };
    const bty = bountyQuickTrackerModel(g.rpg?.town);
    const bounties: PauseBountySummary | undefined = bty
      ? {
        headline: bty.headline,
        rows: bty.rows.map((r) => ({
          title: r.title,
          progress: r.progressLabel,
          ready: r.state === 'ready',
        })),
      }
      : undefined;
    return pauseScreen({
      words: {
        title: tx('menu:paused'), back: tx('ui.menus:resume'), settings: tx('menu:settings'), controls: tx('menu:controls'), crew: tx('ui.menus:crew'),
        leave: tx('ui.menus:leave'), leaveServer: tx('ui.menus:leave_server'), retry: tx('ui.menus:retry'), leaveUnsaved: tx('ui.menus:leave_unsaved'),
      },
      world: g.worldName, server, saved, opening: st.opening,
      alone: server ? undefined : tx('ui.menus:alone'),
      crew: server ? { place: addr ? tx('ui.menus:place', { name: g.worldName, address: addr }) : g.worldName, here: tx('ui.menus:here', { n: g.social.list().length }) } : undefined,
      status,
      bounties,
      onBack: () => api.close(),
      onSettings: () => { roster(false); show('settings'); },
      onControls: () => { roster(false); show('controls'); },
      onCrew: () => roster(!st.crew),
      onLeave: () => { roster(false); void g.quit(); },
      onRetry: unsaved ? undefined : () => { save(); m.bump(); },
    }, ui);
  };
  let dead = false;
  const api: GameMenu = {
    get open() { return st.on !== null; },
    get dead() { return dead; },
    pause() {
      if (dead) return;
      g.paused = true;
      st.saved = null; st.failed = false;
      show('pause');
      if (!remote() && g.cfg.canSave !== false) save();
      m.bump();
    },
    /** Escape: back out of settings or controls, or resume from the pause. Nothing at a fall. */
    escape() {
      if (st.on === 'fall') return;
      if (st.on === 'settings' || st.on === 'controls') show('pause');
      else api.close();
    },
    close() {
      if (st.on === null || dead) return;
      st.on = null;
      roster(false);
      hud(null);
      host.menu(null);
      // the host asks for the lock as the menu goes; a browser refuses it for about a second after Esc, and then the
      // game stays paused, saying so, until a press on the world takes it
      setTimeout(() => { if (st.on === null && g.paused && !g.input.locked) g.hud.setPrompt(tx('prompt:resume')); }, 300);
    },
    death(cause, lost, at = '') {
      dead = true;
      roster(false);
      st.fall = { by: cause, lost, at, t: uiNow?.t ?? host.root.t };
      show('fall');
      setTimeout(() => host.root.focusOn('btn:rise', false), 0);
    },
  };
  return api;
}

// ---- the title --------------------------------------------------------------------------------------------------------

export interface TitleOptions {
  settings: Settings;
  /** Play a world: one of the list, or a new one. */
  onPlay(w: WorldChoice): void;
  canSave: boolean;
  /** Why nothing will be saved, when it is true. */
  unsaved?: string;
  net: JoinMenu | null;
  build: string;
}

export interface TitleApi {
  /** The join screen. `why`: what the server or the page said of the last attempt. */
  join(why?: string): void;
  /** A join under way: what it is doing, and a way to give it up. */
  /** A join under way. `retry`: the attempt failed and the `n`th try is dialled in `ms`; the screen fills its strip to
   *  that moment. */
  status(text: string, cancel: () => void, retry?: { n: number; ms: number }): void;
  /** A wait with no door, or what went wrong: the world is open elsewhere, it could not be opened. */
  say(text: string): void;
  /** Takes the title down for good. */
  close(): void;
  readonly open: boolean;
}

type TitleOn = 'home' | 'worlds' | 'new' | 'join' | 'host' | 'status' | 'say' | 'settings' | 'controls';

/** A refusal from the page or the server as the join screen says it: the field it is about, and its words as they fit
 *  the line under that field. The server's sentences are the host's (src/net/host.ts); those too long for the line
 *  are said there in shorter words of the menus' own. */
function answerOf(why: string): ServerAnswer {
  if (why === tx('error:password')) return { ok: false, text: why, field: 'password' };
  if (why === tx('error:password_wait')) return { ok: false, text: tx('ui.menus:wait_minute'), field: 'password' };
  if (why === tx('error:name_taken')) return { ok: false, text: why, field: 'name' };
  if (why === tx('error:name_form')) return { ok: false, text: tx('ui.menus:name_form'), field: 'name' };
  if (why === tx('error:address')) return { ok: false, text: tx('ui.menus:address_bad'), field: 'address' };
  if (why === tx('error:no_address')) return { ok: false, text: tx('ui.menus:address_empty'), field: 'address' };
  return { ok: false, text: why };
}
/** The width of the line under a field. */
const NOTE_W = 198;

/** "level 14, 12 November, seed 4471": the level first, since it is what tells one world from another. */
function worldLine(w: WorldSummary): string {
  const d = new Date(w.played), year = d.getFullYear() !== new Date().getFullYear();
  const date = d.toLocaleDateString('en-GB', year ? { day: 'numeric', month: 'long', year: 'numeric' } : { day: 'numeric', month: 'long' });
  return tx('ui.menus:world_line', { n: w.level, date, seed: w.seedText });
}

/** Puts the page's keys through the root while the title is up: the game's own route is not there yet. A key typed into
 *  a field is the field's, as in play (keys.ts): the kit's input hands Enter, Tab and Esc to the root itself, and an
 *  arrow taken here moved the focus instead of the caret, and the letters typed after were not drawn. */
function titleKeys(host: PlayHost): () => void {
  const down = (e: KeyboardEvent): void => {
    const t = e.target as HTMLElement | null;
    if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA')) return;
    if (host.key(e)) { e.preventDefault(); e.stopImmediatePropagation(); }
  };
  window.addEventListener('keydown', down, true);
  return () => window.removeEventListener('keydown', down, true);
}

export function createTitle(host: PlayHost, o: TitleOptions): TitleApi {
  titled = true;
  // the live world behind the doors; a page that cannot draw it (no WebGL) keeps the ground tile
  let live: TitleWorld | null = null;
  try { live = new TitleWorld(o.settings.gfx); } catch (e) { console.warn('the title could not draw the world', e); }
  const net = o.net;
  let here = net?.here ?? null;
  const st = {
    on: 'home' as TitleOn, opening: 0,
    worlds: [] as WorldSummary[], chosen: 0, asking: false, elsewhere: new Set<string>(),
    name: tx('menu:name_default'), seed: '',
    address: net?.address || remembered(SERVER_KEY), joinName: savedName(), password: '', answer: undefined as ServerAnswer | undefined,
    wait: { text: '', cancel: null as (() => void) | null, door: '', retry: undefined as { n: number; at: number; ms: number } | undefined },
  };
  let open = true;
  const unkey = titleKeys(host);
  const go = (on: TitleOn): void => { if (st.on !== on) st.opening++; st.on = on; if (live) live.hidden = on !== 'home'; m.bump(); };
  const back = (): void => go('home');
  const refresh = async (): Promise<void> => {
    st.elsewhere.clear();
    st.worlds = o.canSave ? await listWorlds().catch(() => []) : [];
    st.chosen = Math.min(st.chosen, Math.max(0, st.worlds.length - 1));
    m.bump();
  };
  // The world is claimed and opened after the title is down (main.ts), which can take two seconds when another tab holds
  // it: the game's own loading screen says so meanwhile, and the game takes it over or a refusal takes it down.
  const play = (w: WorldChoice): void => { api.close(); loadingMenu().show(tx('error:step.open')); o.onPlay(w); };
  // A blank seed is drawn once, so that the ground shown beside the form is the ground made.
  let drawn = String(Math.floor(Math.random() * 1e9));
  const seedOf = (): { n: number; seedText: string } => {
    const seedText = st.seed.trim() || drawn;
    return { n: /^-?\d+$/.test(seedText) ? Number(seedText) | 0 : strSeed(seedText), seedText };
  };
  const create = (): void => {
    const { n, seedText } = seedOf();
    drawn = String(Math.floor(Math.random() * 1e9));
    play({ id: 'w' + Date.now().toString(36), name: st.name.trim() || tx('menu:name_default'), seed: n, seedText });
  };
  /** The seed's first ground for New world: the map's chart round where one comes up, 8 strides to the unit. */
  const ahead = { pic: new KeptPicture(126, 126), seed: NaN, place: '' };
  const preview = (): NonNullable<Parameters<typeof newWorldScreen>[0]['preview']> => {
    const { n } = seedOf();
    if (n !== ahead.seed) {
      ahead.seed = n;
      const cl = new Climate(n), [sx, sz] = findSpawn(cl);
      ahead.place = BIOMES[cl.biomeAt(sx, sz)]?.name ?? '';
      ahead.pic.begin(String(n), () => groundJob({ tones: TONES[0], kindAt: (x, z) => groundKind(0, n, cl, x, z) }, 126, 126, 8, sx, sz));
    }
    return { picture: ahead.pic, step: () => ahead.pic.step(4), label: tx('ui.menus:seed_ground'), place: ahead.place };
  };
  /**
   * A world's picture in the list: the chart's ground 30 units square round where it was made, 4 strides to the unit,
   * worked out whole the first time it is asked for (some 300 cells) and kept by seed. A side cut raised from the seed
   * alone was a sky band over two strips on every row.
   */
  const grounds = new Map<number, KeptPicture>();
  const groundOf = (n: number): KeptPicture => {
    let pic = grounds.get(n);
    if (!pic) {
      pic = new KeptPicture(30, 30);
      const cl = new Climate(n), [sx, sz] = findSpawn(cl);
      pic.begin(String(n), () => groundJob({ tones: TONES[0], kindAt: (x, z) => groundKind(0, n, cl, x, z) }, 30, 30, 4, sx, sz));
      for (let i = 0; i < 100 && !pic.done; i++) pic.step(50);
      grounds.set(n, pic);
    }
    return pic;
  };
  const del = async (i: number): Promise<void> => {
    const w = st.worlds[i];
    if (!w) return;
    st.asking = false; m.bump();
    const release = await claimWorld(w.id);
    if (!release) { st.elsewhere.add(w.id); m.bump(); return; }
    try { await deleteWorld(w.id); } finally { release(); }
    await refresh();
  };
  const join = (): void => {
    if (!net) return;
    const n = st.joinName.trim(), a = here ? '' : st.address.trim();
    // with Join disabled the lines under the fields say why; Enter does nothing more
    if (!here && serverUrl(a, location) === null) return;
    if (!NAME_RE.test(n)) { if (n) { st.answer = answerOf(tx('error:name_form')); m.bump(); } return; }
    remember(NAME_KEY, n);
    if (!here) remember(SERVER_KEY, a);
    const stop = net.onJoin({ address: a, name: n, password: st.password || undefined });
    api.status(tx('menu:join.connecting'), () => { stop(); api.join(); });
  };
  // over the world the mark and the doors keep the table's places (A1, A3)
  const behind = live ? { markY: 30, doorsY: 96 } : undefined;
  const build = (ui: Ui): Node => {
    switch (st.on) {
      case 'worlds': {
        const rows: WorldRow[] = st.worlds.map((w) => ({ key: w.id, name: w.name, seed: w.seed, ground: groundOf(w.seed), line: worldLine(w), openElsewhere: st.elsewhere.has(w.id) }));
        return worldsScreen({
          words: {
            title: tx('ui.menus:worlds'), play: tx('ui.menus:play'), newWorld: tx('menu:new_world'), delete: tx('menu:delete'), openElsewhere: tx('menu:other_tab'),
            back: tx('menu:back'), none: tx('ui.menus:no_world'), noneHow: tx('ui.menus:no_world_how'), ask: (n) => tx('ui.menus:delete_ask', { name: n }),
            undone: tx('ui.menus:undone'), sure: tx('menu:delete'), cancel: tx('menu:join.cancel'),
          },
          worlds: rows, chosen: st.chosen, asking: st.asking,
          onChoose: (i) => { st.chosen = i; st.asking = false; m.bump(); },
          onPlay: (i) => { const w = st.worlds[i]; if (w) play(w); },
          onNew: () => go('new'),
          onKeep: () => { st.asking = false; ui.focusOn('btn:delete', false); m.bump(); },
          onDelete: (i) => { if (!st.asking) { st.asking = true; m.bump(); return; } void del(i); },
          onBack: back,
        }, ui);
      }
      case 'new':
        return newWorldScreen({
          words: { title: tx('menu:new_world'), name: tx('menu:name_field'), seed: tx('ui.menus:seed'), seedEmpty: tx('menu:seed_field'), create: tx('menu:create'), back: tx('menu:back') },
          name: st.name, seed: st.seed, opening: st.opening, preview: preview(),
          onName: (t) => { const was = !!st.name.trim(); st.name = t; if (was !== !!t.trim()) m.bump(); },
          onSeed: (t) => { st.seed = t; m.bump(); },
          onCreate: () => { if (st.name.trim()) create(); },
          onBack: () => go('worlds'),
        }, ui);
      case 'host':
        return hostScreen({
          words: {
            title: tx('ui.menus:host'), run: tx('ui.menus:host_run'), command: tx('ui.menus:host_command'), at: tx('ui.menus:host_at'),
            address: tx('ui.menus:host_address'), note: tx('ui.menus:host_note'), join: tx('menu:join.server'), back: tx('menu:back'),
          },
          onJoin: () => api.join(),
          onBack: back,
        }, ui);
      case 'join': {
        const address = here ? null : st.address;
        const okAddress = here !== null || serverUrl(st.address, location) !== null;
        const hints: Partial<Record<JoinField, string>> = {};
        if (address !== null && !st.address.trim()) hints.address = tx('ui.menus:address_empty');
        else if (!okAddress) hints.address = tx('ui.menus:address_bad');
        if (!st.joinName) hints.name = tx('ui.menus:type_name');
        const answer = st.answer ?? (here ? { ok: true, text: tx('menu:join.players', { name: here.name, n: here.players, max: here.max }) } : undefined);
        return joinScreen({
          words: {
            title: tx('menu:join.head'), address: tx('menu:join.address'), addressHint: tx('menu:join.address_hint'), name: tx('menu:join.name'),
            password: here ? tx('menu:join.password') : tx('menu:join.password_maybe'), join: tx('menu:join.go'), back: tx('menu:back'),
            tryIn: (n) => tx('ui.menus:try_in', { n }), tryAgain: tx('ui.menus:try_again'),
          },
          address, name: st.joinName, password: st.password, askPassword: !here || here.password,
          ready: okAddress && NAME_RE.test(st.joinName.trim()), answer, hints, opening: st.opening,
          // a refusal stands until what it is about is changed: the field taking the focus, which tells its text again,
          // is no change
          onAddress: (t) => {
            if (t === st.address) return;
            const a = !!st.address.trim(), b = serverUrl(st.address, location) !== null;
            st.address = t;
            if (st.answer?.field === 'address') { st.answer = undefined; m.bump(); } else if (a !== !!t.trim() || b !== (serverUrl(t, location) !== null)) m.bump();
          },
          onName: (t) => {
            if (t === st.joinName) return;
            const was = NAME_RE.test(st.joinName.trim()), had = !!st.joinName;
            st.joinName = t;
            if (st.answer?.field === 'name') { st.answer = undefined; m.bump(); } else if (was !== NAME_RE.test(t.trim()) || had !== !!t) m.bump();
          },
          onPassword: (t) => { if (t === st.password) return; st.password = t; if (st.answer?.field === 'password') { st.answer = undefined; m.bump(); } },
          onJoin: join,
          onBack: back,
        }, ui);
      }
      case 'status': {
        // a retry fills the strip to the next try, and says which try that is
        const r = st.wait.retry;
        return loadingScreen({
          ...(r ? { done: (t: number) => Math.min(1, since(t, r.at, r.ms / 2000) / (r.ms / 1000)), stage: () => tx('ui.menus:try_n', { n: r.n }) } : {}),
          doing: () => st.wait.text,
          door: st.wait.cancel ? { id: st.wait.door ? 'btn:back' : 'btn:cancel', label: st.wait.door || tx('menu:join.cancel'), onPress: st.wait.cancel } : undefined,
          onGiveUp: st.wait.cancel ?? undefined,
        }, ui);
      }
      case 'say':
        return loadingScreen({ doing: () => st.wait.text }, ui);
      case 'settings':
        return settingsMenu(ui, o.settings, 'ground', { applied: (scale) => { if (scale) host.root.setScale(o.settings.uiScale || 'auto'); }, done: back, bump: () => m.bump() });
      case 'controls':
        return controlsMenu(ui, 'ground', st.opening, back, () => m.bump());
      default:
        return titleScreen({
          // on a page a server served, the world is already hosted: Join has its row alone
          words: { worlds: tx('ui.menus:worlds'), join: here ? tx('menu:join.here', { name: here.name }) : tx('menu:join.server'), settings: tx('menu:settings'), controls: tx('menu:controls'), host: here ? undefined : tx('ui.menus:host') },
          build: o.build, unsaved: o.canSave ? undefined : o.unsaved, behind,
          onWorlds: () => { void refresh().then(() => go('worlds')); },
          onJoin: () => api.join(),
          onHost: here ? undefined : () => go('host'),
          onSettings: () => go('settings'),
          onControls: () => go('controls'),
        }, ui);
    }
  };
  const m = new Mounted('title', build, () => st.on, () => {
    // Esc where a screen did not take it: back to the title from any screen under it
    if (st.on === 'status') st.wait.cancel?.();
    else if (st.on !== 'home' && st.on !== 'say') back();
  });
  host.menu(m.menu());
  const api: TitleApi = {
    get open() { return open; },
    join(why = '') {
      if (!net) return;
      const answer = why ? answerOf(why) : undefined;
      // a refusal of the whole join too long for the line under a field is said whole on a screen of its own, with the
      // way back to the join screen
      if (answer && !answer.field && measure(answer.text) > NOTE_W) {
        st.answer = undefined;
        st.wait = { text: why, cancel: () => { st.opening++; go('join'); }, door: tx('menu:back'), retry: undefined };
        go('status');
        return;
      }
      if (answer?.field === 'password' && here && !here.password) here = { ...here, password: true };
      st.answer = answer;
      st.opening++;
      go('join');
      if (here && net?.refresh) void net.refresh().then((fresh) => {
        if (!open || !fresh) return;
        const needPass = !here?.password && fresh.password;
        here = fresh;
        if (needPass) st.opening++;
        m.bump();
      });
    },
    // the strip's clock is the interface's, so a picture and the frame the grid check models agree
    status(text, cancel, retry) { st.wait = { text, cancel, door: '', retry: retry ? { ...retry, at: host.root.t } : undefined }; go('status'); },
    say(text) { st.wait = { text, cancel: null, door: '', retry: undefined }; go('say'); },
    close() {
      if (!open) return;
      open = false;
      unkey();
      live?.dispose();
      live = null;
      host.menu(null);
    },
  };
  if (net?.open) api.join();
  // a script photographs the title once the world behind it is drawn
  const page = window as unknown as { T?: Record<string, unknown> };
  (page.T ??= {}).titleWorld = { ready: () => live?.ready() ?? true };
  return api;
}

/** A title was put up on this page: what is said after it has the way back to it. */
let titled = false;

/** A wait or a refusal before any title or world is up: the storage held by another tab, a world that would not open.
 *  After a title (a world open in another tab, or one that would not open) it has "Back to the title", and Esc does
 *  the same: the title is gone by then, and without a door only a reload got out. The way back is a fresh page, as
 *  from a server lost for good, since the title is made once by main.ts. */
export function sayMenu(host: PlayHost, text: string): { close(): void } {
  host.over('loading', null);
  const back = titled ? () => location.reload() : undefined;
  const door = back ? { id: 'btn:back', label: tx('menu:back_title'), onPress: back } : undefined;
  const m = new Mounted('title', (ui) => loadingScreen({ doing: () => text, door, onGiveUp: back }, ui), undefined, back);
  const unkey = back ? titleKeys(host) : () => {};
  host.menu(m.menu());
  return { close: () => { unkey(); if (host.menuOpen?.name === 'title') host.menu(null); } };
}
