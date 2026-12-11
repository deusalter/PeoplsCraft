// Sculpted First-Person Left-Hand Offhand Viewmodel System (`FirstPersonOffhandView`).
// Mounts Lane B11's 10 sculpted shields, parry bucklers, and arcane focuses cleanly into
// the player's first-person viewport (bottom-left camera-space, center crosshair 100% clear)
// with fluid idle/stride figure-8 sway, parry-guard brace, explosive outward-left deflect
// recoil, and arcane focus levitation/channeling.
//
// Craft invariants:
//   - Zero raw cube primitives (all sculpted geometry delegated to `offhandModels.ts`)
//   - Strictly THREE.NormalBlending on every material, HDR strictly clamped <= 1.80
//   - Zero per-frame allocations in `update()` with cached active `THREE.Group` per key
//   - Clean `disposeOffhandModel` on archetype swap, `clear()`, and idempotent `dispose()`
import * as THREE from 'three';
import { clamp, smoothstep } from '../core/noise';
import { easeOutBack, easeOutExpo } from './bossRig';
import {
  OFFHAND_ARCHETYPES,
  OFFHAND_MAX_HDR,
  buildOffhandModel,
  disposeOffhandModel,
  resolveOffhandArchetype,
  updateOffhandAnim,
  type OffhandArchetypeSpec,
  type OffhandCategory,
  type OffhandKey,
} from './offhandModels';

export const FIRST_PERSON_OFFHAND_MAX_HDR = OFFHAND_MAX_HDR;

export interface FirstPersonOffhandState {
  firstPerson: boolean;
  heldId: string;
  armorTier: number;
  relicId?: string;
  isBow: boolean;
  guardK: number;
  deflectK: number;
  channelK: number;
  moveSpeed: number;
  grounded: boolean;
}

interface OffhandMountProfile {
  readonly scale: number;
  readonly restPos: readonly [number, number, number];
  readonly restRot: readonly [number, number, number];
  readonly guardPosDelta: readonly [number, number, number];
  readonly guardRotDelta: readonly [number, number, number];
  readonly deflectPosDelta: readonly [number, number, number];
  readonly deflectRotDelta: readonly [number, number, number];
  readonly channelPosDelta: readonly [number, number, number];
  readonly channelRotDelta: readonly [number, number, number];
  readonly breathAmp: number;
}

const TAU = Math.PI * 2;
const PHASE_WRAP = TAU * 1024;
const MAX_STEP_DT = 0.1;

const ARCHETYPE_BY_KEY = new Map<OffhandKey, OffhandArchetypeSpec>(
  OFFHAND_ARCHETYPES.map((spec) => [spec.key, spec]),
);

const BUCKLER_PROFILE: OffhandMountProfile = {
  scale: 0.35,
  restPos: [-0.41, -0.29, -0.62],
  restRot: [0.12, 0.88, -0.14],
  guardPosDelta: [0.115, 0.11, 0.05],
  guardRotDelta: [-0.14, -0.34, 0.26],
  deflectPosDelta: [-0.078, 0.045, -0.025],
  deflectRotDelta: [0.26, -0.46, 0.44],
  channelPosDelta: [0.025, 0.035, -0.035],
  channelRotDelta: [-0.08, -0.12, 0.06],
  breathAmp: 0.007,
};

const KITE_SHIELD_PROFILE: OffhandMountProfile = {
  scale: 0.31,
  restPos: [-0.42, -0.31, -0.64],
  restRot: [0.10, 0.92, -0.12],
  guardPosDelta: [0.125, 0.12, 0.052],
  guardRotDelta: [-0.12, -0.36, 0.24],
  deflectPosDelta: [-0.076, 0.04, -0.028],
  deflectRotDelta: [0.22, -0.42, 0.38],
  channelPosDelta: [0.025, 0.03, -0.03],
  channelRotDelta: [-0.06, -0.10, 0.05],
  breathAmp: 0.006,
};

const BULWARK_PROFILE: OffhandMountProfile = {
  scale: 0.29,
  restPos: [-0.43, -0.31, -0.65],
  restRot: [0.10, 0.92, -0.11],
  guardPosDelta: [0.13, 0.12, 0.05],
  guardRotDelta: [-0.12, -0.35, 0.23],
  deflectPosDelta: [-0.076, 0.038, -0.028],
  deflectRotDelta: [0.21, -0.40, 0.36],
  channelPosDelta: [0.022, 0.03, -0.03],
  channelRotDelta: [-0.06, -0.10, 0.05],
  breathAmp: 0.0058,
};

