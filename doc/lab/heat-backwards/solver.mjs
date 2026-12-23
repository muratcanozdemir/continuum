// Working back from a later temperature to the start, on a rod of length 1
// with its ends held at zero. A state is its values at the n - 1 inner nodes,
// and `spread` is alpha times the time that passed.

import { step } from '../heat/solver.mjs';
import { step as waveStep } from '../wave/solver.mjs';
import { solveImplicit } from '../stencil.mjs';
import { cgls, differences, landweber, misfit, multiply, penalised, svd, tikhonov, truncated, byDiscrepancy, naive, norm } from '../inverse.mjs';

export const STEPS = 50;

const withEnds = (x) => {
  const u = new Float64Array(x.length + 2);
  u.set(x, 1);
  return u;
};
const inner = (u) => u.slice(1, -1);

// ANCHOR: forward
/** The forward problem: Crank-Nicolson from the start to the time of measurement. */
export function forward(x, spread, steps = STEPS) {
  const r = (spread / steps) * (x.length + 1) ** 2;
  let u = withEnds(x);
  for (let k = 0; k < steps; k++) u = step(u, r, 0.5, 'dirichlet');
  return inner(u);
}

/** The same as a matrix, a column for each node of the start. */
export function forwardMatrix(n, spread) {
  const columns = Array.from({ length: n - 1 }, (_, j) => forward(Float64Array.from({ length: n - 1 }, (__, i) => (i === j ? 1 : 0)), spread));
  return Array.from({ length: n - 1 }, (_, i) => Float64Array.from(columns, (column) => column[i]));
}
// ANCHOR_END: forward

// ANCHOR: march
/** The naive way back: the explicit scheme with a negative time step. */
export function marchBack(b, spread, steps = STEPS) {
  const r = (spread / steps) * (b.length + 1) ** 2;
  let u = withEnds(b);
  for (let k = 0; k < steps; k++) u = step(u, -r, 0, 'dirichlet');
  return inner(u);
}
// ANCHOR_END: march

// ANCHOR: quasi
/**
 * Quasi-reversibility in Showalter's form: change the equation to
 * (1 - e d2/dx2) u_t = alpha u_xx, which can be run backwards. A wave of
 * wavenumber k then grows by no more than exp(spread k^2 / (1 + e k^2)).
 */
export function quasiReversible(b, spread, e, steps = 400) {
  const n = b.length + 1;
  const k = e * n * n;
  const r = (spread / steps) * n * n;
  let u = withEnds(b);
  for (let s = 0; s < steps; s++) {
    const rhs = u.map((value, i) => (i === 0 || i === n ? 0 : value - (k + r) * (u[i - 1] - 2 * value + u[i + 1])));
    u = solveImplicit(rhs, k, 'dirichlet');
  }
  return inner(u);
}
// ANCHOR_END: quasi

// ANCHOR: choice
/**
 * The discrepancy principle cannot choose e: the misfit hardly notices the
 * fast waves that a small e lets grow. They grow by at most exp(spread / e), so
 * e is chosen to make that the square root of how many times the data are
 * larger than their noise.
 */
export const quasiChoice = (b, spread, size) => (2 * spread) / Math.log(Math.max(norm(b) / size, Math.E));
// ANCHOR_END: choice

/** The differences between neighbours, the ends at zero included. */
export const slopes = (n) =>
  Array.from({ length: n }, (_, i) => Float64Array.from({ length: n - 1 }, (__, j) => (j === i ? 1 : j === i - 1 ? -1 : 0)));

/** The second differences at the inner nodes, the ends at zero. */
export const curvatures = (n) => differences(n + 1, 2).map((row) => row.slice(1, -1));

// ANCHOR: variation
/**
 * Total variation: least in |A x - b|^2 / 2 + lambda sum |x[i] - x[i-1]|, which
 * charges a jump no more than a slope of the same height. Each pass replaces
 * the absolute value by the square that touches it at the last answer, and
 * solves that least squares problem.
 */
export function totalVariation(A, b, lambda, passes = 15, soft = 1e-3) {
  const D = slopes(A[0].length + 1);
  let x = new Float64Array(A[0].length);
  for (let pass = 0; pass < passes; pass++) {
    const jumps = multiply(D, x);
    const weighted = D.map((row, i) => {
      const weight = Math.sqrt(lambda / Math.hypot(jumps[i], soft));
      return row.map((value) => weight * value);
    });
    x = penalised(A, b, 1, weighted);
  }
  return x;
}
// ANCHOR_END: variation

export const METHODS = {
  march: { label: 'March backwards (naive)' },
  plain: { label: 'Solve exactly (naive)' },
  truncated: { label: 'Truncated modes', unit: 'modes' },
  tikhonov: { label: 'Tikhonov', unit: 'lambda' },
  smooth: { label: 'Tikhonov, smooth', unit: 'lambda' },
  landweber: { label: 'Landweber, stopped early', unit: 'steps' },
  cg: { label: 'Conjugate gradients, stopped early', unit: 'steps' },
  quasi: { label: 'Quasi-reversibility', unit: 'epsilon' },
  variation: { label: 'Total variation', unit: 'lambda' },
};

/**
 * Recovers the start from the later temperature b. The strength of the method
 * is chosen by the discrepancy principle, the noise having the size `size`, and
 * then made `factor` times as strong. Returns { x, strength }.
 */
export function recover({ method, A, parts = svd(A), b, spread, size, factor = 1 }) {
  const fit = (x) => misfit(A, x, b);
  const chosen = (solve, low, high, halvings) => {
    const found = byDiscrepancy((l) => fit(solve(l)), size, low, high, halvings) * factor;
    return { x: solve(found), strength: found };
  };
  switch (method) {
    case 'march':
      return { x: marchBack(b, spread) };
    case 'plain':
      return { x: naive(parts, b) };
    case 'truncated': {
      let kept = 1;
      while (kept < b.length && fit(truncated(parts, b, kept)) > size) kept++;
      kept = Math.max(1, Math.min(b.length, Math.round(kept / factor)));
      return { x: truncated(parts, b, kept), strength: kept };
    }
    case 'tikhonov':
      return chosen((l) => tikhonov(parts, b, l), 1e-10, 1e2);
    case 'smooth': {
      const L = curvatures(b.length + 1);
      return chosen((l) => penalised(A, b, l, L), 1e-8, 1e3, 30);
    }
    case 'quasi': {
      const e = quasiChoice(b, spread, size) * factor;
      return { x: quasiReversible(b, spread, e), strength: e };
    }
    case 'variation':
      return chosen((l) => totalVariation(A, b, l), 1e-7, 1, 14);
    default: {
      const run = (options) =>
        method === 'cg' ? cgls(A, b, options) : landweber(A, b, { step: 1 / parts.s[0] ** 2, ...options });
      let { iterations } = run({ target: size });
      iterations = Math.max(1, Math.round(iterations / factor));
      return { x: run({ limit: iterations }).x, strength: iterations };
    }
  }
}

// ANCHOR: wave
/**
 * The wave equation run backwards, for contrast. Leapfrog reads the same in
 * either direction, so from the string at time T and one step before it the
 * usual step leads back to the start; at Courant number 1 it does so exactly.
 */
export function waveBack(last, before, steps) {
  let [previous, now] = [last, before];
  for (let k = 1; k < steps; k++) [previous, now] = [now, waveStep(previous, now, 1, 0, 'fixed')];
  return now;
}
// ANCHOR_END: wave
