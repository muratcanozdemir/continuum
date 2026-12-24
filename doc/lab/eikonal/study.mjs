// What Measure computes, in a worker.

import { converge } from '../problem.mjs';
import { problem } from './problem.mjs';

// Fast marching has finished after as many steps as there are rows.
export default (config) => converge(problem, { ...config, scheme: 'marching' }, 129, [16, 32, 64, 128]);
