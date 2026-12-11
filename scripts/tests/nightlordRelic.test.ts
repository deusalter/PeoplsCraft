// Unit tests for Kāla-Nāsa's mythic sculpted relics (`nightlord_greatsword`, `night_tear_orb`)
// in `weaponModels.ts` and the 4.6s `void_sovereign` Catmull-Rom intro cutscene in `cutscene.ts`.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import * as THREE from 'three';
import { heavyArtForItem } from '../../src/data/heavyArts';
import { ITEMS } from '../../src/data/items';
import { elementOfWeapon, introStyleForWeapon } from '../../src/data/synergy';
import { BossVfx } from '../../src/render/bossVfx';
import { CutsceneDirector, type CutsceneHost } from '../../src/render/cutscene';
import { ItemModels } from '../../src/render/itemModel';
import {
  SCULPTED_WEAPON_KEYS,
  buildSculptedWeapon,
  hasSculptedWeapon,
  weaponGlow,
} from '../../src/render/weaponModels';
import type { Atlas } from '../../src/render/atlas';
import type { Icons } from '../../src/render/icons';

const NIGHTLORD_RELICS = ['nightlord_greatsword', 'night_tear_orb'] as const;

function inspectGeometry(key: string): {
  geo: THREE.BufferGeometry;
  triCount: number;
  vertCount: number;
  spanX: number;
  spanY: number;
  spanZ: number;
  maxChannel: number;
  matteVerts: number;
  darkCoreVerts: number;
  hdrGlowVerts: number;
} {
  const geo = buildSculptedWeapon(key);
  assert.ok(geo instanceof THREE.BufferGeometry, `${key} must return THREE.BufferGeometry`);

  const pos = geo.getAttribute('position');
  const nor = geo.getAttribute('normal');
  const col = geo.getAttribute('color');
  const idx = geo.getIndex();

  assert.ok(pos && pos.itemSize === 3, `${key}: missing position attribute`);
  assert.ok(nor && nor.itemSize === 3, `${key}: missing normal attribute`);
  assert.ok(col && col.itemSize === 3, `${key}: missing color attribute`);
  assert.ok(idx && idx.count % 3 === 0, `${key}: geometry must be indexed triangles`);
  assert.equal(pos.count, nor.count);
  assert.equal(pos.count, col.count);

  for (let i = 0; i < idx.count; i++) {
    const v = idx.getX(i);
    assert.ok(Number.isInteger(v) && v >= 0 && v < pos.count, `${key}: index ${v} out of bounds`);
  }

  let minX = Infinity, maxX = -Infinity;
  let minY = Infinity, maxY = -Infinity;
  let minZ = Infinity, maxZ = -Infinity;
  let maxChannel = 0;
  let matteVerts = 0;
  let darkCoreVerts = 0;
  let hdrGlowVerts = 0;

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    assert.ok(Number.isFinite(x) && Number.isFinite(y) && Number.isFinite(z), `${key}: non-finite position`);
    if (x < minX) minX = x; if (x > maxX) maxX = x;
    if (y < minY) minY = y; if (y > maxY) maxY = y;
    if (z < minZ) minZ = z; if (z > maxZ) maxZ = z;

    const nx = nor.getX(i), ny = nor.getY(i), nz = nor.getZ(i);
    const nLen = Math.hypot(nx, ny, nz);
    assert.ok(Number.isFinite(nLen) && Math.abs(nLen - 1) < 1e-4, `${key}: non-unit normal len=${nLen}`);

    const r = col.getX(i), g = col.getY(i), b = col.getZ(i);
    assert.ok(Number.isFinite(r) && Number.isFinite(g) && Number.isFinite(b), `${key}: non-finite color`);
    assert.ok(r >= 0 && g >= 0 && b >= 0, `${key}: negative vertex color`);
    const peak = Math.max(r, g, b);
    if (peak > maxChannel) maxChannel = peak;
    if (peak > 1.3) hdrGlowVerts++;
    else matteVerts++;
    if (peak < 0.16) darkCoreVerts++;
  }

  assert.ok(geo.boundingBox && !geo.boundingBox.isEmpty(), `${key}: boundingBox must be computed`);
  assert.ok(geo.boundingSphere && geo.boundingSphere.radius > 0.2, `${key}: boundingSphere must be computed`);

  return {
    geo,
    triCount: idx.count / 3,
    vertCount: pos.count,
    spanX: maxX - minX,
    spanY: maxY - minY,
    spanZ: maxZ - minZ,
    maxChannel,
    matteVerts,
    darkCoreVerts,
    hdrGlowVerts,
  };
}

