import { ROAD_MARK } from '../art/marks';
import { FRAMED_PLATE, HARM_PLATE, PLATE } from '../art/slab';
import { SMALL } from '../font/face';
import { centreX, clock, measure } from '../font/measure';
import { box, cut, wrap } from '../font/wrap';
import type { Node } from '../node';
import { type Colour, GRADES } from '../palette';
import { paintStrip } from './hud';
import { paintSlot } from './slot';

const REST = { hover: false, down: false, focus: false, t: 0 };

/** The light tone of a frame, which a toast's first line and a banner's take. */
export function frameText(frame: Colour): Colour {
  switch (frame) {
    case 'growth': return 'growth.lt';
    case 'blood': return 'blood.lt';
    case 'arm': return 'arm.lt';
    case 'root.4': return 'salt';
    default: return frame;
  }
}

export const TOAST_W = 160;
export const TOAST_H = 32;
/** The gap between two toasts in the column. */
export const TOAST_GAP = 2;
/** The most toasts shown at once; the rest wait their turn. */
export const TOAST_MOST = 1;
const TOAST_TEXT = TOAST_W - 30 - 6;

export interface ToastOpts {
  x: number; y: number;
  /** What kind it is: `growth` a step of the Guide, a grade's frame a thing found, `blood` a warning, `root.4` else. */
  frame: Colour;
  icon?: string;
  title: string;
  line?: string;
  /** Units still to slide in from the right; the toast is cut by the stage's edge, not faded. */
  slide?: number;
}

/** The title's tone on the clay face, for each kind of toast: the light-face tone of what its frame meant on dark. */
export function toastTitle(frame: Colour): Colour {
  switch (frame) {
    case 'growth': case 'growth.lt': return 'growth.dk';
    case 'blood': case 'blood.lt': return 'blood.dk';
    case 'arm': case 'arm.lt': return 'arm.dk';
    case 'root.4': return 'ink';
    default: return GRADES.find((g) => g.frame === frame)?.light ?? 'ink';
  }
}

/** A toast with one line and no icon: the title's row and the slab's edges, so no empty row stands under it. */
export const TOAST_LOW = 20;

/** A toast of one line with its icon: the icon's 16 with 4 above and under it on the face, the title beside it. */
export const TOAST_ONE = 24;

/**
 * A toast's height: 20 with one line and no icon, 24 with one line and its icon, 32 with two lines, 42 when its
 * second line wraps. At 32 for one line every notice was a slab a quarter of the right column tall.
 */
export function toastHeight(o: Pick<ToastOpts, 'line' | 'icon'>): number {
  if (!o.line) return o.icon ? TOAST_ONE : TOAST_LOW;
  return o.line && box(o.line, textW(o), 2).lines.length > 1 ? TOAST_H + 10 : TOAST_H;
}

/** Without an icon the words take its place: they start at 8 and run 22 further. */
const textW = (o: Pick<ToastOpts, 'icon'>): number => TOAST_TEXT + (o.icon ? 0 : 22);

/**
 * A toast (5.17): a small clay slab 160 wide handed in from the right, opaque, with the outline cut at its corners, a
 * light edge one deep on the top and left and a dark edge two deep on the bottom and right. The icon stands on the
 * face at 8, 8; the title in its kind's tone at 30, 7; the second line in ink at 30, 18, wrapping onto a third.
 */
export function toast(o: ToastOpts): Node {
  const dx = o.slide ?? 0;
  const h = toastHeight(o);
  const w = TOAST_W;
  return {
    x: o.x + dx, y: o.y, w, h,
    paint: (s) => {
      s.fill(1, 0, w - 2, 1, 'root.0'); s.fill(1, h - 1, w - 2, 1, 'root.0');
      s.fill(0, 1, 1, h - 2, 'root.0'); s.fill(w - 1, 1, 1, h - 2, 'root.0');
      s.fill(1, 1, w - 2, h - 2, 'clay.face');
      s.fill(1, 1, w - 3, 1, 'salt'); s.fill(1, 2, 1, h - 4, 'salt');
      s.fill(2, h - 3, w - 3, 1, 'clay.sh'); s.fill(w - 3, 2, 1, h - 4, 'clay.sh');
      s.fill(1, h - 2, w - 2, 1, 'clay.pit'); s.fill(w - 2, 1, 1, h - 2, 'clay.pit');
      if (o.icon) s.icon(o.icon, 8, h === TOAST_ONE ? 4 : 8);
      const x = o.icon ? 30 : 8, tw = textW(o);
      // a slab of one line holds its title in the middle of its face: 6 down, as the edge below is 3 deep
      s.text(cut(o.title, tw), x, h === TOAST_LOW ? 6 : 7, toastTitle(o.frame));
      if (o.line) for (const l of box(o.line, tw, 2).lines) s.text(l.text, x, 18 + l.y, 'ink');
    },
  };
}

