// The live world behind the title (DIRECTION 6, Title): one seed's ground as the generator makes it, drawn by the game's
// own renderer with its sky, light, water and leaves, the eye turning slowly where that world is entered. No simulation
// runs here and nothing is saved: the chunks are generated in workers and each is taken as unedited, its edit set
// answered empty on the page, so what shows is the world as it stands before anyone has dug in it.
import { GEN } from '../core/constants';
import { strSeed } from '../core/noise';
import { BIOMES } from '../data/biomes';
import { DIMS } from '../data/dims';
import type { C2S } from '../net/protocol';
import { type Env, Gfx, type GfxSettings } from '../render/gfx';
import { findSpawn } from '../sim/rules';
import { STILL } from './kit/screens/play/common';
import { Climate } from '../world/gen/climate';
import { WorkerPool } from '../world/pool';
import { World } from '../world/world';

/** The world shown: a seed whose spawn stands on a low coast, so that one turn of the eye passes a river through
 *  sand, an island of ice in the bay, snowed hills, a cherry wood and terraced grass, all in the open. */
const SEED = strSeed('4471');
/** The view in chunks, under whatever the settings ask for: the title is not where a far view is worth the workers. */
const VIEW = 7;
/** Seconds for a full panoramic yaw sweep, elliptical frontier drift, slow altitude wave, and subtle pitch arc. */
const TURN_S = 360, DRIFT_S = 180, WAVE_S = 90, PITCH_S = 120;
/** Maximum horizontal glide radius in blocks (clamped further at low render distances so chunks never pop in). */
const GLIDE_MAX_R = 10.5, GLIDE_Z_RATIO = 0.76;
/** Where the day stands when the title opens (a quarter is noon), and how far it moves in a second: a luminous
 *  low-sun golden-hour twilight where cross-raking light carves crisp relief across ridges and warms water and horizon. */
const DAY_AT = 0.474, DAY_PER_S = 1 / 24000;
/** Base height over the highest spawn ground, gentle altitude wave amplitude, and minimum clearance over local terrain. */
const RISE = 14.5, WAVE_AMP = 2.2, LOCAL_CLEAR = 7.5, AHEAD_CLEAR = 3.5;
/** Base downward tilt below the horizon and subtle breathing pitch arc. */
const PITCH_BASE = -0.092, PITCH_AMP = 0.026;
/** Cinematic title framing and subtle post-processing depth polish. */
const TITLE_FOV = 68, TITLE_VIG = 0.16, TITLE_BLOOM = 0.06;
/** Warm amber-gold horizon haze multiplier and subtle aerial haze for crisp ridge depth without washing out relief. */
const FOG_TINT_MULT: readonly [number, number, number] = [1.06, 0.95, 0.80];
const TITLE_HAZE_MIN = 0.08;
/** The moment a scripted browser shows: deterministic hero angle over the coastal river, sunlit sand, ice bay, and horizon. */
const STILL_S = 30;

export class TitleWorld {
  private readonly canvas = document.createElement('canvas');
  private readonly gfx: Gfx;
  private readonly pool: WorkerPool;
  private readonly world: World;
  private readonly climate: Climate;
  private readonly sx: number;
  private readonly sz: number;
  private readonly readyR: number;
  private readonly glideR: number;
  private readonly t0 = performance.now();
  private lastFrameMs = 0;
  private lastShadowTime = -1;
  private eyeY = NaN;
  private camY = NaN;
  private raf = 0;
  private gone = false;
  /** A screen of the title's that covers the whole page with the ground tile is up: nothing is drawn under it. */
  hidden = false;
  private readonly env: Env;

  constructor(gfxSettings: GfxSettings) {
    const c = this.canvas;
    // under the page's world canvas and the kit's: the game's own canvas stays untouched for the game
    c.style.cssText = 'position: fixed; inset: 0; width: 100%; height: 100%; display: block;';
    const game = document.getElementById('game');
    document.body.insertBefore(c, game ?? document.body.firstChild);
    this.gfx = new Gfx(c);
    const view = Math.max(1, Math.min(VIEW, Math.round(gfxSettings.renderDist)));
    this.readyR = Math.max(1, view - 2);
    // Keep horizontal frontier glide tightly inside the already-meshed ready region even at low renderDist
    this.glideR = Math.min(GLIDE_MAX_R, Math.max(0, (view - 2) * 2.5));
    this.gfx.applySettings({ ...gfxSettings, renderDist: view, autoScale: false });
    this.gfx.camera.fov = TITLE_FOV;
    this.gfx.camera.updateProjectionMatrix();
    this.gfx.cineVig = TITLE_VIG;
    this.gfx.cineBloom = gfxSettings.bloom ? TITLE_BLOOM : 0;
    const seed = SEED;
    this.climate = new Climate(seed);
    [this.sx, this.sz] = findSpawn(this.climate);
    const cores = navigator.hardwareConcurrency || 4;
    this.pool = new WorkerPool(Math.max(2, Math.min(4, cores - 2)));
    const w = this.world = new World(this.pool, this.gfx.materials, seed, 0);
    w.gen = GEN;
    w.setDim(0, DIMS[0].hasSky);
    w.setView(view, DIMS[0].fogScale);
    // each subscription is answered as the host of an untouched world would answer it: revision 0, no edits
    w.vox.sendTo((m: C2S) => {
      if (m.t !== 'chunks') return;
      const l: [number, number, number, number, number][] = [];
      for (let i = 0; i + 2 < m.sub.length; i += 3) l.push([m.sub[i], m.sub[i + 1], m.sub[i + 2], 0, 0]);
      if (l.length) queueMicrotask(() => { if (!this.gone) w.vox.onCe({ t: 'ce', dim: 0, l }); });
    });
    this.gfx.scene.add(w.group);
    this.gfx.shadowCasters = w.group;
    const bio = BIOMES[this.climate.biomeAt(this.sx, this.sz)] ?? BIOMES[0];
    const fogTint: [number, number, number] = [
      bio.fog[0] * FOG_TINT_MULT[0],
      bio.fog[1] * FOG_TINT_MULT[1],
      bio.fog[2] * FOG_TINT_MULT[2],
    ];
    const haze = Math.min(0.45, Math.max(bio.haze, TITLE_HAZE_MIN));
    this.env = { time: DAY_AT, dim: 0, fogTint, haze, cave: 0, underwater: false, moonTint: null, moonPhase: 0, darkness: 0 };
    window.addEventListener('resize', this.resize);
    this.raf = requestAnimationFrame(this.frame);
  }

