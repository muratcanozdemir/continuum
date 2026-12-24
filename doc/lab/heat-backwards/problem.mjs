// The measurements the lab works from. They come from the sine series and, for
// the wave, from d'Alembert's formula: not from the schemes that are inverted.

import { eachGrid } from '../progress.mjs';
import { exactSolution as heat } from '../heat/exact.mjs';
import { exactSolution as wave } from '../wave/exact.mjs';
import { INITIAL } from '../initial.mjs';
import { noise, norm, svd } from '../inverse.mjs';
import { METHODS, forward, forwardMatrix, recover, waveBack } from './solver.mjs';

export const CELLS = 64;
export const TRAVEL = 0.625; // how far the wave goes: a whole number of cells
export const SHAPES = INITIAL;
export const DEFAULTS = { initial: 'box', method: 'tikhonov', spread: 0.01, noise: 0.01, factor: 1, seed: 1 };

const nodes = (f) => Float64Array.from({ length: CELLS - 1 }, (_, i) => f((i + 1) / CELLS));
const added = (a, b) => a.map((value, i) => value + b[i]);

/** The relative size of the difference from the truth. */
export const relativeError = (x, truth) => norm(x.map((value, i) => value - truth[i])) / norm(truth);

/** How many sine modes of amplitude 1 still stand above noise of this size. */
export const modesAboveNoise = (spread, level) => Math.floor(Math.sqrt(Math.log(1 / level) / spread) / Math.PI);

const matrices = new Map();
/** The forward matrix and its singular values, kept: they cost the most. */
function operator(spread) {
  if (!matrices.has(spread)) {
    if (matrices.size > 20) matrices.clear();
    const A = forwardMatrix(CELLS, spread);
    matrices.set(spread, { A, parts: svd(A) });
  }
  return matrices.get(spread);
}

/** The start, the temperature it leads to, and that with noise on it. */
export function measurement({ initial, spread, noise: level, seed }) {
  const series = heat({ initial: SHAPES[initial].f, boundary: 'dirichlet', length: 1, alpha: 1 });
  const truth = nodes(SHAPES[initial].f);
  const clean = nodes((x) => series(x, spread));
  const e = noise(clean, level, seed);
  return { series, truth, clean, b: added(clean, e), size: norm(e) };
}

/** Recovers the start by the chosen method. */
export function solve(config) {
  const data = measurement(config);
  const { A, parts } = operator(config.spread);
  const { x, strength } = recover({ ...config, A, parts, b: data.b, size: data.size });
  return { ...data, x, strength, error: relativeError(x, data.truth), fit: forward(x, config.spread) };
}

/** The wave run backwards from two instants, each with noise of the same level. */
export function waveContrast({ initial, noise: level, seed }) {
  const shape = SHAPES[initial].f;
  const exact = wave({ shape, boundary: 'fixed', length: 1, speed: 1 });
  const full = (f) => Float64Array.from({ length: CELLS + 1 }, (_, i) => (i === 0 || i === CELLS ? 0 : f(i / CELLS)));
  // Noise on the inner nodes only: the ends are known.
  const noisy = (u, from) => full((x) => u[Math.round(x * CELLS)]).map((value, i, all) => value + (i > 0 && i < CELLS ? noise(all, level, from)[i] : 0));
  const last = noisy(full((x) => exact(x, TRAVEL)), seed);
  const before = noisy(full((x) => exact(x, TRAVEL - 1 / CELLS)), seed + 1);
  const truth = full(shape);
  const x = waveBack(last, before, TRAVEL * CELLS);
  return { truth, b: last, x, error: relativeError(x, truth) };
}

export const LEVELS = [0.1, 0.01, 0.001, 0.0001];

/** The error of one method as the noise goes. */
export const againstNoise = (config, levels = LEVELS) =>
  eachGrid(levels, (level) => {
    const { error, strength } = solve({ ...config, noise: level, factor: 1 });
    return { level, error, strength };
  });

export const CASES = [['gaussian', 0.01], ['gaussian', 0.001], ['box', 0.01], ['peaks', 0.01], ['sine', 0.01]];

/** For each method, its error on each case. */
export const study = (cases = CASES) =>
  Object.entries(METHODS).map(([method, { label }]) => ({
    label,
    errors: cases.map(([initial, level]) => solve({ ...DEFAULTS, method, initial, noise: level }).error),
  }));
