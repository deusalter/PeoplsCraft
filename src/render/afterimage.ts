// Pooled sculpted 3D phantom afterimage silhouettes for active dashes (`grit_sash`, `eclipse_veil`),
// power-slides, and Meteor Dive-Slams.
// Craft invariants: ZERO BoxGeometry, ZERO AdditiveBlending (NormalBlending dark-core + Fresnel HDR rim <= 1.85),
// multi-joint athletic dash pose with alternating stride frames, billowing cloak, sculpted feathered wings,
// zero per-frame allocations, and clean GPU disposal.
import * as THREE from 'three';
import {
  buildCurvedHornGeo,
  buildLoftedArmorGeo,
  type RGB,
} from './bossRig';

const POOL = 12;

const PHANTOM_VERT = /* glsl */ `
varying vec3 vNormalV;
varying vec3 vViewPos;
varying float vLocalY;

void main() {
  vLocalY = position.y;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vViewPos = -mv.xyz;
  vNormalV = normalize(normalMatrix * normal);
  gl_Position = projectionMatrix * mv;
}
`;

const PHANTOM_FRAG = /* glsl */ `
precision highp float;

varying vec3 vNormalV;
varying vec3 vViewPos;
varying float vLocalY;

uniform vec3 uRimColor;
uniform vec3 uCoreColor;
uniform float uLife;     // 1.0 at spawn -> 0.0 at expire
uniform float uOpacity;
uniform float uPhase;

void main() {
  vec3 n = normalize(vNormalV);
  vec3 v = normalize(vViewPos);
  float ndv = abs(dot(n, v));

  // Crisp Fresnel silhouette edge framing a deep dark-obsidian phantom core
  float fresnel = pow(clamp(1.0 - ndv, 0.0, 1.0), 2.35);
  float razor = smoothstep(0.54, 0.95, fresnel);

  // Rising spectral dissolve bands that erode the phantom cleanly as uLife falls
  float scan = 0.5 + 0.5 * sin(vLocalY * 22.0 - (1.0 - uLife) * 18.0 + uPhase);
  float dissolveMask = smoothstep(1.0 - uLife * 1.28, 1.0 - uLife * 1.28 + 0.24, fresnel * 0.72 + scan * 0.28 + 0.12);

  // Dark translucent core -> vibrant elemental Fresnel rim -> clamped HDR edge (<= 1.85)
  vec3 col = mix(uCoreColor, uRimColor * 1.44, clamp(fresnel * 0.94 + scan * 0.10, 0.0, 1.0));
  col += (uRimColor * 0.48 + vec3(0.20, 0.22, 0.28)) * razor;
  col = min(col, vec3(1.85));

  float alpha = clamp((0.32 + fresnel * 0.68) * uOpacity * dissolveMask, 0.0, 0.92);
  if (alpha < 0.015) discard;
  gl_FragColor = vec4(col, alpha);
}
`;

const NEUTRAL_BASE: RGB = [0.75, 0.78, 0.85];
const NEUTRAL_RIM: RGB = [1.0, 1.0, 1.0];

function buildHelmGeo(): THREE.BufferGeometry {
  return buildLoftedArmorGeo(
    [
      { y: -0.17, rx: 0.14, rz: 0.15 },
      { y: -0.04, rx: 0.19, rz: 0.21, frontCrest: 0.05, backCrest: 0.04 },
      { y: 0.09, rx: 0.20, rz: 0.22, sideFlare: 0.08, frontCrest: 0.06, backCrest: 0.08 },
      { y: 0.20, rx: 0.14, rz: 0.19, backCrest: 0.11 },
      { y: 0.26, rx: 0.03, rz: 0.07, backCrest: 0.06 },
    ],
    8,
    NEUTRAL_BASE,
    NEUTRAL_RIM,
  );
}

function buildTorsoGeo(): THREE.BufferGeometry {
  // Athletic V-tapered armored cuirass with flared chest & narrow waist
  return buildLoftedArmorGeo(
    [
      { y: -0.32, rx: 0.17, rz: 0.12 },
      { y: -0.16, rx: 0.15, rz: 0.11, sideFlare: 0.06 },
      { y: 0.04, rx: 0.23, rz: 0.15, sideFlare: 0.12, frontCrest: 0.03 },
      { y: 0.24, rx: 0.28, rz: 0.17, sideFlare: 0.16, frontCrest: 0.04, backCrest: 0.03 },
      { y: 0.34, rx: 0.20, rz: 0.14 },
    ],
    8,
    NEUTRAL_BASE,
    NEUTRAL_RIM,
  );
}

