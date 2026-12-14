import * as THREE from 'three';
import { easeOutBack, WeaponTrailRibbon } from './bossRig';
import { backswing } from './bossMotion';
import { type BossPose, pivot, Carving, carvedMaterial, sides, tau } from './reliquarySculpt';
import { briar, colossusCore, colossusHip, dolmen, oak, stoneEnd, stoneLimb, terrace } from './colossusSculpt';
import { bell, cathedral, censer, cuff, cowl, lantern, seal, sleeve, vestment } from './wardenSculpt';

function limb(parent: THREE.Group, s: number, warden: boolean) {
  const suffix = s < 0 ? 'L' : 'R';
  const shoulder = pivot(parent, 'shoulder' + suffix, s * (warden ? 1.21 : 2.15), warden ? 0.41 : 0.94);
  const upper = pivot(shoulder, 'upperArm' + suffix);
  const elbow = pivot(upper, 'elbow' + suffix, 0, warden ? -1.04 : -1.46);
  const fore = pivot(elbow, 'forearm' + suffix);
  const wrist = pivot(fore, 'wrist' + suffix, 0, warden ? -1 : -1.21);
  const end = pivot(wrist, (warden ? 'focus' : 'fist') + suffix);
  const pauldron = pivot(shoulder, 'pauldron' + suffix, 0, 0.13, -0.05);
  const base = pivot(end, 'trailBase', 0, warden ? 0.01 : -0.18, -0.12);
  const tip = pivot(end, 'trailTip', 0, warden ? -0.67 : -0.73, warden ? 0 : 0.44);
  return { s, shoulder, upper, elbow, fore, wrist, end, pauldron, base, tip };
}

function leg(parent: THREE.Group, s: number, warden: boolean) {
  const suffix = s < 0 ? 'L' : 'R';
  const hip = pivot(parent, 'hip' + suffix, s * (warden ? 0.25 : 0.94));
  const thigh = pivot(hip, 'thigh' + suffix);
  const knee = pivot(thigh, 'knee' + suffix, 0, -1.02);
  const shin = pivot(knee, 'shin' + suffix);
  const ankle = pivot(shin, 'ankle' + suffix, 0, -1.02);
  const foot = pivot(ankle, 'foot' + suffix);
  return { s, hip, thigh, knee, shin, ankle, foot };
}

export class TitanView {
  readonly root = new THREE.Group();
  private readonly pelvis = pivot(this.root, 'pelvis');
  private readonly spine = pivot(this.pelvis, 'spine', 0, 0.36);
  private readonly chest = pivot(this.spine, 'chest', 0, 0.93);
  private readonly neck = pivot(this.chest, 'neck');
  private readonly head = pivot(this.neck, 'head');
  private readonly arms: ReturnType<typeof limb>[] = [];
  private readonly legs: ReturnType<typeof leg>[] = [];
  private readonly trails: WeaponTrailRibbon[] = [];
  private readonly extras: THREE.Group[] = [];
  private readonly awoken: THREE.Mesh[] = [];
  private readonly material: THREE.ShaderMaterial;
  private readonly warden: boolean;
  private readonly bounds = new THREE.Box3();
  private readonly scratch = new THREE.Vector3();
  private readonly lastPosition = new THREE.Vector3();
  private lastYaw = 0;
  private lag = 0;
  private swing = 0;
  private descent = 0;
  private lastLeft = 0;
  private readonly armPose = { active: 0, drive: 0, hit: 0, follow: 0 };
  private restart?: typeof this.armPose;
  private breathPhase = 0;
  private started = false;

  private carve(parent: THREE.Group, draw: (m: Carving) => void) {
    const c = new Carving();
    draw(c);
    return c.mesh(parent, this.material);
  }

