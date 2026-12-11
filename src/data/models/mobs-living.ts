import { B, dark, mixCol, PAT, type Part, ring, sym } from './shared';

// Living Ground passive wildlife, overworld hostiles, and early boss adds.
// Every model stands on y = 0 and faces +z; all coordinates are in blocks.

/** Two-segment sculpted arthropod leg pairs (coxa -> femur -> knee spur -> tibia + claw tip) fanning cleanly to y = 0. */
function crawlLegs(
  hx: number, py: number, zs: readonly number[], yaws: readonly number[],
  fLen: number, fPitch: number, fThick: number, tSplay: number, tThick: number,
  cFemur: number, cTibia: number, phaseStep: number, cAccent?: number,
): Part[] {
  const half: Part[] = [];
  const cJoint = cAccent ?? dark(cFemur, 0.78);
  const cClaw = dark(cTibia, 0.72);
  for (let i = 0; i < zs.length; i++) {
    const z = zs[i], ry = yaws[i], cr = Math.cos(ry), sr = Math.sin(ry);
    const legA = i % 2 ? 'legB' : 'legA';
    const ap = i * phaseStep || undefined;
    // femur rises outward along -x rotated by Rz(-fPitch) then Ry(ry)
    const fx = -fLen * Math.cos(fPitch), fy = fLen * Math.sin(fPitch);
    const kx = fx * cr, kz = -fx * sr;
    const kneeY = py + fy;
    // tibia drops from kneeY down to y = 0 while splaying outward by tSplay
    const tLen = Math.max(0.06, (kneeY - tThick * 0.35) / Math.cos(tSplay));
    const tx = -tLen * 0.5 * Math.sin(tSplay), ty = -tLen * 0.5 * Math.cos(tSplay);
    const tipX = -tLen * Math.sin(tSplay), tipY = -tLen * Math.cos(tSplay);
    const name = 'cl' + i;
    const knee = 'ck' + i;
    half.push(
      // Hip coxa socket, angled armored femur & dorsal femur chitin crest
      B(fThick * 1.15, fThick * 1.1, fThick * 1.2, -hx, py, z, cJoint, { o: [kx * 0.14, fy * 0.14, kz * 0.14], r: [0, ry, -fPitch * 0.5], t: PAT.chitin, a: legA, n: name, ap }),
      B(fLen, fThick, fThick * 1.05, 0, 0, 0, cFemur, { o: [kx * 0.52, fy * 0.52, kz * 0.52], r: [0, ry, -fPitch], t: PAT.chitin, par: name }),
      B(fLen * 0.68, fThick * 0.48, fThick * 0.68, 0, 0, 0, cJoint, { o: [kx * 0.54, fy * 0.54 + fThick * 0.52, kz * 0.54], r: [0, ry, -fPitch - 0.12], t: PAT.plate, par: name }),
      // Articulated knee cap spur, lower tibia, outer tibia barb & ground-gripping claw tip
      B(tThick * 1.25, tThick * 1.25, tThick * 1.25, kx, fy, kz, cJoint, { o: [0, tThick * 0.22, 0], r: [0, ry, -tSplay * 0.4], t: PAT.chitin, a: 'crawlerA', par: name, n: knee, ap: (i * 2.1) || undefined }),
      B(tThick, tLen, tThick, 0, 0, 0, cTibia, { o: [tx * cr, ty, -tx * sr], r: [0, ry, -tSplay], t: PAT.chitin, par: knee }),
      B(tThick * 0.65, tThick * 1.35, tThick * 0.65, 0, 0, 0, cJoint, { o: [tx * 0.72 * cr, ty * 0.65, -tx * 0.72 * sr], r: [0, ry, -tSplay - 0.48], par: knee }),
      B(tThick * 0.72, tThick * 0.85, tThick * 0.72, 0, 0, 0, cClaw, { o: [tipX * cr, tipY - tThick * 0.12, -tipX * sr], r: [0, ry, -tSplay * 1.15], par: knee }),
    );
  }
  return sym(half);
}

// ---- 1. Sheep (woolback, hw=0.42, h=1.1) ----
function woolback(): Part[] {
  const WOOL = 0xeee8d8, WOOL_HI = 0xf8f4ea, WOOL_SH = 0xd6cdb6, WOOL_D = 0xc2b79e, FACE = 0x46362c, FACE_D = 0x34261e;
  const HOOF = 0x241a14, HORN = 0xd8c69c, HORN2 = 0xb49c70, EAR_IN = 0x7a5448, LEATHER = 0x6c4426, BRASS = 0xd8b048;
  return [
    // Lush multi-tiered sculpted fleece torso with chamfered beveled wool curls
    B(0.72, 0.50, 0.96, 0, 0.72, -0.02, WOOL, { t: PAT.blotches, a: 'breath' }),
    B(0.60, 0.16, 0.84, 0, 1.00, -0.04, WOOL_HI, { r: [-0.04, 0, 0], t: PAT.blotches, a: 'breath' }),
    B(0.44, 0.10, 0.64, 0, 1.08, -0.02, WOOL_HI, { r: [0.05, 0, 0], t: PAT.blotches, a: 'breath' }),
    B(0.22, 0.12, 0.22, 0, 1.11, 0.20, WOOL_HI, { r: [0.14, 0.62, 0.08], t: PAT.blotches, a: 'breath' }),
    B(0.24, 0.11, 0.24, 0, 1.12, -0.06, WOOL, { r: [-0.06, 0.78, -0.06], t: PAT.blotches, a: 'breath' }),
    B(0.20, 0.11, 0.20, 0, 1.08, -0.32, WOOL_HI, { r: [-0.18, 0.52, 0.06], t: PAT.blotches, a: 'breath' }),
    B(0.56, 0.14, 0.80, 0, 0.46, -0.02, WOOL_SH, { t: PAT.blotches, a: 'breath' }),
    B(0.42, 0.10, 0.54, 0, 0.41, 0.02, WOOL_D, { r: [0.06, 0, 0], t: PAT.blotches, a: 'breath' }),
    B(0.56, 0.38, 0.22, 0, 0.72, -0.52, WOOL, { r: [-0.14, 0, 0], t: PAT.blotches, a: 'breath' }),
    B(0.42, 0.24, 0.16, 0, 0.86, -0.56, WOOL_HI, { r: [-0.28, 0, 0], t: PAT.blotches, a: 'breath' }),
    B(0.44, 0.20, 0.14, 0, 0.56, -0.52, WOOL_SH, { r: [0.24, 0, 0], t: PAT.blotches, a: 'breath' }),
    // Thick puffed chest brisket & layered wool ruff collar
    B(0.66, 0.44, 0.28, 0, 0.78, 0.46, WOOL_HI, { r: [0.12, 0, 0], t: PAT.blotches, a: 'breath' }),
    B(0.50, 0.22, 0.22, 0, 0.56, 0.49, WOOL_SH, { r: [0.26, 0, 0], t: PAT.blotches, a: 'breath' }),
    B(0.36, 0.16, 0.16, 0, 0.48, 0.46, WOOL_D, { r: [0.38, 0, 0], t: PAT.blotches, a: 'breath' }),
    B(0.50, 0.18, 0.24, 0, 1.00, 0.40, WOOL_HI, { r: [0.16, 0, 0], t: PAT.blotches, a: 'breath' }),
    B(0.38, 0.15, 0.20, 0, 0.94, 0.52, WOOL, { r: [0.32, 0, 0], t: PAT.blotches, a: 'breath' }),
    // Shepherd leather neck strap, clasp & swinging brass bell with rim and clapper
    B(0.38, 0.08, 0.28, 0, 0.78, 0.56, LEATHER, { r: [0.24, 0, 0], t: PAT.plate }),
    B(0.10, 0.09, 0.05, 0, 0.73, 0.67, BRASS, { r: [0.24, 0, 0], t: PAT.plate }),
    B(0.085, 0.10, 0.085, 0, 0.68, 0.64, BRASS, { o: [0, -0.055, 0], r: [0, 0.78, 0], t: PAT.plate, a: 'sway', k: 0.45, n: 'bell' }),
    B(0.115, 0.032, 0.115, 0, 0, 0, dark(BRASS, 0.85), { o: [0, -0.105, 0], r: [0, 0.78, 0], t: PAT.plate, par: 'bell' }),
    B(0.036, 0.042, 0.036, 0, 0, 0, HOOF, { o: [0, -0.125, 0], par: 'bell' }),
    // Sculpted neck -> dark ram head -> hinged jawB with crown curls & arched nasal bridge
    B(0.28, 0.24, 0.22, 0, 0.82, 0.50, WOOL, { o: [0, 0.04, 0.08], r: [0.28, 0, 0], t: PAT.blotches, a: 'neck', n: 'neck' }),
    B(0.32, 0.14, 0.18, 0, 0, 0, WOOL_HI, { o: [0, 0.13, 0.04], r: [0.18, 0, 0], t: PAT.blotches, par: 'neck' }),
    B(0.34, 0.32, 0.34, 0, 0.08, 0.16, FACE, { a: 'head', par: 'neck', n: 'head' }),
    B(0.38, 0.14, 0.34, 0, 0, 0, WOOL_HI, { o: [0, 0.195, -0.04], r: [-0.10, 0, 0], t: PAT.blotches, par: 'head' }),
    B(0.24, 0.095, 0.22, 0, 0, 0, WOOL, { o: [0, 0.255, 0.02], r: [0.14, 0.42, 0], t: PAT.blotches, par: 'head' }),
    B(0.22, 0.17, 0.22, 0, 0, 0, FACE_D, { o: [0, -0.045, 0.24], r: [0.16, 0, 0], par: 'head' }),
    B(0.16, 0.08, 0.18, 0, 0, 0, FACE, { o: [0, 0.045, 0.22], r: [0.30, 0, 0], par: 'head' }),
    B(0.12, 0.06, 0.12, 0, 0, 0, FACE_D, { o: [0, 0.015, 0.30], r: [0.42, 0, 0], par: 'head' }),
    B(0.14, 0.085, 0.06, 0, 0, 0, HOOF, { o: [0, -0.04, 0.355], par: 'head' }),
    B(0.15, 0.065, 0.18, 0, -0.10, 0.14, dark(FACE, 0.78), { o: [0, -0.035, 0.06], a: 'jawB', k: 0.35, par: 'head', n: 'jaw' }),
    B(0.10, 0.075, 0.08, 0, 0, 0, WOOL_SH, { o: [0, -0.065, 0.08], r: [0.24, 0, 0], t: PAT.blotches, par: 'jaw' }),
    // Layered 2-part fluffy wool tail (tail -> tail2)
    B(0.18, 0.20, 0.15, 0, 0.72, -0.58, WOOL_HI, { o: [0, -0.07, -0.06], r: [0.42, 0, 0], t: PAT.blotches, a: 'tail', n: 'tail' }),
    B(0.13, 0.11, 0.11, 0, 0, 0, WOOL, { o: [0, -0.02, -0.08], r: [0.28, 0.55, 0], t: PAT.blotches, par: 'tail' }),
    B(0.13, 0.14, 0.11, 0, -0.12, -0.09, WOOL_HI, { o: [0, -0.05, -0.04], r: [0.62, 0, 0], t: PAT.blotches, a: 'tail2', par: 'tail', n: 't2' }),
    B(0.09, 0.09, 0.08, 0, 0, 0, WOOL_SH, { o: [0, -0.09, -0.07], r: [0.80, 0.45, 0], t: PAT.blotches, par: 't2' }),
    ...sym([
      // Beveled layered flank, shoulder & haunch wool puffs
      B(0.14, 0.34, 0.74, -0.39, 0.73, -0.02, WOOL_SH, { r: [0, 0, 0.14], t: PAT.blotches, a: 'breath' }),
      B(0.12, 0.22, 0.58, -0.36, 0.91, -0.04, WOOL_HI, { r: [0, 0, 0.34], t: PAT.blotches, a: 'breath' }),
      B(0.11, 0.16, 0.54, -0.34, 0.55, -0.02, WOOL_D, { r: [0, 0, -0.26], t: PAT.blotches, a: 'breath' }),
      B(0.14, 0.26, 0.28, -0.34, 0.76, 0.38, WOOL_HI, { r: [0, -0.24, 0.16], t: PAT.blotches, a: 'breath' }),
      B(0.13, 0.24, 0.28, -0.32, 0.72, -0.38, WOOL_SH, { r: [0, 0.24, 0.16], t: PAT.blotches, a: 'breath' }),
      B(0.12, 0.18, 0.20, -0.28, 0.90, -0.44, WOOL_HI, { r: [-0.22, 0.28, 0.28], t: PAT.blotches, a: 'breath' }),
      // Sculpted cheekbones, nostrils, expressive non-glowing dark eyes & brows
      B(0.06, 0.14, 0.18, 0, 0, 0, FACE_D, { o: [-0.155, -0.03, 0.09], r: [0, -0.18, 0.16], par: 'head' }),
      B(0.03, 0.032, 0.025, 0, 0, 0, 0x16100c, { o: [-0.038, -0.035, 0.38], par: 'head' }),
      B(0.048, 0.032, 0.095, 0, 0, 0, FACE_D, { o: [-0.165, 0.088, 0.10], r: [0.06, 0, -0.18], par: 'head' }),
      B(0.036, 0.06, 0.065, 0, 0, 0, 0x16141c, { o: [-0.172, 0.04, 0.11], par: 'head' }),
      B(0.028, 0.028, 0.028, 0, 0, 0, 0xf2eee6, { o: [-0.176, 0.056, 0.128], par: 'head' }),
      // Flapping beveled ears with inner ear & tip tuft
      B(0.18, 0.065, 0.11, -0.16, 0.06, -0.02, FACE, { o: [-0.09, -0.03, 0], r: [0, 0.18, 0.42], a: 'earA', par: 'head', n: 'ear' }),
      B(0.12, 0.03, 0.07, 0, 0, 0, EAR_IN, { o: [-0.09, -0.048, 0.02], r: [0, 0.18, 0.42], par: 'ear' }),
      B(0.07, 0.045, 0.06, 0, 0, 0, FACE_D, { o: [-0.18, -0.07, -0.02], r: [0, 0.24, 0.62], par: 'ear' }),
      // Corrugated 5-segment spiral ram horns with horn boss ring
      B(0.115, 0.07, 0.115, 0, 0, 0, HORN2, { o: [-0.135, 0.155, -0.01], r: [-0.22, 0.12, 0.58], t: PAT.bands, par: 'head' }),
      B(0.095, 0.15, 0.095, 0, 0, 0, HORN, { o: [-0.19, 0.20, -0.04], r: [-0.42, 0.20, 0.68], t: PAT.bands, par: 'head' }),
      B(0.082, 0.15, 0.082, 0, 0, 0, HORN2, { o: [-0.275, 0.155, -0.14], r: [-1.08, 0.26, 0.34], t: PAT.bands, par: 'head' }),
      B(0.07, 0.14, 0.07, 0, 0, 0, HORN, { o: [-0.295, 0.025, -0.11], r: [0.42, 0.24, -0.12], t: PAT.bands, par: 'head' }),
      B(0.056, 0.13, 0.056, 0, 0, 0, HORN2, { o: [-0.28, -0.045, -0.01], r: [1.08, 0.20, -0.34], t: PAT.bands, par: 'head' }),
      B(0.042, 0.10, 0.042, 0, 0, 0, HORN, { o: [-0.25, -0.03, 0.095], r: [1.48, 0.16, -0.52], t: PAT.bands, par: 'head' }),
      // 3-joint articulated forelegs (legA -> shinA -> footA) with wool cuffs & split hooves (y = 0)
      B(0.13, 0.22, 0.14, -0.23, 0.46, 0.34, FACE, { o: [0, -0.10, 0], r: [0.06, 0, 0], a: 'legA', n: 'fl' }),
      B(0.21, 0.14, 0.22, 0, 0, 0, WOOL_SH, { o: [0, -0.02, 0], r: [0, 0, 0.10], t: PAT.blotches, par: 'fl' }),
      B(0.16, 0.09, 0.17, 0, 0, 0, WOOL_HI, { o: [-0.03, -0.09, 0.01], r: [0.08, 0, 0.14], t: PAT.blotches, par: 'fl' }),
      B(0.10, 0.18, 0.11, 0, -0.20, 0, FACE_D, { o: [0, -0.08, 0], r: [-0.05, 0, 0], a: 'shinA', par: 'fl', n: 'flk' }),
      B(0.115, 0.065, 0.12, 0, 0, 0, FACE, { o: [0, -0.01, 0.01], r: [0.12, 0, 0], par: 'flk' }),
      B(0.09, 0.07, 0.10, 0, -0.18, 0, FACE_D, { o: [0, -0.01, 0.01], r: [0.10, 0, 0], a: 'footA', par: 'flk', n: 'flf' }),
      B(0.052, 0.08, 0.14, 0, 0, 0, HOOF, { o: [-0.032, -0.04, 0.025], r: [0, 0.08, 0], par: 'flf' }),
      B(0.052, 0.08, 0.14, 0, 0, 0, HOOF, { o: [0.032, -0.04, 0.025], r: [0, -0.08, 0], par: 'flf' }),
      // 3-joint articulated hindlegs (legB -> shinB -> footB) with haunch cuffs & split hooves (y = 0)
      B(0.14, 0.22, 0.16, -0.23, 0.46, -0.36, FACE, { o: [0, -0.10, -0.01], r: [-0.08, 0, 0], a: 'legB', n: 'hl' }),
      B(0.22, 0.15, 0.24, 0, 0, 0, WOOL_SH, { o: [0, -0.02, 0], r: [0, 0, 0.10], t: PAT.blotches, par: 'hl' }),
      B(0.16, 0.09, 0.18, 0, 0, 0, WOOL_HI, { o: [-0.03, -0.09, -0.02], r: [-0.10, 0, 0.14], t: PAT.blotches, par: 'hl' }),
      B(0.10, 0.18, 0.11, 0, -0.20, -0.02, FACE_D, { o: [0, -0.08, 0.01], r: [0.10, 0, 0], a: 'shinB', par: 'hl', n: 'hlk' }),
      B(0.11, 0.065, 0.12, 0, 0, 0, FACE, { o: [0, -0.01, -0.01], r: [-0.14, 0, 0], par: 'hlk' }),
      B(0.09, 0.07, 0.10, 0, -0.18, 0.01, FACE_D, { o: [0, -0.01, 0.01], r: [0.08, 0, 0], a: 'footB', par: 'hlk', n: 'hlf' }),
      B(0.052, 0.08, 0.14, 0, 0, 0, HOOF, { o: [-0.032, -0.04, 0.025], r: [0, 0.08, 0], par: 'hlf' }),
      B(0.052, 0.08, 0.14, 0, 0, 0, HOOF, { o: [0.032, -0.04, 0.025], r: [0, -0.08, 0], par: 'hlf' }),
    ]),
  ];
}

// ---- 2. Grouse (gobblet, hw=0.25, h=0.6) ----
function gobblet(): Part[] {
  const RUSSET = 0xa85e32, CHEST = 0x864422, CREAM = 0xdfd0b4, DARK = 0x4c2816, HEAD = 0xcab494;
  const COMB = 0xd8362a, BEAK = 0xf0a62e, BEAK2 = 0xc97b18, LEG = 0xdc942a, TIP = 0xeee4ce, CLAW = 0x3a2414;
  return [
    // Sculpted keeled game-bird torso with layered saddle, mantle & breast plumage
    B(0.32, 0.26, 0.40, 0, 0.33, -0.01, RUSSET, { t: PAT.plumes, a: 'breath' }),
    B(0.26, 0.20, 0.18, 0, 0.31, 0.16, CREAM, { r: [0.18, 0, 0], t: PAT.bands, a: 'breath' }),
    B(0.20, 0.14, 0.15, 0, 0.23, 0.18, CREAM, { r: [0.34, 0, 0], t: PAT.bands, a: 'breath' }),
    B(0.18, 0.12, 0.26, 0, 0.20, 0.03, DARK, { r: [0.14, 0, 0], t: PAT.plumes, a: 'breath' }),
    B(0.26, 0.09, 0.34, 0, 0.465, -0.03, CHEST, { r: [-0.08, 0, 0], t: PAT.plumes, a: 'breath' }),
    B(0.20, 0.075, 0.24, 0, 0.485, 0.04, RUSSET, { r: [0.12, 0, 0], t: PAT.plumes, a: 'breath' }),
    B(0.22, 0.18, 0.16, 0, 0.34, -0.23, CHEST, { r: [0.22, 0, 0], t: PAT.plumes, a: 'breath' }),
    B(0.18, 0.10, 0.16, 0, 0.42, -0.20, DARK, { r: [0.32, 0, 0], t: PAT.bands, a: 'breath' }),
    B(0.16, 0.10, 0.14, 0, 0.24, -0.18, CREAM, { r: [-0.28, 0, 0], t: PAT.plumes, a: 'breath' }),
    // Puffed ruffed neck and alert bobbing head (neck -> head)
    B(0.16, 0.17, 0.16, 0, 0.42, 0.15, HEAD, { o: [0, 0.08, 0.03], r: [0.18, 0, 0], t: PAT.plumes, a: 'neck', n: 'neck' }),
    B(0.24, 0.10, 0.22, 0, 0, 0, CREAM, { o: [0, 0.02, 0.02], r: [0.16, 0, 0], t: PAT.bands, par: 'neck' }),
    B(0.21, 0.08, 0.19, 0, 0, 0, DARK, { o: [0, 0.085, -0.01], r: [-0.16, 0, 0], t: PAT.plumes, par: 'neck' }),
    B(0.18, 0.07, 0.14, 0, 0, 0, RUSSET, { o: [0, 0.04, 0.07], r: [0.28, 0, 0], t: PAT.bands, par: 'neck' }),
    B(0.14, 0.08, 0.12, 0, 0, 0, CHEST, { o: [0, 0.12, -0.05], r: [-0.32, 0, 0], t: PAT.plumes, par: 'neck' }),
    B(0.16, 0.15, 0.18, 0, 0.18, 0.05, HEAD, { a: 'head', par: 'neck', n: 'head' }),
    B(0.13, 0.055, 0.15, 0, 0, 0, CHEST, { o: [0, 0.075, -0.02], r: [-0.14, 0, 0], t: PAT.plumes, par: 'head' }),
    B(0.10, 0.06, 0.10, 0, 0, 0, DARK, { o: [0, 0.04, -0.10], r: [-0.42, 0, 0], t: PAT.plumes, par: 'head' }),
    // Serrated 4-notch crimson crest comb & twin throat wattles
    B(0.048, 0.075, 0.05, 0, 0, 0, COMB, { o: [0, 0.095, 0.065], r: [0.22, 0, 0], par: 'head' }),
    B(0.05, 0.09, 0.055, 0, 0, 0, COMB, { o: [0, 0.108, 0.02], r: [0.08, 0, 0], par: 'head' }),
    B(0.05, 0.095, 0.055, 0, 0, 0, COMB, { o: [0, 0.11, -0.028], r: [-0.18, 0, 0], par: 'head' }),
    B(0.045, 0.075, 0.05, 0, 0, 0, dark(COMB, 0.85), { o: [0, 0.09, -0.075], r: [-0.46, 0, 0], par: 'head' }),
    B(0.052, 0.075, 0.048, 0, 0, 0, COMB, { o: [0, -0.085, 0.082], r: [0.18, 0, 0], par: 'head' }),
    B(0.038, 0.055, 0.038, 0, 0, 0, dark(COMB, 0.86), { o: [0, -0.125, 0.076], r: [0.28, 0, 0], par: 'head' }),
    // Hooked multi-part beak with dark cere & lower mandible
    B(0.068, 0.042, 0.045, 0, 0, 0, DARK, { o: [0, 0.015, 0.095], r: [0.12, 0, 0], par: 'head' }),
    B(0.062, 0.045, 0.095, 0, 0, 0, BEAK, { o: [0, 0.005, 0.13], r: [0.12, 0, 0], par: 'head' }),
    B(0.042, 0.038, 0.055, 0, 0, 0, BEAK2, { o: [0, -0.014, 0.18], r: [0.48, 0, 0], par: 'head' }),
    B(0.048, 0.028, 0.08, 0, -0.03, 0.06, BEAK2, { o: [0, -0.006, 0.05], a: 'jawB', k: 0.3, par: 'head' }),
    // Central barred tail fan feather with subterminal band & pale tip (1 of 7)
    B(0.095, 0.038, 0.24, 0, 0.38, -0.26, DARK, { o: [0, 0.07, -0.11], r: [0.58, 0, 0], t: PAT.bands, a: 'tail', n: 'tail' }),
    B(0.092, 0.036, 0.055, 0, 0, 0, RUSSET, { o: [0, 0.115, -0.17], r: [0.58, 0, 0], par: 'tail' }),
    B(0.095, 0.04, 0.048, 0, 0, 0, TIP, { o: [0, 0.145, -0.215], r: [0.58, 0, 0], par: 'tail' }),
    ...sym([
      // Sculpted layered flank, breast & scapular plumage
      B(0.08, 0.16, 0.30, -0.165, 0.33, -0.01, RUSSET, { r: [0, 0, 0.18], t: PAT.plumes, a: 'breath' }),
      B(0.07, 0.12, 0.18, -0.13, 0.29, 0.13, CREAM, { r: [0.12, -0.26, 0.22], t: PAT.bands, a: 'breath' }),
      B(0.07, 0.10, 0.22, -0.14, 0.43, -0.04, CHEST, { r: [-0.08, 0.10, 0.34], t: PAT.plumes, a: 'breath' }),
      B(0.065, 0.11, 0.14, -0.12, 0.35, -0.20, DARK, { r: [0.22, 0.24, 0.20], t: PAT.bands, a: 'breath' }),
      // Glossy non-glowing dark eyes, crimson grouse brow, cheek & ear covert
      B(0.03, 0.045, 0.045, 0, 0, 0, 0x101018, { o: [-0.082, 0.02, 0.04], par: 'head' }),
      B(0.022, 0.02, 0.02, 0, 0, 0, 0xf8f6f0, { o: [-0.086, 0.03, 0.05], par: 'head' }),
      B(0.032, 0.028, 0.075, 0, 0, 0, COMB, { o: [-0.08, 0.056, 0.04], r: [0, 0, -0.14], par: 'head' }),
      B(0.028, 0.032, 0.09, 0, 0, 0, DARK, { o: [-0.082, -0.025, 0.02], r: [0.16, 0, 0], par: 'head' }),
      B(0.035, 0.04, 0.055, 0, 0, 0, CREAM, { o: [-0.085, 0.005, -0.03], r: [-0.14, 0.22, 0], par: 'head' }),
      // Layered folded flank wings with coverts, secondaries & barred primary tips
      B(0.075, 0.18, 0.29, -0.16, 0.36, 0.03, CHEST, { o: [-0.03, -0.02, -0.04], r: [-0.12, -0.08, 0.12], t: PAT.plumes, a: 'wingA', k: 0.16, n: 'wg' }),
      B(0.06, 0.095, 0.22, 0, 0, 0, CREAM, { o: [-0.052, 0.035, -0.01], r: [-0.12, -0.08, 0.18], t: PAT.bands, par: 'wg' }),
      B(0.055, 0.085, 0.20, 0, 0, 0, RUSSET, { o: [-0.058, -0.02, -0.07], r: [-0.18, -0.10, 0.16], t: PAT.plumes, par: 'wg' }),
      B(0.048, 0.06, 0.12, 0, 0, 0, TIP, { o: [-0.054, 0.05, 0.06], r: [0.14, -0.16, 0.26], par: 'wg' }),
      B(0.05, 0.105, 0.18, 0, 0, 0, DARK, { o: [-0.035, -0.05, -0.19], r: [-0.26, -0.12, 0.08], t: PAT.bands, par: 'wg' }),
      B(0.042, 0.075, 0.16, 0, 0, 0, CHEST, { o: [-0.028, -0.085, -0.22], r: [-0.34, -0.14, 0.06], t: PAT.bands, par: 'wg' }),
      // Fanned 7-feather tail (3 side feathers per side with white barred tips)
      B(0.082, 0.035, 0.23, 0, 0, 0, RUSSET, { o: [-0.068, 0.065, -0.10], r: [0.54, 0.28, 0.18], t: PAT.bands, par: 'tail' }),
      B(0.078, 0.035, 0.045, 0, 0, 0, TIP, { o: [-0.105, 0.13, -0.195], r: [0.54, 0.28, 0.18], par: 'tail' }),
      B(0.076, 0.034, 0.21, 0, 0, 0, DARK, { o: [-0.125, 0.05, -0.082], r: [0.46, 0.56, 0.30], t: PAT.bands, par: 'tail' }),
      B(0.072, 0.034, 0.042, 0, 0, 0, TIP, { o: [-0.185, 0.10, -0.155], r: [0.46, 0.56, 0.30], par: 'tail' }),
      B(0.07, 0.032, 0.18, 0, 0, 0, RUSSET, { o: [-0.168, 0.03, -0.052], r: [0.34, 0.84, 0.42], t: PAT.bands, par: 'tail' }),
      B(0.064, 0.032, 0.04, 0, 0, 0, TIP, { o: [-0.235, 0.065, -0.10], r: [0.34, 0.84, 0.42], par: 'tail' }),
      // Feathered drumsticks, articulated shins, rear spurs & splayed 4-toed talons (y = 0)
      B(0.095, 0.11, 0.105, -0.085, 0.21, -0.01, CHEST, { o: [0, -0.04, 0], r: [-0.10, 0, 0], t: PAT.plumes, a: 'legA', n: 'lg' }),
      B(0.11, 0.065, 0.115, 0, 0, 0, CREAM, { o: [-0.01, -0.07, 0], r: [0, 0, 0.14], t: PAT.bands, par: 'lg' }),
      B(0.036, 0.11, 0.036, 0, -0.09, 0, LEG, { o: [0, -0.055, 0], r: [0.06, 0, 0], a: 'shinA', par: 'lg', n: 'sh' }),
      B(0.045, 0.028, 0.045, 0, 0, 0, BEAK2, { o: [0, -0.02, 0], par: 'sh' }),
      B(0.02, 0.025, 0.048, 0, 0, 0, CLAW, { o: [0.018, -0.072, -0.026], r: [0.42, 0, 0], par: 'sh' }),
      B(0.024, 0.02, 0.092, 0, 0, 0, LEG, { o: [0, -0.11, 0.044], par: 'sh' }),
      B(0.018, 0.02, 0.032, 0, 0, 0, CLAW, { o: [0, -0.11, 0.098], r: [0.22, 0, 0], par: 'sh' }),
      B(0.022, 0.02, 0.076, 0, 0, 0, LEG, { o: [-0.034, -0.11, 0.035], r: [0, -0.46, 0], par: 'sh' }),
      B(0.016, 0.018, 0.028, 0, 0, 0, CLAW, { o: [-0.056, -0.11, 0.076], r: [0.22, -0.46, 0], par: 'sh' }),
      B(0.022, 0.02, 0.076, 0, 0, 0, LEG, { o: [0.034, -0.11, 0.035], r: [0, 0.46, 0], par: 'sh' }),
      B(0.016, 0.018, 0.028, 0, 0, 0, CLAW, { o: [0.056, -0.11, 0.076], r: [0.22, 0.46, 0], par: 'sh' }),
      B(0.022, 0.02, 0.052, 0, 0, 0, BEAK2, { o: [0, -0.11, -0.032], par: 'sh' }),
    ]),
  ];
}

