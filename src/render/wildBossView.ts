import * as THREE from 'three';
import { easeOutBack, WeaponTrailRibbon, type RGB } from './bossRig';
import { type BossPose, Carving, carvedMaterial, pivot, type Point } from './reliquarySculpt';
import { buildHart } from './hartSculpt';
import { buildSporemother } from './sporemotherSculpt';
import { buildLuminarch } from './luminarchSculpt';
import { buildSovereign } from './sovereignSculpt';

interface Trace {
  base: THREE.Group;
  tip: THREE.Group;
  trail: WeaponTrailRibbon;
}

export type Animate = (pose: BossPose, motion: WildBossView) => void;

// The global pose and the limbs must start releasing on the same frame.
export function wildRelease(strikeLeft: number, delay = 0) {
  const t = THREE.MathUtils.smoothstep(1 - strikeLeft - delay, 0, 0.49);
  return easeOutBack(t, 0.78);
}

const sculpts = {
  b_hart: buildHart,
  b_sporemother: buildSporemother,
  b_luminarch: buildLuminarch,
  b_sovereign: buildSovereign,
};
export function hasWildSculpt(key: string): key is keyof typeof sculpts {
  return Object.hasOwn(sculpts, key);
}

// Independent rigs share the world-space sampling and attack envelope.
export class WildBossView {
  readonly root = new THREE.Group();
  private readonly material: THREE.ShaderMaterial;
  private readonly traces: Trace[] = [];
  private readonly bounds = new THREE.Box3();
  private readonly position = new THREE.Vector3();
  private readonly previous = new THREE.Vector3();
  private readonly animate: Animate;
  private lastYaw = 0;
  private started = false;
  coil = 0;
  hit = 0;
  follow = 0;
  lag = 0;
  sway = 0;
  bloom = 0;
  flare = 0;

  constructor(private readonly scene: THREE.Scene, readonly key: keyof typeof sculpts) {
    this.root.name = key;
    this.root.matrixAutoUpdate = false;
    this.material = carvedMaterial(null, key === 'b_sovereign' ? 0.31 : key === 'b_sporemother' ? 0.16 : 0.1);
    this.animate = sculpts[key](this);
    scene.add(this.root);
  }

  carve(parent: THREE.Group, draw: (m: Carving) => void) {
    const c = new Carving();
    draw(c);
    return c.mesh(parent, this.material);
  }

  trace(parent: THREE.Group, from: Point, to: Point, rim: RGB) {
    this.traces.push({
      base: pivot(parent, 'trailBase', ...from), tip: pivot(parent, 'trailTip', ...to),
      trail: new WeaponTrailRibbon(this.scene, [0.018, 0.011, 0.046], rim, 24, 0.26, true),
    });
  }

  update(base: THREE.Matrix4, pose: BossPose, anchors: Float32Array) {
    const { time, dt, stagger, strikeLeft, wind, open, kind, live } = pose;
    this.root.visible = true;
    this.root.matrix.copy(base);
    if (this.key === 'b_hart') {
      // Ground-relative leg targets and rearing are solved by the skeleton.
      this.root.matrix.makeRotationY(pose.yaw).scale(this.position.setScalar(pose.scale))
        .setPosition(base.elements[12], pose.ground, base.elements[14]);
    }
    this.root.matrixWorldNeedsUpdate = true;
    const pos = this.position.setFromMatrixPosition(this.root.matrix);
    const jump = this.started && pos.distanceToSquared(this.previous) > 16;
    const active = (1 - stagger) * (strikeLeft > 0 ? THREE.MathUtils.smoothstep(strikeLeft, 0, 0.6) : wind);
    const snap = (delay: number) => strikeLeft > 0 ? active * wildRelease(strikeLeft, delay) : 0;
    this.coil = active - snap(0);
    this.hit = snap(0.05);
    this.follow = snap(0.13);
    const unfold = this.started ? 1 - Math.exp(-dt * 6) : 1;
    this.bloom += ((pose.phase > 0 ? 1 : 0) - this.bloom) * unfold;
    this.flare += ((pose.phase > 1 ? 1 : 0) - this.flare) * unfold;
    if (jump) this.sway = this.lag = 0;
    if (this.started && !jump && dt > 0) {
      const yaw = Math.sin(pose.yaw - this.lastYaw) / dt;
      const speed = (Math.cos(pose.yaw) * (pos.z - this.previous.z) +
        Math.sin(pose.yaw) * (pos.x - this.previous.x)) / dt;
      const pull = speed * 0.019 + (pos.y - this.previous.y) * 0.016 / dt + this.hit * 0.42 - this.coil * 0.29;
      const k = 1 - Math.exp(-dt * 9);
      this.sway += (THREE.MathUtils.clamp(yaw * 0.06, -0.48, 0.48) - this.sway) * k;
      this.lag += (THREE.MathUtils.clamp(pull, -0.54, 0.54) - this.lag) * k;
    }
    this.previous.copy(pos);
    this.lastYaw = pose.yaw;
    this.started = true;
    const u = this.material.uniforms;
    u.flash.value = pose.flash;
    u.light.value = pose.light;
    u.surge.value = 0.76 + 0.14 * pose.phase + 0.09 * Math.sin(time * 4) + active * 0.56 + this.hit * 0.23;
    this.animate(pose, this);
    this.traces.forEach(({ base, tip, trail }, i) => {
      if (!live || jump || stagger >= 0.25) trail.clear();
      else trail.update(dt, time, base, tip, strikeLeft > 0.24 || (kind === 'charge' && open > 0.38));
      tip.getWorldPosition(this.position).toArray(anchors, 3 * i);
    });
  }

  get crownHeight() {
    return this.bounds.setFromObject(this.root).max.y;
  }

  get activeTrailSegments() {
    return this.traces.reduce((n, t) => n + (t.trail.mesh.visible ? t.trail.mesh.geometry.drawRange.count / 6 : 0), 0);
  }

  dispose() {
    this.root.removeFromParent();
    this.root.traverse(obj => { if (obj instanceof THREE.Mesh) obj.geometry.dispose(); });
    this.material.dispose();
    for (const t of this.traces) t.trail.dispose(this.scene);
  }
}
