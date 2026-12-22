// What the eikonal lab adds to the shared page.

import { startLab } from '../app.mjs';
import { converge, simulate } from '../problem.mjs';
import { CASES } from './exact.mjs';
import { DEFAULTS, problem } from './problem.mjs';

startLab({
  plane: true,
  drawable: false,
  shapes: CASES,
  defaults: { ...DEFAULTS, speed: 25 },
  selects: {
    initial: Object.entries(CASES).map(([key, { label }]) => [key, label]),
    scheme: [['marching', 'Fast marching'], ['sweeping', 'Fast sweeping'], ['jacobi', 'All nodes at once']],
  },
  create: (config) => simulate(problem, config),
  // The colours span the exact times.
  limits: (config, run) => ({ low: 0, high: Math.max(...run.reference()) }),
  describe({ problem: p, u }) {
    const left = p.measures(u).unreached;
    return { warn: false, text: left > 0 ? 'Press Play to send out the front.' : 'The front has been everywhere.' };
  },
  readouts(run) {
    const { error, unreached } = run.measure();
    if (unreached === 0) document.getElementById('status').textContent = 'The front has been everywhere.';
    return { steps: run.steps, unreached, error: unreached > 0 ? '-' : error.toExponential(2) };
  },
  // Fast marching has finished after as many steps as there are rows.
  measure: (config) => converge(problem, { ...config, scheme: 'marching' }, 129, [16, 32, 64, 128]),
});
