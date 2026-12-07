// The one palette of the world and the interface (docs/art/TEXTURES.md section 2): the kit's 49 colours, read from
// the kit's own table and never restated here, plus the nineteen world ramps. Tiles and item icons name steps from
// this table only. A world step written in italics in the direction is a kit colour taken into the ramp: it is an
// alias of that kit entry, not a second value.
import { COLOURS as KIT_COLOURS, HEX as KIT_HEX, type Colour } from '../../ui/kit/palette';

export const STEPS = ['hi', 'lt', 'face', 'sh', 'dk', 'pit'] as const;
export type Step = (typeof STEPS)[number];

/** The world ramps, light to dark. A value starting with '=' is a kit colour taken in. */
const WORLD = {
  turf: ['#f1f2dc', '#d5dcbc', '#b3bf9d', '#8e9c80', '#6b7a68', '#4b5752'],
  pine: ['#aecd8f', '#7ba66d', '#537f5b', '#365e4e', '#25413f', '#17292d'],
  sap: ['#eff3ba', '#cedd92', '#a6bf73', '#7d965c', '#576e49', '#394936'],
  blossom: ['#fae9ee', '#ebbfcb', '#d293a7', '#aa6d81', '#7a4b60', '#4c2f43'],
  snow: ['#f5f8fb', '#dfe8f1', '#c1d0e2', '#9aaec9', '#7186a8', '#4b5b82'],
  iron: ['#f3f5f7', '#d3d8df', '#a9b1bd', '#7c8594', '#545b6a', '=stone.pit'],
  gold: ['#fdf4c1', '#fbd97a', '#e2af50', '#ab7d37', '=gilt.dk', '#3c2c15'],
  lumen: ['#e9fffb', '#a6f1e9', '=cyan.lt', '#2ea4a6', '=cyan.dk', '#08333d'],
  cinder: ['#ffb27a', '#de6f3b', '#a7462b', '#6d2f25', '#44211f', '#261418'],
  umbra: ['#dccbff', '#aa8fe2', '#7c64b6', '#57468a', '#3b2f61', '#231c3b'],
  noct: ['#bdf2da', '#70cca9', '#3c9c85', '#256d66', '#174949', '#0e2b2f'],
  aether: ['#f2f8fe', '#bfdbf4', '#89b6e2', '#5d86bd', '#3f5b8c', '#2a3b60'],
  prism: ['#faf3f8', '#e6c9db', '#c99cb9', '#9b6d8d', '#6a4862', '#3f2b3d'],
  eclipse: ['#eadbff', '=violet.lt', '#8b5edf', '=violet.dk', '#3b2071', '#1f1340'],
  gloom: ['#aac6c8', '#7c9ea4', '#57797f', '#3c5760', '#293d48', '#192530'],
  rift: ['#f2f0f6', '#d6d1e2', '#b8b3c9', '#9089a4', '#68617c', '#433f55'],
  sky: ['#eafbf4', '#c5e8db', '#9fcabd', '#78a097', '#567470', '#384a4b'],
  brick: ['#e4a184', '#c16f54', '#9e5440', '#793f34', '#552d29', '=timber.pit'],
  straw: ['#f9eab3', '#e4cb84', '#c3a75f', '#967e48', '#675637', '#3f3427'],
} as const satisfies Record<string, readonly string[]>;
export type WorldRamp = keyof typeof WORLD;
export const WORLD_RAMPS = Object.keys(WORLD) as WorldRamp[];

/** Kit colours that no tile or icon may use (the interface keeps them for one use each). */
export const RESERVED: readonly Colour[] = ['blood.pit', 'grit.lt', 'grit.dk'];

