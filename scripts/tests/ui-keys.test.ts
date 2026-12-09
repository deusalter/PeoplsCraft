// The drawn interface as a player presses it, in headless Chrome on a Vite dev server: real presses and keys at the
// places the readout `T.ui` gives (src/ui/play/readout.ts), and what the page's own simulation holds afterwards.
// Each case is a fault a review reproduced; the case fails on the code before its fix.
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, test } from 'node:test';
import { type BrowserContext, type Page, chromium } from 'playwright-core';
import { type ViteDevServer, createServer } from 'vite';

const S = 1000;
let vite: ViteDevServer, origin = '';

before(async () => {
  vite = await createServer({ server: { port: 0, strictPort: false, host: '127.0.0.1' }, logLevel: 'error' });
  await vite.listen();
  origin = `http://127.0.0.1:${(vite.httpServer!.address() as { port: number }).port}`;
});
after(async () => { await vite?.close(); });

/** A fresh headless Chrome with the flags scripts/headless.mjs uses, at `?query`. */
async function page(query: string): Promise<{ page: Page; errors: string[]; close(): Promise<void> }> {
  const profile = mkdtempSync(join(tmpdir(), 'pc-uikeys-'));
  writeFileSync(join(profile, 'Local State'), JSON.stringify({ performance_tuning: { battery_saver_mode: { state: 0 } } }));
  const ctx: BrowserContext = await chromium.launchPersistentContext(profile, {
    channel: 'chrome', headless: true, viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1,
    args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader', '--mute-audio'],
  });
  const p = ctx.pages()[0] ?? await ctx.newPage(), errors: string[] = [];
  p.on('pageerror', (e) => errors.push(String(e)));
  await p.goto(`${origin}/${query ? '?' + query : ''}`, { waitUntil: 'load' });
  return { page: p, errors, close: async () => { await ctx.close(); rmSync(profile, { recursive: true, force: true }); } };
}

// The page's hooks, as far as these cases use them.
interface Rect { x: number; y: number; w: number; h: number }
interface Tw {
  ui: {
    open(): { window: string | null; menu: string | null; chat: boolean; title: boolean; play: boolean };
    rect(id: string): Rect | null;
    ids(prefix?: string): { id: string }[];
    text(id?: string): string[];
    slots(store?: string): { id: string; store: string; i: number; key: string | null; n: number }[];
    field(id: string): { value: string } | null;
    focus(): { id: string | null; shown: boolean };
  };
  loaded(): Promise<boolean>;
  until(f: () => boolean, ms?: number): Promise<boolean>;
  run(ms: number): Promise<void>;
  cmd(c: string): Promise<string>;
  ask<R>(f: (sim: never) => R): Promise<R>;
  game: { invc: { window: unknown; box: { s: unknown[] } } };
}
// `T` is the page's own global: read with `typeof` where it may not be there yet.
declare const T: Tw;

const rect = async (p: Page, id: string): Promise<Rect> => {
  await p.waitForFunction((i) => typeof T !== 'undefined' && !!T.ui?.rect(i), id, { timeout: 20 * S });
  return (await p.evaluate((i) => T.ui.rect(i), id))!;
};
/** One press at a node's centre with real input; `then` frames are run after it. */
async function press(p: Page, id: string, o: { shift?: boolean } = {}): Promise<void> {
  const r = await rect(p, id);
  await p.mouse.move(r.x + r.w / 2, r.y + r.h / 2);
  if (o.shift) await p.keyboard.down('Shift');
  await p.mouse.down(); await p.mouse.up();
  if (o.shift) await p.keyboard.up('Shift');
  await p.evaluate(() => T.run(200));
}
const key = async (p: Page, k: string): Promise<void> => { await p.keyboard.press(k); await p.evaluate(() => T.run(300)); };
/** A quick world in play, its banner gone. */
async function inWorld(seed: string) {
  const b = await page(`quick=${seed}&fresh`);
  await b.page.waitForFunction(() => typeof T !== 'undefined' && !!T.ui, null, { timeout: 60 * S });
  await b.page.evaluate(async () => { await T.loaded(); await T.until(() => !T.ui.ids('banner').length, 20000); });
  return b;
}

test('a press leaves no hidden focus that takes Enter, Space, or 1 to 9 and Q away from the pointer', { timeout: 180 * S }, async () => {
  const b = await inWorld('uikeys1');
  const { page: p } = b;
  try {
    type Stat = { pts: number; str: number };
    const stat = (): Promise<Stat> => p.evaluate(() => T.ask((sim: { players: Map<unknown, { stats: { points: number; attr: { str: number } } }> }) => {
      const pl = [...sim.players.values()][0];
      return { pts: pl.stats.points, str: pl.stats.attr.str };
    }) as Promise<Stat>);
    await p.evaluate(async () => { await T.cmd('level 12'); await T.cmd('give oak_log 20'); await T.run(400); });
    await key(p, 'KeyE');
    assert.equal((await p.evaluate(() => T.ui.open())).window, 'pack');
    const before = await stat();
    await press(p, 'btn:spend-0');
    const spent = await stat();
    assert.equal(spent.pts, before.pts - 1, 'the press on "+" spends one point');
    // the pointer leaves for the world; Enter is then the game's (chat), not a second press of "+"
    await p.mouse.move(5, 5); await p.evaluate(() => T.run(100));
    await key(p, 'Enter');
    assert.deepEqual(await stat(), spent, 'Enter after a press on "+" spent nothing');
    assert.equal((await p.evaluate(() => T.ui.open())).chat, true, 'Enter opens chat from the pack');
    await key(p, 'Escape');
    // Space is nobody's while nothing is under the pointer
    if ((await p.evaluate(() => T.ui.open())).window !== 'pack') await key(p, 'KeyE');
    await press(p, 'btn:spend-0');
    const spent2 = await stat();
    await p.mouse.move(5, 5); await p.evaluate(() => T.run(100));
    await key(p, 'Space');
    assert.deepEqual(await stat(), spent2, 'Space after a press on "+" spent nothing');

    // a stack taken from the hotbar and put back: Ctrl and Q over the world throws nothing away
    const logs = (): Promise<number> => p.evaluate(() => T.ui.slots('bar').filter((s) => s.key === 'oak_log').reduce((a, s) => a + s.n, 0));
    const has = await logs();
    assert.ok(has > 0, 'the hotbar holds the logs given');
    const at = (await p.evaluate(() => T.ui.slots('bar').find((s) => s.key === 'oak_log')!.id));
    await press(p, at); await press(p, at);
    await p.mouse.move(5, 5); await p.evaluate(() => T.run(100));
    await key(p, 'Control+KeyQ');
    assert.equal(await logs(), has, 'Ctrl and Q with the pointer on the world dropped nothing from the slot pressed');
    // over the slot just pressed, the keys still act on it: 1 to 9 swaps it with that hotbar cell
    const r = await rect(p, at);
    await p.mouse.move(r.x + r.w / 2, r.y + r.h / 2); await p.evaluate(() => T.run(100));
    const cell = await p.evaluate((id) => T.ui.slots('bar').find((s) => s.id === id)!.i, at);
    const to = cell === 4 ? 6 : 5;
    await key(p, `Digit${to}`);
    assert.equal(await p.evaluate((i) => T.ui.slots('bar').find((s) => s.i === i - 1)?.key ?? null, to), 'oak_log', 'a number over the slot pressed still swaps it');
    assert.deepEqual(b.errors, []);
  } finally { await b.close(); }
});
