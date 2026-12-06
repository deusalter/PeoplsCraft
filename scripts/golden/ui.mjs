// The one place golden, legacy and the play pictures press the interface (docs/ui/WIRING.md 1.10). Each asks the page's
// readout (`T.ui`, src/ui/play/readout.ts) for where a node stands and presses it there with real input, so a press goes
// the way a player's does. A window still drawn by the old web shell is pressed through its DOM, as before; when no such
// window is left, the fallback goes.

/** The old web window's slot order (src/ui/web/shell.ts): armour 0-2, trinkets 3-7, then the window's own slots, then the
 *  pack 9-35 and the hotbar 0-8. The pack's own window had 4 grid cells and the result at 8-12. */
function packView(v, win) {
  // a container's own slots stood after the worn and trinket slots, then its pack and hotbar
  const own = win === 'chest' ? ['box', 27] : win === 'furnace' ? [['ore', 'fuel', 'out'], 3] : null;
  if (own && v >= 8) {
    const [st, n] = own;
    if (v < 8 + n) return Array.isArray(st) ? [st[v - 8], 0] : [st, v - 8];
    return v < 8 + n + 27 ? ['pack', v - 8 - n] : ['bar', v - 8 - n - 27];
  }
  if (v < 3) return ['wear', v];
  if (v < 8) return ['trinket', v - 3];
  if (v < 12) return ['grid', v - 8];
  if (v === 12) return ['grid.out', 0];
  if (v < 40) return ['pack', v - 13];
  return ['bar', v - 40];
}

export function uiDriver(page, runMs = (ms) => page.waitForTimeout(ms)) {
  const ui = (f, a) => page.evaluate(f, a);
  const open = () => ui(() => window.T.ui.open());
  /** The window open is still the old web one. */
  const web = () => ui(() => { const w = document.querySelector('#win'); return (!!w && !w.classList.contains('hidden')) || !!document.getElementById('mapwin'); });
  const rect = async (id) => {
    const r = await ui((i) => window.T.ui.rect(i), id);
    if (!r) throw new Error(`nothing on the screen is called ${id}`);
    return r;
  };
  const centre = async (id) => { const r = await rect(id); return [r.x + r.w / 2, r.y + r.h / 2]; };
  /** A press at a node's centre: left by default; `button: 'right'`, `shift: true` or Playwright's `modifiers`. */
  const press = async (id, o = {}) => {
    const [x, y] = await centre(id), shift = o.shift || (o.modifiers ?? []).includes('Shift'), button = o.button ?? 'left';
    await page.mouse.move(x, y);
    if (shift) await page.keyboard.down('Shift');
    await page.mouse.down({ button }); await page.mouse.up({ button });
    if (shift) await page.keyboard.up('Shift');
    await runMs(40);
  };
  const hover = async (id) => { const [x, y] = await centre(id); await page.mouse.move(x, y); await runMs(20); };
  return {
    open, web, rect, press, hover,
    winOpen: async () => (await open()).window !== null,
    slot: (store, i, o) => press(`${store}.${i}`, o),
    hoverSlot: (store, i) => hover(`${store}.${i}`),
    /** A slot by its place in the old web window's order, in whichever window is open (golden's and legacy's numbering). */
    clickView: async (v, o = {}) => {
      if (await web()) { await page.click(`#win [data-v="${v}"]`, o); await runMs(40); return; }
      const [store, i] = packView(v, (await open()).window);
      await press(`${store}.${i}`, o);
    },
    hoverView: async (v) => {
      if (await web()) { await page.hover(`#win [data-v="${v}"]`); return; }
      const [store, i] = packView(v, (await open()).window);
      await hover(`${store}.${i}`);
    },
    /** Types into a drawn field: a press on it, its text cleared, then the keys. */
    type: async (id, text) => {
      await press(id);
      await page.keyboard.press(process.platform === 'darwin' ? 'Meta+A' : 'Control+A');
      await page.keyboard.press('Backspace');
      await page.keyboard.type(text);
      await runMs(40);
    },
    /** The patterns shown in the open window's recipe panel. */
    patterns: () => ui(() => window.T.ui.ids('pattern:').filter((p) => p.shown).map((p) => p.id)),
    /** Finds a pattern by its name in the recipe panel and presses it: it must be the only one the search leaves. */
    bookCraft: async (query, o = {}) => {
      if (await web()) {
        await page.fill('#win input.search', query);
        await runMs(40);
        const vis = page.locator('#book [data-r]:not(.hidden)');
        const n = await vis.count();
        if (n !== 1) throw new Error(`recipe search "${query}" shows ${n} recipes`);
        await vis.first().click(o);
        await runMs(60);
        return;
      }
      if (!(await ui(() => window.T.ui.rect('field:search')))) { await press('tab:making'); await runMs(60); }
      await press('field:search');
      await page.keyboard.press(process.platform === 'darwin' ? 'Meta+A' : 'Control+A');
      await page.keyboard.press('Backspace');
      await page.keyboard.type(query);
      await runMs(60);
      const shown = await ui(() => window.T.ui.ids('pattern:').filter((p) => p.shown).map((p) => p.id));
      if (shown.length !== 1) throw new Error(`recipe search "${query}" shows ${shown.length} recipes`);
      await press(shown[0], o);
      await runMs(60);
    },
  };
}