function buildCollarGeo(): THREE.BufferGeometry {
  return buildLoftedArmorGeo(
    [
      { y: -0.05, rx: 0.24, rz: 0.18, sideFlare: 0.12 },
      { y: 0.03, rx: 0.22, rz: 0.19, backCrest: 0.06 },
      { y: 0.11, rx: 0.17, rz: 0.16, backCrest: 0.09 },
    ],
    8,
    NEUTRAL_BASE,
    NEUTRAL_RIM,
  );
}

function buildPauldronGeo(): THREE.BufferGeometry {
  return buildLoftedArmorGeo(
    [
      { y: -0.10, rx: 0.14, rz: 0.14, sideFlare: 0.16 },
      { y: 0.01, rx: 0.16, rz: 0.16, sideFlare: 0.20, frontCrest: 0.02 },
      { y: 0.10, rx: 0.09, rz: 0.11, sideFlare: 0.12 },
      { y: 0.15, rx: 0.02, rz: 0.03 },
    ],
    6,
    NEUTRAL_BASE,
    NEUTRAL_RIM,
  );
}

function buildUpperLimbGeo(len: number, rTop: number, rBot: number): THREE.BufferGeometry {
  return buildLoftedArmorGeo(
    [
      { y: -len, rx: rBot, rz: rBot * 1.05 },
      { y: -len * 0.65, rx: rBot * 1.12, rz: rBot * 1.18, frontCrest: 0.015 },
      { y: -len * 0.28, rx: rTop * 1.05, rz: rTop * 1.08, sideFlare: 0.10 },
      { y: 0.0, rx: rTop, rz: rTop },
    ],
    6,
    NEUTRAL_BASE,
    NEUTRAL_RIM,
  );
}

function buildLowerLimbGeo(len: number, rTop: number, rBot: number): THREE.BufferGeometry {
  // Flared gauntlet/greave silhouette tapering cleanly toward wrist/ankle
  return buildLoftedArmorGeo(
    [
      { y: -len, rx: rBot, rz: rBot * 1.15, frontCrest: 0.03 },
      { y: -len * 0.55, rx: rTop * 0.96, rz: rTop * 1.06, frontCrest: 0.022 },
      { y: -len * 0.15, rx: rTop * 1.14, rz: rTop * 1.12, sideFlare: 0.12 },
      { y: 0.0, rx: rTop * 0.92, rz: rTop * 0.92 },
    ],
    6,
    NEUTRAL_BASE,
    NEUTRAL_RIM,
  );
}

function buildCapePanelGeo(len: number, wTop: number, wBot: number): THREE.BufferGeometry {
  return buildLoftedArmorGeo(
    [
      { y: -len, rx: wBot, rz: 0.016, sideFlare: 0.18 },
      { y: -len * 0.52, rx: (wTop + wBot) * 0.52, rz: 0.024, sideFlare: 0.12 },
      { y: 0.0, rx: wTop, rz: 0.030 },
    ],
    6,
    NEUTRAL_BASE,
    NEUTRAL_RIM,
  );
}

function buildWingPinionGeo(len: number, width: number, curveZ: number): THREE.BufferGeometry {
  return buildCurvedHornGeo(len, width, width * 0.65, 0.04, curveZ, 6, 5, NEUTRAL_BASE, NEUTRAL_RIM);
}

function buildSlipstreamGeo(): THREE.BufferGeometry {
  // Curved aerodynamic motion arc sweeping around the dashing phantom
  const segs = 14;
  const pos: number[] = [];
  const norm: number[] = [];
  const idx: number[] = [];
  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const ang = (u - 0.5) * Math.PI * 1.25;
    const r = 0.54 + Math.sin(u * Math.PI) * 0.16;
    const taper = Math.sin(u * Math.PI);
    const halfH = 0.036 * taper;
    const cx = Math.sin(ang) * r;
    const cz = -Math.cos(ang) * r - 0.14;
    const yOff = (u - 0.5) * 0.34;
    const nx = Math.sin(ang);
    const nz = -Math.cos(ang);
    pos.push(cx, yOff - halfH, cz, cx, yOff + halfH, cz);
    norm.push(nx, 0, nz, nx, 0, nz);
    if (i < segs) {
      const a = i * 2;
      idx.push(a, a + 1, a + 2, a + 2, a + 1, a + 3);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(norm, 3));
  g.setIndex(idx);
  return g;
}

