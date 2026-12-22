# Continuity equation

**[Open the lab](lab/continuity/index.html)**

```text
ρ_t + (v ρ)_x = 0          v(x) = 1 + s sin(2πx/L),   on a ring
```

`ρ(x, t)` is a density and `v(x)` the velocity of what it is the density of.

## Where it comes from

It is conservation of mass: what a stretch holds changes only by what crosses its
ends. It is the first equation of fluid mechanics, and with a velocity the same
everywhere it is the [advection equation](advection.md). The difference here is
that where the flow slows down, the fluid piles up.

## The exact solution

```js
{{#include lab/continuity/exact.mjs:paths}}
```

## The numerical methods

[Finite volumes](finite_volumes.md), which keep the total exactly, with the
velocity taken at the faces:

```js
{{#include lab/continuity/solver.mjs:rate}}
```

Upwind is first order and smears. Limited slopes are sharper and make no new
extremes where the velocity is uniform.

```js
import assert from 'node:assert/strict';
import { simulate } from './lab/problem.mjs';
import { problem } from './lab/continuity/problem.mjs';

const after = (scheme) => {
  const run = simulate(problem, { scheme, initial: 'box' });
  run.advance(400);
  return run.u.reduce((sum, v, i) => sum + Math.abs(v - run.reference()[i]), 0) / run.u.length;
};
assert.ok(after('monotonized-central') < after('minmod') && after('minmod') < after('upwind') / 2);
```

## Convergence

The maximum error of the cell averages at time 1, for a Gaussian with `s = 0.3`:

<!-- convergence table -->
| Cells | Upwind | Minmod | Monotonized central |
|---|---|---|---|
| 256 | 2.14e-1 | 3.17e-2 | 6.62e-3 |
| 512 | 1.30e-1 | 1.14e-2 | 2.12e-3 |
| 1024 | 7.31e-2 | 3.60e-3 | 5.53e-4 |
| 2048 | 3.90e-2 | 1.06e-3 | 1.30e-4 |
<!-- end convergence table -->

The peak is squeezed where the flow is slow, so the orders show only on fine
grids. A limiter flattens the slope at a peak, so the largest error falls a
little more slowly than second order.

## Things to try

1. Watch the lump stretch where the flow is fast and bunch where it is slow.
2. Raise `s` towards 1: the flow almost stops at one place.
3. Compare upwind with limited slopes on the hot block.
