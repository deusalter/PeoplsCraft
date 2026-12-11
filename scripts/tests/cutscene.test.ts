// Unit tests for CutsceneDirector covering Boss 9-12 choreography, BossVfx bridge
// (vortex, singularity, rift, hazard, dome, bolts, fissures), /cutscene command aliases,
// Catmull-Rom spline stability, skip/stop lifecycle, and finale pulses.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { MOB_LIST } from '../../src/data/mobs';
import { BossVfx } from '../../src/render/bossVfx';
import { CutsceneDirector, type CutsceneHost } from '../../src/render/cutscene';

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
    vortex: { radius: number; color: number; progress: number }[];
    singularity: { y: number; radius: number; color: number; progress: number }[];
    rift: { x: number; z: number; yaw: number; length: number; color: number; progress: number }[];
    hazard: { radius: number; color: number; accent: number }[];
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
    vortex: [],
    singularity: [],
    rift: [],
    hazard: [],
  };

  // Wrap real BossVfx methods so every test validates BOTH call semantics AND real Three.js BossVfx execution
  const origDome = realVfx.dome.bind(realVfx);
  realVfx.dome = (...args) => { vfxCalls.dome++; origDome(...args); };

  const origBolt = realVfx.bolt.bind(realVfx);
  realVfx.bolt = (...args) => { vfxCalls.bolt++; origBolt(...args); };

  const origFissures = realVfx.fissures.bind(realVfx);
  realVfx.fissures = (...args) => { vfxCalls.fissures++; origFissures(...args); };

  const origVortex = realVfx.vortex.bind(realVfx);
  realVfx.vortex = (x, y, z, radius, color, progress) => {
    vfxCalls.vortex.push({ radius, color, progress });
    origVortex(x, y, z, radius, color, progress);
  };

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

  const origHazard = realVfx.hazard.bind(realVfx);
  realVfx.hazard = (x, y, z, radius, color, accent) => {
    vfxCalls.hazard.push({ radius, color, accent });
    origHazard(x, y, z, radius, color, accent);
  };

  const sounds: RecordedHost['sounds'] = [];
  const banners: RecordedHost['banners'] = [];
  const rings: RecordedHost['rings'] = [];
  const gfx = {
    cineBar: 0,
    cineChroma: 0,
    cineBloom: 0,
    cineVig: 0,
    bossVfx: realVfx,
  };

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
    audio: {
      play(name: string, vol = 1, pitch = 1) {
        sounds.push({ name, vol, pitch });
      },
    } as unknown as CutsceneHost['audio'],
    particles: {
      spawn() {
        rec.particlesCount++;
      },
    } as unknown as CutsceneHost['particles'],
    slash: {
      spawnRing(x: number, y: number, z: number, cA: number, cB: number, r0: number, r1: number, dur: number) {
        rings.push({ x, y, z, cA, cB, r0, r1, dur });
      },
    } as unknown as CutsceneHost['slash'],
    banner(title: string, sub: string, color: string) {
      banners.push({ title, sub, color });
    },
    bossPos() {
      return rec.bossAnchor;
    },
  };

  return rec;
}

function makeCamera(x = 0, y = 66, z = 14): THREE.PerspectiveCamera {
  const cam = new THREE.PerspectiveCamera(75, 16 / 9, 0.1, 400);
  cam.position.set(x, y, z);
  cam.lookAt(0, 65, 0);
  cam.updateMatrixWorld();
  return cam;
}

function stepCutscene(
  director: CutsceneDirector,
  vfx: BossVfx,
  cam: THREE.PerspectiveCamera,
  playerEye: THREE.Vector3,
  playerLook: THREE.Vector3,
  totalSec: number,
  dt = 1 / 60,
): { maxBar: number; maxChroma: number; maxBloom: number; maxRoll: number; frames: number } {
  let time = 0;
  let maxBar = 0;
  let maxChroma = 0;
  let maxBloom = 0;
  let maxRoll = 0;
  let frames = 0;

  while (time < totalSec) {
    // Emulate player.applyCamera setting the live first-person camera pose before director.update
    cam.position.copy(playerEye);
    cam.lookAt(playerLook);
    cam.rotation.order = 'YXZ';
    cam.fov = 75;

    time += dt;
    director.update(dt, cam, time, 75);
    vfx.update(dt, time);
    frames++;

    assert.ok(Number.isFinite(cam.position.x) && Number.isFinite(cam.position.y) && Number.isFinite(cam.position.z), 'camera position must stay finite');
    assert.ok(Number.isFinite(cam.rotation.x) && Number.isFinite(cam.rotation.y) && Number.isFinite(cam.rotation.z), 'camera rotation must stay finite');
    assert.ok(Number.isFinite(cam.fov) && cam.fov >= 35 && cam.fov <= 100, `camera fov out of bounds: ${cam.fov}`);

    maxRoll = Math.max(maxRoll, Math.abs(cam.rotation.z));
    if (director.active) {
      // Read gfx post-FX from the director's host isn't needed here; callers check rec.gfx directly
    }
  }
  return { maxBar, maxChroma, maxBloom, maxRoll, frames };
}

