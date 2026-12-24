// Drives the labs in headless Chrome over the DevTools protocol, using only what
// Node provides. Run with: node --test tests/browser.mjs
// CHROME names the browser; SHOTS, if set, is a directory for screenshots.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { extname, join, resolve, sep } from 'node:path';

// SITE is the built book in CI; without it the sources are served.
const root = resolve(import.meta.dirname, '..', process.env.SITE ?? 'doc');
const types = { '.html': 'text/html', '.mjs': 'text/javascript', '.js': 'text/javascript', '.css': 'text/css' };

function serve() {
  const server = createServer(async (request, response) => {
    const path = join(root, new URL(request.url, 'http://x').pathname);
    // The main site serves the shared look; an empty file stands in for it here.
    if (request.url.startsWith('/theme/v1/')) {
      const type = types[extname(path)] ?? 'application/octet-stream';
      response.writeHead(200, { 'content-type': type }).end();
      return;
    }
    try {
      if (!path.startsWith(root + sep)) throw new Error('outside');
      const body = await readFile(path);
      response.writeHead(200, { 'content-type': types[extname(path)] ?? 'application/octet-stream' });
      response.end(body);
    } catch {
      response.writeHead(404).end();
    }
  });
  return new Promise((done) => server.listen(0, '127.0.0.1', () => done(server)));
}

async function launch() {
  const profile = await mkdtemp(join(tmpdir(), 'lab-'));
  const chrome = spawn(process.env.CHROME ?? 'google-chrome', [
    '--headless=new',
    '--remote-debugging-port=0',
    `--user-data-dir=${profile}`,
    '--no-first-run',
    'about:blank',
  ]);
  const port = await new Promise((done, fail) => {
    let text = '';
    chrome.on('error', fail);
    chrome.on('exit', (code) => fail(new Error(`Chrome exited ${code}: ${text}`)));
    chrome.stderr.on('data', (chunk) => {
      text += chunk;
      const match = text.match(/DevTools listening on ws:\/\/[^:]+:(\d+)/);
      if (match) done(match[1]);
    });
  });
  const targets = await (await fetch(`http://127.0.0.1:${port}/json`)).json();
  const socket = new WebSocket(targets.find((t) => t.type === 'page').webSocketDebuggerUrl);
  await new Promise((done) => socket.addEventListener('open', done, { once: true }));
  let id = 0;
  const waiting = new Map();
  const errors = [];
  socket.addEventListener('message', ({ data }) => {
    const message = JSON.parse(data);
    if (message.method === 'Runtime.exceptionThrown') errors.push(message.params.exceptionDetails);
    if (message.method === 'Runtime.consoleAPICalled' && message.params.type === 'error') errors.push(message.params.args);
    if (message.method === 'Log.entryAdded' && message.params.entry.level === 'error') errors.push(message.params.entry);
    waiting.get(message.id)?.(message);
  });
  const send = (method, params = {}) =>
    new Promise((done, fail) => {
      waiting.set(++id, (m) => (m.error ? fail(new Error(m.error.message)) : done(m.result)));
      socket.send(JSON.stringify({ id, method, params }));
    });
  const close = async () => {
    socket.close();
    const gone = new Promise((done) => chrome.once('exit', done));
    chrome.kill();
    await gone;
    await rm(profile, { recursive: true, force: true, maxRetries: 5 });
  };
  return { send, errors, close };
}

/** Presses and releases a key on whatever has the focus. */
async function press(send, key) {
  const code = key === ' ' ? 'Space' : key;
  await send('Input.dispatchKeyEvent', { type: 'keyDown', key, code });
  await send('Input.dispatchKeyEvent', { type: 'keyUp', key, code });
}

/** Opens one lab, hands `drive` the means to work it, then checks the phone width and the console. */
function lab(name, drive) {
  test(`the ${name} lab works in a browser`, { timeout: 60_000 }, async (t) => {
    const server = await serve();
    const browser = await launch();
    t.after(async () => {
      await browser.close();
      server.close();
    });
    const { send } = browser;
    const run = async (expression) => {
      const { result, exceptionDetails } = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
      assert.equal(exceptionDetails, undefined, exceptionDetails?.exception?.description);
      return result.value;
    };
    const text = (id) => run(`document.getElementById('${id}').textContent`);
    const click = async (id) => {
      await run(`document.getElementById('${id}').click()`);
      // Measure works away from the page: wait for its answer.
      if (id === 'refine') await until(`!document.getElementById('refine').dataset.busy`, 1200);
    };
    const set = (name, value) =>
      run(`(() => { const e = document.getElementById('controls').elements['${name}']; e.value = '${value}';
        e.dispatchEvent(new Event('input', { bubbles: true })); })()`);
    const until = async (expression, tries = 200) => {
      for (let i = 0; i < tries; i++) {
        if (await run(expression)) return;
        await new Promise((done) => setTimeout(done, 50));
      }
      assert.fail(`never true: ${expression} ${JSON.stringify(browser.errors)}`);
    };
    const shot = async (name) => {
      if (!process.env.SHOTS) return;
      const { data } = await send('Page.captureScreenshot', { captureBeyondViewport: true });
      await writeFile(join(process.env.SHOTS, `${name}.png`), Buffer.from(data, 'base64'));
    };
    const size = (width, height) => send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: width < 500 });

    await send('Runtime.enable');
    await send('Log.enable');
    await send('Page.enable');
    await size(1100, 900);
    await send('Page.navigate', { url: `http://127.0.0.1:${server.address().port}/lab/${name}/index.html` });
    await until(`document.body?.dataset.ready === 'true'`);
    if (process.env.SITE) {
      assert.equal(await run(`fetch('../../${name}.html').then((r) => r.status)`), 200, 'the link to the book page');
    }
    assert.equal(await run(`document.querySelector('nav a[href="../index.html"]').textContent`), 'All labs');
    for (const href of await run(`[...document.querySelectorAll('nav a')].map((a) => a.href)`)) {
      assert.equal((await fetch(href)).status, 200, href);
    }
    await drive({ send, run, text, click, set, until, shot: (what) => shot(`${name}-${what}`) });
    await size(360, 800);
    await run(`window.dispatchEvent(new Event('resize'))`);
    assert.ok(await run(`document.documentElement.scrollWidth <= 360`), 'no sideways scroll on a phone');
    await shot(`${name}-phone`);
    assert.deepEqual(browser.errors, []);
  });
}

