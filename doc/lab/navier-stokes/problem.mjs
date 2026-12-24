// The three flows as problems for problem.mjs.

import { eachGrid } from '../progress.mjs';
import { divergence, hold, layout, speed, split, step, vorticity } from './solver.mjs';
import { GHIA_CENTRE, potentialFlow, taylorGreen } from './exact.mjs';

export const DEFAULTS = { initial: 'cylinder', show: 'speed', length: 1, reynolds: 150, cells: 32 };

export const CASES = {
  cylinder: { label: 'Past a cylinder' },
  cavity: { label: 'A box with a moving lid' },
  vortex: { label: 'Fading vortices (exact)' },
};

const RADIUS = 0.08;
const CENTRE = [0.6, 0.51];

/** The values of f at the places of u, v and p. */
function sample(flow, u, v) {
  const { nx, ny, h } = flow;
  const state = new Float64Array(layout(flow).length);
  const [a, b] = split(flow, state);
  for (let j = 0; j < ny; j++) for (let i = 0; i <= nx; i++) a[j * (nx + 1) + i] = u(i * h, (j + 0.5) * h);
  for (let j = 0; j <= ny; j++) for (let i = 0; i < nx; i++) b[j * nx + i] = v((i + 0.5) * h, j * h);
  return state;
}

/** n cells across the height; `reynolds` is speed times size over viscosity. */
export function flowFor(initial, reynolds, n) {
  if (initial === 'vortex') {
    const sides = { left: 'periodic', right: 'periodic', bottom: 'periodic', top: 'periodic' };
    // Size 1 and speed 1, so nu = 1 / Re.
    return { nx: n, ny: n, h: (2 * Math.PI) / n, nu: reynolds ? 1 / reynolds : 0, sides };
  }
  if (initial === 'cavity') {
    const sides = { left: 'wall', right: 'wall', bottom: 'wall', top: 'wall' };
    return { nx: n, ny: n, h: 1 / n, nu: reynolds ? 1 / reynolds : 0, sides, lid: 1 };
  }
  const h = 1 / n;
  const sides = { left: 'inflow', right: 'outflow', bottom: 'slip', top: 'slip' };
  const solid = Uint8Array.from({ length: 3 * n * n }, (_, c) => {
    const [x, y] = [((c % (3 * n)) + 0.5) * h, (Math.floor(c / (3 * n)) + 0.5) * h];
    return Math.hypot(x - CENTRE[0], y - CENTRE[1]) < RADIUS ? 1 : 0;
  });
  return { nx: 3 * n, ny: n, h, nu: reynolds ? (2 * RADIUS) / reynolds : 0, sides, inflow: 1, solid };
}

export function problem(config, n = DEFAULTS.cells) {
  const c = { ...DEFAULTS, ...config };
  const { initial, reynolds, show } = c;
  const flow = flowFor(initial, reynolds, n);
  const { nx, ny, h, nu } = flow;
  const exact = taylorGreen(nu);
  const at = (t) => sample(flow, (x, y) => exact.u(x, y, t), (x, y) => exact.v(x, y, t));

  let start;
  let reference;
  if (initial === 'vortex') {
    start = at(0);
    reference = at;
  } else {
    start = sample(flow, () => (initial === 'cylinder' ? 1 : 0), () => 0);
    const [u, v] = split(flow, start);
    hold(flow, u, v);
    // Inviscid theory for the cylinder; nothing to show for the box.
    const ideal = potentialFlow(1, RADIUS, ...CENTRE);
    const still = initial === 'cylinder' ? sample(flow, (x, y) => ideal(x, y)[0], (x, y) => ideal(x, y)[1]) : new Float64Array(start.length);
    reference = () => still;
  }
  // The fastest speed is about 2, beside the cylinder; viscosity limits too.
  const dt = Math.min((0.4 * h) / (initial === 'cylinder' ? 2 : 1), nu > 0 ? (0.2 * h * h) / nu : Infinity);
  const tolerance = initial === 'vortex' ? 1e-7 : 1e-2;
  const view = (state) => {
    const [u, v] = split(flow, state);
    const field = show === 'speed' ? speed(flow, u, v) : vorticity(flow, u, v);
    if (flow.solid) flow.solid.forEach((s, k) => s && (field[k] = NaN));
    return field;
  };
  return {
    dx: h,
    dt,
    start,
    stable: true,
    stepper: (k) => (state) => step(flow, state, k, tolerance),
    reference,
    view,
    columns: nx,
    flow,
    measures(state) {
      const [u, v] = split(flow, state);
      const out = { divergence: divergence(flow, u, v) };
      // The sideways speed one diameter behind the cylinder: it swings as eddies leave.
      if (initial === 'cylinder') out.probe = v[Math.round(CENTRE[1] * n) * nx + Math.round((CENTRE[0] + 3 * RADIUS) * n)];
      if (initial === 'cavity') out.centre = (u[(ny / 2 - 1) * (nx + 1) + nx / 2] + u[(ny / 2) * (nx + 1) + nx / 2]) / 2;
      return out;
    },
    ghia: GHIA_CENTRE[reynolds],
  };
}

/** The largest error in velocity; pressure is only known up to a constant. */
export function velocityError(flow, state, exact) {
  const size = layout(flow);
  let error = 0;
  for (let i = 0; i < size.u + size.v; i++) error = Math.max(error, Math.abs(state[i] - exact[i]));
  return error;
}

/** The largest error in u and v for the fading vortices, on finer grids. */
export function study(config, time = 0.5, grids = [16, 32, 64]) {
  return eachGrid(grids, (n) => {
    const p = problem({ ...config, initial: 'vortex' }, n);
    const steps = Math.ceil(time / p.dt - 1e-9);
    const next = p.stepper(time / steps);
    let state = p.start;
    for (let i = 0; i < steps; i++) state = next(state);
    return { n, dx: p.dx, steps, error: velocityError(p.flow, state, p.reference(time)) };
  });
}
