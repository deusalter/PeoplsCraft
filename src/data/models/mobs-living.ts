import { dark, eyes, type Part } from './shared';

// Living Ground passive animals, overworld hostiles, and early boss adds.
interface QuadOpt { w: number; h: number; l: number; leg: number; head: number; hc?: number; legC?: number; eye?: number; glow?: number; horn?: number; tail?: number; back?: number;
  snout?: number; ears?: number; tusk?: number; legs?: 6 | 8; plates?: number; pat?: number }
function quad(c: number, o: QuadOpt): Part[] {
  const by = o.leg + o.h / 2, lw = Math.min(0.2, o.w * 0.3), hx = o.w / 2 - lw / 2, hz = o.l / 2 - lw / 2, lc = o.legC ?? dark(c);
  const hy = o.leg + o.h * 0.75, hzp = o.l / 2 + o.head * 0.35, hp: [number, number, number] = [0, hy, hzp];
  const ps: Part[] = [{ s: [o.w, o.h, o.l], p: [0, by, 0], c, t: o.pat }, { s: [o.head, o.head, o.head], p: hp, c: o.hc ?? c, a: 'head' }];
  const pairs = (o.legs ?? 4) / 2;
  for (let i = 0; i < pairs; i++) {
    const z = pairs === 1 ? 0 : hz - (i / (pairs - 1)) * 2 * hz, a = i % 2 ? 'legB' : 'legA', b = i % 2 ? 'legA' : 'legB';
    if (o.legs) {
      const L = (o.leg * 1.25) / 0.825, t = lw * 0.6, py = o.leg * 1.25;
      ps.push({ s: [t, L, t], p: [-hx, py, z], o: [-0.565 * L / 2, -0.825 * L / 2, 0], r: [0, 0, -0.6], c: lc, a, ap: i * 0.9 }, { s: [t, L, t], p: [hx, py, z], o: [0.565 * L / 2, -0.825 * L / 2, 0], r: [0, 0, 0.6], c: lc, a: b, ap: i * 0.9 });
    } else ps.push({ s: [lw, o.leg, lw], p: [-hx, o.leg, z], o: [0, -o.leg / 2, 0], c: lc, a }, { s: [lw, o.leg, lw], p: [hx, o.leg, z], o: [0, -o.leg / 2, 0], c: lc, a: b });
  }
  ps.push(...eyes(hy + o.head * 0.12, hzp + o.head / 2, o.head * 0.26, o.eye ?? 0x15131c, o.glow ?? 0, Math.max(0.07, o.head * 0.2), hp));
  if (o.snout) ps.push({ s: [o.head * 0.6, o.head * 0.45, o.head * 0.4], p: hp, o: [0, -o.head * 0.15, o.head * 0.6], c: o.snout, a: 'head' });
  if (o.ears) ps.push({ s: [o.head * 0.25, o.head * 0.34, 0.06], p: hp, o: [-o.head * 0.45, o.head * 0.55, -o.head * 0.2], r: [0, 0, 0.5], c: o.ears, a: 'head' }, { s: [o.head * 0.25, o.head * 0.34, 0.06], p: hp, o: [o.head * 0.45, o.head * 0.55, -o.head * 0.2], r: [0, 0, -0.5], c: o.ears, a: 'head' });
  if (o.tusk) ps.push({ s: [0.07, 0.22, 0.07], p: hp, o: [-o.head * 0.36, -o.head * 0.12, o.head * 0.62], r: [0.5, 0, 0], c: o.tusk, a: 'head' }, { s: [0.07, 0.22, 0.07], p: hp, o: [o.head * 0.36, -o.head * 0.12, o.head * 0.62], r: [0.5, 0, 0], c: o.tusk, a: 'head' });
  if (o.horn) ps.push({ s: [0.08, 0.2, 0.08], p: hp, o: [-o.head * 0.35, o.head / 2 + 0.08, 0], c: o.horn, a: 'head' }, { s: [0.08, 0.2, 0.08], p: hp, o: [o.head * 0.35, o.head / 2 + 0.08, 0], c: o.horn, a: 'head' });
  if (o.tail) ps.push({ s: [0.1, 0.1, 0.4], p: [0, by + o.h * 0.2, -o.l / 2], o: [0, 0, -0.2], c: o.tail, a: 'tail' });
  if (o.back) ps.push({ s: [o.w * 0.7, 0.14, o.l * 0.8], p: [0, o.leg + o.h + 0.06, 0], c: o.back });
  if (o.plates) for (let i = 0; i < 3; i++) ps.push({ s: [o.w * (0.62 - i * 0.08), 0.12, o.l * 0.24], p: [0, o.leg + o.h + 0.05 + (i === 1 ? 0.06 : 0), (1 - i) * o.l * 0.28], r: [0.12, 0, 0], c: o.plates, t: 6 });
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

export const LIVING_MODELS: Record<string, Part[]> = {
  woolback: quad(0xe8e2d2, { w: 0.8, h: 0.7, l: 1.15, leg: 0.42, head: 0.42, hc: 0x4a3a30, legC: 0x4a3a30, horn: 0xd8c8a0, back: 0xf6f2e6, snout: 0x33261f, ears: 0x4a3a30, pat: 2 }),
  gobblet: [{ s: [0.36, 0.34, 0.46], p: [0, 0.42, 0], c: 0xb86a3a }, { s: [0.22, 0.26, 0.22], p: [0, 0.72, 0.2], c: 0xd8c0a0, a: 'head' }, { s: [0.08, 0.06, 0.12], p: [0, 0.72, 0.2], o: [0, -0.02, 0.16], c: 0xf2a02a, a: 'head' },
    { s: [0.06, 0.26, 0.06], p: [-0.1, 0.26, 0], o: [0, -0.13, 0], c: 0xf2a02a, a: 'legA' }, { s: [0.06, 0.26, 0.06], p: [0.1, 0.26, 0], o: [0, -0.13, 0], c: 0xf2a02a, a: 'legB' },
    { s: [0.3, 0.26, 0.08], p: [0, 0.56, -0.24], c: 0x6a3a22, a: 'tail' }, ...eyes(0.78, 0.31, 0.07, 0x101018, 0, 0.05, [0, 0.72, 0.2])],
  burrowhog: quad(0x6a4a34, { w: 0.7, h: 0.55, l: 1.0, leg: 0.3, head: 0.44, hc: 0x7a5a40, tusk: 0xe6dfcc, snout: 0x9a7458, ears: 0x4a3222, tail: 0x4a3222, pat: 7 }),
  dune_skipper: quad(0xcfae62, { w: 0.4, h: 0.2, l: 0.8, leg: 0.14, head: 0.24, tail: 0xb89650, ears: 0xe4cf96, pat: 1 }),
  glimmerfin: [{ s: [0.16, 0.24, 0.5], p: [0, 0.16, 0], c: 0x6ab8d8 }, { s: [0.14, 0.1, 0.4], p: [0, 0.08, 0], c: 0xd0e8f0 },
    { s: [0.04, 0.26, 0.2], p: [0, 0.16, -0.25], o: [0, 0, -0.1], c: dark(0x6ab8d8), a: 'tail' }, ...eyes(0.2, 0.2, 0.085, 0x101018, 0, 0.05)],
  gloomshade: biped(0x2a2440, { h: 1.8, w: 0.5, skin: 0x3a3258, long: true, face: false }),
  thornling: [...biped(0x5a8a3a, { h: 1.0, w: 0.5, skin: 0x6a9a44, legs: 0x6a4a2a, face: false }), { s: [0.1, 0.3, 0.1], p: [0, 0.875, 0], o: [0, 0.225, 0], c: 0xe2452f, a: 'head' }],
  gelcap: [...blob(0x7ad6a0, 0.8, 0x3f8a5a), { s: [0.9, 0.16, 0.9], p: [0, 0.72, 0], c: 0xd86a5a, a: 'squash' }],
  bog_lurker: biped(0x4a5a34, { h: 1.5, w: 0.7, skin: 0x5a6a3a, long: true, face: false }),
  frost_stalker: quad(0xd8e6f2, { w: 0.55, h: 0.5, l: 1.1, leg: 0.4, head: 0.4, glow: 1, eye: 0x6ad0ff, tail: 0xb8cce0, legC: 0xa8bcd0, snout: 0xb8cce0, ears: 0xa8bcd0, pat: 1 }),
  cinder_wisp: wisp(0xff8a2a, 0.3, 0xffe06a),
  stonegnawer: quad(0x5a5048, { w: 0.75, h: 0.4, l: 0.95, leg: 0.18, head: 0.36, glow: 0.8, eye: 0xff6a3a, legC: 0x3a322c, legs: 6, plates: 0x7a6e62, snout: 0x3a322c }),
  cave_skitter: quad(0x2e2a34, { w: 0.5, h: 0.22, l: 0.6, leg: 0.16, head: 0.22, glow: 1, eye: 0xff3a5a, legs: 8, pat: 1 }),
  crag_bat: flyer(0x3a3440, 0.3, 0.45, 0x5a4a5a),
  rustbound: biped(0x8a5a3a, { h: 1.9, w: 0.7, skin: 0x6a6e78, legs: 0x4a4e58, hat: 0x4a4e58, pads: 0x9a6a44, face: false }),
  sproutling: biped(0x6ae05a, { h: 0.6, w: 0.36, legs: 0x6a4a2a, face: false }),
  dune_mite: quad(0xcfae62, { w: 0.5, h: 0.25, l: 0.7, leg: 0.15, head: 0.25, glow: 1, eye: 0xff6a3a, legs: 6, plates: 0x8a6a34 }),
};
