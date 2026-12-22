// What the advection lab adds to the shared page.

import { initialChoices, startLab } from '../app.mjs';
import { drawModes } from '../plot.mjs';
import { BOUNDARIES, SCHEMES, modes } from './solver.mjs';
import { DEFAULTS, createSimulation } from './simulation.mjs';
import { convergence } from './convergence.mjs';

const BOUNDARY_LABELS = { periodic: 'Periodic (a ring)', inflow: 'Inflow upstream, open downstream' };
const SCHEME_LABELS = { upwind: 'Upwind', 'lax-friedrichs': 'Lax-Friedrichs', 'lax-wendroff': 'Lax-Wendroff', ftcs: 'Centred in space (FTCS)' };

startLab({
  defaults: { ...DEFAULTS, rod: DEFAULTS.length, speed: 1 },
  selects: {
    initial: initialChoices(),
    boundary: BOUNDARIES.map((b) => [b, BOUNDARY_LABELS[b]]),
    scheme: SCHEMES.map((s) => [s, SCHEME_LABELS[s]]),
  },
  options: (number, value, drawn) => ({
    initial: value('initial'),
    boundary: value('boundary'),
    scheme: value('scheme'),
    // There is no velocity 0 on the slider's steps.
    velocity: number('velocity'),
    inflow: number('inflow'),
    length: number('rod'),
    cells: number('cells'),
    courant: number('courant'),
    drawn,
  }),
  create: createSimulation,
  limits({ boundary, inflow }) {
    const ends = boundary === 'inflow' ? [inflow] : [];
    return { low: Math.min(0, ...ends) - 0.3, high: Math.max(1, ...ends) + 0.3 };
  },
  describe({ config, stable, blownUp }) {
    const { courant, scheme, boundary } = config;
    for (const element of document.querySelectorAll('.ends')) element.hidden = boundary !== 'inflow';
    const warn = !stable || blownUp;
    if (blownUp) return { warn, text: 'Blown up. Keep C at 1 or below and use any scheme but FTCS, then Reset.' };
    if (scheme === 'ftcs') return { warn, text: 'Unstable: centred differences amplify every mode at every C.' };
    if (!stable) return { warn, text: 'Unstable: C is above 1.' };
    if (courant === 1) return { warn, text: 'Stable. At C = 1 the scheme moves each value one node: exact.' };
    if (scheme === 'lax-wendroff') return { warn, text: 'Stable, but short waves lag, leaving ripples behind sharp features.' };
    return { warn, text: 'Stable, but the scheme smears: it damps short waves.' };
  },
  readouts(run) {
    const { mass, peak, error } = run.measure();
    const shown = (text) => (run.blownUp ? '-' : text);
    return {
      time: run.time.toFixed(3),
      steps: run.steps,
      dt: run.dt.toPrecision(3),
      mass: shown(mass.toFixed(5)),
      peak: shown(peak.toFixed(3)),
      error: shown(error.toExponential(2)),
    };
  },
  measure: ({ scheme, boundary, velocity, inflow, length }, profile) =>
    convergence({ scheme, profile, boundary, length, velocity, inflow, time: 1 }),
  redraw({ nu, config }) {
    // From just above 0, where the speed is a ratio of two small numbers, to
    // the zigzag of two nodes to a wave.
    const rows = Array.from({ length: 100 }, (_, i) => {
      const theta = (Math.PI * (i + 1)) / 100;
      return { theta, ...modes(theta, nu, config.scheme) };
    });
    drawModes(document.getElementById('modes'), rows);
  },
});