export interface BossOpts {
  x: number; y: number;
  name: string;
  f: number;
  /** Where the animal changes, as fractions of its life: a line of salt across the inside of the strip. */
  marks?: number[];
  /** How many steps the stone has grown (0 to 4): small ember marks beside the name (DESIGN 11.2). */
  growth?: number;
  /** The part just lost, still lit in `ember.lt`. */
  was?: number;
  /** A world event's strip of the time left: thin, in `blood` or `violet.lt`; `arm` the hand on a held great stone. */
  event?: 'blood' | 'violet' | 'arm';
  /** An older animal's strip: whole like a great feeder's, in ember, so that the two bars of a fight are told apart. */
  elder?: boolean;
  /** A held stone's roads, right-aligned on the name row (docs/ui/WIRING.md 3.6): the road mark and how many are still
   *  to come by them all, in ember.lt while one stands at a road. The name is cut 4 short of the plate. */
  roads?: { n: number; here: boolean };
  /** The strip's segments, 10 unless a count is told by them: a raid's packs, one segment to each. */
  segments?: number;
  /** Active boss phase index (0 = Phase 1, 1 = Phase 2, 2 = Phase 3+). */
  phase?: number;
  /** Total boss phases (>= 2 shows crisp phase pips and P1/N micro-pill on the name row). */
  phases?: number;
  /** 0..1 stance/posture gauge toward break. */
  posture?: number;
  /** True while posture-broken / riposte window is active. */
  staggered?: boolean;
  /** True for Domain Bosses (b_eclipse, b_tempest, b_glacies, b_ignis, b_void). */
  domain?: boolean;
}

const BOSS_W = 182;

/** Formats a 0-based boss phase index and phase count as `'P1/2'`, `'P2/2'`, `'P3/3'`, etc. */
export function bossPhaseLabel(phase: number, phases: number): string {
  const total = Math.max(1, Math.floor(phases));
  const cur = Math.max(1, Math.min(total, Math.floor(phase) + 1));
  return `P${cur}/${total}`;
}

