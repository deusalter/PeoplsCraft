# Step 5: a complete RPG for a group

This is the design of step 5 of Peopls Craft: eleven systems that give the game depth for a crew of one to eight on one server. It is written to be built from by someone who has read nothing else. Every path is relative to the repository root (the worktree on branch `rpg`). Every number is chosen here, with its reason in a clause. Where the world bible (`docs/world/`) or the step 4 plan (`docs/world/play/plan.md`) fixes a thing, the design uses it and cites it by section (a bare number such as 6.8 is a section of the bible; "plan C.2 row 13" is the step 4 plan; "ARCH 7.4" is `docs/multiplayer/ARCHITECTURE.md`). Where they are silent the design says "invented here" and gives the cause it rests on, so the bible can take the row in as proposed (README rule 24).

The eleven systems, numbered as the brief numbers them: (1) skill trees, (2) kinds of harm with resistances and states of a body, (3) gear upgrading, (4) named old things, (5) asks (bounties and side tasks), (6) standing with each people, (7) the turn in the middle of the world, (8) older animals (a miniboss per country), (9) stores (dungeons) with fitted stones and set pieces, (10) the map with friends and travel, (11) holding a great stone (the loop after the last kill). Section 12 joins them, section 13 orders the build, section 14 lists what is left out.

Units: a stride is one block; time is seconds of sim time; the sim steps at 60 Hz; a day is 1200 s; night is clock fraction 0.52 to 0.98 (552 s); a round of the moon is 8 days, and the dark night is the night of day `d` with `d % 8 == 7` (`DARK_MOON_DAY` = 7, `src/sim/clock.ts`, read by `src/sim/events.ts`). "The eight" are the bosses `b_colossus` .. `b_sovereign`; "first kill n" is the flag `boss:<n>`; `difficulty()` is the count of `boss:` flags (0 to 8).

The hours of a day, which every rule below uses and no rule redefines (clock fraction `t = clock % 1`):

| Hour | Clock | What happens then |
| --- | --- | --- |
| By day | 0.02 to 0.50 | Walkers of a fire walk with a player (6.4); asks are offered at dawn and met at any hour |
| The asking of a sitter | 0.02 to 0.40 | A townsperson is asked to sit at a great stone tonight (11.2) |
| The evening | 0.40 to 0.50 | The sitter is seated at the stone and a charge may be laid (11.2); 120 s |
| **Dusk** | the one tick in which the clock passes 0.50 | The phase change of `EventSim.tick` (`src/sim/events.ts`: `phase` goes from 0 to 1 at `t >= 0.5`), where today's dusk raid is rolled. Every "at dusk" in this design is that tick, and nothing else is called dusk. In it, in this order: sitters with no charge go home, the charge window is closed and spent charges left are judged (11.2, all inside `duskPack()`); the draw sources are counted (7.2); the night is judged supplied or not (7.2); the dusk raid is rolled, or after `boss:8` the dusk pack is judged (11.2). Like today's roll, it is skipped while one of the eight is up (`!mobs.boss()`). A dusk the event job does not judge (nobody of the crew on the living ground, where `EventSim.tick` returns early; or one of the eight up) is judged by the stones job (offset 40) at its first second that began past 0.50, with no pack |
| Night | 0.52 to 0.98 | `isNight` (`src/sim/clock.ts`): night spawning, turned (2.4), the roads, packs and hand of a held stone (11.2); 552 s |
| First light | the tick in which the clock passes 0.98 | Let-go ranks come back (1.2), a held night is paid (11.2), Rested is given (6.2) |
| Dawn | the tick in which the clock passes a whole day (`phase` from 1 to 0) | The march roll (in play); new asks (5.2) |

---

## 0. Principles

### 0.1 Depth, not more tiers

The rules that make "depth, not tiers" checkable:

1. **No new tier.** No metal, hardness, grade of rarity, forge level, gate or great feeder is added. `TIERS` (`src/data/items.ts`) keeps ten rows, `RARITY` seven, the eight stay eight, `difficulty()` stays capped at 8. No piece gets a "+1": work never changes a piece's metal (6.1, 6.12).
2. **A new thing stands beside its era, not above it.** Every new item is measured against the generated gear of the era in which it can first be had, and its numbers stay within that era's band (each item's row says which). What it adds is a way of playing: reach, a state it leaves, a fight it makes possible, a night it buys.
3. **A choice changes how a fight or a night goes.** A skill node, a quench, a standing path, a held stone: each changes what a body does or what comes at it. Where a node adds a number, the number is small and is never the only thing in its tree (section 1.2 lists the behaviour nodes of every tree).
4. **What a crew already gathers gets a use with a cost.** Great remains (forges, gates, benches, held nights), raw remains of feeders (the draw, quenches, the keys of stores), coal and timber (fires, arrows), coins (lees weighed in, or burned). Most uses exclude each other (6.5), so a crew chooses.

### 0.2 Alone, and what more bodies add

- **Every system is finished by one player in a solo world** (the worker host, `maxPlayers` 1, interest radii infinite, the world stopped behind every loading screen). Every number that grows with players is written as a formula of `n` and checked at `n = 1`. The proofs of section 13 run each system with one player first.
- **A second player** adds a second job: another tree's end mark (section 1), a second place at once (a store's two set pieces, two roads of a held stone).
- **A fourth player** covers the four roads of a held stone, the four parts of a store, and makes the crew's five jobs nearly whole.
- **Eight players** can hold two great stones in one night, or clear two stores at once.
- **Nothing needs two bodies.** No lock opens to two people standing together, no working is stronger for a second hand (ward rule 7, 6.6 Limits, README rule 7). Several bodies matter only by being in several places or doing several kinds of work at once (5.7).
- **Loot is per player** wherever a crew fights together: every creature already pays each striker (`share`, `src/sim/loot.ts`); step 5 adds store chests whose small pieces are rolled for each opener once, and held nights that pay each player present. What is one thing in the world stays one thing: a store chest's Sealed Jar and its lees go to the first opener, a held night leaves one Spent Charge, and from the second kill of a great feeder on its great remains are dealt out among the strikers, not rolled for each (11.2), so the loop's charges do not grow with the crew.

### 0.3 Shared by the crew, and each player's own

| Shared by the server (one copy, saved in `SharedState` or as flags) | Each player's own (saved in `PlayerRecord`, keyed by record id) |
| --- | --- |
| Standing with each people (6) | Skill ranks and ranks let go (1) |
| Asks and what was met (5) | States of the body (2) |
| What the map knows, and the crew's marks (10) | Gear, and what reworking or settling made of it (3) |
| Older animals killed, and when the second sort comes back (8) | Loot rolls from creatures and store chests, and a held night's pay |
| Store chests' takers, opened fitted stones (as chunk edits) (9) | The Recall Stone's warmth (exists), and the near end (`p.bed`, exists) |
| Held stones, their draw kills and grown animals (11) | |
| The turn and every first-kill change (7) (flags) | |

Every per-player fact is keyed by record id (`SimPlayer.id`), never by slot or name (ARCH 7.4, D17). A late joiner comes into everything shared (5.6: "A late arrival comes into what the crew already has").

### 0.4 Nothing on the wire that a client can derive

- Ground, places, stores, older animals' sites, sand stores and roads of a held stone are worked out from the seed, the climate and `gen` on both sides (`structAt`, `locate`, `regionsNear`, `sightNear`, `src/world/gen/structures.ts`).
- Notches of standing are flags (`notch:h.<n>`, `notch:s.<n>`), so `goods`, the Guide and every model read them from `game.flags`.
- Kinds of harm, matter and multipliers are tables in `src/data/harm.ts`, shared by host and client.
- What travels: events (fx), the cells the map knows, marks, asks, standing points, the hand of a held stone, creature states (an fx event), other players' skill ranks (the roster), and the inventory additions an op changes.
- Every new message has a `CHECKS` entry in `src/net/validate.ts` and a `RATE` bucket in `src/net/protocol.ts`, and every host check is written in that system's Wire heading.

### 0.5 Conventions every part follows

- **Saves.** Every new `SharedState` and `PlayerRecord` field is optional, absent in a save made before step 5, defaulted where read (`Sim.join` with `rec.x ?? default`, `PlayerStats.load`, `Inventory.load`), copied in `exportShared` (`src/sim/sim.ts`), and listed in the harness answers `/shared` and `/players` (`server/main.ts`) and in `HostShared` / `HostPlayer` (`scripts/bot/runner.ts`). No `format`, `v`, region magic or database version changes. `SimHost.changed()` (`src/net/host.ts`) also reads a new counter `sim.rpgRev`, raised by every change to step 5 state (shared or per player), so a closed solo tab loses nothing older than 3 s.
- **Version of the ground.** `GEN` (`src/core/constants.ts`) becomes 3 in part 8, in the same commit as the store rows, so no world is stamped version 3 before its ground exists (13). A world of version 3 is written in world format 4 (`formatOf`, `WORLD_FORMAT` in `src/sim/storage.ts`), which the step 4 build refuses as newer (it reads formats 2 and 3): opened there, it would be built at version 2 under its edits and saved without the step 5 fields of its players and its state (ARCH 8.3, D61 (e)). Every new structure row carries `since: 3`; every row changed in place reads `gen >= 3` and keeps its old cells for 1 and 2. Old worlds keep their ground; step 5 systems that do not need new ground (older animals, asks, standing, the map, held stones, rework, states, trees) work in old worlds too, because they are host-derived or play-state.
- **Protocol.** `PROTO` (`src/net/protocol.ts`) becomes 3 once, in part 1, for the `welcome` fields and new messages; `dataHash()` changes with the new items, blocks, creatures and recipes, as every such change does.
- **Randomness.** Host draws come from `sim.rnd`; inventory ops draw from `ctx.rnd` so the client predicts the same result, except a bench working, which draws on the host alone through `ctx.secretRnd()` (3.5). Any new draw from `sim.rnd` shifts later draws, so the golden baseline (`scripts/golden/baseline.json`) is recorded again after each part that adds one (as `f416d97` did). The parts that add draws, and the draws: part 2 (the spore chance on a harming hit, 2.3), part 3 (Carry the draw's 0.8 at the target choice of one of the eight and of an older animal, Fletcher's 20%, Clean ore's 8% in `breakBlock`), part 4 (the bench working through `secretRnd`, 3.5), part 7 (an older animal's coin, drop and remains rolls for each striker, and its adds), part 8 (each opener's roll of a store chest, 9.5), part 10 (the dealing of great remains from a repeat kill, and the kinds drawn for each road's pack, 11.2). Parts 1, 5, 6 and 9 add none (asks and walks are chosen by hash, standing and the map draw nothing). A part built in a worktree beside others does not commit a baseline: it runs the golden check, confirms that only its own named draws moved it, and the baseline is recorded once after its group is merged, in the merge commit (13).
- **Text and names.** Every shown line is `tx(id)`. Each part writes its lines in its own file `docs/world/play/text/rpg-<part>.json` (part 1 makes `textlint.mjs` and `sweep.mjs` read every `*.json` in the folder but `_surfaces.json`), then runs `node docs/world/play/surfaces.mjs`; after a merge, `surfaces.mjs` is run again to regenerate `_surfaces.json`. Every name shown is in `docs/world/names.json`; part 1 adds all the names this design coins (each listed under its system's "The world"), runs `node docs/world/lang/derive.mjs --check docs/world/names.json` and `node docs/world/lang/glossary.mjs`. Internal keys never change.
- **Windows.** Every window is a pure model function in `src/ui/models/<name>.ts` (no DOM, no sim import; reads `game.flags`, `game.inv`, `game.stats`, the roster and `where` from `src/client/social.ts`, the step 5 mirrors of `src/client/rpg.ts`, the seed and `gen`) and a DOM drawing in `src/ui/<name>View.ts` that step 6 replaces (the `codexView.ts` pattern, contract 6.3). Each system's Windows heading lists the model's fields.
- **Once-a-second jobs.** The world phase's staggered offsets in use are 0 sleep, 15 codex, 30 sites, 45 fires, 50 walkers. Step 5 takes: 5 states sweep, 20 elders, 25 standing and asks, 35 known cells, 40 held stones, 55 stores. Each is one call in `Sim.step` at `tick % 60 == offset`.
- **Voices.** Lines are in the five voices of plan H: `label` (controls, numbers, rules), `sight` (what one sees), `note` (an arrival's working note), `born` (a householder), `sand` (a sand-country person). No quip, no saying, no office or temple word, no keeper, nothing counted among the dead.

### 0.6 New files, in one list

| File | What it holds | Part |
| --- | --- | --- |
| `src/data/harm.ts` | Kinds of harm, matters, the multiplier table, the tool rule, each creature's matter and harm, each weapon's kind | 1 |
| `src/sim/states.ts` | States of a body on players and creatures: apply, tick, end, wire mask | 1 (machinery), 2 (content) |
| `src/client/rpg.ts` | The client mirrors of step 5 state (standing, asks, known cells, marks, gates, held stones, creature states) | 1 |
| `src/ui/models/` | One pure model per window | each part |
| `src/data/skills.ts`, `src/sim/skills.ts` | The five trees; rank lookup and effect hooks | 3 |
| `src/client/skillsight.ts` | The client's drawing of Listen at the rock (`k3a`) and the sight test of Spotter's mark (`r6b`): `listenMarks(...)`, `spotVisible(...)` | 1 (stub), 3 |
| `src/data/rework.ts`, `src/sim/bench.ts` | Benches, quenches, ladders; rework op, settling | 4 |
| `src/sim/old.ts` | The named old things' behaviours, each a function the shared files call: `oldUse` (the net and the jar, from `onItem`), `oldGait` (sprint read as walk, and the staff's -10%, from `maxSpeed` and `Body`'s speed), `oldPlanted` (a knock leaves `vy` 0, from the client's hurt knock, `knockBody` in `src/sim/body.ts` called by `src/game.ts`, and the host's `knockLifts`), `oldSet` (the `hunter` set rule, from `PlayerStats.recompute`), `oldLoose` (the Stone Staff's twice-as-long loosening, read by `ProjSim.fire` into the throw's `Proj.loose`, which `states.apply` uses, so it goes with the throw and not with what is held when it lands). The items' numbers are rows of `src/data/items.ts` (4.3) | 1 (stubs), 4 |
| `src/ui/statesView.ts`, `src/ui/skillsView.ts`, `src/ui/reworkView.ts`, `src/ui/tipView.ts`, `src/ui/mapView.ts` | The DOM drawings of the States tab, the Skills tab, the bench window, the tooltip and the map, each called by one line part 1 places in `src/ui/windows.ts` | 1 (stubs drawing nothing), then 2, 3, 4, 4, 9 |
| `src/data/standing.ts`, `src/sim/standing.ts` | Rises, falls, notches; the hooks | 5 |
| `src/data/asks.ts`, `src/sim/asks.ts` | Ask templates; the list and its checks | 6 |
| `src/sim/elders.ts` | The elder job (`ElderSim`) and its target rule. The older animals' rows and `ElderSpec` are in `src/data/mobs.ts` (8.3), not in a file of their own | 1 (stub), 7 |
| `src/world/gen/stores.ts`, `src/data/stores.ts`, `src/sim/stores.ts` | The store builder and rows; fitted stones; store chests | 8 |
| `src/sim/known.ts` | Known cells and marks | 9 |
| `src/data/stones.ts`, `src/sim/stones.ts`, `src/sim/turn.ts` | Held stones, roads, the hand; draw sources and the turn's rules | 10 |
| `src/data/states.ts`, `src/sim/turned.ts` | State names and icons; the turned rule | 1, 2 |
| `src/world/gen/elders.ts` | Older animals' sites from the seed (host and client) | 7 |
| `src/data/map.ts` | Map cells, marks, ground kinds | 9 |

### 0.7 New and changed messages, in one list

| Direction | Message or field | Section | Rate bucket |
| --- | --- | --- | --- |
| C2S op | `learn {n}`, `letgo {n}`, `keep {n}` | 1 | `seq` |
| C2S op | `work {}` (bench) | 3 | `seq` |
| C2S op | `give {a}` (`a` 0..7 the asker's `NPCS` index; 8 the fire's fuel trade; 9 a night inside a fire's light) | 5, 6 | `seq` |
| C2S | `walk {id}` | 6 | `talk` |
| C2S | `sit {npc, n, x, z}` | 11 | `talk` |
| C2S | `mark {d, x, z, i}`, `unmark {id}` | 10 | new `mark`: 2/s, burst 4 |
| C2S | `travel {}` | 10 | new `travel`: 1/s, burst 2 |
| S2C | `standing {h, s}` | 6 | |
| S2C | `asks {l}` | 5 | |
| S2C | `known {d, c}`, `marks {l}`, `gates {l}` | 10 | |
| S2C | `stores {l}` | 9 | |
| S2C | `elders {l}` | 8 | |
| S2C | `held {l}`, `stones {l}` | 11 | |
| S2C fx | `ms` (creature states, also sent to a connection when a creature with states enters its interest), `lb` (loosened block), `sp` (spotted creature) | 2, 1 | |
| changed | `hurt.k`; `stats.ps`; `InvWire.sk`, `.sl`, `.sb`; `PlayerInfo.sk`, `PlayerInfo.bed`; `BoxWire` kind `bench`; window mode `bench`; `welcome` gains `standing`, `asks`, `known`, `marks`, `gates`, `stores`, `elders`, `held`, `stones` | 1, 2, 3, all | |

Every C2S gets its `CHECKS` entry in `src/net/validate.ts`, a case in `scripts/tests/validate.test.ts`, and a line in the malformed-frame list of `scripts/scenarios/abuse.ts`. Every S2C mirror in `src/client/rpg.ts` is reset by `welcome`, and the bot (`scripts/bot/bot.ts`) registers a handler for each so scenarios can read them.

### 0.8 Text files, in one list

Each file is under `docs/world/play/text/`; the count is the sum of the surfaces in that system's Text heading.

| File | Part | Lines | Voices |
| --- | --- | --- | --- |
| `rpg-harm.json` | 1, 2 | 80 | label, note, sight |
| `rpg-skills.json` | 3 | 99 | label |
| `rpg-gear.json` | 4 | 55 (31 for rework and settling, 23 for the old things, 1 for the tooltip of 2.11) | label, note |
| `rpg-standing.json` | 5 | 95 | label, born, sand |
| `rpg-asks.json` | 6 | 54 | label, born, sand |
| `rpg-elders.json` | 7 | 37 | sight, note, born |
| `rpg-stores.json` | 8 | 21 | sight, note, label |
| `rpg-map.json` | 9 | 21 | label |
| `rpg-turn.json` | 10 | 10 | born, sight, note |
| `rpg-stones.json` | 10 | 51 | born, label, sight, note |
| All | | 523 | |

How the files reach play, all written by part 1 so that no two later parts edit the same lines: part 1 creates the nine files other than `rpg-harm.json` as `{}`, but for the `item.desc` lines of the ten items it adds with no source (the nine older animals' remains in `rpg-elders.json`, the Spent Charge in `rpg-stones.json`), since every item has its line; an entry of these files that the source does not read yet is `planned`, and `textlint.mjs` and the text tests do not count it missing until a part's code reads it; adds one `import` line for each of the ten to `src/core/text.ts` and puts all ten into its `TEXT` table (`Object.assign`), beside the six files of step 4; adds the ten names to `ASSIGN` in `docs/world/play/surfaces.mjs` and to `ASSIGNMENTS` in `docs/world/play/textlint.mjs`; and writes in `surfaces.mjs` every surface of every Text heading of this design (its `about`, voice, limit and file) and every entry those headings list, with each codex subject of 0.9. A later part then writes only lines into its own file and runs `node docs/world/play/surfaces.mjs` to regenerate `_surfaces.json`. Where one surface has entries in two files (`item.desc`, `block.desc`, `toast`, `codex.seen`, `folk.*`), the file is given per entry, not per surface.

### 0.9 Codex subjects, in one list

Every codex heading is a name from `docs/world/names.json` (`Subject.name`, D.5), read by `codexName` in `src/data/codex.ts`, which throws on a subject it cannot name. Part 1 adds every subject and step below to `CODEX` in `src/data/codex.ts` and to its copy in `docs/world/play/surfaces.mjs`, every heading to `names.json` (kind `codex`, tongue `plain`, namer nobody, as step 4's `ground:` headings are), and the two small changes to `codexName` the table names; each later part writes only the lines. A step's flag is `cx:<subject>.<step>`, as now. No new `Step` value is added: each step is one of `sight`, `kill`, `seen`, `read`, `born`, `sand`, whose voices step 4 already fixes.

| Subject | Steps (new in bold) | Heading, and how `codexName` finds it | Opened by | Text id | Lines in |
| --- | --- | --- | --- | --- | --- |
| `ground:rework` (new) | **seen** | **Rework** (new `CODEX_NAMES` row; the heading of 6.12) | The first `work` op on any bench | `codex.seen:ground:rework` | `rpg-gear.json` (part 4) |
| `ground:settle` (new) | **seen** | **Leave It to Lie** (new `CODEX_NAMES` row; the heading of 6.12) | The first chest opening at which a piece settles | `codex.seen:ground:settle` | `rpg-gear.json` (part 4) |
| `old:hunter_harness`, `old:long_pike`, `old:stone_staff`, `old:flier_net`, `old:lees_jar` (new) | **seen** | The item's name (`codexName`'s `old` rule, `item(k).name`) | First pickup (`codex.pickup` off the ground, `codex.taken` out of a chest) | `codex.seen:old:<key>` | `rpg-gear.json` (part 4) |
| `people:sand` (exists: seen, read, born) | seen, read, born, **sand** | sand-country people (exists) | `notch:s.5` set: their telling of the stones | `codex.sand:people:sand` | `rpg-standing.json` (part 5) |
| `site:sand_store` (new) | **seen**, **sand** | Sand Store (new `STRUCT_NAMES` row `sand_store`, the structure's name of 9.10). Not `place:sand_store`: `codexName` reads `place:<k>` as `DIMS[+k]` | `seen`: the first time a player enters a Sand Store's room (the stores job); `sand`: `notch:s.3` set, where the fire people say their stores lie | `codex.seen:site:sand_store`; `codex.sand:site:sand_store` | `rpg-stores.json` (part 8); `rpg-standing.json` (part 5) |
| `site:sea_store`, `site:mud_store`, `site:quarry_store`, `site:air_store` (new) | **seen** | Sunk Store, Mud Store, Quarry Store, Hung Store (new `STRUCT_NAMES` rows) | The first time a player enters one of its rooms | `codex.seen:site:<row>` | `rpg-stores.json` (part 8) |
| `block:fitted_stone` (new) | **seen** | Fitted Stone: `codexName` gains `if (kind === 'block') return blockName(k);` | The first use or break of a fitted stone | `codex.seen:block:fitted_stone` | `rpg-stores.json` (part 8) |
| Each of the eight (`b_colossus` .. `b_sovereign`, bestiary) | as now, then **born** (`EIGHT_STEPS` gains `born` after `said`) | as now | `notch:h.3` set, for each `boss:n` set: what householders saw that killing let loose | `eight.born:<key>` | `rpg-standing.json` (part 5) |
| The nine older animals (bestiary, keyed by their creature keys, `elder_shade` .. `elder_shard`) | **sight**, **kill** only: `SUBJECTS` builds them with `m.elder ? ['sight', 'kill'] : BEAST_STEPS`, and `surfaces.mjs` gives them no `habit` or `once` | The creature's name (as every creature) | `sight`: its bar first shows to a crew member; `kill`: its first kill | `beast.sight:<key>`, `beast.kill:<key>` | `rpg-elders.json` (part 7) |
| `ground:draw` (new) | **seen** | **What Draws** (new `CODEX_NAMES` row; 6.5: built pieces draw) | The first dusk at which the draw count `D` (7.2) is 3 or more | `codex.seen:ground:draw` | `rpg-turn.json` (part 10) |
| `ground:held` (new) | **seen** | **A Held Stone** (new `CODEX_NAMES` row) | The first charge laid on any great stone | `codex.seen:ground:held` | `rpg-stones.json` (part 10) |
| `ground:grown` (new) | **seen** | **Gathering Again** (new `CODEX_NAMES` row; 4.10: a host left alone gathers again) | The first time any kind's growth `g` rises (11.2) | `codex.seen:ground:grown` | `rpg-stones.json` (part 10) |

---

## 1. Skill trees

### 1.1 What a player does

A new player has no ranks. At level 2 the first point of practice comes, and the pack's Skills tab (a new tab beside the attributes) shows five trees, one for each kind of work an arrival can take up (8.4, 5.7): **Melee**, **Ranged**, **Crystal-work**, **Totem** and **Cutting** (digging, building, smelting). Holding has no tree: no arrival can hold (1.6 Rooms and townsfolk).

Each tree is eight nodes in four rows, small enough to hold in the head: two plain nodes at the top, a fork of two below them (take one), two more plain nodes, and a fork of two at the foot that is the tree's end mark. A player spends a point on a node to take a rank. Deeper rows open as the player puts ranks into that tree (3 for row 2, 5 for row 3, 10 for row 4). A tree is full at 13 ranks.

Points come from practice: one at each level from level 2 to level 32, and one the first time the player is paid for a kill of each of the eight (so eight more over the Guide). A player at level 20 who has been at the first four kills has 23 points: one full tree and most of a second. By the end of the Guide (level 28 to 32 and eight kills) a player holds two full trees and most of a third. Points stop there: 39 at most, three full trees of the five, however long the player goes on. So one player is never everything, a crew of two already lacks nothing but two trees between them, and a crew of four covers all five jobs with room to double one.

What each tree is for, in a party (5.7 gives the work; this design gives the job):

- **Melee** stands in front: the raw remains it carries draw feeders, older animals and the eight onto it from farther than anyone else's, or it breaks their blows as they wind up, and at its foot either stands at the sitter of a held hearth or stone, or finishes what is nearly dead.
- **Ranged** takes the air and the reach: it brings fliers down, pins walkers, either strikes hardest from a steady stance or looses faster on the move, and at its foot either sets what it hits burning or marks for the crew what it hit.
- **Crystal-work** loosens: a body or plate of set matter it strikes counts for nothing for a few moments, so every blow after it goes in (6.8). It forks between a long single throw and a throw that splits over a pack, and ends either loosening dressed stone for a cutter or loosening the great.
- **Totem** handles numbers: small feeders that feed on kills, break nests, draw feeders off the crew and hold them in their jaws.
- **Cutting** opens and builds: hears the stone-eaters and their nests through rock or sets blocks fast, works forges hot, takes apart bodies of its tools' matter, and at its foot either breaks one hardness above its pick or breaks a store's fitted stone with no key (section 9).

When a player wants another path, they let ranks go in the Skills tab. The ranks stop working at once; the points come back at the next dawn the player wakes in their own bedroll after sleeping there. That is the cost: a night with fewer ranks, a bed, and in a crew the whole crew's night (sleep jumps the night only when everyone sleeps, `tickSleep`).

When each part opens: points from level 2 (the first night, about 52 experience); row 2 of a tree at 3 ranks there (about level 4); row 3 at 5 (level 6 to 8, around the first kill); row 4 at 10 (level 11 to 14, between the second and third kills). Nodes that need things of later play (Pitch needs coal; On the nest needs nests; At the sitter needs a householder or a held stone; Through dressed stone needs a store) work as soon as the thing exists.

### 1.2 Rules

**Points.**

| Rule | Number | Reason |
| --- | --- | --- |
| Points earned | `min(level - 1, 31) + kills8`, at most 39 | `kills8` is the count of the eight this player has been paid for at least once (`loot.share` sets a bit). A level is practice (1.6 Practice); a great fight is the most practice there is. Points from levels stop at level 32, the top of the Guide's range, so a player holds at most three full trees however long the server runs (the loop pays experience for years); levels themselves go on and still give attribute points |
| Points free | earned minus active ranks minus ranks let go and not yet back | So a let-go rank is not spent twice |
| Ranks to open row 2, 3, 4 of a tree | 3, 5, 10 ranks in that tree's rows above it | Row 2 by about level 4, row 4 by the third kill for a player who keeps to one tree |
| Ranks in a tree | 13 (3 + 3 + 1 + 3 + 2 + 1) | Full by about level 14 for one tree; two full trees by the end of the Guide |
| Fork | Rows 2 and 4 each hold a pair; a player may hold one of the two | A real fork: the other is closed until let go |
| Letting go | Any rank whose loss leaves every deeper rank's row still open; the deepest first | No rank stands on a row it no longer opens |
| Most ranks let go at once | 13 | One tree's worth a night |
| When let-go points come back | The first time the clock passes 0.98 (first light) while the player sleeps in the bedroll that is their `p.bed`, or `tickSleep` jumps the night with the player asleep in it | A night with fewer ranks, and a bed: the wait is the cost |
| Taking back a let-go rank before dawn | Allowed, free (op `keep`) | A mistake before sleeping costs nothing |

**The forty nodes.** `r` is the node's rank. "Feeder" excludes the eight and older animals unless the row says so. "Carrying" means the pack holds any item tagged `remains` (raw feeder remains, 1.3); every carrier draws a little whatever their ranks (2.3, Drawing), and `m3a` widens it. "Held ward" is any point in `MobSim.safeZones` (an occupied guest bed at night, a householder on the road at a hearth, a held great stone's sitter, section 11). "Set matter" is a creature of matter `stone`, `crystal` or `lees` (section 2). Every number is per rank unless it says otherwise.

Melee (`m`), the front:

| Id | Row, col | Name | Ranks | Does | Reason for the number |
| --- | --- | --- | --- | --- | --- |
| `m1` | 1, 0 | Stand fast | 3 | Knock taken -20% (`d.knockRes += 0.2`) | 0.6 at 3 leaves the 0.9 cap for the Kankāl Plate and the Heavy Harness to reach |
| `m2` | 1, 1 | Follow through | 3 | Melee harm +15% on a creature that is loosened, downed, pinned or gripped | The front finishes what the others open; +45% at 3 rewards a crew without making it needed |
| `m3a` | 2, 0, fork | Carry the draw | 1 | While carrying, the carrier's draw reaches 12 strides in place of 6: every feeder within 12 that chooses a target chooses this player; an older animal or one of the eight choosing a target with this player within 12 chooses this player with chance 0.8, and otherwise the nearest of the rest (in place of the nearest-body rule: 0.6 for the eight, `src/sim/boss.ts`; the striker-most rule for older animals, 8.2). Cost: spawning near this player counts half a player more (`near += 0.5`, in place of every carrier's 0.25) | 7.3 and 6.6: remains nobody drives draw feeders, and every carrier draws (2.3). The node is the practice of carrying them open at the belt, where they draw farther (invented here); 12 strides is a room; the cost is the draw itself |
| `m3b` | 2, 1, fork | Break the blow | 1 | A melee blow that lands on a feeder whose touch is due within 0.3 s (`atkCd <= 0.3`) resets its `atkCd` to its full `rate`; on an older animal it ends the wind-up of its current attack, once per 6 s per older animal | Timing in place of drawing: a blow at the right moment keeps a creature from striking |
| `m4` | 3, 0 | Brace | 3 | After standing still 0.5 s (body speed under 0.1, from the positions the host holds: the body stays within 0.05 of where it stood, whatever speed the client states) with a melee weapon held, harm taken -8% | -24% at 3 for standing ground, nothing while moving |
| `m5` | 3, 1 | Shoulder | 2 | Sprinting into a feeder knocks it 4 strides (rank 2: 6) and resets its `atkCd`; once per 3 s | Clears a doorway or a sitter's side |
| `m6a` | 4, 0, fork | At the sitter | 1 | Within 10 strides of a held ward: harm taken -25%, knock taken -50% | 5.7: melee is standing between the animals and the hand on the stone. The house ward and the great stone are where that work is done |
| `m6b` | 4, 1, fork | Finish | 1 | A melee blow that leaves a feeder under 15% of its life kills it | Packs go down faster; never on the eight or older animals |

Ranged (`r`), the air and the reach:

| Id | Row, col | Name | Ranks | Does | Reason |
| --- | --- | --- | --- | --- | --- |
| `r1` | 1, 0 | Draw weight | 3 | Arrow speed +10%, arrow drop -10% (`Proj.g` scales gravity 14) | Flatter shots at 3; reach is the archer's work |
| `r2` | 1, 1 | Wing shot | 3 | An arrow that hits a flier (`ai: 'flyer'`) downs it for 0.6 s (section 2: downed), once per creature per 5 s; an older animal that flies (Mahajat, Rim Vihanga) is downed 0.5 s whatever the rank | 1.8 s at 3 is time for a melee blow; 7.3: a flier crosses any ward, so the archer is what deals with it |
| `r3a` | 2, 0, fork | Steady stance | 1 | After standing still 0.5 s (body speed under 0.1, counted from the host's positions as for `m4`) with a bow held, arrows +25% harm | A shot from a set stance against a shot on the move; the archer who holds a place (5.7: killing from inside a held place) is the one who stands still |
| `r3b` | 2, 1, fork | Quick nock | 1 | Bow rate +25%, arrow harm -10% | The other way: speed on the move, against strength from one place |
| `r4` | 3, 0 | Fletcher | 2 | 20% chance an arrow is not used | 40% at 2 halves the coal and iron arrows cost a long fight |
| `r5` | 3, 1 | Pin | 3 | An arrow that hits a feeder on the ground pins it for 0.4 s (section 2: pinned), once per creature per 4 s | Stops a runner (Vaka, Kīta) long enough to close |
| `r6a` | 4, 0, fork | Pitch | 1 | With coal in the pack, arrows set what they hit burning for 3 s; one coal is used for every 8 arrows | 6.8 fire; the coal is the cost. A kill finished burning pays no coin and counts with the sand-country people (sections 2, 6) |
| `r6b` | 4, 1, fork | Spotter | 1 | A creature the archer hits is marked for 8 s for every crew member within 64 strides of it: a mark over it, drawn only while that member has it in sight (never through rock), and its life shown under the mark | Which body to strike is a job in a store or at night; it lends no strength (rule 7) and shows nothing a crew member could not see |

Crystal-work (`c`), loosening:

| Id | Row, col | Name | Ranks | Does | Reason |
| --- | --- | --- | --- | --- | --- |
| `c1` | 1, 0 | Clean line | 3 | Staff arm cost -8% | 6.6: a good line loses little; -24% at 3 |
| `c2` | 1, 1 | Loosen | 3 | The loosened state a throw leaves lasts +1.5 s (base 2 s) | 6.5 s at 3: the window in which a crew's blows go in |
| `c3a` | 2, 0, fork | Long throw | 1 | Throw speed +40%, throw life +50% | One hard target far off |
| `c3b` | 2, 1, fork | Split throw | 1 | A throw that hits breaks into three pieces that loosen (no harm) every creature of set matter within 3 strides of the hit | A pack of stone kinds (Silahādak in a store) loosened at once |
| `c4` | 3, 0 | Overdrive | 2 | With the arm too spent for a throw, the throw costs 4 life (rank 2: 3) instead, and every fifth such throw adds one step of the overdriven arm (section 2) | 6.8: driving past what the arm will take is possible and costs the body |
| `c5` | 3, 1 | Steady hand | 3 | The arm returns +12% faster after 2 s without a throw | Between packs |
| `c6a` | 4, 0, fork | Loosen stone | 1 | A throw that hits a block of `wardstone`, `fitted_stone`, `rough_block`, `sandstone_bricks` or any `*_ore` loosens that block for 10 s: picks break it in a third of the time | 6.6: crystal loosens what it is pointed at; a cutter and a crystal-worker open a store together |
| `c6b` | 4, 1, fork | Against the great | 1 | The eight and older animals take the loosened state for its whole time (otherwise half) | The fight with the great is where plate counts most (6.8: strongest against the best armour) |

Totem (`t`), numbers:

| Id | Row, col | Name | Ranks | Does | Reason |
| --- | --- | --- | --- | --- | --- |
| `t1` | 1, 0 | Feeding | 3 | A small feeder that kills feeds; for 10 s its harm is +10% for each kill fed on, up to three | 6.6, 7.5: raw remains are food; what eats grows |
| `t2` | 1, 1 | Long leash | 3 | Small feeders go for feeders within 18 + 4 strides of the bearer (30 at 3) | The pack beyond the door |
| `t3a` | 2, 0, fork | Second bone | 1 | One more small feeder (`d.minions + 1`) | 6.6: a few worn pieces let the hand have another; practice is one more |
| `t3b` | 2, 1, fork | One fed well | 1 | One small feeder of the bearer's at a time is fed well, the one formed while none of theirs out is (so a summon at the cap that sends the fed-well one away forms another): +100% harm, 1.5 times the size, and each of its blows counts as two mouths for In the jaws (`t6a`) | One strong body against one more weak one: at two small feeders both forks give three feeders' harm, `t3a` spread over three bodies for Draw off, `t3b` in one body that grips alone |
| `t4` | 3, 0 | On the nest | 2 | When no feeder is in reach, small feeders go to a `brood_nest` within reach; a nest with a small feeder against it for 6 s (rank 2: 3 s) breaks, counted for the bearer | Nests are what stores are full of (1.6, 3.7); breaking one raises the sand-country people (section 6) |
| `t5` | 3, 1 | Draw off | 3 | Small feeders have life (20% of the bearer's most life) and can be struck; a feeder within 4 strides of one goes for it for 1.5 s (once per creature per 8 s) | 7.3, 4.10: packs with nothing over them are food for every other kind; the small feeder is food. 4.5 s at 3 |
| `t6a` | 4, 0, fork | In the jaws | 1 | A feeder struck by two mouths of the bearer's small feeders within 1 s is gripped for 0.8 s (older animals 0.4 s), once per creature per 6 s | Two mouths on one body |
| `t6b` | 4, 1, fork | Forming again | 1 | A small feeder that is killed forms again at once for 10 arm (half the 20 a totem drive costs) | Keeps Draw off going |

Cutting (`k`), opening and building:

| Id | Row, col | Name | Ranks | Does | Reason |
| --- | --- | --- | --- | --- | --- |
| `k1` | 1, 0 | Along the joint | 3 | Mining +12% (`d.mining`) | 5.7: a cutter parts set matter along its joints |
| `k2` | 1, 1 | Clean ore | 3 | 8% chance a broken `*_ore` block gives one more | 24% at 3: a crew's bars, a sink for forges and benches |
| `k3a` | 2, 0, fork | Listen at the rock | 1 | Sneaking for 2 s with a pick held shows, for 6 s, a mark at the edge of sight in the direction of every `stonegnawer` (older or not) and every `brood_nest` within 24 strides, through rock (client only: the client has the creatures in its interest and the cells of its chunks) | 7.3: the stone-eater's grinding carries through rock before a miner breaks through to it, and a nest is where they breed; a cutter learns to hear it |
| `k3b` | 2, 1, fork | Quick setting | 1 | Placing a block costs half the action credit; reach for placing +1.5 | Walls and light up in a night or in a set piece |
| `k4` | 3, 0 | Cut a body | 3 | A pick, axe or shovel used as a weapon does +15% on creatures of the matter its tool takes (on top of the tool rule, section 2) | 6.8: the tool that takes a kind of ground takes apart a body of it |
| `k5` | 3, 1 | Work hot | 2 | Every forge within 6 strides of this player works 20% faster (40% at 2); the highest rank within 6 counts, not the sum | Smelting is the cutter's trade (5.7); one hand on a forge, so no sum (rule 7) |
| `k6a` | 4, 0, fork | Hard edge | 1 | A block that needs one tool power more than the held tool has can be broken, in 4 times the time | Hardness is the world's lock (1.6 Breaking ground); a cutter can force it, slowly, in a place that wants the cutter dead |
| `k6b` | 4, 1, fork | Through dressed stone | 1 | A pick in this player's hand breaks a `fitted_stone` (section 9) in 4 times the time it would take for `wardstone`, in place of 20 times: with a Jalit pick, 3.6 s a piece in place of 18 | The cutter is the crew's way into a store with no remains to spare: a piece set back flush has no open joint, and a cutter finds where to start it (6.6: where to cut is learned by the hand) |

Behaviour nodes, so no tree is only numbers: Melee `m3a`, `m3b`, `m5`, `m6a`, `m6b`; Ranged `r2`, `r3a`, `r5`, `r6a`, `r6b`; Crystal-work `c2`, `c3b`, `c4`, `c6a`, `c6b`; Totem `t1`, `t3b`, `t4`, `t5`, `t6a`, `t6b`; Cutting `k3a`, `k3b`, `k6a`, `k6b`.

### 1.3 Data

`src/data/skills.ts` (new):

```ts
export type TreeKey = 'melee' | 'ranged' | 'magic' | 'summon' | 'cut';
export interface SkillNode {
  id: string;            // 'm1' .. 'k6b'
  tree: TreeKey;
  row: 1 | 2 | 3 | 4;
  col: 0 | 1;
  max: number;           // ranks
  fork: boolean;         // rows 2 and 4: the pair excludes each other
  per: number[];         // the numbers of the row above, by rank or by field, read by src/sim/skills.ts
}
export const NODES: readonly SkillNode[];   // the forty, in the order of the tables above: tree by tree, row by row, col 0 then 1
export const ROW_NEED = [0, 0, 3, 5, 10] as const;
export const TREE_MAX = 13, LETGO_MAX = 13;
export const nodeIndex: (id: string) => number;   // the wire position
```

The index of a node in `NODES` is its position in every wire string and every record (0 to 39), so the order above is fixed for ever; a later node goes on the end.

Item tag `remains` (in `src/data/items.ts`, `tags`): `gel`, `thorn`, `shade_essence`, `chitin`, `frost_fang`, `bog_pearl`, `rust_core`, `spore_sac`, `moth_dust`, `rift_scale`, `shard`, `moon_sliver`, and the nine older animals' remains of section 8 (which also carry the tag `elder`). Not `bone` (boiled out already), not the great remains of the eight (they are their own state, section 2).

`src/sim/skills.ts` (new): `rank(stats, i): number`, the digit of `stats.sk` at node `i` (host and client prediction alike), `free(stats): number`, `canTake(stats, i): string | null` (the refusal text id or null), and the hooks named in 1.6.

### 1.4 State

| State | Whose | Field | Saved as | Old save becomes |
| --- | --- | --- | --- | --- |
| Active ranks | each player | `PlayerStats.sk: string` (40 digits '0'..'3') | `stats.sk` in `PlayerStats.serialize` | absent: forty zeros, every point free (a level 30 save opens with 29 points to spend) |
| Ranks let go, not yet back | each player | `PlayerStats.sl: string` (40 digits) | `stats.sl` | absent: forty zeros |
| The eight paid for | each player | `PlayerStats.sb: number` (bits 0..7 for boss 1..8) | `stats.sb` | absent: 0; each bit is set the next time the player is paid for a kill of that one. A share paid to an id not in memory carries its bit in `shared.owed[id].sb` (optional, absent before step 5), set on the player by `join` with the rest of the credit |
| Arrows toward Pitch's next coal, throws toward Overdrive's next step | each player | `PlayerStats.pc` (0..7), `PlayerStats.dc` (0..4) | `stats.ps.pc`, `stats.ps.dc` (written only when nonzero) | absent: 0 |

Skills live in `PlayerStats` beside `attr` and `points`, because the `spend` precedent puts op-changed attributes there and `InvWire` already carries them. A solo save (record id `local`) and a server player file read the same way.

### 1.5 Wire

- **Ops** (in `InvOp`, `src/sim/invops.ts`, pure over `OpState.stats`): `{o: 'learn', n}` (take a rank of node `n`), `{o: 'letgo', n}`, `{o: 'keep', n}`. `validate.ts` `op()`: each `fields(m, 4)`, `n` an integer 0..39. `applyOp` refuses (with `ok: false` and the refusal text) a rank beyond `max`, a closed row, the other half of a held fork, no free points, a let-go that would leave a deeper rank on a closed row, more than 13 let go. No randomness.
- **To the player**: `InvWire` (`src/net/protocol.ts`, `invWire` in `src/net/invsync.ts`) gains `sk`, `sl` (40-character strings) and `sb` (number), sent with every `st.inv`, so `InvSync` replays pending learn ops over the host's base (contract 2.3, mistake 4). 89 bytes more on each full `InvWire` (which already runs 0.6 to 1.1 kB, and goes only after an op that changed the pack, points or ranks).
- **To the crew**: `PlayerInfo` (the roster `pl`) gains `sk` (40 characters), so another's tree can be read and the crew list can name each player's main tree. Sent when it changes (a learn or let-go), to 8 sockets: 50 bytes each.
- **Dawn**: the host frees let-go points in `tickSleep` and at the clock's pass of 0.98, and sends a fresh `st.inv` and a toast.
- **What a raw client could try, and the check**: a learn op for a closed or full node, or without points: `applyOp` refuses it on the host from the host's own `stats`; a forged `sk` in a message: no message carries `sk` inward. Effects are computed on the host from its own `stats.sk`; the client's copy only predicts.

### 1.6 Hooks, file by file

| Node | Where the host applies it |
| --- | --- |
| `m1`, `k1`, `t3a` | `PlayerStats.recompute` adds to `d.knockRes`, `d.mining`, `d.minions` (client prediction sees it through the same function) |
| `m2`, `k4` | `attack` (`src/sim/actions.ts`) multiplies the raw harm before `MobSim.hurt` |
| `m3a` | `MobSim.aim` (`src/sim/mobs.ts`): the carriers' draw radius is 12 for this player (6 for any other carrier), as `carryReach(stats)` of `src/sim/skills.ts` gives it to `drawFirst` of `src/sim/states.ts`; `chooseTarget` (`src/sim/boss.ts`, the eight's choice: the nearest with probability 0.6) and `ElderSim.target` (`src/sim/elders.ts`) take a carrying `m3a` player within 12 with chance 0.8 before their own rule; `trySpawn` (`src/sim/spawn.ts`) adds 0.5 to `near` for that player in place of 0.25, as `carryNear(stats)` gives it to `nearAdd` |
| `m3b` | `attack`: before `hurt`, `if (m.atkCd <= 0.3) m.atkCd = def.rate ?? 1`; older animals: an attack still in its wind-up (`ElderState.t` under the attack's `windup`) is dropped (`atk = null`, `wind`, `t` and `step` 0), once per 6 s per older animal |
| `m4`, `m6a`, `r3a` (the stillness count) | `hurtPlayer` (`src/sim/player.ts`) multiplies the raw harm (and the knock sent in `hurt`) before `PlayerStats.damage`; `p.stillT` is counted in `tickPlayer` (through `tickSkills`) from the host's own positions, never from the velocity a `move` states |
| `m5` | `tickPlayer`: while sprinting (move flag), the first feeder whose box is within 0.6 of the body is knocked through `MobSim.knock(m, dx, dz, 4 or 6)` (a new two-line helper out of `hurt`) |
| `m6b` | `MobSim.hurt`, when `via` is null and the blow came from `attack` (`hurt` gains an argument `kind`, section 2) |
| `r1`, `r3a`, `r3b`, `r4`, `r6a`, `c1`, `c3a`, `c4` | `fire` (`src/sim/actions.ts`) and `attackRate` (`src/sim/rules.ts`, which the client runs too) |
| `r2`, `r5`, `r6a`, `r6b`, `c2`, `c3b`, `c6a`, `c6b` | `ProjSim.step` on a hit (`src/sim/projectiles.ts`), through `states.apply` (section 2) and, for `r6b`, an fx `['sp', mobId, 8]` with scope `{dim, x, y, z, r: 64}` |
| `c5` | `PlayerStats.tick` (arm return), with `lastThrowT` counted there |
| `c6a`, `k6a`, `k6b` | `breakTime` and `canHarvest` (`src/sim/rules.ts`, shared with the client) take the player's ranks and the loosened-block set (`realm.looseCells`, mirrored on the client from fx `['lb', x, y, z, s]`) |
| `k2` | `breakBlock` (`src/sim/actions.ts`) |
| `k3a` | client only: `listenMarks(view: ListenView)` in `src/client/skillsight.ts` (part 3's own file) reads the creature views' stonegnawers (`EntityStore.mobs`, passed in by the HUD with the player's place, sneaking, held item and stats; it edits neither) and the `brood_nest` cells of loaded chunks within 24, and returns marks that the HUD draws at its edge; part 1 places the one call in `src/ui/hud.ts` and the stub returning none |
| `r6b` | client only: `spotVisible` in `src/client/skillsight.ts` says whether a ray from the eye to the creature meets no opaque block; the `sp` fx handler part 1 writes in `src/client/rpg.ts` keeps the mark, and the HUD draws it only while `spotVisible` is true (the stub returns false) |
| `k3b` | reach in `onEdit`; the cost in the client's placing cadence (`src/player/interact.ts` multiplies its right-click cooldown by `ActHost.useMul()`, which `Combat` answers with `placeCost(stats)` after a placing), since the host spends no action credit on a placing |
| `k5` | `tickForge` (`src/sim/blocks.ts`): the forge's work rate multiplied by `1 + 0.2 * best` over active players within 6 |
| `t1`, `t2`, `t3b`, `t4`, `t5`, `t6a`, `t6b` | the `minion` case of `MobSim.tick` (`t3b`: a minion spawned while none of the bearer's still out has `Mob.fed` gets `Mob.fed = 1`, counted after the oldest is sent away at the cap); `t5` adds `Mob.tm` (a creature's target that is a small feeder, set on each target pass of `aim` from `minionBait`, closed on as on a player) and lets a feeder's touch strike a small feeder (`minionTouched`); `t4` breaks the nest through `breakNatural` and calls `codex.broke` and the standing hook |

### 1.7 Alone and together

Alone, a player takes what the night needs: most solo players will fill Melee or Ranged first and Cutting second, and every node works with no other body (Carry the draw on a lone player just means everything comes to them, which a solo player has anyway; its spawn cost is the same). Nothing in a tree needs a second player, and no node raises another player (rule 7).

A second player rewards a crew by doing what the first does worse: a Crystal-worker loosens and a Melee player's Follow through hits +45% on what is loosened; a Ranged player downs a Mahajat that a Melee player then reaches; a Totem bearer's Draw off takes a pack off a Crystal-worker; a Cutter opens a fitted wall (section 9) while the others hold the room. A fourth player makes the five jobs nearly whole. Eight players double jobs across two places (a held stone's four roads, a store's two set pieces).

### 1.8 The world

- Stands on 8.4 and 5.7 (the roles, and that nobody is born to one; anyone can take up any; each is one body with a material at a cost); 6.6 (crystal-work, totems, arm, lines, Limits); 6.8 (loosening, the tool rule, an overdriven arm); 7.3 (the shade-kind goes for whoever carries the most lees; feeders eat feeders); 1.6 Practice (levels and points are the game's measure of practice); 1.6 Breaking ground (hardness).
- What it shows in play: the cause of each job. Melee carrying remains draws; crystal loosens plate; small feeders eat what they kill; the pick is the tool for stone bodies.
- Forbidden and kept out: nothing turns feeders or holds (only a householder, 6.8 Turned); nothing raises another player (rule 7); no fourth effect of crystal (no fire bolt, no healing, no shield); nothing binds or commands a small feeder (7.5).
- Names. In `names.json` already: `style:melee` Melee, `style:ranged` Ranged, `style:magic` Crystal-work, `style:summon` Totem. To be added (plain English, `kind: label`, namer nobody, L.8 step 1, since no people on the ground names a practice): `style:cut` **Cutting** (no apostrophe; replaces the kit sample's "Cutter's trade"); the forty node names of 1.2 as `skill:<id>` (`kind: label`); `ui:skills` **Practice** (the tab's title: 1.6's word for what levels measure).

### 1.9 Text

File `docs/world/play/text/rpg-skills.json` (part 3), all `label` voice:

| Surface | Keys | Lines | Limit |
| --- | --- | --- | --- |
| `skill.name` | 40 node ids | 40 | 22 |
| `skill.does` | 40 node ids | 40 | 96 (one sentence with the numbers as slots, e.g. "Knock taken -{n}%.") |
| `skill.tree` | 5 tree keys | 5 | 14 |
| `skill.ui` | `points`, `take`, `letgo`, `keep` (shown "Take back"), `back_at_dawn`, `full`, `no_points`, `needs_row`, `fork_taken`, `deeper_first`, `too_many`, `read_only`, `main_tree` | 13 | 40 |
| `toast` | `practice_back` ("{n} points of practice come back.") | 1 | 60 |

### 1.10 Windows

`src/ui/models/skills.ts`: `skillsModel(inv: Inventory, stats: PlayerStats, roster: PlayerInfo[], seat: number, own: number): SkillsModel` (the client's pack and stats, the roster, the seat shown and the player's own seat).

```ts
interface SkillsModel {
  seats: { seat: number; name: string; main: TreeKey | null }[];   // every crew member; `seat` of the one shown
  viewing: number; mine: boolean;                                  // another's tree is read, not changed
  points: number; lettingGo: number;                               // free points; ranks let go and not yet back
  trees: { key: TreeKey; name: string; ranks: number; nodes: {
    id: string; row: number; col: number; shape: 'square' | 'cut' | 'spike';   // plain row, fork, end mark
    name: string; does: string; rank: number; max: number; gone: number;      // `gone`: ranks let go
    take: boolean; letgo: boolean; keep: boolean; why: string | null }[] }[];
}
```

Callbacks become ops: Take sends `learn`, Let go `letgo`, Take back `keep`. Revision: the pack's `rev`, the seat shown and each roster member's `sk`, compared every frame while the tab is open. Drawn by `drawSkills` in `src/ui/skillsView.ts` (part 3): one tree at a time behind five tree chips, its eight nodes in four rows of two, each with its ranks as pips (let-go ranks marked), its buttons, and what it does as the tooltip; a node whose row is shut or whose pair is held is dimmed. The pack's **Practice** tab and its one call are part 1's lines in `Windows` (`src/ui/windows.ts`), which draws the column under the tabs by the tab open.

### 1.11 Proof

Sim tests (`scripts/tests/`, two players `a` and `b` from `codexlib.ts` `crew()`):

| Test file | What it asserts |
| --- | --- |
| `skills-ops.test.ts` | Each refusal of 1.5 with its text; points at level 1 (0), level 5 (4), level 32 (31), level 60 (31), after a `boss:2` share (+1, once only), and 39 at level 60 with all eight paid; a fork's other half refused; a let-go leaves the deeper rank refused; `keep` restores; save and load round trip of `sk`, `sl`, `sb`; a record with no `stats.sk` loads as forty zeros with all points free |
| `skills-dawn.test.ts` | Let-go points stay away through a night not slept; come back when `tickSleep` jumps the night with `a` in its own bed; not for `b`, awake |
| `skills-melee.test.ts` | Carrying without the node: a gloomshade 5 strides from `a` (carrying `thorn`) and 3 from `b` chooses `a`, at 10 strides from `a` it chooses `b`; `m3a`: a gloomshade 3 strides from `b` and 10 from `a` (carrying `thorn`) chooses `a`; over 1,000 target choices of a `b_colossus` with `a` (carrying, `m3a`) 8 strides off and `b` 3 strides off, `a` is chosen 0.8 within 0.03; `m3b`: a thornling with `atkCd` 0.2 hit by `a` has `atkCd` 1; `m6a`: `a` inside an occupied guest bed's zone at night takes 75% of a blow; `m4`: a body moved 4 strides a second whose stated speed is 0 is not still, and one standing in place with a stated speed of 3 is |
| `skills-ranged.test.ts` | `r2` rank 3 downs a crag_bat for 1.8 s, not again within 5 s; `r3a` an arrow loosed after 0.5 s still does 1.25 times one loosed while walking; `r5` pins a frost_stalker 1.2 s; `r6a` with coal sets burning and uses one coal per 8 arrows; `r6b` sends `sp` to `b` within 64 and the client's mark is hidden while a wall stands between `b` and the creature |
| `skills-crystal.test.ts` | `c2` rank 3 loosens a stonegnawer for 6.5 s; `c3b` loosens two more within 3; `c4` at empty arm takes 4 life a throw and adds overdrive every fifth; `c6a` thirds the break time of `wardstone` for 10 s on both sides (host `breakTime` and client prediction from the fx) |
| `skills-totem.test.ts` | `t4` breaks a `brood_nest` in 6 s and counts `codex.broke` for the bearer; `t5` a thornling within 4 of a small feeder strikes the small feeder; `t6a` gripped 0.8 s by two small feeders, and by one fed-well small feeder alone with `t3b`; `t3b` the first small feeder does twice the harm and the second the usual |
| `skills-cut.test.ts` | `k6a` with an iron pick breaks `cindrite_ore` (needs one power more) in 4 times the time, and still not `umbrite_ore`; (`k6b` on a `fitted_stone` is asserted in `fitted.test.ts`, 9.13); `k5` a forge 4 strides from `a` works 1.4 times as fast at rank 2, not 2.8 with `b` beside it holding rank 2 too |

Bot scenario `trees` (`scripts/scenarios/trees.ts`): Ada and Bea connect; `cmd xp` to level 12 each; Ada takes `m1` 3, `m2` 3, `m3a`; Bea takes `c1` 3, `c2` 3, `c3b`; checks `/players` shows the ranks and each bot's roster shows the other's `sk`; Ada carries `thorn`, a gloomshade is put beside Bea and goes for Ada within 2 s; Bea throws at a stonegnawer and the bot's creature-state mirror shows it loosened for 6.5 s, during which Ada's blow numbers are larger; Ada lets go `m3a`, sleeps in her bed with Bea asleep, the night jumps, Ada's free points rise by one; the server restarts and every rank is still there; a late third bot reads both trees from the roster.

### 1.12 Cost

Server step: a rank lookup is one character of `stats.sk`. `m3a` and `t5` add, in `aim` (every 15 ticks per creature), a pass over the drawing players and small feeders within 12 (at most 8 players and 16 small feeders): under 0.02 ms at 200 creatures. Frame: `k3a` scans at most 49 x 49 x 49 cells of loaded chunks for `brood_nest` once when triggered (spread over 4 frames, under 0.5 ms each) and draws a handful of marks for 6 s. Wire: 89 bytes more per full `InvWire`, 50 bytes per roster change; nothing per tick.

---

## 2. Kinds of harm, what turns them, and states of a body

### 2.1 What a player does

From the first night, every blow has a kind, and every creature is made of something (6.8, 7.3). A player swings an iron sword at a Silahādak in a cave and sees small grey numbers: an edge turns on stone scale. They switch to their iron pick and the numbers come up large and gold-edged: the pick is the tool that takes stone, and it takes apart a body made of it. Nobody has to read a table: the creature looks like what it is made of (the stone kinds are stone, the thorn kinds are bramble, the shade is dark bone), and the number says how the blow went.

By the first kill the player has met fire: a Jalit arrow (after `boss:2`'s forge) sets bramble and hide burning, and a burning thornling pays no coin when it dies, because fire destroys remains (6.8). They have met loosening from the other side: a Tama's touch loosens their plate for three seconds. In the hollow (after `boss:3`) the fungus kinds leave spore in a cut that grows in the dark and takes strength until daylight, fire or a Greater Salve ends it, so staying below has a cost. A crew walking home from a first kill with the great remains in a pack has every feeder in reach coming for the one who carries them. From `boss:1` on, a feeder of a host whose strongest the crew has killed will not walk into a householder's reach at night; it stands at the edge.

Mastering it means carrying the right tool for the country, letting a crystal-worker loosen plate before the heavy blows, keeping fliers down for the melee, burning or not burning a kill by choice (section 6), and treating spore before it reaches three.

### 2.2 Rules: kinds of harm

Six kinds (6.8). Internal key, shown name, what delivers it:

| Key | Shown | Delivered by |
| --- | --- | --- |
| `edge` | Edge | Swords, axes, the Steel Saw, the Long Pike, arrows, a small feeder's teeth, teeth, thorn, claws, blades |
| `weight` | Weight | Picks, shovels, a creature's bulk, slams, charges, burrows, thrown rock, rust and crystal |
| `fire` | Fire | The Jalit arrow and Pitch (as a state), embers, burning pitch, lava, `great_fire` |
| `loose` | Loosening | A staff's throw, a Tama's or a Chandasāvak's touch as it feeds, the beams of Ratan and Nihān (4.8, 4.10) |
| `fall` | Fall | A landing from more than 3.6 strides (as now, `handleMove`) |
| `sun` | Sun | Full daylight on the shade and deep kinds (as now) |

Twelve matters (7.3, 7.1, chapter 4), with the multiplier each kind of harm takes against it. The tool rule multiplies once more (2.2.1).

| Matter | Edge | Weight | Fire | Loosening | Set (takes the loosened state) |
| --- | --- | --- | --- | --- | --- |
| `growth` (bramble, sapling, reed, peat, root, bark) | 1.25 | 0.6 | 1.5 | 0.75 | no |
| `jelly` | 1 | 0.6 | 1 | 0.75 | no |
| `fungus` (cap, thread, cap dust) | 1.25 | 0.6 | 1.5 | 1 | no |
| `shade` (bone and the dark matter of feeders) | 1 | 1 | 1 | 0.75 | no |
| `hide` (hide, feather, fibre) | 1.25 | 1 | 1.5 | 1 | no |
| `stone` (stone scale, rust, dressed stone) | 0.6 | 1.5 | 0 | 1.5 | yes |
| `crystal` | 0.6 | 1.5 | 0 | 1.5 | yes |
| `coal` (bodied in heat) | 0.75 | 1 | 0 | 1 | no |
| `grit` | 0.6 | 1 | 0 | 0.75 | no |
| `lees` (lees set hard and pale) | 0.75 | 1.25 | 1 | 1.5 | yes |
| `pale` (the pale stuff of the islands) | 1 | 1 | 1 | 1 | yes |
| `flesh` (people, ordinary animals) | 1 | 1 | 1 | 1 | no |

Why these numbers: 1.5 is "yields" (6.8's lists of what yields to each kind); 0.6 to 0.75 is "turns" or "does not yield", kept above one half so no kind of weapon is useless against any common creature (a Crystal-worker still kills a Tama at night, in four throws of an iron staff in place of three); 0 is fire on what does not burn (it applies only to the burning state and to fire harm, never to an arrow's edge); 1.25 is a lesser "yields" (hide to an edge, lees to weight, as it is set hard).

**2.2.1 The tool rule.** A pick, axe or shovel used as a weapon multiplies by 1.5 more against the matters its tool takes: axe `growth`; pick `stone` and `crystal`; shovel `grit` (6.8). The Steel Saw is an axe. So an iron pick on a Silahādak does `6 x 1.5 x 1.5 = 13.5` before plate, and an iron sword `9 x 0.6 = 5.4`.

**2.2.2 The path of a blow on a creature** (`MobSim.hurt`, which gains `kind: HarmKind`):

```
mult  = MULT[kind][matter] * (tool takes matter ? 1.5 : 1)
def'  = def * (loosened ? 0 : 1) * (kind === 'loose' ? 0.5 : 1)
dmg   = max(1, round(raw * mult - def' * 0.5))
```

`raw` is today's (weapon harm, `dmgMult`, crit, spread). Loosening ignores half of plate, and a loosened body has none (6.8: "strongest against the best armour, and a blow that follows it goes in").

**2.2.3 The path of a blow on a player** (`hurtPlayer` gains `kind`; `PlayerStats.damage` gains `defMul`):

| Kind | Armour counts | Then |
| --- | --- | --- |
| `edge`, `weight` | in full (`def * 0.5`, as now) | |
| `fire` | half | The player burns 3 s (2.4) |
| `loose` | half | The player is loosened 3 s (2.4) |
| `fall`, `sun` | not at all (as now) | |

A loosened player's armour counts half for every kind until it ends. A hit by a spore carrier (2.3) that takes at least 1 life may leave spore.

Who passes which kind to `hurtPlayer`: a creature's touch, its row's `harm` (2.2.4); a creature's shot, its projectile's (`PROJ_HARM`); a great feeder's or older animal's primitive, as 2.2.4 says; thorns (`d.thorns`) on the creature, `edge`; lava and `great_fire`, `fire`; a landing and the islands' void, `fall`; starving, spore and an Overdrive throw pass no kind (they already ignore armour). Every call site of `hurtPlayer` and `MobSim.hurt` (`attack`, `fire`, the minion case, thorns, `ProjSim.step`, `strike` and `shoot` in `boss.ts`, `tickPlayer` hazards, `handleMove`) gains the argument in part 1.

**2.2.4 What each creature is made of and how it harms.** `src/data/harm.ts` `CREATURE_HARM` (every key of `MOB_LIST` must have a row; a test fails otherwise). `host` is the rank of the host it belongs to (7.3: woodland 1, sand 2, shade 3, hollow 4, flying 5, island 6, deep 7, stone-eaters 8; kinds placed with no host rank 1, as weak as the least). `spore` is the chance a harming hit leaves spore. `plate` marks a body that takes the loosened state though its matter is not set (umbrite plates, wardstone plates). `air` marks a flier that never lands (rule 6: no ward turns it).

| Key | Shown | Matter | Touch or shot | Spore | Host | Notes |
| --- | --- | --- | --- | --- | --- | --- |
| `woolback`, `gobblet`, `burrowhog`, `dune_skipper`, `glimmerfin` | (animals) | flesh | none | | 0 | ordinary animals are not feeders |
| `gloomshade` | Tama | shade | loose | | 3 | its touch feeds |
| `thornling` | Kantak | growth | edge | | 1 | |
| `gelcap` | Kinva | jelly | weight | | 1 | |
| `bog_lurker` | Kaddam | growth | weight | | 1 | |
| `frost_stalker` | Vaka | hide | edge | | 1 | |
| `cinder_wisp` | Angār | coal | fire (`ember`) | | 2 | |
| `stonegnawer` | Silahādak | stone | edge | | 8 | |
| `cave_skitter` | Lūta | hide | edge | | 1 | |
| `crag_bat` | Jatu | hide | edge | | 5 | roosts, so it is turned |
| `rustbound` | Nihirakka | stone | weight (`rustbolt`) | | 1 | |
| `sporeling` | Kavak | fungus | edge | 0.5 | 4 | |
| `mycelid_knight` | Asikavak | fungus | edge | 0.5 | 4 | plate |
| `umbral_moth` | Salaha | fungus | edge (`mothdust`) | 0.5 | 5 | air |
| `glowmaw` | Sagāl | fungus | edge | 0.5 | 4 | |
| `rift_ray` | Vihanga | pale | edge | | 5 | air |
| `shardling` | Sakal | crystal | weight | | 6 | |
| `aether_wisp` | Kajjot | crystal | weight (`aetherbolt`) | | 5 | air |
| `ashen_raider` | (fighter) | flesh | edge | | none | people: never turned, never counted |
| `ashen_hexer` | (fighter) | flesh | fire (`hex`) | | none | burning pitch (7.4) |
| `siege_brute` | (fighter) | flesh | weight | | none | |
| `moonspawn` | Chandasāvak | lees | loose | | 7 | |
| `lunar_howler` | Ulūk | lees | edge | | 7 | air |
| `sproutling` | Paroha | growth | edge | | 1 | |
| `dune_mite` | Kīta | grit | edge | | 2 | |
| `b_colossus` | Vanahar | growth | weight; `rootspike` edge | | (great) | |
| `b_maw` | Maruhar | stone | weight; `sandball` weight | | (great) | |
| `b_warden` | Kankāl | shade | loose; `wardenorb` loose | | (great) | partly `lumenite`, past loosening (4.5): never loosened |
| `b_sporemother` | Guhamāt | fungus | weight; `sporebomb` edge | 1.0 | (great) | |
| `b_regent` | Jīmūt | pale | weight; `lightning` edge | | (great) | the bolts are pieces of its body (4.7) |
| `b_luminarch` | Ratan | crystal | weight; `prismray` and its beam loose | | (great) | 4.8 |
| `b_hart` | Kuranga | lees | weight; `moonblade` edge | | (great) | |
| `b_sovereign` | Nihān | stone | weight; `cairnstar` weight (the lamps of the housing, 4.10); its beam loose | | (great) | |
| nine older animals | section 8 | as their kind | as section 8 | | as their kind | |
| townsfolk, small feeders | | flesh | none | | | townsfolk take nothing (as now) |

Boss attack primitives: `charge`, `slam`, `burrow` and contact are `weight`; `beam` is `loose`; `volley`, `spiral`, `rain`, `ring` use their projectile's kind. Projectiles not named above: `arrow` edge; `bolt2`..`bolt10` (staff throws) loose.

Weapons (derived, no new field): melee weapon with `tool.kind` pick or shovel: weight; any other melee weapon: edge; ranged: edge (an `ember_arrow` also burns 3 s, 6.7); magic: loose; a small feeder's blow: edge.

### 2.3 Rules: states of a body

**On players.** Internal key, shown name, cause, course, end. All numbers per player.

| Key | Shown | Cause | Course | Ends | Through a fall |
| --- | --- | --- | --- | --- | --- |
| `spore` | Spore | A harming hit by a creature with `spore` chance (2.2.4), at that chance; one stack, up to 5 | Every 5 s, takes as many life as stacks (armour does not count; never the last life); natural healing stops at 3 stacks or more; in darkness (light at the head under 7, sky light counted only by day) one more stack every 90 s | Daylight on the living ground (sky light 12 or more at the head and `dayAmount > 0.5`): one stack every 6 s. A Greater Salve: all. A lit torch held to the wound (use a `torch` while sneaking): all, for 6 life and the torch | stays: the body is the same body (1.6 The way) |
| `overdrive` | Overdriven | A tonic or greater tonic drunk while the arm is under half full; every fifth throw of Overdrive (`c4`); one step each, up to 3 | Every working costs 20% more arm per step | A night's sleep: the clock passes first light while the player sleeps in their own bed, or `tickSleep` jumps the night with the player asleep | stays |
| `draw` | Drawing | The pack holds great remains (the pack counted with the cursor and the crafting grid, so remains moved there out of it still draw; `heartroot`, `scorched_core`, `warden_sigil`, `queen_spore`, `storm_plume`, `prism_heart`, `eclipse_ember`, `cairn_heart`, `spent_charge`) | Spawning near the player counts one more player (`near += 1`) and the hostile cap near the player is 1.5 times; every feeder within 24 strides choosing a target chooses this player first (before Carry the draw) | When the pack holds none: built into a forge, bench or gate, laid in a chest, laid in a great stone | stays while the remains are carried (a fall loses no item) |
| `loose` | Loosened | A `loose` hit | Armour counts half | 3 s | ends |
| `burn` | Burning | A `fire` hit; standing in `great_fire` | 2 life each second, armour does not count | 3 s after the last fire; at once in water | ends |
| `fed`, `dawn`, `ironbark`, `swift` | Well Fed, Rested, Toughened, Quickened | as now | as now | as now | end (as now) |

**Carrying raw remains** (no state icon; 6.6 Limits and 7.3: remains nobody drives draw feeders): a player whose pack (counted with the cursor and the grid, as for the draw) holds any item tagged `remains` is the first choice of every feeder within 6 strides that chooses a target (12 with `m3a`), after a drawing player, and spawning near them counts a quarter of a player more (`near += 0.25`; 0.5 with `m3a`). It is the same for every carrier, whatever their ranks.

Why: spore's 5 s and 90 s make one stack a nuisance and five in a long stay below a real drain (5 life every 5 s); "never the last life" because a state that kills a player resting in a safe room has no fight in it; daylight, fire and the salve are 6.8's three ends. Overdrive's 20% a step makes a third tonic cost the arm 60% more until sleep (6.8's "every working costs more until a night's sleep mends it"). Drawing doubles the spawning a player feels (6.8: a crew walking home from a first kill is in this state the whole way).

**On creatures.** One bit each in a mask (`Mob.st`), each with its own seconds left (`Mob.stT: Float32Array(6)`).

| Bit | Key | Shown | Cause | Course | Ends | On the eight | On older animals |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | `loose` | Loosened | A `loose` hit on set matter or plate | Plate counts nothing | 2 s base, + `c2` | half the time (whole with `c6b`); never on Kankāl | half (whole with `c6b`) |
| 2 | `burn` | Burning | A fire hit (Jalit arrow, Pitch, `great_fire`, lava) on matter whose fire multiplier is above 0 | 3% of its most life each second, times the fire multiplier | 3 s after the last fire; at once in water | flat, never a share of life: `0.5 *` the burning arrow's `ammoDmg` each second (a Jalit Arrow 4.5; Pitch on a Barbed Arrow 2.5), or 5 each second from `great_fire` or lava, times the fire multiplier | as on the eight |
| 4 | `down` | Downed | Wing shot (`r2`), the Wire Net (section 4) | A flier falls (gravity 20) and cannot fly, hover or shoot | as its cause gives | never, but Jīmūt: the Wire Net only, 1.5 s, once per 20 s | the two that fly (Mahajat, Rim Vihanga) only: Wing shot 0.5 s whatever the rank (1.2 `r2`), once per 5 s; the Wire Net 2 s, half its 4 s (4.2) |
| 8 | `pin` | Pinned | Pin (`r5`) | It cannot move; it can still strike what touches it | as its cause | never | never: Pin takes feeders only, and "feeder" leaves out older animals (1.2) |
| 16 | `grip` | Gripped | In the jaws (`t6a`) | It cannot move, strike or shoot | as its cause | never | as `t6a` says |
| 32 | `turned` | Turned | 2.4 | It will not step inside the reach; it walks the edge and waits | when it is no longer night, or the ward ends | never | never |

Why burning is flat on the great: their life is multiplied by the players present (`setN`, `1 + 0.6 (n - 1)`) and by growth (11.2), so a share of life would make one archer's arrows worth more the larger the crew and the more grown the animal. Tied to the arrow, a burn is worth what the archer brought: a Jalit Arrow's 4.5 a second is about a tenth of a Jalit sword's harm a second (`18 x 1.2 x 2.3 = 50`), a help and not a kill.

**A burned kill.** A creature that dies while burning, or whose last blow was fire, is burned (6.8: fire destroys remains). No player is paid coins for it; drops tagged `remains` are not rolled unless they are also tagged `elder` (an older animal's own remains are a body's worth of matter, not a feeder's handful, and always drop, so a fight 8.2 teaches with fire still yields its remains); every other drop and all experience are paid as usual. Standing: sand-country people +2, householders -1 (section 6). This is 8.10's row "A kill can be burned, for no coin".

### 2.4 Rules: turned (plan C.2 row 13)

At night, a hostile feeder will not step inside the reach of a held ward whose charge is at least its host rank. The ward is the householder's (6.8 Turned): no player causes it.

| Ward | Reach | Charge | When |
| --- | --- | --- | --- |
| An occupied `guest_bed` (`shared.homes`), its hearth held | 28 strides (the spawn rule's radius, `spawn.ts`) | `difficulty()`: the pot holds the lees the crew weighed in, the strongest kill the crew has made | night (0.52 to 0.98), unless the night is unsupplied (section 7) |
| A householder on the road at a hearth (`WalkerSim.zones`) | 28 | `difficulty()` | while seated |
| A held great stone (section 11) | that stone's reach | the charge laid in it, 1 to 8 | the night it is held |

Not turned: creatures with `air` (rule 6: a feeder that never lands crosses any ward); creatures of an event wave (`Mob.event`), because a wave is hardened by `1 + 0.7 * diff` in life over the table, stronger than any charge (7.6 packs press the walls); the sand-country fighters (people); the eight; older animals. A creature that is to be turned and is already inside the reach when the ward begins is driven out: its steps are taken away from the ward point until it is outside. A turned creature drops a target that is inside the reach and walks the edge at a radius of reach + 2 to reach + 6, setting bit 32; it takes a target again only outside the reach.

### 2.5 Data

`src/data/harm.ts` (new): `HarmKind`, `HARM_KINDS` (six, fixed order: the wire index), `Matter`, `MATTERS` (twelve), `MULT: Record<HarmKind, Record<Matter, number>>`, `SET: ReadonlySet<Matter>` (stone, crystal, lees, pale), `TOOL_TAKES: Record<ToolKind, Matter[]>`, `CREATURE_HARM: Record<string, { matter: Matter; harm: HarmKind; spore?: number; host: number; plate?: boolean; air?: boolean }>`, `PROJ_HARM: Record<string, HarmKind>`, `GREAT_REMAINS: readonly string[]` (the nine keys of the drawing state), `weaponHarm(def: ItemDef): HarmKind`.

`src/data/states.ts` (new): `PSTATES` (the six player states, `draw`, `spore`, `overdrive`, `burn`, `loose` and `carry` (carrying raw remains), then the four buffs, with icon, name id, does id, ends id) and `MSTATES` (six bits with name ids).

### 2.6 State

| State | Whose | Field | Saved as | Old save becomes |
| --- | --- | --- | --- | --- |
| Spore stacks and the time to the next growth | each player | `PlayerStats.spore`, `PlayerStats.sporeT` | `stats.ps: {sp, spT}` | none |
| Overdrive steps | each player | `PlayerStats.od` | `stats.ps.od` | none |
| Drawing | each player | derived each second from the pack | not saved | derived on load |
| Burning, loosened | each player | `PlayerStats.burnT`, `PlayerStats.looseT` | not saved (3 s) | none |
| Creature states | each creature | `Mob.st`, `Mob.stT` | not saved (creatures are not saved) | |
| Loosened blocks (`c6a`) | each realm | `Realm.looseCells: Map<cellKey, expiryTick>` | not saved (10 s) | |

### 2.7 Wire

- `hurt` (S2C) gains `k` (the kind's index 0..5) so the client can mark the floater and the hit flash; 4 bytes.
- `stats` (S2C) gains `ps: [key, value, endTick][]` for the player's states (spore stacks with the sim tick of the next growth or loss, overdrive steps, the tick burning and loosened end, drawing 1 or 0). Each end is a sim tick, not seconds left, so `ps` goes into `statsKey` and changes the key only when a state starts, stops or changes stacks; the client counts down from the tick against its own clock. About 40 bytes at each such change (a few a minute in the hollow), at most 4 a second (the existing cap).
- Creature states: an fx event `['ms', id, mask]`, emitted when a creature's mask changes, with scope `{dim}` and listed in `REALM_FX` (`src/net/hostsnap.ts`); the host sends it to every connection that has the creature in view (`Interest.takeMs`), so one of the eight or an older animal seen out to `BOSS_R` (160) is told each change, the clearing to 0 too, and a connection that does not see the creature is told nothing; the client keeps a map from creature id to mask (`src/client/rpg.ts`), cleared when the creature leaves view, on `md` and on `welcome`. A connection that starts to see a creature later (it walks into interest, joins late or rejoins) is sent one `ms` for it by the 10 Hz interest sweep (`src/net/interest.ts`) when a creature whose `st` is nonzero enters that connection's known set; the sweep reads the short list of creatures with a nonzero mask (rarely over 30). About 16 bytes; in a crew fight about 10 changes a second, 160 B/s per client that sees the creature. The creature record (11 bytes, flag byte full) is not changed and `PROTO` is not raised for it.
- Floaters: the existing fx `f` is sent with colour `#8a8e96` and small for a multiplier of 0.75 or less ("turned"), `#ffb45a` and large for 1.5 or more ("yields"), gold as now for a crit.
- Loosened blocks: fx `['lb', x, y, z, s]` with scope `{dim, x, y, z, r: 40}`; the client's `breakTime` reads its mirror, the host its `looseCells`.
- What a raw client could try: nothing carries a kind or a state inward; every multiplier, state and turned rule is computed on the host.

### 2.8 Alone and together

Alone, a player carries a tool for the country and reads the numbers. Every state has a cure a lone player can reach (daylight, a salve, a torch, sleep, water, putting remains down). Together, the kinds are what make jobs: a Crystal-worker loosens and a Melee player's blows go in (`m2`); a Ranged player downs a flier for the Melee; a Totem bearer's small feeders (edge) clear the growth kinds while a Cutter's pick (weight) takes the stone kinds. A crew that brings no Crystal-worker still kills a Silahādak with picks; it is slower, never closed.

### 2.9 The world

- Stands on 6.8 (the six kinds, the tool rule, the four states, a burned kill), 7.3 and 7.1 (what each kind is bodied in; three kinds of thing), 6.6 (the arm, tonics), 6.7 (the Jalit arrowhead burns), 1.2 rule 6 and 7.3 (a feeder that never lands crosses any ward), 1.6 Rooms and townsfolk and 8.10 row 13 (turned), 4.5, 4.7, 4.8, 4.10 (what the eight are made of and throw).
- What it shows in play: that hardness and matter are the world's rule for bodies as for blocks; that the hollow costs a body to stay in; that a first kill's remains draw.
- Kept out: no kind without a cause in matter (no poison, holy, shadow, lightning, ice); no bleeding, stun, fear or charm; turned only by a householder's charge; no state on a born person from an arrival's working.
- Names to be added (plain English, `kind: label` or `status`, namer nobody, L.8 step 1): `harm:edge` Edge, `harm:weight` Weight, `harm:fire` Fire, `harm:loose` Loosening, `harm:fall` Fall, `harm:sun` Sun; `status:spore` Spore, `status:overdrive` Overdriven, `status:draw` Drawing, `status:loose` Loosened, `status:burn` Burning, `status:down` Downed, `status:pin` Pinned, `status:grip` Gripped (not "Held": holding is the householder's word, 8.4, 5.2), `status:turned` Turned; `matter:<key>` for the twelve matters (Growth, Jelly, Fungus, Shade, Hide, Stone, Crystal, Coal, Grit, Lees, Pale stuff, Flesh).

### 2.10 Text

File `docs/world/play/text/rpg-harm.json` (parts 1 and 2):

| Surface | Keys | Lines | Voice | Limit |
| --- | --- | --- | --- | --- |
| `harm.name` | 6 kinds | 6 | label | 12 |
| `matter.name` | 12 | 12 | label | 14 |
| `state.name` | 6 player + 6 creature | 12 | label | 14 |
| `state.does` | 6 player | 6 | label | 80 (with `{n}` slots) |
| `state.ends` | 6 player | 6 | label | 80 ("Daylight, fire held to it, or a Greater Salve.") |
| `beast.matter` | 29 creature kinds | 29 | note | 90 ("Stone scale over a soft body. A pick goes through it.") |
| `fall` (the fall screen's `cause.<key>` entries) | `cause.burning`, `cause.arm` (spore never takes the last life, 2.3, so it has no cause) | 2 | sight | 60 (what failed the body, 8.11) |
| `toast` | `spore_first`, `draw_on`, `burned_kill`, `rpg_later` (the stubs' refusal, 13) | 4 | label | 60 |
| `tip` | `harm_kind` ("{kind} harm"), `yields`, `turns` | 3 | label | 30 |

### 2.11 Windows

- **Pack, States tab** (`src/ui/models/states.ts`, `statesModel(stats: StatsView): StateRow[]`): `{ key, name, icon, does, ends, stacks: number | null, seconds: number | null, bad: boolean }`, in the HUD's order (draw, spore, overdrive, burn, loose, then the four buffs). Drawn by `drawStates` in `src/ui/statesView.ts` (part 2); the tab button and the one call to `drawStates` are part 1's lines in `Windows` (`src/ui/windows.ts`).
- **HUD status frames**: the same rows that have an icon, drawn in the column of the buffs at the top left as the buffs are: the state's name with its seconds (or stacks) beside it, edged in the colour of a bad state.
- **Codex creature entry** (`codexModel`, `src/ui/codexView.ts`): after the `kill` step, two lines from the tables: "Yields to: ..." (kinds of multiplier 1.25 or more, with the tool) and "Turns: ..." (0.75 or less), and its `beast.matter` note. No wire: tables and the flags already sent.
- **Tooltip** (`Windows.itemTip`): a weapon's harm line carries its kind's name ("Edge harm"); an `ember_arrow` adds "Burns" (`tip:burns`, in `rpg-gear.json` with the rest of the tooltip, 4.9).

### 2.12 Proof

| Test file | What it asserts |
| --- | --- |
| `harm-table.test.ts` | Every `MOB_LIST` key has a `CREATURE_HARM` row; every `PROJECTILES` key has a kind; every attack primitive maps; `MULT` has 72 entries; no multiplier above 1.5 or below 0 |
| `harm-path.test.ts` | An iron sword on a stonegnawer does `max(1, round(9 * 0.6 * s - 2))`, an iron pick `round(6 * 2.25 * s - 2)`; a loosened stonegnawer takes no plate; a staff throw on a shardling ignores half its 22; an iron staff takes a Tama in 4 throws; a player in iron plate takes half armour from a hex and burns 3 s |
| `states-player.test.ts` | Spore: a sporeling hit at chance 1 (test hook) gives a stack; 5 s later 1 life is gone; in darkness a second stack at 90 s; at 3 stacks no healing; daylight removes one each 6 s; a Greater Salve clears all; torch while sneaking clears for 6 life; never under 1 life. Overdrive: a tonic at 40% arm adds a step, at 60% none; a staff throw costs 20% more; the night jumped with the player asleep clears it. Drawing: `heartroot` in the pack doubles spawn attempts near the player (counted over 600 ticks with a fixed `rnd`) and a gloomshade 20 strides away chooses the carrier over a nearer player; a `heartroot` on the cursor or in the crafting grid draws as in the pack, and a `thorn` there carries. Burning ends in water. A fall keeps spore and overdrive and ends burning |
| `states-mob.test.ts` | Loosened applies to stonegnawer and mycelid_knight (plate), not to thornling or Kankāl; a burning thornling killed pays 0 coins to both players and rolls no `thorn`; the burned kill's filter of drop rows (`burnedRows(rows)` in `src/sim/states.ts`, which `share` calls) keeps a row of `elder_thorn_remains` (tagged `remains` and `elder`, an item part 1 adds) and leaves out a row of `thorn` (`remains` only); the older animals themselves come with part 7, whose `elders-fight.test.ts` asserts that a burning Mahakantak killed pays each striker its remains and no coins; a burning `b_colossus` at `n = 8` loses `0.5 x 9 x 1.5 = 6.75` a second from a Jalit Arrow, whatever its life; a downed crag_bat falls and fires nothing; a gripped thornling does not touch; a creature turned at a guest bed's edge before `b` joins is in `b`'s mirror with bit 32 within 0.2 s of `b`'s first snapshot |
| `turned.test.ts` | At night with `boss:1` set, a thornling walking at a player inside 28 strides of an occupied guest bed stops at the edge and sets bit 32; with no `boss:` flag it walks in; a gloomshade (3) walks in at `difficulty() = 2` and stops at 3; a rift_ray walks in; a raid wave's thornling walks in; by day nothing is turned |

Bot scenario `harm` (`scripts/scenarios/harm.ts`): Ada holds an iron sword, Bea an iron pick; a stonegnawer is put between them; each strikes once; the floater fx each bot recorded shows Bea's number more than twice Ada's, Ada's in the turned colour; a cinder_wisp's ember strikes Ada and her `stats.ps` shows burning; Ada steps into water (`cmd tp` into a pool) and burning ends within 0.2 s; both cross to the hollow (`cmd` gate), a sporeling with spore chance 1 (cheat `harmtest`) strikes Bea; Bea's `ps` shows a stack; they cross back at noon and the stack is gone within 6 s.

### 2.13 Cost

Server step: one table lookup per blow (matter by def index, precomputed `Uint8Array` beside `MOB_LIST`); creature states are ticked only for creatures in a short list of those with a nonzero mask (rarely over 30); the turned test runs, at night, for hostile feeders within reach + 8 of a ward point (at most 8 homes, the walkers and the held stones): about 200 creatures times 12 points of distance checks per tick, 0.02 ms. Player states: a few comparisons per tick, the spore light test once a second. Frame: a map lookup per creature view for its state tint, nothing measurable. Wire: `ms` about 160 B/s per client in a crew fight; `stats` 40 bytes more at each start, stop or change of stacks of a state.

---

## 3. Gear upgrading: rework and settling

### 3.1 What a player does

Before `boss:2` a crew can only join trinkets at the Joining Bench (in play). After the burrower's first kill, its remains (Maruhar Remains) can go into a bench as well as a furnace: the **Maruhar Bench** loosens blades and plate up to the hardness the Maruhar Furnace loosens (6.12). A player lays an Antar sword on it with two Antar bars and a coal, chooses what to quench it in, and presses "Work it". The sword comes back the same metal with a new setting: Heavy, Keen, Quenched, sometimes Favoured, sometimes Dull. Each bench holds twelve workings before the remains in it are spent and want another piece of the same remains, which the crew might rather put into a furnace, a gate or (after the last kill) a night at a great stone (6.5: the uses of great remains exclude each other). A bench with remains in it draws feeders, more than a forge (6.12: it has no fire and no ring), so it counts as two forges toward the chance of a dusk raid on the house (section 7). A bench cannot be moved: broken, it gives back its iron and planks and the remains in it are lost.

The choice in it is the quench, the one thing a player adds beside bar and coal: nothing (the hammer closes the edge: Keen, Lean), a second bar (dense: Heavy, Thick, Dense), raw remains of a feeder (Quenched), an older animal's remains (Quenched, Favoured, half the hazard), a crystal (True, Glowing), or a Spent Charge from a held night (no hazard, and two settings drawn with the better one kept: the best quench there is, and only the loop gives it). So a crew's gathering becomes what it wants its gear to be.

The second way costs nothing but time: gear left in a chest that stays shut for a round of the moon near the wood (the floor of the living ground, or the hollow) settles (6.12). When the chest is next opened, each piece in it has moved one rung up its ladder for each round passed: a Dull edge to plain, plain to a first setting, a first setting now and then to a better one. A crew that goes away for a month comes back to better gear in the cellar.

The found **Sealed Bench** (section 9) is a Guhamāt Bench in a sealed room of a store, found before most crews have killed `boss:4`; it reworks up to Ākās, where it stands, until its twelve workings are spent.

### 3.2 Rules

**Benches** (6.12: "a bench built round a stronger animal's remains would do it, up to the hardness that animal's forge can loosen"):

| Block | Shown | Built round | Reworks pieces up to tier | Why that tier |
| --- | --- | --- | --- | --- |
| `bench2` | Maruhar Bench | `scorched_core` | 5 (`umbrite`) | The Maruhar Furnace (`forge2`) smelts cindrite and umbrite |
| `bench3` | Guhamāt Bench | `queen_spore` | 7 (`aether`) | `forge3` smelts noctrium and aetherium |
| `sealed_bench` | Sealed Bench | (found) | 7 | Built round the hollow's strongest (6.11): the same as `bench3`; breaking it gives nothing |
| `bench4` | Ratan Bench | `prism_heart` | 8 (`prism`) | `forge4` |
| `bench5` | Kuranga Bench | `eclipse_ember` | 9 (`eclipse`) | `forge5` |

`boss:1`'s remains make no bench: they are too weak to loosen a blade (6.4, 6.12).

| Rule | Number | Reason |
| --- | --- | --- |
| Recipe of each bench | Workbench, shaped `IRI / IPI / P P`: `I` 4 `iron_bar`, `R` one great remains, `P` 3 planks | The Joining Bench's shape with stronger remains (6.4) |
| A bench's entity | Made when a player places the bench (`placeCell` sets `bench {s: [null x 4], u: 12}`); a Sealed Bench the generator laid gets its entity, with `u = 12`, at its first use (`benchEnt`), as a generated chest gets its own at its first opening | Built round one piece of remains; the generator lays blocks, not entities |
| Workings per remains | 12; then the bench is spent (it stays, draws nothing, and works nothing); using the same great remains on it gives 12 more | One great remains piece buys about two pieces brought to the setting a player wants, which is the price of one gate or forge |
| Broken | A bench drops 4 `iron_bar` and 3 `planks` and no bench item, whatever its workings; the remains in it are lost. The Sealed Bench drops nothing | The workings live in the block's entity and an `Item` cannot carry them (contract mistake 5), so a bench that could be picked up and set down again would be full each time; the remains were worked into the bench and come away spent |
| What can be reworked | A weapon that is not a tool, or a piece of armour, whose `tier` is at most the bench's tier; never an item tagged `old` (the named old things and the Cairn arms) | 6.12: blades and plate; old things have set for good |
| Bars | `1 + floor(tier / 3)` bars of the piece's tier material (`TIERS[tier].mat`: planks for wood, cobble for stone) | Harder metal takes more working; iron 1, Hīrak to Antar 2, Tala to Patik 3, Gahan 4 |
| Fuel | One item with `fuel >= 80` (coal, ember dust) | The forge's measure of one burn |
| Quench | Optional, one item, consumed | The choice |
| Outcome | Hazard: the piece comes out Dull (weapon) or Brittle (armour). Plain: no modifier. Otherwise a modifier drawn from the pool of its kind (as `rollModifier` with chance 1, Dull and Brittle left out) with the weights of the quench below | No two workings fall alike (6.12) |

| Quench | Hazard | Plain | Weights multiplied | Cause (6.10) |
| --- | --- | --- | --- | --- |
| none | 12% | 8% | Keen x2, Lean x2 | The hammer closes the edge and takes metal off |
| a second bar of the same material | 12% | 8% | Heavy x3, Thick x3, Dense x3 | Set dense, thick where blows land |
| raw remains (tag `remains`, not an older animal's) | 12% | 8% | Quenched x3 | Quenched in lees, loosens a little where it cuts |
| an older animal's remains (section 8) | 6% | 8% | Quenched x3, Favoured x3 | A strong kill's lees; set all at once more often |
| `mana_crystal` | 12% | 8% | True x3, Glowing x2 | Crystal is lees set hard; old lees in the metal |
| `spent_charge` (section 11) | 0% | 0% | Weapon: Quenched x3, Favoured x3; armour: Dense x3, Glowing x3. Two settings are drawn and the better is kept (higher `rar`; at equal `rar` the first drawn) | Lees driven a night in a great stone: a strong kill's lees, set all at once more often, and with no hazard |

The pools these multiply are today's `MODIFIERS` weights. A weapon's pool (Dull left out): Keen 10, Quenched 7, Lean 8, Heavy 6, Favoured 1.5, Vital 8, True 7, Fleet 6, Glowing 1.2, total 54.7. Armour's (Brittle left out): Thick 9, Dense 5, Vital 8, True 7, Fleet 6, Glowing 1.2, total 36.2. A crystal gives a weapon Glowing 2.4 / 69.9 = 3.4% (against 2.2% with no quench) and True 30%. A Spent Charge's weapon pool totals 71.7: one draw is Favoured or Glowing 5.7 / 71.7 = 8%, Quenched 29%; kept best of two, Favoured or Glowing 15% and Quenched or better 61%, never Dull. On armour (total 48.6) Glowing is 14% and Dense or better 62%. No other quench comes near it, and nothing but a held night makes one, so the loop is the only way to bring a crew's gear to its best settings without hazard.

**Settling** (6.12 Leave it to lie):

| Rule | Number | Reason |
| --- | --- | --- |
| Where | A chest on the living ground at height 16 or lower, or anywhere in the hollow: every step happens. A chest on the living ground from 17 to 40: each step at half its chance. Higher, or on the islands: nothing | 6.12: faster the nearer it lies to the wood; the living ground's floor lies at height 0 to 3 |
| When | Each whole round of the moon (8 days) since that slot's clock began | 6.12: "each time the moon comes round" |
| The clock, one per slot | `data.ls: (number \| null)[]`, one day number for each of the chest's 27 slots. The host writes slot `i`'s day in `actions.invOp` after a chest op that leaves a weapon, armour piece or trinket in slot `i` where there was none, or a different one (`applyOp` stays pure over `OpState.box`; the day is written beside it, as `touchEnt` writes the entity); it clears slot `i`'s day when the slot is emptied or its gear is taken out | Each piece must be left alone in its shape for its own rounds: a piece put in late starts its own count, and another player's puts and takes in the same chest touch no other slot |
| Applied | When the chest is next opened (`useBlock` case `chest`), before the window opens, slot by slot from each slot's own day; at most 4 rounds at once for a slot; then that slot's day moves on by every whole round passed, so rounds past the 4 are lost, not kept for the next opening | No scan of the world's chests; 4 rounds (32 days) bounds the work and the windfall, whether it is opened once or again and again |
| Randomness | `mulberry32(hashInt(x, y, z, i * 4096 + ls[i] + round))` per slot and round, from the chest's own cell, so it is the same whoever opens it | Deterministic and host-only (the chest's contents travel to the opener in `st.box`) |

The ladders (one step per round, with the chance shown at a full-chance chest):

| Kind | Rung 0 | Rung 1 | Rung 2 | Rung 3 |
| --- | --- | --- | --- | --- |
| Weapon | Dull: to plain, 100% | plain: to Keen, Lean or Heavy (weights 10, 8, 6), 100% | Keen, Lean, Heavy, Vital, True, Fleet: to Quenched, 25% | Quenched: to Favoured, 5%; Favoured, Glowing stay |
| Armour | Brittle: to plain, 100% | plain: to Thick, 100% | Thick, Vital, True, Fleet: to Dense, 25% | Dense: to Glowing, 5%; Glowing stays |
| Trinket | | plain: to Fleet, Vital or True (6, 8, 7), 100% | those: to Lucky or Flecked (4, 6), 25% | Lucky, Flecked: to Glowing, 5% |

Items tagged `old` and tools do not settle. A stack of more than one (no gear stacks) is passed over.

### 3.3 Data

- `src/data/blocks.ts`: `bench2`, `bench3`, `bench4`, `bench5`, `sealed_bench` (`use: 'bench2'` .. `'bench5'`; `sealed_bench` has `use: 'bench3'`; the four built benches have `drops: [['iron_bar', 1, 4, 4], ['planks', 1, 3, 3]]` and `sealed_bench` has `drops: []`, so none drops itself), hardness 2.5, axe, model: the Joining Bench's shape with the remains' colour on the top (`textures.ts` paints them; no asset file).
- `src/data/items.ts`: the four bench block items; tag `old` on `cairn_edge`, `cairn_bow`, `cairn_staff`, `cairn_totem`, `cutter_saw` and the items of section 4; `rollModifier` returns `undefined` for an item tagged `old`.
- `src/data/recipes.ts`: four shaped recipes (workbench) as in 3.2.
- `src/data/rework.ts` (new): `BENCH_TIER: Record<string, number>` (`bench2` 5, `bench3` 7, `bench4` 8, `bench5` 9), `BENCH_REMAINS: Record<string, string>`, `QUENCH: { key: 'none' | 'bar' | 'remains' | 'elder' | 'crystal' | 'charge'; hazard: number; plain: number; mul: Record<string, number>; draws: 1 | 2 }[]` (`draws` 2 only for `charge`), `LADDER: Record<'weapon' | 'armor' | 'acc', { from: string[]; to: [string, number][]; chance: number }[]>`, `WORKINGS = 12`, `SETTLE_ROUND = 8`, `SETTLE_MAX = 4`.

### 3.4 State

| State | Whose | Field | Saved as | Old save becomes |
| --- | --- | --- | --- | --- |
| A bench's workings left and slots | the bench's cell (shared) | block entity `bench`: `{ s: [piece, bar, fuel, quench], u: number }` | in the chunk's edit record, through `realm.touchEnt` | no benches exist before step 5 |
| A chest's settling clocks | the chest's cell | chest entity `data.ls?: (number \| null)[]`, one day per slot | in the chunk's edit record | absent: each slot's clock starts the first time a piece is put in it after step 5 (no settling backdated) |
| A piece's setting | the item | `Item.m` (the one modifier, as now) | as now | unchanged |

No change to `Item = {k, n, m}` (contract mistake 5): every result of reworking and settling is a modifier key already in `MODIFIERS`.

### 3.5 Wire

- A new container kind `bench` (contract 2.4): `BoxWire` gains `{ k: 'bench', s: SlotWire[4], u: number, tier: number }`; `OpState.box.kind` gains `'bench'`; `REF_SIZE` (`src/net/validate.ts`) for `c = 4` stays 27 (the largest box) and `applyOp` bounds `i` by the open kind's size; `boxOf`, `ViewBox`, `assignBox`, `opBox`, `sameCell` (`src/net/invsync.ts`), `accepts` and `refusal` (`src/sim/rules.ts`), `revalidate` and `closeViewers` learn the kind; window mode `bench` in `SimPlayer.window.mode`, `OpState.window.mode`, the `open` message and `Windows`.
- `accepts('bench', i, it)`: slot 0 a reworkable piece; slot 1 a tier material; slot 2 an item with `fuel >= 80`; slot 3 a quench item (tag `remains`, an older animal's remains, `mana_crystal`, a tier material, `spent_charge`).
- A new op `{o: 'work'}` (`fields(m, 3)`): refused unless a bench window is open, its `u > 0`, the piece's tier is at most the bench's, the bar slot holds `1 + floor(tier / 3)` of the right material, the fuel slot holds one fuel item. It takes the bars, the fuel and the quench, lowers `u` by one, and draws the outcome.
- **The draw is not predicted.** The outcome is drawn on the host from `sim.rnd`, at the moment the host applies the `work` op, through `ctx.secretRnd()`, a new host-only function of `OpCtx`. On the client `ctx.secretRnd` is undefined: the op takes the inputs and leaves `m` as it was, and the next `st` writes the result. Reason: a client that could compute the roll before sending could pad its sequence with no-op ops until a good roll came. A fixed per-player salt would not stop it (about ten workings, each showing its outcome, let a client search a 32-bit salt offline); a draw from the host's running generator, which every creature, drop and spawn also draws from, cannot be followed from outside. The golden baseline is recorded again by part 4, since the draw shifts later draws of `sim.rnd`.
- A bench's `u` and slots go in `st.box` to its viewers (as a forge's do).
- Settling changes chest slots on the host before the window opens; the opener receives them in `st.box` as now. A toast `toast:settled` goes to the opener when any piece moved.
- What a raw client could try: a work op with the wrong bar, too few bars, a too-hard piece, an old thing, a spent bench: refused by `applyOp` on the host's state; reading the roll: not possible (the host's running `sim.rnd`); settling: host only.

### 3.6 Alone and together

Alone, a player builds a Maruhar Bench after `boss:2` and reworks their weapon a few times with what they gather; settling needs only a chest at the bottom of a mine. Together, the crew's remains and bars meet at one bench: a Cutter's Clean Ore and Work hot fill the bar slot; the bench's twelve workings are shared and the crew decides whose piece goes first. Nothing needs a second player.

### 3.7 The world

- Stands on 6.12 (join, rework, leave it to lie, and their costs), 6.1 (hardness from where matter lay; work does nothing to hardness), 6.4 (the Joining Bench and why it will not touch a blade), 6.5 (great remains: uses exclude each other; built pieces draw), 6.10 (each modifier is a fact of how a piece set), 6.11 (the bench with stronger remains), 1.3 (a round of the moon is eight nights).
- What it shows: that a piece's quality is how it set, not what it is made of; that great remains are the crew's scarcest thing.
- Names to be added (`kind: station` and `kind: block`, `tongue: hearth`, namer the born, as the furnaces are named: the born carry the pattern of building round great remains and know each by the animal whose remains lie in it, `forge2` .. `forge5` in `names.json`): `bench2` **Maruhar Bench** (`from: [["maru", "dhara"], {"plain": "Bench"}]`), `bench3` **Guhamāt Bench** (`[["guhā", "mātṛ"], {"plain": "Bench"}]`), `bench4` **Ratan Bench** (`[["ratna"], {"plain": "Bench"}]`), `bench5` **Kuranga Bench** (`[["kuraṅga"], {"plain": "Bench"}]`); `find:remains_bench` **Sealed Bench** turns `shown: true` and keys `sealed_bench`; `ui:rework` **Rework** (the window title), `ui:work_it` **Work it**; the codex headings (kind `codex`, plain, namer nobody, 0.9) `ground:rework` **Rework** and `ground:settle` **Leave It to Lie**, the two headings of 6.12.

### 3.8 Text

File `docs/world/play/text/rpg-gear.json` (part 4):

| Surface | Keys | Lines | Voice | Limit |
| --- | --- | --- | --- | --- |
| `block.desc` | 5 benches | 5 | note | 90 |
| `rework.ui` | `title`, `work`, `costs` ("Costs {n} {bar}, 1 {fuel}"), `quench_none` .. `quench_charge` (6), `spent` ("The remains in it are spent."), `too_hard` ("Too hard for this bench."), `old` ("It has set for good."), `no_bars`, `no_fuel`, `not_piece` (an empty piece slot, or a thing that is no blade or plate), `not_quench` (a thing in the quench slot that is no quench, or a bar of another metal), `left` ("{n} workings left"), `odds` (the hazard and plain chances), `likely` (the three likeliest settings), `slot_piece`, `slot_bars`, `slot_quench` (the slots' labels; the fuel slot has the forge's) | 22 | label | 48 |
| `toast` | `settled` ("The gear in this chest has settled."), `bench_spent` | 2 | label | 60 |
| `codex.seen` | `ground:rework`, `ground:settle` (two codex subjects of the workings, opened by the first working and the first settling; 0.9) | 2 | note | 160 |
| `tip` | `burns` ("Burns", the `ember_arrow`'s line of 2.11) | 1 | label | 30 |

### 3.9 Windows

`src/ui/models/rework.ts`: `reworkModel(box: BenchBox, inv: Inventory, bench: string, working: boolean): ReworkModel` (`bench` the bench block's name, `working` a `work` sent and not yet answered, from `InvSync.waiting('work')`):

```ts
interface ReworkModel {
  bench: string; tier: number; left: number;                // name, the hardest tier it takes, workings left
  piece: SlotView | null; bar: SlotView | null; fuel: SlotView | null; quench: SlotView | null;
  needBars: number; barKey: string | null;                  // what the piece wants
  quenchKind: 'none' | 'bar' | 'remains' | 'elder' | 'crystal' | 'charge';
  odds: { hazard: number; plain: number; likely: string[] };   // the three likeliest settings, by name
  can: boolean; why: string | null;                         // the refusal line when "Work it" cannot be pressed (none for an empty bench)
  working: boolean;                                         // the piece slot drawn as working; "Work it" not pressed again
}
```

"Work it" sends `work`. The window is drawn while the result is pending (between the op and the `st`) with the piece slot marked as working. Drawn by `drawRework` in `src/ui/reworkView.ts` (part 4); window mode `bench` in `Windows` (`src/ui/windows.ts`: opening, the slot grid's four slots, the call to `drawRework`), in `revalidate` (`src/sim/actions.ts`: the bench block still at the cell and within reach) and in `Realm.closeViewers` (`src/sim/realm.ts`) are part 1's lines.

### 3.10 Proof

| Test file | What it asserts |
| --- | --- |
| `rework-ops.test.ts` | Each refusal of 3.5; a work op takes the right bars, fuel and quench and lowers `u`; at `u = 0` refused; a `scorched_core` used on the spent bench restores 12; over 10,000 workings with a fixed `sim.rnd` seed, hazard, plain and each setting fall within 1.5 points of 3.2's odds for each quench, and the Spent Charge's kept setting is Favoured or Glowing 15% and Quenched or better 61%; the client-side op with no `secretRnd` leaves `m` alone and reconciles to the host's |
| `rework-bench.test.ts` | A spent Maruhar Bench broken drops 4 `iron_bar` and 3 `planks` and no bench; `sealed_bench` broken drops nothing; a Maruhar Bench refuses a Tala sword; old things refused |
| `settle.test.ts` | A chest at height 12 with a Dull sword, opened 8 days after the piece went in, holds a plain sword; after 16 days from plain, a sword with Keen, Lean or Heavy; a helm put in the same chest on day 32 does not settle when it is opened on day 33, while the sword beside it settles its own rounds; taking a helm out of slot 5 does not reset the sword's clock in slot 2; at height 30, over 1,000 hashed chests, about half step; at height 60 and on the islands nothing; 40 days apply 4 rounds, not 5, and opening it again that day applies none; the same result whichever player opens it; a chest from before step 5 (no `ls`) settles nothing until a piece is put in |

Bot scenario `rework` (`scripts/scenarios/rework.ts`): Ada and Bea; `cmd flag boss:2`; Ada builds a Maruhar Bench (cheat `give` for the inputs) and works an Antar sword with a second bar; Bea, at the same bench, works a Jalit helm with a crystal; both see `u` fall 12, 11, 10 in their `st.box`; each piece's `m` changed; restart: the bench keeps `u = 10`; a chest at height 10 holding a Dull iron sword is filled, the clock jumped 8 days (`cmd time`), Bea opens it and receives a plain sword and the toast.

### 3.11 Cost

Server: a work op is one draw and a few slot moves; settling runs only at chest opening, at most 4 rounds over 27 slots. Wire: `st.box` of a bench is about 120 bytes to its viewers per change. Frame: nothing.

---

## 4. Named old things

### 4.1 What a player does

Old things are kinds of find, each found again in other places (8.8: "None is a single object"), each made by people who knew this ground or came to it with tools from elsewhere, each changing how its holder plays. A player first meets one in step 4's Steel Saw at the bottom of a shaft. In step 5:

- After `boss:2`, the remains of the burrower, of Kankāl or of Guhamāt sometimes hold a **Heavy Harness**, worn by a born hunter whom the animal ate at its stone (4.2, 6.11). A player who wears it turns more than any harness of its metals, cannot sprint, and is hard to knock off their feet: a front-liner who cannot run. It is worn with plate: it takes the place of the body piece of whatever melee set the wearer's helm and legs belong to, and that set's bonus still holds.
- After `boss:5`, Jīmūt, Ratan or Kuranga sometimes give up a **Long Pike** of the same hunters (invented here on 4.2's cause): reach of 5.5 strides, slow and heavy, for keeping a feeder at length at about three quarters of a sword's harm.
- In the hollow's vaults (after `boss:3`'s gate) a chest may hold a **Stone Staff**: slow, cheap on the arm, loosening twice as long.
- In the island stores (after `boss:5`'s gate) and in the Hung Store, a **Wire Net**: thrown at a flier, it brings it down for 4 s, and must be walked to and picked up again.
- Behind a fitted stone in a store (section 9), a **Sealed Jar** of great lees: one night at a great stone with no new kill (section 11); opened anywhere else, it draws at once.
- Behind a fitted stone in a sealed store, the **Sealed Bench** (section 3).

Each comes with two or three lines in the tooltip: an arrival's working note on what it is made of and what was done with it, never who made it or what became of them (plan G, H.3).

### 4.2 Rules

| Key | Shown | Kind | Numbers | How it changes play | Era it stands in | Where found, and why there |
| --- | --- | --- | --- | --- | --- | --- |
| `cutter_saw` | Steel Saw | tool (axe) | as in play: speed 30, power 1, 5 harm | Fells timber faster than any axe; cuts nothing hard | first nights | `shaft` (in play): the first comers cut root-wood at the floor (6.11) |
| `hunter_harness` | Heavy Harness | armour, body slot (1), set `hunter`: it counts as the body piece of the set the wearer's helm and legs share, if they share a melee set, so that set's three-piece bonus holds (Jalit melee: def `2 + 4 = 6`, melee +10.8%) | def 9, `knockRes` 0.4, speed -0.12 | The wearer cannot sprint (sprint is read as walk in `maxSpeed` and the body); a knock never lifts the wearer (`vy` stays 0) | Jalit (tier 4): a Jalit melee body piece is def 5; with the set kept, the harness is def 4 more, knock resistance 0.4, for 12% of speed and the sprint, a trade a front-liner who stands takes. 9 is "turns more than any harness of its metals" (6.11) | A drop of `b_maw`, `b_warden`, `b_sporemother`: each eligible player rolls 0.10. 4.2: each of the eight carries what born hunters carried; lumenite scale over cinder plate is of the second and third metals' time |
| `long_pike` | Long Pike | melee weapon, edge | 52 harm, rate 1.3, knock 8, reach 5.5 | Strikes from beyond a feeder's touch (`TOUCH_R` is 4, touch overlap about 1); slow. 68 harm a second against an Ākās sword's 92: it gives up a quarter of the harm for a stride and a half of reach | Ākās (tier 7): an Ākās sword is 40 harm at rate 2.3 | A drop of `b_regent`, `b_luminarch`, `b_hart`, 0.10 each per player. Invented here: 4.2's cause again; a person who cannot rise keeps a feeder at length (6.11 says the same of the harness) |
| `stone_staff` | Stone Staff | magic weapon, loose | 30 harm, rate 1.3, arm 3, projectile `bolt3`, no pierce | Walk speed -10% while held; its throws leave the loosened state for twice as long | Antar and Tala (tiers 5 and 6: staffs 25 and 33 harm at arm 10 and 11) | `hollow` loot table (vault chests), weight 0.6. 6.11: it lies in a vault in the hollow; a line cut in stone does not leak (arm 3); the seat is lumenite, below Ākās, so the throw stops at the first body |
| `flier_net` | Wire Net | thrown | Throw: projectile `net` speed 18, gravity 8, life 3 s | Every creature with `ai: 'flyer'` within 2.5 strides of where it strikes or lands is downed 4 s (older animals 2 s; Jīmūt 1.5 s, once per 20 s); the net then lies there as a drop anyone may pick up | islands | `rift` loot table (island store chests) weight 0.8, and the Hung Store's chest. 6.11 |
| `lees_jar` | Sealed Jar | stack 1 | A charge of strength 6 in a great stone (section 11) | Lays one night at a great stone of tier 6 or lower with no new kill. Used anywhere else (`use: 'jar'`), it is opened: spent, and a pack of `6 + 2 * n` feeders of the night table of the place (n: players within 32) comes up 18 to 28 strides out at once (the wave helper's ring) | after the last kill | Behind fitted stone in stores (section 9); one jar lies in a chest and goes to whoever takes it first. 6.11: "the charge of some host's strongest, killed when the stones were held". Which host is not known; strength 6 is invented here, for play: a jar can stand in for any kill but those of the deep kind and the stone-eaters, so it buys a night without ever replacing the two last and hardest kills |
| `sealed_bench` | Sealed Bench | block | section 3 | section 3 | before `boss:4` | Behind fitted stone in a sealed store (6.11) |
| `ward_core` | Ward Core | block | as in play | as in play | | as in play |
| `pot_crystal` | Crystal Jar | material | as in play | as in play; also the Mud Store's (section 9) | | a store where the salt failed |

Rules for all of them:

| Rule | Number | Reason |
| --- | --- | --- |
| Rarity | 6 (Relic) for the staff, net and jar, the first comers' work; 2 (Rare) for the harness, its matter (Hīrak scale over Jalit plate); 4 (Legendary) for the pike, its Ākās head | 6.10: grade 6 is a made thing that has lain made since the first comers, the grade of the Cairn arms; the harness and pike were made for born hunters after the way failed (2.4), so they take the grade of their matter |
| Modifier | Never (tag `old`; `rollModifier` gives none; reworking refuses; settling passes over) | They have set for good; their numbers are fixed so the play they bring is the same for everyone |
| Selling | `itemValue` as for their rarity | As every item |
| Codex | Each opens a subject `old:<key>` on first pickup (`codex.pickup`, or `codex.taken` for one taken out of a chest), with its note | Step 4's `old:` subjects |
| Again | Each can be found again, at its odds, as many times as its source is met | 8.8 |

### 4.3 Data

`src/data/items.ts` (there is no separate data file for the old things): the five items with the fields of 4.2 (`hunter_harness` has `rarity: 2`, `armor: {slot: 1, set: 'hunter'}`, `stats: {def: 9, knockRes: 0.4, speed: -0.12}`, tags `['old', 'nosprint', 'planted']`, and the set count in `PlayerStats.recompute` reads a body piece of set `hunter` as the set of the helm and legs when those two share a set whose style is `melee` (the rule is `oldSet` in `src/sim/old.ts`, called from `recompute` by part 1's line); `long_pike` `rarity: 4`, `weapon: {style: 'melee', dmg: 52, rate: 1.3, knock: 8, reach: 5.5}`; the staff, net and jar `rarity: 6`; `stone_staff` `weapon: {style: 'magic', dmg: 30, rate: 1.3, knock: 2, proj: 'bolt3', mana: 3, projSpeed: 26}`, tags `['old', 'slow10', 'loose2']`; `flier_net` `use: 'net'`; `lees_jar` `use: 'jar'`). `src/data/mobs.ts` `PROJECTILES.net` (`color: 0xb8c8d8, size: 0.4, speed: 18, gravity: 8, life: 3, glow: 0`). Boss drop rows added in `MOB_LIST` (`['hunter_harness', 0.1, 1, 1]` on three, `['long_pike', 0.1, 1, 1]` on three). Loot rows added in `LOOT.hollow` (`['stone_staff', 0.6, 1, 1]`) and `LOOT.rift` (`['flier_net', 0.8, 1, 1]`). The behaviour tags are read in `src/sim/old.ts` (part 4's file), whose functions part 1 calls from the shared files: `oldGait(stats)` from `maxSpeed` (`src/sim/rules.ts`, which `src/sim/movement.ts` reads) and from `Body`'s speed line (`src/sim/body.ts`, through `moveMult` and the `sprinting` flag) for `nosprint` and `slow10`; `oldPlanted(stats)` from the client's hurt knock (`src/game.ts`, where `p.vy = 5` is set today) for `planted`; `oldLoose(p)` from `ProjSim.fire` for `loose2`, kept on the throw as `Proj.loose` and passed to `states.apply`; `oldUse(sim, p, item)` from `onItem` (`src/sim/actions.ts`) for `use: 'net'` and `use: 'jar'`.

### 4.4 State

None new: each is an item key, carried by `{k, n}`, saved and sent as every item is. A save from before step 5 holds none. Their codex subjects are flags.

### 4.5 Wire

- `use: 'net'` and `use: 'jar'` go through the existing `item` message (`onItem`, `src/sim/actions.ts`): the host checks the item is held, the player is active and alive, and the use credit (`USE_COST`); the net becomes a projectile thrown along the player's look as the host holds it (`p.body` yaw and pitch), from the eye (fx `ps` as any); the jar spends itself and starts a one-off wave through `EventSim.wave(realm, x, y, z, kinds, count)` (a helper split out of `EventSim.tick`); in the Hollow, whose column tops are its bedrock roof, each of the pack comes up on the floor nearest the opener's level in its column (within 12), not from the top down.
- Nothing else: drops, loot and stats as for any item.
- What a raw client could try: a `net` or `jar` use with nothing held: refused by `onItem` as any use is.

### 4.6 Alone and together

Alone: each is a solo player's tool (the harness for a lone melee who will not run, the net for a lone archer's worst foe, the jar for a night a solo crew cannot otherwise afford). Together: drops roll per player, so a crew of four at Maruhar has four chances at a harness. The net and the pike are made for a second body: a netted flier is for someone else's blade, and a pike reaches past a front-liner.

### 4.7 The world

- Stands on 8.8 and 6.11 (each find and where it lies), 4.2 (each of the eight carries what born hunters carried, since it ate them at the stones), 6.10 (rarity Relic for the first comers' work, the matter's grade for the rest), plan A.5 (which finds step 5 places), plan G and H.3 (no writing; descriptions are working notes), README rules 4, 6, 16, 17 (no personal token, no declared meaning, history that bites).
- What it shows: that the born hunted and died at the stones (harness and pike), that a line cut in stone does not leak (staff), that the first comers went to the islands for what never lands (net), that the stones were held (jar).
- Names: `find:hunter_harness` **Heavy Harness**, `find:stone_staff` **Stone Staff**, `find:flier_net` **Wire Net**, `find:great_lees_jar` **Sealed Jar** turn `shown: true`, keyed to the items. To be added: `item:long_pike` **Long Pike** (plain, namer nobody: it comes out of a great feeder's remains with nobody to say what it was called, so a crew names it for what it is, as with the harness). Part 1 also corrects the `why` of `find:hunter_harness` in `names.json`, which says householders deny the born ever hunted; 2.4 and 1.7 make "the hunters were lost at the stones" the oldest thing householders tell, so the entry's reason becomes the same as the pike's.

### 4.8 Text

File `docs/world/play/text/rpg-gear.json` (part 4):

| Surface | Keys | Lines | Voice | Limit |
| --- | --- | --- | --- | --- |
| `old.note` | the five | 2 to 3 lines each (13) | note | 90 each line |
| `gear.desc` | `hunter_harness`, `long_pike`, `stone_staff` | 3 | label (what it does: "Cannot sprint. Hard to knock down.") | 60 |
| `item.desc` | `flier_net`, `lees_jar` | 2 | label | 60 |
| `codex.seen` | `old:hunter_harness`, `old:long_pike`, `old:stone_staff`, `old:flier_net`, `old:lees_jar` | 5 | note | 200 |

An example of the voice, for the harness: "Hīrak scale riveted over Jalit plate. Heavier than anything we wear. It turns more than our harness and slows the one inside it."

### 4.9 Windows

Tooltip model (`src/ui/models/tip.ts`, from `Windows.itemTip`): `{ name, grade, kind, numbers: string[], does: string[], note: string[] | null, compare }`. For an old thing `note` is its `old.note` lines and the frame is the "named old thing" frame of the UI direction. Drawn by `drawTip` in `src/ui/tipView.ts` (part 4); `Windows.itemTip` (`src/ui/windows.ts`) becomes, in part 1, one call `drawTip(tipModel(...))`, part 1 moving today's tooltip into those two functions unchanged; part 4 then adds to them, so the harm line of 2.11 and the old things' notes are both written in part 4's two files (2.11's harm kind is read from `src/data/harm.ts`, which part 1 fills).

### 4.10 Proof

| Test file | What it asserts |
| --- | --- |
| `old-things.test.ts` | The harness: worn, `maxSpeed` with the sprint flag equals walking; a knock leaves `vy` 0 (`knockBody`, the client body's knock); `def` 9 counted; worn with a Jalit melee helm and legs, the Jalit melee set bonus (def 6, melee 0.108) is in `d`; worn with a Jalit helm and Antar legs, no set bonus. The pike: `onAtk` accepts a target at 5.4 from the eye with the pike, refuses it with an Ākās sword. The staff: arm 3 a throw; loosened 4 s (twice 2) on a stonegnawer; speed 0.9 times while held. The net: thrown into two crag_bats 1.5 apart downs both 4 s and leaves a `flier_net` drop. The jar: used in the open spawns `6 + 2n` feeders within 28; never carries a modifier; settling and rework pass it over. Boss drops: over 20,000 rolled shares of `b_warden`, the harness falls 0.10 within 0.01 per player |

Bot scenario `old` (`scripts/scenarios/old.ts`): two bots; Ada gets the net (cheat), throws it at a lunar_howler put 10 strides off; the creature-state mirror shows downed; Bea strikes it while down; Ada walks to the net and picks it up; a `b_warden` killed by both with the harness forced to drop (cheat `droptest`) gives each bot its own owned harness drop.

### 4.11 Cost

Nothing per tick. The net is one projectile; the jar's wave is a one-off spawn of at most 22 creatures.

---

## 5. Asks: bounties and side tasks

### 5.1 What a player does

Householders tell a peopl what to do next, where, and what it opens, and never what it costs (5.2). Once the crew stands well enough with them (householder notch 2, section 6, usually around the second kill), each townsperson under the crew's roof has one thing they ask, said when trade opens and kept in the journal's second list, **Asked** (empty since step 4, plan E). What each asks follows from their trade (5.5): Desik wants old houses on the road stocked, a ruin's nest cleared, word of the next stone's floor, and an older animal of the living ground dead (the bounty); Vāhak wants hide, meat and coal; Kammār raw ore of a metal she has only seen poured; Vejja a piece of Vanahar's remains on the day after it is killed, and the hollow's caps; Kāru a small worked piece of the Deep grade or above that she does not sell herself, to see how someone else made it; Rehakār a count of the lines at a great stone; Posak what breeds in a nest, told before the nest is broken. The Deserter, from the day he moves in, asks what he cannot do for his own people: leave the burrower's stone unbaited for a round of the moon, carry fuel to a fire, and, once the fire people have told the crew where their stores lie (sand notch 3), empty a sand store before a march reaches it.

Each ask is shared by the crew. Anyone may meet it. Things to bring come out of one player's pack, never pooled (plan E.1). The pay is said with the ask and paid on the spot by weight, as every householder deals (5.2): coins to the player who brought it or did it, standing to the crew, experience to everyone online as a Guide step gives. When an ask is met, the next comes from the same townsperson at the next dawn. Asks repeat with new places and new numbers for as long as the server runs.

### 5.2 Rules

| Rule | Number | Reason |
| --- | --- | --- |
| Who asks | Each housed townsperson (`shared.homes`); the Deserter too | 5.5 |
| Open asks | At most one per asker (8 at most: the eight rows of `NPCS`, `src/data/npcs.ts`) | A shared list a crew can hold in the head, and a bounded save |
| Opens | Householders' asks: flag `notch:h.2` set. The Deserter's: from his moving in (`npc:deserter`), each row under its own condition (`sandstore` only while `notch:s.3` holds) | 5.6: tasks are householder standing's second opening; the Deserter acts alone (5.3); where a Sand Store lies is the fire people's to tell, at their third opening (5.6), and he does not tell it before they do |
| A new ask | At the first dawn after the asker's last ask was met or lapsed, or the first dawn after the asker moves in, or the dawn after `notch:h.2` is first set | Householders walk and talk by day (5.2) |
| Which | The asker's templates whose condition holds; the one at `hashInt(seedHash, askerIndex, askN[asker], 61) % count` | Deterministic from the seed and how many that asker has given; the same on a host restart |
| Lapses | Only `fresh` (at the next dawn) and `breed` (when its nest is broken first, or found gone when its chunk is loaded); the rest stay open until met. A `nest` ask whose nest is broken by no player (a fire's walker) or found gone, and an `elder` ask whose older animal is killed with nobody paid (by a fire's walkers or by fire), is met with nobody paid: the next player who talks to Desik is paid, as for `altar2` | No schedule (no office register); Vejja asks for Vanahar's remains only on the day after a kill. Remains never spoil and `give` takes any `heartroot`, however old, so no line says they go off |
| Pay | Coins by the table, to the player who met it; standing to the crew; experience `15 + 6 * difficulty()` to every online player (the Guide's step pay, `QuestSim.tick`) | 5.2: settled on the spot, by weight; a stated price is not a debt |
| Bring-asks grow with the world | A `bring` ask's coins are its table coins `* (1 + 0.5 * difficulty())` and each count is `ceil(n * (1 + 0.25 * difficulty()))`, both fixed when the ask is offered (`Ask.n`, `Ask.c`); `ore` keeps its count and its `25 * tier`, which already rises with the metal; `fresh` and `rust` bring one piece at any difficulty (one kill's remains, one trinket) | Every first kill hardens every feeder and raises what a crew carries; at `difficulty()` 6 Vāhak's hide ask is 30 Hide and 30 Raw Meat for 200 coins, a price worth a crew's afternoon, where a flat 50 would be ignored |
| Things brought | Taken from the giver's pack only, at the asker's shop window, by the op `give` | Plan E.1: what players hold is never added together |
| Coins carried | The giver must be the one paid; coins are never split | 5.2: lees has no maker's name, but it is weighed into one hand |

The templates. "Home" is the asker's guest bed. "Near" means the nearest one of its kind to home that the condition allows, worked out on the host from the seed (`regionsNear`, `structAt`).

| Id | Asker | What | Offered when | Met when | Coins | Standing | Kind |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `stock` | `wayfinder` | Stock an old house at the named village: a chest holding 8 food items and 4 torches in any house of it | a village 96 to 800 strides from home with no housed townsperson within 64 | the host finds such a chest in a house of that village (checked every 5 s while a player is within 64 of it; the nearest such player is the one paid, since the host cannot tell who filled the chest); when it is met the 8 food and 4 torches are taken out of the chest (householders on the road pass nights in the old houses and use what is left there, 1.6 The old stonework) | 40 | h +30 | do |
| `nest` | `wayfinder` | Clear the nest from the named broken store | a `ruin` with a nest within 600 of home, nest not broken | its `brood_nest` is broken by anyone | 30 | h +25 | do |
| `floor` | `wayfinder` | Look at the floor of the next stone | a living-ground altar `n` (1, 2, 3, 5, 7 or 8) whose `boss:n` is not set, the lowest such `n`, the nearest of its kind | a player stands within 12 strides of that altar | 20 | h +20 | do |
| `elder` | `wayfinder` | Kill the old one at the named place (the bounty) | a site within 800 of home of one of the five older animals of the living ground's surface (Mahatam, Mahakaddam, Mahavak, Mahakantak, Mahajat), whose animal is up and whose need is met (section 8). Never the four that live where no born person goes (a sealed store, the hollow, the islands: 3.6, 5.2) | that older animal is killed | `60 + 10 * difficulty()` to each player paid for the kill; a striker not in memory when it dies is owed it beside the kill's share, through `shared.owed` (contract 1.1 rule 3) | h +30 | do |
| `hide` | `provisioner` | Bring 12 Hide and 12 Raw Meat (`hide`, `raw_meat`) | always | given | 50 | h +15 | bring |
| `coal` | `provisioner` | Bring 32 Coal for the cold country (`coal`) | always | given | 40 | h +15 | bring |
| `ore` | `smith` | Bring 8 raw ore of the named metal (`<metal>_ore`, filled at offer time into `Ask.item`) | the hardest metal whose bar the crew has smelted (`smelt:` flags), cindrite or harder | given | `25 * tier` (Jalit 100 .. Gahan 225) | h +20 | bring |
| `fresh` | `apothecary` | Bring a piece of Vanahar Remains before the next dawn (`heartroot`, 1; any piece, however old, since remains do not spoil) | offered at the first dawn after a kill of `b_colossus` (`shared.stones[1].killed` is that day or the day before, 11.4) | given before the next dawn | 45 | h +15 | bring |
| `caps` | `apothecary` | Bring 12 Glowing Mushrooms from the hollow (`glowshroom`) | `dim:1` set | given | 60 | h +20 | bring |
| `rust` | `tinker` | Bring a worked piece of the Deep grade or above: any trinket of rarity 2 or more that is not among the tinker's own goods (`rustTakes` in `src/data/asks.ts`; the store, sealed and island tables give such pieces, and nothing marks where a piece came from, so the lines name only the grade and her own stock) | always | given | 50 | h +15 | bring |
| `lines` | `runescribe` | Count the lines at the named great stone | a living-ground altar `n` whose `ask:lines.<n>` flag is not set, the lowest such `n`, the nearest of its kind | a player uses an empty hand on that altar (an altar of kind `n` within 8 strides of the named one) | 30 | h +20 | do |
| `breed` | `beastcaller` | Say what breeds in the named nest, before it is broken | a `brood_nest` within 600 of home (in a ruin or a sealed store, from the seed) | a player who has used an empty hand on that nest talks to Posak; lapses if the nest is broken first | 30 | h +20 | tell |
| `sandstore` | `deserter` | Empty the named sand store before a march reaches it | `notch:s.3` set, and a Sand Store (section 9) whose chest the crew has not opened, the nearest to the nearest seen fire | its chest is opened by anyone | 4 Mūda | s +30 | do |
| `altar2` | `deserter` | Leave the burrower's stone unbaited for a round of the moon | `boss:2` set | 8 days pass from the asking with no bait laid at any `altar2` (a bait starts the 8 days again); nobody did it, so the next player who talks to the Deserter is paid | 2 Mūda | s +20 | do |
| `fuel` | `deserter` | Carry 24 fuel to the named fire and leave it | a seen fire | 24 items with `fuel` dropped within 16 strides of that fire and taken in by it (by any players, summed: fuel left is left, nobody holds it; a throw that folds into an older stack is not taken in and not counted) | 2 Mūda | s +30 | do |

The Deserter pays in tokens because he sells for nothing else (5.5). The `fuel` count sums players because what is counted is fuel lying at the fire, not anything held. A **seen fire** is a `fire_ring` origin (from the seed, `structAt`) whose 32-stride cell is a known cell of the crew (section 10): host and client both derive the list from `known` and the seed, with no new field.

### 5.3 Data

`src/data/asks.ts` (new):

```ts
export type AskKind = 'do' | 'bring' | 'tell';
export interface AskTemplate {
  id: string; asker: string;                 // NpcDef key
  kind: AskKind;
  bring?: [item: string, n: number][];       // for 'bring'; 'ore' fills its item at offer time
  coins: number | 'elder' | 'ore'; tokens?: number;
  standing: ['h' | 's', number];
  offered: string;                           // name of a condition function in src/sim/asks.ts
}
export const ASKS: readonly AskTemplate[];   // the fifteen rows above, in that order (the index is the wire form)
```

### 5.4 State

| State | Whose | Field | Saved as | Old save becomes |
| --- | --- | --- | --- | --- |
| Open asks | shared | `SharedState.asks?: Ask[]`, `Ask = { a: npcKey; t: templateIndex; n: number; c: number; st: number; dim: number; x: number; y: number; z: number; item?: string; day: number; by?: recordId[] }` (`n` the count to bring, `c` the coins or the Deserter's tokens, both fixed at offer; `st` 0 open, 1 met and paid, 2 lapsed, 3 met with nobody paid yet, paid to the next player who talks to the asker; a met or lapsed ask stands until the next dawn brings the asker's next; `item` the ore, the older animal's creature key or the altar's block key; `by`: who used the nest, for `breed`); at most one per asker, so the host finds an asker's ask by `a` | in the world record | absent: empty; asks come at the next dawn if `notch:h.2` holds |
| How many each asker has given | shared | `SharedState.askN?: Record<npcKey, number>` | world record | absent: zeros |
| Fuel at a fire for `fuel` | shared | `Ask.got?: number` on that ask | world record | |
| Lines counted | shared | flags `ask:lines.<n>` | flags | |

Bounded: at most 8 asks, 8 counters.

### 5.5 Wire

- S2C `asks { l: [a, t, st, dim, x, z, item, need, coins][] }` (`a` the asker's index in `NPCS`, 0..7), broadcast when the list changes (an ask offered, met, lapsed), and in `welcome`. About 30 bytes an ask, at most 8: 240 bytes, a few times a day.
- Op `{o: 'give', a}` (`fields(m, 4)`, `a` an integer 0..9 in `CHECKS`): `a` 0..7 is the asker's index in `NPCS` (the ask is found by asker, never by its place in the list, which moves as asks are met and lapse); 8 is the fire's fuel trade and 9 a night inside a fire's light (6.6). For 0..7: open only in a `shop` window whose townsperson is that asker; pure over the pack and `OpCtx.asks`, so the client predicts the items leaving and the coins coming; refused if that asker has no open `bring` ask or the pack lacks a count. On the host `ctx.asks` is the live `shared.asks` (on the client, its mirror), and `ctx.paid(asker)` sets that ask's `st = 1` at once, inside the op's step, before the next op of the same step runs, then pays standing and experience; so a second `give` for the same ask in the same step finds it met and is refused. `ctx.paid` is a no-op on the client.
- `tell` asks (`breed`): talking to Posak with the ask met by this player (`by` includes the player) pays it; no op needed beyond `talk`.
- `do` asks are met by host events: `breakBlock` (nest), `codex.killed` (elder), the 5-second village check (stock), the 1-second position check in the asks job (floor), `useBlock` with an empty hand on an altar (lines) or a nest (breed), both sent as the hub event `bareUse`, the hub event `storeOpened` sent by `storeChest` at a store chest's first open (sandstore), `trySummon` at `altar2` (resets `altar2`), the hub event `fueled` sent by `fuelDropped` with what a fire took in from a `dropItem` (fuel).
- Validation: `CHECKS.give.a` is 0..9; `scripts/tests/validate.test.ts` gains the cases `a = 8`, `a = 9` (accepted) and `a = 10` (refused).
- What a raw client could try: a `give` for an ask it cannot see or at a shop that is not the asker's, or without the items: refused by `applyOp` on the host's own state and the window's townsperson (re-resolved, D34 (c)); a `do` can only be met by the act itself on the host.

### 5.6 Alone and together

Alone, a player meets every ask: each is one body's work (a bring, a walk, a kill, a use). The bounty asks for an older animal, which a solo player can kill (section 8). Together, a crew splits the list: one brings ore while another stocks a house; the bounty pays each player paid for the kill (`60 + 10d` each), so a crew of four that kills the old one together takes four times the coins.

### 5.7 The world

- Stands on 5.5 (what each townsperson asks), 5.2 (how householders deal: by weight, on the spot, nothing owed; they tell what to do and where), 5.6 and 8.5 (tasks open with standing), 5.3 and 5.5 (the Deserter), plan E (the journal's second list), plan A.3 (the fire ring and fuel), README rules 10 and 12 (no office register; no counting the dead: no ask counts people killed).
- What it shows: what each householder lives on, and that a householder's trade is lees.
- Names to be added (plain English, `kind: label`, namer nobody): `ui:asked` **Asked** (the journal's second list; plain words for "what householders ask", 5.5). No names are coined for the asks; each is a sentence.

### 5.8 Text

File `docs/world/play/text/rpg-asks.json` (part 6):

| Surface | Keys | Lines | Voice | Limit |
| --- | --- | --- | --- | --- |
| `ask.title` | 15 templates | 15 | label ("Bring {n} {item}", "Clear the nest at {place}") | 48 |
| `ask.said` | 15 templates | 15 | born for the twelve householder asks, sand for the Deserter's three | 140 |
| `ask.met` | 15 templates, the asker's line when paid | 15 | born for twelve, sand for three | 120 |
| `ask.ui` | `none_yet` ("Nobody asks yet."), `give`, `you_carry` ("You carry {n} of {m}"), `met`, `told`, `lapsed`, `pay` ("{n} coins") | 7 | label | 40 |
| `toast` | `ask_new` ("{name} asks something."), `ask_met` | 2 | label | 60 |

### 5.9 Windows

The journal (`journalModel`, `src/ui/codexView.ts`) gains a filled `asked` list:

```ts
interface AskedRow {
  asker: string; seat: null;              // asker's shown name
  title: string; said: string;            // the label line and the asker's sentence
  where: { dim: number; x: number; z: number } | null;   // also drawn as a compass pip (the HUD, from hudModel.askPips)
  pay: string;                            // "40 coins", "2 Mūda"
  carry: { item: string; have: number; need: number }[]; // from the player's own pack
  state: 'open' | 'met' | 'lapsed';
  line: string | null;                    // the state's word: met, told (st 3), lapsed
}
```

The shop window model (`src/ui/models/shop.ts`) gains `ask: AskedRow | null` and `give: boolean` (pressable). Revision: the `asks` mirror's revision.

### 5.10 Proof

| Test file | What it asserts |
| --- | --- |
| `asks.test.ts` | With `notch:h.2` set and three townsfolk housed, at the next dawn three asks appear, one each, chosen by the hash; the same after a restart from the saved record; at `difficulty()` 0 `give` (by asker) from `a` with 12 hide and 12 meat pays `a` 50 coins, moves standing +15, gives both `a` and `b` the step experience; at `difficulty()` 6 the hide ask asks 30 and 30 for 200 coins; `give` from `b` with 6 hide is refused even though `a` holds 6 more; `a` and `b`, each holding the full count, send `give` for the same ask in one step: one is paid, the other refused; after another asker's ask is met and the list shifts, `give` by asker still reaches the right ask; `fresh` is offered only at the dawn after a `b_colossus` kill, asks one `heartroot`, and lapses at the next dawn; `fresh` takes a `heartroot` carried nine days, and none of its lines says the remains go off; `rust` takes a rarity 2 trinket, refuses a rarity 1 and refuses a rarity 2 the tinker sells (`lucky_coin`), and the window offers no Give for it; `sandstore` is never offered without `notch:s.3`; a met `stock` ask leaves the chest without its 8 food and 4 torches; `breed` lapses when the nest breaks; a new ask comes at the next dawn |
| `asks-do.test.ts` | `nest`: breaking the ruin's nest meets it and pays the breaker; `floor`: standing within 12 of the altar meets it; `elder`: killing the older animal pays each player in `hitBy` `60 + 10d`, a striker no longer in memory is owed it in `shared.owed` beside the kill's share, and killed by no player it is met with nobody paid and the next to talk to Desik is paid; no `elder` ask ever names a Store Silahādak, Vault Asikavak, Rim Vihanga or Spire Sakal; `lines`: an empty hand on the altar meets it and sets `ask:lines.<n>`; `fuel`: 24 coal dropped by two players within 16 of a seen fire meets it, and a fire whose cell is not known is never named; only what the fire took in is counted, and a throw in the same step as a burned one is burned too, not folded into it |

Bot scenario `asks` (`scripts/scenarios/asks.ts`): Ada and Bea; flags `boss:1`, `boss:2`, `npc:provisioner`, `npc:wayfinder` set and two guest beds placed; standing set to notch 2 (cheat `standing h 300`); `cmd time 0.997` (the clock just short of the next day; the asks job's dawn follows); both bots' `asks` mirrors show two asks; the journal model from each mirror lists them; Ada gives Vāhak what he asks at his shop; Bea does what Desik asks where he names it (breaks the nest, stands at the stone, stocks a house of the village, or kills the older animal), set down there creative so the drop from above takes no fall; both asks show met; at the next dawn two new asks; restart keeps them.

### 5.11 Cost

Server: the asks job runs once a second (offset 25): at most 8 condition checks, the `floor` position check over active players, and every 5 s a chest scan of one village's houses in ready chunks (at most 12 houses of 9 x 9 cells). Under 0.05 ms. Wire: `asks` a few times a day, 240 bytes. Frame: nothing.

---

## 6. Standing with each people

### 6.1 What a player does

Two born peoples watch the crew (5.6): householders, who live by the pot and want the great stones held, and the sand-country people, who burn every kill so that nothing draws and want the ground left with nothing on it a feeder would come for. Lees goes into a pot or into a fire, so most things a crew does with a kill raise it with one people and lower it with the other.

A crew meets standing on the first days without seeing it: every purchase is lees weighed in, every townsperson housed raises the householders and lowers the sand-country people, every first kill pleases the hearths. When notch 1 comes (a first kill and a householder housed), trade gets a better weight and each townsperson has a little more to sell. Notch 2 opens the asks (section 5). Notch 3 opens what householders have seen each killing let loose, which the Guide leaves out (each townsperson's lines and the codex). Notch 4, last and hardest, is a householder who will go to a great stone and sit at it (section 11).

The sand-country side opens to a crew that burns: kills finished by fire (Pitch arrows, the Jalit arrow), lees burned at a fire (including the lees a crew carries out of an old store), nests broken, forges of remains and gates pulled down, fuel carried to a fire, and the burrower's stone left alone. The everyday ones cost the householders something: a burned kill is lees the pot did not get, and fuel left at a fire is a dealing at a fire. Notch 1: marches pass the crew's houses by more often than not. Notch 2: the people at a fire deal with the crew in tokens with no Deserter between: they take fuel for tokens, and a player who shows a token is let inside the light for the night and fed, as any marcher is (5.3). What a march could not burn stays in the sand beyond the fire's edge and reaches a crew only through the Deserter. Notch 3: they tell where the sand country's stores lie (the map shows them). Notch 4: two of them will walk with a player by day against a nest or a store. Notch 5: their telling of the stones.

A crew can go far with one people or partway with both. A crew that holds great stones after the last kill sinks with the sand-country people every night; a crew that never houses a townsperson and burns its kills can have every sand notch and no householder asks. The server lives with what the crew does: standing is one pair of numbers for everyone, and a late arrival comes into it.

### 6.2 Rules

Two numbers, `h` (householders) and `s` (sand-country people), each held between -500 and 2000 (a floor so a crew can climb back in a few weeks of play; a ceiling a little over the last notch so a long-running crew has slack against the falls of a night).

**Householders** (5.6, 8.5):

| Rises with | Points | Falls with | Points |
| --- | --- | --- | --- |
| Lees weighed in: every purchase from a townsperson | +1 per 20 coins spent (the remainder carried in `hc`) | A bed broken under a householder (a player breaks a `guest_bed` a householder lives in; the Deserter is no householder) | -80 |
| A first kill of each of the eight | +80 | A hearth overrun: a feeder (not `air`) within 2 strides of an occupied guest bed at night | -30, once per bed per night (the beds already overrun tonight are saved in `night.overrun`, so a restart does not repeat it) |
| A householder housed (moves in; not the Deserter) | +40 | Great remains left unheld by a wall: at dusk, each chest holding great remains within 16 strides of an occupied guest bed | -5 each |
| Each dawn after a night that hearth stayed held (not overrun, not unsupplied, section 7) | +2 per housed householder | Lees burned: a burned kill; lees burned at a fire | -1 each; -2 per 20 coins |
| Packs beaten off at the walls (`raid` won) | +30 | Any dealing at a fire: each fuel trade, each night inside a fire's light, and the first fuel any player leaves at any fire on a day | -5 each (the fuel left: once a day) |
| A householder on the road held a night with a player within 64 strides at first light | +5 | A night unsupplied (section 7) | -3 per housed householder |
| A householder ask met | as the ask (+15 to +30) | A householder killed at a great stone (section 11) | -150 |
| A great stone held a night: at first light, for each stone whose hand lasted (section 11) | +40 each | A great stone gone dark: its hand fell to 0 before first light (section 11) | -20 each |
| | | A spent charge left: at dusk, for each Spent Charge nobody took from a stone that is not held again that night (section 11) | -10 each |

**Sand-country people** (5.6, 8.5):

| Rises with | Points | Falls with | Points |
| --- | --- | --- | --- |
| A kill burned and not boiled down (a burned kill, section 2) | +2 | A bait laid at `altar2` | -60 |
| Lees burned at a fire (use a `great_fire` with an empty hand: 20 coins go into it), whatever the lees came from, a kill or an old store's chest | +2 per 20 coins | A march broken (`ashen` won) | -40 |
| A nest broken (`brood_nest`, by anyone or a small feeder) | +5 | A householder housed | -20 |
| A forge of remains pulled down so that it is lost (`emberforge`, `voidkiln`, `prism_crucible`, `eclipse_forge`: broken with no pick, so it drops nothing; one taken up whole has given nothing up), a bench of remains pulled down (it gives back iron and planks, never its remains), or the first gate of each kind shut (`collapseGate`; the kit comes back, so each kind counts once for the crew, kept as the flag `shut:gate<kind>`) | +15 | A great stone held a night (section 11) | -30 |
| Fuel carried to a fire: items with `fuel` dropped within 16 strides of a `fire_ring`'s fire (taken in by them at once) | +1 per 4 items, at most +20 a day for the crew across all fires | Striking one of the people at a fire | -10, once per fire per day |
| `altar2` left unbaited: each dark night after `boss:2` with no bait at any `altar2` in the 8 days before | +20 | | |
| A march not broken (`ashen` ends lost) | +10 | | |
| A Deserter ask met | as the ask | | |

Why the fuel cap is the crew's and costs the hearths: fuel carried to one fire is word at every fire (5.6), so a crew earns the same whether it has seen one fire or ten, and every fire it deals at is a dealing householders count. So the two everyday ways up the sand side, burning and fuel, each cost the householders, and a crew that climbs both sides climbs each more slowly; the rest are bounded by what a crew gives up or finds: a forge or bench pulled down is great remains lost, a gate shut counts once a kind because its kit comes back, the burrower's stone left alone is a round with no Maruhar Remains, and nests are only where stores and ruins are.

Why these sizes: a first kill (+80) and one householder (+40) make householder notch 1 in the first days; notch 2 (300) comes with two or three kills and the first few townsfolk; notch 3 (700) about the fifth kill; notch 4 (1500) only after the eight and some weeks of held hearths and asks (8 x 80 + 7 x 40 = 920, plus dawns and asks), as 5.6 makes the sitter the last and hardest. The sand side climbs faster at the bottom (burning is common) and the falls are large where the bible says a crew's acts are the worst it knows (a bait at the burrower's stone, a march broken).

**Notches.**

| People | Notch | Points | Opens (5.6, in order) | As built |
| --- | --- | --- | --- | --- |
| Householders | 1 | 100 | More stock and a better weight | Sell price x1.15, buy price x0.95; goods rows flagged `notch:h.1` (6.3) |
| | 2 | 300 | Tasks | Section 5 |
| | 3 | 700 | What each killing let loose | Each townsperson says `folk.loose:<who>.<n>` for each `boss:n` set, once for the crew as trade opens, after the stage lines (`folkOccasion`, flag `told:<who>.loose<n>`); the bestiary step `born` of each of the eight whose `boss:n` is set opens (`cx:<boss key>.born`, text `eight.born:<key>`, 0.9); sell x1.3, buy x0.9; goods rows `notch:h.3` |
| | 4 | 1500 | A householder who will sit at a great stone | Section 11 |
| Sand | 1 | 60 | Marches that pass a crew's houses by | `ashen`'s dawn chance x0.4 (20% to 8%) |
| | 2 | 180 | Trade at a fire in tokens | `talk` to one of a fire's people opens the fire's window: fuel taken for tokens (1 Mūda per 16 fuel items), and a night inside the light (from dusk to first light, clock 0.50 to 0.98, one Mūda shown and spent: the player is fed at once, the `fed` buff, and wakes Rested, the `dawn` buff, if at first light they are still inside that fire's light; the fire's people do not strike them that night). No goods: worked pieces, salves and hard-headed arrows are never brought inside the light (5.3, What a march cannot burn) and stay the Deserter's stock |
| | 3 | 400 | Where the sand country's stores lie | The map shows every Sand Store within 1200 strides of each seen fire (a `fire_ring` origin in a known cell, 5.2; derived from the seed and `known` on the client once the flag is set); the codex step `sand` of `site:sand_store` opens (0.9); the Deserter's `sandstore` ask can be offered |
| | 4 | 800 | Fighters who walk with a crew by day | Section 6.4 |
| | 5 | 1500 | Their telling of the stones | `fire.tell:altar<n>` lines for each altar kind of the living ground: as a fire's window opens, the one whose window it is says one over its head (`sy`), each kind once for the crew in turn (flag `told:fire.altar<n>`), then any of them (`fireTell`); and the codex step `sand` of `people:sand` (0.9) |

A notch is gained when the points reach its threshold and lost only when they fall below 0.9 of it (householder notch 2: gained at 300, lost below 270); the flag `notch:h.<n>` or `notch:s.<n>` is set and deleted with it (`sim.addFlag`, `sim.delFlag`). Reason: standing moves a few points at each dusk and dawn (chests of remains by a wall, held hearths, burned kills), and a crew sitting at a threshold would otherwise lose and regain a notch, with a toast to everyone and asks and goods opening and closing, every day. A notch lost during a held night does not end the night (section 11).

**Old saves.** A world record without `standing` gets, on its first load, `h = 80 * (boss flags) + 40 * (householders housed)` and `s = max(-500, -20 * (householders housed) - 60 * (boss:2 ? 1 : 0))`, then the notch flags those give: the standing its history implies. A world whose history gives 0 and 0 is written with `standing` at its first move, not at its load, so a world that never had the field is not given it by being opened.

### 6.3 Data

`src/data/standing.ts` (new): `H_NOTCH = [100, 300, 700, 1500]`, `S_NOTCH = [60, 180, 400, 800, 1500]`, `LOSE_AT = 0.9` (a notch is lost below this share of its threshold), `MIN = -500`, `MAX = 2000`, and `MOVE: Record<StandingKey, { h?: number; s?: number; per?: 'coins20' | 'items4' | 'housed' | 'each' }>`, the rises and falls of 6.2 by event key, one key moving both peoples where one act moves both (the two tables of 6.2 are this one table read by people; every row of 6.2 has its key here, and no key is here without a row):

| Key | `h` | `s` | Per | Sent on `sim.hub` by |
| --- | --- | --- | --- | --- |
| `buy` | +1 | | 20 coins spent (the rest kept in `hc`) | the shop op (part 1's hub line) |
| `firstKill` | +80 | | | `share`, the first kill of one of the eight |
| `housed` | +40 | -20 | | a householder moving in (not the Deserter) |
| `dawnHeld` | +2 | | housed householder whose hearth held | the standing job at dawn |
| `raidWon` | +30 | | | `EventSim.end(true)` of a `raid` |
| `walkerSeen` | +5 | | | the walker job at first light |
| `ask` | as the ask | as the ask | | `src/sim/asks.ts` |
| `stoneHeld` | +40 | -30 | each stone held | `src/sim/stones.ts` at first light |
| `bedBroken` | -80 | | | `NpcSim.removeBed` of a `guest_bed` a householder lives in (not the Deserter), through the hub event `bedLost` |
| `overrun` | -30 | | bed, once a night | the standing job |
| `remainsByWall` | -5 | | chest | the standing job at dusk |
| `burnedKill` | -1 | +2 | | `share` (a burned kill, section 2) |
| `leesBurned` | -2 | +2 | 20 coins | `useBlock` case `burn` |
| `fireDeal` | -5 | | dealing (the day's first fuel: once a day) | `fireOp` (`give` 8 and 9) and `dropItem` near a fire |
| `unsupplied` | -3 | | housed householder | `src/sim/turn.ts` at dusk |
| `stoneDark` | -20 | | each stone | `src/sim/stones.ts`, when a hand falls to 0 |
| `spentLeft` | -10 | | each Spent Charge | `src/sim/stones.ts` at dusk |
| `sitterLost` | -150 | | | `src/sim/stones.ts`, when a sitter is killed |
| `nestBroken` | | +5 | | `breakBlock` of a `brood_nest` |
| `forgeDown` | | +15 | | `breakBlock` of a forge or bench of remains whose own item did not drop (the hub's `broke` carries the keys that dropped) |
| `gateShut` | | +15 | once a gate kind (`shut:gate1`, `shut:gate2`) | `collapseGate` |
| `fuel` | | +1 | 4 items, at most `FUEL_DAY_MAX` a day for the crew | `dropItem` near a fire |
| `altar2Left` | | +20 | | the standing job at the dark night's dusk |
| `marchLost` | | +10 | | `EventSim.end(false)` of an `ashen` |
| `altar2Bait` | | -60 | | `trySummon` at `altar2` |
| `marchBroken` | | -40 | | `EventSim.end(true)` of an `ashen` |
| `fireStruck` | | -10 | fire, once a day | a hit on a fire's body |

`FUEL_DAY_MAX = 20` (the crew's fuel rise a day), `PRICE = { buy: [1, 0.95, 0.95, 0.9, 0.9], sell: [1, 1.15, 1.15, 1.3, 1.3] }` by householder notch, `FUEL_PER_TOKEN = 16`, `NIGHT_TOKENS = 1` (a night inside a fire's light).

A townsperson never pays for a good as much as any townsperson asks for it at the same flags: `sellPrice` is held a coin under the least `goods()` price of that item in coins, and no good is asked at less than 2 coins (`arrow` and `oak_planks` are 2). Otherwise a good bought and sold back at one price (an `arrow` at 1) or at a gain (an `ember_arrow` asked 4 to 6 and taken for 7 to 9) is `buy` counted again and again at no cost.

`src/data/npcs.ts` goods rows (the `flag` field now takes `a+b`, all of which must be set; `goods()` in `src/sim/rules.ts` splits on `+`; a notch row of an item already sold replaces that item's price while its flag holds):

| Townsperson | Notch 1 row | Notch 3 row |
| --- | --- | --- |
| `wayfinder` | `lantern` 10 | `recall_stone` 120 |
| `provisioner` | `glow_broth` 40 (`dim:1+notch:h.1`) | `skyfruit` 40 (`dim:2+notch:h.3`) |
| `smith` | `lumenite` 50 | `ember_arrow` 4 (`boss:2+notch:h.3`) |
| `apothecary` | `salve` 10 | `greater_salve` 45 (`boss:3+notch:h.3`) |
| `tinker` | `feather_charm` 180 | `delvers_charm` 160 |
| `runescribe` | `mana_crystal` 14 | `greater_tonic` 45 (`boss:3+notch:h.3`) |
| `beastcaller` | `effigy` 20 | `binders_whistle` 200 |

### 6.4 The walkers of notch 4 (sand)

| Rule | Number | Reason |
| --- | --- | --- |
| How | By day (clock 0.02 to 0.50), a player talks to one of a fire's people and presses "Walk with me" | 5.6: fighters who will walk with a crew by day |
| Who | Two of that fire's bodies (`ashen_raider`), taken out of the fire's count until they return | |
| What they do | Follow the player at 3 to 6 strides, a little behind, one to each side (a walker more than 16 strides from its place, or held 3 s more than 6 strides from it without drawing nearer by a stride, as by a step it cannot climb, is set down at that place); strike hostile feeders within 12 strides of the player (their `dmg` 24, as the table); break a `brood_nest` within 8 strides in 4 s | Against a nest or a store |
| What they will not do | Walk with a player who has a small feeder out or holds a staff (`walk` is refused); go through a gate; enter a room with a forge of remains, a bench or a guest bed (they stop at the door); stay past dusk | 5.3 Refusing: pots, salted lees, forges built round remains, gates, crystal-work, and above all a small feeder fed on unsalted remains; the only safe place is inside a fire's light (5.3) |
| When they go | At dusk (the clock's pass of 0.50) they walk home, each to a place 4 strides from its fire (one held 3 s on the way without drawing nearer is set down there); at once if the player sleeps, parks, crosses a gate, goes 64 strides away, or puts out a small feeder or takes a staff in hand | |
| How often | Once per player (by record id) per day per fire, saved in `shared.fireWalk` so a restart does not give a second walk | |
| If one dies | Gone; that fire is back to strength at the next dawn (as now) | Nobody counts the dead (rule 12): no line counts them |

They are `Camp` bodies (`src/sim/fires.ts`) with a new mode `walk` and the player's record id as `with`; they take a creature target by `aim` among hostile feeders, not players.

### 6.5 State

| State | Whose | Field | Saved as | Old save becomes |
| --- | --- | --- | --- | --- |
| Standing points | shared | `SharedState.standing?: { h: number; s: number; hc: number }` (`hc`: coins toward the next householder point) | world record | 6.2's seed from flags |
| Notches | shared | flags `notch:h.1..4`, `notch:s.1..5` | flags | set from the seeded points |
| Fuel taken today, for the crew | shared | `SharedState.fireFuel?: { day: number; n: number; s: number; dealt: boolean }` (`n` fuel items toward the next point, `s` the sand points the fuel has given today, at most 20; `dealt` whether today's first fuel has been counted as a dealing at a fire) | world record | absent: a fresh day |
| A night inside a fire's light | each player | `SimPlayer.fireNight?: fireKey` (the fire whose light the player was let into tonight; not saved: a restart ends the night's stay, and the token is spent) | | |
| Fire people struck today | shared | `SharedState.fireStruck?: Record<fireKey, number>` (day; `fireKey` = the fire's region `rx,rz`) | world record | empty |
| Walks given today | shared | `SharedState.fireWalk?: Record<fireKey, Record<recordId, number>>` (the day each player last walked with that fire's people) | world record | empty |
| The last bait at `altar2` | shared | `SharedState.altar2At?: number` (day) | world record | absent: the day of the first dark night after load counts as clear only if no bait follows |
| Walkers | the fire's live bodies | `Camp.walk` | not saved (they go home at a restart, which is the end of their day's walk) | |

Bounded: one entry per fire the crew has met.

### 6.6 Wire

- S2C `standing { h, s }`, broadcast when either changes, at most once a second (sent by the standing job, offset 25), and in `welcome`: about 24 bytes.
- Notches as flags (already broadcast).
- Fire trade: a `shop` window with `npc: 'fire'` and no goods (`goods()` gives none for it); fuel for tokens through the op `give` with `a = 8` (the `give` case sends `a` 8 and 9 to `fireOp` in `src/sim/standing.ts`, and `a` 0..7 to `giveOp` in `src/sim/asks.ts`), pure over the pack (takes 16 fuel, gives 1 Mūda), refused without `notch:s.2`; a night inside the light through `give` with `a = 9`, pure over the pack (takes 1 Mūda), refused without `notch:s.2` or by day (the host's `OpCtx.night`, true from dusk to first light; the client, with no clock in the op, predicts it allowed); the host then sets `p.fireNight`, gives `fed`, and at first light gives `dawn` if the player stands within the fire's light (block light 7 or more from the fire's blocks). Both count as a dealing at a fire.
- Walk with me: C2S `walk { id }` (`id` the fire body's creature id, 1..65535), rate bucket `talk` (4/s), a `CHECKS` entry, checked: `notch:s.4` set, day, the body within 5, the player active, no small feeder of the player's out and no staff held, not already walked with this fire today (`shared.fireWalk`).
- Burning lees at a fire: `use` on a `great_fire` with an empty hand (`useBlock` case `burn`), checked like any use (reach, credit); takes 20 coins.
- What a raw client could try: nothing moves standing but host events; a fuel trade or a night inside the light without the notch, or a night by day: `applyOp` refuses on the host's flags and clock; a walk ask without the notch, by night, or with a small feeder out: refused.

### 6.7 Alone and together

Alone, a player chooses a side by how they play: a solo who houses townsfolk and buys is a householders' crew of one; a solo who burns and carries fuel stands with the fires. Every notch is reachable alone. Together, the choice is the crew's and often argued: one player's Pitch arrows burn kills the hearths would have had, another's forge of remains draws marches. Nothing gives one player standing of their own (5.6).

### 6.8 The world

- Stands on 5.2 (householders: what they hold above themselves, how they deal, refusing, fighting, where they disagree), 5.3 (the sand-country people: what they hold above themselves, who rules, the token, what follows, refusing), 5.5 (the Deserter), 5.6 and 8.5 (the rises, falls and openings, word that travels the road and the fuel), 1.6 Rooms and townsfolk, plan A.3 (the fire ring, the `fire` entity as standing's seat: in this design the standing is the crew's and kept in `SharedState`, since 5.6 says word goes fire to fire, so every fire knows it), README rules 6 and 8 (no faction with a leader; no invented customs: a people is described by what it holds above itself).
- What it shows: that lees is the one thing both peoples measure a crew by, and that what pleases one wrongs the other.
- Names to be added: `ui:standing` **Standing** (the journal tab; plain English, namer nobody), and one label per notch saying what it opens (`standing.notch:h.1` .. `s.5`, 9 labels such as "Better weight", "Asks", "What each killing loosed", "A sitter at a great stone", "Marches pass by", "Trade at a fire", "Where their stores lie", "Walkers by day", "Their telling"). No coined word: neither people has a word for standing, and a gimmick name for it would fail the plain-words test.

### 6.9 Text

File `docs/world/play/text/rpg-standing.json` (part 5):

| Surface | Keys | Lines | Voice | Limit |
| --- | --- | --- | --- | --- |
| `standing.notch` | 9 | 9 | label | 30 |
| `standing.rise`, `standing.fall` | `h`, `s` | 4 (each a list of 5 to 7 short lines for the page: what raises and lowers it) | label | 60 a line |
| `folk.loose` | 7 townsfolk x 8 kills (only those a townsperson has seen; the Deserter has none) | 56 | born | 140 |
| `fire.tell` | 6 living-ground altar kinds | 6 | sand | 160 |
| `fire.say` | `fuel_taken`, `night_token` (a token shown at dusk; `fire.say:night` is step 4's; both said over the head of the one whose window it is, by `fireNight`), `walk`, `walk_home`, `walk_refused` (two lines, said by cause: line 0 a small feeder of the player's own out, line 1 a staff in hand) | 5 | sand | 100 |
| `eight.born` | 8 bosses (the bestiary step `born` of each of the eight, 0.9) | 8 | born (a householder's account) | 200 |
| `codex.sand` | `people:sand` (their telling of the stones, notch 5), `site:sand_store` (where their stores lie, notch 3) (0.9) | 2 | sand | 200 |
| `toast` | `notch_up` ("{people}: {opens}."), `notch_down` | 2 | label | 60 |
| `fire.ui` | `fuel`, `night`, `walk` (the three buttons of a fire's window, 6.10) | 3 | label | 40 |

### 6.10 Windows

The journal's **Standing** tab (`src/ui/models/standing.ts`, `standingModel(m: RpgMirror, flags): PeopleView[]`):

```ts
interface PeopleView {
  key: 'h' | 's'; name: string;           // Householders, sand-country people (names.json)
  holds: string;                          // what they hold above themselves, one line (5.2, 5.3): the first sentence of `codex.read:people:<householders|sand>`
  notches: number; notch: number;         // 4 or 5 segments; how many filled
  toward: number;                         // 0..1 to the next notch
  rises: string[]; falls: string[];       // the label lines
  opens: { notch: number; text: string; open: boolean }[];
}
```

The UI direction drew five segments for every people; householders have four (8.5 lists four openings), so the channel draws `notches` segments. The fire's window reuses the shop model with no goods, `currency: 'ash_token'`, and three buttons: "Fuel for tokens" (`fuel: { have: number; per: 16 } | null`), "A night inside the light" (`night: boolean`, pressable by night with a token) and "Walk with me" (`walk: boolean`, with `why` when refused: the line of `fire.say:walk_refused` for the cause the host tests first, `WALK_REFUSED` in `src/data/standing.ts`, the feeder line `0` and the staff line `1`; the client knows a small feeder of the player's own is out only from the snapshot's self flag `SELF_FEEDER` (8), set by the host's `feederOut`, since a creature in view does not say whose it is).

### 6.11 Proof

| Test file | What it asserts |
| --- | --- |
| `standing.test.ts` | Each rise and fall of 6.2 from its event, on two players' acts (buying 40 coins: h +2; a burned kill by `b`: s +2, h -1; housing: h +40, s -20; a bait at `altar2`: s -60; breaking a voidkiln: s +15; fuel 8 coal at a fire: s +2 and h -5; 100 coal in one day at four fires: s +20 and h -5 in all; burning 40 coins of store lees at a fire: s +4, h -4; the four moves section 11 sends, each by its hub event sent by hand in the test, since the stones come with part 10: `stoneHeld` h +40 and s -30, `stoneDark` h -20, `spentLeft` h -10, `sitterLost` h -150; and every key of `MOVE` moves exactly the numbers of its row in 6.2); notches set at the thresholds and lost only below 0.9 of them (h at 304, then 290: notch 2 kept; 268: lost); clamping at -500 and 2000; old world seeding from flags; prices at notch 1 and 3 on host and client `goods()` alike; at `notch:s.2` a fire takes 16 fuel for 1 Mūda and, by night, 1 Mūda for a night inside its light (`fed` at once, `dawn` at first light inside the light), and sells nothing |
| `standing-walkers.test.ts` | At `notch:s.4` by day, `walk` brings two fire bodies with the player; they strike a thornling near the player and break a nest in 4 s; at dusk they go home; they stop at a gate; they go home when the player puts out a small feeder; refused by night, with a small feeder out, with a staff held, and a second time that day, also after a restart; a refusal says the staff line for a staff and the feeder line for a feeder, over the head and in the window, and a crewmate's small feeder beside the player refuses nothing in the window |

Bot scenario `standing` (`scripts/scenarios/standing.ts`): Ada houses a townsperson (guest bed) and buys; Bea fires Pitch arrows and burns three thornlings; both bots' `standing` mirrors agree with `/shared`; Bea drops 16 coal at a fire ring and `/shared` shows s +4 and h -5; a late third bot joins and receives the same standing and notch flags in `welcome`; restart keeps it; cheat to `s 800` and by day Bea asks two walkers, who follow her 20 strides and go home at dusk.

### 6.12 Cost

Server: each rise or fall is one add and a notch test; the standing job (offset 25) sends `standing` when dirty and runs the dusk check of chests near guest beds (at most 8 beds, chests in ready chunks within 16: entity lookups, once a day). Walkers are at most two bodies per player by day. Wire: 24 bytes per change. Frame: nothing.

---

## 7. The turn in the middle of the world

### 7.1 What a player does

Before `boss:3` the world is the living ground: nights of feeders, dusk raids once Vanahar is dead, marches from the sand once Maruhar is dead. A crew builds its house where it likes.

`boss:3` is the turn (8.6). Step 4 built what is seen that night: the deep kind up on every dark night, the moon drawn wholly dark, the first gate, Posak moving in, the householders saying the peopls broke a seal. Step 5 adds what makes the world after it a different game for everyone at once, with no cutscene and no choice screen, only the world's rules changing under the crew's feet:

- **What a crew stores draws.** The first gate is great remains with no hand on them (3.4): from `boss:3` feeders come thicker near any gate frame on the living ground. The draw count itself is older than the turn: it starts with the dusk raids, under their own condition (`boss:1`, or two townsfolk housed): every forge of remains, bench and chest of great remains within 64 strides of a bed raises the chance that dusk brings a raid (22% with none; with five such things near the beds, 42%), and a gate frame there counts too once the crew has one, which is from `boss:3`. What the turn adds is the gate: the strongest store a crew makes, and the first one it cannot carry away. A crew starts placing its gate and its forges away from its beds.
- **Nights away cost.** When the crew is below or above and nobody is on the living ground at dusk, its householders' hearths are not supplied (3.4): those homes do not hold that night, the householders lose standing for it, and each says so in the morning. A crew starts leaving someone home, or coming back before dusk.
- **Staying below costs the body.** The hollow's kinds leave spore in a cut that grows in the dark (section 2).
- **Far kinds come up near gates** once their strongest is dead: the hollow's kinds near hollow gates after `boss:4`, the island rays near island gates after `boss:5` (no house ward turns them), the island kinds after `boss:6` (4.12).
- **The dark night is no longer only the deep kind's** after `boss:7`: a raid can fall on it as well (4.9).
- **After `boss:8`** a pack comes at every dusk unless a great stone is held (section 11).
- And from `boss:2` (completing plan C.2 row 16), a march goes for what draws when it cannot reach a player: it opens chests near the crew's beds and carries off the remains, great remains and sealed jars in them to burn, and breaks doors, forges, benches, gate frames and the crew's bedrolls. A crew keeps its great remains away from where it sleeps, or keeps someone home at dawn.

### 7.2 Rules

**Draw sources and the dusk raid** (plan C.2 row 15; 1.6, 7.6, 6.5):

| Rule | Number | Reason |
| --- | --- | --- |
| A draw source | On the living ground: a gate frame (`livingGates`: the gates `land()` raised there, `shared.gates` with `dim` 0, and each gate set with a kit, which no registry keeps, found by its lit sheet among the cells built within 64 strides of a player or a bed), a forge of remains (`emberforge`, `voidkiln`, `prism_crucible`, `eclipse_forge`; found by its block among the cells built as well as by its entity, which a forge gets only at its first use), a chest holding great remains, a player in the drawing state: 1 each; a bench of remains with workings left: 2 | 6.5: each built piece stands unheld and draws; 3.4: a gate draws; 6.12: a bench draws harder than a forge, because it has no fire and no ring |
| Counted | At dusk (the tick in which the clock passes 0.50, just before the roll in the same tick), the sources within 64 strides of any player's bed or any occupied guest bed, each counted once, `D` the sum, at most 12 | A pack goes for stores near where the crew sleeps; 12 bounds the scan |
| Raid chance at dusk | `min(0.7, 0.22 + 0.04 * D)`, under today's condition for a dusk raid (`EventSim.tick`: `boss:1` set or at least two townsfolk housed, and not the dark night after `boss:3` until `boss:7`); today the chance is a flat 0.22 | Five sources make it nearly twice; 0.7 keeps some quiet nights |
| How the count is made | Chests and forges and benches are block entities in ready chunks; the host walks the entity lists of ready chunks within 64 of each bed (at most 8 players' beds and 8 guest beds, deduplicated): once a day | No world scan |

**Gates draw** (3.4 proposed; from `boss:3`):

| Rule | Number | Reason |
| --- | --- | --- |
| Near a gate frame on the living ground, at night | A player within 48 strides of a gate frame counts one more player for spawning (`near += 0.5`) and the hostile cap near that player is +4 | A gate draws as a forge or a chest of remains does |

**Far kinds near gates** (4.12, 3.4 proposed). New spawn rules in `src/data/mobs.ts` with a new `SpawnRule` field `gate: 1 | 2` (a hollow or island gate frame on the living ground within `gateR` strides of the spawn point). A kind that comes up on the surface or in caves has a row for each, so the six kinds are nine rows:

| Flag | Kind | Where and when | Weight | Group | `gateR` | Reason |
| --- | --- | --- | --- | --- | --- | --- |
| `boss:4` | `sporeling` | surface or cave, night | 6 | 2 to 4 | 48 | 4.6: the hollow kinds come up in the dark near a gate to the hollow |
| `boss:4` | `glowmaw` | surface or cave, night | 3 | 1 to 2 | 48 | |
| `boss:4` | `mycelid_knight` | surface or cave, night | 1 | 1 | 48 | |
| `boss:5` | `rift_ray` | air, any hour | 3 | 1 | 64 | 4.7: never lands, so no house ward turns it and the home rule does not cover it (it may spawn within 28 of a held home) |
| `boss:6` | `shardling` | surface, night | 2 | 1 | 48 | 4.8 |
| `boss:6` | `aether_wisp` | air, night | 3 | 1 to 2 | 48 | |

A gate shut (a frame piece pulled, `collapseGate`) is no longer counted; standing with the sand-country people rises (section 6).

**Unsupplied nights** (3.4: "While a crew is below, its hearths are not supplied"; from `boss:3`, when the first gate exists):

| Rule | Number | Reason |
| --- | --- | --- |
| When | At dusk, at least one player is online and no online player is active on the living ground | A server with nobody on it is not "a crew below"; a crew that logs off loses nothing |
| What | Every occupied guest bed's ward does not hold that night: no spawn suppression within 28 strides, no turned (section 2.4), and the house is not "held" for the dawn rise | The hearth is not supplied, so the charge is thin |
| Standing | h -3 per housed householder | 6.2 |
| Said | Each townsperson says `folk.unsupplied:<who>` at the next trade opening | They notice lees and nights (5.6) |

**A raid on the dark night** (4.9, 4.12): from `boss:7`, the dusk roll is made on the dark night too. When it falls, the night's event is `raid`, and the `moon` event's spawn rules run alongside it that night: every `SpawnRule` with `event: 'moon'` is tested against "the dark night after `boss:3`" in place of "the running event is `moon`" (`trySpawn`), so the deep kind comes up while the raid's waves come. Reason: `shared.events` holds one running event; the moon's creatures are a spawn rule, the raid is waves.

**Marches go for what draws** (5.3 "A march goes for what draws"; plan C.2 row 16; from `boss:2`):

| Rule | Number | Reason |
| --- | --- | --- |
| Who | An `ashen` fighter (`ashen_raider`, `siege_brute`) with no player target within 24 strides | They go for players first, as in play; when none is near, for the store |
| What | The nearest of these within 48 strides of any bed or occupied guest bed: a `chest` holding anything that draws (an item tagged `remains`, great remains, a Spent Charge, a Sealed Jar), a door, a forge of remains, a bench, a gate frame, a `bedroll`. Never a `guest_bed`: it is a householder's seat for the night, which no peopl lies on (1.6 The near end) | 5.3: chests, pots, forges of remains, gates, benches, and the bed a peopl comes back to, which is a `bedroll` |
| How | Standing within 1.5 strides of it for 3 s: a chest is opened, not broken, and every item in it that draws is taken out and carried off (gone), while everything else stays in the chest; any other target is broken (`breakNatural`); a fighter deals with one target every 6 s at most | Breaking takes a little time and leaves a crew a chance to come. 5.3: the lees a march takes is carried home to be burned, and what will not burn (worked pieces, gear) is left; so a chest loses what draws and keeps the rest, and nothing falls out to vanish as an unowned drop does after 300 s |
| What it carries off | What draws, out of chests, to be burned; in play coins are not in chests | 5.3 |
| A bedroll broken | The near end of every player whose `p.bed` it was goes back to the mouth of the road (1.6), and each is told at once | 1.6: if the `bedroll` is destroyed the near end goes back to the mouth |
| Standing | none for the breaking itself; a march broken still lowers sand standing (section 6) | |
| Sand notch 1 | A march that comes still breaks; only its coming is rarer | 5.6: marches pass by |

**After `boss:8`**: section 11.

### 7.3 Data

- `src/data/mobs.ts`: `SpawnRule.gate?: 1 | 2`, `SpawnRule.gateR?: number`; the six rules above.
- `src/sim/turn.ts` (new): `drawSources(sim): number` (the dusk count), `nearGate(realm, x, z, kind, r): boolean` (from `livingGates(sim)`, the list of living-ground gates, made at most once a second when first asked), `unsupplied(sim): boolean` (decided at dusk and kept in `shared.night.uns` for the night), `marchTarget(realm, m): BlockHit | null`.
- `src/sim/events.ts`: the dusk roll reads `drawSources`; the dark-night exclusion becomes `!(darkNight && boss:3 && !boss:7)`.

### 7.4 State

| State | Whose | Field | Saved as | Old save becomes |
| --- | --- | --- | --- | --- |
| Tonight unsupplied, and the beds overrun | shared | `SharedState.night?: { day: number; uns: boolean; overrun: number[]; sit: ...; held: ... }` (`overrun`: indices into `shared.homes` of the guest beds already overrun tonight, so the -30 of 6.2 falls once per bed per night across a restart; `sit` and `held` as section 11.4 gives them) | world record | absent: decided at the next dusk |
| Everything else | | flags (`boss:n`), `shared.gates`, block entities | as now | |

### 7.5 Wire

None new. The changes are spawning, events and block breaks the client already receives (snapshots, `event`, `b`, `fx`), and lines through `folk` speech. The raid chance and draw count are host-only facts; the journal can show the count to the player as a sentence in the house's line (`folk.draw` from the wayfinder when `D >= 3`, saying that much near the beds draws them and naming no kind of source, since `D` counts gates, forges, benches, chests of great remains and players carrying them alike, and any three of them reach 3), which travels as speech.

### 7.6 Alone and together

Alone, the turn is the same world: a solo player keeps the gate away from the bed, comes home by dusk or accepts the standing cost, and fights the raids their stores bring. Together, a crew can do what one player cannot: leave someone home while others go below, so the night is supplied, and meet a march at the store while another meets it at the beds.

### 7.7 The world

- Stands on 8.6 (the turn in the middle), 4.12 (what each first kill changes, proposed rows), 1.6 The dark night, 3.4 (what crossing costs, the two proposed costs), 4.6 to 4.9 (each host's packs after its strongest dies), 5.3 (what a march goes for), 6.5 (built pieces draw), 7.6 (raid, ashen, moon), plan C.2 rows 15, 16, 19 and F.1 "What step 5 builds on it".
- What it shows: that the crew's own stores are what bring the packs; that the hollow and islands are not free to go to.
- Kept out: no line says the moon is the source or a seal broke except in a born mouth (8.11); no prophecy; every change follows from a particular animal's death and the ground it held.
- Names to be added: one codex heading (kind `codex`, plain, namer nobody, 0.9): `ground:draw` **What Draws** (6.5: built pieces stand unheld and draw). No other name: every change is shown through names already in play.

### 7.8 Text

File `docs/world/play/text/rpg-turn.json` (part 10):

| Surface | Keys | Lines | Voice | Limit |
| --- | --- | --- | --- | --- |
| `folk.unsupplied` | 7 townsfolk | 7 | born | 120 |
| `folk.draw` | `wayfinder` | 1 | born | 120 |
| `banner` | `march_breaks` ("They are at the chests.") | 1 | sight | 60 |
| `codex.seen` | `ground:draw` (a new working of the ground: what stores draw; opened the first dusk with `D >= 3`, 0.9) | 1 | note | 200 |

### 7.9 Windows

None new. The HUD's event strip shows a raid on the dark night as it shows any raid.

### 7.10 Proof

| Test file | What it asserts |
| --- | --- |
| `turn-draw.test.ts` | With `boss:1` and no sources the dusk roll uses 0.22, and with no `boss:` flag, two townsfolk housed and the same sources it uses 0.38 too (the draw count starts with the dusk raid's own condition, not with the turn); with no `boss:` flag and one townsperson housed no raid is rolled whatever the sources; with a gate frame, two forges of remains and a chest of `heartroot` within 64 of a bed it uses 0.38; a Maruhar Bench with workings left adds 0.08 and a spent one nothing; with 20 sources 0.7; sources 70 strides from every bed are not counted; with three chests of great remains and no forge or gate `D` is 3 and the wayfinder's `folk.draw` names no forge, gate or bench |
| `turn-gates.test.ts` | With `boss:4` a spawn attempt at night 30 strides from a hollow frame can give a sporeling and 60 strides off cannot; `boss:5` a rift_ray within 64 at noon and within 28 of an occupied guest bed; spawn attempts within 48 of a frame count `near + 0.5` after `boss:3` and not before |
| `turn-night.test.ts` | With `boss:3`, `a` in the hollow and `b` offline at dusk: unsupplied, h -3 per housed, a thornling walks into the guest bed's reach; with `a` on the living ground: supplied. With `boss:7` the dark night's dusk roll can give `raid`, and a `moonspawn` rule still spawns during it |
| `turn-march.test.ts` | During `ashen`, with no player within 24, a raider walks to a chest 20 strides from a bed holding three Sealed Jars, a `scorched_core`, 12 `thorn` and a Long Pike; in 3 s the jars, the core and the thorn are gone, and the chest stands with the pike in it; a chest holding nothing that draws is passed over; it breaks a bedroll and the near end of the player whose bed it was is the mouth; it never goes for an occupied `guest_bed`; it does not touch a chest 60 strides from every bed |

Bot scenario `turn2` (`scripts/scenarios/turn2.ts`, beside step 4's `turn`): Ada and Bea; flags to `boss:4`; a hollow gate placed 30 strides from Ada's bed; at night sporelings come up near the frame (`/mobs`); both cross to the hollow before dusk; at dusk `/shared` shows the night unsupplied and standing falls; they come back; flags to `boss:7`; on the dark night a forced raid (cheat) runs and `moonspawn` appear in `/mobs` during it.

### 7.11 Cost

Server: the dusk count once a day (entity lists of at most 16 beds' ready chunks within 64: a few hundred entity reads); the gate-frame list once a second (at most a few dozen gates); one extra distance test per spawn attempt near a gate. March targeting runs only during `ashen`, once a second per fighter with no target. Wire and frame: nothing new.

---

## 8. Older animals: a miniboss in each country

### 8.1 What a player does

A feeder with a lasting body can grow old in one place, by remains of its own kind or as a pack's strongest once its host is broken (7.8). A crew meets the first in the first nights: a ruin whose floor has a pit with a nest in it has, at night, a **Mahatam** coming up out of it, the first of that nest grown in the dark under the slab, with the nest emptying behind it. It is a shade: loosening does little and full sun takes it apart, so a crew that cannot kill it can hold out till dawn. Under the ground every sealed store has a **Store Silahādak** at its walls, plated in the dressed stone it has been eating: edges turn on it and a pick or a loosening throw is the way through. A peaks column has a **Mahavak** on its top, the summit, with the others of its group hunting round it. In the hollow every vault's nest has a **Vault Asikavak**, a head taller, both upper limbs grown to edges, leaving spore in every cut. The deepest mud of a swamp has a **Mahakaddam**, bodied in a stride of peat, lying sunk with its head showing until a body comes within reach; the lowest room of a Mud Store has another.

The second sort come after a host is broken: after `boss:1`, a **Mahakantak** stands in an oldest stand of forest or jungle, a walking thicket rooted by day with Paroha round it; after `boss:5`, a **Mahajat** roosts on column tops and quarry faces with its pack, and a **Rim Vihanga** circles one island rim; after `boss:6`, a **Spire Sakal** stands among the spires as tall as they are.

Each is found by a sign step 4 already shows (a ruin's pit, a store's grinding through rock, a column of loose stone, a lamp row to a vault, a swamp's lowest mud, a quarry's back face, a stand of spires) and each teaches its kind of harm by what it is made of. Each has a bar like a great feeder's, pays every player who strikes it, and puts its raw remains into each one's pack: a key to fitted stone (section 9) and a quench for reworking (section 3). Killed, one of the first sort is gone from that place for good: it took the long dark of the unhunted generations to grow, and nothing grows that old again in a crew's time. One of the second sort is a pack's strongest, and the pack follows another within a round of the moon, so the second sort is back at its place after 8 days. The sites are many (every ruin with a nest, every sealed store, every vault, every column), so a crew never runs out of keys.

### 8.2 Rules

Common rules:

| Rule | Number | Reason |
| --- | --- | --- |
| Not one of the eight | An older animal is not `def.boss`: it does not block a summon, end or stop an event, lower the hostile cap, enter `shared.summons`, or take part in the refund rule | Contract mistake 6 |
| Its bar | It travels with the snapshot's 24-byte boss extension (written from `ElderState`, 8.4), so every client within interest has its life. The client tells it from one of the eight by its def: `EntityStore.boss()` (`src/client/entities.ts`) returns only creatures whose def has `boss`, and a new `EntityStore.elder()` returns those whose def has `elder`; the eight's bar (`src/ui/hud.ts`, which reads `def.boss.title` and `.phases`), the altar's summon prompt (`src/game.ts`, the `ents.boss()` test) and the boss music (`src/game.ts`, `setMood`) read `boss()` alone. The HUD draws an older animal's bar from `elder()` (a frame apart from the eight's) for the nearest one within 32 strides that is after a crew member (the client, with no target on the wire, takes this as within 24 strides of the player) or was struck in the last 20 s (its life fell) | The extension already exists and is decoded whatever the def; no `PROTO` change for it. Without the split, an older animal in view would be taken for one of the eight: the HUD would read a `boss` spec it does not have, the altar prompt would hide and the boss music would play |
| Hardening | Life `x (1 + 0.15 * difficulty())`, harm `x (1 + 0.12 * difficulty())`, as a natural spawn | It is a feeder of the world, and every first kill hardens every feeder (8.6) |
| More players | Life `x (1 + 0.6 * (n - 1))`, harm `x (1 + 0.1 * (n - 1))`, `n` the active players within 48 strides or who struck it in the last 20 s, recounted once a second, rises at once, falls after 10 s (the bosses' rule and numbers, `setN` in `src/sim/boss.ts`) | Holds at `n = 1`; four players fight one with 2.8 times the life, eight with 5.2 times, as they fight one of the eight |
| Target | It chooses whom to go for every 4 s: the player who did it the most harm in the last 4 s, if that player is within 24 strides; otherwise the nearest player within its `aggro`; a carrying `m3a` player within 12 strides is taken first with chance 0.8 (1.2); Mahatam's own rule (the most coins within 22) stands in place of the striker rule | A body that hurts it most is what it turns on, so the Melee who stands in front and strikes keeps it, and a Crystal-worker or archer who outdoes the front draws it off |
| Pay | Each player in `hitBy` gets the full experience, a coin roll, its drop table and one of its raw remains, put straight into the pack as a store chest's share is (9.5), with what does not fit sent to `mail` (contract 1.1 rule 3); nothing is spawned at the body | Per-player loot exists for kills. An older animal may die over the void (the Rim Vihanga circles off an island rim) or over a quarry face, and a drop below y -20 or older than 300 s is removed unmailed (`src/sim/drops.ts`) |
| Return | When killed, its site goes into `shared.elders` with the day. One of the first sort (`elder_shade`, `elder_lurker`, `elder_gnawer`, `elder_knight`, `elder_stalker`: grown old in one place, 7.8) never comes back to that site. One of the second sort (`elder_thorn`, `elder_bat`, `elder_ray`, `elder_shard`: a pack's strongest) comes back when 8 days have passed | 7.8: the first sort grew by long feeding in one place through the unhunted generations; the second is a pack's strongest, which grows on what it eats, and the pack follows another within a round of the moon |
| Despawn | Never by the natural rule; the elder job removes it (no death, no cooldown) when no player has been within 128 strides for 30 s or its realm suspends | It holds one place |
| Made by | `ElderSim` (`src/sim/elders.ts`, the elder job), once a second (offset 20): for each active player, the sites of each kind within 96 strides (from the seed); a site whose chunk is a ready sim chunk, whose need is met, whose hour is right and which is not in `shared.elders` (or, for the second sort, is there for less than 8 days) gets its body | The `WalkerSim` and `Fires` pattern |
| Not turned, not downed by Wing shot except as each row says, never gripped more than 0.4 s | | They are each the strongest thing in their place |

The nine (life, harm and defence at `difficulty()` 0 and one player):

| Key | Shown | Kind | Site, and the sign that shows it | Needs | Hours | Life | Harm | Def | Speed | Scale | Matter / harm | Attacks (cooldown 2.5 to 4 s) | Habit | Experience, coins | Drops (each player) |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `elder_shade` | Mahatam | `gloomshade` | Every `ruin` whose build made a nest (the pit in the floor, plan D.3); it comes up from the pit | none | night: up at 0.52, back down at 0.98 if alive and under cover; one standing under the open sky (sky light 14 or more at its head) at 0.98 stays, and the sun takes 25% of its life a second in full daylight (daylight above 0.75), which removes it with no kill | 1700 | 16 | 2 | 2.8 | 1.6 | shade / loose | `charge` (speed 9, harm 1.0x, wind-up 0.8 s, 0.8 s); at 66% and 33% `summon` 3 `gloomshade` (the nest empties behind it) | Goes first for the player carrying the most coins within 22 strides (7.3: whoever carries the most lees) | 160; 40 to 70 | Mahatam Remains 1; `shade_essence` 3 to 5; `bone` 3 to 6 |
| `elder_lurker` | Mahakaddam | `bog_lurker` | The deepest mud of swamp ground (`lurkerSpot`, from the seed: in each 16-chunk region, the lowest of 64 sampled `swamp` columns whose ground is above `SEA`; its sign is the lowest, wettest ground of the swamp), and the lowest room of every Mud Store (section 9); lying sunk in the mud with the head showing | none | any; it rises when a player comes within 4 strides or a blow lands on it from anywhere | 3300 | 20 | 4 | 1.6 | 1.7 | growth / weight | `rise` (new primitive: from sunk, it stands and slams in one move as a player comes within 4: radius 4, 1.4x, wind-up 0.6 s, once each time it has sunk again); `slam` (radius 4, 1.2x, wind-up 1.0 s); when no player is within 8 and no blow has landed for 6 s it sinks again | Lies sunk with the head showing and stands when a body comes within reach (7.3) | 220; 50 to 80 | Mahakaddam Remains 1; `fiber` 4 to 8; `bone` 3 to 6; `bog_pearl` 1 to 3 |
| `elder_gnawer` | Store Silahādak | `stonegnawer` | Room 0 of every sealed store (the first room of the chain, at the origin; `dungeonRooms` gives the rooms from the seed in every generator version, all 9 x 9 inside); its grinding carries through rock (7.3) as a sound fx within 24 strides | none | any | 850 | 18 | 20 | 1.8 | 1.8 | stone (plate) / edge | `charge`; `burrow` (as the burrower's: under the floor, out under its target, 1.3x, ring of 6 `sandball` as rubble); at each quarter of its life `summon` 2 `stonegnawer` out of the walls | Head against a wall when nothing is near | 240; 50 to 90 | Dressed Plate 1; `chitin` 4 to 8; `coal` 4 to 8; `lumenite` 1 to 2 |
| `elder_knight` | Vault Asikavak | `mycelid_knight` | Every `cache1` vault (the lamp row leads to it) | none (the hollow needs `boss:3`'s gate) | any | 3450 | 34 | 14 | 2.3 | 1.3 | fungus (plate) / edge, spore 1.0 | `slam` (both limbs: radius 3.5, 1.0x, wind-up 0.7 s); `charge`; at 50% `summon` 2 `sporeling` | Both edged limbs drag as it walks | 420; 80 to 140 | Grown Edge 1; `spore_sac` 3 to 6; `umbrite_ore` 4 to 8; `bone` 2 to 4 |
| `elder_stalker` | Mahavak | `frost_stalker` | Every `column` (peaks; plan A.3: "the summit is the place of 7.8's older animals of the heights"), standing on the column's top cell, the summit | none | any; 2 `frost_stalker` hunt with it at night | 3400 | 22 | 3 | 4.2 | 1.5 | hide / edge | `charge` (speed 14, wind-up 0.5 s); its cooldown halves while its target is under half life | The others hunt where it lies; it closes when the quarry is hurt (7.3) | 200; 40 to 70 | Mahavak Remains 1; `hide` 4 to 8; `frost_fang` 2 to 4 |
| `elder_thorn` | Mahakantak | `thornling` | An oldest stand, 40 strides from every `tree_floor` (jungle: a floor built among the oldest trunks) and every `village` in `forest` (8.2: a whole village under old oaks), at a hashed bearing (8.3) | `boss:1` | rooted by day (does not move; strikes and throws), walks at night; 3 `sproutling` stand round it | 4150 | 18 | 2 | 1.8 | 2.2 | growth / edge | `volley` (`rootspike` x 5, spread 0.5, 0.8x); `slam` (radius 3); `summon` 3 `sproutling` when fewer than 3 stand | A walking thicket the height of a house door (7.8) | 260; 50 to 90 | Mahakantak Remains 1; `thorn` 6 to 10; `fiber` 4 to 8 |
| `elder_bat` | Mahajat | `crag_bat` | Every `column` top (under the overhang of the top, below the Mahavak's summit) and every `quarry`'s back face top (plan A.3: column and quarry mark the high country), roosting; 4 `crag_bat` roost with it (`adds.roost`: they come with it and hang still while it hangs; a blow on one drops it, and they go for the player it drops on) | `boss:5` | any; it drops from the roost when a player passes within 16 below or a blow lands on it from anywhere | 4550 | 24 | 2 | 4.6 | 2.5 | hide / edge | `charge` from the air (a stoop); at 66% and 33% `summon` 3 `crag_bat` | Hangs under the top and drops (7.3) | 340; 70 to 110 | Mahajat Remains 1; `feather` 6 to 10; `hide` 4 to 6 |
| `elder_ray` | Rim Vihanga | `rift_ray` | One island rim in `rift`: a spot from the seed on the islands (8.3); it circles 20 strides out from the spot at the island's top + 8 | `boss:5` | any | 3300 | 44 | 12 | 5.2 | 3.0 | pale / edge, `air` | `charge` (a stoop across the rim); `rain` (`lightning` x 8, radius 6, 0.7x: pieces of its sheets) | Rides under the rim and comes up over the edge (7.3) | 900; 160 to 260 | Broad Scale 1; `rift_scale` 6 to 10 |
| `elder_shard` | Spire Sakal | `shardling` | Every `stump` site (plan A.3: a stand of spires), at the standing spire | `boss:6` | any; it stands still and cannot be told from a spire until a player comes within 8 or a blow lands on it from anywhere | 4350 | 50 | 24 | 2.0 | 2.4 | crystal / weight | `slam` (radius 5, 1.2x, ring of 8 `aetherbolt`); at 50% `summon` 2 `shardling` | As tall as the spires, in the middle of them (7.8) | 1300; 220 to 360 | Spire Crystal 1; `shard` 6 to 10; `prismite_ore` 3 to 6 |

Why the numbers: each life is set so one player with the gear of the era the older animal is met in and the right kind of harm kills it in about 75 s, and with the wrong kind in about twice that. The base life is `75 x` one player's harm a second at `dmgMult` 1.2 (blow `x` the kind's multiplier `x` the tool rule, less half the plate, `x` the weapon's rate), divided by the hardening at the difficulty at which it is first met (`1 + 0.15 d`: 1, 1.30, 1.45, 1.75, 1.90 at `d` 0, 2, 3, 5, 6), rounded to the nearest 50. Every step is computed unrounded and only the life is rounded; the table prints the blow and the harm a second to one decimal. Swords strike at rate 2.3, picks at 1.8, bows at 1.5. The two fliers that are fought at range use the era bow with the era's arrow:

| Older animal | Era, difficulty | Weapon and blow | Harm a second | `75 x` harm / hardening | Base life |
| --- | --- | --- | --- | --- | --- |
| Mahatam | iron, 0 | iron sword `9 x 1.2 x 1 - 1 = 9.8`, rate 2.3 | 22.5 | 1690 | 1700 |
| Store Silahādak | iron, 0 | iron pick `6 x 1.2 x 1.5 x 1.5 - 10 = 6.2`, rate 1.8 (29.2 a second while loosened, plate counting nothing) | 11.2 | 837 | 850 |
| Mahakaddam | Jalit, 2 | Jalit sword `18 x 1.2 x 1.25 - 2 = 25`, rate 2.3 | 57.5 | 3317 | 3300 |
| Mahavak | Jalit, 2 | Jalit sword `18 x 1.2 x 1.25 - 1.5 = 25.5`, rate 2.3 | 58.7 | 3384 | 3400 |
| Vault Asikavak | Antar, 3 | Antar sword `24 x 1.2 x 1.25 - 7 = 29`, rate 2.3 | 66.7 | 3450 | 3450 |
| Mahakantak | Antar, 3 | Antar sword `24 x 1.2 x 1.25 - 1 = 35`, rate 2.3 | 80.5 | 4164 | 4150 |
| Mahajat | Ākās, 5 | Ākās bow and Antar arrow `(34 + 14) x 1.2 x 1.25 - 1 = 71`, rate 1.5 | 106.5 | 4564 | 4550 |
| Rim Vihanga | Ākās, 5 | the same on pale `(34 + 14) x 1.2 - 6 = 51.6`, rate 1.5 | 77.4 | 3317 | 3300 |
| Spire Sakal | Patik, 6 | Patik pick `27 x 1.2 x 1.5 x 1.5 - 12 = 60.9`, rate 1.8 | 109.6 | 4327 | 4350 |

`elders-fight.test.ts` (8.10) asserts each row of this table: the base life in `MOB_LIST` equals `round50(75 x harm a second / hardening)` computed from the item and creature tables, so a change of a weapon's numbers shows here.

So at `n = 4` an older animal has 2.8 times its life and four players of the era bring about four times one player's harm: the fight takes about 55 s, and at `n = 8` (5.2 times the life, eight times the harm) about 50 s, never the few seconds a life scaled by half a player would give. Harm is about twice its kind's, so a careless solo player falls once or twice. The sun rule makes Mahatam the first lesson: hold out till dawn, or hold it out in the open when dawn comes.

What each teaches:

| Older animal | Teaches |
| --- | --- |
| Mahatam | The sun undoes the shade; loosening does little to it; it goes for whoever carries the most |
| Store Silahādak | Edges turn on stone; the pick (weight and the tool rule) and loosening open plate |
| Mahakaddam | Growth burns and yields to the axe; weight does little |
| Mahavak | Hide yields to edges; a pack closes on the hurt one |
| Vault Asikavak | Spore in a wound; fire and edges on fungus; plate loosens |
| Mahakantak | The axe and fire; a thing rooted by day still throws |
| Mahajat | A flier comes down to a Wing shot or a net |
| Rim Vihanga | What never lands crosses any ward; the net |
| Spire Sakal | Crystal breaks under weight; edges turn |

### 8.3 Data

- `src/data/mobs.ts` (no separate data file): the `ElderSpec` interface below and the optional field `elder?: ElderSpec` of a creature def are declared by part 1, since its lines in `src/net/interest.ts`, `src/net/hostsnap.ts`, `src/client/entities.ts` and `src/data/codex.ts` read `def.elder`; part 7 adds the nine rows in `MOB_LIST` with the numbers above, `ai` as their kind (`flyer` for the bat and the ray), their kind's model scaled by `scale` (the boxes of the kind's `parts` multiplied; Mahatam darker, the Silahādak with `wardstone`-coloured plate boxes, the Asikavak with a second edged limb, Mahakantak with a crest of three buds), and `elder: ElderSpec`:

```ts
export interface ElderSpec {
  kind: string;              // the ordinary kind it is an older one of
  sites: ('ruinNest' | 'swampMud' | 'mudStore' | 'storeRoom' | 'vault' | 'columnTop' | 'oldStand' | 'roost' | 'raySpot' | 'stump')[];
  sort: 1 | 2;               // 1: grown old in one place, never returns; 2: a pack's strongest, back after 8 days (8.2 Return)
  need?: string;             // a flag
  hours: 'any' | 'night' | 'rootedDay';
  attacks: Attack[];         // the boss primitives, plus 'rise'
  cd: [number, number];
  adds?: { mob: string; n: number; at?: number[]; stay?: boolean; roost?: number };   // roost: as many of `mob` stand with it from the first and hold with it
  remains: string;           // its raw remains item
  target: 'striker' | 'coins';   // 8.2 Target: the striker rule, or Mahatam's most-coins rule
  air?: boolean;
}
```

- `src/data/items.ts`: nine remains items (stack 16; rarity by the era each is met in: 3 for Mahatam, the Store Silahādak, Mahakaddam and Mahavak, 4 for the Vault Asikavak, Mahakantak and Mahajat, 5 for the Rim Vihanga and Spire Sakal; tag `remains` and `elder`), added by part 1 with no source so that parts 4 and 8 can use them before part 7 makes the animals: `elder_shade_remains` Mahatam Remains, `elder_lurker_remains` Mahakaddam Remains, `elder_gnawer_remains` Dressed Plate, `elder_knight_remains` Grown Edge, `elder_stalker_remains` Mahavak Remains, `elder_thorn_remains` Mahakantak Remains, `elder_bat_remains` Mahajat Remains, `elder_ray_remains` Broad Scale, `elder_shard_remains` Spire Crystal.
- `src/world/gen/elders.ts` (new, pure, used by host and client): `elderSites(kind, dim, x, z, r, seed, cl, gen): [x, y, z, siteKey][]`. Three sites that are not structure rows (they write no cell, so they need no version): `swampMud`, a grid of 16-chunk regions with salt 293, in each the lowest of 64 columns sampled on an 8 x 8 grid whose biome is `swamp` and whose ground is above `SEA`, kept when at least 8 of the 64 are `swamp` (the deepest mud of the swamp: 7.8); `oldStand`, for every `tree_floor` origin and every `village` origin whose biome is `forest`, the column 40 strides out at the bearing `360 * hash01(rx, 242, rz, seed)` (`rx, rz` that row's region), kept where that column is the same biome and above `SEA + 2` (both rows are step 4's or older, so the sign stands in every world that has the row); `raySpot`, on the islands, a grid of 16-chunk regions with salt 251, chance 0.6, the origin drawn as `place` draws one, kept where `skyColumn` gives an island top and no `shards` (its sign is the animal itself, three times a ray's size, circling in sight of any island it can be seen from: interest at `BOSS_R` 160). Salts 251 and 293 and hash argument 242 are unused, and each salt lies 3 or more from every salt and `hash01` argument in use (contract 3.2 rule 8). `mudStore` (the Mud Store's lowest room) reads `storePlan` of `src/world/gen/stores.ts`, which part 1 makes as a stub returning null and part 8 fills. `ruinNest(rx, rz, seed)` replays the ruin build's draws to say whether its nest was made.
- `src/sim/boss.ts`: `runAttack(realm, m, a, s: AttackRunner)` runs the attack primitives on an `ElderState` (a new interface with the fields the primitives read: `wind`, `strike`, `pose`, `aim`, `atk`, `t`, `n`, `phase`) for `ElderSim`; the eight keep their own inline in `bossTick`, so their draws do not move; `rise` is added (the Mahakaddam's stand-and-slam from sunk).

### 8.4 State

| State | Whose | Field | Saved as | Old save becomes |
| --- | --- | --- | --- | --- |
| Sites killed | shared | `SharedState.elders?: Record<siteKey, number>` (the day it was killed; a second-sort entry is deleted when 8 days have passed, a first-sort entry stays) | world record | empty: every site has its animal |
| The body | the realm | a `Mob` with `elder: siteKey` and `es: ElderState` (with `harm4: Record<recordId, number>`, the harm each striker did in the last 4 s, for the target rule) | not saved (the elder job makes it again) | |
| Codex | shared | flags `cx:<key>.sight`, `cx:<key>.kill` (the creature key, as every bestiary subject: `cx:elder_shade.sight`; 0.9) | flags | |

`siteKey` is `<key>@<dim>:<rx>,<rz>` (the region of its site), with `q` after it for a quarry's roost, `v` for a forest village's oldest stand and `s` for a Mud Store's lowest room, since those rows' grids can give the same region numbers as the kind's other site. Bounded by the first-sort sites a crew has cleared (a few hundred over months, about 20 bytes each) and the second-sort sites killed in the last 8 days.

### 8.5 Wire

- The body travels as any creature (11-byte record, its own `def` index) with the boss extension (24 bytes) at 20 Hz to clients within interest (`MOB_R` 80; older animals use `BOSS_R` 160 so the bar shows at a distance: the interest test in `src/net/interest.ts`, keyed today on `def.boss`, reads `def.boss || def.elder`). `hostsnap.ts` writes the extension when `m.boss || m.es`. Part 1 writes these lines and the client split of 8.2 (Its bar), since `src/net/*`, `src/client/entities.ts`, `src/ui/hud.ts` and `src/game.ts` are shared files.
- The client knows it is an older animal from `MOB_LIST[def].elder` (a table), not from the wire.
- Its share goes into each striker's pack (8.2 Pay): `st.inv` as any pack change, and `mail` for what does not fit.
- Its grinding (the Silahādak) and its rising (the Mahakaddam) are fx sounds.
- `welcome.elders: [siteKey, day][]` (the killed sites) and an S2C `elders { l: [siteKey, day][] }` with only the entries added or removed, broadcast when a site is killed or a second-sort site comes back: a few times a day, under 100 bytes; the map and the asks read it.
- What a raw client could try: nothing new; attacks on it go through `onAtk` and projectiles as on any creature.

### 8.6 Alone and together

Alone: each is one player's fight at the life of `n = 1`, with the era's gear and the right kind of harm, in about 75 s. A solo player who cannot win Mahatam outlasts it to dawn; a solo player in a store can leave the Silahādak by the way they came. Together: life grows by 0.6 of itself for each more player, as the eight's does, but every player is paid in full (experience, coins, drops, remains), so four players take four Dressed Plates from one kill; the fights are written for jobs: the Melee carrying the draw and striking hardest holds its attention (8.2 Target) while a Crystal-worker loosens the Silahādak's plate for the Melee's and the Cutter's picks; a Ranged player downs Mahajat or the Vihanga for the others; a Totem's Draw off takes the Paroha and the summoned packs. The five older animals of the living ground's surface are the targets of Desik's bounty (section 5).

### 8.7 The world

- Stands on 7.8 and 8.7 (the nine older animals and where each lies; the second sort after the first kill of their host), 7.3 (each kind's body and habit), 4.10 (a host left alone gathers again), 6.8 (what each is made of and what yields), plan A.3 and A.4 (the signs: ruin pit, column, quarry, stump, lamp row; "the origin of every ruin comes from the seed").
- The brief asks a miniboss per biome. The bible fixes nine places for eight countries and two kinds of store, forbids one in the sea (3.1: nothing comes up in water) and allows none of a kind with no lasting shape (7.8). This design builds the nine and adds none for completeness (README rule 6, the private standard: no list made for its number). Every land country still has one: ruins stand in every dry country (3.7), and a ruin with a nest has its Mahatam; and every country has the Silahādak of the sealed stores under it.

| Country | Older animals |
| --- | --- |
| `ocean` (Samudda) | none (3.1); the Sunk Store lies under it (section 9) |
| `beach`, `plains`, `palewood`, `bloomvale`, `taiga`, `tundra`, `desert`, `savanna` | Mahatam under ruins with a nest; the Silahādak below |
| `forest`, `jungle` | Mahakantak (after `boss:1`); Mahatam; the Silahādak |
| `swamp` | Mahakaddam in the deepest mud and in the Mud Store; Mahatam; the Silahādak |
| `crags` | Mahajat on quarry faces (after `boss:5`); Mahatam; the Silahādak |
| `peaks` | Mahavak and Mahajat (after `boss:5`) at columns; the Silahādak |
| `hollows`, `hollows_crystal` | Vault Asikavak in the vaults |
| `rift` | Rim Vihanga (after `boss:5`) |
| `rift_shards` | Spire Sakal (after `boss:6`) |

- Names to be added. The born walk the living ground by day and know ruins, swamps, peaks, woods and the high country, so the five there are named in the householders' tongue with the ending for "great X" (L.4 `mahā-`), each printed by `node docs/world/lang/derive.mjs hearth mahā- <root>` and taken as printed (L.8 step 5; the join shortens the long vowel of `mahā`, so every one has a short a, and `--check` fails on any other spelling): `mob:elder_shade` **Mahatam** (*tamas*), `mob:elder_lurker` **Mahakaddam** (*kardama*), `mob:elder_stalker` **Mahavak** (*vṛka*), `mob:elder_thorn` **Mahakantak** (*kaṇṭaka*), `mob:elder_bat` **Mahajat** (*jatū*; the root's note says it is easily taken for lac, which the entry's `note` repeats). The other four live where no born person goes (sealed stores, the hollow, the islands, 3.6), and Silahādak and Asikavak are already two roots and cannot take a third (L.8 step 4), so arrivals name them, in plain English beside the kind's name (L.8 step 6: a word of a tongue paired with an English word, as two words), for the one place each holds, which is what makes it an older animal and not another of its kind (7.8 is headed "Older animals that hold one place"; README rule 9: named after places): `mob:elder_gnawer` **Store Silahādak** (the one at the walls of a sealed store), `mob:elder_knight` **Vault Asikavak** (the oldest of a vault's nest), `mob:elder_ray` **Rim Vihanga** (it circles one island rim), `mob:elder_shard` **Spire Sakal** (it stands in a stand of spires, as tall as they). No size word is put in front of a kind's name: "the tall one" is a placeholder (README rule 15). For the two single-root kinds the householders' `mahā-` would derive (Mahavihanga, Mahasakal), but no householder has seen the islands and none has a word for what lives there (3.6), so the arrivals' plain naming is the true one. The remains: `item:elder_*_remains` as listed in 8.3; the four arrival-named ones are named for the piece, since "Store Silahādak Remains" is over the 18-character limit of the inventory: **Dressed Plate** (13: plate of the dressed stone it ate; `wardstone`'s shown name is Dressed Stone, and the key is never shown), **Grown Edge**, **Broad Scale**, **Spire Crystal**.

### 8.8 Text

File `docs/world/play/text/rpg-elders.json` (part 7):

| Surface | Keys | Lines | Voice | Limit |
| --- | --- | --- | --- | --- |
| `beast.sight` | 9 older animals | 9 | sight | 160 |
| `beast.kill` | 9 | 9 | note (what was inside it) | 200 |
| `item.desc` | 9 remains | 9 | note | 90 |
| `elder.up` | 9 (a line under the compass when its bar first shows) | 9 | sight | 80 |
| `folk.elder` | `wayfinder` (the bounty's telling, used by `ask.said:elder` with the name as a slot) | 1 | born | 140 |

### 8.9 Windows

- HUD older animal bar (`src/ui/models/hud.ts`, `elderBar: { name: string; life: number; most: number; seat: null } | null`): name from `names.json`, life and most from the boss extension.
- Codex: each older animal is a subject of the Creatures tab with steps `sight` and `kill` only (no `habit` or `once`: 0.9).
- Map: each older animal's site within the known cells as a mark (section 10), drawn grey once killed (in the `elders` mirror, 8.5), and lit again when a second-sort animal is back.

### 8.10 Proof

| Test file | What it asserts |
| --- | --- |
| `elders-job.test.ts` | With a ready ruin-with-nest chunk and a player 30 strides away at night, Mahatam stands at the pit within 1 s; by day none; the sun at noon takes 25% a second; one caught under the open sky at 0.98 stays and the sun takes it soon after first light, with no kill kept; a vault gets a Vault Asikavak only with the vault's chunk ready; the elder job removes a body 30 s after the last player goes beyond 128; a killed Mahatam's ruin never has another, while a killed Mahakantak's stand has one again after 8 days and not before; `boss:1` gates Mahakantak; a ruin without a nest has none; a Mahakaddam lies sunk at a `swampMud` site and rises and slams when a player comes within 4; Mahajat comes with 4 Jatu that hang with it until it drops and then go for the same player; struck from 20 strides, a sunk Mahakaddam rises and an unwoken Spire Sakal or Mahajat wakes, each going for the striker, and a Mahakaddam struck in the last 6 s does not sink |
| `elders-fight.test.ts` | Two players strike the Silahādak; `n` becomes 2 and life 1.6 times; both are paid the full experience and one Dressed Plate each, in the pack, with nothing spawned at the body; a Rim Vihanga killed over the void puts its Broad Scale in the striker's pack, and a full pack sends it to `mail`; a burning Mahakantak killed by two players pays each striker its Mahakantak Remains and no coins; each of the nine rows' base life equals 8.2's rule computed from the item and creature tables (850, 3300, 3400, 3450, 4150, 4550, 3300, 4350 and Mahatam's 1700); it does not block a summon at an altar in the same realm; no event is stopped; Mahatam chooses the player with more coins; the Silahādak turns on `b` after `b` does more harm than `a` over 4 s, and back to `a` (carrying, `m3a`) with chance 0.8 over 1,000 choices |
| `elders-sites.test.ts` (plan K.1 form) | For 300 origins of `oldStand`, `swampMud` and `raySpot` over 8 seeds: every oldStand site is 40 strides from its `tree_floor` or forest `village` origin, in that biome, above `SEA + 2`, outside the village's radius; every swampMud site is a `swamp` column above `SEA` and the lowest of its region's samples; every raySpot has an island top under it; every Mahavak site is a column's top cell; the host (`elderSites`) and the client agree on every site; no site moves with `gen` |
| `elders-snap.test.ts` | The boss extension is written for an older animal and decoded with its life; on the client `ents.boss()` is null and `ents.elder()` returns it, the HUD draws the elder bar and not the eight's; `ents.boss()` being null is all the altar prompt and the boss music read (`src/game.ts`, which needs a browser), so the prompt still shows at an altar within reach and the music is not the boss music; the interest radius for it is `BOSS_R` |

Bot scenario `elders` (`scripts/scenarios/elders.ts`): Ada and Bea go to a ruin with a nest at dusk (`locate` with the seed); Mahatam comes up; both strike; each bot's snapshot mirror shows the extension's life falling; it dies; each bot's `st.inv` holds one Mahatam Remains; `/shared` shows the site killed; the clock is jumped 8 days and no Mahatam comes at that ruin; at an oldest stand with `boss:1` set the two kill a Mahakantak, the clock is jumped 8 days, and another stands there; Bea alone fights a Silahādak in a store with a pick and kills it.

### 8.11 Cost

Server: the elder job once a second (offset 20) walks at most 8 players x 9 kinds of site lookups within 96 strides; a lookup is seed arithmetic and the height of the ground, a few milliseconds for 8 players, so each kind's sites are kept for the 32-block square a player stands in (within 96 strides of anywhere in it) and asked of the generator once per square; when a player comes into a square, the lists of the nine squares round it are asked for one a step (`ElderSim.prefetch`, at most 0.4 ms a step), so the job's own tick finds them kept and does not ask for nine kinds at once (0.5 to 0.8 ms on one tick in the perf flight): under 0.1 ms once kept; the bodies are ordinary creatures (at most one per site within 96 of a player, rarely more than 3 alive). Wire: 35 bytes per older animal per snapshot to each client within 160 strides: 700 B/s per client per older animal in a fight. Frame: one more creature model with a bar; nothing measurable.

---

## 9. Stores: fitted stones, set pieces, and a share for each player

### 9.1 What a player does

The first comers' working stores lie all over the ground, closed the way a room is closed here: by putting one piece back (2.3). Step 4 placed the sealed store (`dungeon`), the hollow's vault (`cache1`), the island store (`cache2`) and the broken store (`ruin`). Step 5 changes the sealed store in worlds of version 3 and adds the five stores 3.9 proposes, one each where the bible gives a cause:

- **Sealed Store** (`dungeon`, changed): one room of it is now a room of fitted stone, with no way in; behind it lies the Sealed Bench or a Sealed Jar. A Store Silahādak is at the walls (section 8).
- **Sunk Store** (`sea_store`, under the bed of the open sea): the largest; its roof lies under the sea bed, so opening it lets the sea in. A flooded room breeds nothing, because nothing comes up in water (3.1). A crew chooses to let it flood and swim, or to seal the hole behind it and fight dry.
- **Mud Store** (`mud_store`, under a swamp): the salt failed first in wet ground, so every room is a nest; its lowest room is the deepest mud, where a Mahakaddam lies. Its rooms were set in fitted stone against the wet, and its one way in is a fitted cap under a ring of dressed stones sunk in the mud.
- **Quarry Store** (`quarry_store`, cut back from a quarry's back face, plan A.3's hook): a long cut in the dark into the rock, with housings left unfinished; Silahādak breed in its two rooms and come up out of the cut's unlit floor. The room of the housings is fitted stone.
- **Sand Store** (`sand_store`, under the desert): holed from below by the burrowing kind and full of sand; the lees in it is the most of any store, which a crew keeps or carries to a fire and burns there. The fire people know where each lies (sand notch 3).
- **Hung Store** (`air_store`, on the islands, far from any island): sealed by air; it is reached only by building out to it while the rays come at anyone over the void. Its inner room is fitted stone.

A store's inner room is closed with fitted stone: dressed stone set back into the very cell it was cut from, so that it lies as it lay and has no open joint for a tool to part it along. Any tool still breaks it, as a softer tool breaks any piece (1.6 Breaking ground), but slowly: twenty times as long as dressed stone, half a minute a piece with an iron pick. The key comes from somewhere else in the world: the raw remains of any older animal (section 8), or any great remains of the eight, laid on it bare loosen it at once (6.8: great remains handled bare loosen set matter; an older animal's remains are the strongest raw remains there are). So a crew with a key walks in, a crew with a Cutter (Through dressed stone, 1.2) breaks in at a fifth of the time, and a lone player with neither breaks in in about a minute of digging while the store's nests come at them.

The chest of a store, in a world of version 3, gives each player who opens it a share of its small pieces, rolled for them and put straight into their pack. What is one thing in the chest stays one thing: a Sealed Jar and the chest's lees go to whoever opens it first. A crew of four that goes in together comes out with four shares of the small pieces and the one jar.

### 9.2 Rules: fitted stone (invented here, on 2.3, 6.8 and 1.6 Breaking ground)

| Rule | Number | Reason |
| --- | --- | --- |
| The block | `fitted_stone`: hardness 120 (twenty times `wardstone`'s 6), power 2 (a stone pick lifts it), the look of `wardstone` with a fine seam; it drops nothing | 1.6: a softer tool still breaks any piece, slowly, and only the great stones cannot be broken (6.13); a piece set back into the cell it was cut from lies as it lay, with no open joint, so a pick works through its body (invented here). Break times: stone pick 45 s, iron 30 s, Jalit 18 s, Gahan 7.8 s; with Through dressed stone (`k6b`) a fifth of these; with Loosen stone (`c6a`) a third for 10 s |
| The key | Using (right-click) a fitted stone with, in hand, the raw remains of any older animal (tag `elder`) or any great remains of the eight | 6.8: remains handled bare loosen set matter. No grade: any such remains will do. A ladder of stones that only stronger kills open has no cause in the bible; one remains loosens one piece. The remains saves the digging, and nothing is shut to a player without one |
| What it does | One remains is used; the stone and the fitted stone directly above it (if there is one) turn to `loose_stone` | A doorway two high, as a body needs |
| `loose_stone` | Hardness 0.2: breaks in 0.3 s with anything; drops nothing; the cell becomes air (an edit, kept) | |
| Setting again | Not broken within 60 s, a loose stone is fitted again (its block entity keeps `until`, in seconds of world time; the stores job sets every loose stone past its time in the chunks within 4 of a player, so a chunk loaded after that time sets within a second) | 6.8: a loosened thing counts for less for a few moments, then sets again |
| Around it | A fitted room's whole shell (floor, walls, roof) is fitted stone, so digging round it is as slow as digging through | 6.11: a wall with no door. The first comers came and went by loosening their own piece with the remains they always had (2.3: they hunted the great ones every night) and set it back flush behind them, because a store draws |

### 9.3 Rules: the store builder and the rows

Every store is built by one function, `buildStore(w, kind, x, y, z, r, cl, seed, gen)` in `src/world/gen/stores.ts`, from the spec of its kind in `src/data/stores.ts`. Rooms are 9 x 9 inside and 5 high (the Sealed Store's), walls one block thick, passages 3 wide and 3 high, placed as a chain by `storeRooms(kind, x, z, r)` (the `dungeonRooms` walk: each next room 12 to 16 strides from the last, kept within 24 of the origin (22 for the Sand Store, whose radius is 28), never sharing a cell with another room; an origin whose walk would is dropped by the row's test). Each row's build reads only the seed, the climate (`heightAt`, `biomeAt`; `skyColumn` on the islands) and the cells of the chunk it writes (contract 3.2 rule 5), and every row is `since: 3`.

| Row | Shown | `dim` | Placement | Rooms | Shell | What is in it | Set pieces | Lock |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `sea_store` | Sunk Store | 0 | cell 24 chunks, chance 0.5, salt 257, radius 34; origin an `ocean` column with ground at `SEA - 8` or lower; the first room's roof 4 below the bed; one `wardstone` set on the bed over the origin (the next stone, carried out and never set, as at a crossing's end) | 6, two rows of three, the passage floors one higher than the room floors (so water fills a room before it runs on) | `wardstone`; the inner room fitted | Rooms 1 and 3: a nest each (`stonegnawer`, `rustbound`); room 5 (inner): a store chest (`sea_inner`, holding a Sealed Jar when `hash01(rx, 317, rz, seed) < 0.5`); room 4: a store chest (`sea`) | **The way floods** (9.4) | the inner room's fitted stone |
| `mud_store` | Mud Store | 0 | cell 12, chance 0.5, salt 263, radius 30; origin `swamp`, ground above `SEA`; the first room's roof 10 under the ground; each next room 3 lower | 4 in a chain going down, each passage a stair of three steps | fitted stone throughout | A ring of four `wardstone` sunk in the mud at the origin with a one-wide shaft under it capped by a fitted stone at ground - 1, going down to room 0. Every room: 2 deep of `mud` on the floor and a nest (`bog_lurker`). Room 3: the deepest mud (3 deep), the Mahakaddam's site, a store chest (`mud`, always one Crystal Jar) | **Every room a nest** (9.4) | the fitted cap |
| `quarry_store` | Quarry Store | 0 | the `quarry` row's placement (salt 211; `structAt` of `quarry` gives the origin and its direction `d`), where `hash01(rx, 271, rz, seed) < 0.5`, the cut and rooms clear of the round of every village, ruin and floor, and giving way to a Quarry Store of an earlier region within 146, and only where the rock holds it (below); `long`, reach 72 (the cut runs from `a = 8` to `a = 39`, the two rooms lie beyond it to `a = 66`, all inside the quarry's 128-stride region width) | a cut 3 wide, 3 high and 32 long from the back face's middle cell (`a = 7, b = 0`, from `y + 1`) along `d`, then 2 rooms. The rooms' floor is `y + 1` or lower, so that the ground over every column of the two rooms' shells (`a` 40 to 64, `b` -5 to 5) stands at least to the roof's shell; the cut steps down to it one stride at a time from `a = 8`, each stride that steps a stride taller (4 high); no store where that needs more than `QUARRY_DROP` = 32, or where the ground over any stride of the cut is below its roof's shell. Crags ridges fall away behind a quarry's face, so this keeps about one quarry in four that would otherwise hold a store | the cut: `stone`, unlit; the rooms: `rough_block`; the housing room fitted | Room 0: a nest (`stonegnawer`, where the salt failed in the room's store) and three unfinished housings (a 3 x 3 x 2 of `rough_block` with one `wardstone` face); room 1 (housing room): a nest (`stonegnawer`) and a store chest (`quarry_inner`, a Sealed Jar when `hash01(rx, 272, rz, seed) < 0.34`) | **The dark cut** (9.4) | the housing room's fitted stone |
| `sand_store` | Sand Store | 0 | cell 16, chance 0.6, salt 277, radius 28; origin `desert`, level as a village's test; at least 64 from a `fire_ring` origin; the first room's roof 8 under the sand | 4 in a chain | `wardstone` | Every room filled with `sand` to height 3 of its 5; a 2 x 2 hole in the floor of room 0 down 4 strides into `deepstone`, where the burrowing kind came up into it (the sign that it was holed from below; nothing lives there now). Room 3: a store chest at floor level under the sand (`sand`) and a nest (`cinder_wisp`: the sand host's kind with no lasting shape, formed where the salt failed on the lees in this store) on the floor under the sand | **Dig it out** (9.4) | none: where it lies is the lock (5.3: the fire people know, and tell none of it until notch 3) |
| `air_store` | Hung Store | 2 | cell 20, chance 0.5, salt 283, radius 14 (the disc's 13 and a cell), `y` 150 (between the two layers); kept only where no island top (`skyColumn`) lies within 16 strides, tested on a 4-stride grid of 81 samples (island tops cover nearly half the columns of the islands, and no point lies 48 from one) | 2, 12 apart, on a disc of `riftstone` of radius 13 with `skyturf` on it, and two posts capped with crystal (as `cache2`) | `wardstone`; the inner room fitted | Outer room: a store chest (`air`); inner room: a store chest (`air_inner`: a Sealed Jar when `hash01(rx, 331, rz, seed) < 0.5`, a Wire Net when `hash01(rx, 337, rz, seed) < 0.34`) | **The long bridge** (9.4) | the inner room's fitted stone |
| `dungeon` (changed at `gen >= 3`) | Sealed Store | 0 | as now | as now (3 to 5) | as now; the room before the last is fitted stone throughout, its passage from the room before stopping at its fitted wall | The fitted room holds the Sealed Bench when `hash01(rx, 311, rz, seed) < 0.25`, else a store chest (`sealed`, a Sealed Jar when `hash01(rx, 313, rz, seed) < 0.34`); the last room's chest becomes a store chest (`store`); the Store Silahādak in room 0 (section 8; every version). With 3 rooms: room 0 the Silahādak, room 1 fitted, room 2 the chest | **A wall with no door** | the fitted room's stone |
| `cache1`, `cache2` | Vault, Island Store | 1, 2 | unchanged ground | | | Their chests' tables gain the Stone Staff and the Wire Net (section 4); the Vault Asikavak at every vault (section 8) | | |

Salts 257, 263, 277, 283 and the `hash01` arguments 271, 272, 311, 313, 317, 331, 337 are unused today (contract 3.2 rule 8 lists every salt and `hash01` argument in use) and none falls in another row's `salt` to `salt + 3`, the four values `place` draws from (a hash of a store's own choice must not reuse its row's `salt + 1`, which `place` spends on the origin's x).

The cross-row rules (`OLD_NEAR`, `apart`, `SPAWN_CLEAR`) apply to each new row as to the step 4 rows, and each asks `has(u, gen)`, so no row moves anything in a world of version 1 or 2.

### 9.4 Rules: set pieces

Each set piece is possible for one player and goes faster or safer with two, because it has two places or two kinds of work at once. None opens to two bodies standing together.

| Set piece | Store | What happens | One player | Two or more |
| --- | --- | --- | --- | --- |
| **A wall with no door** | Sealed Store | The fitted room; any older animal's or great remains loosens two cells, which set again after 60 s unless broken (once broken they are air for good); with no remains, a pick breaks the two pieces in about a minute (iron) while the nests come; inside, the bench or a chest with a jar, and the rooms round it thick with feeders (6.11: a store of great remains draws): while any player is inside the fitted room, the store's nests put out a creature every 4 s in place of 7 | Opens it, with remains or by digging, and fights through the faster nests | One opens and takes, one holds the passage; a Cutter (`k6b`) digs through in a fifth of the time with nobody spending remains |
| **The way floods** | Sunk Store | Breaking a roof cell of room 0 that has water above it lets the sea in. The stores job (offset 55) floods the store itself, not the fluid sim (whose budget of 7 a disturbance, `src/sim/fluids.ts`, never reaches past a few cells): once a second it fills the next room of the plan, in order, with `water` in every air cell of that room and of the passage to it, through `setBlock` and edits, so room 0 fills in the first second, room 1 in the next, and all six in six seconds; it stops when no opening to the sea is left (a block set in the hole stops it before the next room). A `brood_nest` with water in any of its six neighbours puts out nothing (a new test in `tickBlocks`) | Let it flood (safe, slow, swimming) or set a block in the hole at once and fight the two nests dry | One keeps the hole shut or opens it when the nests are near; a Cutter's Quick setting walls a flooded passage off |
| **Every room a nest** | Mud Store | Four nests, one a room, each putting out a Kaddam every 7 s while a player is within 18 (as nests do); the Mahakaddam rises in the last | Breaks them one by one, coming back to a room that refills | Two rooms at once; small feeders on the nest (`t4`) |
| **The dark cut** | Quarry Store | 32 strides of unlit cut; natural spawning works in the dark (`FEEDER_LIGHT`), so Silahādak and the cave kinds come up on its floor until a torch every 6 strides stops it; beyond it, a nest in each of the two rooms | Lights and fights by turns | One sets light and walls, one guards; Listen at the rock (`k3a`) finds the two nests and their Silahādak before the cut breaks into the rooms |
| **Dig it out** | Sand Store | The rooms are full of sand (shovel work); room 3's `cinder_wisp` nest lies under the sand beside the chest and puts out an Angār every 7 s while a player is within 18 (as nests do), so digging toward the chest is digging toward the nest, and the wisps throw embers at whoever digs | Digs in bursts between wisps, and breaks the nest when the sand is off it | One digs (a Cutter's shovel and Quick setting), one keeps the wisps off |
| **The long bridge** | Hung Store | 16 strides or more of open air from the nearest island; while a player stands on a block more than 16 strides from any island top, a `rift_ray` comes up within 32 strides every 20 s, at most 3 alive; a fall puts the player back on the last footing with a third of their strength gone (3.5, as now) | Builds in short runs between rays | One builds, one shoots or nets (the Wire Net brings a ray down onto the bridge); a crew of four lays it in a third of the time |

When the last nest of a store is broken, each player inside its rooms gets experience `40 + 30 * difficulty()` (the store is quiet: the crew's work, paid to each).

### 9.5 Rules: store chests

| Rule | Number | Reason |
| --- | --- | --- |
| Which | Every chest a version 3 store build makes (block `chest`, entity data `{ loot, per: 1, took: [], one: 1, s: null }`; a generator entity carries one string, so the build writes the loot as `+<table>` and the host reads it into this shape at the chest's first open, and `chestHeld` holds either form); every older chest keeps today's rule (rolled once for the crew) | So old worlds keep what they had |
| Opening | The first time a player opens it, a roll of its table with `sim.rnd` is made for that player alone, and in the same step the items go straight into that player's pack, with what does not fit sent to `mail` (contract 1.1 rule 3), and the player's id joins `took` (saved in the chunk through `touchEnt`), and the host is asked for a save (`requestSave`, as a summon asks for one, so both are committed within the second); the chest then opens as an empty chest any player may use for storage | Loot per player. The share and `took` are written in one step, so a crash, a killed process or a closed solo tab can never leave a player in `took` with a share that only lay on the ground as drops (drops are not saved, and `holdOwned` runs only on a clean shutdown or a solo quit to title) |
| One thing, once | The table's `always` jar or net (the `_jar` and `_net` variants) and the table's coins are rolled only for the first opener (`one: 1` is then cleared); later openers roll the table without them | A Sealed Jar is one clay jar (6.11) and lees is a weighed amount (1.6 Coin): neither is there again for the next person to open the lid. The small pieces are rolled for each opener as a creature's drops are for each striker |
| Again | A player in `took` gets nothing more from that chest, ever | Once each |
| Lees | The first opener's coins go into the pack. To burn them, a player carries them to a fire and uses its `great_fire` (6.2: +2 sand per 20 coins, -2 householders) | 5.3: a kill burns clean only in a hard fire; a torch is not one |
| Breaking it | A chest whose entity has `per` cannot be broken (`breakBlock` refuses it while `chestHeld` of `src/sim/stores.ts` holds, so the host answers the client's break with `rej`; `breakTime` is shared with the client, which has no chest entities) | So nobody can mine a store chest out of the way before the others have opened it, and its shares, `took` and `shared.stores[key].o` are never skipped |
| An absent player | Gets nothing: they must open it themselves | The share is for whoever goes in |
| The crew opened it | `shared.stores[key].o = 1` the first time anyone opens it (the `sandstore` ask, section 5) | |

The new loot tables (`src/data/loot.ts`; `[item, weight, min, max]`; Sealed Jar and Wire Net by the build's hashes above, as `always` rows of `_jar` and `_net` variants of each inner table, such as `sealed_jar`, `sea_inner_jar`, `quarry_inner_jar`, `air_inner_jar`, `air_inner_net`, `air_inner_jar_net`; the build writes the variant's name into the chest's `loot`). The `always` jar and net rows, and the coins, are rolled for the first opener only (One thing, once, above): a crew of four that opens a jar chest takes one jar, as a solo player does, so the loop's charges do not grow with the crew:

| Table | Rolls | Mod | Coins | Entries |
| --- | --- | --- | --- | --- |
| `store` | 4 to 6 | 0.5 | 20 to 60 | as `dungeon` |
| `sealed` | 3 to 4 | 0.6 | 30 to 80 | `lumenite` 4 (2 to 4), `pot_crystal` 3, `recall_stone` 2, `warden_bell` 2, `mana_crystal` 4 (2 to 5), `greater_salve` 2, iron and Hīrak gear 1 each |
| `sea` | 5 to 7 | 0.6 | 60 to 140 | `gold_bar` 5 (2 to 5), `lumenite` 4 (2 to 4), `cinder_bar` 3 (1 to 3), `pot_crystal` 2, `recall_stone` 2, `barbed_arrow` 4 (10 to 24), `greater_salve` 2, `cloud_bottle` 1, Hīrak gear 1 each |
| `sea_inner` | 3 to 4 | 0.7 | 80 to 160 | `lumenite` 4 (3 to 6), `pot_crystal` 3, `mana_crystal` 4 (3 to 6), `shadow_cloak` 0.6, `gale_emblem` 0.4 |
| `mud` | 3 to 5 | 0.4 | 20 to 50 | `bog_pearl` 5 (1 to 3), `salve` 4, `tonic` 3, `iron_bar` 4 (2 to 5), `lumenite` 2; always `pot_crystal` 1 |
| `quarry_inner` | 3 to 5 | 0.5 | 40 to 90 | `lumenite` 6 (3 to 6), `rough_block` 3 (4 to 8), `gold_bar` 3, `mana_crystal` 3 |
| `sand` | 3 to 5 | 0.5 | 80 to 200 | `cinder_bar` 4 (1 to 4), `ember_arrow` 4 (8 to 20), `greater_salve` 3, `glass` 3 (4 to 10), `ember_dust` 3 (2 to 5) |
| `air` | 5 to 7 | 0.7 | 80 to 200 | as `rift` |
| `air_inner` | 3 to 4 | 0.8 | 120 to 240 | `aether_bar` 4 (2 to 4), `prism_arrow` 3 (10 to 24), `shard` 4 (2 to 4), `duelists_sigil` 0.6, `gale_emblem` 0.6 |

### 9.6 Data

- `src/data/blocks.ts`: `fitted_stone` (hardness 120, power 2, pick, `drops: []`, `use: 'fitted'`, the seam texture painted in `src/render/textures.ts`), `loose_stone` (hardness 0.2, any tool, drops nothing, the same texture lighter).
- `src/data/stores.ts` (new): `STORE_SPECS: Record<'sea_store' | 'mud_store' | 'quarry_store' | 'sand_store' | 'air_store' | 'dungeon', StoreSpec>` with `{ rooms, shell, fittedRoom: number | null, nests: [room, mob][], fill: [room, block, height][], chests: [room, table][], elderRoom?: number }`.
- `src/world/gen/stores.ts` (new): `storeRooms`, `buildStore`, `storePlan(kind, rx, rz, seed, cl, gen)` (the rooms' boxes, for the host's checks, the flooding of a Sunk Store, the client's map and the Mud Store's elder site).
- `src/world/gen/structures.ts`: five rows with `since: 3` (`quarry_store` is `long`, takes `quarry`'s placement as `lamp_row` takes `cache1`'s) and the `gen >= 3` branch of `dungeon`'s build; and `GEN` 3 in `src/core/constants.ts`, in the same commit (0.5).
- `src/data/loot.ts`: the tables of 9.5.

### 9.7 State

| State | Whose | Field | Saved as | Old save becomes |
| --- | --- | --- | --- | --- |
| Fitted stones loosened, broken | the cells (shared) | blocks `loose_stone` (with entity `loose {until}`) and air, as edits | chunk edit records | none exist |
| A store chest's takers | the chest's cell | entity data `per`, `took`, `one` | chunk edit record (`touchEnt` on every open, in the step that fills the opener's pack) | old chests have no `per`: today's rule |
| A Sunk Store flooding | the store (shared) | `SharedState.stores[key].f?: number` (rooms flooded so far) | world record | none |
| Stores the crew has entered, and opened | shared | `SharedState.stores?: Record<storeKey, { r: number; o: 0 | 1 }>` (`r`: a bitmask of rooms entered; `storeKey` `<row>@<rx>,<rz>`) | world record | empty |

Bounded by the stores the crew has entered.

### 9.8 Wire

- `use` on a `fitted_stone` (`useBlock` case `fitted`): the host checks reach, the use credit, and that the held item is tagged `elder` or is great remains; loosening is a block change (`b`) to everyone in interest, as any edit. Breaking one is an ordinary break, timed by `breakTime` on both sides.
- A store chest's share: into the opener's pack (`st.inv`, as any pack change) with the coins, and `mail` for what does not fit; a toast naming the share.
- S2C `stores { l: [key, r, o][] }` on change and in `welcome` (a few dozen entries at most, 20 bytes each), for the map.
- Nothing about the plans travels: the client builds `storePlan` from the seed.
- What a raw client could try: a `use` on a fitted stone with no remains or with ordinary remains: refused; a second share: `took` holds its record id; breaking a fitted stone faster than `breakTime` allows: refused as any early break is (the host times breaks); breaking a store chest: refused by `breakBlock` while `per` is set.

### 9.9 Alone and together

Alone: every store opens to one player, with a key in hand or a minute of digging; each set piece has a way for one (9.4); the chest gives a solo player the small pieces, the jar and the lees. Together: the set pieces split into two places; each player's share of small pieces comes from the same chest, and the jar goes to one of them; a Cutter opens the fitted stone with no key at all; a crew that brings a Cutter, a Ranged player and a Crystal-worker clears a store in half the time of one that brings three swords. Nothing needs a second player.

### 9.10 The world

- Stands on 3.9 (the five proposed stores and their causes), 8.7 (sites for stores), 2.3 (a room closed by putting one piece back; no writing), 3.7 (the thirteen kinds of structure; the stores in play), 1.6 The old stonework and Breaking ground (a softer tool breaks any piece, slowly), 3.1 (nothing comes up in water), 3.5 (the islands: edges, laying the way a piece at a time), 5.3 (the fire people know where the sand stores lie; lees burned), 6.8 (remains loosen set matter), 6.11 (the jar behind a wall with no door; the bench sealed in a room, feeders thick round it), plan A.3 (the quarry's back face as the mouth; crossings show work over water).
- What it shows: how the first comers worked (stores everywhere, closed with a piece put back), what salt failing does, that a store draws, and that only peopls could work at that depth.
- Kept out: no door or key item (2.3, 3.7, 6.11); no writing, riddle or map in a store (plan G); no crumbled walls or rubble (3.1: nothing has fallen down; what is missing a person or the stone-eaters took); nothing done by several standing together.
- Names to be added (plain English, `kind: structure` or `block`, namer nobody: arrivals name what they find, and no born person goes into a sealed store, 5.2): `sea_store` **Sunk Store**, `mud_store` **Mud Store**, `quarry_store` **Quarry Store**, `sand_store` **Sand Store**, `air_store` **Hung Store**, `fitted_stone` **Fitted Stone** (and `loose_stone` the same name). These are also the codex headings of `site:<row>` and `block:fitted_stone` (0.9): `STRUCT_NAMES` in `src/data/codex.ts` gains the five rows, and `codexName` reads `block:<k>` as the block's name, so no codex heading needs a name of its own.

### 9.11 Text

File `docs/world/play/text/rpg-stores.json` (part 8):

| Surface | Keys | Lines | Voice | Limit |
| --- | --- | --- | --- | --- |
| `site.sight` | 5 new stores | 5 | sight | 160 |
| `codex.seen` | `site:sea_store`, `site:mud_store`, `site:quarry_store`, `site:sand_store`, `site:air_store`, `block:fitted_stone` (0.9) | 6 | note | 200 |
| `block.desc` | `fitted_stone`, `loose_stone` | 2 | note | 90 |
| `toast` | `fitted_weak` ("Only older animals' or great feeders' remains loosen it."), `fitted_loose` ("The stone gives."), `fitted_sets` ("The stone has set again."), `share` ("Your share: {items}."), `lees_taken` ("{n} coins of lees."), `jar_gone` ("The jar is gone. Someone opened this first."), `store_quiet` | 7 | label | 60 |
| `banner` | `flood` ("The sea is coming in.") | 1 | sight | 60 |

### 9.12 Windows

- The map's store tab (section 10) from `storePlan` and the `stores` mirror: `{ key, name, rooms: { x, z, w, d, entered: boolean, fitted: boolean }[], here: boolean }`.
- The chest window is unchanged; a store chest already taken shows its slots (storage).

### 9.13 Proof

| Test file | What it asserts |
| --- | --- |
| `fitted.test.ts` | A fitted stone takes a Mahatam Remains, a Spire Crystal and a `heartroot` alike and refuses `thorn`; it and the stone above turn loose; a pick breaks a loose stone at once; unbroken for 60 s it sets again; a chunk unloaded and loaded after `until` loads it set; an iron pick breaks a fitted stone in 30 s, a Jalit pick in 18 s, a Jalit pick with `k6b` in 3.6 s, and it drops nothing |
| `store-chest.test.ts` | Two players open a version 3 jar chest: each gets a separate roll of small pieces in the pack, only the first gets the Sealed Jar and the coins, `took` holds both ids, a second open by `a` gives nothing; a full pack sends the overflow to `mail`; the chest refuses to break while `per` is set; a host stopped without shutdown 1 s after the open loads with the share in the pack and the id in `took`; an old chest (no `per`) keeps today's single roll |
| `store-sets.test.ts` | A nest beside water puts out nothing; breaking a Sunk Store's roof cell under water fills room 0 within 1 s and room 1 within 2 s, all six within 6 s, and a block set in the hole before room 1 fills stops the flooding there; while a player is inside a Sealed Store's fitted room its nests put out every 4 s, and every 7 s once nobody is; on the long bridge a player 20 strides from any island top draws a ray within 20 s, never more than 3; the last nest broken pays each player inside `40 + 30d`, in a Quarry Store too, whose nests and chest lie 45 to 59 strides from its origin, and that chest's first open sets its `o` |
| `site-sea_store.test.ts`, `site-mud_store.test.ts`, `site-quarry_store.test.ts`, `site-sand_store.test.ts`, `site-air_store.test.ts`, `site-dungeon.test.ts` (version 3 cases) | Plan K.1 form, 300 origins over 8 seeds each: the origin's biome and depth tests hold; every room is inside its shell; every fitted room's shell is fitted stone on all six faces with nothing breakable in it; every room of the five new rows holds nothing inside but air, its fill and what the plan sets there (a fitted room's inside is cleared like any other, only its shell is kept from the passages); every chest and nest stands in its room; the Mud Store's cap and ring stand; the Quarry Store's cut starts at the back face's middle cell, is open stride by stride, steps one at most and comes down to the rooms' floor, and the ground stands to the shell's roof over every stride and every room (the Quarry Store needs about 28 seeds for its 300 origins); the Hung Store's origin has no island top within 48; no new row's cell is within the radius of a `village`, `ruin` or arena origin |
| `genversion.test.ts` (extended) | A fixture world of version 2 (`scripts/fixtures/server-v2/`, made by part 1 from a step 4 build) keeps every chunk's hash under the version 3 code; the same chunk under version 3 differs where a Sealed Store stands; version 1 as before |

Bot scenario `stores` (`scripts/scenarios/stores.ts`): Ada and Bea `locate` the nearest version 3 Sealed Store, dig down, find the fitted room; Ada uses a Mahatam Remains (cheat `give`) on it; both enter; Bea opens the fitted room's jar chest first and her `st.inv` gains the Sealed Jar, coins and small pieces; Ada opens it and gains small pieces only; restart: `took` holds both; a third bot opens the last room's chest and gets a share; Cleo, a Cutter with `k6b`, digs through a second store's fitted wall with a Jalit pick in under 10 s.

### 9.14 Cost

Generation: each new row is one more `structAt` per region in the generator workers (off the tick thread); the builds are a few thousand `w.set` calls per store, like `dungeon`'s. Server: the stores job (offset 55) tests each active player against the plans of stores within 64 strides (seed arithmetic) to mark rooms entered; nests beside water skip a tick. Flooding: a flooding Sunk Store writes one room's air cells a second (at most 405 cells and its passage), six seconds in all, once per store. Wire: `stores` a few times a session. Frame: nothing beyond the blocks.

---

## 10. The map, friends, marks and travel

### 10.1 What a player does

M opens the map. It is a chart drawn in the game's palette, not a picture of the ground (the UI direction), showing only the ground the crew has walked: every cell of 32 strides that any crew member has passed within 56 strides of. The rest is blank parchment going on for ever, since no text or art shows an edge to the ground (1.9, README rule 21). It has a tab for each realm the crew has entered (The Living Ground, The Hollow, The Islands) and, while someone is inside a store, a tab for that store drawn room by room as the crew enters them.

On it: the player's own arrow, each friend's head in their seat colour (in every realm, from the once-a-second `where`), pings, the player's bed and fall mark, each friend's near end (the bedroll they last laid a hand on) in their colour, every place whose cell the crew has walked (villages, ruins, altars, vaults, island stores, the step 4 traces, older animals' sites, greyed once killed), every gate the crew has raised, the stores the crew has entered, and once the sand-country people tell them, the Sand Stores (sand notch 3). Anyone can set a mark (eight plain kinds) that the whole crew sees, and remove one; the crew holds 32.

Travel goes only by what the world allows (1.6 The way; 3.4): the way to one's near end, and gates. The map's **Travel** button, on "Your bed", uses a Recall Stone from the pack (the stone is not held in hand for it): the player is loosened for a moment and the way takes them to the near end, the bedroll on the living ground they last laid a hand on. The stone is warm for 30 s afterwards (in play). It refuses in a fight, so it cannot skip one. Gates are walked through as now; the map shows where each stands and which realm its far mouth is in.

The near end moves to any bedroll a player lays a hand on, at any hour, whoever set it down (1.6 The near end; in play, `useBed`). So a crew makes its own fast travel: it sets a bedroll as a camp at a store it is working or at a great stone it holds night after night, each member lays a hand on it once, and from then on Travel takes each of them there from anywhere, in the hollow or on the islands too. The cost is the near end's: every fall now ends at the camp, a fall below means walking back from there, and a march that breaks the camp's bedroll sends every near end that was there back to the mouth of the road. A player who joins later walks to the camp once; the map shows them where it is, from their friends' near ends.

### 10.2 Rules

| Rule | Number | Reason |
| --- | --- | --- |
| A known cell | 32 x 32 strides (`cx = floor(x / 32)`), per realm | The UI direction's unit; a few kilobytes for a crew's months of walking |
| Discovery | Once a second (offset 35), for each active player, every cell whose centre lies within 56 strides of the player is known to the crew | What a way walked passes within sight of; 56 is about the near chunks a client has drawn |
| Shared | One set for the crew; a late arrival sees it all | 5.6: what the crew has, a late arrival comes into |
| What is drawn in a known cell | The country's colour from the climate (eight ground kinds: water, sand, grass, wood, cold, rock, mud, snow on the living ground; rock, fungus, crystal, water in the hollow; island top or open air on the islands) and the places of 10.1 whose origin lies in it | Derived from the seed and climate on the client (the hollow from its generator's cavern noise at a walking height: open cavern its country's kind, a pool under rock water, solid rock rock; the islands from `skyColumn`); nothing travels |
| Stores | Drawn only once entered (the `stores` mirror), each room filled as entered; the Sand Stores also once `notch:s.3` is set (every Sand Store within 1200 strides of each seen fire: a `fire_ring` origin whose cell is a known cell, 5.2) | A store is underground; nobody sees it from the road |
| Older animals' sites | Drawn once their codex `sight` step is open, greyed while in `shared.elders` | |
| Near ends | Each crew member's `p.bed` (the bedroll they last laid a hand on), from the roster's new `PlayerInfo.bed`; one's own from one's own `stats.bed`, since a lone player's roster entry is not sent again | A crew sees whose falls and travel end where, and finds a camp |
| Friends | From `where` (1 Hz, all online players, all realms, rounded `x, z`) and from snapshots within 160 strides (exact) | In play |
| Marks | At most 32 for the crew; each `{ id, by, dim, x, z, icon }` with icon 0..7 (point, house, danger, store, stone, gate, ore, path); any crew member sets or removes any mark; a 33rd removes the oldest first; a new mark takes the lowest id from 1 that no live mark holds, so ids are always 1..32 | A crew's marks; bounded, and ids never run out however long the server runs |
| Travel to the near end | Needs a `recall_stone` in the pack (anywhere in it) and the stone cold (`recallT <= 0`); then `recall(sim, p)` as the stone's use does today, to `p.bed` (the mouth if there is none) | 6.6: the stone loosens the bearer and the way takes them |
| The near end | Moves to a bedroll when a player uses it, at any hour, whoever placed it (in play); goes back to the mouth when that bedroll is broken (in play, `src/sim/travel.ts`) | 1.6 The near end: it moves to where the way's maker last lay down, and the game takes a hand laid on a bedroll for the lying down. There is one near end: the way comes out at one place |
| Not in a fight | Refused, for the map and for the stone used from the hand alike, while: the player struck or was struck by a creature in the last 10 s; or the player is in the `parts` of a live great feeder or the `hitBy` of a live older animal and struck it in the last 20 s; or a hostile creature within 12 strides has the player as its target | A rule of the game with no cause in the world (1.9): so travel cannot be used to skip a fight (the brief) |
| Gates | Shown with their realm and kind; travel through them is walking in, as now | 3.4: a gate to its far mouth |
| Nothing else | No travel to a friend, to a mark, or to any place but the player's own near end; a gate's far mouth matches its near frame stride for stride (3.1), so gates save no distance | 1.6: the way comes out only at its near end; no cause on the ground moves a body to another person |

### 10.3 Data

- `src/data/map.ts` (new): `CELL = 32`, `SEE_R = 56`, `MARKS_MAX = 32`, `MARK_ICONS` (eight keys), `GROUND_KIND: Record<biomeKey, 0..7>` per realm, the palette indices (from `src/ui/kit/palette.ts`).
- `src/sim/known.ts` (new): `KnownSet` (per realm, a `Map<regionKey, Uint8Array(32)>` of 16 x 16 cells per region of 512 strides), `mark(p)`, `toWire()`, `fromWire()`, `seenFires(seed, cl, gen)` (the `fire_ring` origins in known cells, 5.2, used by host and client alike); `Marks` (add, remove, oldest out, lowest free id).
- `src/client/rpg.ts` (part 1's file; part 9 edits none of it): holds the client's instance of `KnownSet` and the marks, gates, stores and elders mirrors, with their `welcome` and message handlers, all written by part 1. The `known` handler calls `KnownSet.add(d, cells)` and `welcome` calls `KnownSet.fromWire(...)`: `KnownSet` is the class of `src/sim/known.ts`, which part 1 creates with those methods as stubs that store nothing and part 9 fills, so the mirror works once part 9 lands without touching `rpg.ts`.

### 10.4 State

| State | Whose | Field | Saved as | Old save becomes |
| --- | --- | --- | --- | --- |
| Known cells | shared | `SharedState.known?: [Record<string, string>, Record<string, string>, Record<string, string>]` (key `"rx,rz"` of a 512-stride region) (base64 of each region's 32 bytes, by realm) | world record | empty: the map starts blank and fills as the crew walks (and at once around every player on their first second) |
| Marks | shared | `SharedState.marks?: { id: number; by: string; d: number; x: number; z: number; i: number }[]` (ids 1..32, the lowest free one given to a new mark) | world record | empty |
| The near end | each player | `p.bed` (in play), now also sent to the crew as `PlayerInfo.bed` | as now | as now |
| The Recall Stone's warmth | each player | `recallT` (in play) | as now | as now |
| Last fight | each player | `SimPlayer.fightT` (not saved: a restart ends every fight) | | |

Size: a crew that has walked 4 by 4 kilometres of the living ground knows about 15,600 cells in 64 regions: 64 x 44 characters, under 3 kB a realm.

### 10.5 Wire

- `welcome` gains `known` (the three realms' regions, as saved; a few kilobytes at most), `marks`, `gates` (`[kind, dim, x, y, z][]` from `shared.gates`), `stores`, `elders`.
- The roster's `PlayerInfo` gains `bed: [x, y, z] | null` (the near end), sent when it changes (a hand on a bedroll, a bedroll broken): 12 bytes to 8 sockets, a few times a day.
- S2C `known { d, c: number[] }` (pairs of cell coordinates), the cells first known in that second, broadcast. A player sprinting 8 strides a second meets a new row of cells about every 4 s, about 5 cells: with 8 players walking apart, 2 messages a second of about 40 bytes: 80 B/s out of the server to each client at the most.
- S2C `marks { l }` (the whole list, at most 32 x 30 bytes) on change, and in the step a setter's seat changes (they leave, are parked or come back, and seats are given again), so no mirror credits a mark to whoever holds a seat its setter gave up; S2C `gates { l }` on change.
- C2S `mark { d, x, z, i }` (`d` 0..2, `|x|, |z| <= 500000`, `i` 0..7) and `unmark { id }` (`id` 1..32): a new `RATE` bucket `mark`, 2 a second, burst 4; `CHECKS` entries; the host checks the player is seated.
- C2S `travel {}`: a new `RATE` bucket `travel`, 1 a second, burst 2; the host checks active, alive, a stone in the pack, cold, not in a fight (10.2), then `recall`, which goes through `goHome` and `sendTp(load: true)`, `ready`, `arrive` and the position check as today.
- What a raw client could try: travel with no stone, warm, or in a fight: refused with a toast that gives the reason (`travel` carries no `seq`, so there is no `rej` to send); travel to anywhere but the near end: the message names no place; a mark with a forged `by`: the host writes `by` from the sender; a flood of marks: the bucket and the 32 cap.

### 10.6 Alone and together

Alone, the map is a solo player's own record of where they have been, the bed, the fall mark and their marks; travel to the near end works the same, and a solo player sets a camp bedroll at a far store or stone to reach it again in a second. `where` is not sent with one player seated, and nothing needs it. Together, the map is the crew's: what one walks, all see; marks say "store here", "danger", "ore"; friends' heads show where everyone is in every realm, so a crew splitting across a held stone's four roads or two stores can see itself; and the friends' near ends show the crew's camp, so a crew that holds the same far stone night after night travels to it from wherever each member spent the day.

### 10.7 The world

- Stands on 1.9 (wayfinding belongs to the game: the compass and the fall mark have no cause and are never explained, and a map is of the same order), 1.6 The way (the near end is where the arrival last lay down on the living ground; the stone; a fall), 6.6 (the Recall Stone), 3.1 (the three places match spot for spot), 3.4 and 3.5 (gates and what crossing costs), plan G (no map is found in the world, no writing), README rule 21 (no edge).
- What it shows: only what the crew has walked (2.7: the crew's own telling has witnesses).
- Kept out: no map item; no edge; travel only by the way, to its one near end, and by gates.
- Names to be added (plain English, `kind: label`): `ui:map` **Map**, `ui:travel` **Travel**, `ui:your_bed` **Your bed**, the eight mark kinds (`mark:point` Mark, `mark:house` House, `mark:danger` Danger, `mark:store` Store, `mark:stone` Stone, `mark:gate` Gate, `mark:ore` Ore, `mark:path` Way).

### 10.8 Text

File `docs/world/play/text/rpg-map.json` (part 9), all `label`:

| Surface | Keys | Lines | Limit |
| --- | --- | --- | --- |
| `map.ui` | `title`, `travel`, `bed`, `fall`, `known_none` ("Nothing walked here yet."), `cooling` ("Recall Stone cooling, {s} seconds left"), `no_stone` ("No Recall Stone in the pack."), `fight` ("Not in a fight."), `no_crossing` ("Walk into a gate to cross."), `mark_add`, `mark_remove`, `killed` ("Killed"), `near_end` ("{name}'s bed") | 13 | 40 |
| `mark.name` | 8 | 8 | 12 |

### 10.9 Windows

`src/ui/models/map.ts`: `mapModel(view: MapInput): MapModel` where `MapInput` is the seed, `gen`, the climate, the known mirror, `where`, the roster, the snapshot's players, pings, `stats.bed`, `stats.deathAt`, marks, gates, stores, elders, flags, the tab and scale, the pack and the stone's `recallT` (for `travel`). The view (`openMap(root, host)`, `src/ui/mapView.ts`) gets a `MapHost` from the game: `model(tab, scale)`, and `mark`, `unmark` and `travel`, which send those messages, and `opened` and `closed`, which free the pointer for the chart while the map is open and take it back after.

```ts
interface MapModel {
  tabs: { key: 0 | 1 | 2 | string; name: string }[]; tab: 0 | 1 | 2 | string;
  scale: 8 | 4 | 2;                                   // strides to the unit
  centre: { x: number; z: number };
  cells(x0: number, z0: number, x1: number, z1: number): { cx: number; cz: number; kind: number }[];  // lazily, known only
  sub(cx: number, cz: number, work: boolean): Uint8Array | null;    // a known cell's 4 by 4 kinds at 8 strides; null until worked out, which `work` asks for
  me: { x: number; z: number; yaw: number } | null;
  friends: { seat: number; name: string; x: number; z: number; exact: boolean }[];
  pings: { seat: number; x: number; z: number; age: number }[];
  places: { id: string; kind: string; name: string; icon: string; x: number; z: number; killed: boolean }[];
  marks: { id: number; icon: number; x: number; z: number; by: number | null }[];   // by: seat, null if that player is not online
  gates: { kind: 1 | 2; x: number; z: number; far: string }[];
  store: { rooms: { x: number; z: number; w: number; d: number; entered: boolean; fitted: boolean }[] } | null;
  bed: { x: number; z: number } | null; fall: { x: number; z: number } | null;
  nearEnds: { seat: number; name: string; x: number; z: number; mine: boolean }[];   // every crew member's near end, from PlayerInfo.bed
  travel: { can: boolean; cooling: number; why: string | null };
}
```

The chart is drawn into a canvas once when opened and then a strip at a time (at most 4 ms of a frame), one climate sample per 8 strides, cached per known cell; the places' origins are found the same way, a strip of a row's cells at a time out of the same 4 ms, kept per region, so a cell a friend makes known costs a look through what was found and nothing of the generator; so an open map does not drop frames and a closed one costs nothing.

### 10.10 Proof

| Test file | What it asserts |
| --- | --- |
| `known.test.ts` | A player at (100, 70, 100) makes known every cell whose centre is within 56; a second player 1,000 strides off adds theirs; save and load round trip; an old world without `known` loads empty; `welcome` carries it; the `known` message carries only new cells and is batched once a second; the map's places over 36 known regions are worked out over many calls, come to the same list as at one go, and a cell newly known in a known region is listed again in under 4 ms |
| `marks.test.ts` | Add, remove by another player, the 33rd drops the oldest and takes the freed id, 10,000 adds and removes never give an id above 32, `by` written by the host, validation of every field (`unmark.id` 33 refused); a setter parked is told as 0 in that step, a newcomer given the seat is never named, and the setter back is told at the new seat |
| `travel.test.ts` | `travel` with a stone in slot 20 sends the player to the bed and warms the stone 30 s; after `b` lays a hand on a bedroll `a` placed 900 strides off, `b`'s `travel` from the hollow takes `b` there and `a`'s roster shows `b`'s near end there; when that bedroll is broken, `b`'s near end is the mouth; a second within 30 s refused; refused with no stone; refused 5 s after striking a creature; refused while a hostile within 12 targets the player; from the hollow it goes through `goHome` to the living ground; the stone used from the hand is refused by the same fight rule |

Bot scenario `map` (`scripts/scenarios/map.ts`): Ada and Bea walk 300 strides apart; each bot's known mirror equals `/shared`'s; Ada sets a mark and Bea's mirror has it; Bea removes it; a third bot joins late and gets the known cells and marks in `welcome`; Ada strikes a creature and her `travel` is refused; 15 s later it takes her to her bed; Bea places a bedroll 300 strides off and both lay a hand on it, then walk home; both `travel` and arrive at the camp; Ada's map model lists both near ends there; restart keeps the known cells and the near ends.

### 10.11 Cost

Server: discovery once a second, about 25 cells tested per active player, a bit set; the `known` message at most twice a second. Wire: welcome a few kilobytes more; `known` under 80 B/s; marks and gates rare. Frame: nothing while the map is closed; while open, the chart in strips under 4 ms a frame.

---

## 11. Holding a great stone: the loop after the last kill

### 11.1 What a player does

After the last kill nothing ends (`chapter:7` After the Last). All eight kinds are in packs and every forge, gate and chest of remains draws (4.10). From `boss:8`, a pack comes for the crew's stores at every dusk on which no great stone is held (4.10 proposed, 8.1). And a crew that stands well enough with the householders (notch 4, the last and hardest: 5.6) has a householder who will do what none has done in any telling: go to a great stone and sit at it.

A day goes like this. By day a player asks a housed townsperson to sit at a stone tonight, choosing one of the altars of the living ground whose animal the crew has killed. In the evening, before dusk, the townsperson is there, seated with a hand on the stone, and before dusk a player lays great remains on the stone, as strong as that stone's animal or stronger, and stronger still if that animal has been left to grow: Vanahar Remains hold the woodland stone while its animal is hunted, Nihān Remains hold any stone against everything (4.10). The stone is held: through the night, within its reach (112 strides for the woodland stone, 240 for the eighth), every feeder of a host the charge is stronger than will not come in. But a held stone draws feeders as far as its edge (4.10): packs come up the four roads to it and stand off at the edge, waiting for the hand to tire. The householder's hand tires faster for every feeder pressing the edge, and for anything that reaches them. The crew's work is at the edge: thin the packs at each road so the hand lasts to first light, and keep off whatever the charge does not turn, which goes straight for the hand on the stone.

At first light, if the hand has lasted, the night was held. Each player who fought there is paid in experience, more for a farther stone, the householders' standing rises, the sand-country people's falls, and the spent charge lies in the stone: carrion of the strongest thing ever boiled. A player can take it (a Spent Charge, which draws while carried, and which is the best quench a bench takes: two settings drawn and the better kept, with no hazard, section 3) or leave it, and at the next dusk a stone left spent draws worse.

The animals the crew stops hunting grow, a step each round of the moon (4.10: the animal that lies at a stone grows if nobody kills it, packs fall in behind it, and its ground closes to lesser things). A grown animal has outgrown the remains the crew keeps of its kind: a stone of its kind holds only with a charge stronger by the steps it has grown (2.4: the strongest of a kind grew past the kills in store, and a charge made from a lesser kill did not turn it). Near its stones the country goes quiet, its host and every weaker one coming up less, so the crew earns less lees there; and when the crew baits it at last it is harder to kill and gives no more for it. So letting a kind grow buys quiet and costs the crew the cheap nights at that kind's stones, until it is killed again.

So the loop is remains into nights and nights into what only they give. A crew holds near stones cheaply and far stones dearly and is paid more for the far ones, several at once when it has the householders and the bodies, and keeps a server going for months, because every night it does not hold, a pack comes, every round it does not hunt, the stones it holds cheaply ask for more, and the best settings of its gear come only from held nights.

Alone, a player holds the woodland stone with one householder and Vanahar Remains (the Vanahar Likeness from a ruin, or a bait made, gives six to nine pieces), two roads of packs and a small reach: one night's work for one body.

### 11.2 Rules

**The stones that can be held.** The altars of the living ground whose `boss:n` is set: `altar1`, `altar2`, `altar3`, `altar5`, `altar7`, `altar8`. The hollow's and the islands' stones (`altar4`, `altar6`) cannot be held: there is no first light there, so nobody can hold and live (5.4); they were never held (2.3).

| Stone | Reach (strides) | Reason |
| --- | --- | --- |
| `altar1` | 112 | Half the 224 between stones of this kind (4.10, 2.3, 3.7: stones stand as far apart as their charge reached) |
| `altar2` | 144 | half 288 |
| `altar3` | 176 | half 352 |
| `altar5` | 192 | half 384 |
| `altar7` | 208 | half 416 |
| `altar8` | 240 | half 480 |

**The sitter** (5.6, 4.10):

| Rule | Number | Reason |
| --- | --- | --- |
| Who | A housed townsperson, not the Deserter; one per stone; one stone per townsperson a night | Holding is one person's work (rule 7); the Deserter holds badly (5.5) and is no householder |
| Asked | By day, before the evening (clock 0.02 to 0.40), at their shop window, with `notch:h.4` set: "Sit at a great stone tonight", choosing among the nearest altar of each holdable kind within 1000 strides of the townsperson's bed | 5.6: the last opening; householders walk by day and sit at dusk |
| In the evening | Clock 0.40: the sitter's body (their `n_*` creature) stands seated beside the altar (`sit: n`); their own hearth at home is not held that night | They hold wherever they stop (5.2); they are seated before dusk so that the charge, and so the holding, is settled before the dusk raid or the dusk pack is judged |
| Not charged by dusk | At dusk (the clock's pass of 0.50), before anything else in that tick, a sitter whose stone holds no charge goes home; nothing is lost | |
| Their body | Life 250, armour 10 (the townsfolk's), no healing in the night; struck by any creature that reaches it | Born people die when killed (5.1) |
| Who moves the body | From dusk to first light `Stones` owns the sitter's body: `NpcSim` skips a townsperson named in `night.sit` (no putting back home, no wandering) | |
| Far from everyone | While the stone's chunk is not a ready sim chunk the sitter has no body and cannot be struck; the hand drains by the pending counts alone | Nothing unwatched is simulated (contract 1.1 rule 4) |
| Killed | Gone: their bed empties, `npc:<key>` is deleted, flag `gone:<key>.<day>`; no townsperson of that trade moves in for 8 days; householder standing -150 (the hub event `sitterLost`, section 6.3) | 5.2: a hearth gone dark is told at every hearth on the road |

**The charge.**

| Rule | Number | Reason |
| --- | --- | --- |
| Laid | A player uses the altar in the evening, from clock 0.40 until dusk (refused from the tick in which the clock passes 0.50 to the next evening, so the window is closed before the dusk roll and the dusk pack read `night.held`), with the sitter there, holding great remains of strength `k >= min(8, n + g)`, `g` the growth of kind `n` (below) (`heartroot` 1, `scorched_core` 2, `warden_sigil` 3, `queen_spore` 4, `storm_plume` 5, `prism_heart` 6, `eclipse_ember` 7, `cairn_heart` 8) or a Sealed Jar (`k` 6); one item is used | 4.10: lesser great lees does the same against lesser things; a stone of a stronger host needs a charge as strong. 2.4: a strongest that has grown past the kills in store is not turned by a charge made from a lesser kill |
| Already held | `Stones.charge` refuses with `stone.ui:already_held` when `night.held` already holds that altar's cell, unless the new `k` is greater, in which case the new item is used, `k` is replaced, and every player within the reach is told the new charge; a second charge sent in the same step is judged against the first | One stone takes one charge a night; a stronger one laid on top is the only change worth an item, and a weaker one never lowers it |
| Held | From the charge to first light (0.98): the stone is held, with charge `k`, and turns (below) from the charge on. The roads, the packs and the hand run through the night only, 0.52 to 0.98 (552 s), as night spawning does: between the charge and 0.52 nothing comes up the roads and the hand does not fall | A night is what is held (4.10); a charge laid in the evening costs the sitter nothing before dark |
| Bait | No bait may be laid at a held altar (`trySummon` refuses) | 2.3: bait is taken only at a stone nobody drives |
| Where charges come from | The first kill of each of the eight pays every striker its great remains, as now (`share`). From the second kill on (`boss:n` already set when it dies), its great-remains row (the item listed in `GREAT_REMAINS`) is rolled once for the kill and the pieces are dealt one at a time to the strikers in order of harm done, going round (Vanahar's 6 to 9 `heartroot` among four strikers: two each, the two who did most harm a third; Nihān's one `cairn_heart`: to the striker who did most harm). Every other row of the drop table is still rolled for each striker | A great feeder is one body, and its remains are so many pieces (4.1). Rolled for each striker, a crew of eight would take eight charges from a kill that holds one stone one night, and the loop's cost would vanish for a large crew; dealt out, one kill buys the same nights for any crew. First kills stay generous because the Guide's forges, benches and gates each want a piece |

**The night.**

| Rule | Number | Reason |
| --- | --- | --- |
| Turned | Every hostile feeder of host rank `<= k` (not `air`, not an event wave) is turned at the reach (section 2.4); no such feeder spawns inside the reach | 4.10: it holds that housing's reach for one night |
| The four roads | Four points on the edge at bearings `b0 + 90 * i`, `b0 = 360 * hash01(n, 301, day, seedHash)` | A held stone draws from every side; four places a crew can split across |
| Active roads | `min(4, 1 + p)`, `p` the players within the reach (at least 1) | Alone, two roads; three players, all four |
| A pack | Every 24 s at each active road: `1 + floor((p - 1) / 2)` feeders, drawn from the night spawn table of the road point's country (hostile, `night` or `any`, `surface`, with growth's weights, below), with the deep kind's rules on the dark night | About 46 feeders a night for each player, at any crew size |
| Pending | A pack at a road with no player within 64 strides stays a count (at most 12 a road), with no bodies; when a player comes within 64, the count comes up as bodies 2 to 6 strides outside the edge; one whose place there is open water does not come up and leaves the count, as nothing spawns on water | Creatures beyond a player's sim radius are not simulated; the count keeps the pressure real; a road over the sea would otherwise press on the hand all night with nothing any crew could put down |
| Pressing | `P` = the pending counts of all roads + the feeders within 16 strides outside the edge | What waits for the hand to tire (6.8 Turned) |
| The hand | `H` starts at 100 and falls each second of the night (0.52 to 0.98) by `0.08 + 0.01 * n + 0.02 * P + 0.5 * c`, `c` the creatures within 3 strides of the sitter | With nothing pressing a lone night at `altar1` ends with 50 left; with 5 pressing on average it ends near 0; the far stones cost the hand more (6.5: far ground dearly) |
| Dark | `H` at 0: the stone goes dark at once; the sitter stands and walks home (their body is taken away, unharmed); every feeder at the edge stops being turned; the night is lost: no pay; householder standing -20 (the hub event `stoneDark`, section 6.3) | They hold or they leave (5.2) |
| What the charge does not turn | Feeders of rank `> k` and `air` feeders come in and go for the sitter (a new target kind: `Mob.ts`, the sitter body) or players, whichever is nearer | Someone stands between the animals and the hand (5.7) |
| Held | `H > 0` at 0.98: the night is held | |
| No sleep | While a stone is held tonight nobody can rest (`useBed` refuses with `toast:no_rest_held`), and `tickSleep` never jumps the night | The night is the crew's work at the edge (11.1); a jumped night would pay without being held |

**First light of a held night.**

| Rule | Number | Reason |
| --- | --- | --- |
| Pay, each player | Within the reach at first light, or killed 5 or more of the draw that night (counted in `night.held[i].kills` by record id, saved with the night): experience `200 + 150 * n`, `n` the stone's kind: `altar1` 350, `altar2` 500, `altar3` 650, `altar5` 950, `altar7` 1250, `altar8` 1400. A player in memory is paid at once; a player who earned it and is not in memory at first light (logged off, or the server restarted) is paid through `shared.owed[id]` (contract 1.1 rule 3). No coins | Paid to each (0.2). By the stone, never the charge: a far stone has the larger reach, the farther roads and the faster-draining hand, and is paid for them (4.10: far ground dearly), while a strong charge at a near stone pays only what the near stone pays. Every stone pays more than a won dusk raid (`40 + 30 * 8 = 280` at `difficulty()` 8). No coins: nothing at a stone pays lees; the night's kills pay their own (1.6 Coin) |
| Standing | Householders +40; sand-country people -30 (the hub event `stoneHeld`, once for each stone held, section 6.3) | 5.6: a great stone held is the worst a crew does by the sand country |
| The spent charge | One Spent Charge (`spent_charge`) lies in the altar; the next player to use the altar with an empty hand takes it; it is in the drawing state while carried (section 2) | 4.10: the charge is spent at dawn; a spent stone is carrion |
| Left | If nobody takes it by the next dusk and the stone is not held again (no charge laid on it that evening): at dusk it is gone; householders -10 (the hub event `spentLeft`, section 6.3); after `boss:8`, that dusk's pack is half again as large (the raid goal x1.5) | A stone held once has to be held again or left worse than it was found (4.10) |
| The sitter | Goes home; may be asked again the same day | |

**Grown animals** (4.10: a host left alone gathers again):

| Rule | Number | Reason |
| --- | --- | --- |
| Growth | At each dark night after `boss:n`: if no great feeder `n` was killed in the 8 days before (`day - killed >= 8`), `g` rises by 1 (at most 4); a kind with no record yet (a world saved before growth) counts from its first dark night | A round of the moon; 4.10: the animal grows if nobody kills it. Holding its stones does not stop it: a held stone turns lesser things and kills nothing |
| Reset | A kill of great feeder `n` sets `g` to 0 | Hunting keeps the host broken |
| Its stones ask for more | While `g > 0`, a stone of kind `n` takes only a charge `k >= min(8, n + g)` (The charge, above): at `g = 2` the woodland stone needs Kankāl's remains, not Vanahar's | 2.4: the strongest grew past the kills in store, and a charge made from a lesser kill did not turn it; this is how the first comers' stones went dark. The crew's stock of that kind's remains no longer holds that kind's stones until it kills again |
| Its ground closes | Within the reach of every altar of kind `n`, natural spawning (and the road packs of a stone held there) of host `n`'s kinds and of every host of lower rank has its weight multiplied by `1 - 0.2 g` (at `g = 4`, a fifth); natural spawning draws over the weights before the quiet, so the share the quiet takes comes up as nothing, not as another kind, and such a kind comes up a fifth as often at `g = 4`; a road pack keeps its count, so there the quiet changes only which kinds fill it | 4.10: packs fall in behind it and its ground closes to lesser things; a crew that stops hunting a kind gets that kind's old quiet back in time and loses its lees: the feeders that do not come up pay no coin |
| A grown animal | Baited while `g > 0`: life x`(1 + 0.25 g)`, harm x`(1 + 0.1 g)`, experience x`(1 + 0.25 g)`; its drops as at `g = 0` | Harder, and no richer: 4.10 says neglect loses lees, so a grown animal pays no more remains for the extra fight |
| Shown | The bar shows `g` as up to four marks beside the name; the codex subject `ground:grown` (step `seen`, 0.9) opens the first time any kind grows; the sit list (11.9) shows each stone's least charge | No adjective is put on the name of one of the eight (L.8) |

**After `boss:8`, the dusk pack** (4.10 proposed, 8.1): at dusk (the tick in which the clock passes 0.50, the one dusk of the units table), if `boss:8` is set and no stone is held tonight, a `raid` begins at once (in place of the dusk roll), on the dark night as well (with the deep kind, as section 7). Holding any one stone of any kind keeps it off. The order inside that tick is fixed: `EventSim.tick`'s dusk branch calls `duskPack()` (`src/sim/stones.ts`), which first sends home every sitter whose stone holds no charge and closes the charge window, then answers whether `boss:8` is set and `night.held` is empty; only then is the raid started or not. A stone charged in the evening is therefore always counted, and a charge sent at dusk or after is refused and does not count. As with today's dusk roll, nothing is judged while one of the eight is up (`!mobs.boss()`): no pack comes that dusk.

### 11.3 Data

- `src/data/stones.ts` (new): `REACH = {1: 112, 2: 144, 3: 176, 5: 192, 7: 208, 8: 240}`, `CHARGE = {heartroot: 1, scorched_core: 2, warden_sigil: 3, queen_spore: 4, storm_plume: 5, prism_heart: 6, eclipse_ember: 7, cairn_heart: 8, lees_jar: 6}`, `ROAD_EVERY = 24`, `PENDING_MAX = 12`, `HAND = { start: 100, base: 0.08, perN: 0.01, perPress: 0.02, perNear: 0.5 }`, `PAY = { base: 200, perN: 150 }` (experience only), `DRAW_KILLS = 5`, `GROW_MAX = 4`, `GROW_QUIET = 0.2` (the weight lost per step near the kind's altars), `SITTER_GONE_DAYS = 8`.
- `src/data/items.ts`: `spent_charge` Spent Charge (stack 1, rarity 6, no `old` tag since it is not a find; listed in `GREAT_REMAINS` so it draws while carried, section 2), added by part 1 with no source so that part 4's quench can use it. `cairn_heart` gets its first use.
- `src/sim/stones.ts` (new): `Stones` with `ask(npc, n, x, z)`, `evening()` (at the clock's pass of 0.40: the sitters seated), `duskPack(): boolean` (in the dusk tick, called from `EventSim.tick`'s dusk branch before anything else is judged: unheld sitters home, the charge window closed, spent charges left judged with `spentLeft`, then true when `boss:8` is set and no stone is held), `charge(p, altarCell, item)` (refused outside 0.40 to dusk), `second()` (offset 40: roads, pending, bodies, pressing, the hand, first light), `growth()` (at the dark night), `quietMul(realm, x, z, host): number` (growth's spawn weight, read by `trySpawn`), `dealGreat(realm, m): boolean` (the dealing of great remains from a second kill, called from `share` at the hook part 1 places). `shared.stones[n].killed` is written by part 1's line in the death path of one of the eight (13).

### 11.4 State

| State | Whose | Field | Saved as | Old save becomes |
| --- | --- | --- | --- | --- |
| Tonight's sitters and held stones | shared | `SharedState.night.sit?: { npc: string; n: number; x: number; y: number; z: number }[]`, `SharedState.night.held: { n, x, y, z, k, H, npc, roads: number[], pending: number[], start: number, kills: Record<recordId, number>, pack?: number, out?: number[] }[]` (`kills`: each player's kills of the draw that night; `pack`: the last pack index added to the counts; `out`: the draw bodies standing, by road) | world record (a restart mid-night keeps the night: the sitter's body is placed again, pending counts, the last pack and kills kept, the draw bodies `out` added back to their roads' counts, bodies made again when players come) | absent: none |
| A spent charge in an altar | shared | `SharedState.spent?: { n, x, y, z, day }[]` | world record | none |
| Growth by kind | shared | `SharedState.stones?: Record<n, { g: number; held: number; killed: number }>` (`held`, `killed`: the day last held, the day last killed, written on every kill of great feeder `n`, which `fresh` (5.2) also reads) | world record | absent: `g` 0, `held` and `killed` 0; for a world with `boss:n` set, growth starts counting from the first dark night after load |
| A townsperson lost | shared | flag `gone:<key>.<day>`; `npc:<key>` deleted | flags | |
| Codex | shared | flags `cx:ground:held.seen`, `cx:ground:grown.seen` (0.9) | flags | |

### 11.5 Wire

- S2C `held { l: [n, x, z, k, H, npcIndex, b0, pending0..3][] }`, broadcast once a second while any stone is held (to everyone: the HUD strip and the map), and in `welcome`; about 40 bytes a stone: 40 to 120 B/s to each client on a held night.
- S2C `stones { l: [n, g][] }` on change and in `welcome` (a few times a day, 6 entries).
- C2S `sit { npc, n, x, z }`, with a `CHECKS` entry: `npc` the townsperson's index in `NPCS`, 0..7, `n` one of 1, 2, 3, 5, 7, 8, `|x|, |z| <= 500000`; `RATE` bucket `talk`. The host checks: by day; `notch:h.4`; a shop window open on that townsperson (housed, not the Deserter, not already sitting tonight); `boss:n` set; an altar of kind `n` at the position the seed gives near `(x, z)` (`locate` from the seed, within 16 strides of the given point), within 1000 strides of the townsperson's bed; no other sitter at that altar tonight.
- The charge: `use` on the altar (`useBlock` case `altar`): with great remains or a Sealed Jar in hand, in the evening (from clock 0.40 until the dusk tick, which is refused), the sitter present, `k >= min(8, n + g)`, the altar not already held at that `k` or more; else today's bait rule.
- Taking a spent charge: `use` on the altar with an empty hand.
- What a raw client could try: a sit ask in the evening or by night, without the notch, for an altar the seed does not have there, or one too far: refused; a charge out of the window, too weak, or no stronger than the one laid: refused; pay: computed on the host from who was within reach and `kills`.

### 11.6 Alone and together

Alone: one player, one householder (notch 4 is the crew's, so a solo player has earned it alone), Vanahar Remains, `altar1`: 112 strides of reach, two active roads 158 strides apart, about 46 feeders in a night, a hand that lasts if the player keeps the pressing under about 5. A solo player who loses the hand loses one remains and gets a raid after `boss:8`; they try again the next night.

Together: each player adds an active road (up to four) and half a feeder to each pack, so each player has about the same work and the crew covers the roads: one road each with four players, the Melee at the sitter's side (At the sitter), the Ranged on the fliers, the Crystal-worker on the plated kinds, the Totem bearer's Draw off on the packs at a road. Eight players hold two stones in one night (two sitters, two charges), and both quiet the dusk. Pay is per player; the charges are not: a repeat kill of a great feeder deals its remains among the strikers (11.2), so a crew of eight needs as many kills a night as a crew of one. Nothing needs a second player.

### 11.7 The world

- Stands on 4.10 ("Living there afterwards": the charge, the cost, one person holds, a held stone draws to its edge and the crew fights there, spent at dawn, a spent stone is carrion, lesser lees for lesser stones, a host left alone gathers again, the dusk pack), 8.6 (after the end), 8.1 (`boss:8`), 5.2 and 5.6 (the householder who will sit; lit means held; first light), 6.5 and 6.12 (great remains pay for everything and charge a great stone), 6.11 (the sealed jar), 2.3 (the first comers never held all stones at once; bait only at a stone nobody drives), 5.4 (no holding where there is no first light), 1.6 After the last, rule 7 (others standing by add nothing to the holding), plan F.2.
- What it shows: the state in which the first comers held the country (4.10), at a cost.
- Kept out: no text says a kill lit a stone or that the stones are lit; only born and sand mouths say "lit" (plan C.1 row 5, `textlint.mjs`); no arrival holds; no holding made stronger by a crowd; no stone held past dawn; nothing ends (no victory screen).
- Names to be added: `item:spent_charge` **Spent Charge** (plain English, namer nobody: what is left in a stone at first light); `ui:sit` **Sit at a great stone tonight** (label); `ui:hand` **Hand** (the strip's label: the householder's hand, 5.2); `ui:roads` **Roads**. Two codex headings (kind `codex`, plain, namer nobody, 0.9): `ground:held` **A Held Stone**, and `ground:grown` **Gathering Again** (4.10: a host left alone gathers again; no adjective is put on one of the eight, L.8).

### 11.8 Text

File `docs/world/play/text/rpg-stones.json` (part 10):

| Surface | Keys | Lines | Voice | Limit |
| --- | --- | --- | --- | --- |
| `folk.sit` | 7 townsfolk: asked (yes), at dusk at the stone, at first light held, when the hand gives out | 28 | born (they may say "lit") | 120 |
| `stone.ui` | `ask`, `choose` ("{stone}, {n} strides"), `least` ("Takes {item} or stronger"), `charge` ("Lay great remains on the stone."), `too_weak`, `already_held` ("It holds a charge as strong already."), `no_sitter`, `held_title` ("{stone}, held until dawn"), `hand` ("{sitter}'s hand: {hand} of 100"), `roads` ("Waiting on the roads: {n}", the pending counts of the four roads together), `road_here` ("You stand on the {dir} road", `{dir}` a `hud:compass` word, shown only while the player is within 64 of a road's point), `dark` ("The stone has gone dark."), `held` ("Held."), `spent` ("A spent charge lies in the stone.") | 14 | label | 48 |
| `banner` | `held_dawn`, `stone_dark`, `dusk_pack` | 3 | sight | 60 |
| `item.desc` | `spent_charge` | 1 | note | 90 |
| `codex.seen` | `ground:held`, `ground:grown` (0.9; no slots) | 2 | note | 200 |
| `toast` | `sitter_lost` ("{name} is dead."), `night_paid`; `no_rest_held` (limit 90) | 3 | label | 60 |

### 11.9 Windows

- The HUD shows each held stone as a strip in the right column under the event box, drawn as the tracker is: `{ stone: string; hand: number; roads: { bearing: number; pending: number; here: boolean }[]; sitter: string }` (`src/ui/models/hud.ts`), at most two strips (DIRECTION H3: two bars). A strip's lines are `stripLines` in `src/ui/models/stones.ts`, each a whole `stone.ui` line: the title, the hand, what waits on the roads, and the road the player stands on, if any.
- The shop window gains "Sit at a great stone tonight" with a list `{ n, name, distance, least: string }[]` (`least`: the weakest great remains that holds it tonight, from `g`) (`src/ui/models/shop.ts`).
- The map draws a held stone's reach as a ring and its four roads with their pending counts.
- The journal's Asked tab shows, while a stone is held, a row above the Asked list, "Tonight: {stone}, {sitter}". It is not a row of the list (which is part 6's `AskedRow[]`, from `src/ui/models/asks.ts`): it is the journal model's own field `tonight: { stone: string; sitter: string }[]` (one entry for each stone held, at most two drawn), declared and drawn by part 1 in the journal model of `src/ui/codexView.ts` and filled by `stonesTonight(m: RpgMirror)` in `src/ui/models/stones.ts` (part 10). So parts 6 and 10 fill separate fields and neither edits the other's file.

### 11.10 Proof

| Test file | What it asserts |
| --- | --- |
| `stones-sit.test.ts` | Every refusal of the sit ask (also one sent at 0.41); at 0.40 the sitter stands at the altar; not charged by dusk they go home in the dusk tick; their home guest bed's ward does not hold that night |
| `stones-hold.test.ts` | A `heartroot` laid at `altar1` holds it; a `heartroot` at `altar3` is refused; with `g = 2` for kind 1 a `heartroot` at `altar1` is refused and a `warden_sigil` holds it; a second charge at a held altar is refused if weaker or equal and replaces `k` if stronger, also when both come in one step; a thornling inside 112 at night is turned; no thornling spawns inside; with one player two roads, with three four; packs every 24 s of the sizes of 11.2; a road with no player within 64 counts pending to 12 and makes bodies when a player comes; a road whose ground outside the edge is open water loses its count when a player comes and makes no body; the hand with `P = 0` alone at `altar1` ends the night at 50.3; the hand does not fall between a charge at 0.45 and 0.52; with 10 pressing it goes dark after 345 s of night, the sitter walks home, the feeders come in, and householder standing falls 20; a `moonspawn` (rank 7) walks in against `k = 1` and strikes the sitter; a bed used on a held night is refused, the night is not jumped and nothing is paid |
| `stones-dawn.test.ts` | At first light each player within the reach of `altar1` is paid 350 experience and no coins, at `altar8` 1400, whatever the charge; a player 300 strides off who killed 5 of the draw is paid; a player who killed 5 and logged off before dawn is paid through `shared.owed` on joining; a restart at 0.8 keeps `kills` and the pay, and a host stopped at 0.9795 pays the night when it comes up again, its first stones step falling past 0.98; standing h +40, s -30; a Spent Charge in the altar, taken by an empty-handed use; not taken, at the next dusk it is gone and h -10 |
| `stones-grow.test.ts` | With `boss:2` set and no kill, `g` rises at each dark night to 4, also through held nights of kind 2; within the reach of an `altar2` with `g = 4`, spawn attempts of sand-host and woodland kinds succeed a fifth as often (counted over 6,000 ticks with a fixed `rnd`), and outside it as usual; a summoned Maruhar with `g = 2` has life 1.5 times, harm 1.2 times and its usual drops; a kill of Maruhar resets `g`; a second kill of Vanahar by four players deals its 6 to 9 `heartroot` round them in order of harm, and a second kill of Nihān gives one `cairn_heart` to the striker who did most harm, while a first kill pays each striker |
| `stones-dusk.test.ts` | With `boss:8` and no stone held, a raid begins in the dusk tick (the clock's pass of 0.50) every night; with one stone charged at 0.45, none; a charge sent in the dusk tick or at 0.55 is refused, the sitter has gone home, and the raid begins; with a spent stone left, the raid's goal is 1.5 times; with one of the eight up at dusk, no raid |
| `stones-sitter.test.ts` | A sitter killed: h -150, `npc:<key>` gone, the bed empty, no townsperson of that trade for 8 days, then one moves in |

Bot scenario `loop` (`scripts/scenarios/loop.ts`): four bots; flags `boss:1` .. `boss:8`; standing to notch 4 (cheat); the smith housed; by day Ada asks the smith to sit at the nearest `altar1`; at 0.40 the sitter stands there (`/mobs`); Bea lays `heartroot` before dusk; `held` mirrors show `H` falling; each bot goes to a road (50 strides inside the edge, within 64 of the road point); `cmd time` to first light; each bot is paid 350 experience; `/shared` shows the spent charge; Cleo takes it and her `stats.ps` shows drawing; the next dusk the four hold again and no raid starts; a restart in the middle of the night keeps the held stone. Bot scenario `loop1`: one bot holds `altar1` alone through a night with the hand above 0 at first light, walking between its two roads every 14 s and putting down what comes up with the `kill` cheat.

### 11.11 Cost

Server: the stones job once a second (offset 40): per held stone, the four roads' packs (a spawn every 24 s), the pressing count over the realm's creatures within reach + 16 (at most 320 distance tests), the hand; the turned test and the spawn block read a list of at most a few held stones. Under 0.1 ms. Wire: `held` 40 B/s a stone on a held night; `stones` rare. Frame: the strip and the map ring.

---

## 12. How the systems meet

### 12.1 What opens when

| When | What opens |
| --- | --- |
| First night | Kinds of harm and matter (2): the first grey and gold numbers; the Tama's loosening touch; Mahatam at ruins with a nest (8); the map fills as the crew walks (10); standing begins with every purchase (6) |
| Level 2 | The first point of practice (1) |
| A townsperson housed | Householders +40, sand -20 (6); with `boss:1`, their hearth turns feeders at night (2.4) |
| `boss:1` | Raids at dusk, more with stores near beds (7); Mahakantak in the oldest stands (8); householder notch 1 likely (first kill and a householder: +120) (6); the turned rule begins at homes (2.4) |
| Level 4 to 8 | Row 2 and 3 of a first tree (1) |
| `boss:2` | The Maruhar Bench (3); the Heavy Harness can drop (4); marches at dawn, and they carry off what draws from chests near the crew's beds and break its bedrolls (7); the Deserter moves in and asks (5); Jalit arrows burn (2) |
| About the second or third kill | Householder notch 2: asks (5); row 4 of a first tree (1) |
| Any time from the first nights | The stores: a fitted stone breaks to any pick in half a minute, and an older animal's remains (Mahatam, the Store Silahādak) or, from `boss:1`, any great remains loosens it at once (9) |
| `boss:3`, the turn | The first gate; gates draw; nights away go unsupplied; the hollow's spore; the vault's Vault Asikavak and Stone Staff (7, 2, 8, 4) |
| `boss:4` | The Guhamāt Bench, the Sealed Bench's equal (3); hollow kinds near hollow gates (7); householder notch 3 likely (6) |
| `boss:5` | The island gate; rays near island gates; Mahajat and the Rim Vihanga; the Wire Net in island stores; the Long Pike can drop (7, 8, 4) |
| `boss:6` | Island kinds near island gates; the Spire Sakal; the Ratan Bench (7, 8, 3) |
| `boss:7` | A raid can fall on the dark night (7); the Kuranga Bench (3) |
| `boss:8` | A pack every dusk unless a stone is held; a repeat kill of a great feeder deals its remains among the strikers (11; from each kind's second kill, any time before this too) |
| `boss:n` and a round of the moon with no kill of that kind | That kind grows: its stones ask a stronger charge, its ground goes quiet (11) |
| Householder notch 4 (1500; usually after the eight) | A householder will sit at a great stone: holding, pay by the stone, Spent Charges and the best quench (11, 3) |
| Sand notches 1 to 5 (any time a crew burns and carries fuel) | Marches pass by; trade at a fire; the Sand Stores on the map; walkers by day; their telling (6, 9, 10) |
| Every round of the moon | Gear settles in chests near the wood (3); older animals of the second sort killed a round ago are back, while the first sort, once killed, is gone for good (8); unhunted kinds grow (11) |

### 12.2 The rules that join them

| Systems | The rule that joins them |
| --- | --- |
| Trees and kinds of harm | Loosening is Crystal-work's job and the reason for Melee's Follow through (+15% a rank on loosened, downed, pinned or gripped creatures); Wing shot and the Wire Net down fliers for melee; Cut a body adds to the tool rule; Pitch makes kills burned (no coin, sand standing), but never an older animal's own remains; Carry the draw widens the draw every carrier of raw remains has, the same items the drawing state and quenches are made of, and makes the Melee the body older animals and the eight choose |
| Trees and states | Overdrive (Crystal-work) adds overdriven-arm steps; Brace and At the sitter cut harm before states apply; Pin and In the jaws are creature states; the Stone Staff doubles loosening |
| Upgrading and old things | Old things never rework, settle or carry a modifier; the Sealed Bench is a found bench, used where it stands; the Spent Charge, the loop's product, is the strongest quench (two draws, the better kept, no hazard); older animals' remains are a quench with half the hazard |
| Upgrading and the turn | A bench with workings left counts as two draw sources: it raises the dusk raid chance near beds (7) more than a forge; a march breaks it; pulling one down raises the sand people (6) |
| Standing, asks and the map | Householder notch 2 opens asks; each ask pays standing; a Desik bounty points at one of the five surface older animals' sites on the map; sand notch 3 puts the Sand Stores (around the seen fires, which are the fires in the crew's known cells) on the map and only then lets the Deserter's `sandstore` ask name one |
| Standing and harm | A burned kill: sand +2, householders -1; lees burned at a fire, from a kill or a store chest, moves both; fuel left at a fire raises the sand side and is a dealing at a fire for the householders |
| Older animals, keys and stores | Each older animal puts one raw remains in the pack of each player who struck it; any such remains, or any great remains, is a key that loosens a fitted stone at once; without one, a pick breaks it slowly, and a Cutter's Through dressed stone fast; the Silahādak's Dressed Plate lies in the same Sealed Store as the fitted room it opens; the Mud Store holds its own Mahakaddam |
| Stores and asks | `rust` asks for a worked piece of the Deep grade or above that the tinker does not sell (a trinket of rarity 2 or more, such as the store tables give); `sandstore` for a Sand Store's chest, once the fire people have told where it lies; `nest` and `breed` for nests |
| The turn and everything after | From the first dusk raids (`boss:1`, or two townsfolk housed: the raid's own condition, 7.2), every forge of remains, bench and chest of great remains near beds raises the dusk raid's chance, and a gate frame does too once the crew has one; from `boss:3`, a gate frame also thickens night spawning within 48 strides of it, and a night away from the living ground costs householder standing and the homes' wards; far kinds come up near gates (4, 5, 6); after `boss:7` raids on the dark night; after `boss:8` the dusk pack, kept off only by a held stone (11), which costs sand standing and great remains every night; a march at dawn carries off the great remains a crew keeps in chests near its beds: the turn's draw rule and the loop's dusk rule are one rule (stores draw), which holding answers |
| Holding and standing | Notch 4 (householders) opens the sitter; each held night +40 h and -30 s (`stoneHeld`); a stone gone dark -20 h (`stoneDark`); a sitter killed -150 h (`sitterLost`); a stone left spent -10 h (`spentLeft`): section 11 sends the four hub events and section 6's `MOVE` table holds their numbers |
| Holding and older animals and the eight | Charges are great remains, from kills of the eight, dealt out among the strikers from a kind's second kill on, so a crew's charges grow with its kills and not its numbers; a kind not killed for a round grows, and its stones then take only a stronger charge, so the loop keeps the crew hunting every kind it holds; the jar, one to a chest, is a charge with no kill |

### 12.3 A worked dungeon: a crew of four, then one player alone

The store: a version 3 Sealed Store with four rooms (room 0 with a `stonegnawer` nest and the Store Silahādak; room 1 empty; room 2 the fitted room, holding by its hash a chest with a Sealed Jar; room 3 with a `rustbound` nest and the store chest). The world: `boss:1` and `boss:2` set, so `difficulty()` is 2. The Silahādak at `difficulty()` 2 has life `850 x 1.30 = 1105` (its base life of 8.2) and harm `18 x 1.24 = 22` a touch before armour (its charge 1.0x, its burrow 1.3x).

**The crew of four** (each about level 13, Jalit gear, `dmgMult` about 1.2 for each one's style):

| Player | Tree | Weapon and harm against the Silahādak (stone, plate 20) |
| --- | --- | --- |
| Ada | Melee (`m1` 3, `m2` 3, `m3a`, `m4` 3) | Jalit sword 18: `18 x 1.2 x 0.6 = 13`, minus 10 plate: 3 a blow; loosened (no plate): `13 x 1.45 = 19` a blow, 2.3 a second |
| Bea | Crystal-work (`c1` 3, `c2` 3, `c3b`, `c5` 1) | Jalit staff 19: `19 x 1.2 x 1.5 = 34`, minus `20 x 0.5 x 0.5 = 5`: 29 a throw; leaves it loosened `(2 + 4.5) x 0.5 = 3.25 s` (an older animal takes half without `c6b`); 9 arm a throw at -24% is 7 |
| Cleo | Cutting (`k1` 3, `k3a`, `k4` 2, `k2` 2) | Jalit pick 10: `10 x 1.2 x 1.5 x 1.5 x 1.3 = 35`, minus 10: 25; loosened 35; 1.8 a second |
| Dev | Ranged (`r1` 3, `r2` 3, `r3a`) | Jalit bow 15 + Jalit arrow 9: `24 x 1.2 x 0.6 = 17`, minus 10: 7; loosened 17, and 21 from a steady stance (`r3a`); 1.5 a second |

1. **Finding it.** The crew digs a stair at the place `locate('dungeon')` gives (`wardstone` breaks to a stone pick). 24 strides above the rooms, Cleo sneaks with her pick and Listen at the rock marks the Silahādak and room 0's nest below and to the north, so the stair is turned to come into room 1, away from both.
2. **Coming down.** The stair breaks into room 1, which is empty; the grinding fx of the Silahādak carries from room 0.
3. **Room 0.** `n = 4`: the Silahādak's life becomes `1105 x 2.8 = 3094`, its harm `22 x 1.3 = 29`. Ada carries Thorn with Carry the draw, so every stonegnawer the nest and the walls put out goes for her, and at each of the Silahādak's target choices (every 4 s, 8.2) it takes her with chance 0.8; otherwise it turns on whoever did it the most harm in the last 4 s, which is Cleo, who backs off behind Ada until the next choice. Bea throws: it is loosened nearly all the time (a throw every 0.45 s, 3.25 s each). While loosened the crew does about `19 x 2.3 + 29 x 2.2 x 0.5 (arm) + 35 x 1.8 + 21 x 1.5 = 44 + 32 + 63 + 32 = 171` a second: `3094 / 171`, about 18 s of loosened fighting, 26 s with the two `summon`s of gnawers out of the walls at each quarter (Dev shoots them; each is a 28-life stonegnawer hardened to 36). Ada, at armour 10 with Brace, takes about `29 x 0.76 - 5 = 17` a touch, every 1 s, and her healing and a salve hold.
4. **Paid, each of the four**: 240 experience, 50 to 90 coins, one Dressed Plate, 4 to 8 Stone Scale, 4 to 8 coal, 1 to 2 Hīrak, put straight into that player's pack.
5. **Room 2, the fitted wall.** Cleo uses her Dressed Plate on the fitted stone; it and the one above give. (With no remains to spare, her Jalit pick would take 18 s a piece, 36 s for the doorway, with the nests at 7 s while nobody is inside yet.) While anyone is inside the fitted room, the nests put out every 4 s: Ada and Dev hold the passage from room 0 (its nest still stands) while Bea and Cleo go in. Bea opens the fitted room's chest first (table `sealed_jar`: 3 to 4 rolls of small pieces for each opener, and for the first opener alone 30 to 80 coins and the Sealed Jar): the jar and the coins go into her pack with her share. Cleo opens it next and gets her own share of small pieces. Cleo broke the two loose stones at once with her pick, so the doorway is air and stays open (9.2); Ada and Dev change places with them and take their shares. The nests run at 4 s only while someone is inside the fitted room (9.4), so the change is made quickly.
6. **The nests.** Cleo breaks room 0's nest (`brood_nest`, hardness 5, power 2, with Along the joint 3); sand +5. Room 3's rustbound nest falls to Ada and Cleo; sand +5. Each of the four inside the store gets `40 + 30 x 2 = 100` experience: the store is quiet.
7. **The chest.** Ada opens it first and takes its 20 to 60 coins with her roll of `store` (4 to 6 rolls); the other three each get their own roll of small pieces.

About 4 minutes. Each player leaves with about 340 experience, 50 to 90 coins from the older animal (Bea 30 to 80 more from the fitted room's chest, Ada 20 to 60 more from the last), a Dressed Plate (three left, since Cleo used hers), two shares of small pieces (the fitted room's and the last room's), and one Sealed Jar for the crew, in Bea's pack: one night at a great stone of tier 6 or lower. The jar is the same one a lone player would find.

**One player alone** (Ada, the same gear, `n = 1`):

1. Finding: no Listen at the rock; she follows the grinding fx (heard within 24 strides) and `locate`.
2. Room 0: the Silahādak has 1105 life and harm 22 (`22 x 0.76 - 5 = 12` against her after Brace and armour). With her sword it takes 3 a blow: `1105 / (3 x 2.3) = 160 s`, too long. She switches to her Jalit pick: `10 x 1.2 x 2.25 = 27`, minus 10: 17 a blow at 1.8 a second, 31 a second: `1105 / 31`, about 36 s, 55 s with the gnawers it calls. The lesson of the older animal is the tool rule. She is paid the same 240, coins, and a Dressed Plate.
3. Room 2: her Dressed Plate opens the fitted wall; she breaks room 0's nest first (it would put out every 4 s while she is inside the fitted room), then opens the fitted room's chest: one `sealed_jar` share, with its jar and its coins.
4. Room 3's nest, the quiet (100), and one share of the chest, with its coins.

About 8 minutes: twice the crew's, with one share of small pieces where the crew took four, every coin of both chests, the same one jar, and every part done.

### 12.4 The budgets, all systems together

| Budget | Today (measured, contract 4) | Step 5 adds, at 8 players on a busy night | After |
| --- | --- | --- | --- |
| Server step, mean (target 5 ms) | 1.22 to 1.39 ms (p50) | Hit math and states under 0.05 ms; turned tests 0.02 ms; the six once-a-second jobs, each under 0.1 ms on its own tick; two held stones' roads and hand 0.1 ms; older animals and walkers are a handful of creatures more | under 1.6 ms |
| Server step, p99 (target 10 ms) | 2.78 ms | the heaviest single job on its tick (the elder job or the stores job, which floods a Sunk Store one room a second) about 0.1 ms; a dusk scan of draw sources once a day about 0.3 ms | about 3.2 ms |
| Client frame (60 fps at view 12; the perf sum may rise at most 1.0 ms) | sum 6.4 to 6.6 ms | creature state tints and floater colours per creature view: under 0.05 ms; the map only while open, in 4 ms strips on otherwise idle frames, and not during the scripted perf flight | under 0.1 ms on the perf flight |
| Down per client (typical 15 to 18 kB/s, worst 50 to 62) | | `ms` 160 B/s in a fight; an older animal's extension 700 B/s while one is in sight; `held` 80 B/s on a night with two stones; `known` 80 B/s; `stats.ps` (sent only when a state starts, stops or changes stacks), `standing`, `asks`, `marks`, `stores`, `elders`, `PlayerInfo.bed` under 50 B/s together | typical +0.3 kB/s, worst +1.1 kB/s |
| Join (`welcome`) | flags 10 to 20 kB late in a world | `known` up to a few kB a realm, marks 1 kB, asks 0.3 kB, gates, stores, elders, held, stones under 2 kB | +5 to +10 kB once per join |
| Save (world.json rewritten each commit) | | standing, asks, elders, stores, known (a few kB), marks, night, stones, fire entries: about 10 kB at most | +10 kB a commit |
| Memory (soak target under 600 MB) | peaks 181 to 237 MB | known sets a few kB, per-player `Uint8Array(40)` ranks, creature state arrays of the pool (320 x 7 floats) | negligible |

---

## 13. Build order

Ten parts, each sized for one session of one builder. The rule that lets parts run side by side: **part 1 places every hook call** in the shared files (`src/sim/mobs.ts`, `actions.ts`, `player.ts`, `projectiles.ts`, `spawn.ts`, `events.ts`, `blocks.ts`, `boss.ts`, `loot.ts`, `invops.ts`, `stats.ts`, `rules.ts`, `body.ts`, `movement.ts`, `realm.ts`, `fires.ts`, `npcs.ts`, `sim.ts`, `src/net/*`, `src/client/entities.ts`, `src/client/rpg.ts`, `src/ui/hud.ts`, `src/ui/windows.ts`, `src/ui/codexView.ts`, `src/game.ts`, `src/core/text.ts`, `src/data/codex.ts`, `docs/world/play/surfaces.mjs`, `docs/world/play/textlint.mjs`), each calling a named function in a new file that part 1 creates as an empty stub (`src/sim/skills.ts` `skillMult(...)` returning 1, `src/sim/stones.ts` `turnedBy(...)` returning 0, and so on), and an event hub `sim.hub.emit(name, ...args)` for standing, asks and codex to listen to. Later parts write only the bodies of their own files, their own data files, their own tests and their own text file, so their worktrees do not touch the same lines. Each part ends with `npm run check`, `npm test` and its scenarios. A part that adds a draw from `sim.rnd` (parts 2, 3, 4, 7, 8 and 10, with the draws 0.5 names) runs the golden check in its worktree and confirms that only its own draws moved it, but commits no baseline; the baseline is recorded again once after each group is merged, in the merge, so that parts built side by side never edit `scripts/golden/baseline.json` (one run at a time on this machine).

**What part 1 writes in files several parts touch.** Beside the hook lines, part 1 writes, so that no two parts built side by side edit the same lines:

- **The wire, whole.** Every shape of 0.7 in `src/net/protocol.ts` (the message types, `InvWire.sk`, `.sl`, `.sb`, `PlayerInfo.sk`, `PlayerInfo.bed`, `BoxWire` kind `bench`, window mode `bench`, the `welcome` fields, `hurt.k`, `stats.ps` with end ticks), every `CHECKS` entry in `src/net/validate.ts` (`give.a` 0..9, `sit.npc` 0..7, `unmark.id` 1..32), every `RATE` bucket, the codec cases, the `bench` branches of `boxOf`, `ViewBox`, `assignBox`, `opBox` and `sameCell` in `src/net/invsync.ts`, and a host handler for each new C2S message that calls a stub in the owning part's file (`markMsg`, `unmarkMsg` and `travelMsg` in `src/sim/known.ts`; `sitMsg` in `src/sim/stones.ts`; `walkMsg` in `src/sim/standing.ts`). Each stub refuses with the text id `toast:rpg_later` until its part fills it. In `src/net/interest.ts`: the interest radius `BOSS_R` for creatures whose def has `boss` or `elder`, and the one `ms` sent to a connection when a creature with a nonzero state mask enters its known set (2.7); in `src/net/hostsnap.ts`, the extension written when `m.boss || m.es`.
- **The client's split of the eight and older animals** (8.2, Its bar): `EntityStore.boss()` returning only defs with `boss` and a new `EntityStore.elder()` in `src/client/entities.ts`; the elder bar's call in `src/ui/hud.ts` (filled by part 7's model); `src/game.ts`'s altar prompt and `setMood` reading `boss()` alone.
- **The ops.** In `src/sim/invops.ts`, the cases `learn`, `letgo`, `keep`, `work` and `give`, each one line calling `skillOp` (`src/sim/skills.ts`), `workOp` (`src/sim/bench.ts`) or, for `give`, `giveOp` (`src/sim/asks.ts`, part 6) when `a` is 0..7 and `fireOp` (`src/sim/standing.ts`, part 5) when `a` is 8 or 9, so that the two parts that fill `give` never edit one file; and the new `OpCtx` fields `secretRnd` (host only), `asks` (on the host, the live `shared.asks`) and `paid` (on the host, sets the ask met at once), 3.5 and 5.5.
- **The shared rules.** In `src/sim/rules.ts`: calls to `rateMul`, `breakMul` and `harvestUp` of `src/sim/skills.ts` (stubs returning 1, 1 and 0) in `attackRate`, `breakTime` and `canHarvest`; the `bench` branch of `accepts` and `refusal`, calling `benchAccepts` and `benchRefusal` of `src/sim/bench.ts`; and `goods()` splitting a row's `flag` on `+`.
- **The other shared sim files.** In `src/sim/loot.ts` `share`: the hub events `paid` (player, def) and `burnedKill`; the `burned` test that skips coins and `remains` drops not tagged `elder` (reading `states.burnedKill(m)`, a stub returning false, and filtering the drop rows through `burnedRows(rows)` of `src/sim/states.ts`, which part 1 writes whole, as machinery); the older animal's share put into the pack with the overflow to `mail`, never spawned at the body (8.2 Pay); the call `dealGreat(realm, m)` of `src/sim/stones.ts` before the great-remains row is rolled (a stub returning false, so every striker is paid as now until part 10); and, in the death path of one of the eight, the line that writes `shared.stones[n].killed` to today, which `fresh` (5.2) and growth (11.2) read. In `src/sim/fires.ts`: the `walk` mode, calling `walkTick` of `src/sim/standing.ts`. In `src/sim/npcs.ts`: the skip of a townsperson named in `night.sit`. In `src/sim/events.ts`: the dusk roll reading `drawSources()` of `src/sim/turn.ts` and `duskPack()` of `src/sim/stones.ts` (stubs returning 0 and false), and the `wave` helper split out of `EventSim.tick`. In `src/sim/boss.ts`: `runAttack` declared as a stub with `ElderState` and `AttackRunner` (the eight keep their inline attacks until part 7 moves them), the call `grown(n)` of `src/sim/stones.ts` in `setN` (a stub returning 0); in `trySummon` (`src/sim/actions.ts`), where bait is laid, the call `baitRefused(cell)` (a stub returning false). In `src/sim/player.ts` `recall`: the call `inFight(p)` of `src/sim/known.ts` (a stub returning false).
- **The old things' hooks** (4.3), each a call into `src/sim/old.ts`, whose stubs leave play as it is: in `onItem` (`src/sim/actions.ts`), the cases `use: 'net'` and `use: 'jar'` calling `oldUse(sim, p, item)` (stub: refuses with `toast:rpg_later`); in `maxSpeed` (`src/sim/rules.ts`, read by `src/sim/movement.ts`) and where the client sets `Body`'s `moveMult` and its new `canSprint` (`src/game.ts`; `Body` holds no stats), `oldGait(stats)` (stub: sprint allowed, multiplier 1); in the client's hurt knock (`knockBody` in `src/sim/body.ts`, called from `src/game.ts`, where `p.vy = 5` was set) and the host's movement check of a rise after a blow (`knockLifts` in `src/sim/player.ts`, read by `src/sim/movement.ts`), `oldPlanted(stats)` (stub: false); in `PlayerStats.recompute` (`src/sim/stats.ts`), where set pieces are counted, `oldSet(inv, counts)` (stub: nothing); in `states.apply`, `oldLoose(p)` (stub: 1). And window mode `bench` in `revalidate` (`src/sim/actions.ts`: the bench block still at the cell and within reach) and `Realm.closeViewers` (`src/sim/realm.ts`), written whole, since the box kind is machinery.
- **The windows several systems fill.** `src/ui/models/hud.ts`, `src/ui/models/shop.ts` and the journal model in `src/ui/codexView.ts` (with its `tonight` field beside the `asked` list, 11.9), with every field of this design declared, each filled by one call into the owning part's own model file (`models/states.ts`, `models/asks.ts`, `models/standing.ts`, `models/elders.ts`, `models/stones.ts`), which part 1 creates returning empty values. In `src/ui/windows.ts` (class `Windows`): the pack's two new tabs, States and Practice, calling `drawStates` (`src/ui/statesView.ts`) and `drawSkills` (`src/ui/skillsView.ts`); window mode `bench` (opening, its four slots, the call to `drawRework` in `src/ui/reworkView.ts`); `itemTip` as one call `drawTip(tipModel(...))` (`src/ui/tipView.ts`, `src/ui/models/tip.ts`), with today's tooltip moved into those two files unchanged; and the M key opening the map through `openMap` (`src/ui/mapView.ts`). In `src/ui/hud.ts`: the elder bar, the held-stone strips, the state frames, and the marks of `listenMarks` and Spotter (`src/client/skillsight.ts`). Part 1 creates every view and model file named here as a stub, so each later part fills only its own.
- **The hooks of the parts' own rules in shared files** (added after part 1's first check found them missing; every function named is a neutral stub in the owning part's file). Hub events: `eventEnd` (kind, won) from `EventSim.end`, `gateShut` (player, kind) from `collapseGate`, `bareUse` (player, use, x, y, z) from `useBlock` for an empty hand on an altar or a `brood_nest`, `storeOpened` (player, x, y, z), sent by part 8's `storeChest` at a store chest's first open, `fireStruck` (player, camp) from `MobSim.wound`. Part 2 (`src/sim/states.ts`): `sporeHit` in `hurtPlayer`, and in `ProjSim` where a creature's shot (`Proj.of`, the shooter's key) harms a player; `healStops`, passed by `tickPlayer` to `PlayerStats.tick`, which then heals nothing; `drank` in `consume` with the arm before; `torchWound` in `onItem` for a `torch` (the client sends `item` for a torch used while sneaking when its `ps` shows spore); `armMul` in `fire`'s arm cost; `sleptStates`, with part 3's `dawnPoints`, where `nightCheck` (`src/sim/player.ts`) jumps the night or wakes a sleeper at first light; `turnedGoal` in `MobSim.tick` for a hostile creature; `beastNotes(key)` (`src/ui/models/states.ts`) drawn in Known under a creature's steps once its kill is open. Part 3 (`src/sim/skills.ts`): `carryReach` and `carryNear` (read by part 2's `drawFirst` and `nearAdd`); `minionBait` in `aim` and `minionTouched` in the touch loop, with `Mob.tm` and `Mob.fed` declared; `placeCost` through `ActHost.useMul`; `dawnPoints`. Part 4 (`src/sim/old.ts`): `oldProjEnd(realm, proj, how)` when a player's projectile ends. Part 5 (`src/sim/standing.ts`): `notchPrice` in `goods()` and `sellPrice` (host and client; a fire takes nothing for coins); `marchMul` in the dawn roll of a march; `burnLees` for `useBlock` case `burn` (`great_fire` gains `use: 'burn'`; the client sends it with an empty hand); `fireTalk` in `onTalk` for one of a fire's people (the client sends `talk` for an `ashen_raider` or `ashen_hexer`), after which `onTalk` opens the `shop` window `npc: 'fire'` (kept by `resolve` while the body is a fire's) and the client shows it under the fire's name; `fireGuest` in `Camp.foe`; the journal's Standing tab (`Windows`, a tab beside the tasks, drawn by `drawStanding` in `src/ui/codexView.ts` from the journal model's `standing` field, which `standingModel` fills). Part 7 (`src/sim/elders.ts`): `ElderSim.target` asked on every step of `aim` for a creature with `elder` (it keeps its own 4 s pace), `ElderSim.step` returning a direction or null (the kind's `ai` moves it) beside `walkStep`, no natural despawn for a creature with `elder`, and the HUD's `elderUp` field (`src/ui/models/elders.ts`), shown once under the compass; an older animal's hardening is part 7's own, since the elder job spawns the body. Part 8 (`src/sim/stores.ts`): `chestHeld` in `breakBlock`; `nestEvery` and `nestQuiet` in `tickBlocks`. Part 10: `marchTarget` in `MobSim.tick` for an `ashen_raider` or `siege_brute` of an event with no player within 24 (it walks to the cell; dealing with it is part 10's); `unsupplied` in the home rule of `trySpawn`; `mourned` (`src/sim/stones.ts`) in `NpcSim.moveIn`; `turnLine` (`src/sim/turn.ts`) in `talk`, said as speech.
- **The hooks the second check found missing** (each function named is a neutral stub in the owning part's file). Scenarios: every scenario of this design has its file in `scripts/scenarios/` (`trees`, `rework`, `old`, `standing`, `asks`, `elders`, `stores`, `map`, `turn2`, and `loop` with `loop1` beside it in `loop.ts`), registered in `scripts/bot/runner.ts`, each failing with "not built yet" until its part writes that file alone. Cheats (`src/sim/cheats.ts`): `harmtest` calls `harmTest` (`src/sim/states.ts`, part 2), `droptest` calls `dropTest` (`src/sim/old.ts`, part 4), `standing h|s <n>` calls `standingCheat` (`src/sim/standing.ts`, part 5). The client (`src/client/combat.ts`): a right-click on a bench sends `use`, and on a fitted stone with an older animal's remains or great remains in hand. Codex: `pickup` and `taken` open `old:<key>` for the five old things. HUD (`src/ui/models/hud.ts`): `askPips` (`src/ui/models/asks.ts`, part 6), drawn as compass pips, and `bossMarks` (`src/ui/models/stones.ts`, part 10), up to four marks under the bar of one of the eight. Player state: `SimPlayer.stillT` (`r3a`, counted by `tickSkills`), `SimPlayer.fightT` (the tick of the last blow the player struck on a creature, in `MobSim.hurt` unless a small feeder struck it, or took from one, in `hurtPlayer` for a creature's touch, shot or attack), `Mob.hitAt` (each striker's last tick, beside `hitBy`), `SimPlayer.fireNight`, `PlayerStats.lastThrowT`; `fireNight(sim, p, a)` (`src/sim/standing.ts`) after a successful `give` 8 or 9 (each a dealing at a fire; for 9 also `p.fireNight` and `fed`). Part 10: `Mob.ts` with `sitterTarget` on each target pass of `aim` and `sitterTouched` in the touch loop (`src/sim/stones.ts`); `homeHolds(def)` (`src/sim/turn.ts`) in the home rule of `trySpawn`; `grownXp(m)` (`src/sim/stones.ts`) multiplying the experience of `share`. Hub events `unsupplied` (sent by part 10's `src/sim/turn.ts`) and `walkerSeen` (sent by `WalkerSim` at first light for a walker that held a house with a player within 64 strides of its hearth).
- **The client mirrors, whole.** `src/client/rpg.ts`: every S2C mirror of 0.7 with its `welcome` reset and handler, the creature state map, the `sp` marks, and the client's `KnownSet` instance (10.3), so parts 3, 9 and 10 read it and none edits it.
- **The text and the codex, whole** (0.8, 0.9). The ten `import` lines and the `TEXT` table of `src/core/text.ts`; the nine empty text files; every surface, entry and assignment of this design in `docs/world/play/surfaces.mjs` and the ten names in `textlint.mjs`; every codex subject and step of 0.9 in `CODEX`, `STRUCT_NAMES`, `CODEX_NAMES`, `EIGHT_STEPS`, `SUBJECTS` and `codexName` of `src/data/codex.ts` and in `surfaces.mjs`'s copy of `CODEX`.

The data files are shared another way: in each group of parts that run side by side, at most one part changes a given data file, and every part adds its rows at the end of the lists it adds to, so merges are appends.

| Data file | Changed by (group A: 2, 3, 4, 9; group B: 5, 7, 8; group C: 6, 10) |
| --- | --- |
| `src/data/items.ts` | 1 (the tag `remains` on existing items; the nine older animals' remains and `spent_charge`, with no source yet), 4 (benches, old things, the tag `old`) |
| `src/data/harm.ts` | 1 only (every `CREATURE_HARM` row, the nine older animals' keys among them, so part 7's `MOB_LIST` rows pass `harm-table` without touching it) |
| `src/data/mobs.ts` | 1 (the `ElderSpec` interface and the `elder?` field, 8.3; the `rise` attack; `SpawnRule.gate` and `gateR`, read by part 1's line in `spawn.ts`), 4 (boss drop rows, `PROJECTILES.net`), 7 (the nine rows), 10 (six spawn rules) |
| `src/data/codex.ts`, `docs/world/play/surfaces.mjs`, `docs/world/play/textlint.mjs`, `src/core/text.ts` | 1 only (0.8, 0.9): every later part writes only lines in its own `rpg-*.json` and runs `surfaces.mjs` to regenerate `_surfaces.json` |
| `src/data/blocks.ts`, `src/render/textures.ts` | 4 (benches), 8 (`fitted_stone`, `loose_stone`) |
| `src/data/loot.ts` | 4 (two rows), 8 (the tables of 9.5) |
| `src/data/recipes.ts` | 4 |
| `src/data/npcs.ts` | 5 |
| `src/world/gen/structures.ts`, `src/core/constants.ts` (`GEN`) | 8 only: `GEN` becomes 3 in the commit that adds the rows, so no world is stamped version 3 before its ground exists |
| `docs/world/names.json` | 1 only (every name of the design at once, and the corrected `why` of `find:hunter_harness`) |

| Part | What | Files it owns | Needs | Tests and scenarios | Can run beside |
| --- | --- | --- | --- | --- | --- |
| 1. Shared machinery | `HarmKind` and matter through every blow (2.2.2, 2.2.3) with all creature and projectile rows, the nine older animals' keys among them; the state machinery (player state storage and its `stats.ps` wire with end ticks, creature masks and the `ms` fx in `REALM_FX` with its resend on interest entry, and the working creature states loosened, burning, downed, pinned and gripped, since parts 3 and 4 build on them); the nine older animals' remains and `spent_charge` as items with no source; every new optional `SharedState` and `PlayerStats` field declared, defaulted, saved, in `exportShared`, `/shared`, `/players`, `HostShared`, `HostPlayer`; `sim.rpgRev` in `changed()`; `PROTO` 3 and the `welcome` fields; `src/client/rpg.ts` mirrors; the client split of the eight and older animals; `src/ui/models/` with one generic DOM drawer (`drawModel`) and the codex pattern; the hook stubs and `sim.hub`; the version 2 fixture `scripts/fixtures/server-v2/` (made from a step 4 build, before any part changes the ground); every name of this design in `names.json`; `textlint.mjs` and `sweep.mjs` reading `rpg-*.json`; the text wiring of 0.8 and the codex subjects of 0.9; the window tabs, modes, tooltip and map key of `Windows`; the old things' hooks; the `give` split | `src/data/harm.ts`, `src/data/states.ts`, `src/sim/states.ts` (machinery, `burnedRows` and the five creature states), `src/client/rpg.ts` (whole), `src/ui/models/*` skeleton, every stub file of 0.6 (with the view stubs and `src/sim/old.ts`, `src/client/skillsight.ts`), the shared files' hook lines (the list above), `src/data/codex.ts`, `src/core/text.ts`, `docs/world/play/surfaces.mjs`, `docs/world/play/textlint.mjs`, `docs/world/names.json`, the nine empty `rpg-*.json`, `docs/world/play/text/rpg-harm.json` (its part) | nothing | `harm-table`, `harm-path`, `migrate` (legacy, version 1, version 2 worlds open; records without the new fields load), `genversion` (the version 2 fixture keeps its hashes; `GEN` is still 2), `validate` (every new message's shape, `give` with `a` 8, 9 and 10), `codec`; scenario `harm` | none (first) |
| 2. States and turned | Spore, overdrive, drawing, carrying raw remains, burned kills with the older animals' exception, turned (2.3, 2.4); the States tab and HUD frames; codex yields and turns | `src/sim/states.ts` bodies of the player states and of `burnedKill`, `src/sim/turned.ts`, `src/ui/models/states.ts`, `src/ui/statesView.ts`, `rpg-harm.json` (rest) | 1 | `states-player`, `states-mob` (with the burned-kill filter on an `elder` row; the older animals' own case is part 7's), `turned`; scenario `harm` (full); golden checked (the spore chance) | 3, 4, 9 |
| 3. Skill trees | Section 1 | `src/data/skills.ts`, `src/sim/skills.ts` bodies (with `skillOp`, which the `learn`, `letgo` and `keep` cases part 1 wrote in `invops.ts` call), `src/client/skillsight.ts` (`k3a`, `r6b`), `src/ui/models/skills.ts`, `src/ui/skillsView.ts`, `rpg-skills.json` | 1 (downed, pinned and gripped for `r2`, `r5`, `t6a`) | `skills-ops`, `skills-dawn`, `skills-melee`, `skills-ranged`, `skills-crystal`, `skills-totem`, `skills-cut` (the `k6b` case is part 8's `fitted` test, since the block comes with part 8); scenario `trees`; golden checked (Carry the draw, Fletcher, Clean ore) | 2, 4, 9 |
| 4. Gear and old things | Sections 3 and 4 | `src/data/rework.ts`, `src/sim/bench.ts` (the bodies of `workOp`, `benchAccepts`, `benchRefusal` and settling; the `bench` box kind, its window mode and the `work` case are part 1's lines), `src/sim/old.ts` (the bodies of `oldUse`, `oldGait`, `oldPlanted`, `oldSet`, `oldLoose`), bench blocks and recipes, the old things' items, drops and loot rows, `src/ui/models/rework.ts`, `src/ui/reworkView.ts`, `src/ui/models/tip.ts`, `src/ui/tipView.ts`, `rpg-gear.json` | 1 (downed for the net; the older animals' remains and `spent_charge` as items for the quenches; the hooks of the old things) | `rework-ops`, `rework-bench`, `settle`, `old-things`; scenarios `rework`, `old`; golden checked (the work draw) | 2, 3, 9 |
| 5. Standing | Section 6, with the fire trade and the walkers | `src/data/standing.ts`, `src/sim/standing.ts` (listening on `sim.hub`, including the four events section 11 sends; with the bodies of `walkMsg`, `walkTick` and `fireOp`, the fire's `give` 8 and 9), the goods rows in `src/data/npcs.ts`, `src/ui/models/standing.ts`, `rpg-standing.json` | 1, 2 (burned kills emit on the hub) | `standing` (with the burned kill's s +2 and h -1), `standing-walkers`; scenario `standing` | 7, 8 |
| 6. Asks | Section 5 | `src/data/asks.ts`, `src/sim/asks.ts` (with the body of `giveOp` for askers 0..7), the journal's `asked` list and the shop's ask parts (through `src/ui/models/asks.ts`), `rpg-asks.json` | 1; 5 (notch flags); 7 (`elderSites` and older animal kills, for `elder`); 8 (`storePlan` and the chest's first open, for `sandstore`); 9 (known cells, for seen fires) | `asks`, `asks-do`; scenario `asks` | 10 |
| 7. Older animals | Section 8 | the nine `MOB_LIST` rows in `src/data/mobs.ts` (`ElderSpec` is part 1's), `src/world/gen/elders.ts`, `src/sim/elders.ts` (with the target rule), the body of `runAttack` and the `rise` primitive in `boss.ts` (reserved by part 1 as a stub to fill), the elder bar model, `rpg-elders.json` | 1 (the remains items, the client split, the pack share), 2 | `elders-job`, `elders-fight` (with the burning Mahakantak and the base lives of 8.2), `elders-sites`, `elders-snap`; scenario `elders`; golden checked (an older animal's rolls) | 5, 8 |
| 8. Stores | Section 9 | `src/data/stores.ts`, `src/world/gen/stores.ts` (with the body of `storePlan`, which part 7's `mudStore` site reads), five rows and the `dungeon` branch in `structures.ts`, `GEN` 3 in `src/core/constants.ts`, `fitted_stone` and `loose_stone`, store chests, loot tables, `src/sim/stores.ts` (the flooding of a Sunk Store), `rpg-stores.json` | 1 (the older animals' remains as keys) | `fitted`, `store-chest`, `store-sets`, the six `site-*` tests (the Mud Store's lowest room an elder site), `genversion` (version 3: the stores stand, version 2 unchanged); scenario `stores`; golden checked (each opener's chest roll) | 5, 7 |
| 9. The map | Section 10 | `src/data/map.ts`, `src/sim/known.ts` (the bodies of `markMsg`, `unmarkMsg`, `travelMsg`, `inFight` and `seenFires`, the fight rule of the map and the Recall Stone alike), `src/ui/models/map.ts`, `src/ui/mapView.ts`, `rpg-map.json` | 1 (near ends on the roster; draws stores and older animals when parts 7 and 8 have filled their mirrors; until then those lists are empty) | `known`, `marks`, `travel`; scenario `map` | 2, 3, 4 (and any later) |
| 10. The turn and the loop | Sections 7 and 11 | `src/data/stones.ts`, `src/sim/stones.ts` (the bodies of `sitMsg`, `duskPack`, `grown`, `baitRefused`, `quietMul` and `dealGreat`), `src/sim/turn.ts` (`drawSources`, `unsupplied`, `marchTarget`), the six spawn rules, `src/ui/models/stones.ts` (the HUD strips, the shop's sit list and the journal's `tonight` field), `rpg-turn.json`, `rpg-stones.json` | 1, 2 (turned), 4 (Spent Charge as a quench, benches as draw sources), 5 (standing) | `turn-draw`, `turn-gates`, `turn-night`, `turn-march`, `stones-sit`, `stones-hold`, `stones-dawn`, `stones-grow`, `stones-dusk`, `stones-sitter`; scenarios `turn2`, `loop`, `loop1`; golden checked (the dealing of great remains, the road packs' kinds) | 6 |

Order: part 1; then 2, 3, 4 and 9 side by side in four worktrees; then 5, 7 and 8 side by side; then 6 and 10 side by side. No part runs beside a part it needs. After each merge: `node docs/world/play/surfaces.mjs` (regenerates `_surfaces.json`), `node docs/world/play/textlint.mjs`, `npm run check`, `npm test`, the scenarios of the merged parts, `npm run smoke -- golden` (recorded again, once for the group, where any merged part drew from `sim.rnd`: after group A for parts 2, 3 and 4, after group B for parts 7 and 8, after group C for part 10) and `npm run smoke -- legacy`, one at a time.

Why no two parts of a group edit one file: every file several systems touch is listed under "What part 1 writes" above and is written whole by part 1, or is a data file of the table above changed by at most one part of a group. A later part that finds it must change a line of a shared file has found a hook part 1 missed: it stops, the line is added to part 1's list in this section, and it is written on `rpg` before the group's worktrees are cut.

---

## 14. What is left out, and why

- **No older animal in the sea, and none added to a country only so it has one.** 3.1: nothing comes up in water; 7.8: a kind with no lasting shape cannot grow old; README rule 6 and the plain-words standard: a list made for its number is filler. Every land country has Mahatam under its ruins and the Silahādak in the stores under it (8.7).
- **No new tier, no "+N" on a piece, no ninth great feeder.** The brief's "depth, not more tiers"; 6.1 and 6.12: work does not change hardness.
- **No door and no key item.** The bible's stores have no doors (2.3, 3.7, 6.11); the UI direction's locked door and key silhouette are replaced by the fitted stone and the remains that loosen it. Step 6 draws the fitted stone in place of the "Locked" readout: "Fitted Stone: loosened by an older animal's or a great feeder's remains; a pick breaks it slowly".
- **No ladder of keys.** No grade of fitted stone that only a stronger kill opens: the bible gives no cause for one (1.6: a softer tool breaks any piece, slowly; 2.3: a room is closed by putting one piece back), and a ladder of keys is a lock by another name. Every fitted stone takes any older animal's or great remains, and every one yields to a pick in time.
- **No travel to a friend or a mark, and no second near end.** 1.6: the way comes out at one place, where its maker last laid a hand on a bedroll, and nothing on the ground moves a body to another person; gates save no distance (3.1). A crew makes its fast travel by setting a camp bedroll and laying a hand on it (10.1). A choice between two remembered beds would be a second near end with no cause.
- **No skill that holds, turns, heals another, shields, or raises another player; no war cry, aura or taunt by voice.** Only a householder holds (6.8 Turned); one hand drives one working and others add nothing (6.6, rule 7). Melee draws feeders, older animals and the eight by the remains it carries, which every carrier does a little, and that has a cause.
- **No bleeding, poison, stun, fear, charm, ice, lightning, holy or shadow.** No cause in matter (6.8).
- **No pot or boiling station.** 6.13: salt, pots and the night over the fire are left out of play, and nothing here needs them: a charge is laid on the stone as the remains themselves.
- **No "Take" or "taken by" on asks.** Any crew member may meet any ask; a claim would be a reservation with no cause in how householders deal (5.2). The kit's Take and Leave callbacks go unused and step 6 removes them.
- **Householders have four notches, not five.** 8.5 lists four openings; the UI direction's five segments draw as many as the people has.
- **Standing has no travel time.** 5.6 says word travels the road and with the fuel; here it is instant for the whole server, so a crew sees what it did. A delay would be invisible bookkeeping.
- **Nests in stores do not grow back, and the first sort of older animals does not return.** Nests are blocks; a regrowth would need restored edits. The first sort grew in the long unhunted dark (7.8) and no crew's time grows another. Stores, ruins, vaults and columns are many and spread, and the second sort returns (8.2), so there is always another.
- **Fighters on a march carry off only what draws.** In play coins are not in chests. 5.3: the lees a march takes is carried home to be burned, and what will not burn is left in the sand (the Deserter's stock, already in play); so a march takes remains, great remains, Spent Charges and jars out of a chest near the beds and leaves the gear in it.
- **No streak at a held stone.** 4.10's "each night held costs one more killing" is the charge each night uses up, not packs that grow night by night. What rises in the loop is the stones' ask as kinds grow (11.2) and the reach and drain of the farther stones, which pay more.
- **The UI kit's sample skill tree is not used.** Several of its nodes cross the bible (bleeding, healing between small feeders, drawing from the holder, a taunt with no cause).
- **The names the naming pass called weak** (Desik, Posak, Tala, Patik, the rarity ladder, Arm, Crystal-work, Totem) are not renamed here. Shown names are a naming pass of their own; internal keys never change, so a later pass can rename them without touching this design.
- **Two rows of 8.10 that are not RPG systems**: "One great feeder up at a time for each kind" and "An attack does not end because the last player left the living ground". Both touch the one-boss and event machinery this step uses as it is.
- **The windows' final drawing.** Each window here is a model and a plain DOM drawing; step 6 redraws them all from `src/ui/kit/`.
