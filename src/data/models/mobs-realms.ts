import { dark, eyes, type Part, SAND_EYE } from './shared';

// Gloomroot Hollows, Skyrift Islands, and World Event creatures (Ashen marches + Dark Night).
interface QuadOpt { w: number; h: number; l: number; leg: number; head: number; hc?: number; legC?: number; eye?: number; glow?: number; tail?: number; back?: number; snout?: number; ears?: number; pat?: number }
function quad(c: number, o: QuadOpt): Part[] {
  const by = o.leg + o.h / 2, lw = Math.min(0.2, o.w * 0.3), hx = o.w / 2 - lw / 2, hz = o.l / 2 - lw / 2, lc = o.legC ?? dark(c);
  const hy = o.leg + o.h * 0.75, hzp = o.l / 2 + o.head * 0.35, hp: [number, number, number] = [0, hy, hzp];
  const ps: Part[] = [
    { s: [o.w, o.h, o.l], p: [0, by, 0], c, t: o.pat }, { s: [o.head, o.head, o.head], p: hp, c: o.hc ?? c, a: 'head' },
    { s: [lw, o.leg, lw], p: [-hx, o.leg, hz], o: [0, -o.leg / 2, 0], c: lc, a: 'legA' }, { s: [lw, o.leg, lw], p: [hx, o.leg, hz], o: [0, -o.leg / 2, 0], c: lc, a: 'legB' },
    { s: [lw, o.leg, lw], p: [-hx, o.leg, -hz], o: [0, -o.leg / 2, 0], c: lc, a: 'legB' }, { s: [lw, o.leg, lw], p: [hx, o.leg, -hz], o: [0, -o.leg / 2, 0], c: lc, a: 'legA' },
    ...eyes(hy + o.head * 0.12, hzp + o.head / 2, o.head * 0.26, o.eye ?? 0x15131c, o.glow ?? 0, Math.max(0.07, o.head * 0.2), hp),
  ];
  if (o.snout) ps.push({ s: [o.head * 0.6, o.head * 0.45, o.head * 0.4], p: hp, o: [0, -o.head * 0.15, o.head * 0.6], c: o.snout, a: 'head' });
  if (o.ears) ps.push({ s: [o.head * 0.25, o.head * 0.34, 0.06], p: hp, o: [-o.head * 0.45, o.head * 0.55, -o.head * 0.2], r: [0, 0, 0.5], c: o.ears, a: 'head' }, { s: [o.head * 0.25, o.head * 0.34, 0.06], p: hp, o: [o.head * 0.45, o.head * 0.55, -o.head * 0.2], r: [0, 0, -0.5], c: o.ears, a: 'head' });
  if (o.tail) ps.push({ s: [0.1, 0.1, 0.4], p: [0, by + o.h * 0.2, -o.l / 2], o: [0, 0, -0.2], c: o.tail, a: 'tail' });
  if (o.back) ps.push({ s: [o.w * 0.7, 0.14, o.l * 0.8], p: [0, o.leg + o.h + 0.06, 0], c: o.back });
  return ps;
}
interface BipedOpt { h: number; w: number; skin?: number; legs?: number; arms?: number; glow?: number; eye?: number; hat?: number; long?: boolean; cape?: number;
  weapon?: number; club?: number; pads?: number; face?: boolean }