// ---- 3. Boar (burrowhog, hw=0.4, h=0.85) ----
function burrowhog(): Part[] {
  const HIDE = 0x62422e, HIDE2 = 0x765238, HIDE_D = 0x4c3222, MANE = 0x342014, SNOUT = 0x9c7258, NOSTRIL = 0x2e1a14;
  const TUSK = 0xf2ead6, TUSK2 = 0xd8cca8, HOOF = 0x221610;
  return [
    // Muscular sloped boar torso with armored shoulder hump & tapered haunches
    B(0.68, 0.52, 0.52, 0, 0.57, 0.20, HIDE, { r: [0.06, 0, 0], t: PAT.streaks, a: 'breath' }),
    B(0.58, 0.18, 0.44, 0, 0.82, 0.22, HIDE_D, { r: [-0.14, 0, 0], t: PAT.streaks, a: 'breath' }),
    B(0.46, 0.12, 0.32, 0, 0.89, 0.28, HIDE_D, { r: [-0.22, 0, 0], t: PAT.streaks, a: 'breath' }),
    B(0.60, 0.46, 0.44, 0, 0.53, -0.12, HIDE, { t: PAT.streaks, a: 'breath' }),
    B(0.50, 0.38, 0.34, 0, 0.49, -0.38, HIDE_D, { r: [-0.16, 0, 0], t: PAT.streaks, a: 'breath' }),
    B(0.38, 0.24, 0.20, 0, 0.58, -0.48, HIDE_D, { r: [-0.34, 0, 0], t: PAT.streaks, a: 'breath' }),
    B(0.46, 0.14, 0.72, 0, 0.32, 0.0, dark(HIDE, 0.78), { t: PAT.streaks, a: 'breath' }),
    B(0.52, 0.28, 0.22, 0, 0.48, 0.46, HIDE_D, { r: [0.22, 0, 0], t: PAT.streaks, a: 'breath' }),
    B(0.38, 0.14, 0.20, 0, 0.36, 0.40, dark(HIDE, 0.74), { r: [0.34, 0, 0], t: PAT.streaks, a: 'breath' }),
    // Jagged 7-segment spiked dorsal bristle mane
    B(0.14, 0.15, 0.18, 0, 0.90, 0.44, MANE, { r: [-0.20, 0, 0], t: PAT.streaks }),
    B(0.16, 0.18, 0.20, 0, 0.93, 0.30, MANE, { r: [-0.26, 0, 0], t: PAT.streaks }),
    B(0.15, 0.19, 0.20, 0, 0.91, 0.15, MANE, { r: [-0.30, 0, 0], t: PAT.streaks }),
    B(0.14, 0.17, 0.19, 0, 0.86, 0.00, MANE, { r: [-0.34, 0, 0], t: PAT.streaks }),
    B(0.12, 0.15, 0.18, 0, 0.80, -0.15, MANE, { r: [-0.38, 0, 0], t: PAT.streaks }),
    B(0.10, 0.13, 0.16, 0, 0.74, -0.29, MANE, { r: [-0.42, 0, 0], t: PAT.streaks }),
    B(0.085, 0.11, 0.14, 0, 0.67, -0.42, MANE, { r: [-0.48, 0, 0], t: PAT.streaks }),
    // Heavy sculpted head, brow crest, snout disc, nostrils, hinged lower jaw (jawB)
    B(0.44, 0.38, 0.38, 0, 0.56, 0.48, HIDE2, { o: [0, 0.04, 0.08], t: PAT.streaks, a: 'head', n: 'head' }),
    B(0.42, 0.11, 0.28, 0, 0, 0, MANE, { o: [0, 0.215, 0.10], r: [-0.14, 0, 0], t: PAT.streaks, par: 'head' }),
    B(0.32, 0.10, 0.24, 0, 0, 0, HIDE_D, { o: [0, 0.15, 0.22], r: [0.34, 0, 0], t: PAT.streaks, par: 'head' }),
    B(0.30, 0.21, 0.24, 0, 0, 0, mixCol(HIDE2, SNOUT, 0.38), { o: [0, -0.02, 0.30], r: [0.22, 0, 0], par: 'head' }),
    B(0.22, 0.08, 0.18, 0, 0, 0, HIDE2, { o: [0, 0.06, 0.34], r: [0.30, 0, 0], par: 'head' }),
    B(0.24, 0.18, 0.08, 0, 0, 0, SNOUT, { o: [0, -0.07, 0.435], par: 'head' }),
    B(0.26, 0.05, 0.055, 0, 0, 0, dark(SNOUT, 0.84), { o: [0, 0.015, 0.455], r: [0.14, 0, 0], par: 'head' }),
    B(0.22, 0.045, 0.05, 0, 0, 0, dark(SNOUT, 0.78), { o: [0, -0.15, 0.44], r: [-0.16, 0, 0], par: 'head' }),
    B(0.26, 0.09, 0.26, 0, -0.14, 0.14, HIDE_D, { o: [0, -0.02, 0.10], a: 'jawB', k: 0.4, par: 'head', n: 'jaw' }),
    B(0.16, 0.07, 0.12, 0, 0, 0, MANE, { o: [0, -0.065, 0.14], r: [0.28, 0, 0], t: PAT.streaks, par: 'jaw' }),
    // Flicking kinked tasseled tail (tail -> tail2)
    B(0.055, 0.20, 0.055, 0, 0.58, -0.54, MANE, { o: [0, -0.06, -0.07], r: [0.68, 0, 0], a: 'tail', n: 'tail' }),
    B(0.048, 0.14, 0.048, 0, -0.10, -0.12, MANE, { o: [0, -0.05, -0.05], r: [0.38, 0, 0], a: 'tail2', par: 'tail', n: 't2' }),
    B(0.095, 0.13, 0.095, 0, 0, 0, dark(MANE, 0.78), { o: [0, -0.11, -0.09], r: [0.48, 0.78, 0], t: PAT.streaks, par: 't2' }),
    B(0.065, 0.11, 0.065, 0, 0, 0, HIDE_D, { o: [0, -0.14, -0.12], r: [0.62, 0.35, 0], t: PAT.streaks, par: 't2' }),
    ...sym([
      // Beveled armored shoulder & flank hide plates + tapered haunches
      B(0.12, 0.34, 0.44, -0.35, 0.58, 0.22, HIDE_D, { r: [0, -0.14, 0.18], t: PAT.streaks, a: 'breath' }),
      B(0.10, 0.20, 0.36, -0.32, 0.76, 0.20, HIDE2, { r: [0, -0.10, 0.38], t: PAT.streaks, a: 'breath' }),
      B(0.10, 0.24, 0.36, -0.32, 0.52, -0.10, HIDE, { r: [0, 0.08, 0.16], t: PAT.streaks, a: 'breath' }),
      B(0.10, 0.26, 0.30, -0.30, 0.54, -0.34, HIDE_D, { r: [0, 0.20, 0.16], t: PAT.streaks, a: 'breath' }),
      B(0.09, 0.16, 0.22, -0.24, 0.68, -0.40, HIDE_D, { r: [-0.18, 0.24, 0.32], t: PAT.streaks, a: 'breath' }),
      // Shaggy cheek jowls, nostrils, scowling brows & deep-set non-glowing eyes
      B(0.11, 0.16, 0.22, 0, 0, 0, MANE, { o: [-0.235, -0.06, 0.12], r: [0, -0.24, 0.26], t: PAT.streaks, par: 'head' }),
      B(0.08, 0.11, 0.16, 0, 0, 0, HIDE_D, { o: [-0.21, -0.11, 0.20], r: [0.16, -0.28, 0.34], t: PAT.streaks, par: 'head' }),
      B(0.046, 0.056, 0.032, 0, 0, 0, NOSTRIL, { o: [-0.056, -0.065, 0.475], par: 'head' }),
      B(0.085, 0.048, 0.13, 0, 0, 0, MANE, { o: [-0.19, 0.13, 0.20], r: [0.18, 0, -0.22], par: 'head' }),
      B(0.05, 0.06, 0.06, 0, 0, 0, 0x1a120e, { o: [-0.20, 0.08, 0.21], par: 'head' }),
      B(0.025, 0.025, 0.025, 0, 0, 0, 0xd8a864, { o: [-0.206, 0.09, 0.226], par: 'head' }),
      // 4-segment curved razor ivory tusks + upper tusk & cheek guard
      B(0.064, 0.13, 0.064, 0, 0, 0, TUSK2, { o: [-0.14, -0.10, 0.32], r: [0.40, -0.28, 0.62], t: PAT.bands, par: 'head' }),
      B(0.054, 0.13, 0.054, 0, 0, 0, TUSK, { o: [-0.205, -0.01, 0.38], r: [0.28, -0.24, 0.08], t: PAT.bands, par: 'head' }),
      B(0.042, 0.12, 0.042, 0, 0, 0, TUSK, { o: [-0.215, 0.085, 0.405], r: [0.06, -0.18, -0.26], par: 'head' }),
      B(0.028, 0.085, 0.028, 0, 0, 0, 0xfdfaf0, { o: [-0.195, 0.165, 0.41], r: [-0.12, -0.12, -0.54], par: 'head' }),
      B(0.044, 0.08, 0.044, 0, 0, 0, TUSK2, { o: [-0.155, -0.035, 0.24], r: [0.18, -0.22, 0.68], par: 'head' }),
      // Alert notched bristle ears (earA)
      B(0.10, 0.17, 0.06, -0.19, 0.20, 0.02, MANE, { o: [-0.05, 0.07, -0.01], r: [-0.22, 0.22, 0.48], a: 'earA', par: 'head', n: 'ear' }),
      B(0.06, 0.11, 0.03, 0, 0, 0, SNOUT, { o: [-0.05, 0.06, 0.02], r: [-0.22, 0.22, 0.48], par: 'ear' }),
      B(0.055, 0.07, 0.04, 0, 0, 0, HIDE_D, { o: [-0.095, 0.14, -0.02], r: [-0.30, 0.28, 0.62], par: 'ear' }),
      // 3-joint trotting forelegs (legA -> shinA -> footA) with dewclaws & cloven hooves (y = 0)
      B(0.16, 0.17, 0.17, -0.22, 0.34, 0.32, HIDE_D, { o: [0, -0.07, 0], r: [0.06, 0, 0], t: PAT.streaks, a: 'legA', n: 'fl' }),
      B(0.14, 0.10, 0.14, 0, 0, 0, MANE, { o: [-0.03, -0.06, -0.03], r: [-0.16, 0, 0.14], t: PAT.streaks, par: 'fl' }),
      B(0.11, 0.14, 0.12, 0, -0.14, 0, MANE, { o: [0, -0.06, 0], r: [-0.06, 0, 0], a: 'shinA', par: 'fl', n: 'flk' }),
      B(0.12, 0.06, 0.12, 0, 0, 0, HIDE_D, { o: [0, -0.01, 0.01], r: [0.14, 0, 0], par: 'flk' }),
      B(0.095, 0.065, 0.105, 0, -0.13, 0, MANE, { o: [0, -0.01, 0.01], r: [0.08, 0, 0], a: 'footA', par: 'flk', n: 'flf' }),
      B(0.048, 0.045, 0.06, 0, 0, 0, HOOF, { o: [0, -0.015, -0.05], r: [-0.38, 0, 0], par: 'flf' }),
      B(0.055, 0.07, 0.14, 0, 0, 0, HOOF, { o: [-0.032, -0.035, 0.025], r: [0, 0.08, 0], par: 'flf' }),
      B(0.055, 0.07, 0.14, 0, 0, 0, HOOF, { o: [0.032, -0.035, 0.025], r: [0, -0.08, 0], par: 'flf' }),
      // 3-joint trotting hindlegs (legB -> shinB -> footB) with dewclaws & cloven hooves (y = 0)
      B(0.16, 0.17, 0.18, -0.20, 0.34, -0.36, dark(HIDE, 0.76), { o: [0, -0.07, -0.01], r: [-0.10, 0, 0], t: PAT.streaks, a: 'legB', n: 'hl' }),
      B(0.14, 0.10, 0.15, 0, 0, 0, HIDE_D, { o: [-0.03, -0.06, -0.03], r: [-0.18, 0, 0.14], t: PAT.streaks, par: 'hl' }),
      B(0.11, 0.14, 0.12, 0, -0.14, -0.02, MANE, { o: [0, -0.06, 0.01], r: [0.12, 0, 0], a: 'shinB', par: 'hl', n: 'hlk' }),
      B(0.115, 0.06, 0.12, 0, 0, 0, HIDE_D, { o: [0, -0.01, -0.01], r: [-0.16, 0, 0], par: 'hlk' }),
      B(0.095, 0.065, 0.105, 0, -0.13, 0.01, MANE, { o: [0, -0.01, 0.01], r: [0.06, 0, 0], a: 'footB', par: 'hlk', n: 'hlf' }),
      B(0.048, 0.045, 0.06, 0, 0, 0, HOOF, { o: [0, -0.015, -0.05], r: [-0.38, 0, 0], par: 'hlf' }),
      B(0.055, 0.07, 0.14, 0, 0, 0, HOOF, { o: [-0.032, -0.035, 0.025], r: [0, 0.08, 0], par: 'hlf' }),
      B(0.055, 0.07, 0.14, 0, 0, 0, HOOF, { o: [0.032, -0.035, 0.025], r: [0, -0.08, 0], par: 'hlf' }),
    ]),
  ];
}

// ---- 4. Hare (dune_skipper, hw=0.3, h=0.4) ----
function duneSkipper(): Part[] {
  const SAND = 0xd4b26a, CREAM = 0xeee0bc, TAWNY = 0xb8924a, STRIPE = 0x8e6b32, DARK = 0x624822;
  const EAR_TIP = 0x463422, PINK = 0xe2a89e, NOSE = 0xd88480, PUFF = 0xf8f4ec, CLAW = 0x4c3a24;
  return [
    // Sleek arched desert hare torso with dorsal stripe, tapered chest & coiled haunches
    B(0.27, 0.20, 0.44, 0, 0.24, -0.02, SAND, { r: [-0.14, 0, 0], t: PAT.streaks, a: 'breath' }),
    B(0.16, 0.06, 0.36, 0, 0.335, -0.02, STRIPE, { r: [-0.14, 0, 0], t: PAT.streaks, a: 'breath' }),
    B(0.12, 0.055, 0.22, 0, 0.335, -0.22, DARK, { r: [-0.26, 0, 0], t: PAT.streaks, a: 'breath' }),
    B(0.22, 0.12, 0.36, 0, 0.155, 0.04, CREAM, { r: [0.06, 0, 0], t: PAT.streaks, a: 'breath' }),
    B(0.30, 0.22, 0.24, 0, 0.23, -0.20, TAWNY, { r: [-0.08, 0, 0], t: PAT.streaks, a: 'breath' }),
    B(0.24, 0.14, 0.18, 0, 0.30, -0.26, SAND, { r: [-0.32, 0, 0], t: PAT.streaks, a: 'breath' }),
    B(0.22, 0.12, 0.16, 0, 0.17, -0.26, TAWNY, { r: [0.22, 0, 0], t: PAT.streaks, a: 'breath' }),
    B(0.21, 0.14, 0.15, 0, 0.26, 0.18, CREAM, { r: [0.24, 0, 0], t: PAT.streaks, a: 'breath' }),
    B(0.16, 0.10, 0.12, 0, 0.19, 0.20, CREAM, { r: [0.36, 0, 0], t: PAT.streaks, a: 'breath' }),
    B(0.18, 0.08, 0.14, 0, 0.31, 0.12, TAWNY, { r: [0.18, 0, 0], t: PAT.streaks, a: 'breath' }),
    B(0.14, 0.07, 0.14, 0, 0.34, 0.04, SAND, { r: [-0.08, 0, 0], t: PAT.streaks, a: 'breath' }),
    B(0.20, 0.08, 0.12, 0, 0.26, -0.32, CREAM, { r: [-0.42, 0, 0], t: PAT.streaks, a: 'breath' }),
    // Agile neck -> sculpted head -> chin with muzzle & twitchy nose
    B(0.14, 0.12, 0.14, 0, 0.28, 0.16, SAND, { o: [0, 0.02, 0.03], r: [0.24, 0, 0], t: PAT.streaks, a: 'neck', n: 'neck' }),
    B(0.15, 0.07, 0.11, 0, 0, 0, CREAM, { o: [0, -0.02, 0.06], r: [0.32, 0, 0], t: PAT.streaks, par: 'neck' }),
    B(0.20, 0.17, 0.22, 0, 0.03, 0.06, SAND, { o: [0, 0.02, 0.04], t: PAT.streaks, a: 'head', par: 'neck', n: 'head' }),
    B(0.15, 0.06, 0.16, 0, 0, 0, TAWNY, { o: [0, 0.10, 0.02], r: [0.12, 0, 0], par: 'head' }),
    B(0.11, 0.045, 0.12, 0, 0, 0, STRIPE, { o: [0, 0.095, -0.04], r: [-0.14, 0, 0], par: 'head' }),
    B(0.12, 0.06, 0.13, 0, 0, 0, SAND, { o: [0, 0.025, 0.14], r: [0.28, 0, 0], par: 'head' }),
    B(0.12, 0.095, 0.11, 0, 0, 0, CREAM, { o: [0, -0.02, 0.17], par: 'head' }),
    B(0.056, 0.042, 0.036, 0, 0, 0, NOSE, { o: [0, -0.005, 0.228], par: 'head' }),
    B(0.085, 0.04, 0.09, 0, -0.05, 0.11, CREAM, { o: [0, -0.015, 0.05], a: 'jawB', k: 0.25, par: 'head' }),
    B(0.09, 0.04, 0.06, 0, 0, 0, TAWNY, { o: [0, 0.065, 0.11], r: [0.36, 0, 0], par: 'head' }),
    // Multi-tuft cotton puff tail
    B(0.11, 0.11, 0.11, 0, 0.24, -0.32, PUFF, { o: [0, 0.03, -0.05], r: [0.18, 0, 0], t: PAT.blotches, a: 'tail', n: 'tail' }),
    B(0.088, 0.088, 0.088, 0, 0, 0, CREAM, { o: [0, 0.068, -0.095], r: [0.42, 0.62, 0], t: PAT.blotches, par: 'tail' }),
    B(0.072, 0.072, 0.072, 0, 0, 0, PUFF, { o: [0, 0.01, -0.105], r: [0.22, 0.78, 0.32], t: PAT.blotches, par: 'tail' }),
    B(0.062, 0.065, 0.062, 0, 0, 0, PUFF, { o: [-0.045, 0.04, -0.075], r: [0.3, 0.4, 0.5], par: 'tail' }),
    B(0.062, 0.065, 0.062, 0, 0, 0, PUFF, { o: [0.045, 0.04, -0.075], r: [0.3, -0.4, -0.5], par: 'tail' }),
    B(0.055, 0.055, 0.055, 0, 0, 0, CREAM, { o: [0, 0.09, -0.06], r: [-0.28, 0.5, 0], par: 'tail' }),
    ...sym([
      // Sculpted rib flank, shoulder & muscular coiled haunch contours
      B(0.07, 0.14, 0.30, -0.145, 0.23, -0.01, TAWNY, { r: [-0.14, 0, 0.18], t: PAT.streaks, a: 'breath' }),
      B(0.065, 0.11, 0.18, -0.13, 0.26, 0.12, SAND, { r: [0.16, -0.22, 0.16], t: PAT.streaks, a: 'breath' }),
      B(0.085, 0.16, 0.22, -0.16, 0.23, -0.20, TAWNY, { r: [-0.12, 0.16, 0.20], t: PAT.streaks, a: 'breath' }),
      B(0.06, 0.10, 0.20, -0.135, 0.16, -0.08, CREAM, { r: [-0.08, 0, -0.24], t: PAT.streaks, a: 'breath' }),
      B(0.06, 0.10, 0.14, -0.14, 0.29, -0.22, STRIPE, { r: [-0.22, 0.18, 0.32], t: PAT.streaks, a: 'breath' }),
      // Glossy dark non-glowing eyes, pale eye-ring, brow, cheek puff & 3-strand whiskers
      B(0.038, 0.065, 0.065, 0, 0, 0, CREAM, { o: [-0.098, 0.04, 0.07], par: 'head' }),
      B(0.035, 0.054, 0.054, 0, 0, 0, 0x121018, { o: [-0.102, 0.04, 0.072], par: 'head' }),
      B(0.024, 0.024, 0.024, 0, 0, 0, 0xfaf8f2, { o: [-0.105, 0.054, 0.084], par: 'head' }),
      B(0.035, 0.022, 0.065, 0, 0, 0, TAWNY, { o: [-0.096, 0.076, 0.072], r: [0.10, 0, -0.18], par: 'head' }),
      B(0.055, 0.075, 0.11, 0, 0, 0, CREAM, { o: [-0.095, -0.032, 0.07], r: [0, -0.18, 0.22], par: 'head' }),
      B(0.095, 0.015, 0.016, 0, 0, 0, PUFF, { o: [-0.095, -0.012, 0.19], r: [0, 0.34, 0.12], par: 'head' }),
      B(0.10, 0.015, 0.016, 0, 0, 0, CREAM, { o: [-0.098, -0.028, 0.192], r: [0, 0.40, -0.04], par: 'head' }),
      B(0.088, 0.015, 0.016, 0, 0, 0, PUFF, { o: [-0.092, -0.044, 0.188], r: [0, 0.32, -0.22], par: 'head' }),
      // Tall 5-layer swept desert jackrabbit ears (earA) with inner groove & dark tips
      B(0.066, 0.14, 0.05, -0.06, 0.10, -0.02, SAND, { o: [-0.02, 0.065, -0.025], r: [-0.40, 0.12, 0.22], t: PAT.streaks, a: 'earA', par: 'head', n: 'ear' }),
      B(0.062, 0.14, 0.042, 0, 0, 0, TAWNY, { o: [-0.045, 0.175, -0.072], r: [-0.46, 0.14, 0.25], t: PAT.streaks, par: 'ear' }),
      B(0.04, 0.19, 0.022, 0, 0, 0, PINK, { o: [-0.032, 0.125, -0.032], r: [-0.44, 0.12, 0.24], par: 'ear' }),
      B(0.054, 0.095, 0.038, 0, 0, 0, EAR_TIP, { o: [-0.07, 0.268, -0.115], r: [-0.50, 0.14, 0.28], par: 'ear' }),
      B(0.034, 0.055, 0.03, 0, 0, 0, CREAM, { o: [-0.02, 0.04, 0.005], r: [-0.24, 0.16, 0.32], par: 'ear' }),
      // Articulated 3-joint forelegs (legA -> shinA -> footA) grounded at y = 0
      B(0.065, 0.10, 0.07, -0.10, 0.17, 0.16, TAWNY, { o: [0, -0.045, 0], r: [0.12, 0, 0], t: PAT.streaks, a: 'legA', n: 'fl' }),
      B(0.055, 0.05, 0.06, 0, 0, 0, SAND, { o: [-0.015, -0.07, -0.015], r: [-0.20, 0, 0.14], par: 'fl' }),
      B(0.054, 0.085, 0.058, 0, -0.08, 0.01, SAND, { o: [0, -0.035, 0], r: [-0.10, 0, 0], a: 'shinA', par: 'fl', n: 'flk' }),
      B(0.06, 0.038, 0.085, 0, -0.07, 0.01, CREAM, { o: [0, -0.001, 0.022], a: 'footA', par: 'flk', n: 'flf' }),
      B(0.022, 0.03, 0.045, 0, 0, 0, PUFF, { o: [-0.022, -0.004, 0.065], r: [0, 0.16, 0], par: 'flf' }),
      B(0.022, 0.03, 0.045, 0, 0, 0, PUFF, { o: [0.022, -0.004, 0.065], r: [0, -0.16, 0], par: 'flf' }),
      // Coiled 3-joint spring hind legs (legB -> shinB -> footB) & long desert paws grounded at y = 0
      B(0.105, 0.18, 0.14, -0.14, 0.21, -0.18, TAWNY, { o: [0, -0.05, 0.04], r: [-0.56, 0, 0.08], t: PAT.streaks, a: 'legB', n: 'hl' }),
      B(0.075, 0.13, 0.10, 0, 0, 0, SAND, { o: [-0.03, -0.02, 0.03], r: [-0.46, 0.12, 0.22], t: PAT.streaks, par: 'hl' }),
      B(0.068, 0.12, 0.072, 0, -0.13, -0.05, SAND, { o: [0, -0.02, 0.05], r: [0.76, 0, 0], a: 'shinB', par: 'hl', n: 'hlk' }),
      B(0.058, 0.06, 0.065, 0, 0, 0, TAWNY, { o: [0, -0.01, -0.015], r: [-0.28, 0, 0], par: 'hlk' }),
      B(0.076, 0.042, 0.18, 0, -0.06, 0.04, CREAM, { o: [0, 0.001, 0.08], a: 'footB', par: 'hlk', n: 'hlf' }),
      B(0.062, 0.026, 0.12, 0, 0, 0, SAND, { o: [0, 0.018, 0.06], r: [0.12, 0, 0], par: 'hlf' }),
      B(0.022, 0.032, 0.06, 0, 0, 0, PUFF, { o: [-0.028, -0.003, 0.185], r: [0, 0.18, 0], par: 'hlf' }),
      B(0.022, 0.032, 0.065, 0, 0, 0, PUFF, { o: [0, -0.003, 0.195], par: 'hlf' }),
      B(0.022, 0.032, 0.06, 0, 0, 0, PUFF, { o: [0.028, -0.003, 0.185], r: [0, -0.18, 0], par: 'hlf' }),
      B(0.018, 0.018, 0.028, 0, 0, 0, CLAW, { o: [0, -0.006, 0.23], r: [0.22, 0, 0], par: 'hlf' }),
    ]),
  ];
}

