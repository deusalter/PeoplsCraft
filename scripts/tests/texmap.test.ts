// The pixel maps (docs/art/TEXTURES.md sections 3, 7, 8 and 10.1): every tile name and every drawn item icon has a
// map or is on the list of those still falling back to the old painters; every map is the right size, uses palette
// steps only and keeps the direction's limits on entries, ramps, glow, tint and cut-outs.
import assert from 'node:assert/strict';
import test from 'node:test';
import { BLOCKS, BROKEN_LOOK, EXTRA_TEXTURES, TEXTURE_NAMES } from '../../src/data/blocks';
import { ITEM_LIST } from '../../src/data/items';
import { ICONS, TILES, decode, mapErrors } from '../../src/render/tex';
import { PENDING_ICONS, PENDING_TILES } from '../../src/render/tex/pending';
import { RESERVED, entry, rampOf } from '../../src/render/tex/ramps';

const TILE_NAMES = [...TEXTURE_NAMES, ...Object.values(BROKEN_LOOK)];
const ICON_KEYS = ITEM_LIST.filter((i) => i.icon).map((i) => i.key);

// Section 7: the only tiles that may have a glowing texel.
const GLOW_OK = new Set([
  'lava', 'torch', 'great_fire', 'lantern', 'furnace_front_lit', 'emberforge_front', 'voidkiln_front', 'crucible_front',
  'eclforge_front', 'mana_ore', 'lumenite_ore', 'lumenite_block', 'eclipsium_ore', 'crystal_cyan', 'crystal_violet',
  'crystal_amber', 'prism_crystal', 'glowshroom', 'lumen_frond', 'gloomcap_teal', 'gloomcap_violet', 'sporelamp',
  'star_leaves', 'hollow_portal', 'rift_portal',
]);
const TINTED = new Set<string>(), CUT_OK = new Set<string>(EXTRA_TEXTURES);
for (const b of BLOCKS) for (const f of b.faces) {
  if (b.tint) TINTED.add(f);
  if (b.mat !== 'opaque' || b.shape !== 'cube') CUT_OK.add(f);
}

test('every tile and every drawn icon has a map or is still on the fallback list, never both', () => {
  const unknownT = [...TILES.keys()].filter((n) => !TILE_NAMES.includes(n));
  assert.deepEqual(unknownT, [], 'maps for names that are not tiles');
  const unknownI = [...ICONS.keys()].filter((n) => !ICON_KEYS.includes(n));
  assert.deepEqual(unknownI, [], 'icons for keys that are not drawn items');
  assert.deepEqual(TILE_NAMES.filter((n) => TILES.has(n) === PENDING_TILES.includes(n)), [], 'tiles with both or neither');
  assert.deepEqual(ICON_KEYS.filter((n) => ICONS.has(n) === PENDING_ICONS.includes(n)), [], 'icons with both or neither');
  assert.deepEqual(PENDING_TILES.filter((n) => !TILE_NAMES.includes(n)), [], 'unknown names on the tile list');
  assert.deepEqual(PENDING_ICONS.filter((n) => !ICON_KEYS.includes(n)), [], 'unknown keys on the icon list');
});

