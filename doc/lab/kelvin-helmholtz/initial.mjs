// Starts on the unit square, as functions (x, y, U, d) giving
// [density, u, v, pressure, dye]. Between y = 1/4 and 3/4 one stream goes right,
// outside it the other goes left.

import { ripple } from './exact.mjs';

const layers = (y, d) => Math.tanh((y - 0.25) / d) - Math.tanh((y - 0.75) / d) - 1;
const near = (y, d) => Math.exp(-(((y - 0.25) / (2 * d)) ** 2)) + Math.exp(-(((y - 0.75) / (2 * d)) ** 2));

const streams =
  (nudge, heavy = 1) =>
  (x, y, U, d) => {
    const dye = (layers(y, d) + 1) / 2;
    return [1.4 * (1 + (heavy - 1) * dye), U * layers(y, d), U * nudge(x) * near(y, d), 1, dye];
  };

const wave = (m, x, at = 0) => Math.sin(2 * Math.PI * (m * x + at));

export const CASES = {
  one: { label: 'One roll on each layer', f: streams((x) => 0.01 * wave(1, x)), mode: 1 },
  noise: { label: 'Many ripples at once', f: streams((x) => 0.004 * (wave(1, x) + wave(2, x, 0.3) + wave(3, x, 0.7) + wave(5, x, 0.1))) },
  heavy: { label: 'A stream twice as heavy', f: streams((x) => 0.02 * wave(2, x), 2) },
  ripple: { label: 'A ripple carried along', f: (x, y) => [ripple(x, y, 0), 1, 0.5, 1, 0], smooth: true },
};
