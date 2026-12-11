// Hero Build, Combat Stats, Active Flasks, Sanctuary Trophy Auras & Crucible Trials spread inside the Journal's Crew section.
// Pure kit layout: carries no prose of its own, reads every word from the view, and uses only the 49 named palette tones.
import { SMALL } from '../../font/face';
import { centreX, measure } from '../../font/measure';
import { box, cut } from '../../font/wrap';
import type { Node } from '../../node';
import type { Colour } from '../../palette';
import { PAGE_BOTTOM, PAGE_TEXT, pageHeading, pageRow } from '../../parts/book';
import { channel } from '../../parts/gauges';
import { paintSlot } from '../../parts/slot';
import { smallPill } from './recipes';

export type TrialGradeBadge = 'S' | 'A' | 'B' | 'C' | null;

export interface LoadoutFlaskChipView {
  key: string;
  tag: string;
  name: string;
  accent: Colour;
  active: boolean;
  timeText: string;
}

export interface LoadoutTrialRowView {
  key: string;
  name: string;
  bossRush: boolean;
  cleared: boolean;
  grade: TrialGradeBadge;
  clearsText: string;
  accent: Colour;
}

export interface LoadoutRelicSlotView {
  slot: number;
  key: string;
  name: string;
  rarity: number;
}

export interface LoadoutSpreadWords {
  title: string;
  crewTab: string;
  buildTab: string;
  presetsTab?: string;
  milestonesTab?: string;
  noWeapon: string;
  noArmor: string;
  noWing: string;
  noRelics: string;
  relicsHead: string;
  statsHead: string;
  flasksHead: string;
  trophiesHead: string;
  noTrophies: string;
  trialsHead: string;
  atkLabel: string;
  defLabel: string;
  critLabel: string;
  spdLabel: string;
  resLabel: string;
  hpLabel: string;
  levelTag: string;
}

export interface LoadoutSpreadView {
  weapon: { key: string; name: string; temperTag: string; temperLevel: number; subLine: string } | null;
  armor: { iconKey: string | null; name: string; countText: string; active: boolean; bonusLine: string };
  wing: { key: string; name: string; tierTag: string; subLine: string } | null;
  relics: LoadoutRelicSlotView[];
  relicIdx: number;
  onRelic(i: number): void;
  stats: { atk: string; def: string; crit: string; spd: string; res: string; hp: string; levelText: string };
  flasks: LoadoutFlaskChipView[];
  flaskTally: string;
  trophies: { count: number; total: number; tallyText: string; auraSummary: string; hasAuras: boolean };
  trials: { rows: LoadoutTrialRowView[]; tallyText: string; selectedIdx: number; onTrial(i: number): void };
  words: LoadoutSpreadWords;
  onCrewMode(): void;
  onPresetsMode?(): void;
  onMilestonesMode?(): void;
}

const PW = PAGE_TEXT.w;
const PAGE_FOOT = PAGE_BOTTOM - PAGE_TEXT.top;
const RELIC_SLOTS = 5;

const RARITY_ACCENTS: readonly Colour[] = [
  'clay.sh',
  'growth',
  'arm',
  'violet.lt',
  'ember',
  'rose.lt',
  'ember.hi',
];

function rule(y: number): Node {
  return { x: 0, y, w: PW, h: 1, paint: (s) => s.fill(0, 0, PW, 1, 'clay.sh') };
}

function temperTone(level: number): Colour {
  if (level >= 5) return 'ember.dk';
  if (level === 4) return 'violet.dk';
  if (level === 3) return 'cyan.dk';
  if (level === 2) return 'ember.dk';
  return 'ink.faded';
}

function gradeTone(grade: TrialGradeBadge): Colour {
  if (grade === 'S') return 'rose.lt';
  if (grade === 'A') return 'ember.hi';
  if (grade === 'B') return 'cyan.lt';
  if (grade === 'C') return 'ember.lt';
  return 'ink.faded';
}

/** Build the left and right page nodes (each 126 x 148) for the Hero Build, Flasks, Trophy Auras & Crucible Trials spread. */
/** Truncate text for SMALL font using pure ASCII `...` (SMALL has no Unicode ellipsis glyph). */
function cutSmall(text: string, maxW: number): string {
  if (measure(text, SMALL) <= maxW) return text;
  const dots = '...';
  const dotsW = measure(dots, SMALL);
  let out = text;
  while (out.length > 0 && measure(out.trimEnd(), SMALL) + dotsW > maxW) out = out.slice(0, -1);
  return out.trimEnd().replace(/[,;:\s]+$/, '') + dots;
}

