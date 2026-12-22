// What the wave lab adds to the shared page.

import { initialChoices, startLab } from '../app.mjs';
import { BOUNDARIES, SCHEMES, stabilityLimit } from './solver.mjs';
import { DEFAULTS, createSimulation } from './simulation.mjs';
import { convergence } from './convergence.mjs';

const BOUNDARY_LABELS = { fixed: 'Fixed ends (reflect upside down)', free: 'Free ends (reflect upright)', periodic: 'Periodic (a ring)' };

startLab({
  defaults: { ...DEFAULTS, rod: DEFAULTS.length, wavespeed: DEFAULTS.speed, speed: 1 },
  selects: {
    initial: initialChoices(),
    motion: [
      ['released', 'Released from rest'],
      ['right', 'Travelling right'],
      ['left', 'Travelling left'],
      ['struck', 'Struck: at rest, but moving'],
    ],
    boundary: BOUNDARIES.map((b) => [b, BOUNDARY_LABELS[b]]),
    scheme: [
      ['leapfrog', 'Leapfrog (explicit)'],
      ['average-acceleration', 'Average acceleration (θ = 1/4)'],
      ['implicit', 'Implicit (θ = 1/2)'],
    ],
  },
  options: (number, value, drawn) => ({
    initial: value('initial'),
    motion: value('motion'),
    boundary: value('boundary'),
    scheme: value('scheme'),
    speed: number('wavespeed'),
    length: number('rod'),
    cells: number('cells'),
    // Logarithmic, so that the region near 1 is easy to reach.
    courant: Number((10 ** number('courant')).toFixed(3)),
    drawn,
  }),
  create: createSimulation,
  // A struck string with free ends drifts away, so the axis follows it.
  limits: (config, run) => ({ low: Math.min(-1.15, ...run.u.map((v) => v - 0.15)), high: Math.max(1.15, ...run.u.map((v) => v + 0.15)) }),
  describe({ config, stable, blownUp }) {
    const { courant, scheme } = config;
    const warn = !stable || blownUp;
    if (blownUp) return { warn, text: 'Blown up. Lower C below the limit, or pick an implicit scheme, then Reset.' };
    if (!stable) return { warn, text: `Unstable: C is above ${stabilityLimit(SCHEMES[scheme])} for this scheme.` };
    if (scheme === 'leapfrog' && courant === 1) return { warn, text: 'Stable. At C = 1 a string released from rest is solved exactly.' };
    if (courant > 1) return { warn, text: 'Stable, but at large C short waves lag far behind.' };
    return { warn, text: 'Stable.' };
  },
  readouts(run) {
    const { energy, error } = run.measure();
    return {
      time: run.time.toFixed(3),
      steps: run.steps,
      dt: run.dt.toPrecision(3),
      energy: run.blownUp ? '-' : energy.toPrecision(6),
      error: run.blownUp ? '-' : error.toExponential(2),
    };
  },
  measure: ({ scheme, motion, boundary, speed, length }, profile) =>
    convergence({ scheme, profile, motion, boundary, length, speed, time: 1 }),
});
