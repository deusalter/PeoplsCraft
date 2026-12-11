// Plays the simulation's fx events: sounds, particle bursts, floating text, toasts, banners, shake.
// The per-particle loops and their random numbers live here, not in the simulation.
import type { GameAudio } from '../audio/audio';
import { BLOCKS, T_LAYER } from '../data/blocks';
import { RARITY, item } from '../data/items';
import { MOB_LIST } from '../data/mobs';
import type { Player } from '../player/player';
import type { Particles } from '../render/batches';
import { BURST, type Fx } from '../sim/fx';
import type { PlayHud } from '../ui/play/hud';
import type { World } from '../world/world';
import { peopleLine } from './peopletext';
import type { Session } from './session';

export interface BossVfxApi {
  dome(x: number, y: number, z: number, maxRadius: number, color: number, dur?: number, coreColor?: number): void;
  ring(x: number, y: number, z: number, maxRadius: number, color: number, dur?: number): void;
  bolt(x: number, y: number, z: number, color: number, height?: number, width?: number, dur?: number): void;
  fissures(x: number, y: number, z: number, color: number, accent: number, lines?: number, length?: number): void;
  hazard?(x: number, y: number, z: number, radius: number, color: number, accent: number): void;
  dashLane?(x: number, y: number, z: number, dx: number, dy: number, dz: number, length: number, width: number, color: number, progress: number): void;
  slamZone?(x: number, y: number, z: number, radius: number, color: number, progress: number): void;
  vortex?(x: number, y: number, z: number, radius: number, color: number, progress: number): void;
  singularity?(x: number, y: number, z: number, radius: number, color: number, progress: number): void;
  rift?(x: number, y: number, z: number, yaw: number, length: number, color: number, progress: number): void;
}

export interface FxHost {
  audio: GameAudio; particles: Particles; hud: PlayHud; player: Player; world: World;
  ents: {
    mob(id: number): { x: number; y: number; z: number; h: number } | null;
    boss?(): { def: { key: string } } | null;
  };
  gfx?: {
    flash: number;
    setFlash?: (amount: number, colorHex?: number) => void;
    bossVfx?: BossVfxApi;
    pulseEffect?(flash: number, chroma?: number): void;
  };
  onHit?(crit: boolean): void;
  onParry?(x: number, y: number, z: number): void;
  onBossSummon?(mobIdx: number, x: number, y: number, z: number): void;
  onBossDeath?(mobIdx: number, x: number, y: number, z: number): void;
  onBossPhase?(mobIdx: number, x: number, y: number, z: number): void;
  onDomain?(domainId: number, x: number, y: number, z: number, yaw: number, dur?: number): void;
  onPedestal?(x: number, y: number, z: number, itemKey: string): void;
  onMoonsword?(mobId: number, phase: number, atkState: number, x: number, y: number, z: number, yaw: number, hp: number, maxHp: number): void;
  onTempest?(mobId: number, phase: number, atkState: number, x: number, y: number, z: number, yaw: number, hp: number, maxHp: number): void;
  onSolar?(mobId: number, phase: number, atkState: number, x: number, y: number, z: number, yaw: number, hp: number, maxHp: number): void;
  onFrost?(mobId: number, phase: number, atkState: number, x: number, y: number, z: number, yaw: number, hp: number, maxHp: number): void;
  onVoid?(mobId: number, phase: number, atkState: number, x: number, y: number, z: number, yaw: number, hp: number, maxHp: number): void;
  onUlt?(kind: number, x: number, y: number, z: number, dx: number, dz: number, color: number, slot?: number): void;
  onRes?(charge: number): void;
  onStarfall?(kind: number, x: number, y: number, z: number, big: boolean): void;
  onZiplinePost?(on: boolean, x: number, y: number, z: number): void;
  onZiplineRide?(ax: number, ay: number, az: number, bx: number, by: number, bz: number): void;
  onHeavyArt?(kind: string, x: number, y: number, z: number, dx: number, dy: number, dz: number, color: number, scale: number): void;
  onActiveSkill?(skillKey: string, x: number, y: number, z: number, dx: number, dy: number, dz: number, color: number): void;
  onSkillSync?(equipped: string, count: number, cd: number): void;
  onReaction?(kind: string, x: number, y: number, z: number, color: number): void;
  onIntro?(style: string, x: number, y: number, z: number, dx: number, dy: number, dz: number, color: number): void;
  onConcerto?(charge: number): void;
  onAwakening?(act: number, done: number, total: number, next: string): void;
  onPrismBeam?(ax: number, ay: number, az: number, bx: number, by: number, bz: number, color: number, bounces: number): void;
  onSentry?(id: number, x: number, y: number, z: number, color: number): void;
  onMeteorDive?(x: number, y: number, z: number, radius: number, dropHeight: number, color: number): void;
  onTrial?(state: number, tierIdx: number, wave: number, totalWaves: number, x: number, y: number, z: number, radius: number, modMask: number, colorHex: number): void;
  onWorldEvent?(eventId: string, progress: number, x: number, y: number, z: number, colorHex: number): void;
}

