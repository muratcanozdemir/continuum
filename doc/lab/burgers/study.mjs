// What Measure computes, in a worker.

import { convergence } from './convergence.mjs';
import { SHAPES } from './initial.mjs';
import { profileOf } from '../initial.mjs';

export default (config) => {
  const { scheme, boundary, viscosity, length, until } = config;
  const profile = profileOf(config, SHAPES);
  return convergence({ scheme, profile, boundary, length, viscosity, time: until });
};
