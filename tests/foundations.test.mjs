// The modules that the equations share.
import test from 'node:test';
import assert from 'node:assert/strict';
import { keepInAddress } from '../doc/lab/url.mjs';
import { KINDS, secondDifference, solveImplicit } from '../doc/lab/stencil.mjs';
import { solveCyclic, solveTridiagonal } from '../doc/lab/tridiagonal.mjs';
import { l1Error, maxError, observedOrder } from '../doc/lab/measure.mjs';
import { createRun } from '../doc/lab/run.mjs';
import { createPace } from '../doc/lab/pace.mjs';
import { eachGrid, onProgress } from '../doc/lab/progress.mjs';
import { profileOf } from '../doc/lab/initial.mjs';
import { ARROWS, STRIDE, moved, raise } from '../doc/lab/keys.mjs';
import * as staggered from '../doc/lab/staggered.mjs';
import { solve as elements } from '../doc/lab/fem.mjs';
import { adiStep, field, laplacian } from '../doc/lab/grid2d.mjs';
import { bestOmega, conjugateGradient, multigrid, relax, residual } from '../doc/lab/iterative.mjs';
import { advance, fastestWave, hll } from '../doc/lab/finitevolume.mjs';
import { derivative, fft } from '../doc/lab/fft.mjs';
import { INTEGRATORS, growth, strang } from '../doc/lab/integrators.mjs';
import * as inverse from '../doc/lab/inverse.mjs';

// A small seeded generator, so that a failure can be repeated.
function random(seed) {
  return () => ((seed = (seed * 48271) % 2147483647) / 2147483647);
}

test('tridiagonal solvers satisfy their systems', () => {
  const next = random(7);
  for (const n of [3, 4, 17, 64]) {
    const lower = Float64Array.from({ length: n }, () => -next());
    const upper = Float64Array.from({ length: n }, () => -next());
    const diag = Float64Array.from({ length: n }, () => 3 + next());
    const rhs = Float64Array.from({ length: n }, () => next() - 0.5);
    for (const corner of [0, -0.7]) {
      const x = corner ? solveCyclic(lower, diag, upper, corner, rhs) : solveTridiagonal(lower, diag, upper, rhs);
      for (let i = 0; i < n; i++) {
        let sum = diag[i] * x[i];
        if (i > 0) sum += lower[i] * x[i - 1];
        if (i < n - 1) sum += upper[i] * x[i + 1];
        if (i === 0) sum += corner * x[n - 1];
        if (i === n - 1) sum += corner * x[0];
        assert.ok(Math.abs(sum - rhs[i]) < 1e-12, `row ${i} of ${n}`);
      }
    }
  }
});

test('the implicit solve undoes 1 - k D2 under every boundary', () => {
  const next = random(29);
  for (const kind of KINDS) {
    for (const k of [0.1, 1, 40]) {
      const rhs = Float64Array.from({ length: 21 }, () => next() - 0.5);
      if (kind === 'periodic') rhs[20] = rhs[0];
      const x = solveImplicit(rhs, k, kind);
      for (let i = 0; i <= 20; i++) {
        assert.ok(Math.abs(x[i] - k * secondDifference(x, i, kind) - rhs[i]) < 1e-10, `${kind} ${k} at ${i}`);
      }
    }
  }
});

test('the second difference is second order', () => {
  const error = (n) => {
    const dx = 1 / n;
    const u = Float64Array.from({ length: n + 1 }, (_, i) => Math.cos(Math.PI * i * dx));
    // cos(pi x) has no slope at either end, so the Neumann mirror is right there.
    return Math.max(...u.map((v, i) => Math.abs(secondDifference(u, i, 'neumann') / dx ** 2 + Math.PI ** 2 * v)));
  };
  const rows = [32, 64].map((n) => ({ dx: 1 / n, error: error(n) }));
  assert.ok(Math.abs(observedOrder(rows) - 2) < 0.01);
});

test('the norms of a difference', () => {
  const [a, b] = [Float64Array.of(1, -3, 1), Float64Array.of(0, 0, 0)];
  assert.equal(maxError(a, b), 3);
  assert.equal(l1Error(a, b, 2), 4);
});

