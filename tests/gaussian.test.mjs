import test from 'node:test';
import assert from 'node:assert/strict';
import { PANELS, gaussian, start, study } from '../doc/lab/gaussian/panels.mjs';

const panels = () => Object.fromEntries(start().map((panel) => [panel.key, panel]));
const top = (line) => Math.max(...line);
const sum = (line) => line.slice(1).reduce((a, b) => a + b, 0);

test('every panel starts from the same Gaussian', () => {
  for (const panel of start()) {
    panel.start.forEach((v, i) => {
      assert.ok(Math.abs(v - gaussian(0.06)(i / (panel.start.length - 1))) < 2e-3, `${panel.key} at ${i}: ${v}`);
    });
    assert.ok(panel.error() < 1e-12, panel.key);
  }
  assert.equal(panels().heat.pace, 1);
});

test('each does what its caption says, and stays by its reference', () => {
  const all = panels();
  for (const panel of Object.values(all)) {
    panel.to(1);
    assert.ok(panel.error() < 0.02, `${panel.key}: ${panel.error()}`);
  }
  const at = (line) => line.indexOf(top(line)) / (line.length - 1);
  // Carried half way round.
  assert.ok(at(all.advection.now()) < 0.02 || at(all.advection.now()) > 0.98);
  assert.ok(top(all.heat.now()) < 0.5);
  assert.ok(Math.abs(sum(all.heat.now()) - sum(all.heat.start)) < 1e-6);
  assert.ok(Math.abs(top(all.wave.now()) - 0.5) < 0.02);
  assert.ok(top(all.telegraph.now()) < top(all.wave.now()));
  assert.ok(Math.min(...all['klein-gordon'].now()) < -0.02);
  // A shock: a jump between neighbouring points that the start did not have.
  const jump = (line) => Math.max(...line.slice(1).map((v, i) => line[i] - v));
  assert.ok(jump(all.burgers.now()) > 3 * jump(all.burgers.start));
  assert.ok(sum(all.fisher.now()) > 2.5 * sum(all.fisher.start));
  assert.ok(top(all.kdv.now()) > 1.2);
  assert.ok(top(all.schrodinger.now()) < 0.8);
});

test('every error falls when the grid is refined', () => {
  const rows = study();
  assert.equal(rows.length, PANELS.length);
  for (const { title, errors } of rows) {
    assert.ok(errors[1] < errors[0] || errors[0] < 1e-9, `${title}: ${errors}`);
  }
});
