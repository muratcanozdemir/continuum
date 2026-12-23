// What the Monge-Ampere lab adds to the shared page.

import { startStationaryLab } from '../stationary-ui.mjs';
import { CASES } from './exact.mjs';
import { DEFAULTS, problem } from './problem.mjs';

startStationaryLab({
  shapes: CASES,
  defaults: DEFAULTS,
  selects: {
    initial: Object.entries(CASES).map(([key, { label }]) => [key, label]),
    branch: [['convex', 'Convex'], ['concave', 'Concave']],
  },
  methods: [['poisson', 'Repeated Poisson solves'], ['gauss-seidel', 'Gauss-Seidel']],
  problem,
  drawable: false,
  solve: { scheme: 'poisson', steps: 800, grids: [8, 16, 32] },
  // The colours span the answer and what has been found so far.
  limits(config, run) {
    const values = [...run.reference(), ...run.u];
    return { low: Math.min(...values), high: Math.max(...values) };
  },
  remark: ({ branch }) => (branch === 'concave' ? 'This is the other solution: concave, with the same edges and the same determinant. The exact solution shown, and the error, are the convex one.' : ''),
});