test('a run counts its steps and stops once it has blown up', () => {
  const run = createRun(Float64Array.of(1), (u) => u.map((v) => v * 1000), 0.5);
  run.advance(10);
  assert.deepEqual([run.steps, run.time, run.blownUp], [2, 1, true]);
});

const ORDERS = { euler: 1, heun: 2, rk4: 4 };

// du/dt = (v, -u) from (1, 0): a turn round the circle.
const turn = (u) => Float64Array.of(u[1], -u[0]);

function orderOf(step) {
  const rows = [40, 80].map((n) => {
    let u = Float64Array.of(1, 0);
    for (let i = 0; i < n; i++) u = step(u, 2 / n);
    return { dx: 2 / n, error: maxError(u, Float64Array.of(Math.cos(2), -Math.sin(2))) };
  });
  return observedOrder(rows);
}

test('each integrator has its order', () => {
  for (const [name, order] of Object.entries(ORDERS)) {
    const found = orderOf((u, dt) => INTEGRATORS[name](turn, u, dt));
    assert.ok(Math.abs(found - order) < 0.1, `${name}: ${found}`);
  }
});

test('the growth factor is what a step does', () => {
  const [x, y] = [-0.7, 1.3];
  const f = ([a, b]) => Float64Array.of(x * a - y * b, x * b + y * a);
  for (const name of Object.keys(ORDERS)) {
    const u = INTEGRATORS[name](f, Float64Array.of(1, 0), 1);
    assert.ok(maxError(u, Float64Array.from(growth(name, [x, y]))) < 1e-14, name);
  }
});

test('Strang splitting is second order for parts that do not commute', () => {
  // The two halves of the turn, each solved exactly.
  const first = (u, dt) => Float64Array.of(u[0] + dt * u[1], u[1]);
  const second = (u, dt) => Float64Array.of(u[0], u[1] - dt * u[0]);
  assert.ok(Math.abs(orderOf(strang(first, second)) - 2) < 0.1);
});

test('the fast transform is the slow one, and its inverse undoes it', () => {
  const next = random(31);
  for (const n of [1, 2, 8, 64]) {
    const x = Array.from({ length: n }, () => [next() - 0.5, next() - 0.5]);
    const re = Float64Array.from(x, (v) => v[0]);
    const im = Float64Array.from(x, (v) => v[1]);
    fft(re, im);
    for (let m = 0; m < n; m++) {
      let [a, b] = [0, 0];
      x.forEach(([p, q], j) => {
        const angle = (-2 * Math.PI * j * m) / n;
        a += p * Math.cos(angle) - q * Math.sin(angle);
        b += p * Math.sin(angle) + q * Math.cos(angle);
      });
      assert.ok(Math.abs(re[m] - a) < 1e-10 && Math.abs(im[m] - b) < 1e-10, `${n} ${m}`);
    }
    fft(re, im, true);
    assert.ok(maxError(re, x.map((v) => v[0])) < 1e-12 && maxError(im, x.map((v) => v[1])) < 1e-12);
  }
  assert.throws(() => fft(new Float64Array(6), new Float64Array(6)), RangeError);
});

test('spectral derivatives of every order are exact for the waves the grid holds', () => {
  const [n, length] = [32, 3];
  const k = (2 * Math.PI * 5) / length;
  const x = Array.from({ length: n }, (_, i) => (i * length) / n);
  const u = x.map((v) => Math.sin(k * v));
  for (const order of [1, 2, 3, 4]) {
    const exact = x.map((v) => k ** order * Math.sin(k * v + (order * Math.PI) / 2));
    assert.ok(maxError(derivative(u, length, order), exact) < 1e-9 * k ** order, `order ${order}`);
  }
});

const transport = (a) => ({ flux: ([u]) => [a * u], speeds: () => [a, a] });

function carry(limiter, n, a) {
  let q = [Float64Array.from({ length: n }, (_, i) => Math.sin((2 * Math.PI * (i + 0.5)) / n))];
  const steps = 2 * n;
  for (let i = 0; i < steps; i++) q = advance(transport(a), q, 1 / steps, { dx: 1 / n, boundary: 'periodic', limiter });
  return q[0];
}

