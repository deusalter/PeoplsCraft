import { B, dark, mixCol, PAT, type Part, type PartX, ring, SAND_EYE, sym } from './shared';

// Minions (all 9), Townsfolk (all 9), and Older Animal (Elder) bespoke model builders.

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

// ============================================================================
// PART 1: TOWNSFOLK (NPC_MODELS, h = 1.8)
// ============================================================================
interface TownspersonOpt {
  tunic: number;
  shirt?: number;
  tunicPat?: number;
  legs: number;
  boots: number;
  bootTrim?: number;
  belt?: number;
  buckle?: number;
  skin: number;
  hair: number;
  eye?: number;
  browTilt?: number;
  sleeves?: number;
  forearm?: number;
  bracer?: number;
  collar?: number;
  hem?: number;
  armScale?: number;
  torsoScale?: number;
  extra?: Part[];
}

function townsperson(o: TownspersonOpt): Part[] {
  const skin = o.skin;
  const tunic = o.tunic;
  const shirt = o.shirt ?? mixCol(tunic, 0xede6d4, 0.6);
  const tPat = o.tunicPat ?? PAT.streaks;
  const sleeves = o.sleeves ?? tunic;
  const forearm = o.forearm ?? sleeves;
  const bracer = o.bracer ?? dark(o.boots, 1.1);
  const belt = o.belt ?? 0x4a301c;
  const buckle = o.buckle ?? 0xd6ae46;
  const collar = o.collar ?? dark(tunic, 0.78);
  const hem = o.hem ?? dark(tunic, 0.85);
  const bootTrim = o.bootTrim ?? dark(o.boots, 1.2);
  const eye = o.eye ?? 0x1a1620;
  const browTilt = o.browTilt ?? 0.04;
  const as = o.armScale ?? 1;
  const ts = o.torsoScale ?? 1;

  return [
    // 1. Multi-joint articulated legs: leg (hip) -> shin (knee) -> foot (ankle), grounded cleanly at y = 0 (24 parts)
    ...sym([
      // Upper & lower tapered thigh with sculpted outer trouser pleat & knee fold
      B(0.184, 0.23, 0.194, -0.118, 0.78, 0, o.legs, { o: [0, -0.11, 0], t: PAT.streaks, a: 'legA', n: 'leg' }),
      B(0.154, 0.19, 0.164, 0, 0, 0, dark(o.legs, 0.94), { o: [0.005, -0.265, 0.004], r: [0.04, 0, -0.05], t: PAT.streaks, par: 'leg' }),
      B(0.054, 0.29, 0.145, 0, 0, 0, dark(o.legs, 0.86), { o: [-0.088, -0.165, 0.008], r: [0.03, 0.08, -0.10], t: PAT.streaks, par: 'leg' }),
      B(0.152, 0.084, 0.072, 0, 0, 0, dark(o.legs, 0.82), { o: [0, -0.34, 0.070], r: [-0.18, 0, 0], par: 'leg' }),
      // Knee -> calf -> flared beveled boot cuff -> tapered leather boot shaft + front lacing strip
      B(0.146, 0.17, 0.156, 0, -0.36, 0, o.legs, { o: [0, -0.075, -0.004], r: [-0.04, 0, 0], t: PAT.streaks, a: 'shinA', n: 'shin', par: 'leg' }),
      B(0.196, 0.068, 0.206, 0, 0, 0, bootTrim, { o: [0, -0.152, 0.006], r: [0.08, 0, 0.04], t: PAT.plate, par: 'shin' }),
      B(0.164, 0.165, 0.174, 0, 0, 0, o.boots, { o: [0, -0.236, 0.004], t: PAT.plate, par: 'shin' }),
      B(0.050, 0.152, 0.034, 0, 0, 0, dark(bootTrim, 0.9), { o: [0, -0.230, 0.090], r: [-0.05, 0, 0], par: 'shin' }),
      // Ankle -> sculpted boot counter, sloped instep vamp, rounded toe cap & sole planted at exact y = 0.000
      B(0.166, 0.092, 0.172, 0, -0.31, 0, o.boots, { o: [0, -0.046, -0.008], t: PAT.plate, a: 'footA', n: 'foot', par: 'shin' }),
      B(0.154, 0.066, 0.152, 0, 0, 0, dark(o.boots, 0.9), { o: [0, -0.054, 0.072], r: [0.24, 0, 0], t: PAT.plate, par: 'foot' }),
      B(0.146, 0.050, 0.092, 0, 0, 0, dark(o.boots, 0.84), { o: [0, -0.068, 0.132], r: [0.14, 0, 0], par: 'foot' }),
      B(0.176, 0.024, 0.272, 0, 0, 0, 0x1e1916, { o: [0, -0.098, 0.042], par: 'foot' }),
    ]),

    // 2. Pelvis, flared lower tunic skirt folds & layered sculpted belt + buckle (root 'body', 11 parts)
    B(0.39 * ts, 0.15, 0.235, 0, 0.78, 0, o.legs, { o: [0, 0.055, 0], t: PAT.streaks, a: 'body', n: 'body' }),
    B(0.34 * ts, 0.19, 0.072, 0, 0, 0, hem, { o: [0, 0.02, 0.118], r: [-0.14, 0, 0], t: tPat, par: 'body' }),
    B(0.38 * ts, 0.21, 0.076, 0, 0, 0, dark(hem, 0.92), { o: [0, 0.01, -0.118], r: [0.15, 0, 0], t: tPat, par: 'body' }),
    ...sym([
      B(0.084, 0.19, 0.24, 0, 0, 0, hem, { o: [-0.214 * ts, 0.02, 0], r: [0, 0, -0.18], t: tPat, par: 'body' }),
    ]),
    B(0.455 * ts, 0.072, 0.28, 0, 0, 0, belt, { o: [0, 0.135, 0], t: PAT.plate, par: 'body' }),
    B(0.465 * ts, 0.022, 0.288, 0, 0, 0, dark(belt, 0.75), { o: [0, 0.135, 0], par: 'body' }),
    B(0.095, 0.086, 0.036, 0, 0, 0, buckle, { o: [0, 0.135, 0.146], t: PAT.plate, par: 'body' }),
    B(0.052, 0.048, 0.042, 0, 0, 0, dark(belt, 0.65), { o: [0, 0.135, 0.147], par: 'body' }),
    B(0.042, 0.095, 0.022, 0, 0, 0, dark(belt, 0.9), { o: [0.095, 0.075, 0.146], r: [-0.08, 0, -0.12], par: 'body' }),
    B(0.032, 0.082, 0.032, 0, 0, 0, dark(buckle, 0.85), { o: [0.085, 0.135, 0.144], par: 'body' }),

    // 3. V-tapered breathing upper torso ('chest' on 'body') with doublet lapels, sloped yoke & draped collar (16 parts)
    B(0.39 * ts, 0.20, 0.235, 0, 0.16, 0, dark(tunic, 0.93), { o: [0, 0.095, 0], t: tPat, a: 'breath', k: 0.48, n: 'chest', par: 'body' }),
    B(0.47 * ts, 0.26, 0.275, 0, 0, 0, tunic, { o: [0, 0.285, 0.006], r: [0.04, 0, 0], t: tPat, par: 'chest' }),
    B(0.15, 0.34, 0.036, 0, 0, 0, shirt, { o: [0, 0.24, 0.132], r: [0.05, 0, 0], t: PAT.streaks, par: 'chest' }),
    B(0.065, 0.030, 0.024, 0, 0, 0, dark(shirt, 0.72), { o: [0, 0.345, 0.152], par: 'chest' }),
    ...sym([
      B(0.145 * ts, 0.36, 0.052, 0, 0, 0, dark(tunic, 0.95), { o: [-0.132 * ts, 0.23, 0.128], r: [0.05, 0.14, 0.12], t: tPat, par: 'chest' }),
      B(0.095, 0.13, 0.042, 0, 0, 0, collar, { o: [-0.125 * ts, 0.375, 0.135], r: [0.12, 0.18, 0.26], par: 'chest' }),
      B(0.075, 0.34, 0.22, 0, 0, 0, dark(tunic, 0.87), { o: [-0.215 * ts, 0.23, -0.005], r: [0.02, 0, -0.14], t: tPat, par: 'chest' }),
      B(0.20 * ts, 0.075, 0.26, 0, 0, 0, dark(tunic, 0.85), { o: [-0.185 * ts, 0.415, -0.005], r: [0.04, 0, 0.18], t: tPat, par: 'chest' }),
    ]),
    B(0.45 * ts, 0.16, 0.08, 0, 0, 0, dark(tunic, 0.86), { o: [0, 0.35, -0.128], r: [-0.12, 0, 0], t: tPat, par: 'chest' }),
    B(0.35 * ts, 0.20, 0.065, 0, 0, 0, dark(tunic, 0.9), { o: [0, 0.14, -0.118], r: [0.10, 0, 0], t: tPat, par: 'chest' }),
    B(0.28, 0.095, 0.075, 0, 0, 0, collar, { o: [0, 0.445, -0.098], r: [-0.20, 0, 0], par: 'chest' }),
    B(0.18, 0.055, 0.15, 0, 0, 0, dark(collar, 0.9), { o: [0, 0.42, -0.01], par: 'chest' }),

    // 4. Articulated arms: shoulder cap -> upper sleeve (arm) -> elbow cuff -> forearm, bracer & articulated hand + thumb (fore) (18 parts)
    ...sym([
      B(0.175 * as, 0.125, 0.185 * as, -0.295 * ts, 0.375, 0, sleeves, { o: [-0.01, -0.015, 0], r: [0, 0, 0.16], t: tPat, a: 'armA', n: 'arm', par: 'chest' }),
      B(0.145 * as, 0.24, 0.155 * as, 0, 0, 0, sleeves, { o: [-0.012, -0.14, 0], r: [0, 0, -0.04], t: tPat, par: 'arm' }),
      B(0.162 * as, 0.056, 0.172 * as, 0, 0, 0, dark(sleeves, 0.8), { o: [-0.01, -0.245, 0], r: [0.06, 0, 0], par: 'arm' }),
      B(0.126 * as, 0.215, 0.134 * as, -0.01, -0.26, 0, forearm, { o: [0, -0.105, 0], a: 'foreA', n: 'fore', par: 'arm' }),
      B(0.148 * as, 0.088, 0.156 * as, 0, 0, 0, bracer, { o: [0, -0.148, 0], t: PAT.plate, par: 'fore' }),
      B(0.154 * as, 0.024, 0.162 * as, 0, 0, 0, dark(bracer, 0.72), { o: [0, -0.182, 0], par: 'fore' }),
      B(0.105 * as, 0.095, 0.112 * as, 0, 0, 0, skin, { o: [0, -0.238, 0.008], r: [0.06, 0, 0], par: 'fore' }),
      B(0.096 * as, 0.056, 0.055 * as, 0, 0, 0, dark(skin, 0.9), { o: [0, -0.285, 0.028], r: [-0.28, 0, 0], par: 'fore' }),
      B(0.042 * as, 0.062, 0.046 * as, 0, 0, 0, dark(skin, 0.94), { o: [0.048 * as, -0.248, 0.048], r: [0.35, 0.2, -0.35], par: 'fore' }),
    ]),

    // 5. Articulated neck ('neck' on 'chest') & sculpted expressive head ('head' on 'neck') (20 parts)
    B(0.135, 0.095, 0.138, 0, 0.435, 0, dark(skin, 0.92), { o: [0, 0.038, 0], a: 'neck', k: 0.65, n: 'neck', par: 'chest' }),
    B(0.105, 0.075, 0.055, 0, 0, 0, dark(skin, 0.87), { o: [0, 0.032, 0.050], r: [0.12, 0, 0], par: 'neck' }),
    B(0.34, 0.34, 0.34, 0, 0.065, 0, skin, { o: [0, 0.185, -0.005], a: 'head', n: 'head', par: 'neck' }),
    B(0.24, 0.11, 0.24, 0, 0, 0, dark(skin, 0.96), { o: [0, 0.045, 0.042], r: [0.14, 0, 0], par: 'head' }),
    B(0.13, 0.055, 0.10, 0, 0, 0, dark(skin, 0.92), { o: [0, 0.015, 0.128], r: [0.22, 0, 0], par: 'head' }),
    B(0.30, 0.058, 0.065, 0, 0, 0, dark(skin, 0.95), { o: [0, 0.258, 0.158], r: [0.12, 0, 0], par: 'head' }),
    B(0.052, 0.088, 0.062, 0, 0, 0, dark(skin, 0.92), { o: [0, 0.158, 0.182], r: [-0.14, 0, 0], par: 'head' }),
    B(0.088, 0.018, 0.024, 0, 0, 0, dark(skin, 0.72), { o: [0, 0.082, 0.166], par: 'head' }),
    ...sym([
      B(0.075, 0.095, 0.065, 0, 0, 0, dark(skin, 0.97), { o: [-0.135, 0.138, 0.138], r: [0.06, -0.26, 0.10], par: 'head' }),
      B(0.042, 0.095, 0.062, 0, 0, 0, dark(skin, 0.9), { o: [-0.182, 0.178, -0.012], r: [0, -0.18, -0.08], par: 'head' }),
      B(0.076, 0.054, 0.024, 0, 0, 0, 0xede8de, { o: [-0.084, 0.205, 0.168], par: 'head' }),
      B(0.046, 0.048, 0.028, 0, 0, 0, eye, { o: [-0.078, 0.205, 0.172], par: 'head' }),
      B(0.082, 0.016, 0.028, 0, 0, 0, dark(skin, 0.76), { o: [-0.084, 0.232, 0.173], r: [0, 0, browTilt * 0.5], par: 'head' }),
      B(0.092, 0.028, 0.032, 0, 0, 0, o.hair, { o: [-0.086, 0.256, 0.182], r: [0, 0, browTilt], par: 'head' }),
    ]),

    ...(o.extra ?? []),
  ];
}

