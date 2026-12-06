// The journal (section 6, Journal; docs/ui/WIRING.md 3.1, 3.2): one book shared by the crew, with tabs for the Guide,
// what is asked, standing and the crew. The view carries every word; the screen only lays it out. There is no Take or
// Leave: the game has no op for either, and an ask is met by giving at the asker's window (map fault 2).
import { COMPASS_MARKS } from '../../art/marks';
import { AWAY_HEADS, HEADS, HEAD_SIZE } from '../../art/heads';
import type { SilhouetteName } from '../../art/silhouettes';
import { measure } from '../../font/measure';
import { box, cut, wrap } from '../../font/wrap';
import type { KeyEv, Node, Screen } from '../../node';
import type { Colour } from '../../palette';
import type { Surface } from '../../surface';
import { type Section, BOOK_H, BOOK_TABS, BOOK_W, PAGE_TEXT, book, pageHeading, pageRow } from '../../parts/book';
import { channel, segmentEdges } from '../../parts/gauges';
import { paintSlot } from '../../parts/slot';
import { centred } from '../../scale';
import { firstFocus, inkLine, para, whereLine } from '../books-common';

export type JournalSection = 'guide' | 'asked' | 'standing' | 'crew';
export const SECTIONS: JournalSection[] = ['guide', 'asked', 'standing', 'crew'];

/** A step of the Guide: `now` is the present one, `next` the one after it, `later` the rest not done. */
export interface GuideStepView {
  title: string; state: 'done' | 'now' | 'next' | 'later';
  /** The telling, and under it the householders' words when they are housed. */
  hint: string; said: string | null;
  /** "3 of 5" and the channel, for the present step that counts. */
  count: { have: number; need: number; text: string } | null;
  /** Where to, for the present step: "Vanahar Altar: 212 m east". */
  where: string | null;
  /** What it gives, at the page's foot. */
  gives: string | null;
}
export interface GuideChapterView { title: string; steps: GuideStepView[] }

export interface AskedRowView {
  title: string;
  /** How it stands, in words: "5 of 12", "212 m east", or the state's word; growth.dk once all is carried. */
  state: { text: string; c: Colour };
  icon: string | null;
  asker: string;
  said: string;
  where: string | null;
  carry: { text: string; have: number; need: number }[];
  pay: string;
  next: string | null;
}
export interface PeopleSpreadView {
  name: string; holds: string;
  notchText: string; notches: number; notch: number; toward: number;
  rises: string; falls: string;
  opens: { text: string; state: 'open' | 'next' | 'later' }[];
}
export interface CrewPageView {
  seat: number; name: string; self: boolean; online: boolean;
  /** The level column: their level, or "away". */
  right: string;
  /** Beside the head on their page: level and job, where they are, how far. */
  lines: { text: string; c: Colour }[];
  where: string | null;
  /** Head, body, legs and, for oneself, the two trinkets; null where nothing is worn. */
  worn: (string | null)[];
}
export interface JournalWords {
  tabs: [string, string, string, string];
  asked: string; open: string | null; none: string; tonight: string;
  standing: string; raised: string; lowered: string; opens: string;
  crew: string; level: string; away: string; worn: string; said: string;
}

export interface JournalView {
  section: JournalSection;
  words: JournalWords;
  chapters: GuideChapterView[];
  /** The Guide's page open and the step chosen on it. */
  chapter: number; step: number;
  tonight: string[];
  asked: AskedRowView[]; ask: number;
  peoples: PeopleSpreadView[]; people: number;
  crew: CrewPageView[]; member: number;
  onSection(s: JournalSection): void;
  /** The Guide's chapter, or the people of the Standing spread. */
  onPage(i: number): void;
  onChoose(i: number): void;
  /** The kit page's own close; the game leaves it out and G or Esc closes the window by the host. */
  onClose?(): void;
}

