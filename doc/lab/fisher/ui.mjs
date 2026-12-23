// What the Fisher-KPP lab adds to the shared page.

import { initialChoices, startLab } from '../app.mjs';
import { converge, simulate, stableConfig } from '../problem.mjs';
import { minimumSpeed } from './exact.mjs';
import { SHAPES } from './initial.mjs';
import { DEFAULTS, problem } from './problem.mjs';

startLab({
  shapes: SHAPES,
  defaults: { ...DEFAULTS, rod: DEFAULTS.length, speed: 0.5 },
  selects: {
    initial: initialChoices(SHAPES),
    boundary: [['neumann', 'Closed ends'], ['dirichlet', 'Ends held at their start'], ['periodic', 'Periodic (a ring)']],
    scheme: [['split', 'Split: Crank-Nicolson and exact growth'], ['explicit', 'Explicit']],
  },
  create: (config) => simulate(problem, config),
  limits: () => ({ low: -0.15, high: 1.3 }),
  describe({ config, stable, blownUp }) {
    const warn = !stable || blownUp;
    const speeds = `Fronts move at ${minimumSpeed(config.D, config.r).toFixed(3)} or faster.`;
    if (blownUp) return { warn, text: 'Blown up. Take a smaller step or the split scheme, then Reset.' };
    if (!stable) return { warn, text: 'Unstable: the step is too large for the explicit scheme.' };
    return { warn, text: `Stable. ${speeds}` };
  },
  measure: (config) => converge(problem, stableConfig(problem, config, 400, 'step', DEFAULTS.step), 1, [50, 100, 200, 400]),
});
