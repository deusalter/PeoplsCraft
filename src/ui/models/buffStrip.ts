// Pure view-model for the HUD active buffs, combat flasks, and passive aura badge strip.
// Zero DOM or Three.js dependencies. Uses strictly named 49-colour kit palette tones and tx(...) lookups.
import type { RpgMirror } from '../../client/rpg';
import { hasText, tx } from '../../core/text';
import { BUFFS } from '../../sim/stats';
import type { Colour } from '../kit/palette';
import { FLASK_META, type FlaskBuffKey, statesModel } from './states';

export type BuffStripCategory = 'flask' | 'buff' | 'aura' | 'mobility' | 'relic';

export interface BuffStripBadge {
  readonly id: string;
  readonly category: BuffStripCategory;
  readonly tag: string;
  readonly label: string;
  readonly seconds: number | null;
  readonly maxSeconds: number | null;
  readonly frac: number;
  readonly flashing: boolean;
  readonly accent: Colour;
  readonly timeText: string;
}

export interface BuffStripInput {
  readonly buffs: ReadonlyMap<string, number>;
  readonly rpg?: RpgMirror | null;
  readonly now?: number;
  readonly trophyCount?: number;
  readonly townAuraActive?: boolean;
  readonly wingEquipped?: boolean;
  readonly mountActive?: boolean;
  readonly relicCount?: number;
  readonly maxVisible?: number;
}

export interface BuffStripModel {
  readonly all: readonly BuffStripBadge[];
  readonly badges: readonly BuffStripBadge[];
  readonly overflow: number;
  readonly hasFlashing: boolean;
}

const FLASK_MAX_SECONDS = 180;
const BUFF_MAX_SECONDS = 120;
const FLASH_THRESHOLD_SECONDS = 5;
const DEFAULT_MAX_VISIBLE = 8;

interface TimedBuffMeta {
  readonly tagToken: string;
  readonly accent: Colour;
}

const TIMED_BUFF_META: Readonly<Record<string, TimedBuffMeta>> = {
  hearth: { tagToken: 'hrth', accent: 'ember.lt' },
  town_aura: { tagToken: 'town', accent: 'growth.lt' },
  honed: { tagToken: 'hone', accent: 'arm.lt' },
  awakened: { tagToken: 'awk', accent: 'violet.lt' },
  rested: { tagToken: 'rest', accent: 'growth.lt' },
  dawn: { tagToken: 'rest', accent: 'growth.lt' },
  ironbark: { tagToken: 'iron', accent: 'stone.lt' },
  swiftroot: { tagToken: 'swft', accent: 'cyan.lt' },
  swift: { tagToken: 'swft', accent: 'cyan.lt' },
  fed: { tagToken: 'fed', accent: 'growth.lt' },
  resonance: { tagToken: 'res', accent: 'violet.lt' },
};

function isFlaskBuffKey(key: string): key is FlaskBuffKey {
  return Object.prototype.hasOwnProperty.call(FLASK_META, key);
}

function titleWords(token: string): string {
  return token
    .split('_')
    .filter((w) => w.length > 0)
    .map((w) => w[0].toUpperCase() + w.slice(1))
    .join(' ');
}

function passiveTag(key: string, fallbackToken: string): string {
  const id = 'ui.core:bf_t.' + key;
  return hasText(id) ? tx(id) : fallbackToken.toUpperCase();
}

function fallbackTagOf(key: string): string {
  const clean = key.replace(/[^a-zA-Z0-9]/g, '').slice(0, 4).toUpperCase();
  return clean.length >= 2 ? clean : key.slice(0, 4).toUpperCase();
}

/** Format a buff duration in seconds as `4s`, `1:20`, or `""` for passive auras. */
export function formatBuffTime(seconds: number | null): string {
  if (seconds === null || !Number.isFinite(seconds) || seconds <= 0) return '';
  if (seconds < 60) return `${Math.ceil(seconds)}s`;
  const mins = Math.floor(seconds / 60);
  const rem = Math.floor(seconds % 60);
  return `${mins}:${String(rem).padStart(2, '0')}`;
}

function sortRank(b: BuffStripBadge): number {
  if (b.flashing) return 0;
  if (b.category === 'flask') return 1;
  if (b.category === 'buff') return 2;
  if (b.category === 'aura') return 3;
  if (b.category === 'mobility') return 4;
  return 5;
}

