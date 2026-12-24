// What the plate lab adds to the shared page.

import { initialChoices, startLab } from '../app.mjs';
import { simulate } from '../problem.mjs';
import { PLANE_SHAPES } from '../plane.mjs';
import { DEFAULTS, problem } from './problem.mjs';

startLab({
  plane: true,
  shapes: PLANE_SHAPES,
  defaults: { ...DEFAULTS, speed: 0.5 },
  selects: {
    initial: initialChoices(PLANE_SHAPES),
    scheme: [['explicit', 'Explicit'], ['adi', 'Alternating directions (ADI)']],
    boundary: [['dirichlet', 'Held at zero'], ['neumann', 'Insulated']],
  },
  options: (number, value, drawn) => ({
    initial: value('initial'),
    scheme: value('scheme'),
    boundary: value('boundary'),
    alpha: number('alpha'),
    cells: number('cells'),
    // The slider is logarithmic, so that the limit at 1/4 is easy to reach.
    r: Number((10 ** number('r')).toFixed(3)),
    drawn,
  }),
  create: (config) => simulate(problem, config),
  // Two of the starts go below zero.
  limits: ({ initial }) => ({ low: initial === 'two' || initial === 'mode' ? -1 : 0, high: 1 }),
  describe({ config, stable, blownUp }) {
    const warn = !stable || blownUp;
    if (blownUp) return { warn, text: 'Blown up. Lower r to 1/4 or take ADI, then Reset.' };
    if (!stable) return { warn, text: 'Unstable: on a plate the explicit scheme needs r at most 0.25.' };
    if (config.scheme === 'adi' && config.r > 2) return { warn, text: 'Stable, but at large r ADI rings around sharp features.' };
    return { warn, text: 'Stable.' };
  },
});
