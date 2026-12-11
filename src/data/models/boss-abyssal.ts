import { B, dark, mixCol, PAT, type Part, type PartX, ring, sym } from './shared';

// Kālarātri (abyssal): Colossal Armored Abyssal Leviathan-Scorpion.
// Ground-up solid-armor sculpt: heavy volcanic obsidian & basalt carapace plates, contrasting aged
// ash-bone dorsal spine-crests, ribs, horns & scythe claws, deep royal-amethyst joint musculature,
// six chunky 3-segmented arachnid legs, twin forward-sweeping scorpion crushing pincers, a towering
// 6-segment arched scorpion-dragon tail reaching y ≈ 6.8 with a hooked Void Stinger, and restrained
// surgical emissives (sunken arachnid eyes, narrow plate seams, stinger core, & phase rifts).
// Stands cleanly on y = 0, faces +Z, ~6.9 blocks tall and ~9.5 blocks wide.

// Deep volcanic obsidian & basalt carapace (85%+ solid opaque armored body)
const VOID_BLK = 0x05040a;
const OBS_DEEP = 0x14121d;
const OBS_MID  = 0x1f1b2e;
const OBS_HI   = 0x2d2742;
const OBS_EDGE = 0x3b3454;

// Aged bone-ivory & pale ash-silver (high-contrast silhouette ridges, horns, fangs, claws, ribs)
const BONE_DK  = 0x7a748a;
const BONE_MID = 0x9a94a8;
const BONE_HI  = 0xc4bed2;

// Dark plum & deep royal amethyst (armored joint musculature & under-carapace, opaque)
const PLUM_DK  = 0x3e1e58;
const PLUM_HI  = 0x5b2c7c;

// Restrained surgical emissives ONLY (e: 0.75..1.1 on tiny eyes, thin plate seams, stinger core)
const GLOW_VIO  = 0xa838ff;
const GLOW_CRIM = 0xff3878;
const GLOW_CORE = mixCol(GLOW_CRIM, 0xffe6f4, 0.22);
const OBS_DARK  = dark(OBS_DEEP, 0.8);

/** Orient a box of thickness `w` x `d` so its Y-axis spans local segment A -> B (exact under `sym`). */
const seg = (
  ax: number, ay: number, az: number,
  bx: number, by: number, bz: number,
  w: number, d: number, c: number,
  x?: PartX,
  p: [number, number, number] = [0, 0, 0],
): Part => {
  const dx = bx - ax, dy = by - ay, dz = bz - az;
  const len = Math.hypot(dx, dy, dz) || 0.01;
  const rx = Math.atan2(dz, dy);
  const rz = -Math.asin(Math.max(-1, Math.min(1, dx / len)));
  return {
    s: [w, +len.toFixed(3), d],
    p,
    o: [+((ax + bx) * 0.5).toFixed(3), +((ay + by) * 0.5).toFixed(3), +((az + bz) * 0.5).toFixed(3)],
    r: [+rx.toFixed(3), 0, +rz.toFixed(3)],
    c,
    ...x,
  };
};

// Six chunky 3-segmented arachnid legs (3 per side):
// [hipX, hipY, hipZ, kneeDX, kneeDY, kneeDZ, ankleDX, ankleDY, ankleDZ, tipDX, tipDY, tipDZ, ap]
const LEGS: readonly [
  number, number, number,
  number, number, number,
  number, number, number,
  number, number, number,
  number,
][] = [
  [-1.12, -0.05,  0.86, -1.88, 1.38,  0.88, -3.28, -0.82,  1.60, -3.40, -2.07,  1.72, 0.0],
  [-1.18, -0.10, -0.08, -2.04, 1.42, -0.04, -3.48, -0.78, -0.08, -3.56, -2.03, -0.08, 2.1],
  [-1.08, -0.08, -0.96, -1.82, 1.34, -0.88, -3.18, -0.80, -1.62, -3.28, -2.05, -1.72, 4.2],
];

