// What the Dirac lab adds to the shared page.

import { startLab } from '../app.mjs';
import { converge, simulate } from '../problem.mjs';
import { CASES, DEFAULTS, problem } from './problem.mjs';

startLab({
  shapes: CASES,
  drawable: false,
  defaults: { ...DEFAULTS, rod: DEFAULTS.length, speed: 4 },
  selects: {
    initial: Object.entries(CASES).map(([key, { label }]) => [key, label]),
    scheme: [['split-step', 'Exact in Fourier space'], ['central', 'Central differences'], ['wilson', 'Central differences with Wilson mass']],
  },
  create: (config) => simulate(problem, config),
  limits: () => ({ low: 0, high: 0.45 }),
  describe({ config }) {
    if (config.scheme === 'central') return { warn: true, text: 'Central differences have a second, false set of waves: try the packet too fine for the grid.' };
    return { warn: false, text: 'Stable. The total probability stays 1.' };
  },
  readouts(run) {
    const { norm, mean, beyond, error } = run.measure();
    const { theory, meanAt } = run.problem;
    return {
      time: run.time.toFixed(2),
      steps: run.steps,
      norm: norm.toFixed(6),
      mean: meanAt ? `${mean.toFixed(4)} (theory ${meanAt(run.time).toFixed(4)})` : mean.toFixed(4),
      beyond: theory === null ? beyond.toFixed(4) : `${beyond.toFixed(4)} (theory, in the end: ${theory.toFixed(4)})`,
      error: error.toExponential(2),
    };
  },
  // The exact scheme has no error to study when free.
  measure: (config) => converge(problem, { ...config, initial: 'packet', scheme: config.scheme === 'wilson' ? 'wilson' : 'central' }, 5, [256, 512, 1024, 2048]),
});
