# Wiring the drawn interface to the game

Step 6, second half. `docs/ui/DIRECTION.md` says what every part and screen looks like; the mock screens under `src/ui/kit/screens/` show it with sample data. This document says how the game feeds them, takes their presses, and loses its web windows, and how the work is split. Where it and the direction disagree on a look, the direction stands; where it adds a screen the direction lacks (section 3), it is written in the direction's manner and binds like it.

"The core" is the one builder who goes first. "A lane" is one of the four builders who follow. Paths are from the repository root. `file:N` is a line on branch `ui6` at the survey (`a004ae4`).

Contents: 1 The play host. 2 Every screen and HUD piece. 3 Screens step 5 added. 4 What is removed, and the lint. 5 The pictures. 6 The split.

---

## 1. The play host

### 1.1 One root, its mounts and layers

There is one kit `Root` for the life of the page, made in `src/main.ts` before the title is shown, never destroyed. It owns the two canvases and the hidden input the direction allows (section 8): `#gui` over `#game`, and the 48-unit pointer canvas. Every play screen and every menu draws through it. The title scene's canvas `#scene` goes when lane D moves the title onto the root (2.4).

The root has four layers, painted in order (`src/ui/kit/node.ts:120`). The host uses them so:

| Layer | Mount | Modal | Built from | Rebuilt when |
| --- | --- | --- | --- | --- |
| `hud` | the HUD frame (H1 to H21) and the world-anchored marks (name tags, pings, floating numbers, Listen and Spotter marks, the blow wedge) as one tree | no | `hudView(g)` (`src/ui/play/hud.ts`) | `hudRev(g)` changes (1.3) |
| `window` | the open window: pack, chest, a station, a furnace, the bench, a shop, the fire, the journal, Known, the skill tree, the map; or chat open | yes for every window; chat open is not modal (it takes keys, not the pointer) | the window's `PlayWindow.build` | its `PlayWindow.rev()` changes |
| `menu` | pause, settings, controls, the fall, loading, and on the title every title screen | yes | the menu's `PlayMenu.build` | its `rev()` changes |
| `over` | the roster while Tab is held, the debug plate, the reconnecting line | no | `src/ui/play/crew.ts`, `src/ui/play/menus.ts` | their `rev()` |

The tooltip, the held stack and the pointer are the root's own and stand above all four (`root.ts:323-338`, `root.ts:618`).

So "one root for the HUD and one for the open window" is one `Root` with a `hud` mount and a `window` mount: two trees, one canvas, one paint order. Two roots would mean two `#gui` canvases and two hit-tests that disagree about who is on top.

### 1.2 Files and exports of the host

Everything the game adds lives in `src/ui/play/`. Nothing there is imported by `src/ui/kit/`; the kit stays alone (DIRECTION section 8). `src/ui/play/` may import the kit, `src/ui/models/`, `src/core/text`, `src/data/`, `src/sim/` types and pure functions (`rules.accepts`, `recipes`), and the client's mirrors through the `PlayGame` interface below. It never imports `src/game.ts`.

| File | Exports | What |
| --- | --- | --- |
| `src/ui/play/host.ts` | `class PlayHost`, `interface PlayWindow`, `interface PlayMenu`, `makeHost(opts): PlayHost` | the root, the mounts, the pointer lock, the key route |
| `src/ui/play/game.ts` | `interface PlayGame` | the narrow face of `Game` that every builder reads and sends through (1.6) |
| `src/ui/play/keys.ts` | `KEYS`, `routeKey(e, host, g): boolean` | the one key table (1.5) |
| `src/ui/play/icons.ts` | `iconSource(icons: Icons): IconSource` | 16 by 16 icons from the game's `Icons` (1.7) |
| `src/ui/play/words.ts` | `packWords()`, `hudWords()`, `makingWords()`, `slotWords()`, `rootWords()` | every word the core's screens show, each through `tx(id)` (1.8) |
| `src/ui/play/stack.ts` | `stackView(it: Item): StackView`, `itemTip(it, ctx): Tip`, `recipeTip(r): Tip` | a stack and its tooltip as the kit draws them, from the real item and `tipModel` |
| `src/ui/play/hand.ts` | `class GameHand implements HandPort`, `slotRef(p: Place): SlotRef` | the table of DIRECTION 7 turned into `InvOp`s (1.6) |
| `src/ui/play/pack.ts` | `packWindow(g, tab): PlayWindow`, `packView(g, tab): PackView` | the pack, Body, States, Making |
| `src/ui/play/making.ts` | `makingView(g, station, panel): MakingView` | the recipe panel and the grid's state for any station; lane A's stations call it |
| `src/ui/play/hud.ts` | `class PlayHud`, `hudView(g): HudView`, `hudRev(g): string` | the HUD frame, its toast queue and the facade the game calls (`toast`, `pickup`, `banner`, `flashHurt`, `hitMark`, `setPrompt`, `setPortal`, `sight`, `setVisible`, `update`) |
| `src/ui/play/tones.ts` | `toneOf(css: string): Colour` | the 17 host CSS colours of a toast (`src/sim/*`) to a frame colour of the palette (map fault 13) |
| `src/ui/play/readout.ts` | `installReadout(host): UiReadout`, `interface UiReadout` | the plain readout for scripts on `window.T.ui` (1.9) |
| `src/ui/play/registry.ts` | `WINDOWS`, `MENUS` | name to opener for every window and menu; imports the lane files below by fixed export names |
| `src/ui/play/containers.ts` (lane A) | `chestWindow`, `furnaceWindow`, `stationWindow`, `joiningWindow`, `benchWindow` | made by the core as stubs |
| `src/ui/play/shop.ts` (lane A) | `shopWindow`, `fireWindow`, `TRADE_LINES` | stub; `TRADE_LINES` holds `folkTradeLine` for `folk-trade.test.ts` |
| `src/ui/play/books.ts` (lane B) | `journalWindow`, `knownWindow` | stub |
| `src/ui/play/skills.ts` (lane B) | `skillsWindow` | stub |
| `src/ui/play/map.ts` (lane C) | `mapWindow` | stub |
| `src/ui/play/crew.ts` (lane C) | `chatEntry`, `rosterMount`, `worldMarks(g, cam): Node[]`, `chatLines(g): ChatLineView[]` | stub; `worldMarks` is called by the HUD build, `chatLines` feeds H11 |
| `src/ui/play/menus.ts` (lane D) | `createGameMenu(g, host): GameMenuApi`, `createTitle(host, o): TitleApi`, `loadingMenu`, `debugPlate`, `lostLine` | stub over today's `GameMenu`/`TitleMenu` |

A **stub** is a file the core writes with the final export names and signatures whose body still opens the old web window through the split web files (4.1), with `// uilint: pending <lane>` at its top. The lane replaces the body. The registry, the key table and `game.ts` never change after the core, so no lane edits them.

```ts
// src/ui/play/host.ts
export interface PlayWindow {
  name: string;                         // 'pack', 'chest', 'station:workbench', 'shop', 'map', ... (the readout's name)
  build(ui: Ui): Node;                  // a pure function of a view the window computes from PlayGame
  rev(): unknown;                       // cheap; compared with Object.is every frame
  key?(e: KeyEvent): boolean;           // screen keys the tree did not take (E, G, M, K, Q and E on the tree...)
  closed?(why: 'esc' | 'key' | 'host' | 'cover'): void;  // what to send: 'close', 'tidy', nothing
}
export interface PlayMenu { name: string; build(ui: Ui): Node; rev(): unknown; key?(e: KeyEvent): boolean; esc?(): void }
export class PlayHost {
  readonly root: Root;
  hud(build: (ui: Ui) => Node, rev: () => unknown): void;
  open(w: PlayWindow): void;            // gives way: the old window's closed('cover'), then mounts modal
  close(why?: 'esc' | 'key' | 'host'): void;
  get window(): PlayWindow | null;
  menu(m: PlayMenu | null): void;
  over(id: string, m: PlayMenu | null): void;
  key(e: KeyboardEvent): boolean;       // the route of 1.5
  frame(dt: number): void;              // called from game.endFrame: the root's step, then the readout's cache
  readonly modal: boolean;              // a modal mount is up
}
```

`Root` gains, in the core (the kit's own files, so the kit page keeps working): an option `keys: 'own' | 'host'` (default `'own'`; with `'host'` it adds no `window` listener and the host calls `root.useKey(e)`), `pointer: 'all' | 'modal'` (with `'modal'`, `#gui` has `pointer-events: none` while no modal layer is mounted), `words: { small: string }` for "The window is too small" (`root.ts:342`), `onModal(cb)` called when the modal state changes, and `tree(layer)` returning the last built, placed tree for the readout. `Node` gains `read?: Read` (1.9).

### 1.3 Redrawn only when what they show has changed

The root already rebuilds a mount only when its `rev()` changes and paints the whole canvas only when something is dirty (`root.ts:301-321`). The host's work is to give each mount a cheap and honest `rev`.

- **A window's rev** is a tuple of counters the client already keeps, joined into one string: `inv.rev` (every pack change, predicted or reconciled, `src/net/invsync.ts`), the box's rev (`forge.data.rev`, the chest's and bench's slot signature), the screen's own state (tab, chosen row, page, search text, scroll is the root's), and the mirrors it reads: `rpg.rev.*` (`src/client/rpg.ts:34`), `social.rosterRev`, `quests.index`, a flags count. A window computes its view inside `build`, never every frame.
- **The HUD's rev** (`hudRev(g)`) is a string of: `inv.rev`, `inv.sel`, the life, hunger and arm in half pips, the level and the practice strip in segments, the cooling shades in whole units, the boss's and the older animal's life in segments, the event's progress in segments, the look target's id and its life in units, the compass yaw in units (the strip moves a unit at a time), each friend's and ping's bearing in units, the clock in minutes (the night compartment), the status frames' seconds in whole seconds, the toast's slide step, the chat's line count and the newest line's age in whole seconds past 8, `social.rosterRev`, `rpg.rev.held`, `rpg.rev.asks`, the tracker's text, the held name's state, "Saved", the projected place of each world mark in units. Built in about 20 microseconds; the HUD then rebuilds only on a real change (map 5: a full paint is 0.3 to 0.45 ms, a rebuild 0.03 ms more).
- **Nothing is `anim` at rest.** A heart shakes or mends, the last status frame blinks under ten seconds, a toast slides, a furnace's arrow runs: only then is the node `anim`. The mock HUD sets `anim` on its heart row and last frame always (`kit/parts/hud.ts:49`, `kit/parts/notices.ts:133`); the real `HudView` passes `shake`, `mending` and `last` false at rest, so a still HUD paints nothing (map 5).
- **Device pixels.** The core measures the HUD once at `deviceScaleFactor: 2` with `pad/s6/measure-hud.mjs` and writes the figure in its progress note (map 5, last line).

### 1.4 The pointer lock: freed and taken back

- `#gui` takes no pointer while no modal layer is mounted (`pointer: 'modal'`), so a press lands on `#game` and `Input` asks for the lock as today (`src/player/input.ts:34-39`).
- When a modal mount appears (`onModal(true)`): `input.uiMode = true; input.unlock()`. When the last one goes (`onModal(false)`): `input.uiMode = false`, then `input.lock()`. A refused lock (the browser refuses for about a second after Esc, map 4) leaves `game.paused` false and sets the HUD's prompt row to "Click to take control" (`game.ts:514`, its text id as today); the next press on `#game` takes the lock. This folds map fault 9: `Windows.close` ignored the refusal.
- Chat open sets `uiMode = true` and unlocks as today (`hud.ts:226`); closing asks for the lock back the same way.
- Blur with a window or chat open closes it and pauses, as `game.ts:208-214` does now, through `host.close('host')` and the menu API.
- The host ending a window (`invc.onEnded`, `game.ts:254`) calls `host.close('host')`, which sends nothing.

