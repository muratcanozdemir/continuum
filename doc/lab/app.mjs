// What every lab does with its page: reads the controls, plays the run in time,
// lets a start be drawn, and measures convergence. Each lab says what is its own.

import { INITIAL, sample } from './initial.mjs';
import { ARROWS, moved, raise } from './keys.mjs';
import { observedOrder } from './measure.mjs';
import { createMeasure } from './measuring.mjs';
import { createPace } from './pace.mjs';
import { drawConvergence, drawField, drawMesh, drawPaths, drawProfile, drawRod, drawTriangles, profileScale } from './plot.mjs';
import { DRAWN, brush, samplePlane } from './plane.mjs';
import { keepInAddress } from './url.mjs';

const DRAWN_NODES = 128;

/**
 * Starts a lab.
 *
 * shapes       the initial conditions to choose from, if not the shared ones
 * defaults     values of the controls, by name
 * selects      for each select to fill, its [value, label] pairs
 * options      (number, value, drawn) -> the options of a run
 * create       options -> a run
 * limits       (config, run) -> { low, high } of the plot
 * describe     (run) -> { text, warn }; also shows what depends on the controls
 * readouts     run -> { id of an element: text }
 * redraw       optional (run), for drawings of the lab's own, on each reset
 * frame        optional (run), for those that change as it runs
 * plane        true where the state is a field over the unit square
 * drawable     false where there is no start to draw
 */
