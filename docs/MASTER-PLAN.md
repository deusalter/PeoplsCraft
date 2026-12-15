# Peopls Craft: master plan

Read this before starting any session. It says what the game is, what state it is in, what is being worked on now, and what is deliberately not being worked on. Section 6 is the running status: update it before a session ends, so the next one can start from it.

Status of this document: DRAFT, 2026-12-13. Section 3 holds decisions that are the owner's to make; each has a default that applies until the owner says otherwise.

---

## 1. What the game is

A first-person voxel sandbox RPG in the browser, solo or co-op for up to eight on one server, with everything generated at runtime (no asset files).

The foundation is the game built in Steps 1 to 8: a deterministic simulation separate from the client, a Node server for friends, a world with its own causes (the world bible), eleven RPG systems, a drawn interface, hand-painted tiles.

The goal on top of it is a complete progression loop in the manner of Terraria, in 3D: every boss kill changes how the body moves, how it fights and what the world is doing, rather than only raising numbers. Characters, bosses and weapons are sculpted and animated to the standard in `AGENTS.md`. Boss fights open with in-engine cutscenes.

## 2. Where things stand

Three phases of work are on `main` (all pushed; no other branch holds anything `main` lacks).

| Phase | Dates | What | State |
| --- | --- | --- | --- |
| 1. Steps 1 to 8 | Nov 9 to Dec 9 | Sandbox, co-op server, world bible, RPG systems, drawn UI, textures, review fixes | Finished. The whole-game bot playthrough passed solo and with four bots (about 120 checks each) on Dec 9. |
| 2. Expansion | Dec 9 to Dec 12 | Mobility, a combat layer, more bosses, new world generation, town progression, then a long run of decorative props, effects and journal pages | Stopped mid-milestone. About 800,000 lines in about 445 commits. Never played by a person. |
| 3. Boss rework | Dec 12 to Dec 13 | Eleven boss rigs re-sculpted, attack transitions smoothed | Finished. Maruhar and an animation polish pass were named as next. |

### What Phase 2 added, and the verdict on each part

Sizes are lines of source. "Reachable" means a player can get to it in normal play with no command line.

| Part | Size | Reachable? | Verdict |
| --- | --- | --- | --- |
| Mobility: wings, dash, grapple, ziplines, mounts | small | Yes | Keep. Fix the key collisions (M0). |
| Combat layer: active skills, ultimates, heavy attacks, elemental synergy, companions, armour set procs, 26 signature weapons | about 8k in `src/sim` | Yes | Keep, then balance (M4). All decided in the simulation. |
| Weapon tempering (+1 to +5) and the Awakening guide's permanent stat grants | small | Yes | Frozen (decision D2). |
| Awakening guide, town rank, bounty board, Crucible Trial | about 2k | Mostly | Keep and repair (M2): Act IV cannot be finished, town rank changes with who is online. |
| World events, starfall, weather | about 1.5k | Runs by itself | Keep. |
| New world generation: caverns, dungeons, landmarks, monoliths, sky islands | about 6.5k | Yes | Keep. See decision D4. |
| Five duel bosses with their own controllers (frost, solar, tempest, void, cleft-moon) and four optional bosses (`b_harrier`, `b_seraph`, `b_abyssal`, `b_arbiter`) | about 4.6k sim, 17k rigs | Only the cleft-moon duel. The other eight start from the command line only. | Keep. Give each a way in (M2). |
| Cutscene director, dual-hand viewmodel, 3-hit combos, slash ribbons | small | Yes | Keep. Verify by eye. |
| Soundtrack and effects bank | about 6k | Yes | Keep. |
| 15 live journal tools: awakening, town, recipes, bestiary, encounters, crucible, loadout, builds, forgePlanner, milestones, lore, atlas, jukebox, reliquary, reliquarium | part of `src/ui` | Yes (G) | Keep. |
| Reliquary gallery and boss trophy gallery | about 5.5k | Yes | Keep for now. They show real items, but the client chooses where they stand; rebuild as placed blocks in M4. |
| 28 combat effect views | about 103k | Fired by the combat layer | Keep the look; fold into one parameterised system (M6). |
| 11 block-scan decorators (stations, altars, chests, flora, ore veins, dungeon props and others) | about 35k | Runs by itself | Keep for now. Measure their frame cost in M0. |
| 26 placed prop families (listed in M1) | about 128k in `src/render` | No (shelved in M1) | Models kept, nothing draws them. Each comes back through one of the three doors of decision D3, in M4. Until M1 they were client-only decoration placed by about 16,000 lines of `src/game.ts`: no collision, no effect on play, positions not guaranteed to match between two players. |
| 26 journal catalogue pages describing those props and effects (listed in M1) | 1,258 of the 2,444 `ui-books` text entries | No (removed in M1) | Removed. Their lit/unlit state read flags the simulation never sets, and some described objects drawn nowhere. A real catalogue can return once the props are things a player makes or finds. |

