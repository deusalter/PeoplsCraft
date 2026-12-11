// Milestone C16 QA Tests:
// 1. JukeboxModel (all 22 procedural OST tracks, 4 realms: sanctuary 3 / wilds 3 / trials 6 / domains 10,
//    starter vs endgame unlocks, sky_citadel / crucible_trial / boss_void_p2 BPMs, kala_nasa alias,
//    Auto Mood vs Pinned Track vs Muted, callbacks, and strict pixel-font safety: ASCII + Ā ā ī ū,
//    zero ś, zero °, zero #, zero emoji, zero tofu).
// 2. PhotoModeModel & Studio Store (4 atmosphere presets, 4 FOV options 50/62/75/85 with pure ASCII
//    fovLabel, Show HUD / Clean Frame, Free Orbit, Pause Frame, monotonic getStudioRev & resetStudioState).
// 3. Interactive Journal Atlas <-> Studio Spread Audit (320x240, 400x240, 427x240, 480x270):
//    SECTIONS.length === 5, AWAKENING_SPREADS === 7, jr.atlas.studio & jr.town.studio transitions,
//    jk.mode.* pills, all 4 realm tabs (jk.cat.*), scrolling jk.down/jk.up through all 10 domain tracks,
//    row selection (jk.row.0..5), jk.btn.mode & jk.btn.pin, zero overlaps, zero bounds violations, zero tofu.
// 4. Interactive Photo Studio Controls Audit (320x240, 400x240, 427x240, 480x270):
//    all 4 atmosphere presets (jk.pre.*), all 4 FOV buttons (jk.fov.50..85), all 3 framing toggles
//    (jk.tog.hud, jk.tog.orbit, jk.tog.pause), state updates, zero overlaps, zero bounds violations, zero tofu.
import assert from 'node:assert/strict';
import test from 'node:test';
import { tx } from '../../src/core/text';
import { TAB_MARKS } from '../../src/ui/kit/art/icons';
import { type Face, SMALL, TEXT, tokens } from '../../src/ui/kit/font/face';
import type { KeyEv, Live, Node, PointerEv, Ui } from '../../src/ui/kit/node';
import type { Colour } from '../../src/ui/kit/palette';
import { PAGE_BOTTOM, PAGE_TEXT } from '../../src/ui/kit/parts/book';
import { layout } from '../../src/ui/kit/scale';
import {
  type AtlasSpreadView,
  type AtlasSpreadWords,
} from '../../src/ui/kit/screens/books/atlas';
import { AWAKENING_SPREADS } from '../../src/ui/kit/screens/books/awakening';
import {
  type JournalView,
  type JournalWords,
  SECTIONS,
  type StandingMode,
  journalScreen,
} from '../../src/ui/kit/screens/books/journal';
import {
  JUKEBOX_LIST_VISIBLE,
  JUKEBOX_REALM_KEYS,
  type JukeboxPhotoView,
  type JukeboxPhotoWords,
  type JukeboxPlaybackModeKey,
  type JukeboxRealmKey,
  type JukeboxTrackRowView,
  PHOTO_FOV_KEYS,
  PHOTO_PRESET_KEYS,
  type PhotoFovKey,
  type PhotoPresetKey,
  jukeboxPhotoPages,
} from '../../src/ui/kit/screens/books/jukebox';
import {
  type TownRosterSpreadView,
  type TownRosterSpreadWords,
} from '../../src/ui/kit/screens/books/town';
import { GridSurface, type Icon, WORLD } from '../../src/ui/kit/surface';
import {
  JUKEBOX_REALMS,
  JUKEBOX_TRACK_IDS,
  type JukeboxModel,
  type JukeboxPlaybackMode,
  type JukeboxRealm,
  type JukeboxTrackId,
  PHOTO_FOV_OPTIONS,
  PHOTO_PRESET_IDS,
  type PhotoFov,
  type PhotoModeModel,
  type PhotoPresetId,
  cycleJukeboxPlaybackMode,
  getJukeboxState,
  getPhotoModeState,
  getStudioRev,
  jukeboxModel,
  normalizeJukeboxTrackId,
  photoModeModel,
  resetStudioState,
  setJukeboxPinnedTrack,
  setJukeboxPlaybackMode,
  setPhotoFov,
  setPhotoPreset,
  toggleJukeboxAutoMood,
  togglePhotoCleanFrame,
  togglePhotoFreeOrbit,
  togglePhotoPausedFrame,
} from '../../src/ui/models/jukeboxPhoto';
import { waystoneTravelModel } from '../../src/ui/models/waystoneTravel';

const LIVE_IDLE: Live = { hover: false, down: false, focus: false, t: 1.5 };
const LIVE_HOVER: Live = { hover: true, down: false, focus: false, t: 1.5 };
const PAGE_W = PAGE_TEXT.w;
const PAGE_H = PAGE_BOTTOM - PAGE_TEXT.top;

const ALL_VIEWPORTS: readonly (readonly [number, number])[] = [
  [320, 240],
  [400, 240],
  [427, 240],
  [480, 270],
];

interface AbsNode {
  node: Node;
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

function lookupIcon(key: string): Icon | null {
  if (key.startsWith('mark:')) return TAB_MARKS[key.slice(5)] ?? null;
  return null;
}

function makeUi(w: number, h: number): Ui {
  const scrolls = new Map<string, number>();
  let focusedId: string | null = null;
  return {
    layout: layout(w, h, 1),
    w,
    h,
    t: 1.5,
    held: null,
    scroll: (id) => scrolls.get(id) ?? 0,
    setScroll: (id, v) => {
      scrolls.set(id, v);
    },
    field: () => undefined,
    focused: () => focusedId,
    focusOn(id) {
      focusedId = id;
    },
    refuse() {},
    cue() {},
    invalidate() {},
    wake() {},
  };
}

function pointerEv(x = 4, y = 4, button = 0): PointerEv {
  return { x, y, gx: x, gy: y, button, shift: false, ctrl: false, alt: false, double: false };
}

function keyEv(key: string): KeyEv {
  return { key, code: key, shift: false, ctrl: false, alt: false, repeat: false };
}

function activateNode(n: Node): void {
  const ev = pointerEv();
  if (n.on?.click) n.on.click(ev);
  else if (n.on?.down) n.on.down(ev);
}

function collectAbsNodes(node: Node, ox = 0, oy = 0, out: AbsNode[] = []): AbsNode[] {
  const x = ox + node.x;
  const y = oy + node.y;
  out.push({ node, id: node.id ?? '', x, y, w: node.w, h: node.h });
  for (const k of node.kids ?? []) collectAbsNodes(k, x, y, out);
  return out;
}

function rectsOverlap(a: Rect, b: Rect): boolean {
  return a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
}

function paintTree(node: Node, surf: GridSurface, live: Live = LIVE_IDLE): void {
  surf.translate(node.x, node.y);
  node.paint?.(surf, live);
  if (node.kids?.length) {
    if (node.clip) surf.clip(0, 0, node.w, node.h);
    for (const k of node.kids) paintTree(k, surf, live);
    if (node.clip) surf.unclip();
  }
  surf.translate(-node.x, -node.y);
}

function countPaintedPixels(surf: GridSurface): number {
  let count = 0;
  for (let i = 0; i < surf.cells.length; i++) {
    if (surf.cells[i] !== WORLD) count++;
  }
  return count;
}

/**
 * Strict pixel-font safety check for Jukebox & Photo Studio display strings:
 * ONLY ASCII + Ā ā ī ū, zero ś, zero °, zero #, zero …, zero ·, zero emoji, zero tofu.
 */
function assertStudioPixelFontSafe(text: string, label: string, face: Face = TEXT): void {
  assert.ok(!text.includes('ś'), `${label}: forbidden glyph "ś" in ${JSON.stringify(text)}`);
  assert.ok(!text.includes('°'), `${label}: forbidden degree glyph "°" in ${JSON.stringify(text)}`);
  assert.ok(!text.includes('#'), `${label}: forbidden hash glyph "#" in ${JSON.stringify(text)}`);
  assert.ok(!text.includes('…'), `${label}: forbidden ellipsis glyph "…" in ${JSON.stringify(text)}`);
  assert.ok(!text.includes('·'), `${label}: forbidden middot glyph "·" in ${JSON.stringify(text)}`);
  assert.ok(
    /^[\x20-\x7e\u0100\u0101\u012b\u016b]*$/.test(text),
    `${label}: non-ASCII/non-macron glyph found in ${JSON.stringify(text)}`,
  );
  const bad = tokens(text, face).filter((tk) => tk.g === face.tofu);
  assert.equal(
    bad.length,
    0,
    `${label}: unsupported ${face.name} pixel-font glyph(s) [${bad.map((b) => JSON.stringify(b.src)).join(', ')}] in ${JSON.stringify(text)}`,
  );
}

const MACHINE_FIELDS = new Set([
  'id',
  'realm',
  'activeRealm',
  'playbackMode',
  'activeTrackId',
  'pinnedTrackId',
  'preset',
  'accent',
]);

function assertAllDisplayStringsSafe(value: unknown, path: string, propName?: string): void {
  if (propName && MACHINE_FIELDS.has(propName)) return;
  if (typeof value === 'string') {
    if (value.length > 0) assertStudioPixelFontSafe(value, path, TEXT);
    return;
  }
  if (Array.isArray(value)) {
    value.forEach((item, idx) => assertAllDisplayStringsSafe(item, `${path}[${idx}]`));
    return;
  }
  if (value && typeof value === 'object') {
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (typeof v === 'function') continue;
      assertAllDisplayStringsSafe(v, `${path}.${k}`, k);
    }
  }
}

