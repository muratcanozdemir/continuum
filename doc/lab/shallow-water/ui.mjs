// What the shallow water lab adds to the shared page.

import { initialChoices, startLab } from '../app.mjs';
import { simulate, stableConfig } from '../problem.mjs';
import { SHAPES } from './initial.mjs';
import { DEFAULTS, depthError, problem, study } from './problem.mjs';

startLab({
  shapes: SHAPES,
  defaults: { ...DEFAULTS, rod: DEFAULTS.length, speed: 1 },
  selects: {
    initial: initialChoices(SHAPES),
    scheme: [
      ['monotonized-central', 'Limited slopes (monotonized central)'],
      ['minmod', 'Limited slopes (minmod)'],
      ['first-order', 'First order'],
      ['primitive', 'Depth and velocity (wrong for bores)'],
    ],
  },
  create: (config) => simulate(problem, config),
  limits: () => ({ low: 0, high: 1.4 }),
  describe({ config, stable, blownUp }) {
    const warn = !stable || blownUp || config.scheme === 'primitive';
    if (blownUp) return { warn, text: 'Blown up. Keep C at 1 or below and use depth and momentum on a dry bed, then Reset.' };
    if (!stable) return { warn, text: 'Unstable: C is above 1.' };
    if (config.scheme === 'primitive') return { warn, text: 'This form keeps velocity, not momentum: watch the bore fall out of step.' };
    return { warn, text: 'Stable.' };
  },
  readouts(run) {
    const { volume, momentum } = run.measure();
    const error = depthError(run.u, run.reference());
    const show = (x) => (run.blownUp ? '-' : x.toPrecision(4));
    return { time: run.time.toFixed(3), steps: run.steps, dt: run.dt.toPrecision(3), volume: show(volume), momentum: show(momentum), error: run.blownUp ? '-' : error.toExponential(2) };
  },
  measure: (config) => study(stableConfig(problem, config, 800, 'courant', DEFAULTS.courant)),
});
