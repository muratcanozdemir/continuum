// What the Allen-Cahn lab adds to the shared page.

import { initialChoices, startLab } from '../app.mjs';
import { converge, simulate, stableConfig } from '../problem.mjs';
import { SHAPES } from './initial.mjs';
import { DEFAULTS, problem } from './problem.mjs';

startLab({
  shapes: SHAPES,
  defaults: { ...DEFAULTS, rod: DEFAULTS.length, speed: 1 },
  selects: {
    initial: initialChoices(SHAPES),
    boundary: [['neumann', 'Closed ends'], ['periodic', 'Periodic (a ring)']],
    scheme: [['split', 'Split'], ['semi-implicit', 'Semi-implicit'], ['explicit', 'Explicit']],
  },
  create: (config) => simulate(problem, config),
  limits: () => ({ low: -1.3, high: 1.3 }),
  describe({ stable, blownUp }) {
    const warn = !stable || blownUp;
    if (blownUp) return { warn, text: 'Blown up. Take a smaller step or another scheme, then Reset.' };
    if (!stable) return { warn, text: 'Unstable: the step is too large for the explicit scheme.' };
    return { warn, text: 'Stable.' };
  },
  measure: (config) => converge(problem, stableConfig(problem, config, 256, 'step', DEFAULTS.step), 2, [32, 64, 128, 256]),
});
