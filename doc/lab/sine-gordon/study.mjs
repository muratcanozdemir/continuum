// What Measure computes, in a worker.

import { converge, stableConfig } from '../problem.mjs';
import { DEFAULTS, problem } from './problem.mjs';

export default (config) => converge(problem, stableConfig(problem, config, 800, 'courant', DEFAULTS.courant), 4, [100, 200, 400, 800]);
