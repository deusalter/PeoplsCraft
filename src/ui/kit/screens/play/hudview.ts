// The HUD of section 6 as a pure screen of a view, laid out on the stage: each part keeps its distance from the stage's
// edge, its top or bottom, or its centre line, as the wireframe's third it stands in says. The HUD takes no pointer.
// The mock (play/hud.ts) fills the view from the sample crew; the game from its mirrors (src/ui/play/hud.ts).
import { TEXT } from '../../font/face';
import { measure, rightX } from '../../font/measure';
import type { Node, Ui } from '../../node';
import type { Colour } from '../../palette';
import { CARRIED_MARKS } from '../../art/hud';
import { type HitLook, crosshair, hotbar, pips, strip } from '../../parts/hud';
import { type BossOpts, STATUS_H, TOAST_GAP, TOAST_W, banner, bannerWidth, bossBar, statusFrame, toast, toastHeight } from '../../parts/notices';
import { CHAT_WRAP, CREW_ROW, type ChatLine, type CompassMark, type Member, type ReadoutOpts, chat, compass, crew, readout } from '../../parts/plates';

/** The first boss bar: 4 under the compass's plate, which ends at y 13. */
const BOSS_Y = 18;
/** Each further bar or event strip stands 22 under the one above it, so 2 clear stand over the next name's letters. */
const BOSS_PITCH = 22;
/** The readout of what is looked at: 6 under the compass's plate, or 4 under the last boss strip while one is up. */
const READOUT_Y = 20;
/** From one status frame to the next: the frame of 18 and 4 clear. */
const STATUS_PITCH = 22;
/** The most status frames; with more, the last says how many are not shown. */
const STATUS_MOST = 5;
/** The height of the Guide's present step on the HUD: one line on a strip of the chat wash. */
export const TRACKER_H = 12;

export interface StateFrame { icon: string; good: boolean; seconds: number | null; stacks?: number }
export interface ToastView { frame: Colour; icon?: string; title: string; line?: string; slide?: number }

export interface HudView {
  hidden: boolean;
  /** The screen at a fall stands over the HUD: no crosshair under its lines (DIRECTION, the screen at a fall). */
  fallen?: boolean;
  compass: { heading: number; marks: CompassMark[]; night: { n: number; of: number } | null; place?: string; winds?: string[] };
  /** The column under the compass: a great feeder, an older animal, the world event, held great stones. */
  bars: Omit<BossOpts, 'x' | 'y'>[];
  look: Omit<ReadoutOpts, 'cx' | 'y'> | null;
  /** A line in the readout's place when nothing is looked at: "Click to take control". */
  prompt: string | null;
  /** The site's line, or an older animal's first: under the readout for a while. */
  sight: string | null;
  crew: Member[] | null;
  states: StateFrame[];
  tracker: { step: string; have: string } | null;
  toast: ToastView | null;
  banner: { frame: Colour; title: string; line?: string; colour?: Colour } | null;
  feed: { text: string; c: Colour }[];
  saved: string | null;
  chat: ChatLine[] | null;
  /** The chat entry is open along the bottom: the crew list and the prompt make way. */
  entry: boolean;
  hit: HitLook;
  held: { text: string; c: Colour } | null;
  defence: string; lees: string;
  life: { now: number; max: number; mending?: boolean; shake?: boolean };
  hunger: { now: number; max: number };
  arm: { now: number; max: number };
  /** The level over the practice strip; null while the strip is empty. */
  level: string | null;
  practice: number;
  hotbar: { cells: ({ icon: string; n: number } | null)[]; chosen: number; cooling: (number | undefined)[]; keys?: (string | null)[] };
  /** Washes over the whole stage, in quarters: a blow taken (blood), standing in a gate (violet or ember). */
  wash: { blow: 0 | 1 | 2; gate: 0 | 1 | 2 | 3; gold: boolean };
  /** Marks in the world, already placed on the screen: name tags, pings, floating numbers. */
  marks: Node[];
}

function rightLine(right: number, y: number, text: string, c: Colour, face = TEXT): Node {
  return { x: rightX(text, right, face), y, w: measure(text, face) + 1, h: face.height + 1, read: { text }, paint: (s) => { s.text(text, 0, 0, c, true, face); } };
}

