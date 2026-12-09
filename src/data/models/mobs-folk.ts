import { dark, eyes, type Part } from './shared';

// Minions, Townsfolk (all 9), and Older Animal (Elder) bespoke model builders.
interface NpcOpt { h: number; w: number; skin?: number; legs?: number; arms?: number; hat?: number; cape?: number; pads?: number; apron?: number; pack?: number; hair?: number }
function npcModel(c: number, o: NpcOpt): Part[] {
  const leg = o.h * 0.42, torso = o.h * 0.33, head = o.h * 0.25, lw = o.w * 0.42, aw = o.w * 0.32, al = torso * 1.05;
  const ty = leg + torso / 2, hy = leg + torso + head / 2, skin = o.skin ?? c, ax = o.w / 2 + aw / 2, ay = leg + torso - 0.04;
  const ps: Part[] = [
    { s: [lw, leg, lw], p: [-o.w * 0.25, leg, 0], o: [0, -leg / 2, 0], c: o.legs ?? dark(c), a: 'legA' }, { s: [lw, leg, lw], p: [o.w * 0.25, leg, 0], o: [0, -leg / 2, 0], c: o.legs ?? dark(c), a: 'legB' },
    { s: [o.w, torso, o.w * 0.55], p: [0, ty, 0], c },
    { s: [aw, al, aw], p: [-ax, ay, 0], o: [0, -al / 2, 0], c: o.arms ?? skin, a: 'armA' }, { s: [aw, al, aw], p: [ax, ay, 0], o: [0, -al / 2, 0], c: o.arms ?? skin, a: 'armB' },
    { s: [head, head, head], p: [0, hy, 0], c: skin, a: 'head' },
    ...eyes(hy + head * 0.08, head / 2, head * 0.24, 0x15131c, 0, head * 0.2, [0, hy, 0]),
  ];
  if (o.hat) ps.push({ s: [head * 1.2, head * 0.3, head * 1.2], p: [0, hy, 0], o: [0, head * 0.55, 0], c: o.hat, a: 'head' });
  if (o.hair) ps.push({ s: [head * 1.1, head * 0.3, head * 1.1], p: [0, hy, 0], o: [0, head * 0.45, -head * 0.02], c: o.hair, a: 'head' }, { s: [head * 1.1, head * 0.62, head * 0.22], p: [0, hy, 0], o: [0, head * 0.08, -head * 0.5], c: o.hair, a: 'head' });
  if (o.cape) ps.push({ s: [o.w * 0.95, torso * 1.5, 0.06], p: [0, leg + torso, -o.w * 0.3], o: [0, -torso * 0.7, 0], c: o.cape, a: 'cape' });
  if (o.pads) ps.push({ s: [aw * 1.5, aw * 0.8, aw * 1.5], p: [-ax, ay, 0], o: [0, aw * 0.1, 0], c: o.pads, a: 'armA' }, { s: [aw * 1.5, aw * 0.8, aw * 1.5], p: [ax, ay, 0], o: [0, aw * 0.1, 0], c: o.pads, a: 'armB' });
  if (o.apron) ps.push({ s: [o.w * 0.9, torso * 0.9, 0.05], p: [0, ty - torso * 0.15, o.w * 0.3], c: o.apron });
  if (o.pack) ps.push({ s: [o.w * 0.7, torso * 0.8, o.w * 0.4], p: [0, ty, -o.w * 0.48], c: o.pack }, { s: [o.w * 0.74, torso * 0.2, o.w * 0.44], p: [0, ty + torso * 0.34, -o.w * 0.48], c: dark(o.pack) });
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

export const MINION_MODELS: Record<string, Part[]> = {
  m_thornling: [...blob(0x5a8a3a, 0.4, 0x6ae05a, 0xffe06a, 1), { s: [0.08, 0.2, 0.08], p: [0, 0.44, 0], c: 0xe2452f, a: 'squash' }],
  m_wisp: wisp(0x4fe6e0, 0.2, 0xc0fff8),
  m_brazier: wisp(0xff7a2a, 0.24, 0xffe06a),
  m_shade: flyer(0x3a2a5a, 0.3, 0.4, 0x9a5af0, 0xc8a0ff, 1),
  m_mycelid: [...blob(0x3f8f86, 0.42, 0x8af0d8, 0x101018, 1), { s: [0.5, 0.12, 0.5], p: [0, 0.4, 0], c: 0x6a3f9a, e: 0.4, a: 'squash' }],
  m_zephyr: flyer(0xdfeeff, 0.3, 0.5, 0x9ab6ff, 0xffffff, 1),
  m_shardling: wisp(0xf6a0f0, 0.24, 0xf4f0ff),
  m_moon: [{ s: [0.3, 0.26, 0.5], p: [0, 0.37, 0], c: 0x2a2040 }, { s: [0.24, 0.24, 0.24], p: [0, 0.435, 0.334], c: 0x2a2040, a: 'head' },
    { s: [0.09, 0.24, 0.09], p: [-0.105, 0.24, 0.205], o: [0, -0.12, 0], c: dark(0x2a2040), a: 'legA' }, { s: [0.09, 0.24, 0.09], p: [0.105, 0.24, 0.205], o: [0, -0.12, 0], c: dark(0x2a2040), a: 'legB' },
    { s: [0.09, 0.24, 0.09], p: [-0.105, 0.24, -0.205], o: [0, -0.12, 0], c: dark(0x2a2040), a: 'legB' }, { s: [0.09, 0.24, 0.09], p: [0.105, 0.24, -0.205], o: [0, -0.12, 0], c: dark(0x2a2040), a: 'legA' },
    ...eyes(0.464, 0.454, 0.062, 0xfff0d0, 1, 0.07, [0, 0.435, 0.334]),
    { s: [0.06, 0.08, 0.06], p: [0, 0.435, 0.334], o: [-0.108, 0.132, -0.048], r: [0, 0, 0.5], c: 0x3a2a5a, a: 'head' }, { s: [0.06, 0.08, 0.06], p: [0, 0.435, 0.334], o: [0.108, 0.132, -0.048], r: [0, 0, -0.5], c: 0x3a2a5a, a: 'head' },
    { s: [0.08, 0.2, 0.08], p: [0, 0.435, 0.334], o: [-0.084, 0.2, 0], c: 0xfff0d0, a: 'head' }, { s: [0.08, 0.2, 0.08], p: [0, 0.435, 0.334], o: [0.084, 0.2, 0], c: 0xfff0d0, a: 'head' },
    { s: [0.1, 0.1, 0.4], p: [0, 0.422, -0.25], o: [0, 0, -0.2], c: 0xfff0d0, a: 'tail' }],
  m_cairn: wisp(0xffd27a, 0.28, 0xffffff),
};

export const NPC_MODELS: Record<string, Part[]> = {
  n_wayfinder: npcModel(0x3a7a5a, { h: 1.8, w: 0.5, skin: 0xe0b088, legs: 0x4a4038, hat: 0x8a5f34, pack: 0x8a6a3a }),
  n_provisioner: npcModel(0xb86a3a, { h: 1.8, w: 0.5, skin: 0xe0b088, legs: 0x4a4038, hat: 0xe6d6a8, apron: 0xe6dfcc }),
  n_smith: npcModel(0x5a5a62, { h: 1.8, w: 0.5, skin: 0xc89870, legs: 0x4a4038, hat: 0x2a2a32, apron: 0x4a3222 }),
  n_apothecary: npcModel(0x7a4a8a, { h: 1.8, w: 0.5, skin: 0xe0b088, legs: 0x4a4038, hair: 0x4a9a3c, apron: 0xd8cfe6 }),
  n_tinker: npcModel(0xb8943a, { h: 1.8, w: 0.5, skin: 0xd0a078, legs: 0x4a4038, hat: 0x4a4e5a, pack: 0x5a5a62 }),
  n_runescribe: npcModel(0x3a4a9a, { h: 1.8, w: 0.5, skin: 0xe0b088, legs: 0x4a4038, hair: 0xd8d8e0, cape: 0x2a3878 }),
  n_beastcaller: npcModel(0x2f8a7a, { h: 1.8, w: 0.5, skin: 0xb88860, legs: 0x4a4038, hat: 0xece6d2, cape: 0x6a4a2a }),
  n_deserter: npcModel(0x5a5a62, { h: 1.8, w: 0.5, skin: 0xa8a8b0, legs: 0x4a4038, hat: 0x8a2a22, pads: 0x3a3a42 }),
  n_walker: npcModel(0x6a5a42, { h: 1.8, w: 0.5, skin: 0xe0b088, legs: 0x4a4038, hat: 0x5a4a32, pack: 0x9a6a42, apron: 0x7a7e88 }),
};

const WARD_PLATE = 0x9a9690;
const scaleParts = (base: Part[], k: number, f?: (p: Part) => Part): Part[] => base.map((q) => {
  const g: Part = { ...q, s: [q.s[0] * k, q.s[1] * k, q.s[2] * k], p: [q.p[0] * k, q.p[1] * k, q.p[2] * k], o: q.o ? [q.o[0] * k, q.o[1] * k, q.o[2] * k] : undefined };
  return f ? f(g) : g;
});

/** Build an older animal's (elder's) bespoke model from its base creature's parts and scale `k`. */
export function buildElderModel(key: string, base: Part[], k: number): Part[] {
  if (key === 'elder_shade') return scaleParts(base, k, (q) => ({ ...q, c: dark(q.c, 0.55) }));
  if (key === 'elder_gnawer') return scaleParts(base, k, (q) => (q.c === 0x7a6e62 ? { ...q, c: WARD_PLATE, t: 6 } : q));
  if (key === 'elder_knight') {
    const ps = scaleParts(base, k);
    return [...ps, ...ps.filter((q) => q.a === 'armA' && q.c === 0x8af0d8).map((q) => ({ ...q, p: [-q.p[0], q.p[1], q.p[2]] as [number, number, number], a: 'armB' }))];
  }
  if (key === 'elder_thorn') {
    return [...scaleParts(base, k), ...[-0.3, 0, 0.3].map((x): Part => ({ s: [0.22, 0.5, 0.22], p: [0, 1.925, 0], o: [x, 0.5 + (x ? 0 : 0.15), 0], c: 0xe2452f, a: 'head' }))];
  }
  return scaleParts(base, k);
}
