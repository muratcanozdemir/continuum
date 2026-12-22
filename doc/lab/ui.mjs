// Wires the controls to a simulation and draws it.

import { BOUNDARIES, SCHEMES, stabilityLimit } from './heat.mjs';
import { INITIAL, interpolate, sample } from './initial.mjs';
import { DEFAULTS, createSimulation } from './simulation.mjs';
import { convergence, observedOrder } from './convergence.mjs';
import { drawConvergence, drawProfile, drawRod, profileScale } from './plot.mjs';

const DRAWN_NODES = 128;
const MAX_STEPS_PER_FRAME = 2000;

const $ = (id) => document.getElementById(id);
const form = $('controls');
const profileCanvas = $('profile');

let simulation;
let drawn = null;
let measured = null; // the last convergence rows, kept for redrawing
let playing = false;
let owed = 0; // simulated time not yet stepped through
let last = null;

const number = (name) => Number(form.elements[name].value);

function options() {
  return {
    initial: form.elements.initial.value,
    boundary: form.elements.boundary.value,
    scheme: form.elements.scheme.value,
    alpha: number('alpha'),
    length: number('rod'),
    cells: number('cells'),
    // The slider is logarithmic, so that the region near 1/2 is easy to reach.
    r: Number((10 ** number('r')).toFixed(3)),
    left: number('left'),
    right: number('right'),
    drawn,
  };
}

function limits() {
  const { boundary, left, right } = simulation.config;
  const ends = boundary === 'dirichlet' ? [left, right] : [];
  return { low: Math.min(0, ...ends) - 0.15, high: Math.max(1, ...ends) + 0.15 };
}

function draw() {
  const { u, start, config } = simulation;
  const reference = simulation.reference();
  const { low, high } = limits();
  drawProfile(profileCanvas, { start, u, reference, length: config.length, low, high });
  drawRod($('rod'), u, low, high);
  const { heat, error } = simulation.measure();
  $('time').textContent = simulation.time.toFixed(3);
  $('steps').textContent = simulation.steps;
  $('dt').textContent = simulation.dt.toPrecision(3);
  $('heat').textContent = simulation.blownUp ? '-' : heat.toFixed(5);
  $('error').textContent = simulation.blownUp ? '-' : error.toExponential(2);
}

function describe() {
  const { r, scheme, boundary } = simulation.config;
  const limit = stabilityLimit(SCHEMES[scheme]);
  $('r-value').textContent = r;
  $('alpha-value').textContent = number('alpha');
  $('cells-value').textContent = number('cells');
  for (const element of document.querySelectorAll('.ends')) element.hidden = boundary !== 'dirichlet';
  const status = $('status');
  status.classList.toggle('warn', !simulation.stable || simulation.blownUp);
  if (simulation.blownUp) status.textContent = 'Blown up. Lower r below the limit, or pick an implicit scheme, then Reset.';
  else if (!simulation.stable) status.textContent = `Unstable: r is above ${limit} for this scheme.`;
  else if (scheme === 'crank-nicolson' && r > 1) status.textContent = 'Stable, but at large r Crank-Nicolson rings around sharp features.';
  else status.textContent = 'Stable.';
}

function reset() {
  simulation = createSimulation(options());
  owed = 0;
  describe();
  draw();
}

function setPlaying(value) {
  playing = value;
  last = null;
  $('play').textContent = playing ? 'Pause' : 'Play';
  if (playing) requestAnimationFrame(tick);
}

function tick(now) {
  if (!playing) return;
  const elapsed = last === null ? 0 : Math.min((now - last) / 1000, 0.1);
  last = now;
  owed += elapsed * number('speed');
  const count = Math.min(Math.floor(owed / simulation.dt), MAX_STEPS_PER_FRAME);
  if (count > 0) {
    simulation.advance(count);
    // Drop what a capped frame could not do, so the debt does not grow.
    owed = Math.min(owed - count * simulation.dt, simulation.dt);
    draw();
    if (simulation.blownUp) {
      describe();
      setPlaying(false);
      return;
    }
  }
  requestAnimationFrame(tick);
}