interface GhostJoints {
  pelvis: THREE.Group;
  chest: THREE.Group;
  armL: THREE.Group;
  elbowL: THREE.Group;
  armR: THREE.Group;
  elbowR: THREE.Group;
  hipL: THREE.Group;
  kneeL: THREE.Group;
  hipR: THREE.Group;
  kneeR: THREE.Group;
  capeUpper: THREE.Group;
  capeLower: THREE.Group;
  wingL: THREE.Group;
  wingR: THREE.Group;
  slipstream: THREE.Mesh;
}

interface Ghost {
  active: boolean;
  life: number;
  maxLife: number;
  group: THREE.Group;
  joints: GhostJoints;
  mat: THREE.ShaderMaterial;
  vx: number;
  vy: number;
  vz: number;
}

const scratchColor = new THREE.Color();

export class AfterimageView {
  readonly group = new THREE.Group();
  private ghosts: Ghost[] = [];
  private cursor = 0;

  private readonly sharedGeos: THREE.BufferGeometry[];
  private readonly helmGeo: THREE.BufferGeometry;
  private readonly torsoGeo: THREE.BufferGeometry;
  private readonly collarGeo: THREE.BufferGeometry;
  private readonly pauldronGeo: THREE.BufferGeometry;
  private readonly upperArmGeo: THREE.BufferGeometry;
  private readonly forearmGeo: THREE.BufferGeometry;
  private readonly thighGeo: THREE.BufferGeometry;
  private readonly shinGeo: THREE.BufferGeometry;
  private readonly capeUpperGeo: THREE.BufferGeometry;
  private readonly capeLowerGeo: THREE.BufferGeometry;
  private readonly wingSparGeo: THREE.BufferGeometry;
  private readonly wingPrimaryGeo: THREE.BufferGeometry;
  private readonly wingSecondaryGeo: THREE.BufferGeometry;
  private readonly slipstreamGeo: THREE.BufferGeometry;