test('Nightlord mythic relics register cleanly in weaponModels & ItemModels without disturbing existing 26 weapons', () => {
  assert.ok(SCULPTED_WEAPON_KEYS.length >= 28, `expected >= 28 sculpted weapons, got ${SCULPTED_WEAPON_KEYS.length}`);

  const stubAtlas = { tiles: [] } as unknown as Atlas;
  const stubIcons = { pixels: new Map() } as unknown as Icons;
  const models = new ItemModels(stubAtlas, stubIcons);

  for (const key of NIGHTLORD_RELICS) {
    assert.equal(hasSculptedWeapon(key), true, `hasSculptedWeapon(${key}) must be true`);
    assert.ok(SCULPTED_WEAPON_KEYS.includes(key), `${key} must be listed in SCULPTED_WEAPON_KEYS`);
    const glow = weaponGlow(key);
    assert.ok(glow !== null, `weaponGlow(${key}) must be non-null`);
    assert.ok(glow.color > 0 && glow.color <= 0xffffff);
    assert.ok(glow.strength >= 0.5 && glow.strength <= 1.5);

    assert.equal(models.isSculpted(key), true, `ItemModels.isSculpted(${key}) must be true`);
    assert.deepEqual(models.glowColor(key), glow);
    const g1 = models.get(key);
    const g2 = models.get(key);
    assert.ok(g1 instanceof THREE.BufferGeometry);
    assert.equal(g1, g2, `ItemModels.get(${key}) must cache BufferGeometry`);
    g1.dispose();
  }
});

test('nightlord_greatsword builds sculpted chipped gothic blade with clamped HDR <= 2.2 and rich 3D depth', () => {
  const m = inspectGeometry('nightlord_greatsword');
  try {
    assert.ok(m.triCount >= 400, `nightlord_greatsword expected >=400 sculpted tris, got ${m.triCount}`);
    assert.ok(m.spanX > 0.7 && m.spanX < 1.85, `spanX out of range: ${m.spanX.toFixed(3)}`);
    assert.ok(m.spanY > 0.7 && m.spanY < 1.85, `spanY out of range: ${m.spanY.toFixed(3)}`);
    assert.ok(m.spanZ > 0.24 && m.spanZ < 0.95, `spanZ expected rich crossguard ring & guard depth (>0.24), got ${m.spanZ.toFixed(3)}`);
    assert.ok(m.maxChannel <= 2.2001, `nightlord_greatsword HDR must be clamped <= 2.2 (got ${m.maxChannel.toFixed(3)})`);
    assert.ok(m.matteVerts > 400, `expected substantial pale-silver/obsidian matte body verts, got ${m.matteVerts}`);
    assert.ok(m.hdrGlowVerts > 120, `expected astral-indigo fracture vein HDR verts, got ${m.hdrGlowVerts}`);
  } finally {
    m.geo.dispose();
  }
});

