// The map (docs/rpg/DESIGN.md 10.9), opened with M: a chart of what the crew has walked, drawn in the interface's
// palette a unit at a time, with tabs for the realms and the store someone stands in, scale, marks and Travel.
import { tx } from '../core/text';
import { CELL, GROUND_TONE } from '../data/map';
import { el } from './hud';
import { type Colour, HEX, SEATS, byCode, ci } from './kit/palette';
import { type MapModel, placesPending } from './models/map';

/** What the map asks of the game: its model for a tab and scale, the three messages it sends (10.5), and, when given,
 *  what to do with the pointer and the keys while it is open. */
export interface MapHost {
  model(tab: 0 | 1 | 2 | string, scale: 8 | 4 | 2): MapModel;
  mark(d: number, x: number, z: number, i: number): void;
  unmark(id: number): void;
  travel(): void;
  opened?(): void;
  closed?(): void;
}

/** The chart is W by H units, each drawn as UNIT CSS pixels. */
const W = 256, H = 192, UNIT = 2, SCALES = [8, 4, 2] as const;
/** At most this many milliseconds of a frame go to working out the ground of cells not yet drawn (10.9). */
const BUDGET_MS = 4;
/** The model is asked again this often while the map is open: friends move. */
const MODEL_MS = 250;
const hex = (c: Colour | string): string => HEX[ci(c as Colour)];
const PARCHMENT = hex('clay.face'), PARCH_EDGE = hex('clay.sh'), INK = hex('root.0');
const seatHex = (seat: number): string => hex(SEATS[(Math.max(1, seat) - 1) % SEATS.length]);

const markNames = (): string[] => [tx('mark.name:point'), tx('mark.name:house'), tx('mark.name:danger'), tx('mark.name:store'), tx('mark.name:stone'), tx('mark.name:gate'), tx('mark.name:ore'), tx('mark.name:path')];

// Glyphs, 7 by 7, in the palette's one-letter codes; '#' takes the colour the drawing gives, '.' is clear.
const G = (rows: string[]): string[] => rows;
const MARK_GLYPHS: string[][] = [
  G(['..KKK..', '.K###K.', 'K##W##K', 'K#WWW#K', 'K##W##K', '.K###K.', '..KKK..']),
  G(['...K...', '..K#K..', '.K###K.', 'K#####K', '.K#K#K.', '.K#K#K.', '.KKKKK.']),
  G(['...K...', '..K#K..', '..KWK..', '.K#W#K.', '.K###K.', 'K##W##K', 'KKKKKKK']),
  G(['.KKKKK.', 'K#####K', 'KKKKKKK', 'K##y##K', 'K#####K', 'K#####K', 'KKKKKKK']),
  G(['...K...', '..KWK..', 'KKKKKKK', 'K#####K', '.K###K.', 'K#####K', 'KKKKKKK']),
  G(['.KKKKK.', 'K#####K', 'K#KKK#K', 'K#K.K#K', 'K#K.K#K', 'K#K.K#K', 'KKK.KKK']),
  G(['...K...', '..K#K..', '.K#W#K.', 'K#W###K', '.K###K.', '..K#K..', '...K...']),
  G(['K#K....', 'KKK....', '...K#K.', '...KKK.', 'K#K....', 'KKK....', '...K#K.']),
];
const GATE = G(['.KKKKK.', 'KhhhhjK', 'Khv#vjK', 'Khv#vjK', 'Khv#vjK', 'Khv#vjK', 'KKKKKKK']);
const BED = G(['.......', '.......', 'K......', 'KKKKKKK', 'K#WW##K', 'KKKKKKK', 'K.....K']);
const FALL = G(['K.....K', '.K...K.', '..K.K..', '...K...', '..K.K..', '.K...K.', 'K.....K']);
const HEAD = G(['.KKKKK.', 'K#####K', 'K#K#K#K', 'K#####K', 'K#####K', 'K#####K', '.KKKKK.']);
const PLACE: Record<string, string[]> = {
  village: G(['...K...', '..KtK..', '.KtttK.', 'KtttttK', '.KfKfK.', '.KfKfK.', '.KKKKK.']),
  altar: G(['...K...', '..KyK..', 'KKKKKKK', 'KAGGGHK', '.KGHHK.', 'KGHHHJK', 'KKKKKKK']),
  elder: G(['.K...K.', 'KRK.KRK', 'KRRKRRK', '.KRRRK.', '.KRWRK.', '..KRK..', '...K...']),
  store: G(['.KKKKK.', 'KzzzzzK', 'KzKKKzK', 'KzKyKzK', 'KzKKKzK', 'KzzzzzK', 'KKKKKKK']),
  site: G(['.......', '..KKK..', '.KGGGK.', '.KGHGK.', '.KGGGK.', '..KKK..', '.......']),
};
const placeGlyph = (kind: string): string[] => kind === 'village' ? PLACE.village : kind.startsWith('arena') ? PLACE.altar : kind === 'elder' ? PLACE.elder
  : /store|dungeon|cache/.test(kind) ? PLACE.store : PLACE.site;

