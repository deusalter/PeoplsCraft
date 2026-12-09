// The pixel maps (docs/art/TEXTURES.md sections 3, 7, 8 and 10.1): every map names a real tile or drawn item icon,
// is the right size, uses palette steps only and keeps the direction's limits on entries, ramps, glow, tint and
// cut-outs. Which tiles and icons the old painters still draw is not kept in a list: it is whatever has no map, so a
// painter adds a tile by touching only the family's file, and this test says what is left.
import assert from 'node:assert/strict';
import test from 'node:test';
import { BLOCKS, BROKEN_LOOK, EXTRA_TEXTURES, TEXTURE_NAMES } from '../../src/data/blocks';
import { ITEM_LIST } from '../../src/data/items';
import { CHUNK_FRAG, CHUNK_VERT } from '../../src/render/shaders';
import { ICONS, TILES, decode, mapErrors } from '../../src/render/tex';
import { GLOW_TILES as GLOW_OK } from '../../src/render/tex/glow';
import { RESERVED, entry, rampOf } from '../../src/render/tex/ramps';
import { toneErrors, toneEven, toneOf, tonePacked, toneRaw, toneVariant } from '../../src/render/tex/tone';

const TILE_NAMES = [...TEXTURE_NAMES, ...Object.values(BROKEN_LOOK)];
const ICON_KEYS = ITEM_LIST.filter((i) => i.icon).map((i) => i.key);
// a liquid's item is drawn as a thing held in the hand, not as its tile laid flat
const LIQUID_KEYS = ITEM_LIST.filter((i) => i.block !== undefined && BLOCKS[i.block].shape === 'liquid').map((i) => i.key);

const TINTED = new Set<string>(), CUT_OK = new Set<string>(EXTRA_TEXTURES);
for (const b of BLOCKS) for (const f of b.faces) {
  if (b.tint) TINTED.add(f);
  if (b.mat !== 'opaque' || b.shape !== 'cube') CUT_OK.add(f);
}

