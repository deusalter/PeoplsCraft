// The mock's HUD: the sample crew and things as the HUD's view (hudview.ts lays it out). The HUD of section 6, laid out on the stage: each part keeps its distance from the stage's edge, its top or bottom,
// or its centre line, as the wireframe's third it stands in says. The HUD takes no pointer.
import { count } from '../../font/measure';
import type { Node, Ui } from '../../node';
import { type Colour, GRADES } from '../../palette';
import { TOAST_MOST } from '../../parts/notices';
import { type ChatLine, type CompassMark, type Member, nameTag, ping } from '../../parts/plates';
import { BODY_STATES } from '../../sample/states';
import { type CombatCalloutHud, type CombatCalloutKind, type HudView, type StateFrame, type WeatherHud, type WorldEventHud, chatBottom, chatWrap, hudParts, TRACKER_H, tracker } from './hudview';
import type { WeatherKind } from '../../../../data/weather';
import { CREW, SERVER, seat, strides } from '../../sample/crew';
import { type Stack, stackGrade, stackName, thing } from '../../sample/play-items';

/** The pick each ore of the sample needs, and the picks in the order of what they break. */
const ORE_NEEDS: Record<string, string> = { iron_ore: 'stone_pickaxe', gold_ore: 'iron_pickaxe', lumenite_ore: 'iron_pickaxe', cindrite_ore: 'lumenite_pickaxe' };
const PICKS = ['wood_pickaxe', 'stone_pickaxe', 'iron_pickaxe', 'lumenite_pickaxe'];

/**
 * The readout's second line for a block: the held pick's word when it will do, after a check, else the pick it needs
 * in blood after a cross.
 */
function oreLine(ore: string, held: string | null): { line: string; refusal: boolean; able: boolean } {
  const need = ORE_NEEDS[ore];
  if (!need) return { line: 'Breaks by hand', refusal: false, able: true };
  const have = held ? PICKS.indexOf(held) : -1;
  const name = (k: string) => thing(k).name.replace(/ Pick$/, ' pick');
  if (have >= PICKS.indexOf(need)) return { line: `${name(held!)} will do`, refusal: false, able: true };
  return { line: `Needs ${/^[AEIOUĀĪŪ]/.test(name(need)) ? 'an' : 'a'} ${name(need)}`, refusal: true, able: false };
}
import { STILL } from './common';

/** Everyone on the sample server who is here, from the one sample crew: seat 1 is the one who plays. */
export const PLAYERS: Member[] = CREW.filter((m) => m.online).map((m) => ({
  seat: m.seat, name: m.name, life: m.life, place: m.place, level: m.level, metres: strides(m), bars: m.bars, self: m.seat === 1,
}));

/** Everyone else who holds a seat, here or away: the HUD's crew lists them all, the away last and grey. */
const FRIENDS: Member[] = CREW.filter((m) => m.seat !== 1).map((m) => ({
  seat: m.seat, name: m.name, life: m.life, place: m.place, level: m.level, bars: m.bars, away: !m.online, worst: m.worst,
}));

export { SERVER };

export const CHAT: ChatLine[] = [
  { text: 'The bell is rung, and something pale comes up.' },
  { seat: 2, from: seat(2).name, text: 'on the north wall' },
  { seat: 3, from: seat(3).name, text: 'anyone got a salve' },
  { boss: 'Kankāl', text: 'turns, throwing pale matter in spirals.' },
  { seat: 8, from: seat(8).name, text: 'keep it off the brazier side, the floor there is cracked and I am not going down that hole again tonight' },
  { seat: 6, from: seat(6).name, text: 'coming from the Yavas with arrows' },
];

