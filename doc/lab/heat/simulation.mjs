// The state of one run of the lab, with no page attached, so that it can be
// tested on its own.

import { SCHEMES, applyBoundary, stabilityLimit, step, totalHeat } from './solver.mjs';
import { exactSolution } from './exact.mjs';
import { INITIAL, interpolate, sample } from '../initial.mjs';
import { maxError } from '../measure.mjs';
import { createRun } from '../run.mjs';

export const DEFAULTS = {
  initial: 'gaussian',
  boundary: 'dirichlet',
  scheme: 'ftcs',
  length: 1,
  alpha: 0.01,
  cells: 64,
  r: 0.4,
  left: 0,
  right: 0,
};

/** Creates a run. `drawn` holds the node values when initial is "drawn". */
export function createSimulation(options = {}) {
  const config = { ...DEFAULTS, ...options };
  const { boundary, length, alpha, cells, r, left, right } = config;
  const theta = SCHEMES[config.scheme];
  const profile = config.initial === 'drawn' ? interpolate(config.drawn) : INITIAL[config.initial].f;
  const exact = exactSolution({ initial: (x) => profile(x / length), boundary, length, alpha, left, right });
  const dx = length / cells;
  const dt = (r * dx * dx) / alpha;
  const start = applyBoundary(sample(profile, cells), boundary, left, right);
  const run = createRun(start, (u) => step(u, r, theta, boundary), dt);

  return Object.assign(run, {
    config,
    dx,
    start,
    stable: r <= stabilityLimit(theta),
    /** The exact solution at the current time on the grid's nodes. */
    reference() {
      if (run.steps === 0) return start;
      return Float64Array.from(start, (_, i) => exact(i * dx, run.time));
    },
    measure() {
      return { heat: totalHeat(run.u, length), error: maxError(run.u, this.reference()) };
    },
  });
}
