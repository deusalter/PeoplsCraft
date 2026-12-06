// Holding a great stone (docs/rpg/DESIGN.md 11.3): the numbers of the sitter, the charge, the night and growth.

/** The stones that can be held, by the kind of the eight: half the stride between two stones of that kind. */
export const REACH: Readonly<Record<number, number>> = { 1: 112, 2: 144, 3: 176, 5: 192, 7: 208, 8: 240 };
export const HOLDABLE = [1, 2, 3, 5, 7, 8] as const;
/** The strength of each charge: great remains by the kind they came from, and the Sealed Jar. */
export const CHARGE: Readonly<Record<string, number>> = {
  heartroot: 1, scorched_core: 2, warden_sigil: 3, queen_spore: 4, storm_plume: 5, prism_heart: 6, eclipse_ember: 7, cairn_heart: 8, lees_jar: 6,
};
/** The great remains in the order of their strength, the weakest that holds a stone first. */
export const CHARGE_ORDER = ['heartroot', 'scorched_core', 'warden_sigil', 'queen_spore', 'storm_plume', 'prism_heart', 'eclipse_ember', 'cairn_heart'] as const;
/** Seconds between two packs at an active road. */
export const ROAD_EVERY = 24;
/** The most a road with nobody near holds as a count. */
export const PENDING_MAX = 12;
export const HAND = { start: 100, base: 0.08, perN: 0.01, perPress: 0.02, perNear: 0.5 } as const;
/** Experience for each player at first light: `base + perN * n`, by the stone, never the charge. */
export const PAY = { base: 200, perN: 150 } as const;
/** Kills of the draw that pay a player who was not within the reach at first light. */
export const DRAW_KILLS = 5;
export const GROW_MAX = 4;
/** The spawn weight lost per step of growth near the altars of the grown kind. */
export const GROW_QUIET = 0.2;
export const SITTER_GONE_DAYS = 8;
/** A sitter's body: the townsfolk's life and armour. */
export const SITTER = { life: 250, armour: 10 } as const;
/** The clock of the evening (the sitters seated, the charge window open) and of the asking. */
export const EVENING = 0.4, ASK_FROM = 0.02;
/** A road's pack comes up as bodies when a player is within this of the road point, 2 to 6 strides outside the edge. */
export const ROAD_NEAR = 64;
/** Feeders this close outside the edge press on the hand; creatures this close to the sitter count `c`. */
export const PRESS_R = 16, SITTER_NEAR = 3;
/** A sitter may be asked for a stone this far from their bed, and the asked point must be this close to its altar. */
export const SIT_FAR = 1000, SIT_SLACK = 16;