test('slopes raise finite volumes from first order towards second', () => {
  for (const [limiter, least, most] of [['none', 0.9, 1.1], ['minmod', 1.6, 2.2], ['monotonized-central', 1.8, 2.3]]) {
    for (const a of [1, -1]) {
      const rows = [64, 128].map((n) => {
        const exact = Float64Array.from({ length: n }, (_, i) => Math.sin((2 * Math.PI * (i + 0.5)) / n));
        return { dx: 1 / n, error: l1Error(carry(limiter, n, a), exact, 1) };
      });
      const order = observedOrder(rows);
      assert.ok(order > least && order < most, `${limiter} ${a}: ${order}`);
    }
  }
});

test('walls keep what is inside, a ring keeps everything, open ends let it go', () => {
  // Sound: density and momentum, with waves at speed 1 both ways.
  const sound = { flux: ([r, m]) => [m, r], speeds: () => [-1, 1] };
  const bump = Float64Array.from({ length: 40 }, (_, i) => Math.exp(-(((i - 10) / 4) ** 2)));
  const total = (u) => u.reduce((a, b) => a + b, 0);
  const after = (boundary) => {
    let q = [bump, new Float64Array(40)];
    for (let i = 0; i < 200; i++) q = advance(sound, q, 0.5 / 40, { dx: 1 / 40, boundary, odd: [false, true] });
    return q;
  };
  for (const boundary of ['wall', 'periodic']) assert.ok(Math.abs(total(after(boundary)[0]) - total(bump)) < 1e-10, boundary);
  assert.ok(total(after('open')[0]) < 0.1 * total(bump));
  assert.equal(fastestWave(sound, [bump, bump]), 1);
});

test('the flux between equal states is the law, and it follows the wind', () => {
  assert.deepEqual(hll(transport(2), [3], [3]), [6]);
  assert.deepEqual(hll(transport(2), [3], [5]), [6]);
  assert.deepEqual(hll(transport(-2), [3], [5]), [-10]);
});

// sin(pi x) sin(2 pi y) is zero on the sides, and its Laplacian is -5 pi^2 of it.
const mode = (x, y) => Math.sin(Math.PI * x) * Math.sin(2 * Math.PI * y);

test('the five-point Laplacian and alternating directions are second order', () => {
  const lap = (n) => {
    const out = laplacian(field(n, n, mode), 1 / n, 1 / n, 'dirichlet');
    const exact = field(n, n, (x, y) => -5 * Math.PI ** 2 * mode(x, y));
    return maxError(out.data, exact.data);
  };
  const heat = (n) => {
    let u = field(n, n, mode);
    for (let i = 0; i < n; i++) u = adiStep(u, (0.05 / n) * n * n, (0.05 / n) * n * n, 'dirichlet');
    return maxError(u.data, field(n, n, (x, y) => mode(x, y) * Math.exp(-5 * Math.PI ** 2 * 0.05)).data);
  };
  for (const error of [lap, heat]) {
    const order = observedOrder([32, 64].map((n) => ({ dx: 1 / n, error: error(n) })));
    assert.ok(Math.abs(order - 2) < 0.1, `${order}`);
  }
});

test('alternating directions keep a uniform field and the sides', () => {
  const flat = field(8, 6, () => 3);
  for (const kind of ['neumann', 'periodic', 'dirichlet']) {
    assert.ok(maxError(adiStep(flat, 4, 9, kind).data, flat.data) < 1e-12, kind);
  }
  assert.equal(adiStep(field(8, 8, (x) => x), 1, 1, 'dirichlet').data[8], 1);
});

