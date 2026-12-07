// Developer gallery, not part of the game. The pages the tiles and icons are judged on (docs/art/TEXTURES.md 10):
//   ?gallery             every tile: each variant at 1 and 8 times, a 6 by 6 field laid as the world lays it (variant,
//                        mirror, turn per block; 24 by 24 for a tile with tone groups, its patches and rare cells as
//                        the chunk shader picks them) under a light that follows the pointer over the field, and its
//                        name, ramps, surface kind and turning
//   ?gallery&old         the same, drawn by the painters from before the pixel maps
//   ?gallery&icons       the item icons (=all: block items too)
//   &scale=N             the size of the large picture (default 8)
//   &only=a,b            only these tiles or item keys
import { BLOCKS, BROKEN_LOOK, T_VARY, TEXTURE_NAMES } from './data/blocks';
import { ITEM_LIST } from './data/items';
import { mulberry32 } from './core/noise';
import { Atlas } from './render/atlas';
import { Icons } from './render/icons';
import { TILES, decodeTile, type TileDef } from './render/tex';
import { rampOf } from './render/tex/ramps';
import { SPEC, TIGHT, reliefLayer } from './render/tex/relief';
import { toneOf, toneVariant } from './render/tex/tone';
import { paintOld } from './render/textures';

const TINT = [0xffffff, 0x86c653, 0x6fb445, 0x3a84dc];

interface Pic { rgb: Uint8ClampedArray; nrm: Uint8Array | null }
let only: Set<string> | null = null;

export function showGallery(): void {
  const q = new URLSearchParams(location.search), mode = q.get('gallery') || '';
  const old = q.has('old'), scale = +(q.get('scale') || 8);
  only = q.get('only') ? new Set(q.get('only')!.split(',')) : null;
  document.body.style.cssText = 'overflow:auto;background:#2a2d3c;color:#e3d7ba;font:11px ui-monospace,monospace;user-select:text;margin:0';
  document.body.innerHTML = '';
  if (q.has('icons') || mode === 'icons' || mode === 'all') icons(mode === 'all');
  if (!q.has('icons') && mode !== 'icons') tiles(old, scale);
}

function icons(all: boolean): void {
  const atlas = new Atlas(), ic = new Icons(atlas), root = wrap();
  ITEM_LIST.forEach((it, i) => {
    if (only ? !only.has(it.key) : it.block !== undefined && !all) return;
    const c = canvas(32, 32, only ? 6 : 2);
    c.getContext('2d')!.drawImage(ic.sheet, (i % 20) * 32, Math.floor(i / 20) * 32, 32, 32, 0, 0, 32, 32);
    cell(root, it.key, [c]);
  });
}

function tiles(old: boolean, scale: number): void {
  const root = wrap();
  root.style.flexDirection = 'column';
  let L = norm([-0.45, -0.55, 0.7]);
  const names = [...TEXTURE_NAMES, ...Object.values(BROKEN_LOOK)];
  for (const name of names) {
    if (only && !only.has(name)) continue;
    const b = BLOCKS.find((x) => x.faces.includes(name) || x.faces.includes(Object.keys(BROKEN_LOOK).find((k) => BROKEN_LOOK[k] === name) ?? '\u0000'));
    const def = old ? undefined : TILES.get(name);
    const n = def ? def.v.length : 1;
    const pics: Pic[] = [];
    for (let v = 0; v < n; v++) pics.push(picture(name, v, old, b ? TINT[b.tint] : 0xffffff, !b || b.mat === 'opaque'));
    const rot = def ? def.rot : b && T_VARY[b.id] ? 'mirror (old)' : 'none';
    const tone = def ? toneOf(def) : undefined, side = tone ? 24 : 6;
    const row = document.createElement('div');
    row.style.cssText = 'display:flex;gap:8px;align-items:flex-start;padding:6px 10px;border-bottom:1px solid #454a5e';
    const label = document.createElement('div');
    label.style.cssText = 'width:190px;white-space:pre-wrap';
    label.textContent = def
      ? `${name}\n${def.kind}, ${def.rot}, ${n} var${tone ? `\n${tone.groups} groups of ${tone.per}${tone.rares ? `, ${tone.rares} rare in ${tone.every}` : ''}` : ''}\n${ramps(def.pal)}${def.tint ? '\ntint ' + def.tint : ''}`
      : `${name}\n${old ? 'old painter' : 'old painter (no map yet)'}\nrot ${rot}`;
    row.appendChild(label);
    for (const p of pics) { row.appendChild(draw(p, 1)); row.appendChild(draw(p, scale)); }
    const field = canvas(side * 16, side * 16, tone ? 1 : 4);
    const lay = layField(name, n, def, def ? def.rot : rot.startsWith('mirror') ? 'oldmirror' : 'none', side);
    const paint = (): void => fieldDraw(field, pics, lay, L);
    paint();
    field.title = 'move the pointer over the field to move the light';
    field.addEventListener('mousemove', (e) => {
      const r = field.getBoundingClientRect(), x = ((e.clientX - r.left) / r.width) * 2 - 1, y = ((e.clientY - r.top) / r.height) * 2 - 1;
      L = norm([x, y, 0.55]); paint();
    });
    row.appendChild(field);
    root.appendChild(row);
  }
}

