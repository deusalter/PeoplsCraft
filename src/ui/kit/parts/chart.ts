// The map's chart as a kept picture (DIRECTION, World map, W2; docs/ui/WIRING.md 2.1, 3.9). The ground is worked out a
// strip at a time inside a budget of milliseconds each frame, drawn once into a grid of palette indices, and painted
// from that grid as runs of one colour; it is drawn again only when what it shows changes (a realm, a zoom, a pan, the
// ground known), never every frame. The marks over it (heads, arrows, pings) are the screen's and are not kept.
import { MAP_SHORE, MAP_TEXTURE, ROCK, type MarkKind, type Texture } from '../art/chart';
import { COLOURS, type Colour, ci } from '../palette';
import { type PixelMap, coded, pixmap } from '../pixmap';
import type { Surface } from '../surface';

/** One kind of ground on the chart: its flat face, the lit tone along a side whose neighbour above or to the left stands
 *  lower, the edge tone along a side whose neighbour below or to the right stands lower, how high it stands, the marks
 *  its plain face carries (by the art's kinds), and whether it is water (shallows and surf beside land). */
export interface GroundTone { face: Colour; lit: Colour; edge: Colour; height: number; marks?: MarkKind; water?: boolean }

/** What the ground of a chart is: the kind at a world point (an index of `tones`), -1 where nobody has walked, and
 *  undefined while it is not worked out and `work` is false. */
export interface GroundSource {
  tones: readonly GroundTone[];
  kindAt(x: number, z: number, work: boolean): number | undefined;
}

/** A room of a sealed store on its chart, in strides from the store's corner the chart is centred by. */
export interface PlanRoom { x: number; z: number; w: number; d: number; sealed?: boolean }
/** A store's plan: rooms entered and the passages between them as floor, rooms fitted shut and not entered as outlines,
 *  locked doors as leaves (x, z of a leaf in strides, across: the passage runs north and south) and the stair up. */
export interface StorePlanView { rooms: PlanRoom[]; halls: { x: number; z: number; w: number; d: number }[]; leaves?: { x: number; z: number; across: boolean }[]; stair?: { x: number; z: number } }

/** The chart's cells are 2 by 2 units (W2). */
export const CHART_CELL = 2;

/** A job that fills the picture: true once it has finished. */
type Job = (cells: Int8Array, until: number) => boolean;

const NONE = -1;

/**
 * A picture kept between frames: a grid of palette indices (NONE where nothing is drawn) and, made from it once each time
 * it changes, the runs of one colour that paint it. `begin` starts it again for a new subject; `step` works inside a
 * budget and says when the picture changed; `paint` lays it down.
 */
export class KeptPicture {
  readonly cells: Int8Array;
  /** Counts every change of the picture, for a screen's rev. */
  rev = 0;
  private key = '';
  private job: Job | null = null;
  private runs: Int32Array = new Int32Array(0);
  private nRuns = 0;

  constructor(readonly w: number, readonly h: number) { this.cells = new Int8Array(w * h).fill(NONE); }

  /** The picture is of `key`; when it was of something else, `make` gives the job that draws it anew. */
  begin(key: string, make: () => Job): void {
    if (key === this.key) return;
    this.key = key;
    this.job = make();
  }

  get done(): boolean { return this.job === null; }

  /** Works for at most `ms` milliseconds; true when the picture changed. */
  step(ms: number): boolean {
    if (!this.job) return false;
    const until = performance.now() + ms;
    if (this.job(this.cells, until)) this.job = null;
    this.measure();
    this.rev++;
    return true;
  }

  /** Runs of one colour along each row, joined down over rows that are the same. */
  private measure(): void {
    const { w, h, cells } = this;
    let runs = this.runs, n = 0;
    const put = (x: number, y: number, rw: number, rh: number, c: number): void => {
      if (n + 5 > runs.length) { const r = new Int32Array(Math.max(1024, runs.length * 2)); r.set(runs); runs = r; }
      runs[n++] = x; runs[n++] = y; runs[n++] = rw; runs[n++] = rh; runs[n++] = c;
    };
    for (let y = 0; y < h;) {
      // rows the same as this one are painted with it: the chart's cells are two units tall
      let rh = 1;
      const row = y * w;
      while (y + rh < h && same(cells, row, (y + rh) * w, w)) rh++;
      for (let x = 0; x < w;) {
        const c = cells[row + x];
        let rw = 1;
        while (x + rw < w && cells[row + x + rw] === c) rw++;
        if (c !== NONE) put(x, y, rw, rh, c);
        x += rw;
      }
      y += rh;
    }
    this.runs = runs; this.nRuns = n;
  }