test('every solver reaches the same field, and the discrete answer to second order', () => {
  const exactFor = (n) => field(n, n, mode);
  const f = (n) => field(n, n, (x, y) => 5 * Math.PI ** 2 * mode(x, y));
  const solved = {
    relaxation: (u, rhs, h) => {
      for (let i = 0; i < 6 * u.nx; i++) relax(u, rhs, h, bestOmega(u.nx));
    },
    'conjugate gradients': (u, rhs, h) => conjugateGradient(u, rhs, h),
    multigrid: (u, rhs, h) => {
      for (let i = 0; i < 12; i++) multigrid(u, rhs, h);
    },
  };
  for (const [name, solve] of Object.entries(solved)) {
    const rows = [16, 32].map((n) => {
      const u = field(n, n);
      solve(u, f(n), 1 / n);
      assert.ok(Math.max(...residual(u, f(n), 1 / n).data.map(Math.abs)) < 1e-7, name);
      return { dx: 1 / n, error: maxError(u.data, exactFor(n).data) };
    });
    assert.ok(Math.abs(observedOrder(rows) - 2) < 0.1, name);
  }
});

test('the staggered grid is second order and exact at C = 1', () => {
  const error = (n, courant) => {
    const k = 2 * Math.PI;
    const dt = courant / n;
    let u = Float64Array.from({ length: n }, (_, i) => Math.sin((k * i) / n));
    // v starts half a step before u: the travelling wave v = u.
    let v = Float64Array.from({ length: n }, (_, i) => Math.sin(k * ((i + 0.5) / n + dt / 2)));
    const steps = Math.round(0.5 / dt);
    for (let i = 0; i < steps; i++) [u, v] = staggered.step(u, v, courant);
    return maxError(u, Float64Array.from({ length: n }, (_, i) => Math.sin(k * (i / n - steps * dt))));
  };
  assert.ok(error(40, 1) < 1e-12);
  const order = observedOrder([40, 80].map((n) => ({ dx: 1 / n, error: error(n, 0.5) })));
  assert.ok(Math.abs(order - 2) < 0.1, `${order}`);
});

test('finite elements converge at second order with a varying coefficient', () => {
  // u = sin(pi x), a = 1 + x.
  const f = (x) => Math.PI ** 2 * (1 + x) * Math.sin(Math.PI * x) - Math.PI * Math.cos(Math.PI * x);
  const rows = [20, 40].map((n) => {
    // Unevenly spaced nodes.
    const nodes = Array.from({ length: n + 1 }, (_, i) => (i / n) ** 1.3);
    const u = elements(nodes, { a: (x) => 1 + x, f });
    return { dx: 1 / n, error: maxError(u, nodes.map((x) => Math.sin(Math.PI * x))) };
  });
  assert.ok(Math.abs(observedOrder(rows) - 2) < 0.15);
  assert.deepEqual([...elements([0, 0.5, 1], { left: 1, right: 3 })], [1, 2, 3]);
});

test('the address is written again when a browser refuses it', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const element = { name: 'cells', value: '10' };
  let refusals = 2;
  globalThis.location = { hash: '', pathname: '/lab', search: '' };
  globalThis.history = {
    replaceState(state, title, url) {
      // Once by throwing, once by doing nothing.
      if (refusals-- === 2) throw new Error('SecurityError');
      if (refusals < 0) location.hash = url.slice(url.indexOf('#'));
    },
  };
  t.after(() => {
    delete globalThis.location;
    delete globalThis.history;
  });
  const address = keepInAddress({ elements: [element] });
  element.value = '20';
  address.remember();
  assert.equal(location.hash, '');
  t.mock.timers.tick(1000);
  t.mock.timers.tick(1000);
  assert.equal(location.hash, '#cells=20');
});

test('a link cannot put a number box past its limits', (t) => {
  const element = { name: 'left', type: 'number', value: '0', min: '-2', max: '2' };
  globalThis.location = { hash: '' };
  t.after(() => delete globalThis.location);
  const address = keepInAddress({ elements: [element] });
  for (const [wanted, shown] of [['1.5', '1.5'], ['-2', '-2'], ['2', '2'], ['100', '0'], ['-2.1', '0'], ['', '0']]) {
    location.hash = `#left=${wanted}`;
    address.restore();
    assert.equal(element.value, shown, wanted);
  }
});