// ---- 5. Fish (glimmerfin, hw=0.2, h=0.3) ----
function glimmerfin(): Part[] {
  const BACK = 0x2e82aa, BACK_D = 0x1e5c7c, FLANK = 0x62bcdb, BELLY = 0xdcf0f6, FIN = 0x8ce8ee, FIN_D = 0x246284;
  const HEAD = 0x4ca6c8, IRIS = 0xf0cc52, GOLD = 0x9ef4f8;
  return [
    // Multi-beveled hydrodynamic iridescent scaled body
    B(0.14, 0.19, 0.32, 0, 0.16, 0.02, FLANK, { t: PAT.scales, a: 'breath' }),
    B(0.10, 0.07, 0.24, 0, 0.26, 0.04, BACK, { r: [0.10, 0, 0], t: PAT.scales, a: 'breath' }),
    B(0.085, 0.06, 0.18, 0, 0.24, -0.10, BACK_D, { r: [-0.16, 0, 0], t: PAT.scales, a: 'breath' }),
    B(0.065, 0.045, 0.22, 0, 0.278, 0.02, BACK_D, { r: [0.06, 0, 0], t: PAT.scales, a: 'breath' }),
    B(0.11, 0.07, 0.24, 0, 0.06, 0.05, BELLY, { r: [-0.08, 0, 0], t: PAT.scales, a: 'breath' }),
    B(0.085, 0.055, 0.16, 0, 0.08, -0.09, BELLY, { r: [0.18, 0, 0], t: PAT.scales, a: 'breath' }),
    B(0.065, 0.04, 0.20, 0, 0.042, 0.04, BELLY, { r: [-0.06, 0, 0], t: PAT.scales, a: 'breath' }),
    // Tapered sculpted head, forehead bevel, snout & articulated jaw
    B(0.12, 0.16, 0.14, 0, 0.16, 0.23, HEAD, { t: PAT.scales }),
    B(0.095, 0.06, 0.13, 0, 0.23, 0.22, BACK, { r: [0.24, 0, 0], t: PAT.scales }),
    B(0.068, 0.042, 0.10, 0, 0.242, 0.24, BACK_D, { r: [0.30, 0, 0], t: PAT.scales }),
    B(0.09, 0.055, 0.12, 0, 0.09, 0.22, BELLY, { r: [-0.20, 0, 0], t: PAT.scales }),
    B(0.09, 0.10, 0.08, 0, 0.16, 0.32, BACK, { r: [0.22, 0, 0], t: PAT.scales }),
    B(0.065, 0.05, 0.06, 0, 0.155, 0.365, BACK_D, { r: [0.34, 0, 0] }),
    B(0.075, 0.042, 0.075, 0, 0.105, 0.30, BELLY, { o: [0, 0, 0.035], r: [-0.16, 0, 0], a: 'jawB', k: 0.3 }),
    B(0.06, 0.025, 0.06, 0, 0.095, 0.345, FLANK, { r: [-0.28, 0, 0] }),
    // Multi-ray arched spiny dorsal fin & shimmering adipose fin
    B(0.022, 0.11, 0.036, 0, 0.31, 0.09, GOLD, { r: [-0.20, 0, 0], e: 0.34 }),
    B(0.022, 0.13, 0.038, 0, 0.325, 0.05, FIN, { r: [-0.28, 0, 0], t: PAT.plumes, e: 0.30 }),
    B(0.022, 0.125, 0.038, 0, 0.32, 0.005, FIN_D, { r: [-0.34, 0, 0], t: PAT.plumes, e: 0.22 }),
    B(0.022, 0.11, 0.036, 0, 0.305, -0.04, FIN, { r: [-0.40, 0, 0], t: PAT.plumes, e: 0.28 }),
    B(0.022, 0.095, 0.036, 0, 0.29, -0.08, FIN_D, { r: [-0.46, 0, 0], e: 0.20 }),
    B(0.016, 0.085, 0.16, 0, 0.30, 0.00, FIN, { r: [-0.14, 0, 0], t: PAT.plumes, e: 0.24 }),
    B(0.018, 0.065, 0.12, 0, 0.345, 0.02, GOLD, { r: [-0.24, 0, 0], e: 0.36 }),
    B(0.02, 0.065, 0.05, 0, 0.265, -0.145, GOLD, { r: [-0.42, 0, 0], e: 0.38 }),
    B(0.018, 0.05, 0.045, 0, 0.25, -0.175, FIN_D, { r: [-0.52, 0, 0], e: 0.22 }),
    // Multi-ray ventral anal fin
    B(0.02, 0.07, 0.035, 0, 0.05, -0.09, FIN, { r: [0.32, 0, 0], e: 0.26 }),
    B(0.02, 0.065, 0.035, 0, 0.055, -0.125, FIN_D, { r: [0.42, 0, 0], e: 0.18 }),
    B(0.018, 0.055, 0.035, 0, 0.06, -0.155, GOLD, { r: [0.50, 0, 0], e: 0.32 }),
    // 2-stage S-curve tail (tail -> tail2) with multi-ray crescent forked caudal fin
    B(0.085, 0.13, 0.18, 0, 0.16, -0.14, HEAD, { o: [0, 0, -0.09], t: PAT.scales, a: 'tail', n: 'tail' }),
    B(0.06, 0.045, 0.16, 0, 0, 0, BACK_D, { o: [0, 0.062, -0.09], r: [-0.14, 0, 0], t: PAT.scales, par: 'tail' }),
    B(0.06, 0.045, 0.15, 0, 0, 0, BELLY, { o: [0, -0.062, -0.09], r: [0.14, 0, 0], t: PAT.scales, par: 'tail' }),
    B(0.022, 0.048, 0.09, 0, 0, 0, FIN, { o: [0, 0.078, -0.11], r: [-0.36, 0, 0], e: 0.24, par: 'tail' }),
    B(0.02, 0.06, 0.05, 0, 0, 0, FIN_D, { o: [0, -0.08, -0.05], r: [0.38, 0, 0], e: 0.18, par: 'tail' }),
    B(0.026, 0.10, 0.09, 0, 0, -0.17, FIN, { o: [0, 0, -0.045], e: 0.28, a: 'tail2', par: 'tail', n: 'tail2' }),
    // Upper crescent caudal fin rays
    B(0.024, 0.048, 0.20, 0, 0, 0, FIN_D, { o: [0, 0.072, -0.095], r: [0.54, 0, 0], t: PAT.plumes, e: 0.22, par: 'tail2' }),
    B(0.022, 0.042, 0.18, 0, 0, 0, FIN, { o: [0, 0.045, -0.10], r: [0.36, 0, 0], t: PAT.plumes, e: 0.28, par: 'tail2' }),
    B(0.020, 0.036, 0.13, 0, 0, 0, FIN, { o: [0, 0.02, -0.085], r: [0.18, 0, 0], e: 0.24, par: 'tail2' }),
    B(0.022, 0.046, 0.10, 0, 0, 0, GOLD, { o: [0, 0.128, -0.185], r: [0.58, 0, 0], e: 0.38, par: 'tail2' }),
    B(0.018, 0.036, 0.09, 0, 0, 0, GOLD, { o: [0, 0.082, -0.165], r: [0.42, 0, 0], e: 0.34, par: 'tail2' }),
    // Lower crescent caudal fin rays
    B(0.024, 0.048, 0.20, 0, 0, 0, FIN_D, { o: [0, -0.072, -0.095], r: [-0.54, 0, 0], t: PAT.plumes, e: 0.22, par: 'tail2' }),
    B(0.022, 0.042, 0.18, 0, 0, 0, FIN, { o: [0, -0.045, -0.10], r: [-0.36, 0, 0], t: PAT.plumes, e: 0.28, par: 'tail2' }),
    B(0.020, 0.036, 0.13, 0, 0, 0, FIN, { o: [0, -0.02, -0.085], r: [-0.18, 0, 0], e: 0.24, par: 'tail2' }),
    B(0.022, 0.046, 0.10, 0, 0, 0, GOLD, { o: [0, -0.128, -0.185], r: [-0.58, 0, 0], e: 0.38, par: 'tail2' }),
    B(0.018, 0.036, 0.09, 0, 0, 0, GOLD, { o: [0, -0.082, -0.165], r: [-0.42, 0, 0], e: 0.34, par: 'tail2' }),
    ...sym([
      // Multi-beveled hydrodynamic flank scales & iridescent lateral line
      B(0.034, 0.08, 0.28, -0.065, 0.225, 0.02, BACK, { r: [0, 0, 0.45], t: PAT.scales, a: 'breath' }),
      B(0.034, 0.08, 0.26, -0.065, 0.095, 0.03, BELLY, { r: [0, 0, -0.45], t: PAT.scales, a: 'breath' }),
      B(0.032, 0.09, 0.16, -0.072, 0.16, 0.08, FLANK, { r: [0, -0.14, 0.12], t: PAT.scales, a: 'breath' }),
      B(0.03, 0.085, 0.15, -0.068, 0.16, -0.07, HEAD, { r: [0, 0.18, 0.10], t: PAT.scales, a: 'breath' }),
      B(0.028, 0.065, 0.18, -0.062, 0.235, -0.08, BACK_D, { r: [-0.14, 0.14, 0.52], t: PAT.scales, a: 'breath' }),
      B(0.028, 0.06, 0.16, -0.06, 0.095, -0.09, BELLY, { r: [0.16, 0.14, -0.50], t: PAT.scales, a: 'breath' }),
      B(0.022, 0.034, 0.27, -0.076, 0.172, 0.01, GOLD, { e: 0.32, t: PAT.scales, a: 'breath' }),
      B(0.026, 0.07, 0.14, 0, 0, 0, FLANK, { o: [-0.042, 0.015, -0.09], r: [0, 0.18, 0.22], t: PAT.scales, par: 'tail' }),
      B(0.024, 0.055, 0.13, 0, 0, 0, BELLY, { o: [-0.038, -0.025, -0.09], r: [0, 0.18, -0.26], t: PAT.scales, par: 'tail' }),
      // Gill operculum plates, cheek bevel, jaw barbel & golden-ringed non-glowing dark eyes
      B(0.034, 0.13, 0.075, -0.072, 0.155, 0.16, BACK, { r: [0, 0.24, 0], t: PAT.plate }),
      B(0.024, 0.11, 0.04, -0.078, 0.155, 0.125, GOLD, { r: [0, 0.32, 0], e: 0.24 }),
      B(0.028, 0.09, 0.06, -0.066, 0.135, 0.19, HEAD, { r: [0, 0.14, -0.22], t: PAT.scales }),
      B(0.03, 0.09, 0.08, -0.062, 0.145, 0.24, FLANK, { r: [0, -0.22, -0.18], t: PAT.scales }),
      B(0.024, 0.03, 0.06, -0.055, 0.215, 0.24, BACK_D, { r: [0.18, -0.18, 0.25] }),
      B(0.022, 0.032, 0.07, -0.046, 0.11, 0.28, BELLY, { r: [-0.18, -0.26, -0.24] }),
      B(0.018, 0.018, 0.065, -0.042, 0.105, 0.31, FIN, { r: [0.35, -0.45, 0], e: 0.20 }),
      B(0.032, 0.058, 0.058, -0.064, 0.19, 0.24, IRIS),
      B(0.036, 0.034, 0.034, -0.066, 0.19, 0.246, 0x10141c),
      B(0.022, 0.018, 0.018, -0.068, 0.20, 0.255, 0xfafcff),
      // Multi-ray pelvic fins
      B(0.022, 0.065, 0.085, -0.042, 0.045, 0.03, FIN, { r: [0.32, 0.12, 0.48], e: 0.22 }),
      B(0.02, 0.055, 0.07, -0.052, 0.035, -0.01, GOLD, { r: [0.46, 0.16, 0.56], e: 0.32 }),
      B(0.018, 0.045, 0.06, -0.036, 0.04, -0.03, FIN_D, { r: [0.56, 0.10, 0.42], e: 0.18 }),
      // Multi-ray swept pectoral fins (finA)
      B(0.026, 0.055, 0.08, -0.074, 0.12, 0.12, FIN_D, { o: [-0.03, 0, -0.02], r: [0.10, 0.52, 0.32], a: 'finA', n: 'fn' }),
      B(0.022, 0.03, 0.16, 0, 0, 0, GOLD, { o: [-0.062, 0.036, -0.05], r: [0.02, 0.66, 0.22], e: 0.36, par: 'fn' }),
      B(0.022, 0.042, 0.15, 0, 0, 0, FIN, { o: [-0.06, 0.02, -0.055], r: [0.06, 0.62, 0.28], t: PAT.plumes, e: 0.28, par: 'fn' }),
      B(0.022, 0.04, 0.14, 0, 0, 0, FIN, { o: [-0.058, -0.01, -0.06], r: [0.20, 0.56, 0.40], t: PAT.plumes, e: 0.24, par: 'fn' }),
      B(0.02, 0.034, 0.11, 0, 0, 0, FIN_D, { o: [-0.05, -0.032, -0.055], r: [0.34, 0.48, 0.48], e: 0.18, par: 'fn' }),
      B(0.02, 0.045, 0.065, 0, 0, 0, GOLD, { o: [-0.095, 0.015, -0.105], r: [0.12, 0.66, 0.34], e: 0.38, par: 'fn' }),
      // Caudal side fin-ray stabilizers
      B(0.02, 0.03, 0.12, 0, 0, 0, FIN, { o: [-0.016, 0.05, -0.08], r: [0.42, 0.16, 0.14], e: 0.24, par: 'tail2' }),
      B(0.02, 0.03, 0.12, 0, 0, 0, FIN, { o: [-0.016, -0.05, -0.08], r: [-0.42, 0.16, -0.14], e: 0.24, par: 'tail2' }),
    ]),
  ];
}

// ---- 6. Tama (gloomshade, hw=0.3, h=1.8, FACELESS: no par, no s[2]=0.04, no 0xc8a0ff) ----
function gloomshade(): Part[] {
  const CLOAK = 0x241e38, CORE = 0x151122, TATTER = 0x362d54, TRIM = 0x5c5084, BONE = 0x74689c;
  const HEAD = 0x2a2342, HOOD = 0x1e1832, HEM = 0x1a142c;
  return [
    // Hunched V-tapered shadow-cloak torso with layered mantle, belt & spine ridges
    B(0.38, 0.56, 0.26, 0, 1.04, 0, CORE, { t: PAT.streaks }),
    B(0.58, 0.24, 0.34, 0, 1.28, 0.02, CLOAK, { r: [0.14, 0, 0], t: PAT.streaks }),
    B(0.46, 0.36, 0.08, 0, 1.06, 0.15, CLOAK, { r: [0.06, 0, 0], t: PAT.streaks }),
    B(0.32, 0.22, 0.06, 0, 1.24, 0.17, TATTER, { r: [0.16, 0, 0], t: PAT.streaks }),
    B(0.42, 0.12, 0.30, 0, 0.76, 0, CORE, { t: PAT.bands }),
    B(0.48, 0.10, 0.34, 0, 0.80, 0.02, TATTER, { r: [0.08, 0, 0], t: PAT.plate }),
    B(0.14, 0.12, 0.06, 0, 0.80, 0.18, BONE, { r: [0.08, 0, 0.785], t: PAT.plate }),
    B(0.34, 0.14, 0.08, 0, 0.84, 0.16, TRIM, { r: [-0.14, 0, 0], t: PAT.streaks }),
    B(0.42, 0.24, 0.14, 0, 1.26, -0.15, HOOD, { r: [0.22, 0, 0], t: PAT.streaks }),
    // Jagged 6-ridge dorsal shadow spine
    B(0.07, 0.18, 0.08, 0, 1.40, -0.17, TRIM, { r: [-0.44, 0, 0], t: PAT.streaks }),
    B(0.07, 0.20, 0.09, 0, 1.30, -0.19, TATTER, { r: [-0.52, 0, 0], t: PAT.streaks }),
    B(0.065, 0.19, 0.085, 0, 1.18, -0.19, BONE, { r: [-0.58, 0, 0] }),
    B(0.06, 0.18, 0.08, 0, 1.07, -0.18, TRIM, { r: [-0.64, 0, 0] }),
    B(0.055, 0.15, 0.07, 0, 0.96, -0.17, TATTER, { r: [-0.70, 0, 0] }),
    B(0.05, 0.13, 0.065, 0, 0.85, -0.16, TRIM, { r: [-0.76, 0, 0] }),
    // Asymmetrical hunched ragged layered pauldrons
    B(0.26, 0.19, 0.32, -0.34, 1.33, 0.0, TATTER, { r: [0.12, 0, 0.32], t: PAT.streaks }),
    B(0.18, 0.14, 0.24, -0.44, 1.40, -0.04, TRIM, { r: [-0.15, 0, 0.55], t: PAT.streaks }),
    B(0.12, 0.18, 0.08, -0.48, 1.48, -0.06, BONE, { r: [-0.24, 0.15, 0.68] }),
    B(0.22, 0.10, 0.28, -0.30, 1.24, 0.04, CLOAK, { r: [0.18, -0.14, 0.22], t: PAT.streaks }),
    B(0.24, 0.15, 0.30, 0.33, 1.28, 0.02, CLOAK, { r: [0.12, 0, -0.24], t: PAT.streaks }),
    B(0.16, 0.12, 0.22, 0.42, 1.34, -0.02, TATTER, { r: [-0.12, 0, -0.46], t: PAT.streaks }),
    B(0.10, 0.14, 0.075, 0.46, 1.40, -0.04, TRIM, { r: [-0.20, -0.12, -0.58] }),
    B(0.20, 0.10, 0.26, 0.29, 1.20, 0.04, HEM, { r: [0.16, 0.12, -0.18], t: PAT.streaks }),
    // Smooth faceless head (no `o`) + multi-tier swept gothic hood & rear crescent wisps (o[2] <= -0.02 < 0.18)
    B(0.36, 0.38, 0.36, 0, 1.54, 0.04, HEAD, { t: PAT.streaks, a: 'head' }),
    B(0.44, 0.11, 0.42, 0, 1.54, 0.04, HOOD, { o: [0, 0.21, -0.03], r: [-0.06, 0, 0], t: PAT.streaks, a: 'head' }),
    B(0.32, 0.10, 0.30, 0, 1.54, 0.04, CLOAK, { o: [0, 0.285, -0.08], r: [-0.18, 0, 0], t: PAT.streaks, a: 'head' }),
    B(0.36, 0.34, 0.16, 0, 1.54, 0.04, HOOD, { o: [0, 0.10, -0.24], r: [-0.42, 0, 0], t: PAT.streaks, a: 'head' }),
    B(0.26, 0.28, 0.12, 0, 1.54, 0.04, TATTER, { o: [0, 0.24, -0.34], r: [-0.82, 0, 0], t: PAT.streaks, a: 'head' }),
    B(0.16, 0.22, 0.09, 0, 1.54, 0.04, TRIM, { o: [0, 0.32, -0.46], r: [-1.12, 0, 0], t: PAT.streaks, a: 'head' }),
    B(0.09, 0.16, 0.07, 0, 1.54, 0.04, BONE, { o: [0, 0.36, -0.56], r: [-1.28, 0, 0], a: 'head' }),
    B(0.46, 0.10, 0.36, 0, 1.54, 0.04, TATTER, { o: [0, -0.19, -0.04], t: PAT.streaks, a: 'head' }),
    B(0.34, 0.20, 0.12, 0, 1.54, 0.04, HEM, { o: [0, -0.06, -0.21], r: [0.16, 0, 0], t: PAT.streaks, a: 'head' }),
    B(0.06, 0.16, 0.07, 0, 1.54, 0.04, TRIM, { o: [0, 0.20, -0.28], r: [-0.62, 0, 0], a: 'head' }),
    // Flowing layered shredded cloak & hanging shadow tatters
    B(0.44, 0.96, 0.06, 0, 1.30, -0.16, CLOAK, { o: [0, -0.48, -0.02], t: PAT.streaks, a: 'cape' }),
    B(0.30, 0.72, 0.055, 0, 1.24, -0.20, TATTER, { o: [0, -0.36, -0.03], r: [0.06, 0, 0], t: PAT.streaks, a: 'cape' }),
    B(0.14, 0.58, 0.06, 0, 0.82, -0.19, TATTER, { o: [0, -0.29, -0.02], t: PAT.streaks, a: 'tendril' }),
    B(0.16, 0.42, 0.06, 0, 0.74, 0.14, TATTER, { o: [0, -0.21, 0], t: PAT.streaks, a: 'tendril', ap: 2.3 }),
    ...sym([
      // Swept ghostly rib inlays & chest flank shadow folds
      B(0.095, 0.048, 0.14, -0.20, 1.20, 0.09, BONE, { r: [0, -0.26, -0.20] }),
      B(0.092, 0.048, 0.14, -0.19, 1.10, 0.09, TRIM, { r: [0, -0.24, -0.16] }),
      B(0.088, 0.046, 0.135, -0.185, 1.00, 0.085, BONE, { r: [0, -0.20, -0.12] }),
      B(0.08, 0.046, 0.13, -0.175, 0.90, 0.08, TRIM, { r: [0, -0.16, -0.08] }),
      B(0.10, 0.34, 0.14, -0.23, 1.06, 0.04, CLOAK, { r: [0.08, -0.18, 0.14], t: PAT.streaks }),
      B(0.11, 0.14, 0.18, -0.22, 0.82, 0.04, CLOAK, { r: [0.08, -0.22, 0.24], t: PAT.streaks }),
      // Side hood cowl drapes, high collar wings & swept crescent hood-horns (all o[2] <= -0.03 < 0.18)
      B(0.075, 0.36, 0.34, 0, 1.54, 0.04, CLOAK, { o: [-0.21, 0.02, -0.03], r: [0, 0, 0.08], t: PAT.streaks, a: 'head' }),
      B(0.065, 0.26, 0.24, 0, 1.54, 0.04, TATTER, { o: [-0.25, 0.08, -0.08], r: [-0.14, 0.12, 0.18], t: PAT.streaks, a: 'head' }),
      B(0.06, 0.18, 0.14, 0, 1.54, 0.04, TRIM, { o: [-0.23, -0.14, -0.08], r: [0.16, 0.22, 0.32], t: PAT.streaks, a: 'head' }),
      B(0.065, 0.22, 0.07, 0, 1.54, 0.04, TRIM, { o: [-0.18, 0.25, -0.14], r: [-0.50, 0, 0.42], t: PAT.streaks, a: 'head' }),
      B(0.048, 0.16, 0.06, 0, 1.54, 0.04, BONE, { o: [-0.24, 0.36, -0.24], r: [-0.88, 0.12, 0.22], a: 'head' }),
      // Layered shredded cloak ribbons
      B(0.14, 0.78, 0.055, -0.18, 1.24, -0.16, HEM, { o: [0, -0.39, -0.02], r: [0, 0.10, 0.08], t: PAT.streaks, a: 'cape' }),
      B(0.12, 0.56, 0.06, -0.19, 0.88, -0.17, mixCol(CLOAK, TATTER, 0.6), { o: [0, -0.28, -0.02], t: PAT.streaks, a: 'tendril', ap: 1.4 }),
      B(0.09, 0.44, 0.055, -0.25, 0.80, -0.08, HEM, { o: [0, -0.22, 0], r: [0, 0, 0.12], t: PAT.streaks, a: 'tendril', ap: 2.8 }),
      B(0.075, 0.36, 0.055, -0.20, 0.76, 0.10, TRIM, { o: [0, -0.18, 0], r: [0.06, -0.18, 0.14], t: PAT.streaks, a: 'tendril', ap: 3.7 }),
      // Long clawed shadow arms with cuffs, elbow spurs & 4 scythe talons (shared pivot, no par)
      B(0.16, 0.44, 0.16, -0.36, 1.24, 0.02, CLOAK, { o: [0, -0.21, 0], t: PAT.streaks, a: 'armA' }),
      B(0.12, 0.42, 0.07, -0.36, 1.24, 0.02, TATTER, { o: [-0.035, -0.34, -0.08], r: [0.14, 0, 0.12], t: PAT.streaks, a: 'armA' }),
      B(0.06, 0.15, 0.08, -0.36, 1.24, 0.02, TRIM, { o: [-0.085, -0.40, -0.06], r: [-0.45, 0, 0.38], a: 'armA' }),
      B(0.048, 0.11, 0.06, -0.36, 1.24, 0.02, BONE, { o: [-0.095, -0.32, -0.05], r: [-0.32, 0, 0.56], a: 'armA' }),
      B(0.16, 0.08, 0.16, -0.36, 1.24, 0.02, TATTER, { o: [0, -0.44, 0.02], r: [-0.14, 0, 0.10], t: PAT.plate, a: 'armA' }),
      B(0.12, 0.36, 0.12, -0.36, 1.24, 0.02, CORE, { o: [0, -0.58, 0.04], r: [-0.16, 0, 0], a: 'armA' }),
      B(0.05, 0.24, 0.055, -0.36, 1.24, 0.02, TRIM, { o: [-0.065, -0.58, 0.02], r: [-0.16, 0, 0.12], a: 'armA' }),
      B(0.13, 0.075, 0.13, -0.36, 1.24, 0.02, TRIM, { o: [0, -0.73, 0.06], r: [-0.16, 0, 0], a: 'armA' }),
      B(0.038, 0.21, 0.052, -0.36, 1.24, 0.02, BONE, { o: [-0.052, -0.83, 0.085], r: [-0.18, 0, 0.18], a: 'armA' }),
      B(0.038, 0.24, 0.052, -0.36, 1.24, 0.02, BONE, { o: [0.0, -0.86, 0.115], r: [-0.24, 0, 0.0], a: 'armA' }),
      B(0.035, 0.19, 0.05, -0.36, 1.24, 0.02, TRIM, { o: [0.048, -0.82, 0.085], r: [-0.16, 0, -0.16], a: 'armA' }),
      B(0.032, 0.12, 0.048, -0.36, 1.24, 0.02, BONE, { o: [0.06, -0.76, 0.09], r: [-0.36, 0, -0.45], a: 'armA' }),
      // Tapered shadow legs with knee wraps, shin straps & pointed boots grounded at y = 0
      B(0.17, 0.40, 0.17, -0.13, 0.74, 0, CORE, { o: [0, -0.19, 0], t: PAT.streaks, a: 'legA' }),
      B(0.185, 0.08, 0.185, -0.13, 0.74, 0, CLOAK, { o: [0, -0.22, 0], r: [0.08, 0, 0.12], t: PAT.bands, a: 'legA' }),
      B(0.15, 0.12, 0.10, -0.13, 0.74, 0, TATTER, { o: [0, -0.37, 0.06], r: [-0.18, 0, 0], a: 'legA' }),
      B(0.11, 0.09, 0.07, -0.13, 0.74, 0, TRIM, { o: [0, -0.34, 0.09], r: [-0.26, 0, 0.785], a: 'legA' }),
      B(0.13, 0.30, 0.15, -0.13, 0.74, 0, dark(CORE, 0.8), { o: [0, -0.52, 0.02], a: 'legA' }),
      B(0.145, 0.07, 0.16, -0.13, 0.74, 0, TATTER, { o: [0, -0.56, 0.02], r: [0.10, 0, -0.10], a: 'legA' }),
      B(0.14, 0.14, 0.22, -0.13, 0.74, 0, HEM, { o: [0, -0.67, 0.05], a: 'legA' }),
      B(0.095, 0.09, 0.11, -0.13, 0.74, 0, TRIM, { o: [0, -0.68, 0.16], r: [-0.24, 0, 0], a: 'legA' }),
    ]),
  ];
}

