// The sine-Gordon equation as a problem on a grid, from -length/2 to length/2.
// The exact solutions hold their end values; other starts have free ends and are
// compared with a finer Runge-Kutta.

import { SCHEMES, energy, isStable, step } from './solver.mjs';
import { SOLUTIONS } from './exact.mjs';
import { SHAPES } from './initial.mjs';
import { INTEGRATORS } from '../integrators.mjs';
import { secondDifference } from '../stencil.mjs';
import { interpolate } from '../initial.mjs';

export const DEFAULTS = { initial: 'kink', scheme: 'leapfrog', length: 20, v: 0.5, cells: 200, courant: 0.8 };

export function problem(config, n = DEFAULTS.cells) {
  const c = { ...DEFAULTS, ...config };
  const { initial, length, v, courant } = c;
  const theta = SCHEMES[c.scheme];
  const dx = length / n;
  const dt = courant * dx;
  const xs = Float64Array.from({ length: n + 1 }, (_, i) => i * dx - length / 2);
  const exact = SOLUTIONS[initial]?.(v);
  const profile = initial === 'drawn' ? interpolate(c.drawn) : SHAPES[initial]?.f;
  const start = exact ? xs.map((x) => exact(x, 0)) : xs.map((x) => 4 * profile(x / length + 0.5));
  const rate = exact ? xs.map((x) => (exact(x, 1e-5) - exact(x, -1e-5)) / 2e-5) : new Float64Array(n + 1);
  const ends = exact ? (t) => [exact(xs[0], t), exact(xs[n], t)] : null;

  // The first state after the start, by Taylor's series to second order.
  const first = (h) =>
    start.map((u, i) => {
      if (ends && (i === 0 || i === n)) return ends(h)[i === 0 ? 0 : 1];
      const acceleration = secondDifference(start, i, 'neumann') / dx ** 2 - Math.sin(u);
      return u + h * rate[i] + (h * h * acceleration) / 2;
    });

  const numerical = () => {
    const m = 2 * n;
    const half = dx / 2;
    let state = new Float64Array(2 * (m + 1));
    // From the shape itself: the mean of two nodes is not on it.
    for (let i = 0; i <= m; i++) state[i] = 4 * profile(i / m);
    const f = (s) => {
      const u = s.subarray(0, m + 1);
      return Float64Array.from(s, (_, i) => {
        if (i <= m) return s[m + 1 + i];
        const j = i - m - 1;
        return secondDifference(u, j, 'neumann') / half ** 2 - Math.sin(u[j]);
      });
    };
    let now = 0;
    return (t) => {
      const steps = Math.ceil((t - now) / half - 1e-9);
      for (let i = 0; i < steps; i++) state = INTEGRATORS.rk4(f, state, (t - now) / steps);
      now = t;
      return Float64Array.from({ length: n + 1 }, (_, i) => state[2 * i]);
    };
  };

  const last = { previous: start, u: first(dt), h: dt };
  return {
    origin: -length / 2,
    dx,
    dt,
    start,
    stable: isStable(courant, dt, theta),
    stepper(h) {
      let previous = null;
      let t = 0;
      return (u) => {
        t += h;
        const next = previous === null ? first(h) : step(previous, u, { courant: h / dx, dt: h, theta, ends: ends?.(t) });
        previous = u;
        Object.assign(last, { previous: u, u: next, h });
        return next;
      };
    },
    reference: exact ? (t) => xs.map((x) => exact(x, t)) : numerical(),
    measures: () => ({ energy: energy(last.previous, last.u, { dt: last.h, dx }) }),
  };
}