### 1.5 Keys: the game, an open window, a text field

One capture-phase `keydown` and `keyup` listener on `window`, installed by the host before `Input` is made, decides every key. `Root`'s own listener is off (`keys: 'host'`). `Input` keeps its bubble listener for the held-key state and is told nothing the host used (the host calls `stopPropagation` and `preventDefault` on what it uses).

1. **A drawn field has focus** (the hidden input is the event's target): the kit's `TextEntry` stops every key from propagating (`textentry.ts:53-60`); Enter, Tab and Esc go to the root (`root.ts:535-540`). Nothing reaches the game. Chat's entry, the recipe search, the join and new-world fields all work so.
2. **A modal layer is up**: `root.useKey(e)` first: the focused node and its parents, then the hovered node and its parents (1 to 9 and Q over a slot, `root.ts:542-559`), Tab, the arrows, Enter, Space, Esc (the topmost mount's `close`). If the tree did not take it, the window's `key(e)` (E closes the pack, Q and E step jobs on the tree), then the keys every window shares: G, K, J and M from any window open that book or the map, covering the window as the pack's own buttons do, and close it when it is the one open; Esc closes. If neither took it, the key is swallowed: with a window open the game takes no key, as `input.down` already returns nothing under `uiMode` (`input.ts:95`).
3. **No modal layer**: the key table `KEYS` in `src/ui/play/keys.ts`, which is today's `Game.onKey` and `Hud.onKeyDown` in one place: Esc pauses; E opens the pack; G the journal; K Known; M the map; J the skill tree (new: the pack's fourth tab already opens it, and a key costs nothing); Enter or T opens chat; / opens chat with "/"; V pings while locked and alive; Tab shows the roster while held (keyup hides); F1 hides the HUD; F3 the debug plate. Anything else falls through to `Input` for the tick (1 to 9, wheel, H, Q, movement).

While the game is not ready, a menu is up, or the player has fallen, step 3 is skipped exactly as `game.ts:419` and `hud.ts:240` skip today.

### 1.6 How a screen is fed, and how a press becomes an op

A screen is `Screen<V> = (view, ui) => Node` (DIRECTION 8). Every play screen in `src/ui/kit/screens/` exports its view interface (`PackView`, `ChestView`, `StationView`, `FurnaceView`, `BenchView`, `ShopView`, `FireView`, `JournalView`, `KnownView`, `SkillsView`, `MapView`, `HudView`, `ChatView`, `RosterView`, `FallView`, `PauseView`, ...) and its pure `Screen`. The mock fills the view from `sample/`; the game fills it in `src/ui/play/<file>.ts` from `PlayGame`. A view holds only plain data and callbacks; no view field is a game object.

```ts
// src/ui/play/game.ts: what every builder may read and send through; Game implements it.
export interface PlayGame {
  inv: Inventory; stats: PlayerStats; invc: InvClient;      // the pack, its cursor, coins; ops: invc.send(op)
  session: { send(m: C2S): void; act(a: unknown): void };   // other messages: mark, unmark, travel, sit, walk, chat, ping
  rpg: RpgMirror; social: Social; quests: QuestView; flags: ReadonlySet<string>;
  ents: EntityStore; player: Player; clock: number; dim: number; event: EventWire;
  box: ViewBox | null; window: Win | null; sold: readonly Win['sold'][number][];
  recipes(station: string, grid: 2 | 3): Recipe[]; canAfford(r: Recipe): number;
  mapInput(tab: MapTab, scale: MapScale): MapInput;
  audio: { play(name: string, vol?: number): void };
  toast(text: string, css?: string): void;
  cmd(line: string): void;                                  // a / command, as chat sends it
  readonly worldName: string; readonly canSave: boolean; readonly local: boolean;
}
```

- **Views from models.** Each builder is a pure function of `PlayGame` to a view: `packView(g, tab)` reads `inv`, `stats`, `statesModel`, `skillsModel`, `recipes('hand', 2)`; the HUD reads `hudModel`, `quests.tracker()`, `social`, `ents.boss()`; lane B reads `codexModel` and `journalModel` (moved to `src/ui/models/`); lane C reads `mapModel`; lane A reads `reworkModel`, `shopModel`, `goods(npc, flags)`. A model gains a field a screen needs where it lacks one (every such field is listed in section 3); no field changes meaning.
- **Presses into ops.** A view's callbacks send exactly what the web windows send today. Slots go through the **hand**: the kit's `stackSlot` takes a `Bench` over a `HandPort` (an interface the core adds to `src/ui/kit/screens/play/hand.ts`, which the mock `Hand` already satisfies); the game's `GameHand` implements it by ops, never by changing stores itself:

| Press (DIRECTION 7) | `HandPort` call | `GameHand` sends (as `windows.ts` does) |
| --- | --- | --- |
| Left, hand empty or holding | `left(p)` | `click {v: slotRef(p), r: false, e: key here or ''}` (`windows.ts:569`) |
| Right, hand empty or holding | `right(p)` | `click {r: true}` |
| Right held, passing over slots | `pass(p)` | `place {v, one: true}` once per slot per drag (`windows.ts:111`) |
| Left press, drag, let go on another slot | `drop(p)` | `place {v, one: false}` (`windows.ts:98`) |
| Shift and left | `send(p)` | `quick {v, e}`; at a shop, for a precious thing, the second press within 2.5 s (`windows.ts:539-547, 600-609`): the slot takes the refusal frame and its tooltip says "Again to sell" |
| Double left, a stack held | `gather()` | `gather` (only on the slot just emptied, as `windows.ts:566`) |
| 1 to 9 over a slot | `swapWithBar(p, i)` | `hotkey {v, i, e}` |
| Q, Ctrl and Q over a slot; Q with a stack held | `dropFrom(p, all)` | `dropSlot {v, all, e}`; with a held stack `dropCur` |
| Press outside every slab, a stack held | `dropHeld()` | `dropCur` |
| Result slot; Shift and result | `takeResult(all)` | `out {all}` |
| Pattern cell left, right, Shift | `layOut(r)`, `makeOne(r, max)` | `lay {r}`; `book {r, max: 1 or 64}` |
| "Sort pack", "Sort chest" | `sort(w)` | `sort {w: 0 or 1}` |
| "Take all", "Stash" | `takeAll()`, `stash()` | `takeAll`, `stash` |
| "+" on an attribute | (view callback) | `spend {a}` |

`slotRef` maps the kit's place names to the host's refs (`src/sim/invops.ts:18-20`): `bar` i to `[0, i]`, `pack` i to `[0, 9 + i]`, `armour` to `[1, i]`, `trinkets` to `[2, i]`, `grid` to `[3, i]`, `box` i to `[4, i]` (chest 0-26; furnace `ore` `[4,0]`, `fuel` `[4,1]`, `out` `[4,2]`; bench `piece` `[4,0]`, `bars` `[4,1]`, `fuel` `[4,2]`, `quench` `[4,3]`), `trash` to `[5, 0]` (the pack's one place for throwing a thing away: a stack put there replaces what lay there, which is gone, and what lies there is taken back like any stack). `takes(p, s)` is `accepts(kind, i, it, inv.acc, forgeLevel)` (`src/sim/rules.ts`, as `windows.ts:552`), so the frame of an accepting slot and the refusal agree with the host. The held stack is `inv.cursor`, predicted by `InvSync`; after every op `GameHand` sets `ui.held` from it and plays `r.snd` and the click as `windows.ts` does; a refusal with `r.msg` toasts it (`feedback`, `windows.ts:573-577`). The view is rebuilt on `inv.rev`, so a predicted op shows at once and a reconciled one when `st` lands.
- **Closing.** `host.close('esc' | 'key')` calls the window's `closed`, which sends `close` (what is held and what lies on a grid go back to the pack, by the host); a window given way to a page sends `tidy {cover: true}` and is given back when the page is left; a window given way to one that is not a page (the map, the tree) sends `close`, since only a page is ever left for the window under it; a page giving way sends `tidy {cover}` (`sendClosed` in `src/ui/play/host.ts`). The map sends the same: before it did, a chest given way to it stayed open on the host and the pack opened after moved a Shift-pressed stack into it.

### 1.7 Icons

`iconSource(icons)` answers the kit's `IconSource` from `src/render/icons.ts`: for an item that is not a block, the 16 by 16 RGBA that `Icons` already keeps (`icons.pixels`, `icons.ts:204,217-218`), as a kit `IconImage`; for a block item, a 16 by 16 drawn once from the texture atlas the way `blockIcon` draws its 32 by 32 cell (`icons.ts:229`), cached until the atlas changes. Never a copy of pixels into source: the `tex` run repaints the atlas, and the icons follow. The interface's own marks (tabs, states, compass marks) are the kit's art and need no source. Creature pictures for the codex are the kit's `art/` masks (DIRECTION decisions, "Pictures of the books").

### 1.8 Words

Every line a player reads comes through `tx(id)`. The kit may not import the text loader, so each screen's view carries the words it shows: a `words` field of a typed interface beside the view (`PackWords { title, sort, level, toSpend, ... }`), filled in the mock by the English literals it has today (never shown in the game) and in the game by `src/ui/play/words.ts` (the core's screens) or the lane's own file (the lanes' screens), each word a `tx('<surface>:<key>')` literal so `surfaces.mjs` finds it. A word a screen builds from data (a name, a count) is formatted in `src/ui/play/` with `tx(id, vars)`, never by joining English in the kit.