export const NPC_MODELS: Record<string, Part[]> = {
  // 1. Desik (Wayfinder): layered forest-green traveler cloak & cowl, angled wide-brimmed explorer hat with curved 3-part crimson-gold feather, strapped leather backpack + bedroll + canteen, cross-body compass/map satchel, belted spyglass
  n_wayfinder: townsperson({
    tunic: 0x346f4e, shirt: 0xd8ceb4, legs: 0x4c4034, boots: 0x6a4628, bootTrim: 0x865c36,
    belt: 0x52341c, buckle: 0xdcb44c, skin: 0xe0b088, hair: 0x4e3622, bracer: 0x6e4a2a, collar: 0x244e36,
    extra: [
      // Tousled explorer hair under brim, temple locks & neat goatee
      B(0.36, 0.12, 0.36, 0, 0, 0, 0x4e3622, { o: [0, 0.295, -0.02], t: PAT.streaks, par: 'head' }),
      B(0.35, 0.21, 0.095, 0, 0, 0, 0x422d1b, { o: [0, 0.155, -0.155], r: [0.08, 0, 0], t: PAT.streaks, par: 'head' }),
      ...sym([
        B(0.055, 0.15, 0.085, 0, 0, 0, 0x4e3622, { o: [-0.165, 0.205, 0.03], r: [0, 0, 0.08], t: PAT.streaks, par: 'head' }),
      ]),
      B(0.095, 0.055, 0.052, 0, 0, 0, 0x46301d, { o: [0, 0.038, 0.162], r: [0.16, 0, 0], par: 'head' }),
      // Sculpted wide-brimmed weathered explorer hat with curved/angled brim panels, pinched crown & leather band
      B(0.56, 0.038, 0.56, 0, 0, 0, 0x7a522a, { o: [0, 0.345, 0.0], r: [-0.06, 0, 0.04], t: PAT.streaks, par: 'head' }),
      B(0.46, 0.034, 0.14, 0, 0, 0, 0x865b30, { o: [0, 0.335, 0.28], r: [0.18, 0, 0.04], t: PAT.streaks, par: 'head' }),
      B(0.44, 0.034, 0.14, 0, 0, 0, 0x6c4722, { o: [0, 0.352, -0.27], r: [-0.18, 0, 0.04], t: PAT.streaks, par: 'head' }),
      ...sym([
        B(0.13, 0.034, 0.44, 0, 0, 0, 0x744d26, { o: [-0.285, 0.36, 0], r: [-0.05, 0, -0.24], t: PAT.streaks, par: 'head' }),
      ]),
      B(0.36, 0.16, 0.37, 0, 0, 0, 0x8a5f34, { o: [0, 0.435, -0.01], r: [-0.05, 0, 0.03], t: PAT.streaks, par: 'head' }),
      B(0.28, 0.075, 0.32, 0, 0, 0, 0x764f29, { o: [0, 0.525, -0.015], r: [-0.05, 0, 0.03], par: 'head' }),
      B(0.385, 0.052, 0.395, 0, 0, 0, 0x3c2614, { o: [0, 0.382, -0.01], r: [-0.05, 0, 0.03], t: PAT.plate, par: 'head' }),
      B(0.042, 0.058, 0.042, 0, 0, 0, 0xdcb44c, { o: [-0.195, 0.385, 0.06], par: 'head' }),
      // Curved 3-part crimson-gold explorer feather swaying from the hatband
      B(0.045, 0.12, 0.026, -0.195, 0.395, 0.02, 0xc84426, { o: [-0.015, 0.06, -0.01], r: [-0.12, 0, 0.24], t: PAT.plumes, a: 'sway', k: 0.45, n: 'w_feather', par: 'head' }),
      B(0.048, 0.12, 0.024, 0, 0, 0, 0xe05c32, { o: [-0.045, 0.165, -0.032], r: [-0.22, 0.06, 0.42], t: PAT.plumes, par: 'w_feather' }),
      B(0.038, 0.10, 0.020, 0, 0, 0, 0xf2c24e, { o: [-0.095, 0.25, -0.062], r: [-0.30, 0.10, 0.62], t: PAT.plumes, par: 'w_feather' }),
      // Layered forest-green traveler cowl-collar & velocity-swayed traveler cloak (draping cleanly beneath backpack)
      B(0.54, 0.11, 0.32, 0, 0, 0, 0x28563c, { o: [0, 0.405, -0.01], r: [0.06, 0, 0], t: PAT.streaks, par: 'chest' }),
      B(0.32, 0.095, 0.12, 0, 0, 0, 0x224a32, { o: [0, 0.425, -0.145], r: [-0.28, 0, 0], t: PAT.streaks, par: 'chest' }),
      B(0.46, 0.32, 0.048, 0, 0, 0, 0x26523a, { o: [0, 0.24, -0.152], t: PAT.streaks, par: 'chest' }),
      ...sym([
        B(0.14, 0.11, 0.16, 0, 0, 0, 0x2d6244, { o: [-0.18, 0.395, 0.10], r: [0.22, 0.16, 0.24], t: PAT.streaks, par: 'chest' }),
      ]),
      B(0.46, 0.44, 0.052, 0, 0.10, -0.165, 0x26523a, { o: [0, -0.22, 0], t: PAT.streaks, a: 'cape', n: 'w_cape', par: 'chest' }),
      B(0.48, 0.062, 0.058, 0, 0, 0, 0x4a7a56, { o: [0, -0.42, 0], t: PAT.bands, par: 'w_cape' }),
      ...sym([
        B(0.13, 0.38, 0.046, 0, 0, 0, 0x214832, { o: [-0.21, -0.19, 0.035], r: [0.04, 0.28, 0.08], t: PAT.streaks, par: 'w_cape' }),
      ]),
      // Detailed strapped leather backpack + rolled canvas bedroll + side canteen
      B(0.34, 0.34, 0.18, 0, 0, 0, 0x7c5630, { o: [0, 0.24, -0.27], t: PAT.plate, par: 'chest' }),
      B(0.36, 0.10, 0.20, 0, 0, 0, 0x5c3c1e, { o: [0, 0.375, -0.27], r: [-0.10, 0, 0], t: PAT.plate, par: 'chest' }),
      B(0.28, 0.13, 0.06, 0, 0, 0, 0x6c4826, { o: [0, 0.14, -0.37], t: PAT.plate, par: 'chest' }),
      ...sym([
        seg(-0.10, 0.40, -0.365, -0.10, 0.16, -0.375, 0.044, 0.024, 0x422a14, { par: 'chest' }),
        B(0.058, 0.048, 0.032, 0, 0, 0, 0xdcb44c, { o: [-0.10, 0.25, -0.38], par: 'chest' }),
        seg(-0.16, 0.42, 0.11, -0.15, 0.10, 0.14, 0.042, 0.024, 0x4a2e16, { par: 'chest' }),
      ]),
      // Rolled canvas bedroll tied cleanly on top of pack
      B(0.44, 0.125, 0.125, 0, 0, 0, 0xcabca0, { o: [0, 0.465, -0.275], r: [0.42, 0, 0], t: PAT.bands, par: 'chest' }),
      B(0.45, 0.095, 0.135, 0, 0, 0, 0xbfb092, { o: [0, 0.465, -0.275], r: [-0.36, 0, 0], t: PAT.bands, par: 'chest' }),
      ...sym([
        B(0.036, 0.145, 0.145, 0, 0, 0, 0x4a2e16, { o: [-0.13, 0.465, -0.275], par: 'chest' }),
      ]),
      // Strapped leather & brass canteen on right side of backpack
      B(0.08, 0.13, 0.12, 0, 0, 0, 0x5c3e24, { o: [0.20, 0.19, -0.275], r: [0.12, 0, -0.14], t: PAT.plate, par: 'chest' }),
      B(0.042, 0.042, 0.042, 0, 0, 0, 0xdcb44c, { o: [0.215, 0.265, -0.27], par: 'chest' }),
      // Diagonal cross-body leather strap (front + back) & swinging brass compass/map satchel at right hip
      seg(0.18, 0.40, 0.135, -0.20, 0.02, 0.145, 0.048, 0.024, 0x54361a, { t: PAT.plate, par: 'chest' }),
      seg(0.18, 0.40, -0.145, -0.21, 0.03, -0.135, 0.048, 0.024, 0x462c14, { par: 'chest' }),
      B(0.105, 0.18, 0.175, -0.275, 0.11, 0.03, 0x6e4a28, { o: [0, -0.085, 0], t: PAT.plate, a: 'sway', k: 0.42, n: 'satchel', par: 'body' }),
      B(0.118, 0.095, 0.186, 0, 0, 0, 0x523418, { o: [0, -0.025, 0], r: [0, 0, -0.08], t: PAT.plate, par: 'satchel' }),
      B(0.032, 0.086, 0.086, 0, 0, 0, 0xdcb44c, { o: [-0.062, -0.06, 0.02], r: [0.78, 0, 0], par: 'satchel' }),
      B(0.038, 0.056, 0.056, 0, 0, 0, 0xe8e0c8, { o: [-0.065, -0.06, 0.02], par: 'satchel' }),
      B(0.056, 0.056, 0.23, 0, 0, 0, 0xeadec0, { o: [-0.01, 0.025, 0.035], r: [0.24, 0, 0], t: PAT.bands, par: 'satchel' }),
      // Compact brass wayfinder spyglass / map-rod tucked at left hip belt
      seg(0.255, 0.15, 0.08, 0.295, -0.04, 0.13, 0.052, 0.052, 0xc89e3c, { t: PAT.plate, par: 'body' }),
      B(0.064, 0.038, 0.064, 0, 0, 0, 0x5a3c20, { o: [0.275, 0.055, 0.105], r: [0.25, 0, -0.18], par: 'body' }),
      B(0.062, 0.028, 0.062, 0, 0, 0, 0xe2bc52, { o: [0.255, 0.145, 0.082], r: [0.25, 0, -0.18], par: 'body' }),
    ],
  }),

  // 2. Vāhak (Provisioner): layered terracotta merchant coat with flared lapels & rolled sleeves, jovial handlebar mustache, woven straw market cap, multi-panel cream grocer apron with scoop, swinging coin pouch & spice sack, hanging brass balance-scales
  n_provisioner: townsperson({
    tunic: 0xb85e32, shirt: 0xeee4cc, legs: 0x4c4036, boots: 0x3e2c1e, bootTrim: 0x5c422c,
    belt: 0x5c3a20, buckle: 0xe2ba4a, skin: 0xe0b088, hair: 0x5a3c24,
    forearm: 0xe0b088, bracer: 0xeee4cc, collar: 0x8e4420, torsoScale: 1.04,
    extra: [
      // Jovial merchant handlebar mustache, warm sideburns & hair under cap
      B(0.14, 0.042, 0.046, 0, 0, 0, 0x5a3c24, { o: [0, 0.108, 0.175], par: 'head' }),
      ...sym([
        B(0.075, 0.036, 0.038, 0, 0, 0, 0x4c321c, { o: [-0.088, 0.104, 0.168], r: [0, -0.24, -0.28], par: 'head' }),
        B(0.052, 0.14, 0.085, 0, 0, 0, 0x5a3c24, { o: [-0.165, 0.21, 0.025], par: 'head' }),
      ]),
      B(0.36, 0.13, 0.36, 0, 0, 0, 0x5a3c24, { o: [0, 0.295, -0.02], t: PAT.streaks, par: 'head' }),
      B(0.35, 0.18, 0.09, 0, 0, 0, 0x4e341e, { o: [0, 0.17, -0.155], t: PAT.streaks, par: 'head' }),
      // Woven straw market cap with angled brim, domed crown & terracotta ribbon + bow
      B(0.46, 0.044, 0.48, 0, 0, 0, 0xe2cf98, { o: [0, 0.345, 0.025], r: [0.06, 0, -0.03], t: PAT.bands, par: 'head' }),
      B(0.42, 0.036, 0.12, 0, 0, 0, 0xead8a4, { o: [0, 0.338, 0.25], r: [0.18, 0, -0.03], t: PAT.bands, par: 'head' }),
      B(0.39, 0.135, 0.39, 0, 0, 0, 0xead8a4, { o: [0, 0.415, -0.01], r: [-0.03, 0, -0.03], t: PAT.bands, par: 'head' }),
      B(0.31, 0.062, 0.31, 0, 0, 0, 0xdfc990, { o: [0, 0.49, -0.015], t: PAT.bands, par: 'head' }),
      B(0.41, 0.048, 0.41, 0, 0, 0, 0x9e4824, { o: [0, 0.375, -0.01], par: 'head' }),
      B(0.055, 0.095, 0.028, 0, 0, 0, 0xb2522a, { o: [0.20, 0.335, -0.08], r: [0.18, 0, -0.22], par: 'head' }),
      // Flared terracotta merchant coat lapels & rear coat-tails
      ...sym([
        B(0.11, 0.26, 0.048, 0, 0, 0, 0xc86a3a, { o: [-0.155, 0.26, 0.145], r: [0.06, 0.20, 0.16], t: PAT.streaks, par: 'chest' }),
        B(0.17, 0.28, 0.065, 0, 0, 0, 0xa85228, { o: [-0.14, -0.06, -0.128], r: [0.18, -0.14, -0.12], t: PAT.streaks, par: 'body' }),
        // Rolled linen shirt sleeves at elbows
        B(0.168, 0.062, 0.174, 0, 0, 0, 0xeee4cc, { o: [-0.01, -0.255, 0], t: PAT.bands, par: 'arm' }),
      ]),
      // Multi-panel cream grocer apron (bib + neck loop + pleated skirt + waist tie + pocket + angled wooden scoop)
      B(0.30, 0.30, 0.040, 0, 0, 0, 0xede6d4, { o: [0, 0.185, 0.156], r: [0.04, 0, 0], t: PAT.streaks, par: 'chest' }),
      ...sym([
        seg(-0.115, 0.32, 0.155, -0.095, 0.435, -0.02, 0.032, 0.022, 0xd8ceb8, { par: 'chest' }),
        B(0.12, 0.35, 0.046, 0, 0, 0, 0xe4dcc8, { o: [-0.15, -0.045, 0.146], r: [-0.10, 0.16, -0.12], t: PAT.streaks, par: 'body' }),
        seg(-0.18, 0.135, 0.14, -0.21, 0.135, -0.135, 0.036, 0.024, 0xdfd6c0, { par: 'body' }),
      ]),
      B(0.30, 0.36, 0.048, 0, 0, 0, 0xede6d4, { o: [0, -0.045, 0.156], r: [-0.08, 0, 0], t: PAT.streaks, par: 'body' }),
      B(0.24, 0.14, 0.036, 0, 0, 0, 0xd8ceb8, { o: [0, -0.02, 0.180], r: [-0.08, 0, 0], t: PAT.plate, par: 'body' }),
      B(0.25, 0.028, 0.038, 0, 0, 0, 0xc4b8a0, { o: [0, 0.048, 0.182], par: 'body' }),
      // Angled wooden grain scoop tucked into apron pocket
      seg(0.035, -0.01, 0.195, 0.085, 0.115, 0.198, 0.032, 0.024, 0x8a5c32, { par: 'body' }),
      B(0.068, 0.072, 0.042, 0, 0, 0, 0x9c6c3e, { o: [0.095, 0.135, 0.198], r: [-0.12, 0, -0.35], t: PAT.streaks, par: 'body' }),
      // Swinging brass-clasped coin pouch at right hip
      B(0.115, 0.135, 0.115, -0.275, 0.12, 0.06, 0x7c5028, { o: [0, -0.085, 0], t: PAT.plate, a: 'sway', k: 0.45, n: 'pouch', par: 'body' }),
      B(0.088, 0.042, 0.088, 0, 0, 0, 0x643e1e, { o: [0, -0.015, 0], par: 'pouch' }),
      B(0.095, 0.034, 0.095, 0, 0, 0, 0xe2ba4a, { o: [0, -0.028, 0], par: 'pouch' }),
      B(0.032, 0.032, 0.032, 0, 0, 0, 0xf2cf60, { o: [-0.056, -0.06, 0.01], par: 'pouch' }),
      // Tied linen spice sack swinging at left-rear hip
      B(0.125, 0.145, 0.125, 0.285, 0.12, -0.05, 0xcab892, { o: [0, -0.095, 0], t: PAT.bands, a: 'sway', k: 0.4, n: 'sack', par: 'body' }),
      B(0.078, 0.045, 0.078, 0, 0, 0, 0xb8a47c, { o: [0, -0.015, 0], par: 'sack' }),
      B(0.088, 0.024, 0.088, 0, 0, 0, 0x8e4420, { o: [0, -0.032, 0], par: 'sack' }),
      // Compact hanging brass merchant balance-scales at left-front belt
      B(0.024, 0.13, 0.024, 0.275, 0.12, 0.09, 0xdcb448, { o: [0, -0.065, 0], a: 'sway', k: 0.48, n: 'scales', par: 'body' }),
      B(0.026, 0.024, 0.18, 0, 0, 0, 0xe6c054, { o: [0, -0.032, 0], r: [0.08, 0, 0], par: 'scales' }),
      seg(0, -0.026, 0.082, 0, -0.14, 0.082, 0.014, 0.014, 0xc8a03c, { par: 'scales' }),
      seg(0, -0.038, -0.082, 0, -0.15, -0.082, 0.014, 0.014, 0xc8a03c, { par: 'scales' }),
      B(0.072, 0.022, 0.072, 0, 0, 0, 0xe8c456, { o: [0, -0.148, 0.082], par: 'scales' }),
      B(0.072, 0.022, 0.072, 0, 0, 0, 0xe8c456, { o: [0, -0.158, -0.082], par: 'scales' }),
    ],
  }),

  // 3. Kammār (Smith): broad muscular soot-stained build, tied dark smith's headband/cap with trailing knot, full sculpted smith's beard, layered beveled scorched leather apron with cross straps & knee guards, forging hammer in ready-hand & heavy crossed iron smithing tongs at hip
  n_smith: townsperson({
    tunic: 0x484a52, shirt: 0x32343a, tunicPat: PAT.streaks, legs: 0x3e3a36, boots: 0x2c2420, bootTrim: 0x565a64,
    belt: 0x362216, buckle: 0x8a8e98, skin: 0xc48f68, hair: 0x282220, browTilt: -0.09,
    sleeves: 0x3c3e46, forearm: 0xc48f68, bracer: 0x3c2416, collar: 0x2a2c32, armScale: 1.15, torsoScale: 1.07,
    extra: [
      // Dark tied smith's headband/cap with trailing swaying knot tails + cropped dark hair beneath headband
      B(0.36, 0.19, 0.10, 0, 0, 0, 0x26201e, { o: [0, 0.19, -0.152], t: PAT.streaks, par: 'head' }),
      ...sym([
        B(0.055, 0.16, 0.14, 0, 0, 0, 0x26201e, { o: [-0.168, 0.205, -0.08], t: PAT.streaks, par: 'head' }),
      ]),
      B(0.37, 0.095, 0.37, 0, 0, 0, 0x24242c, { o: [0, 0.315, 0], t: PAT.bands, par: 'head' }),
      B(0.35, 0.085, 0.35, 0, 0, 0, 0x32323c, { o: [0, 0.375, -0.01], par: 'head' }),
      B(0.068, 0.068, 0.062, 0, 0, 0, 0x202028, { o: [0.06, 0.31, -0.19], par: 'head' }),
      B(0.052, 0.16, 0.030, 0.06, 0.30, -0.20, 0x26262e, { o: [0.02, -0.08, -0.02], r: [0.22, 0, -0.18], a: 'sway', k: 0.45, n: 's_knot', par: 'head' }),
      B(0.044, 0.13, 0.026, 0, 0, 0, 0x1e1e26, { o: [-0.03, -0.065, -0.02], r: [0.28, 0, 0.24], par: 's_knot' }),
      // Sculpted full smith's beard (layered jaw, chin, mustache & brass beard ring)
      B(0.28, 0.13, 0.11, 0, 0, 0, 0x282220, { o: [0, 0.042, 0.138], r: [0.10, 0, 0], t: PAT.streaks, par: 'head' }),
      B(0.20, 0.095, 0.085, 0, 0, 0, 0x201b19, { o: [0, -0.028, 0.152], r: [0.16, 0, 0], t: PAT.streaks, par: 'head' }),
      B(0.11, 0.062, 0.062, 0, 0, 0, 0x1c1715, { o: [0, -0.082, 0.158], r: [0.12, 0, 0], par: 'head' }),
      B(0.062, 0.032, 0.068, 0, 0, 0, 0xc8a048, { o: [0, -0.055, 0.160], par: 'head' }),
      B(0.18, 0.046, 0.048, 0, 0, 0, 0x2e2724, { o: [0, 0.102, 0.175], par: 'head' }),
      ...sym([
        B(0.075, 0.15, 0.12, 0, 0, 0, 0x282220, { o: [-0.148, 0.105, 0.092], r: [0, -0.18, 0.10], t: PAT.streaks, par: 'head' }),
      ]),
      // Multi-layered beveled scorched leather blacksmith apron (PAT.plate) with diagonal shoulder straps, brass rivets & lower knee-guard plates
      B(0.38, 0.36, 0.056, 0, 0, 0, 0x4e3220, { o: [0, 0.20, 0.158], r: [0.05, 0, 0], t: PAT.plate, par: 'chest' }),
      B(0.30, 0.14, 0.045, 0, 0, 0, 0x3e2618, { o: [0, 0.25, 0.178], r: [0.05, 0, 0], t: PAT.plate, par: 'chest' }),
      B(0.46, 0.34, 0.060, 0, 0, 0, 0x442a1a, { o: [0, -0.05, 0.160], r: [-0.08, 0, 0], t: PAT.plate, par: 'body' }),
      B(0.47, 0.055, 0.065, 0, 0, 0, 0x2c1a10, { o: [0, -0.21, 0.168], r: [-0.08, 0, 0], par: 'body' }),
      ...sym([
        // Diagonal leather shoulder straps crossing front & back
        seg(-0.15, 0.34, 0.155, -0.17, 0.435, 0.02, 0.052, 0.028, 0x362012, { par: 'chest' }),
        seg(-0.17, 0.435, -0.02, 0.16, 0.08, -0.148, 0.048, 0.024, 0x301c10, { par: 'chest' }),
        // Brass apron rivets & reinforced side flaps
        B(0.036, 0.036, 0.030, 0, 0, 0, 0xc8a048, { o: [-0.14, 0.33, 0.184], par: 'chest' }),
        B(0.034, 0.034, 0.028, 0, 0, 0, 0xc8a048, { o: [-0.17, 0.05, 0.186], par: 'body' }),
        // Overlapping beveled lower thigh/knee-guard leather plates
        B(0.185, 0.22, 0.046, 0, 0, 0, 0x3c2416, { o: [-0.125, -0.27, 0.165], r: [-0.14, 0.10, -0.08], t: PAT.plate, par: 'body' }),
        B(0.15, 0.085, 0.042, 0, 0, 0, 0x2c1a10, { o: [-0.125, -0.365, 0.178], r: [-0.22, 0.10, -0.08], t: PAT.plate, par: 'body' }),
        // Heavy riveted leather bracer studs on forearms
        B(0.030, 0.030, 0.032, 0, 0, 0, 0xc8a048, { o: [-0.088, -0.15, 0.02], par: 'fore' }),
      ]),
      // Sculpted forging hammer gripped prominently in right ready-hand ('fore')
      seg(0, -0.245, -0.06, 0, -0.275, 0.34, 0.044, 0.044, 0x7c522c, { t: PAT.streaks, par: 'fore' }),
      B(0.056, 0.056, 0.052, 0, 0, 0, 0x464a54, { o: [0, -0.270, 0.265], par: 'fore' }),
      B(0.115, 0.135, 0.115, 0, 0, 0, 0x626874, { o: [0, -0.275, 0.34], t: PAT.plate, par: 'fore' }),
      B(0.105, 0.052, 0.105, 0, 0, 0, 0x7c8290, { o: [0, -0.352, 0.34], par: 'fore' }),
      B(0.095, 0.072, 0.065, 0, 0, 0, 0x525864, { o: [0, -0.195, 0.34], r: [0.32, 0, 0], t: PAT.plate, par: 'fore' }),
      // Heavy sculpted iron smithing tongs (twin crossed pivoted reins + pivot rivet + curved box jaws) at left hip
      seg(0.285, -0.16, 0.01, 0.305, 0.14, 0.075, 0.028, 0.026, 0x444852, { par: 'body' }),
      seg(0.325, -0.15, 0.11, 0.285, 0.14, 0.045, 0.028, 0.026, 0x4c505a, { par: 'body' }),
      B(0.056, 0.056, 0.056, 0, 0, 0, 0x646a76, { o: [0.295, 0.115, 0.06], t: PAT.plate, par: 'body' }),
      B(0.064, 0.026, 0.026, 0, 0, 0, 0xc8a048, { o: [0.295, 0.115, 0.06], par: 'body' }),
      seg(0.29, 0.13, 0.05, 0.27, 0.235, 0.025, 0.032, 0.028, 0x5c626e, { t: PAT.plate, par: 'body' }),
      seg(0.30, 0.13, 0.07, 0.32, 0.235, 0.095, 0.032, 0.028, 0x5c626e, { t: PAT.plate, par: 'body' }),
      // Iron belt tool ring & forge punch tucked at right hip
      B(0.032, 0.075, 0.075, 0, 0, 0, 0x6a707c, { o: [-0.265, 0.105, 0.04], par: 'body' }),
      seg(-0.275, 0.12, 0.04, -0.29, -0.08, 0.06, 0.030, 0.030, 0x5a606c, { par: 'body' }),
    ],
  }),

  // 4. Vejja (Apothecary): plum herbalist robes with draped layered shawl/hooded-collar & botanical trim, lush layered emerald-green tied hair + braided bun + gilded pin + curved herb-sprig & golden blossom (NO hat!), pale pleated linen apron, hanging dried herb bundles, waist potion-vial bandolier with 4 faceted corked crystal phials
  n_apothecary: townsperson({
    tunic: 0x6f3e80, shirt: 0xd8cee6, legs: 0x42304e, boots: 0x344246, bootTrim: 0x526a6e,
    belt: 0x4c2858, buckle: 0xc8a44a, skin: 0xe0b088, hair: 0x3c8f3e, browTilt: 0.06,
    sleeves: 0x865698, bracer: 0xdfd6ea, collar: 0x583068,
    extra: [
      // Lush layered emerald-green tied hair (NO hat!) + sculpted waves + rear braided bun + gilded pins
      B(0.38, 0.12, 0.38, 0, 0, 0, 0x3c8f3e, { o: [0, 0.335, -0.01], t: PAT.streaks, par: 'head' }),
      B(0.34, 0.075, 0.34, 0, 0, 0, 0x4aa44c, { o: [0, 0.385, -0.015], r: [-0.06, 0, 0], t: PAT.streaks, par: 'head' }),
      B(0.38, 0.27, 0.11, 0, 0, 0, 0x327c34, { o: [0, 0.175, -0.155], r: [0.08, 0, 0], t: PAT.streaks, par: 'head' }),
      ...sym([
        // Sweeping side locks framing face & swept back over ears
        B(0.075, 0.23, 0.105, 0, 0, 0, 0x3c8f3e, { o: [-0.185, 0.215, 0.035], r: [0.10, 0.12, 0.12], t: PAT.streaks, par: 'head' }),
        B(0.068, 0.13, 0.095, 0, 0, 0, 0x469e48, { o: [-0.125, 0.31, 0.138], r: [0.16, 0.22, -0.22], t: PAT.streaks, par: 'head' }),
        seg(-0.175, 0.22, -0.02, -0.08, 0.24, -0.20, 0.056, 0.052, 0x348236, { t: PAT.bands, par: 'head' }),
      ]),
      // Coiled rear braided bun + criss-crossed gilded hairpins
      B(0.175, 0.165, 0.145, 0, 0, 0, 0x2e7230, { o: [0, 0.255, -0.245], r: [0.18, 0, 0], t: PAT.blotches, par: 'head' }),
      B(0.135, 0.125, 0.08, 0, 0, 0, 0x3c8c3e, { o: [0, 0.255, -0.29], r: [0.18, 0, 0], t: PAT.bands, par: 'head' }),
      seg(-0.13, 0.31, -0.23, 0.13, 0.20, -0.23, 0.024, 0.024, 0xd8b24c, { par: 'head' }),
      seg(0.12, 0.32, -0.225, -0.12, 0.21, -0.225, 0.022, 0.022, 0xc8a03e, { par: 'head' }),
      B(0.044, 0.044, 0.044, 0, 0, 0, 0xf2ca56, { o: [-0.13, 0.31, -0.23], par: 'head' }),
      // Curved herb-sprig & golden blossom tucked into hair
      seg(0.095, 0.34, 0.04, 0.165, 0.44, 0.065, 0.026, 0.026, 0x52ba44, { par: 'head' }),
      B(0.075, 0.034, 0.042, 0, 0, 0, 0x6ed858, { o: [0.155, 0.415, 0.062], r: [0.12, 0, -0.45], par: 'head' }),
      B(0.070, 0.032, 0.040, 0, 0, 0, 0x5ec84c, { o: [0.115, 0.435, 0.048], r: [-0.12, 0.22, 0.40], par: 'head' }),
      B(0.060, 0.056, 0.056, 0, 0, 0, 0xf4cc54, { o: [0.182, 0.462, 0.072], r: [0.4, 0.4, 0], par: 'head' }),
      B(0.032, 0.032, 0.032, 0, 0, 0, 0xd87628, { o: [0.188, 0.468, 0.088], par: 'head' }),
      // Draped sculpted layered herbalist shawl/hooded-collar & tailored botanical trim
      B(0.54, 0.105, 0.32, 0, 0, 0, 0x583068, { o: [0, 0.395, -0.01], r: [0.04, 0, 0], t: PAT.streaks, par: 'chest' }),
      B(0.32, 0.115, 0.13, 0, 0, 0, 0x4c285c, { o: [0, 0.425, -0.15], r: [-0.30, 0, 0], t: PAT.streaks, par: 'chest' }),
      B(0.45, 0.032, 0.295, 0, 0, 0, 0x5aa062, { o: [0, 0.345, -0.005], r: [0.04, 0, 0], t: PAT.bands, par: 'chest' }),
      ...sym([
        B(0.165, 0.115, 0.21, 0, 0, 0, 0x623674, { o: [-0.225, 0.37, 0.01], r: [0.06, 0.14, 0.32], t: PAT.streaks, par: 'chest' }),
        B(0.125, 0.028, 0.20, 0, 0, 0, 0x68b26e, { o: [-0.235, 0.325, 0.01], r: [0.06, 0.14, 0.32], par: 'chest' }),
      ]),
      // Pale pleated linen apron (bib + flared 3-panel pleated skirt + waist ties)
      B(0.28, 0.24, 0.035, 0, 0, 0, 0xdfd6ea, { o: [0, 0.145, 0.152], r: [0.04, 0, 0], t: PAT.streaks, par: 'chest' }),
      B(0.26, 0.40, 0.044, 0, 0, 0, 0xdfd6ea, { o: [0, -0.065, 0.156], r: [-0.08, 0, 0], t: PAT.streaks, par: 'body' }),
      ...sym([
        B(0.125, 0.39, 0.042, 0, 0, 0, 0xd2c6e0, { o: [-0.145, -0.065, 0.146], r: [-0.10, 0.18, -0.14], t: PAT.streaks, par: 'body' }),
        seg(-0.18, 0.13, 0.14, -0.21, 0.13, -0.13, 0.030, 0.022, 0xd8cee6, { par: 'body' }),
      ]),
      // Hanging dried herb bundles swinging at both hips
      B(0.085, 0.16, 0.075, -0.275, 0.10, -0.02, 0x5c8c4a, { o: [0, -0.09, 0], r: [0.08, 0, -0.12], t: PAT.blotches, a: 'sway', k: 0.45, n: 'herbL', par: 'body' }),
      B(0.055, 0.032, 0.055, 0, 0, 0, 0xa88a5c, { o: [0, -0.025, 0], par: 'herbL' }),
      B(0.070, 0.09, 0.065, 0, 0, 0, 0x9e72b8, { o: [0, -0.155, 0.015], r: [0.12, 0, 0], par: 'herbL' }),
      B(0.085, 0.16, 0.075, 0.275, 0.10, -0.02, 0x4e8244, { o: [0, -0.09, 0], r: [-0.08, 0, 0.12], t: PAT.blotches, a: 'sway', k: 0.42, n: 'herbR', par: 'body' }),
      B(0.055, 0.032, 0.055, 0, 0, 0, 0xa88a5c, { o: [0, -0.025, 0], par: 'herbR' }),
      B(0.068, 0.085, 0.060, 0, 0, 0, 0xe2be56, { o: [0, -0.155, -0.01], par: 'herbR' }),
      // Sculpted waist potion-vial bandolier holding 4 faceted corked crystal phials (PAT.crystal, ZERO glow!)
      B(0.41, 0.052, 0.068, 0, 0, 0, 0x5a3c24, { o: [0, 0.12, 0.184], t: PAT.plate, par: 'body' }),
      ...([-0.14, -0.048, 0.048, 0.14] as const).flatMap((vx, idx) => {
        const cols = [0xd8424a, 0x42c86a, 0x4298e0, 0xe8b238];
        const h = idx === 1 || idx === 2 ? 0.105 : 0.095;
        return [
          B(0.052, h, 0.052, 0, 0, 0, cols[idx], { o: [vx, 0.145, 0.198], r: [0, 0.785, 0], t: PAT.crystal, par: 'body' }),
          B(0.032, 0.028, 0.032, 0, 0, 0, 0xc8dce4, { o: [vx, 0.145 + h * 0.5 + 0.012, 0.198], par: 'body' }),
          B(0.028, 0.028, 0.028, 0, 0, 0, 0x9c764c, { o: [vx, 0.145 + h * 0.5 + 0.034, 0.198], par: 'body' }),
        ];
      }),
    ],
  }),

  // 5. Kāru (Tinker): ochre-gold multi-plate craftsman vest over dark quilted under-tunic, riveted steel-rimmed cap with angled brass goggles & crystal lenses, heavy iron-bound mechanical backpack with spinning notched brass cogwheel, copper tubing/coil & steel crescent wrench, twin brass-clasped tool pouches
  n_tinker: townsperson({
    tunic: 0xb88e32, shirt: 0x464c58, tunicPat: PAT.plate, legs: 0x3e4048, boots: 0x4a382a, bootTrim: 0x626672,
    belt: 0x4c341e, buckle: 0xd8aa3e, skin: 0xd0a078, hair: 0x3c2e24,
    sleeves: 0x464c58, bracer: 0x684c2c, collar: 0x866620,
    extra: [
      // Short hair peeking under riveted steel-rimmed leather mechanic cap
      B(0.35, 0.14, 0.10, 0, 0, 0, 0x3c2e24, { o: [0, 0.19, -0.155], par: 'head' }),
      B(0.38, 0.135, 0.39, 0, 0, 0, 0x444854, { o: [0, 0.335, -0.01], t: PAT.plate, par: 'head' }),
      B(0.32, 0.062, 0.34, 0, 0, 0, 0x525664, { o: [0, 0.41, -0.01], t: PAT.plate, par: 'head' }),
      B(0.41, 0.042, 0.46, 0, 0, 0, 0x323640, { o: [0, 0.295, 0.045], r: [0.10, 0, 0], t: PAT.plate, par: 'head' }),
      B(0.40, 0.042, 0.41, 0, 0, 0, 0x3c2818, { o: [0, 0.34, 0], par: 'head' }),
      // Angled brass workshop goggles with crystal lenses & flip-down loupe on left eye
      ...sym([
        B(0.115, 0.105, 0.065, 0, 0, 0, 0xd4a63a, { o: [-0.092, 0.345, 0.20], r: [-0.14, 0.14, 0], t: PAT.plate, par: 'head' }),
        B(0.080, 0.074, 0.072, 0, 0, 0, 0x76c4d6, { o: [-0.092, 0.345, 0.205], r: [-0.14, 0.14, 0], t: PAT.crystal, par: 'head' }),
        B(0.032, 0.032, 0.032, 0, 0, 0, 0xc89a32, { o: [-0.192, 0.345, 0.05], par: 'head' }),
      ]),
      B(0.058, 0.034, 0.042, 0, 0, 0, 0xd4a63a, { o: [0, 0.345, 0.205], par: 'head' }),
      B(0.065, 0.062, 0.038, 0, 0, 0, 0xb8862c, { o: [0.115, 0.375, 0.235], r: [-0.24, -0.22, 0.2], t: PAT.plate, par: 'head' }),
      // Multi-plate craftsman vest overlay & chest pocket with brass clasps
      ...sym([
        B(0.155, 0.17, 0.044, 0, 0, 0, 0xc49838, { o: [-0.125, 0.29, 0.150], r: [0.05, 0.12, 0.08], t: PAT.plate, par: 'chest' }),
        B(0.032, 0.032, 0.028, 0, 0, 0, 0x525662, { o: [-0.165, 0.345, 0.168], par: 'chest' }),
        seg(-0.15, 0.41, 0.12, -0.15, 0.08, 0.15, 0.044, 0.024, 0x4c341e, { par: 'chest' }),
      ]),
      // Heavy iron-bound mechanical backpack with frame straps & riveted casing
      B(0.36, 0.40, 0.21, 0, 0, 0, 0x4e525c, { o: [0, 0.23, -0.245], t: PAT.plate, par: 'chest' }),
      B(0.39, 0.058, 0.23, 0, 0, 0, 0x323640, { o: [0, 0.37, -0.245], t: PAT.plate, par: 'chest' }),
      B(0.39, 0.058, 0.23, 0, 0, 0, 0x323640, { o: [0, 0.09, -0.245], t: PAT.plate, par: 'chest' }),
      B(0.18, 0.20, 0.06, 0, 0, 0, 0x5c606c, { o: [0.06, 0.22, -0.365], t: PAT.plate, par: 'chest' }),
      // Spinning notched brass cogwheel (8-tooth silhouette via crossed bars + beveled rim + axle)
      B(0.20, 0.20, 0.048, -0.13, 0.44, -0.31, 0xd6a83c, { t: PAT.plate, a: 'spinz', k: 0.38, n: 'gear', par: 'chest' }),
      B(0.27, 0.058, 0.044, 0, 0, 0, 0xd6a83c, { par: 'gear' }),
      B(0.058, 0.27, 0.044, 0, 0, 0, 0xd6a83c, { par: 'gear' }),
      B(0.25, 0.052, 0.042, 0, 0, 0, 0xc89a32, { r: [0, 0, 0.785], par: 'gear' }),
      B(0.052, 0.25, 0.042, 0, 0, 0, 0xc89a32, { r: [0, 0, 0.785], par: 'gear' }),
      B(0.082, 0.082, 0.072, 0, 0, 0, 0x525660, { par: 'gear' }),
      // Copper tubing & coiled pressure canister mounted on backpack flank
      seg(0.16, 0.36, -0.27, 0.23, 0.28, -0.29, 0.036, 0.036, 0xc26e3c, { t: PAT.plate, par: 'chest' }),
      seg(0.23, 0.28, -0.29, 0.22, 0.14, -0.27, 0.036, 0.036, 0xb86234, { t: PAT.plate, par: 'chest' }),
      B(0.095, 0.14, 0.095, 0, 0, 0, 0xb86436, { o: [0.22, 0.20, -0.27], t: PAT.bands, par: 'chest' }),
      B(0.11, 0.028, 0.11, 0, 0, 0, 0xd6a83c, { o: [0.22, 0.26, -0.27], par: 'chest' }),
      B(0.11, 0.028, 0.11, 0, 0, 0, 0xd6a83c, { o: [0.22, 0.14, -0.27], par: 'chest' }),
      // Protruding sculpted steel crescent wrench (shaft + twin open crescent jaws + thumb worm)
      seg(0.09, 0.31, -0.25, 0.18, 0.59, -0.22, 0.046, 0.036, 0x9aa2b0, { t: PAT.plate, par: 'chest' }),
      B(0.135, 0.055, 0.044, 0, 0, 0, 0x8e96a4, { o: [0.19, 0.59, -0.22], r: [0.08, 0, -0.28], t: PAT.plate, par: 'chest' }),
      B(0.042, 0.095, 0.044, 0, 0, 0, 0xa8b0be, { o: [0.145, 0.645, -0.215], r: [0.08, 0, -0.18], par: 'chest' }),
      B(0.042, 0.085, 0.044, 0, 0, 0, 0xa8b0be, { o: [0.245, 0.625, -0.215], r: [0.08, 0, -0.36], par: 'chest' }),
      B(0.046, 0.032, 0.048, 0, 0, 0, 0xd6a83c, { o: [0.195, 0.565, -0.22], r: [0, 0, -0.28], par: 'chest' }),
      // Twin brass-clasped caliper/tool pouches on hips with protruding tools
      ...sym([
        B(0.10, 0.155, 0.155, 0, 0, 0, 0x6a4a2a, { o: [-0.275, 0.105, 0.02], t: PAT.plate, par: 'body' }),
        B(0.112, 0.058, 0.165, 0, 0, 0, 0x54381e, { o: [-0.275, 0.162, 0.02], par: 'body' }),
        B(0.038, 0.044, 0.048, 0, 0, 0, 0xd6a83c, { o: [-0.328, 0.132, 0.04], par: 'body' }),
      ]),
      // Protruding brass calipers & screwdriver handle in pouches
      seg(-0.275, 0.16, 0.06, -0.295, 0.27, 0.08, 0.024, 0.024, 0xd8aa3e, { par: 'body' }),
      seg(-0.275, 0.16, 0.06, -0.245, 0.26, 0.09, 0.024, 0.024, 0xd8aa3e, { par: 'body' }),
      seg(0.275, 0.16, 0.04, 0.295, 0.265, 0.05, 0.032, 0.032, 0x8e4c28, { par: 'body' }),
    ],
  }),

  // 6. Rehakār (Runescribe): deep cobalt layered scholar's robes (PAT.runes) with gilded stole & waist sash, cascading multi-layered silver-white hair + slim gilded brow circlet (NO hat!), billowing midnight cape with gilded shoulder clasps & rune hem, ornate strapped scroll tube with parchment & brass ink-vial
  n_runescribe: townsperson({
    tunic: 0x2e3f8c, shirt: 0x1e2858, tunicPat: PAT.runes, legs: 0x26326a, boots: 0x262638, bootTrim: 0xc8a042,
    belt: 0x1c2654, buckle: 0xe0b84a, skin: 0xe0b088, hair: 0xdce0ea, browTilt: 0.05,
    sleeves: 0x2e3f8c, bracer: 0xc8a042, collar: 0x1e2a62, hem: 0x243476,
    extra: [
      // Cascading multi-layered silver-white hair (NO hat!) + trim beard + slim gilded brow circlet
      B(0.38, 0.11, 0.38, 0, 0, 0, 0xdce0ea, { o: [0, 0.335, -0.015], t: PAT.streaks, par: 'head' }),
      B(0.34, 0.068, 0.34, 0, 0, 0, 0xe8ecf4, { o: [0, 0.382, -0.02], t: PAT.streaks, par: 'head' }),
      B(0.39, 0.34, 0.115, 0, 0, 0, 0xc8cedc, { o: [0, 0.145, -0.172], r: [0.10, 0, 0], t: PAT.streaks, par: 'head' }),
      B(0.33, 0.24, 0.095, 0, 0, 0, 0xb8bfd0, { o: [0, -0.055, -0.205], r: [0.16, 0, 0], t: PAT.streaks, par: 'head' }),
      B(0.24, 0.16, 0.075, 0, 0, 0, 0xaab2c4, { o: [0, -0.195, -0.232], r: [0.20, 0, 0], t: PAT.streaks, par: 'head' }),
      ...sym([
        B(0.072, 0.26, 0.105, 0, 0, 0, 0xdce0ea, { o: [-0.186, 0.185, 0.02], r: [0.06, 0.12, 0.10], t: PAT.streaks, par: 'head' }),
        B(0.054, 0.16, 0.075, 0, 0, 0, 0xcbd1e0, { o: [-0.175, 0.025, 0.04], r: [0.10, 0.14, 0.14], t: PAT.streaks, par: 'head' }),
      ]),
      B(0.11, 0.095, 0.058, 0, 0, 0, 0xd4d8e4, { o: [0, 0.022, 0.158], r: [0.16, 0, 0], par: 'head' }),
      // Slim gilded scholar brow circlet with central lapis stone (zero glow!)
      B(0.37, 0.032, 0.37, 0, 0, 0, 0xe0b84a, { o: [0, 0.292, 0.002], r: [-0.04, 0, 0], t: PAT.plate, par: 'head' }),
      B(0.052, 0.052, 0.034, 0, 0, 0, 0x3464b8, { o: [0, 0.296, 0.186], r: [0, 0, 0.785], t: PAT.crystal, par: 'head' }),
      // Layered scholar robes: gilded front stole, flared lower robe skirts & folded waist sash
      ...sym([
        B(0.058, 0.40, 0.032, 0, 0, 0, 0xc8a042, { o: [-0.092, 0.22, 0.154], r: [0.05, 0.08, 0.06], t: PAT.runes, par: 'chest' }),
        B(0.062, 0.34, 0.036, 0, 0, 0, 0xc8a042, { o: [-0.095, -0.05, 0.162], r: [-0.10, 0.06, -0.04], t: PAT.runes, par: 'body' }),
        B(0.16, 0.38, 0.068, 0, 0, 0, 0x26367a, { o: [-0.165, -0.08, 0.115], r: [-0.12, 0.24, -0.14], t: PAT.runes, par: 'body' }),
        B(0.14, 0.078, 0.15, 0, 0, 0, 0x36489a, { o: [-0.01, -0.22, 0], r: [0.08, 0, 0], t: PAT.runes, par: 'arm' }),
      ]),
      B(0.11, 0.095, 0.052, 0, 0, 0, 0xd8b048, { o: [0.02, 0.11, 0.162], par: 'body' }),
      B(0.075, 0.26, 0.032, 0.02, 0.09, 0.168, 0x243478, { o: [0.01, -0.13, 0], r: [-0.08, 0, -0.06], t: PAT.runes, a: 'sway', k: 0.35, n: 'r_sash', par: 'body' }),
      B(0.082, 0.045, 0.036, 0, 0, 0, 0xdcb44a, { o: [0.01, -0.245, 0.004], par: 'r_sash' }),
      // Billowing velocity-swayed midnight cape with gilded shoulder clasps, chest chain & rune hem
      B(0.52, 0.78, 0.058, 0, 0.40, -0.16, 0x1f2b62, { o: [0, -0.39, 0], t: PAT.runes, a: 'cape', n: 'cape', par: 'chest' }),
      B(0.54, 0.072, 0.064, 0, 0, 0, 0xc8a042, { o: [0, -0.76, 0], t: PAT.runes, par: 'cape' }),
      ...sym([
        B(0.13, 0.66, 0.050, 0, 0, 0, 0x1a2454, { o: [-0.25, -0.34, 0.04], r: [0.04, 0.30, 0.10], t: PAT.streaks, par: 'cape' }),
        B(0.078, 0.078, 0.046, 0, 0, 0, 0xe0b84a, { o: [-0.155, 0.395, 0.148], r: [0, 0, 0.785], t: PAT.plate, par: 'chest' }),
      ]),
      seg(-0.14, 0.385, 0.162, 0, 0.345, 0.168, 0.022, 0.022, 0xe0b84a, { par: 'chest' }),
      seg(0, 0.345, 0.168, 0.14, 0.385, 0.162, 0.022, 0.022, 0xe0b84a, { par: 'chest' }),
      // Ornate strapped scroll tube (sway) with protruding rolled parchment + diagonal strap
      seg(0.17, 0.39, 0.145, -0.22, 0.04, 0.13, 0.036, 0.022, 0x623c20, { par: 'chest' }),
      B(0.088, 0.088, 0.34, -0.285, 0.08, -0.02, 0x623c20, { r: [0.36, 0, 0.12], t: PAT.plate, a: 'sway', k: 0.35, n: 'scase', par: 'body' }),
      B(0.104, 0.104, 0.042, 0, 0, 0, 0xd4ac44, { o: [0, 0, 0.125], par: 'scase' }),
      B(0.104, 0.104, 0.042, 0, 0, 0, 0xd4ac44, { o: [0, 0, -0.145], par: 'scase' }),
      B(0.064, 0.064, 0.115, 0, 0, 0, 0xefe4c6, { o: [0, 0, 0.185], t: PAT.bands, par: 'scase' }),
      // Brass ink-vial & feathered quill tucked at opposite hip
      B(0.066, 0.085, 0.066, 0.275, 0.11, 0.06, 0xd4ac44, { o: [0, -0.055, 0], t: PAT.plate, a: 'sway', k: 0.42, n: 'inkvial', par: 'body' }),
      B(0.042, 0.032, 0.042, 0, 0, 0, 0x222634, { o: [0, -0.005, 0], par: 'inkvial' }),
      seg(0, -0.01, 0, 0.045, 0.135, -0.02, 0.026, 0.016, 0xf0eadc, { t: PAT.plumes, par: 'inkvial' }),
    ],
  }),

  // 7. Posak (Beastcaller): sea-teal ranger coat, pale carved bone-rimmed hood/crest with twin curved bone horn spurs, layered shaggy fur shoulder pelt & trailing fur-hemmed hunter's cape, carved bone-fang talisman necklace, hunting knife sheath, horn whistle & coiled hemp snare
  n_beastcaller: townsperson({
    tunic: 0x287c6e, shirt: 0x463a2e, tunicPat: PAT.streaks, legs: 0x463c32, boots: 0x4a3422, bootTrim: 0x7c5c3c,
    belt: 0x442e1c, buckle: 0xe6dec8, skin: 0xb88860, hair: 0x2a2018, browTilt: -0.06,
    sleeves: 0x246e62, bracer: 0x5c3e24, collar: 0x68482c,
    extra: [
      // Pale carved bone-rimmed ranger hood/crest with twin curved multi-segment bone horn spurs
      B(0.40, 0.22, 0.41, 0, 0, 0, 0x226256, { o: [0, 0.295, -0.03], t: PAT.streaks, par: 'head' }),
      B(0.36, 0.19, 0.12, 0, 0, 0, 0x1c5248, { o: [0, 0.145, -0.17], r: [0.16, 0, 0], t: PAT.streaks, par: 'head' }),
      B(0.42, 0.072, 0.43, 0, 0, 0, 0xece4d0, { o: [0, 0.345, 0.01], r: [-0.04, 0, 0], t: PAT.plate, par: 'head' }),
      B(0.16, 0.095, 0.072, 0, 0, 0, 0xf2ebd8, { o: [0, 0.355, 0.205], r: [0.12, 0, 0], t: PAT.runes, par: 'head' }),
      ...sym([
        // Cheek hood flaps & curved 2-segment carved bone horn spurs sweeping up & back
        B(0.068, 0.22, 0.14, 0, 0, 0, 0x226256, { o: [-0.195, 0.185, 0.01], r: [0, 0.14, 0.08], t: PAT.streaks, par: 'head' }),
        seg(-0.185, 0.36, 0.04, -0.265, 0.46, 0.00, 0.056, 0.056, 0xe8e0ca, { t: PAT.plate, par: 'head' }),
        seg(-0.265, 0.46, 0.00, -0.295, 0.57, -0.07, 0.038, 0.038, 0xf4eedc, { par: 'head' }),
      ]),
      // Layered shaggy fur-trimmed shoulder pelt draped across shoulders with jagged fur tufts
      B(0.60, 0.135, 0.35, 0, 0, 0, 0x6a482c, { o: [0, 0.395, -0.015], r: [0.05, 0, 0], t: PAT.blotches, par: 'chest' }),
      B(0.56, 0.075, 0.37, 0, 0, 0, 0x8a6646, { o: [0, 0.335, -0.005], t: PAT.streaks, par: 'chest' }),
      ...sym([
        B(0.19, 0.125, 0.25, 0, 0, 0, 0x765234, { o: [-0.245, 0.375, -0.005], r: [0.04, 0.12, 0.30], t: PAT.blotches, par: 'chest' }),
        B(0.12, 0.095, 0.14, 0, 0, 0, 0x8e6a4a, { o: [-0.285, 0.305, 0.04], r: [0.14, 0.16, 0.38], t: PAT.streaks, par: 'chest' }),
        B(0.16, 0.28, 0.056, 0, 0, 0, 0x246e62, { o: [-0.17, -0.07, 0.08], r: [-0.10, 0.26, -0.14], t: PAT.streaks, par: 'body' }),
      ]),
      // Trailing hunter's cape with thick shaggy fur hem
      B(0.50, 0.72, 0.058, 0, 0.39, -0.17, 0x5c3e24, { o: [0, -0.36, 0], t: PAT.streaks, a: 'cape', n: 'h_cape', par: 'chest' }),
      B(0.54, 0.095, 0.078, 0, 0, 0, 0x846040, { o: [0, -0.70, 0], t: PAT.blotches, par: 'h_cape' }),
      ...sym([
        B(0.15, 0.12, 0.068, 0, 0, 0, 0x745234, { o: [-0.21, -0.66, 0.01], r: [0, 0, 0.18], t: PAT.streaks, par: 'h_cape' }),
      ]),
      // Carved bone-fang talisman necklace across chest (cord + 5 graduated angled fangs)
      seg(-0.14, 0.365, 0.145, 0, 0.295, 0.162, 0.024, 0.022, 0x4c3420, { par: 'chest' }),
      seg(0, 0.295, 0.162, 0.14, 0.365, 0.145, 0.024, 0.022, 0x4c3420, { par: 'chest' }),
      ...([-0.10, -0.05, 0, 0.05, 0.10] as const).map((bx, i) =>
        B(0.028, i === 2 ? 0.105 : (i === 1 || i === 3 ? 0.085 : 0.068), 0.028, 0, 0, 0, 0xece4d0, {
          o: [bx, 0.275 + Math.abs(bx) * 0.45, 0.168],
          r: [0.16, 0, bx * 1.8],
          par: 'chest',
        }),
      ),
      // Carved bone horn whistle hung on leather cord at left chest
      seg(0.08, 0.36, 0.15, 0.125, 0.21, 0.162, 0.018, 0.018, 0x4a321e, { par: 'chest' }),
      seg(0.12, 0.215, 0.162, 0.165, 0.145, 0.172, 0.036, 0.036, 0xe8e0ca, { t: PAT.bands, par: 'chest' }),
      B(0.044, 0.028, 0.044, 0, 0, 0, 0x5c3e24, { o: [0.162, 0.148, 0.172], r: [0.1, 0, -0.5], par: 'chest' }),
      // Angled hunting knife sheath with carved bone pommel at right hip
      seg(-0.25, 0.11, 0.06, -0.305, -0.08, 0.11, 0.062, 0.072, 0x4e321c, { t: PAT.plate, par: 'body' }),
      B(0.044, 0.042, 0.052, 0, 0, 0, 0xc8a048, { o: [-0.308, -0.085, 0.112], r: [0.22, 0, 0.24], par: 'body' }),
      B(0.082, 0.024, 0.042, 0, 0, 0, 0x6c6e78, { o: [-0.248, 0.125, 0.056], r: [0.22, 0, 0.24], par: 'body' }),
      seg(-0.245, 0.13, 0.055, -0.225, 0.225, 0.032, 0.042, 0.042, 0xe6dec8, { t: PAT.bands, par: 'body' }),
      // Coiled hemp snare bundle at left hip (multi-loop rope rings)
      B(0.078, 0.145, 0.145, 0, 0, 0, 0xb8a076, { o: [0.275, 0.085, 0.02], r: [0.12, 0, 0.10], t: PAT.bands, par: 'body' }),
      B(0.086, 0.115, 0.115, 0, 0, 0, 0xa28a62, { o: [0.282, 0.085, 0.02], r: [0.68, 0, 0.10], t: PAT.bands, par: 'body' }),
      B(0.095, 0.042, 0.042, 0, 0, 0, 0x4e321c, { o: [0.275, 0.145, 0.02], par: 'body' }),
    ],
  }),

  // 8. Deserter: weathered ash-grey sand-country lamellar armor (PAT.plate), multi-fold crimson desert headscarf/helm with iron skullcap, cheek/face-wrap & billowing scarf tail, asymmetric iron & leather pauldrons, diagonal bandolier, belted rations + waterskin & tattered desert cloak (STRICTLY ZERO GLOWING BOXES!)
  n_deserter: townsperson({
    tunic: 0x585a62, shirt: 0x86765c, tunicPat: PAT.plate, legs: 0x464442, boots: 0x383840, bootTrim: 0x5a5c66,
    belt: 0x3c2e22, buckle: 0x7a7c86, skin: 0xa8a4a6, hair: 0x2c2828, eye: SAND_EYE, browTilt: -0.12,
    sleeves: 0x4c4e56, bracer: 0x42444c, collar: 0x8a2820, hem: 0x44464e,
    extra: [
      // Multi-fold crimson desert headscarf/helm with riveted iron skullcap, cheek/face-wrap & billowing scarf tail (ZERO glow!)
      B(0.39, 0.115, 0.40, 0, 0, 0, 0x8a2820, { o: [0, 0.315, 0.0], r: [-0.04, 0, 0.04], t: PAT.bands, par: 'head' }),
      B(0.41, 0.068, 0.41, 0, 0, 0, 0x742018, { o: [0, 0.285, 0.01], r: [0.06, 0, -0.06], t: PAT.streaks, par: 'head' }),
      B(0.34, 0.095, 0.34, 0, 0, 0, 0x464852, { o: [0, 0.395, -0.01], t: PAT.plate, par: 'head' }),
      B(0.24, 0.048, 0.26, 0, 0, 0, 0x565864, { o: [0, 0.45, -0.01], t: PAT.plate, par: 'head' }),
      // Draped lower face-wrap & cheek-guards
      B(0.37, 0.115, 0.14, 0, 0, 0, 0x78221a, { o: [0, 0.072, 0.125], r: [0.08, 0, 0], t: PAT.bands, par: 'head' }),
      B(0.34, 0.065, 0.10, 0, 0, 0, 0x8e2c22, { o: [0, 0.122, 0.145], r: [0.06, 0, -0.05], t: PAT.streaks, par: 'head' }),
      ...sym([
        B(0.065, 0.22, 0.15, 0, 0, 0, 0x6e1e18, { o: [-0.185, 0.175, 0.01], r: [0, 0.12, 0.06], t: PAT.streaks, par: 'head' }),
      ]),
      // 2-segment billowing crimson headscarf tail
      B(0.13, 0.22, 0.045, 0.08, 0.24, -0.208, 0x8a2820, { o: [0, -0.11, 0], t: PAT.streaks, a: 'sway', k: 0.45, n: 'd_scarf', par: 'head' }),
      B(0.105, 0.18, 0.038, 0, 0, 0, 0x722018, { o: [0.02, -0.27, -0.025], r: [0.16, 0, -0.12], t: PAT.streaks, par: 'd_scarf' }),
      // Weathered lamellar chest armor plates, angled rib guards & segmented waist faulds
      B(0.41, 0.12, 0.052, 0, 0, 0, 0x545660, { o: [0, 0.30, 0.152], r: [0.06, 0, 0], t: PAT.plate, par: 'chest' }),
      B(0.38, 0.11, 0.050, 0, 0, 0, 0x484a54, { o: [0, 0.20, 0.156], r: [0.04, 0, 0], t: PAT.plate, par: 'chest' }),
      B(0.35, 0.095, 0.048, 0, 0, 0, 0x3e4048, { o: [0, 0.11, 0.154], r: [-0.04, 0, 0], t: PAT.plate, par: 'chest' }),
      ...sym([
        B(0.155, 0.20, 0.046, 0, 0, 0, 0x4a4c56, { o: [-0.15, -0.04, 0.138], r: [-0.16, 0.22, -0.14], t: PAT.plate, par: 'body' }),
        B(0.145, 0.12, 0.042, 0, 0, 0, 0x3c3e46, { o: [-0.155, -0.155, 0.152], r: [-0.20, 0.22, -0.14], t: PAT.plate, par: 'body' }),
      ]),
      // Weathered chest strap & diagonal bandolier (front + back) with iron buckle
      seg(-0.19, 0.39, 0.142, 0.19, 0.04, 0.152, 0.050, 0.024, 0x4c3828, { t: PAT.plate, par: 'chest' }),
      seg(-0.19, 0.39, -0.145, 0.19, 0.04, -0.14, 0.050, 0.024, 0x402e20, { par: 'chest' }),
      B(0.068, 0.058, 0.032, 0, 0, 0, 0x7a7e88, { o: [-0.04, 0.25, 0.165], r: [0, 0, -0.65], par: 'chest' }),
      // Asymmetric layered pauldrons: heavy 3-tier iron pauldron on left arm (arm') vs strapped leather-iron guard on right arm (arm)
      B(0.24, 0.125, 0.25, 0, 0, 0, 0x525660, { o: [0.025, 0.04, 0], r: [0, 0, -0.22], t: PAT.plate, par: 'arm' + "'" }),
      B(0.21, 0.095, 0.22, 0, 0, 0, 0x3e404a, { o: [0.042, 0.105, 0], r: [0, 0, -0.30], t: PAT.plate, par: 'arm' + "'" }),
      B(0.18, 0.085, 0.20, 0, 0, 0, 0x626672, { o: [0.055, -0.035, 0], r: [0, 0, -0.14], t: PAT.plate, par: 'arm' + "'" }),
      B(0.195, 0.105, 0.21, 0, 0, 0, 0x6c5844, { o: [-0.015, 0.032, 0], r: [0, 0, 0.22], t: PAT.plate, par: 'arm' }),
      B(0.14, 0.058, 0.18, 0, 0, 0, 0x545662, { o: [-0.045, 0.088, 0], r: [0, 0, 0.34], t: PAT.plate, par: 'arm' }),
      B(0.044, 0.072, 0.044, 0, 0, 0, 0x6e727e, { o: [-0.088, 0.115, 0], r: [0, 0, 0.42], par: 'arm' }),
      // Belted desert rations pack (right hip) + curved leather waterskin with wooden stopper (left hip)
      B(0.11, 0.145, 0.145, 0, 0, 0, 0x7c684e, { o: [-0.275, 0.095, 0.03], t: PAT.bands, par: 'body' }),
      B(0.118, 0.028, 0.152, 0, 0, 0, 0x423222, { o: [-0.275, 0.10, 0.03], par: 'body' }),
      B(0.095, 0.135, 0.115, 0.275, 0.11, 0.04, 0x66462e, { o: [0, -0.075, 0], r: [0.14, 0, 0.12], t: PAT.plate, a: 'sway', k: 0.4, n: 'wskin', par: 'body' }),
      B(0.048, 0.042, 0.048, 0, 0, 0, 0x4c3420, { o: [0, -0.005, 0.01], par: 'wskin' }),
      B(0.034, 0.032, 0.034, 0, 0, 0, 0x9c7c56, { o: [0, 0.024, 0.014], par: 'wskin' }),
      // Rugged tattered desert cloak with asymmetric split hem (cape)
      B(0.46, 0.64, 0.052, 0, 0.39, -0.16, 0x483834, { o: [0, -0.32, 0], t: PAT.streaks, a: 'cape', n: 'd_cape', par: 'chest' }),
      B(0.20, 0.18, 0.048, 0, 0, 0, 0x3c2e2a, { o: [-0.125, -0.68, 0], r: [0.06, 0, 0.08], t: PAT.streaks, par: 'd_cape' }),
      B(0.13, 0.12, 0.046, 0, 0, 0, 0x362824, { o: [0.145, -0.65, 0], r: [0.08, 0, -0.12], t: PAT.streaks, par: 'd_cape' }),
      B(0.11, 0.09, 0.044, 0, 0, 0, 0x42322e, { o: [0.02, -0.63, 0], r: [0.04, 0, 0.05], par: 'd_cape' }),
    ],
  }),

  // 9. Householder (n_walker): earthy layered traveler's tunic, worn cloth cap & folded shoulder mantle, pleated grey-linen travel apron, diagonal hemp carrying harness over shoulders holding bulbous multi-tiered earthenware clay pot on back AND rune-incised cut stone slab lashed cleanly over it
  n_walker: townsperson({
    tunic: 0x6a5840, shirt: 0xbfb298, tunicPat: PAT.streaks, legs: 0x4a4640, boots: 0x443424, bootTrim: 0x624e38,
    belt: 0x523c26, buckle: 0x989488, skin: 0xe0b088, hair: 0x544434, browTilt: 0.06,
    sleeves: 0x62503a, bracer: 0x7c6a52, collar: 0x544432,
    extra: [
      // Hair & weathered peaked traveler's cloth cap with angled brim
      B(0.36, 0.15, 0.36, 0, 0, 0, 0x544434, { o: [0, 0.285, -0.02], t: PAT.streaks, par: 'head' }),
      B(0.35, 0.18, 0.095, 0, 0, 0, 0x4a3b2c, { o: [0, 0.165, -0.155], t: PAT.streaks, par: 'head' }),
      B(0.39, 0.12, 0.40, 0, 0, 0, 0x5a4a34, { o: [0, 0.34, -0.005], r: [-0.04, 0, 0], t: PAT.streaks, par: 'head' }),
      B(0.32, 0.062, 0.34, 0, 0, 0, 0x66543c, { o: [0, 0.405, -0.015], r: [-0.06, 0, 0], t: PAT.streaks, par: 'head' }),
      B(0.41, 0.040, 0.44, 0, 0, 0, 0x4a3c2a, { o: [0, 0.30, 0.045], r: [0.12, 0, 0], par: 'head' }),
      // Folded earthy shoulder mantle draped over chest & back
      B(0.54, 0.115, 0.33, 0, 0, 0, 0x5a4c3a, { o: [0, 0.395, -0.01], r: [0.05, 0, 0], t: PAT.streaks, par: 'chest' }),
      ...sym([
        B(0.165, 0.11, 0.23, 0, 0, 0, 0x645440, { o: [-0.22, 0.365, 0.0], r: [0.06, 0.12, 0.28], t: PAT.streaks, par: 'chest' }),
        B(0.135, 0.13, 0.048, 0, 0, 0, 0x504232, { o: [-0.115, 0.31, 0.145], r: [0.10, 0.14, 0.20], t: PAT.streaks, par: 'chest' }),
      ]),
      // Pleated grey-linen travel apron (center + angled side pleats)
      B(0.28, 0.38, 0.046, 0, 0, 0, 0x7a7e88, { o: [0, -0.06, 0.156], r: [-0.08, 0, 0], t: PAT.streaks, par: 'body' }),
      ...sym([
        B(0.12, 0.36, 0.044, 0, 0, 0, 0x6c707a, { o: [-0.145, -0.055, 0.144], r: [-0.10, 0.18, -0.14], t: PAT.streaks, par: 'body' }),
      ]),
      // Sculpted diagonal hemp carrying harness over shoulders + chest crossbar & toggle
      ...sym([
        seg(-0.155, 0.425, 0.135, -0.135, 0.08, 0.152, 0.046, 0.024, 0xbca882, { t: PAT.bands, par: 'chest' }),
        seg(-0.155, 0.425, 0.135, -0.155, 0.415, -0.155, 0.046, 0.028, 0xbca882, { t: PAT.bands, par: 'chest' }),
        seg(-0.155, 0.415, -0.155, -0.14, 0.08, -0.25, 0.046, 0.024, 0xaa9672, { t: PAT.bands, par: 'chest' }),
      ]),
      seg(-0.145, 0.25, 0.155, 0.145, 0.25, 0.155, 0.036, 0.022, 0xc8b48c, { t: PAT.bands, par: 'chest' }),
      B(0.056, 0.044, 0.034, 0, 0, 0, 0x6a4c2e, { o: [0, 0.25, 0.165], par: 'chest' }),
      // Iconic bulbous multi-tiered earthenware clay pot carried on back (foot-ring, lower belly, wide banded belly, upper shoulder, neck, flared rim, dark opening, side lug handles)
      B(0.16, 0.048, 0.16, 0, 0, 0, 0x7c4424, { o: [0, 0.035, -0.275], par: 'chest' }),
      B(0.23, 0.095, 0.22, 0, 0, 0, 0x92522e, { o: [0, 0.10, -0.275], t: PAT.bands, par: 'chest' }),
      B(0.29, 0.16, 0.27, 0, 0, 0, 0xaa663e, { o: [0, 0.215, -0.275], t: PAT.bands, par: 'chest' }),
      B(0.24, 0.085, 0.23, 0, 0, 0, 0x9c5a34, { o: [0, 0.325, -0.275], t: PAT.bands, par: 'chest' }),
      B(0.165, 0.075, 0.165, 0, 0, 0, 0x945430, { o: [0, 0.395, -0.275], par: 'chest' }),
      B(0.215, 0.042, 0.215, 0, 0, 0, 0xb8744a, { o: [0, 0.442, -0.275], par: 'chest' }),
      B(0.135, 0.024, 0.135, 0, 0, 0, 0x381e12, { o: [0, 0.456, -0.275], par: 'chest' }),
      ...sym([
        B(0.042, 0.085, 0.048, 0, 0, 0, 0x8e502c, { o: [-0.155, 0.295, -0.275], r: [0, 0, -0.25], par: 'chest' }),
      ]),
      // Rune-incised cut stone slab lashed cleanly over the clay pot with diagonal hemp cords
      B(0.34, 0.33, 0.072, 0, 0, 0, 0x888c94, { o: [0, 0.235, -0.44], r: [0.06, 0, 0], t: PAT.runes, par: 'chest' }),
      B(0.36, 0.052, 0.086, 0, 0, 0, 0x9c9ea6, { o: [0, 0.385, -0.432], r: [0.06, 0, 0], t: PAT.masonry, par: 'chest' }),
      B(0.35, 0.048, 0.084, 0, 0, 0, 0x767a82, { o: [0, 0.085, -0.448], r: [0.06, 0, 0], t: PAT.masonry, par: 'chest' }),
      // Criss-cross hemp lashing cords binding stone slab tightly onto the clay pot
      seg(-0.175, 0.34, -0.48, 0.175, 0.13, -0.48, 0.032, 0.024, 0xbca882, { t: PAT.bands, par: 'chest' }),
      seg(0.175, 0.34, -0.48, -0.175, 0.13, -0.48, 0.032, 0.024, 0xbca882, { t: PAT.bands, par: 'chest' }),
      ...sym([
        seg(-0.175, 0.24, -0.475, -0.16, 0.24, -0.16, 0.034, 0.030, 0xbca882, { t: PAT.bands, par: 'chest' }),
      ]),
    ],
  }),
};

