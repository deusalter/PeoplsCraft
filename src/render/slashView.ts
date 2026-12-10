// 3D sweeping slash ribbons and radial energy rings for melee combos, heavy strikes, and arcane discharges.
// Pooled meshes with custom GLSL shaders so swings allocate nothing per frame and glow cleanly into Gfx bloom.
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

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }

void main() {
  if (uStyle > 0.5) {
    // Expanding thin shockwave ring
    float r = vUv.y;
    float edge = smoothstep(0.0, 0.25, r) * smoothstep(1.0, 0.55, r);
    float core = smoothstep(0.68, 0.92, r) * smoothstep(1.0, 0.9, r);
    float fade = (1.0 - uProgress) * (1.0 - uProgress);
    float streak = 0.78 + 0.22 * sin(vUv.x * 37.699 + uProgress * 12.0);
    vec3 col = mix(uColorB, uColorA, r) + vec3(1.0) * core * 0.85;
    float a = edge * fade * streak;
    if (a < 0.01) discard;
    gl_FragColor = vec4(col * uIntensity * a, a);
    return;
  }

  // u = progress along the arc (0..1), v = inner to outer edge (0..1)
  float u = uFlip > 0.5 ? 1.0 - vUv.x : vUv.x;
  float v = vUv.y;
  // Leading edge sweeps rapidly across the arc; tail chases behind and dissolves
  float head = smoothstep(0.0, 0.65, uProgress) * 1.18;
  float tail = smoothstep(0.18, 1.0, uProgress) * 1.15 - 0.15;
  float inHead = 1.0 - smoothstep(head - 0.14, head, u);
  float inTail = smoothstep(tail, tail + 0.42, u);
  float arcMask = inHead * inTail;

  // Taper width at both tips of the crescent
  float taper = sin(clamp(u, 0.0, 1.0) * 3.14159265);
  float band = smoothstep(0.0, 0.35 + (1.0 - taper) * 0.45, v) * smoothstep(1.0, 0.88, v);
  // Crisp razor edge along the outer curve (v ~ 0.82..0.96)
  float razor = smoothstep(0.72, 0.92, v) * smoothstep(1.0, 0.92, v) * taper;
  // Energy streaks running along the swing arc
  float s1 = 0.65 + 0.35 * sin(u * 28.0 - uProgress * 18.0 + v * 9.0);
  float grain = 0.85 + 0.15 * hash(floor(vec2(u * 48.0, v * 12.0)));
  float lifeFade = 1.0 - smoothstep(0.55, 1.0, uProgress);

  float alpha = arcMask * (band * 0.72 * s1 + razor * 1.15) * lifeFade * grain;
  if (alpha < 0.015) discard;

  // Blend core accent -> primary weapon color -> hot white leading razor edge
  vec3 col = mix(uColorB, uColorA, smoothstep(0.15, 0.75, v));
  float leadHot = smoothstep(head - 0.24, head - 0.02, u) * inHead;
  col = mix(col, vec3(1.0, 0.98, 0.94), clamp(razor * 0.75 + leadHot * 0.55, 0.0, 1.0));
  gl_FragColor = vec4(col * uIntensity * alpha, alpha);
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
    this.arcGeo = buildArcGeo(28, Math.PI * 0.92, 0.52, 1.38, 0.14);
    this.ringGeo = buildRingGeo(32, 0.55, 1.0);
    for (let i = 0; i < POOL_SIZE; i++) {
      const mat = new THREE.ShaderMaterial({
        vertexShader: SLASH_VERT,
        fragmentShader: SLASH_FRAG,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        uniforms: {
          uProgress: { value: 0 },
          uFlip: { value: 0 },
          uColorA: { value: new THREE.Color(0xffffff) },
          uColorB: { value: new THREE.Color(0x9ad0ff) },
          uIntensity: { value: 1.8 },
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
    s.s1 = s.s0 * 1.16;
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
    s.mat.uniforms.uIntensity.value = beat === 2 ? 2.5 : 1.85;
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
      s2.mat.uniforms.uIntensity.value = 2.0;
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
    s.mat.uniforms.uIntensity.value = 2.6;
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
}
