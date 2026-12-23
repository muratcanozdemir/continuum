// What the lab of other domains adds to the shared page.

import { startStationaryLab } from '../stationary-ui.mjs';
import { CASES, DEFAULTS, problem, study } from './problem.mjs';

startStationaryLab({
  defaults: DEFAULTS,
  drawable: false,
  shapes: CASES,
  selects: {
    initial: Object.entries(CASES).map(([key, { label }]) => [key, label]),
    mesh: [['uniform', 'Evenly spread'], ['graded', 'Crowded into the inward corner']],
    show: [['solution', 'Solution'], ['error', 'Size of the error']],
  },
  methods: [['cg', 'Conjugate gradients'], ['gauss-seidel', 'Gauss-Seidel']],
  problem,
  limits({ initial, show }, run) {
    if (show !== 'error') return { low: CASES[initial].range[0], high: CASES[initial].range[1] };
    // The scale follows the error as it falls.
    return { low: 0, high: run.view(run.u).reduce((a, v) => Math.max(a, v), 0) || 1 };
  },
  remark: ({ initial, mesh }) => (mesh === 'graded' && initial !== 'corner' ? 'Only the L has an inward corner: this mesh is the even one.' : ''),
  study,
});
