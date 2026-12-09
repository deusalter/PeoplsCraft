// A client that dials again while a graceful stop is still saving: it must hear 'shutdown' (and so try again), not be
// left unread until the hello timer ends it for good with 'proto'.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Session } from '../../src/client/session';
import { loopback } from '../../src/net/loopback';
import { HELLO_WITHIN, RETRY_CODES, type S2C } from '../../src/net/protocol';
import { MemStorage } from '../../src/sim/storage';
import { lastSave } from '../../server/main';
import { client, enter, rig } from './hostlib';

/** A socket end that listens before the host takes it, as a ws client's does: the host may answer inside connect(). */
function dialer(): { s: Session; got: S2C[]; closed: string[]; join(h: { connect(c: unknown): void }): void } {
  const { transport, conn } = loopback({ local: false }), s = new Session(transport), got: S2C[] = [], closed: string[] = [];
  s.on('error', (m) => { got.push(m); }); s.on('welcome', (m) => { got.push(m); });
  const was = transport.onClose;
  transport.onClose = (code) => { closed.push(code); was?.(code); };
  return { s, got, closed, join: (h) => { h.connect(conn); } };
}

test('a client that redials while a slow stop runs is told shutdown at once, and never proto', { timeout: 30000 }, async () => {
  /** close() stands for the shutdown backup on a slow card: longer than the hello timer. */
  const slow = HELLO_WITHIN * 1000 + 1500;
  class SlowClose extends MemStorage { override async close(): Promise<void> { await new Promise((ok) => setTimeout(ok, slow)); return super.close(); } }
  const r = await rig(false, new SlowClose());
  const a = client(r.host, { local: false });
  a.hello('Ada', 'a'.repeat(32));
  await enter(r, a);
  const stopping = lastSave(r.host, () => false, { log: () => {} });
  a.s.pump();
  assert.equal(a.of('error').at(-1)?.code, 'shutdown');
  // the ws client redials 0.5 s later; the listener is still open, so main.ts hands the socket to connect()
  await new Promise((ok) => setTimeout(ok, 500));
  const b = dialer();
  b.join(r.host);
  b.s.hello({ name: 'Ada', token: 'a'.repeat(32), view: 8, build: 'test' });
  b.s.pump();
  const codes = (): string[] => b.got.map((m) => (m.t === 'error' ? m.code : m.t));
  assert.deepEqual(codes(), ['shutdown'], 'told at once');
  assert.deepEqual(b.closed, ['shutdown']);
  for (let i = 0; i < (slow + 500) / 100; i++) { await new Promise((ok) => setTimeout(ok, 100)); b.s.pump(); }
  await stopping;
  b.s.pump();
  assert.deepEqual(codes(), ['shutdown'], 'nothing after it: no welcome, no proto');
  assert.deepEqual(b.closed, ['shutdown']);
  assert.ok(RETRY_CODES.includes('shutdown'));
});
