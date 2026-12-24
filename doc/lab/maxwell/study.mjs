// What Measure computes, in a worker.

import { study } from './problem.mjs';

export default (config) => study(config, 0.5, [64, 128, 256]);
