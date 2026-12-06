// Known's mock on the kit page (section 6, Codex and bestiary): the sample codex read through the view the game fills
// (books/codex.ts), with matter's "Used in" and "Made from" worked out from the sample's patterns.
import { CODEX, type Entry, type Section } from '../sample/codex';
import { THINGS } from '../sample/play-items';
import { PATTERNS, fits } from '../sample/play-patterns';
import { type KnownEntry, type KnownSection, type KnownThing, knownScreen } from './books/codex';
import { go } from './books-common';
import type { NamedScreen } from './index';

const ICONS: Record<string, string> = { creatures: 'mark:creatures', matter: 'mark:matter', places: 'mark:map', peoples: 'mark:peoples', old: 'mark:old' };
const COUNT_WORDS = ['', 'One', 'Two', 'Three', 'Four'];

/** The first thing that answers a pattern's want: `#planks` is shown as the oak's planks. */
const shown = (want: string) => (want[0] === '#' ? [...THINGS.keys()].find((k) => fits(want, k)) ?? want : want);
const thing = (k: string): KnownThing => ({ icon: THINGS.get(k)?.icon ?? k, tip: { lines: [{ text: THINGS.get(k)?.name ?? k, c: 'salt' }] } });

/** What a piece of matter goes into, and what it is made from (the first pattern that makes it), as keys. */
function uses(key: string): { into: string[]; from: string[] } {
  const into = PATTERNS.filter((p) => (p.in ?? []).some(([w]) => fits(w, key)) || Object.values(p.key ?? {}).some((w) => fits(w, key))).map((p) => p.out);
  const maker = PATTERNS.find((p) => p.out === key);
  const from = maker ? [...new Set([...(maker.in ?? []).map(([w]) => w), ...Object.values(maker.key ?? {})])].map(shown) : [];
  return { into: [...new Set(into)], from };
}

/** The thing a creature leaves, found by the name its Drops fact gives, alone or after the creature's own name. */
function dropOf(e: Entry): string | null {
  const said = e.facts?.find((f) => f.label === 'Drops')?.text;
  if (!said) return null;
  for (const t of THINGS.values()) if (t.name === said || t.name === `${e.name} ${said}`) return t.key;
  return null;
}

function entry(e: Entry, creature: boolean): KnownEntry {
  const n = creature ? 4 : e.steps.length;
  const known = (e.steps as (string | undefined)[]).filter((t): t is string => !!t);
  const left = n - known.length;
  const drop = e.seen ? dropOf(e) : null;
  const u = e.uses ? uses(e.key) : null;
  return {
    key: e.key, name: e.name, icon: e.icon, seen: e.seen, word: e.word ?? null,
    facts: (e.facts ?? []).filter((f) => !(drop && f.label === 'Drops')),
    drop: drop ? { label: 'Drops', thing: thing(drop) } : null,
    grids: u ? [{ title: u.into.length ? 'Used in' : 'Used in: nothing yet', things: u.into.map(thing) }, { title: u.from.length ? 'Made from' : 'Made from: nothing yet', things: u.from.map(thing) }] : [],
    steps: known, more: left > 0 ? `${COUNT_WORDS[left] ?? left} more to learn` : null, notes: [], hint: e.hint ?? null,
  };
}

const SECTIONS: KnownSection[] = CODEX.map((sec: Section) => ({
  key: sec.key, name: sec.name, icon: ICONS[sec.key],
  spreads: sec.spreads.map((sp, i) => {
    const entries = sp.entries.slice(0, 49).map((e) => entry(e, sec.key === 'creatures'));
    return { id: `cx.${sec.key}.${i}`, heading: sp.heading, blurb: sp.blurb, tally: `${entries.filter((e) => e.seen).length} of ${entries.length}`, entries };
  }),
}));

const firstSeen = (sec: Section, spread: number) => Math.max(0, sec.spreads[spread].entries.findIndex((e) => e.seen));

// The sample remembers where the book was shut, as the codex does.
const st = { section: 0, spread: 0, chosen: firstSeen(CODEX[0], 0) };

function sample(name: string, title: string, section: number, spread = 0, chosen?: number): NamedScreen {
  let first = true;
  return {
    name, title, world: true,
    build: (ui) => {
      if (first) { first = false; st.section = section; st.spread = spread; st.chosen = chosen ?? firstSeen(CODEX[section], spread); }
      return knownScreen({
        sections: SECTIONS, words: { notMet: 'Not yet met', notFound: 'Not yet found', moreAbove: 'More above', moreBelow: 'More below' }, section: st.section, spread: st.spread, chosen: st.chosen,
        onSection: (i) => { st.section = i; st.spread = 0; st.chosen = firstSeen(CODEX[i], 0); ui.invalidate(); },
        onSpread: (i) => { st.spread = i; st.chosen = firstSeen(CODEX[st.section], i); ui.invalidate(); },
        onTurn: (sec, sp) => { st.section = sec; st.spread = sp; st.chosen = firstSeen(CODEX[sec], sp); ui.invalidate(); },
        onChoose: (i) => { st.chosen = i; ui.invalidate(); },
        onClose: () => go('hud'),
      }, ui);
    },
  };
}

export const SCREENS: NamedScreen[] = [
  sample('codex', 'Codex: creatures, Tama chosen', 0, 0, 11),
  sample('codex-unseen', 'Codex: a kind not yet met', 0, 0, 16),
  sample('codex-eight', 'Codex: the eight', 0, 1, 0),
  sample('codex-matter', 'Codex: matter', 1),
  sample('codex-old', 'Codex: old things', 4),
];