// ---- 7. Kantak (thornling, hw=0.3, h=1.0, FACELESS: no par, no s[2]=0.04, no 0xffe06a) ----
function thornling(): Part[] {
  const MOSS = 0x528234, LEAF = 0x6ca442, SEPAL = 0x3c6b26, BARK = 0x583c22, BARK_HI = 0x6e4c2c;
  const ROOT = 0x3e2816, THORN = 0x361c14, PETAL = 0xe2452f, PETAL_D = 0xb42a20, PETAL_HI = 0xf06248;
  return [
    // Twisted bark torso with angled mossy chest ribs, layered sepal skirt & serrated spine thorns
    B(0.38, 0.34, 0.26, 0, 0.57, 0, BARK, { t: PAT.streaks }),
    B(0.44, 0.22, 0.30, 0, 0.63, 0.01, MOSS, { r: [0.06, 0, 0], t: PAT.blotches }),
    B(0.22, 0.18, 0.08, 0, 0.60, 0.14, BARK_HI, { r: [0.10, 0, 0.12], t: PAT.streaks }),
    B(0.34, 0.10, 0.26, 0, 0.42, 0, ROOT, { t: PAT.streaks }),
    B(0.28, 0.14, 0.06, 0, 0.40, 0.14, SEPAL, { r: [-0.22, 0, 0], t: PAT.blotches }),
    B(0.18, 0.13, 0.055, 0, 0.37, 0.16, LEAF, { r: [-0.34, 0, 0], t: PAT.blotches }),
    B(0.26, 0.14, 0.06, 0, 0.40, -0.14, SEPAL, { r: [0.22, 0, 0], t: PAT.blotches }),
    B(0.18, 0.12, 0.055, 0, 0.36, -0.16, MOSS, { r: [0.34, 0, 0], t: PAT.blotches }),
    // 6 serrated dorsal bramble thorns & central hanging vine
    B(0.055, 0.14, 0.055, 0, 0.78, -0.14, THORN, { r: [-0.54, 0, 0] }),
    B(0.06, 0.16, 0.06, 0, 0.70, -0.16, THORN, { r: [-0.66, 0, 0] }),
    B(0.06, 0.16, 0.06, 0, 0.61, -0.17, THORN, { r: [-0.76, 0, 0] }),
    B(0.055, 0.15, 0.055, 0, 0.52, -0.17, THORN, { r: [-0.82, 0, 0] }),
    B(0.052, 0.13, 0.052, 0, 0.43, -0.15, THORN, { r: [-0.88, 0, 0] }),
    B(0.048, 0.11, 0.048, 0, 0.35, -0.14, THORN, { r: [-0.94, 0, 0] }),
    B(0.055, 0.36, 0.055, 0, 0.58, -0.17, SEPAL, { o: [0, -0.18, 0], t: PAT.streaks, a: 'tendril', ap: 0.4 }),
    // Smooth mossy faceless head at y = 0.875 (matches elder_thorn buds) + lush multi-petal crimson flower crown
    B(0.28, 0.25, 0.28, 0, 0.875, 0, 0x649440, { t: PAT.blotches, a: 'head' }),
    B(0.34, 0.065, 0.32, 0, 0.875, 0, SEPAL, { o: [0, 0.128, -0.02], t: PAT.blotches, a: 'head' }),
    B(0.24, 0.06, 0.24, 0, 0.875, 0, MOSS, { o: [0, 0.165, -0.02], r: [0, 0.785, 0], t: PAT.blotches, a: 'head' }),
    B(0.14, 0.08, 0.14, 0, 0.875, 0, SEPAL, { o: [0, 0.195, -0.02], r: [0, 0.78, 0], a: 'head' }),
    B(0.11, 0.18, 0.11, 0, 0.875, 0, PETAL_HI, { o: [0, 0.28, -0.02], r: [0, 0.78, 0], t: PAT.plumes, a: 'head' }),
    B(0.13, 0.15, 0.06, 0, 0.875, 0, PETAL_D, { o: [0, 0.255, -0.095], r: [-0.46, 0, 0], t: PAT.plumes, a: 'head' }),
    B(0.14, 0.12, 0.055, 0, 0.875, 0, PETAL, { o: [0, 0.215, -0.135], r: [-0.82, 0, 0], t: PAT.plumes, a: 'head' }),
    B(0.13, 0.14, 0.06, 0, 0.875, 0, PETAL, { o: [0, 0.245, 0.055], r: [0.42, 0, 0], t: PAT.plumes, a: 'head' }),
    B(0.12, 0.11, 0.055, 0, 0.875, 0, PETAL_D, { o: [0, 0.20, 0.088], r: [0.76, 0, 0], t: PAT.plumes, a: 'head' }),
    B(0.20, 0.10, 0.06, 0, 0.875, 0, LEAF, { o: [0, 0.14, -0.155], r: [-0.62, 0, 0], t: PAT.blotches, a: 'head' }),
    B(0.18, 0.12, 0.08, 0, 0.875, 0, BARK, { o: [0, -0.04, -0.15], r: [0.16, 0, 0], t: PAT.streaks, a: 'head' }),
    B(0.05, 0.14, 0.05, 0, 0.875, 0, THORN, { o: [0, 0.16, -0.18], r: [-0.72, 0, 0], a: 'head' }),
    ...sym([
      // Multi-petal crimson crown side petals, outer petals, curled sepals & rear thorns (all o[2] <= 0.04 < 0.14)
      B(0.06, 0.15, 0.12, 0, 0.875, 0, PETAL, { o: [-0.082, 0.26, -0.02], r: [0, 0, 0.48], t: PAT.plumes, a: 'head' }),
      B(0.055, 0.12, 0.11, 0, 0.875, 0, PETAL_HI, { o: [-0.125, 0.225, -0.02], r: [0, 0, 0.84], t: PAT.plumes, a: 'head' }),
      B(0.055, 0.12, 0.09, 0, 0.875, 0, PETAL_D, { o: [-0.095, 0.23, 0.04], r: [0.32, -0.45, 0.60], t: PAT.plumes, a: 'head' }),
      B(0.055, 0.12, 0.09, 0, 0.875, 0, PETAL_D, { o: [-0.11, 0.22, -0.075], r: [-0.32, 0.45, 0.65], t: PAT.plumes, a: 'head' }),
      B(0.17, 0.052, 0.11, 0, 0.875, 0, LEAF, { o: [-0.155, 0.16, -0.03], r: [0, 0, 0.56], t: PAT.blotches, a: 'head' }),
      B(0.13, 0.048, 0.09, 0, 0.875, 0, SEPAL, { o: [-0.18, 0.115, -0.06], r: [-0.18, 0.25, 0.78], t: PAT.blotches, a: 'head' }),
      B(0.12, 0.055, 0.085, 0, 0.875, 0, MOSS, { o: [-0.15, -0.10, -0.04], r: [0.16, 0.22, 0.42], t: PAT.blotches, a: 'head' }),
      B(0.048, 0.14, 0.05, 0, 0.875, 0, THORN, { o: [-0.13, 0.16, -0.115], r: [-0.42, 0, 0.52], a: 'head' }),
      // Angled chest bark-rib flanges & hip sepal leaves
      B(0.10, 0.19, 0.08, -0.17, 0.62, 0.13, BARK_HI, { r: [0.08, -0.26, 0.18], t: PAT.streaks }),
      B(0.09, 0.15, 0.075, -0.16, 0.50, 0.12, BARK, { r: [-0.08, -0.22, -0.16], t: PAT.streaks }),
      B(0.10, 0.24, 0.20, -0.20, 0.56, 0.0, MOSS, { r: [0, 0, 0.16], t: PAT.blotches }),
      B(0.14, 0.13, 0.14, -0.17, 0.41, 0.04, LEAF, { r: [-0.16, -0.22, 0.34], t: PAT.blotches }),
      // Layered mossy shoulder fronds & protruding bramble thorns
      B(0.24, 0.07, 0.25, -0.25, 0.72, 0, LEAF, { r: [0, 0, 0.36], t: PAT.blotches }),
      B(0.19, 0.06, 0.20, -0.21, 0.77, -0.02, SEPAL, { r: [-0.20, 0, 0.56], t: PAT.blotches }),
      B(0.14, 0.052, 0.14, -0.34, 0.67, 0.02, MOSS, { r: [0.12, -0.18, 0.58], t: PAT.blotches }),
      B(0.048, 0.13, 0.05, -0.32, 0.78, -0.04, THORN, { r: [-0.25, 0, 0.68] }),
      B(0.045, 0.11, 0.05, -0.28, 0.81, 0.06, THORN, { r: [0.22, 0, 0.52] }),
      // Hanging thorny back vines
      B(0.05, 0.34, 0.05, -0.14, 0.60, -0.16, SEPAL, { o: [0, -0.17, 0], t: PAT.streaks, a: 'tendril', ap: 1.2 }),
      B(0.045, 0.28, 0.05, -0.20, 0.58, -0.12, LEAF, { o: [0, -0.14, 0], r: [0, 0, 0.16], t: PAT.blotches, a: 'tendril', ap: 2.5 }),
      // Prickly bramble arms with mossy cuffs, thorns & briar claws (shared pivot, no par)
      B(0.12, 0.32, 0.12, -0.26, 0.70, 0, BARK, { o: [0, -0.15, 0], t: PAT.streaks, a: 'armA' }),
      B(0.16, 0.09, 0.16, -0.26, 0.70, 0, MOSS, { o: [0, -0.075, 0], r: [0, 0, 0.16], t: PAT.blotches, a: 'armA' }),
      B(0.11, 0.20, 0.11, -0.26, 0.70, 0, BARK_HI, { o: [-0.01, -0.27, 0.02], r: [-0.16, 0, 0.06], t: PAT.streaks, a: 'armA' }),
      B(0.14, 0.075, 0.14, -0.26, 0.70, 0, LEAF, { o: [-0.01, -0.22, 0.01], r: [-0.14, 0, 0.20], t: PAT.blotches, a: 'armA' }),
      B(0.05, 0.11, 0.05, -0.26, 0.70, 0, THORN, { o: [-0.08, -0.13, -0.02], r: [-0.18, 0, 0.76], a: 'armA' }),
      B(0.05, 0.11, 0.05, -0.26, 0.70, 0, THORN, { o: [-0.085, -0.22, 0.01], r: [0.12, 0, 0.82], a: 'armA' }),
      B(0.048, 0.10, 0.05, -0.26, 0.70, 0, THORN, { o: [-0.078, -0.30, 0.03], r: [0.24, 0, 0.88], a: 'armA' }),
      B(0.045, 0.095, 0.05, -0.26, 0.70, 0, THORN, { o: [-0.02, -0.25, -0.065], r: [-0.62, 0, 0.18], a: 'armA' }),
      B(0.13, 0.06, 0.12, -0.26, 0.70, 0, SEPAL, { o: [-0.01, -0.34, 0.03], r: [-0.22, 0, 0.15], t: PAT.blotches, a: 'armA' }),
      B(0.042, 0.12, 0.048, -0.26, 0.70, 0, BARK_HI, { o: [-0.035, -0.40, 0.045], r: [-0.28, 0, 0.22], a: 'armA' }),
      B(0.042, 0.13, 0.048, -0.26, 0.70, 0, THORN, { o: [0.005, -0.41, 0.06], r: [-0.32, 0, 0.0], a: 'armA' }),
      B(0.04, 0.11, 0.048, -0.26, 0.70, 0, BARK_HI, { o: [0.04, -0.39, 0.045], r: [-0.24, 0, -0.20], a: 'armA' }),
      // Woody root-legs with bark knee knots & splayed root-toes grounded at y = 0 (no par)
      B(0.14, 0.24, 0.14, -0.11, 0.40, 0, BARK, { o: [0, -0.12, 0], t: PAT.streaks, a: 'legA' }),
      B(0.16, 0.07, 0.16, -0.11, 0.40, 0, MOSS, { o: [-0.01, -0.08, 0], r: [0.08, 0, 0.14], t: PAT.blotches, a: 'legA' }),
      B(0.12, 0.085, 0.085, -0.11, 0.40, 0, BARK_HI, { o: [0, -0.19, 0.06], r: [0.20, 0, 0], a: 'legA' }),
      B(0.045, 0.085, 0.048, -0.11, 0.40, 0, THORN, { o: [-0.065, -0.20, 0.03], r: [0.18, 0, 0.68], a: 'legA' }),
      B(0.12, 0.20, 0.12, -0.11, 0.40, 0, ROOT, { o: [0, -0.28, 0], t: PAT.streaks, a: 'legA' }),
      B(0.16, 0.06, 0.18, -0.11, 0.40, 0, ROOT, { o: [-0.02, -0.37, 0.05], a: 'legA' }),
      B(0.055, 0.052, 0.12, -0.11, 0.40, 0, BARK, { o: [-0.07, -0.374, 0.11], r: [0, 0.36, 0], a: 'legA' }),
      B(0.055, 0.052, 0.12, -0.11, 0.40, 0, BARK_HI, { o: [0.03, -0.374, 0.11], r: [0, -0.26, 0], a: 'legA' }),
      B(0.05, 0.05, 0.10, -0.11, 0.40, 0, ROOT, { o: [-0.02, -0.375, -0.06], r: [0, 0.12, 0], a: 'legA' }),
    ]),
  ];
}

// ---- 8. Kinva (gelcap, hw=0.4, h=0.7) ----
function gelcap(): Part[] {
  const JELLY = 0x6cd298, JELLY_D = 0x4eb47c, JELLY_HI = 0x8ae6b0, CORE = 0x9cf8a8, BUB = 0xc8ffe0;
  const CAP = 0xd85848, CAP_D = 0xb03a2e, CAP_HI = 0xe8705e, SPOT = 0xf4ebd6, GILL = 0xe6d8be, GILL_D = 0xcbb896;
  return [
    // 16-faceted multi-tier translucent-feel jelly body grounded at y = 0 (squash)
    ...ring(4, (_c, _s, i) => B(0.62, 0.11, 0.62, 0, 0.055, 0, i % 2 ? JELLY_D : mixCol(JELLY, JELLY_D, 0.7), {
      r: [0, i * 0.3927, 0], t: PAT.blotches, a: 'squash',
    })),
    ...ring(4, (_c, _s, i) => B(0.55, 0.22, 0.55, 0, 0.21, 0, i % 2 ? mixCol(JELLY, JELLY_D, 0.35) : JELLY, {
      r: [0, i * 0.3927, 0], t: PAT.blotches, a: 'squash',
    })),
    ...ring(4, (_c, _s, i) => B(0.49, 0.18, 0.49, 0, 0.37, 0, i % 2 ? JELLY : JELLY_HI, {
      r: [0, i * 0.3927 + 0.196, 0], t: PAT.blotches, a: 'squash',
    })),
    B(0.44, 0.08, 0.44, 0, 0.46, 0, JELLY_D, { r: [0, 0.39, 0], t: PAT.blotches, a: 'squash' }),
    B(0.42, 0.08, 0.42, 0, 0.46, 0, JELLY_D, { r: [0, 1.18, 0], t: PAT.blotches, a: 'squash' }),
    // Suspended multi-faceted crystal nucleus (pulse, <= 0.88) & floating bubbles
    B(0.24, 0.20, 0.24, 0, 0.28, 0.02, CORE, { r: [0.35, 0.68, 0.22], t: PAT.crystal, e: 0.85, a: 'pulse' }),
    B(0.18, 0.24, 0.18, 0, 0.28, 0.02, BUB, { r: [-0.42, 0.22, 0.65], t: PAT.crystal, e: 0.80, a: 'pulse', ap: 1.4 }),
    B(0.21, 0.14, 0.21, 0, 0.28, 0.02, CORE, { r: [0.78, -0.35, 0.40], t: PAT.crystal, e: 0.72, a: 'pulse', ap: 2.8 }),
    B(0.085, 0.085, 0.085, -0.17, 0.18, 0.14, BUB, { r: [0.4, 0.4, 0.2], e: 0.52, a: 'squash' }),
    B(0.075, 0.075, 0.075, 0.18, 0.36, 0.08, BUB, { r: [0.4, 0.6, 0], e: 0.52, a: 'squash' }),
    B(0.07, 0.07, 0.07, -0.12, 0.38, -0.14, BUB, { r: [0.3, 0.5, 0.4], e: 0.48, a: 'squash' }),
    B(0.062, 0.062, 0.062, 0.15, 0.16, -0.15, CORE, { r: [0.5, 0.2, 0.3], e: 0.55, a: 'squash' }),
    B(0.055, 0.055, 0.055, 0.04, 0.14, 0.18, BUB, { r: [0.6, 0.4, 0.2], e: 0.48, a: 'squash' }),
    B(0.05, 0.05, 0.05, -0.19, 0.29, -0.06, CORE, { r: [0.2, 0.7, 0.4], e: 0.50, a: 'squash' }),
    B(0.048, 0.048, 0.048, 0.16, 0.27, 0.16, BUB, { r: [0.3, 0.3, 0.6], e: 0.46, a: 'squash' }),
    B(0.052, 0.052, 0.052, -0.05, 0.40, 0.14, CORE, { r: [0.5, 0.5, 0.2], e: 0.50, a: 'squash' }),
    B(0.045, 0.045, 0.045, 0.06, 0.39, -0.17, BUB, { r: [0.4, 0.2, 0.5], e: 0.44, a: 'squash' }),
    B(0.042, 0.042, 0.042, -0.14, 0.23, 0.05, BUB, { r: [0.3, 0.6, 0.3], e: 0.48, a: 'squash' }),
    B(0.04, 0.04, 0.04, 0.14, 0.21, -0.04, CORE, { r: [0.6, 0.3, 0.4], e: 0.52, a: 'squash' }),
    // Cute mouth dimple
    B(0.095, 0.04, 0.04, 0, 0.21, 0.275, 0x2e744a, { a: 'squash' }),
    B(0.055, 0.025, 0.03, 0, 0.195, 0.28, 0x1e5234, { a: 'squash' }),
    // Fluted radial underside mushroom gills (8 radial blades)
    B(0.68, 0.07, 0.68, 0, 0.51, 0, GILL, { t: PAT.streaks, a: 'squash' }),
    B(0.62, 0.06, 0.62, 0, 0.505, 0, GILL, { r: [0, 0.785, 0], t: PAT.streaks, a: 'squash' }),
    ...ring(8, (_c, _s, i) => B(0.78, 0.038, 0.06, 0, 0.50, 0, i % 2 ? GILL_D : GILL, {
      r: [0, i * 0.3927, 0], a: 'squash',
    })),
    // Domed 5-tier coral-scarlet toadstool cap with 16-faceted beveled rim
    ...ring(4, (_c, _s, i) => B(0.84, 0.095, 0.84, 0, 0.57, 0, i % 2 ? CAP_D : mixCol(CAP_D, CAP, 0.4), {
      r: [0, i * 0.3927, 0], t: PAT.blotches, a: 'squash',
    })),
    B(0.76, 0.12, 0.76, 0, 0.65, 0, CAP, { t: PAT.blotches, a: 'squash' }),
    B(0.70, 0.115, 0.70, 0, 0.655, 0, CAP, { r: [0, 0.785, 0], t: PAT.blotches, a: 'squash' }),
    B(0.62, 0.10, 0.62, 0, 0.725, 0, CAP_HI, { r: [0, 0.39, 0], t: PAT.blotches, a: 'squash' }),
    B(0.56, 0.095, 0.56, 0, 0.73, 0, CAP, { r: [0, 1.18, 0], t: PAT.blotches, a: 'squash' }),
    B(0.44, 0.08, 0.44, 0, 0.79, 0, CAP_HI, { t: PAT.blotches, a: 'squash' }),
    B(0.38, 0.075, 0.38, 0, 0.795, 0, CAP_HI, { r: [0, 0.785, 0], t: PAT.blotches, a: 'squash' }),
    B(0.26, 0.055, 0.26, 0, 0.84, 0, CAP_HI, { r: [0, 0.39, 0], t: PAT.blotches, a: 'squash' }),
    // Raised cream cap warts along center axis
    B(0.14, 0.045, 0.14, 0, 0.87, 0.02, SPOT, { r: [0, 0.4, 0], a: 'squash' }),
    B(0.12, 0.05, 0.12, 0.04, 0.71, 0.34, SPOT, { r: [0.36, 0.2, 0], a: 'squash' }),
    B(0.11, 0.05, 0.11, -0.05, 0.71, -0.34, SPOT, { r: [-0.36, -0.2, 0], a: 'squash' }),
    B(0.09, 0.045, 0.09, -0.02, 0.60, 0.41, SPOT, { r: [0.58, 0, 0], a: 'squash' }),
    B(0.09, 0.045, 0.09, 0.03, 0.60, -0.41, SPOT, { r: [-0.58, 0, 0], a: 'squash' }),
    // Twin budding baby side-shrooms (right larger, left smaller)
    B(0.08, 0.13, 0.08, 0.32, 0.44, -0.06, GILL, { r: [0, 0, -0.56], a: 'squash' }),
    B(0.16, 0.035, 0.16, 0.36, 0.47, -0.06, GILL_D, { r: [0, 0.4, -0.56], a: 'squash' }),
    B(0.21, 0.07, 0.21, 0.38, 0.495, -0.06, CAP, { r: [0, 0.4, -0.56], t: PAT.blotches, a: 'squash' }),
    B(0.13, 0.045, 0.13, 0.41, 0.53, -0.06, CAP_HI, { r: [0, 0.8, -0.56], t: PAT.blotches, a: 'squash' }),
    B(0.06, 0.03, 0.06, 0.425, 0.555, -0.05, SPOT, { r: [0, 0.4, -0.56], a: 'squash' }),
    B(0.065, 0.11, 0.065, -0.31, 0.39, 0.08, GILL, { r: [0.16, 0, 0.62], a: 'squash' }),
    B(0.13, 0.03, 0.13, -0.35, 0.415, 0.09, GILL_D, { r: [0.16, 0.3, 0.62], a: 'squash' }),
    B(0.17, 0.06, 0.17, -0.37, 0.44, 0.095, CAP, { r: [0.16, 0.3, 0.62], t: PAT.blotches, a: 'squash' }),
    B(0.10, 0.038, 0.10, -0.39, 0.47, 0.10, CAP_HI, { r: [0.16, 0.7, 0.62], t: PAT.blotches, a: 'squash' }),
    B(0.052, 0.028, 0.052, -0.405, 0.49, 0.105, SPOT, { r: [0.16, 0.3, 0.62], a: 'squash' }),
    ...sym([
      // Recessed dark sockets + expressive non-glowing glossy eyes + double specular gleam + cheeks
      B(0.115, 0.125, 0.03, -0.13, 0.31, 0.265, JELLY_D, { a: 'squash' }),
      B(0.09, 0.11, 0.04, -0.13, 0.31, 0.275, 0x16141e, { a: 'squash' }),
      B(0.035, 0.035, 0.045, -0.11, 0.34, 0.28, 0xffffff, { a: 'squash' }),
      B(0.02, 0.02, 0.045, -0.15, 0.285, 0.28, 0xd8f8ff, { a: 'squash' }),
      B(0.065, 0.04, 0.03, -0.21, 0.25, 0.26, CORE, { e: 0.42, a: 'squash' }),
      B(0.085, 0.024, 0.04, -0.13, 0.38, 0.265, JELLY_HI, { r: [0.12, 0, -0.14], a: 'squash' }),
      // Beveled cap rim scallops & underside jelly droplets
      B(0.24, 0.065, 0.12, -0.34, 0.565, 0.26, CAP_D, { r: [0.24, 0.62, 0.28], t: PAT.blotches, a: 'squash' }),
      B(0.24, 0.065, 0.12, -0.34, 0.565, -0.26, CAP_D, { r: [-0.24, -0.62, 0.28], t: PAT.blotches, a: 'squash' }),
      B(0.16, 0.055, 0.16, -0.40, 0.57, 0.0, CAP_D, { r: [0, 0, 0.42], t: PAT.blotches, a: 'squash' }),
      B(0.055, 0.08, 0.055, -0.38, 0.495, 0.12, JELLY_HI, { r: [0.14, 0.4, 0.20], e: 0.32, a: 'squash' }),
      B(0.048, 0.07, 0.048, -0.37, 0.49, -0.15, BUB, { r: [-0.14, 0.4, 0.22], e: 0.38, a: 'squash' }),
      // Symmetrical beveled cream cap spots
      B(0.13, 0.05, 0.13, -0.29, 0.69, 0.16, SPOT, { r: [0.18, 0, 0.38], a: 'squash' }),
      B(0.11, 0.05, 0.11, -0.34, 0.60, -0.20, SPOT, { r: [-0.20, 0, 0.46], a: 'squash' }),
      B(0.095, 0.045, 0.095, -0.20, 0.78, -0.14, SPOT, { r: [-0.22, 0.3, 0.28], a: 'squash' }),
      B(0.08, 0.042, 0.08, -0.38, 0.59, 0.08, SPOT, { r: [0.08, 0, 0.58], a: 'squash' }),
      B(0.085, 0.042, 0.085, -0.19, 0.79, 0.14, SPOT, { r: [0.22, -0.3, 0.28], a: 'squash' }),
      // Ground jelly pseudopod ripples (bottom >= 0.00)
      B(0.14, 0.07, 0.16, -0.28, 0.035, 0.18, JELLY_D, { r: [0, 0.48, 0], t: PAT.blotches, a: 'squash' }),
      B(0.13, 0.065, 0.15, -0.27, 0.035, -0.19, JELLY_D, { r: [0, -0.52, 0], t: PAT.blotches, a: 'squash' }),
    ]),
  ];
}