test('night_tear_orb builds orbiting dark-core black-hole reliquary with clamped HDR <= 2.2 and deep 3D rings', () => {
  const m = inspectGeometry('night_tear_orb');
  try {
    assert.ok(m.triCount >= 450, `night_tear_orb expected >=450 sculpted tris, got ${m.triCount}`);
    assert.ok(m.spanX > 0.5 && m.spanX < 1.85, `spanX out of range: ${m.spanX.toFixed(3)}`);
    assert.ok(m.spanY > 0.5 && m.spanY < 1.85, `spanY out of range: ${m.spanY.toFixed(3)}`);
    assert.ok(m.spanZ > 0.35 && m.spanZ < 0.95, `spanZ expected multi-axis 3D orbiting rings (>0.35), got ${m.spanZ.toFixed(3)}`);
    assert.ok(m.maxChannel <= 2.2001, `night_tear_orb HDR must be clamped <= 2.2 (got ${m.maxChannel.toFixed(3)})`);
    assert.ok(m.darkCoreVerts >= 60, `night_tear_orb must contain a true pitch-dark black-hole core (>=60 dark verts, got ${m.darkCoreVerts})`);
    assert.ok(m.hdrGlowVerts > 150, `night_tear_orb must contain glowing astral/crimson fracture & ring accents, got ${m.hdrGlowVerts}`);
  } finally {
    m.geo.dispose();
  }
});

