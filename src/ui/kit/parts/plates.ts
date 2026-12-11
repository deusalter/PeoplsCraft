import { HEADS } from '../art/heads';
import { COMPASS_MARKS, NIGHT_MARK, PING } from '../art/marks';
import { PLATE } from '../art/slab';
import { SMALL, TEXT } from '../font/face';
import { centreX, count, measure, rightInkX, rightX } from '../font/measure';
import { cut, wrap } from '../font/wrap';
import type { Node, Ui } from '../node';
import { type Colour, SEATS } from '../palette';
import type { Surface } from '../surface';
import { paintStrip } from './hud';
import { keycap } from './keycap';
import { paintSlot } from './slot';

const REST = { hover: false, down: false, focus: false, t: 0 };

// ---- compass (5.26)

export type CompassMark = { deg: number } & ({ kind: 'bed' | 'fell' | 'guide' | 'ask' | 'boss' | 'event' | 'waystone' | 'shrine' } | { kind: 'friend' | 'ping'; seat: number });

/** The order marks are drawn in: asks and passive landmarks first, then events and bosses, then pings, guide, bed, fall,
 *  and friends' heads last, so a head is never under a diamond (map fault 1). */
const MARK_ORDER: Record<CompassMark['kind'], number> = { ask: 0, shrine: 1, waystone: 2, event: 3, boss: 4, ping: 5, guide: 6, bed: 7, fell: 8, friend: 9 };

export interface CompassOpts {
  x: number; y: number;
  /** Degrees, 0 at north, growing to the east. */
  heading: number;
  marks?: CompassMark[];
  place?: string;
  /** The night of the round and the nights in it, shown in the strip's right compartment. */
  night?: { n: number; of: number };
  /** The four winds' letters, north first, as the game's text writes them. */
  winds?: string[];
}

export const COMPASS_W = 182;
/** The winds' letters when the caller gives none. */
const WINDS = ['N', 'E', 'S', 'W'];
/** The clear units kept between a mark on the compass and a wind's letter. */
const WIND_CLEAR = 3;
const HALF = 84;
const SPAN = 69;

/** Where a bearing falls on the strip, in units from its middle, or null when it is outside the 138 degrees shown. */
function along(deg: number, heading: number): number {
  const d = ((((deg - heading) % 360) + 540) % 360) - 180;
  return Math.round((d * HALF) / SPAN);
}

/** The night as every other count on this ground is written: "3 of 8", never with a slash. */
const nightText = (night: { n: number; of: number }) => `${night.n} of ${night.of}`;

/**
 * How far the night's compartment reaches past the strip: its outline, its light edge and a unit clear, the moon,
 * 3 clear, "3 of 8", 2 clear before the column it shares with the strip.
 */
export function nightW(night: { n: number; of: number }): number {
  return 3 + NIGHT_MARK.w + 3 + measure(nightText(night)) + 2;
}

/**
 * The compass strip (5.26): a plain dark plate 182 by 12 showing 138 degrees of the horizon. The four winds are
 * letters of salt with no shadow, the points between ticks of `root.4`, the heading two marks of salt at x 90. The
 * night stands in a compartment fastened to the strip's left end, sharing its outline column, so that the strip
 * stays centred on the crosshair and nothing stands between it and what hangs under it. `x` is the strip's left edge;
 * the compartment reaches left of it. On the right, "3 of 8" reached into the status frames on a stage 427 wide, and
 * "3/8" beside a moon read as a count of players.
 */