// ---- 9. Kaddam (bog_lurker, hw=0.4, h=1.5, FACELESS: no par, no s[2]=0.04, no 0xb8ff6a) ----
function bogLurker(): Part[] {
  const MUD = 0x444c2e, MIRE = 0x2a301a, MOSS = 0x4e6e2e, LICHEN = 0x668e3a, ROOT = 0x5c462c;
  const ROOT_D = 0x42301e, WEED = 0x385222, LILY = 0x3c7834, REED = 0x527a30, CAT = 0x6a4424, SHROOM = 0xc8b48a;
  return [
    // Hulking V-tapered mud torso with moss/lichen hump, shelf mushrooms & gnarled root ribcage
    B(0.66, 0.50, 0.44, 0, 0.88, 0, MUD, { t: PAT.blotches }),
    B(0.76, 0.26, 0.50, 0, 1.13, -0.02, MOSS, { r: [0.08, 0, 0], t: PAT.blotches }),
    B(0.56, 0.18, 0.38, 0, 0.60, 0, MIRE, { t: PAT.blotches }),
    B(0.50, 0.14, 0.28, 0, 0.56, 0.12, MUD, { r: [-0.14, 0, 0], t: PAT.blotches }),
    B(0.56, 0.36, 0.24, 0, 1.00, -0.26, MOSS, { r: [0.18, 0, 0], t: PAT.blotches }),
    B(0.44, 0.24, 0.20, 0, 1.18, -0.32, LICHEN, { r: [0.24, 0, 0], t: PAT.blotches }),
    B(0.32, 0.16, 0.16, 0, 1.28, -0.26, MOSS, { r: [0.36, 0, 0], t: PAT.blotches }),
    B(0.20, 0.055, 0.16, 0.10, 1.16, -0.40, SHROOM, { r: [0.20, 0.3, -0.18] }),
    B(0.16, 0.05, 0.14, -0.12, 0.98, -0.38, SHROOM, { r: [0.16, -0.25, 0.20] }),
    // Exposed gnarled cypress-root ribcage bars
    B(0.60, 0.075, 0.09, 0, 1.04, 0.21, ROOT, { r: [0, 0, 0.06], t: PAT.streaks }),
    B(0.58, 0.075, 0.09, 0, 0.92, 0.22, ROOT, { r: [0, 0, -0.05], t: PAT.streaks }),
    B(0.54, 0.07, 0.085, 0, 0.80, 0.21, ROOT_D, { r: [0, 0, 0.04], t: PAT.streaks }),
    B(0.46, 0.065, 0.08, 0, 0.69, 0.19, ROOT_D, { r: [0, 0, -0.04], t: PAT.streaks }),
    B(0.12, 0.46, 0.095, 0, 0.90, 0.20, ROOT_D, { t: PAT.streaks }),
    B(0.52, 0.08, 0.40, 0, 0.64, 0.01, ROOT, { r: [0.06, 0, 0], t: PAT.streaks }),
    // Hanging swamp-kelp curtains down back & front loin-vines
    B(0.11, 0.60, 0.06, 0, 1.10, -0.38, WEED, { o: [0, -0.30, 0], t: PAT.streaks, a: 'tendril' }),
    B(0.08, 0.48, 0.055, 0.10, 1.02, -0.40, LICHEN, { o: [0, -0.24, 0], r: [0, 0, -0.08], t: PAT.streaks, a: 'tendril', ap: 0.8 }),
    B(0.08, 0.44, 0.055, -0.10, 1.00, -0.40, WEED, { o: [0, -0.22, 0], r: [0, 0, 0.08], t: PAT.streaks, a: 'tendril', ap: 1.7 }),
    B(0.20, 0.30, 0.06, 0, 0.58, 0.19, WEED, { o: [0, -0.15, 0], t: PAT.streaks, a: 'tendril', ap: 2.1 }),
    B(0.12, 0.24, 0.055, 0, 0.56, 0.21, LICHEN, { o: [0, -0.12, 0], r: [-0.08, 0, 0], t: PAT.streaks, a: 'tendril', ap: 3.0 }),
    // Smooth mossy faceless head + lily-pads, shelf-shrooms & cattail reeds (all o[2] <= 0.02 < 0.19)
    B(0.38, 0.34, 0.36, 0, 1.30, 0.08, 0x4e5c32, { t: PAT.blotches, a: 'head' }),
    B(0.46, 0.06, 0.42, 0, 1.30, 0.08, LILY, { o: [0, 0.18, -0.02], r: [-0.08, 0, 0.06], t: PAT.blotches, a: 'head' }),
    B(0.28, 0.055, 0.26, 0, 1.30, 0.08, LICHEN, { o: [0.10, 0.205, -0.08], r: [0, 0.40, -0.08], t: PAT.blotches, a: 'head' }),
    B(0.24, 0.052, 0.22, 0, 1.30, 0.08, LILY, { o: [-0.11, 0.21, -0.06], r: [-0.10, -0.35, 0.10], t: PAT.blotches, a: 'head' }),
    B(0.16, 0.05, 0.14, 0, 1.30, 0.08, SHROOM, { o: [-0.14, 0.14, -0.12], r: [-0.15, 0.3, 0.25], a: 'head' }),
    B(0.13, 0.048, 0.11, 0, 1.30, 0.08, SHROOM, { o: [0.14, 0.12, -0.13], r: [-0.12, -0.3, -0.22], a: 'head' }),
    B(0.05, 0.36, 0.05, 0, 1.30, 0.08, REED, { o: [-0.12, 0.31, -0.10], r: [-0.20, 0, 0.18], a: 'head' }),
    B(0.085, 0.15, 0.085, 0, 1.30, 0.08, CAT, { o: [-0.14, 0.39, -0.12], r: [-0.20, 0, 0.18], t: PAT.streaks, a: 'head' }),
    B(0.05, 0.32, 0.05, 0, 1.30, 0.08, REED, { o: [0.13, 0.29, -0.12], r: [-0.30, 0, -0.22], a: 'head' }),
    B(0.075, 0.12, 0.075, 0, 1.30, 0.08, CAT, { o: [0.16, 0.36, -0.15], r: [-0.30, 0, -0.22], t: PAT.streaks, a: 'head' }),
    B(0.045, 0.26, 0.05, 0, 1.30, 0.08, LICHEN, { o: [0.02, 0.28, -0.15], r: [-0.38, 0, 0.08], a: 'head' }),
    B(0.30, 0.18, 0.12, 0, 1.30, 0.08, ROOT_D, { o: [0, -0.02, -0.19], r: [0.16, 0, 0], t: PAT.streaks, a: 'head' }),
    ...sym([
      // Rear-head curved driftwood horns, temple shrooms & hanging moss braids (all o[2] <= -0.04 < 0.19)
      B(0.068, 0.17, 0.07, 0, 1.30, 0.08, ROOT, { o: [-0.18, 0.17, -0.08], r: [-0.34, 0, 0.48], t: PAT.streaks, a: 'head' }),
      B(0.052, 0.14, 0.055, 0, 1.30, 0.08, ROOT_D, { o: [-0.25, 0.27, -0.13], r: [-0.52, 0.16, 0.26], t: PAT.streaks, a: 'head' }),
      B(0.11, 0.048, 0.10, 0, 1.30, 0.08, SHROOM, { o: [-0.21, 0.04, -0.08], r: [0, 0.28, 0.22], a: 'head' }),
      B(0.06, 0.22, 0.055, 0, 1.30, 0.08, WEED, { o: [-0.20, -0.08, -0.05], r: [0.10, 0, 0.12], t: PAT.streaks, a: 'head' }),
      // Angled torso flank boulders, rib roots, broad moss shoulders, driftwood spikes & shrooms
      B(0.14, 0.40, 0.34, -0.36, 0.86, 0.0, MIRE, { r: [0, 0, 0.16], t: PAT.blotches }),
      B(0.09, 0.26, 0.16, -0.35, 0.94, 0.14, ROOT, { r: [0.12, -0.26, 0.24], t: PAT.streaks }),
      B(0.30, 0.25, 0.34, -0.45, 1.11, 0.02, MUD, { r: [0, 0, 0.14], t: PAT.blotches }),
      B(0.32, 0.095, 0.36, -0.45, 1.24, 0.02, LICHEN, { r: [0, 0, 0.16], t: PAT.blotches }),
      B(0.08, 0.24, 0.08, -0.52, 1.32, -0.06, ROOT, { r: [-0.24, 0, 0.48], t: PAT.streaks }),
      B(0.065, 0.18, 0.065, -0.44, 1.34, -0.14, ROOT_D, { r: [-0.42, 0.15, 0.32], t: PAT.streaks }),
      B(0.16, 0.05, 0.14, -0.56, 1.14, 0.06, SHROOM, { r: [0, 0.25, 0.20] }),
      B(0.12, 0.048, 0.11, -0.52, 1.06, -0.06, SHROOM, { r: [-0.12, -0.20, 0.28] }),
      // Hanging back & flank swamp-weed kelp curtains
      B(0.085, 0.50, 0.06, -0.23, 1.08, -0.35, WEED, { o: [0, -0.25, 0], t: PAT.streaks, a: 'tendril', ap: 1.3 }),
      B(0.07, 0.42, 0.055, -0.35, 0.98, -0.22, MOSS, { o: [0, -0.21, 0], r: [0, 0, 0.14], t: PAT.streaks, a: 'tendril', ap: 2.6 }),
      B(0.065, 0.34, 0.055, -0.26, 0.62, 0.14, WEED, { o: [0, -0.17, 0], r: [-0.10, 0, 0.16], t: PAT.streaks, a: 'tendril', ap: 3.4 }),
      // Massive gorilla-like mire arms with driftwood spurs, moss cuffs, kelp & root-knuckle fists (no par)
      B(0.22, 0.44, 0.22, -0.46, 1.04, 0.02, MUD, { o: [0, -0.21, 0], t: PAT.blotches, a: 'armA' }),
      B(0.10, 0.30, 0.10, -0.46, 1.04, 0.02, ROOT, { o: [-0.11, -0.18, 0.03], r: [0.10, -0.20, 0.16], t: PAT.streaks, a: 'armA' }),
      B(0.08, 0.17, 0.08, -0.46, 1.04, 0.02, ROOT, { o: [-0.13, -0.38, -0.06], r: [-0.36, 0, 0.46], t: PAT.streaks, a: 'armA' }),
      B(0.06, 0.13, 0.06, -0.46, 1.04, 0.02, ROOT_D, { o: [-0.12, -0.30, -0.09], r: [-0.52, 0, 0.58], t: PAT.streaks, a: 'armA' }),
      B(0.26, 0.11, 0.26, -0.46, 1.04, 0.02, MOSS, { o: [-0.02, -0.42, 0.02], r: [0, 0, 0.18], t: PAT.blotches, a: 'armA' }),
      B(0.22, 0.08, 0.22, -0.46, 1.04, 0.02, LICHEN, { o: [-0.03, -0.35, 0.02], r: [0, 0, 0.24], t: PAT.blotches, a: 'armA' }),
      B(0.25, 0.38, 0.25, -0.46, 1.04, 0.02, 0x363e24, { o: [0, -0.57, 0.04], r: [-0.14, 0, 0], t: PAT.streaks, a: 'armA' }),
      B(0.09, 0.28, 0.09, -0.46, 1.04, 0.02, ROOT_D, { o: [-0.12, -0.56, 0.02], r: [-0.14, 0, 0.14], t: PAT.streaks, a: 'armA' }),
      B(0.065, 0.38, 0.065, -0.46, 1.04, 0.02, WEED, { o: [-0.13, -0.45, -0.04], t: PAT.streaks, a: 'armA' }),
      B(0.055, 0.28, 0.055, -0.46, 1.04, 0.02, LICHEN, { o: [-0.11, -0.60, -0.07], r: [0.16, 0, 0.12], t: PAT.streaks, a: 'armA' }),
      B(0.22, 0.15, 0.22, -0.46, 1.04, 0.02, ROOT_D, { o: [0, -0.74, 0.07], t: PAT.streaks, a: 'armA' }),
      B(0.065, 0.12, 0.065, -0.46, 1.04, 0.02, ROOT, { o: [-0.075, -0.81, 0.12], r: [-0.28, 0, 0.16], a: 'armA' }),
      B(0.065, 0.13, 0.065, -0.46, 1.04, 0.02, ROOT, { o: [0.0, -0.82, 0.13], r: [-0.30, 0, 0], a: 'armA' }),
      B(0.06, 0.11, 0.06, -0.46, 1.04, 0.02, ROOT, { o: [0.07, -0.80, 0.12], r: [-0.26, 0, -0.16], a: 'armA' }),
      B(0.065, 0.10, 0.065, -0.46, 1.04, 0.02, ROOT_D, { o: [0.11, -0.74, 0.11], r: [-0.34, 0, -0.48], a: 'armA' }),
      // Thick pillar mire-legs with root knee guards & broad splayed mud-feet grounded at y = 0 (no par)
      B(0.24, 0.30, 0.24, -0.19, 0.56, 0, 0x384026, { o: [0, -0.15, 0], t: PAT.blotches, a: 'legA' }),
      B(0.12, 0.24, 0.18, -0.19, 0.56, 0, MOSS, { o: [-0.11, -0.14, 0.02], r: [0, 0, 0.14], t: PAT.blotches, a: 'legA' }),
      B(0.20, 0.12, 0.11, -0.19, 0.56, 0, ROOT, { o: [0, -0.25, 0.12], r: [0.16, 0, 0], t: PAT.streaks, a: 'legA' }),
      B(0.07, 0.11, 0.07, -0.19, 0.56, 0, ROOT_D, { o: [-0.10, -0.24, 0.08], r: [0.22, -0.24, 0.42], a: 'legA' }),
      B(0.22, 0.26, 0.22, -0.19, 0.56, 0, MUD, { o: [0, -0.39, 0], t: PAT.blotches, a: 'legA' }),
      B(0.24, 0.08, 0.24, -0.19, 0.56, 0, LICHEN, { o: [0, -0.44, 0.01], r: [0.08, 0, 0.12], t: PAT.blotches, a: 'legA' }),
      B(0.28, 0.12, 0.32, -0.19, 0.56, 0, MIRE, { o: [0, -0.50, 0.05], a: 'legA' }),
      B(0.085, 0.08, 0.16, -0.19, 0.56, 0, ROOT_D, { o: [-0.10, -0.52, 0.18], r: [0, 0.30, 0], a: 'legA' }),
      B(0.085, 0.08, 0.16, -0.19, 0.56, 0, ROOT, { o: [0.06, -0.52, 0.18], r: [0, -0.24, 0], a: 'legA' }),
    ]),
  ];
}

// ---- 10. Vaka (frost_stalker, hw=0.4, h=0.9) ----
function frostStalker(): Part[] {
  const SNOW = 0xc6d8ea, FROST = 0x90b2d2, RUFF = 0xdce8f4, SLATE = 0x5c7a9c, DARK = 0x364a62;
  const PAW = 0x3e5268, ICE = 0x4ca8e8, ICE_HI = 0x8ad6fa, EYE = 0x56e4ff, NOSE = 0x1a222e, TONGUE = 0xb4485a;
  return [
    // Deep athletic V-tapered wolf ribcage, lean waist & muscular haunches
    B(0.50, 0.42, 0.52, 0, 0.63, 0.22, SNOW, { r: [0.06, 0, 0], t: PAT.streaks, a: 'breath', n: 'body' }),
    B(0.42, 0.12, 0.36, 0, 0.84, 0.22, RUFF, { r: [-0.08, 0, 0], t: PAT.streaks, a: 'breath' }),
    B(0.39, 0.31, 0.42, 0, 0.60, -0.16, FROST, { r: [-0.04, 0, 0], t: PAT.streaks, a: 'breath' }),
    B(0.46, 0.38, 0.34, 0, 0.61, -0.42, FROST, { r: [-0.10, 0, 0], t: PAT.streaks, a: 'breath' }),
    B(0.36, 0.20, 0.18, 0, 0.68, -0.54, SLATE, { r: [-0.28, 0, 0], t: PAT.streaks, a: 'breath' }),
    B(0.36, 0.12, 0.46, 0, 0.42, 0.18, RUFF, { r: [0.12, 0, 0], t: PAT.streaks, a: 'breath' }),
    B(0.28, 0.10, 0.34, 0, 0.46, -0.18, SNOW, { r: [-0.12, 0, 0], t: PAT.streaks, a: 'breath' }),
    // Shaggy multi-layered frost-mane ruff & hackles
    B(0.60, 0.44, 0.28, 0, 0.69, 0.44, RUFF, { r: [0.18, 0, 0], t: PAT.streaks, a: 'breath' }),
    B(0.46, 0.26, 0.22, 0, 0.46, 0.48, mixCol(SNOW, FROST, 0.45), { r: [0.30, 0, 0], t: PAT.streaks }),
    B(0.36, 0.16, 0.24, 0, 0.88, 0.40, RUFF, { r: [-0.28, 0, 0], t: PAT.streaks }),
    B(0.26, 0.14, 0.18, 0, 0.38, 0.50, RUFF, { r: [0.46, 0, 0], t: PAT.streaks }),
    // 7-spike serrated crystalline alpine-ice dorsal spine ridge (crisp silhouette without daylight bloom wash)
    B(0.075, 0.16, 0.10, 0, 0.89, 0.48, ICE_HI, { r: [-0.36, 0.78, 0], t: PAT.crystal, e: 0.34 }),
    B(0.095, 0.23, 0.12, 0, 0.91, 0.32, ICE, { r: [-0.42, 0.78, 0], t: PAT.crystal, e: 0.38 }),
    B(0.105, 0.27, 0.13, 0, 0.92, 0.15, ICE_HI, { r: [-0.48, 0.78, 0], t: PAT.crystal, e: 0.42 }),
    B(0.10, 0.24, 0.125, 0, 0.89, -0.02, ICE, { r: [-0.52, 0.78, 0], t: PAT.crystal, e: 0.38 }),
    B(0.09, 0.20, 0.115, 0, 0.86, -0.18, ICE_HI, { r: [-0.56, 0.78, 0], t: PAT.crystal, e: 0.34 }),
    B(0.075, 0.16, 0.10, 0, 0.83, -0.34, ICE, { r: [-0.62, 0.78, 0], t: PAT.crystal, e: 0.30 }),
    B(0.06, 0.12, 0.08, 0, 0.79, -0.49, ICE_HI, { r: [-0.68, 0.78, 0], t: PAT.crystal, e: 0.28 }),
    // Sculpted wolf neck -> armored skull head -> hinged snarling jawB
    B(0.28, 0.26, 0.30, 0, 0.67, 0.48, SNOW, { o: [0, 0.05, 0.10], r: [0.55, 0, 0], t: PAT.streaks, a: 'neck', n: 'neck' }),
    B(0.32, 0.14, 0.20, 0, 0, 0, RUFF, { o: [0, 0.15, 0.04], r: [-0.28, 0, 0], t: PAT.streaks, par: 'neck' }),
    B(0.22, 0.14, 0.18, 0, 0, 0, FROST, { o: [0, -0.06, 0.12], r: [0.36, 0, 0], t: PAT.streaks, par: 'neck' }),
    B(0.35, 0.27, 0.34, 0, 0.12, 0.21, SNOW, { t: PAT.streaks, a: 'head', par: 'neck', n: 'head' }),
    B(0.24, 0.09, 0.28, 0, 0, 0, SLATE, { o: [0, 0.14, 0.04], r: [0.12, 0, 0], t: PAT.streaks, par: 'head' }),
    B(0.20, 0.13, 0.26, 0, 0, 0, FROST, { o: [0, 0.0, 0.27], par: 'head' }),
    B(0.12, 0.055, 0.23, 0, 0, 0, SLATE, { o: [0, 0.068, 0.26], r: [0.10, 0, 0], par: 'head' }),
    B(0.16, 0.045, 0.14, 0, 0, 0, DARK, { o: [0, -0.048, 0.31], r: [0.08, 0, 0], par: 'head' }),
    B(0.095, 0.06, 0.055, 0, 0, 0, NOSE, { o: [0, 0.03, 0.405], par: 'head' }),
    B(0.17, 0.075, 0.25, 0, -0.07, 0.12, SLATE, { o: [0, -0.02, 0.14], a: 'jawB', k: 0.65, par: 'head', n: 'jaw' }),
    B(0.11, 0.028, 0.18, 0, 0, 0, TONGUE, { o: [0, 0.015, 0.16], r: [0.08, 0, 0], par: 'jaw' }),
    B(0.12, 0.07, 0.12, 0, 0, 0, RUFF, { o: [0, -0.055, 0.12], r: [0.32, 0, 0], t: PAT.streaks, par: 'jaw' }),
    // Bushy 2-stage ice-tipped wolf tail (tail -> tail2)
    B(0.15, 0.15, 0.35, 0, 0.66, -0.56, FROST, { o: [0, -0.02, -0.17], r: [-0.18, 0, 0], t: PAT.streaks, a: 'tail', n: 'tail' }),
    B(0.06, 0.09, 0.16, 0, 0, 0, ICE, { o: [0, 0.08, -0.14], r: [-0.46, 0, 0], t: PAT.crystal, e: 0.32, par: 'tail' }),
    B(0.055, 0.08, 0.14, 0, 0, 0, ICE_HI, { o: [0, 0.06, -0.26], r: [-0.54, 0, 0], t: PAT.crystal, e: 0.36, par: 'tail' }),
    B(0.12, 0.09, 0.24, 0, 0, 0, RUFF, { o: [0, -0.075, -0.18], r: [-0.12, 0, 0], t: PAT.streaks, par: 'tail' }),
    B(0.17, 0.16, 0.32, 0, -0.04, -0.30, RUFF, { o: [0, -0.02, -0.16], r: [-0.10, 0, 0], t: PAT.streaks, a: 'tail2', par: 'tail', n: 't2' }),
    B(0.12, 0.11, 0.18, 0, 0, 0, SNOW, { o: [0, -0.02, -0.28], r: [-0.08, 0, 0.785], t: PAT.streaks, par: 't2' }),
    B(0.08, 0.08, 0.18, 0, 0, 0, ICE_HI, { o: [0, 0.01, -0.36], r: [0, 0, 0.78], t: PAT.crystal, e: 0.42, par: 't2' }),
    ...sym([
      // Athletic flank ribcage, haunch contours & frost-shard shoulder spurs
      B(0.10, 0.28, 0.42, -0.27, 0.63, 0.22, SNOW, { r: [0.06, -0.10, 0.16], t: PAT.streaks, a: 'breath' }),
      B(0.10, 0.22, 0.28, -0.28, 0.69, 0.42, RUFF, { r: [0.18, -0.24, 0.22], t: PAT.streaks, a: 'breath' }),
      B(0.09, 0.24, 0.28, -0.24, 0.60, -0.40, SLATE, { r: [-0.12, 0.18, 0.18], t: PAT.streaks, a: 'breath' }),
      B(0.075, 0.22, 0.09, -0.29, 0.74, 0.34, ICE, { r: [-0.38, 0, 0.58], t: PAT.crystal, e: 0.36 }),
      B(0.065, 0.18, 0.08, -0.27, 0.68, 0.14, ICE_HI, { r: [-0.44, 0, 0.72], t: PAT.crystal, e: 0.32 }),
      B(0.055, 0.15, 0.07, -0.25, 0.64, -0.34, ICE, { r: [-0.48, 0.18, 0.66], t: PAT.crystal, e: 0.30 }),
      B(0.052, 0.14, 0.065, -0.24, 0.52, 0.44, ICE_HI, { r: [0.24, -0.22, 0.54], t: PAT.crystal, e: 0.28 }),
      // Shaggy cheek ruffs, interlocking fangs, recessed glowing glacial eyes (<= 0.78), scowling brows & swept ears
      B(0.095, 0.15, 0.20, 0, 0, 0, RUFF, { o: [-0.20, -0.03, 0], r: [0, -0.28, 0.24], t: PAT.streaks, par: 'head' }),
      B(0.075, 0.11, 0.16, 0, 0, 0, FROST, { o: [-0.18, -0.08, 0.08], r: [0.14, -0.34, 0.34], t: PAT.streaks, par: 'head' }),
      B(0.026, 0.07, 0.026, 0, 0, 0, 0xf4faff, { o: [-0.068, -0.08, 0.35], r: [0.08, 0, 0], par: 'head' }),
      B(0.022, 0.048, 0.024, 0, 0, 0, 0xe8f6ff, { o: [-0.075, -0.065, 0.28], par: 'head' }),
      B(0.024, 0.058, 0.024, 0, 0, 0, 0xe8f6ff, { o: [-0.06, 0.036, 0.24], r: [-0.10, 0, 0], par: 'jaw' }),
      B(0.088, 0.065, 0.03, 0, 0, 0, DARK, { o: [-0.11, 0.06, 0.165], r: [0, 0, -0.18], par: 'head' }),
      B(0.078, 0.045, 0.04, 0, 0, 0, EYE, { o: [-0.11, 0.06, 0.176], r: [0, 0, -0.18], e: 0.76, par: 'head' }),
      B(0.105, 0.042, 0.09, 0, 0, 0, SLATE, { o: [-0.11, 0.105, 0.165], r: [0.14, 0, -0.24], par: 'head' }),
      B(0.085, 0.19, 0.075, -0.12, 0.14, -0.04, SLATE, { o: [-0.02, 0.095, -0.02], r: [-0.26, 0.16, 0.24], a: 'earA', par: 'head', n: 'ear' }),
      B(0.046, 0.13, 0.03, 0, 0, 0, RUFF, { o: [-0.02, 0.085, 0.01], r: [-0.26, 0.16, 0.24], par: 'ear' }),
      B(0.048, 0.075, 0.045, 0, 0, 0, DARK, { o: [-0.045, 0.19, -0.05], r: [-0.32, 0.18, 0.30], par: 'ear' }),
      B(0.035, 0.09, 0.035, 0, 0, 0, ICE, { o: [-0.06, 0.12, -0.04], r: [-0.42, 0.20, 0.56], t: PAT.crystal, e: 0.28, par: 'ear' }),
      // 3-joint agile loping forelegs (legA -> shinA -> footA) with frost spurs & 3-clawed paws (y = 0)
      B(0.135, 0.24, 0.165, -0.19, 0.48, 0.34, FROST, { o: [0, -0.11, 0], r: [0.06, 0, 0], t: PAT.streaks, a: 'legA', n: 'fl' }),
      B(0.11, 0.12, 0.12, 0, 0, 0, RUFF, { o: [-0.04, -0.04, 0.02], r: [0.12, -0.18, 0.18], t: PAT.streaks, par: 'fl' }),
      B(0.055, 0.12, 0.06, 0, 0, 0, ICE, { o: [-0.075, -0.14, -0.04], r: [-0.36, 0, 0.46], t: PAT.crystal, e: 0.28, par: 'fl' }),
      B(0.095, 0.20, 0.11, 0, -0.22, 0, SLATE, { o: [0, -0.09, 0], r: [-0.06, 0, 0], a: 'shinA', par: 'fl', n: 'flk' }),
      B(0.045, 0.10, 0.05, 0, 0, 0, ICE_HI, { o: [-0.055, -0.11, -0.04], r: [-0.42, 0, 0.38], t: PAT.crystal, e: 0.24, par: 'flk' }),
      B(0.115, 0.06, 0.165, 0, -0.21, 0, PAW, { o: [0, -0.02, 0.03], a: 'footA', par: 'flk', n: 'flf' }),
      B(0.10, 0.045, 0.11, 0, 0, 0, RUFF, { o: [0, 0.015, 0.01], r: [0.12, 0, 0], par: 'flf' }),
      B(0.024, 0.034, 0.065, 0, 0, 0, ICE_HI, { o: [-0.038, -0.032, 0.115], r: [0.12, 0.12, 0], e: 0.22, par: 'flf' }),
      B(0.024, 0.034, 0.072, 0, 0, 0, ICE_HI, { o: [0, -0.032, 0.125], r: [0.12, 0, 0], e: 0.22, par: 'flf' }),
      B(0.024, 0.034, 0.065, 0, 0, 0, ICE_HI, { o: [0.038, -0.032, 0.115], r: [0.12, -0.12, 0], e: 0.22, par: 'flf' }),
      // 3-joint agile loping hindlegs (legB -> shinB -> footB) with frost spurs & 3-clawed paws (y = 0)
      B(0.145, 0.24, 0.185, -0.19, 0.48, -0.40, FROST, { o: [0, -0.11, -0.01], r: [-0.12, 0, 0], t: PAT.streaks, a: 'legB', n: 'hl' }),
      B(0.11, 0.12, 0.13, 0, 0, 0, SNOW, { o: [-0.04, -0.04, -0.02], r: [-0.16, 0.16, 0.18], t: PAT.streaks, par: 'hl' }),
      B(0.052, 0.11, 0.055, 0, 0, 0, ICE_HI, { o: [-0.075, -0.12, -0.05], r: [-0.40, 0, 0.44], t: PAT.crystal, e: 0.28, par: 'hl' }),
      B(0.095, 0.20, 0.11, 0, -0.22, -0.03, SLATE, { o: [0, -0.09, 0.02], r: [0.14, 0, 0], a: 'shinB', par: 'hl', n: 'hlk' }),
      B(0.042, 0.095, 0.048, 0, 0, 0, ICE, { o: [-0.052, -0.10, -0.03], r: [-0.46, 0, 0.36], t: PAT.crystal, e: 0.24, par: 'hlk' }),
      B(0.115, 0.06, 0.165, 0, -0.21, 0.02, PAW, { o: [0, -0.02, 0.03], a: 'footB', par: 'hlk', n: 'hlf' }),
      B(0.10, 0.045, 0.11, 0, 0, 0, RUFF, { o: [0, 0.015, 0.01], r: [0.12, 0, 0], par: 'hlf' }),
      B(0.024, 0.034, 0.065, 0, 0, 0, ICE_HI, { o: [-0.038, -0.032, 0.115], r: [0.12, 0.12, 0], e: 0.22, par: 'hlf' }),
      B(0.024, 0.034, 0.072, 0, 0, 0, ICE_HI, { o: [0, -0.032, 0.125], r: [0.12, 0, 0], e: 0.22, par: 'hlf' }),
      B(0.024, 0.034, 0.065, 0, 0, 0, ICE_HI, { o: [0.038, -0.032, 0.115], r: [0.12, -0.12, 0], e: 0.22, par: 'hlf' }),
    ]),
  ];
}

