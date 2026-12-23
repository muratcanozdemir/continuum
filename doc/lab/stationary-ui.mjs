// What the labs of equations without time show on the shared page.

import { startLab } from './app.mjs';
import { converge, simulate } from './problem.mjs';
import { METHOD_CHOICES } from './stationary.mjs';

export function startStationaryLab({
  shapes,
  defaults,
  selects,
  problem,
  limits,
  drawable = true,
  options,
  // The method of the convergence study and the steps it is given.
  solve = { scheme: 'multigrid', steps: 30, grids: [16, 32, 64, 128] },
  methods = METHOD_CHOICES,
  // A convergence study of the lab's own, (config) -> rows.
  study,
  // (config) -> a remark to add to the message, and what to say on blowing up.
  remark = () => '',
  blownUpText = 'Blown up.',
}) {
  startLab({
    plane: true,
    drawable,
    shapes,
    defaults: { ...defaults, speed: 25 },
    options,
    selects: { ...selects, scheme: methods },
    create: (config) => simulate(problem, config),
    limits,
    describe({ config, problem: p, u, blownUp }) {
      const { residual } = p.measures(u);
      if (blownUp) return { warn: true, text: blownUpText };
      const note = remark(config);
      return { warn: note !== '', text: `${residual < 1e-6 ? 'Solved. What error remains is the grid’s.' : 'Press Play to iterate.'} ${note}`.trim() };
    },
    readouts(run) {
      const { error, residual } = run.measure();
      // The message follows the iteration.
      if (residual < 1e-6) document.getElementById('status').textContent = `Solved. What error remains is the grid’s. ${remark(run.config)}`.trim();
      return { steps: run.steps, residual: residual.toExponential(2), error: error.toExponential(2) };
    },
    measure: (config) => (study ? study(config) : converge(problem, { ...config, scheme: solve.scheme }, solve.steps, solve.grids)),
  });
}