lab('heat', async ({ send, run, text, click, set, until, shot }) => {
  // A start drawn from the keyboard.
  const starts = () => run(`document.getElementById('controls').elements.initial.value`);
  const first = await starts();
  await run(`document.getElementById('profile').focus()`);
  assert.equal(await run(`document.getElementById('profile').tabIndex`), 0);
  await press(send, 'ArrowRight');
  assert.match(await text('cursor'), /^Cursor at 0\.53, height/);
  assert.equal(await starts(), first, 'moving draws nothing');
  const height = async () => Number((await text('cursor')).match(/height (-?[\d.]+)\./)[1]);
  const level = await height();
  await press(send, 'ArrowDown');
  assert.equal(await starts(), 'drawn');
  assert.ok((await height()) < level || level <= -0.14, `${level} ${await height()}`);
  await press(send, 'ArrowUp');
  await press(send, 'ArrowUp');
  assert.ok((await height()) > level);
  await run(`document.getElementById('profile').blur()`);
  assert.equal(await text('cursor'), '');
  await set('initial', first);

  assert.equal(await text('time'), '0.000');
  assert.equal(await text('status'), 'Stable.');

  await click('step');
  assert.equal(await text('steps'), '1');
  await click('play');
  await until(`Number(document.getElementById('time').textContent) > 0.5`);
  await click('play');
  const paused = await text('steps');
  await new Promise((done) => setTimeout(done, 200));
  assert.equal(await text('steps'), paused, 'paused means no more steps');
  assert.ok(Number(await text('error')) < 1e-2);
  await shot('running');
  await click('reset');
  assert.equal(await text('steps'), '0');

  // A change of theme redraws the canvases in the new colours.
  const picture = () => run(`document.getElementById('profile').toDataURL()`);
  const light = await picture();
  await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: 'dark' }] });
  await until(`document.getElementById('profile').toDataURL() !== ${JSON.stringify(light)}`);
  await send('Emulation.setEmulatedMedia', { features: [] });

  // Break stability, as the page invites the reader to.
  await set('initial', 'box');
  await set('r', Math.log10(0.8));
  assert.match(await text('status'), /^Unstable/);
  await click('play');
  await until(`document.getElementById('status').textContent.startsWith('Blown up')`);
  assert.equal(await text('play'), 'Play');
  await shot('blown-up');
  await set('scheme', 'crank-nicolson');
  await set('r', Math.log10(10));
  assert.match(await text('status'), /rings/);

  // The end temperatures show only for fixed ends.
  const hidden = () => run(`document.querySelector('.ends').hidden`);
  await set('boundary', 'periodic');
  assert.equal(await hidden(), true);
  await set('boundary', 'dirichlet');
  assert.equal(await hidden(), false);

  // The address holds what differs from the start, and a link restores it.
  const hash = () => run(`location.hash`);
  assert.match(await hash(), /initial=box/);
  const reload = async (to) => {
    await run(`document.body.dataset.ready = ''`);
    await send('Page.navigate', { url: 'about:blank' });
    await send('Page.navigate', { url: to });
    await until(`document.body?.dataset.ready === 'true'`);
  };
  const page = await run(`location.origin + location.pathname`);
  await reload(`${page}#scheme=crank-nicolson&cells=20`);
  const chosen = (name) => run(`document.getElementById('controls').elements['${name}'].value`);
  assert.equal(await chosen('scheme'), 'crank-nicolson');
  assert.equal(await chosen('cells'), '20');
  // What a control does not offer is left as it was.
  await reload(`${page}#scheme=nonsense&cells=x&initial=drawn`);
  assert.equal(await chosen('scheme'), 'ftcs');
  assert.equal(await text('status'), 'Stable.');
  // Another link on the same page changes the settings without loading it again.
  await run(`location.hash = 'initial=box'`);
  await until(`document.getElementById('controls').elements.initial.value === 'box'`);

  // Drag across the plot to draw a start.
  const box = await run(`JSON.parse(JSON.stringify(document.getElementById('profile').getBoundingClientRect()))`);
  const mouse = (type, fx, fy) =>
    send('Input.dispatchMouseEvent', { type, x: box.x + fx * box.width, y: box.y + fy * box.height, button: 'left', buttons: 1, clickCount: 1 });
  await set('initial', 'gaussian');
  const before = await run(`document.getElementById('profile').toDataURL()`);
  await mouse('mousePressed', 0.15, 0.2);
  await mouse('mouseMoved', 0.4, 0.2);
  await mouse('mouseReleased', 0.4, 0.2);
  assert.equal(await run(`document.getElementById('controls').elements.initial.value`), 'drawn');
  assert.notEqual(await run(`document.getElementById('profile').toDataURL()`), before);
  await click('step');
  assert.equal(await text('steps'), '1');

  await click('refine');
  assert.equal(await run(`document.querySelectorAll('#rows tr').length`), 5);
  await set('initial', 'gaussian');
  await set('scheme', 'ftcs');
  await set('r', Math.log10(0.4));
  await click('refine');
  assert.ok(Math.abs(Number(await text('order')) - 2) < 0.1);
  await shot('convergence');
});

lab('wave', async ({ run, text, click, set, until, shot }) => {
  assert.equal(await text('status'), 'Stable.');
  const energy = await text('energy');
  await click('play');
  await until(`Number(document.getElementById('time').textContent) > 0.6`);
  await click('play');
  assert.equal(await text('energy'), energy, 'energy is kept');
  assert.ok(Number(await text('error')) < 1e-2);
  await shot('running');

  await set('courant', 0);
  assert.match(await text('status'), /exactly/);
  await click('step');
  assert.ok(Number(await text('error')) < 1e-8);

  await set('courant', Math.log10(1.05));
  assert.match(await text('status'), /^Unstable/);
  await click('play');
  await until(`document.getElementById('status').textContent.startsWith('Blown up')`);
  await set('scheme', 'average-acceleration');
  await set('courant', Math.log10(5));
  assert.match(await text('status'), /lag/);

  for (const motion of ['right', 'left', 'struck']) {
    await set('motion', motion);
    await set('boundary', 'free');
    await click('step');
    assert.equal(await text('steps'), '1', motion);
  }
  await set('motion', 'released');
  await set('boundary', 'fixed');
  await set('scheme', 'leapfrog');
  await set('courant', Math.log10(0.8));
  await click('refine');
  assert.equal(await run(`document.querySelectorAll('#rows tr').length`), 5);
  assert.ok(Math.abs(Number(await text('order')) - 2) < 0.1);
  await shot('convergence');
});

lab('advection', async ({ run, text, click, set, until, shot }) => {
  assert.match(await text('status'), /smears/);
  const amount = await text('mass');
  const modes = () => run(`document.getElementById('modes').toDataURL()`);
  const plotted = await modes();
  await click('play');
  await until(`Number(document.getElementById('time').textContent) > 0.5`);
  await click('play');
  assert.equal(await text('mass'), amount, 'the ring keeps its total');
  assert.ok(Number(await text('peak')) < 1, 'upwind smears the peak');
  await shot('running');

  await set('scheme', 'lax-wendroff');
  assert.match(await text('status'), /ripples/);
  assert.notEqual(await modes(), plotted, 'the mode plot follows the scheme');
  await set('courant', 1);
  assert.match(await text('status'), /exact/);
  await click('step');
  assert.ok(Number(await text('error')) < 1e-12);

  await set('courant', 1.2);
  assert.match(await text('status'), /^Unstable/);
  await set('scheme', 'ftcs');
  await set('courant', 0.8);
  assert.match(await text('status'), /every mode/);
  await click('play');
  await until(`document.getElementById('status').textContent.startsWith('Blown up')`);
  await shot('blown-up');

  const hidden = () => run(`document.querySelector('.ends').hidden`);
  assert.equal(await hidden(), true);
  await set('boundary', 'inflow');
  assert.equal(await hidden(), false);
  await set('inflow', 1);
  await set('velocity', -0.55);
  await set('scheme', 'upwind');
  await click('step');
  assert.equal(await text('steps'), '1');

  await set('velocity', 0.55);
  await set('inflow', 0);
  await set('boundary', 'periodic');
  await click('refine');
  assert.equal(await run(`document.querySelectorAll('#rows tr').length`), 5);
  assert.ok(Math.abs(Number(await text('order')) - 1) < 0.1);
  await shot('convergence');
});