  constructor(private readonly scene: THREE.Scene, readonly key: string) {
    const w = this.warden = key === 'b_warden';
    this.material = carvedMaterial(w ? 0x66dbff : 0x87ff45, w ? 0.08 : 0.24);
    this.root.name = key;
    this.root.matrixAutoUpdate = false;
    this.neck.position.set(0, w ? 0.59 : 1.13, w ? 0 : 0.47);
    this.head.position.set(0, w ? 0.52 : 0.57, w ? 0.09 : 0.44);
    this.carve(this.head, w ? cowl : dolmen);
    this.carve(this.chest, w ? vestment : colossusCore);
    this.carve(this.pelvis, w ? bell : colossusHip);
    this.carve(this.spine, m => {
      m.loft(0x242b2e, [[-0.46, 0.78, 0.6], [-0.15, 0.9, 0.69], [0.11, 0.83, 0.63],
        [0.38, 0.88, 0.68], [0.7, 0.92, 0.71], [0.93, 0.83, 0.65]]);
    }).scale.setScalar(w ? 0.7 : 1);
    this.carve(this.neck, m => {
      m.loft(0x222629, [[-0.24, 0.43, 0.47], [0, 0.45, 0.42], [0.19, 0.38, 0.39, 0.08],
        [0.43, 0.34, 0.32, 0.14], [0.65, 0.31, 0.32, 0.21]]);
    });
    for (const s of sides) {
      const arm = limb(this.chest, s, w), lower = leg(this.pelvis, s, w);
      this.arms.push(arm);
      this.legs.push(lower);
      this.carve(arm.pauldron, m => w ? cathedral(m, s) : terrace(m, s));
      this.carve(arm.upper, m => w ? sleeve(m, false) : stoneLimb(m, true, false, s));
      this.carve(arm.fore, m => w ? sleeve(m, true) : stoneLimb(m, true, true, s));
      if (!w) {
        this.awoken.push(this.carve(arm.fore, m => {
          m.cord(0x82ce34, [[0, 0.04, 0.899], [-0.12 * s, -0.197, 0.94],
            [0.03 * s, -0.367, 0.97], [-0.16 * s, -0.7, 0.9]], [0.015, 0.025, 0.018, 0.003], 0.92, 4);
          for (const y of [-0.9, -1]) m.ring(0x82ce34, [0, y, 0], 0.835, 0.83, 0.018, 0.87, 8, true);
        }));
      }
      this.carve(arm.end, m => w ? cuff(m) : stoneEnd(m, true, s));
      if (w) {
        // Dark articulated vestments inside the bell, with pointed gilt shoes.
        for (const part of [lower.thigh, lower.shin]) this.carve(part, m => {
          m.loft(0x262c47, [[-1.09, 0.114, 0.12], [-0.87, 0.158, 0.16], [-0.5, 0.179, 0.19],
            [-0.21, 0.206, 0.23], [0, 0.2, 0.22], [0.09, 0.13, 0.12]]);
        });
        this.carve(lower.foot, m => {
          m.loft(0x635138, [[-0.22, 0.08, 0.13, 0.15], [-0.16, 0.15, 0.29, 0.14],
            [-0.09, 0.16, 0.34, 0.13], [0, 0.145, 0.25, 0.06], [0.14, 0.11, 0.14]], 8, -0.74);
        });
      } else {
        this.carve(lower.thigh, m => stoneLimb(m, false, false, s));
        this.carve(lower.shin, m => stoneLimb(m, false, true, s));
        this.carve(lower.foot, m => stoneEnd(m, false, s));
      }
      this.trails.push(new WeaponTrailRibbon(scene, [0.012, 0.02, 0.032],
        w ? [0.26, 1.13, 1.57] : [0.55, 1.57, 0.16], 24, 0.27, true));
    }

    if (w) {
      for (let i = 0; i < 2; i++) {
        const halo = pivot(this.root, 'seal' + i, 0, 4.47, -1.06 + i * 0.14);
        this.carve(halo, m => seal(m, i === 1));
        if (!i) this.awoken.push(this.carve(halo, m => {
          for (let j = 0; j < 16; j++) m.at([0, 0, 0], [0, 0, (j + 0.5) * tau / 16], () => {
            m.gem(0x24477e, [0, 2.42, 0], 0.118, 0.356, 0.086, -0.72, 4);
            m.gem(0x81caff, [0, 2.43, 0.073], 0.053, 0.241, 0.041, 1, 4);
          });
        }));
        this.extras.push(halo);
      }
      const clapper = pivot(this.pelvis, 'clapper', 0, -1.15, 0.42);
      this.carve(clapper, m => {
        m.cord(0x443426, [[0, 0, 0], [0, -0.94, 0]], 0.065);
      });
      this.carve(pivot(clapper, 'pendant', 0, -0.96), lantern);
      this.extras.push(clapper);
      for (const s of sides) {
        const chain = pivot(this.pelvis, 'chain' + s, 0.44 * s, -0.12, 0.74);
        this.carve(chain, censer);
        this.extras.push(chain);
      }
      for (let i = 0; i < 4; i++) {
        const lamp = pivot(this.root, 'lantern' + i);
        this.carve(lamp, lantern);
        this.extras.push(lamp);
      }
    } else {
      const tree = pivot(this.arms[1].pauldron, 'oak', 0, 0.89, -0.18);
      this.carve(tree, oak);
      this.extras.push(tree);
      for (const s of [-1, 0, 1]) {
        const root = pivot(this.chest, 'briar' + s, 1.14 * s, 1.23, -0.78);
        this.carve(root, m => briar(m, s || -1));
        this.extras.push(root);
      }
    }
    scene.add(this.root);
  }

