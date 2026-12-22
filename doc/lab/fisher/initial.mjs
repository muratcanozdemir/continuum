// Where the population starts: the exact front, or a shape.

import { INITIAL } from '../initial.mjs';

export const SHAPES = {
  front: { label: 'The exact front', f: (s) => (1 + Math.exp((s - 0.25) * 40)) ** -2 },
  seed: { label: 'A few, in the middle', f: (s) => 0.2 * Math.exp(-(((s - 0.5) / 0.02) ** 2)) },
  ...INITIAL,
};
