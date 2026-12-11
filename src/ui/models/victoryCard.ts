// Pure view-model for Boss Slain & Crucible Trial Victory Summary Cards shown on the HUD.
// Zero DOM or Three.js dependencies. Uses strictly named 49-colour kit palette tones and tx(...) lookups.
import { type Slots, hasText, tx } from '../../core/text';
import { BOSS_TROPHIES, type BossTrophyDef, resolveBossTrophy } from '../../data/trophies';
import { TRIAL_TIERS, type TrialGrade, type TrialTierKey, trialTierOf } from '../../data/trials';
import type { Colour } from '../kit/palette';

export type VictoryCardKind = 'boss' | 'trial';
export type VictoryGradeLetter = 'S' | 'A' | 'B' | 'C';

export interface BossVictoryInput {
  readonly kind: 'boss';
  readonly bossKey: string;
  readonly kills?: number;
  readonly durationSec?: number;
  readonly firstClear?: boolean;
  readonly remaining?: number;
}

export interface TrialVictoryInput {
  readonly kind: 'trial';
  readonly tierKey: TrialTierKey | string;
  readonly grade: TrialGrade | VictoryGradeLetter | string;
  readonly durationSec?: number;
  readonly wavesCleared?: number;
  readonly score?: number;
  readonly coins?: number;
  readonly xp?: number;
  readonly itemCount?: number;
  readonly remaining?: number;
}

export type VictoryCardInput = BossVictoryInput | TrialVictoryInput;

export interface VictoryCardModel {
  readonly kind: VictoryCardKind;
  readonly headerTag: string;
  readonly title: string;
  readonly subtitle: string;
  readonly detailLine: string;
  readonly badge: string;
  readonly gradeLetter: VictoryGradeLetter | null;
  readonly auraLabel: string | null;
  readonly durationText: string;
  readonly kills: number;
  readonly accent: Colour;
  readonly remaining: number;
}

const TROPHY_FALLBACK_LIST: readonly BossTrophyDef[] = BOSS_TROPHIES;

const TRIAL_GRADE_ACCENT: Readonly<Record<VictoryGradeLetter, Colour>> = {
  S: 'violet.lt',
  A: 'ember',
  B: 'cyan.lt',
  C: 'arm',
};

function textOr(key: string, fallback: string, slots?: Slots): string {
  return hasText(key) ? tx(key, slots) : fallback;
}

function clampRemaining(raw: number | undefined): number | null {
  if (raw === undefined) return 1;
  if (!Number.isFinite(raw) || raw <= 0.01) return null;
  return Math.max(0, Math.min(1, raw));
}

function formatTrophyAuraStat(auraStat: BossTrophyDef['auraStat']): string {
  const key = 'ui.books:trp_stat.' + auraStat.stat;
  const fallback = `+${auraStat.value}${auraStat.unit === 'pct' ? '%' : ''}`;
  return textOr(key, fallback, { n: auraStat.value });
}

function bossAccentOf(trophy: BossTrophyDef): Colour {
  if (trophy.tier >= 6 || trophy.category === 'domain') return 'violet.lt';
  if (trophy.tier >= 4) return 'ember.lt';
  return 'growth';
}

function lookupBossTrophy(bossKey: string): BossTrophyDef | undefined {
  const direct = resolveBossTrophy(bossKey);
  if (direct) return direct;
  const clean = bossKey.trim();
  if (!clean) return undefined;
  return (
    resolveBossTrophy(clean) ??
    TROPHY_FALLBACK_LIST.find(
      (t) => t.mobKey === clean || t.id === clean || (t.aliases?.includes(clean) ?? false),
    )
  );
}

/** Format an encounter clear duration in seconds as `M:SS`. */
export function formatClearDuration(sec: number | undefined): string {
  const safe = sec !== undefined && Number.isFinite(sec) && sec > 0 ? Math.floor(sec) : 0;
  const mins = Math.floor(safe / 60);
  const rem = safe % 60;
  return `${mins}:${String(rem).padStart(2, '0')}`;
}

/** Normalize a trial clear grade or letter (`mythic|gold|silver|bronze|S|A|B|C`) to `S | A | B | C`. */
export function normalizeVictoryGrade(grade: string): VictoryGradeLetter {
  const g = (grade ?? '').trim().toLowerCase();
  if (g === 'mythic' || g === 's') return 'S';
  if (g === 'gold' || g === 'a') return 'A';
  if (g === 'silver' || g === 'b') return 'B';
  return 'C';
}

