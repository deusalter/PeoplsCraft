// Pooled 3D voxel afterimage phantom trail for active dashes (`grit_sash`, `eclipse_veil`)
// and Meteor Dive-Slams. Uses a compact pool of translucent glowing voxel silhouettes with zero per-frame allocations.
import * as THREE from 'three';

const POOL = 12;

interface Ghost {
  active: boolean;
  life: number;
  maxLife: number;
  group: THREE.Group;
  mat: THREE.MeshBasicMaterial;
  vx: number;
  vy: number;
  vz: number;
}

const GEO_HEAD = new THREE.BoxGeometry(0.42, 0.42, 0.42);
const GEO_BODY = new THREE.BoxGeometry(0.48, 0.68, 0.28);
const GEO_LIMB = new THREE.BoxGeometry(0.18, 0.58, 0.18);
const GEO_WING = new THREE.BoxGeometry(0.62, 0.44, 0.08);

export class AfterimageView {
  readonly group = new THREE.Group();
  private ghosts: Ghost[] = [];
  private cursor = 0;

  constructor() {
    this.group.frustumCulled = false;
    for (let i = 0; i < POOL; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      });
      const g = new THREE.Group();
      g.visible = false;
      g.frustumCulled = false;

      const head = new THREE.Mesh(GEO_HEAD, mat); head.position.set(0, 1.52, 0);
      const body = new THREE.Mesh(GEO_BODY, mat); body.position.set(0, 0.96, 0);
      const armL = new THREE.Mesh(GEO_LIMB, mat); armL.position.set(-0.34, 0.95, 0.08); armL.rotation.x = -0.35;
      const armR = new THREE.Mesh(GEO_LIMB, mat); armR.position.set(0.34, 0.95, 0.08); armR.rotation.x = -0.35;
      const legL = new THREE.Mesh(GEO_LIMB, mat); legL.position.set(-0.14, 0.34, -0.06); legL.rotation.x = 0.22;
      const legR = new THREE.Mesh(GEO_LIMB, mat); legR.position.set(0.14, 0.34, 0.08); legR.rotation.x = -0.22;
      const wingL = new THREE.Mesh(GEO_WING, mat); wingL.position.set(-0.56, 1.15, -0.22); wingL.rotation.set(-0.2, 0.35, 0.18);
      const wingR = new THREE.Mesh(GEO_WING, mat); wingR.position.set(0.56, 1.15, -0.22); wingR.rotation.set(-0.2, -0.35, -0.18);
      g.add(head, body, armL, armR, legL, legR, wingL, wingR);
      this.group.add(g);
      this.ghosts.push({ active: false, life: 0, maxLife: 0.3, group: g, mat, vx: 0, vy: 0, vz: 0 });
    }
  }

  /** Drop one translucent glowing phantom silhouette at world feet position `(x, y, z)`. */
  spawn(x: number, y: number, z: number, yaw: number, color: number, wings: boolean, vx = 0, vy = 0, vz = 0, life = 0.28): void {
    const gh = this.ghosts[this.cursor];
    this.cursor = (this.cursor + 1) % POOL;
    gh.active = true;
    gh.life = life;
    gh.maxLife = life;
    gh.vx = vx; gh.vy = vy; gh.vz = vz;
    gh.mat.color.setHex(color);
    gh.mat.opacity = 0.52;
    gh.group.position.set(x, y, z);
    gh.group.rotation.set(0, yaw + Math.PI, 0);
    gh.group.scale.set(1, 1, 1);
    gh.group.children[6].visible = wings;
    gh.group.children[7].visible = wings;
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
      gh.group.position.x += gh.vx * dt;
      gh.group.position.y += gh.vy * dt;
      gh.group.position.z += gh.vz * dt;
      const sc = 1 + (1 - k) * 0.14;
      gh.group.scale.set(sc, sc * (0.94 + k * 0.06), sc);
      gh.mat.opacity = k * k * 0.52;
    }
  }
}
