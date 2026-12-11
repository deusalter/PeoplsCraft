// Interactive Soundtrack Jukebox & Photo Studio spread inside the Journal's Standing section.
// Pure kit layout: carries no prose of its own, reads every word from the view, and uses only the 49 named palette tones.
import { SMALL } from '../../font/face';
import { centreX, measure } from '../../font/measure';
import { cut } from '../../font/wrap';
import type { Node } from '../../node';
import type { Colour } from '../../palette';
import { PAGE_TEXT, pageHeading, pageRow } from '../../parts/book';
import type { Surface } from '../../surface';
import { para } from '../books-common';
import { smallPill } from './recipes';

export const JUKEBOX_LIST_VISIBLE = 6;

export const JUKEBOX_REALM_KEYS = ['sanctuary', 'wilds', 'trials', 'domains'] as const;
export type JukeboxRealmKey = (typeof JUKEBOX_REALM_KEYS)[number];

export const PHOTO_PRESET_KEYS = ['dawn_crest', 'solar_noon', 'twilight_rift', 'aurora_night'] as const;
export type PhotoPresetKey = (typeof PHOTO_PRESET_KEYS)[number];

export const PHOTO_FOV_KEYS = [50, 62, 75, 85] as const;
export type PhotoFovKey = (typeof PHOTO_FOV_KEYS)[number];

export type JukeboxPlaybackModeKey = 'auto' | 'pinned' | 'muted';

export interface JukeboxTrackRowView {
  readonly id: string;
  readonly realm: JukeboxRealmKey;
  readonly title: string;
  readonly bpm: number;
  readonly bpmLabel: string;
  readonly scale: string;
  readonly metaLine: string;
  readonly energy: number;
  readonly unlocked: boolean;
  readonly playing: boolean;
  readonly pinned: boolean;
  readonly statusLabel: string;
}

export interface PhotoPresetView {
  readonly id: PhotoPresetKey;
  readonly label: string;
  readonly shortLabel: string;
  readonly active: boolean;
}

export interface JukeboxPhotoWords {
  readonly standingTab: string;
  readonly townTab: string;
  readonly atlasTab: string;
  readonly studioTab: string;
  readonly studioTitle: string;
  readonly realmTabs: Readonly<Record<JukeboxRealmKey, string>>;
  readonly realmHeads: Readonly<Record<JukeboxRealmKey, string>>;
  readonly presetHead: string;
  readonly fovHead: string;
  readonly frameHead: string;
  readonly freeOrbitLabel: string;
  readonly pauseFrameLabel: string;
  readonly pinBtnLabel: string;
  readonly pinnedBtnLabel: string;
  readonly emptyText: string;
}

export interface JukeboxPhotoView {
  readonly activeRealm: JukeboxRealmKey;
  readonly rows: readonly JukeboxTrackRowView[];
  readonly rowIdx: number;
  readonly scroll: number;
  readonly unlockedTally: string;
  readonly playbackMode: JukeboxPlaybackModeKey;
  readonly playbackModeLabel: string;
  readonly presets: readonly PhotoPresetView[];
  readonly fov: PhotoFovKey;
  readonly fovLabel: string;
  readonly cleanFrame: boolean;
  readonly hudLabel: string;
  readonly freeOrbit: boolean;
  readonly pausedFrame: boolean;
  readonly words: JukeboxPhotoWords;
  onStandingMode(): void;
  onTownMode(): void;
  onAtlasMode(): void;
  onRealm(realm: JukeboxRealmKey): void;
  onRow(i: number): void;
  onScroll(d: number): void;
  onSelectTrack(id: string): void;
  onToggleAutoMood(): void;
  onPreset(preset: PhotoPresetKey): void;
  onFov(fov: PhotoFovKey): void;
  onToggleCleanFrame(): void;
  onToggleFreeOrbit(): void;
  onTogglePausedFrame(): void;
}

const PW = PAGE_TEXT.w;
const LIST_TOP = 37;
const ROW_H = 15;
const LIST_W = 113;

const LOCK_MARK = ['.###.', '.#.#.', '#####', '##.##', '#####'];
const NOTE_MARK = ['..###', '..#..', '..#..', '###..', '###..'];

