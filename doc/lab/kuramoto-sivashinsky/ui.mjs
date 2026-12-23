// What the Kuramoto-Sivashinsky lab adds to the shared page: the history of the
// run, drawn with the ring across and time up.

import { initialChoices, startLab } from '../app.mjs';
import { simulate } from '../problem.mjs';
import { drawField } from '../plot.mjs';
import { SHAPES } from './initial.mjs';
import { DEFAULTS, problem, study } from './problem.mjs';

const ROWS = 200;
const EVERY = 0.5; // time between the rows of the history

/** A run that remembers where it has been. */
function remembering(run, n) {
  const history = new Float64Array(ROWS * n);
  const record = () => {
    history.copyWithin(0, n);
    history.set(run.u, (ROWS - 1) * n);
  };
  record();
  const advance = run.advance;
  let next = EVERY;
  run.advance = (count = 1) => {
    for (let i = 0; i < count && !run.blownUp; i++) {
      advance(1);
      if (run.time >= next - 1e-9) {
        record();
        next += EVERY;
      }
    }
  };
  return Object.assign(run, { history });
}

startLab({
  shapes: SHAPES,
  defaults: { ...DEFAULTS, rod: DEFAULTS.length, speed: 4 },
  selects: {
    initial: initialChoices(SHAPES),
    scheme: [['etdrk4', 'Exponential Runge-Kutta (ETDRK4)'], ['cnab2', 'Crank-Nicolson, Adams-Bashforth'], ['euler', 'Explicit Euler']],
  },
  create: (config) => remembering(simulate(problem, config), config.cells),
  limits: () => ({ low: -4, high: 4 }),
  describe({ stable, blownUp }) {
    const warn = !stable || blownUp;
    if (blownUp) return { warn, text: 'Blown up. Take a smaller step, then Reset.' };
    if (!stable) return { warn, text: 'Unstable: the shortest waves flip and grow at this step.' };
    return { warn, text: 'Stable.' };
  },
  frame(run) {
    // Newest at the top. The top row of drawField is the last one given.
    drawField(document.getElementById('history'), run.history, -3, 3, run.config.cells);
  },
  measure: (config) => study(config),
});