/** Build a Boss Slain victory card view-model from a canonical boss key or alias. */
export function bossVictoryCardModel(input: Omit<BossVictoryInput, 'kind'>): VictoryCardModel | null {
  const remaining = clampRemaining(input.remaining);
  if (remaining === null) return null;

  const trophy = lookupBossTrophy(input.bossKey);
  if (!trophy) return null;

  const kills =
    input.kills !== undefined && Number.isFinite(input.kills) ? Math.max(1, Math.floor(input.kills)) : 1;
  const durationText = formatClearDuration(input.durationSec);
  const mobKey = 'mob:' + trophy.mobKey;
  const title = hasText(mobKey) ? tx(mobKey) : trophy.title;
  const auraLabel = formatTrophyAuraStat(trophy.auraStat);

  const headerKey = trophy.category === 'domain' ? 'ui.core:vic_domain_boss' : 'ui.core:vic_story_boss';
  const headerTag = textOr(headerKey, trophy.category);
  const subtitle = textOr('ui.core:vic_aura', auraLabel, { aura: auraLabel });
  const detailLine = textOr('ui.core:vic_boss_meta', `${kills} | ${durationText}`, {
    n: String(kills),
    time: durationText,
  });

  return {
    kind: 'boss',
    headerTag,
    title,
    subtitle,
    detailLine,
    badge: `T${trophy.tier}`,
    gradeLetter: null,
    auraLabel,
    durationText,
    kills,
    accent: bossAccentOf(trophy),
    remaining,
  };
}

/** Build a Crucible Trial Cleared victory card view-model from tier key, grade, and reward summary. */
export function trialVictoryCardModel(input: Omit<TrialVictoryInput, 'kind'>): VictoryCardModel | null {
  const remaining = clampRemaining(input.remaining);
  if (remaining === null) return null;

  const tier = trialTierOf(input.tierKey) ?? TRIAL_TIERS.find((t) => t.key === input.tierKey);
  if (!tier) return null;

  const gradeLetter = normalizeVictoryGrade(input.grade);
  const durationText = formatClearDuration(input.durationSec);
  const totalWaves = tier.waves.length;
  const waves =
    input.wavesCleared !== undefined && Number.isFinite(input.wavesCleared)
      ? Math.max(0, Math.floor(input.wavesCleared))
      : totalWaves;
  const coins =
    input.coins !== undefined && Number.isFinite(input.coins) ? Math.max(0, Math.floor(input.coins)) : 0;
  const xp = input.xp !== undefined && Number.isFinite(input.xp) ? Math.max(0, Math.floor(input.xp)) : 0;
  const itemCount =
    input.itemCount !== undefined && Number.isFinite(input.itemCount)
      ? Math.max(0, Math.floor(input.itemCount))
      : 0;

  const title = textOr('trial.tier:' + tier.key, tier.key);
  const headerTag = textOr('ui.core:vic_trial_clear', tier.key);
  const subtitle = textOr('ui.core:vic_trial_meta', `${waves}/${totalWaves} | ${durationText}`, {
    waves: String(waves),
    total: String(totalWaves),
    time: durationText,
  });
  const detailLine =
    itemCount > 0
      ? textOr('ui.core:vic_trial_reward_items', `+${coins} | +${xp} | ${itemCount}`, {
          coins: String(coins),
          xp: String(xp),
          n: String(itemCount),
        })
      : textOr('ui.core:vic_trial_reward', `+${coins} | +${xp}`, {
          coins: String(coins),
          xp: String(xp),
        });

  return {
    kind: 'trial',
    headerTag,
    title,
    subtitle,
    detailLine,
    badge: gradeLetter,
    gradeLetter,
    auraLabel: null,
    durationText,
    kills: 0,
    accent: TRIAL_GRADE_ACCENT[gradeLetter],
    remaining,
  };
}

/** Dispatch either a Boss Slain or Crucible Trial victory summary card model. */
export function victoryCardModel(input: VictoryCardInput | null | undefined): VictoryCardModel | null {
  if (!input) return null;
  if (input.kind === 'boss') return bossVictoryCardModel(input);
  if (input.kind === 'trial') return trialVictoryCardModel(input);
  return null;
}
