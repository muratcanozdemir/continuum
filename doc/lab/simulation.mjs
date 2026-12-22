// The state of one run of the lab, with no page attached, so that it can be
// tested on its own.

import { SCHEMES, applyBoundary, maxError, stabilityLimit, step, totalHeat } from './heat.mjs';
import { exactSolution } from './exact.mjs';
import { INITIAL, interpolate, sample } from './initial.mjs';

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

// Past this size the run has blown up and more steps say nothing.
export const BLOW_UP = 1e6;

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
  let u = start;
  let steps = 0;
  let blownUp = false;

  return {
    config,
    dx,
    dt,
    start,
    stable: r <= stabilityLimit(theta),
    get u() {
      return u;
    },
    get steps() {
      return steps;
    },
    get time() {
      return steps * dt;
    },
    get blownUp() {
      return blownUp;
    },
    advance(count = 1) {
      for (let i = 0; i < count && !blownUp; i++) {
        u = step(u, r, theta, boundary);
        steps++;
        blownUp = !u.every((v) => Math.abs(v) < BLOW_UP);
      }
    },
    /** The exact solution at the current time on the grid's nodes. */
    reference() {
      if (steps === 0) return start;
      return Float64Array.from(u, (_, i) => exact(i * dx, steps * dt));
    },
    measure() {
      return { heat: totalHeat(u, length), error: maxError(u, this.reference()) };
    },
  };
}
