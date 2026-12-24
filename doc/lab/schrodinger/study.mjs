// What Measure computes, in a worker.

import { converge } from '../problem.mjs';
import { problem } from './problem.mjs';

// Split-step is exact for a free packet, so the study is of Crank-Nicolson.
export default (config) => converge(problem, { ...config, initial: 'free', scheme: 'crank-nicolson', step: 0.005 }, 5, [256, 512, 1024, 2048]);