/** Wrap text for SMALL font without emitting Unicode ellipsis tofu on the final line. */
function smallLines(text: string, maxW: number, maxLines: number): { text: string; y: number }[] {
  const raw = box(text, maxW, maxLines, SMALL).lines;
  return raw.map((l) => ({
    y: l.y,
    text: l.text.endsWith('…') ? cutSmall(l.text.slice(0, -1), maxW) : l.text,
  }));
}

export function loadoutPages(v: LoadoutSpreadView): { left: Node[]; right: Node[] } {
  const w = v.words;
  const relics = v.relics.slice(0, RELIC_SLOTS);
  const selRelicIdx = relics.length ? Math.max(0, Math.min(relics.length - 1, v.relicIdx)) : -1;
  const selRelic = selRelicIdx >= 0 ? relics[selRelicIdx] : null;

  // ---- Left Page (126 x 148): Hero Build Overview & Core Combat Stats ----
  const left: Node[] = v.onMilestonesMode && w.milestonesTab && v.onPresetsMode && w.presetsTab
    ? [
      smallPill('bld.mode.crew', 0, 0, 26, cutSmall(w.crewTab, 22), false, () => v.onCrewMode()),
      smallPill('bld.mode.build', 28, 0, 27, cutSmall(w.buildTab, 23), true, () => {}),
      smallPill('bld.mode.presets', 57, 0, 34, cutSmall(w.presetsTab, 30), false, () => v.onPresetsMode?.()),
      smallPill('bld.mode.milestones', 93, 0, 33, cutSmall(w.milestonesTab, 29), false, () => v.onMilestonesMode?.()),
    ]
    : v.onMilestonesMode && w.milestonesTab
      ? [
        smallPill('bld.mode.crew', 0, 0, 38, cutSmall(w.crewTab, 34), false, () => v.onCrewMode()),
        smallPill('bld.mode.build', 40, 0, 40, cutSmall(w.buildTab, 36), true, () => {}),
        smallPill('bld.mode.milestones', 82, 0, 44, cutSmall(w.milestonesTab, 40), false, () => v.onMilestonesMode?.()),
      ]
      : [
        pageHeading({ x: 0, y: 0, w: 88, text: cut(w.title, 88) }),
        smallPill('bld.mode.crew', 90, 0, 36, w.crewTab, false, () => v.onCrewMode()),
      ];

  // Weapon row (y = 14..32, h = 18)
  const wpn = v.weapon;
  const wpnName = wpn ? wpn.name : w.noWeapon;
  const wpnTag = wpn && wpn.temperLevel > 0 ? wpn.temperTag : '';
  const wpnTagW = wpnTag ? measure(wpnTag, SMALL) : 0;
  const wpnNameMax = Math.max(16, 105 - (wpnTagW ? wpnTagW + 4 : 0));
  const wpnSub = wpn ? cutSmall(wpn.subLine, 105) : '';
  left.push({
    id: 'bld.weapon',
    x: 0, y: 14, w: PW, h: 18,
    read: { text: wpnTag ? `${wpnName} ${wpnTag}` : wpnName },
    paint: (g, live) => {
      paintSlot(g, {
        ramp: 'clay',
        stack: wpn ? { icon: wpn.key, n: 1 } : null,
        silhouette: wpn ? undefined : 'body',
      }, live);
      g.text(cut(wpnName, wpnNameMax), 21, 0, wpn ? 'ink' : 'ink.faded');
      if (wpnTag) g.text(wpnTag, PW - wpnTagW, 2, temperTone(wpn!.temperLevel), false, SMALL);
      if (wpnSub) g.text(wpnSub, 21, 11, wpn && wpn.temperLevel >= 5 ? 'ember.dk' : 'ink.faded', false, SMALL);
    },
  });

  // Armor Set row (y = 35..53, h = 18)
  const arm = v.armor;
  const armName = arm.name || w.noArmor;
  const armCntW = arm.countText ? measure(arm.countText, SMALL) : 0;
  const armNameMax = Math.max(16, 105 - (armCntW ? armCntW + 4 : 0));
  const armBonus = cutSmall(arm.bonusLine, 105);
  left.push({
    id: 'bld.armor',
    x: 0, y: 35, w: PW, h: 18,
    read: { text: arm.countText ? `${armName} ${arm.countText}` : armName },
    paint: (g, live) => {
      paintSlot(g, {
        ramp: 'clay',
        stack: arm.iconKey ? { icon: arm.iconKey, n: 1 } : null,
        silhouette: arm.iconKey ? undefined : 'body',
      }, live);
      g.text(cut(armName, armNameMax), 21, 0, arm.iconKey || arm.active ? 'ink' : 'ink.faded');
      if (arm.countText) g.text(arm.countText, PW - armCntW, 2, arm.active ? 'growth.dk' : 'ink.faded', false, SMALL);
      if (armBonus) g.text(armBonus, 21, 11, arm.active ? 'growth.dk' : 'ink.faded', false, SMALL);
    },
  });

  // Wing Tier row (y = 56..74, h = 18)
  const wing = v.wing;
  const wingName = wing ? wing.name : w.noWing;
  const wingTag = wing ? wing.tierTag : '';
  const wingTagW = wingTag ? measure(wingTag, SMALL) : 0;
  const wingNameMax = Math.max(16, 105 - (wingTagW ? wingTagW + 4 : 0));
  const wingSub = wing ? cutSmall(wing.subLine, 105) : '';
  left.push({
    id: 'bld.wing',
    x: 0, y: 56, w: PW, h: 18,
    read: { text: wingTag ? `${wingName} ${wingTag}` : wingName },
    paint: (g, live) => {
      paintSlot(g, {
        ramp: 'clay',
        stack: wing ? { icon: wing.key, n: 1 } : null,
        silhouette: wing ? undefined : 'trinket',
      }, live);
      g.text(cut(wingName, wingNameMax), 21, 0, wing ? 'ink' : 'ink.faded');
      if (wingTag) g.text(wingTag, PW - wingTagW, 2, 'arm.dk', false, SMALL);
      if (wingSub) g.text(wingSub, 21, 11, 'ink.faded', false, SMALL);
    },
  });

  // Equipped Relics header (y = 77..85, h = 8)
  const relicTally = `${relics.length}/${RELIC_SLOTS}`;
  const relicTallyW = measure(relicTally, SMALL);
  left.push({
    x: 0, y: 77, w: PW, h: 8,
    read: { text: `${w.relicsHead} ${relicTally}` },
    paint: (g) => {
      g.text(cut(w.relicsHead, PW - relicTallyW - 4, SMALL), 0, 1, 'ink.faded', false, SMALL);
      g.text(relicTally, PW - relicTallyW, 1, relics.length > 0 ? 'ink' : 'ink.faded', false, SMALL);
    },
  });

  // 5 clickable 12x12 mini relic frames (y = 86..98)
  for (let i = 0; i < RELIC_SLOTS; i++) {
    const rel = relics[i] ?? null;
    const chosen = rel !== null && i === selRelicIdx;
    const accent = rel ? RARITY_ACCENTS[Math.max(0, Math.min(RARITY_ACCENTS.length - 1, rel.rarity))] : 'clay.sh';
    left.push({
      id: `bld.relic.${i}`,
      x: i * 14, y: 86, w: 12, h: 12,
      takes: true, focus: rel !== null,
      read: { label: rel ? rel.name : w.noRelics, on: chosen },
      tip: rel ? (live) => (live.hover ? { lines: [{ text: rel.name, c: 'salt' }], delay: 0.3 } : null) : undefined,
      on: rel ? { click: () => v.onRelic(i) } : undefined,
      paint: (g, live) => {
        if (!rel) {
          g.fill(0, 0, 12, 12, 'clay.sh');
          g.fill(1, 1, 10, 10, 'clay.face');
          g.fill(5, 5, 2, 2, 'clay.sh');
          return;
        }
        const border: Colour = live.focus && !live.hover ? 'salt' : chosen ? 'ember.dk' : 'root.0';
        g.fill(0, 0, 12, 12, border);
        g.fill(1, 1, 10, 10, chosen || live.hover ? 'clay.lt' : 'clay.face');
        g.fill(5, 3, 2, 6, accent);
        g.fill(3, 5, 6, 2, accent);
        g.fill(5, 5, 2, 2, 'salt');
        g.clip(1, 1, 10, 10);
        g.icon(rel.key, -2, -2);
        g.unclip();
        g.fill(1, 1, 2, 2, accent);
      },
    });
  }

  // Selected relic name (x = 71..126, y = 86..98)
  const relText = selRelic ? selRelic.name : w.noRelics;
  const relLines = smallLines(relText, 55, 2);
  left.push({
    x: 71, y: 86, w: 55, h: 12,
    read: { text: relText },
    paint: (g) => {
      const yOff = relLines.length === 1 ? 3 : 0;
      const c: Colour = selRelic ? 'ink' : 'ink.faded';
      for (const l of relLines) g.text(l.text, 0, yOff + l.y, c, false, SMALL);
    },
  });

  // Divider rule (y = 101)
  left.push(rule(101));

  // Core Combat Stats header (y = 104..112, h = 8)
  const lvW = measure(v.stats.levelText, SMALL);
  left.push({
    x: 0, y: 104, w: PW, h: 8,
    read: { text: `${w.statsHead} ${v.stats.levelText}` },
    paint: (g) => {
      g.text(cut(w.statsHead, PW - lvW - 4, SMALL), 0, 1, 'ink.faded', false, SMALL);
      g.text(v.stats.levelText, PW - lvW, 1, 'ink', false, SMALL);
    },
  });

  // 2 columns x 3 rows of Core Combat Stats (y = 114, 125, 136; h = 10 each -> bottom = 146 <= 148)
  const statRows: readonly (readonly [[string, string], [string, string]])[] = [
    [[w.atkLabel, v.stats.atk], [w.defLabel, v.stats.def]],
    [[w.critLabel, v.stats.crit], [w.spdLabel, v.stats.spd]],
    [[w.resLabel, v.stats.res], [w.hpLabel, v.stats.hp]],
  ];
  statRows.forEach(([colL, colR], r) => {
    const ry = 114 + r * 11;
    const tinted = r === 1;
    left.push({
      x: 0, y: ry, w: PW, h: 10,
      read: { text: `${colL[0]} ${colL[1]}, ${colR[0]} ${colR[1]}` },
      paint: (g) => {
        if (tinted) {
          g.fill(0, 0, 60, 10, 'clay.face');
          g.fill(66, 0, 60, 10, 'clay.face');
        }
        const drawCell = (ox: number, label: string, val: string) => {
          const lb = cut(label, 26, SMALL);
          const lbW = measure(lb, SMALL);
          g.text(lb, ox + 2, 2, 'ink.faded', false, SMALL);
          const valW = measure(val);
          if (lbW + valW + 6 <= 58) {
            g.text(val, ox + 58 - valW, 0, 'ink');
          } else {
            const sv = cut(val, Math.max(8, 56 - lbW), SMALL);
            g.text(sv, ox + 58 - measure(sv, SMALL), 2, 'ink', false, SMALL);
          }
        };
        drawCell(0, colL[0], colL[1]);
        drawCell(66, colR[0], colR[1]);
      },
    });
  });

  // ---- Right Page (126 x 148): Active Flasks + Sanctuary Trophy Auras + Crucible Trials ----
  const right: Node[] = [];
  const flasks = v.flasks.slice(0, 6);
  const anyFlask = flasks.some((f) => f.active);
  const fTallyW = measure(v.flaskTally);

  // Active Flasks header (y = 0..10)
  right.push({
    x: 0, y: 0, w: PW, h: 10,
    read: { text: `${w.flasksHead} ${v.flaskTally}` },
    paint: (g) => {
      g.text(cut(w.flasksHead, PW - fTallyW - 4), 0, 0, 'ink');
      g.text(v.flaskTally, PW - fTallyW, 0, anyFlask ? 'growth.dk' : 'ink.faded');
    },
  });

  // 6 Flask chips in 2 rows x 3 columns (w = 40, h = 10, x = col * 43, y = 11 + row * 12 -> bottom = 33)
  flasks.forEach((f, i) => {
    const col = i % 3;
    const row = Math.floor(i / 3);
    const fx = col * 43;
    const fy = 11 + row * 12;
    const timeStr = f.active ? f.timeText : '--';
    right.push({
      id: `bld.flask.${i}`,
      x: fx, y: fy, w: 40, h: 10,
      takes: true,
      read: { text: `${f.name}: ${timeStr}`, on: f.active },
      tip: (live) => (live.hover ? { lines: [{ text: f.active ? `${f.name} (${f.timeText})` : f.name, c: 'salt' }], delay: 0.3 } : null),
      paint: (g) => {
        if (f.active) {
          g.fill(0, 0, 40, 10, 'root.0');
          g.fill(1, 1, 38, 8, 'root.1');
          g.fill(1, 1, 2, 8, f.accent);
          const tw = measure(timeStr, SMALL);
          const maxTag = Math.max(8, 34 - tw - 2);
          g.text(cut(f.tag, maxTag, SMALL), 4, 2, 'salt', false, SMALL);
          g.text(timeStr, 38 - tw, 2, f.accent, false, SMALL);
        } else {
          g.fill(0, 0, 40, 10, 'clay.sh');
          g.fill(1, 1, 38, 8, 'clay.face');
          g.fill(1, 1, 2, 8, 'clay.sh');
          const tw = measure('--', SMALL);
          const maxTag = Math.max(8, 34 - tw - 2);
          g.text(cut(f.tag, maxTag, SMALL), 4, 2, 'ink.faded', false, SMALL);
          g.text('--', 38 - tw, 2, 'ink.faded', false, SMALL);
        }
      },
    });
  });

  // Divider rule (y = 35)
  right.push(rule(35));

  // Sanctuary Trophy Auras header (y = 37..47)
  const trpTallyW = measure(v.trophies.tallyText);
  right.push({
    x: 0, y: 37, w: PW, h: 10,
    read: { text: `${w.trophiesHead} ${v.trophies.tallyText}` },
    paint: (g) => {
      g.text(cut(w.trophiesHead, PW - trpTallyW - 4), 0, 0, 'ink');
      g.text(v.trophies.tallyText, PW - trpTallyW, 0, v.trophies.count > 0 ? 'growth.dk' : 'ink.faded');
    },
  });

  // Trophy aura progress channel (y = 48..55, h = 7)
  right.push(channel({
    x: 0, y: 48, len: PW,
    f: v.trophies.count / Math.max(1, v.trophies.total),
    ramp: 'clay',
    segments: v.trophies.total <= 13 ? v.trophies.total : undefined,
  }));

  // Compact 3-line SMALL wrapped aura summary (y = 56..75, h = 19)
  const auraText = v.trophies.hasAuras && v.trophies.auraSummary ? v.trophies.auraSummary : w.noTrophies;
  const auraLines = smallLines(auraText, PW, 3);
  const auraColor: Colour = v.trophies.hasAuras ? 'growth.dk' : 'ink.faded';
  right.push({
    x: 0, y: 56, w: PW, h: 19,
    read: { text: auraText },
    paint: (g) => {
      for (const l of auraLines) g.text(l.text, 0, l.y, auraColor, false, SMALL);
    },
  });

  // Divider rule (y = 77)
  right.push(rule(77));

  // Crucible Trials header (y = 79..89)
  const trialRows = v.trials.rows.slice(0, 5);
  const anyTrial = trialRows.some((t) => t.cleared);
  const trTallyW = measure(v.trials.tallyText);
  right.push({
    x: 0, y: 79, w: PW, h: 10,
    read: { text: `${w.trialsHead} ${v.trials.tallyText}` },
    paint: (g) => {
      g.text(cut(w.trialsHead, PW - trTallyW - 4), 0, 0, 'ink');
      g.text(v.trials.tallyText, PW - trTallyW, 0, anyTrial ? 'growth.dk' : 'ink.faded');
    },
  });

  // 5 Crucible Trial Scoreboard rows (y = 90..145, 5 x 11px = 55px <= PAGE_FOOT 148)
  const selTrial = trialRows.length ? Math.max(0, Math.min(trialRows.length - 1, v.trials.selectedIdx)) : 0;
  trialRows.forEach((tr, i) => {
    const ry = 90 + i * 11;
    if (ry + 11 > PAGE_FOOT) return;
    const clearsW = tr.clearsText ? measure(tr.clearsText, SMALL) : 0;
    const maxNameW = Math.max(12, (clearsW ? 110 - clearsW - 3 : 110) - 6);
    right.push(pageRow({
      id: `bld.trial.${i}`,
      x: 0, y: ry, w: PW, h: 11,
      chosen: i === selTrial,
      onChoose: () => v.trials.onTrial(i),
      paint: (g) => {
        g.fill(1, 2, 2, 7, tr.accent);
        g.text(cut(tr.name, maxNameW), 6, 1, tr.cleared ? 'ink' : 'ink.faded');
        if (tr.clearsText) g.text(tr.clearsText, 110 - clearsW, 3, 'ink.faded', false, SMALL);
        if (tr.cleared && tr.grade) {
          g.fill(113, 1, 12, 9, 'root.0');
          g.fill(114, 2, 10, 7, 'root.1');
          g.text(tr.grade, centreX(tr.grade, 113, 12, SMALL), 3, gradeTone(tr.grade), false, SMALL);
        } else {
          g.fill(113, 1, 12, 9, 'clay.sh');
          g.fill(114, 2, 10, 7, 'clay.face');
          g.text('-', centreX('-', 113, 12, SMALL), 3, 'ink.faded', false, SMALL);
        }
      },
    }));
  });

  return { left, right };
}
