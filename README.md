# Peopls Craft

A first-person voxel sandbox RPG for the browser. Mine, build and survive in a procedurally
generated world, then keep going: ten material tiers, eight summoned bosses, two extra
dimensions, townsfolk, world events, places built into the ground to come on, a Guide that always
names the next step, and Known, a record of what the crew has seen and worked out.

Everything is generated at runtime. There are no image, model or audio files in this repo.

## Run it

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # type-check + production bundle in dist/
npm run check      # the three type-checks (client, simulation, scripts), the simulation lint, and the checks of
                   # the text: every shown string has its entry (surfaces.mjs --check, sweep.mjs) and every entry
                   # keeps the rules of docs/world/play/text/README.md (textlint.mjs)
npm test           # unit tests of the simulation, the host and the pure client code under plain Node, no browser
npm run smoke -- golden   # a scripted play-through in headless Chrome, compared with a recorded baseline
                          # (add '?clone' to take every message between client and host through JSON)
```

Needs a WebGL2 browser. Worlds are saved to IndexedDB in that browser: 3 seconds after you change a
block, a chest or your inventory, when you pause, when you switch away from the tab, when you quit to the
title, and every 30 seconds while you walk. Closing the tab can therefore lose at most the last 3 seconds of
building and the last 30 seconds of walking, and the world always opens as one consistent moment.

## Hosting a server

One machine runs the world; friends open it in their browser and play in it together. The server
is plain Node (22 or newer) with nothing to install beside it and nothing it fetches from the internet.

```bash
npm install
npm start -- --data ~/peopls-world          # builds when the sources changed, then serves on port 8080
```

`npm start` builds `dist/` when it is missing or older than the sources, then runs
`node dist/server/main.js`; once built, `dist/` alone is enough to run it elsewhere
(`node dist/server/main.js --data <dir>`). The first start makes a new world in the folder; every
later start opens the same one.

On your own network, friends open `http://<this machine's address>:8080/` (for example
`http://192.168.1.20:8080/`), type a name and join. It is plain http, which is all a LAN needs; to
play over the internet, forward the port on your router or put the server behind a TLS proxy.

| Flag | Default | |
| --- | --- | --- |
| `--data <dir>` | required | the folder the world is kept in |
| `--port`, `--host` | `8080`, `0.0.0.0` | where it listens (`--port 0`: any free port, named in the log) |
| `--name`, `--seed` | `Peopls Craft`, random | used only when the folder holds no world yet |
| `--password <text>` | none | asked of everyone who joins |
| `--cheats` | off | lets every player use the command line |
| `--max-players`, `--view-max` | `8`, `12` | |
| `--save-interval <s>` | `60` | how often what changed is written to disk |
| `--backup-interval <s>`, `--backup-keep <n>` | `1800`, `12` | backups under `<dir>/backups/`; backups taken minutes apart (restarts, a crash loop) are thinned first, so older ones stay |
| `--restore <stamp>` | | put a backup back, then run (below) |

`--harness` is for the automated checks only: it answers questions about the world's insides on
extra http paths and gives the page `window.T`. Do not start a server for friends with it.

Stopping. Ctrl-C or `SIGTERM` tells everyone the server is stopping, saves the world, takes a
backup if anything changed since the last one, and exits with code 0. A crash or a power cut loses
at most the last `--save-interval` seconds; the world on disk is always one whole save, never half
of one. Exit code 1 means the folder could not be opened or the last save failed (the disk was full
or unwritable), 2 that the server stopped itself after 20 failed steps in a minute; each is logged. Two servers cannot open one
folder: the second refuses while the first holds `server.lock`.

### Restoring a backup

1. Stop the server.
2. List the backups: `ls <dir>/backups/`. Each is named by when it was taken, in UTC, as
   `YYYYMMDD-HHMMSS`; the newest sorts last.
3. Start once with the backup's stamp:
   `npm start -- --data <dir> --restore 20261113-111402` (or
   `node dist/server/main.js --data <dir> --restore 20261113-111402`). The current files are moved to
   `<dir>/backups/pre-restore-<time>/` first, so a restore can itself be undone the same way, then
   the backup is put in place and the server runs on it.
4. From then on start without `--restore`: giving it again would restore the backup again.