/** Build a sorted, capped view-model of active combat flasks, timed buffs, and passive auras. */
export function buffStripModel(input: BuffStripInput): BuffStripModel {
  const badges: BuffStripBadge[] = [];
  const seenTimed = new Set<string>();

  const pushTimed = (key: string, seconds: number, explicitName?: string): void => {
    if (!Number.isFinite(seconds) || seconds <= 0 || seenTimed.has(key)) return;
    seenTimed.add(key);

    const flashing = seconds > 0 && seconds <= FLASH_THRESHOLD_SECONDS;
    const timeText = formatBuffTime(seconds);

    if (isFlaskBuffKey(key)) {
      const meta = FLASK_META[key];
      const frac = Math.max(0, Math.min(1, seconds / FLASK_MAX_SECONDS));
      badges.push({
        id: key,
        category: 'flask',
        tag: meta.tag,
        label: explicitName || BUFFS[key]?.name || titleWords(key),
        seconds,
        maxSeconds: FLASK_MAX_SECONDS,
        frac,
        flashing,
        accent: meta.accent,
        timeText,
      });
      return;
    }

    const meta = TIMED_BUFF_META[key];
    const tag = meta ? meta.tagToken.toUpperCase() : fallbackTagOf(key);
    const accent: Colour = meta ? meta.accent : 'arm.lt';
    const frac = Math.max(0, Math.min(1, seconds / BUFF_MAX_SECONDS));
    badges.push({
      id: key,
      category: 'buff',
      tag,
      label: explicitName || BUFFS[key]?.name || titleWords(key),
      seconds,
      maxSeconds: BUFF_MAX_SECONDS,
      frac,
      flashing,
      accent,
      timeText,
    });
  };

  if (input.rpg) {
    const rows = statesModel({ buffs: input.buffs, rpg: input.rpg, now: input.now });
    for (const row of rows) {
      if (row.bad || row.seconds === null || row.seconds <= 0) continue;
      pushTimed(row.key, row.seconds, row.name);
    }
  }
  for (const [key, secs] of input.buffs) {
    if (secs > 0 && !seenTimed.has(key)) {
      pushTimed(key, secs);
    }
  }

  const trophyCount = input.trophyCount !== undefined && Number.isFinite(input.trophyCount)
    ? Math.max(0, Math.floor(input.trophyCount))
    : 0;
  if (trophyCount > 0) {
    const tag = passiveTag('aura', 'aura');
    const lblKey = 'ui.core:bf_l.aura';
    const label = hasText(lblKey) ? tx(lblKey, { n: trophyCount }) : `${tag} (${trophyCount})`;
    badges.push({
      id: 'aura_trophy',
      category: 'aura',
      tag,
      label,
      seconds: null,
      maxSeconds: null,
      frac: 1,
      flashing: false,
      accent: 'ember.hi',
      timeText: '',
    });
  }

  const townAuraOn = Boolean(input.townAuraActive) || (input.rpg?.town?.aura ?? 0) > 0;
  if (townAuraOn && !seenTimed.has('town_aura')) {
    const tag = passiveTag('town', 'town');
    const lblKey = 'ui.core:bf_l.town';
    const label = hasText(lblKey) ? tx(lblKey) : (BUFFS.town_aura?.name ?? tag);
    badges.push({
      id: 'aura_town',
      category: 'aura',
      tag,
      label,
      seconds: null,
      maxSeconds: null,
      frac: 1,
      flashing: false,
      accent: 'growth.lt',
      timeText: '',
    });
  }

  if (input.mountActive) {
    const tag = passiveTag('mount', 'mnt');
    const lblKey = 'ui.core:bf_l.mount';
    const label = hasText(lblKey) ? tx(lblKey) : tag;
    badges.push({
      id: 'mob_mount',
      category: 'mobility',
      tag,
      label,
      seconds: null,
      maxSeconds: null,
      frac: 1,
      flashing: false,
      accent: 'cyan.lt',
      timeText: '',
    });
  }

  if (input.wingEquipped) {
    const tag = passiveTag('wing', 'wing');
    const lblKey = 'ui.core:bf_l.wing';
    const label = hasText(lblKey) ? tx(lblKey) : tag;
    badges.push({
      id: 'mob_wing',
      category: 'mobility',
      tag,
      label,
      seconds: null,
      maxSeconds: null,
      frac: 1,
      flashing: false,
      accent: 'arm.lt',
      timeText: '',
    });
  }

  const relicCount = input.relicCount !== undefined && Number.isFinite(input.relicCount)
    ? Math.max(0, Math.floor(input.relicCount))
    : 0;
  if (relicCount > 0) {
    const tag = passiveTag('relic', 'relc');
    const lblKey = 'ui.core:bf_l.relic';
    const label = hasText(lblKey) ? tx(lblKey, { n: relicCount }) : `${tag} (${relicCount})`;
    badges.push({
      id: 'aura_relic',
      category: 'relic',
      tag,
      label,
      seconds: null,
      maxSeconds: null,
      frac: 1,
      flashing: false,
      accent: 'violet.lt',
      timeText: '',
    });
  }

  badges.sort((a, b) => {
    const ra = sortRank(a);
    const rb = sortRank(b);
    if (ra !== rb) return ra - rb;
    if (a.seconds !== null && b.seconds !== null && a.seconds !== b.seconds) {
      return a.seconds - b.seconds;
    }
    return a.id.localeCompare(b.id);
  });

  const maxVisible = input.maxVisible !== undefined && Number.isFinite(input.maxVisible)
    ? Math.max(0, Math.floor(input.maxVisible))
    : DEFAULT_MAX_VISIBLE;

  const visible = badges.slice(0, maxVisible);
  const overflow = Math.max(0, badges.length - visible.length);
  const hasFlashing = badges.some((b) => b.flashing);

  return {
    all: badges,
    badges: visible,
    overflow,
    hasFlashing,
  };
}
