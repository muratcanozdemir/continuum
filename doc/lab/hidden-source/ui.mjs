// The hidden-source lab: the plate with its sensors, and what each method makes
// of their readings.

import { drawField } from '../plot.mjs';
import { createMeasure } from '../measuring.mjs';
import { keepInAddress } from '../url.mjs';
import { CELLS } from './solver.mjs';
import { COUNTS, DEFAULTS, LAYOUTS, SHAPES, solve } from './problem.mjs';

const SIDE = CELLS + 1;

const $ = (id) => document.getElementById(id);
const form = $('controls');
let result;

function config() {
  const out = {};
  for (const element of form.elements) {
    if (!element.name) continue;
    const number = Number(element.value);
    out[element.name] = Number.isNaN(number) ? element.value : number;
  }
  out.noise = Number((10 ** out.noise).toPrecision(2));
  return out;
}

/** A field over all the nodes from the values at the inner ones. */
function padded(x) {
  const out = new Float64Array(SIDE * SIDE);
  x.forEach((value, k) => (out[(Math.floor(k / (CELLS - 1)) + 1) * SIDE + (k % (CELLS - 1)) + 1] = value));
  return out;
}

/** Draws a field, then marks on it: rings at the true sources, dots at places. */
function picture(canvas, values, high, { rings = [], dots = [] }) {
  drawField(canvas, values, 0, high, SIDE);
  const g = canvas.getContext('2d');
  const { width, height } = canvas.getBoundingClientRect();
  // Node i is at the middle of pixel i of the SIDE that are drawn.
  const across = (x) => ((x * CELLS + 0.5) / SIDE) * width;
  const up = (y) => height - ((y * CELLS + 0.5) / SIDE) * height;
  g.strokeStyle = g.fillStyle = 'white';
  g.lineWidth = 1.5;
  for (const { x, y } of rings) {
    g.beginPath();
    g.arc(across(x), up(y), 9, 0, 2 * Math.PI);
    g.stroke();
  }
  for (const [i, j] of dots) {
    g.beginPath();
    g.arc(across(i / CELLS), up(j / CELLS), 3, 0, 2 * Math.PI);
    g.fill();
  }
}

function draw() {
  const temperature = Float64Array.from({ length: SIDE * SIDE }, (_, k) => result.series((k % SIDE) / CELLS, Math.floor(k / SIDE) / CELLS));
  picture($('temperature'), temperature, Math.max(...temperature), { dots: result.places });
  for (const method of ['tikhonov', 'sparse']) {
    const { x } = result[method];
    picture($(method), padded(x), Math.max(...x), { rings: result.sources });
  }
}

function report(method) {
  const { found, missed } = result[method];
  $(`${method}-found`).textContent = `${found.length} of ${result.sources.length}`;
  $(`${method}-missed`).textContent = missed.toFixed(3);
  $(`${method}-total`).textContent = found.reduce((sum, s) => sum + s.strength, 0).toFixed(2);
}

function status() {
  const { found, missed } = result.sparse;
  if (found.length === result.sources.length && missed < 0.02) return { warn: false, text: 'Sparsity finds every source. Tikhonov smears them towards the sensors.' };
  return { warn: true, text: 'These sensors do not settle it: sparsity fits the readings with the wrong sources.' };
}

function update() {
  const settings = config();
  $('noise-value').textContent = `${Number((100 * settings.noise).toPrecision(2))}%`;
  result = solve(settings);
  report('tikhonov');
  report('sparse');
  $('truth').textContent = result.sources.map((s) => s.strength).reduce((a, b) => a + b).toFixed(2);
  const { text, warn } = status();
  $('status').classList.toggle('warn', warn);
  $('status').textContent = text;
  stopMeasuring();
  $('convergence-result').hidden = true;
  draw();
}

function show(rows) {
  $('rows').replaceChildren(
    ...rows.map(({ sensors, tikhonov, sparse }) => {
      const tr = document.createElement('tr');
      for (const text of [sensors, tikhonov.toFixed(3), sparse.toFixed(3)]) {
        tr.append(Object.assign(document.createElement('td'), { textContent: text }));
      }
      return tr;
    }),
  );
  $('convergence-result').hidden = false;
}

const options = (entries) => entries.map(([key, label]) => new Option(label, key));
form.elements.initial.replaceChildren(...options(Object.entries(SHAPES).map(([key, { label }]) => [key, label])));
form.elements.layout.replaceChildren(...options(Object.entries(LAYOUTS)));
form.elements.sensors.replaceChildren(...options(COUNTS.map((n) => [n, n])));
for (const [name, value] of Object.entries(DEFAULTS)) form.elements[name].value = name === 'noise' ? Math.log10(value) : value;
const address = keepInAddress(form);
address.restore();

window.addEventListener('hashchange', () => {
  address.restore();
  update();
});
form.addEventListener('submit', (event) => event.preventDefault());
form.addEventListener('input', () => {
  address.remember();
  update();
});
const stopMeasuring = createMeasure($('refine'), config, show);
window.addEventListener('resize', draw);

update();
document.body.dataset.ready = 'true';