If `world.json` will not read, the server refuses to start and prints the newest backup that does
and the exact command to restore it; it never picks one by itself. A restore cut short by a crash
is finished by running the same command again. A damaged player or region file is set aside as
`.bad-<time>` and replaced by its newest good backup copy without stopping.

### Running it as a service (Linux, systemd)

Save as `/etc/systemd/system/peopls-craft.service`, with your user and paths, then
`sudo systemctl daemon-reload && sudo systemctl enable --now peopls-craft`. Logs:
`journalctl -u peopls-craft -f`. (The unit and these three commands follow systemd's documented
behaviour; they were not run on a Linux machine when this was written.)

```ini
[Unit]
Description=Peopls Craft server
After=network.target

[Service]
Type=simple
User=peopls
# makes /var/lib/peopls-craft and gives it to User
StateDirectory=peopls-craft
WorkingDirectory=/opt/peopls-craft
ExecStart=/usr/bin/node /opt/peopls-craft/dist/server/main.js --data /var/lib/peopls-craft --port 8080
# SIGTERM is the clean stop: it saves and backs up before exiting
KillSignal=SIGTERM
TimeoutStopSec=60
Restart=on-failure
RestartSec=5

[Install]
WantedBy=multi-user.target
```

Build once with `npm run build` in `/opt/peopls-craft` (and after every update) before starting the
service; `ExecStart` runs the build, not `npm start`, so that a stop signal reaches Node directly.
To restore under systemd, `systemctl stop peopls-craft`, run step 3 above by hand as the same user
with Ctrl-C once it says it is listening, then `systemctl start peopls-craft`.

## Controls

| Key | Action |
| --- | --- |
| W A S D, Space, Shift | Move, jump / swim up, sneak |
| R, Ctrl or double-tap W | Sprint |
| Left mouse | Mine, attack, fire |
| Right mouse | Use, place, eat, talk; a heavy attack with a weapon in hand |
| C / V | Dash / parry |
| R twice | Let the burst go when the resonance gauge is full |
| B / N | Cast the active skill / step to the next one |
| F / X / Z | Grappling hook / dive slam with wings / mount |
| Middle mouse | Pick the targeted block into your hand |
| E / G / K / M / J | Inventory and crafting / Guide / Known / map / skills |
| Tab / P | Crew roster (hold) / mark a place |
| H | Use the best salve in your pack |
| 1-9, wheel, Q | Hotbar, drop item |
| F3 / F1 | Debug overlay / hide HUD |
| T | Command line (`give`, `time`, `tp`, `gear`, `boss`, `locate`, `dim`, `creative`, `god` ...) |
| Double-tap Space | Take off / land while in `creative` |
| Esc | Pause, settings |

In windows: shift-click moves a stack, right-click takes half or places one, double-click gathers
a stack, and 1-9 sends the hovered stack to that hotbar slot. A stack put in the pack's trash slot
is thrown away when the next one is put there; until then it can be taken back. In the recipe book, click lays a
recipe out, right-click crafts one and shift-click crafts as many as you can afford.

Settings worth knowing about: interface scale, screen shake, auto-jump, automatic tool switching,
edge smoothing (FXAA) and eye adaptation on the medium and high presets, and sun shadows plus
MSAA on the high preset.

## What is in the world

**Places.** Besides villages, ruins and dungeons, the ground holds what the seed and
the climate place, the same on every machine of a server:

- each of the eight altars stands on its own killing floor, built to the animal it calls up
  (six oaks round the first, a sand bowl, a paved ring with crystal, a fungus dome with lamps,
  masts of stone and glass, a disc in open air with a line of stones off its rim, black glass
  pillars, a raised base of cairn stone that breaks after the last kill);
- every village house has a hearthstone opposite its door, with a ward core under it in some;
  villages in savanna have their hearths burned round;
- vaults in the hollow and on the islands, rows of three lamps run from the hollow vaults' doors;
- small traces: a line of stepping stones across the sea, a salt pan on a beach, stone folds with
  an oak, a lone star-wood tree with flowers by it, footprints across snow, a ring of sand-country
  houses round a great fire, a platform in a kapok tree, a quarry face with one rough block left,
  a rubble column on a summit, crystal spires cut down to stumps on the islands, and in dry country
  a walled shaft to bedrock with a chest at its foot.

