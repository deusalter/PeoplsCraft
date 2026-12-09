// Photographs the kit's screens through headless Chrome, the only way the interface is photographed.
//
//   node scripts/uishot.mjs --out <dir> [--screen <name>]
//
// `--screen parts` takes every sheet whose name is parts or starts with parts-.
//
// For each screen it writes <name>@2.png (960 by 540 at scale 2), <name>@4.png (1920 by 1080 at scale 4) and
// <name>.zoom-<k>.png: the scale-1 drawing (480 by 270) enlarged eight times, in tiles no larger than 1600 by 1200.
// One line per screen says what was written and what the pixel-grid check found in the two shots.
//
// `--play` photographs the real game instead (docs/ui/WIRING.md 5): node scripts/uishot.mjs --play --out <dir>
// [--shot <name>] [--size 1280x720,1920x1080,640x480]. The shots are declared in scripts/uiplay/*.mjs; each is set up
// through window.T in a fresh `?quick` world stepped only by the script (`&det`, so nothing moves between the frame and
// the picture), opened by real keys and presses, and checked as the kit page is: every unit the kit drew must be the
// palette colour the page's own grid holds (`T.ui.frame()`); the world and the game's icons are exempt.
//
// To see a state that needs the pointer or keys:  --press u,v  presses the unit u, v first; --type <text> types;
// --hover u,v  leaves the pointer over a unit. Such shots carry the drawn pointer, which the grid check does not
// model, so they are written but not checked.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { ROOT, capture, check, open, parseArgs, screens, start } from './uilib.mjs';
import { crop, decode, encode, enlarge } from './uipng.mjs';

const args = parseArgs(process.argv.slice(2));
if (!args.out) { console.error('uishot: --out <dir> is required'); process.exit(2); }
const out = resolve(args.out);
mkdirSync(out, { recursive: true });

/** Moves the pointer and types as the arguments ask; true when anything was done. */
async function act(page) {
  if (!args.press && !args.hover && !args.type) return false;
  const L = await page.evaluate(() => window.__uikit.frame());
  const to = (uv) => { const [u, v] = uv.split(',').map(Number); return [L.ox + u * L.s + Math.floor(L.s / 2), L.oy + v * L.s + Math.floor(L.s / 2)]; };
  if (args.press) { const [x, y] = to(args.press); await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.up(); }
  if (args.type) await page.keyboard.type(args.type, { delay: 10 });
  if (args.hover) { const [x, y] = to(args.hover); await page.mouse.move(x - 1, y - 1); await page.mouse.move(x, y); }
  await page.waitForTimeout(600);
  return true;
}

const ZOOM = 8, TILE_W = 1600, TILE_H = 1200;
if (args.play) { process.exit(await play()); }
const env = await start();
let code = 0;
try {
  const all = await screens(env);
  const list = args.screen ? all.filter((n) => n === args.screen || n.startsWith(`${args.screen}-`)) : all;
  if (!list.length) throw new Error(`uishot: no screen ${args.screen}`);
  for (const name of list) {
    const parts = [], notes = [];
    for (const [scale, width, height] of [[2, 960, 540], [4, 1920, 1080]]) {
      const { page, errors } = await open(env, { screen: name, scale, width, height });
      const acted = await act(page);
      const { png, img, model } = await capture(page);
      writeFileSync(join(out, `${name}@${scale}.png`), png);
      const r = acted ? { ok: true, faults: [] } : check(img, model);
      parts.push(`@${scale} ${model.w}x${model.h} ${acted ? 'acted' : r.ok ? 'clean' : `${r.mixed} mixed, ${r.foreign} foreign, ${r.wrong} wrong`}`);
      if (!r.ok) { code = 1; notes.push(...r.faults.slice(0, 3)); }
      if (errors.length) { code = 1; notes.push(...errors.slice(0, 3)); }
      await page.close();
    }
    const { page } = await open(env, { screen: name, scale: 1, width: 480, height: 270 });
    await act(page);
    const { img } = await capture(page);
    await page.close();
    const big = enlarge(img, ZOOM);
    const cols = Math.ceil(big.width / TILE_W), rows = Math.ceil(big.height / TILE_H);
    const tw = Math.ceil(big.width / cols), th = Math.ceil(big.height / rows);
    let k = 0;
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
      const x = i * tw, y = j * th, w = Math.min(tw, big.width - x), h = Math.min(th, big.height - y);
      const t = crop(big, x, y, w, h);
      writeFileSync(join(out, `${name}.zoom-${++k}.png`), encode(t.width, t.height, t.data));
    }
    parts.push(`zoom x${ZOOM} in ${k} tiles of ${tw}x${th}`);
    console.log(`${name.padEnd(8)} ${parts.join('  ')}${notes.length ? '\n  ' + notes.join('\n  ') : ''}`);
  }
} catch (e) { console.error(e); code = 1; }
await env.close();
process.exit(code);

