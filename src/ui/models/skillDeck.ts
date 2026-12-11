// Pure view-model for the 36-Skill Scroll Deck & Elemental Synergy Browser.
// Groups all 36 discoverable Active Skills by their 4 Elements (9 each), attaches the 3 elemental
// reaction pairings for each element, and computes learned / undiscovered / pack / equipped state.
import { tx } from '../../core/text';
import { ACTIVE_SKILLS, type ActiveSkillKey } from '../../data/activeSkills';
import { ITEMS, item } from '../../data/items';
import {
  ELEMENTS,
  REACTIONS,
  SKILL_ELEMENTS,
  reactionFor,
  type ElementKind,
  type ReactionKind,
} from '../../data/synergy';

export interface SkillDeckReaction {
  key: ReactionKind;
  name: string;
  partner: ElementKind;
  partnerName: string;
  dmgMul: number;
  desc: string;
}

export type SkillDeckStatus = 'equipped' | 'learned' | 'pack' | 'undiscovered';

export interface SkillDeckEntry {
  key: ActiveSkillKey;
  name: string;
  scrollKey: string;
  scrollName: string;
  element: ElementKind;
  elementName: string;
  tier: number;
  cd: number;
  cost: number;
  desc: string;
  status: SkillDeckStatus;
  learned: boolean;
  equipped: boolean;
  inPack: boolean;
  reactions: SkillDeckReaction[];
}

export interface SkillDeckGroup {
  element: ElementKind;
  name: string;
  learnedCount: number;
  undiscoveredCount: number;
  total: number;
  skills: SkillDeckEntry[];
}

export interface SkillDeckModel {
  total: number;
  learnedCount: number;
  undiscoveredCount: number;
  equipped: ActiveSkillKey | null;
  groups: SkillDeckGroup[];
  all: SkillDeckEntry[];
}

function reactionsForElement(el: ElementKind): SkillDeckReaction[] {
  const out: SkillDeckReaction[] = [];
  for (const partner of ELEMENTS) {
    if (partner === el) continue;
    const found = reactionFor(el, partner);
    if (!found) continue;
    const def = REACTIONS[found.kind];
    out.push({
      key: def.kind,
      name: tx('ui.books:rxn_name.' + def.kind),
      partner,
      partnerName: tx('ui.books:el.' + partner),
      dmgMul: def.dmgMul,
      desc: tx('ui.books:rxn_desc.' + def.kind),
    });
  }
  return out;
}

/** Build the pure 36-skill Scroll Deck & Elemental Synergy model grouped by the 4 elements (9 each). */
export function skillDeckModel(
  learned: Iterable<string>,
  equipped: string | null | undefined,
  inv?: { count(k: string): number } | null,
): SkillDeckModel {
  const learnedSet = new Set<string>(learned);
  const elNames: Record<ElementKind, string> = {
    ember: tx('ui.books:el.ember'),
    storm: tx('ui.books:el.storm'),
    rift: tx('ui.books:el.rift'),
    frost: tx('ui.books:el.frost'),
  };
  const rxnByEl: Record<ElementKind, SkillDeckReaction[]> = {
    ember: reactionsForElement('ember'),
    storm: reactionsForElement('storm'),
    rift: reactionsForElement('rift'),
    frost: reactionsForElement('frost'),
  };

  const buckets: Record<ElementKind, SkillDeckEntry[]> = {
    ember: [],
    storm: [],
    rift: [],
    frost: [],
  };

  let equippedKey: ActiveSkillKey | null = null;
  for (const s of ACTIVE_SKILLS) {
    const element = SKILL_ELEMENTS[s.key];
    const scrollName = ITEMS.has(s.scrollKey) ? item(s.scrollKey).name : s.scrollKey;
    const name = scrollName.replace(/\s+Scroll$/i, '');
    const isLearned = learnedSet.has(s.key);
    const isEquipped = isLearned && equipped === s.key;
    if (isEquipped) equippedKey = s.key;
    const inPack = !isLearned && (inv ? inv.count(s.scrollKey) > 0 : false);
    const status: SkillDeckStatus = isEquipped
      ? 'equipped'
      : isLearned
        ? 'learned'
        : inPack
          ? 'pack'
          : 'undiscovered';

    buckets[element].push({
      key: s.key,
      name,
      scrollKey: s.scrollKey,
      scrollName,
      element,
      elementName: elNames[element],
      tier: s.tier,
      cd: s.cd,
      cost: s.mana,
      desc: tx('ui.books:sk_desc.' + s.key),
      status,
      learned: isLearned,
      equipped: isEquipped,
      inPack,
      reactions: rxnByEl[element],
    });
  }

  const groups: SkillDeckGroup[] = ELEMENTS.map((el) => {
    const skills = buckets[el].sort((a, b) => a.tier - b.tier);
    const learnedCount = skills.filter((s) => s.learned).length;
    return {
      element: el,
      name: elNames[el],
      learnedCount,
      undiscoveredCount: skills.length - learnedCount,
      total: skills.length,
      skills,
    };
  });

  const all = groups.flatMap((g) => g.skills);
  const learnedCount = all.filter((s) => s.learned).length;

  return {
    total: all.length,
    learnedCount,
    undiscoveredCount: all.length - learnedCount,
    equipped: equippedKey,
    groups,
    all,
  };
}

/** Learned skills that can be equipped, optionally filtered to a single element. */
export function equipableSkillsOf(
  model: SkillDeckModel,
  element?: ElementKind | 'all',
): SkillDeckEntry[] {
  if (!element || element === 'all') {
    return model.all.filter((s) => s.learned);
  }
  const group = model.groups.find((g) => g.element === element);
  return group ? group.skills.filter((s) => s.learned) : [];
}

/** Next or previous learned skill key relative to the currently equipped skill (or null if none). */
export function nextEquipSkill(
  model: SkillDeckModel,
  dir: -1 | 1,
  element?: ElementKind | 'all',
): ActiveSkillKey | null {
  const list = equipableSkillsOf(model, element);
  if (!list.length) return null;
  const cur = model.equipped ? list.findIndex((s) => s.key === model.equipped) : -1;
  if (cur < 0) return dir < 0 ? list[list.length - 1].key : list[0].key;
  return list[(cur + (dir < 0 ? -1 : 1) + list.length) % list.length].key;
}
