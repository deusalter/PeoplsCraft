// Procedural first-person dual-hand combat & movement animation system.
// Drives 3-hit melee combo choreography with anticipation/snap/overshoot curves, weapon-specific recoil
// profiles (blades, heavy tools, bows, crystal staves, totems), micro-hitstop, and left-hand support poses.
import * as THREE from 'three';
import { clamp } from '../core/noise';
import { TIERS, type ItemDef } from '../data/items';

export type SwingKind = 'melee' | 'tool' | 'bow' | 'staff' | 'totem' | 'block' | 'bare' | 'use';

export interface HandPoseInput {
  dt: number;
  time: number;
  key: string;
  def: ItemDef | null;
  isCube: boolean;
  yaw: number;
  pitch: number;
  vy: number;
  onGround: boolean;
  flying: boolean;
  inWater: boolean;
  sprinting: boolean;
  sneaking: boolean;
  stride: number;
  bobPhase: number;
  dip: number;
  forceLeft?: boolean;
}

export interface SwingImpulse {
  beat: 0 | 1 | 2;
  kind: SwingKind;
  pitchKick: number;
  yawKick: number;
  rollKick: number;
  fovKick: number;
  colorA: number;
  colorB: number;
  spawnSlash: boolean;
}

/** Snappy 3-stage melee envelope: anticipation pull-back -> explosive snap -> damped settle. */
function slashEnvelope(p: number): { wind: number; snap: number; settle: number } {
  const c = clamp(p, 0, 1);
  if (c < 0.2) {
    const u = Math.sin((c / 0.2) * Math.PI * 0.5);
    return { wind: u, snap: 0, settle: 0 };
  }
  if (c < 0.48) {
    const u = (c - 0.2) / 0.28;
    const ease = 1 - Math.pow(1 - u, 3);
    return { wind: 1 - ease, snap: ease, settle: 0 };
  }
  const u = (c - 0.48) / 0.52;
  const s = 1 - u * u * (3 - 2 * u);
  // Subtle damped overshoot wobble on settle
  const ring = Math.sin(u * Math.PI * 2.2) * (1 - u) * 0.08;
  return { wind: 0, snap: s + ring, settle: u };
}

/** Pick primary & accent slash colors for a weapon/tool from its tier or icon. */
export function weaponColors(def: ItemDef | null): [number, number] {
  if (!def) return [0xe8e4d8, 0x9aa4b8];
  if (def.tier !== undefined && TIERS[def.tier]) {
    const t = TIERS[def.tier];
    return [t.color, t.trim ?? 0xffffff];
  }
  const a = def.icon?.a ?? 0xe8e4d8;
  const b = def.icon?.b ?? 0xffffff;
  return [a, b];
}

export function classifyItem(def: ItemDef | null, isCube: boolean): SwingKind {
  if (!def) return 'bare';
  if (isCube) return 'block';
  const style = def.weapon?.style;
  if (style === 'ranged') return 'bow';
  if (style === 'magic') return 'staff';
  if (style === 'summon') return 'totem';
  if (style === 'melee') return 'melee';
  if (def.tool) return 'tool';
  return 'use';
}

export class HandAnimator {
  combo: 0 | 1 | 2 = 0;
  private comboT = 0;
  private swingT = 0;
  private swingDur = 0.28;
  private swingKind: SwingKind = 'bare';
  private activeBeat: 0 | 1 | 2 = 0;
  private equipT = 0;
  private hitstopT = 0;
  private lastKey = '?';
  private swayX = 0;
  private swayY = 0;
  private fallY = 0;
  private sprintT = 0;
  private sneakT = 0;
  private leftShow = 0;
  private lastYaw = 0;
  private lastPitch = 0;
  private recoil = 0;