function glyph(c: CanvasRenderingContext2D, g: string[], x: number, y: number, own: string, grey = false): void {
  const ox = Math.round(x) - 3, oy = Math.round(y) - 3;
  for (let j = 0; j < 7; j++) for (let i = 0; i < 7; i++) {
    const ch = g[j][i];
    if (ch === '.') continue;
    const col = ch === '#' ? own : HEX[byCode(ch) ?? 0];
    c.fillStyle = grey && ch !== 'K' ? hex('stone.sh') : col;
    c.fillRect(ox + i, oy + j, 1, 1);
  }
}

let style: HTMLStyleElement | null = null;
function addStyle(): void {
  if (style) return;
  style = document.createElement('style');
  style.textContent = `
#mapwin { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; background: rgba(6, 8, 12, 0.55); z-index: 21; pointer-events: auto; }
#mapwin .panel { zoom: var(--ui, 1); display: grid; grid-template-columns: auto 180px; gap: 10px; }
#mapwin .tabs { grid-column: 1 / 3; display: flex; gap: 4px; align-items: center; }
#mapwin .tabs .ttl { margin: 0 8px 0 0; }
#mapwin canvas { width: ${W * UNIT}px; height: ${H * UNIT}px; image-rendering: pixelated; border: 2px solid #0a0b10; box-shadow: 0 0 0 1px #4a5268; cursor: crosshair; display: block; }
#mapwin .side { display: flex; flex-direction: column; gap: 6px; font-size: 11px; }
#mapwin .side .ln { line-height: 1.4; } #mapwin .dim { color: var(--dim); } #mapwin .bad { color: #ff9a8a; }
#mapwin .kinds { display: grid; grid-template-columns: 1fr 1fr; gap: 3px; }
#mapwin .kinds .btn { text-align: left; }
#mapwin .info { grid-column: 1 / 3; min-height: 16px; font-size: 11px; color: var(--text); }
#mapwin .row { display: flex; gap: 4px; }`;
  document.head.appendChild(style);
}

/** One thing on the chart the pointer can be over: its name, and the mark it is when it is one. */
interface Spot { x: number; z: number; text: string; mark?: number; gate?: boolean }

