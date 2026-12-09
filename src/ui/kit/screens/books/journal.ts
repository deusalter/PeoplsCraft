// The journal (section 6, Journal; docs/ui/WIRING.md 3.1, 3.2): one book shared by the crew, with tabs for the Guide,
// what is asked, standing and the crew. The view carries every word; the screen only lays it out. There is no Take or
// Leave: the game has no op for either, and an ask is met by giving at the asker's window (map fault 2).
import { head as paintHead } from '../../parts/plates';
import { AWAY_HEADS, HEADS, HEAD_SIZE } from '../../art/heads';
import type { SilhouetteName } from '../../art/silhouettes';
import { measure } from '../../font/measure';
import { balanced, box, cut, wrap } from '../../font/wrap';
import type { KeyEv, Node, Screen } from '../../node';
import type { Colour } from '../../palette';
import type { Surface } from '../../surface';
import { type Section, BOOK_H, BOOK_TABS, BOOK_W, PAGE_BOTTOM, PAGE_TEXT, book, pageHeading, pageRow } from '../../parts/book';
import { channel, segmentEdges } from '../../parts/gauges';
import { CHECK, paintSlot } from '../../parts/slot';
import { pixmap } from '../../pixmap';
import { centred } from '../../scale';
import { firstFocus, inkLine, para, whereLine } from '../books-common';
import { FIGURE_SIZE, type Part as BodyPart, type Tones, figure, floor } from '../play/figure';
import { frameWell } from '../../parts/well';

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
  /** Met: the row's thing is drawn in greys under a check. */
  met?: boolean;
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
  /** What raises and what lowers the crew's standing with them, a deed to each. */
  rises: string[]; falls: string[];
  opens: { text: string; state: 'open' | 'next' | 'later' }[];
}
export interface CrewPageView {
  seat: number; name: string; self: boolean; online: boolean;
  /** Fallen and not yet risen: the skull in their head's frame, as on the HUD's crew and the map. */
  fallen?: boolean;
  /** The level column: their level, or "away". */
  right: string;
  /** Beside the head on their page: level and job, where they are, how far. */
  lines: { text: string; c: Colour }[];
  where: string | null;
  /** Head, body, legs and, for oneself, the two trinkets; null where nothing is worn. */
  worn: (string | null)[];
  /** What is worn, by name, in the order of `worn`, written under the slots: "Iron Helm, Iron Chest". */
  wornNames: string;
  /** A slot to each tree: its item icon, how many ranks are taken in it, the ranks of each of its nodes, and the
   *  slot's tooltip. */
  trees: { icon: string; ranks: number; nodes: number[]; tip: string }[];
  /** The body as worn, for the figure under the list: each part's tones. */
  body: Record<BodyPart, Tones>;
}
export interface JournalWords {
  tabs: [string, string, string, string];
  asked: string; open: string | null; none: string; tonight: string;
  standing: string; raised: string; lowered: string; opens: string;
  crew: string; level: string; away: string; worn: string; said: string; skills: string;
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
/** The foot of a page's text, from its top: the arrows and the page numbers stand under it. */
const PAGE_FOOT = PAGE_BOTTOM - PAGE_TEXT.top;

function paintMark(g: Surface, rows: string[], x: number, c: Colour, y = 3): void {
  rows.forEach((r, j) => { for (let i = 0; i < r.length; i++) if (r[i] === '#') g.fill(x + i, y + j, 1, 1, c); });
}

/** The note mark of an ask with no thing to show: the compass's folded note (WIRING 3.12), flat in `clay.dk` mid-slot. */
/**
 * An ask with no thing to show: a note 12 by 12 on the slot's floor, its top right corner folded down, three lines of
 * writing, lit along its top and left. The map's ask mark drawn flat in one brown was a plain square in the slot.
 */
const NOTE = pixmap({ rows: [
  'KKKKKKKKK...',
  'KhhhhhhhKK..',
  'KhllllllKfK.',
  'KhllllllKffK',
  'KhllllllKKKK',
  'KhsssssssslK',
  'KhlllllllllK',
  'KhsssssssllK',
  'KhlllllllllK',
  'KhsssssllllK',
  'KllllllllllK',
  'KKKKKKKKKKKK',
], key: { K: 'clay.pit', h: 'salt', l: 'clay.lt', f: 'clay.face', s: 'clay.sh' } }, 'journal.note');
function noteMark(g: Surface): void { g.map(NOTE, 3, 3); }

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
  // A step's name wraps to a second row rather than be cut, and the telling goes down; above a count, whose place is
  // fixed, it gives up a line for it.
  const head = pageHeading({ x: 0, y: 0, w: PW, text: st.title, rows: 2 }), dy = head.h - 12;
  const right: Node[] = [head];
  // The telling (G8), six lines at most, fewer above a count; the householders' words after it while there is room.
  const most = st.count ? 5 - dy / 10 : 6;
  const tell = box(st.hint, PW, most);
  right.push(para(0, 14 + dy, PW, st.hint, 'ink', most));
  let y = 14 + dy + tell.h + 4;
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
    const n = Math.min(3, box(st.gives, PW, 3).lines.length, Math.floor((GIVES_LAST + 10 - below - 4) / 10));
    if (n > 0) {
      // the foot stands under a rule of its own, so that it reads as the page's foot and not as a line strayed from
      // the telling: bare, it hung under 80 empty units with nothing to say what held it there
      const top = GIVES_LAST - (n - 1) * 10;
      right.push({ x: 0, y: top - 4, w: PW, h: 1, paint: (g) => g.fill(0, 0, PW, 1, 'clay.sh') });
      right.push(para(0, top, PW, st.gives, 'ink.faded', n));
    }
  }
  return { left, right };
}

