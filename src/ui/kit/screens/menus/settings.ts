// Settings (section 6, Settings): a clay slab with four tabs, rows of controls that scroll on the slab, and Done.
import { GROUND } from '../../art/ground';
import { count, measure, rightX } from '../../font/measure';
import type { KeyEv, Node, Screen, Ui } from '../../node';
import { button } from '../../parts/button';
import { checkbox, slider } from '../../parts/controls';
import { chat } from '../../parts/plates';
import { tabbedSlab } from '../../parts/tabs';
import { slabTrack } from '../../parts/well';
import { firstFocus, placeWindow } from '../books-common';
import { chatBottom, chatWrap } from '../play/hudview';
import type { ChatLine } from '../../parts/plates';

/** A switch is on or off; a measure has whole steps between two ends; a choice steps through its values. */
export type Setting = (
  | { kind: 'switch'; key: string; label: string; on: boolean }
  | {
    kind: 'measure'; key: string; label: string; min: number; max: number; step: number; value: number; unit?: string;
    /** The word written at the bottom of the range, as "Off" for a volume. */
    zero?: string;
    /** Written as a figure out of its top, "9 of 10", so that a lone digit is not wondered at. */
    outOf?: boolean;
    /** The value as the game words it ("12 chunks"), where a figure alone would not say it. */
    said?: string;
  }
  | {
    kind: 'choice'; key: string; label: string; values: string[]; at: number;
    /** Shows what the choice does on the screen while its button is hovered or focused. */
    peek?: 'chat';
  }
) & {
  /** One plain line under the label's name in its tooltip, for a label that is a term of the trade. */
  tip?: string;
};

export interface SettingsTab { key: string; name: string; icon: string; rows: Setting[] }

export interface SettingsView {
  tabs: SettingsTab[];
  tab: number;
  /** Over the ground tile when opened from the title, over the dimmed world when opened from the pause. */
  over: 'ground' | 'world';
  onTab(i: number): void;
  /** A change takes effect at once and is saved at once. */
  onChange(tab: number, row: number, s: Setting): void;
  onDone(): void;
  done: string;
  /** The lines chat shows while a chat width is pointed at, at that width. */
  peekLines?: ChatLine[];
}

// Done is the menus' stone button, 4 under the rows and 8 above the slab's foot. H is the slab's height with ten rows.
const W = 248, H = 212, ROW = 16, ROWS_Y = 20, VISIBLE = 10;

function valueText(s: Setting): string {
  if (s.kind !== 'measure') return '';
  if (s.said !== undefined) return s.said;
  if (s.zero && s.value === s.min) return s.zero;
  return s.outOf ? `${count(s.value)} of ${count(s.max)}` : count(s.value) + (s.unit ?? '');
}

/** The id of the choice whose button the pointer is over, so that its preview is drawn while it stays there. */
let peeking: string | null = null;

function rowNodes(v: SettingsView, i: number, s: Setting, y: number, ui: Ui): Node[] {
  const id = 'set.' + v.tabs[v.tab].key + '.' + i;
  const change = (n: Setting) => v.onChange(v.tab, i, n);
  const label: Node = { x: 0, y: y + 3, w: measure(s.label), h: 10, read: { text: s.label }, paint: (g) => { g.text(s.label, 0, 0, 'ink'); } };
  if (s.tip) {
    const tip = s.tip;
    Object.assign(label, { takes: true, tip: () => ({ lines: [{ text: s.label, c: 'salt' }, { text: tip, c: 'root.4' }], delay: 0.4 }) });
  }
  if (s.kind === 'switch') {
    return [label, checkbox({ id, x: 213, y: y + 2, on: s.on, host: 'clay', onToggle: (on) => { change({ ...s, on }); ui.invalidate(); } })];
  }
  if (s.kind === 'measure') {
    const t = valueText(s);
    const steps = Math.round((s.max - s.min) / s.step);
    return [
      label,
      { x: 92, y: y + 3, w: 48, h: 10, read: { text: t }, paint: (g) => { g.text(t, rightX(t, 47), 0, 'ink'); } },
      slider({
        id, x: 144, y: y + 1, w: 80, value: (s.value - s.min) / (s.max - s.min), steps, host: 'clay', ui,
        onChange: (f) => change({ ...s, value: s.min + Math.round(f * steps) * s.step }),
      }),
    ];
  }
  const step = (d: number) => { change({ ...s, at: (s.at + d + s.values.length) % s.values.length }); ui.invalidate(); };
  const b = button({ id, x: 144, y: y + 1, w: 80, h: 14, ramp: 'clay', label: s.values[s.at], onPress: () => step(1) });
  b.on = { ...b.on, key: (e: KeyEv) => { if (e.key === 'ArrowLeft') { step(-1); return true; } if (e.key === 'ArrowRight') { step(1); return true; } } };
  if (s.peek) {
    const { enter, leave } = b.on ?? {};
    b.on = { ...b.on, enter: () => { enter?.(); peeking = id; }, leave: () => { leave?.(); if (peeking === id) peeking = null; } };
  }
  return [label, b];
}

