// What the Cahn-Hilliard lab adds to the shared page.

import { initialChoices, startLab } from '../app.mjs';
import { simulate } from '../problem.mjs';
import { SHAPES } from './initial.mjs';
import { DEFAULTS, gridStudy, problem } from './problem.mjs';

startLab({
  plane: true,
  shapes: SHAPES,
  defaults: { ...DEFAULTS, speed: 0.01 },
  selects: {
    initial: initialChoices(SHAPES),
    scheme: [['semi-implicit', 'Semi-implicit'], ['explicit', 'Explicit']],
  },
  create: (config) => simulate(problem, config),
  limits: () => ({ low: -1.1, high: 1.1 }),
  describe({ stable, blownUp }) {
    const warn = !stable || blownUp;
    if (blownUp) return { warn, text: 'Blown up. Take the semi-implicit scheme or a far smaller step, then Reset.' };
    if (!stable) return { warn, text: 'Unstable: an explicit step must shrink as the fourth power of the spacing.' };
    return { warn, text: 'Stable. The total stays; the energy falls.' };
  },
  measure: (config) => gridStudy(config),
});
