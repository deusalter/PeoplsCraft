// The skill tree's mock on the kit page (section 6, Skill tree): the crew's jobs as the mock drew them, read through the
// view the game fills (books/skills.ts).
import { cut } from '../font/wrap';
import type { NodeState } from '../art/tree';
import type { Colour } from '../palette';
import { CREW } from '../sample/crew';
import { JOBS, TAKEN, TO_SPEND } from '../sample/skills';
import { type SkillNodeView, type SkillTreeView, skillsScreen } from './books/skills';
import { go } from './books-common';
import type { NamedScreen } from './index';


const SHAPE_SAYS: Record<string, string> = { square: 'a step anyone may take', cut: 'its own skill', spiked: 'a mark it ends in' };
const SHAPE_KIND: Record<string, string> = { square: 'Step', cut: 'Own skill', spiked: 'End mark' };
const taken: Record<number, Record<string, number>> = Object.fromEntries(Object.entries(TAKEN).map(([k, v]) => [k, { ...v }]));
const st = { toSpend: TO_SPEND };

function sampleTrees(seat: number, me: boolean): SkillTreeView[] {
  const t = taken[seat] ?? {};
  return JOBS.map((job) => ({
    key: job.key, name: job.name, icon: job.icon, links: job.links,
    nodes: job.nodes.map((n): SkillNodeView => {
      const rank = t[n.id] ?? 0;
      const near = job.links.some(([a, b]) => (a === n.id && (t[b] ?? 0) > 0) || (b === n.id && (t[a] ?? 0) > 0));
      const state: NodeState = rank > 0 ? 'earned' : n.col === 0 || near ? 'open' : 'locked';
      const needs = job.links.filter(([, b]) => b === n.id).map(([a]) => job.nodes.find((m) => m.id === a)!.name);
      const third = rank >= n.ranks ? { text: 'Full', c: 'growth.dk' as Colour }
        : state === 'locked' ? { text: `{cross} Needs ${needs.join(' or ')}`, c: 'blood.dk' as Colour }
        : me && st.toSpend <= 0 ? { text: '{cross} No points to spend', c: 'blood.dk' as Colour }
        : { text: needs.length ? `Needs: ${needs.join(' or ')}` : 'Needs nothing: a first step', c: 'ink.faded' as Colour };
      return {
        id: n.id, col: n.col, row: n.row, shape: n.shape, state, icon: n.icon, name: n.name, does: n.does, rank, max: n.ranks, gone: 0,
        kindRank: `${SHAPE_KIND[n.shape]}, ${rank} of ${n.ranks}`, third,
        tip: { lines: [
          { text: n.name, c: state === 'locked' ? 'root.4' : 'salt' }, { text: `${job.name}, ${SHAPE_SAYS[n.shape]}`, c: 'root.4' },
          { text: n.does, c: 'salt' }, { text: `Rank ${rank} of ${n.ranks}`, c: 'root.4' },
          ...(state === 'locked' ? [{ text: 'Take a step joined to it first', c: 'blood.lt' as const }] : []),
        ] },
        take: me && st.toSpend > 0 && state !== 'locked' && rank < n.ranks, keep: false, letgo: false,
      };
    }),
  }));
}

function sample(name: string, title: string, job: number, whose: number, chosen: string): NamedScreen {
  const s = { job, whose, chosen };
  return {
    name, title, world: true,
    build: (ui) => {
      const owner = CREW[s.whose], me = s.whose === 0;
      return skillsScreen({
        trees: sampleTrees(owner.seat, me), tree: s.job, whose: s.whose, chosen: s.chosen,
        crew: CREW.map((m) => ({ seat: m.seat, name: `${m.name}${m.seat === CREW[0].seat ? ' (you)' : ''}, level ${m.level}${m.online ? '' : ', away'}` })),
        head: me ? { text: `${st.toSpend} to spend`, c: 'growth.dk' } : { text: `${cut(owner.name, 90)} (read only)`, c: 'ink.faded' },
        words: { take: 'Take', keep: 'Take back', letgo: 'Let go' },
        onTree: (i) => { s.job = i; s.chosen = JOBS[i].nodes[0].id; ui.invalidate(); },
        onWhose: (i) => { s.whose = i; ui.invalidate(); },
        onChoose: (id) => { s.chosen = id; ui.invalidate(); },
        onTake: (id) => {
          const mine = (taken[CREW[0].seat] ??= {});
          const n = JOBS[s.job].nodes.find((x) => x.id === id)!;
          if (st.toSpend <= 0 || (mine[id] ?? 0) >= n.ranks || s.whose !== 0) { ui.cue('refuse'); return; }
          mine[id] = (mine[id] ?? 0) + 1;
          st.toSpend--;
          ui.cue('press');
          ui.invalidate();
        },
        onKeep: () => {}, onLetGo: () => {},
        onClose: () => go('hud'),
      }, ui);
    },
  };
}

export const SCREENS: NamedScreen[] = [
  sample('skills', 'Skill tree: melee, your own', 0, 0, 'melee.3'),
  sample('skills-friend', 'Skill tree: another of the crew, read only', 4, 7, 'cutter.11'),
];