/**
 * Auditing GridSurface that intercepts EVERY `s.text(...)` draw call across both
 * `TEXT` and `SMALL` faces so any tofu glyph or forbidden ś / ° / # fails immediately.
 */
function makeAuditingSurface(w: number, h: number, tag: string, glyphErrors: string[]): GridSurface {
  const surf = new GridSurface(w, h);
  surf.strict = true;
  surf.setIcons(lookupIcon);
  const origText = surf.text.bind(surf);
  surf.text = (str: string, x: number, y: number, c: Colour, shadow?: boolean, face?: Face): number => {
    const f = face ?? TEXT;
    const bad = tokens(str, f).filter((tk) => tk.g === f.tofu);
    if (bad.length > 0) {
      glyphErrors.push(
        `${tag}: tofu rendered in ${f.name} face [${bad.map((b) => JSON.stringify(b.src)).join(', ')}] for ${JSON.stringify(str)}`,
      );
    }
    if (str.includes('ś') || str.includes('°') || str.includes('#')) {
      glyphErrors.push(
        `${tag}: forbidden glyph (ś/°/#) rendered in ${f.name} face for ${JSON.stringify(str)}`,
      );
    }
    return origText(str, x, y, c, shadow, face);
  };
  return surf;
}

function extractBookPages(screen: Node): { left: Node[]; right: Node[] } {
  const bk = screen.kids?.find((k) => k.id === 'jr.book');
  assert.ok(bk, 'journalScreen contains jr.book');
  const leftBox = bk.kids?.find(
    (k) => k.x === PAGE_TEXT.left && k.y === PAGE_TEXT.top && k.w === PAGE_W && k.h === PAGE_H,
  );
  const rightBox = bk.kids?.find(
    (k) => k.x === PAGE_TEXT.right && k.y === PAGE_TEXT.top && k.w === PAGE_W && k.h === PAGE_H,
  );
  assert.ok(leftBox, 'jr.book contains left page container');
  assert.ok(rightBox, 'jr.book contains right page container');
  return { left: leftBox.kids ?? [], right: rightBox.kids ?? [] };
}

function checkPageNodesBoundsAndOverlaps(
  nodes: readonly Node[],
  tag: string,
  violations: string[],
): void {
  const checkSiblingGroup = (siblings: readonly Node[], scope: string, ox: number, oy: number) => {
    for (let i = 0; i < siblings.length; i++) {
      const a = siblings[i];
      const ax = ox + a.x;
      const ay = oy + a.y;
      const aLabel = a.id || `${scope}[${i}]`;

      if (
        !Number.isInteger(a.x) ||
        !Number.isInteger(a.y) ||
        !Number.isInteger(a.w) ||
        !Number.isInteger(a.h)
      ) {
        violations.push(`${tag}/${aLabel}: non-integer bounds (${a.x},${a.y},${a.w}x${a.h})`);
      }
      if (ax < 0 || ay < 0 || ax + a.w > PAGE_W || ay + a.h > PAGE_H) {
        violations.push(
          `${tag}/${aLabel}: out of page bounds [0..${PAGE_W}]x[0..${PAGE_H}] -> (${ax},${ay},${a.w}x${a.h})`,
        );
      }
      if (a.w <= 0 || a.h <= 0) continue;

      for (let j = i + 1; j < siblings.length; j++) {
        const b = siblings[j];
        if (b.w <= 0 || b.h <= 0) continue;
        const bx = ox + b.x;
        const by = oy + b.y;
        if (rectsOverlap({ x: ax, y: ay, w: a.w, h: a.h }, { x: bx, y: by, w: b.w, h: b.h })) {
          const bLabel = b.id || `${scope}[${j}]`;
          violations.push(
            `${tag}: sibling overlap ${aLabel} (${ax},${ay},${a.w}x${a.h}) vs ${bLabel} (${bx},${by},${b.w}x${b.h})`,
          );
        }
      }

      if (a.kids?.length) {
        checkSiblingGroup(a.kids, aLabel, ax, ay);
      }
    }
  };

  checkSiblingGroup(nodes, 'page', 0, 0);
}

// ============================================================================
// 1. JukeboxModel (22 Procedural OST Tracks, 4 Realms, Unlocks, Aliases & Modes)
// ============================================================================

