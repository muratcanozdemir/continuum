// What the Hamilton-Jacobi lab adds to the shared page.

import { initialChoices, startLab } from '../app.mjs';
import { converge, simulate, stableConfig } from '../problem.mjs';
import { SHAPES } from './initial.mjs';
import { DEFAULTS, problem } from './problem.mjs';

startLab({
  shapes: SHAPES,
  defaults: { ...DEFAULTS, rod: DEFAULTS.length, speed: 0.25 },
  selects: {
    initial: initialChoices(SHAPES),
    hamiltonian: [['quadratic', 'p²/2'], ['absolute', '|p|'], ['front', '√(1 + p²), a front']],
    scheme: [['godunov', 'Godunov'], ['lax-friedrichs', 'Lax-Friedrichs'], ['eno2', 'Second-order ENO'], ['central', 'Central differences']],
  },
  create: (config) => simulate(problem, config),
  // A front sinks at speed 1 or more, so the window follows it down.
  limits: (config, run) => ({ low: -0.3 - (config.hamiltonian === 'front' ? run.time : 0), high: 0.3 - (config.hamiltonian === 'front' ? run.time : 0) }),
  describe({ config, blownUp }) {
    const warn = blownUp || config.courant > 1 || config.scheme === 'central';
    if (blownUp) return { warn, text: 'Blown up. Choose another scheme or keep C at 1 or below, then Reset.' };
    if (config.scheme === 'central') return { warn, text: 'Central differences cannot choose a solution at a kink.' };
    if (config.courant > 1) return { warn, text: 'Unstable: C is above 1.' };
    return { warn, text: 'Stable. Compared with the Hopf-Lax formula.' };
  },
  measure: (config) => converge(problem, stableConfig(problem, config, 400, 'courant', DEFAULTS.courant), 0.5, [50, 100, 200, 400]),
});