/** The codes the entity store plays itself: projectiles, drops, creature removals, boss marks. */
export const ENTITY_FX: ReadonlySet<string> = new Set(['ps', 'pe', 'da', 'dn', 'dd', 'md', 'mk']);

export const tintOf = (id: number): number => { const t = BLOCKS[id].tint; return t === 1 ? 0x86c653 : t === 2 ? 0x6fb445 : t === 3 ? 0x3a84dc : 0xffffff; };

const TAU = Math.PI * 2;
const ROCK_COLS = [0x7c7266, 0x9c8e7a, 0x5c544a] as const;
const MAGMA_COLS = [0xff6a1a, 0xffd04a, 0xff3810] as const;
const SAND_DEBRIS = [0xe4d39a, 0xcfae62, 0x8c7248] as const;

/** Signature [primary, accent] energy colors per boss for 3D shockwave domes, rings, bolts & ground fissures. */
const BOSS_VFX_COL: Record<string, readonly [number, number]> = {
  b_colossus: [0x6ae05a, 0xffb84a],
  b_maw: [0xff7a22, 0xe4d39a],
  b_warden: [0x6ab8f6, 0xb8ecff],
  b_sporemother: [0x4ae6b8, 0xc8ff8a],
  b_regent: [0xfff0a0, 0x70c8ff],
  b_luminarch: [0xf65af0, 0x5ef0ff],
  b_hart: [0xd86af6, 0xff9ef6],
  b_sovereign: [0xffd27a, 0xfff6c8],
  b_harrier: [0xffb838, 0xffe89a],
  b_seraph: [0x5ef4ff, 0xff70d8],
  b_abyssal: [0xd82a6a, 0x7a1aff],
  b_arbiter: [0xffa624, 0xfff8d0],
};

const bossAccent = (parts: readonly { c: number; em?: number }[]): number => {
  for (const p of parts) if (p.em && p.em > 0.3) return p.c;
  return 0xffe89a;
};

export class FxPlay {
  private popT = 0;
  constructor(private g: FxHost) {}

  tick(dt: number): void { if (this.popT > 0) this.popT -= dt; }

  /** Play the `fx` of a connection, in the order the host sent them; the entity codes are left to the entity store.
   *  Skip transient fx that arrived while the tab was hidden so returning does not blast queued sounds and toasts. */
  connect(s: Session): void { s.on('fx', (m) => { if (s.stale) return; for (const ev of m.l) if (!ENTITY_FX.has(ev[0])) this.play(ev); }); }

