// What the membrane lab adds to the shared page.

import { initialChoices, startLab } from '../app.mjs';
import { converge, simulate, stableConfig } from '../problem.mjs';
import { PLANE_SHAPES } from '../plane.mjs';
import { DEFAULTS, problem } from './problem.mjs';

startLab({
  plane: true,
  shapes: PLANE_SHAPES,
  defaults: { ...DEFAULTS, wavespeed: DEFAULTS.speed, speed: 0.5 },
  selects: {
    initial: initialChoices(PLANE_SHAPES),
    scheme: [['leapfrog', 'Leapfrog'], ['implicit', 'Implicit, one direction at a time']],
    boundary: [['dirichlet', 'Held at zero'], ['neumann', 'Free']],
  },
  options: (number, value, drawn) => ({
    initial: value('initial'),
    scheme: value('scheme'),
    boundary: value('boundary'),
    speed: number('wavespeed'),
    cells: number('cells'),
    courant: number('courant'),
    drawn,
  }),
  create: (config) => simulate(problem, config),
  limits: () => ({ low: -0.6, high: 0.6 }),
  describe({ config, stable, blownUp }) {
    const warn = !stable || blownUp;
    if (blownUp) return { warn, text: 'Blown up. Lower C below 0.707 or take the implicit scheme, then Reset.' };
    if (!stable) return { warn, text: 'Unstable: in two dimensions leapfrog needs C at most 0.707.' };
    if (config.scheme === 'implicit') return { warn, text: 'Stable at any step.' };
    return { warn, text: 'Stable.' };
  },
  measure: (config) => converge(problem, stableConfig(problem, config, 128, 'courant', DEFAULTS.courant), 1, [16, 32, 64, 128]),
});
