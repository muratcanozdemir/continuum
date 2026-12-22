// The state of one run of the lab, with no page attached, so that it can be
// tested on its own.

import { step, timeStep } from './solver.mjs';
import { breakingTime, exactSolution } from './exact.mjs';
import { SHAPES } from './initial.mjs';
import { interpolate, sample } from '../initial.mjs';
import { l1Error, maxError } from '../measure.mjs';
import { createRun } from '../run.mjs';

export const DEFAULTS = {
  initial: 'gaussian',
  boundary: 'periodic',
  scheme: 'godunov',
  length: 1,
  viscosity: 0,
  cells: 128,
  courant: 0.8,
};

/** The largest |u| of a profile, and not so small that a time step has no size. */
export function fastest(profile) {
  return Math.max(0.1, ...sample(profile, 512).map(Math.abs));
}

/** Creates a run. `drawn` holds the node values when initial is "drawn". */
export function createSimulation(options = {}) {
  const config = { ...DEFAULTS, ...options };
  const { scheme, boundary, length, viscosity, cells, courant } = config;
  const profile = config.initial === 'drawn' ? interpolate(config.drawn) : SHAPES[config.initial].f;
  const along = (x) => profile(x / length);
  const exact = exactSolution({ initial: along, boundary, length, viscosity });
  const dx = length / cells;
  const dt = timeStep(courant, fastest(profile), viscosity, dx);
  const [lambda, d] = [dt / dx, (viscosity * dt) / (dx * dx)];
  const start = sample(profile, cells);
  if (boundary === 'periodic') start[cells] = start[0];
  const run = createRun(start, (u) => step(u, lambda, d, scheme, boundary), dt);
  let cached = null;

  return Object.assign(run, {
    config,
    dx,
    start,
    breaking: breakingTime(along, boundary, length),
    stable: courant <= 1,
    /** The exact solution at the current time on the grid's nodes. */
    reference() {
      if (run.steps === 0) return start;
      // It is costly, and asked for twice at every frame.
      if (cached?.steps !== run.steps) {
        cached = { steps: run.steps, values: Float64Array.from(start, (_, i) => exact(i * dx, run.time)) };
      }
      return cached.values;
    },
    measure() {
      const reference = this.reference();
      let momentum = (run.u[0] + run.u[cells]) / 2;
      for (let i = 1; i < cells; i++) momentum += run.u[i];
      return { momentum: momentum * dx, error: l1Error(run.u, reference, length), worst: maxError(run.u, reference) };
    },
  });
}