// ============================================================================
// PART 2: MINIONS (MINION_MODELS, h = 0.5)
// ============================================================================
export const MINION_MODELS: Record<string, Part[]> = {
  // Sūlak: leafy emerald sprite with blooming crimson flower crown & orbiting leaf-sparks (20 parts)
  m_thornling: [
    B(0.28, 0.28, 0.26, 0, 0.24, 0, 0x4c9436, { t: PAT.blotches, a: 'squash', n: 'core' }),
    B(0.18, 0.16, 0.06, 0, 0.0, 0.125, 0x7ef266, { e: 0.75, a: 'pulse', par: 'core' }),
    ...sym([
      B(0.08, 0.10, 0.09, -0.09, -0.14, 0.01, 0x5c3e24, { a: 'legA', par: 'core' }),
      B(0.08, 0.12, 0.08, -0.16, 0.02, 0.02, 0x5aa83e, { r: [0, 0, 0.35], a: 'armA', par: 'core' }),
      B(0.065, 0.065, 0.03, -0.075, 0.06, 0.132, 0xffe46a, { e: 1, par: 'core' }),
      B(0.085, 0.028, 0.03, -0.075, 0.105, 0.135, 0x2d6420, { r: [0, 0, -0.15], par: 'core' }),
    ]),
    // Leafy collar petals & stem
    ...ring(4, (cx, sz) => B(0.13, 0.04, 0.10, cx * 0.14, 0.14, sz * 0.14, 0x3c822a, { r: [sz * 0.35, 0, -cx * 0.35], t: PAT.plumes, par: 'core' })),
    // Blooming crimson flower crown
    B(0.06, 0.09, 0.06, 0, 0.18, 0, 0x3e8028, { par: 'core' }),
    B(0.09, 0.07, 0.09, 0, 0.24, 0, 0xffd84a, { e: 0.9, a: 'pulse', par: 'core' }),
    ...ring(4, (cx, sz) => B(0.10, 0.05, 0.09, cx * 0.09, 0.24, sz * 0.09, 0xe63b2e, { r: [sz * 0.55, 0, -cx * 0.55], e: 0.4, t: PAT.plumes, par: 'core' })),
    // Orbiting leaf-sparks
    ...ring(4, (cx, sz, i) => B(0.055, 0.03, 0.07, 0, 0.30, 0, i % 2 ? 0x86ff6a : 0xffe46a, { o: [cx * 0.30, (i % 2 ? 0.05 : -0.04), sz * 0.30], r: [0.3, i * 0.8, 0.4], e: 0.95, a: 'orbitY' })),
  ],

  // Kanik: cyan crystal lantern-sprite with spinning geometric halo ring (19 parts)
  m_wisp: [
    B(0.18, 0.24, 0.18, 0, 0.32, 0, 0x3ae2e0, { r: [0, 0.785, 0], e: 0.9, t: PAT.crystal, a: 'bob', n: 'core' }),
    B(0.12, 0.14, 0.12, 0, 0, 0, 0xe8fffe, { r: [0.62, 0.785, 0], e: 1, a: 'pulse', par: 'core' }),
    // Miniature iron-silver lantern cage & finial
    B(0.24, 0.04, 0.24, 0, 0.14, 0, 0x4c6278, { t: PAT.plate, par: 'core' }),
    B(0.12, 0.08, 0.12, 0, 0.20, 0, 0x9ef8f4, { e: 0.85, t: PAT.crystal, par: 'core' }),
    B(0.20, 0.04, 0.20, 0, -0.14, 0, 0x4c6278, { t: PAT.plate, par: 'core' }),
    B(0.08, 0.09, 0.08, 0, -0.20, 0, 0x4fe6e0, { e: 0.8, par: 'core' }),
    ...ring(4, (cx, sz) => B(0.03, 0.26, 0.03, cx * 0.11, 0, sz * 0.11, 0x5c768e, { par: 'core' })),
    // Spinning geometric halo ring + tilted orbital crystal motes
    ...ring(4, (cx, sz) => B(0.07, 0.07, 0.07, 0, 0.32, 0, 0xa8fff8, { o: [cx * 0.29, 0, sz * 0.29], r: [0.62, 0.78, 0], e: 0.95, t: PAT.crystal, a: 'orbitY' })),
    ...ring(4, (cx, sz) => B(0.13, 0.025, 0.025, 0, 0.32, 0, 0x5af0ec, { o: [cx * 0.29, 0, sz * 0.29], r: [0, Math.atan2(cx, sz), 0], e: 0.8, a: 'orbitY' })),
    B(0.05, 0.05, 0.05, 0, 0.32, 0, 0xffffff, { o: [0, 0.28, 0], r: [0.5, 0.5, 0], e: 1, a: 'orbitX' }),
  ],

  // Jālak: floating iron-caged fire spirit with blazing ember flame core & orbiting sparks (20 parts)
  m_brazier: [
    B(0.24, 0.06, 0.24, 0, 0.18, 0, 0x302e38, { t: PAT.plate, a: 'bob', n: 'cage' }),
    B(0.16, 0.06, 0.16, 0, -0.05, 0, 0x24222c, { par: 'cage' }),
    B(0.26, 0.045, 0.26, 0, 0.26, 0, 0x3c3a44, { t: PAT.plate, par: 'cage' }),
    ...ring(4, (cx, sz) => B(0.035, 0.24, 0.035, cx * 0.115, 0.13, sz * 0.115, 0x36343e, { par: 'cage' })),
    // Blazing ember flame core + flickering flame tongues
    B(0.18, 0.20, 0.18, 0, 0.13, 0, 0xff6a1a, { r: [0, 0.785, 0], e: 0.95, t: PAT.ember, a: 'pulse', par: 'cage' }),
    B(0.11, 0.14, 0.11, 0, 0.14, 0, 0xfff098, { e: 1, a: 'pulse', par: 'cage' }),
    B(0.12, 0.14, 0.12, 0, 0.27, 0, 0xff8c24, { o: [0, 0.06, 0], r: [0.1, 0.4, 0], e: 0.95, t: PAT.ember, a: 'sway', par: 'cage' }),
    B(0.07, 0.12, 0.07, 0, 0.34, 0, 0xffe468, { o: [0, 0.05, 0], e: 1, a: 'sway', ap: 1.4, par: 'cage' }),
    B(0.06, 0.08, 0.06, 0, -0.10, 0, 0xff7a22, { e: 0.9, a: 'pulse', par: 'cage' }),
    // Orbiting fire sparks
    ...ring(4, (cx, sz, i) => B(0.055, 0.055, 0.055, 0, 0.34, 0, i % 2 ? 0xffe46a : 0xff7e26, { o: [cx * 0.28, (i % 2 ? 0.07 : -0.05), sz * 0.28], r: [0.6, 0.6, 0], e: 1, a: 'orbitY' })),
    ...ring(4, (cx, sz, i) => B(0.04, 0.04, 0.04, 0, 0.34, 0, 0xfff2a8, { o: [(i % 2 ? 0.04 : -0.04), cx * 0.26, sz * 0.26], e: 1, a: 'orbitX' })),
  ],

  // Jatuk: miniature violet shadow-bat/moth with articulated twin wings & glowing crest (19 parts)
  m_shade: [
    B(0.20, 0.18, 0.28, 0, 0.32, 0, 0x2e1f4c, { t: PAT.streaks, a: 'bob', n: 'body' }),
    B(0.22, 0.14, 0.14, 0, 0.03, 0.10, 0x4c327a, { t: PAT.plumes, par: 'body' }),
    B(0.16, 0.15, 0.16, 0, 0.06, 0.16, 0x342456, { par: 'body' }),
    // Glowing amethyst forehead crest & bright eyes + pointed moth-bat ears
    B(0.06, 0.11, 0.05, 0, 0.16, 0.20, 0xd496ff, { r: [-0.25, 0, 0], e: 1, t: PAT.crystal, a: 'pulse', par: 'body' }),
    ...sym([
      B(0.055, 0.055, 0.03, -0.055, 0.08, 0.24, 0xe4c4ff, { e: 1, par: 'body' }),
      B(0.055, 0.11, 0.04, -0.08, 0.16, 0.13, 0x462e72, { r: [-0.15, 0, 0.42], par: 'body' }),
      // Articulated twin wings (wingA -> wingA2) + glowing wing vein & lower lobe
      B(0.24, 0.035, 0.22, -0.10, 0.04, 0.02, 0x7c46d6, { o: [-0.12, 0, 0], t: PAT.plumes, e: 0.4, a: 'wingA', n: 'w1', par: 'body' }),
      B(0.22, 0.038, 0.04, 0, 0, 0, 0xc890ff, { o: [-0.11, 0.01, 0.09], e: 0.85, par: 'w1' }),
      B(0.22, 0.03, 0.18, -0.24, 0, 0, 0x9e64f8, { o: [-0.11, 0, -0.02], t: PAT.plumes, e: 0.6, a: 'wingA2', par: 'w1' }),
      B(0.12, 0.03, 0.14, 0, 0, 0, 0x5c34a4, { o: [-0.10, -0.01, -0.14], e: 0.35, par: 'w1' }),
    ]),
    // Trailing shadow-wisp tail
    B(0.06, 0.05, 0.18, 0, -0.02, -0.14, 0x583496, { o: [0, 0, -0.09], e: 0.5, a: 'tail', n: 't1', par: 'body' }),
    B(0.04, 0.04, 0.16, 0, 0, -0.18, 0xaa74ff, { o: [0, 0, -0.08], e: 0.85, a: 'tail2', par: 't1' }),
  ],

  // Chattak: glowing bioluminescent baby mushroom spirit with spotted purple cap & drifting spores (20 parts)
  m_mycelid: [
    B(0.24, 0.24, 0.24, 0, 0.20, 0, 0x368c82, { t: PAT.streaks, a: 'squash', n: 'stalk' }),
    B(0.28, 0.06, 0.28, 0, 0.12, 0, 0x7cf8de, { e: 0.9, a: 'pulse', par: 'stalk' }),
    ...sym([
      B(0.08, 0.09, 0.09, -0.08, -0.12, 0.01, 0x2a7068, { a: 'legA', par: 'stalk' }),
      B(0.055, 0.06, 0.03, -0.065, 0.02, 0.122, 0x101420, { par: 'stalk' }),
      B(0.022, 0.022, 0.034, -0.055, 0.035, 0.124, 0xb8fff0, { e: 1, par: 'stalk' }),
    ]),
    // Tiered spotted purple cap
    B(0.46, 0.10, 0.46, 0, 0.19, 0, 0x683c9c, { t: PAT.blotches, e: 0.45, par: 'stalk' }),
    B(0.36, 0.11, 0.36, 0, 0.28, 0, 0x7a4ab4, { t: PAT.blotches, e: 0.55, par: 'stalk' }),
    B(0.20, 0.06, 0.20, 0, 0.35, 0, 0x8e5ec8, { e: 0.6, par: 'stalk' }),
    // Bioluminescent spots on cap
    ...ring(4, (cx, sz, i) => B(0.07, 0.05, 0.07, cx * 0.16, 0.24 + (i % 2) * 0.05, sz * 0.16, 0x9ef8e8, { e: 0.95, par: 'stalk' })),
    // Drifting luminous spores
    ...ring(4, (cx, sz, i) => B(0.045, 0.045, 0.045, 0, 0.34, 0, i % 2 ? 0x88ffe8 : 0xd8a6ff, { o: [cx * 0.32, (i % 2 ? 0.12 : -0.02), sz * 0.32], e: 0.95, a: 'orbitY' })),
  ],

  // Setasalaha: miniature silver-blue wind-hawk/moth with graceful layered wings & trailing wind ribbons (19 parts)
  m_zephyr: [
    B(0.20, 0.16, 0.32, 0, 0.34, 0, 0xdfeeff, { t: PAT.plumes, e: 0.4, a: 'bob', n: 'body' }),
    B(0.15, 0.14, 0.16, 0, 0.05, 0.18, 0xf2f8ff, { e: 0.55, par: 'body' }),
    B(0.06, 0.05, 0.10, 0, 0.03, 0.28, 0x7ec8ff, { r: [0.2, 0, 0], e: 0.9, par: 'body' }),
    B(0.06, 0.08, 0.14, 0, 0.13, 0.14, 0xa8d4ff, { r: [-0.35, 0, 0], e: 0.75, t: PAT.plumes, par: 'body' }),
    ...sym([
      B(0.045, 0.045, 0.03, -0.06, 0.07, 0.23, 0xffffff, { e: 1, par: 'body' }),
      // Graceful layered articulated wings (wingA -> wingA2)
      B(0.28, 0.032, 0.20, -0.10, 0.04, 0.02, 0x9cc0ff, { o: [-0.14, 0, 0], t: PAT.plumes, e: 0.55, a: 'wingA', n: 'w1', par: 'body' }),
      B(0.26, 0.036, 0.05, 0, 0, 0, 0xf0f8ff, { o: [-0.13, 0.01, 0.09], e: 0.85, par: 'w1' }),
      B(0.26, 0.028, 0.15, -0.28, 0, -0.02, 0x7ca6f8, { o: [-0.13, 0, -0.03], t: PAT.plumes, e: 0.65, a: 'wingA2', par: 'w1' }),
      // Trailing twin wind ribbons
      B(0.05, 0.025, 0.24, -0.06, -0.01, -0.16, 0xbce0ff, { o: [0, 0, -0.12], e: 0.8, a: 'tail', n: 'rib', par: 'body' }),
      B(0.035, 0.02, 0.22, 0, 0, -0.24, 0xe8f6ff, { o: [0, 0, -0.11], e: 0.9, a: 'tail2', par: 'rib' }),
    ]),
  ],

  // Sakalak: floating magenta-white prismatic crystal diamond with orbiting crystal shards (17 parts)
  m_shardling: [
    B(0.20, 0.28, 0.20, 0, 0.38, 0, 0xf498f0, { r: [0, 0.785, 0], e: 0.85, t: PAT.crystal, a: 'bob', n: 'core' }),
    B(0.12, 0.14, 0.12, 0, 0, 0, 0xffffff, { r: [0.62, 0.785, 0], e: 1, a: 'pulse', par: 'core' }),
    B(0.13, 0.15, 0.13, 0, 0.18, 0, 0xf8c8ff, { r: [0, 0.785, 0], e: 0.9, t: PAT.crystal, par: 'core' }),
    B(0.07, 0.10, 0.07, 0, 0.28, 0, 0xffffff, { r: [0, 0.785, 0], e: 1, t: PAT.crystal, par: 'core' }),
    B(0.13, 0.15, 0.13, 0, -0.18, 0, 0xc870e8, { r: [0, 0.785, 0], e: 0.8, t: PAT.crystal, par: 'core' }),
    B(0.07, 0.10, 0.07, 0, -0.27, 0, 0xf6a0f0, { r: [0, 0.785, 0], e: 0.9, t: PAT.crystal, par: 'core' }),
    // Inner horizontal orbiting crystal shards
    ...ring(4, (cx, sz) => B(0.06, 0.14, 0.06, 0, 0.38, 0, 0xf6a4f8, { o: [cx * 0.28, 0, sz * 0.28], r: [0.35, 0.78, 0.2], e: 0.9, t: PAT.crystal, a: 'orbitY' })),
    // Outer tilted orbiting prismatic slivers
    ...ring(4, (cx, sz, i) => B(0.045, 0.11, 0.045, 0, 0.38, 0, i % 2 ? 0xffffff : 0xd684ff, { o: [(i % 2 ? 0.06 : -0.06), cx * 0.30, sz * 0.30], r: [0.5, 0.4, 0.3], e: 0.95, t: PAT.crystal, a: 'orbitX' })),
    // Floating crown spark
    B(0.055, 0.055, 0.055, 0, 0.36, 0, 0xffffff, { r: [0.6, 0.8, 0], e: 1, a: 'pulse', par: 'core' }),
  ],

  // Harinak: adorable miniature glowing-antlered celestial fawn with starry flanks & bounding legs (24 parts)
  m_moon: [
    B(0.24, 0.20, 0.44, 0, 0.29, 0, 0x241a3e, { t: PAT.blotches, a: 'body', n: 'body' }),
    B(0.18, 0.09, 0.32, 0, -0.065, 0, 0x38285e, { par: 'body' }),
    // Bounding legs with glowing silver-moon hooves standing on y = 0 + starry flank flecks
    ...sym([
      B(0.06, 0.15, 0.06, -0.085, 0.21, 0.15, 0x201638, { o: [0, -0.075, 0], a: 'legA', n: 'fl' }),
      B(0.068, 0.065, 0.072, 0, 0, 0, 0xffecc0, { o: [0, -0.1775, 0.005], e: 0.65, par: 'fl' }),
      B(0.06, 0.15, 0.06, -0.085, 0.21, -0.15, 0x201638, { o: [0, -0.075, 0], a: 'legB', n: 'hl' }),
      B(0.068, 0.065, 0.072, 0, 0, 0, 0xffecc0, { o: [0, -0.1775, 0.005], e: 0.65, par: 'hl' }),
      B(0.024, 0.042, 0.042, -0.122, 0.025, -0.05, 0xfff2cc, { e: 0.95, par: 'body' }),
      B(0.024, 0.032, 0.032, -0.122, -0.02, 0.07, 0xd8c8ff, { e: 0.85, par: 'body' }),
    ]),
    // Arched neck, head, snout, ears, eyes, and glowing celestial antlers
    B(0.13, 0.14, 0.13, 0, 0.09, 0.20, 0x2c204a, { r: [0.35, 0, 0], par: 'body' }),
    B(0.19, 0.18, 0.19, 0, 0.16, 0.26, 0x2c204a, { a: 'head', n: 'head', par: 'body' }),
    B(0.11, 0.085, 0.095, 0, -0.03, 0.115, 0x3a2c5e, { par: 'head' }),
    B(0.042, 0.042, 0.042, 0, 0.21, 0.02, 0xfff6d8, { r: [0.6, 0.78, 0], e: 1, a: 'pulse', par: 'head' }),
    ...sym([
      B(0.052, 0.054, 0.03, -0.064, 0.025, 0.094, 0xfff2cc, { e: 1, par: 'head' }),
      B(0.048, 0.085, 0.038, -0.095, 0.095, -0.04, 0x42306c, { r: [0, 0, 0.55], par: 'head' }),
      B(0.038, 0.14, 0.038, -0.07, 0.14, 0, 0xfff0c4, { r: [-0.15, 0, 0.28], e: 0.95, t: PAT.crystal, par: 'head' }),
      B(0.03, 0.095, 0.03, -0.11, 0.20, 0.03, 0xfff6d8, { r: [0.25, 0, 0.65], e: 1, t: PAT.crystal, par: 'head' }),
    ]),
    // Luminous celestial tail
    B(0.075, 0.075, 0.20, 0, 0.04, -0.21, 0xfff0cc, { o: [0, 0.02, -0.10], e: 0.85, a: 'tail', n: 'mt', par: 'body' }),
    B(0.05, 0.05, 0.16, 0, 0.02, -0.20, 0xffffff, { o: [0, 0, -0.08], e: 0.95, a: 'tail2', par: 'mt' }),
  ],

  // Dīpik: miniature floating golden stone-lantern cairn with orbiting golden runes & blazing heart flame (21 parts)
  m_cairn: [
    B(0.28, 0.07, 0.28, 0, 0.18, 0, 0x4e5466, { t: PAT.masonry, a: 'bob', n: 'cairn' }),
    B(0.20, 0.06, 0.20, 0, -0.055, 0, 0x3e4454, { t: PAT.masonry, par: 'cairn' }),
    B(0.10, 0.06, 0.10, 0, -0.10, 0, 0xffd27a, { e: 0.9, par: 'cairn' }),
    ...ring(4, (cx, sz) => B(0.045, 0.22, 0.045, cx * 0.105, 0.14, sz * 0.105, 0x626a80, { t: PAT.masonry, par: 'cairn' })),
    // Stepped stone lantern roof & gilded finial spire
    B(0.32, 0.065, 0.32, 0, 0.26, 0, 0x6e768e, { t: PAT.plate, par: 'cairn' }),
    B(0.22, 0.06, 0.22, 0, 0.32, 0, 0x828aa2, { t: PAT.masonry, par: 'cairn' }),
    B(0.09, 0.12, 0.09, 0, 0.40, 0, 0xffd478, { r: [0, 0.785, 0], e: 0.95, t: PAT.crystal, par: 'cairn' }),
    // Blazing heart flame inside open stone chamber
    B(0.14, 0.16, 0.14, 0, 0.14, 0, 0xffc444, { r: [0, 0.785, 0], e: 1, t: PAT.ember, a: 'pulse', par: 'cairn' }),
    B(0.085, 0.11, 0.085, 0, 0.14, 0, 0xffffff, { e: 1, a: 'pulse', par: 'cairn' }),
    // Orbiting golden runes + upper golden sparks
    ...ring(4, (cx, sz) => B(0.08, 0.11, 0.03, 0, 0.32, 0, 0xffc852, { o: [cx * 0.31, 0, sz * 0.31], r: [0, Math.atan2(cx, sz), 0], e: 0.95, t: PAT.runes, a: 'orbitY' })),
    ...ring(4, (cx, sz, i) => B(0.045, 0.045, 0.045, 0, 0.36, 0, i % 2 ? 0xfff4c8 : 0xffd27a, { o: [(i % 2 ? 0.05 : -0.05), cx * 0.28, sz * 0.28], e: 1, a: 'orbitX' })),
  ],
};