/**
 * Tonight's held stones over the asks (A3), two at most: "Tonight" on a line of its own and each stone under it from
 * the margin, wrapped to two lines. Hung right of the word, a stone's second line stood under the first word of its
 * place and read as a second column. Returns the lines and the rows' top.
 */
function tonightLines(v: JournalView): { lines: { text: string; y: number }[]; top: number } {
  const lines: { text: string; y: number }[] = [];
  let y = 24;
  for (const t of v.tonight.slice(0, 2)) {
    for (const l of box(t, PW, 2).lines) lines.push({ text: l.text, y: y + l.y });
    y = lines[lines.length - 1].y + 10;
  }
  return { lines, top: v.tonight.length ? y + 4 : 14 };
}

/** The x of an ask's title, 2 right of its slot of 18, and the lines it takes: balanced when it needs three. */
const ASK_X = 20;
function askTitle(t: string): { text: string; y: number }[] {
  const b = box(t, PW - ASK_X, 3).lines;
  // three lines wrapped greedily left a short "under a" between two full ones
  return b.length < 3 ? b : balanced(t, PW - ASK_X).slice(0, 3).map((l, i) => ({ text: l.text, y: i * 10 }));
}

/** An ask's row: its title on as many lines as it needs, three at most, and how it stands under it. */
function askRowH(a: AskedRowView): number { return askTitle(a.title).length * 10 + 10; }

/** Where each page of the asks begins: as many whole rows as stand above the page's foot. */
function askBreaks(v: JournalView): number[] {
  const top = tonightLines(v).top, out = [0];
  let y = top;
  v.asked.forEach((a, i) => {
    const h = askRowH(a);
    if (y + h > PAGE_FOOT && y > top) { out.push(i); y = top; }
    y += h;
  });
  return out;
}

/** The page of the asks that holds ask `i`. */
function askPage(v: JournalView, i: number): number {
  const br = askBreaks(v);
  let p = 0;
  while (p + 1 < br.length && br[p + 1] <= i) p++;
  return p;
}

