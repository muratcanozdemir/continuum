// One Gaussian, started under many equations. Every panel is the run of another
// lab, on [0, 1] with its ends joined, and keeps that lab's own reference.

import { createSimulation as advection } from '../advection/simulation.mjs';
import { createSimulation as heat } from '../heat/simulation.mjs';
import { createSimulation as wave } from '../wave/simulation.mjs';
import { createSimulation as telegraph } from '../telegraph/simulation.mjs';
import { createSimulation as burgers } from '../burgers/simulation.mjs';
import { problem as fisher } from '../fisher/problem.mjs';
import { problem as kleinGordon } from '../klein-gordon/problem.mjs';
import { problem as kdv } from '../kdv/problem.mjs';
import { splitStep } from '../schrodinger/solver.mjs';
import { freePacket } from '../schrodinger/exact.mjs';
import { simulate } from '../problem.mjs';
import { createRun } from '../run.mjs';
import { sample } from '../initial.mjs';

export const DEFAULTS = { width: 0.06, cells: 128 };

// ANCHOR: start
/** The start they all share: a bump of height 1 and width w in the middle. */
export const gaussian = (w) => (s) => Math.exp(-((s - 0.5) ** 2) / (2 * w * w));
// ANCHOR_END: start

const size = (state, n) => Float64Array.from({ length: n }, (_, i) => Math.hypot(state[i], state[n + i]));

/** |psi| of a free packet: psi starts as the Gaussian itself. */
function schrodinger({ width, cells }) {
  const sigma = width / Math.SQRT2;
  const peak = (2 * Math.PI * sigma * sigma) ** 0.25;
  const packet = freePacket(0.5, 0, sigma);
  const at = (t) => {
    const out = new Float64Array(2 * cells);
    for (let i = 0; i < cells; i++) {
      // On a ring the packet meets its own tails coming round.
      for (let m = -6; m <= 6; m++) {
        const [re, im] = packet(i / cells + m, t);
        out[i] += peak * re;
        out[cells + i] += peak * im;
      }
    }
    return out;
  };
  const dt = 0.0001;
  const run = createRun(at(0), splitStep(new Float64Array(cells), 1, dt), dt);
  return Object.assign(run, { reference: () => at(run.time), view: (state) => size(state, cells) });
}

/** KdV lives on a length of 40: the unit interval, stretched. */
function korteweg({ width, cells }) {
  // That lab doubles what is drawn.
  const drawn = sample((s) => gaussian(width)(s) / 2, 512);
  return simulate(kdv, { initial: 'drawn', drawn, cells, step: 2 });
}

/**
 * pace is how much of its own time an equation gets while the shared clock runs
 * from 0 to 1, so that each has something to show.
 */
export const PANELS = [
  {
    key: 'advection',
    title: 'Advection',
    law: 'u_t + c u_x = 0',
    does: 'carries it, unchanged',
    pace: 1,
    make: ({ drawn, cells }) => advection({ initial: 'drawn', drawn, cells, scheme: 'lax-wendroff', velocity: 0.5 }),
  },
  {
    key: 'heat',
    title: 'Heat',
    law: 'u_t = α u_xx',
    does: 'spreads and lowers it',
    pace: 1,
    make: ({ drawn, cells }) => heat({ initial: 'drawn', drawn, cells, boundary: 'periodic', scheme: 'crank-nicolson', r: 1 }),
  },
  {
    key: 'wave',
    title: 'Wave',
    law: 'u_tt = c² u_xx',
    does: 'splits it in two',
    pace: 0.6,
    make: ({ drawn, cells }) => wave({ initial: 'drawn', drawn, cells, boundary: 'periodic' }),
  },
  {
    key: 'telegraph',
    title: 'Telegraph',
    law: 'u_tt + a u_t = c² u_xx',
    does: 'splits it, fading',
    pace: 0.6,
    make: ({ drawn, cells }) => telegraph({ initial: 'drawn', drawn, cells, boundary: 'periodic', motion: 'released' }),
  },
  {
    key: 'klein-gordon',
    title: 'Klein-Gordon',
    law: 'u_tt = c² u_xx - m² u',
    does: 'splits it, and leaves a wake',
    pace: 0.6,
    make: ({ drawn, cells }) => simulate(kleinGordon, { initial: 'drawn', drawn, cells, motion: 'released' }),
  },
  {
    key: 'burgers',
    title: 'Burgers',
    law: 'u_t + u u_x = 0',
    does: 'steepens it into a shock',
    pace: 0.5,
    make: ({ drawn, cells }) => burgers({ initial: 'drawn', drawn, cells }),
  },
  {
    key: 'fisher',
    title: 'Fisher-KPP',
    law: 'u_t = D u_xx + r u (1 - u)',
    does: 'grows it into two fronts',
    pace: 1,
    make: ({ drawn, cells }) => simulate(fisher, { initial: 'drawn', drawn, cells, boundary: 'periodic' }),
  },
  {
    key: 'kdv',
    title: 'Korteweg-de Vries',
    law: 'u_t + 6 u u_x + u_xxx = 0',
    does: 'breaks it into solitons',
    pace: 4,
    make: korteweg,
  },
  {
    key: 'schrodinger',
    title: 'Schrödinger',
    law: 'i ψ_t = -ψ_xx / 2 (|ψ| shown)',
    does: 'spreads it, keeping its probability',
    pace: 0.012,
    make: schrodinger,
  },
];

/** The nine runs, all from the same Gaussian. */
export function start(options = {}) {
  const config = { ...DEFAULTS, ...options };
  const drawn = sample(gaussian(config.width), 512);
  return PANELS.map((panel) => {
    const run = panel.make({ ...config, drawn });
    const view = run.view ?? ((state) => state);
    // A ring of n nodes is drawn with the first one again at the end.
    const line = (state) => {
      const values = view(state);
      return values.length % 2 ? values : Float64Array.from([...values, values[0]]);
    };
    const first = line(run.u);
    return {
      ...panel,
      run,
      start: first,
      /** Steps to where the shared clock says. */
      to(clock) {
        run.advance(Math.round((panel.pace * clock) / run.dt) - run.steps);
      },
      now: () => line(run.u),
      reference: () => (run.steps === 0 ? first : line(run.reference())),
      /** The mean distance from the reference. */
      error() {
        const [a, b] = [this.now(), this.reference()];
        return a.reduce((sum, v, i) => sum + Math.abs(v - b[i]), 0) / a.length;
      },
    };
  });
}

/** Each panel's error at clock 1, on grids one twice as fine as the other. */
export function study(grids = [128, 256]) {
  const all = grids.map((cells) =>
    start({ cells }).map((panel) => {
      panel.to(1);
      return panel.error();
    }),
  );
  return PANELS.map(({ title }, i) => ({ title, errors: all.map((errors) => errors[i]) }));
}
