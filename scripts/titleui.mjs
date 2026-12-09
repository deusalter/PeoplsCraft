// The title's screens as a script presses them (docs/ui/WIRING.md 1.9): through the page's readout `T.ui`, with real
// presses and keys at the places it gives, as a player's go. Used by the smokes that make or open a world from the
// title (closetab, sameworld, twotab, frames, perf, tpfar) and by scripts/tests/server.test.ts's twin of it.
import { uiDriver } from './golden/ui.mjs';

export function titleUi(page) {
  const ui = uiDriver(page);
  const ev = (f, a) => page.evaluate(f, a);
  /** Waits until a node of that id stands on the screen. */
  const ready = (id, timeout = 20000) => page.waitForFunction((i) => !!window.T?.ui?.rect(i), id, { timeout });
  const press = async (id, timeout) => { await ready(id, timeout); await ui.press(id); };
  /** The row of the world list whose name is `name`, once it is listed. */
  const row = async (name, timeout = 20000) => {
    const h = await page.waitForFunction((n) => window.T?.ui?.ids('row:worlds.').find((r) => window.T.ui.text(r.id)[0] === n)?.id ?? null, name, { timeout });
    return h.jsonValue();
  };
  return {
    ...ui, ev, ready, press, row,
    /** The title's first screen is up. */
    home: (timeout = 30000) => page.waitForFunction(() => window.T?.ui?.open().title, null, { timeout }),
    /** Makes a world from the title, as a player does: Worlds, New world, its name and seed, Create. */
    async newWorld(name, seed) {
      await press('btn:worlds'); await press('btn:new-world'); await ready('field:world-name');
      if (name !== undefined) await ui.type('field:world-name', name);
      if (seed !== undefined) await ui.type('field:seed', seed);
      await press('btn:create');
    },
    /** Opens the world list, chooses the world called `name` and plays it. */
    async play(name) {
      if (!(await ev(() => !!window.T.ui.rect('row:worlds.none') || window.T.ui.ids('row:worlds.').length > 0))) await press('btn:worlds');
      const id = await row(name);
      // a press on a row chooses it, and a press on the chosen row plays it: Play is pressed only if it is still there
      await press(id);
      await page.waitForTimeout(150);
      if (await ev(() => !!window.T?.ui?.rect('btn:play'))) await ui.press('btn:play');
    },
    /** What the wait or the loading screen says. */
    said: () => ev(() => (window.T?.ui?.text('loading') ?? []).join(' ')),
    /** The world's game is in: its dev tools and its readout. */
    inGame: (timeout = 60000) => page.waitForFunction(() => window.T?.game, null, { timeout }),
  };
}