export function compass(o: CompassOpts): Node {
  const nw = o.night ? nightW(o.night) : 0;
  return {
    x: o.x - nw, y: o.y, w: COMPASS_W + nw, h: o.place ? 21 : 12,
    paint: (s) => {
      if (o.night) {
        s.nine(PLATE, 0, 0, nw + 1, 12);
        s.map(NIGHT_MARK, 3, 2);
        s.text(nightText(o.night), 3 + NIGHT_MARK.w + 3, 1, 'salt');
      }
      s.translate(nw, 0);
      s.nine(PLATE, 0, 0, COMPASS_W, 12);
      // The shared column is outline from top to foot; the two plates' left-out corners would notch it.
      if (o.night) s.fill(0, 0, 1, 12, 'root.0');
      const mid = 90;
      // A friend's head with its frame is 10 tall and lies over the plate's inner edges.
      s.clip(2, 1, COMPASS_W - 3, 10);
      const winds: [number, number][] = [];
      for (let k = 0; k < 16; k++) {
        const deg = k * 22.5, d = along(deg, o.heading);
        if (Math.abs(d) > HALF) continue;
        const x = mid + d;
        if (k % 4 === 0) {
          const ch = (o.winds ?? WINDS)[k / 4], lx = x - Math.floor(measure(ch) / 2) + 1;
          s.text(ch, lx, 1, 'salt');
          winds.push([lx, lx + measure(ch) - 1]);
        } else if (k % 2 === 0) s.fill(x, 3, 1, 6, 'root.4');
        else s.fill(x, 5, 1, 2, 'root.4');
      }
      const marks = [...(o.marks ?? [])].sort((a, b) => MARK_ORDER[a.kind] - MARK_ORDER[b.kind]);
      // A mark that would touch a wind's letter stands aside from it, 3 clear: a head against the N merged with it.
      const aside = (at: number, mw: number): number => {
        let left = at;
        for (const [a, b] of winds) {
          if (left + mw - 1 < a - WIND_CLEAR || left > b + WIND_CLEAR) continue;
          left = left + mw / 2 < (a + b + 1) / 2 ? a - WIND_CLEAR - mw : b + WIND_CLEAR + 1;
        }
        return left;
      };
      const placeOf = (m: CompassMark): number => {
        const d = Math.max(-HALF + 3, Math.min(HALF - 3, along(m.deg, o.heading)));
        const mw = m.kind === 'friend' ? 10 : m.kind === 'ping' ? 9 : 7;
        return aside(mid + d - 3 - (m.kind === 'friend' || m.kind === 'ping' ? 1 : 0), mw);
      };
      // Friends' heads that would touch fold into one, the first seat's, with "+2" in the small face after it, at the
      // middle of their places: side by side Wren and Ada stood flush, and three at one bearing lay over each other.
      type Fold = { seats: number[]; lefts: number[] };
      const folds: Fold[] = [];
      for (const f of marks.filter((m) => m.kind === 'friend').map((m) => ({ seat: (m as { seat: number }).seat, left: placeOf(m) })).sort((a, b) => a.left - b.left)) {
        const last = folds[folds.length - 1];
        if (last && f.left < last.lefts[last.lefts.length - 1] + 11) { last.seats.push(f.seat); last.lefts.push(f.left); } else folds.push({ seats: [f.seat], lefts: [f.left] });
      }
      // where each fold will stand, so that a mark drawn before it steps aside rather than lie under it
      const heads: { x: number; w: number; seat: number; more: string }[] = folds.map((f) => {
        const more = f.seats.length > 1 ? `+${f.seats.length - 1}` : '';
        // the count 2 clear of its head: at 1 it stood against the next mark as much as its own head
        const w = 10 + (more ? 2 + measure(more, SMALL) : 0);
        const at = Math.round(f.lefts.reduce((a, b) => a + b, 0) / f.lefts.length);
        return { x: aside(Math.max(2, Math.min(COMPASS_W - 1 - w, at)), w), w, seat: Math.min(...f.seats), more };
      });
      // Pings are drawn last, over the heads, and step clear of every head and count: drawn under them, a ping's
      // triangle ran half hidden under Bram's frame. Other marks may lie 3 under a head, as before.
      const pings: { left: number; seat: number }[] = [];
      // the lesser marks' places: a mark stepping off a head or the plate's end steps past these too where it can, as
      // landing on the Guide's mark a ping hid it, and a Guide's mark stepped off a fold lay under the bed. The marks at
      // their own bearings are placed first, so that one stepped aside does not push them off theirs.
      const lesser: number[] = [];
      // over a head by more than 3 units (any unit for a ping), or over a fold's count at all, or past the plate's end
      // a ping keeps a unit clear of a head, so that its triangle is not read as part of the frame
      const overFor = (ping: boolean) => {
        const mw = ping ? 9 : 7, room = ping ? 0 : 3, pad = ping ? 1 : 0;
        return (x: number) => x < 2 || x + mw > COMPASS_W - 1 || heads.some((h) => Math.min(x + mw, h.x + h.w + pad) - Math.max(x, h.x - pad) > (h.more ? 0 : room));
      };
      const first = (m: CompassMark) => (m.kind === 'ping' ? 2 : overFor(false)(placeOf(m)) ? 1 : 0);
      for (const m of [...marks].sort((a, b) => first(a) - first(b))) {
        if (m.kind === 'friend') continue;
        let left = placeOf(m);
        // a unit at a time aside, up to 32, past a fold and its count (48 for a ping, past those and the marks beside them)
        const ping = m.kind === 'ping', mw = ping ? 9 : 7, over = overFor(ping);
        const step = (o: (x: number) => boolean, x: number): number => {
          for (let k = 1; k <= (ping ? 48 : 32) && o(x); k++) x = o(x - k) ? (o(x + k) ? x : x + k) : x - k;
          return x;
        };
        if (over(left)) {
          const clear = (x: number) => over(x) || lesser.some((l) => x < l + 8 && l < x + mw + 1);
          const c = step(clear, left);
          left = clear(c) ? step(over, left) : c;
        } else left = step(over, left);
        if (m.kind === 'ping') pings.push({ left, seat: m.seat });
        else { s.map(COMPASS_MARKS[m.kind], left, 3); lesser.push(left); }
      }
      for (const h of heads) {
        s.map(HEADS[h.seat - 1], h.x, 1);
        if (h.more) s.text(h.more, h.x + 12, 3, 'salt', false, SMALL);
      }
      for (const p of pings) s.draw(PING, p.left, 3, { tint: SEATS[p.seat - 1] });
      s.unclip();
      // The heading's two marks stand aside while a wind's letter stands on them: drawn over it, the N read as struck.
      if (!winds.some(([a, b]) => a - 1 <= mid + 1 && b + 1 >= mid)) {
        s.fill(mid, 1, 2, 2, 'salt');
        s.fill(mid, 9, 2, 2, 'salt');
      }
      if (o.place) s.text(cut(o.place, COMPASS_W - 2), 1, 13, 'salt', true);
      s.translate(-nw, 0);
    },
  };
}

// ---- the readout of what is looked at (5.27)

export interface ReadoutOpts {
  /** The centre of the stage, and the top: the readout centres itself. */
  cx: number; y: number;
  icon: string;
  name: string;
  /** The second line: `root.4`, or as `refusal` and `able` say. */
  line?: string;
  /** The line says why the thing cannot be taken: `blood.lt` after a `{cross}`. */
  refusal?: boolean;
  /** The line says the tool in hand will do: `salt` after a `{check}` in `growth.lt`. */
  able?: boolean;
  /** For a creature, its life as a thin strip 41 wide in ten segments under the name. */
  life?: number;
  /** A creature that attacks: its name in `blood.lt` after a skull; a calm one's is in salt. */
  hostile?: boolean;
  /** What E does to the thing, as a third row of the plate: the key cap, then the word in salt. */
  use?: string;
  /** The key cap's label: E, or the game's own key for using a thing. */
  key?: string;
}

/** The creature's life strip on the readout: ten segments of 3 and their lines inside an outline. */
export const READOUT_LIFE_W = 41;
/**
 * Every readout is one size, so that the eye finds it in the same place whatever it names: 132, the longest second
 * line of a block ("Needs a stone pick" after its cross, 102) with the slot and 4 clear. At 120 that line was cut.
 */
