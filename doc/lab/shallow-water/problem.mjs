// A channel as a problem for problem.mjs. The state is the depth in every cell
// and then the momentum, or for the primitive scheme the velocity.

import { eachGrid } from '../progress.mjs';
import { G, SCHEMES } from './solver.mjs';
import { riemann } from './exact.mjs';
import { SHAPES } from './initial.mjs';
import { advance } from '../finitevolume.mjs';
import { interpolate } from '../initial.mjs';

export const DEFAULTS = { initial: 'dam', scheme: 'monotonized-central', length: 10, cells: 200, courant: 0.9 };

/** Averages over `parts` points of each cell. */
const cellAverages = (f, n, dx, parts) =>
  Float64Array.from({ length: n }, (_, i) => {
    let sum = 0;
    for (let j = 0; j < parts; j++) sum += f((i + (j + 0.5) / parts) * dx);
    return sum / parts;
  });

export function problem(config, n = DEFAULTS.cells) {
  const c = { ...DEFAULTS, ...config };
  const { initial, scheme, length, courant } = c;
  const { law, limiter } = SCHEMES[scheme];
  const primitive = scheme === 'primitive';
  const dx = length / n;
  const shape = SHAPES[initial];
  const sides = shape?.sides;
  const profile = initial === 'drawn' ? interpolate(c.drawn) : shape.f;
  const depth = cellAverages((x) => Math.max(profile(x / length), 0), n, dx, 8);
  const speed0 = sides ? depth.map((_, i) => ((i + 0.5) * dx < length / 2 ? sides[0][1] : sides[1][1])) : new Float64Array(n);
  const second = speed0.map((u, i) => (primitive ? u : u * depth[i]));
  const start = Float64Array.from([...depth, ...second]);
  // No water moves faster than |u| + 2 sqrt(g h) at the start.
  const fastest = depth.reduce((a, h, i) => Math.max(a, Math.abs(speed0[i]) + 2 * Math.sqrt(G * h)), 0.1);
  const dt = (courant * dx) / fastest;
  // A Riemann problem runs on past the ends; the rest is a closed tank.
  const options = { dx, boundary: sides ? 'open' : 'wall', limiter, odd: [false, true] };
  const stepper = (h) => (state) => {
    const [a, b] = advance(law, [state.subarray(0, n), state.subarray(n)], h, options);
    return Float64Array.from([...a, ...b]);
  };

  let reference;
  if (sides) {
    const solution = riemann(...sides);
    reference = (t) => {
      const at = (part) => (x) => {
        const [h, u] = solution((x - length / 2) / t);
        return part === 0 ? h : primitive ? u : h * u;
      };
      return Float64Array.from([...cellAverages(at(0), n, dx, 16), ...cellAverages(at(1), n, dx, 16)]);
    };
  } else {
    const water = tank(c, n);
    // The primitive scheme holds velocity where the reference holds momentum.
    reference = primitive ? (t) => water(t).map((v, k, all) => (k < n ? v : v / all[k - n])) : water;
  }
  return {
    dx,
    dt,
    start,
    stable: courant <= 1,
    stepper,
    reference,
    view: (state) => state.subarray(0, n),
    measures(state) {
      let [volume, momentum] = [0, 0];
      for (let i = 0; i < n; i++) {
        volume += state[i] * dx;
        momentum += (primitive ? state[i] * state[n + i] : state[n + i]) * dx;
      }
      return { volume, momentum };
    },
  };
}

/** Without a formula: the same tank on 1600 cells, averaged back down. */
function tank(c, n) {
  const m = 1600;
  // The reference has no reference of its own.
  if (n >= m) return () => new Float64Array(2 * n);
  const fine = problem({ ...c, scheme: 'monotonized-central', courant: Math.min(c.courant, DEFAULTS.courant) }, m);
  const every = m / n;
  let state = fine.start;
  let now = 0;
  return (t) => {
    const count = Math.ceil((t - now) / fine.dt - 1e-9);
    if (count > 0) {
      const next = fine.stepper((t - now) / count);
      for (let i = 0; i < count; i++) state = next(state);
    }
    now = t;
    return Float64Array.from({ length: 2 * n }, (_, k) => {
      const [part, i] = [Math.floor(k / n), k % n];
      let sum = 0;
      for (let j = 0; j < every; j++) sum += state[part * m + i * every + j];
      return sum / every;
    });
  };
}

/** The mean error in depth. */
export const depthError = (a, b) => a.subarray(0, a.length / 2).reduce((sum, h, i) => sum + Math.abs(h - b[i]), 0) / (a.length / 2);

/** The mean error in depth at `time` on finer and finer grids. */
export function study(config, time = 2, grids = [100, 200, 400, 800]) {
  return eachGrid(grids, (n) => {
    const p = problem(config, n);
    const steps = Math.ceil(time / p.dt - 1e-9);
    const next = p.stepper(time / steps);
    let u = p.start;
    for (let i = 0; i < steps; i++) u = next(u);
    return { n, dx: p.dx, steps, error: depthError(u, p.reference(time)) };
  });
}