New ids go into one new text file per builder, made and wired by the core (in `src/core/text.ts`'s imports and in `ASSIGN`, `docs/world/play/surfaces.mjs:1160`): `docs/world/play/text/ui-core.json`, `ui-benches.json`, `ui-books.json`, `ui-crew.json`, `ui-menus.json`. A builder adds lines only to its own file. Each new line is written in its surface's voice under the text rules (`scripts/tests/text-habits.test.ts`, `docs/world/play/textlint.mjs`): plain, no quips, no aphorisms. `docs/world/play/text/_surfaces.json` is generated: after a change, run `node docs/world/play/surfaces.mjs` and commit it; on a merge conflict in it take either side and run the script again. It is the one file two builders may both change, because nobody writes it by hand.

Folded here: "Sells for 1 coins" (map fault 6). Prices are drawn as a figure and the jar mark (`{lees}`) and need no word. Where a count meets a word (`fall:lost`, `tip:sells_for`, `hud:coins` where it survives), the builder adds a singular id beside the plural and chooses by n.

### 1.9 The readout for scripts: `window.T.ui`

Tests and smokes read what a screen shows without web elements. The host installs a `UiReadout` on every page at `window.T.ui` (it makes `window.T = { ui }` when there is no `T` yet; `installDevTools` assigns into the existing object instead of replacing it, `src/dev.ts`). It reads only what is drawn and presses nothing itself, so it is no harness question and is safe on a page without `--harness`; a script that tested `window.T` for the dev tools tests `window.T?.game` instead (the core greps `scripts/` for it).

Each node may carry `read?: Read`, set by the parts, not by screens: `{ text?: string; label?: string; slot?: { store: string; i: number; key: string | null; n: number }; field?: { value: string; placeholder: string; password: boolean }; on?: boolean; disabled?: boolean }`. `text` and `label` are the words as drawn (after cutting, with the cut). The core sets `read` in `parts/button.ts` (label, disabled), `slot.ts` (slot), `controls.ts` (field, checkbox's `on`), `well.ts` (each row's text), `tabs.ts` (label, `on` for the chosen), `book.ts` and `menu.ts` (headings, rows), `notices.ts` (toast, banner lines), `plates.ts` (readout lines, chat lines, roster rows, tags), and the text helpers of `screens/play/common.ts` (`ink`, `lit`, `inkRight`, `smallInk`). A lane's screen built from parts is readable with no work.

```ts
export interface UiReadout {
  open(): { window: string | null; menu: string | null; over: string[]; chat: boolean; title: boolean; play: boolean };
  ids(prefix?: string): { id: string; shown: boolean }[];          // every placed node with an id
  rect(id: string): { x: number; y: number; w: number; h: number } | null;   // CSS pixels, whole node, for page.mouse
  text(id?: string): string[];                                     // the lines under a node (or the whole open screen), reading order
  slots(store?: string): { id: string; store: string; i: number; key: string | null; n: number }[];
  field(id: string): { value: string; placeholder: string } | null;
  buttons(): { id: string; label: string; disabled: boolean }[];
  hud(): { chat: string[]; roster: string[]; tags: string[]; toast: string[]; prompt: string | null; tracker: string | null };
  frame(): ReturnType<Root['gridFrame']>;                          // the painted grid, for the pixel check of the play pictures
}
```

Ids follow one convention so a script names them without knowing the screen: a slot is `<store>.<i>` (as `Bench` already names them, `screens/play/common.ts:96`), a button `btn:<name>` (`btn:sort-pack`, `btn:rise`, `btn:leave`, `btn:join`), a field `field:<name>` (`field:search`, `field:world-name`, `field:seed`, `field:address`, `field:name`, `field:password`, `field:chat`), a pattern cell `pattern:<r>`, a row of a list `row:<list>.<key>` (`row:worlds.<world id>`), a tab `tab:<name>`. The HUD's root is `hud`, and `text()` with no screen open reads it; its hotbar cells are the slots `hotbar.<i>` (store `hotbar`, since the pack's own `bar.<i>` stand over them while it is open), the boss and event bars `boss.<i>`, the readout of what is looked at `look` with its second line `look.line` (the words without the check or cross) and what E does `look.use`; `hud().prompt` is the lone prompt, else `look.use`, else `look.line`. The tooltip is painted over every layer and reads as the node `tip`, a line to each wrapped row. Scripts press with real input at `rect(id)`'s centre (`page.mouse`, `page.keyboard`), so the presses go through the same route as a player's.

Where every reader of the map's section 6 moves:

| Reader | Moves to |
| --- | --- |
| `scripts/golden/golden.mjs:56`, `fixtures/legacy.mjs:130,202,318-321` (`R.winOpen`, `closeWin`) | `T.ui.open().window !== null`, through `scripts/golden/ui.mjs` (1.10) |
| `golden.mjs:57`, `scripts/tpfar.mjs:48` (`T.game.menu.dead`) | kept: `game.menu` is the `GameMenuApi` with `dead`, `open`, `pause()`, `escape()` |
| `golden.mjs:48` (`T.game.quests.index`) | kept: `QuestView` is not a drawing |
| `golden.mjs:118-120, 155-167, 290-338` (hover a slot, Digit9, `invView`, clicks with left, right and Shift, `page.fill('#win input.search')`, `#book [data-r]:not(.hidden)` count) | `ui.mjs`: `slot(store, i)` by `T.ui.rect('<store>.<i>')`, `type('field:search', text)` by a press on the field and `page.keyboard.type`, `T.ui.ids('pattern:')` shown count |
| `golden.mjs:404-406` (`button:has-text("Rise again")`) | `ui.mjs`: `press('btn:rise')` |
| `frames.mjs:54-57`, `perf.mjs:28-30`, `tpfar.mjs:12-14`, `closetab.mjs:48-51` (Begin, New world, world name, seed, Create world) | `press('btn:new-world')`, `type('field:world-name')`, `type('field:seed')`, `press('btn:create')` (lane D moves them) |
| `closetab.mjs:33,138-140`, `sameworld.mjs:19-50`, `twotab.mjs:49-80` (world rows, Delete and "Delete it?", the loading line, the warn line) | `T.ui.ids('row:worlds.')`, `T.ui.text('row:worlds.<id>')`, `press('btn:delete')`, `T.ui.text('loading')`, `T.ui.text('title.warn')` (lane D) |
| `scripts/tests/server.test.ts:241-377` (in play, join fields, Join, Cancel, Back to the title, Save and quit, the loading line, the saved line, the reconnecting text) | `T.ui.open().play`, `field:address` (absent when served), `field:name`, `field:password`, `btn:join`, `btn:cancel`, `btn:back`, `btn:leave`, `T.ui.text('loading')`, `T.ui.text('pause.saved')`, `T.ui.text('lost')` (lane D) |
| `scripts/playerview.mjs:75-77` (chat rows) | `T.ui.hud().chat` and `T.ui.rect` of each `chat.<n>` line node (lane C) |
| `playerview.mjs:103,193` (`T.game.hud.social`) | kept: `PlayHud.social` |
| `playerview.mjs:142,156` (roster text) | `T.ui.hud().roster` (lane C) |
| `playerview.mjs:144` (`.float.tag` texts) | `T.ui.hud().tags` (lane C) |
| `src/dev.ts:60,76` (`game.menu.open`, `g.hud.setVisible`) | kept names |
| `scripts/tests/social.test.ts:21` (pure tag functions from `src/ui/hud.ts`) | the core moves `TAG_LOOK, TAG_R, hudKey, pingAt, screenAt, tagFill, tagSight, tagText` to `src/ui/play/tags.ts` and the import with them; lane C owns that file after |
| `scripts/tests/folk-trade.test.ts:24-29` (reads `src/ui/windows.ts` as text) | reads `src/ui/play/shop.ts` (the core points it there when it writes the stub with `TRADE_LINES`) |
| `scripts/tests/journal.test.ts:9`, `scripts/scenarios/codex.ts:7` | `src/ui/models/journal.ts`, `src/ui/models/codex.ts` (lane B moves the models and both imports) |
| `scripts/tests/text.test.ts`, `surfaces.mjs` file constants | each builder edits the constants that name its own files when it moves or deletes them, and regenerates |

### 1.10 The driver every timed run uses