test('jukeboxModel exposes all 22 OST tracks across 4 realms, progression unlocks, aliases, playback modes, callbacks & strict pixel-font safety', () => {
  resetStudioState();

  assert.deepEqual([...JUKEBOX_REALMS], ['sanctuary', 'wilds', 'trials', 'domains']);
  assert.deepEqual([...JUKEBOX_REALM_KEYS], [...JUKEBOX_REALMS]);
  assert.equal(JUKEBOX_TRACK_IDS.length, 22, 'JUKEBOX_TRACK_IDS lists all 22 OST tracks');
  assert.equal(new Set(JUKEBOX_TRACK_IDS).size, 22, 'all 22 JUKEBOX_TRACK_IDS are unique');

  // 1a. Alias & ID normalization
  assert.equal(normalizeJukeboxTrackId('kala_nasa'), 'boss_void_p2', 'kala_nasa normalizes to boss_void_p2');
  assert.equal(normalizeJukeboxTrackId('kala_nasa_p2'), 'boss_void_p2');
  assert.equal(normalizeJukeboxTrackId('kala_nasa_p1'), 'boss_void_p1');
  assert.equal(normalizeJukeboxTrackId('  boss_void_p2  '), 'boss_void_p2');
  assert.equal(normalizeJukeboxTrackId(''), null);
  assert.equal(normalizeJukeboxTrackId(null), null);
  assert.equal(normalizeJukeboxTrackId(undefined), null);
  assert.equal(normalizeJukeboxTrackId('unknown_track'), null);
  for (const id of JUKEBOX_TRACK_IDS) {
    assert.equal(normalizeJukeboxTrackId(id), id, `canonical track ID "${id}" round-trips`);
  }

  // 1b. Starter state (no flags, dim = 0): exact realm counts + starter unlock invariants
  const starter: JukeboxModel = jukeboxModel({
    flags: new Set<string>(),
    dim: 0,
    activeRealm: 'sanctuary',
    activeTrackId: 'overworld',
    pinnedTrackId: null,
    playbackMode: 'auto',
  });
  assert.equal(starter.activeRealm, 'sanctuary');
  assert.equal(starter.playbackMode, 'auto');
  assert.equal(starter.activeTrackId, 'overworld');
  assert.equal(starter.pinnedTrackId, null);
  assert.equal(starter.all.length, 22);
  assert.equal(starter.tracks.length, 3, 'sanctuary realm has 3 tracks');
  assert.equal(starter.counts.sanctuary, 3);
  assert.equal(starter.counts.wilds, 3);
  assert.equal(starter.counts.trials, 6);
  assert.equal(starter.counts.domains, 10);
  assert.equal(starter.counts.total, 22);
  assert.equal(starter.counts.unlocked, 1, 'only overworld is unlocked at fresh starter state');

  const starterById = new Map(starter.all.map((t) => [t.id, t]));
  assert.equal(starterById.get('overworld')!.unlocked, true, 'overworld unlocked at game start');
  assert.equal(starterById.get('overworld')!.playing, true, 'overworld actively playing in auto mode');
  assert.equal(starterById.get('sky_citadel')!.unlocked, false, 'sky_citadel locked at starter');
  assert.equal(starterById.get('sky_citadel')!.bpm, 116, 'sky_citadel BPM is 116');
  assert.equal(starterById.get('crucible_trial')!.unlocked, false, 'crucible_trial locked at starter');
  assert.equal(starterById.get('crucible_trial')!.bpm, 152, 'crucible_trial BPM is 152');
  assert.equal(starterById.get('boss_void_p1')!.unlocked, false, 'boss_void_p1 locked at starter');
  assert.equal(starterById.get('boss_void_p2')!.unlocked, false, 'boss_void_p2 locked at starter');
  assert.equal(starterById.get('boss_void_p2')!.bpm, 172, 'boss_void_p2 BPM is 172');

  // Verify each realm filter count
  const realmExpectedCounts: Record<JukeboxRealm, number> = {
    sanctuary: 3,
    wilds: 3,
    trials: 6,
    domains: 10,
  };
  for (const r of JUKEBOX_REALMS) {
    const rm = jukeboxModel({ flags: new Set<string>(), dim: 0, activeRealm: r });
    assert.equal(rm.activeRealm, r);
    assert.equal(rm.tracks.length, realmExpectedCounts[r], `realm "${r}" returns ${realmExpectedCounts[r]} tracks`);
    assert.ok(rm.tracks.every((t) => t.realm === r), `all filtered tracks match realm "${r}"`);
  }

  // 1c. Progression unlocks: dim: 2 -> sky_citadel, trial:meadow -> crucible_trial, boss:b_void -> boss_void_p2
  const skyUnlocked = jukeboxModel({ flags: new Set<string>(), dim: 2, activeRealm: 'sanctuary' });
  const skyMap = new Map(skyUnlocked.all.map((t) => [t.id, t]));
  assert.equal(skyMap.get('sky_citadel')!.unlocked, true, 'dim: 2 unlocks sky_citadel');
  assert.equal(skyMap.get('biome_sky')!.unlocked, true, 'dim: 2 unlocks biome_sky');
  assert.equal(skyMap.get('islands')!.unlocked, true, 'dim: 2 unlocks islands');
  assert.equal(skyMap.get('crucible_trial')!.unlocked, false, 'dim: 2 alone does not unlock crucible_trial');

  const trialUnlocked = jukeboxModel({ flags: new Set(['trial:meadow']), dim: 0, activeRealm: 'trials' });
  assert.equal(
    trialUnlocked.all.find((t) => t.id === 'crucible_trial')!.unlocked,
    true,
    'trial:meadow unlocks crucible_trial',
  );
  assert.equal(
    trialUnlocked.all.find((t) => t.id === 'boss_void_p2')!.unlocked,
    false,
    'trial:meadow does not unlock boss_void_p2',
  );

  const voidUnlocked = jukeboxModel({ flags: new Set(['boss:b_void']), dim: 0, activeRealm: 'domains' });
  assert.equal(
    voidUnlocked.all.find((t) => t.id === 'boss_void_p1')!.unlocked,
    true,
    'boss:b_void unlocks boss_void_p1',
  );
  assert.equal(
    voidUnlocked.all.find((t) => t.id === 'boss_void_p2')!.unlocked,
    true,
    'boss:b_void unlocks boss_void_p2',
  );

  // ost:all unlocks all 22 tracks
  const allUnlocked = jukeboxModel({ flags: new Set(['ost:all']), dim: 0, activeRealm: 'domains' });
  assert.equal(allUnlocked.counts.unlocked, 22, 'ost:all unlocks all 22 OST tracks');
  assert.ok(allUnlocked.all.every((t) => t.unlocked), 'every track reports unlocked under ost:all');

  // 1d. Playback modes: Auto Mood vs Pinned Track (with kala_nasa alias) vs Muted
  const pinnedModel = jukeboxModel({
    flags: new Set(['ost:all']),
    dim: 2,
    activeRealm: 'domains',
    activeTrackId: 'overworld',
    pinnedTrackId: 'kala_nasa',
    playbackMode: 'pinned',
  });
  assert.equal(pinnedModel.playbackMode, 'pinned');
  assert.equal(pinnedModel.pinnedTrackId, 'boss_void_p2');
  assert.equal(pinnedModel.activeTrackId, 'boss_void_p2', 'pinned mode overrides activeTrackId with pinned track');
  assert.equal(pinnedModel.all.find((t) => t.id === 'boss_void_p2')!.playing, true);
  assert.equal(pinnedModel.all.find((t) => t.id === 'boss_void_p2')!.pinned, true);
  assert.equal(pinnedModel.all.find((t) => t.id === 'overworld')!.playing, false);

  const mutedModel = jukeboxModel({
    flags: new Set(['ost:all']),
    dim: 2,
    activeRealm: 'domains',
    activeTrackId: 'boss_void_p2',
    pinnedTrackId: 'boss_void_p2',
    playbackMode: 'muted',
  });
  assert.equal(mutedModel.playbackMode, 'muted');
  assert.equal(mutedModel.activeTrackId, null, 'muted mode clears activeTrackId');
  assert.ok(mutedModel.all.every((t) => !t.playing), 'no track reports playing when muted');

  // 1e. Custom callbacks & default store-backed callbacks
  const picked: JukeboxTrackId[] = [];
  let toggledCount = 0;
  const withCallbacks = jukeboxModel({
    flags: new Set(['ost:all']),
    activeRealm: 'sanctuary',
    onSelectTrack: (id) => picked.push(id),
    onToggleAutoMood: () => {
      toggledCount++;
    },
  });
  withCallbacks.onSelectTrack('sky_citadel');
  withCallbacks.onToggleAutoMood();
  assert.deepEqual(picked, ['sky_citadel']);
  assert.equal(toggledCount, 1);

  const revBefore = getStudioRev();
  const storeBacked = jukeboxModel({ flags: new Set(['ost:all']) });
  storeBacked.onSelectTrack('boss_void_p2');
  assert.equal(getJukeboxState().playbackMode, 'pinned');
  assert.equal(getJukeboxState().pinnedTrackId, 'boss_void_p2');
  assert.ok(getStudioRev() > revBefore, 'default onSelectTrack updates studio store rev');
  storeBacked.onToggleAutoMood();
  assert.equal(getJukeboxState().playbackMode, 'auto', 'default onToggleAutoMood returns pinned -> auto');

  // 1f. Strict pixel-font safety across ALL 22 titles & scales (ASCII + Ā ā ī ū, zero ś / ° / # / emoji)
  let sawKalaNasaTitle = false;
  for (const t of allUnlocked.all) {
    assert.ok(t.title.length > 0, `${t.id}: non-empty title`);
    assert.ok(t.scale.length > 0, `${t.id}: non-empty scale`);
    assert.ok(t.bpm >= 60 && t.bpm <= 220, `${t.id}: plausible BPM (${t.bpm})`);
    assert.ok(t.energy > 0 && t.energy <= 1, `${t.id}: energy in (0,1]`);
    assertStudioPixelFontSafe(t.title, `jukebox.${t.id}.title`, TEXT);
    assertStudioPixelFontSafe(t.scale, `jukebox.${t.id}.scale`, TEXT);
    assertStudioPixelFontSafe(t.scale, `jukebox.${t.id}.scale(SMALL)`, SMALL);
    if (t.title.includes('Kāla-Nāsa')) sawKalaNasaTitle = true;
  }
  assert.equal(sawKalaNasaTitle, true, 'Domains OST catalogue includes pixel-font-safe Kāla-Nāsa title');
  assertAllDisplayStringsSafe(allUnlocked, 'jukeboxModel(allUnlocked)');
  resetStudioState();
});

