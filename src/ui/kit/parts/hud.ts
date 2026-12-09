import { CROSSHAIR, type PipKind, PIPS } from '../art/hud';
import type { Node } from '../node';
import type { Colour } from '../palette';
import type { Surface } from '../surface';
import { paintCount, type Stack } from './slot';

export const PIP = 9;
export const PIP_PITCH = 8;
export const PIP_ROW = 81;

export type PipLook = 'full' | 'half' | 'empty';

/** Pip i of ten (counted from the end the row fills from) for a measure: full at i + 0.75, half at i + 0.25 (5.15). */
export function pipLook(i: number, now: number, max: number): PipLook {
  const v = max > 0 ? (10 * now) / max : 0;
  if (v >= i + 0.75) return 'full';
  if (v >= i + 0.25 || (i === 0 && now > 0)) return 'half';
  return 'empty';
}

/** One pip; a half is the full pip's lit five columns beside the empty pip's rest, mirrored for the rows that fill from the right. */
export function paintPip(s: Surface, kind: PipKind, look: PipLook, x: number, y: number, mirror = false): void {
  const p = PIPS[kind];
  if (look !== 'half') { s.map(look === 'full' ? p.full : p.empty, x, y); return; }
  s.map(p.empty, x, y);
  s.clip(mirror ? x + 4 : x, y, 5, PIP);
  s.map(p.full, x, y);
  s.unclip();
}

export interface PipsOpts {
  x: number; y: number;
  kind: PipKind;
  now: number; max: number;
  /** The hunger and arm rows are right-aligned and fill from the right. */
  fromRight?: boolean;
  /** Each pip moves one unit up or down, changing every fourth frame: life at a quarter, hunger at 4 or less. */
  shake?: boolean;
  /** One pip at a time stands one unit higher, the raised place moving along the row once a second: life mending. */
  mending?: boolean;
  /** A fixed phase for the sheet, in place of the clock. */
  phase?: number;
}

/** A row of ten pips at a pitch of 8, 81 wide (5.15). */
export function pips(o: PipsOpts): Node {
  return {
    x: o.x, y: o.y - 1, w: PIP_ROW, h: PIP + 2,
    anim: (o.shake || o.mending) && o.phase === undefined,
    paint: (s, live) => {
      const frame = o.phase ?? Math.floor(live.t * 60);
      for (let i = 0; i < 10; i++) {
        const look = pipLook(i, o.now, o.max);
        const slot = o.fromRight ? 9 - i : i;
        let dy = 1;
        if (o.shake) dy += (((Math.floor(frame / 4) * 7 + i * 13) >> 1) & 1) ? -1 : 1;
        else if (o.mending && Math.floor(frame / 6) % 10 === i) dy -= 1;
        paintPip(s, o.kind, look, slot * PIP_PITCH, dy, !!o.fromRight);
      }
    },
  };
}

export interface StripOpts {
  x: number; y: number; w: number;
  f: number;
  /** The lit tones, light first: the strip's lt, mid and dk. */
  tones: [Colour, Colour, Colour];
  segments: number;
  /** The part just lost, still lit in `ember.lt`: the fraction it reached before the drop. */
  was?: number;
  /** The thin strip is 5 tall with three rows; the strip 7 tall with five. */
  thin?: boolean;
  /**
   * Laid on the ground tile, whose blocks are root.2: the unlit floor is root.1 and its segment lines root.2, so the
   * empty part is not lost in the faces of the blocks round it.
   */
  onGround?: boolean;
  /** The segment lines over the unlit part: root.3 on a world event's strip, whose root.2 floor was lost on the night sky. */
  unlitLine?: Colour;
  /**
   * Standing bare on the world (the practice strip over the hotbar): the unlit part's top row is a lit rim of root.3
   * inside the outline, as an empty pip's top left is, so the empty channel reads on night and on a boss's dark body.
   */
  onWorld?: boolean;
}

/**
 * A strip (5.15): outline, then the lit rows (`lt`, the mid tone, `dk`) filling from the left by whole units, unlit
 * `root.2`, divided evenly by segment lines of `root.0`.
 */
export function strip(o: StripOpts): Node {
  const h = o.thin ? 5 : 7;
  return {
    x: o.x, y: o.y, w: o.w, h,
    paint: (s) => paintStrip(s, o, 0, 0),
  };
}

export function paintStrip(s: Surface, o: StripOpts, x: number, y: number): void {
  const w = o.w, h = o.thin ? 5 : 7, inner = w - 2, rows = h - 2;
  s.fill(x + 1, y, w - 2, 1, 'root.0');
  s.fill(x + 1, y + h - 1, w - 2, 1, 'root.0');
  s.fill(x, y + 1, 1, rows, 'root.0');
  s.fill(x + w - 1, y + 1, 1, rows, 'root.0');
  s.fill(x + 1, y + 1, inner, rows, o.onGround ? 'root.1' : 'root.2');
  if (!o.thin && !o.onGround) s.fill(x + 1, y + 1, inner, 1, 'root.1');
  if (o.onWorld) s.fill(x + 1, y + 1, inner, 1, 'root.3');
  const n = Math.round(Math.min(1, Math.max(0, o.f)) * inner);
  const was = o.was !== undefined ? Math.round(Math.min(1, Math.max(0, o.was)) * inner) : n;
  if (was > n) s.fill(x + 1 + n, y + 1, was - n, rows, 'ember.lt');
  if (n) {
    s.fill(x + 1, y + 1, n, 1, o.tones[0]);
    s.fill(x + 1, y + 2, n, rows - 2, o.tones[1]);
    s.fill(x + 1, y + h - 2, n, 1, o.tones[2]);
  }
  // Where the segments and their lines divide the inside exactly, each segment is as wide as the next.
  const pitch = (inner + 1) / o.segments;
  for (let k = 1; k < o.segments; k++) {
    const at = Number.isInteger(pitch) ? k * pitch : 1 + Math.round((k * inner) / o.segments) - 1;
    s.fill(x + at, y + 1, 1, rows, at > n ? (o.unlitLine ?? (o.onGround ? 'root.2' : 'root.0')) : 'root.0');
  }
}