const BASTION_PROFILE: OffhandMountProfile = {
  scale: 0.26,
  restPos: [-0.42, -0.32, -0.66],
  restRot: [0.09, 0.94, -0.10],
  guardPosDelta: [0.12, 0.115, 0.05],
  guardRotDelta: [-0.11, -0.34, 0.22],
  deflectPosDelta: [-0.072, 0.035, -0.028],
  deflectRotDelta: [0.20, -0.38, 0.34],
  channelPosDelta: [0.02, 0.03, -0.03],
  channelRotDelta: [-0.06, -0.10, 0.05],
  breathAmp: 0.0055,
};

const ECLIPSE_WARD_PROFILE: OffhandMountProfile = {
  scale: 0.28,
  restPos: [-0.44, -0.31, -0.65],
  restRot: [0.09, 0.92, -0.10],
  guardPosDelta: [0.135, 0.115, 0.05],
  guardRotDelta: [-0.11, -0.34, 0.22],
  deflectPosDelta: [-0.076, 0.038, -0.028],
  deflectRotDelta: [0.20, -0.40, 0.36],
  channelPosDelta: [0.025, 0.035, -0.035],
  channelRotDelta: [-0.07, -0.11, 0.06],
  breathAmp: 0.006,
};

const MOUNT_PROFILES: Readonly<Record<OffhandKey, OffhandMountProfile>> = {
  iron_kite_shield: KITE_SHIELD_PROFILE,
  gold_aegis_buckler: BUCKLER_PROFILE,
  lumenite_bulwark: BULWARK_PROFILE,
  aetherium_star_buckler: BUCKLER_PROFILE,
  hollow_obsidian_bastion: BASTION_PROFILE,
  eclipse_rift_ward: ECLIPSE_WARD_PROFILE,
  ember_grimoire: {
    scale: 0.336,
    restPos: [-0.42, -0.27, -0.58],
    restRot: [-0.16, 0.46, 0.10],
    guardPosDelta: [0.085, 0.08, 0.04],
    guardRotDelta: [0.12, -0.22, 0.16],
    deflectPosDelta: [-0.10, 0.04, 0.04],
    deflectRotDelta: [0.20, -0.38, 0.34],
    channelPosDelta: [0.06, 0.115, -0.085],
    channelRotDelta: [-0.12, -0.18, -0.06],
    breathAmp: 0.011,
  },
  frost_astrolabe: {
    scale: 0.358,
    restPos: [-0.42, -0.25, -0.58],
    restRot: [0.06, 0.38, -0.08],
    guardPosDelta: [0.085, 0.08, 0.04],
    guardRotDelta: [-0.08, -0.20, 0.18],
    deflectPosDelta: [-0.10, 0.04, 0.04],
    deflectRotDelta: [0.20, -0.36, 0.36],
    channelPosDelta: [0.06, 0.12, -0.09],
    channelRotDelta: [-0.10, -0.16, 0.10],
    breathAmp: 0.012,
  },
  storm_conduit_orb: {
    scale: 0.347,
    restPos: [-0.42, -0.25, -0.58],
    restRot: [0.08, 0.34, -0.06],
    guardPosDelta: [0.085, 0.08, 0.04],
    guardRotDelta: [-0.08, -0.18, 0.16],
    deflectPosDelta: [-0.10, 0.04, 0.04],
    deflectRotDelta: [0.18, -0.34, 0.34],
    channelPosDelta: [0.06, 0.12, -0.095],
    channelRotDelta: [-0.12, -0.14, 0.08],
    breathAmp: 0.012,
  },
  void_reliquary_lantern: {
    scale: 0.347,
    restPos: [-0.42, -0.24, -0.58],
    restRot: [0.05, 0.32, -0.06],
    guardPosDelta: [0.085, 0.075, 0.04],
    guardRotDelta: [-0.08, -0.18, 0.15],
    deflectPosDelta: [-0.10, 0.04, 0.04],
    deflectRotDelta: [0.16, -0.34, 0.32],
    channelPosDelta: [0.06, 0.125, -0.095],
    channelRotDelta: [-0.10, -0.16, 0.08],
    breathAmp: 0.013,
  },
  // Back-gear archetypes are never mounted in first-person; retained for total type safety.
  ranger_quiver: KITE_SHIELD_PROFILE,
  sovereign_scabbard: KITE_SHIELD_PROFILE,
};

