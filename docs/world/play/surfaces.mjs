#!/usr/bin/env node
// surfaces.mjs: reads the game's source and writes text/_surfaces.json.
//
// A surface is a place where the game shows a sentence, or a phrase longer than a name. An entry is one
// string (or one list of strings) that a writer has to supply. Its id is "<surface>:<key>".
//
//   node docs/world/play/surfaces.mjs            write text/_surfaces.json and print the counts
//   node docs/world/play/surfaces.mjs --check    build it, compare with the file on disk, exit 1 if it differs
//   node docs/world/play/surfaces.mjs --root <dir> --check    the same against another copy of the game
//
// Three kinds of entry are made here.
//   1. Entries for every key in src/data (items, blocks, creatures, townsfolk, tasks, countries, places,
//      hardnesses, modifiers, grades, states, attributes). The keys are read from the source. A key that
//      ends with no entry stops the script.
//   2. Entries for sentences that are literals in the code (toasts, banners, prompts, menus, errors). Each is
//      listed below with the file it is in and the text it has now. A literal that is no longer in its file
//      stops the script: the source moved, and the list has to follow it. A literal written in several places records each in `at`.
//   3. Entries that have no text in the game yet: the sites, found things, codex subjects, townsfolk
//      situations and task lines that plan.md adds. Their keys are the constants in the PLANNED section.
//
// Since plan.md J step 4 the game reads every entry's text from the six files through src/core/text.ts, so the source
// writes the id, "<surface>:<key>", where the literal stood. An entry whose id is written in the source has its place at
// every line that writes it; the literal it replaced is the one this script still names, and stays its `now`. Where the
// source no longer gives the present text at all (a description gone from a table row), `now` is carried from the last
// _surfaces.json.
//
// No dependencies. Node 18 or later.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
// --root <dir> reads another copy of the game (a test plants a fault in a copy and expects this script to stop).
const rootArg = process.argv.indexOf('--root');
const ROOT = rootArg > 0 ? path.resolve(process.argv[rootArg + 1]) : path.resolve(HERE, '../../..');
const OUT = path.join(HERE, 'text', '_surfaces.json');
const problems = [];
const fail = (msg) => { problems.push(msg); };
const PREV = (() => { try { return JSON.parse(fs.readFileSync(OUT, 'utf8')).entries ?? {}; } catch { return {}; } })();

const cache = new Map();
// Files the game no longer has whose literals this list still names: the old web window's shell, deleted at step 6
// (docs/ui/WIRING.md 4.1). An entry of one is placed only where the source writes its id, and stops the script where none does.
const GONE = new Set(['src/ui/web/shell.ts']);
function src(rel) {
  if (GONE.has(rel)) return '';
  if (!cache.has(rel)) {
    const p = path.join(ROOT, rel);
    if (!fs.existsSync(p)) { fail(`missing source file ${rel}`); cache.set(rel, ''); }
    else cache.set(rel, fs.readFileSync(p, 'utf8'));
  }
  return cache.get(rel);
}
const lineAt = (text, index) => { let n = 1; for (let i = 0; i < index; i++) if (text.charCodeAt(i) === 10) n++; return n; };

/** Decode one JS string literal ('..', "..", `..`), or return null when the text is not exactly one. */
function lit(s) {
  s = s.trim();
  const q = s[0];
  if ((q !== "'" && q !== '"' && q !== '`') || s[s.length - 1] !== q || s.length < 2) return null;
  let out = '';
  for (let i = 1; i < s.length - 1; i++) {
    const c = s[i];
    if (c === q) return null;
    if (c === '\\') { const d = s[++i]; out += d === 'n' ? '\n' : d === 't' ? '\t' : d; } else out += c;
  }
  return out;
}
/** Split the arguments of a call. `open` is the index of its '('. Returns the argument texts and the index after ')'. */
function args(text, open) {
  const out = []; let depth = 0, start = open + 1, i = open, q = '';
  for (; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '\\') i++; else if (c === q) q = ''; continue; }
    if (c === "'" || c === '"' || c === '`') { q = c; continue; }
    if (c === '(' || c === '[' || c === '{') depth++;
    else if (c === ')' || c === ']' || c === '}') { depth--; if (depth === 0) { out.push(text.slice(start, i)); break; } }
    else if (c === ',' && depth === 1) { out.push(text.slice(start, i)); start = i + 1; }
  }
  return { list: out.map((a) => a.trim()), end: i + 1 };
}
/** Every string literal in a stretch of source, in order. */
function lits(text) {
  const out = []; const re = /'((?:[^'\\\n]|\\.)*)'|"((?:[^"\\\n]|\\.)*)"/g; let m;
  while ((m = re.exec(text))) out.push(lit(m[0]));
  return out;
}
const STR = `('(?:[^'\\\\\\n]|\\\\.)*'|"(?:[^"\\\\\\n]|\\\\.)*")`;

