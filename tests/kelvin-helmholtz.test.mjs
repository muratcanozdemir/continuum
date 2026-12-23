import test from 'node:test';
import assert from 'node:assert/strict';
import { SCHEMES, faceFlux, primitives, rate, step } from '../doc/lab/kelvin-helmholtz/solver.mjs';
import { MICHALKE, ripple } from '../doc/lab/kelvin-helmholtz/exact.mjs';
import { CASES } from '../doc/lab/kelvin-helmholtz/initial.mjs';
import { WIDTH, amplitude, growth, problem, study } from '../doc/lab/kelvin-helmholtz/problem.mjs';
import { observedOrder } from '../doc/lab/measure.mjs';

const near = (a, b, tolerance, what) => assert.ok(Math.abs(a - b) < tolerance, `${what}: ${a} against ${b}`);

test('the flux between equal states is their own, whichever way the waves go', () => {
  for (const u of [0.3, -0.3, 3, -3]) {
    for (const contact of [true, false]) {
      const state = [1.2, u, 0.4, 0.9, 0.7];
      const out = faceFlux(state, state, contact, []);
      near(out[0], 1.2 * u, 1e-12, `${u} mass`);
      near(out[1], 1.2 * u * u + 0.9, 1e-12, `${u} momentum`);
      near(out[4], 1.2 * u * 0.7, 1e-12, `${u} dye`);
    }
  }
});

test('HLLC lets nothing through a face where two gases slide past one another', () => {
  const [a, b] = [[1, 0, 1, 1, 0], [2, 0, -1, 1, 1]];
  assert.ok(Math.max(...faceFlux(a, b, true, []).map((v, k) => Math.abs(v - (k === 1 ? 1 : 0)))) < 1e-12);
  assert.ok(Math.abs(faceFlux(a, b, false, [])[0]) > 0.1);
});

test('a uniform stream stays as it is, and totals are kept', () => {
  const n = 8;
  const still = Float64Array.from({ length: 5 * n * n }, (_, i) => [1, 0.3, -0.2, 2.5, 0.5][Math.floor(i / (n * n))]);
  for (const scheme of Object.keys(SCHEMES)) assert.ok(rate(still, n, scheme).every((v) => Math.abs(v) < 1e-12), scheme);
  const p = problem({}, 16);
  const total = (u, k) => u.subarray(k * 256, (k + 1) * 256).reduce((a, b) => a + b);
  let u = p.start;
  for (let i = 0; i < 20; i++) u = step(u, 16, p.dt, 'hllc');
  for (let k = 0; k < 5; k++) near(total(u, k), total(p.start, k), 1e-9, `${k}`);
  near(primitives(u, 16)[3 * 256], 1, 0.05, 'pressure');
});

test('the carried ripple converges at second order, first-order schemes at first', () => {
  assert.ok(observedOrder(study({ scheme: 'hllc' })) > 1.6);
  const first = observedOrder(study({ scheme: 'first-order' }));
  assert.ok(first > 0.5 && first < 1.2, `${first}`);
  near(ripple(0.25 + 1, 0.25 + 0.5, 1), 1.2, 1e-12, 'carried');
});

test("the first ripple grows at Michalke's rate", () => {
  const theory = (MICHALKE.rate * 0.2) / WIDTH;
  near(growth({}) / theory, 1, 0.05, 'growth');
  assert.ok(amplitude(problem({}, 32).start, 32) > 100 * amplitude(problem({}, 32).start, 32, 3));
});

test('every case runs, stays positive and keeps the dye between its bounds', () => {
  for (const initial of Object.keys(CASES)) {
    const p = problem({ initial }, 32);
    assert.ok(p.stable);
    const next = p.stepper(p.dt);
    let u = p.start;
    for (let i = 0; i < 100; i++) u = next(u);
    const w = primitives(u, 32);
    assert.ok(w.subarray(0, 1024).every((v) => v > 0) && w.subarray(3 * 1024, 4 * 1024).every((v) => v > 0), initial);
    assert.ok(p.view(u).every((v) => v > -0.05 && v < 1.25), initial);
    assert.equal(p.reference(1).length, 5 * 1024);
  }
  assert.equal(problem({ courant: 2 }, 16).stable, false);
});
