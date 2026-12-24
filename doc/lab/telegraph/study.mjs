// What Measure computes, in a worker.

import { convergence } from './convergence.mjs';
import { INITIAL, profileOf } from '../initial.mjs';
import { constants } from './solver.mjs';

export default (config) => {
  const profile = profileOf(config, INITIAL);
  const { scheme, motion, boundary, length } = config;
  return convergence({ scheme, profile, motion, boundary, length, ...constants(config), time: 1 });
};