test('new Nightlord weapon sculptors use ZERO BoxGeometry, addBox, or addRotatedBox primitives', () => {
  const src = fs.readFileSync(path.resolve('src/render/weaponModels.ts'), 'utf8');
  const gsStart = src.indexOf('function buildNightlordGreatsword');
  const orbStart = src.indexOf('function buildNightTearOrb');
  const regStart = src.indexOf('// ---- Registry & Public API');
  assert.ok(gsStart > 0 && orbStart > gsStart && regStart > orbStart, 'could not locate Nightlord sculptor functions');

  const nightlordSlice = src
    .slice(gsStart, regStart)
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/\/\/[^\n]*/g, '');
  assert.equal(/BoxGeometry|addBox\s*\(|addRotatedBox\s*\(/.test(nightlordSlice), false,
    'buildNightlordGreatsword and buildNightTearOrb must use zero BoxGeometry / addBox / addRotatedBox calls');
});

test('Nightlord mythic relics are wired into ITEMS, heavyArts, and synergy with Rarity 6 endgame stats', () => {
  const gs = ITEMS.get('nightlord_greatsword');
  const orb = ITEMS.get('night_tear_orb');
  assert.ok(gs && gs.weapon, 'nightlord_greatsword must be registered as a playable weapon in ITEMS');
  assert.ok(orb && orb.weapon, 'night_tear_orb must be registered as a playable weapon in ITEMS');

  assert.equal(gs.rarity, 6);
  assert.equal(gs.tier, 10);
  assert.equal(gs.weapon.style, 'melee');
  assert.ok(gs.weapon.dmg >= 130 && (gs.weapon.reach ?? 0) >= 5.0);
  assert.ok(gs.desc && gs.desc.length > 0 && gs.desc.length <= 120);

  assert.equal(orb.rarity, 6);
  assert.equal(orb.tier, 10);
  assert.equal(orb.weapon.style, 'magic');
  assert.ok(orb.weapon.dmg >= 95 && orb.weapon.proj === 'moonblade');
  assert.ok(orb.desc && orb.desc.length > 0 && orb.desc.length <= 120);

  assert.equal(heavyArtForItem('nightlord_greatsword', 'melee').kind, 'crescent_sunder');
  assert.equal(heavyArtForItem('night_tear_orb', 'magic').kind, 'nova_collapse');
  assert.equal(elementOfWeapon('nightlord_greatsword'), 'rift');
  assert.equal(elementOfWeapon('night_tear_orb'), 'rift');
  assert.equal(introStyleForWeapon('nightlord_greatsword'), 'blade_plunge');
  assert.equal(introStyleForWeapon('night_tear_orb'), 'grimoire_vortex');
});

interface RecordedHost {
  host: CutsceneHost;
  vfx: BossVfx;
  sounds: { name: string; vol: number; pitch: number }[];
  banners: { title: string; sub: string; color: string }[];
  rings: { x: number; y: number; z: number; cA: number; cB: number; r0: number; r1: number; dur: number }[];
  particlesCount: number;
  vfxCalls: {
    dome: number;
    bolt: number;
    fissures: number;
    singularity: { y: number; radius: number; color: number; progress: number }[];
    rift: { x: number; z: number; yaw: number; length: number; color: number; progress: number }[];
  };
  gfx: {
    cineBar: number;
    cineChroma: number;
    cineBloom: number;
    cineVig: number;
    bossVfx: BossVfx;
  };
  bossAnchor: { x: number; y: number; z: number; h: number } | null;
}

function createHost(): RecordedHost {
  const realVfx = new BossVfx();
  const vfxCalls: RecordedHost['vfxCalls'] = {
    dome: 0,
    bolt: 0,
    fissures: 0,
    singularity: [],
    rift: [],
  };

  const origDome = realVfx.dome.bind(realVfx);
  realVfx.dome = (...args) => { vfxCalls.dome++; origDome(...args); };

  const origBolt = realVfx.bolt.bind(realVfx);
  realVfx.bolt = (...args) => { vfxCalls.bolt++; origBolt(...args); };

  const origFissures = realVfx.fissures.bind(realVfx);
  realVfx.fissures = (...args) => { vfxCalls.fissures++; origFissures(...args); };

  const origSingularity = realVfx.singularity.bind(realVfx);
  realVfx.singularity = (x, y, z, radius, color, progress) => {
    vfxCalls.singularity.push({ y, radius, color, progress });
    origSingularity(x, y, z, radius, color, progress);
  };

  const origRift = realVfx.rift.bind(realVfx);
  realVfx.rift = (x, y, z, yaw, length, color, progress) => {
    vfxCalls.rift.push({ x, z, yaw, length, color, progress });
    origRift(x, y, z, yaw, length, color, progress);
  };

  const sounds: RecordedHost['sounds'] = [];
  const banners: RecordedHost['banners'] = [];
  const rings: RecordedHost['rings'] = [];
  const gfx = { cineBar: 0, cineChroma: 0, cineBloom: 0, cineVig: 0, bossVfx: realVfx };

  const rec: RecordedHost = {
    vfx: realVfx,
    sounds,
    banners,
    rings,
    particlesCount: 0,
    vfxCalls,
    gfx,
    bossAnchor: null,
    host: null as unknown as CutsceneHost,
  };

  rec.host = {
    gfx: gfx as unknown as CutsceneHost['gfx'],
    audio: { play(name: string, vol = 1, pitch = 1) { sounds.push({ name, vol, pitch }); } } as unknown as CutsceneHost['audio'],
    particles: { spawn() { rec.particlesCount++; } } as unknown as CutsceneHost['particles'],
    slash: {
      spawnRing(x: number, y: number, z: number, cA: number, cB: number, r0: number, r1: number, dur: number) {
        rings.push({ x, y, z, cA, cB, r0, r1, dur });
      },
    } as unknown as CutsceneHost['slash'],
    banner(title: string, sub: string, color: string) { banners.push({ title, sub, color }); },
    bossPos() { return rec.bossAnchor; },
  };

  return rec;
}

function makeCamera(x = 0, y = 66, z = 16): THREE.PerspectiveCamera {
  const cam = new THREE.PerspectiveCamera(75, 16 / 9, 0.1, 400);
  cam.position.set(x, y, z);
  cam.lookAt(0, 65, 0);
  cam.updateMatrixWorld();
  return cam;
}

test('void_sovereign cutscene resolves nightlord | void | kalanasa aliases and supports /cutscene commands', () => {
  assert.ok(CutsceneDirector.names().includes('void_sovereign'));
  for (const alias of ['void_sovereign', 'nightlord', 'void', 'kalanasa', '  NIGHTLORD ', 'KaLaNaSa', 'b_void_sovereign']) {
    assert.equal(CutsceneDirector.resolve(alias), 'void_sovereign', `alias "${alias}" must resolve to void_sovereign`);
  }

  const spec = CutsceneDirector.spec('void_sovereign');
  assert.ok(spec, 'void_sovereign spec must exist');
  assert.equal(spec.duration, 4.6, 'void_sovereign cutscene must be 4.6s');
  assert.ok(spec.keys.length >= 5, 'void_sovereign must have >= 5 Catmull-Rom spline keys');
  for (const beat of spec.beats) {
    if (beat.bloom !== undefined) {
      assert.ok(beat.bloom <= 0.80, `void_sovereign beat bloom must stay clamped <= 0.80 (got ${beat.bloom})`);
    }
  }

  const rec = createHost();
  const director = new CutsceneDirector(rec.host);
  const cam = makeCamera();

  const listReply = director.handleCommand('/cutscene list', 0, 66, 16, 0, -1, cam, null);
  assert.ok(listReply && listReply.includes('nightlord') && listReply.includes('void') && listReply.includes('kalanasa'));

  for (const cmd of ['/cutscene void_sovereign', '/cutscene nightlord', '/cutscene void', '/cutscene kalanasa']) {
    const reply = director.handleCommand(cmd, 0, 66, 16, 0, -1, cam, null);
    assert.equal(reply, 'Playing cutscene: void_sovereign');
    assert.equal(director.active, true);
    director.stop();
  }
  rec.vfx.dispose();
});

test('void_sovereign 4.6s cutscene choreographs gothic reveal, singularity pull, purple-cyan rift slash, pale starlight ring, and clamped bloom', () => {
  const rec = createHost();
  const director = new CutsceneDirector(rec.host);
  const cam = makeCamera(0, 66, 16);
  const playerEye = new THREE.Vector3(0, 66, 16);
  const playerLook = new THREE.Vector3(0, 66, 0);

  assert.equal(director.play('void_sovereign', 0, 64, 0, 0, 66, 16, cam, 'b_void_sovereign'), true);

  let time = 0;
  const dt = 1 / 60;
  let peakBloom = 0;
  let peakChroma = 0;
  let maxRoll = 0;
  let activeAt44 = false;

  while (time < 4.75) {
    cam.position.copy(playerEye);
    cam.lookAt(playerLook);
    cam.rotation.order = 'YXZ';
    cam.fov = 75;

    time += dt;
    director.update(dt, cam, time, 75);
    rec.vfx.update(dt, time);

    assert.ok(Number.isFinite(cam.position.x) && Number.isFinite(cam.position.y) && Number.isFinite(cam.position.z));
    assert.ok(Number.isFinite(cam.rotation.x) && Number.isFinite(cam.rotation.y) && Number.isFinite(cam.rotation.z));
    assert.ok(Number.isFinite(cam.fov) && cam.fov >= 35 && cam.fov <= 100);

    peakBloom = Math.max(peakBloom, rec.gfx.cineBloom);
    peakChroma = Math.max(peakChroma, rec.gfx.cineChroma);
    maxRoll = Math.max(maxRoll, Math.abs(cam.rotation.z));
    if (Math.abs(time - 4.4) < dt * 0.6) activeAt44 = director.active;
  }

  assert.equal(activeAt44, true, 'void_sovereign must still be active at t = 4.4s of its 4.6s duration');
  assert.equal(director.active, false, 'void_sovereign must finish cleanly by 4.75s');
  assert.ok(cam.position.distanceTo(playerEye) < 1e-4, 'camera must return cleanly to player eye');

  // Clamped bloom guarantee (zero white-out!)
  assert.ok(peakBloom > 0.5 && peakBloom <= 0.78, `void_sovereign peak cineBloom must stay clamped in (0.5, 0.78] (got ${peakBloom.toFixed(3)})`);
  assert.ok(peakChroma >= 0.75, `expected dramatic rift chroma spike (got ${peakChroma.toFixed(3)})`);
  assert.ok(maxRoll > 0.08, `expected gothic dutch-tilt roll (got ${maxRoll.toFixed(3)})`);

  // Banner & choreography beats
  assert.equal(rec.banners.length, 1);
  assert.equal(rec.banners[0].title, 'KĀLA-NĀSA');
  assert.equal(rec.banners[0].sub, 'Shape of Night');

  // Singularity core pull sustained above boss floor height
  assert.ok(rec.vfxCalls.singularity.length > 25, 'must trigger & sustain BossVfx.singularity pull');
  assert.ok(rec.vfxCalls.singularity[0].y > 67, 'singularity core must hover at Kāla-Nāsa core height');
  assert.ok(
    rec.vfxCalls.singularity[rec.vfxCalls.singularity.length - 1].progress > rec.vfxCalls.singularity[0].progress,
    'singularity pull progress must ramp upward',
  );

  // Jagged purple-cyan rift slash + cyan bolts + fissures
  assert.ok(rec.vfxCalls.rift.length >= 30, 'must open & sustain jagged dimensional rift slashes');
  const uniqueYaws = new Set(rec.vfxCalls.rift.map((r) => r.yaw.toFixed(2)));
  assert.equal(uniqueYaws.size, 3, 'must carve 3 distinct dimensional rift slashes');
  assert.ok(rec.vfxCalls.bolt >= 2, 'must strike cyan rift-slash bolts');
  assert.equal(rec.vfxCalls.fissures, 1, 'must fracture ground with dark-indigo/cyan fissures');

  // Pale starlight shockwave ring + clamped indigo/starlight dome + particles
  assert.ok(rec.rings.length >= 2, `expected pale starlight shockwave rings (got ${rec.rings.length})`);
  assert.equal(rec.rings[0].cA, 0xb8dcff, 'primary shockwave ring must lead with pale starlight');
  assert.equal(rec.vfxCalls.dome, 1, 'must expand astral singularity shockwave dome');
  assert.ok(rec.particlesCount >= 100, `expected swirling vortex & starlight burst particles (got ${rec.particlesCount})`);

  rec.vfx.dispose();
});

test('void_sovereign cutscene skip() halts sustained singularity & rift VFX cleanly within 0.35s', () => {
  const rec = createHost();
  const director = new CutsceneDirector(rec.host);
  const cam = makeCamera(0, 66, 16);
  const playerEye = new THREE.Vector3(0, 66, 16);
  const playerLook = new THREE.Vector3(0, 66, 0);

  rec.bossAnchor = { x: -8, y: 64, z: -6, h: 4.3 };
  assert.equal(director.play('void_sovereign', 0, 64, 0, 0, 66, 16, cam, 'b_void_sovereign'), true);

  let time = 0;
  const dt = 1 / 60;
  while (time < 2.3) {
    cam.position.copy(playerEye);
    cam.lookAt(playerLook);
    time += dt;
    director.update(dt, cam, time, 75);
    rec.vfx.update(dt, time);
  }
  const singBefore = rec.vfxCalls.singularity.length;
  const riftBefore = rec.vfxCalls.rift.length;
  assert.ok(singBefore > 0 && riftBefore > 0, 'both singularity and rift should be active by t = 2.3s');

  director.skip();
  let skipT = 0;
  while (skipT < 0.35) {
    cam.position.copy(playerEye);
    cam.lookAt(playerLook);
    skipT += dt;
    time += dt;
    director.update(dt, cam, time, 75);
    rec.vfx.update(dt, time);
  }

  assert.equal(director.active, false);
  assert.equal(rec.vfxCalls.singularity.length, singBefore, 'skip must halt singularity VFX immediately');
  assert.equal(rec.vfxCalls.rift.length, riftBefore, 'skip must halt rift VFX immediately');
  assert.ok(cam.position.distanceTo(playerEye) < 1e-4, 'skip must restore player eye cleanly');
  rec.vfx.dispose();
});
