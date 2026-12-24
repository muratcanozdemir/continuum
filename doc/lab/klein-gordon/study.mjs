// What Measure computes, in a worker.

import { converge, stableConfig } from '../problem.mjs';
import { DEFAULTS, problem } from './problem.mjs';

export default (config) => converge(problem, stableConfig(problem, config, 512, 'courant', DEFAULTS.courant), 1, [64, 128, 256, 512]);
