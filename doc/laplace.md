# Laplace's equation

**[Open the lab](lab/laplace/index.html)**

```text
u_xx + u_yy = 0          on the unit square, u given on its edges
```

## Where it comes from

It is where [heat](heat.md) ends up: hold the edges of a plate at fixed
temperatures, wait, and nothing changes any more. The same equation gives the
electric potential where there is no charge, the flow of an ideal fluid, and the
shape of a soap film that is nearly flat. Each value is the mean of those around
it, so there are no bumps inside: the largest and smallest values are on the
edges.

## The exact solutions

With the top side at 1 and the rest at 0:

```js
{{#include lab/laplace/exact.mjs:series}}
```

## The numerical methods

Replacing the derivatives by differences says that each node is the mean of its
four neighbours. That is a large linear system, solved by sweeping the grid again
and again. **Each step of the lab is one sweep.**

```js
{{#include lab/stationary.mjs:jacobi}}
```

Using new values as soon as they exist, and going a little too far, is better:

```js
{{#include lab/iterative.mjs:relax}}
```

[Conjugate gradients and multigrid](iterative.md) are better still. On 32 cells,
to reduce what is left a millionfold takes Jacobi about 1800 sweeps, Gauss-Seidel
half that, SOR 76, conjugate gradients 38 and multigrid 4:

```js
import assert from 'node:assert/strict';
import { simulate } from './lab/problem.mjs';
import { problem } from './lab/laplace/problem.mjs';

const sweeps = (scheme) => {
  const run = simulate(problem, { scheme, initial: 'sine' });
  const first = run.measure().residual;
  while (run.measure().residual > first * 1e-6) run.advance(1);
  return run.steps;
};
assert.ok(sweeps('jacobi') > 1500);
assert.ok(sweeps('sor') < sweeps('gauss-seidel') / 10);
assert.ok(sweeps('multigrid') < 15);
```

## Convergence

Solving the equations exactly still leaves the error of the grid, here for a half
wave on the top:

<!-- convergence table -->
| Cells | Max error |
|---|---|
| 16 | 1.11e-3 |
| 32 | 2.78e-4 |
| 64 | 6.96e-5 |
| 128 | 1.74e-5 |
<!-- end convergence table -->

With the top side hot the boundary values jump at two corners, and the largest
error, next to them, does not go away.

## Things to try

1. Play **Gauss-Seidel** and watch the heat creep in from the edge.
2. Play **multigrid**: a handful of sweeps.
3. Choose 128 cells with **Jacobi** and be patient.
4. Look for a highest or lowest point inside. There is none.
