// The cases as problems for problem.mjs, on [-length/2, length/2).

import { stepper } from './solver.mjs';
import { overWavenumbers, transmission, trembling } from './exact.mjs';

export const DEFAULTS = { initial: 'step', scheme: 'split-step', length: 80, mass: 1, k: 2, height: 4, cells: 1024, step: 0.05 };

export const CASES = {
  step: { label: 'A step in the way', x0: -12, sigma: 2 },
  packet: { label: 'A packet, free', x0: -10, sigma: 2 },
  zitter: { label: 'Trembling', x0: 0, sigma: 1 },
  // Near the finest wave that 1024 points on 80 units can hold.
  fine: { label: 'Too fine for the grid', x0: -10, sigma: 2, k: 34 },
};

/** A packet; its two parts in the ratio that makes all its energy positive. */
export function packet({ x0, sigma, k, mass, both }) {
  const E = Math.hypot(k, mass);
  const [p, q] = both ? [1, 1] : E === 0 ? [1, 1] : [E + mass, k];
  const size = Math.hypot(p, q);
  return (x) => {
    const g = (2 * Math.PI * sigma * sigma) ** -0.25 * Math.exp(-((x - x0) ** 2) / (4 * sigma * sigma));
    const [re, im] = [g * Math.cos(k * (x - x0)), g * Math.sin(k * (x - x0))];
    return [(p / size) * re, (p / size) * im, (q / size) * re, (q / size) * im];
  };
}

export function problem(config, n = DEFAULTS.cells) {
  const c = { ...DEFAULTS, ...config };
  const { initial, scheme, length, mass, height, step } = c;
  const { x0, sigma, k = initial === 'zitter' ? 0 : c.k } = CASES[initial];
  const dx = length / n;
  const xs = Float64Array.from({ length: n }, (_, i) => i * dx - length / 2);
  // The step goes up at 0, and comes down again where the ring closes.
  const V = xs.map((x) => (initial === 'step' ? height * (x > 0 ? 1 : x === 0 ? 0.5 : 0) : 0));
  const at = packet({ x0, sigma, k, mass, both: initial === 'zitter' });
  const start = new Float64Array(4 * n);
  xs.forEach((x, i) => at(x).forEach((value, q) => (start[q * n + i] = value)));

  // The exact motion of each wave: for a free packet that is the whole answer,
  // and with the step it is taken with a quarter of the step.
  let state = start;
  let now = 0;
  const reference = (t) => {
    const count = Math.ceil((t - now) / (initial === 'step' ? step / 4 : t - now || 1) - 1e-9);
    if (count > 0) {
      const next = stepper('split-step', V, length, mass, (t - now) / count);
      for (let i = 0; i < count; i++) state = next(state);
    }
    now = t;
    return state;
  };

  const density = (s) => Float64Array.from({ length: n }, (_, i) => s[i] ** 2 + s[n + i] ** 2 + s[2 * n + i] ** 2 + s[3 * n + i] ** 2);
  let theory = null;
  if (initial === 'step') theory = overWavenumbers(k, sigma, (q) => (q > 0 ? transmission(q, mass, height) : 0));
  return {
    origin: -length / 2,
    dx,
    dt: step,
    start,
    stable: true,
    stepper: (dt) => stepper(scheme, V, length, mass, dt),
    reference,
    view: density,
    band: initial === 'step' ? [0.5, 1] : undefined,
    theory,
    meanAt: initial === 'zitter' ? trembling(x0, sigma, mass) : null,
    measures(s) {
      const p = density(s);
      let [norm, mean, beyond] = [0, 0, 0];
      p.forEach((v, i) => {
        norm += v * dx;
        mean += v * xs[i] * dx;
        if (xs[i] > 0) beyond += v * dx;
      });
      return { norm, mean: mean / norm, beyond };
    },
  };
}