Worlds made before these were added keep their ground as it was: the places above appear only in
worlds made by this build. Coming close to a place names it under the compass.

**Known** (K) is a page beside the Guide. Its first list has every creature and each of the eight,
the second has places, countries, sites, matter, the peoples, old things and the workings of the
ground. Each subject opens step by step on what the crew does: a creature on first sight, a kill,
a number of kills, something seen once; a site on coming close and on what is found there. One
player's step opens for the whole crew, a player who joins later has it, and the host saves it.
A subject with nothing open is not listed.

**The Guide** (G) is the order of work in seven chapters, three lines to a task: what to do, how
it is done, and, once a townsperson lives in a house, what the townsfolk say of it.

**Two changes of the world.** After the third kill the deep kind comes up on every dark night,
the moon's face counts down to it, and at dawn the sun undoes every one still up, the fliers too.
After the eighth, the base of every last killing floor shows broken, and stone gnawers come up at
night and with raids. Each change shows for the whole crew at once.

## How it is put together

```
src/
  core/        constants, seeded noise, text.ts: every sentence the game shows, read from the six files under
               docs/world/play/text/ by "<surface>:<key>"
  data/        every table: blocks, items, recipes, mobs + bosses, loot, npcs, quests, biomes, dims, and the
               subjects and steps of Known (codex.ts)
  world/       the client's chunks: scheduling, worker pool and worker entry, lighting, greedy mesher (world.ts
               keeps the block data in a ClientVoxels and meshes it)
    gen/       climate, overworld, the two dimensions, structures (sites and floors), traces, the islands' shape
  sim/         the whole simulation, with no Three.js and no DOM: Sim (three realms, the players, shared state,
               one seeded random stream, one step at a time), the sim's own chunks and edit maps (voxels.ts),
               approximate light, creatures + AI, boss brain, spawning, projectiles, drops, loot, world events,
               townsfolk, the householder on the road (walker.ts), the guide, the steps of Known (codex.ts) and
               where a player stands among the sites (sites.ts), what a player's messages ask for (actions.ts),
               the check of the movement
               a client reports (movement.ts), gates, travel, block ticking, cheats;
               swept-AABB physics, the player body, inventory + crafting, stats, fluids, shared rules,
               the chunk generation job, the storage interface and the conversion of old saves;
               invops.ts: every change to a pack, the cursor, the crafting grid, equipment, a shop or an
               open chest or forge is one op, carried out by its applyOp and by nothing else
  net/         the wire between a host and a client, and both ends of it that need no screen:
               protocol.ts (every message), snapshot.ts (the two binary ones), codec.ts, validate.ts,
               transport.ts (the two ends of a connection), loopback.ts (both ends in one thread) and
               worker-client.ts (the page's end of the connection to the simulation's worker);
               host.ts (SimHost: connections, hello, checked dispatch, the step, saving) with hostchunks.ts
               (chunk subscriptions and edit sets) and hostsnap.ts + interest.ts (snapshots, events and who
               is told what); clientvoxels.ts (the client's block data) and invsync.ts (inventory reconcile)
  client/      the client's side of the connection: session.ts (messages in, actions out, in the order a host
               must see them), blocks.ts (predicted break, place and door), combat.ts (what a click does),
               invclient.ts (inventory ops and the mirrors the HUD reads), entities.ts (creatures, shots and
               drops from snapshots and events), fxplay.ts, api.ts (what these modules ask of each other),
               poolsource.ts (terrain for a simulation in the page, from the page's chunk workers)
  storage/     idb.ts: worlds in IndexedDB (database "cairnlight" version 2), the world list for the title
               menu, and the migration of saves made before the simulation was split from the client
  render/      atlas + texture painters, shaders, renderer/sky/post (gfx.ts), instanced batches, icons, item models,
               creatures, projectiles and drops as drawn (mobView, projView, dropView)
  player/      input, first-person camera, block targeting and mining progress
  ui/          HUD, windows (inventory / crafting / chest / forge / shop / guide: they draw the state and
               send ops), Known and the Guide's page (codexView.ts: one function gives the model, one draws it),
               guide tracker, menus, debug overlay
  audio/       synthesized effects and generative music
  dev/         the data cross-check that runs at startup in development
  game.ts      the client: view, input, HUD and audio, the local player's body; it knows the simulation only
               through its session
  main.ts      the title menu, then a host for the chosen world and a game connected to it
  sim-worker.ts  the simulation's own thread in solo play: the same host, on IndexedDB, generating its terrain
  dev.ts       window.T
scripts/
  headless.mjs   the game in headless Chrome with the real GPU, for automated checks
  smoke.mjs      smoke scenarios on top of it: golden/ (the scripted play-through and its baseline),
                 fixtures/ (a save made by the build before the simulation was split out), perf.mjs,
                 closetab.mjs, det.mjs, twotab.mjs, solofar.mjs, tpfar.mjs
  run.mjs        bundle a TypeScript entry and run it under Node
  test.mjs       npm test: every tests/*.test.ts through run.mjs
  lint-sim.mjs   keeps src/sim free of wall-clock time, unseeded randomness, logging and client imports
docs/multiplayer/  the plan for co-op (ARCHITECTURE.md) and what was measured on the way (MEASUREMENTS.md)
```

