// What Measure computes, in a worker.

import { converge } from '../problem.mjs';
import { problem } from './problem.mjs';

export default (config) => converge(problem, { ...config, scheme: 'direct' }, 1, [16, 32, 64, 128]);