lab('burgers', async ({ run, text, click, set, until, shot }) => {
  assert.equal(await text('status'), 'Stable.');
  assert.equal(await text('breaking'), '0.132');
  const momentum = await text('momentum');
  await click('play');
  await until(`Number(document.getElementById('time').textContent) > 0.3`);
  await click('play');
  assert.equal(await text('momentum'), momentum, 'the ring keeps its total');
  assert.ok(Number(await text('error')) < 2e-2);
  await shot('shock');

  await set('scheme', 'advective');
  assert.match(await text('status'), /wrong speed/);
  await set('scheme', 'maccormack');
  assert.match(await text('status'), /false jump/);
  await set('viscosity', 0.01);
  assert.equal(await text('status'), 'Stable.');
  await click('step');
  assert.equal(await text('steps'), '1');

  await set('viscosity', 0);
  await set('boundary', 'open');
  await set('initial', 'fan');
  assert.equal(await text('breaking'), 'never');
  await set('initial', 'shock');
  assert.equal(await text('breaking'), 'at once');

  await set('initial', 'gaussian');
  await set('boundary', 'periodic');
  await set('courant', 2);
  assert.match(await text('status'), /^Unstable/);
  await click('play');
  await until(`document.getElementById('status').textContent.startsWith('Blown up')`);

  await set('courant', 0.8);
  await set('initial', 'gaussian');
  await set('scheme', 'godunov');
  await set('until', 0.05);
  await click('refine');
  assert.equal(await run(`document.querySelectorAll('#rows tr').length`), 5);
  assert.ok(Math.abs(Number(await text('order')) - 1) < 0.15);
  await shot('convergence');
});

lab('telegraph', async ({ run, text, click, set, until, shot }) => {
  assert.match(await text('status'), /tail/);
  const energy = Number(await text('energy'));
  await click('play');
  await until(`Number(document.getElementById('time').textContent) > 0.6`);
  await click('play');
  assert.ok(Number(await text('energy')) < energy, 'the wires lose energy');
  assert.ok(Number(await text('error')) < 1e-2);
  await shot('running');
  await set('G', 0.6);
  assert.match(await text('status'), /Distortionless/);
  await set('courant', 1.2);
  assert.match(await text('status'), /^Unstable/);
  await click('play');
  await until(`document.getElementById('status').textContent.startsWith('Blown up')`);
  await set('scheme', 'average-acceleration');
  for (const boundary of ['short', 'periodic', 'open']) {
    await set('boundary', boundary);
    await click('step');
    assert.equal(await text('steps'), '1', boundary);
  }
  await set('courant', 0.8);
  await set('scheme', 'leapfrog');
  await click('refine');
  assert.equal(await run(`document.querySelectorAll('#rows tr').length`), 5);
  assert.ok(Math.abs(Number(await text('order')) - 2) < 0.2);
});

lab('fisher', async ({ run, text, click, set, until, shot }) => {
  assert.match(await text('status'), /^Stable/);
  const before = Number(await text('population'));
  await click('play');
  await until(`Number(document.getElementById('time').textContent) > 0.5`);
  await click('play');
  assert.ok(Number(await text('population')) > before, 'the population grows');
  assert.ok(Number(await text('error')) < 0.02);
  await shot('running');
  await set('scheme', 'explicit');
  await set('cells', 400);
  await set('step', 0.4);
  await set('initial', 'box');
  assert.match(await text('status'), /^Unstable/);
  await click('play');
  await until(`document.getElementById('status').textContent.startsWith('Blown up')`);
  await set('scheme', 'split');
  await set('step', 0.05);
  await set('cells', 200);
  await set('initial', 'front');
  await click('refine');
  assert.equal(await run(`document.querySelectorAll('#rows tr').length`), 4);
  assert.ok(Math.abs(Number(await text('order')) - 2) < 0.2);
});

lab('allen-cahn', async ({ run, text, click, set, until, shot }) => {
  assert.equal(await text('status'), 'Stable.');
  await set('initial', 'mixture');
  const before = Number(await text('energy'));
  await click('play');
  await until(`Number(document.getElementById('time').textContent) > 2`);
  await click('play');
  assert.ok(Number(await text('energy')) < before, 'energy falls');
  await shot('running');
  await set('scheme', 'explicit');
  await set('initial', 'island');
  await set('cells', 256);
  await set('step', 1);
  assert.match(await text('status'), /^Unstable/);
  await click('play');
  await until(`document.getElementById('status').textContent.startsWith('Blown up')`);
  await set('scheme', 'split');
  await set('step', 0.1);
  await set('cells', 128);
  await set('initial', 'wall');
  await click('refine');
  assert.equal(await run(`document.querySelectorAll('#rows tr').length`), 4);
  assert.ok(Math.abs(Number(await text('order')) - 2) < 0.35);
});

lab('klein-gordon', async ({ run, text, click, set, until, shot }) => {
  assert.match(await text('status'), /packet should travel/);
  const energy = await text('energy');
  const curve = () => run(`document.getElementById('dispersion').toDataURL()`);
  const drawn = await curve();
  await click('play');
  await until(`Number(document.getElementById('time').textContent) > 0.5`);
  await click('play');
  assert.equal(await text('energy'), energy);
  await shot('running');
  await set('m', 40);
  assert.notEqual(await curve(), drawn);
  await set('courant', 1.2);
  assert.match(await text('status'), /^Unstable/);
  await set('scheme', 'average-acceleration');
  await set('boundary', 'short');
  assert.equal(await run(`document.querySelector('.ring').hidden`), true);
  await click('step');
  assert.equal(await text('steps'), '1');
  await set('scheme', 'leapfrog');
  await set('boundary', 'periodic');
  await set('initial', 'gaussian');
  await set('courant', 0.8);
  await click('refine');
  assert.ok(Math.abs(Number(await text('order')) - 2) < 0.2);
});

lab('sine-gordon', async ({ run, text, click, set, until, shot }) => {
  assert.match(await text('status'), /exact/);
  await click('play');
  await until(`Number(document.getElementById('time').textContent) > 4`);
  await click('play');
  assert.ok(Number(await text('error')) < 0.05);
  await shot('running');
  for (const initial of ['breather', 'collision', 'repulsion', 'lump']) {
    await set('initial', initial);
    await click('step');
    assert.equal(await text('steps'), '1', initial);
  }
  assert.match(await text('status'), /Runge-Kutta/);
  await set('courant', 1.2);
  assert.match(await text('status'), /^Unstable/);
  await set('courant', 0.8);
  await set('initial', 'kink');
  await click('refine');
  assert.ok(Math.abs(Number(await text('order')) - 2) < 0.2);
});

