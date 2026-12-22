# Eikonal equation

**[Open the lab](lab/eikonal/index.html)**

```text
|∇T| = 1 / c          on the unit square, T given at the sources
```

`T(x, y)` is the time at which a front, travelling at speed `c(x, y)`, first
reaches `(x, y)`.

## Where it comes from

It is the limit of the [wave equation](membrane.md) for waves short compared with
everything they meet: the fronts of geometrical optics, seismic travel times, and,
with `c = 1`, the distance to the nearest source. Where fronts from two
directions meet, `T` has a crease: no smooth solution exists, and the one wanted
is the *first* arrival.

## The exact solutions

With a speed that grows linearly the rays bend, and the time is still a formula:

```js
{{#include lab/eikonal/exact.mjs:gradient}}
```

Past a wall the front bends round its end:

```js
{{#include lab/eikonal/exact.mjs:gap}}
```

## The numerical methods

All use one local rule:

```js
{{#include lab/eikonal/solver.mjs:update}}
```

They differ only in the order they visit the nodes:

```js
{{#include lab/eikonal/solver.mjs:marching}}
```

```js
{{#include lab/eikonal/solver.mjs:sweeping}}
```

Same answer, very different work:

```js
import assert from 'node:assert/strict';
import { simulate } from './lab/problem.mjs';
import { problem } from './lab/eikonal/problem.mjs';

const steps = (scheme) => {
  const run = simulate(problem, { scheme, initial: 'point' });
  while (run.measure().unreached > 0) run.advance(1);
  return run.steps;
};
// Sweeping: one pass for each of the four directions. All at once: a cell a step.
assert.ok(steps('sweeping') <= 4 && steps('jacobi') > 40);
```

## Convergence

The maximum error on each case:

<!-- convergence table -->
| Cells | One source | Two sources | Gradient | Wall |
|---|---|---|---|---|
| 16 | 3.85e-2 | 3.41e-2 | 2.35e-2 | 1.18e-1 |
| 32 | 2.07e-2 | 1.63e-2 | 1.10e-2 | 6.58e-2 |
| 64 | 1.09e-2 | 8.49e-3 | 5.36e-3 | 3.58e-2 |
| 128 | 5.40e-3 | 4.21e-3 | 2.65e-3 | 1.95e-2 |
<!-- end convergence table -->

The rule is first order. Where the front spreads from a point or from the end of
the wall it does a little worse.

## Things to try

1. Watch **fast marching** follow the front, and **all at once** crawl.
2. Send the front through the **gap** and see it spread into the shadow.
3. In the **gradient**, note that the quickest way is not the straight one.
4. With **two sources**, find the crease where they meet.
