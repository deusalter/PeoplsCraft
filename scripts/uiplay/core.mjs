// The core's pictures of the real game for `node scripts/uishot.mjs --play` (docs/ui/WIRING.md 5): the HUD and the pack.
// Each shot: `setup(page, ui)` makes the state through window.T (commands, the page's own simulation), `open(page, ui)`
// opens the screen with the keys and presses a player uses. Both run in Node with the page and scripts/golden/ui.mjs.

const ev = (page, f, a) => page.evaluate(f, a);

/** Level 12, the iron set worn by Shift as a player would, a pick in hand, life at 7 of 10, hunger 6. */
async function body(page) {
  await ev(page, async () => {
    const g = T.game;
    await T.cmd('level 12'); await T.cmd('gear 2'); await T.cmd('time day'); await T.cmd('give oak_log 12'); await T.cmd('give coal 9');
    await T.run(300);
    for (let i = 0; i < 36; i++) { const s = g.inv.slots[i]; if (s && /melee_[012]$/.test(s.k)) g.invc.send({ o: 'quick', v: [0, i], e: s.k }); }
    const pick = g.inv.slots.findIndex((s) => s && s.k.endsWith('_pickaxe'));
    if (pick >= 0) g.invc.setSel(pick);
    await T.ask((sim) => { const p = [...sim.players.values()][0]; p.stats.hp = Math.round(p.stats.maxHp * 0.7); p.stats.hunger = 12; });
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
        g.hud.pickup('oak_log', 3, 'Oak Log', '', 15); g.hud.pickup('coal', 2, 'Coal', '', 11); g.hud.pickup('bone', 1, 'Bone', '', 1);
        await T.run(200);
      });
    },
    open: async () => {},
  },
  {
    name: 'hud-fight',
    setup: async (page) => {
      await body(page);
      await ev(page, async () => { await T.cmd('god'); await T.cmd('boss 1'); await T.run(1500); });
    },
    open: async () => {},
  },
  {
    name: 'pack',
    setup: body,
    open: async (page, ui) => { await page.keyboard.press('KeyE'); await page.waitForTimeout(300); if (!(await ui.winOpen())) throw new Error('the pack did not open'); },
  },
  {
    name: 'pack-states',
    setup: async (page) => { await body(page); await ev(page, () => { T.game.stats.buffs.set('swift', 38); T.game.stats.buffs.set('ironbark', 151); T.game.stats.buffs.set('fed', 8); }); },
    open: async (page, ui) => { await page.keyboard.press('KeyE'); await page.waitForTimeout(300); await ui.press('tab:states'); },
  },
  {
    name: 'pack-making',
    setup: body,
    open: async (page, ui) => {
      await page.keyboard.press('KeyE'); await page.waitForTimeout(300);
      await ui.press('tab:making');
      // a pattern laid that the pack cannot fill: the torch wants a stick the pack has none of
      await ui.type('field:search', 'torch');
      const [p] = await ui.patterns();
      if (p) await ui.press(p);
      await ui.type('field:search', '');
    },
  },
];
