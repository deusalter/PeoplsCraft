// The server's byte counters by stream (6.5): a WebSocket `Conn` counts what it hands its socket only once the host has
// given it a counter, and then by the stream of 6.5 each message belongs to, to the byte, as the other end receives it.
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { test } from 'node:test';
import { WebSocket } from 'ws';
import { MSG_SNAPSHOT, type S2C } from '../../src/net/protocol';
import { type Conn, type Stream, noBytes, streamOf } from '../../src/net/transport';
import { attachWs } from '../../server/wsserver';

const env = { now: () => performance.now(), setTimer: (fn: () => void, ms: number) => setTimeout(fn, ms), clearTimer: (h: unknown) => clearTimeout(h as NodeJS.Timeout), log: () => {} };

test('a WebSocket connection counts the bytes it sends by stream once it has a counter, and nothing before', async () => {
  const http = createServer();
  const conns: Conn[] = [];
  const ws = attachWs(http, '/ws', env, (c) => { conns.push(c); });
  await new Promise<void>((ok) => http.listen(0, '127.0.0.1', () => ok()));
  const port = (http.address() as AddressInfo).port;
  const got = noBytes();
  const sock = new WebSocket(`ws://127.0.0.1:${port}/ws`);
  let n = 0;
  sock.on('message', (d, bin) => {
    n++;
    const b = d as Buffer;
    if (bin) got[b[0] === MSG_SNAPSHOT ? 'snapshot' : 'other'] += b.length;
    else got[streamOf((JSON.parse(b.toString()) as S2C).t)] += b.length;
  });
  await new Promise<void>((ok) => sock.once('open', () => ok()));
  for (let i = 0; i < 50 && !conns.length; i++) await new Promise((r) => setTimeout(r, 10));
  const c = conns[0];
  const msgs: S2C[] = [
    { t: 'fx', l: [['s', 'dig', 1, 1, 0.5, 2.5, 3]] }, { t: 'b', dim: 0, l: [1, 2, 3, 4, 5] }, { t: 'ce', dim: 0, l: [] },
    { t: 'time', clock: 0.25, tick: 9 }, { t: 'chat', slot: 1, name: 'Ada', text: 'é ā' },
  ];
  const snap = new Uint8Array([MSG_SNAPSHOT, 0, 0, 0, 7, 7]).buffer, other = new Uint8Array([9, 9, 9]).buffer;
  // before the host meters: sent, and counted nowhere
  c.send(msgs[0]); c.sendBin(snap);
  assert.equal(c.sent, undefined);
  for (let i = 0; i < 100 && n < 2; i++) await new Promise((r) => setTimeout(r, 10));
  const before = { ...got };
  c.sent = noBytes();
  for (const m of msgs) c.send(m);
  c.sendBin(snap); c.sendBin(other);
  for (let i = 0; i < 200 && n < 2 + msgs.length + 2; i++) await new Promise((r) => setTimeout(r, 10));
  assert.equal(n, 2 + msgs.length + 2);
  const after: Record<Stream, number> = noBytes();
  for (const k of Object.keys(after) as Stream[]) after[k] = got[k] - before[k];
  assert.deepEqual(c.sent, after, 'what the other end received, by stream');
  assert.ok(after.fx > 0 && after.b > 0 && after.ce > 0 && after.snapshot === 6 && after.other > 3, JSON.stringify(after));
  assert.equal(after.st, 0);
  sock.close();
  ws.close();
  await new Promise<void>((ok) => http.close(() => ok()));
});
