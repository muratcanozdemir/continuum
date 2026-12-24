// What Measure computes, in a worker.

import { converge } from '../problem.mjs';
import { problem } from './problem.mjs';

export default (config) => converge(problem, { ...config, scheme: 'multigrid' }, 30, [16, 32, 64, 128]);
