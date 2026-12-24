// The tracer as a problem on an n by n grid.

import { isStable, stepper } from './solver.mjs';
import { FIELDS } from './fields.mjs';
import { origin } from './exact.mjs';
import { PLANE_SHAPES, interpolatePlane, samplePlane } from '../plane.mjs';

export const DEFAULTS = { initial: 'gaussian', flow: 'rotation', scheme: 'cubic', length: 1, strength: 0.5, cells: 64, courant: 0.8 };

/** The largest |a| + |b| on the grid at the start, when every flow is at its fastest. */
function fastest(velocity, n) {
  let most = 0;
  for (let j = 0; j <= n; j++) {
    for (let i = 0; i <= n; i++) {
      const [a, b] = velocity(i / n, j / n, 0);
      most = Math.max(most, Math.abs(a) + Math.abs(b));
    }
  }
  return most;
}

export function problem(config, n = DEFAULTS.cells) {
  const c = { ...DEFAULTS, ...config };
  const { initial, flow, scheme, strength, courant } = c;
  const field = FIELDS[flow];
  const velocity = field.velocity(strength);
  const shape = initial === 'drawn' ? interpolatePlane(c.drawn) : PLANE_SHAPES[initial].f;
  // A flow that wraps round carries a start that does too.
  const wrap = (v) => v - Math.floor(v);
  const f = field.periodic ? (x, y) => shape(wrap(x), wrap(y)) : shape;
  const back = origin(flow, velocity, strength);
  return {
    dx: 1 / n,
    dt: courant / (n * fastest(velocity, n)),
    start: samplePlane(f, n),
    stable: isStable(courant, scheme),
    velocity,
    stepper: (dt) => stepper(n, velocity, dt, scheme, field.periodic),
    reference: (t) =>
      samplePlane((x, y) => {
        const from = back(x, y, t);
        return from === null ? 0 : f(from[0], from[1]);
      }, n),
    measures: (u) => ({ peak: u.reduce((a, v) => Math.max(a, v), -Infinity), total: u.reduce((a, v) => a + v, 0) / u.length }),
  };
}