const ICONS = ['mark:guide', 'mark:bounty', 'mark:standing', 'mark:crew'];
const PW = 126;
/** The cell of the last line of what a step gives, on the right page: 12 above the page number's cell at the book's 163. */
const GIVES_LAST = 163 - 12 - PAGE_TEXT.top;
const MARK_W = 8;
const STEP_X = MARK_W + 2;
/** A step still to come once the one before it is done: a hollow box, 5 by 5, standing on the baseline. */
const OPEN_MARK = ['#####', '#...#', '#...#', '#...#', '#####'];
/** A step that cannot be begun yet: a lock, 5 by 5, a shackle over a body with its keyhole. */
const LOCK_MARK = ['.###.', '.#.#.', '#####', '##.##', '#####'];
/** Rows of the Asked list to a page. */
export const ASKED_ROWS = 6;

function paintMark(g: Surface, rows: string[], x: number, c: Colour, y = 3): void {
  rows.forEach((r, j) => { for (let i = 0; i < r.length; i++) if (r[i] === '#') g.fill(x + i, y + j, 1, 1, c); });
}

/** The note mark of an ask with no thing to show: the compass's folded note (WIRING 3.12), flat in `clay.dk` mid-slot. */
function noteMark(g: Surface): void { g.draw(COMPASS_MARKS.ask, 6, 6, { flat: 'clay.dk' }); }

/**
 * As much of a telling as fits in `lines`, by whole sentences from its start: a sentence cut short ended the telling on
 * half a thought. Only a first sentence too long alone is cut.
 */
function wholeSentences(text: string, w: number, lines: number): string {
  const parts = text.split(/(?<=[.!?])\s+/);
  for (let n = parts.length; n > 1; n--) {
    const t = parts.slice(0, n).join(' ');
    if (box(t, w).lines.length <= lines) return t;
  }
  return parts[0];
}

function guidePages(v: JournalView): { left: Node[]; right: Node[] } {
  const ch = v.chapters[v.chapter];
  const left: Node[] = [pageHeading({ x: 0, y: 0, w: PW, text: cut(ch.title, PW) })];
  let rowY = 14;
  ch.steps.forEach((st, i) => {
    const lines = wrap(st.title, PW - STEP_X - 1).slice(0, 2).map((l) => l.text);
    const h = lines.length * 10;
    left.push(pageRow({
      id: `jr.step.${i}`, x: 0, y: rowY, w: PW, h, chosen: i === v.step, onChoose: () => v.onChoose(i),
      paint: (g) => {
        // Done, now, next and later differ by a mark and a tone together, never by the tone alone (G4).
        if (st.state === 'done') g.text('{check}', 0, 0, 'growth.dk');
        else if (st.state === 'now') g.text('{step}', 2, 0, 'ink');
        else if (st.state === 'next') paintMark(g, OPEN_MARK, 1, 'ink');
        else paintMark(g, LOCK_MARK, 1, 'ink.faded');
        const c = st.state === 'now' || st.state === 'next' ? 'ink' : 'ink.faded';
        lines.forEach((t, k) => g.text(t, STEP_X, k * 10, c));
      },
    }));
    rowY += h;
  });
  const st = ch.steps[v.step];
  const right: Node[] = [pageHeading({ x: 0, y: 0, w: PW, text: cut(st.title, PW) })];
  // The telling (G8), six lines at most, fewer above a count; the householders' words after it while there is room.
  const tell = box(st.hint, PW, st.count ? 5 : 6);
  right.push(para(0, 14, PW, st.hint, 'ink', st.count ? 5 : 6));
  let y = 14 + tell.h + 4;
  const saidRoom = Math.floor(((st.count ? 63 : 77) - y - 10) / 10);
  if (st.said && saidRoom >= 1) {
    right.push(inkLine(0, y, PW, v.words.said, 'ink.faded'));
    right.push(para(0, y + 10, PW, wholeSentences(st.said, PW, saidRoom), 'ink.faded', saidRoom));
  }
  if (st.count) {
    right.push(inkLine(0, 67, PW, st.count.text, 'ink', true));
    right.push(channel({ x: 0, y: 78, len: PW, f: st.count.have / st.count.need, ramp: 'clay', segments: st.count.need <= 12 ? st.count.need : undefined }));
  }
  let below = 94;
  if (st.where) {
    const where = whereLine(0, 94, PW, st.where);
    right.push(where);
    below = 94 + where.h + 4;
  }
  if (st.gives) {
    const n = Math.min(3, box(st.gives, PW, 3).lines.length, Math.floor((GIVES_LAST + 10 - below) / 10));
    if (n > 0) right.push(para(0, GIVES_LAST - (n - 1) * 10, PW, st.gives, 'ink.faded', n));
  }
  return { left, right };
}

