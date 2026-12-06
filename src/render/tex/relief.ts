// The second atlas layer (docs/art/TEXTURES.md sections 3.1 and 5): per texel the relief normal, the surface kind,
// the tint mask and the glow, built from a tile's pixel map. A tile still drawn by an old painter has none: its
// kind byte says so and the shader lights it flat, as before.
import { decodeMarked, decodeTile, type Decoded } from './map';

/** Relief per height step, in texels, by kind index (m w p t g c l k). */
export const RELIEF = [0.35, 0.2, 0.25, 0.2, 0, 0.5, 0.3, 0.15];
/** Specular strength and Blinn tightness by kind index, read by the chunk shader (kept in step with KIND_GLSL). */
export const SPEC = [0, 0.35, 0.2, 0.55, 0.7, 0.6, 0.1, 0];
export const TIGHT = [6, 40, 28, 60, 140, 90, 14, 1];
/** Kind byte of a texel with no map. */
export const NO_MAP = 255;

/** GLSL tables of the same numbers. */
export const KIND_GLSL = `const float KIND_SPEC[8] = float[8](${SPEC.map((v) => v.toFixed(3)).join(', ')});
const float KIND_TIGHT[8] = float[8](${TIGHT.map((v) => v.toFixed(1)).join(', ')});`;

/**
 * RGBA per texel: normal x and y in tile space (x along the columns, y down the rows, 128 = flat), kind index * 32
 * + 16 if tinted (255 = no map), glow 0..255.
 */
export function reliefLayer(name: string, v: number): Uint8Array {
  return reliefOf(decodeTile(name, v));
}

/** The relief layer of a tile's marked variant for one country (TEXTURES.md 4.1). */
export function reliefMarked(name: string, country: string): Uint8Array {
  return reliefOf(decodeMarked(name, country));
}

function reliefOf(d: Decoded | undefined): Uint8Array {
  const out = new Uint8Array(1024);
  if (!d) {
    for (let i = 0; i < 256; i++) { out[i * 4] = 128; out[i * 4 + 1] = 128; out[i * 4 + 2] = NO_MAP; }
    return out;
  }
  const h = (x: number, y: number): number => d.height[((y + 16) & 15) * 16 + ((x + 16) & 15)];
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
    const i = y * 16 + x, k = d.kind[i], s = RELIEF[k];
    // the edge wraps, so a tile whose edge rows meet its neighbour's meets it without a seam in the light
    const gx = ((h(x + 1, y) - h(x - 1, y)) / 2) * s, gy = ((h(x, y + 1) - h(x, y - 1)) / 2) * s;
    const l = Math.hypot(gx, gy, 1);
    out[i * 4] = Math.round((-gx / l) * 127 + 128);
    out[i * 4 + 1] = Math.round((-gy / l) * 127 + 128);
    out[i * 4 + 2] = k * 32 + ((d.rgba[i * 4 + 3] ? d.tint[i] : holeTint(d, x, y)) ? 16 : 0);
    out[i * 4 + 3] = d.glow[i];
  }
  return out;
}

/**
 * The tint of a cut-out texel, taken from the opaque texels round it. At range the colour is read from a mip level,
 * where a hole holds the average of its neighbours and passes the alpha test, but the tint mask is read at the texel
 * itself: an untinted hole in a tinted canopy showed as a pale fleck of the untinted grey.
 */
function holeTint(d: { rgba: Uint8ClampedArray; tint: Uint8Array }, x: number, y: number): number {
  for (let r = 1; r < 16; r++) {
    let on = 0, all = 0;
    for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      const j = ((y + dy + 16) & 15) * 16 + ((x + dx + 16) & 15);
      if (d.rgba[j * 4 + 3]) { all++; on += d.tint[j]; }
    }
    if (all) return on * 2 >= all ? 1 : 0;
  }
  return 0;
}
