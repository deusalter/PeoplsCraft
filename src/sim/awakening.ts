// Pure deterministic 4-Act Awakening Progression & Guide simulation.
// Unites Living Ground -> The Turn (boss:3) -> The Hollow -> The Islands -> The Seam & 3 Domain Sovereigns.
// 100% deterministic & lint-sim clean (zero unseeded RNG, wall-clock time, timers, console, or client imports).
import { hasText, tx } from '../core/text';
import { activeSkillByScroll } from '../data/activeSkills';
import {
  AWAKENING_ACTS,
  AWAKENING_MILESTONES,
  type AwakeningActId,
  type AwakeningMilestoneData,
  type AwakeningMilestoneKey,
  awakeningActOf,
  awakeningMilestoneOf,
} from '../data/awakening';
import { echoOf } from '../data/echoes';
import { HEAVY_ART_BY_ITEM } from '../data/heavyArts';
import { ITEMS } from '../data/items';
import { getSkillState } from './activeSkills';
import { playerEcho } from './echoes';
import { BURST } from './fx';
import { gainXp, type SimPlayer } from './player';
import { HERO_ARMOR_SET_KEYS } from './setBonuses';
import type { Sim } from './sim';

export interface AwakeningState {
  completed: string[];
  reactions: number;
  intros: number;
  act: AwakeningActId;
}

export interface SavedAwakening {
  completed: string[];
  reactions: number;
  intros: number;
  act: AwakeningActId;
}

export interface AwakeningBonuses {
  hp: number;
  dmg: number;
  resRate: number;
  concertoRate: number;
  crit: number;
  atkSpeed: number;
}

export interface AwakeningMilestoneDef extends AwakeningMilestoneData {
  /** Pure deterministic check against player & world state. */
  check(sim: Sim, p: SimPlayer): boolean;
}

const playerAwakening = new WeakMap<SimPlayer, AwakeningState>();
const HERO_WEAPON_SET = new Set<string>(Object.keys(HEAVY_ART_BY_ITEM));
const PLAYSTYLE_ARMOR_SET = new Set<string>(HERO_ARMOR_SET_KEYS);

const ACT1_KEYS = AWAKENING_ACTS[0].milestoneKeys;
const ACT2_KEYS = AWAKENING_ACTS[1].milestoneKeys;
const ACT3_KEYS = AWAKENING_ACTS[2].milestoneKeys;
const ACT4_KEYS = AWAKENING_ACTS[3].milestoneKeys;

const round4 = (n: number): number => Math.round(n * 10000) / 10000;

function totalKills(sim: Sim): number {
  const kills = sim.shared.kills;
  if (!kills) return 0;
  let sum = 0;
  for (const k in kills) {
    const n = kills[k];
    if (typeof n === 'number' && n > 0) sum += n;
  }
  return sum;
}

function hasHeroWeapon(sim: Sim, p: SimPlayer): boolean {
  for (const s of p.inv.slots) {
    if (s && HERO_WEAPON_SET.has(s.k)) return true;
  }
  for (const k of HERO_WEAPON_SET) {
    if (sim.flags.has('craft:' + k)) return true;
  }
  return false;
}

function hasEchoCompanion(p: SimPlayer): boolean {
  if (playerEcho(p)) return true;
  for (const s of p.inv.acc) {
    if (s && echoOf(s.k)) return true;
  }
  for (const s of p.inv.slots) {
    if (s && echoOf(s.k)) return true;
  }
  return false;
}

function wearsPlaystyleArmor(p: SimPlayer): boolean {
  for (const setKey of p.stats.sets) {
    if (PLAYSTYLE_ARMOR_SET.has(setKey)) return true;
  }
  const counts = new Map<string, number>();
  for (const s of p.inv.armor) {
    if (!s) continue;
    const setKey = ITEMS.get(s.k)?.armor?.set;
    if (!setKey || !PLAYSTYLE_ARMOR_SET.has(setKey)) continue;
    const next = (counts.get(setKey) ?? 0) + 1;
    if (next >= 3) return true;
    counts.set(setKey, next);
  }
  return false;
}

