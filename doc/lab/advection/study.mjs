// What Measure computes, in a worker.

import { convergence } from './convergence.mjs';
import { INITIAL, profileOf } from '../initial.mjs';

export default (config) => {
  const { scheme, boundary, velocity, inflow, length } = config;
  const profile = profileOf(config, INITIAL);
  return convergence({ scheme, profile, boundary, length, velocity, inflow, time: 1 });
};
