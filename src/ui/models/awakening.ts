// Pure view-model for the 4-Act Awakening Compendium inside the Journal book.
// Reads the mirrored Awakening progress, shared world flags, player inventory, and stats.
import type { RpgMirror } from '../../client/rpg';
import { tx } from '../../core/text';
import { ACTIVE_SKILLS, type ActiveSkillKey } from '../../data/activeSkills';
import { AWAKENING_ACTS, AWAKENING_MILESTONES, type AwakeningActId, type AwakeningMilestoneKey } from '../../data/awakening';
import { ITEMS, item } from '../../data/items';
import { BOSSES } from '../../data/mobs';
import { REACTIONS, SKILL_ELEMENTS, type ElementKind, type ReactionKind } from '../../data/synergy';
import type { Inventory } from '../../sim/inventory';
import type { PlayerStats } from '../../sim/stats';

export type AwakeningMilestoneState = 'done' | 'now' | 'next' | 'later';

export interface AwakeningBonusesSummary {
  hp: number;
  dmg: number;
  crit: number;
  atkSpeed: number;
  resRate: number;
  concertoRate: number;
}

export interface AwakeningNextStep {
  key: AwakeningMilestoneKey;
  act: AwakeningActId;
  title: string;
  guidance: string;
  reward: string;
}

export interface AwakeningMilestoneModel {
  key: AwakeningMilestoneKey;
  order: number;
  title: string;
  state: AwakeningMilestoneState;
  guidance: string;
  rewardLines: string[];
}

export interface AwakeningActModel {
  act: AwakeningActId;
  title: string;
  doneCount: number;
  milestones: AwakeningMilestoneModel[];
}

export interface AwakeningSkillModel {
  key: ActiveSkillKey;
  name: string;
  element: ElementKind;
  tier: number;
  cd: number;
  cost: number;
  learned: boolean;
  equipped: boolean;
  inPack: boolean;
  scrollName: string;
}

export interface AwakeningReactionModel {
  key: ReactionKind;
  name: string;
  pair: [ElementKind, ElementKind];
  desc: string;
}

export interface AwakeningBossModel {
  key: string;
  name: string;
  realm: string;
  defeated: boolean;
  unlockNote: string;
  isDomain: boolean;
}

export interface AwakeningModel {
  act: AwakeningActId;
  doneCount: number;
  totalMilestones: number;
  nextStep: AwakeningNextStep | null;
  bonuses: AwakeningBonusesSummary;
  acts: AwakeningActModel[];
  skills: {
    learnedCount: number;
    total: number;
    equipped: string;
    items: AwakeningSkillModel[];
  };
  reactions: {
    count: number;
    intros: number;
    items: AwakeningReactionModel[];
  };
  bosses: {
    defeatedCount: number;
    total: number;
    items: AwakeningBossModel[];
  };
}

const DOMAIN_BOSSES = ['moonsword', 'tempest', 'solar', 'frost'] as const;
/** Realm index (0 Living Ground, 1 Hollow, 2 Islands) for each of the Eight (n = 1..8). */
const BOSS_DIM: Readonly<Record<number, number>> = { 1: 0, 2: 0, 3: 0, 4: 1, 5: 0, 6: 2, 7: 0, 8: 0 };

const round4 = (n: number): number => Math.round(n * 10000) / 10000;

function rewardLinesOf(m: (typeof AWAKENING_MILESTONES)[number]): string[] {
  const out: string[] = [];
  if (m.reward.xp > 0) out.push(tx('ui.books:gives', { n: m.reward.xp }));
  if (m.reward.coins > 0) out.push(tx('ui.books:pays', { pay: tx('ask.ui:pay', { n: m.reward.coins }) }));
  if (m.reward.items?.length) {
    for (const [k, n] of m.reward.items) {
      if (!ITEMS.has(k) || n <= 0) continue;
      const name = item(k).name;
      out.push(n > 1 ? tx('ui.books:awk_item_n', { n, item: name }) : name);
    }
  }
  const b = m.reward.statBonus;
  if (b) {
    if (b.hp) out.push(tx('ui.books:awk_b_hp', { n: b.hp }));
    if (b.dmg) out.push(tx('ui.books:awk_b_dmg', { n: Math.round(b.dmg * 100) }));
    if (b.crit) out.push(tx('ui.books:awk_b_crit', { n: Math.round(b.crit * 100) }));
    if (b.atkSpeed) out.push(tx('ui.books:awk_b_spd', { n: Math.round(b.atkSpeed * 100) }));
    if (b.resRate) out.push(tx('ui.books:awk_b_res', { n: Math.round(b.resRate * 100) }));
    if (b.concertoRate) out.push(tx('ui.books:awk_b_con', { n: Math.round(b.concertoRate * 100) }));
  }
  return out;
}