test('CutsceneDirector registers all 12 bosses and resolves boss1..boss12 + friendly aliases', () => {
  const names = CutsceneDirector.names();
  const expectedBossKeys = [
    'b_colossus', 'b_maw', 'b_warden', 'b_sporemother',
    'b_regent', 'b_luminarch', 'b_hart', 'b_sovereign',
    'b_harrier', 'b_seraph', 'b_abyssal', 'b_arbiter',
  ];

  for (const key of expectedBossKeys) {
    assert.ok(names.includes(key), `missing cutscene spec for ${key}`);
    assert.equal(CutsceneDirector.resolve(key), key);
    assert.equal(CutsceneDirector.resolve(`  ${key.toUpperCase()}  `), key);
  }
  for (const extra of ['fracture', 'dim1', 'dim2', 'beacon']) {
    assert.ok(names.includes(extra), `missing cutscene spec for ${extra}`);
    assert.equal(CutsceneDirector.resolve(extra), extra);
  }

  for (let i = 0; i < expectedBossKeys.length; i++) {
    assert.equal(CutsceneDirector.resolve(`boss${i + 1}`), expectedBossKeys[i]);
    assert.equal(CutsceneDirector.resolve(`BOSS${i + 1}`), expectedBossKeys[i]);
  }

  assert.equal(CutsceneDirector.resolve('harrier'), 'b_harrier');
  assert.equal(CutsceneDirector.resolve('seraph'), 'b_seraph');
  assert.equal(CutsceneDirector.resolve('abyssal'), 'b_abyssal');
  assert.equal(CutsceneDirector.resolve('arbiter'), 'b_arbiter');

  assert.equal(CutsceneDirector.resolve('boss0'), null);
  assert.equal(CutsceneDirector.resolve('boss13'), null);
  assert.equal(CutsceneDirector.resolve('not_a_boss'), null);
});

test('All cutscene specs have valid strictly ascending spline keys and beat timestamps', () => {
  for (const id of CutsceneDirector.names()) {
    const spec = CutsceneDirector.spec(id);
    assert.ok(spec, `spec(${id}) should exist`);
    assert.equal(spec.id, id);
    assert.ok(spec.duration >= 3.5 && spec.duration <= 6.0, `${id} duration ${spec.duration} out of expected range`);
    assert.ok(spec.keys.length >= 4, `${id} needs at least 4 spline keys`);
    assert.equal(spec.keys[0].t, 0, `${id} first key must start at t=0`);
    assert.equal(spec.keys[spec.keys.length - 1].t, 1, `${id} last key must end at t=1`);

    for (let i = 1; i < spec.keys.length; i++) {
      assert.ok(spec.keys[i].t > spec.keys[i - 1].t, `${id} key ${i} t must strictly increase`);
    }
    for (let i = 0; i < spec.beats.length; i++) {
      const b = spec.beats[i];
      assert.ok(b.at >= 0 && b.at < spec.duration, `${id} beat ${i} at=${b.at} must lie in [0, ${spec.duration})`);
      if (i > 0) {
        assert.ok(b.at > spec.beats[i - 1].at, `${id} beat ${i} at=${b.at} must strictly increase`);
      }
    }
  }

  // Boss 9-12 duration requirements: 4.0-4.8s, with b_arbiter at 4.8s
  for (const id of ['b_harrier', 'b_seraph', 'b_abyssal', 'b_arbiter']) {
    const spec = CutsceneDirector.spec(id)!;
    assert.ok(spec.duration >= 4.0 && spec.duration <= 4.8, `${id} duration ${spec.duration} must be in 4.0..4.8s`);
  }
  assert.equal(CutsceneDirector.spec('b_arbiter')!.duration, 4.8);
});