export interface HotbarOpts {
  x: number; y: number;
  cells: (Stack | null)[];
  chosen: number;
  /** For a cell that is cooling, the share of its time still to run. */
  cooling?: (number | undefined)[];
  /** The things' keys, for the readout's slots (WIRING 1.9); a cell's icon is not always its key. */
  keys?: (string | null)[];
}

/**
 * The hotbar (5.16), one strip 182 by 22: an outline of `root.0` round the whole, dividers of `root.0` one unit wide
 * at x 20, 40 … 160, and between them nine cells sunk in the strip, each `stone.pit` along its top and left, a floor of
 * `stone.dk`, `stone.sh` along its bottom and right, the icon at 3 + 20i, 3. The last cell is a unit wider than the
 * rest, since nine pitches of 20 and two outlines make 182; its spare column is floor. The selector of 24 at
 * x -1 + 20i, y -1 lies over the chosen cell.
 */
export function hotbar(o: HotbarOpts): Node {
  // each cell as a node the readout reads as the slot `hotbar.<i>`; the HUD takes no pointer, so they take none
  const kids: Node[] = o.cells.slice(0, 9).map((st, i) => ({
    id: `hotbar.${i}`, x: 1 + 20 * i, y: 1, w: i === 8 ? 20 : 19, h: 20, takes: false,
    read: { slot: { store: 'hotbar', i, key: st ? o.keys?.[i] ?? null : null, n: st ? st.n : 0 } },
  }));
  return {
    x: o.x, y: o.y, w: 182, h: 22, kids,
    paint: (s) => {
      s.fill(1, 0, 180, 1, 'root.0');
      s.fill(1, 21, 180, 1, 'root.0');
      s.fill(0, 1, 1, 20, 'root.0');
      s.fill(181, 1, 1, 20, 'root.0');
      for (let i = 0; i < 9; i++) {
        const x = 1 + 20 * i, w = i === 8 ? 20 : 19;
        if (i < 8) s.fill(x + 19, 1, 1, 20, 'root.0');
        s.fill(x, 1, w, 20, 'stone.dk');
        s.fill(x, 1, w, 1, 'stone.pit');
        s.fill(x, 2, 1, 19, 'stone.pit');
        s.fill(x + 1, 20, w - 1, 1, 'stone.sh');
        s.fill(x + w - 1, 2, 1, 18, 'stone.sh');
        const st = o.cells[i];
        if (st) { s.icon(st.icon, x + 2, 3); paintCount(s, st.n, x + 16, 18); }
        const c = o.cooling?.[i];
        if (c && c > 0) s.wash(x + 2, 3, 16, Math.max(1, Math.ceil(c * 16)), 'root.0', 2);
      }
      paintSelector(s, -1 + 20 * o.chosen, -1, 24);
    },
  };
}

/**
 * The selector (5.16): a frame 2 deep, an outer ring of `root.0` with its four corner units left out and an inner
 * ring of `salt`, open in the middle so the chosen cell shows through it.
 */
export function paintSelector(s: Surface, x: number, y: number, n: number): void {
  s.fill(x + 1, y, n - 2, 1, 'root.0');
  s.fill(x + 1, y + n - 1, n - 2, 1, 'root.0');
  s.fill(x, y + 1, 1, n - 2, 'root.0');
  s.fill(x + n - 1, y + 1, 1, n - 2, 'root.0');
  s.fill(x + 1, y + 1, n - 2, 1, 'salt');
  s.fill(x + 1, y + n - 2, n - 2, 1, 'salt');
  s.fill(x + 1, y + 2, 1, n - 4, 'salt');
  s.fill(x + n - 2, y + 2, 1, n - 4, 'salt');
}

export type HitLook = 'none' | 'hit' | 'crit';

/** Four diagonal ticks of the crosshair's weight, for 0.14 s after a hit. */
function paintTicks(s: Surface, x: number, y: number, c: Colour): void {
  const tick = (cx: number, cy: number, dx: number, dy: number) => {
    for (let k = 0; k < 2; k++) s.fill(cx + dx * k - 1, cy + dy * k - 1, 3, 3, 'root.0');
    for (let k = 0; k < 2; k++) s.fill(cx + dx * k, cy + dy * k, 1, 1, c);
  };
  tick(x + 1, y + 1, 1, 1);
  tick(x + 7, y + 1, -1, 1);
  tick(x + 1, y + 7, 1, -1);
  tick(x + 7, y + 7, -1, -1);
}

/** The crosshair (5.28), 9 by 9; a hit turns it into four diagonal ticks, in `ember.hi` for a critical hit. */
export function crosshair(o: { x: number; y: number; hit?: HitLook }): Node {
  return {
    x: o.x, y: o.y, w: 9, h: 9,
    paint: (s) => {
      if (!o.hit || o.hit === 'none') s.map(CROSSHAIR, 0, 0);
      else paintTicks(s, 0, 0, o.hit === 'crit' ? 'ember.hi' : 'salt');
    },
  };
}