Design notes worth knowing before changing things:

- **Simulation and client.** `src/sim` decides everything that happens in the world and never draws,
  plays or reads input; it compiles on its own without the DOM (`tsconfig.sim.json`) and
  `scripts/lint-sim.mjs` fails the check if it reaches for the clock, `Math.random`, the console or
  a client file. A `SimHost` owns one simulation and its storage, and speaks to clients in messages.
  `Game` is a client: it owns the local player's body and camera, tells the host where the body is
  and what the hands do, shows a break, a placement or an inventory change at once and takes the
  host's word when it differs, and draws creatures from the host's snapshots. In solo play the host
  runs in a Web Worker of its own (`src/sim-worker.ts`): it keeps its own clock, 60 steps a second,
  generates the terrain it simulates inside its steps, and saves to IndexedDB; the page sends it
  messages and draws what comes back. Pausing, or switching away from the tab, stops the world, as
  does a loading screen. `?quick` runs the host in the page's own thread instead, joined by
  `net/loopback.ts` and stepped by the game's frames (`&worker` puts it in the worker, still stepped
  by the frames). The client shares rules and tables with the simulation (`sim/rules.ts`,
  `sim/invops.ts`, the physics) but reaches the running one only through its session: no client file
  but `main.ts` and `dev.ts` imports `sim/sim.ts`. The co-op plan adds a Node server for friends, on
  the same messages.
- **Inventory ops.** A click in a window does not move an item. The window sends an op
  (`click`, `quick`, `book`, `buy` ...) and `applyOp` in `sim/invops.ts` carries it out or refuses it,
  returning the sound and the line to show. A refused op changes nothing.
- **Chunks** are 16x256x16 `Uint8Array`s, column-major. Generation and lighting+meshing run in a
  worker pool; the main thread only schedules (nearest first) and uploads inside a time budget.
- **Lighting** is recomputed per mesh job over the 3x3 chunk neighbourhood. Light travels at most
  15 blocks and a chunk is 16 wide, so the centre chunk is exact with no cross-chunk light state.
  Block light is RGB (three flood fills), sky light is a fourth channel.
- **Meshing** is greedy per slice. Faces merge only when their four corners share lighting and tint,
  so smooth lighting and AO stay correct. Water tops are deliberately left unmerged so the vertex
  wave has no T-junction cracks. One mesh per chunk per material (opaque, cutout, translucent).
- **Rendering** is linear HDR into a float target, then bloom, eye adaptation, ACES tone mapping,
  FXAA and vignette. Fog and height mist sample the same sky function the sky dome uses, so distant
  terrain fades into the real sky colour. Clouds are a ray-marched blocky slab that also shades the
  ground. The sun shadow map is redrawn on alternate frames unless something that casts is moving.
- **Creatures** are box sculptures drawn through a single instanced mesh; particles are a second one.
  A model is a list of `Part` boxes that can be rotated, parented to an earlier box's joint, shown
  only in some boss phases, given a surface pattern and driven by an animation tag. The full list of
  fields and tags is in the comment above `Part` in `data/mobs.ts`.