export function startLab({
  shapes = INITIAL,
  defaults,
  selects,
  options,
  create,
  limits,
  describe,
  readouts = plainReadouts,
  redraw = () => {},
  frame = () => {},
  // A lab over a square draws fields, not lines, and paints with a brush.
  plane = false,
  drawable = true,
}) {
  const $ = (id) => document.getElementById(id);
  const form = $('controls');
  const profileCanvas = $('profile');

  let run;
  let drawn = null;
  let measured = null; // the last convergence rows, kept for redrawing
  let playing = false;
  let owed = 0; // simulated time not yet stepped through
  let last = null;
  const pace = createPace();
  // Said where the device cannot keep up with the speed asked for.
  const lag = Object.assign(document.createElement('p'), { id: 'lag', className: 'note', hidden: true });
  lag.textContent = 'Running slower than the speed chosen: these steps are as fast as this device manages.';
  $('status').after(lag);

  const value = (name) => form.elements[name].value;
  const number = (name) => Number(value(name));

  function draw() {
    const { config } = run;
    // A state need not be a line: a lab may say which one to draw.
    const view = run.view ?? ((state) => state);
    const [u, start, reference] = [run.u, run.start, run.reference()].map(view);
    const { low, high } = limits(config, run);
    if (run.picture) {
      // A path is not a state along a line: the lab says what to draw.
      drawPaths(profileCanvas, run.picture(run.u));
    } else if (run.triangles) {
      drawTriangles(profileCanvas, run.triangles, u, low, high);
      drawTriangles($('rod'), run.triangles, reference, low, high);
    } else if (run.mesh) {
      // A body that moves is drawn where it now is.
      for (const [id, state, values] of [['profile', run.u, u], ['rod', run.reference(), reference]]) {
        drawMesh(id === 'rod' ? $('rod') : profileCanvas, { ...run.mesh(state), values, columns: run.columns, low, high });
      }
    } else if (plane) {
      drawField(profileCanvas, u, low, high, run.columns);
      drawField($('rod'), reference, low, high, run.columns);
    } else {
      drawProfile(profileCanvas, { start, u, reference, length: config.length ?? 1, origin: run.origin, low, high, band: run.band });
      drawRod($('rod'), u, low, high);
    }
    for (const [id, text] of Object.entries(readouts(run))) $(id).textContent = text;
    frame(run);
    if (drawable && document.activeElement === profileCanvas) showCursor();
  }

  function status() {
    for (const output of form.querySelectorAll('output')) {
      const name = output.id.replace(/-value$/, '');
      // A logarithmic slider shows what its position stands for.
      output.textContent = form.elements[name].dataset.log === undefined ? value(name) : run.config[name];
    }
    const { text, warn } = describe(run);
    $('status').classList.toggle('warn', warn);
    $('status').textContent = text;
  }

  function forget() {
    stopMeasuring();
    measured = null;
    $('convergence-result').hidden = true;
  }

  function reset() {
    run = create(options ? options(number, value, drawn) : controls(form, drawn));
    owed = 0;
    pace.reset();
    lag.hidden = true;
    status();
    draw();
    redraw(run);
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
    owed += elapsed * number('speed');
    const wanted = Math.floor(owed / run.dt);
    const count = Math.min(wanted, pace.allowed);
    if (count > 0) {
      const began = performance.now();
      run.advance(count);
      const stepped = performance.now();
      // Some references are runs of their own, and cost as the steps do.
      run.reference();
      pace.record(count, stepped - began, performance.now() - stepped);
      lag.hidden = count === wanted;
      // Drop what a capped frame could not do, so the debt does not grow.
      owed = Math.min(owed - count * run.dt, run.dt);
      draw();
      if (run.blownUp) {
        status();
        setPlaying(false);
        return;
      }
    }
    requestAnimationFrame(tick);
  }

  function refined(rows) {
    measured = rows;
    $('convergence-result').hidden = false;
    drawConvergence($('convergence'), rows);
    // Errors of rounding alone do not shrink with the grid: no order to report.
    const exact = rows.slice(-2).every((row) => row.error < 1e-10);
    $('order').textContent = exact ? 'none, the error is rounding' : observedOrder(rows).toFixed(2);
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

  const stopMeasuring = createMeasure($('refine'), () => run.config, refined);

  // Drawing: dragging over the plot sets the initial condition.
  let stroke = null;

  function paint(event) {
    const box = profileCanvas.getBoundingClientRect();
    if (plane) {
      brush(drawn, (event.clientX - box.left) / box.width, 1 - (event.clientY - box.top) / box.height);
      stroke = true;
      forget();
      reset();
      return;
    }
    const { low, high } = limits(run.config, run);
    const scale = profileScale(profileCanvas, low, high);
    const i = Math.round(scale.position(event.clientX - box.left) * DRAWN_NODES);
    const height = scale.value(event.clientY - box.top);
    // Fill in the nodes a fast pointer jumped over.
    const from = stroke ?? { i, height };
    const span = Math.abs(i - from.i);
    for (let k = 0; k <= span; k++) {
      const t = span === 0 ? 1 : k / span;
      drawn[Math.round(from.i + (i - from.i) * t)] = from.height + (height - from.height) * t;
    }
    stroke = { i, height };
    forget();
    reset();
  }

  /** Turns the start now shown into one that can be drawn on. */
  function takeUp() {
    setPlaying(false);
    const { initial } = run.config;
    // On a square a drawing starts from nothing.
    drawn = initial === 'drawn' ? drawn : plane ? samplePlane(() => 0, DRAWN) : sample(shapes[initial].f, DRAWN_NODES);
    form.elements.initial.value = 'drawn';
    address.remember();
  }

  // The same from the keyboard. The cursor is [across, up], each from 0 to 1.
  let cursor = [0.5, 0.5];
  let told = null;

  /** The height of the start at the cursor, on a line. */
  function heightAtCursor() {
    const { initial } = run.config;
    return initial === 'drawn' ? drawn[Math.round(cursor[0] * DRAWN_NODES)] : shapes[initial].f(cursor[0]);
  }

  function showCursor() {
    const box = profileCanvas.getBoundingClientRect();
    let at;
    if (plane) at = [cursor[0] * box.width, (1 - cursor[1]) * box.height];
    else {
      const { low, high } = limits(run.config, run);
      const scale = profileScale(profileCanvas, low, high);
      at = [scale.x(cursor[0]), scale.y(Math.min(Math.max(heightAtCursor(), low), high))];
    }
    const g = profileCanvas.getContext('2d');
    for (const [width, colour] of [[4, 'black'], [2, 'white']]) {
      g.lineWidth = width;
      g.strokeStyle = colour;
      g.beginPath();
      g.arc(at[0], at[1], 8, 0, 2 * Math.PI);
      g.stroke();
    }
    const place = cursor[0].toFixed(2);
    told.textContent = plane ? `Cursor at x ${place}, y ${cursor[1].toFixed(2)}.` : `Cursor at ${place}, height ${heightAtCursor().toFixed(2)}.`;
  }

  if (drawable) {
    const hint = Object.assign(document.createElement('p'), { id: 'keys', className: 'note' });
    hint.textContent = plane
      ? 'From the keyboard: go to the picture with Tab, move with the arrows and paint with Space. '
      : 'From the keyboard: go to the plot with Tab, move along with ← →, raise and lower with ↑ ↓. ';
    told = Object.assign(document.createElement('span'), { id: 'cursor' });
    told.setAttribute('role', 'status');
    hint.append(told);
    profileCanvas.after(hint);
    profileCanvas.tabIndex = 0;
    profileCanvas.setAttribute('role', 'application');
    profileCanvas.setAttribute('aria-describedby', 'keys');
    profileCanvas.addEventListener('focus', () => draw());
    profileCanvas.addEventListener('blur', () => {
      told.textContent = '';
      draw();
    });
    profileCanvas.addEventListener('keydown', (event) => {
      const arrow = ARROWS[event.key];
      const paints = plane && (event.key === ' ' || event.key === 'Enter');
      if (!arrow && !paints) return;
      event.preventDefault();
      if (paints) {
        takeUp();
        brush(drawn, ...cursor);
      } else if (!plane && arrow[1] !== 0) {
        takeUp();
        const { low, high } = limits(run.config, run);
        raise(drawn, Math.round(cursor[0] * DRAWN_NODES), (arrow[1] * (high - low)) / 20, low, high);
      } else {
        cursor = moved(cursor, arrow);
        draw();
        return;
      }
      forget();
      reset();
    });
  }

  profileCanvas.addEventListener('pointerdown', (event) => {
    if (!drawable) return;
    takeUp();
    profileCanvas.setPointerCapture(event.pointerId);
    stroke = null;
    paint(event);
  });
  profileCanvas.addEventListener('pointermove', (event) => {
    if (stroke) paint(event);
  });
  for (const name of ['pointerup', 'pointercancel']) profileCanvas.addEventListener(name, () => (stroke = null));

  for (const [name, entries] of Object.entries(selects)) {
    form.elements[name].replaceChildren(...entries.map(([key, label]) => new Option(label, key)));
  }
  for (const [name, initial] of Object.entries(defaults)) {
    const element = form.elements.namedItem(name);
    if (element) element.value = element.dataset.log === undefined ? initial : Math.log10(initial);
  }

  const address = keepInAddress(form);
  address.restore();
  // A link to other settings of the same lab does not load the page again.
  window.addEventListener('hashchange', () => {
    setPlaying(false);
    address.restore();
    forget();
    reset();
  });

  form.addEventListener('submit', (event) => event.preventDefault());
  form.addEventListener('input', (event) => {
    address.remember();
    if (event.target.name === 'speed') return;
    if (value('initial') === 'drawn' && drawn === null) drawn = new Float64Array(plane ? (DRAWN + 1) ** 2 : DRAWN_NODES + 1);
    forget();
    reset();
  });
  $('play').addEventListener('click', () => {
    if (!playing && run.blownUp) reset();
    setPlaying(!playing);
  });
  $('step').addEventListener('click', () => {
    setPlaying(false);
    run.advance(1);
    status();
    draw();
  });
  $('reset').addEventListener('click', () => {
    setPlaying(false);
    reset();
  });
  // The canvases take their colours when drawn, so a change of theme redraws.
  const repaint = () => {
    draw();
    redraw(run);
    if (measured) drawConvergence($('convergence'), measured);
  };
  window.addEventListener('resize', repaint);
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', repaint);

  reset();
  document.body.dataset.ready = 'true';
}

/** The [value, label] pairs of the initial conditions, the drawn one last. */
export const initialChoices = (shapes = INITIAL) => [...Object.entries(shapes).map(([key, { label }]) => [key, label]), ['drawn', 'Drawn by you']];

/** The options of a run when each control is named after what it sets. */
function controls(form, drawn) {
  const out = { drawn };
  for (const element of form.elements) {
    if (!element.name || element.name === 'speed') continue;
    const number = Number(element.value);
    // "rod" is the length: a control may not be called that.
    out[element.name === 'rod' ? 'length' : element.name] = Number.isNaN(number) ? element.value : number;
  }
  return out;
}

/** Time, steps, the time step, and each thing the run measures. */
function plainReadouts(run) {
  const out = { time: run.time.toFixed(3), steps: run.steps, dt: run.dt.toPrecision(3) };
  for (const [name, x] of Object.entries(run.measure())) {
    out[name] = run.blownUp ? '-' : name === 'error' ? x.toExponential(2) : x.toPrecision(4);
  }
  return out;
}