// ============================================================================
// 2. PhotoModeModel & Studio Store (4 Presets, 4 FOVs, Framing Toggles, Rev)
// ============================================================================

test('photoModeModel & Studio Store manage all 4 presets, 4 FOVs, Clean Frame, Free Orbit, Pause Frame, rev & reset with strict pixel-font safety', () => {
  resetStudioState();

  assert.deepEqual([...PHOTO_PRESET_IDS], ['dawn_crest', 'solar_noon', 'twilight_rift', 'aurora_night']);
  assert.deepEqual([...PHOTO_PRESET_KEYS], [...PHOTO_PRESET_IDS]);
  assert.deepEqual([...PHOTO_FOV_OPTIONS], [50, 62, 75, 85]);
  assert.deepEqual([...PHOTO_FOV_KEYS], [...PHOTO_FOV_OPTIONS]);

  // 2a. Verify default Photo Mode snapshot & model
  const defState = getPhotoModeState();
  assert.equal(defState.preset, 'dawn_crest');
  assert.equal(defState.fov, 62);
  assert.equal(defState.cleanFrame, false);
  assert.equal(defState.freeOrbit, false);
  assert.equal(defState.pausedFrame, false);

  const defModel: PhotoModeModel = photoModeModel();
  assert.equal(defModel.preset, 'dawn_crest');
  assert.equal(defModel.presets.length, 4);
  assert.equal(defModel.fov, 62);
  assert.deepEqual([...defModel.fovOptions], [50, 62, 75, 85]);
  assert.equal(defModel.fovLabel, '62 deg');
  assert.equal(defModel.cleanFrame, false);
  assert.equal(defModel.hudLabel, 'Show HUD');
  assert.equal(defModel.freeOrbit, false);
  assert.equal(defModel.pausedFrame, false);

  // 2b. Verify every atmosphere preset
  for (const preId of PHOTO_PRESET_IDS) {
    const pm = photoModeModel({ preset: preId });
    assert.equal(pm.preset, preId);
    assert.equal(pm.presets.filter((p) => p.active).length, 1, `${preId}: exactly one preset active`);
    const active = pm.presets.find((p) => p.id === preId)!;
    assert.equal(active.active, true);
    assert.ok(active.label.length > 0, `${preId}: non-empty label`);
    assert.ok(active.shortLabel.length > 0, `${preId}: non-empty shortLabel`);
    assert.ok(active.clockFrac > 0 && active.clockFrac < 1, `${preId}: valid clockFrac`);
    assertStudioPixelFontSafe(active.label, `photo.preset.${preId}.label`, SMALL);
    assertStudioPixelFontSafe(active.shortLabel, `photo.preset.${preId}.shortLabel`, SMALL);
    assertAllDisplayStringsSafe(pm, `photoModeModel(${preId})`);
  }

  // 2c. Verify all 4 FOV options with pure ASCII fovLabel (zero °)
  for (const fov of PHOTO_FOV_OPTIONS) {
    const pm = photoModeModel({ fov });
    assert.equal(pm.fov, fov);
    assert.equal(pm.fovLabel, `${fov} deg`, `FOV ${fov} renders pure ASCII "${fov} deg"`);
    assert.ok(!pm.fovLabel.includes('°'), 'fovLabel never uses degree symbol °');
    assertStudioPixelFontSafe(pm.fovLabel, `photo.fov.${fov}`, SMALL);
  }

  // 2d. Verify Clean Frame / Show HUD, Free Orbit, Pause Frame labels & flags
  const framingOn = photoModeModel({
    preset: 'aurora_night',
    fov: 85,
    cleanFrame: true,
    freeOrbit: true,
    pausedFrame: true,
  });
  assert.equal(framingOn.cleanFrame, true);
  assert.equal(framingOn.hudLabel, 'Clean Frame');
  assert.equal(framingOn.freeOrbit, true);
  assert.equal(framingOn.pausedFrame, true);
  assertStudioPixelFontSafe(framingOn.hudLabel, 'photo.hudLabel(clean)', SMALL);
  assertAllDisplayStringsSafe(framingOn, 'photoModeModel(framingOn)');

  // 2e. Studio Store mutations, monotonic getStudioRev(), idempotent no-ops, and resetStudioState()
  let rev = getStudioRev();

  setPhotoPreset('aurora_night');
  assert.equal(getPhotoModeState().preset, 'aurora_night');
  assert.equal(getStudioRev(), ++rev, 'setPhotoPreset bumps studioRev');
  setPhotoPreset('aurora_night');
  assert.equal(getStudioRev(), rev, 'setting identical preset does not bump studioRev');

  setPhotoFov(85);
  assert.equal(getPhotoModeState().fov, 85);
  assert.equal(getStudioRev(), ++rev, 'setPhotoFov bumps studioRev');
  setPhotoFov(85);
  assert.equal(getStudioRev(), rev, 'setting identical fov does not bump studioRev');

  assert.equal(togglePhotoCleanFrame(), true);
  assert.equal(getPhotoModeState().cleanFrame, true);
  assert.equal(getStudioRev(), ++rev, 'togglePhotoCleanFrame bumps studioRev');

  assert.equal(togglePhotoFreeOrbit(), true);
  assert.equal(getPhotoModeState().freeOrbit, true);
  assert.equal(getStudioRev(), ++rev, 'togglePhotoFreeOrbit bumps studioRev');

  assert.equal(togglePhotoPausedFrame(), true);
  assert.equal(getPhotoModeState().pausedFrame, true);
  assert.equal(getStudioRev(), ++rev, 'togglePhotoPausedFrame bumps studioRev');

  // Jukebox store transitions
  setJukeboxPinnedTrack('boss_void_p2');
  assert.equal(getJukeboxState().playbackMode, 'pinned');
  assert.equal(getJukeboxState().pinnedTrackId, 'boss_void_p2');
  assert.equal(getStudioRev(), ++rev, 'setJukeboxPinnedTrack bumps studioRev');

  setJukeboxPlaybackMode('muted');
  assert.equal(getJukeboxState().playbackMode, 'muted');
  assert.equal(getStudioRev(), ++rev, 'setJukeboxPlaybackMode bumps studioRev');

  assert.equal(cycleJukeboxPlaybackMode(), 'auto');
  assert.equal(getStudioRev(), ++rev, 'cycleJukeboxPlaybackMode cycles muted -> auto');

  assert.equal(toggleJukeboxAutoMood(), 'pinned');
  assert.equal(getStudioRev(), ++rev, 'toggleJukeboxAutoMood switches auto -> pinned');

  setJukeboxPinnedTrack(null);
  assert.equal(getJukeboxState().pinnedTrackId, null);
  assert.equal(getJukeboxState().playbackMode, 'auto');
  assert.equal(getStudioRev(), ++rev, 'clearing pinned track returns to auto');

  // resetStudioState restores all defaults & bumps rev once
  resetStudioState();
  assert.equal(getStudioRev(), ++rev, 'resetStudioState bumps studioRev when dirty');
  assert.deepEqual(getJukeboxState(), { playbackMode: 'auto', pinnedTrackId: null });
  assert.deepEqual(getPhotoModeState(), {
    preset: 'dawn_crest',
    fov: 62,
    cleanFrame: false,
    freeOrbit: false,
    pausedFrame: false,
  });

  // Second reset is a clean no-op
  resetStudioState();
  assert.equal(getStudioRev(), rev, 'second resetStudioState is idempotent');
});