export interface HudOpts {
  /** A great feeder up: the boss bar and a world event's strip under it. */
  boss?: boolean;
  /**
   * What the crosshair is on, under the boss bars when they are up: one thing, named once, by the readout and by the prompt under
   * it. `use` is what E does to it, and no prompt is drawn when nothing can be done; `ore` is a block's key, and the
   * readout's second line is worked out from the tool in hand.
   */
  look?: { icon: string; name: string; line?: string; life?: number; use?: string; ore?: string; hostile?: boolean };
  /** A new arrival: the hotbar empty, every measure full, the Guide's first step, nobody near. */
  first?: boolean;
  /** The crew list is not drawn while chat is open or the roster is held. */
  crew?: boolean;
  /** Chat closed, with lines that came in the last 8 s; a still HUD has none, so it is drawn only when asked for. */
  chat?: boolean;
  /** Friends' tags and a ping in the world. */
  world?: boolean;
  /** The prompt under the crosshair; not drawn while chat is open. */
  prompt?: boolean;
  /** The Guide's step and the toasts; not drawn while the roster is held, which would cover half of them. */
  notices?: boolean;
  /**
   * The chat entry is open along the bottom. It stops 100 short of the stage's right edge, clear of the pickups and
   * "Saved", which therefore stay where they stand: lifted over a full-width entry, the corner jumped as chat opened.
   */
  entry?: boolean;
  /** Showcase all 6 endgame combat flasks + active debuff + regular buff alongside boss bar and combat gauge strip. */
  flasks?: boolean;
  /** Active dynamic world event HUD strip preset (`blood_eclipse`, `solar_flare`, `astral_convergence`), or false. */
  worldEvent?: WorldEventHud['id'] | false;
  /** Active biome weather chip preset, or false. */
  weather?: Exclude<WeatherKind, 'clear'> | false;
  /** Showcase boss posture / stagger break sub-bar and phase pill on the boss health bar. */
  bossPosture?: { posture: number; staggered?: boolean; phase?: number; phases?: number; domain?: boolean };
  /** Active combat callout chip preset (`parry`, `dodge`, `stagger`, `resonance`), or false. */
  combatCallout?: { kind: CombatCalloutKind; combo?: number; remaining?: number } | false;
}

const MOCK_CALLOUTS: Record<CombatCalloutKind, { label: string; shortLabel: string }> = {
  parry: { label: 'PARRY CLASH', shortLabel: 'PARRY' },
  dodge: { label: 'PERFECT DODGE', shortLabel: 'DODGE' },
  stagger: { label: 'STAGGER BREAK', shortLabel: 'BREAK' },
  resonance: { label: 'RESONANCE BURST', shortLabel: 'RESONANCE' },
};

const MOCK_WEATHERS: Record<Exclude<WeatherKind, 'clear'>, WeatherHud> = {
  rain: { kind: 'rain', label: 'Rain', shortLabel: 'Rain', intensity: 0.72, severe: false },
  storm: { kind: 'storm', label: 'Storm', shortLabel: 'Storm', intensity: 0.96, severe: true },
  blizzard: { kind: 'blizzard', label: 'Blizzard', shortLabel: 'Blizz', intensity: 0.92, severe: true },
  ashfall: { kind: 'ashfall', label: 'Ashfall', shortLabel: 'Ash', intensity: 0.85, severe: false },
  rift_squall: { kind: 'rift_squall', label: 'Rift Squall', shortLabel: 'Rift', intensity: 0.88, severe: true },
  dust_squall: { kind: 'dust_squall', label: 'Dust Squall', shortLabel: 'Dust', intensity: 0.86, severe: false },
  petal_drift: { kind: 'petal_drift', label: 'Petal Drift', shortLabel: 'Petal', intensity: 0.76, severe: false },
};

const MOCK_WORLD_EVENTS: Record<WorldEventHud['id'], WorldEventHud> = {
  blood_eclipse: { id: 'blood_eclipse', name: 'Blood-Eclipse Surge', progress: 0.35, remainingSec: 78, tag: '+16% Crit' },
  solar_flare: { id: 'solar_flare', name: 'Solar-Flare Tempest', progress: 0.48, remainingSec: 62, tag: '+35% Ember' },
  astral_convergence: { id: 'astral_convergence', name: 'Astral Convergence', progress: 0.28, remainingSec: 97, tag: '+75% Res' },
};