- **Saves** hold one world record, one record per player and, per chunk, only the cells that differ
  from generated terrain (plus its chests and forges). A save writes everything that changed in one
  transaction. Each chunk record remembers which block-id table it was written with, so the block
  list can change between builds. A world saved by an older build is converted the first time it is
  opened; its old record is kept as a backup.

## Adding content

All content is data. Nothing below needs engine changes.

- **Block**: add a line to `INIT` in `data/blocks.ts`, and a painter for each new texture name in
  `render/textures.ts`. It gets an inventory item and an isometric icon automatically.
- **Item**: add to `data/items.ts`. A new **material tier** is one entry in `TIERS`: tools, four
  weapons and four three-piece armour sets (with set bonuses) and their recipes are generated from it.
- **Recipe**: `data/recipes.ts`, shaped (`shape` + `key`) or shapeless (`in`).
- **Creature**: `data/mobs.ts`: stats, an AI archetype, a parts list (or a builder such as
  `quad`/`biped`/`flyer`), drops and spawn rules.
- **Boss**: same file. Phases are lists of attack primitives (`charge`, `slam`, `volley`,
  `spiral`, `rain`, `ring`, `summon`, `teleport`, `beam`, `burrow`) with their own numbers.
- **Structure**: `world/gen/structures.ts`: a grid cell size, a chance and a `build` function.

`dev/validate.ts` cross-checks every reference at startup in development and logs problems.

## Testing hooks

- `?quick=<seed>` skips the menu into a throwaway world; add `&fresh` to wipe it first, `&worker` to
  run its host in the worker, `&det` to make two runs of one script step for step alike.
- `window.T` drives the game without real input or `requestAnimationFrame`
  (`T.run(ms)`, `T.loaded()`, `T.step(n)`, `T.key`, `T.click`, `T.grab`, `T.cmd('give iron_sword')`;
  `T.ask((sim, arg) => ...)` reads the simulation wherever it runs). A page joined to a server has
  `window.T` only in development or when that server was started with `--harness`, and `T.ask` only in solo.
  Background tabs throttle `requestAnimationFrame`, so automated checks must use these.
- `T.showcase(['b_colossus', 'woolback'])` lines creatures up, frozen, on a platform, and
  `T.orbit(angle)` walks the camera round them.
- `npm run smoke -- golden` plays a fixed script (mine, build, craft, chest, forge, boss, gate, death,
  save and reload) and compares what no random draw can change with `scripts/golden/baseline.json`;
  `npm run smoke -- legacy` opens a save written by an older build; `npm run smoke -- perf` is a timed flight
  (`--solo` flies a world made in the title menu). `closetab` closes the tab 4 s and 1 s after a change and
  opens the world again, `det` runs one script twice and compares, `twotab` upgrades the database under an
  old tab, `solofar` checks that nothing far away is culled, `tpfar` times the worker's steps on far jumps.
  Run them one at a time. `npm run smoke -- golden --server` plays the same script on the Node server,
  opened from this machine's LAN address over plain http, against the same baseline.
- `npm run scenario -- <name>` builds the server, starts it on a free port and plays headless bots on it
  (`--runs N`, `--lag` behind a delaying proxy, `--seed <text>`); the scenarios are the files of
  `scripts/scenarios/` (`basic`, `abuse`, `codex`, `turn` ...).
- `?gallery` shows every block tile (as a 2x2 repeat, so seams show) and every item icon enlarged;
  `?gallery=tiles&scale=6` and `?gallery=icons` narrow it down.

## Not in the game

Stated plainly so nobody goes looking: no flowing-water levels (water only seeps into gaps,
lava is static), no buckets, no farming or saplings, no drowning, torches stand on floors only,
furnace and chest fronts do not rotate to face you, dungeons have no surface entrance.

Nothing written is placed in the world: no books, letters, signs or maps. There are no damage
kinds or states of a body, no skill trees, no upgrading of gear, no named unique pieces, no bounties
or standing with the peoples, no lesser boss for each country, no dungeons with keys, no map, and
nothing to do after the last kill. The Guide's second list, for tasks the townsfolk ask, is empty.
