// Join a server (section 6, Join a server): address, name and password on the ground tile, the server's answer.
import { TEXT } from '../../font/face';
import { measure } from '../../font/measure';
import { cut } from '../../font/wrap';
import type { Node, Screen } from '../../node';
import type { Colour } from '../../palette';
import { button, paintButton } from '../../parts/button';
import { lv } from '../../parts/common';
import { field } from '../../parts/controls';
import { FORM, formButtonsY, formFieldY, formLabel, formTitle, groundMenu } from '../../parts/menu';
import { firstFieldFocus } from '../books-common';

export type JoinField = 'address' | 'name' | 'password';

/** What a server said to a join, or the page of it. `field` names the field a refusal is about, which is framed in
 *  blood with the refusal under it. */
export interface ServerAnswer { ok: boolean; text: string; field?: JoinField }

export interface JoinWords {
  title: string; address: string; name: string; password: string; join: string; back: string;
  /** The address field's placeholder: the form it takes, with an example. */
  addressHint?: string;
  /** Join after a full server, waiting and then ready. */
  tryIn(n: number): string; tryAgain: string;
}

export interface JoinView {
  words: JoinWords;
  /** Null on a page a server served: its address is the page's own and is not asked for. */
  address: string | null;
  name: string;
  password: string;
  /** Whether the password is asked for: a served page knows whether its server has one. */
  askPassword: boolean;
  /** Join stands disabled until the address and the name would do. */
  ready: boolean;
  /** What the server last said, or nothing yet. A `field` names the field it is about. */
  answer?: ServerAnswer;
  /** A line under a field that the server did not say: why Join stands disabled, said where the missing thing goes. */
  hints?: Partial<Record<JoinField, string>>;
  /** When a full server may be asked again, on the interface's clock: until then Join counts down. */
  retryAt?: number;
  /** The key of the screen's opening, so that each opening puts the focus in its first empty field again. */
  opening?: number;
  onAddress(v: string): void;
  onName(v: string): void;
  onPassword(v: string): void;
  onJoin(): void;
  onBack(): void;
}

const NAME_CHAR = /[A-Za-z0-9 _-]/;
const validAddress = (a: string) => /^[A-Za-z0-9.-]+(:\d{1,5})?$/.test(a.trim());
const validName = (n: string) => n.length >= 1 && n.length <= 16 && [...n].every((c) => NAME_CHAR.test(c));

/** The wait before a full server is asked again. */
export const RETRY_WAIT = 5;

/**
 * A line in the 11 kept under a field, its letters 2 under the field and its first column one in from the field's left
 * edge, bare on the ground tile with its shadow, as the tradition writes a hint under a field. On a strip of the chat
 * wash cut to its words it read as a highlighter chip, a web page's alert.
 */
function fieldNote(id: string, x: number, y: number, text: string, c: Colour): Node {
  const t = cut(text, 198, TEXT);
  return { id, x, y, w: measure(t) + 1, h: 11, read: { text: t }, paint: (s) => { s.text(t, 0, 0, c, true); } };
}