function hasStarfallProgress(sim: Sim, p: SimPlayer): boolean {
  if (p.inv.count('star_shard') > 0) return true;
  if (sim.flags.has('starfall:survived') || sim.flags.has('starfall:meteor')) return true;
  return Boolean(sim.starfall && sim.starfall.meteorDropped && !p.stats.dead && p.dim === sim.starfall.dim);
}

/** Deterministic milestone checks mapped 1:1 with the 20 entries in `AWAKENING_MILESTONES`. */
const CHECKS: Readonly<Record<AwakeningMilestoneKey, (sim: Sim, p: SimPlayer) => boolean>> = {
  // Act I — The Living Ground & First Arts
  act1_hearth: (sim, p) =>
    sim.flags.has('craft:workbench') ||
    sim.flags.has('place:workbench') ||
    sim.flags.has('craft:hearth_brazier') ||
    sim.flags.has('place:hearth_brazier') ||
    p.inv.count('workbench') > 0 ||
    p.inv.count('hearth_brazier') > 0 ||
    totalKills(sim) >= 1,
  act1_first_scroll: (_sim, p) => getSkillState(p).learned.length >= 1,
  act1_hero_weapon: (sim, p) => hasHeroWeapon(sim, p),
  act1_vanahar: (sim) => sim.flags.has('boss:1'),
  act1_maruhar: (sim) => sim.flags.has('boss:2'),

  // Act II — The Turn & Hollow Mastery
  act2_the_turn: (sim) => sim.flags.has('boss:3'),
  act2_hollow_gate: (sim, p) => sim.flags.has('dim:1') || p.dim === 1,
  act2_echo_bond: (_sim, p) => hasEchoCompanion(p),
  act2_skill_arsenal: (_sim, p) => getSkillState(p).learned.length >= 5,
  act2_guhamat: (sim) => sim.flags.has('boss:4'),

  // Act III — Skyrift Sovereignty & Synergy
  act3_islands: (sim, p) => sim.flags.has('dim:2') || p.dim === 2,
  act3_playstyle_armor: (_sim, p) => wearsPlaystyleArmor(p),
  act3_synergy_master: (_sim, p) => {
    const st = getAwakeningState(p);
    return st.reactions + st.intros >= 3;
  },
  act3_jimut_ratan: (sim) => sim.flags.has('boss:5') && sim.flags.has('boss:6'),
  act3_starfall: (sim, p) => hasStarfallProgress(sim, p),

  // Act IV — The Seam & Bespoke Domain Sovereigns
  act4_kuranga_nihan: (sim) => sim.flags.has('boss:7') && sim.flags.has('boss:8'),
  act4_grand_arsenal: (_sim, p) => getSkillState(p).learned.length >= 12,
  act4_cleft_moon: (sim) => sim.flags.has('domain:moonsword'),
  act4_tempest_eye: (sim) => sim.flags.has('domain:tempest'),
  act4_solar_crucible: (sim) => sim.flags.has('domain:solar'),
};

/** Full 20-milestone 4-Act Awakening spine pairing machine-keyed data with deterministic checks. */
export const AWAKENING_SPINE: readonly AwakeningMilestoneDef[] = AWAKENING_MILESTONES.map((m) => ({
  ...m,
  check: CHECKS[m.key],
}));

const SPINE_BY_KEY = new Map<string, AwakeningMilestoneDef>(AWAKENING_SPINE.map((m) => [m.key, m]));

function countDone(done: ReadonlySet<string>, keys: readonly AwakeningMilestoneKey[]): number {
  let n = 0;
  for (const k of keys) if (done.has(k)) n++;
  return n;
}

