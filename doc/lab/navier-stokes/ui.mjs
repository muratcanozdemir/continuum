// What the Navier-Stokes lab adds to the shared page.

import { startLab } from '../app.mjs';
import { simulate } from '../problem.mjs';
import { CASES, DEFAULTS, problem, study, velocityError } from './problem.mjs';

const VORTICITY = { cylinder: 15, cavity: 5, vortex: 2 };
const SPEED = { cylinder: 2, cavity: 1, vortex: 1 };

startLab({
  plane: true,
  drawable: false,
  shapes: CASES,
  defaults: { ...DEFAULTS, speed: 0.5 },
  selects: {
    initial: Object.entries(CASES).map(([key, { label }]) => [key, label]),
    show: [['speed', 'Speed'], ['vorticity', 'Vorticity']],
  },
  create(config) {
    const run = simulate(problem, config);
    // The pictures take the shape of the domain, before anything is drawn.
    const { nx, ny } = run.problem.flow;
    for (const id of ['profile', 'rod']) document.getElementById(id).style.aspectRatio = `${nx} / ${ny}`;
    return run;
  },
  limits: ({ initial, show }) =>
    show === 'speed' ? { low: 0, high: SPEED[initial] } : { low: -VORTICITY[initial], high: VORTICITY[initial] },
  describe({ config, blownUp }) {
    if (blownUp) return { warn: true, text: 'Blown up.' };
    if (config.reynolds === 0) {
      return { warn: true, text: 'No viscosity asked for, yet a wake forms: the grid has some of its own.' };
    }
    if (config.initial === 'cylinder') return { warn: false, text: 'Eddies are shed above a Reynolds number of about 50.' };
    if (config.initial === 'cavity') return { warn: false, text: 'The published centre velocity is shown beside yours, for 100, 400 and 1000.' };
    return { warn: false, text: 'Compared with the exact solution.' };
  },
  readouts(run) {
    const measured = run.measure();
    const { initial } = run.config;
    const show = (x) => (run.blownUp || x === undefined ? '-' : x.toPrecision(3));
    const { ghia } = run.problem;
    return {
      time: run.time.toFixed(2),
      steps: run.steps,
      divergence: show(measured.divergence),
      probe: show(measured.probe),
      centre: initial === 'cavity' && ghia ? `${show(measured.centre)} (published ${ghia})` : show(measured.centre),
      error: initial === 'vortex' ? velocityError(run.problem.flow, run.u, run.reference()).toExponential(2) : '-',
    };
  },
  measure: (config) => study(config),
});