/** The asks' page on the left (A1 to A4), the chosen one on the right (A5 to A11). */
function askedPages(v: JournalView): { left: Node[]; right: Node[] } {
  const w = v.words;
  const left: Node[] = [pageHeading({ x: 0, y: 0, w: PW, text: w.asked })];
  if (w.open) left.push(inkLine(PW - 50, 0, 50, w.open, 'ink.faded', true));
  const tl = tonightLines(v);
  let y = tl.top;
  if (v.tonight.length) {
    const rule = tl.top - 3;
    left.push({
      x: 0, y: 0, w: PW, h: tl.top,
      paint: (s) => {
        s.text(w.tonight, 0, 14, 'ink.faded');
        for (const l of tl.lines) s.text(l.text, 0, l.y, 'ink');
        s.fill(0, rule, PW, 1, 'clay.sh');
      },
    });
  }
  if (!v.asked.length) {
    left.push(para(0, y, PW, w.none, 'ink.faded', 2));
    return { left, right: [] };
  }
  const br = askBreaks(v), page = askPage(v, v.ask);
  const end = br[page + 1] ?? v.asked.length;
  for (let i = br[page]; i < end; i++) {
    const a = v.asked[i], h = askRowH(a);
    const title = askTitle(a.title), state = cut(a.state.text, PW - ASK_X);
    left.push(pageRow({
      id: `jr.ask.${i}`, x: 0, y, w: PW, h, chosen: i === v.ask, onChoose: () => v.onChoose(i),
      paint: (g, live) => {
        g.translate(0, 1);
        // a met ask: its thing in the greys of what is past and a check on the slot's corner, so that a row met is
        // told by a shape and not only by its last word
        paintSlot(g, { ramp: 'clay', stack: null }, live);
        if (a.icon) g.icon(a.icon, 1, 1, a.met ? 'dull' : 'full');
        else noteMark(g);
        if (a.met) g.map(CHECK, 11, 0);
        g.translate(0, -1);
        for (const l of title) g.text(l.text, ASK_X, 1 + l.y, 'ink');
        g.text(state, ASK_X, h - 9, a.state.c);
      },
    }));
    y += h;
  }
  const a = v.asked[v.ask];
  const title = box(a.title, PW, 3);
  const right: Node[] = [para(0, 0, PW, a.title, 'ink', 3), inkLine(0, title.h + 1, PW, a.asker, 'ink.faded')];
  let ry = title.h + 14;
  const said = para(0, ry, PW, wholeSentences(a.said, PW, 4), 'ink', 4);
  right.push(said);
  ry += said.h + 4;
  if (a.where) { const n = whereLine(0, ry, PW, a.where); right.push(n); ry += n.h + 4; }
  for (const c of a.carry.slice(0, 2)) {
    right.push(...carryStrip(0, ry, PW, c.text, c.have, c.need));
    ry += 23;
  }
  right.push(inkLine(0, 128, PW, a.pay, 'ink'));
  if (a.next) right.push(para(0, 138, PW, a.next, 'ink.faded', 1));
  return { left, right };
}

/**
 * "You carry 5 of 12" and its channel under it (A9b), the one strip of a carried count wherever an ask is read: ember
 * in a channel sunk in the clay, a cell to each where twelve or fewer are asked, the line in growth.dk once all is carried.
 */
export function carryStrip(x: number, y: number, w: number, text: string, have: number, need: number): Node[] {
  return [
    inkLine(x, y, w, text, have >= need ? 'growth.dk' : 'ink'),
    channel({ x, y: y + 12, len: 80, f: Math.min(1, have / Math.max(1, need)), ramp: 'clay', segments: need <= 12 && 78 >= need * 3 ? need : undefined }),
  ];
}

/** A block of a people's pages: its height, whether it must stand on the same page as the block after it, and its paint. */
interface Flowed { h: number; keep?: boolean; under?: string; node: (y: number) => Node }

/**
 * A people's pages (3.1), as many as its lines need, two to a spread: its name, what it holds to and where the crew
 * stands with it; what each notch opens; then what raises and what lowers it, a row to each deed. A block that does not
 * fit above the page's foot begins the next page: a list run on whole read better than the same list cut at two lines.
 */
