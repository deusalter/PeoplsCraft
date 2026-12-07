// The benches lane's pictures of the real game for `node scripts/uishot.mjs --play` (docs/ui/WIRING.md 5).
// Each: { name, setup(page, ui), open(page, ui) }; setup through window.T, open by the keys and presses a player uses.

const ev = (page, f, a) => page.evaluate(f, a);

/** A body to work with: day, a pick and a sword, the things the benches take. */
async function kit(page, gives = []) {
  await ev(page, async (gives) => {
    await T.until(() => !T.ui.ids('banner').length, 20000);
    await T.cmd('god'); await T.cmd('time day'); await T.cmd('caps 0 0'); await T.cmd('clearmobs');
    for (const c of ['give iron_pickaxe 1', 'give iron_sword 1', 'give torch 23', 'give cooked_meat 9', ...gives]) await T.cmd(c);
    await T.run(300);
  }, gives);
}

/** A floor of stone 7 by 7 with the air cleared over it, the player on it facing north, then `key` set on it two
 *  ahead; returns its cell. */
async function set(page, key, ahead = 2) {
  return ev(page, async ([key, ahead]) => {
    const p = T.game.player, x = Math.floor(p.x), z = Math.floor(p.z), y = Math.floor(p.y);
    await T.cmd(`fill ${x - 3} ${y - 1} ${z - 4} ${x + 3} ${y - 1} ${z + 2} stone`);
    await T.cmd(`fill ${x - 3} ${y} ${z - 4} ${x + 3} ${y + 3} ${z + 2} air`);
    await T.cmd(`tp ${x + 0.5} ${y + 0.01} ${z + 0.5}`);
    await T.cmd(`fill ${x} ${y} ${z - ahead} ${x} ${y} ${z - ahead} ${key}`);
    await T.run(300);
    return [x, y, z - ahead];
  }, [key, ahead]);
}

/** Looks at a cell and presses the right button on it, as a player opens a chest or a station. */
async function use(page, at) {
  await ev(page, async ([x, y, z]) => {
    const p = T.game.player, dx = x + 0.5 - p.x, dy = y + 0.5 - (p.y + p.eye), dz = z + 0.5 - p.z;
    p.yaw = Math.atan2(-dx, -dz); p.pitch = Math.atan2(dy, Math.hypot(dx, dz));
    T.grab(true);
    await T.run(100);
    T.click(2, true); await T.run(60); T.click(2, false);
    await T.until(() => T.ui.open().window !== null, 5000);
    await T.run(200);
  }, at);
}

/** The pack's slots that hold `key`. */
const packOf = (page, key) => ev(page, (k) => T.ui.slots('pack').filter((s) => s.key === k).map((s) => s.i), key);

/** Each furnace: its block, the ore it is fed, and the fuel. */
const FURNACES = [
  ['furnace-stone', 'furnace', 'iron_ore', 'coal'], ['furnace-maruhar', 'emberforge', 'cindrite_ore', 'coal'],
  ['furnace-guhamat', 'voidkiln', 'noctrium_ore', 'coal'], ['furnace-ratan', 'prism_crucible', 'prismite_ore', 'coal'],
  ['furnace-kuranga', 'eclipse_forge', 'eclipsium_ore', null],
];

/** Shift-presses the first stack of `key` in the pack or the hotbar across. */
async function across(page, ui, key) {
  const [i] = await packOf(page, key), [j] = await ev(page, (k) => T.ui.slots('bar').filter((s) => s.key === k).map((s) => s.i), key);
  if (i !== undefined) await ui.slot('pack', i, { shift: true }); else if (j !== undefined) await ui.slot('bar', j, { shift: true });
}

/** Each station: its block, what the pack is given, and the pattern laid on its grid by a press in its panel. */
const STATIONS = [
  ['workbench', 'workbench', ['give oak_planks 40', 'give cobble 30', 'give stick 12', 'give iron_bar 2'], 'chest'],
  ['anvil', 'anvil', ['give iron_bar 1', 'give stick 6', 'give feather 1', 'give coal 12', 'give cobble 20'], 'barbed arrow'],
  ['lineframe', 'runeloom', ['give iron_bar 4', 'give stick 6', 'give glass 3', 'give feather 5'], null],
  ['joining', 'tinker_bench', ['give strider_boots 1', 'give spring_anklet 1', 'give cloud_bottle 1', 'give iron_bar 3'], 'spring boots'],
];

