// How fast the error falls as the grid is refined.

import { eachGrid } from '../progress.mjs';
import { SCHEMES, firstStep, step } from './solver.mjs';
import { exactSolution } from './exact.mjs';
import { startState } from './start.mjs';
import { GRIDS, maxError } from '../measure.mjs';

// ANCHOR: refine
/**
 * The maximum error at the given time on each grid, with dt shrinking like dx
 * and a Courant number of at most 0.8.
 */
export function convergence({ scheme, profile, motion, boundary, length, speed, time, grids = GRIDS }) {
  const theta = SCHEMES[scheme];
  const exact = exactSolution({ shape: (x) => profile(x / length), motion, boundary, length, speed });
  return eachGrid(grids, (n) => {
    const dx = length / n;
    const steps = Math.max(1, Math.ceil((speed * time) / (0.8 * dx)));
    const courant = (speed * (time / steps)) / dx;
    const { u: start, move } = startState({ profile, motion, boundary, cells: n, courant });
    let [previous, u] = [start, firstStep(start, move, courant, theta, boundary)];
    for (let i = 1; i < steps; i++) [previous, u] = [u, step(previous, u, courant, theta, boundary)];
    const reference = Float64Array.from(u, (_, i) => exact(i * dx, time));
    return { n, dx, steps, error: maxError(u, reference) };
  });
}
// ANCHOR_END: refine
