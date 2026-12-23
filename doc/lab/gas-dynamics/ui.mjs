// What the gas dynamics lab adds to the shared page: velocity and pressure under
// the density.

import { startLab } from '../app.mjs';
import { simulate, stableConfig } from '../problem.mjs';
import { drawProfile } from '../plot.mjs';
import { CASES } from './initial.mjs';
import { DEFAULTS, densityError, problem, study } from './problem.mjs';

/** What each case's plots span: [low, high] of density, velocity and pressure. */
const RANGES = {
  sod: { density: [0, 1.2], velocity: [-0.2, 1.2], pressure: [0, 1.2] },
  parting: { density: [0, 1.2], velocity: [-2.5, 2.5], pressure: [0, 0.5] },
  strong: { density: [0, 7], velocity: [-2, 23], pressure: [0, 1100] },
  wave: { density: [0.6, 1.4], velocity: [0, 2], pressure: [0, 2] },
};

startLab({
  shapes: CASES,
  drawable: false,
  defaults: { ...DEFAULTS, speed: 0.1 },
  selects: {
    initial: Object.entries(CASES).map(([key, { label }]) => [key, label]),
    scheme: [['hllc', 'HLLC, limited slopes'], ['hll', 'HLL, limited slopes'], ['first-order', 'HLL, first order']],
  },
  create: (config) => simulate(problem, config),
  limits: ({ initial }) => ({ low: RANGES[initial].density[0], high: RANGES[initial].density[1] }),
  describe({ stable, blownUp }) {
    const warn = !stable || blownUp;
    if (blownUp) return { warn, text: 'Blown up. Keep C at 1 or below, then Reset.' };
    if (!stable) return { warn, text: 'Unstable: C is above 1.' };
    return { warn, text: 'Stable.' };
  },
  readouts(run) {
    const { mass, energy } = run.measure();
    const show = (x) => (run.blownUp ? '-' : x.toPrecision(4));
    const error = run.blownUp ? '-' : densityError(run.u, run.reference()).toExponential(2);
    return { time: run.time.toFixed(4), steps: run.steps, dt: run.dt.toPrecision(3), mass: show(mass), energy: show(energy), error };
  },
  frame(run) {
    const [start, u, reference] = [run.start, run.u, run.reference()].map((state) => run.problem.fields(state));
    for (const name of ['velocity', 'pressure']) {
      const [low, high] = RANGES[run.config.initial][name];
      drawProfile(document.getElementById(name), { start: start[name], u: u[name], reference: reference[name], length: 1, low, high });
    }
  },
  measure: (config) => study(stableConfig(problem, config, 400, 'courant', DEFAULTS.courant)),
});