/** Deterministically derive the player's current Act (`1..4`) from their completed milestones. */
function computeAct(completed: readonly string[]): AwakeningActId {
  const done = new Set(completed);
  let act: AwakeningActId = 1;
  const c1 = countDone(done, ACT1_KEYS);
  const c2 = countDone(done, ACT2_KEYS);
  const c3 = countDone(done, ACT3_KEYS);
  const c4 = countDone(done, ACT4_KEYS);

  if (c1 >= ACT1_KEYS.length || done.has('act2_the_turn') || done.has('act2_hollow_gate') || c2 >= 3) {
    act = 2;
  }
  if (c2 >= ACT2_KEYS.length || done.has('act3_islands') || c3 >= 3) {
    act = 3;
  }
  if (
    c3 >= ACT3_KEYS.length ||
    done.has('act4_kuranga_nihan') ||
    done.has('act4_cleft_moon') ||
    done.has('act4_tempest_eye') ||
    done.has('act4_solar_crucible') ||
    c4 >= 2
  ) {
    act = 4;
  }
  return act;
}

/** Lazily retrieve per-player Awakening progression state. */
export function getAwakeningState(p: SimPlayer): AwakeningState {
  let st = playerAwakening.get(p);
  if (!st) {
    st = { completed: [], reactions: 0, intros: 0, act: 1 };
    playerAwakening.set(p, st);
  }
  return st;
}

/** Export detached serializable Awakening progress for player save persistence. */
export function exportAwakening(p: SimPlayer): SavedAwakening {
  const st = getAwakeningState(p);
  return {
    completed: [...st.completed],
    reactions: st.reactions,
    intros: st.intros,
    act: st.act,
  };
}

/** Restore saved Awakening progress into a player's runtime state. */
export function importAwakening(
  p: SimPlayer,
  saved: Partial<SavedAwakening> | null | undefined,
): void {
  const st = getAwakeningState(p);
  st.completed = [];
  st.reactions = 0;
  st.intros = 0;
  st.act = 1;
  if (!saved) return;

  const seen = new Set<string>();
  if (Array.isArray(saved.completed)) {
    for (const key of saved.completed) {
      if (typeof key !== 'string' || seen.has(key) || !awakeningMilestoneOf(key)) continue;
      seen.add(key);
      st.completed.push(key);
    }
  }
  if (typeof saved.reactions === 'number' && Number.isFinite(saved.reactions)) {
    st.reactions = Math.max(0, Math.floor(saved.reactions));
  }
  if (typeof saved.intros === 'number' && Number.isFinite(saved.intros)) {
    st.intros = Math.max(0, Math.floor(saved.intros));
  }

  const derived = computeAct(st.completed);
  const savedAct =
    saved.act === 1 || saved.act === 2 || saved.act === 3 || saved.act === 4 ? saved.act : 1;
  st.act = (savedAct > derived ? savedAct : derived) as AwakeningActId;
}

/** Record a Cross-Weapon Elemental Reaction or Quick-Swap Intro Strike toward Awakening synergy mastery. */
export function recordSynergyProc(p: SimPlayer, kind: 'reaction' | 'intro'): void {
  const st = getAwakeningState(p);
  if (kind === 'reaction') st.reactions++;
  else st.intros++;
  p.unsaved = true;
}

/** Sum all permanent Awakening stat bonuses earned from a player's completed milestones. */
export function awakeningBonusesOf(p: SimPlayer): AwakeningBonuses {
  const st = getAwakeningState(p);
  let hp = 0;
  let dmg = 0;
  let resRate = 0;
  let concertoRate = 0;
  let crit = 0;
  let atkSpeed = 0;

  for (const key of st.completed) {
    const b = SPINE_BY_KEY.get(key)?.reward.statBonus;
    if (!b) continue;
    if (b.hp) hp += b.hp;
    if (b.dmg) dmg += b.dmg;
    if (b.resRate) resRate += b.resRate;
    if (b.concertoRate) concertoRate += b.concertoRate;
    if (b.crit) crit += b.crit;
    if (b.atkSpeed) atkSpeed += b.atkSpeed;
  }

  return {
    hp,
    dmg: round4(dmg),
    resRate: round4(resRate),
    concertoRate: round4(concertoRate),
    crit: round4(crit),
    atkSpeed: round4(atkSpeed),
  };
}

