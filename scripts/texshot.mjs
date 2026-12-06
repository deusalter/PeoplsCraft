// The pictures step 7 is judged by, taken the same way every time so that a "before" and an "after" can be laid side by
// side: every gallery page there is, and twelve views in play at a fixed seed and fixed places that cover every country
// of the living ground, the hollow and the islands, by day, at dusk and in a cave by torchlight.
//
//   node scripts/texshot.mjs <folder>                 everything into <folder>
//   node scripts/texshot.mjs <folder> --only gallery  only the gallery pages (or --only views)
//   node scripts/texshot.mjs <folder> --field stone,dirt
//                                                    only the Round 4 field of each block named (docs/art/TEXTURES.md,
//                                                    Round 4): a floor 64 by 80 of the block from 34 blocks up (the 40 by
//                                                    40 under the view) and from low over it, the same floor at 2, 8
//                                                    and 30 strides from eye height, and a cliff of it 64 wide and 40
//                                                    high from the front and from its foot; seven pictures a block,
//                                                    at noon with the clouds off
//
// Headless only (scripts/headless.mjs). A gallery page with no canvas is skipped with a line.
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { createServer } from 'vite';

const argv = process.argv.slice(2);
const folder = argv.find((a) => !a.startsWith('--'));
if (!folder) { console.error('usage: node scripts/texshot.mjs <folder> [--only gallery|views]'); process.exit(2); }
const only = argv.includes('--only') ? argv[argv.indexOf('--only') + 1] : '';
const fieldOf = argv.includes('--field') ? argv[argv.indexOf('--field') + 1].split(',').filter(Boolean) : [];
const out = resolve(folder);
mkdirSync(out, { recursive: true });
process.argv = [process.argv[0], process.argv[1], '--out', out];
const { launch } = await import('./headless.mjs');

const SEED = 20261204;
const SHEET = 3000;
// Each view stands in the first country looking into the second where they meet within 48 blocks (else alone).
const PAIRS = [['plains', 'forest'], ['palewood', 'bloomvale'], ['ocean', 'beach'], ['desert', 'savanna'], ['jungle', 'swamp'], ['taiga', 'tundra'], ['crags', 'peaks']];

const server = await createServer({ server: { port: 0, strictPort: false, host: '127.0.0.1' }, logLevel: 'error' });
await server.listen();
const base = `http://127.0.0.1:${server.httpServer.address().port}`;
const log = [];
const say = (s) => { console.log(s); log.push(s); };

async function gallery(query, name, wait = 2500) {
  const s = await launch({ query, base });
  try {
    await s.page.waitForTimeout(wait);
    const n = await s.page.evaluate(() => document.querySelectorAll('canvas').length);
    if (!n) { say(`${name}: page has no canvas, skipped`); return; }
    // A page tens of thousands of pixels tall cannot be taken in one shot: the browser draws only the canvases near
    // the view, and a capture past its texture limit comes out black. So the page is cut at the tops of its rows
    // into sheets of at most SHEET pixels, and each sheet is taken as the whole view, the body (the page's scroller,
    // since the game's sheet holds the root at the window's height) scrolled to its top.
    const { tops, end } = await s.page.evaluate(() => {
      const kids = [...document.querySelectorAll('body > div > *')];
      const tops = [...new Set(kids.map((k) => Math.floor(k.getBoundingClientRect().top + document.body.scrollTop)))].sort((a, b) => a - b);
      return { tops, end: document.body.scrollHeight };
    });
    const sheets = [], cuts = [...tops.filter((t) => t > 0 && t < end), end];
    let from = 0;
    while (from < end) {
      const fit = cuts.filter((t) => t > from && t - from <= SHEET);
      const to = fit.length ? fit[fit.length - 1] : cuts.find((t) => t > from);
      sheets.push([from, to]); from = to;
    }
    const vp = s.page.viewportSize();
    for (let i = 0; i < sheets.length; i++) {
      const [a, b] = sheets[i];
      await s.page.setViewportSize({ width: vp.width, height: b - a });
      await s.page.evaluate((y) => new Promise((r) => { document.body.scrollTop = y; requestAnimationFrame(() => requestAnimationFrame(r)); }), a);
      await s.page.waitForTimeout(150);
      await s.shot(sheets.length > 1 ? `${name}-${String(i + 1).padStart(2, '0')}` : name);
    }
    await s.page.setViewportSize(vp);
    say(`${name}: ${n} canvases on ${sheets.length} sheet(s) of at most ${SHEET} px`);
  } finally { await s.close(); }
}

