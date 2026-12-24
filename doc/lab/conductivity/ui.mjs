// The unknown-material lab. Each change of a control recovers the conductivity
// afresh from the same experiments.

import { drawProfile } from '../plot.mjs';
import { createMeasure } from '../measuring.mjs';
import { keepInAddress } from '../url.mjs';
import { DEFAULTS, EXPERIMENTS, METHODS, SHAPES, solve } from './problem.mjs';

const DEAF = 0.1; // of the most any element is heard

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
  out.factor = Number((10 ** out.factor).toPrecision(2));
  return out;
}

const percent = (x) => (!Number.isFinite(x) || x >= 100 ? 'off the scale' : `${Number((100 * x).toPrecision(2))}%`);
const adjustable = (method) => Boolean(METHODS[method].smooth || METHODS[method].damped);

/** The longest stretch of elements that the readings hardly hear, as fractions. */
function deaf(heard) {
  let best;
  let from = null;
  for (let e = 0; e <= heard.length; e++) {
    if (e < heard.length && heard[e] < DEAF) from ??= e;
    else if (from !== null) {
      if (!best || e - from > best[1] - best[0]) best = [from, e];
      from = null;
    }
  }
  return best?.map((e) => e / heard.length);
}

function draw() {
  const { truth, a, heard, data, fit } = result;
  const band = deaf(heard);
  const finite = (values) => values.map((v) => (Number.isFinite(v) ? v : 1e9));
  drawProfile($('profile'), { start: truth.map(() => 1), u: finite(a), reference: truth, length: 1, low: 0, high: 3, band });
  const { right, clean, readings } = data.at(-1);
  const whole = (values) => [0, ...values, right];
  const high = Math.max(0.2, 1.15 * Math.max(...clean));
  drawProfile($('reading'), { start: whole(readings), u: fit ? finite(fit) : whole(readings), reference: whole(clean), length: 1, low: 0, high });
  drawProfile($('heard'), { start: heard.map(() => DEAF), u: heard, reference: heard, length: 1, low: 0, high: 1, band });
}

function status({ method, experiment }) {
  if (!(result.error < 0.5)) return { warn: true, text: 'Lost: where the slope of u vanishes the data say nothing, and nothing holds the answer there.' };
  if (!METHODS[method].smooth && !METHODS[method].damped) return { warn: true, text: 'Unregularised: it fits or divides the noise too.' };
  if (experiment !== 'both') return { warn: false, text: 'Holding. In the shaded stretch the readings hardly depend on a: what is shown there is a guess.' };
  return { warn: false, text: 'Holding. The two experiments are flat in different places, so each covers for the other.' };
}

function update() {
  const settings = config();
  $('noise-value').textContent = percent(settings.noise);
  $('factor-value').textContent = `× ${settings.factor}`;
  form.elements.factor.disabled = !adjustable(settings.method);
  result = solve(settings);
  $('error').textContent = percent(result.error);
  $('misfit').textContent = Number.isFinite(result.misfit) ? `${(result.misfit / result.size).toPrecision(2)} of the noise` : '-';
  $('passes').textContent = result.passes ?? '-';
  $('lambda').textContent = result.lambda === undefined ? '-' : result.lambda.toExponential(1);
  const { text, warn } = status(settings);
  $('status').classList.toggle('warn', warn);
  $('status').textContent = text;
  stopMeasuring();
  $('convergence-result').hidden = true;
  draw();
}

function show(rows) {
  $('rows').replaceChildren(
    ...rows.map(({ level, error }) => {
      const tr = document.createElement('tr');
      for (const text of [percent(level), percent(error)]) tr.append(Object.assign(document.createElement('td'), { textContent: text }));
      return tr;
    }),
  );
  $('convergence-result').hidden = false;
}

const options = (from) => Object.entries(from).map(([key, { label }]) => new Option(label, key));
form.elements.initial.replaceChildren(...options(SHAPES));
form.elements.experiment.replaceChildren(...options(EXPERIMENTS));
form.elements.method.replaceChildren(...options(METHODS));
for (const [name, value] of Object.entries(DEFAULTS)) {
  form.elements[name].value = name === 'noise' || name === 'factor' ? Math.log10(value) : value;
}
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
// The canvases take their colours when drawn, so a change of theme redraws.
window.addEventListener('resize', draw);
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', draw);

update();
document.body.dataset.ready = 'true';
