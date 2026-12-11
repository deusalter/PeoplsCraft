// 3D dark-core + clamped HDR razor-rimmed sweeping slash ribbons and radial shockwave rings
// for melee combos, heavy strikes, and arcane discharges.
// Craft invariants: ZERO AdditiveBlending (NormalBlending dark-core ink contrast), strictly clamped HDR (<= 1.80),
// zero per-frame allocations, and clean GPU disposal.
import * as THREE from 'three';

const SLASH_VERT = /* glsl */ `
out vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const SLASH_FRAG = /* glsl */ `
precision highp float;
in vec2 vUv;
uniform float uProgress;
uniform float uFlip;
uniform vec3 uColorA;
uniform vec3 uColorB;
uniform float uIntensity;
uniform float uStyle; // 0 = crescent slash, 1 = radial shockwave ring

void main() {
  float intensity = min(uIntensity, 1.65);

  if (uStyle > 0.5) {
    // Dark-core shockwave ring: deep obsidian pressure trough + vivid clamped HDR shock-crest (<= 1.80)
    float r = vUv.y;
    float env = smoothstep(0.0, 0.14, r) * smoothstep(1.0, 0.86, r);
    float innerRim = smoothstep(0.05, 0.16, r) * (1.0 - smoothstep(0.18, 0.28, r));
    float darkTrough = smoothstep(0.18, 0.34, r) * (1.0 - smoothstep(0.58, 0.74, r));
    float outerCrest = smoothstep(0.68, 0.87, r) * smoothstep(1.0, 0.90, r);
    float fade = (1.0 - uProgress) * (1.0 - uProgress * 0.75);
    float ripple = 0.82 + 0.18 * sin(vUv.x * 50.265 + uProgress * 14.0);

    vec3 inkCore = uColorB * 0.08 + vec3(0.02, 0.015, 0.035);
    vec3 rimCol = mix(uColorB, uColorA, r) * intensity;
    vec3 hotEdge = mix(uColorA, vec3(1.0, 0.98, 0.94), 0.30) * min(intensity * 1.08, 1.78);

    vec3 col = mix(rimCol, inkCore, darkTrough * 0.92);
    col = mix(col, hotEdge, clamp(outerCrest * 0.92 + innerRim * 0.44, 0.0, 1.0));
    col = min(col, vec3(1.80));

    float a = env * fade * ripple * (0.76 + outerCrest * 0.34);
    if (a < 0.015) discard;
    gl_FragColor = vec4(col, clamp(a, 0.0, 0.95));
    return;
  }

  // u = progress along the arc (0..1), v = inner to outer edge (0..1)
  float u = uFlip > 0.5 ? 1.0 - vUv.x : vUv.x;
  float v = vUv.y;
  // Leading edge sweeps rapidly across the arc; tail chases behind and dissolves
  float head = smoothstep(0.0, 0.62, uProgress) * 1.18;
  float tail = smoothstep(0.16, 1.0, uProgress) * 1.16 - 0.16;
  float inHead = 1.0 - smoothstep(head - 0.12, head, u);
  float inTail = smoothstep(tail, tail + 0.38, u);
  float arcMask = inHead * inTail;

  // Taper width at both tips of the crescent
  float taper = sin(clamp(u, 0.0, 1.0) * 3.14159265);
  float innerCut = 0.18 + (1.0 - taper) * 0.42;
  float band = smoothstep(innerCut - 0.12, innerCut + 0.12, v) * smoothstep(1.0, 0.90, v);

  // Velvety dark-core ink center sandwiched between glowing elemental edge & razor cutting spine
  float darkCore = smoothstep(innerCut + 0.06, innerCut + 0.24, v) * (1.0 - smoothstep(0.62, 0.78, v)) * taper;
  float innerGlow = smoothstep(innerCut - 0.06, innerCut + 0.08, v) * (1.0 - smoothstep(innerCut + 0.12, innerCut + 0.28, v));
  float razor = smoothstep(0.74, 0.91, v) * smoothstep(1.0, 0.92, v) * taper;

  // Smooth continuous harmonic ink-energy streaks along the swing velocity (zero blocky floor grain)
  float s1 = 0.76 + 0.24 * sin(u * 34.0 - uProgress * 22.0 + v * 10.0);
  float harmonicStreak = 0.5 + 0.5 * sin(u * 28.0 + v * 6.0) * cos(u * 13.0 - v * 9.0);
  float smoothWave = 0.86 + 0.14 * harmonicStreak;
  float lifeFade = 1.0 - smoothstep(0.52, 1.0, uProgress);
  float leadHot = smoothstep(head - 0.22, head - 0.02, u) * inHead;

  float alpha = arcMask * (band * 0.84 * s1 * smoothWave + razor * 0.50) * lifeFade;
  if (alpha < 0.015) discard;

  vec3 inkCol = uColorB * 0.10 + vec3(0.02, 0.018, 0.042);
  vec3 elemCol = mix(uColorB, uColorA, smoothstep(0.20, 0.78, v)) * intensity;
  vec3 edgeHot = mix(uColorA, vec3(1.0, 0.98, 0.94), 0.32) * min(intensity * 1.08, 1.78);

  vec3 col = mix(elemCol, inkCol, darkCore * 0.88);
  col = mix(col, min(elemCol * 1.06, vec3(1.78)), innerGlow * 0.52);
  col = mix(col, edgeHot, clamp(razor * 0.90 + leadHot * 0.48, 0.0, 1.0));
  col = min(col, vec3(1.80));

  gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.96));
}
`;

/** Build a curved horizontal crescent ribbon arc in XZ (centered at origin, sweeping -span/2 .. +span/2 around -Z). */
function buildArcGeo(segs: number, span: number, innerR: number, outerR: number, camber: number): THREE.BufferGeometry {
  const pos: number[] = [], uv: number[] = [], idx: number[] = [];
  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const ang = (u - 0.5) * span;
    const taper = Math.sin(u * Math.PI);
    const r0 = innerR + (outerR - innerR) * (1 - taper) * 0.55;
    const r1 = outerR * (0.86 + 0.14 * taper);
    const sx = Math.sin(ang), cz = -Math.cos(ang);
    const yDip = Math.sin(u * Math.PI) * camber;
    pos.push(sx * r0, yDip * 0.35, cz * r0);
    uv.push(u, 0);
    pos.push(sx * r1, yDip, cz * r1);
    uv.push(u, 1);
    if (i < segs) {
      const a = i * 2;
      idx.push(a, a + 1, a + 2, a + 2, a + 1, a + 3);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}

/** Build a full 360-degree flat ring in XZ for impact / shockwave bursts. */
function buildRingGeo(segs: number, innerR: number, outerR: number): THREE.BufferGeometry {
  const pos: number[] = [], uv: number[] = [], idx: number[] = [];
  for (let i = 0; i <= segs; i++) {
    const u = i / segs, ang = u * Math.PI * 2;
    const cx = Math.cos(ang), sz = Math.sin(ang);
    pos.push(cx * innerR, 0, sz * innerR);
    uv.push(u, 0);
    pos.push(cx * outerR, 0, sz * outerR);
    uv.push(u, 1);
    if (i < segs) {
      const a = i * 2;
      idx.push(a, a + 1, a + 2, a + 2, a + 1, a + 3);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}

interface SlashSlot {
  mesh: THREE.Mesh;
  mat: THREE.ShaderMaterial;
  active: boolean;
  t: number;
  dur: number;
  style: 0 | 1;
  s0: number;
  s1: number;
}

const POOL_SIZE = 10;

export class SlashView {
  readonly group = new THREE.Group();
  private arcGeo: THREE.BufferGeometry;
  private ringGeo: THREE.BufferGeometry;
  private pool: SlashSlot[] = [];

  constructor() {
    this.arcGeo = buildArcGeo(48, Math.PI * 0.94, 0.50, 1.42, 0.16);
    this.ringGeo = buildRingGeo(48, 0.54, 1.0);
    for (let i = 0; i < POOL_SIZE; i++) {
      const mat = new THREE.ShaderMaterial({
        vertexShader: SLASH_VERT,
        fragmentShader: SLASH_FRAG,
        transparent: true,
        depthWrite: false,
        blending: THREE.NormalBlending,
        side: THREE.DoubleSide,
        uniforms: {
          uProgress: { value: 0 },
          uFlip: { value: 0 },
          uColorA: { value: new THREE.Color(0xffffff) },
          uColorB: { value: new THREE.Color(0x9ad0ff) },
          uIntensity: { value: 1.45 },
          uStyle: { value: 0 },
        },
      });
      const mesh = new THREE.Mesh(this.arcGeo, mat);
      mesh.visible = false;
      mesh.frustumCulled = false;
      mesh.renderOrder = 6;
      this.group.add(mesh);
      this.pool.push({ mesh, mat, active: false, t: 0, dur: 0.2, style: 0, s0: 1, s1: 1 });
    }
  }

  get activeCount(): number {
    let n = 0;
    for (const s of this.pool) if (s.active) n++;
    return n;
  }

  private alloc(): SlashSlot {
    for (const s of this.pool) if (!s.active) return s;
    // recycle oldest
    let best = this.pool[0];
    for (const s of this.pool) if (s.t / s.dur > best.t / best.dur) best = s;
    return best;
  }

  /** Spawn a 3D sweeping slash crescent anchored in front of the striker along `(yaw, pitch)`. */
  spawnSlash(
    x: number, y: number, z: number,
    yaw: number, pitch: number,
    beat: 0 | 1 | 2,
    colorPrimary: number,
    colorAccent: number,
    scale = 1,
  ): void {
    const s = this.alloc();
    s.active = true;
    s.t = 0;
    s.dur = beat === 2 ? 0.28 : 0.2;
    s.style = 0;
    s.s0 = scale * (beat === 2 ? 1.28 : 1.0);
    s.s1 = s.s0 * 1.18;
    s.mesh.geometry = this.arcGeo;
    // Place slightly ahead of eye so the crescent frames the strike cleanly
    const cp = Math.cos(pitch), fx = -Math.sin(yaw) * cp, fy = Math.sin(pitch), fz = -Math.cos(yaw) * cp;
    s.mesh.position.set(x + fx * 0.65, y - 0.14 + fy * 0.65, z + fz * 0.65);
    // Tilt the slash plane by combo beat: right-to-left diagonal, left-to-right backhand, or wide finisher cleave
    const roll = beat === 0 ? -0.46 : beat === 1 ? 0.44 : -0.1;
    const pitchTilt = beat === 2 ? 0.22 : 0.06;
    s.mesh.rotation.set(pitch + pitchTilt, yaw, roll, 'YXZ');
    s.mesh.scale.setScalar(s.s0);
    s.mesh.visible = true;
    s.mat.uniforms.uProgress.value = 0;
    s.mat.uniforms.uFlip.value = beat === 1 ? 1 : 0;
    s.mat.uniforms.uColorA.value.setHex(colorPrimary);
    s.mat.uniforms.uColorB.value.setHex(colorAccent);
    s.mat.uniforms.uIntensity.value = beat === 2 ? 1.62 : 1.45;
    s.mat.uniforms.uStyle.value = 0;

    // On combo beat 2 (finisher), add a secondary cross-arc slightly tilted for an unmistakable climax crescent!
    if (beat === 2) {
      const s2 = this.alloc();
      s2.active = true;
      s2.t = 0;
      s2.dur = 0.25;
      s2.style = 0;
      s2.s0 = scale * 1.05;
      s2.s1 = scale * 1.4;
      s2.mesh.geometry = this.arcGeo;
      s2.mesh.position.copy(s.mesh.position);
      s2.mesh.rotation.set(pitch - 0.18, yaw, 0.72, 'YXZ');
      s2.mesh.scale.setScalar(s2.s0);
      s2.mesh.visible = true;
      s2.mat.uniforms.uProgress.value = 0;
      s2.mat.uniforms.uFlip.value = 1;
      s2.mat.uniforms.uColorA.value.setHex(colorAccent);
      s2.mat.uniforms.uColorB.value.setHex(colorPrimary);
      s2.mat.uniforms.uIntensity.value = 1.54;
      s2.mat.uniforms.uStyle.value = 0;
    }
  }

  /** Spawn an expanding 3D energy shockwave ring (for boss slams, awakenings, crystal bursts, or heavy crits). */
  spawnRing(x: number, y: number, z: number, colorA: number, colorB: number, startRadius = 0.8, endRadius = 8, dur = 0.55, pitch = 0, yaw = 0): void {
    const s = this.alloc();
    s.active = true;
    s.t = 0;
    s.dur = dur;
    s.style = 1;
    s.s0 = startRadius;
    s.s1 = endRadius;
    s.mesh.geometry = this.ringGeo;
    s.mesh.position.set(x, y, z);
    s.mesh.rotation.set(pitch, yaw, 0, 'YXZ');
    s.mesh.scale.setScalar(startRadius);
    s.mesh.visible = true;
    s.mat.uniforms.uProgress.value = 0;
    s.mat.uniforms.uFlip.value = 0;
    s.mat.uniforms.uColorA.value.setHex(colorA);
    s.mat.uniforms.uColorB.value.setHex(colorB);
    s.mat.uniforms.uIntensity.value = 1.58;
    s.mat.uniforms.uStyle.value = 1;
  }

  update(dt: number): void {
    for (const s of this.pool) {
      if (!s.active) continue;
      s.t += dt;
      const p = s.t / s.dur;
      if (p >= 1) {
        s.active = false;
        s.mesh.visible = false;
        continue;
      }
      // Fast ease-out expansion
      const e = 1 - (1 - p) * (1 - p);
      s.mesh.scale.setScalar(s.s0 + (s.s1 - s.s0) * e);
      s.mat.uniforms.uProgress.value = p;
    }
  }

  clear(): void {
    for (const s of this.pool) { s.active = false; s.mesh.visible = false; }
  }

  dispose(): void {
    this.clear();
    for (const s of this.pool) s.mat.dispose();
    this.arcGeo.dispose();
    this.ringGeo.dispose();
    this.group.clear();
    this.pool.length = 0;
  }
}
