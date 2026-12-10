// Pure deterministic 3D Sky-Cable Zipline Network.
// Placing `zipline_post` blocks within ZIPLINE_MAX_DIST links them into high-speed aerial zip-cables.

export const ZIPLINE_MAX_DIST = 48;
export const ZIPLINE_MIN_DIST = 3;
export const ZIPLINE_SPEED = 22;
export const ZIPLINE_POST_TOP_Y = 1.35;

export type ZiplinePost = [dim: number, x: number, y: number, z: number];

export interface ZiplineRide {
  dim: number;
  ax: number;
  ay: number;
  az: number;
  bx: number;
  by: number;
  bz: number;
  t: number;
  len: number;
}

/** Register a zipline post if not already present. Returns true if added. */
export function ziplinePlaced(posts: ZiplinePost[], dim: number, x: number, y: number, z: number): boolean {
  for (let i = 0; i < posts.length; i++) {
    const p = posts[i];
    if (p[0] === dim && p[1] === x && p[2] === y && p[3] === z) return false;
  }
  posts.push([dim, x, y, z]);
  return true;
}

/** Remove a broken zipline post if present. Returns true if removed. */
export function ziplineBroken(posts: ZiplinePost[], dim: number, x: number, y: number, z: number): boolean {
  for (let i = 0; i < posts.length; i++) {
    const p = posts[i];
    if (p[0] === dim && p[1] === x && p[2] === y && p[3] === z) {
      posts.splice(i, 1);
      return true;
    }
  }
  return false;
}

/** Parabolic catenary vertical sag along a sky-cable of length `len` at normalized progress `t` in [0, 1]. */
export function ziplineSag(t: number, len: number): number {
  if (t <= 0 || t >= 1) return 0;
  return -Math.sin(t * Math.PI) * Math.min(1.6, len * 0.04);
}

function cmpPost(a: ZiplinePost, b: ZiplinePost): number {
  return (a[0] - b[0]) || (a[1] - b[1]) || (a[2] - b[2]) || (a[3] - b[3]);
}

/**
 * Find the best linked zipline partner in `dim` within 3..ZIPLINE_MAX_DIST blocks.
 * Prefers the partner most aligned with horizontal look vector `(lookX, lookZ)`,
 * falling back to the nearest valid partner if none lies in front.
 */
export function findZiplinePartner(
  posts: readonly ZiplinePost[],
  dim: number,
  x: number,
  y: number,
  z: number,
  lookX: number,
  lookZ: number,
): ZiplinePost | null {
  const lookLen = Math.hypot(lookX, lookZ);
  const hasLook = lookLen > 1e-6;
  const nx = hasLook ? lookX / lookLen : 0;
  const nz = hasLook ? lookZ / lookLen : 0;

  let bestAligned: ZiplinePost | null = null;
  let bestDot = 0;
  let bestAlignedDist = Infinity;

  let nearest: ZiplinePost | null = null;
  let nearestDist = Infinity;

  for (let i = 0; i < posts.length; i++) {
    const p = posts[i];
    if (p[0] !== dim) continue;
    const dx = p[1] - x;
    const dy = p[2] - y;
    const dz = p[3] - z;
    const dist = Math.hypot(dx, dy, dz);
    if (dist < ZIPLINE_MIN_DIST || dist > ZIPLINE_MAX_DIST) continue;

    if (
      dist < nearestDist - 1e-6 ||
      (Math.abs(dist - nearestDist) <= 1e-6 && nearest !== null && cmpPost(p, nearest) < 0)
    ) {
      nearest = p;
      nearestDist = dist;
    }

    if (hasLook) {
      const hLen = Math.hypot(dx, dz);
      if (hLen > 1e-6) {
        const dot = (dx * nx + dz * nz) / hLen;
        if (dot > 0) {
          const betterDot = dot > bestDot + 1e-6;
          const tiedDot = Math.abs(dot - bestDot) <= 1e-6;
          const betterTie =
            tiedDot &&
            (dist < bestAlignedDist - 1e-6 ||
              (Math.abs(dist - bestAlignedDist) <= 1e-6 && bestAligned !== null && cmpPost(p, bestAligned) < 0));
          if (bestAligned === null || betterDot || betterTie) {
            bestAligned = p;
            bestDot = dot;
            bestAlignedDist = dist;
          }
        }
      }
    }
  }

  return bestAligned ?? nearest;
}