// ---- 11. Angār (cinder_wisp, hw=0.25, h=0.5) ----
function cinderWisp(): Part[] {
  const MAGMA = 0xe85614, CORE_HI = 0xf47a1c, FLAME = 0xffc858, GOLD = 0xdc9424;
  const ASH = 0x1a1418, ASH2 = 0x2c2026, BRASS = 0x946220, SPARK = 0xe86e18;
  const cy = 0.34;
  return [
    // Multi-faceted dark-rimmed molten magma core (pulse, crisp contrast without yellow washout)
    B(0.24, 0.24, 0.24, 0, cy, 0, MAGMA, { r: [0.78, 0.78, 0], t: PAT.ember, e: 0.68, a: 'pulse' }),
    B(0.21, 0.21, 0.21, 0, cy, 0, CORE_HI, { r: [0, 0.78, 0.78], t: PAT.ember, e: 0.74, a: 'pulse', ap: 1.5 }),
    B(0.17, 0.17, 0.17, 0, cy, 0, FLAME, { r: [0.42, 0.36, 0.62], t: PAT.crystal, e: 0.80, a: 'pulse', ap: 3.1 }),
    // Crisp star-flame cross & layered 3-tier flickering crown (bob)
    B(0.36, 0.058, 0.058, 0, cy, 0, FLAME, { r: [0.785, 0, 0], e: 0.70, a: 'bob' }),
    B(0.058, 0.42, 0.058, 0, cy, 0, FLAME, { r: [0, 0.785, 0], e: 0.74, a: 'bob' }),
    B(0.058, 0.058, 0.36, 0, cy, 0, FLAME, { r: [0, 0, 0.785], e: 0.70, a: 'bob' }),
    B(0.14, 0.16, 0.14, 0, cy + 0.16, 0, MAGMA, { r: [0.14, 0.78, 0.08], t: PAT.ember, e: 0.68, a: 'bob' }),
    B(0.105, 0.17, 0.105, 0, cy + 0.25, 0, GOLD, { r: [-0.12, 0.35, 0.10], e: 0.72, a: 'pulse', ap: 0.7 }),
    B(0.065, 0.14, 0.065, 0, cy + 0.35, 0, FLAME, { r: [0.16, 0.62, -0.08], e: 0.78, a: 'pulse', ap: 1.4 }),
    ...ring(7, (c, s, i) => B(0.052, 0.135, 0.052, c * 0.10, cy + 0.16 + (i % 2) * 0.04, s * 0.10, i % 2 ? GOLD : CORE_HI, {
      r: [s * 0.45, i * 0.9, -c * 0.45], t: PAT.ember, e: i % 2 ? 0.68 : 0.60, a: 'pulse', ap: i * 0.9,
    })),
    // Hanging ember-ash cinder tails below core (tendril, grounded >= 0.02)
    ...ring(8, (c, s, i) => B(0.042, 0.14 + (i % 2) * 0.04, 0.042, c * 0.12, cy - 0.12, s * 0.12, i % 2 ? MAGMA : ASH2, {
      o: [0, -0.07, 0], r: [s * 0.18, 0.78, -c * 0.18], t: PAT.ember, e: i % 2 ? 0.56 : 0.14, a: 'tendril', ap: i * 0.785,
    })),
    // Beveled octagonal charred-obsidian iron gyroscopic censer cage (orbitX) with brass finials & rivets
    ...ring(8, (c, s, i) => B(0.044, 0.21, 0.054, 0, cy, 0, i % 2 ? ASH2 : ASH, {
      o: [c * 0.255, s * 0.255, 0], r: [0, 0, (i / 8) * 6.2832], t: PAT.ember, e: 0.12, a: 'orbitX',
    })),
    ...ring(8, (c, s, i) => B(0.032, 0.16, 0.036, 0, cy, 0, i % 2 ? BRASS : ASH2, {
      o: [c * 0.23, s * 0.23, (i % 2 ? 1 : -1) * 0.035], r: [0.22, 0, (i / 8) * 6.2832], t: PAT.plate, e: 0.20, a: 'orbitX',
    })),
    ...ring(4, (c, s) => B(0.075, 0.075, 0.075, 0, cy, 0, BRASS, {
      o: [c * 0.275, s * 0.275, 0], r: [0.4, 0.4, 0.78], t: PAT.plate, e: 0.28, a: 'orbitX',
    })),
    ...ring(4, (c, s, i) => B(0.038, 0.11, 0.038, 0, cy, 0, ASH, {
      o: [c * 0.325, s * 0.325, 0], r: [0, 0, (i / 4) * 6.2832 + 1.57], t: PAT.plate, e: 0.10, a: 'orbitX',
    })),
    // Counter-rotating rune-etched charred-brass meridian rings (orbitY & spin2)
    ...ring(8, (c, s, i) => B(0.125, 0.038, 0.042, 0, cy, 0, i % 2 ? GOLD : ASH2, {
      o: [0, s * 0.285, c * 0.285], r: [(i / 8) * 6.2832, 0.18, 0], t: PAT.runes, e: i % 2 ? 0.52 : 0.16, a: 'orbitY',
    })),
    ...ring(4, (c, s) => B(0.055, 0.055, 0.055, 0, cy, 0, BRASS, {
      o: [0, s * 0.30, c * 0.30], r: [0.78, 0.4, 0.4], t: PAT.plate, e: 0.34, a: 'orbitY',
    })),
    ...ring(8, (c, s, i) => B(0.125, 0.038, 0.044, 0, cy, 0, i % 2 ? BRASS : ASH2, {
      o: [c * 0.31, Math.sin(i * 0.785) * 0.055, s * 0.31], r: [0.22, -i * 0.785, 0], t: PAT.runes, e: i % 2 ? 0.46 : 0.16, a: 'spin2',
    })),
    ...ring(4, (c, s) => B(0.052, 0.052, 0.052, 0, cy, 0, CORE_HI, {
      o: [c * 0.325, 0, s * 0.325], r: [0.65, 0.65, 0.35], t: PAT.crystal, e: 0.66, a: 'spin2',
    })),
    // Orbiting faceted ember shards & cinder splinters (spin & drift)
    ...ring(8, (c, s, i) => B(0.058, 0.058, 0.058, 0, cy, 0, i % 2 ? FLAME : SPARK, {
      o: [c * 0.375, Math.sin(i * 1.57) * 0.13, s * 0.375],
      r: [0.6, 0.6, 0.3], t: PAT.crystal, e: i % 2 ? 0.72 : 0.64, a: i % 2 ? 'drift' : 'spin', ap: i * 0.785,
    })),
    ...ring(8, (c, s, i) => B(0.044, 0.085, 0.044, 0, cy, 0, i % 2 ? MAGMA : ASH2, {
      o: [c * 0.42, Math.cos(i * 1.57) * 0.15, s * 0.42],
      r: [0.42, -i * 0.785, 0.55], t: PAT.ember, e: i % 2 ? 0.54 : 0.18, a: i % 2 ? 'spin' : 'drift', ap: i * 0.785 + 0.4,
    })),
    ...ring(8, (c, s, i) => B(0.034, 0.034, 0.034, 0, cy + 0.06, 0, i % 2 ? GOLD : FLAME, {
      o: [c * 0.34, Math.sin(i * 2.35) * 0.18, s * 0.34],
      r: [0.78, 0.45, 0.45], t: PAT.crystal, e: 0.68, a: 'drift', ap: i * 0.9,
    })),
  ];
}

// ---- 12. Silahādak (stonegnawer, hw=0.42, h=0.6) ----
function stonegnawer(): Part[] {
  // Keep dorsal carapace plates colored 0x7a6e62 so elder_gnawer replaces them cleanly.
  const PLATE = 0x7a6e62, BODY = 0x584e46, UNDER = 0x423a34, JOINT = 0x2c2622;
  const EYE = 0xff6828, MAW = 0xe05218, VENT = 0xff7a2e;
  return [
    // Heavy subterranean armored hull with ventral keel & glowing furnace seams
    B(0.62, 0.24, 0.84, 0, 0.28, -0.02, UNDER, { t: PAT.chitin, n: 'body' }),
    B(0.68, 0.28, 0.38, 0, 0.34, 0.24, BODY, { t: PAT.chitin }),
    B(0.54, 0.24, 0.28, 0, 0.28, -0.44, dark(BODY, 0.86), { t: PAT.chitin }),
    B(0.46, 0.08, 0.56, 0, 0.16, 0.0, JOINT, { r: [0.06, 0, 0], t: PAT.plate }),
    B(0.36, 0.07, 0.24, 0, 0.17, 0.34, UNDER, { r: [0.22, 0, 0], t: PAT.plate }),
    // 5-tier vaulted overlapping stone-chitin dorsal carapace plates (0x7a6e62) + serrated keel & furnace seams
    B(0.64, 0.11, 0.22, 0, 0.48, 0.37, PLATE, { r: [0.28, 0, 0], t: PAT.plate }),
    B(0.16, 0.08, 0.18, 0, 0.56, 0.36, PLATE, { r: [0.28, 0, 0], t: PAT.plate }),
    B(0.72, 0.13, 0.28, 0, 0.525, 0.18, PLATE, { r: [0.16, 0, 0], t: PAT.plate }),
    B(0.18, 0.095, 0.22, 0, 0.615, 0.17, PLATE, { r: [0.16, 0, 0], t: PAT.plate }),
    B(0.56, 0.04, 0.06, 0, 0.49, 0.03, VENT, { r: [0.12, 0, 0], e: 0.78 }),
    B(0.66, 0.14, 0.28, 0, 0.555, -0.05, PLATE, { r: [0.08, 0, 0], t: PAT.plate }),
    B(0.16, 0.10, 0.22, 0, 0.645, -0.06, PLATE, { r: [0.08, 0, 0], t: PAT.plate }),
    B(0.50, 0.04, 0.06, 0, 0.49, -0.20, VENT, { r: [-0.14, 0, 0], e: 0.74 }),
    B(0.56, 0.13, 0.26, 0, 0.47, -0.28, PLATE, { r: [-0.18, 0, 0], t: PAT.plate }),
    B(0.13, 0.09, 0.20, 0, 0.545, -0.29, PLATE, { r: [-0.22, 0, 0], t: PAT.plate }),
    B(0.38, 0.036, 0.055, 0, 0.39, -0.42, VENT, { r: [-0.30, 0, 0], e: 0.68 }),
    B(0.40, 0.11, 0.22, 0, 0.36, -0.48, PLATE, { r: [-0.36, 0, 0], t: PAT.plate }),
    B(0.11, 0.075, 0.16, 0, 0.41, -0.50, PLATE, { r: [-0.42, 0, 0], t: PAT.plate }),
    B(0.24, 0.085, 0.14, 0, 0.25, -0.58, JOINT, { r: [-0.56, 0, 0], t: PAT.plate }),
    // Armored head, 3-segment curved nasal horn, brow visor & glowing furnace maw
    B(0.42, 0.22, 0.28, 0, 0.30, 0.44, BODY, { o: [0, 0.05, 0.08], r: [0.18, 0, 0], t: PAT.plate, a: 'head', n: 'head' }),
    B(0.38, 0.08, 0.24, 0, 0, 0, PLATE, { o: [0, 0.145, 0.08], r: [0.22, 0, 0], t: PAT.plate, par: 'head' }),
    B(0.30, 0.06, 0.14, 0, 0, 0, PLATE, { o: [0, 0.12, 0.18], r: [0.42, 0, 0], t: PAT.plate, par: 'head' }),
    B(0.11, 0.13, 0.11, 0, 0, 0, PLATE, { o: [0, 0.175, 0.14], r: [0.54, 0, 0], t: PAT.plate, par: 'head' }),
    B(0.08, 0.12, 0.08, 0, 0, 0, BODY, { o: [0, 0.26, 0.20], r: [0.28, 0, 0], t: PAT.plate, par: 'head' }),
    B(0.05, 0.10, 0.05, 0, 0, 0, JOINT, { o: [0, 0.335, 0.235], r: [0.02, 0, 0], par: 'head' }),
    B(0.22, 0.065, 0.06, 0, 0, 0, MAW, { o: [0, -0.048, 0.195], e: 0.78, par: 'head' }),
    B(0.28, 0.055, 0.16, 0, 0, 0, JOINT, { o: [0, -0.095, 0.12], r: [0.12, 0, 0], t: PAT.plate, par: 'head' }),
    ...sym([
      // Beveled side carapace skirts (0x7a6e62), glowing inter-plate vents & rear pygidial spikes
      B(0.11, 0.15, 0.28, -0.37, 0.39, 0.24, PLATE, { r: [0.12, -0.10, 0.26], t: PAT.plate }),
      B(0.11, 0.15, 0.30, -0.36, 0.37, -0.02, PLATE, { r: [0, 0, 0.24], t: PAT.plate }),
      B(0.10, 0.14, 0.28, -0.33, 0.33, -0.28, PLATE, { r: [-0.14, 0.14, 0.26], t: PAT.plate }),
      B(0.10, 0.12, 0.18, -0.30, 0.48, 0.22, PLATE, { r: [0.16, -0.14, 0.46], t: PAT.plate }),
      B(0.04, 0.045, 0.20, -0.33, 0.45, 0.16, VENT, { r: [0.10, 0, 0.22], e: 0.74 }),
      B(0.04, 0.042, 0.20, -0.31, 0.43, -0.10, VENT, { r: [-0.08, 0, 0.22], e: 0.70 }),
      B(0.038, 0.038, 0.14, -0.27, 0.36, -0.34, VENT, { r: [-0.22, 0.14, 0.24], e: 0.64 }),
      B(0.068, 0.068, 0.17, -0.15, 0.30, -0.58, JOINT, { r: [-0.25, 0.26, 0] }),
      B(0.05, 0.05, 0.13, -0.23, 0.28, -0.50, PLATE, { r: [-0.18, 0.48, 0.18] }),
      // Brow horns, cheek flanges, recessed furnace eyes (<= 0.92) & serrated crushing mandibles (mandA)
      B(0.065, 0.11, 0.065, 0, 0, 0, PLATE, { o: [-0.17, 0.14, 0.12], r: [0.35, -0.22, 0.42], t: PAT.plate, par: 'head' }),
      B(0.044, 0.085, 0.044, 0, 0, 0, JOINT, { o: [-0.215, 0.21, 0.15], r: [0.16, -0.18, 0.24], par: 'head' }),
      B(0.085, 0.12, 0.18, 0, 0, 0, PLATE, { o: [-0.22, 0.04, 0.06], r: [0.10, -0.26, 0.24], t: PAT.plate, par: 'head' }),
      B(0.065, 0.08, 0.14, 0, 0, 0, BODY, { o: [-0.23, -0.04, 0.08], r: [0.18, -0.22, 0.36], t: PAT.chitin, par: 'head' }),
      B(0.088, 0.075, 0.04, 0, 0, 0, JOINT, { o: [-0.15, 0.05, 0.185], par: 'head' }),
      B(0.075, 0.055, 0.05, 0, 0, 0, EYE, { o: [-0.15, 0.05, 0.196], e: 0.90, par: 'head' }),
      B(0.095, 0.036, 0.08, 0, 0, 0, PLATE, { o: [-0.15, 0.095, 0.175], r: [0.20, -0.14, -0.22], par: 'head' }),
      B(0.085, 0.095, 0.25, -0.14, -0.05, 0.16, JOINT, { o: [-0.06, 0, 0.13], r: [0, -0.36, 0], t: PAT.plate, a: 'mandA', par: 'head', n: 'md' }),
      B(0.055, 0.065, 0.20, 0, 0, 0, PLATE, { o: [-0.095, 0.025, 0.12], r: [0, -0.36, 0.22], t: PAT.plate, par: 'md' }),
      B(0.068, 0.078, 0.16, 0, 0, 0, PLATE, { o: [0.02, 0, 0.255], r: [0, 0.74, 0], t: PAT.plate, par: 'md' }),
      B(0.045, 0.055, 0.11, 0, 0, 0, JOINT, { o: [0.095, 0, 0.295], r: [0, 1.18, 0], par: 'md' }),
      B(0.036, 0.048, 0.06, 0, 0, 0, JOINT, { o: [-0.01, 0, 0.13], r: [0, 0.95, 0], par: 'md' }),
      B(0.038, 0.05, 0.065, 0, 0, 0, PLATE, { o: [0.005, 0, 0.19], r: [0, 0.95, 0], par: 'md' }),
      B(0.032, 0.042, 0.055, 0, 0, 0, JOINT, { o: [0.05, 0, 0.25], r: [0, 1.08, 0], par: 'md' }),
    ]),
    // 6 sculpted articulated beetle legs grounded at y = 0 (42 parts)
    ...crawlLegs(0.29, 0.24, [0.24, -0.04, -0.32], [0.24, 0, -0.26], 0.22, 0.32, 0.09, 0.24, 0.078, UNDER, JOINT, 1.0, PLATE),
  ];
}

// ---- 13. Lūta (cave_skitter, hw=0.3, h=0.4) ----
function caveSkitter(): Part[] {
  const CHIT = 0x26202e, CHIT2 = 0x3a2e46, ABD = 0x2c2238, MARK = 0x9c2448, DARK = 0x1a1420;
  const FANG = 0xe4d4e0, EYE = 0xff2c52, EYE2 = 0xff5a78;
  return [
    // Faceted chitin cephalothorax, narrow pedicel waist & bulbous multi-tiered sculpted abdomen
    B(0.32, 0.18, 0.30, 0, 0.24, 0.12, CHIT, { t: PAT.chitin }),
    B(0.24, 0.075, 0.26, 0, 0.34, 0.12, CHIT2, { r: [0.08, 0, 0], t: PAT.chitin }),
    B(0.14, 0.06, 0.18, 0, 0.365, 0.16, DARK, { r: [0.22, 0, 0], t: PAT.plate }),
    B(0.20, 0.07, 0.14, 0, 0.32, 0.00, CHIT2, { r: [-0.28, 0, 0], t: PAT.chitin }),
    B(0.24, 0.06, 0.24, 0, 0.15, 0.12, DARK, { t: PAT.chitin }),
    B(0.14, 0.11, 0.11, 0, 0.23, -0.06, DARK, { t: PAT.chitin }),
    B(0.10, 0.08, 0.08, 0, 0.26, -0.06, CHIT2, { r: [0.18, 0, 0], t: PAT.chitin }),
    B(0.44, 0.30, 0.46, 0, 0.30, -0.29, ABD, { t: PAT.blotches, a: 'breath' }),
    B(0.36, 0.11, 0.38, 0, 0.46, -0.29, CHIT2, { r: [-0.08, 0, 0], t: PAT.chitin, a: 'breath' }),
    B(0.34, 0.18, 0.18, 0, 0.34, -0.10, CHIT, { r: [0.36, 0, 0], t: PAT.chitin, a: 'breath' }),
    B(0.32, 0.20, 0.18, 0, 0.28, -0.50, DARK, { r: [-0.34, 0, 0], t: PAT.chitin, a: 'breath' }),
    B(0.28, 0.08, 0.34, 0, 0.16, -0.28, DARK, { r: [0.08, 0, 0], t: PAT.chitin, a: 'breath' }),
    // Glowing crimson hourglass markings (<= 0.72) & dorsal spine bristles
    B(0.16, 0.05, 0.18, 0, 0.51, -0.23, MARK, { r: [0.06, 0.785, 0], e: 0.70, a: 'breath' }),
    B(0.06, 0.045, 0.08, 0, 0.505, -0.32, MARK, { e: 0.65, a: 'breath' }),
    B(0.12, 0.05, 0.13, 0, 0.49, -0.40, MARK, { r: [-0.16, 0.785, 0], e: 0.66, a: 'breath' }),
    B(0.04, 0.11, 0.04, 0, 0.48, -0.13, DARK, { r: [-0.42, 0, 0] }),
    B(0.038, 0.10, 0.038, 0, 0.50, -0.32, DARK, { r: [-0.58, 0, 0] }),
    B(0.04, 0.11, 0.04, 0, 0.45, -0.47, DARK, { r: [-0.78, 0, 0] }),
    // Arachnid head face plate & forehead crest
    B(0.26, 0.16, 0.12, 0, 0.24, 0.26, CHIT, { o: [0, 0.01, 0.02], t: PAT.chitin, a: 'head', n: 'head' }),
    B(0.20, 0.055, 0.12, 0, 0, 0, CHIT2, { o: [0, 0.095, 0.03], r: [0.24, 0, 0], t: PAT.chitin, par: 'head' }),
    B(0.14, 0.045, 0.07, 0, 0, 0, DARK, { o: [0, -0.055, 0.065], r: [0.18, 0, 0], par: 'head' }),
    ...sym([
      // Cephalothorax flank bevel, overlapping abdomen chitin ribs, crimson mark & articulated twin spinnerets
      B(0.075, 0.12, 0.24, -0.175, 0.25, 0.12, CHIT2, { r: [0, -0.12, 0.28], t: PAT.chitin }),
      B(0.085, 0.18, 0.34, -0.235, 0.31, -0.29, CHIT2, { r: [0, 0, 0.26], t: PAT.chitin, a: 'breath' }),
      B(0.07, 0.14, 0.16, -0.22, 0.37, -0.18, CHIT, { r: [0.12, -0.18, 0.42], t: PAT.chitin, a: 'breath' }),
      B(0.07, 0.14, 0.16, -0.21, 0.35, -0.40, CHIT, { r: [-0.16, 0.22, 0.42], t: PAT.chitin, a: 'breath' }),
      B(0.04, 0.045, 0.14, -0.20, 0.44, -0.29, MARK, { r: [0, 0, 0.48], e: 0.54, a: 'breath' }),
      B(0.052, 0.052, 0.11, -0.075, 0.24, -0.55, CHIT2, { r: [-0.18, -0.22, 0] }),
      B(0.034, 0.034, 0.085, -0.10, 0.22, -0.63, DARK, { r: [-0.24, -0.34, 0] }),
      // 6 recessed glowing crimson spider eyes (<= 0.92), brow plates, pedipalps & snapping venom chelicerae
      B(0.115, 0.036, 0.065, 0, 0, 0, DARK, { o: [-0.072, 0.078, 0.075], r: [0.16, 0, -0.18], par: 'head' }),
      B(0.065, 0.09, 0.09, 0, 0, 0, CHIT2, { o: [-0.14, 0.01, 0.02], r: [0, -0.24, 0.18], par: 'head' }),
      B(0.064, 0.064, 0.025, 0, 0, 0, DARK, { o: [-0.042, 0.038, 0.075], par: 'head' }),
      B(0.052, 0.052, 0.036, 0, 0, 0, EYE, { o: [-0.042, 0.038, 0.084], e: 0.92, par: 'head' }),
      B(0.036, 0.036, 0.035, 0, 0, 0, EYE2, { o: [-0.095, 0.026, 0.074], e: 0.88, par: 'head' }),
      B(0.028, 0.028, 0.032, 0, 0, 0, EYE2, { o: [-0.126, 0.052, 0.058], e: 0.82, par: 'head' }),
      // 2-segment articulated pedipalp feelers
      B(0.036, 0.036, 0.13, -0.11, -0.02, 0.05, CHIT2, { o: [-0.04, -0.01, 0.065], r: [0.22, -0.44, 0], a: 'mandA', k: 0.6, par: 'head', n: 'pp' }),
      B(0.03, 0.03, 0.11, 0, 0, 0, DARK, { o: [-0.095, -0.04, 0.155], r: [0.46, -0.18, 0], par: 'pp' }),
      // Snapping chelicerae and 2-segment curved venom fangs
      B(0.058, 0.088, 0.095, -0.058, -0.04, 0.05, DARK, { o: [-0.02, -0.02, 0.06], r: [0.35, -0.15, 0], a: 'mandA', par: 'head', n: 'ch' }),
      B(0.045, 0.065, 0.06, 0, 0, 0, CHIT2, { o: [-0.042, -0.01, 0.07], r: [0.35, -0.22, 0.18], par: 'ch' }),
      B(0.026, 0.065, 0.026, 0, 0, 0, FANG, { o: [0.008, -0.065, 0.095], r: [0.22, 0.35, -0.22], par: 'ch' }),
      B(0.018, 0.048, 0.018, 0, 0, 0, 0xfff0f6, { o: [0.028, -0.098, 0.098], r: [-0.18, 0.45, -0.56], par: 'ch' }),
    ]),
    // 8 sculpted articulated spider legs fanning radially in a wave grounded at y = 0 (56 parts)
    ...crawlLegs(0.14, 0.24, [0.20, 0.13, 0.06, -0.01], [0.55, 0.18, -0.18, -0.55], 0.28, 0.52, 0.052, 0.34, 0.042, CHIT2, DARK, 0.85, MARK),
  ];
}