export const READOUT_W = 132;
export const READOUT_H = 26;
/** Where the text of both lines starts: 3 clear of the slot at 4, 4. */
const TEXT_X = 25;
/** The second line's cell; the key cap stands at y 10 so that its label's capitals sit on the line's. */
const LINE2_Y = 12;

/**
 * The readout of what is looked at (5.27): 132 by 26 always, the icon's slot at 4, 4, the name on the first line and
 * the second line under it, what E does at the second line's right as a key cap and its word. Whether the tool in hand
 * will break a block is told by a glyph as well as by a colour, a check or a cross before the line, so that a yes in
 * grey was not read as a line that does not matter.
 */
export function readout(o: ReadoutOpts): Node {
  const w = READOUT_W, h = READOUT_H;
  const cap = o.use ? keycap({ x: 0, y: 0, label: o.key ?? 'E' }) : null;
  // The cap and its word end 4 in from the right, as the slot stands 4 in from the left; a long word moves the cap no
  // nearer than 2 clear of the slot's outline (4 + 18), and is cut there: it stood inside the head's frame.
  const capMin = 4 + 18 + 2;
  const use = o.use && cap ? cut(o.use, w - 4 - capMin - cap.w - 3) : '';
  const useW = measure(use);
  const useX = w - 4 - useW;
  const capX = cap ? useX - 3 - cap.w : w - 4;
  const room = (cap ? capX - 4 : w - 4) - TEXT_X;
  // the name is cut only short of the plate's right 4 (5.27): the cap stands on the second line, under it
  const name = cut(o.hostile ? `{skull} ${o.name}` : o.name, w - 4 - TEXT_X);
  const mark = o.refusal ? '{cross} ' : o.able ? '{check} ' : '';
  const line = o.line ? cut(mark + o.line, room) : '';
  // the readout's lines for scripts (WIRING 1.9): the second line as drawn without its glyph, and what E does
  const kids: Node[] = [{ x: TEXT_X, y: 2, w: Math.min(measure(name), w - 4 - TEXT_X), h: 10, read: { text: o.hostile ? name.slice('{skull} '.length) : name } }];
  if (line && o.life === undefined) kids.push({ id: 'look.line', x: TEXT_X, y: LINE2_Y, w: measure(line), h: 10, read: { text: line.slice(mark.length) } });
  if (cap) kids.push({ id: 'look.use', x: capX, y: 10, w: w - 4 - capX, h: 12, read: { text: use, label: o.key ?? 'E' } });
  return {
    x: o.cx - Math.floor(w / 2), y: o.y, w, h, kids,
    paint: (s) => {
      s.nine(PLATE, 0, 0, w, h);
      s.translate(4, 4);
      paintSlot(s, { ramp: 'dark', stack: { icon: o.icon, n: 1 } }, REST);
      s.translate(-4, -4);
      s.text(name, TEXT_X, 2, o.hostile ? 'blood.lt' : 'salt', true);
      if (o.life !== undefined) paintStrip(s, { x: 0, y: 0, w: READOUT_LIFE_W, f: o.life, tones: ['blood.lt', 'blood', 'blood.dk'], segments: 10, thin: true }, TEXT_X, 15);
      else if (line && o.refusal) s.text(line, TEXT_X, LINE2_Y, 'blood.lt', true);
      else if (line && o.able) {
        s.text('{check}', TEXT_X, LINE2_Y, 'growth.lt', true);
        s.text(line.slice(mark.length), TEXT_X + measure(mark), LINE2_Y, 'salt', true);
      } else if (line) s.text(line, TEXT_X, LINE2_Y, 'root.4', true);
      if (cap) {
        s.translate(capX, 10);
        cap.paint!(s, REST);
        s.translate(-capX, -10);
        s.text(use, useX, LINE2_Y, 'salt', true);
      }
    },
  };
}

// ---- name tag, ping (5.25)

export interface TagOpts {
  cx: number; y: number;
  name: string;
  /** A friend's seat, 1 to 8; a townsperson has none and so no flag and no life line. */
  seat?: number;
  life?: number;
  strict?: boolean;
}

/**
 * A player's life as it stands beside their name (5.24, 5.25): a strip 4 tall, a frame of root.0 round two rows of
 * fill, blood under a lit row of blood.lt, root.2 where it is spent, a segment line of root.0 every 8 units. It fills
 * from the left by whole units.
 */
export function paintLife(s: Surface, x: number, y: number, w: number, f: number, segments?: number): void {
  const inner = w - 2;
  s.fill(x, y, w, 4, 'root.0');
  s.fill(x + 1, y + 1, inner, 2, 'root.2');
  const n = Math.round(Math.min(1, Math.max(0, f)) * inner);
  if (n) { s.fill(x + 1, y + 1, n, 1, 'blood.lt'); s.fill(x + 1, y + 2, n, 1, 'blood'); }
  if (segments) for (let k = 1; k < segments; k++) s.fill(x + Math.round((k * w) / segments), y + 1, 1, 2, 'root.0');
  else for (let k = 8; k < w - 1; k += 8) s.fill(x + k, y + 1, 1, 2, 'root.0');
}

/** The width of the life strip beside a name: five segments. */
export const LIFE_W = 41;

/** The widest a tag's name stands: a sixteen-letter handle ran 112 units across the middle of the view. */
export const TAG_NAME_W = 64;

/** A name tag (5.25): the name on a strip of the chat wash, a flag in the player's colour, their life strip as wide under it in three segments. */
export function nameTag(o: TagOpts): Node {
  const name = cut(o.name, TAG_NAME_W), w = measure(name) + 10;
  return {
    x: o.cx - Math.floor(w / 2), y: o.y, w, h: o.seat ? 15 : 11,
    paint: (s) => {
      s.wash(0, 0, w, 11, 'root.0', 3);
      if (o.seat) s.fill(1, 2, 2, 7, SEATS[o.seat - 1]);
      s.text(name, 5, 0, 'salt', true);
      // three segments stretched to the tag, as on the crew's rows: one every 8 gave a long name more segments, read as more life
      if (o.seat) paintLife(s, 0, 11, w, o.life ?? 1, 3);
    },
  };
}