`src/game.ts` was 26,941 lines at the end of Phase 2 (704 before it) and is 10,635 after M1. About 30% of the substantive lines in `src/render` are verbatim copies of lines in another file; common helpers exist in 20 to 34 copies with no shared module. No effect has distance culling or level of detail.

## 3. Decisions for the owner

Each default applies until changed.

- **D1. Direction.** Default: as section 1 says, the Phase 1 foundation with the Terraria-style loop of `docs/rpg/PROGRESSION-AND-CINEMATICS.md` as the goal.
- **D2. The Step 5 rules against number ladders** (`docs/rpg/DESIGN.md` 0.1: no new tier, no "+1" on a piece, the eight stay eight). Phase 2 broke them with tempering (+48% damage at +5), permanent stats from the Awakening guide (+40 HP, +12% damage), a six-step wing ladder and nine bosses beyond the eight. Default: bosses beyond the eight and the wing ladder are allowed as optional and endgame content, and `difficulty()` stays capped at 8. Tempering and the Awakening stat grants are frozen: nothing new builds on them, and they are kept, shrunk or cut at the start of M4, by play if the owner can play by then and by the numbers of `DESIGN.md` if not. The stricter alternative is to switch both off in the simulation now (item data kept, so saves still load) so they cannot distort balance work.
- **D3. The 26 placed prop families.** Decided 2026-12-13: the models are kept and put to use. What goes is the client-side placement (M1); each family then comes back through one of three doors (M4), a few at a time:
  1. *Something a player makes and places*, drawn on a real block the way stations, altars and chests already are (the block-scan decorators). The block gives it a position every player shares, collision and a save. Candidates: ritualBanners, guardianStatues, sanctuaryBraziers (the `hearth_brazier` block already exists), sanctuaryFountains, trophyMonuments (the trophy items already exist), campShrines, citadelRelics.
  2. *The look of something that already works*: waybeacons for waystone travel points, treasureChests for real loot chests, dungeonTraps for real traps in the new dungeons, portalGateways and citadelGates for gates and dungeon doors, townMarket, guildWorkshops and clockTowers for a town that grows with town rank.
  3. *A landmark placed by world generation* from the seed, with a solid footprint: biomeRuins, wayfarerStructures, shrineMonuments, warMonuments, sanctuaryBridges, sanctuaryArchways, sanctuaryPavilions, astralObservatories, celestialSpires, skyDocks (on the sky islands).

  awakeningOrbs either become the reward shown for a real Awakening milestone or stay shelved. A family with no use stays shelved: its file is kept, nothing draws it. Two costs come with every family brought back: a solid footprint in blocks (the models are meshes and have none), and a cheap far version or a distance cut-off (each model is 15,000 to 30,000 triangles and there is no level of detail).
- **D4. Worlds made between Dec 4 and Dec 10.** Decided 2026-12-13: no world from that window matters, so the gate stays as it is and nothing is done. (`GEN` was 3 from Dec 4 and the five new generators were added on Dec 10 behind `gen >= 3` without raising it; rule 5 of section 5 is there so it does not happen again.)

## 4. Milestones

One milestone is open at a time on the main line. Work that belongs to a later one goes in the backlog (section 7), not into the code. The art lane at the end of this section is the one thing that may run beside it.

### M0. Prove and guard (no new content)

Goal: know what works on `main`, fix the small things that are plainly broken, and put checks in place so the code cannot grow unnoticed again.

1. Run the gate on current `main` and record it in section 6: `npm test`, `npm run smoke -- golden`, `npm run smoke -- perf`, `npm run scenario -- whole --bots 1`. The perf run is a baseline to record, not a pass mark. The `whole` scenario drives the simulation only and touches no Phase 2 system, so a pass shows the Phase 1 path still works and nothing more. (Done 2026-12-13; see section 6.)
2. **The playthrough failure.** (Done 2026-12-13.) The script that passed on Dec 9 failed 10 of 86 checks on `main`. Cause: packs fill sooner than they did (each boss now leaves a trophy, and creatures leave essences), and the script made room by dropping things at the bot's feet. The game hands a dropped stack back within a second or two to any pack in reach with room, the dropper's or a crewmate's, so the room never lasted. Three steps failed on it: the Guide's bar count (the script dropped the bars it was about to top up), the shard hunt on the islands (a full pack takes no drop), and with four bots the Sealed Jar (the opener's pack was full of the crew's junk, so the jar went to the mail). The game was not at fault in any of them, but it had no way to be rid of a thing for good. Fixed in two parts:
   - The game: a trash slot in the pack (`inv.trash`, slot ref `[5, 0]`), as the owner asked. A stack put there replaces what lay there, which is gone; what lies there can be taken back until then. It is saved with the player. Nothing is refused, key items included.
   - The script (`scripts/scenarios/whole.ts`): room is made through the trash slot as a player makes it, a top-up never throws away what it is topping up, and the log now says what was thrown away and when a top-up came up short.
