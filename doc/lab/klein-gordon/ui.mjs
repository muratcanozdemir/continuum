// What the Klein-Gordon lab adds to the shared page.

import { initialChoices, startLab } from '../app.mjs';
import { converge, simulate, stableConfig } from '../problem.mjs';
import { drawCurves } from '../plot.mjs';
import { SCHEMES, frequency, groupSpeed, schemeFrequency } from './solver.mjs';
import { SHAPES } from './initial.mjs';
import { DEFAULTS, problem } from './problem.mjs';

startLab({
  shapes: SHAPES,
  defaults: { ...DEFAULTS, wavespeed: DEFAULTS.speed, rod: DEFAULTS.length, speed: 0.5 },
  selects: {
    initial: initialChoices(SHAPES),
    motion: [['released', 'Released from rest'], ['right', 'Sent right'], ['left', 'Sent left']],
    boundary: [['periodic', 'Periodic (a ring)'], ['short', 'Fixed ends'], ['open', 'Free ends']],
    scheme: [['leapfrog', 'Leapfrog'], ['average-acceleration', 'Average acceleration (implicit)']],
  },
  options: (number, value, drawn) => ({
    initial: value('initial'),
    motion: value('motion'),
    boundary: value('boundary'),
    scheme: value('scheme'),
    speed: number('wavespeed'),
    m: number('m'),
    length: number('rod'),
    cells: number('cells'),
    courant: number('courant'),
    drawn,
  }),
  create: (config) => simulate(problem, config),
  limits: () => ({ low: -1.15, high: 1.15 }),
  describe({ config, stable, blownUp }) {
    for (const element of document.querySelectorAll('.ring')) element.hidden = config.boundary !== 'periodic';
    const warn = !stable || blownUp;
    if (blownUp) return { warn, text: 'Blown up. Lower C or take the implicit scheme, then Reset.' };
    if (!stable) return { warn, text: 'Unstable: C is too large for leapfrog at this mass.' };
    // The packet has 12 waves in the length.
    const speed = groupSpeed((2 * Math.PI * 12) / config.length, config.speed, config.m);
    return { warn, text: `Stable. The packet should travel at ${speed.toFixed(3)}.` };
  },
  measure: (config) => converge(problem, stableConfig(problem, config, 512, 'courant', DEFAULTS.courant), 1, [64, 128, 256, 512]),
  redraw({ config, dt, dx }) {
    const { speed, m, courant, scheme } = config;
    const thetas = Array.from({ length: 101 }, (_, i) => (Math.PI * i) / 100);
    const exact = thetas.map((t) => frequency(t / dx, speed, m));
    const numerical = thetas.map((t) => schemeFrequency(t, { courant, m, dt, weight: SCHEMES[scheme] }));
    drawCurves(
      document.getElementById('dispersion'),
      [{ values: numerical, colour: '--numerical' }, { values: exact, colour: '--exact', dash: [6, 4] }],
      Math.max(...exact) * 1.05,
    );
  },
});