function standingFlow(v: JournalView, pi: number): Node[][] {
  const w = v.words, p = v.peoples[pi];
  const n = Math.max(1, p.notches);
  const blocks: Flowed[] = [];
  const text = (t: string, c: Colour, gap = 4, x = 0): Flowed => {
    const b = box(t, PW - x);
    return { h: b.h + gap, node: (y) => ({ x, y, w: PW - x, h: b.h, paint: (g) => { for (const l of b.lines) g.text(l.text, 0, l.y, c); } }) };
  };
  blocks.push(text(p.holds, 'ink.faded'));
  blocks.push({
    h: 28,
    node: (y) => ({
      x: 0, y, w: PW, h: 18,
      kids: [
        inkLine(0, 0, 60, w.standing), inkLine(PW - 60, 0, 60, p.notchText, 'ink.faded', true),
        channel({ x: 0, y: 11, len: PW, f: p.notch / n, ramp: 'clay', segments: n }),
        {
          // N6: the way toward the next notch fills that notch's own cell in ember.dk, so that it reads as the cell
          // filling; a mark of ember under the strip said nothing of what it was
          x: 0, y: 11, w: PW, h: 7,
          paint: (g) => {
            if (p.notch >= n || p.toward <= 0) return;
            const e = segmentEdges(PW - 2, n);
            const a = e[p.notch], seg = e[p.notch + 1] - 1 - a;
            g.fill(1 + a, 1, Math.max(1, Math.floor(p.toward * seg)), 5, 'ember.dk');
          },
        },
      ],
    }),
  });
  blocks.push({ h: 14, keep: true, node: (y) => pageHeading({ x: 0, y, w: PW, text: w.opens }) });
  p.opens.forEach((o) => {
    const lines = box(o.text, PW - STEP_X, 2).lines;
    const c: Colour = o.state === 'later' || o.state === 'open' ? 'ink.faded' : 'ink';
    blocks.push({
      h: lines.length * 10 + 3, under: w.opens,
      node: (y) => ({
        x: 0, y, w: PW, h: lines.length * 10,
        paint: (g) => {
          if (o.state === 'open') g.text('{check}', 0, 0, 'growth.dk');
          else if (o.state === 'next') paintMark(g, OPEN_MARK, 1, 'ink');
          else paintMark(g, LOCK_MARK, 1, 'ink.faded');
          for (const l of lines) g.text(l.text, STEP_X, l.y, c);
        },
      }),
    });
  });
  for (const [head, deeds] of [[w.raised, p.rises], [w.lowered, p.falls]] as const) {
    if (!deeds.length) continue;
    blocks[blocks.length - 1].h += 3;
    blocks.push({ h: 14, keep: true, node: (y) => pageHeading({ x: 0, y, w: PW, text: head }) });
    // each deed a row of its own, hung from a dot in faded ink
    for (const d of deeds) {
      const t = text(d, 'ink', 2, STEP_X);
      blocks.push({ h: t.h, under: head, node: (y) => ({ x: 0, y, w: PW, h: t.h, kids: [{ x: 2, y: 4, w: 3, h: 2, paint: (g) => g.fill(0, 0, 2, 2, 'ink.faded') }, { ...t.node(0) }] }) });
    }
  }
  const pages: Node[][] = [[pageHeading({ x: 0, y: 0, w: PW, text: cut(p.name, PW) })]];
  let y = 14;
  blocks.forEach((b, i) => {
    // a heading stands with the block after it
    const need = b.keep && blocks[i + 1] ? b.h + blocks[i + 1].h : b.h;
    if (y + need - 2 > PAGE_FOOT && y > 0) {
      // a spread run on from the one before it names the people again over its left page
      const left = pages.length % 2 === 0;
      pages.push(left ? [pageHeading({ x: 0, y: 0, w: PW, text: cut(p.name, PW) })] : []);
      y = left ? 14 : 0;
      // a list run on over the leaf takes its heading again: under none, its rows read as a list of their own. Over
      // the spine the heading still stands across the open spread, and written again it read as two lists.
      if (b.under && !b.keep && left) { pages[pages.length - 1].push(pageHeading({ x: 0, y, w: PW, text: b.under })); y += 14; }
    }
    pages[pages.length - 1].push(b.node(y));
    y += b.h;
  });
  return pages;
}

/** The spreads of each people in turn, as standingFlow lays them. */
function standingSpreads(v: JournalView): number[] { return v.peoples.map((_, i) => Math.ceil(standingFlow(v, i).length / 2)); }

/** Which spread of the open people is shown: the play keeps only the people, and the page within it is the book's. */
const standingAt = { people: -1, part: 0 };

