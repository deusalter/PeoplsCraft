// The player's body: walking, sprinting, sneaking, swimming, jumping and flight against a voxel store.
// No camera and no DOM, so the client, the simulation and bots all move the same way.
import { clamp } from '../core/noise';
import { B, T_LIQH, T_LIQUID } from '../data/blocks';
import type { DashSpec, GrappleSpec, WingSpec } from '../data/mobility';
import type { MountDef } from '../data/mounts';
import { Body, boxFree, liquidAt, moveBody, newRayHit, raycast } from './physics';
import { isInsideWindUpdraft } from '../world/gen/skyIslands';
import type { VoxelRead } from './voxels';

const hookRay = newRayHit();

export const WALK = 4.32, SPRINT = 5.75, SNEAK = 1.35, JUMP_V = 8.7, GRAVITY = 32;

/** Held keys and press edges by KeyboardEvent.code. A press edge lasts until a tick has read it. */
export interface InputState { down(code: string): boolean; hit(code: string): boolean }

export class PlayerBody implements Body {
  x = 0; y = 120; z = 0; vx = 0; vy = 0; vz = 0;
  px = 0; py = 0; pz = 0;                 // previous tick position, for interpolation
  hw = 0.3; h = 1.8;
  onGround = false; hitH = false; hitUp = false;
  yaw = 0; pitch = 0;
  sprinting = false; sneaking = false; flying = false; noclip = false;
  inWater = false; headInWater = false; inLava = false;
  moveMult = 1; jumpMult = 1; extraJumps = 0; private jumpsLeft = 0;
  /** Active mobility artifact specs pushed in from PlayerStats each tick. */
  wing: WingSpec | null = null;
  dash: DashSpec | null = null;
  grapple: GrappleSpec | null = null;
  /** Currently ridden 3D mount artifact spec (`KeyM`), or null when on foot. */
  mount: MountDef | null = null;
  /** Wing flight fuel left (seconds), 0 = none / 1 = slow-fall glide / 2 = active flapping, flap pulse counter. */
  wingFuel = 0; gliding: 0 | 1 | 2 = 0; flapN = 0; private flapT = 0;
  /** Active dash burst timer, cooldown, direction, and single-tick edge flag. */
  dashT = 0; dashCd = 0; dashDx = 0; dashDz = 0; dashed = false;
  private lastTapCode = ''; private lastTapAt = -1;
  /** Active grapple anchor world point, cooldown, and single-tick latch/release edges. */
  hook: [number, number, number] | null = null; hookCd = 0; hooked = false; hookReleased = false;
  /** Meteor Dive-Slam state: true while plunging downward with wings, accumulated drop, and single-tick slam impact height. */
  diving = false; diveH = 0; slammed = 0;
  /** Updraft launch pad single-tick edge flag and re-trigger cooldown. */
  launched = false; launchCd = 0;
  /** True while inside an active Overworld Sky-Island Wind-Shrine thermal updraft column. */
  inUpdraft = false;
  /** Innate ledge-mantle single-tick edge flag and cooldown. */
  mantled = false; mantleCd = 0;
  /** Downhill / sprint power-slide timer, cooldown, direction, and single-tick edge flag. */
  slideT = 0; slideCd = 0; slideDx = 0; slideDz = 0; slid = false;
  /** Timed melee parry stance timer, cooldown, and single-tick trigger edge (`KeyG`). */
  parryT = 0; parryCd = 0; parried = false;
  /** False while worn gear will not let the body sprint (docs/rpg/DESIGN.md 4.2, `oldGait`): a sprint is read as a walk. */
  canSprint = true;
  frozen = false;
  autoJump = false; canFly = false;       // options pushed in by the game each tick
  walkDist = 0; protected lastMoved = 0;  // ground distance walked, and the share of it added by the last tick
  hspeed = 0;                             // horizontal speed actually achieved last tick (0 against a wall, unlike vx/vz)
  fallPeak = 0; landed = 0;               // landed = fall distance reported on the tick of landing
  jumps = 0;                              // +1 on every jump, from the ground or in the air: what a movement message reports as `jumped`
  eye = 1.62;
  ex = 0; ey = 0; ez = 0;                 // rendered eye position (interpolated, with bob, without shake)
  private lastW = -1; private lastSpace = -1; private jumpCd = 0;
  protected stall = 0;                    // seconds spent pushing into something without getting anywhere
  private coyote = 0; private jumpBuf = 0;
  private hop = 0; private wasFluid = false;
  protected landDip = 0; protected dipV = 0;   // landing dip of the view: kicked on the tick of landing, sprung back by the camera
  kbx = 0; kbz = 0;                       // decaying knockback velocity

