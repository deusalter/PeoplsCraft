// uilint: pending books
// The journal and Known (lane B, docs/ui/WIRING.md 2.1, 3.1 to 3.3), drawn by the kit from the game's mirrors. Neither
// sends an op: they are read.
import { tx } from '../../core/text';
import { realmName } from '../../client/social';
import { SUBJECT } from '../../data/codex';
import { QUESTS } from '../../data/quests';
import { PF_AWAY } from '../../net/protocol';
import type { Node, Ui } from '../kit/node';
import type { Colour } from '../kit/palette';
import { type AskedRowView, type CrewPageView, type GuideChapterView, type JournalSection, type JournalView, journalScreen } from '../kit/screens/books/journal';
import { NONE_YET, carryLine } from '../models/asks';
import { journalModel } from '../models/journal';
import { mainTree } from '../models/skills';
import type { PlayGame } from './game';
import type { PlayWindow } from './host';
import '../web/books';
import { webWindow } from './webwin';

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
const kept = { section: 'guide' as JournalSection, chapter: -1, step: -1, ask: 0, people: 0, member: 0, index: -1 };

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
    const state: { text: string; c: Colour } = a.state !== 'open' ? { text: a.line ?? '', c: 'ink.faded' }
      : first ? { text: tx('ui.core:of', { n: Math.min(first.have, first.need), of: first.need }), c: all ? 'growth.dk' : 'ink.faded' }
      : { text: where ?? '', c: 'ink.faded' };
    return {
      title: a.title, state, icon: a.icon, asker: tx('ui.books:for', { name: a.asker }), said: a.said, where,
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
      rises: p.rises.join(', '), falls: p.falls.join(', '),
      opens: p.opens.map((o, i) => ({ text: o.text, state: o.open ? 'open' as const : i === next ? 'next' as const : 'later' as const })),
    };
  });

  const crew: CrewPageView[] = g.social.list().map((q) => {
    const self = q.self, online = !q.lost && (q.flags < 0 || !(q.flags & PF_AWAY));
    const main = mainTree(self ? g.stats.sk : q.sk);
    const level = self ? g.stats.level : q.level;
    const worn = self ? [...g.inv.armor, g.inv.acc[0], g.inv.acc[1]].map((s) => s?.k ?? null) : q.armor.map((k) => k || null);
    return {
      seat: (q.slot % 8) + 1, name: q.name, self, online, right: online ? String(level) : tx('ui.books:away'),
      lines: [
        { text: main ? tx('ui.books:level_job', { n: level, job: tx('skill.tree:' + main) }) : tx('ui.core:level', { n: level }), c: 'ink' as Colour },
        online ? { text: tx('realm:compass.in', { place: realmName(self ? g.dim : q.dim) }), c: 'ink' as Colour } : { text: tx('ui.books:not_here'), c: 'ink.faded' as Colour },
      ],
      where: !self && online && q.placed && q.dim === g.dim ? away(g, q.x, q.z) : null,
      worn,
    };
  });

  const clamp = (v: number, n: number): number => Math.max(0, Math.min(Math.max(0, n - 1), v));
  kept.chapter = clamp(kept.chapter, chapters.length);
  kept.step = clamp(kept.step, chapters[kept.chapter].steps.length);
  kept.ask = clamp(kept.ask, asked.length);
  kept.people = clamp(kept.people, peoples.length);
  kept.member = clamp(kept.member, crew.length);
  return {
    section: kept.section, chapters, chapter: kept.chapter, step: kept.step,
    tonight: m.tonight.slice(0, 2).map((t) => tx('ui.books:tonight_stone', { stone: t.stone, sitter: t.sitter })),
    asked, ask: kept.ask, peoples, people: kept.people, crew, member: kept.member,
    words: {
      tabs: [tx('win:guide'), tx('ui.books:asked'), tx('ui.books:standing'), tx('ui.books:crew')],
      asked: tx('ui.books:asked'), open: open ? tx('ui.books:open', { n: open }) : null, none: NONE_YET(), tonight: tx('ui.books:tonight'),
      standing: tx('ui.books:standing'), raised: tx('ui.books:raised'), lowered: tx('ui.books:lowered'), opens: tx('ui.books:opens'),
      crew: tx('ui.books:crew'), level: tx('ui.books:level'), away: tx('ui.books:away'), worn: tx('ui.books:worn'), said: m.saidHead,
    },
    onSection: (s) => { kept.section = s; bump(); },
    onPage: (i) => {
      if (kept.section === 'standing') kept.people = i;
      else { kept.chapter = i; kept.step = chapters[i].steps.findIndex((s) => s.state === 'now'); if (kept.step < 0) kept.step = 0; }
      bump();
    },
    onChoose: (i) => {
      if (kept.section === 'guide') kept.step = i; else if (kept.section === 'asked') kept.ask = i; else if (kept.section === 'crew') kept.member = i;
      bump();
    },
  };
}

export function journalWindow(g: PlayGame): PlayWindow {
  let local = 0;
  const r = g.rpg.rev;
  return {
    name: 'journal', page: true,
    build: (ui: Ui): Node => journalScreen(journalView(g, () => { local++; ui.invalidate(); }), ui),
    // distances are read to 4 m, so a walk with the book open redraws it now and then and not every frame
    closed: (why, next) => { if (why === 'esc' || why === 'key') g.invc.send({ o: 'close' }); else if (why === 'cover') g.invc.send({ o: 'tidy', cover: !!next?.page }); },
    rev: () => `${g.quests.index}|${g.quests.tracker().key}|${g.flags.size}|${r.asks}|${r.standing}|${r.held}|${g.inv.rev}|${g.social.rosterRev}|${g.dim}|${Math.round(g.player.x / 4)}|${Math.round(g.player.z / 4)}|${local}`,
  };
}
export function knownWindow(_g: PlayGame): PlayWindow { return webWindow('known', 'codex'); }
