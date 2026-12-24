// Two ways to the same answer: a network trained to satisfy the heat equation,
// and Crank-Nicolson on a grid. A run's state is the network's weights and a
// step is one step of training.

import { eachGrid } from '../progress.mjs';
import { adam, backward, forward, initial, random, size } from './network.mjs';
import { ALPHA, temperature } from './exact.mjs';
import { CASES } from './initial.mjs';
import { step as theta } from '../heat/solver.mjs';
import { maxError } from '../measure.mjs';
import { simulate } from '../problem.mjs';

export const DEFAULTS = { initial: 'two', scheme: 'built-in', width: 16, rate: 0.01, cells: 32 };

/** The time whose profile is drawn, and the nodes it is drawn on. */
export const SHOWN = 0.5;
const NODES = 100;
const POINTS = 128;
const SIDE = 40;

// ANCHOR: points
/** Where the equation is asked to hold: spread evenly, without a grid's rows (Halton). */
export function points(count) {
  const digits = (i, base) => {
    let [f, out] = [1, 0];
    for (; i > 0; i = Math.floor(i / base)) out += (f /= base) * (i % base);
    return out;
  };
  return Array.from({ length: count }, (_, i) => [digits(i + 1, 2), digits(i + 1, 3)]);
}
// ANCHOR_END: points

// ANCHOR: ansatz
/**
 * With the conditions built in, u = g(x) + t B(x) N(x, t) with B = 4x(1 - x):
 * the start and the ends hold whatever the network says, and only the equation
 * is left to learn. Returns u, and u_t - alpha u_xx written as
 * constant + c . (N, N_x, N_xx, N_t).
 */
export function builtIn(modes, x, t, N) {
  let [g, gxx] = [0, 0];
  for (const [m, a] of modes) {
    g += a * Math.sin(m * Math.PI * x);
    gxx -= a * (m * Math.PI) ** 2 * Math.sin(m * Math.PI * x);
  }
  const [B, Bx, Bxx] = [4 * x * (1 - x), 4 - 8 * x, -8];
  const c = [B - ALPHA * t * Bxx, -2 * ALPHA * t * Bx, -ALPHA * t * B, t * B];
  const residual = c.reduce((sum, k, i) => sum + k * N[i], -ALPHA * gxx);
  return { u: g + t * B * N[0], residual, c };
}
// ANCHOR_END: ansatz

// ANCHOR: loss
/**
 * The mean square of what the equation lacks at the points. With penalties
 * instead, u is the network itself and the start and ends are asked for too.
 * Returns the loss and its slope in every weight.
 */
export function loss(weights, { width, modes, scheme, at }) {
  const slope = new Float64Array(weights.length);
  let total = 0;
  const demand = (x, t, weight, lacking) => {
    const pass = forward(weights, width, x, t);
    const [error, c] = lacking(pass.value);
    total += weight * error * error;
    backward(weights, pass, c.map((k) => 2 * weight * error * k), slope);
  };
  for (const [x, t] of at) {
    demand(x, t, 1 / at.length, (N) => {
      if (scheme === 'penalty') return [N[3] - ALPHA * N[2], [0, 0, -ALPHA, 1]];
      const { residual, c } = builtIn(modes, x, t, N);
      return [residual, c];
    });
  }
  if (scheme === 'penalty') {
    const share = 10 / (at.length / 4);
    for (const [p] of at.slice(0, at.length / 4)) {
      demand(p, 0, share, (N) => [N[0] - temperature(modes, p, 0), [1, 0, 0, 0]]);
      demand(0, p, share, (N) => [N[0], [1, 0, 0, 0]]);
      demand(1, p, share, (N) => [N[0], [1, 0, 0, 0]]);
    }
  }
  return { loss: total, slope };
}
// ANCHOR_END: loss

/** The network's u at (x, t). */
export function predict(weights, { width, modes, scheme }, x, t) {
  const { value } = forward(weights, width, x, t);
  return scheme === 'penalty' ? value[0] : builtIn(modes, x, t, value).u;
}

/** Crank-Nicolson on n cells to time t, with a step about as long as a cell is wide. */
export function classical(modes, n, t) {
  const steps = Math.max(1, Math.ceil(t * n));
  const r = (ALPHA * (t / steps)) * n * n;
  let u = Float64Array.from({ length: n + 1 }, (_, i) => (i === 0 || i === n ? 0 : temperature(modes, i / n, 0)));
  for (let k = 0; k < steps; k++) u = theta(u, r, 0.5, 'dirichlet');
  return u;
}

const grid = (n, f) => Float64Array.from({ length: n + 1 }, (_, i) => f(i / n));

export function problem(config) {
  const c = { ...DEFAULTS, ...config };
  const { scheme, width, rate } = c;
  const { modes } = CASES[c.initial];
  const net = { width, modes, scheme, at: points(POINTS) };
  const count = size(width);
  return {
    dx: 1 / NODES,
    dt: 1,
    start: initial(width),
    stable: true,
    stepper: () => {
      const down = adam(rate);
      return (weights) => down(weights, loss(weights, net).slope);
    },
    reference: () => grid(NODES, (x) => temperature(modes, x, SHOWN)),
    stationary: true,
    // The weights become the profile they stand for; a line is a line already.
    view: (s) => (s.length === count ? grid(NODES, (x) => predict(s, net, x, SHOWN)) : s),
    net,
  };
}

/** The network's error over all x and t, row by row of t. */
export function errorField(weights, net) {
  const out = new Float64Array((SIDE + 1) ** 2);
  for (let j = 0; j <= SIDE; j++) {
    for (let i = 0; i <= SIDE; i++) {
      out[j * (SIDE + 1) + i] = predict(weights, net, i / SIDE, j / SIDE) - temperature(net.modes, i / SIDE, j / SIDE);
    }
  }
  return out;
}

/** Crank-Nicolson's line on the drawn nodes, and its largest error at the shown time. */
export function grounds(config) {
  const c = { ...DEFAULTS, ...config };
  const { modes } = CASES[c.initial];
  const u = classical(modes, c.cells, SHOWN);
  const exact = grid(c.cells, (x) => temperature(modes, x, SHOWN));
  return {
    line: grid(NODES, (x) => {
      const i = Math.min(Math.floor(x * c.cells), c.cells - 1);
      return u[i] + (u[i + 1] - u[i]) * (x * c.cells - i);
    }),
    error: maxError(u, exact),
  };
}

export const simulation = (config) => simulate(problem, config);

// ANCHOR: study
/** Crank-Nicolson's error at the shown time on finer and finer grids. */
export function study(config, grids = [16, 32, 64, 128]) {
  const { modes } = CASES[{ ...DEFAULTS, ...config }.initial];
  return eachGrid(grids, (n) => {
    const exact = grid(n, (x) => temperature(modes, x, SHOWN));
    return { n, dx: 1 / n, steps: Math.ceil(SHOWN * n), error: maxError(classical(modes, n, SHOWN), exact) };
  });
}

/** The network's largest error over all x and t after so many steps of training. */
export function trained(config, after) {
  const p = problem(config);
  const next = p.stepper(1);
  let weights = p.start;
  let done = 0;
  return after.map((count) => {
    for (; done < count; done++) weights = next(weights);
    return { steps: count, unknowns: weights.length, error: Math.max(...errorField(weights, p.net).map(Math.abs)) };
  });
}
// ANCHOR_END: study
