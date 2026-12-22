// The state of one run of the lab, with no page attached, so that it can be
// tested on its own.

import { stabilityLimit, step } from './solver.mjs';
import { exactSolution } from './exact.mjs';
import { startState } from './start.mjs';
import { INITIAL, interpolate } from '../initial.mjs';
import { maxError } from '../measure.mjs';
import { createRun } from '../run.mjs';

export const DEFAULTS = {
  initial: 'gaussian',
  boundary: 'periodic',
  scheme: 'upwind',
  length: 1,
  velocity: 0.55,
  inflow: 0,
  cells: 128,
  courant: 0.8,
};

/** The integral of u along the rod (trapezoidal rule). */
export function mass(u, length) {
  const n = u.length - 1;
  let sum = (u[0] + u[n]) / 2;
  for (let i = 1; i < n; i++) sum += u[i];
  return (sum * length) / n;
}

/** Creates a run. `drawn` holds the node values when initial is "drawn". */
export function createSimulation(options = {}) {
  const config = { ...DEFAULTS, ...options };
  const { scheme, boundary, length, velocity, inflow, cells, courant } = config;
  const profile = config.initial === 'drawn' ? interpolate(config.drawn) : INITIAL[config.initial].f;
  const exact = exactSolution({ initial: (x) => profile(x / length), boundary, length, velocity, inflow });
  const dx = length / cells;
  const dt = (courant * dx) / Math.abs(velocity);
  const nu = Math.sign(velocity) * courant;
  const start = startState({ profile, boundary, cells, velocity, inflow });
  const run = createRun(start, (u) => step(u, nu, scheme, boundary, inflow), dt);

  return Object.assign(run, {
    config,
    dx,
    nu,
    start,
    stable: courant <= stabilityLimit(scheme),
    /** The exact solution at the current time on the grid's nodes. */
    reference() {
      if (run.steps === 0) return start;
      return Float64Array.from(start, (_, i) => exact(i * dx, run.time));
    },
    measure() {
      return {
        mass: mass(run.u, length),
        peak: run.u.reduce((a, b) => Math.max(a, b), -Infinity),
        error: maxError(run.u, this.reference()),
      };
    },
  });
}
