// How fast the error falls as the grid is refined.

import { eachGrid } from '../progress.mjs';
import { SCHEMES, firstStep, step } from './solver.mjs';
import { exactSolution } from './exact.mjs';
import { startState } from './start.mjs';
import { GRIDS, maxError } from '../measure.mjs';

// ANCHOR: refine
/** The maximum error at the given time on each grid, with a Courant number of at most 0.8. */
export function convergence({ scheme, profile, motion, boundary, length, speed, a, b, time, grids = GRIDS }) {
  const exact = exactSolution({ initial: (x) => profile(x / length), motion, boundary, length, speed, a, b });
  return eachGrid(grids, (n) => {
    const dx = length / n;
    const steps = Math.max(1, Math.ceil((speed * time) / (0.8 * dx)));
    const dt = time / steps;
    const courant = (speed * dt) / dx;
    const options = { courant, p: ((a + b) * dt) / 2, q: a * b * dt * dt, theta: SCHEMES[scheme], boundary };
    const { u: start, move } = startState({ profile, motion, boundary, cells: n, courant, bdt: b * dt });
    let [previous, u] = [start, firstStep(start, move, options)];
    for (let i = 1; i < steps; i++) [previous, u] = [u, step(previous, u, options)];
    const reference = Float64Array.from(u, (_, i) => exact(i * dx, time));
    return { n, dx, steps, error: maxError(u, reference) };
  });
}
// ANCHOR_END: refine