export const SHOTS = [
  ...STATIONS.map(([name, block, gives, lay]) => ({
    name,
    setup: async (page) => {
      await kit(page, gives);
      page.at = await set(page, block);
    },
    open: async (page, ui) => {
      await use(page, page.at);
      // a pattern laid by a press in the panel: whole, or short of what the pack lacks so the refusal shows; then the
      // search emptied and left, so no caret blinks in the picture
      if (lay) {
        await ui.type('field:search', lay);
        const [id] = await ui.patterns();
        if (id) await ui.press(id);
        await ui.type('field:search', '');
        await ui.press('label:pack');
      }
      const gridOf = (k) => ev(page, (k) => T.ui.slots('grid').filter((s) => s.key === k).map((s) => s.i), k);
      const barOf = (k) => ev(page, (k) => T.ui.slots('bar').filter((s) => s.key === k).map((s) => s.i), k);
      // at the Anvil the feather taken back off the laid arrow, so the grid says what it is short of; at the Line Frame
      // glass and a feather laid by hand that make nothing
      if (name === 'anvil') { const [i] = await gridOf('feather'); if (i !== undefined) { await ui.slot('grid', i); await ui.slot('pack', 0); } }
      if (name === 'lineframe') {
        const [i] = await barOf('glass'); await ui.slot('bar', i); await ui.slot('grid', 4);
        const [j] = await barOf('feather'); await ui.slot('bar', j, { button: 'right' }); await ui.slot('grid', 1, { button: 'right' }); await ui.slot('bar', j);
        await page.mouse.move(2, 2);
      }
    },
  })),
  ...FURNACES.map(([name, block, ore, fuel]) => ({
    name,
    setup: async (page) => {
      await kit(page, [`give ${ore} 14`, 'give coal 20', 'give iron_ore 6', 'give sand 30', 'give raw_meat 5', 'give oak_log 12']);
      page.at = await set(page, block);
    },
    open: async (page, ui) => {
      await use(page, page.at);
      // ore and fuel in, burning: the Kuranga Furnace is left with ore and no fuel, so its refusal shows
      await across(page, ui, ore);
      if (fuel) await across(page, ui, fuel);
      await page.evaluate(() => T.run(2500));
    },
  })),
  {
    name: 'bench',
    setup: async (page) => {
      await kit(page, ['give iron_bar 6', 'give coal 8', 'give stone_sword 1', 'give lumenite 2']);
      page.at = await set(page, 'sealed_bench');
    },
    open: async (page, ui) => {
      await use(page, page.at);
      // the iron sword, its bars and coal taken up and laid on the bench, as a player lays them
      for (const [k, to] of [['iron_sword', 'piece'], ['iron_bar', 'bars'], ['coal', 'fuel']]) {
        const [i] = await packOf(page, k), [j] = await ev(page, (k) => T.ui.slots('bar').filter((s) => s.key === k).map((s) => s.i), k);
        if (i !== undefined) await ui.slot('pack', i); else if (j !== undefined) await ui.slot('bar', j); else continue;
        await ui.slot(to, 0);
      }
      await page.mouse.move(2, 2);
    },
  },
  {
    name: 'bench-worked',
    setup: async (page) => {
      await kit(page, ['give iron_bar 6', 'give coal 8', 'give stone_sword 1', 'give lumenite 2']);
      page.at = await set(page, 'sealed_bench');
    },
    open: async (page, ui) => {
      await use(page, page.at);
      // the iron sword, its bars and coal taken up and laid on the bench, as a player lays them
      for (const [k, to] of [['iron_sword', 'piece'], ['iron_bar', 'bars'], ['coal', 'fuel']]) {
        const [i] = await packOf(page, k), [j] = await ev(page, (k) => T.ui.slots('bar').filter((s) => s.key === k).map((s) => s.i), k);
        if (i !== undefined) await ui.slot('pack', i); else if (j !== undefined) await ui.slot('bar', j); else continue;
        await ui.slot(to, 0);
      }
      // "Work it" pressed: the op goes out, the host answers, a bar and a coal are spent and one working fewer is left
      const before = await ev(page, () => T.ui.text('bench.left').join(' '));
      await ui.press('btn:work');
      await page.evaluate(() => T.run(800));
      const after = await ev(page, () => T.ui.text('bench.left').join(' '));
      if (before === after) throw new Error(`Work it changed nothing: ${before}`);
      await page.mouse.move(2, 2);
    },
  },
  ...[['shop', 0], ['shop-sell', 1], ['shop-asked', 2]].map(([name, tab]) => ({
    name,
    setup: async (page) => {
      await kit(page, ['give iron_bar 12', 'give gold_bar 3', 'give bone 14', 'give hide 6', 'give iron_axe 1', 'give iron_ore 5', 'flag craft:anvil']);
      // the Asked tab: the smith's ask for eight iron ore put in the mirror as the host would send it, since no host
      // offers it at once
      if (tab === 2) await ev(page, () => { T.game.rpg.asks = [[2, 6, 0, 0, 0, 0, 'iron_ore', 8, 60]]; T.game.rpg.rev.asks++; });
      page.at = await set(page, 'stone', 3);
      await ev(page, async ([x, y, z]) => { await T.cmd(`spawnat n_smith ${x + 0.5} ${y + 1} ${z + 0.5} 0`); await T.run(400); }, page.at);
    },
    open: async (page, ui) => {
      // talked to as a player does, by the act the right button sends at a townsperson
      await ev(page, async () => {
        const m = T.game.ents.mobs.find((q) => q.active && q.def.key === 'n_smith');
        T.game.session.act({ t: 'talk', id: m.id });
        await T.until(() => T.ui.open().window !== null, 5000);
        await T.run(200);
      });
      // a stack of bars and the axe sold from the pack with Shift, so there are lees to spend and a thing to buy back
      for (const k of ['iron_bar', 'iron_axe', 'bone']) {
        const [i] = await packOf(page, k), [j] = await ev(page, (k) => T.ui.slots('bar').filter((s) => s.key === k).map((s) => s.i), k);
        if (i !== undefined) await ui.slot('pack', i, { shift: true }); else if (j !== undefined) await ui.slot('bar', j, { shift: true });
      }
      // a row of the Buy tab pressed: buy goes out and the coal comes into the pack for its lees
      if (!tab) {
        const purse = () => ev(page, () => T.ui.text('shop.purse').join(' '));
        const before = await purse();
        await ui.press('row:goods.coal');
        await page.evaluate(() => T.run(300));
        if ((await purse()) === before) throw new Error(`a press on Coal bought nothing: ${before}`);
      }
      if (tab) await ui.press(tab === 1 ? 'tab:sell' : 'tab:asked');
      await page.mouse.move(2, 2);
    },
  })),
  // the Sit tab: by day, with the householders' fourth notch, the smith housed in the sim beside the player and two of
  // the eight dead, so the nearest altar of each within 1000 is listed; then a row pressed, which sends `sit` and the
  // smith's answer comes back as a told line
  ...['shop-sit', 'shop-sit-chosen'].map((name) => ({
    name,
    setup: async (page) => {
      await kit(page, ['flag notch:h.4', 'flag npc:smith', 'flag boss:1', 'flag boss:2', 'flag boss:3', 'time 0.15']);
      page.at = await set(page, 'stone', 3);
      await ev(page, async ([x, y, z]) => {
        await T.ask((sim, a) => { sim.shared.homes.push({ x: a[0], y: a[1], z: a[2], npc: 'smith' }); }, [x, y, z]);
        await T.cmd(`spawnat n_smith ${x + 0.5} ${y + 1} ${z + 0.5} 0`); await T.run(400);
      }, page.at);
    },
    open: async (page, ui) => {
      await ev(page, async () => {
        const m = T.game.ents.mobs.find((q) => q.active && q.def.key === 'n_smith');
        T.game.session.act({ t: 'talk', id: m.id });
        await T.until(() => T.ui.open().window !== null, 5000);
        await T.run(200);
      });
      await ui.press('tab:sit');
      const rows = await ev(page, () => T.ui.ids().map((x) => x.id).filter((i) => i.startsWith('row:sit.')));
      if (!rows.length) throw new Error('the Sit tab lists no stone');
      if (name === 'shop-sit-chosen') {
        await ui.press(rows[0]); await page.evaluate(() => T.run(600));
        const sat = await ev(page, () => T.ask((sim) => (sim.shared.night?.sit ?? []).length));
        if (!sat) throw new Error('the sit was not taken');
      }
      await page.mouse.move(2, 2);
    },
  })),
  {
    name: 'chest',
    setup: async (page) => {
      await kit(page, ['give cobble 160', 'give oak_log 32', 'give coal 40', 'give iron_ore 23', 'give feather 17', 'give bone 6', 'give heartroot 1', 'give sand 64', 'give glass 12', 'give flint 3', 'give stick 19']);
      page.chest = await set(page, 'chest');
    },
    open: async (page, ui) => {
      await use(page, page.chest);
      // half full: a few kinds Shift-pressed across from the pack, as a player stores them
      for (const k of ['cobble', 'oak_log', 'coal', 'iron_ore', 'feather', 'heartroot', 'sand']) await across(page, ui, k);
    },
  },
];
