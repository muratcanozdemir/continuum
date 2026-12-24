// What Measure computes, in a worker.

import { converge, stableConfig } from '../problem.mjs';
import { DEFAULTS, problem } from './problem.mjs';

export default (config) => converge(problem, stableConfig(problem, config, 256, 'step', DEFAULTS.step), 2, [32, 64, 128, 256]);
