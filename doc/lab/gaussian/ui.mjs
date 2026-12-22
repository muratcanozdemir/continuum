// Nine panels and one clock.

import { drawProfile } from '../plot.mjs';
import { keepInAddress } from '../url.mjs';
import { DEFAULTS, start } from './panels.mjs';

const PER_SECOND = 0.12; // of the shared clock, while playing

const $ = (id) => document.getElementById(id);
const form = $('controls');
let panels;
let clock = 0;
let playing = false;
let last = null;

const canvases = [];

function build() {
  panels = start({ width: Number(form.elements.width.value) });
  $('width-value').textContent = form.elements.width.value;
  $('panels').replaceChildren(
    ...panels.map((panel, i) => {
      const figure = document.createElement('figure');
      const canvas = Object.assign(document.createElement('canvas'), { role: 'img' });
      canvas.setAttribute('aria-label', `${panel.title}: the computed line and its reference`);
      canvases[i] = canvas;
      figure.append(
        Object.assign(document.createElement('h2'), { textContent: panel.title }),
        Object.assign(document.createElement('code'), { textContent: panel.law }),
        canvas,
        Object.assign(document.createElement('figcaption'), { textContent: `It ${panel.does}. ` }),
      );
      const error = Object.assign(document.createElement('span'), { id: `error-${panel.key}` });
      figure.querySelector('figcaption').append('Mean error ', error);
      return figure;
    }),
  );
}

function show(next) {
  // No run goes backwards: an earlier time starts them again.
  if (next < clock) build();
  clock = next;
  form.elements.clock.value = clock;
  $('clock-value').textContent = clock.toFixed(2);
  panels.forEach((panel, i) => {
    panel.to(clock);
    drawProfile(canvases[i], {
      start: panel.start,
      u: panel.now(),
      reference: panel.reference(),
      length: 1,
      low: -0.5,
      high: 1.5,
    });
    $(`error-${panel.key}`).textContent = panel.error().toExponential(1);
  });
}

function setPlaying(next) {
  playing = next;
  last = null;
  $('play').textContent = playing ? 'Pause' : 'Play';
  if (playing) requestAnimationFrame(tick);
}

function tick(now) {
  if (!playing) return;
  const elapsed = last === null ? 0 : Math.min((now - last) / 1000, 0.1);
  last = now;
  show(Math.min(clock + elapsed * PER_SECOND, 1));
  if (clock === 1) setPlaying(false);
  else requestAnimationFrame(tick);
}

function reset() {
  setPlaying(false);
  clock = 0;
  build();
  show(0);
  address.remember();
}

form.elements.width.value = DEFAULTS.width;
const address = keepInAddress(form);

/** Starts again as the address says. */
function open() {
  setPlaying(false);
  address.restore();
  const at = Number(form.elements.clock.value);
  clock = 0;
  build();
  show(at);
}
window.addEventListener('hashchange', open);
form.addEventListener('submit', (event) => event.preventDefault());
form.addEventListener('input', (event) => {
  setPlaying(false);
  if (event.target.name === 'width') reset();
  else {
    show(Number(event.target.value));
    address.remember();
  }
});
$('play').addEventListener('click', () => {
  if (!playing && clock === 1) reset();
  setPlaying(!playing);
});
$('reset').addEventListener('click', reset);
// The canvases take their colours when drawn, so a change of theme redraws.
window.addEventListener('resize', () => show(clock));
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => show(clock));

open();
document.body.dataset.ready = 'true';