lab('fokker-planck', async ({ run, text, click, set, until, shot }) => {
  assert.match(await text('status'), /^Stable/);
  const mean = Number(await text('mean'));
  await click('play');
  await until(`Number(document.getElementById('time').textContent) > 0.5`);
  await click('play');
  assert.equal(Number(await text('mass')).toFixed(2), '1.00');
  assert.ok(Number(await text('mean')) > mean, 'pulled to the centre');
  await shot('running');
  await set('scheme', 'explicit');
  await set('step', 0.2);
  assert.match(await text('status'), /^Unstable/);
  await click('play');
  await until(`document.getElementById('status').textContent.startsWith('Blown up')`);
  await set('scheme', 'crank-nicolson');
  await set('step', 0.02);
  await click('refine');
  assert.ok(Math.abs(Number(await text('order')) - 2) < 0.2);
});

lab('black-scholes', async ({ run, text, click, set, until, shot }) => {
  assert.match(await text('status'), /^Stable/);
  await click('play');
  await until(`Number(document.getElementById('time').textContent) > 0.5`);
  await click('play');
  assert.ok(Number(await text('atStrike')) > 0.05);
  assert.ok(Number(await text('error')) < 1e-2);
  await shot('running');
  await set('initial', 'digital');
  await set('step', 0.1);
  assert.match(await text('status'), /rings/);
  await set('scheme', 'explicit');
  assert.match(await text('status'), /^Unstable/);
  await click('play');
  await until(`document.getElementById('status').textContent.startsWith('Blown up')`);
  await set('scheme', 'crank-nicolson');
  await set('step', 0.01);
  await set('initial', 'call');
  await click('refine');
  assert.ok(Math.abs(Number(await text('order')) - 2) < 0.2);
  // The study of the explicit scheme takes steps it is stable for.
  await set('scheme', 'explicit');
  await click('refine');
  assert.ok(Number(await text('order')) > 0.9);
});

lab('continuity', async ({ run, text, click, set, until, shot }) => {
  assert.match(await text('status'), /^Stable/);
  const mass = await text('mass');
  await click('play');
  await until(`Number(document.getElementById('time').textContent) > 0.4`);
  await click('play');
  assert.equal(await text('mass'), mass);
  assert.ok(Number(await text('error')) < 0.1);
  await shot('running');
  await set('courant', 2.5);
  await set('initial', 'box');
  assert.match(await text('status'), /^Unstable/);
  await click('play');
  await until(`document.getElementById('status').textContent.startsWith('Blown up')`);
  await set('courant', 0.5);
  await set('scheme', 'upwind');
  await set('initial', 'gaussian');
  await click('refine');
  assert.equal(await run(`document.querySelectorAll('#rows tr').length`), 4);
  assert.ok(Math.abs(Number(await text('order')) - 1) < 0.25);
});

lab('kdv', async ({ run, text, click, set, until, shot }) => {
  assert.equal(await text('status'), 'Stable.');
  const mass = Number(await text('mass'));
  await click('play');
  await until(`Number(document.getElementById('time').textContent) > 1`);
  await click('play');
  assert.ok(Math.abs(Number(await text('mass')) - mass) < 1e-2);
  assert.ok(Number(await text('error')) < 1e-2);
  await shot('running');
  await set('scheme', 'zabusky-kruskal');
  await set('step', 8);
  await set('cells', 128);
  assert.match(await text('status'), /^Unstable/);
  await click('play');
  await until(`document.getElementById('status').textContent.startsWith('Blown up')`);
  await set('step', 1);
  await set('initial', 'one');
  await click('refine');
  assert.equal(await run(`document.querySelectorAll('#rows tr').length`), 3);
  assert.ok(Math.abs(Number(await text('order')) - 2) < 0.3);
});

lab('kuramoto-sivashinsky', async ({ run, text, click, set, until, shot }) => {
  assert.equal(await text('status'), 'Stable.');
  const picture = () => run(`document.getElementById('history').toDataURL()`);
  const before = await picture();
  await set('speed', 16);
  await click('play');
  await until(`Number(document.getElementById('time').textContent) > 20`);
  await click('play');
  assert.notEqual(await picture(), before);
  assert.ok(Number(await text('error')) < 0.01);
  assert.ok(Math.abs(Number(await text('mean'))) < 1e-9);
  await shot('running');
  await set('scheme', 'euler');
  assert.match(await text('status'), /^Unstable/);
  await click('play');
  await until(`document.getElementById('status').textContent.startsWith('Blown up')`);
  await set('scheme', 'cnab2');
  await click('refine');
  assert.equal(await run(`document.querySelectorAll('#rows tr').length`), 3);
  assert.ok(Math.abs(Number(await text('order')) - 2) < 0.3);
});

lab('american-options', async ({ run, text, click, set, until, shot }) => {
  assert.match(await text('status'), /shaded/);
  assert.match(await text('history-note'), /^At expiry 1\.000/);
  await click('play');
  await until(`Number(document.getElementById('time').textContent) > 0.5`);
  await click('play');
  assert.ok(Number(await text('boundary')) > 0.6 && Number(await text('boundary')) < 0.9);
  assert.ok(Number(await text('error')) < 2e-3);
  await shot('running');
  await set('initial', 'butterfly');
  assert.match(await text('status'), /wrong/);
  assert.match(await text('history-note'), /no single/);
  assert.equal(await run(`document.getElementById('history').hidden`), true);
  await set('scheme', 'raise');
  assert.match(await text('status'), /poor/);
  await set('scheme', 'psor');
  await click('step');
  assert.ok(Number(await text('sweeps')) > 1);
  await set('initial', 'call');
  assert.match(await text('status'), /European call/);
  await set('dividend', 0.05);
  assert.equal(await run(`document.getElementById('history').hidden`), false);
  await set('initial', 'put');
  await set('rate', 0);
  assert.match(await text('status'), /European put/);
  await set('rate', 0.05);
  await set('dividend', 0);
  await set('sigma', 0.6);
  assert.match(await text('status'), /longer grid/);
  await set('sigma', 0.3);
  await set('scheme', 'explicit');
  assert.match(await text('status'), /^Unstable/);
  await click('play');
  await until(`document.getElementById('status').textContent.startsWith('Blown up')`);
  await set('scheme', 'brennan-schwartz');
  await click('refine');
  assert.ok(Number(await text('order')) > 1.3);
});

lab('stefan', async ({ run, text, click, set, until, shot }) => {
  assert.equal(await text('status'), 'Stable.');
  await click('play');
  await until(`Number(document.getElementById('front').textContent) > 0.3`);
  await click('play');
  assert.ok(Math.abs(Number(await text('front')) - Number(await text('exact'))) < 1e-3);
  assert.ok(Number(await text('error')) < 1e-3);
  await shot('running');
  await set('speed', 0.5);
  await click('play');
  await until(`document.getElementById('status').textContent.includes('over')`);
  await click('play');
  await set('scheme', 'enthalpy');
  await set('step', 4);
  assert.match(await text('status'), /^Unstable/);
  await set('step', 1);
  await set('initial', 'freezing');
  await set('scheme', 'tracking');
  await click('refine');
  assert.equal(await run(`document.querySelectorAll('#rows tr').length`), 4);
  assert.ok(Number(await text('order')) > 1.3);
});