  /** Trigger a swing/cast/use and return the synchronized camera + slash VFX impulse. */
  trigger(def: ItemDef | null, isCube: boolean, isAttack: boolean): SwingImpulse {
    const kind = classifyItem(def, isCube);
    const isBlade = kind === 'melee' || (kind === 'tool' && isAttack);
    let beat: 0 | 1 | 2 = 0;
    if (isBlade && isAttack) {
      beat = this.combo;
      this.combo = ((this.combo + 1) % 3) as 0 | 1 | 2;
      this.comboT = 1.15;
    } else if (kind === 'bare' && isAttack) {
      beat = this.combo === 0 ? 0 : 1;
      this.combo = beat === 0 ? 1 : 0;
      this.comboT = 0.9;
    } else {
      this.combo = 0;
      this.comboT = 0;
    }

    this.swingKind = kind;
    this.activeBeat = beat;
    this.swingT = 1;
    this.swingDur =
      kind === 'melee' ? (beat === 2 ? 0.38 : 0.27)
        : kind === 'bow' ? 0.3
          : kind === 'staff' ? 0.34
            : kind === 'totem' ? 0.36
              : kind === 'tool' ? 0.24
                : 0.24;
    this.recoil = kind === 'staff' ? 1 : kind === 'bow' ? 0.85 : beat === 2 ? 0.95 : 0.55;

    const [colorA, colorB] = weaponColors(def);
    const spawnSlash = isAttack && (kind === 'melee' || (kind === 'tool' && !!def?.tool));

    let pitchKick = 0, yawKick = 0, rollKick = 0, fovKick = 0;
    if (kind === 'melee' && isAttack) {
      if (beat === 0) { pitchKick = -0.024; yawKick = 0.022; rollKick = -0.032; fovKick = 1.4; }
      else if (beat === 1) { pitchKick = -0.02; yawKick = -0.024; rollKick = 0.034; fovKick = 1.5; }
      else { pitchKick = -0.048; yawKick = 0.008; rollKick = -0.045; fovKick = 3.2; }
    } else if (kind === 'bow') {
      pitchKick = 0.028; rollKick = 0.012; fovKick = -2.2;
    } else if (kind === 'staff') {
      pitchKick = 0.032; rollKick = -0.016; fovKick = 2.0;
    } else if (kind === 'totem') {
      pitchKick = 0.018; fovKick = 1.6;
    } else if (kind === 'tool' && isAttack) {
      pitchKick = -0.022; rollKick = -0.02; fovKick = 1.0;
    }
    return { beat, kind, pitchKick, yawKick, rollKick, fovKick, colorA, colorB, spawnSlash };
  }

  /** Brief tactile freeze of the blade on impact (crit, finisher, or solid hit). Purely visual. */
  hitstop(seconds = 0.042): void {
    this.hitstopT = Math.max(this.hitstopT, seconds);
  }

  /** Reset equip flourish when held item changes. */
  onEquip(key: string): void {
    if (key !== this.lastKey) {
      this.lastKey = key;
      this.equipT = 1;
      this.combo = 0;
      this.comboT = 0;
    }
  }

