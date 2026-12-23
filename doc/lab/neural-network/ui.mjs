// What the network lab adds to the shared page: what each method has cost, the
// network's error over all x and t, and its loss as it trains.

import { startLab } from '../app.mjs';
import { drawField, drawProfile } from '../plot.mjs';
import { CASES } from './initial.mjs';
import { DEFAULTS, errorField, grounds, loss, simulation, study } from './problem.mjs';

const EVERY = 50; // iterations between samples of the loss
const SAMPLES = 200;

/** A run that times its training and remembers its loss, beside the classical answer. */
function watched(config) {
  const run = simulation(config);
  const began = performance.now();
  const ground = grounds(config);
  const classicalTime = performance.now() - began;
  const losses = new Float64Array(SAMPLES + 1).fill(NaN);
  const note = (i) => (losses[i] = Math.log10(loss(run.u, run.problem.net).loss));
  note(0);
  let spent = 0;
  const advance = run.advance;
  run.advance = (count = 1) => {
    const from = performance.now();
    for (let i = 0; i < count && !run.blownUp; i++) {
      advance(1);
      if (run.steps % EVERY === 0 && run.steps / EVERY <= SAMPLES) note(run.steps / EVERY);
    }
    spent += (performance.now() - from) / 1000;
  };
  return Object.assign(run, { start: ground.line, classicalError: ground.error, classicalTime, losses, spent: () => spent });
}

startLab({
  shapes: CASES,
  drawable: false,
  defaults: { ...DEFAULTS, speed: 300 },
  selects: {
    initial: Object.entries(CASES).map(([key, { label }]) => [key, label]),
    scheme: [['built-in', 'Conditions built into the network'], ['penalty', 'Conditions as penalties in the loss']],
  },
  create: watched,
  limits: () => ({ low: -1.2, high: 1.2 }),
  describe({ blownUp }) {
    if (blownUp) return { warn: true, text: 'Training has run away. Take a smaller learning rate, then Reset.' };
    return { warn: false, text: 'Crank-Nicolson has its answer. Press Play to train the network.' };
  },
  readouts(run) {
    const worst = Math.max(...errorField(run.u, run.problem.net).map(Math.abs));
    return {
      steps: run.steps,
      error: run.blownUp ? '-' : worst.toExponential(2),
      weights: run.u.length,
      spent: `${run.spent().toFixed(1)} s`,
      'classical-error': run.classicalError.toExponential(2),
      unknowns: run.config.cells - 1,
      'classical-time': `${run.classicalTime.toFixed(1)} ms`,
    };
  },
  frame(run) {
    const errors = errorField(run.u, run.problem.net);
    const worst = Math.max(...errors.map(Math.abs)) || 1;
    drawField(document.getElementById('errors'), errors, -worst, worst);
    const blank = run.losses.map(() => NaN);
    drawProfile(document.getElementById('losses'), { start: blank, u: run.losses, reference: blank, length: EVERY * SAMPLES, low: -7, high: 3 });
  },
  measure: (config) => study(config),
});
