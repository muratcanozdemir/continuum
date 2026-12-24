// The exact solution mode by mode, from the initial condition alone.

// Shared with what it checks: the dispersion relation, frequency(), comes from the
// solver's module. A mistake there would move both, so this reference tests the
// schemes' stepping and not that formula.

import { evolve } from '../spectral.mjs';
import { frequency } from './solver.mjs';

// ANCHOR: exact
/**
 * Returns evaluate(xs, t). A mode released from rest is cos(w t) of itself; one
 * sent one way, with the velocity -+ c u_x, also has -+ i c k sin(w t) / w.
 * Ends are met by continuing the start as an odd or an even function of twice
 * the length.
 */
export function exactSolution({ initial, motion = 'released', boundary, length, speed, m }) {
  const period = boundary === 'periodic' ? length : 2 * length;
  const sign = boundary === 'short' ? -1 : 1;
  const whole = (x) => (boundary === 'periodic' || x <= length ? initial(x) : sign * initial(period - x));
  // The velocity of a pulse sent one way is odd where the pulse is even, so it
  // is taken only on a ring.
  const way = boundary === 'periodic' ? { released: 0, right: -1, left: 1 }[motion] : 0;
  const at = evolve(whole, period);
  return (xs, t) =>
    at(xs, (k) => {
      const w = frequency(k, speed, m);
      return [Math.cos(w * t), w === 0 ? 0 : (way * speed * k * Math.sin(w * t)) / w];
    });
}
// ANCHOR_END: exact