/** A far friend's pip (5.25): 5 by 5 in their seat's colour, its corners cut, in a root.0 outline, over the head. */
export function tagPip(o: { cx: number; y: number; seat: number }): Node {
  return {
    x: o.cx - 3, y: o.y, w: 7, h: 7,
    paint: (s) => {
      s.fill(1, 0, 5, 7, 'root.0'); s.fill(0, 1, 7, 5, 'root.0');
      s.fill(2, 1, 3, 5, SEATS[o.seat - 1]); s.fill(1, 2, 5, 3, SEATS[o.seat - 1]);
    },
  };
}

type Rect = { x: number; y: number; w: number; h: number };
const hits = (a: Rect, b: Rect): boolean => a.x < b.x + b.w + 1 && b.x < a.x + a.w + 1 && a.y < b.y + b.h + 1 && b.y < a.y + a.h + 1;

/**
 * A ping (5.25), 9 by 6 in the colour of the player who set it, pointing down at the place, its distance under it.
 * Where the distance would meet the first of `avoid` (the crosshair's square, 9 by 9, and a unit round it) it stands to
 * the right of that square on the same line: a ping set where one looks put "19 m" under the cross. Where it would
 * meet any other (a name tag's plate) it stands beside the mark on its row, right then left, else over it, and with
 * none of those clear it is left out: "15 m" printed over the letters of a tag behind.
 */
export function ping(o: { cx: number; y: number; seat: number; metres?: number; avoid?: Rect | Rect[] }): Node {
  const tw = o.metres !== undefined ? measure(`${count(o.metres)} m`) + 1 : 1;
  const avoid = o.avoid ? (Array.isArray(o.avoid) ? o.avoid : [o.avoid]) : [];
  let t = o.metres !== undefined ? `${count(o.metres)} m` : '';
  let lx = o.cx - Math.floor(tw / 2), ly = o.y + 7;
  const a = avoid[0];
  if (t && a && lx < a.x + a.w + 1 && lx + tw > a.x - 1 && ly < a.y + a.h + 1 && ly + 10 > a.y - 1) lx = Math.max(lx, a.x + a.w + 2);
  if (t && avoid.some((r) => hits({ x: lx, y: ly, w: tw, h: 10 }, r))) {
    const at = [[o.cx + 7, o.y - 2], [o.cx - 6 - tw, o.y - 2], [o.cx - Math.floor(tw / 2), o.y - 11]].find(([x, y]) => !avoid.some((r) => hits({ x, y, w: tw, h: 10 }, r)));
    // with no clear place the distance is left out: printed over a tag's letters, neither could be read
    if (at) [lx, ly] = at; else t = '';
  }
  if (!t) [lx, ly] = [o.cx - 4, o.y];
  const x = Math.min(o.cx - 4, lx), y = Math.min(o.y, ly), w = Math.max(o.cx + 5, t ? lx + tw : 0) - x, h = Math.max(o.y + 6, t ? ly + 10 : 0) - y;
  return {
    x, y, w, h,
    paint: (s) => {
      s.draw(PING, o.cx - 4 - x, o.y - y, { tint: SEATS[o.seat - 1] });
      if (t) s.text(t, lx - x, ly - y, 'salt', true);
    },
  };
}

// ---- chat (5.23)

export interface ChatLine {
  /** A player's line: their seat and name; a line from the server or the world has none and is drawn in grey after the cairn. */
  seat?: number;
  from?: string;
  /** A line of the world about a great feeder: its name leads, in blood.lt, and the rest is violet.lt after it. */
  boss?: string;
  text: string;
}

export interface ChatOpts {
  x: number;
  /** The bottom of the newest line. */
  bottom: number;
  lines: ChatLine[];
  /** Open, twelve lines show; closed, eight. */
  open?: boolean;
  /** Where lines wrap: the setting's width less 3, held clear of the prompt under the crosshair (5.23). */
  wrap?: number;
  /** The most lines that may show, fewer than the eight or twelve when the crew list stands above. */
  most?: number;
  /** Open: rows scrolled back from the newest with the wheel. */
  back?: number;
  /** Over a window: the strip is opaque `root.1`, as a slab's rows showed through the wash between the words. */
  solid?: boolean;
}

/** Closed, one line shows at most this many rows, its last cut with `…`, so that one long line leaves room for others. */
export const CHAT_LINE_ROWS = 3;

/** Where chat lines wrap at the setting Middle: with the wash, chat is 240 wide where the stage has room for it. */
export const CHAT_WRAP = 237;

/** A wrapped line starts this far in, so that it is not read as a new speaker. */
export const CHAT_INDENT = 8;

/** `pad`: units added before the run, beyond the face's gap. */
interface Run { text: string; c: Colour; pad?: number }
interface Row { indent: number; runs: Run[] }

/** After a speaker's colon one space of the face (4) and its gap: at 3 the name, colon and first word ran together. */
const AFTER_COLON = 5;

/**
 * The first row's words after a head, and the rest. Words are never broken to fill the first row: a word that does not
 * fit there goes down whole, and is broken only when it is longer than a whole row by itself. Broken into the first
 * row and joined again with spaces, "out of arrows" read "ou" over "t of arr ow s".
 */
function splitFirst(text: string, room: number, full: number): [string, string] {
  const words = text.split(' ');
  let n = 0;
  while (n < words.length && measure(words.slice(0, n + 1).join(' ')) <= room) n++;
  if (n === 0 && words[0] && measure(words[0]) > full) {
    const head = wrap(words[0], room)[0]?.text ?? '';
    return [head, [words[0].slice(head.length), ...words.slice(1)].join(' ')];
  }
  return [words.slice(0, n).join(' '), words.slice(n).join(' ')];
}