const FLASK_STATES: StateFrame[] = [
  { icon: 'spore_sac', good: false, seconds: 38, stacks: 2 },
  { icon: 'flask_crit', good: true, seconds: 7, accent: 'rose.lt', tag: 'CRT' },
  { icon: 'flask_resonance', good: true, seconds: 174, accent: 'violet.lt', tag: 'RES' },
  { icon: 'flask_gale', good: true, seconds: 175, accent: 'cyan.lt', tag: 'GAL' },
  { icon: 'flask_aegis', good: true, seconds: 176, accent: 'ember.lt', tag: 'AEG' },
  { icon: 'flask_starlight', good: true, seconds: 178, accent: 'arm.lt', tag: 'STR' },
  { icon: 'flask_voidward', good: true, seconds: 179, accent: 'violet.dk', tag: 'VOD' },
  { icon: 'loaf', good: true, seconds: 252 },
];

const BAR: (Stack | null)[] = [
  { key: 'iron_pickaxe', n: 1 }, { key: 'iron_sword', n: 1, mod: 'keen' }, { key: 'iron_bow', n: 1 }, { key: 'arrow', n: 64 },
  { key: 'torch', n: 41 }, { key: 'cooked_meat', n: 12 }, { key: 'salve', n: 5 }, { key: 'recall_stone', n: 1 }, { key: 'oak_planks', n: 48 },
];

export { TRACKER_H, chatBottom, chatWrap, tracker };

