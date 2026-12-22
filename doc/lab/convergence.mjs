// How fast the error falls as the grid is refined.

import { SCHEMES, applyBoundary, maxError, step } from './heat.mjs';
import { exactSolution } from './exact.mjs';
import { sample } from './initial.mjs';

export const GRIDS = [16, 32, 64, 128, 256];

// ANCHOR: refine
/**
 * The maximum error at the given time on each grid. The explicit scheme keeps
 * r = 0.4, so dt shrinks like dx^2; the implicit ones shrink dt like dx.
 */
export function convergence({ scheme, initial, boundary, length, alpha, time, left = 0, right = 0, grids = GRIDS }) {
  const theta = SCHEMES[scheme];
  const exact = exactSolution({ initial: (x) => initial(x / length), boundary, length, alpha, left, right });
  return grids.map((n) => {
    const dx = length / n;
    const target = theta === 0 ? (0.4 * dx * dx) / alpha : (time * 8) / (10 * n);
    const steps = Math.max(1, Math.ceil(time / target));
    const r = (alpha * (time / steps)) / (dx * dx);
    let u = applyBoundary(sample(initial, n), boundary, left, right);
    for (let i = 0; i < steps; i++) u = step(u, r, theta, boundary);
    const reference = Float64Array.from(u, (_, i) => exact(i * dx, time));
    return { n, dx, steps, error: maxError(u, reference) };
  });
}
// ANCHOR_END: refine

/**
 * The observed order, from the two finest grids. Coarse grids are left out
 * because there the space and time errors have not yet separated.
 */
export function observedOrder(rows) {
  const [coarse, fine] = rows.slice(-2);
  return Math.log(coarse.error / fine.error) / Math.log(coarse.dx / fine.dx);
}