`scripts/golden/ui.mjs` (the core's) is the one place golden, legacy and the play pictures press the interface: `openPack()`, `closeWin()`, `winOpen()`, `slot(store, i, { button, shift })`, `hoverSlot(store, i)`, `type(id, text)`, `press(id)`, `patterns()`, `rise()`. Each asks the readout first; while a window is still a web stub (its `PlayWindow.web`), it falls back to today's DOM selector for that window. So golden and legacy need no edit when lane A turns the chest and furnace into kit screens, provided lane A keeps the id convention of 1.9. When no stub is left, the integrator deletes the fallback.

---

## 2. Every screen and HUD piece

The map's section 2, row by row. "Mock" is the `?screen=` name; "Diagram" a heading of DIRECTION section 6 or a part of section 5, or a heading of section 3 here. Ops are the `InvOp`s of `src/sim/invops.ts` and messages of `src/net/protocol.ts`; "table 7" is the hand of 1.6. Files are under `src/ui/play/` with their kit screen under `src/ui/kit/screens/`.

### 2.1 Windows

| Screen | Mock / diagram | Reads | Sends | Files | Lane |
| --- | --- | --- | --- | --- | --- |
| Pack, Body tab | `pack`, `pack-full`, `pack-empty`; "Pack, with the body panel" | `inv` (slots, armor, acc, craft, cursor, coins), `stats` (level, xp, points, attrs, totals, set line) | table 7; `spend {a}`; `sort {w:0}` | `pack.ts`; `kit/screens/pack.ts` | core |
| Pack, States tab | `pack-states`; "States chosen" | `statesModel({buffs, rpg})` | none | `pack.ts` | core |
| Pack, Making tab (2 by 2) | `pack-making`; "Making chosen" | `recipes('hand', 2)`, `canAfford`, grid match | `lay {r}`, `book {r, max}`, `out {all}` | `pack.ts`, `making.ts`; `kit/screens/play/making.ts` | core |
| Pack, Skills tab | opens the skill tree | | | `pack.ts` (the tab), `skills.ts` (the window) | core, B |
| Skill tree | `skills`, `skills-friend`; "Skill tree", corrected in 3.10 | `skillsModel(inv, stats, roster, seat, own)` | `learn {n}`, `letgo {n}`, `keep {n}` | `skills.ts`; `kit/screens/skills.ts` | B |
| Workbench, Anvil, Line Frame | `workbench`, `anvil`, `lineframe`; "Workbench, Anvil and Line Frame" | as the pack with `recipes(station, 3)`; station tabs from built stations (`windows.ts:236-248`) | table 7, `lay`, `book`, `out` | `containers.ts` (`stationWindow`); `kit/screens/workbench.ts` | A |
| Joining Bench | `joining`; "Joining Bench" | as a station, station `joining` | as a station | `containers.ts` (`joiningWindow`); `kit/screens/joining.ts` | A |
| Chest (and a store chest) | `chest`; "Chest"; the share in 3.8 | `box.s` (27) | table 7 with `box`; `takeAll`, `stash`, `sort {w:1}` | `containers.ts` (`chestWindow`); `kit/screens/chest.ts` | A |
| Five furnaces | `furnace-stone` ... `furnace-kuranga`; "The five furnaces" | `forge.data {s, burn, burnMax, prog, need, level, rev}`, the works list from `recipes` of the forge | table 7 into `ore fuel out` | `containers.ts` (`furnaceWindow`); `kit/screens/furnace.ts` | A |
| Sealed Bench and the benches | `rework`; "Reworking bench", corrected in 3.11 | `reworkModel(box, inv, name, sync.waiting('work'))` | table 7 into `piece bars fuel quench`; `work` | `containers.ts` (`benchWindow`); `kit/screens/rework.ts` | A |
| Shop, Buy and Sell, with the said line | `shop`, `shop-deserter`; "Shop" | `goods(npc, flags)`, `inv.coins`, `sold`, `shopModel(...)`, the said line (`said`, else `folkHour`, else a line, `windows.ts:752-764`) | `buy {k, bulk}`, `buyBack {id}`, `quick` sells (table 7 Shift) | `shop.ts` (`shopWindow`); `kit/screens/shop.ts` | A |
| Shop, Asked tab | 3.5 | `shopModel.ask`, `.give` | `give {a}` | `shop.ts` | A |
| Shop, Sit tab | 3.5 | `shopModel.sit` from `sitList` | `sit {npc, n, x, z}` | `shop.ts` | A |
| Fire window: trade and the walkers | 3.4 | `shopModel(... fireAt(...)).fire` | `give {a: 8}`, `give {a: 9}`, `walk {id}` | `shop.ts` (`fireWindow`); `kit/screens/fire.ts` (new) | A |
| Journal, Guide | `journal`, `journal-later`; "Journal" | `journalModel(quests.index, flags, rpg, inv)` | none | `books.ts` (`journalWindow`); `kit/screens/journal.ts` | B |
| Journal, Asked (and Tonight) | 3.2 | `journalModel.asked`, `.tonight` | none | `books.ts` | B |
| Journal, Standing | 3.1 | `journalModel.standing` (`standingModel`) | none | `books.ts` | B |
| Journal, Crew | `journal-crew`; "Journal" (Crew) | `social.list()`, roster, worn from `PlayerInfo.armor` | none | `books.ts` | B |
| Known: codex and bestiary | `codex`, `codex-*`; "Codex and bestiary", corrected in 3.3 | `codexModel(flags)` with `beastNotes`, the `elders` mirror | none | `books.ts` (`knownWindow`); `kit/screens/codex.ts` | B |
| World map, marks, travel, store tab | `map`, `map-store`; "World map", corrected in 3.9 | `mapModel(g.mapInput(tab, scale))` | `mark {d,x,z,i}`, `unmark {id}`, `travel` | `map.ts` (`mapWindow`); `kit/screens/map.ts`, `kit/parts/chart.ts` (new) | C |
| Tooltip of an item | `tooltips`; 5.12 | `tipModel` with palette fields added (`nameC`, `lines: {text, c}[]`, `frame`, `named`) beside the HTML fields, which go with the web windows | none | `stack.ts` | core |
| Tooltip of a pattern | 5.12; play-screens "Making" | the recipe, `inv` counts | none | `stack.ts` | core |
| Held stack on the pointer | 5.22 | `inv.cursor` | none | `hand.ts` (`ui.held`) | core |

### 2.2 HUD

| Piece | Mock / diagram | Reads | Sends | Files | Lane |
| --- | --- | --- | --- | --- | --- |
| Hotbar, selection, cooling shades | `hud`; H21, 5.16 | `inv.slots[0..8]`, `inv.sel`, `stats.salveCd`, `invc.recallT` | `sel` from 1-9 and the wheel (in the tick, unchanged) | `hud.ts`; `kit/screens/play/hud.ts` | core |
| Life, hunger, arm pips; level; practice strip; defence and lees | H15 to H20, 5.15 | `stats.hp/maxHp/hunger/mana/maxMana/level/xp/def`, `inv.coins` | none | `hud.ts` | core |
| A blow taken; a blow from a side; crossing a gate | DIRECTION 2 washes; HUD "A blow from a side" | `hurt` message angle; `game.portalHud` | none | `hud.ts` (the frame wash and the gate wash); `crew.ts` `worldMarks` (the wedge) | core, C |
| Crosshair, hit and crit | H12, 5.28 | `fx h` | none | `hud.ts` | core |
| Readout and prompt (with "Click to resume") | `hud-look`, `hud-block`, `hud-talk`; H4, H13, 5.27; the fitted stone in 3.7 | the tick's ray (`game.ts:493-513`), `rayHitMobs`, block `use`, `rules.canHarvest`, the lock state | none | `hud.ts` | core |
| Compass with winds, home, fall, guide, friends, pings, asks, coordinates, night | H1, H2, 5.26 (ping and ask kinds added, 3.6) | `player.yaw`, `spawn`, `deathAt`, `quests.target`, `social.members/pings`, `hudModel.askPips`, `clock`, the Coordinates setting | none | `hud.ts`; `kit/parts/plates.ts` | core |
| Site line and an older animal's first line | 3.6 | `siteSight`, `hudModel.elderUp` | none | `hud.ts` | core |
| Boss bar, the older animal's bar, the world event | `hud-fight`; H3, 5.18 | `ents.boss()`, `hudModel.bossMarks`, `hudModel.elderBar`, `eventLabel`, `eventProgress` | none | `hud.ts` | core |
| Held great stones | 3.6 | `hudModel.held` | none | `hud.ts` | core |
| Guide's step | H8 | `quests.tracker()` | none | `hud.ts` | core |
| Status frames | H6, 3.7 | `statesModel` rows with an icon (bad and good) | none | `hud.ts` | core |
| Crew list | H5, 5.24, 3.7 | `social.list()`, friends' life from `ents.player(slot)` | none | `hud.ts` | core |
| Toasts (one at a time, equal ones folded) | H7, 5.17 | `game.toast`, `fx t` | none | `hud.ts`, `tones.ts` | core |
| Pickups feed, "Saved", held name | H9, H10, H14 | `fx u`, `saved`, `inv.held()` | none | `hud.ts` | core |
| Banner | 5.28 | `fx n`, the no-save banner | none | `hud.ts` | core |
| Chat lines | H11, 5.23 | `social.lines`, `chatRev` | none | `hud.ts` draws, `crew.ts` `chatLines` feeds | core, C |
| Chat open (entry) | `chat`, `hud-chat`; "Chat, open" | `social.lines`, sent history | `chat {text}` or a `/` command (`game.cmd`) | `crew.ts` (`chatEntry`); `kit/screens/chat.ts` | C |
| Roster | `roster`; 5.24 | `social.list()`, `stateWord`, `realmName` | none | `crew.ts` (`rosterMount`); `kit/screens/roster.ts` | C |
| Name tags over players and townsfolk | 5.25 | `ents.players`, `ents.mobs`, `tagText`, `tagFill`, `tagSight` | none | `crew.ts` (`worldMarks`), `tags.ts` | C |
| Pings in the world | 5.25 | `social.pings` | V: `act {t:'ping'}` (key table, core) | `crew.ts` | C |
| Floating numbers, townsfolk lines | HUD "Floating numbers" | `fx f`, `fx sy` | none | `crew.ts` | C |
| Listen marks, Spotter marks | 3.6 | `hudModel.listen`, `.spots` | none | `crew.ts` | C |
| Fall screen | `fall`, `fall-alone`; "The screen at a fall" | cause, lees shed, place | `respawn`; Leave: `respawn` then `quit` (`game.ts:364`) | `menus.ts` (`createGameMenu`); `kit/screens/fall.ts` | D |
| Pause, settings, controls in play | `pause`, `pause-server`, `pause-unsaved`, `settings`, `controls-play` | `worldName`, `canSave`, `lastSave`, `session.local`, `Settings` (`localStorage['cairnlight.settings']`, the old `uiScale` fraction read as Auto) | `save`, `bye`, `pause {on}` | `menus.ts`; `kit/screens/pause.ts`, `settings.ts`, `controls.ts` | D |
| Loading in play (raising, crossings) | `loading`, `loading-server` | `world.counts().meshed / 49`, the stage | none | `menus.ts` (`loadingMenu`); `kit/screens/loading.ts` | D |
| Debug plate | HUD "Shows" (F3) | `game.debugLines()` | none | `menus.ts` (`debugPlate`) | D |
| Reconnecting line, Back to the title | the loading screen's line, a menu button | the transport | | `menus.ts` (`lostLine`), `src/main.ts` | D |
| Title over a live view, worlds, new world, join, joining | `title`, `title-unsaved`, `worlds`, `worlds-empty`, `new-world`, `join`, `join-*`; "Title" to "Join a server" | `listWorlds`, the warn line, the server's `/info` | play, delete, create, join | `menus.ts` (`createTitle`); `kit/screens/title.ts`, `worlds.ts`, `new-world.ts`, `join.ts` | D |

Not carried, on purpose: the low-life vignette and the portal veil as CSS gradients (banned; the pips say low life, the gate wash says the crossing), name tags fading by CSS opacity (map fault 12: a tag is shown or not), the sleep fade (no game behaviour behind it today).

---

## 3. Screens step 5 added

Each is drawn in the manner of DIRECTION section 6: a wireframe (one character 3 units, one line 6 units: a picture), a table (the measure) and lines. Built only from section 5's parts and section 2's palette. Three new marks are drawn here to the unit (3.12); there is no other new part. A word in quotation marks is the line's sense; its id and its final wording are the builder's, under the text rules.

### 3.1 Journal, Standing: a spread to each people

The Standing tab of the journal (G1's third tab, the banner). One spread to each people, householders first; Left and Right turn between them, as any spread. Coordinates from the book's top left (298 by 186).

```
+-------++------++-------++------+
| guide || ask  ||STAND  || crew |
#================================================================================================#
#   "N1"                                    "N2"#   "N11"                                        #
#   ----------------------------------------    #   ------------------------------------------   #
#   "N3 holds, two lines"                       #   [N13 rows                                ]   #
#                                               #   [                                        ]   #
#   "N4"                              "N4b"     #   [                                        ]   #
#   [N5 channel, notches segments           ]   #   [                                        ]   #
#   ===N6                                       #   [                                        ]   #
#   "N7"                                        #   [                                        ]   #
#   "N8 two lines"                              #   [                                        ]   #
#                                               #   [                                        ]   #
#   "N9"                                        #   [                                        ]   #
#   "N10 two lines"                             #   [                                        ]   #
#                                               #                                                #
#   [G5]               "G6"                     #                     "G13"               [G12]  #
#================================================================================================#
```

| | Part | x | y | w | h | What |
| --- | --- | ---: | ---: | ---: | ---: | --- |
| N1 | text | 15 | 13 | 126 | 10 | the people's name, as the codex names them ("Householders", "Marujan"), ink |
| N2 | rule | 15 | 24 | 126 | 1 | rule in `clay.sh` |
| N3 to N13 | flow | 15 | 27 | 126 | to the page's foot | (corrected in the critics' repair) The blocks run down the page whole and on to the next page, and the next spread, where they do not fit: `holds` in ink.faded, wrapped whole; "Standing" with "2 of 4" right-aligned and the channel 11 under it, cut into `notches` segments, a segment filled in `ember` for each notch held and the next segment filled from its left in `ember.dk` as far as `toward`; "What each notch opens" as a heading with a rule, and a row to each opening with the Guide's step marks (G4) 3 apart; then "Raised by" and "Lowered by" as headings, a row to each deed hung from a dot of ink.faded, wrapped, 2 apart. A heading stands on the page of the row after it, and a spread run on from the one before names the people again over its left page. Cut at two lines, "Raised by" and "Lowered by" lost four of every six deeds; a line of ember under the strip read as a stray mark |
| G5, G6, G12, G13 | turn, text | | | | | as the Guide's spread |

- **Shows.** Where the crew stands with each people, what moves it and what each notch opens. The mock's five segments for both peoples are corrected to `notches` (DESIGN 6.10). Only the next opening was named on the mock's page; the list of all of them was the step 5 drawing's and is kept.
- **Clickable.** Tabs, page arrows.
- **Keys.** As the journal.
- **First.** The householders' spread.
- **Model.** `PeopleView` as it is.

### 3.2 Journal, Asked (with Tonight)

The journal's second tab, the note mark, named "Asked" (`names.json` `ui:asked`), not "Bounties". The mock's "Take" and "Leave" are gone (map fault 2): the game has no op to take or leave an ask; an ask is met by carrying and giving at the asker's window (3.5).

```
#================================================================================================#
#   "A1"                                    "A1b"#  "A5"                                         #
#   -----------------------------------------    #  "A6"                                         #
#   "A3 Tonight rows"                            #                                               #
#   -----------------------------------------    #  "A7 said, four lines"                         #
#   .----. "A4 title"                            #                                               #
#   |slot| "state line"                          #                                               #
#   '----'                                       #  "A8 where, two lines"                        #
#   .----. "title"                               #                                               #
#   |    | "state line"                          #  "A9 carry"                                   #
#   '----'                                       #  [A9b channel        ]                        #
#                                                #  "A10 pay"                                    #
#                                                #  "A11"                                        #
#   [G5]               "G6"                      #                     "G13"               [G12] #
#================================================================================================#
```

| | Part | x | y | w | h | What |
| --- | --- | ---: | ---: | ---: | ---: | --- |
| A1 | text | 15 | 13 | 90 | 10 | "Asked", ink |
| A1b | text | 105 | 13 | 36 | 10 | how many are open, "2 open", ink.faded, right-aligned to x 141; left out with none |
| A2 | rule | 15 | 24 | 126 | 1 | `clay.sh` |
| A3 | rows | 15 | 27 | 126 | 10 each | one row to each of `tonight`, two at most: "Tonight" in ink.faded on a line of its own, then each stone and its sitter in ink from the margin, "Nihān stone, Sukhā", wrapped to two lines rather than cut (hung right of "Tonight", a second line read as a second column); an ask's title 2 right of its slot, balanced over its lines when it needs three, so that no "under a" stands alone between two full lines; a list of the Standing pages run on over the spine or a leaf takes its heading again; a rule of `clay.sh` 2 under the last; nothing while no stone is held |
| A4 | rows | 15 | 27 (or 3 under A3's rule) | 126 | 20 each | one row to each `AskedRow`: a clay slot of the page at 0, 1 with `icon` (below), or with no icon the note mark flat in `clay.dk`; the title at 21, 1 in ink, wrapped to three lines at most, the row 10 taller for each line past the first; under the title how it stands, in words: an open ask that wants things, "5 of 12" in ink.faded (`growth.dk` once all is carried); an open ask that sends one somewhere, how far and which way, "212 m east"; met, told and lapsed, the state's word (`line`) in ink.faded. The chosen row has the band of `clay.face` (DIRECTION decisions, "Rows written on a page"). As many whole rows to a page as stand above its foot; more turn onto the next spread's left page. A title cut at one line lost what was to be broken and where |
| A4e | text | 15 | 27 | 126 | 20 | with no ask, "Nobody has asked anything yet" (`NONE_YET`), ink.faded |
| A5 | text | 157 | 13 | 126 | 10 | the chosen ask's title, ink |
| A6 | text | 157 | 24 | 126 | 10 | who asks, "For Kammār", ink.faded |
| A7 | text | 157 | 37 | 126 | 40 | `said`, ink, whole sentences, four lines at most, a first sentence too long alone cut with `…` |
| A8 | text | 157 | 81 | 126 | 20 | where to, for an ask with `where`: the compass mark (`WHERE_MARK`, ink) at 0, 0 and at 12 the place and how far and which way, "Ruin pit: 212 m east", wrapped to two lines, never cut before the second (as G10). Left out for an ask that wants things, and A9 moves up to 81 |
| A9 | text | 157 | 105 | 126 | 10 | for each carried kind (two at most), "You carry 5 of 12" (`carryLine`), ink, `growth.dk` once that kind is all there |
| A9b | gauge | 157 | 117 | 80 | 7 | under each carry line, its rim 2 under the words' descenders: a channel 80 long filled in `ember`, cut in segments when `need` is 12 or less; a second kind's line and channel follow 4 under |
| A10 | text | 157 | 141 | 126 | 10 | the pay, "Pays 40" and the jar mark, ink; tokens as "Pays 2 Ash Tokens" in words |
| A11 | text | 157 | 151 | 126 | 10 | what to do next, ink.faded: an open ask that wants things, "Give it at Kammār's window"; an ask that is told, "Paid when you talk to Kammār"; else nothing |

- **Shows.** What householders and the Marujan ask of the crew, how far along it is, and tonight's held stones.
- **Clickable.** A row chooses it. Tabs, page arrows. No button.
- **Keys.** As the journal; Up and Down move the choice.
- **First.** The first open ask chosen.
- **Model.** `AskedRow` gains `icon: string | null` (the first carried thing's item key, else null) and `pay` stays a word; the builder also needs the player's place for A8's distance, which `PlayGame.player` gives. No meaning changes.

### 3.3 Older animals in the bestiary

Known's Creatures tab (X1's first) holds, after the creatures' spreads, one spread "Older animals" for every older animal the tables name. Each is a subject of Creatures with the steps `sight` and `kill` only (DESIGN 8.9).

Left page: as X2 and X3, the heading "Older animals" with "2 of 9" right-aligned in ink.faded; the entry slots seven to a row, as many as there are older animals (two rows for nine); a kind not yet seen shows its mask (X3). Under the last row, 4 below, two lines in ink: "Each grew old in one place. The first sort do not come back." (the builder words it).

Right page, for the chosen older animal:

| | Part | x | y | w | h | What |
| --- | --- | ---: | ---: | ---: | ---: | --- |
| E5 | text | 157 | 13 | 126 | 10 | the name, ink (X5) |
| E6 | text | 157 | 23 | 126 | 20 | whose word the name is (X6), where the tables say |
| E7 | well | 157 | 35 | 24 | 24 | the picture well (X7) |
| E8 | rows | 185 | 35 | 98 | 30 | three facts, label in ink.faded and value in ink: "Found: a ruin's pit" (its site, from the site kind's name); "Sort: first" or "Sort: second"; and while the crew has killed one of its sort at a site, for the first sort "Killed: day 12" and for the second "Back in 3 days" (from the `elders` mirror's day and the clock) |
| E9 | slot | 157 | 63 | 18 | 18 | "Drops" in ink.faded 4 under the well at 157, 63, and 11 under it the raw remains in a slot of the page's clay, the item's name and "Loosens fitted stone. A quench at a bench." as its tooltip (two grey lines; ids of the builder). Shown once `kill` is known; until then the facts keep a "Drops: ?" line in ink.faded |
| E10 | text | 157 | 96 | 126 | 65 | the two steps, `sight` and `kill`, as paragraphs (X9), then "One more to learn" in ink.faded when `kill` is not known; after the kill step, 4 under it, `notes` (`beastNotes`): "Yields to" and "Turns" each as a label in ink.faded and its kinds in ink on one line, then the matter note in ink.faded, cut with `…` at y 161 |

- **Shows.** Where each older animal is found, whether the crew has killed it, and what its remains open.
- **Model.** `SubjectView` (moved to `src/ui/models/codex.ts`) gains `elder: { sort: 1 | 2; site: string; killedDay: number | null; backIn: number | null; remains: string } | null`, filled from `src/data/mobs.ts` (the tag `elder`), the site table and `rpg.elders`; and `list: 'beast' | 'codex' | 'elder'` gains `elder` so the spread is found. The map's older-animal marks read the same mirror (3.9).

### 3.4 The fire window: trade and the walkers

The window of a fire of the sand country (`open {mode: 'shop', npc: 'fire'}`, `game.ts:246`). The shop's family with no goods: clay, the well of rows, the pack under it. Size 176 by 193. Anchor: centre of the screen.

```
#==========================================================#
#  "F1"                                          "F2"      #
#  +---------------------------------------------------+   #
#  | F3 well: three rows                               |   #
#  |                                                   |   #
#  |                                                   |   #
#  +---------------------------------------------------+   #
#  "F4"                                                    #
#                                             +--------+   #
#  "F5"                                       +-F6-----+   #
#  .----..----..----..----..----..----..----..----..----.  #
#  |F7  ||    ||    ||    ||    ||    ||    ||    ||    |  #
#  '----''----''----''----''----''----''----''----''----'  #
#  ...                                                     #
#  .----..----..----..----..----..----..----..----..----.  #
#  |F8  ||    ||    ||    ||    ||    ||    ||    ||    |  #
#  '----''----''----''----''----''----''----''----''----'  #
#==========================================================#
```

| | Part | x | y | w | h | What |
| --- | --- | ---: | ---: | ---: | ---: | --- |
| F0 | slab | 0 | 0 | 176 | 193 | clay slab |
| F1 | text | 8 | 6 | 96 | 10 | the fire's name (`FIRE_SHOP`'s name); its tooltip what they said on opening, in root.4 |
| F2 | text | 104 | 6 | 64 | 10 | the tokens carried, right-aligned to x 168, in words with the count: "3 ash tokens", "1 ash token" (two ids, chosen by n) |
| F3 | well | 8 | 18 | 160 | 58 | a dark well of up to three list rows 18 tall (5.8), no track: **Fuel** (with `fuel`): the coal icon, `labels.fuel` ("Fuel for tokens"), right-aligned 6 from the inner edge "16 {right} 1" in salt, the fuel `per` token; its tooltip "You carry 40 that burns" and "16 for each token" in root.4; a row that cannot be used (5.8: icon flat in root.4, words in root.4) while `have < per`, its tooltip ending in `blood.lt` with why. **A night** (with `fuel`, which is the same notch): the token's icon, `labels.night` ("A night inside the light"), right-aligned "1" and nothing else; a row that cannot be used unless `night`, its tooltip saying why in `blood.lt` ("By night, for one token"). **Walk** (with notch 4): the raider's head from the codex art, `labels.walk` ("Walk with me"); a row that cannot be used unless `walk`, its tooltip `why` in `blood.lt`, or "By day only" by night. With no row open, the well says in root.4 "Nothing to trade with them yet" |
| F4 | text | 8 | 79 | 160 | 10 | the mouse mark and "trade", in ink.faded, as the shop's H3 |
| F5 | text | 8 | 98 | 40 | 10 | "Pack" |
| F6 | button | 112 | 94 | 56 | 14 | "Sort pack" |
| F7 | slots | 8 | 109 | 162 | 54 | the pack, nine by three |
| F8 | slots | 8 | 167 | 162 | 18 | the hotbar row, four under the pack |

- **Shows.** What a fire trades for and whether two of its people will walk with the player by day. The pack shows the fuel carried and the tokens.
- **Clickable.** A row: fuel sends `give {a: 8}`, a night `give {a: 9}`, walk the message `walk {id: walkId}` (as `windows.ts:721-723`), then the window closes on walk as today. Slots and Sort pack.
- **Keys.** E or Esc closes. Up and Down move along the rows; Enter presses one. Tab walks rows, pack, hotbar, Sort.
- **First.** Focus on the first row that can be used.
- **The walkers.** Once they walk, they are seen in the world; the HUD draws nothing more for them. A name tag for a walker (as a townsperson's, 5.25, no flag) would need the creature's `with` in the snapshot, which the wire does not carry: written in `pad/s6/needs-sim.md` by lane A and left out.
- **Model.** `FireShop` as it is.

### 3.5 The shop's Asked and Sit tabs

The shop keeps its two tabs and gains two, standing out of its left edge at the same pitch: T3 "Asked" (the note mark) at -18, 46 while `shopModel.ask` is not null, and T4 "Sit" (the stone mark, 3.12) at -18, 69 while `sit` is not null. The title (H1) names the chosen tab as it does now: "Kammār, asked", "Kammār, sit". The pack (H5 to H8) stays under each.

**Asked chosen.** The well's place (8, 18, 160 by 92) holds the ask written on the clay, not a well:

| | Part | x | y | w | h | What |
| --- | --- | ---: | ---: | ---: | ---: | --- |
| K1 | text | 8 | 18 | 160 | 10 | the title, ink |
| K2 | text | 8 | 30 | 160 | 30 | `said`, ink.faded, three lines at most, whole sentences |
| K3 | text | 8 | K2's foot + 8 | 160 | 10 | (corrected in the critics' repair: the rows K3 to K7 follow one another, 8 between groups, where fixed rows left two bands of 25 empty clay; the strip is the journal's own, `carryStrip`, ember in a clay channel, not a green one) for each carried kind (two at most), "You carry 5 of 12", ink, `growth.dk` once all is there |
| K4 | gauge | 8 | 76 | 80 | 7 | its channel, as A9b; a second kind 4 under |
| K5 | text | 8 | 99 | 108 | 10 | the pay, "Pays 40" and the jar mark, ink; for a met or lapsed ask the state's word in ink.faded in its place |
| K6 | button | 122 | on K5's row | 46 | 14 | "Give", a small clay button with its word, on the pay's row at the right margin whenever the ask stands: disabled while too little is carried, its tooltip "Bring what is asked, then Give"; none once the ask is met or lapsed. Drawn only while it could be pressed, the hint under it named a Give that was nowhere on the page |
| K7 | text | 8 | 8 under K6 | 160 | to 128 | only for an ask that sends one somewhere: where to, wrapped, in ink.faded; the keeper's fresh said line does not stand in its place on this page. The rows run on a rhythm of 4 inside a group and 8 between groups |

**Sit chosen.** The well (H4) lists `sit`: a row 18 tall to each `SitChoice`: the altar's block icon, the stone's name in salt, right-aligned 6 from the track the distance "212 m" in root.4; its tooltip `least` ("Takes Heartroot or stronger") in root.4. Pressing a row sends `sit {npc, n, x, z}` (`windows.ts:730`). H3 says in ink.faded "{lmb} ask them to sit there tonight". An empty list (`sit` is `[]`: open, but no held kind near) says in root.4 "No stone the crew has opened lies near".

- **Keys.** 1 to 4 pick a tab; the rest as the shop.
- **Model.** `ShopModel` as it is.

### 3.6 HUD: held great stones, the compass's pings and asks, the site line, Listen and Spotter marks

**Held great stones.** Each held stone (`hudModel.held`, two at most) takes the form of a world event's bar (H3, the `event` variant of `bossBar`): in the column under the compass, after the boss bar and the event, each 22 under the one above. The column holds four bars at most (boss, event, two stones: y 18, 40, 62, 84); the readout stands 4 under the last strip as H4 says.

| | Part | x | y | w | h | What |
| --- | --- | ---: | ---: | ---: | ---: | --- |
| S1 | text | 0 | 0 | 120 | 10 | the stone and its sitter, "Nihān stone, Sukhā", salt with shadow, cut at 120 |
| S2 | plate | 160 | 0 | 22 | 11 | the roads on a plate of `root.1` 11 tall with its corners left out, right-aligned to x 182, led by the chart's road mark (7 by 7) 2 in, then 3 on the count of all still to come by its roads in the face, in salt, in `ember.lt` while the player stands at a road (`here`); the map's list says it in words. The name is cut 4 short of the plate. Bare on the sky the roads read as a line of debug output; on the plate, each road's wind in letters run into its count, "N0 E1 S0 W2", still did, the only capital abbreviations on the HUD; "3 to come by road" in words cut the stone's name to "Maruhar Alta…" |
| S3 | strip | 0 | 11 | 182 | 5 | the thin strip of the event variant, filled by `hand` of 100 (`HAND.start`) in `arm` with its `arm.lt` top and `arm.dk` foot: the hand on the stone; segments as the event's |

The holding is a working that runs, but `ember` is the boss and event strips' own tone and three ember strips would read as three fights; `arm` is the hand, as the arm pips are the hand.

**The compass's pings and asks** (5.26 gains two kinds, map fault 1). A ping is the `PING` mark (9 by 6) in the pinger's seat colour; an ask is the ask mark (3.12) in `arm.lt`. Order of drawing: asks first, then pings, then the guide, home and fall marks, then friends' heads last, so a head is never under a diamond. A mark that would overlap a head by more than 3 units steps aside a unit at a time, up to 6, as marks already step aside from a wind's letter (`plates.ts:91-96`).

**The site line and an older animal's first line.** The `siteSight` line when the player stands at a site first seen, and `hudModel.elderUp` once when an older animal's bar first shows: one line of salt with its shadow on a strip of the chat wash (as H14), centred on the stage, 4 under the readout, for 4 s, cut when it goes. No plate: it is the held name's form, which already says "this just came".

**Listen marks** (`hudModel.listen`, edge marks): at the stage's edge in the mark's direction, the `PING` mark in root.4, its point toward the sound, 4 in from the edge. **Spotter marks** (`hudModel.spots`): over each spotted creature in view, the `PING` mark in `blood.lt`, 4 above its name tag's place. Both are drawn in `worldMarks` (lane C).

### 3.7 States strip, the party's frames, and the fitted stone in the readout

**Status frames (H6).** One frame to each `statesModel` row with an icon, bad and good, in the model's order (what harms first, then what helps; it is the HUD's order the pack's States tab already follows), from the right edge leftward at a pitch of 22. The frame is `statusFrame` (5.18) with the state's icon; its colour is `blood` for a state that harms and `growth` for one that helps (the meanings of section 2). Under it in the small face the time left as "0:38" in salt, in `blood.lt` under ten seconds, where the last frame blinks (`blinkOn`); a state counted in stacks (`spore`, `overdrive`) has its count in salt at the frame's bottom right as a slot's count, and no time. Five frames at most; with more, the fifth shows "+3" in the small face, centred, in salt. The HUD takes no pointer, so there is no tooltip: the pack's States tab says what each does and how it ends.

**The party's frames (H5).** Each row of the crew list is 5.24's (head, name cut at 48, life strip 25 by 4) and says the friend's state by a mark at 61, 2, 7 by 7, never by colour alone: fallen, the compass's `fell` mark; asleep, the night's crescent (`NIGHT_MARK`); away or loading, no mark but the head in the root's greys and the name in root.4, as the journal's Crew draws one who is away. The life strip shows `ents.player(slot)` life when the friend is in view, else the last life seen, else empty. A friend's own states (their burning, their spore) are not on the wire (`PlayerInfo` carries none): written in `pad/s6/needs-sim.md` by the core and left out.

**The fitted stone in the readout** (map fault 3; DIRECTION's "Keys and stores" said "Locked" and a key, which the game does not have). Looking at `fitted_stone`, the readout (5.27, 132 by 26) shows the block's icon and name on its first row, and on its second, in the manner of the ore line (`kit/screens/play/hud.ts:24-31`):

| Hand holds | Second row |
| --- | --- |
| an older animal's raw remains or great remains | no line of its own: the prompt (H13) takes the row, the use mark and "loosen the stone"; the thing in hand is named over the hotbar. A bare "{check} Will do" beside the cap said nothing of what would happen, and with the remains named it was cut |
| anything else | "{cross} Needs remains" in `blood.lt`, as a block's "Needs a stone pick"; no prompt (the block can still be dug, slowly, as any block) |

The lines first written here, "Your Mahatam Remains loosen it" and "Loosened by older animals' remains", were 173 and more units wide on a plate that holds 103 beside its slot (52 beside the cap): the readout showed "Your V…" and "Loosened by olde…".

`loose_stone` shows its name only. Both lines are new ids of `ui-core.json`; the game's toasts (`toast:fitted_weak`, `toast:fitted_loose`, `toast:fitted_sets`) stay as they are.

### 3.8 The chest's shares

The chest window does not change (DESIGN 9.12): a store chest already taken is a chest for storage, and the client does not know a chest is a store's. The share arrives as the host's toast (`toast:share`, "Your share: ..."), coloured `#f2c14e`; `toneOf` maps it to the frame `growth` (a gain), so it is a toast 160 by 42 whose first line takes `growth.lt` and whose list of things wraps onto the second line and is cut with `…`. It is folded with no other toast. The things go straight into the pack and show in it; they are not repeated in the pickups feed, which reads `fx u`.

### 3.9 The world map: travel, marks, held stones, older animals, fitted rooms

Corrections to DIRECTION's "World map (to come)". Its chart (W2), its title, its pointer line and its zoom stand.

**Travel.** The game travels only to the player's own near end (DESIGN 10.2: "No travel to a friend, to a mark, or to any place but the player's own near end"). So choosing a row in the list does not choose where Travel goes:

| | Part | x | y | w | h | What |
| --- | --- | ---: | ---: | ---: | ---: | --- |
| W6 | well | 184 | 18 | 120 | 96 | the list of 10.1's places and the crew, rows 11 tall, eight show, the track inside its right edge when they overflow; a row chosen centres the chart on it and nothing else |
| W9 | buttons | 184 + 15 i | 118 | 14 | 14 | the eight kinds of mark (point, house, danger, store, stone, gate, ore, path), each a small stone button (5.6) with the mark's 7 by 7 glyph at 3, 3; the kind a press on the chart will set is drawn pressed. Its tooltip names the kind |
| W10 | text | 184 | 136 | 120 | 10 | in ink.faded: the left mouse mark and "mark", the right mouse mark and "remove" |
| W7 | button | 184 | 152 | 120 | 16 | "Travel": enabled while `travel.can`; while cooling, disabled with "Cooling, 0:12" on its flat face in `stone.face` (W7's rule) |
| W8 | text | 184 | 172 | 120 | 30 | "Recall Stone to your bed" in ink, or, when it cannot, `{cross}` and `travel.why` in `blood.dk` ("No Recall Stone in the pack", "Not in a fight"); then on its own line how far and which way to the bed, "213 m north-east". In a store's tab the same, with no distance |

**Marks.** A left press on the chart sets a mark of the chosen kind there (`mark {d, x, z, i}`); a right press removes the nearest mark within 6 units (`unmark {id}`), as today (`mapView.ts:234-260`). DIRECTION's "a right click on the chart sets a ping there" has no op behind it and is not drawn; nothing a player could do before is lost. A mark is its 7 by 7 glyph framed in the setter's seat colour, `ember.lt` when the setter is not online.

**Held stones on the chart.** For each held stone in the realm shown: its reach as a ring of dots, each a 2 by 2 of `ember.lt` inside a `root.0` frame (4 by 4 in all), one every 6 units along the ring, no line; at each road's point the road mark (3.12) with its pending count in the small face in salt ringed in `root.0` (as the level, H18) to its right; the road the player stands at framed in salt.

**Older animals.** Each site whose `sight` step is known: the older-animal place glyph; drawn in root.4's greys while in `shared.elders` (killed, not yet back); its list row says "Killed" (`map.ui:killed`) in root.4 after the name.

**Near ends.** One's own bed is the `bed` mark in `growth.lt`; each friend's near end the same mark in their seat colour; their rows "Rook's bed" under Places.

**Fitted rooms in a store's tab.** A room of `rooms[]` with `fitted` and not `entered` is drawn on the rock as its outline only: a wall 2 units deep of `stone.lt` with a seam of `stone.sh` every 4 units and a `root.0` outline, no doorway, no floor. Entered, it is a room as any (W's store rules).

**Keys.** M or Esc closes; 1 to 8 pick a mark kind while the chart has focus; the rest as DIRECTION.

### 3.10 Skill tree: what the game's trees add

Corrections to DIRECTION's "Skill tree (to come)". The game has five trees (K's top tabs are exactly its five: Melee, Ranged, Crystal-work, Totem, Cutting) of eight nodes in four rows of two (`skillsModel`). The field (K3) lays a tree's rows from left to right as four columns 40 apart and its two nodes of a row 30 apart, centred in the well; at 320 wide and at 260 the whole tree shows and nothing pans. Square, cut and capped frames are `shape` (the capped one keeps the key `spiked`).

| | Part | x | y | w | h | What |
| --- | --- | ---: | ---: | ---: | ---: | --- |
| K2 | text | W - 158 | 6 | 150 | 10 | on one's own tree "3 to spend" in `growth.dk`, and while ranks are let go, after it in ink.faded, "2 back at dawn"; on another's as K2 says |
| K4 | text | 8 | 175 | W - 16 | 32 | as K4; the third line, on a node with ranks let go, says "1 let go: back at dawn, or Take back now" in ink.faded |
| K5 | button | W - 52 | 192 | 44 | 16 | "Take" while `take`; in its place "Take back" while `keep` and not `take` |
| K6 | button | W - 100 | 192 | 44 | 16 | "Let go", drawn only while `letgo`, on one's own tree, 4 left of K5's place |
| ranks | marks | | | | | each node's ranks as K's pips on their scrap of `root.0`; a rank let go (`gone`) is a hollow pip, its outline in `blood.lt` |

- **Clickable.** A node chooses it; "Take", "Take back", "Let go" send `learn {n}`, `keep {n}`, `letgo {n}`. A second click on the chosen node takes, as K says.
- **Keys.** As K; Backspace lets go a rank of the chosen node.
- **Model.** `SkillsModel` as it is; the node's index for the op is its place in `NODES` (the builder keeps it).

### 3.11 Reworking bench: the quench and what a working costs

Corrections to DIRECTION's "Reworking bench (to come)". The game's bench holds four things (`windows.ts:291-298`): the piece, the bars (`1 + floor(tier / 3)` of them, not one), the fuel, and an optional quench, which sets the odds (DESIGN 3.2).

| | Part | x | y | w | h | What |
| --- | --- | ---: | ---: | ---: | ---: | --- |
| Q1b | text | 108 | 6 | 60 | 10 | workings left, "11 left", ink.faded, right-aligned to x 168 (`rework.ui:left`) |
| Q5 | slots | 73 | 17 | 18 | 18 | the bars, bar silhouette, a stack (its count as any slot's) |
| Q16 | slots | 99 | 37 | 18 | 18 | the quench, the flask silhouette, joined to nothing: it may be left empty, as the pot's salt is |
| Q15 | text | 47 | 59 | | 20 | "Costs 2 Iron Bar, 1 Coal" (`rework.ui:costs`, with `needBars`) in ink; 10 under it what the quench does (`rework.ui:quench_<kind>`) in ink.faded, wrapped at x 168 to two rows whole (cut at one, "No quench: the hamme…" said nothing). The pack's heading stands at y 91, a row clear under the second row (beside it at 81 the two read as one line), the pack at 102 and the slab 184 tall |
| Q9 | bigslot | 128 | 13 | 26 | 26 | as Q9; its tooltip, while a working can be pressed, adds the odds: "Comes out worse: 12 in 100", "Comes out plain: 8 in 100" and "Likeliest: Keen, Lean, Heavy" in root.4 (`rework.ui:odds`, `rework.ui:likely`), so the odds are weighed where the piece is. Once a working has been answered it holds the piece whole as the working left it, in its grade and with its tooltip, until the piece is taken off the bench: with the silhouette still there, a working changed only "12 left" and was not seen to have done anything |
| why | text | 47 | 59 | 121 | 10 | while `why` (and a piece lies on the bench), in Q15's first line's place, `{cross}` and `why` in `blood.dk` |

While `working`, the piece slot is drawn with the refusal frame's shape in `ember` (a working that runs) and "Work it" is disabled, until `st` answers. Q2 (the remains built in) and the rest stand.

### 3.12 The three new marks

Drawn in the direction's codes (section 2). `K` `root.0`, `A` `stone.hi`, `G` `stone.lt`, `H` `stone.face`, `J` `stone.sh`, `M` `stone.dk`, `b` `arm.lt`, `y` `ember.hi`, `o` `ember.lt`, `O` `ember`.

The **stone** tab mark, 16 by 16, for the shop's Sit tab: a standing stone on one course, lit from the top left.

```
................
......KKKK......
.....KAGGHK.....
....KAGGHHJK....
....KGGHHHJK....
....KGHHHHJK....
....KGHHHJJK....
....KGHHHJJK....
....KGHHHJJK....
....KHHHJJJK....
....KHHHJJMK....
...KKKKKKKKKK...
..KJJJJJJJJMMK..
..KMMMMMMMMMMK..
..KKKKKKKKKKKK..
................
```

The **ask** compass mark, 7 by 7, a folded note in `arm.lt` (where to go, on dark):

```
KKKKKK.
KbbbbKK
KbKKbbK
KbbbbbK
KbKKKbK
KbbbbbK
KKKKKKK
```

The **road** chart mark, 7 by 7, a held road's post in ember:

```
KKKKKKK
KyyyyoK
KyoooOK
KyoooOK
KyoooOK
KoOOOOK
KKKKKKK
```

---

## 4. What is removed at the end, and the lint

### 4.1 How the old windows leave without two builders editing one file

The core cuts the shared web files before the lanes start, without changing what they do:

- `src/ui/windows.ts` becomes `src/ui/web/shell.ts` (the DOM `#win`, slots, `#cursor`, `#tip`, shared by what remains), `src/ui/web/containers.ts` (modes `chest forge bench shop`, lane A's) and `src/ui/web/books.ts` (modes `guide codex`, and the Practice and States drawings the stub of the skill tree shows until lane B lands, lane B's). The core deletes the modes `inv` and `station` with its pack.
- `src/style.css` is cut by the rules' owners: the HUD's and the pack's rules die with the core's work; `src/ui/web/containers.css`, `src/ui/web/books.css` and `src/ui/web/menus.css` are imported by the TS file that uses them (`import './containers.css'`), so deleting the TS file drops its CSS and nobody edits `main.ts` for it. `src/style.css` keeps only what the page needs with no interface in it (`html, body, #game, #ui` sizes, no font, no colour but the page's ground in a palette hex). The `tex` run's 69 lines that recolour the old windows die with them: on the merge, a conflict in `style.css` is settled by dropping those lines.
- `mapView.ts` injects its own style and is lane C's alone; `menus.ts`, `pixelfont.ts`, `titlescene.ts` (since replaced by `titleworld.ts`, the live world behind the title) and `debug.ts` are lane D's alone.
- Each file still drawing web elements for play carries `// uilint: pending <lane>` (or `/* uilint: pending <lane> */` in CSS) on its first line, and the lint skips it (4.3). `src/ui/web/shell.ts` goes when the last of `web/containers.ts` and `web/books.ts` is gone: the integrator deletes it. (Done at the merge of step 6: `src/ui/web/` and `src/ui/play/webwin.ts` are deleted, the page has no `#ui` element, and `src/style.css` holds only the page and the world's canvas.)

### 4.2 What is gone when every lane has landed

- Every web-element window and HUD piece: `src/ui/windows.ts` (as `web/*`), `hud.ts`'s DOM (its pure tag functions in `src/ui/play/tags.ts`), `chat.ts`, `roster.ts`, `codexView.ts` (models moved), `mapView.ts`, `skillsView.ts`, `statesView.ts`, `reworkView.ts`, `tipView.ts` (its model kept), `modelView.ts` if nothing uses it, `menus.ts`, `debug.ts`, `pixelfont.ts`, `titlescene.ts`'s DOM (the scene drawn behind the title through the root, lane D), `src/data/hudstyle.ts` (CSS gradient colours of the boss bars), the `#loading` boxes and the reconnecting banner in `main.ts` and `game.ts`.
- Every rule of `src/style.css` that styled them, and the `web/*.css` files.
- The system typeface and the web font: `pixelfont.ts`'s `Peopls Text` face built at load, every `font-family`, every `font:` shorthand, the `--ui` and `--px` zoom variables.
- `QuestView` stays (it is not a drawing); `questView.ts`'s tracker text feeds H8.

### 4.3 `scripts/uilint.mjs`, in `npm run check`

Node, no dependencies. Reads every file under `src/` and `index.html`, strips comments, and fails, printing `file:line` and the rule, on:

| Rule | Where | Pattern |
| --- | --- | --- |
| a font family | all of `src/`, `index.html` | `font-family`, `fontFamily`, a CSS `font:` shorthand, `.font =`, `fillText`, `strokeText`, `@font-face`, `FontFace` |
| a gradient | all | `linear-gradient`, `radial-gradient`, `conic-gradient`, `repeating-*-gradient`, `createLinearGradient`, `createRadialGradient`, `createConicGradient` |
| a blur or a glow | all | `blur(`, `filter:` other than `none`, `backdrop-filter`, `drop-shadow`, `text-shadow`, `shadowBlur`, `shadowColor` |
| a box shadow | all | `box-shadow`, `boxShadow` |
| a rounded corner | all | `border-radius`, `borderRadius`, `roundRect` |
| letter spacing | all | `letter-spacing`, `letterSpacing`, `text-transform` |
| a colour outside the palette | interface code: `src/ui/**` (but `src/ui/kit/palette.ts`), `src/main.ts`, `src/game.ts`, `index.html`, `*.css` | any `#rgb`, `#rrggbb`, `#rrggbbaa`, `rgb(`, `rgba(`, `hsl(` whose colour is not one of the 49 of `src/ui/kit/palette.ts` (read from that file); the one exception is `src/ui/play/tones.ts`, whose keys are the host's CSS colours it translates |
| a web element made for a play screen | `src/ui/**`, `src/game.ts`, `src/main.ts`, `src/client/**` | `createElement(` other than `'canvas'` and `'input'`, `innerHTML`, `outerHTML`, `insertAdjacentHTML`, `.append(`/`.appendChild(` of anything but the root's canvases, `el(` from the old `hud.ts`; allowed files: `src/ui/kit/root.ts`, `canvas.ts`, `textentry.ts`, `demo.ts` |

Not read: `src/render/**` and `src/world/**` (the game's own pictures, whose shaders name gradients in comments and sums), `src/gallery.ts` (the texture gallery, a developer page, not play), `src/ui/kit/demo.ts` for the kit page's world stand-in. A file whose first line is `// uilint: pending <lane>` is skipped and listed; `node scripts/uilint.mjs --final` fails while any is left (the integrator's check). `node scripts/uilint.mjs --selftest` plants each fault in a copy of a file and expects a failure for each. `package.json`'s `check` gains `&& node scripts/uilint.mjs`. The core lands it with every old file marked pending, so `npm run check` passes from its first commit.

---

## 5. The pictures: `scripts/uishot.mjs --play`

`node scripts/uishot.mjs --play --out <dir> [--shot <name>] [--size 1280x720,1920x1080,640x480]` opens the real game headless (through `scripts/uilib.mjs`'s Chrome, `--force-color-profile=srgb`, real GPU as `scripts/headless.mjs` runs it), at `?quick=s6play&fresh`, and for each shot runs a setup through `window.T` (`T.cmd`, `T.ask` for flags and mirrors in the page's own simulation, `T.run`, `T.until`), opens the screen by the same keys and presses a player uses (E, G, K, M, J, right-click on a station through `T.cmd` placing it and a ray at it), and writes `<shot>@1280x720.png`, `<shot>@1920x1080.png` and `<shot>@640x480.png` (the narrow screen: s 2, 320 by 240). Each picture is then checked as `uishot` checks the kit page: every unit that the kit drew must be exactly the palette index `T.ui.frame()` holds; the world and item icons are exempt.

The shots are declared in files under `scripts/uiplay/`, one to a builder, gathered by the script from that folder: `core.mjs`, `benches.mjs`, `books.mjs`, `crew.mjs`, `menus.mjs`. Each exports `SHOTS: { name, setup(page, T), open(page, ui) }[]`. The core writes `core.mjs` and an empty `SHOTS` in the other four.

| Shot | Setup | Builder |
| --- | --- | --- |
| `hud` | level 12, iron set worn, a pick in hand, life 7 of 10, hunger 6, arm full, two states (a buff and a burn), a friend near through a second loopback client as `scripts/playerview.mjs` makes one, a ping, three pickups, the Guide's step | core |
| `hud-fight` | a great feeder up (`T.cmd('summon ...')`), the event, an older animal in reach | core |
| `hud-held` | a held great stone with its sitter (flags and `rpg.held` through `T.ask`), the player at one road | core |
| `hud-fitted` | looking at a fitted stone, once with remains in hand and once without | core |
| `pack` | the same body: Body tab with points to spend and every stat row filled (map fault 4 at 1280 by 720) | core |
| `pack-states`, `pack-making` | the States tab with four states; the Making tab with a pattern laid that the pack cannot fill | core |
| `fall` | a fall with lees shed, a friend near | menus (D) |
| `chest` | a chest placed, opened, half full | benches (A) |
| `workbench`, `anvil`, `lineframe`, `joining` | each station placed and opened, a pattern laid | benches (A) |
| `furnace-stone` ... `furnace-kuranga` | each furnace placed, ore and fuel in, burning | benches (A) |
| `bench` | a Sealed Bench with piece, bars, fuel and a quench | benches (A) |
| `shop`, `shop-asked`, `shop-sit` | a housed smith, an ask of theirs open with half carried, `notch:h.4`, by day | benches (A) |
| `fire` | a fire's window with `notch:s.2` and `notch:s.4`, by day | benches (A) |
| `journal`, `journal-asked`, `journal-standing`, `journal-crew` | quests at chapter 2, two asks, standing with notches (`notch:h.2`), a held stone | books (B) |
| `known`, `known-elder` | codex flags for a dozen subjects; an older animal seen and killed | books (B) |
| `skills` | twelve ranks spent, two let go | books (B) |
| `map`, `map-store` | known cells round the player, marks, a friend, a held stone, an older animal's site; a store entered | crew (C) |
| `chat`, `roster` | four lines, the entry open; Tab held with three in the crew | crew (C) |
| `title`, `worlds`, `new-world`, `join`, `pause`, `settings`, `controls`, `loading` | the title over its live view; the world list with two worlds; and the rest | menus (D) |

---

## 6. The split

The core goes first and alone. Then four lanes go side by side; no two own the same file. A lane never edits a core file; where it needs more of a core part, it writes a new part file of its own under `src/ui/kit/parts/` and says so in its progress note. Each lane adds text only to its own `ui-<lane>.json`, edits only its own block of the file constants in `docs/world/play/surfaces.mjs` (blocks the core marks with a comment per lane), and regenerates `_surfaces.json` (1.8). Each lane runs golden and legacy (under the lock) before it calls its work done when it touched anything golden presses (A and D).

### 6.1 The core

Owns: `src/ui/play/host.ts`, `game.ts`, `keys.ts`, `icons.ts`, `words.ts`, `stack.ts`, `hand.ts`, `pack.ts`, `making.ts`, `hud.ts`, `tones.ts`, `tags.ts` (handed to C after), `readout.ts`, `registry.ts`; every stub file of 1.2 (handed to its lane); `src/ui/kit/root.ts`, `node.ts`, `textentry.ts`, every file under `src/ui/kit/parts/` and `src/ui/kit/art/`, `src/ui/kit/screens/pack.ts`, `hud.ts`, `tooltips.ts`, `parts-play.ts`, `src/ui/kit/screens/play/*`; `src/game.ts`, `src/main.ts` (until D), `src/dev.ts`, `src/client/fxplay.ts`, `src/client/combat.ts` (the window calls only), `src/player/input.ts`; `src/ui/hud.ts`, `src/ui/tipView.ts`, `src/data/hudstyle.ts`, `src/style.css` (cut, 4.1), the split into `src/ui/web/*`; `src/ui/models/tip.ts`, `hud.ts`, `states.ts`, `stones.ts`, `elders.ts`; `scripts/uilint.mjs`, `scripts/uishot.mjs` and `scripts/uilib.mjs` (the `--play` mode), `scripts/uiplay/core.mjs`, `scripts/golden/ui.mjs`, `scripts/golden/golden.mjs`, `scripts/fixtures/legacy.mjs`, `scripts/uiparts.mjs` (find the diagrams by heading, map fault 14), `scripts/tests/social.test.ts`, `scripts/tests/folk-trade.test.ts` (the path), `package.json` (the check), `src/core/text.ts` and `docs/world/play/surfaces.mjs` (wiring the five text files, marking the lane blocks), `docs/world/play/text/ui-core.json`.

Leaves the lanes nothing to invent:

1. The host of section 1: one root, the mounts, `pointer: 'modal'`, the lock freed and taken back with the refused lock handled, the key route and table (all keys of 1.5, including M, G, K, J opening lane windows through the registry), the `PlayGame` face, the registry with every window and menu of section 2 pointing at its stub.
2. The hand on the real stores with every press of table 7, and the sale's "Again to sell".
3. The item tooltip from the real item (`tipModel` with palette fields added; compare lines; old things' second frame), and the pattern tooltip.
4. The pack with the body as worn (`figure`), Body, States and Making with the patterns made by hand, the Skills tab opening the tree's stub; the station grid and recipe panel cut into `MakingView` so lane A only composes them.
5. The whole HUD frame of 2.2 that is the core's: hotbar, pips, level, strip, defence and lees, held name, crosshair with hit and crit, the readout and prompt (with the fitted stone and "Click to take control"), the compass with pings and asks and the order of map fault 1, the boss, older animal, event and held-stone bars, the site line, the Guide's step, the status frames, the crew list with states, toasts one at a time with equal ones folded (map fault 5) and their tones (map fault 13), pickups, "Saved", the banner, chat lines from `chatLines`, the blow frame and the gate wash; the places of `worldMarks`, the roster's `over` mount and the chat entry kept for lane C's stubs. `PlayHud` keeps the facade the game calls.
6. The readout on `window.T.ui` with `read` set in every part, and `scripts/golden/ui.mjs` with the DOM fallback for stub windows. Golden and legacy pass on the kit pack and HUD.
7. The lint, in `npm run check`, every old file marked pending.
8. `uishot --play` with the HUD shots and the pack shots of section 5, checked against `T.ui.frame()`, and the four empty shot files.
9. The cut of 4.1, the five text files wired, the moved tag functions.

Done when: in a `?quick` world the HUD and the pack are the kit's at 1280 by 720, 1920 by 1080 and 640 by 480, judged at pixel level against the direction; no web element remains for them; `npm run check`, `npm test`, golden and legacy pass; every other window still opens as before through its stub.

### 6.2 The lanes

| Lane | Screens | Files it owns or makes | Brief |
| --- | --- | --- | --- |
| **benches** (A) | chest; the five furnaces; Workbench, Anvil, Line Frame; Joining Bench; the Sealed Bench and the benches; shop with Buy, Sell, the said line, the Asked tab and the Sit tab; the fire window | `src/ui/play/containers.ts`, `src/ui/play/shop.ts`; `src/ui/kit/screens/chest.ts`, `furnace.ts`, `workbench.ts`, `joining.ts`, `rework.ts`, `shop.ts`, `pot.ts`, `fire.ts` (new); `src/ui/models/rework.ts`, `shop.ts`; deletes `src/ui/web/containers.ts`, `src/ui/web/containers.css`, `src/ui/reworkView.ts`; `scripts/uiplay/benches.mjs`; `docs/world/play/text/ui-benches.json` | cut a view out of each mock screen (`ChestView`, `FurnaceView`, `StationView`, `BenchView`, `ShopView`, `FireView`) and feed it from `PlayGame` as section 1.6 says, presses through the core's `GameHand` and the ops of the table in 2.1; stations compose the core's `MakingView`; the bench follows 3.11, the shop's tabs 3.5, the fire 3.4, the share 3.8; ids per 1.9 so golden's chest and furnace steps pass through `ui.mjs` unchanged |
| **books** (B) | journal: Guide, Asked with Tonight, Standing, Crew; Known: codex and bestiary with the older animals; the skill tree | `src/ui/play/books.ts`, `src/ui/play/skills.ts`; `src/ui/kit/screens/journal.ts`, `codex.ts`, `skills.ts`, `books-common.ts`; `src/ui/models/codex.ts`, `src/ui/models/journal.ts` (moved from `codexView.ts`), `src/ui/models/skills.ts`, `asks.ts`, `standing.ts` (the shop only reads them); deletes `src/ui/codexView.ts`, `skillsView.ts`, `statesView.ts`, `src/ui/web/books.ts`, `src/ui/web/books.css`; `scripts/tests/journal.test.ts`, `scripts/scenarios/codex.ts` (the import lines); `scripts/uiplay/books.mjs`; `docs/world/play/text/ui-books.json` | cut `JournalView`, `KnownView`, `SkillsView` from the mocks (no Take or Leave, map fault 2) and feed them from `journalModel`, `codexModel`, `skillsModel` as section 1.6 says; Standing per 3.1, Asked per 3.2, older animals per 3.3, the tree per 3.10 with `learn`, `letgo`, `keep`; the journal's and Known's keys (G, K, arrows, Page Up and Down, 1 to 5) in their windows' `key` |
| **crew** (C) | the world map with marks, travel, held stones, older animals and the store tab; chat open; the roster; name tags; pings in the world; floating numbers; Listen and Spotter marks; the blow wedge | `src/ui/play/map.ts`, `src/ui/play/crew.ts`, `src/ui/play/tags.ts` (from the core); `src/ui/kit/screens/map.ts`, `chat.ts`, `roster.ts`; `src/ui/kit/parts/chart.ts` (new); `src/ui/models/map.ts`; deletes `src/ui/mapView.ts`, `src/ui/chat.ts`, `src/ui/roster.ts`; `scripts/playerview.mjs`; `scripts/uiplay/crew.mjs`; `docs/world/play/text/ui-crew.json` | cut `MapView` from the mock and feed it from `mapModel` per 3.9: the chart drawn into a kept picture a strip at a time within 4 ms a frame and repainted only on a change, a pan, a zoom or the ping blink (map 5, fault 8), `mark`, `unmark`, `travel`; fill the core's stubs `chatEntry` (the kit's field through `TextEntry`, Up and Down history, `/` commands through `g.cmd`), `rosterMount`, `chatLines` and `worldMarks` (projected each frame from the camera, a tag shown or not, never faded) per 2.2 and 3.6; move `playerview.mjs`'s readers to `T.ui.hud()` |
| **menus** (D) | title over a live view of the world; world list with delete; new world; join and a join under way; loading; pause with the server line; settings; controls; the fall; the reconnecting line and Back to the title; the debug plate | `src/ui/play/menus.ts`; `src/ui/kit/screens/title.ts`, `worlds.ts`, `new-world.ts`, `join.ts`, `loading.ts`, `pause.ts`, `settings.ts`, `controls.ts`, `fall.ts`; `src/main.ts` (after the core); `index.html`; deletes `src/ui/menus.ts`, `src/ui/pixelfont.ts`, `src/ui/debug.ts`, `src/ui/web/menus.css`, `titlescene.ts`'s canvas (its scene drawn as a game picture behind the root); `scripts/frames.mjs`, `perf.mjs`, `tpfar.mjs`, `closetab.mjs`, `sameworld.mjs`, `twotab.mjs`, `scripts/tests/server.test.ts`; `scripts/uiplay/menus.mjs`; `docs/world/play/text/ui-menus.json` | replace the stubs `createGameMenu` (keeping `dead`, `open`, `pause()`, `escape()`) and `createTitle` with kit menus on the `menu` layer, fed from `Settings`, `listWorlds` and the session as section 1.6 says; settings keep `localStorage['cairnlight.settings']` and read the old `uiScale` fraction as Auto; controls a fixed list of the game's keys (the key table has no rebinding); the fall per DIRECTION with `respawn` and Leave; move the title scripts and `server.test.ts` to the readout ids of 1.9; remove the system typeface and the web font |