/**
 * A line on a strip of the chat wash 10 tall reaching 2 past its words on each side (the shadow counted), at `x`: the
 * held thing's name and each pickup. In its grade's colour bare on the world, a green name vanished into noon grass
 * and only its shadow read, as a smudge.
 */
export function washedLine(x: number, y: number, text: string, c: Colour, id?: string): Node {
  const w = measure(text) + 1 + 4;
  return { id, x, y, w, h: 10, read: { text }, paint: (s) => { s.wash(0, 0, w, 10, 'root.0', 3); s.text(text, 2, 0, c, true); } };
}

/**
 * The Guide's present step (H8), folded to one line right-aligned at `right`: the step mark, the step in salt and the
 * count in `root.4`, on one strip of the chat wash a unit wider than the text all round, with no frame, as chat has.
 */
export function tracker(right: number, y: number, step: string, have: string): Node {
  const t = `{step} ${step}`, c = have ? `  ${have}` : '';
  const w = measure(t) + measure(c) + 1;
  return {
    id: 'tracker', x: right - w - 1, y, w: w + 2, h: TRACKER_H, read: { text: have ? `${step} ${have}` : step },
    paint: (s) => {
      s.wash(0, 0, w + 2, TRACKER_H, 'root.0', 3);
      const x = 1 + s.text(t, 1, 1, 'salt', true);
      if (c) s.text(c, x, 1, 'root.4', true);
    },
  };
}

/**
 * Where chat wraps on a stage: the setting's width less 3 (237 at Middle), and always clear of the prompt centred
 * under the crosshair.
 */
export function chatWrap(stageW: number, width = CHAT_WRAP + 3): number { return Math.min(width - 3, Math.floor(stageW / 2) - 64); }

/**
 * The bottom of the newest chat line. When chat with its wash ends 4 left of the hotbar's column, it comes down to 48
 * above the stage's bottom, level with the top of the hotbar's measures; when it reaches over that column it stands
 * 68 above, clear of the name of the thing in hand.
 */
export function chatBottom(stageW: number, stageH: number, width?: number): number {
  // 4 clear of the hotbar's column: at 1 the chat's wash seemed to run into the pips and the hotbar.
  const clear = 4 + chatWrap(stageW, width) + 3 <= Math.floor(stageW / 2) - 91 - 4;
  return stageH - (clear ? 48 : 68);
}