test('every tile map has the right size and keeps the limits of the direction', () => {
  const bad: string[] = [];
  for (const [name, d] of TILES) {
    if (!d.v.length) bad.push(`${name}: no variant`);
    const names = Object.values(d.pal).map((e) => (typeof e === 'string' ? e : e.c));
    if (names.length > 7) bad.push(`${name}: ${names.length} palette entries, at most 7`);
    const ramps = new Map<string, Set<number>>();
    for (const n of names) {
      try { entry(n); } catch { continue; }
      if (RESERVED.includes(entry(n).name as never)) bad.push(`${name}: ${n} is kept for the interface`);
      const { ramp, step } = rampOf(n);
      if (!ramps.has(ramp)) ramps.set(ramp, new Set());
      ramps.get(ramp)!.add(step < 0 ? names.indexOf(n) + 100 : step);
    }
    if (ramps.size > 3) bad.push(`${name}: ${ramps.size} ramps, at most 3`);
    for (const [r, s] of ramps) if (s.size > 5) bad.push(`${name}: ${s.size} steps of ${r}, at most 5`);
    for (const e of Object.values(d.pal)) if (typeof e !== 'string') {
      if (e.glow && !GLOW_OK.has(name)) bad.push(`${name}: glows but is not a light (section 7)`);
      if (e.glow !== undefined && (e.glow < 0.25 || e.glow > 1)) bad.push(`${name}: glow ${e.glow} outside 0.25 to 1`);
      if (e.tint && !TINTED.has(name)) bad.push(`${name}: a tint entry on a tile no tinted block uses`);
      if (e.tint && !/^(turf|snow)\./.test(e.c)) bad.push(`${name}: tint on ${e.c}, only turf or snow steps`);
    }
    d.v.forEach((v, i) => {
      const errs = mapErrors(`${name} v${i}`, d.pal, v);
      bad.push(...errs);
      if (errs.length) return;
      if (v.px.some((r) => r.includes('.')) && !CUT_OK.has(name)) bad.push(`${name} v${i}: "." in a solid tile`);
      if (d.rot === 'turn') bad.push(...ringErrors(`${name} v${i}`, d.pal, v.px));
      decode(name, d.pal, v, d.kind);
    });
  }
  assert.deepEqual(bad, []);
});

test('every icon map has the right size, palette steps only, and no glow', () => {
  const bad: string[] = [];
  for (const [key, d] of ICONS) {
    bad.push(...mapErrors(key, d.pal, { px: d.px }));
    for (const n of Object.values(d.pal)) {
      if (typeof n !== 'string') bad.push(`${key}: an icon entry must be a plain palette name`);
      else if (RESERVED.includes(n as never)) bad.push(`${key}: ${n} is kept for the interface`);
    }
  }
  assert.deepEqual(bad, []);
});

/** Section 3.3 rule 1: on a turning tile the outer ring holds only the ground tone and its two neighbouring steps. */
function ringErrors(what: string, pal: Readonly<Record<string, string | { c: string }>>, px: readonly string[]): string[] {
  const count = new Map<string, number>();
  for (const row of px) for (const ch of row) if (ch !== '.') count.set(ch, (count.get(ch) ?? 0) + 1);
  const ground = [...count].sort((a, b) => b[1] - a[1])[0]?.[0];
  if (!ground) return [];
  const nameOf = (ch: string): string => { const e = pal[ch]; return typeof e === 'string' ? e : e.c; };
  const g = rampOf(nameOf(ground)), bad: string[] = [];
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
    if (x !== 0 && x !== 15 && y !== 0 && y !== 15) continue;
    const ch = px[y][x];
    if (ch === '.' || ch === ground) continue;
    const r = rampOf(nameOf(ch));
    if (r.ramp !== g.ramp || r.step < 0 || Math.abs(r.step - g.step) > 1) { bad.push(`${what}: ring texel ${x},${y} is "${ch}", more than one step from the ground tone`); break; }
  }
  return bad;
}

test('the decoder refuses a malformed map and reads a good one', () => {
  const row = 'abababababababab';
  const good = { px: Array(16).fill(row), h: Array(16).fill('4567456745674567'), k: Array(16).fill('mtmtmtmtmtmtmtmt') };
  const d = decode('t', { a: 'stone.face', b: { c: 'ember.hi', glow: 0.5 } }, good);
  assert.deepEqual([...d.rgba.slice(0, 8)], [0x9d, 0xa6, 0x95, 255, 0xff, 0xe0, 0x8a, 255]);
  assert.deepEqual([d.height[0], d.height[3], d.kind[0], d.kind[1], d.glow[0], d.glow[1]], [4, 7, 0, 3, 0, 128]);
  assert.throws(() => decode('t', { a: 'stone.face' }, { px: Array(15).fill('aaaaaaaaaaaaaaaa') }));
  assert.throws(() => decode('t', { a: 'stone.face' }, { px: Array(16).fill('aaaaaaaaaaaaaaab') }));
  assert.throws(() => decode('t', { a: '#9da695' }, { px: Array(16).fill('aaaaaaaaaaaaaaaa') }));
  assert.throws(() => decode('t', { a: 'stone.face' }, { px: Array(16).fill('aaaaaaaaaaaaaaaa'), h: Array(16).fill('4444444444444448') }));
});