const REALM_ACCENTS: Readonly<Record<JukeboxRealmKey, Colour>> = {
  sanctuary: 'growth.dk',
  wilds: 'arm.dk',
  trials: 'ember.dk',
  domains: 'violet.dk',
};

const PRESET_ACCENTS: Readonly<Record<PhotoPresetKey, Colour>> = {
  dawn_crest: 'ember.dk',
  solar_noon: 'arm.dk',
  twilight_rift: 'violet.dk',
  aurora_night: 'cyan.dk',
};

function paintMark(g: Surface, rows: readonly string[], x: number, c: Colour, y: number): void {
  rows.forEach((r, j) => {
    for (let i = 0; i < r.length; i++) if (r[i] === '#') g.fill(x + i, y + j, 1, 1, c);
  });
}

function paintEqBars(g: Surface, x: number, y: number): void {
  // 3 stepped micro-bars: growth.dk core with ember.hi crest pixels
  g.fill(x, y + 3, 1, 3, 'growth.dk');
  g.fill(x, y + 2, 1, 1, 'ember.hi');
  g.fill(x + 2, y + 1, 1, 5, 'growth.dk');
  g.fill(x + 2, y, 1, 1, 'ember.hi');
  g.fill(x + 4, y + 2, 1, 4, 'growth.dk');
  g.fill(x + 4, y + 1, 1, 1, 'ember.hi');
}

