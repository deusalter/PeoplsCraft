// Interactive Realm Atlas & Waystone Fast-Travel spread inside the Journal's Standing section.
// Pure kit layout: carries no prose of its own, reads every word from the view, and uses only the 49 named palette tones.
import { SMALL } from '../../font/face';
import { centreX, measure } from '../../font/measure';
import { cut } from '../../font/wrap';
import type { Node } from '../../node';
import type { Colour } from '../../palette';
import { PAGE_TEXT, pageHeading, pageRow } from '../../parts/book';
import { button } from '../../parts/button';
import type { Surface } from '../../surface';
import { para } from '../books-common';
import { smallPill } from './recipes';

export type AtlasRealmGroup = 'all' | 'overworld' | 'dungeons' | 'hollow' | 'islands' | 'domains';

export const ATLAS_LIST_VISIBLE = 5;

export const ATLAS_GROUP_KEYS: readonly AtlasRealmGroup[] = [
  'all',
  'overworld',
  'dungeons',
  'hollow',
  'islands',
  'domains',
] as const;

export interface AtlasRowView {
  readonly id: string;
  readonly name: string;
  readonly realmLabel: string;
  readonly summary: string;
  readonly powerLabel: string;
  readonly tier: number;
  readonly bossName: string | null;
  readonly bossDefeated: boolean;
  readonly discovered: boolean;
  readonly unlocked: boolean;
  readonly activeRealm: boolean;
  readonly waystoneLinked: boolean;
  readonly travelReady: boolean;
}

export interface AtlasSpreadWords {
  readonly title: string;
  readonly standingTab: string;
  readonly townTab?: string;
  readonly atlasTab: string;
  readonly studioTab?: string;
  readonly shrinesTab?: string;
  readonly reliquaryTab?: string;
  readonly grimoireTab?: string;
  readonly expeditionsTab?: string;
  readonly vaultsTab?: string;
  readonly sanctumTab?: string;
  readonly atelierTab?: string;
  readonly armoryTab?: string;
  readonly horizonTab?: string;
  readonly vanguardTab?: string;
  readonly zenithTab?: string;
  readonly dominionTab?: string;
  readonly firmamentTab?: string;
  readonly bastionTab?: string;
  readonly wellspringTab?: string;
  readonly chronicleTab?: string;
  readonly requiemTab?: string;
  readonly solsticeTab?: string;
  readonly vesperTab?: string;
  readonly aegisTab?: string;
  readonly beaconTab?: string;
  readonly eclipseTab?: string;
  readonly halcyonTab?: string;
  readonly solariumTab?: string;
  readonly meridianTab?: string;
  readonly astrolabeTab?: string;
  readonly prismariumTab?: string;
  readonly reliquariumTab?: string;
  readonly groupLabels: Readonly<Record<AtlasRealmGroup, string>>;
  readonly hereTag: string;
  readonly unlockedTag: string;
  readonly lockedTag: string;
  readonly linkedTag: string;
  readonly bossSlainTag: string;
  readonly bossLiveTag: string;
  readonly travelBtn: string;
  readonly travelLocked: string;
  readonly emptyText: string;
}

export interface AtlasSpreadView {
  readonly activeGroup: AtlasRealmGroup;
  readonly rows: readonly AtlasRowView[];
  readonly rowIdx: number;
  readonly scroll: number;
  readonly tallyText: string;
  readonly chargesText: string;
  readonly words: AtlasSpreadWords;
  onStandingMode(): void;
  onTownMode?(): void;
  onStudioMode?(): void;
  onShrinesMode?(): void;
  onReliquaryMode?(): void;
  onGrimoireMode?(): void;
  onExpeditionsMode?(): void;
  onVaultsMode?(): void;
  onSanctumMode?(): void;
  onAtelierMode?(): void;
  onArmoryMode?(): void;
  onHorizonMode?(): void;
  onVanguardMode?(): void;
  onZenithMode?(): void;
  onDominionMode?(): void;
  onFirmamentMode?(): void;
  onBastionMode?(): void;
  onWellspringMode?(): void;
  onChronicleMode?(): void;
  onRequiemMode?(): void;
  onSolsticeMode?(): void;
  onVesperMode?(): void;
  onAegisMode?(): void;
  onBeaconMode?(): void;
  onEclipseMode?(): void;
  onHalcyonMode?(): void;
  onSolariumMode?(): void;
  onMeridianMode?(): void;
  onAstrolabeMode?(): void;
  onPrismariumMode?(): void;
  onReliquariumMode?(): void;
  onGroup(g: AtlasRealmGroup): void;
  onRow(i: number): void;
  onScroll(d: number): void;
  onTravel(destId: string): void;
}

const PW = PAGE_TEXT.w;
const LIST_TOP = 48;
const ROW_H = 19;
const SCROLL_LIST_W = 113;

const LOCK_MARK = ['.###.', '.#.#.', '#####', '##.##', '#####'];

const GROUP_ACCENTS: Readonly<Record<AtlasRealmGroup, Colour>> = {
  all: 'root.2',
  overworld: 'growth.dk',
  dungeons: 'ember.dk',
  hollow: 'violet.dk',
  islands: 'cyan.dk',
  domains: 'rose.dk',
};

function paintMark(g: Surface, rows: readonly string[], x: number, c: Colour, y: number): void {
  rows.forEach((r, j) => {
    for (let i = 0; i < r.length; i++) if (r[i] === '#') g.fill(x + i, y + j, 1, 1, c);
  });
}

