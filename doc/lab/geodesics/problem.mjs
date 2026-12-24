// The cases as problems for problem.mjs, with what to draw of each.

import { eachGrid } from '../progress.mjs';
import { HORIZON, energy, stepper } from './solver.mjs';
import { orbit, ray } from './exact.mjs';

export const DEFAULTS = { initial: 'precess', scheme: 'leapfrog', periapsis: 8, apoapsis: 24, impact: 6, radius: 7, step: 0.25 };

export const CASES = {
  precess: { label: 'An orbit that does not close' },
  light: { label: 'Light passing by' },
  circle: { label: 'A circle, nudged inwards' },
};

const START = 40; // how far away the light starts
const TRAIL = 8000;
const SPACING = 0.2; // between points of a trail

const place = ([r, , phi]) => [r * Math.cos(phi), r * Math.sin(phi)];

/** Where a path starts, its constants, and what is known about it. */
function setup(c) {
  if (c.initial === 'precess') {
    const known = orbit(c.periapsis, c.apoapsis);
    return { path: { L: known.L, E: known.E, massive: true }, start: [c.periapsis, 0, 0, 0], known, half: 1.15 * c.apoapsis };
  }
  if (c.initial === 'circle') {
    const r = c.radius;
    const L = r / Math.sqrt(r - 3);
    const v = -0.002;
    const E = Math.sqrt(energy(L, true)([r, v]));
    return { path: { L, E, massive: true }, start: [r, v, 0, 0], known: null, half: 1.6 * r };
  }
  const b = c.impact;
  // A ray that escapes comes in parallel to the x axis; one that does not is aimed the same way.
  const known = b > 3 * Math.sqrt(3) + 1e-9 ? ray(b) : null;
  const tail = known ? known.tail(START) : Math.asin(b / START);
  const v = -Math.sqrt(1 - (1 - HORIZON / START) * ((b * b) / (START * START)));
  return { path: { L: -b, E: 1, massive: false }, start: [START, v, Math.PI - tail, 0], known, half: 25 };
}

/** The path the same start would take under Newton, for comparison. */
function newton(c) {
  if (c.initial === 'light') return [[-60, c.impact], [60, c.impact]];
  const [rp, ra] = c.initial === 'precess' ? [c.periapsis, c.apoapsis] : [c.radius, c.radius];
  const e = (ra - rp) / (ra + rp);
  return Array.from({ length: 241 }, (_, i) => {
    const phi = (i / 240) * 2 * Math.PI;
    const r = (rp * (1 + e)) / (1 + e * Math.cos(phi));
    return [r * Math.cos(phi), r * Math.sin(phi)];
  });
}

export function problem(config) {
  const c = { ...DEFAULTS, ...config };
  const { path, start, known, half } = setup(c);
  const u0 = Float64Array.from(start);
  const conserved = energy(path.L, path.massive);
  const E2 = conserved(u0);

  // A path that remembers where it has been, and its closest approaches.
  const follow = (scheme, h) => {
    const trail = [place(u0)];
    const approaches = [0];
    const next = stepper(scheme, path, h);
    const followed = {
      trail,
      approaches,
      now: u0,
      step(u) {
        const out = next(u);
        followed.now = out;
        if (out !== u) {
          const [at, last] = [place(out), trail.at(-1)];
          if (Math.hypot(at[0] - last[0], at[1] - last[1]) >= SPACING) trail.push(at);
          if (trail.length > TRAIL) trail.shift();
          // dr/ds turns from falling to rising: the angle there, between the steps.
          if (u[1] < 0 && out[1] >= 0) approaches.push(u[2] + ((out[2] - u[2]) * u[1]) / (u[1] - out[1]));
        }
        return out;
      },
    };
    return followed;
  };

  let shown = null;
  // No formula in s: Runge-Kutta with a tenth of the step.
  const fine = follow('rk4', c.step / 10);
  let state = u0;
  let taken = 0;
  const reference = (s) => {
    for (const count = Math.round(s / (c.step / 10)); taken < count; taken++) state = fine.step(state);
    return state;
  };

  return {
    dx: c.step,
    dt: c.step,
    start: u0,
    stable: c.scheme !== 'euler',
    stepper(h) {
      shown = follow(c.scheme, h);
      return shown.step;
    },
    reference,
    known,
    path,
    picture: () => ({
      box: [-half, half, -half, half],
      discs: [{ r: HORIZON }],
      // Inside this radius no circle is stable; on the inner one light circles.
      rings: c.initial === 'light' ? [3] : [6],
      paths: [
        { points: newton(c), colour: '--initial', width: 1 },
        { points: shown?.trail ?? [], colour: '--numerical', width: 2.5 },
        { points: fine.trail, colour: '--exact', width: 1.5, dash: [6, 4] },
      ],
      dot: shown && place(shown.now),
    }),
    measures(u) {
      const [x, y] = place(u);
      const [a, b] = place(state);
      const out = {
        error: Math.hypot(x - a, y - b),
        r: u[0],
        far: u[3],
        drift: conserved(u) / E2 - 1,
        captured: u[0] < HORIZON + 0.05,
      };
      const seen = shown?.approaches ?? [];
      // The mean advance of the closest approach over the orbits so far.
      if (c.initial === 'precess' && seen.length > 1) out.advance = seen.at(-1) / (seen.length - 1) - 2 * Math.PI;
      // Once on the way out again, add what is still to come.
      if (c.initial === 'light' && known && u[1] > 0 && u[0] > known.closest + 1) out.bending = known.tail(u[0]) - u[2];
      return out;
    },
  };
}

/**
 * The distance from the exact place after one whole radial period, for more and
 * more steps: the path must be back at its closest, having swept the exact angle.
 */
export function study(config, grids = [200, 400, 800, 1600]) {
  const c = { ...DEFAULTS, ...config, initial: 'precess' };
  const known = orbit(c.periapsis, c.apoapsis);
  const exact = place([c.periapsis, 0, known.angle]);
  return eachGrid(grids, (n) => {
    const next = stepper(c.scheme, { L: known.L, E: known.E, massive: true }, known.period / n);
    let u = Float64Array.of(c.periapsis, 0, 0, 0);
    for (let i = 0; i < n; i++) u = next(u);
    const [x, y] = place(u);
    // The page's second column shows the step itself.
    return { n, dx: known.period / n, steps: (known.period / n).toFixed(3), error: Math.hypot(x - exact[0], y - exact[1]) };
  });
}