/** Open the map over the game; false while it cannot open (it is open already). */
let openNow: (() => void) | null = null;
export function openMap(root: HTMLElement, host: MapHost): boolean {
  if (openNow) { openNow(); return true; }
  addStyle();
  let tab: 0 | 1 | 2 | string = '', scale: 8 | 4 | 2 = 4, kind = 0;
  let m = host.model(tab, scale);
  tab = m.tab;
  let pan = { x: 0, z: 0 }, panned = false, modelAt = performance.now(), raf = 0, spent = 0, hover: { ux: number; uy: number } | null = null;
  const wrap = el('div', '#mapwin', root), panel = el('div', 'panel', wrap);
  const tabs = el('div', 'tabs', panel);
  const cv = el('canvas', '', panel); cv.width = W; cv.height = H;
  const ctx = cv.getContext('2d')!;
  const img = ctx.createImageData(W, H), px = new Uint32Array(img.data.buffer);
  const side = el('div', 'side', panel), info = el('div', 'info', panel);
  const rgba = (h: string): number => { const n = parseInt(h.slice(1), 16); return (0xff << 24) | ((n & 0xff) << 16) | (n & 0xff00) | (n >> 16); };
  const parch = rgba(PARCHMENT), parchEdge = rgba(PARCH_EDGE);
  const tones = GROUND_TONE.map((l) => l.map((c) => rgba(hex(c))));
  const shade = GROUND_TONE.map((l) => l.map((c) => { const v = rgba(hex(c)); return (v & 0xff000000) | (((v >> 16) & 0xff) * 0.82) << 16 | (((v >> 8) & 0xff) * 0.82) << 8 | ((v & 0xff) * 0.82); }));

  const centre = (): { x: number; z: number } => ({ x: m.centre.x + pan.x, z: m.centre.z + pan.z });
  const toUnit = (x: number, z: number): [number, number] => { const c = centre(); return [W / 2 + (x - c.x) / scale, H / 2 + (z - c.z) / scale]; };
  const toWorld = (ux: number, uy: number): [number, number] => { const c = centre(); return [Math.round(c.x + (ux - W / 2) * scale), Math.round(c.z + (uy - H / 2) * scale)]; };
  const realmOf = (): number => (typeof m.tab === 'number' ? m.tab : -1);

  function buildTabs(): void {
    tabs.textContent = '';
    el('span', 'ttl', tabs, tx('map.ui:title'));
    for (const t of m.tabs) {
      const b = el('button', 'btn chip' + (t.key === m.tab ? ' on' : ''), tabs, t.name);
      b.onclick = () => { tab = t.key; pan = { x: 0, z: 0 }; refresh(true); };
    }
  }
  function buildSide(): void {
    side.textContent = '';
    const bedRow = el('div', 'ln', side, tx('map.ui:bed'));
    if (!m.bed) bedRow.classList.add('dim');
    const go = el('button', 'btn gold', side, tx('map.ui:travel')) as HTMLButtonElement;
    go.disabled = !m.travel.can;
    go.onclick = () => { if (m.travel.can) { host.travel(); close(); } };
    if (m.travel.why) el('div', 'ln bad', side, m.travel.why);
    if (m.fall) el('div', 'ln dim', side, tx('map.ui:fall'));
    const zoom = el('div', 'row', side);
    const out = el('button', 'btn sm', zoom, '-') as HTMLButtonElement, inn = el('button', 'btn sm', zoom, '+') as HTMLButtonElement;
    out.disabled = scale === 8; inn.disabled = scale === 2;
    out.onclick = () => { scale = SCALES[Math.max(0, SCALES.indexOf(scale) - 1)]; refresh(true); };
    inn.onclick = () => { scale = SCALES[Math.min(2, SCALES.indexOf(scale) + 1)]; refresh(true); };
    if (realmOf() < 0) return;
    el('div', 'ln dim', side, tx('map.ui:mark_add'));
    const kinds = el('div', 'kinds', side), names = markNames();
    names.forEach((n, i) => { const b = el('button', 'btn chip' + (i === kind ? ' on' : ''), kinds, n); b.onclick = () => { kind = i; buildSide(); }; });
    el('div', 'ln dim', side, tx('map.ui:mark_remove'));
  }
  function refresh(rebuild: boolean): void {
    const was = JSON.stringify([m.tabs, m.tab, m.travel, !!m.bed, !!m.fall]);
    m = host.model(tab, scale); tab = m.tab; modelAt = performance.now();
    if (rebuild || was !== JSON.stringify([m.tabs, m.tab, m.travel, !!m.bed, !!m.fall])) { buildTabs(); buildSide(); }
  }
  /** Everything drawn on the chart that has a name, in the order the pointer finds them. */
  function spots(): Spot[] {
    const out: Spot[] = [];
    if (m.me) out.push({ x: m.me.x, z: m.me.z, text: '' });
    for (const f of m.friends) out.push({ x: f.x, z: f.z, text: f.name });
    for (const k of m.marks) out.push({ x: k.x, z: k.z, text: markNames()[k.icon] ?? '', mark: k.id });
    for (const n of m.nearEnds) out.push({ x: n.x, z: n.z, text: n.mine ? tx('map.ui:bed') : tx('map.ui:near_end', { name: n.name }) });
    if (m.bed) out.push({ x: m.bed.x, z: m.bed.z, text: tx('map.ui:bed') });
    if (m.fall) out.push({ x: m.fall.x, z: m.fall.z, text: tx('map.ui:fall') });
    for (const g of m.gates) out.push({ x: g.x, z: g.z, text: `${g.far}. ${tx('map.ui:no_crossing')}`, gate: true });
    for (const p of m.places) out.push({ x: p.x, z: p.z, text: p.killed ? `${p.name}: ${tx('map.ui:killed')}` : p.name });
    return out;
  }
  function spotAt(ux: number, uy: number): Spot | null {
    let best: Spot | null = null, bd = 25;
    for (const s of spots()) { const [x, y] = toUnit(s.x, s.z), d = (x - ux) ** 2 + (y - uy) ** 2; if (d < bd && s.text) { bd = d; best = s; } }
    return best;
  }

  function drawGround(): void {
    const c = centre(), d = realmOf(), t0 = performance.now() - spent;
    px.fill(parch);
    if (d < 0) return;
    const x0 = c.x - (W / 2) * scale, z0 = c.z - (H / 2) * scale, cells = m.cells(x0, z0, x0 + W * scale, z0 + H * scale);
    const known = new Map<number, Uint8Array | number>();
    const key = (cx: number, cz: number): number => (cx + 32768) * 65536 + (cz + 32768);
    for (const q of cells) known.set(key(q.cx, q.cz), m.sub(q.cx, q.cz, performance.now() - t0 < BUDGET_MS) ?? q.kind);
    for (let uy = 0; uy < H; uy++) {
      const z = z0 + (uy + 0.5) * scale, cz = Math.floor(z / CELL), sj = Math.floor((z - cz * CELL) / (CELL / 4));
      for (let ux = 0; ux < W; ux++) {
        const x = x0 + (ux + 0.5) * scale, cx = Math.floor(x / CELL), v = known.get(key(cx, cz));
        if (v === undefined) {
          // parchment ringed where it meets the known
          const xl = x - scale, xr = x + scale, zu = z - scale, zd = z + scale;
          if (known.has(key(Math.floor(xl / CELL), cz)) || known.has(key(Math.floor(xr / CELL), cz)) || known.has(key(cx, Math.floor(zu / CELL))) || known.has(key(cx, Math.floor(zd / CELL)))) px[uy * W + ux] = parchEdge;
          continue;
        }
        const k = typeof v === 'number' ? v : v[sj * 4 + Math.floor((x - cx * CELL) / (CELL / 4))];
        px[uy * W + ux] = ((ux + uy) & 1) && scale <= 4 ? shade[d][k] ?? parch : tones[d][k] ?? parch;
      }
    }
  }
  function drawStore(): void {
    if (!m.store) return;
    for (const r of m.store.rooms) {
      const [x, y] = toUnit(r.x, r.z), w = Math.max(1, r.w / scale), h = Math.max(1, r.d / scale);
      ctx.fillStyle = INK; ctx.fillRect(Math.round(x) - 1, Math.round(y) - 1, Math.round(w) + 2, Math.round(h) + 2);
      ctx.fillStyle = hex(r.fitted ? 'timber.sh' : 'stone.face'); ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
    }
  }
  function draw(): void {
    drawGround();
    ctx.putImageData(img, 0, 0);
    drawStore();
    const inView = (x: number, y: number): boolean => x > -4 && y > -4 && x < W + 4 && y < H + 4;
    const at = (x: number, z: number, fn: (ux: number, uy: number) => void): void => { const [ux, uy] = toUnit(x, z); if (inView(ux, uy)) fn(ux, uy); };
    for (const p of m.places) at(p.x, p.z, (x, y) => glyph(ctx, placeGlyph(p.kind), x, y, hex('stone.lt'), p.killed));
    for (const g of m.gates) at(g.x, g.z, (x, y) => glyph(ctx, GATE, x, y, hex(g.kind === 1 ? 'cyan.lt' : 'violet.lt')));
    for (const k of m.marks) at(k.x, k.z, (x, y) => glyph(ctx, MARK_GLYPHS[k.icon] ?? MARK_GLYPHS[0], x, y, k.by ? seatHex(k.by) : hex('ember.lt')));
    for (const n of m.nearEnds) if (!n.mine) at(n.x, n.z, (x, y) => glyph(ctx, BED, x, y, seatHex(n.seat)));
    if (m.bed) at(m.bed.x, m.bed.z, (x, y) => glyph(ctx, BED, x, y, hex('blood.lt')));
    if (m.fall) at(m.fall.x, m.fall.z, (x, y) => glyph(ctx, FALL, x, y, INK));
    const now = performance.now();
    for (const p of m.pings) at(p.x, p.z, (x, y) => { if (Math.floor(now / 300) & 1) glyph(ctx, MARK_GLYPHS[0], x, y, seatHex(p.seat)); });
    for (const f of m.friends) at(f.x, f.z, (x, y) => glyph(ctx, HEAD, x, y, seatHex(f.seat)));
    if (m.me) {
      const [x, y] = toUnit(m.me.x, m.me.z), fx = -Math.sin(m.me.yaw), fz = -Math.cos(m.me.yaw);
      const ox = Math.max(4, Math.min(W - 4, x)), oy = Math.max(4, Math.min(H - 4, y));
      ctx.fillStyle = INK; ctx.beginPath();
      ctx.moveTo(ox + fx * 6, oy + fz * 6); ctx.lineTo(ox - fx * 4 + fz * 4.5, oy - fz * 4 - fx * 4.5); ctx.lineTo(ox - fx * 2, oy - fz * 2); ctx.lineTo(ox - fx * 4 - fz * 4.5, oy - fz * 4 + fx * 4.5); ctx.closePath(); ctx.fill();
      ctx.fillStyle = hex('salt'); ctx.beginPath();
      ctx.moveTo(ox + fx * 4, oy + fz * 4); ctx.lineTo(ox - fx * 3 + fz * 3, oy - fz * 3 - fx * 3); ctx.lineTo(ox - fx * 1.5, oy - fz * 1.5); ctx.lineTo(ox - fx * 3 - fz * 3, oy - fz * 3 + fx * 3); ctx.closePath(); ctx.fill();
    }
    // the line under the chart: what the pointer is over, or that nothing here has been walked
    const s = hover ? spotAt(hover.ux, hover.uy) : null, c = centre(), d = realmOf();
    const empty = d >= 0 && !m.cells(c.x - (W / 2) * scale, c.z - (H / 2) * scale, c.x + (W / 2) * scale, c.z + (H / 2) * scale).length;
    const line = s ? s.text : empty ? tx('map.ui:known_none') : '';
    if (info.textContent !== line) info.textContent = line;
  }
  function frame(): void {
    raf = requestAnimationFrame(frame);
    // places left unworked by the last model are worked on every frame, and their time comes out of the ground's
    const t0 = performance.now();
    if (t0 - modelAt > MODEL_MS || placesPending()) refresh(false);
    spent = performance.now() - t0;
    draw();
    spent = 0;
  }

  // the pointer: a drag pans, a click sets a mark of the chosen kind, a right-click removes the mark under it
  let down: { x: number; y: number; cx: number; cz: number } | null = null;
  const unitOf = (e: MouseEvent): [number, number] => { const r = cv.getBoundingClientRect(); return [((e.clientX - r.left) / r.width) * W, ((e.clientY - r.top) / r.height) * H]; };
  cv.addEventListener('mousedown', (e) => { if (e.button === 0) { down = { x: e.clientX, y: e.clientY, cx: pan.x, cz: pan.z }; panned = false; } });
  const move = (e: MouseEvent): void => {
    const [ux, uy] = unitOf(e);
    hover = ux >= 0 && uy >= 0 && ux < W && uy < H ? { ux, uy } : null;
    if (!down) return;
    const r = cv.getBoundingClientRect(), dx = ((e.clientX - down.x) / r.width) * W, dy = ((e.clientY - down.y) / r.height) * H;
    if (Math.abs(dx) + Math.abs(dy) > 2) panned = true;
    if (panned) pan = { x: Math.round(down.cx - dx * scale), z: Math.round(down.cz - dy * scale) };
  };
  const up = (e: MouseEvent): void => {
    if (!down || e.button !== 0) return;
    const was = panned; down = null;
    const d = realmOf();
    if (was || d < 0 || e.target !== cv) return;
    const [ux, uy] = unitOf(e), [x, z] = toWorld(ux, uy);
    host.mark(d, x, z, kind);
  };
  window.addEventListener('mousemove', move); window.addEventListener('mouseup', up);
  cv.addEventListener('contextmenu', (e) => {
    e.preventDefault();
    const [ux, uy] = unitOf(e);
    let best: number | null = null, bd = 25;
    for (const k of m.marks) { const [x, y] = toUnit(k.x, k.z), d = (x - ux) ** 2 + (y - uy) ** 2; if (d < bd) { bd = d; best = k.id; } }
    if (best !== null) host.unmark(best);
  });
  cv.addEventListener('wheel', (e) => { e.preventDefault(); scale = SCALES[Math.max(0, Math.min(2, SCALES.indexOf(scale) + (e.deltaY > 0 ? -1 : 1)))]; refresh(true); }, { passive: false });
  wrap.addEventListener('mousedown', (e) => { if (e.target === wrap) close(); });
  // M and Escape close it; the game's keys wait until it is gone
  const key = (e: KeyboardEvent): void => {
    if (e.code === 'Escape' || e.code === 'KeyM') { e.preventDefault(); e.stopImmediatePropagation(); close(); return; }
    if ((e.target as HTMLElement)?.tagName !== 'INPUT') e.stopImmediatePropagation();
  };
  window.addEventListener('keydown', key, true);
  function close(): void {
    if (!openNow) return;
    openNow = null;
    cancelAnimationFrame(raf);
    window.removeEventListener('keydown', key, true); window.removeEventListener('mousemove', move); window.removeEventListener('mouseup', up);
    wrap.remove();
    host.closed?.();
  }
  openNow = close;
  buildTabs(); buildSide();
  host.opened?.();
  frame();
  return true;
}
/** Whether the map is open. */
export const mapOpen = (): boolean => openNow !== null;
