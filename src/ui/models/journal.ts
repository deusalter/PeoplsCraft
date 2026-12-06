// The journal (plan E): the Guide's tasks by chapter, what householders and the Marujan ask, the stones held tonight
// and the crew's standing with each people, made from the shared flags and mirrors alone.
import type { RpgMirror } from '../../client/rpg';
import { hasText, tx } from '../../core/text';
import { NPCS } from '../../data/npcs';
import { QUESTS } from '../../data/quests';
import type { Inventory } from '../../sim/inventory';
import { type AskedRow, asksModel } from './asks';
import { type PeopleView, standingModel } from './standing';
import { stonesTonight } from './stones';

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