  /** The ground round the eye is drawn: what a script waits for before it photographs the title. */
  ready(): boolean { return !Number.isNaN(this.eyeY) && this.world.areaMeshed(this.sx, this.sz, this.readyR) && this.world.counts().waiting === 0; }

  private resize = (): void => { this.gfx.resize(); };

  private frame = (): void => {
    if (this.gone) return;
    this.raf = requestAnimationFrame(this.frame);
    const now = performance.now();
    const dt = this.lastFrameMs > 0 ? Math.min(0.1, Math.max(0, (now - this.lastFrameMs) / 1000)) : 0;
    this.lastFrameMs = now;
    // in a browser a script drives, the eye stands at one moment, so that a photograph is the same each time
    const s = STILL ? STILL_S : (now - this.t0) / 1000;
    const w = this.world, g = this.gfx, cam = g.camera;
    w.update(this.sx, this.sz, 1 << 21);
    w.vox.flush(now);
    // the eye stands once the ground under it has come: over the highest block within 6 of the spawn
    if (Number.isNaN(this.eyeY)) {
      if (!w.ready(this.sx, this.sz)) return;
      let top = 0;
      for (let dz = -6; dz <= 6; dz += 2) for (let dx = -6; dx <= 6; dx += 2) top = Math.max(top, w.topY(this.sx + dx, this.sz + dz));
      this.eyeY = top + RISE;
    }

    // Sweeping panoramic frontier camera: gentle elliptical drift + slow vertical wave + smooth yaw & subtle pitch arc
    const yawBase = (s / TURN_S) * Math.PI * 2;
    const yaw = yawBase + Math.sin(yawBase * 2) * 0.035;
    const driftPhase = (s / DRIFT_S) * Math.PI * 2;
    const cx = this.sx + 0.5 + Math.cos(driftPhase) * this.glideR;
    const cz = this.sz + 0.5 + Math.sin(driftPhase) * this.glideR * GLIDE_Z_RATIO;
    const wave = Math.sin((s / WAVE_S) * Math.PI * 2);
    const pitch = PITCH_BASE + Math.sin((s / PITCH_S) * Math.PI * 2 + 0.45) * PITCH_AMP - wave * 0.01;

    // Keep the gliding eye safely above local terrain, trees, and immediate foreground crests
    const gx = Math.floor(cx), gz = Math.floor(cz);
    let localTop = -1;
    for (let dz = -4; dz <= 4; dz += 4) for (let dx = -4; dx <= 4; dx += 4) {
      localTop = Math.max(localTop, w.topY(gx + dx, gz + dz));
    }
    const aheadTop = w.topY(Math.floor(cx - Math.sin(yaw) * 6), Math.floor(cz - Math.cos(yaw) * 6));
    const minY = Math.max(
      localTop >= 0 ? localTop + LOCAL_CLEAR : this.eyeY,
      aheadTop >= 0 ? aheadTop + AHEAD_CLEAR : this.eyeY,
    );
    const targetY = Math.max(this.eyeY + wave * WAVE_AMP, minY);
    if (STILL || Number.isNaN(this.camY)) this.camY = targetY;
    else this.camY += (targetY - this.camY) * (1 - Math.exp(-dt * 2));

    cam.position.set(cx, this.camY, cz);
    cam.rotation.set(pitch, yaw, 0, 'YXZ');
    cam.updateMatrixWorld();
    this.env.time = DAY_AT + s * DAY_PER_S;
    if (w.uploadsThisFrame > 0 || this.lastShadowTime < 0 || Math.abs(this.env.time - this.lastShadowTime) >= 0.00015) {
      g.shadowDirty = true;
      this.lastShadowTime = this.env.time;
    }
    if (this.hidden) return;
    g.update(s, this.env, cam.position);
    w.setCull(cam.position.x, cam.position.z);
    g.render(false);
  };

  /** Takes the view down for good: its workers, its canvas and its drawing context. */
  dispose(): void {
    if (this.gone) return;
    this.gone = true;
    cancelAnimationFrame(this.raf);
    window.removeEventListener('resize', this.resize);
    this.gfx.cineVig = 0;
    this.gfx.cineBloom = 0;
    this.world.clear();
    this.pool.dispose();
    this.gfx.renderer.dispose();
    this.gfx.renderer.forceContextLoss();
    this.canvas.remove();
  }
}