function sanitizeUnit(v: number): number {
  return Number.isFinite(v) ? clamp(v, 0, 1) : 0;
}

function sanitizeDt(dt: number): number {
  return Number.isFinite(dt) && dt > 0 ? Math.min(dt, MAX_STEP_DT) : 0;
}

function expApproach(current: number, target: number, rate: number, dt: number): number {
  if (dt <= 0) return current;
  const alpha = 1 - Math.exp(-dt * rate);
  return current + (target - current) * alpha;
}

/**
 * First-person camera-space left-hand offhand viewmodel controller.
 * Mount `view.group` directly into `gfx.handScene` (camera space: `-Z` forward, `-X` left, `+Y` up).
 */
export class FirstPersonOffhandView {
  readonly group = new THREE.Group();
  readonly armPivot = new THREE.Group();
  readonly wristPivot = new THREE.Group();
  readonly mountPivot = new THREE.Group();

  private activeKey: OffhandKey | null = null;
  private activeCategory: OffhandCategory | null = null;
  private activeModel: THREE.Group | null = null;

  // Resolution cache avoids per-frame string normalization in steady state
  private hasResolutionCache = false;
  private lastHeldId = '';
  private lastArmorTier = NaN;
  private lastRelicId = '';
  private resolvedKey: OffhandKey = 'iron_kite_shield';

  // Smoothed procedural animation state (zero per-frame allocations)
  private smoothGuard = 0;
  private smoothDeflect = 0;
  private smoothChannel = 0;
  private smoothMove = 0;
  private airDip = 0;
  private equipT = 0;
  private bobPhase = 0;
  private channelPhaseBoost = 0;
  private lastFiniteTime = 0;
  private disposed = false;

  constructor() {
    this.group.name = 'firstPersonOffhandRoot';
    this.group.frustumCulled = false;
    this.group.visible = false;

    this.armPivot.name = 'fpOffhandArmPivot';
    this.armPivot.frustumCulled = false;

    this.wristPivot.name = 'fpOffhandWristPivot';
    this.wristPivot.frustumCulled = false;

    this.mountPivot.name = 'fpOffhandMountPivot';
    this.mountPivot.frustumCulled = false;

    this.wristPivot.add(this.mountPivot);
    this.armPivot.add(this.wristPivot);
    this.group.add(this.armPivot);
  }

  /** Currently mounted first-person offhand archetype key, or `null` when cleared/unmounted. */
  currentKey(): string | null {
    return this.activeKey;
  }