// ============================================================================
// Shared Journal Interactive Harness for Tests 3 & 4
// ============================================================================

const JOURNAL_WORDS: JournalWords = {
  tabs: ['Guide', 'Awakening', 'Asked', 'Standing', 'Crew'],
  asked: 'Asked',
  open: null,
  none: 'Nothing asked yet.',
  tonight: 'Tonight',
  standing: 'Standing',
  raised: 'Raised by',
  lowered: 'Lowered by',
  opens: 'Opens',
  crew: 'Crew',
  level: 'Lv',
  away: 'away',
  worn: 'Worn',
  said: 'Said',
  skills: 'Skills',
};

const ATLAS_WORDS: AtlasSpreadWords = {
  title: 'Atlas',
  standingTab: tx('ui.books:st_tab') || 'Standing',
  townTab: tx('ui.books:town_tab') || 'Town',
  atlasTab: tx('ui.books:atlas_tab') || 'Atlas',
  studioTab: tx('ui.books:jk_tab') || 'Music',
  groupLabels: {
    all: 'All',
    overworld: 'Ground',
    dungeons: 'Dng',
    hollow: 'Hollow',
    islands: 'Rift',
    domains: 'Domains',
  },
  hereTag: 'HERE',
  unlockedTag: 'OPEN',
  lockedTag: 'LOCKED',
  linkedTag: 'LINKED',
  bossSlainTag: 'SLAIN',
  bossLiveTag: 'ACTIVE',
  travelBtn: 'Fast Travel',
  travelLocked: 'Waystone Locked',
  emptyText: 'No destinations charted.',
};

const TOWN_WORDS: TownRosterSpreadWords = {
  title: 'Town',
  standingTab: tx('ui.books:st_tab') || 'Standing',
  townTab: tx('ui.books:town_tab') || 'Town',
  atlasTab: tx('ui.books:atlas_tab') || 'Atlas',
  studioTab: tx('ui.books:jk_tab') || 'Music',
  groupLabels: {
    all: 'All',
    housed: 'Housed',
    seeking: 'Seeking',
  },
  emptyText: 'No townsfolk found.',
};

const JUKEBOX_WORDS: JukeboxPhotoWords = {
  standingTab: tx('ui.books:st_tab') || 'Standing',
  townTab: tx('ui.books:town_tab') || 'Town',
  atlasTab: tx('ui.books:atlas_tab') || 'Atlas',
  studioTab: tx('ui.books:jk_tab') || 'Music',
  studioTitle: tx('ui.books:jk_studio_title') || 'Photo Studio',
  realmTabs: {
    sanctuary: tx('ui.books:jk_cat.sanctuary') || 'Haven',
    wilds: tx('ui.books:jk_cat.wilds') || 'Wilds',
    trials: tx('ui.books:jk_cat.trials') || 'Trials',
    domains: tx('ui.books:jk_cat.domains') || 'Domains',
  },
  realmHeads: {
    sanctuary: tx('ui.books:jk_head.sanctuary') || 'Sanctuary',
    wilds: tx('ui.books:jk_head.wilds') || 'Wilds',
    trials: tx('ui.books:jk_head.trials') || 'Trials',
    domains: tx('ui.books:jk_head.domains') || 'Domains',
  },
  presetHead: tx('ui.books:jk_preset_head') || 'Atmosphere',
  fovHead: tx('ui.books:jk_fov_head') || 'Field of View',
  frameHead: tx('ui.books:jk_frame_head') || 'Framing',
  freeOrbitLabel: tx('ui.books:jk_free_orbit') || 'Free Orbit',
  pauseFrameLabel: tx('ui.books:jk_pause_frame') || 'Pause Frame',
  pinBtnLabel: tx('ui.books:jk_btn_pin') || 'Play',
  pinnedBtnLabel: tx('ui.books:jk_btn_pinned') || 'Playing',
  emptyText: tx('ui.books:jk_empty') || 'No tracks in this realm.',
};

function modeLabel(mode: JukeboxPlaybackMode): string {
  return tx('ui.books:jk_mode.' + mode) || (mode === 'pinned' ? 'Pinned Track' : mode === 'muted' ? 'Muted' : 'Auto Mood');
}

function trackStatusLabel(t: { playing: boolean; pinned: boolean; unlocked: boolean }): string {
  if (t.playing) return tx('ui.books:jk_st.playing') || 'Playing';
  if (t.pinned) return tx('ui.books:jk_st.pinned') || 'Pinned';
  if (t.unlocked) return tx('ui.books:jk_st.unlocked') || 'Ready';
  return tx('ui.books:jk_st.locked') || 'Locked';
}