  teleport(x: number, y: number, z: number): void {
    this.x = this.px = this.ex = x; this.y = this.py = y; this.z = this.pz = this.ez = z; this.ey = y + this.eye;
    this.vx = this.vy = this.vz = 0; this.fallPeak = y;
    this.hspeed = this.lastMoved = this.stall = this.coyote = this.jumpBuf = this.hop = this.landDip = this.dipV = 0;
    this.gliding = 0; this.dashT = 0; this.dashed = false; this.hook = null; this.hooked = false; this.hookReleased = false;
    this.diving = false; this.diveH = 0; this.slammed = 0; this.launched = false; this.launchCd = 0; this.inUpdraft = false;
    this.mantled = false; this.mantleCd = 0; this.slideT = 0; this.slideCd = 0; this.slid = false;
    this.parryT = 0; this.parryCd = 0; this.parried = false;
  }

  /** Attempt to fire or release the equipped grappling hook toward the current view direction. */
  toggleGrapple(w: VoxelRead): boolean {
    if (this.hook) { this.hook = null; this.hookReleased = true; return false; }
    const gr = this.grapple;
    if (!gr || this.hookCd > 0 || this.flying) return false;
    const cp = Math.cos(this.pitch), dx = -Math.sin(this.yaw) * cp, dy = Math.sin(this.pitch), dz = -Math.cos(this.yaw) * cp;
    raycast(w, this.x, this.y + this.eye, this.z, dx, dy, dz, gr.range, hookRay, false, true);
    if (!hookRay.hit) return false;
    const hx = this.x + dx * hookRay.dist, hy = this.y + this.eye + dy * hookRay.dist, hz = this.z + dz * hookRay.dist;
    this.hook = [hx, hy, hz];
    this.hookCd = gr.cd;
    this.hooked = true;
    this.dashT = 0;
    if (this.wing) this.wingFuel = this.wing.time;
    return true;
  }

  look(dx: number, dy: number, sens: number): void {
    this.yaw -= dx * sens; this.pitch = clamp(this.pitch - dy * sens, -1.5533, 1.5533);
  }

