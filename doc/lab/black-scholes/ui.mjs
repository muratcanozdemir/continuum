// What the Black-Scholes lab adds to the shared page.

import { initialChoices, startLab } from '../app.mjs';
import { converge, simulate, stableConfig } from '../problem.mjs';
import { SHAPES } from './initial.mjs';
import { DEFAULTS, problem } from './problem.mjs';

startLab({
  shapes: SHAPES,
  defaults: { ...DEFAULTS, rod: DEFAULTS.length, speed: 0.5 },
  selects: {
    initial: initialChoices(SHAPES),
    scheme: [['crank-nicolson', 'Crank-Nicolson'], ['implicit', 'Implicit'], ['explicit', 'Explicit']],
  },
  create: (config) => simulate(problem, config),
  limits: (config, run) => ({ low: -0.15, high: Math.max(0.6, ...run.start.map((v) => v * 1.1)) }),
  describe({ config, stable, blownUp }) {
    const warn = !stable || blownUp;
    if (blownUp) return { warn, text: 'Blown up. Take a smaller step or an implicit scheme, then Reset.' };
    if (!stable) return { warn, text: 'Unstable: the step is too large for the explicit scheme.' };
    if (config.scheme === 'crank-nicolson' && config.initial === 'digital' && config.step > 0.02) {
      return { warn, text: 'Stable, but Crank-Nicolson rings at the jump with long steps.' };
    }
    return { warn, text: 'Stable. Time here is time left before expiry.' };
  },
  measure: (config) => converge(problem, stableConfig(problem, config, 320, 'step', DEFAULTS.step), 1, [40, 80, 160, 320]),
});
