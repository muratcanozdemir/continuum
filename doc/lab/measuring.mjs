// The Measure button: it starts a study in a worker, says how far that has got,
// and cancels it when pressed again.

/**
 * `config` gives the settings to study and `show` takes the rows. Returns
 * cancel(), for when the settings change.
 */
export function createMeasure(button, config, show) {
  const lab = location.pathname.split('/').at(-2);
  const box = Object.assign(document.createElement('p'), { id: 'measuring', className: 'note', hidden: true });
  const bar = document.createElement('progress');
  const line = document.createElement('span');
  line.setAttribute('role', 'status');
  bar.setAttribute('aria-label', 'Measuring');
  box.append(bar, ' ', line);
  button.after(box);
  let worker = null;
  let timer;

  function cancel() {
    worker?.terminate();
    worker = null;
    clearInterval(timer);
    box.hidden = true;
    button.textContent = 'Measure';
    delete button.dataset.busy;
  }

  function failed(message) {
    cancel();
    box.hidden = false;
    bar.hidden = true;
    line.textContent = `Could not measure: ${message}`;
  }

  function start() {
    const began = performance.now();
    let at = '';
    const tell = () => (line.textContent = `Measuring${at}… ${Math.floor((performance.now() - began) / 1000)} s`);
    worker = new Worker(new URL('worker.mjs', import.meta.url), { type: 'module' });
    worker.addEventListener('message', ({ data }) => {
      if (data.error !== undefined) return failed(data.error);
      if (data.rows) {
        cancel();
        show(data.rows);
        return;
      }
      at = ` grid ${data.done + 1} of ${data.total}`;
      bar.max = data.total;
      bar.value = data.done;
      tell();
    });
    worker.addEventListener('error', (event) => failed(event.message || 'the worker did not start'));
    button.textContent = 'Cancel';
    button.dataset.busy = 'true';
    bar.removeAttribute('value');
    bar.hidden = false;
    box.hidden = false;
    tell();
    timer = setInterval(tell, 500);
    worker.postMessage({ lab, config: config() });
  }

  button.addEventListener('click', () => (worker ? cancel() : start()));
  return cancel;
}
