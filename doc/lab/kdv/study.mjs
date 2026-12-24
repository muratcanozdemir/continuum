// What Measure computes, in a worker.

import { converge } from '../problem.mjs';
import { problem } from './problem.mjs';

export default (config) => converge(problem, config, 1, config.scheme === 'spectral' ? [64, 128, 256] : [128, 256, 512]);
