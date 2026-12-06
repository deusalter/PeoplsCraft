// What the people of the world say over their heads, from the text loader: people.json and the step 5 files alike.
import { txLines } from '../core/text';

/** One of the lines of `key`, picked by `n`, or null where the files have none. */
export function peopleLine(key: string, n: number): string | null {
  const l = txLines(key);
  return l.length ? l[n % l.length] : null;
}
