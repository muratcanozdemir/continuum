// The shapes the Burgers lab starts from: the shared ones, and three that show
// what a velocity carried by itself does.

import { INITIAL } from '../initial.mjs';

export const SHAPES = {
  ...INITIAL,
  wave: { label: 'Full sine wave', f: (s) => Math.sin(2 * Math.PI * s) },
  shock: { label: 'Step down (a shock)', f: (s) => (s < 0.3 ? 1 : 0) },
  fan: { label: 'Step up (a rarefaction)', f: (s) => (s > 0.3 ? 1 : 0) },
};