test('playBossByIndex triggers Boss 9-12 cutscenes directly from MOB_LIST indices', () => {
  const rec = createHost();
  const director = new CutsceneDirector(rec.host);
  const cam = makeCamera();

  for (const key of ['b_harrier', 'b_seraph', 'b_abyssal', 'b_arbiter']) {
    const idx = MOB_LIST.findIndex((m) => m.key === key);
    assert.ok(idx >= 0, `${key} must exist in MOB_LIST`);
    const ok = director.playBossByIndex(idx, 0, 64, 0, 0, 66, 14, cam);
    assert.equal(ok, true, `playBossByIndex failed for ${key} (idx=${idx})`);
    assert.equal(director.active, true);
    director.stop();
    assert.equal(director.active, false);
  }

  assert.equal(director.playBossByIndex(99999, 0, 64, 0, 0, 66, 14, cam), false);
  rec.vfx.dispose();
});

test('handleCommand supports /cutscene boss9..boss12, harrier|seraph|abyssal|arbiter, list, and stop', () => {
  const rec = createHost();
  const director = new CutsceneDirector(rec.host);
  const cam = makeCamera();

  assert.equal(director.handleCommand('/help', 0, 66, 14, 0, -1, cam, null), null);

  const listReply = director.handleCommand('/cutscene list', 0, 66, 14, 0, -1, cam, null);
  assert.ok(listReply && listReply.includes('boss1..boss12'));
  assert.ok(listReply.includes('harrier') && listReply.includes('seraph') && listReply.includes('abyssal') && listReply.includes('arbiter'));

  const cases: readonly [string, string][] = [
    ['/cutscene boss9', 'b_harrier'],
    ['/cutscene boss10', 'b_seraph'],
    ['/cutscene boss11', 'b_abyssal'],
    ['/cutscene boss12', 'b_arbiter'],
    ['/cutscene harrier', 'b_harrier'],
    ['/cutscene seraph', 'b_seraph'],
    ['/cutscene abyssal', 'b_abyssal'],
    ['/cutscene arbiter', 'b_arbiter'],
  ];

  for (const [cmd, expectedId] of cases) {
    const reply = director.handleCommand(cmd, 0, 66, 14, 0, -1, cam, null);
    assert.equal(reply, `Playing cutscene: ${expectedId}`);
    assert.equal(director.active, true);
  }

  const stopReply = director.handleCommand('/cutscene stop', 0, 66, 14, 0, -1, cam, null);
  assert.equal(stopReply, 'Cutscene stopped.');
  assert.equal(director.active, false);
  assert.equal(rec.gfx.cineBar, 0);
  assert.equal(rec.gfx.cineChroma, 0);
  assert.equal(rec.gfx.cineBloom, 0);
  assert.equal(rec.gfx.cineVig, 0);

  const errReply = director.handleCommand('/cutscene bogus', 0, 66, 14, 0, -1, cam, null);
  assert.ok(errReply && errReply.includes('boss1..boss12'));
  rec.vfx.dispose();
});

test('Boss 9 (b_harrier / VAYUHA) cutscene choreographs cyclone vortex, twin sand-lightning bolts, golden dome, and dutch-tilt whip', () => {
  const rec = createHost();
  const director = new CutsceneDirector(rec.host);
  const cam = makeCamera(0, 66, 16);
  const playerEye = new THREE.Vector3(0, 66, 16);
  const playerLook = new THREE.Vector3(0, 65, 0);

  assert.equal(director.play('b_harrier', 0, 64, 0, 0, 66, 16, cam, 'b_harrier'), true);
  const stats = stepCutscene(director, rec.vfx, cam, playerEye, playerLook, 4.3);

  assert.equal(director.active, false, 'b_harrier should finish within 4.3s');
  assert.ok(stats.maxRoll > 0.1, `b_harrier must exhibit dramatic dutch-tilt roll (got ${stats.maxRoll})`);
  assert.equal(rec.banners.length, 1);
  assert.equal(rec.banners[0].title, 'VĀYUHA');
  assert.equal(rec.banners[0].sub, 'Sovereign of the Sand-Wind');
  assert.ok(rec.vfxCalls.vortex.length > 20, 'b_harrier must trigger & sustain BossVfx.vortex');
  assert.ok(rec.vfxCalls.vortex[rec.vfxCalls.vortex.length - 1].progress > rec.vfxCalls.vortex[0].progress, 'vortex progress should ramp upward');
  assert.ok(rec.vfxCalls.bolt >= 4, `b_harrier must fire twin sand-lightning bolt salvos (got ${rec.vfxCalls.bolt})`);
  assert.ok(rec.vfxCalls.dome >= 1, 'b_harrier must fire golden shockwave dome');
  assert.ok(rec.rings.length >= 2, 'b_harrier must emit rings');
  assert.ok(rec.particlesCount >= 90, 'b_harrier must spawn cyclone/burst particles');
  assert.ok(cam.position.distanceTo(playerEye) < 1e-4, 'camera must return cleanly to player eye');
  rec.vfx.dispose();
});

