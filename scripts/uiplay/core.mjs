// The core's pictures of the real game for `node scripts/uishot.mjs --play` (docs/ui/WIRING.md 5): the HUD and the pack.
// Each shot: `setup(page, ui)` makes the state through window.T (commands, the page's own simulation), `open(page, ui)`
// opens the screen with the keys and presses a player uses. Both run in Node with the page and scripts/golden/ui.mjs.

const ev = (page, f, a) => page.evaluate(f, a);

/** Level 12, the iron set worn by Shift as a player would, a pick in hand, life at 7 of 10, hunger 6. */
async function body(page) {
  await ev(page, async () => {
    const g = T.game;
    // the quick world's own banner goes first, so that each picture shows the HUD its setup makes
    await T.until(() => !T.ui.ids('banner').length, 20000);
    await T.cmd('level 12'); await T.cmd('gear 2'); await T.cmd('time day'); await T.cmd('give oak_log 12'); await T.cmd('give coal 9');
    await T.run(300);
    for (let i = 0; i < 36; i++) { const s = g.inv.slots[i]; if (s && /melee_[012]$/.test(s.k)) g.invc.send({ o: 'quick', v: [0, i], e: s.k }); }
    const pick = g.inv.slots.findIndex((s) => s && s.k.endsWith('_pickaxe'));
    if (pick >= 0) g.invc.setSel(pick);
    await T.ask((sim) => { const p = [...sim.players.values()][0]; p.stats.hp = Math.round(p.stats.maxHp * 0.7); p.stats.hunger = 12; });
    await T.run(400);
  });
}

/** A friend near: a second client on a remote-looking loopback into the page's own host, as scripts/playerview.mjs
 *  makes one, standing 7 ahead. Its timer dies with the page. */
async function friend(page) {
  await ev(page, async () => {
    const T = window.T, g = T.game, p = g.player;
    const { loopback } = await import('/src/net/loopback.ts');
    const { Session } = await import('/src/client/session.ts');
    const host = await T.ask((s, a, h) => h);
    host.opt.maxPlayers = 8; host.sim.opt.maxPlayers = 8;
    const { transport, conn } = loopback({ local: false });
    host.connect(conn);
    const s = new Session(transport);
    const B = window.B2 = { s, tp: 0, active: false, x: 0, y: 0, z: 0, yaw: 0, pitch: 0 };
    s.mover = () => ({ tp: B.tp, x: B.x, y: B.y, z: B.z, vx: 0, vy: 0, vz: 0, yaw: B.yaw, pitch: B.pitch, flags: 1 });
    s.on('welcome', (m) => { B.tp = m.tp; B.slot = m.you.slot; [B.x, B.y, B.z, B.yaw, B.pitch] = m.pos; s.send({ t: 'ready', tp: m.tp }); });
    s.on('tp', (m) => { B.tp = m.id; B.x = m.x; B.y = m.y; B.z = m.z; if (m.load) { B.active = false; s.send({ t: 'ready', tp: m.id }); } else B.active = true; });
    s.hello({ name: 'Wren', token: 'a1'.repeat(16), view: 4, build: '0.1.0' });
    let n = 0;
    B.timer = setInterval(() => { s.pump(); if (B.active && ++n % 3 === 0) s.move(); s.probe(); }, 16);
    await T.until(() => B.active, 20000);
    // the player goes to stand south west of where the friend came in, looking at them past the spawn's tree
    await T.cmd(`tp ${B.x - 5} ${T.floor(B.x - 5, B.y + 6, B.z + 6) + 1.01} ${B.z + 6}`);
    p.yaw = Math.atan2(-5, 6); p.pitch = -0.3; B.yaw = Math.atan2(5, -6);
    await T.run(800);
  });
}

/** Burning, from the host's own state rule: the player's `burn` for nine seconds. */
async function burn(page) {
  await ev(page, async () => { await T.ask((sim) => { const p = [...sim.players.values()].find((q) => q.name !== 'Wren'); p.stats.burnT = 9; p.statsDirty = true; }); await T.run(200); });
}

/** Every state at once, from the host's own state fields: the six harms (three spores, two steps of overdrive) and the
 *  four helps, so the corner folds its last frames into a count. */
async function every(page) {
  await ev(page, async () => {
    await T.ask((sim) => { for (const q of sim.players.values()) { const st = q.stats; st.draw = true; st.spore = 3; st.od = 2; st.burnT = 40; st.looseT = 30; st.carry = true; for (const [k, v] of [['swift', 38], ['ironbark', 151], ['fed', 8], ['dawn', 400]]) st.buffs.set(k, v); q.statsDirty = true; sim.rpgRev++; } });
    await T.run(400);
  });
}

