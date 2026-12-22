// What the heat lab adds to the shared page.

import { initialChoices, startLab } from '../app.mjs';
import { BOUNDARIES, SCHEMES, stabilityLimit } from './solver.mjs';
import { DEFAULTS, createSimulation } from './simulation.mjs';
import { convergence } from './convergence.mjs';

const BOUNDARY_LABELS = { dirichlet: 'Fixed ends (Dirichlet)', neumann: 'Insulated (Neumann)', periodic: 'Periodic (a ring)' };

startLab({
  defaults: { ...DEFAULTS, rod: DEFAULTS.length },
  selects: {
    initial: initialChoices(),
    boundary: BOUNDARIES.map((b) => [b, BOUNDARY_LABELS[b]]),
    scheme: [
      ['ftcs', 'Explicit (FTCS)'],
      ['crank-nicolson', 'Crank-Nicolson'],
      ['backward-euler', 'Backward Euler'],
    ],
  },
  options: (number, value, drawn) => ({
    initial: value('initial'),
    boundary: value('boundary'),
    scheme: value('scheme'),
    alpha: number('alpha'),
    length: number('rod'),
    cells: number('cells'),
    // The slider is logarithmic, so that the region near 1/2 is easy to reach.
    r: Number((10 ** number('r')).toFixed(3)),
    left: number('left'),
    right: number('right'),
    drawn,
  }),
  create: createSimulation,
  limits({ boundary, left, right }) {
    const ends = boundary === 'dirichlet' ? [left, right] : [];
    return { low: Math.min(0, ...ends) - 0.15, high: Math.max(1, ...ends) + 0.15 };
  },
  describe({ config, stable, blownUp }) {
    const { r, scheme, boundary } = config;
    for (const element of document.querySelectorAll('.ends')) element.hidden = boundary !== 'dirichlet';
    const warn = !stable || blownUp;
    if (blownUp) return { warn, text: 'Blown up. Lower r below the limit, or pick an implicit scheme, then Reset.' };
    if (!stable) return { warn, text: `Unstable: r is above ${stabilityLimit(SCHEMES[scheme])} for this scheme.` };
    if (scheme === 'crank-nicolson' && r > 1) return { warn, text: 'Stable, but at large r Crank-Nicolson rings around sharp features.' };
    return { warn, text: 'Stable.' };
  },
  readouts(run) {
    const { heat, error } = run.measure();
    return {
      time: run.time.toFixed(3),
      steps: run.steps,
      dt: run.dt.toPrecision(3),
      heat: run.blownUp ? '-' : heat.toFixed(5),
      error: run.blownUp ? '-' : error.toExponential(2),
    };
  },
  measure: ({ scheme, boundary, alpha, length, left, right }, initial) =>
    convergence({ scheme, initial, boundary, length, alpha, time: 1, left, right }),
});
