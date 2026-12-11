// Projectiles as drawn: vivid multi-part 3D faceted constructs for every boss, mob, and player shot
// (arrows, magic bolts, moonblades, prism spears, lightning lances, magma meteors, spore pods, rune orbs,
// briar spears, wire nets), all instanced inside the shared BoxBatch with zero per-frame heap allocations.
import * as THREE from 'three';
import { PROJECTILES, type ProjDef } from '../data/mobs';
import type { World } from '../world/world';
import type { BoxBatch } from './batches';

export class ProjView {
  active = false; id = 0; def!: ProjDef; x = 0; y = 0; z = 0; vx = 0; vy = 0; vz = 0;
  px = 0; py = 0; pz = 0;   // previous tick position, for interpolation
  /** Flown by the client itself: seconds of life left, and for a shooter's stand-in the `seq` of its `fire` (0 for a real one). */
  life = 0; ghost = 0;
  /** The share of its kind's gravity it falls by (`r1`). */
  grav = 1;
}

// Preallocated math scratchpads (strictly zero heap allocations per frame)
const mBase = new THREE.Matrix4(), mLocal = new THREE.Matrix4(), mPart = new THREE.Matrix4(), mSub = new THREE.Matrix4();
const qFlight = new THREE.Quaternion(), qSpin = new THREE.Quaternion(), qPart = new THREE.Quaternion(), qAux = new THREE.Quaternion(), qId = new THREE.Quaternion();
const vPos = new THREE.Vector3(), vDir = new THREE.Vector3(), vSeg = new THREE.Vector3(), vOff = new THREE.Vector3(), vScale = new THREE.Vector3(), vUnit = new THREE.Vector3(1, 1, 1);
const eul = new THREE.Euler();
const AXIS_X = new THREE.Vector3(1, 0, 0), AXIS_Y = new THREE.Vector3(0, 1, 0), AXIS_Z = new THREE.Vector3(0, 0, 1);
const boltX = new Float32Array(5), boltY = new Float32Array(5), boltZ = new Float32Array(5);

// Boss & signature projectile definitions
const P_CAIRN = PROJECTILES.cairnstar;
const P_MOON = PROJECTILES.moonblade;
const P_PRISM = PROJECTILES.prismray;
const P_BOLT = PROJECTILES.lightning;
const P_SPORE = PROJECTILES.sporebomb;
const P_WARDEN = PROJECTILES.wardenorb;
const P_SAND = PROJECTILES.sandball;
const P_ROOT = PROJECTILES.rootspike;

// Player & mob projectile definitions
const P_ARROW = PROJECTILES.arrow;
const P_EMBER = PROJECTILES.ember;
const P_RUST = PROJECTILES.rustbolt;
const P_MOTH = PROJECTILES.mothdust;
const P_AETHER = PROJECTILES.aetherbolt;
const P_HEX = PROJECTILES.hex;
const P_NET = PROJECTILES.net;

const PRISM_COLS = [0x5ef0ff, 0xff68e8, 0xffe26a] as const;
const TAU = Math.PI * 2;
const QTR_PI = Math.PI * 0.25;

const jHash = (n: number): number => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return (s - Math.floor(s)) * 2 - 1;
};

function mixCol(a: number, b: number, t: number): number {
  const ar = (a >> 16) & 255, ag = (a >> 8) & 255, ab = a & 255;
  const br = (b >> 16) & 255, bg = (b >> 8) & 255, bb = b & 255;
  return (((ar + (br - ar) * t) | 0) << 16) | (((ag + (bg - ag) * t) | 0) << 8) | ((ab + (bb - ab) * t) | 0);
}

function emit(
  batch: BoxBatch, base: THREE.Matrix4,
  ox: number, oy: number, oz: number, q: THREE.Quaternion,
  sx: number, sy: number, sz: number,
  col: number, sky: number, blk: number, glow: number, pat = 0,
): void {
  mLocal.compose(vOff.set(ox, oy, oz), q, vScale.set(sx, sy, sz));
  mPart.multiplyMatrices(base, mLocal);
  batch.add(mPart, col, sky, blk, 0, glow, pat, sx, sy, sz);
}

function emitSeg(
  batch: BoxBatch, base: THREE.Matrix4,
  x0: number, y0: number, z0: number, x1: number, y1: number, z1: number,
  th: number, col: number, sky: number, blk: number, glow: number, pat = 0,
): void {
  const dx = x1 - x0, dy = y1 - y0, dz = z1 - z0;
  const len = Math.hypot(dx, dy, dz) || 1e-4;
  vSeg.set(dx / len, dy / len, dz / len);
  qPart.setFromUnitVectors(AXIS_Z, vSeg);
  emit(batch, base, (x0 + x1) * 0.5, (y0 + y1) * 0.5, (z0 + z1) * 0.5, qPart, th, th, len * 1.08, col, sky, blk, glow, pat);
}