  constructor() {
    this.group.frustumCulled = false;

    this.helmGeo = buildHelmGeo();
    this.torsoGeo = buildTorsoGeo();
    this.collarGeo = buildCollarGeo();
    this.pauldronGeo = buildPauldronGeo();
    this.upperArmGeo = buildUpperLimbGeo(0.32, 0.088, 0.072);
    this.forearmGeo = buildLowerLimbGeo(0.30, 0.076, 0.056);
    this.thighGeo = buildUpperLimbGeo(0.39, 0.112, 0.086);
    this.shinGeo = buildLowerLimbGeo(0.40, 0.088, 0.064);
    this.capeUpperGeo = buildCapePanelGeo(0.50, 0.25, 0.34);
    this.capeLowerGeo = buildCapePanelGeo(0.48, 0.34, 0.44);
    this.wingSparGeo = buildWingPinionGeo(0.76, 0.055, -0.22);
    this.wingPrimaryGeo = buildWingPinionGeo(0.68, 0.078, -0.18);
    this.wingSecondaryGeo = buildWingPinionGeo(0.48, 0.068, -0.12);
    this.slipstreamGeo = buildSlipstreamGeo();

    this.sharedGeos = [
      this.helmGeo,
      this.torsoGeo,
      this.collarGeo,
      this.pauldronGeo,
      this.upperArmGeo,
      this.forearmGeo,
      this.thighGeo,
      this.shinGeo,
      this.capeUpperGeo,
      this.capeLowerGeo,
      this.wingSparGeo,
      this.wingPrimaryGeo,
      this.wingSecondaryGeo,
      this.slipstreamGeo,
    ];

    for (let i = 0; i < POOL; i++) {
      const mat = new THREE.ShaderMaterial({
        vertexShader: PHANTOM_VERT,
        fragmentShader: PHANTOM_FRAG,
        transparent: true,
        depthWrite: false,
        blending: THREE.NormalBlending,
        side: THREE.FrontSide,
        uniforms: {
          uRimColor: { value: new THREE.Color(0x6ad8ff) },
          uCoreColor: { value: new THREE.Color(0x090c18) },
          uLife: { value: 1 },
          uOpacity: { value: 0 },
          uPhase: { value: i * 1.13 },
        },
      });

      const root = new THREE.Group();
      root.visible = false;
      root.frustumCulled = false;

      // Articulated multi-joint hierarchy: pelvis -> chest -> neck/head, shoulders -> elbows, hips -> knees, 2-segment cape, wings
      const pelvis = new THREE.Group();
      pelvis.position.set(0, 0.80, 0);
      root.add(pelvis);

      const chest = new THREE.Group();
      chest.position.set(0, 0.30, 0);
      pelvis.add(chest);

      const torsoMesh = new THREE.Mesh(this.torsoGeo, mat);
      chest.add(torsoMesh);

      const collarMesh = new THREE.Mesh(this.collarGeo, mat);
      collarMesh.position.set(0, 0.31, 0);
      chest.add(collarMesh);

      const helmMesh = new THREE.Mesh(this.helmGeo, mat);
      helmMesh.position.set(0, 0.52, 0.03);
      chest.add(helmMesh);

      const pauldronL = new THREE.Mesh(this.pauldronGeo, mat);
      pauldronL.position.set(-0.31, 0.25, 0.01);
      pauldronL.rotation.z = 0.26;
      const pauldronR = new THREE.Mesh(this.pauldronGeo, mat);
      pauldronR.position.set(0.31, 0.25, 0.01);
      pauldronR.rotation.z = -0.26;
      chest.add(pauldronL, pauldronR);

      // Left arm (shoulder -> upperArm -> elbow -> forearm)
      const armL = new THREE.Group();
      armL.position.set(-0.30, 0.24, 0.01);
      armL.add(new THREE.Mesh(this.upperArmGeo, mat));
      const elbowL = new THREE.Group();
      elbowL.position.set(0, -0.31, 0);
      elbowL.add(new THREE.Mesh(this.forearmGeo, mat));
      armL.add(elbowL);
      chest.add(armL);

      // Right arm (shoulder -> upperArm -> elbow -> forearm)
      const armR = new THREE.Group();
      armR.position.set(0.30, 0.24, 0.01);
      armR.add(new THREE.Mesh(this.upperArmGeo, mat));
      const elbowR = new THREE.Group();
      elbowR.position.set(0, -0.31, 0);
      elbowR.add(new THREE.Mesh(this.forearmGeo, mat));
      armR.add(elbowR);
      chest.add(armR);

      // 2-segment billowing battle-cloak trailing behind chest
      const capeUpper = new THREE.Group();
      capeUpper.position.set(0, 0.28, -0.15);
      capeUpper.add(new THREE.Mesh(this.capeUpperGeo, mat));
      const capeLower = new THREE.Group();
      capeLower.position.set(0, -0.47, 0);
      capeLower.add(new THREE.Mesh(this.capeLowerGeo, mat));
      capeUpper.add(capeLower);
      chest.add(capeUpper);

      // Sculpted multi-pinion phantom wings (left & right)
      const wingL = this.buildWingGroup(-1, mat);
      wingL.position.set(-0.18, 0.24, -0.14);
      const wingR = this.buildWingGroup(1, mat);
      wingR.position.set(0.18, 0.24, -0.14);
      chest.add(wingL, wingR);

      // Left leg (hip -> thigh -> knee -> shin)
      const hipL = new THREE.Group();
      hipL.position.set(-0.13, -0.02, 0);
      hipL.add(new THREE.Mesh(this.thighGeo, mat));
      const kneeL = new THREE.Group();
      kneeL.position.set(0, -0.38, 0);
      kneeL.add(new THREE.Mesh(this.shinGeo, mat));
      hipL.add(kneeL);
      pelvis.add(hipL);

      // Right leg (hip -> thigh -> knee -> shin)
      const hipR = new THREE.Group();
      hipR.position.set(0.13, -0.02, 0);
      hipR.add(new THREE.Mesh(this.thighGeo, mat));
      const kneeR = new THREE.Group();
      kneeR.position.set(0, -0.38, 0);
      kneeR.add(new THREE.Mesh(this.shinGeo, mat));
      hipR.add(kneeR);
      pelvis.add(hipR);

      // Swept aerodynamic slipstream ribbon hugging the waist/hips
      const slipstream = new THREE.Mesh(this.slipstreamGeo, mat);
      slipstream.position.set(0, 0.86, -0.06);
      slipstream.rotation.z = 0.20;
      root.add(slipstream);

      this.group.add(root);
      this.ghosts.push({
        active: false,
        life: 0,
        maxLife: 0.3,
        group: root,
        joints: {
          pelvis,
          chest,
          armL,
          elbowL,
          armR,
          elbowR,
          hipL,
          kneeL,
          hipR,
          kneeR,
          capeUpper,
          capeLower,
          wingL,
          wingR,
          slipstream,
        },
        mat,
        vx: 0,
        vy: 0,
        vz: 0,
      });
    }
  }

