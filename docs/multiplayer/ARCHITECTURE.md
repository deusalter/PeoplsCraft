# Peopls Craft multiplayer: architecture

Status: contract for the co-op milestone. Written against commit `8187558` (main), which already
contains `scripts/headless.mjs` (headless Chrome harness) and declares `playwright-core`.
This version has been through one adversarial review; section 14 lists what was raised and what changed.
Audience: implementation agents working in parallel. Where this document gives a name, a field, a byte
offset or a number, build exactly that. Where it is silent, keep what the code does today.

Target: 8 players, 12-chunk view each, 60 Hz simulation step, playable at 150 ms latency, one Node
process on an ARM64 Linux box, and solo play running the same simulation in a Web Worker.

Contents

1. Overview
2. Module map
3. Public surface of the simulation
4. Protocol
5. Inventory and container ops
6. Timing, interest, bandwidth, CPU
7. Co-op rules (exact numbers)
8. Save formats and migration
9. Hard cases
10. Test harness and bots
11. Build order
12. Risks not retired by reading
13. Deviations and why
14. Review log

Vocabulary used throughout

| Term | Meaning |
| --- | --- |
| sim | The headless simulation in `src/sim/`. No Three.js, no DOM, no timers, no `Math.random`. |
| host | `SimHost` in `src/net/host.ts`: owns one `Sim`, its clock, its connections, its storage and chunk source. The Node server, the solo worker and the in-thread harness each create exactly one. |
| client | The browser page (or a bot): view, input, the local player's movement, prediction. |
| realm | One dimension's live state inside the sim (0 Overworld, 1 Hollows, 2 Skyrift). |
| sim chunk | A chunk whose full 65,536-cell block array is held by the sim (near a player). |
| edit map | Per chunk: the cells that differ from generated terrain, plus a revision counter. |
| op | A sequenced, deterministic inventory or container manipulation. |
| fx | A side effect leaving the sim: sound, particle burst, banner, toast, floater, shake, hit mark. |
| record id | A player's storage key (4.2). The only handle the sim uses to refer to a player from other state. |
| slot | A number 1..250 naming a player on the wire for one session. Reused after its owner is parked. |
| active | A player that is online, loaded, landed and not stalled (3.3, 7.9). Only active players act, are targeted or are hurt. |
| stalled, lingering, parked | The three ways of being in memory without being active (7.9). |
| full commit | The only kind of save: every dirty record, taken at one instant, written atomically (8.1). |

Constants (single definitions; import, never copy)

| Name | Value | File |
| --- | --- | --- |
| `STEP` | `1 / 60` s | `src/sim/clock.ts` |
| `SNAP_EVERY` | 3 ticks (20 Hz) | `src/net/protocol.ts` |
| `MOVE_EVERY` | 3 ticks (20 Hz) | `src/net/protocol.ts` |
| `INTERP_MIN` / `INTERP_MAX` | 6 / 15 ticks (100 / 250 ms); 4 ticks on local transports | `src/net/protocol.ts` |
| `SIM_RADIUS` / `SIM_KEEP` | 5 / 7 chunks (Chebyshev) | `src/sim/voxels.ts` |
| `PROTO` | 1 | `src/net/protocol.ts` |
| `MOB_R` / `MOB_R_OUT` | 80 / 88 blocks | `src/net/protocol.ts` |
| `PLAYER_R` | 160 blocks | `src/net/protocol.ts` |
| `DROP_R` / `DROP_R_OUT` | 48 / 64 blocks | `src/net/protocol.ts` |
| `PROJ_R` | 96 blocks | `src/net/protocol.ts` |
| `CE_BYTES` | 32 KB of `ce` per connection per tick (256 KB on local transports) | `src/net/protocol.ts` |
| `STALL_AFTER` / `LINGER` | 90 ticks (1.5 s) / 30 s | `src/sim/player.ts` |
| `DIG_SURPLUS` / `ACT_SURPLUS` | 1.0 s / 0.5 s | `src/sim/actions.ts` |

Every other number of section 4 that two sides or two lanes must agree on (message and list limits, coordinate
bounds, record sizes, flag bits, buffer thresholds, subscription ranges, rate buckets, keepalive times) has a
name in `src/net/protocol.ts` as well; that file is the list.

---

## 1. Overview

The game becomes three layers.

- `src/sim/`: the whole simulation, shaped as `Sim { realms[3], players, shared }`. Deterministic given
  its inputs and its seeded PRNG. It talks to the outside through four injected interfaces only:
  `Sink` (messages and fx out), `ChunkSource` (generated terrain in), `Storage` (through the host) and
  a logger.
- `src/net/`: message types, the binary codec, three transports, and `SimHost`, which turns sim state
  into per-connection messages (interest sets, snapshots) and inbound messages into sim calls.
- The client (`src/game.ts`, `src/client/`, `render/`, `ui/`, `audio/`, `player/`, `world/`): draws,
  reads input, owns the local player's movement, predicts its own block edits and inventory ops, and
  interpolates everything else about 100 ms in the past.

Terrain is never sent. Both sides run `src/world/gen/*` from the seed. The server sends, per chunk, the
edit map; the client applies it on top of its own generation.

```
SERVER MODE
  browser, one per player                               Node process (ARM64 Linux)
 +-----------------------------------+                +----------------------------------------------+
 | main thread                       |   WebSocket    | main thread                                  |
 |  Game: view, input, HUD, audio    |   ws://h:p/ws  |  http: static dist/client, GET /info         |
 |  Player controller (owns movement)| <============> |  ws:   one Conn per socket                   |
 |  ClientVoxels + World (meshing)   |   JSON text +  |  SimHost                                     |
 |  EntityStore (interpolation)      |   binary       |    Sim.step() at 60 Hz (never pauses,        |
 |  InvClient (op prediction)        |   frames,      |      idles when nobody is online)            |
 |  WsTransport (retry + backoff)    |   one port     |    interest sets, snapshots at 20 Hz         |
 +-----------------------------------+                |    DiskStorage (async fs, temp + rename)     |
 | chunk workers x N: gen + light    |                +----------------------------------------------+
 |   + mesh (src/world/worker.ts)    |                | worker_threads x M: server/genworker.ts      |
 +-----------------------------------+                |   (terrain generation only, no lighting)     |
                                                      +----------------------------------------------+

SOLO MODE (one browser tab, world from the title menu)
 +-----------------------------------+  postMessage   +----------------------------------------------+
 | main thread: the same client code |  structured    | sim Web Worker: src/sim-worker.ts            |
 |  WorkerTransport                  | <============> |  SimHost + Sim (real clock, pausable)        |
 +-----------------------------------+  clone, same   |  IdbStorage (database "cairnlight", v2)      |
 | chunk workers x N (gen+light+mesh)|  messages      |  InlineSource (generates inside the tick     |
 +-----------------------------------+                |    budget; see Deviations D9)                |
                                                      +----------------------------------------------+

HARNESS MODE (?quick=<seed>, also the in-process mode used by Node tests)
 +---------------------------------------------------------------------------------------------------+
 | one thread: client code + LoopbackTransport + SimHost + Sim (manual clock) + IdbStorage/MemStorage |
 +---------------------------------------------------------------------------------------------------+
   ?quick=<seed>&worker runs the harness against the sim worker instead (manual clock over messages).
```

One code path: the server, the worker and the harness all run `new SimHost(...)` over the same `Sim`.
They differ only in which `Storage`, `ChunkSource`, clock driver and connection type they pass in.

Ownership summary

| Thing | Owner | Client role |
| --- | --- | --- |
| Local player position, velocity, look | client | sends 20 Hz and in front of every action; obeys authoritative teleports |
| Block edits, block entities (chests, forges, nests) | sim | predicts own break / place / door; receives the rest |
| Inventory, equipment, crafting grid, cursor, shop, containers | sim | applies ops locally, reconciles on snapshot |
| Creatures, bosses, minions, townsfolk bodies | sim | interpolates; picks melee targets by its own ray |
| Projectiles, drops | sim | receives spawn and end events, simulates the flight locally |
| hp, mana, hunger, xp, buffs, death, respawn | sim | displays |
| Clock, flags, quest index, events, homes, gates | sim (shared by all) | mirrors |
| Particles, sounds, camera shake, held-item model, corpses | client | plays fx events; derives the rest from replicated state |

---

## 2. Module map

### 2.1 Import rules (enforced by the compiler and by `npm run check`)

- `src/sim/**`, `src/core/**`, `src/data/**` (except the moved validator), `src/world/gen/**` and the
  pure files of `src/net/` are compiled by `tsconfig.sim.json`: `"lib": ["ES2022"]`, `"types": []`,
  no DOM. A sim file that imports client code pulls that file into the pure program and fails there.
- The client may import from `src/sim/**` and `src/net/**`. The reverse is forbidden.
- `tsconfig.server.json` compiles `server/**` and `scripts/**` with `"lib": ["ES2022"]`,
  `"types": ["node"]`. Node types must not be visible to the sim program.
- `npm run check` = `tsc -p tsconfig.json --noEmit && tsc -p tsconfig.sim.json --noEmit && tsc -p tsconfig.server.json --noEmit && node scripts/lint-sim.mjs`.
  `lint-sim.mjs` fails on `Math.random`, `Date.now`, `performance.`, `setTimeout`, `setInterval`,
  `console.` and `from 'three'` anywhere under `src/sim/`.
- Randomness in the sim comes from `sim.rnd()` (one `mulberry32` stream, state saved in the world
  record) or from a hash of stable inputs. Time comes from `sim.tick`. Logging goes through `deps.log`.

`tsconfig.sim.json`

```json
{
  "compilerOptions": { "target": "ES2022", "module": "ESNext", "moduleResolution": "bundler",
    "lib": ["ES2022"], "types": [], "strict": true, "noImplicitAny": true, "skipLibCheck": true,
    "isolatedModules": true, "noEmit": true },
  "include": ["src/sim", "src/core", "src/data", "src/world/gen",
    "src/net/protocol.ts", "src/net/codec.ts", "src/net/snapshot.ts", "src/net/transport.ts", "src/net/validate.ts", "src/net/clientvoxels.ts",
    "src/net/interest.ts", "src/net/invsync.ts", "src/net/host.ts", "src/net/hostchunks.ts", "src/net/hostsnap.ts",
    "src/net/loopback.ts"]
}
```

### 2.2 New files

`src/sim/` (headless simulation)

| File | Responsibility |
| --- | --- |
| `clock.ts` | `STEP`, tick counters, `dayAmount(clock, dim)` (the formula now inside `Gfx.update`: `smoothstep(-0.1, 0.22, sunElev)`), `isNight(clock)`. |
| `sim.ts` | `Sim`: realms, players, shared state, `step()`, `handle()`, `join()`, `leave()`, `takeDirty()`. Tick order (6.1). |
| `realm.ts` | `Realm`: one dimension. Owns `SimChunks`, `MobSim`, `ProjSim`, `DropSim`, `Fluids`, block ticking. Implements `VoxelWrite` and `BlockEnts`. |
| `voxels.ts` | `VoxelRead`, `VoxelWrite`, `BlockEnts`, `SimChunk`, `SimChunks` (load / unload by player distance, heightmaps, generator-entity rule), `ChunkEdits`, `EditStore`. |
| `chunksource.ts` | `ChunkSource` interface, `InlineSource`. |
| `genjob.ts` | `genChunk(seed, dim, cx, cz): GenOut & { hash }` and `hashBlocks(u8): number` (FNV-1a 32). The only place generators are constructed and cached. Used by `src/world/worker.ts`, `server/genworker.ts`, `InlineSource`, bots and migration. |
| `light.ts` | `LightSource { sky(x, y, z): number; block(x, y, z): number }` (0..15 each): the only way sim rules read light. From stage 2 its implementation is `ApproxLight` (`skyApprox`, `blockLightApprox`, 7.8). |
| `physics.ts` | Moved from `src/player/physics.ts` unchanged except `World` -> `VoxelRead`. |
| `body.ts` | `PlayerBody`: the fields, `teleport`, `look` and `tick(dt, input, w, time)` of today's `Player`, with `input: InputState { down(code): boolean; hit(code): boolean }`. No camera. Used by the client and by bots. `jumps` counts every jump, from the ground or in the air: what a movement message reports as `jumped` (4.5). |
| `inventory.ts` | Moved from `src/systems/inventory.ts`; gains `assignWire(inv, wire)` (5.3). |
| `stats.ts` | Moved from `src/systems/stats.ts`; `damage()` takes `rnd`. |
| `invops.ts` | `InvOp` union, `applyOp(state, op, ctx)` (section 5). Shared by sim and client. |
| `rules.ts` | Pure rules used by both sides: `reach`, `canHarvest`, `breakTime`, `breakTimeMin` (4.7), `accepts`, `refusal`, `smeltable`, `itemValue`, `sellPrice`, `rollLoot`, `standSpot`, `bodyFree`, `freeSpot` (4.5), `findSpawn`, `goods(npc, flags)`, `attackRate`, `maxSpeed`, `sortCompare` (5.2). |
| `player.ts` | `SimPlayer`, per-player tick (credits, hazards, fall damage, hunger, stall detection, linger), `hurtPlayer`, `onDeath`, `respawn`, `goHome`, `gainXp`, sleeping, parking. |
| `movement.ts` | Validation of the movement stream, the embedded rule, position checks before activation (4.5). |
| `actions.ts` | World actions of a player: `breakBlock`, `breakNatural`, `place`, `placeDoor`, `useBlock`, `trySummon`, `consume`, `attack`, `fire`, `dropItem`; the dig and action credits (4.7, 7.3). |
| `gates.ts` | `gateFits` (tests every body of the realm), `buildGate`, `collapseGate` (clears the matching `portalReturn` of every player in memory), the gate registry and its upkeep (9), `gateHas(entry, x, y, z)` (is this cell one of the gate's 20: what `Realm.setBlock` asks, 3.2). |
| `travel.ts` | `travel`, `land`, the return check, portal timers (`tickPortal`), realm entry and exit, realm suspension. |
| `mobs.ts` | `Mob` (sim fields only), `MobSim`: pool, `spawn`, `hurt`, `kill`, `tick`, `canSee`, targeting. |
| `mobhit.ts` | `rayHitMobs(list, ...)`: the box / head / segment ray test of today's `MobSystem.rayHit`, generic over `{ x, y, z, hw, h, yaw, def, segs }`. Used by `ProjSim` on sim mobs and by the client on views. `mobDist(m, x, y, z)`: the distance from a point to the nearest of those volumes, which the reach test of a melee blow asks (7.3). `segK`, `followSegs` (the serpent-body loop at the end of `bossTick`). |
| `spawn.ts` | `trySpawn` per player (7.2). |
| `boss.ts` | `BossState` (sim fields), `newBossState`, `bossTick(realm, m, dt)`, `groundY`, `floorNear`, `roofY`, participants, scaling, leash. |
| `projectiles.ts` | `ProjSim`: `fire`, `tick`. |
| `drops.ts` | `DropSim`: `spawn` (with optional owner), `tick`, pickup. |
| `loot.ts` | `onMobKilled`: per-player rolls (7.4). |
| `blocks.ts` | `tickBlocks`, `tickForge`, nests, random ticks, `onBlockChange` (support popping, fluid poke). |
| `fluids.ts` | Moved from `src/systems/fluids.ts`; takes `VoxelWrite`. |
| `events.ts`, `npcs.ts`, `quests.ts` | Moved from `src/systems/`; made multi-player (7.5 to 7.7). |
| `cheats.ts` | `cheat(sim, p, cmd)`: today's `Game.cheat` plus harness commands (10.1). |
| `identity.ts` | Name rules, `sha256Hex` (pure JS), `playerIdOf(token)`. |
| `storage.ts` | `Storage` interface and record types (3.6). `MemStorage` for tests. |
| `migrate.ts` | Pure legacy conversion: `splitLegacyWorld`, `diffLegacyChunk` (8.3). |
| `rle.ts` | `rle`, `unrle` moved from `src/systems/save.ts`. |
| `fx.ts` | `Fx` union, `Scope`, `Sink` (3.4), burst kind table. |

`src/net/`

| File | Responsibility |
| --- | --- |
| `protocol.ts` | `PROTO`, every message type (`C2S`, `S2C`), flag bit constants, `dataHash()`. |
| `codec.ts` | Quantisers, base64 (hand written: no `atob` in the pure program), edit-map encodings (`packSparse`, `packFull`, `encodeEdits`, `decodeSparse`, `decodeFull`). |
| `snapshot.ts` | `encodeSnapshot`, `decodeSnapshot`, `decodeHead` (the 26-byte header alone: the receiver's own state), `SnapWriter` (the same bytes written record by record, with no objects in between), `encodeMove`, `decodeMove` (4.4, 4.5). |
| `validate.ts` | `checkC2S(m: unknown): C2S \| null`: type, shape and range check of every inbound JSON message (4.1). Pure. |
| `interest.ts` | Per-connection interest state: known drops, known projectiles, mob hysteresis. (Chunk subscriptions are kept by the chunk service, in `hostchunks.ts`.) |
| `host.ts` | `SimHost`: connections, hello and the per-id join lock, validated dispatch with `try / catch`, rate caps, clock driving, `requestSave` and the save loop. |
| `hostchunks.ts` | Chunk subscription service: range check, nonces, paced edit-map loading and sending, encoded-entry cache, `ce` / `b` / `gh` messages. |
| `hostsnap.ts` | Snapshot and fx assembly per connection, stagger, backpressure. |
| `transport.ts` | `Transport` (client side) and `Conn` (host side) interfaces (3.7). |
| `loopback.ts` | In-thread transport pair. |
| `worker-client.ts` | Client side of the worker transport. |
| `ws-client.ts` | WebSocket transport with reconnect; works in the browser and in Node 22 (global `WebSocket`). Every socket it opens gets a generation number; events from any socket but the newest are ignored (4.2). |
| `invsync.ts` | The reconcile core of 5.3 (base, pending ops, replay, `pendingSel`). Pure; used by `client/invclient.ts` and by bots. |
| `clientvoxels.ts` | `ClientVoxels`: the client's block data. Chunk records with `editRev`, `subN` and `hasEmit`, "generated and edits arrived" readiness, pending live edits by revision, the single `write` path, prediction table, re-subscribe timer. Pure; reused by bots. |

Other new client and server files

| File | Responsibility |
| --- | --- |
| `src/sim-worker.ts` | Web Worker entry for solo: `SimHost` + `IdbStorage` + `InlineSource`. |
| `src/storage/idb.ts` | `IdbStorage implements Storage` on database `cairnlight` version 2, plus `listWorlds` / `deleteWorld` for the title menu. Replaces `src/systems/save.ts`. |
| `src/client/session.ts` | Creates the transport, hello, message dispatch registry (`session.on(type, fn)`), `session.act(m)` (4.5), `session.pump()` (deliver queued inbound messages now), reconnect state, rtt probe, the `unsaved` flag (8.2). |
| `src/client/api.ts` | Interfaces that cross client modules: `DigHost`, `ActHost` (the two halves of today's `InteractHost`), `EditHost`, `InvChannel`, `Bodies`, `Ghosts` (3.8; 11, stage 2.0). |
| `src/client/worldstore.ts` | Stage 1 only: adapter that lets the sim run on the client `World` (`VoxelWrite`, `BlockEnts`, `LightSource` from `World.getLight`). Deleted in stage 2. |
| `src/client/entities.ts` | `EntityStore`: views of mobs, players, projectiles, drops; snapshot buffer and interpolation; local kinematics for projectiles and drops. |
| `src/client/invclient.ts` | Wraps `net/invsync.ts`: sends ops, plays their sounds and toasts, exposes the `Inventory` and `PlayerStats` instances the HUD and windows read. |
| `src/client/blocks.ts` | Predicted break / place / door, prediction table, `rej` handling and chunk resync. Implements `DigHost`. |
| `src/client/combat.ts` | Today's `Game.primary` and `secondary` decision trees on the client side. Implements `ActHost`. |
| `src/client/fxplay.ts` | Turns `fx` events into audio, particles, HUD calls; holds the per-particle loops and their `Math.random`. |
| `src/client/social.ts` | Roster, chat, pings, coarse positions of friends. |
| `src/render/mobView.ts` | Today's `MobSystem.render / draw / boxes / put / contact`, `POSE`, corpses, debris, `sampleLight`, `bossKeep`. |
| `src/render/projView.ts`, `src/render/dropView.ts` | Today's `ProjectileSystem.render`, and the mesh / light / `render` half of `DropSystem`. |
| `src/render/playerView.ts` | Bodies of other players (2.5). |
| `src/data/playerModel.ts` | `PLAYER_PARTS: Part[]` and armour overlay boxes. |
| `src/ui/chat.ts`, `src/ui/roster.ts`, `src/ui/questView.ts` | Chat and command line, player list (Tab), and the tracker / compass / list half of `QuestSystem`. |
| `src/dev/validate.ts` | `src/data/validate.ts` moved here (it imports `render/textures`). |
| `server/main.ts` | CLI, boot order, signals, shutdown. |
| `server/http.ts` | Static files from `dist/client`, `GET /info`, upgrade on `/ws`. |
| `server/wsserver.ts` | `ws` server to `Conn` adapter, keepalive, size and rate caps. |
| `server/diskstorage.ts`, `server/region.ts`, `server/backup.ts` | Folder storage (8.1). |
| `server/nodepool.ts`, `server/genworker.ts` | `ChunkSource` on `worker_threads`. |
| `scripts/run.mjs` | Bundles one TypeScript entry with Vite's SSR build into a temp folder and runs it with Node. Every Node-side script and test goes through it (`npm run node -- <entry.ts> [args]`). |
| `scripts/bot/*.ts`, `scripts/scenarios/*.ts`, `scripts/tests/*.ts` | Headless client, scenarios, unit tests (`node:test`). |
| `scripts/smoke.mjs` | Smoke scenarios driving `window.T`. Built on `launch()` of the existing `scripts/headless.mjs` (Vite dev server, installed Chrome through `playwright-core`); `--base <url>` points it at a running server instead. |
| `vite.server.config.ts`, `tsconfig.sim.json`, `tsconfig.server.json` | Build and type-check configuration. |

Build and run: `npm run build` = `npm run check && vite build && vite build -c vite.server.config.ts`.
The client output moves to `dist/client/` (`build.outDir` in `vite.config.ts`). The server output is
`dist/server/main.js` and `dist/server/genworker.js` (`build.ssr`, two inputs, `ssr.noExternal: true`
so `ws` is inlined). `npm start` = `npm run build && node dist/server/main.js`. Running needs Node 22
and the `dist/` folder, nothing else.

### 2.3 Existing files: what moves where

`src/game.ts` (1,064 lines) keeps: construction of `Gfx`, `Icons`, `ItemModels`, `WorkerPool`, `World`,
`Input`, `Interact`, `Hud`, `Windows`, `GameMenu`, `DebugOverlay`, `GameAudio`, `Particles`, `BoxBatch`;
`applySettings`, `start`, `stop`, `frame`, `pump`, `runFrame`, `checkReady`, `updateEnv`, `updateHand`,
`showLoading`, `onKey`, `debugLines`; the held-item view model. Everything else leaves:

| `Game` member | Destination |
| --- | --- |
| `inv`, `stats` | `SimPlayer.inv`, `SimPlayer.stats`; client mirrors in `client/invclient.ts` keep the names `game.inv`, `game.stats`. |
| `flags`, `clock`, `worldSpawn` | `Sim.shared`; client mirrors `game.flags`, `game.clock`, `game.worldSpawn`, and with them `game.quest` (the guide index) and `game.event` (an `EventWire`), which the HUD and the tracker read instead of the sim. |
| `dim`, `spawn`, `deathAt`, `recallT`, `creative`, `creativeHidden`, `god`, `portalReturn`, `arriving`, `pendingBed`, `safe`, `hazardT`, `portalT`, `portalArmed`, `chestOpen` | `SimPlayer` (`dim`, `bed`, `deathAt`, `recallT`, `modes`, `portalReturn`, `arriving`, `pendingBed`, `safe`, `hazardT`, `portalT`, `portalArmed`, `window`). Client mirrors `game.dim`, `game.spawn`, `game.deathAt`, `game.recallT`, `game.creative` from `stats` / `tp` messages. |
| `atkCd`, `useCd` | Stay on the client, where they pace swings and uses as today. The sim validates cadence with `SimPlayer.actCredit` / `useCredit` (7.3), not with a copy of these timers. |
| `swing`, `equip`, `handKey`, `hand`, sway fields, `stepN`, `wasWet`, `wasUnder`, `splashCd`, `popT`, `warnT`, `npcPrompt*` | Stay on the client. |
| `fullT` | `SimPlayer.fullT` (the sim throttles the `full` toast as today). |
| `blockT` | `Realm.blockT`. `saveT`, `lastSave`, `saveFailT` -> `SimHost`. `palettes` -> world record. |
| constructor: `world.onBlockChange` | `sim/blocks.ts onBlockChange` (called by `Realm.setBlock`). |
| constructor: `world.onChunkReady` (entity init) | `SimChunks.integrate` (generator-entity rule, 3.2). |
| constructor: `world.onUnload`, `world.loader`, palette remap, restore block | `EditStore`, `Storage`, `Sim` constructor. |
| `findSpawn` | `sim/rules.ts findSpawn(climate)`; run once per world, stored in `shared.worldSpawn`. |
| `isNight`, `difficulty` | `Sim.isNight()`, `Sim.difficulty()`; the client computes the same from its mirrors for prompts. |
| `toast`, `floater` | `Sink.emit` in the sim; direct HUD calls for client-originated feedback. |
| `dropItem` | `actions.dropItem(p, it)`. |
| `gainXp` | `player.ts gainXp(p, n)`. Banner and sound become fx scoped to that player. |
| `onPickup` | fx `u` to the picker; `client/fxplay.ts` keeps the pop throttle. |
| `warnFull` | `player.ts`, fx toast + sound to that player. |
| `onCrafted` | Effect list returned by `applyOp` (`craft:<key>` flags), applied by the sim only. |
| `markEntDirty`, `markChestDirty` | `EditStore.touch(dim, cx, cz)`. |
| `rollLoot` | `rules.ts rollLoot(table, rnd): { items, coins }`; the caller credits coins to the acting player. |
| `hurtPlayer`, `onDeath`, `respawn`, `goHome` | `sim/player.ts` (per player). The view part of `hurtPlayer` (flash angle, shake, knockback applied to the body) runs on the client on `hurt` (4.3). |
| `standSpot` | `rules.ts standSpot(w, x, y, z)`. |
| `onMobKilled`, `onBossGone` | `sim/loot.ts`, `sim/boss.ts`. |
| `reach`, `canHarvest`, `breakTime` | `rules.ts`, pure functions of `(inv, stats, modes, bodyFlags)`; both sides call them. |
| `onDigTick` | Client only (`client/blocks.ts`): swing, sound, three particles. Other players see it from the `dg` fx and the `dig` byte of the snapshot. |
| `onDigStart` (auto tool) | Client decides the slot, sends op `sel`. |
| `pickBlock` | Op `pick`. |
| `tintOf`, `burst` | `client/fxplay.ts` (burst kind 1). |
| `breakNatural`, `onBroken` | `actions.ts`. The client predicts the cell change, the burst and the sound of its own break. |
| `primary` | Client: `client/combat.ts` (cadence, ray against views, swing, prediction). Sim: `actions.attack`, `actions.fire`. |
| `secondary` | Client: `client/combat.ts` decides which message to send. Sim: `actions.useBlock`, `actions.place`, `actions.placeDoor`, `gates`, `actions.consume`, recall in `player.ts`. |
| `consume`, `quickHeal` | Client picks the slot (same search as today), sends `item`. Sim: `actions.consume`. |
| `useBlock`, `trySummon` | `actions.ts`. |
| `place`, `placeDoor` | `actions.ts`; predicted in `client/blocks.ts`. |
| `gateFits`, `collapseGate`, `buildGate` | `sim/gates.ts`. |
| `travel`, `land` | `sim/travel.ts`. The client's part of a crossing is the `tp` handler (4.3). |
| `cheat` | `sim/cheats.ts`. |
| `tick` | Split. Client `Game.tick`, in this order: hotbar keys and wheel -> `pendingSel` (5.3), `player.tick`, own splash / step sounds, the scheduled movement send (every `MOVE_EVERY` ticks and on edges), `interact.tick` (whose actions leave through `session.act`, which first sends a fresh `move` if the body changed since the last one: 4.5), prompts. Everything else: `Sim.step` (6.1). |
| `tickBlocks`, `tickForge` | `sim/blocks.ts`. `EditStore.touch` is called exactly where `Game` sets `c.modified` today (fuel taken, item smelted), not on every timer write (3.2). |
| `tickPortal` | `sim/travel.ts` (authoritative). Today the timer pauses while any window is open (`this.win.open`, Inventory and Guide included); the sim keeps that rule with `p.window !== null \|\| p.uiOpen`, where `uiOpen` is bit 9 of the move flags. The client runs the same block test on its own position only to drive `hud.setPortal`. |
| `saveChunk`, `save` | `SimHost.save()`, always a full commit (8.1). `game.save()` becomes a `save` request (local transports only). The page can no longer write at unload by itself: 8.2. |

`src/entities/mobs.ts`

| Today | Destination |
| --- | --- |
| `class Mob` fields `ls`, `lb`, `pry`, `popen`, `drop`, `sq`, `px`, `py`, `pz` | `MobView` in `client/entities.ts` (render-only). `MobView` also has its own `ry`, eased from the replicated yaw. |
| `Mob.ry` (the eased yaw) | Stays on the sim `Mob` as well: `rayHit` places a boss's head with it (`mobs.ts:111`), so the sim eases it in `MobSim.tick` exactly as today and snaps it where `boss.ts` does (7.3). |
| All other `Mob` fields | `sim/mobs.ts Mob`, plus `owner: string \| null` (record id of a minion's owner), `tp: SimPlayer \| null` (target player; cleared as soon as that player is not in `targets()`), `tpT`, `hitBy: Map<record id, damage>`, `by: string \| null` (record id of the player whose spawn attempt made it; informational, caps are counted by distance, 7.2). |
| `POOL = 140` | `sim/mobs.ts`, raised to 320. |
| `spawn`, `clear`, `count`, `activeBoss`, `nearestHostile`, `hurt`, `kill`, `tick`, `canSee` | `MobSim`. `hurt` takes `by: SimPlayer \| null`. `activeBoss()` becomes `bosses(): Mob[]`. |
| `rayHit` | `sim/mobhit.ts rayHitMobs` (shared; reads `ry` of whatever it is given: a sim `Mob` or a `MobView`). |
| `trySpawn` | `sim/spawn.ts`. |
| `corpse`, `debris`, `tickCorpses`, `sampleLight`, `render`, `draw`, `boxes`, `put`, `contact`, `POSE`, joint matrices, `ShadowBatch` | `render/mobView.ts`. Corpses are created by the client on fx `md` with `how = 1`. |

`src/entities/boss.ts`: `BossState` loses `ppose`, `pwind`, `pstrike`, `paim`, `ppitch`, `proll`, `pspin`,
`psegs` (to `MobView`); `bossKeep` moves to `render/mobView.ts`; `segK` moves to `sim/mobhit.ts`; the
rest moves to `sim/boss.ts` with `g: Game` replaced by `realm: Realm` and `p` by `m.tp`.

`src/entities/projectiles.ts`: `Proj`, `fire`, `tick`, `clear` -> `sim/projectiles.ts` (`Proj` gains `id`,
`by: string | null` (record id of the shooter), `cseq`). `render` -> `render/projView.ts`.

`src/entities/drops.ts`: `Drop` without `mesh` and `light`, `spawn`, `tick`, `clear` -> `sim/drops.ts`
(`Drop` gains `id` and `owner: string | null`, a record id). `mesh`, `light`, `render` -> `render/dropView.ts`.

`src/systems/*`: `inventory.ts`, `stats.ts`, `fluids.ts` move unchanged. `events.ts` -> `sim/events.ts`
(`label`, `progress`, `moonTint`, `moonIn` become functions of the replicated event state in
`ui/hud.ts`). `npcs.ts` -> `sim/npcs.ts` (`line` becomes client code in `ui/windows.ts`; `goods` becomes
`rules.ts goods`). `quests.ts` -> `sim/quests.ts` (`index`, `done`, `tick`) and `ui/questView.ts`
(`target`, `rebuild`, `compass`, `tracker`, `list`). `save.ts` -> `src/storage/idb.ts` and `sim/rle.ts`.

`src/player/*`: `physics.ts` -> `sim/physics.ts`. `player.ts` keeps `class Player extends PlayerBody`
with `applyCamera`, `dir`, `shake`, `bobPhase`, `stride`, `dip`, `trauma`; the rest is `sim/body.ts`.
`interact.ts` stays; its `InteractHost` is split into `DigHost` (`client/blocks.ts`) and `ActHost`
(`client/combat.ts`), both declared in `client/api.ts`, and `tick` takes the two. `input.ts`,
`viewmodel.ts` stay.

`src/world/world.ts`: block data (`chunks` map, `chunkAt`, `getBlock`, `ready`, `biomeAt`, `topY`, the
data half of `setBlock`) moves to `net/clientvoxels.ts`. `World` keeps a `ClientVoxels` and adds
`getLight`, meshing (`update`, `pump`, `dispatchOne`, `sendMesh`, `applyMesh`, `markDirty`, culling,
`counts`, `areaMeshed`). Removed from the client: `savedKeys`, `loader`, `onUnload`, `onBlockChange`
game hooks, `Chunk.ents`, `Chunk.modified`, `getEnt`, `setEnt`, `removeEnt`, and `Chunk.rev` (a remesh
counter with no reader; the edit revision is a different field, `editRev`, 4.7). `requestChunk` always
generates; when it creates a chunk it queues a subscribe, when `dropChunk` runs it queues an
unsubscribe. A chunk reaches `state = 2` only when its generation and its edit set have both arrived.
`hasEmit` stays on the record and is kept true by `ClientVoxels.write` (4.7 rule 5); `World` marks
chunks dirty from `ClientVoxels.onCellChange`. `setView` is clamped to `cfg.viewMax` from `welcome`.

`src/world/worker.ts`: the `gen` job calls `genChunk` and also returns `hash`. `pool.ts` unchanged; pool
size becomes `max(2, min(6, hardwareConcurrency - 3))` in solo (one core for the sim worker).

`src/ui/windows.ts`: stays as view. Every statement that mutates `inv`, a chest array, a forge slot
array, `sold`, coins or attributes is replaced by `invclient.send(op)` (section 5). `itemValue` and
`sellPrice`, `accepts`, `refusal`, `smeltable` move to `sim/rules.ts`. `moveInto`, `sortRange`,
`takeAll`, `stashMatching`, `gather`, `place`, `quickMove`, `takeOutput`, `craftFromBook`, `buy`,
`buyBack`, `sell`, `hotkey`, `dropHover`, `dropCursor`, `returnGrid` become cases of `applyOp`.
Sounds and refusal toasts stay in the window code, driven by `applyOp`'s return value.
Two things in `Windows` change shape, not just transport: `show('guide')` over another window sends
`tidy`, not `close` (5.2), and the arrays a window was built on are never replaced under it (5.3).

`src/ui/hud.ts`: reads the mirrors. Boss bar reads the nearest boss `MobView`. Name tags extend to
players. Compass gains friend pips and ping pips. `src/ui/menus.ts`: the title menu gains "Join" (name,
password) when `GET ./info` answers `{server: true, name, players, max, password}`; `?server=<ws url>`
forces a target during development. Pause in solo sends `pause`; on a server Esc opens the menu
without pausing.
`src/main.ts`: chooses the transport. `src/dev.ts`: section 10.

### 2.4 What the view needs replicated

| Entity | Replicated (source) | Derived on the client |
| --- | --- | --- |
| Creature | snapshot: `id`, `def` index, `x y z`, `yaw`, flags `onGround hurt atk flee talk fresh tpToggle`. fx `md` on removal. | drawn yaw `ry` (eased), `moving`, `anim`, `vy`, `sq`, hurt flash timer (0.22 s from the rising edge), attack timer (0.3 s), spawn scale-in from `fresh`, light `ls lb`, contact shadow, corpse. |
| Boss (extension) | snapshot: `hp`, `maxHp`, `phase`, `kind`, `wind`, `strike`, `pose`, `aim`, `rage`, `open`, `scale`, `pitch`, `roll`, aim vector `ax ay az`, `age`. fx `mk` (rain marks). | `spin` (integrated from `rage` and `spec.spin`), previous-tick blends, body segments via `followSegs`, telegraph / entrance / trail particles, footfall shake, boss bar. |
| Projectile | fx `ps`: `id`, kind index, position, velocity, remaining life, player-fired bit, `cseq`. fx `pe`: `id`, end position, how. | flight (`vy -= gravity * dt`), terrain stop, expiry when its life runs out, trail and impact particles. |
| Drop | fx `da`: `id`, item `k n m`, position, velocity, delay. fx `dn` (count), fx `dd` (removed, picker slot). | fall and rest (`moveBody`), bob, spin, light, fly-to-picker. |
| Other player | roster `pl`: `slot`, `name`, `dim`, held item key, three armour keys, level. Snapshot: `x y z`, `yaw`, `pitch`, flags, hp fraction, dig progress. fx `dg` (dig target). `where` (coarse position, 1 Hz). | walk cycle, swing, footsteps, splash, dig particles and cracks, name tag. |
| Self | snapshot header: `hp`, `mana`, `hunger`, state flags, `tp`. `stats`, `st`, `hurt`, `dead`, `tp`. | everything else about the local body. |

Fields that are not replicated and must not be read by view code: `Mob.timer`, `tx`, `tz`, `state`,
`stuck`, `target`, `home`, `minionDmg`, `hop`, `event`, `dmgMul`, `hitBy`, any `BossState` timer.

### 2.5 The player body

`data/playerModel.ts` exports a biped `Part[]` in the same format as creatures (tags `legA legB armA armB
foreA foreB head body`), so `render/playerView.ts` draws through `BoxBatch` with the box code of
`mobView.ts` (export `drawBoxes(batch, parts, pose)` from it). Armour: each worn piece adds its overlay
boxes (head, body, legs) coloured by `TIERS[item.tier].color`. Held item: a `THREE.Mesh` from
`ItemModels.get(key)` parented to the right-hand joint matrix (pool of 8). Pose inputs: speed from
position deltas (walk cycle), `sneaking` (lean and lower), `swingSeq` (arm swipe, 0.24 s), `digging`
(repeating swipe), `sleeping` (lying), `dead` (topple, then hidden), `usingItem` (hand to head).
Name tag and a thin health bar reuse the HUD tag pool, shown within 48 blocks and not through terrain
(one `raycast` per tag per 0.25 s). `BoxBatch` capacity rises from 4,096 to 8,192.

---

## 3. Public surface of the simulation

Sketches. Names and signatures are binding; private members are not.

### 3.1 Voxel store (shared by sim, client and bots)

```ts
// src/sim/voxels.ts
export interface VoxelRead {
  /** 0 outside 0..CH-1 and where no data is loaded. */
  getBlock(x: number, y: number, z: number): number;
  /** True when the column's chunk has its generation and its edit set. Bodies freeze where this is false. */
  ready(x: number, z: number): boolean;
  /** Highest non-air y in the column, -1 when not ready. */
  topY(x: number, z: number): number;
  biomeAt(x: number, z: number): number;
}
export interface VoxelWrite extends VoxelRead {
  /** False when y is outside 1..BUILD_MAX, the chunk is not ready, or the id is unchanged.
   *  `silent` keeps the block entity in the cell and skips onBlockChange (doors, furnace lit state, water seep). */
  setBlock(x: number, y: number, z: number, id: number, silent?: boolean): boolean;
}
export interface BlockEnt { x: number; y: number; z: number; kind: string; data: any }
export interface BlockEnts {
  getEnt(x: number, y: number, z: number): BlockEnt | null;
  setEnt(x: number, y: number, z: number, kind: string, data: any): BlockEnt | null;
  removeEnt(x: number, y: number, z: number): void;
}
```

`sim/physics.ts` (`moveBody`, `boxFree`, `liquidAt`, `raycast`, `rayBox`) takes `VoxelRead`.
Implementations: `Realm` (sim), `ClientVoxels` (client, bots).

```ts
// src/sim/light.ts
/** Light as the spawn and sun-burn rules need it, 0..15 each. Sim code reads light only through this. */
export interface LightSource {
  sky(x: number, y: number, z: number): number;
  block(x: number, y: number, z: number): number;
}
```

Stage 1 implements it over `World.getLight` (`client/worldstore.ts`), so behaviour is unchanged there.
From stage 2 on every realm has an `ApproxLight` (7.8). The call sites never change.

### 3.2 Edit maps and sim chunks

```ts
/** Cell index inside a chunk: ((z & 15) << 4 | (x & 15)) << 8 | y  (same as core/constants.ts `ci`). */
export interface ChunkEdits {
  dim: number; cx: number; cz: number;
  /** +1 for every cell change. 0 = never edited. */
  rev: number;
  /** Sparse form: cell index -> block id. Null when `full` is set. */
  cells: Map<number, number> | null;
  /** Dense form (migration of rewritten chunks, or more than 16,384 edited cells): the whole block array. */
  full: Uint8Array | null;
  /** Stored block entities (opened chests, forges, player containers). */
  ents: Map<number, BlockEnt>;
  /** FNV-1a hash of the generated (pre-edit) blocks, 0 until this process has generated the chunk. */
  genHash: number;
  /** Changed since the last takeDirty. */
  dirty: boolean;
  /** Changed since the last resolved commit that held it (dirty, or taken by a commit still in flight). */
  unsaved: boolean;
  /** The `ce` payload for the current `rev`, encoded once and shared by every subscriber (4.7). */
  wire: { rev: number; enc: 0 | 1; data: string } | null;
}
export interface EditStore {
  /** Returns the in-memory ChunkEdits if there is one, else loads from Storage; one promise per chunk. */
  load(dim: number, cx: number, cz: number): Promise<ChunkEdits>;
  peek(dim: number, cx: number, cz: number): ChunkEdits | null;
  /** Mark dirty and unsaved. The ONLY thing that does; mutating `ent.data` without it saves nothing. */
  touch(e: ChunkEdits): void;
  /** Drop from memory. Refused (kept, retried later) while the chunk is subscribed, a sim chunk, or `unsaved`:
   *  nothing is ever reloaded from Storage while a newer version of it is still on its way there. */
  release(dim: number, cx: number, cz: number): void;
}
export interface SimChunk {
  cx: number; cz: number; key: number;
  state: 0 | 1 | 2;                 // 0 wanted, 1 generating or loading edits, 2 ready
  blocks: Uint8Array | null; biomes: Uint8Array | null;
  top: Uint8Array;                  // highest non-air y per column
  sky: Uint8Array;                  // highest T_OPAQUE y per column (for skyApprox)
  edits: ChunkEdits | null;
  idleT: number;                    // seconds outside SIM_KEEP of every player
}
```

`SimChunks.update(players)` runs once per second per realm: every chunk within `SIM_RADIUS` of a
player (Chebyshev, around the player's chunk) is wanted, nearest first; a chunk outside `SIM_KEEP` of
every player for 10 s is dropped. A wanted chunk needs both `ChunkSource` output and
`EditStore.load`. `SimChunks.integrate(gen, edits)` then: copies the generated blocks, records
`edits.genHash = gen.hash`, applies `edits.full` or each `edits.cells` entry, builds `top` and `sky`,
and creates block entities by the generator-entity rule:

> For each `EntInit e` from the generator: if `edits.ents` has the cell, the stored entity wins.
> Else if `edits.cells` has an entry for the cell (or `edits.full` is set), the generator entity is
> dropped. Else create it exactly as `Game`'s `onChunkReady` does today (`nest` -> `{ mob, t: 0 }`,
> others -> `{ loot, s: null }`), in memory only.

When an in-memory generator entity becomes a stored one, and when a chunk is dirty:

- `realm.touchEnt(ent)` adds the entity to `edits.ents` if it is not there yet and calls
  `EditStore.touch`. It is called where the contents of a container change, and nowhere else: a chest
  opened and rolled, any op that changes a chest or forge slot, `setEnt`, a forge taking fuel, a forge
  finishing an item (the two places `Game.tickForge` sets `c.modified`). `removeEnt` deletes from
  `edits.ents` and touches the chunk.
- Timers do not touch. A nest's `t` and a forge's `at`, `burn` and `prog` change every block tick; they
  are written into `ent.data` as today and are saved only when something else touches the chunk. A
  generator nest is therefore never stored (its timer restarts at 0 after a reload, as it does today
  when the chunk regenerates), and a chunk with a nest or an idle forge is not dirty at every save.
- Conversion to the dense form (`cells.size` passes 16,384) first promotes every in-memory generator
  entity of the chunk into `edits.ents`. The dense form cannot say which cells were edited, so the rule
  above drops every generator entity that is not stored; without the promotion an unopened chest in a
  heavily excavated chunk would lose its loot table at the next reload and open empty. (Legacy chunks
  that migrate straight to dense carry their whole entity list already, 8.4.)

`Realm.setBlock` on a sim chunk: writes the array, `edits.cells.set(i, id)` or `edits.full[i] = id`
(entries are never pruned, even when the id equals generated terrain), `edits.rev++`, and unless
`silent`: `closeViewers(x, y, z)` (5.2), then deletes the cell's entity. It updates `top` / `sky`,
touches the chunk, queues the change for the chunk's subscribers, drops any `shared.gates` entry that
has this cell in its frame or sheet (9; `gateHas` of `sim/gates.ts` says so for an entry of this realm),
then calls `onBlockChange` unless `silent`.

### 3.3 Sim, Realm, SimPlayer

```ts
// src/sim/sim.ts
export interface SimDeps {
  sink: Sink; chunks: ChunkSource; edits: EditStore;
  log(level: 'info' | 'warn' | 'error', msg: string): void;
  /** `SimHost.requestSave`: the sim asks for a full commit soon (a summon, a player parked). It never saves by itself. */
  requestSave(): void;
}
export interface SimOptions { cheats: boolean; maxPlayers: number; solo: boolean; manual: boolean }
export interface SharedState {
  clock: number;                         // days, as today (starts 0.06)
  tick: number;                          // total sim ticks of this world
  rnd: number;                           // mulberry32 state
  flags: string[];                       // boss:n, craft:x, mine:x, place:x, smelt:x, had:x, dim:n, npc:x, event:x, started
  quest: number;                         // index into QUESTS
  events: { a: 'raid' | 'moon' | 'ashen' | null; k: number; g: number; l: number };
  homes: { x: number; y: number; z: number; npc: string | null }[];
  worldSpawn: [number, number];
  /** Gates raised by an arrival. `x, y, z, alongX` are what `buildGate` was called with: the gate is the 4 x 5 cells from there. */
  gates: { kind: 1 | 2; dim: number; x: number; y: number; z: number; alongX: boolean }[];
  /** Offerings spent on bosses that are still alive (`by` is a record id). Cleared on death or withdrawal; refunded at boot. */
  summons: { n: number; item: string; by: string; dim: number; altar: [number, number, number] }[];
  /** Credits earned by players who were not in memory at the time (boss loot, refunds), by record id.
   *  Applied and deleted by `join` for that id, so it is always saved in the same commit as what caused it. */
  owed: Record<string, { xp: number; coins: number; items: Item[] }>;
}
export class Sim {
  readonly seed: number;
  readonly realms: [Realm, Realm, Realm];
  /** Every player in memory by record id: online, lingering and parked (7.9). Never two SimPlayers for one id. */
  readonly players: Map<string, SimPlayer>;
  readonly shared: SharedState;
  readonly flags: Set<string>;
  tick: number;
  get time(): number;                    // tick * STEP; replaces Game.time inside the sim
  /** `world` comes from Storage.open(); for a new world SimHost.start builds one (findSpawn, clock 0.06). */
  constructor(world: WorldRecord, opt: SimOptions, deps: SimDeps);
  rnd(): number;
  isNight(): boolean; difficulty(): number;
  addFlag(f: string): void; delFlag(f: string): void;       // replicated
  /** For an id that is NOT in `players`. `rec` null = first visit. Loads the record, sets
   *  `stats.dead = stats.hp <= 0` (PlayerStats.load always clears it), applies and deletes `shared.owed[id]`,
   *  assigns a slot and puts the player in its realm in the loading state. */
  join(id: string, name: string, rec: PlayerRecord | null, local: boolean): SimPlayer;
  /** For an id that IS in `players` (lingering or parked): same SimPlayer, loading state again (7.9). */
  resume(p: SimPlayer): void;
  leave(p: SimPlayer, how: 'bye' | 'drop'): void;           // 'drop' starts the linger, 'bye' parks at once (7.9)
  handle(p: SimPlayer, m: C2S): void;                       // every JSON message after hello, already validated (4.1)
  handleMove(p: SimPlayer, v: DataView): void;
  /** True when the world should advance: always on a server; in solo only while a local player is active. */
  running(): boolean;
  step(): void;                                             // exactly one STEP (6.1)
  /** Chunk loading and arrivals only. `tick`, the clock and everything else stand still (6.1). */
  prepare(): void;
  /** Records changed since the last call, as detached copies taken between steps (one consistent
   *  instant across world, players and chunks). Marks each taken record `saving`. */
  takeDirty(all?: boolean): Batch;
  /** The host reports the outcome of the commit of `batch`. ok: its records become durable (`unsaved = false`
   *  unless changed again since). Not ok: every record of the batch is dirty again. */
  committed(batch: Batch, ok: boolean): void;
  online(): number;
  /** Actions the sim refused, counted for the lag run (R14). */
  readonly refused: { atk: number; fire: number; edit: number };
}

// src/sim/realm.ts
export class Realm implements VoxelWrite, BlockEnts {
  readonly dim: 0 | 1 | 2;
  readonly chunks: SimChunks;
  readonly mobs: MobSim; readonly proj: ProjSim; readonly drops: DropSim; readonly fluids: Fluids;
  readonly light: LightSource;           // 7.8
  /** Every in-memory player of this realm that is not parked: online (loading and stalled ones included)
   *  and lingering. Join order. Body checks (place, gate, landing) test all of them. */
  readonly players: SimPlayer[];
  blockT: number;
  /** Players with a station, chest or forge window open, by cell key `x,y,z`. Not saved. */
  readonly viewers: Map<string, Set<SimPlayer>>;
  /** Active (online, loaded, landed, not stalled), alive, not hidden. */
  targets(): readonly SimPlayer[];
  nearest(x: number, y: number, z: number, maxR: number): SimPlayer | null;
  countNear(x: number, z: number, r: number): number;
  /** Closes the window of every viewer of this cell (5.2) before the block or its entity goes away. */
  closeViewers(x: number, y: number, z: number): void;
  tick(dt: number): void;
  suspend(): void;                       // nobody left in `players` (7.9)
}

// src/sim/player.ts
export interface SimPlayer {
  /** Record id: the storage key, and the only key the sim uses to refer to a player from other state
   *  (`Mob.hitBy`, boss participants, `Drop.owner`, `Proj.by`, minion `owner`, `shared.summons`, `shared.owed`). */
  readonly id: string;
  /** 1..250. A wire handle for this session only (snapshots, `pl`, `dd`, fx scopes). Freed when the player is
   *  parked. Never stored in sim state that can outlive the player's presence. */
  slot: number;
  name: string; local: boolean;
  // connection state (7.9)
  online: boolean;                       // a connection is bound
  epoch: number;                         // +1 on every bind; input from an older connection is discarded
  stalled: boolean;                      // online, not loading, no `move` for STALL_AFTER ticks; never set when `local`
  lingerT: number;                       // seconds left of the reconnect grace, 0 when online
  parked: boolean;                       // grace over: out of its realm, kept until its record is durable, then evicted
  unsaved: boolean;                      // changed since the last resolved commit that held this record
  dim: 0 | 1 | 2;
  body: PlayerBodyState;                 // x y z vx vy vz yaw pitch hw h eye + flags from the last accepted move
  inv: Inventory; stats: PlayerStats;
  modes: { creative: boolean; hidden: boolean; god: boolean; fly: boolean };   // fly: flight granted by a command (7.10)
  bed: [number, number, number] | null;
  deathAt: [number, number, number, number] | null;
  portalReturn: Record<number, [number, number, number]>;
  safe: [number, number, number];
  mail: Item[];                          // refunds and loot owed, handed over when there is room
  // state machine
  loading: boolean;                      // true from join / resume / tp{load} until `ready` with the current tp id
  arriving: -1 | 0 | 1 | 2;              // footing still to be found by land()
  pendingBed: boolean;
  retCheck: boolean;                     // sent to a portalReturn spot that must be verified before activation (9)
  tp: number;                            // u8, bumped on every authoritative teleport
  sleeping: boolean;
  /** Set while the stored body overlaps a solid block: where and at which tick that was noticed (4.5 step 4). */
  embedded: { x: number; y: number; z: number; t: number } | null;
  // timers and validation
  recallT: number; hazardT: number; fullT: number; portalT: number; portalArmed: boolean;
  actCredit: number; useCredit: number;  // seconds of attack / use cooldown the player may spend (7.3)
  digCredit: number;                     // seconds of digging the player may spend (4.7)
  /** Block being mined: `id` at dig start, `bt` the smallest breakTimeMin seen during this dig, `t0` the start tick. */
  dig: { x: number; y: number; z: number; id: number; bt: number; t0: number } | null;
  fallPeak: number; grounded: boolean; speedBudget: number; moveSeq: number;
  lastMoveTick: number;                  // tick of the last `move` received, accepted or not: the liveness signal
  moveOkTick: number;                    // tick the stored position dates from: the last accepted move, or the last `sendTp`
  riseY: number; riseTick: number;       // the base a rise is measured from: a height and the tick it was taken at (4.5 step 3)
  airJumps: number;                      // jumps made in the air since the body last stood (4.5 step 7)
  uiOpen: boolean;                       // the client has any window open (bit 9 of the move flags)
  usingItem: boolean;                    // bit 8 of the move flags; other players see the pose
  swingSeq: number;                      // +1 per accepted attack or shot; its low two bits travel in the snapshot
  hurtTick: number;                      // tick of the last damage taken (-1e9 = never): the `hurt` flag others see, and the knock allowance of 4.5
  rtt: number;                           // seconds, reported by the client, clamped to 0.4
  // inventory channel. invDirty: an `st` is due (ackSeq advanced, the inventory changed, or the container viewed did)
  ackSeq: number; rngSeed: number; invDirty: boolean; statsDirty: boolean;
  /** Open window. Containers are named by cell only; every op resolves the entity again (5.2). */
  window: null | { mode: 'station' | 'chest' | 'forge' | 'shop'; station?: string;
                   x?: number; y?: number; z?: number; npc?: string; mob?: number;
                   sold: { id: number; it: Item; price: number }[] };
}
```

`PlayerRecord` (3.6) is the persistent subset. `rngSeed` is drawn at join and sent in every inventory
snapshot; it seeds the per-op random stream (5.2). "Active" means `online && !loading && arriving < 0 && !stalled`.
A player that is not active cannot be hurt, is not a target, and its hazards, hunger and cooldown credits
do not run. "Flying is allowed" means `flightAllowed(p)`: `p.modes.creative || p.modes.fly` (`sim/player.ts`,
beside `active`). It is the `canFly` that `rules.maxSpeed` is called with, and a `flying` flag from a
client counts only while it holds (4.5).

What the movement check keeps of a body between two moves (4.5), and where each starts again:

| Field | Holds | Set by |
| --- | --- | --- |
| `speedBudget` | blocks the body may still cover | the refill and the cost of each move (step 3); `hurtPlayer` adds 2 on a knock, but never above the cap plus 2, however many blows land. Never reset: it cannot pass its cap plus one knock |
| `moveOkTick` | the tick the stored position dates from; the refill is counted from it | every accepted move; `sendTp` |
| `riseY`, `riseTick` | the height a rise is measured from, and the tick that base was taken at (`-1e9` in a new player: the first move takes one) | the moves of step 3; `sendTp` (the body's `y`, this tick) |
| `fallPeak` | the highest `y` since the body last stood | step 7; `sendTp` (the body's `y`) |
| `airJumps` | jumps made in the air since the body last stood | step 7; `sendTp` (0) |
| `embedded` | where and when the stored body was found inside a block | step 4; `sendTp` (null) |

`sendTp` (`sim/travel.ts`) is the one place the sim tells a client where its body is, and it is where these
start again: `moveOkTick = riseTick = tick`, `riseY = fallPeak = body.y`, `airJumps = 0`, `embedded = null`.
Every way a body comes to stand somewhere by the sim's hand ends in it, so none needs a reset of its own: a
first join, a resume and a new connection bound to the player all go through loading, whose last act is the
`tp` of activation (moves are dropped until then, step 1); a respawn, a recall, a realm change and a command
send one when they move the body, and the loading ones a second on arrival; a correction sends its own.
`lastMoveTick`, `moveSeq`, `grounded` and the flags on `body` are not touched by it: the next move writes them.

### 3.4 Event sink

```ts
// src/sim/fx.ts
export type Scope =
  | { p: number }                                                    // one player slot
  | { dim: number; x: number; y: number; z: number; r: number; not?: number }   // players of a realm within r, optionally except one slot
  | { dim: number; not?: number }                                    // everyone in a realm, optionally except one slot
  | { all: true };
export interface Sink {
  /** Side effects: batched per connection, flushed every tick as one `fx` message. */
  emit(to: Scope, ev: Fx): void;
  /** Reliable state for one player (`st`, `stats`, `tp`, `hurt`, `dead`, `open`, `rej`, `cmdr`). */
  send(slot: number, m: S2C): void;
  /** Reliable state for everyone (`flags`, `quest`, `time`, `event`, `pl`, `chat`). */
  broadcast(m: S2C): void;
}
```

`Fx` is the tuple union of 4.6. The sim never loops over particles: one burst event replaces each loop.
Two families are not culled by distance by the sim: the host decides per connection who is told about a
drop (`da`, `dn`, `dd`) and about a projectile (`ps`, `pe`) from its interest sets (6.4). The scope the sim
gives them only names who may be told at all:

- `ps` of a creature's shot: `{dim}`. `ps` of a player's shot: once to `{p: shooter}` with `cseq`, once to
  `{dim, not: shooter}` with `cseq` 0. The host tells the shooter always, and of the others those within
  `PROJ_R`; either way the id enters that connection's known set. `ProjSim.fire` flies a shot through its
  `lead` (7.3) before it emits, so the `ps` is the state after the lag compensation; a shot that ends inside
  its lead still emits `ps` and then `pe`.
- `pe`: `{dim}`, for every end: a hit, terrain, the life running out (how 0) and `ProjSim.clear()` (how 0,
  when a boss falls or withdraws). The host passes it to the connections whose known set holds the id and
  forgets the id. A client that has already ended the projectile by itself ignores it.
- `da` of an unowned drop: `{dim}`. `da` of an owned drop: `{p: owner}` when the owner is in that realm,
  else nothing (the sweep of 6.4 tells the owner on coming near). The host applies `DROP_R` to both.
- `dn`, `dd`: `{dim}`; the host passes them to the connections that know the drop. `DropSim.clear()` and a
  full pool giving up its oldest drop say `dd` with slot 0.

For the sweeps the host reads the pools themselves (`realm.proj.list`, `realm.drops.list`, bounded by `hi`)
and builds the event of a live entity with `psOf(p, own)` (`sim/projectiles.ts`) and `daOf(d)`
(`sim/drops.ts`), the functions the sim's own emits use.
Wire ids. A creature, a projectile and a drop each carry `id`, 1..65535 (`ID_MAX`), from a wrapping counter
that passes over ids still in use: creatures from one counter for all realms (`sim.mobId`), projectiles and
drops from one counter per realm. An id is unique among the live entities of its kind in its realm, which
is all a client ever sees at once.
Rule for the acting player: effects the client already produced by prediction (its own swing, dig tick,
block-break burst and sound, placement sound, eating sound) are emitted with `not: p.slot`.

### 3.5 Chunk source

```ts
// src/sim/chunksource.ts
export interface GenResult { dim: number; cx: number; cz: number; blocks: Uint8Array; biomes: Uint8Array;
                             ents: EntInit[]; hash: number }
export interface ChunkSource {
  /** Queue a job; lower `prio` first. Idempotent while the job is pending. */
  request(dim: number, cx: number, cz: number, prio: number): void;
  cancel(dim: number, cx: number, cz: number): void;
  /** Called once per tick. Returns at most `maxJobs` finished jobs. InlineSource generates here: until
   *  `maxJobs` are done or `budgetMs` is spent, whichever comes first (always at least one job when any is
   *  queued). Real clock: `poll(Infinity, budget)`. Manual clock: `poll(2, Infinity)`, so the number of
   *  chunks finished in a step never depends on how fast the machine is (10.1). */
  poll(maxJobs: number, budgetMs: number): GenResult[];
  readonly pending: number;
  dispose(): void;
}
```

Implementations: `InlineSource` (`sim/chunksource.ts`; `new InlineSource(seed, now)` with `now()` in
milliseconds from the host; jobs leave lowest `prio` first and in asking order among equals, and a second
`request` for a pending job changes nothing, its `prio` included),
`NodePoolSource` (`server/nodepool.ts`, `worker_threads`, `min(4, cores - 2)` workers, at least 1).
The seed is fixed at construction. A worker error returns no result; the host re-requests twice, then
logs and leaves the chunk unready (bodies freeze there, as on the client today).

### 3.6 Storage

```ts
// src/sim/storage.ts
export interface WorldRecord {
  format: 2;
  id: string; name: string; seed: number; seedText: string; created: number; played: number;
  /** Record id that a local transport always maps to (solo), null on a server. */
  owner: string | null;
  /** Block-key tables; a chunk record's `pal` indexes this. Same scheme as Game.palettes today. */
  palettes: string[][];
  /** Known players: unique names. */
  names: Record<string, { name: string; seen: number }>;
  state: SharedState;
}
export interface PlayerRecord {
  v: 1; id: string; name: string; seen: number;
  dim: number; pos: { x: number; y: number; z: number; yaw: number; pitch: number };
  inv: unknown;      // Inventory.serialize()
  stats: unknown;    // PlayerStats.serialize()
  bed: [number, number, number] | null;
  deathAt: [number, number, number, number] | null;
  portalReturn: Record<number, [number, number, number]>;
  safe: [number, number, number];
  arriving: number; pendingBed: boolean; recallT: number;
  modes: { creative: boolean; hidden: boolean; god: boolean; fly: boolean };
  mail: Item[];
}
export interface ChunkRecord {
  dim: number; cx: number; cz: number; rev: number; pal: number;
  enc: 0 | 1;              // 0 sparse triples (u16 LE index, u8 id), 1 RLE pairs of the full array
  data: Uint8Array;
  ents: BlockEnt[];
}
/** What one save writes: every record that changed, copied at one instant between two steps. */
export interface Batch { world?: WorldRecord; players: PlayerRecord[]; chunks: ChunkRecord[] }
export class StorageError extends Error { code: 'corrupt' | 'full' | 'locked' | 'io' | 'version'; constructor(code, msg) }
export interface Storage {
  /** Opens (and migrates) the world. Null = nothing saved yet. */
  open(): Promise<WorldRecord | null>;
  loadPlayer(id: string): Promise<PlayerRecord | null>;
  loadChunk(dim: number, cx: number, cz: number): Promise<ChunkRecord | null>;
  /** One save: all of the batch or none of it. Resolves when durable. */
  commit(batch: Batch): Promise<void>;
  close(): Promise<void>;
}
```

Implementations: `DiskStorage` (server), `IdbStorage` (solo), `MemStorage` (tests, `?quick&fresh`
may still use `IdbStorage` so save/load can be tested). `MemStorage` (`sim/storage.ts`) keeps and hands out
copies only, counts `commits` and `loads`, and rejects the next commit with `failNext` when a test sets it.
`ChunkRecord.data` is exactly the bytes of 4.7 rule 2 before base64: `packSparse(cells)` for `enc 0`,
`packFull(blocks)` for `enc 1` (`net/codec.ts`). A record with `rev` 0 holds entities only.

Three rules bind every caller of `Storage`; together they are what makes "items neither vanish nor
duplicate" true, and each closes a hole that a per-record save would open.

1. One kind of save. `commit` is only ever called by `SimHost.save()` with the whole of
   `sim.takeDirty()`. Nothing writes one record by itself: not a summon, not `bye`, not the end of a
   grace period. An item that moved between two records is in both of them or in neither.
2. Memory wins until durable. A `SimPlayer` or a `ChunkEdits` leaves memory only when it is not
   `unsaved`. `loadPlayer` and `loadChunk` are called only for keys that are not in memory. So no read
   can return a version older than one that is still being written or waiting for a retry.
3. A failed commit is not merged later. `sim.committed(batch, false)` makes every record of the batch
   dirty again; the next save takes all of them afresh, at one new instant.

`PlayerRecord` has no `dead` field: `Sim.join` derives it from `stats.hp <= 0`, as `Game` does today
with `deadOnLoad`, and then sends `dead` so the client opens the death screen.

### 3.7 Transport

```ts
// src/net/transport.ts
export interface Transport {                    // client side
  readonly kind: 'ws' | 'worker' | 'loopback';
  state: 'connecting' | 'open' | 'retrying' | 'closed';
  send(m: C2S): void;                           // JSON-shaped object
  sendBin(b: ArrayBuffer): void;                // movement
  onOpen: (() => void) | null;                  // fires again after every reconnect
  onMessage: ((m: S2C) => void) | null;
  onBinary: ((b: ArrayBuffer) => void) | null;
  onClose: ((code: string) => void) | null;     // 'retrying' or a final error code
  close(): void;
}
export interface Conn {                         // host side, one per client
  readonly id: number;
  readonly local: boolean;                      // worker or loopback: solo privileges
  readonly addr: string;
  send(m: S2C): void;
  sendBin(b: ArrayBuffer): void;
  /** Bytes queued and not yet written (0 on local transports). */
  readonly buffered: number;
  close(code: string): void;
  onMessage: ((m: C2S) => void) | null;
  onBinary: ((b: ArrayBuffer) => void) | null;
  onClose: (() => void) | null;
}
export interface HostEnv {                      // what a host needs from its platform
  now(): number;                                // ms, monotonic
  setTimer(fn: () => void, ms: number): unknown; clearTimer(h: unknown): void;
  log(level: 'info' | 'warn' | 'error', msg: string): void;
}
```

- `ws`: JSON messages are text frames (`JSON.stringify`), binary messages are binary frames.
- `worker`: `postMessage(obj)` for JSON-shaped messages (structured clone, no stringify),
  `postMessage(buf, [buf])` for binary.
- `loopback`: messages are queued by reference and must be treated as immutable. The host drains its
  inbox at the start of each step; the client drains its inbox whenever `session.pump()` is called: at
  the start of each `runFrame` and again right after the sim step inside it (10.1), so a reply never
  waits for a frame that a throttled tab may not run.
  `?clone` runs every loopback message through `JSON.parse(JSON.stringify())` to catch values that
  would not survive a real transport.

```ts
// src/net/host.ts
export class SimHost {
  constructor(env: HostEnv, storage: Storage, chunks: ChunkSource,
              opt: { name: string; seed: number; seedText: string; cheats: boolean; password: string | null;
                     maxPlayers: number; viewMax: number; clock: 'real' | 'manual'; saveEvery: number });
  start(): Promise<void>;                       // storage.open(), build Sim, start the clock
  connect(c: Conn): void;                       // called by the listener for every new connection
  /** Manual clock only. Before each step it awaits every storage load issued so far (10.1). */
  stepManual(n: number): Promise<void>;
  /** Ask for a save soon. Coalesced: the host runs `save()` between steps, at most one start per second. */
  requestSave(): void;
  /** The only save there is: commit all of `sim.takeDirty()`, then `sim.committed(batch, ok)`. One at a time. */
  save(): Promise<void>;
  stop(): Promise<void>;                        // final save, close storage
  readonly sim: Sim;
  readonly stats: { tickMs: Float32Array /* ring of 3600 */; saveMs: number; players: number; stepErrors: number };
}

// Services the host composes; their files are owned by different lanes in stage 2.
// src/net/hostchunks.ts
export class ChunkService {
  constructor(sim: Sim, edits: EditStore, viewMax: number);   // the host's `opt.viewMax`: what 4.7 adds SUB_RANGE and SUB_KEEP to
  onChunks(c: Conn, p: SimPlayer, m: C2S & { t: 'chunks' }): void;
  onRealmChange(c: Conn): void;                 // drop every subscription of the connection (also on every bind)
  onBlock(dim: number, x: number, y: number, z: number, id: number, rev: number): void;   // called by Realm.setBlock
  tick(c: Conn, p: SimPlayer): void;            // start queued loads; once per second drop out-of-range subscriptions
  flushLive(c: Conn): void;                     // the pending `b`, then the pending `gh`
  flushCe(c: Conn): void;                       // one `ce` within CE_BYTES, while `c.buffered` allows (4.7)
}
// src/net/hostsnap.ts
export class SnapService implements Sink {
  constructor(sim: Sim);
  attach(c: Conn, p: SimPlayer): void; detach(c: Conn): void;
  flushState(c: Conn): void;                    // the state messages queued for this connection, in the order the sink took them
  flushFx(c: Conn): void;                       // the tick's `fx`, if it holds an event
  flushSnap(c: Conn, tick: number): void;       // the snapshot, if this is the connection's tick and `c.buffered` allows (6.3)
}
```

The send order of 4.1 runs through both services, so neither has one `flush`. `SimHost` calls, for each
connection in join order: `snap.flushState(c)`, `chunks.flushLive(c)`, `snap.flushFx(c)`,
`chunks.flushCe(c)`, `snap.flushSnap(c, tick)`. A service writes to a `Conn` inside these calls and nowhere
else: `Sink.send` and `Sink.broadcast` queue for `flushState`, `Realm.setBlock` queues for `flushLive`, an
answer to `chunks.full` waits for `flushCe`. A call with nothing to send sends nothing.

### 3.8 Client session and the interfaces between client modules

```ts
// src/client/session.ts (no DOM: a bot uses it as the browser does)
export type MoveState = Omit<Move, 'seq'>;      // Move is the decoded movement message of net/snapshot.ts
export function moveFlags(body, jumped: boolean, usingItem: boolean, uiOpen: boolean): number;   // the MV_ bits
export class Session {
  constructor(transport: Transport);            // takes over transport.onMessage and onBinary; onOpen and onClose stay the caller's
  readonly transport: Transport;
  readonly local: boolean;                      // transport.kind !== 'ws'
  mover: (() => MoveState) | null;              // where the body is now; set by whoever owns the body
  inv: InvChannel | null;                       // set by the inventory client
  on<T extends S2C['t']>(type: T, fn: (m: S2COf<T>) => void): void;   // several handlers per type run in registration order
  onSnapshot(fn: (b: ArrayBuffer) => void): void;                     // undecoded; decodeSnapshot is the handler's
  pump(): void;                                 // deliver everything received so far, in arrival order
  send(m: C2S): void;                           // anything that is not an action
  act(m: ActMsg): void;                         // 4.5: a `move` if the body changed, inv.flushSel(), then m
  move(): void;                                 // the scheduled movement send: inv.flushSel(), then a `move` whatever changed
  reset(): void;                                // movement numbering from 0, next act sends a move; done by itself on `welcome`
  readonly lastMove: number;                    // seq of the last move sent: what a snapshot's `ackMove` answers
  readonly queued: number; readonly counts: { in: number; out: number; moves: number };
}
```

Nothing is delivered from inside a transport callback: a message waits in the session until `pump()`.
A message that arrives while a pump runs is delivered by that pump; `pump()` called from a handler does
nothing; when a handler throws, the error reaches the caller of `pump()` and the messages behind it stay
queued. Hello, reconnect state, the rtt probe and the `unsaved` flag are added to this class by integration.

```ts
// src/client/api.ts
export interface DigHost {                      // lane B, client/blocks.ts
  reach(): number; breakTime(id: number): number;
  onBroken(x, y, z, id): void; onDigStart(id): void; onDigTick(x, y, z, id, nx, ny, nz): void;
  onDig(on: boolean, x, y, z): void;            // progress began to build on this block, or stopped: what `dig` reports
}
export interface EditHost {                     // lane B, client/blocks.ts; called by lane D's ActHost.secondary
  place(hit: RayHit, id: number): boolean;      // each: check, write the cells, send `edit` or `use`; false = refused here, nothing sent
  placeDoor(hit: RayHit): boolean;
  toggleDoor(hit: RayHit): boolean;
}
export interface ActHost {                      // lane D, client/combat.ts
  primary(pressed: boolean, held: boolean): boolean;
  secondary(hit: RayHit | null, pressed: boolean): boolean;
}
export interface InvChannel {                   // lane D, client/invclient.ts
  nextSeq(): number;                            // the seq for the next op / edit / use / item / fire; sends a waiting selection first
  send(op: InvOp): OpResult;                    // apply locally, send under the next seq
  internal(seq: number, op: { o: '_held'; n } | { o: '_slot'; i; n }): void;   // apply locally, queue under that seq, send nothing
  setSel(i: number): void;                      // select locally now; the `sel` op waits (5.3)
  flushSel(): void;                             // send the waiting selection, if any
}
export interface Bodies {                       // lane C, client/entities.ts; called by lane B's predicted placement
  blocked(x: number, y: number, z: number): boolean;   // a creature (not a minion) or another player, as seen now, overlaps the cell
}
export interface Ghosts {                       // lane C, client/entities.ts; called by lane D's client/combat.ts
  ghost(seq: number, kind: string, x, y, z, dx, dy, dz, speed?: number): void;   // stand-in for the shot of `fire` seq (7.3)
}
```

`Interact.tick(dt, input, dig, act, active)` takes the two hosts. It calls `onDig(true, x, y, z)` on the first
tick progress builds on a block (before that tick's `onDigTick` and `onBroken`), again with the new cell when
the aim moves to another block, and `onDig(false, ...)` on the first tick it no longer builds (button up,
aim off, the pause after a break, the hands taken away). `client/blocks.ts` turns each call into a `dig`
message. After a successful `EditHost` call the caller plays the placement sound and the swing, as
`Game.secondary` does today; the break burst and sound are `onBroken`'s. One `seq` counter serves every sequenced
message, and it lives in the `InvChannel` because that is where unacknowledged ops are kept by `seq`.
`nextSeq()` sends a waiting hotbar selection before it returns: the `sel` op must carry the number in
front of the action's, and the host accepts numbers only in order (4.3). So a module that predicts an
action does `seq = inv.nextSeq()`, `inv.internal(seq, ...)` where the action uses something up, then
`session.act({ ..., seq })`.

---

## 4. Protocol

### 4.1 Framing and reliability

- One ordered, reliable stream per client (WebSocket over TCP; the worker and loopback transports are
  ordered and lossless by construction). No message may assume it can be lost in transit.
- Two binary messages exist: `snapshot` (S2C, type byte 1) and `move` (C2S, type byte 2). Everything
  else is a JSON object with a string field `t`. All multi-byte binary fields are little-endian.
- The sender may drop a snapshot instead of queueing it (backpressure, 6.3). Snapshots therefore carry
  complete state for everything in them and no events. Events travel in `fx` and are never dropped.
- Per tick and per connection the host sends, in this order: reliable state messages produced by the
  tick, the `b` batch (and a `gh` behind it, when there is one), the `fx` batch, the paced `ce` batch
  (4.7), then the snapshot if this is the connection's snapshot tick. 3.7 names the call for each.
- No compression (`perMessageDeflate: false`). Largest inbound JSON accepted: 16 KB. Largest inbound
  binary: 64 bytes. Violations close the connection with `error proto`.

Validation. Nothing reaches `sim.handle` unchecked. `src/net/validate.ts` exports
`checkC2S(m: unknown): C2S | null`, one branch per message type, and the host calls it on every inbound
JSON message on every transport:

- `t` is a known type; every field has the declared type; no number is `NaN` or infinite; fields declared
  as integers are integers.
- Ranges: block coordinates `|x|, |z| <= 500000`, `0 <= y <= 255`; chunk coordinates `|cx|, |cz| <= 31250`
  (`chunkKey` aliases from 32,768); slot refs inside their container; `RECIPES` and block ids inside
  their tables; strings and arrays inside the limits given in 4.3.
- `seq` must equal `p.ackSeq + 1`.
- A message that fails closes the connection with `error proto`. So does a binary message whose length
  is not 36 or whose type byte is not 2.

`checkC2S` is a pure function of the message, so what needs the player is the host's to check after it:
`seq === p.ackSeq + 1`, reach, and what `hello` claims (`proto` against `PROTO`, `data`, the name rule
`NAME_RE` and the token, each of which has its own error code and so must not fail as `proto`). It returns
the message itself, never a copy, and never throws. Exactly what it checks:

- Fields. Every declared field is present with its type; an optional field may be absent; a field that is
  not declared fails the message. A field whose value is `undefined` counts as absent (it would be after
  JSON), so the in-thread transport and a socket agree.
- `op` carries its op fields beside `t` and `seq` (`{t: 'op', seq, o: 'click', v, r, e}`); `_held` and
  `_slot` fail.

| Field | Passes when |
| --- | --- |
| `seq` | integer 1..2,147,483,647 (`SEQ_MAX`) |
| block cell `x, y, z` (`dig`, `edit`, `use`, `item.at`) | integers, `\|x\|, \|z\| <= 500000`, `0 <= y <= 255` |
| block `id` (`edit`, `use`, `pick`) | integer inside `BLOCKS` |
| creature `id` (`talk`, `atk`) | integer 1..65535 |
| `d` (`atk`, `fire`) | three numbers, each within 1.01 of zero |
| `fire.o` | three numbers within 2 blocks of where a body may be: `\|x\|, \|z\| <= 500002`, `-66 <= y <= 402` |
| `ping` `x, y, z` | numbers (not cells) within 32 blocks of where a body may be |
| `hello` | `proto` integer 0..65535; `data` integer 0..2^32 - 1; `build`, `name`, `token` strings of at most 64 characters; `password` at most 128; `view` integer 4..16 |
| `ready.tp` | integer 0..255 |
| `chunks` | `dim` 0..2; `sub` whole triples, at most 1,024, `\|cx\|, \|cz\| <= 31250`, nonce 0..65535; `unsub` whole pairs, at most 1,024; `full` whole pairs, at most 16 |
| `edit.k` | 0, 1 or 2 |
| `item.slot` | integer 0..35 |
| `chat.text`, `cmd.text` | strings of 1..200 characters; `cmd.id` integer 0..`SEQ_MAX` |
| `rtt` | `c` a number 0..1e15, `last` a number 0..600000 |
| `step.n` | integer 1..600 |
| slot ref `[c, i]` | `c` 0..4 and `i` inside that container: 36, 3, 5, 9, 27 slots (whether the open window shows the slot is `applyOp`'s to say) |
| `e`, `buy.k` | strings of at most 48 characters (`buy.k` at least 1) |
| `sel.i`, `hotkey.i` | integer 0..8 |
| `lay.r`, `book.r` | integer inside `RECIPES`; `book.max` 1 or 64 |
| `sort.w` | 0 or 1; `spend.a` one of `str agi vit arc`; `buyBack.id` integer 1..`SEQ_MAX` |
| every other field | the boolean it is declared as |

The host wraps the handling of each inbound message in `try / catch`: an exception is logged with its
stack and closes that connection with `error proto`; the step goes on for everyone else. `sim.step()` is
wrapped too: an exception is logged and counted, and the timer keeps running; 20 failed steps inside
one minute, an `uncaughtException` or an `unhandledRejection` take the normal shutdown path (announce,
save, exit code 2). `applyOp` never throws (5.1).

Inbound rate caps (`ws` connections only; local transports have none). Token buckets, refilled in sim
time. What happens to a message over its cap depends on its kind; 3 s of sustained excess on any bucket
closes with `error rate`.

| Messages | Rate (burst) | Over the cap |
| --- | --- | --- |
| `move` | 60/s (30) | dropped; the next one supersedes it |
| `op`, `edit`, `use`, `item`, `fire` (the sequenced ones) | 60/s (120) in total | never dropped: handled as refused. `ackSeq` advances, `edit` and `use` are answered with `rej {seq, cells: []}`, the others by the `st` that follows |
| `atk` | 12/s (12) | dropped |
| `dig`, `talk` | 20/s (20), 4/s (4) | dropped |
| `chunks` | 12 messages/s, each at most 1,024 `sub` entries, 1,024 `unsub` entries and 16 `full` entries | never dropped: every accepted message is queued and served at the host's pace (4.7). A bucket of its own, refilled at 12 per second of wall time with a burst of 72 (`CHUNKS_BURST`, 12 x `CLIENT_SILENCE`); a message that finds it empty is a protocol violation and closes with `error rate` (D36 (j)) |
| `chat`, `cmd`, `ping`, `rtt` | 5 per 5 s, 5/s, 2/s, 2/s | dropped |

Keepalive: the server sends a WebSocket ping every 5 s and closes a socket from which no frame (pong
included) has arrived for 10 s. The client drops a socket that has delivered no message for 6 s (it
sends `rtt` every 2 s and each is echoed) and starts reconnecting. A link that is silent but not closed
is caught earlier, by the movement stream (stall rule, 7.9).

### 4.2 Handshake, version check, errors

```
client                                   host
  open transport
  hello {proto, build, data, name, token, password?, view}  ->
                                         checks, in order: proto, data, password, name, capacity
                                         join lock for this id; load the record if it is not in memory
                                     <-  error {code, msg}      (then closes), or
                                     <-  welcome {...}
                                     <-  st {ack: 0, inv}, stats {...}, pl {...}, time, event, flags, dead?
  clear world, generate around pos, subscribe chunks
  ready {tp}                         ->  player becomes active when its sim chunks are ready too
                                         and its position has been checked (4.5)
```

- A connection that sends anything before `hello`, or no `hello` within 5 s, is closed (`proto`).
- `proto` must equal `PROTO`. `data` must equal the host's `dataHash()`: FNV-1a 32 over
  `BLOCKS.map(b => b.key).join()`, `ITEM_LIST.map(i => i.key).join()`, `MOB_LIST.map(m => m.key).join()`,
  `Object.keys(PROJECTILES).join()` and `RECIPES.length`. Indices into those tables are used on the wire.
  The server serves the client build, so a mismatch means a stale tab: the client shows "Reload to update".
  `index.html` is served `Cache-Control: no-cache`; hashed assets are immutable.
- `token`: 32 hex characters from `crypto.getRandomValues(new Uint8Array(16))`, kept in `localStorage`
  under `peopls.token`. Player record id on a server = first 24 hex characters of `sha256Hex(token)`.
  On a local transport the token is ignored and the id is `world.owner` (created as `'local'`).
- `name`: trimmed, 1 to 16 characters of `[A-Za-z0-9 _-]`. Unique among known players, compared
  case-insensitively against `world.names`. A known id may change to a free name.
- `password`: compared in constant time when the host has one. Sent in clear: the page is plain http
  and `crypto.subtle` does not exist there. Five wrong passwords from one address in a minute blocks
  that address for a minute.
- `view` is informational (logs, bots). What a connection may subscribe to is bounded by the host's
  `viewMax` (4.7); the client clamps its render distance to `cfg.viewMax` from `welcome` (16 in solo).

One player per id, whatever the sockets do. `hello` may have to wait for storage, so "is this id
online" cannot be answered by looking at `sim.players` alone: two sockets with the same token (two
tabs retrying after a restart, or a hostile client) would both find nobody and both join. `SimHost`
therefore handles `hello` like this, synchronously up to the one `await`:

```
id = record id of the token (or world.owner on a local transport)
if joining.has(id):                    // a load for this id is already under way
    joining.get(id).conn.close('replaced'); joining.get(id).conn = conn; return     // the newest socket inherits it
p = sim.players.get(id)
if p:                                  // in memory: online, lingering or parked. No storage read (3.6 rule 2).
    if p.online: unbind(p)             // old socket: close('replaced'), its undrained inbox is discarded;
                                       // then sim.leave(p, 'drop'): its window, its dig and its sleep end with it
    if p.parked: capacity check (else error full)
    p.name = name; world.names[id].name = name   // the new name is taken and the old one free for the next hello
    sim.resume(p); bind(p, conn); return   // always through loading: the new client starts from an empty world
capacity check (else error full)       // capacity counts players that hold a slot: online and lingering
joining.set(id, {conn, name})          // the name counts as taken for other hellos from here on
rec = await storage.loadPlayer(id)
conn = joining.get(id).conn; joining.delete(id)
if conn is closed: return
p = sim.join(id, name, rec, conn.local); bind(p, conn)
```

`bind(p, conn)`: `p.online = true`, `p.epoch++`, `p.ackSeq = 0`, drop the connection's chunk
subscriptions and interest sets, send `welcome`. The host dispatches a message only if it comes from
the connection currently bound to its player, so nothing a replaced socket still had queued can move
`ackSeq` or act for the player; `seq` restarts at 1 on the new connection.
On the client, `ws-client` numbers its sockets; handlers ignore events from any socket but the newest.
An `error replaced` that arrives on an old socket is therefore ignored and cannot stop the retry loop;
only one received on the current socket (another tab took over) is final.

Error codes (`error {t: 'error', code, msg}`; the client stops retrying on all but the last three):
`proto`, `version`, `data`, `password`, `name_taken`, `name_invalid`, `full`, `replaced`, `kicked`,
`rate`, `shutdown` (server is stopping: keep retrying; a socket that dials in while the last save runs is told it at once), `slow` (output queue over 4 MB: retry),
`idle` (no movement message for 30 s, 7.9: retry; a hidden tab retries when it is shown again).

### 4.3 JSON messages

Every action that can change the sender's inventory carries `seq`: one counter per connection,
starting at 1 after each `hello`, shared by `op`, `edit`, `use`, `item` and `fire`. The host accepts
only `seq === p.ackSeq + 1` (anything else is a protocol error), processes them strictly in order and
sets `p.ackSeq = seq` after each, accepted, refused or over the rate cap. A sequenced message is never
dropped without an answer: an `st` with the new `ack` follows in the same tick, and `edit` and `use`
get a `rej` when they did not take effect. All action messages leave the client through `session.act`
(4.5), behind a fresh `move`.

Client to host

| `t` | Fields | Sent when | Host on receipt |
| --- | --- | --- | --- |
| `hello` | `proto`, `build`, `data`, `name`, `token`, `password?`, `view` (chunks, 4..16; informational) | once per connection | 4.2 |
| `ready` | `tp` | the client's chunks within 3 of its position have generation, edits and a mesh, after `welcome` or any `tp` with `load` (with `&det`: the whole view, 10.1) | if `tp === p.tp`: `p.loading = false`. The player turns active once `arriving < 0`, its sim chunks are ready and its position has been checked (4.5); the host then sends a `tp {load: false}` with the final position |
| `chunks` | `dim`, `sub: number[]` (flat `cx, cz, n` triples, `n` a u16 nonce; at most 1,024), `unsub: number[]` (flat `cx, cz` pairs; at most 1,024), `full?: number[]` (flat pairs; at most 16) | the client created or dropped chunk records, or wants a resync; flushed at most once per 100 ms | 4.7. Never dropped; `unsub` is applied before `sub` |
| `dig` | `on`, `x`, `y`, `z` | mining starts on a block, changes block, or stops | `p.dig = on ? {x, y, z, id: the block there, bt: breakTimeMin(id, p), t0: tick} : null` (4.7, dig budget); fx `dg` to others within 48 |
| `edit` | `seq`, `k` (0 break, 1 place, 2 door), `x`, `y`, `z`, `id` | the client predicted a block edit | 4.7 validation; on refusal `rej`. Always answered: by the `b` of the change or by `rej` |
| `use` | `seq`, `x`, `y`, `z`, `id` | right-click on a block whose `use` is set (not sneaking) | active, ready sim chunk, reach and id check, then `actions.useBlock`; on refusal `rej` |
| `talk` | `id` (mob id) | right-click on a townsperson | within 5 blocks: `window = {mode: 'shop', npc, mob: id, sold: []}`, `m.talk = 6` (renewed every second while the shop is open, D36 (f)), send `st {box}` and `open` |
| `item` | `seq`, `slot`, `at?: [x, y, z]`, `ax?: boolean` | consumable used (right-click or H), recall stone, gate kit placed at `at` | `actions.consume`, recall (`goHome`), or `gates.buildGate` after `gateFits` |
| `atk` | `id`, `d: [dx, dy, dz]` | the client's melee ray hit creature `id` and its own cooldown allowed a swing | `actions.attack` (7.3): action credit, reach from the position just sent |
| `fire` | `seq`, `o: [x, y, z]`, `d: [dx, dy, dz]` | ranged, magic or summon weapon used | `actions.fire` (7.3) |
| `op` | `seq`, `o`, op fields (section 5) | any inventory or container manipulation | `applyOp` on the authoritative state |
| `respawn` | none | "Rise again" on the death screen | `player.respawn` if dead |
| `chat` | `text` (1..200 chars) | chat line not starting with `/` | broadcast `chat` with `actions.chatLine(text)`, nothing when that is empty (D56 (l)) |
| `cmd` | `id`, `text` | chat line starting with `/`, or `T.cmd` | if allowed (7.10) `cheats.cheat`; reply `cmdr` |
| `ping` | `x`, `y`, `z` | ping key (default `V`) on the targeted block or 32 blocks along the view | fx `pg` to the realm |
| `rtt` | `c` (client ms), `last` (previous measured round trip, ms) | every 2 s | `p.rtt = min(last, 400) / 1000`; echo `rtt` |
| `bye` | none | quit to title | `sim.leave(p, 'bye')` (parked at once, 7.9), `host.requestSave()`, close. The record leaves memory when that full commit has resolved |
| `step` | `n` | manual clock only, local transports only | run `n` steps, then send `stepped` |
| `pause` | `on` | solo: pause menu, tab hidden, window blur with a window open | real clock stops or resumes; `on: true` also calls `host.requestSave()`; ignored on `ws` |
| `save` | `quit?` (`true`) | solo: pause menu, tab hidden, before unload; `quit` from quit to title | with `quit`, `Sim.holdOwned()` first (the host is never stopped: the page reloads); `host.save()` now (no debounce), then `saved` |

Host to client

| `t` | Fields | Sent when | Client on receipt |
| --- | --- | --- | --- |
| `welcome` | `proto`, `boot` (random per host start), `you: {slot, id}`, `world: {name, seed, seedText}`, `dim`, `pos: [x, y, z, yaw, pitch]`, `tp`, `tick`, `clock`, `flags: string[]`, `quest`, `event`, `spawn: [x, z]`, `cfg: {cheats, simRadius, viewMax, maxPlayers}`, `players: PlayerInfo[]` | hello accepted (first join, resume or takeover) | reset every mirror, clear the world, set seed and dim, clamp the view to `cfg.viewMax`, teleport, freeze, start loading. If `boot` differs from the previous one: toast "Server restarted". |
| `error` | `code`, `msg` | before closing | 4.2 |
| `st` | `ack`, `inv?: InvWire`, `box?: BoxWire \| null` | once per tick per player when `ackSeq` advanced, the inventory, attributes or points changed, or the viewed container changed (forge progress: 5 Hz) | reconcile (5.3). `box: null`: the sim closed the window (5.2); the client closes it too. |
| `stats` | `level`, `xp`, `buffs: [key, seconds][]`, `salveCd`, `recallT`, `modes: {creative, hidden, god, fly}`, `bed`, `deathAt`, `sleeping` (attributes and points travel in `st.inv`, where the `spend` op can be reconciled) | on change, at most 4 per second, and in the step of every acknowledged action, right after its `st` (D36 (g)) | replace the mirror, `stats.recompute(inv)`. If `modes.creative \|\| modes.fly` differs from what the mirror held, `player.flying` takes the new value: this is how the `creative` and `fly` commands reach the body that flies. A `welcome` resets the mirror to no modes, so the first `stats` of a creative or granted player puts it in flight. |
| `hurt` | `dmg`, `fx`, `fz`, `knock`, `cause`, `dodged?` | the sim damaged this player | flash with the direction formula of today's `hurtPlayer`, shake, add knockback to `player.kbx / kbz`, `vy = 5` when on the ground and `kr > 0.3`, sound |
| `dead` | `cause`, `lost`, `at: [dim, x, y, z]` | death; also right after `welcome` for a record loaded with `hp <= 0` (`cause: ''`, `lost: 0`) | close windows, death screen (same texts as `Game.onDeath`; for `cause: ''` today's "You did not get back up") |
| `tp` | `id`, `dim`, `x`, `y`, `z`, `yaw?`, `pitch?`, `load`, `msg?` | movement correction, respawn, recall, portal crossing, cheat `tp` / `dim`, arrival after `land()` | set `player.tp = id`; if `dim` changed: clear world, entity store and predictions, `world.setDim`; `player.teleport`; if `load`: freeze, loading screen with `msg`, send `ready {tp: id}` when loaded |
| `open` | `mode`, `station?`, `npc?` | the sim opened a shop, chest or forge for this player (stations open on the client without waiting) | `win.show(mode, ...)` on the `view.box` built from the `st.box` that precedes it (5.3) |
| `rej` | `seq`, `cells: number[]` (flat `x, y, z, id`; empty when the host could not read the cells or the message was over its rate cap) | an `edit` or `use` was refused | with cells: write the true ids, drop the predictions of that `seq`. Empty: resync every chunk holding a prediction of that `seq` (4.7 rule 7) |
| `ce` | `dim`, `l: [cx, cz, n, rev, gh, enc?, data?][]` | answer to `chunks.sub` and `chunks.full`, paced (4.7) | 4.7: entries whose `n` is not the record's current nonce are dropped |
| `b` | `dim`, `l: number[]` (flat `x, y, z, id, rev`) | block changes in subscribed chunks, batched per tick | 4.7 |
| `gh` | `dim`, `l: number[]` (flat `cx, cz, gh`) | the host generated a subscribed chunk for the first time | compare with the local generation hash (4.7) |
| `fx` | `l: Fx[]` | every tick with events for this client | 4.6 |
| `flags` | `add: string[]`, `del: string[]` | shared flags changed | update the mirror |
| `quest` | `index` | guide step advanced | update the mirror |
| `time` | `clock`, `tick` | every 5 s and on any jump (sleep, cheat) | set the mirror; the client advances it by `dt / DAY_LENGTH` between messages |
| `event` | `a`, `k`, `g` | world event started, progressed, ended | HUD event box |
| `pl` | `add?: PlayerInfo[]`, `upd?: PlayerInfo[]`, `del?: number[]` with `PlayerInfo = {slot, name, dim, held, armor: [k, k, k], level}` | join, leave, realm change, held item or armour or level changed | roster, player views |
| `where` | `l: number[]` (flat `slot, dim, x, z`) | 1 Hz | compass pips for friends, roster distances |
| `chat` | `slot` (0 = server), `name`, `text` | chat | chat log |
| `rtt` | `c`, `tick` | answer to `rtt` | measure round trip, estimate server tick |
| `cmdr` | `id`, `text` | answer to `cmd` | resolve `T.cmd`, show in chat |
| `stepped` | `tick` | manual clock: after the requested steps and after every message they produced | resolve `T.step` |
| `saved` | `ok`, `seq`, `err?` (`seq`: this player's `ackSeq` at the instant the saved state was taken) | after every commit on local transports; on a server only failures are announced, as a toast to everyone | HUD "Saved" mark, or the "Save failed" toast; `session.unsaved` is true while the last `seq` sent is greater than the last `saved.seq` (8.2) |

Wire forms: a slot is `0` (empty), `[k, n]` or `[k, n, m]`, with `k` the item key and `m` the modifier key,
both strings (`slotWire`, `wireSlot` in `net/protocol.ts`). An item key that stands alone (`PlayerInfo.held`,
`armor`) is `''` for none. `event` in `welcome` is `{a, k, g}`, the fields of the `event` message.
`InvWire = {s: Slot[36], a: Slot[3], c: Slot[5], g: Slot[9], cur: Slot, sel, coins, seed, attr: [str, agi, vit, arc], pts}`.
`BoxWire = {kind: 'chest', x, y, z, s: Slot[27]} | {kind: 'forge', x, y, z, s: Slot[3], burn, burnMax, prog, need, level} | {kind: 'shop', npc, sold: [id, Slot, price][]}`.

### 4.4 Snapshot (host to client, binary, type 1)

Sent every `SNAP_EVERY` ticks per connection, staggered (`(tick + conn.id) % SNAP_EVERY === 0`).
Positions are relative to an origin near the receiving player so they fit 16 bits.

Header, 26 bytes

| Offset | Size | Type | Field |
| --- | --- | --- | --- |
| 0 | 1 | u8 | type = 1 |
| 1 | 1 | u8 | self flags: bit 0 dead, bit 1 loading, bit 2 sleeping, bit 3 a small feeder of the receiver's own out |
| 2 | 4 | u32 | `tick` at which the state was sampled |
| 6 | 2 | u16 | `ackMove`: `seq` of the last movement message applied |
| 8 | 1 | u8 | `tp`: the player's current teleport id |
| 9 | 1 | u8 | `hunger` (0..20, `ceil`) |
| 10 | 4 | i32 | `ox` = `floor(self.x / 16) * 16` |
| 14 | 4 | i32 | `oz` = `floor(self.z / 16) * 16` |
| 18 | 2 | u16 | `hp10` = `min(65535, ceil(hp * 10))` |
| 20 | 2 | u16 | `mana10` = `min(65535, floor(mana * 10))` |
| 22 | 1 | u8 | `nPlayers` |
| 23 | 1 | u8 | reserved, 0 |
| 24 | 2 | u16 | `nMobs` |

Then `nPlayers` player records, then `nMobs` creature records.

Player record, 14 bytes (other players only)

| Offset | Size | Type | Field |
| --- | --- | --- | --- |
| 0 | 1 | u8 | `slot` |
| 1 | 2 | i16 | `round((x - ox) * 32)` |
| 3 | 2 | u16 | `clamp(round((y + 64) * 32), 0, 65535)` |
| 5 | 2 | i16 | `round((z - oz) * 32)` |
| 7 | 2 | u16 | yaw: `round(yaw / (2 * PI) * 65536) & 0xffff` |
| 9 | 1 | i8 | pitch: `round(pitch / 1.5708 * 127)` |
| 10 | 2 | u16 | flags: bit 0 onGround, 1 sprinting, 2 sneaking, 3 flying, 4 inWater, 5 dead, 6 sleeping, 7 digging, 8-9 `swingSeq` (2-bit counter, +1 per swing or attack), 10 hurt, 11 loading, 12 `tpToggle` (flips on every teleport: snap, do not interpolate), 13 usingItem, 14 away (stalled, 7.9: the name tag shows it) |
| 12 | 1 | u8 | `ceil(hp / maxHp * 255)` |
| 13 | 1 | u8 | dig progress: `floor(progress * 255)`, 0 when not digging (progress = `min(1, (tick - p.dig.t0) * STEP / p.dig.bt)`; for the cracks other players see, nothing is validated with it) |

Creature record, 11 bytes, plus 24 when flag bit 4 is set

| Offset | Size | Type | Field |
| --- | --- | --- | --- |
| 0 | 2 | u16 | `id` (1..65535; `MobSim` skips ids still in use when its counter wraps) |
| 2 | 1 | u8 | `def`: index in `MOB_LIST` (assert `MOB_LIST.length <= 255` at start) |
| 3 | 1 | u8 | flags: bit 0 onGround, 1 hurt (`m.hurt > 0`), 2 atk (`m.atk > 0`), 3 flee (`m.flee > 0`), 4 boss extension follows, 5 `tpToggle`, 6 talk (`m.talk > 0`), 7 fresh (`m.age < 0.25`) |
| 4 | 2 | i16 | `round((x - ox) * 32)` |
| 6 | 2 | u16 | `clamp(round((y + 64) * 32), 0, 65535)` |
| 8 | 2 | i16 | `round((z - oz) * 32)` |
| 10 | 1 | u8 | yaw: `round(yaw / (2 * PI) * 256) & 255` |

Boss extension, 24 bytes

| Offset | Size | Type | Field |
| --- | --- | --- | --- |
| 0 | 4 | u32 | `ceil(hp)` |
| 4 | 4 | u32 | `maxHp` |
| 8 | 1 | u8 | `phase` |
| 9 | 1 | u8 | `kind`: 0 none, 1 charge, 2 slam, 3 volley, 4 spiral, 5 rain, 6 ring, 7 summon, 8 teleport, 9 beam, 10 burrow; bit 7 set while an attack is running (`b.atk !== null`) |
| 10 | 1 | u8 | `wind * 255` |
| 11 | 1 | u8 | `strike * 255` |
| 12 | 1 | u8 | `pose * 255` |
| 13 | 1 | u8 | `aim * 255` |
| 14 | 1 | u8 | `rage * 255` |
| 15 | 1 | u8 | `m.open * 255` |
| 16 | 1 | u8 | `m.scale * 255` |
| 17 | 1 | i8 | `b.pitch / 1.5708 * 127` |
| 18 | 1 | i8 | `b.roll / 1.5708 * 127` |
| 19 | 3 | i8 x 3 | `b.ax`, `b.ay`, `b.az`, each `* 127` |
| 22 | 1 | u8 | `min(255, floor(m.age * 10))` |
| 23 | 1 | u8 | `b.fxm`: the continuous emitters that ran this tick (`FXM` bits of `sim/boss.ts`: 1 telegraph, 2 sight, 4 chargeDust, 8 weaveDust, 16 burrowDust) |

The fractions (`wind` to `scale`) are rounded to the nearest of 255 steps and the signed ones to the nearest
of 127. `net/protocol.ts` names the kinds (`BOSS_KINDS`) and every flag bit (`SELF_`, `PF_`, `MF_`, `MV_`).
A player counts as `hurt` for 0.22 s after `hurtTick` and its `tpToggle` is bit 0 of `p.tp`; a creature's
`tpToggle` is bit 0 of `m.tpn`, which the sim raises wherever it sets a creature down somewhere else: the
boss teleport and the jump of a boss that is stuck (`sim/boss.ts`), a townsperson more than 40 blocks from
home put back beside it, and a minion more than 40 blocks from its goal put back on its owner (`sim/mobs.ts`).

Quantisation error: position 1/64 block, creature yaw 0.7 degrees, player yaw 0.003 degrees.
A position more than 1,023 blocks from the origin cannot be encoded: such entities are outside every
interest radius and are never written.

Client: keep the last 32 snapshots per entity keyed by `tick`. Render time in ticks is
`serverTickEstimate - delay`, where the estimate comes from `rtt` replies and snapshot arrivals
(smoothed, never running backwards) and `delay = clamp(2 * SNAP_EVERY + jitter, INTERP_MIN, INTERP_MAX)`
with `jitter` the 95th percentile of snapshot inter-arrival deviation over the last 2 s, in ticks. On
local transports `delay = 4`. Position: linear between the two bracketing samples; past the newest
sample extrapolate with the last velocity for at most 6 ticks, then hold. Yaw: shortest arc. A changed
`tpToggle` snaps. An entity absent from two consecutive snapshots is removed from the view (no corpse);
a death is announced by fx `md`.

### 4.5 Movement (client to host, binary, type 2) and its validation

Sent every `MOVE_EVERY` ticks whenever the client is not on a loading screen (also while dead, frozen,
sleeping or with a window open: the stream is the host's liveness signal, 7.9), plus immediately on
landing and on entering or leaving a liquid, plus the forced send below. 36 bytes.

| Offset | Size | Type | Field |
| --- | --- | --- | --- |
| 0 | 1 | u8 | type = 2 |
| 1 | 2 | u16 | `seq` (wraps) |
| 3 | 1 | u8 | `tp`: last teleport id the client has applied |
| 4 | 8 | f64 | `x` |
| 12 | 4 | f32 | `y` |
| 16 | 8 | f64 | `z` |
| 24 | 6 | i16 x 3 | velocity `* 256`, clamped |
| 30 | 2 | u16 | yaw, as in the snapshot player record |
| 32 | 2 | i16 | pitch: `round(pitch / 1.5708 * 32767)` |
| 34 | 2 | u16 | flags: bit 0 onGround, 1 sprinting, 2 sneaking, 3 flying, 4 inWater, 5 headInWater, 6 inLava, 7 jumped since the last message (from the ground or in the air: `PlayerBody.jumps` moved), 8 usingItem, 9 uiOpen (any window open on the client, Inventory and Guide included) |

Forced send: an action is judged from where the client acted. Every action message (`edit`, `use`,
`talk`, `item`, `atk`, `fire`, `dig`, `ping`) leaves through `session.act(m)`, which sends, in this
order: a `move` if position, look or flags differ from the last `move` sent; the pending hotbar
selection as a `sel` op if there is one (5.3); then `m`. (For a sequenced `m` the selection has left
already, in front of the `move`: it was sent when `m` took its `seq`, 3.8. The host only needs both
in front of `m`.) The host applies them in that order, so reach,
the body-overlap test of a placement, the origin of a shot and the held item are all tested against
the state the client used, on every transport and at any latency. (Without this a block placed under
your own feet during a jump is tested against a body 1 to 3 ticks old that still overlaps the cell, and
is refused every time.) `y` travels as f32: a value at or above an integer never rounds below it, so a
body that has cleared a cell on the client has cleared it on the host.

`movement.ts`, in order:

1. `p.lastMoveTick = tick`. Then drop the message if `tp !== p.tp`, or the player is loading, dead, or arriving.
2. Finite numbers, `-64 <= y <= 400`, `|x|, |z| <= 500000`, else correct.
3. Speed. `p.speedBudget` (blocks) refills at `maxSpeed(p) * 1.25` per second of sim time since the last
   accepted move, capped at 1.5 s worth, plus 2 blocks of slack after a `hurt` with knockback.
   The time is counted from `p.moveOkTick` (3.3). A move that reaches this step first adds
   `maxSpeed(p) * 1.25 * (tick - p.moveOkTick) * STEP` to the budget, up to the cap (`maxSpeed(p) * 1.875`)
   and never taking away what a knock has put above it, and `p.moveOkTick` is this tick from then on,
   whether the move is accepted (it sets it) or fails (the `sendTp` of step 5 does). So the budget always
   holds what was earned up to `moveOkTick`, and no stretch of time is counted twice or lost.
   `maxSpeed(p)` = 24 when flying is allowed (`flightAllowed(p)`, 3.3); otherwise `SPRINT * (1 + d.speed) * max(1, 1 + d.swim) + 1.2`.
   The message's `flying` flag counts, here and in steps 6 and 7, only while flying is allowed: from a
   player who may not fly it reads as not set.
   Horizontal distance moved is taken from the budget; a move the budget cannot pay is a failure.
   Vertical: a rise of more than `JUMP_V * sqrt(1 + d.jump) + 2` blocks within any 1 s window is a
   failure unless flying or in liquid; within 1 s of a `hurt` the limit is 2 blocks more (a knock lifts the body under
   half a block). Falling is not limited.
   The window is kept as a base, not as a history: `p.riseY` is the height the rise is measured from and
   `p.riseTick` the tick that base was taken at. A move that is not flying or in liquid fails when `y - p.riseY`
   is more than the limit, whatever the age of the base. An accepted move takes a new base, its own `y` at this
   tick, when `y <= p.riseY`, when more than 60 ticks have passed since `p.riseTick`, or when it is flying or in
   liquid. A hurt takes no base: blows kept up (a cactus, a long fight) would otherwise let the body climb without
   bound, every move measured from the one before.
   A move that fails, here or in step 4, changes no base; `sendTp` takes one (3.3).
4. Space. If the destination chunk is a ready sim chunk: `boxFree(realm, x - hw + 0.05, y + 0.05, z - hw + 0.05, x + hw - 0.05, y + h - 0.05, z + hw - 0.05)`
   must hold, and a `raycast` (solid only) from the previous body centre to the new one must not hit.
   If the chunk is not ready the move is accepted unchecked.
   Embedded bodies. Blocks can come to overlap a body that did nothing wrong: a wall built through the
   spot where someone logged off, a door shut on a doorway, a gate or landing platform raised over a
   player. The client can walk out (`clip` in `physics.ts` ignores boxes it already overlaps), so the host
   must let it. When the space test fails, the host tests the same shrunk box at the stored position.
   If that is free the move failed normally (step 5). If it is not, `p.embedded = {x, y, z, t: tick}` at
   the stored position, and while `embedded` is set the space test is replaced by: the destination is
   within 3 blocks of the embedded point. The first accepted move whose destination box is free clears
   `embedded`. A body still embedded 3 s after `t` is moved by the sim to `freeSpot` (below) with a `tp`.
5. On failure: keep the old position, `p.tp = (p.tp + 1) & 255`, send `tp {load: false}` to the last
   valid position. Log the reason at `info` (the soak counts these). This is `sendTp(sim, p, false)`, which
   starts the state of 3.3 again; the body has not moved, so `movement.ts` puts `p.embedded` back after it.
6. On success: store position, velocity, look and the client's flags `sprinting sneaking flying usingItem uiOpen`.
   The sim computes for itself: `grounded` (`!boxFree` of the body moved down 0.08), `inWater`,
   `headInWater`, `inLava` (the block tests of `Player.tick`).
7. Fall distance: `fallPeak = max(fallPeak, y)` while airborne; reset to `y` when grounded, in liquid,
   flying, embedded or teleported (`sendTp` does the last). On the transition to grounded: `landed = fallPeak - y`; the rule of today's
   `Game.tick` applies (`landed > 3.6`, not `noFall`, not creative: `damage((landed - 3) * 5.5, true)`).
   A jump in the air resets it as well, because `PlayerBody` resets its own peak there: a move with the
   `jumped` bit from a body that was not grounded at the accepted move before it, while
   `p.airJumps < d.extraJump`, sets `fallPeak = y` and counts `p.airJumps++`. `airJumps` goes back to 0
   when the body is grounded, in liquid or flying. (Without it a player who breaks a long fall with a
   second jump lands softly on the client and takes the whole fall on the host.)
8. `p.safe` is updated when grounded and not embedded.

Putting a body somewhere. Whenever the sim itself chooses where a player stands (first join, resume
after a disconnect, respawn beside a bed, recall, a portal return, `land()`, cheat `tp`), the position is
checked when the player is about to turn active, with its sim chunks ready: if the shrunk box of step 4
is not free, the player is moved to `rules.ts freeSpot(w, x, y, z)`, the nearest position where it is
(cell centres within 4 blocks, nearest first, standing on something solid preferred; else straight up
to the first free space), and the `tp` that announces activation carries that position.

Hazards (lava every 0.5 s, damaging blocks, the void rule per realm, starvation) are today's code in
`Game.tick`, run per active player in `sim/player.ts` on the stored position. Exhaustion uses the
client's `sprinting` flag.

### 4.6 fx events

`fx.l` is an array of tuples; element 0 is the code. Scopes are resolved by the host; `k` (shake)
arrives already scaled for the recipient. An event belongs to a realm when it was sent to a realm's scope or
its code is `ps`, `pe`, `da`, `dn`, `dd`, `md`, `mk`, `dg` or `pg`; one still queued for a player who has left
that realm in the step is not sent (D36 (h)).

| Code | Tuple | Meaning and scope |
| --- | --- | --- |
| `s` | `['s', name, vol, pitch, x?, y?, z?]` | `audio.play(name, vol, pitch, at)`. Positional sounds go to players within 40 blocks. |
| `p` | `['p', kind, x, y, z, a, c]` | Particle burst (table below), players within 64 blocks. |
| `f` | `['f', x, y, z, text, color, big]` | Floating text, players within 32 blocks. |
| `t` | `['t', text, color]` | Toast. |
| `n` | `['n', title, sub, color]` | Banner. |
| `k` | `['k', amount]` | Camera shake. |
| `h` | `['h', crit]` | Crosshair hit mark, to the attacker. |
| `u` | `['u', key, n, total]` | Pickup line, to the picker. |
| `ps` | `['ps', id, kind, x, y, z, vx, vy, vz, life, flags, cseq]` | A projectile this client did not know: its position, velocity and remaining life in seconds now. `kind` indexes `Object.keys(PROJECTILES)`. `flags` bit 0: fired by a player. `cseq`: the `fire.seq` that caused it, for the shooter only, else 0. Sent at the spawn to every connection whose player is within `PROJ_R` of it, and afterwards, by the 10 Hz interest sweep (6.4), to any connection whose player has come within `PROJ_R` of a live projectile it has not been told about: a player walking into a fight has every projectile that can hit them. |
| `pe` | `['pe', id, x, y, z, how]` | Projectile ended: 0 expired or withdrawn, 1 terrain, 2 hit. To every connection that was sent its `ps`. The client also ends a projectile by itself when its life runs out. |
| `da` | `['da', id, k, n, m, x, y, z, vx, vy, vz, delay]` | Drop entered this client's interest (`DROP_R`), or spawned inside it: item key, count, modifier key (`''` for none), position and velocity now, seconds until it can be picked up. Owned drops go to their owner only. |
| `dn` | `['dn', id, n]` | Drop count changed (merge, partial pickup). |
| `dd` | `['dd', id, slot]` | Drop gone: picked by `slot` (fly to that player), 0 = expired, given up by a full pool, or out of interest (`DROP_R_OUT`). A stack that folds into a drop lying nearby never becomes a drop of its own: the one it joined says `dn`. |
| `md` | `['md', id, how]` | Creature removed: 0 despawned, 1 killed (play the corpse), 2 boss withdrew. |
| `mk` | `['mk', id, x, z, t, x, z, t, ...]` | Rain marks of boss `id`: positions and seconds until each strike. |
| `dg` | `['dg', slot, on, x, y, z]` | Another player started or stopped digging a block. |
| `pg` | `['pg', slot, x, y, z]` | Ping, whole realm, shown 8 s in the world and on the compass. |

Burst kinds (`client/fxplay.ts` owns the loops; counts and velocities are today's)

| Kind | `a`, `c` | Today's code |
| --- | --- | --- |
| 1 block break | block id | `Game.burst` (18 particles) |
| 2 creature hit | def index | `MobSystem.hurt` (6) |
| 3 puff | count, colour | minion summon (14), nest spawn (14), boss `summon` adds (8) |
| 4 boss summoned | def index | `trySummon` (60) |
| 5 boss death | def index | `onMobKilled` (120) |
| 6 boss phase | def index | `bossTick` phase change (40) |
| 7 slam ring | radius | `slam` (48 on a ring) |
| 8 eruption | 0 | `burrow` (40) |
| 9 teleport flash | height | boss `teleport` (24) |
| 10 footfall | half-width | boss stomp (8) |
| 11 forge smoke | 0 | `tickForge` (at most 2 per second per lit forge, players within 16 blocks) |

Continuous emitters are not events. The client derives them from replicated state every frame, with
the probabilities of today's code: boss entrance dust (`age < 1.4`, walking or burrowing), telegraph
motes (`wind > 0` during wind-up, colour by `kind`), the beam sight line (`kind` 9 and `wind < 1`, along
`ax ay az`), charge and burrow dust, rain mark flicker (from `mk`), projectile trails and impact puffs
(from `ps` / `pe`), shade smoke (a `gloomshade` or `moonspawn` with the hurt flag in daylight), splash
and footsteps of other players, dig particles of other players.

### 4.7 Chunks and block edits

Names. The client's per-chunk edit revision is `editRev`, a field of the `ClientVoxels` chunk record.
It is not `Chunk.rev` of today's `world.ts`, which `markDirty` bumps for every remesh, neighbours
included; that counter has no reader and is deleted in stage 2 (lane B).

Subscription, client side (`ClientVoxels` + `World`)

1. When `World` creates a chunk record it starts generation and queues `(cx, cz, n)` for the next
   `chunks.sub`, where `n` is a fresh nonce from one client-wide u16 counter, stored on the record as
   `subN`. When it drops a record it queues `(cx, cz)` for `chunks.unsub` (and removes a still-queued
   sub). The queue is flushed at most once per 100 ms of wall time, from `runFrame`, as one `chunks`
   message of at most 1,024 `sub` and 1,024 `unsub` entries; what does not fit waits for the next
   flush. A dimension change or reconnect sends nothing: the host drops all
   subscriptions of a connection when its player changes realm or is bound again.
2. `ce` entry `[cx, cz, n, rev, gh, enc?, data?]`. An entry is dropped unless a record for `(cx, cz)`
   exists and `n === record.subN`: answers to an earlier subscription of the same chunk are stale.
   `enc 0`: base64 of `k * 3` bytes, each `index u16 LE, id u8`. `enc 1`: base64 of RLE pairs
   `(id, count 1..255)` covering all 65,536 cells in index order. `rev === 0` entries carry no `enc`
   and no `data`. `gh` is `ChunkEdits.genHash` (0 = unknown).
3. Readiness. A chunk is ready when its generation result and the `ce` entry of its current
   subscription have both arrived, in either order. On readiness: apply the edit set to the generated
   array, `editRev = rev`, then apply queued live changes with `rev > editRev` in arrival order (each
   sets `editRev`). Only then may it be meshed or stood on.
   A `ce` entry with the current nonce for a chunk that is already ready is the answer to `chunks.full`
   (rule 6): replace the whole block array with the decoded one and set `editRev = rev`.
4. Live change `b`: for each `x, y, z, id, rev`: no record for the chunk: ignore. Record not ready:
   queue. `rev <= editRev`: ignore. `rev > editRev + 1`: a change was missed, resync the chunk (rule 7).
   Else write the cell and set `editRev = rev`.
5. Every write of cells that does not come from the generator (an edit set, a full array, a live
   change, a prediction, a `rej`) goes through one function, `ClientVoxels.write(chunk, i, id)`, which
   sets `chunk.hasEmit = true` when `T_EMITS[id]` (the lighting pass only seeds emitters in chunks whose
   `hasEmit` is set; without this a torch placed in a chunk with no generated emitter is dark after a
   rejoin and for every other player) and calls `onCellChange(x, y, z, old, id)`, on which `World` marks
   the chunk and the neighbours within light reach dirty exactly as today's `setBlock` does. Replacing
   a whole array recomputes `hasEmit` by scanning it.
6. Generation check. If `gh !== 0` and it differs from the hash of the client's own generation, the
   client queues the chunk in `chunks.full`. The host answers only for chunks it holds as ready sim
   chunks (never generating on request), at most 8 per second per connection, with a `ce` entry of
   `enc 1` holding its full array, the current nonce and `gh = 0`. A request it does not serve is
   ignored; the client repeats it every 5 s while the mismatch stands and the chunk is within
   `cfg.simRadius + 1` chunks of the player (where the host must have it), and whenever a `gh` for it
   arrives. When the host first generates a chunk that already has subscribers it sends `gh`.
7. Resync of one chunk: clear its predictions, give the record a new nonce, mark it not ready, start
   generation again and queue it in `chunks.sub` (no `unsub`). Also done by a timer: a record whose `ce`
   has not arrived 15 s after its sub was sent is subscribed again with a new nonce. This is the safety
   net for any subscription the host ignored (out of range, below).

Subscription, host side (`ChunkService`)

- Within one `chunks` message `unsub` is applied before `sub`, then `full`.
- `viewMax` is the host's (`SimHost`'s `opt.viewMax`, the number `welcome.cfg` carries), handed to the
  service's constructor (3.7); the `Sim` does not hold it.
- A `sub` is accepted when `dim` is the player's realm and the chunk is within `viewMax + 4` chunks
  (Chebyshev) of the chunk of the stored position; otherwise it is ignored. Accepting records
  `subs[key] = n` (replacing an older nonce, and making the chunk "wanted" again even if its `ce` was
  already sent) and queues the chunk, nearest to the player first.
- Per tick and connection the host starts at most 64 `EditStore.load` calls (never more than 256 in
  flight). A loaded chunk whose subscription still has the same nonce becomes sendable.
- Sending is paced by bytes: in each flush, sendable chunks go out nearest first as one `ce` message
  until `CE_BYTES` (32 KB; 256 KB on local transports) are used, and only while `conn.buffered` is under
  128 KB. The rest wait in the host's queue, as references, not as bytes in the socket: the backlog of a
  large base therefore cannot trip the 4 MB rule (6.3) and cannot sit in front of `hurt`, `tp` or `st`.
  The chunks around the player go first, so the loading screen clears long before the horizon arrives.
- The entry is encoded when it is sent, and the connection joins the chunk's subscriber set in that same
  flush. Changes before it are inside `rev`; changes after it arrive as `b`. The encoded string is cached
  on the `ChunkEdits` per `rev` and reused for every subscriber.
- Once per second the host drops subscriptions more than `viewMax + 6` chunks from the stored position.
  A client keeps records within its view + 3 (`World.unloadFar`), and clamps its view to `cfg.viewMax`,
  so this only removes what the client has dropped or is about to; it is what bounds a connection to
  `(2 * (viewMax + 6) + 1)^2` subscriptions (1,369 at 12) without trusting its `unsub` messages.

Predicted edits

- Break: when `Interact` reports the block broken, `client/blocks.ts` writes air (and the other half of
  a door), plays burst 1 and the break sound, records `predicted[cell] = seq`, sends
  `edit {k: 0, id: <the id it broke>}`. Drops, flags, block entities, cascades and gate collapse come
  from the host.
- Place: the target cell is computed as in `Game.place` (replaceable target, else the face neighbour).
  The client checks what it can (`T_REPLACE`, its own body, bodies it sees, support, height), writes
  the block, queues the internal op `_held {n: 1}` under the same `seq`, sends `edit {k: 1, id}`.
- Door item: `edit {k: 2}` with the lower cell and the door id chosen from the view direction; both
  cells predicted. Door toggle: `use`, both cells predicted.
- Everything else (gate kits, altars, beds, berries, crates, chests, stations, forges) is not predicted.
- Every predicted `seq` gets exactly one answer: the `b` of the accepted change (which clears the
  prediction of that cell) or a `rej`. A `rej` with cells writes the true ids and drops the predictions
  of that `seq`; a `rej` with no cells resyncs every chunk that holds a prediction of that `seq` (rule 7).

Host validation of `edit`. If the player is not active and alive, or `y` is outside `1..BUILD_MAX`, or
the cell is not in a ready sim chunk (the host has no array to read the truth from), or the message was
over its rate cap: `rej {seq, cells: []}`. Otherwise all of the following must hold, else `rej` with the
true ids of the touched cells:

- Reach: distance from the stored eye position to the nearest point of the cell is at most `reach(p) + 1.5`.
- Break: the cell holds `id`; `hard >= 0` or creative; and the dig budget covers it.
  Dig budget. Time is not measured between the arrival of `dig` and of `edit`: one stalled segment
  delivers both together and would refuse an honest break. Instead `p.digCredit` (seconds) grows by `dt`
  on every step while the player is active, up to `DIG_SURPLUS + need(p.dig)`, where
  `need(d) = max(0, 0.8 * d.bt - 0.1)` and `need(null) = 0`. `d.bt` is the smallest
  `breakTimeMin(id, p)` seen while that dig was set: evaluated at `dig on`, after every op that changes
  the held stack, and at the `edit`. `breakTimeMin` is `rules.breakTime` with the body taken as grounded
  and out of water: the client integrates progress tick by tick while its flags change (a hop at the
  end of a dig, a head dipping under water), and the host's copy of those flags is up to 50 ms old, so
  the host holds the player only to the fastest time those flags allow. An `edit` is accepted when
  `digCredit >= need`, with `bt` from `p.dig` if it names this cell and from `breakTimeMin` now if it
  does not; then `digCredit -= need` and `p.dig = null`. Over any stretch of play the break time a
  client can spend is the time that passed plus `DIG_SURPLUS`. A `dig` held back by up to
  `DIG_SURPLUS + 0.2 * bt + 0.1` seconds costs nothing. What this gives up: a modified client can skip
  the airborne (2.5 x) and underwater (4 x) penalties.
  Then `actions.breakBlock`.
- Place: the held item's `block === id`; the cell is replaceable; adjacency: the cell holds a replaceable
  block that is neither air nor liquid, or one of its six neighbours holds a block that is not
  replaceable (today the ray hit implies this; without it a refused placement followed by an accepted
  one on top of it leaves a block hanging in the air); today's `Game.place` rules for support and for
  creatures; and, for a solid block, no body of `realm.players` overlaps the cell, in whatever state
  that player is: the placer's own box shrunk by 0.05 on every side (the shrink of 4.5 step 4, so an
  accepted block can never fail the placer's next move), every other box by 0.1. Then `setBlock`,
  consume one unless creative, guest-bed registration, `place:<key>` flag.
- Door: today's `placeDoor` rules.

`use` is validated the same way (active, ready sim chunk, reach, the cell holds `id`) and answered with
`rej` on refusal. A door toggle is not tested against bodies, as today; a player it closes on is
embedded and walks out (4.5).

Two players, one block: messages are processed in arrival order. The second `edit` finds a different id
in the cell and is refused with the truth.

Other players learn of a change only through `b`. The acting client also receives the `b` for its own
edit; it is idempotent.

### 4.8 Resync

- Position: any `tp`. With `load` the client reloads its surroundings before moving again.
- One chunk: rule 7 of 4.7 (new nonce, regenerate, subscribe again), or `chunks.full`.
- Inventory and container: every `st` is a full replacement of what it carries.
- Everything: reconnect. The client sends `hello` again; `welcome` resets every mirror; the client
  clears `World`, `EntityStore`, pending ops, predictions and subscriptions and loads as on first join.

---

## 5. Inventory and container ops

### 5.1 State and addressing

```ts
// src/sim/invops.ts
export type SlotRef = [c: 0 | 1 | 2 | 3 | 4 | 5, i: number];
//  c = 0 inv.slots (0..35)   1 inv.armor (0..2)   2 inv.acc (0..4)   3 inv.craft (0..8)
//  c = 4 the open container: chest 0..26; forge 0 ore, 1 fuel, 2 output
//  c = 5 inv.trash (0): a stack put there replaces what lay there, which is gone; what lies there can be taken back
export interface OpState {
  inv: Inventory; stats: PlayerStats;
  /** The open chest or forge. Sim: resolved from `window`'s cell for this op (5.2), null if it is gone. Client: `view.box`. */
  box: { kind: 'chest' | 'forge'; s: Slot[]; level?: number } | null;
  window: { mode: 'station' | 'chest' | 'forge' | 'shop'; station?: string; npc?: string;
            sold: { id: number; it: Item; price: number }[] } | null;   // null = plain inventory, 2 x 2 grid, station 'hand'
}
export interface OpCtx {
  seq: number;                   // the op's sequence number (names the `sold` entry a sale creates)
  rnd(): number;                 // mulberry32(hashInt(rngSeed, seq, 40503, 0)): identical on both sides
  flags: ReadonlySet<string>;
  drop(it: Item): void;          // sim: actions.dropItem at the player. client: nothing (the drop arrives as fx)
  flag(f: string): void;         // sim: Sim.addFlag. client: nothing
}
export type OpResult = { ok: true; snd?: string; msg?: string } | { ok: false; snd?: string; msg?: string };
export function applyOp(s: OpState, op: InvOp, ctx: OpCtx): OpResult;
```

`applyOp` never throws on bad input; a refused op changes nothing and returns `ok: false`. `e` (expect)
is the item key the client saw in the addressed slot (`''` = empty); the sim refuses an op whose `e`
does not match, so an op never acts on a stack the player did not see. Everything `applyOp` can change
is replicated in `st` (5.3): the inventory, attributes and points, the open container, the `sold` list.

### 5.2 The ops

Each row replaces the named code and must behave exactly like it.

| `o` | Fields | Replaces (today) | Notes |
| --- | --- | --- | --- |
| `sel` | `i` | hotbar digits and wheel in `Game.tick`; the result of `onDigStart` | `inv.sel = i`, 0..8. Coalesced on the client (`pendingSel`, 5.3): at most one per movement send, and always in front of an action |
| `click` | `v`, `r`, `e` | `Windows.down` without shift on any slot but the craft output | empty cursor: take the stack, or `ceil(n / 2)` when `r`, `n > 1` and the slot is not the forge output. Loaded cursor: `place(v, r)` |
| `place` | `v`, `one` | `Windows.place` reached by dragging: left-drag released on another slot (`one: false`), each slot crossed in a right-drag (`one: true`) | includes `accepts`, single-item rule for armour and trinkets, swap |
| `gather` | none | `Windows.gather` (second click of a double-click; detected by the client) | pack, then the open chest; partial stacks first |
| `quick` | `v`, `e` | `Windows.quickMove` | with a shop open and `v` in the pack: `sell` (the 2.5 s confirmation for precious items stays in the window; only the confirming click sends the op). Chest, forge (`smeltable` / fuel), armour swap, trinket equip, hotbar and pack, container to pack |
| `out` | `all` | `Windows.takeOutput` | modifier rolled with `ctx.rnd`; `craft:<key>` through `ctx.flag` |
| `lay` | `r` | left click in the recipe book (`fillGrid`) | `r` indexes `RECIPES`; the recipe's station must be `hand` or the open station |
| `book` | `r`, `max` | `Windows.craftFromBook` | `max` is 1 or 64 |
| `hotkey` | `v`, `i`, `e` | `Windows.hotkey` | |
| `dropSlot` | `v`, `all`, `e` | `Windows.dropHover` on a slot | |
| `dropCur` | none | `Windows.dropCursor(false)` (click outside the panel; Q with a loaded cursor) | |
| `dropHeld` | `all` | Q in the world (`Game.tick`) | |
| `sort` | `w` | `Windows.sortRange` | `w = 0`: `inv.slots` 9..36. `w = 1`: chest 0..27. The name key of the ordering is `rules.sortCompare`, a code-unit comparison of the item names (`a < b ? -1 : a > b ? 1 : 0`), not today's `localeCompare`, whose order depends on the locale of the machine it runs on and so could differ between a browser and the server |
| `takeAll` | none | `Windows.takeAll` | |
| `stash` | none | `Windows.stashMatching` | |
| `buy` | `k`, `bulk` | `Windows.buy` | price and currency come from `goods(npc, flags)`, never from the message |
| `buyBack` | `id` | `Windows.buyBack` | `id` names an entry of `window.sold` (the `seq` of the sale), not a position: positions shift when the list drops its oldest entry |
| `spend` | `a` | `PlayerStats.spend` | attributes and points are in `InvWire`, so a replayed `spend` starts from the acknowledged values |
| `pick` | `id` | `Game.pickBlock` | the creative branch needs `modes.creative` |
| `tidy` | none | the `returnGrid` and `dropCursor(true)` that `Windows.show('guide')` runs when it covers another window | grid and cursor back to the pack; `window` and `sold` stay |
| `close` | none | `Windows.close`: `returnGrid`, `dropCursor(true)` | then sets `window = null`, clears `sold`, leaves `realm.viewers` |

Internal ops, used only for prediction and never sent as `op`: `_held {n}` (`inv.consumeHeld(n)`, queued
under the `seq` of an `edit` place or door, a gate-kit `item`, a summoning `use`) and `_slot {i, n}`
(one consumable used by `item`, one arrow spent by `fire`).

Opening and closing

- Opening is not an op. Inventory (E) and Guide (G) are client-only. A station opens on the client at
  once and sends `use`; the sim sets `window = {mode: 'station', station, x, y, z}` when it processes it,
  which is before any later op because the stream is ordered. A `rej` for that `use` closes the
  station window again. Chest, forge and shop open when `open` arrives. `st {box: null}` closes
  whichever of the four is open.
- The Guide over another window. Today `Windows.show('guide')` closes the window under it
  (`close(true)`: grid and cursor go back to the pack) and remembers it for Back. If that close were
  sent as op `close`, the sim would forget the station, chest, forge or shop, and Back would reopen a
  window the sim no longer has: every op in it would be refused. So: opening the Guide from a station,
  chest, forge or shop window sends `tidy` (grid and cursor back to the pack, nothing else); the sim's
  `window` and the shop's `sold` list stay. Back (`leaveGuide`) shows the remembered window again from
  the client's still-current view of it and sends nothing. If `st {box: null}` arrives while the Guide
  is up, the client forgets the remembered window and Back leads to the plain inventory. Leaving the
  Guide any other way (Esc, G with nothing to go back to) sends `close`.
- Windows end on the sim, not only on the client. `window` names a container by cell. Before every op
  that touches `[4, i]`, the 3 x 3 grid or a station recipe, and once per second for every open window,
  the sim resolves it again: the cell is in a ready sim chunk; the block there still has the matching
  `use`; for a chest or forge `realm.getEnt(x, y, z)` exists and has that kind; the player's eye is
  within `reach + 2` of the cell (a shop: the townsperson `mob` is alive and within 7 blocks). If any
  of that fails the sim closes the window as op `close` does, sends `st {box: null}`, and refuses the op.
- Who is a viewer. A player is in `realm.viewers` under the key `x,y,z` of its window's cell from the
  moment the sim sets a station, chest or forge `window` until it clears it. `sim/actions.ts` puts it
  there (`useBlock`) and takes it out (`invOp` on `close`, and wherever it ends a window itself);
  `closeViewers` and the sender of `st.box` read the map.
- A container never goes away under a viewer. Any non-silent `setBlock` on a cell, `removeEnt`, and
  `actions.breakBlock` before it spills the contents, first call `realm.closeViewers(x, y, z)`, which
  closes the window of every player in `realm.viewers` for that cell and sends each `st {box: null}`.
  The spilled stacks are therefore the only copies. Removing a townsperson closes the shops open on it.

### 5.3 Reconcile rule

Client state

- `base`: plain data from the last `st`: `base.inv` (an `InvWire`) and `base.box` (a `BoxWire` or null).
  Everything `applyOp` can change is in it: slots, cursor, grid, selection, coins, attributes and points
  (in `InvWire`), container slots, and a shop's `sold` list.
- `pending`: ops sent and not acknowledged, in `seq` order.
- `view`: the live objects the game reads. `view.inv` is `game.inv`; `view.stats` is `game.stats`;
  `view.box` is the client's object for the open container, created when an `st.box` arrives for a cell
  that is not the open one and kept until the window closes: for a chest `{kind: 'chest', x, y, z, s: Slot[27]}`
  (the window is shown with `{chest: view.box.s}`), for a forge
  `{kind: 'forge', x, y, z, data: {s: Slot[3], burn, burnMax, prog, need, level, rev}}` (the shape
  `Windows` reads today, shown with `{forge: view.box}`), for a shop `{kind: 'shop', npc, sold}`.
- `pendingSel`: a hotbar selection made locally and not yet sent (below), or null.

```
local action:  seq = ++nextSeq; pending.push(op); r = applyOp(view, op, ctx(seq)); send; play r.snd / toast r.msg
st arrives:    if st.inv present:  base.inv = st.inv
               if 'box' in st:     base.box = st.box
               drop every pending op with seq <= st.ack
               assignWire(view.inv, base.inv); view.stats.attr / points = base.inv.attr / pts
               assignBox(view.box, base.box)
               for op of pending: applyOp(view, op, ctx(op.seq))            // refusals are silent here
               if (pendingSel !== null) view.inv.sel = pendingSel
               view.inv.touch(); if forge: view.box.data.rev++; stats.recompute(view.inv)
```

- `assignWire(inv, wire)` lives in `sim/inventory.ts`. It copies `s`, `a`, `c`, `g` element by element
  into the existing `inv.slots`, `inv.armor`, `inv.acc` and `inv.craft` arrays and sets `cursor`, `sel`
  and `coins`, with no consolidation. It is not `Inventory.load`: `load` replaces the arrays and moves
  the craft grid and the cursor into the pack (it exists for save files written with a window open),
  which here would empty the grid and the cursor on every snapshot taken mid-craft. `load` is used only
  for `PlayerRecord`.
- Identity. `Windows` captures the arrays themselves when it builds a window (`inv.slots`, `inv.armor`,
  `inv.acc`, `inv.craft`, the chest's `Slot[]`, the forge's `data.s`), and the HUD holds `game.inv`.
  Reconcile therefore never assigns a new array or a new `view.box` for the same cell: `assignBox`
  writes element by element into `view.box.s` (or `view.box.data.s`), copies the forge numbers, and
  rebuilds `sold` in place. Bumping `data.rev` is what makes `Windows.refresh` redraw a forge.
- What `applyOp` changes outside `base` (hp through `spend` on Vitality) is display only on the client
  and is overwritten by the next snapshot header.
- The host sends `st` in the same tick it advanced `ackSeq`, even when nothing changed (`{t: 'st', ack}`),
  so a refused op is corrected within one round trip.
- A container snapshot goes to every viewer in the tick it changed, each with that viewer's own `ack`.
- An acknowledged `close` takes the box from the client's base, so an `st` whose `ack` covers a `close` carries
  the box of any window open on the host after it, even one whose contents are the same as last sent (D36 (i)).
- Hotbar selection. Digits and the wheel change `view.inv.sel` at once and set `pendingSel`; no op is
  sent yet (a spinning wheel would otherwise send 60 ops a second). `pendingSel` is flushed as one `sel`
  op by `session.act` in front of any action (4.5), in front of any other op, and otherwise with the
  next scheduled movement send. So the sim always knows the held item before it judges an action.
- Sold entries are named by `id`, the `seq` of the `quick` op that sold them, which is the same on both
  sides and stable under replay; the list keeps the newest 8.
- On reconnect: `pending = []`, `nextSeq = 0`, `pendingSel = null`.

---

## 6. Timing, interest, bandwidth, CPU

### 6.1 Order inside one step

`SimHost` runs, per step: `drainInboxes()`, then `sim.step()` if `sim.running()` else `sim.prepare()`,
then `flush()`.

`drainInboxes`: connections in join order; each connection's queued messages in arrival order; each is
rate-checked, validated (4.1) and applied at once inside its own `try / catch` (`sim.handle`,
`sim.handleMove`, or the chunk service for `chunks`). Messages of a connection that is no longer bound
to its player are discarded (4.2).

`Sim.step()`:

1. `tick++`.
2. Chunks: `chunks.poll(...)` (3.5); integrate at most 2 finished chunks (the rest wait); once per
   second per realm `SimChunks.update`.
3. Arrivals: every loading player whose client has said `ready` and whose sim chunks within 3 chunks
   are ready (under a manual clock: all its wanted sim chunks, 10.1): `land()` if `arriving >= 0`, the bed check if
   `pendingBed`, the return check if `retCheck` (9), then the position check of 4.5, then a `tp` and the
   player is active.
4. Players, join order, all realms. For every player: stall detection (`tick - lastMoveTick`), the
   linger countdown, parking. For active players only: credits (`actCredit`, `useCredit`, `digCredit`),
   `recallT`, `fullT`, `stats.sync(inv)`, `stats.tick(dt, inv, sprinting)`, hazards (every 0.5 s), void
   rule, portal timer, `deathAt` clearing, the embedded timeout; once per second, re-validation of an
   open window (5.2).
5. Realms 0, 1, 2 whose `players` list is not empty, each: `mobs.tick` (AI, movement, touch damage,
   despawn, then one spawn attempt per active player every 0.35 s), `proj.tick`, `drops.tick`, block
   ticks every 0.25 s (forges and nests in sim chunks within 3 chunks of a player; 24 random ticks per
   player), `fluids.tick`.
6. Shared: `events.tick`, `npcs.tick`, `quests.tick`, `clock += dt / DAY_LENGTH`; once per second: sleep
   check, boss scaling and hold, realm suspension check.
7. Mark replication: `invDirty` -> `st`, `statsDirty` -> `stats` (through `Sink.send`).

This is the order of today's `Game.tick` with "the player" widened to all players.

`Sim.prepare()` is steps 2 and 3 alone. `tick`, the clock, creatures, credits and timers do not move.
`sim.running()` is always true on a server. In solo it is true only while a local player is active, so
the world stands still behind every loading screen (join, dimension crossing, respawn far away), which
is what today's `Game.tick` does by returning while `!ready`, and it is one of the three things the
determinism promise of 10.1 rests on.

`flush`: per connection: queued state messages, `b` and `gh`, `fx`, the paced `ce`, then the snapshot on
its tick: the five calls of 3.7, in that order. Between steps, never inside one: `host.save()` when a save is due (8.1).

Clock drivers. Real: a timer loop that accumulates `env.now()` deltas and runs at most 5 steps per
wake (today's cap in `runFrame`); if it falls further behind it drops the backlog and logs. Manual:
steps only on `step {n}` / `stepManual(n)`. The server uses real and never pauses; it stops the timer
when no player is online or lingering and nothing is `unsaved`, and starts it on the next `hello`.
Solo uses real and honours `pause`.

### 6.2 Per realm and shared

| Per realm | Shared by the world |
| --- | --- |
| sim chunks and edit maps, block entities, creatures, bosses, projectiles, drops, fluids queue, block ticks, gates of that realm | clock, PRNG, flags, quest index, world event (Overworld), homes and townsfolk (Overworld), world spawn, gate registry, summons list, credits owed to absent players |

A realm whose `players` list is empty (nobody online or lingering there) holds no creatures,
projectiles, drops or sim chunks and is not ticked. Forges catch up when their chunk is next ticked (`d.at` replay, up to 900 s, as today).

### 6.3 Cadence and backpressure

| What | Rate |
| --- | --- |
| Sim step | 60 Hz |
| Snapshot per connection | 20 Hz, staggered over 3 ticks |
| `fx`, `b`, `st`, other state | the tick they happen |
| `ce` (edit sets) | paced: at most `CE_BYTES` per connection per tick, nearest chunks first (4.7) |
| Movement from each client | 20 Hz, plus edges, plus one in front of every action (4.5) |
| Chunk subscription messages from each client | at most 10 Hz |
| Drop and projectile interest update | 10 Hz |
| `where` | 1 Hz |
| `time` | every 5 s and on jumps |
| `rtt` probe | every 2 s |
| Forge progress to viewers | 5 Hz |

Backpressure (server only), in the order it bites: above 128 KB of `conn.buffered` no `ce` is sent
(they wait in the host's queue, 4.7); above 256 KB that connection's snapshot is skipped this round;
above 4 MB the connection is closed with `slow`. Edit sets are the only bulk data and they are never
in the buffer in bulk, so `slow` means a link that cannot carry the live streams, not a big base: a
reconnect is then a fair answer.

### 6.4 Interest sets

| Data | A connection receives it when |
| --- | --- |
| Other players (snapshot) | same realm, online, within `PLAYER_R` horizontally, not loading (stalled ones stay, flagged `away`) |
| Creatures (snapshot) | same realm, enter within `MOB_R`, leave beyond `MOB_R_OUT`; bosses within 160; own minions always |
| Drops (`da` / `dd`) | same realm, enter within `DROP_R`, leave beyond `DROP_R_OUT`; owned drops only for the owner |
| Projectiles (`ps` / `pe`) | same realm; a per-connection known set. `ps` at the spawn if within `PROJ_R` of it, else when the 10 Hz sweep first finds the player within `PROJ_R` of the live projectile; `pe` to every connection that knows it. The sweep is 600 projectiles x 8 connections of distance tests, 10 times a second |
| Block changes (`b`) | subscribed to the chunk |
| Container (`st.box`) | viewing it |
| fx | by scope |
| Roster, chat, flags, quest, time, event, `where` | always |

### 6.5 Bandwidth per client, 8 players

A snapshot is `26 + 14 x (other players in range) + 11 x (creatures in range) + 24 per boss` bytes, 20
times a second. The creature count is what moves it, and its ceilings come from 7.2 and 7.5:

| Case | Creatures in range | Snapshot | Per second |
| --- | --- | --- | --- |
| Typical: own surroundings | 40 | 564 B | 11.3 kB/s |
| Boss fight, all 8 together (hostile cap 2 x 4.5, passive 41, fish 6, adds 7, minions 8, the boss) | about 75 | 973 B | 19.5 kB/s |
| Raid, all 8 together, no boss (hostile cap (14 + 8) x 4.5 = 99, event creatures up to 29 + difficulty above it, passive 41, fish 6, townsfolk, minions) | about 160 to 200 | 1,884 to 2,324 B | 37.7 to 46.5 kB/s |
| Hard bound: the whole pool of 320 inside `MOB_R` of one player | 320 | 3,644 B | 72.9 kB/s |

| Stream | Typical | Worst (raid row) |
| --- | --- | --- |
| Snapshot | 11.3 kB/s | 38 to 47 kB/s |
| `fx` (hits, sounds, projectiles, drops) | 0.5 to 2 kB/s | 4 to 6 kB/s (spiral 46 projectiles/s, beam 22/s, about 65 B each) |
| `st`: a full `InvWire` (54 slots, attributes; 0.6 to 1.1 kB) after every acknowledged action that changes the pack | 0 while walking or fighting with a sword; 1 to 2 kB/s while mining with pickups | 2.7 to 5 kB/s while placing blocks at the held-button cadence (4.5 per second) or firing a bow |
| `b` and other state | under 0.5 kB/s | 1 kB/s |
| Frame and TCP/IP overhead (about 46 B per packet, 25 to 60 packets/s) | 1.2 to 2.8 kB/s | 2.8 kB/s |
| Down, total | about 15 to 18 kB/s | about 50 to 62 kB/s |
| Up: movement 36 B x 20 Hz (up to 60 Hz on action ticks) + ops | about 2 kB/s with overhead | about 4 kB/s |

Server upstream for 8 clients: about 130 kB/s typical, 400 to 500 kB/s in the raid row (3.2 to 4 Mbit/s),
and 0.7 MB/s at the hard bound. `st` is sent whole on purpose: it costs a building player a few kB/s,
well inside this budget, and it keeps the reconcile rule and resync (4.8) to one case.

Join cost: 600 to 960 chunk subscriptions at view 12; an untouched world answers with about 16 bytes
per chunk (under 16 kB in total); a heavily built base adds 4 base64 characters per edited cell, paced
at `CE_BYTES` per tick behind the 128 KB send-buffer limit (4.7), nearest chunks first. A base with one
million edited cells is 4 MB: about 16 s on a 2 Mbit/s link, during which the player is already playing.

These figures are estimates for sizing. The soak (stage 6) records bytes per stream (snapshot, `fx`,
`st`, `b`, `ce`, other) per connection, and its thresholds are set from those measurements.

### 6.6 CPU and memory budget

Measured for this document (Node 22.18, Apple Silicon, `vite build --ssr` bundle of `src/world/gen`):
Overworld 1.85 ms per chunk, Hollows 0.48 ms, Skyrift 0.25 ms. Assume up to twice that on the Spark
until measured there.

Budget per step on the server with 8 players (16.67 ms available; target mean 5 ms, p99 10 ms):

| Phase | Budget (ms) | Notes |
| --- | --- | --- |
| Inbox decode and apply | 0.4 | 8 x 20 moves/s plus actions |
| Chunk integration | 1.0 | at most 2 chunks per step, edit map applied, heightmaps built |
| Players | 0.2 | |
| Creatures (up to 320) | 2.0 | target selection staggered over 15 ticks |
| Projectiles (up to 600) | 0.8 | one terrain ray and one mob test per projectile |
| Drops (up to 480) | 0.3 | |
| Blocks, fluids, events, townsfolk, quests | 0.3 | |
| Snapshots (2.7 connections per step on average) | 0.4 | about 0.15 ms each |
| fx and state JSON | 0.4 | |
| Total | 5.8 | |

Not on the tick thread: terrain generation (worker pool on the server), file writes. Region
serialisation runs on the tick thread between steps, at most one region per step.

Memory: a sim chunk is 66 KB (blocks, biomes, two heightmaps). 8 players apart: 968 chunks at
`SIM_RADIUS` (64 MB), at most 1,800 with the `SIM_KEEP` ring (119 MB). An edit-map entry costs about
40 bytes in a `Map`. Soak target: RSS under 600 MB, and growth over the last 10 minutes under 5%.

Measurements an implementer must take and record in `docs/multiplayer/MEASUREMENTS.md`:

1. Stage 0: `game.prof` worst values (`world`, `tick`, `render`) over the scripted 20 s flight at view 12,
   on the current build.
2. Every later stage: the same numbers; the sum may not rise by more than 1.0 ms.
3. `SimHost.stats`: per-phase timers (the rows above) as p50 / p95 / p99 / max over the last 3,600 steps,
   printed by `/tickstats` and written by the soak.
4. Stage 4: generation ms per chunk per dimension on the Spark; steps skipped by the real clock.
5. Stage 6: the soak table (section 11).

---

## 7. Co-op rules (exact numbers)

### 7.1 Targeting

- Each creature has `tp: SimPlayer | null`. It is re-chosen every 15 ticks (`(tick + m.id) % 15 === 0`),
  and at once when the creature is hurt by a player.
- Candidates: `realm.targets()` (active, alive, not `modes.hidden`; so never a loading, stalled or
  lingering player) within the archetype's aggro distance (today's `d.aggro ?? 16` or `18`).
- Choice: the nearest in 3D. The current target is kept unless a candidate is closer than 0.75 of its
  distance, or it stopped being a candidate (it stays one out to 1.5 x aggro).
- A creature hurt by player X targets X for 4 s. Passive creatures flee from X.
- Every `dx, dy, dz, dist, d3` in `MobSim.tick` and `bossTick` is taken to `m.tp`. With `tp === null`
  a creature runs its wander branch.
- Despawn uses the distance to the nearest player in `realm.players` (same thresholds: 110, or 56
  after 40 s with the random roll), so creatures around a stalled or lingering player stay.
- Touch damage and boss area checks (slam radius, charge and burrow overlap, contact) test every target
  within 4 blocks of the creature, not only `m.tp`. A slam hits each player once.
- Hostile projectiles test every target of the realm near their segment. Projectiles fired by
  players never hit players. There is no player-versus-player damage.
- Minions belong to `m.owner` (a record id): they follow and defend the owner, count against the
  owner's `d.minions`, idle in place while the owner is stalled or lingering, and vanish when the owner
  dies, leaves the realm or is parked.
- Townsfolk face the player who is trading with them (`m.talk`).

### 7.2 Spawning

Every 0.35 s each active, alive player `p` of a realm gets one attempt of today's `trySpawn`, centred
on `p`, with these changes:

- `near = 1 + 0.5 x (other active players within 48 blocks of p)`.
- Hostile cap = `(a boss within 96 blocks ? 2 : 14 + pressure x 8) x near`, counted over hostile
  non-boss creatures within 110 blocks of `p`. Passive cap = `9 x near`, fish cap = 6, same radius.
  (Alone, this is today's rule: every creature is within 110 blocks of the only player.)
- Realm caps: 160 hostile, 120 passive; pool 320.
- The spawn cell must be at least 20 blocks from every player.
- Light tests use 7.8. Safe zones, biome, time, flag and event rules are unchanged.

### 7.3 Combat

Cadence is a budget, not an interval. The client paces itself with its own `atkCd` and `useCd`, exactly
as today, and sends each swing or shot when it makes it. Arrival times are not swing times: jitter
moves each message by tens of milliseconds and a stalled segment delivers several at once, so an
interval measured on arrival refuses honest swings. The sim keeps two credits per player, in seconds:

- `actCredit` grows by `dt` per step while the player is active, capped at `ACT_SURPLUS + cost`, where
  `cost` is the cooldown the next action would set: `1 / attackRate(p)` for melee, ranged and magic with
  the held weapon, 0.6 for a summon (today's `atkCd = 0.6`). An `atk` or `fire` is accepted when
  `actCredit >= cost`; then `actCredit -= cost`.
- `useCredit` works the same way for consumables with `cost = 0.35` (today's `useCd`).
- On arrival (`travel.ts arrive`) each credit is raised to its cap, as the client's timers start at 0 (D36 (e)).

A steady stream at the weapon's rate keeps the credit level; messages may bunch by up to `ACT_SURPLUS`
(0.5 s) without loss; over any stretch the number of accepted swings is what the weapon's rate allows
plus that surplus. Because a swing costs its own cooldown, switching weapons gains nothing.

Melee (`atk`): the client plays the swing at once. The sim accepts when the credit covers it; the
creature is active and not a townsperson or minion; and the distance from the stored eye position
(fresh: 4.5, forced send) to the creature's nearest hit volume (box, boss head, serpent segments:
`mobDist` of `sim/mobhit.ts`, the boxes the ray test hits, unpadded) is at
most `weaponReach + d.reach x 0.5 + 1.0 + v x (p.rtt / 2 + 0.15)`, with `v = min(20, max(speed of the creature, def.speed))`.
Then crit and damage are rolled with `sim.rnd` by today's formula,
`mobs.hurt(m, dmg, d.x, d.z, knock, crit, p)`, fx `h` to the attacker, `exhaustion += 0.03`.
A refused attack sends nothing: the client showed a swing that missed.

Head volume. `rayHitMobs` places a boss's head with the eased yaw `ry`, as `MobSystem.rayHit` does today.
The sim keeps `ry` on `Mob` and eases it in `MobSim.tick` with today's rates (and snaps it where
`boss.ts` does); the client's `MobView` eases its own `ry` from the replicated yaw. Each side tests the
head where that side has it: the client where the player sees it, the sim where its projectiles are.
The lag term of the reach test covers the difference.

Ranged, magic, summon (`fire`): the same credit; ranged needs an arrow (`findTagged('arrow')`, one
consumed), magic and summon need mana. A refused `fire` still advances `ackSeq`, so the `st` that
follows restores the predicted arrow. Origin: the client's `o` if within 2 blocks of the stored eye
position, else the stored one. The projectile is spawned and then advanced by `min(p.rtt / 2, 0.15)`
seconds in `STEP` increments with full hit testing. The shooter draws a local ghost projectile on the
click and replaces it with the real one when the `ps` carrying its `cseq` arrives (the ghost is removed
after 0.5 s if none does).

Damage to players: `hurtPlayer(p, ...)` is today's code per player (dodge, armour, thorns, knockback
resistance, death), and does nothing to a player that is not active. The client applies knockback on
`hurt`. The sim adds 2 blocks to `speedBudget`.

### 7.4 Loot, coins, experience

Everything here is keyed by record id. A slot is a session handle that is handed to the next player who
joins once its owner is parked; a share recorded under a slot would be paid to a stranger.

- `m.hitBy: Map<record id, damage>` (minion damage and thorns count for the owner).
- Eligible on death: every id in `hitBy`; for a boss also every participant (7.9) and every active
  player within 64 blocks of the boss or its altar.
- Each eligible player gets, rolled separately with that player's luck: full experience
  (`gainXp`), a coin roll (into their purse, with the floater), and a roll of the drop table. Items
  spawn as drops owned by that player (`Drop.owner = id`), visible to and collectable by that player
  only, living 300 s. Boss loot appears at the owner (or at `owner.safe`, by today's mid-air rule).
- An eligible id that is in `sim.players` but not active (lingering, stalled, parked, loading) gets
  experience and coins on its `SimPlayer` and the items in its `mail`.
- An eligible id that is not in `sim.players` (parked and evicted) gets
  `shared.owed[id] = {xp, coins, items}`, added to what is already there. It sits in the world record,
  so it is saved in the same commit as the `boss:n` flag, and `join` pays it out (experience through
  `gainXp`, coins to the purse, items to `mail`). The sim never loads a player record by itself.
  The luck used for such a share is 0.
- Owned drops of a player who is parked go to `mail` (36 stacks at most). `mail` is delivered into the
  inventory whenever there is room, with the normal pickup line.
- Block drops, thrown items and container spills are shared: first player in reach with room.
- A creature that dies without player damage drops nothing (as the sun-burn path today).
- Chest and crate loot tables are rolled once, by whoever opens or breaks them first, and are shared;
  the coins go to that player.
- Drop pool: 480.

### 7.5 World events

Overworld only. `events.tick` runs while the Overworld has an online player; when it empties, a
running event ends as lost. Dusk and dawn rolls are unchanged. With `n` = players in the Overworld
when the event starts: goal = today's goal `x (1 + 0.5 x (n - 1))`, rounded; live event creatures cap =
`8 + difficulty + 3 x (n - 1)`. Each wave is centred on a random active Overworld player. On a win
every online player in the Overworld receives the full reward (coins, experience, tokens).

### 7.6 Journal and codex

- One shared `quest` index. A step is done when: its flag is set (flags are shared); or, for `craft:`
  steps, today's relaxations hold for any online player; or, for `have` steps, any one online player
  holds the amount (not summed) or `had:<key>` is set; or, for `level` steps, any online player has the level.
- Completion: `had:<key>`, toast and sound to everyone, `gainXp(15 + index x 6)` for every online player.
- The tracker's count and compass line are computed per client from its own inventory and position.
- There is no codex in the code today. What a codex would read (`craft:`, `mine:`, `place:`, `smelt:`,
  `had:`, `boss:`, `dim:`, `npc:`, `event:` flags) is the shared flag set; the recipe-book tabs already
  unlock from it (`Windows.bookTabs`).

### 7.7 Townsfolk

Homes are shared and Overworld only. `met(n)`: flag needs read shared flags; a coin need is met when
any online player carries that many. Move-in checks run only for homes in ready sim chunks.
A resident's body exists exactly while its home's chunk is a ready sim chunk: it is spawned beside the
bed (`standSpot`, which then reads real blocks) when the chunk becomes ready, as today's
`world.ready(h.x, h.z)` test does, and it is removed (fx `md` 0) when that chunk is released. Today's
second condition, a player within 90 blocks, is dropped: the simulation radius (5 chunks, at most 95
blocks) already says the same, and a body kept in a chunk that is no longer simulated would stand
frozen there. Shops are per player: the `sold` list lives in that player's `window`. Stock is
unlimited, as today.

### 7.8 Light without lighting

The sim has no light arrays. Four rules read light today (`mobs.ts:356`, `:398`, `:411`, `:416`). They
read it through `realm.light` (`LightSource`, 3.1), whose stage 2 implementation is these two functions.
In stage 1 `realm.light` still returns the client's real light, so the extraction changes nothing; the
differences in the table below appear at stage 2 and are listed in `MEASUREMENTS.md` when they do.

- `skyApprox(x, y, z)`: over columns within Manhattan distance 8 of `(x, z)`, the best of
  `15 - distance` among columns whose `sky` height (highest opaque block) is below `y`; 0 if none.
- `blockLightApprox(x, y, z)`: over cells within a cube of radius 8, the best of
  `max(light r, g, b) - Manhattan distance` among emitting blocks; 0 if none. Occlusion is ignored.

| Rule (today, in `mobs.ts`) | With the approximation | What changes |
| --- | --- | --- |
| Cave spawns need sky light <= 3 | `skyApprox <= 3` | Walls no longer shade: a sealed room within 8 blocks of open sky counts as lit, so fewer cave spawns inside and beside surface buildings. Cells 9 to 11 blocks from daylight count as dark (real light 4 to 6), so cave spawns begin slightly nearer to cave mouths. |
| Day spawns need sky light >= 11 | `skyApprox >= 11` | Passive creatures can appear under overhangs up to 4 blocks deep even behind a wall. |
| Hostile spawns need block light <= 6 | `blockLightApprox <= 6` | A torch suppresses spawns through walls and floors (8 blocks for a full-strength emitter). Leaves and water no longer dim light. |
| Shades burn at sky light >= 14 by day | `skyApprox >= 14` and `dayAmount(clock, dim) > 0.75` | One block in from an opening still burns, as now. Leaves are not opaque, so shades now burn under a canopy of any depth (today two or more leaf layers protect them). |

The sun-burn test is evaluated every 15 ticks per shade (staggered by id) and its result kept in
between; the damage itself still runs every tick. The stagger is a change to `sim/mobs.ts`, which no lane
of stage 2 owns: it arrives with stage 5 (lane A). Until then `realm.light.sky` is asked for every shade
under a daylit sky on every tick, and `ApproxLight.sky` has to be cheap enough for that (D30 (h)). Housing checks read block definitions (`b.light`),
not light values, and are unchanged.

### 7.9 Bosses, realm lifetime, disconnects

Connection states of a player

```
           hello                ready + sim chunks            no move for 1.5 s
 absent ---------> loading ------------------------> active <==================> stalled
                     ^                                 |          a move             |
                     |                                 | socket closed               | 30 s after the last move the
                     | hello: resume, same SimPlayer   v                             v host closes the socket (`idle`)
                     +--------------------------- lingering (LINGER = 30 s, counted from the last move)
                     |                                 | grace over, or `bye`
                     +--------------------------- parked ---- record durable ----> evicted (absent)
```

- Stalled. Movement is client-owned, so a link that goes silent without closing leaves a body standing
  where it was, and the socket is not known to be dead for seconds. The movement stream is the liveness
  signal instead: a client that is not loading sends `move` 20 times a second whatever it is doing. An
  online, loaded player from whom no `move` has arrived for `STALL_AFTER` (90 ticks, 1.5 s) is `stalled`:
  out of `targets()`, cannot be hurt, no hazards, no hunger. It stays in other players' snapshots with
  flag bit 14 `away`. The next `move` ends it. Thirty seconds after the last move the host closes the
  connection with `idle` and the player is parked at once. Players on local transports never stall.
  A browser tab that is hidden stops its frame loop and therefore stalls; the client reconnects by
  itself when the tab is shown again. (Cost: 1.5 s of silence makes a player safe. Between friends that
  is the better error than a boss killing a frozen body.)
- Lingering (`leave(p, 'drop')`, the socket closed): `online = false`,
  `lingerT = max(0, LINGER - seconds since the last move)`. The player stays in `realm.players` and in
  boss participant sets, leaves snapshots and `targets()`, cannot be hurt; its windows close as by op
  `close`. The slot is kept.
- Parked (grace over, `idle`, or `bye`): removed from `realm.players`; own minions removed; owned drops
  to `mail`; slot freed; `deps.requestSave()`. The `SimPlayer` stays in `sim.players` while `unsaved`,
  and is evicted by the `committed(batch, true)` that makes it durable. Nothing is ever loaded from
  storage for an id that is still in memory, so a quick rejoin cannot read a stale file.
- `hello` for an id in `sim.players` calls `resume`: the same `SimPlayer`, `loading = true`, a new `tp`.
  From lingering it keeps its slot and everything it was part of. From parked it gets a new slot and
  re-enters its realm. Either way the position is checked before activation (4.5).

Bosses

- One live boss per realm (today's `activeBoss()` rule, per realm).
- Summoning consumes the offering, appends `{n, item, by: p.id, dim, altar}` to `shared.summons`, and
  calls `deps.requestSave()`: a full commit (8.1), so the player record without the offering and the
  world record with the entry are written together or not at all.
- Participants (`b.parts: Set<record id>`): the summoner, every active player within 32 blocks at the
  summon, everyone who damages the boss or is damaged by it. A participant stops being one by leaving
  while connected: `bye`, or leaving the realm (a portal, or a death followed by a respawn elsewhere).
  A participant that is parked stays in the set (for its share of the loot, 7.4).
- Valid target: a participant that is active, alive, not hidden and within 80 blocks of the altar.
- Scaling, checked once per second: `n` = the number of active alive players of the realm who are within
  64 blocks of the boss or have damaged it in the last 20 s (`b.hitAt: Map<record id, tick>`), at least 1.
  Distance alone is not enough: valid targets reach out to 80 blocks from the altar and the weakest bow
  carries about 80 blocks (34 blocks/s against gravity 14; better bows further), so archers standing at
  65 blocks would fight a solo boss.
  `maxHp = round(def.hp x (1 + 0.6 x (n - 1)))`, keeping `hp / maxHp`. A rise applies at once; a fall
  applies after `n` has been lower for 10 s. `dmgMul = 1.4 x (1 + 0.1 x (n - 1))`. Attack cooldowns
  (`P.cd`) are divided by `1 + 0.08 x (n - 1)`.
- Target: chosen when an attack is selected: the nearest valid target with probability 0.6, else a
  random other valid target.
- With no valid target the boss holds still (no movement, no attack selection).
  While it holds and at least one participant in its realm is stalled, lingering or loading, it waits
  for them: up to the 30 s of the grace plus their loading, 90 s at most. A fighter whose link drops
  therefore finds the boss where it was. If a participant it is waiting for is parked, the boss notes
  `b.lost = true`; `b.lost` is cleared whenever there is a valid target again.
  When it has had no valid target for 10 s and nobody to wait for, it withdraws (today's "withdraws"
  toast, event adds removed, projectiles cleared).
- Refund rule ("interrupted summoning"): a withdrawal, or the removal of a boss by realm suspension, is
  interrupted if at that moment a participant is stalled or lingering, or `b.lost` is set: that is,
  if the fight is ending because a connection was lost, not because one was ever lost. Then the
  offering goes back to the summoner: into the inventory if that player is active, else into `mail` if
  it is in memory, else into `shared.owed`. Not interrupted, so no refund: a party that wipes or walks
  away while connected; a participant whose link dropped and came back and who later dies; a fight that
  the others carried on, and then lost, after one of them was parked. At host start every entry of
  `shared.summons` is refunded into `shared.owed[by]` and the list is cleared, in one commit.
- Loot of a kill made while a participant is not active: 7.4 (`mail`, or `shared.owed`).

Realm suspension: when `realm.players` is empty (nobody online or lingering there): bosses are removed
(refund rule), creatures, projectiles and drops are cleared (owned drops to `mail`), the fluids queue
is cleared, sim chunks are released. This is what `Game.travel` does to the realm it leaves today.

### 7.10 Sleep, death, beds, cheats

- Bed (`use` on a bed, Overworld): sets `p.bed`. By day: "Spawn point set." At night: refused with
  today's toast if a hostile is within 14 blocks or an event is active; otherwise `p.sleeping = true`.
  Sleeping ends when the player moves 0.3 blocks, is hurt, leaves, or morning comes.
- Night skip, checked on bed use and once per second: let S be the active, alive players in the
  Overworld (a stalled or lingering player neither blocks the night nor is needed for it). If S is not empty and all of S are sleeping: `clock = floor(clock) + 1.02`, each of S gets
  `dawn` for 180 s, banner "Morning" to the Overworld. While only some sleep, a toast names who rests
  and the count. Players in other realms neither block nor skip.
- Death: today's `onDeath` per player (15% of coins, `deathAt`, own minions removed, windows closed).
  The world does not pause. `respawn` runs `stats.respawn()` and `goHome`.
- `goHome(p)`: from another realm, travel to the Overworld first. With a bed: load sim chunks around
  it (`pendingBed`); when ready, the block must still have `use === 'bed'`, else `bed = null`, toast
  "Your bedroll is gone. Returned to the world spawn.", and the world-spawn arrival (`arriving = 0`).
- Breaking a bed block clears `bed` for every player in memory whose bed it was and toasts those online.
- Portal timer: `tickPortal` per active player on the stored position. It does not advance while the
  player has any window open: `p.window !== null || p.uiOpen` (today `this.win.open`, which includes
  the Inventory and the Guide; the sim learns of those two from bit 9 of the move flags).
- Cheats run in the sim (`cmd`). Allowed when the connection is local, or the host was started with
  `--cheats`. They act on the calling player; `time`, `flag`, `event`, `kill` act on the world.
- A number typed into a command must be finite and in its range (a position inside `XZ_MAX` and the body's
  `BODY_Y_MIN..BODY_Y_MAX`, a `give` count a whole number from 1, a realm, boss or tier that exists); otherwise the
  command changes nothing and answers with its usage, or takes the default it had (D36 (k)).
- Flight. `fly` grants flight or takes it back: `modes.fly = body.flying = !body.flying`. `creative`
  toggles `modes.creative`, sets `modes.fly = false` and `body.flying = modes.creative`. The host's
  `body.flying` is overwritten by the next accepted move, so what lasts is `modes`; the client's body
  follows from `stats` (4.3). `modes.fly` is saved with the record like the other modes.
- Chat: `Enter` or `T` opens the line. Text starting with `/` is sent as `cmd`.
- Pings and friends: there is no map in the game today. Pings and friends are shown as world markers
  (HUD tags projected like floaters) and as compass pips; `where` and `pg` carry what a map would need.

---

## 8. Save formats and migration

### 8.1 On disk (server)

```
<data>/
  world.json                      WorldRecord, JSON
  players/<id>.json               PlayerRecord, JSON
  chunks/<dim>/r.<rx>.<rz>.bin    region: 32 x 32 chunks, rx = cx >> 5, rz = cz >> 5
  backups/<YYYYMMDD-HHMMSS>/      world.json, players/, chunks/ as they were
  commit.json                     present only while a commit is being applied
  server.lock                     pid of the running server
```

Region file

```
0      4   "PCR1"
4      4   u32 entry count
8      4   u32 L = byte length of the entries
12     L   entries
12+L   4   u32 CRC-32 of bytes [0, 12+L)
entry: lx u8 (0..31), lz u8, enc u8, pal u16, rev u32, dataLen u32, data[dataLen], entsLen u32, ents[entsLen] (UTF-8 JSON array of BlockEnt)
```

Only chunks with `rev > 0` or stored entities are written. Regions are held in memory while any of
their chunks is subscribed, a sim chunk or `unsaved`, and for 5 minutes after.
`DiskStorage.open()` lists `chunks/<dim>/` once and keeps the set of region names that exist (a commit
that creates a region adds its name). `loadChunk` for a chunk whose region is not in that set returns
null at once, with no file access and no cache entry: most of the world was never edited, and
subscriptions to it must cost nothing.

Commit (one at a time; `Storage.commit`):

1. Write every changed file as `<name>.tmp` and fsync it (whole region files, player files, `world.json`).
2. Write `commit.json.tmp` listing the names, fsync, rename to `commit.json`.
3. Rename each `.tmp` over its target.
4. Delete `commit.json`.

Start-up: take `server.lock` (refuse if a live pid holds it). If `commit.json` exists, finish step 3
for every listed `.tmp` that still exists, then delete it. Otherwise delete stray `.tmp` files.
A crash before step 2 leaves the previous save intact; after step 2 the new save is completed at the
next start. Together with the three rules of 3.6 (only full commits, memory wins until durable, a
failed commit is retaken whole) items can neither vanish nor duplicate across a crash, a failed write
or a quick rejoin. The journal makes one commit atomic; the rules make sure a commit always holds both
ends of every transfer.

When saves happen. There is one entry point, `SimHost.save()`, and it always commits everything that
is dirty. `requestSave()` asks for one soon; requests are coalesced and a save starts at most once per
second, between steps. Saves are requested:

- every `--save-interval` seconds (default 60) if anything is dirty;
- by a summon (the offering leaving a pack and the `summons` entry are then written together);
- when a player is parked (`bye`, end of the grace period, `idle`);
- when the last player has left and every grace period is over;
- on `SIGINT` / `SIGTERM`, after clients got `error shutdown`: `save()` directly, without the debounce.

`sim.takeDirty()` copies every dirty record at one instant and marks it `saving`. When the commit
resolves the host calls `sim.committed(batch, true)`: records not changed again since are durable, and
a parked player or a released `ChunkEdits` that was only waiting for this may now leave memory. When it
rejects: `sim.committed(batch, false)` marks them all dirty again and the next attempt takes them
afresh. A record that is `unsaved` is never evicted, so a `hello` or a chunk request during a slow or
failing commit is served from memory and can never read the older file.

Backups: before the first commit after start, then every `--backup-interval` seconds (default 1,800)
if anything was committed since the last one. Copy to `backups/.tmp-<stamp>/`, rename to
`backups/<stamp>/`, then bring the count down to `--backup-keep` (default 12): while some backup other than the
newest was taken within 10 minutes of the one before it, the oldest such goes, else the oldest backup goes. Steady
half-hour backups rotate oldest first; a restart's first-commit copy of the shutdown backup, or a crash loop under
`Restart=on-failure` (two backups every few seconds), uses up its own backups and leaves the history from before it
(a loop longer than 10 minutes costs one older backup per 10 minutes). Never during a commit.

Failure cases

| Case | Behaviour |
| --- | --- |
| Crash or power loss mid-write | The commit journal above. |
| `world.json` unreadable or `format` unknown | Refuse to start. Print the newest backup that parses and the command `--restore <stamp>` (which first moves the current files to `backups/pre-restore-<stamp>/`). Nothing is chosen automatically. |
| A player file unreadable | Rename it to `<id>.json.bad-<stamp>`. Use the newest backup copy that parses; if none, that player starts fresh. Log, and toast the player on join. |
| A region file with a bad magic or CRC | Rename it to `.bad-<stamp>`. Use the newest backup copy that validates; if none, the region counts as unedited. Log and announce in chat. |
| Disk full or I/O error during a commit | Steps 1 or 2 failed, so nothing was renamed: delete the `.tmp` files; `committed(batch, false)`. Toast "The server cannot save" to everyone every 60 s. Retry every 10 s. Nothing that is `unsaved` leaves memory meanwhile, so players who quit and return find their live record, not the old file; memory grows until the disk recovers, and the toast is the operator's warning. Backups are skipped while saves fail. On shutdown retry three times, then exit with a non-zero code. |
| Two servers on one folder | The second refuses (`server.lock`). |

CLI: `node dist/server/main.js --data <dir> [--port 8080] [--host 0.0.0.0] [--name <text>] [--seed <text>]`
`[--password <text>] [--cheats] [--max-players 8] [--view-max 12] [--save-interval 60]`
`[--backup-interval 1800] [--backup-keep 12] [--restore <stamp>]`. `npm start -- <flags>` builds, then runs it.
`--seed` and `--name` are used only when the folder holds no world.

### 8.2 In IndexedDB (solo)

Database `cairnlight`, version 2. `onupgradeneeded` creates the new stores and touches no data.

| Store | Key | Value |
| --- | --- | --- |
| `worlds` | `id` (keyPath) | `WorldRecord` plus `summary: { level }` for the title menu. A record without `format` is a legacy record. |
| `players` | `<worldId>\|<playerId>` | `PlayerRecord` |
| `edits` | `<worldId>\|<dim>\|<cx>\|<cz>` | `{ rev, pal, enc, data: Uint8Array, ents }` |
| `backup` | `<worldId>\|v1` | the legacy world record, verbatim |
| `chunks` | `<worldId>\|<dim>\|<cx>\|<cz>` | legacy full chunks; read, never written or deleted by this build |

`commit` is one transaction over `worlds`, `players` and `edits`, so it is atomic. A failed
transaction (quota, blocked) rejects with `StorageError('full' | 'io')`; the client shows today's
"Save failed. Your progress may not be kept." toast, at most once a minute. `deleteWorld` clears all
five stores for that id. The sim worker and the page both open the database; each closes its handle
on `versionchange`.

When solo saves. Today `Game.save()` issues every IndexedDB write synchronously inside the
`beforeunload` handler, and the browser finishes requests already issued, so closing the tab loses
nothing. In the new design the state lives in the sim worker, and a worker is torn down with its page:
a `save` message posted at unload may never be acted on. The solo host therefore keeps the unsaved
window short instead of relying on the unload:

- 3 s after any change to an inventory, a container, a block, a block entity, a flag or the quest
  index, `requestSave()` (position, clock and vitals alone do not start this timer);
- on `pause {on: true}` and on `save` (pause menu, tab hidden, window blur with a window open): at once;
- every 30 s regardless (today's interval), which also carries position and clock.

At `beforeunload` the page still sends `save`, and it asks the browser to confirm leaving
(`preventDefault`) in today's case (pointer locked mid-play) and also whenever `session.unsaved` is
true; the worker commits while the prompt is up. Not in `?quick` runs. What remains: closing a tab
without a prompt can lose up to 3 s of item and block changes and up to 30 s of walking, always as one
consistent older state, never a torn one. Stage 3 tests it (`closetab`); it is risk R12.

### 8.3 Versioning

`WorldRecord.format = 2` (3 for a world of generator version 2, 4 for version 3 on, D61), `PlayerRecord.v = 1`, region magic `PCR1`, database version 2, `PROTO = 1`.
A loader that meets a higher number throws `StorageError('version')`; nothing is rewritten.
Block-id palettes work as today: `world.palettes` gains a table when the block list changes; a chunk
record whose `pal` is not the last one is remapped on load (unknown keys become air) and marked dirty.

### 8.4 Legacy migration (saves of the current build)

In `IdbStorage.open()` for a world record without `format`:

1. Copy the record to `backup` under `<id>|v1` if that key is empty.
2. `splitLegacyWorld(record)` (pure, `sim/migrate.ts`) builds:
   - `SharedState`: `clock`, `flags`, `quest = data.quests`, `events`, `homes = data.npcs`,
     `worldSpawn` (or `findSpawn` when missing), `gates = []`, `summons = []`, `owed = {}`, `tick = 0`,
     a fresh `rnd`.
   - `PlayerRecord` with id `'local'`: `pos = data.player`, `dim`, `inv`, `stats`, `bed = data.spawn`,
     `deathAt`, `portalReturn`, `safe`, `arriving`, `pendingBed`, `mail = []`, default modes. `stats` is
     copied as it is: a save taken on the death screen has `hp <= 0`, and `Sim.join` turns that into
     `dead` (3.6), where today `Game` uses `deadOnLoad`.
   - `WorldRecord`: `format: 2`, `owner: 'local'`, `palettes = data.palettes`, `names = { local: ... }`.
     A record with `data === null` (never saved) yields a new world with no player record.
3. Write the world record and the player record in one transaction. If it fails, nothing changed and
   the legacy record still loads next time.

In `IdbStorage.loadChunk(dim, cx, cz)`:

4. If `edits` has the key, return it.
5. Else if `chunks` has the legacy key: `unrle` to 65,536 cells; remap ids through
   `palettes[record.p ?? 0]` to current ids; `genChunk(seed, dim, cx, cz)`; `diffLegacyChunk`:
   - every cell where saved differs from generated becomes an edit;
   - every generator entity cell that has no entity in the legacy list also becomes an edit (holding
     the saved id), so the generator-entity rule (3.2) cannot bring back a container the player removed;
   - the legacy entity list becomes the stored entities as it is;
   - more than 16,384 edits: store `enc 1` (the whole saved array) instead;
   - `rev = 1`.
   Write the `edits` record. The legacy `chunks` record stays. The conversion can be repeated safely.
6. Else return null.

Gates built before the migration are not in the registry; `portalReturn` still returns the owner to
them (after the return check of section 9), and `collapseGate` works from blocks, so nothing depends on
the registry for old gates.

---

## 9. Hard cases

**Joining late.** `hello` creates a `SimPlayer` at the shared world spawn with `arriving = 0` (the
world-spawn landing every new world uses today), an empty inventory, level 1. `welcome` carries the
current clock, flags, quest index, event and roster, so tiers already unlocked by the group are
unlocked for the newcomer. The client generates around its position and subscribes; edits of everything
built so far arrive as `ce`, nearest chunks first and paced (4.7), so a large base delays the horizon,
not the join. Until `ready`, `land()` and the position check have all happened the player is invisible
to creatures and cannot be hurt.

**Dropping and rejoining mid boss fight.** Whether the socket closes or the link just goes silent, the
player stops being a target within 1.5 s (stall rule) and then has a 30 s grace, counted from the last
movement message, untargetable and unhurt. The boss rescales (after 10 s) and continues against the
others; with nobody else to fight it holds still and waits for the absent participant, through the
grace and through the reloading that follows a `hello`. Rejoining inside the grace resumes the same
`SimPlayer` at the same place (checked for blocks built there meanwhile), still a participant, the boss
where it was. If the grace runs out with no valid target, the boss withdraws and the offering is
refunded (7.9). A player who comes back later is resumed from memory if still parked, else loaded from
storage, and stands where they left; loot they were owed is in `mail`, or was held for them in
`shared.owed` and is paid at that join. Shares are recorded by record id, so nobody who joined in the
meantime and inherited the slot can receive them. The client rebuilds its world view from scratch
either way.

**A link that goes silent without closing.** Nothing tells the server for seconds (TCP keeps trying).
The movement stream does: 1.5 s without a `move` and the body is `away`: no target, no damage. Without
this rule a boss kills the frozen body and nobody can refund a fight lost to a cable. After 6 s the
client gives up on the socket and reconnects; after 10 s the server's keepalive closes it; after 30 s
without a move the host closes it itself (`idle`). Each path ends in the same grace and the same resume.

**Two players breaking the same block.** Both predict air. The host processes the first `edit`: block
broken, drops spawned (shared), `b` to subscribers. The second `edit` names an id that is no longer
there and is refused with `rej` carrying air, which is what that client already shows. One set of drops.

**A chest broken, replaced or walked away from while open.** Before a container's block or entity goes
away, `closeViewers` closes every window on it and sends `st {box: null}`; only then are the contents
spilled, so the drops are the only copies. Every container op resolves the entity again from the cell
and checks kind, chunk and distance, so an op can never land on a forge that replaced a chest, on a
chest in a chunk the sim no longer holds, or from across the map.

**Two players in one chest.** Both hold the same `BoxWire` and both apply ops locally. The host applies
ops in arrival order to the single chest; each op is a slot command with an expect guard, so the loser
of a race (taking a stack that just left) is refused and changes nothing. After each change every
viewer gets `st.box` with its own `ack` and replays only its unacknowledged ops. Items are conserved
because only the host's sequence of `applyOp` calls is real.

**The server restarting mid session.** On `SIGTERM` clients get `error shutdown`, the host saves and
exits. Clients retry with backoff (0.5, 1, 2, 4, 8 s, then every 8 s). After restart: `commit.json` is
replayed if present, every `shared.summons` entry is moved into `shared.owed` for its summoner,
`hello` is accepted, `welcome.boot` differs so the client says so. Players are where the last save put
them (at most `--save-interval` old after a crash; exact after a clean stop). Creatures, drops in
flight and projectiles are gone, as after quitting solo today. After a `kill -9` the world is the last
full commit, whole: a summon is either in it (offering gone from the pack, entry in `summons`, refunded
at boot) or not in it (offering still in the pack, no entry, nothing to refund). There is no state in
which both the pack and the refund hold the offering, because no save ever writes one record alone.

**Two sockets, one player.** Two tabs with the same token, or a client that says `hello` twice: the
join lock (4.2) hands the pending load to the newest socket and closes the other, so one `SimPlayer`
exists per id. Messages still queued from a replaced socket are discarded.

**A client at 150 ms with jitter.** Its own movement, block edits and inventory are immediate
(client-owned or predicted). Other entities are drawn `delay` behind, and `delay` grows with measured
jitter up to 250 ms, so a late snapshot is absorbed instead of freezing motion. Melee is judged with a
reach widened by the creature's speed times half the round trip plus the interpolation delay.
Projectiles are started on the client at once and advanced on the host by half the round trip.
Nothing is judged by the spacing of two arrivals: digging and attacking draw on budgets that fill in
sim time (4.7, 7.3), so jitter and a stalled segment that delivers `dig`, `edit` and three swings at
once cost nothing, and every action is judged from the position sent just in front of it (4.5).
Corrections (`tp`) happen only when the speed or space check fails, and carry an id so stale movement
is discarded rather than fought.

**Building under your own feet.** Pillar-jumping (Space and the right button held, looking down) and
filling the cell you just stepped out of: the client's own check passes on the first tick the body has
cleared the cell. The `move` that `session.act` sends in front of the `edit` carries that very
position, so the host's overlap test sees the same thing and accepts. Both are in the `basic` bot
scenario and in the golden smoke.

**A body inside a block.** A wall built through the spot where a friend logged off, a door shut on
someone in the doorway, a gate raised over a player who is loading. Placement and gate checks test
every body of the realm, loading and lingering ones included, which prevents most of it. For the rest
(doors, landing platforms, anything that slips through) the movement check does not teleport an
embedded player back into the block for ever: it lets them walk out, and frees them itself after 3 s
(4.5 step 4). Every position the sim chooses is checked before the player turns active.

**A chunk edit arriving before the chunk is generated.** `ClientVoxels` keeps, per chunk, the `ce` entry
and any later `b` changes in a pending list until the generation result arrives; then it applies the
edit set, then the queued changes newer than its revision, and only then marks the chunk ready. The
reverse order (generation first) waits for `ce` the same way. Changes for chunks that are not
subscribed are ignored.

**A player whose bed was destroyed by someone else.** If the owner is online, breaking the bed clears
`bed` and toasts them. In every case `goHome` re-checks the block when the bed's sim chunk is loaded;
if it is not a bed the player goes to the world spawn with the message used today. `bed` in a saved
record is therefore only ever a hint.

**Two players travelling between realms at once.** Each crossing is per player: the player leaves realm
A's list, gets `tp {dim, load: true}`, and is placed by `land()` in a later step once the destination
sim chunks are ready. `land()` runs for one player at a time inside the step. Before searching for
footing it looks in `shared.gates` for a gate of that kind in the destination realm within 24 blocks of
the arrival column; so the second traveller through the same gate reuses the gate the first one's
`land()` built in the same or an earlier step. `portalReturn` is per player. Realm A is suspended only
if nobody is left in it.

**A gate that is no longer what the records say.** An arrival gate does not collapse when its frame is
mined in its own dimension (today's rule, `game.ts:416`), a friend can dismantle it, and a saved
`portalReturn` can point at a gate someone collapsed while its owner was offline. Records are hints;
blocks decide.

- Registry hit in `land()`: the entry is used only if all 14 frame cells still hold the frame block and
  the standing cell passes the same `free()` test the search uses. Otherwise the entry is deleted and
  `land()` goes on to its normal search and builds a gate.
- `Realm.setBlock` deletes a registry entry when it changes one of that gate's frame or sheet cells.
- `collapseGate` clears the matching `portalReturn[dim]` of every player in memory, not only of the one
  who broke the frame.
- A player sent to a `portalReturn` spot arrives with `retCheck`. Before activation: a portal block of
  that gate's kind must be within 2 blocks of the spot. If it is, the player stands there (subject to
  the position check). If not, `portalReturn[dim]` is deleted and the player arrives like a traveller
  without one: `arriving = dim`, the full `land()` (in the Overworld: a plain footing search at that
  column, no gate is built; the kit was returned when the gate went dark).
- Every gate and platform that `land()` writes is tested against the bodies of `realm.players` first;
  an occupied spot is skipped by the search.

---

## 10. Test harness and bots

### 10.1 `window.T`

`?quick=<seed>` builds: `LoopbackTransport`, a `SimHost` with `clock: 'manual'`, `IdbStorage` on world
id `quick-<seed>` (`&fresh` deletes it first), in the page's own thread. `&worker` uses the sim worker
with a manual clock instead. `?clone` deep-copies every loopback message. `&det` is the determinism
mode described below.
`?server=<ws url>&name=<name>[&password=<p>]` joins a server without the menu; `T` works there except
`T.step` and `T.sim` (the clock is the server's).

One frame under a manual clock. `Game.runFrame(dt)` accumulates `dt` as today and, for each whole
`STEP`: `session.pump()` (deliver every queued inbound message), the client tick, one host step
(`await host.stepManual(1)` on loopback; `step {n: 1}` and the awaited `stepped` on the worker),
`session.pump()` again. Nothing depends on a later frame to deliver a reply, so the harness works in a
hidden tab where `requestAnimationFrame` is throttled. `Game.paused` stops the tick and the step.
Under a manual clock `runFrame` is therefore asynchronous; a frame that starts while the previous one
is still awaiting its step does nothing. `T.frame()` is one such frame with `dt = STEP`, awaited, then
a yield to the event loop.

| Member | After the change |
| --- | --- |
| `T.game`, `T.B` | unchanged (`T.game.world.getBlock`, `T.game.player`, `T.game.inv`, `T.game.stats`, `T.game.flags` are the client mirrors) |
| `T.sim` | new; the in-thread `Sim` (undefined with `&worker`). White-box checks: `T.sim.realms[0].mobs.list`. |
| `T.run(ms)`, `T.until`, `T.key`, `T.click`, `T.grab`, `T.floor` | unchanged (`T.run` is paced by the wall clock, as today) |
| `T.loaded()` | same meaning; under a manual clock it calls `T.frame()` and tests after every frame, so it returns on the first frame in which the player is active and the view is meshed |
| `T.frame()` | new; exactly one frame as above |
| `T.step(n)` | new; `n` times `T.frame()`, with no wall-clock pacing. Returns a promise. Scripts that need determinism use this instead of `T.run`. |
| `T.cmd(c)` | now returns `Promise<string>`: sends `cmd`, then calls `T.frame()` until the `cmdr` with its id has been dispatched (one frame on loopback), and resolves with the reply |
| `T.showcase`, `T.orbit` | same behaviour, built on commands instead of reaching into the game: `god on`, `caps 0 0`, `time`, `fill x0 y0 z0 x1 y1 z1 <block>`, `clearmobs`, `spawnat <key> x y z yaw`, `freeze on` |

New commands for tests (cheat-gated like the others): `caps <hostile> <passive>`, `clearmobs`,
`freeze on|off` (creatures stop ticking), `fill` (a box of at most 32,768 cells, D56 (m)), `spawnat`, `god on|off`, `hash cx0 cz0 cx1 cz1`
(FNV-1a of each sim chunk's blocks, a box of at most 1,024 chunks, D58 (a)), `simhash` (hash of players, creatures, shared state), `tickstats`.

Determinism. Three things would let the wall clock into a manually stepped sim; each is closed.

1. Generation budget. Under a manual clock `InlineSource.poll` is called with `maxJobs = 2` and no time
   budget (3.5), so the chunks finished in a step do not depend on machine speed.
2. Storage. `stepManual` awaits every `EditStore.load` and player load issued so far before each step
   (3.7), so a chunk's edits arrive in the same step in every run.
3. Activation. In solo the world does not advance while no local player is active: the host calls
   `sim.prepare()` (chunks and arrivals only) instead of `sim.step()`, so `sim.tick` and the clock stand
   still during any loading screen, as the world does today (`Game.tick` returns while not ready).
   Under a manual clock the host activates a player only when every wanted sim chunk of its realm is
   ready, not just those within 3; and with `&det` the client sends `ready` only when its whole view is
   meshed (`world.counts().waiting === 0`). The first counted tick therefore starts from the
   same loaded world in every run, however long the page's mesh workers took.

The promise: with `?quick=<seed>&fresh&det` on loopback, two runs that `await T.loaded()` and then make
the same sequence of `T.key`, `T.click`, `T.step` and `T.cmd` calls report the same `sim.tick` and the
same `simhash` after every call, as long as the script keeps the player inside the area that was loaded
at the start (the client's own chunk workers still finish when they finish; far chunks do not enter
`simhash`, but a body walking into terrain its client has not generated yet would wait for it). The
sim's PRNG state is part of the world record.

### 10.2 Headless bots

A bot is the client without the view. `scripts/bot/bot.ts` reuses:

| Need | Shared module |
| --- | --- |
| Connection | `net/ws-client.ts` (Node 22 global `WebSocket`), `net/protocol.ts` |
| Snapshots, movement | `net/snapshot.ts` |
| Terrain for physics | `net/clientvoxels.ts` fed by `sim/genjob.ts` run inline, for the chunks within 2 of the bot (25 chunks, 1.6 MB); it subscribes to the same chunks and applies `ce` / `b` exactly as the browser does |
| Movement | `sim/body.ts PlayerBody` + `sim/physics.ts`, driven by a scripted `InputState` at 60 Hz |
| Inventory | `net/invsync.ts` (the reconcile core of 5.3) + `sim/invops.ts` |
| Rules | `sim/rules.ts` (`breakTime`, `reach`), `sim/mobhit.ts` (melee target from the latest snapshot) |

API: `connect(url, name, password?)`, `loaded()`, `goto(x, z)`, `look(yaw, pitch)`, `mine(x, y, z)`
(dig, wait `breakTime`, edit), `place(x, y, z, itemKey)`, `use(x, y, z)`, `attack(id)`, `fire(dir)`,
`pillar(n)` (jump and place under the feet `n` times, as a player holding Space and the right button),
`op(o)`, `cmd(text)`, `chunkHash(cx, cz)`, `drop()` (kill the socket), `silence(ms)` (stop reading and
writing without closing, as a dead link does), `raw(obj)` (send anything, for the `abuse` scenario),
plus counters: corrections received, `rej` received (with and without cells), snapshots, and bytes in
per stream (snapshot, `fx`, `st`, `b`, `ce`, other) and out. A bot sends its actions through the same
`session.act` rule as the browser (a `move` in front of each).

"Every bot sees the same world": the bots gather, then each computes `chunkHash` for the same 9 chunks
from its own `ClientVoxels`; the values must equal each other and the host's `/hash` for those chunks.

Node-side scripts run through `scripts/run.mjs` (Vite SSR bundle, then `node`). In-process tests may
skip sockets: `new SimHost(nodeEnv, new MemStorage(), new InlineSource(...))` with loopback connections.

---

## 11. Build order

Every stage ends with `npm run check` and `npm run build` passing and the game playable. "Smoke" means
`npm run smoke -- <name>`: a scenario in `scripts/smoke.mjs`, which imports `launch()` from the existing
`scripts/headless.mjs` (Vite dev server on a free port, installed Chrome through `playwright-core`) and
drives `window.T`.

### Stage 0. Baseline (one agent, no source changes under `src/`)

Owns: `scripts/smoke.mjs`, `scripts/run.mjs`, `scripts/golden/`, `scripts/fixtures/`, `package.json`
(scripts; devDependency `@types/node`), `docs/multiplayer/MEASUREMENTS.md`. `scripts/headless.mjs` is
used as it is.

- Smoke `golden` on the current build: fresh `?quick` world; give and gear; break and place blocks by
  simulated clicks; a pillar jump (hold Space and the right button looking down: the player must end at
  least 4 blocks higher) and a back-fill (walk out of a cell and place into it); craft through the
  window code; open a chest and move stacks; smelt; spawn and kill creatures; summon and kill boss 1;
  cross a gate and return; die and respawn; save, reload, compare.
  The game draws from `Math.random` in coin rolls, drops, modifiers, chest loot, crits and dodges, and
  the harness is paced by the wall clock, so two runs never agree on those. `scripts/golden/baseline.json`
  therefore holds only probes that no random draw can change: the block id at each probe cell, the
  flags the script must have set (`mine:`, `place:`, `craft:`, `smelt:`, `boss:1`, `dim:1`), the quest
  index reached by scripted steps, the keys and counts of items that were given or crafted without a
  modifier and never spent, the contents the script itself put into the chest, the forge output count,
  alive after respawn, and position and all of the above equal before and after the reload. Not in it:
  coins, experience, level, dropped loot, modifiers. The same file is the reference for every later
  stage, including the switch to the seeded PRNG in 1b; it is not recorded again.
- Legacy fixture: `scripts/fixtures/legacy-v1.json`, a dump of the `worlds` record and all `chunks`
  records of a world made by commit `8187558` with edits in all three dimensions, a filled chest, an
  unopened generator chest in an edited chunk, a forge mid-smelt, a bed, a housed townsperson and a
  gate pair; a second world record saved on the death screen (hp 0); plus a loader that writes them
  into a page's IndexedDB at version 1.
- Performance baseline (6.6, item 1).

Done when: `npm run smoke -- golden` passes twice in a row on `main`; the fixture loads in the current build.

### Stage 1. Extraction, one thread (one lane; steps in order, each committed green)

Owns: all of `src/`, `tsconfig.sim.json`, `scripts/lint-sim.mjs`.

- 1a. Pure moves: `sim/physics.ts`, `sim/body.ts` (split of `Player`), `sim/inventory.ts`, `sim/stats.ts`,
  `sim/fluids.ts`, `sim/rle.ts`, `sim/rules.ts`, `sim/clock.ts`, `sim/voxels.ts` (interfaces only),
  `sim/light.ts` (the `LightSource` interface only), `sim/genjob.ts`; `dev/validate.ts`; the sim
  tsconfig and lint.
- 1b. `Sim`, `Realm`, `SimPlayer`, `Sink`; every system of 2.3 moved; seeded PRNG; views split out
  (`render/mobView.ts`, `projView.ts`, `dropView.ts`, `client/fxplay.ts`, `client/entities.ts` filled
  each tick straight from the sim lists); `Game` constructs the `Sim` directly. In this stage the realm's
  voxel store is `client/worldstore.ts`, an adapter over the client `World` implementing `VoxelWrite`,
  `BlockEnts` and `LightSource` (the last by reading `World.getLight`, so spawning and sun-burn behave
  exactly as today and the golden holds; the approximations of 7.8 arrive in stage 2). Saves still use
  `SaveDB` in the legacy format, and there is one player; but no sim code may assume one player: it
  iterates `realm.players`, uses `m.tp`, and keys every per-player reference by record id (7.4).
- 1c. `sim/invops.ts`; `ui/windows.ts` and `Game` emit ops, applied synchronously.

Done when: smoke `golden` matches the baseline; `git grep -nE "from '\.\./(game|render|ui|audio|player)" src/sim` is empty;
`lint-sim` passes; the performance sum is within 1.0 ms of the baseline; saves made before the stage load after it.

### Stage 2. Separate stores, real protocol, still one thread

2.0 Contracts (one agent, first). Everything two lanes would otherwise both have to touch is settled here
and then frozen; for the rest of stage 2 these files change only through the integration agent.

- `net/protocol.ts`, `net/codec.ts`, `net/snapshot.ts`, `net/transport.ts`, `net/validate.ts`,
  `sim/storage.ts`, `sim/fx.ts`, `sim/chunksource.ts`, `client/session.ts` (dispatch registry, `act`,
  `pump`), and `scripts/tests/codec.test.ts` (round trips of snapshot, move, both edit encodings,
  base64) and `scripts/tests/validate.test.ts` (every message type: a valid sample passes, each field
  broken in turn fails, nothing throws).
- Replication hooks inside the entity sims, which lanes C and D only consume: in `sim/mobs.ts`,
  `sim/projectiles.ts`, `sim/drops.ts`: wire ids, `Proj.by` and `cseq`, `Drop.owner`,
  `MobSim.hurt(..., by)`, `ProjSim.fire(..., by, cseq)`, and the emit points of `ps`, `pe`, `da`, `dn`,
  `dd`, `md`, `mk`. As built (3.4): `ProjSim.fire(kind, x, y, z, dx, dy, dz, dmg, by, cseq = 0, speed?, style,
  knock, crit, lead = 0): Proj | null`, `psOf`, `PROJ_KEYS`, `ProjSim.byId`; `daOf`, `DropSim.byId`; and on
  `SimPlayer` the three fields the snapshot's player record needs and no lane owns (`swingSeq`, `usingItem`,
  `hurtTick`), and `modes.fly` with `flightAllowed(p)`, which the movement check asks (D28).
- `sim/rules.ts`: `breakTimeMin`, `freeSpot`; with them `bodyFree` (the shrunk box of 4.5 step 4, which
  `freeSpot`, the movement check and the placement check all ask) and `maxSpeed(stats, canFly)` (D20 (d)
  left it to its first caller, `movement.ts`, which cannot add to a frozen file).
- `client/api.ts`: the interfaces that cross lanes on the client. `DigHost` (`reach`, `breakTime`,
  `onBroken`, `onDigStart`, `onDigTick`: implemented by lane B's `client/blocks.ts`), `ActHost`
  (`primary`, `secondary`: lane D's `client/combat.ts`), `InvChannel` (`nextSeq()`, `send(op)`,
  `internal(seq, op)` for `_held` and `_slot`, `setSel(i)`: lane D's `client/invclient.ts`, called by
  lane B's predicted placement). `player/interact.ts` is changed here to take the two hosts
  (`tick(dt, input, dig, act, active)`) and is frozen with the rest. As built (3.8), five more crossings
  are settled there: `DigHost.onDig` (what `dig` reports; `Interact` alone knows it), `InvChannel.flushSel`,
  `EditHost` (lane B's predicted place, door and door toggle, called from lane D's `secondary`), `Bodies`
  and `Ghosts` (lane C's entity store, asked by lane B's placement and lane D's shot).
- The two host services of 3.7, which integration's `host.ts` composes and calls: lane A's `ChunkService`
  (`viewMax` as its third constructor argument, `flushLive`, `flushCe`) and lane C's `SnapService`
  (`flushState`, `flushFx`, `flushSnap`). The five flush calls interleave to the send order of 4.1 (D29).
- What a lane needs in a file that is not its own, found by walking each lane's deliverables (D30): on
  `SimPlayer` the state the movement check keeps between two moves (`moveOkTick`, `riseY`, `riseTick`,
  `airJumps`), started again by `sendTp` together with `fallPeak` and `embedded` (3.3, 4.5); `PlayerBody.jumps`,
  from which a client sets the `jumped` bit; `mobhit.ts mobDist` for the reach test of a melee blow (7.3); and
  on `Game` the mirrors `quest` and `event`, the two things the HUD and the tracker still read from the sim;
  `gates.ts gateHas`, which `Realm.setBlock` asks before it keeps an entry of the gate registry (3.2).
- Beside the two test files named above, `scripts/tests/hooks.test.ts` (the entity sims' events and wire ids,
  `InlineSource`, `MemStorage`, the three rules, what `sendTp` starts again, `PlayerBody.jumps`, `mobDist`,
  `gateHas`, a window closed from outside) and
  `scripts/tests/session.test.ts` (`pump`, `act`, `move`).
- A lane builds beside what runs: until integration, `Game` still constructs the `Sim` on `WorldStore`, and the
  tree must pass `npm run check` and both smokes after every lane. So a lane does not change a signature that
  a file outside its own list calls (`Realm`'s constructor and `RealmStore`, `SimDeps`, the functions of
  `sim/actions.ts` that `game.ts` calls, `EntityStore`'s `begin` / `end` / `sync` / `onFx` / `mobs` / `boss()`,
  `FxPlay.play` and `burst`, `Windows`' and `Hud`'s constructors); it adds the new path next to the old one,
  proves it with its tests, and integration switches the callers.

Lanes (parallel, disjoint files):

| Lane | Owns | Delivers |
| --- | --- | --- |
| A sim store and storage | `sim/voxels.ts`, `sim/light.ts`, `sim/migrate.ts`, `sim/realm.ts`, `sim/blocks.ts`, `storage/idb.ts`, `net/hostchunks.ts`, `scripts/tests/store.test.ts`, `scripts/tests/migrate.test.ts` | `SimChunks`, `EditStore` (`touch`, `unsaved`, release rule), generator-entity rule with promotion, viewers and `closeViewers`, light approximations, `IdbStorage` v2, legacy migration, chunk subscription service (nonces, range, pacing, cache) |
| B client world | `net/clientvoxels.ts`, `world/world.ts`, `world/worker.ts`, `world/pool.ts`, `client/blocks.ts`, `scripts/tests/clientvoxels.test.ts` | readiness rule, `editRev`, nonces, `write` (`hasEmit`, `onCellChange`), pending edits, predicted edits, `rej` and resync, generation hash check, re-subscribe timer |
| C entities | `net/hostsnap.ts`, `net/interest.ts`, `client/entities.ts`, `render/mobView.ts`, `render/projView.ts`, `render/dropView.ts`, `client/fxplay.ts`, `sim/movement.ts`, `scripts/tests/movement.test.ts`, `scripts/tests/snap.test.ts` | snapshot building, interest (projectile known-set included), interpolation, projectile and drop kinematics, fx playback, movement validation (embedded rule, liveness) |
| D inventory and UI | `net/invsync.ts`, `client/invclient.ts`, `client/combat.ts`, `ui/windows.ts`, `ui/hud.ts`, `ui/questView.ts`, `sim/actions.ts`, `sim/invops.ts`, `sim/inventory.ts`, `scripts/tests/invsync.test.ts`, `scripts/tests/actions.test.ts`, `scripts/tests/invops.test.ts` | reconcile (`assignWire`, identity, `pendingSel`), ops over messages, `tidy` and the Guide overlay, container re-resolution, dig and action credits, placement rules, HUD on mirrors |
| Integration (after A to D) | `game.ts`, `main.ts`, `dev.ts`, `net/host.ts`, `net/loopback.ts`, `sim/sim.ts`, `sim/player.ts`, `sim/travel.ts`, `sim/gates.ts`, `ui/menus.ts`, removal of `client/worldstore.ts` and `systems/` | `SimHost` (join lock, validation and `try / catch`, rate buckets (off on local transports, first exercised in stage 4), `requestSave`, `prepare`), loopback wiring, join / `tp` / `ready` flow with position checks, title menu on `IdbStorage` |

`clientvoxels.test.ts` must cover: either arrival order of generation and `ce`; a stale-nonce `ce`
dropped; unsub then sub of one chunk in one message; a `b` with a gap triggering resync; a torch in an
edit set, in a full array and in a live change each setting `hasEmit`; `rej` with and without cells.
`movement.test.ts` must cover: a stretch of time refilling the budget once, whether the move that ends it
is accepted or fails; a knock's 2 blocks surviving the cap; a rise judged from its base, and a new base on
a lower `y`, after 60 ticks, in liquid, in flight and after a `hurt`; a correction that leaves `embedded`
set; a fall broken by a jump in the air, with and without `d.extraJump`.

Done when: smoke `golden` passes with `?clone`; smoke `legacy` loads the fixture and finds its probes
(blocks in three dimensions, chest contents, the unopened chest still rolling loot, forge state, bed,
townsperson, gate, the dead world opening on the death screen) and the `backup` record; the client
imports `sim/sim.ts` nowhere but `main.ts` and `dev.ts`; all `scripts/tests` pass; performance within budget.

### Stage 3. Solo in a worker, manual clock

Owns: `src/sim-worker.ts`, `net/worker-client.ts`, `sim/clock.ts`, `dev.ts`, `main.ts`, pause and save
paths in `game.ts` and `ui/menus.ts`.

Done when: worlds from the title menu run on the worker transport; smoke `golden` passes with
`&worker`; pausing stops `sim.tick`; the world stands still on a loading screen; hiding the tab saves;
smoke `closetab` passes (place a block and move a stack into a chest, close the page 4 s later without
answering any prompt, reopen: both are there; and again closing after 1 s: the world loads and is
consistent, whichever side of the commit it landed on); the determinism test passes (`&det`, two runs,
same `simhash` after each of 20 scripted calls); client `prof.tick` is below the baseline's and the
performance sum is within budget.

### Stage 4. The Node server

| Lane | Owns | Delivers |
| --- | --- | --- |
| A shell | `server/main.ts`, `server/http.ts`, `server/wsserver.ts`, `net/ws-client.ts`, `sim/identity.ts`, `vite.server.config.ts`, `tsconfig.server.json`, `package.json`, join screen in `ui/menus.ts`, reconnect in `client/session.ts` | `npm start`, hello / identity / password, static serving, keepalive, frame size caps, socket generations, reconnect |
| B disk | `server/diskstorage.ts`, `server/region.ts`, `server/backup.ts`, `scripts/tests/disk.test.ts` | folder storage, journal, backups, restore, corruption handling, region directory listing |
| C generation pool | `server/nodepool.ts`, `server/genworker.ts` | `worker_threads` source |
| D bots | `scripts/bot/`, `scripts/scenarios/basic.ts`, `scripts/scenarios/abuse.ts`, `scripts/lagproxy.ts` | bot library; scenarios `basic` and `abuse` |

Done when: `npm start -- --data <tmp>` serves the client on one port; scenario `basic` (two bots join,
see each other in snapshots, mine, place, pillar-jump 6 blocks, back-fill, use one chest, equal
`chunkHash` on bots and host, zero `rej` and zero corrections) passes; scenario `abuse` passes (malformed
JSON of every message type, out-of-range and aliasing chunk coordinates, `chunks.full` for 16 far
chunks 12 times a second, 1,024 far `sub` entries 12 times a second, two sockets saying `hello` with one token in the same tick: the server stays
up, step p99 stays under 10 ms for a bystander bot, and one `SimPlayer` exists); `disk.test` passes,
including: kill the process at random points of 50 commits and reload each time with item counts
conserved, corrupt each file kind, fill a small tmpfs, rotate backups; smoke `golden` passes against
the server from a non-localhost address over plain http.

### Stage 5. Co-op rules

| Lane | Owns | Delivers |
| --- | --- | --- |
| A fighting | `sim/mobs.ts`, `sim/spawn.ts`, `sim/boss.ts`, `sim/projectiles.ts`, `sim/drops.ts`, `sim/loot.ts`, `sim/mobhit.ts` | 7.1 to 7.4, 7.9 boss rules (participants, scaling, hold, refund, `shared.owed`) |
| B world | `sim/events.ts`, `sim/npcs.ts`, `sim/quests.ts`, `sim/travel.ts`, `sim/gates.ts`, `sim/player.ts`, `sim/cheats.ts`, `net/host.ts` | 7.5 to 7.7, 7.10, gate registry with verification, stall, grace period, parking, eviction on `committed`, `idle` close, realm suspension |
| C social view | `render/playerView.ts`, `data/playerModel.ts`, `ui/chat.ts`, `ui/roster.ts`, `client/social.ts`, `ui/hud.ts` | bodies, name tags, chat, roster, pings, compass pips |
| D scenarios | `scripts/scenarios/*.ts` | one scenario per hard case of section 9, plus `boss`, `sleep`, `latejoin` |

Done when every scenario passes: `boss` (three bots, boss 1: `maxHp` is 924 with three near, and still
924 when two of them shoot from 70 blocks; each bot ends with its own heartroot), `rejoin`, `stall`
(a bot's link goes silent mid-fight: it takes no damage, the boss waits, and the offering comes back
when the grace ends), `lateloot` (a bot is parked and evicted before the boss dies; its share is in
`shared.owed` and is paid at its next join; a newcomer who took its slot gets nothing), `sameblock`,
`chest2` (two bots, 200 racing ops each, item totals conserved), `chestbreak` (one bot breaks a chest
another has open: the window closes, totals conserved), `embed` (a wall is built through a logged-off
bot and a door is shut on a standing one: each walks out with at most one `tp`), `travel2` (one gate at
the destination), `gatecut` (the arrival gate is mined out: the next traveller stands on solid ground),
`projjoin` (a bot walks into a spiral from 120 blocks out and has every projectile that hits it),
`bed`, `sleep`, `latejoin`, `restart`.

### Stage 6. Proof

Owns: `scripts/scenarios/soak.ts`, `docs/multiplayer/MEASUREMENTS.md`.

| Run | Pass |
| --- | --- |
| Soak: 8 bots, 30 min, each at a 12-chunk subscription view, wandering, mining, building (pillar jumps included), fighting; tick time, RSS and bytes per stream per connection sampled every 10 s to `out/soak.csv` | step p99 <= 10 ms, max <= 25 ms, no dropped backlog, RSS < 600 MB and flat (6.6), zero `tp` corrections, zero `rej` outside deliberate same-block races, equal world hashes at the end |
| The same through `lagproxy` at 150 ms +- 40 ms with random 250 to 400 ms stalls on 2% of segments | scenario `boss` completes; at most 1 correction and at most 1 `rej` per bot per minute; `sim.refused` shows no `atk`, `fire` or timing-refused `edit` for a bot that paces itself; equal world hashes |
| Restart: `SIGTERM` and `kill -9` in the middle of `boss`, the `kill -9` both 0.2 s and 5 s after the summon | bots reconnect by themselves; exactly one offering exists per summon afterwards (in a pack, in `mail` or in `shared.owed`); item totals conserved |
| Plain http from a non-localhost address, Chrome and Firefox | smoke `golden` passes; `git grep -nE "crypto\.subtle\|randomUUID\|navigator\.clipboard\|serviceWorker" src` is empty |
| Legacy fixture in the final build | smoke `legacy` passes |
| 60 fps | performance sum within 1.0 ms of the stage 0 baseline at view 12, solo and connected to the server with 7 bots nearby |

---

## 12. Risks not retired by reading

| # | Risk | Experiment that retires it |
| --- | --- | --- |
| R1 | Terrain may differ between JavaScript engines. Generation calls `Math.pow(ridge, 1.5)` (`climate.ts`), `Math.cos` / `Math.sin` (`structures.ts`, `stampTree`), and results are floored. A one-ulp difference moves a block. | `scripts/genhash.ts`: hash 4,096 chunks per dimension in Node on ARM64 Linux and, through a `?genhash` page, in Chrome, Firefox and Safari on x64 and ARM64. If any differ: replace `Math.pow(x, 1.5)` with `x * Math.sqrt(x)` and the trig calls with a table in `core/noise.ts`, and re-run. The `gh` check and `chunks.full` keep play correct meanwhile. |
| R2 | Step time on the Spark with 320 creatures and a boss's projectiles is estimated, not measured. | Stage 6 soak with per-phase timers. If creatures exceed 2 ms: stagger AI further; if projectiles exceed 0.8 ms: a uniform grid for projectile-versus-creature tests. |
| R3 | A legacy chunk saved under an older generator differs from today's terrain almost everywhere and converts to the dense form. Size and time are unknown for real saves. | Run `migrate.test` on the fixture and on any real save the owner can export: count dense conversions, bytes, ms per chunk. |
| R4 | `ws` inlined by Vite's SSR build (rolldown) must not try to load its optional native add-ons, and the `worker_threads` entry must resolve from `dist/server`. | First day of stage 4: build, copy `dist/` to the Spark, run with no `node_modules`. Set `WS_NO_BUFFER_UTIL=1` and `WS_NO_UTF_8_VALIDATE=1` before importing `ws`. Fallback if it will not bundle: a hand-written RFC 6455 endpoint on `node:http` (text and binary frames, ping/pong, no extensions), about 250 lines. |
| R5 | Whether boss fights are fair at 150 ms: the player sees wind-ups about 175 ms late and their dodge reaches the host 75 ms later. | A scripted dodging bot fights boss 1 at 0 ms and through `lagproxy`; damage taken at 150 ms should be under 1.5 times the 0 ms figure. If not: lengthen `windup` by `min(rtt / 2, 0.1)` for the targeted player's hit test only. |
| R6 | Main-thread cost of snapshot decode, interpolation, player bodies and (in solo) structured cloning of fx at 60 Hz. | Performance numbers at stages 2 and 3 against the baseline. |
| R7 | Pointer lock, module workers and Web Audio from a plain-http, non-localhost origin in each browser. | Stage 4 smoke over a LAN address in Chrome and Firefox; Safari by hand once. |
| R8 | IndexedDB upgrade to version 2 while another tab holds version 1 open, and two handles (page and worker) on one database. | Smoke with two tabs: the upgrade must complete or report "close the other tab". |
| R9 | `Map`-based edit maps and JSON saves under very large builds; garbage-collection pauses inside steps. | Soak variant with one bot placing 200,000 blocks; watch step p99, RSS and commit time. |
| R10 | Inline generation in the solo worker (121 chunks at a join or far teleport, about 225 ms of work) may lengthen steps. | Measure step p99 in the worker during `tp` far. If over 10 ms: lower the per-step generation budget, or move to nested workers where they exist. |
| R11 | Solo creatures are now drawn 4 ticks (67 ms) in the past; melee may feel later than today. Cannot be judged without a person. | Report the measured click-to-hit-mark time before and after; the owner decides whether `delay` on local transports should drop to 2. |
| R12 | Solo: the page can no longer write at unload (the state is in a worker that dies with it). The design bounds the loss to 3 s of item and block changes (8.2) but whether a `save` posted at `beforeunload` or on `visibilitychange` usually completes differs by browser. | Stage 3 smoke `closetab` in Chrome and Firefox: close 1 s, 4 s and 10 s after a change, with and without the tab having been hidden first; record what survived. If 3 s proves too long in practice, lower the debounce to 1 s (a solo commit is one small transaction). |
| R13 | The stall rule makes any player safe after 1.5 s without a movement message, which a hidden tab (or a deliberate one) produces. Accepted for a game among friends; whether it is abused, or trips on ordinary Wi-Fi hiccups mid-fight, is not knowable from the code. | Lag run with `silence(2000)` injected at random into a boss fight: the fight must still complete, and the log shows how often players went `away`. If hiccups under 3 s are common on the owner's network, raise `STALL_AFTER`. |
| R14 | The dig and action budgets replace exact timing. A modified client gains the airborne and underwater mining penalties and a burst of `ACT_SURPLUS`. The numbers (`DIG_SURPLUS` 1.0 s, `ACT_SURPLUS` 0.5 s) are chosen for 400 ms stalls, not measured. | Lag run counters: `rej` per bot and `sim.refused` on the host must be zero for bots that pace themselves; if not, raise the surplus that tripped. |

---

## 13. Deviations and why

D1. Decision 2 (pure tsconfig over `src/data`). `src/data/validate.ts` imports `../render/textures` and
`../systems/inventory`, so it cannot be in the pure program. Fix: move it to `src/dev/validate.ts`
(`main.ts` is its only importer). Also: `lib: ["ES2022"]` has no `console`, `performance` or timers, so
the sim gets time, logging and timers from the host (`SimDeps.log`, `HostEnv`). And the server and bots
need `@types/node`, which must not reach the sim: a third config, `tsconfig.server.json`. `npm run check`
runs three compilers and a lint.

D2. Decision 13 (harness steps "a local sim"). `dev.ts` reads state synchronously (`T.floor` loops over
`game.world.getBlock`; `showcase` writes `g.mobs.hostileCap`, `g.clock`, `w.setBlock`, `m.active`) and
`T.cmd` returns a string. None of that survives a worker boundary. Fix: a third transport, in-thread
loopback, is the default for `?quick`; `&worker` exercises the worker. `T.cmd` returns a promise;
`showcase` is rebuilt on commands; `T.sim` exposes the in-thread sim. The same loopback host serves
stage 1 to 2 and Node-side tests.

D3. Decision 11 ("entity snapshots binary, everything else JSON"). (a) The movement message is binary
too: it is the 20 Hz mirror of the snapshot. (b) Projectiles and drops are not in the snapshot. The
projectile pool is 600 and a `beam` fires every 0.045 s; as per-snapshot state that is up to 200 kB/s
per client. They are deterministic after launch, so they go as spawn and end events in `fx` and fly on
the client. (c) Edit-map payloads are base64 inside JSON.

D4. Decision 12 (record keyed by a hash of the browser token). In solo that would orphan the character
when `localStorage` is cleared, which today's saves survive. Fix: a local transport ignores the token
and uses `world.owner`. The hash is a pure-JS SHA-256 in the sim (`crypto.subtle` is absent on plain http).

D5. Decision 14 (temp-and-rename per file). Per-file atomicity can lose an item moved between a player
file and a region file when the process dies between the two renames. Fix: a small commit journal
(`commit.json`) makes one save atomic across files. In IndexedDB: the database version must rise to 2
(new stores), which an older build cannot open; legacy `chunks` records are kept, not deleted, after
conversion; one transaction per save.

D6. Requirement "terrain never goes over the wire" and decision 5. Two rare cases send a whole chunk
(`enc 1`): a legacy chunk that differs from today's generation in more than 16,384 cells, and a chunk
whose client generation hash disagrees with the host's (R1). Everything else is seed plus edits.

D7. Decision 6. Light is read in four sim rules, all in `mobs.ts`; the approximations and their
visible effects are in 7.8. They err toward fewer hostile spawns near lit and built areas. The sim reads
light through `LightSource`; in stage 1 that is still the client's real light, so the extraction stage
changes no behaviour and the approximation arrives, with its recorded differences, in stage 2.

D8. Decision 16, made precise where the code forced a choice: one boss per realm (as `activeBoss()`
today); refunds only when the fight is ending because a connection was lost (a participant is stalled
or lingering at that moment, or the boss was waiting for one whose grace ran out), or at host start; a
realm
with nobody in it is emptied, as `Game.travel` empties the one it leaves; chest and crate tables are
rolled once and shared (they are world objects, and `rollLoot` runs at open or break); a `have` step of
the guide is met by one player's inventory, not the sum; spawn caps are counted around each player
within the despawn distance so solo is unchanged.

D9. Decision 5 (generation "through a pool ... Web Workers in the browser"). The solo sim already lives
in a worker; nested workers are not available everywhere. Measured generation is 1.85 ms per Overworld
chunk, so the solo host generates inline inside a per-step budget. The server uses `worker_threads`.
In solo the page's own chunk workers still generate for meshing, so near terrain is generated twice
(about 20% more generation in total at view 12).

D10. Decision 15. New dev-time packages: `ws`, `@types/ws`, `@types/node`. (`playwright-core` is already
declared, and `scripts/headless.mjs` already launches Chrome with it; the smoke runner builds on that.)
Node 22 or newer is required (global `WebSocket` for bots, stable `worker_threads` ESM). R4 covers the
bundling unknown and its fallback.

D11. Owner's list mentions a codex and a map. Neither exists in the code. The shared flag set is what a
codex would show (7.6). Pings and friends appear in the world and on the compass (7.10); a map view is
not part of this milestone.

D12. Decision 1 (layout). Added beside the named folders: `src/client/` (session, mirrors, prediction),
`src/storage/` (IndexedDB), `src/dev/`, `scripts/` (bots, tests, smoke). `src/systems/` and
`src/entities/` are emptied by stage 2 and removed.

D13. Decision 16 ("a boss's health scales by 1 + 0.6 per extra player within 64 blocks"). The count by
distance alone is wrong for this game and is amended, not just refined. Evidence: valid boss targets
reach to 80 blocks from the altar (`boss.ts:65`, kept in 7.9), the weakest bow shoots 34 blocks/s
against gravity 14 (`items.ts:188`, `mobs.ts:699`: about 80 blocks of range, more for every tier), and
staff bolts carry 65. Seven of eight players can therefore fight from 65 to 80 blocks and the boss
keeps solo health, damage and cooldowns. Amended rule (7.9): `n` counts active players who are within
64 blocks of the boss or who damaged it in the last 20 s. Everyone the lead's rule counted is still
counted; solo and melee groups see no difference.

D14. Decisions 8 and 10 (the server validates dig time and the attack cooldown). Who decides is
unchanged. How is not what a literal reading gives: the gap between two arrivals on one TCP stream is
not the gap between the two actions (one stalled segment delivers `dig` and `edit`, or three swings,
together), and `breakTime` depends on body flags that change during a dig (`game.ts:349-350`,
integrated per tick at `interact.ts:92-94`). The checks are budgets that fill in sim time (4.7 dig
budget, 7.3 credits), and the dig is held to the fastest time the flags allow. Cost: a modified client
can skip the airborne and underwater mining penalties and bank `ACT_SURPLUS` of swings (R14).

D15. Decision 7 (movement about 20 times a second; an authoritative teleport when a check fails). Two
adjustments. The client also sends a `move` in front of every action, so that the action is judged from
the position it was made at; without it, placing a block under your own feet in a jump is always
refused (`interact.ts:104-107` retries the placement every tick, `game.ts:607` passes on the first tick
the body is clear, and the host's stored body is 1 to 3 ticks older). And a failed space check does not
teleport a body that is already inside a block: `clip` (`physics.ts:13-35`) lets the client walk out,
so the host must too, or the player is pulled back into the block on every move (4.5 step 4).

D16. Decision 14 (save on a timer, on shutdown and when the last player leaves). More triggers were
needed (a summon, a player parked, in solo a 3 s debounce after any world or inventory change), and
one restriction: every save is a full commit of everything dirty. A save of one record, which the
earlier draft used after a summon and at `bye`, writes one end of a transfer without the other and
duplicates or loses items at the next crash. Records stay in memory until the commit that holds them
has resolved. Solo no longer writes at unload from the page (the state is in a worker), which is the
reason for the debounce and for R12.

D17. Decision 17 (the server keeps the player record and what it was fighting across a reconnect).
Kept, and extended on both sides of the socket closing: a link can die without closing, so the movement
stream is the liveness signal and a silent player is `away` after 1.5 s (7.9); the grace period counts
from the last move; a boss waits for an absent participant instead of leashing after 10 s; and every
per-player reference inside the sim (damage shares, drop owners, participants) is a record id, never
the session slot, because the slot is given to the next player who joins.

D18. Things a solo player can notice that differ from today, beyond D7 and R11: the backpack sort
orders equal-rank names by code unit instead of by the browser's locale (5.2); a townsperson's body is
present while its home is within the simulation radius (about 80 to 95 blocks) rather than within 90
blocks of a loaded home (7.7); a boss that has nobody to fight holds for 10 s before it withdraws
instead of leaving at once (7.9); closing the tab without the prompt can lose the last 3 s of changes
(8.2). The portal timer still pauses with the Inventory or Guide open (4.5, bit 9).

D19. Stage 0 (smoke "a scenario in `scripts/smoke.mjs`"). `scripts/smoke.mjs` is the runner and
registry; the scenarios live beside the data they own: `scripts/golden/golden.mjs` (with the shared
page helpers `R` and `D` and the node-side driver), `scripts/fixtures/legacy.mjs` (fixture loader,
scenario `legacy` and a scenario `legacy-make` that rebuilds the fixture from a build) and
`scripts/perf.mjs`. The golden levels an 11x11 pad at the spawn before it starts, through `D.fill`,
which sets blocks directly until the `fill` command of 10.1 exists; every later step is input or a
cheat. `legacy-v1.json` carries, beside the two stores, an `expect` object written by the maker at the
moment it saved, which the `legacy` scenario checks.

D20. Stage 1a (2.1 and the file table of 2.2). Four small things.
(a) `npm run check` runs the client compile, the pure compile and the lint. `tsconfig.server.json`
compiles `server/**`, which does not exist before stage 4; its compile joins `check` with that folder.
(b) `lint-sim.mjs` fails on more than 2.1 lists: also `new Date`, `clearTimeout`, `clearInterval`,
`requestAnimationFrame`, any package import (not only `three`), and any relative import that resolves
outside the `include` list of `tsconfig.sim.json`, which it reads so the two cannot drift apart. It
matches text, comments included.
(c) Signatures. The shared rules take what they read, not a player, because the client has an
inventory and stats mirror but no `SimPlayer`: `reach(stats, modes)`, `canHarvest(id, inv)`,
`breakTime(id, inv, stats, modes, body)`, `attackRate(inv, stats)` (written `attackRate(p)` in 7.3),
`accepts(kind, i, item, acc, forgeLevel)`, `smeltable(key, forgeLevel)` (99 with no forge open),
`refusal(kind, item)`. `PlayerStats.damage(raw, rnd, ignoreArmor = false)`: `rnd` comes second because
`ignoreArmor` is optional. `PlayerBody` keeps the landing-dip spring state (`landDip`, `dipV`) and the
rendered eye position (`ex`, `ey`, `ez`) as fields, since `teleport` and `tick` write them; the camera
code that reads them stays in `Player`.
(d) 1a moved code that exists. The members of 2.2 that are new arrive with their first caller:
`rules.sortCompare` with the `sort` op (1c), `rules.maxSpeed` with `movement.ts`, `breakTimeMin` and
`freeSpot` in 2.0 as listed, `assignWire` with 5.3, and the tick counters of `clock.ts` with `Sim.tick`
(1b). `Gfx.update` keeps its own sun vector for the sky; `clock.ts dayAmount` repeats its arithmetic
in the same order and was checked equal to `gfx.dayAmt` bit for bit over a full Overworld day and at
the fixed times of the other two dimensions.

D21. Stage 1b (2.3, 3.3, 3.4, 4.6, 6.1, 10.1). What the one-thread stage builds differently, and what it
leaves to the stages that bring the wire, the stores and the co-op rules.
(a) Stores. `SimDeps` is `{ sink, store(dim), log, requestSave }`: there is no `ChunkSource` or
`EditStore` yet. `store(dim)` returns a `RealmStore` (`sim/realm.ts`): `VoxelWrite`, `BlockEnts`,
`LightSource`, plus `chunkEnts(cx, cz)`, `areaReady(x, z, r)`, `touch(ent)` and an `onChange` hook that
`Realm` points at `blocks.onBlockChange`. `client/worldstore.ts` implements it over the one loaded
`World` (a store of another dimension reads as unloaded; `areaReady` is `World.areaMeshed`, the test
`goHome` and `checkReady` make today) and creates generator block entities as chunks arrive. `Realm`
has `store`, not `chunks`. Chunk saving (palettes, loader, `saveChunk`, `save`) stays in `Game`.
(b) `Sim` has what a one-thread game calls: the constructor, `rnd`, `isNight`, `difficulty`, `addFlag`,
`delFlag`, `join`, `running`, `step`, `prepare`, `online`, and `exportShared()` (the detached shared
state a save holds). `handle`, `handleMove`, `resume`, `leave`, `takeDirty` and `committed` arrive with
the protocol and the storage. `tick` is an accessor on `shared.tick`. `join` takes a fifth, optional
argument: the `PlayerBody` to use. `Game` passes its own `Player`, so `SimPlayer.body` is that object:
the client moves it, the sim reads it and teleports by writing it, then says so with `tp`.
(c) `SimPlayer` has four more fields: `clientReady` (the client said its area is meshed), `fresh`
(joined without a record), `deadOnJoin` and `arriveMsg`. `loading` stays true until the arrival is
complete (bed check, `land`, the final `tp {load: false}`), not only until `ready`. A record loaded with
no health is `dead` from `join` on, but the `dead` message is sent when the player turns active, where
today's death screen appears. Credits (`actCredit`, `useCredit`, `digCredit`), `dig`, the movement and
linger fields are carried and unused.
(d) Order inside a step. `Sim.step`: arrivals; per active player `stats.sync`, `fullT`, `recallT`, fall
damage, `safe`, hazards (every 0.5 s, with `deathAt` clearing and starvation), the void rule,
`stats.tick`; per realm with players `mobs.tick` (spawn attempts last), `proj.tick`, `drops.tick`, block
ticks; then the portal timer of every active player; then `fluids.tick` of those realms; `events`,
`npcs`, `quests`; the clock. That is the order `Game.tick` ran the same operations in (6.1 lists
`stats.tick` before the hazards and the portal timer among the player's). One thing does move: the
client's half of the tick (the body, `interact.tick` and the actions it calls) now runs wholly before
the step, so fall damage and hazards follow that tick's actions where they used to precede them.
(e) Sink. `Game` implements `Sink` and plays every event at once, in the call. It honours `p`, `dim` and
`not`, and ignores the radius of a positional scope: nothing is culled by distance today, and a
positional sound is silent past 34 blocks in `audio.play` anyway. The forge hiss goes to each player
within 12 blocks (x, z), as the check in `tickForge` did.
(f) Events and messages. `src/net/protocol.ts` holds the four `S2C` messages the sim sends so far (`hurt`,
`dead`, `tp`, `open`); `open` carries the container cell until `st.box` exists (1c), and the client
builds the window from the entity it reads there. The sim emits `md` for every removal that is not a
realm being emptied, and `pe` (how 1 or 2) and `mk`, all with scope `{dim}`; the host will route them
by interest. `ps`, `da`, `dn`, `dd`, `dg`, `pg` are not emitted yet: the views are filled from the
lists. Burst kind 12 (`summoned`) is new: the motes round a creature a boss calls up rise in a different
shape from the puff of kind 3. A toast with colour `''` uses the HUD default.
(g) State the sim keeps for the view: `Mob.sq` (landing squash, set from the velocity before the move),
`Mob.tpn` (counts jumps; the `tpToggle` of 2.4), and `BossState.fxm`, the continuous emitters that ran
this tick (telegraph, sight line, charge dust, weave dust, burrow dust). The client draws them with
today's probabilities, coloured by `kind`, from the position the tick began at. Shade smoke is derived
as 4.6 says (hurt flag in daylight), so an event shade that is struck in sunlight smokes for 0.22 s.
(h) Views. `EntityStore.begin(realm, dt)` runs just before the step (previous position and pose, eased
light), `end(realm, dt)` just after (corpses, emitters, drop light), `sync(realm)` on frames without a
tick. Something that appears during a step is first drawn where the step left it, one tick ahead of
where it used to start. A corpse is made on `md` how 1 from the creature as it is at that instant.
(i) Rules still shaped for one player, widened only as far as "which player" (section 7 is stage 5): a
creature deals with the closest player of its realm whatever that player's state, and `hidden` stops
only the melee chase, as today; a kill pays the player of the last blow; a drop goes to the closest
player; an event's reward goes to every player in the Overworld and its host gathers round the first
active one; a guide step and a townsperson's price are met by any one player. No spawn caps by
distance, no boss scaling, hold or refunds, no gate registry upkeep; `shared.gates`, `summons` and
`owed` stay empty. Creature pool 320 (2.3); drop pool still 160 (480 comes with 7.4).
(j) Random draws. One `mulberry32` stream, `shared.rnd`, seeded from the world seed and saved in the
legacy record as `data.rnd` (with `data.tick`). Every draw sits where its `Math.random` sat, except the
critical-hit roll, which is drawn when a blow lands or a shot leaves instead of on every tick the
button is held. Particle draws stay `Math.random` on the client. The crafting modifier roll draws
from `sim.rnd` (D23) until the ops of 1c give it its own stream.
(k) Per realm now, where `Game` had one: the block-tick timer, the spawn timer, the caps. The harness
commands `caps` and `freeze` set all three realms.
(l) Harness. `T.sim` is there; `T.cmd` still returns a string; `showcase` runs on commands. Of the
commands of 10.1, `caps`, `clearmobs`, `freeze`, `fill`, `spawnat` and `god on|off` exist; `hash`,
`simhash` and `tickstats` need sim chunks.
(m) Windows. The sim sets `p.window` when it opens a chest, forge or shop and when the client reports a
station; the client clears it each tick its own window is closed, and reports any open window as
`uiOpen`. `closeViewers` only forgets viewers. The window code still mutates containers and calls
`Game.markEntDirty` / `markChestDirty`, which now end in `Realm.touchEnt`.

D22. Stage 1b (2.3, 4.3, 7.4, 7.5). Rules that sat in `Game`, or only worked for one player, and how the
sim holds them now.
(a) Gate kits. `gates.placeGate(sim, p, x, y, z, alongX)` takes what the `item` message will carry (`at`,
`ax`). It reads the kind from the held kit, refuses a foot cell with air or liquid under it, then runs
`gateFits` and `buildGate`, and it sends the refusal toasts and the sounds itself. 4.3 names only
`gateFits`: "place the gate on the ground" was a test of the clicked face (`ny === 1`) in `Game`, and
the message has no face, so the rule is asked of the cell. A solo player can notice one thing: a kit
used on the side of a block raises the gate when the cell beside that block has ground under it, where
it used to be refused.
(b) Derived stats follow the held slot. `PlayerStats.sync` recomputes when `inv.sel` changed as well as
when `inv.rev` did (the held weapon's modifier counts), so the player's step does it. `Game.updateHand`
did it from the draw, and only when the item key changed: of two weapons of one kind with different
modifiers, the first one's bonus stayed. That is gone.
(c) With no active player in the Overworld a wave waits (its timer stays due) instead of gathering round
`players[0]`. An owned drop is offered to its owner wherever the others stand, and to nobody while the
owner is not in that realm; an unowned drop still goes to the closest player (D21 (i)).

D23. Stage 1b (2.3, 5.2). `onCrafted` becomes an effect of `applyOp`, and `applyOp` is stage 1c. Until
then `actions.craft(sim, p, r, cells)` is the one place a craft happens: it takes a batch off the first
`cells` cells of `p.inv.craft` (`takeCraft`, modifier from `sim.rnd`), sets `craft:<key>` and returns the
item. `Game.craft(r, cells)` passes through to it for the window, as `Game.dropItem` does, and
`Game.onCrafted` is gone. The window still decides where the item goes (cursor, pack, or thrown out),
which is the container code of D21 (m). The `out` and `book` ops replace the call.

D24. Stage 1b (2.3, 6.6). The pools keep a bound. `MobSim`, `ProjSim` and `DropSim` each have `hi`: every
slot of `list` from `hi` up is free. `spawn` and `fire` still take the first free slot, so slots fill in
the order they always did, and raise `hi` when that slot is the one at the bound; the pool's `tick` lowers
it past the free slots at the top after its loop. The three tick loops, the merge scan of `DropSim.spawn`
and `MobSim.count`, `boss`, `bosses`, `byId` and `nearestHostile` stop at `hi`, and read it again on every
pass so that something spawned inside the loop still gets that tick. `EntityStore` makes a view when the
bound first reaches a slot, not one for every slot a pool owns, and looks for the creature of an `md`
under the bound (it is still there: the bound only drops at the end of a tick). Why: with the creature
pool at 320 (D21 (i)) beside 600 shots and 160 drops, `begin`, `sync` and `end` each walked 1,080 slots
every tick for the ten or so creatures of a quiet world, and `boss()` walked 320 on every spawn attempt.
That was 0.03 ms on the mean tick and, on the ticks where one of those loops ran before the engine had
optimised it again, about 1 ms on the worst one, which is the number 6.6 item 2 sums
(`MEASUREMENTS.md` section 4). What walks `list` from outside the pools still walks all of it: the ray
test of a player's shot, and the event, town and harness scans.

D25. Stage 1c (5.1, 5.2, 5.3). `sim/invops.ts` is built as section 5 tabulates it, with these differences.
(a) The Guide over another window. 5.2 keeps the sim's `window` under the Guide and has Back send
nothing. Two things in the window code do not allow that. A shift-click or a double-click made in the
Guide acts on the plain inventory today (equip, hotbar to backpack, gather from the pack); with the
window still in force on the sim the same click would load the hidden chest or forge, or sell to the
hidden shop. And leaving the Guide by Back puts a stack that was picked up in the Guide back in the
pack, as every change of window does. So `tidy` carries one field, `cover`, and `window` (in `OpState`
and `SimPlayer`) has `covered?: boolean`: a covered window is kept, with its `sold` list, and every op
acts as if there were none (2 x 2 grid by hand, no container, no shop). Opening the Guide over a window
sends `tidy {cover: true}`; Back sends `tidy {cover: false}`; any other window shown over an open one
sends `tidy {cover: false}`; `close` ends a covered window like any other.
(b) `OpCtx` has `creative`: `pick` needs it and `OpState` holds nothing of the player's modes.
(c) `OpResult` has `n` on success: the number of items an `out` or a `book` made, which the window puts
in its "Made 12 torch" line. `ok: false` always means nothing changed. A `lay` or a `book` that was
carried out and made nothing (the grid went back to the pack, then the recipe could not be laid out, or
the pack had no room for the result) has moved items, so it returns `ok: true` with `snd: 'error'`.
(d) Feedback. `snd` and `msg` name what the outcome calls for (`dig_cloth` when an equipment slot took
the item, `coin`, `craft`, `click`, `error`; a refusal line or the sale line). The window keeps today's
volumes and colours, which differ from one click path to the next, and adds the plain click of a
pointer action itself. The 2.5 s confirmation of a precious sale stays in the window, as 5.2 says.
(e) Addressing is as strict as the windows are. A `[3, i]` ref is valid for the cells the open window
shows: 4 by hand, 9 at a station, none beside a chest, forge or shop; `out`, `lay` and `book` are
refused there too. `lay` and `book` take only a recipe that fits the grid (`inventory.recipeFits`, the
test `recipesFor` makes), since a shaped recipe wider than the grid would be written over other cells.
(f) The sim's side for this stage is `actions.invOp(sim, p, seq, op)`, which `Sim.handle` will call for
`op`. It looks the container up at the window's cell and takes it when an entity of the window's kind
is there; the rest of the re-resolution of 5.2 (the block's `use`, reach, the townsperson's distance,
the once-a-second check, `st {box: null}`) comes with the messages. It builds the context (`rnd` is
`mulberry32(hashInt(rngSeed, seq, 40503, 0))`, made on the first draw; `drop` is `actions.dropItem`;
`flag` is `Sim.addFlag`), sets `ackSeq` and `invDirty`, refuses `_held` and `_slot`, takes the player
out of `realm.viewers` on `close`, and after every accepted op with a container open marks that
container's chunk for saving and bumps a forge's `rev`. The window code did the last for most edits and
not for a cursor drop or an attribute point; the sim does it for all, which only saves a chunk once more.
`rngSeed` is drawn from `sim.rnd` in `join`. This ends the stopgap of D23 and D21 (j): a crafting
modifier is rolled from the op's own stream, and `actions.craft`, `dropHeld` and `pickBlock` are gone.
(g) The client. `Game.op(op)` counts `seq` (ops only: `edit`, `use`, `item` and `fire` are still calls
without one) and applies the op at once through `actions.invOp`; there is no `base`, `pending` or
`pendingSel` yet, so a tick in which the hotbar selection changed sends one `sel`. `Game.sold` mirrors
the open shop's list for the window. The client no longer clears `p.window` each tick (D21 (m)): every
way a window closes sends `close`, and an `open` the client finds nothing to show for is answered with
`close`. The sim's own actions (a placed block, a consumable, an arrow, a pickup, a forge tick, the
coins lost in death) still change a pack or a container directly: they are the authority, and `_held`
and `_slot` exist for the client that will predict them.
(h) `sort` orders equal ranks with `rules.sortCompare`, as 5.2 and D18 say. Nothing else a click,
shift-click, drag, split, craft, equip, drop or trade does has changed: the same 77,000 seeded window
events (clicks, drags, keys, book and shop buttons, the Guide over every kind of window) were played on
the tree before this step and on this one, with the Sort buttons left out, and every sound, toast,
thrown stack and the whole inventory, container, shop and attribute state agreed after each. So did
12,900 more with the Sort buttons in: for the item names that came up the two orders are the same.
(i) Tests. `npm test` is `node scripts/test.mjs`, which runs every `scripts/tests/*.test.ts` through
`scripts/run.mjs` (also `npm run node -- <entry.ts>`), one Node process per file. `tsconfig.server.json`
exists from this step and is the third compile of `npm run check` (D20 (a) expected it with stage 4):
it includes `server` and `scripts`, of which only the tests exist yet.

D26. Stage 1, read again against `8187558` (2.3, 3.3, 4.3, 6.1). Where the one-thread build still differed
from the old tree in a way D20 to D25 do not name, and what was done about each.
(a) `actions.talk` makes no distance test. The "within 5 blocks" of 4.3 is a check of the `talk` message
and arrives with `Sim.handle` (D21 (b)), as the reach check of `use` does. Made in `actions.talk` from
the feet of the player to the feet of the townsperson (`5 + hw`), it refused a click the client's ray
allows: 4 blocks from the eye with 0.15 of padding reaches a townsperson standing up to about 5.8 blocks
above the player, the prompt said "Right-click: trade", and the click went on to place the held block.
When the check arrives it has to pass everything that ray can reach.
(b) `Game.tick` calls `stats.sync` itself, where it always did: after the hotbar and drop keys, before it
reads the movement multipliers and before `interact.tick` reads reach, attack rate and break time. The
sync of the player's step (D21 (d)) stays. With only that one, the body and the hand used the derived
stats of a tick earlier after a pickup, a thrown stack or a change of the held slot.
(c) The creature clock. `Sim.time` is `tick * STEP` (3.3), and the boss and minion code reads it where it
read `Game.time`: the hover bob, the burrower's weave and jaw, a minion's idle orbit, and the 1.2 s and
0.4 s throttles of the cast sound and the footfall. `Game.time` was the frame clock: it started at 0 with
the page, ran on through a pause and a loading screen, and had one value for all the ticks of a catch-up
frame. The sim's clock moves one `STEP` per step and comes back with the saved tick. The motions keep
their shape at another phase, and the throttles count simulated time. No rule, draw or save reads it.
(d) A player who stops being active between two steps is neither ticked nor hurt in the next (6.1,
step 4). In `Game.tick` whatever followed the Recall Stone in that tick still ran. With the client's half
ahead of the step (D21 (d)), a recall that has to load (the bed outside the meshed area, no bed, or
another realm) skips that one step for the player: 1/60 s of hunger, regeneration, buff and portal
timers, and anything a creature or a shot at the destination would have dealt in it.
(e) `event <kind>` typed in the Hollow or the Rift. The command acts on the world (7.10) and events
belong to the Overworld (7.5): the banner and the horn or bell go to the Overworld, the pressure is set
on realm 0, and with nobody there the event ends unseen on the next step. In `Game` the one HUD and the
one `MobSystem` were the caller's, so the same command showed the start banner, gave the dimension the
caller stood in one tick of event pressure and then showed the end banner. Console and harness only.
(f) The 30% roll that decides whether a lit forge puffs is a draw of `shared.rnd` in `tickForge`, where
its `Math.random` sat (D21 (j)): the sim decides and emits burst 11. The particle draws of D21 (j) are
the ones `fxplay.ts` makes to shape a burst. The roll is made on every block tick, as before: up to 4
puffs a second for one forge and 1.2 on average, where 4.6 says at most 2.

D27. Stage 2.0 (3.3 to 3.8, 4, 11). What the contracts step settled where the document was open, and the
places where it built something other than what was written. The sections named carry the result; this
entry is the list.
(a) Boss extension: 24 bytes, not 23 (4.4). Byte 23 is `b.fxm`, the continuous emitters of the tick. D21 (g)
made them sim state because three of the five cannot be told from `kind` and `wind` (the dust of a charge
only during the dash, the dust of a burrow only while it travels, the weave only between attacks), and a
client that guessed them would not draw what stage 1 draws. One byte per boss per snapshot (6.5).
(b) `ProjSim.fire` has `cseq` right after `by`, as 11 writes it, in front of the optional `speed`, `style`,
`knock`, `crit`; the six callers that pass a speed pass `0` before it. It returns the projectile (null when
the pool is full) and takes `lead` last: the lag compensation of 7.3 is flown inside `fire`, because the
`ps` must describe the shot after it and a shot can end during it.
(c) Events of projectiles and drops (3.4, 4.6). The sim names who may be told and the host culls by interest;
the shooter's `ps` and an owned drop's `da` go to that one slot, so the host needs no look-up to route
them. `pe` is emitted for every end, expiry included: the host's known sets then need no sweep of their
own to forget an id, at the price of about 20 bytes per expired projectile to clients that had it.
`Scope {dim}` takes `not`, as stage 1 already used it.
(d) Wire ids are 16 bits for projectiles and drops as well as creatures (4.4 gives the width only for
creatures), from wrapping counters that pass over ids in use.
(e) `SimPlayer` gains `swingSeq`, `usingItem` and `hurtTick` (3.3). The snapshot's player record carries all
three, lane C reads them, lane D's attack and shot count the first, the movement stream sets the second,
and `sim/player.ts` belongs to neither. `actions.attack` and `actions.fire` count a swing, `hurtPlayer`
stamps the tick and adds the 2 blocks of 7.3 to `speedBudget` now; nothing reads them until stage 2 is
integrated.
(f) `rules.ts` also has `bodyFree` and `maxSpeed(stats, canFly)` (11). "Flying is allowed" is the caller's
to say (creative, or flight granted by a command: D28), since the rule has no player. `freeSpot` takes cell
centres at whole heights inside a sphere of 4 cells round the body's cell, nearest first with lower cells
first among equals; it skips columns that are not ready; its second pass (room without footing) is
what "preferred" means in 4.5.
(g) `checkC2S` (4.1) refuses undeclared fields and returns the message itself. It does not judge `hello`
beyond types and loose lengths, and it lets a `hello.proto` of any 16-bit value through, so that a stale
tab gets `version` and a bad name `name_invalid`, not `proto`. The table in 4.1 is every bound it applies;
the ones the document did not give (`d` within 1.01, `fire.o` and `ping` near the range of a body, `cmd.text`
1..200, `step.n` up to 600, `rtt` bounds, `e` and `buy.k` up to 48 characters, `SEQ_MAX`) were chosen here.
(h) Wire forms (4.3): item and modifier keys travel as strings, `''` for none where a key stands alone;
`op` is flat; `open` keeps the cell until integration removes the one-thread reader. `dataHash()` is FNV-1a
over the UTF-16 code units of the five parts joined with `|`.
(i) `client/api.ts` has five crossings 11 did not list: `DigHost.onDig`, `InvChannel.flushSel`, `EditHost`,
`Bodies`, `Ghosts` (3.8). Each is a call from one lane's file into another's that would otherwise have
been agreed between two agents. `nextSeq()` sends a waiting selection itself (3.8, 4.5), which puts that
`sel` in front of the action's `move` instead of behind it.
(j) `Session` (3.8) holds inbound messages for every transport, not only the in-thread one, and delivers
them only in `pump()`. A socket message therefore waits for the next frame's pump instead of running in
the socket's callback; at 60 frames a second that is under 17 ms, inside the interpolation delay, and it
makes a handler run at the same points of a frame on every transport.
(k) `tsconfig.sim.json` includes `net/transport.ts` (2.1), so the pure program checks it before `host.ts`
exists to pull it in. `StorageError` takes `(code, msg)`. `InlineSource` is built here, with the rest of
`chunksource.ts`, as `MemStorage` is with `storage.ts`.
(l) Two test files beyond the two that 11 names: `hooks.test.ts` and `session.test.ts`.
(m) What a solo player can notice: nothing. The new events reach `Game`'s sink and fall through to the
entity store, which acts on none of them (`pe` with how 0 included); ids, random draws and tick order are
as they were.

D28. Stage 2.0 (3.3, 3.6, 4.3, 4.5, 7.10). A flight grant has a place to live. D27 (f) let the movement
check allow flight "granted by a command", and nothing recorded such a grant: `fly` only flipped
`flying` on the one body, which on separate bodies is the host's copy, overwritten by the next move, and
the client was never told. `modes` gains `fly` on `SimPlayer`, in `PlayerRecord` and in the `stats`
message; `flightAllowed(p)` is `creative || fly`; the two commands set it (7.10); the client's body takes
`flying` from a change of that value in `stats` (4.3); and a `flying` flag from a player who may not fly
is not believed (4.5 step 3), which the document had left open. No record of this format has been
written yet, so none lacks the field.
(a) On the one body nothing changes: `flying` after `fly` and after `creative` is what it was, and the
replies are the same.
(b) The body's own `canFly` on the client (double-tap Space takes off and lands) stays
`modes.creative && settings.flyToggle`. A player flying on a grant alone cannot land by double-tap or
by sinking to the ground, as today; `fly` again ends it.
(c) On separate bodies, `fly` typed in creative changes nothing the client hears of: flying is allowed
before and after, so no change reaches the body. On the one body it flips `flying`, which a creative
player otherwise does with a double-tap. With `flyToggle` off that player has no way out of flight but
leaving creative. Console only.
(d) When flight is taken back, the moves the client sent before it heard carry a `flying` flag that no
longer counts; at 24 blocks a second they can overdraw the budget of a body on foot and cost one
correction.

D29. Stage 2.0 (3.7, 4.1, 4.7, 6.1, 11). The host services, as lanes A and C must build them. Two things in
3.7 could not be built as written, and each lane would have had to settle them alone.
(a) One `flush` per service cannot give the send order of 4.1 and 6.1 (state, `b`, `fx`, `ce`, snapshot):
`b` and `ce` are the chunk service's and stand on either side of `fx`, which is the snapshot service's, as
are the state messages before and the snapshot after. `ChunkService.flush` is now `flushLive` and
`flushCe`; `SnapService.flush` is `flushState`, `flushFx` and `flushSnap`; `SimHost` calls the five in
order for each connection. So that the order holds whatever the step did, a service writes to a
connection only inside those calls.
(b) `gh` had no place in the order. It goes out in `flushLive`, behind the tick's `b`: both are news of
chunks whose `ce` the connection has been sent. A chunk whose `ce` is still to come gets the hash in it.
(c) `ChunkService` takes `viewMax` as a third constructor argument. 4.7 measures both of its ranges from
it, and it was only in `SimHost`'s `opt`: `SimOptions` has `cheats`, `maxPlayers`, `solo` and `manual`,
and `sim/sim.ts` is not lane A's to change. The `Sim` still has no use for it.

D30. Stage 2.0 (2.2, 2.3, 3.2, 3.3, 4.5, 5.2, 7.3, 7.8, 11). What a lane needs in a file it may not edit, found
by walking every item of the four lanes' deliverables against the frozen files and the files integration
owns, after D27 to D29.
(a) The clock of the speed budget. 4.5 step 3 refills "since the last accepted move", and the only tick on
the player was `lastMoveTick`, which every move received sets. `SimPlayer.moveOkTick` is the tick the stored
position dates from. The refill is added when a move is judged and the tick moves either way, so a move that
fails neither loses its stretch of time nor earns it a second time. The cap bounds the refill alone: the 2
blocks of a knock are added by `hurtPlayer` and stay above it.
(b) The 1 s window of the vertical rule is kept as a base (`riseY`, `riseTick`), not as a history of
heights. The rule then holds for every second counted from a base. What that gives up: a modified client
can put two allowances back to back across a change of base (about 21 blocks in little more than a second,
once) and one allowance a second after that, where a history would hold it to one in any second. A jump
rises 1.2 blocks and the allowance is 10.7, so no honest body comes near either.
(c) `sendTp` starts the movement state again (3.3). Step 7 resets the fall "when teleported" and `embedded`
describes the stored position, but teleports are made in `travel.ts`, `player.ts` and `cheats.ts`, where the
movement code cannot see them. All of them end in `sendTp`, so the resets are there and bind, resume,
respawn and realm change need none of their own. `speedBudget` is left as it is: it cannot pass its cap.
The correction of step 5 calls `sendTp` without having moved the body, so it puts `embedded` back.
(d) The fall and the second jump. `PlayerBody` resets its peak when it jumps in the air (`d.extraJump`), so
today a fall broken by that jump costs only what comes after it. Step 7 as it stood would have charged the
whole fall on the host. `PlayerBody.jumps` counts jumps of both kinds, the `jumped` bit of a move means
either, and the host resets `fallPeak` on a jump in the air at most `d.extraJump` times between two landings
(`SimPlayer.airJumps`), which is all an honest body can do. Nothing reads `jumps` on the one body.
(e) `mobhit.ts mobDist`. 7.3 asks for the distance from the eye to a creature's nearest hit volume, and the
file had only the ray test. The volumes (a head placed with `ry`, tapered segments) are that file's;
`actions.attack` asks it instead of building them a second time in lane D's file.
(f) `Game.quest` and `Game.event`. `ui/questView.ts` read `g.sim.shared.quest` and `ui/hud.ts` read
`g.sim.shared.events`: the only two reads of the HUD, the windows and the tracker that went past `Game`'s
mirrors. Lane D moves them onto the mirrors; integration fills those from `welcome`, `quest` and `event`.
(g) `realm.viewers` had no writer: `closeViewers` reads it, `invOp` takes a player out on `close`, and nothing
put one in. `actions.ts` does, where it sets a station, chest or forge window (5.2). `closeViewers` (lane A)
ends each viewer's window with `actions.invOp(sim, p, p.ackSeq, { o: 'close' })`, which is op `close` with the
sequence left where it is, and then sends `st {ack, box: null}`. `invDirty` means an `st` is due, whatever
for (3.3): whoever changes a container marks its viewers with it.
(h) The 15-tick stagger of the sun-burn test (7.8) is a change to `sim/mobs.ts`. It waits for stage 5.
(i) Test files. Lanes C and D had none in their lists and a lane proves its side with tests (11). Lane C:
`movement.test.ts`, `snap.test.ts`. Lane D: `invsync.test.ts`, `actions.test.ts`, and `invops.test.ts`, which
exists and tests a file of theirs.
(j) `net/interest.ts` (2.2) does not hold chunk subscriptions: the chunk service keeps its own, in lane A's file.
(k) The gate registry. 3.2 has `Realm.setBlock` drop an entry of `shared.gates` when one of its cells
changes, and neither the shape of a gate nor what an entry's coordinates mean was anywhere lane A can
write. An entry holds the arguments `buildGate` was called with, and `gates.ts gateHas(entry, x, y, z)`
says whether a cell is one of its 20. The registry is still empty until stage 5 fills it (D21 (i)).
(l) What a solo player can notice: nothing. No rule reads the new fields, `sendTp` writes to state nothing
reads, the two mirrors return what the HUD read before, and nothing calls `mobDist` or `gateHas`.

D31. Stage 2, lane A (3.2, 3.7, 7.8, 8.2, 8.4). The sim store and the storage, where they are not what the
sections say.
(a) 7.8, `skyApprox` in a realm without a sky. `ApproxLight.sky` returns 0 where `DIMS[dim].hasSky` is false
(the Hollows), as the lighting pass gives no sky light there. The formula alone would give 15 in any open
cavern and let the `time: 'day'` spawn rules pass in the Hollows.
(b) 8.4 step 2, `tick` and `rnd`. `splitLegacyWorld` keeps `data.tick` and `data.rnd` when the legacy record
has them (the stage 1 builds write both, D21 (j)); `tick = 0` and a fresh `rnd` (`(seed ^ 0x5bd1e995) | 0`,
what a new world is seeded with) only when they are missing, as in every save of `8187558`.
(c) 8.4 step 2, `palettes`. `palettes = data.palettes` plus the current block table at the end when the last
table differs (8.3). Without it a migrated `edits` record, which holds current ids, would have no `pal` to
name. `EditMaps` and `IdbStorage.open` apply the same rule to a world of format 2 (`currentPalette`).
(d) 3.2, `EditStore`. The interface is as written. Its implementation `EditMaps` (`sim/voxels.ts`) has more,
which the host and the sim need: `hold(fn)` (a sim chunk and a subscription keep a map in memory: what
`release` asks), `take(all?)` and `committed(records, ok)` (the chunk half of `Sim.takeDirty` and
`committed`), `sweep()` (retries refused releases; `committed` calls it), `idle()` (settles when every load
issued so far has: the manual clock waits for it), `pal`, `size`, `loads`, `values()`.
(e) 3.2, `SimChunks`. Beside `update(players)` and `integrate(gen, edits)`: `arrived(gen)` (a finished job
waits on its chunk until the edit map has loaded), `integrateReady(max)`, and
`pumpChunks(source, realms, maxJobs, budgetMs, 2)`, step 2 of 6.1 across the three realms. `SimChunks`
implements `RealmStore`. What `Realm.setBlock` needs of the realm (`closeViewers`, the gate registry) and of
the chunk service (`onBlock`, `gh`) is reached through hooks on `SimChunks` (`onClose`, `onCell`, `onEdit`,
`onGen`), set by the `Realm` and `ChunkService` constructors; the order of 3.2 is kept inside
`SimChunks.setBlock`. A sim chunk also holds its live entities (the generator's included) and its emitting
cells (for `blockLightApprox`); `SimChunk` as 3.2 types it is what `chunk(cx, cz)` returns.
(f) 3.7, `ChunkService`. `detach(c)` for a closed connection. A `chunks` message whose `dim` is not the
player's realm is ignored whole (4.7 says so for `sub`; its `unsub` and `full` can only name chunks of that
other realm). `LOADS_MAX` is counted per connection, like `LOADS_PER_TICK`. `FULL_PER_SEC` is applied as the
requests are taken: those beyond 8 in a second are ignored, as are those the flush finds not a ready sim
chunk; the client repeats them (4.7 rule 6). Every flush that has anything to send sends at least one entry,
so a dense entry larger than `CE_BYTES` (up to about 175 KB of base64) still goes, alone in its flush.
(g) 8.2, `IdbStorage`. `new IdbStorage(worldId, env?)`: one `Storage` per world; `env` is the three IndexedDB
entry points it uses, the browser's by default, so Node tests run it on a stand-in. `listWorlds()` returns
`WorldSummary { id, name, seed, seedText, created, played, level, legacy }` for records of both formats. A
commit holding a chunk with `rev` 0 and no entities deletes its `edits` key instead of writing an empty
record. An upgrade blocked by another tab rejects with `StorageError('locked')`. The backup of 8.4 step 1 is
its own transaction, before the one of step 3, as the steps are numbered.
(h) Measured for risk R3 on the fixture (`npm test -- migrate`, Node 22, Apple Silicon): 7 legacy chunks
converted, none dense, 1,243 edited cells, 3,729 bytes of edit records against 36,302 bytes of legacy RLE,
1.2 ms per chunk with generation included (2.6 ms in headless Chrome on real IndexedDB). The fixture was
saved by a build with today's generator; a save from an older generator, the case R3 is about, was not
available.

D32. Stage 2, lane B (4.7). The client block store.
(a) Rule 7, the re-subscribe timer. A resync "marks it not ready, starts generation again". For a record
whose `ce` never arrived nothing has been written over its generated array, so `ClientVoxels.resync` keeps
that array and only gives the record a new nonce and queues the subscription. A ready record (a gap, a `rej`
without cells, a malformed edit set) is generated again as written.
(b) Rule 3 applies the live changes queued before readiness "with rev > editRev in arrival order". They are
applied through rule 4, so a queued change with `rev > editRev + 1` resyncs the chunk instead of being
written over a missing one.
(c) Rule 3, the answer to `chunks.full`: a `ce` entry with the current nonce for a ready chunk replaces the
array only when it carries `enc 1`; any other entry under that nonce for a ready chunk is ignored. After the
replacement the chunk's host hash is forgotten, which ends the 5 s repeat; a later `gh` or a resync's `ce`
starts the check again.
(d) Rule 5 names one hook, `onCellChange`. Replacing a whole array does not call it per cell: the store
calls `onReplace(c)` once and `World` remeshes the chunk and its ready neighbours. `onReady`, `onRegen` and
`onDrop` are the store's surface towards `World` and bots.

D33. Stage 2, lane C (3.4, 4.4, 4.5, 4.6, 6.4, 7.9). Entities, snapshots and the movement check.
(a) Interest radii are horizontal. 6.4 says "within" for creatures, drops and projectiles and "horizontally"
only for players; `net/interest.ts` measures all of them in x and z, which tells a connection of at least as
much as a sphere would. The positional fx scopes of 3.4 stay spheres.
(b) `md` is routed by interest too: it goes only to the connections whose last snapshot held that creature,
since no other client has a view of it.
(c) `ackMove` (`p.moveSeq`) is the `seq` of the last movement message the check judged, accepted or
corrected; a message dropped at step 1 does not set it.
(d) The boss extension's `phase` is written as `max(0, phase)`: the sim's `-1` means "no phase yet" and the
view draws it as 0.
(e) A creature's removal (`md`) waits on the client until the moment drawn reaches the newest snapshot tick
known when it arrived, and the corpse (how 1) is made from the view as it is drawn then. A creature with an
`md` waiting is not taken out by the "absent from two snapshots" rule.
(f) The client ends a projectile itself when its own flight meets terrain (with the impact puff) or when its
life runs out (no puff), and ignores the host's `pe` for it afterwards. Hits on creatures and players are
the host's alone.
(g) The host-tick estimate of 4.4: the largest `tick - arrival * 60 / 1000` over the arrivals of the last
2 s, plus half the round trip from `rtt` (smoothed, factor 0.25), never lowered. `welcome.tick` starts it.
When the best arrival leaves the window the estimate holds still until the stream catches up.
(h) A drop picked up (`dd` with a slot) flies to that player for 0.15 s and is then hidden; with the picker
unknown to the client it is hidden at once.
(i) `movement.ts` exposes, beside `handleMove(sim, p, buf)`: `checkStall(sim, p)` (7.9), `tickEmbedded(sim, p)`
(4.5 step 4) and `checkPosition(sim, p)` (4.5, "putting a body somewhere"), which the step and the arrival
call. A move also sets `stalled = false` at step 1.
(j) A move that fails at step 2 never reaches the refill of step 3, so the `sendTp` it causes starts the
budget's clock without crediting the time since `moveOkTick`.
(k) `scripts/tests/snap.test.ts` drives `EntityStore`, which is client code, so it opens with references to
the DOM library and Vite's client types; those reach the whole `tsconfig.server.json` program.

D34. Stage 2, lane D (4.3, 4.7, 5.2, 5.3, 7.3). Messages of a player, inventory reconcile, windows.
(a) `stOf` may return null. 5.3 has an `st` go out in the tick `ackSeq` advanced "even when nothing
changed"; when one with that ack has already gone out in the tick (a `use` or `talk` that opened a window
sends `st` then `open` at once), a second identical one is not built.
(b) Which ops find the window again first (5.2): a slot op on `[4, i]`; a slot op on `[3, i]` at a station;
`out`, `lay`, `book` at a station; `quick` from the pack with a chest, forge or shop open; `gather` with a
chest open; `sort {w: 1}`; `takeAll`; `stash`; `buy` and `buyBack` at a shop. A covered window is not
resolved by ops; the once-a-second check covers it.
(c) Distances the document gives in blocks are measured from the stored eye to the nearest hit volume
(`mobDist`): a shop stays open within 7, `talk` is accepted within 5 (D26 (a)). A container or station: the
eye to the nearest point of the cell within `reach + 2`; `edit`, `use` and a gate kit's `at`: within
`reach + 1.5`.
(d) The client ignores an `st` whose `ack` is older than one it has applied.
(e) A station shown on the client before the host has set it is kept in `net/invsync.ts` as a prediction
entry `_win` under the `seq` of its `use` (not an `InvOp`, never sent). A `rej` of that `use` removes it.
(f) A window the host ends (`st {box: null}`, a refused station) is taken down on the client without
sending `close` (`Windows.ended()`): the host has already tidied grid and cursor, and a `close` could end a
window opened in the meantime. Under the Guide only the remembered window is forgotten.
(g) `st` carries `box: null` whenever the sim's window ended and the client had been sent a box or had a
station, the client's own `close` included.
(h) `useBlock(sim, p, hit, use, predicted)`: a door toggled through `use` (predicted by `client/blocks.ts`,
whose caller plays the sound) sends its sound to the others only.
(i) A gate kit through `item` is used only from the held slot (`placeGate` reads the held kit).
(j) `atk` is refused while a ranged, magic or summon weapon is held.
(k) `fire` counts a shot refused for want of arrows or mana in `sim.refused.fire` too.
(l) On reconcile the stats' `hp` is kept as the view had it (clamped to `maxHp`): replaying a pending
Vitality point would otherwise add its 6 health again on every `st`; the snapshot header sets `hp`.
(m) `p.dig.bt` is taken again after every accepted op, not only those that change the held stack.
(n) `InvClient` counts `recallT` and `salveCd` down between two `stats` messages.
(o) `travel` and `onDeath` end the player's window with `actions.endWindow` (op `close` under the current
`ackSeq`), so the player leaves `realm.viewers` and the next `st` says `box: null`.

D35. Stage 2, integration (1, 2.2, 3.3, 3.5, 3.7, 3.8, 4.2 to 4.4, 6.1, 8.2, 10.1, 11). What the switch-over built
differently, and what it left to the stage that owns it.
(a) Every world runs in the page under a manual clock. Stage 2 is one thread, so a world from the title menu is
opened as `?quick` opens one: a `SimHost` with `clock: 'manual'`, the loopback, `IdbStorage`. The game's frame
steps the host through `GameConfig.step`, once after each client tick (`pump`, tick, step, `pump`, as 10.1 has
it), and neither ticks nor steps while paused. A frame's step is `SimHost.step()`: one step now, without waiting
for storage. 10.1 has every frame await `stepManual(1)`; a frame that waits on IndexedDB is drawn late, and only
`&det` promises that two runs agree, so only `&det` awaits (`step: () => host.stepManual(1)`). `runFrame` then
returns a promise and a frame that starts meanwhile does nothing, as written. With a manual clock a player is put
in play when every sim chunk it wants is ready (10.1), which holds for title-menu worlds too until stage 3 gives
them a real clock.
(b) `SimHost` beside 3.7: `step()` is public (the frame's step, and what the real clock's timer and `stepManual`
call). Its options gain `id` (the id a new world is saved under; `Storage` has no way to say it) and `solo` (the
new world's `owner`, and `SimOptions.solo`). `step`, `pause` and `save` from a local connection are taken when
they arrive, not in the next drain: under a manual clock nothing would drain them. A `hello` is handled in the
drain like any message; what a connection sends between its hello and its welcome is discarded. The snapshot
stagger counts the host's steps, not `sim.tick`, so a client behind a loading screen of a world that stands still
still gets its header (hp, the loading flag). A snapshot that repeats the tick of the one before tells the entity
store that the host's clock stands still: it takes that tick as the host's now (the one case in which the
estimate of D33 (g) is lowered).
(c) Generation for a host in the page goes through the page's chunk workers (`client/poolsource.ts`, a
`ChunkSource` on `WorkerPool`), not `InlineSource`. A chunk of the Overworld takes about 1.2 ms to generate in
this page's thread, and 6.6 item 2 allows the worst world, tick and render times 1.0 ms between them: a frame
that also draws cannot spare two chunks in a step. `WorkerPool.urgent` puts the simulation's jobs ahead of the
client's own. Which step a chunk arrives in
then depends on the workers, so the determinism promise of 10.1 is not kept in the page; it waits for the worker
of stage 3, where `InlineSource` runs off the frame. The pool keeps `cores - 2` workers until then (2.3 gives
`cores - 3` to solo, for the worker that does not exist yet).
(d) `GenResult` has `emit?: Uint16Array`: the cells of the generated array that give light, when the source has
looked (the page's workers do, for the simulation's jobs). `SimChunks.integrate` then asks only those cells and
the edited ones instead of all 65,536. A step that runs the world integrates one chunk, a step that only loads
integrates two (6.1 says at most two). `IdbStorage.open` reads the keys of the world's `edits` and legacy
`chunks` once and answers `loadChunk` for any other chunk without a transaction, as 8.1 has the disk storage do.
(e) `SimDeps.edits` is an `EditMaps` (D31 (d): the sim needs `take`, `committed` and the realms' holds), and
`SimDeps` has an optional `store(dim)`: a block store of the caller's for a realm, used in place of its sim
chunks. The unit tests of stage 2.0 and of lanes C and D run the rules on a flat store of their own, as they did
before the switch. `new Realm(sim, dim, chunks, store = chunks)`: `realm.chunks` is always a `SimChunks`, and
`realm.store` is what the rules read and write through. `Sim.join` no longer takes a body (D21 (b)); the host
body is the sim's own and follows the client's moves.
(f) `Sim` beside 3.3: `takeDirty(all, now)` stamps `played` and `seen` with the wall time the host hands it (the
sim has no clock of its own); a save holds the world and every player in memory, since a body, a clock and a
random state change in every step; `seated()` counts the players that hold a slot; `chunkDue` asks the realms
for their chunks at the next step when a body was put somewhere, instead of at the next whole second;
`statsNow(p)` is the first `stats` of a connection; `playerInfo(p)` builds a roster entry.
(g) Replication (6.1 step 7). `st`: `invDirty`, or a change of `inv.rev`, of the unspent points or of the
attributes since the last look (a pickup, a kill's coins, a level). `stats`: looked at four times a second,
after every command and after every acknowledged action, sent when it differs from the last one with every countdown rounded up to a second, so a
running buff costs one message a second and the HUD's seconds tick. `time`: every 5 s and when the clock moved by
anything but its own step. `pl {upd}` and `where` go out only while more than one player is online.
(h) Leaving. `Sim.leave`, the linger countdown, parking and the eviction on `committed` are built in their plain
form so that a connection can close: a parked player leaves memory when the commit that took its record
resolves and the record has not changed since. The rest of 7.9 is stage 5's: owned drops to `mail`, boss
participants and refunds, the gate registry in `land()`, `retCheck`. The `idle` close is in the host.
(i) `sim/identity.ts` (`sha256Hex`, `playerIdOf`, `cleanName`) is written here, ahead of stage 4, because the
join lock of 4.2 cannot be built or tested without a record id per token.
(j) `Session` (3.8) gained `hello(h)`, `probe()` (the `rtt` every 2 s), `rtt`, `welcomed`, `error`, `unsaved` and
`clock`. Reconnecting is stage 4's. The game hands the session and the entity store one clock that stands still
while the game is paused or draws no frames, since the host it steps stood still as well.
(k) Saving (8.2). The host saves every 30 s when the tick has moved, on `save`, and when asked
(`requestSave`, at least 1 s apart, from a timer and never inside a step); each commit is answered with `saved`
to the local connections. A `save` first applies what its connection has sent and no step has taken yet, so
that "respawn, save, leave" from the death screen saves the player risen, as it always did. The 3 s timer after a change and `closetab` are stage 3's. In the page the commit that
`beforeunload` asks for is still issued before the page goes, as today's was.
(l) `?clone` takes every loopback message through `JSON.parse(JSON.stringify())` as 3.7 says, and copies a
binary message. `open` lost its cell (4.3). `World` and the entity store lost the paths that fed them from a
simulation in the same thread; `World` sends the mesh jobs of a block edit inside the frame (`pumpEdits`) and
those of chunks whose edit set arrived in a frame right after it.
(m) Harness. `T.loaded()` runs frames paced by the wall clock and tests after each. `T.cmd` gives up after 600
frames without a reply (a paused game steps nothing). `T.showcase` and `T.orbit` move the body with `tp` and
`fly`, since the body is the client's and a move the host did not allow is corrected. `npm run smoke -- golden
'?clone'` adds query parameters to every page of a scenario. `legacy-make` runs only on a build from before this
stage: it dumps the save format that build wrote.
(n) What a solo player can notice. Creatures and bosses are drawn 4 ticks in the past (R11). A world opens and a
crossing lands about a third of a second later than before (1.3 s against 1.0 s, and 0.6 s against 0.35 s, in
headless Chrome on the machine of `MEASUREMENTS.md`), while the simulation takes in its 121 chunks two a step.
Spawning and sun-burn read the light approximations of 7.8 (D7). A break or a placement the host refuses is
shown and then undone, where it used not to happen. The portal veil is drawn from the client's own count of the
test the host makes.

D36. Stage 2, read by four more readers (3.2, 4.1, 4.2, 4.3, 4.5, 4.6, 5.2, 5.3, 6.4, 7.3, 8.2). What their findings
changed, and what a solo player can notice that D18 and D35 (n) did not list.
(a) The rise rule judges the move that takes a new base. As 4.5 step 3 stood, a move more than 60 ticks after
`riseTick` took a new base without being measured, so a body that had kept still for a second could rise by any
amount in one move, and by as much again every second. Every move that is not flying, in liquid or within 1 s of
a `hurt` is now held to `riseY` as it stands, and only then may take a new base. What is given up is what
D30 (b) says and no more.
(b) A takeover goes through `sim.leave(p, 'drop')` (4.2). The older connection was unbound before it was closed,
so the leave that a closing connection brings never ran, and `resume` clears neither a window nor a dig nor a
sleep: the host went on holding a chest open for a client that had started again from nothing, the portal
refused that player, and the first `st` of the new connection carried the old box.
(c) A known id that says hello under another name while it is in memory takes that name in `world.names` at
once (4.2). The list was written only by `Sim.join` and by a save, so until the next save the new name could be
given to a second player and the old one to nobody.
(d) An edit map whose subscription ends while its load is in flight is released when the load lands (3.2, 4.7).
`unsub`, `dropAll` and `detach` released a map that was not yet in memory, which did nothing, and the load then
stored it with no holder left: every connection that left or travelled during its first loads kept up to
`LOADS_MAX` maps for good. The service now releases on landing whenever the subscription it loaded for is gone
or renewed; the holds of 3.2 still keep the map for a newer subscription or a sim chunk.
(e) A player comes into play with full credits (7.3). `arrive` sets `actCredit`, `useCredit` and `digCredit` to
at least their caps, `ACT_SURPLUS + cost`, `ACT_SURPLUS + 0.35` and `DIG_SURPLUS`. They started at 0 on every
join and filled only while active, while the client's `atkCd` and `useCd` start at 0: a swing within one
cooldown of the loading screen lifting played its sound and did nothing, and a meal eaten within 0.35 s came
back on the next `st`. The time spent loading is time the player could not act in, so the cap given at the
arrival is no more than standing idle for that time would have given.
(f) A townsperson stands still for as long as a shop of theirs is open (5.2). The once-a-second check renews
`m.talk = 6` while the shop resolves. The `talk` held the townsperson for 6 s only; then it walked up to 8
blocks from its home and the 7 blocks of D34 (c) ended the shop under the player's hands, with the pointer lock
asked back without a click. Today's game kept a shop open whatever the townsperson did; now the townsperson
waits, which a solo player sees as a trader who does not walk away mid-trade. Walking away from it still ends
the shop at 7 blocks.
(g) What an action does to `stats` reaches its player with the acknowledgement of that action (4.3, 6.1 step 7).
Every acknowledged `edit`, `use`, `item` and `fire` marks `statsDirty` as well as `invDirty`, so the `stats` goes
out in the same step, right after the `st` that carries the `ack`. A bed set by a `use` changed only `p.bed`,
which waited for the next of the four looks a second: up to 15 ticks after the acknowledgement, and the client's
spawn point (`game.spawn`) was still empty when the action had already been answered. The same held for a buff
from a meal or a salve's cooldown. A `stats` that equals the last one sent is still not sent.
(h) Events queued for a realm that the player leaves later in the same step are not sent (4.6). A connection's fx
waited in one queue and were judged by realm only when emitted; the flush came after the `tp` that took the
player to another realm, and the client, its entity store just emptied for the new realm, took a `da` of the old
one and kept a drop in the new realm that no `dd` would ever end. Rain marks and projectiles of the old realm
played the same way. Each queued event now carries the realm it belongs to, and the reset of a connection's
interest sets for a new realm drops those of the old one; a toast or a pickup line, the player's own wherever
they are, is kept.
(i) A container closed and opened again in one host step reaches the client with its box (5.3). `stOf` left `box`
out whenever its JSON equalled the last one built, and a `close` op did not change that record, while the client
lets its box go on the acknowledgement of a `close`. A chest closed and clicked again with the two messages in one
step was opened on the host and on nothing here: the `open` found no box and the client sent `close` again. A
shop with nothing sold stood open with no window under it, so every sale was predicted as refused. The host now
forgets the box it sent when it takes a `close` op.
(j) The `chunks` cap is a bucket in wall time with a burst of 72, not twelve messages inside one second of host
steps (4.1). Messages were counted by the step that drained them: a stall of the link of 2 to 4 s, short of the
6 s after which the client gives a socket up, handed the host 20 to 40 honest messages (one per 100 ms) in one
step, and a host that fell behind its 60 steps a second shrank the second the same way; either closed an honest
client with `rate`. The bucket fills at the same 12 a second by the host's clock, so a sustained excess still
closes the socket, after at most the 72 messages a client could have bunched in the time it waits before it
gives up. This is a departure from the table as it stood: a client may now send up to 72 `chunks` messages at
once. Their cost is bounded as before by the subscription range of 4.7, which every message is still held to.
(k) A command puts no NaN, infinity or fraction into the world (4.3 `cmd`, 7.10). Its numbers were read with a bare
`+`: `/tp x` set the body to NaN and sent a `tp` of NaN, after which every move failed and was answered with a
`tp` back to NaN, `follow` dropped every subscription away from chunk 0, 0, and the save wrote the position as
null; `/give stick 1.5` made a stack of one and a half, `/dim 7` and `/boss 99` threw and closed the connection.
Each number is now checked against its range. What a solo player can notice: a command whose numbers are not
numbers answers with its usage (`tp <x> <y> <z>`, `give <item> [count]`, `spawnat <creature> <x> <y> <z> [yaw]`)
and does nothing, where it used to leave the player stuck or answer as if it had worked; `level`, `boss`,
`gear`, `dim` and `caps` take the default they took for a word that is not a number, for a number out of range as
well.
(l) A page whose upgrade of the database another tab holds up waits for that tab, and says so (8.2, D31 (g)).
`boot` took every refusal of `openDb` alike and ran the page without saving: a tab of the build before this one,
which keeps version 1 open and never closes it on `versionchange`, made the title menu say that the browser
blocks storage and list no worlds, and a world begun then was lost with the tab. The upgrade the browser had
queued went through when that tab closed and left a handle that nobody held. `openDb` still rejects with
`StorageError('locked')`, now a `LockedError` whose `through` settles when the queued open goes through or fails,
and that open closes its own handle. `storageReady` (`storage/idb.ts`) shows the reason ("close it to continue")
on the loading screen, waits for `through` and tries again, so the menu opens with every world once the other tab
is gone. A database of a newer build (`'version'`) is not waited for: the menu says that its worlds were saved by
a newer version, where it said the browser blocks storage.
(m) A solo world plays positional fx from anywhere in the player's realm (D21 (e), 6.4 "fx by scope"). The host
held every `{dim, x, y, z, r}` scope to its radius, so a damage number on a creature shot from 40 blocks
(`FLOAT_R` 32), the death burst of a boss killed from 70 (`BURST_R` 64) and the smoke of a forge 20 away
(`SMOKE_R` 16) were dropped, where the game before the wire drew them all. `SnapService` now ignores the radius
when `SimOptions.solo` is set; the realm and `not` still apply. A positional sound is silent past 34 blocks in
`audio.play` either way. On a server every radius applies as the scopes give it.
(n) A solo world tells its connection of every creature, drop and shot of the realm (6.4). `Interest` takes
`solo`, under which `MOB_R`, `MOB_R_OUT`, `BOSS_R`, `DROP_R`, `DROP_R_OUT` and `PROJ_R` are infinite: a
creature 90 blocks off (creatures live to 110) vanished at 88, and the drops of a kill 55 blocks away were not
drawn until the player came within 48, where the game before the wire showed the whole realm. The radii are
there to bound the bytes a link carries; the in-page loopback carries none, and a snapshot still holds at most
the creature pool of 320 within `ENCODE_R`. Own minions, owned drops and the realm rule are unchanged, and a
server keeps the table of 6.4 as written.
(o) What a solo player can notice: the modes and the recall cooldown outlast a reload. `PlayerRecord` holds
`modes` and `recallT` (3.5, 8.1), 7.10 saves `modes.fly` "like the other modes", and 4.3 has the first `stats`
after a `welcome` put a creative or granted player in flight; `Sim.join` restores both. The game before the wire
kept neither: every load came back in survival, standing, with `god` and `hidden` off and the Recall Stone ready.
Now a world saved in creative opens in creative with the body flying, `god` and `hidden` hold, and a Recall Stone
used before quitting is still cooling. Keeping the old reset for solo alone would have the sim ignore fields of
the record it wrote, and a player's record would load differently in a solo world and on a server, so the code
is left as the sections give it. A legacy world still comes in with default modes and `recallT` 0 (8.4 step 2).

D37. Stage 3 (3.5, 3.7, 8.2, 10.1, 11). Solo in the worker, where the build is not what the sections say.
(a) The page and the worker say a few things to each other that are not protocol: open the world (`init`, answered
`started` with the world's seed, or `failed`), a harness question (`ask`, `answer`) and the host's close of the
connection (`closed`). They travel as objects with `ctl` in place of `t`, so neither end can take one for a message of 4.3;
`step`, `stepped`, `pause` and `save` stay the protocol's.
(b) `T.ask(fn, arg)` (10.1). With `&worker` there is no `T.sim`, and the golden reads block entities, creatures and homes
from the simulation and sets caps and fills through it. `ask` runs `fn(sim, arg, host)` where the simulation is: in the
page, or in the worker from its source (a development build only, and only when the page said so at `init`). The golden
and legacy scenarios read through it in both modes; their probes are unchanged. `T.until` takes a predicate that returns
a promise. `T.cmd` on a host with its own clock waits up to 10 s of wall time for the reply instead of counting frames.
(c) The save 3 s after a change (8.2) is the host's, in solo only: a timer started by the first step that sees a change,
not started again by the next ones, so a player who keeps building is still saved every 3 s. A change is an inventory's
`rev`, an edit map marked dirty (blocks, chests, forges, nests), the number of flags and the quest index. After a failed
commit the timer waits for a commit that succeeds; the 10 s retry stands. A player who has just come in is not a
change: the inventory read from its record would otherwise have saved every world 3 s after it was opened.
(d) `simhash` and `hash` are commands of `sim/cheats.ts` (10.1). `simhash` is FNV-1a over the JSON of every player's
record, every live creature, shot and drop, and the shared state with the random stream; nothing a page's wall clock
sets (round trips, `seen`) is in it. `tickstats` is answered by the host, which holds the step times: p50, p95, p99 and
max over the last 3,600 steps, and the last commit's time.
(e) A world on the worker's own clock stands still while the game is paused and while the tab is hidden: the page sends
`pause` for either, so a hidden tab keeps the world as still as before, when no frame meant no step. The clock the entity
store reads stands still with it.
(f) `&det` without `&worker` generates in the page, two chunks a step (`InlineSource`), so the promise of 10.1 now holds on
the loopback too, where D35 (c) had left it to this stage.
(g) The worker's generator takes its seed from the world as storage holds it, known only once the host has opened it.
(h) Under `&det` the display's own frames draw and pump but count no time; only the frames a script runs (`T.frame`,
`T.step`, `T.run`) step the world, and `T.loaded()` runs `T.frame()`, one step each. Frames from `requestAnimationFrame`
otherwise added ticks at moments of the wall clock, and two runs of one script were a few ticks apart from the first call.
The `det` scenario gives the same tick and `simhash` after each of its 20 calls in the worker and in the page, and the two
transports give the same values as each other.
(i) Where a page cannot save, the title menu, the banner in the game and the pause screen say why in the same words
(`noSaveText` in `ui/menus.ts`): a database written by a newer build (`StorageError('version')`) is named as such in all
three, where the banner and the pause screen still blamed the browser (D36 (l)).
(j) Risk R10. A world on the worker's own clock has its terrain made by one worker of its own (`PoolSource` on a
`WorkerPool` of one, nested in the simulation's worker), not by `InlineSource` inside the steps, which 1 has for solo.
Generating inline, three jumps of 4,000 blocks gave a step p99 of 8 to 12 ms with a 4 ms budget and 5.5 to 12 ms
with 2 ms: one chunk now and then takes 13 to 22 ms by itself, which no budget can split. On the nested worker the
same jumps give p99 0.8 to 3.3 ms, max 9.1, and the world comes into play as soon as before (1.0 to 1.3 s). The
simulation's worker falls back to `InlineSource` where a worker cannot start one of its own; `GEN_BUDGET_MS` is
2 ms for that case. Under a manual clock (`&worker` in the harness) it generates inline as 3.5 has it, two chunks
a step, so the steps a chunk lands in do not depend on another thread. The page's own pool keeps
`max(2, min(6, cores - 3))` workers beside the two (2.3).
(k) `sim/clock.ts` is unchanged: both clocks are driven by `SimHost` (`stepManual` and the real clock's timer, which
while paused looks again one step later instead of spinning), and nothing else needs more of the clock than `STEP`.
(l) What a solo player can notice. The world keeps its 60 steps a second when the page draws fewer frames (before,
a frame ran at most five steps, and a slower page slowed the world). A world comes into play when the chunks within
3 of the player are ready, not all 121 (D35 (a)). A change to blocks, chests or the inventory is saved 3 s after
it, as well as on pause, on hiding the tab and every 30 s. Closing the tab in Chrome saves as it closes: the page
goes hidden first, which sends `pause`, and the worker commits before it is torn down (MEASUREMENTS 7).

D38. Stage 3, read by independent readers (3.5, 3.6, 8.2, 10.1). What their findings showed wrong, and what changed.
(a) On a manual clock the host answers a `step` with `stepped` only while the connection is open, so a step in which it
closes the page's connection (a malformed message, a sequence out of order, a handler that throws) was never answered:
`WorkerTransport` set its state on `closed` but left the step's promise pending, the frame never ended, and the error
screen, `T.frame`, `T.step` and `T.cmd` waited for ever. `closed` now settles every pending step, as `close()` did
(`scripts/tests/workerclient.test.ts`).
(b) A round trip measured on the page's wall clock reached the step under a manual clock: `rtt` carries the last one as
`last`, `p.rtt` took it, and the lead of a shot (`min(rtt / 2, 0.15)`) and the reach of a blow grew with it, so two
`&det` runs that shot or fought after the second probe gave different `simhash`. A stepped host answers within the
step that heard the client, so the wall-clock figure says nothing of how far behind the client is: on a manual clock
`p.rtt` stays 0 and the probe is still echoed. A host on its own clock (the server, solo from the title menu) is as
before (`scripts/tests/actions.test.ts`).
(c) A `save` that came while a commit was under way was answered by that commit's `saved`, taken before it was asked
for. "Save and quit to title" on the death screen sends `respawn` then `save`; the page reloaded on the older commit's
answer and the worker was torn down before the next one, so the world opened on the death screen D35 (k) has the
button for. `respawn` has no `seq`, so `session.unsaved` did not hold the page either. The host now keeps the
connections that asked during a commit and sends them nothing for it; the commit chained after it, which holds what
they had said, answers them (`scripts/tests/host.test.ts`).
(d) Nothing stopped two tabs from playing one world, each in a worker of its own. A commit writes the world record and
every player record whole but only the edit maps its own host dirtied, so storage came to hold one tab's chunks with
the other's player and shared state: items vanished or doubled, flags and the quest index went back. A world deleted
from one tab's menu while another played it came back at that tab's next commit with every older edit gone. Both
break 8.2's one consistent older state. A world is now held by one tab through the Web Locks API
(`storage/lock.ts`, the browser's own, no package): the page takes `cairnlight:world:<id>` before it opens or
deletes the world and keeps it while it plays; another tab is told 'This world is open in another tab. Close it there
to play it here.' in place of the world, and its Delete says 'Open in another tab'. The worker holds
`cairnlight:host:<id>` from before its host opens storage until it ends, and a page waits for that lock after taking
its own, so a tab just closed finishes its last commit before another reads or deletes the world. A refusal is
tried again for 2 s, since a reloaded tab ("Save and quit to title") may let go a moment after the new page asks.
Where the browser has no Web Locks nothing is held, as before. Smoke `sameworld`.
(e) Under a manual clock without `&det` (`?quick&worker`, or a loopback step that waits on storage) the display's own
frames step too, and a frame a script ran while one of them was awaiting its step was handed that frame's promise: its
`STEP` was never counted and its tick never ran. About one `T.frame()` in seven in the worker returned without a tick of
its own, so `T.step(n)` ran a number of the script's steps the wall clock chose. A script's frames (`T.frame`, `T.run`,
`T.loaded`, `Game.pump`) now go through `Game.scriptFrame`, which waits out a frame still awaiting its step and then runs
its own; a display frame that starts meanwhile still does nothing, as 10.1 says, so the display can lose time but a
script cannot. Smoke `frames`, part 1: each of two `T.step(300)` runs 300 ticks of its own, in the page and in the worker.
(f) A world on the worker's own clock was told `pause` whenever the tab was hidden, but the client went on ticking: the
harness's `T.run`, `T.until` and `T.cmd`, which drive a background tab, walked the body 13 blocks in 3 s while
`sim.tick` stood, `T.cmd` waited 10 s for a reply the paused host could not give and then threw, and on showing the tab
the host took the whole backlog of moves in one step, failed them on speed and put the player back. Both halves of D37
(e) now hold. The client runs no tick while it has told the host to stand still (presses are dropped, as when paused).
And a hidden tab whose frames a script runs is driven, as a world this page stepped was in stage 2: `Game.scriptFrame`
marks the time, and the hidden tab counts as still only 500 ms (`DRIVEN_MS`) after a script's last frame, when a timer
sends `pause` again. Hiding the tab sends `pause` at once, even in the middle of a script, so the save at hiding and
the commit of a tab being closed are as before. Smoke `frames`, part 2: in a hidden tab with W held, 1.5 s with nothing
driving moves neither the world nor the body; `T.run(3000)` moves both (about 180 steps), `T.cmd('simhash')` is
answered, and once shown the host has the body where the client does.

D39. Stage 4, lanes A, B and C and the merge that joined them (2.2, 3.5, 4.1, 4.2, 8.1, 10.2, 11). Where the server is not
what the sections say.
(a) 4.1 frame limits. `ws` takes frames up to 64 KB (`maxPayload` 4 x `MAX_JSON`); a text frame over 16 KB or a binary
frame over 64 bytes is answered with `error proto` and closed, as written. A frame over 64 KB is closed by `ws` itself with
WebSocket code 1009 and no `error` message, since the socket layer refuses to buffer it at all.
(b) 4.1, beside the host's caps: `server/wsserver.ts` closes with `error rate` a socket that sends more than 2,000 frames in
one second, whatever they hold, which bounds what a flood can make the host queue between two steps.
(c) 2.2, `npm start` builds only when `dist/server/main.js` or `dist/client/index.html` is missing or older than any source
file, and otherwise runs the build it has. Running needs only `node dist/server/main.js`.
(d) 2.2 and D10, packages: `ws` and `@types/ws` are devDependencies (`ws` is inlined into `dist/server/main.js`; nothing
installs it at run time). `engines.node` is `>=22`.
(e) 4.2, closing: a socket the host closes ends with WebSocket close code 4000 and the error code as the close reason, after
the `error` message. The client acts on the message; the reason is for logs and tests.
(f) 4.1, client silence: the client looks once a second, so a silent socket is given up between 6 and 7 s after its last
message; the same watch gives up a socket still connecting after 6 s.
(g) 2.3 join screen: beside the "Join" a server's own page shows, every title menu has "Join a server", which asks for an
address. `?server=<address>` opens it with that address; with `&name=` (and `&password=`) it joins at once. The name and
the last address are kept in `localStorage` (`peopls.name`, `peopls.server`) beside `peopls.token`.
(h) 8.1 CLI: `--port 0` listens on a free port, named by the log line `listening on http://<host>:<port>/`.
(i) The password block counts its minute from the first wrong password of a window, not from the fifth (4.2 has five in a
minute block for a minute): five sent together, as a guesser sends them, block for the full minute; five spread over a
minute block for what is left of it.
(j) 8.1, regions are held for 5 minutes after the last load or commit that touched them, not while a chunk of theirs is
subscribed: `Storage` does not see subscriptions. A subscribed chunk's edits are in `EditMaps` and never read again (3.6
rule 2), so a region leaving early costs one file read, never a stale answer.
(k) Backups also at shutdown, when anything was committed since the last one, so a clean stop leaves a backup of the
final state.
(l) A `commit.json` that does not read refuses to start, like world.json, naming the newest backup and the command.
(m) Restore is crash-safe through `restore.tmp/` and `restore.json`, names not in 8.1's layout; while `restore.json`
exists the storage refuses to open and says to run the same `--restore` again. `pre-restore-<stamp>` takes the time of the
restore and is never rotated away.
(n) Stamps of backups, `.bad-` files and `pre-restore-` folders are UTC.
(o) A player or region file that does not read is replaced at once by the newest backup copy that reads (tmp, fsync,
rename), outside a commit: the record written is the backup's, which nothing in memory holds yet.
(p) A region whose last chunk was emptied is left as a region file with no entries rather than deleted.
(q) "fill a small tmpfs" (11): on macOS a 1 MB HFS+ disk image (`hdiutil`, no privileges); elsewhere a byte budget in the
write layer gives ENOSPC on the same code path.
(r) 3.5, "the seed is fixed at construction": `NodePoolSource` takes the seed as a function, read once at its first
request, because `SimHost` learns the seed in `start()`.
(s) 3.5, "the host re-requests twice": the pool queues a failed job again behind the others, twice at most, then logs it
and leaves the chunk unready; `SimHost` has no retry of its own.
(t) 3.5, `poll(maxJobs, budgetMs)`: the pool ignores `budgetMs`, since nothing is generated inside a step.
(u) The server's files are `.js`, not `.mjs` (Node 22 takes them as modules by their syntax), so `server/main.ts` gives the
pool its entry, `genworker.js` beside itself; the pool's own default (`genworker.mjs`) is what its tests build.
(v) 10.2's `/hash`, and a `/stats`, are answered only by a server started with `--harness` (a flag 8.1 does not list):
`/hash?dim&cx0&cz0&cx1&cz1` gives the FNV-1a of each sim chunk's blocks as the `hash` command does, '-' for one not
held; `/stats?last=<n>` gives the step count, p50, p99 and max of the last n step times, failed steps, the SimPlayers in
memory with their names, and `sim.refused`. Without the flag both are 404 like any missing file.
(w) Not done in this merge, left to the stage 4 integration: the storage's notices (a repaired player file toasted at
join, a repaired region announced in chat) reach only the log; "The server cannot save" is not toasted; smoke `golden`
against a server and the README's hosting section.

D40. Stage 4, lane D (10.2, 11, the Stage 6 lag row). The bots, the scenario runner and the lag proxy.
(a) `scripts/bot/bot.ts` reuses beside the table of 10.2 the browser's own `client/blocks.ts` (`BlockClient`: dig, break,
place and door, with their predictions) and `client/invclient.ts` (`InvClient` over `net/invsync.ts`), so that a bot's
edits and ops leave through exactly the code a page runs. `use` of a chest or station is sent as `client/combat.ts`
sends it, which needs `three` and is not reused. Others are kept as the latest snapshot has them, not interpolated.
(b) `pillar(n, itemKey)` and `place(x, y, z, itemKey)` name the block to use: 10.2's `pillar(n)` has none. `goto` walks
along a breadth-first path over the bot's own blocks (steps up of one, drops of up to three).
(c) `silence(ms)` holds both directions of the socket and then lets everything through in order, as a link that stalls
and recovers does; `drop()` cuts the socket without a closing handshake, and the transport reconnects by itself.
(d) The runner is `npm run scenario -- <name> [--runs N] [--lag] [--keep] [--seed <text>]`. It builds the server alone
into `out/scenario/server` and starts it with `--harness --cheats --max-players 32` on a free port of 127.0.0.1, with its
data in a new folder under `.claude/mp-work/pad/scenarios/`. The seed is random unless given.
(e) Scenario `basic` uses the test commands of 10.1 (`caps 0 0`, `clearmobs`, `time day`) so that nothing but the two
players acts on the place, and `give` for the planks and the chest. In one early run a creature killed a bot between
two of its edits, and the host rightly refused the dead bot's next edit with an empty `rej`. "Back-fill" is read as
filling back the holes the bots mined, after Ada has come down by mining her pillar from under her feet.
(f) Scenario `abuse` measures the step p99 over every step from the bystander's entry into play to the end (the
malformed frames, the 10 s of floods and the two hellos), from `/stats`. Each malformed frame goes on a socket of its
own that was welcomed first (a hello variant is the socket's first frame), since the host closes a connection on the
first malformed frame; the scenario checks every frame `checkC2S` or the frame rules refuse was answered `proto`.
(g) `scripts/lagproxy.ts` reads the Stage 6 row's 150 ms +- 40 ms as a round trip, as R5 does (a dodge reaches the
host 75 ms later): each direction is delayed 75 ms +- 20 ms. A stall (250 to 400 ms, 2 % of segments read) holds the
segment and everything behind it, so the stream stays in order.
(h) No scenario of this stage failed for a defect in the server or the shared code: `basic` (three runs on random
seeds, and two through the lag proxy) and `abuse` (three runs) passed with zero `rej` and zero corrections on every bot.

D41. Stage 4, integration (2.2, 4.1, 8.1, 10.1, 10.2, 11). What the stage's checks found, and what was built to pass them.
(a) 10.1 says `T` works on a `?server=` join; the stage's check says no page has `window.T` unless the server was started
with `--harness`. Both hold this way: a server started with `--harness` adds `harness: true` to its `GET /info` answer (a
field 2.3's `{server, name, players, max, password}` does not list), and a page joined to a server installs `window.T` only
in a development build or when the page's own server says `harness`. `T.ask` on a server join still rejects.
(b) Golden on the server ("smoke `golden` passes against the server from a non-localhost address over plain http", 11):
`npm run smoke -- golden --server` builds the client and the server into `out/smoke/`, starts the server on every
interface with `--harness --cheats --seed golden` and a fresh folder under `.claude/mp-work/pad/smoke/`, and opens
`http://<the first non-internal IPv4>:<port>/?server=<same>&name=Golden`; `--server http://h:p` uses one already running.
The script and `scripts/golden/baseline.json` are the solo ones. Where the solo script reads the simulation through
`T.ask`, its server mode asks three read-only questions the server answers under `--harness` beside `/hash` and `/stats`:
`/ent?dim&x&y&z` (`{ent: {kind, data} | null}`), `/mobs?dim` (the active creatures) and `/homes`; its pokes (`caps`,
`clearmobs`, `fill`) are the commands of 10.1, sent at most one per 220 ms, since 4.1 drops `cmd` over 5 a second.
No question runs code sent by the page. `T.lib` (`BLOCKS`, `raycast`, `newRayHit`) gives a script the modules a
production bundle does not serve under `/src/`; golden reads them there in every mode.
(c) Scenario `basic` also restarts the server: Bram places one more block, and with both bots still connected the
runner stops the server with SIGTERM and starts it again on the same folder (`Ctx.restart()`). Both bots come back with
their tokens; the check is the same position, the same pack slot by slot, that block, and every chunk round the site
hashing as before on the host and on Ada. A server that does not save on SIGTERM fails it.
(d) A seed showed `goto` walking into a wall: the path dropped from a column into one whose cells at the old height were
solid (leaves over a slope), which a body cannot walk through. `Bot.flood` now takes a drop only when the column it
enters is open from the old feet down to the new ones. A walk that times out names where the body stood.
(e) D39 (w), the README's hosting section: written, with the flags, how a stop saves, the exit codes, the restore steps
and a systemd unit (`ExecStart` runs `node dist/server/main.js` so that `SIGTERM` reaches Node, `TimeoutStopSec=60`,
`StateDirectory=peopls-craft` so that `/var/lib/peopls-craft` exists and belongs to `User=`). The systemd lines were not run on Linux.
The storage's notices of D39 (w) still reach only the log.

D42. Stage 4, repairs after an independent check (8.1, 10.1, 11).
(a) A new world on the server was first written by the timed save, so a `kill -9` inside its first `--save-interval`
left only `server.lock`, and the next start made another world with another random seed. The server now commits the
new world once, right after `SimHost.start` (which says so in `madeWorld`) and before it listens, and refuses to start
when that commit fails. Solo and the tests' hosts are unchanged. A crash in the first minute still loses what was done
in it, as 8.1 says; it no longer loses the world.
(b) Scenario `basic` looked for its site only on ground the bot could walk to, and walked blindly 24 blocks at a time
when there was none; seed `28194513` spawns on a steep slope above a river, the walk went into the water, and the run
gave up after six tries. When no site is in reach it now levels a pad where Ada stands with the `fill` of 10.1 (stone,
then one layer of dirt, then air 14 high, 9 by 9), as golden and closetab level theirs, and every check runs on it
unchanged. The walk is gone. The three `fill` commands are spaced 400 ms apart because the five commands before them
empty the `cmd` bucket of 4.1.

D43. Stage 4, read by independent readers (4.7, 7.9, 8.1). What their findings showed wrong, and what changed.
(a) The cost of `chunks` messages was not bounded by the subscription range, as D36 (j) says it is. The subscription
map was, but the queue of loads behind it took one entry per `sub` triple: a client that sent the same chunk with the
same nonce 1,024 times a message, at the 12 messages a second the bucket allows, grew the queue by about 8,000 entries a
second, every step sorted all of it, and each copy sent the chunk's `ce` once more. The queue of a connection in
`hostchunks.ts` is now keyed by chunk, so a repeated `sub` replaces the entry and the queue never holds more chunks
than the subscriptions; an `unsub` takes its chunk out of the queue too. A repeated `sub` still re-sends the chunk once,
as 4.7 says.
(b) A seat taken by a hello could be held for ever (4.2, 7.9). The `idle` close counts from the last move and is skipped
while a player is loading, a loading client sends no moves, and a socket that answers the server's pings is never
silent; so a client that said hello and never `ready` kept its player online and seated, and `maxPlayers` such
connections filled the world. The host now also closes with `idle` a connection whose player has been loading without
a `ready` for the current `tp` for `LOAD_CLOSE` (120 s, in `protocol.ts`), and parks the player as the 30 s rule does.
It is counted in host steps from the step the wait was first seen, since moves sent while loading refresh
`lastMoveTick` and are then dropped (4.5 step 1). A client that has said `ready` and waits for the host's own sim
chunks is not counted. `idle` stays a code the client retries on, so a slow client that is closed starts again.
(c) A damaged region could stop the storage queue for good (8.1, 3.6). A `loadChunk` that found a bad CRC queued the
repair behind the queue while its unfinished read stayed the region's pending read; a commit already running in the
queue that reached the same region waited on that read, and the repair waited on the commit. Every later commit and
backup, and the save on `SIGTERM`, hung behind them. A pending read in `diskstorage.ts` now only reads and decodes and
never waits for the queue; a caller that finds the file bad repairs it itself when it runs in the queue (a commit) and
otherwise queues the repair. A queued repair reads the file again first, since a commit may have written a good one
while it waited.
(d) A repaired region could lose the backup copy it was given (8.1). The bad file was renamed aside first, and the
backup copy was written back only when the repair was not made inside a commit and the write succeeded; otherwise
the copy lived only in memory, and once a stop, a failed commit followed by a stop, or the 5 minute sweep took it from
there, the region had no file and read as unedited. The next commit then wrote it from nothing, and its chest and
items were gone. A region with a bad CRC or magic is now copied to `.bad-<stamp>` rather than renamed, and the backup
copy is always written over it with a rename, so the file is never missing: until that write succeeds the bad file
stays in place and the next read repairs it again from the backup. A region that no backup holds is still renamed
aside, since counting as unedited is then the result. This departs from the "Rename it" of the 8.1 table in that one
way, which leaves the same files behind when nothing fails.
(e) A player file had the same fault as (d) (8.1). It was renamed aside before the backup copy was written back, and
when that write failed (a full disk) the copy was used from memory only; a stop or a power cut before the next commit
that succeeded left no `players/<id>.json`, and the next join gave the player a fresh character with the backup still
holding a good one. The bad player file is now copied to `.bad-<stamp>` and the backup copy written over it with a
rename, so until that write succeeds the bad file stays and the next join repairs it again. A player that no backup
holds is still renamed aside. The same departure from "Rename it" as (d).
(f) A crashed server's lock was not always taken over (8.1 start-up). A lock was judged live when a process with its
pid was alive, and nothing compared it with the server's own pid: in a container where node is always PID 1, or after
a power cut when the next boot gives the server the same pid or gives that pid to another program, the new server
refused to start until someone deleted `server.lock` by hand. `server.lock` now holds three lines: the pid, a mark of
the machine's boot (Linux's `boot_id`, elsewhere the boot time to within 30 s) and a random nonce. A lock with this
process's own pid is live only when this process took it, and a lock written in another boot is stale whatever its pid
names. A lock of the older one-line form is still read by its pid. The extra lines depart from "pid of the running
server" in the 8.1 listing; the first line is still that pid.
(g) Two servers starting together could both take a stale lock (8.1, "the second refuses"). Each read the dead pid,
deleted the file and created its own, so the second could delete the lock the first had just made. A lock is now made
whole under a temporary name and linked into place, so it is never read half written, and a stale lock is replaced
only by the one process that creates its claim, `server.lock.take-<hash of the stale text>`, with `link`, which fails
for every other. The winner renames its own lock over the stale one only while the lock still holds a text it judged
stale; a claim left by a process that died before that rename is itself stale and is taken over through the claim of
its own text. Claims stay for an hour, for a server that read the same stale lock and is slow to try, and are then
deleted by the next server to take the lock. These files beside `server.lock` are not in the 8.1 listing.
(h) A stop did not retry the save that counted, nor report it (8.1 failure table). `main.ts` saved up to three times
while the clock ran and players were still connected, and only then called `SimHost.stop`, which told the players,
dropped them and saved once more; that save's failure was neither retried nor looked at, since `save()` never
rejects. What changed during the first saves, and what the drops changed (windows closed by `leave('drop')`), could be
lost on a full disk while the process exited 0. `SimHost.stop(tries)` now tells the players and stops the clock
first, then tries the last save up to `tries` times and resolves whether it was written; the server passes 3 and exits
with 1 when it was not. Solo and the tests' hosts pass nothing and save once, as before.
(i) A reconnect could end the session for good (4.2, 4.8). A game that stayed in play through an outage went on
numbering its ops from the old connection, and once the new socket was open its next op (a break, or the hotbar
selection that every scheduled `move` flushes) left before the welcome had been pumped. The host had set `ackSeq` to 0
in `bind`, closed the socket with `proto` "sequence out of order", and `proto` is final, so the page stayed on its
loading screen until it was reloaded. `Session.send` now drops a sequenced message while the connection has not been
welcomed; the welcome resets the inventory channel and its pending ops, as 4.8 says, so nothing dropped there was
going to count.
(j) The pause menu stopped the movement stream on a server (2.3, 7.9). `Game.paused` stopped the client's ticks, and
with them every `move`, whatever the transport; `pause` is not sent on `ws`, so after 30 s the host parked the player for
`idle` (minions gone, `pl del`, a world event ended), the client reconnected and loaded the world again, and the same
happened 30 s after each arrival while the menu stayed open. Any alt-tab opens it, since losing the pointer lock does.
On a server the pause menu now stops nothing: the ticks, and so the moves, go on under it as 2.3 says ("on a server Esc
opens the menu without pausing"). The menu sets `uiMode`, so no key or click reaches the body meanwhile.
(k) The client waited on saves a server never makes for it (4.3). A server ignores `save` from a socket and sends `saved`
only on local transports, so `Game.save()` always ran out its 5 s: the pause screen said "Saving..." and then "Could not
save just now", "Save and quit to title" hung for 5 s, and `session.unsaved`, true from the first sequenced message and
never cleared, made every reload or tab close ask "Leave site?". On `ws` `Game.save()` now settles at once and sends
nothing, the pause screen says "The server keeps this world", and `beforeunload` asks only for what is not saved on a
local transport; the prompt while the pointer is locked in play stays on every transport.
(l) Quitting to the title never sent `bye` (4.3). The page reloaded and the socket closed, so the host gave the player
the 30 s grace of a drop: a seat held, the roster unchanged, a boss fight waiting for it, and no save asked for. Both
"Save and quit to title" buttons now call `Game.quit()`, which on `ws` sends `bye` and waits, up to 2 s, for the host to
close the socket before the page reloads: a close from the client's side first would reach the host before the step
that reads the `bye`, and `forget` discards what a closed connection still had queued. Solo saves and reloads as before.
(m) A refused reconnect left the page saying it was reconnecting (4.2). The banner "Connection lost. Reconnecting..."
went only when a welcome came, and a close with a final code (`data` after the server was updated, `full`, `password`,
`name_taken`) was ignored once a game was running: the loading screen said why, the banner above it went on saying
"Reconnecting...", and nothing led away but a reload by hand. A final close now takes the banner down and puts a "Back to
the title" button under the loading screen, which loads the page again; the game is not taken down in place.
(n) A hidden tab could take a seat it would not use for two minutes (4.2, 7.9). Only an `idle` close waited for the page
to be shown; a drop, `shutdown` or `slow` seen while the tab was hidden dialled again at once. The host took the hello,
bound the player as loading and sent the welcome, but a hidden page draws no frames, so the session was never pumped
and `ready` never went back; the 30 s idle rule skips a loading player, and the browser answers pings by itself, so the
seat stayed taken until `LOAD_CLOSE` (D43 (b)) closed it, and with `maxPlayers` reached a friend was refused `full`
meanwhile. `ws-client` now waits for a hidden page to be shown before any retry, whatever closed the socket, and a
backoff that runs out while the page is hidden dials when it is shown. This departs from 4.2's list in that a hidden
tab told `shutdown` or `slow` retries when it is shown rather than at once; 7.9's "reconnects by itself when the tab is
shown again" now holds for every close. The first dial of a join is made whether the page is hidden or not.

D44. Stage 4, the abuse step p99 under a loaded machine (6.6, 10.2, 11). An independent check ran scenario `abuse` nine
times with the 1-minute load average between 8 and 11 and saw the step p99 over 10 ms in four (11.8, 14.1, 16.5 and
18.9 ms), while a control (the same server and bots, no floods or malformed frames) stayed under 3 ms. Timing each
phase of each slow step, with the process's CPU time and its context switches beside the wall time, showed the steps
over 6 ms using 0.5 to 2 ms of CPU and the rest off the CPU: preempted (involuntary switches, no voluntary ones), in
phases with nothing to block on, a drain of no messages included. No garbage collection paused for more than 1.3 ms.
What the abuse adds is about 90 sockets a second welcomed and closed, so a step wrote a frame to a socket for nearly
every message it sent (welcome, `st`, `stats`, `pl`, `error`, the close), and each write woke the receiving process in
the middle of the step on a machine with no core to spare. A `WsConn` now corks its socket at the first frame of a turn
of the event loop and uncorks it once that turn is over (`process.nextTick`): what the host sends in its steps, or in a
kick from a timer, leaves in one write per socket after the steps of that wake. The host's code, its send order and
the `Conn` interface are unchanged, and `buffered` counts the held bytes, so `BUF_CE` and `BUF_SLOW` still see them.
The step times of 6.6 item 3 therefore no longer hold the system calls of those writes, which follow the steps on the
same thread. Before the change this tree failed one run in three at load averages of 8 to 10, as the check had; after
it `abuse` passed 12 of 12 runs (step p99 1.4 to 7.2 ms) at load averages from 5 to 11. A machine loaded enough can still hold the tick thread off the CPU for longer than a step; the server cannot prevent that.

D45. Stage 5, lane A (7.1, 7.4, 7.9). Where the fighting rules are not what the sections say.
(a) 7.9 refund rule, "at that moment a participant is stalled or lingering, or `b.lost` is set". `Sim.park` takes a player
out of `realm.players` and suspends an emptied realm before it sets `parked`, and `leave` clears `stalled` first. So when
the last participant of a realm, one the boss was waiting for, is parked (the `idle` close or the end of the grace), the
boss is removed with the realm in that same call, before any hold could see the park and set `b.lost`. The rule therefore
also counts as interrupted a fight in which a participant the boss was waiting for at its last hold is now parked, absent
or being parked; and a participant counts as lingering only while it is still in the realm's list. Without this the
offering of a solo fighter whose link dies would never come back, which is the `stall` scenario.
(b) 7.1, minions "idle in place while the owner is stalled or lingering": a loading owner's minions still follow it (the
rule names only those two states). Drops and mail are taken by a player who is online, not stalled and alive (loading
included); the document names no state for "first player in reach with room".
(c) 7.4, `mail` "36 stacks at most": an item that fits in no stack of the 36 is lost. Stacks of the same item are filled
first.
(d) 7.4, `onMobKilled(realm, m)` takes no killer: who is paid is `eligible(realm, m)`, the keys of `hitBy` and then, for a
boss, its participants and every active player within 64 blocks (horizontal) of the boss or its altar.
(e) 7.9 and 7.2, the distances to the altar and the boss (the 32 of a summon, the 64 of scaling and loot, the 80 of a
valid target) and the 48 of `near` are horizontal, so a fighter on a ledge above the arena counts; the distances of 7.1,
the 110 of the spawn caps and the 20 of the spawn cell are in three dimensions.

D46. Stage 5, lane B (7.5, 7.6, 7.7, 7.9, 7.10, 9). Where the world rules are not what the sections say.
(a) 7.10, `SimPlayer.sleepAt: [number, number, number] | null` (3.3). "Sleeping ends when the player moves 0.3 blocks"
needs where the sleeper lay, and `SimPlayer` had no field for it. `useBed` sets it to the body's position when the player
lies down; `tickPlayer` ends sleep when the stored body is more than `SLEEP_MOVE` (0.3) blocks from it, in three
dimensions. It is read only while `sleeping` and is not saved (sleep does not outlive a connection: `leave` ends it).
(b) 7.10, the night check runs once a second from `Sim.step`, after the clock moves (6.1 step 6), and on bed use from
`useBed`.
(c) 7.10, "Breaking a bed block clears `bed` for every player in memory whose bed it was and toasts those online": the
once-a-second sleep check also looks at every bed of every player in memory whose chunk is a ready sim chunk of the
Overworld and forgets one whose block no longer has `use === 'bed'`, toasting "Your bedroll is gone." to its owner when
online. This holds for a bed gone by any path (a `fill`, an explosion) and lags the break by up to a second. `goHome`'s
re-check stays, for beds in chunks nobody holds.
(d) 9, `retCheck` in the Overworld. "A portal block of that gate's kind must be within 2 blocks of the spot": `retCheck`
is a boolean (3.3) and the realm the player came from is not kept, so in the Overworld a sheet of either kind passes; in
the Hollows and the Skyrift the realm's own kind is required. A Rift sheet within 2 blocks of a Hollow gate's return spot
is the only case that reads differently.
(e) 7.5, the `n` of a running event is held by `EventSim` and not saved. At construction it is read back from the goal
(`round((g / base - 1) / 0.5 + 1)`, `base` the one-player goal at the current difficulty), which gives the `n` it was
started with unless a boss fell during the event.
(f) 7.5, "runs while the Overworld has an online player; when it empties, a running event ends as lost" is read as: an
event ends lost when the Overworld holds no online player, lingering ones not counting. A wave waits while no Overworld
player is active (stalled ones count as online but give no centre).
(g) 7.6, the experience of a completed step is today's `15 + 6 x` the index after the step (`s.quest` once incremented),
which is what the code paid before; "15 + index x 6" read as the index before would pay 6 less per step.
(h) 7.10, "While only some sleep, a toast names who rests and the count": sent to the Overworld when the set of sleepers
or the size of S changes, not every second: "Ada is resting (1/3)", "Ada and Bram are resting (2/3)".
(i) 7.7, residents' bodies are looked at once a second (spawned when the home's chunk is ready, removed with `md 0` when
it is not); move-ins stay on today's 5 s cadence.
(j) 7.9 and 7.4, `mail` is handed over by `tickPlayer` to an active player as room allows, oldest first, each with the
pickup line `u`. No section said where the hand-over runs.
(k) 9, "Every gate and platform that `land()` writes is tested against the bodies of `realm.players` first": the search
skips a spot whose gate cells or sill would close over another body. The fallback platform (no land within reach) moves 6
blocks along x at a time, up to 8 times, until neither it nor its gate lies on anybody.
(l) 7.10 cheats: `kill` acts on the world's hostiles in every realm, with the caller credited only in its own realm;
`event` takes only `raid`, `moon` or `ashen` and otherwise answers `event raid|moon|ashen`; `flag` with no name answers
`flag <name>` (D36 (k)). Before, `event foo` set the running event to `foo`.

D47. Stage 5, lane C (2.2, 2.4, 2.5, 4.3, 4.6, 7.10). Where the social view is not what the sections say.
(a) 2.5, `render/mobView.ts` does not export `drawBoxes(batch, parts, pose)`. `render/playerView.ts` has its own box pass
over the same `Part` format, the same placement order (`Base * [parent joint] * T(p) * Ranim * T(o) * R(r) * S`), the
same `rigOf` parent links and `BoxBatch.add`; its pose is the player's (walk, swing, dig, use, sneak, sleep, death, away),
not the creatures' tag table.
(b) 2.5, held items: a pool of 8 meshes in `PlayerRender.group`, which the game adds to the scene beside the drops.
(c) 2.5, name tags: players get a pool of 8 tags of their own in `ui/hud.ts` (same `float tag` class, a name line and a
40 px health bar under it) beside the 10 townsfolk tags, rather than sharing those 10; the occlusion test is one
`raycast` (solid blocks only) from the camera per tag per 0.25 s, as 2.5 says.
(d) 7.10 and 2.3, keys: Enter, T and / open the chat line and Tab shows the player list from a capture-phase `window`
listener in `Hud`, not from `Game.onKey`. The listener does nothing while a window, the menu, the death screen or a text
field has the keys. V pings (4.3: "ping key (default V)"). The old command console of `Game` is gone; a window blur while
the chat line is open (or within 250 ms of its closing) pauses a solo world as the console's did.
(e) 4.3 `cmd`: a command typed in chat goes through `Game.cmd` (the same id counter as `T.cmd`), and its `cmdr` text is
shown in the chat log as a reply line instead of a toast.
(f) 2.2, the headless player-view scenario is `scripts/playerview.mjs`, run with `node scripts/headless.mjs --query
"quick=pview&fresh" --run scripts/playerview.mjs --out <folder>`. It takes screenshots for a person and fails only when
the second player never appears, so it is not one of smoke's scenarios (whose runner gives no `shot`).
(g) 2.4 and 4.6, other players' dig particles, cracks and splash are derived in `client/entities.ts` and drawn by
`render/playerView.ts`: the `dg` target is kept per slot (`Net.digs`, since the event can arrive before the body), chips
and a positional dig sound every `CHIP_T` = 0.22 s (the cadence of the local `Interact` dig tick), the crack stage from the
snapshot's dig byte (`crackStage`, the local overlay's `floor(progress * 8)`), up to 8 crack meshes in `PlayerRender.group`
with the crack shader of `player/interact.ts` copied (it is not exported there). A splash plays on the rising edge of
`PF_WATER` when the body came in faster than 3 blocks per second (the local rule), with the speed taken from the sample
before the one that sets the bit; the local head-crossing splash has no replicated input and is not drawn for others.
(h) 2.5 tests: the view rules are tested in `scripts/tests/social.test.ts` through the real `EntityStore` fed snapshots,
and through pure helpers exported from `ui/hud.ts` (`tagSight`, `tagText`, `tagFill`, `hudKey`, `screenAt`, `pingAt`,
`TAG_R`, `TAG_LOOK`) that `Hud` itself calls.

D48. Stage 5, integration (4.3, 7.4, 7.9, 7.10). What joining the three lanes needed beyond their own asks.
(a) 7.9, a lingering player "leaves snapshots": nothing told the others that its link was gone, so the list showed it as
in play for its 30 s. `where` now goes out while more than one player is seated (online or lingering) and at least one is
online, not only while more than one is online (D35), and still names only online players; `Social` marks a seated player
that the last `where` left out as `lost`, and the list shows it `away`, as a stalled body's tag does.
(b) 7.9, the boot refund: `SimHost.start` moves every `shared.summons` entry into `shared.owed` and awaits one full
commit before the clock starts, so a server writes it before it listens and a solo world before its first step. A commit
that fails there leaves the refund in memory for the next save, as any failed commit does.
(c) 7.4, parking: `Sim.park` mails the player's owned drops in its own realm before it leaves the realm's list, and an
emptied realm goes through `suspendRealm`, whose `realm.suspend` removes a boss by the refund rule (D45 (a)). Owned drops
in another realm still ticked go to `mail` within a tick (lane A's `DropSim`). The host's own mailing of parked players'
drops is gone.

D49. Stage 5, integration: the corrections scenario `basic` saw through the lag proxy (10.2, the Stage 6 lag row).
(a) On some seeds `basic --lag` ended with one or two corrections on Ada, always a `space` refusal while she mined her
pillar from under her feet. The host's log showed a falling `move` judged before the `edit` that broke the block under
her, in the same step, and the bot's trace showed it sending them the other way round. `scripts/lagproxy.ts` had put
each segment on a timer of its own; it kept each due time behind the one before it, but Node fires timers of different
lengths that fall due in the same millisecond in any order, so two frames a fraction of a millisecond apart could swap
(11 swaps in 2,000 segments in a check by itself). TCP never reorders a stream, so the proxy was at fault, not the host
or the bot. Each direction now has one queue and one timer for its head, and the end and the close queue behind the
data. On the seed that showed it (`39377506`), 4 runs after the change had no correction where 3 of 4 before had one or two.
(b) The same seed's site was sandstone, which wants a pick to drop anything (`canHarvest`), so a bot digging it by hand
picked nothing up and "Ada picked up the sandstone her block dropped" failed on every run. `findSite` now also wants
ground of `power` 0, as its "soft enough to dig by hand" meant; on that seed it levels the usual pad.

D50. Stage 5, lane D: the fighting scenarios `boss`, `rejoin`, `stall`, `lateloot` and `projjoin` (7.9, 9, 10.2, 11).
(a) Two more read-only questions beside those of D39 (v) and D41 (b), answered only under `--harness` (404 otherwise, as the
server test checks): `/players` gives every `SimPlayer` in memory (record id, name, slot, state `loading`, `active`,
`stalled`, `lingering` or `parked`, realm, position, health, level, experience, coins, item totals of pack and armour, and
`mail`), and `/shared` gives `shared.summons` and `shared.owed`. A scenario checks what the host holds through them: who is
stalled or lingering, a share under a record id, an offering in `mail`. A player that is not in the list is evicted.
(b) The scenarios set their scene with the test commands of 10.1 (`caps 0 0`, `god`, `gear`, `fill`, `tp`, `level`,
`heal`), and level a pad round Vanahar's altar 4 blocks north of the first bot. Where a bot must stand far off, a floored
corridor is cleared east of the arena and the bot is sent along it with `tp`; a wall 3 high at 9 blocks round the altar
keeps the walking boss (whose jump is 1.8 blocks) within reach of the altar, so that 76 blocks east of the altar is more
than 64 from the boss and inside the 80 of a valid target. Bots shoot along a ballistic arc led by the boss's velocity.
(c) `boss` reads "two of them shoot from 70 blocks" as: they never stood nearer than 64 blocks to the boss while shooting
(their average is about 76), for 16 s, longer than the 10 s a fall waits; maxHp stays 924 in every snapshot meanwhile.
They did not hit it before, so only their hits keep them in the count. The kill is made with them still out there.
(d) `rejoin` cuts the socket of a bot who never hits the boss and holds his link 18 s, so that the reconnecting
transport's hello arrives after the 10 s rescale; back inside the grace, with the same slot, place and `SimPlayer`, he goes
76 blocks off and is paid as a participant alone.
(e) `stall` fights alone and unprotected (level 40 for the health), so the realm empties at the park and the boss goes by
the suspension's refund rule (D45 (a)); a bot evicted by then has the offering in the `mail` of its saved record, which
the next join delivers with the pickup line.
(f) `lateloot`'s leaver closes its socket (not `bye`, which would end its part in the fight, 7.9) and is a participant only
by standing within 32 blocks at the summon. The arena is 50 blocks east of the spawn so that the newcomer does not land in
the fight; he goes 150 blocks off before the kill.
(g) `projjoin` calls Kankal up with the `boss 3` command (the third boss, the first with a spiral) and has Ada bring it
into its middle phase; Bram waits beyond `PROJ_R` until a spiral starts there and then walks in beside Ada, since a
spiral is thrown flat at the height of the one it is aimed at. Every projectile `hurt` he gets must have a `pe` with how 2
on him for a projectile he was sent a `ps` of; no `ps` may reach him from beyond `PROJ_R`; and some must come by the sweep
(the `ps` life below the kind's full life).
(h) No scenario of this step failed for a defect in the server or the shared code. Each passed three runs in a row, one at
a time, at 1-minute load averages between 7 and 31.

D51. Stage 5, lane D: the block scenarios `sameblock`, `chest2`, `chestbreak`, `embed`, `travel2` and `gatecut` (5.2, 6.1, 9,
10.2, 11).
(a) Two more read-only answers under `--harness` beside those of D50 (a) (404 otherwise, as the server test checks): `/drops?dim`
gives every item lying in a realm (id, key, count, position, owner), and `/shared` also gives `shared.gates`, the registry of 9.
A scenario's item totals are the packs, armour and `mail` of `/players`, the drops of `/drops` and the container's slots from
`/ent`. `/players` leaves out the cursor and the crafting grid, so a scenario adds a bot's cursor from the bot, or counts after
the window has closed and the cursor has gone back to the pack.
(b) `sameblock` digs each of 8 blocks with both bots and lets both break it in one turn of the event loop, so that both edits
leave before either client can have heard of the other's. They reach the host in one step, and `drainInboxes` takes
connections in join order (6.1): "the first `edit`" of 9 is the first one the host processes, which here is always the bot that
joined first, whichever let go first.
(c) `chest2` reads "200 racing ops each" as 200 ops per bot, one every 30 ms (under the 60 a second of the `seq` bucket of 4.1),
sent without waiting for an answer and drawn from what that bot's own view shows: shift-clicks both ways, stacks taken onto the
cursor and put down, `sort`, `stash`, `takeAll`, `gather`. That they raced is shown by an `st.box` arriving while the bot still had
ops in flight, at least 20 times in all. Both views and the host then agree slot by slot, and the totals are those before.
(d) `chestbreak` holds Ada's link for 150 ms (`silence`) from the moment Bram's breaking edit leaves, so that the shift-clicks she
sends before she hears of it all reach the host after the chest is gone; the `ack` of the `st {box: null}` that closes her window
names the last op the host applied before the break, which counts them.
(e) `embed` reads "logged off" as `bye` (parked, out of the realm's bodies). Before that, with her socket merely closed, it checks
that a placement into the cell of the lingering body is refused (9: lingering bodies count). "At most one `tp`" counts, for the
player who joins again, every `tp` after the welcome (the activation `tp`, which carries the spot `freeSpot` chose); for the one in
the doorway, every `tp` from the door's closing until he is out and walking.
(f) `travel2` and `gatecut` walk the bots into the sheet with W held. The sheet of a gate in its own realm cannot be broken
(`hard` -1), so `gatecut` reads "mined out" as its 14 frame blocks and the 4 blocks of the sill in front of it; the sheet hangs on.
The next traveller's `land()` then finds no entry and no footing in those columns, and raises a new gate wherever its search finds
footing.
(g) No scenario of this step failed for a defect in the server or the shared code. Each passed three runs in a row, one at a time,
at 1-minute load averages between 10 and 20.

D52. Stage 5, lane D: the scenarios `bed`, `sleep`, `latejoin` and `restart` (4.2, 7.10, 9, 10.2, 11).
(a) A defect in the shared code, found by `restart`. `net/ws-client.ts` waited for the `close` that a browser sends after a
failed dial; Node's `WebSocket`, refused a connection, sends `error` and never `close` (its `readyState` stays 0). A bot whose
server was down therefore sat on each refused dial until the 6 s silence watchdog gave it up, and dialled 0.5 s and then about
7.5 s after a stop instead of 0.5, 1, 2 and 4 s. An `error` on the transport's current socket now counts as its loss, as a
`close` does; the generation guard makes the `close` a browser sends after it a no-op. `server.test` drives a socket that
errors without closing and gets the backoff of 4.2 (it failed before the change). The bot's tap also forgets such a socket.
(b) More read-only answers under `--harness` beside those of D50 (a) and D51 (a): `/players` also gives `bed`, `sleeping`
and `buffs` (seconds left by key), and `/shared` also gives `clock`, the flag set, `quest`, the event (`a`, `k`, `g`) and
the world spawn. The runner's `restart` takes `kill` (SIGKILL), `samePort` (so that clients come back by themselves),
`downMs` and a callback run while the server is down; a bot can keep more chunks than it plays in (`radius`), hold back
its `ready` (`holdReady`), and records when it dialled and the `boot` of each welcome.
(c) `bed` reads its case of 9 in both branches. Online: two players set one bedroll; a third party's break clears both
beds with the toast, and the owner's next death goes to the world spawn (a death with the bed in place first wakes her
beside it). On disk only: the owner sets a new bed, walks 240 blocks west, says goodbye and is evicted; the bed is broken
and the other player leaves, so the Overworld is suspended and no sim chunk holds the bed. Back, her record still names
the bed; nothing looks at it until her death, when `goHome` sends her there loading (`pendingBed`), finds no bed, and
lands her at the world spawn with "Your bedroll is gone. Returned to the world spawn." Deaths are falls of 30 blocks under
a column the scenario clears, so that a tree cannot break the fall; the long walk west is a `tp` in creative onto a floor
the scenario lays, whatever the ground there.
(d) 9 has no case about sleep, so `sleep` checks the rules of 7.10: a spawn point by day; refusals with a hostile within
14 blocks and with an event running; the count toasts; a sleeper woken by moving half a block; three nights that pass
without a stalled player (morning within 1.4 to 3.5 s of his link going silent: the 1.5 s of the stall and the next check), with every Overworld player asleep while one
is in the Hollows, and without a lingering one (the count then reads 1/2); each time the clock at `floor + 1.02`, `dawn`
for 180 s on exactly the sleepers, the banner to the Overworld only, and the bots' own clocks equal to the host's.
(e) `latejoin` lays stone under the 81 chunks round the spawn (between 390 and 730 KB of edit sets on these seeds) and has
the newcomer keep 15 x 15 chunks. "Nearest chunks first" is checked as 4.7 orders them, by Chebyshev ring from the chunk of
the stored position: the 25 chunks within 2 all came before any chunk 5 or more away, and no chunk after one more than a
ring farther. "Paced": no `ce` carried more than 32 KB of data unless it held one chunk (17 to 31 messages). "Invisible to
creatures and cannot be hurt" is held for 6 s with three Kantak standing at the landing; once he says `ready` they hurt him
within 2 s.
(f) `restart` checks what 9 promises a player can see and the host holds, except projectiles: the harness has no question
for them, and the bots fire none. The thrown planks are lost with the drops, as 9 says. In the six crashes of the three
runs the summon's own commit was always written within the 0.2 s, and no `commit.json` was left at the kill, so the
branch "not in the commit" and the journal replay did not occur here; the scenario accepts either branch and checks one
offering in all. `disk.test` covers the replay.
(g) Noticed and not changed, since no scenario fails on it: `trySummon` takes the offering before `mobs.spawn`, which
returns null when the creature pool is full, so a summon into a full pool loses it.
(h) Each scenario passed three runs in a row, one at a time, at 1-minute load averages between 7 and 17.

D53. Stage 5, repairs after an independent check: `boss`, `chest2` and the refund rule of a wipe (7.9, 11; amends D50 (b)
and (c) and D51 (c)).
(a) `boss` passed 5 of 8 runs. The premise of D50 (b) is false: the wall does not keep a walking boss by the altar. An
archer at 76 blocks is inside the 80 of a valid target, so the boss chose one 4 times in 10 at an attack's choice and
walked at the east wall, where an arrow coming down from 76 blocks meets the wall's top before the boss (logged: no hit in
the first 4 s of the shooting). After 2.5 s pressed against it, the walker's stuck rule (`boss.ts`, kept from solo) puts it
within 6 blocks of its target, which for an archer is the corridor or the hill beside it, and for Ada can be outside the
wall. The archers now stand 84 blocks east of the altar, past the leash: the boss never chases them, stays inside the
wall with Ada, and they are at least 75 blocks from it while their hits keep them in `n`. They still are participants (by
the summon) and are paid at the kill. The host holds chunks only within 5 of a player, so before the summon Cyd stands at
the end of the corridor while it is carried on to 87 blocks (`lengthen` in `arena.ts`), and the corridor is cleared 14
high, as the arena is, for the higher arc. `rejoin` keeps 76. The stuck rule itself is not changed.
(b) `chest2` failed its own race count in 2 of 6 runs (8 and 14 against 20) and 3 of 3 here (5 to 10). On loopback an op
is answered within the host's step, and the two bots, on one event loop and one 30 ms clock, are acknowledged in the same
`st` that carries the other's change: an op is in flight when that change lands only by chance (Ada 0 in every run). Without
`--lag` the bots now connect through the lag proxy at a plain 60 ms round trip (no jitter, no stalls), so about two ops of
each are always in flight: 169 to 206 per bot in three runs, with every slot and total as before. Through `--lag` it
counts 143.
(c) No test covered "no refund for a party that wipes while connected" of 7.9: a change in `interrupted()` that refunds a
connected party all dead kept every test green. `coop-fight.test` now kills both fighters with the boss's blow while
connected and lets it withdraw with no refund, then the same with one dead and the other walked away; with that change
it fails.

D54. Stage 5, a second repair of `boss` after an independent check (7.9, 11; amends D50 (b) and D53 (a)).
`boss` failed "maxHp stayed 924" in 2 of 7 runs at a load under 4 (seen 924 then 672, and 924 then 420), and here once in
3 a later check ("Cyd hit it 0 more times in the kill"). The sim was right: an archer past 64 blocks counts only for 20 s
after a hit, so one who goes 10 s from leaving without a hit lowers `n`. The archers missed for two reasons, read from the
host's boss position logged every 500 ms. (a) The corridor was 7 blocks wide and the walled arena 17 inside: when the boss
stood more than 3 blocks north or south of the altar, the line from 84 blocks crossed the ground beside the corridor, and
in those stretches no arrow arrived. The corridor is now cleared as wide as the wall (9 each side of the altar's line).
(b) The shot was led by a velocity smoothed from snapshots. Vanahar charges for 1.2 s and then stands; over a flight of
about 2 s a lead taken in a charge lands where the boss has stopped short of, and the next shots, aimed while the smoothed
velocity decays, miss it standing. Shots are now aimed where the boss stands, unled. Together: 11 to 13 hits each in the
16 s against 3 to 8 before, the first within 3.7 to 5.4 s of leaving. The scenario now also checks, for each archer, that
it never went 10 s without a hit from the moment it left, so that the premise of "still 924" is shown and not assumed.

D55. Stage 5, repairs of `latejoin` and `projjoin` after an independent check (9, 11; amends D50 (g) and D52).
(a) `latejoin` failed "every chunk of the base came with its edits (80 of 81)" once in 2: the first `ce` of one base chunk
carried rev 0. The chunk service was right. The base is stone laid 8 to 30 blocks under the landing, and under a hill
that slab can already be solid stone; a `fill` that changes no cell makes no edit, so the chunk stays at rev 0. Seed
240187633 shows it every time (chunk -2,4: the host's hash the same before and after the fill). The base now also has one
layer of bricks at its floor, a block the generator never lays, so every one of its 81 chunks is edited. With that seed,
and in 3 runs on random seeds, it passes.
(b) `projjoin` failed "Bram was hit by 5 projectiles" once in 2 (4 in the 90 s). Bram is no participant until a shot of the
boss hurts him, so until then every attack is aimed at Ada, who is in god mode: a shot that meets her body ends there.
Counted over 4 runs, she took 11 to 19 of the shots that ended on a body against Bram's 0 to 7, and with Bram standing
1.5 blocks east of her, a boss to the west had her between them. Bram now keeps 1.5 blocks from Ada on the boss's side,
read from his snapshot every 250 ms: 5 hits in 11 to 25 s of the stay in 6 runs, against 11 to 40 s and more than 90
before. The 7 runs before that change showed a second fault in the scenario: the sweep check got 0 late projectiles once and 1 once,
when the spiral began 97 to 99 blocks from him. A spiral's shots fly 9 blocks a second and a late one is told 0.3 s after
it was fired or more, so a spiral begun under 99 blocks off reaches his `PROJ_R` too soon. He now waits for a spiral
begun more than `PROJ_R` + 4 off, standing `PROJ_R` + 12 from where the boss was: 16 to 80 late in 6 runs.

D56. Stage 5, repairs of the co-op rules after an independent reading (2.4, 4.3, 4.5, 4.6, 7.4, 7.5, 7.9, 7.10, 9, 10.1).
(a) The overworld's event was touched by boss fights in other realms. A boss's adds are marked `event`, as an event's
creatures are, and every kill in any realm went to `events.onKill`, so sporelings Cyd killed in the Hollow broke Ada's
raid in the overworld and paid it. Summoning a boss anywhere ended the overworld's event, and `onBossGone` removed adds
only while no event ran anywhere, so a Hollow boss's adds stayed after its kill or withdrawal while the overworld had a
raid or a dark moon. Solo none of this could happen: an event ends when no one is online in the overworld. Now
`onKill` takes the realm and counts only overworld kills, only a summon in the overworld ends its event, and outside the
overworld `onBossGone` removes every creature marked `event`. `coop-fight.test` covers each case.
(b) Thorns could kill a creature or a boss inside its own damage loop, and the loop went on: the dead creature's touch
hurt the players after the one whose thorns killed it, and a boss killed at a slam's impact went on striking and then
fired its ring of rootspikes after `onBossGone` had cleared the realm's shots, so they flew after "has fallen". Every
loop that hurts players (a creature's touch; a boss's charge, slam, burrow and touch) now stops when the creature is no
longer active, a slam fires its ring only from a live boss, and the rest of the tick is skipped for one thorns killed.
`coop-fight.test` covers a Kantak and Vanahar's ringed slam.
(c) A clean stop lost every owned drop still on the ground, boss loot included. `stop()` kicks each connection, which
makes its player lingering (`leave(p, 'drop')`), not parked, so neither the parking's `mailDrops` nor a realm's suspension
ran, and the last save held the drops in no record: after a kill in the seconds before Ctrl-C, both fighters had the
experience, the coins and the `boss:n` flag but none of the items. `stop()` now calls `Sim.holdOwned()` after the kicks and
before the last save: every owned drop of every realm goes to its owner's `mail`, or to `shared.owed` for an owner not in
memory, as a suspension does. `host.test` stops a host with two players' owned drops and one for an absent id lying about.
Knocks stacked without limit: each blow added 2 blocks to the speed budget and the refill never clipped it, so five
minutes against a cactus banked a thousand blocks that one move could spend; and every move within 1 s of a blow was
free of the rise limit and took a new base, so the same cactus let a body go 300 blocks straight up. A knock now tops
the budget up to its cap plus 2 at most, and a hurt raises the rise limit by 2 blocks without taking a base
(`movement.test`).
A solo quit to title never stops its host (the page saves, then reloads), so it lost them the same way; its `save` now
carries `quit: true` and the host calls `holdOwned()` before that save. `host.test` quits and reopens a solo world.
(d) Whether a boss's blow or shot made its victim a participant was read from `hurtTick === tick`, which a hurt earlier
in the same step (a creature's touch, lava, a damaging block) also sets. A bystander in i-frames whom the slam or a shot
then struck for nothing joined `parts`, became a valid target and was paid at the kill. `hurtPlayer` now returns the damage
taken (0 for none: god, creative, out of play, dead, i-frames, a dodge), and the boss's `strike` and its projectiles add
the victim only when it is more than 0. `coop-fight.test` puts a player in i-frames in the tick of a touch and of a shot.
(e) A full drop pool (480) gave up its oldest drop whatever it was, so another player's mining or an event's kills could
destroy someone's owned boss loot lying by the arena; 7.4 lets an owned drop leave play only into `mail` or
`shared.owed`. The pool now gives up its oldest shared drop, and only a pool holding nothing but owned drops gives up its
oldest owned one, posted to its owner as one that leaves play. `coop-fight.test` covers both cases.
(f) A departure from 7.9. With no valid target the boss holds: it neither moves nor chooses an attack. Blows still
landed, so a participant standing past the 80 blocks of the leash could shoot a held boss at no risk; one who stepped
within the leash for half a second every 9 s kept the hold from running out, and left again before any wind-up ended,
until the boss died. A holding boss is now hurt only by a blow that makes its giver a valid target: a player who is
active, alive, not hidden, in its realm and within the leash (a blow with no player behind it lands as before). A
bystander walking up to a held boss therefore can still join by hitting it. The leash, the hold and the withdrawal after
10 s are unchanged: archers past it shoot as before while someone within it keeps the boss fighting (scenario `boss`), and
when nobody is left within it the boss withdraws whoever still shoots, with no refund for a party that is connected. The
other reading, that a recent blow from anywhere makes its giver a valid target, would send a walker after archers 84
blocks out, the chase D53 (a) moved them out of the leash to stop. `coop-fight.test` covers the archers of `boss` after
Ada's death, the lone archer stepping in and out, and a newcomer's blow on a held boss.
(g) Death did not end a dig. `onDeath` left `p.dig`, and `onDig` dropped a stop from a player out of play before clearing
it, so the stop a client sends once as it turns inactive was lost: after Bram died mid-dig, every snapshot to Ada kept his
`PF_DIG` flag and a dig byte climbing to 1, and her `Net.digs` kept the block, so she saw a full crack on a block 20 blocks
from his respawn, chips and a dig sound, until his next dig. The same held for a stop sent while loading after a
crossing, and `onEdit` could then take the old realm's break time for the same cell in the new one. A stop is now heard
whatever state the player is in, and `actions.ts endDig` (clear `p.dig`, send `dg` off to the observers of its cell) runs
at death, before a crossing leaves the realm, and with every `tp` that sends the client back to loading.
`coop-world.test` covers a death mid-dig and a stop from a stalled player.
(h) A connection lost mid-dig cleared `p.dig` without a `dg` off, and a lingering player gets no `pl del`, so a resume in
the grace, which keeps the slot, found the observers' stale `Net.digs` entry and showed chips and dig sounds on the
returning body. `leave` now ends the dig with `endDig`. `coop-world.test` covers a drop and a resume.
(i) A departure from 3.6. `retCheck` was not saved, so a crossing to a `portalReturn` spot cut short by a save and a
reload (a stop before `ready`, or a link lost and the player parked and evicted) skipped the return check of 9: the
record held `arriving -1` and the spot, and after the reload the player stood where a gone gate had been, with
`portalReturn[dim]` still pointing at it. `PlayerRecord` gains `retCheck?: true`, written only while the check is still
owed and read back by `join`; a record without it is one with no check owed, so every record saved before reads as it did.
`coop-world.test` saves and reloads a player sent to a spot with no sheet beside it.
(j) A way home to a bed in a loaded area skipped the position check of 4.5. `goHome` stood the body on `standSpot` and sent
`tp {load: false}`, so it never went through `arrive`, and a bed with no room on any of its 8 neighbours put a 1.8-block
body at the bed cell's y + 0.6, into a ceiling two blocks up, freed only by the embedded rule 3 s later. `goHome` now runs
`checkPosition` before that `tp`, which then carries the free spot. `coop-world.test` covers a respawn and a recall to a
bed walled in on all sides.
(k) Another player's dig was drawn from `Net.digs` alone, which only a `dg` off or a `pl del` cleared, and the off goes
only to those within `DIG_R` of the block: Ada, who got the `dg` on at 45 blocks and walked to 50 before Bram let go,
kept the entry, and once back saw chips and heard a dig sound off that block every `CHIP_T` until his next dig, though
every snapshot she had of him showed `PF_DIG` clear. A tick's fx are sent before its snapshot (4.1), so a snapshot
showing a player without `PF_DIG` now drops his `Net.digs` entry, and `placePlayer` draws a dig only while the sample it
shows has `PF_DIG`. `snap.test` covers a stop told to nobody.
(l) A chat line was checked only for its length and told to everyone as sent, and a log row has `white-space: pre-wrap`
and no clip, so a raw client drew what it liked over every screen: 199 line breaks and an `x` made a row about 3,400 px
tall covering the view for its 12 s, five times every 5 s within `CHAT_PER_5S`; `hi\nAda: meet me at the portal` put an
unprefixed second line, read as Ada's, inside Cyd's row; and `a` with 199 stacked marks drew a smear hundreds of pixels
high over the other rows and the HUD. The host now tells `actions.chatLine(text)`: every run of control characters (C0,
DEL, C1) and line or paragraph separators becomes one space, a base character keeps at most 4 marks (enough for any
script's vowel signs and accents), the ends are trimmed, and a line with nothing left is not told. The log row also
clips what overflows it. Notes and command replies, which the host writes itself, are untouched. `coop-cross.test`
covers line breaks, controls, a stack of marks, Devanagari and a line of nothing but breaks.
(m) `fill` checked each corner against `XZ_MAX` and set the whole box inside the step that ran the command, and nothing
bounded its size, so on a `--cheats` server any player's `/fill -500000 0 -500000 500000 255 500000 stone` held the
host in one step for about 2.5e14 cells: no snapshot or answer went out again and every link timed out. A box of more
than `FILL_MAX` = 32,768 cells (Minecraft's own limit for its fill) is now refused whole, with its usage and the limit as
the answer. The one box of a scenario over it, a 16 x 23 x 144 column of `latejoin`'s base (52,992), is now filled in two halves
along z; the largest left, of 26,496 cells, is one of those halves. `coop-world.test`
covers a box over the limit, the box of the report, and one of exactly 32,768.
(n) A departure from 6.4. The snapshot left out every loading player, so bit 11 of a player's flags was never sent and
the player list's "arriving" never showed: while Bram rose again at a bed out of the loaded area, or came back through a
gate, Ada's list gave his realm and no state, and his body went from her view after two snapshots and came back when
his load ended. A loading player now stays in the snapshot, flagged loading, unless his footing is still to be found
(`arriving >= 0`): that body stands at a placeholder in the air (the world spawn at `SEA + 60`, a new realm at y 120) and
is still left out. A resume, a bed far away and a gate's spot (`retCheck`) are real places. Placement and gate checks
already test the bodies of loading players (9), so a body others see is one the host also counts. `snap.test` covers a
player loading at a bed and one sent to the world spawn.

D57. Stage 6, the soak's measuring tools (6.5, 6.6 item 3, 10.2, 11).
(a) The phase timers of 6.6 item 3 are nine, the rows of its table: `inbox`, `chunks` (the connections' subscription
service and the sim's chunk step with its arrivals), `players`, `creatures`, `projectiles`, `drops`, `world` (block ticks,
portals, fluids, events, townsfolk, quests, sleep), `snapshots` and `fxstate` (the state the sim builds in `replicate` and
the flush of state, `b`, fx and `ce`). They live in `sim/phases.ts`; the clock is the host's, handed to the sim as
`Sim.timing`, which is null until `SimHost.meter()`. The first reading of `/stats` (under `--harness`) or of `/tickstats`
calls it, and it stays on: a host nobody reads runs each phase behind one null test and reads the clock twice a step, as
before (`host.test` counts the reads).
(b) Bytes per stream are counted where a `WsConn` serialises a message, the payload without the frame's header, by the
six streams of 6.5 (`snapshot`, `fx`, `st`, `b`, `ce`, `other`; the Stage 6 row's "chunks" is `ce`). `Conn.sent` is set by
`meter()`, for every connection then open and every later one; a local transport serialises nothing and counts nothing.
(c) The host counts the wakes of its real clock that give a backlog up (`stats.skips`, `stats.skippedMs`): "no dropped
backlog" is that count staying at 0. `/stats` also gives `skips`, `skippedMs`, the server's `rss` and `heap`, the active
creatures, projectiles and drops, `phases` and `conns` (bytes by stream per connection with a player), takes `since=<step>`
for the steps after an earlier reading, and with `raw=1` the step times themselves.
(d) The runner hands the flags it does not know to the scenario (`Ctx.args`). `npm run scenario -- soak [--minutes 30]
[--bots 8] [--csv out/soak.csv]`.
(e) "Each at a 12-chunk subscription view": `Bot.view` subscribes the 25 x 25 chunks round the bot, as a page at view 12
does, and generates only those within `radius` (2), which physics needs; the host's cost is the same, and eight bots in one
process do not generate 5,000 chunks.
(f) The soak levels a field 73 x 41 round the spawn (stone, dirt, air 12 high), gives each bot dirt, planks and the kit of
`gear 2`, sends it to its own home there with `tp`, and leaves the world's creatures on, calling up a Kantak, a Nihirakka or
an Angar beside a bot with none near, at most once in 40 s each. The bots are in god mode: a death would stop a bot's
script, and the hurt and knock of a blow are not what the soak measures; creatures still chase and strike them. A bot's
round: walk anywhere on the field, mine beside its feet and fill back, set two planks and take them back, pillar 3 and
mine down, fight the nearest hostile creature (arrows at 6 to 20 blocks, the sword within reach, never faster than the held
weapon's rate). An action that cannot be done where the bot stands is given up and counted.
(g) The criteria are read so: step p99 and max over every step from the first row to the end (the field's fills and the
joins come before); corrections and `rej` counted from the first row (the `tp` home counts as a correction on the bot);
"flat" as 6.6's growth over the last 10 minutes under 5 %, the median of the first three rows of that window against the
last three, and for a run under 20 minutes its second half; no `rej` at all, since the soak has no deliberate same-block
race; equal world hashes as every chunk each bot has generated against the host's `/hash`, after the bots have settled.

D58. Stage 6, what stage 5's checks left open, closed before the soak is measured (4.3, 7.4, 7.5, 7.9, 10.1, 11).
(a) `hash cx0 cz0 cx1 cz1` checked each corner against `XZ_MAX >> 4` and nothing bounded the box, so on a `--cheats` server
`hash -31250 -31250 31250 31250` looped about 3.9e9 times in the step that ran it, as `fill` did before D56 (m). A box of
more than `HASH_MAX` = 1,024 chunks, the bound the harness's `/hash` already had, is now refused whole with its usage and
the limit. `coop-world.test` sends that box, one of 33 x 32 and one of exactly 32 x 32.
(b) The test of 7.4 through the host that a newcomer on a parked fighter's slot gets none of that fighter's share
(`coop-cross.test`) looked only at heartroot. It now also holds the newcomer's level, experience, coins and mail as they
were before the kill, wants coins in `shared.owed` beside the experience, and wants the returning fighter's experience
and coins raised by his join. No code changed: the shares were already keyed by record id. A planted fault that paid the
experience and coins of an absent id to everyone else in memory, and left the items alone, passed the old test and fails
this one; `coop-fight.test` already checked all three in the sim alone.
(c) The cheat `event` started an Overworld event during an Overworld boss fight, and the cheat `boss` called up a boss in
the Overworld beside a running event. In the Overworld a boss's adds and an event's creatures are both marked `event`,
so with both running the adds counted toward the event's goal and its live cap, and `onBossGone`, which cannot tell them
apart and so leaves them all while an event runs (D56 (a)), left the adds standing after the kill or the withdrawal.
In play the two never meet: a summon in the Overworld ends its event (D56 (a)), and no dusk, dawn or moon starts one while a
boss lives there. The cheats now keep that rule: `event` answers `not during a boss fight in the Overworld` while the
Overworld has a live boss, from whatever realm it is typed, and `boss` typed in the Overworld ends a running event as lost,
as a summon does. Marking adds apart from event creatures was the other way; it would make a state that play never
reaches well defined, and nothing else needs it. `coop-fight.test` runs both orders, the boss killed and withdrawn, and
wants every add gone and the cheat working again once the fight is over.
(d) Three client changes of D56 had been checked only in Node; `scripts/playerview.mjs` (D47 (f)) now checks each in headless
Chrome and fails the run when one shows wrong, after taking every picture. Chat: a raw client sends 199 line breaks and an
`x`, `hi` with a forged `Ada:` line after a break, `a` with 197 marks, and a Devanagari line; each comes as one row 19 px
tall (one line), the marks cut to 4 and the Devanagari whole; a line of 199 marks put straight into the page's log, which
no host cut, still makes a row one line tall whose `overflow` is `hidden`, and the picture shows no smear over the rows
above. (A raw line must stay within `CHAT_MAX`: one over it is a malformed frame, on which the host closes the socket.)
Dig: Wren digs a block before the camera, the page shows its crack and chips; the host then clears his dig without a `dg`
off, as when the viewer had walked out of `DIG_R`, and within 0.5 s the page has no `Net.digs` entry, no crack and no
chips. With D56 (k)'s line in `client/entities.ts` taken out, this check fails. Arriving: the host sends Wren a `tp` with
`load` and his client holds its `ready`; his body is still drawn, the list says `arriving`, and once his `ready` goes the
word is gone. One thing was wrong there: his name tag said `Wren · loading` over the body while the list said
`arriving`, two words for one state. The list's word map is now `STATE_WORD` in `client/social.ts`, which `ui/roster.ts` and
`tagText` in `ui/hud.ts` both read; `social.test` wants `Bram · arriving` (it failed before) and the run checks the tag.
(e) Scenarios `abuse` and `basic`, six runs each with the 1-minute load average under 4 (MEASUREMENTS.md, Stage 6).
`abuse` passed 6 of 6 (step p99 2.26 to 3.11 ms). `basic` failed 1 of 6, and the failure was in the scenario, not
in timing: "Bram: could not place oak_planks" at the block he sets down before the restart (D41 (c)), on seed 228596104
every time. That cell, `(x + 2, g + 1, z + 1)` from the site, was added with the restart and never put in `PLACED`, the
cells `findSite` wants empty or replaceable, and on that seed a berry bush grows there, which a placement may not
replace. `PLACED` now holds it; the seed then finds another site and passes, and six more runs passed 6 of 6 at a load
of 2.65 to 3.36. `Bot.place` also names what the cell holds when it cannot place. Neither scenario failed for its timing at this load, so the stage 4 failures above a load of 8
(the step p99 of `abuse`, D44; a wait of `basic`) stay what D44 found: a machine with no core to spare.

D59. Stage 6, the first 30-minute soak and what it changed in the soak (6.6, 10.2, 11, R9).
(a) The first 30-minute soak, 8 bots against `npm start` on commit `510a4ea` (MEASUREMENTS.md, Stage 6), failed three
lines: step max 96.80 ms against 25, 5 skips (97 ms of backlog given up), and 11 `rej` on Cyd and 12 on Gro. The `rej`
came from the bots, not the host: god mode (D57 (f)) stops harm but not hunger, so about 1,400 s in every bot had starved,
died, and went on sending edits as a dead player, which the host refuses with no cells. A bot now types `heal` when its
hunger is under 8, as a player would eat; the soak still measures the host, and a refused edit of a living bot is still a
failure.
(b) The spikes behind the max and the skips fell in every phase at once and with drops of the server's RSS, which points at
the machine (memory pressure; 4.3 GB of swap in use) or the collector rather than at one phase's code. To tell the two
apart, `/stats` under `--harness` now also gives `gcN` and `gcMs` (the main thread's collection pauses so far, from a
`PerformanceObserver` started only under `--harness`), `gcMaxMs` (the longest since the last `since=` reading), `faults`
(major page faults) and `preempted` (involuntary context switches), and the soak's csv has `gc_n`, `gc_ms`, `gc_max_ms`,
`faults` and `preempted` per 10 s row. A server without `--harness` observes nothing.
(c) Not yet measured: the soak of (a) again with (a) and (b), and the other Stage 6 rows (lag, restart, plain http from the
LAN address, smoke `legacy` and `golden` in the final build, the 60 fps sum against the stage 0 control) and R9. A second
soak started on this tree ran into the machine's clamshell sleep at 00:31 (load average over 30 afterwards) and was
discarded, as was every timed run since: with its lid shut the machine sleeps about 16 minutes in each 17, and a
`caffeinate -s` assertion does not keep it awake. MEASUREMENTS.md, Stage 6, "Not proven", lists each open line.

D60. Stage 6, the soak's step max on this machine, and two scenario races (6.6, 10.2, 11).
(a) Scenario `rejoin` failed 1 run in 8 on `ac3ebd1`: Ada and Cyd shot the boss from about 800 hp to 121 to 181 in the
18 s Bram was away, and once it died before his return was checked, so "the boss counts him again" and every bot's own
heartroot failed. The two now hold fire while the boss, as Ada sees it, is under half its health, until Bram's return
has been checked; the kill afterwards is as before. Six runs of six passed.
(b) Scenario `soak`'s `mineAndFill` waited 1.5 s for a body to leave the hole and then filled it regardless; the host
refuses a block placed into a body, which gave Eir one `rej` in one run. The fill now waits until the cell is clear, as
`clear` judges a placement, and gives up after 15 s with the hole left.
(c) The step max and backlog lines of the soak row (25 ms; no skips) failed in five 30-minute runs on stalls that are
the machine's and not the host's: a step slow in every phase at once, single creature ticks of 22 ms with no page fault,
and a separate process running a fixed 2 ms sum that is itself held off the CPU for up to 171 ms with no soak running and
270 ms beside one, at load averages under 4 (MEASUREMENTS.md, Stage 6). Nothing in the host was changed for them. The
soak starts that process as a control and its csv gains `probe_max_ms` and `probe_over25` per row, with a closing line
giving the control's worst run and its count over 25 ms; the criteria and their thresholds are unchanged, and the soak
row stays unproven until it runs on a machine that does not stall a process this way.

D61. Step 4 (docs/world/play/plan.md A.1): a generator version in each world's record (3, 5, 8.1, 8.2, 8.4).
(a) A saved chunk holds only its edits, solo in the IndexedDB store `edits` and on a server in the region files; every
other cell is generated again each time the chunk is loaded, by the host and by every client, which compare hashes. A
structure row added to the generator would therefore be stamped into every unedited cell of every old world the next
time it loads, through and round what players built there, and a row changed in place would move cells under their
edits. The plan adds fourteen sites and changes the village and the eight floors, so every world made before step 4
would change under its players.
(b) The rule: `WorldRecord.gen` is the generator version a world was made with (`GEN` in `src/core/constants.ts`, 2 from
step 4). A record without it, which is every world made before step 4 (solo, migrated from the legacy build by 8.4, or
on a server), is version 1 (`genOf`). A world never changes version. Every chunk of it is generated by its version
(`genChunk(seed, dim, cx, cz, gen)`: the inline, pool and node-pool chunk sources, the server's generating threads, the
client's chunk workers and the legacy migration's diff), and the host sends the version in `welcome.world.gen` beside
the seed, so that clients and bots build the same ground; `PROTO` is 2. A row of `STRUCTS` carries `since`, the version
that first builds it: a world of an older version neither builds it, nor locates it, nor opens a sight on it. A row
changed in place reads the `gen` its build is handed. Old worlds keep the old rows also in chunks generated for the
first time, so that ground explored before and ground found later meet without a seam (half a village built one way and
half the other): a village found in an old world after step 4 has no hearthstone, and the test of plan D.4 for
`wardstone` in the hearth cell keeps `site:hearth` shut there.
(c) `GEN` is raised whenever a change moves a cell of ground a world already has. Version 2 stays open while step 4 is
built: its rows land under it one by one, and a world made by a build between them gains the later rows; it is fixed
when step 4 ships.
(d) Tests: `scripts/tests/genversion.test.ts` opens a server folder made by the commit before (21a018e, scenario
`basic`, seed "oldworld", kept as `scripts/fixtures/server-v1`), finds version 1, rebuilds its edited chunk to the hash
that build gave it with a row of version 2 in the table, shows the same chunk would change under version 2, runs it on a
SimHost and finds the record written back still has no version; a world made now is version 2 and keeps it.
`migrate.test.ts` does the same for `scripts/fixtures/legacy-v1.json` through IdbStorage, every cell of every chunk as
saved. `scripts/genhash.ts` hashes 2,000 chunks of each realm over 4 seeds for a version and lists the chunks that
differ from an earlier run: with no row of version 2 yet, versions 1 and 2 and the tree before both matched.
(e) A world of version 2 on is written with `format: 3` (`formatOf`, `src/sim/storage.ts`); a world of version 1 keeps
`format: 2`. A build from before versions reads only format 2 and would build such a world at version 1, laying its
edits over the old ground and saving them so; it refuses format 3 as newer (8.3) and changes nothing. This build reads
both, and a record of version 2 that a build of step 4 wrote in format 2 is written back in format 3 at its next save.
A world of version 3 (step 5's stores) is written with `format: 4` for the same cause: the step 4 build reads formats 2
and 3, builds at most version 2, and on its save would also drop the player and world fields of step 5 it does not
know, so it must refuse the world as newer. Each later version that changes the ground raises the format again.
`genversion.test.ts` checks every format against what the older builds accept.

---

## 14. Review log

Two critics read the previous version of this document against the code. Every objection was checked
against the source before it changed anything. 41 raised: 41 accepted (4 of them with a different fix
from the one proposed, 1 only in part), 0 rejected. The design above already contains each change; this
list is the record.

| # | Objection | Verdict | Reason and where it was fixed |
| --- | --- | --- | --- |
| 1 | A block placed where your own body just was is always refused (pillar jump, back-fill) | accepted | True on every transport: `interact.ts:104-107` retries each tick, `game.ts:607` passes on the first clear tick, the host's body was 1 to 3 ticks old. A `move` now precedes every action; own box shrunk 0.05 (4.5, 4.7, D15). |
| 2 | A player whose stored position is inside a block can never move | accepted | `clip` ignores overlapped boxes but the host's space test did not. Embedded rule, position check before every activation, body tests over all of `realm.players`, return check, `collapseGate` for all players (4.5, 9). Doors are not body-tested (as today); the embedded rule covers them. |
| 3 | Dig time and attack cooldown are judged by the spacing of two arrivals | accepted, different fix | Budgets in sim time (4.7, 7.3). The host does not integrate progress with its own flags, which are as stale as the arrivals; it holds the dig to `breakTimeMin` instead. `rej` and refused-action counts added to the lag run. |
| 4 | Single-record saves break atomicity (summon then `kill -9` duplicates the offering) | accepted | Only full commits exist; summon, `bye` and parking request one (3.6, 8.1, D16). |
| 5 | A record is dropped from memory before its commit is durable | accepted, different fix | No read overlay: records and edit maps are simply not evicted while `unsaved`, and a failed batch is re-taken, so storage is never read for a key with a newer version pending (3.6 rule 2, 7.9, 8.1). |
| 6 | `hello` is asynchronous; two sockets can join one record twice | accepted | Per-id join lock, bind with `epoch` and `ackSeq = 0`, inbox of a replaced socket discarded, socket generations in `ws-client` (4.2). |
| 7 | A silent link counts as online: the boss kills the frozen body, no refund | accepted | Stall rule from the movement stream, grace from the last move, boss waits for absent participants, keepalive 5 s / 10 s (4.1, 7.9). Cost stated in R13. |
| 8 | A container can be broken or replaced while open; ops are not re-validated | accepted | `window` holds the cell only; every op re-resolves entity, kind, chunk and distance; `closeViewers` before any removal or spill (5.2). `onBroken` copies stacks into drops (`drops.ts:34`), so the dupe was real. |
| 9 | Loot shares keyed by session slot go to a stranger or to nobody | accepted | Every per-player reference is a record id; shares of ids not in memory go to `shared.owed`, saved with the boss flag, paid at join (7.4, 7.9). |
| 10 | Inbound messages have no schema, coordinate or cost limits | accepted | `net/validate.ts`, `try / catch` per message and around the step, subscription range, `full` only from held sim chunks at 8/s, region directory listing (4.1, 4.7, 8.1). |
| 11 | The manual clock cannot be deterministic; `T.cmd` can hang | accepted | Job-count generation budget, awaited loads, `prepare()` while nobody is active, `&det`, `session.pump()` inside the frame (3.5, 6.1, 10.1). |
| 12 | Ops change state outside the reconcile base; `sort` uses `localeCompare` | accepted | Attributes, points and `sold` are in `st`; `buyBack` by id; code-unit compare (4.3, 5.2, 5.3). |
| 13 | Two subscription orderings end in a chunk that never becomes ready or misses edits | accepted | Nonce per subscription echoed in `ce`; `unsub` before `sub`; re-sub re-sends; a `ce` for a ready chunk is defined (4.7). |
| 14 | A predicted edit can be left unanswered; a reject chain leaves floating blocks | accepted | Sequenced messages are never dropped, `rej` with no cells means resync, `sel` coalesced, adjacency rule for placement (4.1, 4.7, 5.3). |
| 15 | Projectiles are announced only around their spawn point | accepted | Per-connection known set swept at 10 Hz; `ps` carries remaining life (4.6, 6.4). Cairnstar and prismray do reach 95 to 96 blocks (`mobs.ts:698-715`). |
| 16 | The gate registry is trusted without looking at the blocks | accepted | Registry hits are verified against frame cells and footing; entries are dropped when their cells change (3.2, 9). |
| 17 | Edit sets on join are unbudgeted | accepted | `ce` paced at `CE_BYTES` per tick under a 128 KB buffer, nearest first, encoded once per revision, never in the buffer in bulk (4.7, 6.3). |
| 18 | Solo: closing the tab loses up to 30 s | accepted | 3 s debounce, save on pause and hide, prompt while unsaved; residual loss stated; `closetab` smoke; R12 (8.2). |
| 19 | Boss scaling counts bodies within 64 blocks; the lost-connection refund flag is sticky | accepted | `n` also counts anyone who damaged the boss in the last 20 s (amends decision 16, D13); the refund depends on why the fight is ending, not on whether a link was ever lost (7.9). The arrow range in the objection ignores gravity (it is about 80 blocks for the weakest bow, not 136), which is still more than 64. |
| 20 | A chunk in dense form drops unopened generator chests | accepted, different fix | Promotion of in-memory generator entities at the conversion, rather than a per-cell comparison, which would re-roll loot for a chest the player emptied and replaced in the same cell (3.2). |
| 21 | Bandwidth table understates the worst case and `st` | accepted, different fix | Table recomputed from the caps of 7.2 and 7.5, hard bound stated, `st` costed, soak records bytes per stream (6.5). `st` stays a full replacement: a few kB/s for a building player is inside budget and keeps resync to one case. |
| 22 | A rate-limited `chunks` message is dropped and never retried | accepted | `chunks` is never dropped; client flushes at 10 Hz; host queues and paces; 15 s re-subscribe as a net (4.1, 4.7). `world.ts:197-235` does create records every frame. |
| 23 | `Chunk.rev` is already a mesh counter | accepted | The edit revision is `editRev` in `ClientVoxels`; `Chunk.rev` (no reader) is removed (2.3, 4.7). |
| 24 | Applying an edit set bypasses `hasEmit` | accepted | Single `ClientVoxels.write` path sets it; full arrays are scanned; test case added (4.7 rule 5). `light.ts:97` does skip chunks without it. |
| 25 | Decoding `st.inv` with `Inventory.load` would empty the grid and cursor | accepted | `assignWire` specified; `load` only for `PlayerRecord` (5.3). |
| 26 | Opening the Guide from a station, chest, forge or shop closes it on the sim | accepted | `tidy` op; the sim window stays; Back sends nothing (5.2). |
| 27 | Identity must hold for every slot array and container array | accepted | Reconcile writes element by element into the arrays `Windows` captured; one `view.box` per open container; forge `rev` bump (5.3). |
| 28 | Dig-time validation from current body flags rejects breaks finished in the air or under water | accepted | Same fix as 3: `breakTimeMin` and the dig budget (4.7). |
| 29 | A two-tick attack tolerance cannot absorb jitter and stalls | accepted | Same fix as 3: `actCredit` / `useCredit` (7.3). |
| 30 | The subscription cap is smaller than the records `World` keeps | accepted | No count cap: range check at `viewMax + 4`, host-side drop beyond `viewMax + 6` (4.7). `world.ts:345` keeps a square of view + 3. |
| 31 | A player saved while dead comes back alive with 0 hp | accepted | `Sim.join` sets `dead` from `hp <= 0` and sends `dead`; fixture and migration cover it (3.3, 3.6, 8.4). |
| 32 | The golden smoke cannot pass twice; stage 1 changes the random stream | accepted | The golden holds only probes no random draw can change, so it is recorded once (11, stage 0). |
| 33 | Stage 1b moves light-reading rules before the sim has light | accepted | `LightSource` interface in 1a, backed by real light in stage 1 and by the approximation from stage 2; "three rules" corrected to four (3.1, 7.8, 11). |
| 34 | Stage 2 lanes are not file-disjoint | accepted | Replication hooks in the entity sims, `rules.ts` additions, `client/api.ts` and the `interact.ts` split are done in 2.0 and frozen (11). |
| 35 | `T.step` / `simhash` determinism broken by wall-clock budgets and mesh timing | accepted | Same fix as 11 (10.1). |
| 36 | Saving through the sim worker on unload is unreliable | accepted | Same fix as 18 (8.2, R12). |
| 37 | "Stored on first data change" makes nests and forges dirty every block tick | accepted | `touchEnt` is the only promotion and dirtying path, called where `Game` sets `c.modified` today; timers never touch (3.2). |
| 38 | The portal timer pauses with Inventory or Guide open, which the sim cannot see | accepted | Bit 9 `uiOpen` of the move flags (4.5, 7.10). |
| 39 | The shared ray test reads the drawn yaw, which the document made view-only | accepted | The sim keeps and eases `ry`; each side tests the head where it has it (2.3, 7.3). |
| 40 | Townsfolk bodies are kept to 90 blocks, beyond the simulation radius | accepted in part | The failure described (standSpot reading an unloaded chunk) cannot happen: `npcs.ts:98` already requires the home's chunk to be ready, and that test is kept. But the 90-block rule was redundant and a spawned body could be left frozen in a released chunk; the body now exists exactly while its home's chunk is a ready sim chunk (7.7). |
| 41 | The document is stale against HEAD | accepted | Rebased on `8187558`; the smoke runner builds on `scripts/headless.mjs`; `playwright-core` removed from the packages to add (header, 11, D10). |