  paint(s: Surface, x: number, y: number): void {
    const r = this.runs;
    for (let i = 0; i < this.nRuns; i += 5) s.fill(x + r[i], y + r[i + 1], r[i + 2], r[i + 3], COLOURS[r[i + 4]]);
  }
}

function same(a: Int8Array, i: number, j: number, n: number): boolean {
  for (let k = 0; k < n; k++) if (a[i + k] !== a[j + k]) return false;
  return true;
}

/** A fixed hash of a lattice point, for the marks of the ground. */
function latticeHash(gx: number, gy: number, seed: number): number {
  let h = (Math.imul(gx, 374761393) + Math.imul(gy, 668265263) + Math.imul(seed, 2246822519)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return (h ^ (h >>> 16)) >>> 0;
}

const FOG = ci('root.1'), FOG_GRID = ci('root.2'), RULE = ci('root.0');
/** Pitch of the subtle surveyor's crosshatch marks in unexplored fog, in chart units. */
const FOG_PITCH = 12;

/**
 * The job that draws the ground of a chart w by h units centred on (cx, cz) at `zoom` strides to the unit (W2): the kinds
 * of the cells are asked of the source a strip at a time, as many as the budget allows, and the picture is drawn again
 * from what is known after each strip, cells not yet worked out as parchment. A cell whose neighbour above or to the left
 * stands lower takes its kind's lit tone along that side, one whose neighbour below or to the right stands lower its edge
 * tone; water beside land is the shallows with a unit of surf at the land; each plain face carries its kind's marks on a
 * grid fixed to the world; a rule of root.0 runs along the parchment where it meets the known.
 */
export function groundJob(src: GroundSource, w: number, h: number, zoom: number, cx: number, cz: number): Job {
  const step = zoom * CHART_CELL, nw = Math.ceil(w / CHART_CELL), nh = Math.ceil(h / CHART_CELL), gw = nw + 2, gh = nh + 2;
  // the cell grid is fixed to the world, so a pan by whole cells draws the same ground in the same cells
  const ox = Math.round(cx / zoom) - Math.floor(w / 2), oy = Math.round(cz / zoom) - Math.floor(h / 2);
  const c0 = Math.floor(ox / CHART_CELL) - 1, r0 = Math.floor(oy / CHART_CELL) - 1;
  const sx = ((ox % CHART_CELL) + CHART_CELL) % CHART_CELL, sy = ((oy % CHART_CELL) + CHART_CELL) % CHART_CELL;
  const kinds = new Int16Array(gw * gh).fill(-2);
  let next = 0, steps = 0;
  return (cells, until) => {
    while (next < kinds.length) {
      const u = next % gw, r = Math.floor(next / gw);
      const k = src.kindAt((c0 + u + 0.5) * step, (r0 + r + 0.5) * step, true);
      kinds[next++] = k === undefined ? -2 : k;
      if ((next & 7) === 0 && performance.now() > until) break;
    }
    const done = next >= kinds.length;
    // a picture worked out within one budget replaces the last whole; a longer one shows strip by strip from its second
    if (done || ++steps > 1) drawGround(cells, w, h, src.tones, kinds, gw, gh, sx, sy, ox, oy);
    return done;
  };
}

function drawGround(cells: Int8Array, w: number, h: number, tones: readonly GroundTone[], kinds: Int16Array, gw: number, gh: number, sx: number, sy: number, ox: number, oy: number): void {
  // a cell's kind by its place in the picture's grid of cells: -1 not walked, -2 not yet worked out (drawn as not walked)
  const at = (u: number, r: number): number => { const k = kinds[(r + 1) * gw + u + 1]; return k < 0 ? -1 : k; };
  const nw = gw - 2, nh = gh - 2;
  const lower = (n: number, k: number): boolean => n >= 0 && tones[n].height < tones[k].height;
  const land = (n: number): boolean => n >= 0 && !tones[n].water;
  const set = (x: number, y: number, rw: number, rh: number, c: number): void => {
    const x0 = Math.max(0, x), y0 = Math.max(0, y), x1 = Math.min(w, x + rw), y1 = Math.min(h, y + rh);
    for (let yy = y0; yy < y1; yy++) cells.fill(c, yy * w + x0, yy * w + Math.max(x0, x1));
  };
  // the cells' corner in the picture: the grid is fixed to the world, so it starts sx, sy before the picture's corner
  const px = (u: number): number => u * CHART_CELL - sx, py = (r: number): number => r * CHART_CELL - sy;
  const plain = new Uint8Array(nw * nh);
  for (let r = 0; r < nh; r++) for (let u = 0; u < nw; u++) {
    const k = at(u, r);
    let c = FOG;
    if (k >= 0) {
      const t = tones[k], nb = [at(u, r - 1), at(u - 1, r), at(u, r + 1), at(u + 1, r)];
      if (t.water && nb.some(land)) c = ci(t.lit);
      else { c = ci(t.face); if (t.water || !nb.some((n) => lower(n, k))) plain[r * nw + u] = 1; }
    }
    set(px(u), py(r), CHART_CELL, CHART_CELL, c);
  }
  // rises: lit along a side whose neighbour above or to the left stands lower, shaded along one below or to the right
  for (let r = 0; r < nh; r++) for (let u = 0; u < nw; u++) {
    const k = at(u, r);
    if (k < 0 || tones[k].water) continue;
    const t = tones[k], x = px(u), y = py(r);
    if (lower(at(u, r + 1), k)) set(x, y + CHART_CELL - 1, CHART_CELL, 1, ci(t.edge));
    if (lower(at(u + 1, r), k)) set(x + CHART_CELL - 1, y, 1, CHART_CELL, ci(t.edge));
    if (lower(at(u, r - 1), k)) set(x, y, CHART_CELL, 1, ci(t.lit));
    if (lower(at(u - 1, r), k)) set(x, y, 1, CHART_CELL, ci(t.lit));
  }
  // the marks, on a grid of the world's units so that they move with the ground as it pans; a mark only where the whole
  // of it lies on its kind's plain face
  const fits = (k: number, x: number, y: number): boolean => {
    if (x < 0 || y < 0 || x >= w || y >= h) return false;
    const u = Math.floor((x + sx) / CHART_CELL), r = Math.floor((y + sy) / CHART_CELL);
    return u < nw && r < nh && at(u, r) === k && plain[r * nw + u] === 1;
  };
  tones.forEach((t, k) => {
    const tex: Texture | undefined = t.marks ? MAP_TEXTURE[t.marks] : undefined;
    if (!tex) return;
    const gy0 = Math.floor(oy / tex.py) - 1, gy1 = Math.ceil((oy + h) / tex.py);
    for (let gy = gy0; gy <= gy1; gy++) {
      const shift = ((gy % 2) + 2) % 2 ? Math.floor(tex.px / 2) : 0;
      const gx0 = Math.floor((ox - shift) / tex.px) - 1, gx1 = Math.ceil((ox + w - shift) / tex.px);
      for (let gx = gx0; gx <= gx1; gx++) {
        const hh = latticeHash(gx, gy, t.marks!.length);
        if (tex.bare && hh % tex.bare === 0) continue;
        const mark = tex.marks ? tex.marks[(hh >>> 3) % tex.marks.length] : tex.mark;
        const j = tex.jitter ?? 0;
        const x = gx * tex.px + shift - ox + (j ? (hh >>> 6) % (j + 1) : 0), y = gy * tex.py - oy + (j ? (hh >>> 9) % (j + 1) : 0);
        if (!mark.every(([dx, dy]) => fits(k, x + dx, y + dy))) continue;
        for (const [dx, dy, c] of mark) cells[(y + dy) * w + x + dx] = ci(c);
      }
    }
  });
  // subtle world-anchored surveyor's crosshairs across unexplored fog so explored terrain stands out cleanly
  const dot = (x: number, y: number): void => {
    if (x >= 0 && y >= 0 && x < w && y < h && cells[y * w + x] === FOG) cells[y * w + x] = FOG_GRID;
  };
  const gx0 = Math.floor(ox / FOG_PITCH) * FOG_PITCH, gy0 = Math.floor(oy / FOG_PITCH) * FOG_PITCH;
  for (let wy = gy0; wy <= oy + h + FOG_PITCH; wy += FOG_PITCH) {
    const y = wy - oy;
    for (let wx = gx0; wx <= ox + w + FOG_PITCH; wx += FOG_PITCH) {
      const x = wx - ox;
      dot(x, y); dot(x - 1, y); dot(x + 1, y); dot(x, y - 1); dot(x, y + 1);
    }
  }
  // surf where water meets land, and the rule round the fog where it meets the known
  const shore = ci(MAP_SHORE);
  for (let r = 0; r < nh; r++) for (let u = 0; u < nw; u++) {
    const k = at(u, r), x = px(u), y = py(r);
    if (k >= 0 && tones[k].water) {
      if (land(at(u, r - 1))) set(x, y, CHART_CELL, 1, shore);
      if (land(at(u, r + 1))) set(x, y + CHART_CELL - 1, CHART_CELL, 1, shore);
      if (land(at(u - 1, r))) set(x, y, 1, CHART_CELL, shore);
      if (land(at(u + 1, r))) set(x + CHART_CELL - 1, y, 1, CHART_CELL, shore);
      continue;
    }
    if (k >= 0) continue;
    if (at(u, r - 1) >= 0) set(x, y, CHART_CELL, 1, RULE);
    if (at(u, r + 1) >= 0) set(x, y + CHART_CELL - 1, CHART_CELL, 1, RULE);
    if (at(u - 1, r) >= 0) set(x, y, 1, CHART_CELL, RULE);
    if (at(u + 1, r) >= 0) set(x + CHART_CELL - 1, y, 1, CHART_CELL, RULE);
  }
}

/**
 * The job that draws a sealed store's plan (World map, "Shows"): rock for ground not entered, each room entered and each
 * passage between them sunk as a slot is (flagstones of stone.sh with seams of stone.pit, walls of stone.dk above and
 * left of the floor and stone.lt below and right of it, a root.0 outline), a room fitted shut and not entered as its
 * outline only (WIRING 3.9: a wall 2 deep of stone.lt with a seam of stone.sh every 4 and a root.0 outline), locked doors
 * as leaves of ember, and the stair up. `ox`, `oy` is the unit where the plan's (0, 0) falls. Rows are drawn a strip at a
 * time within the budget.
 */
export function storeJob(plan: StorePlanView, w: number, h: number, zoom: number, ox: number, oy: number): Job {
  const t = zoom <= 2 ? 2 : 1, P = t === 2 ? 8 : 4;
  const M = t + 2, gw = w + 2 * M, gh = h + 2 * M;
  const floor = new Uint8Array(gw * gh), shut = new Uint8Array(gw * gh);
  const isFloor = (x: number, y: number): boolean => x >= -M && y >= -M && x < w + M && y < h + M && floor[(y + M) * gw + x + M] === 1;
  const lay = (to: Uint8Array, x0: number, y0: number, rw: number, rh: number): void => {
    for (let y = Math.max(-M, y0); y < Math.min(h + M, y0 + rh); y++) for (let x = Math.max(-M, x0); x < Math.min(w + M, x0 + rw); x++) to[(y + M) * gw + x + M] = 1;
  };
  const u = (v: number): number => Math.round(v / zoom);
  for (const r of plan.rooms) {
    const x = ox + u(r.x), y = oy + u(r.z), rw = Math.max(1, u(r.w)), rh = Math.max(1, u(r.d));
    if (r.sealed) lay(shut, x, y, rw, rh);
    else lay(floor, x + t + 1, y + t + 1, rw - 2 * (t + 1), rh - 2 * (t + 1));
  }
  // a passage is 3 wide (narrower only where the zoom leaves less) along its long side, with the same walls
  for (const q of plan.halls) {
    const x = ox + u(q.x), y = oy + u(q.z), rw = Math.max(1, u(q.w)), rh = Math.max(1, u(q.d));
    if (rw >= rh) lay(floor, x - t - 1, y + Math.floor(rh / 2) - 1, rw + 2 * (t + 1), Math.min(3, Math.max(1, rh)));
    else lay(floor, x + Math.floor(rw / 2) - 1, y - t - 1, Math.min(3, Math.max(1, rw)), rh + 2 * (t + 1));
  }
  let row = 0, rock = false;
  const pit = ci('stone.pit'), sh = ci('stone.sh'), dk = ci('stone.dk'), lt = ci('stone.lt'), k0 = ci('root.0');
  return (cells, until) => {
    if (!rock) {
      // the rock is fixed to the store, so it pans with the plan
      const rk = ROCK, rw = rk.w, rh = rk.h;
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const c = rk.cells[(((y - oy) % rh) + rh) % rh * rw + ((((x - ox) % rw) + rw) % rw)];
        cells[y * w + x] = c;
      }
      rock = true;
    }
    for (; row < h; row++) {
      if (performance.now() > until) return false;
      const y = row;
      for (let x = 0; x < w; x++) {
        const i = y * w + x;
        if (isFloor(x, y)) {
          const fy = y - oy, course = Math.floor(fy / P), fx = x - ox + (course % 2 ? P / 2 : 0);
          cells[i] = ((fy % P) + P) % P === 0 || ((fx % P) + P) % P === 0 ? pit : sh;
          continue;
        }
        if (shut[(y + M) * gw + x + M]) {
          // a room fitted shut: its wall only, root.0 round it, a seam every 4
          const inside = (xx: number, yy: number): boolean => xx >= -M && yy >= -M && xx < w + M && yy < h + M && shut[(yy + M) * gw + xx + M] === 1;
          let edge = 99;
          for (let d = 1; d <= 3 && edge === 99; d++) if (!inside(x - d, y) || !inside(x + d, y) || !inside(x, y - d) || !inside(x, y + d)) edge = d;
          if (edge === 1) { cells[i] = k0; continue; }
          if (edge <= 3) { cells[i] = (x - ox + y - oy) % 4 === 0 ? sh : lt; continue; }
          continue;
        }
        let near = 99, ddx = 0, ddy = 0;
        for (let dy = -(t + 1); dy <= t + 1; dy++) for (let dx = -(t + 1); dx <= t + 1; dx++) {
          if (!isFloor(x + dx, y + dy)) continue;
          const d = Math.max(Math.abs(dx), Math.abs(dy));
          near = Math.min(near, d);
          if (d <= t) { ddx += Math.sign(dx); ddy += Math.sign(dy); }
        }
        if (near > t + 1) continue;
        if (near === t + 1) { cells[i] = k0; continue; }
        // the room is sunk: the wall above or left of its floor in shade, the one below or right of it in the light
        cells[i] = ddx + ddy > 0 || (ddx + ddy === 0 && ddy > 0) ? dk : lt;
      }
    }
    leaves(cells, w, h, plan, zoom, ox, oy, t);
    return true;
  };
}

