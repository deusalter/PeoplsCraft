---
name: sculpted-3d-models-and-rigs
description: >-
  Mandatory craft guide for building super-detailed 3D boss models, weapons, armor,
  multi-joint articulated skeletal rigs, and fluid combat animations in PeoplsCraft.
  Activate whenever creating or refining any 3D character/boss view, creature model,
  weapon/armor geometry, or combat animation in src/render/ or src/data/models/.
---

# Super-Detailed 3D Models & Articulated Rigs

Use this skill whenever authoring or upgrading any 3D boss, entity, weapon, or armor asset in PeoplsCraft. The goal is imposing dark-fantasy / action-RPG silhouette clarity and fluid, weighty combat animation — **never** stiff blocky action figures.

## 1. Geometry Sculpting Rules (Kill the Box-Man)

Never compose anatomical parts from raw `BoxGeometry` bricks. Use `src/render/bossRig.ts` helpers (or custom lofted `BufferGeometry` builders) to sculpt:

- **Lofted Multi-Ring Organic/Armored Limbs & Torsos (`buildLoftedArmorGeo` / `buildTaperedPlateGeo`):**
  - Build every torso, waist, thigh, shin, upper arm, and forearm from at least **5–8 longitudinal rings** with sculpted 6–8 sided faceted cross-sections (broad armored chest tapering sharply into a narrow waist, flared muscled thighs tapering to articulated knee cops, flared greaves with armored shin ridges and angled sabatons).
  - Add **beveled ridges, overlapping armor lames (faulds/tassets), layered pauldrons, spiked collars/gorgets, and recessed glowing core vents** so the silhouette reads cleanly from every angle (front, 3/4, profile, back).
- **Rich Directional + Rim + AO Vertex Shading (`bakeSculptedGeo`):**
  - Because the custom Three.js pipeline renders without dynamic Three.js lights, every opaque mesh MUST bake:
    - Key directional light + warm/cool hemisphere fill
    - Vertical ambient occlusion gradient (darker near joints/undersides, brighter on upper bevels)
    - Grazing Fresnel-like rim highlight (so dark obsidian/indigo armor pops cleanly against dark domain skies!)
- **Controlled HDR Accents (`toneMapped: false`):**
  - Keep HDR emissives crisp and tightly clamped (`<= 2.2` RGB) inside dark armored frames (visor slits, magma/lightning runes, inner blade core seams) so bloom creates razor-sharp rim accents instead of washing out the silhouette into a white blob.

## 2. True Multi-Joint Skeletal Hierarchy

Use `createArticulatedRig()` from `src/render/bossRig.ts` (or equivalent nested `THREE.Group` hierarchy):

```text
root (world x, y, z, yaw)
└── pelvis (hip drop, stride bob, full-body lean & twist)
    ├── spine → chest (breathing expansion, torso coil/uncoil, pitch)
    │   ├── neck → head (gaze tracking, roar tilt, crown/horns)
    │   ├── shoulderL → upperArmL → elbowL → forearmL → wristL (+ off-hand / shield / guard)
    │   ├── shoulderR → upperArmR → elbowR → forearmR → wristR → weaponPivot
    │   ├── pauldronL / pauldronR (secondary spring lift during overhead swings)
    │   ├── backMount (halo / floating rings / storm-wings / chains)
    │   └── capeRoot → capeSeg1 → capeSeg2 → capeSeg3 (3-segment velocity-whipped cloth)
    ├── tassetL / tassetR / tassetBack (hip armor flaps driven by leg swing)
    ├── hipL → thighL → kneeL → shinL → ankleL → footL
    └── hipR → thighR → kneeR → shinR → ankleR → footR
```

**Strict Joint Rules:**
- **Knees** bend backward (`knee.rotation.x > 0` in `+Z`-forward rigs) and **MUST** flex on idle stances, windup crouches, mid-stride passing poses, leaps, and landing compressions.
- **Elbows** bend forward/inward (`elbow.rotation.x < 0`) so weapons are held across the body, cocked behind the shoulder, or extended powerfully through impact — never straight wooden rods.
- **Spine + Pelvis Counter-Rotation:** During every windup, twist `pelvis.rotation.y` and `chest.rotation.y` opposite the swing direction (coiling), then whip `pelvis` first followed by `chest` → `shoulder` → `elbow` → `wrist` (kinetic chain!).

## 3. Weighty, Fluid Animation Design

Every boss state must embody **classic 12-principles animation** instead of uniform `lerp`:

1. **Athletic Idle (`atkState = 0`):**
   - Low center of gravity (`pelvis.y` lowered slightly), staggered combat footing (one foot forward, one braced back, toes angled out), bent knees, slight upper-body coil toward weapon hand, breathing chest lift, subtle head scan, and gentle cloth/halo drift.
2. **Anticipation → Explosive Snap → Overshoot → Recovery:**
   - **Windup (0%–35%):** Compress knees & pelvis downward, coil torso back, pull weapon behind shoulder/overhead, flare weapon glint + telegraph aura.
   - **Strike Snap (35%–55%):** Fast cubic/quartic snap (`easeOutExpo` / `easeOutBack`) with slight **overshoot** past the target angle, driving forward through hips and front knee while activating the **live weapon motion-trail ribbon**.
   - **Follow-Through & Recovery (55%–100%):** Hold briefly at peak extension (perceived hitstop/weight), let cape/chains/pauldrons whip past, then smoothly settle back into combat guard.
3. **Dynamic Phase-2 / Cutscene Choreography (`atkState = 4`):**
   - Never float in a stiff vertical T-pose! Arch the spine, tuck one knee higher than the other (classic hovering boss pose), splay shoulders/wings dramatically, whip the 3-segment cloak upward with radial updraft energy, and hold the weapon in an iconic asymmetric two-handed or sky-cleaving stance.
4. **Live World-Space Weapon Trail Ribbon (`WeaponTrailRibbon`):**
   - Attach two anchor markers (`trailBase`, `trailTip`) to the boss's weapon mesh.
   - During active swing windows (`atkState` strike/spin/slam frames), sample world positions each frame into a scrolling dark-core + HDR-rim ribbon mesh so every slash carves a visceral glowing arc through 3D space.

## 4. Verification & Visual Audit Checklist

Before marking any 3D model/animation task complete:
1. Run `npm run check` (`tsc` + `lint-sim` + asset/text checks) and the relevant unit tests (`npx tsx --test scripts/tests/*View.test.ts` etc.).
2. Verify all joint pivots exist, have non-zero articulation across `atkState` 0..5, and dispose cleanly (`geometries`/`materials` freed).
3. Capture close-up 3/4 combat frames and a 30 fps action clip showing **mid-windup, mid-slash (with live weapon trail visible), and Phase-2 stance**, then inspect the rendered frames with `read_file` to confirm:
   - Zero box-man silhouettes or floating disconnected limbs
   - Clearly bent knees, elbows, and coiled torso in combat poses
   - Clean contrast between dark sculpted armor, metallic bevels, and clamped HDR accents
