// What Measure computes, in a worker.

import { converge, stableConfig } from '../problem.mjs';
import { DEFAULTS, problem } from './problem.mjs';

export default (config) => converge(problem, stableConfig(problem, config, 2048, 'courant', DEFAULTS.courant), 1, [256, 512, 1024, 2048]);