// ---- 14. Jatu (crag_bat, hw=0.25, h=0.4) ----
function cragBat(): Part[] {
  const FUR = 0x342c3c, DARK = 0x221c2a, CHEST = 0x52445c, MEMB = 0x563c52, MEMB_D = 0x3e2a3c;
  const BONE = 0x1e1624, EAR_IN = 0x765064, EYE = 0xffca40, FANG = 0xf6f2ec, CLAW = 0xc8bcaa, TONGUE = 0xa8384e;
  return [
    // Compact furry bat torso (breath) with chest keel, shoulder ruff, dorsal ridge & webbed tail membrane
    B(0.20, 0.22, 0.28, 0, 0.22, 0, FUR, { t: PAT.streaks, a: 'breath', n: 'body' }),
    B(0.16, 0.14, 0.14, 0, 0.22, 0.10, CHEST, { r: [0.16, 0, 0], t: PAT.streaks, a: 'breath' }),
    B(0.12, 0.10, 0.12, 0, 0.14, 0.06, CHEST, { r: [0.34, 0, 0], t: PAT.streaks, a: 'breath' }),
    B(0.24, 0.10, 0.13, 0, 0.28, 0.10, CHEST, { r: [0.24, 0, 0], t: PAT.streaks }),
    B(0.20, 0.08, 0.11, 0, 0.31, 0.03, FUR, { r: [-0.18, 0, 0], t: PAT.streaks }),
    B(0.065, 0.075, 0.11, 0, 0.33, 0.04, DARK, { r: [-0.34, 0, 0], t: PAT.streaks }),
    B(0.06, 0.07, 0.10, 0, 0.30, -0.06, DARK, { r: [-0.46, 0, 0], t: PAT.streaks }),
    B(0.052, 0.06, 0.09, 0, 0.26, -0.14, DARK, { r: [-0.58, 0, 0], t: PAT.streaks }),
    B(0.14, 0.11, 0.12, 0, 0.18, -0.14, DARK, { r: [-0.22, 0, 0], t: PAT.streaks }),
    B(0.18, 0.026, 0.16, 0, 0.16, -0.19, MEMB, { r: [-0.14, 0, 0], t: PAT.streaks }),
    B(0.12, 0.024, 0.12, 0, 0.15, -0.25, MEMB_D, { r: [-0.22, 0, 0], t: PAT.streaks }),
    B(0.03, 0.03, 0.18, 0, 0.16, -0.22, BONE, { r: [-0.14, 0, 0] }),
    B(0.022, 0.022, 0.075, 0, 0.145, -0.32, CLAW, { r: [-0.28, 0, 0] }),
    // Sharp vampire bat head, leaf-nose crest & snarling jawB
    B(0.20, 0.17, 0.18, 0, 0.28, 0.16, FUR, { t: PAT.streaks, a: 'head', n: 'head' }),
    B(0.15, 0.06, 0.14, 0, 0, 0, DARK, { o: [0, 0.088, -0.01], r: [-0.18, 0, 0], t: PAT.streaks, par: 'head' }),
    B(0.11, 0.075, 0.085, 0, 0, 0, DARK, { o: [0, -0.02, 0.11], par: 'head' }),
    B(0.056, 0.065, 0.03, 0, 0, 0, CHEST, { o: [0, 0.025, 0.146], r: [0.28, 0, 0], par: 'head' }),
    B(0.032, 0.055, 0.025, 0, 0, 0, EAR_IN, { o: [0, 0.065, 0.158], r: [0.16, 0, 0], par: 'head' }),
    B(0.085, 0.04, 0.085, 0, -0.055, 0.07, DARK, { o: [0, -0.015, 0.04], a: 'jawB', k: 0.45, par: 'head', n: 'jaw' }),
    B(0.052, 0.018, 0.065, 0, 0, 0, TONGUE, { o: [0, 0.005, 0.05], r: [0.14, 0, 0], par: 'jaw' }),
    B(0.07, 0.035, 0.05, 0, 0, 0, CHEST, { o: [0, -0.035, 0.04], r: [0.30, 0, 0], par: 'jaw' }),
    ...sym([
      // Torso flank fur bevels & lateral tail-membrane spar
      B(0.055, 0.13, 0.22, -0.105, 0.22, 0.0, DARK, { r: [0, 0, 0.22], t: PAT.streaks, a: 'breath' }),
      B(0.05, 0.09, 0.12, -0.115, 0.26, 0.08, CHEST, { r: [0.16, -0.22, 0.24], t: PAT.streaks }),
      B(0.022, 0.022, 0.14, -0.06, 0.16, -0.20, BONE, { r: [-0.14, -0.38, 0] }),
      // Hooked hind raptor talons (claw)
      B(0.042, 0.042, 0.10, -0.065, 0.14, -0.16, BONE, { o: [0, -0.01, -0.04], a: 'claw', n: 'clw' }),
      B(0.022, 0.022, 0.062, 0, 0, 0, CLAW, { o: [-0.02, -0.03, -0.092], r: [0.55, -0.26, 0], par: 'clw' }),
      B(0.022, 0.022, 0.068, 0, 0, 0, CLAW, { o: [0, -0.032, -0.098], r: [0.58, 0, 0], par: 'clw' }),
      B(0.022, 0.022, 0.062, 0, 0, 0, CLAW, { o: [0.02, -0.03, -0.092], r: [0.55, 0.26, 0], par: 'clw' }),
      B(0.02, 0.02, 0.045, 0, 0, 0, CLAW, { o: [0, 0.008, -0.082], r: [-0.48, 0, 0], par: 'clw' }),
      // Cheek fur, sharp fangs, scowling brows & recessed amber eyes (<= 0.92)
      B(0.05, 0.08, 0.10, 0, 0, 0, CHEST, { o: [-0.105, -0.02, 0.02], r: [0, -0.22, 0.22], t: PAT.streaks, par: 'head' }),
      B(0.022, 0.052, 0.022, 0, 0, 0, FANG, { o: [-0.032, -0.068, 0.124], r: [0.08, 0, 0], par: 'head' }),
      B(0.018, 0.036, 0.018, 0, 0, 0, FANG, { o: [-0.028, 0.015, 0.072], r: [-0.12, 0, 0], par: 'jaw' }),
      B(0.055, 0.048, 0.024, 0, 0, 0, DARK, { o: [-0.055, 0.025, 0.088], par: 'head' }),
      B(0.068, 0.028, 0.055, 0, 0, 0, DARK, { o: [-0.058, 0.054, 0.094], r: [0.12, 0, -0.28], par: 'head' }),
      B(0.045, 0.038, 0.035, 0, 0, 0, EYE, { o: [-0.055, 0.025, 0.095], e: 0.90, par: 'head' }),
      // Tall notched radar ears with inner ridge & tragus fin (earA)
      B(0.078, 0.19, 0.048, -0.065, 0.08, -0.01, DARK, { o: [-0.032, 0.095, 0], r: [0.10, 0.16, 0.32], a: 'earA', par: 'head', n: 'ear' }),
      B(0.046, 0.135, 0.022, 0, 0, 0, EAR_IN, { o: [-0.032, 0.085, 0.018], r: [0.10, 0.16, 0.32], par: 'ear' }),
      B(0.036, 0.065, 0.03, 0, 0, 0, FUR, { o: [-0.068, 0.185, -0.01], r: [0.12, 0.18, 0.44], par: 'ear' }),
      B(0.026, 0.06, 0.022, 0, 0, 0, CHEST, { o: [-0.018, 0.048, 0.028], r: [0.22, 0.12, 0.18], par: 'ear' }),
      B(0.032, 0.05, 0.026, 0, 0, 0, DARK, { o: [-0.082, 0.12, -0.015], r: [0.06, 0.22, 0.62], par: 'ear' }),
      // Two-stage sweeping leathery bat wings (wingA -> wingA2) with bone spars, thumb hooks & scalloped membranes
      B(0.35, 0.036, 0.042, -0.09, 0.25, 0.02, BONE, { o: [-0.165, 0.01, 0.04], r: [0, 0.12, 0], a: 'wingA', n: 'wg' }),
      B(0.14, 0.055, 0.065, 0, 0, 0, FUR, { o: [-0.06, 0.01, 0.02], r: [0, 0.12, 0.10], t: PAT.streaks, par: 'wg' }),
      B(0.05, 0.046, 0.05, 0, 0, 0, BONE, { o: [-0.32, 0.012, 0.062], r: [0, 0.4, 0], par: 'wg' }),
      B(0.028, 0.072, 0.028, 0, 0, 0, CLAW, { o: [-0.32, 0.04, 0.088], r: [0.36, 0, 0.44], par: 'wg' }),
      B(0.02, 0.045, 0.02, 0, 0, 0, CLAW, { o: [-0.34, 0.072, 0.105], r: [0.68, 0, 0.65], par: 'wg' }),
      B(0.32, 0.018, 0.055, 0, 0, 0, MEMB_D, { o: [-0.16, 0.004, 0.055], r: [0.12, 0.12, 0], par: 'wg' }),
      B(0.33, 0.022, 0.22, 0, 0, 0, MEMB, { o: [-0.165, 0, -0.05], r: [0, 0.06, 0], t: PAT.streaks, par: 'wg' }),
      B(0.22, 0.02, 0.11, 0, 0, 0, MEMB_D, { o: [-0.145, -0.003, -0.17], r: [0, 0.18, 0], t: PAT.streaks, par: 'wg' }),
      B(0.18, 0.018, 0.08, 0, 0, 0, MEMB, { o: [-0.24, -0.002, -0.14], r: [0, -0.22, 0], par: 'wg' }),
      B(0.26, 0.022, 0.024, 0, 0, 0, BONE, { o: [-0.18, -0.004, -0.08], r: [0, 0.34, 0], par: 'wg' }),
      // Outer articulated wing stage (wingA2)
      B(0.41, 0.032, 0.034, -0.32, 0.01, 0.06, BONE, { o: [-0.20, 0, -0.02], r: [0, -0.08, 0], a: 'wingA2', par: 'wg', n: 'wt' }),
      B(0.08, 0.022, 0.024, 0, 0, 0, CLAW, { o: [-0.42, 0.004, -0.045], r: [0, -0.18, 0.08], par: 'wt' }),
      B(0.36, 0.026, 0.028, 0, 0, 0, BONE, { o: [-0.16, -0.005, -0.105], r: [0, -0.46, 0], par: 'wt' }),
      B(0.30, 0.025, 0.026, 0, 0, 0, BONE, { o: [-0.10, -0.005, -0.15], r: [0, -0.88, 0], par: 'wt' }),
      B(0.22, 0.022, 0.024, 0, 0, 0, BONE, { o: [-0.035, -0.005, -0.155], r: [0, -1.28, 0], par: 'wt' }),
      B(0.36, 0.02, 0.15, 0, 0, 0, MEMB, { o: [-0.195, -0.004, -0.085], r: [0, -0.16, 0], t: PAT.streaks, par: 'wt' }),
      B(0.28, 0.02, 0.14, 0, 0, 0, MEMB_D, { o: [-0.135, -0.004, -0.135], r: [0, -0.50, 0], t: PAT.streaks, par: 'wt' }),
      B(0.20, 0.02, 0.13, 0, 0, 0, MEMB, { o: [-0.065, -0.004, -0.15], r: [0, -0.92, 0], t: PAT.streaks, par: 'wt' }),
      B(0.16, 0.018, 0.10, 0, 0, 0, MEMB_D, { o: [-0.01, -0.004, -0.135], r: [0, -1.25, 0], par: 'wt' }),
      B(0.15, 0.02, 0.085, 0, 0, 0, BONE, { o: [-0.36, 0.002, -0.08], r: [0, -0.26, 0], par: 'wt' }),
      B(0.13, 0.018, 0.06, 0, 0, 0, MEMB_D, { o: [-0.25, -0.003, -0.175], r: [0, -0.58, 0], par: 'wt' }),
      B(0.11, 0.018, 0.055, 0, 0, 0, MEMB_D, { o: [-0.14, -0.003, -0.21], r: [0, -0.96, 0], par: 'wt' }),
      B(0.05, 0.022, 0.045, 0, 0, 0, MEMB, { o: [-0.30, 0.003, -0.04], r: [0, -0.14, 0.08], par: 'wt' }),
      B(0.06, 0.02, 0.04, 0, 0, 0, CLAW, { o: [-0.29, -0.004, -0.195], r: [0, -0.46, 0], par: 'wt' }),
    ]),
  ];
}

// ---- 15. Nihirakka (rustbound, hw=0.4, h=1.9, FACELESS: no par, no s[2]=0.04, no 0xff8a3a) ----
function rustbound(): Part[] {
  const RUST = 0x8c5434, PATINA = 0xa8643c, OXIDE = 0x5a463c, STEEL = 0x6c727e, STEEL_HI = 0x848c98;
  const GUN = 0x363a42, BOLT = 0x464a54, GRATE = 0x221816, CORE = 0x762c18, BOW = 0x7e8692, COPPER = 0xb4703e;
  return [
    // Heavy V-tapered riveted boiler-plate torso, copper bands, gorget & unlit furnace grate (ZERO glow)
    B(0.66, 0.56, 0.40, 0, 1.12, 0, RUST, { t: PAT.plate }),
    B(0.72, 0.24, 0.44, 0, 1.28, 0.02, PATINA, { r: [0.06, 0, 0], t: PAT.plate }),
    B(0.48, 0.18, 0.34, 0, 0.78, 0, GUN, { t: PAT.masonry }),
    B(0.56, 0.10, 0.38, 0, 0.84, 0.01, STEEL, { t: PAT.plate }),
    B(0.16, 0.12, 0.06, 0, 0.84, 0.20, COPPER, { r: [0, 0, 0.785], t: PAT.plate }),
    B(0.50, 0.10, 0.16, 0, 1.40, 0.16, OXIDE, { r: [0.22, 0, 0], t: PAT.plate }),
    B(0.50, 0.12, 0.18, 0, 1.42, -0.14, STEEL, { r: [-0.18, 0, 0], t: PAT.plate }),
    // Rear faceted steam-boiler tank with copper tension bands & pressure valve
    B(0.46, 0.46, 0.22, 0, 1.15, -0.28, OXIDE, { t: PAT.masonry }),
    B(0.38, 0.12, 0.18, 0, 1.40, -0.28, RUST, { r: [-0.12, 0, 0], t: PAT.plate }),
    B(0.48, 0.075, 0.24, 0, 1.26, -0.28, COPPER, { t: PAT.plate }),
    B(0.48, 0.075, 0.24, 0, 1.02, -0.28, COPPER, { t: PAT.plate }),
    B(0.14, 0.14, 0.07, 0, 1.14, -0.40, STEEL_HI, { r: [0, 0, 0.785], t: PAT.plate }),
    B(0.36, 0.10, 0.16, 0, 0.90, -0.27, GUN, { r: [0.16, 0, 0], t: PAT.masonry }),
    // Recessed unlit iron-barred chest firebox grate (no e!)
    B(0.38, 0.28, 0.06, 0, 1.13, 0.20, GRATE),
    B(0.30, 0.20, 0.05, 0, 1.13, 0.21, CORE, { t: PAT.ember }),
    B(0.38, 0.045, 0.06, 0, 1.26, 0.22, BOLT, { r: [0.12, 0, 0], t: PAT.plate }),
    B(0.38, 0.045, 0.06, 0, 1.00, 0.22, BOLT, { r: [-0.12, 0, 0], t: PAT.plate }),
    B(0.042, 0.27, 0.055, -0.11, 1.13, 0.225, BOLT),
    B(0.042, 0.27, 0.055, -0.036, 1.13, 0.225, BOLT),
    B(0.042, 0.27, 0.055, 0.036, 1.13, 0.225, BOLT),
    B(0.042, 0.27, 0.055, 0.11, 1.13, 0.225, BOLT),
    // Smooth faceless steel head (no `o`) + crested iron helm, brow visor rim & rear neck-lames (o[2] <= 0.06 < 0.20)
    B(0.40, 0.40, 0.38, 0, 1.62, 0, STEEL, { t: PAT.plate, a: 'head' }),
    B(0.48, 0.11, 0.44, 0, 1.62, 0, GUN, { o: [0, 0.22, -0.02], r: [-0.06, 0, 0], t: PAT.plate, a: 'head' }),
    B(0.46, 0.065, 0.32, 0, 1.62, 0, STEEL_HI, { o: [0, 0.16, 0.05], r: [0.16, 0, 0], t: PAT.plate, a: 'head' }),
    B(0.11, 0.18, 0.38, 0, 1.62, 0, RUST, { o: [0, 0.32, -0.06], r: [-0.14, 0, 0], t: PAT.plate, a: 'head' }),
    B(0.06, 0.14, 0.28, 0, 1.62, 0, COPPER, { o: [0, 0.40, -0.10], r: [-0.22, 0, 0], t: PAT.plate, a: 'head' }),
    B(0.08, 0.10, 0.12, 0, 1.62, 0, PATINA, { o: [0, 0.24, -0.22], r: [-0.46, 0, 0], t: PAT.plate, a: 'head' }),
    B(0.44, 0.24, 0.08, 0, 1.62, 0, OXIDE, { o: [0, 0.00, -0.21], r: [0.10, 0, 0], t: PAT.plate, a: 'head' }),
    B(0.42, 0.16, 0.08, 0, 1.62, 0, RUST, { o: [0, -0.15, -0.23], r: [0.22, 0, 0], t: PAT.plate, a: 'head' }),
    B(0.08, 0.08, 0.08, 0, 1.62, 0, STEEL_HI, { o: [0, 0.34, 0.04], r: [0.35, 0.78, 0], t: PAT.plate, a: 'head' }),
    // Intricate bolted iron arbalest cross-launcher mounted on armA (shared pivot [-0.46, 1.32, 0], no par)
    B(0.14, 0.14, 0.64, -0.46, 1.32, 0, BOLT, { o: [-0.02, -0.58, 0.32], t: PAT.plate, a: 'armA' }),
    B(0.08, 0.06, 0.48, -0.46, 1.32, 0, COPPER, { o: [-0.02, -0.50, 0.38], t: PAT.plate, a: 'armA' }),
    B(0.10, 0.18, 0.12, -0.46, 1.32, 0, OXIDE, { o: [-0.02, -0.64, 0.04], r: [0.22, 0, 0], t: PAT.plate, a: 'armA' }),
    B(0.16, 0.055, 0.055, -0.46, 1.32, 0, STEEL, { o: [-0.02, -0.58, 0.66], r: [0.24, 0, 0], t: PAT.plate, a: 'armA' }),
    B(0.36, 0.06, 0.075, -0.46, 1.32, 0, BOW, { o: [-0.25, -0.56, 0.50], r: [0, 0.34, 0], t: PAT.plate, a: 'armA' }),
    B(0.36, 0.06, 0.075, -0.46, 1.32, 0, BOW, { o: [0.21, -0.56, 0.50], r: [0, -0.34, 0], t: PAT.plate, a: 'armA' }),
    B(0.16, 0.05, 0.06, -0.46, 1.32, 0, STEEL_HI, { o: [-0.44, -0.56, 0.42], r: [0, 0.72, 0], t: PAT.plate, a: 'armA' }),
    B(0.16, 0.05, 0.06, -0.46, 1.32, 0, STEEL_HI, { o: [0.40, -0.56, 0.42], r: [0, -0.72, 0], t: PAT.plate, a: 'armA' }),
    B(0.38, 0.026, 0.048, -0.46, 1.32, 0, GUN, { o: [-0.26, -0.54, 0.28], r: [0, -0.42, 0], a: 'armA' }),
    B(0.38, 0.026, 0.048, -0.46, 1.32, 0, GUN, { o: [0.22, -0.54, 0.28], r: [0, 0.42, 0], a: 'armA' }),
    B(0.06, 0.12, 0.12, -0.46, 1.32, 0, COPPER, { o: [-0.11, -0.56, 0.20], r: [0.785, 0, 0], t: PAT.plate, a: 'armA' }),
    B(0.05, 0.05, 0.52, -0.46, 1.32, 0, PATINA, { o: [-0.02, -0.50, 0.54], a: 'armA' }),
    B(0.095, 0.095, 0.095, -0.46, 1.32, 0, STEEL_HI, { o: [-0.02, -0.50, 0.81], r: [0, 0.78, 0], t: PAT.plate, a: 'armA' }),
    // Heavy bolted spiked iron ram-buckler on off-hand armB (shared pivot [0.46, 1.32, 0], no par)
    B(0.10, 0.42, 0.34, 0.46, 1.32, 0, OXIDE, { o: [0.14, -0.50, 0.06], r: [0, 0.12, 0], t: PAT.plate, a: 'armB' }),
    B(0.06, 0.30, 0.24, 0.46, 1.32, 0, RUST, { o: [0.18, -0.50, 0.06], r: [0, 0.12, 0], t: PAT.plate, a: 'armB' }),
    B(0.08, 0.14, 0.28, 0.46, 1.32, 0, STEEL, { o: [0.15, -0.29, 0.08], r: [0.26, 0.12, -0.22], t: PAT.plate, a: 'armB' }),
    B(0.08, 0.14, 0.28, 0.46, 1.32, 0, STEEL, { o: [0.15, -0.71, 0.08], r: [-0.26, 0.12, 0.22], t: PAT.plate, a: 'armB' }),
    B(0.11, 0.11, 0.11, 0.46, 1.32, 0, COPPER, { o: [0.21, -0.50, 0.06], r: [0.78, 0, 0], t: PAT.plate, a: 'armB' }),
    B(0.14, 0.055, 0.055, 0.46, 1.32, 0, STEEL_HI, { o: [0.25, -0.42, 0.14], r: [0, -0.35, 0.18], t: PAT.plate, a: 'armB' }),
    B(0.14, 0.055, 0.055, 0.46, 1.32, 0, STEEL_HI, { o: [0.25, -0.58, 0.14], r: [0, -0.35, -0.18], t: PAT.plate, a: 'armB' }),
    ...sym([
      // Twin angled steam-boiler exhaust chimneys, copper caps & curved shoulder steam pipes
      B(0.10, 0.28, 0.10, -0.15, 1.46, -0.28, GUN, { r: [-0.14, 0, 0.12], t: PAT.masonry }),
      B(0.135, 0.055, 0.135, -0.17, 1.60, -0.30, COPPER, { r: [-0.14, 0, 0.12], t: PAT.plate }),
      B(0.06, 0.22, 0.06, -0.26, 1.34, -0.22, COPPER, { r: [0.34, 0, 0.48], t: PAT.plate }),
      B(0.055, 0.18, 0.055, -0.28, 1.04, -0.24, STEEL, { r: [-0.28, 0, 0.32], t: PAT.plate }),
      // Angled pectoral armor lames, flank rib-plates & 3-tier layered hip tassets
      B(0.24, 0.18, 0.08, -0.20, 1.28, 0.20, STEEL, { r: [0.12, -0.22, 0.14], t: PAT.plate }),
      B(0.12, 0.36, 0.30, -0.34, 1.08, 0.0, OXIDE, { r: [0, 0, 0.16], t: PAT.plate }),
      B(0.24, 0.20, 0.36, -0.27, 0.76, 0.02, STEEL, { r: [0, 0, 0.16], t: PAT.plate }),
      B(0.21, 0.16, 0.31, -0.30, 0.63, 0.02, RUST, { r: [0, 0, 0.22], t: PAT.plate }),
      B(0.18, 0.12, 0.25, -0.32, 0.52, 0.02, PATINA, { r: [0, 0, 0.28], t: PAT.plate }),
      // Helm ear-bolts, cheek plates & rivet studs (a: 'head', o[2] <= 0.0 < 0.20)
      B(0.075, 0.12, 0.12, 0, 1.62, 0, COPPER, { o: [-0.22, 0.02, -0.02], t: PAT.plate, a: 'head' }),
      B(0.065, 0.22, 0.16, 0, 1.62, 0, GUN, { o: [-0.20, -0.06, -0.04], r: [0.12, 0.16, 0.10], t: PAT.plate, a: 'head' }),
      B(0.055, 0.09, 0.09, 0, 1.62, 0, STEEL_HI, { o: [-0.21, 0.18, -0.06], r: [0, 0, 0.34], t: PAT.plate, a: 'head' }),
      // 3-tier riveted spiked pauldrons & piston-braced heavy arms (shared pivot, no par)
      B(0.32, 0.16, 0.36, -0.46, 1.32, 0, PATINA, { o: [-0.04, 0.06, 0], r: [0, 0, 0.26], t: PAT.plate, a: 'armA' }),
      B(0.28, 0.12, 0.32, -0.46, 1.32, 0, STEEL, { o: [-0.08, -0.05, 0], r: [0, 0, 0.18], t: PAT.plate, a: 'armA' }),
      B(0.24, 0.10, 0.26, -0.46, 1.32, 0, OXIDE, { o: [-0.10, -0.14, 0], r: [0, 0, 0.12], t: PAT.plate, a: 'armA' }),
      B(0.07, 0.15, 0.07, -0.46, 1.32, 0, STEEL_HI, { o: [-0.16, 0.17, 0], r: [0, 0.78, 0.36], t: PAT.plate, a: 'armA' }),
      B(0.055, 0.10, 0.055, -0.46, 1.32, 0, COPPER, { o: [-0.20, 0.04, 0.06], r: [0.22, 0.4, 0.65], t: PAT.plate, a: 'armA' }),
      B(0.20, 0.36, 0.20, -0.46, 1.32, 0, GUN, { o: [0, -0.22, 0], t: PAT.masonry, a: 'armA' }),
      B(0.055, 0.26, 0.055, -0.46, 1.32, 0, COPPER, { o: [-0.11, -0.28, -0.05], r: [-0.12, 0, 0.12], t: PAT.plate, a: 'armA' }),
      B(0.18, 0.13, 0.14, -0.46, 1.32, 0, STEEL, { o: [-0.04, -0.38, -0.07], r: [0.24, 0, 0.18], t: PAT.plate, a: 'armA' }),
      B(0.055, 0.11, 0.055, -0.46, 1.32, 0, STEEL_HI, { o: [-0.11, -0.40, -0.11], r: [-0.48, 0, 0.42], a: 'armA' }),
      B(0.24, 0.34, 0.25, -0.46, 1.32, 0, RUST, { o: [0, -0.52, 0.04], t: PAT.plate, a: 'armA' }),
      B(0.26, 0.08, 0.27, -0.46, 1.32, 0, COPPER, { o: [0, -0.44, 0.04], r: [0.06, 0, 0.08], t: PAT.plate, a: 'armA' }),
      B(0.22, 0.11, 0.22, -0.46, 1.32, 0, GUN, { o: [0, -0.68, 0.06], t: PAT.plate, a: 'armA' }),
      // Banded armored greaves with beveled knee-cops, leg pistons & iron sabatons grounded at y = 0 (no par)
      B(0.24, 0.34, 0.24, -0.20, 0.72, 0, GUN, { o: [0, -0.17, 0], t: PAT.plate, a: 'legA' }),
      B(0.10, 0.24, 0.18, -0.20, 0.72, 0, RUST, { o: [-0.11, -0.18, 0], r: [0, 0, 0.12], t: PAT.plate, a: 'legA' }),
      B(0.055, 0.26, 0.055, -0.20, 0.72, 0, COPPER, { o: [-0.12, -0.34, -0.07], r: [0.14, 0, 0.10], t: PAT.plate, a: 'legA' }),
      B(0.22, 0.14, 0.16, -0.20, 0.72, 0, PATINA, { o: [0, -0.35, 0.08], r: [-0.18, 0, 0], t: PAT.plate, a: 'legA' }),
      B(0.12, 0.10, 0.08, -0.20, 0.72, 0, STEEL_HI, { o: [0, -0.33, 0.14], r: [-0.28, 0, 0.785], t: PAT.plate, a: 'legA' }),
      B(0.25, 0.30, 0.26, -0.20, 0.72, 0, STEEL, { o: [0, -0.51, 0], t: PAT.plate, a: 'legA' }),
      B(0.11, 0.22, 0.08, -0.20, 0.72, 0, OXIDE, { o: [0, -0.52, 0.12], r: [0.10, 0, 0], t: PAT.plate, a: 'legA' }),
      B(0.26, 0.07, 0.27, -0.20, 0.72, 0, COPPER, { o: [0, -0.58, 0], r: [0.06, 0, 0.06], t: PAT.plate, a: 'legA' }),
      B(0.28, 0.12, 0.34, -0.20, 0.72, 0, GUN, { o: [0, -0.66, 0.05], t: PAT.plate, a: 'legA' }),
      B(0.20, 0.085, 0.14, -0.20, 0.72, 0, STEEL_HI, { o: [0, -0.675, 0.21], r: [0.16, 0, 0], t: PAT.plate, a: 'legA' }),
      B(0.08, 0.07, 0.10, -0.20, 0.72, 0, OXIDE, { o: [0, -0.67, -0.14], r: [-0.20, 0, 0], t: PAT.plate, a: 'legA' }),
    ]),
  ];
}