/**
 * Deterministically build the visible cable segments for `dim`.
 * Each post connects to up to 2 nearest posts within 3..ZIPLINE_MAX_DIST blocks,
 * deduplicated so every A-B cable segment is returned once.
 */
export function ziplineLinks(posts: readonly ZiplinePost[], dim: number): [ZiplinePost, ZiplinePost][] {
  const here: ZiplinePost[] = [];
  for (let i = 0; i < posts.length; i++) {
    if (posts[i][0] === dim) here.push(posts[i]);
  }
  here.sort(cmpPost);

  const seen = new Set<string>();
  const links: [ZiplinePost, ZiplinePost][] = [];

  for (let i = 0; i < here.length; i++) {
    const a = here[i];
    let n1Idx = -1;
    let n1Dist = Infinity;
    let n2Idx = -1;
    let n2Dist = Infinity;

    for (let j = 0; j < here.length; j++) {
      if (i === j) continue;
      const b = here[j];
      const dist = Math.hypot(b[1] - a[1], b[2] - a[2], b[3] - a[3]);
      if (dist < ZIPLINE_MIN_DIST || dist > ZIPLINE_MAX_DIST) continue;

      if (dist < n1Dist - 1e-6 || (Math.abs(dist - n1Dist) <= 1e-6 && (n1Idx < 0 || j < n1Idx))) {
        n2Idx = n1Idx;
        n2Dist = n1Dist;
        n1Idx = j;
        n1Dist = dist;
      } else if (dist < n2Dist - 1e-6 || (Math.abs(dist - n2Dist) <= 1e-6 && (n2Idx < 0 || j < n2Idx))) {
        n2Idx = j;
        n2Dist = dist;
      }
    }

    const targets = n2Idx >= 0 ? [n1Idx, n2Idx] : n1Idx >= 0 ? [n1Idx] : [];
    for (let k = 0; k < targets.length; k++) {
      const j = targets[k];
      const lo = i < j ? i : j;
      const hi = i < j ? j : i;
      const key = `${lo}:${hi}`;
      if (seen.has(key)) continue;
      seen.add(key);
      links.push([here[lo], here[hi]]);
    }
  }

  return links;
}

/** Start a zipline ride from post `(x, y, z)` to its best partner's top anchor. */
export function startZiplineRide(
  posts: readonly ZiplinePost[],
  dim: number,
  x: number,
  y: number,
  z: number,
  lookX: number,
  lookZ: number,
): ZiplineRide | null {
  const partner = findZiplinePartner(posts, dim, x, y, z, lookX, lookZ);
  if (!partner) return null;

  const ax = x + 0.5;
  const ay = y + ZIPLINE_POST_TOP_Y;
  const az = z + 0.5;
  const bx = partner[1] + 0.5;
  const by = partner[2] + ZIPLINE_POST_TOP_Y;
  const bz = partner[3] + 0.5;
  const len = Math.hypot(bx - ax, by - ay, bz - az);

  return { dim, ax, ay, az, bx, by, bz, t: 0, len };
}

/** Advance an active zipline ride by `dt` seconds along its catenary arc. */
export function stepZiplineRide(
  ride: ZiplineRide,
  dt: number,
): { x: number; y: number; z: number; done: boolean } {
  const safeDt = dt > 0 ? dt : 0;
  const step = (ZIPLINE_SPEED * safeDt) / Math.max(1, ride.len);
  ride.t = Math.min(1, ride.t + step);
  const t = ride.t;
  const sag = ziplineSag(t, ride.len);

  return {
    x: ride.ax + (ride.bx - ride.ax) * t,
    y: ride.ay + (ride.by - ride.ay) * t + sag,
    z: ride.az + (ride.bz - ride.az) * t,
    done: t >= 1,
  };
}