function refine() {
  const { initial, boundary, scheme, alpha, length, left, right } = simulation.config;
  const profile = initial === 'drawn' ? interpolate(drawn) : INITIAL[initial].f;
  const time = 1;
  const rows = convergence({ scheme, initial: profile, boundary, length, alpha, time, left, right });
  measured = rows;
  $('convergence-result').hidden = false;
  drawConvergence($('convergence'), rows);
  $('order').textContent = observedOrder(rows).toFixed(2);
  $('rows').replaceChildren(
    ...rows.map((row) => {
      const tr = document.createElement('tr');
      for (const text of [row.n, row.steps, row.error.toExponential(2)]) {
        tr.append(Object.assign(document.createElement('td'), { textContent: text }));
      }
      return tr;
    }),
  );
}

// Drawing: dragging over the plot sets the initial temperature.
let stroke = null;

function paint(event) {
  const box = profileCanvas.getBoundingClientRect();
  const { low, high } = limits();
  const scale = profileScale(profileCanvas, low, high);
  const i = Math.round(scale.position(event.clientX - box.left) * DRAWN_NODES);
  const value = scale.value(event.clientY - box.top);
  // Fill in the nodes a fast pointer jumped over.
  const from = stroke ?? { i, value };
  const span = Math.abs(i - from.i);
  for (let k = 0; k <= span; k++) {
    const t = span === 0 ? 1 : k / span;
    drawn[Math.round(from.i + (i - from.i) * t)] = from.value + (value - from.value) * t;
  }
  stroke = { i, value };
  measured = null;
  $('convergence-result').hidden = true;
  reset();
}

profileCanvas.addEventListener('pointerdown', (event) => {
  setPlaying(false);
  const { initial } = simulation.config;
  drawn = initial === 'drawn' ? drawn : sample(INITIAL[initial].f, DRAWN_NODES);
  form.elements.initial.value = 'drawn';
  profileCanvas.setPointerCapture(event.pointerId);
  stroke = null;
  paint(event);
});
profileCanvas.addEventListener('pointermove', (event) => {
  if (stroke) paint(event);
});
for (const name of ['pointerup', 'pointercancel']) profileCanvas.addEventListener(name, () => (stroke = null));

function fill(select, entries) {
  select.replaceChildren(...entries.map(([value, label]) => new Option(label, value)));
}
fill(form.elements.initial, [...Object.entries(INITIAL).map(([key, { label }]) => [key, label]), ['drawn', 'Drawn by you']]);
fill(form.elements.boundary, BOUNDARIES.map((b) => [b, { dirichlet: 'Fixed ends (Dirichlet)', neumann: 'Insulated (Neumann)', periodic: 'Periodic (a ring)' }[b]]));
fill(form.elements.scheme, [
  ['ftcs', 'Explicit (FTCS)'],
  ['crank-nicolson', 'Crank-Nicolson'],
  ['backward-euler', 'Backward Euler'],
]);
for (const name of ['initial', 'boundary', 'scheme', 'alpha', 'cells', 'left', 'right']) form.elements[name].value = DEFAULTS[name];
form.elements.rod.value = DEFAULTS.length;
form.elements.r.value = Math.log10(DEFAULTS.r);

form.addEventListener('submit', (event) => event.preventDefault());
form.addEventListener('input', (event) => {
  if (event.target.name === 'speed') return;
  if (form.elements.initial.value === 'drawn' && drawn === null) drawn = new Float64Array(DRAWN_NODES + 1);
  measured = null;
  $('convergence-result').hidden = true;
  reset();
});
$('play').addEventListener('click', () => {
  if (!playing && simulation.blownUp) reset();
  setPlaying(!playing);
});
$('step').addEventListener('click', () => {
  setPlaying(false);
  simulation.advance(1);
  describe();
  draw();
});
$('reset').addEventListener('click', () => {
  setPlaying(false);
  reset();
});
$('refine').addEventListener('click', refine);
window.addEventListener('resize', () => {
  draw();
  if (measured) drawConvergence($('convergence'), measured);
});

reset();
document.body.dataset.ready = 'true';
