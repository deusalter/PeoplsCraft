// Smoke scenario `sameworld` (ARCHITECTURE.md 8.2, D38): one world is played in one tab at a time. Two tabs
// saving one world each from its own memory would leave storage holding a mix of both, and a world deleted from
// one tab's menu while another plays it would come back with only that tab's latest changes.
//
//   npm run smoke -- sameworld
//
// 1. Tab A makes a world from the title menu and plays it. Tab B's menu lists it, but neither deletes it nor
//    opens it, and says why.
// 2. A is closed: B opens the world. B reloads (as "Save and quit to title" does) and opens it again at once.
import { titleUi } from './titleui.mjs';

export const query = '';
const NAME = 'Sameworld';

export async function run({ page, ctx, origin, log, extra, errors }) {
  const p = {};
  const q = extra ? '?' + extra.slice(1) : '';
  const watch = (pg) => { pg.on('pageerror', (e) => errors.push(String(e))); pg.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); }); return pg; };
  const open = async () => { const pg = watch(await ctx.newPage()); await pg.goto(`${origin}/${q}`, { waitUntil: 'load' }); return pg; };
  const t0 = Date.now(), lap = (what) => log(`  ${what} (${((Date.now() - t0) / 1000).toFixed(1)} s)`);
  /** Choose the world in the menu and play it; true when it comes into play, else what the page says instead. */
  const play = async (pg) => {
    const title = titleUi(pg);
    await title.home();
    await title.press('btn:worlds');
    if (!(await title.row(NAME).catch(() => null))) return 'not listed';
    await title.play(NAME);
    const said = () => (window.T?.game ? 'T' : (window.T?.ui?.text('loading') ?? []).join(' '));
    const r = await pg.waitForFunction(said, null, { timeout: 60000, polling: 100 }).then((h) => h.jsonValue());
    if (r !== 'T') {
      // a world that is opening shows its progress here as well: wait a moment for what it settles on
      await pg.waitForTimeout(3000);
      if (!(await pg.evaluate(() => !!window.T?.game))) return title.said();
    }
    return pg.evaluate(() => T.loaded());
  };

  const a = page;
  const ta = titleUi(a);
  await ta.home();
  await ta.newWorld(NAME);
  await ta.inGame();
  p['a.plays'] = await a.evaluate(() => T.loaded());
  await a.evaluate(async () => { T.grab(true); await T.cmd('give stick 3'); await T.game.save(); });
  lap('tab A plays the world');

  const b = await open();
  const tb = titleUi(b);
  await tb.home();
  await tb.press('btn:worlds');
  // the newest world is chosen when the list opens: a press on its row would be the second press, which plays it
  const id = await tb.row(NAME);
  await tb.press('btn:delete');
  await tb.press('btn:delete-world');
  // a refusal is looked at again for 2 s, in case the tab that holds the world is only reloading
  await b.waitForTimeout(3000);
  p['b.deleteKept'] = await b.evaluate((i) => window.T.ui.ids('row:worlds.').some((r) => r.id === i), id);
  p['b.deleteSays'] = await b.evaluate(() => window.T.ui.buttons().find((x) => x.id === 'btn:delete')?.label ?? null);
  lap('tab B could not delete it');
  await b.reload({ waitUntil: 'load' });
  p['b.opens'] = await play(b);
  p['a.stillPlays'] = await a.evaluate(async () => !!(await T.cmd('seed')));
  lap('tab B could not open it');

  await a.close();
  await b.reload({ waitUntil: 'load' });
  p['free.opens'] = await play(b);
  p['free.kept'] = await b.evaluate(() => T.game.inv.count('stick'));
  lap('tab A closed: tab B opens it');
  await b.evaluate(async () => { await T.game.save(); });
  await b.reload({ waitUntil: 'load' });
  p['reload.opens'] = await play(b);
  lap('tab B reloaded and opened it again');
  return p;
}

export const expect = {
  'a.plays': true,
  'b.deleteKept': true, 'b.deleteSays': 'Open in another tab',
  'b.opens': 'This world is open in another tab. Close it there to play it here.',
  'a.stillPlays': true,
  'free.opens': true, 'free.kept': 3,
  'reload.opens': true,
};
