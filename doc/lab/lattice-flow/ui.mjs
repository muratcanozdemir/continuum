// What the lattice Boltzmann lab adds to the shared page.

import { startLab } from '../app.mjs';
import { CASES, COLLISIONS, DEFAULTS, race, study } from './problem.mjs';

const VORTICITY = { cylinder: 15, cavity: 5, vortex: 2 };
const SPEED = { cylinder: 2, cavity: 1, vortex: 1 };

startLab({
  plane: true,
  drawable: false,
  shapes: CASES,
  defaults: { ...DEFAULTS, speed: 0.5 },
  selects: {
    initial: Object.entries(CASES).map(([key, { label }]) => [key, label]),
    collision: Object.entries(COLLISIONS).map(([key, { label }]) => [key, label]),
    show: [['speed', 'Speed'], ['vorticity', 'Vorticity']],
  },
  create(config) {
    const run = race(config);
    // The pictures take the shape of the domain, before anything is drawn.
    for (const id of ['profile', 'rod']) document.getElementById(id).style.aspectRatio = `${run.flow.nx} / ${run.flow.ny}`;
    return run;
  },
  limits: ({ initial, show }) =>
    show === 'speed' ? { low: 0, high: SPEED[initial] } : { low: -VORTICITY[initial], high: VORTICITY[initial] },
  describe(run) {
    const { config, blownUp, tau } = run;
    const time = `Collision time ${tau.toFixed(3)}.`;
    if (blownUp) return { warn: true, text: `${time} Blown up: try the regularised collision, more cells or a lower Reynolds number.` };
    if (config.initial === 'cylinder') return { warn: false, text: `${time} Eddies are shed above a Reynolds number of about 50.` };
    if (config.initial === 'cavity') return { warn: false, text: `${time} The published centre velocity is shown, for 100, 400 and 1000.` };
    return { warn: false, text: `${time} Compared with the exact solution.` };
  },
  readouts(run) {
    const measured = run.measure();
    const { initial } = run.config;
    const show = (x, digits = 3) => (run.blownUp || x === undefined ? '-' : x.toPrecision(digits));
    const pair = (a, b) => `${show(a)} / ${show(b)}`;
    return {
      time: run.time.toFixed(2),
      steps: run.steps,
      difference: run.blownUp ? '-' : measured.difference.toExponential(2),
      density: show(measured.density, 2),
      strouhal: initial === 'cylinder' ? pair(measured.strouhal, measured.otherStrouhal) : '-',
      centre: initial === 'cavity' ? `${pair(measured.centre, measured.otherCentre)}${run.ghia ? ` (published ${run.ghia})` : ''}` : '-',
    };
  },
  measure: (config) => study(config),
});