export function renderProjs(batch: BoxBatch, list: readonly ProjView[], w: World, alpha: number, time = 0): void {
  for (const p of list) {
    if (!p.active) continue;
    const d = p.def, s = d.size;
    // Lit from where it was a tick ago: that cell is always open air, the one ahead may be solid
    const l = w.getLight(Math.floor(p.px), Math.floor(p.py), Math.floor(p.pz));
    const sky = (l >> 4) / 15, blk = (l & 15) / 15;
    vPos.set(p.px + (p.x - p.px) * alpha, p.py + (p.y - p.py) * alpha, p.pz + (p.z - p.pz) * alpha);
    vDir.set(p.vx, p.vy, p.vz);
    if (vDir.lengthSq() > 1e-8) vDir.normalize(); else vDir.set(0, 0, 1);
    qFlight.setFromUnitVectors(AXIS_Z, vDir);

    // ---- 1. CAIRNSTAR: Nihān / Sūryānt / Astral Chakram Starburst (10 boxes) --------------------
    if (d === P_CAIRN) {
      const a = time * 9.5 + p.id * 1.37;
      qSpin.setFromEuler(eul.set(a * 0.72, a, a * 0.45));
      mBase.compose(vPos, qSpin, vUnit);
      const len = s * 3.25, th = s * 0.34;
      // 3-axis faceted solar starburst spikes
      emit(batch, mBase, 0, 0, 0, qId, len, th, th, 0xffd47a, sky, blk, 1.18, 8);
      emit(batch, mBase, 0, 0, 0, qId, th, len, th, 0xffbc50, sky, blk, 1.18, 8);
      emit(batch, mBase, 0, 0, 0, qId, th, th, len, 0xffe89c, sky, blk, 1.22, 8);
      // Pulsing white-gold octahedral heart
      const core = s * (0.90 + 0.20 * Math.sin(time * 20 + p.id));
      qPart.setFromEuler(eul.set(QTR_PI, QTR_PI, 0));
      emit(batch, mBase, 0, 0, 0, qPart, core, core, core, 0xffffff, sky, blk, 1.36, 8);
      // Counter-rotating 4-segment obsidian & runic-gold astral chakram ring
      qAux.setFromEuler(eul.set(0.62, -a * 1.35, 0.38));
      mSub.compose(vPos, qAux, vUnit);
      const ringR = s * 1.28;
      for (let i = 0; i < 4; i++) {
        const ra = i * Math.PI * 0.5 + QTR_PI;
        qPart.setFromAxisAngle(AXIS_Y, -ra);
        const dark = (i & 1) === 0;
        emit(
          batch, mSub,
          Math.cos(ra) * ringR, 0, Math.sin(ra) * ringR, qPart,
          s * 0.24, s * 0.16, s * 1.28,
          dark ? 0x2b1d18 : 0xffaa34, sky, blk, dark ? 0.35 : 1.24, 10,
        );
      }
      // 2 tapered solar wake shards in flight space
      mBase.compose(vPos, qFlight, vUnit);
      const sw = Math.sin(a * 0.8) * s * 0.26, cw = Math.cos(a * 0.8) * s * 0.26;
      qPart.setFromAxisAngle(AXIS_Z, a);
      emit(batch, mBase, sw, cw, -s * 1.68, qPart, s * 0.30, s * 0.30, s * 0.92, 0xffe27a, sky, blk, 1.20, 8);
      emit(batch, mBase, -sw * 0.7, -cw * 0.7, -s * 2.58, qPart, s * 0.18, s * 0.18, s * 0.78, 0xff8c28, sky, blk, 0.94, 8);
      continue;
    }

    // ---- 2. MOONBLADE: Kuranga / Kālarātri / Dune Chakram / Boomerang Crescent (10 boxes) -------
    if (d === P_MOON) {
      const a = time * 15 + p.id * 1.13;
      // Bank the crescent plane subtly so the sweeping arc reads clearly head-on and from above
      qAux.setFromAxisAngle(AXIS_Z, 0.30 + 0.12 * Math.sin(time * 7 + p.id));
      qSpin.setFromAxisAngle(AXIS_Y, a);
      qAux.multiply(qSpin);
      qSpin.copy(qFlight).multiply(qAux);
      mBase.compose(vPos, qSpin, vUnit);

      // 3-segment curved dark obsidian inner spine (high contrast against glowing outer razor)
      emit(batch, mBase, 0, 0, s * 0.96, qId, s * 1.18, s * 0.22, s * 0.42, 0x1b1526, sky, blk, 0.14, 6);
      qPart.setFromAxisAngle(AXIS_Y, -0.72);
      emit(batch, mBase, -s * 0.92, 0, s * 0.48, qPart, s * 1.08, s * 0.19, s * 0.34, 0x241a34, sky, blk, 0.16, 6);
      qPart.setFromAxisAngle(AXIS_Y, 0.72);
      emit(batch, mBase, s * 0.92, 0, s * 0.48, qPart, s * 1.08, s * 0.19, s * 0.34, 0x241a34, sky, blk, 0.16, 6);

      // 3-segment glowing crimson-violet razor outer arc hugging the spine into sharp cusps
      emit(batch, mBase, 0, 0, s * 1.18, qId, s * 1.32, s * 0.12, s * 0.22, 0xff46b8, sky, blk, 1.32, 8);
      qPart.setFromAxisAngle(AXIS_Y, -0.76);
      emit(batch, mBase, -s * 1.06, 0, s * 0.58, qPart, s * 1.24, s * 0.10, s * 0.18, 0xe25cff, sky, blk, 1.34, 8);
      qPart.setFromAxisAngle(AXIS_Y, 0.76);
      emit(batch, mBase, s * 1.06, 0, s * 0.58, qPart, s * 1.24, s * 0.10, s * 0.18, 0xe25cff, sky, blk, 1.34, 8);

      // Spinning faceted lunar-gold core jewel nestled inside the crescent cusp
      qPart.setFromEuler(eul.set(a * 1.2, QTR_PI, QTR_PI));
      emit(batch, mBase, 0, 0, s * 0.44, qPart, s * 0.44, s * 0.44, s * 0.44, 0xfff2d6, sky, blk, 1.32, 8);

      // 3 tapered crimson-violet wake shards streaming behind in flight space
      mBase.compose(vPos, qFlight, vUnit);
      qPart.setFromAxisAngle(AXIS_Z, a * 0.5);
      emit(batch, mBase, Math.sin(a * 0.7) * s * 0.34, Math.cos(a * 0.7) * s * 0.20, -s * 1.35, qPart, s * 0.34, s * 0.14, s * 1.05, 0xff52c4, sky, blk, 1.22, 8);
      emit(batch, mBase, -Math.sin(a * 0.7 + 1.1) * s * 0.40, Math.sin(a * 0.5) * s * 0.22, -s * 2.25, qPart, s * 0.24, s * 0.11, s * 0.90, 0xc254f6, sky, blk, 1.05, 8);
      emit(batch, mBase, Math.cos(a * 0.6) * s * 0.22, -Math.sin(a * 0.6) * s * 0.16, -s * 3.12, qPart, s * 0.15, s * 0.09, s * 0.72, 0x6e269e, sky, blk, 0.85, 8);
      continue;
    }

    // ---- 3. PRISMRAY: Ratan / Marīci / Prism Crossbow / Void Harpoon / Rail-Lance (10 boxes) ----
    if (d === P_PRISM) {
      mBase.compose(vPos, qFlight, vUnit);
      const spin = time * 12.5 + p.id * 1.71;
      // Razor white-hot crystalline core lance shaft
      emit(batch, mBase, 0, 0, 0, qId, s * 0.28, s * 0.28, s * 4.15, 0xffffff, sky, blk, 1.38, 8);
      // Faceted prism spearhead diamond + dark royal-indigo framing collar
      qPart.setFromAxisAngle(AXIS_Z, QTR_PI + spin * 0.6);
      emit(batch, mBase, 0, 0, s * 1.82, qPart, s * 0.50, s * 0.50, s * 0.96, 0xf8b4ff, sky, blk, 1.26, 8);
      qPart.setFromAxisAngle(AXIS_Z, QTR_PI - spin * 0.4);
      emit(batch, mBase, 0, 0, s * 1.08, qPart, s * 0.58, s * 0.58, s * 0.28, 0x221b3d, sky, blk, 0.22, 6);
      // 3 spinning angled chromatic prism fins
      for (let i = 0; i < 3; i++) {
        const an = spin + (i / 3) * TAU;
        const r = s * 0.50;
        qSpin.setFromAxisAngle(AXIS_Z, an);
        qPart.setFromAxisAngle(AXIS_X, 0.28);
        qSpin.multiply(qPart);
        emit(batch, mBase, Math.cos(an) * r, Math.sin(an) * r, -s * 0.35, qSpin, s * 0.14, s * 0.72, s * 1.62, PRISM_COLS[i], sky, blk, 1.20, 8);
      }
      // 3 counter-orbiting chromatic crystal shards spiraling around the shaft
      for (let i = 0; i < 3; i++) {
        const an = -spin * 0.85 + (i / 3) * TAU + 0.5;
        const r = s * 0.88;
        const oz = -s * 0.10 + Math.sin(spin * 0.6 + i * 2.1) * s * 0.65;
        qPart.setFromEuler(eul.set(spin + i, an, QTR_PI));
        emit(batch, mBase, Math.cos(an) * r, Math.sin(an) * r, oz, qPart, s * 0.26, s * 0.26, s * 0.54, PRISM_COLS[(i + 1) % 3], sky, blk, 1.28, 8);
      }
      // Tapered prismatic wake tail
      qPart.setFromAxisAngle(AXIS_Z, spin * 0.5);
      emit(batch, mBase, 0, 0, -s * 2.48, qPart, s * 0.18, s * 0.18, s * 1.38, 0x78e8ff, sky, blk, 1.12, 8);
      continue;
    }

    // ---- 4. LIGHTNING: Jīmūt / Vāyuha / Tempest Focus Forked Lightning Lance (10 boxes) ---------
    if (d === P_BOLT) {
      mBase.compose(vPos, qFlight, vUnit);
      const tick = Math.floor(time * 26) + p.id * 31;
      boltZ[0] = -s * 2.35; boltZ[1] = -s * 1.18; boltZ[2] = 0; boltZ[3] = s * 1.18; boltZ[4] = s * 2.30;
      boltX[0] = jHash(tick * 5 + 1) * s * 0.42; boltY[0] = jHash(tick * 5 + 2) * s * 0.42;
      boltX[1] = jHash(tick * 5 + 3) * s * 0.60; boltY[1] = jHash(tick * 5 + 4) * s * 0.60;
      boltX[2] = jHash(tick * 5 + 5) * s * 0.58; boltY[2] = jHash(tick * 5 + 6) * s * 0.58;
      boltX[3] = jHash(tick * 5 + 7) * s * 0.52; boltY[3] = jHash(tick * 5 + 8) * s * 0.52;
      boltX[4] = jHash(tick * 5 + 9) * s * 0.18; boltY[4] = jHash(tick * 5 + 10) * s * 0.18;
      // 4-segment jagged incandescent core lance
      for (let i = 0; i < 4; i++) {
        const th = s * (0.28 - i * 0.025);
        emitSeg(batch, mBase, boltX[i], boltY[i], boltZ[i], boltX[i + 1], boltY[i + 1], boltZ[i + 1], th, 0xfff8c8, sky, blk, 1.38, 0);
      }
      // 2 jagged forked side-lightning branches
      const fx1 = (jHash(tick * 5 + 11) >= 0 ? 1 : -1) * s * (0.72 + Math.abs(jHash(tick + 13)) * 0.45);
      const fy1 = jHash(tick * 5 + 15) * s * 0.85;
      emitSeg(batch, mBase, boltX[2], boltY[2], boltZ[2], boltX[2] + fx1, boltY[2] + fy1, boltZ[2] - s * 1.12, s * 0.16, 0x66c4ff, sky, blk, 1.24, 0);
      const fx2 = -fx1 * 0.85;
      const fy2 = jHash(tick * 5 + 19) * s * 0.85;
      emitSeg(batch, mBase, boltX[3], boltY[3], boltZ[3], boltX[3] + fx2, boltY[3] + fy2, boltZ[3] - s * 0.96, s * 0.15, 0x9b7aff, sky, blk, 1.22, 0);
      // 3 crackling rotating energy cuffs along the lance
      const spin = time * 17 + p.id * 1.9;
      qPart.setFromEuler(eul.set(0.22, -0.22, spin));
      emit(batch, mBase, boltX[3] * 0.5, boltY[3] * 0.5, s * 1.02, qPart, s * 0.86, s * 0.18, s * 0.24, 0x62d8ff, sky, blk, 1.24, 10);
      qPart.setFromEuler(eul.set(-0.24, 0.24, -spin * 1.2 + 1.0));
      emit(batch, mBase, boltX[2] * 0.5, boltY[2] * 0.5, 0, qPart, s * 0.20, s * 0.98, s * 0.26, 0x1e2c4e, sky, blk, 0.42, 10);
      qPart.setFromEuler(eul.set(0.20, 0.26, spin * 0.9 + 2.1));
      emit(batch, mBase, boltX[1] * 0.5, boltY[1] * 0.5, -s * 1.12, qPart, s * 0.76, s * 0.16, s * 0.22, 0x9a72ff, sky, blk, 1.20, 10);
      // Incandescent diamond spearhead spark
      qPart.setFromEuler(eul.set(QTR_PI, QTR_PI, spin));
      emit(batch, mBase, boltX[4], boltY[4], boltZ[4], qPart, s * 0.44, s * 0.44, s * 0.62, 0xffffff, sky, blk, 1.40, 8);
      continue;
    }

    // ---- 5. SPOREBOMB: Guhamāt / Spore Vortex Staff Bioluminescent Cluster (9 boxes) ------------
    if (d === P_SPORE) {
      mBase.compose(vPos, qId, vUnit);
      const pulse = 1 + 0.18 * Math.sin(time * 11 + p.id);
      const a = time * 4.5 + p.id * 1.9;
      // Outer veined dark-jade spore carapace + inner blazing mint core
      qPart.setFromEuler(eul.set(a * 0.5, a, 0.2));
      emit(batch, mBase, 0, 0, 0, qPart, s * 1.18 * pulse, s * 1.04 * pulse, s * 1.18 * pulse, 0x1f5c52, sky, blk, 0.68, 4);
      qPart.setFromEuler(eul.set(-a * 0.8 + QTR_PI, a * 0.6 + QTR_PI, QTR_PI));
      emit(batch, mBase, 0, 0, 0, qPart, s * 0.96 * pulse, s * 0.96 * pulse, s * 0.96 * pulse, 0x86ffe2, sky, blk, 1.28, 8);
      // 2 dark chitin calyx braces framing the glowing pod
      qPart.setFromEuler(eul.set(a * 0.5 + 0.4, a, 0));
      emit(batch, mBase, 0, 0, 0, qPart, s * 1.56, s * 0.24, s * 0.34, 0x301b48, sky, blk, 0.18, 12);
      qPart.setFromEuler(eul.set(-a * 0.5 - 0.4, a + 1.57, 0));
      emit(batch, mBase, 0, 0, 0, qPart, s * 1.56, s * 0.24, s * 0.34, 0x3b2256, sky, blk, 0.18, 12);
      // 3 orbiting toxic amethyst crystal satellites
      const oa = time * 8.5 + p.id * 2.1, r = s * 1.22;
      for (let i = 0; i < 3; i++) {
        const th = oa + (i / 3) * TAU;
        qPart.setFromEuler(eul.set(th, th * 1.25, 0.55));
        emit(
          batch, mBase,
          Math.cos(th) * r, Math.sin(th * 1.3 + i) * r * 0.58, Math.sin(th) * r, qPart,
          s * 0.36, s * 0.36, s * 0.72,
          i === 0 ? 0xc264ff : (i === 1 ? 0x8c42e0 : 0x4ae6b8), sky, blk, 1.20, 8,
        );
      }
      // 2 drifting bioluminescent wake motes along -Z
      mBase.compose(vPos, qFlight, vUnit);
      const bob = Math.sin(time * 12 + p.id) * s * 0.26;
      qPart.setFromEuler(eul.set(a, -a, QTR_PI));
      emit(batch, mBase, bob, -bob * 0.6, -s * 1.48, qPart, s * 0.34, s * 0.34, s * 0.42, 0x4ae6b8, sky, blk, 1.15, 8);
      emit(batch, mBase, -bob * 0.8, bob * 0.7, -s * 2.30, qPart, s * 0.22, s * 0.22, s * 0.28, 0xa858f2, sky, blk, 0.96, 8);
      continue;
    }

    // ---- 6. WARDENORB: Kankāl Spectral Runic Reliquary Lantern (9 boxes) ------------------------
    if (d === P_WARDEN) {
      mBase.compose(vPos, qId, vUnit);
      const pulse = 1 + 0.14 * Math.sin(time * 10 + p.id);
      const spin = time * 6.5 + p.id * 1.5;
      // Layered spectral lantern diamond (bright ice core + outer cyan facet)
      qPart.setFromEuler(eul.set(QTR_PI, spin * 0.6, QTR_PI));
      emit(batch, mBase, 0, 0, 0, qPart, s * 0.82 * pulse, s * 1.38 * pulse, s * 0.82 * pulse, 0xd8f6ff, sky, blk, 1.34, 8);
      qPart.setFromEuler(eul.set(QTR_PI, -spin * 0.5 + QTR_PI, QTR_PI));
      emit(batch, mBase, 0, 0, 0, qPart, s * 1.06 * pulse, s * 0.94 * pulse, s * 1.06 * pulse, 0x56beff, sky, blk, 1.10, 8);
      // 4 counter-rotating dark-iron & glowing lumenite gyroscopic rune cage bars
      qPart.setFromEuler(eul.set(0.72, spin, 0.35));
      emit(batch, mBase, 0, 0, 0, qPart, s * 2.32, s * 0.22, s * 0.26, 0x222c40, sky, blk, 0.32, 10);
      qPart.setFromEuler(eul.set(-0.72, -spin * 1.15 + 1.0, -0.35));
      emit(batch, mBase, 0, 0, 0, qPart, s * 2.28, s * 0.20, s * 0.24, 0x62c4ff, sky, blk, 1.18, 10);
      qPart.setFromEuler(eul.set(0.25, spin * 0.85, -0.78));
      emit(batch, mBase, 0, 0, 0, qPart, s * 0.22, s * 2.22, s * 0.24, 0xb8eeff, sky, blk, 1.20, 10);
      qPart.setFromEuler(eul.set(-0.28, -spin * 0.7 + 0.6, 0.78));
      emit(batch, mBase, 0, 0, 0, qPart, s * 0.24, s * 2.12, s * 0.24, 0x2b3b58, sky, blk, 0.38, 10);
      // Floating crown keystone spike
      qPart.setFromEuler(eul.set(0, spin * 1.4, QTR_PI));
      emit(batch, mBase, 0, s * 1.24, 0, qPart, s * 0.34, s * 0.34, s * 0.34, 0x9ce8ff, sky, blk, 1.26, 8);
      // 2 trailing spectral wake diamonds in flight space
      mBase.compose(vPos, qFlight, vUnit);
      qPart.setFromAxisAngle(AXIS_Z, spin);
      emit(batch, mBase, 0, 0, -s * 1.62, qPart, s * 0.38, s * 0.38, s * 0.78, 0x6ab8f6, sky, blk, 1.12, 8);
      emit(batch, mBase, 0, 0, -s * 2.52, qPart, s * 0.22, s * 0.22, s * 0.68, 0x3b76cc, sky, blk, 0.86, 8);
      continue;
    }

    // ---- 7. SANDBALL: Maruhar / Vāyuha / Cinder-Chain Cracked Obsidian-Magma Meteor (9 boxes) ---
    if (d === P_SAND) {
      const a = time * 7.8 + p.id * 1.9;
      qSpin.setFromEuler(eul.set(a, a * 0.73, a * 0.41));
      mBase.compose(vPos, qSpin, vUnit);
      // 2 intersecting faceted dark charred-obsidian basalt meteor chunks (pat 9 Voronoi lava cracks)
      emit(batch, mBase, 0, 0, 0, qId, s * 1.36, s * 1.18, s * 1.28, 0x2c221e, sky, blk, 0.25, 9);
      qPart.setFromEuler(eul.set(0.62, 0.84, 0.48));
      emit(batch, mBase, 0, 0, 0, qPart, s * 1.14, s * 1.32, s * 1.06, 0x3e2d22, sky, blk, 0.26, 9);
      // Scorched sandstone armor crust cap
      qPart.setFromEuler(eul.set(-0.54, 0.42, 0.90));
      emit(batch, mBase, s * 0.14, s * 0.14, 0, qPart, s * 1.08, s * 0.64, s * 1.12, 0xc9a562, sky, blk, 0.24, 9);
      // 3 blazing molten-magma core seams bursting through the fissures
      emit(batch, mBase, 0, 0, 0, qId, s * 1.54, s * 0.24, s * 1.46, 0xff5a14, sky, blk, 1.30, 0);
      emit(batch, mBase, 0, 0, 0, qId, s * 0.24, s * 1.48, s * 1.52, 0xffa424, sky, blk, 1.32, 0);
      qPart.setFromEuler(eul.set(QTR_PI, 0, QTR_PI));
      emit(batch, mBase, 0, 0, 0, qPart, s * 1.46, s * 0.20, s * 0.20, 0xffdc64, sky, blk, 1.36, 8);
      // 3 corkscrewing trailing magma ember sparks in flight space
      mBase.compose(vPos, qFlight, vUnit);
      const e1 = time * 14 + p.id * 2.3;
      qPart.setFromEuler(eul.set(a * 1.4, -a, 0));
      emit(batch, mBase, Math.cos(e1) * s * 0.30, Math.sin(e1) * s * 0.30, -s * 1.28, qPart, s * 0.46, s * 0.46, s * 0.62, 0xffb438, sky, blk, 1.30, 8);
      emit(batch, mBase, Math.cos(e1 + 2.2) * s * 0.40, Math.sin(e1 + 2.2) * s * 0.40, -s * 2.08, qPart, s * 0.34, s * 0.34, s * 0.48, 0xff6218, sky, blk, 1.16, 9);
      emit(batch, mBase, Math.cos(e1 + 4.4) * s * 0.28, Math.sin(e1 + 4.4) * s * 0.28, -s * 2.88, qPart, s * 0.22, s * 0.22, s * 0.36, 0xd42c0c, sky, blk, 0.95, 8);
      continue;
    }

    // ---- 8. ROOTSPIKE: Vanahar / Woodland Cleaver Barbed Emerald Briar Spear (8 boxes) ----------
    if (d === P_ROOT) {
      const spin = time * 5.2 + p.id * 1.3;
      qSpin.setFromAxisAngle(AXIS_Z, spin);
      qAux.copy(qFlight).multiply(qSpin);
      mBase.compose(vPos, qAux, vUnit);
      // Tapered 2-stage gnarled dark-ironwood shaft
      emit(batch, mBase, 0, 0, -s * 0.22, qId, s * 0.44, s * 0.44, s * 2.75, 0x3b2a1c, sky, blk, 0.05, 7);
      qPart.setFromAxisAngle(AXIS_Z, QTR_PI);
      emit(batch, mBase, 0, 0, s * 0.85, qPart, s * 0.34, s * 0.34, s * 1.55, 0x2a1e14, sky, blk, 0.06, 7);
      // Glowing emerald crystal heart-blade core spearhead
      emit(batch, mBase, 0, 0, s * 0.72, qPart, s * 0.26, s * 0.26, s * 2.65, 0x5cff6e, sky, blk, 1.24, 8);
      // 3 swept-back radial briar cross-thorn barbs (120° apart)
      for (let i = 0; i < 3; i++) {
        const an = (i / 3) * TAU;
        qSpin.setFromAxisAngle(AXIS_Z, an);
        qPart.setFromAxisAngle(AXIS_X, 0.52);
        qSpin.multiply(qPart);
        emit(batch, mBase, Math.cos(an) * s * 0.44, Math.sin(an) * s * 0.44, -s * 0.28, qSpin, s * 0.16, s * 0.82, s * 0.34, i === 0 ? 0x6ae05a : 0x459c32, sky, blk, 0.72, 12);
      }
      // 2 trailing emerald briar-leaf wake shards in flight space
      mBase.compose(vPos, qFlight, vUnit);
      qPart.setFromAxisAngle(AXIS_Z, spin * 0.7);
      emit(batch, mBase, Math.sin(spin) * s * 0.22, Math.cos(spin) * s * 0.22, -s * 1.95, qPart, s * 0.24, s * 0.12, s * 0.78, 0x68f05c, sky, blk, 1.02, 8);
      emit(batch, mBase, -Math.sin(spin) * s * 0.18, -Math.cos(spin) * s * 0.18, -s * 2.75, qPart, s * 0.16, s * 0.10, s * 0.62, 0x32822a, sky, blk, 0.76, 8);
      continue;
    }

    // ---- 9. ARROW: Sleek Feathered Broadhead War-Arrow + Tapered Glowing Trail (8 boxes) --------
    if (d === P_ARROW) {
      const roll = time * 6.5 + p.id * 1.1;
      qSpin.setFromAxisAngle(AXIS_Z, roll);
      qAux.copy(qFlight).multiply(qSpin);
      mBase.compose(vPos, qAux, vUnit);
      // Hardwood arrow shaft (pat 7 wood grain) + dark tempered-iron ferrule collar
      emit(batch, mBase, 0, 0, 0, qId, s * 0.26, s * 0.26, s * 5.20, 0x8c6239, sky, blk, 0, 7);
      emit(batch, mBase, 0, 0, s * 2.22, qId, s * 0.36, s * 0.36, s * 0.46, 0x363e4a, sky, blk, 0.06, 6);
      // Crossed faceted steel broadhead blades (gleaming razor profile)
      emit(batch, mBase, 0, 0, s * 2.86, qId, s * 0.64, s * 0.14, s * 1.18, 0xd4e0ec, sky, blk, 0.20, 6);
      emit(batch, mBase, 0, 0, s * 2.92, qId, s * 0.14, s * 0.64, s * 1.18, 0xeef6ff, sky, blk, 0.34, 8);
      // Crossed staggered chevron feather fletchings (pat 11 plumes!)
      qPart.setFromAxisAngle(AXIS_Z, QTR_PI);
      emit(batch, mBase, 0, 0, -s * 2.02, qPart, s * 0.90, s * 0.11, s * 1.28, 0xf2e6d0, sky, blk, 0.14, 11);
      emit(batch, mBase, 0, 0, -s * 2.02, qPart, s * 0.11, s * 0.90, s * 1.28, 0xdcc6a2, sky, blk, 0.14, 11);
      // 2 tapered glowing slipstream wake ribbons behind the fletching
      mBase.compose(vPos, qFlight, vUnit);
      emit(batch, mBase, 0, 0, -s * 3.62, qId, s * 0.22, s * 0.22, s * 1.98, 0xfff2cf, sky, blk, 0.92, 0);
      emit(batch, mBase, 0, 0, -s * 5.45, qId, s * 0.12, s * 0.12, s * 1.78, 0xaad8ff, sky, blk, 0.62, 0);
      continue;
    }

    // ---- 10. EMBER: Cinder Wisp / Ash-Pyre Bow Magma-Ember Bolt (7 boxes) -----------------------
    if (d === P_EMBER) {
      const a = time * 11 + p.id * 1.7;
      // Tumbling cracked obsidian shell + blazing molten diamond heart
      qSpin.setFromEuler(eul.set(a, a * 0.82, a * 0.55));
      mBase.compose(vPos, qSpin, vUnit);
      emit(batch, mBase, 0, 0, 0, qId, s * 1.12, s * 1.04, s * 1.08, 0x261a18, sky, blk, 0.32, 9);
      emit(batch, mBase, 0, 0, 0, qId, s * 1.32, s * 0.28, s * 1.28, 0xff6a18, sky, blk, 1.32, 8);
      emit(batch, mBase, 0, 0, 0, qId, s * 0.28, s * 1.28, s * 1.32, 0xffce48, sky, blk, 1.34, 8);
      // Leading flame spear tip + 3 corkscrewing ember sparks in flight space
      mBase.compose(vPos, qFlight, vUnit);
      qPart.setFromAxisAngle(AXIS_Z, a);
      emit(batch, mBase, 0, 0, s * 0.92, qPart, s * 0.44, s * 0.44, s * 1.05, 0xffe888, sky, blk, 1.36, 8);
      emit(batch, mBase, Math.cos(a) * s * 0.28, Math.sin(a) * s * 0.28, -s * 1.18, qPart, s * 0.38, s * 0.38, s * 0.64, 0xff9426, sky, blk, 1.24, 8);
      emit(batch, mBase, Math.cos(a + 2.3) * s * 0.34, Math.sin(a + 2.3) * s * 0.34, -s * 2.02, qPart, s * 0.26, s * 0.26, s * 0.52, 0xff5212, sky, blk, 1.08, 9);
      emit(batch, mBase, Math.cos(a + 4.5) * s * 0.22, Math.sin(a + 4.5) * s * 0.22, -s * 2.82, qPart, s * 0.16, s * 0.16, s * 0.42, 0xb8240c, sky, blk, 0.88, 8);
      continue;
    }

    // ---- 11. RUSTBOLT: Heavy Barbed Rusted-Iron Harpoon Quarrel (6 boxes) -----------------------
    if (d === P_RUST) {
      const roll = time * 7 + p.id * 1.3;
      qSpin.setFromAxisAngle(AXIS_Z, roll);
      qAux.copy(qFlight).multiply(qSpin);
      mBase.compose(vPos, qAux, vUnit);
      // Oxidized iron shaft + hot cinder collar
      emit(batch, mBase, 0, 0, -s * 0.15, qId, s * 0.38, s * 0.38, s * 3.60, 0x46322c, sky, blk, 0.08, 6);
      qPart.setFromAxisAngle(AXIS_Z, QTR_PI);
      emit(batch, mBase, 0, 0, s * 0.65, qPart, s * 0.58, s * 0.58, s * 0.34, 0xff7a2a, sky, blk, 0.88, 9);
      // Heavy bronze-rust harpoon head + 2 swept-back barbs
      emit(batch, mBase, 0, 0, s * 1.72, qPart, s * 0.54, s * 0.54, s * 1.15, 0xc86a3a, sky, blk, 0.36, 6);
      qPart.setFromAxisAngle(AXIS_Y, 0.58);
      emit(batch, mBase, s * 0.42, 0, s * 0.82, qPart, s * 0.20, s * 0.16, s * 0.92, 0x9e4b28, sky, blk, 0.25, 6);
      qPart.setFromAxisAngle(AXIS_Y, -0.58);
      emit(batch, mBase, -s * 0.42, 0, s * 0.82, qPart, s * 0.20, s * 0.16, s * 0.92, 0x9e4b28, sky, blk, 0.25, 6);
      // Tapered smoky-ember wake shard
      mBase.compose(vPos, qFlight, vUnit);
      emit(batch, mBase, 0, 0, -s * 2.55, qId, s * 0.20, s * 0.20, s * 1.32, 0xb85228, sky, blk, 0.64, 0);
      continue;
    }

    // ---- 12. AETHERBOLT: Celestial Starlight Harpoon / Comet Dart (8 boxes) ---------------------
    if (d === P_AETHER) {
      const spin = time * 13 + p.id * 1.5;
      qSpin.setFromAxisAngle(AXIS_Z, spin);
      qAux.copy(qFlight).multiply(qSpin);
      mBase.compose(vPos, qAux, vUnit);
      // White-cyan crystalline comet spear core + dark star-cobalt collar
      emit(batch, mBase, 0, 0, s * 0.20, qId, s * 0.34, s * 0.34, s * 3.15, 0xe8faff, sky, blk, 1.32, 8);
      qPart.setFromAxisAngle(AXIS_Z, QTR_PI);
      emit(batch, mBase, 0, 0, s * 0.95, qPart, s * 0.60, s * 0.60, s * 0.30, 0x243662, sky, blk, 0.24, 6);
      // 2 swept-back starlight harpoon wing-fins
      qPart.setFromAxisAngle(AXIS_Y, 0.48);
      emit(batch, mBase, s * 0.56, 0, -s * 0.18, qPart, s * 0.18, s * 0.14, s * 1.42, 0x5cd8ff, sky, blk, 1.20, 8);
      qPart.setFromAxisAngle(AXIS_Y, -0.48);
      emit(batch, mBase, -s * 0.56, 0, -s * 0.18, qPart, s * 0.18, s * 0.14, s * 1.42, 0x5cd8ff, sky, blk, 1.20, 8);
      // 2 orbiting golden starlight motes
      const mR = s * 0.78;
      qPart.setFromEuler(eul.set(spin, QTR_PI, QTR_PI));
      emit(batch, mBase, 0, mR, -s * 0.25, qPart, s * 0.26, s * 0.26, s * 0.26, 0xffe27a, sky, blk, 1.28, 8);
      emit(batch, mBase, 0, -mR, s * 0.30, qPart, s * 0.26, s * 0.26, s * 0.26, 0xffe27a, sky, blk, 1.28, 8);
      // 2 tapered comet wake tails in flight space
      mBase.compose(vPos, qFlight, vUnit);
      emit(batch, mBase, 0, 0, -s * 1.98, qId, s * 0.24, s * 0.24, s * 1.42, 0x6fc0f0, sky, blk, 1.14, 8);
      emit(batch, mBase, 0, 0, -s * 3.18, qId, s * 0.14, s * 0.14, s * 1.12, 0x3a78d8, sky, blk, 0.80, 8);
      continue;
    }

    // ---- 13. MOTHDUST: Fluttering Luminous Umbral-Moth Scale Dart (6 boxes) ---------------------
    if (d === P_MOTH) {
      mBase.compose(vPos, qFlight, vUnit);
      const flap = Math.sin(time * 24 + p.id * 2.1) * 0.62;
      // Dark velvet spine + glowing violet-white crystalline moth core
      emit(batch, mBase, 0, 0, 0, qId, s * 0.30, s * 0.26, s * 1.45, 0x2a1842, sky, blk, 0.24, 12);
      qPart.setFromAxisAngle(AXIS_Z, QTR_PI);
      emit(batch, mBase, 0, 0, s * 0.32, qPart, s * 0.44, s * 0.44, s * 0.92, 0xf2e2ff, sky, blk, 1.28, 8);
      // 2 fluttering angled iridescent wing-scales (pat 11 chevron plumes!)
      qPart.setFromEuler(eul.set(0.18, -0.32, flap));
      emit(batch, mBase, s * 0.68, Math.sin(flap) * s * 0.25, -s * 0.12, qPart, s * 1.05, s * 0.12, s * 0.86, 0xc88cff, sky, blk, 1.16, 11);
      qPart.setFromEuler(eul.set(0.18, 0.32, -flap));
      emit(batch, mBase, -s * 0.68, Math.sin(flap) * s * 0.25, -s * 0.12, qPart, s * 1.05, s * 0.12, s * 0.86, 0x9b62e8, sky, blk, 1.12, 11);
      // 2 drifting scale-dust wake motes
      const drift = Math.sin(time * 14 + p.id) * s * 0.30;
      qPart.setFromAxisAngle(AXIS_Z, time * 8 + p.id);
      emit(batch, mBase, drift, -drift * 0.5, -s * 1.42, qPart, s * 0.28, s * 0.28, s * 0.28, 0xe4b8ff, sky, blk, 1.12, 8);
      emit(batch, mBase, -drift * 0.7, drift * 0.6, -s * 2.25, qPart, s * 0.18, s * 0.18, s * 0.18, 0x9058d0, sky, blk, 0.88, 8);
      continue;
    }

    // ---- 14. HEX: Ashen Hexer Spinning Occult Runic Sigil Bolt (7 boxes) ------------------------
    if (d === P_HEX) {
      mBase.compose(vPos, qFlight, vUnit);
      const spin = time * 12 + p.id * 1.8;
      // Blazing magenta-violet hex core needle
      qPart.setFromAxisAngle(AXIS_Z, QTR_PI + spin * 0.5);
      emit(batch, mBase, 0, 0, s * 0.15, qPart, s * 0.40, s * 0.40, s * 2.35, 0xf28aff, sky, blk, 1.30, 8);
      // 2 counter-spinning obsidian & violet occult runic X-seal bars
      qPart.setFromEuler(eul.set(0.28, 0, spin));
      emit(batch, mBase, 0, 0, s * 0.10, qPart, s * 1.56, s * 0.20, s * 0.28, 0x28143a, sky, blk, 0.30, 10);
      qPart.setFromEuler(eul.set(-0.28, 0, -spin * 1.2 + QTR_PI));
      emit(batch, mBase, 0, 0, -s * 0.12, qPart, s * 0.20, s * 1.56, s * 0.28, 0xd85af6, sky, blk, 1.18, 10);
      // 2 orbiting cursed crimson-pink diamond sparks
      const r = s * 0.82;
      qPart.setFromEuler(eul.set(spin, QTR_PI, QTR_PI));
      emit(batch, mBase, Math.cos(spin) * r, Math.sin(spin) * r, 0, qPart, s * 0.28, s * 0.28, s * 0.28, 0xff58c8, sky, blk, 1.22, 8);
      emit(batch, mBase, -Math.cos(spin) * r, -Math.sin(spin) * r, -s * 0.22, qPart, s * 0.28, s * 0.28, s * 0.28, 0x9b42e8, sky, blk, 1.16, 8);
      // 2 shadow-violet wake shards
      emit(batch, mBase, 0, 0, -s * 1.62, qPart, s * 0.26, s * 0.26, s * 0.86, 0x8432b8, sky, blk, 0.92, 8);
      emit(batch, mBase, 0, 0, -s * 2.48, qPart, s * 0.16, s * 0.16, s * 0.68, 0x481a6a, sky, blk, 0.72, 8);
      continue;
    }

    // ---- 15. NET: Spinning Weighted Woven-Iron Capture Net (8 boxes) ----------------------------
    if (d === P_NET) {
      const spin = time * 8.5 + p.id * 1.4;
      const spread = 1 + 0.14 * Math.sin(time * 9 + p.id);
      qSpin.setFromAxisAngle(AXIS_Z, spin);
      qAux.copy(qFlight).multiply(qSpin);
      mBase.compose(vPos, qAux, vUnit);
      const span = s * 2.35 * spread, wTh = s * 0.12;
      // 4 interlocking woven wire mesh ribs forming a domed capture net
      emit(batch, mBase, 0, s * 0.42 * spread, -s * 0.12, qId, span, wTh, wTh, 0xb8cadc, sky, blk, 0.08, 6);
      emit(batch, mBase, 0, -s * 0.42 * spread, -s * 0.12, qId, span, wTh, wTh, 0xb8cadc, sky, blk, 0.08, 6);
      emit(batch, mBase, s * 0.42 * spread, 0, 0, qId, wTh, span, wTh, 0x9ab0c4, sky, blk, 0.08, 6);
      emit(batch, mBase, -s * 0.42 * spread, 0, 0, qId, wTh, span, wTh, 0x9ab0c4, sky, blk, 0.08, 6);
      // 4 dark forged-iron corner sinker weights flying slightly ahead
      const cr = s * 0.96 * spread;
      qPart.setFromAxisAngle(AXIS_Z, QTR_PI);
      emit(batch, mBase, cr, cr, s * 0.22, qPart, s * 0.30, s * 0.30, s * 0.36, 0x323a46, sky, blk, 0.05, 6);
      emit(batch, mBase, -cr, cr, s * 0.22, qPart, s * 0.30, s * 0.30, s * 0.36, 0x323a46, sky, blk, 0.05, 6);
      emit(batch, mBase, cr, -cr, s * 0.22, qPart, s * 0.30, s * 0.30, s * 0.36, 0x323a46, sky, blk, 0.05, 6);
      emit(batch, mBase, -cr, -cr, s * 0.22, qPart, s * 0.30, s * 0.30, s * 0.36, 0x323a46, sky, blk, 0.05, 6);
      continue;
    }

    // ---- 16. PLAYER STAFF MAGIC BOLTS (bolt2..bolt10) & Generic Faceted Arcane Lances (7-8 boxes)
    const spin = time * 12 + p.id * 1.47;
    const coreCol = mixCol(d.color, 0xffffff, 0.58);
    const darkCol = mixCol(d.color, 0x0e0c18, 0.72);
    const trailCol = d.trail ?? d.color;
    const baseGlow = Math.max(0.85, d.glow);

    qSpin.setFromAxisAngle(AXIS_Z, spin);
    qAux.copy(qFlight).multiply(qSpin);
    mBase.compose(vPos, qAux, vUnit);

    // Blazing white-hot faceted crystal spearhead + main arcane shaft + dark metallic collar
    qPart.setFromAxisAngle(AXIS_Z, QTR_PI);
    emit(batch, mBase, 0, 0, s * 0.92, qPart, s * 0.48, s * 0.48, s * 1.18, coreCol, sky, blk, Math.min(1.36, baseGlow * 1.32), 8);
    emit(batch, mBase, 0, 0, -s * 0.05, qId, s * 0.34, s * 0.34, s * 2.28, d.color, sky, blk, baseGlow * 1.14, 8);
    emit(batch, mBase, 0, 0, s * 0.24, qPart, s * 0.56, s * 0.56, s * 0.24, darkCol, sky, blk, 0.22, 6);

    // Spinning arcane stabilizer fins (3-fin halo for high-tier piercing bolts, 2-fin sleek vanes for lower tiers)
    const finCount = d.pierce ? 3 : 2;
    for (let i = 0; i < finCount; i++) {
      const an = (i / finCount) * TAU;
      const r = s * 0.44;
      qSpin.setFromAxisAngle(AXIS_Z, an);
      qPart.setFromAxisAngle(AXIS_X, 0.34);
      qSpin.multiply(qPart);
      emit(batch, mBase, Math.cos(an) * r, Math.sin(an) * r, -s * 0.32, qSpin, s * 0.14, s * 0.62, s * 1.15, i === 0 ? coreCol : d.color, sky, blk, baseGlow * 1.18, 8);
    }

    // 2 tapered corkscrewing glowing arcane trail shards in flight space
    mBase.compose(vPos, qFlight, vUnit);
    const rx = Math.cos(spin * 0.8) * s * 0.20, ry = Math.sin(spin * 0.8) * s * 0.20;
    qPart.setFromAxisAngle(AXIS_Z, spin * 0.6);
    emit(batch, mBase, rx, ry, -s * 1.62, qPart, s * 0.24, s * 0.24, s * 1.18, d.color, sky, blk, baseGlow * 1.12, 8);
    emit(batch, mBase, -rx * 0.7, -ry * 0.7, -s * 2.68, qPart, s * 0.14, s * 0.14, s * 0.96, trailCol, sky, blk, baseGlow * 0.78, 8);
  }
}