function biped(c: number, o: BipedOpt): Part[] {
  const leg = o.h * 0.42, torso = o.h * 0.33, head = o.h * 0.25, lw = o.w * 0.42, aw = o.w * 0.32, al = torso * (o.long ? 1.45 : 1.05);
  const ty = leg + torso / 2, hy = leg + torso + head / 2, skin = o.skin ?? c, ax = o.w / 2 + aw / 2, ay = leg + torso - 0.04;
  const ps: Part[] = [
    { s: [lw, leg, lw], p: [-o.w * 0.25, leg, 0], o: [0, -leg / 2, 0], c: o.legs ?? dark(c), a: 'legA' }, { s: [lw, leg, lw], p: [o.w * 0.25, leg, 0], o: [0, -leg / 2, 0], c: o.legs ?? dark(c), a: 'legB' },
    { s: [o.w, torso, o.w * 0.55], p: [0, ty, 0], c },
    { s: [aw, al, aw], p: [-ax, ay, 0], o: [0, -al / 2, 0], c: o.arms ?? skin, a: 'armA' }, { s: [aw, al, aw], p: [ax, ay, 0], o: [0, -al / 2, 0], c: o.arms ?? skin, a: 'armB' },
    { s: [head, head, head], p: [0, hy, 0], c: skin, a: 'head' },
    ...(o.face === false ? [] : eyes(hy + head * 0.08, head / 2, head * 0.24, o.eye ?? 0x15131c, o.glow ?? 0, head * 0.2, [0, hy, 0])),
  ];
  if (o.hat) ps.push({ s: [head * 1.2, head * 0.3, head * 1.2], p: [0, hy, 0], o: [0, head * 0.55, 0], c: o.hat, a: 'head' });
  if (o.cape) ps.push({ s: [o.w * 0.95, torso * 1.5, 0.06], p: [0, leg + torso, -o.w * 0.3], o: [0, -torso * 0.7, 0], c: o.cape, a: 'cape' });
  if (o.weapon) ps.push({ s: [0.07, 0.14, al * 1.2], p: [-ax, ay, 0], o: [0, -al * 0.95, al * 0.6], c: o.weapon, a: 'armA' }, { s: [0.2, 0.08, 0.08], p: [-ax, ay, 0], o: [0, -al * 0.95, al * 0.04], c: dark(o.weapon, 0.5), a: 'armA' });
  if (o.club) ps.push({ s: [0.14, 0.14, al * 0.9], p: [-ax, ay, 0], o: [0, -al * 0.95, al * 0.4], c: o.club, a: 'armA' }, { s: [0.3, 0.3, al * 0.4], p: [-ax, ay, 0], o: [0, -al * 0.95, al * 0.85], c: dark(o.club, 0.75), a: 'armA' });
  if (o.pads) ps.push({ s: [aw * 1.5, aw * 0.8, aw * 1.5], p: [-ax, ay, 0], o: [0, aw * 0.1, 0], c: o.pads, a: 'armA' }, { s: [aw * 1.5, aw * 0.8, aw * 1.5], p: [ax, ay, 0], o: [0, aw * 0.1, 0], c: o.pads, a: 'armB' });
  return ps;
}
function blob(c: number, s: number, core: number, eye = 0x15131c, glow = 0): Part[] {
  return [{ s: [s, s * 0.8, s], p: [0, s * 0.4, 0], c, a: 'squash' }, { s: [s * 1.04, s * 0.3, s * 0.5], p: [0, s * 0.42, 0], c: core, a: 'squash', e: glow * 0.6 },
    { s: [s * 0.5, s * 0.3, 0.04], p: [0, s * 0.26, s / 2], c: core, a: 'squash', e: glow * 0.6 },
    ...eyes(s * 0.5, s / 2, s * 0.22, eye, glow, s * 0.14)];
}
function flyer(c: number, body: number, span: number, wing: number, eye = 0xffe06a, glow = 0.9): Part[] {
  return [{ s: [body, body * 0.7, body * 1.3], p: [0, body * 0.5, 0], c },
    { s: [span, 0.05, body * 0.9], p: [-body / 2, body * 0.6, 0], o: [-span / 2, 0, 0], c: wing, a: 'wingA' }, { s: [span, 0.05, body * 0.9], p: [body / 2, body * 0.6, 0], o: [span / 2, 0, 0], c: wing, a: 'wingB' },
    ...eyes(body * 0.6, body * 0.65, body * 0.22, eye, glow, body * 0.16)];
}
function wisp(c: number, s: number, bits: number): Part[] {
  const ps: Part[] = [{ s: [s * 0.85, s * 0.85, s * 0.85], p: [0, s, 0], r: [0.62, 0.79, 0], c, e: 1, a: 'bob' },
    { s: [s * 1.5, s * 0.34, s * 0.34], p: [0, s, 0], c: 0xffffff, e: 1, a: 'bob' }, { s: [s * 0.34, s * 1.5, s * 0.34], p: [0, s, 0], c: 0xffffff, e: 1, a: 'bob' }, { s: [s * 0.34, s * 0.34, s * 1.5], p: [0, s, 0], c: 0xffffff, e: 1, a: 'bob' }];
  for (let i = 0; i < 4; i++) ps.push({ s: [s * 0.3, s * 0.3, s * 0.3], p: [0, s, 0], o: [Math.cos(i * 1.57) * s * 1.1, Math.sin(i * 2.1) * s * 0.3, Math.sin(i * 1.57) * s * 1.1], r: [0.6, 0.6, 0], c: bits, e: 0.8, a: 'spin' });
  return ps;
}

export const REALM_MODELS: Record<string, Part[]> = {
  sporeling: [...blob(0x3f8f86, 0.85, 0x8af0d8, 0x101018, 0.8), { s: [1.0, 0.2, 1.0], p: [0, 0.78, 0], c: 0x6a3f9a, a: 'squash', e: 0.3 }],
  mycelid_knight: biped(0x4a5a6a, { h: 2.0, w: 0.75, skin: 0xa8b4c8, legs: 0x3f4f5c, hat: 0x6a3f9a, weapon: 0x8af0d8, pads: 0x6a3f9a, face: false }),
  umbral_moth: flyer(0x3a2a5a, 0.34, 0.6, 0x9a5af0, 0xf0e0ff, 1),
  glowmaw: quad(0x24343c, { w: 0.7, h: 0.6, l: 1.3, leg: 0.4, head: 0.55, glow: 1, eye: 0x3fe6c8, tail: 0x3fe6c8, back: 0x2f8a86, snout: 0x16242a, ears: 0x2f8a86, pat: 1 }),
  rift_ray: [...flyer(0x4a5ab0, 0.5, 1.1, 0x9ab6ff, 0xffffff, 1), { s: [0.08, 0.08, 0.9], p: [0, 0.3, -0.5], o: [0, 0, -0.45], c: 0x9ab6ff, a: 'tail' }],
  shardling: biped(0xd8d0f6, { h: 1.7, w: 0.8, skin: 0xf4f0ff, legs: 0xa8a0d6, face: false }).map((p) => ({ ...p, e: p.e || 0.25 })),
  aether_wisp: wisp(0x6fc0f0, 0.36, 0xf4f8ff),
  ashen_raider: biped(0x5a5a62, { h: 1.8, w: 0.55, skin: 0x8a8a92, legs: 0x3a3a42, eye: SAND_EYE, hat: 0x8a2a22, weapon: 0xc8c8d0 }),
  ashen_hexer: biped(0x3a2a4a, { h: 1.8, w: 0.5, skin: 0x8a8a92, eye: SAND_EYE, hat: 0x2a1a3a, cape: 0x2a1a3a }),
  siege_brute: biped(0x4a4a52, { h: 1.95, w: 0.7, skin: 0x7a7a82, legs: 0x2a2a32, eye: SAND_EYE, long: true, club: 0x6a4a2a, pads: 0x8a2a22 }),
  moonspawn: biped(0x1e1830, { h: 1.9, w: 0.55, skin: 0x3a2a5a, long: true, cape: 0x120e1e, face: false }),
  lunar_howler: flyer(0x2a2040, 0.4, 0.8, 0xfff0d0, 0xfff0d0, 1),
};
