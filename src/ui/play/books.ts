// The journal and Known (lane B, docs/ui/WIRING.md 2.1, 3.1 to 3.3), drawn by the kit from the game's mirrors. Neither
// sends an op: they are read.
import { tx } from '../../core/text';
import { realmName } from '../../client/social';
import { SUBJECT, SUBJECTS, type Subject, cxFlag } from '../../data/codex';
import { GREAT_REMAINS } from '../../data/harm';
import { item, itemName } from '../../data/items';
import { BOSSES, MOBS } from '../../data/mobs';
import { QUESTS } from '../../data/quests';
import { PF_AWAY } from '../../net/protocol';
import type { Node, Ui } from '../kit/node';
import type { Colour } from '../kit/palette';
import { type AskedRowView, type CrewPageView, type GuideChapterView, type JournalSection, type JournalView, journalScreen } from '../kit/screens/books/journal';
import { type KnownEntry, type KnownSection, type KnownView, knownScreen } from '../kit/screens/books/codex';
import { NONE_YET, carryLine } from '../models/asks';
import { ICONS as CODEX_ICONS } from '../kit/sample/codex-icons';
import { codexModel } from '../models/codex';
import { journalModel } from '../models/journal';
import { mainTree, skillsModel } from '../models/skills';
import { TREE_ICON } from './skills';
import { tonesOf } from './pack';
import { sitsAgreed } from './shop';
import type { PlayGame } from './game';
import { type PlayWindow, sendClosed } from './host';

const DIRS = ['e', 'se', 's', 'sw', 'w', 'nw', 'n', 'ne'];
/** "212 m east": how far and which way from the player, in the words the Guide's tracker uses for a way. */
function away(g: PlayGame, x: number, z: number): string {
  const dx = x - g.player.x, dz = z - g.player.z;
  const dir = tx('realm:dir.' + DIRS[((Math.round(Math.atan2(dz, dx) / (Math.PI / 4)) % 8) + 8) % 8]);
  return tx('ui.books:m_away', { n: Math.round(Math.hypot(dx, dz)), direction: dir });
}

/** What the Guide's present step gives: the practice the host pays when it is met (src/sim/quests.ts). */
const givesOf = (i: number): number => 15 + (i + 1) * 6;

/** The Guide's place for the present step: "Vanahar Altar: 212 m east", or the realm it lies in. */
function whereOf(g: PlayGame, i: number): string | null {
  const q = QUESTS[i];
  if (!q.where) return null;
  const t = g.quests.tracker();
  if (!g.quests.target) return t.where || null;
  const name = SUBJECT.get('site:' + q.where)?.name;
  const how = away(g, g.quests.target[0] + 0.5, g.quests.target[1] + 0.5);
  return name ? tx('ui.books:where_named', { place: name, way: how }) : how;
}

/** Where the journal was shut, kept between openings as the book is one book. */
const kept = { section: 'guide' as JournalSection, chapter: -1, step: -1, ask: 0, people: 0, member: 0, memberSlot: null as number | null, index: -1 };

