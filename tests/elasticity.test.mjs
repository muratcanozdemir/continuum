import test from 'node:test';
import assert from 'node:assert/strict';
import { apply, elementStiffness, lumpedMass, material, strains } from '../doc/lab/elasticity/solver.mjs';
import { boxMode, cantilever, manufactured, speeds } from '../doc/lab/elasticity/exact.mjs';
import { CASES, problem, study } from '../doc/lab/elasticity/problem.mjs';
import { converge, simulate } from '../doc/lab/problem.mjs';
import { observedOrder } from '../doc/lab/measure.mjs';

const near = (a, b, tolerance, what) => assert.ok(Math.abs(a - b) < tolerance, `${what}: ${a} against ${b}`);
const solid = material(1, 0.3, 'strain');

test('moving or turning a body as a whole costs nothing, and straining it does', () => {
  const grid = { nx: 3, ny: 2, h: 0.5 };
  const n = 12;
  for (const integration of ['full', 'selective']) {
    const K = elementStiffness(solid, grid.h, integration);
    const moved = (f) => {
      const field = new Float64Array(2 * n);
      for (let c = 0; c < n; c++) [field[c], field[n + c]] = f((c % 4) * 0.5, Math.floor(c / 4) * 0.5);
      return apply(grid, K, field);
    };
    for (const rigid of [() => [1, 0], () => [0, 1], (x, y) => [-y, x]]) assert.ok(Math.max(...moved(rigid).map(Math.abs)) < 1e-12);
    // A uniform strain leaves every inner node in balance (the patch test).
    const force = moved((x, y) => [0.3 * x + 0.1 * y, 0.2 * y - 0.4 * x]);
    for (const c of [5, 6]) assert.ok(Math.abs(force[c]) < 1e-12 && Math.abs(force[n + c]) < 1e-12);
  }
  near(lumpedMass(grid).reduce((a, b) => a + b), 1.5, 1e-12, 'all the mass');
  const s = strains(grid, Float64Array.from({ length: 24 }, (_, i) => (i < 12 ? (i % 4) * 0.5 : 0)));
  assert.ok(s.ux.every((v) => Math.abs(v - 1) < 1e-12) && s.vy.every((v) => v === 0));
});

test('the manufactured force and the box modes satisfy the equations', () => {
  const h = 1e-4;
  const operator = (u, x, y) => {
    const at = (dx, dy) => u(x + dx * h, y + dy * h);
    const xx = (q) => (at(1, 0)[q] - 2 * at(0, 0)[q] + at(-1, 0)[q]) / h ** 2;
    const yy = (q) => (at(0, 1)[q] - 2 * at(0, 0)[q] + at(0, -1)[q]) / h ** 2;
    const xy = (q) => (at(1, 1)[q] - at(1, -1)[q] - at(-1, 1)[q] + at(-1, -1)[q]) / (4 * h * h);
    const { mu, lambda } = solid;
    return [mu * (xx(0) + yy(0)) + (lambda + mu) * (xx(0) + xy(1)), mu * (xx(1) + yy(1)) + (lambda + mu) * (xy(0) + yy(1))];
  };
  const made = manufactured(solid);
  operator(made.u, 0.3, 0.7).forEach((v, q) => near(-v, made.f(0.3, 0.7)[q], 1e-5, 'force'));
  for (const kind of ['p', 's']) {
    const mode = boxMode(kind, [1, 2], speeds(solid)[kind]);
    const tt = [0, 1].map((q) => (mode(0.3, 0.7, 0.4 + h)[q] - 2 * mode(0.3, 0.7, 0.4)[q] + mode(0.3, 0.7, 0.4 - h)[q]) / h ** 2);
    operator((x, y) => mode(x, y, 0.4), 0.3, 0.7).forEach((v, q) => near(tt[q], v, 1e-4, kind));
  }
});

test('the known square is second order with either integration', () => {
  for (const scheme of ['full', 'selective']) near(observedOrder(study({ scheme })), 2, 0.1, scheme);
});

test('the beam sags as beam theory says, and locks a little when fully integrated', () => {
  const tip = (scheme, cells) => {
    const run = simulate(problem, { scheme, cells });
    run.advance(800);
    assert.ok(run.measure().residual < 1e-6);
    return run.measure().tip;
  };
  const theory = cantilever({ L: 4, P: 0.002, young: 1, poisson: 0.3 }).sag(4);
  near(tip('selective', 16), theory, 0.005, 'beam');
  assert.ok(theory - tip('full', 2) > 2 * (theory - tip('selective', 2)));
});

test('both kinds of wave converge', () => {
  for (const initial of ['squeeze', 'shear']) near(observedOrder(converge(problem, { initial }, 0.6, [16, 32, 64])), 2, 0.2, initial);
  const tap = converge(problem, { initial: 'tap' }, 0.4, [16, 32]);
  assert.ok(tap[1].error < tap[0].error);
});

test('every case runs and can be drawn', () => {
  for (const initial of Object.keys(CASES)) {
    for (const show of ['stress', 'volume', 'rotation']) {
      const run = simulate(problem, { initial, show, cells: 8 });
      run.advance(10);
      const count = (run.problem.grid.nx + 1) * 9;
      assert.equal(run.view(run.u).length, count);
      assert.equal(run.mesh(run.reference()).x.length, count);
      assert.ok(run.measure().error < 1);
    }
  }
  const bad = simulate(problem, { initial: 'tap', courant: 1.6, cells: 16 });
  assert.equal(bad.stable, false);
  bad.advance(500);
  assert.equal(bad.blownUp, true);
});

test('the von Mises stress of a thick body counts the stress across the plane', () => {
  // Stretched alike both ways: only the difference from the third is left.
  const p = problem({ initial: 'squeeze', show: 'stress' }, 8);
  const n = p.start.length / 2;
  const a = 0.01;
  const stretched = Float64Array.from({ length: 2 * n }, (_, c) => (a * (c < n ? c % 9 : Math.floor((c - n) / 9))) / 8);
  const { mu } = material(1, 0.3, 'strain');
  p.view(stretched).forEach((v) => assert.ok(Math.abs(v - 2 * mu * a) < 1e-12, `${v}`));
});
