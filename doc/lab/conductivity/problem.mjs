// The materials the lab offers, the experiments on them and the methods.

import { eachGrid } from '../progress.mjs';
import { differences, noise, norm, byDiscrepancy } from '../inverse.mjs';
import { exactTemperature } from './exact.mjs';
import { divide, fit, hearing, residual, temperature } from './solver.mjs';

export const ELEMENTS = 50;

const bump = (x, at, width) => Math.exp(-(((x - at) / width) ** 2));

export const SHAPES = {
  wave: { label: 'A gentle wave', f: (x) => 1 + 0.5 * Math.sin(2 * Math.PI * x) },
  layer: { label: 'A layer that conducts better', f: (x) => (x > 0.3 && x < 0.6 ? 2 : 1) },
  peak: { label: 'A good patch at the left', f: (x) => 1 + bump(x, 0.25, 0.1) },
  blind: { label: 'A poor patch in the middle', f: (x) => 1 - 0.5 * bump(x, 0.5, 0.08) },
};

// Each experiment is named by u(1). With 0 the slope vanishes near the middle,
// with 0.25 near three quarters.
export const EXPERIMENTS = {
  level: { label: 'Both ends at 0', rights: [0] },
  tilted: { label: 'Right end at 0.25', rights: [0.25] },
  both: { label: 'Both experiments', rights: [0, 0.25] },
};

export const METHODS = {
  divide: { label: 'Divide by the slope (naive)' },
  newton: { label: 'Gauss-Newton, no penalty' },
  marquardt: { label: 'Levenberg-Marquardt, stopped early', damped: true },
  'newton-smooth': { label: 'Gauss-Newton, smoothing', smooth: true },
  'marquardt-smooth': { label: 'Levenberg-Marquardt, smoothing', damped: true, smooth: true },
};

export const DEFAULTS = { initial: 'wave', experiment: 'level', method: 'marquardt-smooth', noise: 0.001, factor: 1, seed: 1 };

/** The conductivity at the middle of each element. */
export const truthOf = (initial) => Float64Array.from({ length: ELEMENTS }, (_, e) => SHAPES[initial].f((e + 0.5) / ELEMENTS));

/** The readings of each experiment, with noise, and the size of all the noise. */
export function measurement({ initial, experiment, noise: level, seed }) {
  let square = 0;
  const data = EXPERIMENTS[experiment].rights.map((right) => {
    const u = exactTemperature(SHAPES[initial].f, right);
    const clean = Float64Array.from({ length: ELEMENTS - 1 }, (_, i) => u((i + 1) / ELEMENTS));
    // A seed of its own for each experiment.
    const e = noise(clean, level, seed + Math.round(100 * right));
    square += norm(e) ** 2;
    return { right, clean, readings: clean.map((v, i) => v + e[i]) };
  });
  return { data, size: Math.sqrt(square) };
}

/** The relative error of a conductivity. */
export const relativeError = (a, truth) => norm(a.map((v, i) => v - truth[i])) / norm(truth);

/** Recovers the conductivity by the chosen method. */
export function solve(config) {
  const { method, factor = 1 } = config;
  const { data, size } = measurement(config);
  const truth = truthOf(config.initial);
  const { damped = false, smooth = false } = METHODS[method];
  let a;
  let lambda;
  let passes;
  if (method === 'divide') a = divide(data.at(-1));
  else {
    let result;
    if (smooth) {
      // The largest lambda that still fits to within the noise.
      const run = (l) => fit(data, ELEMENTS, { lambda: l, damped, passes: 15 });
      lambda = byDiscrepancy((l) => norm(residual(run(l).m, data)), size, 1e-5, 1, 10) * factor;
      result = run(lambda);
    } else result = fit(data, ELEMENTS, { damped, target: damped ? size / factor : 0, passes: damped ? 30 : 8 });
    a = result.m.map(Math.exp);
    passes = result.passes;
  }
  const model = a.map(Math.log);
  return {
    data,
    size,
    truth,
    a,
    lambda,
    passes,
    error: relativeError(a, truth),
    // Judged at the true material, so that it does not depend on the method.
    heard: hearing(truth.map(Math.log), data),
    // What the recovered material would read, in the last experiment.
    fit: method === 'divide' ? null : temperature(model, data.at(-1).right),
    misfit: method === 'divide' ? NaN : norm(residual(model, data)),
  };
}

export const LEVELS = [0.01, 0.003, 0.001, 0.0001];

/** The error of one method as the noise goes. */
export const againstNoise = (config, levels = LEVELS) =>
  eachGrid(levels, (level) => ({ level, error: solve({ ...config, noise: level, factor: 1 }).error }));

export const CASES = [['wave', 'level'], ['wave', 'both'], ['layer', 'both'], ['blind', 'tilted']];

/** For each method, its error on each case. */
export const study = (cases = CASES) =>
  Object.entries(METHODS).map(([method, { label }]) => ({
    label,
    errors: cases.map(([initial, experiment]) => solve({ ...DEFAULTS, method, initial, experiment }).error),
  }));
