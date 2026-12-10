// 3D Orbital Starlight Blade Halo (`halo_scepter`): renders 4 glowing crystal blades
// circling the caster in real time while the orbital halo is active.
import * as THREE from 'three';

const BLADES = 4;
const GEO_BLADE = new THREE.BoxGeometry(0.14, 0.14, 0.92);
const GEO_EDGE = new THREE.BoxGeometry(0.24, 0.06, 0.56);

export class HaloView {
  readonly group = new THREE.Group();
  private blades: THREE.Group[] = [];
  private bladeMat = new THREE.MeshBasicMaterial({ color: 0x6ce8ff, transparent: true, opacity: 0.9, depthWrite: false });
  private edgeMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.95, depthWrite: false });
  private left = 0;

  constructor() {
    this.group.visible = false;
    this.group.frustumCulled = false;
    for (let i = 0; i < BLADES; i++) {
      const g = new THREE.Group();
      const b = new THREE.Mesh(GEO_BLADE, this.bladeMat);
      const e = new THREE.Mesh(GEO_EDGE, this.edgeMat);
      e.position.set(0, 0, 0.12);
      g.add(b, e);
      this.group.add(g);
      this.blades.push(g);
    }
  }

  activate(sec: number, color: number): void {
    this.left = Math.max(this.left, sec);
    this.bladeMat.color.setHex(color);
    this.group.visible = true;
  }

  update(dt: number, time: number, px: number, py: number, pz: number): void {
    if (this.left <= 0) {
      if (this.group.visible) this.group.visible = false;
      return;
    }
    this.left = Math.max(0, this.left - dt);
    const fade = Math.min(1, this.left / 0.6);
    this.bladeMat.opacity = 0.85 * fade;
    this.edgeMat.opacity = 0.95 * fade;
    this.group.position.set(px, py + 1.05, pz);
    const rad = 2.15 + Math.sin(time * 4.5) * 0.14;
    for (let i = 0; i < BLADES; i++) {
      const a = time * 5.2 + (i / BLADES) * Math.PI * 2;
      const g = this.blades[i];
      g.position.set(Math.cos(a) * rad, Math.sin(time * 3.8 + i * 1.5) * 0.22, Math.sin(a) * rad);
      g.rotation.set(0.28, -a, Math.sin(time * 6 + i) * 0.2);
      g.scale.setScalar(0.85 + 0.15 * fade);
    }
  }
}