function standingPages(v: JournalView): { left: Node[]; right: Node[] } {
  if (standingAt.people !== v.people) standingAt.people = v.people, standingAt.part = 0;
  const pages = standingFlow(v, v.people);
  const part = Math.min(standingAt.part, Math.ceil(pages.length / 2) - 1);
  return { left: pages[part * 2] ?? [], right: pages[part * 2 + 1] ?? [] };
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
        if (m.fallen) paintHead(g, m.seat, CREW_HEAD_X, 1, true); else g.map(head, CREW_HEAD_X, 1);
        g.text(m.right, PW - 2 - measure(m.right), 1, m.online ? 'ink' : 'ink.faded');
        g.text(name, CREW_NAME_X, 1, m.online ? 'ink' : 'ink.faded');
      },
    }));
  });
  const m = v.crew[v.member];
  if (!m) return { left, right: [] };
  // Under a short list the one chosen stands as worn, the pack's figure at its larger size in a well centred on the
  // page: with one or two of the crew the page under the list was 130 by 120 of bare paper.
  const listEnd = 14 + v.crew.length * 12, room = PAGE_BOTTOM - PAGE_TEXT.top - listEnd - 8;
  const big = room >= 86, sz = big ? 'large' : 'small', fig = FIGURE_SIZE[sz];
  const ww = fig.w + 24, wh = fig.h + 12;
  if (room >= wh + 2) {
    const fx = Math.floor((ww - 2 - fig.w) / 2), fy = wh - 2 - 8 - fig.h + 1;
    left.push(frameWell({
      x: Math.floor((PW - ww) / 2), y: listEnd + 8 + Math.floor((room - wh) / 2), w: ww, h: wh, host: 'clay', floor: 'clay.sh',
      kids: [floor(0, wh - 2 - 8, ww - 2, 8, fx + Math.floor(fig.w / 2)), figure(fx, fy, sz, m.body, m.seat)],
    }));
  }
  const head = (m.online ? HEADS : AWAY_HEADS)[(m.seat - 1) % 8];
  const right: Node[] = [
    pageHeading({ x: 0, y: 0, w: PW, text: cut(m.name, PW) }),
    { x: 0, y: 14, w: HEAD_SIZE, h: HEAD_SIZE, paint: (g) => { if (m.fallen) paintHead(g, m.seat, 0, 0, true); else g.map(head, 0, 0); } },
    ...m.lines.slice(0, 2).map((l, k) => inkLine(14, 14 + k * 10, PW - 14, l.text, l.c)),
  ];
  // the groups 4 apart: with no "how far" line (oneself) Worn comes up into its row, where a band of 14 stood bare
  let y = 34;
  if (m.where) { right.push(whereLine(14, 34, PW - 14, m.where, 1)); y += 10; }
  y += 4;
  right.push(inkLine(0, y, PW, w.worn));
  m.worn.forEach((icon, k) => {
    right.push({ x: k * 18, y: y + 10, w: 18, h: 18, paint: (g, live) => paintSlot(g, { ramp: 'clay', stack: icon ? { icon, n: 1 } : null, silhouette: WORN_SLOTS[k] }, live) });
  });
  // the pieces by name under their slots, so that what is worn is read without the pointer
  const names = para(0, y + 30, PW, m.wornNames, 'ink.faded', 2);
  right.push(names);
  // a slot to each tree, its ranks counted in the slot's corner as a stack is; a tree with none is its outline. Under
  // each, its eight nodes as the tree draws a node's ranks: cells 3 by 3 a unit apart in a strip of root.0, four to a
  // row, ember where a rank is taken, root.2 where none is. Five grey outlines said nothing the skill screen did not.
  const sy = y + 30 + Math.max(10, names.h) + 4;
  right.push(inkLine(0, sy, PW, w.skills));
  m.trees.forEach((t, k) => {
    right.push({
      x: k * 18, y: sy + 10, w: 18, h: 28, takes: true, tip: () => ({ lines: [{ text: t.tip, c: 'salt' }], delay: 0.2 }),
      paint: (g, live) => {
        paintSlot(g, t.ranks ? { ramp: 'clay', stack: { icon: t.icon, n: t.ranks } } : { ramp: 'clay', missing: t.icon }, live);
        // a stack of one writes no count; a rank of one is still a count
        if (t.ranks === 1) g.text('1', 12, 8, 'salt');
        const n = t.nodes.length, cols = Math.min(4, n), rows = Math.ceil(n / 4);
        if (!n) return;
        const sw = cols * 4 + 1, sx = Math.floor((18 - sw) / 2);
        g.fill(sx, 19, sw, rows * 4 + 1, 'root.0');
        t.nodes.forEach((r, i) => g.fill(sx + 1 + (i % 4) * 4, 20 + Math.floor(i / 4) * 4, 3, 3, r > 0 ? 'ember' : 'root.2'));
      },
    });
  });
  return { left, right };
}

/** The leaves of the book before each section, the Guide's chapters first: the pages run on as one book's do. */
function leaves(v: JournalView): number[] {
  const asked = askBreaks(v).length, peoples = Math.max(1, standingSpreads(v).reduce((a, b) => a + b, 0));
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
  const spreads = sec === 'guide' ? v.chapters.length : sec === 'asked' ? askBreaks(v).length : sec === 'standing' ? standingSpreads(v).reduce((a, b) => a + b, 0) : 1;
  const at = sec === 'guide' ? v.chapter : sec === 'asked' ? askPage(v, v.ask) : sec === 'standing' ? standingSpreads(v).slice(0, v.people).reduce((a, b) => a + b, 0) + standingAt.part : 0;
  const turn = (i: number) => {
    ui.cue('page');
    if (sec === 'asked') v.onChoose(Math.min(v.asked.length - 1, askBreaks(v)[i] ?? 0));
    else if (sec === 'standing') {
      // the spread `i` overall: the people it falls in, and which of that people's spreads
      const sp = standingSpreads(v);
      let k = 0;
      while (k < sp.length - 1 && i >= sp[k]) i -= sp[k++];
      if (k !== v.people) v.onPage(k);
      standingAt.people = k; standingAt.part = i;
      ui.invalidate();
    } else v.onPage(i);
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
