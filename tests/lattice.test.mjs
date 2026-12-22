import test from 'node:test';
import assert from 'node:assert/strict';
import { C, W, atEquilibrium, equilibrium, moments, poiseuille, stepper, study, taylorGreen, viscosity } from '../doc/lab/lattice.mjs';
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
