// Builds every block texture at startup and uploads them as layers of one array texture.
// An array texture is an atlas without the bleeding: greedy quads can tile with plain REPEAT.
// Layer i is variant 0 of TEXTURE_NAMES[i]; the further variants of the tiles follow (render/tex/layout.ts).
import * as THREE from 'three';
import { BIOMES } from '../data/biomes';
import { BROKEN_LOOK, TEXTURE_NAMES } from '../data/blocks';
import { type Layout, TABLE_ROWS, layout, layoutTable } from './tex/layout';
import { TONE, toneTable } from './tex/tone';
import { decodeMarked } from './tex/map';
import { reliefLayer, reliefMarked } from './tex/relief';
import { TS, paintTile } from './textures';

const LAYER = TS * TS * 4;

export class Atlas {
  /** Variant 0 of each tile by name index: what icons, held blocks, drops and the gallery's first column draw. */
  readonly tiles: Uint8ClampedArray[] = [];
  texture!: THREE.DataArrayTexture;
  /** The same tiles, linearly filtered, for the terrain shader: it snaps to texels itself, and three only applies
   *  anisotropic filtering to a texture that is not nearest-filtered. */
  filtered!: THREE.DataArrayTexture;
  /** The second layer of every atlas layer: relief normal, surface kind and tint, glow (render/tex/relief.ts). */
  relief!: THREE.DataArrayTexture;
  /** Per name index: variant count, first layer of the further variants, rotation, for the vertex shader; in the
   *  rows below, by country, the layer of the tile's marked variant there. */
  info!: THREE.DataTexture;
  /** The patch table of tone across blocks (render/tex/tone.ts), read by cell. */
  tone!: THREE.Data3DTexture;
  /** Average opaque colour per layer (0xRRGGBB), used for particles and map colours. */
  readonly avg: number[] = [];
  lay!: Layout;
  private data!: Uint8Array;
  private broken = false;

  constructor(maxLayers = 2048) { this.build(maxLayers); }

  /** Lay the atlas out again for a GPU that holds fewer array layers than every variant needs. */
  limit(maxLayers: number): void {
    if (maxLayers >= this.lay.layers) return;
    this.texture.dispose(); this.filtered.dispose(); this.info.dispose(); this.relief.dispose();
    this.build(maxLayers);
  }

  private build(maxLayers: number): void {
    const n = TEXTURE_NAMES.length, lay = layout(maxLayers), data = new Uint8Array(lay.layers * LAYER), rel = new Uint8Array(lay.layers * LAYER);
    this.lay = lay; this.tiles.length = 0; this.avg.length = 0;
    for (let i = 0; i < n; i++) {
      for (let v = 0; v < lay.count[i]; v++) {
        // the GPU's copy carries coverage only; the item builders read variant 0 with the old masks in alpha
        const t = fill(paintTile(TEXTURE_NAMES[i], v, false));
        data.set(t, (v === 0 ? i : lay.extra[i] + v - 1) * LAYER);
        rel.set(reliefLayer(TEXTURE_NAMES[i], v), (v === 0 ? i : lay.extra[i] + v - 1) * LAYER);
        if (v === 0) { const m = fill(paintTile(TEXTURE_NAMES[i], 0)); this.tiles.push(m); this.avg.push(m.avg); }
      }
    }
    for (const { i, biome, layer } of lay.marked) {
      const country = BIOMES[biome].key;
      data.set(fill(decodeMarked(TEXTURE_NAMES[i], country)!.rgba), layer * LAYER);
      rel.set(reliefMarked(TEXTURE_NAMES[i], country), layer * LAYER);
    }
    const make = (mag: THREE.MagnificationTextureFilter, min: THREE.MinificationTextureFilter): THREE.DataArrayTexture => {
      const tex = new THREE.DataArrayTexture(data, TS, TS, lay.layers);
      tex.format = THREE.RGBAFormat; tex.type = THREE.UnsignedByteType;
      tex.magFilter = mag; tex.minFilter = min;
      tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
      tex.generateMipmaps = true; tex.colorSpace = THREE.NoColorSpace;
      tex.needsUpdate = true;
      return tex;
    };
    this.texture = make(THREE.NearestFilter, THREE.NearestMipmapLinearFilter);
    this.filtered = make(THREE.LinearFilter, THREE.LinearMipmapLinearFilter);
    // read texel by texel: a kind or a glow must never be averaged with its neighbour's
    const relief = new THREE.DataArrayTexture(rel, TS, TS, lay.layers);
    relief.format = THREE.RGBAFormat; relief.type = THREE.UnsignedByteType;
    relief.magFilter = relief.minFilter = THREE.NearestFilter; relief.generateMipmaps = false; relief.colorSpace = THREE.NoColorSpace;
    relief.needsUpdate = true;
    this.relief = relief;
    const info = new THREE.DataTexture(layoutTable(lay), n, TABLE_ROWS, THREE.RGBAFormat, THREE.UnsignedByteType);
    info.magFilter = info.minFilter = THREE.NearestFilter; info.generateMipmaps = false; info.colorSpace = THREE.NoColorSpace;
    info.needsUpdate = true;
    this.info = info;
    if (!this.tone) {
      const tone = new THREE.Data3DTexture(toneTable(), TONE, TONE, TONE);
      tone.format = THREE.RedFormat; tone.type = THREE.UnsignedByteType;
      tone.magFilter = tone.minFilter = THREE.NearestFilter; tone.generateMipmaps = false; tone.colorSpace = THREE.NoColorSpace;
      tone.unpackAlignment = 1; tone.needsUpdate = true;
      this.tone = tone;
    }
    this.data = data;
  }

  /** Paint the layers of BROKEN_LOOK with their second look, or with their own again (plan F.2). */
  setBroken(on: boolean): void {
    if (on === this.broken) return;
    this.broken = on;
    for (const [name, second] of Object.entries(BROKEN_LOOK)) {
      const i = TEXTURE_NAMES.indexOf(name);
      if (i < 0) continue;
      for (let v = 0; v < this.lay.count[i]; v++) {
        const t = fill(paintTile(on ? second : name, v, false));
        if (v === 0) this.tiles[i].set(fill(paintTile(on ? second : name, 0)));
        const at = (v === 0 ? i : this.lay.extra[i] + v - 1) * LAYER;
        this.data.set(t, at);
        (this.relief.image.data as Uint8Array).set(reliefLayer(on ? second : name, v), at);
      }
    }
    this.texture.needsUpdate = true; this.filtered.needsUpdate = true; this.relief.needsUpdate = true;
  }
}

/** Give fully transparent texels the tile's mean colour so mipmaps do not fringe dark; keep the mean. */
function fill(t: Uint8ClampedArray): Uint8ClampedArray & { avg: number } {
  let r = 0, g = 0, b = 0, c = 0;
  for (let p = 0; p < t.length; p += 4) if (t[p + 3] > 0 || t[p] + t[p + 1] + t[p + 2] > 0) { r += t[p]; g += t[p + 1]; b += t[p + 2]; c++; }
  if (c) { r = (r / c) | 0; g = (g / c) | 0; b = (b / c) | 0; }
  for (let p = 0; p < t.length; p += 4) if (t[p + 3] === 0 && t[p] + t[p + 1] + t[p + 2] === 0) { t[p] = r; t[p + 1] = g; t[p + 2] = b; }
  return Object.assign(t, { avg: (r << 16) | (g << 8) | b });
}
