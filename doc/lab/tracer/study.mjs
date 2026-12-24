// What Measure computes, in a worker.

import { converge, stableConfig } from '../problem.mjs';
import { DEFAULTS, problem } from './problem.mjs';

// No finer: at 256 the cubic scheme is down to the tail of the bump cut off at
// the edges of the square, which no grid removes.
export default (config) => converge(problem, stableConfig(problem, config, 256, 'courant', DEFAULTS.courant), 0.25, [32, 64, 128]);
