// What the tracer lab adds to the shared page: arrows for the flow.

import { initialChoices, startLab } from '../app.mjs';
import { simulate } from '../problem.mjs';
import { PLANE_SHAPES } from '../plane.mjs';
import { FIELDS } from './fields.mjs';
import { DEFAULTS, problem } from './problem.mjs';

const ARROWS = 12; // a side

/** Arrows over the picture, the longest as long as the space between two. */
function arrows(canvas, velocity, t) {
  const g = canvas.getContext('2d');
  const { width, height } = canvas.getBoundingClientRect();
  const places = Array.from({ length: ARROWS * ARROWS }, (_, k) => [((k % ARROWS) + 0.5) / ARROWS, (Math.floor(k / ARROWS) + 0.5) / ARROWS]);
  // Their lengths are by the fastest there is at the start, so that a flow that dies down is seen to.
  const top = Math.max(...places.map(([x, y]) => Math.hypot(...velocity(x, y, 0)))) || 1;
  g.strokeStyle = g.fillStyle = 'white';
  g.lineWidth = 1;
  for (const [x, y] of places) {
    const [a, b] = velocity(x, y, t);
    const [dx, dy] = [(a / top / ARROWS) * width, (-b / top / ARROWS) * height];
    const [px, py] = [x * width, (1 - y) * height];
    g.beginPath();
    g.moveTo(px - dx / 2, py - dy / 2);
    g.lineTo(px + dx / 2, py + dy / 2);
    g.stroke();
    g.beginPath();
    g.arc(px + dx / 2, py + dy / 2, 1.5, 0, 2 * Math.PI);
    g.fill();
  }
}

startLab({
  plane: true,
  shapes: PLANE_SHAPES,
  defaults: { ...DEFAULTS, speed: 0.5 },
  selects: {
    initial: initialChoices(PLANE_SHAPES),
    flow: Object.entries(FIELDS).map(([key, { label }]) => [key, label]),
    scheme: [['upwind', 'Upwind'], ['linear', 'Along the paths, linear'], ['cubic', 'Along the paths, cubic']],
  },
  create: (config) => simulate(problem, config),
  limits: ({ initial }) => ({ low: initial === 'two' || initial === 'mode' ? -1 : 0, high: 1 }),
  describe({ stable, blownUp }) {
    const warn = !stable || blownUp;
    if (blownUp) return { warn, text: 'Blown up. Keep C at 1 or below, or follow the paths, then Reset.' };
    if (!stable) return { warn, text: 'Unstable: upwind needs C at most 1.' };
    return { warn, text: 'Stable.' };
  },
  frame: (run) => arrows(document.getElementById('profile'), run.problem.velocity, run.time),
});
