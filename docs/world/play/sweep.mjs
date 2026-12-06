#!/usr/bin/env node
// sweep.mjs: the sweep of plan.md K.2. Lists every string literal and template of the shown-string sources that holds a
// word of letters, and fails on each one that may reach the screen and stands at no place text/_surfaces.json gives.
//
//   node docs/world/play/sweep.mjs              exit 1 and print each such literal as file:line and its text
//   node docs/world/play/sweep.mjs --list       also print every literal the sweep passed, with why it passed
//   node docs/world/play/sweep.mjs --root <dir> the same against another copy of the game
//
// A literal passes when it stands at the file and line of an entry, at a place an entry's `at` lists, or at a line of
// `never_shown`; when it is a name that docs/world/names.json gives; or when it is no text: a key, a class name, a key
// code, a style, a sound or event name, a path, an argument of a log, or a template whose letters are all markup. Anything
// else is a literal the build has to give an entry or a line of `never_shown` (surfaces.mjs).
//
// The sources are the files of src/ui, src/client, src/sim, src/data and src/net, and src/game.ts and src/main.ts, that
// the game's build reaches by import from its entries. A file no entry reaches (the kit's gallery behind uikit.html) is
// counted and not swept: nothing in it is drawn by the game.
//
// No dependencies. Node 18 or later.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const rootArg = process.argv.indexOf('--root');
const ROOT = rootArg > 0 ? path.resolve(process.argv[rootArg + 1]) : path.resolve(HERE, '../../..');
const LIST = process.argv.includes('--list');
const DIRS = ['src/ui', 'src/client', 'src/sim', 'src/data', 'src/net'], FILES = ['src/game.ts', 'src/main.ts'];
const ENTRIES = ['src/main.ts', 'src/sim-worker.ts', 'server/main.ts'];

const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');
const isFile = (rel) => { try { return fs.statSync(path.join(ROOT, rel)).isFile(); } catch { return false; } };

/**
 * Every string literal and template of a TypeScript file, in order: { line, text, ctx, prefix }. A template's text has
 * `${}` where it puts a value; literals inside its values are listed on their own. `ctx` is the innermost open bracket
 * round the literal: { open: '(' | '[' | '{' | '${', callee, arg }, `callee` being the name before a '(' and `arg` the
 * argument the literal is in. `prefix` is the code on the literal's line before it.
 */