/** Colour (tinted as on the plains, glow and mask resolved) and relief normals of one variant. */
function picture(name: string, v: number, old: boolean, tint: number, opaque: boolean): Pic {
  const d = old ? undefined : decodeTile(name, v);
  const rgb = new Uint8ClampedArray(1024);
  const mul = (o: number): void => {
    rgb[o] = (rgb[o] * (tint >> 16)) / 255; rgb[o + 1] = (rgb[o + 1] * ((tint >> 8) & 255)) / 255; rgb[o + 2] = (rgb[o + 2] * (tint & 255)) / 255;
  };
  if (d) {
    rgb.set(d.rgba);
    for (let i = 0; i < 256; i++) if (d.tint[i]) mul(i * 4);
    return { rgb, nrm: reliefLayer(name, v) };
  }
  const t = paintOld(name);
  rgb.set(t);
  for (let p = 0; p < 1024; p += 4) {
    const masked = opaque ? t[p + 3] < 128 : true;
    if (tint !== 0xffffff && masked) mul(p);
    rgb[p + 3] = opaque ? 255 : t[p + 3];
  }
  return { rgb, nrm: null };
}

/** Per cell of the field: variant, mirror, quarter turn, as the chunk shader picks them (with its tone, if any). */
function layField(name: string, n: number, def: TileDef | undefined, rot: string, side: number): { v: number; m: boolean; r: number }[] {
  const rnd = mulberry32(name.length * 7919 + name.charCodeAt(0)), out = [];
  const tone = def && toneOf(def), layer = TEXTURE_NAMES.indexOf(name);
  for (let i = 0; i < side * side; i++) {
    const hv = rnd(), v = tone ? toneVariant(tone, layer, i % side, 64, Math.floor(i / side), hv, rnd()) : Math.floor(hv * n), m = rnd() < 0.5, r = Math.floor(rnd() * 4);
    out.push(rot === 'turn' ? { v, m, r } : rot === 'mirror' || rot === 'oldmirror' ? { v, m, r: 0 } : { v, m: false, r: 0 });
  }
  return out;
}

function fieldDraw(c: HTMLCanvasElement, pics: Pic[], lay: { v: number; m: boolean; r: number }[], L: number[]): void {
  const side = Math.round(Math.sqrt(lay.length)), W = side * 16;
  const ctx = c.getContext('2d')!, img = ctx.createImageData(W, W), H = norm([L[0], L[1], L[2] + 1]);
  for (let cy = 0; cy < side; cy++) for (let cx = 0; cx < side; cx++) {
    const { v, m, r } = lay[cy * side + cx], p = pics[v];
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
      // the texel of the picture this screen texel shows, and the inverse turn for its normal
      // as the shader does: mirror, then turn
      let u = x - 7.5, w = y - 7.5;
      if (m) u = -u;
      for (let k = 0; k < r; k++) { const t = u; u = w; w = -t; }
      const tx = Math.round(u + 7.5), ty = Math.round(w + 7.5), s = (ty * 16 + tx) * 4, o = ((cy * 16 + y) * W + cx * 16 + x) * 4;
      let shade = 1, spec = 0;
      if (p.nrm) {
        let nx = (p.nrm[s] - 128) / 127, ny = (p.nrm[s + 1] - 128) / 127;
        // back by the inverse: unturn, then unmirror
        for (let k = 0; k < r; k++) { const t = nx; nx = -ny; ny = t; }
        if (m) nx = -nx;
        const nz = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny)), kb = p.nrm[s + 2];
        const ndl = Math.max(0, nx * L[0] + ny * L[1] + nz * L[2]);
        shade = 0.45 + 0.75 * ndl;
        if (kb < 250) { const k = kb >> 5; spec = SPEC[k] * Math.pow(Math.max(0, nx * H[0] + ny * H[1] + nz * H[2]), TIGHT[k]) * 255; }
      } else shade = 0.45 + 0.75 * L[2];
      img.data[o] = p.rgb[s] * shade + spec; img.data[o + 1] = p.rgb[s + 1] * shade + spec; img.data[o + 2] = p.rgb[s + 2] * shade + spec;
      img.data[o + 3] = p.rgb[s + 3];
    }
  }
  ctx.putImageData(img, 0, 0);
}

function draw(p: Pic, s: number): HTMLCanvasElement {
  const c = canvas(16, 16, s), ctx = c.getContext('2d')!, img = ctx.createImageData(16, 16);
  img.data.set(p.rgb); ctx.putImageData(img, 0, 0);
  return c;
}

function ramps(pal: Readonly<Record<string, string | { c: string }>>): string {
  const by = new Map<string, string[]>();
  for (const e of Object.values(pal)) {
    const nm = typeof e === 'string' ? e : e.c, { ramp } = rampOf(nm);
    if (!by.has(ramp)) by.set(ramp, []);
    by.get(ramp)!.push(nm.includes('.') ? nm.slice(nm.indexOf('.') + 1) : nm);
  }
  return [...by].map(([r, s]) => `${r}: ${s.join(' ')}`).join('\n');
}

const norm = (v: number[]): number[] => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };

function wrap(): HTMLDivElement {
  const root = document.createElement('div');
  root.style.cssText = 'display:flex;flex-wrap:wrap;gap:6px;padding:10px;align-items:flex-start';
  document.body.appendChild(root);
  return root;
}

function canvas(w: number, h: number, s: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  c.style.cssText = `width:${w * s}px;height:${h * s}px;image-rendering:pixelated;display:block;background:repeating-conic-gradient(#3b3f4f 0 25%,#454a5e 0 50%) 0 0/16px 16px`;
  return c;
}

function cell(root: HTMLElement, label: string, cs: HTMLCanvasElement[]): void {
  const d = document.createElement('div');
  d.style.cssText = 'text-align:center;white-space:nowrap;min-width:64px';
  for (const c of cs) { c.style.margin = '0 auto'; d.appendChild(c); }
  const s = document.createElement('div'); s.textContent = label; d.appendChild(s);
  root.appendChild(d);
}

