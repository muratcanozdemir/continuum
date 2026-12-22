// What the Helmholtz lab adds to the shared page.

import { initialChoices } from '../app.mjs';
import { PLANE_SHAPES } from '../plane.mjs';
import { startStationaryLab } from '../stationary-ui.mjs';
import { DEFAULTS, nearestResonance, problem } from './problem.mjs';

startStationaryLab({
  shapes: PLANE_SHAPES,
  defaults: DEFAULTS,
  selects: { initial: initialChoices(PLANE_SHAPES) },
  methods: [['direct', 'Direct, by sine transform'], ['cgnr', 'Conjugate gradients, normal equations'], ['gauss-seidel', 'Gauss-Seidel']],
  problem,
  solve: { scheme: 'direct', steps: 1, grids: [16, 32, 64, 128] },
  // The colours span the answer, however large.
  limits(config, run) {
    const top = run.reference().reduce((a, v) => Math.max(a, Math.abs(v)), 1e-3);
    return { low: -top, high: top };
  },
  remark({ k }) {
    const at = nearestResonance(k);
    return Math.abs(at - k) < 0.3 ? `k is close to the resonance at ${at.toFixed(2)}.` : '';
  },
  blownUpText: 'Blown up: sweeping cannot solve a system that is not positive. Choose another method, then Reset.',
});