export function journalView(g: PlayGame, bump: () => void): JournalView {
  const index = g.quests.index, m = journalModel(index, g.flags, g.rpg, g.inv);
  // the book opens at the page of the present step each time the present step has moved
  if (kept.index !== index) {
    kept.index = index;
    kept.chapter = Math.max(0, m.chapters.findIndex((c) => c.tasks.some((t) => t.state === 'cur')));
    kept.step = Math.max(0, m.chapters[kept.chapter].tasks.findIndex((t) => t.state === 'cur'));
  }
  const tr = g.quests.tracker();
  let n = 0;
  const chapters: GuideChapterView[] = m.chapters.map((c) => ({
    title: c.title,
    steps: c.tasks.map((t) => {
      const i = n++;
      const state = t.state === 'done' ? 'done' : t.state === 'cur' ? 'now' : i === index + 1 ? 'next' : 'later';
      return {
        title: t.title, state, hint: t.how, said: t.said,
        count: state === 'now' && tr.need > 1 ? { have: tr.have, need: tr.need, text: tx('ui.core:of', { n: tr.have, of: tr.need }) } : null,
        where: state === 'now' ? whereOf(g, i) : null,
        gives: state === 'done' ? null : tx('ui.books:gives', { n: givesOf(i) }),
      };
    }),
  }));

  const asked: AskedRowView[] = m.asked.map((a) => {
    const told = a.line === tx('ask.ui:told');
    const where = a.where ? (a.where.dim === g.dim ? away(g, a.where.x + 0.5, a.where.z + 0.5) : tx('realm:compass.in', { place: realmName(a.where.dim) })) : null;
    const first = a.carry[0];
    const all = a.carry.length > 0 && a.carry.every((c) => c.have >= c.need);
    const state: { text: string; c: Colour } = a.state !== 'open' ? { text: a.line ?? '', c: a.state === 'met' ? 'growth.dk' : 'ink.faded' }
      : first ? { text: tx('ui.core:of', { n: Math.min(first.have, first.need), of: first.need }), c: all ? 'growth.dk' : 'ink.faded' }
      : { text: where ?? '', c: 'ink.faded' };
    return {
      title: a.title, state, icon: a.icon, met: a.state === 'met', asker: tx('ui.books:for', { name: a.asker }), said: a.said, where,
      carry: a.carry.map((c) => ({ text: carryLine(a, c), have: c.have, need: c.need })),
      pay: tx('ui.books:pays', { pay: a.pay }),
      next: a.state === 'open' && a.carry.length ? tx('ui.books:give_at', { name: a.asker }) : told ? tx('ui.books:paid_at', { name: a.asker }) : null,
    };
  });
  const open = m.asked.filter((a) => a.state === 'open').length;

  const peoples = m.standing.map((p) => {
    const next = p.opens.findIndex((o) => !o.open);
    return {
      name: p.name, holds: p.holds, notches: p.notches, notch: p.notch, toward: p.toward,
      notchText: tx('ui.core:of', { n: p.notch, of: p.notches }),
      rises: [...p.rises], falls: [...p.falls],
      opens: p.opens.map((o, i) => ({ text: o.text, state: o.open ? 'open' as const : i === next ? 'next' as const : 'later' as const })),
    };
  });

  const members = g.social.list();
  const crew: CrewPageView[] = members.map((q) => {
    const self = q.self, online = !q.lost && (q.flags < 0 || !(q.flags & PF_AWAY));
    const main = mainTree(self ? g.stats.sk : q.sk);
    const level = self ? g.stats.level : q.level;
    const worn = self ? [...g.inv.armor, g.inv.acc[0], g.inv.acc[1]].map((s) => s?.k ?? null) : q.armor.map((k) => k || null);
    return {
      seat: (q.slot % 8) + 1, name: q.name, self, online, fallen: online && g.social.state(q) === 'fallen', right: online ? String(level) : tx('ui.books:away'),
      lines: [
        { text: main ? tx('ui.books:level_job', { n: level, job: tx('skill.tree:' + main) }) : tx('ui.core:level', { n: level }), c: 'ink' as Colour },
        online ? { text: tx('realm:compass.in', { place: midLine(realmName(self ? g.dim : q.dim)) }), c: 'ink' as Colour } : { text: tx('ui.books:not_here'), c: 'ink.faded' as Colour },
      ],
      where: !self && online && q.placed && q.dim === g.dim ? away(g, q.x, q.z) : null,
      worn,
      wornNames: (self ? [...g.inv.armor, g.inv.acc[0], g.inv.acc[1]].flatMap((it) => it ? [itemName(it)] : []) : worn.flatMap((k) => k ? [item(k).name] : [])).join(', ') || tx('ui.books:worn_none'),
      trees: skillsModel(g.inv, g.stats, g.social.list(), q.slot, g.social.slot).trees.map((t) => ({
        icon: TREE_ICON[t.key], ranks: t.ranks, nodes: t.nodes.map((n) => n.rank), tip: tx(t.ranks === 1 ? 'ui.books:tree_ranks_1' : 'ui.books:tree_ranks', { tree: t.name, n: t.ranks }),
      })),
      body: { head: tonesOf(worn[0] ?? undefined), body: tonesOf(worn[1] ?? undefined), legs: tonesOf(worn[2] ?? undefined) },
    };
  });

  const clamp = (v: number, n: number): number => Math.max(0, Math.min(Math.max(0, n - 1), v));
  kept.chapter = clamp(kept.chapter, chapters.length);
  kept.step = clamp(kept.step, chapters[kept.chapter].steps.length);
  kept.ask = clamp(kept.ask, asked.length);
  kept.people = clamp(kept.people, peoples.length);
  const bySlot = kept.memberSlot !== null ? members.findIndex((q) => q.slot === kept.memberSlot) : -1;
  kept.member = bySlot >= 0 ? bySlot : clamp(kept.member, crew.length);
  kept.memberSlot = members[kept.member]?.slot ?? null;
  return {
    section: kept.section, chapters, chapter: kept.chapter, step: kept.step,
    tonight: [...m.tonight, ...sitsAgreed(g.clock, m.tonight)].slice(0, 2).map((t) => tx('ui.books:tonight_stone', { stone: t.stone, sitter: t.sitter })),
    asked, ask: kept.ask, peoples, people: kept.people, crew, member: kept.member,
    words: {
      tabs: [tx('win:guide'), tx('ui.books:asked'), tx('ui.books:standing'), tx('ui.books:crew')],
      asked: tx('ui.books:asked'), open: open ? tx('ui.books:open', { n: open }) : null, none: NONE_YET(), tonight: tx('ui.books:tonight'),
      standing: tx('ui.books:standing'), raised: tx('ui.books:raised'), lowered: tx('ui.books:lowered'), opens: tx('ui.books:opens'),
      crew: tx('ui.books:crew'), level: tx('ui.books:level'), away: tx('ui.books:away'), worn: tx('ui.books:worn'), said: m.saidHead, skills: tx('ui.books:skills'),
    },
    onSection: (s) => { kept.section = s; bump(); },
    onPage: (i) => {
      if (kept.section === 'standing') kept.people = i;
      else { kept.chapter = i; kept.step = chapters[i].steps.findIndex((s) => s.state === 'now'); if (kept.step < 0) kept.step = 0; }
      bump();
    },
    onChoose: (i) => {
      if (kept.section === 'guide') kept.step = i;
      else if (kept.section === 'asked') kept.ask = i;
      else if (kept.section === 'crew') { kept.member = i; kept.memberSlot = members[i]?.slot ?? null; }
      bump();
    },
  };
}