async function views() {
  const s = await launch({ query: `quick=${SEED}&fresh`, base });
  const { page } = s;
  try {
    await page.waitForFunction(() => window.T, null, { timeout: 90000 });
    await page.evaluate(async () => {
      if (!(await T.loaded())) throw new Error('no world');
      T.grab(true); T.game.hud?.setVisible?.(false);
      if (!String(await T.cmd('god')).includes('true')) await T.cmd('god');
      if (!String(await T.cmd('fly')).includes('true')) await T.cmd('fly');
      await T.cmd('caps 0 0'); await T.cmd('clearmobs');
    });
    const found = await page.evaluate(async (pairs) => {
      const { Climate, newCol } = await import('/src/world/gen/climate.ts');
      const { BIOMES } = await import('/src/data/biomes.ts');
      const c = new Climate(+(await T.cmd('seed'))), o = newCol(), key = (x, z) => { c.sample(x, z, o); return BIOMES[o.biome]?.key; };
      const res = {};
      for (const [a, b] of pairs) {
        let best = null;
        for (let r = 64; r < 9000 && !best; r += 40) for (let k = 0; k < 96 && !best; k++) {
          const x = Math.round(Math.cos(k / 96 * 6.2832) * r), z = Math.round(Math.sin(k / 96 * 6.2832) * r);
          if (key(x, z) !== a || key(x + 16, z) !== a || key(x - 16, z) !== a || key(x, z + 16) !== a || key(x, z - 16) !== a) continue;
          for (let d = 0; d < 8 && !best; d++) {
            const dx = Math.cos(d / 8 * 6.2832), dz = Math.sin(d / 8 * 6.2832);
            if (key(Math.round(x + dx * 40), Math.round(z + dz * 40)) === b && key(Math.round(x + dx * 70), Math.round(z + dz * 70)) === b) best = [x, z, Math.atan2(-dx, -dz)];
          }
        }
        res[a + '-' + b] = best;
      }
      return res;
    }, PAIRS);
    say('places: ' + JSON.stringify(found));
    const stand = async (x, z, yaw, pitch, up = 4) => page.evaluate(async ([x, z, yaw, pitch, up]) => {
      const g = T.game;
      await T.cmd(`tp ${x + 0.5} 200 ${z + 0.5}`);
      await T.until(() => g.ready && g.world.counts().waiting === 0, 60000).catch(() => {});
      const y = g.world.topY(x, z);
      await T.cmd(`tp ${x + 0.5} ${y + up} ${z + 0.5}`);
      g.player.yaw = yaw; g.player.pitch = pitch;
      await T.until(() => g.world.counts().waiting === 0, 60000).catch(() => {});
      await T.run(2000);
      return y;
    }, [x, z, yaw, pitch, up]);
    let i = 0;
    const name = (s) => `view-${String(++i).padStart(2, '0')}-${s}`;
    await page.evaluate(() => T.cmd('time day'));
    for (const [a, b] of PAIRS) {
      const p = found[a + '-' + b];
      if (!p) { say(`${a}-${b}: no meeting place found`); i++; continue; }
      await stand(p[0], p[1], p[2], -0.28);
      await s.shot(name(`${a}-${b}-day`));
    }
    // Dusk over the first pair, looking the other way so the sun is behind the ground.
    const p0 = found[PAIRS[0].join('-')];
    if (p0) {
      await page.evaluate(() => T.cmd('time dusk'));
      await stand(p0[0], p0[1], p0[2] + Math.PI * 0.75, -0.22);
      await s.shot(name(`${PAIRS[0].join('-')}-dusk`));
    } else i++;
    // A room cut into the rock under the first place, lit by four torches only.
    if (p0) {
      const y = await page.evaluate(async ([x, z]) => {
        const g = T.game, top = g.world.topY(x, z), y = Math.max(12, top - 34);
        await T.cmd('time night');
        await T.cmd(`fill ${x - 7} ${y} ${z - 7} ${x + 7} ${y + 5} ${z + 7} air`);
        for (const [dx, dz] of [[-6, -6], [6, -6], [-6, 6], [6, 6]]) await T.cmd(`fill ${x + dx} ${y} ${z + dz} ${x + dx} ${y} ${z + dz} torch`);
        await T.cmd(`tp ${x + 0.5} ${y + 1.6} ${z + 6.5}`);
        g.player.yaw = 0; g.player.pitch = -0.25;
        await T.until(() => g.world.counts().waiting === 0, 60000).catch(() => {});
        await T.run(2500);
        return y;
      }, p0);
      say(`cave at y ${y}`);
      await s.shot(name('cave-torch'));
    } else i++;
    // The hollow and the islands, at their arrival point and at a place further off.
    for (const [dim, label] of [[1, 'hollow'], [2, 'islands']]) {
      await page.evaluate(async (dim) => {
        await T.cmd('time day'); await T.cmd('dim ' + dim); await T.run(4000); await T.loaded();
        const g = T.game;
        await T.until(() => g.ready && g.world.counts().waiting === 0, 60000).catch(() => {});
        if (!String(await T.cmd('fly')).includes('true')) await T.cmd('fly');
        // step off the arrival gate, which would fill the picture, onto open ground of the realm
        const p = g.player, x = Math.round(p.x) + 24, z = Math.round(p.z) + 24;
        await T.cmd(`tp ${x} ${Math.round(p.y) + 2} ${z}`);
        await T.until(() => g.world.counts().waiting === 0, 60000).catch(() => {});
        const y = T.floor(x, Math.round(p.y) + 2, z);
        await T.cmd(`tp ${x + 0.5} ${y + 2.6} ${z + 0.5}`);
        p.yaw = 2.4; p.pitch = -0.2; await T.run(2500);
      }, dim);
      await s.shot(name(label));
      if (dim === 2) {
        // The islands are many and unlike: a second one, further out.
        await page.evaluate(async () => {
          const g = T.game, p = g.player, x = Math.round(p.x) + 160, z = Math.round(p.z) + 96;
          await T.cmd(`tp ${x} ${Math.round(p.y) + 10} ${z}`);
          await T.until(() => g.world.counts().waiting === 0, 60000).catch(() => {});
          p.yaw = 2.2; p.pitch = -0.35; await T.run(2500);
        });
        await s.shot(name('islands-far'));
      }
    }
    if (s.errors.length) say('page errors: ' + s.errors.slice(0, 5).join(' | '));
  } finally { await s.close(); }
}

