// The cases as problems for problem.mjs.

import { eachGrid } from '../progress.mjs';
import { divergence, energy, magnetic, size, split, step } from './solver.mjs';
import { PULSE, atGlass, cavityMode } from './exact.mjs';
import { modes } from '../modes2d.mjs';
import { samplePlane } from '../plane.mjs';

export const DEFAULTS = { initial: 'glass', length: 1, index: 2, cells: 128, courant: 0.6 };

const bump = (x, y) => Math.exp(-((x - 0.3) ** 2 + (y - 0.5) ** 2) / 0.004);

export const CASES = {
  mode: { label: 'A mode of the box', start: (x, y) => cavityMode(2, 3)(x, y, 0) },
  pulse: { label: 'A pulse let go in the box', start: bump },
  glass: { label: 'A flat pulse meeting glass', periodic: true, glass: (x) => x > 0.5, start: PULSE },
  slits: {
    label: 'Two slits in a metal screen',
    start: bump,
    metal: (x, y) => Math.abs(x - 0.5) < 1e-9 && Math.abs(Math.abs(y - 0.5) - 0.12) > 0.04,
  },
  lens: { label: 'A round lens', glass: (x, y) => Math.hypot(x - 0.6, y - 0.5) < 0.2, start: bump },
};

function gridFor(c, n) {
  const { glass = () => false, metal = () => false, periodic = false } = CASES[c.initial];
  // A node on the face of the glass takes the mean of the two sides.
  const eps = samplePlane((x, y) => {
    const h = 0.25 / n;
    const inside = [glass(x - h, y - h), glass(x + h, y - h), glass(x - h, y + h), glass(x + h, y + h)].filter(Boolean).length;
    return 1 + (inside / 4) * (c.index ** 2 - 1);
  }, n);
  return { n, periodic, eps, metal: samplePlane(metal, n) };
}

function starting(c, grid, dt) {
  const { n } = grid;
  const state = new Float64Array(size(n));
  const [ez, hx, hy] = split(n, state);
  const { start, periodic } = CASES[c.initial];
  for (let j = 0; j <= n; j++) {
    for (let i = 0; i <= n; i++) {
      const inside = i > 0 && i < n && (periodic || (j > 0 && j < n)) && !grid.metal[j * (n + 1) + i];
      ez[j * (n + 1) + i] = inside ? start(i / n, j / n) : 0;
    }
  }
  if (c.initial === 'glass') {
    // A wave going right has Hy = -Ez, here half a step before the start.
    for (let j = 0; j <= n; j++) for (let i = 0; i < n; i++) hy[j * n + i] = -PULSE((i + 0.5) / n + dt / 2);
  } else {
    // At rest: H half a step back is minus H half a step on.
    magnetic(n, ez, hx, hy, (-dt * n) / 2);
  }
  return state;
}

/** Ez run forward on a grid as later times are asked. */
function follow(c, grid, state, dt) {
  let now = 0;
  return (t) => {
    const count = Math.round((t - now) / dt);
    for (let i = 0; i < count; i++) state = step(grid, state, dt * grid.n);
    now = t;
    return split(grid.n, state)[0];
  };
}

export function problem(config, n = DEFAULTS.cells) {
  const c = { ...DEFAULTS, ...config };
  const { initial, courant } = c;
  const grid = gridFor(c, n);
  const dt = courant / n;
  const start = starting(c, grid, dt);

  // Ez alone at time t: by formula where there is one, or else on a finer grid.
  let reference;
  if (initial === 'mode') {
    const exact = cavityMode(2, 3);
    reference = (t) => samplePlane((x, y) => exact(x, y, t), n);
  } else if (initial === 'pulse') {
    const sum = modes(bump);
    reference = (t) => sum(n, (lambda) => Math.cos(Math.sqrt(lambda) * t));
  } else {
    let fine = null;
    const finer = (t) => {
      const m = 2 * n;
      fine ??= follow(c, gridFor(c, m), starting(c, gridFor(c, m), dt / 2), dt / 2);
      const u = fine(t);
      return samplePlane(() => 0, n).map((_, k) => u[2 * Math.floor(k / (n + 1)) * (m + 1) + 2 * (k % (n + 1))]);
    };
    const exact = atGlass(c.index);
    // The formula holds until the reflections come back. The finer grid is run
    // from the start all the same: caught up in one go it would stop the page.
    const early = (t) => {
      const beside = finer(t);
      return t <= 0.6 ? samplePlane((x) => (x > 0 && x < 1 ? exact(x, t) : 0), n) : beside;
    };
    reference = initial === 'glass' ? early : finer;
  }

  return {
    dx: 1 / n,
    dt,
    start,
    stable: courant <= Math.SQRT1_2 + 1e-9,
    stepper: (h) => (state) => step(grid, state, h * n),
    // The rest of the state is not compared: it is kept as it is.
    reference: (t) => {
      const whole = new Float64Array(start.length);
      whole.set(reference(t));
      return whole;
    },
    // Metal is drawn dark, and so is the face of the glass, where eps is between.
    view: (state) => split(n, state)[0].map((v, k) => (grid.metal[k] || (grid.eps[k] > 1 && grid.eps[k] < c.index ** 2) ? NaN : v)),
    grid,
    measures: (state) => ({ energy: energy(grid, state, dt * n), divergence: divergence(n, state) }),
  };
}

/** The largest error in Ez alone. */
export function electricError(n, state, exact) {
  let error = 0;
  for (let c = 0; c < (n + 1) ** 2; c++) error = Math.max(error, Math.abs(state[c] - exact[c]));
  return error;
}

export function study(config, time = 0.5, grids = [32, 64, 128]) {
  return eachGrid(grids, (n) => {
    const p = problem(config, n);
    const steps = Math.ceil(time / p.dt - 1e-9);
    const next = p.stepper(time / steps);
    // The half step behind must match the step that is taken.
    let state = problem({ ...config, courant: (time / steps) * n }, n).start;
    for (let i = 0; i < steps; i++) state = next(state);
    return { n, dx: p.dx, steps, error: electricError(n, state, p.reference(time)) };
  });
}
