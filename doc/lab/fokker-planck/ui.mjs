// What the Fokker-Planck lab adds to the shared page.

import { initialChoices, startLab } from '../app.mjs';
import { converge, simulate, stableConfig } from '../problem.mjs';
import { SHAPES } from './initial.mjs';
import { DEFAULTS, problem } from './problem.mjs';

startLab({
  shapes: SHAPES,
  defaults: { ...DEFAULTS, rod: DEFAULTS.length, speed: 0.5 },
  selects: {
    initial: initialChoices(SHAPES),
    scheme: [['crank-nicolson', 'Crank-Nicolson'], ['backward-euler', 'Backward Euler'], ['explicit', 'Explicit']],
  },
  create: (config) => simulate(problem, config),
  limits: (config, run) => ({ low: -0.15, high: Math.max(0.8, ...run.start.map((v) => v * 1.1)) }),
  describe({ stable, blownUp }) {
    const warn = !stable || blownUp;
    if (blownUp) return { warn, text: 'Blown up. Take a smaller step or an implicit scheme, then Reset.' };
    if (!stable) return { warn, text: 'Unstable: the step is too large for the explicit scheme.' };
    return { warn, text: 'Stable. The total probability stays 1.' };
  },
  measure: (config) => converge(problem, stableConfig(problem, config, 240, 'step', DEFAULTS.step), 1, [30, 60, 120, 240]),
});
