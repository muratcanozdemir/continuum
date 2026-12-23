// What the sine-Gordon lab adds to the shared page.

import { initialChoices, startLab } from '../app.mjs';
import { converge, simulate, stableConfig } from '../problem.mjs';
import { SHAPES } from './initial.mjs';
import { DEFAULTS, problem } from './problem.mjs';

startLab({
  shapes: SHAPES,
  defaults: { ...DEFAULTS, rod: DEFAULTS.length, speed: 4 },
  selects: {
    initial: initialChoices(SHAPES),
    scheme: [['leapfrog', 'Leapfrog'], ['semi-implicit', 'Semi-implicit']],
  },
  create: (config) => simulate(problem, config),
  limits: () => ({ low: -7.5, high: 7.5 }),
  describe({ config, stable, blownUp }) {
    const warn = !stable || blownUp;
    if (blownUp) return { warn, text: 'Blown up. Lower C or take the semi-implicit scheme, then Reset.' };
    if (!stable) return { warn, text: 'Unstable: C is too large for leapfrog.' };
    const exact = !['lump', 'drawn'].includes(config.initial);
    return { warn, text: exact ? 'Stable. Compared with the exact solution.' : 'Stable. No formula: compared with a finer Runge-Kutta.' };
  },
  measure: (config) => converge(problem, stableConfig(problem, config, 800, 'courant', DEFAULTS.courant), 4, [100, 200, 400, 800]),
});
