// What the Schrodinger lab adds to the shared page.

import { startLab } from '../app.mjs';
import { converge, simulate } from '../problem.mjs';
import { CASES, DEFAULTS, problem } from './problem.mjs';

startLab({
  defaults: { ...DEFAULTS, rod: DEFAULTS.length, speed: 2 },
  selects: {
    initial: Object.entries(CASES).map(([key, { label }]) => [key, label]),
    scheme: [['split-step', 'Split-step Fourier'], ['crank-nicolson', 'Crank-Nicolson'], ['explicit', 'Explicit Euler']],
    boundary: [['ring', 'Joined in a ring'], ['walls', 'Walls']],
  },
  // There is nothing to draw: the shapes are the cases.
  shapes: CASES,
  drawable: false,
  create: (config) => simulate(problem, config),
  limits: ({ initial }) => ({ low: 0, high: initial === 'well' ? 0.45 : 0.3 }),
  describe({ config, blownUp }) {
    const warn = blownUp || config.scheme === 'explicit';
    if (blownUp) return { warn, text: 'Blown up. Choose a unitary scheme, then Reset.' };
    if (config.scheme === 'explicit') return { warn, text: 'Unstable at every step: watch the probability rise above 1.' };
    return { warn, text: 'Stable. The total probability stays 1.' };
  },
  readouts(run) {
    const { norm, mean, beyond, error } = run.measure();
    const { theory } = run.problem;
    const show = (x, digits = 4) => (run.blownUp ? '-' : x.toFixed(digits));
    return {
      time: run.time.toFixed(2),
      steps: run.steps,
      norm: show(norm, 6),
      mean: show(mean),
      beyond: theory === null ? show(beyond) : `${show(beyond)} (theory, in the end: ${theory.toFixed(4)})`,
      error: run.blownUp ? '-' : error.toExponential(2),
    };
  },
  // Split-step is exact for a free packet, so the study is of Crank-Nicolson.
  measure: (config) => converge(problem, { ...config, initial: 'free', scheme: 'crank-nicolson', step: 0.005 }, 5, [256, 512, 1024, 2048]),
});
