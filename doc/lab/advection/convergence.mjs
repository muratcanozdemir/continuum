// How fast the error falls as the grid is refined.

import { eachGrid } from '../progress.mjs';
import { step } from './solver.mjs';
import { exactSolution } from './exact.mjs';
import { startState } from './start.mjs';
import { maxError } from '../measure.mjs';

// The first-order schemes smear a pulse badly on coarse grids, and settle to
// their order only on finer ones than the other equations need.
export const FINE_GRIDS = [64, 128, 256, 512, 1024];
export const FTCS_GRIDS = [16, 32, 64, 128, 256];

// ANCHOR: refine
/**
 * The maximum error at the given time on each grid. The stable schemes keep
 * |nu| at most 0.8, so dt shrinks like dx. FTCS converges only if dt shrinks
 * like dx^2, and is measured so.
 */
export function convergence({ scheme, profile, boundary, length, velocity, inflow = 0, time, grids }) {
  const exact = exactSolution({ initial: (x) => profile(x / length), boundary, length, velocity, inflow });
  return eachGrid(grids ?? (scheme === 'ftcs' ? FTCS_GRIDS : FINE_GRIDS), (n) => {
    const dx = length / n;
    const target = scheme === 'ftcs' ? (dx * dx) / (2 * velocity * velocity) : (0.8 * dx) / Math.abs(velocity);
    const steps = Math.max(1, Math.ceil(time / target));
    const nu = (velocity * (time / steps)) / dx;
    let u = startState({ profile, boundary, cells: n, velocity, inflow });
    for (let i = 0; i < steps; i++) u = step(u, nu, scheme, boundary, inflow);
    const reference = Float64Array.from(u, (_, i) => exact(i * dx, time));
    return { n, dx, steps, error: maxError(u, reference) };
  });
}
// ANCHOR_END: refine
