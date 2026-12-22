// The state of one run of the lab, with no page attached, so that it can be
// tested on its own.

import { SCHEMES, constants, energy, firstStep, isStable, step } from './solver.mjs';
import { exactSolution } from './exact.mjs';
import { startState } from './start.mjs';
import { INITIAL, interpolate } from '../initial.mjs';
import { maxError } from '../measure.mjs';
import { createRun } from '../run.mjs';

export const DEFAULTS = {
  initial: 'gaussian',
  motion: 'right',
  boundary: 'open',
  scheme: 'leapfrog',
  length: 1,
  R: 0.6,
  L: 2,
  G: 0,
  C: 2,
  cells: 128,
  courant: 0.8,
};

/** Creates a run. `drawn` holds the node values when initial is "drawn". */
export function createSimulation(options = {}) {
  const config = { ...DEFAULTS, ...options };
  const { motion, boundary, length, cells, courant } = config;
  const { speed, a, b } = constants(config);
  const theta = SCHEMES[config.scheme];
  const profile = config.initial === 'drawn' ? interpolate(config.drawn) : INITIAL[config.initial].f;
  const exact = exactSolution({ initial: (x) => profile(x / length), motion, boundary, length, speed, a, b });
  const dx = length / cells;
  const dt = (courant * dx) / speed;
  const scheme = { courant, p: ((a + b) * dt) / 2, q: a * b * dt * dt, theta, boundary };
  const { u: start, move } = startState({ profile, motion, boundary, cells, courant, bdt: b * dt });
  const first = firstStep(start, move, scheme);
  let previous = null;
  const run = createRun(
    start,
    (u) => {
      const next = previous === null ? first : step(previous, u, scheme);
      previous = u;
      return next;
    },
    dt,
  );
  const grid = { speed, dt, dx, a, b, theta };
  let cached = null;

  return Object.assign(run, {
    config,
    dx,
    start,
    speed,
    rates: [a, b],
    stable: isStable(courant, scheme.q, theta),
    /** The exact solution at the current time on the grid's nodes. */
    reference() {
      if (run.steps === 0) return start;
      if (cached?.steps !== run.steps) {
        cached = { steps: run.steps, values: Float64Array.from(start, (_, i) => exact(i * dx, run.time)) };
      }
      return cached.values;
    },
    measure() {
      return {
        energy: previous === null ? energy(start, first, grid) : energy(previous, run.u, grid),
        error: maxError(run.u, this.reference()),
      };
    },
  });
}
