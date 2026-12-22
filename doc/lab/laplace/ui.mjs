// What the Laplace lab adds to the shared page.

import { startStationaryLab } from '../stationary-ui.mjs';
import { CASES } from './exact.mjs';
import { DEFAULTS, problem } from './problem.mjs';

startStationaryLab({
  shapes: CASES,
  defaults: DEFAULTS,
  selects: { initial: Object.entries(CASES).map(([key, { label }]) => [key, label]) },
  problem,
  limits: () => ({ low: -1, high: 1 }),
  drawable: false,
});
