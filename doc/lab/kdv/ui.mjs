// What the KdV lab adds to the shared page.

import { initialChoices, startLab } from '../app.mjs';
import { converge, simulate } from '../problem.mjs';
import { SHAPES } from './initial.mjs';
import { DEFAULTS, problem } from './problem.mjs';

startLab({
  shapes: SHAPES,
  defaults: { ...DEFAULTS, rod: DEFAULTS.length, speed: 1 },
  selects: {
    initial: initialChoices(SHAPES),
    scheme: [['spectral', 'Fourier spectral'], ['zabusky-kruskal', 'Zabusky-Kruskal differences']],
  },
  create: (config) => simulate(problem, config),
  limits: () => ({ low: -0.5, high: 2.5 }),
  describe({ stable, blownUp }) {
    const warn = !stable || blownUp;
    if (blownUp) return { warn, text: 'Blown up. Take a smaller step, then Reset.' };
    if (!stable) return { warn, text: 'Unstable: the step is too large.' };
    return { warn, text: 'Stable.' };
  },
  measure: (config) => converge(problem, config, 1, config.scheme === 'spectral' ? [64, 128, 256] : [128, 256, 512]),
});