export function hudParts(ui: Ui, v: HudView): Node[] {
  const st = ui.layout.stage;
  const W = st.w, H = st.h, cx = Math.floor(W / 2);
  const narrow = W < 400;
  const L = (x: number) => st.x + x;
  const R = (fromRight: number) => st.x + W - fromRight;
  const out: Node[] = [];
  if (v.wash.gate) out.push({ x: 0, y: 0, w: ui.w, h: ui.h, paint: (s) => s.wash(0, 0, ui.w, ui.h, v.wash.gold ? 'ember' : 'violet.dk', v.wash.gate as 1 | 2 | 3) });
  if (v.wash.blow) {
    // a blow taken: the stage's edge washed in blood for a moment, six units in, never a glow
    const e = 6, q = v.wash.blow as 1 | 2;
    out.push({ x: 0, y: 0, w: ui.w, h: ui.h, paint: (s) => { s.wash(0, 0, ui.w, e, 'blood', q); s.wash(0, ui.h - e, ui.w, e, 'blood', q); s.wash(0, e, e, ui.h - 2 * e, 'blood', q); s.wash(ui.w - e, e, e, ui.h - 2 * e, 'blood', q); } });
  }
  out.push(...v.marks);
  if (v.hidden) return out;

  out.push(compass({ x: L(cx - 91), y: 2, heading: v.compass.heading, marks: v.compass.marks, night: v.compass.night ?? undefined, place: v.compass.place, winds: v.compass.winds }));
  // What stands in the centre column under the compass's line, which the toast must keep 4 clear of.
  let centre: { x: number; y: number; w: number; h: number } | null = null;
  let lookY = READOUT_Y + (v.compass.place ? 9 : 0);
  if (v.bars.length) {
    const y0 = BOSS_Y + (v.compass.place ? 9 : 0);
    v.bars.slice(0, 4).forEach((b, i) => out.push({ ...bossBar({ ...b, x: L(cx - 91), y: y0 + i * BOSS_PITCH }), id: `boss.${i}`, read: { text: b.name } }));
    centre = { x: L(cx - 91), y: y0, w: 182, h: (Math.min(4, v.bars.length) - 1) * BOSS_PITCH + 18 };
    lookY = centre.y + centre.h + 4;
  }
  if (v.look) {
    const r = { ...readout({ ...v.look, cx: L(cx), y: lookY }), id: 'look' };
    out.push(r);
    centre = centre ? { x: centre.x, y: centre.y, w: centre.w, h: r.y + r.h - centre.y } : r;
  } else if (v.prompt && !v.entry) {
    const t = v.prompt, w = measure(t) + 5;
    out.push({ ...washedLine(L(cx) - Math.floor(w / 2), lookY, t, 'salt'), id: 'prompt' });
  }
  if (v.sight) {
    const y = (centre ? centre.y + centre.h : lookY + 10) + 4, w = measure(v.sight) + 5;
    const line = { ...washedLine(L(cx) - Math.floor(w / 2), y, v.sight, 'salt'), id: 'sight' };
    out.push(line);
    // the line is part of the centre column a toast keeps clear of: the column grows to take it in
    const c0 = centre ?? line, x0 = Math.min(c0.x, line.x), y0 = Math.min(c0.y, line.y);
    centre = { x: x0, y: y0, w: Math.max(c0.x + c0.w, line.x + line.w) - x0, h: Math.max(c0.y + c0.h, line.y + line.h) - y0 };
  }

  const lowY = narrow ? 26 : 4;
  const showCrew = !!v.crew?.length && !v.entry;
  if (showCrew) out.push({ ...crew({ x: L(4), y: lowY, members: v.crew! }), id: 'crew' });

  // The status frames keep the top right corner and the Guide's step stands 2 under their times, whether or not a
  // toast shows; toasts come in under the step at the stage's right edge.
  const tx = R(TOAST_W);
  const statusY = lowY;
  const shownStates = v.states.length > STATUS_MOST ? v.states.slice(0, STATUS_MOST - 1) : v.states;
  const frames = shownStates.map((s): Parameters<typeof statusFrame>[0] => ({ ...s, x: 0, y: statusY }));
  if (v.states.length > STATUS_MOST) frames.push({ x: 0, y: statusY, icon: '', good: true, seconds: null, more: v.states.length - STATUS_MOST + 1 });
  const n = frames.length;
  frames.forEach((f, i) => out.push(statusFrame({ ...f, x: R(4 + 18 + (n - 1 - i) * STATUS_PITCH) })));
  const stepY = n ? statusY + STATUS_H + 2 : statusY;
  let ty = stepY + (v.tracker ? TRACKER_H + 4 : 0);
  const step = v.tracker ? tracker(R(4), stepY, v.tracker.step, v.tracker.have) : null;
  if (step) out.push(step);
  if (centre && centre.x + centre.w + 4 > tx) ty = Math.max(ty, centre.y + centre.h + 4);
  // A toast whose column reaches the crosshair stops 4 above it; one that does not fit waits.
  const floor = Math.min((narrow ? 150 : H - 54) - 2, tx <= L(cx + 8) ? Math.floor(H / 2) - 4 - 4 : Infinity);
  // A toast waits while a banner shows: the banner's width reaches the toast's column on a stage under 480.
  if (v.toast && !v.banner && ty + toastHeight(v.toast) <= floor) {
    out.push({ ...toast({ x: tx, y: ty, ...v.toast }), id: 'toast', read: { text: v.toast.line ? `${v.toast.title} ${v.toast.line}` : v.toast.title } });
    ty += toastHeight(v.toast) + TOAST_GAP;
  }
  if (v.banner) {
    const w = bannerWidth(v.banner), bx = L(cx - Math.floor(w / 2));
    // centred on the stage at y 56 (5.28); when the bars and the readout under the compass reach lower, or the Guide's
    // step on a narrow stage stands in its row, it comes in 4 under them, so it never covers what they say
    let by = st.y + 56;
    if (centre && centre.y + centre.h + 4 > by && bx < centre.x + centre.w && bx + w > centre.x) by = centre.y + centre.h + 4;
    if (step && bx + w > step.x && step.y < by + 24 && step.y + step.h + 4 > by) by = step.y + step.h + 4;
    out.push({ ...banner({ ...v.banner, x: bx, y: by }), id: 'banner', read: { text: v.banner.title } });
  }

  const feed = v.feed.slice(narrow ? -3 : -4);
  const y0 = (narrow ? 150 : H - 54) - Math.max(0, feed.length - (narrow ? 3 : 4)) * 10;
  feed.forEach((l, i) => out.push(washedLine(R(4) - measure(l.text) - 5, y0 + i * 10, l.text, l.c, `feed.${i}`)));
  if (v.saved) out.push({ ...rightLine(R(4), H - 12, v.saved, 'salt', TEXT), id: 'saved' });

  if (v.chat?.length) {
    const top = showCrew ? lowY + v.crew!.length * CREW_ROW + 1 : 4;
    out.push({ ...chat({ x: L(4), bottom: chatBottom(W, H), lines: v.chat, wrap: chatWrap(W), most: Math.floor((chatBottom(W, H) - top) / 10) }), id: 'chat' });
  }

  if (!v.fallen) out.push(crosshair({ x: L(cx - 4), y: Math.floor(H / 2) - 4, hit: v.hit }));
  if (v.held) out.push(washedLine(L(cx - Math.floor(measure(v.held.text) / 2)) - 2, H - 66, v.held.text, v.held.c, 'held'));
  // Each figure stands 2 right of its mark, its digits centred on the mark's 9 rows.
  const leesX = 9 + 2 + measure(v.defence) + 8;
  out.push({
    id: 'carried', x: L(cx - 91), y: H - 53, w: leesX + 11 + measure(v.lees) + 1, h: 10, read: { text: `${v.defence} ${v.lees}` },
    paint: (s) => {
      s.map(CARRIED_MARKS.defence, 0, 0);
      s.text(v.defence, 11, 0, 'salt', true);
      s.map(CARRIED_MARKS.lees, leesX, 0);
      s.text(v.lees, leesX + 11, 0, 'salt', true);
    },
  });
  out.push(pips({ x: L(cx + 10), y: H - 53, kind: 'arm', now: v.arm.now, max: v.arm.max, fromRight: true }));
  out.push(pips({ x: L(cx - 91), y: H - 42, kind: 'life', now: v.life.now, max: v.life.max, mending: !!v.life.mending, shake: !!v.life.shake }));
  // The level stands over the practice strip, its figures ending level with the pips' feet and each ringed in root.0.
  // While the strip is empty no level is written: a lone 1 beside an empty strip read as a stray figure.
  if (v.level !== null && v.practice > 0) {
    const level = v.level, lw = measure(level);
    out.push({
      id: 'level', x: L(cx - Math.floor(lw / 2)) - 1, y: H - 42, w: lw + 2, h: 10, read: { text: level },
      paint: (s) => {
        for (const [dx, dy] of [[0, 1], [2, 1], [1, 0], [1, 2]]) s.text(level, dx, dy, 'root.0');
        s.text(level, 1, 1, 'growth.lt');
      },
    });
  }
  out.push(pips({ x: L(cx + 10), y: H - 42, kind: 'hunger', now: v.hunger.now, max: v.hunger.max, fromRight: true }));
  out.push(strip({ x: L(cx - 91), y: H - 31, w: 182, f: v.practice, tones: ['growth.lt', 'growth', 'growth.dk'], segments: 18, thin: true }));
  out.push({ ...hotbar({ x: L(cx - 91), y: H - 24, chosen: v.hotbar.chosen, cells: v.hotbar.cells, cooling: v.hotbar.cooling, keys: v.hotbar.keys }), id: 'hotbar' });
  return out;
}

/** The HUD as a screen: the world clear, nothing dimmed, nothing taking the pointer. */
export function hudScreen(v: HudView, ui: Ui, over: Node[] = []): Node {
  return { id: 'hud', x: 0, y: 0, w: ui.w, h: ui.h, takes: false, kids: [...hudParts(ui, v), ...over] };
}