/** The boss bar (5.18): 182 wide, the name centred at y 0, the strip at y 13 in ten segments; optional phase pill on the name row. */
export function bossBar(o: BossOpts): Node {
  const thin = !!o.event;
  return {
    x: o.x, y: o.y, w: BOSS_W, h: 22,
    paint: (s) => {
      const showPhase = !o.event && !o.elder && !o.roads && (o.phases ?? 0) >= 2;
      if (o.roads) {
        // The roads on a plate of their own at the right of the name row: the chart's road mark and one count, as the
        // pickup feed sets a thing's icon and its number. "N0 E1 S0 W2", letters run into counts, read as a line of
        // debug output; "3 to come by road" in words cut the stone's name to "Maruhar Alta…".
        const t = String(o.roads.n), pw = 2 + ROAD_MARK.w + 3 + measure(t) + 3, px = BOSS_W - pw;
        s.text(cut(o.name, px - 4), 0, 0, 'salt', true);
        s.fill(px + 1, 0, pw - 2, 11, 'root.1'); s.fill(px, 1, pw, 9, 'root.1');
        s.map(ROAD_MARK, px + 2, 2);
        s.text(t, px + 2 + ROAD_MARK.w + 3, 0, o.roads.here ? 'ember.lt' : 'salt', false);
      } else if (showPhase) {
        const phases = Math.max(2, Math.floor(o.phases!));
        const phase = Math.max(0, Math.min(phases - 1, Math.floor(o.phase ?? 0)));
        const pLabel = bossPhaseLabel(phase, phases);
        const pCount = Math.min(4, phases);
        const pipsW = pCount * 3 + (pCount - 1);
        const labelW = measure(pLabel, SMALL);
        const pw = 1 + 2 + pipsW + 3 + labelW + 2 + 1;
        const px = BOSS_W - pw;

        const g = Math.max(0, Math.min(4, Math.floor(o.growth ?? 0)));
        const gw = g ? 4 + g * 5 + (g - 1) : 0;
        const availW = Math.max(12, px - 4);
        const t = cut(o.name, Math.max(12, availW - gw));
        const tw = measure(t);
        const x0 = Math.max(0, Math.min(Math.floor((BOSS_W - (tw + gw)) / 2), px - 4 - (tw + gw)));
        s.text(t, x0, 0, 'salt', true);
        for (let i = 0; i < g; i++) {
          const mx = x0 + tw + 4 + i * 6;
          s.fill(mx, 2, 5, 5, 'root.0');
          s.fill(mx + 1, 3, 3, 3, 'ember.lt');
          s.fill(mx + 1, 3, 2, 1, 'ember.hi');
          s.fill(mx + 3, 4, 1, 2, 'ember');
          s.fill(mx + 2, 5, 1, 1, 'ember');
        }

        // Crisp right-aligned phase micro-pill (y = 1..9, 9 tall) with 3x3 lit/unlit pips + SMALL P1/N readout
        s.fill(px + 1, 1, pw - 2, 1, 'root.0');
        s.fill(px + 1, 9, pw - 2, 1, 'root.0');
        s.fill(px, 2, 1, 7, 'root.0');
        s.fill(px + pw - 1, 2, 1, 7, 'root.0');
        s.fill(px + 1, 2, pw - 2, 7, 'root.1');
        const activeCol: Colour = phase >= 2 ? 'blood.lt' : phase >= 1 ? (o.domain ? 'violet.lt' : 'ember.hi') : 'ember.lt';
        const doneCol: Colour = o.domain ? 'cyan.lt' : 'ember';
        for (let i = 0; i < pCount; i++) {
          const mx = px + 3 + i * 4;
          if (i < phase) {
            s.fill(mx, 4, 3, 3, doneCol);
          } else if (i === phase) {
            s.fill(mx, 4, 3, 3, activeCol);
            s.fill(mx + 1, 5, 1, 1, 'salt');
          } else {
            s.fill(mx, 4, 3, 3, 'root.3');
            s.fill(mx + 1, 5, 1, 1, 'root.2');
          }
        }
        const labelCol: Colour = phase >= 2 ? 'blood.lt' : phase >= 1 ? (o.domain ? 'violet.lt' : 'ember.hi') : 'salt';
        s.text(pLabel, px + 3 + pipsW + 3, 3, labelCol, false, SMALL);
      } else {
        const g = Math.max(0, Math.min(4, Math.floor(o.growth ?? 0)));
        const gw = g ? 4 + g * 5 + (g - 1) : 0;
        const t = cut(o.name, BOSS_W - gw);
        const tw = measure(t), x0 = Math.floor((BOSS_W - (tw + gw)) / 2);
        s.text(t, x0, 0, 'salt', true);
        for (let i = 0; i < g; i++) {
          const mx = x0 + tw + 4 + i * 6;
          s.fill(mx, 2, 5, 5, 'root.0');
          s.fill(mx + 1, 3, 3, 3, 'ember.lt');
          s.fill(mx + 1, 3, 2, 1, 'ember.hi');
          s.fill(mx + 3, 4, 1, 2, 'ember');
          s.fill(mx + 2, 5, 1, 1, 'ember');
        }
      }
      const tones: [Colour, Colour, Colour] = o.event === 'violet' ? ['violet.lt', 'violet.lt', 'violet.dk'] : o.event === 'arm' ? ['arm.lt', 'arm', 'arm.dk'] : o.elder ? ['ember.lt', 'ember', 'ember.dk'] : ['blood.lt', 'blood', 'blood.dk'];
      paintStrip(s, { x: 0, y: 0, w: BOSS_W, f: o.f, was: o.was, tones, segments: o.segments ?? 10, thin, unlitLine: o.event ? 'root.3' : undefined }, 0, 13);
      // Inside the strip only, over its lit or unlit rows: ticks standing 2 out above and below read as stray pixels and
      // reached into the next bar's name line.
      const h = thin ? 5 : 7;
      for (const m of o.marks ?? []) {
        const x = 1 + Math.round(m * (BOSS_W - 2));
        s.fill(x, 14, 1, h - 2, 'salt');
      }
    },
  };
}

