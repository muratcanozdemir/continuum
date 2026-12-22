import test from 'node:test';
import assert from 'node:assert/strict';
import { SCHEMES, isStable } from '../doc/lab/sine-gordon/solver.mjs';
import { SOLUTIONS } from '../doc/lab/sine-gordon/exact.mjs';
import { problem } from '../doc/lab/sine-gordon/problem.mjs';
import { SHAPES } from '../doc/lab/sine-gordon/initial.mjs';
import { converge, simulate } from '../doc/lab/problem.mjs';
import { observedOrder } from '../doc/lab/measure.mjs';

const near = (a, b, tolerance, what) => assert.ok(Math.abs(a - b) < tolerance, `${what}: ${a} against ${b}`);

test('each formula satisfies the equation', () => {
  const h = 1e-4;
  for (const [name, make] of Object.entries(SOLUTIONS)) {
    const u = make(0.6);
    for (const x of [-3, 0.2, 2.5]) {
      for (const t of [0.5, 9]) {
        const utt = (u(x, t + h) - 2 * u(x, t) + u(x, t - h)) / h ** 2;
        const uxx = (u(x + h, t) - 2 * u(x, t) + u(x - h, t)) / h ** 2;
        near(utt, uxx - Math.sin(u(x, t)), 1e-5, `${name} ${x} ${t}`);
      }
    }
  }
});

test('both schemes are second order on every formula', () => {
  for (const initial of Object.keys(SOLUTIONS)) {
    for (const scheme of Object.keys(SCHEMES)) {
      const rows = converge(problem, { initial, scheme }, 4, [100, 200, 400]);
      near(observedOrder(rows), 2, 0.2, `${scheme} ${initial}`);
    }
  }
});

test('a lump with free ends agrees better with the reference on finer grids', () => {
  for (const scheme of Object.keys(SCHEMES)) {
    const rows = converge(problem, { initial: 'lump', scheme }, 3, [100, 200]);
    assert.ok(rows[1].error < rows[0].error / 2, `${scheme} ${rows.map((r) => r.error)}`);
  }
});

test('leapfrog is unstable past its limit', () => {
  assert.equal(isStable(1, 0.1, 0), false);
  assert.equal(isStable(1, 0.1, 0.25), true);
  const bad = simulate(problem, { initial: 'lump', courant: 1.2 });
  assert.equal(bad.stable, false);
  bad.advance(3000);
  assert.ok(bad.blownUp || bad.measure().error > 1);
});

test('every start runs, drawn ones too', () => {
  for (const initial of Object.keys(SHAPES)) {
    const run = simulate(problem, { initial, cells: 100 });
    run.advance(20);
    const { energy, error } = run.measure();
    assert.ok(Number.isFinite(energy) && error < 0.1, `${initial} ${error}`);
  }
  const drawn = simulate(problem, { initial: 'drawn', drawn: Float64Array.of(0, 1, 0), cells: 4 });
  assert.deepEqual([...drawn.start], [0, 2, 4, 2, 0]);
});