/** Build the Awakening Compendium model from the mirrored progress, flags, pack, and stats. */
export function awakeningModel(rpg: RpgMirror, flags: ReadonlySet<string>, inv: Inventory, stats: PlayerStats): AwakeningModel {
  const prog = rpg.progress;
  const doneSet = new Set<string>(prog.done);
  const rawAct = prog.act;
  const act: AwakeningActId = rawAct === 2 || rawAct === 3 || rawAct === 4 ? rawAct : 1;

  // Locate the first and second uncompleted milestones in global order (1..20)
  let nowKey: AwakeningMilestoneKey | null = null;
  let nextKey: AwakeningMilestoneKey | null = null;
  let doneCount = 0;
  let hp = 0;
  let dmg = 0;
  let crit = 0;
  let atkSpeed = 0;
  let resRate = 0;
  let concertoRate = 0;

  for (const m of AWAKENING_MILESTONES) {
    if (doneSet.has(m.key)) {
      doneCount++;
      const b = m.reward.statBonus;
      if (b) {
        if (b.hp) hp += b.hp;
        if (b.dmg) dmg += b.dmg;
        if (b.crit) crit += b.crit;
        if (b.atkSpeed) atkSpeed += b.atkSpeed;
        if (b.resRate) resRate += b.resRate;
        if (b.concertoRate) concertoRate += b.concertoRate;
      }
    } else if (!nowKey) {
      nowKey = m.key;
    } else if (!nextKey) {
      nextKey = m.key;
    }
  }

  const sa = stats.awakening;
  const bonuses: AwakeningBonusesSummary = {
    hp: Math.max(hp, sa?.hp ?? 0),
    dmg: round4(Math.max(dmg, sa?.dmg ?? 0)),
    crit: round4(Math.max(crit, sa?.crit ?? 0)),
    atkSpeed: round4(Math.max(atkSpeed, sa?.atkSpeed ?? 0)),
    resRate: round4(Math.max(resRate, sa?.resRate ?? 0)),
    concertoRate: round4(Math.max(concertoRate, sa?.concertoRate ?? 0)),
  };

  let nextStep: AwakeningNextStep | null = null;
  const acts: AwakeningActModel[] = AWAKENING_ACTS.map((a) => {
    let actDone = 0;
    const milestones: AwakeningMilestoneModel[] = AWAKENING_MILESTONES.filter((m) => m.act === a.act).map((m) => {
      const done = doneSet.has(m.key);
      if (done) actDone++;
      const state: AwakeningMilestoneState = done ? 'done' : m.key === nowKey ? 'now' : m.key === nextKey ? 'next' : 'later';
      const title = tx('ui.books:awk_m.' + m.key);
      const guidance = tx('ui.books:awk_h.' + m.key);
      const rewardLines = rewardLinesOf(m);
      if (state === 'now') {
        nextStep = { key: m.key, act: a.act, title, guidance, reward: rewardLines.join(', ') };
      }
      return { key: m.key, order: m.order, title, state, guidance, rewardLines };
    });
    return {
      act: a.act,
      title: tx('ui.books:awk_act.' + a.act),
      doneCount: actDone,
      milestones,
    };
  });

  const learnedSet = new Set<string>(prog.skills);
  const skillItems: AwakeningSkillModel[] = ACTIVE_SKILLS.map((s) => {
    const scrollName = ITEMS.has(s.scrollKey) ? item(s.scrollKey).name : s.scrollKey;
    const name = scrollName.replace(/\s+Scroll$/i, '');
    const learned = learnedSet.has(s.key);
    return {
      key: s.key,
      name,
      element: SKILL_ELEMENTS[s.key],
      tier: s.tier,
      cd: s.cd,
      cost: s.mana,
      learned,
      equipped: prog.equipped === s.key,
      inPack: !learned && inv.count(s.scrollKey) > 0,
      scrollName,
    };
  });
  const learnedCount = skillItems.filter((s) => s.learned).length;

  const reactionItems: AwakeningReactionModel[] = Object.values(REACTIONS).map((r) => ({
    key: r.kind,
    name: tx('ui.books:rxn_name.' + r.kind),
    pair: [r.pair[0], r.pair[1]],
    desc: tx('ui.books:rxn_desc.' + r.kind),
  }));

  const bossItems: AwakeningBossModel[] = [
    ...BOSSES.map((b) => {
      const n = b.boss!.n;
      return {
        key: b.key,
        name: b.name,
        realm: tx('realm:place.' + (BOSS_DIM[n] ?? 0)),
        defeated: flags.has('boss:' + n),
        unlockNote: tx('ui.books:boss_u.' + b.key),
        isDomain: false,
      };
    }),
    ...DOMAIN_BOSSES.map((k) => ({
      key: k,
      name: tx('ui.books:dom_name.' + k),
      realm: tx('ui.books:dom_realm.' + k),
      defeated: flags.has('domain:' + k),
      unlockNote: tx('ui.books:boss_u.' + k),
      isDomain: true,
    })),
  ];
  const defeatedCount = bossItems.filter((b) => b.defeated).length;

  return {
    act,
    doneCount,
    totalMilestones: AWAKENING_MILESTONES.length,
    nextStep,
    bonuses,
    acts,
    skills: {
      learnedCount,
      total: ACTIVE_SKILLS.length,
      equipped: prog.equipped,
      items: skillItems,
    },
    reactions: {
      count: prog.reactions,
      intros: prog.intros,
      items: reactionItems,
    },
    bosses: {
      defeatedCount,
      total: bossItems.length,
      items: bossItems,
    },
  };
}
