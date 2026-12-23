import test from 'node:test';
import assert from 'node:assert/strict';
import { C, W, atEquilibrium, equilibrium, links, moments, poiseuille, stepper, stressPart, study, taylorGreen, viscosity } from '../doc/lab/lattice.mjs';
import { observedOrder } from '../doc/lab/measure.mjs';

const near = (a, b, tolerance, what) => assert.ok(Math.abs(a - b) < tolerance, `${what}: ${a} against ${b}`);

test('the equilibrium has the density and velocity asked for', () => {
  let [rho, mx, my] = [0, 0, 0];
  C.forEach(([cx, cy], i) => {
    const f = equilibrium(i, 1.2, 0.05, -0.03);
    [rho, mx, my] = [rho + f, mx + f * cx, my + f * cy];
  });
  near(rho, 1.2, 1e-12, 'density');
  near(mx / rho, 0.05, 1e-12, 'u');
  near(my / rho, -0.03, 1e-12, 'v');
  near(W.reduce((a, b) => a + b), 1, 1e-12, 'weights');
});

test('the vortices converge at second order', () => {
  near(observedOrder(study(0.8, [16, 32, 64])), 2, 0.1, 'order');
});

test('channel flow is second order, and exact at one relaxation time', () => {
  const error = (tau, ny) => {
    const force = 1e-6;
    const nu = viscosity(tau);
    const next = stepper({ nx: 1, ny, tau, walls: true, force });
    let f = atEquilibrium(1, ny, () => [1, 0, 0]);
    for (let i = 0; i < (2 * ny * ny) / nu; i++) f = next(f);
    const exact = poiseuille(ny, force, nu);
    return Math.max(...moments(f, force).u.map((u, y) => Math.abs(u - exact(y)))) / exact((ny - 1) / 2);
  };
  near(Math.log2(error(1.5, 8) / error(1.5, 16)), 2, 0.05, 'order');
  assert.ok(error(0.5 + Math.sqrt(3) / 4, 8) < 1e-7);
});

test('with hardly any viscosity a fast shear blows up', () => {
  const next = stepper({ nx: 32, ny: 32, tau: 0.501 });
  let f = atEquilibrium(32, 32, (x) => (x < 16 ? [1, 0.3, 0] : [1, -0.3, 0.01 * Math.sin(x)]));
  for (let i = 0; i < 1500; i++) f = next(f);
  assert.equal(f.every(Number.isFinite), false);
  near(taylorGreen(8, 0.1, 0.1)(0, 0, 0)[0], 1 - 0.015, 1e-12, 'pressure');
});

test('a uniform stream through open sides stays uniform', () => {
  const sides = { left: 'inflow', right: 'outflow', bottom: 'slip', top: 'slip' };
  for (const options of [{}, { regularised: true }, { magic: 3 / 16 }]) {
    const next = stepper({ nx: 8, ny: 6, tau: 0.8, sides, inflow: 0.1, ...options });
    let f = atEquilibrium(8, 6, () => [1, 0.1, 0]);
    for (let i = 0; i < 50; i++) f = next(f);
    const { rho, u, v } = moments(f);
    rho.forEach((x, c) => {
      near(x, 1, 1e-12, 'density');
      near(u[c], 0.1, 1e-12, 'u');
      near(v[c], 0, 1e-12, 'v');
    });
  }
});

test('every density lands in one place', () => {
  const solid = Uint8Array.from({ length: 30 }, (_, c) => (c === 14 ? 1 : 0));
  for (const bottom of ['periodic', 'wall', 'slip']) {
    for (const left of ['periodic', 'wall', 'inflow']) {
      const sides = { left, right: left === 'inflow' ? 'outflow' : left, bottom, top: bottom };
      const { to } = links({ nx: 6, ny: 5, sides, solid });
      // Those of the solid node stay put, and nothing else goes there.
      const filled = [...to].filter((_, k) => !solid[k % 30]);
      assert.equal(new Set(filled).size, 9 * 29, `${left} ${bottom}`);
      assert.ok(filled.every((k) => !solid[k % 30]));
    }
  }
});

test('a closed box with a sliding lid keeps its mass', () => {
  const sides = { left: 'wall', right: 'wall', bottom: 'wall', top: 'wall' };
  const next = stepper({ nx: 12, ny: 12, tau: 0.8, sides, lid: 0.1 });
  let f = atEquilibrium(12, 12, () => [1, 0, 0]);
  for (let i = 0; i < 300; i++) f = next(f);
  const { rho, u } = moments(f);
  near(rho.reduce((a, b) => a + b), 144, 1e-9, 'mass');
  assert.ok(u[11 * 12 + 6] > 0.02 && u[3 * 12 + 6] < 0);
});

test('two relaxation times put the walls in place at any tau', () => {
  for (const tau of [0.8, 1.5]) {
    const [ny, force, nu] = [8, 1e-6, viscosity(tau)];
    const next = stepper({ nx: 1, ny, tau, walls: true, force, magic: 3 / 16 });
    let f = atEquilibrium(1, ny, () => [1, 0, 0]);
    for (let i = 0; i < (3 * ny * ny) / nu; i++) f = next(f);
    const exact = poiseuille(ny, force, nu);
    moments(f, force).u.forEach((u, y) => near(u / exact(3), exact(y) / exact(3), 1e-6, `tau ${tau}`));
  }
});

test('the regularised collision keeps the stress and nothing else', () => {
  const [xx, xy, yy] = [0.3, -0.2, 0.1];
  let sums = [0, 0, 0, 0, 0, 0];
  C.forEach(([cx, cy], i) => {
    const f = stressPart(i, xx, xy, yy);
    sums = [f, f * cx, f * cy, f * cx * cx, f * cx * cy, f * cy * cy].map((x, k) => x + sums[k]);
  });
  [0, 0, 0, xx, xy, yy].forEach((expected, k) => near(sums[k], expected, 1e-12, `moment ${k}`));
});
