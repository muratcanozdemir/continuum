// What the Poisson lab adds to the shared page.

import { initialChoices } from '../app.mjs';
import { PLANE_SHAPES } from '../plane.mjs';
import { CASES as EDGES } from '../laplace/exact.mjs';
import { startStationaryLab } from '../stationary-ui.mjs';
import { DEFAULTS, problem } from './problem.mjs';

startStationaryLab({
  shapes: PLANE_SHAPES,
  defaults: DEFAULTS,
  selects: {
    initial: initialChoices(PLANE_SHAPES),
    boundary: [['cold', 'All cold'], ...Object.entries(EDGES).map(([key, { label }]) => [key, label])],
  },
  problem,
  limits: ({ boundary }) => (boundary === 'cold' ? { low: -0.6, high: 0.6 } : { low: -1.2, high: 1.2 }),
});
