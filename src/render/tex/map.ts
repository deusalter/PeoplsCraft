// The pixel map format of docs/art/TEXTURES.md section 3: a tile or an icon written as rows of characters, each
// character one entry of the tile's own small palette, with optional rows of heights and of surface kinds. The
// family files call tile() and icon(); the engine decodes a map into texels, heights, kinds, glow and tint mask.
import { entry, entryIndex } from './ramps';
import { toneErrors } from './tone';

export type Kind = 'm' | 'w' | 'p' | 't' | 'g' | 'c' | 'l' | 'k';
/** Surface kinds in the order the second atlas layer stores them (index = stored value). */
export const KINDS: readonly Kind[] = ['m', 'w', 'p', 't', 'g', 'c', 'l', 'k'];
const KIND_WORD = { matte: 'm', wet: 'w', polished: 'p', metal: 't', glass: 'g', crystal: 'c', leaf: 'l', cloth: 'k' } as const;
export type KindWord = keyof typeof KIND_WORD;
export type Rot = 'turn' | 'mirror' | 'none';
export type PalEntry = string | { c: string; tint?: true; glow?: number };

/**
 * One picture of a tile. `g` puts it in a tone group (Round 4: groups 0, 1, 2 .. written in order, every group the
 * same size, v[0] in group 0); `rare` makes it a rare variant, written after every grouped one and shown on about one
 * cell in the tile's `rare`.
 */
export interface Variant { px: readonly string[]; h?: readonly string[]; k?: readonly string[]; g?: number; rare?: true }
export interface TileDef {
  kind: KindWord; rot: Rot; tint?: 'grass' | 'foliage' | 'water';
  pal: Readonly<Record<string, PalEntry>>;
  v: readonly Variant[];
  /** One cell in this many shows one of the variants marked rare (2 to 63). */
  rare?: number;
}
export interface IconDef { pal: Readonly<Record<string, string>>; px: readonly string[] }

/** One decoded picture, 16 by 16. */
export interface Decoded {
  /** r, g, b, coverage (0 where the map has '.', else 255). */
  rgba: Uint8ClampedArray;
  /** 0..7 per texel, 4 the face. */
  height: Uint8Array;
  /** Index into KINDS per texel. */
  kind: Uint8Array;
  /** 0..255 glow strength per texel. */
  glow: Uint8Array;
  /** 1 where the biome tint multiplies the texel. */
  tint: Uint8Array;
}

export const TILES = new Map<string, TileDef>();
export const ICONS = new Map<string, IconDef>();

/** Register a tile. A name may be written once. */
export function tile(name: string, def: TileDef): void {
  if (TILES.has(name)) throw new Error(`tile ${name} is written twice`);
  const bad = toneErrors(name, def);
  if (bad.length) throw new Error(bad.join('\n'));
  TILES.set(name, def);
}
/** A marked country variant (TEXTURES.md 4.1): a quiet variant with the country's mark drawn into it once. */
export interface Marked { pal: Readonly<Record<string, PalEntry>>; v: Variant }
/** By tile name, then by biome key: the marked variants laid on one block in fourteen of that country. */
export const MARKS = new Map<string, Readonly<Record<string, Marked>>>();
/** Register a tile's marked country variants. A malformed one fails at page start, as a malformed tile does. */
export function marks(name: string, m: Readonly<Record<string, Marked>>): void {
  if (MARKS.has(name)) throw new Error(`marks of ${name} are written twice`);
  for (const [country, d] of Object.entries(m)) {
    const bad = mapErrors(`${name} ${country}`, d.pal, d.v);
    if (bad.length) throw new Error(bad.join('\n'));
  }
  MARKS.set(name, m);
}
/** Register an item icon by item key. */
export function icon(key: string, def: IconDef): void {
  if (ICONS.has(key)) throw new Error(`icon ${key} is written twice`);
  ICONS.set(key, def);
}

const palName = (e: PalEntry): string => (typeof e === 'string' ? e : e.c);

/** Everything wrong with the shape of a map: rows, characters, palette names, digits, kind letters. */
export function mapErrors(name: string, pal: Readonly<Record<string, PalEntry>>, v: Variant): string[] {
  const bad: string[] = [];
  const rows = (what: string, r: readonly string[] | undefined, ok: (ch: string) => boolean): void => {
    if (!r) return;
    if (r.length !== 16) bad.push(`${name} ${what}: ${r.length} rows, not 16`);
    r.forEach((row, y) => {
      if (row.length !== 16) bad.push(`${name} ${what} row ${y}: ${row.length} characters, not 16`);
      for (const ch of row) if (!ok(ch)) { bad.push(`${name} ${what} row ${y}: "${ch}" is not allowed`); break; }
    });
  };
  for (const [ch, e] of Object.entries(pal)) {
    if (ch.length !== 1 || ch === '.') bad.push(`${name}: palette key "${ch}" must be one character other than "."`);
    if (entryIndex(palName(e)) === undefined) bad.push(`${name}: "${palName(e)}" is not in the palette`);
  }
  rows('px', v.px, (ch) => ch === '.' || ch in pal);
  rows('h', v.h, (ch) => ch >= '0' && ch <= '7');
  rows('k', v.k, (ch) => (KINDS as readonly string[]).includes(ch));
  return bad;
}

/** Decode one variant. Throws on a malformed map, so a bad map fails at page start, not as a wrong picture. */
export function decode(name: string, pal: Readonly<Record<string, PalEntry>>, v: Variant, kind: KindWord = 'matte'): Decoded {
  const bad = mapErrors(name, pal, v);
  if (bad.length) throw new Error(bad.join('\n'));
  const rgba = new Uint8ClampedArray(1024), height = new Uint8Array(256).fill(4), kinds = new Uint8Array(256);
  const glow = new Uint8Array(256), tint = new Uint8Array(256);
  kinds.fill(KINDS.indexOf(KIND_WORD[kind]));
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
    const i = y * 16 + x, ch = v.px[y][x];
    if (v.h) height[i] = v.h[y].charCodeAt(x) - 48;
    if (v.k) kinds[i] = KINDS.indexOf(v.k[y][x] as Kind);
    if (ch === '.') continue;
    const e = pal[ch], [r, g, b] = entry(palName(e)).rgb;
    rgba[i * 4] = r; rgba[i * 4 + 1] = g; rgba[i * 4 + 2] = b; rgba[i * 4 + 3] = 255;
    if (typeof e !== 'string') {
      if (e.glow) glow[i] = Math.round(Math.max(0, Math.min(1, e.glow)) * 255);
      if (e.tint) tint[i] = 1;
    }
  }
  return { rgba, height, kind: kinds, glow, tint };
}

/** Decode variant n of a registered tile, or undefined if the tile has no map. */
export function decodeTile(name: string, n = 0): Decoded | undefined {
  const d = TILES.get(name);
  if (!d) return undefined;
  return decode(name, d.pal, d.v[Math.min(n, d.v.length - 1)], d.kind);
}

/** Decode a tile's marked variant for one country, or undefined if it has none. */
export function decodeMarked(name: string, country: string): Decoded | undefined {
  const m = MARKS.get(name)?.[country], d = TILES.get(name);
  return m && d ? decode(`${name} ${country}`, m.pal, m.v, d.kind) : undefined;
}

/** Decode a registered icon to 16 by 16 RGBA, or undefined if the item has no map. */
export function decodeIcon(key: string): Uint8ClampedArray | undefined {
  const d = ICONS.get(key);
  return d ? decode(key, d.pal, { px: d.px }).rgba : undefined;
}
