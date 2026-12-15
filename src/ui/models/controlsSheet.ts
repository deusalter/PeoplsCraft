// Pure view-models for the categorized Controls Reference Sheet, Audio & Graphics Mixer Summary,
// and Town Bounty Board Quick-Tracker. Zero DOM or Three.js dependencies.
import type { RpgMirror } from '../../client/rpg';
import { type Slots, hasText, tx } from '../../core/text';
import { bountyOf } from '../../data/bounties';

// ---- shared text helpers (sweep-safe: tokens only, display prose lives in docs/world/play/text) ----

function capWord(token: string): string {
  return token.length > 0 ? token[0].toUpperCase() + token.slice(1) : token;
}

function titleWords(token: string): string {
  return token.split('_').map(capWord).join(' ');
}

function textOr(key: string, fallback: string, slots?: Slots): string {
  return hasText(key) ? tx(key, slots) : fallback;
}

function clamp01(value: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(1, value));
}

// ---- 1. Categorized Controls Reference Sheet -------------------------------------------------------

export type ControlCategoryId = 'movement' | 'combat' | 'world';
export const CONTROL_CATEGORIES: readonly ControlCategoryId[] = ['movement', 'combat', 'world'] as const;

export type ControlCap = string | { readonly mouse: 'left' | 'right' | 'middle' };

export interface ControlEntry {
  readonly id: string;
  readonly category: ControlCategoryId;
  readonly caps: readonly ControlCap[];
  readonly label: string;
  readonly detail: string;
  readonly fixed?: boolean;
}

export interface ControlCategorySummary {
  readonly id: ControlCategoryId;
  readonly label: string;
  readonly shortLabel: string;
  readonly count: number;
  readonly entries: readonly ControlEntry[];
}

export interface ControlsSheetModel {
  readonly categories: readonly ControlCategorySummary[];
  readonly activeCategory: ControlCategoryId;
  readonly entries: readonly ControlEntry[];
  readonly left: readonly ControlEntry[];
  readonly right: readonly ControlEntry[];
  readonly totalCount: number;
}

interface ControlSpec {
  readonly id: string;
  readonly category: ControlCategoryId;
  readonly caps: readonly ControlCap[];
  readonly fixed?: boolean;
}

const CTRL_CAP = capWord('ctrl');
const ESC_CAP = capWord('esc');

const CONTROL_SPECS: readonly ControlSpec[] = [
  // movement (10 entries: 5 left / 5 right)
  { id: 'move', category: 'movement', caps: ['W', 'A', 'S', 'D'] },
  { id: 'jump_glide', category: 'movement', caps: ['Space'] },
  { id: 'sprint', category: 'movement', caps: [CTRL_CAP, 'R'] },
  { id: 'sneak_slide', category: 'movement', caps: ['Shift'] },
  { id: 'dash', category: 'movement', caps: ['C'] },
  { id: 'grapple', category: 'movement', caps: ['F'] },
  { id: 'dive_slam', category: 'movement', caps: ['X'] },
  { id: 'updraft', category: 'movement', caps: ['Space'] },
  { id: 'mount', category: 'movement', caps: ['Z'] },
  { id: 'zipline', category: 'movement', caps: [{ mouse: 'right' }] },

  // combat (9 entries: 5 left / 4 right)
  { id: 'light_combo', category: 'combat', caps: [{ mouse: 'left' }] },
  { id: 'heavy_art', category: 'combat', caps: [{ mouse: 'right' }] },
  { id: 'parry', category: 'combat', caps: ['V'] },
  { id: 'skill_cast', category: 'combat', caps: ['B'] },
  { id: 'skill_cycle', category: 'combat', caps: ['N'] },
  { id: 'resonance_ult', category: 'combat', caps: ['R', 'R'] },
  { id: 'flask_salve', category: 'combat', caps: ['H'] },
  { id: 'hotbar', category: 'combat', caps: ['1-9'], fixed: true },
  { id: 'drop', category: 'combat', caps: ['Q'] },

  // world (10 entries: 5 left / 5 right)
  { id: 'interact', category: 'world', caps: [{ mouse: 'right' }] },
  { id: 'pack_craft', category: 'world', caps: ['E'] },
  { id: 'journal', category: 'world', caps: ['G'] },
  { id: 'world_map', category: 'world', caps: ['M'] },
  { id: 'codex', category: 'world', caps: ['K'] },
  { id: 'skills_tree', category: 'world', caps: ['J'] },
  { id: 'pick_block', category: 'world', caps: [{ mouse: 'middle' }] },
  { id: 'chat_cmd', category: 'world', caps: ['T'] },
  { id: 'roster_ping', category: 'world', caps: ['Tab', 'P'] },
  { id: 'pause_hud', category: 'world', caps: [ESC_CAP], fixed: true },
];