/** A name that opens with "The" read inside a line: "In the Living Ground". */
const midLine = (name: string): string => name.replace(/^The /, 'the ');

export function journalWindow(g: PlayGame): PlayWindow {
  let local = 0;
  const r = g.rpg.rev;
  return {
    name: 'journal', page: true,
    build: (ui: Ui): Node => journalScreen(journalView(g, () => { local++; ui.invalidate(); }), ui),
    // distances are read to 4 m, so a walk with the book open redraws it now and then and not every frame
    closed: sendClosed((op) => g.invc.send(op), true),
    rev: () => `${g.quests.index}|${g.quests.tracker().key}|${g.flags.size}|${r.asks}|${r.standing}|${r.held}|${g.inv.rev}|${g.social.rosterRev}|${g.dim}|${Math.round(g.player.x / 4)}|${Math.round(g.player.z / 4)}|${local}`,
  };
}

// ---- Known ----

type Sec = 'creatures' | 'matter' | 'places' | 'peoples' | 'old';
const SECS: Sec[] = ['creatures', 'matter', 'places', 'peoples', 'old'];
const SEC_ICON: Record<Sec, string> = { creatures: 'mark:creatures', matter: 'mark:matter', places: 'mark:map', peoples: 'mark:peoples', old: 'mark:old' };
/** The spreads of each section, in the book's order. */
const SPREADS: Record<Sec, string[]> = { creatures: ['creatures', 'eight', 'elders'], matter: ['matter'], places: ['places', 'sites', 'ground'], peoples: ['peoples'], old: ['old'] };
const BOSS_KEYS = new Set(BOSSES.map((b) => b.key));

