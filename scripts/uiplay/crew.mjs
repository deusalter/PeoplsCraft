// The crew lane's pictures of the real game for `node scripts/uishot.mjs --play` (docs/ui/WIRING.md 5): the map and a
// store's tab, chat open, the roster held. Each: { name, setup(page, ui), open(page, ui) }; setup through window.T, open
// by the keys and presses a player uses.

const ev = (page, f, a) => page.evaluate(f, a);

/** Day, the quick world's banner gone, a Recall Stone in the pack. */
async function base(page) {
  await ev(page, async () => {
    await T.until(() => !T.ui.ids('banner').length, 20000);
    await T.cmd('time day'); await T.cmd('god'); await T.cmd('give recall_stone 1');
    await T.run(300);
  });
}

/** A friend near: a second client on a remote-looking loopback into the page's own host, as scripts/playerview.mjs
 *  makes one (the same as uiplay/core.mjs's), standing 7 ahead. Its timer dies with the page. */
async function friend(page, name = 'Wren', token = 'a1') {
  await ev(page, async ([name, token]) => {
    const T = window.T, g = T.game;
    const { loopback } = await import('/src/net/loopback.ts');
    const { Session } = await import('/src/client/session.ts');
    const host = await T.ask((s, a, h) => h);
    host.opt.maxPlayers = 8; host.sim.opt.maxPlayers = 8;
    const { transport, conn } = loopback({ local: false });
    host.connect(conn);
    const s = new Session(transport);
    const B = { s, tp: 0, active: false, x: 0, y: 0, z: 0, yaw: 0, pitch: 0 };
    (window.FRIENDS ??= []).push(B);
    s.mover = () => ({ tp: B.tp, x: B.x, y: B.y, z: B.z, vx: 0, vy: 0, vz: 0, yaw: B.yaw, pitch: B.pitch, flags: 1 });
    s.on('welcome', (m) => { B.tp = m.tp; B.slot = m.you.slot; [B.x, B.y, B.z, B.yaw, B.pitch] = m.pos; s.send({ t: 'ready', tp: m.tp }); });
    s.on('tp', (m) => { B.tp = m.id; B.x = m.x; B.y = m.y; B.z = m.z; if (m.load) { B.active = false; s.send({ t: 'ready', tp: m.id }); } else B.active = true; });
    s.hello({ name, token: token.repeat(16), view: 4, build: '0.1.0' });
    let n = 0;
    B.timer = setInterval(() => { s.pump(); if (B.active && ++n % 3 === 0) s.move(); s.probe(); }, 16);
    await T.until(() => B.active, 20000);
    void g;
  }, [name, token]);
}

/** Known ground round the player and a second patch to the east, marks of three kinds, a ping, a held stone, an older
 *  animal seen at its site, a bed. */
async function charted(page) {
  await ev(page, async () => {
    const g = T.game, p = g.player, x0 = Math.floor(p.x), z0 = Math.floor(p.z);
    // walk a loop so that more than the spawn's cells are known, in steps of 40 so that the ground walked is one piece
    // (jumps of 120 left islands that the chart's first zoom does not join)
    const loop = [[0, 0], [120, 0], [120, 120], [0, 120], [-120, 60], [0, 0]];
    for (let i = 1; i < loop.length; i++) {
      const [ax, az] = loop[i - 1], [bx, bz] = loop[i], n = Math.ceil(Math.hypot(bx - ax, bz - az) / 40);
      for (let k = 1; k <= n; k++) {
        const x = Math.round(x0 + ax + ((bx - ax) * k) / n), z = Math.round(z0 + az + ((bz - az) * k) / n);
        await T.cmd(`tp ${x} ${T.floor(x, 200, z) + 1.01} ${z}`); await T.run(250);
      }
    }
    // an older animal seen, and its nearest site walked to and back
    try {
      const { elderSites } = await import('/src/world/gen/elders.ts');
      const sites = elderSites('elder_shade', 0, x0, z0, 900, g.seed, g.climate, g.gen);
      if (sites.length) {
        const [sx, , sz] = sites[0];
        await T.cmd('flag cx:elder_shade.sight');
        await T.cmd(`tp ${sx} ${T.floor(sx, 200, sz) + 1.01} ${sz}`); await T.run(600);
        await T.cmd(`tp ${x0} ${T.floor(x0, 200, z0) + 1.01} ${z0}`); await T.run(600);
      }
    } catch (e) { console.warn('no older animal site', e); }
    await T.cmd(`tp ${x0} ${T.floor(x0, 200, z0) + 1.01} ${z0}`); await T.run(300);
    const s = g.session;
    s.send({ t: 'mark', d: 0, x: x0 + 40, z: z0 - 30, i: 2 });
    s.send({ t: 'mark', d: 0, x: x0 - 50, z: z0 + 20, i: 6 });
    s.send({ t: 'mark', d: 0, x: x0 + 70, z: z0 + 60, i: 1 });
    g.hud.social.ping(p.x + 30, p.y, p.z - 40);
    // a great stone held tonight by the smith to the north (the mirror as the host's 'held' leaves it)
    const { REACH } = await import('/src/data/stones.ts');
    g.rpg.held = [[2, x0 + 20, z0 - 40, 3, 62, 2, 0, 0, 1, 0, 2]]; g.rpg.rev.held++;
    await T.run(500);
  });
}