  /**
   * Advances camera-space placement, guard-brace, deflect-recoil, arcane levitation,
   * stride bob, and articulated offhand rig animation (`updateOffhandAnim`).
   */
  update(dt: number, time: number, state: FirstPersonOffhandState): void {
    if (this.disposed) return;

    const safeDt = sanitizeDt(dt);
    let safeTime = this.lastFiniteTime;
    if (Number.isFinite(time)) {
      safeTime = Math.abs(time) > 1e6 ? time % PHASE_WRAP : time;
      this.lastFiniteTime = safeTime;
    }

    // Hide immediately in 3rd-person view without discarding cached model unnecessarily
    if (!state || !state.firstPerson) {
      this.group.visible = false;
      return;
    }

    // Hide cleanly when wielding a bow (left hand draws bowstring)
    if (state.isBow) {
      this.disposeActiveModel();
      return;
    }

    const heldId = typeof state.heldId === 'string' ? state.heldId : '';
    const armorTier = Number.isFinite(state.armorTier) ? Math.round(clamp(state.armorTier, 0, 10)) : 0;
    const relicId = typeof state.relicId === 'string' ? state.relicId : '';

    // Resolve archetype only when inputs actually change (zero steady-state string allocations)
    if (
      !this.hasResolutionCache
      || heldId !== this.lastHeldId
      || armorTier !== this.lastArmorTier
      || relicId !== this.lastRelicId
    ) {
      this.hasResolutionCache = true;
      this.lastHeldId = heldId;
      this.lastArmorTier = armorTier;
      this.lastRelicId = relicId;
      this.resolvedKey = resolveOffhandArchetype(heldId || null, armorTier, relicId || null);
    }

    const spec = ARCHETYPE_BY_KEY.get(this.resolvedKey) ?? OFFHAND_ARCHETYPES[0];

    // Never mount back-gear props (ranger_quiver / sovereign_scabbard) in first-person hand
    if (spec.category === 'backgear') {
      this.disposeActiveModel();
      return;
    }

    // Swap cached model only when the resolved offhand key changes
    if (this.activeKey !== spec.key || !this.activeModel) {
      const hadPrevious = this.activeModel !== null;
      if (this.activeModel) {
        disposeOffhandModel(this.activeModel);
        this.activeModel = null;
      }
      const built = buildOffhandModel(spec.key);
      built.frustumCulled = false;
      this.mountPivot.add(built);
      this.activeModel = built;
      this.activeKey = spec.key;
      this.activeCategory = spec.category;
      this.equipT = hadPrevious ? 1 : 0;
    }

    this.group.visible = true;

    const guardIn = sanitizeUnit(state.guardK);
    const deflectIn = sanitizeUnit(state.deflectK);
    const channelIn = sanitizeUnit(state.channelK);
    const moveIn = Number.isFinite(state.moveSpeed) && state.moveSpeed > 0
      ? clamp(state.moveSpeed / 5.5, 0, 1.3)
      : 0;
    const moveTarget = state.grounded ? moveIn : 0;

    // Asymmetric attack/recovery smoothing for snappy parry & weighted settle
    this.smoothGuard = expApproach(this.smoothGuard, guardIn, guardIn > this.smoothGuard ? 20 : 12, safeDt);
    this.smoothDeflect = expApproach(this.smoothDeflect, deflectIn, deflectIn > this.smoothDeflect ? 42 : 9.5, safeDt);
    this.smoothChannel = expApproach(this.smoothChannel, channelIn, channelIn > this.smoothChannel ? 16 : 10, safeDt);
    this.smoothMove = expApproach(this.smoothMove, moveTarget, 9.5, safeDt);
    this.airDip = expApproach(this.airDip, state.grounded ? 0 : -0.026, state.grounded ? 14 : 7, safeDt);
    if (this.equipT > 0 && safeDt > 0) {
      this.equipT = Math.max(0, this.equipT - safeDt * 5.2);
    }

    // Advance figure-8 walk-cycle bob phase & arcane channel phase boost
    if (safeDt > 0) {
      if (this.smoothMove > 0.004) {
        this.bobPhase = (this.bobPhase + safeDt * (5.0 + this.smoothMove * 4.4)) % PHASE_WRAP;
      }
      if (this.smoothChannel > 0.002) {
        this.channelPhaseBoost = (this.channelPhaseBoost + safeDt * this.smoothChannel * 1.45) % PHASE_WRAP;
      }
    }

    const profile = MOUNT_PROFILES[spec.key];
    const isFocus = this.activeCategory === 'focus';

    // Non-linear combat shaping curves (anticipation/overshoot/damped recovery)
    const guardCurve = smoothstep(0, 1, this.smoothGuard);
    const deflectSnap = easeOutBack(this.smoothDeflect, 2.05);
    const deflectExpo = easeOutExpo(this.smoothDeflect);
    const deflectRing = Math.sin(this.smoothDeflect * Math.PI * 2.0) * (1 - this.smoothDeflect) * 0.14;
    const channelCurve = smoothstep(0, 1, this.smoothChannel);
    const channelLift = easeOutExpo(this.smoothChannel);
    const equipDrop = this.equipT * this.equipT;

    const animTime = safeTime + this.channelPhaseBoost;

    // 1. Asymmetric idle breathing poise (steady under tight guard-brace)
    const idleDamp = 1 - guardCurve * 0.48;
    const breathY = Math.sin(safeTime * 2.15 + 0.55) * profile.breathAmp * idleDamp;
    const breathX = Math.cos(safeTime * 1.35 + 0.25) * (profile.breathAmp * 0.42) * idleDamp;
    const breathPitch = Math.cos(safeTime * 2.15 + 0.35) * (isFocus ? 0.022 : 0.014) * idleDamp;
    const breathRoll = Math.sin(safeTime * 1.75 + 0.9) * (isFocus ? 0.028 : 0.016) * idleDamp;

    // 2. Damped walk-cycle figure-8 sway
    const strideAmp = clamp(this.smoothMove, 0, 1.2) * (1 - guardCurve * 0.45);
    const bobX = Math.cos(this.bobPhase) * 0.017 * strideAmp;
    const bobY = Math.sin(this.bobPhase * 2) * 0.013 * strideAmp;
    const bobRoll = -Math.cos(this.bobPhase) * 0.03 * strideAmp;

    // 3. Arcane focus levitation harmonic hover during channeling
    const focusHoverY = isFocus ? Math.sin(animTime * 4.4) * 0.011 * channelCurve : 0;
    const focusHoverX = isFocus ? Math.cos(animTime * 3.1) * 0.005 * channelCurve : 0;

    // Compose camera-space arm position (strictly anchored in bottom-left viewport, center crosshair clear)
    const px =
      profile.restPos[0]
      + profile.guardPosDelta[0] * guardCurve
      + profile.deflectPosDelta[0] * deflectSnap
      + profile.channelPosDelta[0] * channelLift
      + breathX
      + bobX
      + focusHoverX;

    const py =
      profile.restPos[1]
      + profile.guardPosDelta[1] * guardCurve
      + profile.deflectPosDelta[1] * deflectSnap
      + profile.channelPosDelta[1] * channelLift
      + breathY
      + bobY
      + focusHoverY
      + this.airDip
      - equipDrop * 0.055;

    const pz =
      profile.restPos[2]
      + profile.guardPosDelta[2] * guardCurve
      + profile.deflectPosDelta[2] * deflectExpo
      + profile.channelPosDelta[2] * channelLift;

    this.armPivot.position.set(px, py, pz);
    this.armPivot.rotation.set(
      breathPitch - equipDrop * 0.14,
      0,
      breathRoll + bobRoll,
    );

    // Compose wrist orientation (angled ward tilt on guard, explosive wrist roll on deflect, levitation poise on channel)
    const deflectRotWeight = deflectExpo + deflectRing;
    const rx =
      profile.restRot[0]
      + profile.guardRotDelta[0] * guardCurve
      + profile.deflectRotDelta[0] * deflectRotWeight
      + profile.channelRotDelta[0] * channelCurve;

    const ry =
      profile.restRot[1]
      + profile.guardRotDelta[1] * guardCurve
      + profile.deflectRotDelta[1] * deflectSnap
      + profile.channelRotDelta[1] * channelCurve;

    const rz =
      profile.restRot[2]
      + profile.guardRotDelta[2] * guardCurve
      + profile.deflectRotDelta[2] * deflectRotWeight
      + profile.channelRotDelta[2] * channelCurve;

    this.wristPivot.rotation.set(rx, ry, rz);

    // Subtle scale surge on deflect snap & arcane focus channel
    const mountScale = profile.scale * (1 + deflectExpo * 0.035 + (isFocus ? channelCurve * 0.045 : 0));
    this.mountPivot.scale.setScalar(mountScale);

    // Drive Lane B11's sculpted offhand rig sub-part animations (ward rings, pages, gimbals, sigil, HDR clamp <= 1.80)
    updateOffhandAnim(
      this.activeModel,
      animTime,
      this.smoothGuard,
      this.smoothDeflect,
      this.smoothChannel,
    );
  }

  private disposeActiveModel(): void {
    if (this.activeModel) {
      disposeOffhandModel(this.activeModel);
      this.activeModel = null;
    }
    this.activeKey = null;
    this.activeCategory = null;
    this.equipT = 0;
    this.group.visible = false;
  }

  /** Detaches and disposes the currently cached offhand model, hiding the view until next update. */
  clear(): void {
    this.disposeActiveModel();
    this.hasResolutionCache = false;
    this.lastHeldId = '';
    this.lastArmorTier = NaN;
    this.lastRelicId = '';
  }

  /** Idempotently frees all GPU resources owned by this viewmodel and detaches it from its parent scene. */
  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.clear();
    if (this.group.parent) {
      this.group.parent.remove(this.group);
    }
  }
}