/** The held strip's hand in a chip: 20 wide, as long as two of a bar's segments. */
const CHIP_STRIP = 20;

/** The width of a held stone's chip (5.18) with `n` still to come by its roads. */
export function heldChipWidth(n: number): number {
  return 3 + CHIP_STRIP + 3 + ROAD_MARK.w + 3 + measure(String(n)) + 3;
}

/**
 * A held stone's strip folded beside the compass while a great feeder's or an older animal's bar stands (5.18): a
 * plate 12 tall as the compass's, the sitter's hand as a thin strip in arm, then the road mark and its count. Its
 * name is left to the column it gave up: in a fight the compass, two bars and the held strip filled a third of the
 * stage's height.
 */
export function heldChip(o: { x: number; y: number; f: number; roads: { n: number; here: boolean } }): Node {
  const t = String(o.roads.n), w = heldChipWidth(o.roads.n);
  return {
    x: o.x, y: o.y, w, h: 12,
    paint: (s) => {
      s.nine(PLATE, 0, 0, w, 12);
      // laid over the compass's last column: that column is outline from top to foot, as the night's compartment's
      s.fill(0, 0, 1, 12, 'root.0');
      paintStrip(s, { x: 0, y: 0, w: CHIP_STRIP, f: o.f, tones: ['arm.lt', 'arm', 'arm.dk'], segments: 2, thin: true, unlitLine: 'root.3' }, 3, 3);
      const mx = 3 + CHIP_STRIP + 3;
      s.map(ROAD_MARK, mx, 2);
      s.text(t, mx + ROAD_MARK.w + 3, 1, o.roads.here ? 'ember.lt' : 'salt', false);
    },
  };
}

export interface StatusOpts {
  x: number; y: number; icon: string; good: boolean;
  /** The time left; null for a state counted in stacks or with no end. */
  seconds: number | null;
  /** A state counted in stacks: its count at the frame's bottom right, as a slot's. */
  stacks?: number;
  /** The fifth frame of more than five: "+3" in place of a state. */
  more?: number;
  /** Optional alchemical accent colour for combat flask chips and special buffs. */
  accent?: Colour;
  /** Optional short 2-3 character chip tag (e.g. 'RES', 'AEG', 'CRT'). */
  tag?: string;
}

/** Whether a timer in its last ten seconds is lit: on for half a second, off for half, held lit for the first three. */
export const blinkOn = (t: number): boolean => t < 3 || Math.floor(t * 2) % 2 === 0;

/**
 * A status frame (5.18): a dark plate 18 by 18 framed in growth for a help (or a flask's alchemical accent), or in
 * blood with its frame's corners cut for a harm, the time left under it in the small face, blinking in blood.lt for
 * the last ten seconds.
 */
/** The mark of a state with no time left to count, 7 by 4: a loop closed on itself. */
const LOOP = ['.##.##.', '#..#..#', '#..#..#', '.##.##.'];

/** A status frame with the plate of its time: the frame 18, 2 clear, the plate 7. */
export const STATUS_H = 27;

