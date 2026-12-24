// The cases the lab offers: where the sources are and where the sensors are.

import { eachGrid } from '../progress.mjs';
import { noise, norm } from '../inverse.mjs';
import { exactTemperature } from './exact.mjs';
import { CELLS, findSources, sensorMatrix, smallest, sparsest, wide } from './solver.mjs';

const source = (x, y, strength = 1) => ({ x, y, strength });

export const SHAPES = {
  one: { label: 'One source', sources: [source(0.3, 0.65)] },
  two: { label: 'Two sources', sources: [source(0.28, 0.3), source(0.7, 0.68, 0.7)] },
  three: { label: 'Three sources', sources: [source(0.25, 0.7), source(0.72, 0.75, 0.8), source(0.55, 0.25, 0.9)] },
  pair: { label: 'A close pair', sources: [source(0.41, 0.5), source(0.59, 0.5)] },
};

export const LAYOUTS = { spread: 'Spread evenly', rim: 'Round the rim', half: 'Left half only', random: 'Scattered at random' };
export const COUNTS = [9, 16, 25, 36, 64];
export const DEFAULTS = { initial: 'two', layout: 'spread', sensors: 25, noise: 0.01, seed: 1 };

/** The nodes [i, j] at which `count` sensors sit. count is a square number. */
export function placeSensors(layout, count, seed = 1, n = CELLS) {
  const node = (s) => Math.min(Math.max(Math.round(s * n), 1), n - 1);
  const k = Math.round(Math.sqrt(count));
  const lattice = (width) => Array.from({ length: count }, (_, s) => [node((((s % k) + 0.5) / k) * width), node((Math.floor(s / k) + 0.5) / k)]);
  if (layout === 'spread') return lattice(1);
  if (layout === 'half') return lattice(0.5);
  if (layout === 'rim') {
    return Array.from({ length: count }, (_, s) => {
      const along = (4 * s) / count;
      const side = Math.floor(along);
      const t = 0.1 + 0.8 * (along - side);
      const [x, y] = [[t, 0.1], [0.9, t], [1 - t, 0.9], [0.1, 1 - t]][side];
      return [node(x), node(y)];
    });
  }
  let state = seed;
  const uniform = () => (state = (state * 48271) % 2147483647) / 2147483647;
  const taken = new Map();
  for (let i = 0; i < 10; i++) uniform();
  while (taken.size < count) {
    const at = [node(uniform()), node(uniform())];
    taken.set(at.join(), at);
  }
  return [...taken.values()];
}

const layouts = new Map();
/** What depends only on where the sensors are, kept: it costs the most. */
export function instrument({ layout, sensors, seed }) {
  const places = placeSensors(layout, sensors, seed);
  const key = places.join(';');
  if (!layouts.has(key)) {
    if (layouts.size > 20) layouts.clear();
    const A = sensorMatrix(places);
    layouts.set(key, { places, A, parts: wide(A) });
  }
  return layouts.get(key);
}

/** The mean distance from each true source to the nearest one found. */
export function missed(sources, found) {
  return sources.reduce((sum, s) => sum + Math.min(...found.map((f) => Math.hypot(f.x - s.x, f.y - s.y)), 1), 0) / sources.length;
}

export const THRESHOLDS = { tikhonov: 0.25, sparse: 0.02 };

/** Takes the readings from the series, adds noise and inverts both ways. */
export function solve(config) {
  const { sources } = SHAPES[config.initial];
  const { places, A, parts } = instrument(config);
  const series = exactTemperature(sources);
  const clean = Float64Array.from(places, ([i, j]) => series(i / CELLS, j / CELLS));
  const e = noise(clean, config.noise, config.seed);
  const b = clean.map((value, i) => value + e[i]);
  const answer = (method, { x, strength }) => {
    const found = findSources(x, THRESHOLDS[method]);
    return { x, strength, found, missed: missed(sources, found) };
  };
  return {
    sources,
    places,
    series,
    clean,
    b,
    size: norm(e),
    tikhonov: answer('tikhonov', smallest(A, b, norm(e), parts)),
    sparse: answer('sparse', sparsest(A, b, norm(e))),
  };
}

/** How far each method misses by, as the number of sensors grows. */
export const againstSensors = (config, counts = COUNTS) =>
  eachGrid(counts, (sensors) => {
    const { tikhonov, sparse } = solve({ ...config, sensors });
    return { sensors, tikhonov: tikhonov.missed, sparse: sparse.missed };
  });

/** Both methods on two and three sources, with 25 sensors placed each way. */
export const study = (shapes = ['two', 'three'], layouts = Object.keys(LAYOUTS)) =>
  layouts.map((layout) => ({
    label: LAYOUTS[layout],
    errors: shapes.flatMap((initial) => {
      const { tikhonov, sparse } = solve({ ...DEFAULTS, initial, layout });
      return [tikhonov.missed, sparse.missed];
    }),
  }));