// ---- 16. Paroha (sproutling, hw=0.25, h=0.6, FACELESS: no par, no s[2]=0.04, no 0xffe06a) ----
function sproutling(): Part[] {
  const SPROUT = 0x64d252, LIME = 0x86e86c, LEAF = 0x3c8a32, STEM = 0xaaf28c;
  const BARK = 0x664628, BARK_HI = 0x7c5834, ROOT = 0x462e18, THORN = 0x3c2214;
  return [
    // Nimble twisted-bark acorn-bodice sprite with overlapping sepal collar & spine thorns
    B(0.24, 0.20, 0.20, 0, 0.30, 0, BARK, { t: PAT.streaks }),
    B(0.23, 0.15, 0.22, 0, 0.35, 0, SPROUT, { t: PAT.blotches }),
    B(0.26, 0.075, 0.23, 0, 0.23, 0, ROOT, { t: PAT.streaks }),
    B(0.22, 0.06, 0.18, 0, 0.21, 0, BARK_HI, { r: [0, 0.785, 0], t: PAT.streaks }),
    B(0.22, 0.05, 0.13, 0, 0.40, 0.10, LEAF, { r: [0.38, 0, 0], t: PAT.blotches }),
    B(0.16, 0.05, 0.10, 0, 0.37, 0.12, LIME, { r: [0.58, 0, 0], t: PAT.blotches }),
    B(0.22, 0.05, 0.13, 0, 0.40, -0.10, LEAF, { r: [-0.38, 0, 0], t: PAT.blotches }),
    B(0.16, 0.05, 0.10, 0, 0.36, -0.12, LIME, { r: [-0.56, 0, 0], t: PAT.blotches }),
    B(0.12, 0.10, 0.055, 0, 0.23, 0.12, LEAF, { r: [-0.26, 0, 0], t: PAT.blotches }),
    B(0.042, 0.09, 0.05, 0, 0.38, -0.11, THORN, { r: [-0.58, 0, 0] }),
    B(0.042, 0.095, 0.05, 0, 0.32, -0.12, THORN, { r: [-0.68, 0, 0] }),
    B(0.038, 0.085, 0.05, 0, 0.26, -0.12, THORN, { r: [-0.78, 0, 0] }),
    B(0.036, 0.075, 0.05, 0, 0.20, -0.11, THORN, { r: [-0.86, 0, 0] }),
    B(0.05, 0.18, 0.055, 0, 0.26, -0.13, LEAF, { o: [0, -0.09, 0], t: PAT.streaks, a: 'tendril', ap: 0.5 }),
    // Smooth faceless green head (no `o`) + curved shoot stem, unfurling bud & rear leaf crest (o[2] <= 0.02 < 0.11)
    B(0.22, 0.20, 0.20, 0, 0.50, 0, SPROUT, { t: PAT.blotches, a: 'head' }),
    B(0.25, 0.05, 0.22, 0, 0.50, 0, LEAF, { o: [0, 0.10, -0.02], r: [-0.08, 0, 0], t: PAT.blotches, a: 'head' }),
    B(0.065, 0.10, 0.065, 0, 0.50, 0, LEAF, { o: [0, 0.135, -0.015], r: [-0.16, 0, 0], a: 'head' }),
    B(0.055, 0.09, 0.055, 0, 0.50, 0, LIME, { o: [0, 0.205, -0.025], r: [-0.06, 0.4, 0], a: 'head' }),
    B(0.085, 0.10, 0.085, 0, 0.50, 0, STEM, { o: [0, 0.265, -0.02], r: [0.14, 0.785, 0], a: 'head' }),
    B(0.055, 0.075, 0.055, 0, 0.50, 0, LIME, { o: [0, 0.30, -0.01], r: [0.34, 0.35, 0], a: 'head' }),
    B(0.16, 0.11, 0.06, 0, 0.50, 0, LEAF, { o: [0, 0.085, -0.105], r: [-0.52, 0, 0], t: PAT.blotches, a: 'head' }),
    B(0.12, 0.09, 0.055, 0, 0.50, 0, LIME, { o: [0, 0.145, -0.125], r: [-0.72, 0, 0], t: PAT.blotches, a: 'head' }),
    B(0.12, 0.08, 0.055, 0, 0.50, 0, BARK, { o: [0, -0.04, -0.105], r: [0.18, 0, 0], t: PAT.streaks, a: 'head' }),
    B(0.045, 0.09, 0.05, 0, 0.50, 0, THORN, { o: [0, 0.05, -0.125], r: [-0.66, 0, 0], a: 'head' }),
    ...sym([
      // Overlapping side sepal leaves, bark chest-ribs & mossy waist tendrils
      B(0.13, 0.05, 0.19, -0.13, 0.40, 0, LIME, { r: [0, 0, 0.42], t: PAT.blotches }),
      B(0.11, 0.048, 0.15, -0.15, 0.36, -0.01, LEAF, { r: [-0.14, 0, 0.62], t: PAT.blotches }),
      B(0.07, 0.14, 0.07, -0.11, 0.32, 0.09, BARK_HI, { r: [0.12, -0.26, 0.22], t: PAT.streaks }),
      B(0.09, 0.065, 0.12, -0.13, 0.23, 0.02, ROOT, { r: [0, -0.18, 0.26], t: PAT.streaks }),
      B(0.08, 0.055, 0.08, -0.10, 0.26, 0.09, SPROUT, { r: [-0.22, -0.24, 0.30], t: PAT.blotches }),
      B(0.05, 0.14, 0.055, -0.12, 0.24, -0.08, LEAF, { o: [0, -0.06, 0], r: [-0.25, 0, 0.22], a: 'tendril', ap: 0.9 }),
      B(0.045, 0.12, 0.05, -0.14, 0.22, 0.04, LIME, { o: [0, -0.055, 0], r: [0.16, 0, 0.28], a: 'tendril', ap: 2.2 }),
      // Multi-segment curved top leaf fronds & temple sepals (a: 'head', o[2] <= 0.0 < 0.11)
      B(0.16, 0.05, 0.095, 0, 0.50, 0, LIME, { o: [-0.095, 0.19, -0.02], r: [-0.18, 0.16, 0.68], t: PAT.blotches, a: 'head' }),
      B(0.13, 0.048, 0.085, 0, 0.50, 0, STEM, { o: [-0.19, 0.23, -0.035], r: [-0.22, 0.18, 0.32], t: PAT.blotches, a: 'head' }),
      B(0.085, 0.045, 0.065, 0, 0.50, 0, LIME, { o: [-0.265, 0.235, -0.045], r: [-0.24, 0.22, -0.08], a: 'head' }),
      B(0.11, 0.045, 0.075, 0, 0.50, 0, LEAF, { o: [-0.085, 0.135, -0.05], r: [-0.34, 0.28, 0.48], t: PAT.blotches, a: 'head' }),
      B(0.08, 0.045, 0.06, 0, 0.50, 0, SPROUT, { o: [-0.16, 0.145, -0.075], r: [-0.40, 0.34, 0.18], a: 'head' }),
      B(0.09, 0.048, 0.08, 0, 0.50, 0, LEAF, { o: [-0.12, 0.06, -0.04], r: [0, 0.18, 0.56], t: PAT.blotches, a: 'head' }),
      B(0.08, 0.048, 0.07, 0, 0.50, 0, LIME, { o: [-0.11, -0.07, -0.03], r: [0.14, 0.22, 0.42], t: PAT.blotches, a: 'head' }),
      B(0.038, 0.08, 0.048, 0, 0.50, 0, THORN, { o: [-0.10, 0.09, -0.09], r: [-0.46, 0, 0.50], a: 'head' }),
      // Gnarled bark arms with leaf-blade cuffs, thorns & briar tips (shared pivot, no par)
      B(0.075, 0.14, 0.075, -0.16, 0.37, 0, BARK, { o: [0, -0.065, 0], t: PAT.streaks, a: 'armA' }),
      B(0.10, 0.055, 0.10, -0.16, 0.37, 0, LEAF, { o: [-0.01, -0.025, 0], r: [0, 0, 0.26], t: PAT.blotches, a: 'armA' }),
      B(0.068, 0.12, 0.068, -0.16, 0.37, 0, BARK_HI, { o: [-0.005, -0.16, 0.015], r: [-0.18, 0, 0.06], t: PAT.streaks, a: 'armA' }),
      B(0.095, 0.05, 0.065, -0.16, 0.37, 0, LIME, { o: [-0.058, -0.115, 0], r: [0, 0, 0.56], a: 'armA' }),
      B(0.08, 0.048, 0.06, -0.16, 0.37, 0, LEAF, { o: [-0.055, -0.175, -0.01], r: [-0.18, 0, 0.68], a: 'armA' }),
      B(0.036, 0.075, 0.048, -0.16, 0.37, 0, THORN, { o: [-0.045, -0.09, -0.02], r: [-0.22, 0, 0.78], a: 'armA' }),
      B(0.034, 0.07, 0.048, -0.16, 0.37, 0, THORN, { o: [-0.042, -0.17, 0.02], r: [0.20, 0, 0.84], a: 'armA' }),
      B(0.085, 0.045, 0.085, -0.16, 0.37, 0, SPROUT, { o: [-0.005, -0.205, 0.02], r: [-0.20, 0, 0.14], a: 'armA' }),
      B(0.032, 0.075, 0.048, -0.16, 0.37, 0, BARK_HI, { o: [-0.024, -0.245, 0.03], r: [-0.26, 0, 0.20], a: 'armA' }),
      B(0.032, 0.085, 0.048, -0.16, 0.37, 0, THORN, { o: [0.0, -0.252, 0.04], r: [-0.30, 0, 0], a: 'armA' }),
      B(0.03, 0.07, 0.048, -0.16, 0.37, 0, BARK_HI, { o: [0.024, -0.24, 0.03], r: [-0.24, 0, -0.20], a: 'armA' }),
      // Gnarled root-legs with bark knee knots & splayed root-toes grounded at y = 0 (no par)
      B(0.085, 0.13, 0.085, -0.08, 0.22, 0, BARK, { o: [0, -0.06, 0], t: PAT.streaks, a: 'legA' }),
      B(0.095, 0.05, 0.095, -0.08, 0.22, 0, LEAF, { o: [-0.01, -0.04, 0], r: [0.10, 0, 0.18], a: 'legA' }),
      B(0.075, 0.06, 0.06, -0.08, 0.22, 0, BARK_HI, { o: [0, -0.11, 0.035], r: [0.22, 0, 0], a: 'legA' }),
      B(0.06, 0.042, 0.052, -0.08, 0.22, 0, LIME, { o: [-0.045, -0.105, 0.015], r: [0.12, 0, 0.56], a: 'legA' }),
      B(0.075, 0.11, 0.075, -0.08, 0.22, 0, ROOT, { o: [0, -0.155, 0], t: PAT.streaks, a: 'legA' }),
      B(0.10, 0.05, 0.13, -0.08, 0.22, 0, ROOT, { o: [0, -0.195, 0.03], a: 'legA' }),
      B(0.042, 0.044, 0.095, -0.08, 0.22, 0, BARK_HI, { o: [-0.042, -0.198, 0.075], r: [0, 0.36, 0], a: 'legA' }),
      B(0.042, 0.044, 0.095, -0.08, 0.22, 0, BARK, { o: [0.034, -0.198, 0.075], r: [0, -0.28, 0], a: 'legA' }),
      B(0.038, 0.042, 0.075, -0.08, 0.22, 0, ROOT, { o: [0, -0.199, -0.045], r: [0, 0.14, 0], a: 'legA' }),
      B(0.04, 0.04, 0.05, -0.08, 0.22, 0, SPROUT, { o: [-0.035, -0.17, 0.01], r: [0.18, 0, 0.38], a: 'legA' }),
    ]),
  ];
}

// ---- 17. Kīta (dune_mite, hw=0.3, h=0.4) ----
function duneMite(): Part[] {
  const GOLD = 0xd6b058, BRONZE = 0x9c7432, SUN = 0xf2d486, UMBER = 0x5c401a;
  const BELLY = 0x785624, STING = 0x361e12, VENOM = 0xd86220, EYE = 0xff8826;
  return [
    // Armored golden-bronze scarab-scorpion body with 5 overlapping beveled shell plates & sun-gold dorsal keel
    B(0.40, 0.16, 0.56, 0, 0.20, 0, BELLY, { t: PAT.chitin }),
    B(0.32, 0.06, 0.44, 0, 0.125, 0.02, UMBER, { r: [0.06, 0, 0], t: PAT.plate }),
    B(0.42, 0.10, 0.18, 0, 0.285, 0.24, SUN, { r: [0.24, 0, 0], t: PAT.chitin }),
    B(0.14, 0.05, 0.15, 0, 0.34, 0.24, GOLD, { r: [0.24, 0, 0], t: PAT.plate }),
    B(0.46, 0.115, 0.20, 0, 0.32, 0.09, GOLD, { r: [0.14, 0, 0], t: PAT.chitin }),
    B(0.16, 0.055, 0.18, 0, 0.385, 0.09, SUN, { r: [0.14, 0, 0], t: PAT.plate }),
    B(0.47, 0.12, 0.22, 0, 0.335, -0.07, BRONZE, { r: [0.04, 0, 0], t: PAT.chitin }),
    B(0.16, 0.055, 0.19, 0, 0.40, -0.07, GOLD, { r: [0.04, 0, 0], t: PAT.plate }),
    B(0.40, 0.11, 0.20, 0, 0.295, -0.22, BRONZE, { r: [-0.16, 0, 0], t: PAT.chitin }),
    B(0.13, 0.05, 0.17, 0, 0.35, -0.23, SUN, { r: [-0.20, 0, 0], t: PAT.plate }),
    B(0.28, 0.09, 0.14, 0, 0.24, -0.33, UMBER, { r: [-0.34, 0, 0], t: PAT.chitin }),
    B(0.38, 0.036, 0.05, 0, 0.31, 0.17, UMBER, { r: [0.16, 0, 0], t: PAT.plate }),
    B(0.40, 0.036, 0.05, 0, 0.325, 0.01, UMBER, { r: [0.06, 0, 0], t: PAT.plate }),
    B(0.34, 0.036, 0.05, 0, 0.295, -0.15, UMBER, { r: [-0.12, 0, 0], t: PAT.plate }),
    // Scarab head with brow visor, forehead crest & curved 2-segment nasal horn
    B(0.28, 0.14, 0.19, 0, 0.22, 0.30, mixCol(GOLD, BRONZE, 0.38), { o: [0, 0.02, 0.05], r: [0.18, 0, 0], t: PAT.chitin, a: 'head', n: 'head' }),
    B(0.25, 0.055, 0.14, 0, 0, 0, SUN, { o: [0, 0.088, 0.06], r: [0.24, 0, 0], t: PAT.plate, par: 'head' }),
    B(0.08, 0.095, 0.08, 0, 0, 0, SUN, { o: [0, 0.105, 0.105], r: [0.46, 0, 0], t: PAT.plate, par: 'head' }),
    B(0.048, 0.085, 0.048, 0, 0, 0, STING, { o: [0, 0.165, 0.152], r: [0.14, 0, 0], par: 'head' }),
    B(0.18, 0.048, 0.10, 0, 0, 0, UMBER, { o: [0, -0.045, 0.11], r: [0.22, 0, 0], t: PAT.plate, par: 'head' }),
    B(0.10, 0.04, 0.06, 0, 0, 0, GOLD, { o: [0, 0.05, 0.14], r: [0.36, 0.785, 0], t: PAT.plate, par: 'head' }),
    // 6-segment arching articulated desert scorpion tail (tail -> tail2) with venom bulb (<= 0.65) & curved stinger
    B(0.12, 0.095, 0.15, 0, 0.25, -0.32, BRONZE, { o: [0, 0.045, -0.075], r: [0.52, 0, 0], t: PAT.chitin, a: 'tail', n: 'tail' }),
    B(0.055, 0.045, 0.11, 0, 0, 0, SUN, { o: [0, 0.085, -0.075], r: [0.52, 0, 0], t: PAT.plate, par: 'tail' }),
    B(0.105, 0.095, 0.14, 0, 0, 0, GOLD, { o: [0, 0.125, -0.125], r: [1.02, 0, 0], t: PAT.chitin, par: 'tail' }),
    B(0.048, 0.042, 0.10, 0, 0, 0, SUN, { o: [0, 0.145, -0.165], r: [1.02, 0, 0], t: PAT.plate, par: 'tail' }),
    B(0.095, 0.09, 0.14, 0, 0, 0, BRONZE, { o: [0, 0.215, -0.155], r: [1.48, 0, 0], t: PAT.chitin, par: 'tail' }),
    B(0.044, 0.038, 0.095, 0, 0, 0, GOLD, { o: [0, 0.225, -0.195], r: [1.48, 0, 0], t: PAT.plate, par: 'tail' }),
    B(0.095, 0.085, 0.13, 0, 0.28, -0.14, GOLD, { o: [0, 0.035, 0.025], r: [0.56, 0, 0], t: PAT.chitin, a: 'tail2', par: 'tail', n: 't2' }),
    B(0.088, 0.08, 0.13, 0, 0, 0, BRONZE, { o: [0, 0.075, 0.095], r: [0.06, 0, 0], t: PAT.chitin, par: 't2' }),
    B(0.075, 0.072, 0.10, 0, 0, 0, UMBER, { o: [0, 0.065, 0.165], r: [-0.34, 0, 0], t: PAT.chitin, par: 't2' }),
    B(0.09, 0.085, 0.10, 0, 0, 0, VENOM, { o: [0, 0.042, 0.225], r: [0.4, 0.78, 0], t: PAT.crystal, e: 0.62, par: 't2' }),
    B(0.098, 0.032, 0.06, 0, 0, 0, GOLD, { o: [0, 0.055, 0.205], r: [-0.32, 0, 0], t: PAT.plate, par: 't2' }),
    B(0.038, 0.038, 0.095, 0, 0, 0, STING, { o: [0, 0.025, 0.29], r: [-0.32, 0, 0], par: 't2' }),
    B(0.026, 0.026, 0.075, 0, 0, 0, STING, { o: [0, -0.012, 0.34], r: [-0.88, 0, 0], par: 't2' }),
    B(0.022, 0.022, 0.028, 0, 0, 0, VENOM, { o: [0, -0.04, 0.365], r: [0.4, 0.4, 0], e: 0.58, par: 't2' }),
    ...sym([
      // Beveled flank carapace skirts & rear flank thorns
      B(0.075, 0.095, 0.20, -0.235, 0.25, 0.14, GOLD, { r: [0.12, -0.10, 0.30], t: PAT.chitin }),
      B(0.075, 0.095, 0.22, -0.24, 0.25, -0.06, BRONZE, { r: [0, 0, 0.28], t: PAT.chitin }),
      B(0.065, 0.085, 0.18, -0.21, 0.23, -0.24, UMBER, { r: [-0.14, 0.16, 0.30], t: PAT.chitin }),
      B(0.048, 0.048, 0.11, -0.16, 0.24, -0.35, STING, { r: [-0.22, 0.34, 0.12] }),
      B(0.045, 0.045, 0.08, -0.18, 0.34, 0.02, SUN, { r: [0, 0, 0.45], t: PAT.plate }),
      // Brow ridge, cheek armor, recessed amber eyes (<= 0.92) & serrated scorpion pincer claws (mandA)
      B(0.07, 0.03, 0.065, 0, 0, 0, UMBER, { o: [-0.095, 0.062, 0.125], r: [0.16, 0, -0.22], par: 'head' }),
      B(0.065, 0.08, 0.12, 0, 0, 0, BRONZE, { o: [-0.15, 0.01, 0.05], r: [0.10, -0.24, 0.24], t: PAT.chitin, par: 'head' }),
      B(0.062, 0.054, 0.025, 0, 0, 0, STING, { o: [-0.095, 0.03, 0.128], par: 'head' }),
      B(0.05, 0.042, 0.035, 0, 0, 0, EYE, { o: [-0.095, 0.03, 0.136], e: 0.90, par: 'head' }),
      B(0.024, 0.024, 0.024, 0, 0, 0, EYE, { o: [-0.132, 0.04, 0.11], e: 0.72, par: 'head' }),
      B(0.06, 0.062, 0.17, -0.09, -0.03, 0.11, 0x4a3016, { o: [-0.045, 0, 0.095], r: [0, -0.38, 0], t: PAT.chitin, a: 'mandA', par: 'head', n: 'md' }),
      B(0.068, 0.068, 0.07, 0, 0, 0, SUN, { o: [-0.075, 0.015, 0.155], r: [0, -0.18, 0.22], t: PAT.plate, par: 'md' }),
      B(0.072, 0.068, 0.13, 0, 0, 0, GOLD, { o: [-0.02, 0, 0.195], r: [0, 0.42, 0], t: PAT.plate, par: 'md' }),
      B(0.038, 0.044, 0.11, 0, 0, 0, STING, { o: [-0.045, 0, 0.275], r: [0, 0.22, 0], par: 'md' }),
      B(0.036, 0.042, 0.10, 0, 0, 0, STING, { o: [0.028, 0, 0.235], r: [0, 0.92, 0], par: 'md' }),
      B(0.024, 0.03, 0.04, 0, 0, 0, SUN, { o: [-0.022, 0, 0.255], r: [0, 0.95, 0], par: 'md' }),
      B(0.024, 0.03, 0.04, 0, 0, 0, SUN, { o: [0.006, 0, 0.225], r: [0, 0.95, 0], par: 'md' }),
      B(0.028, 0.028, 0.075, 0, 0, 0, BRONZE, { o: [0.03, -0.015, 0.125], r: [0.22, 0.56, 0], par: 'md' }),
      B(0.042, 0.042, 0.065, 0, 0, 0, UMBER, { o: [-0.068, -0.01, 0.11], r: [0, -0.42, 0.35], par: 'md' }),
    ]),
    // 6 sculpted skittering desert legs grounded at y = 0 (42 parts)
    ...crawlLegs(0.19, 0.19, [0.18, -0.02, -0.22], [0.32, 0, -0.32], 0.19, 0.42, 0.06, 0.28, 0.05, BRONZE, UMBER, 0.95, GOLD),
  ];
}

export const LIVING_MODELS: Record<string, Part[]> = {
  woolback: woolback(),
  gobblet: gobblet(),
  burrowhog: burrowhog(),
  dune_skipper: duneSkipper(),
  glimmerfin: glimmerfin(),
  gloomshade: gloomshade(),
  thornling: thornling(),
  gelcap: gelcap(),
  bog_lurker: bogLurker(),
  frost_stalker: frostStalker(),
  cinder_wisp: cinderWisp(),
  stonegnawer: stonegnawer(),
  cave_skitter: caveSkitter(),
  crag_bat: cragBat(),
  rustbound: rustbound(),
  sproutling: sproutling(),
  dune_mite: duneMite(),
};