/** From the cairn's left edge to the world's words: its width and 3, so that 2 stay clear past its shadow (at 2 its
 *  shadow touched the W of "Wren joined"). */
const CAIRN_GAP = 3;

/** How wide a row paints, from the wash's left edge. */
function rowWidth(r: Row): number {
  return 1 + r.indent + r.runs.reduce((w, run, i) => w + (run.pad ?? 0) + measure(run.text) + (i < r.runs.length - 1 ? TEXT.gap : 0), 0) + 1;
}

/** A chat line's rows, wrapped: the name in its colour, a colon in `root.4`, a space, the text in salt. */
function chatRows(l: ChatLine, at: number): Row[] {
  const full = at - CHAT_INDENT;
  const more = (text: string, c: Colour): Row[] => wrap(text, full).map((w) => ({ indent: CHAT_INDENT, runs: [{ text: w.text, c }] }));
  if (l.boss) {
    // A great feeder's line is the world's, so it keeps the cairn, but its name leads in the boss strip's colour and
    // the line runs in violet, so that it is told from a crew line by its name and from the server's grey by both.
    const head = measure('{cairn}') + CAIRN_GAP + measure(l.boss) + 4 + TEXT.gap;
    const [first, rest] = splitFirst(l.text, at - head, full);
    return [{ indent: 0, runs: [
      { text: '{cairn}', c: 'root.4' },
      { text: l.boss, c: 'blood.lt', pad: CAIRN_GAP - TEXT.gap },
      { text: first, c: 'violet.lt', pad: 4 },
    ] }, ...(rest ? more(rest, 'violet.lt') : [])];
  }
  if (!l.from) {
    // The world's own lines carry the cairn and no colon, in grey, so that none is read as a player's line gone wrong.
    const head = measure('{cairn}') + CAIRN_GAP;
    const [first, rest] = splitFirst(l.text, at - head, full);
    return [{ indent: 0, runs: [{ text: '{cairn}', c: 'root.4' }, { text: first, c: 'root.4', pad: CAIRN_GAP - TEXT.gap }] }, ...(rest ? more(rest, 'root.4') : [])];
  }
  const head = measure(l.from) + 1 + measure(':') + AFTER_COLON;
  const [first, rest] = splitFirst(l.text, at - head, full);
  const rows: Row[] = [{ indent: 0, runs: [{ text: l.from, c: SEATS[(l.seat ?? 8) - 1] }, { text: ':', c: 'root.4' }, { text: first, c: 'salt', pad: AFTER_COLON - TEXT.gap }] }];
  if (rest) rows.push(...more(rest, 'salt'));
  return rows;
}

/** A line's rows cut to `n`, the last ending in `…`. */
function capRows(rows: Row[], n: number, at: number): Row[] {
  if (rows.length <= n) return rows;
  const out = rows.slice(0, n), last = out[n - 1], run = last.runs[last.runs.length - 1];
  const used = measure(last.runs.slice(0, -1).map((r) => r.text).join('')) + last.indent;
  out[n - 1] = { ...last, runs: [...last.runs.slice(0, -1), { ...run, text: cut(`${run.text}…`, Math.max(8, at - used - 4)) }] };
  return out;
}

/** How many rows the lines take, wrapped at `at`: how far the open chat can be wheeled back. */
export function chatDepth(lines: ChatLine[], at: number): number { return lines.reduce((n, l) => n + chatRows(l, at).length, 0); }

function paintRuns(s: Surface, runs: Run[], x: number, y: number): number {
  let cx = x;
  runs.forEach((r, i) => {
    cx += r.pad ?? 0;
    cx += s.text(r.text, cx, y, r.c, true) + (i < runs.length - 1 ? TEXT.gap : 0);
  });
  return cx - x;
}

/**
 * Chat (5.23): lines 10 tall, newest lowest, all on one strip of the chat wash at three quarters, as wide as the widest
 * row shown and 3 (open, the column: the wrap plus 3), the same under every line; the text starts 1 in, and a wrapped line's text 8 further. The wash is
 * strong enough that the server's lines read on a noon sky. The entry is not part of this: it stands at the bottom of the screen (6, Chat, open).
 */
