// The body other players are drawn with, in the box format of the creatures (see Part in data/mobs.ts):
// 1.8 blocks tall on a 32-unit grid, standing on y = 0 and facing +z. Its sleeve, bracer and hand are the
// colours of the arm the first-person view draws, so the arm a player sees is the arm others see.
// The head carries no face: the texture pass gives it one.
import type { Part } from './mobs';
import type { WingSpec } from './mobility';

/** One grid unit: the body is 32 of them tall. */
const U = 1.8 / 32;
const SHIRT = 0x4a6a82, HEM = 0x385468, SEAM = 0x5f849c, BRACER = 0x9a6b3c, STRAP = 0x5c3e22, SKIN = 0xdba27a, KNUCKLE = 0xc48e68;
const TROUSERS = 0x3e3a36, BOOT = 0x4e3420, HAIR = 0x3a2a1e;

/** Heights of the joints above the feet, and the arm's two halves. */
export const HIP = 12 * U, NECK = 12 * U, SHOULDER = 10.6 * U, UPPER = 6 * U, FORE = 6 * U;
/** From the right forearm's joint (the elbow) to the middle of the fist: where a held item sits. */
export const HAND: [number, number, number] = [0, -FORE + 1.2 * U, 0];

const leg = (side: number, tag: 'legA' | 'legB'): Part[] => [
  { s: [4 * U, 12 * U, 4 * U], p: [side * 2 * U, HIP, 0], o: [0, -6 * U, 0], c: TROUSERS, a: tag, t: 7 },
  { s: [4.3 * U, 2.6 * U, 4.6 * U], p: [side * 2 * U, HIP, 0], o: [0, -10.7 * U, 0.15 * U], c: BOOT, a: tag },
];
/** `side` -1 is the right arm (+z forward, so -x is the body's right), the one that holds things. */
const arm = (side: number, up: 'armA' | 'armB', fore: 'foreA' | 'foreB'): Part[] => {
  const n = up, x = side * 5.6 * U;
  return [
    { s: [3.6 * U, UPPER, 3.6 * U], p: [x, SHOULDER, 0], o: [0, -UPPER / 2 + 0.9 * U, 0], c: SHIRT, a: up, n, par: 'body' },
    { s: [0.9 * U, UPPER, 0.4 * U], p: [x, SHOULDER, 0], o: [0, -UPPER / 2 + 0.9 * U, 1.9 * U], c: SEAM, a: up, par: 'body' },
    { s: [3.4 * U, 2 * U, 3.4 * U], p: [0, -UPPER + 0.9 * U, 0], o: [0, -1 * U, 0], c: SHIRT, a: fore, n: fore, par: n },
    { s: [3.8 * U, 1.7 * U, 3.8 * U], p: [0, -UPPER + 0.9 * U, 0], o: [0, -2.6 * U, 0], c: BRACER, a: fore, par: n },
    { s: [3.9 * U, 0.5 * U, 3.9 * U], p: [0, -UPPER + 0.9 * U, 0], o: [0, -2.9 * U, 0], c: STRAP, a: fore, par: n },
    { s: [3.2 * U, 2.6 * U, 3.2 * U], p: [0, -UPPER + 0.9 * U, 0], o: [0, -4.75 * U, 0], c: SKIN, a: fore, par: n },
    { s: [3.25 * U, 0.6 * U, 1.2 * U], p: [0, -UPPER + 0.9 * U, 0], o: [0, -5.35 * U, 1.1 * U], c: KNUCKLE, a: fore, par: n },
  ];
};

