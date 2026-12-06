// uilint: pending books
// One plain DOM drawing of any window model (docs/rpg/DESIGN.md 0.5 Windows): its fields as labelled rows, for a window
// whose own drawing has not come yet. Step 6 replaces every drawing from src/ui/kit/.
import { el } from './web/el';

export function drawModel(root: HTMLElement, model: unknown, title = ''): void {
  root.innerHTML = '';
  if (title) el('div', 'ttl', root, title);
  const put = (v: unknown, into: HTMLElement): void => {
    if (v === null || v === undefined) return;
    if (typeof v !== 'object') { el('div', 'ln', into, String(v)); return; }
    for (const x of Array.isArray(v) ? v : Object.values(v as Record<string, unknown>)) put(x, into);
  };
  put(model, root);
}