async function openMap(page, ui) {
  await page.keyboard.press('KeyM'); await page.waitForTimeout(500);
  const o = await ev(page, () => T.ui.open());
  if (o.window !== 'map') throw new Error('the map did not open: ' + JSON.stringify(o));
  await ev(page, async () => { await T.run(300); });
  void ui;
}

export const SHOTS = [
  {
    name: 'map',
    setup: async (page) => {
      await base(page);
      await friend(page);
      await charted(page);
      // the friend stands 30 to the south east of the player
      await ev(page, async () => { const p = T.game.player, B = window.FRIENDS[0]; B.x = p.x + 30; B.z = p.z + 24; B.y = T.floor(B.x, 200, B.z) + 1.01; await T.run(600); });
    },
    open: openMap,
  },
  {
    // Travel ready: the player walked 150 east of where the stone takes them, a Recall Stone in the pack. Pressing
    // it (scripts in pad) carries them back; the shot is the map with Travel live.
    name: 'map-travel',
    setup: async (page) => {
      await base(page);
      await charted(page);
      await ev(page, async () => {
        const p = T.game.player, x = Math.floor(p.x) + 150, z = Math.floor(p.z);
        await T.cmd(`tp ${x + 0.5} ${T.floor(x, 200, z) + 1.01} ${z + 0.5}`);
        await T.run(1500);
      });
    },
    open: openMap,
  },
  {
    // the chart drawn as close as it goes, its "+" disabled; Travel with no Recall Stone, disabled (5.6)
    name: 'map-close',
    setup: async (page) => { await base(page); await charted(page); },
    open: async (page, ui) => {
      await openMap(page, ui);
      for (let i = 0; i < 6; i++) { await ui.press('btn:map-in'); await page.waitForTimeout(100); }
    },
  },
  {
    name: 'map-store',
    setup: async (page) => {
      await base(page);
      // a sealed store near, three rooms of it entered, the player standing in the first (the mirror as the host's
      // 'stores' leaves it, src/client/rpg.ts)
      await ev(page, async () => {
        const g = T.game, p = g.player;
        const { storePlan } = await import('/src/world/gen/stores.ts');
        const { structRow, regionsNear } = await import('/src/world/gen/structures.ts');
        const t = structRow('dungeon');
        let found = null;
        regionsNear(t, p.x, p.z, 3000, (rx, rz) => { const plan = storePlan('dungeon', rx, rz, g.seed, g.climate, g.gen); if (plan && plan.rooms.length > 2) { found = { rx, rz, plan }; return true; } return false; });
        if (!found) throw new Error('no store near');
        const q = found.plan.rooms[0];
        g.rpg.stores = [[`dungeon@${found.rx},${found.rz}`, 0b111]]; g.rpg.rev.stores++;
        await T.cmd(`tp ${q.x + 4.5} ${q.y + 0.01} ${q.z + 4.5}`); await T.run(800);
      });
    },
    open: async (page, ui) => {
      await openMap(page, ui);
      const tab = (await ev(page, () => T.ui.ids('tab:map.'))).map((t) => t.id).find((id) => id.includes('@'));
      if (!tab) throw new Error('no store tab');
      await ui.press(tab); await page.waitForTimeout(300);
    },
  },
  {
    name: 'chat',
    setup: async (page) => {
      await base(page);
      await friend(page);
      await ev(page, async () => {
        const B = window.FRIENDS[0];
        B.s.send({ t: 'chat', text: 'The cave past the birches goes down a long way.' });
        await T.run(300);
        T.game.session.send({ t: 'chat', text: 'Bring torches, I have none left.' });
        await T.run(300);
        B.s.send({ t: 'chat', text: 'On my way.' });
        await T.run(500);
      });
    },
    open: async (page) => {
      await page.keyboard.press('KeyT'); await page.waitForTimeout(200);
      await page.keyboard.type('meet at the bed');
      await page.waitForTimeout(300);
    },
  },
  {
    name: 'roster',
    setup: async (page) => {
      await base(page);
      await friend(page, 'Wren', 'a1');
      await friend(page, 'Tamsin', 'b2');
      await ev(page, async () => { const p = T.game.player; window.FRIENDS[1].x = p.x + 40; window.FRIENDS[1].z = p.z + 12; await T.run(600); });
    },
    open: async (page) => { await page.keyboard.down('Tab'); await page.waitForTimeout(400); },
  },
  {
    // eight seats full, two handles of sixteen of the widest letters, so the plate is at its tallest and widest
    name: 'roster-full',
    setup: async (page) => {
      await base(page);
      const names = ['Ada', 'Bram', 'Cyd', 'Eli', 'MMMMMMMMMMMMMMMM', 'WWWWWWWWWWWWWWWW', 'Fen'];
      for (let i = 0; i < names.length; i++) await friend(page, names[i], `c${i}`);
      await ev(page, async () => {
        const p = T.game.player;
        window.FRIENDS.forEach((B, i) => { B.x = p.x + 6 + i * 9; B.z = p.z - 20 + i * 7; });
        await T.run(600);
      });
    },
    open: async (page) => { await page.keyboard.down('Tab'); await page.waitForTimeout(400); },
  },
];
