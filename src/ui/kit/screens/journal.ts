// The journal's mock on the kit page (section 6, Journal; docs/ui/WIRING.md 3.1, 3.2): the sample Guide, asks, peoples
// and crew read through the view the game fills (books/journal.ts).
import { count } from '../font/measure';
import { CREW } from '../sample/crew';
import { BOUNTIES, CHAPTERS, PEOPLES, PRESENT } from '../sample/journal';
import { type AskedRowView, type GuideChapterView, type JournalSection, type JournalView, type PeopleSpreadView, journalScreen } from './books/journal';
import { go } from './books-common';
import type { NamedScreen } from './index';
import { BARE, type Tones } from './play/figure';

const STONE: Tones = ['stone.lt', 'stone.face', 'stone.sh'];

function chapters(present: typeof PRESENT): GuideChapterView[] {
  const p = present;
  const lastOfPresent = p.step === CHAPTERS[p.chapter].steps.length - 1;
  return CHAPTERS.map((ch, c) => ({
    title: ch.title,
    steps: ch.steps.map((st, i) => {
      const next = (c === p.chapter && i === p.step + 1) || (lastOfPresent && c === p.chapter + 1 && i === 0);
      const state = c < p.chapter || (c === p.chapter && i < p.step) ? 'done' : c === p.chapter && i === p.step ? 'now' : next ? 'next' : 'later';
      const have = state === 'done' ? st.need ?? 0 : state === 'now' ? p.have : 0;
      return {
        title: st.title, state, hint: st.hint, said: null, gives: st.gives ?? null, where: state === 'done' ? null : st.where ?? null,
        count: st.need ? { have, need: st.need, text: `${count(have)} of ${count(st.need)}` } : null,
      } as const;
    }),
  }));
}

const ASKED: AskedRowView[] = BOUNTIES.filter((b) => !b.barred).map((b) => ({
  title: b.task, icon: b.icon, asker: `For ${b.asker}`, said: b.telling, where: b.where ?? null,
  state: b.carry !== undefined ? { text: `${count(b.carry)} of ${count(b.n)}`, c: b.carry >= b.n ? 'growth.dk' : 'ink.faded' } : { text: b.where?.split(': ')[1] ?? 'open', c: 'ink.faded' },
  carry: b.carry !== undefined ? [{ text: `You carry ${count(b.carry)} of ${count(b.n)}`, have: b.carry, need: b.n }] : [],
  pay: b.pay ? `Pays {lees} ${count(b.pay)}` : 'Pays nothing in lees',
  next: b.carry !== undefined ? `Give it at ${b.asker}'s window` : null,
}));

const PEOPLE: PeopleSpreadView[] = PEOPLES.map((p, k) => ({
  name: p.name, holds: p.holds, notches: k ? 5 : 4, notch: p.notch, toward: p.toward, notchText: `${p.notch} of ${k ? 5 : 4}`,
  rises: p.rises.split(', '), falls: p.falls.split(', '),
  opens: [p.opens, 'Shops sell more', 'Asks pay more', 'Walkers by day', 'A telling of the stones'].slice(0, k ? 5 : 4)
    .map((text, i) => ({ text, state: i < p.notch ? 'open' : i === p.notch ? 'next' : 'later' } as const)),
}));

function sample(name: string, title: string, section: JournalSection, present = PRESENT): NamedScreen {
  let sec = section;
  const st = { chapter: present.chapter, step: present.step, ask: 0, people: 0, member: 0 };
  const ch = chapters(present);
  return {
    name, title, world: true,
    build: (ui) => journalScreen({
      section: sec, chapters: ch, chapter: st.chapter, step: st.step,
      words: {
        tabs: ['Guide', 'Asked', 'Standing', 'Crew'], asked: 'Asked', open: `${ASKED.length} open`, none: 'Nobody has asked anything yet', tonight: 'Tonight',
        standing: 'Standing', raised: 'Raised by', lowered: 'Lowered by', opens: 'What each notch opens',
        crew: 'Crew', level: 'Level', away: 'away', worn: 'Worn', said: 'They say', skills: 'Skills',
      },
      tonight: ['Nihān stone, Sukhā'], asked: ASKED, ask: st.ask, peoples: PEOPLE, people: st.people,
      crew: CREW.map((m) => ({
        seat: m.seat, name: m.name, self: m.seat === 1, online: m.online, fallen: m.online && m.life === 0, right: m.online ? String(m.level) : 'away',
        lines: [{ text: `Level ${m.level}, ${m.job}`, c: 'ink' }, { text: m.online ? `In ${m.place}` : 'Not here now', c: m.online ? 'ink' : 'ink.faded' }],
        where: m.seat !== 1 && m.online && m.at ? `${count(Math.round(Math.hypot(m.at[0], m.at[1])))} m from you` : null,
        worn: m.worn,
        wornNames: m.worn.filter((k): k is string => !!k).map((k) => k[0].toUpperCase() + k.slice(1)).join(', ') || 'Nothing worn',
        trees: [['blade', 'Melee', m.level], ['bow', 'Ranged', 0], ['crystal', 'Crystal-work', 2], ['tonic', 'Totem', 0], ['pick', 'Cutting', 1]].map(([icon, tree, n]) => ({ icon: icon as string, ranks: n as number, nodes: Array.from({ length: 8 }, (_, i) => (i < (n as number) ? 1 : 0)), tip: `${tree}: ${n} ranks taken` })),
        body: { head: m.worn[0] ? STONE : BARE, body: m.worn[1] ? STONE : BARE, legs: m.worn[2] ? STONE : BARE },
      })),
      member: st.member,
      onSection: (s) => { sec = s; ui.invalidate(); },
      onPage: (i) => {
        if (sec === 'standing') st.people = i;
        else { st.chapter = i; st.step = i === present.chapter ? present.step : 0; }
        ui.invalidate();
      },
      onChoose: (i) => {
        if (sec === 'guide') st.step = i; else if (sec === 'asked') st.ask = i; else if (sec === 'crew') st.member = i;
        ui.invalidate();
      },
      onClose: () => go('hud'),
    }, ui),
  };
}

export const SCREENS: NamedScreen[] = [
  sample('journal', 'Journal: the Guide', 'guide'),
  sample('journal-later', 'Journal: the Guide further on, steps done, present, next and later', 'guide', { chapter: 1, step: 3, have: 0 }),
  sample('journal-asked', 'Journal: asked', 'asked'),
  sample('journal-standing', 'Journal: standing', 'standing'),
  sample('journal-crew', 'Journal: the crew', 'crew'),
];
