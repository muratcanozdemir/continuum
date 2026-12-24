// What Measure computes, in a worker.

import { convergence } from './convergence.mjs';
import { INITIAL, profileOf } from '../initial.mjs';

export default (config) => {
  const { scheme, motion, boundary, speed, length } = config;
  const profile = profileOf(config, INITIAL);
  return convergence({ scheme, profile, motion, boundary, length, speed, time: 1 });
};