test('the singular values of the running integral are those of the formula', () => {
  const n = 40;
  const { A } = inverse.differentiation(n);
  const { s, u, v } = inverse.svd(A);
  s.forEach((value, k) => {
    const exact = 1 / n / (2 * Math.sin(((2 * k + 1) * Math.PI) / (4 * n + 2)));
    assert.ok(Math.abs(value / exact - 1) < 1e-10, `value ${k}`);
    inverse.multiply(A, v[k]).forEach((a, i) => assert.ok(Math.abs(a - value * u[k][i]) < 1e-12, `pair ${k}`));
  });
  for (const set of [u, v]) {
    set.forEach((a, k) => set.forEach((b, l) => assert.ok(Math.abs(a.reduce((sum, x, i) => sum + x * b[i], 0) - (k === l ? 1 : 0)) < 1e-10)));
  }
});

/** The example with noise, and a way to compare two answers. */
function noisy(n = 30, level = 0.01) {
  const problem = inverse.differentiation(n);
  const e = inverse.noise(problem.exact, level);
  const b = problem.exact.map((value, i) => value + e[i]);
  return { ...problem, e, b, parts: inverse.svd(problem.A) };
}
const agree = (a, b, within, what) => a.forEach((value, i) => assert.ok(Math.abs(value - b[i]) < within, `${what} at ${i}`));

test('the filters agree with the same answers reached other ways', () => {
  const { A, b, parts } = noisy();
  // All terms kept is the solution of the system, which here is a difference.
  const plain = Float64Array.from(b, (value, i) => (value - (i ? b[i - 1] : 0)) * b.length);
  agree(inverse.naive(parts, b), plain, 1e-9, 'naive');
  agree(inverse.truncated(parts, b, b.length), plain, 1e-9, 'truncated');
  for (const lambda of [1e-3, 0.03, 0.5]) {
    agree(inverse.tikhonov(parts, b, lambda), inverse.penalised(A, b, lambda, inverse.differences(b.length, 0)), 1e-8, `lambda ${lambda}`);
  }
  const step = 1 / parts.s[0] ** 2;
  const filter = inverse.filtered(parts, b, (s) => 1 - (1 - step * s * s) ** 50);
  agree(inverse.landweber(A, b, { step, limit: 50 }).x, filter, 1e-9, 'Landweber');
  agree(inverse.cgls(A, b).x, plain, 1e-6, 'conjugate gradients');
});

test('a penalty on differences leaves alone what has none', () => {
  const line = Float64Array.from({ length: 9 }, (_, i) => 2 - 3 * i);
  agree(inverse.multiply(inverse.differences(9, 2), line), new Float64Array(7), 1e-12, 'second differences');
  // So however heavy the penalty, the data of a straight line are fitted exactly.
  const { A } = inverse.differentiation(9);
  agree(inverse.penalised(A, inverse.multiply(A, line), 100, inverse.differences(9, 2)), line, 1e-8, 'penalised');
});

test('the noise has the size asked for, and repeats from its seed', () => {
  const values = Float64Array.from({ length: 2000 }, (_, i) => Math.sin(i));
  const e = inverse.noise(values, 0.05, 3);
  assert.ok(Math.abs(inverse.norm(e) / inverse.norm(values) - 0.05) < 1e-12);
  assert.ok(Math.abs(e.reduce((a, b) => a + b, 0) / e.length) < inverse.norm(e) / e.length ** 0.5 / 10);
  assert.deepEqual(e, inverse.noise(values, 0.05, 3));
  assert.notDeepEqual(e, inverse.noise(values, 0.05, 4));
});

test('the discrepancy principle and early stopping fit as closely as the noise and no closer', () => {
  const { A, b, e, parts } = noisy();
  const target = inverse.norm(e);
  const lambda = inverse.byDiscrepancy((l) => inverse.misfit(A, inverse.tikhonov(parts, b, l), b), target);
  assert.ok(Math.abs(inverse.misfit(A, inverse.tikhonov(parts, b, lambda), b) / target - 1) < 1e-6);
  for (const run of [inverse.landweber(A, b, { step: 1 / parts.s[0] ** 2, target }), inverse.cgls(A, b, { target })]) {
    assert.ok(inverse.misfit(A, run.x, b) <= target && run.iterations > 1);
  }
  const step = 1 / parts.s[0] ** 2;
  assert.ok(inverse.cgls(A, b, { target }).iterations < inverse.landweber(A, b, { step, target }).iterations / 3);
});