export function hud(ui: Ui, o: HudOpts): Node[] {
  const st = ui.layout.stage;
  const W = st.w, cx = Math.floor(W / 2);
  const L = (x: number) => st.x + x;
  const first = !!o.first;
  const marks: CompassMark[] = first ? [{ kind: 'guide', deg: 64 }] : [
    { kind: 'bed', deg: 200 }, { kind: 'guide', deg: 34 }, { kind: 'fell', deg: 302 },
    { kind: 'friend', seat: 2, deg: 8 }, { kind: 'friend', seat: 3, deg: 61 }, { kind: 'friend', seat: 6, deg: 338 }, { kind: 'friend', seat: 5, deg: 130 },
  ];
  const lk = o.look;
  const said = lk ? (lk.ore ? oreLine(lk.ore, first ? null : BAR[0]?.key ?? null) : { line: lk.line, refusal: false }) : null;
  const toasts: { frame: Colour; icon: string; title: string; line: string }[] = [
    { frame: 'blood' as Colour, icon: 'raid_skull', title: 'A Night raid comes', line: 'Hold the doors till dawn' },
    { frame: 'growth' as Colour, icon: 'ingot', title: 'Smelt iron', line: 'A step of the Guide' },
    { frame: GRADES[2].frame, icon: 'warden_bell', title: 'Kankāl Bell', line: 'Found in a Sealed Store' },
  ].slice(0, o.notices === false ? 0 : TOAST_MOST);
  const inHand = first ? null : BAR[0]!;
  const feed: [string, number][] = [['+3 Rubble, 12 held', 0], ['+1 Bone, 7 held', 0], ['+2 Shade Flesh, 6 held', 1], ['+1 Kankāl Bell', 2]];
  const world: Node[] = o.world && !first ? [
    nameTag({ cx: L(cx + 34), y: 150, name: seat(2).name, seat: 2, life: seat(2).life }),
    nameTag({ cx: L(cx + 84), y: 162, name: seat(3).name, seat: 3, life: seat(3).life }),
    nameTag({ cx: L(cx + 62), y: 128, name: 'Kammār' }),
    ping({ cx: L(cx + 24), y: 104, seat: 2, metres: 18 }),
  ] : [];
  const bars: HudView['bars'] = o.boss
    ? o.bossPosture
      ? [{
          name: o.bossPosture.domain
            ? (o.bossPosture.staggered ? 'Kāla-Nāsha, Void Sovereign' : 'Khanda-Candra, Cleft-Moon')
            : 'Kankāl',
          f: o.bossPosture.staggered ? 0.34 : 0.46,
          was: o.bossPosture.staggered ? 0.44 : 0.56,
          marks: [0.5],
          phase: o.bossPosture.phase ?? 1,
          phases: o.bossPosture.phases ?? 2,
          rage: (o.bossPosture.phase ?? 1) >= 1 ? 0.8 : 0,
          domain: o.bossPosture.domain,
          posture: o.bossPosture.posture,
          staggered: o.bossPosture.staggered,
          staggerLabel: 'BREAK',
        }]
      : o.flasks
        ? [{ name: 'Kankāl', f: 0.54, was: 0.64, marks: [0.66, 0.25], phase: 1, phases: 3, rage: 0.65 }]
        : [{ name: 'Kankāl', f: 0.62, was: 0.7, marks: [0.66, 0.25] }, { name: 'Night raid', f: 0.4, event: 'blood' }]
    : [];
  const v: HudView = {
    hidden: false,
    compass: { heading: 20, marks, night: { n: first ? 1 : 3, of: 8 } },
    bars,
    worldEvent: o.worldEvent ? MOCK_WORLD_EVENTS[o.worldEvent] : null,
    weather: o.weather ? MOCK_WEATHERS[o.weather] : null,
    combatCallout: o.combatCallout
      ? {
          kind: o.combatCallout.kind,
          label: MOCK_CALLOUTS[o.combatCallout.kind].label,
          shortLabel: MOCK_CALLOUTS[o.combatCallout.kind].shortLabel,
          remaining: o.combatCallout.remaining ?? 0.72,
          combo: o.combatCallout.combo ?? 1,
        } satisfies CombatCalloutHud
      : null,
    look: lk && said ? { icon: lk.icon, name: lk.name, life: lk.life, hostile: lk.hostile, use: o.prompt !== false ? lk.use : undefined, ...said } : null,
    prompt: null, sight: null,
    crew: o.crew !== false && !first ? FRIENDS : null,
    states: first ? [] : o.flasks ? FLASK_STATES : BODY_STATES.map((s) => ({ icon: s.icon, good: s.good, seconds: s.seconds })),
    tracker: o.notices === false
      ? null
      : first
        ? { step: 'Gather wood', have: '0 of 4' }
        : (o.worldEvent || o.bossPosture)
          ? { step: 'Act III: Claim Eclipse Seal', have: '2 of 4', progress: { frac: 0.5, act: 3 } }
          : { step: 'Smelt iron', have: '2 of 3' },
    toasts: first ? [] : toasts,
    banner: null,
    feed: first ? [] : feed.map(([t, g]) => ({ text: t, c: GRADES[g].dark })),
    saved: first ? null : 'Saved',
    chat: o.chat === true && !first ? CHAT : null,
    entry: !!o.entry,
    hit: 'none',
    held: inHand ? { text: stackName(inHand), c: GRADES[stackGrade(inHand)].dark } : null,
    defence: first ? '0' : '9', lees: first ? '0' : count(1240),
    life: { now: first ? 100 : 84, max: 100, mending: !first && !STILL },
    hunger: { now: first ? 20 : 9, max: 20 }, arm: { now: first ? 60 : 38, max: 60 },
    level: first ? null : '14', practice: first ? 0 : 320 / 900,
    hotbar: { chosen: 0, cells: first ? Array(9).fill(null) : BAR.map((s) => (s ? { icon: thing(s.key).icon, n: s.n } : null)), cooling: first ? [] : [undefined, undefined, undefined, undefined, undefined, undefined, 0.6, 0.3] },
    wash: { blow: 0, gate: 0, gold: false },
    mobility: o.flasks ? { wing: 0.72, dash: 0.45, res: 1.0, skill: 0.65, skillCd: 3.2, skillCount: 3, concerto: 0.84 } : null,
    marks: world,
  };
  return hudParts(ui, v);
}

/** The HUD as a screen: the world clear, nothing dimmed, nothing taking the pointer. */
export function hudScreen(ui: Ui, o: HudOpts, over: Node[] = []): Node {
  return { x: 0, y: 0, w: ui.w, h: ui.h, kids: [...hud(ui, o), ...over] };
}
