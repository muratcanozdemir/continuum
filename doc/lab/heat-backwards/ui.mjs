// The heat-backwards lab. Nothing marches by itself: each change of a control
// recovers the start afresh, and the clock shows that start led forward again.

import { drawProfile } from '../plot.mjs';
import { createMeasure } from '../measuring.mjs';
import { keepInAddress } from '../url.mjs';
import { forward, METHODS } from './solver.mjs';
import { DEFAULTS, SHAPES, modesAboveNoise, solve, waveContrast } from './problem.mjs';

const PER_SECOND = 0.3; // of the time of measurement, while playing

const $ = (id) => document.getElementById(id);
const form = $('controls');
const logarithmic = ['spread', 'noise', 'factor'];
let result;
let contrast;
let kept = ''; // the settings that the result was made with
let playing = false;
let last = null;

function config() {
  const out = {};
  for (const element of form.elements) {
    if (!element.name) continue;
    const number = Number(element.value);
    out[element.name] = Number.isNaN(number) ? element.value : number;
  }
  // Rounded so that equal positions give equal settings.
  for (const name of logarithmic) out[name] = Number((10 ** out[name]).toPrecision(2));
  return out;
}

const whole = (u) => [0, ...u, 0];
const percent = (x) => (x < 100 ? `${(100 * x).toPrecision(2)}%` : x.toExponential(1));
const strengthText = (method, strength) => {
  const { unit } = METHODS[method];
  if (unit === undefined) return 'none';
  if (unit === 'modes' || unit === 'steps') return `${strength} ${strength === 1 ? unit.slice(0, -1) : unit}`;
  return `${unit === 'lambda' ? 'λ' : 'ε'} = ${strength.toExponential(1)}`;
};

function status({ method, spread, noise }) {
  const modes = modesAboveNoise(spread, noise);
  if (method === 'march') return { warn: true, text: 'Blown up: each step back multiplies the finest wave, noise and all.' };
  if (method === 'plain') return { warn: true, text: 'Useless: the exact solution fits the noise, and divides it by almost nothing.' };
  if (result.error > 1) return { warn: true, text: 'Too little regularisation: the noise has taken over. Make it stronger.' };
  return { warn: false, text: `Holding. About ${modes} sine modes of equal size would stand above this noise.` };
}

function draw() {
  const settings = config();
  const { spread, clock } = settings;
  const later = clock * spread;
  const u = clock === 0 ? result.x : forward(result.x, later);
  // At the start itself the series would ripple about a jump.
  const reference = later === 0 ? whole(result.truth) : Array.from({ length: result.truth.length + 2 }, (_, i) => result.series(i / (result.truth.length + 1), later));
  const scale = { length: 1, low: -0.5, high: 1.5 };
  drawProfile($('profile'), { start: whole(result.b), u: whole(u), reference, ...scale });
  drawProfile($('fit'), { start: whole(result.b), u: whole(result.fit), reference: whole(result.clean), ...scale });
  drawProfile($('wave'), { start: contrast.b, u: contrast.x, reference: contrast.truth, ...scale, low: -0.75 });
}

function update() {
  const settings = config();
  $('spread-value').textContent = settings.spread;
  $('noise-value').textContent = percent(settings.noise);
  $('factor-value').textContent = `× ${settings.factor}`;
  $('clock-value').textContent = settings.clock.toFixed(2);
  form.elements.factor.disabled = METHODS[settings.method].unit === undefined;
  const key = JSON.stringify({ ...settings, clock: 0 });
  if (key !== kept) {
    kept = key;
    result = solve(settings);
    contrast = waveContrast(settings);
    stopMeasuring();
    $('convergence-result').hidden = true;
    $('error').textContent = percent(result.error);
    $('strength').textContent = strengthText(settings.method, result.strength);
    $('wave-error').textContent = percent(contrast.error);
    const { text, warn } = status(settings);
    $('status').classList.toggle('warn', warn);
    $('status').textContent = text;
  }
  draw();
}

function setPlaying(next) {
  playing = next;
  last = null;
  $('play').textContent = playing ? 'Pause' : 'Run it forward';
  if (playing) requestAnimationFrame(tick);
}

function tick(now) {
  if (!playing) return;
  const elapsed = last === null ? 0 : Math.min((now - last) / 1000, 0.1);
  last = now;
  const clock = Math.min(Number(form.elements.clock.value) + elapsed * PER_SECOND, 1);
  form.elements.clock.value = clock;
  update();
  if (clock === 1) {
    setPlaying(false);
    address.remember();
  } else requestAnimationFrame(tick);
}

function show(rows) {
  const settings = config();
  $('rows').replaceChildren(
    ...rows.map(({ level, error, strength }) => {
      const tr = document.createElement('tr');
      for (const text of [percent(level), strengthText(settings.method, strength), percent(error)]) {
        tr.append(Object.assign(document.createElement('td'), { textContent: text }));
      }
      return tr;
    }),
  );
  $('convergence-result').hidden = false;
}

form.elements.initial.replaceChildren(...Object.entries(SHAPES).map(([key, { label }]) => new Option(label, key)));
form.elements.method.replaceChildren(...Object.entries(METHODS).map(([key, { label }]) => new Option(label, key)));
for (const [name, value] of Object.entries(DEFAULTS)) {
  form.elements[name].value = logarithmic.includes(name) ? Math.log10(value) : value;
}
const address = keepInAddress(form);
address.restore();

window.addEventListener('hashchange', () => {
  setPlaying(false);
  address.restore();
  update();
});
form.addEventListener('submit', (event) => event.preventDefault());
form.addEventListener('input', () => {
  setPlaying(false);
  address.remember();
  update();
});
$('play').addEventListener('click', () => {
  if (!playing && Number(form.elements.clock.value) === 1) form.elements.clock.value = 0;
  setPlaying(!playing);
});
$('reset').addEventListener('click', () => {
  setPlaying(false);
  form.elements.clock.value = 0;
  address.remember();
  update();
});
const stopMeasuring = createMeasure($('refine'), config, show);
// The canvases take their colours when drawn, so a change of theme redraws.
window.addEventListener('resize', draw);
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', draw);

update();
document.body.dataset.ready = 'true';