function leaves(cells: Int8Array, w: number, h: number, plan: StorePlanView, zoom: number, ox: number, oy: number, t: number): void {
  const set = (x: number, y: number, c: Colour): void => { if (x >= 0 && y >= 0 && x < w && y < h) cells[y * w + x] = ci(c); };
  const gap = Math.round(8 / zoom), wide = Math.min(3, gap), mid = Math.floor((gap - wide) / 2);
  for (const d of plan.leaves ?? []) {
    const x0 = ox + Math.round(d.x / zoom), y0 = oy + Math.round(d.z / zoom);
    const r = d.across ? { x: x0 + mid, y: y0 - t - 1, w: wide, h: t + 1 } : { x: x0 - t - 1, y: y0 + mid, w: t + 1, h: wide };
    for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) {
      const top = y === r.y || x === r.x, foot = y === r.y + r.h - 1 || x === r.x + r.w - 1;
      set(x, y, top ? 'ember.lt' : foot ? 'ember.dk' : 'ember');
    }
  }
  if (plan.stair) {
    const sx = ox + Math.round(plan.stair.x / zoom), sy = oy + Math.round(plan.stair.z / zoom);
    for (let y = -4; y <= 4; y++) for (let x = -4; x <= 4; x++) set(sx + x, sy + y, 'root.0');
    for (let k = 0; k < 4; k++) for (let x = -3; x <= 3; x++) { set(sx + x, sy - 3 + k * 2, 'stone.hi'); set(sx + x, sy - 2 + k * 2, k === 3 ? 'stone.dk' : 'stone.sh'); }
  }
}

