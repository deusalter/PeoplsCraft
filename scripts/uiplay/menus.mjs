// The menus lane's pictures of the real game for `node scripts/uishot.mjs --play` (docs/ui/WIRING.md 5).
// Each: { name, setup(page, ui), open(page, ui) }; setup through window.T, open by the keys and presses a player uses.
// A shot with a `query` opens the page with it instead of a quick world: the title's shots have no world and are read
// through `T.ui` alone.

const ev = (page, f, a) => page.evaluate(f, a);

/** Two worlds in this browser's store, as a player's saves leave them, and none other: the list the shots show. */
async function twoWorlds(page) {
  await ev(page, async () => {
    const { openDb, listWorlds, deleteWorld } = await import('/src/storage/idb.ts');
    for (const w of await listWorlds()) await deleteWorld(w.id);
    const db = await openDb();
    const put = (w) => new Promise((ok, no) => { const t = db.transaction('worlds', 'readwrite'); t.objectStore('worlds').put(w); t.oncomplete = ok; t.onerror = () => no(t.error); });
    const day = 24 * 3600e3, now = Date.UTC(2026, 10, 12, 18);
    await put({ id: 'w-hearth', name: 'Hearth on the Yavas', seed: 4471, seedText: '4471', created: now - 9 * day, played: now, format: 3, summary: { level: 14 } });
    await put({ id: 'w-kusum', name: 'Kusum', seed: 118, seedText: 'kusum', created: now - 20 * day, played: now - 10 * day, format: 3, summary: { level: 3 } });
    db.close();
  });
}

/** Back to the title's first screen with the store as it is: the page loaded again. */
async function reload(page) {
  await page.reload({ waitUntil: 'load' });
  // the title's doors, not only its page: under load the page reads as the title a frame before its doors are built
  await page.waitForFunction(() => window.T?.ui?.open().title && !!window.T.ui.rect('btn:worlds'), null, { timeout: 60000 });
}

/** A world played to a pause: the quick world's banner gone first, so that only the menu is over the world. */
async function settled(page) {
  await ev(page, async () => { await T.until(() => !T.ui.ids('banner').length, 20000); await T.cmd('time day'); await T.run(300); });
}

export const SHOTS = [
  {
    name: 'title', query: '', setup: async () => {},
    // the world behind the doors is generated and meshed first
    open: async (page) => { await page.waitForFunction(() => window.T?.titleWorld?.ready(), null, { timeout: 60000 }); await page.waitForTimeout(300); },
  },
  {
    name: 'worlds', query: '',
    setup: async (page) => { await twoWorlds(page); await reload(page); },
    open: async (page, ui) => { await ui.press('btn:worlds'); await page.waitForFunction(() => T.ui.ids('row:worlds.').length === 2, null, { timeout: 10000 }); },
  },
  {
    name: 'worlds-ask', query: '',
    setup: async (page) => { await twoWorlds(page); await reload(page); },
    open: async (page, ui) => { await ui.press('btn:worlds'); await page.waitForFunction(() => T.ui.ids('row:worlds.').length === 2, null, { timeout: 10000 }); await ui.press('btn:delete'); },
  },
  {
    name: 'worlds-empty', query: '',
    setup: async (page) => { await ev(page, async () => { const { listWorlds, deleteWorld } = await import('/src/storage/idb.ts'); for (const w of await listWorlds()) await deleteWorld(w.id); }); await reload(page); },
    open: async (page, ui) => { await ui.press('btn:worlds'); await page.waitForTimeout(300); },
  },
  {
    name: 'new-world', query: '',
    setup: async () => {},
    // the focus taken on to Create, so that no caret blinks between the frame the check paints and the picture
    open: async (page, ui) => { await ui.press('btn:worlds'); await page.waitForTimeout(300); await ui.press('btn:new-world'); await page.waitForTimeout(300); await page.keyboard.press('Tab'); await page.keyboard.press('Tab'); await page.waitForTimeout(200); },
  },
  {
    name: 'join', query: '',
    setup: async () => {},
    open: async (page, ui) => { await ui.press('btn:join'); await page.waitForTimeout(300); await page.keyboard.type('spark.local:8420'); await page.keyboard.press('Tab'); await page.keyboard.type('Posak'); await page.waitForTimeout(200); },
  },
  {
    name: 'host', query: '',
    setup: async () => {},
    open: async (page, ui) => { await ui.press('btn:host'); await page.waitForTimeout(300); },
  },
  {
    name: 'join-wait', query: '',
    // an address nobody answers at: the join under way, with its way out
    setup: async () => {},
    open: async (page, ui) => {
      await ui.press('btn:join'); await page.waitForTimeout(300);
      await page.keyboard.type('127.0.0.1:47811'); await page.keyboard.press('Tab'); await page.keyboard.type('Posak'); await page.waitForTimeout(200); await page.keyboard.press('Enter');
      await page.waitForFunction(() => T.ui.ids('btn:cancel').length > 0, null, { timeout: 10000 });
      // past the first quick tries (0.5, 1 and 2 s apart), so the try the screen counts holds still while it is taken
      await page.waitForTimeout(4000);
      // the pointer off the door it came to rest on, which a retry's new line would otherwise light again
      await page.mouse.move(1, 1);
    },
  },
  {
    name: 'settings-title', query: '',
    setup: async () => {},
    open: async (page, ui) => { await ui.press('btn:settings'); await page.waitForTimeout(300); },
  },
  {
    name: 'controls-title', query: '',
    setup: async () => {},
    open: async (page, ui) => { await ui.press('btn:controls'); await page.waitForTimeout(300); },
  },
  {
    name: 'loading',
    // the loading screen as a crossing puts it up, the strip a third of the way along
    setup: settled,
    open: async (page) => { await ev(page, () => { const l = T.game.loading; l.show(T.game.loadMsg ?? 'Loading the ground'); l.progress(0.34, 'Loading the ground', [2, 3]); }); await page.waitForTimeout(200); },
  },
  {
    name: 'pause',
    setup: settled,
    open: async (page) => { await page.keyboard.press('Escape'); await ev(page, () => T.until(() => T.ui.open().menu === 'pause', 5000)); await ev(page, () => T.game.save()); await page.waitForTimeout(300); },
  },
  {
    name: 'settings',
    setup: settled,
    open: async (page, ui) => { await page.keyboard.press('Escape'); await ev(page, () => T.until(() => T.ui.open().menu === 'pause', 5000)); await ui.press('btn:settings'); await ui.press('tab:play'); },
  },
  {
    name: 'controls',
    setup: settled,
    open: async (page, ui) => { await page.keyboard.press('Escape'); await ev(page, () => T.until(() => T.ui.open().menu === 'pause', 5000)); await ui.press('btn:controls'); },
  },
  {
    name: 'fall',
    // a fall with lees shed: lees carried, god mode off, and a drop no body takes
    setup: async (page) => {
      await settled(page);
      await ev(page, async () => { await T.ask((sim) => { const p = [...sim.players.values()][0]; p.inv.coins = 30; p.inv.rev++; }); await T.run(200); });
    },
    open: async (page) => {
      await ev(page, async () => {
        if ((await T.cmd('god')) !== 'god false') await T.cmd('god');
        const p = T.game.player;
        await T.cmd(`tp ${p.x} 250 ${p.z}`);
        await T.until(() => T.game.menu.dead, 30000);
      });
      await page.waitForTimeout(400);
    },
  },
];
