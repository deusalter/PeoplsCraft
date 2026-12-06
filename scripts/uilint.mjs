// The interface's lint (docs/ui/WIRING.md 4.3), run by `npm run check`. It reads every file under src/ and index.html,
// strips comments, and fails, printing file:line and the rule, on a system font, a gradient, a blur or a glow, a box
// shadow, a rounded corner, letter spacing, a colour outside the palette's 49 (in interface code), or a web element made
// for a play screen. A file whose first line is `// uilint: pending <lane>` (or the CSS comment of it) is still being
// replaced by that lane: it is skipped and listed.
//   node scripts/uilint.mjs             the check
//   node scripts/uilint.mjs --final     also fails while any file is pending (the integrator's check)
//   node scripts/uilint.mjs --selftest  plants each fault in a copy of a clean file and expects each to be caught
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const rel = (p) => path.relative(ROOT, p).split(path.sep).join('/');

/** The palette's colours, read from the kit's own table. */
function palette() {
  const t = fs.readFileSync(path.join(ROOT, 'src/ui/kit/palette.ts'), 'utf8');
  return new Set([...t.matchAll(/\['[\w.]+', '(#[0-9a-f]{6})'/gi)].map((m) => m[1].toLowerCase()));
}

/** Files never read: the game's own pictures, the texture gallery, the kit page's stand-in for the world. */
const SKIP = [/^src\/render\//, /^src\/world\//, /^src\/gallery\.ts$/, /^src\/ui\/kit\/demo\.ts$/];
/** Interface code, where every colour must be the palette's. */
const UI = (f) => /^src\/ui\//.test(f) && f !== 'src/ui/kit/palette.ts' && f !== 'src/ui/play/tones.ts' || f === 'src/main.ts' || f === 'src/game.ts' || f === 'index.html' || f.endsWith('.css');
/** Where a web element made for a play screen is looked for, and the kit files that make the root's own. */
const ELEMENTS = (f) => /^src\/ui\//.test(f) || f === 'src/game.ts' || f === 'src/main.ts' || /^src\/client\//.test(f);
const ELEMENT_OK = new Set(['src/ui/kit/root.ts', 'src/ui/kit/canvas.ts', 'src/ui/kit/textentry.ts', 'src/ui/kit/demo.ts']);

const RULES = [
  { name: 'a font family', where: () => true, re: /font-family|fontFamily|(^|[;{\s])font\s*:|\.font\s*=|fillText|strokeText|@font-face|FontFace/ },
  { name: 'a gradient', where: () => true, re: /(repeating-)?(linear|radial|conic)-gradient|create(Linear|Radial|Conic)Gradient/ },
  { name: 'a blur or a glow', where: () => true, re: /(?<![.\w])blur\(|filter\s*:\s*(?!none)|backdrop-filter|drop-shadow|text-shadow|shadowBlur|shadowColor/ },
  { name: 'a box shadow', where: () => true, re: /box-shadow|boxShadow/ },
  { name: 'a rounded corner', where: () => true, re: /border-radius|borderRadius|roundRect/ },
  { name: 'letter spacing', where: () => true, re: /letter-spacing|letterSpacing|text-transform/ },
  { name: 'a web element made for a play screen', where: (f) => ELEMENTS(f) && !ELEMENT_OK.has(f), re: /createElement\(\s*(?!['"](canvas|input)['"])|innerHTML|outerHTML|insertAdjacentHTML|\bel\(/ },
];

/** The text with comments blanked out, kept line for line. */
function strip(t, css) {
  let out = '', i = 0, q = '';
  while (i < t.length) {
    const c = t[i], n = t[i + 1];
    if (q) { out += c; if (c === '\\') { out += n ?? ''; i += 2; continue; } if (c === q) q = ''; i++; continue; }
    if (!css && (c === '"' || c === "'" || c === '`')) { q = c; out += c; i++; continue; }
    if (c === '/' && n === '*') { const e = t.indexOf('*/', i + 2); const s = t.slice(i, e < 0 ? t.length : e + 2); out += s.replace(/[^\n]/g, ' '); i += s.length; continue; }
    if (!css && c === '/' && n === '/' && t[i - 1] !== ':') { const e = t.indexOf('\n', i); const s = t.slice(i, e < 0 ? t.length : e); out += ' '.repeat(s.length); i += s.length; continue; }
    out += c; i++;
  }
  return out;
}

// a colour the kit builds from the palette's own at run time (a wash's quarters) is `rgba(${...`: not a colour written
const COLOUR = /#([0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3})\b|(?<![A-Za-z])rgba?\((?!\$\{)|(?<![A-Za-z])hsla?\(/g;

/** The faults in one file's text. */
export function lintText(f, text, pal) {
  const css = f.endsWith('.css'), html = f.endsWith('.html');
  const lines = strip(text, css || html).split('\n'), out = [];
  lines.forEach((l, k) => {
    for (const r of RULES) if (r.where(f) && r.re.test(l)) out.push(`${f}:${k + 1}\t${r.name}`);
    if (!UI(f)) return;
    for (const m of l.matchAll(COLOUR)) {
      if (!m[1]) { out.push(`${f}:${k + 1}\ta colour outside the palette (${m[0]})`); continue; }
      const h = m[1].length === 3 ? '#' + [...m[1]].map((c) => c + c).join('') : '#' + m[1].slice(0, 6);
      // a hex colour, or a figure that only looks like one (an issue number in a comment is stripped already)
      if (!pal.has(h.toLowerCase()) || m[1].length === 8) out.push(`${f}:${k + 1}\ta colour outside the palette (${m[0]})`);
    }
  });
  return out;
}

function files() {
  const out = [];
  const walk = (d) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) walk(p); else if (/\.(ts|css)$/.test(e.name) && !/\.d\.ts$/.test(e.name)) out.push(rel(p)); } };
  walk(path.join(ROOT, 'src'));
  out.push('index.html');
  return out.filter((f) => !SKIP.some((r) => r.test(f)));
}

const pending = (text) => /^\s*(\/\/|\/\*)\s*uilint: pending (\w+)/.exec(text)?.[2] ?? null;

function run() {
  const pal = palette(), faults = [], waits = [];
  for (const f of files()) {
    const t = fs.readFileSync(path.join(ROOT, f), 'utf8');
    const p = pending(t);
    if (p) { waits.push(`${f}\t(${p})`); continue; }
    faults.push(...lintText(f, t, pal));
  }
  if (waits.length) console.log(`uilint: ${waits.length} file${waits.length > 1 ? 's' : ''} still pending, not read:\n  ` + waits.join('\n  '));
  if (faults.length) { console.error(`uilint: ${faults.length} fault${faults.length > 1 ? 's' : ''}:\n  ` + faults.join('\n  ')); process.exit(1); }
  if (process.argv.includes('--final') && waits.length) { console.error('uilint --final: files are still pending'); process.exit(1); }
  console.log('uilint: no fault in the files read');
}

function selftest() {
  const pal = palette();
  const clean = "const a = 1;\nexport const b = 'x';\n";
  const plants = [
    ['src/ui/play/x.ts', "ctx.font = '10px serif';"], ['src/ui/play/x.ts', "s.fillText('a', 0, 0);"], ['src/ui/web/x.css', 'a { font-family: serif; }'],
    ['src/ui/play/x.ts', "const g = 'linear-gradient(red, blue)';"], ['src/ui/play/x.ts', 'ctx.createRadialGradient(0, 0, 1, 0, 0, 2);'],
    ['src/ui/web/x.css', 'a { filter: blur(2px); }'], ['src/ui/web/x.css', 'a { text-shadow: 1px 1px 0 #000; }'], ['src/ui/play/x.ts', 'ctx.shadowBlur = 4;'],
    ['src/ui/web/x.css', 'a { box-shadow: none; }'], ['src/ui/web/x.css', 'a { border-radius: 2px; }'], ['src/ui/play/x.ts', 'ctx.roundRect(0, 0, 1, 1, 1);'],
    ['src/ui/web/x.css', 'a { letter-spacing: 1px; }'], ['src/ui/web/x.css', 'a { text-transform: uppercase; }'],
    ['src/ui/play/x.ts', "const c = '#123456';"], ['src/ui/web/x.css', 'a { filter: blur(2px); color: rgb(1, 2, 3); }'], ['src/ui/play/x.ts', "const c = 'rgba(0, 0, 0, 0.5)';"], ['src/game.ts', "const c = '#fff';"],
    ['src/ui/play/x.ts', "document.createElement('div');"], ['src/client/x.ts', 'host.innerHTML = s;'], ['src/game.ts', "el('div', '#x', ui);"],
  ];
  let missed = 0;
  if (lintText('src/ui/play/x.ts', clean, pal).length) { console.error('selftest: the clean file was faulted'); process.exit(1); }
  if (lintText('src/ui/play/x.ts', "const c = '#f7f2e3'; // a comment: font-family\n", pal).length) { console.error('selftest: a palette colour or a comment was faulted'); process.exit(1); }
  for (const [f, line] of plants) if (!lintText(f, clean + line + '\n', pal).length) { console.error(`selftest: not caught in ${f}: ${line}`); missed++; }
  if (missed) process.exit(1);
  console.log(`uilint selftest: the clean file passes and all ${plants.length} planted faults are caught`);
}

if (process.argv.includes('--selftest')) selftest(); else run();
