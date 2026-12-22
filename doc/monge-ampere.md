# Monge-Ampère equation

**[Open the lab](lab/monge-ampere/index.html)**

```text
det D²u = u_xx u_yy - u_xy² = f          on the unit square, u given on its edges
```

## Where it comes from

`det D²u` measures how much the gradient map of `u` stretches area. Prescribing it
asks for a surface of given curvature, or for the cheapest way to move one pile
of sand into the shape of another: the optimal map is the gradient of a convex `u`
solving this equation. It is **fully nonlinear**: the second derivatives are
multiplied together.

## Two solutions

If `f > 0`, a solution is either convex or concave, and `-u` solves it too with
the edges negated. A method has to choose one. In the lab both choices are one
sign.

## The exact solutions

```js
{{#include lab/monge-ampere/exact.mjs:cases}}
```

## The numerical methods

At one node the equation is a quadratic, and taking a root of it sweeps the grid:

```js
{{#include lab/monge-ampere/solver.mjs:sweep}}
```

Or move the nonlinearity to the right side of a Poisson equation:

```js
{{#include lab/monge-ampere/solver.mjs:poisson}}
```

Both reach the same grid solution:

```js
import assert from 'node:assert/strict';
import { simulate } from './lab/problem.mjs';
import { problem } from './lab/monge-ampere/problem.mjs';

const [a, b] = ['poisson', 'gauss-seidel'].map((scheme) => {
  const run = simulate(problem, { scheme, cells: 16 });
  run.advance(600);
  return run.u;
});
assert.ok(a.every((v, i) => Math.abs(v - b[i]) < 1e-6));
```

## Convergence

The maximum error for a smooth solution and for the sphere:

<!-- convergence table -->
| Cells | Smooth | Sphere |
|---|---|---|
| 8 | 1.03e-3 | 2.65e-2 |
| 16 | 2.66e-4 | 2.21e-2 |
| 32 | 6.70e-5 | 1.69e-2 |
<!-- end convergence table -->

The method is second order where `u` is smooth. The sphere's slope is infinite at
a corner, and the error there falls very slowly.

## Things to try

1. Watch each method settle from its first guess.
2. Choose **concave**: the same edges and determinant, another surface.
3. Compare the sphere with the others as the grid is refined.
