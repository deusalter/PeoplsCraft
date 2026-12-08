// The books lane's pictures of the real game for `node scripts/uishot.mjs --play` (docs/ui/WIRING.md 5): the journal's
// four tabs, Known with an older animal, and the skill tree. Each: { name, setup(page, ui), open(page, ui) }; setup
// through window.T, open by the keys and presses a player uses.

const ev = (page, f, a) => page.evaluate(f, a);

/** By day, level 12, the quick world's banner gone. */
async function base(page) {
  await ev(page, async () => {
    await T.until(() => !T.ui.ids('banner').length, 20000);
    await T.cmd('time day'); await T.cmd('level 12'); await T.cmd('god');
    await T.run(300);
  });
}

/** The Guide at Iron and Root's second step, two householders housed, two asks of theirs (one half carried, one that
 *  sends the crew to a place), standing at the householders' second notch and the way to the third, and a stone held
 *  tonight: what the host's messages leave in the mirrors (src/client/rpg.ts). */
async function journal(page) {
  await base(page);
  await ev(page, async () => {
    const g = T.game, p = g.player;
    const { NPCS } = await import('/src/data/npcs.ts');
    const { ASK_INDEX } = await import('/src/data/asks.ts');
    const { REACH } = await import('/src/data/stones.ts');
    await T.ask((sim) => { sim.shared.quest = 7; });
    for (const f of ['npc:wayfinder', 'npc:provisioner', 'npc:smith']) await T.cmd('flag ' + f);
    // past the householders' second notch (300) a fifth of the way to the third, and the sand country's first
    await T.cmd('standing h 380'); await T.cmd('standing s 70');
    await T.cmd('give coal 14'); await T.cmd('give iron_bar 2');
    // the iron set worn, by Shift as a player would, so the crew page's Worn shows it
    await T.cmd('gear 2'); await T.run(300);
    for (let i = 0; i < 36; i++) { const s = g.inv.slots[i]; if (s && /melee_[012]$/.test(s.k)) g.invc.send({ o: 'quick', v: [0, i], e: s.k }); }
    await T.run(600);
    const at = (k) => NPCS.findIndex((n) => n.key === k);
    g.rpg.asks = [
      [at('provisioner'), ASK_INDEX.get('coal'), 0, 0, 0, 0, '', 32, 40],
      [at('wayfinder'), ASK_INDEX.get('nest'), 0, 0, Math.floor(p.x + 150), Math.floor(p.z - 160), '', 1, 30],
      [at('smith'), ASK_INDEX.get('ore'), 1, 0, 0, 0, 'iron_ore', 8, 35],
    ];
    g.rpg.rev.asks++;
    const n = 2, r = REACH[n] ?? 24;
    g.rpg.held = [[n, Math.floor(p.x), Math.floor(p.z - r), 3, 62, at('smith'), 0, 0, 1, 0, 2]]; g.rpg.rev.held++;
    await T.run(300);
  });
}

/** Known with a dozen subjects at their steps, and the Mahatam seen and killed by the crew on day 3. */
async function known(page) {
  await base(page);
  await ev(page, async () => {
    const steps = {
      woolback: ['sight', 'kill', 'habit'], gobblet: ['sight', 'kill'], gloomshade: ['sight', 'kill', 'habit', 'once'], gelcap: ['sight', 'kill'],
      thornling: ['sight'], crag_bat: ['sight', 'kill'], stonegnawer: ['sight'], b_colossus: ['sight', 'kill', 'loss'],
      elder_shade: ['sight', 'kill'], elder_stalker: ['sight'],
      'place:0': ['seen', 'read'], 'site:village': ['seen', 'read'], 'site:ruin': ['seen'], 'matter:lees': ['seen', 'read'], 'material:iron': ['seen', 'read'],
      'people:householders': ['seen', 'read'], 'old:recall_stone': ['seen'],
    };
    for (const [k, l] of Object.entries(steps)) for (const s of l) await T.cmd(`flag cx:${k}.${s}`);
    const g = T.game;
    g.rpg.elders.set('elder_shade@40,-12', Math.max(0, Math.floor(g.clock) - 2)); g.rpg.rev.elders++;
    await T.run(600);
  });
}

/** Twelve ranks taken across melee and cutting, two of them let go tonight. */
async function skills(page) {
  await base(page);
  await ev(page, async () => {
    const g = T.game, { nodeIndex } = await import('/src/data/skills.ts');
    for (const id of ['m1', 'm1', 'm1', 'm2', 'm2', 'm3a', 'm4', 'm4', 'k1', 'k1', 'k2', 'k2']) { g.invc.send({ o: 'learn', n: nodeIndex(id) }); await T.run(60); }
    for (const id of ['m4', 'k2']) { g.invc.send({ o: 'letgo', n: nodeIndex(id) }); await T.run(60); }
    await T.run(300);
  });
}

const key = (k) => async (page) => { await page.keyboard.press(k); await page.waitForTimeout(400); };
const tab = (k, id) => async (page, ui) => { await key(k)(page); await ui.press(id); await page.waitForTimeout(200); };

export const SHOTS = [
  { name: 'journal', setup: journal, open: key('KeyG') },
  { name: 'journal-asked', setup: journal, open: tab('KeyG', 'jr.rb.asked') },
  { name: 'journal-standing', setup: journal, open: tab('KeyG', 'jr.rb.standing') },
  // the householders' second spread: what raises and lowers their standing, run on from the first
  { name: 'journal-standing-2', setup: journal, open: async (page, ui) => { await tab('KeyG', 'jr.rb.standing')(page, ui); await ui.press('jr.book.next'); await page.waitForTimeout(200); } },
  { name: 'journal-crew', setup: journal, open: tab('KeyG', 'jr.rb.crew') },
  { name: 'known', setup: known, open: key('KeyK') },
  // the sheep's steps run on past the page's foot: stepped down to their end
  { name: 'known-more', setup: known, open: async (page, ui) => { await key('KeyK')(page); for (let i = 0; i < 40 && (await ev(page, () => T.ui.ids('cx.steps.down').length)); i++) { await ui.press('cx.steps.down'); await page.waitForTimeout(80); } } },
  {
    name: 'known-elder', setup: known,
    open: async (page, ui) => {
      await key('KeyK')(page);
      // the older animals' spread comes after the creatures' and the eight's
      for (let i = 0; i < 3 && !(await ev(page, () => T.ui.ids('cx.elders').length)); i++) { await ui.press('cx.book.next'); await page.waitForTimeout(150); }
    },
  },
  { name: 'skills', setup: skills, open: key('KeyJ') },
  // the chosen node (Brace, chosen on open) against the one under the pointer, which the readout then describes
  { name: 'skills-hover', setup: skills, open: async (page, ui) => { await key('KeyJ')(page); await ui.hover('m2'); await page.waitForTimeout(200); } },
];