/** Legs first, then the waist every upper part rides on (`body`: the lean of a sneak), the arms on it, the head on it. */
export const PLAYER_PARTS: Part[] = [
  ...leg(-1, 'legA'), ...leg(1, 'legB'),
  { s: [8 * U, 12 * U, 4 * U], p: [0, HIP, 0], o: [0, 6 * U, 0], c: SHIRT, a: 'body', n: 'body', t: 7 },
  { s: [8.2 * U, 1.3 * U, 4.2 * U], p: [0, HIP, 0], o: [0, 0.9 * U, 0], c: HEM, a: 'body' },
  { s: [8.3 * U, 1 * U, 4.3 * U], p: [0, HIP, 0], o: [0, 1.9 * U, 0], c: STRAP, a: 'body' },
  ...arm(-1, 'armA', 'foreA'), ...arm(1, 'armB', 'foreB'),
  { s: [8 * U, 8 * U, 8 * U], p: [0, NECK, 0], o: [0, 4 * U, 0], c: SKIN, a: 'head', n: 'head', par: 'body' },
  { s: [8.4 * U, 2 * U, 8.4 * U], p: [0, NECK, 0], o: [0, 7.4 * U, -0.2 * U], c: HAIR, a: 'head', par: 'body' },
  { s: [8.4 * U, 4.6 * U, 1.6 * U], p: [0, NECK, 0], o: [0, 4.9 * U, -3.6 * U], c: HAIR, a: 'head', par: 'body' },
];

/** Worn armour, by armour slot (0 head, 1 body, 2 legs): boxes a little larger than what they cover, riding the same joints.
 *  Colour 0 stands for the piece's own colour; a darker trim is derived from it. */
export const ARMOR_PARTS: [Part[], Part[], Part[]] = [
  [
    { s: [9 * U, 3.4 * U, 9 * U], p: [0, NECK, 0], o: [0, 7 * U, 0], c: 0, a: 'head', par: 'body', t: 6 },
    { s: [9 * U, 4.2 * U, 1.2 * U], p: [0, NECK, 0], o: [0, 3.6 * U, -4.1 * U], c: 0, a: 'head', par: 'body' },
    { s: [1.1 * U, 4 * U, 7.6 * U], p: [0, NECK, 0], o: [-4.15 * U, 4 * U, -0.4 * U], c: 0, a: 'head', par: 'body' },
    { s: [1.1 * U, 4 * U, 7.6 * U], p: [0, NECK, 0], o: [4.15 * U, 4 * U, -0.4 * U], c: 0, a: 'head', par: 'body' },
    { s: [9.2 * U, 0.8 * U, 9.2 * U], p: [0, NECK, 0], o: [0, 5.2 * U, 0], c: 1, a: 'head', par: 'body' },
  ],
  [
    { s: [8.8 * U, 8 * U, 4.8 * U], p: [0, HIP, 0], o: [0, 7.8 * U, 0], c: 0, a: 'body', t: 6 },
    { s: [4.4 * U, 1.8 * U, 4.4 * U], p: [-5.6 * U, SHOULDER, 0], o: [0, 0.6 * U, 0], c: 1, a: 'armA', par: 'body' },
    { s: [4.4 * U, 1.8 * U, 4.4 * U], p: [5.6 * U, SHOULDER, 0], o: [0, 0.6 * U, 0], c: 1, a: 'armB', par: 'body' },
  ],
  [
    { s: [4.6 * U, 6.5 * U, 4.6 * U], p: [-2 * U, HIP, 0], o: [0, -3.3 * U, 0], c: 0, a: 'legA', t: 6 },
    { s: [4.6 * U, 6.5 * U, 4.6 * U], p: [2 * U, HIP, 0], o: [0, -3.3 * U, 0], c: 0, a: 'legB', t: 6 },
    { s: [8.8 * U, 1.6 * U, 4.8 * U], p: [0, HIP, 0], o: [0, 0.4 * U, 0], c: 1, a: 'body' },
  ],
];