/** Every kit ramp by its steps, light to dark, so a painter can say `clay.hi` for `salt`. */
const KIT_RAMPS: Record<string, Partial<Record<Step, Colour>>> = {
  root: { hi: 'root.4', lt: 'root.3', face: 'root.2', sh: 'root.1', dk: 'root.0' },
  clay: { hi: 'salt', lt: 'clay.lt', face: 'clay.face', sh: 'clay.sh', dk: 'clay.dk', pit: 'clay.pit' },
  timber: { hi: 'timber.hi', lt: 'timber.lt', face: 'timber.face', sh: 'timber.sh', dk: 'timber.dk', pit: 'timber.pit' },
  stone: { hi: 'stone.hi', lt: 'stone.lt', face: 'stone.face', sh: 'stone.sh', dk: 'stone.dk', pit: 'stone.pit' },
};

/** One entry of the table: its canonical name, its ramp and step (for counting steps of a ramp), and its colour. */
export interface Entry { name: string; ramp: string; rank: number; hex: string; rgb: readonly [number, number, number]; kit: boolean }

const rgbOf = (hex: string): [number, number, number] => {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};

/** Canonical entries: the 49 kit colours in the kit's order, then each new world step. */
export const ENTRIES: readonly Entry[] = (() => {
  const out: Entry[] = [];
  KIT_COLOURS.forEach((c, i) => {
    const dot = c.indexOf('.');
    const ramp = dot < 0 ? (c === 'salt' ? 'clay' : c) : c.slice(0, dot);
    out.push({ name: c, ramp, rank: -1, hex: KIT_HEX[i], rgb: rgbOf(KIT_HEX[i]), kit: true });
  });
  for (const r of WORLD_RAMPS) WORLD[r].forEach((v, s) => {
    if (!v.startsWith('=')) out.push({ name: `${r}.${STEPS[s]}`, ramp: r, rank: s, hex: v, rgb: rgbOf(v), kit: false });
  });
  return out;
})();

const BY_NAME = new Map<string, number>(ENTRIES.map((e, i) => [e.name, i]));
// Aliases: a world step that is a kit colour, and the step names of the kit's own ramps.
const ALIAS = new Map<string, number>();
for (const r of WORLD_RAMPS) WORLD[r].forEach((v, s) => {
  if (v.startsWith('=')) ALIAS.set(`${r}.${STEPS[s]}`, BY_NAME.get(v.slice(1))!);
});
for (const [r, steps] of Object.entries(KIT_RAMPS)) for (const [s, c] of Object.entries(steps)) {
  const n = `${r}.${s}`;
  if (!BY_NAME.has(n)) ALIAS.set(n, BY_NAME.get(c!)!);
}

/** The index of a palette name (canonical or alias) in ENTRIES, or undefined if the name is not in the palette. */
export function entryIndex(name: string): number | undefined { return BY_NAME.get(name) ?? ALIAS.get(name); }

/** The entry a palette name stands for; throws on a name outside the palette. */
export function entry(name: string): Entry {
  const i = entryIndex(name);
  if (i === undefined) throw new Error(`palette: no step ${name}`);
  return ENTRIES[i];
}

/** The ramp and step a name stands for, as the direction counts them (an alias counts in the ramp it was named in). */
export function rampOf(name: string): { ramp: string; step: number } {
  const dot = name.indexOf('.');
  if (dot > 0) {
    const r = name.slice(0, dot), s = STEPS.indexOf(name.slice(dot + 1) as Step);
    if (s >= 0) return { ramp: r, step: s };
  }
  const e = entry(name);
  for (const [r, steps] of Object.entries(KIT_RAMPS)) {
    const s = STEPS.findIndex((st) => steps[st] === e.name);
    if (s >= 0) return { ramp: r, step: s };
  }
  // Kit colours outside the slab ramps (ink, blood, ember, arm...): their ramp is the name before the dot.
  return { ramp: e.ramp, step: -1 };
}

/** Every step of a world ramp, light to dark, as names (aliases resolved to the kit name). */
export function worldRamp(r: WorldRamp): string[] {
  return WORLD[r].map((v, s) => (v.startsWith('=') ? v.slice(1) : `${r}.${STEPS[s]}`));
}

/** 0xrrggbb of a palette name. */
export function hexNum(name: string): number { return parseInt(entry(name).hex.slice(1), 16); }
