// The line of a site the crew comes on, from the sites' text file (docs/world/play/text/sites.json).
import raw from '../../docs/world/play/text/sites.json?raw';

let lines: Record<string, unknown> | null = null;
/** `site.sight:<key>`, or null where the file has none. */
export function siteSight(key: string): string | null {
  const v = (lines ??= JSON.parse(raw) as Record<string, unknown>)['site.sight:' + key];
  return typeof v === 'string' ? v : null;
}
