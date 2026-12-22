// What the Poisson lab adds to the shared page.

import { initialChoices } from '../app.mjs';
import { PLANE_SHAPES } from '../plane.mjs';
import { startStationaryLab } from '../stationary-ui.mjs';
import { DEFAULTS, problem } from './problem.mjs';

startStationaryLab({
  shapes: PLANE_SHAPES,
  defaults: DEFAULTS,
  selects: { initial: initialChoices(PLANE_SHAPES) },
  problem,
  limits: () => ({ low: -0.6, high: 0.6 }),
});
