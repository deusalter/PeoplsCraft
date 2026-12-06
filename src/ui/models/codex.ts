// Known, the bestiary and the codex (plan D): every subject the crew has a step of, made from the shared flags alone,
// with an older animal's site, sort and whether the crew has killed it (docs/ui/WIRING.md 3.3).
import type { RpgMirror } from '../../client/rpg';
import { hasText, tx } from '../../core/text';
import { CODEX_NAMES, SUBJECTS, type Step, cxFlag } from '../../data/codex';
import { MOBS } from '../../data/mobs';
import { RETURN_DAYS } from '../../sim/elders';
import { beastNotes } from './states';

export interface StepView { step: Step; head: string; text: string | null }
/** What the bestiary says of an older animal beyond its two steps: where it is found (the site kind's key, worded by the
 *  screen), its sort, the day the crew killed one of its sort (first sort) or the days until one is back (second sort),
 *  and the item key of its raw remains. */
export interface ElderView { sort: 1 | 2; site: string; killedDay: number | null; backIn: number | null; remains: string }
/** `notes`: below a creature's steps once its kill is known, the lines of its kinds of harm (docs/rpg/DESIGN.md 2.11). */
export interface SubjectView { key: string; name: string; list: 'beast' | 'codex' | 'elder'; steps: StepView[]; notes: string[]; elder: ElderView | null }
export interface ListView { name: string | null; subjects: SubjectView[] }
export interface CodexModel { title: string; lists: ListView[]; none: string }

/** The heading over a step: who says it (D.1). */
const stepHead = (list: 'beast' | 'codex', s: Step): string => tx('win:codex.' + (list === 'beast' && s === 'said' ? 'said' : s));

/** The older animal's own line of the bestiary: its kill as the `elders` mirror holds it, on the day `clock` names. */
function elderOf(key: string, rpg: RpgMirror | null, clock: number): ElderView | null {
  const e = MOBS.get(key)?.elder;
  if (!e) return null;
  // the mirror keys a killed site `<animal>@<place>`, with the day of the kill
  let day: number | null = null;
  for (const [site, d] of rpg?.elders ?? []) if (site.startsWith(key + '@') && (day === null || d > day)) day = d;
  const back = day === null || e.sort === 1 ? null : Math.max(0, RETURN_DAYS - (Math.floor(clock) - day));
  return { sort: e.sort, site: e.sites[0], killedDay: day, backIn: back, remains: e.remains };
}

/** What the crew knows, as the flags have it: every subject with an open step, each step's text or the line that stands
 *  in place of one not open yet. The bestiary is the first list, older animals among its creatures; the codex the second. */
export function codexModel(flags: ReadonlySet<string>, rpg: RpgMirror | null = null, clock = 0): CodexModel {
  const lists: ListView[] = [{ name: CODEX_NAMES.bestiary, subjects: [] }, { name: null, subjects: [] }];
  for (const s of SUBJECTS) {
    if (!s.steps.some((st) => flags.has(cxFlag(s.key, st)))) continue;
    const steps = s.steps.map((st) => ({ step: st, head: stepHead(s.list, st), text: flags.has(cxFlag(s.key, st)) && hasText(s.text(st)) ? tx(s.text(st)) : null }));
    const notes = s.list === 'beast' && flags.has(cxFlag(s.key, 'kill')) ? beastNotes(s.key) : [];
    const elder = s.list === 'beast' ? elderOf(s.key, rpg, clock) : null;
    lists[s.list === 'beast' ? 0 : 1].subjects.push({ key: s.key, name: s.name, list: elder ? 'elder' : s.list, steps, notes, elder });
  }
  return { title: CODEX_NAMES.codex, lists, none: tx('win:codex.none') };
}
