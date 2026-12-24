// The Stefan problem on n cells, started part way through Neumann's solution,
// since at time 0 the front moves infinitely fast.

import { eachGrid } from '../progress.mjs';
import { explicitStep, frontOf, implicitStep, temperature, trackingStep } from './solver.mjs';
import { neumann } from './exact.mjs';
import { maxError } from '../measure.mjs';
import { simulate } from '../problem.mjs';

export const DEFAULTS = { length: 1, initial: 'melting', scheme: 'tracking', stefan: 1, cells: 64, step: 1 };

/** Melting or freezing, and how far from the melting point the other phase starts. */
export const CASES = {
  melting: { label: 'Melting ice at its melting point', sign: 1, cold: 0 },
  colder: { label: 'Melting colder ice', sign: 1, cold: 0.5 },
  freezing: { label: 'Freezing water', sign: -1, cold: 0.25 },
};

/** Where the front is at the start, and where the run ends, short of the far wall. */
export const START = 0.1;
export const STOP = 0.95;

export function problem(config, n = DEFAULTS.cells) {
  const c = { ...DEFAULTS, ...config };
  const { initial, scheme, stefan } = c;
  const { sign, cold } = CASES[initial];
  const exact = neumann({ stefan, cold });
  const latent = 1 / stefan;
  const t0 = (START / (2 * exact.lambda)) ** 2;
  const dx = 1 / n;
  const xs = Array.from({ length: n + 1 }, (_, i) => i * dx);
  const end = (STOP / (2 * exact.lambda)) ** 2 - t0;
  // Everything below is for melting; freezing is its mirror image.
  const at = (x, t) => exact.temperature(x, t0 + Math.min(t, end));
  const exactFront = (t) => exact.front(t0 + Math.min(t, end));
  const tracking = scheme === 'tracking';
  const dt = c.step * (scheme === 'enthalpy' ? 0.4 * dx * dx : tracking ? 0.05 * dx * latent : 0.1 * dx * latent);

  /** The exact answer as each scheme holds its own. */
  const state = (t) => {
    const s = exactFront(t);
    if (tracking) {
      return Float64Array.of(s, ...xs.map((xi) => at(xi * s, t)), ...xs.map((eta) => at(s + eta * (1 - s), t)));
    }
    // A node holds the heat of the cell round it, part of which may have melted.
    return Float64Array.from(xs, (x) => at(x, t) + latent * Math.min(Math.max((s - x) / dx + 0.5, 0), 1));
  };
  /** The temperature at the nodes, and the front, from either kind of state. */
  const view = (u) => {
    if (!tracking) return Float64Array.from(u, (H) => sign * temperature(H, latent));
    const s = u[0];
    const along = (values, from, p) => {
      const i = Math.min(Math.floor(p * n), n - 1);
      return values[from + i] + (values[from + i + 1] - values[from + i]) * (p * n - i);
    };
    return Float64Array.from(xs, (x) => sign * (x <= s ? along(u, 1, x / s) : along(u, n + 2, (x - s) / (1 - s))));
  };
  const front = (u) => (tracking ? u[0] : frontOf(u, latent));
  const ends = (t) => (tracking ? [1, at(1, t)] : [1 + latent, at(1, t)]);

  const stepper = (h) => {
    const next = tracking ? trackingStep(n, stefan, h, ends) : (scheme === 'enthalpy' ? explicitStep : implicitStep)(n, latent, h, ends);
    let t = 0;
    // Once the run is over the state stays as it is.
    return (u) => {
      if (t >= end - 1e-12) return u;
      t += h;
      return next(u);
    };
  };

  return {
    dx,
    dt,
    start: state(0),
    stable: scheme !== 'enthalpy' || dt <= 0.5 * dx * dx,
    stepper,
    reference: state,
    view,
    front,
    exactFront,
    end,
  };
}

/** A run whose error is in the temperature, and which knows where its front is. */
export function simulation(config) {
  const run = simulate(problem, config);
  const { view, front, exactFront, end } = run.problem;
  run.measure = () => ({
    error: maxError(view(run.u), view(run.reference())),
    front: front(run.u),
    exact: exactFront(run.time),
  });
  run.over = () => run.time >= end;
  // The water, shaded behind the line.
  Object.defineProperty(run, 'band', { get: () => [0, front(run.u)] });
  return run;
}

// ANCHOR: study
/** The error in the front when it should have reached 0.6, on finer and finer grids. */
export function study(config, grids = [16, 32, 64, 128]) {
  const { stefan, initial } = { ...DEFAULTS, ...config };
  const { lambda } = neumann({ stefan, cold: CASES[initial].cold });
  const time = (0.6 ** 2 - START ** 2) / (4 * lambda * lambda);
  return eachGrid(grids, (n) => {
    const p = problem(config, n);
    const steps = Math.ceil(time / p.dt);
    const next = p.stepper(time / steps);
    let u = p.start;
    for (let i = 0; i < steps; i++) u = next(u);
    return { n, dx: p.dx, steps, error: Math.abs(p.front(u) - p.exactFront(time)) };
  });
}
// ANCHOR_END: study
