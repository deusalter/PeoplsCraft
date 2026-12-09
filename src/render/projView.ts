// Projectiles as drawn: crisp stretched boxes for ordinary shots, bespoke multi-part 3D voxel
// constructs for boss projectiles, all instanced inside the shared BoxBatch with zero per-frame allocations.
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

const mBase = new THREE.Matrix4(), mLocal = new THREE.Matrix4(), mPart = new THREE.Matrix4();
const qFlight = new THREE.Quaternion(), qSpin = new THREE.Quaternion(), qPart = new THREE.Quaternion(), qId = new THREE.Quaternion();
const vPos = new THREE.Vector3(), vDir = new THREE.Vector3(), vOff = new THREE.Vector3(), vScale = new THREE.Vector3(), vUnit = new THREE.Vector3(1, 1, 1);
const eul = new THREE.Euler();
const AXIS_X = new THREE.Vector3(1, 0, 0), AXIS_Y = new THREE.Vector3(0, 1, 0), AXIS_Z = new THREE.Vector3(0, 0, 1);

const P_CAIRN = PROJECTILES.cairnstar;
const P_MOON = PROJECTILES.moonblade;
const P_PRISM = PROJECTILES.prismray;
const P_BOLT = PROJECTILES.lightning;
const P_SPORE = PROJECTILES.sporebomb;
const P_WARDEN = PROJECTILES.wardenorb;
const P_SAND = PROJECTILES.sandball;
const P_ROOT = PROJECTILES.rootspike;

const PRISM_COLS = [0x5ef0ff, 0xff70f0, 0xffe06a] as const;
const TAU = Math.PI * 2;

const jHash = (n: number): number => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return (s - Math.floor(s)) * 2 - 1;
};

function emit(batch: BoxBatch, base: THREE.Matrix4, ox: number, oy: number, oz: number, q: THREE.Quaternion, sx: number, sy: number, sz: number, col: number, sky: number, blk: number, glow: number, pat = 0): void {
  mLocal.compose(vOff.set(ox, oy, oz), q, vScale.set(sx, sy, sz));
  mPart.multiplyMatrices(base, mLocal);
  batch.add(mPart, col, sky, blk, 0, glow, pat, sx, sy, sz);
}

