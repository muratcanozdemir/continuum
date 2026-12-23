// What the continuity lab adds to the shared page.

import { initialChoices, startLab } from '../app.mjs';
import { converge, simulate, stableConfig } from '../problem.mjs';
import { DEFAULTS, problem } from './problem.mjs';

startLab({
  defaults: { ...DEFAULTS, rod: DEFAULTS.length, speed: 0.5 },
  selects: {
    initial: initialChoices(),
    scheme: [['upwind', 'Upwind'], ['minmod', 'Limited slopes (minmod)'], ['monotonized-central', 'Limited slopes (monotonized central)']],
  },
  create: (config) => simulate(problem, config),
  limits: (config) => ({ low: -0.2, high: Math.max(1.5, 1.2 * ((1 + Math.abs(config.swing)) / (1 - Math.abs(config.swing)))) }),
  describe({ stable, blownUp }) {
    const warn = !stable || blownUp;
    if (blownUp) return { warn, text: 'Blown up. Keep C at 1 or below, then Reset.' };
    if (!stable) return { warn, text: 'Unstable: C is above 1.' };
    return { warn, text: 'Stable. The total is kept, and the density piles up where the flow is slow.' };
  },
  measure: (config) => converge(problem, stableConfig(problem, config, 2048, 'courant', DEFAULTS.courant), 1, [256, 512, 1024, 2048]),
});
