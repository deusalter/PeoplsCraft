// Developer commands: the cheat console, and what the test harness needs to set a scene.
import { BUILD_MAX } from '../core/constants';
import { B } from '../data/blocks';
import { tx } from '../core/text';
import { AWAKENING_MILESTONES } from '../data/awakening';
import { ITEMS, MOD_BY_KEY, TIERS } from '../data/items';
import { BOSS_TROPHIES } from '../data/trophies';
import { ALL_BOSSES, MOBS } from '../data/mobs';
import { TRIAL_MODS, TRIAL_TIERS, type TrialModKey, type TrialTierKey } from '../data/trials';
import { Climate } from '../world/gen/climate';
import { CAVERN_KINDS, type CavernKind, locateCavern } from '../world/gen/caverns';
import { SKY_ISLAND_KINDS, type SkyIslandKind, nearestSkyIsland } from '../world/gen/skyIslands';
import { MONOLITH_KINDS, nearestMonolith } from '../world/gen/monoliths';
import { DUNGEON_KINDS, DUNGEON_SPECS, type DungeonKind, type DungeonPlacement, buildDungeon } from '../world/gen/dungeons';
import { LANDMARK_KINDS, type LandmarkKind, buildLandmark } from '../world/gen/landmarks';
import { isLandmarkBlocked, locate, structDim } from '../world/gen/structures';
import type { ChunkWriter } from '../world/gen/types';
import { BODY_Y_MAX, BODY_Y_MIN, XZ_MAX } from '../net/protocol';
import { hashBlocks } from './genjob';
import { type SimPlayer, toRecord } from './player';
import { standSpot } from './rules';
import type { Sim } from './sim';
import { sendTp, travel } from './travel';
import { dropTest } from './old';
import { standingCheat } from './standing';
import { startMoonsword } from './moonsword';
import { startTempestBoss } from './tempestBoss';
import { startSolarBoss, triggerSolarCutscene } from './solarBoss';
import { startFrostBoss, triggerFrostCutscene } from './frostBoss';
import { startVoidBoss, triggerVoidCutscene } from './voidBoss';
import { startStarfall } from './starfall';
import { ULT_MAX } from './ultimates';
import { CONCERTO_MAX, setConcerto } from './synergy';
import { cycleActiveSkill, equipActiveSkill, getSkillState, learnAllActiveSkills } from './activeSkills';
import { awakeningBonusesOf, getAwakeningState, nextMilestoneFor, tickAwakening } from './awakening';
import { harmTest } from './states';
import { getPlayerTrialMods, startBossRush, startTrial, stopTrial, togglePlayerTrialMod } from './trials';
import { isWorldEventId } from '../data/worldEvents';
import { parseWeatherOverride, WEATHER_OVERRIDE_MODES } from '../data/weather';
import { startWorldEvent, stopWorldEvent } from './worldEvents';
import { eruptTurningSeamVeins, summonWarband } from './worldEvolution';
import { MAX_TEMPER_LEVEL } from '../data/mastery';
import { isTemperableWeapon, masteryBonusesOf } from './mastery';

let climate: Climate | null = null, climateSeed = NaN;
/** The most cells one `fill` sets. */
const FILL_MAX = 32768;
/** The most chunks one `hash` answers: the bound of the harness's `/hash`. */
const HASH_MAX = 1024;

/** A number typed into a command, when it is one and lies in [lo, hi]; else null. A command never puts NaN or an
 *  infinity into the world: a body there could never move again, and the save would write it as null. */
function num(s: string | undefined, lo: number, hi: number, int = false): number | null {
  if (s === undefined || s.trim() === '') return null;
  const n = Number(s);
  return Number.isFinite(n) && n >= lo && n <= hi && (!int || Number.isInteger(n)) ? n : null;
}
/** FNV-1a 32 over the UTF-16 code units of a string. */
function fnv(t: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  return h >>> 0;
}
/** What `simhash` covers (10.1): every player in memory as its record holds it, every creature, shot and drop of every realm,
 *  and the shared state with the random stream. Nothing a client's wall clock sets (round trips, `seen`) is in it. */
function simState(sim: Sim): string {
  const players = [...sim.players.values()].map((p) => toRecord(p, 0));
  const realms = sim.realms.map((r) => ({
    mobs: r.mobs.list.filter((m) => m.active).map((m) => [m.id, m.def.key, m.x, m.y, m.z, m.vx, m.vy, m.vz, m.yaw, m.hp, m.state, m.timer]),
    proj: r.proj.list.filter((q) => q.active).map((q) => [q.id, q.x, q.y, q.z, q.vx, q.vy, q.vz, q.life]),
    drops: r.drops.list.filter((d) => d.active).map((d) => [d.id, d.it.k, d.it.n, d.x, d.y, d.z, d.age]),
  }));
  return JSON.stringify({ players, realms, shared: sim.exportShared() });
}
const xz = (s: string | undefined): number | null => num(s, -XZ_MAX, XZ_MAX), y = (s: string | undefined): number | null => num(s, BODY_Y_MIN, BODY_Y_MAX);

