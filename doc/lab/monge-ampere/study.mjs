// What Measure computes, in a worker.

import { converge } from '../problem.mjs';
import { problem } from './problem.mjs';

export default (config) => converge(problem, { ...config, scheme: 'poisson' }, 800, [8, 16, 32]);
