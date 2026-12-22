// What the telegraph lab adds to the shared page.

import { initialChoices, startLab } from '../app.mjs';
import { BOUNDARIES, constants } from './solver.mjs';
import { DEFAULTS, createSimulation } from './simulation.mjs';
import { convergence } from './convergence.mjs';

const BOUNDARY_LABELS = { short: 'Shorted ends (V = 0)', open: 'Open ends (no current)', periodic: 'Periodic (a loop)' };

startLab({
  defaults: { ...DEFAULTS, rod: DEFAULTS.length, speed: 0.5 },
  selects: {
    initial: initialChoices(),
    motion: [
      ['released', 'Charged, no current'],
      ['right', 'A signal sent right'],
      ['left', 'A signal sent left'],
    ],
    boundary: BOUNDARIES.map((b) => [b, BOUNDARY_LABELS[b]]),
    scheme: [
      ['leapfrog', 'Leapfrog (explicit)'],
      ['average-acceleration', 'Average acceleration (implicit)'],
    ],
  },
  options: (number, value, drawn) => ({
    initial: value('initial'),
    motion: value('motion'),
    boundary: value('boundary'),
    scheme: value('scheme'),
    R: number('R'),
    L: number('L'),
    G: number('G'),
    C: number('C'),
    length: number('rod'),
    cells: number('cells'),
    courant: number('courant'),
    drawn,
  }),
  create: createSimulation,
  limits: () => ({ low: -1.15, high: 1.15 }),
  describe({ stable, blownUp, rates: [a, b] }) {
    const warn = !stable || blownUp;
    if (blownUp) return { warn, text: 'Blown up. Lower C, or pick the implicit scheme, then Reset.' };
    if (!stable) return { warn, text: 'Unstable: C is too large for the explicit scheme.' };
    if (Math.abs(a - b) < 1e-9) return { warn, text: 'Stable. Distortionless (R/L = G/C): a signal fades but keeps its shape.' };
    return { warn, text: 'Stable. R/L differs from G/C, so a signal leaves a tail as it goes.' };
  },
  readouts(run) {
    const { energy, error } = run.measure();
    const shown = (text) => (run.blownUp ? '-' : text);
    return {
      time: run.time.toFixed(3),
      steps: run.steps,
      dt: run.dt.toPrecision(3),
      velocity: run.speed.toFixed(3),
      energy: shown(energy.toPrecision(4)),
      error: shown(error.toExponential(2)),
    };
  },
  measure: (config, profile) => {
    const { scheme, motion, boundary, length } = config;
    return convergence({ scheme, profile, motion, boundary, length, ...constants(config), time: 1 });
  },
});