function resolveControlEntry(spec: ControlSpec): ControlEntry {
  const label = textOr('ui.menus:ctl.' + spec.id, titleWords(spec.id));
  const detail = textOr('ui.menus:ctl_d.' + spec.id, '');
  return spec.fixed
    ? { id: spec.id, category: spec.category, caps: spec.caps, label, detail, fixed: true }
    : { id: spec.id, category: spec.category, caps: spec.caps, label, detail };
}

/** Resolve every control binding entry across all categories in display order. */
export function allControlEntries(): readonly ControlEntry[] {
  return CONTROL_SPECS.map(resolveControlEntry);
}

/** Resolve all control binding entries belonging to one category. */
export function entriesForCategory(cat: ControlCategoryId): readonly ControlEntry[] {
  return CONTROL_SPECS.filter((spec) => spec.category === cat).map(resolveControlEntry);
}

/** Build the categorized Controls Reference Sheet model for the selected tab. */
export function controlsSheetModel(activeCategory: ControlCategoryId = 'movement'): ControlsSheetModel {
  const active: ControlCategoryId = CONTROL_CATEGORIES.includes(activeCategory) ? activeCategory : 'movement';
  const categories: ControlCategorySummary[] = CONTROL_CATEGORIES.map((id) => {
    const entries = entriesForCategory(id);
    return {
      id,
      label: textOr('ui.menus:ctl_cat.' + id, titleWords(id)),
      shortLabel: textOr('ui.menus:ctl_tab.' + id, titleWords(id)),
      count: entries.length,
      entries,
    };
  });

  const current = categories.find((c) => c.id === active) ?? categories[0];
  const entries = current.entries;
  const split = Math.ceil(entries.length / 2);
  const totalCount = categories.reduce((sum, c) => sum + c.count, 0);

  return {
    categories,
    activeCategory: active,
    entries,
    left: entries.slice(0, split),
    right: entries.slice(split),
    totalCount,
  };
}

// ---- 2. Audio & Graphics Mixer Summary Model -------------------------------------------------------

export interface MixerSettingsInput {
  readonly preset: string;
  readonly master?: number;
  readonly sfx: number;
  readonly music: number;
  readonly gfx: {
    readonly renderDist: number;
    readonly fov: number;
    readonly scale: number;
    readonly aniso?: number;
    readonly shadows?: boolean;
    readonly bloom?: boolean;
    readonly msaa?: boolean;
    readonly fxaa?: boolean;
    readonly tonemap?: boolean;
    readonly clouds?: boolean;
    readonly sway?: boolean;
    readonly vignette?: boolean;
    readonly autoScale?: boolean;
    readonly adapt?: boolean;
  };
}

export interface AudioMixerBar {
  readonly key: 'master' | 'ost' | 'sfx';
  readonly label: string;
  readonly fraction: number;
  readonly tenths: number;
  readonly percent: number;
  readonly muted: boolean;
  readonly readout: string;
}

export interface GraphicsSummaryModel {
  readonly presetKey: string;
  readonly presetLabel: string;
  readonly renderDist: number;
  readonly fov: number;
  readonly resolutionPct: number;
  readonly anisoLabel: string;
  readonly activeEffects: number;
  readonly totalEffects: number;
  readonly summaryLine: string;
  readonly detailLine: string;
}

export interface AudioGraphicsSummaryModel {
  readonly audio: readonly AudioMixerBar[];
  readonly graphics: GraphicsSummaryModel;
  readonly audioCompactLine: string;
}