// ---- where the source writes an id ----
// Every quoted "<surface>:<key>" in the files the game shows text from, and the calls that stand for one (aliases).
const ID_DIRS = ['src/ui', 'src/client', 'src/sim', 'src/data', 'src/net', 'src/core', 'src/storage'], ID_FILES = ['src/game.ts', 'src/main.ts'];
const ALIASES = [[/\bgameName\(\)/g, ['menu:game_name']], [/\btx\(PLACES\[/g, ['realm:place.0', 'realm:place.1', 'realm:place.2']]];
const idAt = new Map();
{
  const files = [...ID_FILES];
  const walk = (d) => { const abs = path.join(ROOT, d); if (!fs.existsSync(abs)) return; for (const e of fs.readdirSync(abs, { withFileTypes: true })) { const q = `${d}/${e.name}`; if (e.isDirectory()) walk(q); else if (/\.ts$/.test(e.name) && !/\.d\.ts$/.test(e.name)) files.push(q); } };
  ID_DIRS.forEach(walk);
  const put = (id, at) => { const l = idAt.get(id) ?? []; if (!l.includes(at)) l.push(at); idAt.set(id, l); };
  for (const f of files) {
    const t = src(f);
    for (const m of t.matchAll(/'([a-z][a-z.]*:[A-Za-z0-9_.]+)'/g)) put(m[1], `${f}:${lineAt(t, m.index)}`);
    for (const [re, ids] of ALIASES) for (const m of t.matchAll(re)) for (const id of ids) put(id, `${f}:${lineAt(t, m.index)}`);
  }
}
/** A text an id stands in for: '' when the source writes the id (or an id) where the text was. */
const shown = (s) => (s == null || /^[a-z][a-z.]*:[A-Za-z0-9_.]+$/.test(s) ? '' : s);
/** A string literal, or a call of the loader with an id, in a table row: group 1 is the literal when it is one. */
const TXS = `(?:${STR}|tx(?:Lines)?\\('[^']*'\\))`;

// ====================================================================================================
// 1. The data tables
// ====================================================================================================
const F_ITEMS = 'src/data/items.ts', F_BLOCKS = 'src/data/blocks.ts', F_MOBS = 'src/data/mobs.ts', F_NPCS = 'src/data/npcs.ts',
  F_QUESTS = 'src/data/quests.ts', F_BIOMES = 'src/data/biomes.ts', F_DIMS = 'src/data/dims.ts', F_STATS = 'src/sim/stats.ts',
  F_RECIPES = 'src/data/recipes.ts', F_LOOT = 'src/data/loot.ts';

// ---- blocks ----
const blocks = [];   // { key, name, desc, line, use }
{
  const t = src(F_BLOCKS), a = t.indexOf('const INIT: BlockInit[] = ['), b = t.indexOf('\n];', a);
  if (a < 0 || b < 0) fail(`${F_BLOCKS}: the INIT table was not found`);
  else {
    const body = t.slice(a, b), base = lineAt(t, a);
    body.split('\n').forEach((ln, i) => {
      if (/^\s*\/\//.test(ln)) return;
      const line = base + i, found = [];
      let m;
      const helper = new RegExp(`\\b(?:rock|wood|leaf|plant|ore)\\('(\\w+)', ${STR}`, 'g');
      while ((m = helper.exec(ln))) found.push([m.index, m[1], lit(m[2])]);
      const obj = new RegExp(`key: '(\\w+)', name: ${STR}`, 'g');
      while ((m = obj.exec(ln))) found.push([m.index, m[1], lit(m[2])]);
      const flow = /\bflow\((\d)\)/g;
      while ((m = flow.exec(ln))) found.push([m.index, 'water' + m[1], 'Water']);
      const altar = new RegExp(`\\baltar\\((\\d), ${STR}`, 'g');
      while ((m = altar.exec(ln))) found.push([m.index, 'altar' + m[1], lit(m[2])]);
      if (!found.length) { if (/\S/.test(ln) && !/^const INIT/.test(ln)) fail(`${F_BLOCKS}:${line}: a line of the block table was not understood: ${ln.trim().slice(0, 70)}`); return; }
      found.sort((x, y) => x[0] - y[0]);
      const d = new RegExp(`desc: ${STR}`).exec(ln), u = /use: '(\w+)'/.exec(ln);
      for (const f of found) blocks.push({ key: f[1], name: f[2], desc: found.length === 1 && d ? lit(d[1]) : '', line, use: found.length === 1 && u ? u[1] : '' });
    });
  }
}
const blockKeys = new Set(blocks.map((b) => b.key));

// ---- items ----
const tiers = [];    // { key, name, line }
const items = [];    // { key, name, desc, line, cls }   cls: one of the classes sorted into writers below
const modifiers = [], rarities = [];
{
  const t = src(F_ITEMS); let m;
  const tr = /\{ key: '(\w+)', name: '([^']+)', mat:/g;
  while ((m = tr.exec(t))) tiers.push({ key: m[1], name: m[2], line: lineAt(t, m.index) });
  if (tiers.length < 10) fail(`${F_ITEMS}: expected ten hardnesses in TIERS, found ${tiers.length}`);
  const mr = /\{ key: '(\w+)', name: '([^']+)', stats:/g;
  while ((m = mr.exec(t))) modifiers.push({ key: m[1], name: m[2], line: lineAt(t, m.index) });
  const ra = /export const RARITY = \[([\s\S]*?)\];/.exec(t);
  if (!ra) fail(`${F_ITEMS}: RARITY was not found`);
  else { const rr = /name: '([^']+)'/g; let i = 0; while ((m = rr.exec(ra[1]))) rarities.push({ key: String(i++), name: m[1], line: lineAt(t, ra.index + ra[0].indexOf(ra[1]) + m.index) }); }

  // hand-written items: calls of mat / add / summon / acc that start a line
  const call = /^(mat|add|summon|acc)\(/gm;
  while ((m = call.exec(t))) {
    const fn = m[1], a = args(t, m.index + fn.length), ki = fn === 'summon' ? 1 : 0, key = lit(a.list[ki] ?? ''), name = lit(a.list[ki + 1] ?? '');
    const line = lineAt(t, m.index);
    if (key === null || name === null) { fail(`${F_ITEMS}:${line}: an item call was not understood`); continue; }
    let desc = '', cls = '';
    if (fn === 'mat') { desc = lit(a.list[6] ?? '') ?? ''; cls = 'material'; }
    else if (fn === 'summon') { desc = lit(a.list[7] ?? '') ?? ''; cls = 'bait'; }
    else if (fn === 'acc') { desc = lit(a.list[7] ?? '') ?? ''; cls = 'trinket'; }
    else {
      const o = a.list[3] ?? '', d = new RegExp(`desc: ${STR}`).exec(o);
      desc = d ? lit(d[1]) : '';
      cls = /weapon:/.test(o) ? 'weapon' : /armor:/.test(o) ? 'armour' : /ammoDmg:/.test(o) ? 'ammo' : /use: '(net|jar|skill_scroll|warband|sentry)'/.test(o) ? 'food' : /use: '(door|gate\d)'/.test(o) ? 'placed' : /food:|heal:|restoreMana:|buff:|use: 'recall'/.test(o) ? 'food' : '';
      if (!cls) { fail(`${F_ITEMS}:${line}: item '${key}' is of no class this script knows (tool, weapon, armour, ammunition, material, food, trinket, bait, placed)`); continue; }
    }
    items.push({ key, name, desc, line, cls });
  }
  // generated gear: the patterns the generator uses must still be in the source
  const need = (frag, what) => { const i = t.indexOf(frag); if (i < 0) fail(`${F_ITEMS}: the generator for ${what} changed (looked for ${frag})`); return i < 0 ? 0 : lineAt(t, i); };
  const lTool = need('add(`${t.key}_${suffix}`', 'tools'), lSword = need('add(`${t.key}_sword`', 'swords'), lBow = need('add(`${t.key}_bow`', 'bows'),
    lStaff = need('add(`${t.key}_staff`', 'staves'), lTotem = need('add(`${t.key}_totem`', 'totems'), lArm = need('add(`${t.key}_${st}_${slot}`', 'armour'),
    lHide = need('add(`hide_${slot}`', 'the hide pieces');
  need('if (ti >= 2) {', 'the first tier that has staves, totems and armour');
  const tool = /const TOOL[^=]*= \[(.*)\];/.exec(t), suffixes = tool ? [...tool[1].matchAll(/\['(\w+)', '\w+', '(\w+)'/g)].map((x) => [x[1], x[2]]) : [];
  if (suffixes.length !== 3) fail(`${F_ITEMS}: expected three tools in TOOL, found ${suffixes.length}`);
  const styles = [...t.matchAll(/^  (\w+): \{ set: '\w+', pieces: \['(\w+)', '(\w+)', '(\w+)'\]/gm)].map((x) => ({ key: x[1], pieces: [x[2], x[3], x[4]] }));
  if (styles.length !== 4) fail(`${F_ITEMS}: expected four ways of fighting in STYLE_INFO, found ${styles.length}`);
  const tierNames = [...t.matchAll(/names: \['([^']*)', '([^']*)', '([^']*)', '([^']*)'\]/g)];
  tiers.forEach((tier, ti) => {
    const nm = tierNames[ti] ?? [];
    for (const [suf, word] of suffixes) items.push({ key: `${tier.key}_${suf}`, name: `${tier.name} ${word}`, desc: '', line: lTool, cls: 'tool', tier: tier.key });
    items.push({ key: `${tier.key}_sword`, name: nm[1] ?? '', desc: '', line: lSword, cls: 'weapon', tier: tier.key });
    items.push({ key: `${tier.key}_bow`, name: nm[2] ?? '', desc: '', line: lBow, cls: 'weapon', tier: tier.key });
    if (ti >= 2) {
      items.push({ key: `${tier.key}_staff`, name: nm[3] ?? '', desc: '', line: lStaff, cls: 'weapon', tier: tier.key });
      items.push({ key: `${tier.key}_totem`, name: nm[4] ?? '', desc: 'Summons a minion that fights for you.', line: lTotem, cls: 'weapon', tier: tier.key });
      for (const st of styles) st.pieces.forEach((piece, slot) => items.push({ key: `${tier.key}_${st.key}_${slot}`, name: `${tier.name} ${piece}`, desc: '', line: lArm, cls: 'armour', tier: tier.key }));
    }
  });
  ['Cap', 'Vest', 'Trousers'].forEach((p, slot) => items.push({ key: `hide_${slot}`, name: `Hide ${p}`, desc: '', line: lHide, cls: 'armour' }));
}
const hidden = new Set();
{
  const t = src(F_ITEMS), h = /const HIDDEN = new Set\(\[(.*?)\]\)/.exec(t);
  if (!h) fail(`${F_ITEMS}: HIDDEN was not found`); else for (const k of lits(h[1])) hidden.add(k);
}
const itemKeys = new Set(items.map((i) => i.key));

// ---- creatures ----
const mobs = [];     // { key, name, act, hostile, line }   act: the source's way of acting for the creature
const bosses = [];   // { key, name, n, intro, introLine, says: [{ text, line }] }
{
  const t = src(F_MOBS); let m;
  const row = /^\s*\{ key: '(\w+)', name: '([^']+)', hp:.*?\bai: '(\w+)', hostile: (true|false)/gm;
  while ((m = row.exec(t))) mobs.push({ key: m[1], name: m[2], act: m[3], hostile: m[4] === 'true', line: lineAt(t, m.index) });
  for (const [re, act] of [[/\bminion\('(\w+)', '([^']+)'/g, 'minion'], [/\bnpc\('(\w+)', '([^']+)'/g, 'npc']]) while ((m = re.exec(t))) mobs.push({ key: m[1], name: m[2], act, hostile: false, line: lineAt(t, m.index) });
  const br = /\bboss\('(\w+)', '([^']+)'/g, starts = [];
  while ((m = br.exec(t))) starts.push([m.index, m[1], m[2]]);
  starts.forEach((s, i) => {
    const end = i + 1 < starts.length ? starts[i + 1][0] : t.indexOf('\n);', s[0]), body = t.slice(s[0], end);
    const n = /\bn: (\d)/.exec(body), intro = new RegExp(`intro: ${TXS}`).exec(body), says = [];
    const sr = new RegExp(`say: ${TXS}`, 'g'); let q;
    while ((q = sr.exec(body))) says.push({ text: lit(q[1] ?? '') ?? '', line: lineAt(t, s[0] + q.index) });
    if (!n || !intro) { fail(`${F_MOBS}: the script of ${s[1]} was not understood`); return; }
    bosses.push({ key: s[1], name: s[2], n: +n[1], intro: lit(intro[1] ?? '') ?? '', introLine: lineAt(t, s[0] + intro.index), says });
    mobs.push({ key: s[1], name: s[2], act: 'boss', hostile: true, line: lineAt(t, s[0]) });
  });
  if (bosses.length !== 8) fail(`${F_MOBS}: expected eight great feeders, found ${bosses.length}`);
}

// ---- townsfolk ----
const npcs = [];     // { key, mob, name, why, lines, line, need }
{
  const t = src(F_NPCS), re = new RegExp(`\\{ key: '(\\w+)', mob: '(\\w+)', name: '([^']+)', need: (\\{[^}]*\\}), why: ${TXS},\\s*\\n\\s*lines: (?:\\[(.*)\\]|txLines\\('[^']*'\\)),\\s*\\n`, 'g'); let m;
  while ((m = re.exec(t))) npcs.push({ key: m[1], mob: m[2], name: m[3], need: m[4], why: lit(m[5] ?? '') ?? '', lines: m[6] ? lits(m[6]) : [], line: lineAt(t, m.index) });
  if (npcs.length !== 8) fail(`${F_NPCS}: expected eight townsfolk, found ${npcs.length}`);
}

// ---- tasks of the Guide ----
const quests = [];   // { key, chapter, title, hint, line }
{
  const t = src(F_QUESTS), re = new RegExp(`\\{ key: '(\\w+)', chapter: ([^,]+), title: ${TXS}, hint: ${TXS}`, 'g'); let m;
  while ((m = re.exec(t))) quests.push({ key: m[1], chapter: m[2].trim(), title: lit(m[3] ?? '') ?? '', hint: lit(m[4] ?? '') ?? '', line: lineAt(t, m.index) });
  if (quests.length < 40) fail(`${F_QUESTS}: expected the tasks of the Guide, found ${quests.length}`);
}

// ---- countries, places, states, attributes ----
const biomes = [...src(F_BIOMES).matchAll(/\bb\('(\w+)', '([^']+)'/g)].map((m) => ({ key: m[1], name: m[2], line: lineAt(src(F_BIOMES), m.index) }));
if (biomes.length !== 18) fail(`${F_BIOMES}: expected eighteen countries, found ${biomes.length}`);
const dims = [...src(F_DIMS).matchAll(/\{ name: '([^']+)', hasSky/g)].map((m, i) => ({ key: String(i), name: m[1], line: lineAt(src(F_DIMS), m.index) }));
if (dims.length !== 3) fail(`${F_DIMS}: expected three places, found ${dims.length}`);
const attrs = [], buffs = [];
{
  const t = src(F_STATS), a = /export const ATTR_DESC[^{]*\{([\s\S]*?)\n\};/.exec(t), b = /export const BUFFS\b[^=]*=\s*\{([\s\S]*?)\n\};/.exec(t);
  if (!a) fail(`${F_STATS}: ATTR_DESC was not found`); else for (const m of a[1].matchAll(new RegExp(`(\\w+): ${TXS}`, 'g'))) attrs.push({ key: m[1], desc: lit(m[2] ?? '') ?? '', line: lineAt(t, a.index + a[0].indexOf(a[1]) + m.index) });
  if (!b) fail(`${F_STATS}: BUFFS was not found`); else for (const m of b[1].matchAll(/(\w+): \{ name: '([^']+)'/g)) buffs.push({ key: m[1], name: m[2], line: lineAt(t, b.index + b[0].indexOf(b[1]) + m.index) });
}
const stations = [...(/STATION_NAMES[^{]*\{([^}]*)\}/.exec(src(F_RECIPES))?.[1] ?? '').matchAll(/(\w+): '([^']+)'/g)].map((m) => ({ key: m[1], name: m[2] }));
const lootTables = [...src(F_LOOT).matchAll(/^\s+(\w+): \{ rolls:/gm)].map((m) => m[1]);

// ====================================================================================================
// Surfaces: what each is, who speaks there (plan.md H), how long a line may be, and whose assignment it is
// ====================================================================================================
// voice: label | sight | note | born | sand.   lines: [fewest, most] when an entry is a list of lines.
const SURFACES = {
  // ---- items-a ----
  'gear.desc':    { about: 'Tooltip line of a tool, weapon, piece of armour or arrow', voice: 'note', limit: 120, assign: 'items-a' },
  'mod.desc':     { about: 'Tooltip line for a modifier on a piece: what it is a fact about (6.10)', voice: 'note', limit: 90, assign: 'items-a' },
  // ---- items-b ----
  'item.desc':    { about: 'Tooltip line of a material, food, tonic, trinket, bait or placed thing', voice: 'note', limit: 120, assign: 'items-b' },
  'block.desc':   { about: 'Tooltip line of a block, shown on its item', voice: 'note', limit: 120, assign: 'items-b' },
  'rarity.desc':  { about: 'Tooltip line for a grade: what it is a fact about (6.10)', voice: 'note', limit: 90, assign: 'items-b' },
  // ---- creatures ----
  'beast.sight':  { about: 'Bestiary, first sight: what it looks like and when it is about (8.9)', voice: 'born', limit: 200, assign: 'creatures' },
  'beast.kill':   { about: 'Bestiary, first kill: what was inside it', voice: 'note', limit: 200, assign: 'creatures' },
  'beast.habit':  { about: 'Bestiary, many kills: its habit (chapter 7)', voice: 'note', limit: 200, assign: 'creatures' },
  'beast.once':   { about: 'Bestiary, one thing seen once: a fact that shows a cause, with where it was seen', voice: 'note', limit: 200, assign: 'creatures' },
  'eight.sight':  { about: 'The eight, first calling: what came up at the stone', voice: 'note', limit: 220, assign: 'creatures' },
  'eight.kill':   { about: 'The eight, first kill: what was inside it and what its remains do', voice: 'note', limit: 220, assign: 'creatures' },
  'eight.loss':   { about: 'The eight, after the first kill: what the crew saw change on the ground (4.12)', voice: 'note', limit: 220, assign: 'creatures' },
  'eight.habit':  { about: 'The eight, third kill of the kind: that another answers, and how it fights', voice: 'note', limit: 220, assign: 'creatures' },
  'eight.once':   { about: 'The eight, one thing seen once', voice: 'note', limit: 220, assign: 'creatures' },
  'eight.said':   { about: 'The eight: what householders say the animal is (4.11)', voice: 'born', limit: 160, assign: 'creatures' },
  'eight.intro':  { about: 'Banner under the name when a great feeder comes up', voice: 'sight', limit: 80, assign: 'creatures' },
  'eight.phase':  { about: 'Toast when a great feeder changes what it does', voice: 'sight', limit: 80, assign: 'creatures' },
  'eight.line':   { about: 'Lines about a great feeder that take its name: {name}', voice: 'sight', limit: 60, assign: 'creatures' },
  // ---- people ----
  'folk.why':     { about: 'What moves a townsperson in, shown on a ready bed as "<name>: <line>"', voice: 'note', limit: 70, assign: 'people' },
  'folk.meet':    { about: 'Townsperson, the first time anyone of the crew trades with them', voice: 'born', limit: 110, assign: 'people' },
  'folk.housed':  { about: 'Townsperson, ordinary lines when trade opens', voice: 'born', limit: 110, lines: [4, 6], assign: 'people' },
  'folk.stage':   { about: 'Townsperson, the first trade after a first kill of the eight; key is <who>.<n>', voice: 'born', limit: 110, lines: [1, 2], assign: 'people' },
  'folk.night':   { about: 'Townsperson, when trade opens at night with the hand on the stone', voice: 'born', limit: 110, lines: [2, 3], assign: 'people' },
  'folk.dark':    { about: 'Townsperson, on the dark night', voice: 'born', limit: 110, lines: [1, 2], assign: 'people' },
  'folk.attack':  { about: 'Townsperson, while packs or a march are at the walls', voice: 'born', limit: 110, lines: [2, 3], assign: 'people' },
  'folk.idle':    { about: 'Townsperson, said unasked when a peopl stands near and does not trade', voice: 'born', limit: 60, lines: [2, 4], assign: 'people' },
  'folk.buy':     { about: 'Townsperson, when the peopl buys', voice: 'born', limit: 70, lines: [1, 2], assign: 'people' },
  'folk.sell':    { about: 'Townsperson, when the peopl sells', voice: 'born', limit: 70, lines: [1, 2], assign: 'people' },
  'folk.short':   { about: 'Townsperson, when the peopl has too little to pay', voice: 'born', limit: 70, assign: 'people' },
  'folk.leave':   { about: 'Townsperson, on the morning the bed is broken', voice: 'born', limit: 90, assign: 'people' },
  'folk.extra':   { about: 'Lines one townsperson has and the others lack', voice: 'born', limit: 110, assign: 'people' },
  'walker.say':   { about: 'A householder on the road, met in a village at dusk', voice: 'born', limit: 110, lines: [1, 6], assign: 'people' },
  'fire.say':     { about: 'Sand-country people at their fire', voice: 'sand', limit: 110, lines: [2, 4], assign: 'people' },
  'march.say':    { about: 'Sand-country fighters on a march, shown over the head', voice: 'sand', limit: 60, lines: [3, 5], assign: 'people' },
  // ---- system ----
  'task.title':   { about: 'Journal task title', voice: 'label', limit: 34, assign: 'system' },
  'task.how':     { about: 'Journal task: how it is done and what completes it', voice: 'label', limit: 160, assign: 'system' },
  'task.said':    { about: 'Journal task from the first room on: the householders\' telling of it, what to do and what it opens', voice: 'born', limit: 130, assign: 'system' },
  'awakening.act':   { about: 'Awakening progression act label on the HUD tracker', voice: 'label', limit: 24, assign: 'system' },
  'awakening.title': { about: 'Awakening milestone title shown on the HUD tracker and completion toast', voice: 'label', limit: 34, assign: 'system' },
  'trial.tier':      { about: 'Crucible trial tier name shown in trial banners', voice: 'label', limit: 28, assign: 'system' },
  'trial.grade':     { about: 'Crucible trial clear grade label', voice: 'label', limit: 16, assign: 'system' },
  'trial.mod':       { about: 'Crucible trial combat modifier label', voice: 'label', limit: 28, assign: 'system' },
  'banner':       { about: 'Banner title in the middle of the screen', voice: 'sight', limit: 40, assign: 'system' },
  'banner.sub':   { about: 'Small line under a banner title', voice: 'sight', limit: 60, assign: 'system' },
  'toast':        { about: 'Toast at the lower left', voice: 'label', limit: 90, assign: 'system' },
  'bed':          { about: 'Answer of a bed or a room when it is checked', voice: 'label', limit: 90, assign: 'system' },
  'fall':         { about: 'Lines on the screen at a fall', voice: 'sight', limit: 60, assign: 'system' },
  'realm':        { about: 'Lines on crossing between the three places, and on loading', voice: 'sight', limit: 60, assign: 'system' },
  'country.enter': { about: 'One line the first time the crew stands in a kind of country, under its name', voice: 'sight', limit: 70, assign: 'system' },
  'prompt':       { about: 'Prompt under the crosshair', voice: 'label', limit: 48, assign: 'system' },
  'hud':          { about: 'Short words on the HUD', voice: 'label', limit: 40, assign: 'system' },
  'win':          { about: 'Titles, buttons and hints in the windows', voice: 'label', limit: 150, assign: 'system' },
  'tip':          { about: 'Lines the tooltip writes from numbers', voice: 'label', limit: 70, assign: 'system' },
  'tag.name':     { about: 'Name of a kind of ingredient, which fills {tag} in "Any {tag}"', voice: 'label', limit: 20, assign: 'system' },
  'stat':         { about: 'Name of a bonus, as "+8% <name>"', voice: 'label', limit: 26, assign: 'system' },
  'attr.desc':    { about: 'What an attribute point gives', voice: 'label', limit: 80, assign: 'system' },
  'state.desc':   { about: 'What a state of the body is, under its name in the list of states', voice: 'note', limit: 70, assign: 'system' },
  'menu':         { about: 'Title screen, pause screen and settings', voice: 'label', limit: 90, assign: 'system' },
  'key':          { about: 'What a control does, in the list of controls', voice: 'label', limit: 28, assign: 'system' },
  'error':        { about: 'What a player is told when a connection, a save or a world fails', voice: 'label', limit: 100, assign: 'system' },
  'cmd':          { about: 'Answers of the command line', voice: 'label', limit: 110, assign: 'system' },
  'chat':         { about: 'Notes the chat log adds when someone joins, leaves, takes another name or crosses to another place', voice: 'label', limit: 60, assign: 'system' },
  // ---- sites ----
  'site.sight':   { about: 'One line the first time the crew comes on a kind of site', voice: 'sight', limit: 90, assign: 'sites' },
  'codex.seen':   { about: 'Codex: what the crew saw there, or what the thing is in the hand', voice: 'note', limit: 220, assign: 'sites' },
  'codex.read':   { about: 'Codex: what a crew can work out from it, said as a guess', voice: 'note', limit: 220, assign: 'sites' },
  'codex.born':   { about: 'Codex: what householders say of it', voice: 'born', limit: 220, assign: 'sites' },
  'codex.sand':   { about: 'Codex: what the sand-country people say of it, as far as the Deserter tells it', voice: 'sand', limit: 220, assign: 'sites' },
  // ---- step 5 (docs/rpg/DESIGN.md 0.8): each surface's file, and per entry where one surface has entries in two files ----
  'harm.name':    { about: 'Name of a kind of harm (2.2)', voice: 'label', limit: 12, assign: 'rpg-harm' },
  'matter.name':  { about: 'Name of what a body is made of (2.2)', voice: 'label', limit: 14, assign: 'rpg-harm' },
  'state.name':   { about: 'Name of a state of a body, a player\'s or (m_) a creature\'s (2.3)', voice: 'label', limit: 14, assign: 'rpg-harm' },
  'state.does':   { about: 'What a player\'s state does, on the States tab (2.11)', voice: 'label', limit: 80, assign: 'rpg-harm' },
  'state.ends':   { about: 'What ends a player\'s state, on the States tab (2.11)', voice: 'label', limit: 80, assign: 'rpg-harm' },
  'beast.matter': { about: 'Bestiary: what a creature is made of and what goes through it (2.11)', voice: 'note', limit: 90, assign: 'rpg-harm' },
  'skill.name':   { about: 'Name of a node of a skill tree (1.2)', voice: 'label', limit: 22, assign: 'rpg-skills' },
  'skill.does':   { about: 'What a node does, with its numbers as slots (1.9)', voice: 'label', limit: 96, assign: 'rpg-skills' },
  'skill.tree':   { about: 'Name of a tree (1.1)', voice: 'label', limit: 14, assign: 'rpg-skills' },
  'skill.ui':     { about: 'Words of the Practice tab (1.10)', voice: 'label', limit: 40, assign: 'rpg-skills' },
  'rework.ui':    { about: 'Words of the bench window (3.9)', voice: 'label', limit: 48, assign: 'rpg-gear' },
  'old.note':     { about: 'An arrival\'s working note on a named old thing, in its tooltip (4.8)', voice: 'note', limit: 90, lines: [2, 3], assign: 'rpg-gear' },
  'ask.title':    { about: 'Journal, Asked: what an ask is, as a label (5.8)', voice: 'label', limit: 48, assign: 'rpg-asks' },
  'ask.said':     { about: 'Journal, Asked: the asker\'s own sentence (5.8)', voice: 'born', limit: 140, assign: 'rpg-asks' },
  'ask.met':      { about: 'The asker\'s line when an ask is paid (5.8)', voice: 'born', limit: 120, assign: 'rpg-asks' },
  'ask.ui':       { about: 'Words of the Asked list and the shop\'s give button (5.9)', voice: 'label', limit: 40, assign: 'rpg-asks' },
  'standing.notch': { about: 'What a notch of standing opens, on the Standing tab (6.10)', voice: 'label', limit: 30, assign: 'rpg-standing' },
  'standing.rise': { about: 'What raises standing with a people, a line each (6.10)', voice: 'label', limit: 60, lines: [5, 7], assign: 'rpg-standing' },
  'standing.fall': { about: 'What lowers standing with a people, a line each (6.10)', voice: 'label', limit: 60, lines: [5, 7], assign: 'rpg-standing' },
  'folk.loose':   { about: 'Townsperson at householder notch 3: what a killing let loose; key is <who>.<n> (6.2)', voice: 'born', limit: 140, assign: 'rpg-standing' },
  'fire.tell':    { about: 'Sand-country people at notch 5: their telling of a kind of stone (6.2)', voice: 'sand', limit: 160, assign: 'rpg-standing' },
  'eight.born':   { about: 'The eight, bestiary step born: what householders saw that killing let loose (0.9)', voice: 'born', limit: 200, assign: 'rpg-standing' },
  'fire.ui':      { about: 'The three buttons of a fire\'s window (6.10)', voice: 'label', limit: 40, assign: 'rpg-standing' },
  'elder.up':     { about: 'Under the compass when an older animal\'s bar first shows (8.8)', voice: 'sight', limit: 80, assign: 'rpg-elders' },
  'folk.elder':   { about: 'The wayfinder\'s telling of an older animal, for the bounty ask (8.8)', voice: 'born', limit: 140, assign: 'rpg-elders' },
  'map.ui':       { about: 'Words of the map (10.8)', voice: 'label', limit: 40, assign: 'rpg-map' },
  'mark.name':    { about: 'Name of a kind of mark on the map (10.8)', voice: 'label', limit: 12, assign: 'rpg-map' },
  'folk.unsupplied': { about: 'Townsperson the morning after a night their hearth was not supplied (7.8)', voice: 'born', limit: 120, assign: 'rpg-turn' },
  'folk.draw':    { about: 'The wayfinder, when what draws stands near the beds (7.5)', voice: 'born', limit: 120, assign: 'rpg-turn' },
  'folk.sit':     { about: 'Townsperson who sits at a great stone; key is <who>.<asked|dusk|held|dark> (11.8)', voice: 'born', limit: 120, assign: 'rpg-stones' },
  'stone.ui':     { about: 'Words of the sit list, the charge and the held-stone strip (11.8)', voice: 'label', limit: 48, assign: 'rpg-stones' },
  // ---- step 6 (docs/ui/WIRING.md 1.8): the words of the drawn interface, one file to each builder. A lane adds its own
  // surface here, in its own block, and its entries in its block below ----
  'ui.core':      { about: 'Words of the drawn pack, HUD and tooltips (docs/ui/WIRING.md 6.1)', voice: 'label', limit: 48, assign: 'ui-core' },
  // -- lane benches (ui-benches): surfaces here
  'ui.benches':   { about: 'Words of the drawn chest, furnaces, stations, benches, shop and fire (docs/ui/WIRING.md 6.2)', voice: 'label', limit: 64, assign: 'ui-benches' },
  // -- lane books (ui-books): surfaces here
  'ui.books':     { about: 'Words of the drawn journal, Known and the skill tree (docs/ui/WIRING.md 6.2, lane books)', voice: 'label', limit: 60, assign: 'ui-books' },
  // -- lane crew (ui-crew): surfaces here
  'ui.crew':      { about: 'Words of the drawn map, chat and roster (docs/ui/WIRING.md 6.2, crew)', voice: 'label', limit: 48, assign: 'ui-crew' },
  // -- lane menus (ui-menus): surfaces here
  'ui.menus':     { about: 'Words of the drawn title, world list, join, pause, settings, controls and fall (docs/ui/WIRING.md 6.2, lane D)', voice: 'label', limit: 60, assign: 'ui-menus' },
};
/** The file each step 5 entry is written in where its surface is shared with step 4 or another part (0.8). */
const RPG_ASSIGN = new Map();

const entries = new Map();
const covered = new Set();   // "kind:key" for every key of src/data that some entry needs
function add(surface, key, o = {}) {
  const s = SURFACES[surface];
  if (!s) { fail(`surface '${surface}' is not in SURFACES`); return; }
  const id = `${surface}:${key}`;
  if (entries.has(id)) { fail(`entry ${id} is made twice`); return; }
  // where the source writes the id, that is the entry's place; otherwise the literal's, which must still be there
  const ids = idAt.get(id);
  let file = o.file ?? null, line = o.line ?? null, at = o.at;
  if (ids?.length) {
    const own = ids.find((a) => a.startsWith(file + ':')) ?? ids[0], i = own.lastIndexOf(':');
    file = own.slice(0, i); line = +own.slice(i + 1); at = ids.length > 1 ? ids : undefined;
  } else if (o.missing) { fail(o.missing); }
  const now = o.now || (o.planned ? '' : PREV[id]?.now ?? '');
  const e = { surface, key, needs: o.needs ?? [], file, line, now, voice: o.voice ?? s.voice, limit: o.limit ?? s.limit, assign: RPG_ASSIGN.get(id) ?? o.assign ?? s.assign };
  const lines = o.lines ?? s.lines;
  if (lines) e.lines = lines;
  const slots = o.slots ?? [...new Set(e.now.match(/\{[a-z_]+\}/g) ?? [])];
  if (slots.length) e.slots = slots;
  if (o.note) e.note = o.note;
  if (o.planned && !ids?.length) e.planned = true;
  if (o.empty) e.empty = true;
  if (o.must) e.must = o.must;
  if (at) e.at = at;
  entries.set(id, e);
  for (const n of e.needs) covered.add(n);
}

// ====================================================================================================
// 3. PLANNED: keys that plan.md adds and the game does not have yet
// ====================================================================================================
// New blocks and items (plan.md A, G) not yet in src/data. The names shown are proposals for names.json, which is where
// a name is fixed. Empty since plan.md J step 3: the eight blocks and two items of A.2 are in the tables.
const PLANNED_BLOCKS = [];
const PLANNED_ITEMS = [];
// What the things of A.2 are, for the writers: the tables say nothing of where they are found.
const FOUND = {
  salt_crust: 'the white floor of a clean salt pan at the shore (3.2 beach)',
  snow_prints: 'a print in snow; a run of them begins in clean snow (3.2 tundra)',
  ash_glass: 'the floor under a sand-country fire; a token is a piece of it (5.3)',
  great_fire: 'the one fire of a sand-country place, burning day and night (3.2 desert)',
  charred_planks: 'a hearth floor burned black in some villages of the dry grass (3.2 savanna)',
  rough_block: 'a block cut free in a quarry and dressed on one face only (3.2 crags)',
  ward_core: 'a ward core cut on another world, found under an old hearthstone (6.11)',
  cairn_base: 'the dressed stone of the base under the eighth kind of stone; it looks broken once boss:8 is set (4.10)',
  cutter_saw: 'a two-handled steel saw from another world, found at the bottom of a shaft sunk to the floor (6.11)',
  pot_crystal: 'a single crystal in the shape of the inside of a jar: a store where the salt failed and nothing found the lees (6.11)',
};
// Sites: the thirteen structures the generator builds, and the ones plan.md A adds.
const SITES_BUILT = ['village', 'ruin', 'dungeon', 'cache1', 'cache2', 'arena1', 'arena2', 'arena3', 'arena4', 'arena5', 'arena6', 'arena7', 'arena8'];
const SITES_NEW = ['crossing', 'pan', 'fold', 'lone_tree', 'prints', 'fire_ring', 'burned_hearths', 'tree_floor', 'quarry', 'column', 'lamp_row', 'stump', 'shaft', 'hearth'];
// Codex subjects other than creatures and the eight (plan.md D): key and the steps each has.
const SBR = ['seen', 'read'], SBRB = ['seen', 'read', 'born'], ALL4 = ['seen', 'read', 'born', 'sand'];
const CODEX = [
  // the three places
  ['place:0', SBRB], ['place:1', SBRB], ['place:2', SBR],
  // sites
  ['site:village', SBRB], ['site:ruin', ALL4], ['site:dungeon', ALL4], ['site:cache1', SBR], ['site:cache2', SBR],
  ['site:arena1', ALL4], ['site:arena2', ALL4], ['site:arena3', SBR], ['site:arena4', SBR], ['site:arena5', SBR], ['site:arena6', SBR], ['site:arena7', SBRB], ['site:arena8', ALL4],
  ['site:crossing', SBR], ['site:pan', SBR], ['site:fold', SBR], ['site:lone_tree', SBR], ['site:prints', SBR], ['site:fire_ring', ALL4], ['site:burned_hearths', ['seen', 'born', 'sand']],
  ['site:tree_floor', SBR], ['site:quarry', SBR], ['site:column', SBR], ['site:lamp_row', SBR], ['site:stump', SBR], ['site:shaft', SBR], ['site:hearth', SBRB],
  // matter that is no hardness
  ['matter:gold', SBR], ['matter:lees', ALL4], ['matter:crystal', ALL4], ['matter:salt', SBR], ['matter:remains', ALL4], ['matter:great_remains', ALL4],
  // the peoples
  ['people:householders', ['seen', 'read', 'sand']], ['people:sand', ALL4], ['people:peopls', ['read', 'born', 'sand']],
  // old things
  ['old:cutter_saw', SBR], ['old:ward_core', SBR], ['old:pot_crystal', SBR], ['old:made_bait', ALL4], ['old:old_bed', SBRB], ['old:recall_stone', SBRB], ['old:token', ['seen', 'read', 'sand']],
  // the ground: what a crew knows of how this ground works (1.10)
  ['ground:floor', SBR], ['ground:set', SBR], ['ground:way', ALL4], ['ground:light', SBR], ['ground:moon', SBRB], ['ground:ward', ALL4], ['ground:hosts', ALL4], ['ground:mouth', SBRB],
  // step 5 (docs/rpg/DESIGN.md 0.9)
  ['ground:rework', ['seen']], ['ground:settle', ['seen']],
  ['old:hunter_harness', ['seen']], ['old:long_pike', ['seen']], ['old:stone_staff', ['seen']], ['old:flier_net', ['seen']], ['old:lees_jar', ['seen']],
  ['site:sand_store', ['seen', 'sand']], ['site:sea_store', ['seen']], ['site:mud_store', ['seen']], ['site:quarry_store', ['seen']], ['site:air_store', ['seen']],
  ['block:fitted_stone', ['seen']], ['ground:draw', ['seen']], ['ground:held', ['seen']], ['ground:grown', ['seen']],
];
// Hardnesses that householders dispute (6.2): these have a born step.
const MATERIAL_BORN = new Set(['lumenite', 'cinder', 'umbrite']);
// The first stage of the eight each townsperson can speak of: the one after the kill that brought them, or 1.
const STAGE_FROM = { wayfinder: 1, provisioner: 1, smith: 1, apothecary: 2, tinker: 2, runescribe: 1, beastcaller: 4, deserter: 3 };
// Tasks that are the cutter's own trade and need no telling (1.6 The Guide): everything before the first room.
const FIRST_TOLD = 'house';
// Creatures no householder has watched from a hearth (hollow, islands, sealed stores, beside the eight): their first sight is a crew's note.
const SIGHT_BY_CREW = new Set(['stonegnawer', 'cave_skitter', 'rustbound', 'sporeling', 'mycelid_knight', 'umbral_moth', 'glowmaw', 'rift_ray', 'shardling', 'aether_wisp', 'sproutling', 'dune_mite',
  'm_thornling', 'm_wisp', 'm_brazier', 'm_shade', 'm_mycelid', 'm_zephyr', 'm_shardling', 'm_moon', 'm_cairn']);

// ====================================================================================================
// Entries from the data tables
// ====================================================================================================
// ---- blocks: one entry for each block a player can hold or look up; states of one block share an entry ----
const BLOCK_STATE = { furnace_lit: 'furnace', berry_bush_empty: 'berry_bush', hollow_portal: 'hollow_frame', rift_portal: 'rift_frame' };
for (let n = 1; n <= 7; n++) BLOCK_STATE['water' + n] = 'water';
// A state plan.md adds (C, row 17). It shares the entry of its block once the block table has it.
const PLANNED_STATES = { guest_bed_held: 'guest_bed' };
for (const [k, v] of Object.entries(PLANNED_STATES)) if (blockKeys.has(k)) BLOCK_STATE[k] = v;
const DOORS = ['door_x', 'door_z', 'door_x_open', 'door_z_open'];
const NEVER_SHOWN = new Map([['block:air', 'air is never named or described']]);
for (const b of blocks) {
  if (b.key === 'air' || BLOCK_STATE[b.key] || DOORS.includes(b.key)) continue;
  const needs = ['block:' + b.key, ...Object.entries(BLOCK_STATE).filter(([, v]) => v === b.key).map(([k]) => 'block:' + k)];
  if (!hidden.has(b.key)) needs.push('item:' + b.key);
  const st = stations.find((s) => s.key === b.use || (s.key === 'tinker' && b.key === 'tinker_bench'));
  if (st) needs.push('station:' + st.key);
  add('block.desc', b.key, { needs, file: F_BLOCKS, line: b.line, now: b.desc, note: FOUND[b.key] });
}
for (const [k, why] of PLANNED_BLOCKS) add('block.desc', k, { planned: true, note: why });
for (const k of Object.keys(BLOCK_STATE)) if (!blockKeys.has(k)) fail(`${F_BLOCKS}: the block state '${k}' this script folds into another block is gone`);
for (const k of DOORS) if (!blockKeys.has(k)) fail(`${F_BLOCKS}: the door block '${k}' is gone`);

// ---- items ----
for (const it of items) {
  const surface = it.cls === 'tool' || it.cls === 'weapon' || it.cls === 'armour' || it.cls === 'ammo' ? 'gear.desc' : 'item.desc';
  const needs = ['item:' + it.key];
  if (it.key === 'door') for (const d of DOORS) needs.push('block:' + d);
  add(surface, it.key, { needs, file: F_ITEMS, line: it.line, now: it.desc, note: it.tier ? `made by the generator; hardness ${it.tier}` : FOUND[it.key] });
}
for (const [k, surface, why] of PLANNED_ITEMS) add(surface, k, { planned: true, note: why });
if (!stations.some((s) => s.key === 'hand')) fail(`${F_RECIPES}: the station 'hand' is gone`);
for (const m of modifiers) add('mod.desc', m.key, { needs: ['mod:' + m.key], file: F_ITEMS, line: m.line });
for (const r of rarities) add('rarity.desc', r.key, { needs: ['rarity:' + r.key], file: F_ITEMS, line: r.line, note: `the grade shown as ${r.name}` });

// ---- creatures ----
const npcMobs = new Set(npcs.map((n) => n.mob));
for (const m of mobs) {
  if (m.act === 'boss') continue;
  // the householder on the road (plan C row 18) is a body of no townsperson: its lines are walker.say
  if (m.act === 'npc') { if (!npcMobs.has(m.key) && m.key !== 'n_walker') fail(`${F_MOBS}:${m.line}: the townsperson body '${m.key}' belongs to nobody in ${F_NPCS}`); continue; }
  // the older animals have their two steps among step 5's entries (docs/rpg/DESIGN.md 0.9)
  if (m.key.startsWith('elder_')) continue;
  if (!['passive', 'fish', 'melee', 'ranged', 'hopper', 'flyer', 'minion'].includes(m.act)) { fail(`${F_MOBS}:${m.line}: creature '${m.key}' has a way of acting ('${m.act}') this script does not know`); continue; }
  const needs = ['mob:' + m.key];
  add('beast.sight', m.key, { needs, file: F_MOBS, line: m.line, voice: SIGHT_BY_CREW.has(m.key) ? 'note' : 'born' });
  for (const step of ['kill', 'habit', 'once']) add('beast.' + step, m.key, { needs, file: F_MOBS, line: m.line });
}
for (const b of bosses) {
  const needs = ['mob:' + b.key, 'boss:' + b.n];
  for (const step of ['sight', 'kill', 'loss', 'habit', 'once', 'said']) add('eight.' + step, b.key, { needs, file: F_MOBS, line: b.introLine });
  add('eight.intro', b.key, { needs, file: F_MOBS, line: b.introLine, now: b.intro });
  b.says.forEach((s, i) => add('eight.phase', `${b.key}.${i + 1}`, { needs, file: F_MOBS, line: s.line, now: s.text }));
}

// ---- townsfolk ----
for (const n of npcs) {
  const needs = ['npc:' + n.key, 'mob:' + n.mob], voice = n.key === 'deserter' ? 'sand' : undefined;   // the Deserter is a sand-country man (5.5)
  add('folk.why', n.key, { needs, file: F_NPCS, line: n.line, now: n.why, note: `the game's condition: need ${n.need}` });
  add('folk.meet', n.key, { needs, voice, planned: true, must: ['peopl'], note: 'the townsperson calls the player peopl to the face (1.5, 8.10)' });
  add('folk.housed', n.key, { needs, voice, file: F_NPCS, line: n.line + 1, now: n.lines.join(' | ') });
  const from = STAGE_FROM[n.key];
  if (!from) { fail(`${F_NPCS}:${n.line}: townsperson '${n.key}' has no first stage in STAGE_FROM`); continue; }
  for (let s = from; s <= 8; s++) add('folk.stage', `${n.key}.${s}`, { needs: [...needs, 'boss:' + s], voice, planned: true });
  for (const sit of ['night', 'dark', 'attack', 'idle', 'buy', 'sell', 'short', 'leave']) add('folk.' + sit, n.key, { needs, voice, planned: true });
}
add('folk.extra', 'wayfinder.moon_tonight', { needs: ['npc:wayfinder', 'event:moon'], file: 'src/ui/play/shop.ts', ...find('src/ui/play/shop.ts', 'Amāvassa is tonight. The Chandasāvak carry the slivers.') });
add('folk.extra', 'wayfinder.moon_in', { needs: ['npc:wayfinder', 'event:moon'], file: 'src/ui/play/shop.ts', ...find('src/ui/play/shop.ts', 'Amāvassa is in ${moon} night', 'Amāvassa is in {n} night(s).'), note: 'two forms are needed: one night, and {n} nights' });
add('folk.extra', 'wayfinder.moon_in_one', { needs: ['npc:wayfinder', 'event:moon'], planned: true, note: 'the form for one night' });
add('folk.extra', 'wayfinder.next', { needs: ['npc:wayfinder'], file: 'src/ui/play/shop.ts', ...find('src/ui/play/shop.ts', "'Next: '", 'Next: {said}'), limit: 20, note: 'what comes before the telling of the next task; {said} is the task.said line, and the text may be {said} alone' });
add('folk.extra', 'deserter.burrower', { needs: ['npc:deserter', 'boss:2'], voice: 'sand', planned: true, note: 'said once: what was in the body of the burrower when the crew boiled it down (4.4)' });
add('walker.say', 'dusk', { planned: true, lines: [4, 6], needs: ['mob:n_walker'] });
add('walker.say', 'dark', { planned: true, lines: [1, 2], needs: ['mob:n_walker', 'event:moon'] });
add('walker.say', 'raid', { planned: true, lines: [1, 2], needs: ['mob:n_walker', 'event:raid'] });
for (const k of ['before', 'after', 'night', 'struck', 'fuel']) add('fire.say', k, { planned: true, note: { before: 'by day, before boss:2 is set', after: 'by day, once boss:2 is set', night: 'at night inside the light', struck: 'when a peopl strikes one of them or breaks a piece of the place', fuel: 'when a peopl sets timber or coal down inside the ring' }[k] });
add('march.say', 'march', { planned: true, needs: ['event:ashen'] });
add('march.say', 'beaten', { planned: true, needs: ['event:ashen'], lines: [2, 3] });

// ---- tasks ----
{
  let told = false;
  for (const q of quests) {
    if (q.key === FIRST_TOLD) told = true;
    const needs = ['quest:' + q.key];
    add('task.title', q.key, { needs, file: F_QUESTS, line: q.line, now: q.title });
    add('task.how', q.key, { needs, file: F_QUESTS, line: q.line, now: q.hint });
    if (told) add('task.said', q.key, { needs, planned: true });
  }
  if (!told) fail(`${F_QUESTS}: the task '${FIRST_TOLD}', where the householders' telling begins, is gone`);
}

// ---- countries, places, hardnesses, states, attributes ----
for (const b of biomes) {
  const needs = ['biome:' + b.key];
  add('country.enter', b.key, { needs, file: F_BIOMES, line: b.line, planned: true });
  add('codex.seen', 'country:' + b.key, { needs, planned: true });
  add('codex.read', 'country:' + b.key, { needs, planned: true });
}
for (const t of tiers) {
  const needs = ['tier:' + t.key];
  add('codex.seen', 'material:' + t.key, { needs, file: F_ITEMS, line: t.line, planned: true });
  add('codex.read', 'material:' + t.key, { needs, planned: true });
  if (MATERIAL_BORN.has(t.key)) add('codex.born', 'material:' + t.key, { needs, planned: true });
}
for (const a of attrs) add('attr.desc', a.key, { needs: ['attr:' + a.key], file: F_STATS, line: a.line, now: a.desc });
for (const b of buffs) add('state.desc', b.key, { needs: ['buff:' + b.key], file: F_STATS, line: b.line, planned: true });
for (const s of SITES_BUILT) add('site.sight', s, { needs: ['site:' + s], planned: true });
for (const s of SITES_NEW) add('site.sight', s, { needs: ['site:' + s], planned: true });
for (const [key, steps] of CODEX) {
  const needs = [];
  const m = /^place:(\d)$/.exec(key);
  if (m) needs.push('dim:' + m[1]);
  for (const st of steps) add('codex.' + st, key, { needs, planned: true });
}
// ---- step 5: every entry of the Text headings of docs/rpg/DESIGN.md, in the file of its part (0.8) ----
/** The core's words of step 6 (ui-core.json), and the slots of those that take any. */
const UI_CORE = ['small', 'sell_again', 'sells_for', 'sells_stack', 'pack', 'body', 'states', 'making', 'skills', 'lees', 'trash', 'trash_does', 'trash_kept', 'level', 'practice', 'practice_to',
  'no_states', 'states_more', 'lay_out', 'make', 'not_read_here', 'patterns_of', 'fitted_can', 'fitted_cannot', 'trade', 'speak', 'of',
  'feeders', 'whole_set', 'by_hand', 'patterns', 'patterns_by_hand', 'buff_def', 'buff_heal', 'buff_speed', 'buff_ends', 'coord_x', 'coord_y', 'coord_z', 'note_more', 'pickup_short',
  'lo_set', 'lo_wing', 'lo_echo', 'lo_art', 'lo_none', 'lo_no_set', 'lo_no_arm',
  'lo_none_wing', 'lo_none_echo', 'lo_none_arm',
  'lo_set_empty', 'lo_wing_empty', 'lo_echo_empty', 'lo_arm_empty',
  'lo_set.skydancer', 'lo_set.stormcaller', 'lo_set.duelist', 'lo_set.crucible', 'lo_set.hide',
  'lo_set_part', 'lo_set_active', 'lo_set_need',
  'lo_tier_name', 'lo_tiered',
  'lo_wing_fly', 'lo_wing_short', 'lo_wing_hover', 'lo_wing_glide',
  'lo_echo_short.wisp_lantern_echo', 'lo_echo_short.spore_sprite_echo', 'lo_echo_short.storm_owl_echo',
  'lo_echo_short.prism_seraph_echo', 'lo_echo_short.cleft_moon_echo',
  'lo_echo_pulse', 'lo_echo_dmg', 'lo_echo_chain', 'lo_echo_heal', 'lo_echo_arm', 'lo_echo_res',
  'lo_el.ember', 'lo_el.storm', 'lo_el.rift', 'lo_el.frost', 'lo_el.plain',
  'lo_wpn_el', 'lo_art_line', 'lo_art_stats',
  'hart.ember_draw', 'hart.dim_sheath', 'hart.spore_throw', 'hart.soul_guillotine', 'hart.vine_vault',
  'hart.mirror_ambush', 'hart.bloom_ring', 'hart.constellation', 'hart.prism_rail', 'hart.meteor_joust',
  'hart.crescent_sunder', 'hart.tectonic_shatter', 'hart.briar_eruption', 'hart.solar_whirl', 'hart.abyssal_reel',
  'hart.cinder_cluster', 'hart.arrow_rain', 'hart.comet_barrage', 'hart.tailwind_jump', 'hart.nova_collapse',
  'hart.pack_execute', 'hart.shrapnel_spiral', 'hart.guard_lunge', 'hart.pierce_shot', 'hart.arcane_pulse',
  'buff_crit', 'buff_hp', 'buff_arm', 'buff_dmg',
  'flask_does.flask_resonance', 'flask_does.flask_gale', 'flask_does.flask_aegis',
  'flask_does.flask_crit', 'flask_does.flask_starlight', 'flask_does.flask_voidward',
  'wev.blood_eclipse', 'wev.solar_flare', 'wev.astral_convergence',
  'wev.tag.blood_eclipse', 'wev.tag.solar_flare', 'wev.tag.astral_convergence', 'boss_stagger',
  'wx.rain', 'wx.storm', 'wx.blizzard', 'wx.ashfall', 'wx.rift_squall', 'wx.dust_squall', 'wx.petal_drift',
  'wx_s.rain', 'wx_s.storm', 'wx_s.blizzard', 'wx_s.ashfall', 'wx_s.rift_squall', 'wx_s.dust_squall', 'wx_s.petal_drift',
  'cb.parry', 'cb.dodge', 'cb.stagger', 'cb.resonance',
  'cb_s.parry', 'cb_s.dodge', 'cb_s.stagger', 'cb_s.resonance',
  'vic_story_boss', 'vic_domain_boss', 'vic_trial_clear', 'vic_aura',
  'vic_boss_meta', 'vic_trial_meta', 'vic_trial_reward', 'vic_trial_reward_items',
  'pin_head', 'pin_ready',
  'cmp_v.upgrade', 'cmp_v.sidegrade', 'cmp_v.downgrade', 'cmp_v.equipped', 'cmp_v.new',
  'cmp_s.atk', 'cmp_s.dps', 'cmp_s.def', 'cmp_s.crit', 'cmp_s.spd', 'cmp_s.hp', 'cmp_s.mana', 'cmp_s.flight', 'cmp_s.res', 'cmp_s.dmg',
  'bf_t.aura', 'bf_t.town', 'bf_t.wing', 'bf_t.mount', 'bf_t.relic',
  'bf_n.aura', 'bf_n.town', 'bf_n.wing', 'bf_n.mount', 'bf_n.relic',
  'bf_l.aura', 'bf_l.town', 'bf_l.wing', 'bf_l.mount', 'bf_l.relic',
  'tac_p1', 'tac_p2', 'tac_p3', 'tac_break', 'tac_wave',
  'tac_wev.blood_eclipse', 'tac_wev.solar_flare', 'tac_wev.astral_convergence',
  'cf_s.all', 'cf_s.ready', 'cf_s.weapons', 'cf_s.armor', 'cf_s.mobility', 'cf_s.consumables', 'cf_s.materials',
  'cf_n.all', 'cf_n.ready', 'cf_n.weapons', 'cf_n.armor', 'cf_n.mobility', 'cf_n.consumables', 'cf_n.materials',
  'cr_t.parry', 'cr_t.flask', 'cr_t.mount', 'cr_t.echo',
  'cr_n.parry', 'cr_n.flask', 'cr_n.mount', 'cr_n.echo',
  'cr_s.act', 'cr_s.on', 'cr_s.hit'];
const UI_CORE_SLOTS = { feeders: ['{n}'], states_more: ['{n}'], buff_def: ['{n}'], buff_heal: ['{n}'], buff_speed: ['{n}'], buff_crit: ['{n}'], buff_hp: ['{n}'], buff_arm: ['{n}'], buff_dmg: ['{n}'], sells_for: ['{price}'], sells_stack: ['{price}', '{total}'], level: ['{n}'], practice_to: ['{xp}', '{need}', '{n}'], patterns_of: ['{station}'], of: ['{n}', '{of}'], coord_x: ['{n}'], coord_y: ['{n}'], coord_z: ['{n}'], pickup_short: ['{n}', '{item}'],
  lo_set_part: ['{n}', '{name}'], lo_set_active: ['{name}'], lo_set_need: ['{bonus}'],
  lo_tier_name: ['{tier}', '{name}'], lo_tiered: ['{name}', '{tier}'],
  lo_wing_fly: ['{sec}', '{spd}'], lo_wing_short: ['{tier}', '{sec}'],
  lo_echo_pulse: ['{sec}', '{range}'], lo_echo_dmg: ['{n}'], lo_echo_chain: ['{n}'], lo_echo_heal: ['{n}'], lo_echo_arm: ['{n}'], lo_echo_res: ['{n}'],
  lo_wpn_el: ['{el}'], lo_art_line: ['{art}'], lo_art_stats: ['{mul}', '{cd}', '{cost}'],
  vic_aura: ['{aura}'], vic_boss_meta: ['{n}', '{time}'], vic_trial_meta: ['{waves}', '{time}'],
  vic_trial_reward: ['{coins}', '{xp}'], vic_trial_reward_items: ['{coins}', '{xp}', '{n}'],
  'bf_l.aura': ['{n}'], 'bf_l.relic': ['{n}'], tac_wave: ['{n}', '{of}'] };
/** The benches lane's words of step 6 (ui-benches.json), and the slots of those that take any. */
const UI_BENCHES = ['sort_pack', 'sort_chest', 'works', 'from', 'secs', 'only_bed', 'no_ore', 'needs_fuel', 'built_in', 'hollow', 'hollow_tip',
  'bed_lit', 'bed_cold', 'bed_heats', 'fuel_for', 'no_fire', 'fuel_below',
  'station_patterns', 'nothing_joins', 'pieces_short', 'n_short', 'one_short', 'ready_to_join', 'no_join', 'second_short', 'lay_two', 'left',
  'buy', 'sell', 'asked', 'sit', 'title_buy', 'title_sell', 'title_asked', 'title_sit', 'price_each', 'price_lot', 'price_short', 'none_sold', 'no_stone', 'metres', 'ask_where', 'ask_how', 'ask_short', 'coin_of', 'fuel_carried', 'fuel_short', 'by_night', 'by_day', 'no_walker', 'nothing_yet', 'buy_one', 'buy_ten', 'buy_back', 'pack_sells', 'sit_there', 'sit_tonight', 'trade', 'shift', 'pays', 'open_too', 'stash_none', 'needs_grid',
  'tab_rework', 'tab_temper', 'temper_btn', 'temper_empty', 'temper_hint', 'temper_max', 'temper_dmg', 'temper_crit', 'temper_res', 'temper_cap', 'temper_cap_next', 'temper_need', 'temper_short', 'temper_ready'];
const UI_BENCHES_SLOTS = { from: ['{item}'], secs: ['{n}'], only_bed: ['{item}'], no_ore: ['{item}'], bed_lit: ['{n}'], fuel_for: ['{time}'],
  station_patterns: ['{station}'], pieces_short: ['{n}'], n_short: ['{n}', '{item}'], one_short: ['{item}'], ready_to_join: ['{item}'], left: ['{n}'],
  title_buy: ['{name}'], title_sell: ['{name}'], title_asked: ['{name}'], title_sit: ['{name}'], price_each: ['{price}'], price_lot: ['{price}'], price_short: ['{price}', '{have}'], metres: ['{n}'], ask_where: ['{x}', '{z}'], ask_short: ['{n}', '{name}'], coin_of: ['{name}'], fuel_carried: ['{n}'], fuel_short: ['{n}'], pays: ['{price}'], open_too: ['{name}'], needs_grid: ['{n}', '{item}', '{pack}', '{grid}'],
  temper_cap: ['{name}'], temper_cap_next: ['{name}'], temper_need: ['{have}', '{need}'], temper_short: ['{n}'] };
/** Lane books' words of step 6 (ui-books.json), each with the slots it takes. */
const UI_BOOKS = {
  'sk_kind.square': [], 'sk_kind.cut': [], 'sk_kind.spike': [], 'sk_tip.square': ['{tree}'], 'sk_tip.cut': ['{tree}'], 'sk_tip.spike': ['{tree}'],
  sk_full: [], sk_opens: ['{n}'], sk_first: [], sk_opened: ['{n}'], sk_rank: ['{kind}', '{n}', '{of}'], sk_rank_tip: ['{n}', '{of}'],
  sk_tab: ['{name}', '{n}'], sk_tab_you: ['{name}', '{n}'], sk_to_spend: ['{n}'], sk_back: ['{n}'], sk_read_only: ['{name}'],
  m_away: ['{n}', '{direction}'], where_named: ['{place}', '{way}'], gives: ['{n}'], 'for': ['{name}'], pays: ['{pay}'], give_at: ['{name}'], paid_at: ['{name}'], away: [], level_job: ['{n}', '{job}'], not_here: [], tonight_stone: ['{stone}', '{sitter}'], asked: [], standing: [], crew: [], open: ['{n}'], tonight: [], raised: [], lowered: [], opens: [], level: [], worn: [], worn_none: [], skills: [], tree_ranks: ['{tree}', '{n}'], tree_ranks_1: ['{tree}'],
  'more_1': [], 'more_n': ['{n}'], 'not_met': [], 'not_found': [], 'more_above': [], 'more_below': [], 'found': [], 'sort': [], 'sort_1': [], 'sort_2': [], 'killed': [], 'day': ['{n}'], 'back_1': [], 'back_n': ['{n}'], 'drops': [], 'remains_tip': [], 'site.ruinNest': [], 'site.swampMud': [], 'site.mudStore': [], 'site.storeRoom': [], 'site.vault': [], 'site.columnTop': [], 'site.oldStand': [], 'site.roost': [], 'site.raySpot': [], 'site.stump': [], 'cx_sec.creatures': [], 'cx_sec.matter': [], 'cx_sec.places': [], 'cx_sec.peoples': [], 'cx_sec.old': [], 'cx_sp.creatures': [], 'cx_sp.eight': [], 'cx_sp.elders': [], 'cx_sp.matter': [], 'cx_sp.places': [], 'cx_sp.sites': [], 'cx_sp.ground': [], 'cx_sp.peoples': [], 'cx_sp.old': [], 'cx_bl.creatures': [], 'cx_bl.eight': [], 'cx_bl.elders': [], 'cx_bl.matter': [], 'cx_bl.places': [], 'cx_bl.sites': [], 'cx_bl.ground': [], 'cx_bl.peoples': [], 'cx_bl.old': [],
  awakening: [], 'awk_act.1': [], 'awk_act.2': [], 'awk_act.3': [], 'awk_act.4': [],
  awk_step: ['{n}', '{of}'], awk_total: ['{n}', '{of}'],
  'awk_state.done': [], 'awk_state.now': [], 'awk_state.next': [], 'awk_state.later': [],
  awk_reward: [], awk_bonuses: [], awk_no_bonuses: [], awk_next: ['{title}'], awk_all_done: [], awk_item_n: ['{n}', '{item}'],
  awk_b_hp: ['{n}'], awk_b_dmg: ['{n}'], awk_b_crit: ['{n}'], awk_b_spd: ['{n}'], awk_b_res: ['{n}'], awk_b_con: ['{n}'],
  'awk_m.act1_hearth': [], 'awk_m.act1_first_scroll': [], 'awk_m.act1_hero_weapon': [], 'awk_m.act1_vanahar': [], 'awk_m.act1_maruhar': [],
  'awk_m.act2_the_turn': [], 'awk_m.act2_hollow_gate': [], 'awk_m.act2_echo_bond': [], 'awk_m.act2_skill_arsenal': [], 'awk_m.act2_guhamat': [],
  'awk_m.act3_islands': [], 'awk_m.act3_playstyle_armor': [], 'awk_m.act3_synergy_master': [], 'awk_m.act3_jimut_ratan': [], 'awk_m.act3_starfall': [],
  'awk_m.act4_kuranga_nihan': [], 'awk_m.act4_grand_arsenal': [], 'awk_m.act4_cleft_moon': [], 'awk_m.act4_tempest_eye': [], 'awk_m.act4_solar_crucible': [],
  'awk_h.act1_hearth': [], 'awk_h.act1_first_scroll': [], 'awk_h.act1_hero_weapon': [], 'awk_h.act1_vanahar': [], 'awk_h.act1_maruhar': [],
  'awk_h.act2_the_turn': [], 'awk_h.act2_hollow_gate': [], 'awk_h.act2_echo_bond': [], 'awk_h.act2_skill_arsenal': [], 'awk_h.act2_guhamat': [],
  'awk_h.act3_islands': [], 'awk_h.act3_playstyle_armor': [], 'awk_h.act3_synergy_master': [], 'awk_h.act3_jimut_ratan': [], 'awk_h.act3_starfall': [],
  'awk_h.act4_kuranga_nihan': [], 'awk_h.act4_grand_arsenal': [], 'awk_h.act4_cleft_moon': [], 'awk_h.act4_tempest_eye': [], 'awk_h.act4_solar_crucible': [],
  awk_skills: [], 'el.ember': [], 'el.storm': [], 'el.rift': [], 'el.frost': [],
  awk_tier: ['{n}'], awk_cost: ['{n}'], awk_cd: ['{n}'],
  awk_sk_eq: [], awk_sk_ok: [], awk_sk_pack: [], awk_sk_no: [], awk_scroll: [], awk_sk_hint: [],
  awk_rxns: [], awk_rxn_count: ['{n}'], awk_intro_count: ['{n}'], awk_effect: [], awk_trigger: [], awk_trigger_how: [],
  'rxn_name.eclipse_detonation': [], 'rxn_desc.eclipse_detonation': [], 'rxn_name.gravity_arc': [], 'rxn_desc.gravity_arc': [],
  'rxn_name.overload_nova': [], 'rxn_desc.overload_nova': [], 'rxn_name.thermal_shatter': [], 'rxn_desc.thermal_shatter': [],
  'rxn_name.superconduct': [], 'rxn_desc.superconduct': [], 'rxn_name.crystal_collapse': [], 'rxn_desc.crystal_collapse': [],
  awk_bosses: [], awk_eight_kind: [], awk_domain_kind: [], awk_defeated: [], awk_remaining: [], awk_unlocks: [], awk_boss_sum: ['{e}', '{d}'],
  'dom_name.moonsword': [], 'dom_name.tempest': [], 'dom_name.solar': [], 'dom_name.frost': [],
  'dom_realm.moonsword': [], 'dom_realm.tempest': [], 'dom_realm.solar': [], 'dom_realm.frost': [],
  'boss_u.b_colossus': [], 'boss_u.b_maw': [], 'boss_u.b_warden': [], 'boss_u.b_sporemother': [],
  'boss_u.b_regent': [], 'boss_u.b_luminarch': [], 'boss_u.b_hart': [], 'boss_u.b_sovereign': [],
  'boss_u.moonsword': [], 'boss_u.tempest': [], 'boss_u.solar': [], 'boss_u.frost': [],
  'town_rank.1': [], 'town_rank.2': [], 'town_rank.3': [], 'town_rank.4': [], 'town_rank.5': [],
  town_banner: ['{rank}', '{name}'], town_counts: ['{h}', '{b}', '{a}'],
  'town_aura.0': [], 'town_aura.1': [], 'town_aura.2': [], 'town_aura.3': [], 'town_aura.4': [], 'town_aura.5': [],
  bty_none: [], bty_fallback: [], bty_accept: [], bty_claim: [], bty_refresh: [],
  'bty_st.offered': [], 'bty_st.active': [], 'bty_st.ready': [], 'bty_st.claimed': [],
  'bty_reg.overworld': [], 'bty_reg.sand': [], 'bty_reg.hollow': [], 'bty_reg.islands': [],
  bty_tier: ['{region}', '{tier}'], bty_prog: ['{have}', '{need}'],
  'bty_t.ow_woodland_cull': [], 'bty_o.ow_woodland_cull': ['{n}'], 'bty_t.ow_briar_relic': [], 'bty_o.ow_briar_relic': ['{n}'],
  'bty_t.ow_marsh_hunt': [], 'bty_o.ow_marsh_hunt': ['{n}'], 'bty_t.ow_tide_delve': [], 'bty_o.ow_tide_delve': ['{n}'],
  'bty_t.sand_ember_patrol': [], 'bty_o.sand_ember_patrol': ['{n}'], 'bty_t.sand_obelisk_survey': [], 'bty_o.sand_obelisk_survey': ['{n}'],
  'bty_t.sand_ashen_vanguard': [], 'bty_o.sand_ashen_vanguard': ['{n}'], 'bty_t.sand_store_raid': [], 'bty_o.sand_store_raid': ['{n}'],
  'bty_t.hollow_spore_purge': [], 'bty_o.hollow_spore_purge': ['{n}'], 'bty_t.hollow_deep_stores': [], 'bty_o.hollow_deep_stores': ['{n}'],
  'bty_t.hollow_knight_bounty': [], 'bty_o.hollow_knight_bounty': ['{n}'], 'bty_t.hollow_cathedral_sweep': [], 'bty_o.hollow_cathedral_sweep': ['{n}'],
  'bty_t.islands_skyrift_cull': [], 'bty_o.islands_skyrift_cull': ['{n}'], 'bty_t.islands_astrolabe_pilgrim': [], 'bty_o.islands_astrolabe_pilgrim': ['{n}'],
  'bty_t.islands_eclipse_watch': [], 'bty_o.islands_eclipse_watch': ['{n}'], 'bty_t.islands_air_vault': [], 'bty_o.islands_air_vault': ['{n}'],
  deck_tab: [], deck_head: ['{n}', '{of}'], deck_counts: ['{learned}', '{unseen}'], deck_el_counts: ['{el}', '{learned}', '{unseen}'],
  deck_all: [], deck_meta: ['{tier}', '{cost}', '{cd}'], deck_short: ['{tier}', '{cd}'], deck_synergy: [],
  deck_equip: [], deck_equipped: [], deck_cycle: [], deck_unseen: [], deck_hint: [],
  deck_rxn_pair: ['{partner}', '{rxn}'], deck_rxn_short: ['{partner}', '{rxn}'],
  'sk_desc.root_snare': [], 'sk_desc.sand_step': [], 'sk_desc.spore_nova': [], 'sk_desc.prism_clone': [],
  'sk_desc.tempest_spear': [], 'sk_desc.astral_well': [], 'sk_desc.lunar_rift': [], 'sk_desc.solar_aegis': [],
  'sk_desc.gale_vault': [], 'sk_desc.stone_bulwark': [], 'sk_desc.ember_brand': [], 'sk_desc.briar_whip': [],
  'sk_desc.frost_ring': [], 'sk_desc.quicksand_sink': [], 'sk_desc.tidal_surge': [], 'sk_desc.bog_miasma': [],
  'sk_desc.iron_meteor': [], 'sk_desc.shadow_swap': [], 'sk_desc.gloom_chains': [], 'sk_desc.moth_swarm': [],
  'sk_desc.prism_beam': [], 'sk_desc.sky_breaker': [], 'sk_desc.star_chorus': [], 'sk_desc.eclipse_domain': [],
  'sk_desc.glacial_lance': [], 'sk_desc.aurora_shroud': [], 'sk_desc.volcanic_spire': [], 'sk_desc.thunder_step': [],
  'sk_desc.gravity_well': [], 'sk_desc.crimson_blossom': [], 'sk_desc.jade_tempest': [], 'sk_desc.mirror_aegis': [],
  'sk_desc.solar_pillar': [], 'sk_desc.void_rift_cut': [], 'sk_desc.comet_barrage': [], 'sk_desc.abyssal_crown': [],
  trp_tab_bosses: [], trp_tab_hall: [], trp_title: [],
  trp_cat_all: [], trp_cat_story: [], trp_cat_domain: [],
  trp_unlocked: [], trp_locked: [],
  trp_kind_story: ['{n}'], trp_kind_domain: ['{n}'],
  trp_tier_tag: ['{n}'], trp_aura_head: ['{bonus}'],
  trp_sanctuary: [], trp_counts: ['{s}', '{st}', '{d}', '{dt}'], trp_none: [],
  'trp_arch.iron_horn': [], 'trp_arch.serpent_fang': [], 'trp_arch.bone_crest': [],
  'trp_arch.mire_skull': [], 'trp_arch.tidal_trident': [], 'trp_arch.prism_shard': [],
  'trp_arch.antler_crown': [], 'trp_arch.ember_mask': [], 'trp_arch.obsidian_blade': [],
  'trp_arch.tempest_halberd': [], 'trp_arch.frost_spire': [], 'trp_arch.solar_halo': [],
  'trp_arch.shattered_night_crown': [],
  'trp_stat.max_hp': ['{n}'], 'trp_stat.armor': ['{n}'], 'trp_stat.crit_chance': ['{n}'],
  'trp_stat.resonance_gain': ['{n}'], 'trp_stat.glide_speed': ['{n}'], 'trp_stat.melee_damage': ['{n}'],
  'trp_stat.ranged_damage': ['{n}'], 'trp_stat.spell_damage': ['{n}'], 'trp_stat.stamina_regen': ['{n}'],
  'trp_stat.move_speed': ['{n}'], 'trp_stat.posture_break': ['{n}'], 'trp_stat.life_leech': ['{n}'],
  'trp_stat.all_damage': ['{n}'],
  rcp_title: [], rcp_tab_tasks: [], rcp_tab_recipes: [], rcp_ready_filter: [],
  rcp_pin: [], rcp_unpin: [],
  rcp_station: [], rcp_ready: [], rcp_missing: [], rcp_ingredients: [], rcp_pack: [],
  rcp_source: ['{item}'], rcp_source_none: [], rcp_empty_ready: [],
  'rcp_cat.weapons': [], 'rcp_cat.hero_armor': [], 'rcp_cat.wings_mobility': [],
  'rcp_cat.flasks_alchemy': [], 'rcp_cat.relics_stations': [],
  'rcp_short.weapons': [], 'rcp_short.hero_armor': [], 'rcp_short.wings_mobility': [],
  'rcp_short.flasks_alchemy': [], 'rcp_short.relics_stations': [],
  bst_title: [], bst_tab: [],
  'bst_f.all': [], 'bst_f.story': [], 'bst_f.domain': [], 'bst_f.elders': [], 'bst_f.undefeated': [],
  'bst_head.all': [], 'bst_head.story': [], 'bst_head.domain': [], 'bst_head.elders': [], 'bst_head.undefeated': [],
  bst_drops: [], bst_rate_pack: [], bst_empty: [], bst_slain: [], bst_active: [],
  bst_kills: ['{n}'], bst_tier: ['{n}'], bst_trait: ['{matter}', '{weak}'], bst_trait_plain: ['{matter}'],
  bst_rate_pct: ['{n}'], bst_rate_trophy: [], bst_owned: ['{n}'],
  'bst_realm.overworld': [], 'bst_realm.hollow': [], 'bst_realm.islands': [],
  'bst_realm.domain_moonsword': [], 'bst_realm.domain_tempest': [], 'bst_realm.domain_frost': [],
  'bst_realm.domain_solar': [], 'bst_realm.domain_void': [],
  'bst_sum.b_colossus': [], 'bst_sum.b_maw': [], 'bst_sum.b_warden': [], 'bst_sum.b_sporemother': [],
  'bst_sum.b_regent': [], 'bst_sum.b_luminarch': [], 'bst_sum.b_hart': [], 'bst_sum.b_sovereign': [],
  'bst_sum.b_eclipse': [], 'bst_sum.b_tempest': [], 'bst_sum.b_glacies': [], 'bst_sum.b_ignis': [], 'bst_sum.b_void': [],
  'bst_sum.elder_shade': [], 'bst_sum.elder_lurker': [], 'bst_sum.elder_gnawer': [], 'bst_sum.elder_knight': [],
  'bst_sum.elder_stalker': [], 'bst_sum.elder_thorn': [], 'bst_sum.elder_bat': [], 'bst_sum.elder_ray': [], 'bst_sum.elder_shard': [],
  bld_title: [], bld_tab: [], bld_tab_crew: [],
  bld_no_wpn: [], bld_no_arm: [], bld_no_wing: [], bld_no_rel: [],
  bld_relics: [], bld_stats: [], bld_flasks: [], bld_trophies: [], bld_no_trophies: [], bld_trials: [],
  bld_atk: [], bld_def: [], bld_crit: [], bld_spd: [], bld_res: [], bld_hp: [],
  bld_lv: ['{n}'], bld_wing_sub: ['{sec}', '{spd}'], bld_wing_hover: ['{sec}', '{spd}'], bld_clears: ['{n}'],
  'bld_tmp.honed': [], 'bld_tmp.tempered': [], 'bld_tmp.resonant': [], 'bld_tmp.ascended': [], 'bld_tmp.star_forged': [],
  'bld_cap.sunder_edge': [], 'bld_cap.astral_echo': [], 'bld_cap.pierce_cascade': [], 'bld_cap.twin_spirit': [],
  atl_title: [], atl_tab: [], atl_tab_standing: [],
  'atl_g.all': [], 'atl_g.overworld': [], 'atl_g.dungeons': [], 'atl_g.hollow': [], 'atl_g.islands': [], 'atl_g.domains': [],
  'atl_dim.0': [], 'atl_dim.1': [], 'atl_dim.2': [],
  atl_power: ['{t}', '{lv}'],
  atl_tally: ['{open}', '{total}', '{def}', '{bosses}'],
  atl_charges: ['{ws}', '{free}', '{rec}'],
  atl_here: [], atl_unlocked: [], atl_locked: [], atl_linked: [],
  atl_boss_slain: [], atl_boss_live: [], atl_travel: [], atl_travel_locked: [], atl_empty: [],
  'atl_d.hearth_sanctuary': [], 'atl_d.altar_colossus': [], 'atl_d.altar_maw': [],
  'atl_d.altar_warden': [], 'atl_d.altar_regent': [], 'atl_d.altar_cairn': [],
  'atl_d.dng_seam_catacomb': [], 'atl_d.dng_sun_reliquary': [], 'atl_d.dng_ashen_sanctum': [], 'atl_d.dng_celestial_citadel': [],
  'atl_d.hollow_gate': [], 'atl_d.hollow_sporemother': [], 'atl_d.hollow_brimstone': [],
  'atl_d.islands_sky_citadel': [], 'atl_d.islands_luminarch': [], 'atl_d.islands_astral_monolith': [],
  'atl_d.dom_moonsword': [], 'atl_d.dom_tempest': [], 'atl_d.dom_frost': [], 'atl_d.dom_solar': [], 'atl_d.dom_void': [],
  'atl_s.hearth_sanctuary': [], 'atl_s.altar_colossus': [], 'atl_s.altar_maw': [],
  'atl_s.altar_warden': [], 'atl_s.altar_regent': [], 'atl_s.altar_cairn': [],
  'atl_s.dng_seam_catacomb': [], 'atl_s.dng_sun_reliquary': [], 'atl_s.dng_ashen_sanctum': [], 'atl_s.dng_celestial_citadel': [],
  'atl_s.hollow_gate': [], 'atl_s.hollow_sporemother': [], 'atl_s.hollow_brimstone': [],
  'atl_s.islands_sky_citadel': [], 'atl_s.islands_luminarch': [], 'atl_s.islands_astral_monolith': [],
  'atl_s.dom_moonsword': [], 'atl_s.dom_tempest': [], 'atl_s.dom_frost': [], 'atl_s.dom_solar': [], 'atl_s.dom_void': [],
  twn_title: [], twn_tab: [],
  'twn_g.all': [], 'twn_g.housed': [], 'twn_g.seeking': [],
  'twn_st.housed': [], 'twn_st.ready': [], 'twn_st.locked': [],
  'twn_cmf.0': [], 'twn_cmf.1': [], 'twn_cmf.2': [], 'twn_cmf.3': [],
  'twn_bed.0': [], 'twn_bed.1': [], 'twn_bed.2': [], 'twn_bed.3': [],
  'twn_spec.wayfinder': [], 'twn_spec.provisioner': [], 'twn_spec.smith': [], 'twn_spec.apothecary': [],
  'twn_spec.tinker': [], 'twn_spec.runescribe': [], 'twn_spec.beastcaller': [], 'twn_spec.deserter': [],
  twn_perk_h0: [], twn_perk_h: ['{buy}', '{sell}'], twn_perk_s: ['{n}'],
  twn_next: ['{name}', '{h}', '{b}'], twn_max_rank: [],
  twn_housed_of: ['{h}', '{t}'], twn_rank_head: ['{r}', '{name}'],
  twn_stock_head: ['{open}', '{total}'], twn_price_lees: ['{n}'], twn_price_ash: ['{n}'],
  twn_aura_on: ['{r}', '{c}'], twn_aura_off: [], twn_empty: [],
  ms_title: [], ms_tab: [],
  'ms_g.all': [], 'ms_g.explorer': [], 'ms_g.artisan': [], 'ms_g.slayer': [], 'ms_g.ascendant': [],
  'ms_med.bronze': [], 'ms_med.silver': [], 'ms_med.gold': [], 'ms_med.mythic': [],
  ms_req_head: [], ms_next_head: [], ms_all_done: [], ms_done_tag: [],
  ms_tally: ['{done}', '{total}', '{pct}'],
  ms_step_prog: ['{cur}', '{max}'], ms_step_done: [], ms_step_open: [],
  'ms_t.exp_first_shelter': [], 'ms_t.exp_waystone_attuned': [], 'ms_t.exp_hollow_crossing': [],
  'ms_t.exp_sky_island': [], 'ms_t.exp_first_dungeon': [], 'ms_t.exp_all_townsfolk': [],
  'ms_t.art_first_forge': [], 'ms_t.art_relic_equipped': [], 'ms_t.art_winged_ascension': [],
  'ms_t.art_temper_master': [], 'ms_t.art_standing_peak': [], 'ms_t.art_town_citadel': [],
  'ms_t.sly_first_boss': [], 'ms_t.sly_elder_hunter': [], 'ms_t.sly_story_four': [],
  'ms_t.sly_all_eight': [], 'ms_t.sly_first_trial': [], 'ms_t.sly_trial_s_rank': [],
  'ms_t.asc_level_30': [], 'ms_t.asc_awakening_acts': [], 'ms_t.asc_sanctuary_trophies': [],
  'ms_t.asc_four_domains': [], 'ms_t.asc_void_vanquished': [], 'ms_t.asc_full_trophies': [],
  'ms_d.exp_first_shelter': [], 'ms_d.exp_waystone_attuned': [], 'ms_d.exp_hollow_crossing': [],
  'ms_d.exp_sky_island': [], 'ms_d.exp_first_dungeon': [], 'ms_d.exp_all_townsfolk': [],
  'ms_d.art_first_forge': [], 'ms_d.art_relic_equipped': [], 'ms_d.art_winged_ascension': [],
  'ms_d.art_temper_master': [], 'ms_d.art_standing_peak': [], 'ms_d.art_town_citadel': [],
  'ms_d.sly_first_boss': [], 'ms_d.sly_elder_hunter': [], 'ms_d.sly_story_four': [],
  'ms_d.sly_all_eight': [], 'ms_d.sly_first_trial': [], 'ms_d.sly_trial_s_rank': [],
  'ms_d.asc_level_30': [], 'ms_d.asc_awakening_acts': [], 'ms_d.asc_sanctuary_trophies': [],
  'ms_d.asc_four_domains': [], 'ms_d.asc_void_vanquished': [], 'ms_d.asc_full_trophies': [],
  'ms_h.exp_first_shelter': [], 'ms_h.exp_waystone_attuned': [], 'ms_h.exp_hollow_crossing': [],
  'ms_h.exp_sky_island': [], 'ms_h.exp_first_dungeon': [], 'ms_h.exp_all_townsfolk': [],
  'ms_h.art_first_forge': [], 'ms_h.art_relic_equipped': [], 'ms_h.art_winged_ascension': [],
  'ms_h.art_temper_master': [], 'ms_h.art_standing_peak': [], 'ms_h.art_town_citadel': [],
  'ms_h.sly_first_boss': [], 'ms_h.sly_elder_hunter': [], 'ms_h.sly_story_four': [],
  'ms_h.sly_all_eight': [], 'ms_h.sly_first_trial': [], 'ms_h.sly_trial_s_rank': [],
  'ms_h.asc_level_30': [], 'ms_h.asc_awakening_acts': [], 'ms_h.asc_sanctuary_trophies': [],
  'ms_h.asc_four_domains': [], 'ms_h.asc_void_vanquished': [], 'ms_h.asc_full_trophies': [],
  enc_title: [], enc_tab: [],
  'enc_f.all': [], 'enc_f.events': [], 'enc_f.dungeons': [], 'enc_f.trials': [], 'enc_f.realms': [],
  'enc_head.all': [], 'enc_head.events': [], 'enc_head.dungeons': [], 'enc_head.trials': [], 'enc_head.realms': [],
  enc_trigger_head: [], enc_rewards_head: [], enc_tip_head: [],
  enc_tier: ['{n}'], enc_lv: ['{n}'], enc_grade: ['{g}'], enc_empty: [],
  'enc_st.live': [], 'enc_st.clear': [], 'enc_st.seen': [], 'enc_st.unseen': [],
  'enc_n.ev_blood_eclipse': [], 'enc_n.ev_solar_flare': [], 'enc_n.ev_astral_convergence': [],
  'enc_n.dng_seam_catacomb': [], 'enc_n.dng_sun_reliquary': [], 'enc_n.dng_ashen_sanctum': [], 'enc_n.dng_celestial_citadel': [],
  'enc_n.tr_meadow': [], 'enc_n.tr_hollow': [], 'enc_n.tr_rift': [], 'enc_n.tr_mythic': [], 'enc_n.tr_bossrush': [],
  'enc_n.rlm_sky_citadels': [], 'enc_n.rlm_hollow_gate': [], 'enc_n.rlm_skyrift_portal': [],
  'enc_r.ev_blood_eclipse': [], 'enc_r.ev_solar_flare': [], 'enc_r.ev_astral_convergence': [],
  'enc_r.dng_seam_catacomb': [], 'enc_r.dng_sun_reliquary': [], 'enc_r.dng_ashen_sanctum': [], 'enc_r.dng_celestial_citadel': [],
  'enc_r.tr_meadow': [], 'enc_r.tr_hollow': [], 'enc_r.tr_rift': [], 'enc_r.tr_mythic': [], 'enc_r.tr_bossrush': [],
  'enc_r.rlm_sky_citadels': [], 'enc_r.rlm_hollow_gate': [], 'enc_r.rlm_skyrift_portal': [],
  'enc_tr.ev_blood_eclipse': [], 'enc_tr.ev_solar_flare': [], 'enc_tr.ev_astral_convergence': [],
  'enc_tr.dng_seam_catacomb': [], 'enc_tr.dng_sun_reliquary': [], 'enc_tr.dng_ashen_sanctum': [], 'enc_tr.dng_celestial_citadel': [],
  'enc_tr.tr_meadow': [], 'enc_tr.tr_hollow': [], 'enc_tr.tr_rift': [], 'enc_tr.tr_mythic': [], 'enc_tr.tr_bossrush': [],
  'enc_tr.rlm_sky_citadels': [], 'enc_tr.rlm_hollow_gate': [], 'enc_tr.rlm_skyrift_portal': [],
  'enc_rw.ev_blood_eclipse': [], 'enc_rw.ev_solar_flare': [], 'enc_rw.ev_astral_convergence': [],
  'enc_rw.dng_seam_catacomb': [], 'enc_rw.dng_sun_reliquary': [], 'enc_rw.dng_ashen_sanctum': [], 'enc_rw.dng_celestial_citadel': [],
  'enc_rw.tr_meadow': [], 'enc_rw.tr_hollow': [], 'enc_rw.tr_rift': [], 'enc_rw.tr_mythic': [], 'enc_rw.tr_bossrush': [],
  'enc_rw.rlm_sky_citadels': [], 'enc_rw.rlm_hollow_gate': [], 'enc_rw.rlm_skyrift_portal': [],
  'enc_tp.ev_blood_eclipse': [], 'enc_tp.ev_solar_flare': [], 'enc_tp.ev_astral_convergence': [],
  'enc_tp.dng_seam_catacomb': [], 'enc_tp.dng_sun_reliquary': [], 'enc_tp.dng_ashen_sanctum': [], 'enc_tp.dng_celestial_citadel': [],
  'enc_tp.tr_meadow': [], 'enc_tp.tr_hollow': [], 'enc_tp.tr_rift': [], 'enc_tp.tr_mythic': [], 'enc_tp.tr_bossrush': [],
  'enc_tp.rlm_sky_citadels': [], 'enc_tp.rlm_hollow_gate': [], 'enc_tp.rlm_skyrift_portal': [],
  lr_tab: [],
  'lr_cat.sites': [], 'lr_cat.eight': [], 'lr_cat.realms': [], 'lr_cat.ledger': [],
  lr_ledger_title: [], lr_discovered: [], lr_veiled: [],
  lr_discovery_tally: ['{n}', '{of}'],
  lr_mastery_head: [], lr_steps_head: [],
  lr_unseen_site: [], lr_unseen_eight: [], lr_unseen_realm: [],
  lr_boss_sum: ['{s}', '{d}'],
  lr_world_sum: ['{h}', '{w}'],
  lr_gear_sum: ['{t}', '{m}'],
  lr_empty: [],
  'lr_rank.novice': [], 'lr_rank.wayfarer': [], 'lr_rank.veteran': [], 'lr_rank.champion': [], 'lr_rank.ascendant': [],
  'lr_lg.story_bosses': [], 'lr_lg.domain_bosses': [], 'lr_lg.town_housed': [], 'lr_lg.waystones': [],
  'lr_lg.milestones': [], 'lr_lg.recipes': [], 'lr_lg.trials': [], 'lr_lg.temper': [], 'lr_lg.lore': [],
  'lr_veil.site_village': [], 'lr_veil.site_ruin': [], 'lr_veil.site_dungeon': [], 'lr_veil.site_hearth': [],
  'lr_veil.site_crossing': [], 'lr_veil.site_pan': [], 'lr_veil.site_fire_ring': [], 'lr_veil.site_burned_hearths': [],
  'lr_veil.site_quarry': [], 'lr_veil.site_stump': [], 'lr_veil.site_cache1': [], 'lr_veil.site_cache2': [],
  'lr_veil.b_colossus': [], 'lr_veil.b_maw': [], 'lr_veil.b_warden': [], 'lr_veil.b_sporemother': [],
  'lr_veil.b_regent': [], 'lr_veil.b_luminarch': [], 'lr_veil.b_hart': [], 'lr_veil.b_leviathan': [], 'lr_veil.b_sovereign': [],
  'lr_veil.place_0': [], 'lr_veil.place_1': [], 'lr_veil.place_2': [],
  'lr_veil.realm_turning': [], 'lr_veil.realm_crucible': [], 'lr_veil.realm_shattered_night': [],
  'lr_rt.realm_turning': [], 'lr_rt.realm_crucible': [], 'lr_rt.realm_shattered_night': [],
  'lr_t.realm_turning': [], 'lr_t.realm_crucible': [], 'lr_t.realm_shattered_night': [],
  'lr_body.place_0': [], 'lr_body.place_1': [], 'lr_body.place_2': [],
  'lr_body.realm_turning': [], 'lr_body.realm_crucible': [], 'lr_body.realm_shattered_night': [],
  jk_tab: [], jk_studio_title: [],
  'jk_cat.sanctuary': [], 'jk_cat.wilds': [], 'jk_cat.trials': [], 'jk_cat.domains': [],
  'jk_head.sanctuary': [], 'jk_head.wilds': [], 'jk_head.trials': [], 'jk_head.domains': [],
  'jk_mode.auto': [], 'jk_mode.pinned': [], 'jk_mode.muted': [],
  jk_btn_pin: [], jk_btn_pinned: [],
  'jk_st.playing': [], 'jk_st.pinned': [], 'jk_st.unlocked': [], 'jk_st.locked': [],
  jk_bpm: ['{n}'], jk_meta: ['{bpm}', '{scale}'],
  jk_preset_head: [], jk_fov_head: [], jk_fov_val: ['{n}'],
  jk_frame_head: [], jk_show_hud: [], jk_clean_frame: [], jk_free_orbit: [], jk_pause_frame: [],
  jk_empty: [],
  'jk_pre.dawn_crest': [], 'jk_pre.solar_noon': [], 'jk_pre.twilight_rift': [], 'jk_pre.aurora_night': [],
  'jk_pre_s.dawn_crest': [], 'jk_pre_s.solar_noon': [], 'jk_pre_s.twilight_rift': [], 'jk_pre_s.aurora_night': [],
  'jk_t.overworld': [], 'jk_t.hollow': [], 'jk_t.islands': [], 'jk_t.biome_hollows': [], 'jk_t.biome_sky': [],
  'jk_t.sky_citadel': [], 'jk_t.crucible_trial': [], 'jk_t.boss_generic': [],
  'jk_t.boss_moonsword_p1': [], 'jk_t.boss_moonsword_p2': [],
  'jk_t.boss_tempest_p1': [], 'jk_t.boss_tempest_p2': [],
  'jk_t.boss_solar_p1': [], 'jk_t.boss_solar_p2': [],
  'jk_t.boss_frost_p1': [], 'jk_t.boss_frost_p2': [],
  'jk_t.boss_void_p1': [], 'jk_t.boss_void_p2': [],
  'jk_t.boss_harrier': [], 'jk_t.boss_seraph': [], 'jk_t.boss_abyssal': [], 'jk_t.boss_arbiter': [],
  'jk_sc.overworld': [], 'jk_sc.hollow': [], 'jk_sc.islands': [], 'jk_sc.biome_hollows': [], 'jk_sc.biome_sky': [],
  'jk_sc.sky_citadel': [], 'jk_sc.crucible_trial': [], 'jk_sc.boss_generic': [],
  'jk_sc.boss_moonsword_p1': [], 'jk_sc.boss_moonsword_p2': [],
  'jk_sc.boss_tempest_p1': [], 'jk_sc.boss_tempest_p2': [],
  'jk_sc.boss_solar_p1': [], 'jk_sc.boss_solar_p2': [],
  'jk_sc.boss_frost_p1': [], 'jk_sc.boss_frost_p2': [],
  'jk_sc.boss_void_p1': [], 'jk_sc.boss_void_p2': [],
  'jk_sc.boss_harrier': [], 'jk_sc.boss_seraph': [], 'jk_sc.boss_abyssal': [], 'jk_sc.boss_arbiter': [],
  bp_tab: [], bp_telemetry_title: [],
  bp_save: [], bp_equip: [], bp_active: [], bp_clear: [], bp_reset: [],
  bp_empty_slot: [], bp_empty_hint: [],
  bp_gp: ['{n}'], bp_dps_label: [], bp_peak_label: [],
  bp_parries: ['{n}'], bp_staggers: ['{n}'],
  bp_mastery: ['{name}'], bp_no_mastery: [], bp_shares_head: [],
  bp_set_badge: ['{n}'], bp_wing_badge: ['{n}'], bp_temper_badge: ['{n}'], bp_relics_count: ['{n}'],
  'bp_arch.vanguard': [], 'bp_arch.skirmisher': [], 'bp_arch.arcanist': [], 'bp_arch.nightstalker': [],
  'bp_role.vanguard': [], 'bp_role.skirmisher': [], 'bp_role.arcanist': [], 'bp_role.nightstalker': [],
  'bp_ch.physical': [], 'bp_ch.ember': [], 'bp_ch.storm': [], 'bp_ch.frost_rift': [],
  'bp_ch_s.physical': [], 'bp_ch_s.ember': [], 'bp_ch_s.storm': [], 'bp_ch_s.frost_rift': [],
  bp_no_armor: [], bp_mixed_armor: [], bp_none: [], bp_no_relics: [],
  bp_badge_empty: [], bp_badge_set: ['{n}'], bp_badge_max: ['{n}'], bp_badge_wing: ['{t}'],
  bp_badge_echo: ['{t}'], bp_badge_temper: ['{n}'], bp_badge_relics: ['{n}'], bp_badge_ready: [],
  bp_slot_empty: [], bp_slot_saved: [], bp_save_hint: [], bp_relic_count: ['{n}'], bp_no_extras: [],
  cr_tab: [], cr_mods_head: [], cr_reward_label: [],
  cr_s_par: ['{t}'], cr_par_line: ['{s}', '{a}', '{b}'],
  cr_begin: [], cr_events_title: [],
  cr_ev_live: [], cr_ev_track: [], cr_ev_dormant: [],
  cr_live_tally: ['{n}'], cr_gp: ['{n}'], cr_grade: ['{g}'],
  'cr_t.ash': [], 'cr_t.stone': [], 'cr_t.gale': [], 'cr_t.rift': [], 'cr_t.night': [],
  'cr_m.fury_surge': [], 'cr_m.iron_posture': [], 'cr_m.void_eclipse': [], 'cr_m.dry_flask': [],
  'cr_me.fury_surge': [], 'cr_me.iron_posture': [], 'cr_me.void_eclipse': [], 'cr_me.dry_flask': [],
  'cr_ev_n.blood_moon': [], 'cr_ev_n.sky_storm': [], 'cr_ev_n.gloom_march': [], 'cr_ev_n.solar_eclipse': [], 'cr_ev_n.night_wake': [],
  'cr_ev_l.blood_moon': [], 'cr_ev_l.sky_storm': [], 'cr_ev_l.gloom_march': [], 'cr_ev_l.solar_eclipse': [], 'cr_ev_l.night_wake': [],
  'cr_ev_d.blood_moon': [], 'cr_ev_d.sky_storm': [], 'cr_ev_d.gloom_march': [], 'cr_ev_d.solar_eclipse': [], 'cr_ev_d.night_wake': [],
  fp_tab: [], fp_synergy_title: [],
  'fp_slot.weapon': [], 'fp_slot.head': [], 'fp_slot.chest': [], 'fp_slot.legs': [],
  'fp_slot_s.weapon': [], 'fp_slot_s.head': [], 'fp_slot_s.chest': [], 'fp_slot_s.legs': [],
  'fp_rk.0': [], 'fp_rk.1': [], 'fp_rk.2': [], 'fp_rk.3': [], 'fp_rk.4': [], 'fp_rk.5': [],
  fp_equipped: [], fp_preview: [],
  fp_stat_atk: [], fp_stat_def: [], fp_stat_crit: [], fp_stat_res: [],
  fp_cat_head: [], fp_cat_ready: [], fp_cat_need: [], fp_cat_base: [], fp_cat_done: [],
  fp_ms_lock: [], fp_ms_res: [], fp_ms_asc: ['{perk}'],
  fp_owned: [], fp_target: [], fp_syn_tally: ['{have}', '{total}'], fp_cap_tag: ['{perk}'],
  'fp_role.offhand': [], 'fp_role.relic': [], 'fp_role.echo': [],
  'fp_cls.greatsword': [], 'fp_cls.halberd': [], 'fp_cls.staff': [], 'fp_cls.bow': [], 'fp_cls.blade': [],
  'fp_syn_r.gs_offhand': [], 'fp_syn_r.gs_relic': [], 'fp_syn_r.gs_echo': [],
  'fp_syn_r.hb_offhand': [], 'fp_syn_r.hb_relic': [], 'fp_syn_r.hb_echo': [],
  'fp_syn_r.st_offhand': [], 'fp_syn_r.st_relic': [], 'fp_syn_r.st_echo': [],
  'fp_syn_r.bw_offhand': [], 'fp_syn_r.bw_relic': [], 'fp_syn_r.bw_echo': [],
  'fp_syn_r.bl_offhand': [], 'fp_syn_r.bl_relic': [], 'fp_syn_r.bl_echo': [],
  'fp_syn_sum.greatsword': [], 'fp_syn_sum.halberd': [], 'fp_syn_sum.staff': [], 'fp_syn_sum.bow': [], 'fp_syn_sum.blade': [],
  sh_tab: [], sh_title: [], sh_portals_title: [],
  sh_active: [], sh_dormant: [], sh_track: [], sh_tracked: [],
  sh_attuned: [], sh_locked: [], sh_focus: [], sh_focused: [],
  sh_active_tally: ['{n}'], sh_portal_tally: ['{n}'], sh_gp: ['{n}'],
  'sh_n.sunfire': [], 'sh_n.tideglass': [], 'sh_n.gale': [], 'sh_n.starfall': [],
  'sh_b.sunfire': [], 'sh_b.tideglass': [], 'sh_b.gale': [], 'sh_b.starfall': [],
  'sh_e.sunfire': [], 'sh_e.tideglass': [], 'sh_e.gale': [], 'sh_e.starfall': [],
  'sh_l.sunfire': [], 'sh_l.tideglass': [], 'sh_l.gale': [], 'sh_l.starfall': [],
  'sh_p_n.hollow_caldera': [], 'sh_p_n.skyrift_citadel': [], 'sh_p_n.crucible_trial': [], 'sh_p_n.nightlord_rift': [],
  'sh_p_r.hollow_caldera': [], 'sh_p_r.skyrift_citadel': [], 'sh_p_r.crucible_trial': [], 'sh_p_r.nightlord_rift': [],
  'sh_p_t.hollow_caldera': [], 'sh_p_t.skyrift_citadel': [], 'sh_p_t.crucible_trial': [], 'sh_p_t.nightlord_rift': [],
  mr_tab: [], mr_left_title: [], mr_right_title: [],
  mr_open: [], mr_ready: [], mr_locked: [],
  mr_track: [], mr_tracked: [], mr_pin: [], mr_pinned: [],
  mr_owned: [], mr_unseen: [],
  mr_stalls_tally: ['{n}'], mr_coll_tally: ['{n}', '{t}'],
  mr_tier: ['{n}'], mr_cost: ['{n}'],
  'mr_cat.all': [], 'mr_cat.trophies': [], 'mr_cat.orbs': [], 'mr_cat.statues': [],
  'mr_st_n.blacksmith_stall': [], 'mr_st_n.apothecary_cart': [], 'mr_st_n.cartographer_kiosk': [], 'mr_st_n.relic_curio_stand': [],
  'mr_st_s.blacksmith_stall': [], 'mr_st_s.apothecary_cart': [], 'mr_st_s.cartographer_kiosk': [], 'mr_st_s.relic_curio_stand': [],
  'mr_st_f.blacksmith_stall': [], 'mr_st_f.apothecary_cart': [], 'mr_st_f.cartographer_kiosk': [], 'mr_st_f.relic_curio_stand': [],
  'mr_it_n.trophy_hollow': [], 'mr_it_n.trophy_tempest': [], 'mr_it_n.trophy_glacies': [], 'mr_it_n.trophy_void': [],
  'mr_it_b.trophy_hollow': [], 'mr_it_b.trophy_tempest': [], 'mr_it_b.trophy_glacies': [], 'mr_it_b.trophy_void': [],
  'mr_it_n.vitality_ember_orb': [], 'mr_it_n.stamina_gale_orb': [], 'mr_it_n.posture_gold_orb': [], 'mr_it_n.nightlord_soul_shard': [],
  'mr_it_b.vitality_ember_orb': [], 'mr_it_b.stamina_gale_orb': [], 'mr_it_b.posture_gold_orb': [], 'mr_it_b.nightlord_soul_shard': [],
  'mr_it_n.sentinel_knight': [], 'mr_it_n.seraph_watcher': [], 'mr_it_n.basalt_colossus_idol': [], 'mr_it_n.eclipse_owl_totem': [],
  'mr_it_b.sentinel_knight': [], 'mr_it_b.seraph_watcher': [], 'mr_it_b.basalt_colossus_idol': [], 'mr_it_b.eclipse_owl_totem': [],
  mr_aura_none: [], mr_aura_sum: ['{hp}', '{def}', '{pct}'], mr_empty: [],
  gr_tab: [], gr_left_title: [], gr_right_title: [],
  gr_bound: [], gr_bind: [], gr_ready: [], gr_need: [], gr_attuned: [], gr_attune: [],
  gr_cd: ['{s}'], gr_poise: ['{n}'], gr_combo_head: ['{name}'],
  gr_bound_tally: ['{n}'], gr_echo_tally: ['{n}'],
  'gr_in_n.ember_edge': [], 'gr_in_n.frost_rime': [], 'gr_in_n.storm_arc': [], 'gr_in_n.void_eclipse': [],
  'gr_in_p.ember_edge': [], 'gr_in_p.frost_rime': [], 'gr_in_p.storm_arc': [], 'gr_in_p.void_eclipse': [],
  'gr_in_m.ember_edge': [], 'gr_in_m.frost_rime': [], 'gr_in_m.storm_arc': [], 'gr_in_m.void_eclipse': [],
  'gr_ec_n.solar_flare_echo': [], 'gr_ec_n.frost_valkyrie_echo': [], 'gr_ec_n.tempest_drake_echo': [], 'gr_ec_n.nightlord_reaper_echo': [],
  'gr_ec_s.solar_flare_echo': [], 'gr_ec_s.frost_valkyrie_echo': [], 'gr_ec_s.tempest_drake_echo': [], 'gr_ec_s.nightlord_reaper_echo': [],
  'gr_rx_n.thermal_shatter': [], 'gr_rx_e.thermal_shatter': [],
  'gr_rx_n.eclipse_overload': [], 'gr_rx_e.eclipse_overload': [],
  'gr_rx_n.solar_tempest': [], 'gr_rx_e.solar_tempest': [],
  'gr_rx_n.abyssal_melt': [], 'gr_rx_e.abyssal_melt': [],
  'gr_rx_n.glacial_arc': [], 'gr_rx_e.glacial_arc': [],
  'gr_rx_n.void_freeze': [], 'gr_rx_e.void_freeze': [],
  'gr_rx_n.solar_flare': [], 'gr_rx_e.solar_flare': [],
  'gr_rx_n.permafrost': [], 'gr_rx_e.permafrost': [],
  'gr_rx_n.thunder_chain': [], 'gr_rx_e.thunder_chain': [],
  'gr_rx_n.eclipse_rend': [], 'gr_rx_e.eclipse_rend': [],
  ex_tab: [], ex_left_title: [], ex_right_title: [],
  ex_surveyed: [], ex_charted: [], ex_unseen: [],
  ex_track: [], ex_tracked: [], ex_pin: [], ex_pinned: [],
  ex_ruins_tally: ['{n}'], ex_traps_tally: ['{n}'],
  ex_danger: ['{n}'], ex_window: ['{ms}'],
  ex_pin_none: [], ex_pin_head: ['{name}', '{win}'],
  'ex_rn_n.sunstone_aqueduct_arch': [], 'ex_rn_n.glacial_observatory_dome': [], 'ex_rn_n.basalt_forge_monolith': [], 'ex_rn_n.void_spire_obelisk': [],
  'ex_rn_b.sunstone_aqueduct_arch': [], 'ex_rn_b.glacial_observatory_dome': [], 'ex_rn_b.basalt_forge_monolith': [], 'ex_rn_b.void_spire_obelisk': [],
  'ex_rn_t.sunstone_aqueduct_arch': [], 'ex_rn_t.glacial_observatory_dome': [], 'ex_rn_t.basalt_forge_monolith': [], 'ex_rn_t.void_spire_obelisk': [],
  'ex_rn_r.sunstone_aqueduct_arch': [], 'ex_rn_r.glacial_observatory_dome': [], 'ex_rn_r.basalt_forge_monolith': [], 'ex_rn_r.void_spire_obelisk': [],
  'ex_tr_n.swinging_pendulum_arch': [], 'ex_tr_n.ember_brazier_jet': [], 'ex_tr_n.frost_spike_portcullis': [], 'ex_tr_n.eclipse_prism_turret': [],
  'ex_tr_c.swinging_pendulum_arch': [], 'ex_tr_c.ember_brazier_jet': [], 'ex_tr_c.frost_spike_portcullis': [], 'ex_tr_c.eclipse_prism_turret': [],
  'ex_tr_w.swinging_pendulum_arch': [], 'ex_tr_w.ember_brazier_jet': [], 'ex_tr_w.frost_spike_portcullis': [], 'ex_tr_w.eclipse_prism_turret': [],
  vt_tab: [], vt_left_title: [], vt_right_title: [],
  vt_track: [], vt_tracked: [], vt_pin: [], vt_pinned: [],
  vt_tier: ['{n}'], vt_cache_prog: ['{open}', '{tot}'],
  vt_caches_tally: ['{open}', '{tot}'], vt_wards_tally: ['{n}'],
  vt_break: ['{el}'], vt_pin_none: [], vt_pin_head: ['{name}', '{el}'],
  'vt_ch_n.oak_wayfarer_chest': [], 'vt_ch_n.gilt_crucible_coffer': [], 'vt_ch_n.frost_vault_strongbox': [], 'vt_ch_n.nightlord_eclipse_casket': [],
  'vt_ch_l.oak_wayfarer_chest': [], 'vt_ch_l.gilt_crucible_coffer': [], 'vt_ch_l.frost_vault_strongbox': [], 'vt_ch_l.nightlord_eclipse_casket': [],
  'vt_ch_r.oak_wayfarer_chest': [], 'vt_ch_r.gilt_crucible_coffer': [], 'vt_ch_r.frost_vault_strongbox': [], 'vt_ch_r.nightlord_eclipse_casket': [],
  'vt_wd_n.solar_aegis_dome': [], 'vt_wd_n.frost_bastion_shell': [], 'vt_wd_n.storm_deflect_lattice': [], 'vt_wd_n.nightlord_eclipse_ward': [],
  'vt_wd_a.solar_aegis_dome': [], 'vt_wd_a.frost_bastion_shell': [], 'vt_wd_a.storm_deflect_lattice': [], 'vt_wd_a.nightlord_eclipse_ward': [],
  'vt_wd_e.solar_aegis_dome': [], 'vt_wd_e.frost_bastion_shell': [], 'vt_wd_e.storm_deflect_lattice': [], 'vt_wd_e.nightlord_eclipse_ward': [],
  'vt_wd_t.solar_aegis_dome': [], 'vt_wd_t.frost_bastion_shell': [], 'vt_wd_t.storm_deflect_lattice': [], 'vt_wd_t.nightlord_eclipse_ward': [],
  sn_tab: [], sn_left_title: [], sn_right_title: [],
  'sn_cf.all': [], 'sn_cf.kindled': [], 'sn_cf.unkindled': [],
  'sn_af.all': [], 'sn_af.solar': [], 'sn_af.frost': [], 'sn_af.storm': [], 'sn_af.void': [],
  sn_kindled: [], sn_cold: [], sn_track: [], sn_tracked: [],
  sn_src_boss: [], sn_src_hero: [],
  sn_camp_tally: ['{n}'], sn_art_tally: ['{n}'], sn_ant: ['{s}'],
  sn_empty_camp: [], sn_empty_art: [],
  'sn_cp_n.hearth_bonfire_shrine': [], 'sn_cp_n.frost_lantern_camp': [], 'sn_cp_n.sky_windchime_perch': [], 'sn_cp_n.eclipse_remembrance_altar': [],
  'sn_cp_z.hearth_bonfire_shrine': [], 'sn_cp_z.frost_lantern_camp': [], 'sn_cp_z.sky_windchime_perch': [], 'sn_cp_z.eclipse_remembrance_altar': [],
  'sn_cp_b.hearth_bonfire_shrine': [], 'sn_cp_b.frost_lantern_camp': [], 'sn_cp_b.sky_windchime_perch': [], 'sn_cp_b.eclipse_remembrance_altar': [],
  'sn_ar_n.solar_judgment_pillar': [], 'sn_ar_n.glacial_lance_barrage': [], 'sn_ar_n.tempest_sky_smite': [], 'sn_ar_n.nightlord_eclipse_beam': [],
  'sn_ar_p.solar_judgment_pillar': [], 'sn_ar_p.glacial_lance_barrage': [], 'sn_ar_p.tempest_sky_smite': [], 'sn_ar_p.nightlord_eclipse_beam': [],
  'sn_ar_c.solar_judgment_pillar': [], 'sn_ar_c.glacial_lance_barrage': [], 'sn_ar_c.tempest_sky_smite': [], 'sn_ar_c.nightlord_eclipse_beam': [],
  at_tab: [], at_tab_camps: [], at_left_title: [], at_right_title: [],
  at_wf_all: [], at_wf_built: [], at_wf_blueprint: [],
  at_ws_short: ['{n}'], at_ws_tally: ['{n}'],
  at_ws_built: [], at_ws_plan: [], at_ws_sel: [], at_ws_pick: [],
  at_ws_tier: ['{t}'], at_ws_empty: [],
  'at_ws_n.runesmith_hearth_forge': [], 'at_ws_n.alchemist_distillery_bench': [], 'at_ws_n.starweaver_loom_frame': [], 'at_ws_n.void_transmuter_caldera': [],
  'at_ws_s.runesmith_hearth_forge': [], 'at_ws_s.alchemist_distillery_bench': [], 'at_ws_s.starweaver_loom_frame': [], 'at_ws_s.void_transmuter_caldera': [],
  at_tf_all: [], at_tf_solar: [], at_tf_frost: [], at_tf_storm: [], at_tf_void: [],
  at_th_tally: ['{n}'], at_th_range: ['{m}'],
  at_src_hero: [], at_src_boss: [], at_th_empty: [],
  'at_th_n.solar_radiant_tether': [], 'at_th_n.glacial_frost_chain': [], 'at_th_n.tempest_chain_lightning': [], 'at_th_n.nightlord_void_siphon': [],
  'at_th_e.solar_radiant_tether': [], 'at_th_e.glacial_frost_chain': [], 'at_th_e.tempest_chain_lightning': [], 'at_th_e.nightlord_void_siphon': [],
  'at_th_c.solar_radiant_tether': [], 'at_th_c.glacial_frost_chain': [], 'at_th_c.tempest_chain_lightning': [], 'at_th_c.nightlord_void_siphon': [],
  ar_tab: [], ar_left_title: [], ar_right_title: [],
  ar_tf_all: [], ar_tf_claimed: [], ar_tf_unclaimed: [],
  ar_tr_short: ['{n}'], ar_tr_tally: ['{n}'],
  ar_tr_claimed: [], ar_tr_open: [], ar_tr_sel: [], ar_tr_pick: [], ar_tr_empty: [],
  'ar_tr_n.solar_seraph_plinth': [], 'ar_tr_n.glacial_sovereign_plinth': [], 'ar_tr_n.tempest_dragon_plinth': [], 'ar_tr_n.nightlord_eclipse_plinth': [],
  'ar_tr_e.solar_seraph_plinth': [], 'ar_tr_e.glacial_sovereign_plinth': [], 'ar_tr_e.tempest_dragon_plinth': [], 'ar_tr_e.nightlord_eclipse_plinth': [],
  'ar_tr_b.solar_seraph_plinth': [], 'ar_tr_b.glacial_sovereign_plinth': [], 'ar_tr_b.tempest_dragon_plinth': [], 'ar_tr_b.nightlord_eclipse_plinth': [],
  ar_ef_all: [], ar_ef_solar: [], ar_ef_frost: [], ar_ef_storm: [], ar_ef_void: [],
  ar_fm_tally: ['{n}'], ar_fm_cd: ['{s}'],
  ar_fm_pin: [], ar_fm_pinned: [], ar_fm_empty: [],
  'ar_fm_n.solar_phalanx_blades': [], 'ar_fm_n.glacial_crystal_swords': [], 'ar_fm_n.tempest_arc_drones': [], 'ar_fm_n.nightlord_eclipse_daggers': [],
  'ar_fm_q.solar_phalanx_blades': [], 'ar_fm_q.glacial_crystal_swords': [], 'ar_fm_q.tempest_arc_drones': [], 'ar_fm_q.nightlord_eclipse_daggers': [],
  'ar_fm_c.solar_phalanx_blades': [], 'ar_fm_c.glacial_crystal_swords': [], 'ar_fm_c.tempest_arc_drones': [], 'ar_fm_c.nightlord_eclipse_daggers': [],
  hz_tab: [], hz_left_title: [], hz_right_title: [],
  hz_bf_all: [], hz_bf_lit: [], hz_bf_unlit: [],
  hz_bc_short: ['{n}'], hz_bc_tally: ['{n}'],
  hz_bc_active: [], hz_bc_dark: [], hz_bc_sel: [], hz_bc_pick: [], hz_bc_rad: ['{m}'], hz_bc_empty: [],
  'hz_bc_n.dawn_lighthouse_beacon': [], 'hz_bc_n.frost_aurora_spire': [], 'hz_bc_n.sky_citadel_orrery': [], 'hz_bc_n.eclipse_omen_monolith': [],
  'hz_bc_z.dawn_lighthouse_beacon': [], 'hz_bc_z.frost_aurora_spire': [], 'hz_bc_z.sky_citadel_orrery': [], 'hz_bc_z.eclipse_omen_monolith': [],
  'hz_bc_p.dawn_lighthouse_beacon': [], 'hz_bc_p.frost_aurora_spire': [], 'hz_bc_p.sky_citadel_orrery': [], 'hz_bc_p.eclipse_omen_monolith': [],
  hz_nf_all: [], hz_nf_solar: [], hz_nf_frost: [], hz_nf_storm: [], hz_nf_void: [],
  hz_nv_tally: ['{n}'], hz_nv_chg: ['{s}'], hz_nv_rad: ['{m}'], hz_nv_empty: [],
  'hz_nv_n.solar_corona_nova': [], 'hz_nv_n.glacial_absolute_zero': [], 'hz_nv_n.tempest_maelstrom_surge': [], 'hz_nv_n.nightlord_eclipse_domain': [],
  'hz_nv_p.solar_corona_nova': [], 'hz_nv_p.glacial_absolute_zero': [], 'hz_nv_p.tempest_maelstrom_surge': [], 'hz_nv_p.nightlord_eclipse_domain': [],
  'hz_nv_c.solar_corona_nova': [], 'hz_nv_c.glacial_absolute_zero': [], 'hz_nv_c.tempest_maelstrom_surge': [], 'hz_nv_c.nightlord_eclipse_domain': [],
  vg_tab: [], vg_left_title: [], vg_right_title: [],
  vg_df_all: [], vg_df_active: [], vg_df_unbuilt: [],
  vg_dk_short: ['{n}'], vg_dk_tally: ['{n}'],
  vg_dk_active: [], vg_dk_plan: [], vg_dk_sel: [], vg_dk_pick: [], vg_dk_empty: [],
  'vg_dk_n.harbor_gondola_crane': [], 'vg_dk_n.sky_skiff_mooring': [], 'vg_dk_n.siege_sun_ballista': [], 'vg_dk_n.rift_anchor_winch': [],
  'vg_dk_z.harbor_gondola_crane': [], 'vg_dk_z.sky_skiff_mooring': [], 'vg_dk_z.siege_sun_ballista': [], 'vg_dk_z.rift_anchor_winch': [],
  'vg_dk_p.harbor_gondola_crane': [], 'vg_dk_p.sky_skiff_mooring': [], 'vg_dk_p.siege_sun_ballista': [], 'vg_dk_p.rift_anchor_winch': [],
  vg_wf_all: [], vg_wf_solar: [], vg_wf_frost: [], vg_wf_storm: [], vg_wf_void: [],
  vg_wv_tally: ['{n}'], vg_wv_spd: ['{v}'], vg_wv_span: ['{m}'], vg_wv_empty: [],
  'vg_wv_n.solar_dawn_wave': [], 'vg_wv_n.glacial_moonlight_arc': [], 'vg_wv_n.tempest_gale_crescent': [], 'vg_wv_n.nightlord_destined_cleave': [],
  'vg_wv_a.solar_dawn_wave': [], 'vg_wv_a.glacial_moonlight_arc': [], 'vg_wv_a.tempest_gale_crescent': [], 'vg_wv_a.nightlord_destined_cleave': [],
  'vg_wv_c.solar_dawn_wave': [], 'vg_wv_c.glacial_moonlight_arc': [], 'vg_wv_c.tempest_gale_crescent': [], 'vg_wv_c.nightlord_destined_cleave': [],
  zn_tab: [], zn_left_title: [], zn_right_title: [],
  zn_rf_all: [], zn_rf_active: [], zn_rf_sealed: [],
  zn_rl_short: ['{n}'], zn_rl_tally: ['{n}'],
  zn_rl_active: [], zn_rl_sealed: [], zn_rl_sel: [], zn_rl_pick: [], zn_rl_rad: ['{m}'], zn_rl_empty: [],
  'zn_rl_n.sunforged_sovereign_throne': [], 'zn_rl_n.glacial_astrolabe_lectern': [], 'zn_rl_n.tempest_spire_belltower': [], 'zn_rl_n.nightlord_eclipse_cenotaph': [],
  'zn_rl_h.sunforged_sovereign_throne': [], 'zn_rl_h.glacial_astrolabe_lectern': [], 'zn_rl_h.tempest_spire_belltower': [], 'zn_rl_h.nightlord_eclipse_cenotaph': [],
  'zn_rl_a.sunforged_sovereign_throne': [], 'zn_rl_a.glacial_astrolabe_lectern': [], 'zn_rl_a.tempest_spire_belltower': [], 'zn_rl_a.nightlord_eclipse_cenotaph': [],
  zn_sf_all: [], zn_sf_solar: [], zn_sf_frost: [], zn_sf_storm: [], zn_sf_void: [],
  zn_sm_tally: ['{n}'], zn_sm_chg: ['{p}'], zn_sm_rad: ['{m}'], zn_sm_empty: [],
  'zn_sm_n.solar_phoenix_avatar': [], 'zn_sm_n.glacial_leviathan_coil': [], 'zn_sm_n.tempest_wyrm_spiral': [], 'zn_sm_n.nightlord_astral_hand': [],
  'zn_sm_s.solar_phoenix_avatar': [], 'zn_sm_s.glacial_leviathan_coil': [], 'zn_sm_s.tempest_wyrm_spiral': [], 'zn_sm_s.nightlord_astral_hand': [],
  'zn_sm_c.solar_phoenix_avatar': [], 'zn_sm_c.glacial_leviathan_coil': [], 'zn_sm_c.tempest_wyrm_spiral': [], 'zn_sm_c.nightlord_astral_hand': [],
  dm_tab: [], dm_left_title: [], dm_right_title: [],
  dm_bf_all: [], dm_bf_open: [], dm_bf_sealed: [],
  dm_br_short: ['{n}'], dm_br_tally: ['{n}'],
  dm_br_open: [], dm_br_sealed: [], dm_br_sel: [], dm_br_pick: [], dm_br_span: ['{m}'], dm_br_empty: [],
  'dm_br_n.dawn_arch_viaduct': [], 'dm_br_n.frost_suspension_span': [], 'dm_br_n.sky_aether_causeway': [], 'dm_br_n.abyssal_chain_drawbridge': [],
  'dm_br_c.dawn_arch_viaduct': [], 'dm_br_c.frost_suspension_span': [], 'dm_br_c.sky_aether_causeway': [], 'dm_br_c.abyssal_chain_drawbridge': [],
  'dm_br_f.dawn_arch_viaduct': [], 'dm_br_f.frost_suspension_span': [], 'dm_br_f.sky_aether_causeway': [], 'dm_br_f.abyssal_chain_drawbridge': [],
  dm_sf_all: [], dm_sf_solar: [], dm_sf_frost: [], dm_sf_storm: [], dm_sf_void: [],
  dm_fl_tally: ['{n}'], dm_fl_dur: ['{s}'], dm_fl_rad: ['{m}'], dm_fl_empty: [],
  'dm_fl_n.solar_sanctuary_sigil': [], 'dm_fl_n.glacial_permafrost_field': [], 'dm_fl_n.tempest_conduit_grid': [], 'dm_fl_n.nightlord_eclipse_mire': [],
  'dm_fl_s.solar_sanctuary_sigil': [], 'dm_fl_s.glacial_permafrost_field': [], 'dm_fl_s.tempest_conduit_grid': [], 'dm_fl_s.nightlord_eclipse_mire': [],
  'dm_fl_e.solar_sanctuary_sigil': [], 'dm_fl_e.glacial_permafrost_field': [], 'dm_fl_e.tempest_conduit_grid': [], 'dm_fl_e.nightlord_eclipse_mire': [],
  fm_tab: [], fm_left_title: [], fm_right_title: [],
  fm_of_all: [], fm_of_aligned: [], fm_of_dormant: [],
  fm_ob_short: ['{n}'], fm_ob_tally: ['{n}'],
  fm_ob_aligned: [], fm_ob_dormant: [], fm_ob_sel: [], fm_ob_pick: [], fm_ob_scan: ['{m}'], fm_ob_empty: [],
  'fm_ob_n.solar_heliostat_dome': [], 'fm_ob_n.glacial_star_sextant': [], 'fm_ob_n.tempest_barometer_spire': [], 'fm_ob_n.nightlord_eclipse_orrery': [],
  'fm_ob_p.solar_heliostat_dome': [], 'fm_ob_p.glacial_star_sextant': [], 'fm_ob_p.tempest_barometer_spire': [], 'fm_ob_p.nightlord_eclipse_orrery': [],
  'fm_ob_a.solar_heliostat_dome': [], 'fm_ob_a.glacial_star_sextant': [], 'fm_ob_a.tempest_barometer_spire': [], 'fm_ob_a.nightlord_eclipse_orrery': [],
  fm_mf_all: [], fm_mf_solar: [], fm_mf_frost: [], fm_mf_storm: [], fm_mf_void: [],
  fm_mt_tally: ['{n}'], fm_mt_rad: ['{m}'], fm_mt_empty: [],
  'fm_mt_n.solar_crucible_meteor': [], 'fm_mt_n.glacial_comet_hail': [], 'fm_mt_n.tempest_thunderbolt_lance': [], 'fm_mt_n.nightlord_eclipse_star': [],
  'fm_mt_t.solar_crucible_meteor': [], 'fm_mt_t.glacial_comet_hail': [], 'fm_mt_t.tempest_thunderbolt_lance': [], 'fm_mt_t.nightlord_eclipse_star': [],
  'fm_mt_i.solar_crucible_meteor': [], 'fm_mt_i.glacial_comet_hail': [], 'fm_mt_i.tempest_thunderbolt_lance': [], 'fm_mt_i.nightlord_eclipse_star': [],
  'fm_mt_c.solar_crucible_meteor': [], 'fm_mt_c.glacial_comet_hail': [], 'fm_mt_c.tempest_thunderbolt_lance': [], 'fm_mt_c.nightlord_eclipse_star': [],
  bs_tab: [], bs_left_title: [], bs_right_title: [],
  bs_gf_all: [], bs_gf_unsealed: [], bs_gf_locked: [],
  bs_gt_short: ['{n}'], bs_gt_tally: ['{n}'],
  bs_gt_open: [], bs_gt_locked: [], bs_gt_sel: [], bs_gt_pick: [], bs_gt_span: ['{m}'], bs_gt_empty: [],
  'bs_gt_n.dawn_triumphal_arch': [], 'bs_gt_n.frost_iron_portcullis': [], 'bs_gt_n.tempest_aether_pylon_gate': [], 'bs_gt_n.nightlord_obsidian_gate': [],
  'bs_gt_r.dawn_triumphal_arch': [], 'bs_gt_r.frost_iron_portcullis': [], 'bs_gt_r.tempest_aether_pylon_gate': [], 'bs_gt_r.nightlord_obsidian_gate': [],
  'bs_gt_c.dawn_triumphal_arch': [], 'bs_gt_c.frost_iron_portcullis': [], 'bs_gt_c.tempest_aether_pylon_gate': [], 'bs_gt_c.nightlord_obsidian_gate': [],
  bs_rf_all: [], bs_rf_solar: [], bs_rf_frost: [], bs_rf_storm: [], bs_rf_void: [],
  bs_rt_tally: ['{n}'], bs_rt_len: ['{m}'], bs_rt_empty: [],
  'bs_rt_n.solar_corona_rent': [], 'bs_rt_n.glacial_mirror_fracture': [], 'bs_rt_n.tempest_void_slipstream': [], 'bs_rt_n.nightlord_destined_fissure': [],
  'bs_rt_t.solar_corona_rent': [], 'bs_rt_t.glacial_mirror_fracture': [], 'bs_rt_t.tempest_void_slipstream': [], 'bs_rt_t.nightlord_destined_fissure': [],
  'bs_rt_s.solar_corona_rent': [], 'bs_rt_s.glacial_mirror_fracture': [], 'bs_rt_s.tempest_void_slipstream': [], 'bs_rt_s.nightlord_destined_fissure': [],
  'bs_rt_e.solar_corona_rent': [], 'bs_rt_e.glacial_mirror_fracture': [], 'bs_rt_e.tempest_void_slipstream': [], 'bs_rt_e.nightlord_destined_fissure': [],
  ws_tab: [], ws_left_title: [], ws_right_title: [],
  ws_ff_all: [], ws_ff_flowing: [], ws_ff_dry: [],
  ws_fn_short: ['{n}'], ws_fn_tally: ['{n}'],
  ws_fn_flow: [], ws_fn_dry: [], ws_fn_sel: [], ws_fn_pick: [], ws_fn_rad: ['{m}'], ws_fn_empty: [],
  'ws_fn_n.dawn_sunbasin_fountain': [], 'ws_fn_n.glacial_spring_basin': [], 'ws_fn_n.tempest_aether_geyser': [], 'ws_fn_n.nightlord_ichor_font': [],
  'ws_fn_c.dawn_sunbasin_fountain': [], 'ws_fn_c.glacial_spring_basin': [], 'ws_fn_c.tempest_aether_geyser': [], 'ws_fn_c.nightlord_ichor_font': [],
  'ws_fn_b.dawn_sunbasin_fountain': [], 'ws_fn_b.glacial_spring_basin': [], 'ws_fn_b.tempest_aether_geyser': [], 'ws_fn_b.nightlord_ichor_font': [],
  ws_bf_all: [], ws_bf_solar: [], ws_bf_frost: [], ws_bf_storm: [], ws_bf_void: [],
  ws_pb_tally: ['{n}'], ws_pb_rad: ['{m}'], ws_pb_empty: [],
  'ws_pb_n.solar_aegis_clash': [], 'ws_pb_n.glacial_mirror_riposte': [], 'ws_pb_n.tempest_gale_deflect': [], 'ws_pb_n.nightlord_eclipse_parry': [],
  'ws_pb_t.solar_aegis_clash': [], 'ws_pb_t.glacial_mirror_riposte': [], 'ws_pb_t.tempest_gale_deflect': [], 'ws_pb_t.nightlord_eclipse_parry': [],
  'ws_pb_w.solar_aegis_clash': [], 'ws_pb_w.glacial_mirror_riposte': [], 'ws_pb_w.tempest_gale_deflect': [], 'ws_pb_w.nightlord_eclipse_parry': [],
  'ws_pb_e.solar_aegis_clash': [], 'ws_pb_e.glacial_mirror_riposte': [], 'ws_pb_e.tempest_gale_deflect': [], 'ws_pb_e.nightlord_eclipse_parry': [],
  ch_tab: [], ch_left_title: [], ch_right_title: [],
  ch_tf_all: [], ch_tf_chiming: [], ch_tf_stilled: [],
  ch_tw_short: ['{n}'], ch_tw_tally: ['{n}'],
  ch_tw_chime: [], ch_tw_still: [], ch_tw_sel: [], ch_tw_pick: [], ch_tw_rad: ['{m}'], ch_tw_empty: [],
  'ch_tw_n.dawn_horologium_tower': [], 'ch_tw_n.glacial_pendulum_spire': [], 'ch_tw_n.tempest_gearwork_belfry': [], 'ch_tw_n.nightlord_hourglass_monolith': [],
  'ch_tw_p.dawn_horologium_tower': [], 'ch_tw_p.glacial_pendulum_spire': [], 'ch_tw_p.tempest_gearwork_belfry': [], 'ch_tw_p.nightlord_hourglass_monolith': [],
  'ch_tw_c.dawn_horologium_tower': [], 'ch_tw_c.glacial_pendulum_spire': [], 'ch_tw_c.tempest_gearwork_belfry': [], 'ch_tw_c.nightlord_hourglass_monolith': [],
  ch_cf_all: [], ch_cf_solar: [], ch_cf_frost: [], ch_cf_storm: [], ch_cf_void: [],
  ch_cn_tally: ['{n}'], ch_cn_rad: ['{m}'], ch_cn_dur: ['{s}'], ch_cn_empty: [],
  'ch_cn_n.solar_oath_shackles': [], 'ch_cn_n.glacial_rime_fetters': [], 'ch_cn_n.tempest_arc_tethers': [], 'ch_cn_n.nightlord_destined_chains': [],
  'ch_cn_t.solar_oath_shackles': [], 'ch_cn_t.glacial_rime_fetters': [], 'ch_cn_t.tempest_arc_tethers': [], 'ch_cn_t.nightlord_destined_chains': [],
  'ch_cn_l.solar_oath_shackles': [], 'ch_cn_l.glacial_rime_fetters': [], 'ch_cn_l.tempest_arc_tethers': [], 'ch_cn_l.nightlord_destined_chains': [],
  'ch_cn_e.solar_oath_shackles': [], 'ch_cn_e.glacial_rime_fetters': [], 'ch_cn_e.tempest_arc_tethers': [], 'ch_cn_e.nightlord_destined_chains': [],
  rq_tab: [], rq_left_title: [], rq_right_title: [],
  rq_mf_all: [], rq_mf_honored: [], rq_mf_unclaimed: [],
  rq_mn_short: ['{n}'], rq_mn_tally: ['{n}'],
  rq_mn_honor: [], rq_mn_uncl: [], rq_mn_sel: [], rq_mn_pick: [], rq_mn_rad: ['{m}'], rq_mn_empty: [],
  'rq_mn_n.dawn_paladin_cenotaph': [], 'rq_mn_n.glacial_vanguard_stele': [], 'rq_mn_n.tempest_valkyrie_obelisk': [], 'rq_mn_n.nightlord_requiem_spire': [],
  'rq_mn_c.dawn_paladin_cenotaph': [], 'rq_mn_c.glacial_vanguard_stele': [], 'rq_mn_c.tempest_valkyrie_obelisk': [], 'rq_mn_c.nightlord_requiem_spire': [],
  'rq_mn_a.dawn_paladin_cenotaph': [], 'rq_mn_a.glacial_vanguard_stele': [], 'rq_mn_a.tempest_valkyrie_obelisk': [], 'rq_mn_a.nightlord_requiem_spire': [],
  rq_ef_all: [], rq_ef_solar: [], rq_ef_frost: [], rq_ef_storm: [], rq_ef_void: [],
  rq_ex_tally: ['{n}'], rq_ex_rad: ['{m}'], rq_ex_empty: [],
  'rq_ex_n.solar_verdict_cleave': [], 'rq_ex_n.glacial_shatter_judgment': [], 'rq_ex_n.tempest_thunder_verdict': [], 'rq_ex_n.nightlord_destined_end': [],
  'rq_ex_t.solar_verdict_cleave': [], 'rq_ex_t.glacial_shatter_judgment': [], 'rq_ex_t.tempest_thunder_verdict': [], 'rq_ex_t.nightlord_destined_end': [],
  'rq_ex_b.solar_verdict_cleave': [], 'rq_ex_b.glacial_shatter_judgment': [], 'rq_ex_b.tempest_thunder_verdict': [], 'rq_ex_b.nightlord_destined_end': [],
  'rq_ex_f.solar_verdict_cleave': [], 'rq_ex_f.glacial_shatter_judgment': [], 'rq_ex_f.tempest_thunder_verdict': [], 'rq_ex_f.nightlord_destined_end': [],
  sl_tab: [], sl_left_title: [], sl_right_title: [],
  sl_pf_all: [], sl_pf_warmed: [], sl_pf_sheltered: [],
  sl_pv_short: ['{n}'], sl_pv_tally: ['{n}'],
  sl_pv_warm: [], sl_pv_shelt: [], sl_pv_sel: [], sl_pv_pick: [], sl_pv_rad: ['{m}'], sl_pv_empty: [],
  'sl_pv_n.dawn_colonnade_gazebo': [], 'sl_pv_n.glacial_crystal_arbor': [], 'sl_pv_n.tempest_wind_pavilion': [], 'sl_pv_n.nightlord_veil_rotunda': [],
  'sl_pv_c.dawn_colonnade_gazebo': [], 'sl_pv_c.glacial_crystal_arbor': [], 'sl_pv_c.tempest_wind_pavilion': [], 'sl_pv_c.nightlord_veil_rotunda': [],
  'sl_pv_a.dawn_colonnade_gazebo': [], 'sl_pv_a.glacial_crystal_arbor': [], 'sl_pv_a.tempest_wind_pavilion': [], 'sl_pv_a.nightlord_veil_rotunda': [],
  sl_ef_all: [], sl_ef_solar: [], sl_ef_frost: [], sl_ef_storm: [], sl_ef_void: [],
  sl_pw_tally: ['{n}'], sl_pw_rad: ['{m}'], sl_pw_empty: [],
  'sl_pw_n.solar_flare_ripple': [], 'sl_pw_n.glacial_frost_nova': [], 'sl_pw_n.tempest_sonic_boom': [], 'sl_pw_n.nightlord_abyssal_toll': [],
  'sl_pw_t.solar_flare_ripple': [], 'sl_pw_t.glacial_frost_nova': [], 'sl_pw_t.tempest_sonic_boom': [], 'sl_pw_t.nightlord_abyssal_toll': [],
  'sl_pw_w.solar_flare_ripple': [], 'sl_pw_w.glacial_frost_nova': [], 'sl_pw_w.tempest_sonic_boom': [], 'sl_pw_w.nightlord_abyssal_toll': [],
  'sl_pw_e.solar_flare_ripple': [], 'sl_pw_e.glacial_frost_nova': [], 'sl_pw_e.tempest_sonic_boom': [], 'sl_pw_e.nightlord_abyssal_toll': [],
  vs_tab: [], vs_left_title: [], vs_right_title: [],
  vs_sf_all: [], vs_sf_lit: [], vs_sf_unlit: [],
  vs_sp_short: ['{n}'], vs_sp_tally: ['{n}'],
  vs_sp_lit: [], vs_sp_unlit: [], vs_sp_sel: [], vs_sp_pick: [], vs_sp_rad: ['{m}'], vs_sp_empty: [],
  'vs_sp_n.solar_lantern_spire': [], 'vs_sp_n.glacial_bell_shrine': [], 'vs_sp_n.tempest_beacon_minaret': [], 'vs_sp_n.nightlord_eclipse_belfry': [],
  'vs_sp_c.solar_lantern_spire': [], 'vs_sp_c.glacial_bell_shrine': [], 'vs_sp_c.tempest_beacon_minaret': [], 'vs_sp_c.nightlord_eclipse_belfry': [],
  'vs_sp_a.solar_lantern_spire': [], 'vs_sp_a.glacial_bell_shrine': [], 'vs_sp_a.tempest_beacon_minaret': [], 'vs_sp_a.nightlord_eclipse_belfry': [],
  vs_ef_all: [], vs_ef_solar: [], vs_ef_frost: [], vs_ef_storm: [], vs_ef_void: [],
  vs_sl_tally: ['{n}'], vs_sl_rad: ['{m}'], vs_sl_empty: [],
  'vs_sl_n.solar_radiant_draw': [], 'vs_sl_n.glacial_mirror_sever': [], 'vs_sl_n.tempest_gale_judgement': [], 'vs_sl_n.nightlord_void_sever': [],
  'vs_sl_t.solar_radiant_draw': [], 'vs_sl_t.glacial_mirror_sever': [], 'vs_sl_t.tempest_gale_judgement': [], 'vs_sl_t.nightlord_void_sever': [],
  'vs_sl_w.solar_radiant_draw': [], 'vs_sl_w.glacial_mirror_sever': [], 'vs_sl_w.tempest_gale_judgement': [], 'vs_sl_w.nightlord_void_sever': [],
  'vs_sl_e.solar_radiant_draw': [], 'vs_sl_e.glacial_mirror_sever': [], 'vs_sl_e.tempest_gale_judgement': [], 'vs_sl_e.nightlord_void_sever': [],
  ag_tab: [], ag_left_title: [], ag_right_title: [],
  ag_bf_all: [], ag_bf_kindled: [], ag_bf_unlit: [],
  ag_br_short: ['{n}'], ag_br_tally: ['{n}'],
  ag_br_kind: [], ag_br_unlit: [], ag_br_sel: [], ag_br_pick: [], ag_br_rad: ['{m}'], ag_br_empty: [],
  'ag_br_n.solar_hearth_brazier': [], 'ag_br_n.glacial_cairn_brazier': [], 'ag_br_n.tempest_arc_brazier': [], 'ag_br_n.nightlord_censer_brazier': [],
  'ag_br_c.solar_hearth_brazier': [], 'ag_br_c.glacial_cairn_brazier': [], 'ag_br_c.tempest_arc_brazier': [], 'ag_br_c.nightlord_censer_brazier': [],
  'ag_br_a.solar_hearth_brazier': [], 'ag_br_a.glacial_cairn_brazier': [], 'ag_br_a.tempest_arc_brazier': [], 'ag_br_a.nightlord_censer_brazier': [],
  ag_ef_all: [], ag_ef_solar: [], ag_ef_frost: [], ag_ef_storm: [], ag_ef_void: [],
  ag_dm_tally: ['{n}'], ag_dm_rad: ['{m}'], ag_dm_empty: [],
  'ag_dm_n.solar_bastion_dome': [], 'ag_dm_n.glacial_prism_aegis': [], 'ag_dm_n.tempest_vortex_barrier': [], 'ag_dm_n.nightlord_eclipse_sanctum': [],
  'ag_dm_t.solar_bastion_dome': [], 'ag_dm_t.glacial_prism_aegis': [], 'ag_dm_t.tempest_vortex_barrier': [], 'ag_dm_t.nightlord_eclipse_sanctum': [],
  'ag_dm_s.solar_bastion_dome': [], 'ag_dm_s.glacial_prism_aegis': [], 'ag_dm_s.tempest_vortex_barrier': [], 'ag_dm_s.nightlord_eclipse_sanctum': [],
  'ag_dm_e.solar_bastion_dome': [], 'ag_dm_e.glacial_prism_aegis': [], 'ag_dm_e.tempest_vortex_barrier': [], 'ag_dm_e.nightlord_eclipse_sanctum': [],
  bc_tab: [], bc_left_title: [], bc_right_title: [],
  bc_af_all: [], bc_af_consecrated: [], bc_af_dormant: [],
  bc_ar_short: ['{n}'], bc_ar_tally: ['{n}'],
  bc_ar_cons: [], bc_ar_dorm: [], bc_ar_sel: [], bc_ar_pick: [], bc_ar_rad: ['{m}'], bc_ar_empty: [],
  'bc_ar_n.solar_triumph_archway': [], 'bc_ar_n.glacial_vault_archway': [], 'bc_ar_n.tempest_gale_archway': [], 'bc_ar_n.nightlord_omen_archway': [],
  'bc_ar_p.solar_triumph_archway': [], 'bc_ar_p.glacial_vault_archway': [], 'bc_ar_p.tempest_gale_archway': [], 'bc_ar_p.nightlord_omen_archway': [],
  'bc_ar_a.solar_triumph_archway': [], 'bc_ar_a.glacial_vault_archway': [], 'bc_ar_a.tempest_gale_archway': [], 'bc_ar_a.nightlord_omen_archway': [],
  bc_ef_all: [], bc_ef_solar: [], bc_ef_frost: [], bc_ef_storm: [], bc_ef_void: [],
  bc_vl_tally: ['{n}'], bc_vl_rad: ['{m}'], bc_vl_empty: [],
  'bc_vl_n.solar_lance_rain': [], 'bc_vl_n.glacial_icicle_hail': [], 'bc_vl_n.tempest_bolt_barrage': [], 'bc_vl_n.nightlord_comet_verdict': [],
  'bc_vl_t.solar_lance_rain': [], 'bc_vl_t.glacial_icicle_hail': [], 'bc_vl_t.tempest_bolt_barrage': [], 'bc_vl_t.nightlord_comet_verdict': [],
  'bc_vl_s.solar_lance_rain': [], 'bc_vl_s.glacial_icicle_hail': [], 'bc_vl_s.tempest_bolt_barrage': [], 'bc_vl_s.nightlord_comet_verdict': [],
  'bc_vl_e.solar_lance_rain': [], 'bc_vl_e.glacial_icicle_hail': [], 'bc_vl_e.tempest_bolt_barrage': [], 'bc_vl_e.nightlord_comet_verdict': [],
  ec_tab: [], ec_left_title: [], ec_right_title: [],
  ec_of_all: [], ec_of_sworn: [], ec_of_dormant: [],
  ec_ob_short: ['{n}'], ec_ob_tally: ['{n}'],
  ec_ob_sworn: [], ec_ob_dorm: [], ec_ob_sel: [], ec_ob_pick: [], ec_ob_rad: ['{m}'], ec_ob_empty: [],
  'ec_ob_n.solar_covenant_obelisk': [], 'ec_ob_n.glacial_oath_pillar': [], 'ec_ob_n.tempest_gale_monolith': [], 'ec_ob_n.nightlord_eclipse_stele': [],
  'ec_ob_s.solar_covenant_obelisk': [], 'ec_ob_s.glacial_oath_pillar': [], 'ec_ob_s.tempest_gale_monolith': [], 'ec_ob_s.nightlord_eclipse_stele': [],
  'ec_ob_a.solar_covenant_obelisk': [], 'ec_ob_a.glacial_oath_pillar': [], 'ec_ob_a.tempest_gale_monolith': [], 'ec_ob_a.nightlord_eclipse_stele': [],
  ec_ef_all: [], ec_ef_solar: [], ec_ef_frost: [], ec_ef_storm: [], ec_ef_void: [],
  ec_np_tally: ['{n}'], ec_np_rad: ['{m}'], ec_np_empty: [],
  'ec_np_n.solar_zenith_column': [], 'ec_np_n.glacial_spire_eruption': [], 'ec_np_n.tempest_fulmination_pillar': [], 'ec_np_n.nightlord_abyssal_pillar': [],
  'ec_np_t.solar_zenith_column': [], 'ec_np_t.glacial_spire_eruption': [], 'ec_np_t.tempest_fulmination_pillar': [], 'ec_np_t.nightlord_abyssal_pillar': [],
  'ec_np_b.solar_zenith_column': [], 'ec_np_b.glacial_spire_eruption': [], 'ec_np_b.tempest_fulmination_pillar': [], 'ec_np_b.nightlord_abyssal_pillar': [],
  'ec_np_e.solar_zenith_column': [], 'ec_np_e.glacial_spire_eruption': [], 'ec_np_e.tempest_fulmination_pillar': [], 'ec_np_e.nightlord_abyssal_pillar': [],
  hl_tab: [], hl_left_title: [], hl_right_title: [],
  hl_tf_all: [], hl_tf_bloomed: [], hl_tf_slumbering: [],
  hl_tr_short: ['{n}'], hl_tr_tally: ['{n}'],
  hl_tr_bloom: [], hl_tr_slum: [], hl_tr_sel: [], hl_tr_pick: [], hl_tr_rad: ['{m}'], hl_tr_empty: [],
  'hl_tr_n.solar_sunbough_tree': [], 'hl_tr_n.glacial_frostwillow_tree': [], 'hl_tr_n.tempest_galebanyan_tree': [], 'hl_tr_n.nightlord_ashyew_tree': [],
  'hl_tr_g.solar_sunbough_tree': [], 'hl_tr_g.glacial_frostwillow_tree': [], 'hl_tr_g.tempest_galebanyan_tree': [], 'hl_tr_g.nightlord_ashyew_tree': [],
  'hl_tr_a.solar_sunbough_tree': [], 'hl_tr_a.glacial_frostwillow_tree': [], 'hl_tr_a.tempest_galebanyan_tree': [], 'hl_tr_a.nightlord_ashyew_tree': [],
  hl_ef_all: [], hl_ef_solar: [], hl_ef_frost: [], hl_ef_storm: [], hl_ef_void: [],
  hl_vx_tally: ['{n}'], hl_vx_rad: ['{m}'], hl_vx_empty: [],
  'hl_vx_n.solar_corona_maelstrom': [], 'hl_vx_n.glacial_blizzard_gyre': [], 'hl_vx_n.tempest_cyclone_eye': [], 'hl_vx_n.nightlord_event_horizon': [],
  'hl_vx_t.solar_corona_maelstrom': [], 'hl_vx_t.glacial_blizzard_gyre': [], 'hl_vx_t.tempest_cyclone_eye': [], 'hl_vx_t.nightlord_event_horizon': [],
  'hl_vx_w.solar_corona_maelstrom': [], 'hl_vx_w.glacial_blizzard_gyre': [], 'hl_vx_w.tempest_cyclone_eye': [], 'hl_vx_w.nightlord_event_horizon': [],
  'hl_vx_e.solar_corona_maelstrom': [], 'hl_vx_e.glacial_blizzard_gyre': [], 'hl_vx_e.tempest_cyclone_eye': [], 'hl_vx_e.nightlord_event_horizon': [],
  sr_tab: [], sr_left_title: [], sr_right_title: [],
  sr_cf_all: [], sr_cf_awakened: [], sr_cf_quiet: [],
  sr_cr_short: ['{n}'], sr_cr_tally: ['{n}'],
  sr_cr_awake: [], sr_cr_quiet: [], sr_cr_sel: [], sr_cr_pick: [], sr_cr_rad: ['{m}'], sr_cr_empty: [],
  'sr_cr_n.solar_sunstone_cairn': [], 'sr_cr_n.glacial_rime_cairn': [], 'sr_cr_n.tempest_gale_cairn': [], 'sr_cr_n.nightlord_basalt_cairn': [],
  'sr_cr_r.solar_sunstone_cairn': [], 'sr_cr_r.glacial_rime_cairn': [], 'sr_cr_r.tempest_gale_cairn': [], 'sr_cr_r.nightlord_basalt_cairn': [],
  'sr_cr_a.solar_sunstone_cairn': [], 'sr_cr_a.glacial_rime_cairn': [], 'sr_cr_a.tempest_gale_cairn': [], 'sr_cr_a.nightlord_basalt_cairn': [],
  sr_ef_all: [], sr_ef_solar: [], sr_ef_frost: [], sr_ef_storm: [], sr_ef_void: [],
  sr_cm_tally: ['{n}'], sr_cm_rad: ['{m}'], sr_cm_empty: [],
  'sr_cm_n.solar_zenith_comet': [], 'sr_cm_n.glacial_glacier_meteor': [], 'sr_cm_n.tempest_fulmination_star': [], 'sr_cm_n.nightlord_eclipse_meteor': [],
  'sr_cm_t.solar_zenith_comet': [], 'sr_cm_t.glacial_glacier_meteor': [], 'sr_cm_t.tempest_fulmination_star': [], 'sr_cm_t.nightlord_eclipse_meteor': [],
  'sr_cm_i.solar_zenith_comet': [], 'sr_cm_i.glacial_glacier_meteor': [], 'sr_cm_i.tempest_fulmination_star': [], 'sr_cm_i.nightlord_eclipse_meteor': [],
  'sr_cm_e.solar_zenith_comet': [], 'sr_cm_e.glacial_glacier_meteor': [], 'sr_cm_e.tempest_fulmination_star': [], 'sr_cm_e.nightlord_eclipse_meteor': [],
  md_tab: [], md_left_title: [], md_right_title: [],
  md_df_all: [], md_df_aligned: [], md_df_veiled: [],
  md_dl_short: ['{n}'], md_dl_tally: ['{n}'],
  md_dl_align: [], md_dl_veil: [], md_dl_sel: [], md_dl_pick: [], md_dl_rad: ['{m}'], md_dl_empty: [],
  'md_dl_n.solar_gnomon_dial': [], 'md_dl_n.glacial_solstice_dial': [], 'md_dl_n.tempest_equinox_dial': [], 'md_dl_n.nightlord_umbral_dial': [],
  'md_dl_t.solar_gnomon_dial': [], 'md_dl_t.glacial_solstice_dial': [], 'md_dl_t.tempest_equinox_dial': [], 'md_dl_t.nightlord_umbral_dial': [],
  'md_dl_a.solar_gnomon_dial': [], 'md_dl_a.glacial_solstice_dial': [], 'md_dl_a.tempest_equinox_dial': [], 'md_dl_a.nightlord_umbral_dial': [],
  md_ef_all: [], md_ef_solar: [], md_ef_frost: [], md_ef_storm: [], md_ef_void: [],
  md_sl_tally: ['{n}'], md_sl_rad: ['{m}'], md_sl_empty: [],
  'md_sl_n.solar_sanctum_array': [], 'md_sl_n.glacial_rune_lattice': [], 'md_sl_n.tempest_circuit_seal': [], 'md_sl_n.nightlord_eclipse_array': [],
  'md_sl_t.solar_sanctum_array': [], 'md_sl_t.glacial_rune_lattice': [], 'md_sl_t.tempest_circuit_seal': [], 'md_sl_t.nightlord_eclipse_array': [],
  'md_sl_r.solar_sanctum_array': [], 'md_sl_r.glacial_rune_lattice': [], 'md_sl_r.tempest_circuit_seal': [], 'md_sl_r.nightlord_eclipse_array': [],
  'md_sl_e.solar_sanctum_array': [], 'md_sl_e.glacial_rune_lattice': [], 'md_sl_e.tempest_circuit_seal': [], 'md_sl_e.nightlord_eclipse_array': [],
  as_tab: [], as_left_title: [], as_right_title: [],
  as_of_all: [], as_of_aligned: [], as_of_dormant: [],
  as_or_short: ['{n}'], as_or_tally: ['{n}'],
  as_or_align: [], as_or_dorm: [], as_or_sel: [], as_or_pick: [], as_or_rad: ['{m}'], as_or_empty: [],
  'as_or_n.solar_helios_orrery': [], 'as_or_n.glacial_frost_orrery': [], 'as_or_n.tempest_gale_orrery': [], 'as_or_n.nightlord_eclipse_orrery': [],
  'as_or_s.solar_helios_orrery': [], 'as_or_s.glacial_frost_orrery': [], 'as_or_s.tempest_gale_orrery': [], 'as_or_s.nightlord_eclipse_orrery': [],
  'as_or_a.solar_helios_orrery': [], 'as_or_a.glacial_frost_orrery': [], 'as_or_a.tempest_gale_orrery': [], 'as_or_a.nightlord_eclipse_orrery': [],
  as_ef_all: [], as_ef_solar: [], as_ef_frost: [], as_ef_storm: [], as_ef_void: [],
  as_hl_tally: ['{n}'], as_hl_rad: ['{m}'], as_hl_empty: [],
  'as_hl_n.solar_corona_halo': [], 'as_hl_n.glacial_borealis_halo': [], 'as_hl_n.tempest_cyclone_halo': [], 'as_hl_n.nightlord_umbral_halo': [],
  'as_hl_t.solar_corona_halo': [], 'as_hl_t.glacial_borealis_halo': [], 'as_hl_t.tempest_cyclone_halo': [], 'as_hl_t.nightlord_umbral_halo': [],
  'as_hl_c.solar_corona_halo': [], 'as_hl_c.glacial_borealis_halo': [], 'as_hl_c.tempest_cyclone_halo': [], 'as_hl_c.nightlord_umbral_halo': [],
  'as_hl_e.solar_corona_halo': [], 'as_hl_e.glacial_borealis_halo': [], 'as_hl_e.tempest_cyclone_halo': [], 'as_hl_e.nightlord_umbral_halo': [],
  pm_tab: [], pm_left_title: [], pm_right_title: [],
  pm_bf_all: [], pm_bf_lit: [], pm_bf_unlit: [],
  pm_bc_short: ['{n}'], pm_bc_tally: ['{n}'],
  pm_bc_lit: [], pm_bc_unlit: [], pm_bc_sel: [], pm_bc_pick: [], pm_bc_rad: ['{m}'], pm_bc_empty: [],
  'pm_bc_n.solar_helios_beacon': [], 'pm_bc_n.glacial_prism_beacon': [], 'pm_bc_n.tempest_spire_beacon': [], 'pm_bc_n.nightlord_umbral_beacon': [],
  'pm_bc_s.solar_helios_beacon': [], 'pm_bc_s.glacial_prism_beacon': [], 'pm_bc_s.tempest_spire_beacon': [], 'pm_bc_s.nightlord_umbral_beacon': [],
  'pm_bc_a.solar_helios_beacon': [], 'pm_bc_a.glacial_prism_beacon': [], 'pm_bc_a.tempest_spire_beacon': [], 'pm_bc_a.nightlord_umbral_beacon': [],
  pm_ef_all: [], pm_ef_solar: [], pm_ef_frost: [], pm_ef_storm: [], pm_ef_void: [],
  pm_bm_tally: ['{n}'], pm_bm_rng: ['{m}'], pm_bm_empty: [],
  'pm_bm_n.solar_radiant_ray': [], 'pm_bm_n.glacial_refracted_ray': [], 'pm_bm_n.tempest_rail_arc': [], 'pm_bm_n.nightlord_void_lance': [],
  'pm_bm_t.solar_radiant_ray': [], 'pm_bm_t.glacial_refracted_ray': [], 'pm_bm_t.tempest_rail_arc': [], 'pm_bm_t.nightlord_void_lance': [],
  'pm_bm_c.solar_radiant_ray': [], 'pm_bm_c.glacial_refracted_ray': [], 'pm_bm_c.tempest_rail_arc': [], 'pm_bm_c.nightlord_void_lance': [],
  'pm_bm_e.solar_radiant_ray': [], 'pm_bm_e.glacial_refracted_ray': [], 'pm_bm_e.tempest_rail_arc': [], 'pm_bm_e.nightlord_void_lance': [],
  rg_tab: [], rg_left_title: [], rg_right_title: [],
  rg_rf_all: [], rg_rf_consecrated: [], rg_rf_sealed: [],
  rg_rq_short: ['{n}'], rg_rq_tally: ['{n}'],
  rg_rq_open: [], rg_rq_sealed: [], rg_rq_sel: [], rg_rq_pick: [], rg_rq_rad: ['{m}'], rg_rq_empty: [],
  'rg_rq_n.solar_sun_reliquary': [], 'rg_rq_n.glacial_rime_reliquary': [], 'rg_rq_n.tempest_gale_reliquary': [], 'rg_rq_n.nightlord_dusk_reliquary': [],
  'rg_rq_s.solar_sun_reliquary': [], 'rg_rq_s.glacial_rime_reliquary': [], 'rg_rq_s.tempest_gale_reliquary': [], 'rg_rq_s.nightlord_dusk_reliquary': [],
  'rg_rq_a.solar_sun_reliquary': [], 'rg_rq_a.glacial_rime_reliquary': [], 'rg_rq_a.tempest_gale_reliquary': [], 'rg_rq_a.nightlord_dusk_reliquary': [],
  rg_ef_all: [], rg_ef_solar: [], rg_ef_frost: [], rg_ef_storm: [], rg_ef_void: [],
  rg_gl_tally: ['{n}'], rg_gl_rad: ['{m}'], rg_gl_empty: [],
  'rg_gl_n.solar_sigil_cascade': [], 'rg_gl_n.glacial_frost_cascade': [], 'rg_gl_n.tempest_arc_cascade': [], 'rg_gl_n.nightlord_dusk_cascade': [],
  'rg_gl_t.solar_sigil_cascade': [], 'rg_gl_t.glacial_frost_cascade': [], 'rg_gl_t.tempest_arc_cascade': [], 'rg_gl_t.nightlord_dusk_cascade': [],
  'rg_gl_c.solar_sigil_cascade': [], 'rg_gl_c.glacial_frost_cascade': [], 'rg_gl_c.tempest_arc_cascade': [], 'rg_gl_c.nightlord_dusk_cascade': [],
  'rg_gl_e.solar_sigil_cascade': [], 'rg_gl_e.glacial_frost_cascade': [], 'rg_gl_e.tempest_arc_cascade': [], 'rg_gl_e.nightlord_dusk_cascade': [],
};
const UI_BOOKS_LONG = new Set(Object.keys(UI_BOOKS).filter((k) => k === 'awk_trigger_how' || /^(awk_h|rxn_desc|boss_u|bty_o|sk_desc|bst_sum|atl_s|ms_d|ms_h|enc_tr|enc_rw|enc_tp|lr_veil|lr_body)\./.test(k)));
/** Lane crew's words of step 6 (ui-crew.json), and the slots of those that take any. */
const UI_CREW = ['roster_where', 'roster_level', 'roster_far', 'roster_lost', 'roster_elsewhere',
  'point_at', 'ground_unvisited', 'farther', 'farthest', 'closer', 'closest', 'mark', 'remove', 'cooling', 'recall_bed', 'recall_spawn', 'recall_here', 'no_stone', 'way', 'at', 'at_unwalked',
  'more_places', 'room', 'room_shut', 'room_none', 'road', 'held_row', 'reach', 'rooms_entered', 'rooms_shut',
  'altar_done', 'altar_live', 'altar_tag', 'landmark_detail', 'lm_briar_shrine', 'lm_cinder_foundry', 'lm_crystal_sanctum', 'lm_eclipse_monolith', 'lm_frost_watchtower', 'lm_mycelial_cathedral',
  'lm_seam_wayshrine', 'lm_skyrift_astrolabe', 'lm_sun_obelisk', 'lm_tempest_citadel', 'lm_tide_temple', 'lm_whispering_barrows', 'no_charges', 'no_waystone_charge', 'seam_detail', 'seam_vein',
  'town_detail', 'town_free_charges', 'town_hub', 'town_recall', 'travel_here', 'travel_town', 'travel_waystone', 'waystone', 'waystone_charges', 'waystone_free', 'waystone_linked', 'waystone_tip',
  'dng_seam_catacomb', 'dng_sun_reliquary', 'dng_ashen_sanctum', 'dng_celestial_citadel', 'dng_detail',
  'cav_quartz', 'cav_magma', 'cav_fungal', 'cav_detail',
  'sky_wind_shrine', 'sky_aether_observatory', 'sky_celestial_citadel', 'sky_detail',
  'trial_altar', 'trial_detail',
  'filter_dungeon', 'filter_cavern', 'filter_sky', 'filter_trial'];
const UI_CREW_SLOTS = { cooling: ['{s}'], way: ['{n}', '{dir}'], at: ['{x}', '{z}', '{country}'], at_unwalked: ['{x}', '{z}'], more_places: ['{n}'], road: ['{n}'], held_row: ['{n}'], reach: ['{stone}'], rooms_entered: ['{n}'], rooms_shut: ['{n}'],
  town_detail: ['{rank}', '{n}'], town_free_charges: ['{n}'], waystone_charges: ['{n}'], waystone_free: ['{n}'],
  cav_detail: ['{y}'], sky_detail: ['{y}'] };
{
  const TOWNSFOLK = ['wayfinder', 'provisioner', 'smith', 'apothecary', 'tinker', 'runescribe', 'beastcaller'];
  const ELDERS = ['elder_shade', 'elder_lurker', 'elder_gnawer', 'elder_knight', 'elder_stalker', 'elder_thorn', 'elder_bat', 'elder_ray', 'elder_shard'];
  const BEASTS = mobs.filter((m) => !['boss', 'npc', 'minion'].includes(m.act) && !m.key.startsWith('elder_')).map((m) => m.key);
  const NODES = ['m1', 'm2', 'm3a', 'm3b', 'm4', 'm5', 'm6a', 'm6b', 'r1', 'r2', 'r3a', 'r3b', 'r4', 'r5', 'r6a', 'r6b', 'c1', 'c2', 'c3a', 'c3b', 'c4', 'c5', 'c6a', 'c6b',
    't1', 't2', 't3a', 't3b', 't4', 't5', 't6a', 't6b', 'k1', 'k2', 'k3a', 'k3b', 'k4', 'k5', 'k6a', 'k6b'];
  const ASKS = ['stock', 'nest', 'floor', 'elder', 'hide', 'coal', 'ore', 'fresh', 'caps', 'rust', 'lines', 'breed', 'sandstore', 'altar2', 'fuel'];
  const DESERTER_ASKS = new Set(['sandstore', 'altar2', 'fuel']);
  const R = [];   // [surface, key, file, options]
  const e = (surface, key, file, o = {}) => R.push([surface, key, file, o]);
  // step 6, the core (docs/ui/WIRING.md 6.1)
  for (const k of UI_CORE) e('ui.core', k, 'ui-core', UI_CORE_SLOTS[k] ? { slots: UI_CORE_SLOTS[k] } : {});
  // -- lane benches: entries here
  for (const k of UI_BENCHES) e('ui.benches', k, 'ui-benches', UI_BENCHES_SLOTS[k] ? { slots: UI_BENCHES_SLOTS[k] } : {});
  // -- lane books: entries here
  for (const [k, slots] of Object.entries(UI_BOOKS)) e('ui.books', k, 'ui-books', { ...(slots.length ? { slots } : {}), ...(UI_BOOKS_LONG.has(k) ? { limit: 120 } : {}) });
  // -- lane crew: entries here
  for (const k of UI_CREW) e('ui.crew', k, 'ui-crew', UI_CREW_SLOTS[k] ? { slots: UI_CREW_SLOTS[k] } : {});
  // -- lane menus: entries here
  {
    const CTL_IDS = [
      'move', 'jump_glide', 'sprint', 'sneak_slide', 'dash', 'grapple', 'dive_slam', 'updraft', 'mount', 'zipline',
      'light_combo', 'heavy_art', 'parry', 'skill_cast', 'skill_cycle', 'resonance_ult', 'flask_salve', 'hotbar', 'drop',
      'interact', 'pack_craft', 'journal', 'world_map', 'codex', 'skills_tree', 'pick_block', 'chat_cmd', 'roster_ping', 'pause_hud',
    ];
    const UI_MENUS = [
      'worlds', 'play', 'no_world', 'no_world_how', 'delete_ask', 'undone', 'world_line', 'seed', 'type_name', 'try_in', 'try_again', 'resume', 'crew', 'leave', 'leave_server', 'retry', 'leave_unsaved', 'place', 'here', 'alone', 'done', 'preset_own', 'tab.interface', 'tip.resolution', 'tip.adaptive', 'tip.filtering', 'tip.msaa', 'tip.fxaa', 'tip.bloom', 'tip.tonemap', 'mouse.left', 'mouse.right', 'mouse.middle', 'shed', 'lie', 'fell_at', 'address_empty', 'address_bad', 'name_form', 'wait_minute', 'try_n', 'coords', 'tip.coords', 'seed_ground', 'host', 'host_run', 'host_command', 'host_at', 'host_address', 'host_note',
      'ctl_cat.movement', 'ctl_cat.combat', 'ctl_cat.world',
      'ctl_tab.movement', 'ctl_tab.combat', 'ctl_tab.world',
      ...CTL_IDS.flatMap((id) => ['ctl.' + id, 'ctl_d.' + id]),
      'mix_title', 'mix_master', 'mix_ost', 'mix_sfx', 'mix_compact',
      'gfx_summary', 'gfx_detail',
      'bty_ready', 'bty_head_ready', 'bty_head_active', 'bty_head_open',
    ];
    const UI_MENUS_SLOTS = {
      'delete_ask': ['{name}'], 'world_line': ['{n}', '{date}', '{seed}'], 'try_in': ['{n}'], 'try_n': ['{n}'], 'place': ['{name}', '{address}'], 'here': ['{n}'], 'shed': ['{n}'], 'lie': ['{x}', '{z}'], 'fell_at': ['{x}', '{z}'],
      'mix_compact': ['{m}', '{o}', '{s}'],
      'gfx_summary': ['{preset}', '{dist}', '{fov}'],
      'gfx_detail': ['{res}', '{fx}', '{total}'],
      'bty_head_ready': ['{rank}', '{ready}'],
      'bty_head_active': ['{rank}', '{active}'],
      'bty_head_open': ['{rank}', '{n}'],
    };
    const UI_MENUS_LONG = new Set(CTL_IDS.map((id) => 'ctl_d.' + id));
    for (const k of UI_MENUS) {
      e('ui.menus', k, 'ui-menus', {
        ...(UI_MENUS_SLOTS[k] ? { slots: UI_MENUS_SLOTS[k] } : {}),
        ...(UI_MENUS_LONG.has(k) ? { limit: 96 } : {}),
      });
    }
  }
  // 2.10 (parts 1 and 2)
  for (const k of ['edge', 'weight', 'fire', 'loose', 'fall', 'sun']) e('harm.name', k, 'rpg-harm');
  for (const k of ['growth', 'jelly', 'fungus', 'shade', 'hide', 'stone', 'crystal', 'coal', 'grit', 'lees', 'pale', 'flesh']) e('matter.name', k, 'rpg-harm');
  for (const k of ['draw', 'spore', 'overdrive', 'burn', 'loose', 'carry']) { e('state.name', k, 'rpg-harm'); e('state.does', k, 'rpg-harm', k === 'spore' || k === 'overdrive' ? { slots: ['{n}'] } : {}); e('state.ends', k, 'rpg-harm'); }
  for (const k of ['loose', 'burn', 'down', 'pin', 'grip', 'turned']) e('state.name', 'm_' + k, 'rpg-harm');
  for (const k of BEASTS) e('beast.matter', k, 'rpg-harm', { needs: ['mob:' + k] });
  for (const k of ['burning', 'arm']) e('fall', 'cause.' + k, 'rpg-harm');
  for (const k of ['spore_first', 'draw_on', 'burned_kill', 'rpg_later']) e('toast', k, 'rpg-harm');
  for (const k of ['harm_kind', 'yields', 'turns']) e('tip', k, 'rpg-harm', k === 'harm_kind' ? { slots: ['{kind}'] } : {});
  // 1.9 (part 3)
  for (const k of NODES) { e('skill.name', k, 'rpg-skills'); e('skill.does', k, 'rpg-skills'); }
  for (const k of ['melee', 'ranged', 'magic', 'summon', 'cut']) e('skill.tree', k, 'rpg-skills');
  for (const k of ['points', 'take', 'letgo', 'keep', 'back_at_dawn', 'full', 'no_points', 'needs_row', 'fork_taken', 'deeper_first', 'too_many', 'read_only', 'main_tree']) e('skill.ui', k, 'rpg-skills');
  e('toast', 'practice_back', 'rpg-skills', { slots: ['{n}'] });
  // 3.8, 4.8 (part 4)
  for (const k of ['bench2', 'bench3', 'bench4', 'bench5', 'sealed_bench']) e('block.desc', k, 'rpg-gear', { limit: 90 });
  for (const k of ['title', 'work', 'costs', 'quench_none', 'quench_bar', 'quench_remains', 'quench_elder', 'quench_crystal', 'quench_charge', 'spent', 'too_hard', 'old', 'no_bars', 'no_fuel', 'not_piece', 'not_quench', 'left', 'odds', 'likely', 'slot_piece', 'slot_bars', 'slot_quench']) e('rework.ui', k, 'rpg-gear', { slots: { costs: ['{n}', '{bar}', '{fuel}'], left: ['{n}'], odds: ['{hazard}', '{plain}'], likely: ['{list}'] }[k] });
  e('tip', 'burns', 'rpg-gear');
  for (const k of ['settled', 'bench_spent']) e('toast', k, 'rpg-gear', { limit: 60 });
  for (const k of ['hunter_harness', 'long_pike', 'stone_staff', 'flier_net', 'lees_jar']) e('old.note', k, 'rpg-gear');
  for (const k of ['hunter_harness', 'long_pike', 'stone_staff']) e('gear.desc', k, 'rpg-gear', { voice: 'label', limit: 60 });
  for (const k of ['flier_net', 'lees_jar']) e('item.desc', k, 'rpg-gear', { voice: 'label', limit: 60 });
  // 6.9 (part 5)
  for (const k of ['h.1', 'h.2', 'h.3', 'h.4', 's.1', 's.2', 's.3', 's.4', 's.5']) e('standing.notch', k, 'rpg-standing');
  for (const k of ['h', 's']) { e('standing.rise', k, 'rpg-standing'); e('standing.fall', k, 'rpg-standing'); }
  for (const w of TOWNSFOLK) for (let n = 1; n <= 8; n++) e('folk.loose', `${w}.${n}`, 'rpg-standing', { needs: ['npc:' + w, 'boss:' + n] });
  for (const n of [1, 2, 3, 5, 7, 8]) e('fire.tell', 'altar' + n, 'rpg-standing');
  for (const k of ['fuel_taken', 'night_token', 'walk', 'walk_home', 'walk_refused']) e('fire.say', k, 'rpg-standing', { lines: [1, 2], limit: 100 });
  for (const b of bosses) e('eight.born', b.key, 'rpg-standing', { needs: ['mob:' + b.key, 'boss:' + b.n] });
  for (const k of ['notch_up', 'notch_down']) e('toast', k, 'rpg-standing', { limit: 60, slots: ['{people}', '{opens}'] });
  // the drawn HUD's two lines for a notch passed (docs/ui/DIRECTION.md 5.17)
  e('toast', 'standing_at', 'rpg-standing', { limit: 30, slots: ['{people}', '{n}', '{m}'] });
  for (const k of ['standing_open', 'standing_closed']) e('toast', k, 'rpg-standing', { limit: 80, slots: ['{opens}'] });
  for (const k of ['fuel', 'night', 'walk']) e('fire.ui', k, 'rpg-standing');
  // 5.8 (part 6)
  for (const k of ASKS) {
    const voice = DESERTER_ASKS.has(k) ? 'sand' : 'born';
    const slots = { floor: ['{stone}'], elder: ['{name}'], hide: ['{n}'], coal: ['{n}'], ore: ['{n}', '{item}'], caps: ['{n}'], lines: ['{stone}'], fuel: ['{n}'] }[k];
    e('ask.title', k, 'rpg-asks', slots ? { slots } : {}); e('ask.said', k, 'rpg-asks', { voice }); e('ask.met', k, 'rpg-asks', { voice });
  }
  for (const k of ['none_yet', 'give', 'you_carry', 'met', 'told', 'lapsed', 'pay']) e('ask.ui', k, 'rpg-asks', { slots: { you_carry: ['{n}', '{m}'], pay: ['{n}'] }[k] });
  for (const k of ['ask_new', 'ask_met']) e('toast', k, 'rpg-asks', { limit: 60, slots: ['{name}'] });
  // 8.8 (part 7); the remains' lines are part 1's, which adds the items
  for (const k of ELDERS) {
    e('beast.sight', k, 'rpg-elders', { voice: 'sight', limit: 160, needs: ['mob:' + k] });
    e('beast.kill', k, 'rpg-elders', { needs: ['mob:' + k] });
    e('item.desc', k + '_remains', 'rpg-elders', { limit: 90 });
    e('elder.up', k, 'rpg-elders');
  }
  e('folk.elder', 'wayfinder', 'rpg-elders');
  // 9.11 (part 8)
  for (const k of ['sea_store', 'mud_store', 'quarry_store', 'sand_store', 'air_store']) e('site.sight', k, 'rpg-stores', { limit: 160 });
  for (const k of ['fitted_stone', 'loose_stone']) e('block.desc', k, 'rpg-stores', { limit: 90 });
  for (const k of ['fitted_weak', 'fitted_loose', 'fitted_sets', 'share', 'lees_taken', 'jar_gone', 'store_quiet']) e('toast', k, 'rpg-stores', { limit: 60, slots: { share: ['{items}'], lees_taken: ['{n}'], store_quiet: ['{n}'] }[k] });
  e('banner', 'flood', 'rpg-stores', { limit: 60 });
  // 10.8 (part 9)
  for (const k of ['title', 'travel', 'bed', 'fall', 'known_none', 'cooling', 'no_stone', 'no_charge', 'waystone_invalid', 'fight', 'no_crossing', 'mark_add', 'mark_remove', 'killed', 'near_end']) e('map.ui', k, 'rpg-map', k === 'cooling' ? { slots: ['{s}'] } : k === 'near_end' ? { slots: ['{name}'] } : {});
  for (const k of ['point', 'house', 'danger', 'store', 'stone', 'gate', 'ore', 'path']) e('mark.name', k, 'rpg-map');
  // 7.8 (part 10)
  for (const w of TOWNSFOLK) e('folk.unsupplied', w, 'rpg-turn', { needs: ['npc:' + w] });
  e('folk.draw', 'wayfinder', 'rpg-turn');
  e('banner', 'march_breaks', 'rpg-turn', { limit: 60 });
  // 11.8 (part 10)
  for (const w of TOWNSFOLK) for (const k of ['asked', 'dusk', 'held', 'dark']) e('folk.sit', `${w}.${k}`, 'rpg-stones', { needs: ['npc:' + w] });
  for (const k of ['ask', 'choose', 'least', 'charge', 'too_weak', 'already_held', 'no_sitter', 'held_title', 'hand', 'roads', 'road_here', 'dark', 'held', 'spent']) e('stone.ui', k, 'rpg-stones', k === 'choose' ? { slots: ['{stone}', '{n}'] } : k === 'least' ? { slots: ['{item}'] } : k === 'held_title' ? { slots: ['{stone}'] } : k === 'hand' ? { slots: ['{sitter}', '{hand}'] } : k === 'roads' ? { slots: ['{n}'] } : k === 'road_here' ? { slots: ['{dir}'] } : {});
  for (const k of ['held_dawn', 'stone_dark', 'dusk_pack']) e('banner', k, 'rpg-stones', { limit: 60 });
  e('item.desc', 'spent_charge', 'rpg-stones', { limit: 90 });
  for (const k of ['sitter_lost', 'night_paid']) e('toast', k, 'rpg-stones', { limit: 60, slots: [k === 'sitter_lost' ? '{name}' : '{n}'] });
  e('toast', 'no_rest_held', 'rpg-stones', { limit: 90 });
  // the codex steps of 0.9, by the file of the part that writes them
  const CX = { 'ground:rework': 'rpg-gear', 'ground:settle': 'rpg-gear', 'old:hunter_harness': 'rpg-gear', 'old:long_pike': 'rpg-gear', 'old:stone_staff': 'rpg-gear',
    'old:flier_net': 'rpg-gear', 'old:lees_jar': 'rpg-gear', 'site:sea_store': 'rpg-stores', 'site:mud_store': 'rpg-stores', 'site:quarry_store': 'rpg-stores',
    'site:air_store': 'rpg-stores', 'site:sand_store': 'rpg-stores', 'block:fitted_stone': 'rpg-stores', 'ground:draw': 'rpg-turn', 'ground:held': 'rpg-stones', 'ground:grown': 'rpg-stones' };
  for (const [k, f] of Object.entries(CX)) RPG_ASSIGN.set('codex.seen:' + k, f);
  RPG_ASSIGN.set('codex.sand:site:sand_store', 'rpg-standing'); RPG_ASSIGN.set('codex.sand:people:sand', 'rpg-standing');
  for (const id of RPG_ASSIGN.keys()) { const en = entries.get(id); if (en) en.assign = RPG_ASSIGN.get(id); }
  for (const [surface, key, file, o] of R) {
    const id = `${surface}:${key}`;
    RPG_ASSIGN.set(id, file);
    const have = entries.get(id);
    // an entry the step 4 sweeps already made (an item's or block's line) takes the voice and limit its Text heading gives
    if (have) { have.assign = file; if (o.voice) have.voice = o.voice; if (o.limit) have.limit = o.limit; if (o.lines) have.lines = o.lines; continue; }
    add(surface, key, { ...o, planned: true });
  }
}

// ====================================================================================================
// 2. Sentences that are literals in the code
// ====================================================================================================
/** Every index of `form` in `t`. */
function allAt(t, form) { const out = []; for (let i = t.indexOf(form); i >= 0; i = t.indexOf(form, i + form.length)) out.push(i); return out; }
/** The first form of a needle (quoted three ways, then bare) that occurs in `t`, or null. */
function formIn(t, needle) { return [`'${needle.replace(/'/g, "\\'")}'`, `"${needle}"`, '`' + needle + '`', needle].find((f) => t.includes(f)) ?? null; }
/**
 * Find a literal in a file. Returns { line, now, at }. `now` defaults to the text looked for. `line` is the first line it is on;
 * `at` lists every place it is written, as "file:line", in this file and in each of `alsoIn`, when there is more than one. The loader
 * replaces the literal at every place `at` lists (plan.md J step 4). `alsoAt` gives [file, needle] pairs: the same words written by
 * other code in another form, each place of which is added to `at`.
 */
function find(file, needle, now, alsoIn = [], alsoAt = []) {
  const t = src(file), form = formIn(t, needle);
  // gone from its file: add() takes the places where the source writes the entry's id, and fails where it writes none
  if (!form) return { line: null, now: now ?? needle, missing: `${file}: the text "${needle}" is no longer there` };
  const at = allAt(t, form).map((i) => `${file}:${lineAt(t, i)}`);
  for (const [f, n] of [...alsoIn.map((f) => [f, needle]), ...alsoAt]) {
    const u = src(f), g = formIn(u, n);
    if (!g) continue;
    for (const i of allAt(u, g)) at.push(`${f}:${lineAt(u, i)}`);
  }
  return { line: lineAt(t, t.indexOf(form)), now: now ?? needle, ...(at.length > 1 ? { at } : {}) };
}
/** Whether the literal of L() is gone from its file or from one of the other places it lists. */
function missingOf(file, needle, o) {
  if (GONE.has(file)) return { missing: `${file} is gone and nothing writes the entry's id` };
  if (!formIn(src(file), needle)) return { missing: `${file}: the text "${needle}" is no longer there` };
  for (const [f, n] of [...(o.alsoIn ?? []).map((f) => [f, needle]), ...(o.alsoAt ?? [])]) if (!GONE.has(f) && !formIn(src(f), n)) return { missing: `${f}: the text "${n}" is no longer there` };
  return {};
}
/** One literal sentence: surface, key, file, the text to look for, and what to record as the present text when it differs. */
function L(surface, key, file, needle, o = {}) {
  if (GONE.has(file)) { add(surface, key, { file, line: null, now: o.now, missing: `${surface}:${key}: ${file} is gone and nothing writes the id`, needs: o.needs, voice: o.voice, limit: o.limit, lines: o.lines, note: o.note, empty: o.empty, slots: o.slots }); return; }
  add(surface, key, { file, ...find(file, needle, o.now, o.alsoIn, o.alsoAt), missing: undefined, ...missingOf(file, needle, o), needs: o.needs, voice: o.voice, limit: o.limit, lines: o.lines, note: o.note, empty: o.empty, slots: o.slots });
}
const G = 'src/game.ts', ACT = 'src/sim/actions.ts', EV = 'src/sim/events.ts', TRV = 'src/sim/travel.ts', NPC = 'src/sim/npcs.ts', PLY = 'src/sim/player.ts',
  GATE = 'src/sim/gates.ts', OPS = 'src/sim/invops.ts', CMB = 'src/client/combat.ts', WIN = 'src/ui/web/shell.ts', MENU = 'src/ui/play/menus.ts', HUD = 'src/ui/play/hud.ts',
  QV = 'src/ui/questView.ts', HOST = 'src/net/host.ts', MAIN = 'src/main.ts', IDB = 'src/storage/idb.ts', CH = 'src/sim/cheats.ts', INVC = 'src/client/invclient.ts',
  SRC = 'src/data/sources.ts', RULES = 'src/sim/rules.ts', SIM = 'src/sim/sim.ts', WORKER = 'src/net/worker-client.ts', ROSTER = 'src/ui/play/crew.ts', SOC = 'src/client/social.ts';

// ---- the three attacks ----
L('banner', 'raid.start', EV, 'A raid gathers in the dark', { needs: ['event:raid'] });
L('banner.sub', 'raid.start', EV, 'Hold until dawn or break them', { needs: ['event:raid'] });
L('banner', 'ashen.start', EV, 'A march from the sand country', { needs: ['event:ashen'] });
L('banner.sub', 'ashen.start', EV, 'Beat them off before dusk', { needs: ['event:ashen'] });
L('banner', 'moon.start', EV, "'Amāvassa', 'The moon is dark tonight'", { now: 'Amāvassa', needs: ['event:moon'], note: 'the name of the night, from names.json' });
L('banner.sub', 'moon.start', EV, 'The moon is dark tonight', { needs: ['event:moon'] });
L('banner', 'moon.end', EV, 'The moon sets', { needs: ['event:moon'] });
L('banner', 'raid.won', EV, 'The raid is broken', { needs: ['event:raid'] });
L('banner', 'ashen.won', EV, 'The march is beaten off', { needs: ['event:ashen'] });
L('banner.sub', 'event.won', EV, '`+${coins} coins`', { now: '+{n} coins' });
L('banner', 'raid.lost', EV, 'Dawn scatters the raid', { needs: ['event:raid'] });
L('banner', 'ashen.lost', EV, 'The march turns for home', { needs: ['event:ashen'] });
L('hud', 'event.raid', INVC, 'Night raid', { now: 'Night raid', needs: ['event:raid'], note: 'the name over the raid strip, whose segments count the packs (plan D.2: only feeders count; a sand-country fighter killed in a raid adds nothing)' });
L('hud', 'event.ashen', INVC, 'Sand March  ${ev.k} / ${ev.g}', { now: 'Sand March  {k} / {g}', slots: [], needs: ['event:ashen'],
  note: 'plan D.2: the line shows no count, since the count is of sand-country people killed (rule 12); it is the name of the march alone' });
L('hud', 'event.moon', INVC, "case 'moon': return 'Amāvassa'", { now: 'Amāvassa', needs: ['event:moon'] });
// ---- the eight ----
L('eight.line', 'withdraws', 'src/sim/boss.ts', '${m.def.name} withdraws.', { now: '{name} withdraws.' });
L('eight.line', 'fallen', 'src/sim/loot.ts', '${d.name} has fallen', { now: '{name} has fallen' });
L('eight.line', 'fallen.sub', 'src/sim/loot.ts', 'Check the guide for what this unlocks');
L('eight.line', 'night_only', ACT, 'Kuranga comes up only at night.', { needs: ['boss:7'] });
L('eight.line', 'altar_waits', ACT, 'The altar waits for ${article(name)} ${name}.', { now: 'The altar waits for {a} {item}.' });
add('eight.line', 'dawn_down', { needs: ['boss:7'], planned: true, now: '', slots: ['{name}'], note: 'plan C: the strongest of the deep kind goes back down at dawn' });
// ---- banners of the crew ----
L('banner', 'moved_in', NPC, '${n.name} has moved in', { now: '{name} has moved in' });
L('banner', 'level', PLY, 'Level ${st.level}', { now: 'Level {n}', voice: 'label' });
L('banner.sub', 'level', PLY, '+2 attribute points · press E to spend', { voice: 'label' });
L('banner', 'morning', PLY, "'Morning'", { now: 'Morning' });
L('banner.sub', 'morning', PLY, 'You wake rested');
L('banner.sub', 'first', TRV, 'Click to look around · E for inventory · G for the guide', { voice: 'label', note: 'under the name of the world, the first time a player stands on the ground over the mouth' });
L('banner', 'turning', 'src/sim/worldEvolution.ts', 'The Turning', { voice: 'sight' });
L('banner.sub', 'turning', 'src/sim/worldEvolution.ts', 'Seam veins and pale crystal spires split open', { voice: 'sight' });
L('banner', 'void_sovereign', 'src/sim/voidBoss.ts', 'Kāla-Nāsa, Shape of Night', { voice: 'sight' });
L('banner', 'void_domain', 'src/sim/voidBoss.ts', 'The Astral Singularity', { voice: 'sight' });
// ---- crucible trials ----
add('banner', 'trial.start', { file: 'src/sim/trials.ts', now: 'Crucible: {tier}', slots: ['{tier}'], note: 'banner title when a crucible trial opens' });
add('banner.sub', 'trial.start', { file: 'src/sim/trials.ts', now: 'Waves: {waves}, active modifiers: {mods}', slots: ['{waves}', '{mods}'], note: 'banner subtitle when a crucible trial opens' });
add('banner', 'trial.wave', { file: 'src/sim/trials.ts', now: 'Wave {wave} of {total}', slots: ['{wave}', '{total}'], note: 'banner title when the next crucible wave starts' });
add('banner.sub', 'trial.wave', { file: 'src/sim/trials.ts', now: '{tier} presses on', slots: ['{tier}'], note: 'banner subtitle under the wave number' });
add('banner', 'trial.clear', { file: 'src/sim/trials.ts', now: 'Trial Cleared: {grade}', slots: ['{grade}'], note: 'banner title when all crucible waves are cleared' });
add('banner.sub', 'trial.clear', { file: 'src/sim/trials.ts', now: '{tier} finished in {sec}s', slots: ['{tier}', '{sec}'], note: 'banner subtitle on crucible clear with elapsed seconds' });
add('banner', 'trial.fail', { file: 'src/sim/trials.ts', now: 'The Trial Breaks Off', note: 'banner title when a crucible trial is abandoned or times out' });
add('banner.sub', 'trial.fail', { file: 'src/sim/trials.ts', now: 'The ring closes and the feeders scatter', note: 'banner subtitle when a crucible trial fails' });
add('toast', 'trial_busy', { file: 'src/sim/trials.ts', now: 'A Crucible trial is already under way.', note: 'toast when using a Crucible Altar while another trial is active' });
add('toast', 'trial_stopped', { file: 'src/data/trials.ts', now: 'The Crucible trial has stopped.', note: 'toast when an active crucible trial is stopped' });
add('toast', 'trial_mod_on', { file: 'src/sim/trials.ts', now: 'Trial modifier set: {mod}.', slots: ['{mod}'], note: 'toast when toggling a trial modifier on' });
add('toast', 'trial_mod_off', { file: 'src/sim/trials.ts', now: 'Trial modifier cleared: {mod}.', slots: ['{mod}'], note: 'toast when toggling a trial modifier off' });
add('toast', 'trial_reward', { file: 'src/sim/trials.ts', now: 'Crucible reward ({grade}): +{coins} lees.', slots: ['{grade}', '{coins}'], note: 'toast when a crucible trial pays out its graded reward' });
for (const [k, now] of [
  ['meadow', 'Meadow Trial'],
  ['hollow', 'Hollow Trial'],
  ['rift', 'Island Trial'],
  ['mythic', 'Apex Trial'],
  ['bossrush', 'Great Feeder Rush'],
]) add('trial.tier', k, { file: 'src/data/trials.ts', now, note: 'crucible trial tier name, fills {tier} in trial banners' });
for (const [k, now] of [
  ['bronze', 'Bronze'],
  ['silver', 'Silver'],
  ['gold', 'Gold'],
  ['mythic', 'Apex'],
]) add('trial.grade', k, { file: 'src/data/trials.ts', now, note: 'crucible trial clear grade, fills {grade} in trial clear banner and reward toast' });
for (const [k, now] of [
  ['glass_cannon', 'Glass Cannon'],
  ['resonance_surge', 'Resonance Surge'],
  ['gale_born', 'Gale-Born'],
  ['no_mercy', 'No Mercy'],
]) add('trial.mod', k, { file: 'src/data/trials.ts', now, note: 'crucible trial combat modifier label, fills {mod} in toggle toasts' });
// ---- dynamic world events ----
add('banner', 'wev.blood_eclipse.start', { file: 'src/data/worldEvents.ts', now: 'Blood-Eclipse Surge', note: 'banner title when Blood-Eclipse Surge starts' });
add('banner.sub', 'wev.blood_eclipse.start', { file: 'src/data/worldEvents.ts', now: 'The moon turns red and fierce packs close in', note: 'banner subtitle when Blood-Eclipse Surge starts' });
add('banner', 'wev.blood_eclipse.end', { file: 'src/data/worldEvents.ts', now: 'The Blood-Eclipse Passes', note: 'banner title when Blood-Eclipse Surge ends' });
add('banner.sub', 'wev.blood_eclipse.end', { file: 'src/data/worldEvents.ts', now: 'The crimson rim fades from the sky', note: 'banner subtitle when Blood-Eclipse Surge ends' });
add('banner', 'wev.solar_flare.start', { file: 'src/data/worldEvents.ts', now: 'Solar-Flare Tempest', note: 'banner title when Solar-Flare Tempest starts' });
add('banner.sub', 'wev.solar_flare.start', { file: 'src/data/worldEvents.ts', now: 'Blazing coronal arcs sweep overhead', note: 'banner subtitle when Solar-Flare Tempest starts' });
add('banner', 'wev.solar_flare.end', { file: 'src/data/worldEvents.ts', now: 'The Solar Flare Calms', note: 'banner title when Solar-Flare Tempest ends' });
add('banner.sub', 'wev.solar_flare.end', { file: 'src/data/worldEvents.ts', now: 'The sky cools and the embers settle', note: 'banner subtitle when Solar-Flare Tempest ends' });
add('banner', 'wev.astral_convergence.start', { file: 'src/data/worldEvents.ts', now: 'Astral Rift Convergence', note: 'banner title when Astral Rift Convergence starts' });
add('banner.sub', 'wev.astral_convergence.start', { file: 'src/data/worldEvents.ts', now: 'Fractured violet rifts open high overhead', note: 'banner subtitle when Astral Rift Convergence starts' });
add('banner', 'wev.astral_convergence.end', { file: 'src/data/worldEvents.ts', now: 'The Astral Rifts Close', note: 'banner title when Astral Rift Convergence ends' });
add('banner.sub', 'wev.astral_convergence.end', { file: 'src/data/worldEvents.ts', now: 'The orbiting monoliths drift apart', note: 'banner subtitle when Astral Rift Convergence ends' });
add('toast', 'wev_leader', { file: 'src/sim/worldEvents.ts', now: 'A surge vanguard breaks into the field.', note: 'toast when a dynamic world event wave leader arrives' });
add('toast', 'wev_complete', { file: 'src/sim/worldEvents.ts', now: 'Surge broken: +{coins} lees.', slots: ['{coins}'], note: 'toast when a dynamic world event is broken by kills' });
add('toast', 'wev_stopped', { file: 'src/sim/cheats.ts', now: 'The sky event clears.', note: 'toast when a dynamic world event is stopped by command' });
// ---- toasts ----
L('toast', 'task_done', 'src/sim/quests.ts', 'Guide: ${q.title} ✔  (+${xp} xp)', { now: 'Guide: {title} ✔  (+{xp} xp)', note: 'the tick is not in the font' });
L('toast', 'folk_leaves', NPC, '${d.name} has nowhere to stay and leaves.', { now: '{name} has nowhere to stay and leaves.' });
L('toast', 'gate_dark', GATE, 'The gate goes dark.', { voice: 'sight' });
L('toast', 'gate_ground', GATE, 'Place the gate on the ground.');
L('toast', 'gate_space', GATE, 'The gate needs a clear space 4 wide and 5 tall.');
L('toast', 'pack_full', PLY, 'Inventory full');
L('toast', 'no_room', OPS, 'No room in your pack');
L('toast', 'worn_twice', OPS, 'Already wearing one: a second adds nothing', { alsoIn: [RULES] });
L('toast', 'recipe_here', OPS, 'That recipe cannot be laid out here');
L('toast', 'not_enough', OPS, "'Not enough '", { now: 'Not enough {thing}', note: '{thing} is the name of the token a shop asks for; toast:not_enough_coins is the line when the price is in coins' });
add('toast', 'not_enough_coins', { now: 'Not enough coins', note: 'a shop row paid in coins, when the pack holds too few; the code wrote it as toast:not_enough with the word coins in {thing}' });
L('toast', 'last_footing', PLY, 'You are back on the last footing.', { voice: 'sight' });
L('toast', 'coins', ACT, '`+${coins} coins`', { now: '+{n} coins' });
L('toast', 'kill_coins', 'src/sim/loot.ts', '+${c}c', { now: '+{n}c', voice: 'label',
  note: 'the coins a kill gives, floated up over the creature for the player they go to (src/client/fxplay.ts draws it through hud.floater); the same words as toast:coins' });
L('toast', 'bed_place', PLY, 'A bedroll marks your place only on the living ground.');
L('toast', 'no_rest', PLY, 'You cannot rest with enemies near.');
L('toast', 'bed_set', PLY, 'Spawn point set.');
L('toast', 'folk_ground', ACT, 'Townsfolk settle only on the living ground.', { alsoIn: [NPC] });
L('toast', 'bed_gone', TRV, 'Your bedroll is gone. Returned to the world spawn.');
L('toast', 'bed_lost', PLY, 'Your bedroll is gone.', { note: 'tickSleep, once a second: the block of a bed the player has set is no longer a bed. The player stays where they are; toast:bed_gone is the line when they are sent to the spawn' });
L('toast', 'bait_returned', 'src/sim/boss.ts', 'The offering is returned to you.', { note: 'refund(): a fight ended unfinished and the bait goes back to the player who laid it, into the pack, or into the mail when the pack is full' });
L('toast', 'no_land', TRV, 'No land within reach. Build outward from the gate.');
L('toast', 'restarted', G, 'Server restarted');
L('toast', 'use_at_altar', CMB, 'Use this at its altar. The guide points the way.');
L('toast', 'stone_warm', CMB, 'The stone is still warm.', { voice: 'sight' });
L('toast', 'no_arrows', CMB, 'No arrows');
L('toast', 'no_arm', CMB, 'Not enough mana');
L('toast', 'no_salves', CMB, 'No salves');
L('toast', 'full_health', CMB, 'Already at full health');
L('toast', 'salve_wait', CMB, 'Salves need ${Math.ceil(st.salveCd)}s more', { now: 'Salves need {n}s more' });
L('toast', 'made_at', WIN, "'Made at the '", { now: 'Made at the {station}' });
L('toast', 'made_n', WIN, 'Made ${q.n} ${item(r.out).name}', { now: 'Made {n} {item}' });
L('toast', 'sold', OPS, 'Sold ${itemName(t)}', { now: 'Sold {item} x{n} for {coins} coins', slots: ['{item}', '{n}', '{coins}'], voice: 'label', limit: 90,
  note: 'a stack sold at a shop. Today the code writes the count after the name with " x" and writes no count for one, the join tip:needs_n also has; the line puts {n} where the count is read, and for one the code fills {n} {item} with the name alone' });
L('toast', 'pickup', HUD, '+${n} ${name}  (${total})', { now: '+{n} {item}  ({total})' });
L('toast', 'no_burn', RULES, 'That does not burn', { note: 'a refusal shown as a toast when a thing that is no fuel is put under a furnace (src/sim/invops.ts)' });
L('toast', 'no_smelt', RULES, 'That cannot be smelted', { note: 'a refusal shown as a toast when a thing no furnace works is put in one' });
L('toast', 'needs_forge', RULES, "'Needs a '", { now: 'Needs a {forge}', note: '{forge} is the name of the furnace that works the ore' });
L('toast', 'needs_hotter', RULES, 'hotter forge', { now: 'Needs a hotter forge', note: 'the same refusal when no furnace of the table works the ore' });
add('toast', 'codex_new', { planned: true, slots: ['{subject}'], note: 'plan D: a step of the codex has opened; {subject} is the name of the subject' });
add('toast', 'codex_more', { planned: true, slots: ['{subject}', '{n}'], note: 'the HUD folds the "New in Known" toasts that come together into one: {subject} is the first subject, {n} how many more opened with it (src/ui/play/hud.ts)' });
L('toast', 'resting.one', PLY, '${who} resting (${sleepers.length}/${all.length})', { now: '{name} is resting ({n}/{m})', slots: ['{name}', '{n}', '{m}'], alsoAt: [[PLY, "sleepers[0] + ' is'"]],
  note: 'tickSleep, to everyone on the living ground, when one player is in a bed and not all are; {n} is how many are in a bed and {m} how many the night waits for. The loader writes the whole line through this entry or toast:resting.many' });
L('toast', 'resting.many', PLY, '${who} resting (${sleepers.length}/${all.length})', { now: '{names} and {name} are resting ({n}/{m})', slots: ['{names}', '{name}', '{n}', '{m}'], alsoAt: [[PLY, "' and ' + sleepers.at(-1) + ' are'"]],
  note: 'the same toast when two or more are in a bed; {names} is every name but the last, joined with a comma and a space, and {name} the last' });
L('toast', 'turning', 'src/sim/worldEvolution.ts', 'The Turning opens glowing seam veins across the living ground.', { voice: 'sight' });
L('toast', 'warband_call', 'src/sim/worldEvolution.ts', 'Sand-country warband answers the horn ({n} allies, {s}s).', { slots: ['{n}', '{s}'] });
L('toast', 'warband_end', 'src/sim/worldEvolution.ts', 'The sand-country warband returns to the dunes.');
L('toast', 'void_stance', 'src/sim/voidBoss.ts', 'Stance broken');
L('toast', 'void_staggered', 'src/sim/voidBoss.ts', 'Kāla-Nāsa staggers open for a counter.');
add('toast', 'town_rank_up', { slots: ['{rank}'] });
add('toast', 'bounty_accepted');
add('toast', 'bounty_full');
add('toast', 'bounty_ready');
add('toast', 'bounty_claimed', { slots: ['{coins}', '{xp}'] });
add('toast', 'bounty_refreshed');
add('toast', 'waystone_travel');
// ---- beds and rooms ----
L('bed', 'not_enclosed_big', NPC, 'The room is not enclosed (or is larger than 32 blocks across).');
L('bed', 'not_enclosed', NPC, 'The room is not enclosed.');
L('bed', 'too_small', NPC, 'The room is too small.');
L('bed', 'no_door', NPC, 'The room needs a door.');
L('bed', 'no_light', NPC, 'The room needs a light source.');
L('bed', 'lives_here', NPC, '.name} lives here.', { now: '{name} lives here.' });
L('bed', 'ready', NPC, "'This room is ready. '", { now: 'This room is ready. ' });
L('bed', 'soon', NPC, 'Someone will arrive shortly.');
L('bed', 'all_housed', NPC, 'Everyone has a home.');
// ---- a fall ----
L('fall', 'title', MENU, "'You fell'", { now: 'You fell' });
L('fall', 'rise', MENU, 'Rise again');
L('fall', 'cause.fall', G, 'The ground was farther than it looked');
L('fall', 'cause.lava', G, 'Lava does not negotiate');
L('fall', 'cause.void', G, 'There was nothing under you');
L('fall', 'cause.hunger', G, "'Starved'", { now: 'Starved' });
L('fall', 'cause.slain', G, 'Slain by ${c}', { now: 'Slain by {name}' });
L('fall', 'cause.shot', 'src/sim/projectiles.ts', "'a projectile'", { now: 'Slain by a projectile', note: 'the cause a projectile that strikes a player sends (src/sim/projectiles.ts), which the fall screen writes into fall:cause.slain today (src/game.ts:302); the loader writes this whole line in place of that one when the cause is this literal' });
L('fall', 'cause.none', G, 'You did not get back up', { note: 'shown when a player joins already down; no text may write an arrival\'s death (8.11)' });
L('fall', 'at', G, '  ·  at ${m.at[1]}, ${m.at[2]}, ${m.at[3]}', { now: '  ·  at {x}, {y}, {z}', voice: 'label' });
// ---- the three places ----
L('realm', 'enter.1', TRV, 'No sky here. Bring light.', { needs: ['dim:1'] });
L('realm', 'enter.2', TRV, 'Mind the edges', { needs: ['dim:2'] });
L('realm', 'cross.home', TRV, 'Returning to the living ground', { needs: ['dim:0'] });
L('realm', 'cross.out', TRV, 'Crossing to ${DIM_NAMES[to]}', { now: 'Crossing to {place}' });
L('realm', 'returning', TRV, "'Returning'", { now: 'Returning' });
L('realm', 'raising', G, 'Raising the land');
L('realm', 'compass.in', QV, 'In ${DIM_NAMES[dim]}', { now: 'In {place}', voice: 'label' });
L('realm', 'compass.here', QV, 'You are here', { voice: 'label' });
L('realm', 'compass.altar', QV, 'Nearest altar: ${Math.round(d)} m ${dir}', { now: 'Nearest altar: {n} m {direction}  ({x}, {z})', voice: 'label' });
// the eight directions that fill {direction} of realm:compass.altar, in the order of the list in questView.ts
for (const [k, now] of [['e', 'east'], ['se', 'south-east'], ['s', 'south'], ['sw', 'south-west'], ['w', 'west'], ['nw', 'north-west'], ['n', 'north'], ['ne', 'north-east']])
  L('realm', 'dir.' + k, QV, "['east', 'south-east', 'south', 'south-west', 'west', 'north-west', 'north', 'north-east']", { now, voice: 'label', limit: 12, note: 'the direction of the nearest stone, put into {direction} of realm:compass.altar' });
// the three places as they stand inside a sentence: DIM_NAMES, which fills {place} of realm:compass.in and realm:cross.out
for (const [n, now] of [[0, 'the living ground'], [1, 'the hollow'], [2, 'the islands']])
  L('realm', 'place.' + n, 'src/core/constants.ts', "['the living ground', 'the hollow', 'the islands']", { now, needs: ['dim:' + n], voice: 'label', limit: 24,
    note: 'the name of the place from names.json, with its article in lower case, as it stands inside a sentence; it fills {place} of realm:compass.in (src/ui/questView.ts) and realm:cross.out (src/sim/travel.ts)' });
// ---- prompts ----
L('prompt', 'offer', G, 'Right-click: offer the ${it.name}', { now: 'Right-click: offer the {item}' });
L('prompt', 'needs_bait', G, 'Needs ${article(it.name)} ${it.name}', { now: 'Needs {a} {item}' });
L('prompt', 'trade', G, 'Right-click: trade with ${r.m.def.name}', { now: 'Right-click: trade with {name}' });
add('prompt', 'talk', { now: 'Right-click: speak to {name}', slots: ['{name}'], needs: ['mob:n_walker'], note: 'plan C row 18: the householder on the road, who does not trade; {name} is its name' });
L('prompt', 'night_only', G, 'Answers only at night', { needs: ['boss:7'] });
L('prompt', 'bed', G, 'Right-click: rest / set spawn');
L('prompt', 'room', G, 'Right-click: check this room');
L('prompt', 'berries', G, 'Right-click: pick berries');
L('prompt', 'open', G, 'Right-click: open');
L('prompt', 'needs_pick', G, 'Needs ${article(tier)} ${tier} pick or better', { now: 'Needs {a} {tier} pick or better' });
L('prompt', 'take_control', G, 'Click to take control');
L('prompt', 'resume', MENU, 'Click to resume');
// ---- HUD ----
L('hud', 'no_arrows', HUD, '  ·  no arrows', { now: '  ·  no arrows' });
L('hud', 'saved', HUD, "'Saved'", { now: 'Saved' });
for (const [k, now] of [['act1', 'Act I'], ['act2', 'Act II'], ['act3', 'Act III'], ['act4', 'Act IV']])
  add('awakening.act', k, { file: 'src/ui/play/hud.ts', now, note: '4-Act Awakening progression act label shown on the HUD tracker' });
for (const [k, now] of [
  ['act1_hearth', 'Kindle a workbench or hearth'],
  ['act1_first_scroll', 'Learn a combat art scroll'],
  ['act1_hero_weapon', 'Forge a signature blade or arm'],
  ['act1_vanahar', 'Bring down Vanahar'],
  ['act1_maruhar', 'Bring down Maruhar'],
  ['act2_the_turn', 'Break the seal: slay Kankāl'],
  ['act2_hollow_gate', 'Cross into the Hollow'],
  ['act2_echo_bond', 'Bind a living Echo companion'],
  ['act2_skill_arsenal', 'Learn five combat arts'],
  ['act2_guhamat', 'Bring down Guhamāt'],
  ['act3_islands', 'Ascend to the Islands'],
  ['act3_playstyle_armor', 'Don a 3-piece hero armour set'],
  ['act3_synergy_master', 'Trigger three cross-weapon bursts'],
  ['act3_jimut_ratan', 'Bring down Jīmūt and Ratan'],
  ['act3_starfall', 'Claim a Starfall shard'],
  ['act4_kuranga_nihan', 'Bring down Kuranga and Nihān'],
  ['act4_grand_arsenal', 'Learn twelve combat arts'],
  ['act4_cleft_moon', 'Best Khanda-Candra'],
  ['act4_tempest_eye', 'Best Vajra-Jīmūt'],
  ['act4_solar_crucible', 'Best Sūrya-Kund'],
]) add('awakening.title', k, { file: 'src/sim/awakening.ts', now, note: 'Awakening milestone title shown in HUD tracker and completion toast' });
L('hud', 'level', HUD, 'Lv ${st.level}', { now: 'Lv {n}', alsoAt: [[ROSTER, 'Lv ${m.level}']], note: 'the level on the HUD, and the level of each player in the list held open by Tab (src/ui/roster.ts)' });
L('hud', 'dodged', PLY, "'Dodged'", { now: 'Dodged', note: 'a word that floats up over a player when a blow does no harm' });
L('hud', 'dist.m', HUD, "' m'", { now: '{n} m', limit: 16, alsoAt: [[ROSTER, 'me.z))} m`'], [HUD, '${d} m`']],
  note: 'the distance under the compass marker, below 1000, the distance to another player in the list held open by Tab (src/ui/roster.ts), and the distance on a ping marker in the world (src/ui/hud.ts); {n} is a whole number' });
// the name tag over another player, and the label of a ping
L('hud', 'tag.state', HUD, '${name} · ${STATE_WORD[st]}', { now: '{name} · {state}', limit: 40,
  note: 'the name tag over another player who is away, in a bed, fallen or still loading; {state} is filled from hud:roster.state.away, .asleep, .fallen and .loading by key, as in the list of players, and the bare key is never written' });
L('hud', 'ping.unnamed', HUD, "q.name || 'Ping'", { now: 'Ping', limit: 16,
  note: 'stands in place of the name on a ping marker in the world when the ping carries no name; the loader writes the name, a comma and a space, and then hud:dist.m' });
// the eight points of the compass strip, in the order of COMPASS_NAMES (every other one is drawn small)
for (const [k, now] of [['n', 'N'], ['ne', 'NE'], ['e', 'E'], ['se', 'SE'], ['s', 'S'], ['sw', 'SW'], ['w', 'W'], ['nw', 'NW']])
  L('hud', 'compass.' + k, HUD, "['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW']", { now, limit: 3, note: 'a point of the compass strip at the top of the screen; one to three letters' });
{
}
// the list of players, shown while Tab is held
L('hud', 'roster.alone', ROSTER, 'Only you are here', { note: 'the head of the list of players when no one else is on the server' });
L('hud', 'roster.count', ROSTER, '${list.length} here', { now: '{n} here', note: 'the head of the list of players; {n} is how many are on the server, the player included, and is 2 or more' });
L('hud', 'roster.you', ROSTER, "m.self ? 'you'", { now: 'you', limit: 16, note: 'stands in the distance column of the list, on the player\'s own row' });
for (const [k, now] of [['away', 'away'], ['asleep', 'asleep'], ['fallen', 'fallen'], ['loading', 'arriving']])
  L('hud', 'roster.state.' + k, SOC, "away: 'away', asleep: 'asleep', fallen: 'fallen', loading: 'arriving'", { now, limit: 16,
    note: { away: 'after the place of a player whose connection is gone and not yet given up', asleep: 'after the place of a player in a bed', fallen: 'after the place of a player who has fallen and not yet risen', loading: 'after the place of a player whose ground is still loading' }[k] + ', in the list of players and on the name tag; in the list the loader joins the place and this word with a comma and a space' });
// ---- windows ----
for (const [k, text] of [['guide', 'Guide'], ['can_make', 'Can make'], ['none_match', 'Nothing here matches'], ['chest', 'Chest'],
  ['take_all', 'Take all']]) L('win', k, WIN, `'${text}'`, { now: text, limit: 24 });
// the labels under the armour slots; the same three words fill {slot} of tip:slot_empty
for (const [k, now] of [['head', 'Head'], ['body', 'Body'], ['legs', 'Legs']]) L('win', 'slot.' + k, WIN, "['Head', 'Body', 'Legs']", { now, limit: 10, note: 'the label under an armour slot, and the word put into {slot} of tip:slot_empty' });
L('win', 'search', WIN, "placeholder = 'Search'", { now: 'Search', limit: 14 });
L('win', 'book.keys', WIN, 'Click: lay out · Right-click: craft one · Shift-click: craft all', { limit: 80 });
L('win', 'chest.take_tip', WIN, 'Move everything into your pack', { limit: 60 });
L('win', 'chest.stack_tip', WIN, 'Move stacks the chest already holds out of your backpack (not the hotbar)', { limit: 90 });
for (const [k, text] of [['defense', 'Defense'], ['critical', 'Critical'], ['speed', 'Speed']]) L('win', 'stats.' + k, WIN, `>${text}<`, { now: text, limit: 16 });
L('win', 'stats.to_spend', WIN, '${st.points} to spend', { now: '{n} to spend', limit: 20, note: 'how many attribute points are unspent' });
// buttons and slot labels written once each in the windows
L('win', 'stash', WIN, "'Stash'", { limit: 10, note: 'the chest button whose tooltip is win:chest.stack_tip' });
L('win', 'sort', WIN, "'Sort'", { limit: 10, note: 'the button in the chest and in the pack' });
L('win', 'slot.fuel', WIN, "'Fuel'", { limit: 10, note: 'the label under the furnace slot that takes fuel' });
L('win', 'forge', WIN, "'Forge'", { limit: 24, note: 'the title of the furnace window when the block under it has no name; with a name the title is that name' });
// plan D: the codex window. Its title is a name and comes from names.json; these are its headings and its empty state.
for (const [k, why] of [['codex.none', 'shown in the codex before anything is known'], ['codex.sight', 'heading of a bestiary step: first sight'], ['codex.kill', 'heading: first kill'],
  ['codex.habit', 'heading: many kills'], ['codex.once', 'heading: one thing seen once'], ['codex.loss', 'heading: after the first kill of one of the eight'], ['codex.said', 'heading: what householders say one of the eight is'],
  ['codex.seen', 'heading: what the crew saw'], ['codex.read', 'heading: what the crew makes of it'], ['codex.born', 'heading: what householders say'], ['codex.sand', 'heading: what the Deserter says'],
  ['codex.closed', 'stands in place of a step that has not opened'], ['journal.said', 'heading over the householders\' telling of a task']]) add('win', k, { planned: true, limit: 40, note: 'plan D: ' + why });
// ---- tooltip lines made from numbers ----
const SHIFT_TIPS = new Set(['sell_stack', 'to_chest', 'to_forge', 'equip', 'to_pack', 'to_hotbar', 'take']);
for (const [k, needle, now] of [
  ['slot_empty', ' slot is empty', '{slot} slot is empty'], ['set_completes', 'Completes set: ', 'Completes set: {bonus}'], ['set_breaks', 'Breaks set: ', 'Breaks set: {bonus}'],
  ['cmp_damage', "${dd} damage</div>", '{n} damage'], ['cmp_dps', "${dp} damage per second</div>", '{n} damage per second'], ['worn', 'Already worn: a second one adds nothing', null],
  ['no_difference', 'No difference', null], ['compared', 'Compared with ${esc(itemName(other))}', 'Compared with {name}'], ['sell_stack', 'sell stack for ${sellPrice(s.k) * s.n} coins', 'Shift-click: sell stack for {n} coins'], ['to_chest', "'move to chest'", 'Shift-click: move to chest'],
  ['to_forge', "'load into forge'", 'Shift-click: load into forge'], ['equip', "'equip'", 'Shift-click: equip'], ['to_pack', "'move to backpack'", 'Shift-click: move to backpack'],
  ['to_hotbar', "'move to hotbar'", 'Shift-click: move to hotbar'], ['take', "'take'", 'Shift-click: take'], ['take_half', 'Right-click: take half', null],
  ['damage', "damage${wpn.minion ? ' per hit' : ''}", '{n} {style} damage'], ['rate', 'attacks per second · ${dps} damage per second', '{rate} attacks per second · {dps} damage per second'],
  ['uses_arm', 'Uses ${wpn.mana} mana', 'Uses {n} mana'], ['uses_arrows', 'Uses arrows', null], ['mining', 'Mining power ${d.tool.power} · speed ${d.tool.speed}', 'Mining power {power} · speed {speed}'],
  ['arrow_damage', '+${d.ammoDmg} arrow damage', '+{n} arrow damage'], ['set', 'Set (${n}/3): ${b.text}', 'Set ({n}/3): {bonus}'], ['food', 'Restores ${d.food} hunger', 'Restores {n} hunger'],
  ['heal', 'Restores ${d.heal} health', 'Restores {n} health'], ['arm', 'Restores ${d.restoreMana} mana', 'Restores {n} mana'], ['fuel', 'Fuel: burns ${d.fuel}s', 'Fuel: burns {n}s'],
  ['light', 'Gives off light', null], ['craft_anywhere', 'Craft anywhere', null], ['made_at', "'Made at: '", 'Made at: {station}'],
  ['makes', 'Makes up to ${most * r.n}', 'Makes up to {n}'],
]) L('tip', k, WIN, needle, { now: now ?? needle, needs: k === 'craft_anywhere' ? ['station:hand'] : undefined, alsoAt: SHIFT_TIPS.has(k) ? [[WIN, "'Shift-click: '"]] : undefined,
  note: k === 'damage' ? '{style} is the way of fighting in lower case; for a totem the code adds " per hit"' : k === 'slot_empty' ? '{slot} is the text of win:slot.head, win:slot.body or win:slot.legs'
    : SHIFT_TIPS.has(k) ? 'the code writes the words after "Shift-click: ", which it puts in front of them at the place also listed in at; the loader writes this whole line in place of both' : undefined });
for (const [k, needle, now] of [['kind', '${RARITY[r].name} · ${kind}', '{grade} · {kind}']]) L('tip', k, WIN, needle, { now });
// the kind of a thing, put into {kind} above
for (const [k, needle, now] of [['kind.weapon', "' weapon'", '{style} weapon'], ['kind.tool', "'Tool'", 'Tool'], ['kind.armour', "d.armor ? 'Armour'", 'Armour'], ['kind.trinket', "d.acc ? 'Trinket'", 'Trinket'],
  ['kind.food', "'Food'", 'Food'], ['kind.block', "'Block'", 'Block'], ['kind.usable', "'Usable'", 'Usable'], ['kind.material', "'Material'", 'Material']])
  L('tip', k, WIN, needle, { now, limit: 24, note: k === 'kind.weapon' ? 'the kind of a weapon; {style} is the way of fighting' : 'the kind of a thing, put into {kind} of tip:kind' });
L('tip', 'stack', WIN, "' x'", { now: '{item} x{n}', slots: ['{item}', '{n}'], limit: 40, note: 'a name with how many: the head of a recipe tooltip when the recipe makes more than one, a row of the shop\'s buy-back list, and the arrows a held bow will fire next beside its name' });
L('tip', 'needs_n', WIN, '${n} × ${esc(name)}', { now: '{n} x {item} ({have})', note: 'one ingredient of a recipe and how many the pack holds; the multiplication sign is not in the font' });
// where a thing comes from (src/data/sources.ts), under the description of a material and under a missing ingredient. Two are joined in code.
for (const [k, needle, now, note] of [['src.smelt', "'Smelt '", 'Smelt {item}', '{item} is what goes into the furnace'], ['src.hand', 'Craft by hand', null, null],
  ['src.station', "'Craft at the '", 'Craft at the {station}', null], ['src.mine', "'Mine '", 'Mine {block}', '{block} is the block that drops it'],
  ['src.dropped', "'Dropped by '", 'Dropped by {name}', '{name} is a creature'], ['src.dropped_great', "(mb.boss ? 'the ' : '')", 'Dropped by the {name}', '{name} is one of the eight'],
  ['src.sold', "'Sold by the '", 'Sold by the {name}', '{name} is a townsperson'], ['src.chests', 'Found in chests', null, null], ['src.world', 'Found in the world', null, null],
  ['src.any', "'Any '", 'Any {tag}', '{tag} is a kind of ingredient, filled from tag.name:<tag>; the same words head an ingredient line of the recipe tooltip of src/ui/play/stack.ts, also listed in at']])
  L('tip', k, SRC, needle, { now: now ?? needle, note: note ?? undefined, alsoIn: k === 'src.any' ? [WIN] : undefined });
L('tip', 'src.any_in', SRC, "'any '", { now: 'any {tag}', limit: 30, note: 'a kind of ingredient inside a line, as the {item} of tip:src.smelt when a smelt takes any log; {tag} is filled from tag.name:<tag>' });
{
  // the kinds of ingredient: the '#' keys of the recipes and smelts, shown after "Any"
  const t = src(F_RECIPES), seen = new Map();
  for (const m of t.matchAll(/'#(\w+)'/g)) if (!seen.has(m[1])) seen.set(m[1], lineAt(t, m.index));
  if (!seen.size) fail(`${F_RECIPES}: no kind of ingredient ('#' key) was read`);
  for (const [k, line] of seen) add('tag.name', k, { file: F_RECIPES, line, now: k, note: 'fills {tag} of tip:src.any and tip:src.any_in; the key itself is never shown' });
}
{
  const t = src(F_ITEMS);
  for (const [k, needle, now] of [['set.hide', '+1 defense, +4% speed', null], ['set.skydancer', "tx('tip:set.skydancer')", '+28% airborne power (+38% gliding), kills refill wings'],
    ['set.stormcaller', "tx('tip:set.stormcaller')", 'Hovering storm halo arcs lightning at nearby feeders'],
    ['set.duelist', "tx('tip:set.duelist')", 'Dash or parry unleashes a crimson slash wave + resonance'],
    ['set.crucible', "tx('tip:set.crucible')", 'Heavy hits or blows taken erupt a healing molten nova'],
    ['set.melee', '% melee damage, +${2 + ti} defense', '+{pct}% melee damage, +{n} defense'],
    ['set.ranged', '% ranged damage, +${Math.round((0.04 + ti * 0.005) * 100)}% critical chance', '+{pct}% ranged damage, +{crit}% critical chance'],
    ['set.magic', '% crystal-work damage, +${20 + ti * 10} mana', '+{pct}% crystal-work damage, +{n} mana'], ['set.summon', "% totem damage, +${ti >= 6 ? 2 : 1} minion", '+{pct}% totem damage, +{n} minion(s)']]) {
    const i = t.indexOf(needle);
    add('tip', k, { file: F_ITEMS, line: i < 0 ? null : lineAt(t, i), now: now ?? needle, missing: i < 0 ? `${F_ITEMS}: the set bonus text "${needle}" is no longer there` : undefined });
  }
}
{
  // the names of bonuses: STAT_TEXT of the tooltip's model
  const TIPM = 'src/ui/models/tip.ts', t = src(TIPM), a = /const STAT_TEXT[^{]*\{([\s\S]*?)\n\};/.exec(t);
  if (!a) fail(`${TIPM}: STAT_TEXT was not found`);
  else for (const m of a[1].matchAll(/(\w+): \['([^']+)', (?:true|false)\]/g)) add('stat', m[1], { file: TIPM, line: lineAt(t, a.index + a[0].indexOf(a[1]) + m.index), now: shown(m[2]) });
  if (![...entries.keys()].some((k) => k.startsWith('stat:'))) fail(`${TIPM}: no bonus names were read from STAT_TEXT`);
}
// ---- menus ----
L('menu', 'game_name', G, '<h1>PEOPLS CRAFT</h1>', { now: 'PEOPLS CRAFT', voice: 'label', limit: 24, alsoIn: [MAIN], slots: ['{title}'],
  alsoAt: [['src/ui/kit/art/title.ts', "text: 'PEOPLS'"], ['src/ui/kit/art/title.ts', "text: 'CRAFT'"]],
  note: 'the heading of the loading box and of the join, wait and error boxes, and the two words of the mark drawn in the sky of the title screen (src/ui/kit/art/title.ts, one word to a line); the text is the slot alone, and the loader fills {title} with the name of GAME_TITLE in names.json, written in capitals, so the name is never written in a text file' });
// A word the menus write both as a button and as the heading of the screen it opens is one literal, and so one entry.
const MENU_NOTE = {
  paused: 'the heading of the pause screen', controls: 'the button that opens the list of controls, and the heading of that list', settings: 'the button that opens the settings, and the heading over them',
  new_world: 'the button that makes a world when the list has some, and the heading of the screen that makes one', 'tab.picture': 'a tab of the settings',
  'tab.sound': 'a tab of the settings', 'tab.play': 'a tab of the settings', preset: 'the row of the three preset buttons, on the Picture tab of the settings',
};
for (const [k, text] of [['paused', 'Paused'], ['controls', 'Controls'], ['settings', 'Settings'], ['back', 'Back'],
  ['saving', 'Saving...'], ['saved', 'Progress saved'], ['save_late', 'Could not save just now'], ['new_world', 'New world'], ['delete', 'Delete'],
  ['other_tab', 'Open in another tab'], ['create', 'Create world'], ['name_field', 'World name'], ['name_default', 'New World'], ['seed_field', 'Seed (leave blank for a random one)'],
  ['off', 'Off'], ['preset', 'Preset'], ['tab.picture', 'Picture'], ['tab.sound', 'Sound'], ['tab.play', 'Play'],
  ['render_distance', 'Render distance'], ['fov', 'Field of view'], ['resolution', 'Resolution scale'], ['filtering', 'Texture filtering'], ['adaptive', 'Adaptive resolution'], ['bloom', 'Bloom'],
  ['shadows', 'Sun shadows'], ['tonemap', 'Tone mapping'], ['vignette', 'Vignette'], ['msaa', 'Anti-aliasing (MSAA)'], ['fxaa', 'Edge smoothing (FXAA)'], ['clouds', 'Clouds'], ['sway', 'Swaying foliage and waves'],
  ['adapt', 'Eye adaptation'], ['ui_scale', 'UI scale'], ['sensitivity', 'Mouse sensitivity'], ['sfx', 'Effects volume'], ['music', 'Music volume'], ['bob', 'View bobbing'], ['shake', 'Screen shake'],
  ['auto_jump', 'Auto-jump up single blocks'], ['auto_tool', 'Switch tools automatically'], ['fly_toggle', 'Double-tap Space to fly (creative)'], ['raw_mouse', 'Raw mouse input']]) L('menu', k, MENU, `'${text}'`, { now: text, limit: 40, note: MENU_NOTE[k] });
for (const p of ['low', 'medium', 'high']) L('menu', 'preset.' + p, MENU, "['low', 'medium', 'high']", { now: p, limit: 12, note: 'a button of the graphics preset, under menu:preset' });
L('menu', 'unit.chunks', MENU, "' chunks'", { now: '{n} chunks', limit: 20, note: 'the value of the menu:render_distance slider; {n} is the distance in chunks' });
L('menu', 'unit.times', MENU, "'x'", { now: '{n}x', limit: 12, note: 'the value of the menu:filtering slider when it is on; {n} is 2, 4, 8 or 16. At 0 the slider shows menu:off' });
L('menu', 'ui_auto', MENU, "'Auto'", { now: 'Auto', limit: 20, note: 'the value of the menu:ui_scale slider at its leftmost stop: the size is chosen from the window' });
L('menu', 'quick_world', MAIN, 'Quick world', { limit: 28 });
L('menu', 'player_default', MAIN, "'Player'", { now: 'Player', limit: 16, alsoIn: ['src/net/host.ts', 'src/sim/migrate.ts'],
  note: 'the name of the player of a world played alone, and of a world from before names; other players see it over the head and in the list. 1 to 16 letters, digits, spaces, _ or -' });
// ---- joining a server ----
for (const [k, needle, now, note] of [
  ['join.here', 'Join ${here.name}', 'Join {name}', 'the title-screen button on a server\'s own page; {name} is the server\'s name'],
  ['join.server', 'Join a server', null, 'the title-screen button on any other page'],
  ['join.head', 'Join a world', null, 'the heading of the join screen and of a join under way'],
  ['join.players', '${here.name} · ${here.players} of ${here.max} playing', '{name} · {n} of {max} playing', 'the line on the join screen of a server\'s own page'],
  ['join.address', 'Address (host:port)', null, 'the label over the address field'], ['join.name', 'Your name', null, 'the empty name field'],
  ['join.address_hint', 'host:port, as 192.168.1.20:8080', null, 'the placeholder in the empty address field: the form an address takes, with an example'],
  ['join.password', "here ? 'Password'", 'Password', 'the empty password field on a server that has one'],
  ['join.password_maybe', 'Password (if the server has one)', null, 'the empty password field when the server is not known yet'],
  ['join.go', "col, 'Join')", 'Join', 'the button that joins'], ['join.connecting', 'Connecting...', null, 'shown while a join is under way'],
  ['join.cancel', 'Cancel', null, 'gives up a join under way'],
]) L('menu', k, MENU, needle, { now: now ?? needle, limit: 48, note: k === 'join.connecting' ? note + ', on the join screen and on the reconnect path of src/main.ts' : note, alsoAt: k === 'join.connecting' ? [[MAIN, 'Connecting...']] : undefined });
L('menu', 'back_title', MAIN, 'Back to the title', { limit: 28, note: 'the button over the game when a server has closed the connection for good' });
{
  // the list of controls: the second word of each pair in KEYS
  const t = src(MENU), a = /const KEYS: \[string, string\]\[\] = \[([\s\S]*?)\]\];/.exec(t);
  if (!a) fail(`${MENU}: KEYS was not found`);
  else for (const m of (a[1] + ']').matchAll(/\['([^']+)', '([^']+)'\]/g)) {
    // the pairs are the ids of the two columns since the loader (plan.md J step 4); the action is the key of the second
    const k = m[2].startsWith('key:') ? m[2].slice(4) : m[2].toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, ''), line = lineAt(t, a.index + a[0].indexOf(a[1]) + m.index);
    add('key', k, { file: MENU, line, now: shown(m[2]), note: 'for ' + (shown(m[1]) || PREV['key:press.' + k]?.now || m[1]) });
    // the first word of the pair: the key or button, in the left column of the list
    add('key', 'press.' + k, { file: MENU, line, now: shown(m[1]), note: 'the key or button for key:' + k + ', in the left column of the list of controls' });
  }
}
// ---- errors ----
for (const [k, file, text] of [
  ['save_failed', G, 'Save failed. Your progress may not be kept.'], ['no_save', G, 'Saving is unavailable'], ['closed', G, 'The connection was closed.'],
  ['newer.menu', MENU, 'These worlds were saved by a newer version of the game. Nothing will be saved here.'], ['newer.banner', MENU, 'These worlds were saved by a newer version of the game. Progress is lost when the tab closes.'],
  ['newer.pause', MENU, 'Saving is unavailable: a newer version saved these worlds'], ['blocked.menu', MENU, 'This browser is blocking storage. Worlds will not be saved.'],
  ['blocked.banner', MENU, 'This browser is blocking storage. Progress is lost when the tab closes.'], ['blocked.pause', MENU, 'Saving is unavailable in this browser'],
  ['world_open', MAIN, 'This world could not be opened: '], ['world_other_tab', MAIN, 'This world is open in another tab. Close it there to play it here.'], ['tab_holds', IDB, 'Another tab holds this game open: close it to continue.'],
  ['old_page', HOST, 'This page is older than the game it reached. Reload to update.'], ['password_wait', HOST, 'Too many wrong passwords. Wait a minute.'], ['password', HOST, 'Wrong password.'],
  ['name_form', HOST, 'A name is 1 to 16 letters, digits, spaces, _ or -.'], ['name_taken', HOST, 'That name belongs to someone else here.'], ['replaced', HOST, 'Joined from somewhere else.'],
  ['full', HOST, 'The world is full.'], ['character', HOST, 'Your character could not be read.'], ['rate', HOST, 'Too many messages.'], ['chunk_rate', HOST, 'Too many chunk requests.'],
  ['host_message', HOST, 'The host could not handle a message.'], ['slow', HOST, 'The connection cannot keep up.'], ['idle', HOST, 'No movement for 30 seconds.'], ['stopping', HOST, 'The host is stopping.'],
  ['sim_stopped', WORKER, 'the simulation stopped'], ['proto.no_hello', HOST, 'no hello'], ['proto.malformed', HOST, 'malformed message'], ['proto.bad_token', HOST, 'bad token'],
  ['proto.hello_first', HOST, 'hello first'], ['proto.not_move', HOST, 'not a movement message'], ['proto.second_hello', HOST, 'a second hello'], ['proto.sequence', HOST, 'sequence out of order'],
  ['step.aborted', IDB, 'transaction aborted'], ['step.open', IDB, 'open world'], ['step.list', IDB, 'list chunks'], ['step.backup', IDB, 'back up the old world'], ['step.migrate', IDB, 'migrate the world'],
]) L('error', k, file, text, { note: k.startsWith('proto.') ? 'the host closes the connection with it; the page shows it on the loading screen' : k.startsWith('step.') ? 'shown after error:world_open, before the browser\'s own words for the failure' : k === 'sim_stopped' ? 'shown after error:world_open when the simulation gives no reason' : k === 'name_form' ? 'the host answers with it, and on main the join screen writes the same sentence before it sends anything' : undefined,
  alsoIn: k === 'name_form' ? [MENU] : undefined });
for (const [k, file, text, note] of [
  ['no_address', MENU, 'Which server? Type its address, for example 192.168.1.20:8080.', 'the join screen, when the address field is empty'],
  ['address', MAIN, 'That is not an address. Type it as host:port, for example 192.168.1.20:8080.', 'the join screen, when the address cannot be read'],
  ['unreachable', MAIN, 'Cannot reach the server. Trying again...', 'the join screen, while the first connection is tried again'],
  ['reconnecting', MAIN, 'Connection lost. Reconnecting...', 'a strip at the top of the screen while a dropped connection is tried again'],
  ['load_timeout', HOST, 'The world did not finish loading in 2 minutes.', 'the host closes the connection with it; the page shows it on the join screen'],
]) L('error', k, file, text, { note });
L('error', 'format_newer', IDB, 'is newer than this build', { now: 'world format {n} is newer than this build', note: 'shown after error:world_open' });
// ---- notes in the chat log (src/client/social.ts adds them; src/ui/chat.ts draws them in italic) ----
L('chat', 'joined', SOC, '${q.name} joined', { now: '{name} joined', note: 'another player has come onto the server' });
L('chat', 'renamed', SOC, '${was} is now ${q.name}', { now: '{old} is now {name}', alsoAt: [[SOC, '${old.name} is now ${q.name}']], note: 'another player has joined again, or is shown, under another name' });
L('chat', 'went', SOC, '${q.name} went to ${realmName(q.dim)}', { now: '{name} went to {place}', note: '{place} is filled from realm:place.<n> by the number of the place, as in realm:compass.in' });
L('chat', 'left', SOC, '${old.name} left', { now: '{name} left', note: 'another player has left the server' });
// ---- the command line ----
for (const [k, needle, now] of [['help', 'commands: give time tp fly creative god heal level kill spawn boss flag event dim gear locate', null], ['unknown_item', "'unknown item '", 'unknown item {key}'],
  ['unknown_creature', "'unknown creature '", 'unknown creature {key}'], ['full', "'inventory full'", 'inventory full'], ['gave', 'gave ${n} ${a[1]}', 'gave {n} {key}'], ['none_found', "'none found'", 'none found'],
  ['time', "'time set'", 'time set'], ['teleported', "'teleported'", 'teleported'], ['healed', "'healed'", 'healed'], ['level', "'level set'", 'level set'], ['cleared', "'cleared'", 'cleared'],
  ['spawned', "'spawned'", 'spawned'], ['failed', "'failed'", 'failed'], ['flag', "'flag set'", 'flag set'], ['event', "'event started'", 'event started'], ['travelling', "'travelling'", 'travelling'],
  ['caps', "'caps set'", 'caps set'], ['filled', "'filled'", 'filled'], ['gear', "' kit'", '{name} kit'], ['located', '${a[1]} at ${o[0]} ${o[1]} ${o[2]}', '{key} at {x} {y} {z}']]) L('cmd', k, CH, needle, { now: now ?? needle,
  note: k === 'gear' ? 'the answer of gear; {name} is the name of the hardness from names.json' : k === 'located' ? 'the answer of locate; {key} is the word typed after locate, and {x} {y} {z} where the nearest one is' : undefined });
L('cmd', 'off', SIM, 'Commands are off on this server.', { note: 'the answer to the command line on a server that allows no commands' });

// ---- literals that are never shown to a player in play ----
// Each stays in the source and is checked to be there, so the list follows the source. None is a surface: the loader leaves them as they are.
const CH5 = 'src/sim/standing.ts';
const NEVER_SHOWN_TEXT = [
  ['src/game.ts', 'chunks  ${c.meshed} meshed', 'the F3 overlay (game.ts debugLines: chunks, draw, cpu, pos, world, ents, view, with facing words such as "north (-z)"): a developer readout of counts, timings and positions, not game text'],
  ['src/game.ts', "'north (-z)', 'west (-x)', 'south (+z)', 'east (+x)'", 'the facing words of the F3 overlay\'s pos line: part of the same developer readout'],
  ['src/ui/play/menus.ts', '${this.fps.toFixed(0)} fps', 'the frame-time line at the head of the F3 overlay: a developer readout'],
  [CH, 'give <item> [count] [setting]', 'the usage line of a developer command, given only to someone typing commands where they are on; its words are argument names'],
  [CH, 'tp <x> <y> <z>', 'a developer command\'s usage line'],
  [CH, 'fill x0 y0 z0 x1 y1 z1 <block>', 'a developer command\'s usage line'],
  [CH, 'spawnat <creature> <x> <y> <z> [yaw]', 'a developer command\'s usage line'],
  [CH, 'hash cx0 cz0 cx1 cz1', 'a developer command\'s usage line'],
  [CH, 'simhash ${fnv(simState(sim)).toString(16)} tick ${sim.tick}', 'a hash of the simulation\'s state, for comparing two runs: a developer readout'],
  [HOST, "'no steps yet'", 'the reply of the tickstats command before the first step: a developer readout of step times, given only where commands are on, like simhash'],
  [HOST, 'return `steps ${n}  p50 ${q(0.5)}', 'the reply of the tickstats command, the step times and the save time: a developer readout, given only where commands are on, like simhash'],
  [CH, "out.push(`${cx},${cz}:",'the reply of the hash command, one hash of blocks for each chunk: a developer readout'],
  [CH, "'fly ' + b.flying", 'a developer toggle answering with its own name and true or false'],
  [CH, "'creative ' + p.modes.creative", 'a developer toggle answering with its own name and true or false'],
  [CH, "'god ' + p.modes.god", 'a developer toggle answering with its own name and true or false'],
  [CH, "'freeze ' + on", 'a developer toggle answering with its own name and true or false'],
  [ACT, "'summoning item'", 'fallback when no item has use summon<n>; every altar has a bait in src/data/items.ts, so eight.line:altar_waits always names one'],
  [CH, "'flag <name>'", 'a developer command\'s usage line'],
  [CH, "'event raid|moon|ashen'", 'a developer command\'s usage line'],
  [CH, "'worldevent blood_eclipse|solar_flare|astral_convergence|off'", 'a developer command\'s usage line'],
  [MAIN, "new Error('the simulation runs on the server')", 'the rejection of the developer tools\' ask on a joined client: it reaches only a developer\'s console, never a player'],
  [G, 'draw    ${info.render.calls} calls', 'a line of the F3 overlay: part of the same developer readout'],
  [G, 'cpu     chunks ${this.prof.world', 'a line of the F3 overlay: part of the same developer readout'],
  [G, 'pos     ${p.x.toFixed(2)}', 'a line of the F3 overlay: part of the same developer readout'],
  [G, 'world   ${DIMS[this.dim].name}', 'a line of the F3 overlay: part of the same developer readout'],
  [G, 'ents    ${this.ents.mobCount} creatures', 'a line of the F3 overlay: part of the same developer readout'],
  [G, 'view    ${w.renderDist} chunks', 'a line of the F3 overlay: part of the same developer readout'],
  [CH, 'fill x0 y0 z0 x1 y1 z1 <block>: at most ${FILL_MAX} blocks', 'a developer command\'s usage line, with the most it may fill'],
  [CH, 'hash cx0 cz0 cx1 cz1: at most ${HASH_MAX} chunks', 'a developer command\'s usage line, with the most it may hash'],
  [HOST, "' ms (p99/max)' : '\\nphase timers started'", 'the second line of the tickstats reply, the times of each phase of a step: part of the same developer readout'],
  ['src/data/blocks.ts', "'block table exceeds Uint8 range'", 'an assertion on the block table, thrown as the module loads: it fails only in a broken build, which the tests stop, and reaches a developer\'s console'],
  ['src/data/blocks.ts', "'unknown block: '", 'thrown when code names a block key the table lacks: a fault of the build that the tests stop, never a state of play'],
  ['src/data/items.ts', "'unknown item: '", 'thrown when code names an item key the table lacks: a fault of the build that the tests stop, never a state of play'],
  ['src/data/mobs.ts', "'unknown mob: '", 'thrown when code names a creature key the table lacks: a fault of the build that the tests stop, never a state of play'],
  ...[['font/face.ts', '${face} face: a group has'], ['font/face.ts', '${face} face: ${names.length} names'], ['font/face.ts', '${face} face: glyph ${ch} is missing row'], ['font/face.ts', '${face} face: glyph ${ch} is not'],
    ['font/face.ts', '${face} face: glyph ${ch} is drawn twice'], ['font/face.ts', 'text face: glyph ${ch} is drawn twice'], ['palette.ts', 'palette: names or codes are not unique'], ['palette.ts', 'palette: no colour'],
    ['pixmap.ts', 'pixmap ${name}: no rows'], ['pixmap.ts', 'pixmap ${name}: bad key character'], ['pixmap.ts', 'is neither a colour, a role nor tint'], ['pixmap.ts', 'pixmap ${name}: row ${y} is'],
    ['pixmap.ts', 'pixmap ${name}: character'], ['pixmap.ts', 'pixmap ${name}: slice'], ['pixmap.ts', 'is not a palette code'], ['pixmap.ts', 'nine: map ${m.name} has no slice'], ['pixmap.ts', 'nine: ${m.name} cannot be'],
    ['canvas.ts', 'canvas: no 2D context'], ['canvas.ts', 'atlas: ${w} by ${h} is larger than a page'], ['surface.ts', 'surface: ${n} is not a whole unit'], ['root.ts', ': ${v} is not a whole unit']]
    .map(([f, n]) => ['src/ui/kit/' + f, n, 'an assertion on the kit\'s drawn letters, colours and pictures, thrown as they are read: it fails only in a broken build and reaches a developer\'s console']),
  ['src/ui/kit/pixmap.ts', '${m.id}|flat|${v.flat}', 'the key under which a picture painted in one colour is kept, never drawn'],
  ['src/ui/kit/canvas.ts', 'img${id}|${look}|', 'the key under which an icon is kept in the atlas, never drawn'],
  ['src/ui/kit/art/slot.ts', "'KKk'", 'a row of the three by three picture of a dark slot, in the interface\'s colour codes'],
  ['src/ui/kit/art/slot.ts', "'Kjh'", 'a row of the three by three picture of a dark slot, in the interface\'s colour codes'],
  ['src/data/skills.ts', "'no skill node '", 'an assertion thrown for a node id no table holds: it fails only in a broken build and reaches a developer\'s console'],
  [CH5, "'standing h|s <n>'", 'a developer command\'s usage line'],
  [CH5, 'return `standing h ${s.h} s ${s.s}`', 'the reply of the standing command, the two numbers: a developer readout'],
  ...["['glow_broth', 40, 'coins', 'dim:1+notch:h.1']", "['skyfruit', 40, 'coins', 'dim:2+notch:h.3']", "['ember_arrow', 4, 'coins', 'boss:2+notch:h.3']", "['greater_salve', 45, 'coins', 'boss:3+notch:h.3']", "['greater_tonic', 45, 'coins', 'boss:3+notch:h.3']"]
    .map((n) => ['src/data/npcs.ts', n, 'the flags a goods row needs, joined by + (docs/rpg/DESIGN.md 6.3): keys, never drawn']),
  // lane books: the tree field's pan arrows show only where nodes lie past an edge; the game's trees are four columns of
  // two (docs/ui/WIRING.md 3.10), 146 by 56, and stand whole in the field at 320 wide and at 260, so only the kit page's
  // seven-column mock ever draws them
  ...["'Press, or drag the field'", "'More above'", "'More below'", "'More to the left'", "'More to the right'"]
    .map((n) => ['src/ui/kit/parts/tree.ts', n, 'a pan arrow of the tree field, drawn only for a tree wider or taller than its field, which no tree of the game is']),
  [SOC, "?? 'Elsewhere'", 'the fallback of realmName for a place number DIMS lacks; DIMS has the three places 0 to 2 and a player is only ever in one of them, so the fallback is never reached'],
  [CH, "'temper: hold a weapon'", 'developer command usage reply for /temper'],
  [CH, '`temper ${h!.k} +${mb.level} (${mb.tierName})`', 'developer command readout for /temper'],
  ...["'Untempered (+0)'", '`${tier.label}: +${dmgPct}% Damage, +${resPct}% Resonance Gain, +${critPct}% Crit`', '`${base} | Capstone: ${cap.name}`', '`${base} | Awakened Capstone`']
    .map((n) => ['src/sim/mastery.ts', n, 'internal/developer mastery summary helper strings, not directly rendered on HUD']),
  ...["'Honed'", "label: '+1 Honed'", "'Tempered'", "'+2 Tempered'", "'Resonant'", "'+3 Resonant'", "'Ascended'", "'+4 Ascended'", "'Star-Forged'", "label: '+5 Star-Forged'", "'Sunder Edge'", "'Critical and heavy melee strikes shred 25% armor and unleash a 35% crescent cleave shockwave.'", "'Astral Echo'", "'Spells weave a delayed Astral Echo bolt for 35% spell damage and refund 20% mana on critical hits.'", "'Pierce Cascade'", "'Projectiles pierce +1 extra target and fracture on critical hits into 2 star-splinters for 30% damage.'", "'Twin Spirit'", "'Grants +1 bonus minion slot and echoes summon strikes with a Twin Spirit lash (+25% summon haste).'"]
    .map((n) => ['src/data/mastery.ts', n, 'internal tempering tier & capstone definitions in data table, not yet bound to a UI surface']),
  ...["'Veiled Eclipse'", "'Vajra-Jīmūt'", "'Glacies Frost-Crown'", "'Ignis Solar-Forge'", "'Kāla-Nāsa'"]
    .map((n) => ['src/data/trophies.ts', n, 'canonical domain boss proper names in trophy catalog']),
];
const neverShown = NEVER_SHOWN_TEXT.map(([file, needle, why]) => {
  const t = src(file), i = t.indexOf(needle);
  if (i < 0) fail(`${file}: the text "${needle}", listed as never shown, is no longer there`);
  return { file, line: i < 0 ? null : lineAt(t, i), text: needle, why };
});

// ====================================================================================================
// Every key of src/data must be needed by some entry
// ====================================================================================================
const universe = [
  ...blocks.map((b) => ['block:' + b.key, `${F_BLOCKS}:${b.line}`]),
  ...items.map((i) => ['item:' + i.key, `${F_ITEMS}:${i.line}`]),
  ...blocks.filter((b) => !hidden.has(b.key)).map((b) => ['item:' + b.key, `${F_BLOCKS}:${b.line} (as an item)`]),
  ...mobs.map((m) => ['mob:' + m.key, `${F_MOBS}:${m.line}`]),
  ...npcs.map((n) => ['npc:' + n.key, `${F_NPCS}:${n.line}`]),
  ...quests.map((q) => ['quest:' + q.key, `${F_QUESTS}:${q.line}`]),
  ...biomes.map((b) => ['biome:' + b.key, `${F_BIOMES}:${b.line}`]),
  ...dims.map((d) => ['dim:' + d.key, `${F_DIMS}:${d.line}`]),
  ...tiers.map((t) => ['tier:' + t.key, `${F_ITEMS}:${t.line}`]),
  ...modifiers.map((m) => ['mod:' + m.key, `${F_ITEMS}:${m.line}`]),
  ...rarities.map((r) => ['rarity:' + r.key, `${F_ITEMS}:${r.line}`]),
  ...attrs.map((a) => ['attr:' + a.key, `${F_STATS}:${a.line}`]),
  ...buffs.map((b) => ['buff:' + b.key, `${F_STATS}:${b.line}`]),
  ...stations.map((s) => ['station:' + s.key, F_RECIPES]),
  ...bosses.map((b) => ['boss:' + b.n, F_MOBS]),
  ...['raid', 'ashen', 'moon'].map((e) => ['event:' + e, EV]),
];
for (const [k, where] of universe) if (!covered.has(k) && !NEVER_SHOWN.has(k)) fail(`${where}: the key '${k}' has no surface. Add it to a surface in surfaces.mjs, or to NEVER_SHOWN with the reason.`);
// keys that plan.md names must exist in the source they point at
for (const k of [...SIGHT_BY_CREW]) if (!mobs.some((m) => m.key === k)) fail(`SIGHT_BY_CREW names '${k}', which is no creature in ${F_MOBS}`);
for (const k of MATERIAL_BORN) if (!tiers.some((t) => t.key === k)) fail(`MATERIAL_BORN names '${k}', which is no hardness in ${F_ITEMS}`);
for (const k of Object.keys(STAGE_FROM)) if (!npcs.some((n) => n.key === k)) fail(`STAGE_FROM names '${k}', who is no townsperson in ${F_NPCS}`);
for (const [k] of [...PLANNED_BLOCKS, ...PLANNED_ITEMS]) if (blockKeys.has(k) || itemKeys.has(k)) fail(`'${k}' is listed as planned and is already in src/data: move it out of the PLANNED lists`);

if (problems.length) {
  console.error(`surfaces.mjs: ${problems.length} problem${problems.length > 1 ? 's' : ''}. Nothing was written.`);
  for (const p of problems) console.error('  ' + p);
  process.exit(1);
}

// ====================================================================================================
// Output
// ====================================================================================================
const ASSIGN = ['items-a', 'items-b', 'creatures', 'people', 'system', 'sites', 'rpg-harm', 'rpg-skills', 'rpg-gear', 'rpg-standing', 'rpg-asks', 'rpg-elders', 'rpg-stores', 'rpg-map', 'rpg-turn', 'rpg-stones',
  'ui-core', 'ui-benches', 'ui-books', 'ui-crew', 'ui-menus'];
const counts = {};
for (const e of entries.values()) { const c = (counts[e.surface] ??= { entries: 0, lines: 0 }); c.entries++; c.lines += e.lines ? e.lines[0] : 1; }
const out = {
  about: 'Written by surfaces.mjs from the game\'s source. Do not edit by hand. Each entry is one string a writer supplies, or one list of strings where `lines` gives the fewest and the most. `file` and `line` are where the source reads the entry through src/core/text.ts, and `now` the literal it showed there before, with {braces} where the code puts a value in; `slots` lists those, and the new text carries each of them once. `empty` marks an entry that may be left as an empty string. `must` lists words the text has to contain. `planned` marks an entry for something plan.md adds and the game does not have yet. `needs` lists the internal keys the text is about.',
  letters: 'Āāīū',
  voices: ['label', 'sight', 'note', 'born', 'sand'],
  assignments: ASSIGN,
  surfaces: Object.fromEntries(Object.entries(SURFACES).map(([id, s]) => [id, { about: s.about, voice: s.voice, limit: s.limit, ...(s.lines ? { lines: s.lines } : {}), assign: s.assign, entries: counts[id]?.entries ?? 0 }])),
  never_shown: neverShown,
  entries: Object.fromEntries([...entries].sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0)).map(([id, e]) => [id, e])),
};
for (const [id, s] of Object.entries(out.surfaces)) if (!s.entries) { console.error(`surfaces.mjs: the surface '${id}' has no entry`); process.exit(1); }
const json = JSON.stringify(out, null, 1) + '\n';
if (process.argv.includes('--check')) {
  const old = fs.existsSync(OUT) ? fs.readFileSync(OUT, 'utf8') : '';
  if (old !== json) { console.error('surfaces.mjs --check: text/_surfaces.json is not what the source gives now. Run surfaces.mjs and give the writers the difference.'); process.exit(1); }
  console.log('surfaces.mjs --check: text/_surfaces.json agrees with the source.');
} else if (rootArg > 0) {
  console.error('surfaces.mjs: --root is for --check only; nothing is written from another copy.'); process.exit(1);
} else {
  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  fs.writeFileSync(OUT, json);
}
const pad = (s, n) => String(s).padEnd(n);
console.log(pad('surface', 16) + pad('assignment', 11) + pad('voice', 7) + pad('limit', 7) + pad('entries', 9) + 'lines at least');
let te = 0, tl = 0; const by = Object.fromEntries(ASSIGN.map((a) => [a, [0, 0]]));
for (const [id, s] of Object.entries(SURFACES)) {
  const c = counts[id]; te += c.entries; tl += c.lines; by[s.assign][0] += c.entries; by[s.assign][1] += c.lines;
  console.log(pad(id, 16) + pad(s.assign, 11) + pad(s.voice, 7) + pad(s.limit, 7) + pad(c.entries, 9) + c.lines);
}
console.log('');
for (const a of ASSIGN) console.log(pad(a, 16) + pad('', 25) + pad(by[a][0], 9) + by[a][1]);
console.log(pad('all', 16) + pad('', 25) + pad(te, 9) + tl);
console.log(`\nkeys read from src/data: ${blocks.length} blocks, ${items.length} items, ${mobs.length} creatures (${bosses.length} of them the eight, ${npcs.length} townsfolk bodies), ${npcs.length} townsfolk, ${quests.length} tasks, ${biomes.length} countries, ${dims.length} places, ${tiers.length} hardnesses, ${modifiers.length} modifiers, ${rarities.length} grades, ${buffs.length} states, ${attrs.length} attributes, ${stations.length} stations. Loot tables (${lootTables.join(', ')}) show no text of their own.`);