// ============================================================================
// PART 3: OLDER ANIMALS / ELDERS (buildElderModel)
// ============================================================================
const WARD_PLATE = 0x9a9690;

const scaleParts = (base: Part[], k: number, f?: (p: Part) => Part): Part[] => base.map((q) => {
  const g: Part = {
    ...q,
    s: [q.s[0] * k, q.s[1] * k, q.s[2] * k],
    p: [q.p[0] * k, q.p[1] * k, q.p[2] * k],
    o: q.o ? [q.o[0] * k, q.o[1] * k, q.o[2] * k] : undefined,
    e: q.e !== undefined ? Math.min(0.95, q.e) : undefined,
  };
  const out = f ? f(g) : g;
  if (out.e !== undefined && out.e > 0.95) out.e = 0.95;
  return out;
});

/** Ensure a key anchor part on the cloned elder copy has a name so bespoke elder parts ride cleanly on its joint. */
function anchor(ps: Part[], pred: (q: Part) => boolean, fallback: string): { part: Part; name: string; c: [number, number, number]; s: [number, number, number] } | null {
  const part = ps.find(pred);
  if (!part) return null;
  if (!part.n) part.n = fallback;
  return { part, name: part.n, c: part.o ? [part.o[0], part.o[1], part.o[2]] : [0, 0, 0], s: part.s };
}

