// Loading (section 6, Loading): the mark, the HUD's thin strip about 20 under it filling in ember, and its lines 4
// under that, bare on the tile. With no strip it is the screen of a wait that has no measure (a join under way, a world
// held by another tab, a connection lost for good): the mark and what is the matter, and the one door out of it.
import type { Node, Screen } from '../../node';
import { TITLE_MARK } from '../../art/title';
import { GROUND_COURSE } from '../../art/ground';
import { paintStrip } from '../../parts/hud';
import { button } from '../../parts/button';
import { titleMark } from '../../parts/keycap';
import { COLUMN_W, groundMenu, menuOrigin } from '../../parts/menu';
import { centreX, measure, rightX } from '../../font/measure';
import { cut, wrap } from '../../font/wrap';

export interface LoadingView {
  /** 0 to 1; the strip never runs back, so a smaller value than the last is held at the last. Left out, there is no
   *  strip: the screen of a wait with no measure. */
  done?(t: number): number;
  /** What is being done, or what is the matter. */
  doing(t: number): string;
  /** Which stage that is, from 1, and how many there are, written "2 of 4", so that a long stall reads as a stage that is
   *  slow. Left out where the wait has one stage. */
  stage?(t: number): string;
  /** On a server, how many are there. */
  here?: string;
  /** The door out of a wait: Cancel while a join is under way, Back to the title once a server is lost. */
  door?: { id: string; label: string; onPress(): void };
  /** Esc: gives up a join. */
  onGiveUp?(): void;
}

/**
 * The track is the HUD's thin strip (5.15), 182 by 5 as the practice strip over the hotbar, its eighteen segments
 * filling unit by unit in ember. A hollow sunk in the tile with a light foot lost its dark top to the joints and read as
 * a line in an open bracket with a lone light corner, a sprite like no other in the game.
 */
const TRACK_W = 182, TRACK_H = 5, SEGMENTS = 18;
const MARK_Y = 60;
const TRACK_X = 213 - Math.floor(TRACK_W / 2);
const TRACK_Y = MARK_Y + TITLE_MARK.h + 20;
/** A wait with no strip says what is the matter in the column, centred, up to three lines. */
const SAY_W = COLUMN_W, SAY_X = 113;

export const loadingScreen: Screen<LoadingView> = (v, ui) => {
  let high = 0;
  const kids: Node[] = [titleMark({ cx: 213, y: MARK_Y })];
  let below: number;
  if (v.done) {
    const done = v.done;
    const rows = v.here ? 2 : 1;
    // The strip stands inside one course, its top on the course's first face row, so that its outline lies on faces all
    // round and never on a joint, whatever the screen's height.
    const { dy } = menuOrigin(ui);
    let shift = (((1 - (TRACK_Y + dy)) % GROUND_COURSE) + GROUND_COURSE) % GROUND_COURSE;
    if (shift > GROUND_COURSE / 2) shift -= GROUND_COURSE;
    const trackY = TRACK_Y + shift;
    const now = v.doing(ui.t);
    kids.push(
      {
        x: TRACK_X, y: trackY, w: TRACK_W, h: TRACK_H, anim: true,
        paint: (s, live) => {
          high = Math.max(high, done(live.t));
          paintStrip(s, { x: 0, y: 0, w: TRACK_W, f: high, segments: SEGMENTS, thin: true, onGround: true, tones: ['ember.lt', 'ember', 'ember.dk'] }, 0, 0);
        },
      },
      {
        // 4 under the track, bare on the tile with their shadow as every line on the ground: what is being done in salt
        // at the track's left end and which stage of how many in grey at its right, then on a server how many are here
        // in grey. On a strip of wash they read as a pane of dark glass.
        id: 'loading', x: TRACK_X, y: trackY + TRACK_H + 4, w: TRACK_W, h: rows * 10, anim: true, read: { text: now },
        paint: (s, live) => {
          const count = v.stage?.(live.t) ?? '';
          s.text(cut(v.doing(live.t), TRACK_W - (count ? measure(count) + 8 : 2)), 0, 0, 'salt', true);
          if (count) s.text(count, rightX(count, TRACK_W - 2), 0, 'root.4', true);
          if (v.here) s.text(cut(v.here, TRACK_W - 2), 0, 10, 'root.4', true);
        },
      },
    );
    below = trackY + TRACK_H + 4 + rows * 10;
  } else {
    // What is the matter, in salt with its shadow where the strip would stand, centred and wrapped in the column.
    const text = v.doing(ui.t);
    const lines = wrap(text, SAY_W).slice(0, 3).map((l) => l.text);
    kids.push({
      id: 'loading', x: SAY_X, y: TRACK_Y, w: SAY_W + 1, h: lines.length * 10 + 1, read: { text },
      paint: (s) => { lines.forEach((l, i) => s.text(l, centreX(l, 0, SAY_W), i * 10, 'salt', true)); },
    });
    below = TRACK_Y + lines.length * 10;
    if (v.here) { kids.push({ x: SAY_X, y: below, w: SAY_W + 1, h: 11, paint: (s) => s.text(cut(v.here!, SAY_W), centreX(cut(v.here!, SAY_W), 0, SAY_W), 0, 'root.4', true) }); below += 10; }
  }
  // The door stands 12 under the last line, in the column, as the menus' other doors.
  if (v.door) kids.push(button({ id: v.door.id, x: SAY_X, y: below + 12, w: COLUMN_W, label: v.door.label, onPress: v.door.onPress }));
  return groundMenu(ui, 'loading.screen', kids, { on: { key: (e) => { if (e.key === 'Escape' && v.onGiveUp) { v.onGiveUp(); return true; } } } });
};