export function renderProjs(batch: BoxBatch, list: readonly ProjView[], w: World, alpha: number, time = 0): void {
  for (const p of list) {
    if (!p.active) continue;
    const d = p.def, s = d.size;
    // lit from where it was a tick ago: that cell is always open air, the one ahead may be solid
    const l = w.getLight(Math.floor(p.px), Math.floor(p.py), Math.floor(p.pz));
    const sky = (l >> 4) / 15, blk = (l & 15) / 15;
    vPos.set(p.px + (p.x - p.px) * alpha, p.py + (p.y - p.py) * alpha, p.pz + (p.z - p.pz) * alpha);
    vDir.set(p.vx, p.vy, p.vz);
    if (vDir.lengthSq() > 1e-8) vDir.normalize(); else vDir.set(0, 0, 1);
    qFlight.setFromUnitVectors(AXIS_Z, vDir);

    if (d === P_CAIRN) {
      // Nihān: spinning 3D 6-pointed golden star-cross + pulsing white octahedral core (4 boxes)
      const a = time * 10 + p.id * 1.37;
      qSpin.setFromEuler(eul.set(a * 0.72, a, a * 0.45));
      mBase.compose(vPos, qSpin, vUnit);
      const len = s * 3.15, th = s * 0.40;
      emit(batch, mBase, 0, 0, 0, qId, len, th, th, 0xffd27a, sky, blk, 1.1, 8);
      emit(batch, mBase, 0, 0, 0, qId, th, len, th, 0xffc65a, sky, blk, 1.1, 8);
      emit(batch, mBase, 0, 0, 0, qId, th, th, len, 0xffe49a, sky, blk, 1.1, 8);
      const core = s * (0.94 + 0.22 * Math.sin(time * 20 + p.id));
      qPart.setFromEuler(eul.set(Math.PI * 0.25, Math.PI * 0.25, 0));
      emit(batch, mBase, 0, 0, 0, qPart, core, core, core, 0xffffff, sky, blk, 1.35, 8);
      continue;
    }

    if (d === P_MOON) {
      // Kuranga: spinning crescent lunar scythe rotating around flight axis (5 boxes)
      const a = time * 13 + p.id * 1.13;
      qSpin.setFromAxisAngle(AXIS_Z, a);
      qPart.copy(qFlight).multiply(qSpin);
      mBase.compose(vPos, qPart, vUnit);
      // swept outer white-gold crescent arc (center spine + 2 curved forward horns)
      emit(batch, mBase, 0, 0, -s * 0.14, qId, s * 0.22, s * 1.48, s * 0.50, 0xfff2d2, sky, blk, 1.15, 8);
      qPart.setFromAxisAngle(AXIS_X, -0.68);
      emit(batch, mBase, 0, s * 0.86, s * 0.38, qPart, s * 0.18, s * 1.24, s * 0.34, 0xffe6a8, sky, blk, 1.1, 8);
      qPart.setFromAxisAngle(AXIS_X, 0.68);
      emit(batch, mBase, 0, -s * 0.86, s * 0.38, qPart, s * 0.18, s * 1.24, s * 0.34, 0xffe6a8, sky, blk, 1.1, 8);
      // inner violet-glowing razor edge
      emit(batch, mBase, 0, 0, s * 0.24, qId, s * 0.13, s * 1.56, s * 0.26, 0xd86af6, sky, blk, 1.28, 0);
      // spinning core gem
      qPart.setFromEuler(eul.set(time * 16 + p.id, Math.PI * 0.25, 0));
      emit(batch, mBase, 0, 0, -s * 0.08, qPart, s * 0.46, s * 0.46, s * 0.46, 0xf6c8ff, sky, blk, 1.3, 8);
      continue;
    }

    if (d === P_PRISM) {
      // Ratan: crystalline prism lance with 3 angled cyan/magenta/gold fins spinning around shaft (5 boxes)
      mBase.compose(vPos, qFlight, vUnit);
      // white-hot core spear
      emit(batch, mBase, 0, 0, 0, qId, s * 0.36, s * 0.36, s * 3.85, 0xffffff, sky, blk, 1.38, 8);
      // crystalline tip diamond
      qPart.setFromAxisAngle(AXIS_Z, Math.PI * 0.25 + time * 8);
      emit(batch, mBase, 0, 0, s * 1.42, qPart, s * 0.54, s * 0.54, s * 0.88, 0xf6a0f0, sky, blk, 1.22, 8);
      // 3 spinning angled prism fins
      const spin = time * 12 + p.id * 1.71;
      for (let i = 0; i < 3; i++) {
        const an = spin + (i / 3) * TAU;
        const r = s * 0.52;
        qSpin.setFromAxisAngle(AXIS_Z, an);
        qPart.setFromAxisAngle(AXIS_X, 0.32);
        qSpin.multiply(qPart);
        emit(batch, mBase, Math.cos(an) * r, Math.sin(an) * r, -s * 0.22, qSpin, s * 0.16, s * 0.72, s * 1.55, PRISM_COLS[i], sky, blk, 1.15, 8);
      }
      continue;
    }

    if (d === P_BOLT) {
      // Jīmūt: crackling jagged 3-segment zigzag thunderbolt + jittering blue-violet aura shell (5 boxes)
      mBase.compose(vPos, qFlight, vUnit);
      const tick = Math.floor(time * 24) + p.id * 31;
      const x0 = jHash(tick * 3 + 1) * s * 0.45, y0 = jHash(tick * 3 + 2) * s * 0.45;
      const x1 = jHash(tick * 3 + 3) * s * 0.62, y1 = jHash(tick * 3 + 4) * s * 0.62;
      const x2 = jHash(tick * 3 + 5) * s * 0.62, y2 = jHash(tick * 3 + 6) * s * 0.62;
      const x3 = jHash(tick * 3 + 7) * s * 0.42, y3 = jHash(tick * 3 + 8) * s * 0.42;
      const zPts = [-s * 2.1, -s * 0.7, s * 0.7, s * 2.1];
      const xs = [x0, x1, x2, x3], ys = [y0, y1, y2, y3];
      for (let i = 0; i < 3; i++) {
        const dx = xs[i + 1] - xs[i], dy = ys[i + 1] - ys[i], dz = zPts[i + 1] - zPts[i];
        const len = Math.hypot(dx, dy, dz) || s;
        vDir.set(dx / len, dy / len, dz / len);
        qPart.setFromUnitVectors(AXIS_Z, vDir);
        emit(batch, mBase, (xs[i] + xs[i + 1]) * 0.5, (ys[i] + ys[i + 1]) * 0.5, (zPts[i] + zPts[i + 1]) * 0.5, qPart, s * 0.30, s * 0.30, len * 1.08, 0xfff8b8, sky, blk, 1.4, 0);
      }
      // flickering blue-violet electric aura crackle arcs
      qPart.setFromEuler(eul.set(jHash(tick + 11) * 0.35, jHash(tick + 13) * 0.35, time * 18 + p.id));
      emit(batch, mBase, jHash(tick + 17) * s * 0.25, jHash(tick + 19) * s * 0.25, -s * 0.35, qPart, s * 0.78, s * 0.14, s * 2.4, 0x6a9cff, sky, blk, 1.15, 0);
      qPart.setFromEuler(eul.set(jHash(tick + 23) * 0.35, jHash(tick + 29) * 0.35, -time * 16 + p.id + 1.2));
      emit(batch, mBase, jHash(tick + 31) * s * 0.25, jHash(tick + 37) * s * 0.25, s * 0.35, qPart, s * 0.14, s * 0.78, s * 2.4, 0x9b6aff, sky, blk, 1.15, 0);
      continue;
    }

    if (d === P_SPORE) {
      // Guhamāt: pulsing bioluminescent teal spore core + 2 orbiting purple toxic crystal satellites (4 boxes)
      mBase.compose(vPos, qId, vUnit);
      const pulse = 1 + 0.2 * Math.sin(time * 11 + p.id);
      const a = time * 4 + p.id * 1.9;
      qPart.setFromEuler(eul.set(a * 0.5, a, 0));
      emit(batch, mBase, 0, 0, 0, qPart, s * 1.22 * pulse, s * 1.22 * pulse, s * 1.22 * pulse, 0x4ae6b8, sky, blk, 1.12, 4);
      qPart.setFromEuler(eul.set(-a * 0.8 + 0.78, a * 0.6 + 0.78, 0.78));
      emit(batch, mBase, 0, 0, 0, qPart, s * 0.92 * pulse, s * 0.92 * pulse, s * 0.92 * pulse, 0xb8fff0, sky, blk, 1.28, 8);
      // 2 orbiting purple toxic crystal satellites
      const oa = time * 8.5 + p.id * 2.1, r = s * 1.18;
      qPart.setFromEuler(eul.set(oa, oa * 1.3, 0.6));
      emit(batch, mBase, Math.cos(oa) * r, Math.sin(oa) * r * 0.65, Math.sin(oa) * r * 0.76, qPart, s * 0.44, s * 0.44, s * 0.76, 0xb85af6, sky, blk, 1.18, 8);
      const ob = oa + Math.PI;
      qPart.setFromEuler(eul.set(-ob, ob * 1.1, -0.6));
      emit(batch, mBase, Math.cos(ob) * r * 0.76, Math.cos(ob) * r * 0.65, Math.sin(ob) * r, qPart, s * 0.44, s * 0.44, s * 0.76, 0x863fd6, sky, blk, 1.18, 8);
      continue;
    }

    if (d === P_WARDEN) {
      // Kankāl: spectral cyan lantern-diamond caged in 2 counter-tilted glowing lumenite rune bars (4 boxes)
      mBase.compose(vPos, qId, vUnit);
      const pulse = 1 + 0.14 * Math.sin(time * 10 + p.id);
      const spin = time * 6.5 + p.id * 1.5;
      qPart.setFromEuler(eul.set(Math.PI * 0.25, spin * 0.6, Math.PI * 0.25));
      emit(batch, mBase, 0, 0, 0, qPart, s * 1.02 * pulse, s * 1.32 * pulse, s * 1.02 * pulse, 0x8ee8ff, sky, blk, 1.32, 8);
      // counter-tilted glowing lumenite rune bars forming a spectral cage
      qPart.setFromEuler(eul.set(0.72, spin, 0.35));
      emit(batch, mBase, 0, 0, 0, qPart, s * 2.25, s * 0.24, s * 0.28, 0x4aa8ff, sky, blk, 1.08, 10);
      qPart.setFromEuler(eul.set(-0.72, -spin * 1.15 + 1.0, -0.35));
      emit(batch, mBase, 0, 0, 0, qPart, s * 2.25, s * 0.24, s * 0.28, 0xd0eeff, sky, blk, 1.14, 10);
      qPart.setFromEuler(eul.set(0.25, spin * 0.8, -0.78));
      emit(batch, mBase, 0, 0, 0, qPart, s * 0.26, s * 2.1, s * 0.26, 0x6ab8f6, sky, blk, 1.0, 10);
      continue;
    }

    if (d === P_SAND) {
      // Maruhar: tumbling magma-cracked sandstone boulder + molten orange fissure cross + trailing ember (4 boxes)
      const a = time * 7.5 + p.id * 1.9;
      qSpin.setFromEuler(eul.set(a, a * 0.73, a * 0.41));
      mBase.compose(vPos, qSpin, vUnit);
      emit(batch, mBase, 0, 0, 0, qId, s * 1.38, s * 1.28, s * 1.34, 0xd8be7a, sky, blk, 0.35, 9);
      emit(batch, mBase, 0, 0, 0, qId, s * 1.50, s * 0.26, s * 1.46, 0xff6a1a, sky, blk, 1.25, 0);
      emit(batch, mBase, 0, 0, 0, qId, s * 0.26, s * 1.46, s * 1.50, 0xffae2a, sky, blk, 1.25, 0);
      // trailing glowing magma ember behind the boulder along -Z in flight space
      mBase.compose(vPos, qFlight, vUnit);
      const bob = Math.sin(time * 18 + p.id) * s * 0.18;
      qPart.setFromEuler(eul.set(a * 1.4, -a, 0));
      emit(batch, mBase, bob, -bob * 0.6, -s * 1.18, qPart, s * 0.48, s * 0.48, s * 0.62, 0xff7a22, sky, blk, 1.32, 9);
      continue;
    }

    if (d === P_ROOT) {
      // Vanahar: barbed emerald-veined briar spear + glowing emerald core + cross-thorn fins (4 boxes)
      const spin = time * 4.5 + p.id * 1.3;
      qSpin.setFromAxisAngle(AXIS_Z, spin);
      qPart.copy(qFlight).multiply(qSpin);
      mBase.compose(vPos, qPart, vUnit);
      // pointed dark-wood lance
      emit(batch, mBase, 0, 0, -s * 0.1, qId, s * 0.44, s * 0.44, s * 3.15, 0x3b2c1e, sky, blk, 0.05, 7);
      // glowing emerald energy core
      emit(batch, mBase, 0, 0, s * 0.48, qId, s * 0.30, s * 0.30, s * 2.55, 0x58ff6a, sky, blk, 1.18, 8);
      // cross-thorn fins
      qPart.setFromAxisAngle(AXIS_Y, 0.35);
      emit(batch, mBase, 0, 0, -s * 0.35, qPart, s * 1.58, s * 0.18, s * 0.50, 0x4f9e33, sky, blk, 0.65, 0);
      qPart.setFromEuler(eul.set(0.35, 0, Math.PI * 0.5));
      emit(batch, mBase, 0, 0, -s * 0.35, qPart, s * 1.58, s * 0.18, s * 0.50, 0x6ae05a, sky, blk, 0.78, 0);
      continue;
    }

    // Standard fast crisp single-box projectiles (arrows, mob shots, staff bolts, net)
    const long = d.gravity > 5 ? 5 : 1.6, thin = s * (long > 2 ? 0.4 : 1);
    mPart.compose(vPos, qFlight, vScale.set(thin, thin, s * long));
    batch.add(mPart, d.color, sky, blk, 0, d.glow, 0, thin, thin, s * long);
  }
}
