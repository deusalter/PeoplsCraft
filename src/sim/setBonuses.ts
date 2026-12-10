// Pure deterministic Terraria-style Armor Set Active Proc Engine.
// Maps every armor set defined in src/data/items.ts to class-identity or
// weapon-agnostic playstyle active combat proc archetypes, with strictly
// monotonic tier scaling and zero side effects.
import { STYLES, TIERS, type Style } from '../data/items';

export type SetProcKind =
  | 'bastion_shock'
  | 'gale_surge'
  | 'astral_siphon'
  | 'pack_blitz'
  | 'skydancer_air'
  | 'duelist_blink'
  | 'stormcaller_zap'
  | 'crucible_nova';

export const HERO_ARMOR_SET_KEYS = ['skydancer', 'duelist', 'stormcaller', 'crucible'] as const;
export type HeroArmorSetKey = (typeof HERO_ARMOR_SET_KEYS)[number];

export interface SetProcDef {
  readonly set: string;
  readonly kind: SetProcKind;
  readonly tier: number;
  readonly cd: number;
  readonly hero?: boolean;
  // bastion_shock (Melee / Heavy Plate & Hunter)
  readonly finisherCd?: number;
  readonly radius?: number;
  readonly dmgMult?: number;
  readonly knock?: number;
  readonly fortifySec?: number;
  // gale_surge (Ranged / Leather & Hide)
  readonly buffSec?: number;
  readonly bonusSpeed?: number;
  readonly bonusCrit?: number;
  readonly twinVolley?: boolean;
  // astral_siphon (Magic / Cloth & Prism)
  readonly armRestore?: number;
  readonly seekBoltMult?: number;
  readonly seekBoltSpeed?: number;
  readonly range?: number;
  // shared cadence (gale_surge & astral_siphon)
  readonly everyN?: number;
  // pack_blitz (Summon / Harness & Root)
  readonly blitzSec?: number;
  readonly minionDmgMult?: number;
  readonly speedMult?: number;
  readonly healHp?: number;
  // weapon-agnostic hero playstyle sets
  readonly airDmgMul?: number;
  readonly glideDmgMul?: number;
  readonly airCritAdd?: number;
  readonly glideCritAdd?: number;
  readonly wingRefillOnKill?: number;
  readonly resBonus?: number;
  readonly jumps?: number;
  readonly interval?: number;
  readonly burnSec?: number;
  readonly color?: number;
}

export interface BastionShockResult {
  radius: number;
  dmg: number;
  knock: number;
  fortifySec: number;
  cd: number;
}

export interface GaleSurgeResult {
  trigger: boolean;
  buffSec: number;
  bonusSpeed: number;
  bonusCrit: number;
  twinVolley: boolean;
  cd: number;
}

export interface AstralSiphonResult {
  trigger: boolean;
  armRestore: number;
  seekDmg: number;
  seekBoltSpeed: number;
  range: number;
  cd: number;
}

export interface PackBlitzResult {
  trigger: boolean;
  blitzSec: number;
  minionDmgMult: number;
  speedMult: number;
  healHp: number;
  cd: number;
}

export interface SkydancerAirResult {
  dmgMul: number;
  critAdd: number;
  wingRefillOnKill: number;
}

export interface DuelistBlinkResult {
  waveDmg: number;
  radius: number;
  resBonus: number;
  cd: number;
  color: number;
}

export interface StormcallerZapResult {
  dmg: number;
  radius: number;
  jumps: number;
  interval: number;
  color: number;
}

export interface CrucibleNovaResult {
  dmg: number;
  radius: number;
  burnSec: number;
  heal: number;
  knock: number;
  cd: number;
  color: number;
}

const SKYDANCER_AIR_DMG_MUL = 1.28;
const SKYDANCER_GLIDE_DMG_MUL = 1.38;
const SKYDANCER_AIR_CRIT_ADD = 0.1;
const SKYDANCER_GLIDE_CRIT_ADD = 0.15;
const SKYDANCER_WING_REFILL_ON_KILL = 2.5;
const SKYDANCER_CD = 0.5;
const SKYDANCER_COLOR = 0x8be9ff;

const DUELIST_RADIUS = 6.5;
const DUELIST_DMG_MULT = 1.15;
const DUELIST_BASE_WAVE_DMG = 12;
const DUELIST_RES_BONUS = 18;
const DUELIST_CD = 1.5;
const DUELIST_COLOR = 0xe84aff;

const STORMCALLER_RADIUS = 9;
const STORMCALLER_JUMPS = 3;
const STORMCALLER_INTERVAL = 1.6;
const STORMCALLER_COLOR = 0x68c4ff;

