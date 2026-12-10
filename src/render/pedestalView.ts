// Floating, rotating 3D item showcase & rarity halo above placed Relic Pedestals (`relic_pedestal`).
import * as THREE from 'three';
import { ITEMS, item } from '../data/items';
import { makeItemMaterial } from './batches';
import type { ItemModels } from './itemModel';

const RARITY_HEX = [0xe9e4d6, 0x7fd66b, 0x5aa9ff, 0xc07bff, 0xffa13c, 0xff5f8a, 0xffe27a] as const;
const RING_GEO = new THREE.RingGeometry(0.28, 0.37, 20);
const PILLAR_GEO = new THREE.BoxGeometry(0.14, 1.5, 0.14);

interface PedestalSlot {
  dim: number;
  x: number;
  y: number;
  z: number;
  itemKey: string;
  root: THREE.Group;
  mesh: THREE.Mesh;
  ring: THREE.Mesh;
  pillar: THREE.Mesh;
  light: THREE.Vector4;
}

export class PedestalView {
  readonly group = new THREE.Group();
  private mat = makeItemMaterial(false);
  private ringMats = RARITY_HEX.map((c) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false }));
  private pillarMats = RARITY_HEX.map((c) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.22, depthWrite: false }));
  private slots = new Map<string, PedestalSlot>();
  private dim = 0;

  constructor(private models: ItemModels) {
    this.group.frustumCulled = false;
    this.mat.side = THREE.DoubleSide;
  }

  private keyOf(dim: number, x: number, y: number, z: number): string {
    return `${dim}:${x},${y},${z}`;
  }

  /** Replace the full pedestal showcase list on join (`welcome`). */
  setAll(list: readonly [number, number, number, number, string][], dim: number): void {
    this.clear();
    this.dim = dim;
    for (const [d, x, y, z, k] of list) this.set(d, x, y, z, k);
  }

  /** Update active realm visibility on dimension travel. */
  setDim(dim: number): void {
    this.dim = dim;
    for (const s of this.slots.values()) s.root.visible = s.dim === dim;
  }

  /** Mount or clear a single pedestal's floating 3D trophy item. */
  set(dim: number, x: number, y: number, z: number, itemKey: string): void {
    const id = this.keyOf(dim, x, y, z);
    const prev = this.slots.get(id);
    if (prev) {
      this.group.remove(prev.root);
      this.slots.delete(id);
    }
    if (!itemKey || !ITEMS.has(itemKey)) return;
    const rar = Math.max(0, Math.min(6, item(itemKey).rarity));
    const cube = this.models.isCube(itemKey);
    const light = new THREE.Vector4(1, 0.9, 0.85, 0.7);
    const mesh = new THREE.Mesh(this.models.get(itemKey), this.mat);
    mesh.scale.setScalar(cube ? 0.42 : 0.72);
    mesh.position.set(0, 1.32, 0);
    mesh.onBeforeRender = (_r, _s, _c, _g, material) => {
      (material as THREE.ShaderMaterial).uniforms.uObj.value.copy(light);
      (material as THREE.ShaderMaterial).uniformsNeedUpdate = true;
    };
    const ring = new THREE.Mesh(RING_GEO, this.ringMats[rar]);
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(0, 0.79, 0);
    const pillar = new THREE.Mesh(PILLAR_GEO, this.pillarMats[rar]);
    pillar.position.set(0, 1.5, 0);
    pillar.visible = rar >= 2;
    const root = new THREE.Group();
    root.position.set(x + 0.5, y, z + 0.5);
    root.visible = dim === this.dim;
    root.add(mesh, ring, pillar);
    this.group.add(root);
    this.slots.set(id, { dim, x, y, z, itemKey, root, mesh, ring, pillar, light });
  }

  clear(): void {
    for (const s of this.slots.values()) this.group.remove(s.root);
    this.slots.clear();
  }

  /** Gently hover, spin, and pulse mounted 3D relics. */
  update(time: number): void {
    let idx = 0;
    for (const s of this.slots.values()) {
      if (!s.root.visible) continue;
      const ph = time * 1.9 + idx * 0.9;
      s.mesh.position.y = 1.34 + Math.sin(ph) * 0.1;
      s.mesh.rotation.y = time * 1.15 + idx * 0.5;
      s.ring.rotation.z = -time * 0.8;
      const pulse = 0.9 + 0.14 * Math.sin(time * 2.8 + idx);
      s.ring.scale.setScalar(pulse);
      if (s.pillar.visible) {
        s.pillar.rotation.y = time * 0.7;
        s.pillar.scale.set(pulse, 1, pulse);
      }
      idx++;
    }
  }
}