/** The asks' page `p` on the left (A1 to A4), the chosen one on the right (A5 to A11). */
function askedPages(v: JournalView): { left: Node[]; right: Node[] } {
  const w = v.words;
  const left: Node[] = [pageHeading({ x: 0, y: 0, w: PW, text: w.asked })];
  if (w.open) left.push(inkLine(PW - 50, 0, 50, w.open, 'ink.faded', true));
  let y = 14;
  // Tonight's held stones (A3), two at most, a rule under the last
  if (v.tonight.length) {
    const tw = measure(w.tonight) + 4;
    for (const t of v.tonight.slice(0, 2)) {
      const line = cut(t, PW - tw);
      left.push({ x: 0, y, w: PW, h: 10, paint: (s) => { s.text(w.tonight, 0, 0, 'ink.faded'); s.text(line, tw, 0, 'ink'); } });
      y += 10;
    }
    left.push({ x: 0, y: y + 1, w: PW, h: 1, paint: (s) => s.fill(0, 0, PW, 1, 'clay.sh') });
    y += 4;
  }
  if (!v.asked.length) {
    left.push(para(0, y, PW, w.none, 'ink.faded', 2));
    return { left, right: [] };
  }
  const page = Math.floor(v.ask / ASKED_ROWS);
  v.asked.slice(page * ASKED_ROWS, page * ASKED_ROWS + ASKED_ROWS).forEach((a, k) => {
    const i = page * ASKED_ROWS + k;
    const title = cut(a.title, PW - 22), state = cut(a.state.text, PW - 22);
    left.push(pageRow({
      id: `jr.ask.${i}`, x: 0, y: y + k * 20, w: PW, h: 20, chosen: i === v.ask, onChoose: () => v.onChoose(i),
      paint: (g, live) => {
        g.translate(0, 1);
        if (a.icon) paintSlot(g, { ramp: 'clay', stack: { icon: a.icon, n: 1 } }, live);
        else { paintSlot(g, { ramp: 'clay', stack: null }, live); noteMark(g); }
        g.translate(0, -1);
        g.text(title, 21, 1, 'ink');
        g.text(state, 21, 11, a.state.c);
      },
    }));
  });
  const a = v.asked[v.ask];
  const right: Node[] = [
    inkLine(0, 0, PW, a.title, 'ink'),
    inkLine(0, 11, PW, a.asker, 'ink.faded'),
    para(0, 24, PW, wholeSentences(a.said, PW, 4), 'ink', 4),
  ];
  let ry = 68;
  if (a.where) { const n = whereLine(0, ry, PW, a.where); right.push(n); ry += n.h + 4; }
  for (const c of a.carry.slice(0, 2)) {
    right.push(inkLine(0, ry, PW, c.text, c.have >= c.need ? 'growth.dk' : 'ink'));
    right.push(channel({ x: 0, y: ry + 12, len: 80, f: Math.min(1, c.have / c.need), ramp: 'clay', segments: c.need <= 12 && 78 >= c.need * 3 ? c.need : undefined }));
    ry += 23;
  }
  right.push(inkLine(0, 128, PW, a.pay, 'ink'));
  if (a.next) right.push(para(0, 138, PW, a.next, 'ink.faded', 1));
  return { left, right };
}

