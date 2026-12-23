// What the Stefan lab adds to the shared page.

import { startLab } from '../app.mjs';
import { CASES, DEFAULTS, simulation, study } from './problem.mjs';

const OVER = 'Stable. The front has nearly reached the far wall: the run is over.';

startLab({
  shapes: CASES,
  drawable: false,
  defaults: { ...DEFAULTS, speed: 0.1 },
  selects: {
    initial: Object.entries(CASES).map(([key, { label }]) => [key, label]),
    scheme: [['tracking', 'Front tracking'], ['enthalpy-implicit', 'Enthalpy, implicit'], ['enthalpy', 'Enthalpy, explicit']],
  },
  create: simulation,
  limits({ initial }) {
    const { sign, cold } = CASES[initial];
    return sign > 0 ? { low: -Math.max(cold, 0.1), high: 1 } : { low: -1, high: Math.max(cold, 0.1) };
  },
  describe(run) {
    const { stable, blownUp } = run;
    const warn = !stable || blownUp;
    if (blownUp) return { warn, text: 'Blown up. Take a shorter step, then Reset.' };
    if (!stable) return { warn, text: 'Unstable: the explicit step is too long.' };
    return { warn, text: run.over() ? OVER : 'Stable.' };
  },
  // The end comes while the run is playing, between two looks at the status.
  frame(run) {
    if (run.over() && run.stable && !run.blownUp) document.getElementById('status').textContent = OVER;
  },
  measure: (config) => study(config),
});
