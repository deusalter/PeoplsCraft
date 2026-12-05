// The line of a site the crew comes on, from the sites' text file (docs/world/play/text/sites.json).
import raw from '../../docs/world/play/text/sites.json?raw';
import { tx } from '../core/text';

let lines: Record<string, unknown> | null = null;
/** `site.sight:<key>`, or null where no file has it; the stores of step 5 keep theirs in rpg-stores.json. */
export function siteSight(key: string): string | null {
  const v = (lines ??= JSON.parse(raw) as Record<string, unknown>)['site.sight:' + key];
  return typeof v === 'string' ? v : tx('site.sight:' + key) || null;
}