export function chat(o: ChatOpts): Node {
  const at = o.wrap ?? CHAT_WRAP;
  const most = Math.min(o.most ?? 99, o.open ? 12 : 8);
  const rows: Row[] = [];
  const shown: { l: ChatLine; n: number }[] = [];
  let track: { from: number; of: number } | null = null;
  if (o.open) {
    // Open, the whole history is there to wheel back through, row by row.
    const all: { l: ChatLine; r: Row[] }[] = o.lines.map((l) => ({ l, r: chatRows(l, at) }));
    const flat = all.flatMap(({ l, r }) => r.map((row, i) => ({ l, row, i })));
    const back = Math.max(0, Math.min(o.back ?? 0, flat.length - most));
    const win = flat.slice(Math.max(0, flat.length - most - back), flat.length - back);
    // The top row always begins with its speaker: a line's tail at the top ("under the north ridge past…") read as a
    // line with no one saying it. Its rows above the speaker's are left out and the window is a row or two short.
    while (win.length && win[0].i > 0 && win.some((w) => w.i === 0)) win.shift();
    for (const w of win) { rows.push(w.row); if (shown.length && shown[shown.length - 1].l === w.l) shown[shown.length - 1].n++; else shown.push({ l: w.l, n: 1 }); }
    if (flat.length > most) track = { from: flat.length - most - back, of: flat.length };
  } else {
    // Whole lines only: a wrapped line's indented rows never show without the row that names its speaker; and a line
    // shows 3 rows at most, so that one long line does not push every other out; 2 when the crew list stands above
    // and leaves fewer than eight rows, where one line of 3 left room for two lines in all.
    const cap = most < 8 ? CHAT_LINE_ROWS - 1 : CHAT_LINE_ROWS;
    for (let i = o.lines.length - 1; i >= 0; i--) {
      const r = capRows(chatRows(o.lines[i], at), cap, at);
      if (rows.length + r.length > most) break;
      rows.unshift(...r);
      shown.unshift({ l: o.lines[i], n: r.length });
    }
  }
  const h = rows.length * 10;
  // Closed, the wash is as wide as the widest row shown and 3, the same under every line so that chat reads as one
  // plate; the column's whole width under "Wren joined" was a bar 180 long behind 50 of words. Open, it is the column,
  // as the entry under it is.
  const washW = o.open ? at + 3 : Math.min(at + 3, Math.max(0, ...rows.map(rowWidth)) + 3);
  // A node to each line shown, oldest first, for the readout: `chat.<n>` and the line as a reader would say it.
  let row = 0;
  const kids: Node[] = shown.map(({ l, n }, k) => {
    const node: Node = { id: `chat.${k}`, x: 0, y: row * 10, w: at + 3, h: n * 10, read: { text: l.from ? `${l.from}: ${l.text}` : l.boss ? `${l.boss} ${l.text}` : l.text } };
    row += n;
    return node;
  });
  return {
    x: o.x, y: o.bottom - h, w: at + 3, h, kids,
    paint: (s) => {
      // One strip the column's width under every line, so that chat reads as one plate and not as highlighted text.
      if (h) { if (o.solid) s.fill(0, 0, washW, h, 'root.1'); else s.wash(0, 0, washW, h, 'root.0', 3); }
      rows.forEach((r, i) => { paintRuns(s, r.runs, r.indent + 1, i * 10); });
      // where the history runs past the rows shown: a track one unit wide down the wash's right edge, its thumb the rows
      if (track) {
        s.fill(at + 2, 0, 1, h, 'root.2');
        const ty = Math.round((track.from / track.of) * h), th = Math.max(3, Math.round((rows.length / track.of) * h));
        s.fill(at + 2, Math.min(h - th, ty), 1, th, 'root.4');
      }
    },
  };
}

/** The chat entry (5.23), w by 14: a frame of root.3, a floor of root.0, the text's cell at 4, 2, the caret after it. */
export function paintEntry(s: Surface, w: number, text: string, caret = true): void {
  s.fill(0, 0, w, 14, 'root.3');
  s.fill(1, 1, w - 2, 12, 'root.0');
  const tw = s.text(cut(text, w - 10), 4, 2, 'salt', true);
  if (caret) s.fill(4 + tw + (tw ? 1 : 0), 2, 1, 10, 'salt');
}

// ---- roster and crew (5.24)

export interface Member {
  seat: number;
  name: string;
  life: number;
  place: string;
  level: number;
  /** Strides away; left out for oneself and for a friend in another place. */
  metres?: number;
  /** Which way they stand from here when `metres` is given: 0 east, then a step of 45 degrees clockwise on the map
   *  (1 south-east, 2 south ... 7 north-east). Drawn as an arrow before the metres. */
  way?: number;
  /** Bars of connection, 0 to 3. */
  bars: number;
  /** The one who plays: "here" in the distance column. */
  self?: boolean;
  /** Holds a seat and is not on: listed last, the name grey, "away" in the distance column. */
  away?: boolean;
  /** The worst bad state on them, a state key ("burn", "spore", ...): one mark after the name on the HUD's crew. */
  worst?: string;
}

/**
 * The marks of a friend's worst bad state, 7 by 7 after their name on the HUD's crew: a ring of blood round a floor of
 * root.0 and, inside, the flame of burning, the spores, or for the rest a bar and a dot. A burning friend at half life
 * looked the same as a friend at half life who was not.
 */
const STATE_MARKS: Record<string, string[]> = {
  burn: ['..O..', '.OO..', '.OoO.', 'OoyoO', '.OyO.'],
  spore: ['g..G.', '..g..', 'G...g', '.g.G.', '...g.'],
  other: ['..L..', '..L..', '..L..', '.....', '..L..'],
};
const STATE_MARK_TONES: Record<string, Colour> = { O: 'ember', o: 'ember.lt', y: 'ember.hi', g: 'growth', G: 'growth.lt', L: 'blood.lt' };
/** Bad states worst first: the one mark a crew row shows. */
export const STATE_WORST = ['burn', 'spore', 'overdrive', 'draw', 'loose'];
/** The width a state mark takes after a name: 2 clear, then the mark. */
const STATE_MARK_W = 9;

function stateMark(s: Surface, key: string, x: number, y: number): void {
  s.fill(x, y, 7, 7, 'blood');
  s.fill(x + 1, y + 1, 5, 5, 'root.0');
  (STATE_MARKS[key] ?? STATE_MARKS.other).forEach((row, j) => { for (let i = 0; i < 5; i++) if (row[i] !== '.') s.fill(x + 1 + i, y + 1 + j, 1, 1, STATE_MARK_TONES[row[i]]); });
}

/** A skull of bone 7 by 7, lit from the top left: the face of a friend who has fallen, until they rise. */
const SKULL = ['.WLLLL.', 'WLLLLLS', 'LKKLKKS', 'LKKLKKS', 'SLLKLLS', '.SLSLS.', '.S.S.S.'];
const SKULL_TONES: Record<string, Colour> = { W: 'salt', L: 'clay.lt', S: 'clay.sh', K: 'root.0' };

/**
 * The head of a player (art/heads.ts), 10 by 10 with its frame. One who has fallen keeps the frame of their seat, and
 * their face gives way to the skull, so that a fall is told by a shape and not by an empty strip alone.
 */
export function head(s: Surface, seat: number, x: number, y: number, fallen = false): void {
  s.map(HEADS[seat - 1], x, y);
  if (!fallen) return;
  // on blood.dk, not root.1: bone on the dark read at 1x as one more pale face beside the living
  s.fill(x + 1, y + 1, 8, 8, 'blood.dk');
  SKULL.forEach((row, j) => { for (let i = 0; i < 7; i++) if (row[i] !== '.') s.fill(x + 1 + i, y + 1 + j, 1, 1, SKULL_TONES[row[i]]); });
}