lab('gas-dynamics', async ({ run, text, click, set, until, shot }) => {
  assert.equal(await text('status'), 'Stable.');
  const mass = Number(await text('mass'));
  await click('play');
  await until(`Number(document.getElementById('time').textContent) > 0.15`);
  await click('play');
  assert.ok(Math.abs(Number(await text('mass')) - mass) < 1e-6);
  assert.ok(Number(await text('error')) < 0.01);
  await shot('running');
  for (const initial of ['parting', 'strong', 'wave']) {
    await set('initial', initial);
    await click('step');
    assert.equal(await text('status'), 'Stable.');
  }
  await set('courant', 3);
  assert.match(await text('status'), /^Unstable/);
  await set('speed', 0.5);
  await click('play');
  await until(`document.getElementById('status').textContent.startsWith('Blown up')`);
  await set('courant', 0.8);
  await click('refine');
  assert.equal(await run(`document.querySelectorAll('#rows tr').length`), 4);
  assert.ok(Math.abs(Number(await text('order')) - 2) < 0.3);
});

lab('kelvin-helmholtz', async ({ run, text, click, set, until, shot }) => {
  assert.equal(await text('status'), 'Stable.');
  const picture = () => run(`document.getElementById('profile').toDataURL()`);
  const before = await picture();
  const dye = Number(await text('dye'));
  await set('speed', 4);
  await click('play');
  await until(`Number(document.getElementById('time').textContent) > 3.5`);
  await click('play');
  assert.notEqual(await picture(), before);
  assert.ok(Math.abs(Number(await text('dye')) - dye) < 1e-3);
  assert.ok(Math.abs(Number(await text('rate')) / Number(await text('theory')) - 1) < 0.1);
  await shot('running');
  await set('initial', 'ripple');
  await click('step');
  assert.ok(Number(await text('error')) < 0.01);
  assert.equal(await run(`document.getElementById('growth-panel').hidden`), true);
  await set('courant', 3);
  assert.match(await text('status'), /^Unstable/);
  await set('courant', 0.8);
  await set('cells', 32);
  await click('refine');
  assert.equal(await run(`document.querySelectorAll('#rows tr').length`), 3);
  assert.ok(Number(await text('order')) > 1.6);
});

lab('neural-network', async ({ run, text, click, set, until, shot }) => {
  assert.match(await text('status'), /Press Play/);
  assert.ok(Number(await text('classical-error')) < 0.01);
  const before = Number(await text('error'));
  await set('speed', 1000);
  await click('play');
  await until(`Number(document.getElementById('steps').textContent) > 600`);
  await click('play');
  // Training spikes now and then, and where it stops depends on the machine.
  assert.ok(Number(await text('error')) < before / 4);
  await shot('running');
  await set('width', 8);
  await set('scheme', 'penalty');
  await click('step');
  assert.equal(await text('steps'), '1');
  assert.equal(await text('weights'), '105');
  await click('refine');
  assert.equal(await run(`document.querySelectorAll('#rows tr').length`), 4);
  assert.ok(Math.abs(Number(await text('order')) - 2) < 0.3);
});

lab('membrane', async ({ send, run, text, click, set, until, shot }) => {
  assert.equal(await text('status'), 'Stable.');
  const picture = () => run(`document.getElementById('profile').toDataURL()`);
  const before = await picture();
  await click('play');
  await until(`Number(document.getElementById('time').textContent) > 0.4`);
  await click('play');
  assert.notEqual(await picture(), before);
  assert.ok(Number(await text('error')) < 0.05);
  await shot('running');
  const box = await run(`JSON.parse(JSON.stringify(document.getElementById('profile').getBoundingClientRect()))`);
  for (const type of ['mousePressed', 'mouseReleased']) {
    await send('Input.dispatchMouseEvent', { type, x: box.x + 0.7 * box.width, y: box.y + 0.3 * box.height, button: 'left', buttons: 1, clickCount: 1 });
  }
  assert.equal(await run(`document.getElementById('controls').elements.initial.value`), 'drawn');
  await click('step');
  assert.equal(await text('steps'), '1');
  await set('initial', 'gaussian');
  await set('courant', 0.9);
  assert.match(await text('status'), /^Unstable/);
  await click('play');
  await until(`document.getElementById('status').textContent.startsWith('Blown up')`);
  await set('scheme', 'implicit');
  assert.match(await text('status'), /any step/);
  await set('scheme', 'leapfrog');
  await set('courant', 0.6);
  await click('refine');
  assert.equal(await run(`document.querySelectorAll('#rows tr').length`), 4);
  assert.ok(Math.abs(Number(await text('order')) - 2) < 0.2);
});

lab('laplace', async ({ run, text, click, set, until, shot }) => {
  assert.match(await text('status'), /Press Play/);
  const before = Number(await text('error'));
  await click('step');
  assert.equal(await text('steps'), '1');
  await click('play');
  await until(`Number(document.getElementById('steps').textContent) > 30`);
  await click('play');
  assert.ok(Number(await text('error')) < before);
  await shot('running');
  await set('scheme', 'multigrid');
  await set('speed', '200');
  await click('play');
  await until(`document.getElementById('status').textContent.startsWith('Solved')`);
  await click('play');
  await set('initial', 'sine');
  await click('refine');
  assert.ok(Math.abs(Number(await text('order')) - 2) < 0.2);
  // The grid is exact for this one, so there is no order to measure.
  await set('initial', 'saddle');
  await click('refine');
  assert.match(await text('order'), /rounding/);
});

lab('poisson', async ({ send, run, text, click, set, until, shot }) => {
  await set('scheme', 'multigrid');
  await click('play');
  await until(`document.getElementById('status').textContent.startsWith('Solved')`);
  await click('play');
  assert.ok(Number(await text('error')) < 0.05);
  await shot('running');
  const box = await run(`JSON.parse(JSON.stringify(document.getElementById('profile').getBoundingClientRect()))`);
  for (const type of ['mousePressed', 'mouseReleased']) {
    await send('Input.dispatchMouseEvent', { type, x: box.x + 0.7 * box.width, y: box.y + 0.3 * box.height, button: 'left', buttons: 1, clickCount: 1 });
  }
  assert.equal(await run(`document.getElementById('controls').elements.initial.value`), 'drawn');
  assert.equal(await text('steps'), '0');
  await click('step');
  assert.equal(await text('steps'), '1');
  await set('initial', 'gaussian');
  await click('refine');
  assert.ok(Math.abs(Number(await text('order')) - 2) < 0.2);
});

/** The longest wait between two frames over two seconds of playing, in ms. */
const worstFrame = `new Promise((done) => {
  let last = performance.now();
  let worst = 0;
  const end = last + 2000;
  document.getElementById('play').click();
  const frame = () => {
    const now = performance.now();
    worst = Math.max(worst, now - last);
    last = now;
    if (now < end) return requestAnimationFrame(frame);
    document.getElementById('play').click();
    done(worst);
  };
  requestAnimationFrame(frame);
})`;