/** Where a world point falls on a chart w by h at `zoom` centred on (cx, cz), in whole units (the picture's own frame). */
export function chartUnit(w: number, h: number, zoom: number, cx: number, cz: number, x: number, z: number): [number, number] {
  return [Math.round(x / zoom) - (Math.round(cx / zoom) - Math.floor(w / 2)), Math.round(z / zoom) - (Math.round(cz / zoom) - Math.floor(h / 2))];
}

/** The world point under a unit of the chart. */
export function chartWorld(w: number, h: number, zoom: number, cx: number, cz: number, ux: number, uy: number): [number, number] {
  return [Math.round((ux + Math.round(cx / zoom) - Math.floor(w / 2)) * zoom), Math.round((uy + Math.round(cz / zoom) - Math.floor(h / 2)) * zoom)];
}

// The chart's own marks, 7 by 7, lit from the top left (World map, W2; WIRING 3.9). `c` takes the colour the chart
// gives when it draws one: the setter's seat for a mark, a friend's seat for their bed.
const tinted = (rows: string[], name: string, more: Record<string, Colour> = {}): PixelMap => pixmap({ rows, key: { K: 'root.0', c: 'tint', W: 'salt', ...more } }, name);

/** The eight kinds of mark a player sets (point, house, danger, store, stone, gate, ore, way), in the setter's colour. */
export const MARK_KINDS: readonly PixelMap[] = [
  tinted(['..KKK..', '.KcccK.', 'KccWccK', 'KcWWWcK', 'KccWccK', '.KcccK.', '..KKK..'], 'chart.mark.point'),
  tinted(['...K...', '..KcK..', '.KcccK.', 'KcccccK', '.KcKcK.', '.KcKcK.', '.KKKKK.'], 'chart.mark.house'),
  tinted(['...K...', '..KcK..', '..KWK..', '.KcWcK.', '.KcccK.', 'KccWccK', 'KKKKKKK'], 'chart.mark.danger'),
  tinted(['.KKKKK.', 'KcccccK', 'KKKKKKK', 'KccyccK', 'KcccccK', 'KcccccK', 'KKKKKKK'], 'chart.mark.store', { y: 'ember.hi' }),
  tinted(['...K...', '..KWK..', '.KcccK.', '.KcccK.', '.KcccK.', 'KcccccK', 'KKKKKKK'], 'chart.mark.stone'),
  tinted(['.KKKKK.', 'KcccccK', 'KcKKKcK', 'KcK.KcK', 'KcK.KcK', 'KcK.KcK', 'KKK.KKK'], 'chart.mark.gate'),
  tinted(['...K...', '..KcK..', '.KcWcK.', 'KcWcccK', '.KcccK.', '..KcK..', '...K...'], 'chart.mark.ore'),
  tinted(['KKK....', 'KcK....', 'KKKKK..', '..KcK..', '..KKKKK', '....KcK', '....KKK'], 'chart.mark.way'),
];

