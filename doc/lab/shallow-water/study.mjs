// What Measure computes, in a worker.

import { stableConfig } from '../problem.mjs';
import { DEFAULTS, problem, study } from './problem.mjs';

export default (config) => study(stableConfig(problem, config, 800, 'courant', DEFAULTS.courant));