3. **Small fixes.** (Done 2026-12-13.)
   - Keys. The interface takes its keys before the game sees them, so parry on G (the Guide's key) and dash on V (the key for marking a place) could never be done, and R held to sprint also let the burst go once the gauge was full. The layout now: **V parries, C dashes, P marks a place, R held sprints, R tapped twice within 0.3 s lets the burst go** (`src/client/taps.ts`). G stays the Guide's. The controls sheet and its texts say the same. This layout is the owner's to change; the guard of step 4 only asks that no key does two things.
   - Tempering. The host took a `temper` message with no bench open. It now asks for an open bench window that is not covered and still within reach (`src/sim/sim.ts`, `case 'temper'`).
   - Right mouse with a weapon held ends in a heavy attack: looked at and left as it is. That is the design (the controls sheet gives the heavy attack to the right mouse), a usable block takes the click first, and a sneak-click passing the block by is the same rule every other held item follows.
   - The HUD's combat chips named the wrong keys: parry showed G, the flask Q (it is H) and the mount M (it is Z). They now show V, H and Z, and the key guard of step 4 checks that every key the chips name is one the game reads. (Found 2026-12-15 in a screenshot.)
   - Escape and cutscenes. Escape is the interface's pause key, so the game's own read of it to skip a cutscene never fired: Escape paused over the cutscene. The key table now asks the game to skip first and pauses only when no cutscene is playing. The guard of step 4 found this one.
4. **Guards**, in `npm run check` and `npm test`. (Done 2026-12-13.)
   - `scripts/budget.mjs`, run by `check`: caps of 26,944 lines in `src/game.ts`, 156 files under `src/render` (all depths) and 2,444 entries in `ui-books.json`, today's values. Over a cap the check fails; a cap may only be lowered.
   - `scripts/tests/key-clash.test.ts`: no key code in the interface's key table is read by `src/sim/body.ts`, `src/game.ts` or `src/client/*`, and no key is read by two of those files, but for a short list where each entry gives its reason (R, Ctrl and Space).
5. Housekeeping (open; the README's controls table and trash slot note are done, the deletions wait on the owner): commit or delete the three unfinished files left in agent worktrees (`radiantSealVfx.ts`, `horarium.ts`, `lanternTreesView.test.ts`), drop the superseded stash, remove the five worktrees and the merged branches, bring `README.md` up to date.

Done when: `whole` passes solo and with four bots, the fixes of step 3 have tests, and the guards of step 4 run in `check`.

### M1. Unplug the props, cut the dead weight

Goal: take the client-side prop placement out of the client, keeping the models for M4, and remove what adds nothing to play.

The 26 prop families, each a `src/render/<name>View.ts`: wayfarerStructures, portalGateways, shrineMonuments, ritualBanners, guardianStatues, awakeningOrbs, townMarket, biomeRuins, dungeonTraps, treasureChests, campShrines, guildWorkshops, trophyMonuments, waybeacons, skyDocks, citadelRelics, sanctuaryBridges, astralObservatories, citadelGates, sanctuaryFountains, clockTowers, warMonuments, sanctuaryPavilions, celestialSpires, sanctuaryBraziers, sanctuaryArchways.

The 26 catalogue pages, each a `src/ui/kit/screens/books/<name>.ts` with a `*Guide.ts` model in `src/ui/models/`: shrines, grimoire, expeditions, vaults, sanctum, atelier, armory, horizon, vanguard, zenith, dominion, firmament, bastion, wellspring, chronicle, requiem, solstice, vesper, aegis, beacon, eclipse, halcyon, solarium, meridian, astrolabe, prismarium.

Done 2026-12-15, in 29 commits on `main` after `98ffe938`:

1. Golden and the frame-time run were recorded before the first cut.
2. The 26 families are out of `src/game.ts`, one commit each: the import, the fields and constructor lines, the slot tables, the placement and sync code, the calls in the frame loop, the reset lines, and the awakening orbs' spawns in the kill and boss-defeat handlers. Each cut was taken by name and then by the compiler (whatever referred to something gone, and whatever nothing read any more), and each commit passed the type-check, the family's own model tests and a headless run of the game. `src/game.ts`: 26,944 to 10,635 lines. Every `src/render/<name>View.ts` and its test are kept.
3. `dungeonPropsView`, its adapter and the reliquary gallery are untouched.
4. The 26 catalogue pages are gone: screens, models, tests, journal modes, wiring, and the 1,258 `ui.books` texts only they used (2,444 to 1,186). `journal.ts` is 5,001 to 1,478 lines and `books.ts` 5,758 to 2,447; both match what they were before the first of these pages, plus the pages that stay. The Market page had been reachable only through a chain of the removed pages, so the Glyph page's tab row now carries a tab to it.
5. Dead code: the obelisk wave gauntlet in `src/sim/arena.ts` is cut (`sim.breach` was never set). Left in place, each for its reason:
   - `src/render/covenantObelisksView.ts` and `src/render/cometFallVfx.ts`: nothing uses them, but they are models and effects like the 26, so under decision D3 they stay shelved with their tests.
   - `src/audio/pcmSynth.ts`: the audio tests render every track through it; it is a test tool, not dead.
   - `maybeSpawnPostTurningSeam` (`src/sim/worldEvolution.ts`): never called, but it is a designed and tested feature (seams in chunks explored after the third boss) and other tests lean on its helper. Wire it or cut it in M2.
6. The size budget is lowered: 10,635 lines in `src/game.ts`, 1,186 `ui-books` entries. `src/render` stays at 156 files, since the models are kept.

Result: the gate of section 6 passes, golden matches, and the mean frame went from 24.5 ms to 8 to 9 ms measured back to back (95th percentile 42 ms to 14 ms), so the 12-chunk view now holds 60 fps in the headless run.


### M2. Make the endgame reachable and proven

Goal: nothing a player is meant to do needs the command line, and the bots prove it.

1. A way into each of the four duel bosses and the four optional bosses (a bait, an altar or a place, in the manner of the eight), and into Boss Rush and the trial modifiers.
2. Awakening Act IV can be completed (`src/sim/awakening.ts:155-156` needs flags only those bosses set).
3. Town rank is the same for everyone and does not change when a player logs off (`src/sim/townProgression.ts:59-63`).
4. Decide for each transient state whether it should be saved: ultimate charge, mount, a running trial, a running world event.
5. Extend `scripts/scenarios/whole.ts` to exercise every part of section 2 marked Keep, and add a test that every client-to-host message in `src/net/protocol.ts` is sent somewhere in it.

Done when: `whole` passes solo and with four bots with that coverage.

### M3. Split the client

`src/game.ts` into modules by purpose (effect callbacks, boss presentation, frame loop), following `src/client/`. Nothing but the smoke tests covers this, which is why it waits until M2 has widened them. Done when the gate passes and `src/game.ts` is under 5,000 lines.

### M4. The progression pass

Goal: the loop of section 1, checked boss by boss.

Settle D2 first. Then work from `docs/rpg/PROGRESSION-AND-CINEMATICS.md` Part 1: for each of the eight, what new way of moving, what new way of fighting, and what change in the world does this kill give? Fill the gaps and balance the combat layer against the numbers in `docs/rpg/DESIGN.md`.

Bring the shelved props back through the three doors of D3, starting with the ones that make progression show in the world: trophies and relics as placed blocks, then furniture with an effect (banners, braziers, fountains, statues), then the town pieces tied to town rank, then landmarks. The first family through each door builds the shared path (footprint, far version, placement); the rest follow it. A family is done when two players on one server see it in the same place, cannot walk through it, and the `whole` scenario or a test reaches it.

### M5. Performance and consolidation

A frame budget and measurements at an eight-player, 12-chunk load. Distance culling and level of detail for effects. One shared render helper module in place of the copies, with a duplicate-code budget in `check` that may only go down. The 28 combat effect views folded into one parameterised system.

### M6. Co-op and release

An eight-player session on the real server, the hosting notes in `README.md` checked on a Linux machine, and whatever a first public build needs.

### Art lane: bosses and animation (may run beside any milestone)

Finish the re-sculpt (Maruhar next, then any story boss still on the old rig), then the animation polish pass: movement, turning, stagger reactions, attack combinations. Check the eleven cutscenes by eye. It owns `src/render/*Sculpt.ts`, `bossRig.ts`, `mobView.ts`, `titanView.ts`, `raptorView.ts`, `wildBossView.ts`, `celestialArmor.ts` and `src/data/models/`, and touches neither `src/game.ts` nor `src/sim`. Every change follows `AGENTS.md`, including the visual audit.

## 5. Rules that keep the work on course

1. One milestone at a time on the main line. Anything else goes to the backlog.
2. No unattended, self-scheduling runs. Every session has a stated goal from this plan and ends by updating section 6.
3. A new gameplay system is decided in `src/sim`, reachable without the command line, either saved or stated to be transient, and exercised by `scripts/scenarios/whole.ts`.
4. Anything that stands in the world is placed by world generation from the seed or by a player's hand, so every player sees it in the same place and can walk into it. The client does not invent positions.
5. A change that moves any cell of ground an existing world already has raises `GEN` in the same commit.
6. Done means: `npm run check`, `npm test` and `npm run smoke -- golden` pass; for a gameplay change, the `whole` scenario too; for a model or animation, the visual audit in `AGENTS.md`. A report says plainly what was not verified.
7. Standing rules: no external asset files; internal keys never change; solo saves keep working (IndexedDB `cairnlight`); never force-push; no attribution lines in commits; run timed checks one at a time; headless browser only.
8. Shared helpers go in a shared module. A second copy of a helper is a bug.
9. The size budget in `check` is raised only by a commit that names the milestone that needs it.

## 6. Status (update every session)

- **Open milestone:** M2. M1 is done. M0 is done but for its step 5 (housekeeping), whose deletions wait on the owner's word.
- **Last updated:** 2026-12-15.
- **Gate on `main` after M1 (`d0f69e2b`):**
  - `npm run check` (with the size budget): passes.
  - `npm test`: 317 test files, none failing (343 before; the 26 removed are the catalogue pages' own).
  - `npm run smoke -- golden`: passes, all 198 probes match (the baseline was not moved).
  - `npm run scenario -- whole --bots 1`: passes, 120 checks, 2,710 s.
  - `npm run scenario -- whole --bots 4`: passes, 121 checks, 2,193 s.
  - `npm run smoke -- perf` (headless, medium preset, 12-chunk view, this PC), two runs each, back to back: before M1 (`98ffe938`) mean frame 24.5 and 24.7 ms, 95th percentile 42 ms; after M1 mean 8.0 and 9.3 ms, 95th percentile 13 to 16 ms. Readings on this PC swing with what else is running (the same build read 20 ms and 30 ms an hour apart), so only back-to-back runs are compared.
- **Not verified:** nobody has looked at the town hub by eye since the props came out; the headless runs only show that the game draws and throws no error there.
- **Committed on `main`, not pushed:** M0 (`98ffe938`) and the 29 commits of M1.
- **Next action:** M2, starting with a way into each of the eight bosses that only the command line can start.
- **Waiting on the owner:** decision D2 (D3 and D4 decided 2026-12-13); a yes to the deletions of M0 step 5; whether the key layout of M0 step 3 stands; whether to push.

## 7. Backlog (not being worked on)

- Four kit HUD sheets fail the pixel-grid check of `node scripts/uishot.mjs --screen hud` and did before M0: `hud-flasks`, `hud-event` and `hud-weather` (5 units each) and `hud-boss-break` (730 units). `uilint` in `check` does not run this check.
- `maybeSpawnPostTurningSeam` is written and tested and nothing calls it: wire it or cut it (see M1 step 5).
- Pack pressure. By the middle of the game a pack of 36 is full most of the time: trophies and worn-out gear take a slot each, and essences and remains pile up. The trash slot lets a player clear it; whether trophies should stack, go to a shelf or stay out of the pack is a question for M4. Quick-trash (one press from the pack) is not built.
- Era features of the progression plan not yet built: faction tracks (wardcraft against ashcraft), relic fusion recipes, the great-stone siege spectacle.
- Third-person player animation (elbows, knees, torso twist).
- Destructible boss armour, telegraph shader pulses.

## 8. Where the detail lives

| Topic | Document |
| --- | --- |
| Simulation, protocol, saves, co-op rules | `docs/multiplayer/ARCHITECTURE.md` |
| The world and its causes | `docs/world/README.md` and the chapters beside it |
| Step 4, the world shown in play | `docs/world/play/plan.md` |
| Step 5, the eleven RPG systems | `docs/rpg/DESIGN.md` |
| Step 6, the interface | `docs/ui/DIRECTION.md`, `docs/ui/WIRING.md` |
| Step 7, tiles and icons | `docs/art/TEXTURES.md` |
| The progression and cutscene goal | `docs/rpg/PROGRESSION-AND-CINEMATICS.md` |
| The 3D craft standard | `AGENTS.md`, `.agents/skills/sculpted-3d-models-and-rigs/SKILL.md` |
