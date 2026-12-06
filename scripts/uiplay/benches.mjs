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

export const SHOTS = [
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
