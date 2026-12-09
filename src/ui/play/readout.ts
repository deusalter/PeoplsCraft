// The plain readout of what the interface shows, for scripts and tests, on `window.T.ui` (docs/ui/WIRING.md 1.9). It
// reads only what was built and placed, and presses nothing: a script presses with real input at `rect(id)`'s centre,
// so its presses go the same way a player's do.
import type { Read } from '../kit/node';
import type { Layer } from '../kit/node';
import { HEX } from '../kit/palette';
import { BLEND, IMAGE, WORLD } from '../kit/surface';
import type { PlayHost } from './host';

/** The painted grid as the kit page's own hook gives it, for the pixel check of the play pictures (scripts/uilib.mjs). */
export interface FrameModel { s: number; ox: number; oy: number; w: number; h: number; W: number; H: number; cells: number[]; exempt: string; palette: string[] }

interface Seen { id?: string; x: number; y: number; w: number; h: number; read?: Read; shown: boolean; layer: Layer; parent: number }

export interface UiReadout {
  open(): { window: string | null; menu: string | null; over: string[]; chat: boolean; title: boolean; play: boolean };
  ids(prefix?: string): { id: string; shown: boolean }[];
  rect(id: string): { x: number; y: number; w: number; h: number } | null;
  text(id?: string): string[];
  slots(store?: string): { id: string; store: string; i: number; key: string | null; n: number }[];
  field(id: string): { value: string; placeholder: string } | null;
  buttons(): { id: string; label: string; disabled: boolean }[];
  hud(): { chat: string[]; roster: string[]; tags: string[]; toast: string[]; prompt: string | null; tracker: string | null };
  frame(): FrameModel;
  /** The node with focus, and whether its frame is drawn (moved by a key). */
  focus(): { id: string | null; shown: boolean };
}

/** What the game adds to the readout that the host cannot see: whether the page is in play, and chat's state. */
export interface ReadoutGame { play(): boolean; chat(): boolean; title(): boolean }

const LAYERS: Layer[] = ['hud', 'window', 'menu', 'over'];

export function installReadout(host: PlayHost, game: ReadoutGame = { play: () => false, chat: () => false, title: () => false }): UiReadout {
  const root = host.root;
  const nodes = (layers: Layer[] = LAYERS): Seen[] => {
    const out: Seen[] = [];
    for (const l of layers) {
      const base = out.length;
      for (const p of root.tree(l)) {
        const c = p.clip, n = p.n;
        // a node clipped wholly away (a row of a well scrolled out) is placed but not shown
        const shown = !c || (p.x < c.x + c.w && p.y < c.y + c.h && p.x + n.w > c.x && p.y + n.h > c.y);
        out.push({ id: n.id, x: p.x, y: p.y, w: n.w, h: n.h, read: n.read, shown, layer: l, parent: p.parent < 0 ? -1 : base + p.parent });
      }
    }
    // the tooltip is painted over every layer, not built into one: it reads as the node `tip`, a line to each row
    const tip = layers.includes('over') ? root.tipNow() : null;
    if (tip) {
      const at = out.length;
      out.push({ id: 'tip', x: tip.x, y: tip.y, w: tip.w, h: tip.h, shown: true, layer: 'over', parent: -1 });
      tip.lines.forEach((t, i) => out.push({ x: tip.x, y: tip.y + i, w: tip.w, h: 1, read: { text: t }, shown: true, layer: 'over', parent: at }));
    }
    return out;
  };
  const under = (all: Seen[], i: number): Seen[] => {
    const out: Seen[] = [], inside = new Set([i]);
    for (let j = i + 1; j < all.length; j++) if (inside.has(all[j].parent)) { inside.add(j); out.push(all[j]); }
    return out;
  };
  const textOf = (r?: Read): string | null => r?.text ?? r?.label ?? null;
  const toCss = (x: number, y: number, w: number, h: number) => {
    const L = root.layout, r = root.canvas.getBoundingClientRect(), k = r.width / (L.W || 1), s = Math.max(1, L.s);
    return { x: r.left + (L.ox + x * s) * k, y: r.top + (L.oy + y * s) * k, w: w * s * k, h: h * s * k };
  };
  const ro: UiReadout = {
    open: () => ({ window: host.window?.name ?? null, menu: host.menuOpen?.name ?? null, over: host.overs_(), chat: game.chat(), title: game.title(), play: game.play() }),
    ids: (prefix = '') => nodes().filter((n) => n.id && n.id.startsWith(prefix)).map((n) => ({ id: n.id!, shown: n.shown })),
    rect: (id) => { const n = nodes().find((m) => m.id === id); return n ? toCss(n.x, n.y, n.w, n.h) : null; },
    text: (id) => {
      const lines = (list: Seen[]) => list.filter((n) => n.shown && textOf(n.read)).sort((a, b) => a.y - b.y || a.x - b.x).map((n) => textOf(n.read)!);
      if (id) { const all = nodes(); const i = all.findIndex((n) => n.id === id); return i < 0 ? [] : lines([all[i], ...under(all, i)]); }
      // the whole open screen: the topmost screens, or the HUD (with any tooltip over it) when no screen is open
      const open = ro.open();
      return lines(nodes(open.window || open.menu || open.over.length ? ['window', 'menu', 'over'] : ['hud', 'over']));
    },
    focus: () => ({ id: root.focused(), shown: root.focusShown() }),
    slots: (store) => nodes().filter((n) => n.read?.slot && (!store || n.read.slot.store === store)).map((n) => ({ id: n.id ?? '', ...n.read!.slot! })),
    // the text as painted: a screen is not built again for every letter, so the tree's copy can be a letter behind
    field: (id) => { const f = nodes().find((n) => n.id === id)?.read?.field; return f ? { value: root.field(id)?.value ?? f.value, placeholder: f.placeholder } : null; },
    buttons: () => nodes().filter((n) => n.id && n.read?.label !== undefined && n.id.startsWith('btn:')).map((n) => ({ id: n.id!, label: n.read!.label!, disabled: !!n.read!.disabled })),
    hud: () => {
      const all = nodes(['hud', 'over']);
      const pick = (prefix: string): string[] => all.filter((n) => n.shown && n.id?.startsWith(prefix) && textOf(n.read)).map((n) => textOf(n.read)!);
      // the prompt is what can or cannot be done about what is looked at: the lone prompt line, else the readout's use,
      // else its second line (a refusal, or a fitted stone's line), which the old prompt under the crosshair said
      const prompt = pick('prompt')[0] ?? pick('look.use')[0] ?? pick('look.line')[0] ?? null;
      return { chat: pick('chat.'), roster: pick('roster.'), tags: pick('tag.'), toast: pick('toast'), prompt, tracker: pick('tracker')[0] ?? null };
    },
    frame: () => {
      root.step();
      const L = root.layout, g = root.gridFrame();
      let exempt = '';
      for (const c of g.cells) exempt += c === WORLD ? 'w' : c === BLEND ? 'b' : c === IMAGE ? 'i' : '.';
      return { s: L.s, ox: L.ox, oy: L.oy, w: L.w, h: L.h, W: L.W, H: L.H, cells: Array.from(g.cells), exempt, palette: [...HEX] };
    },
  };
  const w = window as unknown as { T?: Record<string, unknown> };
  if (!w.T) w.T = {};
  w.T.ui = ro;
  return ro;
}