/** The spread a subject stands in. */
function spreadOf(key: string): string {
  if (!key.includes(':')) return BOSS_KEYS.has(key) ? 'eight' : MOBS.get(key)?.elder ? 'elders' : 'creatures';
  const kind = key.split(':')[0];
  return kind === 'matter' || kind === 'material' ? 'matter' : kind === 'place' || kind === 'country' ? 'places' : kind === 'site' ? 'sites'
    : kind === 'people' ? 'peoples' : kind === 'old' ? 'old' : 'ground';
}

/** The pictures the kit draws for the codex's places and peoples, by subject. */
const PICTURE: Record<string, string> = {
  'place:0': 'mark:map', 'place:1': 'codex:map_stair', 'place:2': 'codex:place_island',
  'site:village': 'codex:place_village', 'site:ruin': 'codex:place_ruin', 'site:dungeon': 'codex:place_dungeon', 'site:cache1': 'codex:place_vault', 'site:cache2': 'codex:place_island',
  'people:householders': 'codex:people_house', 'people:sand': 'codex:people_sand', 'people:peopls': 'codex:people_arrival',
  'old:made_bait': 'codex:old_jar', 'old:old_bed': 'codex:map_bed', 'old:cutter_saw': 'codex:old_saw', 'old:ward_core': 'codex:old_core', 'old:pot_crystal': 'codex:old_pot',
  'matter:gold': 'gold_bar', 'matter:crystal': 'mana_crystal', 'matter:remains': 'elder_shade_remains', 'matter:great_remains': GREAT_REMAINS[0], 'old:token': 'ash_token',
};

/** A subject's picture: the creature's own, the kit's for a place or a people, else the thing it is named by. */
function iconOf(g: PlayGame, key: string): string {
  const has = (k: string): boolean => g.icons.pixels.has(k) || g.icons.has(k);
  // a creature with no picture of the books stands as its own model drawn small (mobicon.ts), never the section's
  // mark: thirteen unmet creatures as one cat head read as a placeholder repeated
  if (!key.includes(':')) { const pic = 'codex:' + (MOBS.get(key)?.elder?.kind ?? key); return CODEX_ICONS[pic] ? pic : MOBS.has(key) ? 'mob:' + key : 'mark:creatures'; }
  if (PICTURE[key]) return PICTURE[key];
  const [kind, k] = key.split(':');
  if (kind === 'site' && k.startsWith('arena')) return 'codex:place_altar';
  if (kind === 'site' && k.endsWith('_store')) return 'codex:place_dungeon';
  for (const c of kind === 'material' ? [k + '_bar', k + '_ore', k] : [k]) if (has(c)) return c;
  return SEC_ICON[(SECS.find((sc) => SPREADS[sc].includes(spreadOf(key))) ?? 'old')];
}

/** Where Known was shut: it opens there again (DIRECTION, Codex: First). */
const shut = { section: 0, spread: 0, chosen: -1 };

