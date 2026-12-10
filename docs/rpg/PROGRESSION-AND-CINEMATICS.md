# PeoplsCraft: Innovative 3D Progression, Procedural Animations & Real-Time Cutscenes Plan

This blueprint transforms PeoplsCraft from a linear 10-tier ore ladder into a **complete, Terraria-caliber 3D sandbox-RPG progression loop**—amplified by **3D verticality**, **asymmetric faction world-evolution**, **visceral procedural voxel animations**, and **insane real-time in-engine cutscenes** built directly on Three.js (`BoxBatch`, `Particles`, custom GLSL post-processing, and WebAudio synthesis).

---

## Part 1: The 4-Era "Body & World" Progression Loop

Rather than repeating the same `mine ore → craft same 4 weapons → kill boss N` treadmill ten times, progression is driven by **three interlocking engines**:

1. **3D Traversal Evolution (Metroidvania-in-a-Voxel-World)** — Every era permanently upgrades how your body moves through 3D space.
2. **Weapon Archetypes & Relic Fusion (Horizontal Mutation)** — Standard metals craft reliable workhorse gear; boss remains, store relics, and elder minibosses fuse into **mechanic-defining signature weapons**.
3. **Active World Metamorphosis (Householders vs. Sand-Country Tug-of-War)** — PeoplsCraft's lore (*every kill breaks a host and changes the land*) becomes a visible, physical transformation of the 3D world shaped by your crew's choices.

```mermaid
flowchart LR
  E1["Era I: Grounded Survival\n(Pre-Boss -> Boss 1 & 2)\nMantle, Grapple, Grit-Dash"] --> T["THE TURNING\n(Boss 3: Kankal)\nWorld-Fracture Cutscene\n3D Seam Veins Erupt"]
  T --> H["Householders Track\nWard Pylons, Turrets,\nSettled Masterwork Gear"]
  T --> S["Sand-Country Track\nAsh-Forging, Fire-Gliders,\nAllied Raider Warbands"]
  H --> E3["Era III: Aerial & Dimensional\n(Boss 4 -> Boss 6)\nBounce-Pads, Tempest Wings,\nPrism-Blink & Relic Fusions"]
  S --> E3
  E3 --> E4["Era IV: Siege Endgame\n(Boss 7 -> Boss 8 & Great Stones)\n3D Arena Engineering, Grown Bosses,\nSky-Beacon Ignition & Apex Fusions"]
```

