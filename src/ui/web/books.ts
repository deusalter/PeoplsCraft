// uilint: pending books
// The old web window's pages, the Guide and Known, and the States and Practice drawings beside the pack that the skill
// tree's stub still shows (docs/ui/WIRING.md 4.1, lane B's). Imported for its side: it fills the shell's MIDS, PAGES
// and SIDES. Gone when lane B's windows land.
import './books.css';
import { tx } from '../../core/text';
import { CODEX_NAMES } from '../../data/codex';
import { codexModel, drawCodex, drawJournal, drawStanding, journalModel } from '../codexView';
import { skillsModel } from '../models/skills';
import { statesModel } from '../models/states';
import { drawSkills } from '../skillsView';
import { drawStates } from '../statesView';
import { el } from './el';
import { MIDS, PAGES, SIDES, type Windows } from './shell';

/** The journal's Standing tab (names.json `ui:standing`, docs/rpg/DESIGN.md 6.10). */
const STANDING_TAB = 'Standing';
/** What the pages keep between openings: the subject chosen in Known, the task chosen in the Guide, the Guide's tab. */
const kept = { cx: null as string | null, task: null as string | null, tab: 'tasks' as 'tasks' | 'standing' };

/** Draw the page into `e` from its model again each frame; nothing is drawn while what it shows stands as it was. */
function pageOf(w: Windows, e: HTMLElement): () => void {
  let drawn = '';
  const draw = (): void => {
    const g = w.g, codex = w.mode === 'codex', r = g.rpg.rev;
    const sig = g.flags.size + '|' + g.quest + '|' + (codex ? kept.cx : kept.tab + '|' + kept.task + '|' + r.standing + '|' + r.asks + '|' + r.held + '|' + g.inv.rev);
    if (sig === drawn) return;
    drawn = sig; e.innerHTML = '';
    const pick = (k: string): void => { g.audio.play('click', 0.4); if (codex) kept.cx = k; else kept.task = k; draw(); };
    if (codex) drawCodex(e, codexModel(g.flags), kept.cx, pick);
    else if (kept.tab === 'standing') drawStanding(e, journalModel(g.quest, g.flags, g.rpg, g.inv).standing);
    else drawJournal(e, journalModel(g.quest, g.flags, g.rpg, g.inv), kept.task, pick);
  };
  draw();
  w.each.push(draw);
  return () => { drawn = ''; draw(); };
}

/** The Guide: its tasks or its Standing tab, over the pack it was opened from. */
function guide(w: Windows, mid: HTMLElement): void {
  const hd = el('div', 'wrow', mid); hd.style.cssText = 'justify-content:space-between;align-items:center;gap:6px';
  el('div', 'ttl', hd, tx('win:guide'));
  const kb = el('button', 'btn sm', hd, CODEX_NAMES.codex); kb.onclick = () => w.go('codex');
  const jt = el('div', 'wrow', mid); jt.style.gap = '4px';
  let redraw = (): void => {};
  for (const [k, name] of [['tasks', tx('win:guide')], ['standing', STANDING_TAB]] as const) {
    const b = el('button', 'btn chip' + (kept.tab === k ? ' on' : ''), jt, name);
    b.onclick = () => { if (kept.tab === k) return; kept.tab = k; for (const c of jt.children) c.classList.toggle('on', c === b); w.g.audio.play('click', 0.4); redraw(); };
  }
  const pe = el('div', '', mid); pe.style.width = '360px';
  redraw = pageOf(w, pe);
  const back = el('button', 'btn sm', mid, w.backTo()); back.onclick = () => w.leave();
}

/** Known: a page of its own, with no slots on it. */
function known(w: Windows): void {
  const panel = el('div', 'panel wcol', w.root), hd = el('div', 'wrow', panel);
  hd.style.cssText = 'justify-content:space-between;align-items:center;gap:6px';
  el('div', 'ttl', hd, CODEX_NAMES.codex);
  const bs = el('div', 'wrow', hd); bs.style.gap = '4px';
  const gb = el('button', 'btn sm', bs, tx('win:guide')); gb.onclick = () => w.go('guide');
  const back = el('button', 'btn sm', bs, w.backTo()); back.onclick = () => w.leave();
  pageOf(w, el('div', '', panel));
}

/** The Practice tab, drawn again when the pack's revision, a crew member's ranks or the seat shown changes (1.10). */
function practice(w: Windows, e: HTMLElement): void {
  const g = w.g, so = g.hud.social, seat = w.skillSeat ?? so.slot, roster = so.list();
  const sig = `${g.inv.rev}|${seat}|${roster.map((q) => `${q.slot}:${q.name}:${q.sk}`).join(',')}`;
  if (sig === w.sideSig) return;
  w.sideSig = sig;
  drawSkills(e, skillsModel(g.inv, g.stats, roster, seat, so.slot), (op) => { w.op(op); }, (s) => { w.skillSeat = s; w.drawSide(); });
}

MIDS.guide = guide;
PAGES.codex = known;
// by the names names.json gives them (`ui:states`, `ui:skills`)
SIDES.states = { name: 'States', draw: (w, e) => drawStates(e, statesModel({ buffs: w.g.stats.buffs, rpg: w.g.rpg })) };
SIDES.skills = { name: 'Practice', draw: practice };
