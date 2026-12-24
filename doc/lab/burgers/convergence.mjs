// How fast the error falls as the grid is refined.

import { eachGrid } from '../progress.mjs';
import { step, timeStep } from './solver.mjs';
import { exactSolution } from './exact.mjs';
import { fastest } from './simulation.mjs';
import { sample } from '../initial.mjs';
import { l1Error } from '../measure.mjs';

export const GRIDS = [32, 64, 128, 256, 512];

// ANCHOR: refine
/**
 * The L1 error at the given time on each grid, with a stability number of at
 * most 0.8. A shock is a jump, which no grid places better than to a cell, so
 * the largest error would not fall; its integral does.
 */
export function convergence({ scheme, profile, boundary, length, viscosity = 0, time, grids = GRIDS }) {
  const exact = exactSolution({ initial: (x) => profile(x / length), boundary, length, viscosity });
  const speed = fastest(profile);
  return eachGrid(grids, (n) => {
    const dx = length / n;
    const steps = Math.max(1, Math.ceil(time / timeStep(0.8, speed, viscosity, dx)));
    const dt = time / steps;
    let u = sample(profile, n);
    if (boundary === 'periodic') u[n] = u[0];
    for (let i = 0; i < steps; i++) u = step(u, dt / dx, (viscosity * dt) / (dx * dx), scheme, boundary);
    const reference = Float64Array.from(u, (_, i) => exact(i * dx, time));
    return { n, dx, steps, error: l1Error(u, reference, length) };
  });
}
// ANCHOR_END: refine