function makeAudioBar(
  key: 'master' | 'ost' | 'sfx',
  label: string,
  rawFraction: number,
  offLabel: string,
): AudioMixerBar {
  const fraction = clamp01(rawFraction);
  const tenths = Math.round(fraction * 10);
  const percent = Math.round(fraction * 100);
  const muted = percent <= 0;
  return {
    key,
    label,
    fraction,
    tenths,
    percent,
    muted,
    readout: muted ? offLabel : `${percent}%`,
  };
}

/** Build the pure Audio & Graphics mixer summary model from current user settings. */
export function audioGraphicsSummaryModel(s: MixerSettingsInput): AudioGraphicsSummaryModel {
  const offLabel = textOr('menu:off', capWord('off'));
  const sfxFrac = clamp01(s.sfx);
  const ostFrac = clamp01(s.music);
  const masterFrac =
    s.master !== undefined && Number.isFinite(s.master)
      ? clamp01(s.master)
      : sfxFrac > 0 || ostFrac > 0
        ? 1
        : 0;

  const masterBar = makeAudioBar('master', textOr('ui.menus:mix_master', capWord('master')), masterFrac, offLabel);
  const ostBar = makeAudioBar('ost', textOr('ui.menus:mix_ost', 'ost'.toUpperCase()), ostFrac, offLabel);
  const sfxBar = makeAudioBar('sfx', textOr('ui.menus:mix_sfx', 'sfx'.toUpperCase()), sfxFrac, offLabel);

  const presetKey = s.preset || 'custom';
  const knownPreset = presetKey === 'low' || presetKey === 'medium' || presetKey === 'high';
  const presetLabel = knownPreset
    ? textOr('menu:preset.' + presetKey, capWord(presetKey))
    : textOr('ui.menus:preset_own', capWord('own'));

  const renderDist = Math.max(0, Math.round(Number.isFinite(s.gfx.renderDist) ? s.gfx.renderDist : 0));
  const fov = Math.max(0, Math.round(Number.isFinite(s.gfx.fov) ? s.gfx.fov : 0));
  const resolutionPct = Math.max(0, Math.round((Number.isFinite(s.gfx.scale) ? s.gfx.scale : 1) * 100));
  const aniso =
    typeof s.gfx.aniso === 'number' && Number.isFinite(s.gfx.aniso)
      ? Math.max(1, Math.round(s.gfx.aniso))
      : 1;
  const anisoLabel = aniso <= 1 ? offLabel : textOr('menu:unit.times', `${aniso}x`, { n: aniso });

  const effectFlags = [
    s.gfx.shadows,
    s.gfx.bloom,
    s.gfx.msaa,
    s.gfx.fxaa,
    s.gfx.tonemap,
    s.gfx.clouds,
    s.gfx.sway,
    s.gfx.vignette,
  ];
  const totalEffects = effectFlags.length;
  const activeEffects = effectFlags.reduce<number>((sum, enabled) => sum + (enabled ? 1 : 0), 0);

  const summaryLine = textOr(
    'ui.menus:gfx_summary',
    `${presetLabel}, ${renderDist}, ${fov}`,
    { preset: presetLabel, dist: String(renderDist), fov: String(fov) },
  );
  const detailLine = textOr(
    'ui.menus:gfx_detail',
    `${resolutionPct}%, ${activeEffects}/${totalEffects}`,
    { res: String(resolutionPct), fx: String(activeEffects), total: String(totalEffects) },
  );
  const audioCompactLine = textOr(
    'ui.menus:mix_compact',
    `${masterBar.readout} / ${ostBar.readout} / ${sfxBar.readout}`,
    { m: masterBar.readout, o: ostBar.readout, s: sfxBar.readout },
  );

  return {
    audio: [masterBar, ostBar, sfxBar],
    graphics: {
      presetKey,
      presetLabel,
      renderDist,
      fov,
      resolutionPct,
      anisoLabel,
      activeEffects,
      totalEffects,
      summaryLine,
      detailLine,
    },
    audioCompactLine,
  };
}