function scan(text) {
  const out = [], stack = [];
  let i = 0, line = 1, last = '', ids = 0;   // `last`: the last significant character of code, to tell a regex from a division
  const n = text.length;
  const lineStart = (k) => text.lastIndexOf('\n', k - 1) + 1;
  const calleeBefore = (k) => { const m = /([\w$.]+?)(?:\?\.)?\s*(?:<[^<>()]*>)?\s*$/.exec(text.slice(Math.max(0, k - 80), k)); return m ? m[1] : ''; };
  // a template string from `i` (just after its opening backtick, or after the '}' that closes one of its values)
  const template = (from, startLine, acc) => {
    let s = acc;
    while (i < n) {
      const c = text[i];
      if (c === '\\') { s += text.slice(i, i + 2); i += 2; continue; }
      if (c === '`') { i++; out.push({ line: startLine, text: s, ctx: top(), prefix: text.slice(lineStart(from), from) }); last = 'x'; return; }
      if (c === '$' && text[i + 1] === '{') { i += 2; stack.push({ open: '${', from, startLine, acc: s + '${}', arg: 0, id: ++ids }); last = '('; return; }
      if (c === '\n') line++;
      s += c; i++;
    }
  };
  const top = () => { const t = stack[stack.length - 1]; return t ? { open: t.open, callee: t.callee ?? '', arg: t.arg, id: t.id } : null; };
  while (i < n) {
    const c = text[i];
    if (c === '\n') { line++; i++; continue; }
    if (c === ' ' || c === '\t' || c === '\r') { i++; continue; }
    if (c === '/' && text[i + 1] === '/') { while (i < n && text[i] !== '\n') i++; continue; }
    if (c === '/' && text[i + 1] === '*') { i += 2; while (i < n && !(text[i] === '*' && text[i + 1] === '/')) { if (text[i] === '\n') line++; i++; } i += 2; continue; }
    if (c === '/' && (last === '' || '(,=:[!&|?{};+-*%<>~^'.includes(last) || /\b(return|typeof|case|in|of)$/.test(text.slice(Math.max(0, i - 8), i).trimEnd()))) {
      i++; let cls = false;
      while (i < n && text[i] !== '\n') { const ch = text[i]; if (ch === '\\') { i += 2; continue; } if (ch === '[') cls = true; else if (ch === ']') cls = false; else if (ch === '/' && !cls) break; i++; }
      i++; while (/[a-z]/.test(text[i] ?? '')) i++; last = 'x'; continue;
    }
    if (c === "'" || c === '"') {
      const from = i, startLine = line; let s = ''; i++;
      while (i < n && text[i] !== c && text[i] !== '\n') { if (text[i] === '\\') { s += text.slice(i, i + 2); i += 2; } else s += text[i++]; }
      i++; out.push({ line: startLine, text: s, ctx: top(), prefix: text.slice(lineStart(from), from) }); last = 'x'; continue;
    }
    if (c === '`') { const from = i; i++; template(from, line, ''); continue; }
    if (c === '(' || c === '[' || c === '{') { stack.push({ open: c, callee: c === '(' ? calleeBefore(i) : '', arg: 0, id: ++ids }); i++; last = c; continue; }
    if (c === ')' || c === ']') { stack.pop(); i++; last = c; continue; }
    if (c === '}') {
      const t = stack.pop(); i++;
      if (t && t.open === '${') { template(t.from, t.startLine, t.acc); continue; }
      last = c; continue;
    }
    if (c === ',') { const t = stack[stack.length - 1]; if (t) t.arg++; i++; last = c; continue; }
    last = c; i++;
  }
  return out;
}