/** A people's spread (3.1): where the crew stands and what moves it on the left, what each notch opens on the right. */
function standingPages(v: JournalView): { left: Node[]; right: Node[] } {
  const w = v.words, p = v.peoples[v.people];
  const n = Math.max(1, p.notches);
  const left: Node[] = [
    pageHeading({ x: 0, y: 0, w: PW, text: cut(p.name, PW) }),
    para(0, 14, PW, p.holds, 'ink.faded', 2),
    inkLine(0, 38, 60, w.standing),
    inkLine(PW - 60, 38, 60, p.notchText, 'ink.faded', true),
    channel({ x: 0, y: 49, len: PW, f: p.notch / n, ramp: 'clay', segments: n }),
    {
      // N6: the way toward the next notch, a line of ember under the segment it will fill
      x: 0, y: 58, w: PW, h: 2,
      paint: (g) => {
        if (p.notch >= n || p.toward <= 0) return;
        const e = segmentEdges(PW - 2, n);
        const a = e[p.notch], seg = e[p.notch + 1] - 1 - a;
        g.fill(1 + a, 0, Math.max(1, Math.floor(p.toward * seg)), 2, 'ember');
      },
    },
    inkLine(0, 65, PW, w.raised),
    para(0, 75, PW, p.rises, 'ink.faded', 2),
    inkLine(0, 99, PW, w.lowered),
    para(0, 109, PW, p.falls, 'ink.faded', 2),
  ];
  const right: Node[] = [pageHeading({ x: 0, y: 0, w: PW, text: w.opens })];
  p.opens.slice(0, 5).forEach((o, i) => {
    const lines = box(o.text, PW - STEP_X, 2).lines;
    const c: Colour = o.state === 'later' || o.state === 'open' ? 'ink.faded' : 'ink';
    right.push({
      x: 0, y: 14 + i * 24, w: PW, h: 20,
      paint: (g) => {
        if (o.state === 'open') g.text('{check}', 0, 0, 'growth.dk');
        else if (o.state === 'next') paintMark(g, OPEN_MARK, 1, 'ink');
        else paintMark(g, LOCK_MARK, 1, 'ink.faded');
        for (const l of lines) g.text(l.text, STEP_X, l.y, c);
      },
    });
  });
  return { left, right };
}

/** The crew list's columns: the mark of one's own row at 1, the head at 6, the name 3 past the head. */
const CREW_HEAD_X = 6;
const CREW_NAME_X = CREW_HEAD_X + HEAD_SIZE + 3;
const WORN_SLOTS: SilhouetteName[] = ['head', 'body', 'legs', 'trinket', 'trinket'];

function crewPages(v: JournalView): { left: Node[]; right: Node[] } {
  const w = v.words;
  // the level column is as wide as the wider of its heading and "away", right-aligned to the margin
  const col = Math.max(measure(w.level), measure(w.away));
  const left: Node[] = [pageHeading({ x: 0, y: 0, w: PW, text: w.crew }), inkLine(0, 0, PW - 2, w.level, 'ink.faded', true)];
  v.crew.forEach((m, i) => {
    const name = cut(m.name, PW - 2 - col - 6 - CREW_NAME_X);
    const head = (m.online ? HEADS : AWAY_HEADS)[(m.seat - 1) % 8];
    left.push(pageRow({
      id: `jr.member.${i}`, x: 0, y: 14 + i * 12, w: PW, h: 12, chosen: i === v.member, onChoose: () => v.onChoose(i),
      paint: (g) => {
        if (m.self) g.text('{step}', 1, 1, 'ink');
        g.map(head, CREW_HEAD_X, 1);
        g.text(m.right, PW - 2 - measure(m.right), 1, m.online ? 'ink' : 'ink.faded');
        g.text(name, CREW_NAME_X, 1, m.online ? 'ink' : 'ink.faded');
      },
    }));
  });
  const m = v.crew[v.member];
  if (!m) return { left, right: [] };
  const head = (m.online ? HEADS : AWAY_HEADS)[(m.seat - 1) % 8];
  const right: Node[] = [
    pageHeading({ x: 0, y: 0, w: PW, text: cut(m.name, PW) }),
    { x: 0, y: 14, w: HEAD_SIZE, h: HEAD_SIZE, paint: (g) => g.map(head, 0, 0) },
    ...m.lines.slice(0, 2).map((l, k) => inkLine(14, 14 + k * 10, PW - 14, l.text, l.c)),
  ];
  if (m.where) right.push(whereLine(14, 34, PW - 14, m.where, 1));
  right.push(inkLine(0, 48, PW, w.worn));
  m.worn.forEach((icon, k) => {
    right.push({ x: k * 18, y: 58, w: 18, h: 18, paint: (g, live) => paintSlot(g, { ramp: 'clay', stack: icon ? { icon, n: 1 } : null, silhouette: WORN_SLOTS[k] }, live) });
  });
  return { left, right };
}