/**
 * The pitch of the roster's two-line rows, and where the first stands: under the header, its rule and the columns'
 * names. 15, as the crew's rows: the name's cell 10, one clear, the strip 4, its ring's foot on the next row's first
 * line, which no letter of a handle inks. At 16 eight rows took the plate's foot to 188, onto the HUD's defence row.
 */
const ROSTER_ROW = 15, ROSTER_TOP = 28;
/** A row of one line, the life in a gauge column beside the name: the head 10, one clear unit above and under it. */
const ROSTER_ROW_FLAT = 12;
/** The roster's life gauge in its own column: three segments, as the crew's on the HUD. */
const ROSTER_GAUGE_W = 25;

/**
 * The roster (5.24), held open with Tab: a plain dark plate 315 wide, a header, the columns' names in grey,
 * then a row for every seat, the away last.
 */
/** The roster's words, from the game's text or the mock's sample: the columns' names and the distance column's words. */
export interface RosterWords { where: string; level: string; far: string; away: string; here: string; lost: string; elsewhere: string; of(n: number, seats: number): string; metres(n: number): string }

/** The roster's name column: sixteen of the widest letter of the text face. */
const ROSTER_NAME_W = 127;

/** Whether every handle leaves room for the rows of one line (below). */
function rosterFlat(members: { name: string }[]): boolean {
  return Math.max(0, ...members.map((m) => measure(cut(m.name, ROSTER_NAME_W)))) <= ROSTER_NAME_W - ROSTER_GAUGE_W - 5;
}

/** Where the roster's row `i` stands on its plate and how tall the rows are, for the rects the game reads them by. */
export function rosterRow(members: { name: string }[], i: number): { y: number; h: number } {
  const h = rosterFlat(members) ? ROSTER_ROW_FLAT : ROSTER_ROW;
  return { y: ROSTER_TOP + i * h, h };
}

export function roster(o: { cx: number; y: number; server: string; members: Member[]; seats?: number; words: RosterWords }): Node {
  const W = o.words;
  // Columns 5 apart: name 127, sixteen of the widest letter, so that the one screen for reading whole handles cuts
  // none, then 8 to the place, as 5 is hardly more than the face's word space and "WWWW Living Ground" read as one
  // run; place 64 ("Living Ground"); level to 233; distance to 294 (wide enough for "other place"); then the
  // connection's cell of 9 by 7. The plate is 315 wide and fits the narrow stage of 320.
  const NAME = 18, NAME_GAP = 8, LEVEL_R = NAME + ROSTER_NAME_W + NAME_GAP + 64 + 5 + 11, DIST_R = LEVEL_R + 5 + 56, PING_X = DIST_R + 6;
  const members = [...o.members.filter((m) => !m.away), ...o.members.filter((m) => m.away)];
  const here = members.filter((m) => !m.away).length;
  // Where the longest handle leaves room, each row is one line: the name's column as wide as the longest name, then
  // the life as a gauge of three segments in a column of its own, then the place with all the width that is left.
  // The strip under each name made rows 16 tall for one line of data, with 70 units bare between the names and the
  // place cut short. Only a handle longer than the free room keeps the strip under the name and the 127 column.
  const flat = rosterFlat(members);
  const longest = Math.max(0, ...members.map((m) => measure(cut(m.name, ROSTER_NAME_W))));
  const nameW = flat ? longest : ROSTER_NAME_W;
  const GAUGE = NAME + nameW + 5, PLACE = flat ? GAUGE + ROSTER_GAUGE_W + 5 : NAME + ROSTER_NAME_W + NAME_GAP;
  const placeW = LEVEL_R - 11 - 5 - PLACE;
  const row = flat ? ROSTER_ROW_FLAT : ROSTER_ROW;
  // a unit clear under the last row's ring, which stands on the row's last line in the rows of two lines
  const w = PING_X + 9 + 6, h = ROSTER_TOP + members.length * row + (flat ? 2 : 3);
  return {
    x: o.cx - Math.floor(w / 2), y: o.y, w, h,
    paint: (s) => {
      s.nine(PLATE, 0, 0, w, h);
      const of = W.of(here, o.seats ?? 8);
      const ofX = rightX(of, w - 7);
      s.text(cut(o.server, ofX - 12), 6, 3, 'salt', true);
      s.text(of, ofX, 3, 'root.4', true);
      s.fill(1, 15, w - 3, 1, 'root.3');
      // The columns' names, so that a green 14 is read as a level and a word in the last column as how far: words in
      // the text face in sentence case. The small face has capitals only, and "WHERE  LVL  FAR" was the spaced
      // capitals of a web table's header.
      s.text(W.where, PLACE, 17, 'root.4', true);
      s.text(W.level, rightInkX(W.level, LEVEL_R), 17, 'root.4', true);
      s.text(W.far, rightX(W.far, DIST_R), 17, 'root.4', true);
      members.forEach((m, i) => {
        const y = ROSTER_TOP + i * row;
        const grey = m.away;
        head(s, m.seat, 5, y, m.life <= 0);
        s.text(cut(m.name, ROSTER_NAME_W), NAME, y, grey ? 'root.4' : 'salt', true);
        // the gauge's 4 rows centred on the capitals' height, rows 1 to 8 of the line
        // The gauge's own outline is root.0, the plate's tone: on the plate it read as three red dashes, so a ring of
        // root.3 stands round it, as the entry's frame stands round its floor.
        if (!grey) {
          const [gx, gy, gw] = flat ? [GAUGE, y + 3, ROSTER_GAUGE_W] : [NAME, y + 11, LIFE_W];
          s.fill(gx - 1, gy - 1, gw + 2, 6, 'root.3');
          // three segments however wide, as the crew's and the tags': five here for the same life read as more of it
          paintLife(s, gx, gy, gw, m.life, 3);
        }
        // The column is bare names, as "Yavas" is: "a Sealed Store" and "The Living Ground" are written without their
        // article. An empty place (a friend in one's own realm) leaves the cell empty.
        s.text(cut(m.place.replace(/^(a|an|the) /i, ''), placeW), PLACE, y, 'root.4', true);
        // a digit's cell is 5 wide whatever its ink: aligned by the cell, a "1" ended a unit short of "Level"
        const lv = String(m.level);
        s.text(lv, rightInkX(lv, LEVEL_R), y, grey ? 'root.4' : 'growth.lt', true);
        // Every distance cell says something in words: a dash and a "?" were left unexplained.
        let far: string, c: Colour = 'root.4';
        if (m.away) far = W.away;
        else if (m.self) far = W.here;
        // With the link gone the last distance is stale, so it is not written beside the cross.
        else if (m.bars <= 0) far = W.lost;
        else if (m.metres !== undefined) { far = W.metres(m.metres); c = 'salt'; }
        else far = W.elsewhere;
        s.text(far, rightX(far, DIST_R), y, c, true);
        // Which way stands with how far, as an arrow on the map's north before the metres: the wind written under
        // Where beside one's own realm's name mixed two kinds of fact in one column.
        if (c === 'salt' && m.way !== undefined) paintWay(s, rightX(far, DIST_R) - 10, y + 1, m.way);
        if (!grey) paintBars(s, PING_X, y + 1, m.bars);
      });
    },
  };
}