### Era I — Grounded Survival & Vertical Tools (`boss:1` Vanahar → `boss:2` Maruhar)
* **Exploration & Discovery Loop:** Surface ruins and shallow dungeon stores hold early **archetype-defining weapons** (Heavy Cleaver, Returning Chakram/Boomerang, Flint Shortbow, Sap-Sling) so builds diverge *before* the first boss.
* **Diegetic 3D Arena-Craft:** Preparing a 3D battlefield becomes part of the pre-boss ritual (like Terraria's campfires/heart lanterns, elevated for 3D):
  * **Hearth Brazier:** Warm regen dome + fire-lit embers.
  * **Whetstone Post:** Temporarily boosts edge armor-pierce when struck before a fight.
  * **Resonance Pylon:** Speeds crystal-work arm recovery within 14 blocks.
  * **Sand-Bellows Vent:** Launches players upward on an updraft column for aerial dodges.
* **Traversal Unlocks:**
  * **Innate Mantle & Ledge-Vault:** Grab 1–2 block ledges smoothly so 3D traversal never feels stiff.
  * **Root-Tether Grapple** (`boss:1` Vanahar): Fires a 3D taut vine-rope to pull you across ravines, snap onto arena pillars, or yank low flyers down.
  * **Grit-Dash & Dune-Slide** (`boss:2` Maruhar): Directional burst-dash with brief i-frames + downhill slope sliding that preserves horizontal momentum.

### Era II — The Turning: 3D Hardmode & Faction Split (`boss:3` Kankāl)
* **The World Fracture:** Defeating `boss:3` triggers a server-wide **Fracture Cutscene** (see Part 3). Across the *already-explored* Overworld, **3D Seam Veins** (lumenite/deep-glass fissures and spore ridges) crack open, spawning new subterranean ore pockets, **Cracked Stores** (high-tier vertical vaults), and awakened **Elder Minibosses**. You revisit familiar terrain with new movement verbs and completely new stakes.
* **Asymmetric Faction Evolution (Innovative Twist):**
  * **Householders (Wardcraft):** Boiling boss remains unlocks **Town Pylons** (3D fast-travel sky-beams between housed NPC settlements), **Ward Lamps/Turrets** that auto-fire crystal bolts at night, expanding multi-room NPC workshops, and **Settled Masterwork** defensive/sustaining weapon infusions.
  * **Sand-Country (Ashcraft):** Burning boss remains at desert fires unlocks **Volatile Ash-Forging** (high-risk glass-cannon weapons that detonate/ignite), **Thermal Fire-Gliders**, deployable fire-traps, and **Nomadic Warbands** who march into stores and arenas beside your crew.

### Era III — Aerial Mastery & Relic Fusion (`boss:4` Guhamāt → `boss:6` Ratan)
* **Traversal Unlocks:**
  * **Spore-Bounce Pads & Ceiling Grapple** (Hollows): Turn domed caverns into 3D vertical pinball arenas while fighting an overhead `boss:4`.
  * **Tempest Wings** (`boss:5` Jīmūt): True 3D aerial flight/gliding with power-flaps, banking turns, updraft surfing, and **Meteor Dive-Slams** from height.
  * **Prism-Blink** (`boss:6` Ratan): Short-range directional phase-dash leaving a shimmering crystal decoy that draws aggro for 1.5s.
* **Signature Weapon Archetypes & Relic Fusion Trees** (Replacing Identical Stat-Sticks):
  * **Melee:**
    * *3-Hit Combo Blades & Greatswords* → Fuse Woodland Cleaver + Maruhar Tooth + Elder Grown Edge into **The Seam-Breaker** (3rd combo hit fires a 3D terrain-hugging fissure wave that loosens armor).
    * *Physics Chain-Flails & Dive-Lances* → Spin voxel flails around your body or trigger high-altitude dive shockwaves with Tempest Wings.
  * **Ranged:**
    * *Volley Greatbows* (charge to split into a 5-arrow fan), *Ricochet Prism-Crossbows* (bolts bounce off stone/crystal walls inside caves and stores), *Anchor Harpoons* (tether bosses briefly).
  * **Crystal-Work (Magic):**
    * *Refractor Beam Focus* (continuous channeled beam that **bounces through placed Prism Pylons** in your 3D arena!), *Gravity Well Staff* (pulls packs together for melee teammates), *Orbital Shard Halo*.
  * **Totem (Summon):**
    * *Command Whips* (3D cracking lash that marks a target for all minions and bursts kinetic sparks) + *Deployable Sentry Totems* planted onto walls and pillars.

### Era IV — The Great Stone Siege Endgame (`boss:7` Kuranga → `boss:8` Nihān & Held Stones)
* **Daytime 3D Battlefield Engineering:** Before dusk, your crew rigs the Great Stone's arena with grapple zip-lines between pillars, spore bounce-pads, prism beam reflectors, hearth braziers, and kill-chutes.
* **Nighttime Escalation & Grown Bosses:** Four-road assaults + aerial packs culminating in **Grown Variants** of the Eight with new phase attacks.
* **First Light Payoff:** Holding a Great Stone until dawn triggers the **Sky-Beacon Ignition Cutscene**, permanently lighting a towering voxel pillar visible across the horizon and forging **Apex Fusions** (multi-archetype endgame legendaries).

---

## Part 2: Procedural Voxel Animation Overhaul

Built natively on PeoplsCraft's existing Three.js architecture (`BoxBatch`, `handScene`, `Particles`, `MobRender`, custom GLSL shaders) for crisp 60fps performance without heavy external skeletal rigs.

### 1. First-Person Dual-Hand Viewmodel & Combat Kinetics *(Implemented in Phase 1)*
* **Dual Articulated Arms (`leftHand` + `rightHand` in `handScene`):**
  * Left arm braces during heavy melee finishers, pulls back during bow draws, channels energy beside crystal staves, and rises for blocks/parries/grapples.
* **3-Hit Melee Combo State Machine (`src/render/handAnim.ts`):**
  * **Beat 1:** Snappy right-to-left diagonal slash with wrist pronation and anticipation wind-back.
  * **Beat 2:** Fast left-to-right backhand cleave.
  * **Beat 3 (Finisher):** Heavy two-handed overhead cleave / thrust with amplified wind-up, overshoot spring settle, and extra camera punch.
  * **Weapon-Class Motion Profiles:** Distinct physics curves for blades, heavy tools/axes, bows (draw-back recoil), crystal staves (channel spin + kickback), and totems (resonant pulse).
* **3D Sweeping Slash Ribbon VFX (`src/render/slashView.ts`):**
  * Every melee swing projects a glowing, tapered 3D crescent ribbon arc in world/camera space—colored and intensified by weapon tier/rarity, with twin-edge bright core + animated energy fade.
* **Micro-Hitstop & Camera Kinetics (`src/player/player.ts`):**
  * Subtle **strafe-banking camera roll** when moving/sprinting, **swing roll + pitch recoil** tied to melee combo beats, **FOV kick** on crits/finishers/dashes, and **35–55ms visual micro-hitstop** on heavy impacts.

### 2. Third-Person Player & Equipment Animation *(Phase 2)*
* Articulated elbows/knees, torso twist on swings, sprint lean, grapple-swing body tilt, and aerial glide tuck in [playerView.ts](file:///C:/Users/abhin/Documents/PeoplsCraft/src/render/playerView.ts).
* Equipped traversal gear rendered directly on the player rig: folding/flapping **Tempest Wings**, hip-mounted **Root-Tether**, velocity-trailing capes, and orbiting boss trinkets (`prism_core`, `sovereign_light`).

### 3. Boss & World Spectacle *(Phase 3 & 4)*
* **Telegraph Shader Pulses:** Drive `BoxBatch` emissive/pattern uniforms during `bWind` so crystal facets (`pt == 8`) and ember fissures (`pt == 9`) flare sequentially toward the striking limb while suction particles pull inward.
* **Mid-Fight Destructible Boss Armor:** Detach specific `Part` indices at phase thresholds (bark plates off Vanahar, prism shell off Ratan, dressed monolith slabs off Nihān) and launch them as spinning voxel physics debris.
* **Diegetic World Crafting:** Weapons physically hover, glow, and burst quench-steam over forges and rework benches; boss loot arcs out in rarity-colored light pillars.

---

## Part 3: Insane Real-Time In-Engine Cutscenes

Every cutscene runs **100% live inside the real 3D voxel world**—your actual builds, torches, terrain, weather, and multiplayer crew are right there in frame!

### Technical Architecture (`src/render/cutscene.ts` + `Gfx` Post-FX + `GameAudio`)
1. **Smooth Spline Camera Director:**
   * Evaluates **Catmull-Rom / Hermite camera rails** (`eye`, `lookAt`, `fov`, `roll`/dutch tilt) anchored dynamically to the boss, altar, portal, or player.
   * **Seamless Transitions:** Begins at the exact first-person camera eye, sweeps out onto cinematic crane/orbit/low-angle tracking shots, and **glides seamlessly back into your player's eyes** at the end—zero jarring hard cuts.
2. **GLSL Cinematic Post-Processing (`src/render/shaders.ts` `FINAL_FRAG`):**
   * `uCineBar`: Animated **2.39:1 widescreen letterbox bars** sliding smoothly in/out.
   * `uChroma`: **Radial chromatic aberration shockwave** on boss roars, teleports, fractures, and phase breaks.
   * `uCineBloom` & `uCineVig`: Temporary **HDR bloom surge**, dramatic vignette darkening, and tint pulse synced to audio impact beats.
3. **Synthesized Cinematic Audio Stingers (`src/audio/audio.ts`):**
   * Procedural WebAudio orchestra/trailer primitives routed through the existing dark hall convolver reverb:
     * `cine_rise`: Filtered sub-to-mid tension riser + metallic shimmer.
     * `cine_drop`: Massive detuned saw/sub-bass **BRAAAM** impact drop.
     * `cine_impact`: Layered transient slam + resonant bell overtone.
     * `cine_shimmer`: Ethereal crystalline chord arpeggio for Skyrift / Prism / Great Stone beacons.
4. **Multiplayer-Safe & Respectful of Flow:**
   * Purely client-side visual presentation (never freezes a multiplayer server or desyncs `src/sim/`).
   * Bosses already have a `2.2s` opening pause (`cd: 2.2` in [boss.ts](file:///C:/Users/abhin/Documents/PeoplsCraft/src/sim/boss.ts#L54)) + `1.4s` scale-in, so boss intro cutscenes (~3.2–4.2s) finish cleanly right as combat erupts—and are **instantly skippable** via `Space` or `Esc` at any moment.
   * Disabled automatically in deterministic/automated test runs (`cfg.det` / `cfg.quick`).

### Master Cutscene Roster & Storyboards

| # | Cutscene | Trigger | Camera Choreography & Visual Spectacle | Audio Stinger |
|---|---|---|---|---|
| 1 | **Vanahar Awakening (`boss:1`)** | `altar1` summon | Low ground-skimming rush from player to mossy altar → dramatic crane rise past the 6 ancient oak trunks as Vanahar tears upward from the roots → tight dutch-tilt silhouette hero shot with emerald spore burst & bloom pulse → whip-zoom back to player eyes. | `cine_rise` → heavy root-crack `cine_impact` → earthy `cine_drop` |
| 2 | **Maruhar Breach (`boss:2`)** | `altar2` summon | Sweeps to rim of the gilded sand bowl → camera drops low *into* the sand floor trembling with seismic rumble → explosive vertical upward tilt as the 12-segment sandworm erupts skyward in a shower of golden grit & ember particles → snaps back into combat stance. | Tremor rumble → `cine_drop` + eruption roar |
| 3 | **Kankāl Descent (`boss:3`)** | `altar3` summon | Slow chilling orbit through the pale bone pillars → camera looks straight up into the dark sky as Kankāl materializes in mid-air with blue crystal glare and chromatic shockwave → hard dolly zoom-in on its faceless hovering form → swoops back. | Eerie `cine_shimmer` → hollow bell `cine_impact` → `cine_drop` |
| 4 | **THE TURNING — World Fracture** | First kill of `boss:3` | **Signature Hardmode Cutscene (5.5s):** Camera rockets 45 blocks into the sky over the arena, tilts upward toward the moon/zenith as a violent violet-blue chromatic shockwave ripples outward across the horizon, darkening the sky and launching surging light/crystal particle pillars from surrounding hills—visually announcing that the world's seams have cracked open! | Extended `cine_rise` → massive `cine_drop` + resonant crystal shatter |
| 5 | **Guhamāt Unfurling (`boss:4`)** | `altar4` summon | Starts low on the fungal cavern floor → rapid upward spiral dolly past glowing giant mushroom caps toward the vaulted roof → intense close-up as the spore-mother splits its canopy and rains bioluminescent spores downward. | Spore hiss `cine_rise` → wet bass `cine_drop` |
| 6 | **Jīmūt Sky-Dive (`boss:5`)** | `altar5` summon | Sweeps up one of the tall storm-glass kite masts → dramatic high-altitude tracking pan across the clouds → Jīmūt banks hard past the lens with a lightning flash & chromatic split, forcing camera recoil as it circles the pillars. | Wind howl `cine_rise` → thunderclap `cine_impact` + `cine_drop` |
| 7 | **Ratan Refraction (`boss:6`)** | `altar6` summon | Smooth 240° orbital glide around the prism disc on the Skyrift island → camera pushes *through* the spinning outer crystal ring toward the blinding white-magenta core → bloom spikes + prismatic chromatic burst as the ring accelerates. | High crystalline `cine_shimmer` → prism `cine_drop` |
| 8 | **Kuranga Moonrise (`boss:7`)** | `altar7` summon | Silhouette shot against the dark moon over nightglass pillars → low tracking shot as the antlered deep-kind stag rears up, violet antler light flooding the black glass floor → snaps back as it lowers its head to charge. | Deep heartbeat `cine_rise` → ghostly `cine_drop` |
| 9 | **Nihān — The Cairn Breaks (`boss:8`)** | `altar8` summon | **Grand Climax Intro (4.6s):** Slow reverent push-in on the raised wardstone base → violent earth-shatter jolt as the dressed-stone tiers levitate apart one by one, revealing the blazing solar-gold column and wheeling astrolabe → sweeping hero crane shot around the full monolith with radiant bloom surge → glides smoothly back to first person. | Layered `cine_rise` + `cine_shimmer` → double `cine_impact` → colossal `cine_drop` |
| 10 | **Realm-Entry Aerial Fly-Throughs** | First arrival in `dim:1` (Hollows) or `dim:2` (Skyrift) | **4.5s Establishing Shot:** Instead of popping straight into a static spawn, the camera sweeps smoothly from 24 blocks out and high above the alien landscape—gliding through glowing cavern vaults (Hollows) or skimming across floating sky-island cliffs (Skyrift)—before arcing cleanly into the player's eyes. | `cine_realm` atmospheric swell + `cine_shimmer` |
| 11 | **Boss Shatter Finale & Sky-Beacon Ignition** | Boss death (`BURST.bossDeath`) / Great Stone First Light | **Finale Beat:** Brief chromatic shockwave + bloom flare + letterbox kiss during boss shatter; on Great Stone dawn victory, camera cranes skyward beside the roaring golden sky-pillar cutting through the clouds as morning light breaks. | `cine_impact` + triumphant `cine_shimmer` |

---

## Part 4: Unified Wing Roster, Active Artifacts & Superbosses (Coordinated with Step 8 Orchestrator)

To keep both parallel workstreams 100% aligned, this section locks in the shared **Active Mobility Artifacts**, **6 Wing Tiers**, **2 Wing Side-Bosses**, and **2 Post-Nihān Endgame Superbosses** with a clean file-ownership split:

### 6 Tiers of Wings (Hold `Space` in Midair for Powered Flight + Slow-Fall Glide + 3D Back Wings + Flight Gauge)
| Tier | Wing Artifact | Source / Quest | Flight & Signature Feel |
|---|---|---|---|
| 1 | **Leaf / Bark Glider** | Early Living Ground quest (pre-`boss:2`) | Smooth slow-fall gliding + short upward hop boost; leafy wind particles |
| 2 | **Dune Harrier Wings** | Desert / **Wing Side-Boss 1** | Fast horizontal desert glide + sand updraft burst |
| 3 | **Sporeveil Wings** | Gloomroot Hollows quest (`boss:4` era) | Long buoyant hover + bioluminescent spore wake |
| 4 | **Stormplume Wings** | `boss:5` Jīmūt / Skyrift | Rapid vertical ascent + crackling lightning boost |
| 5 | **Prismglass Wings** | Skyrift / **Wing Side-Boss 2** | Omnidirectional midair hover/strafe + rainbow prismatic wake |
| 6 | **Solar Cairn Wings** | **Endgame Superboss** reward | Longest flight stamina + radiant omnidirectional burst dash |

### Core Active Mobility Artifacts
* **Active Dash Artifact** (*Shield of Cthulhu / Master Ninja Gear* feel): Directional burst-dash with brief i-frames, 3D afterimage trail, and server-authoritative movement validation in `src/sim/movement.ts` so multiplayer anti-cheat stays airtight.
* **Grappling Hook** (`Root-Tether` → `Prism-Tether`): Fires a physical 3D chain/vine hook to terrain or arena pillars to swing and yank across caverns & boss arenas.

### Optional Wing Side-Bosses & Post-Game Superbosses
* **2 Wing Side-Bosses:** Optional mid-to-late-game aerial/mobility challenges dropping signature Wing Cores (Desert Harrier Sovereign & Skyrift Prism Seraph).
* **2 Brutal Post-Nihān Endgame Superbosses:** Designed specifically for **full top-tier wings + dash + grapple + apex artifacts**—featuring arena-wide lethal floor hazards you *must* fly over, sweeping 4-way rotating X-beams, aerial bullet-hell grids, dynamic sky takeovers (`BossVfx`), and bespoke real-time awakening/finale cutscenes (`CutsceneDirector`).

### Clean Parallel Team Ownership (Zero Merge Collisions)
| Workstream | Owns | Primary Files |
|---|---|---|
| **Step 8 Orchestrator** | Boss Combat Revamp (leaping meteor slams, X-beams, `BossVfx`, boss sky takeovers, showcase reels) → **2 Wing Side-Bosses + 2 Endgame Superbosses** | `src/sim/boss.ts`, `src/data/mobs.ts`, `src/data/models/boss-*`, `src/render/bossVfx.ts`, `src/client/entities.ts`, `out/showcase/` |
| **Richer 3D Progression (This Thread)** | Dual-hand viewmodels, 3-hit combos, 3D slash ribbons, Real-time Cutscenes (`CutsceneDirector` bridged with `BossVfx`) → **6 Wing Tiers (flight physics + 3D player wings + HUD stamina), Active Dash + anti-cheat, Grapple Hook + 3D chain, Relic Weapon Archetypes & Fusions, Side-Boss/Superboss Cutscenes** | `src/render/cutscene.ts`, `src/render/handAnim.ts`, `src/render/slashView.ts`, `src/player/`, `src/render/playerView.ts`, `src/sim/body.ts`, `src/sim/movement.ts`, `src/data/items.ts`, `src/data/recipes.ts` |

---

## Part 5: Phased Implementation Roadmap

1. **Phase 1 — Animation Juice & Real-Time Cutscene Engine *(Completed & Bridged with `BossVfx`)*:**
   * Dual-hand viewmodel (`src/player/viewmodel.ts`), 3-hit melee combo & weapon-profile spring animation engine (`src/render/handAnim.ts`), 3D sweeping slash ribbons (`src/render/slashView.ts`), and strafe-bank / recoil camera kinetics (`src/player/player.ts`).
   * Real-time In-Engine Cutscene Director (`src/render/cutscene.ts`) bridged directly into `BossVfx` (3D shockwave domes, sky lightning bolts, erupting ground fissures), GLSL letterbox / chromatic-aberration / bloom-surge post-FX (`src/render/shaders.ts`, `src/render/gfx.ts`), synthesized WebAudio cinematic stingers (`src/audio/audio.ts`), live triggers for all 8 Boss Awakenings, The Turning World-Fracture, Boss Shatter Finale, and Realm-Entry Fly-Throughs, plus `/cutscene <name>` preview command.
2. **Phase 2 — Active Mobility Expansion (6 Wing Tiers + Active Dash + Grapple Hook):**
   * Powered flight & gliding physics (`src/sim/body.ts`, `src/sim/movement.ts`), 6 craftable/boss-dropped wing artifacts with unique flight curves & particle wakes, animated 3D wings on `PlayerView`, flight-stamina HUD bar, active i-frame Dash + afterimages, and physical 3D Grappling Hook.
3. **Phase 3 — Weapon Archetypes, Relic Fusions & Diegetic Arena-Craft:**
   * Distinct weapon classes (greatsword fissure waves, physics chain-flails, ricochet crossbows, prism-bouncing beam focus, summoner command whips), multi-biome Relic Fusion recipes, and 3D arena buff structures.
4. **Phase 4 — Side-Bosses, Endgame Superbosses & World Metamorphosis:**
   * Step 8 Orchestrator's 2 Wing Side-Bosses & 2 Post-Nihān Superbosses paired with bespoke CutsceneDirector intros, `boss:3` Overworld Seam Vein mutations, Householder Wardcraft vs. Sand-Country Ashcraft progression tracks, and Great Stone Siege Sky-Beacon spectacles.