  tick(dt: number, input: InputState, w: VoxelRead, time: number): void {
    this.px = this.x; this.py = this.y; this.pz = this.z;
    this.landed = 0; this.lastMoved = 0; this.dashed = false; this.hooked = false; this.hookReleased = false; this.slammed = 0; this.launched = false; this.inUpdraft = false; this.mantled = false; this.slid = false; this.parried = false;
    if (this.dashCd > 0) this.dashCd = Math.max(0, this.dashCd - dt);
    if (this.hookCd > 0) this.hookCd = Math.max(0, this.hookCd - dt);
    if (this.launchCd > 0) this.launchCd = Math.max(0, this.launchCd - dt);
    if (this.mantleCd > 0) this.mantleCd = Math.max(0, this.mantleCd - dt);
    if (this.slideCd > 0) this.slideCd = Math.max(0, this.slideCd - dt);
    if (this.parryT > 0) this.parryT = Math.max(0, this.parryT - dt);
    if (this.parryCd > 0) this.parryCd = Math.max(0, this.parryCd - dt);
    if (this.frozen) { this.vx = this.vz = this.kbx = this.kbz = this.hspeed = 0; this.sprinting = false; this.gliding = 0; this.dashT = 0; this.hook = null; this.diving = false; this.diveH = 0; this.slideT = 0; this.parryT = 0; return; }
    if (!w.ready(Math.floor(this.x), Math.floor(this.z))) { this.hspeed = 0; return; }

    const f = (input.down('KeyW') ? 1 : 0) - (input.down('KeyS') ? 1 : 0), s = (input.down('KeyD') ? 1 : 0) - (input.down('KeyA') ? 1 : 0);
    const ctrl = input.down('ControlLeft') || input.down('ControlRight'), shift = input.down('ShiftLeft') || input.down('ShiftRight');
    // `tap` is the press edge: it survives until a tick reads it, so a tap shorter than a tick still jumps
    const jump = input.down('Space'), tap = input.hit('Space');
    if (tap) this.jumpBuf = 0.12; else if (this.jumpBuf > 0) this.jumpBuf -= dt;
    const sy = Math.sin(this.yaw), cy = Math.cos(this.yaw);
    let wx = -sy * f + cy * s, wz = -cy * f - sy * s;
    const wl = Math.hypot(wx, wz);
    if (wl > 0) { wx /= wl; wz /= wl; }

    this.inWater = liquidAt(w, this.x, this.y + 0.4, this.z) === 1;
    // the head is under only below the drawn surface, which sits 2/16 short of the top of an open water cell
    const hy = this.y + this.eye, hid = w.getBlock(Math.floor(this.x), Math.floor(hy), Math.floor(this.z));
    this.headInWater = T_LIQUID[hid] === 1 && (hy - Math.floor(hy) < T_LIQH[hid] / 16 || liquidAt(w, this.x, hy + 1, this.z) === 1);
    this.inLava = liquidAt(w, this.x, this.y + 0.3, this.z) === 2;
    const fluid = this.inWater || this.inLava;

    // sprint: hold R or Ctrl, or double-tap W (R is the browser-safe one: Ctrl+W closes the tab)
    const wasSprinting = this.sprinting;
    if (input.hit('KeyW')) { if (time - this.lastW < 0.28) this.sprinting = true; this.lastW = time; }
    if ((ctrl || input.down('KeyR')) && f > 0) this.sprinting = true;
    const shiftTap = input.hit('ShiftLeft') || input.hit('ShiftRight');
    // Sprint Power-Slide: tap Shift while sprinting on ground to burst-slide low along terrain/slopes
    if (shiftTap && wasSprinting && this.onGround && !fluid && !this.flying && !this.hook && this.hspeed > 4.6 && this.slideCd <= 0) {
      this.slideDx = wl > 0 ? wx : -sy; this.slideDz = wl > 0 ? wz : -cy;
      this.slideT = 0.48; this.slideCd = 0.85; this.slid = true;
    }
    this.sneaking = (shift || this.slideT > 0) && !this.flying;
    if (f <= 0 || (shift && this.slideT <= 0) || !this.canSprint) this.sprinting = false;

    // double-tap Space takes off and lands when flight is allowed
    if (this.canFly && tap) {
      if (time - this.lastSpace < 0.3) { this.flying = !this.flying; this.vy = 0; this.jumpBuf = 0; this.lastSpace = -1; } else this.lastSpace = time;
    }

    if (this.flying) {
      const sp = this.sprinting ? 24 : 11, k = Math.min(1, 10 * dt);
      this.vx += (wx * sp - this.vx) * k; this.vz += (wz * sp - this.vz) * k;
      this.vy += (((jump ? 1 : 0) - (shift ? 1 : 0)) * sp * 0.8 - this.vy) * k;
      if (this.noclip) { this.x += this.vx * dt; this.y += this.vy * dt; this.z += this.vz * dt; }
      else moveBody(w, this, this.vx * dt, this.vy * dt, this.vz * dt);
      this.hspeed = Math.hypot(this.vx, this.vz);
      if (this.canFly && this.onGround && shift && !this.noclip) this.flying = false;   // descending onto the ground lands
      this.fallPeak = this.y; this.coyote = this.stall = this.hop = 0; this.wasFluid = false;
      this.gliding = 0; this.dashT = 0; this.hook = null; this.diving = false; this.diveH = 0;
      return;
    }

    // ---- Grappling hook trigger (KeyF) & reel physics ----
    if (!this.grapple) this.hook = null;
    if (input.hit('KeyF') && this.grapple) { this.diving = false; this.diveH = 0; this.toggleGrapple(w); }

    // ---- Timed Melee Parry stance (`KeyV`; G is the Guide's, and the interface takes it before this sees it) ----
    if (input.hit('KeyV') && this.parryCd <= 0 && !this.hook) {
      this.parryT = 0.35; this.parryCd = 1.2; this.parried = true;
    }

    // ---- Meteor Dive-Slam trigger (KeyX while airborne with equipped wings) ----
    if (input.hit('KeyX') && this.wing && !this.onGround && !fluid && !this.hook && !this.diving) {
      this.diving = true; this.diveH = 0; this.gliding = 0; this.dashT = 0;
      this.vy = Math.min(this.vy, -24);
    }
    if (!this.wing || fluid) { this.diving = false; this.diveH = 0; }

    // ---- Active Dash trigger (KeyC, or double-tap A / D) ----
    let dashHit = input.hit('KeyC');
    for (const code of ['KeyA', 'KeyD'] as const) {
      if (input.hit(code)) {
        if (this.lastTapCode === code && time - this.lastTapAt < 0.24) { dashHit = true; this.lastTapCode = ''; }
        else { this.lastTapCode = code; this.lastTapAt = time; }
      }
    }
    if (dashHit && this.dash && this.dashCd <= 0 && !this.sneaking && !fluid && !this.hook) {
      const fx = wl > 0 ? wx : -sy, fz = wl > 0 ? wz : -cy;
      this.dashDx = fx; this.dashDz = fz;
      this.dashT = this.dash.dur; this.dashCd = this.dash.cd; this.dashed = true;
      this.vx = fx * this.dash.speed; this.vz = fz * this.dash.speed;
      if (!this.onGround) this.vy = Math.max(this.vy, 1.0);
      this.fallPeak = this.y;
    }

    if (this.hook) {
      this.gliding = 0;
      const [hx, hy, hz] = this.hook;
      const gdx = hx - this.x, gdy = hy - (this.y + 0.9), gdz = hz - this.z;
      const dist = Math.hypot(gdx, gdy, gdz);
      if (tap) {
        // Space during grapple performs a crisp slingshot launch boost!
        this.hook = null; this.hookReleased = true;
        this.vy = Math.max(this.vy, JUMP_V * 1.12 * this.jumpMult);
        this.jumpCd = 0.14; this.onGround = false; this.coyote = 0; this.jumpBuf = 0; this.jumps++;
        this.fallPeak = this.y;
      } else if (dist < 1.65 || dist > (this.grapple?.range ?? 24) + 6) {
        this.hook = null; this.hookReleased = true;
        this.vy = Math.max(this.vy, 3.2);
        this.fallPeak = this.y;
      } else {
        const pull = this.grapple!.pullSpeed;
        this.vx = (gdx / dist) * pull; this.vy = (gdy / dist) * pull; this.vz = (gdz / dist) * pull;
        this.fallPeak = this.y;
        const ox = this.x, oz = this.z;
        moveBody(w, this, this.vx * dt, this.vy * dt, this.vz * dt);
        this.hspeed = Math.hypot(this.x - ox, this.z - oz) / dt;
        if (this.hitH && dist < 3.0) { this.hook = null; this.hookReleased = true; this.vy = Math.max(this.vy, 4.5); }
        this.wasFluid = fluid;
        return;
      }
    }

    const wing = this.wing, mount = this.mount;
    const skim = !!mount?.skimLiquids && (this.inWater || this.inLava || liquidAt(w, this.x, this.y - 0.15, this.z) > 0);
    const effFluid = fluid && !skim;
    const speed = (effFluid ? (this.sprinting ? 3.1 : 2.3) : this.sneaking ? SNEAK : this.sprinting ? SPRINT : WALK) * this.moveMult * (mount ? mount.speedMul : 1) * (this.gliding > 0 && wing ? (this.gliding === 2 ? wing.horizMul : 1 + (wing.horizMul - 1) * 0.65) : 1);
    const mountJump = mount ? Math.sqrt(mount.jumpMul) : 1;
    // air control is strong from a standstill (so a hop onto a ledge you are pressed against carries you over it)
    // and falls back to the old gentle rate at full speed, which leaves running jumps on their arc
    const air = (this.gliding > 0 ? 7.5 : 3.2) + 7 * Math.max(0, 1 - Math.hypot(this.vx, this.vz) / Math.max(0.1, speed));
    const accel = effFluid ? 5 : this.onGround || skim ? (wl > 0 ? 15 : 13) : wl > 0 ? air : 0.6;
    const k = Math.min(1, accel * dt);
    if (this.dashT > 0 && this.dash) {
      this.dashT = Math.max(0, this.dashT - dt);
      this.slideT = 0;
      this.vx = this.dashDx * this.dash.speed; this.vz = this.dashDz * this.dash.speed;
    } else if (this.slideT > 0 && !effFluid) {
      this.slideT = Math.max(0, this.slideT - dt);
      const slideSp = 7.2 * this.moveMult * (0.68 + 0.32 * (this.slideT / 0.48));
      this.vx = this.slideDx * slideSp; this.vz = this.slideDz * slideSp;
      if (!this.onGround && this.vy < -2) this.slideT = Math.min(0.42, this.slideT + dt * 0.6); // preserve downhill slope slide
    } else {
      this.slideT = 0;
      this.vx += (wx * speed - this.vx) * k; this.vz += (wz * speed - this.vz) * k;
    }

    if (this.jumpCd > 0) this.jumpCd -= dt;
    if (this.onGround || effFluid || skim) {
      this.jumpsLeft = this.extraJumps + (mount ? mount.extraJumps : 0);
      this.wingFuel = wing ? wing.time : 0;
      this.gliding = 0; this.flapT = 0;
    } else if (!wing) {
      this.wingFuel = 0; this.gliding = 0;
    } else if (this.wingFuel > wing.time) {
      this.wingFuel = wing.time;
    }
    if (skim) {
      // Astral Hoverboard skims effortlessly across water and lava surfaces
      this.coyote = 0.1; this.fallPeak = this.y;
      if (this.vy < 0) this.vy = 0;
      if (this.inWater || this.inLava) this.vy = Math.max(this.vy, 2.2);
      if (jump && this.jumpCd <= 0) {
        this.vy = JUMP_V * this.jumpMult * mountJump; this.jumpCd = 0.14; this.onGround = false; this.coyote = 0; this.jumpBuf = 0; this.jumps++;
      }
    } else if (effFluid) {
      this.coyote = 0;
      if (!this.wasFluid && this.vy < -6) this.vy *= 0.35;            // breaking the surface sheds most of a fall
      if (this.hop > 0) { this.hop -= dt; this.vy -= GRAVITY * dt; }  // committed hop out of the water: plain ballistics
      else {
        this.vy -= 9 * dt; this.vy *= 1 - Math.min(1, 2.6 * dt);
        const climb = wl > 0 && this.hitH && (jump || this.autoJump);
        if (!this.inWater) { if (jump) this.vy = this.hitH ? 7.2 : Math.min(this.vy + 26 * dt, 4.4); }
        else if (jump || climb) {
          // find the surface of the water column we are in, then swim, float or climb out depending on depth
          const bx = Math.floor(this.x), bz = Math.floor(this.z);
          let c = Math.floor(this.y + 0.4), n = 0, top = -1;
          while (n < 2 && T_LIQUID[w.getBlock(bx, c + 1, bz)] === 1) { c++; n++; }
          const depth = c + T_LIQH[w.getBlock(bx, c, bz)] / 16 - this.y;
          if (climb && depth < 1.3) {
            // lowest level ahead with room to stand: the lip of a shelf under the surface, or the bank beside it
            const ax = this.x + wx * 0.5, az = this.z + wz * 0.5, hw = this.hw;
            if (boxFree(w, ax - hw, c + 0.005, az - hw, ax + hw, c + 0.005 + this.h, az + hw)) top = c;
            else if (boxFree(w, ax - hw, c + 1.005, az - hw, ax + hw, c + 1.005 + this.h, az + hw)) top = c + 1;
          }
          if (top >= 0 && top + 0.28 > this.y) { this.vy = Math.sqrt(2 * GRAVITY * (top + 0.28 - this.y)); this.hop = 0.35; }
          else if (jump) {
            if (depth > 1.3) this.vy = Math.min(this.vy + 26 * dt, 4.4);
            else if (this.onGround && depth < 1) { this.vy = 7; this.hop = 0.3; }    // wading: a short hop off the bottom
            else {
              // at the surface: float with the head clear of the water instead of leaping out and falling back
              const want = clamp((depth - 1 + Math.sin(time * 2.6) * 0.035) * 8, -1.5, 3);
              this.vy += (want - this.vy) * Math.min(1, 14 * dt);
            }
          }
        }
      }
      this.fallPeak = this.y;
    } else {
      this.hop = 0;
      const vyPreGrav = this.vy;
      this.vy = Math.max(this.vy - GRAVITY * dt, -62);
      // coyote time: the ground still counts for a moment after walking off an edge
      this.coyote = this.onGround ? 0.1 : Math.max(0, this.coyote - dt);
      let auto = false;
      if ((this.autoJump || !!mount) && !jump && this.onGround && this.hitH && wl > 0 && !this.sneaking && this.jumpCd <= 0) {
        // something at foot level ahead, room to stand one block up on it, and headroom above us
        const ax = this.x + wx * 0.45, az = this.z + wz * 0.45, hw = this.hw;
        auto = !boxFree(w, ax - hw, this.y + 0.05, az - hw, ax + hw, this.y + 1, az + hw)
          && boxFree(w, ax - hw, this.y + 1.001, az - hw, ax + hw, this.y + 1.001 + this.h, az + hw)
          && boxFree(w, this.x - hw, this.y + this.h, this.z - hw, this.x + hw, this.y + this.h + 1.2, this.z + hw);
      }
      if ((jump || auto || this.jumpBuf > 0) && this.coyote > 0 && this.jumpCd <= 0) {
        const wasSliding = this.slideT > 0;
        this.slideT = 0;
        this.vy = JUMP_V * this.jumpMult * mountJump; this.jumpCd = 0.12; this.onGround = false; this.coyote = 0; this.jumpBuf = 0; this.jumps++;
        if (wasSliding) { this.vx += this.slideDx * 1.4; this.vz += this.slideDz * 1.4; }
        else if (this.sprinting && !auto) { this.vx += wx * 1.2; this.vz += wz * 1.2; }
        this.gliding = 0;
      } else if (tap && !this.onGround && this.jumpsLeft > 0 && this.vy < 6) {
        this.vy = JUMP_V * 0.92 * this.jumpMult * mountJump; this.jumpsLeft--; this.fallPeak = this.y; this.jumpBuf = 0; this.jumps++;
        this.gliding = 0;
      } else if (this.diving) {
        this.gliding = 0;
        this.vy = Math.max(this.vy - GRAVITY * 1.4 * dt, -34);
      } else if (wing && jump && !this.onGround && this.jumpCd <= 0 && (this.jumpsLeft <= 0 || this.vy < 1.5)) {
        // Powered wing flight while fuel lasts; automatic slow-fall glide once fuel is spent
        if (wing.hover && this.sneaking && this.wingFuel > 0) {
          this.vy += (0 - this.vy) * Math.min(1, 14 * dt);
          this.wingFuel = Math.max(0, this.wingFuel - dt * 0.55);
          this.gliding = 2;
        } else if (this.wingFuel > 0) {
          this.vy = Math.min(wing.maxVy, this.vy + (GRAVITY + wing.ascent) * dt);
          this.wingFuel = Math.max(0, this.wingFuel - dt);
          this.gliding = 2;
        } else {
          this.vy = Math.max(this.vy, wing.glideVy);
          this.gliding = 1;
        }
        this.fallPeak = this.y;
        if (this.gliding === 2) {
          this.flapT += dt;
          if (this.flapT >= 0.28) { this.flapT -= 0.28; this.flapN++; }
        }
      } else {
        this.gliding = 0;
        if (this.dashT > 0) this.vy = Math.max(this.vy, -1.5);
      }
      // Overworld Sky-Island Wind-Shrine thermal updraft physics (dim === 0, gen >= 3)
      const updraft = !this.diving && !this.sneaking && w.dim === 0 && w.seed !== undefined && w.gen !== undefined
        ? isInsideWindUpdraft(w.seed, this.x, this.y, this.z, w.gen)
        : null;
      if (updraft) {
        this.inUpdraft = true;
        const uDist = Math.hypot(this.x - updraft.x, this.z - updraft.z);
        const radFactor = 1 - 0.12 * Math.min(1, uDist / Math.max(0.5, updraft.radius));
        const relH = clamp((this.y - updraft.y) / Math.max(1, updraft.height), 0, 1);
        const topFade = relH > 0.86 ? Math.max(0.3, 1 - ((relH - 0.86) / 0.14) * 0.7) : 1;
        if (wing) {
          // Gliding / winged thermal lift: buoyant climb up to ~+9.5..11.5 blocks/s, smooth fuel refill, zero fall buildup
          const baseWingVy = clamp(10.5 + (updraft.boost - 15) * 0.5, 9.5, 11.5);
          const targetVy = baseWingVy * radFactor * topFade;
          const netAccel = this.vy < 0 ? 38 : 22;
          if (this.vy < targetVy) {
            const nextVy = Math.min(targetVy, Math.max(vyPreGrav, this.vy) + netAccel * dt);
            if (nextVy > this.vy) this.vy = nextVy;
          }
          this.wingFuel = Math.min(wing.time, this.wingFuel + (2.2 + wing.time * 0.55) * dt);
          if (this.gliding === 0) this.gliding = 1;
          this.fallPeak = this.y;
        } else {
          // Unwinged buoyant air-lift up to ~+6.5 blocks/s + softened landing fall distance
          const targetVy = 6.5 * radFactor * topFade;
          const netAccel = this.vy < 0 ? 34 : 18;
          if (this.vy < targetVy) {
            const nextVy = Math.min(targetVy, Math.max(vyPreGrav, this.vy) + netAccel * dt);
            if (nextVy > this.vy) this.vy = nextVy;
          }
          if (this.vy >= -2) this.fallPeak = this.y;
          else this.fallPeak = this.y + (this.fallPeak - this.y) * Math.exp(-6 * dt);
        }
        if (this.vy > 0.1) { this.onGround = false; this.coyote = 0; }
        this.jumpsLeft = this.extraJumps + (mount ? mount.extraJumps : 0);
      }
      // Innate Ledge-Mantle / Vault: pushing into a 1..2 block lip while airborne + holding Space vaults smoothly over it
      if (!this.onGround && !this.diving && !this.hook && this.mantleCd <= 0 && jump && wl > 0 && this.hitH && this.vy > -8 && this.vy < 4.5) {
        const ax = this.x + wx * 0.5, az = this.z + wz * 0.5, hw = this.hw;
        const lipY = Math.floor(this.y + 1.45) + 1;
        if (lipY - this.y >= 0.45 && lipY - this.y <= 1.85
          && !boxFree(w, ax - hw, lipY - 0.85, az - hw, ax + hw, lipY - 0.1, az + hw)
          && boxFree(w, ax - hw, lipY + 0.01, az - hw, ax + hw, lipY + 0.01 + this.h, az + hw)
          && boxFree(w, this.x - hw, this.y + this.h, this.z - hw, this.x + hw, lipY + this.h, this.z + hw)) {
          this.vy = Math.max(this.vy, 7.6);
          this.vx = wx * 3.8; this.vz = wz * 3.8;
          this.mantled = true; this.mantleCd = 0.45; this.fallPeak = this.y; this.gliding = 0;
        }
      }
    }
    this.wasFluid = fluid;

    let dx = (this.vx + this.kbx) * dt, dz = (this.vz + this.kbz) * dt;
    const kd = Math.max(0, 1 - 6 * dt); this.kbx *= kd; this.kbz *= kd;
    if (this.sneaking && this.onGround && this.slideT <= 0) {
      // refuse to walk off ledges
      const st = 0.05, b = this, gx = dx, gz = dz;
      while (dx !== 0 && boxFree(w, b.x - b.hw + dx, b.y - 0.6, b.z - b.hw, b.x + b.hw + dx, b.y, b.z + b.hw)) dx = Math.abs(dx) <= st ? 0 : dx - Math.sign(dx) * st;
      while (dz !== 0 && boxFree(w, b.x - b.hw, b.y - 0.6, b.z - b.hw + dz, b.x + b.hw, b.y, b.z + b.hw + dz)) dz = Math.abs(dz) <= st ? 0 : dz - Math.sign(dz) * st;
      while (dx !== 0 && dz !== 0 && boxFree(w, b.x - b.hw + dx, b.y - 0.6, b.z - b.hw + dz, b.x + b.hw + dx, b.y, b.z + b.hw + dz)) {
        dx = Math.abs(dx) <= st ? 0 : dx - Math.sign(dx) * st; dz = Math.abs(dz) <= st ? 0 : dz - Math.sign(dz) * st;
      }
      // held at the edge: drop the velocity too, so it does not build up behind the guard
      if (dx === 0 && gx !== 0) this.vx = 0;
      if (dz === 0 && gz !== 0) this.vz = 0;
    }
    const wasGround = this.onGround, ox = this.x, oz = this.z;
    moveBody(w, this, dx, this.vy * dt, dz);
    const moved = Math.hypot(this.x - ox, this.z - oz);
    this.hspeed = moved / dt;
    // only a sustained head-on stall ends a sprint; brushing a wall or hopping up a ledge does not
    if (this.hitH && !fluid && this.hspeed < speed * 0.35) { this.stall += dt; if (this.stall > 0.35) this.sprinting = false; } else this.stall = 0;
    if (this.diving && this.py > this.y) this.diveH += this.py - this.y;
    if (this.y > this.fallPeak || fluid || (this.inUpdraft && wing)) this.fallPeak = this.y;
    if (this.onGround) {
      if (!wasGround) {
        this.landed = Math.max(0.01, this.fallPeak - this.y);
        if (this.diving && this.diveH >= 2.2) { this.slammed = Math.min(24, this.diveH); this.dipV = 5.5; }
        else this.dipV = Math.min(6, this.landed * 1.6);
      }
      this.diving = false; this.diveH = 0;
      this.fallPeak = this.y;
      this.jumpsLeft = this.extraJumps;
      if (wing) this.wingFuel = wing.time;
      this.gliding = 0;
      this.walkDist += moved; this.lastMoved = moved;
    }
    // Spore-Wind Launch Pad (`updraft_pad`): launches the player skyward and refreshes midair mobility
    if (!this.sneaking && !fluid && !this.hook && this.launchCd <= 0 && (this.onGround || this.vy <= 2)) {
      const ux = Math.floor(this.x), uy = Math.floor(this.y), uz = Math.floor(this.z);
      const pad = B.updraft_pad;
      if (w.getBlock(ux, uy, uz) === pad || w.getBlock(ux, Math.floor(this.y - 0.15), uz) === pad) {
        this.vy = 16.5; this.onGround = false; this.coyote = 0;
        this.diving = false; this.diveH = 0; this.gliding = 0;
        this.launched = true; this.launchCd = 0.45;
        this.jumpsLeft = this.extraJumps;
        if (wing) this.wingFuel = wing.time;
        this.fallPeak = this.y;
      }
    }
  }
}

/** A blow from (fx, fz) as the client's own body takes it: pushed away by `knock` less its resistance, and lifted off the
 *  ground unless the resistance holds most of it or the body is planted (docs/rpg/DESIGN.md 4.2). */
export function knockBody(b: PlayerBody, fx: number, fz: number, knock: number, knockRes: number, planted: boolean): void {
  const dx = b.x - fx, dz = b.z - fz, l = Math.hypot(dx, dz) || 1, kr = 1 - Math.min(0.9, knockRes);
  b.kbx += (dx / l) * knock * kr; b.kbz += (dz / l) * knock * kr;
  if (b.onGround && kr > 0.3 && !planted) b.vy = 5;
}
