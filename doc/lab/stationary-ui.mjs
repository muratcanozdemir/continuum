// What the labs of equations without time show on the shared page.

import { startLab } from './app.mjs';
import { converge, simulate } from './problem.mjs';
import { METHOD_CHOICES } from './stationary.mjs';

export function startStationaryLab({ shapes, defaults, selects, problem, limits, drawable = true }) {
  startLab({
    plane: true,
    drawable,
    shapes,
    defaults: { ...defaults, speed: 25 },
    selects: { ...selects, scheme: METHOD_CHOICES },
    create: (config) => simulate(problem, config),
    limits,
    describe({ problem: p, u, blownUp }) {
      const { residual } = p.measures(u);
      if (blownUp) return { warn: true, text: 'Blown up.' };
      return { warn: false, text: residual < 1e-6 ? 'Solved. What error remains is the grid’s.' : 'Press Play to iterate.' };
    },
    readouts(run) {
      const { error, residual } = run.measure();
      // The message follows the iteration.
      if (residual < 1e-6) document.getElementById('status').textContent = 'Solved. What error remains is the grid’s.';
      return { steps: run.steps, residual: residual.toExponential(2), error: error.toExponential(2) };
    },
    measure: (config) => converge(problem, { ...config, scheme: 'multigrid' }, 30, [16, 32, 64, 128]),
  });
}