const CRUCIBLE_RADIUS = 6.5;
const CRUCIBLE_BURN_SEC = 4;
const CRUCIBLE_HEAL = 8;
const CRUCIBLE_KNOCK = 9.5;
const CRUCIBLE_CD = 2.5;
const CRUCIBLE_COLOR = 0xff9a38;

const STYLE_KIND: Record<Style, SetProcKind> = {
  melee: 'bastion_shock',
  ranged: 'gale_surge',
  magic: 'astral_siphon',
  summon: 'pack_blitz',
};

const round2 = (n: number): number => Math.round(n * 100) / 100;

function makeProcDef(set: string, kind: SetProcKind, tier: number): SetProcDef {
  const step = Math.max(0, tier - 1);
  switch (kind) {
    case 'bastion_shock':
      return Object.freeze({
        set,
        kind,
        tier,
        cd: round2(Math.max(2.6, 5.2 - step * 0.25)),
        finisherCd: round2(Math.max(1.5, 3.0 - step * 0.14)),
        radius: round2(3.4 + step * 0.35),
        dmgMult: round2(0.55 + step * 0.12),
        knock: round2(5.5 + step * 0.7),
        fortifySec: round2(1.8 + step * 0.25),
      });
    case 'gale_surge':
      return Object.freeze({
        set,
        kind,
        tier,
        cd: round2(Math.max(2.4, 5.2 - step * 0.28)),
        everyN: tier >= 8 ? 2 : 3,
        buffSec: round2(2.2 + step * 0.3),
        bonusSpeed: round2(0.1 + step * 0.02),
        bonusCrit: round2(0.04 + step * 0.01),
        twinVolley: tier >= 6,
      });
    case 'astral_siphon':
      return Object.freeze({
        set,
        kind,
        tier,
        cd: round2(Math.max(1.2, 3.0 - step * 0.2)),
        everyN: tier >= 7 ? 2 : 3,
        armRestore: Math.round(6 + step * 3),
        seekBoltMult: round2(0.55 + step * 0.1),
        seekBoltSpeed: round2(24 + step * 2),
        range: round2(12 + step * 1.5),
      });
    case 'pack_blitz':
      return Object.freeze({
        set,
        kind,
        tier,
        cd: round2(Math.max(3.0, 6.2 - step * 0.35)),
        blitzSec: round2(2.6 + step * 0.35),
        minionDmgMult: round2(1.22 + step * 0.06),
        speedMult: round2(1.2 + step * 0.05),
        healHp: Math.round(3 + step * 2),
      });
    case 'skydancer_air':
      return Object.freeze({
        set,
        kind,
        tier,
        cd: SKYDANCER_CD,
        hero: true,
        airDmgMul: SKYDANCER_AIR_DMG_MUL,
        glideDmgMul: SKYDANCER_GLIDE_DMG_MUL,
        airCritAdd: SKYDANCER_AIR_CRIT_ADD,
        glideCritAdd: SKYDANCER_GLIDE_CRIT_ADD,
        wingRefillOnKill: SKYDANCER_WING_REFILL_ON_KILL,
        color: SKYDANCER_COLOR,
      });
    case 'duelist_blink':
      return Object.freeze({
        set,
        kind,
        tier,
        cd: DUELIST_CD,
        hero: true,
        radius: DUELIST_RADIUS,
        dmgMult: DUELIST_DMG_MULT,
        resBonus: DUELIST_RES_BONUS,
        color: DUELIST_COLOR,
      });
    case 'stormcaller_zap':
      return Object.freeze({
        set,
        kind,
        tier,
        cd: STORMCALLER_INTERVAL,
        hero: true,
        radius: STORMCALLER_RADIUS,
        jumps: STORMCALLER_JUMPS,
        interval: STORMCALLER_INTERVAL,
        color: STORMCALLER_COLOR,
      });
    case 'crucible_nova':
      return Object.freeze({
        set,
        kind,
        tier,
        cd: CRUCIBLE_CD,
        hero: true,
        radius: CRUCIBLE_RADIUS,
        burnSec: CRUCIBLE_BURN_SEC,
        healHp: CRUCIBLE_HEAL,
        knock: CRUCIBLE_KNOCK,
        color: CRUCIBLE_COLOR,
      });
  }
}

const PROC_LIST: SetProcDef[] = [
  // Starter leather set (`hide_0`, `hide_1`, `hide_2`)
  makeProcDef('hide', 'gale_surge', 1),
  // Named old heavy harness (`hunter_harness`, tier 4 melee bridge in src/sim/old.ts)
  makeProcDef('hunter', 'bastion_shock', 4),
];