/** Return the next uncompleted Awakening milestone in progression order, or `null` when all 20 are complete. */
export function nextMilestoneFor(_sim: Sim, p: SimPlayer): AwakeningMilestoneDef | null {
  const done = new Set(getAwakeningState(p).completed);
  for (const m of AWAKENING_SPINE) {
    if (!done.has(m.key)) return m;
  }
  return null;
}

function grantItems(sim: Sim, p: SimPlayer, items: readonly (readonly [string, number])[]): void {
  const learned = getSkillState(p).learned;
  for (const [key, count] of items) {
    if (count <= 0 || !ITEMS.has(key)) continue;
    const sk = activeSkillByScroll(key);
    if (sk && learned.includes(sk.key)) continue;
    const left = p.inv.add({ k: key, n: count });
    const got = count - left;
    if (got > 0) {
      sim.sink.emit({ p: p.slot }, ['u', key, got, p.inv.count(key)]);
    }
    if (left > 0) {
      p.mail.push({ k: key, n: left });
    }
  }
}

/**
 * Evaluate all uncompleted Awakening milestones for `p`, grant XP/coins/items/bonuses,
 * emit celebration bursts & sounds, update the player's current Act, and return newly completed keys.
 */
export function tickAwakening(sim: Sim, p: SimPlayer): string[] {
  if (!p.online || p.parked) return [];

  const st = getAwakeningState(p);
  const done = new Set(st.completed);
  const newlyCompleted: string[] = [];
  const prevAct = st.act;
  const realm = sim.realms[p.dim];
  const b = p.body;

  for (const m of AWAKENING_SPINE) {
    if (done.has(m.key)) continue;
    if (!m.check(sim, p)) continue;

    done.add(m.key);
    st.completed.push(m.key);
    newlyCompleted.push(m.key);

    if (sim.opt.solo) {
      if (m.reward.xp > 0) {
        gainXp(sim, p, m.reward.xp);
      }
      if (m.reward.coins > 0) {
        p.inv.coins += m.reward.coins;
        p.inv.touch();
      }
      if (m.reward.items?.length) {
        grantItems(sim, p, m.reward.items);
      }
    }
    if (m.reward.statBonus) {
      p.statsDirty = true;
    }

    if (realm) {
      realm.burst(BURST.puff, b.x, b.y + 1.2, b.z, 26, m.color);
      realm.burst(BURST.puff, b.x, b.y + 0.6, b.z, 16, 0xfff2c6);
      realm.sound('quest', 0.35, 1.12, b.x, b.y + 1, b.z);
      realm.sound('awakening_milestone', 0.9, 1.0, b.x, b.y + 1, b.z);
    }
    sim.sink.emit({ p: p.slot }, ['s', 'quest', 0.35, 1.1]);
    sim.sink.emit({ p: p.slot }, ['s', 'awakening_milestone', 0.9, 1.0]);

    const titleId = 'awakening.title:' + m.key;
    if (hasText(titleId)) {
      const hex = '#' + m.color.toString(16).padStart(6, '0');
      sim.sink.emit({ p: p.slot }, ['t', tx(titleId), hex]);
    }
  }

  if (newlyCompleted.length > 0) {
    const nextAct = computeAct(st.completed);
    if (nextAct > st.act) {
      st.act = nextAct;
    }
    if (st.act > prevAct) {
      const actDef = awakeningActOf(st.act);
      if (realm) {
        realm.burst(BURST.puff, b.x, b.y + 1.6, b.z, 36, actDef.color);
        realm.burst(BURST.puff, b.x, b.y + 0.8, b.z, 24, 0xfff4d0);
      }
      sim.sink.emit({ p: p.slot }, ['s', 'levelup', 0.35, 1.05]);
      sim.sink.emit({ p: p.slot }, ['s', 'awakening_act', 0.95, 1.0]);
    }
    p.unsaved = true;
    p.statsDirty = true;
  }

  return newlyCompleted;
}