const findHead = (ps: Part[]) =>
  anchor(ps, (q) => q.n === 'head', 'e_head') ?? anchor(ps, (q) => q.a === 'head' && !q.o, 'e_head') ?? anchor(ps, (q) => q.a === 'head', 'e_head');

const findBody = (ps: Part[]) =>
  anchor(ps, (q) => q.n === 'body' || q.n === 'chest' || q.n === 'torso', 'e_body')
  ?? anchor(ps, (q) => q.a === 'body', 'e_body')
  ?? anchor(ps, (q) => q.a === 'breath' && !q.par, 'e_body')
  ?? anchor(ps, (q) => !q.a && !q.par, 'e_body');

/** Compute world-space Y center of a part across any `par` chain (works for both flat and hierarchical base rigs). */
function worldY(ps: Part[], q: Part): number {
  let y = q.p[1] + (q.o?.[1] ?? 0), cur = q.par;
  while (cur) {
    const p = ps.find((x) => x.n === cur);
    if (!p) break;
    y += p.p[1];
    cur = p.par;
  }
  return y;
}

/** Mirror armA/foreA weapon parts onto armB/foreB cleanly for dual-wielding elders (works on flat or hierarchical rigs). */
function mirrorArmWeapon(ps: Part[], isWeapon: (q: Part) => boolean): Part[] {
  const byName = new Map<string, Part>();
  for (const q of ps) if (q.n) byName.set(q.n, q);
  const armB = ps.find((q) => q.a === 'armB');
  const foreB = ps.find((q) => q.a === 'foreB');
  const onArmA = (q: Part): boolean => {
    if (q.a === 'armA' || q.a === 'foreA') return true;
    let cur = q.par;
    while (cur) {
      const p = byName.get(cur);
      if (!p) break;
      if (p.a === 'armA' || p.a === 'foreA') return true;
      cur = p.par;
    }
    return false;
  };
  const out: Part[] = [];
  for (const q of ps) {
    if (!onArmA(q) || !isWeapon(q)) continue;
    let par = q.par;
    if (par) {
      const p = byName.get(par);
      if (p?.a === 'foreA' && foreB) { if (!foreB.n) foreB.n = 'e_foreB'; par = foreB.n; }
      else if (p?.a === 'armA' && armB) { if (!armB.n) armB.n = 'e_armB'; par = armB.n; }
      else if (byName.has(par + "'")) par = par + "'";
    }
    out.push({
      ...q,
      n: undefined,
      par,
      p: [-q.p[0], q.p[1], q.p[2]],
      o: q.o ? [-q.o[0], q.o[1], q.o[2]] : undefined,
      r: q.r ? [q.r[0], -q.r[1], -q.r[2]] : undefined,
      a: q.a === 'armA' ? 'armB' : q.a === 'foreA' ? 'foreB' : q.a,
    });
  }
  return out;
}

