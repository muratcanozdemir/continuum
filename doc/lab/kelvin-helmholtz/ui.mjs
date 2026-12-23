// What the Kelvin-Helmholtz lab adds to the shared page: how fast the first
// ripple grows, beside how fast theory says it should.

import { startLab } from '../app.mjs';
import { simulate, stableConfig } from '../problem.mjs';
import { drawProfile } from '../plot.mjs';
import { MICHALKE } from './exact.mjs';
import { CASES } from './initial.mjs';
import { DEFAULTS, WIDTH, amplitude, problem, study } from './problem.mjs';

const EVERY = 0.1; // time between samples of the ripple's size
const SPAN = 6; // the time the growth plot covers
const [FROM, TO] = [1.5, 3.5]; // where the growth is that of one small wave

/** A run that notes the size of its first ripple as it goes. */
function watched(run, n) {
  const sizes = new Float64Array(Math.round(SPAN / EVERY) + 1).fill(NaN);
  const note = (i) => (sizes[i] = Math.log10(amplitude(run.u, n)));
  note(0);
  const advance = run.advance;
  let next = 1;
  run.advance = (count = 1) => {
    for (let i = 0; i < count && !run.blownUp; i++) {
      advance(1);
      while (next < sizes.length && run.time >= next * EVERY - 1e-9) note(next++);
    }
  };
  return Object.assign(run, { sizes });
}

const theory = (speed0) => (MICHALKE.rate * speed0) / WIDTH;

/** The growth rate measured so far, between the two times. */
function measured(run) {
  const first = Math.round(FROM / EVERY);
  const last = Math.round(Math.min(run.time, TO) / EVERY);
  if (last <= first) return null;
  return ((run.sizes[last] - run.sizes[first]) * Math.LN10) / ((last - first) * EVERY);
}

startLab({
  shapes: CASES,
  drawable: false,
  plane: true,
  defaults: { ...DEFAULTS, speed: 1 },
  selects: {
    initial: Object.entries(CASES).map(([key, { label }]) => [key, label]),
    scheme: [['hllc', 'HLLC, limited slopes'], ['hll', 'HLL, limited slopes'], ['first-order', 'HLL, first order']],
  },
  create: (config) => watched(simulate(problem, config), config.cells),
  limits: ({ initial }) => (CASES[initial].smooth ? { low: 0.8, high: 1.2 } : { low: 0, high: 1 }),
  describe({ stable, blownUp }) {
    const warn = !stable || blownUp;
    if (blownUp) return { warn, text: 'Blown up. Keep C at 1 or below, then Reset.' };
    if (!stable) return { warn, text: 'Unstable: C is above 1.' };
    return { warn, text: 'Stable.' };
  },
  readouts(run) {
    const { initial, cells, speed0 } = run.config;
    const show = (x, digits = 4) => (run.blownUp || x === null ? '-' : x.toPrecision(digits));
    let [mass, dye] = [0, 0];
    for (let c = 0; c < cells * cells; c++) {
      mass += run.u[c] / cells ** 2;
      dye += run.u[4 * cells * cells + c] / cells ** 2;
    }
    let error = null;
    if (CASES[initial].smooth) {
      const exact = run.reference();
      error = 0;
      for (let c = 0; c < cells * cells; c++) error += Math.abs(run.u[c] - exact[c]) / cells ** 2;
    }
    const one = initial === 'one';
    return {
      time: run.time.toFixed(3),
      steps: run.steps,
      dt: run.dt.toPrecision(3),
      mass: show(mass),
      dye: show(dye),
      rate: show(one ? measured(run) : null, 3),
      theory: show(one ? theory(speed0) : null, 3),
      error: run.blownUp || error === null ? '-' : error.toExponential(2),
    };
  },
  frame(run) {
    const { initial, speed0 } = run.config;
    document.getElementById('below').textContent = CASES[initial].smooth ? 'Below: the exact density.' : 'Below: the start.';
    const panel = document.getElementById('growth-panel');
    panel.hidden = initial !== 'one';
    if (panel.hidden) return;
    const at = Math.round(FROM / EVERY);
    const line = run.sizes.map((_, i) => run.sizes[at] + (theory(speed0) * (i - at) * EVERY) / Math.LN10);
    drawProfile(document.getElementById('growth'), { start: line.map(() => NaN), u: run.sizes, reference: line, length: SPAN, low: -3.5, high: -0.5 });
  },
  measure: (config) => study(stableConfig(problem, config, 64, 'courant', DEFAULTS.courant)),
});