function createInteractiveStudioJournal(opts?: {
  flags?: ReadonlySet<string>;
  dim?: number;
  standingMode?: StandingMode;
  realm?: JukeboxRealmKey;
  playbackMode?: JukeboxPlaybackModeKey;
  activeTrackId?: JukeboxTrackId | null;
  pinnedTrackId?: JukeboxTrackId | null;
  preset?: PhotoPresetKey;
  fov?: PhotoFovKey;
  cleanFrame?: boolean;
  freeOrbit?: boolean;
  pausedFrame?: boolean;
}) {
  const flags = opts?.flags ?? new Set<string>(['ost:all']);
  const dim = opts?.dim ?? 2;

  const state = {
    standingMode: (opts?.standingMode ?? 'atlas') as StandingMode,
    realm: (opts?.realm ?? 'domains') as JukeboxRealmKey,
    rowIdx: 0,
    scroll: 0,
    playbackMode: (opts?.playbackMode ?? 'auto') as JukeboxPlaybackModeKey,
    activeTrackId: (opts?.activeTrackId ?? 'overworld') as JukeboxTrackId | null,
    pinnedTrackId: (opts?.pinnedTrackId ?? null) as JukeboxTrackId | null,
    preset: (opts?.preset ?? 'dawn_crest') as PhotoPresetKey,
    fov: (opts?.fov ?? 62) as PhotoFovKey,
    cleanFrame: opts?.cleanFrame ?? false,
    freeOrbit: opts?.freeOrbit ?? false,
    pausedFrame: opts?.pausedFrame ?? false,
    selectedTrackEvents: [] as string[],
    autoMoodToggles: 0,
  };

  const buildView = (): JournalView => {
    const atlasM = waystoneTravelModel({
      dim,
      flags,
      rpg: null,
      playerLevel: 50,
      waystoneCharges: 3,
      recallStones: 2,
      activeGroup: 'all',
    });

    const atlas: AtlasSpreadView = {
      activeGroup: atlasM.activeGroup,
      rows: atlasM.entries,
      rowIdx: 0,
      scroll: 0,
      tallyText: `${atlasM.counts.all} Destinations`,
      chargesText: 'Charges: 3',
      words: ATLAS_WORDS,
      onStandingMode: () => {
        state.standingMode = 'standing';
      },
      onTownMode: () => {
        state.standingMode = 'town';
      },
      onStudioMode: () => {
        state.standingMode = 'studio';
      },
      onGroup: () => {},
      onRow: () => {},
      onScroll: () => {},
      onTravel: () => {},
    };

    const townRoster: TownRosterSpreadView = {
      activeGroup: 'all',
      rows: [
        {
          key: 'wayfinder',
          name: 'Wayfinder',
          specialty: 'Atlas',
          housed: true,
          readyToArrive: false,
          statusLabel: 'Housed',
          standingShort: 'N3',
          standingText: 'Notch 3',
          comfortLabel: 'Warm Hearth',
          bedTierLabel: 'Tier 2 Bed',
          perkLine: '+1 Free Waystone Charge',
          arrivalHint: 'Already housed at Hearth.',
          stockHead: 'Trade Stock',
          stock: [{ itemKey: 'recall_stone', name: 'Recall Stone', priceLabel: '20c', unlocked: true }],
        },
      ],
      rowIdx: 0,
      scroll: 0,
      rankLine: 'Town Rank 4',
      housedLine: '6/8 Housed',
      housedCount: 6,
      prosperityFrac: 0.75,
      isMaxRank: false,
      nextRankLine: 'Next Rank: 24 pts',
      auraLine: 'Hearth Aura +12% ATK',
      auraActive: true,
      words: TOWN_WORDS,
      onStandingMode: () => {
        state.standingMode = 'standing';
      },
      onAtlasMode: () => {
        state.standingMode = 'atlas';
      },
      onStudioMode: () => {
        state.standingMode = 'studio';
      },
      onGroup: () => {},
      onRow: () => {},
      onScroll: () => {},
    };

    const jm = jukeboxModel({
      flags,
      dim,
      activeRealm: state.realm,
      activeTrackId: state.activeTrackId,
      pinnedTrackId: state.pinnedTrackId,
      playbackMode: state.playbackMode,
      onSelectTrack: (id) => {
        state.selectedTrackEvents.push(id);
        state.pinnedTrackId = id;
        state.playbackMode = 'pinned';
      },
      onToggleAutoMood: () => {
        state.autoMoodToggles++;
        if (state.playbackMode === 'auto') {
          state.playbackMode = 'pinned';
          if (!state.pinnedTrackId) state.pinnedTrackId = 'overworld';
        } else {
          state.playbackMode = 'auto';
        }
      },
    });

    const pm = photoModeModel({
      preset: state.preset,
      fov: state.fov,
      cleanFrame: state.cleanFrame,
      freeOrbit: state.freeOrbit,
      pausedFrame: state.pausedFrame,
    });

    const trackRows: JukeboxTrackRowView[] = jm.tracks.map((t) => ({
      id: t.id,
      realm: t.realm,
      title: t.title,
      bpm: t.bpm,
      bpmLabel: tx('ui.books:jk_bpm', { n: t.bpm }) || `${t.bpm} BPM`,
      scale: t.scale,
      metaLine: tx('ui.books:jk_meta', { bpm: t.bpm, scale: t.scale }) || `${t.bpm} BPM, ${t.scale}`,
      energy: t.energy,
      unlocked: t.unlocked,
      playing: t.playing,
      pinned: t.pinned,
      statusLabel: trackStatusLabel(t),
    }));

    const maxScroll = Math.max(0, trackRows.length - JUKEBOX_LIST_VISIBLE);
    state.scroll = Math.max(0, Math.min(maxScroll, state.scroll));
    state.rowIdx = trackRows.length ? Math.max(0, Math.min(trackRows.length - 1, state.rowIdx)) : 0;

    const jukebox: JukeboxPhotoView = {
      activeRealm: jm.activeRealm,
      rows: trackRows,
      rowIdx: state.rowIdx,
      scroll: state.scroll,
      unlockedTally: `${jm.counts.unlocked}/${jm.counts.total}`,
      playbackMode: jm.playbackMode,
      playbackModeLabel: modeLabel(jm.playbackMode),
      presets: pm.presets.map((p) => ({
        id: p.id,
        label: p.label,
        shortLabel: p.shortLabel,
        active: p.active,
      })),
      fov: pm.fov,
      fovLabel: pm.fovLabel,
      cleanFrame: pm.cleanFrame,
      hudLabel: pm.hudLabel,
      freeOrbit: pm.freeOrbit,
      pausedFrame: pm.pausedFrame,
      words: JUKEBOX_WORDS,
      onStandingMode: () => {
        state.standingMode = 'standing';
      },
      onTownMode: () => {
        state.standingMode = 'town';
      },
      onAtlasMode: () => {
        state.standingMode = 'atlas';
      },
      onRealm: (realm) => {
        state.realm = realm;
        state.rowIdx = 0;
        state.scroll = 0;
      },
      onRow: (i) => {
        state.rowIdx = trackRows.length ? Math.max(0, Math.min(trackRows.length - 1, i)) : 0;
        if (state.rowIdx < state.scroll) state.scroll = state.rowIdx;
        else if (state.rowIdx >= state.scroll + JUKEBOX_LIST_VISIBLE) {
          state.scroll = state.rowIdx - JUKEBOX_LIST_VISIBLE + 1;
        }
      },
      onScroll: (d) => {
        state.scroll = Math.max(0, Math.min(maxScroll, state.scroll + d));
      },
      onSelectTrack: (id) => {
        const norm = normalizeJukeboxTrackId(id);
        if (norm) jm.onSelectTrack(norm);
      },
      onToggleAutoMood: () => jm.onToggleAutoMood(),
      onPreset: (p) => {
        state.preset = p;
      },
      onFov: (f) => {
        state.fov = f;
      },
      onToggleCleanFrame: () => {
        state.cleanFrame = !state.cleanFrame;
      },
      onToggleFreeOrbit: () => {
        state.freeOrbit = !state.freeOrbit;
      },
      onTogglePausedFrame: () => {
        state.pausedFrame = !state.pausedFrame;
      },
    };

    return {
      section: 'standing',
      words: JOURNAL_WORDS,
      chapters: [
        {
          title: 'First Steps',
          steps: [
            {
              title: 'Kindle Hearth',
              state: 'done',
              hint: 'Light the town cairn.',
              said: null,
              count: null,
              where: null,
              gives: null,
            },
          ],
        },
      ],
      chapter: 0,
      step: 0,
      tonight: [],
      asked: [],
      ask: 0,
      peoples: [
        {
          name: 'Hearthfolk',
          holds: 'Keepers of the valley hearth.',
          notchText: '3 of 5',
          notches: 5,
          notch: 3,
          toward: 0.4,
          rises: ['House a traveler'],
          falls: ['Leave the hearth cold'],
          opens: [{ text: 'Waystone Link', state: 'open' }],
        },
      ],
      people: 0,
      standingMode: state.standingMode,
      onStandingMode: (m) => {
        state.standingMode = m;
      },
      townRoster,
      atlas,
      jukebox,
      crew: [],
      member: 0,
      onSection: () => {},
      onPage: () => {},
      onChoose: () => {},
    };
  };

  return { state, buildView };
}

function auditBookSpread(
  view: JournalView,
  ui: Ui,
  w: number,
  h: number,
  tag: string,
  violations: string[],
): { screen: Node; nodes: AbsNode[] } {
  const screen = journalScreen(view, ui);
  assert.equal(screen.w, w, `${tag}: screen width matches ${w}`);
  assert.equal(screen.h, h, `${tag}: screen height matches ${h}`);

  const pages = extractBookPages(screen);
  assert.ok(pages.left.length > 0 && pages.right.length > 0, `${tag}: both book pages non-empty`);
  checkPageNodesBoundsAndOverlaps(pages.left, `${tag}/left`, violations);
  checkPageNodesBoundsAndOverlaps(pages.right, `${tag}/right`, violations);

  const surf = makeAuditingSurface(w, h, tag, violations);
  paintTree(screen, surf);
  assert.ok(countPaintedPixels(surf) > 0, `${tag}: journalScreen paints non-zero pixels`);

  const nodes = collectAbsNodes(screen);
  for (const an of nodes) {
    if (an.node.tip) {
      const tip = an.node.tip(LIVE_HOVER);
      if (tip) {
        for (const line of tip.lines) {
          if (line.text) {
            const bad = tokens(line.text, TEXT).filter((tk) => tk.g === TEXT.tofu);
            if (bad.length > 0) {
              violations.push(`${tag}/${an.id || 'tip'}: tooltip tofu in ${JSON.stringify(line.text)}`);
            }
          }
        }
      }
    }
  }
  return { screen, nodes };
}