// ---- 3. Town Bounty Board Quick-Tracker Model ------------------------------------------------------

export type BountyQuickState = 'offered' | 'active' | 'ready' | 'claimed';

export interface BountyTrackerRow {
  readonly id: string;
  readonly title: string;
  readonly state: BountyQuickState;
  readonly progress: number;
  readonly need: number;
  readonly pct: number;
  readonly progressLabel: string;
}

export interface BountyQuickTrackerModel {
  readonly rank: number;
  readonly housed: number;
  readonly activeCount: number;
  readonly readyCount: number;
  readonly totalCount: number;
  readonly headline: string;
  readonly rows: readonly BountyTrackerRow[];
}

const BOUNTY_STATES: readonly BountyQuickState[] = ['offered', 'active', 'ready', 'claimed'] as const;

const BOUNTY_PRIORITY: Readonly<Record<BountyQuickState, number>> = {
  ready: 0,
  active: 1,
  offered: 2,
  claimed: 3,
};

const COMPACT_BOUNTY_LIMIT = 2;

function resolveBountyTitle(id: string): string {
  const titleKey = 'ui.books:bty_t.' + id;
  if (hasText(titleKey)) return tx(titleKey);
  const altKey = 'ui.books:bty.' + id;
  if (hasText(altKey)) return tx(altKey);
  return id;
}

/** Build the compact Town Bounty Board quick-tracker model for the Pause screen. */
export function bountyQuickTrackerModel(
  town: RpgMirror['town'] | null | undefined,
): BountyQuickTrackerModel | null {
  if (!town || !town.bounties?.length) return null;

  const rank = Math.max(1, Math.floor(Number.isFinite(town.rank) ? town.rank : 1));
  const housed = Math.max(0, Math.floor(Number.isFinite(town.housed) ? town.housed : 0));
  const readyLabel = textOr('ui.menus:bty_ready', capWord('ready'));

  let activeCount = 0;
  let readyCount = 0;

  const mapped: BountyTrackerRow[] = town.bounties.map(([id, stNum, prog, wireNeed]) => {
    const stateIndex = Number.isFinite(stNum) ? Math.max(0, Math.min(BOUNTY_STATES.length - 1, Math.trunc(stNum))) : 0;
    const state = BOUNTY_STATES[stateIndex] ?? 'offered';
    if (state === 'active') activeCount++;
    else if (state === 'ready') readyCount++;

    const def = bountyOf(id);
    const rawNeed = def?.need ?? wireNeed;
    const need = Math.max(1, Number.isFinite(rawNeed) ? Math.trunc(rawNeed) : 1);
    const rawProg = Number.isFinite(prog) ? Math.max(0, Math.trunc(prog)) : 0;
    const progress = state === 'ready' || state === 'claimed' ? need : Math.min(need, rawProg);
    const pct = state === 'ready' || state === 'claimed' ? 100 : Math.max(0, Math.min(100, Math.round((progress / need) * 100)));
    const progressLabel = state === 'ready' ? readyLabel : `${progress}/${need}`;

    return {
      id,
      title: resolveBountyTitle(id),
      state,
      progress,
      need,
      pct,
      progressLabel,
    };
  });

  const totalCount = mapped.length;
  const rows = [...mapped]
    .sort((a, b) => BOUNTY_PRIORITY[a.state] - BOUNTY_PRIORITY[b.state])
    .slice(0, COMPACT_BOUNTY_LIMIT);

  let headline: string;
  if (readyCount > 0) {
    headline = textOr('ui.menus:bty_head_ready', `R${rank}: ${readyCount}`, {
      rank: String(rank),
      ready: String(readyCount),
    });
  } else if (activeCount > 0) {
    headline = textOr('ui.menus:bty_head_active', `R${rank}: ${activeCount}`, {
      rank: String(rank),
      active: String(activeCount),
    });
  } else {
    headline = textOr('ui.menus:bty_head_open', `R${rank}: ${totalCount}`, {
      rank: String(rank),
      n: String(totalCount),
    });
  }

  return {
    rank,
    housed,
    activeCount,
    readyCount,
    totalCount,
    headline,
    rows,
  };
}