lab('helmholtz', async ({ run, text, click, set, until, shot }) => {
  // Measure leaves the page free, says how far it is and can be cancelled.
  const button = () => text('refine');
  const busy = () => run(`!document.getElementById('measuring').hidden`);
  await set('cells', 16);
  await run(`document.getElementById('refine').click()`);
  assert.equal(await button(), 'Cancel');
  assert.equal(await busy(), true);
  assert.match(await run(`document.getElementById('measuring').textContent`), /^ Measuring/);
  await run(`document.getElementById('refine').click()`);
  assert.equal(await button(), 'Measure');
  assert.equal(await busy(), false);
  assert.equal(await run(`document.getElementById('convergence-result').hidden`), true);
  await click('refine');
  assert.equal(await busy(), false);
  assert.equal(await run(`document.querySelectorAll('#rows tr').length`), 4);
  await set('cells', 32);

  // The dearest steps asked for fastest: a direct solve each, and the page stays awake.
  await set('cells', 128);
  await set('speed', 2000);
  const worst = await run(worstFrame);
  assert.ok(worst < 1500, `${worst.toFixed(0)} ms without a frame`);
  assert.equal(await run(`document.getElementById('lag').hidden`), false);
  await set('cells', 32);
  await set('speed', 25);
  assert.equal(await run(`document.getElementById('lag').hidden`), true);

  await click('step');
  assert.match(await text('status'), /Press Play|Solved/);
  assert.ok(Number(await text('residual')) < 1e-6);
  await shot('running');
  await set('k', 9);
  assert.match(await text('status'), /resonance at 8\.89/);
  await set('scheme', 'gauss-seidel');
  await set('speed', '200');
  await click('play');
  await until(`document.getElementById('status').textContent.startsWith('Blown up')`);
  await set('scheme', 'direct');
  await set('k', 12);
  await click('refine');
  assert.ok(Math.abs(Number(await text('order')) - 2) < 0.2);
});

lab('biharmonic', async ({ text, click, set, until, shot }) => {
  await click('play');
  await until(`document.getElementById('status').textContent.startsWith('Solved')`);
  await click('play');
  assert.ok(Number(await text('error')) < 0.02);
  await shot('running');
  await set('scheme', 'gauss-seidel');
  await click('step');
  assert.ok(Number(await text('residual')) > 0.1);
  await set('edges', 'supported');
  await set('initial', 'gaussian');
  await set('scheme', 'preconditioned');
  await click('step');
  assert.match(await text('status'), /Solved/);
  await set('edges', 'clamped');
  await set('initial', 'wave');
  await click('refine');
  assert.ok(Math.abs(Number(await text('order')) - 2) < 0.2);
});

lab('monge-ampere', async ({ text, click, set, until, shot }) => {
  await set('speed', '200');
  await click('play');
  await until(`document.getElementById('status').textContent.startsWith('Solved')`);
  await click('play');
  assert.ok(Number(await text('error')) < 1e-3);
  await shot('running');
  await set('branch', 'concave');
  assert.match(await text('status'), /concave/);
  await set('branch', 'convex');
  await click('refine');
  assert.ok(Math.abs(Number(await text('order')) - 2) < 0.2);
});

lab('eikonal', async ({ text, click, set, until, shot }) => {
  assert.match(await text('status'), /Press Play/);
  await click('play');
  await until(`Number(document.getElementById('steps').textContent) > 20`);
  await click('play');
  await shot('running');
  await set('speed', '200');
  await click('play');
  await until(`document.getElementById('status').textContent.startsWith('The front has been')`);
  await click('play');
  assert.ok(Number(await text('error')) < 0.1);
  await set('scheme', 'sweeping');
  await click('step');
  await set('initial', 'gradient');
  await click('refine');
  assert.ok(Number(await text('order')) > 0.6);
});

lab('hamilton-jacobi', async ({ run, text, click, set, until, shot }) => {
  assert.match(await text('status'), /Hopf-Lax/);
  await click('play');
  await until(`Number(document.getElementById('time').textContent) > 0.45`);
  await click('play');
  assert.ok(Number(await text('error')) < 0.01);
  await shot('running');
  await set('scheme', 'central');
  assert.match(await text('status'), /kink/);
  await set('scheme', 'godunov');
  await set('courant', 3);
  assert.match(await text('status'), /^Unstable/);
  await set('courant', 0.8);
  await set('hamiltonian', 'front');
  await click('step');
  await set('hamiltonian', 'quadratic');
  await click('refine');
  assert.ok(Math.abs(Number(await text('order')) - 1) < 0.3);
});

lab('gray-scott', async ({ run, text, click, set, until, shot }) => {
  assert.equal(await text('status'), 'Stable.');
  await click('play');
  await until(`Number(document.getElementById('time').textContent) > 800`);
  await click('play');
  assert.ok(Number(await text('covered')) > 0.02);
  assert.ok(Number(await text('error')) < 0.1);
  await shot('running');
  await set('step', 8);
  assert.match(await text('status'), /^Unstable/);
  await set('scheme', 'semi-implicit');
  await click('step');
  assert.equal(await text('status'), 'Stable.');
  await set('step', 1);
  await click('refine');
  assert.equal(await run(`document.querySelectorAll('#rows tr').length`), 3);
});

lab('cahn-hilliard', async ({ run, text, click, set, until, shot }) => {
  assert.match(await text('status'), /^Stable/);
  const before = Number(await text('energy'));
  const mass = Number(await text('mass'));
  await click('play');
  await until(`Number(document.getElementById('time').textContent) > 0.02`);
  await click('play');
  assert.ok(Number(await text('energy')) < before);
  assert.ok(Math.abs(Number(await text('mass')) - mass) < 1e-6);
  await shot('running');
  await set('scheme', 'explicit');
  assert.match(await text('status'), /^Unstable/);
  await click('play');
  await until(`document.getElementById('status').textContent.startsWith('Blown up')`);
  await set('scheme', 'semi-implicit');
  await click('refine');
  assert.equal(await run(`document.querySelectorAll('#rows tr').length`), 3);
});

lab('shallow-water', async ({ run, text, click, set, until, shot }) => {
  assert.equal(await text('status'), 'Stable.');
  await click('play');
  await until(`Number(document.getElementById('time').textContent) > 2`);
  await click('play');
  assert.ok(Number(await text('error')) < 0.01);
  await shot('running');
  await set('scheme', 'primitive');
  assert.match(await text('status'), /momentum/);
  await set('scheme', 'monotonized-central');
  await set('courant', 3);
  assert.match(await text('status'), /^Unstable/);
  await set('courant', 0.9);
  for (const initial of ['dry', 'parting', 'meeting', 'hump']) {
    await set('initial', initial);
    await click('step');
    assert.equal(await text('steps'), '1', initial);
  }
  await set('initial', 'dam');
  await click('refine');
  assert.ok(Number(await text('order')) > 0.7);
});