test('the corner of an L is found', () => {
  // Down the upright, then along the foot, on logarithmic axes.
  const points = [[1, 100], [1.05, 30], [1.1, 10], [1.2, 3], [4, 2.8], [15, 2.6], [50, 2.5]].map(([misfit, size]) => ({ misfit, size }));
  assert.equal(inverse.corner(points), 3);
});

test('every regulariser beats the plain solution, and does better with less noise', () => {
  const rows = inverse.study([0.1, 0.01, 0.001], 60);
  for (const name of ['truncated', 'tikhonov', 'smooth', 'landweber', 'cg', 'lcurve']) {
    for (const [i, row] of rows.entries()) {
      assert.ok(row[name] < row.naive || row.level < 0.005, `${name} at ${row.level}`);
      if (i > 0) assert.ok(row[name] < rows[i - 1][name], `${name} falls`);
    }
  }
});

test('a frame takes as many steps as fit its budget', () => {
  const pace = createPace({ budget: 30, most: 100 });
  assert.equal(pace.allowed, 1);
  // Cheap steps: double up to the most.
  for (let i = 0; i < 10; i++) pace.record(pace.allowed, 0.01, 0);
  assert.equal(pace.allowed, 100);
  // A frame that was asked for less says nothing about more.
  pace.reset();
  pace.record(0.5, 0.01, 0);
  assert.equal(pace.allowed, 1);
  // Slow steps: back to what fits, but never to none.
  for (let i = 0; i < 10; i++) pace.record(pace.allowed, pace.allowed * 10, 0);
  assert.equal(pace.allowed, 3);
  pace.record(1, 500, 0);
  assert.equal(pace.allowed, 1);
  // A dear reference that does not grow with the steps does not starve them.
  pace.reset();
  for (let i = 0; i < 10; i++) pace.record(pace.allowed, pace.allowed * 0.1, 50);
  assert.ok(pace.allowed >= 100, `${pace.allowed}`);
});

test('a study says how far it has got', () => {
  const said = [];
  onProgress((done, total) => said.push(`${done}/${total}`));
  assert.deepEqual(eachGrid([8, 16], (n) => 2 * n), [16, 32]);
  onProgress(() => {});
  assert.deepEqual(said, ['0/2', '1/2']);
});

test('the start a config names is a shape or the drawing', () => {
  const shapes = { one: { f: () => 1 } };
  assert.equal(profileOf({ initial: 'one' }, shapes)(0.5), 1);
  assert.equal(profileOf({ initial: 'drawn', drawn: [0, 2] }, shapes)(0.5), 1);
});

test('the arrows move a cursor within the picture and raise a line', () => {
  assert.deepEqual(moved([0.5, 0.5], ARROWS.ArrowRight), [0.5 + STRIDE, 0.5]);
  assert.deepEqual(moved([0, 1], ARROWS.ArrowLeft), [0, 1]);
  assert.deepEqual(moved([0, 1], ARROWS.ArrowUp), [0, 1]);
  const line = raise(new Float64Array(21), 2, 1, -1, 1, 4);
  assert.equal(line[2], 1);
  assert.ok(line[1] > line[0] && line[0] > 0 && line[6] > 0);
  assert.equal(line[7], 0);
  assert.equal(raise(line, 2, 1, -1, 1, 4)[2], 1, 'held at the top');
});

test('alternating directions leave a harmonic field alone, whatever its sides do', () => {
  for (const f of [(x, y) => x * x - y * y, (x, y) => x ** 3 - 3 * x * y * y]) {
    const start = field(16, 16, f);
    let u = start;
    for (let i = 0; i < 50; i++) u = adiStep(u, 2, 2, 'dirichlet');
    assert.ok(maxError(u.data, start.data) < 1e-12);
  }
});