/** The leaves of the book before each section, the Guide's chapters first: the pages run on as one book's do. */
function leaves(v: JournalView): number[] {
  const asked = Math.max(1, Math.ceil(v.asked.length / ASKED_ROWS)), peoples = Math.max(1, v.peoples.length);
  return [0, v.chapters.length, v.chapters.length + asked, v.chapters.length + asked + peoples];
}

export const journalScreen: Screen<JournalView> = (v, ui) => {
  const si = SECTIONS.indexOf(v.section);
  const sec = v.section;
  firstFocus(ui, 'journal', null);
  const pages = sec === 'guide' ? guidePages(v) : sec === 'asked' ? askedPages(v) : sec === 'standing' ? standingPages(v) : crewPages(v);
  const rows = sec === 'guide' ? v.chapters[v.chapter].steps.length : sec === 'asked' ? v.asked.length : sec === 'crew' ? v.crew.length : 0;
  const chosen = sec === 'guide' ? v.step : sec === 'asked' ? v.ask : v.member;
  const rowId = (i: number) => ['jr', sec === 'guide' ? 'step' : sec === 'asked' ? 'ask' : 'member', i].join('.');
  // Left and Right turn: the Guide by chapter, the asks by their pages, Standing by people
  const spreads = sec === 'guide' ? v.chapters.length : sec === 'asked' ? Math.max(1, Math.ceil(v.asked.length / ASKED_ROWS)) : sec === 'standing' ? v.peoples.length : 1;
  const at = sec === 'guide' ? v.chapter : sec === 'asked' ? Math.floor(v.ask / ASKED_ROWS) : sec === 'standing' ? v.people : 0;
  const turn = (i: number) => {
    ui.cue('page');
    if (sec === 'asked') v.onChoose(Math.min(v.asked.length - 1, i * ASKED_ROWS)); else v.onPage(i);
  };
  const leaf = leaves(v)[si] + at;
  const pos = centred(ui.w, ui.h, BOOK_W, BOOK_H);
  const sections: Section[] = v.words.tabs.map((name, i) => ({ id: `jr.rb.${SECTIONS[i]}`, name, icon: ICONS[i] }));
  const bk = book({
    id: 'jr.book', x: pos.x, y: Math.max(pos.y, BOOK_TABS + 3), sections, chosen: si,
    onSection: (i) => { ui.cue('page'); v.onSection(SECTIONS[i]); },
    pages: [leaf * 2 + 1, leaf * 2 + 2],
    prev: at > 0 ? () => turn(at - 1) : undefined,
    next: at < spreads - 1 ? () => turn(at + 1) : undefined,
    left: pages.left, right: pages.right,
  });
  return {
    id: 'journal', x: 0, y: 0, w: ui.w, h: ui.h,
    paint: (s) => s.wash(0, 0, ui.w, ui.h, 'root.0', 2),
    kids: [bk],
    on: {
      key: (e: KeyEv) => {
        if (v.onClose && (e.key === 'Escape' || e.key === 'g' || e.key === 'G')) { v.onClose(); return true; }
        if (e.key >= '1' && e.key <= '4') { v.onSection(SECTIONS[Number(e.key) - 1]); return true; }
        if ((e.key === 'ArrowLeft' || e.key === 'PageUp') && at > 0) { turn(at - 1); return true; }
        if ((e.key === 'ArrowRight' || e.key === 'PageDown') && at < spreads - 1) { turn(at + 1); return true; }
        const d = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0;
        if (d && rows) {
          const j = Math.min(rows - 1, Math.max(0, chosen + d));
          v.onChoose(j);
          ui.focusOn(rowId(j), true);
          return true;
        }
      },
    },
  };
};