lab('lattice-flow', async ({ text, click, set, until, shot }) => {
  assert.match(await text('status'), /shed/);
  await set('speed', '2');
  await click('play');
  await until(`Number(document.getElementById('time').textContent) > 1.5`);
  await click('play');
  assert.ok(Number(await text('density')) < 0.3);
  await shot('running');
  await set('initial', 'cavity');
  await set('reynolds', 100);
  await click('step');
  assert.match(await text('centre'), /published -0.20581/);
  await set('collision', 'bgk');
  await set('show', 'vorticity');
  await set('initial', 'vortex');
  await click('step');
  assert.ok(Number(await text('difference')) < 0.05);
  await click('refine');
  assert.ok(Number(await text('order')) > 1.8);
});

lab('domains', async ({ run, text, click, set, until, shot }) => {
  assert.match(await text('status'), /Press Play/);
  const picture = () => run(`document.getElementById('profile').toDataURL()`);
  const before = await picture();
  await set('speed', 200);
  await click('play');
  await until(`document.getElementById('status').textContent.startsWith('Solved')`);
  await click('play');
  assert.notEqual(await picture(), before);
  const uniform = Number(await text('error'));
  await shot('running');
  await set('mesh', 'graded');
  await set('speed', 2000);
  await click('play');
  await until(`document.getElementById('status').textContent.startsWith('Solved')`);
  await click('play');
  assert.ok(Number(await text('error')) < uniform / 2);
  await set('initial', 'hole');
  await set('show', 'error');
  await set('scheme', 'gauss-seidel');
  await click('step');
  await shot('hole');
  await set('initial', 'ring');
  await click('refine');
  assert.ok(Number(await text('order')) > 1.8);
});

lab('navier-stokes', async ({ run, text, click, set, until, shot }) => {
  assert.match(await text('status'), /shed/);
  await click('play');
  await set('speed', '2');
  await until(`Number(document.getElementById('time').textContent) > 1.5`);
  await click('play');
  assert.ok(Number(await text('divergence')) < 0.05);
  await shot('running');
  await set('reynolds', 0);
  assert.match(await text('status'), /grid has some/);
  await set('reynolds', 100);
  await set('initial', 'cavity');
  await click('step');
  assert.match(await text('centre'), /published -0.20581/);
  await set('show', 'vorticity');
  await set('initial', 'vortex');
  await click('step');
  assert.ok(Number(await text('error')) < 0.05);
  await click('refine');
  assert.ok(Number(await text('order')) > 1.8);
});

lab('maxwell', async ({ text, click, set, until, shot }) => {
  assert.match(await text('status'), /^Stable/);
  const energy = await text('energy');
  await click('play');
  await until(`Number(document.getElementById('time').textContent) > 0.45`);
  await click('play');
  assert.equal(await text('energy'), energy);
  assert.ok(Number(await text('error')) < 0.1);
  await shot('running');
  await set('courant', 0.8);
  assert.match(await text('status'), /^Unstable/);
  await set('courant', 0.6);
  for (const initial of ['slits', 'lens', 'pulse']) {
    await set('initial', initial);
    await click('step');
    assert.equal(await text('steps'), '1', initial);
  }
  await set('initial', 'mode');
  await click('refine');
  assert.ok(Math.abs(Number(await text('order')) - 2) < 0.2);
});

lab('schrodinger', async ({ run, text, click, set, until, shot }) => {
  assert.match(await text('status'), /stays 1/);
  await click('play');
  await until(`Number(document.getElementById('time').textContent) > 5`);
  await click('play');
  assert.ok(Math.abs(Number(await text('norm')) - 1) < 1e-4);
  assert.match(await text('beyond'), /theory/);
  await shot('running');
  await set('initial', 'well');
  await click('step');
  await set('scheme', 'explicit');
  assert.match(await text('status'), /^Unstable/);
  await set('scheme', 'split-step');
  await set('initial', 'free');
  await click('refine');
  assert.ok(Math.abs(Number(await text('order')) - 2) < 0.2);
});

lab('dirac', async ({ run, text, click, set, until, shot }) => {
  await click('play');
  await until(`Number(document.getElementById('time').textContent) > 10`);
  await click('play');
  assert.match(await text('beyond'), /theory/);
  await shot('running');
  await set('initial', 'zitter');
  await click('step');
  assert.match(await text('mean'), /theory/);
  await set('scheme', 'central');
  assert.match(await text('status'), /false/);
  await set('initial', 'fine');
  await click('step');
  await click('refine');
  assert.ok(Math.abs(Number(await text('order')) - 2) < 0.2);
});

lab('elasticity', async ({ run, text, click, set, until, shot }) => {
  assert.match(await text('status'), /load/);
  await set('speed', '100');
  await click('play');
  await until(`Number(document.getElementById('residual').textContent) < 1e-6`);
  await click('play');
  assert.match(await text('tip'), /^0\.53.*beam theory 0\.5365/);
  await shot('running');
  await set('initial', 'tap');
  await set('speed', '0.5');
  await set('show', 'volume');
  await click('play');
  await until(`Number(document.getElementById('time').textContent) > 0.3`);
  await click('play');
  await set('courant', 1.6);
  assert.match(await text('status'), /^Unstable/);
  await set('courant', 0.6);
  for (const initial of ['squeeze', 'shear', 'known']) {
    await set('initial', initial);
    await click('step');
    assert.equal(await text('steps'), '1', initial);
  }
  await click('refine');
  assert.ok(Math.abs(Number(await text('order')) - 2) < 0.2);
});

lab('geodesics', async ({ run, text, click, set, until, shot }) => {
  await set('speed', '400');
  await click('play');
  await until(`Number(document.getElementById('time').textContent) > 1000`);
  await click('play');
  assert.match(await text('turned'), /^2\.6.*exact 2\.6496/);
  await shot('running');
  await set('initial', 'light');
  await set('speed', '100');
  await click('play');
  await until(`/^1\\.7/.test(document.getElementById('turned').textContent)`);
  await click('play');
  await shot('light');
  await set('impact', 4);
  assert.match(await text('status'), /caught/);
  await set('initial', 'circle');
  await set('radius', 5);
  assert.match(await text('status'), /no circle/);
  await set('scheme', 'euler');
  assert.match(await text('status'), /Euler/);
  await set('scheme', 'leapfrog');
  await click('step');
  await click('refine');
  assert.ok(Math.abs(Number(await text('order')) - 2) < 0.2);
});

lab('gaussian', async ({ run, text, click, set, until, shot }) => {
  assert.equal(await run(`document.querySelectorAll('#panels canvas').length`), 9);
  await click('play');
  await until(`Number(document.getElementById('clock-value').textContent) > 0.3`);
  await click('play');
  await set('clock', 1);
  assert.ok(Number(await text('error-heat')) < 1e-3);
  await shot('running');
  // Going back starts the runs again.
  await set('clock', 0.5);
  assert.equal(await text('clock-value'), '0.50');
  await set('width', 0.1);
  assert.equal(await text('clock-value'), '0.00');
  await set('clock', 1);
  await click('play');
  await until(`document.getElementById('clock-value').textContent !== '1.00'`);
  await click('reset');
  assert.equal(await text('clock-value'), '0.00');
  await run(`location.hash = 'clock=0.5&width=0.05'`);
  await until(`document.getElementById('clock-value').textContent === '0.50'`);
  assert.equal(await text('width-value'), '0.05');
});

