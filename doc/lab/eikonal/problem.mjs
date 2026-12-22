// The eikonal equation as a problem for problem.mjs.

import { UNKNOWN, jacobi, marching, sweeping } from './solver.mjs';
import { CASES } from './exact.mjs';
import { samplePlane } from '../plane.mjs';

export const DEFAULTS = { initial: 'wall', scheme: 'marching', length: 1, cells: 64 };

export const METHODS = { marching, sweeping, jacobi };

// Nodes reached this soon are given, which keeps the sharp point of a source
// from spoiling the order.
export const GIVEN = 0.1;

export function problem(config, n = DEFAULTS.cells) {
  const c = { ...DEFAULTS, ...config };
  const { time, speed = () => 1, wall = () => false } = CASES[c.initial];
  const walls = samplePlane(wall, n);
  // Solid nodes are never reached and count as zero in both answers.
  const exact = samplePlane(time, n).map((t, k) => (walls[k] ? 0 : t));
  const grid = { n, wall: walls, fixed: exact.map((t) => t < GIVEN), slowness: samplePlane((x, y) => 1 / speed(x, y), n) };
  return {
    dx: 1 / n,
    dt: 1,
    start: exact.map((t, k) => (walls[k] ? 0 : grid.fixed[k] ? t : UNKNOWN)),
    stable: true,
    stationary: true,
    stepper() {
      const step = METHODS[c.scheme](grid);
      return (u) => {
        const next = Float64Array.from(u);
        step(next);
        return next;
      };
    },
    reference: () => exact,
    // Shown in bands, whose edges are the front at even intervals.
    view: (T) => T.map((t, k) => (walls[k] ? NaN : Math.floor(t * 16) / 16)),
    measures: (u) => ({ unreached: u.reduce((count, t) => count + (t >= UNKNOWN ? 1 : 0), 0) }),
  };
}