export const joinScreen: Screen<JoinView> = (v, ui) => {
  const rows: JoinField[] = [...(v.address !== null ? ['address' as const] : []), 'name', ...(v.askPassword ? ['password' as const] : [])];
  const value = (k: JoinField) => (k === 'address' ? v.address ?? '' : k === 'name' ? v.name : v.password);
  // Each opening of the screen puts the focus in the field a refusal is about, else the first empty one; a change of the
  // answer while the screen stands moves nothing, since the player is typing.
  const refusedField = v.answer && !v.answer.ok && v.answer.field && rows.includes(v.answer.field) ? v.answer.field : undefined;
  const first = refusedField ?? rows.find((k) => !value(k)) ?? 'name';
  firstFieldFocus(ui, 'join:' + (v.opening ?? 0), 'field:' + first, !!refusedField);
  // Seconds still to wait, counted on the paint's clock and never more than the whole wait.
  const left = (t: number) => (v.retryAt === undefined ? 0 : Math.min(RETRY_WAIT, Math.ceil(v.retryAt - t)));
  const ready = () => v.ready && left(ui.t) <= 0;
  // Enter goes to the view whatever this build thought of the fields: a key can come before the build that follows
  // the last letter typed, and the view knows the fields as they are now
  const enter = { key: (e: { key: string }) => { if (e.key === 'Enter') { if (left(ui.t) <= 0) v.onJoin(); return true; } } };
  const about = v.answer && !v.answer.ok ? v.answer.field : undefined;
  // The title is centred at the head; each label stands 11 over its field, and the 12 under each field hold what the
  // server said about it, in blood when it refuses, so an answer is always read next to what it is about. An answer
  // about no one field (the server is full, or here) is about the first field.
  const kids: Node[] = [formTitle(v.words.title)];
  const said = (key: JoinField) => (v.answer ? (v.answer.ok || !about || !rows.includes(about) ? key === rows[0] : about === key) : false);
  const label: Record<JoinField, string> = { address: v.words.address, name: v.words.name, password: v.words.password };
  const on: Record<JoinField, (t: string) => void> = { address: v.onAddress, name: v.onName, password: v.onPassword };
  const extra: Record<JoinField, Partial<Parameters<typeof field>[0]>> = {
    address: { limit: 200, placeholder: v.words.addressHint }, name: { limit: 16, allow: NAME_CHAR }, password: { limit: 128, password: true },
  };
  rows.forEach((key, i) => {
    const y = formFieldY(i);
    kids.push(formLabel(i, label[key]));
    const n = field({ id: `field:${key}`, x: 113, y, w: 200, h: FORM.fieldH, value: value(key), host: 'ground', onText: on[key], ui, ...extra[key], ...(about === key ? { show: { refused: true } } : {}) });
    n.on = { ...n.on, ...enter };
    kids.push(n);
    const at = y + FORM.fieldH + 1;
    if (said(key)) kids.push(fieldNote(`join.said`, 114, at, v.answer!.text, v.answer!.ok ? 'root.4' : 'blood.lt'));
    else if (v.hints?.[key]) kids.push(fieldNote(`join.hint.${key}`, 114, at, v.hints[key]!, 'root.4'));
  });
  const by = formButtonsY(rows.length);
  // After a full server, Join becomes "Try again" and stands disabled while it counts the wait down.
  const retry = v.retryAt !== undefined;
  const joinLabel = (t: number) => { const n = left(t); return !retry ? v.words.join : n > 0 ? v.words.tryIn(n) : v.words.tryAgain; };
  kids.push(
    {
      id: 'btn:join', x: 113, y: by, w: 200, h: 20, takes: true, focus: v.ready, anim: retry || undefined,
      read: { label: joinLabel(ui.t), disabled: !ready() },
      paint: (s, live) => {
        const n = left(live.t);
        paintButton(s, 200, 20, joinLabel(live.t), lv(live), !v.ready || n > 0);
        // The wait as a strip 2 tall along the foot of the face, emptying from the right by whole units as the
        // seconds run, so a disabled countdown is told from a plain disabled button before its words are read.
        if (retry && n > 0 && v.retryAt !== undefined) {
          const f = Math.max(0, Math.min(1, (v.retryAt - live.t) / RETRY_WAIT));
          s.fill(2, 15, Math.round(f * 195), 2, 'ember');
        }
      },
      on: v.ready ? { click: () => { if (ready()) v.onJoin(); } } : undefined,
    },
    button({ id: 'btn:back', x: 113, y: by + 24, w: 200, label: v.words.back, onPress: v.onBack }),
  );
  return groundMenu(ui, 'join', kids, { on: { key: (e) => { if (e.key === 'Escape') { v.onBack(); return true; } } } });
};
