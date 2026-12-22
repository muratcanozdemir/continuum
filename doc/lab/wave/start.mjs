// The two things a wave run starts from, on the grid: the displacement, and how
// far the velocity carries each node in one time step.

import { sample } from '../initial.mjs';
import { STRIKE } from './exact.mjs';

export function startState({ profile, motion, boundary, cells, courant }) {
  const n = cells;
  const shape = sample(profile, n);
  const u = motion === 'struck' ? new Float64Array(n + 1) : Float64Array.from(shape);
  const move = new Float64Array(n + 1);
  if (motion === 'struck') {
    for (let i = 0; i <= n; i++) move[i] = (STRIKE * courant * shape[i]) / n;
  } else if (motion !== 'released') {
    // -+ c times the slope, by centred differences; one-sided at free ends.
    const sign = motion === 'right' ? -1 : 1;
    for (let i = 0; i <= n; i++) {
      let [a, b] = [i - 1, i + 1];
      let rise;
      if (boundary === 'periodic') rise = (shape[(i + 1) % n] - shape[(i - 1 + n) % n]) / 2;
      else {
        a = Math.max(a, 0);
        b = Math.min(b, n);
        rise = (shape[b] - shape[a]) / (b - a);
      }
      move[i] = sign * courant * rise;
    }
  }
  if (boundary === 'fixed') u[0] = u[n] = move[0] = move[n] = 0;
  if (boundary === 'periodic') {
    u[n] = u[0];
    move[n] = move[0];
  }
  return { u, move };
}
