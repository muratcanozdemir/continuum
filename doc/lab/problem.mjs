// What the labs' runs and convergence studies have in common. A lab describes
// its problem on a grid of n cells as
//
//   problem(config, n) -> {
//     dx, dt, start, stable,
//     stepper(dt) -> (u) => next u,
//     reference(t) -> the state to compare with,
//     measures?(u) -> numbers to show,
//     view?(u) -> the line to draw, where the state is not itself one
//     origin?  -> the position of the first node, if not 0
//     stationary?  true where a step is an iteration towards reference()
//     columns?  -> values in a row of a field that is not square
//     band?     -> [from, to] to shade behind the line, as fractions of it
//     mesh?(u)  -> {x, y, box}: where the nodes of a moving body now are
//     picture?(u) -> what drawPaths() in plot.mjs takes, in place of a line
//   }

import { maxError } from './measure.mjs';
import { createRun } from './run.mjs';

/** One run of a problem, at the config's number of cells. */
export function simulate(problem, config) {
  const p = problem(config, config.cells);
  const run = createRun(p.start, p.stepper(p.dt), p.dt);
  let cached = null;
  const reference = () => {
    // An equation without time has the one answer from the outset.
    if (run.steps === 0 && !p.stationary) return p.start;
    if (cached?.steps !== run.steps) cached = { steps: run.steps, values: p.reference(run.time) };
    return cached.values;
  };
  return Object.assign(run, {
    config,
    dx: p.dx,
    start: p.start,
    stable: p.stable,
    view: p.view,
    origin: p.origin,
    columns: p.columns,
    band: p.band,
    mesh: p.mesh,
    picture: p.picture,
    problem: p,
    reference,
    measure: () => ({ error: maxError(run.u, reference()), ...p.measures?.(run.u) }),
  });
}

/** The maximum error at the given time on each grid. */
export function converge(problem, config, time, grids) {
  return grids.map((n) => {
    const p = problem(config, n);
    const steps = Math.max(1, Math.ceil(time / p.dt - 1e-9));
    const next = p.stepper(time / steps);
    let u = p.start;
    for (let i = 0; i < steps; i++) u = next(u);
    return { n, dx: p.dx, steps, error: maxError(u, p.reference(time)) };
  });
}