export function statusFrame(o: StatusOpts): Node {
  const last = o.seconds !== null && o.seconds <= 10 && !o.more;
  const frameTint: Colour = o.good ? (o.accent ?? 'growth') : 'blood';
  return {
    x: o.x, y: o.y, w: 18, h: STATUS_H, anim: last || undefined,
    read: o.tag ? { text: o.tag } : undefined,
    paint: (s, live) => {
      s.nine(o.good ? FRAMED_PLATE : HARM_PLATE, 0, 0, 18, 18, { tint: o.more ? (o.good ? 'growth' : 'blood') : frameTint });
      if (o.more) { const m = `+${o.more}`; s.text(m, centreX(m, 0, 18, SMALL), 6, 'salt', false, SMALL); return; }
      s.icon(o.icon, 1, 1);
      // the count in the small face on a badge of root.1 inside the plate's bottom right, clear of the frame: in the text
      // face at the plate's edge it ran over the frame's right outline and past it
      if (o.stacks !== undefined && o.stacks > 1) {
        const n = String(o.stacks), w = measure(n, SMALL);
        s.fill(14 - w, 9, w + 2, 7, 'root.1');
        s.text(n, 15 - w, 10, 'salt', false, SMALL);
      }
      // Subtle 2px alchemical accent indicator bar at the top edge of the timer plate (y = 19) for tagged combat flasks.
      const bar: Colour | undefined = o.tag && o.good ? (o.accent ?? 'growth.lt') : undefined;
      // A state with no end of its own (held while a thing is carried, or counted in stacks) has a loop on the plate
      // where the time stands: a frame with no plate under it, alone among frames with their times, said nothing.
      if (o.seconds === null) {
        if (bar) {
          s.fill(2, 19, 14, 1, bar);
          s.fill(2, 20, 14, 1, 'root.0');
        }
        s.fill(2, 20, 14, 7, 'root.1');
        s.fill(1, 21, 16, 5, 'root.1');
        if (bar) { s.fill(2, 20, 2, 1, bar); s.fill(14, 20, 2, 1, bar); }
        LOOP.forEach((row, j) => { for (let i = 0; i < row.length; i++) if (row[i] === '#') s.fill(5 + i, 21 + j, 1, 1, 'salt'); });
        return;
      }
      if (last && !blinkOn(live.t)) return;
      // The time on a plate of its own, 16 by 7 with its corners left out, a unit in from either side of the frame so
      // that it hangs centred under it, 2 under the frame; no shadow. Bare on the world with a shadow, the shadow
      // filled the counters and the gaps of the 3 by 5 figures and "2:31" read as a blot; a unit under the frame,
      // plate and frame read as one block.
      const t = clock(o.seconds);
      if (bar) s.fill(2, 19, 14, 1, last ? 'blood.lt' : bar);
      s.fill(2, 20, 14, 7, 'root.1');
      s.fill(1, 21, 16, 5, 'root.1');
      if (bar) {
        const cap: Colour = last ? 'blood.lt' : bar;
        s.fill(2, 20, 2, 1, cap);
        s.fill(14, 20, 2, 1, cap);
      }
      s.text(t, centreX(t, 1, 16, SMALL), 21, last ? 'blood.lt' : 'salt', false, SMALL);
    },
  };
}

export interface BannerOpts {
  x: number; y: number; frame: Colour; title: string; line?: string;
  /** The first line's colour when it means something other than the frame. */
  colour?: Colour;
  /** The widest the banner may be: its second line wraps to rows 10 apart inside it. */
  most?: number;
}

/** The banner's second line as rows within `most`. */
function bannerRows(o: Pick<BannerOpts, 'line' | 'most'>): string[] {
  if (!o.line) return [];
  return o.most ? wrap(o.line, o.most - 10).map((l) => l.text) : [o.line];
}

export function bannerWidth(o: Pick<BannerOpts, 'title' | 'line' | 'most'>): number {
  const w = Math.max(measure(o.title), ...bannerRows(o).map((r) => measure(r))) + 10;
  return o.most ? Math.min(o.most, w) : w;
}

/** The banner's height: 24, and 10 more for each further row its second line wraps to. */
export function bannerHeight(o: Pick<BannerOpts, 'line' | 'most'>): number { return 24 + Math.max(0, bannerRows(o).length - 1) * 10; }

/** A banner (5.28): a framed dark plate 24 tall, as wide as its longer line plus 10; the first line in the frame's colour. */
export function banner(o: BannerOpts): Node {
  const w = bannerWidth(o), h = bannerHeight(o), rows = bannerRows(o);
  return {
    x: o.x, y: o.y, w, h,
    paint: (s) => {
      s.nine(FRAMED_PLATE, 0, 0, w, h, { tint: o.frame });
      // A descender's shadow would fall on the frame: the text is held inside it.
      s.clip(2, 2, w - 4, h - 4);
      s.text(cut(o.title, w - 10), 5, 2, o.colour ?? frameText(o.frame), true);
      rows.forEach((r, i) => s.text(r, 5, 12 + i * 10, 'root.4', true));
      s.unclip();
    },
  };
}
