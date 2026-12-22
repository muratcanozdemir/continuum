// What the Burgers lab adds to the shared page.

import { initialChoices, startLab } from '../app.mjs';
import { BOUNDARIES, SCHEMES } from './solver.mjs';
import { SHAPES } from './initial.mjs';
import { DEFAULTS, createSimulation } from './simulation.mjs';
import { convergence } from './convergence.mjs';

const BOUNDARY_LABELS = { periodic: 'Periodic (a ring)', open: 'Open ends (what arrives leaves)' };
const SCHEME_LABELS = {
  godunov: 'Godunov',
  rusanov: 'Lax-Friedrichs (local)',
  maccormack: 'MacCormack',
  advective: 'Upwind on u u_x (not conservative)',
};

startLab({
  shapes: SHAPES,
  defaults: { ...DEFAULTS, rod: DEFAULTS.length, until: 0.5, speed: 0.1 },
  selects: {
    initial: initialChoices(SHAPES),
    boundary: BOUNDARIES.map((b) => [b, BOUNDARY_LABELS[b]]),
    scheme: SCHEMES.map((s) => [s, SCHEME_LABELS[s]]),
  },
  options: (number, value, drawn) => ({
    initial: value('initial'),
    boundary: value('boundary'),
    scheme: value('scheme'),
    viscosity: number('viscosity'),
    length: number('rod'),
    cells: number('cells'),
    courant: number('courant'),
    until: number('until'),
    drawn,
  }),
  create: createSimulation,
  limits(config, run) {
    return { low: Math.min(0, ...run.start) - 0.3, high: Math.max(1, ...run.start) + 0.3 };
  },
  describe({ config, stable, blownUp }) {
    const { scheme, viscosity } = config;
    const warn = !stable || blownUp;
    if (blownUp) return { warn, text: 'Blown up. Keep S at 1 or below, then Reset.' };
    if (!stable) return { warn, text: 'Unstable: S is above 1.' };
    if (scheme === 'advective') return { warn, text: 'Stable, but not conservative: without viscosity its shocks move at the wrong speed.' };
    if (scheme === 'maccormack' && viscosity === 0) {
      return { warn, text: 'Stable, but it oscillates at shocks and can hold a rarefaction as a false jump.' };
    }
    return { warn, text: 'Stable.' };
  },
  readouts(run) {
    const { momentum, error } = run.measure();
    const shown = (text) => (run.blownUp ? '-' : text);
    return {
      time: run.time.toFixed(3),
      steps: run.steps,
      dt: run.dt.toPrecision(3),
      momentum: shown(momentum.toFixed(5)),
      breaking: run.breaking === Infinity ? 'never' : run.breaking === 0 ? 'at once' : run.breaking.toFixed(3),
      error: shown(error.toExponential(2)),
    };
  },
  measure: ({ scheme, boundary, viscosity, length, until }, profile) =>
    convergence({ scheme, profile, boundary, length, viscosity, time: until }),
});
