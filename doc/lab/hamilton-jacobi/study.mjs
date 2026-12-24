// What Measure computes, in a worker.

import { converge, stableConfig } from '../problem.mjs';
import { DEFAULTS, problem } from './problem.mjs';

export default (config) => converge(problem, stableConfig(problem, config, 400, 'courant', DEFAULTS.courant), 0.5, [50, 100, 200, 400]);