export const settingsScreen: Screen<SettingsView> = (v, ui) => {
  const tab = v.tabs[v.tab];
  const rows = tab.rows;
  const scrollId = 'set.' + tab.key + '.top';
  const maxTop = Math.max(0, rows.length - VISIBLE);
  const top = Math.min(maxTop, Math.max(0, ui.scroll(scrollId)));
  // The slab is as tall as the open tab's rows (ten at most, which scroll), Done 4 under the last; its top stands
  // where the tallest slab's would, so that the tabs never move. Held at ten rows' height, Play left a third of the
  // slab empty above Done, and Sound and Interface most of it.
  const shown = Math.min(VISIBLE, Math.max(1, rows.length)), h = ROWS_Y + shown * ROW + 32;
  const setTop = (t: number) => ui.setScroll(scrollId, Math.min(maxTop, Math.max(0, t)));
  firstFocus(ui, 'settings.' + tab.key, rows.length ? 'set.' + tab.key + '.0' : 'btn:done');
  const kids: Node[] = [];
  rows.forEach((s, i) => kids.push(...rowNodes(v, i, s, (i - top) * ROW, ui)));
  const area: Node = {
    x: 8, y: ROWS_Y, w: 224, h: shown * ROW, clip: true, kids,
    on: {
      wheel: (e) => { setTop(top + e.notches); return true; },
      // Up and Down walk the rows and scroll the focused one into view.
      key: (e) => {
        const d = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0;
        const at = ui.focused()?.match(/^set\.\w+\.(\d+)$/);
        if (!d || !at) return;
        const j = Number(at[1]) + d;
        if (j < 0) return true;
        if (j >= rows.length) { ui.focusOn('btn:done', true); return true; }
        if (j < top) setTop(j); else if (j >= top + VISIBLE) setTop(j - VISIBLE + 1);
        ui.focusOn('set.' + tab.key + '.' + j, true);
        return true;
      },
    },
  };
  const slabKids: Node[] = [area];
  // the track 4 clear of the controls' right edge at 232: at 234 it crowded the checkboxes
  if (maxTop > 0) slabKids.push(slabTrack({ id: `${scrollId}.track`, x: 236, y: ROWS_Y, h: VISIBLE * ROW, ramp: 'clay', top, visible: VISIBLE, total: rows.length, onScroll: setTop }));
  // Done is a clay button as the pause's doors: the dressed stone of the title's menus stood on the clay as a grey
  // slab from another game.
  slabKids.push(button({ id: 'btn:done', x: Math.floor((W - 200) / 2), y: h - 24, w: 200, h: 16, ramp: 'clay', label: v.done, onPress: v.onDone }));
  // While the chat width is pointed at or focused, chat itself stands where it will, at that width, over everything.
  // Its strip is laid opaque here: the wash over the slab's labels mixed two texts into one.
  const peekRow = rows.findIndex((r) => r.kind === 'choice' && r.peek === 'chat');
  const peek: Node[] = [];
  if (peekRow >= 0) {
    const r = rows[peekRow] as Extract<Setting, { kind: 'choice' }>;
    const id = 'set.' + tab.key + '.' + peekRow;
    const width = Number(r.values[r.at].split(', ')[1]);
    const st = ui.layout.stage;
    const ghost = chat({ x: st.x + 4, bottom: chatBottom(st.w, st.h, width), lines: v.peekLines ?? [], wrap: chatWrap(st.w, width) });
    peek.push({ ...ghost, paint: (g, live) => { if (peeking !== id && ui.focused() !== id) return; g.fill(0, 0, ghost.w, ghost.h, 'root.0'); ghost.paint!(g, live); } });
  }
  const at = placeWindow(ui, W, H, 21);
  const slab = tabbedSlab({
    id: 'set.slab', x: at.x, y: at.y, w: W, h, ramp: 'clay', title: tab.name, edge: 'top',
    tabs: v.tabs.map((t) => ({ id: `tab:${t.key}`, icon: t.icon, name: t.name })), chosen: v.tab, onTab: v.onTab,
    kids: slabKids,
  });
  return {
    id: 'settings', x: 0, y: 0, w: ui.w, h: ui.h,
    paint: (s) => { if (v.over === 'ground') s.tile(GROUND, 0, 0, ui.w, ui.h); else s.wash(0, 0, ui.w, ui.h, 'root.0', 2); },
    kids: [slab, ...peek],
    on: {
      key: (e) => {
        if (e.key === 'Escape') { v.onDone(); return true; }
        if (e.key === 'q' || e.key === 'Q') { v.onTab((v.tab + v.tabs.length - 1) % v.tabs.length); return true; }
        if (e.key === 'e' || e.key === 'E') { v.onTab((v.tab + 1) % v.tabs.length); return true; }
      },
    },
  };
};
