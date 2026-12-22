// The Klein-Gordon equation as a problem on a grid.

import { SCHEMES, energy, firstStep, isStable, step } from './solver.mjs';
import { exactSolution } from './exact.mjs';
import { SHAPES } from './initial.mjs';
import { startState } from '../telegraph/start.mjs';
import { interpolate } from '../initial.mjs';

export const DEFAULTS = {
  initial: 'packet',
  motion: 'right',
  boundary: 'periodic',
  scheme: 'leapfrog',
  length: 1,
  speed: 0.5,
  m: 10,
  cells: 256,
  courant: 0.8,
};

export function problem(config, n = DEFAULTS.cells) {
  const c = { ...DEFAULTS, ...config };
  const { initial, boundary, length, speed, m, courant } = c;
  // A pulse can only be sent one way on a ring.
  const motion = boundary === 'periodic' ? c.motion : 'released';
  const theta = SCHEMES[c.scheme];
  const profile = initial === 'drawn' ? interpolate(c.drawn) : SHAPES[initial].f;
  const dx = length / n;
  const dt = (courant * dx) / speed;
  const { u: start, move } = startState({ profile, motion, boundary, cells: n, courant, bdt: 0 });
  const exact = exactSolution({ initial: (x) => profile(x / length), motion, boundary, length, speed, m });
  const xs = Float64Array.from({ length: n + 1 }, (_, i) => i * dx);
  const options = (h) => ({ courant: (speed * h) / dx, p: 0, q: (m * h) ** 2, theta, boundary });
  const first = firstStep(start, move, options(dt));
  const last = { previous: null, u: null };
  return {
    dx,
    dt,
    start,
    stable: isStable(courant, (m * dt) ** 2, theta),
    stepper(h) {
      const o = options(h);
      let previous = null;
      return (u) => {
        const next = previous === null ? firstStep(start, move, o) : step(previous, u, o);
        previous = u;
        Object.assign(last, { previous: u, u: next });
        return next;
      };
    },
    reference: (t) => exact(xs, t),
    measures(u) {
      const [a, b] = u === last.u ? [last.previous, u] : [start, first];
      return { energy: energy(a, b, { speed, dt, dx, a: m, b: m, theta }) };
    },
  };
}
