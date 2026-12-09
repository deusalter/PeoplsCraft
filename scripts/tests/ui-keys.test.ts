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
  const opts = {
    headless: true, viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1,
    args: [...(process.platform === 'darwin' ? ['--use-angle=metal'] : []), '--enable-gpu', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader', '--mute-audio'],
  };
  let ctx: BrowserContext;
  try { ctx = await chromium.launchPersistentContext(profile, { channel: 'chrome', ...opts }); }
  catch (e) {
    if (process.platform !== 'win32') throw e;
    ctx = await chromium.launchPersistentContext(profile, { channel: 'msedge', ...opts });
  }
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
    buttons(): { id: string; label: string; disabled: boolean }[];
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

test('a chest given way to the map is let go on the host, so the pack opened after moves nothing into it', { timeout: 180 * S }, async () => {
  const b = await inWorld('uikeys2');
  const { page: p } = b;
  try {
    const at = await p.evaluate(async () => {
      await T.cmd('god'); await T.cmd('time day'); await T.cmd('caps 0 0'); await T.cmd('clearmobs'); await T.cmd('give iron_ore 5'); await T.run(300);
      const pl = (T.game as unknown as { player: { x: number; y: number; z: number } }).player;
      const x = Math.floor(pl.x), z = Math.floor(pl.z), y = Math.floor(pl.y);
      await T.cmd(`fill ${x - 3} ${y - 1} ${z - 4} ${x + 3} ${y - 1} ${z + 2} stone`);
      await T.cmd(`fill ${x - 3} ${y} ${z - 4} ${x + 3} ${y + 3} ${z + 2} air`);
      await T.cmd(`tp ${x + 0.5} ${y + 0.01} ${z + 0.5}`);
      await T.cmd(`fill ${x} ${y} ${z - 2} ${x} ${y} ${z - 2} chest`);
      await T.run(300);
      return [x, y, z - 2];
    });
    // the chest by a right press on it, as a player opens it
    await p.evaluate(async ([x, y, z]) => {
      const t = T as unknown as { game: { player: { x: number; y: number; z: number; eye: number; yaw: number; pitch: number } }; grab(on: boolean): void; click(b: number, down: boolean): void };
      const pl = t.game.player, dx = x + 0.5 - pl.x, dy = y + 0.5 - (pl.y + pl.eye), dz = z + 0.5 - pl.z;
      pl.yaw = Math.atan2(-dx, -dz); pl.pitch = Math.atan2(dy, Math.hypot(dx, dz));
      t.grab(true); await T.run(100); t.click(2, true); await T.run(60); t.click(2, false);
      await T.until(() => T.ui.open().window !== null, 5000); await T.run(300);
    }, at);
    assert.equal((await p.evaluate(() => T.ui.open())).window, 'chest');
    const ore = (): Promise<number> => p.evaluate(() => T.ui.slots('pack').concat(T.ui.slots('bar')).filter((s) => s.key === 'iron_ore').reduce((a, s) => a + s.n, 0));
    const hostWin = (): Promise<unknown> => p.evaluate(() => JSON.parse(JSON.stringify(T.game.invc.window ?? null)));
    // a page laid over the chest and left again gives the chest back, still open on the host
    await key(p, 'KeyG');
    assert.equal((await p.evaluate(() => T.ui.open())).window, 'journal');
    await key(p, 'KeyG');
    assert.equal((await p.evaluate(() => T.ui.open())).window, 'chest');
    assert.equal((await hostWin() as { mode?: string } | null)?.mode, 'chest', 'the chest is still open on the host after the journal');
    await key(p, 'KeyM');
    assert.equal((await p.evaluate(() => T.ui.open())).window, 'map');
    assert.equal(await hostWin(), null, 'the chest is let go on the host when the map takes its place');
    await key(p, 'Escape');
    assert.equal((await p.evaluate(() => T.ui.open())).window, null);
    assert.equal(await hostWin(), null, 'the host holds no window once the map is closed');
    await key(p, 'KeyE');
    assert.equal((await p.evaluate(() => T.ui.open())).window, 'pack');
    assert.equal(await ore(), 5);
    const id = await p.evaluate(() => T.ui.slots('pack').concat(T.ui.slots('bar')).find((s) => s.key === 'iron_ore')!.id);
    await press(p, id, { shift: true });
    assert.equal(await ore(), 5, 'a Shift press in the pack keeps the ore in the pack');
    assert.deepEqual(b.errors, []);
  } finally { await b.close(); }
});

test('the arrow keys in a field of the title move its caret, and what is typed after stands where the caret is', { timeout: 180 * S }, async () => {
  const b = await page('');
  const { page: p } = b;
  try {
    await p.waitForFunction(() => typeof T !== 'undefined' && !!T.ui?.open().title && !!T.ui.rect('btn:join'), null, { timeout: 60 * S });
    await p.waitForTimeout(500);
    const click = async (id: string): Promise<void> => { const r = await rect(p, id); await p.mouse.click(r.x + r.w / 2, r.y + r.h / 2); await p.waitForTimeout(250); };
    const drawn = async (id: string): Promise<string | undefined> => { await p.waitForTimeout(150); return p.evaluate((i) => T.ui.field(i)?.value, id); };
    await click('btn:join');
    await click('field:name');
    await p.keyboard.press(process.platform === 'darwin' ? 'Meta+A' : 'Control+A');
    await p.keyboard.press('Backspace');
    await p.keyboard.type('abc');
    await p.keyboard.press('ArrowLeft');
    await p.keyboard.type('X');
    assert.equal(await drawn('field:name'), 'abXc', 'Left moved the caret one back, and X went in before the c');
    await p.keyboard.press('ArrowUp');
    await p.keyboard.press('ArrowDown');
    assert.equal(await p.evaluate(() => T.ui.focus().id), 'field:name', 'Up and Down in a field leave the focus in it');
    await p.keyboard.press('Home');
    await p.keyboard.press('ArrowRight');
    await p.keyboard.type('Z');
    assert.equal(await drawn('field:name'), 'aZbXc');
    assert.deepEqual(b.errors, []);
  } finally { await b.close(); }
});

test('a world that cannot be played from the title says so while it is tried, and its refusal has the way back to the title', { timeout: 240 * S }, async () => {
  const b = await page('');
  const { page: p } = b;
  try {
    const title = (): Promise<unknown> => p.waitForFunction(() => typeof T !== 'undefined' && !!T.ui?.open().title && !!T.ui.rect('btn:worlds'), null, { timeout: 60 * S });
    const click = async (id: string): Promise<void> => { const r = await rect(p, id); await p.mouse.click(r.x + r.w / 2, r.y + r.h / 2); await p.waitForTimeout(250); };
    const shown = (): Promise<string> => p.evaluate(() => [...T.ui.text(), ...T.ui.text('loading')].join('\n'));
    // a world made and played once, so that the list holds it after a reload
    await title();
    await click('btn:worlds'); await click('btn:new-world'); await rect(p, 'field:world-name'); await click('btn:create');
    // the world is listed once its first save is in
    const listed = (): Promise<number> => p.evaluate(async () => {
      const at = ['', 'src', 'storage', 'idb.ts'].join('/');
      return (await (await import(/* @vite-ignore */ at) as { listWorlds(): Promise<unknown[]> }).listWorlds()).length;
    }).catch(() => 0);
    for (let end = Date.now() + 120 * S; !(await listed()) && Date.now() < end;) await p.waitForTimeout(500);
    await p.reload({ waitUntil: 'load' });
    await title();
    // this page holds the world's lock as another tab playing it would
    const id = await p.evaluate(async () => {
      // a path made at run time: the bundler of this file would otherwise take the page's import for its own
      const at = ['', 'src', 'storage', 'idb.ts'].join('/');
      const { listWorlds } = await import(/* @vite-ignore */ at) as { listWorlds(): Promise<{ id: string }[]> };
      const w = (await listWorlds())[0];
      void navigator.locks.request('cairnlight:world:' + w.id, () => new Promise(() => {}));
      return w.id;
    });
    assert.ok(id);
    await click('btn:worlds');
    await click('btn:play');
    assert.match(await shown(), /Opening the world/, 'the screen says the world is being opened while the claim is tried');
    await p.waitForFunction(() => [...T.ui.text(), ...T.ui.text('loading')].join(' ').includes('open in another tab'), null, { timeout: 20 * S });
    assert.ok(await p.evaluate(() => !!T.ui.rect('btn:back')), 'the refusal has a door');
    assert.doesNotMatch(await shown(), /Opening the world/, 'the wait is taken down under the refusal');
    await p.keyboard.press('Escape');
    await title();
    assert.deepEqual(b.errors.filter((e) => !/404/.test(e)), []);
  } finally { await b.close(); }
});

test('the "Open in another tab" mark clears on reopening Worlds after the other tab releases the lock', { timeout: 240 * S }, async () => {
  const b = await page('');
  const { page: p } = b;
  try {
    const title = (): Promise<unknown> => p.waitForFunction(() => typeof T !== 'undefined' && !!T.ui?.open().title && !!T.ui.rect('btn:worlds'), null, { timeout: 60 * S });
    const click = async (id: string): Promise<void> => { const r = await rect(p, id); await p.mouse.click(r.x + r.w / 2, r.y + r.h / 2); await p.waitForTimeout(250); };
    const delBtn = (): Promise<{ id: string; label: string; disabled: boolean } | undefined> => p.evaluate(() => T.ui.buttons().find((x) => x.id === 'btn:delete'));
    await title();
    await click('btn:worlds'); await click('btn:new-world'); await rect(p, 'field:world-name'); await click('btn:create');
    const listed = (): Promise<number> => p.evaluate(async () => {
      const at = ['', 'src', 'storage', 'idb.ts'].join('/');
      return (await (await import(/* @vite-ignore */ at) as { listWorlds(): Promise<unknown[]> }).listWorlds()).length;
    }).catch(() => 0);
    for (let end = Date.now() + 120 * S; !(await listed()) && Date.now() < end;) await p.waitForTimeout(500);
    await p.reload({ waitUntil: 'load' });
    await title();
    // Hold the world lock with a release handle
    await p.evaluate(async () => {
      const at = ['', 'src', 'storage', 'idb.ts'].join('/');
      const { listWorlds } = await import(/* @vite-ignore */ at) as { listWorlds(): Promise<{ id: string }[]> };
      const w = (await listWorlds())[0];
      let release!: () => void;
      const done = new Promise<void>((r) => { release = r; });
      (window as unknown as { __releaseLock?: () => void }).__releaseLock = release;
      await new Promise<void>((held) => { void navigator.locks.request('cairnlight:world:' + w.id, () => { held(); return done; }); });
    });
    await click('btn:worlds');
    await click('btn:delete');
    await click('btn:delete-world');
    await p.waitForFunction(() => T.ui.buttons().find((x) => x.id === 'btn:delete')?.disabled === true, null, { timeout: 10 * S });
    assert.match((await delBtn())?.label ?? '', /another tab/i, 'delete shows Open in another tab while locked');
    // Release the lock as another tab closing would, then go Back and reopen Worlds
    await p.evaluate(() => { (window as unknown as { __releaseLock?: () => void }).__releaseLock?.(); });
    await click('btn:back');
    await title();
    await click('btn:worlds');
    await rect(p, 'btn:delete');
    const after = await delBtn();
    assert.equal(after?.disabled, false, 'delete button is re-enabled after reopening Worlds once lock is released');
    assert.deepEqual(b.errors.filter((e) => !/404/.test(e)), []);
  } finally { await b.close(); }
});

test('titleWorld.ready() resolves when saved renderDist is below 5', { timeout: 60 * S }, async () => {
  const b = await page('');
  const { page: p } = b;
  try {
    await p.evaluate(() => {
      localStorage.setItem('cairnlight.settings', JSON.stringify({ gfx: { renderDist: 4 } }));
    });
    await p.reload({ waitUntil: 'load' });
    await p.waitForFunction(() => (window as unknown as { T?: { titleWorld?: { ready(): boolean } } }).T?.titleWorld?.ready() === true, null, { timeout: 10 * S });
    assert.deepEqual(b.errors.filter((e) => !/404/.test(e)), []);
  } finally { await b.close(); }
});

test('opening or switching a window keeps the pointer visible without needing a mouse move', { timeout: 180 * S }, async () => {
  const b = await inWorld('uikeys_ptr');
  const { page: p } = b;
  try {
    const shown = (): Promise<boolean> => p.evaluate(() => document.getElementById('gui-pointer')?.style.display === 'block');
    // Move mouse over the viewport before opening any window
    await p.mouse.move(400, 300);
    await p.evaluate(() => T.run(100));
    // Open pack with E: pointer must appear immediately without moving the mouse again
    await key(p, 'KeyE');
    assert.equal((await p.evaluate(() => T.ui.open())).window, 'pack');
    assert.equal(await shown(), true, 'pointer is visible immediately on opening Pack');
    // Switch window to Journal with G without moving the mouse: pointer must stay visible
    await key(p, 'KeyG');
    assert.equal((await p.evaluate(() => T.ui.open())).window, 'journal');
    assert.equal(await shown(), true, 'pointer stays visible immediately on switching from Pack to Journal');
    // Close window with Escape: pointer hides in play
    await key(p, 'Escape');
    assert.equal((await p.evaluate(() => T.ui.open())).window, null);
    assert.equal(await shown(), false, 'pointer hides when closing the window back to play');
    // Re-open Pack without moving mouse: pointer reappears immediately
    await key(p, 'KeyE');
    assert.equal(await shown(), true, 'pointer reappears immediately on re-opening Pack');
    assert.deepEqual(b.errors, []);
  } finally { await b.close(); }
});

test('falling while a window is open does not request pointer lock over the fall screen', { timeout: 180 * S }, async () => {
  const b = await inWorld('uikeys_fall');
  const { page: p } = b;
  try {
    await key(p, 'KeyE');
    assert.equal((await p.evaluate(() => T.ui.open())).window, 'pack');
    await p.evaluate(() => {
      const inp = (T.game as unknown as { input: { lock(): Promise<boolean>; uiMode: boolean } }).input;
      const orig = inp.lock.bind(inp);
      (window as unknown as { __lockCalls: number }).__lockCalls = 0;
      inp.lock = () => { (window as unknown as { __lockCalls: number }).__lockCalls++; return orig(); };
    });
    await p.evaluate(async () => {
      const pl = (T.game as unknown as { player: { x: number; z: number } }).player;
      await T.cmd(`tp ${Math.floor(pl.x) + 0.5} -20 ${Math.floor(pl.z) + 0.5}`);
      await T.until(() => !!T.ui.rect('btn:rise'), 15000);
    });
    const res = await p.evaluate(() => ({
      lockCalls: (window as unknown as { __lockCalls: number }).__lockCalls,
      win: T.ui.open().window,
      uiMode: (T.game as unknown as { input: { uiMode: boolean } }).input.uiMode,
    }));
    assert.equal(res.lockCalls, 0, 'pointer lock must not be requested when falling with a window open');
    assert.equal(res.win, null, 'open window is closed on fall');
    assert.equal(res.uiMode, true, 'uiMode stays true on the fall screen');
    assert.deepEqual(b.errors, []);
  } finally { await b.close(); }
});
