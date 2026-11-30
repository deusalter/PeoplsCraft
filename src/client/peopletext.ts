// What the people of the world say, from the people's text file (docs/world/play/text/people.json).
import raw from '../../docs/world/play/text/people.json?raw';

let lines: Record<string, unknown> | null = null;
/** One of the lines of `key`, picked by `n`, or null where the file has none. */
export function peopleLine(key: string, n: number): string | null {
  const v = (lines ??= JSON.parse(raw) as Record<string, unknown>)[key];
  if (typeof v === 'string') return v;
  return Array.isArray(v) && v.length && typeof v[0] === 'string' ? (v[n % v.length] as string) : null;
}