lab('heat-backwards', async ({ run, text, click, set, until, shot }) => {
  assert.match(await text('status'), /Holding.*6 sine modes/);
  assert.ok(parseFloat(await text('error')) < 40);
  assert.ok(parseFloat(await text('wave-error')) < 4);
  await click('play');
  await until(`Number(document.getElementById('clock-value').textContent) > 0.3`);
  await click('play');
  await click('reset');
  assert.equal(await text('clock-value'), '0.00');
  await shot('running');
  await set('method', 'march');
  assert.match(await text('status'), /Blown up/);
  assert.equal(await run(`document.getElementById('controls').elements.factor.disabled`), true);
  await set('method', 'plain');
  assert.match(await text('status'), /Useless/);
  await set('method', 'truncated');
  assert.equal(await text('strength'), '6 modes');
  await set('factor', -1.5);
  assert.match(await text('status'), /Too little/);
  await set('factor', 0);
  for (const [method, strength] of [['cg', /steps/], ['quasi', /^ε = /], ['variation', /^λ = /]]) {
    await set('method', method);
    assert.match(await text('strength'), strength);
  }
  assert.ok(parseFloat(await text('error')) < 25);
  await set('method', 'tikhonov');
  await click('refine');
  assert.equal(await run(`document.querySelectorAll('#rows tr').length`), 4);
  await run(`location.hash = 'method=cg&initial=sine'`);
  await until(`document.getElementById('strength').textContent === '1 step'`);
});

lab('hidden-source', async ({ run, text, click, set, until, shot }) => {
  assert.match(await text('status'), /finds every source/);
  assert.equal(await text('sparse-found'), '2 of 2');
  assert.ok(Number(await text('sparse-missed')) < Number(await text('tikhonov-missed')));
  await shot('running');
  await set('initial', 'three');
  await set('layout', 'half');
  assert.match(await text('status'), /do not settle/);
  await set('layout', 'spread');
  await set('sensors', 36);
  await click('refine');
  assert.equal(await run(`document.querySelectorAll('#rows tr').length`), 5);
  await run(`location.hash = 'initial=one&sensors=9'`);
  await until(`document.getElementById('sparse-found').textContent === '1 of 1'`);
});

lab('conductivity', async ({ run, text, click, set, until, shot }) => {
  assert.match(await text('status'), /shaded/);
  const level = parseFloat(await text('error'));
  assert.ok(level < 4);
  await shot('running');
  await set('experiment', 'both');
  assert.match(await text('status'), /two experiments/);
  assert.ok(parseFloat(await text('error')) < level);
  await set('method', 'newton');
  assert.match(await text('status'), /Unregularised/);
  assert.equal(await run(`document.getElementById('controls').elements.factor.disabled`), true);
  await set('initial', 'blind');
  await set('experiment', 'tilted');
  assert.match(await text('status'), /Lost/);
  await set('method', 'divide');
  assert.equal(await text('misfit'), '-');
  await set('method', 'marquardt');
  assert.equal(await run(`document.getElementById('controls').elements.factor.disabled`), false);
  await click('refine');
  assert.equal(await run(`document.querySelectorAll('#rows tr').length`), 4);
  await run(`location.hash = 'initial=layer&method=newton-smooth'`);
  await until(`document.getElementById('passes').textContent === '15'`);
});

lab('heat-plate', async ({ send, run, text, click, set, until, shot }) => {
  assert.equal(await text('status'), 'Stable.');
  const picture = () => run(`document.getElementById('profile').toDataURL()`);
  const before = await picture();
  await click('play');
  await until(`Number(document.getElementById('time').textContent) > 0.3`);
  await click('play');
  assert.notEqual(await picture(), before);
  assert.ok(Number(await text('error')) < 0.05);
  await shot('running');
  const box = await run(`JSON.parse(JSON.stringify(document.getElementById('profile').getBoundingClientRect()))`);
  for (const type of ['mousePressed', 'mouseReleased']) {
    await send('Input.dispatchMouseEvent', { type, x: box.x + 0.7 * box.width, y: box.y + 0.3 * box.height, button: 'left', buttons: 1, clickCount: 1 });
  }
  assert.equal(await run(`document.getElementById('controls').elements.initial.value`), 'drawn');
  // From the keyboard: Space paints where the cursor is.
  await set('initial', 'gaussian');
  await run(`document.getElementById('profile').focus()`);
  await press(send, 'ArrowUp');
  assert.match(await text('cursor'), /x 0\.50, y 0\.53/);
  await press(send, ' ');
  assert.equal(await run(`document.getElementById('controls').elements.initial.value`), 'drawn');
  assert.ok(Number(await text('centre')) > 0.5);
  await run(`document.getElementById('profile').blur()`);
  await set('initial', 'square');
  await set('r', Math.log10(0.4));
  assert.match(await text('status'), /^Unstable/);
  await click('play');
  await until(`document.getElementById('status').textContent.startsWith('Blown up')`);
  await set('scheme', 'adi');
  await set('r', Math.log10(5));
  assert.match(await text('status'), /rings/);
  await set('r', Math.log10(0.2));
  await set('initial', 'gaussian');
  await set('boundary', 'neumann');
  await click('refine');
  assert.equal(await run(`document.querySelectorAll('#rows tr').length`), 4);
  assert.ok(Math.abs(Number(await text('order')) - 2) < 0.3);
});

lab('tracer', async ({ send, run, text, click, set, until, shot }) => {
  assert.equal(await text('status'), 'Stable.');
  const picture = () => run(`document.getElementById('profile').toDataURL()`);
  const before = await picture();
  await click('play');
  await until(`Number(document.getElementById('time').textContent) > 0.5`);
  await click('play');
  assert.notEqual(await picture(), before);
  assert.ok(Number(await text('error')) < 0.1);
  await shot('running');
  for (const flow of ['uniform', 'shear', 'swirl']) {
    await set('flow', flow);
    await click('step');
    assert.equal(await text('steps'), '1');
  }
  const box = await run(`JSON.parse(JSON.stringify(document.getElementById('profile').getBoundingClientRect()))`);
  for (const type of ['mousePressed', 'mouseReleased']) {
    await send('Input.dispatchMouseEvent', { type, x: box.x + 0.7 * box.width, y: box.y + 0.3 * box.height, button: 'left', buttons: 1, clickCount: 1 });
  }
  assert.equal(await run(`document.getElementById('controls').elements.initial.value`), 'drawn');
  await set('initial', 'square');
  await set('flow', 'uniform');
  await set('scheme', 'upwind');
  await set('courant', 2);
  assert.match(await text('status'), /^Unstable/);
  await click('play');
  await until(`document.getElementById('status').textContent.startsWith('Blown up')`);
  await set('scheme', 'cubic');
  assert.equal(await text('status'), 'Stable.');
  await set('courant', 0.8);
  await set('flow', 'rotation');
  await set('initial', 'gaussian');
  await click('refine');
  assert.equal(await run(`document.querySelectorAll('#rows tr').length`), 3);
  assert.ok(Number(await text('order')) > 1.7);
});