/** Normalize text to the exact glyph set supported by SMALL (ASCII uppercase/digits + basic punctuation, zero tofu). */
function cleanSmall(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/#/g, 's')
    .replace(/°/g, ' deg')
    .replace(/\|/g, '/')
    .replace(/;/g, ',')
    .replace(/&/g, '+')
    .replace(/…/g, '...')
    .replace(/[^A-Za-z0-9 :.,\-+/%'()!?]/g, ' ')
    .replace(/ {2,}/g, ' ')
    .trim();
}

/** Truncate text for SMALL font using pure ASCII `...` (SMALL has no Unicode ellipsis glyph). */
function cutSmall(text: string, maxW: number): string {
  const clean = cleanSmall(text);
  if (measure(clean, SMALL) <= maxW) return clean;
  const dots = '...';
  const dotsW = measure(dots, SMALL);
  if (dotsW > maxW) return '';
  let out = clean;
  while (out.length > 0 && measure(out.trimEnd(), SMALL) + dotsW > maxW) out = out.slice(0, -1);
  return out.trimEnd().replace(/[,:\s/-]+$/, '') + dots;
}

function rule(y: number): Node {
  return { x: 0, y, w: PW, h: 1, paint: (s) => s.fill(0, 0, PW, 1, 'clay.sh') };
}

function realmChip(
  id: string,
  x: number,
  y: number,
  w: number,
  label: string,
  active: boolean,
  activeBg: Colour,
  onPress: () => void,
): Node {
  const txt = cutSmall(label, w - 4);
  return {
    id,
    x,
    y,
    w,
    h: 10,
    takes: true,
    focus: true,
    read: { label, on: active },
    on: { click: () => onPress() },
    paint: (g, live) => {
      const border: Colour = live.focus && !live.hover ? 'salt' : 'root.0';
      g.fill(0, 0, w, 10, border);
      g.fill(1, 1, w - 2, 8, active ? activeBg : live.hover ? 'clay.lt' : 'clay.face');
      g.text(txt, centreX(txt, 0, w, SMALL), 2, active ? 'salt' : 'ink', false, SMALL);
    },
  };
}

function studioToggle(
  id: string,
  x: number,
  y: number,
  w: number,
  h: number,
  label: string,
  active: boolean,
  activeBg: Colour,
  onPress: () => void,
  disabled = false,
): Node {
  const txt = cutSmall(label, w - 6);
  return {
    id,
    x,
    y,
    w,
    h,
    takes: !disabled,
    focus: !disabled,
    read: { label, on: active },
    on: disabled ? undefined : { click: () => onPress() },
    paint: (g, live) => {
      const border: Colour = disabled ? 'clay.sh' : live.focus && !live.hover ? 'salt' : 'root.0';
      const fill: Colour = disabled
        ? 'clay.face'
        : active
          ? activeBg
          : live.hover
            ? 'clay.lt'
            : 'clay.face';
      const textCol: Colour = disabled ? 'ink.faded' : active ? 'salt' : 'ink';
      g.fill(0, 0, w, h, border);
      g.fill(1, 1, w - 2, h - 2, fill);
      g.text(txt, centreX(txt, 0, w, SMALL), Math.floor((h - SMALL.height) / 2), textCol, false, SMALL);
    },
  };
}

function scrollArrow(id: string, x: number, y: number, d: -1 | 1, onPress: () => void): Node {
  return {
    id,
    x,
    y,
    w: 11,
    h: 10,
    takes: true,
    focus: true,
    on: { click: () => onPress() },
    paint: (s, live) => {
      if (live.hover || live.focus) s.fill(0, 0, 11, 10, 'clay.face');
      for (let k = 0; k < 5; k++) {
        const w = d > 0 ? 9 - k * 2 : 1 + k * 2;
        s.fill(1 + Math.floor((9 - w) / 2), 2 + k, w, 1, 'ink');
      }
    },
  };
}

/** Build the left and right page nodes (each 126 x 148) for the Journal Soundtrack Jukebox & Photo Studio spread. */
export function jukeboxPhotoPages(v: JukeboxPhotoView): { left: Node[]; right: Node[] } {
  const w = v.words;
  const rows = v.rows;
  const maxScroll = Math.max(0, rows.length - JUKEBOX_LIST_VISIBLE);
  const at = Math.max(0, Math.min(maxScroll, v.scroll));
  const chosen = rows.length ? Math.max(0, Math.min(rows.length - 1, v.rowIdx)) : 0;
  const sel = rows[chosen] ?? null;

  // ---- Left Page (126 x 148): 4 Mode Pills + 4 Realm Chips + Heading/Tally + 6 Track Rows + Footer ----
  const left: Node[] = [
    smallPill('jk.mode.standing', 0, 0, 38, cutSmall(w.standingTab, 34), false, () => v.onStandingMode()),
    smallPill('jk.mode.town', 40, 0, 26, cutSmall(w.townTab, 22), false, () => v.onTownMode()),
    smallPill('jk.mode.atlas', 68, 0, 28, cutSmall(w.atlasTab, 24), false, () => v.onAtlasMode()),
    smallPill('jk.mode.studio', 98, 0, 28, cutSmall(w.studioTab, 24), true, () => {}, { activeBg: 'violet.dk' }),
  ];

  // y = 14..24: 4 Realm Filter Pills across 126px (27 + 27 + 29 + 37 + 3*2 = 126, zero ellipsis)
  const realmPillLayout: readonly [number, number][] = [
    [0, 27],
    [29, 27],
    [58, 29],
    [89, 37],
  ];
  JUKEBOX_REALM_KEYS.forEach((rKey, i) => {
    const [rx, rw] = realmPillLayout[i];
    left.push(realmChip(
      `jk.cat.${rKey}`,
      rx,
      14,
      rw,
      w.realmTabs[rKey],
      v.activeRealm === rKey,
      REALM_ACCENTS[rKey],
      () => v.onRealm(rKey),
    ));
  });

  // y = 26..35: Active realm heading on left + unlocked tally on right (merged node -> zero overlap)
  const tallyTxt = cutSmall(v.unlockedTally, 38);
  const tallyW = measure(tallyTxt, SMALL);
  const realmHeadTxt = cutSmall(w.realmHeads[v.activeRealm], Math.max(20, PW - tallyW - 4));
  left.push({
    x: 0,
    y: 26,
    w: PW,
    h: 9,
    read: { text: `${w.realmHeads[v.activeRealm]} ${v.unlockedTally}` },
    paint: (g) => {
      g.text(realmHeadTxt, 0, 1, 'ink', false, SMALL);
      g.text(tallyTxt, PW - tallyW, 1, 'violet.dk', false, SMALL);
      g.fill(0, 8, PW, 1, 'clay.sh');
    },
  });

  const scrollable = rows.length > JUKEBOX_LIST_VISIBLE;
  const listW = scrollable ? LIST_W : PW;

  if (!rows.length) {
    left.push(para(0, 44, PW, w.emptyText, 'ink.faded', 3));
  } else {
    const visible = Math.min(JUKEBOX_LIST_VISIBLE, rows.length - at);
    for (let k = 0; k < visible; k++) {
      const idx = at + k;
      const track = rows[idx];
      const bpmTxt = cutSmall(String(track.bpm), 22);
      const bpmW = measure(bpmTxt, SMALL);
      const maxTitleW = Math.max(16, listW - 10 - bpmW - 4);
      const titleTxt = cut(track.title, maxTitleW);
      const energyFrac = Math.max(0.08, Math.min(1, track.energy));
      const barW = listW - 14;

      const rowNode = pageRow({
        id: `jk.row.${k}`,
        x: 0,
        y: LIST_TOP + k * ROW_H,
        w: listW,
        h: ROW_H,
        chosen: idx === chosen,
        onChoose: () => v.onRow(idx),
        paint: (g) => {
          if (track.playing) paintEqBars(g, 1, 2);
          else if (!track.unlocked) paintMark(g, LOCK_MARK, 1, 'ink.faded', 3);
          else paintMark(g, NOTE_MARK, 1, 'ink', 3);

          g.text(titleTxt, 10, 0, track.unlocked ? 'ink' : 'ink.faded');
          g.text(bpmTxt, listW - 2 - bpmW, 2, track.playing ? 'ember.dk' : 'ink.faded', false, SMALL);

          // Sleek 2px energy/tempo bar along bottom of row (y = 11..13)
          g.fill(10, 11, barW, 2, 'clay.sh');
          const fillW = Math.round(barW * energyFrac);
          if (fillW > 0) {
            const fillCol: Colour = track.playing ? 'ember' : track.unlocked ? 'violet.dk' : 'clay.dk';
            g.fill(10, 11, fillW, 2, fillCol);
          }
        },
      });
      rowNode.on = {
        ...rowNode.on,
        wheel: (ev) => {
          if (!scrollable) return false;
          v.onScroll(ev.notches > 0 ? 1 : -1);
          return true;
        },
      };
      left.push(rowNode);
    }

    if (scrollable) {
      if (at > 0) left.push(scrollArrow('jk.up', 115, LIST_TOP, -1, () => v.onScroll(-1)));
      if (at < maxScroll) left.push(scrollArrow('jk.down', 115, LIST_TOP + JUKEBOX_LIST_VISIBLE * ROW_H - 10, 1, () => v.onScroll(1)));
    }
  }

  // y = 129: Divider rule above footer
  left.push(rule(129));

  // y = 132..144: Playback Mode Footer (strictly <= 148)
  const modeBg: Colour = v.playbackMode === 'pinned'
    ? 'violet.dk'
    : v.playbackMode === 'muted'
      ? 'blood.dk'
      : 'growth.dk';
  left.push(studioToggle(
    'jk.btn.mode',
    0,
    132,
    72,
    12,
    v.playbackModeLabel,
    true,
    modeBg,
    () => v.onToggleAutoMood(),
  ));

  const pinDisabled = !sel || !sel.unlocked;
  const pinActive = Boolean(sel && sel.playing && v.playbackMode === 'pinned');
  const pinLabel = sel && sel.playing ? w.pinnedBtnLabel : w.pinBtnLabel;
  left.push(studioToggle(
    'jk.btn.pin',
    74,
    132,
    52,
    12,
    pinLabel,
    pinActive,
    'ember.dk',
    () => {
      if (sel && sel.unlocked) v.onSelectTrack(sel.id);
    },
    pinDisabled,
  ));

  // ---- Right Page (126 x 148): Photo Studio & Track Detail ----
  const right: Node[] = [
    pageHeading({ x: 0, y: 0, w: PW, text: cut(w.studioTitle, PW) }),
  ];

  // y = 14..38: Selected Track Detail Plate (w = 126, h = 24, recessed clay box)
  const selStatusTxt = sel ? cutSmall(sel.statusLabel, 38) : '';
  const selStatusW = selStatusTxt ? measure(selStatusTxt, SMALL) : 0;
  const selTitleTxt = sel ? cut(sel.title, Math.max(24, PW - 8 - selStatusW - 4)) : '';
  const selMetaTxt = sel ? cutSmall(sel.metaLine, PW - 8) : cutSmall(w.emptyText, PW - 8);
  const selStatusCol: Colour = sel
    ? (sel.playing ? 'ember.dk' : sel.pinned ? 'violet.dk' : sel.unlocked ? 'growth.dk' : 'ink.faded')
    : 'ink.faded';

  right.push({
    id: 'jk.detail',
    x: 0,
    y: 14,
    w: PW,
    h: 24,
    read: { text: sel ? `${sel.title} ${sel.statusLabel} ${sel.metaLine}` : w.emptyText },
    paint: (g) => {
      g.fill(0, 0, PW, 24, 'clay.sh');
      g.fill(1, 1, PW - 2, 22, 'clay.face');
      if (sel) {
        g.text(selTitleTxt, 4, 2, sel.unlocked ? 'ink' : 'ink.faded');
        if (selStatusTxt) g.text(selStatusTxt, PW - 4 - selStatusW, 4, selStatusCol, false, SMALL);
        g.text(selMetaTxt, 4, 14, 'ink.faded', false, SMALL);
      } else {
        g.text(selMetaTxt, 4, 9, 'ink.faded', false, SMALL);
      }
    },
  });

  // y = 41: Rule
  right.push(rule(41));

  // y = 44..76: Atmosphere / Time-of-Day Presets (heading + 2x2 grid)
  const presetHeadTxt = cutSmall(w.presetHead, PW);
  right.push({
    x: 0,
    y: 44,
    w: PW,
    h: 7,
    read: { text: w.presetHead },
    paint: (g) => g.text(presetHeadTxt, 0, 1, 'ink.faded', false, SMALL),
  });

  const presetMap = new Map<PhotoPresetKey, PhotoPresetView>(v.presets.map((p) => [p.id, p]));
  PHOTO_PRESET_KEYS.forEach((pKey, i) => {
    const col = i % 2;
    const row = Math.floor(i / 2);
    const p = presetMap.get(pKey);
    const label = p ? p.label : pKey;
    const active = Boolean(p?.active);
    right.push(smallPill(
      `jk.pre.${pKey}`,
      col * 65,
      52 + row * 13,
      61,
      cutSmall(label, 57),
      active,
      () => v.onPreset(pKey),
      { activeBg: PRESET_ACCENTS[pKey] },
    ));
  });

  // y = 78: Rule
  right.push(rule(78));

  // y = 81..100: FOV Selector (heading + right-aligned readout + 4 chips)
  const fovValTxt = cutSmall(v.fovLabel, 38);
  const fovValW = measure(fovValTxt, SMALL);
  const fovHeadTxt = cutSmall(w.fovHead, Math.max(24, PW - fovValW - 4));
  right.push({
    x: 0,
    y: 81,
    w: PW,
    h: 7,
    read: { text: `${w.fovHead} ${v.fovLabel}` },
    paint: (g) => {
      g.text(fovHeadTxt, 0, 1, 'ink.faded', false, SMALL);
      g.text(fovValTxt, PW - fovValW, 1, 'ink', false, SMALL);
    },
  });

  PHOTO_FOV_KEYS.forEach((fovVal, i) => {
    right.push(smallPill(
      `jk.fov.${fovVal}`,
      i * 32,
      89,
      30,
      String(fovVal),
      v.fov === fovVal,
      () => v.onFov(fovVal),
      { activeBg: 'arm.dk' },
    ));
  });

  // y = 104: Rule
  right.push(rule(104));

  // y = 107..143: Framing Controls (heading + Clean Frame toggle + Free Orbit & Pause Frame toggles)
  const frameHeadTxt = cutSmall(w.frameHead, PW);
  right.push({
    x: 0,
    y: 107,
    w: PW,
    h: 7,
    read: { text: w.frameHead },
    paint: (g) => g.text(frameHeadTxt, 0, 1, 'ink.faded', false, SMALL),
  });

  right.push(studioToggle(
    'jk.tog.hud',
    0,
    116,
    PW,
    12,
    v.hudLabel,
    v.cleanFrame,
    'growth.dk',
    () => v.onToggleCleanFrame(),
  ));

  right.push(studioToggle(
    'jk.tog.orbit',
    0,
    131,
    61,
    12,
    w.freeOrbitLabel,
    v.freeOrbit,
    'violet.dk',
    () => v.onToggleFreeOrbit(),
  ));

  right.push(studioToggle(
    'jk.tog.pause',
    65,
    131,
    61,
    12,
    w.pauseFrameLabel,
    v.pausedFrame,
    'ember.dk',
    () => v.onTogglePausedFrame(),
  ));

  return { left, right };
}
