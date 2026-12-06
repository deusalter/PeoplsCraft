// uilint: pending books
// The two pages of what the crew has (plan D and E): Known, the bestiary and the codex, and the Guide, the journal of
// tasks. Each page is a model, made from the shared flags alone, and a drawing of it; a later pass that draws every
// window anew replaces only the drawing.
import { tx } from '../core/text';
import { el } from './web/el';
import { NONE_YET, carryLine } from './models/asks';
import type { PeopleView } from './models/standing';
/** The journal's second list (names.json `ui:asked`). */
const ASKED = 'Asked';

import { type CodexModel, codexModel } from './models/codex';
import { type JournalModel, journalModel } from './models/journal';
export { codexModel, journalModel };

/** Draw the page into `root`: the subjects in a column, the chosen one's steps beside it. */
export function drawCodex(root: HTMLElement, m: CodexModel, sel: string | null, choose: (key: string) => void): void {
  const body = el('div', 'cx', root), list = el('div', 'cxlist scroll', body), page = el('div', 'cxpage scroll', body);
  const all = m.lists.flatMap((l) => l.subjects);
  if (!all.length) { el('div', 'cxnone', page, m.none); return; }
  const cur = all.find((s) => s.key === sel) ?? all[0];
  for (const l of m.lists) {
    if (!l.subjects.length) continue;
    el('div', 'ttl', list, l.name ?? '').classList.toggle('blank', !l.name);
    for (const s of l.subjects) {
      const r = el('div', 'cxrow' + (s === cur ? ' on' : ''), list, s.name);
      r.dataset.cx = s.key;
    }
  }
  list.onmousedown = (e) => { const r = (e.target as HTMLElement).closest('[data-cx]') as HTMLElement | null; if (r) choose(r.dataset.cx!); };
  el('div', 'cxname', page, cur.name);
  for (const st of cur.steps) {
    el('div', 'cxhead', page, st.head);
    el('div', st.text === null ? 'cxtext closed' : 'cxtext', page, st.text ?? tx('win:codex.closed'));
  }
  for (const n of cur.notes) el('div', 'cxtext', page, n);
  requestAnimationFrame(() => list.querySelector('.on')?.scrollIntoView({ block: 'nearest' }));
}

/** Draw the journal's Standing tab into `root`: each people, the notches as segments, what moves them and what each opens. */
export function drawStanding(root: HTMLElement, l: readonly PeopleView[]): void {
  const sc = el('div', 'scroll jr', root);
  for (const v of l) {
    el('div', 'jrch', sc, v.name);
    el('small', 'jrsaid', sc, v.holds);
    const segs = el('div', 'wrow', sc); segs.style.cssText = 'gap:2px;margin:4px 0';
    for (let i = 0; i < v.notches; i++) {
      const s = el('div', '', segs);
      s.style.cssText = `width:28px;height:8px;border:1px solid #6b6252;background:${i < v.notch ? '#c9a55a' : i === v.notch ? `linear-gradient(90deg,#8a7442 ${Math.round(v.toward * 100)}%,#2a2620 0)` : '#2a2620'}`;
    }
    for (const r of v.rises) el('div', 'qrow done', sc, r);
    for (const f of v.falls) el('div', 'qrow todo', sc, f);
    for (const o of v.opens) el('div', 'qrow ' + (o.open ? 'done' : 'todo'), sc, o.text);
  }
}
/** Draw the journal into `root`. The chosen task (the current one at first) shows its three lines; a task not reached
 *  shows its title alone. */
export function drawJournal(root: HTMLElement, m: JournalModel, sel: string | null, choose: (key: string) => void): void {
  const sc = el('div', 'scroll jr', root);
  for (const t of m.tonight.slice(0, 2)) el('div', 'jrch', sc, `${t.stone}, ${t.sitter}`);
  el('div', 'jrch', sc, ASKED);
  if (!m.asked.length) el('div', 'qrow todo', sc, NONE_YET());
  for (const a of m.asked) {
    const r = el('div', 'qrow ' + (a.state === 'open' ? 'cur' : 'done'), sc, `${a.asker}: ${a.title}`);
    el('small', '', r, a.said);
    for (const c of a.carry) el('small', '', r, carryLine(a, c));
    el('small', 'jrsaid', r, a.line ? `${a.pay}. ${a.line}` : a.pay);
  }
  const cur = sel ?? m.chapters.flatMap((c) => c.tasks).find((t) => t.state === 'cur')?.key ?? null;
  for (const c of m.chapters) {
    el('div', 'jrch', sc, c.title);
    for (const t of c.tasks) {
      // the mark of a done, current or later row is drawn by the stylesheet from its class
      const r = el('div', 'qrow ' + t.state + (t.key === cur ? ' sel' : ''), sc, t.title);
      if (t.state !== 'todo') r.dataset.task = t.key;
      if (t.key !== cur || t.state === 'todo') continue;
      el('small', '', r, t.how);
      if (t.said) { el('small', 'jrhead', r, m.saidHead); el('small', 'jrsaid', r, t.said); }
    }
  }
  sc.onmousedown = (e) => { const r = (e.target as HTMLElement).closest('[data-task]') as HTMLElement | null; if (r) choose(r.dataset.task!); };
  requestAnimationFrame(() => sc.querySelector('.sel, .cur')?.scrollIntoView({ block: 'center' }));
}