  private buildWingGroup(side: -1 | 1, mat: THREE.ShaderMaterial): THREE.Group {
    const wg = new THREE.Group();

    // Swept leading wing spar curving outward and soaring upward
    const spar = new THREE.Mesh(this.wingSparGeo, mat);
    spar.rotation.set(-0.22, side * -0.42, side * -0.96);
    wg.add(spar);

    // 3 fanned primary pinion feathers
    const pAngles = [
      { rz: -1.16, ry: -0.38, rx: -0.18, ox: 0.32, oy: 0.26, oz: -0.08 },
      { rz: -1.48, ry: -0.32, rx: -0.12, ox: 0.44, oy: 0.18, oz: -0.14 },
      { rz: -1.82, ry: -0.26, rx: -0.06, ox: 0.34, oy: 0.06, oz: -0.16 },
    ];
    for (const p of pAngles) {
      const m = new THREE.Mesh(this.wingPrimaryGeo, mat);
      m.position.set(side * p.ox, p.oy, p.oz);
      m.rotation.set(p.rx, side * p.ry, side * p.rz);
      wg.add(m);
    }

    // 2 lower secondary covert blades
    for (let s = 0; s < 2; s++) {
      const m = new THREE.Mesh(this.wingSecondaryGeo, mat);
      m.position.set(side * (0.18 + s * 0.14), -0.02 - s * 0.06, -0.12 - s * 0.04);
      m.rotation.set(-0.08, side * -0.24, side * (-2.18 - s * 0.24));
      wg.add(m);
    }

    return wg;
  }

  get activeCount(): number {
    let n = 0;
    for (let i = 0; i < POOL; i++) if (this.ghosts[i].active) n++;
    return n;
  }

