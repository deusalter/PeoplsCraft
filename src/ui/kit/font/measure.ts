import { type Face, type Glyph, TEXT, tokens } from './face';

/** The width of a run of glyphs: their widths and one unit between each two. */
export function widthOf(gs: readonly { g: Glyph }[] | readonly Glyph[], face: Face = TEXT): number {
  if (gs.length === 0) return 0;
  let w = 0;
  for (const t of gs) w += 'g' in t ? t.g.w : t.w;
  return w + face.gap * (gs.length - 1);
}

export function measure(str: string, face: Face = TEXT): number { return widthOf(tokens(str, face), face); }

/** Where text starts so that its last column is `right`. */
export function rightX(str: string, right: number, face: Face = TEXT): number { return right - measure(str, face) + 1; }

/** Empty columns at the right of a run's last glyph: a digit's cell is 5 wide whether its ink is or not ("1" is 3). */
function blankRight(str: string, face: Face): number {
  const ts = tokens(str, face);
  const m = ts.length ? ts[ts.length - 1].g.map : null;
  if (!m) return 0;
  for (let c = m.w - 1, n = 0; c >= 0; c--, n++) for (let r = 0; r < m.h; r++) if (m.cells[r * m.w + c] >= 0) return n;
  return 0;
}

/** Where text starts so that its last inked column is `right`: for a column of figures under a word, whose ink must end together. */
export function rightInkX(str: string, right: number, face: Face = TEXT): number { return rightX(str, right, face) + blankRight(str, face); }

/** Where text starts so that it is centred in `w` units from `x`: the odd unit goes to the right. */
export function centreX(str: string, x: number, w: number, face: Face = TEXT): number { return x + Math.floor((w - measure(str, face)) / 2); }

/** A count as the direction writes it: bare under a thousand, with commas above (`1,240`). */
export function count(n: number): string {
  const neg = n < 0;
  const s = String(Math.trunc(Math.abs(n)));
  let out = '';
  for (let i = 0; i < s.length; i++) {
    if (i > 0 && (s.length - i) % 3 === 0) out += ',';
    out += s[i];
  }
  return (neg ? '-' : '') + out;
}

/** A time as `m:ss`. */
export function clock(seconds: number): string {
  const t = Math.max(0, Math.floor(seconds));
  return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;
}
