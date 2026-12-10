// Dropped items as drawn: one small mesh each, bobbing and spinning, lit from the cell it lies in,
// plus vertical rarity-colored light pillars on rare/boss drops (`rarity >= 2`).
import * as THREE from 'three';
import { item } from '../data/items';
import { makeItemMaterial } from './batches';
import type { ItemModels } from './itemModel';

const RARITY_HEX = [0xe9e4d6, 0x7fd66b, 0x5aa9ff, 0xc07bff, 0xffa13c, 0xff5f8a, 0xffe27a] as const;
const BEAM_GEO = new THREE.BoxGeometry(0.11, 1, 0.11);

export class DropView {
  active = false; id = 0; x = 0; y = 0; z = 0; age = 0;
  px = 0; py = 0; pz = 0;   // previous tick position, for interpolation
  /** What the client flies by itself from a `da`: the item, the body it falls and rests with, and when it may be taken.
   *  `fly` > 0: picked up, flying to that player slot for the seconds left in `flyT`. */
  k = ''; n = 0; m = ''; vx = 0; vy = 0; vz = 0; hw = 0.12; h = 0.24; onGround = false; hitH = false; hitUp = false; delay = 0; fly = 0; flyT = 0;
  mesh: THREE.Mesh | null = null;
  beam: THREE.Mesh | null = null;
  beamH = 0;
  light = new THREE.Vector4(1, 0, 0, 0);
}

export class DropRender {
  readonly group = new THREE.Group();
  private mat = makeItemMaterial(false);
  private beamMats = RARITY_HEX.map((c) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.34, depthWrite: false }));
  constructor(private models: ItemModels) { this.mat.side = THREE.DoubleSide; }

  show(v: DropView, key: string): void {
    const cube = this.models.isCube(key), mesh = new THREE.Mesh(this.models.get(key), this.mat), light = v.light;
    mesh.scale.setScalar(cube ? 0.26 : 0.42);
    mesh.onBeforeRender = (_r, _s, _c, _g, material) => { (material as THREE.ShaderMaterial).uniforms.uObj.value.copy(light); (material as THREE.ShaderMaterial).uniformsNeedUpdate = true; };
    v.mesh = mesh; this.group.add(mesh);
    const rar = Math.max(0, Math.min(6, item(key).rarity));
    if (rar >= 2) {
      const h = 1.6 + (rar - 2) * 0.55;
      const beam = new THREE.Mesh(BEAM_GEO, this.beamMats[rar]);
      beam.scale.set(1, h, 1);
      v.beam = beam; v.beamH = h;
      this.group.add(beam);
    } else {
      v.beam = null; v.beamH = 0;
    }
  }
  hide(v: DropView): void {
    v.active = false;
    if (v.mesh) { this.group.remove(v.mesh); v.mesh = null; }
    if (v.beam) { this.group.remove(v.beam); v.beam = null; v.beamH = 0; }
  }

  /** Place the meshes for this frame: position interpolated between ticks, bob and spin advanced with it. */
  render(list: readonly DropView[], alpha: number): void {
    for (const d of list) {
      if (!d.active) continue;
      const m = d.mesh!, age = d.age + (alpha - 1) / 60;
      const x = d.px + (d.x - d.px) * alpha, y = d.py + (d.y - d.py) * alpha, z = d.pz + (d.z - d.pz) * alpha;
      m.position.set(x, y + 0.22 + Math.sin(age * 2.6) * 0.07, z);
      m.rotation.y = age * 1.6;
      if (d.beam) {
        d.beam.visible = d.fly === 0;
        if (d.fly === 0) {
          const pulse = 0.85 + 0.25 * Math.sin(age * 4.2 + d.id);
          d.beam.position.set(x, y + d.beamH * 0.5 + 0.1, z);
          d.beam.scale.set(pulse, d.beamH, pulse);
          d.beam.rotation.y = -age * 1.2;
        }
      }
    }
  }
}