/** Build an older animal's (elder's) bespoke model from its base creature's parts and scale `k`. */
export function buildElderModel(key: string, base: Part[], k: number): Part[] {
  // 1. Mahatam (elder_shade): sweeping twin crescent void-horn crown, jagged shadow-mantle, orbiting amethyst-silver eclipse sigil ring, FACELESS
  if (key === 'elder_shade') {
    const ps = scaleParts(base, k, (q) => ({ ...q, c: mixCol(dark(q.c, 0.5), 0x100c22, 0.35), t: q.t ?? PAT.streaks }));
    const hd = findHead(ps), bd = findBody(ps);
    const extra: Part[] = [];
    if (bd) {
      const [cx, cy, cz] = bd.c, [sx, sy, sz] = bd.s;
      // Jagged layered shadow-mantle collar & dorsal spine crest behind shoulders
      extra.push(
        B(sx * 1.48, sy * 0.28, sz * 1.16, cx, cy + sy * 0.42, cz - sz * 0.22, 0x161028, { r: [0.08, 0, 0], t: PAT.streaks, par: bd.name }),
        B(sx * 1.12, sy * 0.18, sz * 0.85, cx, cy + sy * 0.56, cz - sz * 0.34, 0x261a44, { r: [-0.14, 0, 0], t: PAT.plate, par: bd.name }),
        B(sx * 0.30, sy * 0.78, sz * 0.34, cx, cy + sy * 0.66, cz - sz * 0.62, 0x1c1434, { r: [-0.26, 0, 0], t: PAT.streaks, par: bd.name }),
      );
      // Towering curved void-horn shoulder mantle sweeping upward & outward behind the head (strictly behind z < 0)
      for (const s of [-1, 1]) {
        extra.push(
          B(0.28 * k, 0.16 * k, 0.34 * k, cx + s * sx * 0.72, cy + sy * 0.44, cz - sz * 0.08, 0x1a1230, { r: [0.08, 0, -s * 0.28], t: PAT.plate, par: bd.name }),
          B(0.16 * k, 0.68 * k, 0.16 * k, cx + s * sx * 0.60, cy + sy * 0.58, cz - sz * 0.54, 0x1a1230, { r: [-0.28, 0, -s * 0.36], t: PAT.streaks, par: bd.name }),
          B(0.12 * k, 0.60 * k, 0.12 * k, cx + s * sx * 0.84, cy + sy * 1.02, cz - sz * 0.74, 0x2a1c4c, { r: [-0.14, 0, -s * 0.10], t: PAT.streaks, par: bd.name }),
          B(0.085 * k, 0.42 * k, 0.085 * k, cx + s * sx * 0.86, cy + sy * 1.42, cz - sz * 0.78, 0x9c6cf0, { r: [0.14, 0, s * 0.24], e: 0.78, t: PAT.crystal, par: bd.name }),
          B(0.11 * k, 0.44 * k, 0.11 * k, cx + s * sx * 0.38, cy + sy * 0.84, cz - sz * 0.66, 0x22183c, { r: [-0.36, 0, -s * 0.22], par: bd.name }),
        );
      }
      // Orbiting amethyst-silver eclipse sigil ring floating behind shoulders (a: 'orbitZ')
      const ringY = cy + sy * 0.78, ringZ = cz - sz * 0.96, ringR = 0.68 * k;
      extra.push(
        ...ring(8, (rc, rs, i) => B(0.075 * k, 0.26 * k, 0.05 * k, cx, ringY, ringZ, i % 2 ? 0xa674f8 : 0xdce4ff, {
          o: [rc * ringR, rs * ringR, 0],
          r: [0, 0, (i / 8) * 6.2832],
          e: i % 2 ? 0.82 : 0.88,
          t: i % 2 ? PAT.runes : PAT.crystal,
          a: 'orbitZ',
          par: bd.name,
        })),
        ...ring(4, (rc, rs, i) => B(0.095 * k, 0.095 * k, 0.095 * k, cx, ringY, ringZ, i % 2 ? 0xe8e4ff : 0xb87cff, {
          o: [rc * (ringR * 1.14), rs * (ringR * 1.14), 0],
          r: [0.45, 0.785, (i / 4) * 6.2832],
          e: 0.92,
          t: PAT.crystal,
          a: 'orbitZ',
          par: bd.name,
        })),
        // Orbiting silver-amethyst void motes circling upper silhouette (a: 'orbitY')
        ...ring(6, (_rc, _rs, i) => B(0.08 * k, 0.14 * k, 0.08 * k, cx, cy + sy * 0.82, cz, i % 2 ? 0xc292ff : 0xe4e8ff, {
          o: [0.76 * k, (i % 2 ? 0.12 : -0.08) * k, 0],
          r: [0.3, 0.785, 0.2],
          e: 0.86,
          t: PAT.crystal,
          a: 'orbitY',
          ap: i * 1.0472,
          k: 0.7,
          par: bd.name,
        })),
      );
      // Ragged elongated drifting shadow tendrils hanging from shoulders, ribs, and back hem (clamped above floor)
      const byW = worldY(ps, bd.part);
      for (let i = 0; i < 6; i++) {
        const tx = ((i - 2.5) / 2.5) * sx * 0.62;
        const tz = cz - sz * (0.45 + (i % 2) * 0.2);
        const dy = i % 2 ? sy * 0.30 : -sy * 0.12;
        const maxLen = Math.max(0.28 * k, byW + dy - 0.10 * k);
        const len = Math.min((0.72 + (i % 3) * 0.22) * k, maxLen);
        extra.push(B(0.09 * k, len, 0.06 * k, cx + tx, cy + dy, tz, i % 2 ? 0x161028 : 0x241840, { o: [0, -len * 0.5, 0], t: PAT.streaks, a: 'tendril', ap: i * 1.05, par: bd.name }));
      }
    }
    if (hd) {
      const [cx, cy, cz] = hd.c, [sx, sy, sz] = hd.s;
      // Sculpted twin crescent void-horn crown strictly atop/behind cranium (never front of head!)
      extra.push(
        B(sx * 1.24, sy * 0.16, sz * 0.78, cx, cy + sy * 0.54, cz - sz * 0.20, 0x2a1d4a, { r: [-0.14, 0, 0], t: PAT.runes, par: hd.name }),
        B(0.08 * k, 0.36 * k, 0.10 * k, cx, cy + sy * 0.84, cz - sz * 0.26, 0xb886ff, { r: [-0.26, 0.785, 0], e: 0.85, t: PAT.crystal, par: hd.name }),
      );
      for (const s of [-1, 1]) {
        extra.push(
          B(0.095 * k, 0.36 * k, 0.10 * k, cx + s * sx * 0.52, cy + sy * 0.58, cz - sz * 0.24, 0x22183a, { r: [-0.36, 0, -s * 0.48], t: PAT.streaks, par: hd.name }),
          B(0.075 * k, 0.34 * k, 0.085 * k, cx + s * sx * 0.76, cy + sy * 0.96, cz - sz * 0.36, 0x3a2666, { r: [-0.20, 0, -s * 0.12], t: PAT.plate, par: hd.name }),
          B(0.055 * k, 0.26 * k, 0.065 * k, cx + s * sx * 0.58, cy + sy * 1.28, cz - sz * 0.38, 0xd4d0ff, { r: [0.06, 0, s * 0.54], e: 0.88, t: PAT.crystal, par: hd.name }),
        );
      }
    }
    return [...ps, ...extra];
  }

  // 2. Mahakaddam (elder_lurker): ancient gnarled bog-antler driftwood crown, glowing bog-pearl shoulder reliquaries, orbiting emerald marsh-wisp motes, FACELESS
  if (key === 'elder_lurker') {
    const ps = scaleParts(base, k, (q) => ({ ...q, c: mixCol(dark(q.c, 0.62), 0x263218, 0.42), t: q.t ?? PAT.blotches }));
    const bd = findBody(ps), hd = findHead(ps);
    const extra: Part[] = [];
    if (bd) {
      const [cx, cy, cz] = bd.c, [sx, sy, sz] = bd.s;
      // Broad ancient peat-moss dorsal hump & sculpted driftwood shoulder reliquaries
      extra.push(
        B(sx * 1.22, sy * 0.36, sz * 1.18, cx, cy + sy * 0.40, cz - sz * 0.18, 0x2a381c, { t: PAT.blotches, par: bd.name }),
        B(sx * 0.88, sy * 0.28, sz * 0.76, cx, cy + sy * 0.60, cz - sz * 0.34, 0x364a22, { r: [-0.08, 0, 0], t: PAT.blotches, par: bd.name }),
      );
      // Gnarled sunken driftwood spires & carved reliquary cages erupting from shoulders and back
      for (const s of [-1, 1]) {
        extra.push(
          B(0.14 * k, 0.58 * k, 0.14 * k, cx + s * sx * 0.58, cy + sy * 0.54, cz - sz * 0.10, 0x4a3624, { r: [-0.22, 0, -s * 0.50], t: PAT.streaks, par: bd.name }),
          B(0.095 * k, 0.34 * k, 0.095 * k, cx + s * sx * 0.76, cy + sy * 0.92, cz - sz * 0.18, 0x5c442e, { r: [-0.14, 0, -s * 0.20], t: PAT.streaks, par: bd.name }),
          B(0.10 * k, 0.40 * k, 0.10 * k, cx + s * sx * 0.38, cy + sy * 0.64, cz - sz * 0.46, 0x5c442e, { r: [-0.46, 0, -s * 0.26], t: PAT.streaks, par: bd.name }),
          // Reliquary wooden rib-bars cradling the shoulder bog-pearl
          B(0.24 * k, 0.08 * k, 0.24 * k, cx + s * sx * 0.48, cy + sy * 0.40, cz + sz * 0.04, 0x3c2a1a, { r: [0, 0.785, -s * 0.18], t: PAT.streaks, par: bd.name }),
        );
      }
      extra.push(B(0.13 * k, 0.52 * k, 0.13 * k, cx, cy + sy * 0.68, cz - sz * 0.54, 0x423020, { r: [-0.52, 0, 0.08], t: PAT.streaks, par: bd.name }));
      // Glowing emerald bog-pearls embedded in mossy peat reliquary sockets along shoulders and back
      for (const [px, py, pz] of [[-0.48, 0.52, 0.05], [0.48, 0.52, 0.05], [-0.26, 0.58, -0.44], [0.26, 0.58, -0.44], [0, 0.36, -0.60]]) {
        extra.push(
          B(0.16 * k, 0.16 * k, 0.16 * k, cx + px * sx, cy + py * sy, cz + pz * sz, 0x243018, { r: [0, 0.785, 0], par: bd.name }),
          B(0.125 * k, 0.125 * k, 0.125 * k, cx + px * sx, cy + (py + 0.06) * sy, cz + (pz + (pz < 0 ? -0.06 : 0.06)) * sz, 0x76f8a8, { r: [0.4, 0.785, 0], e: 0.88, t: PAT.crystal, a: 'pulse', ap: px * 4, par: bd.name }),
        );
      }
      // Orbiting emerald marsh-wisp motes & drifting golden-green mire spores around the ancient hulk
      extra.push(
        ...ring(6, (_rc, _rs, i) => B(0.105 * k, 0.105 * k, 0.105 * k, cx, cy + sy * 0.92, cz, i % 2 ? 0x6cf8a4 : 0xdcf878, {
          o: [0.84 * k, (i % 2 ? 0.16 : -0.10) * k, 0],
          r: [0.55, 0.785, 0.25],
          e: 0.90,
          t: PAT.crystal,
          a: 'orbitY',
          ap: i * 1.0472,
          k: 0.65,
          par: bd.name,
        })),
        ...ring(4, (rc, rs, i) => B(0.075 * k, 0.075 * k, 0.075 * k, cx + rc * 0.68 * k, cy + sy * 0.62 + (i % 2 ? 0.14 : -0.08) * k, cz + rs * 0.68 * k, 0x98ffba, {
          r: [0.4, 0.785, 0],
          e: 0.82,
          t: PAT.crystal,
          a: 'drift',
          ap: i * 1.5708,
          par: bd.name,
        })),
      );
      // Hanging swamp kelp vines (tendril, clamped above floor)
      const byW = worldY(ps, bd.part);
      for (let i = 0; i < 6; i++) {
        const kx = ((i - 2.5) / 2.5) * sx * 0.68;
        const dy = i % 2 ? sy * 0.34 : -sy * 0.08;
        const maxLen = Math.max(0.24 * k, byW + dy - 0.10 * k);
        const len = Math.min((0.58 + (i % 3) * 0.16) * k, maxLen);
        extra.push(B(0.08 * k, len, 0.045 * k, cx + kx, cy + dy, cz - sz * (0.35 + (i % 2) * 0.25), i % 2 ? 0x2f4e22 : 0x3f662b, { o: [0, -len * 0.5, 0], t: PAT.streaks, a: 'tendril', ap: i * 0.95, par: bd.name }));
      }
    }
    if (hd) {
      // Ancient gnarled bog-antler driftwood crown arching strictly atop/behind mossy head (never front!)
      const [cx, cy, cz] = hd.c, [sx, sy, sz] = hd.s;
      extra.push(
        B(sx * 1.18, sy * 0.24, sz * 1.04, cx, cy + sy * 0.54, cz - sz * 0.08, 0x364a22, { r: [-0.08, 0, 0], t: PAT.blotches, par: hd.name }),
        B(sx * 0.86, sy * 0.14, sz * 0.68, cx, cy + sy * 0.68, cz - sz * 0.18, 0x4c3622, { r: [-0.14, 0, 0], t: PAT.streaks, par: hd.name }),
      );
      for (const s of [-1, 1]) {
        extra.push(
          B(0.095 * k, 0.36 * k, 0.095 * k, cx + s * sx * 0.46, cy + sy * 0.72, cz - sz * 0.14, 0x4c3622, { r: [-0.26, 0, -s * 0.52], t: PAT.streaks, par: hd.name }),
          B(0.078 * k, 0.40 * k, 0.078 * k, cx + s * sx * 0.82, cy + sy * 1.10, cz - sz * 0.28, 0x5e462c, { r: [-0.16, 0, -s * 0.18], t: PAT.streaks, par: hd.name }),
          B(0.06 * k, 0.26 * k, 0.06 * k, cx + s * sx * 0.56, cy + sy * 1.18, cz - sz * 0.22, 0x6a5034, { r: [-0.10, 0, s * 0.36], t: PAT.streaks, par: hd.name }),
          B(0.085 * k, 0.085 * k, 0.085 * k, cx + s * sx * 0.90, cy + sy * 1.44, cz - sz * 0.32, 0x7cf8aa, { r: [0.4, 0.785, 0], e: 0.88, t: PAT.crystal, a: 'pulse', ap: s * 1.2, par: hd.name }),
        );
      }
    }
    return [...ps, ...extra];
  }

  // 3. Store Silahādak (elder_gnawer): carved wardstone fortress-crown, terraced gold-veined carapace crest, serrated mandibles, orbiting golden-runic wardstone tablets
  if (key === 'elder_gnawer') {
    const ps = scaleParts(base, k, (q) => (q.c === 0x7a6e62 || (q.t === PAT.plate && !q.e) ? { ...q, c: WARD_PLATE, t: PAT.plate } : q));
    const bd = findBody(ps), hd = findHead(ps);
    const extra: Part[] = [];
    if (bd) {
      const [cx, cy, cz] = bd.c, [sx, sy, sz] = bd.s;
      // Heavy dressed-stone flank bulwark shields & masonry carapace trim
      for (const s of [-1, 1]) {
        extra.push(
          B(0.13 * k, sy * 0.86, sz * 0.80, cx + s * (sx * 0.54), cy + sy * 0.16, cz, WARD_PLATE, { r: [0, 0, -s * 0.22], t: PAT.plate, par: bd.name }),
          B(0.09 * k, sy * 0.56, sz * 0.56, cx + s * (sx * 0.62), cy + sy * 0.24, cz + sz * 0.04, 0x84807a, { r: [0, 0, -s * 0.26], t: PAT.masonry, par: bd.name }),
          B(0.07 * k, sy * 0.26, sz * 0.62, cx + s * (sx * 0.42), cy + sy * 1.05, cz + sz * 0.02, 0xd8a84a, { r: [0, 0, -s * 0.32], e: 0.55, t: PAT.runes, par: bd.name }),
        );
      }
      // Terraced gold-veined dorsal fortress carapace crest & serrated wardstone ridge spikes (clear of base carapace top)
      for (let i = 0; i < 5; i++) {
        const dz = (0.36 - i * 0.18) * sz;
        const h = (0.28 + (i === 1 || i === 2 ? 0.12 : 0)) * k;
        const baseY = cy + 0.36 * k - (i >= 3 ? (i - 2) * 0.05 * k : 0);
        extra.push(
          B(0.17 * k, h, 0.18 * k, cx, baseY + h * 0.35, cz + dz, WARD_PLATE, { r: [-0.26, 0, 0], t: PAT.veins, par: bd.name }),
          B(0.08 * k, h * 0.86, 0.08 * k, cx, baseY + h * 0.48, cz + dz - 0.02 * k, 0xf2c45a, { r: [-0.26, 0.785, 0], e: 0.78, t: PAT.crystal, par: bd.name }),
        );
      }
      // Orbiting golden-runic wardstone tablets hovering majestically over its armored back (a: 'halo' + counter 'orbitY')
      const haloY = cy + 0.72 * k;
      extra.push(
        ...ring(6, (_rc, _rs, i) => [
          B(0.14 * k, 0.20 * k, 0.05 * k, cx, haloY, cz, WARD_PLATE, {
            o: [0.64 * k, (i % 2 ? 0.06 : -0.05) * k, 0],
            r: [0.16, 1.5708, 0.12],
            t: PAT.runes,
            a: 'halo',
            ap: i * 1.0472,
            k: 0.75,
            par: bd.name,
          }),
          B(0.075 * k, 0.13 * k, 0.06 * k, cx, haloY, cz, 0xf4c856, {
            o: [0.64 * k, (i % 2 ? 0.06 : -0.05) * k, 0],
            r: [0.16, 1.5708, 0.12],
            e: 0.88,
            t: PAT.runes,
            a: 'halo',
            ap: i * 1.0472,
            k: 0.75,
            par: bd.name,
          }),
        ]).flat(),
        ...ring(4, (_rc, _rs, i) => B(0.07 * k, 0.07 * k, 0.07 * k, cx, haloY + 0.10 * k, cz, 0xffe288, {
          o: [0.46 * k, 0, 0],
          r: [0.6, 0.785, 0],
          e: 0.90,
          t: PAT.crystal,
          a: 'orbitY',
          ap: i * 1.5708,
          k: -0.65,
          par: bd.name,
        })),
      );
    }
    if (hd) {
      const [cx, cy, cz] = hd.c, [sx, sy, sz] = hd.s;
      // Carved wardstone fortress-crown (crenelated merlon horns + gilded runestone keystone)
      extra.push(
        B(sx * 1.18, sy * 0.34, sz * 0.92, cx, cy + sy * 0.58, cz + sz * 0.02, WARD_PLATE, { r: [0.14, 0, 0], t: PAT.masonry, par: hd.name }),
        B(0.14 * k, 0.24 * k, 0.12 * k, cx, cy + sy * 1.06, cz + sz * 0.10, WARD_PLATE, { r: [0.22, 0, 0], t: PAT.plate, par: hd.name }),
        B(0.075 * k, 0.16 * k, 0.08 * k, cx, cy + sy * 1.12, cz + sz * 0.16, 0xf4c856, { r: [0.22, 0.785, 0], e: 0.85, t: PAT.runes, par: hd.name }),
      );
      for (const s of [-1, 1]) {
        extra.push(
          // Angled fortress crown horn-merlons
          B(0.11 * k, 0.26 * k, 0.12 * k, cx + s * sx * 0.44, cy + sy * 0.98, cz - sz * 0.06, WARD_PLATE, { r: [-0.18, 0, -s * 0.34], t: PAT.masonry, par: hd.name }),
          B(0.065 * k, 0.16 * k, 0.07 * k, cx + s * sx * 0.56, cy + sy * 1.24, cz - sz * 0.12, 0xe8bc52, { r: [-0.24, 0.785, -s * 0.42], e: 0.78, t: PAT.crystal, par: hd.name }),
          // Heavy reinforced serrated outer wardstone pincer mandibles
          B(0.11 * k, 0.11 * k, 0.36 * k, cx + s * sx * 0.50, cy - sy * 0.18, cz + sz * 0.48, WARD_PLATE, { o: [-s * 0.04 * k, 0, 0.16 * k], r: [0.06, -s * 0.26, 0], t: PAT.plate, a: s < 0 ? 'mandA' : 'mandB', par: hd.name }),
          B(0.075 * k, 0.085 * k, 0.20 * k, cx + s * sx * 0.38, cy - sy * 0.16, cz + sz * 0.78, 0xc8c0b4, { o: [-s * 0.05 * k, 0, 0.08 * k], r: [0.06, -s * 0.58, 0], t: PAT.plate, a: s < 0 ? 'mandA' : 'mandB', par: hd.name }),
        );
      }
    }
    return [...ps, ...extra];
  }

  // 4. Vault Asikavak (elder_knight): towering multi-tiered royal bioluminescent fungal mitre-crown with crystalline spires, dual-wielded crystal-fungal greatswords, spore-sac pauldrons, orbiting cyan-violet spore halo ring, FACELESS
  if (key === 'elder_knight') {
    const ps = scaleParts(base, k);
    const guardCol = dark(0x8af0d8, 0.5);
    const mirroredSword = mirrorArmWeapon(ps, (q) =>
      q.c === 0x8af0d8
      || q.c === guardCol
      || (q.o !== undefined && (q.o[2] > 0.15 * k || (Math.abs(q.o[1] + 0.68 * k) < 0.02 * k && q.c !== 0xa8b4c8)))
      || q.p[2] > 0.15 * k);
    const hd = findHead(ps), bd = findBody(ps);
    const extra: Part[] = [...mirroredSword];
    // Luminous crystal edge sheen on both greatsword blades (disciplined e <= 0.92)
    for (const q of [...ps, ...mirroredSword]) {
      if (q.c === 0x8af0d8) {
        q.t = PAT.crystal;
        q.e = Math.min(0.92, Math.max(q.e ?? 0, 0.62));
      }
    }
    if (hd) {
      const [cx, cy, cz] = hd.c, [sx, sy, sz] = hd.s;
      // Towering multi-tiered royal bioluminescent fungal mitre-crown strictly atop cranium (never front of head!)
      extra.push(
        B(sx * 1.72, sy * 0.24, sz * 1.72, cx, cy + sy * 0.64, cz - sz * 0.04, 0x5c2e8c, { r: [-0.04, 0, 0], t: PAT.blotches, e: 0.25, par: hd.name }),
        B(sx * 1.52, sy * 0.10, sz * 1.52, cx, cy + sy * 0.51, cz - sz * 0.04, 0x6ef0d2, { e: 0.82, par: hd.name }),
        B(sx * 1.36, sy * 0.26, sz * 1.36, cx, cy + sy * 0.90, cz - sz * 0.06, 0x7a42b4, { r: [-0.04, 0.785, 0], t: PAT.blotches, e: 0.35, par: hd.name }),
        B(sx * 0.92, sy * 0.28, sz * 0.92, cx, cy + sy * 1.18, cz - sz * 0.07, 0x9458d0, { r: [-0.05, 0, 0], t: PAT.blotches, e: 0.42, par: hd.name }),
        B(sx * 0.44, sy * 0.40, sz * 0.44, cx, cy + sy * 1.52, cz - sz * 0.08, 0x68f4d4, { r: [-0.06, 0.785, 0], e: 0.90, t: PAT.crystal, par: hd.name }),
      );
      // Crystalline royal mitre spires fanning cleanly atop the fungal crown
      for (const s of [-1, 1]) {
        extra.push(
          B(0.11 * k, 0.34 * k, 0.11 * k, cx + s * sx * 0.68, cy + sy * 0.92, cz - sz * 0.14, 0x68f4d4, { r: [-0.14, 0.785, -s * 0.40], e: 0.86, t: PAT.crystal, par: hd.name }),
          B(0.085 * k, 0.28 * k, 0.085 * k, cx + s * sx * 0.44, cy + sy * 1.30, cz - sz * 0.22, 0xd8a8ff, { r: [-0.22, 0.785, -s * 0.24], e: 0.84, t: PAT.crystal, par: hd.name }),
        );
      }
      extra.push(B(0.10 * k, 0.30 * k, 0.10 * k, cx, cy + sy * 1.24, cz - sz * 0.56, 0x68f4d4, { r: [-0.42, 0.785, 0], e: 0.85, t: PAT.crystal, par: hd.name }));
    }
    if (bd) {
      const [cx, cy, cz] = bd.c, [sx, sy, sz] = bd.s;
      // Regal spore-sac pauldrons & tiered dorsal fungal mantle
      for (const s of [-1, 1]) {
        extra.push(
          B(0.36 * k, 0.22 * k, 0.36 * k, cx + s * sx * 0.68, cy + sy * 0.44, cz, 0x663698, { r: [0, 0, -s * 0.26], t: PAT.blotches, par: bd.name }),
          B(0.24 * k, 0.14 * k, 0.26 * k, cx + s * sx * 0.74, cy + sy * 0.58, cz - 0.04 * k, 0x864cc4, { r: [-0.10, 0, -s * 0.34], t: PAT.blotches, par: bd.name }),
          B(0.145 * k, 0.145 * k, 0.145 * k, cx + s * sx * 0.74, cy + sy * 0.62, cz + 0.06 * k, 0x68f4d4, { r: [0.3, 0.785, 0], e: 0.90, t: PAT.crystal, a: 'pulse', ap: s * 1.5, par: bd.name }),
          B(0.11 * k, 0.11 * k, 0.11 * k, cx + s * sx * 0.66, cy + sy * 0.56, cz - 0.12 * k, 0xdcaeff, { r: [0.3, 0.785, 0], e: 0.85, a: 'pulse', ap: s * 2.5, par: bd.name }),
        );
      }
      extra.push(
        B(sx * 0.82, sy * 0.30, sz * 0.44, cx, cy + sy * 0.34, cz - sz * 0.66, 0x5c2e8c, { r: [-0.18, 0, 0], t: PAT.blotches, par: bd.name }),
        B(sx * 0.60, sy * 0.20, sz * 0.34, cx, cy + sy * 0.56, cz - sz * 0.74, 0x7c46b8, { r: [-0.26, 0, 0], t: PAT.blotches, par: bd.name }),
      );
      // Orbiting cyan-violet spore halo ring crowning the knight + counter-orbiting shoulder spore wisps
      const haloY = hd ? worldY(ps, hd.part) + hd.s[1] * 0.82 : cy + sy * 1.45;
      extra.push(
        ...ring(8, (_rc, _rs, i) => B(0.11 * k, 0.18 * k, 0.11 * k, 0, haloY, 0, i % 2 ? 0x68f4d4 : 0xc688ff, {
          o: [0.74 * k, (i % 2 ? 0.08 : -0.06) * k, 0],
          r: [0.25, 0.785, 0.2],
          e: 0.88,
          t: PAT.crystal,
          a: 'halo',
          ap: i * 0.7854,
          k: 0.8,
        })),
        ...ring(4, (_rc, _rs, i) => B(0.085 * k, 0.085 * k, 0.085 * k, cx, cy + sy * 0.55, cz, i % 2 ? 0x8efae0 : 0xe4b8ff, {
          o: [0.76 * k, 0, 0],
          r: [0.55, 0.785, 0],
          e: 0.86,
          t: PAT.crystal,
          a: 'orbitY',
          ap: i * 1.5708,
          k: -0.7,
          par: bd.name,
        })),
      );
    }
    return [...ps, ...extra];
  }

  // 5. Mahavak (elder_stalker): regal alpha glacial-antler ice crown, crystalline mane & serrated dorsal ice-ridge, orbiting frost-shard aura crystals
  if (key === 'elder_stalker') {
    const ps = scaleParts(base, k, (q) => (q.e ? q : { ...q, c: mixCol(q.c, 0xc4def4, 0.24), t: q.t ?? PAT.streaks }));
    const bd = findBody(ps), hd = findHead(ps);
    const extra: Part[] = [];
    if (bd) {
      const [cx, cy, cz] = bd.c, [sx, sy, sz] = bd.s;
      // Frosted alpha shoulder ruff + dramatic radial alpine-sapphire crystalline ice mane (crisp silhouette contrast in daylight)
      extra.push(
        B(sx * 1.28, sy * 1.10, sz * 0.42, cx, cy + sy * 0.08, cz + sz * 0.34, 0xbfd6ea, { r: [0.10, 0, 0], t: PAT.streaks, par: bd.name }),
      );
      for (const s of [-1, 1]) {
        extra.push(
          B(0.11 * k, 0.42 * k, 0.12 * k, cx + s * sx * 0.56, cy + sy * 0.52, cz + sz * 0.34, 0x328ad8, { r: [-0.36, 0.785, -s * 0.56], e: 0.42, t: PAT.crystal, par: bd.name }),
          B(0.095 * k, 0.36 * k, 0.10 * k, cx + s * sx * 0.62, cy + sy * 0.22, cz + sz * 0.22, 0x4fb8f2, { r: [-0.46, 0.785, -s * 0.86], e: 0.44, t: PAT.crystal, par: bd.name }),
          B(0.085 * k, 0.32 * k, 0.095 * k, cx + s * sx * 0.36, cy + sy * 0.64, cz + sz * 0.18, 0x246eb8, { r: [-0.38, 0.785, -s * 0.28], e: 0.40, t: PAT.crystal, par: bd.name }),
          B(0.08 * k, 0.28 * k, 0.09 * k, cx + s * sx * 0.48, cy + sy * 0.38, cz - sz * 0.28, 0x3ea2e6, { r: [-0.48, 0.785, -s * 0.62], e: 0.38, t: PAT.crystal, par: bd.name }),
        );
      }
      // Serrated glacial sapphire back spikes marching down the spine
      for (let i = 0; i < 5; i++) {
        const h = (0.40 - i * 0.045) * k;
        const dz = (0.36 - i * 0.22) * sz;
        extra.push(B(0.095 * k, h, 0.12 * k, cx, cy + sy * 0.54 + h * 0.35, cz + dz, i % 2 ? 0x52bef6 : 0x2a7ac8, { r: [-0.44, 0.785, 0], e: 0.46, t: PAT.crystal, par: bd.name }));
      }
      // Orbiting frost-shard aura crystals circling its frosty alpha mane & shoulders
      extra.push(
        ...ring(6, (_rc, _rs, i) => B(0.085 * k, 0.22 * k, 0.085 * k, cx, cy + sy * 0.62, cz + sz * 0.12, i % 2 ? 0x389ee8 : 0x76d6ff, {
          o: [0.68 * k, (i % 2 ? 0.10 : -0.06) * k, 0],
          r: [0.32, 0.785, 0.18],
          e: 0.56,
          t: PAT.crystal,
          a: 'orbitY',
          ap: i * 1.0472,
          k: 0.8,
          par: bd.name,
        })),
        ...ring(4, (_rc, _rs, i) => B(0.09 * k, 0.09 * k, 0.04 * k, cx, cy + sy * 0.88, cz + sz * 0.14, 0x58c4f8, {
          o: [0.54 * k, 0, 0],
          r: [0.22, 0.785, 0.785],
          e: 0.52,
          t: PAT.runes,
          a: 'halo',
          ap: i * 1.5708,
          k: -0.6,
          par: bd.name,
        })),
      );
    }
    if (hd) {
      const [cx, cy, cz] = hd.c, [sx, sy, sz] = hd.s;
      // Scarred frost snout, glacial alpha fangs, fierce ice-brow diadem, and sweeping regal glacial-antler ice crown
      extra.push(
        B(sx * 0.64, sy * 0.38, sz * 0.42, cx, cy - sy * 0.16, cz + sz * 0.64, 0xb8d0e4, { t: PAT.streaks, par: hd.name }),
        B(sx * 0.44, 0.045 * k, 0.05 * k, cx + sx * 0.06, cy + sy * 0.02, cz + sz * 0.68, 0x465a74, { r: [0, 0, 0.38], par: hd.name }),
        // Central faceted glacial brow-spire diadem
        B(0.085 * k, 0.22 * k, 0.085 * k, cx, cy + sy * 0.64, cz + sz * 0.24, 0x3ea8ee, { r: [-0.28, 0.785, 0], e: 0.54, t: PAT.crystal, par: hd.name }),
      );
      for (const s of [-1, 1]) {
        extra.push(
          B(0.05 * k, 0.14 * k, 0.05 * k, cx + s * sx * 0.22, cy - sy * 0.36, cz + sz * 0.74, 0xd8eefc, { r: [0.15, 0, 0], e: 0.42, t: PAT.crystal, par: hd.name }),
          B(0.11 * k, 0.05 * k, 0.08 * k, cx + s * sx * 0.26, cy + sy * 0.32, cz + sz * 0.46, 0x2c86d6, { r: [0, 0, s * 0.22], e: 0.48, t: PAT.crystal, par: hd.name }),
          // Sweeping 3-segment alpha glacial-antler ice crown arching up & back from the brow
          B(0.075 * k, 0.30 * k, 0.08 * k, cx + s * sx * 0.36, cy + sy * 0.66, cz + sz * 0.04, 0x2a7cc8, { r: [-0.46, 0.785, -s * 0.42], e: 0.44, t: PAT.crystal, par: hd.name }),
          B(0.062 * k, 0.34 * k, 0.068 * k, cx + s * sx * 0.66, cy + sy * 1.12, cz - sz * 0.32, 0x4cb8f4, { r: [-0.58, 0.785, -s * 0.22], e: 0.52, t: PAT.crystal, par: hd.name }),
          B(0.048 * k, 0.22 * k, 0.052 * k, cx + s * sx * 0.48, cy + sy * 1.24, cz - sz * 0.12, 0x76d6ff, { r: [-0.22, 0.785, s * 0.24], e: 0.58, t: PAT.crystal, par: hd.name }),
        );
      }
    }
    return [...ps, ...extra];
  }

  // 6. Mahakantak (elder_thorn): grand thorn-antler diadem framing 3 crimson rose-bud crown blooms, mossy bark pauldrons, orbiting golden-emerald pollen/thorn-petal aura ring, FACELESS
  if (key === 'elder_thorn') {
    const ps = scaleParts(base, k, (q) => (q.c === 0xe2452f ? q : { ...q, c: mixCol(q.c, 0x2c4e1e, 0.22), t: q.t ?? PAT.streaks }));
    const hd = findHead(ps), bd = findBody(ps);
    const extra: Part[] = [];
    if (hd) {
      const [cx, cy, cz] = hd.c, [sx, sy, sz] = hd.s;
      // Woven bramble-wood circlet base atop cranium (strictly on top, never front of head!)
      extra.push(B(sx * 1.24, sy * 0.18, sz * 1.12, cx, cy + sy * 0.54, cz - sz * 0.06, 0x4c321c, { r: [-0.06, 0, 0], t: PAT.streaks, par: hd.name }));
      // Majestic crown of 3 sculpted crimson rose buds atop the head
      for (const [rx, ry, tilt] of [[-0.56, 0.64, 0.30], [0, 0.82, 0], [0.56, 0.64, -0.30]]) {
        const bx = cx + rx * sx, by = cy + ry * sy, bz = cz - sz * 0.06;
        extra.push(
          B(0.16 * k, 0.14 * k, 0.16 * k, bx, by - 0.08 * k, bz, 0x326422, { r: [0, 0, tilt], t: PAT.blotches, par: hd.name }),
          B(0.20 * k, 0.22 * k, 0.20 * k, bx, by + 0.06 * k, bz, 0xc62824, { r: [0, 0.4, tilt], t: PAT.plumes, par: hd.name }),
          B(0.12 * k, 0.18 * k, 0.12 * k, bx, by + 0.16 * k, bz, 0xf24a38, { r: [0, 0.78, tilt], e: 0.48, t: PAT.plumes, par: hd.name }),
        );
      }
      // Grand thorn-antler diadem sweeping outward & upward framing the 3 crimson rose buds
      for (const s of [-1, 1]) {
        extra.push(
          B(0.068 * k, 0.28 * k, 0.068 * k, cx + s * sx * 0.68, cy + sy * 0.76, cz - sz * 0.14, 0x4e321c, { r: [-0.24, 0, -s * 0.58], t: PAT.streaks, par: hd.name }),
          B(0.056 * k, 0.30 * k, 0.056 * k, cx + s * sx * 1.04, cy + sy * 1.18, cz - sz * 0.24, 0x624024, { r: [-0.14, 0, -s * 0.18], t: PAT.streaks, par: hd.name }),
          B(0.044 * k, 0.18 * k, 0.044 * k, cx + s * sx * 0.84, cy + sy * 1.24, cz - sz * 0.20, 0x764c2a, { r: [-0.10, 0, s * 0.38], par: hd.name }),
          B(0.068 * k, 0.068 * k, 0.068 * k, cx + s * sx * 1.08, cy + sy * 1.54, cz - sz * 0.26, 0xffe06e, { r: [0.4, 0.785, 0], e: 0.86, t: PAT.crystal, a: 'pulse', ap: s * 1.4, par: hd.name }),
        );
      }
    }
    if (bd) {
      const [cx, cy, cz] = bd.c, [sx, sy, sz] = bd.s;
      // Hulking gnarled mossy bark shoulder crests with protruding bramble thorns & dorsal bramble mantle
      for (const s of [-1, 1]) {
        extra.push(
          B(0.26 * k, 0.22 * k, 0.28 * k, cx + s * sx * 0.64, cy + sy * 0.42, cz, 0x563a22, { r: [0, 0, -s * 0.24], t: PAT.streaks, par: bd.name }),
          B(0.28 * k, 0.08 * k, 0.30 * k, cx + s * sx * 0.66, cy + sy * 0.54, cz, 0x44822e, { r: [0, 0, -s * 0.24], t: PAT.blotches, par: bd.name }),
          B(0.065 * k, 0.26 * k, 0.065 * k, cx + s * sx * 0.80, cy + sy * 0.68, cz - 0.04 * k, 0x7e4c2a, { r: [-0.22, 0, -s * 0.52], par: bd.name }),
          B(0.05 * k, 0.18 * k, 0.05 * k, cx + s * sx * 0.66, cy + sy * 0.72, cz - 0.14 * k, 0x4e301c, { r: [-0.38, 0, -s * 0.28], par: bd.name }),
        );
      }
      extra.push(
        B(sx * 0.76, sy * 0.32, sz * 0.42, cx, cy + sy * 0.36, cz - sz * 0.62, 0x3b6624, { r: [-0.22, 0, 0], t: PAT.blotches, par: bd.name }),
      );
      // Orbiting golden-emerald pollen & crimson thorn-petal aura ring around crown + torso forest wisps
      const haloY = hd ? worldY(ps, hd.part) + hd.s[1] * 0.86 : cy + sy * 1.45;
      extra.push(
        ...ring(6, (_rc, _rs, i) => B(0.075 * k, 0.095 * k, 0.045 * k, 0, haloY, 0, i % 3 === 0 ? 0xf45a46 : (i % 2 ? 0xf8e06c : 0x78f48c), {
          o: [0.58 * k, (i % 2 ? 0.07 : -0.05) * k, 0],
          r: [0.35, 0.785, 0.45],
          e: 0.86,
          t: i % 3 === 0 ? PAT.plumes : PAT.crystal,
          a: 'halo',
          ap: i * 1.0472,
          k: 0.7,
        })),
        ...ring(4, (_rc, _rs, i) => B(0.065 * k, 0.065 * k, 0.065 * k, cx, cy + sy * 0.52, cz, i % 2 ? 0x86f898 : 0xffe478, {
          o: [0.54 * k, 0, 0],
          r: [0.5, 0.785, 0],
          e: 0.84,
          t: PAT.crystal,
          a: 'orbitY',
          ap: i * 1.5708,
          k: -0.75,
          par: bd.name,
        })),
      );
      // Thorny vine tendrils cascading from shoulders, back, and waist (clamped above floor)
      const byW = worldY(ps, bd.part);
      for (let i = 0; i < 6; i++) {
        const vx = ((i - 2.5) / 2.5) * sx * 0.66;
        const dy = i % 2 ? sy * 0.30 : -sy * 0.08;
        const maxLen = Math.max(0.20 * k, byW + dy - 0.08 * k);
        const len = Math.min((0.42 + (i % 3) * 0.12) * k, maxLen);
        extra.push(B(0.055 * k, len, 0.055 * k, cx + vx, cy + dy, cz - sz * (0.42 + (i % 2) * 0.18), i % 2 ? 0x2e5e20 : 0x467a2e, { o: [0, -len * 0.5, 0], t: PAT.streaks, a: 'tendril', ap: i * 1.1, par: bd.name }));
      }
    }
    return [...ps, ...extra];
  }

  // 7. Mahajat (elder_bat): sweeping horned sovereign ear-crest & blood-moon diadem spike, crimson-veined ragged wing crests, orbiting crimson-gold lunar blood-motes
  if (key === 'elder_bat') {
    const ps = scaleParts(base, k, (q) => (q.e ? { ...q, c: 0xffd84a, e: 0.95 } : { ...q, c: dark(q.c, 0.72), t: q.t ?? PAT.streaks }));
    const bd = findBody(ps), hd = findHead(ps);
    const wA = anchor(ps, (q) => q.a === 'wingA2', 'e_wA') ?? anchor(ps, (q) => q.a === 'wingA', 'e_wA');
    const wB = anchor(ps, (q) => q.a === 'wingB2', 'e_wB') ?? anchor(ps, (q) => q.a === 'wingB', 'e_wB');
    const extra: Part[] = [];
    if (bd) {
      const [cx, cy, cz] = bd.c, [sx, sy, sz] = bd.s;
      // Jagged crimson-veined dorsal spine spikes along torso
      for (let i = 0; i < 4; i++) {
        const h = (0.16 - i * 0.022) * k;
        extra.push(B(0.055 * k, h, 0.095 * k, cx, cy + sy * 0.56 + h * 0.32, cz + (0.28 - i * 0.22) * sz, i % 2 ? 0x281e2c : 0xb82238, { r: [-0.40, 0, 0], e: i % 2 ? 0 : 0.45, par: bd.name }));
      }
      // Orbiting crimson-gold lunar blood-motes circling torso + vertical lunar eclipse sparks behind back
      extra.push(
        ...ring(6, (_rc, _rs, i) => B(0.068 * k, 0.068 * k, 0.068 * k, cx, cy + sy * 0.20, cz, i % 2 ? 0xe82c48 : 0xffd258, {
          o: [0.46 * k, (i % 2 ? 0.06 : -0.05) * k, 0],
          r: [0.6, 0.785, 0],
          e: 0.90,
          t: PAT.crystal,
          a: 'orbitY',
          ap: i * 1.0472,
          k: 0.85,
          par: bd.name,
        })),
        ...ring(4, (rc, rs, i) => B(0.05 * k, 0.11 * k, 0.045 * k, cx, cy + sy * 0.36, cz - sz * 0.72, i % 2 ? 0xff465c : 0xffe078, {
          o: [rc * 0.34 * k, rs * 0.34 * k, 0],
          r: [0, 0, (i / 4) * 6.2832],
          e: 0.86,
          t: PAT.crystal,
          a: 'orbitZ',
          k: -0.65,
          par: bd.name,
        })),
      );
    }
    if (hd) {
      const [cx, cy, cz] = hd.c, [sx, sy, sz] = hd.s;
      // Central crimson-gold blood-moon diadem spike + sweeping horned sovereign ear-crests + fierce brows/eyes
      extra.push(
        B(0.055 * k, 0.20 * k, 0.055 * k, cx, cy + sy * 0.88, cz + sz * 0.26, 0xe82c48, { r: [-0.22, 0.785, 0], e: 0.86, t: PAT.crystal, par: hd.name }),
        B(0.038 * k, 0.12 * k, 0.038 * k, cx, cy + sy * 1.18, cz + sz * 0.20, 0xffdc64, { r: [-0.22, 0.785, 0], e: 0.92, t: PAT.crystal, par: hd.name }),
      );
      for (const s of [-1, 1]) {
        extra.push(
          // Sweeping sovereign brow-horns arching up & back from temples
          B(0.055 * k, 0.18 * k, 0.055 * k, cx + s * sx * 0.44, cy + sy * 0.62, cz + sz * 0.16, 0x261a2c, { r: [-0.36, 0, -s * 0.56], t: PAT.streaks, par: hd.name }),
          B(0.042 * k, 0.16 * k, 0.042 * k, cx + s * sx * 0.72, cy + sy * 1.02, cz - sz * 0.12, 0xb8243a, { r: [-0.20, 0, -s * 0.22], e: 0.55, t: PAT.crystal, par: hd.name }),
          // Tall crimson-lined sovereign ear-crests
          B(0.072 * k, 0.24 * k, 0.055 * k, cx + s * sx * 0.42, cy + sy * 0.84, cz - sz * 0.08, 0x2a1e30, { r: [-0.18, 0, -s * 0.36], par: hd.name }),
          B(0.042 * k, 0.16 * k, 0.036 * k, cx + s * sx * 0.42, cy + sy * 0.82, cz - sz * 0.04, 0xa82038, { r: [-0.18, 0, -s * 0.36], e: 0.38, par: hd.name }),
          // Scowling brow ridge & fierce golden alpha eyes
          B(0.095 * k, 0.036 * k, 0.048 * k, cx + s * sx * 0.28, cy + sy * 0.32, cz + sz * 0.54, 0x1c1420, { r: [0, 0, s * 0.28], par: hd.name }),
          B(0.058 * k, 0.058 * k, 0.03 * k, cx + s * sx * 0.28, cy + sy * 0.16, cz + sz * 0.53, 0xffd84a, { e: 0.95, par: hd.name }),
        );
      }
    }
    // Crimson-veined ragged wing crests & curved wing-thumb talons on both wings (using true chord ~0.22*k)
    const chord = 0.22 * k;
    for (const [w, s] of [[wA, -1], [wB, 1]] as const) {
      if (!w) continue;
      const [wx, wy, wz] = w.c, wsx = w.s[0];
      const tipX = wx + s * wsx * 0.48;
      extra.push(
        B(wsx * 0.94, 0.032 * k, 0.045 * k, wx, wy + 0.018 * k, wz + chord * 0.14, 0xc8263e, { e: 0.62, t: PAT.veins, par: w.name }),
        B(wsx * 0.78, 0.028 * k, 0.038 * k, wx + s * wsx * 0.08, wy + 0.014 * k, wz - chord * 0.36, 0xa61e34, { r: [0, s * 0.26, 0], e: 0.52, par: w.name }),
        B(wsx * 0.38, 0.026 * k, chord * 0.68, tipX + s * wsx * 0.14, wy, wz - chord * 0.44, 0x3e1e2c, { r: [0, s * 0.24, 0], t: PAT.streaks, par: w.name }),
        B(wsx * 0.30, 0.026 * k, chord * 0.56, wx + s * wsx * 0.10, wy, wz - chord * 0.84, 0x361a28, { r: [0, s * 0.14, 0], t: PAT.streaks, par: w.name }),
        B(0.045 * k, 0.045 * k, 0.15 * k, wx + s * wsx * 0.36, wy + 0.03 * k, wz + chord * 0.38, 0xd8ccb8, { r: [-0.25, -s * 0.22, 0], par: w.name }),
      );
    }
    return [...ps, ...extra];
  }

  // 8. Rim Vihanga (elder_ray): sculpted tempest-horn crest fin crowning sky-manta brow, golden lightning-charged wingtip arcs, twin storm streamers, orbiting storm-gold lightning halo rings
  if (key === 'elder_ray') {
    const ps = scaleParts(base, k, (q) => (q.e ? q : { ...q, c: mixCol(q.c, 0x263478, 0.22), t: q.t ?? PAT.plumes }));
    const bd = findBody(ps);
    const w2A = anchor(ps, (q) => q.a === 'wingA2', 'e_w2A');
    const w2B = anchor(ps, (q) => q.a === 'wingB2', 'e_w2B');
    const w3A = anchor(ps, (q) => q.a === 'wingA3', 'e_w3A') ?? w2A;
    const w3B = anchor(ps, (q) => q.a === 'wingB3', 'e_w3B') ?? w2B;
    const extra: Part[] = [];
    if (bd) {
      const [cx, cy, cz] = bd.c, [sx, sy, sz] = bd.s;
      // Sculpted tempest-horn crest fin crowning the sky-manta brow + charged golden dorsal lightning keel
      extra.push(
        B(0.085 * k, 0.32 * k, sz * 0.84, cx, cy + sy * 0.66, cz - sz * 0.04, 0x344ca6, { r: [-0.14, 0, 0], t: PAT.plumes, par: bd.name }),
        B(0.055 * k, 0.14 * k, sz * 0.94, cx, cy + sy * 0.94, cz - sz * 0.02, 0xffe878, { r: [-0.14, 0, 0], e: 0.90, t: PAT.crystal, par: bd.name }),
        // Sweeping royal brow crest spire
        B(0.075 * k, 0.34 * k, 0.22 * k, cx, cy + sy * 0.82, cz + sz * 0.44, 0x2a3d8c, { r: [-0.38, 0, 0], t: PAT.scales, par: bd.name }),
        B(0.05 * k, 0.26 * k, 0.14 * k, cx, cy + sy * 1.12, cz + sz * 0.40, 0xfff094, { r: [-0.38, 0.785, 0], e: 0.92, t: PAT.crystal, par: bd.name }),
      );
      // Sweeping twin tempest crown horns arching up & back from the brow
      for (const s of [-1, 1]) {
        extra.push(
          B(0.07 * k, 0.26 * k, 0.12 * k, cx + s * sx * 0.38, cy + sy * 0.66, cz + sz * 0.40, 0x3a56b8, { r: [-0.42, 0, -s * 0.46], t: PAT.scales, par: bd.name }),
          B(0.052 * k, 0.24 * k, 0.08 * k, cx + s * sx * 0.62, cy + sy * 1.06, cz + sz * 0.24, 0xffe878, { r: [-0.52, 0.785, -s * 0.22], e: 0.90, t: PAT.crystal, par: bd.name }),
        );
      }
      // Orbiting storm-gold lightning halo rings & storm-motes crowning the sky-manta
      const haloY = cy + sy * 1.32;
      extra.push(
        ...ring(6, (_rc, _rs, i) => B(0.18 * k, 0.045 * k, 0.065 * k, cx, haloY, cz + sz * 0.06, i % 2 ? 0xffe878 : 0x9ec8ff, {
          o: [0.56 * k, (i % 2 ? 0.04 : -0.04) * k, 0],
          r: [0.18, 0.52, 0.12],
          e: 0.90,
          t: i % 2 ? PAT.crystal : PAT.runes,
          a: 'halo',
          ap: i * 1.0472,
          k: 0.85,
          par: bd.name,
        })),
        ...ring(6, (_rc, _rs, i) => B(0.08 * k, 0.08 * k, 0.08 * k, cx, cy + sy * 0.72, cz, i % 2 ? 0xfff29a : 0x8cc0ff, {
          o: [0.82 * k, (i % 2 ? 0.12 : -0.08) * k, 0],
          r: [0.5, 0.785, 0.25],
          e: 0.92,
          t: PAT.crystal,
          a: 'orbitY',
          ap: i * 1.0472,
          k: -0.75,
          par: bd.name,
        })),
      );
      // Double trailing luminous storm streamers (tail -> tail2)
      for (const s of [-1, 1]) {
        const tn = s < 0 ? 'ray_sA' : 'ray_sB';
        extra.push(
          B(0.065 * k, 0.04 * k, 0.88 * k, cx + s * sx * 0.38, cy, cz - sz * 0.52, 0x8ab2ff, { o: [0, 0, -0.44 * k], e: 0.78, a: 'tail', ap: s * 0.7, n: tn, par: bd.name }),
          B(0.045 * k, 0.03 * k, 0.82 * k, 0, 0, -0.88 * k, 0xffe880, { o: [0, 0, -0.41 * k], e: 0.90, a: 'tail2', ap: s * 0.7, par: tn }),
        );
      }
    }
    // Storm-vein ribs along mid-wings (w2)
    for (const [w, s] of [[w2A, -1], [w2B, 1]] as const) {
      if (!w) continue;
      const [wx, wy, wz] = w.c, [wsx, , wsz] = w.s;
      extra.push(
        B(wsx * 0.90, 0.035 * k, 0.06 * k, wx, wy + 0.03 * k, wz + wsz * 0.32, 0xaec8ff, { e: 0.72, par: w.name }),
        B(wsx * 0.68, 0.03 * k, 0.055 * k, wx + s * wsx * 0.08, wy + 0.025 * k, wz - wsz * 0.14, 0xffe878, { r: [0, s * 0.22, 0], e: 0.82, t: PAT.crystal, par: w.name }),
      );
    }
    // Golden lightning-charged wingtip arcs (e: 0.92) & crackling pulse nodes on outer wingtips (w3)
    for (const [w, s] of [[w3A, -1], [w3B, 1]] as const) {
      if (!w) continue;
      const [wx, wy, wz] = w.c, [wsx, , wsz] = w.s;
      const tipX = wx + s * wsx * 0.48;
      extra.push(
        B(wsx * 0.48, 0.042 * k, 0.072 * k, tipX + s * wsx * 0.14, wy + 0.02 * k, wz + wsz * 0.24, 0xffe878, { r: [0, s * 0.35, -s * 0.16], e: 0.90, t: PAT.crystal, par: w.name }),
        B(wsx * 0.42, 0.045 * k, 0.065 * k, tipX + s * wsx * 0.36, wy + 0.05 * k, wz - wsz * 0.04, 0xfff6c0, { r: [0, -s * 0.38, s * 0.18], e: 0.92, t: PAT.crystal, a: 'pulse', ap: s, par: w.name }),
        B(wsx * 0.34, 0.038 * k, 0.062 * k, tipX + s * wsx * 0.18, wy - 0.01 * k, wz - wsz * 0.32, 0xffe066, { r: [0, s * 0.45, 0], e: 0.90, t: PAT.crystal, par: w.name }),
      );
    }
    return [...ps, ...extra];
  }

  // 9. Spire Sakal (elder_shard): multi-tiered faceted crystalline crown-spire, dramatic asymmetric dorsal prism-wings, dual counter-orbiting amethyst/prismatic shard halos, FACELESS
  if (key === 'elder_shard') {
    // Deep obsidian-amethyst faceted body core so the gleaming prism crown & halos pop without pastel bloom washout
    const ps = scaleParts(base, k, (q) => ({
      ...q,
      c: mixCol(dark(q.c, 0.56), 0x2e164a, 0.44),
      t: q.t ?? PAT.crystal,
      e: Math.min(0.24, Math.max(0.14, (q.e ?? 0) * 0.32)),
    }));
    const bd = findBody(ps), hd = findHead(ps);
    const extra: Part[] = [];
    const haloY = hd ? worldY(ps, hd.part) + hd.s[1] * 0.45 : 1.60 * k;
    // Outer orbiting crown halo of 8 tall floating jewel-amethyst & prism-cyan crystal shards (a: 'halo')
    const shardCols = [0x9a3ae2, 0xd456e8, 0x6232b8, 0x3cb8ee, 0x8832d4, 0xc652ea, 0xa84ae4, 0x4cc4f4];
    for (let i = 0; i < 8; i++) {
      extra.push(
        B(0.14 * k, (0.44 + (i % 2) * 0.16) * k, 0.14 * k, 0, haloY, 0, shardCols[i], {
          o: [0.80 * k, (i % 2 ? 0.10 : -0.06) * k, 0],
          r: [0.22, 0.785, 0.18],
          e: 0.60,
          t: PAT.crystal,
          a: 'halo',
          ap: i * 0.7854,
        }),
      );
    }
    // Inner counter-orbiting halo of 6 faceted prismatic diamond shards circling upper shoulders (a: 'orbitY', k: -0.75)
    const innerY = bd ? worldY(ps, bd.part) + bd.s[1] * 0.45 : 1.25 * k;
    for (let i = 0; i < 6; i++) {
      extra.push(
        B(0.12 * k, 0.24 * k, 0.12 * k, 0, innerY, 0, i % 2 ? 0x42c0f2 : 0xc656ea, {
          o: [0.92 * k, (i % 2 ? 0.12 : -0.10) * k, 0],
          r: [0.42, 0.785, 0.32],
          e: 0.64,
          t: PAT.crystal,
          a: 'orbitY',
          ap: i * 1.0472,
          k: -0.75,
        }),
      );
    }
    if (bd) {
      const [cx, cy, cz] = bd.c, [sx, sy, sz] = bd.s;
      // Dramatic asymmetric dorsal prism-wings fanning high and wide behind the shoulders + faceted crystal pauldrons
      extra.push(
        B(0.22 * k, 1.04 * k, 0.22 * k, cx, cy + sy * 0.62, cz - sz * 0.66, 0x8632d4, { r: [-0.28, 0.785, 0], e: 0.56, t: PAT.crystal, par: bd.name }),
        // Asymmetric upper prism-wing spire accent on left (-x) & swept lower crystal blade on right (+x)
        B(0.16 * k, 0.96 * k, 0.14 * k, cx - sx * 0.76, cy + sy * 0.76, cz - sz * 0.54, 0x3eb6ec, { r: [-0.22, 0.785, 0.46], e: 0.62, t: PAT.crystal, par: bd.name }),
        B(0.15 * k, 0.84 * k, 0.14 * k, cx + sx * 0.88, cy + sy * 0.56, cz - sz * 0.52, 0xc44ee6, { r: [-0.26, 0.785, -0.68], e: 0.58, t: PAT.crystal, par: bd.name }),
      );
      for (const s of [-1, 1]) {
        extra.push(
          B(0.18 * k, (s < 0 ? 0.86 : 0.78) * k, 0.18 * k, cx + s * sx * 0.44, cy + sy * 0.54, cz - sz * 0.50, 0x9e3ee0, { r: [-0.22, 0.785, -s * 0.34], e: 0.54, t: PAT.crystal, par: bd.name }),
          B(0.14 * k, (s < 0 ? 0.60 : 0.72) * k, 0.14 * k, cx + s * sx * 0.72, cy + sy * 0.34, cz - sz * 0.24, 0x5c269c, { r: [-0.15, 0.785, -s * 0.62], e: 0.48, t: PAT.crystal, par: bd.name }),
          B(0.11 * k, 0.46 * k, 0.11 * k, cx + s * sx * 0.96, cy + sy * 0.14, cz - sz * 0.36, 0x38aee6, { r: [-0.18, 0.785, -s * 0.92], e: 0.58, t: PAT.crystal, par: bd.name }),
          B(0.17 * k, 0.30 * k, 0.18 * k, cx + s * sx * 0.56, cy + sy * 0.40, cz + sz * 0.08, 0x522882, { r: [0, 0.35, -s * 0.24], e: 0.36, t: PAT.crystal, par: bd.name }),
        );
      }
    }
    if (hd) {
      // Multi-tiered faceted crystalline crown-spire strictly atop/rear cranium (never front of head!)
      const [cx, cy, cz] = hd.c, [sx, sy, sz] = hd.s;
      extra.push(
        B(sx * 1.10, sy * 0.18, sz * 1.10, cx, cy + sy * 0.56, cz - sz * 0.06, 0x56248e, { r: [0, 0.785, 0], e: 0.42, t: PAT.crystal, par: hd.name }),
        B(sx * 0.62, sy * 0.58, sz * 0.62, cx, cy + sy * 0.84, cz - sz * 0.06, 0xb448e6, { r: [0, 0.785, 0], e: 0.58, t: PAT.crystal, par: hd.name }),
        B(sx * 0.34, sy * 0.54, sz * 0.34, cx, cy + sy * 1.28, cz - sz * 0.08, 0x48c2f4, { r: [-0.08, 0.39, 0], e: 0.68, t: PAT.crystal, par: hd.name }),
      );
      for (const s of [-1, 1]) {
        extra.push(
          B(0.11 * k, 0.36 * k, 0.11 * k, cx + s * sx * 0.52, cy + sy * 0.84, cz - sz * 0.12, 0x983ae2, { r: [-0.18, 0.785, -s * 0.42], e: 0.58, t: PAT.crystal, par: hd.name }),
        );
      }
    }
    return [...ps, ...extra];
  }

  return scaleParts(base, k);
}
