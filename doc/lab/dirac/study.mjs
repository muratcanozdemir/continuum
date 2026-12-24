// What Measure computes, in a worker.

import { converge } from '../problem.mjs';
import { problem } from './problem.mjs';

// The exact scheme has no error to study when free.
export default (config) => converge(problem, { ...config, initial: 'packet', scheme: config.scheme === 'wilson' ? 'wilson' : 'central' }, 5, [256, 512, 1024, 2048]);