export function knownView(g: PlayGame, bump: () => void): KnownView {
  const m = codexModel(g.flags, g.rpg, g.clock);
  const known = new Map(m.lists.flatMap((l) => l.subjects).map((sv) => [sv.key, sv]));
  const more = (n: number): string | null => (n <= 0 ? null : n === 1 ? tx('ui.books:more_1') : tx('ui.books:more_n', { n }));
  const entryOf = (subject: Subject): KnownEntry => {
    const sv = known.get(subject.key);
    const steps = sv ? sv.steps.filter((st) => st.text !== null).map((st) => st.text!) : [];
    const facts: KnownEntry['facts'] = [];
    let drop: KnownEntry['drop'] = null;
    const e = sv?.elder;
    if (e) {
      facts.push({ label: tx('ui.books:found'), text: tx('ui.books:site.' + e.site) });
      facts.push({ label: tx('ui.books:sort'), text: tx('ui.books:sort_' + e.sort) });
      if (e.killedDay !== null && e.sort === 1) facts.push({ label: tx('ui.books:killed'), text: tx('ui.books:day', { n: e.killedDay }) });
      else if (e.backIn) facts.push({ label: tx('ui.books:killed'), text: e.backIn === 1 ? tx('ui.books:back_1') : tx('ui.books:back_n', { n: e.backIn }) });
      if (g.flags.has(cxFlag(subject.key, 'kill'))) {
        drop = { label: tx('ui.books:drops'), thing: { icon: e.remains, tip: { lines: [{ text: item(e.remains).name, c: 'salt' }, { text: tx('ui.books:remains_tip'), c: 'root.4' }] } } };
      } else if (facts.length < 3) facts.push({ label: tx('ui.books:drops'), text: '?', c: 'ink.faded' });
    }
    return {
      key: subject.key, name: subject.name, icon: iconOf(g, subject.key), seen: !!sv, word: null, facts, drop, grids: [],
      steps, more: sv ? more(sv.steps.length - steps.length) : null, notes: sv?.notes ?? [], hint: null,
    };
  };
  const sections: KnownSection[] = SECS.map((sec) => ({
    key: sec, name: tx('ui.books:cx_sec.' + sec), icon: SEC_ICON[sec],
    spreads: SPREADS[sec].map((sp) => {
      // a codex subject stands once a step of it is known; every creature of the tables stands from the first, unmet
      // ones as their masks, so the bestiary says how many there are to meet
      const entries = SUBJECTS.filter((x) => spreadOf(x.key) === sp && (x.list === 'beast' || known.has(x.key))).map(entryOf).slice(0, 49);
      return {
        id: 'cx.' + sp, heading: tx('ui.books:cx_sp.' + sp), blurb: tx('ui.books:cx_bl.' + sp, {}),
        tally: tx('ui.core:of', { n: entries.filter((x) => x.seen).length, of: entries.length }), entries,
      };
    }),
  }));
  const firstSeen = (sec: number, sp: number): number => Math.max(0, sections[sec].spreads[sp].entries.findIndex((x) => x.seen));
  shut.section = Math.min(shut.section, sections.length - 1);
  shut.spread = Math.min(shut.spread, sections[shut.section].spreads.length - 1);
  const n = sections[shut.section].spreads[shut.spread].entries.length;
  if (shut.chosen < 0 || shut.chosen >= n) shut.chosen = firstSeen(shut.section, shut.spread);
  return {
    sections, section: shut.section, spread: shut.spread, chosen: shut.chosen,
    words: { notMet: tx('ui.books:not_met'), notFound: tx('ui.books:not_found'), moreAbove: tx('ui.books:more_above'), moreBelow: tx('ui.books:more_below') },
    onSection: (i) => { shut.section = i; shut.spread = 0; shut.chosen = firstSeen(i, 0); bump(); },
    onSpread: (i) => { shut.spread = i; shut.chosen = firstSeen(shut.section, i); bump(); },
    onTurn: (sec, sp) => { shut.section = sec; shut.spread = sp; shut.chosen = firstSeen(sec, sp); bump(); },
    onChoose: (i) => { shut.chosen = i; bump(); },
  };
}

export function knownWindow(g: PlayGame): PlayWindow {
  let local = 0;
  return {
    name: 'known', page: true,
    build: (ui: Ui): Node => knownScreen(knownView(g, () => { local++; ui.invalidate(); }), ui),
    closed: sendClosed((op) => g.invc.send(op), true),
    // the day matters to an older animal's "back in" line
    rev: () => `${g.flags.size}|${g.rpg.rev.elders}|${Math.floor(g.clock)}|${local}`,
  };
}
