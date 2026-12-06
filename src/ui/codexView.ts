// uilint: pending books
// The two pages of what the crew has (plan D and E): Known, the bestiary and the codex, and the Guide, the journal of
// tasks. Each page is a model, made from the shared flags alone, and a drawing of it; a later pass that draws every
// window anew replaces only the drawing.
import { hasText, tx } from '../core/text';
import { CODEX_NAMES, SUBJECTS, type Step, cxFlag } from '../data/codex';
import { NPCS } from '../data/npcs';
import { QUESTS } from '../data/quests';
import { el } from './web/el';
import type { RpgMirror } from '../client/rpg';
import type { Inventory } from '../sim/inventory';
import { type AskedRow, NONE_YET, asksModel, carryLine } from './models/asks';
import { stonesTonight } from './models/stones';
import { type PeopleView, standingModel } from './models/standing';
import { beastNotes } from './models/states';
/** The journal's second list (names.json `ui:asked`). */
const ASKED = 'Asked';

// ---- Known ----
export interface StepView { step: Step; head: string; text: string | null }
/** `notes`: below a creature's steps once its kill is known, the lines of its kinds of harm (docs/rpg/DESIGN.md 2.11). */
export interface SubjectView { key: string; name: string; steps: StepView[]; notes: string[] }
export interface ListView { name: string | null; subjects: SubjectView[] }
export interface CodexModel { title: string; lists: ListView[]; none: string }

/** The heading over a step: who says it (D.1). */
const stepHead = (list: 'beast' | 'codex', s: Step): string => tx('win:codex.' + (list === 'beast' && s === 'said' ? 'said' : s));

/** What the crew knows, as the flags have it: every subject with an open step, each step's text or the line that stands
 *  in place of one not open yet. */
export function codexModel(flags: ReadonlySet<string>): CodexModel {
  const lists: ListView[] = [{ name: CODEX_NAMES.bestiary, subjects: [] }, { name: null, subjects: [] }];
  for (const s of SUBJECTS) {
    if (!s.steps.some((st) => flags.has(cxFlag(s.key, st)))) continue;
    const steps = s.steps.map((st) => ({ step: st, head: stepHead(s.list, st), text: flags.has(cxFlag(s.key, st)) && hasText(s.text(st)) ? tx(s.text(st)) : null }));
    const notes = s.list === 'beast' && flags.has(cxFlag(s.key, 'kill')) ? beastNotes(s.key) : [];
    lists[s.list === 'beast' ? 0 : 1].subjects.push({ key: s.key, name: s.name, steps, notes });
  }
  return { title: CODEX_NAMES.codex, lists, none: tx('win:codex.none') };
}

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

// ---- the Guide ----
export interface TaskView { key: string; title: string; how: string; said: string | null; state: 'done' | 'cur' | 'todo' }
export interface ChapterView { title: string; tasks: TaskView[] }
/** `asked`: what householders ask (docs/rpg/DESIGN.md 5.9, part 6); `tonight`: the stones held tonight, drawn above it (11.9, part 10). */
export interface JournalModel {
  title: string; chapters: ChapterView[]; saidHead: string; asked: AskedRow[]; tonight: { stone: string; sitter: string }[];
  /** The Standing tab: the two peoples (docs/rpg/DESIGN.md 6.10, part 5). */
  standing: PeopleView[];
}

/** The tasks by chapter, each with its three lines (E.1): the telling only while a householder is housed. */
export function journalModel(index: number, flags: ReadonlySet<string>, rpg: RpgMirror | null = null, inv: Inventory | null = null): JournalModel {
  const told = NPCS.some((n) => n.key !== 'deserter' && flags.has('npc:' + n.key)), chapters: ChapterView[] = [];
  QUESTS.forEach((q, i) => {
    let c = chapters[chapters.length - 1];
    if (!c || c.title !== q.chapter) chapters.push((c = { title: q.chapter, tasks: [] }));
    const said = 'task.said:' + q.key;
    c.tasks.push({ key: q.key, title: q.title, how: q.hint, said: told && hasText(said) ? tx(said) : null, state: i < index ? 'done' : i === index ? 'cur' : 'todo' });
  });
  // the tasks householders ask of a crew come with standing (step 5): the list is there and empty
  return { title: tx('win:guide'), chapters, saidHead: tx('win:journal.said'), asked: rpg && inv ? asksModel(rpg, inv) : [], tonight: rpg ? stonesTonight(rpg) : [], standing: rpg ? standingModel(rpg, flags) : [] };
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