// Generated tier armor sets from TIERS[2..9] x STYLES (32 sets)
TIERS.forEach((t, ti) => {
  if (ti < 2) return;
  for (const st of STYLES) {
    PROC_LIST.push(makeProcDef(`${t.key}_${st}`, STYLE_KIND[st], ti));
  }
});

// Weapon-agnostic Playstyle Hero Armor Sets
PROC_LIST.push(
  makeProcDef('skydancer', 'skydancer_air', 6),
  makeProcDef('stormcaller', 'stormcaller_zap', 7),
  makeProcDef('duelist', 'duelist_blink', 8),
  makeProcDef('crucible', 'crucible_nova', 9),
);

const FROZEN_PROCS: readonly SetProcDef[] = Object.freeze(PROC_LIST);
const PROC_BY_SET = new Map<string, SetProcDef>(FROZEN_PROCS.map((d) => [d.set, d]));

/** Look up the active proc definition for an armor set key (e.g. 'iron_melee', 'hide'). */
export function setProcFor(setKey: string | null | undefined): SetProcDef | null {
  if (!setKey) return null;
  return PROC_BY_SET.get(setKey) ?? null;
}

/** Return the highest-tier active proc across a player's equipped full armor sets (`PlayerStats.sets`). */
export function activeSetProc(sets: readonly string[] | null | undefined): SetProcDef | null {
  if (!sets || sets.length === 0) return null;
  let best: SetProcDef | null = null;
  for (const key of sets) {
    const def = PROC_BY_SET.get(key);
    if (def && (!best || def.tier > best.tier)) best = def;
  }
  return best;
}

/** Return every registered armor set active proc definition. */
export function allSetProcs(): readonly SetProcDef[] {
  return FROZEN_PROCS;
}

/** Evaluate a Melee / Heavy Plate shockwave proc triggered on taking a hit or landing a Beat-3 finisher. */
export function evalBastionShock(
  def: SetProcDef,
  baseAtk: number,
  armorDef: number,
  trigger: 'hurt' | 'finisher',
): BastionShockResult {
  if (def.kind !== 'bastion_shock') {
    return { radius: 0, dmg: 0, knock: 0, fortifySec: 0, cd: 0 };
  }
  const atk = Math.max(0, baseAtk);
  const arm = Math.max(0, armorDef);
  const isFinisher = trigger === 'finisher';
  const baseRadius = def.radius ?? 3.4;
  const baseKnock = def.knock ?? 5.5;
  const baseFortify = def.fortifySec ?? 1.8;
  const mult = def.dmgMult ?? 0.55;
  const rawDmg = (atk * mult + arm * (0.45 + def.tier * 0.08)) * (isFinisher ? 1.25 : 1.0);
  return {
    radius: round2(baseRadius * (isFinisher ? 1.12 : 1.0)),
    dmg: Math.max(1, Math.round(rawDmg)),
    knock: round2(baseKnock * (isFinisher ? 1.1 : 1.0)),
    fortifySec: round2(baseFortify * (isFinisher ? 0.75 : 1.0)),
    cd: isFinisher ? (def.finisherCd ?? round2(def.cd * 0.6)) : def.cd,
  };
}

/** Evaluate a Ranged / Leather haste & crit-focus surge triggered on a crit or every Nth ranged hit. */
export function evalGaleSurge(
  def: SetProcDef,
  wasCrit: boolean,
  hitCount: number,
): GaleSurgeResult {
  if (def.kind !== 'gale_surge') {
    return { trigger: false, buffSec: 0, bonusSpeed: 0, bonusCrit: 0, twinVolley: false, cd: 0 };
  }
  const every = Math.max(1, Math.floor(def.everyN ?? 3));
  const n = Math.floor(hitCount);
  const trigger = Boolean(wasCrit || (n > 0 && n % every === 0));
  if (!trigger) {
    return { trigger: false, buffSec: 0, bonusSpeed: 0, bonusCrit: 0, twinVolley: false, cd: def.cd };
  }
  return {
    trigger: true,
    buffSec: def.buffSec ?? 2.2,
    bonusSpeed: def.bonusSpeed ?? 0.1,
    bonusCrit: def.bonusCrit ?? 0.04,
    twinVolley: Boolean(def.twinVolley),
    cd: def.cd,
  };
}