/** Normalize text to the exact glyph set supported by SMALL (ASCII uppercase/digits + basic punctuation, zero tofu). */
function cleanSmall(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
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

/** Wrap text for SMALL font to at most `maxLines` lines, truncating overflow with ASCII `...`. */
function wrapSmall(text: string, maxW: number, maxLines: number): string[] {
  const clean = cleanSmall(text);
  if (!clean || maxLines <= 0) return [];
  const words = clean.split(' ');
  const lines: string[] = [];
  let cur = '';
  for (let i = 0; i < words.length; i++) {
    const w = words[i];
    const next = cur ? `${cur} ${w}` : w;
    if (measure(next, SMALL) <= maxW) {
      cur = next;
      continue;
    }
    if (lines.length + 1 >= maxLines) {
      const rest = cur ? `${cur} ${words.slice(i).join(' ')}` : words.slice(i).join(' ');
      lines.push(cutSmall(rest, maxW));
      return lines;
    }
    if (cur) {
      lines.push(cur);
      cur = w;
    } else {
      lines.push(cutSmall(w, maxW));
      cur = '';
    }
  }
  if (cur) lines.push(cur);
  return lines.slice(0, maxLines);
}

function groupChip(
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

/** Build the left and right page nodes (each 126 x 148) for the Journal Realm Atlas & Waystone Fast-Travel spread. */
export function atlasPages(v: AtlasSpreadView): { left: Node[]; right: Node[] } {
  const w = v.words;
  const rows = v.rows;
  const maxScroll = Math.max(0, rows.length - ATLAS_LIST_VISIBLE);
  const at = Math.max(0, Math.min(maxScroll, v.scroll));
  const chosen = rows.length ? Math.max(0, Math.min(rows.length - 1, v.rowIdx)) : 0;

  // ---- Left Page (126 x 148): Header + 6 Realm Chips + Tally + 5 Destination Rows ----
  const left: Node[] = v.onReliquariumMode && w.reliquariumTab
    ? v.onTownMode && w.townTab
      ? [
        smallPill('jr.atlas.standing', 0, 0, 38, cutSmall(w.standingTab, 34), false, () => v.onStandingMode()),
        smallPill('jr.atlas.town', 40, 0, 24, cutSmall(w.townTab, 20), false, () => v.onTownMode?.()),
        smallPill('jr.atlas.atlas', 66, 0, 26, cutSmall(w.atlasTab, 22), true, () => {}),
        smallPill('jr.atlas.reliquarium', 94, 0, 32, cutSmall(w.reliquariumTab, 28), false, () => v.onReliquariumMode?.()),
      ]
      : [
        smallPill('jr.atlas.standing', 0, 0, 46, cutSmall(w.standingTab, 42), false, () => v.onStandingMode()),
        smallPill('jr.atlas.atlas', 48, 0, 44, cutSmall(w.atlasTab, 40), true, () => {}),
        smallPill('jr.atlas.reliquarium', 94, 0, 32, cutSmall(w.reliquariumTab, 28), false, () => v.onReliquariumMode?.()),
      ]
    : v.onPrismariumMode && w.prismariumTab
    ? v.onTownMode && w.townTab
      ? [
        smallPill('jr.atlas.standing', 0, 0, 38, cutSmall(w.standingTab, 34), false, () => v.onStandingMode()),
        smallPill('jr.atlas.town', 40, 0, 24, cutSmall(w.townTab, 20), false, () => v.onTownMode?.()),
        smallPill('jr.atlas.atlas', 66, 0, 26, cutSmall(w.atlasTab, 22), true, () => {}),
        smallPill('jr.atlas.prismarium', 94, 0, 32, cutSmall(w.prismariumTab, 28), false, () => v.onPrismariumMode?.()),
      ]
      : [
        smallPill('jr.atlas.standing', 0, 0, 46, cutSmall(w.standingTab, 42), false, () => v.onStandingMode()),
        smallPill('jr.atlas.atlas', 48, 0, 44, cutSmall(w.atlasTab, 40), true, () => {}),
        smallPill('jr.atlas.prismarium', 94, 0, 32, cutSmall(w.prismariumTab, 28), false, () => v.onPrismariumMode?.()),
      ]
    : v.onAstrolabeMode && w.astrolabeTab
    ? v.onTownMode && w.townTab
      ? [
        smallPill('jr.atlas.standing', 0, 0, 38, cutSmall(w.standingTab, 34), false, () => v.onStandingMode()),
        smallPill('jr.atlas.town', 40, 0, 24, cutSmall(w.townTab, 20), false, () => v.onTownMode?.()),
        smallPill('jr.atlas.atlas', 66, 0, 26, cutSmall(w.atlasTab, 22), true, () => {}),
        smallPill('jr.atlas.astrolabe', 94, 0, 32, cutSmall(w.astrolabeTab, 28), false, () => v.onAstrolabeMode?.()),
      ]
      : [
        smallPill('jr.atlas.standing', 0, 0, 46, cutSmall(w.standingTab, 42), false, () => v.onStandingMode()),
        smallPill('jr.atlas.atlas', 48, 0, 44, cutSmall(w.atlasTab, 40), true, () => {}),
        smallPill('jr.atlas.astrolabe', 94, 0, 32, cutSmall(w.astrolabeTab, 28), false, () => v.onAstrolabeMode?.()),
      ]
    : v.onMeridianMode && w.meridianTab
    ? v.onTownMode && w.townTab
      ? [
        smallPill('jr.atlas.standing', 0, 0, 38, cutSmall(w.standingTab, 34), false, () => v.onStandingMode()),
        smallPill('jr.atlas.town', 40, 0, 24, cutSmall(w.townTab, 20), false, () => v.onTownMode?.()),
        smallPill('jr.atlas.atlas', 66, 0, 26, cutSmall(w.atlasTab, 22), true, () => {}),
        smallPill('jr.atlas.meridian', 94, 0, 32, cutSmall(w.meridianTab, 28), false, () => v.onMeridianMode?.()),
      ]
      : [
        smallPill('jr.atlas.standing', 0, 0, 46, cutSmall(w.standingTab, 42), false, () => v.onStandingMode()),
        smallPill('jr.atlas.atlas', 48, 0, 44, cutSmall(w.atlasTab, 40), true, () => {}),
        smallPill('jr.atlas.meridian', 94, 0, 32, cutSmall(w.meridianTab, 28), false, () => v.onMeridianMode?.()),
      ]
    : v.onSolariumMode && w.solariumTab
    ? v.onTownMode && w.townTab
      ? [
        smallPill('jr.atlas.standing', 0, 0, 38, cutSmall(w.standingTab, 34), false, () => v.onStandingMode()),
        smallPill('jr.atlas.town', 40, 0, 24, cutSmall(w.townTab, 20), false, () => v.onTownMode?.()),
        smallPill('jr.atlas.atlas', 66, 0, 26, cutSmall(w.atlasTab, 22), true, () => {}),
        smallPill('jr.atlas.solarium', 94, 0, 32, cutSmall(w.solariumTab, 28), false, () => v.onSolariumMode?.()),
      ]
      : [
        smallPill('jr.atlas.standing', 0, 0, 46, cutSmall(w.standingTab, 42), false, () => v.onStandingMode()),
        smallPill('jr.atlas.atlas', 48, 0, 44, cutSmall(w.atlasTab, 40), true, () => {}),
        smallPill('jr.atlas.solarium', 94, 0, 32, cutSmall(w.solariumTab, 28), false, () => v.onSolariumMode?.()),
      ]
    : v.onHalcyonMode && w.halcyonTab
    ? v.onTownMode && w.townTab
      ? [
        smallPill('jr.atlas.standing', 0, 0, 38, cutSmall(w.standingTab, 34), false, () => v.onStandingMode()),
        smallPill('jr.atlas.town', 40, 0, 24, cutSmall(w.townTab, 20), false, () => v.onTownMode?.()),
        smallPill('jr.atlas.atlas', 66, 0, 26, cutSmall(w.atlasTab, 22), true, () => {}),
        smallPill('jr.atlas.halcyon', 94, 0, 32, cutSmall(w.halcyonTab, 28), false, () => v.onHalcyonMode?.()),
      ]
      : [
        smallPill('jr.atlas.standing', 0, 0, 46, cutSmall(w.standingTab, 42), false, () => v.onStandingMode()),
        smallPill('jr.atlas.atlas', 48, 0, 44, cutSmall(w.atlasTab, 40), true, () => {}),
        smallPill('jr.atlas.halcyon', 94, 0, 32, cutSmall(w.halcyonTab, 28), false, () => v.onHalcyonMode?.()),
      ]
    : v.onEclipseMode && w.eclipseTab
    ? v.onTownMode && w.townTab
      ? [
        smallPill('jr.atlas.standing', 0, 0, 38, cutSmall(w.standingTab, 34), false, () => v.onStandingMode()),
        smallPill('jr.atlas.town', 40, 0, 24, cutSmall(w.townTab, 20), false, () => v.onTownMode?.()),
        smallPill('jr.atlas.atlas', 66, 0, 26, cutSmall(w.atlasTab, 22), true, () => {}),
        smallPill('jr.atlas.eclipse', 94, 0, 32, cutSmall(w.eclipseTab, 28), false, () => v.onEclipseMode?.()),
      ]
      : [
        smallPill('jr.atlas.standing', 0, 0, 46, cutSmall(w.standingTab, 42), false, () => v.onStandingMode()),
        smallPill('jr.atlas.atlas', 48, 0, 44, cutSmall(w.atlasTab, 40), true, () => {}),
        smallPill('jr.atlas.eclipse', 94, 0, 32, cutSmall(w.eclipseTab, 28), false, () => v.onEclipseMode?.()),
      ]
    : v.onBeaconMode && w.beaconTab
    ? v.onTownMode && w.townTab
      ? [
        smallPill('jr.atlas.standing', 0, 0, 38, cutSmall(w.standingTab, 34), false, () => v.onStandingMode()),
        smallPill('jr.atlas.town', 40, 0, 24, cutSmall(w.townTab, 20), false, () => v.onTownMode?.()),
        smallPill('jr.atlas.atlas', 66, 0, 26, cutSmall(w.atlasTab, 22), true, () => {}),
        smallPill('jr.atlas.beacon', 94, 0, 32, cutSmall(w.beaconTab, 28), false, () => v.onBeaconMode?.()),
      ]
      : [
        smallPill('jr.atlas.standing', 0, 0, 46, cutSmall(w.standingTab, 42), false, () => v.onStandingMode()),
        smallPill('jr.atlas.atlas', 48, 0, 44, cutSmall(w.atlasTab, 40), true, () => {}),
        smallPill('jr.atlas.beacon', 94, 0, 32, cutSmall(w.beaconTab, 28), false, () => v.onBeaconMode?.()),
      ]
    : v.onAegisMode && w.aegisTab
    ? v.onTownMode && w.townTab
      ? [
        smallPill('jr.atlas.standing', 0, 0, 38, cutSmall(w.standingTab, 34), false, () => v.onStandingMode()),
        smallPill('jr.atlas.town', 40, 0, 24, cutSmall(w.townTab, 20), false, () => v.onTownMode?.()),
        smallPill('jr.atlas.atlas', 66, 0, 26, cutSmall(w.atlasTab, 22), true, () => {}),
        smallPill('jr.atlas.aegis', 94, 0, 32, cutSmall(w.aegisTab, 28), false, () => v.onAegisMode?.()),
      ]
      : [
        smallPill('jr.atlas.standing', 0, 0, 46, cutSmall(w.standingTab, 42), false, () => v.onStandingMode()),
        smallPill('jr.atlas.atlas', 48, 0, 44, cutSmall(w.atlasTab, 40), true, () => {}),
        smallPill('jr.atlas.aegis', 94, 0, 32, cutSmall(w.aegisTab, 28), false, () => v.onAegisMode?.()),
      ]
    : v.onVesperMode && w.vesperTab
    ? v.onTownMode && w.townTab
      ? [
        smallPill('jr.atlas.standing', 0, 0, 38, cutSmall(w.standingTab, 34), false, () => v.onStandingMode()),
        smallPill('jr.atlas.town', 40, 0, 24, cutSmall(w.townTab, 20), false, () => v.onTownMode?.()),
        smallPill('jr.atlas.atlas', 66, 0, 26, cutSmall(w.atlasTab, 22), true, () => {}),
        smallPill('jr.atlas.vesper', 94, 0, 32, cutSmall(w.vesperTab, 28), false, () => v.onVesperMode?.()),
      ]
      : [
        smallPill('jr.atlas.standing', 0, 0, 46, cutSmall(w.standingTab, 42), false, () => v.onStandingMode()),
        smallPill('jr.atlas.atlas', 48, 0, 44, cutSmall(w.atlasTab, 40), true, () => {}),
        smallPill('jr.atlas.vesper', 94, 0, 32, cutSmall(w.vesperTab, 28), false, () => v.onVesperMode?.()),
      ]
    : v.onSolsticeMode && w.solsticeTab
    ? v.onTownMode && w.townTab
      ? [
        smallPill('jr.atlas.standing', 0, 0, 38, cutSmall(w.standingTab, 34), false, () => v.onStandingMode()),
        smallPill('jr.atlas.town', 40, 0, 24, cutSmall(w.townTab, 20), false, () => v.onTownMode?.()),
        smallPill('jr.atlas.atlas', 66, 0, 26, cutSmall(w.atlasTab, 22), true, () => {}),
        smallPill('jr.atlas.solstice', 94, 0, 32, cutSmall(w.solsticeTab, 28), false, () => v.onSolsticeMode?.()),
      ]
      : [
        smallPill('jr.atlas.standing', 0, 0, 46, cutSmall(w.standingTab, 42), false, () => v.onStandingMode()),
        smallPill('jr.atlas.atlas', 48, 0, 44, cutSmall(w.atlasTab, 40), true, () => {}),
        smallPill('jr.atlas.solstice', 94, 0, 32, cutSmall(w.solsticeTab, 28), false, () => v.onSolsticeMode?.()),
      ]
    : v.onRequiemMode && w.requiemTab
    ? v.onTownMode && w.townTab
      ? [
        smallPill('jr.atlas.standing', 0, 0, 38, cutSmall(w.standingTab, 34), false, () => v.onStandingMode()),
        smallPill('jr.atlas.town', 40, 0, 24, cutSmall(w.townTab, 20), false, () => v.onTownMode?.()),
        smallPill('jr.atlas.atlas', 66, 0, 26, cutSmall(w.atlasTab, 22), true, () => {}),
        smallPill('jr.atlas.requiem', 94, 0, 32, cutSmall(w.requiemTab, 28), false, () => v.onRequiemMode?.()),
      ]
      : [
        smallPill('jr.atlas.standing', 0, 0, 46, cutSmall(w.standingTab, 42), false, () => v.onStandingMode()),
        smallPill('jr.atlas.atlas', 48, 0, 44, cutSmall(w.atlasTab, 40), true, () => {}),
        smallPill('jr.atlas.requiem', 94, 0, 32, cutSmall(w.requiemTab, 28), false, () => v.onRequiemMode?.()),
      ]
    : v.onChronicleMode && w.chronicleTab
    ? v.onTownMode && w.townTab
      ? [
        smallPill('jr.atlas.standing', 0, 0, 38, cutSmall(w.standingTab, 34), false, () => v.onStandingMode()),
        smallPill('jr.atlas.town', 40, 0, 24, cutSmall(w.townTab, 20), false, () => v.onTownMode?.()),
        smallPill('jr.atlas.atlas', 66, 0, 26, cutSmall(w.atlasTab, 22), true, () => {}),
        smallPill('jr.atlas.chronicle', 94, 0, 32, cutSmall(w.chronicleTab, 28), false, () => v.onChronicleMode?.()),
      ]
      : [
        smallPill('jr.atlas.standing', 0, 0, 46, cutSmall(w.standingTab, 42), false, () => v.onStandingMode()),
        smallPill('jr.atlas.atlas', 48, 0, 44, cutSmall(w.atlasTab, 40), true, () => {}),
        smallPill('jr.atlas.chronicle', 94, 0, 32, cutSmall(w.chronicleTab, 28), false, () => v.onChronicleMode?.()),
      ]
    : v.onWellspringMode && w.wellspringTab
    ? v.onTownMode && w.townTab
      ? [
        smallPill('jr.atlas.standing', 0, 0, 38, cutSmall(w.standingTab, 34), false, () => v.onStandingMode()),
        smallPill('jr.atlas.town', 40, 0, 24, cutSmall(w.townTab, 20), false, () => v.onTownMode?.()),
        smallPill('jr.atlas.atlas', 66, 0, 26, cutSmall(w.atlasTab, 22), true, () => {}),
        smallPill('jr.atlas.wellspring', 94, 0, 32, cutSmall(w.wellspringTab, 28), false, () => v.onWellspringMode?.()),
      ]
      : [
        smallPill('jr.atlas.standing', 0, 0, 46, cutSmall(w.standingTab, 42), false, () => v.onStandingMode()),
        smallPill('jr.atlas.atlas', 48, 0, 44, cutSmall(w.atlasTab, 40), true, () => {}),
        smallPill('jr.atlas.wellspring', 94, 0, 32, cutSmall(w.wellspringTab, 28), false, () => v.onWellspringMode?.()),
      ]
    : v.onBastionMode && w.bastionTab
    ? v.onTownMode && w.townTab
      ? [
        smallPill('jr.atlas.standing', 0, 0, 38, cutSmall(w.standingTab, 34), false, () => v.onStandingMode()),
        smallPill('jr.atlas.town', 40, 0, 24, cutSmall(w.townTab, 20), false, () => v.onTownMode?.()),
        smallPill('jr.atlas.atlas', 66, 0, 26, cutSmall(w.atlasTab, 22), true, () => {}),
        smallPill('jr.atlas.bastion', 94, 0, 32, cutSmall(w.bastionTab, 28), false, () => v.onBastionMode?.()),
      ]
      : [
        smallPill('jr.atlas.standing', 0, 0, 46, cutSmall(w.standingTab, 42), false, () => v.onStandingMode()),
        smallPill('jr.atlas.atlas', 48, 0, 44, cutSmall(w.atlasTab, 40), true, () => {}),
        smallPill('jr.atlas.bastion', 94, 0, 32, cutSmall(w.bastionTab, 28), false, () => v.onBastionMode?.()),
      ]
    : v.onTownMode && w.townTab && v.onFirmamentMode && w.firmamentTab
    ? [
      smallPill('jr.atlas.standing', 0, 0, 38, cutSmall(w.standingTab, 34), false, () => v.onStandingMode()),
      smallPill('jr.atlas.town', 40, 0, 24, cutSmall(w.townTab, 20), false, () => v.onTownMode?.()),
      smallPill('jr.atlas.atlas', 66, 0, 26, cutSmall(w.atlasTab, 22), true, () => {}),
      smallPill('jr.atlas.firmament', 94, 0, 32, cutSmall(w.firmamentTab, 28), false, () => v.onFirmamentMode?.()),
    ]
    : v.onTownMode && w.townTab && v.onDominionMode && w.dominionTab
    ? [
      smallPill('jr.atlas.standing', 0, 0, 38, cutSmall(w.standingTab, 34), false, () => v.onStandingMode()),
      smallPill('jr.atlas.town', 40, 0, 24, cutSmall(w.townTab, 20), false, () => v.onTownMode?.()),
      smallPill('jr.atlas.atlas', 66, 0, 26, cutSmall(w.atlasTab, 22), true, () => {}),
      smallPill('jr.atlas.dominion', 94, 0, 32, cutSmall(w.dominionTab, 28), false, () => v.onDominionMode?.()),
    ]
    : v.onTownMode && w.townTab && v.onZenithMode && w.zenithTab
    ? [
      smallPill('jr.atlas.standing', 0, 0, 38, cutSmall(w.standingTab, 34), false, () => v.onStandingMode()),
      smallPill('jr.atlas.town', 40, 0, 24, cutSmall(w.townTab, 20), false, () => v.onTownMode?.()),
      smallPill('jr.atlas.atlas', 66, 0, 26, cutSmall(w.atlasTab, 22), true, () => {}),
      smallPill('jr.atlas.zenith', 94, 0, 32, cutSmall(w.zenithTab, 28), false, () => v.onZenithMode?.()),
    ]
    : v.onTownMode && w.townTab && v.onVanguardMode && w.vanguardTab
    ? [
      smallPill('jr.atlas.standing', 0, 0, 38, cutSmall(w.standingTab, 34), false, () => v.onStandingMode()),
      smallPill('jr.atlas.town', 40, 0, 24, cutSmall(w.townTab, 20), false, () => v.onTownMode?.()),
      smallPill('jr.atlas.atlas', 66, 0, 26, cutSmall(w.atlasTab, 22), true, () => {}),
      smallPill('jr.atlas.vanguard', 94, 0, 32, cutSmall(w.vanguardTab, 28), false, () => v.onVanguardMode?.()),
    ]
    : v.onTownMode && w.townTab && v.onHorizonMode && w.horizonTab
    ? [
      smallPill('jr.atlas.standing', 0, 0, 38, cutSmall(w.standingTab, 34), false, () => v.onStandingMode()),
      smallPill('jr.atlas.town', 40, 0, 24, cutSmall(w.townTab, 20), false, () => v.onTownMode?.()),
      smallPill('jr.atlas.atlas', 66, 0, 26, cutSmall(w.atlasTab, 22), true, () => {}),
      smallPill('jr.atlas.horizon', 94, 0, 32, cutSmall(w.horizonTab, 28), false, () => v.onHorizonMode?.()),
    ]
    : v.onTownMode && w.townTab && v.onArmoryMode && w.armoryTab
    ? [
      smallPill('jr.atlas.standing', 0, 0, 38, cutSmall(w.standingTab, 34), false, () => v.onStandingMode()),
      smallPill('jr.atlas.town', 40, 0, 24, cutSmall(w.townTab, 20), false, () => v.onTownMode?.()),
      smallPill('jr.atlas.atlas', 66, 0, 26, cutSmall(w.atlasTab, 22), true, () => {}),
      smallPill('jr.atlas.armory', 94, 0, 32, cutSmall(w.armoryTab, 28), false, () => v.onArmoryMode?.()),
    ]
    : v.onTownMode && w.townTab && v.onAtelierMode && w.atelierTab
    ? [
      smallPill('jr.atlas.standing', 0, 0, 38, cutSmall(w.standingTab, 34), false, () => v.onStandingMode()),
      smallPill('jr.atlas.town', 40, 0, 24, cutSmall(w.townTab, 20), false, () => v.onTownMode?.()),
      smallPill('jr.atlas.atlas', 66, 0, 26, cutSmall(w.atlasTab, 22), true, () => {}),
      smallPill('jr.atlas.atelier', 94, 0, 32, cutSmall(w.atelierTab, 28), false, () => v.onAtelierMode?.()),
    ]
    : v.onTownMode && w.townTab && v.onSanctumMode && w.sanctumTab
    ? [
      smallPill('jr.atlas.standing', 0, 0, 38, cutSmall(w.standingTab, 34), false, () => v.onStandingMode()),
      smallPill('jr.atlas.town', 40, 0, 24, cutSmall(w.townTab, 20), false, () => v.onTownMode?.()),
      smallPill('jr.atlas.atlas', 66, 0, 26, cutSmall(w.atlasTab, 22), true, () => {}),
      smallPill('jr.atlas.sanctum', 94, 0, 32, cutSmall(w.sanctumTab, 28), false, () => v.onSanctumMode?.()),
    ]
    : v.onTownMode && w.townTab && v.onVaultsMode && w.vaultsTab
    ? [
      smallPill('jr.atlas.standing', 0, 0, 38, cutSmall(w.standingTab, 34), false, () => v.onStandingMode()),
      smallPill('jr.atlas.town', 40, 0, 24, cutSmall(w.townTab, 20), false, () => v.onTownMode?.()),
      smallPill('jr.atlas.atlas', 66, 0, 26, cutSmall(w.atlasTab, 22), true, () => {}),
      smallPill('jr.atlas.vaults', 94, 0, 32, cutSmall(w.vaultsTab, 28), false, () => v.onVaultsMode?.()),
    ]
    : v.onTownMode && w.townTab && v.onExpeditionsMode && w.expeditionsTab
    ? [
      smallPill('jr.atlas.standing', 0, 0, 38, cutSmall(w.standingTab, 34), false, () => v.onStandingMode()),
      smallPill('jr.atlas.town', 40, 0, 24, cutSmall(w.townTab, 20), false, () => v.onTownMode?.()),
      smallPill('jr.atlas.atlas', 66, 0, 26, cutSmall(w.atlasTab, 22), true, () => {}),
      smallPill('jr.atlas.expeditions', 94, 0, 32, cutSmall(w.expeditionsTab, 28), false, () => v.onExpeditionsMode?.()),
    ]
    : v.onTownMode && w.townTab && v.onGrimoireMode && w.grimoireTab
    ? [
      smallPill('jr.atlas.standing', 0, 0, 38, cutSmall(w.standingTab, 34), false, () => v.onStandingMode()),
      smallPill('jr.atlas.town', 40, 0, 24, cutSmall(w.townTab, 20), false, () => v.onTownMode?.()),
      smallPill('jr.atlas.atlas', 66, 0, 26, cutSmall(w.atlasTab, 22), true, () => {}),
      smallPill('jr.atlas.grimoire', 94, 0, 32, cutSmall(w.grimoireTab, 28), false, () => v.onGrimoireMode?.()),
    ]
    : v.onTownMode && w.townTab && v.onReliquaryMode && w.reliquaryTab
      ? [
        smallPill('jr.atlas.standing', 0, 0, 38, cutSmall(w.standingTab, 34), false, () => v.onStandingMode()),
        smallPill('jr.atlas.town', 40, 0, 24, cutSmall(w.townTab, 20), false, () => v.onTownMode?.()),
        smallPill('jr.atlas.atlas', 66, 0, 26, cutSmall(w.atlasTab, 22), true, () => {}),
        smallPill('jr.atlas.reliquary', 94, 0, 32, cutSmall(w.reliquaryTab, 28), false, () => v.onReliquaryMode?.()),
      ]
      : v.onTownMode && w.townTab && v.onShrinesMode && w.shrinesTab
        ? [
          smallPill('jr.atlas.standing', 0, 0, 38, cutSmall(w.standingTab, 34), false, () => v.onStandingMode()),
          smallPill('jr.atlas.town', 40, 0, 26, cutSmall(w.townTab, 22), false, () => v.onTownMode?.()),
          smallPill('jr.atlas.atlas', 68, 0, 28, cutSmall(w.atlasTab, 24), true, () => {}),
          smallPill('jr.atlas.shrines', 98, 0, 28, cutSmall(w.shrinesTab, 24), false, () => v.onShrinesMode?.()),
        ]
        : v.onTownMode && w.townTab && v.onStudioMode && w.studioTab
          ? [
            smallPill('jr.atlas.standing', 0, 0, 38, cutSmall(w.standingTab, 34), false, () => v.onStandingMode()),
            smallPill('jr.atlas.town', 40, 0, 26, cutSmall(w.townTab, 22), false, () => v.onTownMode?.()),
            smallPill('jr.atlas.atlas', 68, 0, 28, cutSmall(w.atlasTab, 24), true, () => {}),
            smallPill('jr.atlas.studio', 98, 0, 28, cutSmall(w.studioTab, 24), false, () => v.onStudioMode?.()),
          ]
          : v.onTownMode && w.townTab
            ? [
              smallPill('jr.atlas.standing', 0, 0, 44, cutSmall(w.standingTab, 40), false, () => v.onStandingMode()),
              smallPill('jr.atlas.town', 46, 0, 38, cutSmall(w.townTab, 34), false, () => v.onTownMode?.()),
              smallPill('jr.atlas.atlas', 86, 0, 40, cutSmall(w.atlasTab, 36), true, () => {}),
            ]
            : [
              pageHeading({ x: 0, y: 0, w: 44, text: cut(w.title, 44) }),
              smallPill('jr.atlas.standing', 46, 0, 42, cutSmall(w.standingTab, 38), false, () => v.onStandingMode()),
              smallPill('jr.atlas.atlas', 90, 0, 36, cutSmall(w.atlasTab, 32), true, () => {}),
            ];

  // 6 realm group chips in 2 rows x 3 columns (w = 40, h = 10, gap = 3px: x = 0, 43, 86; y = 14, 26)
  ATLAS_GROUP_KEYS.forEach((gKey, i) => {
    const col = i % 3;
    const row = Math.floor(i / 3);
    left.push(groupChip(
      `jr.atlas.g.${gKey}`,
      col * 43,
      14 + row * 12,
      40,
      w.groupLabels[gKey],
      v.activeGroup === gKey,
      GROUP_ACCENTS[gKey],
      () => v.onGroup(gKey),
    ));
  });

  // Compact tally line (y = 39..46)
  const tally = cutSmall(v.tallyText, PW);
  left.push({
    x: 0,
    y: 39,
    w: PW,
    h: 7,
    read: { text: v.tallyText },
    paint: (g) => {
      g.text(tally, 0, 1, 'ink.faded', false, SMALL);
    },
  });

  if (!rows.length) {
    left.push(para(0, 54, PW, w.emptyText, 'ink.faded', 3));
    return { left, right: [] };
  }

  const scrollable = rows.length > ATLAS_LIST_VISIBLE;
  const listW = scrollable ? SCROLL_LIST_W : PW;
  const visible = Math.min(ATLAS_LIST_VISIBLE, rows.length - at);

  for (let k = 0; k < visible; k++) {
    const idx = at + k;
    const r = rows[idx];
    const badgeText = r.activeRealm ? cutSmall(w.hereTag, 28) : `T${r.tier}`;
    const badgeW = measure(badgeText, SMALL);
    const statusText = r.waystoneLinked
      ? cutSmall(w.linkedTag, 40)
      : r.unlocked
        ? cutSmall(w.unlockedTag, 48)
        : cutSmall(w.lockedTag, 44);
    const statusW = measure(statusText, SMALL);
    const statusCol: Colour = r.waystoneLinked ? 'arm.dk' : r.unlocked ? 'growth.dk' : 'ink.faded';
    const realmSub = cutSmall(r.realmLabel, Math.max(12, listW - 9 - statusW - 4));

    const rowNode = pageRow({
      id: `jr.atlas.row.${k}`,
      x: 0,
      y: LIST_TOP + k * ROW_H,
      w: listW,
      h: ROW_H,
      chosen: idx === chosen,
      onChoose: () => v.onRow(idx),
      paint: (g) => {
        // Line 1 (y = 1..10): Status indicator + Name + right-aligned tier/HERE badge
        if (r.bossDefeated || r.unlocked) g.text('{check}', 0, 1, 'growth.dk');
        else paintMark(g, LOCK_MARK, 1, 'ink.faded', 3);
        const maxNameW = Math.max(12, listW - 9 - badgeW - 4);
        g.text(cut(r.name, maxNameW), 9, 1, r.unlocked ? 'ink' : 'ink.faded');
        g.text(badgeText, listW - 2 - badgeW, 3, r.activeRealm ? 'arm.dk' : r.unlocked ? 'growth.dk' : 'ink.faded', false, SMALL);
        // Line 2 (y = 11..17): Realm label + right-aligned lock/open status
        g.text(realmSub, 9, 11, 'ink.faded', false, SMALL);
        g.text(statusText, listW - 2 - statusW, 11, statusCol, false, SMALL);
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
    if (at > 0) left.push(scrollArrow('jr.atlas.up', 115, LIST_TOP, -1, () => v.onScroll(-1)));
    if (at < maxScroll) left.push(scrollArrow('jr.atlas.down', 115, LIST_TOP + ATLAS_LIST_VISIBLE * ROW_H - 10, 1, () => v.onScroll(1)));
  }

  // ---- Right Page (126 x 148): Destination Details + Waystone Fast Travel ----
  const sel = rows[chosen];
  if (!sel) return { left, right: [] };

  const powerText = cutSmall(sel.powerLabel, 50);
  const powerW = measure(powerText, SMALL);
  const hereText = sel.activeRealm ? cutSmall(w.hereTag, 26) : '';
  const herePillW = sel.activeRealm ? measure(hereText, SMALL) + 6 : 0;
  const maxRealmW = Math.max(24, PW - powerW - (herePillW ? herePillW + 4 : 0) - 4);
  const realmPillText = cutSmall(sel.realmLabel, maxRealmW - 6);
  const realmPillW = Math.min(maxRealmW, measure(realmPillText, SMALL) + 6);

  const unlockText = cutSmall(sel.unlocked ? w.unlockedTag : w.lockedTag, PW - 48);
  const linkedText = sel.waystoneLinked ? cutSmall(w.linkedTag, 40) : '';
  const linkedW = linkedText ? measure(linkedText, SMALL) : 0;

  const bossTagText = sel.bossName ? cutSmall(sel.bossDefeated ? w.bossSlainTag : w.bossLiveTag, 36) : '';
  const bossTagW = bossTagText ? measure(bossTagText, SMALL) : 0;
  const bossLineText = sel.bossName
    ? cutSmall(sel.bossName, Math.max(12, PW - 8 - bossTagW - 4))
    : cutSmall(sel.realmLabel, PW - 8);

  const sumLines = wrapSmall(sel.summary, PW - 4, 4);
  const charges = cutSmall(v.chargesText, PW);

  const right: Node[] = [
    pageHeading({ x: 0, y: 0, w: PW, text: cut(sel.name, PW) }),
    // y = 14..25: Realm pill + optional HERE pill + right-aligned power label
    {
      x: 0,
      y: 14,
      w: PW,
      h: 11,
      read: { text: `${sel.realmLabel} ${sel.powerLabel}` },
      paint: (g) => {
        g.fill(0, 0, realmPillW, 10, 'clay.sh');
        g.fill(1, 1, realmPillW - 2, 8, 'clay.face');
        g.text(realmPillText, 3, 2, 'ink', false, SMALL);
        if (sel.activeRealm && herePillW > 0) {
          const hx = realmPillW + 3;
          g.fill(hx, 0, herePillW, 10, 'root.0');
          g.fill(hx + 1, 1, herePillW - 2, 8, 'arm.dk');
          g.text(hereText, hx + 3, 2, 'salt', false, SMALL);
        }
        g.text(powerText, PW - powerW, 2, 'ink.faded', false, SMALL);
      },
    },
    // y = 28..52: Recessed clay status box
    {
      x: 0,
      y: 28,
      w: PW,
      h: 24,
      read: { text: sel.bossName ? `${unlockText} ${sel.bossName}` : unlockText },
      paint: (g) => {
        g.fill(0, 0, PW, 24, 'clay.sh');
        g.fill(1, 1, PW - 2, 22, 'clay.face');
        g.text(unlockText, 4, 4, sel.unlocked ? 'growth.dk' : 'blood.dk', false, SMALL);
        if (linkedText) g.text(linkedText, PW - 4 - linkedW, 4, 'arm.dk', false, SMALL);
        g.fill(3, 12, PW - 6, 1, 'clay.sh');
        g.text(bossLineText, 4, 15, sel.bossName ? 'ink' : 'ink.faded', false, SMALL);
        if (bossTagText) {
          g.text(bossTagText, PW - 4 - bossTagW, 15, sel.bossDefeated ? 'growth.dk' : 'ember.dk', false, SMALL);
        }
      },
    },
    // y = 56..96: Wrapped summary (4 lines x 9px = 36px)
    {
      x: 0,
      y: 56,
      w: PW,
      h: 42,
      read: { text: sel.summary },
      paint: (g) => {
        sumLines.forEach((line, i) => {
          g.text(line, 2, i * 9, 'ink', false, SMALL);
        });
      },
    },
    // y = 102: Divider rule
    { x: 0, y: 102, w: PW, h: 1, paint: (g) => g.fill(0, 0, PW, 1, 'clay.sh') },
    // y = 106..115: Waystone / Recall Charges readout
    {
      x: 0,
      y: 106,
      w: PW,
      h: 9,
      read: { text: v.chargesText },
      paint: (g) => {
        g.text(charges, 0, 1, 'ink.faded', false, SMALL);
      },
    },
    // y = 120..136: Interactive Fast Travel clay button
    button({
      id: 'jr.atlas.travel',
      x: 0,
      y: 120,
      w: PW,
      h: 16,
      ramp: 'clay',
      label: sel.travelReady ? w.travelBtn : w.travelLocked,
      disabled: !sel.travelReady,
      onPress: () => v.onTravel(sel.id),
    }),
  ];

  return { left, right };
}