/** A bed: one's own in growth.lt, a friend's in their seat's colour (the compass's bed, coloured). */
export const BED_MARK = tinted(['...K...', '..KcK..', '.KcccK.', 'KcccccK', 'KcKKKcK', 'KcK.KcK', 'KKK.KKK'], 'chart.bed');

/** Places the chart knows besides altars, gates and the mouth: a village's roofs, an older animal's haunt, a store's
 *  door, and any other site as a cairn of stones. An older animal killed and not yet back is drawn in root.4's greys. */
export const PLACE_MARKS: Record<'village' | 'elder' | 'store' | 'site', PixelMap> = {
  village: coded(['...K...', '..KoK..', '.KoOOK.', 'KoOOOOK', '.KHKHK.', '.KHKHK.', '.KKKKK.'], 'chart.place.village'),
  elder: coded(['.K...K.', 'KrK.KrK', 'KrrKrrK', '.KrrrK.', '.KrWrK.', '..KrK..', '...K...'], 'chart.place.elder'),
  store: coded(['.KKKKK.', 'KGGGGHK', 'KGKKKJK', 'KGKyKJK', 'KGKKKJK', 'KHJJJMK', 'KKKKKKK'], 'chart.place.store'),
  site: coded(['.......', '..KKK..', '.KAGHK.', 'KAGGHJK', 'KGHHJJK', '.KKKKK.', '.......'], 'chart.place.site'),
};
export const ELDER_GONE = coded(['.K...K.', 'K3K.K3K', 'K33K33K', '.K333K.', '.K343K.', '..K3K..', '...K...'].map((r) => r.replace(/3/g, 'g').replace(/4/g, 'W')), 'chart.place.elder.gone');

export {
  ALTAR_DONE_MARK,
  CAVERN_FUNGAL_MARK,
  CAVERN_MAGMA_MARK,
  CAVERN_QUARTZ_MARK,
  DUNGEON_MARK,
  LANDMARK_MARK,
  SEAM_MARK,
  SKY_ISLAND_MARK,
  TOWN_MARK,
  TRIAL_ALTAR_MARK,
  WAYSTONE_MARK,
} from '../art/chart';
