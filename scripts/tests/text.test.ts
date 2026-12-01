// The text loader (docs/world/play/plan.md J step 4): every entry of _surfaces.json that has a place in the source is read
// through src/core/text.ts there, no shown literal is left at an entry's place, and every character the shipped text uses
// is a glyph of the font the menus are drawn in.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import test from 'node:test';
import { GAME_TITLE } from '../../src/core/constants';
import { PLACES, gameName, hasText, textIds, tx, txLines } from '../../src/core/text';
import { BLOCKS } from '../../src/data/blocks';
import { BIOMES } from '../../src/data/biomes';
import { DIMS } from '../../src/data/dims';
import { ITEM_LIST, MODIFIERS, RARITY, STYLE_INFO } from '../../src/data/items';
import { MOB_LIST } from '../../src/data/mobs';
import { NPCS } from '../../src/data/npcs';
import { QUESTS } from '../../src/data/quests';
import { STATION_NAMES } from '../../src/data/recipes';
import { sourceOf } from '../../src/data/sources';
import { TEXT } from '../../src/ui/kit/font/face';

interface Entry { surface: string; key: string; file: string | null; line: number | null; at?: string[]; now: string; planned?: boolean; slots?: string[]; lines?: number[] }
const S = JSON.parse(readFileSync('docs/world/play/text/_surfaces.json', 'utf8')) as { entries: Record<string, Entry>; never_shown: { file: string; line: number }[] };
const NAMES = JSON.parse(readFileSync('docs/world/names.json', 'utf8')) as { names: { key: string; name: string }[] };
const lines = new Map<string, string[]>();
const lineOf = (place: string): string => {
  const i = place.lastIndexOf(':'), f = place.slice(0, i);
  if (!lines.has(f)) lines.set(f, readFileSync(f, 'utf8').split('\n'));
  return lines.get(f)![+place.slice(i + 1) - 1] ?? '';
};
const placesOf = (e: Entry): string[] => (e.at ?? (e.file && e.line ? [`${e.file}:${e.line}`] : []));
// the calls that stand for an id at a place, as surfaces.mjs reads them
const ALIAS: [RegExp, (id: string) => boolean][] = [[/\bgameName\(\)/, (id) => id === 'menu:game_name'], [/\btx\(PLACES\[/, (id) => id.startsWith('realm:place.')]];
// the surfaces a table row is read for by its key, with no id written on the row: the item table gives every piece's text
// from its own surface (src/data/items.ts)
const BY_KEY = new Set(['item.desc', 'gear.desc', 'block.desc']);

test('every entry with a place and a shown text is read through the loader at each place', () => {
  const bad: string[] = [];
  for (const [id, e] of Object.entries(S.entries)) {
    if (e.planned || !e.now) continue;
    for (const p of placesOf(e)) {
      const l = lineOf(p);
      if (l.includes(`'${id}'`) || ALIAS.some(([re, is]) => is(id) && re.test(l))) continue;
      if (BY_KEY.has(e.surface)) continue;
      bad.push(`${p} ${id}`);
    }
  }
  assert.deepEqual(bad, []);
});

test('the item table gives every piece the text of its entry, and holds no description', () => {
  const src = readFileSync('src/data/items.ts', 'utf8') + readFileSync('src/data/blocks.ts', 'utf8');
  assert.doesNotMatch(src, /desc: ['"`]/);
  for (const d of ITEM_LIST) {
    const id = (d.block !== undefined ? 'block.desc:' : d.tool || d.weapon || d.armor || d.ammoDmg ? 'gear.desc:' : 'item.desc:') + d.key;
    assert.ok(S.entries[id], `${d.key}: no entry ${id}`);
    assert.equal(d.desc, tx(id), d.key);
  }
});

// literals that stay at an entry's place and are not its text: the keys of the presets in the settings, which J step 4
// keeps, and the name of the last chapter, which stands on the row of the last task and is the same words as its old title
const KEPT = new Set(['menu:preset.low', 'menu:preset.medium', 'menu:preset.high', 'task.title:end']);
test('no shown literal is left at the place of an entry', () => {
  const bad: string[] = [];
  for (const [id, e] of Object.entries(S.entries)) {
    if (!e.now || e.now.length < 2 || KEPT.has(id)) continue;
    // the fixed part of the old text, up to its first slot, as the code would have quoted it
    const head = e.now.split(/\{[a-z_]+\}/)[0].trim();
    if (head.length < 3) continue;
    for (const p of placesOf(e)) {
      const l = lineOf(p);
      for (const q of ["'", '"', '`']) if (l.includes(q + head)) bad.push(`${p} ${id}: ${q}${head}`);
    }
  }
  assert.deepEqual(bad, []);
});

// a count after a name ('Torch x4') is a shown word too; sweep.mjs passes a one-letter literal as a key, so look for it here
test('no name and count is joined with a letter written in the source', () => {
  const bad: string[] = [];
  const walk = (d: string): string[] => readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(`${d}/${e.name}`) : e.name.endsWith('.ts') ? [`${d}/${e.name}`] : []));
  for (const f of [...walk('src/ui'), ...walk('src/client'), 'src/game.ts']) {
    readFileSync(f, 'utf8').split('\n').forEach((l, i) => { if (/(['"`])\s*x\s*\1\s*\+|\}\s*x\$\{/.test(l)) bad.push(`${f}:${i + 1}`); });
  }
  assert.deepEqual(bad, []);
  assert.equal(tx('tip:stack', { item: 'A', n: 4 }), tx('tip:stack').replace('{item}', 'A').replace('{n}', '4'));
});

test('every id the source passes to the loader has text, and every text has an entry', () => {
  const files = readFileSync('docs/world/play/text/_surfaces.json', 'utf8') && Object.values(S.entries).flatMap(placesOf).map((p) => p.slice(0, p.lastIndexOf(':')));
  const seen = new Set<string>();
  for (const f of new Set(files)) {
    for (const m of readFileSync(f, 'utf8').matchAll(/'([a-z][a-z.]*:[A-Za-z0-9_.]+)'/g)) if (S.entries[m[1]]) seen.add(m[1]);
  }
  for (const id of seen) assert.ok(hasText(id), id);
  for (const id of textIds()) assert.ok(S.entries[id], `text for ${id}, which _surfaces.json does not list`);
  // a step 5 entry the source does not read yet waits for the part that builds it (docs/rpg/DESIGN.md 0.8)
  for (const [id, e] of Object.entries(S.entries)) { const w = e as unknown as { planned?: boolean; assign: string }; assert.ok(hasText(id) || (w.planned && w.assign.startsWith('rpg-')), `no text for ${id}`); }
});

test('the loader fills slots and never gives a bare id', () => {
  assert.equal(tx('hud:dist.m', { n: 12 }), tx('hud:dist.m').replace('{n}', '12'));
  assert.equal(tx('no.such:entry'), '');
  assert.deepEqual(txLines('no.such:entry'), []);
  assert.equal(txLines('folk.housed:smith').length >= 4, true);
  assert.equal(gameName(), tx('menu:game_name', { title: GAME_TITLE.toUpperCase() }));
  assert.equal(PLACES.length, DIMS.length);
  for (const id of PLACES) assert.ok(hasText(id));
});

test('the special cases of J step 4', () => {
  // the name of the game is the one names.json gives, never written in a text file
  assert.equal(NAMES.names.find((n) => n.key === 'GAME_TITLE')?.name, GAME_TITLE);
  assert.equal(tx('menu:game_name'), '{title}');
  // a slot of tip:slot_empty comes from the slot labels, a tag from tag.name, never the bare key
  assert.ok(!tx('tip:slot_empty', { slot: tx('win:slot.head') }).includes('{'));
  assert.ok(sourceOf('#log').includes(tx('tag.name:log')));
  assert.ok(!sourceOf('#log').includes('#'));
  // every source line is joined with a comma, never a middle dot
  for (const d of ITEM_LIST) assert.ok(!sourceOf(d.key).includes('·'), d.key);
  // task titles and hints, townsfolk lines, the intro and the phase lines of the eight come from the files
  for (const q of QUESTS) { assert.equal(q.title, tx('task.title:' + q.key)); assert.equal(q.hint, tx('task.how:' + q.key)); assert.match(q.chapter, /^([IVX]+\. |After)/); }
  for (const n of NPCS) { assert.equal(n.why, tx('folk.why:' + n.key)); assert.deepEqual(n.lines, txLines('folk.housed:' + n.key)); }
  for (const m of MOB_LIST) if (m.boss) {
    assert.equal(m.boss.intro, tx('eight.intro:' + m.key));
    let i = 0;
    for (const p of m.boss.phases) if (p.say) assert.equal(p.say, tx(`eight.phase:${m.key}.${++i}`));
  }
  // every key of a state's line has a word: its hud:buff entry or the bonus's name
  for (const k of Object.keys(STYLE_INFO)) assert.ok(hasText('hud:buff.' + k) || hasText('stat:' + k));
});

test('every character the shipped text uses is a glyph of the font built at load, and is ASCII or one of four letters', () => {
  const allowed = /^[\x20-\x7eĀāīū]$/u;
  const texts: [string, string][] = [];
  for (const id of textIds()) for (const l of txLines(id)) texts.push([id, l]);
  texts.push(['menu:game_name', gameName()]);
  for (const d of ITEM_LIST) texts.push(['item ' + d.key, d.name]);
  for (const b of BLOCKS) texts.push(['block ' + b.key, b.name]);
  for (const m of MOB_LIST) texts.push(['creature ' + m.key, m.name]);
  for (const n of NPCS) texts.push(['townsperson ' + n.key, n.name]);
  for (const d of DIMS) texts.push(['place', d.name]);
  for (const b of BIOMES) texts.push(['country ' + b.key, b.name]);
  for (const m of MODIFIERS) texts.push(['modifier ' + m.key, m.name]);
  for (const r of RARITY) texts.push(['grade', r.name]);
  for (const s of Object.values(STATION_NAMES)) texts.push(['station', s]);
  for (const q of QUESTS) texts.push(['chapter', q.chapter]);
  const bad: string[] = [];
  for (const [where, s] of texts) for (const ch of s) {
    if (!allowed.test(ch)) bad.push(`${where}: U+${ch.codePointAt(0)!.toString(16).padStart(4, '0')} ${ch}`);
    else if (!TEXT.glyphs.has(ch)) bad.push(`${where}: '${ch}' is not in the font`);
  }
  assert.deepEqual([...new Set(bad)], []);
  // and the test itself catches what the font lacks
  for (const ch of ['·', '→', '✔', '➤', '×', '°']) assert.ok(!allowed.test(ch) || !TEXT.glyphs.has(ch), ch);
});
