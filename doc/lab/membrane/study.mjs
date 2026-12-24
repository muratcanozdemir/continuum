// What Measure computes, in a worker.

import { converge, stableConfig } from '../problem.mjs';
import { DEFAULTS, problem } from './problem.mjs';

export default (config) => converge(problem, stableConfig(problem, config, 128, 'courant', DEFAULTS.courant), 1, [16, 32, 64, 128]);