  /** Advance timers and write animated transforms onto both right (`rightGrp`) and left (`leftGrp`) hand groups. */
  update(inp: HandPoseInput, rightGrp: THREE.Group, leftGrp: THREE.Group, itemMesh: THREE.Mesh): void {
    const dt = inp.dt;
    this.onEquip(inp.key);

    // Micro-hitstop freezes only the active swing timer so blade impacts feel crunchy without touching gameplay
    let swingDt = dt;
    if (this.hitstopT > 0) {
      this.hitstopT = Math.max(0, this.hitstopT - dt);
      swingDt = dt * 0.08;
    }

    if (this.comboT > 0) {
      this.comboT = Math.max(0, this.comboT - dt);
      if (this.comboT <= 0) this.combo = 0;
    }
    if (this.equipT > 0) this.equipT = Math.max(0, this.equipT - dt * 4.4);
    if (this.swingT > 0) this.swingT = Math.max(0, this.swingT - swingDt / Math.max(0.12, this.swingDur));
    this.recoil = Math.max(0, this.recoil - dt * 4.2);

    // Smoothly blend sprint/sneak stances
    const spTarget = inp.sprinting && inp.stride > 0.2 && this.swingT <= 0.05 ? 1 : 0;
    this.sprintT += (spTarget - this.sprintT) * Math.min(1, dt * 8);
    this.sneakT += ((inp.sneaking ? 1 : 0) - this.sneakT) * Math.min(1, dt * 10);

    // Inertia sway from camera turning and vertical velocity
    if (dt > 0) {
      const k = Math.min(1, dt * 11);
      let dyaw = inp.yaw - this.lastYaw;
      dyaw -= Math.round(dyaw / (Math.PI * 2)) * Math.PI * 2;
      this.swayX += (clamp((dyaw / dt) * 0.013, -0.068, 0.068) - this.swayX) * k;
      this.swayY += (clamp(((inp.pitch - this.lastPitch) / dt) * 0.012, -0.06, 0.06) - this.swayY) * k;
      const targetFall = inp.onGround || inp.flying || inp.inWater ? 0 : clamp(-inp.vy * 0.0065, -0.055, 0.065);
      this.fallY += (targetFall - this.fallY) * Math.min(1, dt * 8);
    }
    this.lastYaw = inp.yaw;
    this.lastPitch = inp.pitch;

    const kind = classifyItem(inp.def, inp.isCube);
    const bob = inp.stride, sb = Math.sin(inp.bobPhase), cb = Math.cos(inp.bobPhase);
    const breath = Math.sin(inp.time * 2.1) * 0.006;
    const bx = cb * 0.022 * bob, by = -sb * sb * 0.028 * bob + breath;

    // Equip flourish with springy ease-out
    const eq = this.equipT * this.equipT;
    const eqSpin = kind === 'melee' || kind === 'staff' ? eq * 0.85 : eq * 0.35;

    // Active swing progress (0 -> 1)
    const p = this.swingT > 0 ? 1 - this.swingT : 0;
    const env = this.swingT > 0 ? slashEnvelope(p) : { wind: 0, snap: 0, settle: 0 };
    const simpleS = this.swingT > 0 ? Math.sin(p * Math.PI) : 0;

    // Base rest pose per item class
    let px = 0.43, py = -0.32, pz = -0.56;
    let rx = 0.22, ry = 0.26, rz = -1.1;

    if (kind === 'bare') {
      px = 0.42; py = -0.35; pz = -0.58; rx = 0.36; ry = 0.24; rz = -0.12;
      if (this.activeBeat === 0) {
        // Right jab punch
        px -= env.snap * 0.14; py += env.snap * 0.04; pz -= env.snap * 0.24 - env.wind * 0.08;
        rx -= env.snap * 0.72; ry += env.snap * 0.35; rz -= env.snap * 0.25;
      }
    } else if (kind === 'block') {
      px = 0.43; py = -0.33; pz = -0.58; rx = 0.26; ry = 0.26; rz = -0.28;
      px -= simpleS * 0.1; py -= simpleS * 0.05; pz -= simpleS * 0.12;
      rx -= simpleS * 0.68; ry += simpleS * 0.26; rz -= simpleS * 0.16;
    } else if (kind === 'bow') {
      // Held cleanly upright slightly left-of-right so the left hand can draw across
      px = 0.34; py = -0.2; pz = -0.58; rx = 0.14; ry = 0.28; rz = -1.52;
      // Recoil snap on bow release
      pz += env.snap * 0.09 - env.wind * 0.03;
      rx += env.snap * 0.22;
      ry += env.snap * 0.1;
    } else if (kind === 'staff') {
      px = 0.44; py = -0.29; pz = -0.55; rx = 0.18; ry = 0.22; rz = -1.16;
      // Arcane pulse & recoil: staff lifts, channels forward, and kicks back with glowing spin
      const pulse = Math.sin(inp.time * 3.4) * 0.008;
      py += pulse + env.wind * 0.06 - env.snap * 0.04;
      pz += env.snap * 0.14 - env.wind * 0.08;
      rx += env.snap * 0.38 - env.wind * 0.25;
      rz -= env.snap * 0.22;
    } else if (kind === 'totem') {
      px = 0.43; py = -0.3; pz = -0.55; rx = 0.2; ry = 0.24; rz = -1.12;
      const hover = Math.sin(inp.time * 2.8) * 0.012;
      py += hover + simpleS * 0.12;
      pz -= simpleS * 0.14;
      rx -= simpleS * 0.35;
      rz += Math.sin(inp.time * 2.8) * 0.04 + simpleS * 0.25;
    } else if (kind === 'melee') {
      px = 0.45; py = -0.31; pz = -0.54; rx = 0.18; ry = 0.24; rz = -1.12;
      if (this.swingT > 0) {
        if (this.activeBeat === 0) {
          // Beat 1: snappy right-to-left diagonal slash
          px += env.wind * 0.14 - env.snap * 0.44;
          py += env.wind * 0.1 - env.snap * 0.14;
          pz += env.wind * 0.06 - env.snap * 0.18;
          rx += env.wind * 0.48 - env.snap * 1.15;
          ry -= env.wind * 0.32 - env.snap * 0.92;
          rz += env.wind * 0.35 - env.snap * 0.85;
        } else if (this.activeBeat === 1) {
          // Beat 2: explosive left-to-right reverse backhand cleave
          px -= env.wind * 0.38 - env.snap * 0.28;
          py -= env.wind * 0.08 - env.snap * 0.12;
          pz -= env.wind * 0.08 + env.snap * 0.06;
          rx -= env.wind * 0.65 - env.snap * 0.55;
          ry += env.wind * 0.95 - env.snap * 1.25;
          rz -= env.wind * 0.72 - env.snap * 1.05;
        } else {
          // Beat 3: heavy two-handed overhead finisher cleave!
          px -= env.wind * 0.14 + env.snap * 0.24;
          py += env.wind * 0.26 - env.snap * 0.3;
          pz += env.wind * 0.1 - env.snap * 0.28;
          rx += env.wind * 0.92 - env.snap * 1.75;
          ry += env.wind * 0.12 + env.snap * 0.26;
          rz += env.wind * 0.28 - env.snap * 0.45;
        }
      }
    } else if (kind === 'tool') {
      px = 0.44; py = -0.32; pz = -0.56; rx = 0.22; ry = 0.26; rz = -1.16;
      px -= env.snap * 0.13 - env.wind * 0.05;
      py += env.wind * 0.11 - env.snap * 0.12;
      pz -= env.snap * 0.11;
      rx += env.wind * 0.35 - env.snap * 1.1;
      ry += env.snap * 0.32;
      rz -= env.snap * 0.24;
    } else {
      px = 0.43; py = -0.32; pz = -0.56; rx = 0.22; ry = 0.26; rz = -1.04;
      px -= simpleS * 0.1; py -= simpleS * 0.06; pz -= simpleS * 0.08;
      rx -= simpleS * 0.7; ry += simpleS * 0.28; rz -= simpleS * 0.16;
    }

    // Dynamic sprint tuck (weapons angle heroically across the chest while sprinting)
    px -= this.sprintT * 0.06;
    py -= this.sprintT * 0.04;
    rx -= this.sprintT * 0.18;
    ry += this.sprintT * 0.32;
    rz += this.sprintT * 0.18;

    // Sneak guard: slightly tighter & lower
    py -= this.sneakT * 0.035;
    pz += this.sneakT * 0.03;

    // Apply right hand transform with equip flourish + inertia
    rightGrp.position.set(
      px + bx + this.swayX,
      py + by - eq * 0.44 + this.fallY - this.swayY - inp.dip * 0.58,
      pz,
    );
    rightGrp.rotation.set(
      rx - eqSpin - this.swayY * 0.8,
      ry - this.swayX * 1.25,
      rz + eq * 0.25,
    );

    // Subtle visual spin/pulse on held crystal staff during casts
    if (kind === 'staff' && this.swingT > 0) {
      itemMesh.rotation.z = 2.84 + Math.sin(p * Math.PI) * 0.45;
    }

    // ---- Left hand dual-wield / support choreography ----
    const wantLeft =
      kind === 'bow' ? 1
        : kind === 'staff' ? 0.92
          : kind === 'totem' ? 0.75
            : kind === 'bare' && this.swingT > 0 && this.activeBeat === 1 ? 1
              : kind === 'melee' && this.swingT > 0 && this.activeBeat === 2 ? 1
                : inp.forceLeft ? 0.94
                  : 0;
    const leftSpeed = wantLeft > this.leftShow ? (inp.forceLeft ? 24 : 14) : 8;
    this.leftShow += (wantLeft - this.leftShow) * Math.min(1, dt * leftSpeed);

    if (this.leftShow <= 0.015) {
      leftGrp.visible = false;
      leftGrp.position.set(-0.44, -0.78, -0.58);
      leftGrp.rotation.set(0.28, -0.24, 0.18);
    } else {
      leftGrp.visible = true;
      const hideOff = (1 - this.leftShow) * 0.42;
      let lx = -0.44, ly = -0.36, lz = -0.58;
      let lrx = 0.28, lry = -0.24, lrz = 0.18;

      if (kind === 'bow') {
        // Left hand reaches across to draw the bowstring and releases cleanly
        lx = -0.18 + env.wind * 0.12 - env.snap * 0.16;
        ly = -0.25 + env.wind * 0.04;
        lz = -0.54 + env.wind * 0.18 - env.snap * 0.06;
        lrx = 0.36 + env.wind * 0.14 - env.snap * 0.3;
        lry = -0.48;
        lrz = 0.28;
      } else if (kind === 'staff') {
        // Arcane channeling palm beside the staff: rises and thrusts forward on release
        const floatY = Math.sin(inp.time * 3.4 + 1.1) * 0.014;
        lx = -0.36 + env.wind * 0.06 - env.snap * 0.04;
        ly = -0.3 + floatY + env.wind * 0.07 + env.snap * 0.06;
        lz = -0.56 - env.snap * 0.16;
        lrx = 0.44 + env.wind * 0.2 - env.snap * 0.45;
        lry = -0.34 - env.snap * 0.18;
        lrz = 0.32 + Math.sin(inp.time * 3.4) * 0.05;
      } else if (kind === 'totem') {
        lx = -0.4; ly = -0.34 + Math.sin(inp.time * 2.8 + 1.5) * 0.01; lz = -0.58 - simpleS * 0.08;
        lrx = 0.35 - simpleS * 0.25; lry = -0.28; lrz = 0.22;
      } else if (kind === 'melee') {
        // Two-handed overhead brace during Beat 3 finisher
        lx = -0.12 + env.wind * 0.06 - env.snap * 0.08;
        ly = -0.32 + env.wind * 0.22 - env.snap * 0.24;
        lz = -0.54 + env.wind * 0.08 - env.snap * 0.22;
        lrx = 0.28 + env.wind * 0.72 - env.snap * 1.4;
        lry = -0.42;
        lrz = 0.34;
      } else if (kind === 'bare') {
        // Left-hand hook punch on alternating bare swings
        lx = -0.4 + env.snap * 0.18;
        ly = -0.34 + env.snap * 0.05;
        lz = -0.56 - env.snap * 0.26 + env.wind * 0.08;
        lrx = 0.36 - env.snap * 0.75;
        lry = -0.24 - env.snap * 0.38;
        lrz = 0.14 + env.snap * 0.24;
      }

      leftGrp.position.set(
        lx - bx * 0.8 + this.swayX * 0.85,
        ly + by - hideOff - eq * 0.35 + this.fallY - this.swayY - inp.dip * 0.5,
        lz,
      );
      leftGrp.rotation.set(
        lrx - this.swayY * 0.7,
        lry - this.swayX * 1.1,
        lrz,
      );
    }
  }
}