/** Sculpted articulated 3D voxel wings mounted on the player's upper back (rendered on PlayerView). */
export function wingParts(w: WingSpec): Part[] {
  const sp = w.span, out: Part[] = [];
  for (const side of [-1, 1] as const) {
    const tag = side < 0 ? 'wingR' : 'wingL';
    const px = side * 2.2 * U, py = 10.2 * U, pz = -2.2 * U;
    // leading spar (bright trim edge)
    out.push({ s: [11.5 * U * sp, 1.5 * U, 1.1 * U], p: [px, py, pz], o: [side * 5.6 * U * sp, 2.2 * U * sp, -0.5 * U], r: [0, 0, side * 0.24], c: w.trim, e: w.glow * 0.85, t: w.pattern, a: tag, par: 'body' });
    // inner primary membrane
    out.push({ s: [7.5 * U * sp, 7.2 * U * sp, 0.8 * U], p: [px, py, pz], o: [side * 4.4 * U * sp, -1.6 * U * sp, -0.9 * U], r: [0.06, 0, side * 0.14], c: w.color, e: w.glow * 0.5, t: w.pattern, a: tag, par: 'body' });
    // sweeping outer pinion feather/pane
    out.push({ s: [8.2 * U * sp, 5.4 * U * sp, 0.7 * U], p: [px, py, pz], o: [side * 10.6 * U * sp, 1.0 * U * sp, -1.2 * U], r: [0.08, 0, side * 0.34], c: w.color, e: w.glow * 0.65, t: w.pattern, a: tag, par: 'body' });
    // lower trailing pinion
    out.push({ s: [5.4 * U * sp, 4.8 * U * sp, 0.65 * U], p: [px, py, pz], o: [side * 7.8 * U * sp, -4.4 * U * sp, -1.0 * U], r: [0.05, 0, side * -0.18], c: w.trim, e: w.glow * 0.7, t: w.pattern, a: tag, par: 'body' });
    // glowing tip accent
    out.push({ s: [4.2 * U * sp, 2.2 * U * sp, 0.6 * U], p: [px, py, pz], o: [side * 14.8 * U * sp, 2.6 * U * sp, -1.3 * U], r: [0.1, 0, side * 0.44], c: w.trim, e: Math.min(1, w.glow * 1.1), t: w.pattern, a: tag, par: 'body' });
  }
  return out;
}

const TRINKET_COLORS: Record<string, [number, number]> = {
  sovereign_light: [0xffd27a, 0xffffff],
  prism_core: [0xf6a0f0, 0x5ab8ff],
  house_ward_charm: [0x6ab8f6, 0xf4cb3a],
  ash_pyre_charm: [0xff7a2a, 0xffe06a],
};

/** Twin orbiting 3D glowing crystals rendered around a player wearing an apex boss or faction trinket. */
export function trinketParts(key: string): Part[] {
  const cols = TRINKET_COLORS[key];
  if (!cols) return [];
  return [
    { s: [2.2 * U, 3.2 * U, 2.2 * U], p: [0, 9.5 * U, 0], o: [11.5 * U, 0, 0], r: [0.6, 0.4, 0.6], c: cols[0], e: 0.95, t: 8, a: 'orbA', par: 'body' },
    { s: [1.9 * U, 2.8 * U, 1.9 * U], p: [0, 9.5 * U, 0], o: [-11.5 * U, 0, 0], r: [-0.6, 0.4, 0.6], c: cols[1], e: 1.0, t: 8, a: 'orbB', par: 'body' },
  ];
}

const CAPE_COLORS: Record<string, [number, number, number]> = {
  shadow_cloak: [0x2a2040, 0x9a5af0, 0.25],
  eclipse_veil: [0x241638, 0xc07bff, 0.55],
  prism_blink: [0x5ab8ff, 0xf6a0f0, 0.85],
  house_ward_charm: [0x3b6ca8, 0xf4cb3a, 0.35],
};

/** 2-segment articulated flowing 3D voxel cape mounted on the player's shoulders (`capeA` -> `capeB`). */
export function capeParts(key: string): Part[] {
  const cc = CAPE_COLORS[key];
  if (!cc) return [];
  return [
    { s: [7.6 * U, 7.5 * U, 0.9 * U], p: [0, 11.4 * U, -2.3 * U], o: [0, -3.7 * U, -0.5 * U], c: cc[0], e: cc[2] * 0.5, t: 10, a: 'capeA', par: 'body' },
    { s: [8.4 * U, 6.8 * U, 0.8 * U], p: [0, -7.2 * U, -0.4 * U], o: [0, -3.4 * U, -0.2 * U], c: cc[1], e: cc[2], t: 10, a: 'capeB', par: 'capeA' },
  ];
}
