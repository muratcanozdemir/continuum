// Finding heat sources in a square plate, its edges held at zero, from the
// temperature at a few sensors: -(u_xx + u_yy) = f, and f is wanted. The
// unknown is the strength of a source at each inner node, row after row.

import { field } from '../grid2d.mjs';
import { conjugateGradient } from '../iterative.mjs';
import { byDiscrepancy, misfit, multiply, norm, svd, tikhonov, transposeMultiply } from '../inverse.mjs';

export const CELLS = 32;

// ANCHOR: matrix
/**
 * The matrix from source strengths to sensor readings, a row for each sensor
 * [i, j]. The discrete problem is symmetric, so the row is the temperature that
 * a source at the sensor would make: one solve for each sensor, not for each of
 * the many places a source might be.
 */
export function sensorMatrix(sensors, n = CELLS) {
  return sensors.map(([i, j]) => {
    const f = field(n, n);
    f.data[j * (n + 1) + i] = n * n; // strength 1 on a cell of area 1 / n^2
    const u = field(n, n);
    conjugateGradient(u, f, 1 / n, 1e-9);
    return inner(u.data, n);
  });
}
// ANCHOR_END: matrix

/** The values at the inner nodes of a square grid of n cells a side. */
export const inner = (data, n = CELLS) =>
  Float64Array.from({ length: (n - 1) ** 2 }, (_, k) => data[(Math.floor(k / (n - 1)) + 1) * (n + 1) + (k % (n - 1)) + 1]);

// ANCHOR: tikhonov
/**
 * The singular values and vectors of a matrix with more unknowns than readings,
 * from those of its transpose with the two sets of vectors exchanged.
 */
export function wide(A) {
  const columns = Array.from({ length: A[0].length }, (_, j) => Float64Array.from(A, (row) => row[j]));
  const { s, u, v } = svd(columns);
  return { s, u: v, v: u };
}

/** Tikhonov: of all sources, the smallest that fits to within the noise. */
export function smallest(A, b, size, parts = wide(A)) {
  const lambda = byDiscrepancy((l) => misfit(A, tikhonov(parts, b, l), b), size, 1e-10, 1e2);
  return { x: tikhonov(parts, b, lambda), strength: lambda };
}
// ANCHOR_END: tikhonov

// ANCHOR: sparse
const shrink = (value, by) => Math.sign(value) * Math.max(Math.abs(value) - by, 0);

/**
 * The sparsest: least in |A x - b|^2 / 2 + mu sum w[j] |x[j]|, by FISTA, a
 * step downhill on the first term and then every value drawn towards zero, with
 * momentum. The weight w[j] is the size of column j, so that a source far from
 * every sensor costs no more than one beside a sensor, though never less than a
 * fifth of the largest, or noise would be explained by strong sources in the
 * corners that the sensors hardly see. mu starts where nothing
 * is worth having and is lowered, from the last answer, until the fit is as
 * close as the noise.
 */
export function sparsest(A, b, size, { passes = 200, stages = 40 } = {}) {
  const { columns: B, weights } = normalised(A);
  const step = 1 / largest(B) ** 2;
  let z = new Float64Array(B[0].length);
  let mu = Math.max(...transposeMultiply(B, b).map(Math.abs));
  for (let stage = 0; stage < stages && misfit(B, z, b) > size; stage++) {
    mu *= 0.7;
    let ahead = z;
    let t = 1;
    for (let k = 0; k < passes; k++) {
      const r = multiply(B, ahead).map((value, i) => value - b[i]);
      const g = transposeMultiply(B, r);
      const next = ahead.map((value, j) => shrink(value - step * g[j], step * mu));
      const later = (1 + Math.sqrt(1 + 4 * t * t)) / 2;
      ahead = next.map((value, j) => value + ((t - 1) / later) * (value - z[j]));
      [z, t] = [next, later];
    }
  }
  return { x: z.map((value, j) => value / weights[j]), strength: mu };
}

const LEAST = 0.2;

/** The largest singular value of A, by applying A'A over and over. */
export function largest(A, passes = 50) {
  let v = Float64Array.from(A[0], () => 1);
  let size = 0;
  for (let k = 0; k < passes; k++) {
    const w = transposeMultiply(A, multiply(A, v));
    size = norm(w) / norm(v);
    v = w.map((value) => value / norm(w));
  }
  return Math.sqrt(size);
}

/** A with each column divided by its weight, and the weights. */
export function normalised(A) {
  const sizes = Float64Array.from(A[0], (_, j) => norm(A.map((row) => row[j])));
  const least = LEAST * Math.max(...sizes);
  const weights = sizes.map((size) => Math.max(size, least));
  return { columns: A.map((row) => row.map((value, j) => value / weights[j])), weights };
}
// ANCHOR_END: sparse

// ANCHOR: find
/**
 * The sources seen in an answer: each patch of touching nodes above `threshold`
 * of the largest, with its total strength and its middle. Faint ones, under a
 * tenth of the strongest, are dropped.
 */
export function findSources(x, threshold, n = CELLS) {
  const side = n - 1;
  const cut = threshold * Math.max(...x);
  const seen = new Set();
  const found = [];
  for (let start = 0; start < x.length; start++) {
    if (seen.has(start) || !(x[start] > cut)) continue;
    const patch = [start];
    seen.add(start);
    for (const k of patch) {
      const [i, j] = [k % side, Math.floor(k / side)];
      for (let p = Math.max(i - 1, 0); p <= Math.min(i + 1, side - 1); p++) {
        for (let q = Math.max(j - 1, 0); q <= Math.min(j + 1, side - 1); q++) {
          const near = q * side + p;
          if (!seen.has(near) && x[near] > cut) seen.add(near), patch.push(near);
        }
      }
    }
    const strength = patch.reduce((sum, k) => sum + x[k], 0);
    const middle = (of) => patch.reduce((sum, k) => sum + x[k] * of(k), 0) / strength / n;
    found.push({ x: middle((k) => (k % side) + 1), y: middle((k) => Math.floor(k / side) + 1), strength });
  }
  const strongest = Math.max(...found.map((s) => s.strength));
  return found.filter((s) => s.strength >= strongest / 10).sort((a, b) => b.strength - a.strength);
}
// ANCHOR_END: find
