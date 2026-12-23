// What the American options lab adds to the shared page.

import { startLab } from '../app.mjs';
import { converge, simulate, stableConfig } from '../problem.mjs';
import { drawProfile } from '../plot.mjs';
import { CASES, DEFAULTS, boundaryHistory, problem } from './problem.mjs';
import { boundaryAtExpiry, perpetual } from './exact.mjs';

const LAST = 2; // years of time left in the drawing of the exercise price

/** What a run knows beyond the shared ones: where to exercise, shaded behind the line. */
function simulation(config) {
  const run = simulate(problem, config);
  const boundary = () => run.problem.boundary(run.u);
  Object.defineProperty(run, 'band', {
    get() {
      const at = boundary() / run.config.length;
      if (!(at <= 1)) return undefined;
      return run.config.initial === 'call' ? [at, 1] : [0, at];
    },
  });
  return run;
}

function describe({ config, stable, blownUp }) {
  const { initial, scheme, sigma, rate, dividend } = config;
  if (blownUp) return { warn: true, text: 'Blown up. Take a smaller step or another scheme, then Reset.' };
  if (!stable) return { warn: true, text: 'Unstable: the step is too large for the explicit scheme.' };
  if (initial === 'butterfly' && scheme.startsWith('brennan')) {
    return { warn: true, text: 'Stable, but wrong: Brennan-Schwartz needs exercise at one end of the prices. Try projected SOR.' };
  }
  if (initial === 'butterfly' && scheme === 'raise') {
    return { warn: true, text: 'Stable, but poor: raising after the solve converges slowly here. Try projected SOR.' };
  }
  if (sigma >= 0.5) return { warn: true, text: 'Stable, but so volatile a share needs a longer grid: the value given at the top end is too low.' };
  if (initial === 'call' && dividend === 0) return { warn: false, text: 'Stable. With no dividend a call is never exercised early: this is the European call.' };
  if (initial === 'put' && rate === 0) return { warn: false, text: 'Stable. With no interest a put is never exercised early: this is the European put.' };
  return { warn: false, text: 'Stable. The shaded prices are those at which to exercise.' };
}

/** The exercise price against the time left, from the grid and from the tree. */
function drawHistory({ config }) {
  const history = boundaryHistory(config, LAST);
  const canvas = document.getElementById('history');
  const note = document.getElementById('history-note');
  canvas.hidden = history === null;
  if (history === null) {
    note.textContent = config.initial === 'butterfly' ? 'A butterfly has no single exercise price.' : 'It never pays to exercise early.';
    return;
  }
  const limit = perpetual(config.initial, config).boundary;
  const start = boundaryAtExpiry(config.initial, config);
  const high = config.initial === 'call' ? config.length : 1.1;
  note.textContent = `At expiry ${start.toFixed(3)}; for an option that never expires ${limit.toFixed(3)}.`;
  drawProfile(canvas, {
    start: history.tree.map(() => limit),
    u: history.grid,
    reference: history.tree,
    length: LAST,
    low: 0,
    high,
  });
}

startLab({
  shapes: CASES,
  drawable: false,
  defaults: { ...DEFAULTS, rod: DEFAULTS.length, speed: 0.5 },
  selects: {
    initial: Object.entries(CASES).map(([key, { label }]) => [key, label]),
    scheme: [
      ['brennan-schwartz', 'Brennan-Schwartz'],
      ['brennan-schwartz-implicit', 'Brennan-Schwartz, implicit'],
      ['psor', 'Projected SOR'],
      ['raise', 'Solve, then raise'],
      ['explicit', 'Explicit'],
    ],
  },
  create: simulation,
  limits: (config, run) => ({ low: -0.15, high: Math.max(0.6, ...run.start.map((v) => v * 1.1)) }),
  describe,
  readouts(run) {
    const { atStrike, sweeps, error } = run.measure();
    const at = run.problem.boundary(run.u);
    const shown = (x, text) => (run.blownUp ? '-' : text(x));
    return {
      time: run.time.toFixed(3),
      steps: run.steps,
      dt: run.dt.toPrecision(3),
      atStrike: shown(atStrike, (x) => x.toPrecision(4)),
      boundary: run.steps === 0 || Number.isNaN(at) ? '-' : shown(at, (x) => x.toFixed(3)),
      sweeps: run.config.scheme === 'psor' ? sweeps : '-',
      error: shown(error, (x) => x.toExponential(2)),
    };
  },
  redraw: drawHistory,
  measure: (config) => converge(problem, stableConfig(problem, config, 320, 'step', DEFAULTS.step), 1, [40, 80, 160, 320]),
});