// ============================================================================
// 3. Interactive Journal Atlas <-> Studio Spread Audit (All 4 Viewports)
// ============================================================================

test('Journal Atlas <-> Studio spread switches modes, all 4 realm tabs, scrolls 10 domain tracks, selects rows & toggles playback with ZERO overlaps, bounds violations & tofu across 320x240, 400x240, 427x240, and 480x270', () => {
  assert.equal(SECTIONS.length, 5, 'Journal preserves exactly 5 tabs');
  assert.deepEqual([...SECTIONS], ['guide', 'awakening', 'asked', 'standing', 'crew']);
  assert.equal(AWAKENING_SPREADS, 7, 'Awakening Compendium preserves exactly 7 spreads');
  assert.equal(JUKEBOX_LIST_VISIBLE, 6);
  assert.equal(typeof jukeboxPhotoPages, 'function');

  const violations: string[] = [];

  for (const [w, h] of ALL_VIEWPORTS) {
    const ui = makeUi(w, h);
    const harness = createInteractiveStudioJournal({
      flags: new Set<string>(['ost:all']),
      dim: 2,
      standingMode: 'atlas',
      realm: 'domains',
    });

    // 1. Atlas mode exposes jr.atlas.studio -> clicking transitions to standingMode: 'studio'
    const atlasAudit = auditBookSpread(harness.buildView(), ui, w, h, `atlas/${w}x${h}`, violations);
    const atlasToStudio = atlasAudit.nodes.find((n) => n.id === 'jr.atlas.studio');
    assert.ok(atlasToStudio, `${w}x${h}: Atlas exposes jr.atlas.studio`);
    activateNode(atlasToStudio.node);
    assert.equal(harness.state.standingMode, 'studio', `${w}x${h}: jr.atlas.studio activates studio mode`);

    // 2. Town mode also exposes jr.town.studio -> transitions to studio mode
    harness.state.standingMode = 'town';
    const townAudit = auditBookSpread(harness.buildView(), ui, w, h, `town/${w}x${h}`, violations);
    const townToStudio = townAudit.nodes.find((n) => n.id === 'jr.town.studio');
    assert.ok(townToStudio, `${w}x${h}: Town exposes jr.town.studio`);
    activateNode(townToStudio.node);
    assert.equal(harness.state.standingMode, 'studio', `${w}x${h}: jr.town.studio activates studio mode`);

    // 3. Studio mode exposes all 4 jk.mode.* pills and round-trips cleanly
    const studioInit = auditBookSpread(harness.buildView(), ui, w, h, `jk-init/${w}x${h}`, violations);
    const toStanding = studioInit.nodes.find((n) => n.id === 'jk.mode.standing');
    const toTown = studioInit.nodes.find((n) => n.id === 'jk.mode.town');
    const toAtlas = studioInit.nodes.find((n) => n.id === 'jk.mode.atlas');
    const toStudioSelf = studioInit.nodes.find((n) => n.id === 'jk.mode.studio');
    assert.ok(toStanding && toTown && toAtlas && toStudioSelf, `${w}x${h}: Studio exposes all 4 jk.mode.* pills`);

    activateNode(toStanding.node);
    assert.equal(harness.state.standingMode, 'standing');
    activateNode(toTown.node);
    assert.equal(harness.state.standingMode, 'town');
    activateNode(toAtlas.node);
    assert.equal(harness.state.standingMode, 'atlas');
    harness.state.standingMode = 'studio';

    // 4. Domains realm (10 tracks > 6 visible): scroll down all the way (0 -> 4), select rows, scroll back up
    harness.state.realm = 'domains';
    harness.state.scroll = 0;
    harness.state.rowIdx = 0;

    const dom0 = auditBookSpread(harness.buildView(), ui, w, h, `jk-dom-0/${w}x${h}`, violations);
    assert.equal(dom0.nodes.some((n) => n.id === 'jk.up'), false, `${w}x${h}: jk.up hidden at scroll=0`);
    assert.ok(dom0.nodes.some((n) => n.id === 'jk.down'), `${w}x${h}: Domains mounts jk.down`);

    for (let step = 0; step < 4; step++) {
      const cur = auditBookSpread(harness.buildView(), ui, w, h, `jk-dom-dn-${step}/${w}x${h}`, violations);
      const downBtn = cur.nodes.find((n) => n.id === 'jk.down');
      assert.ok(downBtn, `${w}x${h}: jk.down available at step ${step}`);
      activateNode(downBtn.node);
    }
    assert.equal(harness.state.scroll, 4, `${w}x${h}: Domains scrolled to maxScroll=4 (10 - 6)`);

    const domBottom = auditBookSpread(harness.buildView(), ui, w, h, `jk-dom-bot/${w}x${h}`, violations);
    assert.equal(domBottom.nodes.some((n) => n.id === 'jk.down'), false, `${w}x${h}: jk.down hidden at maxScroll`);
    const row5 = domBottom.nodes.find((n) => n.id === 'jk.row.5');
    assert.ok(row5, `${w}x${h}: Domains bottom page mounts jk.row.5 (boss_void_p2)`);
    activateNode(row5.node);
    assert.equal(harness.state.rowIdx, 9, `${w}x${h}: clicking jk.row.5 at scroll=4 selects index 9 (boss_void_p2)`);

    // Click jk.btn.pin to pin boss_void_p2, then jk.btn.mode to toggle Auto Mood
    const beforePin = auditBookSpread(harness.buildView(), ui, w, h, `jk-dom-sel9/${w}x${h}`, violations);
    const pinBtn = beforePin.nodes.find((n) => n.id === 'jk.btn.pin');
    assert.ok(pinBtn, `${w}x${h}: jk.btn.pin mounted`);
    activateNode(pinBtn.node);
    assert.equal(harness.state.pinnedTrackId, 'boss_void_p2', `${w}x${h}: jk.btn.pin pins boss_void_p2`);
    assert.equal(harness.state.playbackMode, 'pinned');

    const afterPin = auditBookSpread(harness.buildView(), ui, w, h, `jk-dom-pinned/${w}x${h}`, violations);
    const modeBtn = afterPin.nodes.find((n) => n.id === 'jk.btn.mode');
    assert.ok(modeBtn, `${w}x${h}: jk.btn.mode mounted`);
    activateNode(modeBtn.node);
    assert.equal(harness.state.playbackMode, 'auto', `${w}x${h}: jk.btn.mode switches pinned -> auto`);

    // Scroll back up via jk.up
    const withUp = auditBookSpread(harness.buildView(), ui, w, h, `jk-dom-preup/${w}x${h}`, violations);
    const upBtn = withUp.nodes.find((n) => n.id === 'jk.up');
    assert.ok(upBtn, `${w}x${h}: jk.up visible when scroll > 0`);
    activateNode(upBtn.node);
    assert.equal(harness.state.scroll, 3, `${w}x${h}: jk.up decrements scroll to 3`);
    auditBookSpread(harness.buildView(), ui, w, h, `jk-dom-up/${w}x${h}`, violations);

    // 5. Click all 4 realm tabs (jk.cat.*) & select every visible row in each realm
    const expectedVisible: Record<JukeboxRealmKey, number> = {
      sanctuary: 3,
      wilds: 3,
      trials: 6,
      domains: 6,
    };
    for (const realm of JUKEBOX_REALM_KEYS) {
      const pre = auditBookSpread(harness.buildView(), ui, w, h, `jk-pre-${realm}/${w}x${h}`, violations);
      const catBtn = pre.nodes.find((n) => n.id === `jk.cat.${realm}`);
      assert.ok(catBtn, `${w}x${h}: realm tab jk.cat.${realm} mounted`);
      activateNode(catBtn.node);
      assert.equal(harness.state.realm, realm);
      assert.equal(harness.state.rowIdx, 0);
      assert.equal(harness.state.scroll, 0);

      const post = auditBookSpread(harness.buildView(), ui, w, h, `jk-cat-${realm}/${w}x${h}`, violations);
      const rows = post.nodes.filter((n) => n.id.startsWith('jk.row.'));
      assert.equal(rows.length, expectedVisible[realm], `${w}x${h}/${realm}: mounts ${expectedVisible[realm]} visible rows`);
      for (let r = 0; r < rows.length; r++) {
        activateNode(rows[r].node);
        assert.equal(harness.state.rowIdx, r);
        auditBookSpread(harness.buildView(), ui, w, h, `jk-${realm}-r${r}/${w}x${h}`, violations);
      }
    }

    // 6. Keyboard navigation in Studio mode ('1'..'4', ArrowRight, ArrowDown)
    const k0 = auditBookSpread(harness.buildView(), ui, w, h, `jk-key0/${w}x${h}`, violations);
    k0.screen.on?.key?.(keyEv('1'));
    assert.equal(harness.state.realm, 'sanctuary', `${w}x${h}: key '1' selects sanctuary`);
    const k1 = auditBookSpread(harness.buildView(), ui, w, h, `jk-key1/${w}x${h}`, violations);
    k1.screen.on?.key?.(keyEv('ArrowRight'));
    assert.equal(harness.state.realm, 'wilds', `${w}x${h}: ArrowRight advances sanctuary -> wilds`);
    const k2 = auditBookSpread(harness.buildView(), ui, w, h, `jk-key2/${w}x${h}`, violations);
    k2.screen.on?.key?.(keyEv('ArrowDown'));
    assert.equal(harness.state.rowIdx, 1, `${w}x${h}: ArrowDown advances track row to 1`);

    // 7. Starter locked-track & muted-mode render audit
    const lockedHarness = createInteractiveStudioJournal({
      flags: new Set<string>(),
      dim: 0,
      standingMode: 'studio',
      realm: 'domains',
      playbackMode: 'muted',
    });
    const lockedRes = auditBookSpread(lockedHarness.buildView(), ui, w, h, `jk-locked-muted/${w}x${h}`, violations);
    const lockedPin = lockedRes.nodes.find((n) => n.id === 'jk.btn.pin');
    assert.ok(lockedPin, `${w}x${h}: jk.btn.pin still rendered when track is locked`);
    assert.equal(lockedPin.node.on, undefined, `${w}x${h}: jk.btn.pin disabled on locked track`);
  }

  assert.deepEqual(
    violations,
    [],
    `Journal Atlas <-> Studio spread layout/tofu violations found:\n${violations.join('\n')}`,
  );
});

