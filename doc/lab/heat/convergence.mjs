// How fast the error falls as the grid is refined.

import { eachGrid } from '../progress.mjs';
import { SCHEMES, applyBoundary, step } from './solver.mjs';
import { exactSolution } from './exact.mjs';
import { sample } from '../initial.mjs';
import { GRIDS, maxError } from '../measure.mjs';

// ANCHOR: refine
/**
 * The maximum error at the given time on each grid. The explicit scheme keeps
 * r = 0.4, so dt shrinks like dx^2; the implicit ones shrink dt like dx.
 */
export function convergence({ scheme, initial, boundary, length, alpha, time, left = 0, right = 0, grids = GRIDS }) {
  const theta = SCHEMES[scheme];
  const exact = exactSolution({ initial: (x) => initial(x / length), boundary, length, alpha, left, right });
  return eachGrid(grids, (n) => {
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