  play(ev: Fx): void {
    const g = this.g;
    switch (ev[0]) {
      case 's':
        g.audio.play(ev[1], ev[2], ev[3], ev[4] === undefined ? undefined : [ev[4], ev[5]!, ev[6]!]);
        if (ev[1] === 'parry_clang') g.onParry?.(ev[4] ?? g.player.x, ev[5] ?? (g.player.y + 1.1), ev[6] ?? g.player.z);
        break;
      case 'p': this.burst(ev[1], ev[2], ev[3], ev[4], ev[5], ev[6]); break;
      case 'f': g.hud.floater(ev[1], ev[2], ev[3], ev[4], ev[5], ev[6]); break;
      case 'sy': { const m = g.ents.mob(ev[1]), t = peopleLine(ev[2], ev[3]); if (m && t) g.hud.floater(m.x, m.y + m.h + 0.6, m.z, t, '#ffd9a0', false); break; }
      case 't': if (ev[1]) g.hud.toast(ev[1], ev[2] || undefined); break;
      case 'n': g.hud.showBanner(ev[1], ev[2], ev[3]); break;
      case 'k': g.player.shake(ev[1]); break;
      case 'h': g.hud.hitMark(ev[1]); g.onHit?.(!!ev[1]); break;
      case 'u': {
        const d = item(ev[1]);
        g.hud.pickup(ev[1], ev[2], d.name, RARITY[d.rarity].color, ev[3]);
        if (this.popT <= 0) { g.audio.play('pop', 0.7, 0.9 + Math.random() * 0.3); this.popT = 0.06; }
        break;
      }
      case 'dm': {
        g.onDomain?.(ev[1], ev[2], ev[3], ev[4], ev[5], ev[6]);
        if (ev[1] > 0 && g.gfx) {
          const col = ev[1] === 5 ? 0xa64dff : ev[1] === 4 ? 0x66e8ff : ev[1] === 3 ? 0xffbf33 : ev[1] === 2 ? 0x55e8ff : 0xdd55cc;
          if (g.gfx.setFlash) g.gfx.setFlash(0.55, col);
          else g.gfx.flash = Math.max(g.gfx.flash, 0.55);
        }
        break;
      }
      case 'pd': g.onPedestal?.(ev[1], ev[2], ev[3], ev[4]); break;
      case 'msw': g.onMoonsword?.(ev[1], ev[2], ev[3], ev[4], ev[5], ev[6], ev[7], ev[8], ev[9]); break;
      case 'tmp': g.onTempest?.(ev[1], ev[2], ev[3], ev[4], ev[5], ev[6], ev[7], ev[8], ev[9]); break;
      case 'sol': g.onSolar?.(ev[1], ev[2], ev[3], ev[4], ev[5], ev[6], ev[7], ev[8], ev[9]); break;
      case 'frs': g.onFrost?.(ev[1], ev[2], ev[3], ev[4], ev[5], ev[6], ev[7], ev[8], ev[9]); break;
      case 'vdb': g.onVoid?.(ev[1], ev[2], ev[3], ev[4], ev[5], ev[6], ev[7], ev[8], ev[9]); break;
      case 'ult': g.onUlt?.(ev[1], ev[2], ev[3], ev[4], ev[5], ev[6], ev[7], ev[8]); break;
      case 'res': g.onRes?.(ev[1]); break;
      case 'sf': g.onStarfall?.(ev[1], ev[2], ev[3], ev[4], ev[5] !== 0); break;
      case 'zl': g.onZiplinePost?.(ev[1] !== 0, ev[2], ev[3], ev[4]); break;
      case 'zr': g.onZiplineRide?.(ev[1], ev[2], ev[3], ev[4], ev[5], ev[6]); break;
      case 'hart': g.onHeavyArt?.(ev[1], ev[2], ev[3], ev[4], ev[5], ev[6], ev[7], ev[8], ev[9]); break;
      case 'art': g.onActiveSkill?.(ev[1], ev[2], ev[3], ev[4], ev[5], ev[6], ev[7], ev[8]); break;
      case 'sks': g.onSkillSync?.(ev[1], ev[2], ev[3]); break;
      case 'rxn': g.onReaction?.(ev[1], ev[2], ev[3], ev[4], ev[5]); break;
      case 'intro': g.onIntro?.(ev[1], ev[2], ev[3], ev[4], ev[5], ev[6], ev[7], ev[8]); break;
      case 'cnc': g.onConcerto?.(ev[1]); break;
      case 'awk': g.onAwakening?.(ev[1], ev[2], ev[3], ev[4]); break;
      case 'pbm': g.onPrismBeam?.(ev[1], ev[2], ev[3], ev[4], ev[5], ev[6], ev[7], ev[8]); break;
      case 'snt': g.onSentry?.(ev[1], ev[2], ev[3], ev[4], ev[5]); break;
      case 'dm_dive': {
        g.onMeteorDive?.(ev[1], ev[2], ev[3], ev[4], ev[5], ev[6]);
        const vfx = g.gfx?.bossVfx, r = Math.max(4.5, ev[4]), col = ev[6] || 0xffd27a;
        vfx?.dome(ev[1], ev[2] + 0.1, ev[3], r * 1.15, col, 0.62, 0xffffff);
        vfx?.ring(ev[1], ev[2] + 0.2, ev[3], r * 1.35, col, 0.68);
        vfx?.fissures(ev[1], ev[2] + 0.05, ev[3], col, 0xffffff, Math.min(8, 4 + Math.floor(ev[5] / 8)), r * 1.25);
        g.gfx?.pulseEffect?.(0.28, 0.35);
        break;
      }
      case 'trl': g.onTrial?.(ev[1], ev[2], ev[3], ev[4], ev[5], ev[6], ev[7], ev[8], ev[9], ev[10]); break;
      case 'wev': g.onWorldEvent?.(ev[1], ev[2], ev[3], ev[4], ev[5], ev[6]); break;
    }
  }