// ============================================================================
// 4. Interactive Photo Studio Controls Audit (All 4 Viewports)
// ============================================================================

test('Photo Studio controls cycle all 4 presets, 4 FOV stops, and 3 framing toggles with state updates & ZERO overlaps, bounds violations, and tofu across 320x240, 400x240, 427x240, and 480x270', () => {
  const violations: string[] = [];

  for (const [w, h] of ALL_VIEWPORTS) {
    const ui = makeUi(w, h);
    const harness = createInteractiveStudioJournal({
      flags: new Set<string>(['ost:all']),
      dim: 2,
      standingMode: 'studio',
      realm: 'sanctuary',
      activeTrackId: 'sky_citadel',
      pinnedTrackId: 'sky_citadel',
      playbackMode: 'pinned',
      preset: 'dawn_crest',
      fov: 62,
      cleanFrame: false,
      freeOrbit: false,
      pausedFrame: false,
    });

    // 1. Click every atmosphere preset (jk.pre.*)
    for (const pre of PHOTO_PRESET_KEYS) {
      const before = auditBookSpread(harness.buildView(), ui, w, h, `ph-pre-b-${pre}/${w}x${h}`, violations);
      const btn = before.nodes.find((n) => n.id === `jk.pre.${pre}`);
      assert.ok(btn, `${w}x${h}: atmosphere preset button jk.pre.${pre} mounted`);
      activateNode(btn.node);
      assert.equal(harness.state.preset, pre, `${w}x${h}: clicking jk.pre.${pre} activates ${pre}`);
      auditBookSpread(harness.buildView(), ui, w, h, `ph-pre-a-${pre}/${w}x${h}`, violations);
    }

    // 2. Click every FOV button (jk.fov.50, 62, 75, 85)
    for (const fov of PHOTO_FOV_KEYS) {
      const before = auditBookSpread(harness.buildView(), ui, w, h, `ph-fov-b-${fov}/${w}x${h}`, violations);
      const btn = before.nodes.find((n) => n.id === `jk.fov.${fov}`);
      assert.ok(btn, `${w}x${h}: FOV button jk.fov.${fov} mounted`);
      activateNode(btn.node);
      assert.equal(harness.state.fov, fov, `${w}x${h}: clicking jk.fov.${fov} sets fov=${fov}`);
      const postView = harness.buildView();
      assert.equal(postView.jukebox!.fovLabel, `${fov} deg`, `${w}x${h}: fovLabel updates to "${fov} deg"`);
      auditBookSpread(postView, ui, w, h, `ph-fov-a-${fov}/${w}x${h}`, violations);
    }

    // 3. Click every framing toggle ON then OFF (jk.tog.hud, jk.tog.orbit, jk.tog.pause)
    const toggleChecks: readonly {
      readonly id: string;
      readonly field: 'cleanFrame' | 'freeOrbit' | 'pausedFrame';
    }[] = [
      { id: 'jk.tog.hud', field: 'cleanFrame' },
      { id: 'jk.tog.orbit', field: 'freeOrbit' },
      { id: 'jk.tog.pause', field: 'pausedFrame' },
    ];

    for (const tog of toggleChecks) {
      assert.equal(harness.state[tog.field], false, `${w}x${h}: ${tog.field} starts false`);
      const s0 = auditBookSpread(harness.buildView(), ui, w, h, `ph-tog0-${tog.field}/${w}x${h}`, violations);
      const btn0 = s0.nodes.find((n) => n.id === tog.id);
      assert.ok(btn0, `${w}x${h}: framing toggle ${tog.id} mounted`);
      activateNode(btn0.node);
      assert.equal(harness.state[tog.field], true, `${w}x${h}: ${tog.id} flips ${tog.field} -> true`);

      const onView = harness.buildView();
      if (tog.field === 'cleanFrame') {
        assert.equal(onView.jukebox!.hudLabel, 'Clean Frame');
      }
      const s1 = auditBookSpread(onView, ui, w, h, `ph-tog1-${tog.field}/${w}x${h}`, violations);
      const btn1 = s1.nodes.find((n) => n.id === tog.id);
      assert.ok(btn1, `${w}x${h}: framing toggle ${tog.id} still mounted when active`);
      activateNode(btn1.node);
      assert.equal(harness.state[tog.field], false, `${w}x${h}: ${tog.id} flips ${tog.field} -> false`);

      const offView = harness.buildView();
      if (tog.field === 'cleanFrame') {
        assert.equal(offView.jukebox!.hudLabel, 'Show HUD');
      }
      auditBookSpread(offView, ui, w, h, `ph-tog2-${tog.field}/${w}x${h}`, violations);
    }

    // 4. All Photo Studio toggles active simultaneously with Aurora Night + 85 deg + Kāla-Nāsa playing
    harness.state.realm = 'domains';
    harness.state.rowIdx = 9;
    harness.state.scroll = 4;
    harness.state.pinnedTrackId = 'boss_void_p2';
    harness.state.playbackMode = 'pinned';
    harness.state.preset = 'aurora_night';
    harness.state.fov = 85;
    harness.state.cleanFrame = true;
    harness.state.freeOrbit = true;
    harness.state.pausedFrame = true;
    auditBookSpread(harness.buildView(), ui, w, h, `ph-all-on/${w}x${h}`, violations);
  }

  assert.deepEqual(
    violations,
    [],
    `Photo Studio controls layout/tofu violations found:\n${violations.join('\n')}`,
  );
});