/** A Fitted Stone at eye height three ahead, the player looking at it. */
async function fitted(page) {
  await ev(page, async () => {
    const p = T.game.player, x = Math.floor(p.x), y = Math.floor(p.y + 1.5), z = Math.floor(p.z) - 3;
    await T.cmd(`fill ${x} ${y} ${z} ${x} ${y} ${z} fitted_stone`);
    p.yaw = 0; p.pitch = 0;
    await T.run(400);
  });
}

export const SHOTS = [
  {
    name: 'hud',
    setup: async (page) => {
      await body(page);
      await ev(page, async () => {
        const g = T.game;
        g.stats.buffs.set('swift', 38);
        g.hud.social.ping(g.player.x + 6, g.player.y, g.player.z - 9);
        await T.run(200);
      });
      await friend(page);
      await burn(page);
      await ev(page, async () => {
        const g = T.game;
        g.stats.buffs.set('swift', 38);
        g.hud.pickup('oak_log', 3, 'Oak Log', '', 15); g.hud.pickup('coal', 2, 'Coal', '', 11); g.hud.pickup('bone', 1, 'Bone', '', 1);
        await T.run(200);
      });
    },
    open: async () => {},
  },
  {
    // two notches of standing passed at once, as the host says them, and a refusal: one standing toast and a seal
    name: 'hud-toasts',
    setup: async (page) => {
      await body(page);
      await ev(page, async () => {
        const g = T.game;
        g.hud.toasts.length = 0;
        g.toast('Householders: Better weight.', '#b8f070'); g.toast('Householders: Asks.', '#b8f070'); g.toast('Your pack is full', '#ff9a8a');
        await T.run(200);
      });
    },
    open: async () => {},
  },
  {
    name: 'hud-fight',
    setup: async (page) => {
      await body(page);
      // a great feeder up and an older animal in reach; the host never runs an event beside a boss fight (cheats.ts,
      // 'boss'), so the event has a picture of its own
      await ev(page, async () => { await T.cmd('god'); await T.cmd('boss 1'); await T.cmd('spawn elder_shade'); await T.run(1500); });
    },
    open: async () => {},
  },
  {
    name: 'hud-event',
    setup: async (page) => {
      await body(page);
      await ev(page, async () => { await T.cmd('god'); await T.cmd('time night'); await T.cmd('event raid'); await T.run(1500); });
    },
    open: async () => {},
  },
  {
    name: 'hud-held',
    setup: async (page) => {
      await body(page);
      // a great stone held tonight by the smith, 6 to the north, the player on its south road: the mirror as the
      // host's 'held' message leaves it (src/client/rpg.ts)
      await ev(page, async () => {
        const g = T.game, p = g.player, { REACH } = await import('/src/data/stones.ts');
        const n = 2, r = REACH[n] ?? 24, x = Math.floor(p.x), z = Math.floor(p.z - r);
        g.rpg.held = [[n, x, z, 3, 62, 2, 0, 0, 1, 0, 2]]; g.rpg.rev.held++;
        await T.run(300);
      });
    },
    open: async () => {},
  },
  {
    name: 'hud-fight-held',
    setup: async (page) => {
      await body(page);
      // a great feeder up while a great stone is held: the held strip folds into a chip right of the compass
      await ev(page, async () => {
        await T.cmd('god'); await T.cmd('boss 1');
        const g = T.game, p = g.player, { REACH } = await import('/src/data/stones.ts');
        const n = 2, r = REACH[n] ?? 24, x = Math.floor(p.x), z = Math.floor(p.z - r);
        g.rpg.held = [[n, x, z, 3, 62, 2, 0, 0, 1, 0, 2]]; g.rpg.rev.held++;
        await T.run(1500);
      });
    },
    open: async () => {},
  },
  {
    name: 'hud-fitted',
    setup: async (page) => { await body(page); await fitted(page); },
    open: async () => {},
  },
  {
    name: 'hud-fitted-remains',
    setup: async (page) => {
      await body(page);
      await ev(page, async () => {
        const { GREAT_REMAINS } = await import('/src/data/harm.ts');
        await T.cmd('give ' + GREAT_REMAINS[0] + ' 1'); await T.run(200);
        const g = T.game, i = g.inv.slots.findIndex((s) => s && s.k === GREAT_REMAINS[0]);
        if (i >= 0 && i < 9) g.invc.setSel(i); else if (i >= 0) g.invc.send({ o: 'hotkey', v: [0, i], i: 0, e: GREAT_REMAINS[0] }), g.invc.setSel(0);
        await T.run(200);
      });
      await fitted(page);
    },
    open: async () => {},
  },
  {
    name: 'pack',
    setup: body,
    open: async (page, ui) => { await page.keyboard.press('KeyE'); await page.waitForTimeout(300); if (!(await ui.winOpen())) throw new Error('the pack did not open'); },
  },
  {
    // the narrow pack's Body tab (wide, the body panel stands beside the pack and this is the pack shot itself)
    name: 'pack-body',
    setup: body,
    open: async (page, ui) => { await page.keyboard.press('KeyE'); await page.waitForTimeout(300); await ui.press('tab:body'); },
  },
  {
    // the first Tab in the pack: the main slab is walked before the body panel (DIRECTION 7, Focus)
    name: 'pack-tab',
    setup: body,
    open: async (page) => {
      await page.keyboard.press('KeyE'); await page.waitForTimeout(300); await page.keyboard.press('Tab'); await page.waitForTimeout(200);
      // the first Tab must land on a stop and show its frame: a shot that matched the plain pack passed unseen
      const f = await ev(page, () => T.ui.focus());
      if (!f.id || !f.shown) throw new Error(`pack-tab: Tab left no focus shown (${JSON.stringify(f)})`);
    },
  },
  {
    // Esc in the search with text in it: the field is emptied and let go, and the pack stays open (DIRECTION 5.9)
    name: 'pack-search-esc',
    setup: body,
    open: async (page, ui) => {
      await page.keyboard.press('KeyE'); await page.waitForTimeout(300);
      await ui.press('tab:making');
      await ui.type('field:search', 'pl');
      await page.keyboard.press('Escape'); await page.waitForTimeout(200);
      if (!(await ui.winOpen())) throw new Error('Esc in the search closed the pack');
    },
  },
  {
    // a chest Wren stands at and looks into while the player opens it: Wren's head after the title
    name: 'chest-two',
    setup: async (page) => {
      await body(page); await friend(page);
      await ev(page, async () => {
        const p = T.game.player, B = window.B2, x = Math.floor(p.x), y = Math.floor(p.y), z = Math.floor(p.z) - 2;
        await T.cmd(`fill ${x} ${y} ${z} ${x} ${y} ${z} chest`);
        p.yaw = 0; p.pitch = Math.atan2(-1.1, 1.5);
        // Wren two east of the chest, facing it
        B.x = x + 2.5; B.y = y + 0.01; B.z = z + 0.5; B.yaw = Math.atan2(2, 0); B.pitch = Math.atan2(-1.1, 2);
        window.CHEST = [x, y, z];
        await T.run(800);
      });
    },
    open: async (page) => {
      await ev(page, async () => {
        T.grab(true); await T.run(100);
        T.click(2, true); await T.run(60); T.click(2, false);
        await T.until(() => T.ui.open().window !== null, 5000);
        await T.run(400);
        if (!T.ui.ids().some((q) => q.id.startsWith('chest.other.'))) throw new Error('no head of Wren after the title');
      });
    },
  },
  { name: 'hud-states', setup: async (page) => { await body(page); await every(page); }, open: async () => {} },
  {
    name: 'pack-states-all',
    setup: async (page) => { await body(page); await every(page); },
    open: async (page, ui) => { await page.keyboard.press('KeyE'); await page.waitForTimeout(300); await ui.press('tab:states'); },
  },
  {
    name: 'pack-states',
    setup: async (page) => { await body(page); await burn(page); await ev(page, () => { T.game.stats.buffs.set('swift', 38); T.game.stats.buffs.set('ironbark', 151); T.game.stats.buffs.set('fed', 8); }); },
    open: async (page, ui) => { await page.keyboard.press('KeyE'); await page.waitForTimeout(300); await ui.press('tab:states'); },
  },
  {
    name: 'pack-making',
    setup: body,
    open: async (page, ui) => {
      await page.keyboard.press('KeyE'); await page.waitForTimeout(300);
      await ui.press('tab:making');
      // a pattern laid and then left unfilled: the torch laid from the pack, its stick taken back off the grid, so the
      // grid draws the stick it still wants (the host refuses to lay a pattern the pack cannot pay for at all)
      await ev(page, async () => { await T.cmd('give stick 1'); await T.run(200); });
      await ui.type('field:search', 'torch');
      const [p] = await ui.patterns();
      if (p) await ui.press(p);
      await ui.type('field:search', '');
      const stick = (await ev(page, () => T.ui.slots('grid'))).find((s) => s.key === 'stick');
      if (stick) {
        await ui.slot('grid', stick.i);
        const free = (await ev(page, () => T.ui.slots('pack'))).find((s) => !s.key);
        if (free) await ui.slot('pack', free.i);
      }
    },
  },
];