/** The files the build reaches from its entries, by static and dynamic import and by `new URL(..., import.meta.url)`. */
function reachable() {
  const seen = new Set(), todo = ENTRIES.filter(isFile);
  while (todo.length) {
    const f = todo.pop();
    if (seen.has(f)) continue;
    seen.add(f);
    for (const m of read(f).matchAll(/\bfrom\s*['"]([^'"]+)['"]|\bimport\s*\(\s*['"]([^'"]+)['"]\s*\)|\bimport\s+['"]([^'"]+)['"]|new URL\(\s*['"]([^'"]+)['"]/g)) {
      const s = (m[1] ?? m[2] ?? m[3] ?? m[4]).replace(/\?.*$/, '');
      if (!s.startsWith('.')) continue;
      const p = path.posix.normalize(path.posix.join(path.posix.dirname(f), s));
      const hit = [p, p + '.ts', p.replace(/\.js$/, '.ts'), p + '/index.ts'].find(isFile);
      if (hit) todo.push(hit);
    }
  }
  return seen;
}

// ---- what the sweep knows of the text ----
const S = JSON.parse(fs.readFileSync(path.join(HERE, 'text', '_surfaces.json'), 'utf8'));
const placed = new Set();
for (const e of Object.values(S.entries)) { if (e.file) placed.add(`${e.file}:${e.line}`); for (const a of e.at ?? []) placed.add(a); }
for (const x of S.never_shown) placed.add(`${x.file}:${x.line}`);
const N = JSON.parse(fs.readFileSync(path.join(ROOT, 'docs/world/names.json'), 'utf8'));
const names = new Set();
for (const x of N.names) { for (const k of ['name', 'old']) if (typeof x[k] === 'string') names.add(x[k]); }
{
  const g = N.generated;
  for (const t of g.tiers) names.add(t.word);
  for (const t of g.tools) names.add(t.word);
  for (const a of g.armour) for (const p of a.pieces) names.add(p.word);
  for (const w of g.weapons) names.add(w);
}
const isName = (t) => names.has(t) || names.has(t.replace(/^[IVX]+\. /, ''));

// ---- what is no text ----
const KEY_CODE = /^(Key[A-Z]|Digit\d?|Numpad\w*|Arrow(Up|Down|Left|Right)|Enter|Escape|Tab|Space|Slash|Backquote|Backspace|Delete|Shift(Left|Right)?|Control(Left|Right)?|Alt(Left|Right)?|Meta(Left|Right)?|F\d{1,2})$/;
const TOKEN = /^([a-z]+:\/\/|[#.@/_]?[a-z_][\w$]*([-_.:/#@][\w$]+)*[-/:._]?)$/;     // a key, a class, an id, an event, a sound, a path piece
const STYLE = /\b\d+(\.\d+)?(px|%|s|ms|deg|rad|em|vh|vw)\b|\b(rgba?|hsla?|translate[XYZ]?|translate3d|scale[XYZ]?|rotate|gradient|linear-gradient|radial-gradient|url|repeat|calc|var|cubic-bezier)\(|^[a-z-]+\s*:[^;]*;|;\s*[a-z-]+\s*:/;
const NOT_SHOWN_CALL = /(^|\.)(log|warn|error|info|debug|trace|assert|time|timeEnd|createElement|createElementNS|querySelector|querySelectorAll|getElementById|getElementsByClassName|closest|matches|addEventListener|removeEventListener|dispatchEvent|setProperty|getPropertyValue|removeProperty|setAttribute|getAttribute|removeAttribute|hasAttribute|getContext|getItem|setItem|removeItem|matchMedia|toggle|contains|add|remove|replace|has|get|set|delete|startsWith|endsWith|includes|indexOf|split|join|padStart|padEnd|toLocaleString|fetch|import|require|postMessage|play|sound|sfx|cue|emitSound|on|off|once|send|cmd|flag|hasFlag|setFlag|item|block|mob|byKey|blockId|key|Function|tag)$/;
const CLASS_ARG = new Set(['el']);
const KEY_PREFIX = /(\.(className|cssText|id|type|key|code|kind|name|t|k|tag|font|fillStyle|strokeStyle|textAlign|textBaseline|globalCompositeOperation|cursor|display|imageSmoothingQuality|src|href|rel|dataset\.\w+|style\.[\w-]+|ai|use|mode|state|dim|tagName|nodeName)|\b(case|typeof\s+\w+(\.\w+)*))\s*(?:[!=]?==?|\+=)?\s*$|\b(case)\s+$|\b(import|export)\b.*\bfrom\s*$|\bimport\s*$|\bdeclare\b/;

function whyNot(l) {
  const bare = l.text.replace(/\$\{\}/g, ' ').replace(/<[^>]*>/g, ' ').replace(/&\w+;/g, ' ').trim();
  if (!/[A-Za-z]{2,}/.test(bare)) return 'no word of letters outside its values and markup';
  // written straight into the page: only markup, a style or a colour passes there
  const sink = (l.ctx?.open === '(' && CLASS_ARG.has(l.ctx.callee) && l.ctx.arg >= 3) || /\.(textContent|innerText|innerHTML|title|placeholder|value)\s*\+?=\s*[^;]*$/.test(l.prefix);
  if (sink) return STYLE.test(l.text) ? 'a style' : /^#[0-9a-f]{3,8}$/i.test(bare) ? 'a colour' : null;
  if (KEY_CODE.test(bare)) return 'a key code';
  if (/^#[0-9a-f]{3,8}$/i.test(bare)) return 'a colour';
  if (/^\[[\w-]+(=[^\]]*)?\]$/.test(bare)) return 'a selector';
  if (/^[A-Z ]{1,3}$/.test(l.text)) return 'a row of a recipe\'s pattern';
  if (/^[.#]*[A-Za-z]*[.#][.#A-Za-z]*$/.test(l.text) || l.text.split('\n').filter((r) => /^[.#\s\d]+$/.test(r) && /[.#]{3}/.test(r)).length >= 3) return 'a row of a drawing';
  if (/^[A-Za-z0-9+/]{40,}$/.test(l.text)) return 'a table of characters';
  if (TOKEN.test(bare)) return 'a key, a class, an event, a sound or a path';
  if (STYLE.test(l.text)) return 'a style';
  if (/^\.\.?\//.test(l.text)) return 'a path';
  const c = l.ctx;
  if (c?.open === '(' && NOT_SHOWN_CALL.test(c.callee)) return `an argument of ${c.callee}()`;
  if (c?.open === '(' && CLASS_ARG.has(c.callee) && c.arg < 2) return 'the tag or class of el()';
  if (KEY_PREFIX.test(l.prefix)) return 'compared with or set as a key, a class or a style';
  if (/^[a-z]+( [a-z][\w-]*)+$/.test(bare) && /\b(cls|class|className)\b|el\([^)]*$/.test(l.prefix)) return 'a list of classes';
  return null;
}

// ---- the sweep ----
const reach = reachable();
const all = [];
const walk = (d) => { for (const e of fs.readdirSync(path.join(ROOT, d), { withFileTypes: true })) { const p = `${d}/${e.name}`; if (e.isDirectory()) walk(p); else if (/\.ts$/.test(e.name) && !/\.(test|spec)\.ts$/.test(e.name) && !/\.d\.ts$/.test(e.name)) all.push(p); } };
DIRS.forEach(walk);
all.push(...FILES);
const swept = all.filter((f) => reach.has(f)), apart = all.filter((f) => !reach.has(f));
const fails = [], passed = [];
let count = 0;
for (const f of swept) {
  const ls = scan(read(f)), rows = new Map();
  for (const l of ls) if (l.ctx?.open === '[') rows.set(l.ctx.id, [...(rows.get(l.ctx.id) ?? []), l]);
  // a picture drawn in code: an array of three or more strings of one length, with no space, one of them holding a '.',
  // or, in a picture with no empty cell, a row no word is written like: a capital after a small letter, or one letter
  // three times together (a face drawn in the interface's colour codes)
  const picture = new Set();
  for (const r of rows.values()) if (r.length >= 3 && r.every((x) => x.text.length === r[0].text.length && /^[\w.#]+$/.test(x.text)) && r.some((x) => x.text.includes('.') || /[a-z][A-Z]|(\w)\1\1/.test(x.text))) r.forEach((x) => picture.add(x));
  for (const l of ls) {
    // a mark of the interface's face, as `{lees}` or `{right}`, is a picture and no word
    if (!/[A-Za-z]{2,}/.test(l.text.replace(/\$\{\}/g, ' ').replace(/\{[a-z]+\}/g, ' '))) continue;
    count++;
    const at = `${f}:${l.line}`;
    let why = placed.has(at) ? 'at the place of an entry or of a line of never_shown' : isName(l.text) ? 'a name of names.json' : picture.has(l) ? 'a row of a drawing' : whyNot(l);
    if (why) passed.push(`${at}\t${why}\t${l.text}`);
    else fails.push(`${at}\t${l.text}`);
  }
}
if (LIST) for (const p of passed) console.log('pass  ' + p);
console.log(`sweep.mjs: ${count} literals with a word of letters in ${swept.length} files the build reaches; ${apart.length} files of the sources it does not reach were not swept.`);
if (fails.length) {
  console.error(`sweep.mjs: ${fails.length} literal${fails.length > 1 ? 's' : ''} may reach the screen with no entry and no line of never_shown:`);
  for (const x of fails) console.error('  ' + x);
  process.exit(1);
}
console.log('sweep.mjs: every literal that may reach the screen has its entry or its line of never_shown.');