  update(base: THREE.Matrix4, pose: BossPose, anchors: Float32Array) {
    const { time, dt, phase, stagger, kind, live, scale } = pose;
    const w = this.warden, slam = kind === 'slam', charge = kind === 'charge';
    const spread = kind === 'crossGrid' || kind === 'ring' || kind === 'summon';
    // Integrate the frequency change. Multiplying absolute time by the new
    // frequency can put the body on the opposite side of a breath in one frame.
    if (!this.started) this.breathPhase = time * 2;
    else this.breathPhase += dt * (2 + phase * 0.36);
    const breath = Math.sin(this.breathPhase);
    const step = Math.sin(pose.stride) * pose.walk;
    const fury = phase > 0 ? 1 : 0;
    for (const mesh of this.awoken) mesh.visible = phase > 0;
    const u = this.material.uniforms;
    this.root.visible = true;
    this.root.matrix.copy(base);
    if (!w) {
      // The old squash moves the ground plane. Only the upper rig compresses
      // here so ankle height stays independent of the attack curve.
      const e = base.elements;
      this.root.matrix.makeRotationY(pose.yaw).scale(this.scratch.setScalar(scale))
        .setPosition(e[12], pose.ground, e[14]);
    }
    this.root.matrixWorldNeedsUpdate = true;
    const pos = this.scratch.setFromMatrixPosition(this.root.matrix);
    const jumped = this.started && pos.distanceToSquared(this.lastPosition) > 16;
    if (this.started && dt > 0 && !jumped) {
      const dy = (pos.y - this.lastPosition.y) / dt;
      const yawRate = Math.sin(pose.yaw - this.lastYaw) / dt;
      const speed = Math.hypot(pos.x - this.lastPosition.x, pos.z - this.lastPosition.z) / dt;
      const target = THREE.MathUtils.clamp(dy * 0.026 + yawRate * 0.043 + speed * 0.012, -0.32, 0.32);
      this.lag += (target - this.lag) * (1 - Math.exp(-10 * dt));
    }
    this.lastPosition.copy(pos);
    this.lastYaw = pose.yaw;
    this.started = true;
    // The leaping Colossus releases the wind signal on the way down. Start
    // the arm swing in flight and carry the pose through the landing pulse.
    if (!slam || stagger > 0 || (!pose.air && !pose.strikeLeft)) this.descent = 0;
    else if (pose.air && pose.vy < -22 && !pose.strikeLeft) {
      this.descent = Math.min(0.34, this.descent + dt * 2.5);
    }
    const strikeLeft = this.descent > 0
      ? (1 - this.descent) * (pose.strikeLeft || 1)
      : pose.strikeLeft;
    // Strike is a countdown. Preserve the last coiled pose through release,
    // drive hips first, wrists last, then settle back to guard.
    let active = (1 - stagger) * (strikeLeft > 0 ? THREE.MathUtils.smoothstep(strikeLeft, 0, 0.57) : pose.wind);
    const snap = (delay: number) => strikeLeft <= 0 ? 0 :
      easeOutBack(THREE.MathUtils.smoothstep(1 - strikeLeft - delay, 0, w ? 0.33 : 0.37), 0.84) * active;
    let drive = snap(0), hit = snap(0.06), follow = snap(0.13);
    // Carry each joint's progress through a burst. A landing is already
    // continuous with the aerial swing via descent, so it needs no restart.
    if (strikeLeft > this.lastLeft && this.lastLeft > 0 && !this.descent) this.restart = { ...this.armPose };
    if (strikeLeft < 0.58 || jumped || !live) this.restart = undefined;
    if (this.restart) {
      const mix = THREE.MathUtils.smoothstep(1 - strikeLeft, 0, 0.42);
      active = THREE.MathUtils.lerp(this.restart.active, active, mix);
      drive = THREE.MathUtils.lerp(this.restart.drive, drive, mix) - this.restart.drive * 0.21 * backswing(strikeLeft);
      hit = THREE.MathUtils.lerp(this.restart.hit, hit, mix) - this.restart.hit * 0.34 * backswing(strikeLeft, 0.04);
      follow = THREE.MathUtils.lerp(this.restart.follow, follow, mix) - this.restart.follow * 0.41 * backswing(strikeLeft, 0.08);
    }
    this.lastLeft = strikeLeft;
    this.armPose.active = active;
    this.armPose.drive = drive;
    this.armPose.hit = hit;
    this.armPose.follow = follow;
    const coil = active - drive;
    const plant = !w && slam ? THREE.MathUtils.smoothstep(follow, 0.45, 1.02) : 0;
    const impact = Math.max(0, 1 - Math.abs(strikeLeft - 0.62) * 5) * (1 - stagger);
    const targetSwing = -0.28 * coil + 0.48 * hit + this.lag;
    this.swing += (targetSwing - this.swing) * (1 - Math.exp(-8 * dt));
    u.light.value = pose.light;
    u.flash.value = pose.flash;
    u.surge.value = 0.66 + 0.085 * breath + 0.28 * phase + 0.56 * active + 0.54 * impact;

    this.pelvis.position.set(0.06 * breath + 0.11 * step,
      w ? 2.77 - 0.17 * stagger : 2.19 - 0.24 * coil - 0.26 * drive - 0.32 * plant - 0.39 * stagger - 0.055 * Math.abs(step),
      0.18 * drive);
    this.pelvis.rotation.set(w ? 0.055 * breath + this.lag * 0.45 : 0,
      0.07 - 0.23 * active + 0.4 * drive + 0.11 * step, w ? -this.lag * 0.28 : 0);
    this.spine.rotation.set(0.055 - 0.17 * coil + (slam ? 0.37 : 0.13) * hit + stagger * 0.24,
      -0.16 - 0.21 * active + 0.31 * hit, 0.023 * breath);
    this.chest.rotation.set(0.03 + 0.021 * breath - 0.18 * active + (slam ? 0.57 : 0.26) * hit + 0.21 * stagger,
      -0.08 - 0.19 * active + 0.33 * follow - 0.14 * step + pose.turn * 0.08,
      0.04 + 0.055 * active - 0.12 * hit);
    this.chest.position.y = 0.93 + (0.031 * breath + 0.075 * fury) * (1 - plant) - 0.13 * plant;
    this.neck.rotation.set(-0.04 - 0.21 * hit + 0.04 * active, -0.27 * this.chest.rotation.y, 0);
    this.head.rotation.set(0.06 + 0.03 * breath + 0.24 * coil - 0.19 * hit + 0.33 * stagger,
      pose.aim * 0.54 + Math.sin(time * 0.84) * 0.07 - 0.5 * this.spine.rotation.y, -0.04);

    for (const { s, hip, thigh, knee, ankle, foot } of this.legs) {
      const tuck = (w || pose.air) ? (s > 0 ? 0.35 : 0.12) + 0.17 * fury : 0;
      const lift = 0.25 * Math.max(0, s * Math.cos(pose.stride)) * pose.walk + tuck;
      const reach = s * (0.23 + 0.46 * step) - this.pelvis.position.z;
      const depth = (w ? 1.88 : this.pelvis.position.y - 0.32) - lift;
      const bend = Math.acos(THREE.MathUtils.clamp(Math.hypot(depth, reach) / 2.04, 0, 1));
      hip.rotation.y = -this.pelvis.rotation.y;
      thigh.rotation.x = -Math.atan2(reach, depth) - bend;
      knee.rotation.x = 2 * bend;
      ankle.rotation.x = -thigh.rotation.x - knee.rotation.x + (w ? 0.35 : 0.23 * lift);
      foot.rotation.y = s * 0.14;
    }
    this.arms.forEach(({ s, shoulder, upper, elbow, fore, wrist, pauldron, base, tip }, i) => {
      const lead = s < 0 ? 1 : 0.68;
      const reach = slam || spread ? 1 : lead;
      const thrust = charge ? pose.open * (1 - stagger) : 0;
      shoulder.position.y = w ? 0.41 : 0.94 - 0.18 * plant;
      shoulder.rotation.y = s * (-0.09 - 0.16 * active + 0.22 * hit);
      upper.rotation.set(
        -0.09 + 0.09 * s + 0.045 * breath - s * step * 0.38 + (w && spread ? s * 0.39 * hit : 0)
          - (slam ? 2.16 : w ? 0.99 : 0.62) * active * reach
          + (slam ? 0.91 : w ? -0.41 : -0.58) * hit * reach - thrust * lead * 0.52 + 0.19 * stagger
          + plant * (s < 0 ? 0.16 : 0.08),
        -s * (0.05 + 0.27 * coil), s * ((w ? 0.42 : 0.19) + 0.06 * fury + 0.16 * coil
          + (spread ? (w ? 0.53 : 0.86) : 0.04) * hit - 0.1 * stagger));
      elbow.rotation.x = -(w ? 0.68 : 0.41) - 0.18 * lead - 0.22 * active + (w ? 0.62 : 0.59) * follow;
      fore.rotation.y = s * (0.11 + 0.24 * active - 0.17 * follow);
      wrist.rotation.set(0.13 + 0.09 * breath - 0.35 * active + 0.42 * follow, -s * 0.14, s * 0.15);
      pauldron.rotation.z = s * (0.08 + 0.2 * coil - 0.12 * this.swing);
      pauldron.rotation.x = -0.22 * coil + 0.09 * this.swing;
      const trail = this.trails[i];
      if (!live || jumped || stagger >= 0.25) trail.clear();
      else trail.update(dt, time, base, tip, strikeLeft > 0.29 || thrust > 0.4);
      tip.getWorldPosition(this.scratch).toArray(anchors, 3 * i);
    });

    if (w) {
      const [outer, inner, clapper, left, right] = this.extras;
      outer.rotation.z = pose.spin * 0.23 + time * 0.12;
      inner.rotation.z = -pose.spin * 0.32 - time * 0.24;
      inner.scale.setScalar(1 + 0.13 * fury + 0.08 * active);
      clapper.rotation.x = this.swing * 0.83 + Math.sin(time * 2.4) * 0.17;
      left.rotation.set(-0.55 - this.swing * 0.32, 0, -0.26 - 0.15 * breath);
      right.rotation.set(-0.6 - this.swing * 0.35, 0, 0.23 - 0.14 * breath);
      for (let i = 0; i < 4; i++) {
        const lamp = this.extras[5 + i], a = i * tau / 4 + time * 0.38 + pose.spin * 0.24;
        const r = 2.85 + 0.39 * fury + 0.44 * active;
        lamp.position.set(r * Math.cos(a), 2.46 + 0.62 * Math.sin(2 * a) + 0.48 * active + 0.3 * phase, r * Math.sin(a));
        lamp.rotation.set(0.13 * Math.sin(time + a), a, this.swing * Math.cos(a));
      }
    } else {
      this.extras[0].rotation.set(-this.swing * 0.56, 0.022 * breath, 0.043 * breath - this.lag * 0.45);
      for (let i = 1; i < 4; i++) {
        const branch = this.extras[i];
        branch.visible = phase > 0;
        branch.rotation.set(-0.48 + Math.sin(time * 2.9 + i) * 0.18 + this.swing, i * 0.63,
          (2 - i) * 0.39 + Math.sin(time * 2.1 + i) * 0.29);
      }
    }
  }

  get crownHeight() {
    return this.bounds.setFromObject(this.root).max.y;
  }

  get activeTrailSegments() {
    return this.trails.reduce((n, t) => n + (t.mesh.visible ? t.mesh.geometry.drawRange.count / 6 : 0), 0);
  }

  dispose() {
    this.root.removeFromParent();
    this.root.traverse(obj => { if (obj instanceof THREE.Mesh) obj.geometry.dispose(); });
    this.material.dispose();
    for (const trail of this.trails) trail.dispose(this.scene);
  }
}
