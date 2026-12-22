// What the geodesics lab adds to the shared page.

import { startLab } from '../app.mjs';
import { simulate } from '../problem.mjs';
import { CRITICAL } from './exact.mjs';
import { CASES, DEFAULTS, problem, study } from './problem.mjs';

startLab({
  drawable: false,
  shapes: CASES,
  defaults: { ...DEFAULTS, speed: 100 },
  selects: {
    initial: Object.entries(CASES).map(([key, { label }]) => [key, label]),
    scheme: [['leapfrog', 'Leapfrog'], ['rk4', 'Runge-Kutta, fourth order'], ['euler', 'Explicit Euler']],
  },
  create: (config) => simulate(problem, config),
  limits: () => ({ low: 0, high: 1 }),
  describe(run) {
    const { config } = run;
    // Each case has its one setting.
    for (const label of document.querySelectorAll('[data-case]')) label.hidden = label.dataset.case !== config.initial;
    if (run.measure().captured) return { warn: true, text: 'Fell through the horizon: nothing comes back from there.' };
    if (config.scheme === 'euler') return { warn: true, text: 'Explicit Euler does not keep the energy: the path drifts off.' };
    if (config.initial === 'light' && config.impact < CRITICAL) return { warn: false, text: 'Aimed inside 5.196 M: this light will be caught.' };
    if (config.initial === 'circle' && config.radius < 6) return { warn: false, text: 'Inside 6 M no circle is stable: the smallest nudge grows.' };
    return { warn: false, text: 'Solid: computed. Dashed: a far finer computation. Grey: what Newton would say.' };
  },
  readouts(run) {
    const { error, r, far, drift, captured, advance, bending } = run.measure();
    const { known } = run.problem;
    const { initial } = run.config;
    let turned = '-';
    if (initial === 'precess') {
      const exact = (known.angle - 2 * Math.PI).toFixed(4);
      turned = `${advance === undefined ? 'after one orbit' : advance.toFixed(4)} (exact ${exact})`;
    }
    if (initial === 'light' && known) turned = `${bending === undefined ? 'on the way out' : bending.toFixed(4)} (exact ${known.bending.toFixed(4)})`;
    return {
      time: run.time.toFixed(1),
      steps: run.steps,
      radius: r.toFixed(3),
      far: captured ? '-' : far.toFixed(1),
      turned,
      drift: drift.toExponential(1),
      error: error.toExponential(2),
    };
  },
  measure: (config) => study(config),
});