test('Boss 10 (b_seraph / MARICI) cutscene choreographs rising spiral, cine_shimmer, rainbow rings, dual prism bolts, and chromatic flare', () => {
  const rec = createHost();
  const director = new CutsceneDirector(rec.host);
  const cam = makeCamera(0, 66, 15);
  const playerEye = new THREE.Vector3(0, 66, 15);
  const playerLook = new THREE.Vector3(0, 66, 0);

  assert.equal(director.play('b_seraph', 0, 64, 0, 0, 66, 15, cam, 'b_seraph'), true);
  let peakChroma = 0;
  let peakBloom = 0;
  let time = 0;
  const dt = 1 / 60;
  while (time < 4.5) {
    cam.position.copy(playerEye);
    cam.lookAt(playerLook);
    time += dt;
    director.update(dt, cam, time, 75);
    rec.vfx.update(dt, time);
    peakChroma = Math.max(peakChroma, rec.gfx.cineChroma);
    peakBloom = Math.max(peakBloom, rec.gfx.cineBloom);
  }

  assert.equal(director.active, false, 'b_seraph should finish within 4.5s');
  assert.equal(rec.banners.length, 1);
  assert.equal(rec.banners[0].title, 'MARĪCI');
  assert.equal(rec.banners[0].sub, 'Prism Cathedral Seraph');
  assert.ok(rec.sounds.filter((s) => s.name === 'cine_shimmer').length >= 2, 'b_seraph must play crystalline cine_shimmer cues');
  assert.ok(rec.rings.length >= 3, `b_seraph must emit multiple rainbow rings (got ${rec.rings.length})`);
  assert.ok(rec.vfxCalls.bolt >= 4, `b_seraph must fire dual prism bolts (got ${rec.vfxCalls.bolt})`);
  assert.ok(rec.vfxCalls.dome >= 1, 'b_seraph must fire prism halo dome');
  assert.ok(peakChroma >= 0.95, `b_seraph must trigger strong chromatic flare (got ${peakChroma})`);
  assert.ok(peakBloom >= 1.35, `b_seraph must trigger strong bloom flare (got ${peakBloom})`);
  rec.vfx.dispose();
});

test('Boss 11 (b_abyssal / KALARATRI) cutscene triggers singularity, dimensional rifts, void hazard, and crimson-violet dome', () => {
  const rec = createHost();
  const director = new CutsceneDirector(rec.host);
  const cam = makeCamera(0, 66, 15);
  const playerEye = new THREE.Vector3(0, 66, 15);
  const playerLook = new THREE.Vector3(0, 66, 0);

  assert.equal(director.play('b_abyssal', 0, 64, 0, 0, 66, 15, cam, 'b_abyssal'), true);
  stepCutscene(director, rec.vfx, cam, playerEye, playerLook, 4.7);

  assert.equal(director.active, false, 'b_abyssal should finish within 4.7s');
  assert.equal(rec.banners.length, 1);
  assert.equal(rec.banners[0].title, 'KĀLARĀTRI');
  assert.equal(rec.banners[0].sub, 'The Eclipse Weaver');
  assert.ok(rec.vfxCalls.singularity.length > 20, 'b_abyssal must trigger & sustain BossVfx.singularity');
  assert.ok(rec.vfxCalls.singularity[0].y > 66, 'singularity must hover above floor at boss core height');
  assert.ok(rec.vfxCalls.singularity[rec.vfxCalls.singularity.length - 1].progress > rec.vfxCalls.singularity[0].progress, 'singularity progress must ramp toward collapse');
  assert.ok(rec.vfxCalls.rift.length >= 30, 'b_abyssal must open & sustain multiple dimensional rifts');
  const uniqueYaws = new Set(rec.vfxCalls.rift.map((r) => r.yaw.toFixed(2)));
  assert.equal(uniqueYaws.size, 3, 'b_abyssal should spawn 3 distinct dimensional rifts around the arena');
  assert.ok(rec.vfxCalls.hazard.length > 20, 'b_abyssal must ignite & sustain void floor hazard');
  assert.ok(rec.vfxCalls.dome >= 1, 'b_abyssal must erupt crimson-violet shockwave dome');
  rec.vfx.dispose();
});