export const abyssal: Part[] = [
  // ---- 1. Massive Segmented Armored Thorax & Sunken Void-Furnace Belly (30 parts) ----
  // Root armored thorax core at y = 2.25
  B(2.12, 1.24, 3.08, 0, 2.25, 0, OBS_MID, { t: PAT.chitin, a: 'body', n: 'body' }),
  // Broad 2.8-block overlapping dorsal obsidian & basalt carapace tergites (heaving with breath)
  B(2.84, 0.52, 1.38, 0, 0, 0, OBS_HI, { o: [0, 0.58, 0.86], r: [0.14, 0, 0], t: PAT.plate, a: 'breath', k: 0.7, par: 'body' }),
  B(2.58, 0.48, 1.20, 0, 0, 0, OBS_MID, { o: [0, 0.70, -0.18], r: [-0.08, 0, 0], t: PAT.chitin, a: 'breath', k: 0.7, ap: 0.5, par: 'body' }),
  B(2.16, 0.44, 1.12, 0, 0, 0, OBS_HI, { o: [0, 0.62, -1.16], r: [-0.16, 0, 0], t: PAT.scales, a: 'breath', k: 0.7, ap: 1.0, par: 'body' }),
  // Posterior tapered mesosoma armor wedge bridging into the colossal tail
  B(1.58, 0.64, 0.98, 0, 0, 0, OBS_MID, { o: [0, 0.28, -1.86], r: [0.20, 0, 0], t: PAT.chitin, par: 'body' }),
  // Heavy dark-plum ventral under-carapace sternum & armored keel
  B(1.66, 0.44, 1.54, 0, 0, 0, PLUM_DK, { o: [0, -0.66, -0.72], r: [-0.08, 0, 0], t: PAT.chitin, par: 'body' }),
  B(1.44, 0.34, 0.92, 0, 0, 0, OBS_DEEP, { o: [0, -0.58, -1.64], r: [0.22, 0, 0], t: PAT.plate, par: 'body' }),
  // Recessed pitch-black void-furnace chest cavity & heavy obsidian framing collars
  B(1.16, 0.74, 0.56, 0, 0, 0, VOID_BLK, { o: [0, -0.18, 1.38], r: [-0.22, 0, 0], a: 'breath', k: 0.55, par: 'body' }),
  B(1.90, 0.28, 0.52, 0, 0, 0, OBS_DEEP, { o: [0, 0.24, 1.54], r: [-0.22, 0, 0], t: PAT.plate, par: 'body' }),
  B(1.48, 0.26, 0.58, 0, 0, 0, OBS_HI, { o: [0, -0.62, 1.24], r: [-0.28, 0, 0], t: PAT.plate, par: 'body' }),
  // Subtle molten-void horizontal seam slits ringing the pitch-black chest cavity (pulse)
  B(0.86, 0.08, 0.08, 0, 0, 0, GLOW_VIO, { o: [0, 0.04, 1.66], r: [-0.22, 0, 0], e: 0.95, t: PAT.veins, a: 'pulse', par: 'body' }),
  B(0.74, 0.08, 0.08, 0, 0, 0, GLOW_CRIM, { o: [0, -0.38, 1.56], r: [-0.22, 0, 0], e: 0.9, t: PAT.veins, a: 'pulse', ap: 1.5, par: 'body' }),
  // Four curved pale-bone dorsal spine-crests crowning the carapace for razor silhouette readability
  B(0.22, 0.76, 0.36, 0, 0, 0, BONE_HI, { o: [0, 1.02, 1.00], r: [-0.46, 0, 0], t: PAT.chitin, par: 'body' }),
  B(0.24, 0.92, 0.42, 0, 0, 0, BONE_HI, { o: [0, 1.14, 0.16], r: [-0.56, 0, 0], t: PAT.chitin, par: 'body' }),
  B(0.22, 0.84, 0.38, 0, 0, 0, BONE_MID, { o: [0, 1.04, -0.66], r: [-0.62, 0, 0], t: PAT.chitin, par: 'body' }),
  B(0.20, 0.70, 0.32, 0, 0, 0, BONE_MID, { o: [0, 0.88, -1.42], r: [-0.68, 0, 0], t: PAT.chitin, par: 'body' }),
  // Symmetric heavy flank armor cowlings, plum musculature, curved bone rib-plates & narrow void slits
  ...sym([
    B(0.60, 0.56, 1.36, 0, 0, 0, OBS_DEEP, { o: [-1.32, 0.14, 0.70], r: [0.06, 0.12, -0.22], t: PAT.plate, par: 'body' }),
    B(0.56, 0.54, 1.48, 0, 0, 0, OBS_HI, { o: [-1.18, 0.08, -0.68], r: [-0.04, -0.14, -0.18], t: PAT.scales, par: 'body' }),
    B(0.44, 0.46, 2.24, 0, 0, 0, PLUM_DK, { o: [-1.06, -0.34, -0.04], r: [0, 0, 0.16], t: PAT.chitin, par: 'body' }),
    // Three chunky curved ash-bone rib-plates framing chest furnace & thorax flanks
    B(0.28, 0.62, 0.32, 0, 0, 0, BONE_HI, { o: [-0.74, -0.18, 1.48], r: [-0.22, 0.38, 0.24], t: PAT.plate, par: 'body' }),
    B(0.32, 0.54, 0.58, 0, 0, 0, BONE_MID, { o: [-1.42, 0.46, 0.44], r: [-0.08, 0.16, 0.42], t: PAT.chitin, par: 'body' }),
    B(0.28, 0.48, 0.54, 0, 0, 0, BONE_MID, { o: [-1.28, 0.44, -0.62], r: [-0.14, -0.18, 0.44], t: PAT.chitin, par: 'body' }),
    // Narrow surgical violet void-seam slit tucked inside the chest-cavity frame
    B(0.08, 0.44, 0.08, 0, 0, 0, GLOW_VIO, { o: [-0.54, -0.18, 1.62], r: [-0.22, 0.16, 0], e: 0.9, t: PAT.veins, a: 'pulse', ap: 0.5, par: 'body' }),
  ]),

  // ---- 2. Terrifying Sculpted Horned Leviathan-Skull Head & Pincer Mandibles (31 parts) ----
  // Heavy armored cranium attached to front-upper thorax (head joint at world y = 2.71, z = 1.56)
  B(1.36, 0.86, 1.18, 0, 0.46, 1.56, OBS_MID, { o: [0, 0.10, 0.44], t: PAT.plate, a: 'head', n: 'head', par: 'body' }),
  B(1.48, 0.36, 0.94, 0, 0, 0, OBS_DEEP, { o: [0, 0.46, 0.62], r: [0.24, 0, 0], t: PAT.chitin, par: 'head' }),
  B(0.68, 0.24, 0.98, 0, 0, 0, BONE_HI, { o: [0, 0.56, 0.72], r: [0.22, 0, 0], t: PAT.plate, par: 'head' }),
  B(1.52, 0.76, 0.58, 0, 0, 0, PLUM_HI, { o: [0, 0.24, -0.10], r: [-0.18, 0, 0], t: PAT.chitin, par: 'head' }),
  B(0.76, 0.46, 0.52, 0, 0, 0, VOID_BLK, { o: [0, -0.22, 0.86], par: 'head' }),
  // Symmetric cheek armor, 6 tiny sunken crimson-violet arachnid eyes, & sweeping ash-bone bull horns
  ...sym([
    B(0.40, 0.52, 0.82, 0, 0, 0, OBS_HI, { o: [-0.66, -0.02, 0.52], r: [0.06, -0.24, 0.16], t: PAT.chitin, par: 'head' }),
    // 3 tiny glowing arachnid eyes per side (6 total) sunken under the heavy obsidian brow
    B(0.16, 0.12, 0.08, 0, 0, 0, GLOW_CRIM, { o: [-0.26, 0.22, 1.06], r: [0, -0.14, -0.18], e: 1.05, par: 'head' }),
    B(0.12, 0.10, 0.08, 0, 0, 0, GLOW_VIO, { o: [-0.48, 0.26, 0.98], r: [0, -0.34, -0.10], e: 1.0, par: 'head' }),
    B(0.10, 0.09, 0.08, 0, 0, 0, GLOW_CRIM, { o: [-0.64, 0.20, 0.82], r: [0, -0.58, 0], e: 0.95, par: 'head' }),
    // Sweeping curved ash-bone bull/demon horns (obsidian socket + 3 thick curved bone segments)
    B(0.36, 0.36, 0.38, 0, 0, 0, OBS_DEEP, { o: [-0.64, 0.46, 0.16], r: [-0.15, 0.24, 0.54], t: PAT.chitin, par: 'head' }),
    seg(-0.62, 0.48, 0.16, -1.26, 0.96, -0.18, 0.28, 0.30, BONE_MID, { t: PAT.chitin, par: 'head' }),
    seg(-1.26, 0.96, -0.18, -1.56, 1.62, 0.12, 0.22, 0.24, BONE_HI, { t: PAT.scales, par: 'head' }),
    seg(-1.56, 1.62, 0.12, -1.30, 2.12, 0.58, 0.14, 0.16, BONE_HI, { t: PAT.plate, par: 'head' }),
  ]),
  // Articulated heavy bone-and-obsidian upper & lower jaws (jawA / jawB)
  B(0.78, 0.26, 0.68, 0, 0.02, 0.96, OBS_HI, { o: [0, 0.08, 0.32], r: [0.16, 0, 0], t: PAT.plate, a: 'jawA', k: 0.45, n: 'ujaw', par: 'head' }),
  B(0.48, 0.24, 0.42, 0, 0, 0, BONE_HI, { o: [0, -0.08, 0.54], r: [0.36, 0, 0], t: PAT.chitin, par: 'ujaw' }),
  B(0.74, 0.26, 0.78, 0, -0.32, 0.88, OBS_MID, { o: [0, -0.08, 0.36], r: [-0.14, 0, 0], t: PAT.plate, a: 'jawB', k: 0.55, n: 'ljaw', par: 'head' }),
  B(0.56, 0.22, 0.38, 0, 0, 0, BONE_DK, { o: [0, 0.06, 0.64], r: [-0.28, 0, 0], t: PAT.chitin, par: 'ljaw' }),
  // Massive overlapping obsidian & ash-bone side pincer mandibles (mandA / mandB)
  ...sym([
    B(0.34, 0.40, 0.78, -0.56, -0.14, 0.82, OBS_MID, { o: [-0.14, 0, 0.36], r: [0.06, 0.36, 0], t: PAT.chitin, a: 'mandA', k: 0.85, n: 'mand', par: 'head' }),
    B(0.30, 0.34, 0.36, 0, 0, 0, PLUM_HI, { o: [-0.30, 0.04, 0.72], r: [0.08, 0.14, 0], t: PAT.plate, par: 'mand' }),
    seg(-0.28, 0.0, 0.72, 0.08, -0.06, 1.38, 0.22, 0.28, BONE_HI, { t: PAT.plate, par: 'mand' }),
  ]),

  // ---- 3. SIX Thick, Chunky, 3-Segmented Armored Arachnid Legs (6 x 8 = 48 parts, ZERO skinny rods!) ----
  ...sym(
    LEGS.flatMap(([hx, hy, hz, kx, ky, kz, ax, ay, az, tx, ty, tz, ap], idx) => {
      const legN = 'leg' + idx;
      // Midpoint helpers for dorsal femur armor crest & outer tibia chitin ridge-plate
      const f1x = kx * 0.16, f1y = ky * 0.16 + 0.24, f1z = kz * 0.16;
      const f2x = kx * 0.90, f2y = ky * 0.90 + 0.28, f2z = kz * 0.90;
      const t1x = kx + (ax - kx) * 0.08 - 0.16, t1y = ky + (ay - ky) * 0.08 + 0.06, t1z = kz + (az - kz) * 0.08;
      const t2x = kx + (ax - kx) * 0.86 - 0.14, t2y = ky + (ay - ky) * 0.86 + 0.04, t2z = kz + (az - kz) * 0.86;
      return [
        // 1. Thick armored hip / coxa joint anchored into the thorax (crawlerA on -X -> crawlerB on +X)
        B(0.58, 0.56, 0.62, hx, hy, hz, OBS_DEEP, { o: [-0.14, 0.04, 0], r: [0, 0, 0.18], t: PAT.plate, a: 'crawlerA', ap, n: legN, par: 'body' }),
        // 2. Broad plated armored femur (0.44 x 0.48 x ~2.45) arching high & outward
        seg(0, 0, 0, kx, ky, kz, 0.44, 0.48, OBS_MID, { t: PAT.chitin, par: legN }),
        // 3. Dorsal obsidian armor spine-ridge crest running along the top of the femur
        seg(f1x, f1y, f1z, f2x, f2y, f2z, 0.22, 0.34, OBS_HI, { t: PAT.plate, par: legN }),
        // 4. Heavy pale-bone knee-guard cap crowning the high arachnid knee
        B(0.54, 0.58, 0.54, 0, 0, 0, BONE_HI, { o: [kx - 0.08, ky + 0.16, kz], r: [0.16 * (idx - 1), 0, 0.32], t: PAT.plate, par: legN }),
        // 5. Deep royal-amethyst armored knee joint musculature
        B(0.46, 0.46, 0.46, 0, 0, 0, PLUM_HI, { o: [kx, ky - 0.06, kz], r: [0.4, 0.4, 0], t: PAT.chitin, par: legN }),
        // 6. Tapered thick armored tibia (0.36 x 0.40 x ~2.65) angling down to the ankle
        seg(kx, ky, kz, ax, ay, az, 0.36, 0.40, OBS_MID, { t: PAT.scales, par: legN }),
        // 7. Chunky outer chitin shin-greave ridge-plate armoring the tibia
        seg(t1x, t1y, t1z, t2x, t2y, t2z, 0.22, 0.46, OBS_HI, { t: PAT.chitin, par: legN }),
        // 8. Heavy curved ash-bone scythe-claw tarsus gripping the ground cleanly (minY >= 0.08)
        seg(ax, ay, az, tx, ty, tz, 0.26, 0.32, BONE_HI, { t: PAT.plate, par: legN }),
      ];
    }),
    1.05,
  ),

  // ---- 4. TWO Massive Armored Scorpion Pincer-Arms (armA/armB -> foreA/foreB, 26 parts) ----
  ...sym([
    // Chunky obsidian shoulder pauldron, sweeping ash-bone crest, & heavy plated humerus (armA)
    B(0.92, 0.74, 0.96, -1.36, 0.22, 1.10, OBS_HI, { o: [-0.22, 0.18, 0.04], r: [0.10, 0.18, 0.24], t: PAT.plate, a: 'armA', n: 'sarm', par: 'body' }),
    B(0.24, 0.76, 0.34, 0, 0, 0, BONE_HI, { o: [-0.50, 0.58, -0.10], r: [-0.34, 0.16, 0.48], t: PAT.chitin, par: 'sarm' }),
    seg(-0.12, -0.10, 0.14, -0.86, -0.52, 0.96, 0.48, 0.52, OBS_MID, { t: PAT.chitin, par: 'sarm' }),
    seg(-0.22, 0.14, 0.14, -0.88, -0.28, 0.90, 0.22, 0.28, BONE_MID, { t: PAT.plate, par: 'sarm' }),

    // Plated forearm vambrace + massive curved twin-bladed obsidian & ash-bone crushing claw (foreA)
    seg(0, 0, 0, -0.14, -0.10, 0.98, 0.50, 0.54, OBS_HI, { t: PAT.plate, a: 'foreA', n: 'sfore', par: 'sarm' }, [-0.86, -0.52, 0.96]),
    B(0.34, 0.38, 0.48, 0, 0, 0, BONE_HI, { o: [-0.14, 0.10, -0.18], r: [0.34, -0.24, 0.30], t: PAT.plate, par: 'sfore' }),
    // Broad armored crushing claw palm (manus) & royal-amethyst dorsal knuckle hood
    B(0.80, 0.68, 0.94, 0, 0, 0, OBS_DEEP, { o: [-0.10, -0.08, 1.28], r: [0.06, 0.20, -0.12], t: PAT.chitin, par: 'sfore' }),
    B(0.70, 0.24, 0.86, 0, 0, 0, PLUM_HI, { o: [-0.12, 0.26, 1.24], r: [0.08, 0.20, -0.12], t: PAT.plate, par: 'sfore' }),
    // Narrow surgical violet seam slit along the outer palm hinge
    B(0.09, 0.12, 0.64, 0, 0, 0, GLOW_VIO, { o: [-0.46, -0.04, 1.30], r: [0, 0.20, 0], e: 0.85, t: PAT.veins, par: 'sfore' }),
    // Huge curved twin-bladed obsidian & ash-bone crushing pincers framing the horned skull
    seg(-0.38, -0.04, 1.58, -0.46, -0.06, 2.24, 0.32, 0.40, OBS_MID, { t: PAT.plate, par: 'sfore' }),
    seg(-0.46, -0.06, 2.24,  0.10, -0.10, 2.78, 0.24, 0.32, BONE_HI, { t: PAT.plate, par: 'sfore' }),
    seg( 0.18, -0.12, 1.56,  0.48, -0.14, 2.16, 0.26, 0.34, OBS_HI, { t: PAT.chitin, par: 'sfore' }),
    seg( 0.48, -0.14, 2.16,  0.22, -0.14, 2.66, 0.18, 0.24, BONE_HI, { t: PAT.plate, par: 'sfore' }),
  ]),

  // ---- 5. Colossal 6-Segment Arched Scorpion-Dragon Tail & Hooked Void Stinger (31 parts) ----
  // Lower arched tail (Segments 1-3, pivot at rear of thorax world y = 2.59, z = -2.08)
  seg(0, 0, 0, 0, 0.60, -0.92, 1.08, 0.96, OBS_MID, { t: PAT.chitin, a: 'tail', k: 0.32, n: 'tail', par: 'body' }, [0, 0.34, -2.08]),
  seg(0, -0.28, -0.18, 0, 0.32, -1.10, 1.18, 0.30, OBS_DEEP, { t: PAT.plate, par: 'tail' }),
  seg(0, 0.04, -0.68, 0, -0.44, -1.14, 0.24, 0.34, BONE_MID, { t: PAT.chitin, par: 'tail' }),
  B(0.92, 0.48, 0.88, 0, 0, 0, PLUM_DK, { o: [0, 0.60, -0.92], r: [-0.62, 0, 0], t: PAT.chitin, par: 'tail' }),
  // Segment 2 (curving steeply upward)
  seg(0, 0.60, -0.92, 0, 1.54, -1.28, 0.96, 0.88, OBS_HI, { t: PAT.scales, par: 'tail' }),
  seg(0, 0.50, -1.24, 0, 1.44, -1.60, 1.06, 0.28, OBS_DEEP, { t: PAT.plate, par: 'tail' }),
  seg(0, 1.04, -1.42, 0, 0.72, -2.04, 0.22, 0.34, BONE_HI, { t: PAT.chitin, par: 'tail' }),
  B(0.84, 0.46, 0.80, 0, 0, 0, PLUM_HI, { o: [0, 1.54, -1.28], r: [-0.14, 0, 0], t: PAT.chitin, par: 'tail' }),
  // Segment 3 (rising high & beginning the forward arch over the boss's back)
  seg(0, 1.54, -1.28, 0, 2.54, -1.00, 0.86, 0.80, OBS_MID, { t: PAT.chitin, par: 'tail' }),
  seg(0, 1.62, -1.58, 0, 2.62, -1.30, 0.96, 0.28, OBS_DEEP, { t: PAT.plate, par: 'tail' }),
  seg(0, 2.12, -1.44, 0, 2.18, -2.14, 0.22, 0.34, BONE_HI, { t: PAT.chitin, par: 'tail' }),
  // Narrow surgical violet energy seam between Seg 2 & Seg 3
  B(0.68, 0.10, 0.14, 0, 0, 0, GLOW_VIO, { o: [0, 1.54, -1.66], e: 0.9, t: PAT.veins, a: 'pulse', ap: 0.8, par: 'tail' }),

  // Upper arched tail & giant hooked Void Stinger (Segments 4-6, pivot at world y = 5.13, z = -3.08)
  seg(0, 0, 0, 0, 0.82, 0.76, 0.78, 0.74, OBS_HI, { t: PAT.plate, a: 'tail2', k: 0.36, n: 'tail2', par: 'tail' }, [0, 2.54, -1.00]),
  seg(0, 0.24, -0.22, 0, 1.06, 0.54, 0.88, 0.26, OBS_DEEP, { t: PAT.plate, par: 'tail2' }),
  seg(0, 0.64, 0.18, 0, 1.06, -0.44, 0.20, 0.34, BONE_HI, { t: PAT.chitin, par: 'tail2' }),
  // Segment 5 (cresting the high apex over the back — dorsal bone fin reaches y ≈ 6.80!)
  seg(0, 0.82, 0.76, 0, 1.06, 1.88, 0.70, 0.68, OBS_MID, { t: PAT.chitin, par: 'tail2' }),
  seg(0, 1.12, 0.70, 0, 1.36, 1.82, 0.80, 0.26, OBS_DEEP, { t: PAT.plate, par: 'tail2' }),
  seg(0, 1.24, 1.26, 0, 1.72, 0.86, 0.20, 0.34, BONE_HI, { t: PAT.chitin, par: 'tail2' }),
  // Segment 6 (sweeping forward over the thorax toward the strike position)
  seg(0, 1.06, 1.88, 0, 0.88, 2.92, 0.62, 0.62, OBS_HI, { t: PAT.scales, par: 'tail2' }),
  seg(0, 1.34, 1.94, 0, 1.16, 2.98, 0.72, 0.24, OBS_DEEP, { t: PAT.plate, par: 'tail2' }),
  seg(0, 1.24, 2.46, 0, 1.72, 2.28, 0.18, 0.30, BONE_MID, { t: PAT.chitin, par: 'tail2' }),
  B(0.58, 0.56, 0.44, 0, 0, 0, PLUM_DK, { o: [0, 0.88, 2.92], r: [0.22, 0, 0], t: PAT.chitin, par: 'tail2' }),
  // Giant Hooked Amethyst-Obsidian Void Stinger (telson venom bulb + twin bone guard barbs + hooked fang)
  B(0.84, 0.76, 1.14, 0, 0, 0, PLUM_HI, { o: [0, 0.80, 3.38], r: [0.22, 0, 0], t: PAT.chitin, par: 'tail2' }),
  B(0.92, 0.34, 1.18, 0, 0, 0, OBS_DEEP, { o: [0, 1.14, 3.34], r: [0.16, 0, 0], t: PAT.plate, par: 'tail2' }),
  ...sym([
    B(0.18, 0.36, 0.76, 0, 0, 0, BONE_HI, { o: [-0.48, 0.98, 3.42], r: [0.24, 0.22, 0.32], t: PAT.plate, par: 'tail2' }),
  ]),
  // Surgical glowing stinger crystal core embedded inside the venom bulb
  B(0.32, 0.32, 0.62, 0, 0, 0, GLOW_CORE, { o: [0, 0.68, 3.52], r: [0.26, 0, 0.785], e: 1.05, t: PAT.crystal, a: 'pulse', par: 'tail2' }),
  B(0.54, 0.14, 0.40, 0, 0, 0, GLOW_VIO, { o: [0, 0.78, 3.38], r: [0.22, 0, 0], e: 0.95, t: PAT.veins, a: 'pulse', ap: 1.6, par: 'tail2' }),
  // Colossal 2-stage hooked obsidian & ash-bone stinger poised to strike forward-down
  seg(0, 0.72, 3.86, 0, 0.46, 4.72, 0.34, 0.40, OBS_DARK, { t: PAT.plate, par: 'tail2' }),
  seg(0, 0.46, 4.72, 0, -0.30, 5.12, 0.18, 0.24, BONE_HI, { t: PAT.crystal, par: 'tail2' }),
  seg(0, 0.60, 3.96, 0, -0.14, 5.02, 0.08, 0.10, GLOW_CRIM, { e: 1.05, t: PAT.crystal, par: 'tail2' }),

  // ---- 6. Phase 2 Escalation (ph: [1, 2]): Orbiting Obsidian & Bone Rift-Stones + Fissure Veins (18 parts) ----
  // 6 solid jagged obsidian monolith rift-stones orbiting the armored thorax (orbitY)
  ...ring(6, (c, s, i) => {
    const ang = (i / 6) * 6.2832;
    const rad = 3.85;
    const wy = i % 2 === 0 ? 0.36 : -0.28;
    const h = 0.94 + (i % 3) * 0.18;
    return B(0.56, h, 0.44, 0, i === 0 ? 0.88 : 0, i === 0 ? -0.20 : 0, i % 2 === 0 ? OBS_DEEP : OBS_HI, {
      o: [+(c * rad).toFixed(3), +wy.toFixed(3), +(s * rad).toFixed(3)],
      r: [+(0.22 * (i % 2 ? 1 : -1)).toFixed(2), +(-ang).toFixed(3), +(0.18 * ((i % 3) - 1)).toFixed(2)],
      t: PAT.ember,
      ph: [1, 2],
      ...(i === 0 ? { a: 'orbitY', k: 0.9, n: 'rifts', par: 'body' } : { par: 'rifts' }),
    });
  }),
  // 6 fused pale-bone & amethyst shard crests jutting from the orbiting rift-stones
  ...ring(6, (c, s, i) => {
    const ang = (i / 6) * 6.2832;
    const rad = 3.68;
    const wy = (i % 2 === 0 ? 0.36 : -0.28) + 0.38;
    return B(0.24, 0.66, 0.22, 0, 0, 0, i % 2 === 0 ? BONE_HI : PLUM_HI, {
      o: [+(c * rad).toFixed(3), +wy.toFixed(3), +(s * rad).toFixed(3)],
      r: [0.28, +(-ang).toFixed(3), 0.34],
      t: PAT.crystal,
      ph: [1, 2],
      par: 'rifts',
    });
  }),
  // Thin glowing crimson-violet fissure veins cracking open across the dorsal carapace & arched tail
  ...sym([
    B(0.10, 0.08, 1.18, 0, 0, 0, GLOW_CRIM, { o: [-0.90, 0.84, 0.72], r: [0.14, 0.12, 0], e: 1.0, t: PAT.veins, a: 'shudder', ph: [1, 2], par: 'body' }),
    B(0.10, 0.08, 1.12, 0, 0, 0, GLOW_VIO, { o: [-0.74, 0.88, -0.72], r: [-0.14, -0.14, 0], e: 0.95, t: PAT.veins, a: 'shudder', ap: 1.1, ph: [1, 2], par: 'body' }),
  ], 0.8),
  B(0.12, 0.90, 0.10, 0, 0, 0, GLOW_CRIM, { o: [0, 2.08, -1.62], r: [0.26, 0, 0], e: 1.0, t: PAT.veins, a: 'shudder', ph: [1, 2], par: 'tail' }),
  B(0.12, 0.10, 1.02, 0, 0, 0, GLOW_VIO, { o: [0, 1.38, 1.28], r: [-0.22, 0, 0], e: 1.0, t: PAT.veins, a: 'shudder', ap: 1.4, ph: [1, 2], par: 'tail2' }),

  // ---- 7. Phase 3 Escalation (ph: [2, 2]): Shattered Eclipse Crown of Dark Obsidian Spires (15 parts) ----
  // Spinning dark obsidian eclipse hub rising behind the arched scorpion tail (world y = 4.40, z = -3.80)
  B(0.62, 0.62, 0.26, 0, 2.15, -3.80, OBS_DEEP, {
    r: [0, 0, 0.785],
    t: PAT.runes,
    a: 'orbitZ',
    k: 0.75,
    ph: [2, 2],
    n: 'crown3',
    par: 'body',
  }),
  // 8 solid jagged dark-obsidian & ash-bone eclipse spires expanding outward on bloom
  ...ring(8, (c, s, i) => {
    const ang = (i / 8) * 6.2832;
    const major = i % 2 === 0;
    const rad = major ? 2.10 : 1.78;
    const len = major ? 1.82 : 1.38;
    const w = major ? 0.36 : 0.26;
    return B(w, len, 0.24, 0, 0, 0, major ? OBS_DEEP : (i % 4 === 1 ? BONE_MID : OBS_EDGE), {
      o: [+(c * rad).toFixed(3), +(s * rad).toFixed(3), major ? -0.06 : 0.08],
      r: [0, 0, +(ang - 1.5708).toFixed(3)],
      t: major ? PAT.plate : PAT.runes,
      a: 'bloom',
      k: major ? 0.95 : 0.75,
      ap: +(i * 0.78).toFixed(2),
      ph: [2, 2],
      par: 'crown3',
    });
  }),
  // 6 crackling violet-crimson core arcs framing the dark eclipse crown
  ...ring(6, (c, s, i) => {
    const ang = (i / 6) * 6.2832 + 0.5236;
    const cx = Math.cos(ang), sy = Math.sin(ang);
    return B(0.11, 1.18, 0.09, 0, 0, 0, i % 2 === 0 ? GLOW_CRIM : GLOW_VIO, {
      o: [+(cx * 1.38).toFixed(3), +(sy * 1.38).toFixed(3), 0.14],
      r: [0, 0, +ang.toFixed(3)],
      e: 1.05,
      t: PAT.crystal,
      a: 'bloom',
      k: 0.7,
      ap: +(i * 1.05).toFixed(2),
      ph: [2, 2],
      par: 'crown3',
    });
  }),
];
