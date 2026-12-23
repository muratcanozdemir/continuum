// Finite volumes for conservation laws q_t + f(q)_x = 0 in one dimension.
//
// q has one or more parts (height and momentum, say), each a Float64Array of
// cell averages. A law says what its flux is and how fast its waves can go:
//   { flux: (cell) => [...], speeds: (cell) => [slowest, fastest] }
// A law may also give waves: (left, right) => [slowest, fastest] where the two
// states' own speeds do not bound what happens between them, and trusts(cell)
// to say where a sloped face value may be used instead of the cell's average.
// To slope other quantities than the conserved ones, it gives both
// primitive(cell) and conserved(values).

import { INTEGRATORS } from './integrators.mjs';

// ANCHOR: limiters
/** The slope of a cell from the differences to its two neighbours. */
export const LIMITERS = {
  // Constant in each cell: first order.
  none: () => 0,
  // The smaller of the two, and flat at a peak or a dip: no new extremes.
  minmod: (a, b) => (a * b <= 0 ? 0 : Math.abs(a) < Math.abs(b) ? a : b),
  // The mean of the two, held to twice the smaller: sharper.
  'monotonized-central': (a, b) =>
    a * b <= 0 ? 0 : Math.sign(a) * Math.min(Math.abs(a + b) / 2, 2 * Math.abs(a), 2 * Math.abs(b)),
};
// ANCHOR_END: limiters

// ANCHOR: hll
/**
 * The flux between a state on the left and one on the right, taking all that
 * happens between them as lying between the slowest and the fastest wave
 * (Harten, Lax and van Leer).
 */
export function hll(law, left, right) {
  let waves = law.waves?.(left, right);
  if (!waves) {
    const [a, b] = [law.speeds(left), law.speeds(right)];
    waves = [Math.min(a[0], b[0]), Math.max(a[1], b[1])];
  }
  const [slow, fast] = waves;
  if (slow >= 0) return law.flux(left);
  if (fast <= 0) return law.flux(right);
  const [f, g] = [law.flux(left), law.flux(right)];
  return f.map((value, k) => (fast * value - slow * g[k] + slow * fast * (right[k] - left[k])) / (fast - slow));
}
// ANCHOR_END: hll

/**
 * The index of the cell that stands for cell i, which may be beyond the ends:
 * round a ring, the end cell itself where the boundary is open, or its
 * reflection at a wall.
 */
function cellAt(i, n, boundary) {
  if (boundary === 'periodic') return ((i % n) + n) % n;
  if (i >= 0 && i < n) return i;
  if (boundary === 'open') return i < 0 ? 0 : n - 1;
  return i < 0 ? -1 - i : 2 * n - 1 - i;
}

// ANCHOR: rate
/**
 * dq/dt in every cell: what flows in less what flows out. `odd` marks the parts
 * that change sign in a wall's mirror, the momenta.
 */
export function rate(law, q, { dx, boundary, limiter = 'minmod', odd = [], flux = hll }) {
  const n = q[0].length;
  const slope = LIMITERS[limiter];
  let held = q;
  if (law.primitive) {
    held = q.map(() => new Float64Array(n));
    for (let i = 0; i < n; i++) law.primitive(q.map((part) => part[i])).forEach((v, k) => (held[k][i] = v));
  }
  const value = (k, i) => {
    const flipped = boundary === 'wall' && (i < 0 || i >= n) && odd[k];
    return (flipped ? -1 : 1) * held[k][cellAt(i, n, boundary)];
  };
  // The state of cell i at its right face (side 1) or its left (side -1).
  const face = (i, side) => {
    const sloped = q.map((_, k) => {
      const here = value(k, i);
      return here + (side / 2) * slope(here - value(k, i - 1), value(k, i + 1) - here);
    });
    const cell = law.conserved ? law.conserved(sloped) : sloped;
    if (!law.trusts || law.trusts(cell)) return cell;
    const flat = q.map((_, k) => value(k, i));
    return law.conserved ? law.conserved(flat) : flat;
  };
  const fluxes = Array.from({ length: n + 1 }, (_, i) => flux(law, face(i - 1, 1), face(i, -1)));
  return q.map((_, k) => Float64Array.from({ length: n }, (__, i) => (fluxes[i][k] - fluxes[i + 1][k]) / dx));
}
// ANCHOR_END: rate

/** Advances q by dt with Heun's method, which keeps the limiter's promise. */
export function advance(law, q, dt, options) {
  const n = q[0].length;
  const flat = Float64Array.from({ length: q.length * n }, (_, i) => q[Math.floor(i / n)][i % n]);
  const split = (u) => q.map((_, k) => u.subarray(k * n, (k + 1) * n));
  const f = (u) => {
    const parts = rate(law, split(u), options);
    const out = new Float64Array(u.length);
    parts.forEach((part, k) => out.set(part, k * n));
    return out;
  };
  return split(INTEGRATORS.heun(f, flat, dt)).map((part) => Float64Array.from(part));
}

/** The fastest any wave moves in q. */
export function fastestWave(law, q) {
  let fastest = 0;
  for (let i = 0; i < q[0].length; i++) {
    const [slow, fast] = law.speeds(q.map((part) => part[i]));
    fastest = Math.max(fastest, -slow, fast);
  }
  return fastest;
}