test('Boss 12 (b_arbiter / SURYANT) grand 4.8s climax triggers fissures, 6-pillar solar bolts, hazard, and blinding golden dome', () => {
  const rec = createHost();
  const director = new CutsceneDirector(rec.host);
  const cam = makeCamera(0, 66, 20);
  const playerEye = new THREE.Vector3(0, 66, 20);
  const playerLook = new THREE.Vector3(0, 68, 0);

  assert.equal(director.play('b_arbiter', 0, 64, 0, 0, 66, 20, cam, 'b_arbiter'), true);
  // Still active at t = 4.6s (since duration is 4.8s)
  stepCutscene(director, rec.vfx, cam, playerEye, playerLook, 4.6);
  assert.equal(director.active, true, 'b_arbiter must still be active at 4.6s of its 4.8s runtime');

  // Completes by 4.9s
  stepCutscene(director, rec.vfx, cam, playerEye, playerLook, 0.35);
  assert.equal(director.active, false, 'b_arbiter must finish cleanly after 4.8s');

  assert.equal(rec.banners.length, 1);
  assert.equal(rec.banners[0].title, 'SŪRYĀNT');
  assert.equal(rec.banners[0].sub, 'The Solar Arbiter');
  assert.equal(rec.vfxCalls.fissures, 1, 'b_arbiter must trigger earth-shattering fissures');
  assert.equal(rec.vfxCalls.bolt, 6, 'b_arbiter must ignite 6-pillar solar judgement bolts');
  assert.equal(rec.vfxCalls.dome, 1, 'b_arbiter must detonate blinding golden dome');
  assert.ok(rec.vfxCalls.hazard.length > 20, 'b_arbiter must sustain molten solar arena hazard');
  assert.ok(rec.rings.length >= 3, 'b_arbiter must emit radiant shockwave rings');
  assert.ok(rec.particlesCount >= 120, 'b_arbiter must spawn massive solar pillar & flare particles');
  rec.vfx.dispose();
});

test('skip() cleanly aborts cutscene + sustained VFX within 0.3s and live boss tracking follows moving boss', () => {
  const rec = createHost();
  const director = new CutsceneDirector(rec.host);
  const cam = makeCamera(0, 66, 15);
  const playerEye = new THREE.Vector3(0, 66, 15);
  const playerLook = new THREE.Vector3(0, 66, 0);

  rec.bossAnchor = { x: 10, y: 64, z: -8, h: 6.4 };
  assert.equal(director.play('b_abyssal', 0, 64, 0, 0, 66, 15, cam, 'b_abyssal'), true);

  // Advance 0.5s so singularity starts and live anchor tracks toward (10, 64, -8)
  stepCutscene(director, rec.vfx, cam, playerEye, playerLook, 0.5);
  assert.equal(director.active, true);
  const singBeforeSkip = rec.vfxCalls.singularity.length;
  assert.ok(singBeforeSkip > 0);
  // Camera should have moved significantly toward the tracked boss anchor (+X)
  assert.ok(cam.position.x > 0.5, `camera should track live boss anchor toward +X (got ${cam.position.x})`);

  // Trigger skip -> no further sustained VFX calls, completes within 0.35s, restores player eye
  director.skip();
  stepCutscene(director, rec.vfx, cam, playerEye, playerLook, 0.35);
  assert.equal(director.active, false);
  assert.equal(rec.vfxCalls.singularity.length, singBeforeSkip, 'skip must immediately halt sustained VFX');
  assert.ok(cam.position.distanceTo(playerEye) < 1e-4, 'skip must return camera cleanly to player eye');
  rec.vfx.dispose();
});

test('pulseFinale uses Boss 9-12 signature palettes when defeating each boss', () => {
  const rec = createHost();
  const director = new CutsceneDirector(rec.host);

  const expectedPrimary: Record<string, number> = {
    b_harrier: 0xffb84a,
    b_seraph: 0x7ce4ff,
    b_abyssal: 0xd82a7a,
    b_arbiter: 0xffb838,
  };

  for (const [key, expectedColor] of Object.entries(expectedPrimary)) {
    const idx = MOB_LIST.findIndex((m) => m.key === key);
    rec.rings.length = 0;
    director.pulseFinale(4, 64, -6, idx);
    assert.equal(rec.rings.length, 2, `${key} finale pulse must spawn dual rings`);
    assert.equal(rec.rings[0].cA, expectedColor, `${key} finale ring must use its BOSS_META primary color`);
  }
  rec.vfx.dispose();
});