/** The play pictures: every shot of scripts/uiplay/*.mjs at each size, each in a world of its own. */
async function play() {
  const { readdirSync } = await import('node:fs');
  const { pathToFileURL } = await import('node:url');
  const { uiDriver } = await import('./golden/ui.mjs');
  const dir = resolve(ROOT, 'scripts/uiplay');
  const shots = [];
  for (const f of readdirSync(dir).filter((f) => f.endsWith('.mjs')).sort()) shots.push(...(await import(pathToFileURL(join(dir, f)).href)).SHOTS);
  const list = args.shot ? shots.filter((s) => String(args.shot).split(",").includes(s.name)) : shots;
  if (!list.length) { console.error(`uishot --play: no shot ${args.shot ?? ''}`); return 1; }
  const sizes = (args.size ?? '1280x720,1920x1080,640x480').split(',').map((s) => s.split('x').map(Number));
  const env = await start();
  let code = 0;
  try {
    for (const shot of list) {
      const page = await env.ctx.newPage();
      const errors = [];
      page.on('pageerror', (e) => errors.push(String(e)));
      await page.setViewportSize({ width: sizes[0][0], height: sizes[0][1] });
      // a shot with a `query` of its own opens that page (the title's, with no world): it is read through `T.ui` alone
      const titled = shot.query !== undefined;
      await page.goto(`${env.origin}/?${titled ? shot.query : 'quick=s6play&fresh&det'}`, { waitUntil: 'load' });
      if (titled) await page.waitForFunction(() => window.T?.ui?.open().title, null, { timeout: 60000 });
      else {
        await page.waitForFunction(() => window.T?.game, null, { timeout: 60000 });
        await page.evaluate(async () => { if (!(await T.loaded())) throw new Error('the world did not load'); T.grab(true); });
      }
      // with no world, or before it, time is the page's own; in a world the script steps it
      const runMs = (ms) => page.evaluate((m) => (window.T?.run ? T.run(m) : new Promise((ok) => setTimeout(ok, m))), ms);
      const ui = uiDriver(page, runMs);
      await shot.setup(page, ui);
      await shot.open(page, ui);
      const parts = [], notes = [];
      for (const [w, h] of sizes) {
        await page.setViewportSize({ width: w, height: h });
        await runMs(200);
        // the drawn pointer is on a canvas of its own the grid does not model: taken off for the picture
        await page.evaluate(() => document.getElementById('gui')?.dispatchEvent(new PointerEvent('pointerleave')));
        await page.waitForTimeout(150);
        const model = await page.evaluate(() => window.T.ui.frame());
        const png = await page.screenshot({ type: 'png' });
        writeFileSync(join(out, `${shot.name}@${w}x${h}.png`), png);
        const r = check(decode(png), model, { live: true });
        parts.push(`${w}x${h} ${model.w}x${model.h} ${r.ok ? 'clean' : `${r.mixed} mixed, ${r.foreign} foreign, ${r.wrong} wrong`}`);
        if (!r.ok) { code = 1; notes.push(...r.faults.slice(0, 3)); }
      }
      if (errors.length) { code = 1; notes.push(...errors.slice(0, 3)); }
      console.log(`${shot.name.padEnd(12)} ${parts.join('  ')}${notes.length ? '\n  ' + notes.join('\n  ') : ''}`);
      await page.close();
    }
  } catch (e) { console.error(e); code = 1; }
  await env.close();
  return code;
}
