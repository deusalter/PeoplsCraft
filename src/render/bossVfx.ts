// Arena-scale procedural 3D VFX for boss encounters: expanding translucent shockwave domes,
// ground-hugging energy rings, sky-to-ground jagged lightning / judgement pillars, and sequential
// erupting ground-fissure spikes. Fully pre-pooled with zero per-frame allocations.
import * as THREE from 'three';

const DOME_POOL = 10;
const RING_POOL = 16;
const BOLT_POOL = 18;
const BOLT_SEGS = 4;
const FISSURE_POOL = 32;

const WHITE = new THREE.Color(0xffffff);
const TMP_COL = new THREE.Color();

const DOME_VERT = /* glsl */ `
out vec3 vLocal;
out vec3 vWorldN;
out vec3 vViewDir;
void main() {
  vLocal = position;
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vWorldN = normalize(mat3(modelMatrix) * normal);
  vViewDir = normalize(cameraPosition - wp.xyz);
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

const DOME_FRAG = /* glsl */ `
precision highp float;
in vec3 vLocal;
in vec3 vWorldN;
in vec3 vViewDir;
uniform vec3 uColor;
uniform vec3 uCore;
uniform float uOpacity;
uniform float uProgress;
uniform float uTime;
void main() {
  float ndv = abs(dot(normalize(vWorldN), normalize(vViewDir)));
  float fresnel = pow(1.0 - ndv, 2.1);
  float baseRim = smoothstep(0.32, 0.0, abs(vLocal.y)) * 0.85;
  float ripple = 0.84 + 0.16 * sin(vLocal.y * 20.0 - uTime * 11.0 + uProgress * 6.0);
  float shell = (0.16 + 0.84 * fresnel + baseRim) * ripple;
  vec3 col = mix(uColor, uCore, clamp(fresnel * 0.72 + baseRim * 0.5, 0.0, 1.0));
  float a = clamp(shell * uOpacity, 0.0, 1.0);
  if (a < 0.005) discard;
  gl_FragColor = vec4(col * a, a);
}
`;

interface DomeSlot {
  group: THREE.Group;
  shell: THREE.Mesh;
  shellMat: THREE.ShaderMaterial;
  ring: THREE.Mesh;
  ringMat: THREE.MeshBasicMaterial;
  active: boolean;
  t: number;
  dur: number;
  maxRadius: number;
}

interface RingSlot {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  active: boolean;
  t: number;
  dur: number;
  maxRadius: number;
}

interface BoltSlot {
  group: THREE.Group;
  core: THREE.Mesh;
  coreMat: THREE.MeshBasicMaterial;
  segs: THREE.Mesh[];
  sheathMat: THREE.MeshBasicMaterial;
  disc: THREE.Mesh;
  discMat: THREE.MeshBasicMaterial;
  active: boolean;
  t: number;
  dur: number;
  height: number;
  width: number;
  seed: number;
  lastStep: number;
}

interface FissureSlot {
  group: THREE.Group;
  outer: THREE.Mesh;
  outerMat: THREE.MeshBasicMaterial;
  inner: THREE.Mesh;
  innerMat: THREE.MeshBasicMaterial;
  active: boolean;
  delay: number;
  t: number;
  dur: number;
  baseY: number;
  sx: number;
  sy: number;
  sz: number;
  seed: number;
}

/** Deterministic cheap hash in [-1, 1] for lightning segment jitter without allocations. */
function jitter(seed: number, idx: number, step: number): number {
  const v = Math.sin(seed * 12.9898 + idx * 78.233 + step * 37.719) * 43758.5453;
  return (v - Math.floor(v)) * 2 - 1;
}

export class BossVfx {
  readonly group = new THREE.Group();

  private domeGeo: THREE.SphereGeometry;
  private domeRingGeo: THREE.TorusGeometry;
  private ringGeo: THREE.TorusGeometry;
  private boltCoreGeo: THREE.CylinderGeometry;
  private boltSegGeo: THREE.BoxGeometry;
  private boltDiscGeo: THREE.RingGeometry;
  private spikeOuterGeo: THREE.ConeGeometry;
  private spikeInnerGeo: THREE.ConeGeometry;

  private domes: DomeSlot[] = [];
  private rings: RingSlot[] = [];
  private bolts: BoltSlot[] = [];
  private fissuresPool: FissureSlot[] = [];

  constructor() {
    this.group.renderOrder = 8;

    // Shared pre-allocated geometries
    this.domeGeo = new THREE.SphereGeometry(1, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.55);
    this.domeRingGeo = new THREE.TorusGeometry(1, 0.085, 8, 28);
    this.ringGeo = new THREE.TorusGeometry(1, 0.11, 8, 28);

    this.boltCoreGeo = new THREE.CylinderGeometry(0.18, 0.28, 1, 6);
    this.boltCoreGeo.translate(0, 0.5, 0);
    this.boltSegGeo = new THREE.BoxGeometry(1, 1, 1);
    this.boltDiscGeo = new THREE.RingGeometry(0.3, 1.8, 16);
    this.boltDiscGeo.rotateX(-Math.PI / 2);

    this.spikeOuterGeo = new THREE.ConeGeometry(0.55, 2.6, 5);
    this.spikeOuterGeo.translate(0, 1.3, 0);
    this.spikeInnerGeo = new THREE.ConeGeometry(0.32, 2.1, 5);
    this.spikeInnerGeo.translate(0, 1.05, 0);

    // 1. Domes pool (10)
    for (let i = 0; i < DOME_POOL; i++) {
      const group = new THREE.Group();
      group.visible = false;
      const shellMat = new THREE.ShaderMaterial({
        vertexShader: DOME_VERT,
        fragmentShader: DOME_FRAG,
        side: THREE.DoubleSide,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        toneMapped: false,
        uniforms: {
          uColor: { value: new THREE.Color(0xffffff) },
          uCore: { value: new THREE.Color(0xffffff) },
          uOpacity: { value: 0 },
          uProgress: { value: 0 },
          uTime: { value: 0 },
        },
      });
      const shell = new THREE.Mesh(this.domeGeo, shellMat);
      shell.frustumCulled = false;
      shell.renderOrder = 8;

      const ringMat = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        toneMapped: false,
      });
      const ring = new THREE.Mesh(this.domeRingGeo, ringMat);
      ring.rotation.x = Math.PI / 2;
      ring.position.y = 0.08;
      ring.frustumCulled = false;
      ring.renderOrder = 8;

      group.add(shell, ring);
      this.group.add(group);
      this.domes.push({ group, shell, shellMat, ring, ringMat, active: false, t: 0, dur: 0.75, maxRadius: 10 });
    }

    // 2. Rings pool (16)
    for (let i = 0; i < RING_POOL; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        toneMapped: false,
      });
      const mesh = new THREE.Mesh(this.ringGeo, mat);
      mesh.rotation.x = Math.PI / 2;
      mesh.visible = false;
      mesh.frustumCulled = false;
      mesh.renderOrder = 8;
      this.group.add(mesh);
      this.rings.push({ mesh, mat, active: false, t: 0, dur: 0.55, maxRadius: 12 });
    }

    // 3. Bolts pool (18)
    for (let i = 0; i < BOLT_POOL; i++) {
      const group = new THREE.Group();
      group.visible = false;

      const coreMat = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        toneMapped: false,
      });
      const core = new THREE.Mesh(this.boltCoreGeo, coreMat);
      core.frustumCulled = false;
      core.renderOrder = 8;
      group.add(core);

      const sheathMat = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        toneMapped: false,
      });
      const segs: THREE.Mesh[] = [];
      for (let s = 0; s < BOLT_SEGS; s++) {
        const seg = new THREE.Mesh(this.boltSegGeo, sheathMat);
        seg.frustumCulled = false;
        seg.renderOrder = 8;
        group.add(seg);
        segs.push(seg);
      }

      const discMat = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        toneMapped: false,
      });
      const disc = new THREE.Mesh(this.boltDiscGeo, discMat);
      disc.position.y = 0.12;
      disc.frustumCulled = false;
      disc.renderOrder = 8;
      group.add(disc);

      this.group.add(group);
      this.bolts.push({
        group, core, coreMat, segs, sheathMat, disc, discMat,
        active: false, t: 0, dur: 0.48, height: 35, width: 1, seed: 0, lastStep: -1,
      });
    }

    // 4. Fissures pool (32)
    for (let i = 0; i < FISSURE_POOL; i++) {
      const group = new THREE.Group();
      group.visible = false;

      const outerMat = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 1,
        depthWrite: true,
        blending: THREE.NormalBlending,
        toneMapped: false,
      });
      const outer = new THREE.Mesh(this.spikeOuterGeo, outerMat);
      outer.frustumCulled = false;
      outer.renderOrder = 7;

      const innerMat = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.9,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        toneMapped: false,
      });
      const inner = new THREE.Mesh(this.spikeInnerGeo, innerMat);
      inner.position.y = 0.12;
      inner.frustumCulled = false;
      inner.renderOrder = 8;

      group.add(outer, inner);
      this.group.add(group);
      this.fissuresPool.push({
        group, outer, outerMat, inner, innerMat,
        active: false, delay: 0, t: 0, dur: 0.9, baseY: 0, sx: 1, sy: 1, sz: 1, seed: 0,
      });
    }
  }

  private allocDome(): DomeSlot {
    for (let i = 0; i < this.domes.length; i++) if (!this.domes[i].active) return this.domes[i];
    let best = this.domes[0];
    for (let i = 1; i < this.domes.length; i++) if (this.domes[i].t / this.domes[i].dur > best.t / best.dur) best = this.domes[i];
    return best;
  }

  private allocRing(): RingSlot {
    for (let i = 0; i < this.rings.length; i++) if (!this.rings[i].active) return this.rings[i];
    let best = this.rings[0];
    for (let i = 1; i < this.rings.length; i++) if (this.rings[i].t / this.rings[i].dur > best.t / best.dur) best = this.rings[i];
    return best;
  }

  private allocBolt(): BoltSlot {
    for (let i = 0; i < this.bolts.length; i++) if (!this.bolts[i].active) return this.bolts[i];
    let best = this.bolts[0];
    for (let i = 1; i < this.bolts.length; i++) if (this.bolts[i].t / this.bolts[i].dur > best.t / best.dur) best = this.bolts[i];
    return best;
  }

  private allocFissure(): FissureSlot {
    for (let i = 0; i < this.fissuresPool.length; i++) if (!this.fissuresPool[i].active) return this.fissuresPool[i];
    let best = this.fissuresPool[0];
    for (let i = 1; i < this.fissuresPool.length; i++) {
      const a = this.fissuresPool[i];
      if (a.t / a.dur > best.t / best.dur) best = a;
    }
    return best;
  }

  /** Expanding translucent 3D shockwave dome + bright horizontal energy torus ring. */
  dome(x: number, y: number, z: number, maxRadius: number, color: number, dur = 0.72, coreColor = 0xffffff): void {
    const s = this.allocDome();
    s.active = true;
    s.t = 0;
    s.dur = Math.max(0.08, dur);
    s.maxRadius = Math.max(1.2, maxRadius);
    s.group.position.set(x, y, z);
    s.group.visible = true;

    (s.shellMat.uniforms.uColor.value as THREE.Color).setHex(color).multiplyScalar(2.4);
    (s.shellMat.uniforms.uCore.value as THREE.Color).setHex(coreColor).multiplyScalar(3.0);
    s.shellMat.uniforms.uOpacity.value = 0.82;
    s.shellMat.uniforms.uProgress.value = 0;

    s.ringMat.color.setHex(coreColor).lerp(TMP_COL.setHex(color), 0.35).multiplyScalar(3.0);
    s.ringMat.opacity = 0.95;
    s.shell.scale.setScalar(0.8);
    s.ring.scale.set(0.82, 0.82, 1.2);
  }

  /** Expanding flat 3D energy shockwave torus ring hugging the ground. */
  ring(x: number, y: number, z: number, maxRadius: number, color: number, dur = 0.56): void {
    const s = this.allocRing();
    s.active = true;
    s.t = 0;
    s.dur = Math.max(0.08, dur);
    s.maxRadius = Math.max(1.0, maxRadius);
    s.mesh.position.set(x, y + 0.14, z);
    s.mesh.scale.set(0.6, 0.6, 1.3);
    s.mesh.visible = true;

    s.mat.color.setHex(color).multiplyScalar(2.8);
    s.mat.opacity = 0.92;
  }

  /** Towering jagged 3D sky-to-ground lightning bolt / judgement pillar. */
  bolt(x: number, y: number, z: number, color: number, height = 36, width = 1.0, dur = 0.48): void {
    const s = this.allocBolt();
    s.active = true;
    s.t = 0;
    s.dur = Math.max(0.08, dur);
    s.height = Math.max(4, height);
    s.width = Math.max(0.25, width);
    s.seed = Math.random() * 1000;
    s.lastStep = -1;

    s.group.position.set(x, y, z);
    s.group.visible = true;

    s.coreMat.color.copy(WHITE).lerp(TMP_COL.setHex(color), 0.16).multiplyScalar(3.6);
    s.coreMat.opacity = 1;
    s.sheathMat.color.setHex(color).multiplyScalar(2.8);
    s.sheathMat.opacity = 0.85;
    s.discMat.color.setHex(color).lerp(WHITE, 0.35).multiplyScalar(3.2);
    s.discMat.opacity = 0.95;

    s.core.scale.set(s.width * 1.15, s.height, s.width * 1.15);
    s.disc.scale.setScalar(s.width * 1.1);
    this.layoutBoltSegs(s, s.width * 1.15, 0, 0);
  }

  private layoutBoltSegs(s: BoltSlot, wScale: number, step: number, time: number): void {
    const segH = s.height / BOLT_SEGS;
    const thickness = wScale * 0.62;
    const jitterAmp = Math.min(2.2, 0.38 + wScale * 0.42);
    for (let i = 0; i < BOLT_SEGS; i++) {
      const seg = s.segs[i];
      const frac = (i + 0.5) / BOLT_SEGS;
      // Anchor near ground (i=0) and flare jaggedly upward toward the sky
      const spread = (0.35 + frac * 0.85) * jitterAmp;
      const ox = jitter(s.seed, i * 2 + 1, step) * spread;
      const oz = jitter(s.seed, i * 2 + 2, step) * spread;
      seg.position.set(ox, frac * s.height, oz);
      seg.scale.set(thickness * (1.15 - frac * 0.25), segH * 1.12, thickness * (1.15 - frac * 0.25));
      seg.rotation.set(
        jitter(s.seed, i * 2 + 11, step) * 0.24,
        time * 4.2 + i * 0.9 + s.seed,
        jitter(s.seed, i * 2 + 17, step) * 0.24,
      );
    }
  }

  /** Sequential racing lines of erupting 3D ground-fissure spikes. */
  fissures(x: number, y: number, z: number, color: number, accent: number, lines = 5, length = 14): void {
    const nLines = Math.max(1, Math.min(8, Math.round(lines)));
    const perLine = Math.max(3, Math.min(6, Math.floor(FISSURE_POOL / nLines)));
    const span = Math.max(4, length);
    const baseAng = Math.random() * Math.PI * 2;

    for (let l = 0; l < nLines; l++) {
      const ang = baseAng + (l / nLines) * Math.PI * 2 + (Math.random() - 0.5) * 0.22;
      const dx = Math.cos(ang), dz = Math.sin(ang);
      for (let step = 0; step < perLine; step++) {
        const slot = this.allocFissure();
        const frac = (step + 1) / perLine;
        const dist = 1.8 + frac * (span - 1.8) + (Math.random() - 0.5) * 0.55;
        const lat = (Math.random() - 0.5) * 0.85;
        const px = x + dx * dist - dz * lat;
        const pz = z + dz * dist + dx * lat;

        slot.active = true;
        slot.delay = step * 0.055;
        slot.t = 0;
        slot.dur = 0.86 + Math.random() * 0.18;
        slot.baseY = y;
        slot.sx = 0.82 + frac * 0.34 + Math.random() * 0.12;
        slot.sy = 0.78 + frac * 0.66 + Math.random() * 0.22;
        slot.sz = slot.sx;
        slot.seed = Math.random() * 100;

        slot.outerMat.color.setHex(color).multiplyScalar(1.35);
        slot.outerMat.opacity = 1;
        slot.innerMat.color.setHex(accent).multiplyScalar(2.8);
        slot.innerMat.opacity = 0.95;

        // Lean spike dramatically outward along the racing crack line
        const tilt = 0.16 + Math.random() * 0.18;
        slot.group.position.set(px, y - 0.5, pz);
        slot.group.rotation.set(dz * tilt, ang + slot.seed, -dx * tilt);
        slot.group.scale.set(slot.sx, 0.01, slot.sz);
        slot.group.visible = slot.delay <= 0;
      }
    }
  }

  /** Advance all active 3D VFX animations (called once per frame). */
  update(dt: number, time: number): void {
    if (dt <= 0) return;

    // 1. Domes
    for (let i = 0; i < this.domes.length; i++) {
      const s = this.domes[i];
      if (!s.active) continue;
      s.t += dt;
      const k = s.t / s.dur;
      if (k >= 1) {
        s.active = false;
        s.group.visible = false;
        continue;
      }
      const inv = 1 - k;
      const ease = 1 - inv * inv * inv;
      const r = 0.8 + (s.maxRadius - 0.8) * ease;
      s.shell.scale.set(r, r * (1 - 0.12 * k), r);
      s.ring.scale.set(r * 1.03, r * 1.03, 0.45 + 0.85 * inv);
      s.shellMat.uniforms.uOpacity.value = 0.82 * inv * (1 - 0.35 * k);
      s.shellMat.uniforms.uProgress.value = k;
      s.shellMat.uniforms.uTime.value = time;
      s.ringMat.opacity = 0.95 * inv * inv;
    }

    // 2. Rings
    for (let i = 0; i < this.rings.length; i++) {
      const s = this.rings[i];
      if (!s.active) continue;
      s.t += dt;
      const k = s.t / s.dur;
      if (k >= 1) {
        s.active = false;
        s.mesh.visible = false;
        continue;
      }
      const inv = 1 - k;
      const ease = 1 - inv * inv * inv;
      const r = 0.6 + (s.maxRadius - 0.6) * ease;
      const thickness = Math.max(0.18, (1.35 - k * 1.1) * (0.5 + s.maxRadius * 0.035));
      s.mesh.scale.set(r, r, thickness);
      s.mat.opacity = 0.92 * inv * (1 - 0.35 * k);
    }

    // 3. Bolts
    const jitterStep = Math.floor(time * 20);
    for (let i = 0; i < this.bolts.length; i++) {
      const s = this.bolts[i];
      if (!s.active) continue;
      s.t += dt;
      const k = s.t / s.dur;
      if (k >= 1) {
        s.active = false;
        s.group.visible = false;
        continue;
      }
      let wScale: number;
      let alpha: number;
      if (k < 0.25) {
        const f = k / 0.25;
        wScale = s.width * (1.32 - 0.32 * f);
        alpha = 1.0;
      } else {
        const u = (k - 0.25) / 0.75;
        wScale = s.width * Math.max(0.08, 1 - u * 0.88);
        alpha = (1 - u) * (1 - u);
      }

      s.core.scale.set(wScale * 0.95, s.height, wScale * 0.95);
      s.coreMat.opacity = Math.min(1, alpha * 1.15);
      s.sheathMat.opacity = alpha * 0.78;

      if (jitterStep !== s.lastStep) {
        s.lastStep = jitterStep;
        this.layoutBoltSegs(s, wScale, jitterStep, time);
      } else {
        for (let j = 0; j < BOLT_SEGS; j++) s.segs[j].rotation.y += dt * 4.2;
      }

      const discEase = 1 - (1 - k) * (1 - k);
      s.disc.scale.setScalar(s.width * (0.9 + 2.4 * discEase));
      s.disc.rotation.y = time * 3.2 + s.seed;
      s.discMat.opacity = alpha * 0.95;
    }

    // 4. Fissures
    for (let i = 0; i < this.fissuresPool.length; i++) {
      const s = this.fissuresPool[i];
      if (!s.active) continue;
      if (s.delay > 0) {
        s.delay -= dt;
        if (s.delay > 0) continue;
        s.group.visible = true;
      }
      s.t += dt;
      const k = s.t / s.dur;
      if (k >= 1) {
        s.active = false;
        s.group.visible = false;
        continue;
      }

      let hScale: number;
      let yOff = 0;
      let opacity = 1;
      if (k < 0.16) {
        // Violent upward eruption with slight impact overshoot
        const p = k / 0.16;
        const inv = 1 - p;
        const rise = 1 - inv * inv * inv;
        hScale = rise * (1.0 + 0.14 * Math.sin(p * Math.PI));
        yOff = -0.35 * (1 - rise);
      } else if (k < 0.58) {
        // Fierce hold with subtle seismic tremor
        hScale = 1.0 + 0.04 * Math.sin(time * 38 + s.seed);
      } else {
        // Sink and dissolve back into the earth
        const sink = (k - 0.58) / 0.42;
        hScale = Math.max(0.02, 1 - sink * sink);
        yOff = -0.6 * sink * sink;
        opacity = 1 - sink;
      }

      s.group.position.y = s.baseY + yOff;
      s.group.scale.set(s.sx, s.sy * hScale, s.sz);
      s.outerMat.opacity = opacity;
      s.innerMat.opacity = opacity * 0.95;
    }
  }

  clear(): void {
    for (let i = 0; i < this.domes.length; i++) { this.domes[i].active = false; this.domes[i].group.visible = false; }
    for (let i = 0; i < this.rings.length; i++) { this.rings[i].active = false; this.rings[i].mesh.visible = false; }
    for (let i = 0; i < this.bolts.length; i++) { this.bolts[i].active = false; this.bolts[i].group.visible = false; }
    for (let i = 0; i < this.fissuresPool.length; i++) { this.fissuresPool[i].active = false; this.fissuresPool[i].group.visible = false; }
  }

  dispose(): void {
    this.clear();
    this.domeGeo.dispose();
    this.domeRingGeo.dispose();
    this.ringGeo.dispose();
    this.boltCoreGeo.dispose();
    this.boltSegGeo.dispose();
    this.boltDiscGeo.dispose();
    this.spikeOuterGeo.dispose();
    this.spikeInnerGeo.dispose();
    for (const s of this.domes) { s.shellMat.dispose(); s.ringMat.dispose(); }
    for (const s of this.rings) s.mat.dispose();
    for (const s of this.bolts) { s.coreMat.dispose(); s.sheathMat.dispose(); s.discMat.dispose(); }
    for (const s of this.fissuresPool) { s.outerMat.dispose(); s.innerMat.dispose(); }
    this.group.clear();
  }
}
