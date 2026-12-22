// What the elasticity lab adds to the shared page.

import { startLab } from '../app.mjs';
import { simulate } from '../problem.mjs';
import { CASES, DEFAULTS, problem, study } from './problem.mjs';

startLab({
  plane: true,
  drawable: false,
  shapes: CASES,
  defaults: { ...DEFAULTS, speed: 0.5 },
  selects: {
    initial: Object.entries(CASES).map(([key, { label }]) => [key, label]),
    scheme: [['selective', 'Selective integration'], ['full', 'Full integration']],
    show: [['stress', 'Shearing stress'], ['volume', 'Change of volume'], ['rotation', 'Rotation']],
  },
  create(config) {
    // A beam that is solved runs in iterations, far more of them a second.
    const still = CASES[config.initial].still;
    const run = simulate(problem, config);
    const [left, right, bottom, top] = run.mesh(run.start).box;
    for (const id of ['profile', 'rod']) document.getElementById(id).style.aspectRatio = `${right - left} / ${top - bottom}`;
    document.getElementById('unit').textContent = still ? 'Iterations' : 'Steps';
    return run;
  },
  // The colours span the exact answer, or the start of a motion.
  limits(config, run) {
    const values = run.view(run.problem.stationary ? run.reference() : run.start);
    const top = Math.max(0.01, values.reduce((a, v) => Math.max(a, Math.abs(v)), 0) * (config.initial === 'tap' ? 0.35 : 1));
    return { low: config.show === 'stress' ? 0 : -top, high: top };
  },
  describe({ config, stable, blownUp }) {
    const warn = !stable || blownUp;
    if (blownUp) return { warn, text: 'Blown up. Lower the Courant number, then Reset.' };
    if (!stable) return { warn, text: 'Unstable: the step is too long for the fastest wave.' };
    if (CASES[config.initial].still) return { warn, text: 'At rest under its load: press Play to solve.' };
    return { warn, text: 'Stable.' };
  },
  readouts(run) {
    const { tip, residual, error } = run.measure();
    const still = run.problem.stationary;
    const show = (x, f) => (run.blownUp || x === undefined ? '-' : f(x));
    const theory = run.config.initial === 'beam' ? ` (beam theory ${(-run.reference().at(-1)).toFixed(4)})` : '';
    return {
      time: still ? '-' : run.time.toFixed(3),
      steps: run.steps,
      tip: run.config.initial === 'beam' ? `${tip.toFixed(4)}${theory}` : '-',
      residual: show(residual, (x) => x.toExponential(1)),
      // The beam's theory is only nearly right.
      error: run.config.initial === 'beam' ? '-' : show(error, (x) => x.toExponential(2)),
    };
  },
  measure: (config) => study(config),
});