// An arrow 7 by 7 pointing east and one pointing south-east; the other six are these turned by quarters.
const WAY_E = ['...X...', '....X..', '.....X.', 'XXXXXXX', '.....X.', '....X..', '...X...'];
const WAY_SE = ['X......', '.X.....', '..X...X', '...X..X', '....X.X', '.....XX', '..XXXXX'];

/** The way to a friend, `way` eighths of a turn clockwise from east, in salt with its shadow. */
function paintWay(s: Surface, x: number, y: number, way: number): void {
  const w = ((way % 8) + 8) % 8, rows = w % 2 ? WAY_SE : WAY_E, turns = Math.floor(w / 2);
  for (let r = 0; r < 7; r++) for (let c = 0; c < 7; c++) {
    if (rows[r][c] !== 'X') continue;
    // a quarter turn clockwise on a screen whose y runs down takes (c, r) to (6 - r, c)
    let px = c, py = r;
    for (let t = 0; t < turns; t++) [px, py] = [6 - py, px];
    s.fill(x + px + 1, y + py + 1, 1, 1, 'root.0');
  }
  for (let r = 0; r < 7; r++) for (let c = 0; c < 7; c++) {
    if (rows[r][c] !== 'X') continue;
    let px = c, py = r;
    for (let t = 0; t < turns; t++) [px, py] = [6 - py, px];
    s.fill(x + px, y + py, 1, 1, 'salt');
  }
}

/**
 * The connection in a cell of 9 by 7: three bars 2 wide, 1 apart, 3, 5 and 7 tall. One bar is lit in blood; none is a
 * cross in blood, so that a lost connection is told by its mark and not only by grey bars.
 */
function paintBars(s: Surface, x: number, y: number, bars: number): void {
  if (bars <= 0) { s.text('{cross}', x + 2, y + 1, 'blood.lt', true); return; }
  for (let b = 0; b < 3; b++) {
    const bh = 3 + b * 2;
    s.fill(x + 1 + b * 3, y + 7 - bh, 2, bh, b < bars ? (bars === 1 ? 'blood.lt' : 'salt') : 'root.3');
  }
}

/** The pitch of the crew's rows: the name's cell 10, one clear unit under its descenders' shadow, the life strip 4. */
export const CREW_ROW = 15;

/** The name on the HUD's crew is cut here, with "…". */
const CREW_NAME_W = 48;

/** The life strip under a name on the HUD's crew: three segments. */
const CREW_LIFE_W = 25;

/** The width of the crew on the HUD: the outlined head 12, 2 clear, the name. */
export const CREW_W = 14 + CREW_NAME_W + 6;

/**
 * The crew at the top left of the HUD (5.24): one row 15 tall to each friend who holds a seat, with no plate: the head
 * 10 by 10 inside an outline of root.0 that follows its cut corners, the name 2 right of it in salt with its shadow,
 * cut at 48, and their life a strip 25 by 4 under the name. Their worst bad state is one mark 7 by 7, 3 after the name
 * (cut 9 shorter to make room), ringed in blood; none with none, and none on one who has fallen. One who is away is listed last, the name in root.4 and no
 * strip. Folded to heads with no names, eight friends could be told apart only by a ring of colour 2 wide.
 */
export function crew(o: { x: number; y: number; members: Member[] }): Node {
  const rows = [...o.members.filter((m) => !m.away), ...o.members.filter((m) => m.away)];
  return {
    x: o.x, y: o.y, w: CREW_W, h: rows.length * CREW_ROW - 1,
    paint: (s) => rows.forEach((m, i) => {
      const y = i * CREW_ROW;
      s.fill(1, y, 10, 12, 'root.0');
      s.fill(0, y + 1, 12, 10, 'root.0');
      head(s, m.seat, 1, y + 1, m.life <= 0);
      // the name gives the mark its room, so that the row keeps the crew's width
      const mark = !m.away && m.life > 0 && m.worst ? m.worst : null, name = cut(m.name, CREW_NAME_W - (mark ? STATE_MARK_W : 0));
      // the name on a strip of the chat wash, as a name tag's: bare on a noon sky its salt lost its shadow and
      // "WWWWWW…" read as broken strokes
      s.wash(13, y, measure(name) + 3, 10, 'root.0', 3);
      s.text(name, 14, y, m.away ? 'root.4' : 'salt', true);
      if (mark) stateMark(s, mark, 14 + measure(name) + 3, y + 1);
      if (!m.away) paintLife(s, 14, y + 11, CREW_LIFE_W, m.life);
    }),
  };
}