export function cheat(sim: Sim, p: SimPlayer, cmd: string): string {
  const a = cmd.trim().split(/\s+/), b = p.body, realm = sim.realms[p.dim], mobs = realm.mobs, st = p.stats;
  const onOff = (cur: boolean): boolean => (a[1] === 'on' ? true : a[1] === 'off' ? false : !cur);
  switch (a[0]) {
    case 'give': {
      if (!ITEMS.has(a[1])) return tx('cmd:unknown_item', { key: a[1] });
      const n = a[2] === undefined ? 1 : num(a[2], 1, 1e6, true);
      // a third word gives a piece that setting (scenario rework: a Dull sword left to settle)
      const m = a[3] !== undefined && MOD_BY_KEY.has(a[3]) ? a[3] : undefined;
      if (n === null || (a[3] !== undefined && !m)) return 'give <item> [count] [setting]';
      return p.inv.add(m ? { k: a[1], n, m } : { k: a[1], n }) ? tx('cmd:full') : tx('cmd:gave', { n, key: a[1] });
    }
    case 'time': sim.shared.clock = Math.floor(sim.shared.clock) + (a[1] === 'day' ? 0.15 : a[1] === 'night' ? 0.6 : a[1] === 'dusk' ? 0.49 : num(a[1], -1e6, 1e6) ?? 0); return tx('cmd:time');
    case 'tp': {
      const x = xz(a[1]), ty = y(a[2]), z = xz(a[3]);
      if (x === null || ty === null || z === null) return 'tp <x> <y> <z>';
      b.teleport(x, ty, z); sendTp(sim, p, false); return tx('cmd:teleported');
    }
    case 'fly': p.modes.fly = b.flying = !b.flying; return 'fly ' + b.flying;
    case 'creative': p.modes.creative = !p.modes.creative; p.modes.fly = false; b.flying = p.modes.creative; return 'creative ' + p.modes.creative;
    case 'god': p.modes.god = onOff(p.modes.god); return 'god ' + p.modes.god;
    case 'heal': st.hp = st.maxHp; st.hunger = 20; st.mana = st.maxMana; return tx('cmd:healed');
    case 'level': { const n = num(a[1], 1, 1000, true) ?? 1; st.level = n; st.points += 2 * n; st.recompute(p.inv); return tx('cmd:level'); }
    // the world's hostiles, wherever they are; the caller is credited with those of its own realm
    case 'kill': for (const r of sim.realms) for (const m of r.mobs.list) if (m.active && m.def.hostile) r.mobs.hurt(m, 1e6, 0, 0, 0, false, r === realm ? p : null); return tx('cmd:cleared');
    case 'spawn': if (!MOBS.has(a[1])) return tx('cmd:unknown_creature', { key: a[1] }); return mobs.spawn(a[1], b.x + 3, b.y + 1, b.z) ? tx('cmd:spawned') : tx('cmd:failed');
    // an overworld event and an overworld boss fight never run together: their creatures are both marked event
    case 'boss': { const d = findBoss(a[1]); if (p.dim === 0 && sim.events.active) sim.events.end(false); if (p.dim === 0 && sim.worldEvent) sim.worldEvent = stopWorldEvent(sim, sim.worldEvent, false, true); const m = mobs.spawn(d.key, b.x, b.y + 3, b.z + 8); if (m) m.boss!.altar = [b.x, b.y, b.z]; return d.name; }
    case 'flag': if (!a[1]) return 'flag <name>'; sim.addFlag(a[1]); return tx('cmd:flag');
    case 'event': if (a[1] !== 'raid' && a[1] !== 'moon' && a[1] !== 'ashen') return 'event raid|moon|ashen'; if (sim.realms[0].mobs.boss()) return 'not during a boss fight in the Overworld'; sim.events.start(a[1]); return tx('cmd:event');
    case 'worldevent': {
      const sub = a[1];
      if (sub === 'off' || sub === 'stop' || sub === 'end') {
        if (sim.worldEvent) sim.worldEvent = stopWorldEvent(sim, sim.worldEvent, false);
        sim.sink.emit({ p: p.slot }, ['t', tx('toast:wev_stopped'), '#cfd9e8']);
        return 'worldevent ' + 'off';
      }
      if (!isWorldEventId(sub)) return 'worldevent blood_eclipse|solar_flare|astral_convergence|off';
      if (sim.events.active) sim.events.end(false);
      if (sim.worldEvent) sim.worldEvent = stopWorldEvent(sim, sim.worldEvent, false, true);
      sim.worldEvent = startWorldEvent(sim, sub, p.dim);
      return 'worldevent ' + sub;
    }
    case 'weather': {
      const usage = 'weather ' + [...WEATHER_OVERRIDE_MODES, 'auto'].join('|');
      if (!a[1]) return usage;
      const parsed = parseWeatherOverride(a[1]);
      if (!parsed.valid) return usage;
      return 'weather ' + parsed.label;
    }
    case 'dim': travel(sim, p, (num(a[1], 0, sim.realms.length - 1, true) ?? 0) as 0 | 1 | 2); return tx('cmd:travelling');
    case 'gear': { const t = TIERS[num(a[1], 0, TIERS.length - 1, true) ?? 2]; for (const k of ['sword', 'pickaxe', 'axe', 'bow', 'staff', 'totem', 'melee_0', 'melee_1', 'melee_2']) if (ITEMS.has(`${t.key}_${k}`)) p.inv.add({ k: `${t.key}_${k}`, n: 1 }); p.inv.add({ k: 'arrow', n: 99 }); p.inv.add({ k: 'salve', n: 10 }); return tx('cmd:gear', { name: t.name }); }
    case 'kit': {
      const packs: Record<string, [string, number][]> = {
        mobility: [['solar_cairn_wings', 1], ['prism_blink', 1], ['prism_tether', 1], ['sovereign_light', 1], ['stormplume_wings', 1], ['leaf_glider', 1]],
        apex: [['world_breaker', 1], ['eclipse_cleaver', 1], ['sky_weaver_bow', 1], ['nova_conduit', 1], ['sovereign_lash', 1], ['sand_chakram', 1], ['prism_arrow', 99], ['greater_tonic', 10]],
        arena: [['hearth_brazier', 2], ['resonance_pylon', 2], ['whetstone_post', 1], ['updraft_pad', 6], ['ward_turret', 2], ['ash_mine', 6], ['town_pylon', 2], ['relic_pedestal', 4], ['seam_beacon', 1], ['trial_altar', 1]],
        faction: [['house_ward_charm', 1], ['ash_pyre_charm', 1], ['ward_aegis_blade', 1], ['ash_cinder_bow', 1], ['ember_arrow', 99]],
        mythic: [['eclipse_cleaver', 1], ['blink_shard', 1], ['halo_scepter', 1], ['seeker_harp', 1], ['splitter_glaive', 1], ['ember_flail', 1], ['void_harpoon', 1], ['vampire_fang', 1], ['berserk_heart', 1], ['seam_elixir', 5], ['seam_beacon', 1], ['relic_pedestal', 2]],
        mounts: [['ash_hound_whistle', 1], ['cloud_strider_bridle', 1], ['astral_hoverboard', 1], ['starfall_blade', 1], ['comet_bow', 1], ['star_shard', 12], ['prism_arrow', 99]],
        echoes: [['wisp_lantern_echo', 1], ['spore_sprite_echo', 1], ['storm_owl_echo', 1], ['prism_seraph_echo', 1], ['cleft_moon_echo', 1], ['zipline_post', 8]],
        weapons: [['eclipse_cleaver', 1], ['tempest_halberd', 1], ['veil_odachi', 1], ['seam_reaper', 1], ['eclipse_fangs', 1], ['astral_codex', 1], ['prism_raillance', 1], ['solstice_lance', 1], ['ashen_katana', 1], ['hollow_scythe', 1], ['thorn_fangs', 1], ['spore_grimoire', 1]],
        bossweapons: [['glacial_halberd', 1], ['crucible_maul', 1], ['vajra_stormspear', 1], ['seraph_prismbow', 1], ['abyssal_twinblades', 1], ['arbiter_greatsword', 1], ['nightlord_greatsword', 1], ['night_tear_orb', 1]],
        armor: [['skydancer_0', 1], ['skydancer_1', 1], ['skydancer_2', 1], ['stormcaller_0', 1], ['stormcaller_1', 1], ['stormcaller_2', 1], ['duelist_0', 1], ['duelist_1', 1], ['duelist_2', 1], ['crucible_0', 1], ['crucible_1', 1], ['crucible_2', 1]],
        skills: [['scroll_root_snare', 1], ['scroll_sand_step', 1], ['scroll_spore_nova', 1], ['scroll_prism_clone', 1], ['scroll_tempest_spear', 1], ['scroll_astral_well', 1], ['scroll_lunar_rift', 1], ['scroll_solar_aegis', 1], ['scroll_gale_vault', 1], ['scroll_shadow_swap', 1], ['scroll_prism_beam', 1], ['scroll_sky_breaker', 1], ['scroll_star_chorus', 1], ['scroll_eclipse_domain', 1]],
        masterplan: [['warband_horn', 1], ['prism_refractor', 1], ['sentry_totem_rod', 1], ['resonance_pylon', 8], ['solar_cairn_wings', 1]],
        flasks: [['flask_resonance', 20], ['flask_gale', 20], ['flask_aegis', 20], ['flask_crit', 20], ['flask_starlight', 20], ['flask_voidward', 20]],
        trophies: BOSS_TROPHIES.map((t): [string, number] => [t.id, 1]),
      };
      const pick = packs[a[1]] ? a[1] : 'mobility';
      for (const [k, n] of packs[pick]) if (ITEMS.has(k)) p.inv.add({ k, n });
      if (pick === 'skills') {
        learnAllActiveSkills(p);
        const sk = getSkillState(p);
        sim.sink.emit({ p: p.slot }, ['sks', sk.equipped, sk.learned.length, sk.cd]);
      }
      p.stats.recompute(p.inv);
      return tx('cmd:gear', { name: pick });
    }
    case 'skill': {
      const sub = a[1];
      if (!sub || sub === 'all') {
        learnAllActiveSkills(p);
      } else if (sub === 'next' || sub === 'cycle') {
        cycleActiveSkill(p, 1);
      } else {
        learnAllActiveSkills(p);
        equipActiveSkill(p, sub);
      }
      const sk = getSkillState(p);
      sim.sink.emit({ p: p.slot }, ['sks', sk.equipped, sk.learned.length, sk.cd]);
      return 'skill ' + (sk.equipped || 'none');
    }
    case 'moon':
    case 'cutscene': {
      const off = a[1] === 'off' || a[1] === 'end';
      const dur = num(a[1], 6, 300) ?? 45;
      sim.sink.emit({ dim: p.dim }, ['dm', off ? 0 : 1, b.x, b.y + 1, b.z, b.yaw, dur]);
      return 'moon ' + (!off);
    }
    case 'moonsword': {
      if (!sim.moonsword) sim.moonsword = startMoonsword(sim, p, Math.floor(b.x), Math.floor(b.y), Math.floor(b.z));
      return 'moonsword ' + (!!sim.moonsword);
    }
    case 'tempestboss': {
      if (!sim.tempest) sim.tempest = startTempestBoss(sim, p, Math.floor(b.x), Math.floor(b.y), Math.floor(b.z));
      return 'tempestboss ' + (!!sim.tempest);
    }
    case 'tempestcutscene': {
      const off = a[1] === 'off' || a[1] === 'end';
      const dur = num(a[1], 6, 300) ?? 45;
      sim.sink.emit({ dim: p.dim }, ['dm', off ? 0 : 2, b.x, b.y + 1, b.z, b.yaw, dur]);
      return 'tempest ' + (!off);
    }
    case 'solarboss': {
      if (!sim.solar) sim.solar = startSolarBoss(sim, p, Math.floor(b.x), Math.floor(b.y), Math.floor(b.z));
      return 'solarboss ' + (!!sim.solar);
    }
    case 'solarcutscene': {
      const off = a[1] === 'off' || a[1] === 'end';
      if (off) {
        sim.sink.emit({ dim: p.dim }, ['dm', 0, b.x, b.y + 1, b.z, b.yaw, 0]);
        return 'solar ' + false;
      }
      sim.solar = triggerSolarCutscene(sim, p);
      return 'solar ' + (!!sim.solar);
    }
    case 'frostboss': {
      if (!sim.frostBoss) sim.frostBoss = startFrostBoss(sim, p, Math.floor(b.x), Math.floor(b.y), Math.floor(b.z));
      return 'frostboss ' + (!!sim.frostBoss);
    }
    case 'frostcutscene': {
      const off = a[1] === 'off' || a[1] === 'end';
      if (off) {
        sim.sink.emit({ dim: p.dim }, ['dm', 0, b.x, b.y + 1, b.z, b.yaw, 0]);
        return 'frost ' + false;
      }
      sim.frostBoss = triggerFrostCutscene(sim, p, sim.frostBoss);
      return 'frost ' + (!!sim.frostBoss);
    }
    case 'voidboss': {
      if (!sim.voidBoss) sim.voidBoss = startVoidBoss(sim, p, Math.floor(b.x), Math.floor(b.y), Math.floor(b.z));
      return 'voidboss ' + (!!sim.voidBoss);
    }
    case 'voidcutscene': {
      const off = a[1] === 'off' || a[1] === 'end';
      if (off) {
        sim.sink.emit({ dim: p.dim }, ['dm', 0, b.x, b.y + 1, b.z, b.yaw, 0]);
        return 'void ' + false;
      }
      sim.voidBoss = triggerVoidCutscene(sim, p, sim.voidBoss);
      return 'void ' + (!!sim.voidBoss);
    }
    case 'temper': {
      const h = p.inv.held();
      if (!isTemperableWeapon(h)) return 'temper: hold a weapon';
      const lvl = num(a[1], 0, MAX_TEMPER_LEVEL, true) ?? Math.min(MAX_TEMPER_LEVEL, (h!.t ?? 0) + 1);
      h!.t = lvl > 0 ? lvl : undefined;
      p.inv.touch();
      p.stats.recompute(p.inv);
      const mb = masteryBonusesOf(h);
      return `temper ${h!.k} +${mb.level} (${mb.tierName})`;
    }
    case 'domain': {
      const off = a[1] === 'off' || a[1] === 'end' || a[1] === '0';
      if (off) {
        sim.sink.emit({ dim: p.dim }, ['dm', 0, b.x, b.y + 1, b.z, b.yaw, 0]);
        return 'domain ' + false;
      }
      const id = num(a[1], 1, 5, true) ?? 1;
      const dur = num(a[2], 6, 300) ?? 45;
      sim.sink.emit({ dim: p.dim }, ['dm', id, b.x, b.y + 1, b.z, b.yaw, dur]);
      return 'domain ' + id;
    }
    case 'landmark': {
      const kind = a[1] as LandmarkKind | undefined;
      if (!kind || !(LANDMARK_KINDS as readonly string[]).includes(kind)) {
        return LANDMARK_KINDS.join(' ');
      }
      const ox = Math.floor(b.x - Math.sin(b.yaw) * 14);
      const oz = Math.floor(b.z - Math.cos(b.yaw) * 14);
      const oy = realm.ready(ox, oz)
        ? Math.floor(standSpot(realm, ox, Math.floor(b.y + 8), oz)[1])
        : Math.floor(b.y);
      buildLandmark(
        kind,
        (lx, ly, lz, id) => {
          if (ly >= 1 && ly <= BUILD_MAX && realm.ready(lx, lz)) realm.setBlock(lx, ly, lz, id);
        },
        (cx, cy, cz, table) => {
          if (cy >= 1 && cy <= BUILD_MAX && realm.ready(cx, cz)) {
            realm.setBlock(cx, cy, cz, B.chest);
            realm.setEnt(cx, cy, cz, 'chest', { s: null, loot: table });
          }
        },
        ox,
        oy,
        oz,
      );
      return `${kind} ${ox} ${oy} ${oz}`;
    }
    case 'dungeon': {
      const kind = a[1] as DungeonKind | undefined;
      if (!kind || !(DUNGEON_KINDS as readonly string[]).includes(kind)) {
        return DUNGEON_KINDS.join(' ');
      }
      const spec = DUNGEON_SPECS[kind];
      const fx = -Math.sin(b.yaw), fz = -Math.cos(b.yaw);
      const dir: 0 | 1 | 2 | 3 = Math.abs(fx) > Math.abs(fz) ? (fx > 0 ? 3 : 1) : (fz > 0 ? 0 : 2);
      const ox = Math.floor(b.x + fx * 30);
      const oz = Math.floor(b.z + fz * 30);
      const groundY = realm.ready(ox, oz)
        ? Math.floor(standSpot(realm, ox, Math.floor(b.y + 8), oz)[1])
        : Math.floor(b.y);
      const oy = kind === 'seam_catacomb'
        ? Math.max(18, groundY - 12)
        : kind === 'sun_reliquary'
          ? Math.max(20, groundY)
          : kind === 'celestial_citadel'
            ? Math.max(14, Math.min(BUILD_MAX - 22, Math.floor(b.y)))
            : Math.max(12, Math.min(BUILD_MAX - 16, groundY));
      const surfaceY = kind === 'seam_catacomb' ? Math.max(oy + 10, groundY) : oy;
      const room = { id: 'entry' as const, x0: ox, y0: oy, z0: oz, x1: ox, y1: oy, z1: oz, cx: ox, cy: oy, cz: oz };
      const placement: DungeonPlacement = {
        kind,
        x: ox,
        y: oy,
        z: oz,
        surfaceY,
        dim: spec.dim,
        dir,
        reach: spec.reach,
        vaultLoot: spec.vaultLoot,
        rooms: [room, { ...room, id: 'nave' }, { ...room, id: 'vault' }],
        vaultDoor: [ox, oy, oz],
        altarPos: [ox, oy, oz],
        chests: [],
      };
      const writer = {
        ents: [],
        blocks: new Uint8Array(0),
        ox: 0,
        oz: 0,
        inside: (lx: number, ly: number, lz: number) => ly >= 1 && ly <= BUILD_MAX && realm.ready(lx, lz),
        get: (lx: number, ly: number, lz: number) => (ly >= 1 && ly <= BUILD_MAX && realm.ready(lx, lz) ? realm.getBlock(lx, ly, lz) : -1),
        set: (lx: number, ly: number, lz: number, id: number) => {
          if (ly >= 1 && ly <= BUILD_MAX && realm.ready(lx, lz)) realm.setBlock(lx, ly, lz, id);
        },
        soft: (lx: number, ly: number, lz: number, id: number) => {
          if (ly >= 1 && ly <= BUILD_MAX && realm.ready(lx, lz) && realm.getBlock(lx, ly, lz) === 0) realm.setBlock(lx, ly, lz, id);
        },
        fill: (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, id: number) => {
          for (let lz = z0; lz <= z1; lz++) for (let lx = x0; lx <= x1; lx++) {
            if (!realm.ready(lx, lz)) continue;
            for (let ly = Math.max(1, y0); ly <= Math.min(BUILD_MAX, y1); ly++) realm.setBlock(lx, ly, lz, id);
          }
        },
        ent: (lx: number, ly: number, lz: number, ekind: string, data = '') => {
          if (ly < 1 || ly > BUILD_MAX || !realm.ready(lx, lz)) return;
          const payload = ekind === 'nest' ? { mob: data, t: 0 } : ekind === 'fire' ? {} : { loot: data, s: null };
          realm.setEnt(lx, ly, lz, ekind, payload);
        },
      } as unknown as ChunkWriter;
      buildDungeon(writer, placement);
      return `${kind} ${ox} ${oy} ${oz}`;
    }
    case 'cavern': {
      const kind = a[1] as CavernKind | undefined;
      if (!kind || !(CAVERN_KINDS as readonly string[]).includes(kind)) {
        return CAVERN_KINDS.join(' ');
      }
      if (climateSeed !== sim.seed) { climate = new Climate(sim.seed); climateSeed = sim.seed; }
      const hit = locateCavern(
        kind,
        b.x,
        b.z,
        sim.seed,
        climate,
        sim.gen,
        (x, z, r, d) => isLandmarkBlocked(x, z, r, d, sim.seed, climate, sim.gen),
      );
      if (!hit) return tx('cmd:none_found');
      if (p.dim !== 0) travel(sim, p, 0);
      b.teleport(hit.standX + 0.5, hit.standY, hit.standZ + 0.5);
      sendTp(sim, p, false);
      return `${kind} ${hit.standX} ${hit.standY} ${hit.standZ}`;
    }
    case 'skyisland': {
      const arg = a[1]?.toLowerCase();
      let kind: SkyIslandKind | undefined;
      if (arg === undefined) {
        kind = undefined;
      } else if (arg === 'wind' || arg === 'wind_shrine') {
        kind = 'wind_shrine';
      } else if (arg === 'observatory' || arg === 'aether_observatory') {
        kind = 'aether_observatory';
      } else if (arg === 'citadel' || arg === 'celestial_citadel') {
        kind = 'celestial_citadel';
      } else {
        return SKY_ISLAND_KINDS.join(' ');
      }
      const hit = nearestSkyIsland(sim.seed, b.x, b.z, kind, 24, sim.gen);
      if (!hit) return tx('cmd:none_found');
      if (p.dim !== 0) travel(sim, p, 0);
      b.teleport(hit.standX + 0.5, hit.standY, hit.standZ + 0.5);
      sendTp(sim, p, false);
      return `${hit.kind} ${hit.standX} ${hit.standY} ${hit.standZ}`;
    }
    case 'monolith': {
      const arg = a[1]?.toLowerCase();
      let targetDim: 1 | 2;
      if (arg === undefined) {
        targetDim = p.dim === 2 ? 2 : 1;
      } else if (arg === 'hollow' || arg === 'brimstone' || arg === 'brimstone_sanctuary') {
        targetDim = 1;
      } else if (arg === 'rift' || arg === 'astral' || arg === 'astral_monolith_arena') {
        targetDim = 2;
      } else {
        return MONOLITH_KINDS.join(' ');
      }
      const hit = nearestMonolith(sim.seed, targetDim, b.x, b.z, 24, sim.gen);
      if (!hit) return tx('cmd:none_found');
      if (p.dim !== targetDim) travel(sim, p, targetDim);
      b.teleport(hit.standX + 0.5, hit.standY, hit.standZ + 0.5);
      sendTp(sim, p, false);
      return `${hit.kind} ${hit.standX} ${hit.standY} ${hit.standZ}`;
    }
    case 'trial': {
      const sub = a[1];
      if (sub === 'stop') {
        sim.trial = stopTrial(sim, sim.trial);
        sim.sink.emit({ p: p.slot }, ['t', tx('toast:trial_stopped'), '#cfd9e8']);
        return 'trial ' + 'stopped';
      }
      const isMod = (k: string | undefined): k is TrialModKey => !!k && TRIAL_MODS.some((m) => m.key === k);
      const isTier = (k: string | undefined): k is TrialTierKey => !!k && TRIAL_TIERS.some((t) => t.key === k);
      if (sub === 'mod') {
        if (!isMod(a[2])) return TRIAL_MODS.map((m) => m.key).join(' ');
        const on = togglePlayerTrialMod(sim, p, a[2]);
        return 'trial_mod ' + a[2] + ' ' + on;
      }
      if (isMod(sub) && a.length === 2) {
        const on = togglePlayerTrialMod(sim, p, sub);
        return 'trial_mod ' + sub + ' ' + on;
      }
      const tier: TrialTierKey | undefined = isTier(sub) ? sub : undefined;
      const argStart = tier ? 2 : 1;
      const parsedMods: TrialModKey[] = [];
      for (let i = argStart; i < a.length; i++) if (isMod(a[i])) parsedMods.push(a[i] as TrialModKey);
      const mods = parsedMods.length > 0 ? parsedMods : getPlayerTrialMods(p.id);
      const bx = Math.floor(b.x), bz = Math.floor(b.z);
      const by = realm.ready(bx, bz) ? Math.floor(standSpot(realm, bx, Math.floor(b.y + 2), bz)[1]) : Math.floor(b.y);
      sim.trial = startTrial(sim, p, bx, by, bz, tier, mods);
      return 'trial ' + (sim.trial ? sim.trial.tier : 'none');
    }
    case 'bossrush': {
      const isMod = (k: string | undefined): k is TrialModKey => !!k && TRIAL_MODS.some((m) => m.key === k);
      const parsedMods: TrialModKey[] = [];
      for (let i = 1; i < a.length; i++) if (isMod(a[i])) parsedMods.push(a[i] as TrialModKey);
      const mods = parsedMods.length > 0 ? parsedMods : getPlayerTrialMods(p.id);
      const bx = Math.floor(b.x), bz = Math.floor(b.z);
      const by = realm.ready(bx, bz) ? Math.floor(standSpot(realm, bx, Math.floor(b.y + 2), bz)[1]) : Math.floor(b.y);
      sim.trial = startBossRush(sim, p, bx, by, bz, mods);
      return 'bossrush ' + (sim.trial ? sim.trial.totalWaves : 0);
    }
    case 'awakening': {
      const newly = tickAwakening(sim, p);
      if (newly.length > 0) {
        p.stats.awakening = awakeningBonusesOf(p);
        p.stats.recompute(p.inv);
      }
      const aw = getAwakeningState(p);
      const nxt = nextMilestoneFor(sim, p)?.key ?? 'done';
      sim.sink.emit({ p: p.slot }, ['awk', aw.act, aw.completed.length, AWAKENING_MILESTONES.length, nxt === 'done' ? '' : nxt]);
      return ['act', aw.act, aw.completed.length + '/' + AWAKENING_MILESTONES.length, nxt].join(' ');
    }
    case 'concerto': {
      setConcerto(sim, p, CONCERTO_MAX);
      return 'concerto ' + CONCERTO_MAX;
    }
    case 'ult': {
      p.resCharge = ULT_MAX;
      sim.sink.emit({ p: p.slot }, ['res', ULT_MAX]);
      sim.sink.emit({ p: p.slot }, ['s', 'ult_ready', 0.9, 1]);
      return 'ult ' + ULT_MAX;
    }
    case 'starfall': {
      sim.starfall = startStarfall(sim, p.dim, num(a[1], 10, 180) ?? 60);
      return 'starfall ' + (!!sim.starfall);
    }
    case 'fracture': {
      const rep = eruptTurningSeamVeins(sim, b.x, b.y, b.z);
      return `fracture ${rep.fissures} ${rep.blocksChanged}`;
    }
    case 'warband': {
      const wb = summonWarband(sim, p);
      return 'warband ' + (wb ? wb.members.length : 0);
    }
    case 'locate': {
      if (climateSeed !== sim.seed) { climate = new Climate(sim.seed); climateSeed = sim.seed; }
      const o = locate(a[1], b.x, b.z, sim.seed, structDim(a[1]) === 0 ? climate : null, sim.gen);
      return o ? tx('cmd:located', { key: a[1], x: o[0], y: o[1], z: o[2] }) : tx('cmd:none_found');
    }
    case 'seed': return String(sim.seed);
    // ---- scene setting for tests ----
    case 'caps': for (const r of sim.realms) { r.mobs.hostileCap = num(a[1], 0, 1000, true) ?? 0; r.mobs.passiveCap = num(a[2], 0, 1000, true) ?? 0; } return tx('cmd:caps');
    case 'clearmobs': mobs.clear(); return tx('cmd:cleared');
    case 'freeze': { const on = onOff(mobs.frozen); for (const r of sim.realms) r.mobs.frozen = on; return 'freeze ' + on; }
    case 'fill': {
      const id = (B as Record<string, number>)[a[7]], c = a.slice(1, 7).map((v) => num(v, -XZ_MAX, XZ_MAX));
      if (id === undefined || c.length < 6 || c.some((v) => v === null)) return 'fill x0 y0 z0 x1 y1 z1 <block>';
      const n = c as number[], side = (i: number): number => (n[i + 3] < n[i] ? 0 : Math.floor(n[i + 3] - n[i]) + 1);
      // the whole box is set inside one step, which nothing else may wait on for long
      if (side(0) * side(1) * side(2) > FILL_MAX) return `fill x0 y0 z0 x1 y1 z1 <block>: at most ${FILL_MAX} blocks`;
      for (let x = n[0]; x <= n[3]; x++) for (let y = n[1]; y <= n[4]; y++) for (let z = n[2]; z <= n[5]; z++) realm.setBlock(x, y, z, id);
      return tx('cmd:filled');
    }
    case 'simhash': return `simhash ${fnv(simState(sim)).toString(16)} tick ${sim.tick}`;
    case 'hash': {
      const c = a.slice(1, 5).map((v) => num(v, -XZ_MAX >> 4, XZ_MAX >> 4, true));
      if (c.length < 4 || c.some((v) => v === null)) return 'hash cx0 cz0 cx1 cz1';
      const n = c as number[], out: string[] = [];
      if (Math.max(0, n[2] - n[0] + 1) * Math.max(0, n[3] - n[1] + 1) > HASH_MAX) return `hash cx0 cz0 cx1 cz1: at most ${HASH_MAX} chunks`;
      for (let cx = n[0]; cx <= n[2]; cx++) for (let cz = n[1]; cz <= n[3]; cz++) {
        const ch = realm.chunks.chunk(cx, cz);
        out.push(`${cx},${cz}:${ch && ch.state === 2 && ch.blocks ? hashBlocks(ch.blocks).toString(16) : '-'}`);
      }
      return out.join(' ');
    }
    case 'spawnat': {
      if (!MOBS.has(a[1])) return tx('cmd:unknown_creature', { key: a[1] });
      const x = xz(a[2]), sy = y(a[3]), z = xz(a[4]), yaw = a[5] === undefined ? null : num(a[5], -1e3, 1e3);
      if (x === null || sy === null || z === null || (a[5] !== undefined && yaw === null)) return 'spawnat <creature> <x> <y> <z> [yaw]';
      const m = mobs.spawn(a[1], x, sy, z);
      if (m && yaw !== null) m.yaw = yaw;
      return m ? tx('cmd:spawned') : tx('cmd:failed');
    }
    // step 5's scene setting: each part's own body (docs/rpg/DESIGN.md 2.12, 4.10, 6.11)
    case 'harmtest': return harmTest(sim, p, a);
    case 'droptest': return dropTest(sim, p, a);
    case 'standing': return standingCheat(sim, a);
    default: return tx('cmd:help');
  }
}

function findBoss(arg: string | undefined): (typeof ALL_BOSSES)[number] {
  const idx = num(arg, 1, ALL_BOSSES.length, true);
  if (idx !== null) return ALL_BOSSES[idx - 1];
  const q = arg?.toLowerCase();
  if (q) {
    const hit = ALL_BOSSES.find((x) => x.key.toLowerCase() === q || x.key.toLowerCase().includes(q) || x.name.toLowerCase().includes(q));
    if (hit) return hit;
  }
  return ALL_BOSSES[0];
}