test('every map is for a tile or a drawn icon, and what the old painters still draw is told', (t) => {
  const unknownT = [...TILES.keys()].filter((n) => !TILE_NAMES.includes(n));
  assert.deepEqual(unknownT, [], 'maps for names that are not tiles');
  const unknownI = [...ICONS.keys()].filter((n) => !ICON_KEYS.includes(n) && !LIQUID_KEYS.includes(n));
  assert.deepEqual(unknownI, [], 'icons for keys that are not drawn items');
  // step 7 ends when both of these are empty
  const oldT = TILE_NAMES.filter((n) => !TILES.has(n)), oldI = ICON_KEYS.filter((n) => !ICONS.has(n));
  t.diagnostic(`old painters still draw ${oldT.length} of ${TILE_NAMES.length} tiles and ${oldI.length} of ${ICON_KEYS.length} icons`);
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

/** Section 3.3 rule 1: on a turning tile the outer ring holds only the ground tone and its two neighbouring steps, or a
 *  colour of another ramp within 12 of the ground's lightness (CIE L*). */
// Moss over the stone of moss_stone and the pebbles over gravel's clay lie on their ground and run off the block, cut
// where the block ends as a pebble half buried reads as a smaller one: only the ground's own ramp keeps the rule.
const OVERGROWN = new Set(['moss_stone', 'gravel']);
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
    if (r.ramp !== g.ramp && OVERGROWN.has(what.split(' ')[0])) continue;
    // a colour of another ramp as near the ground in lightness as a step of its own ramp meets a neighbour as softly
    if (r.ramp !== g.ramp && Math.abs(lightness(nameOf(ch)) - lightness(nameOf(ground))) <= 12) continue;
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

/** CIE L* of a palette name. */
function lightness(name: string): number {
  const [r, g, b] = entry(name).rgb, lin = (v: number): number => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
  const y = 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
  return y > 0.008856 ? 116 * Math.cbrt(y) - 16 : 903.3 * y;
}

test('every tile keeps the counts of section 10.2', () => {
  const bad: string[] = [];
  const pale = /^(snow|sand|cloud|salt_crust|sandstone|ice)/;
  for (const [name, d] of TILES) d.v.forEach((v, i) => {
    // the crack overlays are lines of one colour (section 3.5), which their own shader draws near black over any block
    if (/^crack\d$/.test(name)) return;
    const what = `${name} v${i}`, nameOf = (ch: string): string => { const e = d.pal[ch]; return typeof e === 'string' ? e : e.c; };
    const count = new Map<string, number>();
    let solid = 0;
    for (const row of v.px) for (const ch of row) if (ch !== '.') { count.set(ch, (count.get(ch) ?? 0) + 1); solid++; }
    if (!solid) return;
    const chars = [...count.keys()], ls = new Map(chars.map((c) => [c, lightness(nameOf(c))]));
    const ground = [...count].sort((a, b) => b[1] - a[1])[0];
    if (ground[1] < 0.4 * solid) bad.push(`${what}: ground tone covers ${Math.round((100 * ground[1]) / solid)}%, at least 40%`);
    const dark = chars.reduce((a, c) => (ls.get(c)! < ls.get(a)! ? c : a)), light = chars.reduce((a, c) => (ls.get(c)! > ls.get(a)! ? c : a));
    for (const [c, w] of [[dark, 'darkest'], [light, 'lightest']] as const)
      if (c !== ground[0] && count.get(c)! > 0.08 * solid) bad.push(`${what}: the ${w} step covers ${Math.round((100 * count.get(c)!) / solid)}%, at most 8%`);
    const range = ls.get(light)! - ls.get(dark)!;
    if (range < (pale.test(name) ? 15 : 25)) bad.push(`${what}: lightness range ${range.toFixed(0)}, at least ${pale.test(name) ? 15 : 25}`);
    // an orphan: a texel two or more steps of its ramp away from all eight neighbours
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
      const ch = v.px[y][x];
      if (ch === '.') continue;
      const me = rampOf(nameOf(ch));
      let lone = true;
      for (let dy = -1; dy <= 1 && lone; dy++) for (let dx = -1; dx <= 1 && lone; dx++) {
        if (!dx && !dy) continue;
        const o = v.px[(y + dy + 16) & 15][(x + dx + 16) & 15];
        if (o === '.') continue;
        const them = rampOf(nameOf(o));
        if (them.ramp !== me.ramp || me.step < 0 || them.step < 0 || Math.abs(them.step - me.step) < 2) lone = false;
      }
      if (lone) { bad.push(`${what}: orphan texel at ${x},${y}`); break; }
    }
  });
  assert.deepEqual(bad, []);
});

test('tone groups and rare variants are laid out as the chunk shader reads them (Round 4)', () => {
  const bad: string[] = [];
  for (const [name, d] of TILES) {
    bad.push(...toneErrors(name, d));
    const t = toneOf(d);
    if (!t) { if (tonePacked(d) !== 0) bad.push(`${name}: no tone but packs ${tonePacked(d)}`); continue; }
    const p = tonePacked(d);
    if (p > 65535) bad.push(`${name}: tone ${p} does not fit two bytes`);
    const back = { groups: p % 8, per: Math.floor(p / 8) % 16, rares: Math.floor(p / 128) % 8, every: Math.floor(p / 1024) };
    if (JSON.stringify(back) !== JSON.stringify(t)) bad.push(`${name}: tone packs to ${JSON.stringify(back)}, not ${JSON.stringify(t)}`);
    if (t.groups * t.per + t.rares !== d.v.length) bad.push(`${name}: ${d.v.length} variants, but the tone lays out ${t.groups * t.per + t.rares}`);
    // every variant is reached, and a rare variant on about one cell in `every`
    const seen = new Set<number>(), layer = TEXTURE_NAMES.indexOf(name);
    let rare = 0;
    const n = 20000;
    for (let i = 0; i < n; i++) {
      const v = toneVariant(t, layer, (i * 7) % 128, (i * 3) % 64, Math.floor(i / 128), ((i * 0.6180339887) % 1), ((i * 0.7548776662) % 1));
      seen.add(v);
      if (v >= t.groups * t.per) rare++;
    }
    if (seen.size !== d.v.length) bad.push(`${name}: only ${seen.size} of ${d.v.length} variants are ever shown`);
    if (t.rares && Math.abs(rare / n - 1 / t.every) > 0.25 / t.every) bad.push(`${name}: rare on ${(n / rare).toFixed(1)} cells, not ${t.every}`);
  }
  assert.deepEqual(bad, []);
  // malformed groups are refused at registration
  const px = Array(16).fill('aaaaaaaaaaaaaaaa'), pal = { a: 'stone.face' };
  const def = (v: object[], rare?: number) => ({ kind: 'matte' as const, rot: 'turn' as const, pal, v: v.map((x) => ({ px, ...x })), rare });
  assert.equal(toneErrors('t', def([{}, {}])).length, 0, 'no groups is fine');
  assert.ok(toneErrors('t', def([{ g: 0 }, { g: 1 }, { g: 1 }])).length, 'groups of unequal size');
  assert.ok(toneErrors('t', def([{ g: 1 }, { g: 0 }])).length, 'groups out of order');
  assert.ok(toneErrors('t', def([{ g: 0 }, { g: 1 }, { rare: true }])).length, 'a rare variant with no rarity');
  assert.ok(toneErrors('t', def([{ rare: true }, { g: 0 }], 8)).length, 'v[0] rare');
  assert.equal(toneErrors('t', def([{ g: 0 }, { g: 1 }, { rare: true }], 8)).length, 0);
  // the tone noise, spread by its logistic, shares the ground evenly among n groups, on ground and on a cliff alike,
  // at positions and layers the knots were not measured on
  for (const face of ['top', 'side']) {
    const h = new Uint32Array(4);
    let n = 0;
    for (let l = 200; l < 212; l++) for (let a = 0; a < 120; a++) for (let b = 0; b < 120; b++) {
      const u = face === 'top' ? toneEven(toneRaw(l, 4000 + a * 2, 70, -3000 + b * 2)) : toneEven(toneRaw(l, 4000 + a * 2, 10 + b, 900));
      h[Math.min(3, Math.floor(u * 4))]++; n++;
    }
    for (const c of h) assert.ok(Math.abs(c / n - 0.25) < 0.04, `tone noise quarters on a ${face}: ${[...h].join(' ')}`);
  }
  // CHUNK_VERT passes the unwrapped chunk origin in vCellOrg so toneVariant has no 1024-block seam (and top/side faces
  // of the same block agree across x/z = 0 and 1024k), while tileTex keeps mod(..., 1024.0) for the per-block float hash
  const orgMatch = /vec2\s+org\s*=\s*([^;]+);/.exec(CHUNK_VERT);
  assert.ok(orgMatch, 'CHUNK_VERT defines org');
  const modMatch = /mod\(\s*modelMatrix\[3\]\.xz\s*,\s*([0-9.]+)\s*\)/.exec(orgMatch[1]);
  const wrap = modMatch ? Number(modMatch[1]) : 0;
  const orgOf = (v: number): number => (wrap ? ((v % wrap) + wrap) % wrap : v);
  const topRaw = (l: number, x: number, y: number, z: number): number => {
    const cx = Math.floor(x / 16) * 16, cz = Math.floor(z / 16) * 16;
    return toneRaw(l, (x - cx) + orgOf(cx), y, (z - cz) + orgOf(cz));
  };
  const sideXRaw = (l: number, x: number, y: number, z: number): number => {
    const cz = Math.floor(z / 16) * 16;
    return toneRaw(l, x, y, (z - cz) + orgOf(cz));
  };
  for (const bx of [-1, 0, 1023, 1024, 2048]) {
    assert.equal(topRaw(17, bx, 64, 5), sideXRaw(17, bx, 64, 5), `top and side face agree on tone at x=${bx}`);
    assert.equal(topRaw(17, bx, 64, 5), toneRaw(17, bx, 64, 5), `shader top matches continuous toneRaw at x=${bx}`);
  }
  assert.match(CHUNK_FRAG, /mod\(\s*cell\s*\+\s*vCellOrg\s*,\s*1024\.0\s*\)/, 'per-block hash wraps cell + vCellOrg mod 1024');
});

// The gear icons by the slot they fill (TEXTURES.md 9.6 and Round 4 rule 4): within a slot every tier is its own
// drawing, so no two masks share more than 85% of their texels (shared over either, at the best shift of up to one
// texel each way); and every icon, gear or not, keeps section 8's outline: no fill texel beside an empty one or the
// tile's edge, and nothing on the tile's outer ring.
const TIERS = ['iron', 'lumenite', 'cinder', 'umbrite', 'noctrium', 'aether', 'prism', 'eclipse'];
const TOOL_TIERS = ['wood', 'stone', ...TIERS];
const GEAR_SLOTS: Record<string, string[]> = {
  pickaxe: TOOL_TIERS.map((t) => `${t}_pickaxe`),
  axe: TOOL_TIERS.map((t) => `${t}_axe`),
  shovel: TOOL_TIERS.map((t) => `${t}_shovel`),
  sword: [...TOOL_TIERS.map((t) => `${t}_sword`), 'cairn_edge', 'long_pike'],
  bow: [...TOOL_TIERS.map((t) => `${t}_bow`), 'cairn_bow'],
  arrow: ['arrow', 'barbed_arrow', 'ember_arrow', 'void_arrow', 'prism_arrow'],
  staff: [...TIERS.map((t) => `${t}_staff`), 'cairn_staff', 'stone_staff'],
  totem: [...TIERS.map((t) => `${t}_totem`), 'cairn_totem'],
  helm: [...TIERS.map((t) => `${t}_melee_0`), 'hide_0'],
  chest: [...TIERS.map((t) => `${t}_melee_1`), 'hide_1', 'hunter_harness'],
  legs: [...TIERS.map((t) => `${t}_melee_2`), ...TIERS.map((t) => `${t}_ranged_2`), 'hide_2'],
  hood: TIERS.map((t) => `${t}_ranged_0`),
  jerkin: [...TIERS.map((t) => `${t}_ranged_1`), 'hide_1'],
  circlet: TIERS.map((t) => `${t}_magic_0`),
  robe: TIERS.map((t) => `${t}_magic_1`),
  skirt: TIERS.map((t) => `${t}_magic_2`),
  mask: [...TIERS.map((t) => `${t}_summon_0`), 'eclipse_mask'],
  mantle: TIERS.map((t) => `${t}_summon_1`),
  wraps: TIERS.map((t) => `${t}_summon_2`),
};

function iconMask(key: string): Uint8Array {
  const d = ICONS.get(key)!, m = new Uint8Array(256);
  d.px.forEach((row, y) => { for (let x = 0; x < 16; x++) m[y * 16 + x] = row[x] === '.' ? 0 : 1; });
  return m;
}
function maskShared(a: Uint8Array, b: Uint8Array): number {
  let best = 0;
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
    let both = 0, either = 0;
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
      const X = x + dx, Y = y + dy, A = a[y * 16 + x], B = X >= 0 && X < 16 && Y >= 0 && Y < 16 ? b[Y * 16 + X] : 0;
      if (A && B) both++;
      if (A || B) either++;
    }
    best = Math.max(best, both / either);
  }
  return best;
}