  burst(kind: number, x: number, y: number, z: number, a: number, c: number): void {
    const ps = this.g.particles, gfx = this.g.gfx, vfx = gfx?.bossVfx, R = Math.random;
    switch (kind) {
      case BURST.block: {
        const l = this.g.world.getLight(x, y, z), layer = T_LAYER[a * 6], tint = tintOf(a), glow = BLOCKS[a].emissive > 150 ? 0.7 : 0;
        for (let i = 0; i < 18; i++) ps.spawn(x + R(), y + R(), z + R(), (R() - 0.5) * 3.4, R() * 4, (R() - 0.5) * 3.4, 0.5 + R() * 0.4, 0.13, tint, glow, 16, layer, true, Math.max((l >> 4) / 15, 0.2), (l & 15) / 15);
        break;
      }
      case BURST.mobHit: {
        const parts = MOB_LIST[a].parts, pl = this.g.player;
        const dx = x - pl.x, dz = z - pl.z, dl = Math.hypot(dx, dz) || 1;
        const nx = dx / dl, nz = dz / dl;
        for (let i = 0; i < 10; i++) {
          const spark = i < 4;
          const sp = (spark ? 3.8 : 2.6) + R() * 4.2;
          const vx = nx * sp + (R() - 0.5) * 4.8;
          const vy = (spark ? 2.2 : 1.4) + R() * 4.0;
          const vz = nz * sp + (R() - 0.5) * 4.8;
          const col = spark ? (i < 2 ? 0xfff6d0 : 0xffd27a) : parts[(R() * parts.length) | 0].c;
          ps.spawn(x + (R() - 0.5) * 0.25, y + (R() - 0.5) * 0.25, z + (R() - 0.5) * 0.25, vx, vy, vz, spark ? 0.26 + R() * 0.12 : 0.36 + R() * 0.12, spark ? 0.10 + R() * 0.04 : 0.12, col, spark ? 1 : 0.45, spark ? 7 : 12);
        }
        break;
      }
      case BURST.puff: for (let i = 0; i < a; i++) ps.spawn(x, y, z, (R() - 0.5) * 3, R() * 3, (R() - 0.5) * 3, 0.6, 0.12, c, 1, 0); break;
      case BURST.summoned: for (let j = 0; j < 8; j++) ps.spawn(x + (R() - 0.5) * 0.8, y, z + (R() - 0.5) * 0.8, (R() - 0.5) * 1.5, 2 + R() * 2, (R() - 0.5) * 1.5, 0.6, 0.14, a, 1, 2); break;
      case BURST.bossSummon: {
        const def = MOB_LIST[a], parts = def.parts, col = parts[0].c, accent = bossAccent(parts);
        const [vfxCol, vfxAcc] = BOSS_VFX_COL[def.key] ?? [accent, col];
        vfx?.dome(x, y - 0.5, z, 18, vfxCol, 0.85, 0xffffff);
        vfx?.ring(x, y + 0.15, z, 22, vfxAcc, 0.92);
        vfx?.bolt(x, y - 1, z, vfxCol, 40, 1.25, 0.68);
        gfx?.pulseEffect?.(0.45, 0.48);
        // expanding summon shockwave ring
        for (let i = 0; i < 36; i++) {
          const an = (i / 36) * TAU, sp = 10 + R() * 2.5;
          ps.spawn(x + Math.cos(an) * 1.1, y, z + Math.sin(an) * 1.1, Math.cos(an) * sp, 0.8 + R() * 1.2, Math.sin(an) * sp, 0.8 + R() * 0.2, 0.24, (i & 1) ? accent : col, 1, 1.5);
        }
        // soaring skyward light sparks
        for (let i = 0; i < 24; i++) {
          const an = R() * TAU, r = 0.4 + R() * 2.0;
          ps.spawn(x + Math.cos(an) * r, y + R() * 1.5, z + Math.sin(an) * r, (R() - 0.5) * 2.2, 7.5 + R() * 11, (R() - 0.5) * 2.2, 1.1 + R() * 0.45, 0.18 + R() * 0.08, (i & 1) ? 0xffffff : accent, 1, -1.2);
        }
        // radial boss-colored burst
        for (let i = 0; i < 36; i++) ps.spawn(x, y + 0.4, z, (R() - 0.5) * 12, 2 + R() * 10, (R() - 0.5) * 12, 1.1 + R() * 0.35, 0.2, parts[(R() * parts.length) | 0].c, 1, 4.5);
        this.g.onBossSummon?.(a, x, y, z);
        break;
      }
      case BURST.bossDeath: {
        const def = MOB_LIST[a], parts = def.parts, accent = bossAccent(parts);
        const [vfxCol, vfxAcc] = BOSS_VFX_COL[def.key] ?? [accent, 0xffe89a];
        vfx?.dome(x, y - 1, z, 28, vfxCol, 1.15, 0xffffff);
        vfx?.ring(x, y - 0.5, z, 32, 0xffe89a, 1.25);
        vfx?.ring(x, y + 0.2, z, 22, vfxAcc, 0.95);
        vfx?.bolt(x, y - 1.5, z, 0xfff4c0, 48, 1.6, 0.9);
        gfx?.pulseEffect?.(0.75, 0.85);
        // double expanding death shockwave rings
        for (let i = 0; i < 24; i++) {
          const an = (i / 24) * TAU;
          ps.spawn(x + Math.cos(an) * 1.2, y, z + Math.sin(an) * 1.2, Math.cos(an) * 17, 1.2, Math.sin(an) * 17, 0.9, 0.28, (i & 1) ? 0xffffff : 0xffe89a, 1, 1);
          const an2 = an + Math.PI / 24;
          ps.spawn(x + Math.cos(an2) * 1.6, y, z + Math.sin(an2) * 1.6, Math.cos(an2) * 11.5, 2.0, Math.sin(an2) * 11.5, 1.15, 0.26, accent, 1, 2);
        }
        // soaring victory light sparks
        for (let i = 0; i < 36; i++) {
          const an = R() * TAU, r = 0.5 + R() * 2.6;
          ps.spawn(x + Math.cos(an) * r, y + (R() - 0.3) * 2, z + Math.sin(an) * r, (R() - 0.5) * 3.5, 8.5 + R() * 15, (R() - 0.5) * 3.5, 1.5 + R() * 0.6, 0.22 + R() * 0.1, (i & 1) ? 0xfff8d6 : accent, 1, -0.8);
        }
        // massive boss-shatter radial sparks
        for (let i = 0; i < 76; i++) ps.spawn(x, y, z, (R() - 0.5) * 18, 1.5 + R() * 14, (R() - 0.5) * 18, 1.35 + R() * 0.65, 0.22 + R() * 0.1, parts[(R() * parts.length) | 0].c, 1, 6);
        this.g.onBossDeath?.(a, x, y, z);
        break;
      }
      case BURST.bossPhase: {
        const def = MOB_LIST[a], parts = def.parts, accent = bossAccent(parts);
        const [phaseCol, phaseAcc] = BOSS_VFX_COL[def.key] ?? [accent, 0xfff6d4];
        vfx?.dome(x, y - 1.5, z, 22, phaseCol, 0.95, 0xffffff);
        vfx?.ring(x, y - 1.2, z, 26, phaseCol, 1.05);
        vfx?.ring(x, y - 0.6, z, 18, phaseAcc, 0.78);
        vfx?.bolt(x, y - 2, z, phaseCol, 42, 1.35, 0.72);
        gfx?.pulseEffect?.(0.55, 0.65);
        // 48-particle 360 deg high-speed expanding shockwave ring
        for (let i = 0; i < 48; i++) {
          const an = (i / 48) * TAU, sp = 14.5 + R() * 2.5;
          ps.spawn(x + Math.cos(an) * 1.2, y, z + Math.sin(an) * 1.2, Math.cos(an) * sp, (R() - 0.5) * 1.4, Math.sin(an) * sp, 0.78 + R() * 0.18, 0.26, (i % 3 === 0) ? 0xfff6d4 : (i % 3 === 1 ? accent : parts[(R() * parts.length) | 0].c), 1, 0.5);
        }
        // 28 soaring vertical sky-pillar light motes
        for (let i = 0; i < 28; i++) {
          const an = R() * TAU, r = 0.35 + R() * 2.2;
          ps.spawn(x + Math.cos(an) * r, y - 0.8 + R() * 2.4, z + Math.sin(an) * r, Math.cos(an) * 1.2, 9.5 + R() * 13, Math.sin(an) * 1.2, 1.15 + R() * 0.45, 0.22 + R() * 0.1, (i & 1) ? 0xffffff : accent, 1, -1.5);
        }
        // 40 vibrant boss-colored radial sparks
        for (let i = 0; i < 40; i++) {
          const an = R() * TAU, u = R() * 2 - 1, s = Math.sqrt(Math.max(0, 1 - u * u)), sp = 8 + R() * 10;
          ps.spawn(x, y, z, Math.cos(an) * s * sp, u * sp * 0.8 + 2.5, Math.sin(an) * s * sp, 0.9 + R() * 0.4, 0.2 + R() * 0.08, parts[(R() * parts.length) | 0].c, 1, 4);
        }
        this.g.onBossPhase?.(a, x, y, z);
        break;
      }
      case BURST.slamRing: {
        const pl = this.g.player;
        const camDist = Math.hypot(x - pl.ex, y - pl.ey, z - pl.ez);
        const nearCam = camDist < 3.2;
        const bk = this.g.ents.boss?.()?.def.key;
        const [slamCol, accentCol] = (bk && BOSS_VFX_COL[bk]) || [0xffb84a, 0x6ae05a];
        vfx?.dome(x, y, z, Math.max(9, a * 1.45), slamCol, 0.58);
        vfx?.ring(x, y + 0.15, z, Math.max(11, a * 1.7), slamCol, 0.65);
        vfx?.fissures(x, y, z, slamCol, accentCol, 5, Math.max(10, a * 1.6));
        gfx?.pulseEffect?.(0.18, 0.22);
        // fast glowing gold/amber inner shockwave
        for (let i = 0; i < 32; i++) {
          const an = (i / 32) * TAU, sp = a * (2.15 + R() * 0.25);
          ps.spawn(x + Math.cos(an) * 1.0, y + 0.1, z + Math.sin(an) * 1.0, Math.cos(an) * sp, 0.9 + R() * 0.7, Math.sin(an) * sp, 0.48 + R() * 0.1, nearCam ? 0.15 : 0.24, (i & 1) ? 0xffe06a : 0xff9a2e, 1, 1.5);
        }
        // heavy outer stone-dust wave
        for (let i = 0; i < 40; i++) {
          const an = (i / 40) * TAU, sp = a * (1.45 + R() * 0.25);
          ps.spawn(x + Math.cos(an) * 1.6, y, z + Math.sin(an) * 1.6, Math.cos(an) * sp, 1.6 + R() * 1.4, Math.sin(an) * sp, 0.68 + R() * 0.18, nearCam ? 0.14 : 0.26, (i & 1) ? 0xd8c8a8 : 0xb4a488, nearCam ? 0.65 : 0.18, 5);
        }
        // near camera: spawn clean glowing sparks instead of opaque dark-brown rock cubes flying into the lens
        if (nearCam) {
          for (let i = 0; i < 18; i++) {
            const an = R() * TAU, r = 0.6 + R() * a * 0.42, sp = 2.6 + R() * 5.0;
            ps.spawn(x + Math.cos(an) * r, y + 0.15, z + Math.sin(an) * r, Math.cos(an) * sp, 3.2 + R() * 4.5, Math.sin(an) * sp, 0.55 + R() * 0.25, 0.10 + R() * 0.05, (i & 1) ? 0xfff0b8 : 0xffb84a, 1, 6);
          }
        } else {
          // 18 flying ground-chunk boulders erupting upward
          for (let i = 0; i < 18; i++) {
            const an = R() * TAU, r = 0.5 + R() * a * 0.42, sp = 2.2 + R() * 5.2;
            ps.spawn(x + Math.cos(an) * r, y + 0.2, z + Math.sin(an) * r, Math.cos(an) * sp, 5.5 + R() * 6.5, Math.sin(an) * sp, 0.85 + R() * 0.35, 0.28 + R() * 0.14, ROCK_COLS[i % ROCK_COLS.length], 0, 18, -1, true);
          }
        }
        break;
      }
      case BURST.eruption: {
        vfx?.dome(x, y, z, 13, 0xff7a22, 0.65, 0xfff0a0);
        vfx?.ring(x, y + 0.2, z, 15, 0xffa838, 0.72);
        vfx?.fissures(x, y, z, 0xff6a1a, 0xe4d39a, 6, 12);
        gfx?.pulseEffect?.(0.24, 0.25);
        // 28 blazing orange/gold lava sparks
        for (let i = 0; i < 28; i++) {
          const an = R() * TAU, sp = 1.2 + R() * 4.2;
          ps.spawn(x + (R() - 0.5) * 1.2, y + 0.1, z + (R() - 0.5) * 1.2, Math.cos(an) * sp, 7.5 + R() * 10.5, Math.sin(an) * sp, 0.8 + R() * 0.4, 0.22 + R() * 0.1, MAGMA_COLS[i % MAGMA_COLS.length], 1, 11);
        }
        // 20 bright lingering embers
        for (let i = 0; i < 20; i++) {
          ps.spawn(x + (R() - 0.5) * 1.8, y + 0.3, z + (R() - 0.5) * 1.8, (R() - 0.5) * 12, 4 + R() * 6.5, (R() - 0.5) * 12, 1.05 + R() * 0.5, 0.14 + R() * 0.06, (i & 1) ? 0xffb83a : 0xfff0a0, 1, 2.2);
        }
        // 24 tumbling sandstone debris chunks
        for (let i = 0; i < 24; i++) {
          ps.spawn(x + (R() - 0.5) * 1.4, y + 0.2, z + (R() - 0.5) * 1.4, (R() - 0.5) * 13, 5.5 + R() * 8.5, (R() - 0.5) * 13, 0.9 + R() * 0.4, 0.24 + R() * 0.12, SAND_DEBRIS[i % SAND_DEBRIS.length], 0, 16, -1, true);
        }
        break;
      }
      case BURST.teleport: {
        const bk = this.g.ents.boss?.()?.def.key;
        const tpCol = (bk && BOSS_VFX_COL[bk]?.[0]) || 0xb8ecff;
        vfx?.ring(x, y + 0.3, z, 6.5, tpCol, 0.42);
        vfx?.bolt(x, y, z, tpCol, 18, 0.45, 0.28);
        for (let i = 0; i < 24; i++) ps.spawn(x, y + R() * a, z, (R() - 0.5) * 6, (R() - 0.5) * 6, (R() - 0.5) * 6, 0.5, 0.16, 0xffffff, 1, 0);
        break;
      }
      case BURST.footfall: for (let i = 0; i < 8; i++) ps.spawn(x + (R() - 0.5) * 1.2, y, z + (R() - 0.5) * 1.2, (R() - 0.5) * 3, 0.8 + R() * 1.6, (R() - 0.5) * 3, 0.6, 0.18, 0xb8ac94, 0, 5); break;
      case BURST.forgeSmoke: ps.spawn(x + 0.5 + (R() - 0.5) * 0.4, y + 1.05, z + 0.5 + (R() - 0.5) * 0.4, 0, 0.8, 0, 1.2, 0.1, 0x8a8a92, 0, -0.4); break;
    }
  }
}