/** Round 4's field of each block: tone across blocks is judged on it (docs/art/TEXTURES.md, Round 4). */
async function fields(blocks) {
  const s = await launch({ query: `quick=${SEED}&fresh`, base });
  const { page } = s;
  try {
    // no clouds: their shadows lie on the field in patches of their own and would be judged as the tile's
    await page.evaluate(() => localStorage.setItem('cairnlight.settings', JSON.stringify({ gfx: { clouds: false } })));
    await page.goto(s.url, { waitUntil: 'load' });
    await page.waitForFunction(() => window.T, null, { timeout: 90000 });
    await page.evaluate(async () => {
      if (!(await T.loaded())) throw new Error('no world');
      T.grab(true); T.game.hud?.setVisible?.(false);
      if (!String(await T.cmd('god')).includes('true')) await T.cmd('god');
      if (!String(await T.cmd('fly')).includes('true')) await T.cmd('fly');
      await T.cmd('caps 0 0'); await T.cmd('clearmobs'); await T.cmd('time 0.16');
    });
    // in the open air above the ground and below where the cloud layer would be (y 196)
    const X = 4000, Z = 4000, Y = 150;
    const at = (x, y, z, yaw, pitch, ms = 1500) => page.evaluate(async ([x, y, z, yaw, pitch, ms]) => {
      const g = T.game; await T.cmd(`tp ${x} ${y} ${z}`); g.player.yaw = yaw; g.player.pitch = pitch;
      await T.until(() => g.world.counts().waiting === 0, 60000).catch(() => {}); await T.run(ms);
    }, [x, y, z, yaw, pitch, ms]);
    const cmd = (c) => page.evaluate((c) => T.cmd(c), c);
    // stand where the field goes first, so its chunks are loaded when it is filled
    await at(X, Y + 2, Z, 0, 0, 3000);
    for (const b of blocks) {
      say(`field ${b}: ${await cmd(`fill ${X - 32} ${Y} ${Z - 70} ${X + 32} ${Y} ${Z + 10} ${b}`)}`);
      await at(X + 0.5, Y + 34, Z - 19.5, 0, -1.5); await s.shot(`field-${b}-top40`);
      await at(X + 0.5, Y + 6, Z + 6.5, 0, -0.18); await s.shot(`field-${b}-low`);
      await at(X + 0.5, Y + 1.7, Z + 0.5, 0, -0.55); await s.shot(`field-${b}-d2`);
      await at(X + 0.5, Y + 1.7, Z + 0.5, 0, -0.2); await s.shot(`field-${b}-d8`);
      await at(X + 0.5, Y + 1.7, Z + 0.5, 0, -0.06); await s.shot(`field-${b}-d30`);
      await cmd(`fill ${X - 32} ${Y} ${Z - 70} ${X + 32} ${Y} ${Z + 10} air`);
      await cmd(`fill ${X - 32} ${Y} ${Z - 40} ${X + 32} ${Y + 40} ${Z - 40} ${b}`);
      await at(X + 0.5, Y + 20, Z - 4, 0, 0); await s.shot(`field-${b}-cliff`);
      await at(X + 0.5, Y + 2, Z - 30, 0, 0.5); await s.shot(`field-${b}-cliff-low`);
      await cmd(`fill ${X - 32} ${Y} ${Z - 40} ${X + 32} ${Y + 40} ${Z - 40} air`);
    }
    if (s.errors.length) say('page errors: ' + s.errors.slice(0, 5).join(' | '));
  } finally { await s.close(); }
}

try {
  if (fieldOf.length) await fields(fieldOf);
  else if (only !== 'views') {
    // every tile at 1 and 8 times with its lit 6 by 6 field; the same from the old painters; the item icons
    await gallery('gallery', 'gallery-tiles', 4000);
    await gallery('gallery&old', 'gallery-old', 4000);
    await gallery('gallery&icons', 'gallery-icons');
  }
  if (!fieldOf.length && only !== 'gallery') await views();
} finally {
  writeFileSync(resolve(out, 'texshot.log'), log.join('\n') + '\n');
  await server.close();
}
