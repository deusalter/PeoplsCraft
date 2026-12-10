---
description: Hard repository standards for PeoplsCraft — mandatory high-detail sculpted 3D models, multi-joint articulated rigs, and fluid combat animations.
---

# PeoplsCraft Engineering & 3D Craft Requirements

## Mandatory Standard: High-Detail Sculpted 3D Models & Articulated Animations

Every 3D character, boss, creature, weapon, armor set, and combat prop authored or modified in this repository **MUST** meet our high-craft sculpting and animation standard. Read and follow [.agents/skills/sculpted-3d-models-and-rigs/SKILL.md](./.agents/skills/sculpted-3d-models-and-rigs/SKILL.md) before writing or editing any 3D model, view, or animation file (`src/render/*View.ts`, `src/render/weaponModels.ts`, `src/render/armorModels.ts`, `src/data/models/*.ts`).

### Non-Negotiable Rules
1. **No Raw Box-Men:** Never build boss/character torsos, limbs, pauldrons, or armor plates out of raw axis-aligned `BoxGeometry` cubes stacked at 90°. Use tapered/lofted cross-section meshes, faceted beveled silhouettes, V-tapered ribcages, layered pauldrons, sculpted greaves/gauntlets, curved horns/crests, and directional + rim vertex shading.
2. **True Multi-Joint Skeletal Hierarchy:** Every humanoid or titan boss/character rig MUST articulate **pelvis → spine → chest → neck → head**, **shoulder → upperArm → elbow → forearm → wrist → weapon**, and **hip → thigh → knee → shin → ankle → foot** (never fuse thigh+shin or upperArm+forearm into a single rigid stick).
3. **Dynamic Athletic Stances & Weight:** Idle poses MUST have coiled knees, asymmetric foot placement, slight spine/shoulder twist, subtle breathing weight shift, and purposeful weapon poise — never bolt-upright T-pose or soldier-at-attention stances.
4. **Real Animation Curves & Secondary Motion:** Combat animations MUST use distinct **anticipation → explosive snap (overshoot) → weighted follow-through/recovery** phases with full-body torso torque, hip drop, and knee drive — never flat linear/exponential lerps alone. Capes, sashes, chains, tassets, and wings must lag/whip with angular and linear velocity.
5. **Live Weapon Motion Trails & Impact Feedback:** Boss weapons and signature hero attacks must emit dark-core + HDR-rimmed motion-trail ribbons tracked to the weapon's actual blade/head tip during active swing frames.
6. **Mandatory Visual Audit:** After authoring or modifying any 3D model or boss animation, capture close-up 3/4 combat keyframes (showing active mid-swing poses, not distant static idles) and visually inspect them before declaring the work complete.
