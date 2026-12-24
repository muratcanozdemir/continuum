// What Measure computes, in a worker.

import { convergence } from './convergence.mjs';
import { INITIAL, profileOf } from '../initial.mjs';

export default (config) => {
  const { scheme, boundary, alpha, length, left, right } = config;
  const initial = profileOf(config, INITIAL);
  return convergence({ scheme, initial, boundary, length, alpha, time: 1, left, right });
};
