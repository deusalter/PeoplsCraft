// Biome table. Colours are sRGB tints multiplied onto grey-scale grass / foliage / water textures. The water of the
// fourteen living countries keeps its hue and lightness with its chroma above 20 cut to 0.55 (docs/art/TEXTURES.md,
// R4.10): at full chroma it read as a pure saturated blue beside the calmed grass. Their grass then kept 68% of its
// chroma and 90% of its lightness and turned 8 degrees of hue toward green, their foliage 80% and 93% (the meadows still
// read lime in the noon sun); the desert's and savanna's keep their hue.
export interface BiomeDef {
  id: number; key: string; name: string;
  grass: number; foliage: number; water: number;
  fog: [number, number, number];   // multiplier on the horizon colour
  haze: number;                    // extra fog density (0 = clear)
}
const b = (key: string, name: string, grass: number, foliage: number, water: number, fog: [number, number, number] = [1, 1, 1], haze = 0) =>
  ({ key, name, grass, foliage, water, fog, haze });

const LIST = [
  b('ocean', 'Samudda', 0x7ba87b, 0x689d67, 0x5670b8),
  b('beach', 'Vela', 0x94b484, 0x7ca86f, 0x5d9ecc),
  b('plains', 'Yavas', 0x85ac77, 0x73a366, 0x5d83c3),
  b('forest', 'Vana', 0x6c9765, 0x5a8e56, 0x577ab8),
  b('palewood', 'Davalavan', 0x8bb083, 0x98be85, 0x628fc8),
  b('bloomvale', 'Kusum', 0x88b899, 0x88bc93, 0x76b2dd, [1.04, 0.98, 1.04]),
  b('taiga', 'Tusāravan', 0x678b73, 0x507d64, 0x5272ae, [0.96, 1.0, 1.04]),
  b('tundra', 'Hima', 0x87a395, 0x749985, 0x4b68a3, [0.95, 1.0, 1.08], 0.25),
  b('desert', 'Marudesha', 0xafa478, 0x9c9a63, 0x5fb0ce, [1.1, 1.0, 0.86], 0.15),
  b('savanna', 'Kāsa', 0xa79d6a, 0x929356, 0x5c98c4, [1.06, 1.0, 0.9]),
  b('jungle', 'Aranna', 0x629564, 0x4c8957, 0x58b6bf, [0.9, 1.03, 0.92], 0.3),
  b('swamp', 'Panka', 0x657d59, 0x59744b, 0x547959, [0.82, 0.95, 0.8], 0.6),
  b('crags', 'Pabbat', 0x779671, 0x60875f, 0x5678b5),
  b('peaks', 'Sānu', 0x87a395, 0x6a8f7b, 0x4b68a3, [0.96, 1.0, 1.06], 0.1),
  b('hollows', 'Fungus Caverns', 0x3f8f86, 0x3a8f7a, 0x2fa08a, [1, 1, 1]),
  b('hollows_crystal', 'Crystal Caverns', 0x5f6fb0, 0x5a6ab0, 0x5a5ad0, [1, 1, 1]),
  b('rift', 'Island Meadow', 0x8fd8c8, 0x9fd8e0, 0x6fc0f0, [1, 1, 1]),
  b('rift_shards', 'Crystal Islands', 0xb0c8f0, 0xc0c8f8, 0x8fb0f8, [1, 1, 1]),
];
export const BIOMES: BiomeDef[] = LIST.map((x, id) => ({ id, ...x }));
export const BIOME: Record<string, number> = Object.fromEntries(BIOMES.map((x) => [x.key, x.id]));

// Flat RGB tables for the mesher (index = biome * 3).
export const GRASS_RGB = new Uint8Array(BIOMES.length * 3);
export const FOLIAGE_RGB = new Uint8Array(BIOMES.length * 3);
export const WATER_RGB = new Uint8Array(BIOMES.length * 3);
for (const x of BIOMES) {
  const put = (a: Uint8Array, c: number) => { a[x.id * 3] = c >> 16; a[x.id * 3 + 1] = (c >> 8) & 255; a[x.id * 3 + 2] = c & 255; };
  put(GRASS_RGB, x.grass); put(FOLIAGE_RGB, x.foliage); put(WATER_RGB, x.water);
}
