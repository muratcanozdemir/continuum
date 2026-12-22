// What the Maxwell lab adds to the shared page.

import { startLab } from '../app.mjs';
import { simulate } from '../problem.mjs';
import { CASES, DEFAULTS, electricError, problem, study } from './problem.mjs';

startLab({
  plane: true,
  drawable: false,
  shapes: CASES,
  defaults: { ...DEFAULTS, speed: 0.25 },
  selects: { initial: Object.entries(CASES).map(([key, { label }]) => [key, label]) },
  create: (config) => simulate(problem, config),
  limits: ({ initial }) => {
    const top = initial === 'mode' ? 1 : initial === 'glass' ? 1 : 0.4;
    return { low: -top, high: top };
  },
  describe({ stable, blownUp }) {
    const warn = !stable || blownUp;
    if (blownUp) return { warn, text: 'Blown up. Keep cΔt/h at 0.707 or below, then Reset.' };
    if (!stable) return { warn, text: 'Unstable: on a square grid Yee needs cΔt/h at most 0.707.' };
    return { warn, text: 'Stable. The energy is constant and H has no divergence.' };
  },
  readouts(run) {
    const { energy, divergence } = run.measure();
    const n = run.config.cells;
    const show = (x, f) => (run.blownUp ? '-' : f(x));
    return {
      time: run.time.toFixed(3),
      steps: run.steps,
      energy: show(energy, (x) => x.toPrecision(6)),
      divergence: show(divergence, (x) => x.toExponential(1)),
      error: show(electricError(n, run.u, run.reference()), (x) => x.toExponential(2)),
    };
  },
  measure: (config) => study(config, 0.5, [64, 128, 256]),
});