/** Evaluate a Magic / Cloth siphon proc triggered deterministically every Nth magic cast. */
export function evalAstralSiphon(
  def: SetProcDef,
  baseAtk: number,
  castCount: number,
): AstralSiphonResult {
  if (def.kind !== 'astral_siphon') {
    return { trigger: false, armRestore: 0, seekDmg: 0, seekBoltSpeed: 0, range: 0, cd: 0 };
  }
  const every = Math.max(1, Math.floor(def.everyN ?? 3));
  const n = Math.floor(castCount);
  const trigger = n > 0 && n % every === 0;
  if (!trigger) {
    return { trigger: false, armRestore: 0, seekDmg: 0, seekBoltSpeed: 0, range: 0, cd: def.cd };
  }
  const atk = Math.max(0, baseAtk);
  const mult = def.seekBoltMult ?? 0.55;
  return {
    trigger: true,
    armRestore: def.armRestore ?? 6,
    seekDmg: Math.max(1, Math.round(atk * mult + def.tier * 1.5)),
    seekBoltSpeed: def.seekBoltSpeed ?? 24,
    range: def.range ?? 12,
    cd: def.cd,
  };
}

/** Evaluate a Summon / Harness synchronized minion blitz proc when at least one minion is active. */
export function evalPackBlitz(def: SetProcDef, minionCount: number): PackBlitzResult {
  if (def.kind !== 'pack_blitz') {
    return { trigger: false, blitzSec: 0, minionDmgMult: 1, speedMult: 1, healHp: 0, cd: 0 };
  }
  const count = Math.floor(minionCount);
  if (count <= 0) {
    return { trigger: false, blitzSec: 0, minionDmgMult: 1, speedMult: 1, healHp: 0, cd: def.cd };
  }
  const extra = Math.min(5, count - 1);
  return {
    trigger: true,
    blitzSec: round2((def.blitzSec ?? 2.6) + extra * 0.25),
    minionDmgMult: round2((def.minionDmgMult ?? 1.22) + extra * 0.05),
    speedMult: round2((def.speedMult ?? 1.2) + extra * 0.04),
    healHp: Math.round((def.healHp ?? 3) + extra * 2),
    cd: def.cd,
  };
}

/** Evaluate Skydancer (Tier 6) airborne/gliding all-weapon damage, crit bonus, and kill wing fuel refill. */
export function evalSkydancerAir(airborne: boolean, gliding: boolean): SkydancerAirResult {
  if (gliding) {
    return {
      dmgMul: SKYDANCER_GLIDE_DMG_MUL,
      critAdd: SKYDANCER_GLIDE_CRIT_ADD,
      wingRefillOnKill: SKYDANCER_WING_REFILL_ON_KILL,
    };
  }
  if (airborne) {
    return {
      dmgMul: SKYDANCER_AIR_DMG_MUL,
      critAdd: SKYDANCER_AIR_CRIT_ADD,
      wingRefillOnKill: SKYDANCER_WING_REFILL_ON_KILL,
    };
  }
  return {
    dmgMul: 1,
    critAdd: 0,
    wingRefillOnKill: SKYDANCER_WING_REFILL_ON_KILL,
  };
}

/** Evaluate Duelist (Tier 8) phantom slash wave and Resonance Ult charge on Dash or Timed Parry. */
export function evalDuelistBlink(baseDmg: number): DuelistBlinkResult {
  const dmg = Number.isFinite(baseDmg) ? Math.max(0, baseDmg) : 0;
  return {
    waveDmg: Math.max(DUELIST_BASE_WAVE_DMG, Math.round(dmg * DUELIST_DMG_MULT + DUELIST_BASE_WAVE_DMG)),
    radius: DUELIST_RADIUS,
    resBonus: DUELIST_RES_BONUS,
    cd: DUELIST_CD,
    color: DUELIST_COLOR,
  };
}

/** Evaluate Stormcaller (Tier 7) passive orbiting chain-lightning zap scaled by player level. */
export function evalStormcallerZap(level: number): StormcallerZapResult {
  const lvl = Number.isFinite(level) ? Math.max(1, Math.floor(level)) : 1;
  return {
    dmg: Math.round(18 + lvl * 2.5),
    radius: STORMCALLER_RADIUS,
    jumps: STORMCALLER_JUMPS,
    interval: STORMCALLER_INTERVAL,
    color: STORMCALLER_COLOR,
  };
}

/** Evaluate Crucible (Tier 9) molten nova eruption on taking a hit or unleashing a Signature Heavy Attack. */
export function evalCrucibleNova(maxHp: number, def: number): CrucibleNovaResult {
  const hp = Number.isFinite(maxHp) ? Math.max(0, maxHp) : 0;
  const armor = Number.isFinite(def) ? Math.max(0, def) : 0;
  return {
    dmg: Math.max(1, Math.round(24 + hp * 0.18 + armor * 1.35)),
    radius: CRUCIBLE_RADIUS,
    burnSec: CRUCIBLE_BURN_SEC,
    heal: CRUCIBLE_HEAL,
    knock: CRUCIBLE_KNOCK,
    cd: CRUCIBLE_CD,
    color: CRUCIBLE_COLOR,
  };
}