  /** Drop one sculpted dark-core + Fresnel-rimmed phantom silhouette at world feet position `(x, y, z)`. */
  spawn(
    x: number,
    y: number,
    z: number,
    yaw: number,
    color: number,
    wings: boolean,
    vx = 0,
    vy = 0,
    vz = 0,
    life = 0.28,
  ): void {
    const idx = this.cursor;
    const gh = this.ghosts[idx];
    this.cursor = (idx + 1) % POOL;

    gh.active = true;
    gh.life = life;
    gh.maxLife = Math.max(0.05, life);
    gh.vx = vx;
    gh.vy = vy;
    gh.vz = vz;

    scratchColor.setHex(color);
    gh.mat.uniforms.uRimColor.value.copy(scratchColor);
    gh.mat.uniforms.uCoreColor.value.setRGB(
      0.025 + scratchColor.r * 0.075,
      0.03 + scratchColor.g * 0.075,
      0.055 + scratchColor.b * 0.095,
    );
    gh.mat.uniforms.uLife.value = 1;
    gh.mat.uniforms.uOpacity.value = 0.86;

    gh.group.position.set(x, y, z);
    gh.group.rotation.set(0, yaw + Math.PI, 0);
    gh.group.scale.set(1, 1, 1);

    // Pose the articulated rig dynamically: aerodynamic dive-spear during Meteor Dive-Slam,
    // or alternating left/right athletic sprint-dash lunge during horizontal dashes!
    const j = gh.joints;
    const isDive = vy > 0.85;
    const stride = (idx & 1) === 0 ? 1 : -1;

    if (isDive) {
      j.pelvis.position.y = 0.72;
      j.pelvis.rotation.set(0.42, 0, 0);
      j.chest.rotation.set(0.24, 0, 0);
      j.armL.rotation.set(0.62, 0, 0.22);
      j.elbowL.rotation.set(-0.78, 0, 0);
      j.armR.rotation.set(0.62, 0, -0.22);
      j.elbowR.rotation.set(-0.78, 0, 0);
      j.hipL.rotation.set(-0.68, 0, 0.08);
      j.kneeL.rotation.set(1.12, 0, 0);
      j.hipR.rotation.set(-0.42, 0, -0.08);
      j.kneeR.rotation.set(0.86, 0, 0);
      j.capeUpper.rotation.set(0.56, 0, 0);
      j.capeLower.rotation.set(0.28, 0, 0);
      j.wingL.rotation.set(0.18, 0.36, 0.24);
      j.wingR.rotation.set(0.18, -0.36, -0.24);
    } else {
      j.pelvis.position.y = 0.74;
      j.pelvis.rotation.set(0.26, stride * 0.22, -stride * 0.06);
      j.chest.rotation.set(0.14, -stride * 0.28, 0);
      // Bent sprint arms counter-swinging to the legs
      j.armL.rotation.set(-stride * 0.58 + 0.16, 0, 0.16);
      j.elbowL.rotation.set(-0.88, 0, 0);
      j.armR.rotation.set(stride * 0.58 + 0.16, 0, -0.16);
      j.elbowR.rotation.set(-0.82, 0, 0);
      // Coiled athletic stride with clearly bent knees
      j.hipL.rotation.set(stride > 0 ? -0.62 : 0.48, 0, 0.05);
      j.kneeL.rotation.set(stride > 0 ? 0.76 : 0.64, 0, 0);
      j.hipR.rotation.set(stride > 0 ? 0.48 : -0.62, 0, -0.05);
      j.kneeR.rotation.set(stride > 0 ? 0.64 : 0.76, 0, 0);
      // Billowing cape swept backward along dash slipstream
      j.capeUpper.rotation.set(0.58, stride * 0.10, 0);
      j.capeLower.rotation.set(0.36, -stride * 0.08, 0);
      j.wingL.rotation.set(-0.14, 0.24, 0.12);
      j.wingR.rotation.set(-0.14, -0.24, -0.12);
    }

    j.wingL.visible = wings;
    j.wingR.visible = wings;
    j.slipstream.rotation.set(0.12, stride * 0.5, stride * 0.34);
    j.slipstream.scale.set(1, 1, 1);

    gh.group.visible = true;
  }

  update(dt: number): void {
    for (let i = 0; i < POOL; i++) {
      const gh = this.ghosts[i];
      if (!gh.active) continue;
      gh.life -= dt;
      if (gh.life <= 0) {
        gh.active = false;
        gh.group.visible = false;
        continue;
      }
      const k = gh.life / gh.maxLife;
      const age = 1 - k;
      gh.group.position.x += gh.vx * dt;
      gh.group.position.y += gh.vy * dt;
      gh.group.position.z += gh.vz * dt;

      // Subtle expansion + cloak/wing flare as the afterimage dissipates
      const sc = 1 + age * 0.13;
      gh.group.scale.set(sc, sc * (0.95 + k * 0.05), sc);
      gh.joints.capeUpper.rotation.x += dt * 0.85;
      gh.joints.capeLower.rotation.x += dt * 1.15;
      gh.joints.slipstream.scale.set(1 + age * 0.42, 1 - age * 0.25, 1 + age * 0.42);
      gh.joints.slipstream.rotation.y += dt * 2.2;

      gh.mat.uniforms.uLife.value = k;
      gh.mat.uniforms.uOpacity.value = k * k * 0.86;
    }
  }

  clear(): void {
    for (let i = 0; i < POOL; i++) {
      this.ghosts[i].active = false;
      this.ghosts[i].group.visible = false;
    }
  }

  dispose(): void {
    this.clear();
    for (let i = 0; i < POOL; i++) {
      this.ghosts[i].mat.dispose();
    }
    for (const g of this.sharedGeos) {
      g.dispose();
    }
    this.group.clear();
    this.ghosts.length = 0;
  }
}
