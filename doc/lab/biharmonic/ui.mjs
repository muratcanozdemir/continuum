// What the biharmonic lab adds to the shared page.

import { initialChoices } from '../app.mjs';
import { startStationaryLab } from '../stationary-ui.mjs';
import { DEFAULTS, LOADS, problem } from './problem.mjs';

startStationaryLab({
  shapes: LOADS,
  defaults: DEFAULTS,
  selects: { initial: initialChoices(LOADS), edges: [['clamped', 'Clamped'], ['supported', 'Simply supported']] },
  methods: [['preconditioned', 'Preconditioned conjugate gradients'], ['cg', 'Conjugate gradients'], ['gauss-seidel', 'Gauss-Seidel']],
  problem,
  solve: { scheme: 'preconditioned', steps: 80, grids: [8, 16, 32, 64] },
  limits(config, run) {
    const top = run.reference().reduce((a, v) => Math.max(a, Math.abs(v)), 1e-3);
    return { low: -top, high: top };
  },
});
