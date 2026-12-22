// What the Gray-Scott lab adds to the shared page.

import { initialChoices, startLab } from '../app.mjs';
import { simulate } from '../problem.mjs';
import { SHAPES } from './initial.mjs';
import { DEFAULTS, gridStudy, problem } from './problem.mjs';

startLab({
  plane: true,
  shapes: SHAPES,
  defaults: { ...DEFAULTS, speed: 500 },
  selects: {
    initial: initialChoices(SHAPES),
    scheme: [['euler', 'Explicit Euler'], ['semi-implicit', 'Semi-implicit']],
  },
  create: (config) => simulate(problem, config),
  limits: () => ({ low: 0, high: 0.4 }),
  describe({ stable, blownUp }) {
    const warn = !stable || blownUp;
    if (blownUp) return { warn, text: 'Blown up. Take a smaller step or the semi-implicit scheme, then Reset.' };
    if (!stable) return { warn, text: 'Unstable: the step is too long for explicit diffusion.' };
    return { warn, text: 'Stable.' };
  },
  measure: (config) => gridStudy(config),
});
