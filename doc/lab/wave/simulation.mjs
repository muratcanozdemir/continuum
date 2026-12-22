// The state of one run of the lab, with no page attached, so that it can be
// tested on its own.

import { SCHEMES, energy, firstStep, stabilityLimit, step } from './solver.mjs';
import { exactSolution } from './exact.mjs';
import { startState } from './start.mjs';
import { INITIAL, interpolate } from '../initial.mjs';
import { maxError } from '../measure.mjs';
import { createRun } from '../run.mjs';

export const DEFAULTS = {
  initial: 'gaussian',
  motion: 'released',
  boundary: 'fixed',
  scheme: 'leapfrog',
  length: 1,
  speed: 0.5,
  cells: 128,
  courant: 0.8,
};

/** Creates a run. `drawn` holds the node values when initial is "drawn". */
export function createSimulation(options = {}) {
  const config = { ...DEFAULTS, ...options };
  const { motion, boundary, length, speed, cells, courant } = config;
  const theta = SCHEMES[config.scheme];
  const profile = config.initial === 'drawn' ? interpolate(config.drawn) : INITIAL[config.initial].f;
  const exact = exactSolution({ shape: (x) => profile(x / length), motion, boundary, length, speed });
  const dx = length / cells;
  const dt = (courant * dx) / speed;
  const { u: start, move } = startState({ profile, motion, boundary, cells, courant });
  const first = firstStep(start, move, courant, theta, boundary);
  let previous = null;
  const run = createRun(
    start,
    (u) => {
      const next = previous === null ? first : step(previous, u, courant, theta, boundary);
      previous = u;
      return next;
    },
    dt,
  );
  const grid = { speed, dt, dx, theta };

  return Object.assign(run, {
    config,
    dx,
    start,
    stable: courant <= stabilityLimit(theta),
    /** The exact solution at the current time on the grid's nodes. */
    reference() {
      if (run.steps === 0) return start;
      return Float64Array.from(start, (_, i) => exact(i * dx, run.time));
    },
    measure() {
      return {
        energy: previous === null ? energy(start, first, grid) : energy(previous, run.u, grid),
        error: maxError(run.u, this.reference()),
      };
    },
  });
}
