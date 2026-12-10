// Pure autonomous Living 3D Echo Companion simulation: shoulder-mounted companion pulses
// that heal, restore Arm, fire magic/chain-lightning/homing projectiles, and feed Resonance.
import { type EchoDef, bestEchoIn } from '../data/echoes';
import { BURST } from './fx';
import { HOTBAR, type Slot } from './inventory';
import { active, type SimPlayer } from './player';
import type { Sim } from './sim';
import { gainResonance } from './ultimates';

const echoCd = new WeakMap<SimPlayer, number>();

function* slotKeys(slots: readonly Slot[], limit = slots.length): Iterable<string> {
  const n = Math.min(limit, slots.length);
  for (let i = 0; i < n; i++) {
    const s = slots[i];
    if (s) yield s.k;
  }
}

/** Resolve a player's active Echo Companion: checks equipped trinkets (`inv.acc`) first, else hotbar (`inv.slots` 0..8). */
export function playerEcho(p: SimPlayer): EchoDef | null {
  return bestEchoIn(slotKeys(p.inv.acc)) ?? bestEchoIn(slotKeys(p.inv.slots, HOTBAR));
}

/** Deterministic per-tick autonomous Echo Companion pulses for every active, living player. */
export function echoTick(sim: Sim, dt: number): void {
  for (const p of sim.players.values()) {
    if (!active(p) || p.stats.dead) continue;
    const echo = playerEcho(p);
    if (!echo) {
      echoCd.delete(p);
      continue;
    }
    const cd = Math.min(echoCd.get(p) ?? echo.interval, echo.interval) - dt;
    if (cd > 1e-9) {
      echoCd.set(p, cd);
      continue;
    }
    echoCd.set(p, echo.interval);

    const realm = sim.realms[p.dim];
    const b = p.body;
    const ox = b.x, oy = b.y + 1.75, oz = b.z;

    if (echo.healHp && p.stats.hp < p.stats.maxHp) {
      p.stats.heal(echo.healHp);
      p.statsDirty = true;
      realm.burst(BURST.puff, ox, oy, oz, 10, echo.color);
    }

    if (echo.armRestore && p.stats.mana < p.stats.maxMana) {
      p.stats.mana = Math.min(p.stats.maxMana, p.stats.mana + echo.armRestore);
      p.statsDirty = true;
    }

    if (echo.proj && echo.dmg > 0) {
      const target = realm.mobs.nearestHostile(b.x, b.y + 1.2, b.z, echo.range);
      if (target && !realm.proj.full) {
        const tx = target.x - ox;
        const ty = target.y + target.h * 0.5 - oy;
        const tz = target.z - oz;
        const len = Math.hypot(tx, ty, tz) || 1;
        const arch = echo.chainJumps
          ? { chain: { jumps: echo.chainJumps, r: 7, dmgMul: 0.65 } }
          : echo.key === 'cleft_moon_echo'
            ? { pierce: true, homing: 8 }
            : undefined;
        realm.proj.fire(
          echo.proj,
          ox, oy, oz,
          tx / len, ty / len, tz / len,
          echo.dmg,
          p,
          0,
          34,
          'magic',
          2,
          false,
          0,
          0,
          0,
          1.4,
          arch,
        );
        realm.burst(BURST.puff, ox, oy, oz, 10, echo.color);
        realm.sound('echo_pulse', 0.65, 1.15, ox, oy, oz);
        if (echo.resGain) {
          const rg = gainResonance(p.resCharge, echo.resGain);
          p.resCharge = rg.next;
          sim.sink.emit({ p: p.slot }, ['res', p.resCharge]);
          if (rg.justReady) sim.sink.emit({ p: p.slot }, ['s', 'ult_ready', 0.9, 1]);
        }
      }
    }
  }
}
