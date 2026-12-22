// The cases as problems for problem.mjs, on [-length/2, length/2), joined in a
// ring or walled.

import { stepper } from './solver.mjs';
import { freePacket, inWalls, onRing, packetTransmission, wellPacket } from './exact.mjs';

export const DEFAULTS = { initial: 'barrier', scheme: 'split-step', boundary: 'ring', length: 80, k: 2, height: 2, width: 0.5, cells: 1024, step: 0.02 };

export const CASES = {
  barrier: { label: 'A barrier in the way', x0: -10, sigma: 2 },
  free: { label: 'Nothing in the way', x0: -10, sigma: 1.5 },
  well: { label: 'In a well', x0: -5, frequency: 0.5 },
};

export function problem(config, n = DEFAULTS.cells) {
  const c = { ...DEFAULTS, ...config };
  const { initial, scheme, boundary, length, k, height, width, step } = c;
  const { x0, sigma, frequency } = CASES[initial];
  const dx = length / n;
  const xs = Float64Array.from({ length: n }, (_, i) => i * dx - length / 2);
  // The share of each cell the barrier covers, so that its width is what was asked.
  const covered = (x) => Math.max(0, Math.min(x + dx / 2, width / 2) - Math.max(x - dx / 2, -width / 2)) / dx;
  const V =
    initial === 'barrier' ? xs.map((x) => height * covered(x))
    : initial === 'well' ? xs.map((x) => (frequency * x) ** 2 / 2)
    : new Float64Array(n);
  // The well keeps its packet away from the ends, whatever they are.
  const around = boundary === 'walls' ? inWalls : onRing;
  const exact = initial === 'well' ? wellPacket(x0, k, frequency) : around(freePacket(x0, k, sigma), length);
  const sampled = (f) => {
    const state = new Float64Array(2 * n);
    xs.forEach((x, i) => ([state[i], state[n + i]] = f(x)));
    return state;
  };
  const start = sampled((x) => exact(x, 0));

  let reference = (t) => sampled((x) => exact(x, t));
  if (initial === 'barrier') {
    // No formula in time: split-step with a quarter of the step.
    let state = start;
    let now = 0;
    reference = (t) => {
      const count = Math.ceil((t - now) / (step / 4) - 1e-9);
      if (count > 0) {
        const next = stepper('split-step', V, length, (t - now) / count, boundary);
        for (let i = 0; i < count; i++) state = next(state);
      }
      now = t;
      return state;
    };
  }

  const density = (state) => Float64Array.from({ length: n }, (_, i) => state[i] ** 2 + state[n + i] ** 2);
  return {
    origin: -length / 2,
    dx,
    dt: step,
    start,
    // Explicit Euler is unstable at every step.
    stable: scheme !== 'explicit',
    stepper: (dt) => stepper(scheme, V, length, dt, boundary),
    reference,
    view: density,
    band: initial === 'barrier' ? [0.5 - width / (2 * length), 0.5 + width / (2 * length)] : undefined,
    theory: initial === 'barrier' ? packetTransmission(k, sigma, height, width) : null,
    measures(state) {
      const p = density(state);
      let [norm, mean, beyond] = [0, 0, 0];
      p.forEach((v, i) => {
        norm += v * dx;
        mean += v * xs[i] * dx;
        if (xs[i] > width / 2) beyond += v * dx;
      });
      return { norm, mean: mean / norm, beyond };
    },
  };
}