test('no two gear icons of one slot share a mask, and every icon is closed in root.0 inside the ring', (t) => {
  const same: string[] = [], open: string[] = [];
  let pairs = 0;
  for (const [slot, keys] of Object.entries(GEAR_SLOTS)) {
    const ks = keys.filter((k) => ICONS.has(k)), ms = ks.map(iconMask);
    for (let i = 0; i < ks.length; i++) for (let j = i + 1; j < ks.length; j++) {
      pairs++;
      const s = maskShared(ms[i], ms[j]);
      if (s > 0.85) same.push(`${slot}: ${ks[i]} and ${ks[j]} share ${(s * 100).toFixed(0)}% of their mask`);
    }
  }
  const gear = [...new Set(Object.values(GEAR_SLOTS).flat())].filter((k) => ICONS.has(k));
  for (const key of ICONS.keys()) {
    const d = ICONS.get(key)!, at = (x: number, y: number) => (x < 0 || y < 0 || x > 15 || y > 15 ? '.' : d.px[y][x]);
    const rootKey = Object.entries(d.pal).find(([, n]) => n === 'root.0')?.[0];
    let fill = 0, ring = 0;
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
      const c = at(x, y);
      if (c === '.') continue;
      if (x === 0 || y === 0 || x === 15 || y === 15) ring++;
      if (c !== rootKey && [at(x - 1, y), at(x + 1, y), at(x, y - 1), at(x, y + 1)].includes('.')) fill++;
    }
    if (fill || ring) open.push(`${key}: ${fill} fill texels beside empty ones, ${ring} texels on the ring`);
  }
  t.diagnostic(`${gear.length} gear icons in ${Object.keys(GEAR_SLOTS).length} slots, ${pairs} pairs compared, ${ICONS.size} outlines`);
  assert.deepEqual(same, [], 'masks shared within a slot');
  assert.deepEqual(open, [], 'broken outlines');
});
